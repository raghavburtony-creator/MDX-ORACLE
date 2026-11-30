"""Owner-scoped farm, field and crop-history routes (Issue #61, A21.2).

All reads and writes are filtered through the signed FARMER token's owner id.
No coordinates are accepted here; locality is the finest location stored until #62.
"""
from typing import Literal

import oracledb
from fastapi import APIRouter, Depends, HTTPException, Request
from pydantic import BaseModel, Field

from backend import auth

router = APIRouter(prefix="/api", tags=["farms"])


class FarmInput(BaseModel):
    name: str = Field(min_length=1, max_length=120)
    locality: str | None = Field(default=None, max_length=120)
    notes: str | None = Field(default=None, max_length=1000)


class FieldInput(BaseModel):
    name: str = Field(min_length=1, max_length=120)
    locality: str | None = Field(default=None, max_length=120)
    location_precision: Literal["LOCALITY", "UNKNOWN"] = "UNKNOWN"
    notes: str | None = Field(default=None, max_length=1000)

class FieldCreate(FieldInput):
    farm_id: int


@router.get("/fields")
def list_all_fields(request: Request, claims: dict = Depends(auth.require_farmer)):
    """List every field belonging to the authenticated farmer."""
    return {"fields": _query(_pool(request), """
        SELECT f.field_id, f.farm_id, f.name, f.locality, f.location_precision,
               f.notes, f.created_at, f.updated_at
        FROM fields f JOIN farms a ON a.farm_id = f.farm_id
        WHERE a.owner_id = :owner_id ORDER BY f.field_id
    """, {"owner_id": claims["sub"]})}


@router.post("/fields", status_code=201)
def create_field_for_farmer(body: FieldCreate, request: Request,
                            claims: dict = Depends(auth.require_farmer)):
    """Create a field only under a farm owned by this token."""
    pool = _pool(request)
    _one(_query(pool, "SELECT farm_id FROM farms WHERE farm_id = :farm_id AND owner_id = :owner_id",
                {"farm_id": body.farm_id, "owner_id": claims["sub"]}))
    field_id = _write(pool, """
        INSERT INTO fields (farm_id, name, locality, location_precision, notes)
        VALUES (:farm_id, :name, :locality, :location_precision, :notes)
        RETURNING field_id INTO :new_id
    """, body.model_dump(), "field_id")
    return _one(_query(pool, """
        SELECT f.field_id, f.farm_id, f.name, f.locality, f.location_precision,
               f.notes, f.created_at, f.updated_at
        FROM fields f JOIN farms a ON a.farm_id = f.farm_id
        WHERE f.field_id = :field_id AND a.owner_id = :owner_id
    """, {"field_id": field_id, "owner_id": claims["sub"]}))


def _pool(request: Request):
    pool = getattr(request.app.state, "pool", None)
    if pool is None:
        raise HTTPException(503, "Farm records are unavailable until the database is connected.")
    return pool


def _query(pool, sql: str, binds: dict):
    with pool.acquire() as connection, connection.cursor() as cursor:
        cursor.execute(sql, binds)
        names = [column[0].lower() for column in cursor.description]
        return [dict(zip(names, row)) for row in cursor.fetchall()]


def _write(pool, sql: str, binds: dict, returning: str | None = None):
    with pool.acquire() as connection, connection.cursor() as cursor:
        out = cursor.var(oracledb.NUMBER) if returning else None
        values = dict(binds)
        if out is not None:
            values["new_id"] = out
        try:
            cursor.execute(sql, values)
        except oracledb.IntegrityError:
            raise HTTPException(409, "This record still has dependent records.")
        # DML RETURNING gives a list of values, one per affected row.
        result = out.getvalue()[0] if out is not None else cursor.rowcount
        connection.commit()
        return result


def _set(changes: dict) -> str:
    # Column names come from the pydantic model, never from the client; values stay bound.
    return ", ".join(f"{column} = :{column}" for column in changes)


