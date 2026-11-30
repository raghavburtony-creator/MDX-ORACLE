"""Unit tests for the read-only production-to-cropdb smoke check."""

import json
from urllib.parse import parse_qs, urlsplit

import pytest

from backend.production_smoke import (
    DEFAULT_BASE_URL,
    SmokeCheckError,
    main,
    validate_base_url,
    verify_cropdb,
)


class FakeResponse:
    def __init__(self, payload, status=200):
        self.payload = json.dumps(payload).encode("utf-8")
        self.status = status

    def __enter__(self):
        return self

    def __exit__(self, *_args):
        return False

    def read(self):
        return self.payload


def make_opener(responses):
    pending = list(responses)
    requests = []

    def opener(url, timeout):
        requests.append((url, timeout))
        if not pending:
            raise AssertionError("Unexpected additional HTTP request")
        response = pending.pop(0)
        if isinstance(response, Exception):
            raise response
        return response

    return opener, requests


def test_smoke_check_requires_live_database_and_real_lindane_result():
    opener, requests = make_opener([
        FakeResponse({"app": "ok", "database": "ok"}),
        FakeResponse({
            "matches": [{"matched_name": "Lindane", "status": "BANNED"}],
            "mock": False,
        }),
    ])

    assert verify_cropdb(opener=opener) == {
        "database": "ok",
        "lindane": "BANNED",
    }
    assert [urlsplit(url).path for url, _timeout in requests] == [
        "/api/health",
        "/api/check-product",
    ]
    assert parse_qs(urlsplit(requests[1][0]).query) == {"q": ["lindane"]}
    assert all(timeout == 5 for _url, timeout in requests)


@pytest.mark.parametrize("database_state", ["mock", "down", None, "unexpected"])
def test_smoke_check_stops_when_database_is_not_live(database_state):
    opener, requests = make_opener([
        FakeResponse({"app": "ok", "database": database_state}),
    ])

    with pytest.raises(SmokeCheckError, match="database="):
        verify_cropdb(opener=opener)

    assert len(requests) == 1


def test_smoke_check_rejects_fixture_product_results():
    opener, _requests = make_opener([
        FakeResponse({"app": "ok", "database": "ok"}),
        FakeResponse({
            "matches": [{"matched_name": "Lindane", "status": "BANNED"}],
            "mock": True,
            "demo": True,
        }),
    ])

    with pytest.raises(SmokeCheckError, match="mock=false"):
        verify_cropdb(opener=opener)


@pytest.mark.parametrize(
    "matches",
    [
        [],
        [{"matched_name": "Lindane", "status": "UNKNOWN"}],
        [{"matched_name": "Other", "status": "BANNED"}],
        None,
    ],
)
def test_smoke_check_requires_a_banned_match(matches):
    opener, _requests = make_opener([
        FakeResponse({"app": "ok", "database": "ok"}),
        FakeResponse({"matches": matches, "mock": False}),
    ])

    with pytest.raises(SmokeCheckError, match="did not return a BANNED Lindane match"):
        verify_cropdb(opener=opener)


@pytest.mark.parametrize(
    "url",
    [
        "",
        "ftp://127.0.0.1:8000",
        "http://example.com",
        "https://user:password@example.com",
        "https://example.com/path",
        "https://example.com/?token=secret",
        "https://example.com/#fragment",
        "https://example.com:invalid",
    ],
)
def test_base_url_rejects_unsafe_or_ambiguous_origins(url):
    with pytest.raises(SmokeCheckError):
        validate_base_url(url)


@pytest.mark.parametrize(
    "url, expected",
    [
        ("http://127.0.0.1:8000/", "http://127.0.0.1:8000"),
        ("http://localhost:8000", "http://localhost:8000"),
        ("http://[::1]:8000", "http://[::1]:8000"),
        ("https://app.example.com/", "https://app.example.com"),
    ],
)
def test_base_url_accepts_loopback_http_and_remote_https(url, expected):
    assert validate_base_url(url) == expected


def test_connection_error_does_not_echo_network_details():
    from urllib.error import URLError

    opener, _requests = make_opener([URLError("private host and DSN details")])

    with pytest.raises(SmokeCheckError) as error:
        verify_cropdb(opener=opener)

    assert "private host" not in str(error.value)
    assert "DSN" not in str(error.value)


def test_cli_uses_loopback_by_default_and_reports_usage_for_extra_arguments(capsys):
    assert DEFAULT_BASE_URL == "http://127.0.0.1:8000"
    assert main(["one", "two"]) == 2
    assert "Usage:" in capsys.readouterr().err
