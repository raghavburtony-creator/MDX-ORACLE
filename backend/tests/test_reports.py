"""Farmer report submission and officer review tests (Issue #65)."""
from io import BytesIO
from types import SimpleNamespace

import pytest
from fastapi.testclient import TestClient
from PIL import Image
import oracledb

from backend import auth
from backend.config import RateLimiter

from backend import auth
from backend.config import RateLimiter
from backend.tests.fake_db import oracle_error
from backend.app import app
from backend.storage import LocalPhotoStorage
from backend.routes.reports import INSERT_REPORT, LIST_REPORTS, GET_PHOTO, GET_REPORT, LIST_REVIEWS, REVIEW_REPORT

KEY = "0123456789abcdef0123456789abcdef"


class OutVar:
    def getvalue(self):
        return [42]


class Cursor:
    def __init__(self, pool):
        self.pool = pool
        self.description = []
        self.rows = []

    def __enter__(self):
        return self

    def __exit__(self, *args):
        return False

    def execute(self, sql, binds):
        self.pool.calls.append((sql, dict(binds)))
        self.rows = []
        if sql == INSERT_REPORT:
            if self.pool.fail_insert:
                raise RuntimeError("simulated database failure")
            self.pool.inserted = dict(binds)
        elif sql == LIST_REPORTS:
            self.pool.list_binds = dict(binds)
            if self.pool.insert_error:
                raise self.pool.insert_error
            self.pool.inserted = dict(binds)
        elif sql == LIST_REPORTS:
            self.description = [(name.upper(),) for name in (
                "report_id", "crop_id", "problem_id", "ai_candidate", "ai_confidence",
                "description", "locality", "location_precision", "submitted_at", "status",
                "photo_available")]
            self.rows = [(42, "tomato", "tomato_early_blight", "tomato_early_blight",
                          0.91, "Brown spots", "Vacoas", "LOCALITY", "2026-11-30",
                          "NEW", "Y")]
        elif sql == GET_PHOTO:
            self.description = [("PHOTO_OBJECT_NAME",), ("PHOTO_CONTENT_TYPE",)]
            self.rows = [(self.pool.inserted["photo_object_name"], "image/png")]
        elif sql == REVIEW_REPORT:
            if self.pool.review_error is not None:
            if self.pool.review_error:
                raise self.pool.review_error
            self.pool.reviewed = dict(binds)
        elif sql == GET_REPORT:
            self.description = [(name.upper(),) for name in (
                "report_id", "crop_id", "problem_id", "ai_candidate", "ai_confidence",
                "description", "locality", "location_precision", "submitted_at", "status",
                "photo_available")]
            self.rows = [(42, "tomato", "tomato_early_blight", "tomato_early_blight",
                          0.91, "Brown spots", "Vacoas", "LOCALITY", "2026-11-30",
                          "VERIFIED", "Y")]
        elif sql == LIST_REVIEWS:
            self.description = [(name.upper(),) for name in (
                "reviewer_id", "reviewer_role", "reviewed_at", "previous_status", "decision", "notes")]
            self.rows = [("officer-123", "OFFICER", "2026-11-30", "UNDER_REVIEW", "VERIFIED", "Checked")]
    
    def fetchall(self):
        return self.rows

    def var(self, _type):
        return OutVar()


class Connection:
    def __init__(self, pool):
        self.pool = pool

    def __enter__(self):
        return self

    def __exit__(self, *args):
        return False

    def cursor(self):
        return Cursor(self.pool)

    def commit(self):
        self.pool.commits += 1


class Pool:
    def __init__(self):
        self.calls = []
        self.inserted = None
        self.reviewed = None
        self.commits = 0
        self.fail_insert = False
        self.review_error = None
        self.list_binds = None
        self.insert_error = None
        self.review_error = None

    def acquire(self):
        return Connection(self)


@pytest.fixture
def client(monkeypatch, tmp_path):
    monkeypatch.setenv(auth.SIGNING_KEY, "test-only-signing-key-not-a-real-secret")
    pool = Pool()
    app.state.pool = pool
    app.state.rate_limiter = RateLimiter()
    app.state.report_storage = LocalPhotoStorage(tmp_path)
    yield TestClient(app), pool, tmp_path
    app.state.pool = None
    app.state.rate_limiter = None
    app.state.report_storage = LocalPhotoStorage(tmp_path)
    monkeypatch.setattr(app.state, "rate_limiter", RateLimiter(100), raising=False)
    yield TestClient(app), pool, tmp_path
    app.state.pool = None
    app.state.report_storage = None


def bearer(role="FARMER"):
    return {"Authorization": f"Bearer {auth.make_token(auth.owner_id(KEY), role)}"}


