import csv
import io
import json
from pathlib import Path

import oracledb
import pytest
from fastapi.testclient import TestClient
from PIL import Image

from backend import db, mocks
from backend import app as app_module
from backend.app import MAX_PHOTO_BYTES, app
from backend.tests.fake_db import oracle_error

ROOT = Path(__file__).resolve().parents[2]
LABELS = json.loads((ROOT / "ml" / "models" / "labels.json").read_text(encoding="utf-8"))
client = TestClient(app)


def rows(name):
    with open(ROOT / "data" / f"{name}.csv", encoding="utf-8", newline="") as file:
        return list(csv.DictReader(file))


def photo(image_format="JPEG"):
    buffer = io.BytesIO()
    Image.new("RGB", (64, 64), (40, 140, 40)).save(buffer, image_format)
    return buffer.getvalue()


def upload(data, crop="tomato", name="leaf.jpg"):
    return client.post("/api/diagnose", files={"photo": (name, data)}, data={"crop": crop})


def test_a_photo_gets_up_to_three_suggestions_from_the_real_model():
    response = upload(photo(), "tomato")
    assert response.status_code == 200
    reply = response.json()
    assert reply["state"] in {"SUPPORTED", "LOW_CONFIDENCE", "AMBIGUOUS", "UNSUPPORTED"}
    suggestions = reply["suggestions"]
    assert 1 <= len(suggestions) <= 3
    for item in suggestions:
        assert item["problem_id"] in LABELS and item["problem_id"].startswith("tomato")
        assert 0 <= item["confidence"] <= 1


@pytest.mark.parametrize("crop", ["chilli", "cabbage"])
def test_a_crop_outside_the_model_gets_no_suggestion(crop):
    response = upload(photo(), crop)
    assert response.status_code == 200
    reply = response.json()
    assert (reply["state"], reply["suggestions"]) == ("UNSUPPORTED", [])


def test_a_text_file_is_refused_even_when_named_like_a_photo():
    assert upload(b"not a photo", name="leaf.jpg").status_code == 415


@pytest.mark.parametrize("image_format", ["JPEG", "PNG", "WEBP", "MPO"])
def test_photo_formats_are_accepted(image_format):
    assert upload(photo(image_format)).status_code == 200


@pytest.mark.parametrize("image_format", ["GIF", "BMP", "EPS", "TIFF", "PPM"])
def test_other_image_formats_are_refused(image_format):
    assert upload(photo(image_format), name="leaf.jpg").status_code == 415


def test_a_cut_off_photo_is_refused():
    assert upload(photo("PNG")[:40]).status_code == 415


def test_a_huge_pixel_count_is_refused(monkeypatch):
    monkeypatch.setattr(Image, "MAX_IMAGE_PIXELS", 100)
    assert upload(photo()).status_code == 415


@pytest.mark.parametrize("size, status", [(9 * 1024 * 1024, 413), (MAX_PHOTO_BYTES + 1, 413),
                                          (MAX_PHOTO_BYTES, 415)])
def test_the_size_limit_is_eight_megabytes(size, status):
    response = upload(b"0" * size)
    assert response.status_code == status
    if status == 413:
        limit_mb = MAX_PHOTO_BYTES // (1024 * 1024)
        assert response.json()["detail"] == f"The photo is larger than {limit_mb} MB."


def test_an_unknown_crop_or_a_missing_photo_is_refused():
    assert upload(photo(), crop="lettuce").status_code == 422
    assert client.post("/api/diagnose", data={"crop": "tomato"}).status_code == 422


def test_development_photo_reply_is_marked_as_demo_not_mock(monkeypatch):
    monkeypatch.setenv("APP_ENV", "development")
    monkeypatch.setattr(
        app_module, "diagnose",
        lambda _data, _crop: {"state": "SUPPORTED", "suggestions": [
            {"problem_id": "tomato_early_blight", "confidence": 0.82},
        ]},
    )

    response = upload(photo())

    assert response.status_code == 200
    assert response.json()["demo"] is True
    assert "mock" not in response.json()


