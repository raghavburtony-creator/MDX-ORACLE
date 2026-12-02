"""Ownership and persistence tests for the My Crops API (Issue #167)."""

from datetime import datetime, timezone
from types import SimpleNamespace

import pytest
from fastapi.testclient import TestClient

from backend import auth
from backend.app import app

KEY_A = "0123456789abcdef0123456789abcdef"
KEY_B = "abcdef0123456789abcdef0123456789"
TEST_SIGNING_KEY = "test-only-signing-key-not-a-real-secret"
STAMP = datetime(2026, 12, 2, 10, 0, tzinfo=timezone.utc)


class FakeVar:
    def __init__(self):
        self.value = None

    def getvalue(self):
        return [self.value]

    def setvalue(self, _position, value):
        self.value = value


class FakeCursor:
    def __init__(self, pool):
        self.pool = pool
        self.description = []
        self.rows = []

    def __enter__(self):
        return self

    def __exit__(self, *_args):
        return False

    def var(self, _kind):
        return FakeVar()

    def execute(self, sql, binds):
        query = " ".join(sql.split())
        self.pool.calls.append((query, dict(binds)))
        self.rows = []

        if query.startswith("SELECT farm_id FROM farms"):
            self.description = [("FARM_ID",)]
            farm = self.pool.farms.get(binds["farm_id"])
            if farm and farm["owner_id"] == binds["owner_id"]:
                self.rows = [(farm["farm_id"],)]
        elif query.startswith("INSERT INTO crop_profiles"):
            profile_id = self.pool.next_profile_id
            self.pool.next_profile_id += 1
            self.pool.profiles[profile_id] = {
                "profile_id": profile_id,
                "owner_id": binds["owner_id"],
                "farm_id": binds["farm_id"],
                "crop_id": binds["crop_id"],
                "nickname": binds["nickname"],
                "locality": binds["locality"],
                "date_added": STAMP,
            }
            binds["new_id"].setvalue(0, profile_id)
            self.description = []
        elif query.startswith("INSERT INTO crop_notes"):
            note_id = self.pool.next_note_id
            self.pool.next_note_id += 1
            self.pool.notes[note_id] = {
                "note_id": note_id,
                "profile_id": binds["profile_id"],
                "note_text": binds["note_text"],
                "noted_at": STAMP,
            }
            binds["new_id"].setvalue(0, note_id)
            self.description = []
        elif "FROM crop_profiles p JOIN crops c" in query:
            self.description = [
                ("PROFILE_ID",), ("CROP_ID",), ("CROP_NAME",), ("NICKNAME",),
                ("LOCALITY",), ("DATE_ADDED",), ("FARM_NAME",), ("FARM_LOCALITY",),
            ]
            rows = []
            if "p.profile_id = :profile_id" in query:
                profile = self.pool.profiles.get(binds["profile_id"])
                if profile and profile["owner_id"] == binds["owner_id"]:
                    rows = [profile]
            else:
                rows = [p for p in self.pool.profiles.values()
                        if p["owner_id"] == binds["owner_id"]]
            rows.sort(key=lambda p: (p["date_added"], p["profile_id"]), reverse=True)
            self.rows = [(
                p["profile_id"], p["crop_id"], self.pool.crop_names[p["crop_id"]],
                p["nickname"], p["locality"], p["date_added"],
                self.pool.farms.get(p["farm_id"], {}).get("name")
                    if self.pool.farms.get(p["farm_id"], {}).get("owner_id") == p["owner_id"] else None,
                self.pool.farms.get(p["farm_id"], {}).get("locality")
                    if self.pool.farms.get(p["farm_id"], {}).get("owner_id") == p["owner_id"] else None,
            ) for p in rows]
        elif "FROM crop_notes n JOIN crop_profiles p" in query:
            self.description = [("NOTE_ID",), ("PROFILE_ID",), ("NOTE_TEXT",), ("NOTED_AT",)]
            rows = [
                n for n in self.pool.notes.values()
                if n["profile_id"] in self.pool.profiles
                and self.pool.profiles[n["profile_id"]]["owner_id"] == binds["owner_id"]
                and ("profile_id" not in binds or n["profile_id"] == binds["profile_id"])
                and ("note_id" not in binds or n["note_id"] == binds["note_id"])
            ]
            rows.sort(key=lambda n: (n["noted_at"], n["note_id"]), reverse=True)
            self.rows = [(n["note_id"], n["profile_id"], n["note_text"], n["noted_at"])
                         for n in rows]
        else:
            raise AssertionError(f"Unexpected SQL in test fake: {query}")

    def fetchall(self):
        return list(self.rows)


class FakeConnection:
    def __init__(self, pool):
        self.pool = pool

    def __enter__(self):
        return self

    def __exit__(self, *_args):
        return False

    def cursor(self):
        return FakeCursor(self.pool)

    def commit(self):
        self.pool.commits += 1


