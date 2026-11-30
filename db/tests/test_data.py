"""Checks the typed data in data/. These catch typing slips, not wrong values:
only a person comparing each row with the PDF can do that."""
import json
import re
import shutil
import unicodedata
from difflib import SequenceMatcher

import pytest

import make_seed

ROOT = make_seed.ROOT
PESTS = {
    "tomato_cutworm", "tomato_leaf_miner", "tomato_aphid", "tomato_whitefly",
    "tomato_thrips", "tomato_mealybug", "tomato_fruit_caterpillar", "tomato_spider_mites",
    "chilli_fire_ant", "chilli_leaf_miner", "chilli_mites", "chilli_thrips", "chilli_aphid",
    "cabbage_cutworm", "cabbage_stem_miner", "cabbage_leaf_miner",
    "cabbage_leaf_caterpillar", "cabbage_slugs_snails",
}
CHEMICAL_COLUMNS = ("active_ingredient", "active_ingredient_2", "partner_active_ingredient")
# (typed name, listed name): why they are really two different chemicals.
REVIEWED_EXCEPTIONS = {
    ("Matrine", "Atrazine"): "Matrine is a biological mite product (FAREI p.431); "
                             "atrazine is a weedkiller (general knowledge, not from FAREI).",
}


def tables():
    return make_seed.load()


def columns_in_sql(table):
    sql = re.sub(r"--[^\n]*", "", (ROOT / "db" / "01_tables.sql").read_text(encoding="utf-8"))
    body = re.search(rf"CREATE TABLE {table} \((.*?)\n\);", sql, re.S).group(1)
    lines = re.findall(r"^  (\w+)\s+((?:NUMBER|VARCHAR2|CHAR|DATE)[^\n]*(?:\n {3,}[^\n]*)?)", body, re.M)
    return [name for name, rest in lines if "IDENTITY" not in rest]


def row(problem, ingredient):
    found = [r for r in tables()["treatments"]
             if r["problem_id"] == problem and r["active_ingredient"] == ingredient]
    assert len(found) == 1, (problem, ingredient, len(found))
    return found[0]


def test_csv_columns_match_the_tables():
    for table, rows in tables().items():
        loaded = [c for c in rows[0] if c not in make_seed.NOT_LOADED.get(table, set())]
        assert loaded == columns_in_sql(table), table


def test_every_cell_can_be_written_as_sql():
    make_seed.build_sql(tables())


def test_problem_ids_match_photo_labels_and_a6_1_crop_pests():
    labels = set(json.loads((ROOT / "ml" / "models" / "labels.json").read_text(encoding="utf-8")))
    expected = labels | PESTS | {"tomato_target_spot"}
    ids = {r["problem_id"] for r in tables()["problems"]}
    assert ids == expected


def test_sprayable_problems_have_treatments_and_non_sprayable_problems_do_not():
    data = tables()
    sprayable = {r["problem_id"] for r in data["problems"] if r["sprayable"] == "Y"}
    not_sprayable = {r["problem_id"] for r in data["problems"] if r["sprayable"] == "N"}
    treated = {r["problem_id"] for r in data["treatments"]}
    assert treated == sprayable
    assert not treated & not_sprayable


def test_every_treatment_is_complete_for_its_crop():
    data = tables()
    crop_for_problem = {r["problem_id"]: r["crop_id"] for r in data["problems"]}
    page_ranges = {"tomato": (429, 436), "chilli": (367, 372), "cabbage": (168, 172)}
    for r in data["treatments"]:
        for column in ("active_ingredient", "product_type", "application_method", "source_page"):
            assert r[column], (r["problem_id"], r["active_ingredient"], column)
        assert r["product_type"] in ("biological", "chemical")
        if r["application_method"] == "BAIT":
            assert r["instruction_text"], r["problem_id"]
            assert not r["dose_value"] and not r["dose_unit"]
            assert not r["reentry_hours"] and not r["phi_days"]
        else:
            for column in ("dose_value", "dose_unit", "reentry_hours", "phi_days"):
                assert r[column], (r["problem_id"], r["active_ingredient"], column)
            assert r["dose_unit"] in ("g/L", "mL/L")
        low, high = page_ranges[crop_for_problem[r["problem_id"]]]
        assert low <= int(r["source_page"]) <= high, r
        assert bool(r["partner_name"]) == bool(r["partner_dose_value"]) == bool(r["partner_dose_unit"])


