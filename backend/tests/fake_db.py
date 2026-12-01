"""A fake connection pool for the database routes: no cropdb is needed.

The fake answers the health check, and the three advice_pkg queries from data/*.csv, the FAREI
rows the database is loaded from, so no dose, waiting time or legal status is typed here. It also
records every query and its binds, so tests can check that typed text only ever goes in the binds.
"""

import csv
from decimal import Decimal
from pathlib import Path
from types import SimpleNamespace

import oracledb

from backend import db

ROOT = Path(__file__).resolve().parents[2]

# Columns of advice_pkg's record types, in order (db/02_advice_pkg.sql).
TREATMENT_COLUMNS = (
    "sort_order", "treatment_id", "product_name", "active_ingredient", "active_ingredient_2",
    "formulation", "product_type", "organic_certified", "application_method", "dose_value",
    "dose_unit", "partner_name", "partner_dose_value", "partner_dose_unit", "instruction_text",
    "interval_min_days", "interval_max_days", "reentry_hours", "phi_days", "chemical_family",
    "notes", "source_page", "legal_status", "hide_reason", "restricted_flag", "amount_per_tank",
    "amount_unit", "partner_amount_per_tank", "partner_amount_unit", "source_id", "source_title",
    "verification_status",
)
PRODUCT_COLUMNS = ("matched_name", "match_type", "active_ingredient", "status", "list_name",
                   "source_id", "source_title", "verification_status")
SYMPTOM_COLUMNS = ("match_rank", "problem_id", "name_en", "kind", "best_sentence", "distance")
WHOLE_NUMBERS = {"interval_min_days", "interval_max_days", "reentry_hours", "phi_days",
                 "source_page"}
DECIMALS = {"dose_value", "partner_dose_value"}


def csv_rows(name):
    with open(ROOT / "data" / f"{name}.csv", encoding="utf-8", newline="") as file:
        return list(csv.DictReader(file))


def oracle_error(code):
    """A DatabaseError shaped like python-oracledb's: args[0] has the ORA number."""
    detail = SimpleNamespace(code=code, message=f"ORA-{code:05d}: raised by the fake")
    return oracledb.DatabaseError(detail)


def driver_error(full_code):
    """A DatabaseError shaped like a python-oracledb driver error, e.g. DPY-4005 (pool timeout)."""
    detail = SimpleNamespace(code=0, full_code=full_code, message=f"{full_code}: raised by the fake")
    return oracledb.DatabaseError(detail)


def _value(column, text):
    if text == "":
        return None  # an empty FAREI value stays empty, never 0
    if column in WHOLE_NUMBERS:
        return int(text)
    if column in DECIMALS:
        return Decimal(text)
    return text


def _status(ingredients):
    """Worst legal status of the ingredients: 1 banned, 2 phase-out, 3 restricted."""
    ranks = {"BANNED": 1, "PHASE_OUT": 2, "RESTRICTED": 3}
    names = {name.strip().lower() for name in ingredients if name}
    found = [ranks[row["status"]] for row in csv_rows("substance_status")
             if row["active_ingredient"].strip().lower() in names]
    restricted = any(row["status"] == "RESTRICTED" for row in csv_rows("substance_status")
                     if row["active_ingredient"].strip().lower() in names)
    return min(found, default=None), restricted


def source_title(source_id):
    return next((row["title"] for row in csv_rows("sources") if row["source_id"] == source_id),
                None)


