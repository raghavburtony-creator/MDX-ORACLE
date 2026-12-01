"""Farmer evidence submission and officer review (Issue #65, A21.13).

Farmer routes are owner-bound to the signed device identity. Officer routes expose no owner
hash or storage object name. Every review state change goes through Oracle review_pkg.
"""
from datetime import datetime, timezone
from io import BytesIO
import json
import logging
import re
from pathlib import Path
from typing import Literal

import oracledb
from fastapi import APIRouter, Depends, File, Form, Header, HTTPException, Query, Request, UploadFile
from fastapi.responses import JSONResponse, Response
from pydantic import BaseModel, Field
from PIL import Image, ImageOps

from backend import auth
from backend.config import get_settings
from backend.storage import CONTENT_TYPES, PhotoStorage, build_storage
from ml.diagnose import API_PHOTO_FORMATS, load_photo

router = APIRouter(prefix="/api", tags=["farmer reports"])
Crop = Literal["tomato", "chilli", "cabbage"]
PRECISION = Literal["LOCALITY", "UNKNOWN"]
DECISIONS = {"UNDER_REVIEW", "NEEDS_INFO", "VERIFIED", "REJECTED", "RESOLVED"}
MAX_REPORT_PHOTO_BYTES = 8 * 1024 * 1024
LABELS_PATH = Path(__file__).resolve().parents[2] / "ml" / "models" / "labels.json"
with LABELS_PATH.open(encoding="utf-8") as labels_file:
    AI_CANDIDATES = frozenset(json.load(labels_file))

# The farmer may confirm a manually selected problem that the photo model does not predict.
# Validate that choice against the selected crop in the database; only ai_candidate is model-limited.
PROBLEM_EXISTS = """
    SELECT problem_id FROM problems
     WHERE problem_id = :problem_id AND crop_id = :crop_id
"""

INSERT_REPORT = """
    INSERT INTO farmer_reports
      (owner_hash, crop_id, problem_id, ai_candidate, ai_confidence,
       farmer_confirmed, description, photo_object_name, photo_content_type,
       locality, location_precision, data_source, demo_flag, client_submission_id)
    VALUES
      (:owner_hash, :crop_id, :problem_id, :ai_candidate, :ai_confidence,
       'Y', :description, :photo_object_name, :photo_content_type,
       :locality, :location_precision, 'APP', 'N', :client_submission_id)
    RETURNING report_id, EXTRACT(YEAR FROM submitted_at) INTO :new_id, :new_year
"""
# Issue #78: a repeated Idempotency-Key from the same farmer finds the first report.
FIND_BY_KEY = """
    SELECT report_id, EXTRACT(YEAR FROM submitted_at) AS ref_year, status
      FROM farmer_reports
     WHERE owner_hash = :owner_hash AND client_submission_id = :client_submission_id
"""
# Issue #78: the farmer's own reports. Every query filters by owner_hash from the token.
MY_REPORTS = """
    SELECT r.report_id, EXTRACT(YEAR FROM r.submitted_at) AS ref_year, r.crop_id,
           SYS_EXTRACT_UTC(r.submitted_at) AS submitted_at,
           SUBSTR(r.description, 1, 80) AS description, r.status,
           SYS_EXTRACT_UTC(GREATEST(
             r.submitted_at,
             NVL((SELECT MAX(v.reviewed_at) FROM report_reviews v
                   WHERE v.report_id = r.report_id), r.submitted_at),
             NVL((SELECT MAX(p.created_at) FROM report_replies p
                   WHERE p.report_id = r.report_id), r.submitted_at)
           )) AS last_update
      FROM farmer_reports r
     WHERE r.owner_hash = :owner_hash
     ORDER BY r.submitted_at DESC, r.report_id DESC
     FETCH FIRST 100 ROWS ONLY
"""
MY_REPORT = """
    SELECT report_id, EXTRACT(YEAR FROM submitted_at) AS ref_year, crop_id, problem_id,
           description, locality, location_precision,
           SYS_EXTRACT_UTC(submitted_at) AS submitted_at, status
      FROM farmer_reports
     WHERE report_id = :report_id AND owner_hash = :owner_hash
"""
# reviewer_id is never selected: the farmer sees the decision, date and note only.
MY_REVIEWS = """
    SELECT SYS_EXTRACT_UTC(reviewed_at) AS reviewed_at, decision, notes
      FROM report_reviews WHERE report_id = :report_id
     ORDER BY reviewed_at, review_id
"""
MY_REPLIES = """
    SELECT SYS_EXTRACT_UTC(created_at) AS created_at, body
      FROM report_replies WHERE report_id = :report_id
     ORDER BY created_at, reply_id
"""
# The status test is part of the INSERT, so a status change cannot slip in between a check
# and the write. One answer per officer request: a second reply is refused until the officer
# asks again (a NEEDS_INFO review newer than the last reply), so one farmer cannot flood the
# officer's view.
INSERT_REPLY = """
    INSERT INTO report_replies (report_id, body)
    SELECT r.report_id, :body FROM farmer_reports r
     WHERE r.report_id = :report_id AND r.owner_hash = :owner_hash AND r.status = 'NEEDS_INFO'
       AND NOT EXISTS (
         SELECT 1 FROM report_replies p
          WHERE p.report_id = r.report_id
            AND p.created_at > (SELECT MAX(v.reviewed_at) FROM report_reviews v
                                 WHERE v.report_id = r.report_id AND v.decision = 'NEEDS_INFO'))
"""
LIST_REPORTS = """
    SELECT report_id, crop_id, problem_id, ai_candidate, ai_confidence,
           description, locality, location_precision, submitted_at, status,
           CASE WHEN photo_object_name IS NULL THEN 'N' ELSE 'Y' END AS photo_available
      FROM farmer_reports
     WHERE (:status IS NULL OR status = :status)
     ORDER BY submitted_at DESC, report_id DESC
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


def _as_utc(value):
    """A naive datetime from SYS_EXTRACT_UTC is UTC: tag it, so the JSON ends in Z and a phone in
    Mauritius does not read it as local time (4 hours early)."""
    if isinstance(value, datetime) and value.tzinfo is None:
        return value.replace(tzinfo=timezone.utc)
    return value


def _query_utc(pool, sql: str, binds: dict):
    """_query for the farmer's own reports: every datetime comes back timezone-aware UTC."""
    return [{key: _as_utc(value) for key, value in row.items()} for row in _query(pool, sql, binds)]


