"""The source and verification fields of /api/recommend and /api/check-product (#58, D-32, D-38).

The database is faked from data/*.csv (fake_db.py); the live check is test_live_db.py.
"""

import pytest
from fastapi.testclient import TestClient

from backend import db, mocks
from backend.app import app
from backend.tests.fake_db import PRODUCT_COLUMNS, TREATMENT_COLUMNS, csv_rows

FAREI = "FAREI Guide Agricole 2019"
EARLY_BLIGHT = {"problem_id": "tomato_early_blight", "tank_litres": 16, "days_to_harvest": 3,
                "water_nearby": "no"}
APHID = EARLY_BLIGHT | {"problem_id": "tomato_aphid", "days_to_harvest": 7}
mock_client = TestClient(app)


def titles():
    return {row["source_id"]: row["title"] for row in csv_rows("sources")}


def product(status, verification, source_id):
    """A check_product row as advice_pkg returns it."""
    return ("Name", "ingredient", "Name", status, None, source_id,
            titles().get(source_id), verification)


def checked(live, pool, row):
    pool.answers[db.CHECK_PRODUCT] = (PRODUCT_COLUMNS, [row])
    return live.get("/api/check-product", params={"q": "name"}).json()["matches"][0]


def test_early_blight_carries_its_source_page_and_verification(live, pool):
    treatments = live.post("/api/recommend", json=EARLY_BLIGHT).json()["treatments"]
    assert treatments
    for row in treatments:
        assert row["source"] == {"title": FAREI, "page": row["source_page"]}
        assert (row["verification"], row["verification_label"]) == ("VERIFIED", "Checked")


def test_an_unchecked_treatment_is_labelled_not_yet_checked(live, pool):
    treatments = live.post("/api/recommend", json=APHID).json()["treatments"]
    assert treatments
    for row in treatments:
        assert (row["verification"], row["verification_label"]) == ("UNVERIFIED", "Not yet checked")
        assert row["source"]["title"] == FAREI


@pytest.mark.parametrize("status, verification, source_id, label", [
    ("RECOMMENDED", "VERIFIED", "FAREI_GUIDE_2019", "Checked"),
    ("BANNED", "UNVERIFIED", "MU_BANNED_DCCA", "Not yet checked"),
    ("PHASE_OUT", "UNDER_REVIEW", "MU_PHASEOUT_DCCB", "Not yet checked"),
    # An unknown product is never "Not yet checked" or better: its status is not confirmed.
    ("UNKNOWN", "UNVERIFIED", "FAREI_GUIDE_2019", "Status not confirmed"),
    ("UNKNOWN", "SUPERSEDED", "FAREI_GUIDE_2019", "Status not confirmed"),
    ("UNKNOWN", "UNKNOWN", None, "Status not confirmed"),
])
def test_check_product_labels(live, pool, status, verification, source_id, label):
    match = checked(live, pool, product(status, verification, source_id))
    assert (match["status"], match["verification"]) == (status, verification)
    assert match["verification_label"] == label
    assert match["source"] == ({"title": titles()[source_id], "page": None} if source_id else None)


@pytest.mark.parametrize("verification", [
    "UNVERIFIED", "UNDER_REVIEW", "UNKNOWN", "SUPERSEDED", None, "", "APPROVED", "verified",
])
def test_recommended_without_a_verified_row_is_sent_as_unknown(live, pool, verification):
    # D-32 and D-38: unchecked never means recommended, whatever the database says.
    match = checked(live, pool, product("RECOMMENDED", verification, "FAREI_GUIDE_2019"))
    assert (match["status"], match["verification_label"]) == ("UNKNOWN", "Status not confirmed")
    assert match["source"] == {"title": FAREI, "page": None}  # the source is still shown


