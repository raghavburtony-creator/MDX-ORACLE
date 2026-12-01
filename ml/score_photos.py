"""Evaluate photo predictions on held-out images.

    python ml/score_photos.py ml/data/training/photos/test
        --training-dir ml/data/training/photos/train
        --unsupported-dir ml/data/eval/non_leaf

The labelled held-out and optional curated non-leaf folders must not overlap each other or the training images.
"""
import argparse
import hashlib
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from diagnose import MODEL_DIR, SUPPORTED_THRESHOLD, diagnose  # noqa: E402

FOLDERS = {
    # PlantDoc class folders, retained for the standalone tomato test download.
    "Tomato Early blight leaf": "tomato_early_blight",
    "Tomato Septoria leaf spot": "tomato_septoria_leaf_spot",
    "Tomato leaf": "tomato_healthy",
    "Tomato leaf bacterial spot": "tomato_bacterial_spot",
    "Tomato leaf late blight": "tomato_late_blight",
    "Tomato leaf mosaic virus": "tomato_mosaic_virus",
    "Tomato leaf yellow virus": "tomato_yellow_leaf_curl_virus",
    "Tomato mold leaf": "tomato_leaf_mold",
    # train.py's unified held-out split uses problem_id folder names for all crops.
    "tomato_early_blight": "tomato_early_blight",
    "tomato_septoria_leaf_spot": "tomato_septoria_leaf_spot",
    "tomato_healthy": "tomato_healthy",
    "tomato_bacterial_spot": "tomato_bacterial_spot",
    "tomato_late_blight": "tomato_late_blight",
    "tomato_mosaic_virus": "tomato_mosaic_virus",
    "tomato_yellow_leaf_curl_virus": "tomato_yellow_leaf_curl_virus",
    "tomato_leaf_mold": "tomato_leaf_mold",
    "chilli_anthracnose": "chilli_anthracnose",
    "chilli_cercospora_leaf_spot": "chilli_cercospora_leaf_spot",
    "chilli_healthy": "chilli_healthy",
    "chilli_leaf_curl_virus": "chilli_leaf_curl_virus",
    "cabbage_alternaria_leaf_spot": "cabbage_alternaria_leaf_spot",
    "cabbage_black_rot": "cabbage_black_rot",
    "cabbage_downy_mildew": "cabbage_downy_mildew",
    "cabbage_healthy": "cabbage_healthy",
}
IMAGE_SUFFIXES = {".jpg", ".jpeg", ".png", ".webp", ".bmp"}
ECE_BINS = 10
TOP3_PASS_SHARE = 0.8


def _reply_parts(reply):
    """Read only the current diagnosis response envelope; reject stale callers."""
    if not isinstance(reply, dict) or "state" not in reply or "suggestions" not in reply:
        raise TypeError("Expected a diagnosis state envelope with state and suggestions")
    return reply["suggestions"], reply["state"]


def image_hashes(root):
    """SHA-256 hashes for every supported image under a directory."""
    root = Path(root)
    if not root.exists():
        raise FileNotFoundError(f"Image directory does not exist: {root}")
    return {
        hashlib.sha256(path.read_bytes()).hexdigest(): path
        for path in sorted(root.rglob("*"))
        if path.is_file() and path.suffix.lower() in IMAGE_SUFFIXES
    }


def read_training_hashes(path):
    """Read the path-free SHA-256 manifest emitted by train.py."""
    path = Path(path)
    if not path.is_file():
        raise FileNotFoundError(f"Training hash manifest does not exist: {path}")

    hashes = set()
    for line_number, line in enumerate(path.read_text(encoding="utf-8").splitlines(), start=1):
        line = line.strip()
        if not line or line.startswith("#"):
            continue
        digest = line.split(maxsplit=1)[0].lower()
        if len(digest) != 64 or any(character not in "0123456789abcdef" for character in digest):
            raise ValueError(f"Invalid SHA-256 digest in {path} at line {line_number}")
        hashes.add(digest)

    if not hashes:
        raise ValueError(f"No SHA-256 hashes found in training manifest: {path}")
    return hashes


