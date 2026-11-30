"""The farmer key, the session route and the farmer-route guard (issue #77 part 1, A12).

No farmer report routes exist yet, so the guard is tried on a route that only this file makes.
"""

import base64
import json
import logging

import pytest
from fastapi import Depends, FastAPI
from fastapi.testclient import TestClient

from backend import auth
from backend.app import app
from backend.routes import farmer

KEY = "0123456789abcdef0123456789abcdef"  # a phone's key, made up for the tests
OTHER_KEY = "f" * 32
TEST_SIGNING_KEY = "test-only-signing-key-not-a-real-secret"

guarded = FastAPI()
guarded.include_router(farmer.router)


@guarded.get("/test-only/farmer")
def who_am_i(claims: dict = Depends(auth.require_farmer)):
    return {"owner": claims["sub"]}


client = TestClient(guarded)


@pytest.fixture(autouse=True)
def signing_key(monkeypatch):
    monkeypatch.setenv(auth.SIGNING_KEY, TEST_SIGNING_KEY)


def session(key=KEY):
    return client.post("/api/farmer/session", json={"key": key})


def token(key=KEY):
    return session(key).json()["token"]


def get(value):
    headers = {} if value is None else {"Authorization": value}
    return client.get("/test-only/farmer", headers=headers)


def encode(claims):
    return base64.urlsafe_b64encode(json.dumps(claims).encode()).rstrip(b"=").decode()


def test_the_real_app_gives_a_token_that_opens_a_farmer_route():
    response = TestClient(app).post("/api/farmer/session", json={"key": KEY})
    assert response.status_code == 200
    assert set(response.json()) == {"token", "expires_in"}
    assert response.json()["expires_in"] == 24 * 60 * 60
    assert response.headers["cache-control"] == "no-store"
    opened = get(f"Bearer {response.json()['token']}")
    assert opened.status_code == 200
    assert opened.json() == {"owner": auth.owner_id(KEY)}


def test_one_key_is_one_owner_and_the_token_does_not_hold_the_key():
    claims = auth.read_token(token())
    assert claims["role"] == "FARMER"
    assert claims["sub"] == auth.read_token(token())["sub"]
    assert claims["sub"] != auth.read_token(token(OTHER_KEY))["sub"]
    assert len(claims["sub"]) == 64 and KEY not in json.dumps(claims)
    assert KEY not in token()


@pytest.mark.parametrize("header", [None, "", "Bearer", "Bearer ", "Basic abc", KEY])
def test_no_token_is_401(header):
    response = get(header)
    assert response.status_code == 401
    assert response.headers["www-authenticate"] == "Bearer"


def tampered():
    good = token()
    body, signature = good.split(".")
    other = auth.read_token(token(OTHER_KEY))  # the same claims, for another farmer
    flip = "A" if body[5] != "A" else "B"
    return {
        "body changed": f"{body[:5]}{flip}{body[6:]}.{signature}",
        "owner swapped": f"{encode(other)}.{signature}",
        "role raised": f"{encode(auth.read_token(good) | {'role': 'ADMIN'})}.{signature}",
        "signature changed": f"{body}.{'A' if signature[0] != 'A' else 'B'}{signature[1:]}",
        "signature cut": good[:-1],
        "signature padded": good + "=",
        "no signature": body,
        "empty signature": body + ".",
        "extra part": good + ".x",
        "not a token": "nonsense",
        "not ascii": "é.é",
    }


@pytest.mark.parametrize("case", [
    "body changed", "owner swapped", "role raised", "signature changed", "signature cut",
    "signature padded", "no signature", "empty signature", "extra part", "not a token",
    "not ascii"])
def test_a_tampered_token_is_401(case):
    value = f"Bearer {tampered()[case]}"
    assert get(value.encode("latin-1")).status_code == 401


def test_a_token_signed_with_another_key_is_401(monkeypatch):
    old = token()
    monkeypatch.setenv(auth.SIGNING_KEY, "another-test-only-signing-key-0000000")
    assert get(f"Bearer {old}").status_code == 401
    # The farmer's id doesn't move when the signing key does.
    assert get(f"Bearer {token()}").json() == {"owner": auth.owner_id(KEY)}


