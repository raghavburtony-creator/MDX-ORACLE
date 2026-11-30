"""Farmer evidence submission and officer review (Issue #65, A21.13).

Farmer routes are owner-bound to the signed device identity. Officer routes expose no owner
hash or storage object name. Every review state change goes through Oracle review_pkg.
"""
from csv import DictReader
from io import BytesIO
import json
import logging
from pathlib import Path
from typing import Literal

import oracledb
from fastapi import APIRouter, Depends, File, Form, HTTPException, Query, Request, UploadFile
from fastapi.responses import Response
from PIL import Image
from PIL import Image, ImageOps

from backend import auth
from backend.config import get_settings
from backend.storage import CONTENT_TYPES, PhotoStorage, build_storage
from ml.diagnose import API_PHOTO_FORMATS, load_photo

router = APIRouter(prefix="/api", tags=["farmer reports"])
Crop = Literal["tomato"]
PRECISION = Literal["LOCALITY", "UNKNOWN"]
DECISIONS = {"UNDER_REVIEW", "NEEDS_INFO", "VERIFIED", "REJECTED", "RESOLVED"}
MAX_REPORT_PHOTO_BYTES = 8 * 1024 * 1024
DATA_PROBLEMS_PATH = Path(__file__).resolve().parents[2] / "data" / "problems.csv"
LABELS_PATH = Path(__file__).resolve().parents[2] / "ml" / "models" / "labels.json"
with DATA_PROBLEMS_PATH.open(encoding="utf-8", newline="") as _problems_file:
    SUPPORTED_PROBLEM_IDS = frozenset(row["problem_id"] for row in DictReader(_problems_file))
AI_PROBLEM_IDS = frozenset(json.loads(LABELS_PATH.read_text(encoding="utf-8"))) & SUPPORTED_PROBLEM_IDS
Crop = Literal["tomato", "chilli", "cabbage"]
PRECISION = Literal["LOCALITY", "UNKNOWN"]
DECISIONS = {"UNDER_REVIEW", "NEEDS_INFO", "VERIFIED", "REJECTED", "RESOLVED"}
MAX_REPORT_PHOTO_BYTES = 8 * 1024 * 1024
LABELS_PATH = Path(__file__).resolve().parents[2] / "ml" / "models" / "labels.json"
with LABELS_PATH.open(encoding="utf-8") as labels_file:
    AI_CANDIDATES = frozenset(json.load(labels_file))

INSERT_REPORT = """
    INSERT INTO farmer_reports
      (owner_hash, crop_id, problem_id, ai_candidate, ai_confidence,
       farmer_confirmed, description, photo_object_name, photo_content_type,
       locality, location_precision, data_source, demo_flag)
    VALUES
      (:owner_hash, :crop_id, :problem_id, :ai_candidate, :ai_confidence,
       'Y', :description, :photo_object_name, :photo_content_type,
       :locality, :location_precision, 'APP', 'N')
    RETURNING report_id INTO :new_id
"""
LIST_REPORTS = """
    SELECT report_id, crop_id, problem_id, ai_candidate, ai_confidence,
           description, locality, location_precision, submitted_at, status,
           CASE WHEN photo_object_name IS NULL THEN 'N' ELSE 'Y' END AS photo_available
      FROM farmer_reports
     WHERE (:status IS NULL OR status = :status)
     ORDER BY submitted_at DESC, report_id DESC
     FETCH FIRST :row_limit ROWS ONLY
     FETCH FIRST :limit ROWS ONLY
"""
GET_PHOTO = """
    SELECT photo_object_name, photo_content_type
      FROM farmer_reports WHERE report_id = :report_id
"""
GET_REPORT = """
    SELECT report_id, crop_id, problem_id, ai_candidate, ai_confidence,
           description, locality, location_precision, submitted_at, status,
           CASE WHEN photo_object_name IS NULL THEN 'N' ELSE 'Y' END AS photo_available
      FROM farmer_reports WHERE report_id = :report_id
"""
LIST_REVIEWS = """
    SELECT reviewer_id, reviewer_role, reviewed_at, previous_status, decision, notes
      FROM report_reviews WHERE report_id = :report_id
     ORDER BY reviewed_at, review_id
"""
REVIEW_REPORT = """
    BEGIN review_pkg.review_report(
      p_report_id => :report_id,
      p_reviewer_id => :reviewer_id,
      p_reviewer_role => :reviewer_role,
      p_decision => :decision,
      p_notes => :notes
    ); END;
"""


def _storage(request: Request) -> PhotoStorage:
    storage = getattr(request.app.state, "report_storage", None)
    if storage is not None:
        return storage
    try:
        storage = build_storage(get_settings().app_env)
        config = getattr(request.app.state, "config", None)
        app_env = getattr(config, "app_env", None) or get_settings().app_env
        storage = build_storage(app_env)
    except Exception:
        raise HTTPException(503, "Report photo storage is not available.") from None
    request.app.state.report_storage = storage
    return storage


