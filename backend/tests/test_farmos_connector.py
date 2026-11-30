"""Pure farmOS adapter tests (Issue #71); no farmOS or Oracle service is required."""
import json
from pathlib import Path

import pytest

from backend.connectors import FarmOSConnector, get_connector
from backend.connectors.base import MappedFarmData


FIXTURE = Path(__file__).parent / "fixtures" / "farmos_jsonapi.json"


def _base_payload(plant_attributes=None, observation_attributes=None, *, child_first=False):
    farm = {"type": "asset--land", "id": "farm", "attributes": {"name": "Farm"}}
    field = {
        "type": "asset--land", "id": "field", "attributes": {"name": "Field"},
        "relationships": {"parent": {"data": {"type": "asset--land", "id": "farm"}}},
    }
    plant = {
        "type": "asset--plant", "id": "plant",
        "attributes": plant_attributes or {"started_on": "2026-01-01"},
        "relationships": {
            "location": {"data": {"type": "asset--land", "id": "field"}},
            "plant_type": {"data": {"type": "taxonomy_term--plant_type", "id": "crop"}},
        },
    }
    observation = {
        "type": "log--observation", "id": "log",
        "attributes": observation_attributes or {
            "notes": "Observed leaves", "timestamp": "2026-01-02T09:00:00Z"
        },
        "relationships": {"asset": {"data": {"type": "asset--plant", "id": "plant"}}},
    }
    resources = [farm, field, plant, observation]
    if child_first:
        resources = [field, plant, observation, farm]
    return {
        "data": resources,
        "included": [
            {"type": "taxonomy_term--plant_type", "id": "crop", "attributes": {"name": "Tomato"}}
        ],
    }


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
        "status": "ACTIVE",
    },)
    assert mapped.observations == ({
        "source_id": "observation-001",
        "cycle_source_id": "plant-001",
        "observation_type": "OBSERVATION",
        "description": "Example leaf spots recorded for adapter testing",
        "observed_at": "2026-10-12T09:30:00+04:00",
    },)
    assert mapped.warnings == ()


def test_completed_cycle_has_completed_status():
    mapped = FarmOSConnector("https://farm.example.test").map_payload(
        _base_payload({"started_on": "2026-01-01", "ended_on": "2026-02-01"})
    )
    assert mapped.crop_cycles[0]["ended_on"] == "2026-02-01"
    assert mapped.crop_cycles[0]["status"] == "COMPLETED"


def test_end_before_start_is_cleared_and_cycle_stays_active():
    mapped = FarmOSConnector("https://farm.example.test").map_payload(
        _base_payload({"started_on": "2026-10-01T10:00:00+04:00", "ended_on": "2026-09-01"})
    )
    assert mapped.crop_cycles[0]["ended_on"] is None
    assert mapped.crop_cycles[0]["status"] == "ACTIVE"
    assert any("end date before its start date" in warning for warning in mapped.warnings)


def test_date_comparison_handles_datetime_and_date_values():
    mapped = FarmOSConnector("https://farm.example.test").map_payload(
        _base_payload({"started_on": "2026-01-01T10:00:00+04:00", "ended_on": "2026-02-01"})
    )
    assert mapped.crop_cycles[0]["status"] == "COMPLETED"


def test_missing_or_invalid_observation_timestamp_skips_observation():
    mapped = FarmOSConnector("https://farm.example.test").map_payload(
        _base_payload(observation_attributes={"notes": "No trustworthy timestamp"})
    )
    assert mapped.observations == ()
    assert any("no valid timestamp and was skipped" in warning for warning in mapped.warnings)


def test_oversized_text_is_truncated_with_a_warning():
    payload = _base_payload()
    payload["data"][0]["attributes"]["name"] = "F" * 130
    payload["data"][1]["attributes"]["notes"] = "N" * 1100
    payload["data"][3]["attributes"]["observation_type"] = "T" * 40
    mapped = FarmOSConnector("https://farm.example.test").map_payload(payload)
    assert len(mapped.farms[0]["name"]) == 120
    assert len(mapped.fields[0]["notes"]) == 1000
    assert len(mapped.observations[0]["observation_type"]) == 30
    assert len(mapped.warnings) == 3


def test_chili_alias_maps_to_chilli_crop_id():
    payload = _base_payload()
    payload["included"][0]["attributes"]["name"] = "Chili"
    mapped = FarmOSConnector("https://farm.example.test").map_payload(payload)
    assert mapped.crop_cycles[0]["crop_id"] == "chilli"


def test_child_land_asset_before_parent_still_maps_field():
    mapped = FarmOSConnector("https://farm.example.test").map_payload(
        _base_payload(child_first=True)
    )
    assert mapped.fields[0]["farm_source_id"] == "farm"


def test_conflicting_duplicate_resources_are_rejected():
    payload = _base_payload()
    duplicate = dict(payload["data"][0])
    duplicate["attributes"] = {"name": "Different farm"}
    payload["included"].append(duplicate)
    with pytest.raises(ValueError, match="conflicting duplicate"):
        FarmOSConnector("https://farm.example.test").map_payload(payload)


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
