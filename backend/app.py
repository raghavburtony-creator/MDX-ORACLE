"""The web API: the farmer requests, farmer session and health check of
docs/architecture/endpoints.md (A8).

Run from the repo root:  uvicorn backend.app:app --reload
"""

import logging
import re
import socket
from ipaddress import ip_address
from contextlib import asynccontextmanager
from pathlib import Path
from typing import Literal

import oracledb
from fastapi import FastAPI, Form, HTTPException, Query, Request, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse, JSONResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, Field, model_validator

from backend import db, mocks
from backend.config import RateLimiter, get_settings
from backend.routes import environment, farmer, farms, my_crops, notices, reports, weather
from ml.diagnose import API_PHOTO_FORMATS, CROPS, MODEL_DIR, diagnose, load_photo
from ml.leaf_gate import LeafGateUnavailableError, classify_leaf, validate_leaf_gate_model

MAX_PHOTO_BYTES = 8 * 1024 * 1024
FRONTEND = Path(__file__).resolve().parents[1] / "frontend" / "dist"

Crop = Literal[CROPS]


@asynccontextmanager
async def lifespan(app):
    """Load runtime configuration, then create one pool for the app's life."""
    db.load_env_file()
    settings = get_settings()
    app.state.config = settings
    # Restore the single module-level limiter if a test or app-state reset replaced State.
    app.state.rate_limiter = RATE_LIMITER
    RATE_LIMITER.set_limit(settings.rate_limit_per_minute)

    try:
        database_config = db.settings()
    except RuntimeError:
        if settings.app_env == "production":
            raise RuntimeError(
                "Production startup blocked: database settings missing or incomplete."
            ) from None
        raise

    if settings.app_env == "production":
        if database_config is None:
            raise RuntimeError(
                "Production startup blocked: database settings missing or incomplete."
            )
        if not (MODEL_DIR / "crop_model.onnx").is_file() or not (MODEL_DIR / "labels.json").is_file():
            raise RuntimeError(
                "Production startup blocked: required photo model files missing."
            )

    if settings.leaf_gate_enabled:
        try:
            validate_leaf_gate_model(MODEL_DIR)
        except Exception:
            if settings.app_env == "production":
                raise RuntimeError(
                    "Production startup blocked: enabled leaf-photo gate is unavailable."
                ) from None
            logging.getLogger(__name__).warning(
                "Leaf gate is enabled but unavailable; photo diagnosis will be marked as demo."
            )

    app.state.pool = db.create_pool(database_config) if database_config else None
    try:
        yield
    finally:
        if app.state.pool is not None:
            app.state.pool.close()
            app.state.pool = None


# ASSUMPTION: A8 names no fields. Request fields and the reply keys (suggestions, matches,
# treatments, advice, mock, demo, fallback) were chosen here; docs/architecture/endpoints.md lists them.
class AllowlistCORSMiddleware(CORSMiddleware):
    """Read the exact-origin allow-list after the .env file has been loaded at startup."""

    def is_allowed_origin(self, origin: str) -> bool:
        return origin in get_settings().cors_origins


app = FastAPI(title="MDX-ORACLE", lifespan=lifespan)
# One limiter instance is shared by requests and reconfigured at application startup.
RATE_LIMITER = RateLimiter()
app.state.rate_limiter = RATE_LIMITER


def rate_limit_client_ip(request: Request) -> str:
    """Resolve a client IP, trusting X-Forwarded-For only from configured proxy peers.

    Walk the forwarded chain from right to left. This skips trusted proxy hops and
    selects the first untrusted address, avoiding a client-supplied prefix spoof.
    """
    peer = request.client.host if request.client is not None else "unknown"
    settings = get_settings()
    try:
        peer_address = ip_address(peer).compressed
    except ValueError:
        return peer

    if peer_address not in settings.trusted_proxy_ips:
        return peer_address

    forwarded = request.headers.get("x-forwarded-for", "")
    if not forwarded:
        return peer_address

    for value in reversed(forwarded.split(",")):
        try:
            address = ip_address(value.strip()).compressed
        except ValueError:
            return peer_address
        if address not in settings.trusted_proxy_ips:
            return address
    return peer_address


REPLY_PATH = re.compile(r"/api/farmer-reports/R-\d{4}-\d{6}/reply")


@app.middleware("http")
async def limit_photo_requests(request: Request, call_next):
    """Protect photo, scan and farmer-report uploads from repeated requests by client IP."""
    path = request.url.path
    # A farmer's reply (#78) has the report reference in its path: one key for all of them.
    is_reply = request.method == "POST" and REPLY_PATH.fullmatch(path) is not None
    if is_reply or (request.method == "POST"
                    and path in ("/api/diagnose", "/api/scans", "/api/farmer-reports")):
        # Per-route key, so scans don't eat the photo allowance.
        client_ip = rate_limit_client_ip(request)
        route = "/api/farmer-reports/reply" if is_reply else path
        if not request.app.state.rate_limiter.allow(f"{route}:{client_ip}"):
            return JSONResponse(
                {"detail": "Too many requests. Please try again in a minute."},
                status_code=429,
                headers={"Retry-After": "60"},
            )
    return await call_next(request)