def png():
    image = Image.new("RGB", (8, 8), "green")
    output = BytesIO()
    image.save(output, format="PNG")
    return output.getvalue()


def form_data():
    return {
        "crop": "tomato",
        "problem_id": "tomato_early_blight",
        "description": "Brown spots on lower leaves",
        "farmer_confirmed": "true",
        "ai_candidate": "tomato_early_blight",
        "ai_confidence": "0.91",
        "locality": "Vacoas",
        "location_precision": "LOCALITY",
    }


def post_report(client, headers=None, data=None, photo=None):
    return client.post(
        "/api/farmer-reports",
        headers=bearer() if headers is None else headers,
        data=data or form_data(),
        files={"photo": ("leaf.png", photo or png(), "image/png")},
    )


def test_farmer_submits_confirmed_report_and_photo_is_private(client):
    http, pool, root = client
    response = post_report(http)
    assert response.status_code == 201
    assert response.json() == {
        "report_id": 42, "status": "NEW", "message": "Awaiting verification"
    }
    assert pool.commits == 1
    assert pool.inserted["owner_hash"] == auth.owner_id(KEY)
    assert pool.inserted["photo_content_type"] == "image/png"
    assert pool.inserted["location_precision"] == "LOCALITY"
    assert len(list(root.iterdir())) == 1
    assert "token" not in str(pool.inserted)


def test_farmer_route_requires_a_valid_farmer_token(client):
    http, _, _ = client
    assert post_report(http, headers={}).status_code == 401
    assert post_report(http, headers=bearer("OFFICER")).status_code == 403


def test_invalid_photo_and_unconfirmed_report_are_refused_before_storage(client):
    http, pool, root = client
    assert post_report(http, photo=b"not an image").status_code == 415
    assert post_report(http, data=form_data() | {"farmer_confirmed": "false"}).status_code == 422
    assert pool.inserted is None
    assert list(root.iterdir()) == []


def test_problem_ids_and_locality_precision_are_validated(client):
    http, pool, root = client
    assert post_report(http, data=form_data() | {"problem_id": "tomato_unknown_problem"}).status_code == 422
    assert post_report(http, data=form_data() | {"crop": "tomato", "problem_id": "chilli_mites"}).status_code == 422
    assert post_report(http, data=form_data() | {"crop": "chilli", "problem_id": "chilli_mites"}).status_code == 422
    assert post_report(http, data=form_data() | {"locality": "", "location_precision": "LOCALITY"}).status_code == 422
    assert post_report(http, data=form_data() | {"ai_candidate": "tomato_fake"}).status_code == 422
    assert post_report(http, data=form_data() | {"problem_id": "chilli_mites"}).status_code == 422
    assert post_report(http, data=form_data() | {"locality": "", "location_precision": "LOCALITY"}).status_code == 422
    assert pool.inserted is None
    assert list(root.iterdir()) == []


def test_officer_queue_is_role_protected_and_does_not_expose_owner_hash(client):
    http, _, _ = client
    assert http.get("/api/farmer-reports", headers=bearer()).status_code == 403
    response = http.get("/api/farmer-reports", headers=bearer("OFFICER"))
    assert http.get("/api/officer/farmer-reports", headers=bearer()).status_code == 403
    response = http.get("/api/officer/farmer-reports", headers=bearer("OFFICER"))
    assert response.status_code == 200
    report = response.json()["reports"][0]
    assert report["report_id"] == 42
    assert "owner_hash" not in report
    assert "photo_object_name" not in report
    assert pool.list_binds == {"status": None, "row_limit": 100}
    filtered = http.get("/api/farmer-reports", headers=bearer("OFFICER"), params={"status": "NEW", "limit": 25})
    assert filtered.status_code == 200
    assert pool.list_binds == {"status": "NEW", "row_limit": 25}
    assert http.get("/api/farmer-reports", headers=bearer("OFFICER"), params={"limit": 0}).status_code == 422


def test_officer_can_view_photo_but_farmer_cannot(client):
    http, _, _ = client
    post_report(http)
    assert http.get("/api/farmer-reports/42/photo", headers=bearer()).status_code == 403
    response = http.get("/api/farmer-reports/42/photo", headers=bearer("OFFICER"))
    assert http.get("/api/officer/farmer-reports/42/photo", headers=bearer()).status_code == 403
    response = http.get("/api/officer/farmer-reports/42/photo", headers=bearer("OFFICER"))
    assert response.status_code == 200
    assert response.headers["content-type"] == "image/png"
    assert response.headers["cache-control"] == "private, no-store"
    assert response.content.startswith(b"\x89PNG")


