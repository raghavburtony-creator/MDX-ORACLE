from datetime import timezone
from datetime import datetime, timezone
import json

from backend.providers.open_meteo import OpenMeteoProvider

FIXTURE = {
    "utc_offset_seconds": 14400,
    "current": {"time": "2026-12-01T08:00", "temperature_2m": 24.2, "precipitation": 1.5,
                "relative_humidity_2m": 80, "wind_speed_10m": 18},
    "current_units": {"wind_speed_10m": "km/h"},
    "hourly": {
        "time": ["2026-12-01T00:00", "2026-12-01T08:00", "2026-12-01T09:00",
                 "2026-12-01T11:00", "2026-12-01T14:00", "2026-12-01T17:00",
                 "2026-12-01T20:00"],
        "temperature_2m": [22, 24.2, 24.8, 25.0, 26.0, 25.5, 24.0],
        "precipitation": [0, 1.5, 0.0, 0.1, 2.0, 0.0, 0.0],
    },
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
    snapshot = OpenMeteoProvider(latitude=" -20.2 ", longitude="57.5", locality="Moka").weather()

    assert snapshot.current == {"temperature_c": 24.2, "precipitation_mm": 1.5,
        "humidity_pct": 80, "wind_m_s": 5}
    assert [(row.metric, row.value, row.unit) for row in snapshot.observations] == [
        ("TEMPERATURE", 24.2, "°C"), ("PRECIPITATION", 1.5, "mm"),
        ("HUMIDITY", 80.0, "%"), ("WIND", 5.0, "m/s"),
    ]
    assert [item["label"] for item in snapshot.forecast] == [
        "Tue 11:00", "Tue 14:00", "Tue 17:00",
    ]
    assert "wind_speed_unit=ms" in captured["url"]
    assert snapshot.observed_at.tzinfo == timezone.utc
    assert snapshot.observed_at.isoformat() == "2026-12-01T04:00:00+00:00"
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
