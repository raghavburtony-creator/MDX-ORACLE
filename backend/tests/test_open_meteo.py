from datetime import datetime, timezone
import json

from backend.providers.open_meteo import OpenMeteoProvider

FIXTURE = {
    "current": {"time": "2026-12-01T08:00", "temperature_2m": 24.2, "precipitation": 1.5,
                "relative_humidity_2m": 80, "wind_speed_10m": 18},
    "current_units": {"wind_speed_10m": "km/h"},
    "hourly": {"time": ["2026-12-01T08:00", "2026-12-01T09:00", "2026-12-01T16:00"],
               "temperature_2m": [24.2, 24.8, 26.0], "precipitation": [1.5, 0.0, 2.0]},
}


def test_open_meteo_normalises_provider_units_and_records_fixture(monkeypatch):
    captured = {}
    class Response:
        def __enter__(self): return self
        def __exit__(self, *_args): pass
        def read(self): return json.dumps(FIXTURE).encode()
    def fake_urlopen(request, timeout):
        captured["url"] = request.full_url
        captured["timeout"] = timeout
        return Response()
    monkeypatch.setattr("backend.providers.open_meteo.urlopen", fake_urlopen)
    provider = OpenMeteoProvider(latitude=" -20.2 ", longitude="57.5", locality="Moka")
    snapshot = provider.weather()
    assert snapshot.current == {"temperature_c": 24.2, "precipitation_mm": 1.5,
        "humidity_pct": 80, "wind_m_s": 5}
    assert snapshot.observations[0].unit == "°C"
    assert snapshot.observations[-1].unit == "m/s"
    assert "wind_speed_unit=ms" in captured["url"]
    assert snapshot.observed_at.tzinfo == timezone.utc


def test_missing_location_is_not_guessed(monkeypatch):
    monkeypatch.delenv("WEATHER_LATITUDE", raising=False)
    monkeypatch.delenv("WEATHER_LONGITUDE", raising=False)
    monkeypatch.delenv("WEATHER_LOCALITY", raising=False)
    try:
        OpenMeteoProvider().weather()
    except RuntimeError as error:
        assert "not configured" in str(error)
    else:
        raise AssertionError("unconfigured weather location must fail closed")


def test_wind_conversion_rejects_unknown_units():
    from backend.providers.open_meteo import _wind_m_s
    assert _wind_m_s(36, "km/h") == 10
    assert _wind_m_s(10, "m/s") == 10
    try:
        _wind_m_s(10, "mph")
    except ValueError:
        pass
    else:
        raise AssertionError("unknown wind units must not be silently accepted")