def _query(pool, sql: str, binds: dict):
    with pool.acquire() as connection, connection.cursor() as cursor:
        cursor.execute(sql, binds)
        columns = [column[0].lower() for column in cursor.description]
        return [dict(zip(columns, row)) for row in cursor.fetchall()]


def _pool(request: Request):
    pool = getattr(request.app.state, "pool", None)
    if pool is None:
        raise HTTPException(503, "Farmer reports are unavailable until the database is connected.")
    return pool


def _sanitize_photo(data: bytes) -> tuple[bytes, str]:
    """Validate and re-encode the image so uploaded EXIF metadata (including GPS) is dropped."""
    try:
        with Image.open(BytesIO(data), formats=API_PHOTO_FORMATS) as image:
            image_format = image.format
            image.load()
            cleaned = BytesIO()
            image.save(cleaned, format=image_format)
        # Keep the diagnosis loader's stricter image checks as a second validation step.
        load_photo(cleaned.getvalue(), allowed_formats=API_PHOTO_FORMATS)
    except (ValueError, OSError, Image.DecompressionBombError):
        raise HTTPException(415, "The file is not a readable JPEG, PNG or WebP photo.") from None
    return cleaned.getvalue(), CONTENT_TYPES[image_format][0]
    """Validate and re-encode the image so EXIF GPS and other metadata are not retained."""
    try:
        load_photo(data, allowed_formats=API_PHOTO_FORMATS)
        with Image.open(BytesIO(data), formats=API_PHOTO_FORMATS) as source:
            image_format = source.format
            image = ImageOps.exif_transpose(source)
            if image_format == "JPEG" and image.mode not in ("RGB", "L"):
                image = image.convert("RGB")
            output = BytesIO()
            image.save(output, format=image_format)
    except (ValueError, OSError, Image.DecompressionBombError):
        raise HTTPException(415, "The file is not a readable JPEG, PNG or WebP photo.") from None
    return output.getvalue(), CONTENT_TYPES[image_format][0]


def _delete_stored_photo(storage: PhotoStorage, object_name: str | None) -> None:
    if not object_name:
        return
    try:
        storage.delete(object_name)
    except Exception:
        logging.getLogger(__name__).warning("Could not clean up an uncommitted report photo.")


@router.post("/farmer-reports", status_code=201)
def submit_report(
    request: Request,
    crop: Crop = Form(...),
    problem_id: str = Form(..., min_length=1, max_length=60),
    description: str = Form(..., min_length=1, max_length=1000),
    farmer_confirmed: bool = Form(...),
    photo: UploadFile = File(...),
    ai_candidate: str | None = Form(default=None, max_length=60),
    ai_confidence: float | None = Form(default=None, ge=0, le=1),
    locality: str | None = Form(default=None, max_length=120),
    location_precision: PRECISION = Form(default="UNKNOWN"),
    claims: dict = Depends(auth.require_farmer),
):
    """Save a farmer-confirmed report and its validated photo as a private object."""
    if not farmer_confirmed:
        raise HTTPException(422, "Confirm the reported problem before sending.")
    if problem_id not in SUPPORTED_PROBLEM_IDS or not problem_id.startswith(f"{crop}_") or (
        ai_candidate and (
            not ai_candidate.startswith(f"{crop}_") or ai_candidate not in AI_PROBLEM_IDS
        )
    ):
        raise HTTPException(422, "Problem ids must belong to the selected crop and the supported problem list.")
    if not description.strip():
        raise HTTPException(422, "Describe the reported problem.")
    if (ai_candidate is None) != (ai_confidence is None):
        raise HTTPException(422, "AI candidate and confidence must be supplied together.")
    if problem_id not in AI_CANDIDATES or not problem_id.startswith(f"{crop}_"):
        raise HTTPException(422, "Choose a known problem for the selected crop.")
    if ai_candidate and ai_candidate not in AI_CANDIDATES:
        raise HTTPException(422, "The AI candidate is not a known model label.")
    if ai_candidate and not ai_candidate.startswith(f"{crop}_"):
        raise HTTPException(422, "The AI candidate must belong to the selected crop.")
    if location_precision == "LOCALITY" and not (locality and locality.strip()):
        raise HTTPException(422, "A locality is required for LOCALITY precision.")
    if location_precision == "UNKNOWN" and locality:
        raise HTTPException(422, "Do not send a locality when location precision is UNKNOWN.")

    data = photo.file.read(MAX_REPORT_PHOTO_BYTES + 1)
    if len(data) > MAX_REPORT_PHOTO_BYTES:
        raise HTTPException(413, "The photo is larger than 8 MB.")
    data, content_type = _sanitize_photo(data)
    storage = _storage(request)
    object_name = None
    try:
        object_name = storage.put(data, content_type)
        pool = _pool(request)
        with pool.acquire() as connection, connection.cursor() as cursor:
            new_id = cursor.var(oracledb.NUMBER)
            cursor.execute(INSERT_REPORT, {
                "owner_hash": claims["sub"],
                "crop_id": crop,
                "problem_id": problem_id,
                "ai_candidate": ai_candidate,
                "ai_confidence": ai_confidence,
                "description": description.strip(),
                "photo_object_name": object_name,
                "photo_content_type": content_type,
                "locality": locality.strip() if locality else None,
                "location_precision": location_precision,
                "new_id": new_id,
            })
            connection.commit()
            report_id = int(new_id.getvalue()[0])
    except Exception as error:
        if object_name:
            try:
                storage.delete(object_name)
            except Exception:
                pass
        if isinstance(error, HTTPException):
            raise
    except HTTPException:
        _delete_stored_photo(storage, object_name)
        raise
    except Exception:
        _delete_stored_photo(storage, object_name)
        # Do not log driver text, which can contain connection details or identifiers.
        logging.getLogger(__name__).warning("Could not save farmer report.")
        raise HTTPException(503, "The report could not be saved. Please try again.") from None
    return {"report_id": report_id, "status": "NEW", "message": "Awaiting verification"}


