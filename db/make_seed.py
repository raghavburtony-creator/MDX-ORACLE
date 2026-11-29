"""Turn the CSV files in data/ into db/03_seed_tomato.sql.

Run from the repo root:  python db/make_seed.py
Edit the CSV files, never the SQL.
"""
import csv
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
DATA = ROOT / "data"
OUTPUT = ROOT / "db" / "03_seed_tomato.sql"
TABLES = ("crops", "problems", "treatments", "symptoms", "trade_names", "substance_status")
# CSV columns for the data checker that the tables have no column for.
NOT_LOADED = {"source_url"}
KEYS = {"crops": "crop_id", "problems": "problem_id"}
NUMBERS = {
    "farei_page", "risk_start_week", "risk_end_week", "dose_value",
    "partner_dose_value", "interval_min_days", "interval_max_days",
    "reentry_hours", "phi_days", "source_page",
}


def literal(column, value):
    """One CSV cell as SQL. An empty cell is NULL."""
    if value == "":
        return "NULL"
    if column in NUMBERS:
        if not re.fullmatch(r"\d+(\.\d+)?", value):
            raise ValueError(f"{column} must be a number, not {value!r}")
        return value
    return "'" + value.replace("'", "''") + "'"


def insert(table, row):
    columns = [column for column in row if column not in NOT_LOADED]
    values = ", ".join(literal(column, row[column]) for column in columns)
    return f"INSERT INTO {table} ({', '.join(columns)}) VALUES ({values});"


def merge(table, row):
    """Update the row if it exists, otherwise add it. Used where other rows point at it."""
    key = KEYS[table]
    sets = ", ".join(f"t.{c} = {literal(c, v)}" for c, v in row.items() if c != key)
    values = ", ".join(literal(c, v) for c, v in row.items())
    return (f"MERGE INTO {table} t USING (SELECT {literal(key, row[key])} AS {key} FROM dual) s "
            f"ON (t.{key} = s.{key}) WHEN MATCHED THEN UPDATE SET {sets} "
            f"WHEN NOT MATCHED THEN INSERT ({', '.join(row)}) VALUES ({values});")


def build_sql(tables):
    statements = [merge("crops", row) for row in tables["crops"]]
    statements += [merge("problems", row) for row in tables["problems"]]
    for table in ("treatments", "symptoms"):
        statements.append(f"DELETE FROM {table} WHERE problem_id IN "
                          "(SELECT problem_id FROM problems WHERE crop_id = 'tomato');")
        statements += [insert(table, row) for row in tables[table]]
    for table in ("trade_names", "substance_status"):
        statements.append(f"DELETE FROM {table};")
        statements += [insert(table, row) for row in tables[table]]
    return "\n".join([
        "-- Made by db/make_seed.py from the CSV files in data/. Do not edit by hand.",
        "-- Run as CROPAPP after 01_tables.sql (Run script, F5). Safe to run again.",
        "-- All or nothing: if any row is refused, no row is changed.",
        "SET DEFINE OFF",
        "BEGIN",
        *("  " + statement for statement in statements),
        "  COMMIT;",
        "END;",
        "/",
    ]) + "\n"


def load(data_dir=DATA):
    tables = {}
    for table in TABLES:
        with open(data_dir / f"{table}.csv", encoding="utf-8", newline="") as file:
            tables[table] = list(csv.DictReader(file))
    return tables


if __name__ == "__main__":
    OUTPUT.write_text(build_sql(load()), encoding="utf-8", newline="\n")
    print(f"Wrote {OUTPUT.relative_to(ROOT)}")
