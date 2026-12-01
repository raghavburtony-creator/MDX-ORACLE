"""My Reports: safe retry, own-reports list, detail timeline, reply (Issue #78)."""
import logging
from datetime import datetime, timedelta, timezone
from io import BytesIO

import pytest
from fastapi.testclient import TestClient
from PIL import Image

from backend import auth
from backend.app import app
from backend.config import RateLimiter
from backend.routes import reports
from backend.storage import LocalPhotoStorage
from backend.tests.fake_db import oracle_error

KEY_A = "0123456789abcdef0123456789abcdef"
KEY_B = "fedcba9876543210fedcba9876543210"
START = datetime(2026, 11, 30, 8, 0, tzinfo=timezone.utc)


class OutVar:
    def __init__(self):
        self.value = None

    def getvalue(self):
        return [self.value]


class MemoryPool:
    """Just enough of the reports tables to run the #78 SQL: rows live in lists."""

    def __init__(self):
        self.reports, self.reviews, self.replies = [], [], []
        self.calls, self.commits = [], 0
        self.fail_reply = None

    def acquire(self):
        return self

    def __enter__(self):
        return self

    def __exit__(self, *args):
        return False

    def cursor(self):
        return Cursor(self)

    def commit(self):
        self.commits += 1

    def add_report(self, owner, status="NEW", key=None, description="Brown spots"):
        row = {"report_id": 100 + len(self.reports), "owner_hash": owner, "crop_id": "tomato",
               "problem_id": "tomato_early_blight", "description": description,
               "locality": None, "location_precision": "UNKNOWN",
               "submitted_at": START + timedelta(minutes=len(self.reports)),
               "status": status, "client_submission_id": key}
        self.reports.append(row)
        return row

    def add_review(self, report, decision, note=None, hours=1):
        self.reviews.append({"report_id": report["report_id"], "reviewer_id": "officer-secret",
                             "reviewed_at": START + timedelta(hours=hours),
                             "decision": decision, "notes": note})
        report["status"] = decision


class Cursor:
    def __init__(self, pool):
        self.pool, self.description, self.rows, self.rowcount = pool, [], [], 0
        self.out = []

    def __enter__(self):
        return self

    def __exit__(self, *args):
        return False

    def var(self, _type):
        self.out.append(OutVar())
        return self.out[-1]

    def fetchall(self):
        return self.rows

    def _answer(self, rows, columns):
        self.description = [(name.upper(),) for name in columns]
        self.rows = [tuple(row[name] for name in columns) for row in rows]

    def execute(self, sql, binds):
        pool = self.pool
        pool.calls.append((sql, dict(binds)))
        owner, rid = binds.get("owner_hash"), binds.get("report_id")
        if sql == reports.PROBLEM_EXISTS:
            self._answer(
                [{"problem_id": binds["problem_id"]}]
                if binds["crop_id"] == "tomato"
                and binds["problem_id"] == "tomato_early_blight"
                else [],
                ("problem_id",),
            )
        elif sql == reports.INSERT_REPORT:
            key = binds["client_submission_id"]
            if key and any(r["owner_hash"] == owner and r["client_submission_id"] == key
                           for r in pool.reports):
                raise oracle_error(1)
            row = pool.add_report(owner, key=key, description=binds["description"])
            binds["new_id"].value, binds["new_year"].value = row["report_id"], 2026
        elif sql == reports.FIND_BY_KEY:
            found = [r | {"ref_year": 2026} for r in pool.reports if r["owner_hash"] == owner
                     and r["client_submission_id"] == binds["client_submission_id"]]
            self._answer(found, ("report_id", "ref_year", "status"))
        elif sql == reports.MY_REPORTS:
            mine = [r | {"ref_year": 2026, "last_update": r["submitted_at"],
                         "description": r["description"][:80]}
                    for r in pool.reports if r["owner_hash"] == owner]
            mine.sort(key=lambda r: r["submitted_at"], reverse=True)
            self._answer(mine, ("report_id", "ref_year", "crop_id", "submitted_at",
                                "description", "status", "last_update"))
        elif sql == reports.MY_REPORT:
            found = [r | {"ref_year": 2026} for r in pool.reports
                     if r["report_id"] == rid and r["owner_hash"] == owner]
            self._answer(found, ("report_id", "ref_year", "crop_id", "problem_id", "description",
                                 "locality", "location_precision", "submitted_at", "status"))
        elif sql == reports.MY_REVIEWS:
            self._answer([r for r in pool.reviews if r["report_id"] == rid],
                         ("reviewed_at", "decision", "notes"))
        elif sql == reports.MY_REPLIES:
            self._answer([r for r in pool.replies if r["report_id"] == rid],
                         ("created_at", "body"))
        elif sql == reports.INSERT_REPLY:
            if pool.fail_reply:
                raise pool.fail_reply
            asked = [v["reviewed_at"] for v in pool.reviews
                     if v["report_id"] == rid and v["decision"] == "NEEDS_INFO"]
            last_ask = max(asked) if asked else None
            # One answer per officer request (the NOT EXISTS of INSERT_REPLY).
            answered = any(p["report_id"] == rid and last_ask is not None and p["created_at"] > last_ask
                           for p in pool.replies)
            ok = [r for r in pool.reports if r["report_id"] == rid and r["owner_hash"] == owner
                  and r["status"] == "NEEDS_INFO" and not answered]
            for _ in ok:
                pool.replies.append({"report_id": rid, "body": binds["body"],
                                     "created_at": START + timedelta(hours=9 + len(pool.replies))})
            self.rowcount = len(ok)
        else:
            raise AssertionError(f"unexpected SQL: {sql}")


