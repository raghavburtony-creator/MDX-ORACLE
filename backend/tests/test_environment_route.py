from dataclasses import replace
from datetime import date, datetime, time, timedelta, timezone

from fastapi.testclient import TestClient

from backend.app import app
from backend.providers.environment import EnvironmentalObservation
from backend.providers.nasa_earth_observations import NasaGpmDataset
from backend.routes.environment import _cache, _monthly_comparison


def make_dataset():
    through = date.today() - timedelta(days=1)
    first = date(through.year - 5, 1, 1)
    rows = []
    current = first
    while current <= through:
        # Zero is a real observation; a missing row is not silently filled with zero.
        if current.day != 17:
            rows.append(EnvironmentalObservation(
                "Moka", datetime.combine(current, time.min, timezone.utc),
                "NASA_GPM_IMERG_EARLY", "PRECIPITATION",
                0.0 if current.day == 1 else 2.0, "mm/day", "ESTIMATED",
                "UNKNOWN", "REGIONAL_GRID", datetime.now(timezone.utc), "0.1° (~10 km)",
            ))
        current += timedelta(days=1)
    return NasaGpmDataset(
        "Moka", -20.2, 57.5, datetime.now(timezone.utc), rows,
        {"id": "NASA_GPM_IMERG_EARLY", "name": "NASA GPM IMERG Early",
         "product": "GPM_3IMERGDE_07_precipitation", "version": "V07",
         "url": "https://gpm.nasa.gov/data/imerg", "unit": "mm/day",
         "spatial_resolution": "0.1° (~10 km)", "latency_target": "~4 hours"},
    )


def test_context_route_exposes_estimates_missing_days_and_provenance(monkeypatch):
    dataset = make_dataset()
    monkeypatch.setattr("backend.routes.environment.NasaGpmProvider.fetch", lambda self: dataset)
    response = TestClient(app).get("/api/environment/context")
    assert response.status_code == 200
    body = response.json()
    assert body["status"] in {"AVAILABLE", "DELAYED"}
    assert body["quality"] == "ESTIMATED"
    assert body["source"]["name"] == "NASA GPM IMERG Early"
    assert body["source"]["spatial_resolution"] == "0.1° (~10 km)"
    assert len(body["calendar"]) == 365
    assert any(day["value"] == 0 for day in body["calendar"])
    assert any(day["status"] == "MISSING" for day in body["calendar"])
    assert body["coverage"]["missing_days"] > 0
    assert body["monthly_comparison"][0]["baseline_years"] >= 3
    assert body["context_label"] == "Regional context — not a field measurement"


def test_context_route_fails_closed_when_nasa_source_is_unavailable(monkeypatch):
    def fail(self):
        raise RuntimeError("private token must not escape")
    monkeypatch.setattr("backend.routes.environment.NasaGpmProvider.fetch", fail)
    response = TestClient(app).get("/api/environment/context")
    assert response.status_code == 200
    body = response.json()
    assert body["status"] == "UNAVAILABLE"
    assert body["calendar"] == []
    assert "token" not in response.text.lower()


def test_cache_merge_includes_retrieval_metadata_and_is_idempotent_shape():
    class Cursor:
        def __init__(self): self.calls = []
        def __enter__(self): return self
        def __exit__(self, *_args): pass
        def execute(self, sql, binds): self.calls.append((sql, binds))
    class Connection:
        def __init__(self): self.cursor_value = Cursor(); self.committed = False
        def __enter__(self): return self
        def __exit__(self, *_args): pass
        def cursor(self): return self.cursor_value
        def commit(self): self.committed = True
    class Pool:
        def __init__(self, connection): self.connection = connection
        def acquire(self): return self.connection
    dataset = make_dataset()
    connection = Connection()
    _cache(Pool(connection), NasaGpmDataset(
        dataset.locality, dataset.latitude, dataset.longitude, dataset.retrieved_at,
        dataset.observations[:1], dataset.source,
    ))
    sql, binds = connection.cursor_value.calls[0]
    assert "MERGE INTO env_observations" in sql
    assert "retrieved_at" in sql and "spatial_resolution" in sql
    assert binds["source_id"] == "NASA_GPM_IMERG_EARLY"
    assert binds["quality"] == "ESTIMATED"
    assert binds["spatial_resolution"] == "0.1° (~10 km)"
    assert connection.committed


def test_recent_cache_batch_is_reused_without_a_provider_request():
    from backend.providers.nasa_earth_observations import NasaGpmProvider
    from backend.routes.environment import _cached_dataset

    dataset = make_dataset()
    retrieved = dataset.retrieved_at

    class Cursor:
        def __init__(self): self.calls = 0
        def __enter__(self): return self
        def __exit__(self, *_args): pass
        def execute(self, _sql, _binds): self.calls += 1
        def fetchone(self): return (retrieved,)
        def fetchall(self):
            return [
                (row.observed_at, row.value, row.unit, row.quality, row.location_precision,
                 retrieved, row.spatial_resolution)
                for row in dataset.observations
            ]
    class Connection:
        def __init__(self): self.value = Cursor()
        def __enter__(self): return self
        def __exit__(self, *_args): pass
        def cursor(self): return self.value
    class Pool:
        def __init__(self): self.value = Connection()
        def acquire(self): return self.value

    now = datetime.now(timezone.utc)
    provider = NasaGpmProvider(
        latitude="-20.2", longitude="57.5", locality="Moka",
        token="server-token", now=now,
    )
    cached = _cached_dataset(Pool(), provider, now)
    assert cached is not None
    assert len(cached.observations) == len(dataset.observations)
    assert cached.source["id"] == "NASA_GPM_IMERG_EARLY"
    assert cached.retrieved_at == retrieved


def test_cache_is_not_used_without_earthdata_credentials():
    from backend.providers.nasa_earth_observations import NasaGpmProvider
    from backend.routes.environment import _cached_dataset

    class Pool:
        def acquire(self):
            raise AssertionError("cache must not bypass missing Earthdata credentials")

    now = datetime.now(timezone.utc)
    provider = NasaGpmProvider(latitude="-20.2", longitude="57.5", locality="Moka", token="")
    assert _cached_dataset(Pool(), provider, now) is None


def test_calendar_keeps_trailing_missing_days_in_the_reporting_window(monkeypatch):
    dataset = make_dataset()
    expected_through = datetime.now(timezone.utc).date() - timedelta(days=1)
    dataset = replace(dataset, observations=[
        item for item in dataset.observations
        if item.observed_at.date() < expected_through
    ])
    monkeypatch.setattr("backend.routes.environment.NasaGpmProvider.fetch", lambda self: dataset)

    response = TestClient(app).get("/api/environment/context")
    body = response.json()

    assert body["period"]["end"] == expected_through.isoformat()
    assert body["calendar"][-1] == {
        "date": expected_through.isoformat(),
        "value": None,
        "status": "MISSING",
    }
    assert body["latest_observation_at"] == (expected_through - timedelta(days=1)).isoformat()
    assert body["status"] == "AVAILABLE"