def test_no_treatment_is_typed_twice():
    keys = [(r["problem_id"], r["product_name"], r["active_ingredient"], r["formulation"])
            for r in tables()["treatments"]]
    assert len(keys) == len(set(keys))


def test_primary_keys_are_unique():
    data = tables()
    for table, key in (("trade_names", ("trade_name", "active_ingredient")),
                       ("substance_status", ("active_ingredient", "status"))):
        keys = [tuple(r[c].casefold() for c in key) for r in data[table]]
        assert len(keys) == len(set(keys)), table


def test_every_chemical_is_spelled_as_in_the_trade_name_table():
    data = tables()
    known = {r["active_ingredient"] for r in data["trade_names"]}
    for r in data["treatments"]:
        if r["product_type"] == "chemical":
            assert r["active_ingredient"] in known, r["active_ingredient"]
            assert not r["active_ingredient_2"] or r["active_ingredient_2"] in known


def name_key(name):
    """The same comparison as advice_pkg.norm_name: lower case, no accents, a-z and 0-9 only."""
    plain = unicodedata.normalize("NFKD", name.lower()).encode("ascii", "ignore").decode()
    return re.sub(r"[^a-z0-9]+", "", plain)


def looks_like(name, listed):
    """True if the two names would not match but are close, or one holds the listed one."""
    key, other = name_key(name), name_key(listed)
    if key == other:
        return False
    # Under 4 characters, a listed short form such as "DDT" would sit inside too many names.
    return (len(other) >= 4 and other in key) or SequenceMatcher(None, key, other).ratio() >= 0.8


def near_misses(data):
    """Treatment chemicals that look like a listed name but would not match it."""
    listed = {r["active_ingredient"] for r in data["substance_status"]}
    typed = {r[column] for r in data["treatments"] for column in CHEMICAL_COLUMNS if r[column]}
    return sorted(
        (name, other) for name in typed for other in listed
        if looks_like(name, other) and (name, other) not in REVIEWED_EXCEPTIONS
    )


def test_no_chemical_is_a_near_miss_of_a_listed_name():
    assert near_misses(tables()) == []


def test_name_key_ignores_accents():
    assert name_key("Lufénuron") == "lufenuron"


@pytest.mark.parametrize("column, right, wrong, listed, problem_rows", [
    ("active_ingredient", "Acetamiprid", "Acetamiprd", "Acetamiprid", 3),
    ("partner_active_ingredient", "Canola oil", "Acetamiprd", "Acetamiprid", 4),
    ("active_ingredient", "Acetamiprid", "Zinab", "Zineb", 3),  # one letter in a short name
    ("active_ingredient", "Acetamiprid", "Chlorpyrifos ethyl", "Chlorpyrifos", 3),  # contains it
])
def test_a_close_or_longer_name_is_a_near_miss(tmp_path, column, right, wrong, listed,
                                               problem_rows):
    # A copy of the CSV files with one chemical typed wrongly in one column.
    for table in make_seed.TABLES:
        shutil.copy(make_seed.DATA / f"{table}.csv", tmp_path)
    data = make_seed.load(tmp_path)
    changed = [r for r in data["treatments"] if r[column] == right]
    assert len(changed) == problem_rows
    for r in changed:
        r[column] = wrong
    assert near_misses(data) == [(wrong, listed)]


def test_early_blight_facts_from_page_436():
    azoxystrobin = row("tomato_early_blight", "Azoxystrobin")
    assert (azoxystrobin["dose_value"], azoxystrobin["dose_unit"], azoxystrobin["phi_days"]) == ("1.0", "mL/L", "3")
    assert row("tomato_early_blight", "Difenoconazole")["phi_days"] == "7"


