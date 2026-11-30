"""Static checks of the SQL for #58: what advice_pkg returns, and that the Oracle check scripts
expect what the typed data and D-38 give. The SQL itself only runs in Oracle (db/README.md).
"""
import re
import unicodedata

import make_seed
from test_data import name_key

ROOT = make_seed.ROOT
ADDED = ["source_id", "source_title", "verification_status"]


def sql(name):
    return (ROOT / "db" / name).read_text(encoding="utf-8")


def record_fields(record):
    body = re.search(rf"TYPE {record} IS RECORD \((.*?)\n  \);", sql("02_advice_pkg.sql"), re.S)
    return re.findall(r"^    (\w+)\s", body.group(1), re.M)


def search_words(value):
    """Normalize product-check text while preserving whole-word boundaries."""
    plain = unicodedata.normalize("NFKD", value.lower()).encode("ascii", "ignore").decode()
    return " ".join(re.sub(r"[^a-z0-9]+", " ", plain).split())


def expected_status(typed):
    """The status D-38 gives a typed name, worked out from data/*.csv."""
    data = make_seed.load()
    wanted = name_key(typed)
    query_words = search_words(typed)
    ingredients = {r["active_ingredient"] for r in data["trade_names"]
                   if name_key(r["trade_name"]).startswith(wanted)}
    ingredients |= {r["active_ingredient"] for r in data["treatments"]
                    if name_key(r["product_name"]) == wanted}
    keys = {name_key(i) for i in ingredients} or {wanted}
    listed = {
        r["status"] for r in data["substance_status"]
        if (name_key(r["active_ingredient"]) in keys
            or f" {query_words} " in f" {search_words(r['active_ingredient'])} ")
    }
    for status in ("BANNED", "PHASE_OUT", "RESTRICTED"):
        if status in listed:
            return status
    checked = any(name_key(r[column]) in keys
                  for r in data["treatments"] if r["verification_status"] == "VERIFIED"
                  for column in ("active_ingredient", "active_ingredient_2"))
    return "RECOMMENDED" if checked else "UNKNOWN"


def test_both_results_end_with_the_source_and_verification():
    # Added at the end, so the columns the backend already reads keep their order.
    for record in ("treatment_row", "product_row"):
        assert record_fields(record)[-3:] == ADDED, record


def test_the_rule_helper_matches_the_decision():
    assert expected_status("Azoxystrobin") == "RECOMMENDED"  # a checked early blight row
    assert expected_status("Dipel") == "UNKNOWN"             # only in unchecked rows
    assert expected_status("Acetamiprid") == "PHASE_OUT"     # checked, but the list wins


def test_check_advice_expects_the_statuses_the_data_gives():
    # Checks after the savepoint add their own test rows, so only the earlier ones are data.
    script = sql("check_advice.sql").split("SAVEPOINT test_rows")[0]
    calls = re.findall(r"^\s*expect_product\('([^']*)', (?:'([^']*)'|NULL), '(\w+)', (\d)\);",
                       script, re.M)
    assert len(calls) == 11
    for typed, ingredient, status, _rows in calls:
        assert status == expected_status(ingredient or typed), typed


def test_check_provenance_expects_what_the_data_gives():
    script = sql("check_provenance.sql")
    calls = re.findall(r"^\s*expect_product\('([^']*)', '(\w+)', '(\w+)', (?:'(\w+)'|NULL)\);",
                       script.split("SAVEPOINT test_rows")[0], re.M)
    assert len(calls) == 6
    sources = {r["source_id"] for r in make_seed.load()["sources"]}
    for typed, status, verification, source in calls:
        assert status == expected_status(typed), typed
        assert (source in sources) if source else verification == "UNKNOWN", typed
    verified = sum(r["verification_status"] == "VERIFIED" for r in make_seed.load()["treatments"])
    assert f"report(found = {verified} AND checked = {verified}, " in script
    assert f"report(found = {len(sources)}, 'sources loaded" in script
