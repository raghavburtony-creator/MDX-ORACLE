"""The web API: the five requests of docs/architecture/endpoints.md (A8).

Run from the repo root:  uvicorn backend.app:app --reload
"""

import logging
from contextlib import asynccontextmanager
from pathlib import Path
from typing import Literal

import oracledb
from fastapi import FastAPI, Form, HTTPException, Query, Request, UploadFile
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, Field

from backend import db, mocks
from ml.diagnose import CROPS, diagnose, load_photo

MAX_PHOTO_BYTES = 10 * 1024 * 1024
FRONTEND = Path(__file__).resolve().parents[1] / "frontend" / "dist"

Crop = Literal[CROPS]

log = logging.getLogger(__name__)
# ASSUMPTION: the model's name in `scans.model_name` is the file ml/diagnose.py loads.
MODEL_NAME = "crop_model.onnx"


@asynccontextmanager
async def lifespan(app):
    """One connection pool for the app's life; none (mock replies) without DB_* settings."""
    db.load_env_file()
    config = db.settings()
    app.state.pool = db.create_pool(config) if config else None
    try:
        yield
    finally:
        if app.state.pool is not None:
            app.state.pool.close()
            app.state.pool = None


# ASSUMPTION: A8 names no fields. Request fields and the reply keys (suggestions, matches,
# treatments, advice, mock, fallback) were chosen here; docs/architecture/endpoints.md lists them.
app = FastAPI(title="MDX-ORACLE", lifespan=lifespan)

# advice_pkg errors that mean the request itself was wrong (db/README.md "Errors").
BAD_REQUEST = {20001: "Unknown problem.", 20002: "Days to harvest must be 0 or more.",
               20003: "Water nearby must be yes, no or not_sure.",
               20004: "Tank size must be more than 0 litres."}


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
    """The farmer's choice (Q-08). chosen_problem_id is empty for "None of these" and "Not sure"."""
    crop: Crop
    chosen_problem_id: str | None = Field(default=None, max_length=60)
    photo_guess: str | None = Field(default=None, max_length=60)
    photo_confidence: float | None = Field(default=None, ge=0, le=1)
    water_nearby: Literal["yes", "no", "not_sure"] | None = None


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
            return {"matches": [], "fallback": "tap_list", "mock": True}
        return {"matches": mocks.SYMPTOM_MATCHES, "mock": True}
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
        return {"treatments": [], "advice": None, "mock": True}
    # Another tank or waiting time would get wrong amounts and unsafe products, so refuse it.
    case = (request.problem_id, request.tank_litres, request.days_to_harvest)
    if case != mocks.CASE:
        raise HTTPException(501, "No made-up reply for this case until the database is connected: "
                                 "use tomato_early_blight, 16 litres, 3 days.")
    return {"treatments": mocks.EARLY_BLIGHT, "advice": mocks.EARLY_BLIGHT_ADVICE, "mock": True}


@app.post("/api/scans")
def save_scan(request: ScanRequest, http: Request):
    """Save one demo scan for the dashboard. A failed save is logged, never the farmer's problem."""
    pool = pool_of(http)
    if pool is None:
        return {"saved": False, "mock": True}
    try:
        db.save_scan(pool, request.crop, request.chosen_problem_id or None, MODEL_NAME,
                     request.photo_guess, request.photo_confidence, request.water_nearby)
    except Exception as error:  # noqa: BLE001 - nothing here may break the answer on screen
        # Only the error type and Oracle number: a driver message or traceback can carry the
        # DSN or host (A12).
        log.error("Could not save the scan: %s (ORA-%s)", type(error).__name__,
                  db.error_code(error) if isinstance(error, oracledb.DatabaseError) else "none")
        return {"saved": False, "mock": False}
    return {"saved": True, "mock": False}


@app.get("/api/check-product")
def check_product(http: Request, q: str = Query(min_length=1, max_length=200)):
    pool = pool_of(http)
    if pool is None:
        return {"matches": mocks.check_product(q), "mock": True}
    return {"matches": db.check_product(pool, q), "mock": False}


# Last, so the API routes win over the files.
if FRONTEND.is_dir():
    app.mount("/", StaticFiles(directory=FRONTEND, html=True))