def test_symptoms_mock():
    body = {"crop": "tomato", "text": "small white flies"}
    matches = client.post("/api/symptoms", json=body).json()["matches"]
    assert matches[0]["match_rank"] == 1 and matches[0]["problem_id"] == "tomato_whitefly"
    problems = {row["problem_id"]: row for row in rows("problems")}
    sentences = {(row["problem_id"], row["description_en"]) for row in rows("symptoms")}
    for match in matches:
        assert match["name_en"] == problems[match["problem_id"]]["name_en"]
        assert match["kind"] == problems[match["problem_id"]]["kind"]
        assert (match["problem_id"], match["best_sentence"]) in sentences
    body["crop"] = "chilli"  # no chilli data yet: Q-19 sends the farmer to the tap list
    assert client.post("/api/symptoms", json=body).json() == {
        "matches": [], "fallback": "tap_list", "mock": True, "demo": True}


GOOD = {"problem_id": "tomato_early_blight", "tank_litres": 16, "days_to_harvest": 3,
        "water_nearby": "no"}


def test_recommend_mock_hides_difenoconazole_without_an_amount():
    reply = client.post("/api/recommend", json=GOOD).json()
    treatments = {row["active_ingredient"]: row for row in reply["treatments"]}
    assert treatments["Azoxystrobin"]["amount_per_tank"] == 16
    assert treatments["Difenoconazole"]["hide_reason"] == "HARVEST_WAIT"
    assert treatments["Difenoconazole"]["amount_per_tank"] is None
    assert treatments["Difenoconazole"]["partner_amount_per_tank"] is None


def test_recommend_mock_values_are_the_typed_farei_rows():
    typed = [r for r in rows("treatments") if r["problem_id"] == GOOD["problem_id"]]
    assert len(mocks.EARLY_BLIGHT) == len(typed)
    typed = {row["active_ingredient"]: row for row in typed}
    for mock in mocks.EARLY_BLIGHT:  # shown first, so the order differs from the file
        row = typed[mock["active_ingredient"]]
        for column, text in row.items():
            # Typed columns that allowed_treatments does not return as typed (db/README.md).
            if column in ("problem_id", "partner_active_ingredient", "source_id",
                          "verification_status", "verified_by", "verified_at"):
                continue
            value = mock[column]
            if text == "":
                assert value is None, column
            else:
                assert value == (type(value)(text)), column
    problem = next(r for r in rows("problems") if r["problem_id"] == GOOD["problem_id"])
    assert mocks.EARLY_BLIGHT_ADVICE == problem["non_chem_advice"]


def test_recommend_mock_gives_no_treatment_for_a_virus():
    reply = client.post("/api/recommend", json=GOOD | {"problem_id": "tomato_mosaic_virus"}).json()
    assert reply == {"treatments": [], "advice": None, "mock": True, "demo": True}


@pytest.mark.parametrize("change", [{"days_to_harvest": 0}, {"days_to_harvest": 1},
                                    {"days_to_harvest": 7}, {"tank_litres": 20},
                                    {"problem_id": "tomato_whitefly"}])
def test_recommend_mock_never_answers_a_case_it_does_not_describe(change):
    response = client.post("/api/recommend", json=GOOD | change)
    assert response.status_code == 501 and "treatments" not in response.json()


@pytest.mark.parametrize("change", [{"days_to_harvest": -1}, {"days_to_harvest": 2},
                                    {"water_nearby": "maybe"}, {"tank_litres": 0},
                                    {"tank_litres": 51}, {"tank_litres": 2.5},
                                    {"problem_id": ""}])
def test_recommend_refuses_bad_answers(change):
    assert client.post("/api/recommend", json=GOOD | change).status_code == 422


def test_check_product_mock():
    lindane = client.get("/api/check-product", params={"q": "lindane"}).json()["matches"]
    assert lindane[0]["status"] == "BANNED"
    assert any(r["active_ingredient"] == "Lindane" and r["status"] == "BANNED"
               and r["list_name"] == lindane[0]["list_name"] for r in rows("substance_status"))
    other = client.get("/api/check-product", params={"q": "zzz"}).json()["matches"]
    assert [row["status"] for row in other] == ["UNKNOWN"]
    assert client.get("/api/check-product", params={"q": "ab"}).json()["matches"] == []
    assert client.get("/api/check-product").status_code == 422


# --- health --------------------------------------------------------------------------------

