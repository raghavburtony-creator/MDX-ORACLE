import diagnose as d
import score_photos as e


def reply(*pairs):
    return [{"problem_id": pid, "confidence": c} for pid, c in pairs]


def test_every_test_folder_maps_to_a_problem_the_model_can_name():
    assert set(e.FOLDERS.values()) <= set(d.TOMATO_LABELS.values())


def test_score_counts_first_place_and_top_three_per_problem():
    records = [
        ("tomato_early_blight", reply(("tomato_early_blight", 0.9))),
        ("tomato_early_blight", reply(("tomato_late_blight", 0.5), ("tomato_early_blight", 0.4))),
        ("tomato_early_blight", reply(("tomato_late_blight", 0.5))),
    ]
    row = e.score(records)["problems"]["tomato_early_blight"]
    assert (row["total"], row["first"], row["top3"]) == (3, 1, 2)


def test_a_problem_passes_at_eight_in_ten_and_fails_below():
    hit = ("tomato_late_blight", reply(("tomato_late_blight", 0.9)))
    miss = ("tomato_late_blight", reply(("tomato_healthy", 0.9)))
    assert e.score([hit] * 8 + [miss] * 2)["problems"]["tomato_late_blight"]["passed"]
    assert not e.score([hit] * 7 + [miss] * 3)["problems"]["tomato_late_blight"]["passed"]


def test_score_reports_how_often_confident_answers_are_right():
    records = [
        ("tomato_healthy", reply(("tomato_healthy", 0.95))),
        ("tomato_healthy", reply(("tomato_leaf_mold", 0.80))),
        ("tomato_healthy", reply(("tomato_leaf_mold", 0.30))),
    ]
    confident = e.score(records, threshold=0.75)["confident"]
    assert confident == {"threshold": 0.75, "answers": 2, "right": 1}


def test_evaluate_folder_scores_each_photo_against_its_folder(tmp_path):
    folder = tmp_path / "Tomato leaf late blight"
    folder.mkdir()
    (folder / "001.jpg").write_bytes(b"good")
    (folder / "002.jpg").write_bytes(b"broken")

    def predict(photo):
        if photo == b"broken":
            raise ValueError("not a photo")
        return reply(("tomato_late_blight", 0.7))

    records, skipped = e.evaluate_folder(tmp_path, predict)

    assert records == [("tomato_late_blight", reply(("tomato_late_blight", 0.7)))]
    assert [path.name for path in skipped] == ["002.jpg"]
