"""Static checks: the read-only dashboard account gets the three Ministry views only."""

from pathlib import Path

DB = Path(__file__).resolve().parents[1]
VIEWS = (
    "v_apex_residue_monthly",
    "v_apex_pesticides_by_crop",
    "v_apex_locality_summary",
)


def statements(name: str) -> list[str]:
    """The script's SQL statements, without comments."""
    lines = (DB / name).read_text(encoding="utf-8").splitlines()
    code = " ".join(line.split("--", 1)[0] for line in lines)
    return [" ".join(part.split()) for part in code.split(";") if part.strip()]


def test_grants_are_select_on_the_three_ministry_views_only():
    assert statements("12b_roles_grants.sql") == [
        f"GRANT SELECT ON {view} TO analytics_ro" for view in VIEWS
    ]


def test_account_gets_no_privilege_and_no_committed_password():
    assert statements("12_roles.sql") == ['CREATE USER analytics_ro IDENTIFIED BY "<password>"'] + [
        f"CREATE OR REPLACE SYNONYM analytics_ro.{view} FOR cropapp.{view}" for view in VIEWS
    ]
