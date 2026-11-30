"""Live smoke test against cropdb (#34): the TLS connection, the three advice_pkg queries of
the call contract (db/README.md), the routes that use them and the Oracle error mapping.

Skipped unless DB_DSN is set, in the environment or in .env (as the app reads it), so CI skips
it. It only reads: no row in cropdb is added, changed or deleted. It expects the tomato data
and the symptom search to be loaded (db/README.md "Run order").

How to run: db/README.md "Live smoke test".
"""

import os

import oracledb
import pytest
from fastapi.testclient import TestClient

from backend import db
from backend.app import app
from backend.tests.fake_db import PRODUCT_COLUMNS, SYMPTOM_COLUMNS, TREATMENT_COLUMNS


def environment():
    """The environment plus .env, read into a copy so other tests don't see the settings."""
    env = dict(os.environ)
    db.load_env_file(environ=env)
    return env


# A mark, not a module-level pytest.skip: running only this file then exits 0, not 5.
pytestmark = pytest.mark.skipif(not environment().get("DB_DSN", "").strip(),
                                reason="DB_DSN is not set: no live cropdb test")

WHITEFLY_TEXT = "small white flies come out in a cloud when I shake my tomato plants"
APHID = {"problem_id": "tomato_aphid", "tank_litres": 16, "days_to_harvest": 7,
         "water_nearby": "no"}
# ASSUMPTION: -20007 can't be provoked without removing cropdb's embeddings, so the database
# raises that number itself. The error object and its code still come from the real driver.
RAISE_ERROR = "BEGIN RAISE_APPLICATION_ERROR(:code, :message); END;"


@pytest.fixture(scope="module")
def client():
    """The app started as on the server: its own lifespan makes the pool (backend/db.py)."""
    env = environment()
    with pytest.MonkeyPatch.context() as patch:
        for name in db.SETTINGS:  # only some of the three set: the app refuses to start
            patch.setenv(name, env.get(name, ""))
        patch.setattr(db, "load_env_file", lambda: None)  # .env is already read above
        reason = None
        try:
            with TestClient(app) as started:
                with app.state.pool.acquire():  # one clear failure if cropdb can't be reached
                    pass
                yield started
        except oracledb.Error as error:
            # Only the code: the message can quote the connection string.
            reason = getattr(error.args[0], "full_code", type(error).__name__)
        except RuntimeError as error:  # db.settings(): its message holds setting names only
            reason = str(error)
        if reason:
            # Outside the except blocks and without a traceback, which can show the password,
            # host or connection string.
            pytest.fail(f"Could not start the app against cropdb: {reason}", pytrace=False)


@pytest.fixture
def cropdb(client):
    return app.state.pool


def check_aphid_rows(treatments):
    """Test case 1: acetamiprid hidden as phased out; amounts, partner's too, are dose x 16
    litres, in g or mL."""
    assert treatments
    acetamiprid = [row for row in treatments if row["active_ingredient"] == "Acetamiprid"]
    assert acetamiprid
    assert all(row["hide_reason"] == "PHASE_OUT" for row in acetamiprid)
    shown = [row for row in treatments if row["hide_reason"] is None]
    assert shown
    for row in shown:
        assert row["dose_value"] is not None, row["active_ingredient"]
        # approx: only for binary floating point (0.2 * 16); the database does not round.
        assert row["amount_per_tank"] == pytest.approx(row["dose_value"] * 16)
        assert row["amount_unit"] == row["dose_unit"].removesuffix("/L")
        if row["partner_dose_value"] is None:
            assert row["partner_amount_per_tank"] is None
        else:
            assert row["partner_amount_per_tank"] == pytest.approx(row["partner_dose_value"] * 16)
            assert row["partner_amount_unit"] == row["partner_dose_unit"].removesuffix("/L")
    assert any(row["partner_dose_value"] is not None for row in shown)  # Natrasoap's partner
    for row in treatments:
        if row["hide_reason"] is not None:
            assert row["amount_per_tank"] is None and row["partner_amount_per_tank"] is None


# --- the three queries of the call contract -------------------------------------------------

