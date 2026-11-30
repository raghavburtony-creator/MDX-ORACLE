import pytest

import make_seed

SMALL = {
    "sources": [{"source_id": "S1", "title": "A guide", "publication_date": ""}],
    "crops":[{"crop_id": "tomato", "name_en": "Tomato", "farei_page": "425"}],
    "problems": [{"problem_id": "p1", "crop_id": "tomato", "name_en": "Farmer's pest"}],
    "treatments": [{"problem_id": "p1", "active_ingredient": "X", "dose_value": "0.25"}],
    "trade_names": [{"trade_name": "Brand", "active_ingredient": "X"}],
    "substance_status": [{"active_ingredient": "X", "status": "BANNED", "list_date": ""}],
    "symptoms": [{"problem_id": "p1", "description_en": "Holes in leaves.",
                  "source_url": "https://example.org/page"}],
}


def test_text_is_quoted_and_apostrophes_are_doubled():
    assert make_seed.literal("name_en", "Farmer's pest") == "'Farmer''s pest'"


def test_empty_cell_is_null_not_zero():
    assert make_seed.literal("phi_days", "") == "NULL"


def test_number_is_not_quoted():
    assert make_seed.literal("dose_value", "0.25") == "0.25"


@pytest.mark.parametrize("bad", ["1-1.5", "0,25", "7 days", "nan"])
def test_text_in_a_number_column_is_refused(bad):
    with pytest.raises(ValueError):
        make_seed.literal("dose_value", bad)


def test_script_is_one_block_that_commits_only_at_the_end():
    sql = make_seed.build_sql(SMALL)
    body = [line for line in sql.splitlines() if not line.startswith("--")]
    assert body[0] == "SET DEFINE OFF"
    assert body[1] == "BEGIN"
    assert body[-3:] == ["  COMMIT;", "END;", "/"]
    assert sql.count("COMMIT") == 1
    assert "" not in body


def test_crops_and_problems_are_updated_never_deleted():
    sql = make_seed.build_sql(SMALL)
    assert "MERGE INTO crops" in sql
    assert "MERGE INTO problems" in sql
    for table in ("crops", "problems", "scans"):
        assert f"DELETE FROM {table}" not in sql


def test_each_supplied_crop_has_its_own_child_delete_and_insert():
    sql = make_seed.build_sql(MULTI)
    for crop_id in ("tomato", "chilli"):
        for table in ("treatments", "symptoms"):
            delete = ("DELETE FROM " + table + " WHERE problem_id IN "
                      "(SELECT problem_id FROM problems WHERE crop_id = '" + crop_id + "');")
            assert delete in sql
    assert sql.index("DELETE FROM treatments WHERE") < sql.index("INSERT INTO treatments")
    assert "VALUES ('p1', 'X', 0.25);" in sql
    assert "VALUES ('p2', 'Y', 0.5);" in sql
    assert "DELETE FROM treatments;" not in sql


def test_child_rows_for_an_unseeded_crop_are_refused():
    subset = {**SMALL, "crops": [SMALL["crops"][0]],
              "problems": SMALL["problems"] + [
                  {"problem_id": "p2", "crop_id": "chilli", "name_en": "Chilli pest"}
              ]}
    with pytest.raises(ValueError, match="unseeded crop"):
        make_seed.build_sql(subset)


def test_child_rows_with_unknown_problem_ids_are_refused():
    subset = {**SMALL, "treatments": SMALL["treatments"] + [
        {"problem_id": "missing", "active_ingredient": "X", "dose_value": "0.5"}
    ]}
    with pytest.raises(ValueError, match="unknown problem_id"):
        make_seed.build_sql(subset)


def test_shared_lists_are_replaced_completely():
    sql = make_seed.build_sql(SMALL)
    for table in ("trade_names", "substance_status"):
        assert sql.index(f"DELETE FROM {table};") < sql.index(f"INSERT INTO {table}")


def test_insert_names_its_columns():
    sql = make_seed.build_sql(SMALL)
    assert ("INSERT INTO treatments (problem_id, active_ingredient, dose_value) "
            "VALUES ('p1', 'X', 0.25);") in sql


def test_sources_are_updated_never_deleted_and_come_first():
    sql = make_seed.build_sql(SMALL)
    assert "DELETE FROM sources" not in sql
    assert sql.index("MERGE INTO sources") < sql.index("MERGE INTO crops")


@pytest.mark.parametrize("column", ["publication_date", "effective_from", "effective_to",
                                    "superseded_date", "verified_at", "list_date"])