@pytest.fixture
def env(monkeypatch, tmp_path):
    monkeypatch.setenv(auth.SIGNING_KEY, "test-only-signing-key-not-a-real-secret")
    pool = MemoryPool()
    app.state.pool = pool
    app.state.report_storage = LocalPhotoStorage(tmp_path)
    monkeypatch.setattr(app.state, "rate_limiter", RateLimiter(100), raising=False)
    yield TestClient(app, raise_server_exceptions=False), pool, tmp_path
    app.state.pool = None
    app.state.report_storage = None


def bearer(key=KEY_A, role="FARMER"):
    return {"Authorization": f"Bearer {auth.make_token(auth.owner_id(key), role)}"}


def png():
    output = BytesIO()
    Image.new("RGB", (8, 8), "green").save(output, format="PNG")
    return output.getvalue()


def send(http, key=KEY_A, idempotency=None):
    headers = bearer(key) | ({"Idempotency-Key": idempotency} if idempotency else {})
    return http.post("/api/farmer-reports", headers=headers, files={"photo": ("l.png", png(), "image/png")},
                     data={"crop": "tomato", "problem_id": "tomato_early_blight",
                           "description": "Brown spots on lower leaves", "farmer_confirmed": "true"})


def ref_of(report):
    return reports.make_ref(2026, report["report_id"])


# --- Part 1: safe retry ---------------------------------------------------------------

def test_same_key_twice_gives_one_row_and_the_same_ref(env):
    http, pool, root = env
    first = send(http, idempotency="phone-submission-0001")
    second = send(http, idempotency="phone-submission-0001")
    assert (first.status_code, second.status_code) == (201, 200)
    assert first.json()["ref"] == second.json()["ref"] == "R-2026-000100"
    assert first.json()["report_id"] == second.json()["report_id"]
    assert len(pool.reports) == 1
    assert len(list(root.iterdir())) == 1  # the retry never stored a second photo


def test_a_retry_that_loses_the_race_returns_the_first_report_and_drops_its_photo(env, monkeypatch):
    http, pool, root = env
    pool.add_report(auth.owner_id(KEY_A), key="phone-submission-0002")
    # The first lookup misses (the other send is not committed yet); the insert then hits ORA-00001.
    real = reports._find_by_key
    seen = []
    monkeypatch.setattr(reports, "_find_by_key",
                        lambda *a: None if not seen.append(1) and len(seen) == 1 else real(*a))
    response = send(http, idempotency="phone-submission-0002")
    assert response.status_code == 200
    assert response.json()["ref"] == "R-2026-000100"
    assert len(pool.reports) == 1
    assert list(root.iterdir()) == []


