"""The connection to cropdb: the three advice_pkg queries (db/README.md call contract) and the
health check.

python-oracledb in thin mode (no Oracle Client, no wallet): one pool made at startup, one
connection borrowed per request. Settings come from DB_USER, DB_PASSWORD and DB_DSN (see
env.example). With none of them set, the app keeps its mock replies.

Every query is a fixed string with bind variables; typed text only ever goes in the binds (A12).
"""

import os
import socket
from pathlib import Path

import oracledb

ENV_FILE = Path(__file__).resolve().parents[1] / ".env"
SETTINGS = ("DB_USER", "DB_PASSWORD", "DB_DSN")

# Copied from db/README.md "Call contract for the backend". Always keep the ORDER BY.
MATCH_SYMPTOMS = ("SELECT * FROM TABLE(advice_pkg.match_symptoms(:crop_id, :typed)) "
                  "ORDER BY match_rank")
CHECK_PRODUCT = "SELECT * FROM TABLE(advice_pkg.check_product(:typed))"
ALLOWED_TREATMENTS = ("SELECT * FROM TABLE(advice_pkg.allowed_treatments("
                      ":problem_id, :days, :water, :litres)) ORDER BY sort_order")
# Q-20: allowed_treatments carries no advice text, so the reply's "advice" is read from
# problems.non_chem_advice (FAREI text typed in data/problems.csv, never written by AI).
PROBLEM_ADVICE = "SELECT non_chem_advice FROM problems WHERE problem_id = :problem_id"
PING = "SELECT 1 FROM dual"


def load_env_file(path=ENV_FILE, environ=os.environ):
    """Copy KEY=VALUE lines from .env into the environment, never over a value already set.

    ASSUMPTION: a small reader instead of python-dotenv (no new dependency). It understands
    `KEY=VALUE`, `export KEY=VALUE`, quotes around the value and `#` comment lines.
    """
    try:
        # utf-8-sig: a .env saved by Windows Notepad starts with a BOM, which would hide DB_USER.
        text = Path(path).read_text(encoding="utf-8-sig")
    except FileNotFoundError:
        return
    for line in text.splitlines():
        line = line.strip()
        if not line or line.startswith("#") or "=" not in line:
            continue
        key, value = line.removeprefix("export ").split("=", 1)
        key, value = key.strip(), value.strip()
        if len(value) >= 2 and value[0] == value[-1] and value[0] in "'\"":
            value = value[1:-1]
        environ.setdefault(key, value)


def settings(environ=os.environ):
    """The three connection settings, or None when none is set (mock mode)."""
    values = {name: environ.get(name, "").strip() for name in SETTINGS}
    if not any(values.values()):
        return None
    missing = [name for name, value in values.items() if not value]
    if missing:
        # ASSUMPTION: half a configuration is a mistake, so refuse to start rather than
        # silently answering with mock data.
        raise RuntimeError(f"Set all of {', '.join(SETTINGS)} (missing: {', '.join(missing)}).")
    return values


def create_pool(config):
    # ASSUMPTION: 1 to 4 connections is enough for the demo on one small VM.
    # If the database is down, fail within seconds instead of hanging the screen:
    # 5 s to open a connection, 5 s to wait for a free one when all 4 are busy.
    return oracledb.create_pool(user=config["DB_USER"], password=config["DB_PASSWORD"],
                                dsn=config["DB_DSN"], min=1, max=4, increment=1,
                                tcp_connect_timeout=5, wait_timeout=5000,
                                getmode=oracledb.POOL_GETMODE_TIMEDWAIT)


def error_code(error):
    """The Oracle error number of a DatabaseError: 20006 for ORA-20006, else None."""
    detail = error.args[0] if error.args else None
    return getattr(detail, "code", None)


# ASSUMPTION: the codes that mean "cropdb cannot be reached", as against a SQL error from
# advice_pkg. DPY-4005 pool wait timed out, DPY-4011 connection closed, any DPY-6xxx cannot
# connect; the ORA numbers are instance down or shutting down and network/listener failures.
UNREACHABLE_DPY = {"DPY-4005", "DPY-4011"}
UNREACHABLE_ORA = {1033, 1034, 3113, 3114, 3135, 12153, 12170, 12203, 12514, 12541}


def is_unreachable(error):
    """True when a DatabaseError means cropdb cannot be reached, so the farmer can retry."""
    detail = error.args[0] if error.args else None
    full_code = getattr(detail, "full_code", None) or ""
    return (full_code in UNREACHABLE_DPY or full_code.startswith("DPY-6")
            or error_code(error) in UNREACHABLE_ORA)


def outage_code(error):
    """A short code, safe to log, when cropdb cannot be reached; otherwise None.

    Built from the code alone, never from the error's text, which can hold the DSN, host or
    user (A12).
    """
    # python-oracledb 26.2.0 lets a failed host name lookup through unwrapped.
    if isinstance(error, socket.gaierror):
        return "name lookup failed"
    if not is_unreachable(error):
        return None
    if error_code(error) in UNREACHABLE_ORA:
        return f"ORA-{error_code(error):05d}"
    # Guarded: an error here, inside the error handler, would hide the outage.
    detail = error.args[0] if error.args else None
    return getattr(detail, "full_code", None) or "unknown"


def _rows(cursor):
    names = [column[0].lower() for column in cursor.description]
    return [dict(zip(names, row)) for row in cursor.fetchall()]


def query(pool, sql, binds):
    """Run one fixed query with its binds and return the rows as dicts with lower-case keys."""
    with pool.acquire() as connection, connection.cursor() as cursor:
        cursor.execute(sql, binds)
        return _rows(cursor)


def status(pool):
    """Whether the database answers: "ok", "down", or "mock" when there is no pool.

    The only limits are the pool's own timeouts (create_pool).
    """
    if pool is None:
        return "mock"
    try:
        query(pool, PING, {})
    # ASSUMPTION: any failure means "down", not only oracledb errors, so the health check never
    # answers 500. The error is dropped: its text can hold the DSN or user (A12).
    except Exception:
        return "down"
    return "ok"


def match_symptoms(pool, crop_id, typed):
    return query(pool, MATCH_SYMPTOMS, {"crop_id": crop_id, "typed": typed})


def check_product(pool, typed):
    return query(pool, CHECK_PRODUCT, {"typed": typed})


def allowed_treatments(pool, problem_id, days, water, litres):
    """Every treatment row and the problem's non-chemical advice, on one connection."""
    with pool.acquire() as connection, connection.cursor() as cursor:
        cursor.execute(ALLOWED_TREATMENTS, {"problem_id": problem_id, "days": days,
                                            "water": water, "litres": litres})
        treatments = _rows(cursor)
        cursor.execute(PROBLEM_ADVICE, {"problem_id": problem_id})
        advice = cursor.fetchone()
    return treatments, (advice[0] if advice else None)
