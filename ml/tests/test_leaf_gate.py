import hashlib
import json

import pytest

import leaf_gate
from leaf_gate_data import evaluate_predictions, validate_manifest


def test_missing_model_fails_closed(tmp_path):
    with pytest.raises(leaf_gate.LeafGateUnavailableError):
        leaf_gate.classify_leaf(b"not used", model_dir=tmp_path)


def test_manifest_validates_hash_and_group_split(tmp_path):
    image = tmp_path / "leaf.jpg"
    image.write_bytes(b"fixture image bytes")
    digest = hashlib.sha256(image.read_bytes()).hexdigest()
    manifest = tmp_path / "manifest.jsonl"
    row = {
        "path": "leaf.jpg", "label": "leaf", "source": "team capture",
        "licence": "permission granted", "capture_group": "plant-session-1",
        "split": "train", "sha256": digest, "reviewed_by": "reviewer-1",
    }
    manifest.write_text(json.dumps(row) + "\n", encoding="utf-8")
    result = validate_manifest(manifest)
    assert result["valid"]
    assert result["counts"]["train"]["leaf"] == 1


def test_manifest_rejects_same_capture_group_across_splits(tmp_path):
    image_a, image_b = tmp_path / "a.jpg", tmp_path / "b.jpg"
    image_a.write_bytes(b"image a")
    image_b.write_bytes(b"image b")
    base = {
        "label": "leaf", "source": "team capture", "licence": "permission granted",
        "capture_group": "same-plant-session", "reviewed_by": "reviewer-1",
    }
    rows = []
    for name, split in (("a.jpg", "train"), ("b.jpg", "held_out")):
        path = tmp_path / name
        rows.append({**base, "path": name, "split": split,
                     "sha256": hashlib.sha256(path.read_bytes()).hexdigest()})
    manifest = tmp_path / "manifest.jsonl"
    manifest.write_text("\n".join(map(json.dumps, rows)), encoding="utf-8")
    result = validate_manifest(manifest)
    assert not result["valid"]
    assert any("multiple splits" in error for error in result["errors"])


def test_manifest_rejects_path_traversal(tmp_path):
    manifest = tmp_path / "manifest.jsonl"
    row = {"path": "../outside.jpg", "label": "leaf", "source": "x", "licence": "x",
           "capture_group": "x", "split": "train", "sha256": "0" * 64, "reviewed_by": "x"}
    manifest.write_text(json.dumps(row), encoding="utf-8")
    result = validate_manifest(manifest)
    assert not result["valid"]
    assert any("escapes" in error for error in result["errors"])


def test_evaluation_reports_false_accept_and_reject_rates():
    records = [
        {"ground_truth": "leaf", "leaf_probability": 0.9},
        {"ground_truth": "leaf", "leaf_probability": 0.2},
        {"ground_truth": "non_leaf", "leaf_probability": 0.8},
        {"ground_truth": "non_leaf", "leaf_probability": 0.1},
    ]
    result = evaluate_predictions(records, 0.5)
    assert result["leaf_false_reject_rate"] == 0.5
    assert result["non_leaf_false_accept_rate"] == 0.5
