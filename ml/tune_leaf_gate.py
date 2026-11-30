"""Tune the CLIP leaf threshold on validation data; optionally score held-out once.

Example:
  python ml/tune_leaf_gate.py ml/data/leaf-gate/manifest.jsonl
  python ml/tune_leaf_gate.py ml/data/leaf-gate/manifest.jsonl --evaluate-held-out

The first command selects a threshold using validation rows only and writes it to
leaf_gate.json. The second additionally reports held-out metrics without using them
to change the selected threshold. Keep the held-out report with the PR.
"""
import argparse
import json
from collections import Counter
from pathlib import Path

from diagnose import load_photo
from leaf_gate import classify_leaf
from leaf_gate_data import validate_manifest


def roc_auc(records):
    """Mann–Whitney ROC AUC with average ranks for tied scores."""
    positives = sorted(float(r["leaf_probability"]) for r in records
                       if r["ground_truth"] == "leaf")
    negatives = sorted(float(r["leaf_probability"]) for r in records
                       if r["ground_truth"] == "non_leaf")
    if not positives or not negatives:
        return None
    combined = [(score, label) for score, label in
                [(s, 1) for s in positives] + [(s, 0) for s in negatives]]
    combined.sort(key=lambda item: item[0])
    rank_sum = 0.0
    index = 0
    while index < len(combined):
        end = index + 1
        while end < len(combined) and combined[end][0] == combined[index][0]:
            end += 1
        average_rank = ((index + 1) + end) / 2
        rank_sum += average_rank * sum(label for _, label in combined[index:end])
        index = end
    return (rank_sum - len(positives) * (len(positives) + 1) / 2) / (
        len(positives) * len(negatives)
    )


def ensure_minimum_samples(rows, split, minimum=100):
    counts = Counter(row["label"] for row in rows)
    insufficient = [label for label in ("leaf", "non_leaf") if counts[label] < minimum]
    if insufficient:
        details = ", ".join(f"{label}={counts[label]}" for label in insufficient)
        raise ValueError(
            f"{split} requires at least {minimum} leaf and {minimum} non_leaf photos; "
            f"found {details}."
        )


def score_split(rows, root):
    records = []
    for row in rows:
        image_path = (root / row["path"]).resolve()
        photo = image_path.read_bytes()
        # Explicit 0.5 obtains a score only; it does not select the final threshold.
        _, probability = classify_leaf(photo, threshold=0.5)
        records.append({
            "ground_truth": row["label"],
            "leaf_probability": probability,
            "crop": row.get("crop"),
        })
    return records


def choose_threshold(records):
    """Maximise balanced accuracy on validation; prefer the higher threshold on ties."""
    if not records or {r["ground_truth"] for r in records} != {"leaf", "non_leaf"}:
        raise ValueError("Validation split must contain both leaf and non_leaf examples.")
    candidates = sorted({0.000001, 0.999999, *[
        min(max(float(r["leaf_probability"]), 0.000001), 0.999999) for r in records
    ]})
    best = None
    for threshold in candidates:
        leaf = [r for r in records if r["ground_truth"] == "leaf"]
        non_leaf = [r for r in records if r["ground_truth"] == "non_leaf"]
        sensitivity = sum(r["leaf_probability"] >= threshold for r in leaf) / len(leaf)
        specificity = sum(r["leaf_probability"] < threshold for r in non_leaf) / len(non_leaf)
        balanced_accuracy = (sensitivity + specificity) / 2
        candidate = (balanced_accuracy, threshold)
        if best is None or candidate > best:
            best = candidate
    return best[1]


def report(records, threshold):
    """Report overall and per-crop errors without mixing their counters."""
    if not 0.0 < threshold < 1.0:
        raise ValueError("threshold must be between 0 and 1")

    leaf = [r for r in records if r["ground_truth"] == "leaf"]
    non_leaf = [r for r in records if r["ground_truth"] == "non_leaf"]
    total_accepted_leaf = sum(r["leaf_probability"] >= threshold for r in leaf)
    total_accepted_non_leaf = sum(r["leaf_probability"] >= threshold for r in non_leaf)

    # Always include every supported crop. A missing crop is unknown (None), not a
    # perfect zero-error result; this makes incomplete evaluation sets visible.
    by_crop = {}
    for crop in ("tomato", "chilli", "cabbage"):
        crop_leaf = [r for r in leaf if r.get("crop") == crop]
        crop_non_leaf = [r for r in non_leaf if r.get("crop") == crop]
        accepted_crop_leaf = sum(r["leaf_probability"] >= threshold for r in crop_leaf)
        accepted_crop_non_leaf = sum(r["leaf_probability"] >= threshold for r in crop_non_leaf)
        by_crop[crop] = {
            "leaf_total": len(crop_leaf),
            "leaf_false_rejects": len(crop_leaf) - accepted_crop_leaf,
            "leaf_false_reject_rate": (
                (len(crop_leaf) - accepted_crop_leaf) / len(crop_leaf)
                if crop_leaf else None
            ),
            "non_leaf_total": len(crop_non_leaf),
            "non_leaf_false_accepts": accepted_crop_non_leaf,
            "non_leaf_false_accept_rate": (
                accepted_crop_non_leaf / len(crop_non_leaf)
                if crop_non_leaf else None
            ),
        }

    return {
        "threshold": threshold,
        "leaf_total": len(leaf),
        "non_leaf_total": len(non_leaf),
        "leaf_false_rejects": len(leaf) - total_accepted_leaf,
        "leaf_false_reject_rate": (
            (len(leaf) - total_accepted_leaf) / len(leaf) if leaf else None
        ),
        "non_leaf_false_accepts": total_accepted_non_leaf,
        "non_leaf_false_accept_rate": (
            total_accepted_non_leaf / len(non_leaf) if non_leaf else None
        ),
        "roc_auc": roc_auc(records),
        "leaf_results_by_crop": by_crop,
    }


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("manifest", type=Path)
    parser.add_argument("--evaluate-held-out", action="store_true")
    args = parser.parse_args()
    validation = validate_manifest(args.manifest)
    if not validation["valid"]:
        raise SystemExit("Manifest invalid:\n" + "\n".join(validation["errors"]))
    rows = [json.loads(line) for line in args.manifest.read_text(encoding="utf-8").splitlines()
            if line.strip()]
    root = args.manifest.parent
    validation_rows = [r for r in rows if r["split"] == "validation"]
    ensure_minimum_samples(validation_rows, "validation")
    validation_records = score_split(validation_rows, root)
    threshold = choose_threshold(validation_records)

    config_path = Path(__file__).resolve().parent / "models" / "leaf_gate.json"
    config = json.loads(config_path.read_text(encoding="utf-8"))
    config["threshold"] = threshold
    config["threshold_status"] = "SELECTED_ON_VALIDATION"
    config["threshold_selection"] = "maximum balanced accuracy; higher threshold breaks ties"
    config_path.write_text(json.dumps(config, indent=2) + "\n", encoding="utf-8")

    result = {"validation": report(validation_records, threshold)}
    if args.evaluate_held_out:
        held_out_rows = [r for r in rows if r["split"] == "held_out"]
        ensure_minimum_samples(held_out_rows, "held_out")
        held_out_records = score_split(held_out_rows, root)
        result["held_out"] = report(held_out_records, threshold)
    print(json.dumps(result, indent=2))


if __name__ == "__main__":
    main()
