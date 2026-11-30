"""Turn the CSV files in data/ into db/03_seed.sql and db/06_seed_residue.sql.

Run from the repo root:  python db/make_seed.py
Edit the CSV files, never the SQL.
"""
import csv
import datetime
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
DATA = ROOT / "data"
OUTPUT = ROOT / "db" / "03_seed.sql"
# sources first: the other tables, and the residue samples in the other script, point at it.
TABLES = ("sources", "crops", "problems", "treatments", "symptoms", "trade_names",
          "substance_status")
RESIDUE_OUTPUT = ROOT / "db" / "06_seed_residue.sql"
# Kept apart from TABLES: another script and other checks. Samples first: detections point at them.
RESIDUE_TABLES = ("residue_samples", "residue_detections")
REQUIRED = {
    "residue_samples": ("sample_id", "report_month", "crop"),
    "residue_detections": ("sample_id", "pesticide"),
}
# CSV columns for the data checker that a table has no column for.
NOT_LOADED = {"symptoms": {"source_url"}}
KEYS = {"sources": "source_id", "crops": "crop_id", "problems": "problem_id"}
DATES = {
    "publication_date", "effective_from", "effective_to", "superseded_date", "verified_at",
    "list_date",
}
NUMBERS = {
    "farei_page", "risk_start_week", "risk_end_week", "dose_value",
    "partner_dose_value", "interval_min_days", "interval_max_days",
    "reentry_hours", "phi_days", "source_page",
    "sample_id", "amount_mgkg", "mrl_mgkg",
}


def literal(column, value):
    """One CSV cell as SQL. An empty cell is NULL."""
    if value == "":
        return "NULL"
    if column == "report_month":
        if not re.fullmatch(r"\d{4}-(0[1-9]|1[0-2])", value):
            raise ValueError(f"{column} must be YYYY-MM, not {value!r}")
        return f"DATE '{value}-01'"
    if column in DATES:
        # The pattern as well as fromisoformat, which also accepts 20261130.
        if not re.fullmatch(r"\d{4}-\d{2}-\d{2}", value):
            raise ValueError(f"{column} must be YYYY-MM-DD, not {value!r}")
        datetime.date.fromisoformat(value)  # refuses 30 February
        return f"DATE '{value}'"
    if column in NUMBERS:
        if not re.fullmatch(r"\d+(\.\d+)?", value):
            raise ValueError(f"{column} must be a number, not {value!r}")
        return value
    return "'" + value.replace("'", "''") + "'"


def insert(table, row):
    columns = [column for column in row if column not in NOT_LOADED.get(table, set())]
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


def script(statements):
    """One PL/SQL block that commits only at the end."""
    return "\n".join([
        "-- Made by db/make_seed.py from the CSV files in data/. Do not edit by hand.",
        "-- Run as CROPAPP after 01_tables.sql, or 07_provenance.sql on an older database",
        "-- (Run script, F5). The residue script also needs 03_seed.sql first.",
        "-- Safe to run again.",
        "-- All or nothing: if any row is refused, no row is changed.",
        "SET DEFINE OFF",
        "BEGIN",
        *("  " + statement for statement in statements),
        "  COMMIT;",
        "END;",
        "/",
    ]) + "\n"


def build_sql(tables):
    """Build one repeatable seed for every crop present in crops.csv.

    Parents are merged first. Child rows are replaced crop-by-crop, so loading a
    subset (or re-running the full seed) never duplicates another crop's data.
    Shared legal and trade-name reference lists remain full replacements.
    """
    crop_ids = [row["crop_id"] for row in tables["crops"]]
    if not crop_ids:
        raise ValueError("At least one crop is required to build the main seed.")
    if len(crop_ids) != len(set(crop_ids)):
        raise ValueError("crops.csv contains a duplicate crop_id.")

    problem_crop = {}
    for row in tables["problems"]:
        crop_id = row["crop_id"]
        if crop_id not in crop_ids:
            raise ValueError(f"Problem {row['problem_id']} belongs to unseeded crop {crop_id}.")
        problem_crop[row["problem_id"]] = crop_id

    for table in ("treatments", "symptoms"):
        unknown = sorted({row["problem_id"] for row in tables[table]} - set(problem_crop))
        if unknown:
            raise ValueError(f"{table} refers to unknown problem_id(s): {', '.join(unknown)}.")

    statements = [merge(table, row) for table in ("sources", "crops", "problems")
                  for row in tables[table]]
    for crop_id in crop_ids:
        crop_value = literal("crop_id", crop_id)
        for table in ("treatments", "symptoms"):
            statements.append(
                f"DELETE FROM {table} WHERE problem_id IN "
                f"(SELECT problem_id FROM problems WHERE crop_id = {crop_value});"
            )
            statements += [
                insert(table, row) for row in tables[table]
                if problem_crop[row["problem_id"]] == crop_id
            ]
    for table in ("trade_names", "substance_status"):
        statements.append(f"DELETE FROM {table};")
        statements += [insert(table, row) for row in tables[table]]
    return script(statements)


def build_residue_sql(tables):
    for table, columns in REQUIRED.items():
        for row in tables[table]:
            for column in columns:
                if not row[column].strip():
                    raise ValueError(f"{table}: {column} is compulsory, empty in {row}")
    statements = [f"DELETE FROM {table};" for table in reversed(RESIDUE_TABLES)]
    for table in RESIDUE_TABLES:
        statements += [insert(table, row) for row in tables[table]]
    return script(statements)


def load(data_dir=DATA, names=TABLES):
    tables = {}
    for table in names:
        with open(data_dir / f"{table}.csv", encoding="utf-8", newline="") as file:
            tables[table] = list(csv.DictReader(file))
    return tables


def load_residue(data_dir=DATA):
    return load(data_dir, RESIDUE_TABLES)


if __name__ == "__main__":
    for path, sql in ((OUTPUT, build_sql(load())),
                      (RESIDUE_OUTPUT, build_residue_sql(load_residue()))):
        path.write_text(sql, encoding="utf-8", newline="\n")
        print(f"Wrote {path.relative_to(ROOT)}")
