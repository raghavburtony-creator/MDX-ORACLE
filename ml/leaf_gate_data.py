"""Validate a human-labelled leaf-gate JSONL manifest and report split metrics.

Manifest fields per line: path, label (leaf|non_leaf), source, licence,
capture_group, split, sha256, reviewed_by. Paths are relative to manifest parent.
"""
import hashlib
import json
from collections import defaultdict
from pathlib import Path

LABELS = {"leaf", "non_leaf"}
SPLITS = {"train", "validation", "held_out"}
REQUIRED = {"path", "label", "source", "licence", "capture_group", "split", "sha256", "reviewed_by"}


def validate_manifest(manifest_path):
    manifest_path = Path(manifest_path)
    root = manifest_path.parent.resolve()
    rows, errors, hashes, groups = [], [], {}, defaultdict(set)
    for line_number, line in enumerate(manifest_path.read_text(encoding="utf-8").splitlines(), 1):
        if not line.strip():
            continue
        try:
            row = json.loads(line)
        except json.JSONDecodeError as error:
            errors.append(f"line {line_number}: invalid JSON ({error.msg})")
            continue
        if not isinstance(row, dict):
            errors.append(f"line {line_number}: each row must be a JSON object")
            continue
        missing = REQUIRED - row.keys()
        if missing:
            errors.append(f"line {line_number}: missing fields {', '.join(sorted(missing))}")
            continue
        if row["label"] not in LABELS:
            errors.append(f"line {line_number}: invalid label {row['label']!r}")
            continue
        if row["split"] not in SPLITS:
            errors.append(f"line {line_number}: invalid split {row['split']!r}")
            continue
        if row["label"] == "leaf" and row.get("crop") not in {"tomato", "chilli", "cabbage"}:
            errors.append(f"line {line_number}: leaf rows require crop tomato, chilli or cabbage")
            continue
        if row.get("crop") is not None and row["crop"] not in {"tomato", "chilli", "cabbage"}:
            errors.append(f"line {line_number}: invalid crop {row['crop']!r}")
            continue
        if not all(isinstance(row[key], str) and row[key].strip() for key in REQUIRED):
            errors.append(f"line {line_number}: required values must be non-empty strings")
            continue
        path = (root / row["path"]).resolve()
        if root not in path.parents:
            errors.append(f"line {line_number}: image path escapes dataset directory")
            continue
        if not path.is_file():
            errors.append(f"line {line_number}: missing image {row['path']}")
            continue
        digest = hashlib.sha256(path.read_bytes()).hexdigest()
        if digest != row["sha256"].lower():
            errors.append(f"line {line_number}: SHA-256 mismatch for {row['path']}")
            continue
        if digest in hashes:
            errors.append(f"line {line_number}: duplicate image hash also used by line {hashes[digest]}")
            continue
        hashes[digest] = line_number
        groups[row["capture_group"]].add(row["split"])
        rows.append(row)
    for group, splits in groups.items():
        if len(splits) > 1:
            errors.append(f"capture_group {group!r} appears in multiple splits: {', '.join(sorted(splits))}")
    counts = {split: {label: 0 for label in sorted(LABELS)} for split in sorted(SPLITS)}
    for row in rows:
        counts[row["split"]][row["label"]] += 1
    return {"valid": not errors, "rows": len(rows), "counts": counts, "errors": errors}


def evaluate_predictions(records, threshold):
    """Calculate leaf false-reject and non-leaf false-accept rates."""
    if not 0 < threshold < 1:
        raise ValueError("threshold must be between 0 and 1")
    counts = {"leaf": {"total": 0, "accepted": 0}, "non_leaf": {"total": 0, "accepted": 0}}
    for record in records:
        truth, probability = record["ground_truth"], float(record["leaf_probability"])
        if truth not in LABELS or not 0 <= probability <= 1:
            raise ValueError("Invalid ground truth or probability")
        counts[truth]["total"] += 1
        counts[truth]["accepted"] += probability >= threshold
    leaf, non_leaf = counts["leaf"], counts["non_leaf"]
    return {"threshold": threshold,
            "leaf_false_reject_rate": (leaf["total"] - leaf["accepted"]) / leaf["total"] if leaf["total"] else None,
            "non_leaf_false_accept_rate": non_leaf["accepted"] / non_leaf["total"] if non_leaf["total"] else None,
            "leaf_total": leaf["total"], "non_leaf_total": non_leaf["total"]}


if __name__ == "__main__":
    import argparse
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("manifest", type=Path)
    args = parser.parse_args()
    report = validate_manifest(args.manifest)
    print(json.dumps(report, indent=2))
    raise SystemExit(0 if report["valid"] else 1)
