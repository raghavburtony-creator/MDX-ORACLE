from datetime import datetime, timedelta, timezone

from fastapi.testclient import TestClient

from backend.app import app
from backend.providers.environment import EnvironmentalObservation, WeatherSnapshot


def snapshot(observed_at=None):
    now = observed_at or datetime.now(timezone.utc)
    rows = [
        EnvironmentalObservation(
            locality="Moka", observed_at=now, source_id="OPEN_METEO",
            metric="TEMPERATURE", value=24.0, unit="°C",
            quality="OBSERVED", location_precision="LOCALITY",
        ),
        EnvironmentalObservation(
            locality="Moka", observed_at=now, source_id="OPEN_METEO",
            metric="WIND", value=5.0, unit="m/s",
            quality="OBSERVED", location_precision="LOCALITY",
        ),
    ]
    return WeatherSnapshot("Moka", now, {"temperature_c": 24.0, "precipitation_mm": 1.0,
        "humidity_pct": 80.0, "wind_m_s": 5.0},
        [{"label": "Today 11:00", "temperature_c": 25.0, "precipitation_mm": 0.0}],
        "Open-Meteo", "https://open-meteo.com/", rows)


class FakeCursor:
    def __init__(self, rows=None):
        self.rows = rows or []
        self.executed = []
    def __enter__(self): return self
    def __exit__(self, *_args): pass
    def execute(self, sql, params=None): self.executed.append((sql, params))
    def fetchall(self): return self.rows


class FakeConnection:
    def __init__(self, rows=None, fail=False):
        self.cursor_instance = FakeCursor(rows)
        self.fail = fail
        self.committed = False
    def __enter__(self): return self
    def __exit__(self, *_args): pass
    def cursor(self): return self.cursor_instance
    def commit(self):
        if self.fail: raise RuntimeError("database unavailable")
        self.committed = True


class FakePool:
    def __init__(self, connection): self.connection = connection
    def acquire(self): return self.connection


def test_weather_route_returns_context_and_normalised_observation_rows(monkeypatch):
    reading = snapshot()
    monkeypatch.setattr("backend.routes.weather.OpenMeteoProvider.weather", lambda self: reading)
    connection = FakeConnection()
    app.state.pool = FakePool(connection)
    try:
        response = TestClient(app).get("/api/weather")
    finally:
        del app.state.pool
    assert response.status_code == 200
    body = response.json()
    assert set(body) == {"location_label", "observed_at", "current", "forecast", "source", "context_label"}
    assert set(body["current"]) == {"temperature_c", "precipitation_mm", "humidity_pct", "wind_m_s", "condition"}
    assert body["context_label"] == "Context"
    assert body["source"]["name"] == "Open-Meteo"
    assert len(connection.cursor_instance.executed) == 2
    assert all(call[1]["unit"] in {"°C", "m/s"} for call in connection.cursor_instance.executed)


def test_cache_write_failure_does_not_hide_fresh_weather(monkeypatch):
    monkeypatch.setattr("backend.routes.weather.OpenMeteoProvider.weather", lambda self: snapshot())
    app.state.pool = FakePool(FakeConnection(fail=True))
    try:
        response = TestClient(app).get("/api/weather")
    finally:
        del app.state.pool
    assert response.status_code == 200
    assert response.json()["context_label"] == "Context"


def test_weather_route_refuses_stale_observations(monkeypatch):
    old = datetime.now(timezone.utc) - timedelta(hours=4)
    monkeypatch.setattr("backend.routes.weather.OpenMeteoProvider.weather", lambda self: snapshot(old))
    assert TestClient(app).get("/api/weather").status_code == 503


def test_weather_route_fails_closed_when_provider_unavailable(monkeypatch):
    def fail(self):
        raise TimeoutError("private provider details")
    monkeypatch.setattr("backend.routes.weather.OpenMeteoProvider.weather", fail)
    response = TestClient(app).get("/api/weather")
    assert response.status_code == 503
    assert "private" not in response.text


def test_weather_history_returns_cached_rows(monkeypatch):
    now = datetime.now(timezone.utc)
    rows = [(now, "TEMPERATURE", 24.0, "°C", "OBSERVED")]
    connection = FakeConnection(rows=rows)
    app.state.pool = FakePool(connection)
    monkeypatch.setattr("backend.routes.weather.OpenMeteoProvider.__init__",
                        lambda self: setattr(self, "locality", "Moka"))
    try:
        response = TestClient(app).get("/api/weather/history?days=7")
    finally:
        del app.state.pool
    assert response.status_code == 200
    body = response.json()
    assert set(body) == {"location_label", "days", "observations", "context_label"}
    assert body["observations"][0]["metric"] == "TEMPERATURE"
    assert connection.cursor_instance.executed[0][1] == {"locality": "Moka", "days": 7}


def test_history_requires_a_valid_days_window():
    client = TestClient(app)
    assert client.get("/api/weather/history?days=0").status_code == 422
    assert client.get("/api/weather/history?days=31").status_code == 422
