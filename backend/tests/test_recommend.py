"""/api/recommend with the database faked (#9): the A14 cases, from the FAREI rows in data/.

The fake works the rows out of data/treatments.csv the way advice_pkg does (fake_db.py), so
the expected amounts below are FAREI's dose per litre times the tank. The live check is #34.
"""

import pytest

from backend import db
from backend.tests.fake_db import TREATMENT_COLUMNS, csv_rows, oracle_error

EARLY_BLIGHT = {"problem_id": "tomato_early_blight", "tank_litres": 16, "days_to_harvest": 3,
                "water_nearby": "no"}
WHITEFLY = {"problem_id": "tomato_whitefly", "tank_litres": 16, "days_to_harvest": 7,
            "water_nearby": "no"}


def by_ingredient(reply):
    return {row["active_ingredient"]: row for row in reply["treatments"]}


def advice_of(problem_id):
    return next(r["non_chem_advice"] for r in csv_rows("problems") if r["problem_id"] == problem_id)


def test_early_blight_16_litres_3_days(live, pool):
    reply = live.post("/api/recommend", json=EARLY_BLIGHT).json()
    assert reply["mock"] is False
    assert reply["advice"] == advice_of("tomato_early_blight")
    rows = by_ingredient(reply)
    assert rows["Azoxystrobin"]["amount_per_tank"] == 16
    assert rows["Azoxystrobin"]["amount_unit"] == "mL"
    assert rows["Azoxystrobin"]["hide_reason"] is None
    assert rows["Enzymes"]["product_name"] == "Fungus Leaf Control"
    assert rows["Enzymes"]["amount_per_tank"] == 8
    assert rows["Oxymatrine"]["product_name"] == "PF Control 83"
    assert rows["Oxymatrine"]["amount_per_tank"] == 20.8  # not rounded
    assert "Alternate" in rows["Enzymes"]["notes"] and "Alternate" in rows["Oxymatrine"]["notes"]
    hidden = rows["Difenoconazole"]
    assert hidden["hide_reason"] == "HARVEST_WAIT"
    assert hidden["amount_per_tank"] is None and hidden["partner_amount_per_tank"] is None
    assert pool.calls[0] == (db.ALLOWED_TREATMENTS, {"problem_id": "tomato_early_blight",
                                                     "days": 3, "water": "no", "litres": 16})
    assert pool.calls[1] == (db.PROBLEM_ADVICE, {"problem_id": "tomato_early_blight"})
    assert pool.acquired == pool.released == 1  # one connection for both queries


def test_whitefly_16_litres_7_days(live, pool):
    rows = by_ingredient(live.post("/api/recommend", json=WHITEFLY).json())
    assert rows["Flonicamid"]["amount_per_tank"] == 3.2
    assert rows["Flonicamid"]["amount_unit"] == "g"
    natrasoap = rows["Potassium salts of fatty acids"]
    assert natrasoap["product_name"] == "Natrasoap"
    assert natrasoap["amount_per_tank"] == 240 and natrasoap["amount_unit"] == "mL"
    assert natrasoap["partner_name"].startswith("Codacide oil")
    assert natrasoap["partner_amount_per_tank"] == 32
    assert natrasoap["partner_amount_unit"] == "mL"
    acetamiprid = rows["Acetamiprid"]
    assert acetamiprid["hide_reason"] == "PHASE_OUT"
    assert acetamiprid["legal_status"] == "PHASE_OUT"
    assert acetamiprid["amount_per_tank"] is None


def test_rows_keep_every_column_and_the_database_order(live, pool):
    reply = live.post("/api/recommend", json=WHITEFLY | {"water_nearby": "yes"}).json()
    # The database's columns in order, then the route's provenance fields (db.with_provenance).
    expected = [*TREATMENT_COLUMNS, "source", "verification", "verification_label"]
    assert all(list(row) == expected for row in reply["treatments"])
    assert [row["sort_order"] for row in reply["treatments"]] == list(
        range(1, len(reply["treatments"]) + 1))


def test_a_virus_has_no_treatment_and_gets_the_advice(live, pool):
    reply = live.post("/api/recommend",
                      json=EARLY_BLIGHT | {"problem_id": "tomato_mosaic_virus"}).json()
    assert reply == {"treatments": [], "advice": advice_of("tomato_mosaic_virus"), "mock": False}


def test_a_problem_without_advice_gives_null(live, pool):
    pool.answers[db.PROBLEM_ADVICE] = (("NON_CHEM_ADVICE",), [(None,)])
    assert live.post("/api/recommend", json=EARLY_BLIGHT).json()["advice"] is None


def test_a_missing_waiting_time_or_dose_stays_null(live, pool):
    # A bait row: FAREI gives no dose per litre, and here no waiting time either.
    bait = dict.fromkeys(TREATMENT_COLUMNS) | {
        "sort_order": 1, "treatment_id": 1, "active_ingredient": "Bait ingredient",
        "product_type": "chemical", "application_method": "BAIT", "restricted_flag": "N",
        "instruction_text": "FAREI's instruction", "source_page": 1}
    pool.answers[db.ALLOWED_TREATMENTS] = (TREATMENT_COLUMNS, [tuple(bait.values())])
    row = live.post("/api/recommend", json=EARLY_BLIGHT).json()["treatments"][0]
    for column in ("phi_days", "reentry_hours", "dose_value", "amount_per_tank",
                   "interval_min_days"):
        assert row[column] is None, column


def test_restricted_rows_are_passed_on_with_their_flag(live, pool):
    row = dict.fromkeys(TREATMENT_COLUMNS) | {"sort_order": 1, "legal_status": "RESTRICTED",
                                              "restricted_flag": "Y"}
    pool.answers[db.ALLOWED_TREATMENTS] = (TREATMENT_COLUMNS, [tuple(row.values())])
    shown = live.post("/api/recommend", json=EARLY_BLIGHT).json()["treatments"][0]
    assert shown["restricted_flag"] == "Y" and shown["hide_reason"] is None


def test_unknown_problem_is_422(live, pool):
    response = live.post("/api/recommend", json=EARLY_BLIGHT | {"problem_id": "foo"})
    assert response.status_code == 422


@pytest.mark.parametrize("code", [20001, 20002, 20003, 20004])
def test_advice_pkg_input_errors_are_422(live, pool, code):
    pool.answers[db.ALLOWED_TREATMENTS] = oracle_error(code)
    assert live.post("/api/recommend", json=EARLY_BLIGHT).status_code == 422
    assert pool.acquired == pool.released


def test_another_database_error_is_a_server_error(live, pool):
    pool.answers[db.ALLOWED_TREATMENTS] = oracle_error(1017)  # e.g. wrong password
    assert live.post("/api/recommend", json=EARLY_BLIGHT).status_code == 500


@pytest.mark.parametrize("change", [{"days_to_harvest": -1}, {"days_to_harvest": 2},
                                    {"water_nearby": "maybe"}, {"tank_litres": 0},
                                    {"tank_litres": 51}, {"tank_litres": 2.5},
                                    {"problem_id": ""}])
def test_bad_answers_are_refused_before_the_database(live, pool, change):
    assert live.post("/api/recommend", json=EARLY_BLIGHT | change).status_code == 422
    assert pool.calls == []


def test_problem_id_only_goes_in_the_binds(live, pool):
    attack = "x', 0, 'no', 1)) --"
    live.post("/api/recommend", json=EARLY_BLIGHT | {"problem_id": attack})
    sql, binds = pool.calls[0]
    assert sql == db.ALLOWED_TREATMENTS and attack not in sql and binds["problem_id"] == attack