def _one(rows):
    if not rows:
        raise HTTPException(404, "Farm or field not found.")
    return rows[0]


@router.get("/farms")
def list_farms(request: Request, claims: dict = Depends(auth.require_farmer)):
    return {"farms": _query(_pool(request), """
        SELECT farm_id, name, locality, notes, created_at, updated_at
        FROM farms WHERE owner_id = :owner_id ORDER BY farm_id
    """, {"owner_id": claims["sub"]})}


@router.post("/farms", status_code=201)
def create_farm(body: FarmInput, request: Request,
                claims: dict = Depends(auth.require_farmer)):
    pool = _pool(request)
    farm_id = _write(pool, """
        INSERT INTO farms (owner_id, name, locality, notes)
        VALUES (:owner_id, :name, :locality, :notes)
        RETURNING farm_id INTO :new_id
    """, {"owner_id": claims["sub"], **body.model_dump()}, "farm_id")
    return _one(_query(pool, """
        SELECT farm_id, name, locality, notes, created_at, updated_at
        FROM farms WHERE farm_id = :farm_id AND owner_id = :owner_id
    """, {"farm_id": farm_id, "owner_id": claims["sub"]}))


@router.get("/farms/{farm_id}")
def get_farm(farm_id: int, request: Request, claims: dict = Depends(auth.require_farmer)):
    return _one(_query(_pool(request), """
        SELECT farm_id, name, locality, notes, created_at, updated_at
        FROM farms WHERE farm_id = :farm_id AND owner_id = :owner_id
    """, {"farm_id": farm_id, "owner_id": claims["sub"]}))


@router.patch("/farms/{farm_id}")
def update_farm(farm_id: int, body: FarmInput, request: Request,
                claims: dict = Depends(auth.require_farmer)):
    pool = _pool(request)
    changes = body.model_dump(exclude_unset=True)  # only what the client sent
    changed = _write(pool, f"""
        UPDATE farms SET {_set(changes)}, updated_at = SYSTIMESTAMP
        WHERE farm_id = :farm_id AND owner_id = :owner_id
    """, {"farm_id": farm_id, "owner_id": claims["sub"], **changes})
    if not changed:
        raise HTTPException(404, "Farm not found.")
    return get_farm(farm_id, request, claims)


@router.delete("/farms/{farm_id}", status_code=204)
def delete_farm(farm_id: int, request: Request, claims: dict = Depends(auth.require_farmer)):
    changed = _write(_pool(request), """
        DELETE FROM farms WHERE farm_id = :farm_id AND owner_id = :owner_id
    """, {"farm_id": farm_id, "owner_id": claims["sub"]})
    if not changed:
        raise HTTPException(404, "Farm not found.")
    return None


@router.get("/farms/{farm_id}/fields")
def list_fields(farm_id: int, request: Request, claims: dict = Depends(auth.require_farmer)):
    pool = _pool(request)
    _one(_query(pool, "SELECT farm_id FROM farms WHERE farm_id = :farm_id AND owner_id = :owner_id",
                {"farm_id": farm_id, "owner_id": claims["sub"]}))
    return {"fields": _query(pool, """
        SELECT field_id, farm_id, name, locality, location_precision, notes, created_at, updated_at
        FROM fields WHERE farm_id = :farm_id ORDER BY field_id
    """, {"farm_id": farm_id})}


@router.post("/farms/{farm_id}/fields", status_code=201)
def create_field(farm_id: int, body: FieldInput, request: Request,
                 claims: dict = Depends(auth.require_farmer)):
    pool = _pool(request)
    _one(_query(pool, "SELECT farm_id FROM farms WHERE farm_id = :farm_id AND owner_id = :owner_id",
                {"farm_id": farm_id, "owner_id": claims["sub"]}))
    field_id = _write(pool, """
        INSERT INTO fields (farm_id, name, locality, location_precision, notes)
        VALUES (:farm_id, :name, :locality, :location_precision, :notes)
        RETURNING field_id INTO :new_id
    """, {"farm_id": farm_id, **body.model_dump()}, "field_id")
    return _one(_query(pool, """
        SELECT field_id, farm_id, name, locality, location_precision, notes, created_at, updated_at
        FROM fields WHERE field_id = :field_id AND farm_id = :farm_id
    """, {"field_id": field_id, "farm_id": farm_id}))


