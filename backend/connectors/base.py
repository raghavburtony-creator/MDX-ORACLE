"""Small, dependency-free contract shared by external data adapters."""
from __future__ import annotations

from dataclasses import dataclass
from typing import Any, Protocol


@dataclass(frozen=True)
class MappedFarmData:
    """Normalised rows and non-fatal mapping notes.

    The *_source_id fields deliberately retain upstream JSON:API identifiers.
    They are not Oracle identity values. A future importer must resolve those
    references to local NUMBER keys and supply the farmer owner id itself.
    """

    farms: tuple[dict[str, Any], ...] = ()
    fields: tuple[dict[str, Any], ...] = ()
    crop_cycles: tuple[dict[str, Any], ...] = ()
    observations: tuple[dict[str, Any], ...] = ()
    warnings: tuple[str, ...] = ()


class FarmDataConnector(Protocol):
    """Interface for adapters that translate an external payload to A21.2 rows."""

    def map_payload(self, payload: dict[str, Any]) -> MappedFarmData:
        """Map one already-fetched payload; implementations must not fetch it."""
        ...