def test_no_key_keeps_the_old_behaviour_and_a_bad_key_is_refused(env):
    http, pool, _ = env
    assert send(http).status_code == 201 and send(http).status_code == 201
    assert len(pool.reports) == 2
    assert send(http, idempotency="short").status_code == 422
    assert send(http, idempotency="has spaces and !! characters ok").status_code == 422
    assert len(pool.reports) == 2


def test_the_same_key_from_another_farmer_is_another_report(env):
    http, pool, _ = env
    assert send(http, KEY_A, "phone-submission-0003").status_code == 201
    assert send(http, KEY_B, "phone-submission-0003").status_code == 201
    assert len(pool.reports) == 2


# --- Part 2: mine and detail ----------------------------------------------------------

def test_mine_lists_only_the_callers_reports(env):
    http, pool, _ = env
    pool.add_report(auth.owner_id(KEY_A), description="A first")
    pool.add_report(auth.owner_id(KEY_B), description="B only")
    pool.add_report(auth.owner_id(KEY_A), description="A second")
    body = http.get("/api/farmer-reports/mine", headers=bearer(KEY_A)).json()
    assert body["mock"] is False
    assert [r["description"] for r in body["reports"]] == ["A second", "A first"]
    assert {"ref", "crop", "created_at", "description", "status", "last_update"} <= set(body["reports"][0])
    assert "B only" not in str(body)


def test_detail_lists_three_status_changes_in_order_with_dates(env):
    http, pool, _ = env
    report = pool.add_report(auth.owner_id(KEY_A))
    pool.add_review(report, "UNDER_REVIEW", None, hours=1)
    pool.add_review(report, "NEEDS_INFO", "Send the underside of the leaf.", hours=2)
    pool.add_review(report, "VERIFIED", "Early blight confirmed.", hours=3)
    body = http.get(f"/api/farmer-reports/{ref_of(report)}", headers=bearer()).json()
    assert [e["status"] for e in body["timeline"]] == ["NEW", "UNDER_REVIEW", "NEEDS_INFO", "VERIFIED"]
    assert all(e["at"] for e in body["timeline"])
    assert body["status"] == "VERIFIED"
    assert body["officer_reply"]["note"] == "Early blight confirmed."
    assert body["open_request"] is None  # no longer waiting for the farmer


def test_times_are_sent_as_utc_even_when_the_driver_returns_naive_values(env, monkeypatch):
    # python-oracledb gives naive datetimes; SYS_EXTRACT_UTC makes them UTC and the route tags them.
    monkeypatch.setitem(globals(), "START", datetime(2026, 11, 30, 8, 0))
    http, pool, _ = env
    report = pool.add_report(auth.owner_id(KEY_A))
    pool.add_review(report, "UNDER_REVIEW", None, hours=1)
    listed = http.get("/api/farmer-reports/mine", headers=bearer()).json()["reports"][0]
    detail = http.get(f"/api/farmer-reports/{ref_of(report)}", headers=bearer()).json()
    stamps = [listed["created_at"], listed["last_update"], detail["created_at"],
              *[e["at"] for e in detail["timeline"]]]
    assert stamps and all(t.endswith("Z") or t.endswith("+00:00") for t in stamps), stamps


def test_open_request_shows_only_while_needs_info(env):
    http, pool, _ = env
    report = pool.add_report(auth.owner_id(KEY_A))
    pool.add_review(report, "NEEDS_INFO", "Send the underside of the leaf.")
    body = http.get(f"/api/farmer-reports/{ref_of(report)}", headers=bearer()).json()
    assert body["open_request"]["note"] == "Send the underside of the leaf."


