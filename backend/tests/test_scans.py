"""POST /api/scans: one demo scan saved after the farmer's choice (Q-08, issue #13)."""

import logging

import oracledb
from fastapi.testclient import TestClient

from backend import db
from backend.app import MODEL_NAME, app
from backend.tests.fake_db import oracle_error

THIS_ONE = {"crop": "tomato", "chosen_problem_id": "tomato_early_blight",
            "photo_guess": "tomato_early_blight", "photo_confidence": 0.91,
            "water_nearby": "no"}


def inserts(pool):
    return [binds for sql, binds in pool.calls if sql == db.INSERT_SCAN]


def test_this_one_saves_one_row(live, pool):
    reply = live.post("/api/scans", json=THIS_ONE)
    assert reply.status_code == 200
    assert reply.json() == {"saved": True, "mock": False}
    assert inserts(pool) == [{"crop_id": "tomato", "chosen_problem_id": "tomato_early_blight",
                              "model_name": MODEL_NAME, "photo_guess": "tomato_early_blight",
                              "photo_confidence": 0.91, "water_nearby": "no", "demo_flag": "Y"}]
    assert pool.commits == 1 and pool.released == pool.acquired == 1


def test_none_of_these_saves_an_empty_problem(live, pool):
    reply = live.post("/api/scans", json={"crop": "tomato", "photo_guess": "tomato_leaf_mold",
                                          "photo_confidence": 0.4, "water_nearby": "not_sure"})
    assert reply.json()["saved"] is True
    [binds] = inserts(pool)
    assert binds["chosen_problem_id"] is None
    assert binds["demo_flag"] == "Y"


def test_empty_text_problem_is_stored_as_null(live, pool):
    live.post("/api/scans", json={"crop": "tomato", "chosen_problem_id": ""})
    assert inserts(pool)[0]["chosen_problem_id"] is None


def test_failed_insert_is_logged_and_the_answer_stands(live, pool, caplog):
    pool.answers[db.INSERT_SCAN] = oracle_error(942)
    with caplog.at_level(logging.ERROR):
        reply = live.post("/api/scans", json=THIS_ONE)
    assert reply.status_code == 200
    assert reply.json() == {"saved": False, "mock": False}
    assert "Could not save the scan" in caplog.text


def test_unreachable_database_does_not_break_the_answer(live, pool, caplog):
    def no_connection():
        raise oracledb.DatabaseError("cannot connect to db.example.invalid:1521")

    pool.acquire = no_connection
    with caplog.at_level(logging.ERROR):
        reply = live.post("/api/scans", json=THIS_ONE)
    assert reply.status_code == 200
    assert reply.json() == {"saved": False, "mock": False}
    assert "db.example.invalid" not in caplog.text  # no host or DSN in the log (A12)


def test_mock_mode_writes_nothing():
    app.state.pool = None
    reply = TestClient(app).post("/api/scans", json=THIS_ONE)
    assert reply.status_code == 200
    assert reply.json() == {"saved": False, "mock": True}


def test_bad_input_is_refused(live, pool):
    assert live.post("/api/scans", json={**THIS_ONE, "water_nearby": "maybe"}).status_code == 422
    assert live.post("/api/scans", json={**THIS_ONE, "crop": "wheat"}).status_code == 422
    assert live.post("/api/scans", json={**THIS_ONE, "photo_confidence": 7}).status_code == 422
    assert inserts(pool) == []


def test_the_sql_is_fixed_and_uses_binds(live, pool):
    live.post("/api/scans", json={**THIS_ONE, "chosen_problem_id": "x'); DROP TABLE scans;--"})
    [(sql, binds)] = [c for c in pool.calls if c[0] == db.INSERT_SCAN]
    assert "DROP" not in sql and "DROP" in binds["chosen_problem_id"]