def test_health_without_a_pool_says_mock():
    response = client.get("/api/health")
    assert response.status_code == 200
    assert response.json() == {"app": "ok", "database": "mock"}


def test_health_with_a_working_pool_says_ok(live, pool):
    response = live.get("/api/health")
    assert response.status_code == 200
    assert response.json() == {"app": "ok", "database": "ok"}
    assert pool.calls == [("SELECT 1 FROM dual", {})]
    assert pool.acquired == pool.released == 1


@pytest.mark.parametrize("error", [oracle_error(12541),
                                   oracledb.InterfaceError("secret-dsn: pool is closed"),
                                   OSError("secret-dsn: no route to host")])
def test_health_with_a_pool_that_fails_on_acquire_says_down(live, pool, error):
    pool.acquire_error = error
    response = live.get("/api/health")
    assert response.status_code == 200
    assert response.json() == {"app": "ok", "database": "down"}  # and no error text


def test_health_with_a_failing_query_says_down_and_frees_the_connection(live, pool):
    pool.answers[db.PING] = oracle_error(3113)  # the connection broke
    response = live.get("/api/health")
    assert response.status_code == 200
    assert response.json() == {"app": "ok", "database": "down"}
    assert pool.acquired == pool.released == 1


def test_pwa_files_have_installable_content_types(tmp_path, monkeypatch):
    (tmp_path / "manifest.webmanifest").write_text('{"name":"test"}', encoding="utf-8")
    (tmp_path / "sw.js").write_text("// test worker", encoding="utf-8")
    monkeypatch.setattr(app_module, "FRONTEND", tmp_path)

    manifest = client.get("/manifest.webmanifest")
    worker = client.get("/sw.js")

    assert manifest.status_code == 200
    assert manifest.headers["content-type"].startswith("application/manifest+json")
    assert worker.status_code == 200
    assert worker.headers["content-type"].startswith("text/javascript")
    assert worker.headers["cache-control"] == "no-cache"


@pytest.mark.parametrize("path", ["/manifest.webmanifest", "/sw.js"])
def test_pwa_files_return_404_before_frontend_build(path, tmp_path, monkeypatch):
    monkeypatch.setattr(app_module, "FRONTEND", tmp_path)

    response = client.get(path)

    assert response.status_code == 404
    assert response.json() == {"detail": "The frontend PWA has not been built."}



# --- production safety ---------------------------------------------------------------------

def test_production_refuses_to_start_without_database_settings(monkeypatch):
    monkeypatch.setattr(app_module.db, "load_env_file", lambda: None)
    for name in app_module.db.SETTINGS:
        monkeypatch.delenv(name, raising=False)
    monkeypatch.setenv("APP_ENV", "production")

    with pytest.raises(RuntimeError, match="Production startup blocked: database settings missing or incomplete"):
        with TestClient(app):
            pass


def test_production_refuses_to_start_with_partial_database_settings(monkeypatch):
    monkeypatch.setattr(app_module.db, "load_env_file", lambda: None)
    monkeypatch.setenv("APP_ENV", "production")
    monkeypatch.setenv("DB_USER", "configured-user")
    monkeypatch.delenv("DB_PASSWORD", raising=False)
    monkeypatch.delenv("DB_DSN", raising=False)

    with pytest.raises(RuntimeError, match="Production startup blocked: database settings missing or incomplete"):
        with TestClient(app):
            pass


def test_production_refuses_to_start_without_model_files(monkeypatch, tmp_path):
    monkeypatch.setattr(app_module.db, "load_env_file", lambda: None)
    monkeypatch.setenv("APP_ENV", "production")
    monkeypatch.setattr(app_module.db, "settings", lambda: object())
    monkeypatch.setattr(app_module, "MODEL_DIR", tmp_path)
    monkeypatch.setattr(
        app_module.db, "create_pool",
        lambda config: pytest.fail("The pool must not be created without model files"),
    )

    with pytest.raises(RuntimeError, match="Production startup blocked: required photo model files missing"):
        with TestClient(app):
            pass


