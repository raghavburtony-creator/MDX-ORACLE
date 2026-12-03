from pathlib import Path
import re

ROOT = Path(__file__).resolve().parents[2]
APEX = ROOT / "apex"


def read_apex(relative: str) -> str:
    return (APEX / relative).read_text(encoding="utf-8")


def test_monthly_view_counts_samples_once_and_keeps_clean_samples():
    sql = read_apex("00_dashboard_views.sql")
    monthly = sql.split("CREATE OR REPLACE VIEW v_apex_residue_monthly AS", 1)[1]
    monthly = monthly.split("\n/\n", 1)[0]

    assert "GROUP BY d.sample_id" in monthly
    assert "MAX(CASE WHEN d.above_limit = 'Y' THEN 1 ELSE 0 END)" in monthly
    assert "MAX(CASE WHEN d.not_recommended = 'Y' THEN 1 ELSE 0 END)" in monthly
    assert "COUNT(*) AS sample_count" in monthly
    assert "LEFT JOIN flags_per_sample" in monthly
    assert "no_detection_samples" in monthly


def test_pesticide_crop_view_uses_source_flags_and_no_safety_score():
    sql = read_apex("00_dashboard_views.sql")
    view = sql.split("CREATE OR REPLACE VIEW v_apex_pesticides_by_crop AS", 1)[1]
    view = view.split("\n/\n", 1)[0]

    assert "GROUP BY s.crop, NVL(d.pesticide, 'Not recorded')" in view
    assert "COUNT(*) AS detection_count" in view
    assert "d.above_limit = 'Y'" in view
    assert "d.not_recommended = 'Y'" in view
    assert not re.search(r"score|safe(?:ty)?_rank|recommended_score", view, re.I)


def test_locality_table_is_alphabetical_only_and_not_a_ranked_comparison():
    view_sql = read_apex("00_dashboard_views.sql")
    locality = view_sql.split("CREATE OR REPLACE VIEW v_apex_locality_summary AS", 1)[1]
    locality = locality.split("\n/\n", 1)[0]
    query = read_apex("queries/03_locality_summary.sql")

    assert "NVL(s.locality, 'Not recorded') AS locality_label" in locality
    assert "GROUP BY NVL(s.locality, 'Not recorded')" in locality
    assert "ORDER BY locality_label" in query
    assert not re.search(r"RANK\s*\(|DENSE_RANK\s*\(|ROW_NUMBER\s*\(", locality + query, re.I)
    assert not re.search(r"ORDER BY\s+(sample_count|above_limit_samples|not_recommended_samples)", query, re.I)
    executable_sql = "\n".join(line.split("--", 1)[0] for line in query.splitlines())
    assert "map" not in executable_sql.lower()


def test_optional_scan_summary_is_strictly_separate_demo_data():
    sql = read_apex("00_dashboard_views.sql")
    demo = sql.split("CREATE OR REPLACE VIEW v_apex_demo_reports AS", 1)[1]
    demo = demo.split("\n/\n", 1)[0]
    query = read_apex("queries/04_demo_reports.sql")

    assert "WHERE s.demo_flag = 'Y'" in demo
    assert "'DEMO DATA' AS data_label" in demo
    assert "data_label" in query
    assert "residue_samples" not in demo
    assert "residue_detections" not in demo


def test_dashboard_region_sources_and_source_parity_check_are_committed():
    for relative in (
        "queries/01_monthly_residue_chart.sql",
        "queries/02_pesticides_by_crop_chart.sql",
        "queries/03_locality_summary.sql",
        "queries/04_demo_reports.sql",
        "queries/05_kpi_summary.sql",
        "queries/06_monthly_detail.sql",
        "queries/07_period_lov.sql",
        "check_dashboard_views.sql",
        "README.md",
    ):
        assert (APEX / relative).is_file(), relative

    parity = read_apex("check_dashboard_views.sql")
    for view_name in (
        "v_apex_residue_monthly",
        "v_apex_pesticides_by_crop",
        "v_apex_locality_summary",
        "v_apex_demo_reports",
    ):
        assert view_name in parity
    assert "residue_samples" in parity and "residue_detections" in parity
    assert "KPI_MISMATCH" in parity

def test_chart_queries_expose_apex_labels_and_explicit_pair_filter():
    monthly = read_apex("queries/01_monthly_residue_chart.sql")
    pesticide = read_apex("queries/02_pesticides_by_crop_chart.sql")

    assert re.search(r"\bAS\s+month_with_count\b", monthly, re.I)
    assert re.search(r"\bAS\s+crop_pesticide\b", pesticide, re.I)
    assert re.search(r"\bFETCH\s+FIRST\s+12\s+ROWS\s+ONLY\b", pesticide, re.I)
    assert "detection frequency, not a safety ranking" in pesticide.lower()
    assert "or a risk threshold" in pesticide.lower()


def test_kpi_and_detail_queries_use_period_filter_and_the_views():
    kpi = read_apex("queries/05_kpi_summary.sql")
    detail = read_apex("queries/06_monthly_detail.sql")
    lov = read_apex("queries/07_period_lov.sql")

    assert "v_apex_residue_monthly" in kpi
    assert "v_apex_pesticides_by_crop" in kpi
    assert "v_apex_residue_monthly" in detail
    assert "v_apex_residue_monthly" in lov
    for sql in (kpi, detail):
        assert ":P1_PERIOD IS NULL" in sql
        assert ":P1_PERIOD = 'ALL'" in sql
    assert "'All reporting periods'" in lov and "'ALL'" in lov
    assert "detection_records" in kpi and "detection_records" not in detail


def test_new_region_sql_has_no_trailing_semicolon_and_never_sums_flags():
    for relative in (
        "queries/02_pesticides_by_crop_chart.sql",
        "queries/05_kpi_summary.sql",
        "queries/06_monthly_detail.sql",
        "queries/07_period_lov.sql",
    ):
        sql = read_apex(relative)
        assert not sql.rstrip().endswith(";"), relative
        assert not re.search(r"above_limit\w*\s*\+|\+\s*\w*not_recommended", sql, re.I), relative
        assert not re.search(r"SUM\([^)]*\)\s*\+\s*SUM\(", sql, re.I), relative

