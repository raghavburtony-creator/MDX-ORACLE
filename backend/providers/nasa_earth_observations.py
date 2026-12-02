"""NASA GPM IMERG Early daily precipitation through Giovanni's time-series API.

Coordinates are taken only from the deployment's existing WEATHER_* configuration.
Earthdata credentials are server-side only. Missing configuration or invalid source
metadata raises a provider error; callers must not substitute another provider.
"""
from __future__ import annotations

import csv
from dataclasses import dataclass
from datetime import date, datetime, timedelta, timezone
import io
import json
import math
import os
from urllib.parse import urlencode
from urllib.request import Request, urlopen

from backend.providers.environment import EnvironmentalObservation

TIMESERIES_URL = "https://api.giovanni.earthdata.nasa.gov/timeseries"
SOURCE_ID = "NASA_GPM_IMERG_EARLY"
SOURCE_NAME = "NASA GPM IMERG Early"
SOURCE_URL = "https://gpm.nasa.gov/data/imerg"
PRODUCT = "GPM_3IMERGDE_07_precipitation"
VERSION = "V07"
UNIT = "mm/day"
SPATIAL_RESOLUTION = "0.1° (~10 km)"
LATENCY_TARGET = "~4 hours"


@dataclass(frozen=True)
class NasaGpmDataset:
    locality: str
    latitude: float
    longitude: float
    retrieved_at: datetime
    observations: list[EnvironmentalObservation]
    source: dict[str, str]


class NasaGpmProvider:
    def __init__(self, *, latitude=None, longitude=None, locality=None, token=None,
                 timeout=25, now=None):
        self.latitude = latitude if latitude is not None else os.getenv("WEATHER_LATITUDE")
        self.longitude = longitude if longitude is not None else os.getenv("WEATHER_LONGITUDE")
        self.locality = (locality if locality is not None else os.getenv("WEATHER_LOCALITY", "")).strip()
        self.token = token if token is not None else os.getenv("NASA_EARTHDATA_TOKEN", "").strip()
        self.timeout = timeout
        self.now = now or datetime.now(timezone.utc)

    def fetch(self) -> NasaGpmDataset:
        if not self.token:
            raise RuntimeError("NASA Earthdata access is not configured.")
        if not self.locality or self.latitude is None or self.longitude is None:
            raise RuntimeError("Environmental reference location is not configured.")
        try:
            latitude, longitude = float(self.latitude), float(self.longitude)
        except (TypeError, ValueError):
            raise RuntimeError("Environmental reference coordinates are invalid.") from None
        if not (-90 <= latitude <= 90 and -180 <= longitude <= 180):
            raise RuntimeError("Environmental reference coordinates are invalid.")

        today = self.now.astimezone(timezone.utc).date()
        # Early-run daily values are requested only through yesterday; today's partial
        # accumulation is never presented as a complete daily observation.
        end_date = today - timedelta(days=1)
        start_date = end_date - timedelta(days=5 * 366)
        params = urlencode({
            "data": PRODUCT,
            "location": f"[{latitude},{longitude}]",
            "time": (
                f"{start_date.isoformat()}T00:00:00/"
                f"{end_date.isoformat()}T23:59:59"
            ),
        })
        request = Request(
            f"{TIMESERIES_URL}?{params}",
            headers={
                "Accept": "text/csv",
                "Authorization": f"Bearer {self.token}",
                "User-Agent": "MDX-ORACLE/1.0",
            },
        )
        with urlopen(request, timeout=self.timeout) as response:
            raw = response.read().decode("utf-8-sig")
        metadata, values = parse_giovanni_csv(raw)
        _validate_metadata(metadata, latitude, longitude)

        retrieved_at = self.now.astimezone(timezone.utc)
        observations = [
            EnvironmentalObservation(
                locality=self.locality,
                observed_at=datetime.combine(day, datetime.min.time(), tzinfo=timezone.utc),
                source_id=SOURCE_ID,
                metric="PRECIPITATION",
                value=value,
                unit=UNIT,
                quality="ESTIMATED",
                location_precision="UNKNOWN",
                location_scope="REGIONAL_GRID",
                retrieved_at=retrieved_at,
                spatial_resolution=SPATIAL_RESOLUTION,
            )
            for day, value in sorted(values.items())
            if value is not None
        ]
        if not observations:
            raise RuntimeError("NASA returned no valid daily observations.")
        return NasaGpmDataset(
            locality=self.locality,
            latitude=latitude,
            longitude=longitude,
            retrieved_at=retrieved_at,
            observations=observations,
            source={
                "id": SOURCE_ID,
                "name": SOURCE_NAME,
                "product": PRODUCT,
                "version": VERSION,
                "url": SOURCE_URL,
                "unit": UNIT,
                "spatial_resolution": SPATIAL_RESOLUTION,
                "latency_target": LATENCY_TARGET,
            },
        )


