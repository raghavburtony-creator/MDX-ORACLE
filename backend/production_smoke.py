"""Read-only production smoke check for the VM-to-cropdb connection.

Run from the deployed repository root:
    .venv/bin/python -m backend.production_smoke

The check calls only GET endpoints. It never reads credentials or writes to Oracle.
"""

from __future__ import annotations

import json
import sys
from urllib.error import HTTPError, URLError
from urllib.parse import urlencode, urlsplit
from urllib.request import urlopen


DEFAULT_BASE_URL = "http://127.0.0.1:8000"
REQUEST_TIMEOUT_SECONDS = 5


class SmokeCheckError(RuntimeError):
    """A deployment check failed or could not be completed."""


def validate_base_url(value: str) -> str:
    """Accept a bare HTTP(S) origin; plain HTTP is restricted to loopback."""
    if not isinstance(value, str) or not value.strip():
        raise SmokeCheckError("Provide a base URL or use the loopback default.")

    value = value.strip()
    try:
        parsed = urlsplit(value)
        # Reading .port also rejects malformed port numbers.
        parsed.port
    except ValueError:
        raise SmokeCheckError("The base URL is not a valid HTTP(S) origin.") from None

    hostname = (parsed.hostname or "").lower()
    if (
        parsed.scheme not in {"http", "https"}
        or not parsed.netloc
        or not hostname
        or parsed.username is not None
        or parsed.password is not None
        or parsed.path not in {"", "/"}
        or parsed.query
        or parsed.fragment
    ):
        raise SmokeCheckError("The base URL must be a bare HTTP(S) origin without credentials.")

    if parsed.scheme == "http" and hostname not in {"127.0.0.1", "localhost", "::1"}:
        raise SmokeCheckError("Use HTTPS for a non-loopback base URL.")

    return value.rstrip("/")


def _get_json(url: str, route: str, opener) -> dict:
    """Fetch one JSON object without surfacing response bodies or connection details."""
    try:
        with opener(url, timeout=REQUEST_TIMEOUT_SECONDS) as response:
            if getattr(response, "status", 200) != 200:
                raise SmokeCheckError(f"{route} returned an unexpected HTTP status.")
            payload = json.loads(response.read())
    except HTTPError as error:
        raise SmokeCheckError(f"{route} returned HTTP {error.code}.") from None
    except (URLError, TimeoutError, OSError):
        raise SmokeCheckError(f"{route} could not be reached.") from None
    except (json.JSONDecodeError, UnicodeDecodeError):
        raise SmokeCheckError(f"{route} did not return valid JSON.") from None

    if not isinstance(payload, dict):
        raise SmokeCheckError(f"{route} did not return a JSON object.")
    return payload


def verify_cropdb(base_url: str = DEFAULT_BASE_URL, opener=urlopen) -> dict[str, str]:
    """Require a live DB health status and a non-mock BANNED lookup for Lindane."""
    base_url = validate_base_url(base_url)

    health = _get_json(f"{base_url}/api/health", "/api/health", opener)
    if health.get("database") != "ok":
        state = health.get("database")
        if state not in {"mock", "down"}:
            state = "unknown"
        raise SmokeCheckError(
            f"/api/health reports database={state}; expected database=ok."
        )

    query = urlencode({"q": "lindane"})
    product = _get_json(
        f"{base_url}/api/check-product?{query}",
        "/api/check-product?q=lindane",
        opener,
    )
    if product.get("mock") is not False:
        raise SmokeCheckError(
            "/api/check-product?q=lindane is not marked mock=false."
        )

    matches = product.get("matches")
    lindane_is_banned = isinstance(matches, list) and any(
        isinstance(match, dict)
        and match.get("status") == "BANNED"
        and any(
            isinstance(name, str) and name.strip().casefold() == "lindane"
            for name in (match.get("matched_name"), match.get("active_ingredient"))
        )
        for match in matches
    )
    if not lindane_is_banned:
        raise SmokeCheckError(
            "/api/check-product?q=lindane did not return a BANNED Lindane match."
        )

    return {"database": "ok", "lindane": "BANNED"}


def main(argv: list[str] | None = None) -> int:
    """CLI entry point; optionally accepts an HTTPS origin to check remotely."""
    args = sys.argv[1:] if argv is None else argv
    if len(args) > 1:
        print(
            "Usage: python -m backend.production_smoke [https://app.example]",
            file=sys.stderr,
        )
        return 2

    base_url = args[0] if args else DEFAULT_BASE_URL
    try:
        verify_cropdb(base_url)
    except SmokeCheckError as error:
        print(f"FAIL: {error}", file=sys.stderr)
        return 1

    print("PASS: /api/health reports database=ok")
    print("PASS: Lindane lookup is BANNED and mock=false")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