def _pool(request: Request):
    pool = getattr(request.app.state, "pool", None)
    if pool is None:
        raise HTTPException(503, "Farmer reports are unavailable until the database is connected.")
    return pool


def _sanitize_photo(data: bytes) -> tuple[bytes, str]:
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


# ASSUMPTION: the farmer-facing reference is R-<year>-<report number, 6 digits>, worked out
# from the report, not stored. A reference that does not match a report of the caller is 404.
REF_PATTERN = re.compile(r"^R-(\d{4})-(\d{6})$")
# ASSUMPTION: the phone's submission id is 8-64 letters, digits or hyphens (a UUID fits).
KEY_PATTERN = re.compile(r"^[A-Za-z0-9-]{8,64}$")
MOCK_REF = "R-2026-000001"


def make_ref(year, report_id) -> str:
    return f"R-{int(year):04d}-{int(report_id):06d}"


def _db_error_code(error):
    return getattr(error.args[0], "code", None) if error.args else None


def _find_by_key(pool, owner_hash: str, key: str):
    rows = _query(pool, FIND_BY_KEY, {"owner_hash": owner_hash, "client_submission_id": key})
    return rows[0] if rows else None


def _already_received(row):
    return JSONResponse({"report_id": int(row["report_id"]),
                         "ref": make_ref(row["ref_year"], row["report_id"]),
                         "status": row["status"], "message": "Already received"}, 200)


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
    idempotency_key: str | None = Header(default=None),
    claims: dict = Depends(auth.require_farmer),
):
    """Save a farmer-confirmed report and its validated photo as a private object.

    With an Idempotency-Key header (the phone's submission id), a repeat from the same farmer
    returns the first report (200, same ref) and writes nothing (Issue #78).
    """
    if idempotency_key is not None and not KEY_PATTERN.fullmatch(idempotency_key):
        raise HTTPException(422, "Idempotency-Key must be 8 to 64 letters, digits or hyphens.")
    if not farmer_confirmed:
        raise HTTPException(422, "Confirm the reported problem before sending.")
    if not problem_id.startswith(f"{crop}_"):
        raise HTTPException(422, "Choose a known problem for the selected crop.")
    pool = _pool(request)
    known_problem = _query(pool, PROBLEM_EXISTS, {"problem_id": problem_id, "crop_id": crop})
    if not known_problem:
        raise HTTPException(422, "Choose a known problem for the selected crop.")
    if ai_candidate and ai_candidate not in AI_CANDIDATES:
        raise HTTPException(422, "The AI candidate is not a known model label.")
    if ai_candidate and not ai_candidate.startswith(f"{crop}_"):
        raise HTTPException(422, "The AI candidate must belong to the selected crop.")
    if location_precision == "LOCALITY" and not (locality and locality.strip()):
        raise HTTPException(422, "A locality is required for LOCALITY precision.")
    if location_precision == "UNKNOWN" and locality:
        raise HTTPException(422, "Do not send a locality when location precision is UNKNOWN.")

    if idempotency_key:
        # Before reading the photo or touching storage: a retry costs nothing.
        first = _find_by_key(_pool(request), claims["sub"], idempotency_key)
        if first:
            return _already_received(first)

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
            new_year = cursor.var(oracledb.NUMBER)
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
                "client_submission_id": idempotency_key or None,
                "new_id": new_id,
                "new_year": new_year,
            })
            connection.commit()
            report_id = int(new_id.getvalue()[0])
            ref = make_ref(new_year.getvalue()[0], report_id)
    except HTTPException:
        _delete_stored_photo(storage, object_name)
        raise
    except oracledb.DatabaseError as error:
        _delete_stored_photo(storage, object_name)
        # ORA-00001: two sends with the same key raced; the other one won, so answer with it.
        if idempotency_key and _db_error_code(error) == 1:
            first = _find_by_key(_pool(request), claims["sub"], idempotency_key)
            if first:
                return _already_received(first)
        logging.getLogger(__name__).warning("Could not save farmer report.")
        raise HTTPException(503, "The report could not be saved. Please try again.") from None
    except Exception:
        _delete_stored_photo(storage, object_name)
        # Do not log driver text, which can contain connection details or identifiers.
        logging.getLogger(__name__).warning("Could not save farmer report.")
        raise HTTPException(503, "The report could not be saved. Please try again.") from None
    return {"report_id": report_id, "ref": ref, "status": "NEW", "message": "Awaiting verification"}


