"""/api/symptoms, /api/check-product and the connection module, with the database faked (#8).

The live check against cropdb is #34 (backend/tests/test_live_db.py).
"""

import logging
import socket

import pytest
from fastapi.testclient import TestClient

from backend import db
from backend.app import app
from backend.tests.fake_db import (PRODUCT_COLUMNS, SYMPTOM_COLUMNS, csv_rows, driver_error,
                                   oracle_error, source_title)

WHITEFLY_TEXT = "small white flies come out in a cloud when I shake my tomato plants"


def legal_row(ingredient):
    row = next(r for r in csv_rows("substance_status") if r["active_ingredient"] == ingredient)
    return (row["active_ingredient"], "ingredient", row["active_ingredient"], row["status"],
            row["list_name"], row["source_id"], source_title(row["source_id"]),
            row["verification_status"])


def answered(row):
    """The row as the route returns it: the database columns plus the provenance fields."""
    return db.with_provenance(dict(zip(PRODUCT_COLUMNS, row)))


def symptom_row(rank, problem_id, distance):
    """A match_symptoms row from data/: the problem and its first stored description."""
    problem = next(r for r in csv_rows("problems") if r["problem_id"] == problem_id)
    sentence = next(r["description_en"] for r in csv_rows("symptoms")
                    if r["problem_id"] == problem_id)
    return (rank, problem_id, problem["name_en"], problem["kind"], sentence, distance)


# --- check-product -------------------------------------------------------------------------

def test_check_product_lindane_is_banned(live, pool):
    pool.answers[db.CHECK_PRODUCT] = (PRODUCT_COLUMNS, [legal_row("Lindane")])
    reply = live.get("/api/check-product", params={"q": "lindane"}).json()
    assert reply["mock"] is False
    assert reply["matches"] == [answered(legal_row("Lindane"))]
    assert reply["matches"][0]["status"] == "BANNED"


def test_check_product_paraquat_is_restricted(live, pool):
    pool.answers[db.CHECK_PRODUCT] = (PRODUCT_COLUMNS, [legal_row("Paraquat Dichloride")])
    matches = live.get("/api/check-product", params={"q": "paraquat"}).json()["matches"]
    assert matches == [answered(legal_row("Paraquat Dichloride"))]
    assert matches[0]["status"] == "RESTRICTED"


@pytest.mark.parametrize("typed", ["zzz"])
def test_check_product_unknown_name_gives_one_unknown_row(live, pool, typed):
    row = (typed, None, None, "UNKNOWN", None, None, None, "UNKNOWN")
    pool.answers[db.CHECK_PRODUCT] = (PRODUCT_COLUMNS, [row])
    matches = live.get("/api/check-product", params={"q": typed}).json()["matches"]
    assert matches == [{"matched_name": typed, "match_type": None, "active_ingredient": None,
                        "status": "UNKNOWN", "list_name": None, "source_id": None,
                        "source_title": None, "verification_status": "UNKNOWN", "source": None,
                        "verification": "UNKNOWN", "verification_label": "Status not confirmed"}]


def test_check_product_keeps_every_row_in_the_database_order(live, pool):
    rows = [legal_row("Lindane"), legal_row("Acetamiprid"),
            ("Azoxystrobin", "ingredient", "Azoxystrobin", "RECOMMENDED", None,
             "FAREI_GUIDE_2019", source_title("FAREI_GUIDE_2019"), "VERIFIED")]
    pool.answers[db.CHECK_PRODUCT] = (PRODUCT_COLUMNS, rows)
    matches = live.get("/api/check-product", params={"q": "x y z"}).json()["matches"]
    assert [m["status"] for m in matches] == ["BANNED", "PHASE_OUT", "RECOMMENDED"]


def test_check_product_short_text_gives_no_rows(live, pool):
    reply = live.get("/api/check-product", params={"q": "ab"}).json()
    assert reply == {"matches": [], "mock": False}


def test_check_product_still_validates_before_the_database(live, pool):
    assert live.get("/api/check-product").status_code == 422
    assert live.get("/api/check-product", params={"q": "x" * 201}).status_code == 422
    assert pool.calls == []


