"""Owner-scoped crop profiles and dated general notes (Issue #167).

Crop profiles and notes reuse the #61 schema. Every profile and note read or write is
reached through the authenticated FARMER owner id; the raw device key is never stored.
"""
from typing import Literal

import oracledb
from fastapi import APIRouter, Depends, HTTPException, Request
from pydantic import BaseModel, Field

from backend import auth

router = APIRouter(prefix="/api", tags=["my-crops"])

CropId = Literal["tomato", "chilli", "cabbage"]


class CropProfileInput(BaseModel):
    crop_id: CropId
    nickname: str | None = Field(default=None, max_length=100)
    locality: str | None = Field(default=None, max_length=120)
    farm_id: int | None = Field(default=None, gt=0)


class CropNoteInput(BaseModel):
    note_text: str = Field(min_length=1, max_length=2000)


PROFILE_COLUMNS = """
    SELECT p.profile_id, p.crop_id, c.name_en AS crop_name, p.nickname, p.locality,
           p.date_added, f.name AS farm_name, f.locality AS farm_locality
    FROM crop_profiles p
    JOIN crops c ON c.crop_id = p.crop_id
    LEFT JOIN farms f ON f.farm_id = p.farm_id AND f.owner_id = p.owner_id
"""

NOTES_COLUMNS = """
    SELECT n.note_id, n.profile_id, n.note_text, n.noted_at
    FROM crop_notes n
    JOIN crop_profiles p ON p.profile_id = n.profile_id
"""


def _pool(request: Request):
    pool = getattr(request.app.state, "pool", None)
    if pool is None:
        raise HTTPException(503, "Crop records are unavailable until the database is connected.")
    return pool


def _query(pool, sql: str, binds: dict) -> list[dict]:
    """Run fixed SQL with bind variables and return lower-case column names."""
    with pool.acquire() as connection, connection.cursor() as cursor:
        cursor.execute(sql, binds)
        names = [column[0].lower() for column in cursor.description]
        return [dict(zip(names, row)) for row in cursor.fetchall()]


def _one(rows: list[dict]) -> dict:
    if not rows:
        raise HTTPException(404, "Crop not found.")
    return rows[0]


def _notes(pool, owner_id: str, profile_id: int | None = None) -> list[dict]:
    sql = NOTES_COLUMNS + " WHERE p.owner_id = :owner_id"
    binds = {"owner_id": owner_id}
    if profile_id is not None:
        sql += " AND p.profile_id = :profile_id"
        binds["profile_id"] = profile_id
    sql += " ORDER BY n.noted_at DESC, n.note_id DESC"
    return _query(pool, sql, binds)


def _owned_profile(pool, profile_id: int, owner_id: str) -> dict:
    profile = _one(_query(
        pool,
        PROFILE_COLUMNS + " WHERE p.profile_id = :profile_id AND p.owner_id = :owner_id",
        {"profile_id": profile_id, "owner_id": owner_id},
    ))
    profile["notes"] = _notes(pool, owner_id, profile_id)
    return profile


def _insert_id(pool, sql: str, binds: dict) -> int:
    """Insert one row and return its generated identity, committing the write."""
    with pool.acquire() as connection, connection.cursor() as cursor:
        generated = cursor.var(oracledb.NUMBER)
        try:
            cursor.execute(sql, {**binds, "new_id": generated})
            row_id = generated.getvalue()
            if isinstance(row_id, (list, tuple)):
                row_id = row_id[0]
            connection.commit()
        except oracledb.IntegrityError:
            raise HTTPException(409, "The crop record could not be saved.") from None
    return int(row_id)


@router.get("/my-crops")
def list_my_crops(request: Request, claims: dict = Depends(auth.require_farmer)):
    """Return only this farmer's profiles and the notes attached to those profiles."""
    pool = _pool(request)
    crops = _query(
        pool,
        PROFILE_COLUMNS + """
        WHERE p.owner_id = :owner_id
        ORDER BY p.date_added DESC, p.profile_id DESC
        """,
        {"owner_id": claims["sub"]},
    )
    notes = _notes(pool, claims["sub"])
    grouped: dict[int, list[dict]] = {}
    for note in notes:
        grouped.setdefault(note["profile_id"], []).append({
            "note_id": note["note_id"],
            "profile_id": note["profile_id"],
            "note_text": note["note_text"],
            "noted_at": note["noted_at"],
        })
    for crop in crops:
        crop["notes"] = grouped.get(crop["profile_id"], [])
    return {"crops": crops}


@router.post("/my-crops", status_code=201)
def create_my_crop(
    body: CropProfileInput,
    request: Request,
    claims: dict = Depends(auth.require_farmer),
):
    """Create a profile for the caller; an optional farm must belong to the same caller."""
    pool = _pool(request)
    owner_id = claims["sub"]
    if body.farm_id is not None:
        farm = _query(
            pool,
            "SELECT farm_id FROM farms WHERE farm_id = :farm_id AND owner_id = :owner_id",
            {"farm_id": body.farm_id, "owner_id": owner_id},
        )
        if not farm:
            # Do not disclose whether another farmer's farm id exists.
            raise HTTPException(404, "Farm not found.")

    profile_id = _insert_id(
        pool,
        """
        INSERT INTO crop_profiles (owner_id, farm_id, crop_id, nickname, locality)
        VALUES (:owner_id, :farm_id, :crop_id, :nickname, :locality)
        RETURNING profile_id INTO :new_id
        """,
        {
            "owner_id": owner_id,
            "farm_id": body.farm_id,
            "crop_id": body.crop_id,
            "nickname": body.nickname.strip() or None if body.nickname else None,
            "locality": body.locality.strip() or None if body.locality else None,
        },
    )
    return _owned_profile(pool, profile_id, owner_id)


@router.post("/my-crops/{profile_id}/notes", status_code=201)
def add_my_crop_note(
    profile_id: int,
    body: CropNoteInput,
    request: Request,
    claims: dict = Depends(auth.require_farmer),
):
    """Add a dated note only to a crop profile owned by the authenticated farmer."""
    pool = _pool(request)
    owner_id = claims["sub"]
    _owned_profile(pool, profile_id, owner_id)
    note_text = body.note_text.strip()
    if not note_text:
        raise HTTPException(422, "Write a note before saving.")

    note_id = _insert_id(
        pool,
        """
        INSERT INTO crop_notes (profile_id, note_text)
        VALUES (:profile_id, :note_text)
        RETURNING note_id INTO :new_id
        """,
        {"profile_id": profile_id, "note_text": note_text},
    )
    return _one(_query(
        pool,
        NOTES_COLUMNS + """
        WHERE p.owner_id = :owner_id AND p.profile_id = :profile_id
          AND n.note_id = :note_id
        """,
        {"owner_id": owner_id, "profile_id": profile_id, "note_id": note_id},
    ))