@router.get("/officer/farmer-reports")
def list_reports(
    request: Request,
    limit: int = Query(default=100, ge=1, le=500),
    status: Literal["NEW", "UNDER_REVIEW", "NEEDS_INFO", "VERIFIED", "REJECTED", "RESOLVED"] | None = Query(default=None),
    claims: dict = Depends(auth.require_role("OFFICER", "DATA_REVIEWER", "ADMIN")),
):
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
            raise HTTPException(422, "The reviewer or decision input is invalid.") from None
        raise
    report = _query(pool, GET_REPORT, {"report_id": report_id})
    reviews = _query(pool, LIST_REVIEWS, {"report_id": report_id})
    if not report:
        raise HTTPException(404, "Farmer report not found.")
    return {"report": report[0], "reviews": reviews}


# --- My Reports (Issue #78): the farmer's own reports, timeline and reply -----------------

MOCK_SUBMITTED_AT = "2026-11-30T08:00:00+04:00"
MOCK_ASKED_AT = "2026-11-30T14:00:00+04:00"
# Shown only when no database is connected, and always flagged `mock: true`. Not a real report.
MOCK_DETAIL = {
    "ref": MOCK_REF, "crop": "tomato", "problem_id": "tomato_early_blight",
    "description": "Brown spots on lower leaves (sample, not a real report)",
    "locality": None, "location_precision": "UNKNOWN", "created_at": MOCK_SUBMITTED_AT,
    "status": "NEEDS_INFO",
    "timeline": [
        {"kind": "submitted", "at": MOCK_SUBMITTED_AT, "status": "NEW", "note": None},
        {"kind": "review", "at": MOCK_ASKED_AT, "status": "NEEDS_INFO",
         "note": "Please send a photo of the underside of the leaf."},
    ],
    "officer_reply": {"at": MOCK_ASKED_AT, "status": "NEEDS_INFO",
                      "note": "Please send a photo of the underside of the leaf."},
    "open_request": {"at": MOCK_ASKED_AT,
                     "note": "Please send a photo of the underside of the leaf."},
}


class ReplyRequest(BaseModel):
    body: str = Field(min_length=1, max_length=1000)


def _mock_list():
    return {"reports": [{
        "ref": MOCK_REF, "crop": MOCK_DETAIL["crop"], "created_at": MOCK_SUBMITTED_AT,
        "description": MOCK_DETAIL["description"][:80], "status": "NEEDS_INFO",
        "last_update": MOCK_ASKED_AT}], "mock": True, "demo": True}


def _own_report(pool, ref: str, owner_hash: str):
    """The caller's report for this reference, else 404 (never 403: existence is not leaked)."""
    match = REF_PATTERN.fullmatch(ref)
    rows = _query_utc(pool, MY_REPORT, {"report_id": int(match.group(2)), "owner_hash": owner_hash}) \
        if match else []
    if not rows or int(rows[0]["ref_year"]) != int(match.group(1)):
        raise HTTPException(404, "Report not found.")
    return rows[0]