# --- symptoms ------------------------------------------------------------------------------

def test_symptoms_whitefly_first_and_rows_become_json(live, pool):
    rows = [symptom_row(1, "tomato_whitefly", 0.31), symptom_row(2, "tomato_aphid", 0.42),
            symptom_row(3, "tomato_early_blight", 0.6)]
    pool.answers[db.MATCH_SYMPTOMS] = (SYMPTOM_COLUMNS, rows)
    reply = live.post("/api/symptoms", json={"crop": "tomato", "text": WHITEFLY_TEXT}).json()
    assert reply["mock"] is False and "fallback" not in reply
    assert reply["matches"][0]["problem_id"] == "tomato_whitefly"
    assert reply["matches"] == [dict(zip(SYMPTOM_COLUMNS, row)) for row in rows]
    assert pool.calls == [(db.MATCH_SYMPTOMS, {"crop_id": "tomato", "typed": WHITEFLY_TEXT})]


def test_symptoms_no_rows_is_an_empty_list(live, pool):
    reply = live.post("/api/symptoms", json={"crop": "tomato", "text": "?!"}).json()
    assert reply == {"matches": [], "mock": False}


def test_symptoms_search_not_set_up_falls_back_to_the_tap_list(live, pool):
    pool.answers[db.MATCH_SYMPTOMS] = oracle_error(20007)
    response = live.post("/api/symptoms", json={"crop": "tomato", "text": WHITEFLY_TEXT})
    assert response.status_code == 200
    assert response.json() == {"matches": [], "fallback": "tap_list", "mock": False}


def test_symptoms_crop_not_loaded_falls_back_to_the_tap_list(live, pool):
    # Q-19: chilli and cabbage are valid answers, but only tomato is loaded in cropdb yet.
    pool.answers[db.MATCH_SYMPTOMS] = oracle_error(20006)
    response = live.post("/api/symptoms", json={"crop": "chilli", "text": "white flies"})
    assert response.status_code == 200
    assert response.json() == {"matches": [], "fallback": "tap_list", "mock": False}


def test_another_database_error_is_a_server_error_and_frees_the_connection(live, pool):
    pool.answers[db.MATCH_SYMPTOMS] = oracle_error(942)  # a SQL error, not an outage
    response = live.post("/api/symptoms", json={"crop": "tomato", "text": WHITEFLY_TEXT})
    assert response.status_code == 500
    assert pool.acquired == pool.released == 1


# --- database not reachable (#42) ----------------------------------------------------------

DOWN = {"detail": "Database not reachable. Please try again."}
SYMPTOMS = ("post", "/api/symptoms", {"json": {"crop": "tomato", "text": WHITEFLY_TEXT}})
RECOMMEND = ("post", "/api/recommend", {"json": {
    "problem_id": "tomato_early_blight", "tank_litres": 16, "days_to_harvest": 3,
    "water_nearby": "no"}})
CHECK = ("get", "/api/check-product", {"params": {"q": "lindane"}})


@pytest.mark.parametrize("route", [SYMPTOMS, RECOMMEND, CHECK])
@pytest.mark.parametrize("error", [driver_error("DPY-4005"), driver_error("DPY-6005"),
                                   driver_error("DPY-6000"), driver_error("DPY-4011"),
                                   oracle_error(12541), oracle_error(3113)])
def test_unreachable_database_gives_503_on_every_route(live, pool, route, error):
    method, url, kwargs = route
    pool.acquire_error = error  # the pool cannot give a connection
    response = getattr(live, method)(url, **kwargs)
    assert response.status_code == 503
    assert response.json() == DOWN  # nothing from the error: no DSN, user or traceback


def test_a_connection_lost_during_a_query_is_also_503(live, pool):
    pool.answers[db.MATCH_SYMPTOMS] = driver_error("DPY-4011")
    response = live.post(SYMPTOMS[1], **SYMPTOMS[2])
    assert response.status_code == 503 and response.json() == DOWN
    assert pool.acquired == pool.released == 1


