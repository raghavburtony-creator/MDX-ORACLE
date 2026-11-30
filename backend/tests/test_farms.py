"""Farm and field API ownership tests (Issue #61)."""
import os

import oracledb
import pytest
from fastapi.testclient import TestClient

from backend import auth
from backend.app import app

KEY_A = "0123456789abcdef0123456789abcdef"
KEY_B = "abcdef0123456789abcdef0123456789"


class FakeCursor:
    def __init__(self, pool):
        self.pool = pool
        self.description = []
        self.rows = []
        self.rowcount = 0

    def __enter__(self):
        return self

    def __exit__(self, *args):
        return False

    def execute(self, sql, binds):
        self.pool.calls.append((sql, binds))
        if sql.lstrip().startswith("DELETE") and self.pool.blocked_delete:
            raise oracledb.IntegrityError("ORA-02292: child record found")
        self.description = [("FARM_ID",), ("NAME",), ("LOCALITY",), ("NOTES",)]
        if "FROM farms WHERE owner_id" in sql and "farm_id = :farm_id" not in sql:
            self.rows = [(1, "A farm", "Vacoas", None)] if binds["owner_id"] == auth.owner_id(KEY_A) else []
        elif "SELECT farm_id FROM farms" in sql:
            self.rows = [(1,)] if binds["owner_id"] == auth.owner_id(KEY_A) else []
            self.description = [("FARM_ID",)]
        elif "FROM fields f JOIN farms" in sql:
            self.description = [("FIELD_ID",), ("FARM_ID",), ("NAME",)]
            self.rows = [(7, 1, "North")] if binds["owner_id"] == auth.owner_id(KEY_A) else []
        elif "FROM farms WHERE farm_id" in sql:
            self.rows = [(1, "A farm", "Vacoas", None)] if binds["owner_id"] == auth.owner_id(KEY_A) else []
        else:
            self.rows = []
        self.rowcount = 1 if sql.lstrip().startswith("UPDATE") else 0

    def fetchall(self):
        return self.rows

    def var(self, _type):
        class Out:
            def getvalue(self):
                return [1]
        return Out()


class FakeConnection:
    def __init__(self, pool):
        self.pool = pool

    def __enter__(self):
        return self

    def __exit__(self, *args):
        return False

    def cursor(self):
        return FakeCursor(self.pool)

    def commit(self):
        pass


class FakePool:
    def __init__(self):
        self.calls = []
        self.blocked_delete = False

    def acquire(self):
        return FakeConnection(self)


@pytest.fixture(autouse=True)
def setup(monkeypatch):
    monkeypatch.setenv(auth.SIGNING_KEY, "test-only-signing-key-not-a-real-secret")
    pool = FakePool()
    app.state.pool = pool
    yield pool
    app.state.pool = None


def token(key):
    return TestClient(app).post("/api/farmer/session", json={"key": key}).json()["token"]


def test_farmer_lists_only_their_own_farms(setup):
    client = TestClient(app)
    a = token(KEY_A)
    b = token(KEY_B)
    assert client.get("/api/farms", headers={"Authorization": f"Bearer {a}"}).json()["farms"]
    assert client.get("/api/farms", headers={"Authorization": f"Bearer {b}"}).json()["farms"] == []


def test_farm_routes_require_farmer_token():
    client = TestClient(app)
    assert client.get("/api/farms").status_code == 401


def test_foreign_farm_is_not_found(setup):
    client = TestClient(app)
    b = token(KEY_B)
    response = client.get("/api/farms/1", headers={"Authorization": f"Bearer {b}"})
    assert response.status_code == 404


def test_fields_and_history_are_checked_against_farm_owner(setup):
    client = TestClient(app)
    b = token(KEY_B)
    response = client.get("/api/fields/9/history", headers={"Authorization": f"Bearer {b}"})
    assert response.status_code == 404
    assert all("owner_id" in sql or "owner_id" in str(binds)
               for sql, binds in setup.calls)


def test_created_farm_reads_back_the_same(setup):
    client = TestClient(app)
    headers = {"Authorization": f"Bearer {token(KEY_A)}"}
    created = client.post("/api/farms", json={"name": "A farm", "locality": "Vacoas"}, headers=headers)
    assert created.status_code == 201
    assert client.get(f"/api/farms/{created.json()['farm_id']}", headers=headers).json() == created.json()


def test_foreign_field_is_not_found_but_own_field_is_returned(setup):
    client = TestClient(app)
    assert client.get("/api/fields/7", headers={"Authorization": f"Bearer {token(KEY_B)}"}).status_code == 404
    assert client.get("/api/fields/7", headers={"Authorization": f"Bearer {token(KEY_A)}"}).json()["field_id"] == 7


def test_deleting_a_farm_with_history_is_a_conflict(setup):
    setup.blocked_delete = True
    response = TestClient(app).delete("/api/farms/1", headers={"Authorization": f"Bearer {token(KEY_A)}"})
    assert response.status_code == 409


def test_patch_changes_only_the_fields_sent(setup):
    response = TestClient(app).patch("/api/farms/1", json={"name": "Renamed"},
                                     headers={"Authorization": f"Bearer {token(KEY_A)}"})
    assert response.status_code == 200
    sql, binds = next(call for call in setup.calls if call[0].lstrip().startswith("UPDATE"))
    assert "locality" not in sql and "notes" not in sql
    assert binds["name"] == "Renamed"