def _detail(pool, report: dict) -> dict:
    """The report, its timeline and the officer's last words. Never reviewer ids or owner hash."""
    reviews = _query_utc(pool, MY_REVIEWS, {"report_id": report["report_id"]})
    replies = _query_utc(pool, MY_REPLIES, {"report_id": report["report_id"]})
    events = [{"kind": "submitted", "at": report["submitted_at"], "status": "NEW", "note": None}]
    events += [{"kind": "review", "at": row["reviewed_at"], "status": row["decision"],
                "note": row["notes"]} for row in reviews]
    events += [{"kind": "reply", "at": row["created_at"], "status": None, "body": row["body"]}
               for row in replies]
    # sorted() is stable: events at the same instant keep submitted, reviews, replies order.
    events.sort(key=lambda event: event["at"])
    noted = [event for event in events if event["kind"] == "review" and event["note"]]
    asked = [event for event in events
             if event["kind"] == "review" and event["status"] == "NEEDS_INFO"]
    # A reply never changes the status, so the status alone cannot tell whether it was answered.
    answered = bool(asked) and any(row["created_at"] > asked[-1]["at"] for row in replies)
    return {
        "ref": make_ref(report["ref_year"], report["report_id"]),
        "crop": report["crop_id"], "problem_id": report["problem_id"],
        "description": report["description"], "locality": report["locality"],
        "location_precision": report["location_precision"],
        "created_at": report["submitted_at"], "status": report["status"],
        "timeline": events,
        "officer_reply": ({"at": noted[-1]["at"], "status": noted[-1]["status"],
                           "note": noted[-1]["note"]} if noted else None),
        # Only while the officer is still waiting for the farmer's answer.
        "open_request": ({"at": asked[-1]["at"], "note": asked[-1]["note"]}
                         if report["status"] == "NEEDS_INFO" and asked and not answered else None),
    }


# `mine` is declared before `{ref}` so that it is not read as a reference.
@router.get("/farmer-reports/mine")
def my_reports(request: Request, claims: dict = Depends(auth.require_farmer)):
    """The caller's own reports, newest first. Another farmer's report never appears."""
    pool = getattr(request.app.state, "pool", None)
    if pool is None:
        return _mock_list()
    rows = _query_utc(pool, MY_REPORTS, {"owner_hash": claims["sub"]})
    return {"reports": [{
        "ref": make_ref(row["ref_year"], row["report_id"]), "crop": row["crop_id"],
        "created_at": row["submitted_at"], "description": row["description"],
        "status": row["status"], "last_update": row["last_update"]} for row in rows],
        "mock": False}


@router.get("/farmer-reports/{ref}")
def my_report(ref: str, request: Request, claims: dict = Depends(auth.require_farmer)):
    pool = getattr(request.app.state, "pool", None)
    if pool is None:
        if ref != MOCK_REF:
            raise HTTPException(404, "Report not found.")
        return MOCK_DETAIL | {"mock": True, "demo": True}
    return _detail(pool, _own_report(pool, ref, claims["sub"])) | {"mock": False}


@router.post("/farmer-reports/{ref}/reply", status_code=201)
def reply_to_officer(ref: str, reply: ReplyRequest, request: Request,
                     claims: dict = Depends(auth.require_farmer)):
    """The farmer's answer to a NEEDS_INFO request. Never changes the status (review_pkg does)."""
    body = reply.body.strip()
    if not body:
        raise HTTPException(422, "Write your answer before sending.")
    pool = getattr(request.app.state, "pool", None)
    if pool is None:
        if ref != MOCK_REF:
            raise HTTPException(404, "Report not found.")
        return MOCK_DETAIL | {"mock": True, "demo": True}  # nothing is written without a database
    report = _own_report(pool, ref, claims["sub"])
    try:
        with pool.acquire() as connection, connection.cursor() as cursor:
            cursor.execute(INSERT_REPLY, {"report_id": report["report_id"], "body": body,
                                          "owner_hash": claims["sub"]})
            written = cursor.rowcount
            connection.commit()
    except Exception as error:
        # Only the type and the Oracle number: never the answer, which is the farmer's text.
        code = _db_error_code(error) if isinstance(error, oracledb.DatabaseError) else None
        logging.getLogger(__name__).warning(
            "Could not save farmer reply (%s, code=%s)", type(error).__name__,
            code if code is not None else "none")
        raise HTTPException(503, "Your answer could not be saved. Please try again.") from None
    if not written:
        raise HTTPException(409, "The officer is not waiting for an answer on this report. If you already answered, the officer will look at it.")
    return _detail(pool, _own_report(pool, ref, claims["sub"])) | {"mock": False}