def test_a_date_column_becomes_a_date_and_stays_empty_when_unknown(column):
    assert make_seed.literal(column, "2026-11-30") == "DATE '2026-11-30'"
    assert make_seed.literal(column, "") == "NULL"


@pytest.mark.parametrize("bad", ["30/11/2026", "2026-11", "2026-02-30", "20261130", "yesterday"])
def test_a_date_that_does_not_exist_or_is_not_year_month_day_is_refused(bad):
    with pytest.raises(ValueError):
        make_seed.literal("verified_at", bad)


def test_symptom_source_links_stay_in_the_csv_because_that_table_has_no_column_for_them():
    sql = make_seed.build_sql(SMALL)
    assert "source_url" not in sql
    assert "example.org" not in sql
    assert ("INSERT INTO symptoms (problem_id, description_en) "
            "VALUES ('p1', 'Holes in leaves.');") in sql


def test_symptoms_are_replaced_per_crop_not_added_again():
    sql = make_seed.build_sql(MULTI)
    tomato_delete = ("DELETE FROM symptoms WHERE problem_id IN "
                     "(SELECT problem_id FROM problems WHERE crop_id = 'tomato');")
    chilli_delete = ("DELETE FROM symptoms WHERE problem_id IN "
                     "(SELECT problem_id FROM problems WHERE crop_id = 'chilli');")
    assert tomato_delete in sql and chilli_delete in sql
    assert sql.index(tomato_delete) < sql.index("INSERT INTO symptoms")


RESIDUE = {
    "residue_samples": [
        {"sample_id": "202606001", "report_month": "2026-06", "sample_source": "farm",
         "crop": "Chilli", "locality": "", "source_url": "https://example.org/report.pdf"},
    ],
    "residue_detections": [
        {"sample_id": "202606001", "pesticide": "X", "amount_mgkg": "0.5", "mrl_mgkg": "",
         "above_limit": "N", "not_recommended": "Y"},
    ],
}


def residue_with(table, column, value):
    rows = {name: [dict(r) for r in table_rows] for name, table_rows in RESIDUE.items()}
    rows[table][0][column] = value
    return rows


def test_report_month_becomes_the_first_day_of_that_month():
    assert make_seed.literal("report_month", "2026-06") == "DATE '2026-06-01'"


@pytest.mark.parametrize("bad", ["June 2026", "2026-13", "2026-00", "2026-6", "2026-06-01"])
def test_a_report_month_that_is_not_year_and_month_is_refused(bad):
    with pytest.raises(ValueError):
        make_seed.literal("report_month", bad)


@pytest.mark.parametrize("table, column", [
    ("residue_samples", "sample_id"), ("residue_samples", "report_month"),
    ("residue_samples", "crop"), ("residue_detections", "sample_id"),
    ("residue_detections", "pesticide"),
])
def test_a_compulsory_residue_cell_left_empty_is_refused(table, column):
    with pytest.raises(ValueError, match=column):
        make_seed.build_residue_sql(residue_with(table, column, ""))


def test_residue_numbers_are_checked():
    with pytest.raises(ValueError):
        make_seed.build_residue_sql(residue_with("residue_detections", "amount_mgkg", "<0.01"))


def test_residue_tables_are_replaced_children_first_and_committed_once():
    sql = make_seed.build_residue_sql(RESIDUE)
    order = [sql.index(statement) for statement in (
        "DELETE FROM residue_detections;", "DELETE FROM residue_samples;",
        "INSERT INTO residue_samples", "INSERT INTO residue_detections")]
    assert order == sorted(order)
    body = [line for line in sql.splitlines() if not line.startswith("--")]
    assert body[0:2] == ["SET DEFINE OFF", "BEGIN"]
    assert body[-3:] == ["  COMMIT;", "END;", "/"]
    assert sql.count("COMMIT") == 1


def test_residue_script_touches_only_the_residue_tables():
    sql = make_seed.build_residue_sql(RESIDUE)
    for table in ("treatments", "symptoms", "problems", "crops", "substance_status", "scans"):
        assert table not in sql


def test_an_empty_legal_limit_stays_null_and_the_report_link_is_loaded():
    sql = make_seed.build_residue_sql(RESIDUE)
    assert "VALUES (202606001, 'X', 0.5, NULL, 'N', 'Y');" in sql
    assert "source_url" in sql and "'https://example.org/report.pdf'" in sql