# CORS is added after the rate-limit middleware so it wraps 429 responses as well.
app.add_middleware(
    AllowlistCORSMiddleware,
    allow_origins=[],
    allow_methods=["GET", "POST"],
    allow_headers=["Authorization", "Content-Type", "Idempotency-Key"],
)

# advice_pkg errors that mean the request itself was wrong (db/README.md "Errors").
BAD_REQUEST = {20001: "Unknown problem.", 20002: "Days to harvest must be 0 or more.",
               20003: "Water nearby must be yes, no or not_sure.",
               20004: "Tank size must be more than 0 litres."}


DB_DOWN = "Database not reachable. Please try again."


@app.exception_handler(oracledb.DatabaseError)
# A failed host name lookup, which the driver does not wrap (see db.outage_code). This handler
# is app-wide: any other network call added later would also answer "database not reachable"
# when its name lookup fails, so revisit this then.
@app.exception_handler(socket.gaierror)
def database_error(request: Request, error: Exception):
    """cropdb cannot be reached: 503 with a plain message and nothing from the error (A12).

    Each such outage logs one warning. Any other database error is a server error as before.
    """
    code = db.outage_code(error)
    if code is None:
        raise error
    # Only the code: the driver's message can hold the DSN, host or user (A12).
    logging.getLogger(__name__).warning("Database not reachable (%s)", code)
    return JSONResponse({"detail": DB_DOWN}, status_code=503)


def pool_of(request: Request):
    """The connection pool, or None when the app runs on mock replies."""
    return getattr(request.app.state, "pool", None)


def refuse(error, codes):
    """Turn an advice_pkg input error into 422; anything else stays a server error."""
    code = db.error_code(error)
    if code in codes:
        raise HTTPException(422, BAD_REQUEST[code]) from error
    raise error


class SymptomsRequest(BaseModel):
    crop: Crop
    text: str = Field(min_length=1, max_length=500)


class RecommendRequest(BaseModel):
    problem_id: str = Field(min_length=1, max_length=60)
    tank_litres: int = Field(ge=1, le=50)
    days_to_harvest: Literal[0, 1, 3, 7, 14]
    water_nearby: Literal["yes", "no", "not_sure"]


class ScanRequest(BaseModel):
    """Photo metadata written after the farmer confirms a choice (Q-08)."""

    crop: Crop
    chosen_problem_id: str | None = Field(default=None, max_length=60)
    model_name: str | None = Field(default=None, max_length=100)
    photo_guess: str | None = Field(default=None, max_length=60)
    photo_confidence: float | None = Field(default=None, ge=0, le=1)
    water_nearby: Literal["yes", "no", "not_sure"] | None = None

    @model_validator(mode="after")
    def problem_ids_belong_to_the_crop(self):
        # A6.1: problem_id values are "<crop>_<name>"; the route is unauthenticated, so
        # reject free text that would pollute the dashboard.
        for value in (self.chosen_problem_id, self.photo_guess):
            if value and not value.startswith(f"{self.crop}_"):
                raise ValueError("problem id does not belong to the crop")
        return self


# Plain `def`: the model runs in a worker thread and doesn't block other requests.
@app.post("/api/diagnose")
def diagnose_photo(photo: UploadFile, crop: Crop = Form()):
    # The whole upload is received before this check: on the server, Caddy cuts bodies off at
    # 9 MB (deploy/Caddyfile).
    data = photo.file.read(MAX_PHOTO_BYTES + 1)
    if len(data) > MAX_PHOTO_BYTES:
        limit_mb = MAX_PHOTO_BYTES // (1024 * 1024)
        raise HTTPException(413, f"The photo is larger than {limit_mb} MB.")
    try:
        load_photo(data, allowed_formats=API_PHOTO_FORMATS)
    except ValueError as error:
        raise HTTPException(415, str(error)) from error

    settings = get_settings()
    is_leaf = True
    if settings.leaf_gate_enabled:
        try:
            is_leaf, _leaf_score = classify_leaf(data)
        except Exception as error:
            # Never run the crop classifier when the enabled gate cannot make a decision.
            logging.getLogger(__name__).warning(
                "Leaf gate unavailable or failed (%s); diagnosis not run.",
                type(error).__name__,
            )
            if settings.app_env == "production":
                raise HTTPException(
                    503, "Photo checking is temporarily unavailable. Please try again later."
                ) from None
            return {
                "state": "UNSUPPORTED", "suggestions": [], "model_name": None,
                "mock": True, "demo": True,
            }
    response = (
        diagnose(data, crop) if is_leaf
        else {"state": "UNSUPPORTED", "suggestions": [], "model_name": None}
    )
    if settings.app_env == "development":
        # The ONNX inference is real model execution, but this is still an unverified demo result.
        response["demo"] = True
    return response