def test_query_allowed_treatments(cropdb):
    treatments, _advice = db.allowed_treatments(cropdb, "tomato_aphid", 7, "no", 16)
    check_aphid_rows(treatments)
    assert list(treatments[0]) == list(TREATMENT_COLUMNS)
    assert [row["sort_order"] for row in treatments] == list(range(1, len(treatments) + 1))


def test_query_check_product(cropdb):
    rows = db.check_product(cropdb, "paraquat")
    assert rows and list(rows[0]) == list(PRODUCT_COLUMNS)
    assert {row["status"] for row in rows} == {"UNKNOWN"}


def test_query_match_symptoms(cropdb):
    rows = db.match_symptoms(cropdb, "tomato", WHITEFLY_TEXT)
    assert rows and list(rows[0]) == list(SYMPTOM_COLUMNS)
    assert [row["match_rank"] for row in rows] == list(range(1, len(rows) + 1))
    assert len(rows) <= 3


# --- the routes (test cases 1 to 4) ---------------------------------------------------------

def test_recommend_aphid(client):
    response = client.post("/api/recommend", json=APHID)
    assert response.status_code == 200
    reply = response.json()
    assert reply["mock"] is False
    check_aphid_rows(reply["treatments"])


def test_check_product_paraquat_is_unknown(client):
    # No restricted list is loaded yet: RESTRICTED once #18 loads it (db/README.md).
    response = client.get("/api/check-product", params={"q": "paraquat"})
    assert response.status_code == 200
    reply = response.json()
    assert reply["mock"] is False
    assert reply["matches"] and {row["status"] for row in reply["matches"]} == {"UNKNOWN"}


def test_symptoms_whitefly_first(client):
    response = client.post("/api/symptoms", json={"crop": "tomato", "text": WHITEFLY_TEXT})
    assert response.status_code == 200
    reply = response.json()
    assert reply["mock"] is False and "fallback" not in reply
    top = [(row["problem_id"], row["distance"]) for row in reply["matches"]]
    assert top and top[0][0] == "tomato_whitefly", top


# --- Oracle errors --------------------------------------------------------------------------

def test_unknown_problem_is_20001_and_422(client, cropdb):
    with pytest.raises(oracledb.DatabaseError) as raised:
        db.allowed_treatments(cropdb, "foo", 7, "no", 16)
    assert db.error_code(raised.value) == 20001
    response = client.post("/api/recommend", json=APHID | {"problem_id": "foo"})
    assert response.status_code == 422
    # The route's own validation lets "foo" through, so this text means the database refused it.
    assert response.json() == {"detail": "Unknown problem."}


def test_unknown_crop_is_20006_and_the_tap_list(client, cropdb, monkeypatch):
    real = db.match_symptoms
    with pytest.raises(oracledb.DatabaseError) as raised:
        real(cropdb, "no_such_crop", WHITEFLY_TEXT)
    assert db.error_code(raised.value) == 20006
    # The route only accepts the three crops, and which of them are loaded will change, so the
    # real query is sent a crop that is never loaded. Q-19 (not #8's 422): 200 and the tap list.
    monkeypatch.setattr(db, "match_symptoms",
                        lambda pool, crop_id, typed: real(pool, "no_such_crop", typed))
    response = client.post("/api/symptoms", json={"crop": "tomato", "text": WHITEFLY_TEXT})
    assert response.status_code == 200
    assert response.json() == {"matches": [], "fallback": "tap_list", "mock": False}


def test_search_not_set_up_is_20007_and_the_tap_list(client, cropdb, monkeypatch):
    def not_set_up(pool, *_):
        return db.query(pool, RAISE_ERROR, {"code": -20007, "message": "live test"})

    with pytest.raises(oracledb.DatabaseError) as raised:
        not_set_up(cropdb)
    assert db.error_code(raised.value) == 20007
    monkeypatch.setattr(db, "match_symptoms", not_set_up)
    response = client.post("/api/symptoms", json={"crop": "tomato", "text": WHITEFLY_TEXT})
    assert response.status_code == 200
    assert response.json() == {"matches": [], "fallback": "tap_list", "mock": False}