def test_review_is_recorded_through_review_pkg(client):
    http, pool, _ = client
    response = http.post(
        "/api/farmer-reports/42/review",
        "/api/officer/farmer-reports/42/review",
        headers=bearer("OFFICER"),
        data={"decision": "VERIFIED", "notes": "Checked against the submitted evidence"},
    )
    assert response.status_code == 200
    assert pool.reviewed["reviewer_id"] == auth.owner_id(KEY)
    assert pool.reviewed["reviewer_role"] == "OFFICER"
    assert pool.reviewed["decision"] == "VERIFIED"
    assert response.json()["report"]["status"] == "VERIFIED"
    assert response.json()["reviews"][0]["notes"] == "Checked"


def test_farmer_token_cannot_review_a_report(client):
    http, pool, _ = client
    response = http.post(
        "/api/farmer-reports/42/review",
        headers=bearer("FARMER"),
        data={"decision": "VERIFIED"},
    )
    assert response.status_code == 403
    assert pool.reviewed is None


def test_invalid_review_decision_is_rejected_before_database_call(client):
    http, pool, _ = client
    response = http.post(
        "/api/farmer-reports/42/review",
def test_invalid_review_decision_is_rejected_before_database_call(client):
    http, pool, _ = client
    response = http.post(
        "/api/officer/farmer-reports/42/review",
        headers=bearer("OFFICER"),
        data={"decision": "APPROVED"},
    )
    assert response.status_code == 422
    assert pool.reviewed is None

def test_failed_database_insert_removes_the_uploaded_photo(client):
    http, pool, root = client
    pool.fail_insert = True
    response = post_report(http)
    assert response.status_code == 503
    assert list(root.iterdir()) == []


def oracle_error(code):
    detail = SimpleNamespace(code=code, message=f"ORA-{code:05d}: raised by the test")
    return oracledb.DatabaseError(detail)


@pytest.mark.parametrize(("code", "expected_status"), [(20002, 409), (20001, 404), (20003, 422)])
def test_review_oracle_errors_are_mapped_to_http_statuses(client, code, expected_status):
    http, pool, _ = client
    pool.review_error = oracle_error(code)
    response = http.post(
        "/api/farmer-reports/42/review",
        headers=bearer("OFFICER"),
        data={"decision": "RESOLVED"},
    )
    assert response.status_code == expected_status
    assert pool.reviewed is None


def test_photo_larger_than_8_mb_returns_413_before_storage(client):


def test_farmer_cannot_use_officer_review_endpoint(client):
    http, pool, _ = client
    response = http.post(
        "/api/officer/farmer-reports/42/review",
        headers=bearer("FARMER"),
        data={"decision": "VERIFIED"},
    )
    assert response.status_code == 403
    assert pool.reviewed is None


@pytest.mark.parametrize(("code", "expected_status"), [(20002, 409), (20001, 404), (20003, 422)])
def test_review_package_errors_are_mapped_to_client_responses(client, code, expected_status):
    http, pool, _ = client
    pool.review_error = oracle_error(code)
    response = http.post(
        "/api/officer/farmer-reports/42/review",
        headers=bearer("OFFICER"),
        data={"decision": "VERIFIED"},
    )
    assert response.status_code == expected_status


def test_photo_larger_than_eight_mb_is_rejected_before_storage(client):
    http, pool, root = client
    response = post_report(http, photo=b"x" * (8 * 1024 * 1024 + 1))
    assert response.status_code == 413
    assert pool.inserted is None
    assert list(root.iterdir()) == []


def test_database_failure_removes_the_uploaded_photo(client):
    http, pool, root = client
    pool.insert_error = RuntimeError("simulated database failure")
    response = post_report(http)
    assert response.status_code == 503
    assert list(root.iterdir()) == []


def test_officer_queue_supports_status_filter_and_bounded_page_size(client):
    http, pool, _ = client
    response = http.get(
        "/api/officer/farmer-reports",
        params={"status": "NEW", "limit": 25},
        headers=bearer("OFFICER"),
    )
    assert response.status_code == 200
    assert pool.calls[-1][1] == {"limit": 25, "status": "NEW"}



def test_report_photo_reencoding_removes_exif_metadata(client):
    http, _, root = client
    image = Image.new("RGB", (8, 8), "green")
    exif = Image.Exif()
    exif[271] = "private-camera-metadata"
    output = BytesIO()
    image.save(output, format="JPEG", exif=exif)
    response = post_report(http, photo=output.getvalue())
    assert response.status_code == 201
    stored_photo = next(root.iterdir()).read_bytes()
    assert stored_photo.startswith(b"\xff\xd8")
    assert b"private-camera-metadata" not in stored_photo
