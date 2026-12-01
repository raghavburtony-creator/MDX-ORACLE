import hashlib
import json

import numpy as np
import pytest
from PIL import Image

import leaf_gate
from leaf_gate_data import evaluate_predictions, validate_manifest
from tune_leaf_gate import choose_threshold, report, roc_auc


def test_missing_model_fails_closed(tmp_path):
    with pytest.raises(leaf_gate.LeafGateUnavailableError):
        leaf_gate.classify_leaf(b"not used", model_dir=tmp_path)


def test_clip_preprocessing_matches_nchw_contract():
    tensor = leaf_gate.clip_model_input(Image.new("RGB", (400, 200), (255, 0, 0)))
    assert tensor.shape == (1, 3, 224, 224)
    assert tensor.dtype == np.float32
    assert np.isfinite(tensor).all()


def test_leaf_score_prefers_matching_leaf_prompts():
    score = leaf_gate._leaf_score(
        [1.0, 0.0],
        {"leaf": [[1.0, 0.0]], "non_leaf": [[0.0, 1.0]]},
        1.0,
    )
    assert score == pytest.approx(1 / (1 + np.exp(-1)))
    assert score > 0.5


def test_model_checksum_mismatch_fails_closed(tmp_path):
    model = tmp_path / "leaf_gate.onnx"
    config = tmp_path / "leaf_gate.json"
    model.write_bytes(b"not an actual model")
    config.write_text(json.dumps({
        "model_sha256": "0" * 64,
        "prompt_embeddings": {"leaf": [[1.0, 0.0]], "non_leaf": [[0.0, 1.0]]},
    }), encoding="utf-8")
    with pytest.raises(leaf_gate.LeafGateUnavailableError, match="checksum"):
        leaf_gate.classify_leaf(b"unused", model_dir=tmp_path)


def test_manifest_validates_hash_and_group_split(tmp_path):
    image = tmp_path / "leaf.jpg"
    image.write_bytes(b"fixture image bytes")
    digest = hashlib.sha256(image.read_bytes()).hexdigest()
    manifest = tmp_path / "manifest.jsonl"
    row = {
        "path": "leaf.jpg", "label": "leaf", "source": "team capture",
        "licence": "permission granted", "capture_group": "plant-session-1",
        "split": "train", "sha256": digest, "reviewed_by": "reviewer-1",
        "crop": "tomato",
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
        "crop": "chilli",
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
           "capture_group": "x", "split": "train", "sha256": "0" * 64, "reviewed_by": "x",
           "crop": "tomato"}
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


def test_validation_threshold_uses_only_balanced_accuracy():
    records = [
        {"ground_truth": "leaf", "leaf_probability": 0.9},
        {"ground_truth": "leaf", "leaf_probability": 0.8},
        {"ground_truth": "non_leaf", "leaf_probability": 0.2},
        {"ground_truth": "non_leaf", "leaf_probability": 0.1},
    ]
    assert choose_threshold(records) == pytest.approx(0.8)


def test_roc_auc_is_one_for_perfectly_separated_scores():
    records = [
        {"ground_truth": "leaf", "leaf_probability": 0.9},
        {"ground_truth": "leaf", "leaf_probability": 0.8},
        {"ground_truth": "non_leaf", "leaf_probability": 0.2},
        {"ground_truth": "non_leaf", "leaf_probability": 0.1},
    ]
    assert roc_auc(records) == pytest.approx(1.0)


def test_leaf_gate_reports_false_accept_and_reject_by_crop():
    records = [
        {"ground_truth": "leaf", "leaf_probability": 0.9, "crop": "tomato"},
        {"ground_truth": "non_leaf", "leaf_probability": 0.2, "crop": "tomato"},
        {"ground_truth": "leaf", "leaf_probability": 0.1, "crop": "chilli"},
        {"ground_truth": "non_leaf", "leaf_probability": 0.8, "crop": "chilli"},
    ]
    result = report(records, 0.5)
    assert result["leaf_results_by_crop"]["tomato"]["leaf_false_reject_rate"] == 0
    assert result["leaf_results_by_crop"]["tomato"]["non_leaf_false_accept_rate"] == 0
    assert result["leaf_results_by_crop"]["chilli"]["leaf_false_reject_rate"] == 1
    assert result["leaf_results_by_crop"]["chilli"]["non_leaf_false_accept_rate"] == 1


def test_tuning_requires_at_least_100_examples_of_each_class():
    from tune_leaf_gate import ensure_minimum_samples

    rows = ([{"label": "leaf"}] * 100) + ([{"label": "non_leaf"}] * 99)
    with pytest.raises(ValueError, match="at least 100"):
        ensure_minimum_samples(rows, "validation")


def test_tuning_accepts_minimum_validation_class_counts():
    from tune_leaf_gate import ensure_minimum_samples

    rows = ([{"label": "leaf"}] * 100) + ([{"label": "non_leaf"}] * 100)
    ensure_minimum_samples(rows, "validation")


def test_overall_metrics_are_not_overwritten_by_last_crop_metrics():
    records = [
        {"ground_truth": "leaf", "leaf_probability": 0.9, "crop": "tomato"},
        {"ground_truth": "leaf", "leaf_probability": 0.1, "crop": "tomato"},
        {"ground_truth": "leaf", "leaf_probability": 0.9, "crop": "chilli"},
        {"ground_truth": "leaf", "leaf_probability": 0.1, "crop": "cabbage"},
        {"ground_truth": "non_leaf", "leaf_probability": 0.1, "crop": "tomato"},
        {"ground_truth": "non_leaf", "leaf_probability": 0.9, "crop": "tomato"},
        {"ground_truth": "non_leaf", "leaf_probability": 0.1, "crop": "chilli"},
        {"ground_truth": "non_leaf", "leaf_probability": 0.9, "crop": "cabbage"},
    ]

    result = report(records, 0.5)

    assert result["leaf_false_rejects"] == 2
    assert result["leaf_false_reject_rate"] == pytest.approx(0.5)
    assert result["non_leaf_false_accepts"] == 2
    assert result["non_leaf_false_accept_rate"] == pytest.approx(0.5)
    assert set(result["leaf_results_by_crop"]) == {"tomato", "chilli", "cabbage"}
    assert result["leaf_results_by_crop"]["tomato"]["leaf_false_reject_rate"] == pytest.approx(0.5)


def test_report_marks_missing_crop_metrics_unavailable():
    result = report([
        {"ground_truth": "leaf", "leaf_probability": 0.9, "crop": "tomato"},
        {"ground_truth": "non_leaf", "leaf_probability": 0.1, "crop": "tomato"},
    ], 0.5)

    assert result["leaf_results_by_crop"]["chilli"]["leaf_total"] == 0
    assert result["leaf_results_by_crop"]["chilli"]["leaf_false_reject_rate"] is None
    assert result["leaf_results_by_crop"]["cabbage"]["non_leaf_false_accept_rate"] is None


def test_report_refuses_a_threshold_outside_zero_and_one():
    records = [{"ground_truth": "leaf", "leaf_probability": 0.9, "crop": "tomato"}]
    for threshold in (0.0, 1.0, -0.1):
        with pytest.raises(ValueError):
            report(records, threshold)
