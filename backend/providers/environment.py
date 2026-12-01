"""Provider-neutral environmental observations and weather contract."""
from dataclasses import dataclass
from datetime import datetime
from typing import Protocol
"""Shared weather and environmental observation data structures.

These immutable records keep provider adapters independent of API response
formatting and make missing measurements explicit rather than inventing values.
"""
from dataclasses import dataclass
from datetime import datetime
from typing import Any


@dataclass(frozen=True)
class EnvironmentalObservation:
    """One sourced environmental measurement for a configured locality."""

    locality: str
    observed_at: datetime
    source_id: str
    metric: str
    value: float
    unit: str
    quality: str
    location_precision: str
    location_scope: str


@dataclass(frozen=True)
class WeatherSnapshot:
    locality: str
    observed_at: datetime
    current: dict
    forecast: list[dict]
    source_name: str
    source_url: str
    observations: list[EnvironmentalObservation]


class EnvironmentalDataProvider(Protocol):
    """A provider can supply weather now and other environmental sources later."""
    def weather(self) -> WeatherSnapshot: ...
    """Current conditions and a short forecast from one weather provider."""

    locality: str
    observed_at: datetime
    current: dict[str, float | None]
    forecast: list[dict[str, Any]]
    source: str
    source_url: str
    observations: list[EnvironmentalObservation]
