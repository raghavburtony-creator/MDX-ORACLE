"""Checks the typed residue results in data/. These catch typing slips, not wrong values:
only a person comparing each row with the Ministry report can do that."""
import csv
import re
from collections import Counter

import make_seed
from test_data import CHEMICAL_COLUMNS, columns_in_sql, name_key

ROOT = make_seed.ROOT
SOURCES = {"", "farm", "auction", "wholesale", "supermarket", "retailer", "import"}


def tables():
    return make_seed.load_residue()


def header(table):
    with open(make_seed.DATA / f"{table}.csv", encoding="utf-8", newline="") as file:
        return next(csv.reader(file))


def known_names():
    data = make_seed.load()
    names = {r["active_ingredient"] for r in data["substance_status"]}
    names |= {r[column] for r in data["treatments"] for column in CHEMICAL_COLUMNS if r[column]}
    return names


def misspelled(pesticides, known):
    """Names that are a listed or treatment chemical, but written differently."""
    by_key = {}
    for name in known:
        by_key.setdefault(name_key(name), set()).add(name)
    return sorted(p for p in set(pesticides)
                  if name_key(p) in by_key and p not in by_key[name_key(p)])


def month_counts(data):
    """Per month: samples, samples with nothing found, above the limit, not recommended."""
    found, above, not_recommended = set(), set(), set()
    for r in data["residue_detections"]:
        found.add(r["sample_id"])
        if r["above_limit"] == "Y":
            above.add(r["sample_id"])
        if r["not_recommended"] == "Y":
            not_recommended.add(r["sample_id"])
    counts = {}
    for r in data["residue_samples"]:
        month = counts.setdefault(r["report_month"], Counter())
        month["samples"] += 1
        month["clean"] += r["sample_id"] not in found
        month["above"] += r["sample_id"] in above
        month["not_recommended"] += r["sample_id"] in not_recommended
    return {m: (c["samples"], c["clean"], c["above"], c["not_recommended"])
            for m, c in counts.items()}


def expected_in_check_script():
    check = (ROOT / "db" / "check_residue.sql").read_text(encoding="utf-8")
    calls = re.findall(r"^\s*count_month\(DATE '(\d{4}-\d{2})-01', (\d+), (\d+), (\d+), (\d+)\);",
                       check, re.M)
    return {month: tuple(int(n) for n in numbers) for month, *numbers in calls}


def test_month_counts_counts_samples_not_detections():
    def detection(sample, above, not_recommended):
        return {"sample_id": sample, "above_limit": above, "not_recommended": not_recommended}
    data = {
        "residue_samples": [{"sample_id": s, "report_month": "2026-06"} for s in ("1", "2", "3")],
        "residue_detections": [detection("1", "Y", "Y"), detection("1", "Y", "N"),
                               detection("2", "N", "Y")],
    }
    assert month_counts(data) == {"2026-06": (3, 1, 1, 2)}


def test_a_listed_name_written_differently_is_caught():
    known = {"Chlorothalonil", "Lambda-cyhalothrin"}
    typed = ["Chlorothalonil", "chlorothalonil", "Lambda cyhalothrin", "Something else"]
    assert misspelled(typed, known) == ["Lambda cyhalothrin", "chlorothalonil"]


def test_csv_columns_match_the_tables():
    # sample_id is an identity column, which columns_in_sql leaves out; we type it ourselves.
    samples = [c for c in header("residue_samples") if c not in make_seed.NOT_LOADED]
    assert samples == ["sample_id"] + columns_in_sql("residue_samples")
    assert header("residue_detections") == columns_in_sql("residue_detections")


def test_sample_ids_are_the_month_and_a_number_and_are_unique():
    samples = tables()["residue_samples"]
    for r in samples:
        month = r["report_month"].replace("-", "")
        assert re.fullmatch(month + r"\d{3}", r["sample_id"]), r
    ids = [r["sample_id"] for r in samples]
    assert len(ids) == len(set(ids))


def test_samples_have_a_month_a_crop_a_known_source_and_a_report_link():
    for r in tables()["residue_samples"]:
        assert r["report_month"] and r["crop"].strip(), r
        assert r["sample_source"] in SOURCES, r
        assert r["source_url"].startswith("https://agriculture.govmu.org/"), r


def test_each_detection_belongs_to_a_sample_and_is_typed_once():
    data = tables()
    ids = {r["sample_id"] for r in data["residue_samples"]}
    keys = [(r["sample_id"], name_key(r["pesticide"])) for r in data["residue_detections"]]
    assert {sample for sample, _ in keys} <= ids
    assert len(keys) == len(set(keys))


def test_both_flags_are_copied_for_every_detection():
    for r in tables()["residue_detections"]:
        assert r["above_limit"] in ("Y", "N") and r["not_recommended"] in ("Y", "N"), r


def test_pesticides_are_spelled_as_on_the_lists():
    typed = [r["pesticide"] for r in tables()["residue_detections"]]
    assert misspelled(typed, known_names()) == []


def test_check_script_expects_the_typed_counts():
    assert expected_in_check_script() == month_counts(tables())


def test_residue_seed_script_matches_the_csv_files():
    assert (make_seed.RESIDUE_OUTPUT.read_text(encoding="utf-8")
            == make_seed.build_residue_sql(tables()))


# Printed on the first page of each report: samples by where they were collected.
REPORT_SAMPLES = {
    "2025-10": {"farm": 11, "wholesale": 10, "supermarket": 7, "import": 1},
    "2026-05": {"farm": 22, "supermarket": 10, "import": 2},
    "2026-06": {"farm": 25, "auction": 12, "supermarket": 7},
}
# Printed there too: samples above the legal limit, samples with a pesticide not recommended.
REPORT_FLAGS = {"2025-10": (1, 4), "2026-05": (1, 14), "2026-06": (6, 20)}


def test_each_month_has_the_samples_printed_on_its_report():
    typed = {}
    for r in tables()["residue_samples"]:
        typed.setdefault(r["report_month"], Counter())[r["sample_source"]] += 1
    assert typed == REPORT_SAMPLES


def test_each_month_has_the_flag_totals_printed_on_its_report():
    assert {month: counts[2:] for month, counts in month_counts(tables()).items()} == REPORT_FLAGS


def test_facts_read_from_the_reports():
    data = tables()
    samples = {r["sample_id"]: r for r in data["residue_samples"]}
    rows = {(samples[r["sample_id"]]["report_month"], samples[r["sample_id"]]["crop"],
             samples[r["sample_id"]]["locality"], r["pesticide"],
             r["amount_mgkg"], r["mrl_mgkg"], r["above_limit"], r["not_recommended"])
            for r in data["residue_detections"]}
    assert ("2026-06", "Chilli", "Triolet", "Chlorothalonil", "3.175", "0.01", "Y", "N") in rows
    assert ("2026-05", "Chinese white cabbage (Brede Tom Pouce)", "Gros Cailloux", "Cyromazine",
            "0.210", "0.01", "Y", "N") in rows
    assert ("2025-10", "Lemon", "", "Difenoconazole", "0.640", "0.6", "Y", "N") in rows
    # Over its limit by the numbers, but the report does not mark it, so we don't either.
    assert ("2026-06", "Zucchini", "Belle Rive", "Metalaxyl", "0.012", "0.01", "N", "N") in rows


def test_check_script_expects_the_number_of_detections():
    check = (ROOT / "db" / "check_residue.sql").read_text(encoding="utf-8")
    count = len(tables()["residue_detections"])
    assert f"report(found = {count}, 'detections loaded: " in check