def test_another_farmers_report_and_odd_references_are_404(env):
    http, pool, _ = env
    report = pool.add_report(auth.owner_id(KEY_A))
    assert http.get(f"/api/farmer-reports/{ref_of(report)}", headers=bearer(KEY_B)).status_code == 404
    assert http.get("/api/farmer-reports/R-2026-999999", headers=bearer()).status_code == 404
    assert http.get("/api/farmer-reports/R-2025-000100", headers=bearer()).status_code == 404  # wrong year
    assert http.get("/api/farmer-reports/100", headers=bearer()).status_code == 404


def test_farmer_routes_need_a_valid_farmer_token(env):
    http, pool, _ = env
    report = pool.add_report(auth.owner_id(KEY_A))
    ref = ref_of(report)
    for url in ("/api/farmer-reports/mine", f"/api/farmer-reports/{ref}"):
        assert http.get(url).status_code == 401
        assert http.get(url, headers={"Authorization": bearer()["Authorization"] + "x"}).status_code == 401
        assert http.get(url, headers=bearer(role="OFFICER")).status_code == 403
    assert http.post(f"/api/farmer-reports/{ref}/reply", json={"body": "hi"}).status_code == 401


def test_replies_never_show_reviewer_ids_the_owner_hash_or_object_names(env):
    http, pool, _ = env
    report = pool.add_report(auth.owner_id(KEY_A))
    pool.add_review(report, "NEEDS_INFO", "More details please.")
    for url in ("/api/farmer-reports/mine", f"/api/farmer-reports/{ref_of(report)}"):
        text = http.get(url, headers=bearer()).text
        assert "officer-secret" not in text and auth.owner_id(KEY_A) not in text
        assert "photo_object_name" not in text and "ai_candidate" not in text


# --- Part 3: reply --------------------------------------------------------------------

def test_reply_while_under_review_is_409_and_writes_nothing(env):
    http, pool, _ = env
    report = pool.add_report(auth.owner_id(KEY_A), status="UNDER_REVIEW")
    reply = http.post(f"/api/farmer-reports/{ref_of(report)}/reply", headers=bearer(), json={"body": "Here it is"})
    assert reply.status_code == 409
    assert pool.replies == []


def test_reply_while_needs_info_is_201_and_shows_in_the_timeline(env):
    http, pool, _ = env
    report = pool.add_report(auth.owner_id(KEY_A))
    pool.add_review(report, "NEEDS_INFO", "Send the underside of the leaf.")
    reply = http.post(f"/api/farmer-reports/{ref_of(report)}/reply", headers=bearer(),
                      json={"body": "  Photo of the underside sent.  "})
    assert reply.status_code == 201
    timeline = reply.json()["timeline"]
    assert [e["kind"] for e in timeline] == ["submitted", "review", "reply"]
    assert timeline[-1]["body"] == "Photo of the underside sent."
    assert reply.json()["status"] == "NEEDS_INFO"  # only review_pkg changes a status
    assert pool.commits == 1


def test_open_request_closes_once_the_farmer_has_answered(env):
    http, pool, _ = env
    report = pool.add_report(auth.owner_id(KEY_A))
    pool.add_review(report, "NEEDS_INFO", "First question.", hours=1)
    url = f"/api/farmer-reports/{ref_of(report)}"
    reply = http.post(url + "/reply", headers=bearer(), json={"body": "First answer"})
    assert reply.status_code == 201 and reply.json()["open_request"] is None
    assert http.get(url, headers=bearer()).json()["open_request"] is None
    # review_pkg goes through UNDER_REVIEW before the officer can ask again.
    pool.add_review(report, "UNDER_REVIEW", None, hours=19)
    pool.add_review(report, "NEEDS_INFO", "Second question.", hours=20)
    assert http.get(url, headers=bearer()).json()["open_request"]["note"] == "Second question."