@app.post("/api/symptoms")
def symptoms(request: SymptomsRequest, http: Request):
    pool = pool_of(http)
    if pool is None:
        if request.crop != "tomato":  # Q-19: no data for this crop yet, same as live
            return {"matches": [], "fallback": "tap_list", "mock": True, "demo": True}
        return {"matches": mocks.SYMPTOM_MATCHES, "mock": True, "demo": True}
    try:
        matches = db.match_symptoms(pool, request.crop, request.text)
    except oracledb.DatabaseError as error:
        # Q-19: search not set up (-20007) or crop not loaded yet (-20006, only tomato is):
        # both send the farmer to the tap-the-problem list, never an error screen.
        if db.error_code(error) in (20006, 20007):
            return {"matches": [], "fallback": "tap_list", "mock": False}
        raise
    return {"matches": matches, "mock": False}


@app.post("/api/recommend")
def recommend(request: RecommendRequest, http: Request):
    pool = pool_of(http)
    if pool is not None:
        try:
            # Values are passed on as they are: amounts are not rounded and an empty waiting
            # time stays null (D-11). No rows: the screen shows the no-pesticide advice.
            treatments, advice = db.allowed_treatments(
                pool, request.problem_id, request.days_to_harvest, request.water_nearby,
                request.tank_litres)
        except oracledb.DatabaseError as error:
            refuse(error, {20001, 20002, 20003, 20004})
        treatments = [db.with_provenance(row) for row in treatments]
        return {"treatments": treatments, "advice": advice, "mock": False}
    if request.problem_id == "tomato_mosaic_virus":  # a problem with no treatment
        return {"treatments": [], "advice": None, "mock": True, "demo": True}
    # Another tank or waiting time would get wrong amounts and unsafe products, so refuse it.
    case = (request.problem_id, request.tank_litres, request.days_to_harvest)
    if case != mocks.CASE:
        raise HTTPException(501, "No made-up reply for this case until the database is connected: "
                                 "use tomato_early_blight, 16 litres, 3 days.")
    treatments = [db.with_provenance(row) for row in mocks.EARLY_BLIGHT]
    return {"treatments": treatments, "advice": mocks.EARLY_BLIGHT_ADVICE, "mock": True, "demo": True}


@app.post("/api/scans")
def save_scan(request: ScanRequest, http: Request):
    """Persist one demo scan after Q-08's choice; never retain the uploaded photo."""
    pool = pool_of(http)
    if pool is None:
        return {"saved": False, "mock": True}

    try:
        db.save_scan(
            pool,
            crop_id=request.crop,
            chosen_problem_id=request.chosen_problem_id or None,
            model_name=request.model_name,
            photo_guess=request.photo_guess,
            photo_confidence=request.photo_confidence,
            water_nearby=request.water_nearby,
        )
    except Exception as error:
        # Scan history is dashboard telemetry, never a dependency of the farmer's answer.
        # Log only safe metadata: driver messages can contain a DSN or host name.
        code = db.error_code(error) if isinstance(error, oracledb.DatabaseError) else None
        logging.getLogger(__name__).warning(
            "Could not save demo scan (%s, code=%s)", type(error).__name__,
            code if code is not None else "none",
        )
        return {"saved": False, "mock": False}
    return {"saved": True, "mock": False}


@app.get("/api/check-product")
def check_product(http: Request, q: str = Query(min_length=1, max_length=200)):
    pool = pool_of(http)
    rows = mocks.check_product(q) if pool is None else db.check_product(pool, q)
    matches = [db.with_provenance(row) for row in rows]
    if pool is None:
        return {"matches": matches, "mock": True, "demo": True}
    return {"matches": matches, "mock": False}


@app.get("/api/health")
def health(http: Request):
    # Always 200: "database" says whether cropdb answers, with no error text.
    return {"app": "ok", "database": db.status(pool_of(http))}


app.include_router(farmer.router)  # POST /api/farmer/session
app.include_router(farms.router)  # owner-scoped farms, fields and read-only field history
app.include_router(my_crops.router)  # owner-scoped crop profiles and dated notes (Issue #167)
app.include_router(reports.router)  # farmer evidence and officer review (Issue #65)
app.include_router(weather.router)  # current weather context only (Issue #70)
app.include_router(environment.router)  # NASA regional rainfall context (Issue #171)
app.include_router(notices.router)  # source-backed farmer notices (Issue #168)


@app.get("/manifest.webmanifest", include_in_schema=False)
def web_manifest():
    path = FRONTEND / "manifest.webmanifest"
    if not path.is_file():
        raise HTTPException(404, "The frontend PWA has not been built.")
    return FileResponse(path, media_type="application/manifest+json")


@app.get("/sw.js", include_in_schema=False)
def service_worker():
    path = FRONTEND / "sw.js"
    if not path.is_file():
        raise HTTPException(404, "The frontend PWA has not been built.")
    return FileResponse(
        path,
        media_type="text/javascript",
        headers={"Cache-Control": "no-cache"},
    )


# Last, so the API routes win over the files.
if FRONTEND.is_dir():
    app.mount("/", StaticFiles(directory=FRONTEND, html=True))