@router.get("/farmer-reports")
@router.get("/officer/farmer-reports")
def list_reports(
    request: Request,
    limit: int = Query(default=100, ge=1, le=500),
    status: Literal["NEW", "UNDER_REVIEW", "NEEDS_INFO", "VERIFIED", "REJECTED", "RESOLVED"] | None = Query(default=None),
    claims: dict = Depends(auth.require_role("OFFICER", "DATA_REVIEWER", "ADMIN")),
):
    """Bounded, optionally filtered officer queue; never exposes owner hashes or object names."""
    del claims
    return {"reports": _query(_pool(request), LIST_REPORTS, {
        "status": status,
        "row_limit": limit,
    })}


@router.get("/farmer-reports/{report_id}/photo")
    """Paginated officer queue; never returns the owner hash or private object name."""
    del claims
    return {"reports": _query(_pool(request), LIST_REPORTS, {"limit": limit, "status": status})}


@router.get("/officer/farmer-reports/{report_id}/photo")
def report_photo(report_id: int, request: Request,
                 claims: dict = Depends(auth.require_role("OFFICER", "DATA_REVIEWER", "ADMIN"))):
    """Stream a private report photo only after an officer role check."""
    del claims
    rows = _query(_pool(request), GET_PHOTO, {"report_id": report_id})
    if not rows or not rows[0]["photo_object_name"]:
        raise HTTPException(404, "Report photo not found.")
    try:
        data, content_type = _storage(request).get(rows[0]["photo_object_name"])
    except Exception:
        raise HTTPException(404, "Report photo not found.") from None
    if content_type not in {value[0] for value in CONTENT_TYPES.values()}:
        raise HTTPException(404, "Report photo not found.")
    return Response(data, media_type=content_type, headers={
        "Cache-Control": "private, no-store",
        "X-Content-Type-Options": "nosniff",
        "Content-Disposition": "inline",
    })


@router.post("/farmer-reports/{report_id}/review")
@router.post("/officer/farmer-reports/{report_id}/review")
def review_report(
    report_id: int,
    request: Request,
    decision: str = Form(...),
    notes: str | None = Form(default=None, max_length=2000),
    claims: dict = Depends(auth.require_role("OFFICER", "DATA_REVIEWER", "ADMIN")),
):
    """Record a review and change status only through review_pkg."""
    if decision not in DECISIONS:
        raise HTTPException(422, "Choose a valid report review decision.")
    pool = _pool(request)
    try:
        with pool.acquire() as connection, connection.cursor() as cursor:
            cursor.execute(REVIEW_REPORT, {
                "report_id": report_id,
                "reviewer_id": claims["sub"],
                "reviewer_role": claims["role"],
                "decision": decision,
                "notes": notes.strip() if notes else None,
            })
            connection.commit()
    except oracledb.DatabaseError as error:
        code = getattr(error.args[0], "code", None) if error.args else None
        if code == 20001:
            raise HTTPException(404, "Farmer report not found.") from None
        if code == 20002:
            raise HTTPException(409, "That report status change is not allowed.") from None
        if code == 20003:
            raise HTTPException(422, "The reviewer or decision is invalid.") from None
            raise HTTPException(422, "The reviewer or decision input is invalid.") from None
        raise
    report = _query(pool, GET_REPORT, {"report_id": report_id})
    reviews = _query(pool, LIST_REVIEWS, {"report_id": report_id})
    if not report:
        raise HTTPException(404, "Farmer report not found.")
    return {"report": report[0], "reviews": reviews}