def test_cors_allows_only_configured_origins(monkeypatch):
    monkeypatch.setenv("CORS_ORIGINS", "https://farmer.example, http://localhost:5173")

    allowed = client.options(
        "/api/health",
        headers={
            "Origin": "https://farmer.example",
            "Access-Control-Request-Method": "GET",
        },
    )
    denied = client.options(
        "/api/health",
        headers={
            "Origin": "https://untrusted.example",
            "Access-Control-Request-Method": "GET",
        },
    )

    assert allowed.status_code == 200
    assert allowed.headers["access-control-allow-origin"] == "https://farmer.example"
    assert denied.status_code == 400


def test_photo_endpoint_limits_each_ip_to_30_requests_per_minute_and_keeps_cors(monkeypatch):
    monkeypatch.setenv("CORS_ORIGINS", "https://farmer.example")
    monkeypatch.setattr(app_module, "diagnose", lambda data, crop: [])
    monkeypatch.setattr(app.state, "rate_limiter", app_module.RateLimiter(30), raising=False)

    for _ in range(30):
        response = client.post(
            "/api/diagnose",
            files={"photo": ("leaf.jpg", photo())},
            data={"crop": "tomato"},
            headers={"Origin": "https://farmer.example"},
        )
        assert response.status_code == 200

    response = client.post(
        "/api/diagnose",
        files={"photo": ("leaf.jpg", photo())},
        data={"crop": "tomato"},
        headers={"Origin": "https://farmer.example"},
    )
    assert response.status_code == 429
    assert response.headers["retry-after"] == "60"
    assert response.headers["access-control-allow-origin"] == "https://farmer.example"


def test_photo_rate_limit_uses_forwarded_ip_only_from_trusted_proxy(monkeypatch):
    monkeypatch.setenv("TRUSTED_PROXY_IPS", "127.0.0.1,::1")
    monkeypatch.setattr(app_module, "diagnose", lambda data, crop: [])
    monkeypatch.setattr(app.state, "rate_limiter", app_module.RateLimiter(1), raising=False)
    proxy = TestClient(app, client=("127.0.0.1", 8080))

    def proxy_upload(forwarded_for):
        return proxy.post(
            "/api/diagnose",
            files={"photo": ("leaf.jpg", photo())},
            data={"crop": "tomato"},
            headers={"X-Forwarded-For": forwarded_for},
        )

    assert proxy_upload("198.51.100.10").status_code == 200
    assert proxy_upload("198.51.100.11").status_code == 200
    assert proxy_upload("198.51.100.10").status_code == 429

    # A direct, untrusted peer cannot choose its rate-limit key via a forged header.
    direct = TestClient(app, client=("203.0.113.9", 8080))
    assert direct.post(
        "/api/diagnose",
        files={"photo": ("leaf.jpg", photo())},
        data={"crop": "tomato"},
        headers={"X-Forwarded-For": "198.51.100.99"},
    ).status_code == 200
    assert direct.post(
        "/api/diagnose",
        files={"photo": ("leaf.jpg", photo())},
        data={"crop": "tomato"},
        headers={"X-Forwarded-For": "198.51.100.98"},
    ).status_code == 429


def test_trusted_proxy_settings_require_exact_ip_addresses():
    settings = app_module.get_settings({"TRUSTED_PROXY_IPS": "127.0.0.1, ::1"})
    assert settings.trusted_proxy_ips == frozenset({"127.0.0.1", "::1"})

    with pytest.raises(RuntimeError, match="TRUSTED_PROXY_IPS must contain exact IP addresses"):
        app_module.get_settings({"TRUSTED_PROXY_IPS": "localhost"})



def test_unset_app_env_defaults_to_production():
    assert app_module.get_settings({}).app_env == "production"


def test_development_mock_replies_are_marked_as_demo(monkeypatch):
    monkeypatch.setenv("APP_ENV", "development")
    monkeypatch.setattr(app.state, "pool", None, raising=False)

    replies = [
        client.post("/api/symptoms", json={"crop": "tomato", "text": "white flies"}).json(),
        client.post("/api/symptoms", json={"crop": "chilli", "text": "curled leaves"}).json(),
        client.post("/api/recommend", json=GOOD).json(),
        client.get("/api/check-product", params={"q": "lindane"}).json(),
    ]

    assert all(reply.get("mock") is True and reply.get("demo") is True for reply in replies)
