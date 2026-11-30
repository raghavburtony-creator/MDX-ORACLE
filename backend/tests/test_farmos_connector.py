"""Pure farmOS adapter tests (Issue #71); no farmOS or Oracle service is required."""
import json
from pathlib import Path

import pytest

from backend.connectors import FarmOSConnector, get_connector
from backend.connectors.base import MappedFarmData


FIXTURE = Path(__file__).parent / "fixtures" / "farmos_jsonapi.json"


def test_connector_is_disabled_without_farmos_url():
    assert get_connector({}) is None
    assert get_connector({"FARMOS_URL": "   "}) is None


def test_connector_is_constructed_only_when_valid_url_is_configured():
    connector = get_connector({"FARMOS_URL": "https://farm.example.test/api"})
    assert isinstance(connector, FarmOSConnector)
    assert connector.base_url == "https://farm.example.test/api"


@pytest.mark.parametrize("value", [
    "ftp://farm.example.test",
    "https://user:password@farm.example.test",
    "https://farm.example.test?token=secret",
    "/relative/path",
    "https://",
])
def test_invalid_farmos_url_is_rejected(value):
    with pytest.raises(ValueError, match="FARMOS_URL"):
        get_connector({"FARMOS_URL": value})


def test_fixture_maps_farm_field_crop_cycle_and_observation():
    payload = json.loads(FIXTURE.read_text(encoding="utf-8"))
    mapped = FarmOSConnector("https://farm.example.test").map_payload(payload)

    assert isinstance(mapped, MappedFarmData)
    assert mapped.farms == ({
        "source_id": "farm-001",
        "name": "Example farm",
        "locality": "Vacoas",
        "notes": None,
    },)
    assert mapped.fields == ({
        "source_id": "field-001",
        "farm_source_id": "farm-001",
        "name": "North field",
        "locality": "Vacoas",
        "location_precision": "LOCALITY",
        "notes": "Fixture only",
    },)
    assert mapped.crop_cycles == ({
        "source_id": "plant-001",
        "field_source_id": "field-001",
        "crop_id": "tomato",
        "started_on": "2026-10-01",
        "ended_on": None,
    },)
    assert mapped.observations == ({
        "source_id": "observation-001",
        "cycle_source_id": "plant-001",
        "observation_type": "OBSERVATION",
        "description": "Example leaf spots recorded for adapter testing",
        "observed_at": "2026-10-12T09:30:00+04:00",
    },)
    assert mapped.warnings == ()


def test_missing_locality_never_becomes_a_coordinate_or_exact_location():
    payload = {
        "data": [
            {"type": "asset--land", "id": "farm", "attributes": {"name": "Farm"}},
            {
                "type": "asset--land",
                "id": "field",
                "attributes": {"name": "Field"},
                "relationships": {"parent": {"data": {"type": "asset--land", "id": "farm"}}},
            },
        ]
    }
    mapped = FarmOSConnector("https://farm.example.test").map_payload(payload)
    assert mapped.fields[0]["location_precision"] == "UNKNOWN"
    assert "coordinates" not in mapped.fields[0]
    assert "geometry" not in mapped.fields[0]


def test_unknown_crop_and_orphan_observation_are_not_guessed():
    payload = {
        "data": [
            {"type": "asset--land", "id": "farm", "attributes": {"name": "Farm"}},
            {
                "type": "asset--land", "id": "field", "attributes": {"name": "Field"},
                "relationships": {"parent": {"data": {"type": "asset--land", "id": "farm"}}},
            },
            {
                "type": "asset--plant", "id": "plant", "attributes": {"name": "Unknown crop"},
                "relationships": {
                    "location": {"data": {"type": "asset--land", "id": "field"}},
                    "plant_type": {"data": {"type": "taxonomy_term--plant_type", "id": "unknown"}},
                },
            },
            {
                "type": "log--observation", "id": "log", "attributes": {"notes": "No linked cycle"},
                "relationships": {"asset": {"data": {"type": "asset--plant", "id": "plant"}}},
            },
        ],
        "included": [
            {"type": "taxonomy_term--plant_type", "id": "unknown", "attributes": {"name": "Unknown crop"}}
        ],
    }
    mapped = FarmOSConnector("https://farm.example.test").map_payload(payload)
    assert mapped.crop_cycles == ()
    assert mapped.observations == ()
    assert len(mapped.warnings) == 2


def test_invalid_jsonapi_envelopes_are_rejected():
    with pytest.raises(ValueError, match="data"):
        FarmOSConnector("https://farm.example.test").map_payload({})
