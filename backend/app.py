"""The web API: the four requests of docs/architecture/endpoints.md (A8).

Run from the repo root:  uvicorn backend.app:app --reload
"""

from pathlib import Path
from typing import Literal

from fastapi import FastAPI, Form, HTTPException, Query, UploadFile
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, Field

from backend import mocks
from ml.diagnose import CROPS, diagnose, load_photo

MAX_PHOTO_BYTES = 10 * 1024 * 1024
FRONTEND = Path(__file__).resolve().parents[1] / "frontend" / "dist"

Crop = Literal[CROPS]

# ASSUMPTION: A8 names no fields. Request fields and the reply keys (suggestions, matches,
# treatments, advice, mock) were chosen here; docs/architecture/endpoints.md lists them.
app = FastAPI(title="MDX-ORACLE")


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
def symptoms(request: SymptomsRequest):
    matches = mocks.SYMPTOM_MATCHES if request.crop == "tomato" else []
    return {"matches": matches, "mock": True}


@app.post("/api/recommend")
def recommend(request: RecommendRequest):
    if request.problem_id == "tomato_mosaic_virus":  # a problem with no treatment
        return {"treatments": [], "advice": None, "mock": True}
    # Another tank or waiting time would get wrong amounts and unsafe products, so refuse it.
    case = (request.problem_id, request.tank_litres, request.days_to_harvest)
    if case != mocks.CASE:
        raise HTTPException(501, "No made-up reply for this case until the database is connected: "
                                 "use tomato_early_blight, 16 litres, 3 days.")
    return {"treatments": mocks.EARLY_BLIGHT, "advice": mocks.EARLY_BLIGHT_ADVICE, "mock": True}


@app.get("/api/check-product")
def check_product(q: str = Query(min_length=1, max_length=200)):
    return {"matches": mocks.check_product(q), "mock": True}


# Last, so the API routes win over the files.
if FRONTEND.is_dir():
    app.mount("/", StaticFiles(directory=FRONTEND, html=True))