def test_sql_errors_are_not_turned_into_503(live, pool):
    pool.answers[db.ALLOWED_TREATMENTS] = oracle_error(20001)
    response = live.post(RECOMMEND[1], **RECOMMEND[2])
    assert response.status_code == 422 and response.json() == {"detail": "Unknown problem."}
    pool.answers[db.MATCH_SYMPTOMS] = oracle_error(20007)
    response = live.post(SYMPTOMS[1], **SYMPTOMS[2])
    assert response.status_code == 200 and response.json()["fallback"] == "tap_list"


def test_is_unreachable_only_for_connection_failures():
    for error in (driver_error("DPY-4005"), driver_error("DPY-6001"), oracle_error(12203)):
        assert db.is_unreachable(error)
    for code in (*range(20001, 20008), 942):
        assert not db.is_unreachable(oracle_error(code))
    assert not db.is_unreachable(driver_error("DPY-2001"))


# --- failed host name lookup and the outage log (#55) --------------------------------------

# Stands in for the DSN, host, user and password a driver message could hold.
SECRET = "secret-user/secret-password@secret-host.invalid:1522/secret_service"


def secret_driver_error(full_code):
    error = driver_error(full_code)
    error.args[0].message = f"{full_code}: cannot connect to {SECRET}"
    return error


def secret_oracle_error(code):
    error = oracle_error(code)
    error.args[0].message = f"ORA-{code:05d}: cannot connect to {SECRET}"
    return error


def warnings_in(caplog):
    return [record for record in caplog.records if record.levelno >= logging.WARNING]


@pytest.mark.parametrize("route", [SYMPTOMS, RECOMMEND, CHECK])
@pytest.mark.parametrize("error, code", [
    (socket.gaierror(socket.EAI_NONAME, f"getaddrinfo failed for {SECRET}"),
     "name lookup failed"),
    (secret_driver_error("DPY-6005"), "DPY-6005"),
    (secret_driver_error("DPY-4005"), "DPY-4005"),
    (secret_oracle_error(12514), "ORA-12514"),
    (secret_oracle_error(3113), "ORA-03113"),
])
def test_an_outage_is_503_and_logs_one_warning_with_the_code_only(live, pool, caplog, route,
                                                                  error, code):
    method, url, kwargs = route
    pool.acquire_error = error
    response = getattr(live, method)(url, **kwargs)
    assert response.status_code == 503
    assert response.json() == DOWN  # never mock data, nothing from the error
    [record] = warnings_in(caplog)
    assert record.levelno == logging.WARNING
    assert record.getMessage() == f"Database not reachable ({code})"
    assert record.exc_info is None and record.stack_info is None
    assert "secret" not in caplog.text and "secret" not in response.text


@pytest.mark.parametrize("route", [SYMPTOMS, RECOMMEND, CHECK])
def test_a_sql_error_is_500_and_logs_no_warning(live, pool, caplog, route):
    pool.acquire_error = oracle_error(942)
    method, url, kwargs = route
    assert getattr(live, method)(url, **kwargs).status_code == 500
    assert warnings_in(caplog) == []


def test_expected_database_errors_log_no_warning(live, pool, caplog):
    pool.answers[db.ALLOWED_TREATMENTS] = oracle_error(20001)
    assert live.post(RECOMMEND[1], **RECOMMEND[2]).status_code == 422
    pool.answers[db.MATCH_SYMPTOMS] = oracle_error(20006)
    assert live.post(SYMPTOMS[1], **SYMPTOMS[2]).json()["fallback"] == "tap_list"
    assert warnings_in(caplog) == []


def test_outage_code_is_none_for_other_errors():
    for error in (oracle_error(942), oracle_error(20001), driver_error("DPY-2001")):
        assert db.outage_code(error) is None


# --- bind variables ------------------------------------------------------------------------

ATTACK = "x')) UNION SELECT password FROM dba_users --"