@router.get("/fields/{field_id}")
def get_field(field_id: int, request: Request, claims: dict = Depends(auth.require_farmer)):
    return _one(_query(_pool(request), """
        SELECT f.field_id, f.farm_id, f.name, f.locality, f.location_precision,
               f.notes, f.created_at, f.updated_at
        FROM fields f JOIN farms a ON a.farm_id = f.farm_id
        WHERE f.field_id = :field_id AND a.owner_id = :owner_id
    """, {"field_id": field_id, "owner_id": claims["sub"]}))


@router.patch("/fields/{field_id}")
def update_field(field_id: int, body: FieldInput, request: Request,
                 claims: dict = Depends(auth.require_farmer)):
    pool = _pool(request)
    changes = body.model_dump(exclude_unset=True)  # only what the client sent
    changed = _write(pool, f"""
        UPDATE fields f SET {_set(changes)}, updated_at = SYSTIMESTAMP
        WHERE field_id = :field_id AND EXISTS
          (SELECT 1 FROM farms a WHERE a.farm_id = f.farm_id AND a.owner_id = :owner_id)
    """, {"field_id": field_id, "owner_id": claims["sub"], **changes})
    if not changed:
        raise HTTPException(404, "Field not found.")
    return get_field(field_id, request, claims)


@router.delete("/fields/{field_id}", status_code=204)
def delete_field(field_id: int, request: Request, claims: dict = Depends(auth.require_farmer)):
    changed = _write(_pool(request), """
        DELETE FROM fields WHERE field_id = :field_id AND farm_id IN
          (SELECT farm_id FROM farms WHERE owner_id = :owner_id)
    """, {"field_id": field_id, "owner_id": claims["sub"]})
    if not changed:
        raise HTTPException(404, "Field not found.")
    return None


@router.get("/fields/{field_id}/history")
def field_history(field_id: int, request: Request, claims: dict = Depends(auth.require_farmer)):
    pool = _pool(request)
    get_field(field_id, request, claims)  # ownership check before any history query
    binds = {"field_id": field_id}
    return {
        "crop_cycles": _query(pool, """
            SELECT c.cycle_id, c.crop_id, c.profile_id, c.started_on, c.ended_on, c.status
            FROM crop_cycles c WHERE c.field_id = :field_id ORDER BY c.cycle_id
        """, binds),
        "observations": _query(pool, """
            SELECT o.observation_id, o.cycle_id, o.observed_at, o.observation_type, o.description
            FROM observations o JOIN crop_cycles c ON c.cycle_id = o.cycle_id
            WHERE c.field_id = :field_id ORDER BY o.observed_at DESC
        """, binds),
        "activities": _query(pool, """
            SELECT activity_id, field_id, cycle_id, activity_type, description, activity_date
            FROM activities WHERE field_id = :field_id ORDER BY activity_date DESC
        """, binds),
        "treatment_records": _query(pool, """
            SELECT r.treatment_record_id, r.field_id, r.cycle_id, r.treatment_id, r.recorded_at, r.notes
            FROM treatment_records r WHERE r.field_id = :field_id ORDER BY r.recorded_at DESC
        """, binds),
        "harvests": _query(pool, """
            SELECT h.harvest_id, h.cycle_id, h.harvested_at, h.quantity, h.unit, h.notes
            FROM harvests h JOIN crop_cycles c ON c.cycle_id = h.cycle_id
            WHERE c.field_id = :field_id ORDER BY h.harvested_at DESC
        """, binds),
    }
