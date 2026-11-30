"""Optional external data connectors.

Connectors are adapters only. They do not start background jobs or perform network
requests; callers must explicitly provide a JSON:API payload to map.
"""
from __future__ import annotations

import os
from collections.abc import Mapping
from urllib.parse import urlsplit

from backend.connectors.farmos import FarmOSConnector


def get_connector(environ: Mapping[str, str] | None = None) -> FarmOSConnector | None:
    """Return the farmOS mapper only when FARMOS_URL is explicitly configured.

    Setting the URL enables construction of the adapter, not live synchronisation.
    No HTTP client, credentials, polling loop or database write is created here.
    """
    environ = os.environ if environ is None else environ
    raw_url = (environ.get("FARMOS_URL") or "").strip()
    if not raw_url:
        return None

    try:
        parsed = urlsplit(raw_url)
        # Accessing port also rejects malformed port values.
        parsed.port
    except ValueError as error:
        raise ValueError("FARMOS_URL must be an absolute HTTP(S) base URL.") from error

    if (
        parsed.scheme not in {"http", "https"}
        or not parsed.hostname
        or parsed.username is not None
        or parsed.password is not None
        or parsed.query
        or parsed.fragment
    ):
        raise ValueError("FARMOS_URL must be an absolute HTTP(S) base URL without credentials.")

    return FarmOSConnector(raw_url.rstrip("/"))


__all__ = ["FarmOSConnector", "get_connector"]