def test_typed_text_only_goes_in_the_binds(live, pool):
    live.post("/api/symptoms", json={"crop": "tomato", "text": ATTACK})
    live.get("/api/check-product", params={"q": ATTACK})
    assert [sql for sql, _ in pool.calls] == [db.MATCH_SYMPTOMS, db.CHECK_PRODUCT]
    for sql, binds in pool.calls:
        assert ATTACK not in sql and ATTACK in binds.values()
    assert pool.acquired == pool.released == 2


def test_queries_are_the_call_contract():
    assert db.MATCH_SYMPTOMS == ("SELECT * FROM TABLE(advice_pkg.match_symptoms(:crop_id, "
                                 ":typed)) ORDER BY match_rank")
    assert db.CHECK_PRODUCT == "SELECT * FROM TABLE(advice_pkg.check_product(:typed))"
    assert db.ALLOWED_TREATMENTS == ("SELECT * FROM TABLE(advice_pkg.allowed_treatments("
                                     ":problem_id, :days, :water, :litres)) ORDER BY sort_order")
    for sql in (db.MATCH_SYMPTOMS, db.CHECK_PRODUCT, db.ALLOWED_TREATMENTS, db.PROBLEM_ADVICE):
        assert "{" not in sql and "%" not in sql


# --- settings, .env and the pool's life ----------------------------------------------------

def test_no_settings_means_mock_mode():
    assert db.settings({}) is None
    assert db.settings({"DB_USER": " ", "OTHER": "x"}) is None


def test_half_the_settings_refuses_to_start():
    with pytest.raises(RuntimeError, match="DB_PASSWORD, DB_DSN"):
        db.settings({"DB_USER": "cropapp"})


def test_all_settings_are_returned():
    values = {"DB_USER": "u", "DB_PASSWORD": "p", "DB_DSN": "d"}
    assert db.settings(values) == values


def test_env_file_fills_only_missing_values(tmp_path):
    env_file = tmp_path / "example.env"
    env_file.write_text("# a comment\nDB_USER=cropapp\nexport DB_DSN='(description=x)'\n"
                        "DB_PASSWORD=\"from file\"\nnot a setting\n", encoding="utf-8")
    environ = {"DB_PASSWORD": "already set"}
    db.load_env_file(env_file, environ)
    assert environ == {"DB_USER": "cropapp", "DB_DSN": "(description=x)",
                       "DB_PASSWORD": "already set"}
    db.load_env_file(tmp_path / "missing.env", environ)  # no file: nothing happens


def test_env_file_saved_with_a_bom_still_gives_the_first_setting(tmp_path):
    env_file = tmp_path / "notepad.env"
    env_file.write_text("DB_USER=cropapp\n", encoding="utf-8-sig")
    environ = {}
    db.load_env_file(env_file, environ)
    assert environ == {"DB_USER": "cropapp"}


def test_error_code_reads_the_ora_number():
    assert db.error_code(oracle_error(20007)) == 20007
    assert db.error_code(RuntimeError()) is None


@pytest.fixture
def startup(monkeypatch):
    """Run the real lifespan without reading .env and without a real database."""
    made = []
    monkeypatch.setattr(db, "load_env_file", lambda: None)
    monkeypatch.setattr(db, "create_pool", lambda config: made.append(config) or FakeStartPool())
    for name in db.SETTINGS:
        monkeypatch.delenv(name, raising=False)
    yield made
    app.state.pool = None


class FakeStartPool:
    closed = False

    def close(self, force=False):
        self.closed = True


def test_lifespan_makes_one_pool_and_closes_it(startup, monkeypatch):
    for name in db.SETTINGS:
        monkeypatch.setenv(name, "value")
    with TestClient(app):
        made_pool = app.state.pool
        assert isinstance(made_pool, FakeStartPool)
    assert startup == [dict.fromkeys(db.SETTINGS, "value")]
    assert made_pool.closed and app.state.pool is None


def test_lifespan_without_settings_keeps_the_mocks(startup, monkeypatch):
    monkeypatch.setenv("APP_ENV", "development")
    with TestClient(app) as client:
        assert app.state.pool is None
        reply = client.get("/api/check-product", params={"q": "lindane"}).json()
        assert reply["mock"] is True
    assert startup == []
