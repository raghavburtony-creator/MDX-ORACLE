"""Checks the typed data in data/. These catch typing slips, not wrong values:
only a person comparing each row with the PDF can do that."""
import json
import re

import make_seed

ROOT = make_seed.ROOT
PESTS = {
    "tomato_cutworm", "tomato_leaf_miner", "tomato_aphid", "tomato_whitefly",
    "tomato_thrips", "tomato_mealybug", "tomato_fruit_caterpillar", "tomato_spider_mites",
}
NO_SPRAY = {
    "tomato_healthy", "tomato_mosaic_virus", "tomato_yellow_leaf_curl_virus",
    "tomato_leaf_mold", "tomato_septoria_leaf_spot", "tomato_target_spot",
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
        loaded = [c for c in rows[0] if c not in make_seed.NOT_LOADED]
        assert loaded == columns_in_sql(table), table


def test_every_cell_can_be_written_as_sql():
    make_seed.build_sql(tables())


def test_problem_ids_are_the_agreed_tomato_names():
    labels = json.loads((ROOT / "ml" / "models" / "labels.json").read_text(encoding="utf-8"))
    expected = {name for name in labels if name.startswith("tomato_")}
    expected |= PESTS | {"tomato_target_spot"}
    ids = [r["problem_id"] for r in tables()["problems"]]
    assert sorted(ids) == sorted(expected)


def test_sprayable_problems_have_treatments_and_the_others_have_none():
    data = tables()
    sprayable = {r["problem_id"] for r in data["problems"] if r["sprayable"] == "Y"}
    treated = {r["problem_id"] for r in data["treatments"]}
    assert treated == sprayable
    assert not treated & NO_SPRAY
    assert {r["problem_id"] for r in data["problems"] if r["sprayable"] == "N"} == NO_SPRAY


def test_every_treatment_is_complete():
    for r in tables()["treatments"]:
        for column in ("active_ingredient", "product_type", "dose_value", "dose_unit",
                       "application_method", "reentry_hours", "phi_days", "source_page"):
            assert r[column], (r["problem_id"], r["active_ingredient"], column)
        assert r["dose_unit"] in ("g/L", "mL/L")
        assert r["product_type"] in ("biological", "chemical")
        assert 429 <= int(r["source_page"]) <= 436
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


def test_every_problem_except_healthy_has_a_linked_description():
    data = tables()
    expected = {r["problem_id"] for r in data["problems"]} - {"tomato_healthy"}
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
