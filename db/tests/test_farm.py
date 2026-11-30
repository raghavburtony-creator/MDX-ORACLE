"""db/07_farm.sql: every child table has its keys and the script can run again (#61)."""
import re

import make_seed

SQL = (make_seed.ROOT / "db" / "07_farm.sql").read_text()
# Parent tables each child must point at with a foreign key.
PARENTS = {
    "farms": [], "fields": ["farms"], "crop_profiles": ["farms", "crops"], "crop_notes": ["crop_profiles"],
    "crop_cycles": ["fields", "crops", "crop_profiles"], "observations": ["crop_cycles"],
    "activities": ["fields", "crop_cycles"], "treatment_records": ["fields", "crop_cycles", "treatments"],
    "harvests": ["crop_cycles"],
}


def test_every_table_has_a_primary_key_and_its_foreign_keys():
    blocks = dict(re.findall(r"CREATE TABLE IF NOT EXISTS (\w+) \((.*?)\n\);", SQL, re.S))
    assert set(blocks) == set(PARENTS)
    for table, parents in PARENTS.items():
        assert "PRIMARY KEY" in blocks[table], table
        assert re.findall(r"REFERENCES (\w+)\(", blocks[table]) == parents, table


def test_script_is_safe_to_run_again():
    assert not re.search(r"CREATE (TABLE|INDEX) (?!IF NOT EXISTS)", SQL)