def test_late_blight_has_only_the_rows_for_a_disease_already_there():
    rows = [r for r in tables()["treatments"] if r["problem_id"] == "tomato_late_blight"]
    assert sorted(r["active_ingredient"] for r in rows) == ["Cymoxanil", "Fluopicolide"]
    assert {r["interval_min_days"] for r in rows} == {"5"}


def test_phased_out_products_stay_in_the_treatments_so_the_app_can_hide_them():
    assert row("tomato_whitefly", "Acetamiprid")["phi_days"] == "7"
    assert row("tomato_fruit_caterpillar", "Lufenuron")["phi_days"] == "7"


def test_legal_lists():
    status = tables()["substance_status"]
    banned = {r["active_ingredient"] for r in status if r["status"] == "BANNED"}
    phased = {r["active_ingredient"] for r in status if r["status"] == "PHASE_OUT"}
    others = {r["active_ingredient"] for r in status if "Other spelling of " in r["list_name"]}
    # 73 printed entries: two entries name two chemicals each, and Toxaphene is listed twice.
    assert len(banned - others) == 74
    # 28 printed entries, three of them repeats.
    assert len(phased - others) == 25
    # Spellings printed on the official lists, so the product check finds them too.
    assert banned & others == {"D.D.T", "PCP", "Toxafene", "Campheclor", "Kadetrine",
                               "Metoxychlor", "Monocroptophos"}
    assert phased & others == {"Imadachloprid", "Friponil", "Thiodicard"}
    # Each one points at a name that is on the same list.
    listed = {(r["active_ingredient"], r["status"]) for r in status}
    for row in status:
        if row["active_ingredient"] in others:
            assert (row["list_name"].split("Other spelling of ")[1], row["status"]) in listed, row
    assert {"Lindane", "DDT", "Methyl parathion", "Zineb"} <= banned
    assert {"Acetamiprid", "Lufenuron", "Imidacloprid", "Fipronil"} <= phased


def test_mcaf_paraquat_is_restricted_with_source_and_date():
    data = tables()
    restricted = [r for r in data["substance_status"] if r["status"] == "RESTRICTED"]
    assert [(r["active_ingredient"], r["source_id"], r["list_date"])
            for r in restricted] == [
        ("Paraquat Dichloride", "MCAF_RESTRICTED_PRODUCTS", "2024-05-21")
    ]
    sources = {r["source_id"]: r for r in data["sources"]}
    assert sources["MCAF_RESTRICTED_PRODUCTS"]["source_document"] == (
        "https://mcafcoop.com/product/paraquat-276-sl/"
    )


def test_every_non_healthy_problem_has_a_linked_description():
    data = tables()
    expected = {r["problem_id"] for r in data["problems"] if r["kind"] != "healthy"}
    assert {r["problem_id"] for r in data["symptoms"]} == expected
    for r in data["symptoms"]:
        assert r["source_url"].startswith("https://"), r["problem_id"]
        assert 20 <= len(r["description_en"]) <= 1000, r["problem_id"]


def test_descriptions_say_what_is_seen_never_what_to_apply():
    data = tables()
    names = {r["trade_name"] for r in data["trade_names"]}
    names |= {r["active_ingredient"] for r in data["treatments"]}
    banned = [re.escape(n) for n in names] + [r"spray\w*", "dose", "mL", "g/L", r"fungicide\w*", r"insecticide\w*"]
    pattern = re.compile(r"(?<![A-Za-z])(" + "|".join(banned) + r")(?![A-Za-z])", re.I)
    for r in data["symptoms"]:
        assert not pattern.search(r["description_en"]), r["description_en"]


def test_check_script_expects_the_real_row_counts():
    check = (ROOT / "db" / "check_seed.sql").read_text(encoding="utf-8")
    for table, rows in tables().items():
        assert f"'{table}', {len(rows)})" in check, table


def test_seed_script_matches_the_csv_files():
    assert make_seed.OUTPUT.read_text(encoding="utf-8") == make_seed.build_sql(tables())