def allowed_treatments(problem_id, days, water, litres):
    """What advice_pkg.allowed_treatments returns, worked out from data/treatments.csv."""
    if problem_id not in {row["problem_id"] for row in csv_rows("problems")}:
        raise oracle_error(20001)
    rows = []
    for number, typed in enumerate(csv_rows("treatments"), start=1):
        if typed["problem_id"] != problem_id:
            continue
        row = {column: _value(column, text) for column, text in typed.items()
               if column != "problem_id"}
        rank, restricted = _status([row["active_ingredient"], row["active_ingredient_2"]])
        row["treatment_id"] = number
        row["legal_status"] = {1: "BANNED", 2: "PHASE_OUT", 3: "RESTRICTED"}.get(rank)
        row["hide_reason"] = ("BANNED" if rank == 1 else "PHASE_OUT" if rank == 2
                              else "HARVEST_WAIT" if row["phi_days"] is not None
                              and row["phi_days"] > days else None)
        row["restricted_flag"] = "Y" if restricted else "N"
        row["source_title"] = source_title(row["source_id"])
        row["amount_per_tank"] = row["amount_unit"] = None
        row["partner_amount_per_tank"] = row["partner_amount_unit"] = None
        if row["hide_reason"] is None and row["application_method"] != "BAIT":
            row["amount_per_tank"] = row["dose_value"] * litres
            row["amount_unit"] = row["dose_unit"].split("/")[0]
            if row["partner_dose_value"] is not None:
                row["partner_amount_per_tank"] = row["partner_dose_value"] * litres
                row["partner_amount_unit"] = row["partner_dose_unit"].split("/")[0]
        rows.append(row)
    rows.sort(key=lambda r: (r["hide_reason"] is not None,
                             water != "no" and r["product_type"] == "chemical",
                             r["treatment_id"]))
    for position, row in enumerate(rows, start=1):
        row["sort_order"] = position
    # python-oracledb returns a plain NUMBER as int when it is whole (16), else float (20.8).
    for row in rows:
        for column in ("dose_value", "partner_dose_value", "amount_per_tank",
                       "partner_amount_per_tank"):
            value = row[column]
            if value is not None:
                row[column] = int(value) if value == int(value) else float(value)
    return [tuple(row[column] for column in TREATMENT_COLUMNS) for row in rows]


def problem_advice(problem_id):
    return [(row["non_chem_advice"] or None,) for row in csv_rows("problems")
            if row["problem_id"] == problem_id]


class FakeCursor:
    def __init__(self, pool):
        self.pool = pool
        self.description = None
        self._rows = []

    def __enter__(self):
        return self

    def __exit__(self, *exc):
        return False

    def execute(self, sql, binds):
        self.pool.calls.append((sql, dict(binds)))
        answer = self.pool.answers[sql]
        if isinstance(answer, Exception):
            raise answer
        columns, rows = answer(**binds) if callable(answer) else answer
        self.description = [(name.upper(), None) for name in columns]
        self._rows = list(rows)

    def fetchall(self):
        rows, self._rows = self._rows, []
        return rows

    def fetchone(self):
        return self._rows.pop(0) if self._rows else None


class FakeConnection:
    def __init__(self, pool):
        self.pool = pool

    def __enter__(self):
        return self

    def __exit__(self, *exc):
        self.pool.released += 1
        return False

    def cursor(self):
        return FakeCursor(self.pool)

    def commit(self):
        self.pool.commits += 1


class FakePool:
    def __init__(self):
        self.calls = []
        self.acquired = self.released = self.commits = 0
        self.closed = False
        self.acquire_error = None  # set to an exception: no connection can be borrowed
        self.answers = {
            db.ALLOWED_TREATMENTS: lambda problem_id, days, water, litres: (
                TREATMENT_COLUMNS, allowed_treatments(problem_id, days, water, litres)),
            db.PROBLEM_ADVICE: lambda problem_id: (("NON_CHEM_ADVICE",),
                                                   problem_advice(problem_id)),
            db.CHECK_PRODUCT: (PRODUCT_COLUMNS, []),
            db.MATCH_SYMPTOMS: (SYMPTOM_COLUMNS, []),
            db.INSERT_SCAN: ((), []),
            db.PING: (("1",), [(1,)]),
        }

    def acquire(self):
        if self.acquire_error:
            raise self.acquire_error
        self.acquired += 1
        return FakeConnection(self)

    def close(self, force=False):
        self.closed = True