class FakePool:
    def __init__(self):
        self.calls = []
        self.commits = 0
        self.next_profile_id = 10
        self.next_note_id = 50
        self.crop_names = {"tomato": "Tomato", "chilli": "Chilli", "cabbage": "Cabbage"}
        self.farms = {
            1: {"farm_id": 1, "owner_id": auth.owner_id(KEY_A), "name": "North Farm", "locality": "Moka"},
        }
        self.profiles = {}
        self.notes = {}

    def acquire(self):
        return FakeConnection(self)


@pytest.fixture(autouse=True)
def setup(monkeypatch):
    monkeypatch.setenv(auth.SIGNING_KEY, TEST_SIGNING_KEY)
    pool = FakePool()
    app.state.pool = pool
    yield pool
    app.state.pool = None


def headers(key):
    token = auth.make_token(auth.owner_id(key), "FARMER")
    return {"Authorization": f"Bearer {token}"}


def test_farmer_lists_only_their_profiles_and_dated_notes(setup):
    setup.profiles[10] = {
        "profile_id": 10, "owner_id": auth.owner_id(KEY_A), "farm_id": 1,
        "crop_id": "tomato", "nickname": "Kitchen garden", "locality": None, "date_added": STAMP,
    }
    setup.profiles[11] = {
        "profile_id": 11, "owner_id": auth.owner_id(KEY_B), "farm_id": None,
        "crop_id": "chilli", "nickname": None, "locality": "Curepipe", "date_added": STAMP,
    }
    setup.notes[50] = {
        "note_id": 50, "profile_id": 10, "note_text": "Leaves look healthy",
        "noted_at": STAMP,
    }
    setup.notes[51] = {
        "note_id": 51, "profile_id": 11, "note_text": "Private to farmer B",
        "noted_at": STAMP,
    }

    response = TestClient(app).get("/api/my-crops", headers=headers(KEY_A))

    assert response.status_code == 200
    assert [crop["profile_id"] for crop in response.json()["crops"]] == [10]
    assert response.json()["crops"][0]["notes"][0]["note_text"] == "Leaves look healthy"
    assert "Private to farmer B" not in response.text
    assert all("owner_id" in sql for sql, _ in setup.calls)


def test_farmer_can_create_a_crop_profile_and_read_it_back(setup):
    client = TestClient(app)
    created = client.post(
        "/api/my-crops",
        json={"crop_id": "tomato", "nickname": "Back yard", "locality": "Moka", "farm_id": 1},
        headers=headers(KEY_A),
    )
    assert created.status_code == 201
    assert created.json()["nickname"] == "Back yard"
    assert created.json()["farm_name"] == "North Farm"
    listed = client.get("/api/my-crops", headers=headers(KEY_A))
    assert listed.status_code == 200
    assert listed.json()["crops"][0]["profile_id"] == created.json()["profile_id"]
    assert setup.commits == 1


def test_farmer_can_add_a_dated_note_and_reload_it(setup):
    setup.profiles[10] = {
        "profile_id": 10, "owner_id": auth.owner_id(KEY_A), "farm_id": None,
        "crop_id": "tomato", "nickname": None, "locality": None, "date_added": STAMP,
    }
    client = TestClient(app)
    created = client.post(
        "/api/my-crops/10/notes", json={"note_text": "  First flowers appeared  "},
        headers=headers(KEY_A),
    )
    assert created.status_code == 201
    assert created.json()["note_text"] == "First flowers appeared"
    assert created.json()["noted_at"].startswith("2026-12-02")
    reloaded = client.get("/api/my-crops", headers=headers(KEY_A)).json()["crops"][0]
    assert reloaded["notes"][0]["note_text"] == "First flowers appeared"
    assert reloaded["notes"][0]["noted_at"].startswith("2026-12-02")


def test_another_farmer_cannot_add_a_note_to_a_foreign_profile(setup):
    setup.profiles[10] = {
        "profile_id": 10, "owner_id": auth.owner_id(KEY_A), "farm_id": None,
        "crop_id": "tomato", "nickname": None, "locality": None, "date_added": STAMP,
    }
    response = TestClient(app).post(
        "/api/my-crops/10/notes", json={"note_text": "Private"},
        headers=headers(KEY_B),
    )
    assert response.status_code == 404
    assert setup.notes == {}


def test_crop_cannot_be_linked_to_another_farmers_farm(setup):
    response = TestClient(app).post(
        "/api/my-crops",
        json={"crop_id": "tomato", "farm_id": 1},
        headers=headers(KEY_B),
    )
    assert response.status_code == 404
    assert setup.profiles == {}


def test_my_crops_requires_a_farmer_token(setup):
    assert TestClient(app).get("/api/my-crops").status_code == 401