def parse_giovanni_csv(raw: str) -> tuple[dict[str, str], dict[date, float | None]]:
    """Parse Giovanni's metadata preamble and timestamp/value CSV without pandas."""
    rows = list(csv.reader(io.StringIO(raw)))
    metadata: dict[str, str] = {}
    header_index = None
    for index, row in enumerate(rows):
        if not row:
            continue
        key = row[0].strip().lstrip("#").strip().lower()
        if len(row) >= 2 and key.replace(" ", "_") in {
            "param_name", "parameter", "unit", "units", "lat", "latitude",
            "lon", "longitude", "title", "product", "time_start", "time_end",
        }:
            metadata[key.replace(" ", "_")] = row[1].strip()
        if key in {"timestamp", "time", "date", "datetime"}:
            header_index = index
            break

    values: dict[date, float | None] = {}
    start = header_index + 1 if header_index is not None else 0
    for row in rows[start:]:
        if len(row) < 2:
            continue
        try:
            timestamp = _parse_timestamp(row[0].strip())
        except (TypeError, ValueError):
            continue
        raw_value = row[1].strip()
        value = _parse_measurement(raw_value)
        # Retain explicit missing days; the caller distinguishes these from zero.
        values[timestamp] = value
    if not metadata.get("unit") and metadata.get("units"):
        metadata["unit"] = metadata["units"]
    if not values:
        raise ValueError("Giovanni response contains no daily time-series rows.")
    return metadata, values


def _validate_metadata(metadata: dict[str, str], latitude: float, longitude: float) -> None:
    parameter = metadata.get("param_name") or metadata.get("parameter")
    if parameter and parameter != PRODUCT:
        raise ValueError("Giovanni returned an unexpected NASA parameter.")
    unit = (metadata.get("unit") or "").lower().replace(" ", "")
    if not unit or "mm" not in unit or "day" not in unit:
        raise ValueError("NASA precipitation units are missing or unexpected.")
    for keys, expected in ((("lat", "latitude"), latitude), (("lon", "longitude"), longitude)):
        actual = next((metadata[key] for key in keys if metadata.get(key)), None)
        if actual is not None:
            try:
                returned = float(actual)
            except ValueError:
                raise ValueError("NASA returned invalid location metadata.") from None
            if abs(returned - expected) > 0.051:
                raise ValueError("NASA response does not match the configured reference grid.")


def _parse_timestamp(value: str) -> date:
    cleaned = value.strip().replace("Z", "+00:00")
    try:
        parsed = datetime.fromisoformat(cleaned)
    except ValueError:
        parsed = datetime.strptime(cleaned[:10], "%Y-%m-%d")
    if parsed.tzinfo is not None:
        parsed = parsed.astimezone(timezone.utc)
    return parsed.date()


def _parse_measurement(value: str) -> float | None:
    if value.lower() in {"", "na", "nan", "null", "-9999", "-9999.0"}:
        return None
    try:
        result = float(value)
    except ValueError:
        return None
    if not math.isfinite(result) or result < 0:
        return None
    return result
