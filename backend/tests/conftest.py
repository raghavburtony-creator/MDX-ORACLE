"""Fixtures for the database routes: the app with a fake pool (fake_db.py)."""

import pytest
from fastapi.testclient import TestClient

from backend.app import app
from backend.tests.fake_db import FakePool


@pytest.fixture
def pool():
    """The app with a fake database pool; mock mode again afterwards."""
    fake = FakePool()
    app.state.pool = fake
    yield fake
    app.state.pool = None


@pytest.fixture
def live(pool):
    # Without `with`, the lifespan doesn't run, so it can't replace the fake pool.
    return TestClient(app, raise_server_exceptions=False)
