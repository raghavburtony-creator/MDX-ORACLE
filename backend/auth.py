"""Signed tokens with a role (A12): HMAC-SHA256, standard library only.

A token is `base64url(JSON claims) + "." + base64url(signature)`. The claims are `sub` (who),
`role` and `exp` (Unix seconds). They are signed, not encrypted: put no secret in them.
Routes ask for a role with `Depends(require_farmer)` or `Depends(require_role(...))` (#67).

The signing key is read from TOKEN_SIGNING_KEY (.env, see env.example). Never log it, a token
or a farmer key.
"""

import base64
import hashlib
import hmac
import json
import os
import time

from fastapi import Depends, HTTPException
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer

SIGNING_KEY = "TOKEN_SIGNING_KEY"
# ASSUMPTION: a shorter key is too easy to guess, so it counts as not set.
MIN_KEY_CHARS = 32
# ASSUMPTION: a token lasts 24 hours; the phone then sends its key again.
LIFETIME_SECONDS = 24 * 60 * 60

bearer = HTTPBearer(auto_error=False)


def signing_key():
    """The signing key, or 503 when none is set.

    ASSUMPTION: with no key (or a short one) there is no default and no made-up key: the farmer
    session and token routes answer 503 and the rest of the app keeps working.
    """
    key = os.environ.get(SIGNING_KEY, "").strip()
    if len(key) < MIN_KEY_CHARS:
        raise HTTPException(503, "Farmer sign-in is not set up on this server.")
    return key.encode()


def owner_id(device_key):
    """The farmer's id: a SHA-256 of the phone's random key, so the key itself is never kept.

    It doesn't depend on the signing key, so changing that key leaves each farmer's id as it was.
    """
    return hashlib.sha256(device_key.encode()).hexdigest()


def _encode(data):
    return base64.urlsafe_b64encode(data).rstrip(b"=")


def _sign(body, key):
    return _encode(hmac.new(key, body, hashlib.sha256).digest())


def make_token(subject, role, now=None):
    """A signed token for this subject and role, valid for LIFETIME_SECONDS."""
    expires = int(time.time() if now is None else now) + LIFETIME_SECONDS
    body = _encode(json.dumps({"sub": subject, "role": role, "exp": expires}).encode())
    return (body + b"." + _sign(body, signing_key())).decode()


def read_token(token, now=None):
    """The claims of a token we signed that has not expired, else None."""
    key = signing_key()
    body, _, signature = token.encode().partition(b".")
    # The encoded signature is compared, so no other spelling of it passes.
    if not hmac.compare_digest(signature, _sign(body, key)):
        return None
    # A signed body of another shape is refused too, not a server error: another token maker
    # (#67) could write one.
    try:
        claims = json.loads(base64.urlsafe_b64decode(body + b"=" * (-len(body) % 4)))
        _, role, expires = claims["sub"], claims["role"], claims["exp"]
        if not isinstance(role, str) or expires <= (time.time() if now is None else now):
            return None
    except (ValueError, KeyError, TypeError):
        return None
    return claims


def require_role(*roles):
    """A route dependency that returns the token's claims.

    401: no bearer token, or one that is changed, expired or not ours. 403: another role.
    """
    def check(credentials: HTTPAuthorizationCredentials | None = Depends(bearer)):
        claims = read_token(credentials.credentials) if credentials else None
        if claims is None:
            raise HTTPException(401, "Sign in again.", headers={"WWW-Authenticate": "Bearer"})
        if claims["role"] not in roles:
            raise HTTPException(403, "Not allowed.")
        return claims
    return check


# For farmer routes. claims["sub"] is owner_id(device key); each route must filter by it.
require_farmer = require_role("FARMER")
