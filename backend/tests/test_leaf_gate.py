import io
from types import SimpleNamespace

import pytest
from fastapi.testclient import TestClient
from PIL import Image

from backend import app as app_module
from backend.config import RateLimiter, get_settings
from backend.app import app
from ml.leaf_gate import LeafGateUnavailableError, validate_leaf_gate_model


def photo():
    buffer = io.BytesIO()
    Image.new("RGB", (64, 64), (30, 140, 40)).save(buffer, "JPEG")
    return buffer.getvalue()


def settings(env="development", enabled=True):
    return SimpleNamespace(
        app_env=env,
        leaf_gate_enabled=enabled,
        trusted_proxy_ips=frozenset(),
        cors_origins=(),
        rate_limit_per_minute=100,
    )


def post_photo(monkeypatch):
    monkeypatch.setattr(app.state, "rate_limiter", RateLimiter(100), raising=False)
    return TestClient(app).post(
        "/api/diagnose",
        files={"photo": ("leaf.jpg", photo(), "image/jpeg")},
        data={"crop": "tomato"},
    )


def test_leaf_gate_is_off_by_default():
    assert get_settings({}).leaf_gate_enabled is False
    assert get_settings({"LEAF_GATE_ENABLED": "false"}).leaf_gate_enabled is False
    assert get_settings({"LEAF_GATE_ENABLED": "true"}).leaf_gate_enabled is True


def test_invalid_leaf_gate_setting_is_rejected():
    with pytest.raises(RuntimeError, match="LEAF_GATE_ENABLED"):
        get_settings({"LEAF_GATE_ENABLED": "sometimes"})


def test_missing_leaf_gate_artifacts_fail_validation(tmp_path):
    with pytest.raises(LeafGateUnavailableError, match="missing"):
        validate_leaf_gate_model(tmp_path)


def test_non_leaf_is_unsupported_and_crop_model_is_not_called(monkeypatch):
    monkeypatch.setattr(app_module, "get_settings", lambda: settings(enabled=True))
    monkeypatch.setattr(app_module, "classify_leaf", lambda data: (False, 0.02))
    monkeypatch.setattr(
        app_module, "diagnose",
        lambda data, crop: pytest.fail("Crop classifier must not run for a rejected photo"),
    )

    response = post_photo(monkeypatch)

    assert response.status_code == 200
    assert response.json() == {
        "state": "UNSUPPORTED", "suggestions": [], "model_name": None, "demo": True,
    }


def test_leaf_photo_passes_to_four_state_crop_diagnosis(monkeypatch):
    expected = {"state": "SUPPORTED", "suggestions": [
        {"problem_id": "tomato_early_blight", "confidence": 0.9}
    ], "demo": True}
    monkeypatch.setattr(app_module, "get_settings", lambda: settings(enabled=True))
    monkeypatch.setattr(app_module, "classify_leaf", lambda data: (True, 0.97))
    monkeypatch.setattr(app_module, "diagnose", lambda data, crop: expected)

    response = post_photo(monkeypatch)

    assert response.status_code == 200
    assert response.json() == expected


def test_missing_gate_in_development_returns_marked_demo_without_crop_model(monkeypatch):
    monkeypatch.setattr(app_module, "get_settings", lambda: settings(enabled=True))
    monkeypatch.setattr(
        app_module, "classify_leaf",
        lambda data: (_ for _ in ()).throw(LeafGateUnavailableError("missing model")),
    )
    monkeypatch.setattr(
        app_module, "diagnose",
        lambda data, crop: pytest.fail("Crop classifier must not run without the enabled gate"),
    )

    response = post_photo(monkeypatch)

    assert response.status_code == 200
    assert response.json() == {
        "state": "UNSUPPORTED", "suggestions": [], "model_name": None,
        "mock": True, "demo": True,
    }


def test_gate_disabled_preserves_current_four_state_flow(monkeypatch):
    expected = {"state": "LOW_CONFIDENCE", "suggestions": [], "demo": True}
    monkeypatch.setattr(app_module, "get_settings", lambda: settings(enabled=False))
    monkeypatch.setattr(
        app_module, "classify_leaf",
        lambda data: pytest.fail("Disabled gate must not run"),
    )
    monkeypatch.setattr(app_module, "diagnose", lambda data, crop: expected)

    response = post_photo(monkeypatch)

    assert response.status_code == 200
    assert response.json() == expected


def test_enabled_missing_gate_blocks_production_startup(monkeypatch, tmp_path):
    monkeypatch.setattr(app_module.db, "load_env_file", lambda: None)
    monkeypatch.setattr(app_module, "get_settings", lambda: settings(env="production", enabled=True))
    monkeypatch.setattr(app_module.db, "settings", lambda: object())
    (tmp_path / "crop_model.onnx").write_bytes(b"crop model placeholder")
    (tmp_path / "labels.json").write_text("[]", encoding="utf-8")
    monkeypatch.setattr(app_module, "MODEL_DIR", tmp_path)
    monkeypatch.setattr(
        app_module.db, "create_pool",
        lambda config: pytest.fail("Pool must not be created if enabled gate is missing"),
    )

    with pytest.raises(RuntimeError, match="enabled leaf-photo gate is unavailable"):
        with TestClient(app):
            pass


def test_gate_failure_in_production_returns_503_without_crop_diagnosis(monkeypatch):
    monkeypatch.setattr(app_module, "get_settings", lambda: settings(env="production", enabled=True))
    monkeypatch.setattr(
        app_module, "classify_leaf",
        lambda data: (_ for _ in ()).throw(RuntimeError("inference failed")),
    )
    monkeypatch.setattr(
        app_module, "diagnose",
        lambda data, crop: pytest.fail("Crop classifier must not run after a gate failure"),
    )

    response = post_photo(monkeypatch)

    assert response.status_code == 503
    assert response.json() == {
        "detail": "Photo checking is temporarily unavailable. Please try again later."
    }
