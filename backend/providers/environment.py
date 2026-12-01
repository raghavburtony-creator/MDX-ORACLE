"""Provider-neutral environmental observations and weather contract."""
from dataclasses import dataclass
from datetime import datetime
from typing import Protocol


@dataclass(frozen=True)
class EnvironmentalObservation:
    locality: str
    observed_at: datetime
    source_id: str
    metric: str
    value: float
    unit: str
    quality: str
    location_precision: str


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
