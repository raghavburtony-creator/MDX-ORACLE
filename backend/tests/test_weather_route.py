from datetime import datetime, timedelta, timezone
from types import SimpleNamespace

from fastapi.testclient import TestClient

from backend.app import app
from backend.providers.environment import WeatherSnapshot


def snapshot(observed_at=None):
    now = observed_at or datetime.now(timezone.utc)
    return WeatherSnapshot("Moka", now, {"temperature_c": 24.0, "precipitation_mm": 1.0,
        "humidity_pct": 80.0, "wind_m_s": 5.0},
        [{"label": "Today", "temperature_c": 25.0, "precipitation_mm": 0.0}],
        "Open-Meteo", "https://open-meteo.com/", [])


def test_weather_route_returns_context_not_advice(monkeypatch):
    monkeypatch.setattr("backend.routes.weather.OpenMeteoProvider.weather", lambda self: snapshot())
    response = TestClient(app).get("/api/weather")
    assert response.status_code == 200
    body = response.json()
    assert body["context_label"] == "Context"
    assert body["current"]["wind_m_s"] == 5.0
    assert body["source"]["name"] == "Open-Meteo"
    assert "treatment" not in str(body).lower()
    assert "cause" not in str(body).lower()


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


def test_history_requires_a_valid_days_window():
    client = TestClient(app)
    assert client.get("/api/weather/history?days=0").status_code == 422
    assert client.get("/api/weather/history?days=31").status_code == 422
