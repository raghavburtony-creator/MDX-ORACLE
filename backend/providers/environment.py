"""Provider-neutral environmental observations and weather contract."""
from dataclasses import dataclass
from datetime import datetime
from typing import Any, Protocol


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
    retrieved_at: datetime | None = None
    spatial_resolution: str | None = None


@dataclass(frozen=True)
class WeatherSnapshot:
    """Current conditions and a short forecast from one weather provider."""

    locality: str
    observed_at: datetime
    current: dict[str, float | None]
    forecast: list[dict[str, Any]]
    source_name: str
    source_url: str
    observations: list[EnvironmentalObservation]


class EnvironmentalDataProvider(Protocol):
    """A provider can supply weather now and other environmental data."""

    def weather(self) -> WeatherSnapshot: ...