@pytest.mark.parametrize("status", ["BANNED", "PHASE_OUT", "RESTRICTED"])
@pytest.mark.parametrize("verification", ["UNVERIFIED", "UNDER_REVIEW", "UNKNOWN", None])
def test_a_legal_status_is_never_downgraded(live, pool, status, verification):
    match = checked(live, pool, product(status, verification, "MU_BANNED_DCCA"))
    assert match["status"] == status


@pytest.mark.parametrize("odd", [None, "", "APPROVED", "verified"])
def test_a_missing_or_unexpected_status_is_unknown(live, pool, odd):
    match = checked(live, pool, product("BANNED", odd, "MU_BANNED_DCCA"))
    assert (match["verification"], match["verification_label"]) == ("UNKNOWN",
                                                                    "Status not confirmed")


def test_a_database_without_the_new_columns_still_answers_unknown(live, pool):
    # cropdb before 07_provenance.sql and the new advice_pkg: the old columns only.
    old = TREATMENT_COLUMNS[:-3]
    values = dict.fromkeys(old) | {"sort_order": 1, "active_ingredient": "X", "source_page": 435}
    pool.answers[db.ALLOWED_TREATMENTS] = (old, [tuple(values.values())])
    row = live.post("/api/recommend", json=EARLY_BLIGHT).json()["treatments"][0]
    assert row == values | {"source": None, "verification": "UNKNOWN",
                            "verification_label": "Status not confirmed"}
    pool.answers[db.CHECK_PRODUCT] = (PRODUCT_COLUMNS[:-3],
                                      [("Lindane", "ingredient", "Lindane", "BANNED", "List")])
    match = live.get("/api/check-product", params={"q": "lindane"}).json()["matches"][0]
    assert (match["status"], match["source"], match["verification"]) == ("BANNED", None, "UNKNOWN")
    # The old package called any chemical in a treatment RECOMMENDED: not passed on.
    pool.answers[db.CHECK_PRODUCT] = (PRODUCT_COLUMNS[:-3],
                                      [("Dipel", "product name", "X", "RECOMMENDED", None)])
    match = live.get("/api/check-product", params={"q": "dipel"}).json()["matches"][0]
    assert (match["status"], match["verification"]) == ("UNKNOWN", "UNKNOWN")


def test_mock_replies_carry_the_same_fields_copied_from_the_data():
    typed = {r["active_ingredient"]: r for r in csv_rows("treatments")
             if r["problem_id"] == mocks.CASE[0]}
    treatments = mock_client.post("/api/recommend", json=EARLY_BLIGHT).json()["treatments"]
    for row in treatments:
        source = typed[row["active_ingredient"]]
        assert row["source_id"] == source["source_id"]
        assert row["verification"] == source["verification_status"] == "VERIFIED"
        assert row["source"] == {"title": titles()[source["source_id"]], "page": row["source_page"]}
        assert row["verification_label"] == "Checked"
    listed = next(r for r in csv_rows("substance_status") if r["active_ingredient"] == "Lindane")
    match = mock_client.get("/api/check-product", params={"q": "lindane"}).json()["matches"][0]
    assert match["source_id"] == listed["source_id"]
    assert match["verification"] == listed["verification_status"]
    assert match["source"] == {"title": titles()[listed["source_id"]], "page": None}
    unknown = mock_client.get("/api/check-product", params={"q": "zzz"}).json()["matches"][0]
    assert (unknown["status"], unknown["source"], unknown["verification"],
            unknown["verification_label"]) == ("UNKNOWN", None, "UNKNOWN", "Status not confirmed")


def test_no_reply_names_the_checker_or_says_approved(live, pool):
    replies = [live.post("/api/recommend", json=EARLY_BLIGHT).text,
               mock_client.get("/api/check-product", params={"q": "lindane"}).text]
    for text in replies:
        assert "verified_by" not in text and "Dhruv" not in text
    for label in db.VERIFICATION_LABELS.values():
        assert "approved" not in label.lower() and "allowed" not in label.lower()
