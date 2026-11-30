"""Where each typed record comes from, and which rows a person has checked (#58, D-32).

These check the typed data and scripts. They cannot say whether a value is right.
"""
import re

import pytest

import make_seed
from test_data import columns_in_sql

ROOT = make_seed.ROOT
STATUSES = {"VERIFIED", "UNDER_REVIEW", "SUPERSEDED", "UNVERIFIED", "UNKNOWN"}
RECORD_TABLES = ("problems", "treatments", "substance_status", "residue_samples")
# Dhruv compared every column of these rows with the FAREI PDF (data/README.md "Checked so far").
CHECKED_PROBLEMS = ("tomato_early_blight", "tomato_whitefly")
CHECKER, CHECKED_ON = "Dhruv", "2026-11-30"
PROVENANCE = ["source_id", "verification_status", "verified_by", "verified_at"]
# The columns #58 adds to each table, in table order.
ADDED = {
    "problems": PROVENANCE,
    "treatments": PROVENANCE,
    "substance_status": PROVENANCE,
    "residue_samples": ["source_url", *PROVENANCE, "data_source", "demo_flag"],
    "scans": ["data_source"],
}


def everything():
    return {**make_seed.load(), **make_seed.load_residue()}


def source_ids():
    return {r["source_id"] for r in make_seed.load()["sources"]}


@pytest.mark.parametrize("table", RECORD_TABLES)
def test_every_row_names_a_known_source(table):
    known = source_ids()
    for row in everything()[table]:
        assert row["source_id"] in known, (table, row)


@pytest.mark.parametrize("table", ("sources", *RECORD_TABLES))
def test_every_row_has_a_status_and_only_verified_rows_name_a_checker(table):
    for row in everything()[table]:
        assert row["verification_status"] in STATUSES, (table, row)
        checked = row["verification_status"] == "VERIFIED"
        assert bool(row["verified_by"]) == checked, (table, row)
        assert bool(row["verified_at"]) == checked, (table, row)


def test_only_the_rows_a_person_checked_are_verified():
    data = everything()
    verified = [r for r in data["treatments"] if r["verification_status"] == "VERIFIED"]
    checked = [r for r in data["treatments"] if r["problem_id"] in CHECKED_PROBLEMS]
    assert verified == checked
    assert len(verified) == 15
    assert {(r["verified_by"], r["verified_at"]) for r in verified} == {(CHECKER, CHECKED_ON)}
    for table in ("sources", "problems", "substance_status", "residue_samples"):
        assert not [r for r in data[table] if r["verification_status"] == "VERIFIED"], table


def test_each_record_points_at_the_right_document():
    data = everything()
    sources = {r["source_id"]: r for r in data["sources"]}
    assert len(sources) == len(data["sources"]) == 7
    assert sources["FAREI_GUIDE_2019"]["title"] == "FAREI Guide Agricole 2019"
    for table in ("problems", "treatments"):
        assert {r["source_id"] for r in data[table]} == {"FAREI_GUIDE_2019"}
    lists = {"BANNED": "MU_BANNED_DCCA", "PHASE_OUT": "MU_PHASEOUT_DCCB",
             "RESTRICTED": "MCAF_RESTRICTED_PRODUCTS"}
    for row in data["substance_status"]:
        assert row["source_id"] == lists[row["status"]], row
    for row in data["residue_samples"]:
        assert row["source_id"] == "PRO_RESIDUE_" + row["report_month"].replace("-", "_")
        assert row["source_url"] == sources[row["source_id"]]["source_document"]
    for row in data["sources"]:
        assert row["source_document"].startswith("https://"), row["source_id"]


def test_residue_results_are_marked_as_official_not_demo():
    for row in make_seed.load_residue()["residue_samples"]:
        assert (row["data_source"], row["demo_flag"]) == ("OFFICIAL_REPORT", "N"), row


def test_the_third_ingredient_of_neemicide_is_noted():
    # Only the whitefly row was compared with the page; the other Neemicide rows are unchecked.
    notes = {r["problem_id"]: r["notes"] for r in make_seed.load()["treatments"]
             if r["product_name"] == "Neemicide"}
    assert notes.pop("tomato_whitefly") == "FAREI also lists triterpene among its ingredients (p.430)."
    assert set(notes.values()) == {""}


@pytest.mark.parametrize("table", ADDED)
def test_new_columns_come_last_so_old_and_new_databases_match(table):
    added = ADDED[table]
    assert columns_in_sql(table)[-len(added):] == added


@pytest.mark.parametrize("table", ADDED)
def test_the_upgrade_script_adds_the_same_columns(table):
    sql = (ROOT / "db" / "07_provenance.sql").read_text(encoding="utf-8")
    block = re.search(rf"add_columns\('{table.upper()}', '\w+', q'\[(.*?)\]'\);", sql, re.S)
    assert block, table
    names = re.findall(r"^\s*(\w+)\s+(?:VARCHAR2|CHAR|DATE|NUMBER)", block.group(1), re.M)
    assert names == ADDED[table]
