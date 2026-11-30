"""Validated runtime settings and a small in-process request limiter."""

from collections import deque
from dataclasses import dataclass
from ipaddress import ip_address
import os
from threading import Lock
from time import monotonic
from urllib.parse import urlsplit


DEFAULT_RATE_LIMIT_PER_MINUTE = 30


@dataclass(frozen=True)
class Settings:
    app_env: str
    cors_origins: tuple[str, ...]
    rate_limit_per_minute: int
    trusted_proxy_ips: frozenset[str]
    leaf_gate_enabled: bool


def get_settings(environ=None):
    """Read and validate the public runtime settings.

    APP_ENV defaults to production so an unset environment cannot silently enable mocks.
    Development must be selected explicitly.
    """
    environ = os.environ if environ is None else environ

    app_env = (environ.get("APP_ENV") or "production").strip().lower()
    if app_env not in {"development", "production"}:
        raise RuntimeError("APP_ENV must be 'development' or 'production'.")

    raw_leaf_gate = (environ.get("LEAF_GATE_ENABLED") or "false").strip().lower()
    if raw_leaf_gate not in {"true", "false"}:
        raise RuntimeError("LEAF_GATE_ENABLED must be 'true' or 'false'.")
    leaf_gate_enabled = raw_leaf_gate == "true"

    origins = []
    for item in environ.get("CORS_ORIGINS", "").split(","):
        origin = item.strip().rstrip("/")
        if not origin:
            continue
        try:
            parsed = urlsplit(origin)
            # Accessing .port also validates malformed port numbers.
            parsed.port
        except ValueError as error:
            raise RuntimeError(
                "CORS_ORIGINS must contain only exact http(s) origins."
            ) from error
        if (
            origin == "*"
            or parsed.scheme not in {"http", "https"}
            or not parsed.netloc
            or parsed.hostname is None
            or parsed.username is not None
            or parsed.password is not None
            or parsed.path not in {"", "/"}
            or parsed.query
            or parsed.fragment
        ):
            raise RuntimeError(
                "CORS_ORIGINS must contain only exact http(s) origins."
            )
        if origin not in origins:
            origins.append(origin)

    raw_limit = environ.get("RATE_LIMIT_PER_MINUTE", str(DEFAULT_RATE_LIMIT_PER_MINUTE))
    try:
        rate_limit = int(raw_limit)
    except (TypeError, ValueError) as error:
        raise RuntimeError("RATE_LIMIT_PER_MINUTE must be a positive integer.") from error
    if rate_limit < 1:
        raise RuntimeError("RATE_LIMIT_PER_MINUTE must be a positive integer.")

    trusted_proxy_ips = set()
    for value in environ.get("TRUSTED_PROXY_IPS", "").split(","):
        value = value.strip()
        if not value:
            continue
        try:
            trusted_proxy_ips.add(ip_address(value).compressed)
        except ValueError as error:
            raise RuntimeError("TRUSTED_PROXY_IPS must contain exact IP addresses.") from error

    return Settings(
        app_env=app_env,
        cors_origins=tuple(origins),
        rate_limit_per_minute=rate_limit,
        trusted_proxy_ips=frozenset(trusted_proxy_ips),
        leaf_gate_enabled=leaf_gate_enabled,
    )


class RateLimiter:
    """Thread-safe rolling-window limiter keyed by the client's address."""

    def __init__(self, limit=DEFAULT_RATE_LIMIT_PER_MINUTE, window_seconds=60):
        if limit < 1 or window_seconds <= 0:
            raise ValueError("The rate limit and window must be positive.")
        self.limit = limit
        self.window_seconds = window_seconds
        self._requests = {}
        self._lock = Lock()

    def set_limit(self, limit):
        """Update the configured limit without replacing the shared limiter instance."""
        if limit < 1:
            raise ValueError("The rate limit must be positive.")
        with self._lock:
            self.limit = limit
            self._requests.clear()

    def allow(self, key):
        now = monotonic()
        cutoff = now - self.window_seconds
        with self._lock:
            # Drop inactive clients so the map does not grow forever.
            expired = [
                address
                for address, requests in self._requests.items()
                if not requests or requests[-1] <= cutoff
            ]
            for address in expired:
                self._requests.pop(address, None)

            requests = self._requests.setdefault(key, deque())
            while requests and requests[0] <= cutoff:
                requests.popleft()
            if len(requests) >= self.limit:
                return False
            requests.append(now)
            return True
