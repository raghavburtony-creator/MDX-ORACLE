"""Pure farmOS JSON:API to MDX-ORACLE farm-history adapter.

This module intentionally has no HTTP client. Live sync, authentication, conflict
resolution and Oracle writes are out of scope for Issue #71.
"""
from __future__ import annotations

from collections.abc import Mapping
from datetime import date, datetime
from typing import Any

from backend.connectors.base import MappedFarmData


SUPPORTED_CROPS = {"tomato": "tomato", "chilli": "chilli", "chili": "chilli", "cabbage": "cabbage"}


def _resource_key(resource: Mapping[str, Any]) -> tuple[str, str]:
    resource_type, resource_id = resource.get("type"), resource.get("id")
    if not isinstance(resource_type, str) or not resource_type:
        raise ValueError("Every JSON:API resource must have a type.")
    if not isinstance(resource_id, str) or not resource_id:
        raise ValueError("Every JSON:API resource must have a string id.")
    return resource_type, resource_id


def _attributes(resource: Mapping[str, Any]) -> Mapping[str, Any]:
    value = resource.get("attributes", {})
    if not isinstance(value, Mapping):
        raise ValueError("JSON:API resource attributes must be an object.")
    return value


def _relationship_id(resource: Mapping[str, Any], *names: str) -> str | None:
    relationships = resource.get("relationships", {})
    if not isinstance(relationships, Mapping):
        raise ValueError("JSON:API resource relationships must be an object.")
    for name in names:
        relationship = relationships.get(name)
        if not isinstance(relationship, Mapping):
            continue
        data = relationship.get("data")
        if isinstance(data, Mapping):
            value = data.get("id")
            if isinstance(value, str) and value:
                return value
    return None


def _optional_text(value: Any) -> str | None:
    if not isinstance(value, str):
        return None
    value = value.strip()
    return value or None


def _bounded_text(
    value: Any, limit: int, field_name: str, warnings: list[str]
) -> str | None:
    """Normalise text and cap it to the corresponding Oracle CHAR column width."""
    text = _optional_text(value)
    if text is not None and len(text) > limit:
        warnings.append(
            f"{field_name} exceeded {limit} characters and was truncated."
        )
        return text[:limit]
    return text


def _date_value(value: Any) -> str | None:
    """Keep a source date only when it is a valid ISO date or datetime."""
    if not isinstance(value, str) or not value.strip():
        return None
    value = value.strip()
    try:
        date.fromisoformat(value)
        return value
    except ValueError:
        pass
    try:
        datetime.fromisoformat(value.replace("Z", "+00:00"))
        return value
    except ValueError:
        return None


def _date_for_comparison(value: str | None) -> date | None:
    """Compare calendar dates consistently for ISO date and datetime values."""
    if value is None:
        return None
    try:
        return date.fromisoformat(value[:10])
    except ValueError:
        return None


def _crop_id(resource: Mapping[str, Any], resources: Mapping[tuple[str, str], Mapping[str, Any]]) -> str | None:
    attributes = _attributes(resource)
    raw = _optional_text(attributes.get("crop_id"))
    if raw is None:
        term_id = _relationship_id(resource, "plant_type", "crop", "plant")
        if term_id:
            for (resource_type, resource_id), term in resources.items():
                if resource_id == term_id and resource_type.startswith("taxonomy_term--"):
                    raw = _optional_text(_attributes(term).get("name"))
                    break
    if raw is None:
        return None
    key = raw.casefold().replace(" ", "_").replace("-", "_")
    return SUPPORTED_CROPS.get(key)


