"""The web API: the four requests, the farmer session and the health check of
docs/architecture/endpoints.md (A8).

Run from the repo root:  uvicorn backend.app:app --reload
"""

import logging
import socket
from contextlib import asynccontextmanager
from pathlib import Path
from typing import Literal

import oracledb
from fastapi import FastAPI, Form, HTTPException, Query, Request, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse, JSONResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, Field

from backend import db, mocks
from backend.config import RateLimiter, get_settings
from backend.routes import farmer
from ml.diagnose import CROPS, MODEL_DIR, diagnose, load_photo

MAX_PHOTO_BYTES = 8 * 1024 * 1024
FRONTEND = Path(__file__).resolve().parents[1] / "frontend" / "dist"

Crop = Literal[CROPS]


@asynccontextmanager
async def lifespan(app):
    """Load runtime configuration, then create one pool for the app's life."""
    db.load_env_file()
    settings = get_settings()
    app.state.config = settings
    app.state.rate_limiter = RateLimiter(settings.rate_limit_per_minute)

    database_config = db.settings()
    if settings.app_env == "production":
        if database_config is None:
            raise RuntimeError("Database settings missing")
        if not (MODEL_DIR / "crop_model.onnx").is_file() or not (MODEL_DIR / "labels.json").is_file():
            raise RuntimeError("Photo model files missing.")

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
app.state.rate_limiter = RateLimiter()


app.add_middleware(
    AllowlistCORSMiddleware,
    allow_origins=[],
    allow_methods=["GET", "POST"],
    allow_headers=["Authorization", "Content-Type", "Idempotency-Key"],
)


@app.middleware("http")
async def limit_photo_requests(request: Request, call_next):
    """Protect the model-heavy photo route from repeated requests by one client IP."""
    if request.method == "POST" and request.url.path == "/api/diagnose":
        limiter = getattr(request.app.state, "rate_limiter", None)
        if limiter is None:
            limiter = RateLimiter(get_settings().rate_limit_per_minute)
            request.app.state.rate_limiter = limiter
        client_ip = request.client.host if request.client is not None else "unknown"
        if not limiter.allow(client_ip):
            return JSONResponse(
                {"detail": "Too many photo requests. Please try again in a minute."},
                status_code=429,
                headers={"Retry-After": "60"},
            )
    return await call_next(request)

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


# Plain `def`: the model runs in a worker thread and doesn't block other requests.
@app.post("/api/diagnose")
def diagnose_photo(photo: UploadFile, crop: Crop = Form()):
    # shortcut: the whole upload is received before this check; cap the body size in Caddy (#19).
    data = photo.file.read(MAX_PHOTO_BYTES + 1)
    if len(data) > MAX_PHOTO_BYTES:
        raise HTTPException(413, "The photo is larger than 10 MB.")
    try:
        load_photo(data)
    except ValueError as error:
        raise HTTPException(415, str(error)) from error
    return {"suggestions": diagnose(data, crop)}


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
            # Rows are passed on as they are: amounts are not rounded and an empty waiting
            # time stays null (D-11). No rows: the screen shows the no-pesticide advice.
            treatments, advice = db.allowed_treatments(
                pool, request.problem_id, request.days_to_harvest, request.water_nearby,
                request.tank_litres)
        except oracledb.DatabaseError as error:
            refuse(error, {20001, 20002, 20003, 20004})
        return {"treatments": treatments, "advice": advice, "mock": False}
    if request.problem_id == "tomato_mosaic_virus":  # a problem with no treatment
        return {"treatments": [], "advice": None, "mock": True, "demo": True}
    # Another tank or waiting time would get wrong amounts and unsafe products, so refuse it.
    case = (request.problem_id, request.tank_litres, request.days_to_harvest)
    if case != mocks.CASE:
        raise HTTPException(501, "No made-up reply for this case until the database is connected: "
                                 "use tomato_early_blight, 16 litres, 3 days.")
    return {"treatments": mocks.EARLY_BLIGHT, "advice": mocks.EARLY_BLIGHT_ADVICE, "mock": True, "demo": True}


@app.get("/api/check-product")
def check_product(http: Request, q: str = Query(min_length=1, max_length=200)):
    pool = pool_of(http)
    if pool is None:
        return {"matches": mocks.check_product(q), "mock": True, "demo": True}
    return {"matches": db.check_product(pool, q), "mock": False}


@app.get("/api/health")
def health(http: Request):
    # Always 200: "database" says whether cropdb answers, with no error text.
    return {"app": "ok", "database": db.status(pool_of(http))}


app.include_router(farmer.router)  # POST /api/farmer/session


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
