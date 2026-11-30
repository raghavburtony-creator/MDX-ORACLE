"""POST /api/scans stores one dashboard-only demo row after Q-08's farmer choice."""

import logging

import oracledb
import pytest
from fastapi.testclient import TestClient

from backend import db
from backend.app import RateLimiter, app
from backend.tests.fake_db import oracle_error

PHOTO_CHOICE = {
    "crop": "tomato",
    "chosen_problem_id": "tomato_early_blight",
    "model_name": "crop_model.onnx",
    "photo_guess": "tomato_early_blight",
    "photo_confidence": 0.91,
    "water_nearby": "no",
}


@pytest.fixture(autouse=True)
def roomy_limiter(monkeypatch):
    # The module-level limiter is shared by every test in the process.
    monkeypatch.setattr(app.state, "rate_limiter", RateLimiter(100), raising=False)


def scan_binds(pool):
    return [binds for sql, binds in pool.calls if sql == db.INSERT_SCAN]


def test_this_one_saves_one_demo_row(live, pool):
    response = live.post("/api/scans", json=PHOTO_CHOICE)

    assert response.status_code == 200
    assert response.json() == {"saved": True, "mock": False}
    assert scan_binds(pool) == [{
        "crop_id": "tomato",
        "chosen_problem_id": "tomato_early_blight",
        "model_name": "crop_model.onnx",
        "photo_guess": "tomato_early_blight",
        "photo_confidence": 0.91,
        "water_nearby": "no",
        "demo_flag": "Y",
    }]
    sql = next(sql for sql, _ in pool.calls if sql == db.INSERT_SCAN)
    assert "photo_object_name" not in sql
    assert pool.commits == 1
    assert pool.acquired == pool.released == 1


def test_none_of_these_saves_a_null_confirmed_problem(live, pool):
    response = live.post("/api/scans", json={
        "crop": "tomato", "model_name": "crop_model.onnx",
        "photo_guess": "tomato_leaf_mold", "photo_confidence": 0.4,
    })

    assert response.json() == {"saved": True, "mock": False}
    [binds] = scan_binds(pool)
    assert binds["chosen_problem_id"] is None
    assert binds["demo_flag"] == "Y"
    assert pool.commits == 1


def test_not_sure_also_saves_a_null_confirmed_problem(live, pool):
    response = live.post("/api/scans", json={
        "crop": "tomato", "model_name": "crop_model.onnx",
        "photo_guess": "tomato_early_blight", "photo_confidence": 0.91,
    })

    assert response.json()["saved"] is True
    [binds] = scan_binds(pool)
    assert binds["chosen_problem_id"] is None


def test_failed_insert_is_logged_without_breaking_the_farmer_flow(live, pool, caplog):
    pool.answers[db.INSERT_SCAN] = oracle_error(942)

    with caplog.at_level(logging.WARNING):
        response = live.post("/api/scans", json=PHOTO_CHOICE)

    assert response.status_code == 200
    assert response.json() == {"saved": False, "mock": False}
    assert "Could not save demo scan" in caplog.text
    assert "raised by the fake" not in caplog.text


def test_connection_failure_is_logged_without_exposing_connection_details(live, pool, caplog):
    def fail_to_acquire():
        raise oracledb.DatabaseError("secret-host.example:1521 and password")

    pool.acquire = fail_to_acquire
    with caplog.at_level(logging.WARNING):
        response = live.post("/api/scans", json=PHOTO_CHOICE)

    assert response.status_code == 200
    assert response.json() == {"saved": False, "mock": False}
    assert "secret-host.example" not in caplog.text
    assert "password" not in caplog.text


def test_mock_mode_does_not_claim_to_save_a_database_row(monkeypatch):
    monkeypatch.setattr(app.state, "pool", None, raising=False)

    response = TestClient(app).post("/api/scans", json=PHOTO_CHOICE)

    assert response.status_code == 200
    assert response.json() == {"saved": False, "mock": True}


def test_invalid_scan_metadata_is_rejected_before_insert(live, pool):
    assert live.post("/api/scans", json=PHOTO_CHOICE | {"crop": "wheat"}).status_code == 422
    assert live.post("/api/scans", json=PHOTO_CHOICE | {"photo_confidence": 1.1}).status_code == 422
    assert live.post("/api/scans", json=PHOTO_CHOICE | {"water_nearby": "maybe"}).status_code == 422
    assert scan_binds(pool) == []


def test_user_values_are_bound_not_interpolated(live, pool):
    hostile = "tomato_x'); DROP TABLE scans;--"

    response = live.post("/api/scans", json=PHOTO_CHOICE | {"chosen_problem_id": hostile})

    assert response.json()["saved"] is True
    sql = next(sql for sql, _ in pool.calls if sql == db.INSERT_SCAN)
    [binds] = scan_binds(pool)
    assert "DROP" not in sql
    assert binds["chosen_problem_id"] == hostile


def test_problem_ids_must_belong_to_the_crop(live, pool):
    other_crop = PHOTO_CHOICE | {"chosen_problem_id": "chilli_anthracnose"}
    free_text = PHOTO_CHOICE | {"photo_guess": "anything"}

    assert live.post("/api/scans", json=other_crop).status_code == 422
    assert live.post("/api/scans", json=free_text).status_code == 422
    assert scan_binds(pool) == []


def test_scan_route_is_rate_limited_separately_from_photos(live, pool):
    app.state.rate_limiter.limit = 1  # the per-test limiter from roomy_limiter

    assert live.post("/api/scans", json=PHOTO_CHOICE).status_code == 200
    assert live.post("/api/scans", json=PHOTO_CHOICE).status_code == 429
    assert len(scan_binds(pool)) == 1