class FarmOSConnector:
    """Map a supplied farmOS JSON:API document into the #61 table vocabulary."""

    def __init__(self, base_url: str):
        self.base_url = base_url.rstrip("/")

    def map_payload(self, payload: dict[str, Any]) -> MappedFarmData:
        if not isinstance(payload, Mapping):
            raise ValueError("farmOS payload must be a JSON:API object.")
        data = payload.get("data")
        if isinstance(data, Mapping):
            primary = [data]
        elif isinstance(data, list):
            primary = data
        else:
            raise ValueError("farmOS JSON:API payload must contain data as an object or array.")

        included = payload.get("included", [])
        if not isinstance(included, list):
            raise ValueError("farmOS JSON:API included must be an array.")

        resources: dict[tuple[str, str], Mapping[str, Any]] = {}
        for resource in [*primary, *included]:
            if not isinstance(resource, Mapping):
                raise ValueError("Every JSON:API resource must be an object.")
            key = _resource_key(resource)
            if key in resources and resources[key] != resource:
                raise ValueError("JSON:API payload contains conflicting duplicate resources.")
            resources[key] = resource

        land_assets = {
            resource_id: resource
            for (resource_type, resource_id), resource in resources.items()
            if resource_type == "asset--land"
        }
        farms: list[dict[str, Any]] = []
        fields: list[dict[str, Any]] = []
        farm_source_ids: set[str] = set()
        field_source_ids: set[str] = set()
        warnings: list[str] = []

        # Resolve roots first so mapping does not depend on JSON:API resource order.
        for source_id, resource in land_assets.items():
            if _relationship_id(resource, "parent") is not None:
                continue
            attributes = _attributes(resource)
            name = _bounded_text(attributes.get("name"), 120, "Farm name", warnings)
            if name is None:
                warnings.append("A land asset without a name was skipped.")
                continue
            farms.append({
                "source_id": source_id,
                "name": name,
                "locality": _bounded_text(attributes.get("locality"), 120, "Farm locality", warnings),
                "notes": _bounded_text(attributes.get("notes"), 1000, "Farm notes", warnings),
            })
            farm_source_ids.add(source_id)

        # A child land asset is a field only when its parent resolved to a mapped farm.
        for source_id, resource in land_assets.items():
            parent_id = _relationship_id(resource, "parent")
            if parent_id is None:
                continue
            if parent_id not in farm_source_ids:
                warnings.append("A land asset with an unresolved farm parent was skipped.")
                continue
            attributes = _attributes(resource)
            name = _bounded_text(attributes.get("name"), 120, "Field name", warnings)
            if name is None:
                warnings.append("A land asset without a name was skipped.")
                continue
            locality = _bounded_text(attributes.get("locality"), 120, "Field locality", warnings)
            fields.append({
                "source_id": source_id,
                "farm_source_id": parent_id,
                "name": name,
                "locality": locality,
                "location_precision": "LOCALITY" if locality else "UNKNOWN",
                "notes": _bounded_text(attributes.get("notes"), 1000, "Field notes", warnings),
            })
            field_source_ids.add(source_id)

        crop_cycles: list[dict[str, Any]] = []
        cycle_by_plant_id: dict[str, dict[str, Any]] = {}
        for (resource_type, source_id), resource in resources.items():
            if resource_type != "asset--plant":
                continue
            field_source_id = _relationship_id(resource, "location", "land", "parent")
            if field_source_id not in field_source_ids:
                warnings.append("A plant asset without a mapped field was skipped.")
                continue
            crop_id = _crop_id(resource, resources)
            if crop_id is None:
                warnings.append("A plant asset with an unsupported or unknown crop was skipped.")
                continue
            attributes = _attributes(resource)
            started_on = _date_value(attributes.get("started_on") or attributes.get("start_date"))
            ended_on = _date_value(attributes.get("ended_on") or attributes.get("end_date"))
            if attributes.get("ended_on") or attributes.get("end_date"):
                if ended_on is None:
                    warnings.append("A crop cycle with an invalid end date was kept open.")
            start_date = _date_for_comparison(started_on)
            end_date = _date_for_comparison(ended_on)
            if start_date is not None and end_date is not None and end_date < start_date:
                ended_on = None
                warnings.append(
                    f"Crop cycle {source_id} had an end date before its start date; "
                    "the end date was cleared."
                )
            row = {
                "source_id": source_id,
                "field_source_id": field_source_id,
                "crop_id": crop_id,
                "started_on": started_on,
                "ended_on": ended_on,
                "status": "COMPLETED" if ended_on else "ACTIVE",
            }
            crop_cycles.append(row)
            cycle_by_plant_id[source_id] = row

        observations: list[dict[str, Any]] = []
        for (resource_type, source_id), resource in resources.items():
            if resource_type != "log--observation":
                continue
            plant_id = _relationship_id(resource, "asset", "plant", "crop")
            cycle = cycle_by_plant_id.get(plant_id or "")
            if cycle is None:
                warnings.append("An observation not linked to a mapped crop cycle was skipped.")
                continue
            attributes = _attributes(resource)
            description = (
                _bounded_text(attributes.get("notes"), 2000, "Observation description", warnings)
                or _bounded_text(attributes.get("description"), 2000, "Observation description", warnings)
                or _bounded_text(attributes.get("name"), 2000, "Observation description", warnings)
            )
            if description is None:
                warnings.append("An observation without descriptive text was skipped.")
                continue
            observed_at = _date_value(attributes.get("observed_at") or attributes.get("timestamp"))
            if observed_at is None:
                warnings.append(
                    f"Observation {source_id} had no valid timestamp and was skipped."
                )
                continue
            observation_type = _bounded_text(
                attributes.get("observation_type"), 30, "Observation type", warnings
            ) or "OBSERVATION"
            observations.append({
                "source_id": source_id,
                "cycle_source_id": cycle["source_id"],
                "observation_type": observation_type,
                "description": description,
                "observed_at": observed_at,
            })

        return MappedFarmData(
            farms=tuple(farms),
            fields=tuple(fields),
            crop_cycles=tuple(crop_cycles),
            observations=tuple(observations),
            warnings=tuple(warnings),
        )