def test_a_second_reply_waits_until_the_officer_asks_again(env):
    http, pool, _ = env
    report = pool.add_report(auth.owner_id(KEY_A))
    pool.add_review(report, "NEEDS_INFO", "First question.", hours=1)
    url = f"/api/farmer-reports/{ref_of(report)}/reply"
    assert http.post(url, headers=bearer(), json={"body": "First answer"}).status_code == 201
    again = http.post(url, headers=bearer(), json={"body": "Flood"})
    assert again.status_code == 409 and len(pool.replies) == 1
    pool.add_review(report, "NEEDS_INFO", "One more question.", hours=20)  # the officer asks again
    assert http.post(url, headers=bearer(), json={"body": "Second answer"}).status_code == 201
    assert len(pool.replies) == 2


def test_reply_to_another_farmers_report_is_404(env):
    http, pool, _ = env
    report = pool.add_report(auth.owner_id(KEY_A), status="NEEDS_INFO")
    reply = http.post(f"/api/farmer-reports/{ref_of(report)}/reply", headers=bearer(KEY_B), json={"body": "hi"})
    assert reply.status_code == 404
    assert pool.replies == []


@pytest.mark.parametrize("body", ["", "   ", "x" * 1001])
def test_empty_or_too_long_reply_is_422(env, body):
    http, pool, _ = env
    report = pool.add_report(auth.owner_id(KEY_A), status="NEEDS_INFO")
    assert http.post(f"/api/farmer-reports/{ref_of(report)}/reply", headers=bearer(), json={"body": body}).status_code == 422
    assert pool.replies == []


def test_a_failed_reply_is_503_and_the_log_has_no_farmer_text(env, caplog):
    http, pool, _ = env
    report = pool.add_report(auth.owner_id(KEY_A), status="NEEDS_INFO")
    pool.fail_reply = oracle_error(942)
    with caplog.at_level(logging.INFO):
        reply = http.post(f"/api/farmer-reports/{ref_of(report)}/reply", headers=bearer(),
                          json={"body": "my private answer"})
    assert reply.status_code == 503
    assert "my private answer" not in caplog.text and KEY_A not in caplog.text


def test_the_logs_never_hold_the_key_or_the_description(env, caplog):
    http, pool, _ = env
    with caplog.at_level(logging.DEBUG):
        send(http, idempotency="phone-submission-0004")
        http.get("/api/farmer-reports/mine", headers=bearer())
    assert KEY_A not in caplog.text and "Brown spots" not in caplog.text


# --- Mock mode ------------------------------------------------------------------------

def test_without_a_database_the_routes_answer_with_a_flagged_sample(monkeypatch):
    monkeypatch.setenv(auth.SIGNING_KEY, "test-only-signing-key-not-a-real-secret")
    monkeypatch.setattr(app.state, "rate_limiter", RateLimiter(100), raising=False)
    app.state.pool = None
    http = TestClient(app)
    mine = http.get("/api/farmer-reports/mine", headers=bearer()).json()
    assert mine["mock"] is True and mine["demo"] is True  # D-33: fixture replies say both
    assert mine["reports"][0]["ref"] == reports.MOCK_REF
    detail = http.get(f"/api/farmer-reports/{reports.MOCK_REF}", headers=bearer()).json()
    assert detail["mock"] is True and detail["status"] == "NEEDS_INFO"
    reply = http.post(f"/api/farmer-reports/{reports.MOCK_REF}/reply", headers=bearer(), json={"body": "hi"})
    assert reply.status_code == 201 and reply.json()["mock"] is True and reply.json()["demo"] is True
    assert detail["demo"] is True
    assert http.get("/api/farmer-reports/R-2026-000002", headers=bearer()).status_code == 404


def test_the_reply_route_is_rate_limited_across_references(env):
    http, pool, _ = env
    app.state.rate_limiter.set_limit(2)  # the fixture's own limiter, so no second patch
    codes = [http.post(f"/api/farmer-reports/R-2026-00010{n}/reply", headers=bearer(),
                       json={"body": "hi"}).status_code for n in range(4)]
    assert codes[:2] == [404, 404] and codes[2:] == [429, 429]  # 404: no such report; still counted
    limited = http.post("/api/farmer-reports/R-2026-000109/reply", headers=bearer(), json={"body": "hi"})
    assert limited.json()["detail"] == "Too many requests. Please try again in a minute."  # neutral text