def assert_no_training_overlap(evaluation_dir, training_dir, training_hash_file=None):
    """Fail closed if an evaluation image overlaps any supplied training source."""
    evaluation = image_hashes(evaluation_dir)
    if not evaluation:
        raise ValueError(f"No evaluation images found in {evaluation_dir}")

    training_dirs = (
        [training_dir] if isinstance(training_dir, (str, Path)) else list(training_dir)
    )
    training = {}
    for directory in training_dirs:
        training.update(image_hashes(directory))

    manifest_hashes = read_training_hashes(training_hash_file) if training_hash_file else set()
    if not training and not manifest_hashes:
        raise ValueError("No training images or training hash manifest were supplied.")

    overlap = sorted(set(evaluation) & (set(training) | manifest_hashes))
    if overlap:
        examples = [str(evaluation[digest]) for digest in overlap[:3]]
        raise ValueError(
            f"Evaluation aborted: {len(overlap)} image(s) also occur in training: "
            + ", ".join(examples)
        )
    return len(evaluation)


def evaluate_folder(root, predict):
    """Run predict(photo, crop) for each labelled folder; return records and skips."""
    records, skipped = [], []
    for folder, truth in FOLDERS.items():
        for path in sorted(Path(root, folder).glob("*")):
            if not path.is_file() or path.suffix.lower() not in IMAGE_SUFFIXES:
                continue
            try:
                records.append((truth, predict(path.read_bytes(), truth.split("_", 1)[0])))
            except ValueError:
                skipped.append(path)
    return records, skipped


def evaluate_unsupported_folder(root, predict):
    """Run the current model on a curated folder of known non-leaf / unsupported photos."""
    records, skipped = [], []
    for path in sorted(Path(root).rglob("*")):
        if not path.is_file() or path.suffix.lower() not in IMAGE_SUFFIXES:
            continue
        try:
            records.append((path, predict(path.read_bytes())))
        except ValueError:
            skipped.append(path)
    return records, skipped


def expected_calibration_error(records, bins=ECE_BINS):
    """Top-1 expected calibration error, weighted by the number of predictions."""
    samples = []
    for truth, reply in records:
        suggestions, _ = _reply_parts(reply)
        if suggestions:
            confidence = float(suggestions[0]["confidence"])
            correct = suggestions[0]["problem_id"] == truth
            samples.append((confidence, float(correct)))
    if not samples:
        return None
    error = 0.0
    for index in range(bins):
        lower, upper = index / bins, (index + 1) / bins
        bucket = [
            (confidence, correct) for confidence, correct in samples
            if lower <= confidence < upper or (index == bins - 1 and confidence == 1.0)
        ]
        if bucket:
            avg_confidence = sum(item[0] for item in bucket) / len(bucket)
            accuracy = sum(item[1] for item in bucket) / len(bucket)
            error += len(bucket) / len(samples) * abs(accuracy - avg_confidence)
    return error


def score(records, threshold=SUPPORTED_THRESHOLD, unsupported_records=None):
    """Return aggregate, per-crop, confidence and optional rejection metrics."""
    problems = {}
    totals = {"total": 0, "first": 0, "top3": 0}
    confident = {"threshold": threshold, "answers": 0, "right": 0}
    for truth, reply in records:
        suggestions, _ = _reply_parts(reply)
        names = [item["problem_id"] for item in suggestions[:3]]
        row = problems.setdefault(truth, {"total": 0, "first": 0, "top3": 0})
        row["total"] += 1
        row["first"] += names[:1] == [truth]
        row["top3"] += truth in names
        totals["total"] += 1
        totals["first"] += names[:1] == [truth]
        totals["top3"] += truth in names
        if suggestions and suggestions[0]["confidence"] >= threshold:
            confident["answers"] += 1
            confident["right"] += names[:1] == [truth]
    per_crop = {}
    for problem, row in problems.items():
        row["passed"] = row["top3"] / row["total"] >= TOP3_PASS_SHARE
        crop = problem.split("_", 1)[0]
        bucket = per_crop.setdefault(crop, {"total": 0, "first": 0, "top3": 0})
        for key in bucket:
            bucket[key] += row[key]
    unsupported_rejection = None
    if unsupported_records is not None:
        unsupported_rejection = (
            sum(_reply_parts(reply)[1] == "UNSUPPORTED" for _, reply in unsupported_records)
            / len(unsupported_records)
            if unsupported_records else 0.0
        )
    return {
        "total": totals["total"],
        "top1_accuracy": totals["first"] / totals["total"] if totals["total"] else 0.0,
        "top3_accuracy": totals["top3"] / totals["total"] if totals["total"] else 0.0,
        "ece": expected_calibration_error(records),
        "unsupported_rejection": unsupported_rejection,
        "unsupported_total": len(unsupported_records) if unsupported_records is not None else 0,
        "per_crop": per_crop,
        "problems": problems,
        "confident": confident,
    }