def test_a_token_expires_after_its_lifetime():
    old = auth.make_token("someone", "FARMER", now=1000)
    end = 1000 + auth.LIFETIME_SECONDS
    assert auth.read_token(old, now=end - 1)["sub"] == "someone"
    assert auth.read_token(old, now=end) is None
    assert get(f"Bearer {old}").status_code == 401


@pytest.mark.parametrize("body", [
    b"not json", b"\xff", b"[]", b'"text"', b"{}",
    b'{"role": "FARMER", "exp": 9999999999}',
    b'{"sub": "s", "exp": 9999999999}',
    b'{"sub": "s", "role": "FARMER"}',
    b'{"sub": "s", "role": ["FARMER"], "exp": 9999999999}',
    b'{"sub": "s", "role": "FARMER", "exp": "later"}'])
def test_a_signed_body_of_another_shape_is_401(body):
    encoded = base64.urlsafe_b64encode(body).rstrip(b"=")
    signature = auth._sign(encoded, TEST_SIGNING_KEY.encode())
    assert get(f"Bearer {(encoded + b'.' + signature).decode()}").status_code == 401


def test_a_signed_token_for_another_role_is_403():
    assert get(f"Bearer {auth.make_token('someone', 'OFFICER')}").status_code == 403


@pytest.mark.parametrize("value", [None, "", "   ", "x" * 31])
def test_without_a_signing_key_nothing_is_signed_or_accepted(monkeypatch, value):
    old = token()
    if value is None:
        monkeypatch.delenv(auth.SIGNING_KEY)
    else:
        monkeypatch.setenv(auth.SIGNING_KEY, value)
    for response in (session(), get(f"Bearer {old}")):
        assert response.status_code == 503
        assert response.json() == {"detail": "Farmer sign-in is not set up on this server."}
    assert get(None).status_code == 401
    # The rest of the app keeps working.
    assert TestClient(app).get("/api/health").status_code == 200


SECRET = "5ec2e7" * 6  # 36 characters: too long, so refused


@pytest.mark.parametrize("request_parts", [
    {"json": {"key": SECRET}},
    {"json": {"key": SECRET[:31]}},
    {"json": {"key": SECRET[:32].upper()}},
    {"json": {"key": SECRET[:32] + "\n"}},
    {"json": {"key": [SECRET]}},
    {"json": {"kye": SECRET}},
    {"json": SECRET},
    {"json": [SECRET]},
    {"content": '{"key": "' + SECRET, "headers": {"Content-Type": "application/json"}},
    {"content": SECRET, "headers": {"Content-Type": "text/plain"}},
    {"data": {"key": SECRET}},
    {},
])
def test_a_refused_key_is_not_repeated_in_the_reply_or_the_logs(request_parts, caplog):
    caplog.set_level(logging.DEBUG)
    for http in (client, TestClient(app)):
        response = http.post("/api/farmer/session", **request_parts)
        assert response.status_code == 422
        assert response.json() == {
            "detail": 'Send JSON with "key": 32 characters, 0-9 and a-f.'}
        assert SECRET[:12] not in response.text.lower()
    assert SECRET[:12] not in caplog.text.lower()


def test_a_body_that_is_not_text_is_refused_without_being_repeated():
    response = client.post("/api/farmer/session", content=b"\xff" + KEY.encode(),
                           headers={"Content-Type": "application/json"})
    assert response.status_code in (400, 422)
    assert KEY not in response.text


def test_the_key_the_token_and_the_signing_key_are_not_logged(caplog, capsys):
    caplog.set_level(logging.DEBUG)
    value = token()
    get(f"Bearer {value}")
    get(f"Bearer {value}x")
    logged = caplog.text + "".join(capsys.readouterr())
    for secret in (KEY, value, TEST_SIGNING_KEY):
        assert secret not in logged
