from fastapi.testclient import TestClient

from backend.app import app


def test_retired_farmer_feature_routes_are_not_registered():
    client = TestClient(app)
    for path in (
        "/api/my-crops",
        "/api/farms",
        "/api/fields",
        "/api/environment/context",
    ):
        assert client.get(path).status_code == 404


def test_weather_context_route_remains_available():
    paths = app.openapi()["paths"]
    assert "/api/weather" in paths
    assert "/api/weather/history" in paths
    assert "/api/my-crops" not in paths
    assert "/api/farms" not in paths
    assert "/api/fields" not in paths
    assert "/api/environment/context" not in paths