def print_report(result):
    print(f"Photos evaluated: {result['total']}")
    print(f"Top-1 accuracy: {result['top1_accuracy']:.1%}")
    print(f"Top-3 accuracy: {result['top3_accuracy']:.1%}")
    if result["ece"] is None:
        print("Expected calibration error (10 bins): NOT MEASURED (no predictions)")
    else:
        print(f"Expected calibration error (10 bins): {result['ece']:.4f}")
    if result["unsupported_rejection"] is None:
        print("Unsupported rejection: NOT MEASURED (no --unsupported-dir supplied)")
    else:
        print(
            f"Unsupported rejection: {result['unsupported_rejection']:.1%} "
            f"({result['unsupported_total']} labelled non-leaf / unsupported photos)"
        )
    print("\nPer crop:")
    for crop, row in sorted(result["per_crop"].items()):
        print(
            f"  {crop:<10} n={row['total']:>4} "
            f"top-1={row['first'] / row['total']:.1%} "
            f"top-3={row['top3'] / row['total']:.1%}"
        )
    confident = result["confident"]
    print(
        f"Answers at {confident['threshold']:.0%} confidence or more: "
        f"{confident['answers']}, correct: {confident['right']}"
    )


def main():
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("folder", type=Path, help="labelled held-out photos, one folder per class")
    parser.add_argument(
        "--training-dir", type=Path, action="append",
        help="training photo directory; repeat for each source passed to train.py --extra",
    )
    parser.add_argument(
        "--training-hashes", type=Path,
        help="SHA-256 manifest emitted by train.py; defaults to ml/models/training_images.sha256",
    )
    parser.add_argument(
        "--unsupported-dir", type=Path,
        help="optional curated non-leaf / unsupported photo set",
    )
    parser.add_argument("--unsupported-crop", choices=("tomato", "chilli", "cabbage"), default="tomato")
    args = parser.parse_args()

    training_dirs = args.training_dir or [
        Path(__file__).resolve().parent / "data" / "training" / "photos" / "train"
    ]
    training_hash_file = args.training_hashes
    if training_hash_file is None:
        model_manifest = MODEL_DIR / "training_images.sha256"
        if model_manifest.is_file():
            training_hash_file = model_manifest
        else:
            print(
                "Warning: no model training hash manifest found; checks cover only "
                "--training-dir. Repeat --training-dir for every source used with --extra.",
                file=sys.stderr,
            )

    try:
        assert_no_training_overlap(args.folder, training_dirs, training_hash_file)
        if args.unsupported_dir is not None:
            assert_no_training_overlap(args.unsupported_dir, training_dirs, training_hash_file)
            assert_no_training_overlap(args.unsupported_dir, args.folder)
    except (FileNotFoundError, ValueError) as error:
        sys.exit(str(error))

    records, skipped = evaluate_folder(
        args.folder, lambda photo, crop: diagnose(photo, crop)
    )
    unsupported_records = None
    if args.unsupported_dir is not None:
        unsupported_records, unsupported_skipped = evaluate_unsupported_folder(
            args.unsupported_dir,
            lambda photo: diagnose(photo, args.unsupported_crop),
        )
        skipped.extend(unsupported_skipped)
        if not unsupported_records:
            sys.exit(f"No unsupported / non-leaf photos found in {args.unsupported_dir}")
    if not records:
        sys.exit(f"No labelled photos found in {args.folder}")
    result = score(records, unsupported_records=unsupported_records)
    print_report(result)
    for path in skipped:
        print(f"Skipped (unreadable): {path}")


if __name__ == "__main__":
    main()
