"""Static regression checks for the Oracle ONNX model download paths (#36).

These checks protect the SQL and runbook text. They do not execute Oracle PL/SQL;
the ZIP fallback still requires a fresh Autonomous Database to validate.
"""
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]


def sql(name):
    return (ROOT / name).read_text(encoding="utf-8")


def zip_fallback():
    script = sql("04_embeddings.sql")
    match = re.search(r"/\*(.*?)\*/", script, re.S)
    assert match, "04_embeddings.sql has no commented ZIP fallback block"
    return match.group(1)


def test_zip_fallback_uses_current_apex_zip_directory_entry_api():
    fallback = zip_fallback()
    code = re.sub(r"--[^\n]*", "", fallback)

    assert "APEX_ZIP.GET_DIR_ENTRIES" in code
    assert "model_entries.FIRST" in code
    assert "model_entries.NEXT(model_path)" in code
    assert "LIKE '%/all_MiniLM_L12_v2.onnx'" in code  # zip may nest the file in a folder
    calls = re.findall(r"APEX_ZIP\.GET_FILE_CONTENT\s*\((.*?)\)", code, re.S)
    assert len(calls) == 1
    assert "p_dir_entry" in calls[0]
    assert "p_file_name" not in calls[0]


def test_zip_fallback_loads_the_existing_single_file_model_as_a_blob():
    fallback = zip_fallback()

    assert "all_MiniLM_L12_v2_augmented.zip" in fallback
    assert "model_name => 'ALL_MINILM_L12_V2'" in fallback
    assert "model_data => model_onnx" in fallback
    assert "RAISE_APPLICATION_ERROR(-20009" in fallback


def test_runbook_marks_the_live_zip_fallback_as_not_tested():
    readme = sql("README.md")
    section = readme.split("If the model link stops working", 1)[1].split(
        "## Changing the tomato data", 1
    )[0]

    assert "APEX_ZIP.GET_DIR_ENTRIES" in section
    assert "GET_FILE_CONTENT(p_dir_entry" in section
    assert "Fallback test status (30 Nov 2026): NOT TESTED" in section
    assert "18 of 20" in section
