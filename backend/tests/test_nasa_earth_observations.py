from datetime import datetime, timezone
import json

import pytest

from backend.providers.nasa_earth_observations import (
    NasaGpmProvider, PRODUCT, SOURCE_ID, UNIT, parse_giovanni_csv,
)


CSV = """param_name,GPM_3IMERGDE_07_precipitation
unit,mm/day
lat,-20.2
lon,57.5

Timestamp,Value
2026-12-01T00:00:00Z,0
2026-11-30T00:00:00Z,2.75
2026-11-29T00:00:00Z,-9999
"""


def test_parser_preserves_zero_and_missing_values():
    metadata, values = parse_giovanni_csv(CSV)
    assert metadata["param_name"] == PRODUCT
    assert metadata["unit"] == UNIT
    assert values[datetime(2026, 12, 1).date()] == 0
    assert values[datetime(2026, 11, 30).date()] == 2.75
    assert values[datetime(2026, 11, 29).date()] is None


def test_provider_uses_server_token_and_configured_location(monkeypatch):
    captured = {}

    class Response:
        def __enter__(self): return self
        def __exit__(self, *_args): pass
        def read(self): return CSV.encode()

    def fake_urlopen(request, timeout):
        captured["url"] = request.full_url
        captured["authorization"] = request.get_header("Authorization")
        captured["timeout"] = timeout
        return Response()

    monkeypatch.setattr("backend.providers.nasa_earth_observations.urlopen", fake_urlopen)
    provider = NasaGpmProvider(
        latitude="-20.2", longitude="57.5", locality="Moka", token="server-test-token",
        now=datetime(2026, 12, 2, tzinfo=timezone.utc),
    )
    dataset = provider.fetch()
    assert captured["authorization"] == "Bearer server-test-token"
    assert "data=GPM_3IMERGDE_07_precipitation" in captured["url"]
    assert "location=" in captured["url"]
    assert captured["timeout"] == 25
    assert dataset.locality == "Moka"
    assert dataset.source["spatial_resolution"] == "0.1° (~10 km)"
    assert all(item.source_id == SOURCE_ID for item in dataset.observations)
    assert all(item.quality == "ESTIMATED" and item.unit == UNIT for item in dataset.observations)
    assert len(dataset.observations) == 2


@pytest.mark.parametrize("kwargs", [
    {"latitude": "-20.2", "longitude": "57.5", "locality": "Moka", "token": ""},
    {"latitude": None, "longitude": "57.5", "locality": "Moka", "token": "valid"},
    {"latitude": "92", "longitude": "57.5", "locality": "Moka", "token": "valid"},
])
def test_provider_fails_closed_without_token_or_valid_reference(kwargs):
    with pytest.raises(RuntimeError):
        NasaGpmProvider(**kwargs).fetch()


def test_parser_rejects_empty_or_non_timeseries_responses():
    with pytest.raises(ValueError):
        parse_giovanni_csv("No data available")
