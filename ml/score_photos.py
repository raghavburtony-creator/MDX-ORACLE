"""Test the tomato model on labelled photos.

    python ml/score_photos.py ml/data/tomato_test

The folder holds one sub-folder per problem, named as in FOLDERS (PlantDoc's names).
"""

import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))

from diagnose import diagnose  # noqa: E402

# PlantDoc folder name -> our problem_id. PlantDoc has no spider mite or target spot test photos.
FOLDERS = {
    "Tomato Early blight leaf": "tomato_early_blight",
    "Tomato Septoria leaf spot": "tomato_septoria_leaf_spot",
    "Tomato leaf": "tomato_healthy",
    "Tomato leaf bacterial spot": "tomato_bacterial_spot",
    "Tomato leaf late blight": "tomato_late_blight",
    "Tomato leaf mosaic virus": "tomato_mosaic_virus",
    "Tomato leaf yellow virus": "tomato_yellow_leaf_curl_virus",
    "Tomato mold leaf": "tomato_leaf_mold",
}
PASS_SHARE = 0.8  # right answer in the top 3 for 8 photos in 10
THRESHOLD = 0.75  # below this the app could say "not sure"


def evaluate_folder(root, predict):
    """Run predict on every photo. Returns (records, skipped files)."""
    records, skipped = [], []
    for folder, truth in FOLDERS.items():
        for path in sorted(Path(root, folder).glob("*")):
            try:
                records.append((truth, predict(path.read_bytes())))
            except ValueError:
                skipped.append(path)
    return records, skipped


def score(records, threshold=THRESHOLD):
    """Count right answers per problem, and how reliable confident answers are."""
    problems = {}
    confident = {"threshold": threshold, "answers": 0, "right": 0}
    for truth, suggestions in records:
        row = problems.setdefault(truth, {"total": 0, "first": 0, "top3": 0})
        names = [s["problem_id"] for s in suggestions[:3]]
        row["total"] += 1
        row["first"] += names[:1] == [truth]
        row["top3"] += truth in names
        if suggestions and suggestions[0]["confidence"] >= threshold:
            confident["answers"] += 1
            confident["right"] += names[0] == truth
    for row in problems.values():
        row["passed"] = row["top3"] / row["total"] >= PASS_SHARE
    return {"problems": problems, "confident": confident}


def print_report(result):
    print(f"{'problem':<32}{'photos':>7}{'1st':>5}{'top 3':>7}  result")
    totals = {"total": 0, "first": 0, "top3": 0}
    for name, row in sorted(result["problems"].items()):
        verdict = "pass" if row["passed"] else "FAIL"
        print(f"{name:<32}{row['total']:>7}{row['first']:>5}{row['top3']:>7}  {verdict}")
        for key in totals:
            totals[key] += row[key]
    print(f"{'all':<32}{totals['total']:>7}{totals['first']:>5}{totals['top3']:>7}")
    confident = result["confident"]
    print(
        f"Answers at {confident['threshold']:.0%} confidence or more: "
        f"{confident['answers']}, of which right: {confident['right']}"
    )


def main():
    if len(sys.argv) != 2:
        sys.exit("Usage: python ml/score_photos.py <folder of test photos>")
    records, skipped = evaluate_folder(sys.argv[1], lambda photo: diagnose(photo, "tomato"))
    if not records:
        sys.exit(f"No photos found in {sys.argv[1]}")
    print_report(score(records))
    for path in skipped:
        print(f"Skipped (unreadable): {path}")


if __name__ == "__main__":
    main()
