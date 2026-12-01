import diagnose as d
import score_photos as e


def reply(*pairs, state="SUPPORTED"):
    return {
        "state": state,
        "suggestions": [
            {"problem_id": pid, "confidence": c} for pid, c in pairs
        ],
    }


def test_the_model_names_exactly_the_tomato_problems_in_the_test_folders():
    """D-40: the prototype supports tomato only, so the model does too."""
    import json
    labels = set(json.loads((d.MODEL_DIR / "labels.json").read_text(encoding="utf-8")))
    assert labels == {problem for problem in e.FOLDERS.values() if problem.startswith("tomato_")}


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

    def predict(photo, crop):
        assert crop == "tomato"
        if photo == b"broken":
            raise ValueError("not a photo")
        return reply(("tomato_late_blight", 0.7))

    records, skipped = e.evaluate_folder(tmp_path, predict)

    assert records == [("tomato_late_blight", reply(("tomato_late_blight", 0.7)))]
    assert [path.name for path in skipped] == ["002.jpg"]


def test_score_reports_top1_top3_and_ece_for_state_envelopes():
    records = [
        ("tomato_early_blight", reply(("tomato_early_blight", 0.9))),
        ("tomato_healthy", reply(("tomato_leaf_mold", 0.6), state="LOW_CONFIDENCE")),
    ]
    result = e.score(records)
    assert result["total"] == 2
    assert result["top1_accuracy"] == 0.5
    assert result["top3_accuracy"] == 0.5
    assert result["ece"] == 0.35
    assert result["per_crop"]["tomato"] == {"total": 2, "first": 1, "top3": 1}


def test_score_measures_rejection_of_unsupported_photos():
    unsupported = [
        (None, reply(state="UNSUPPORTED")),
        (None, reply(state="LOW_CONFIDENCE")),
    ]
    result = e.score([], unsupported_records=unsupported)
    assert result["unsupported_rejection"] == 0.5
    assert result["unsupported_total"] == 2


def test_reply_parts_rejects_legacy_list_shape():
    import pytest
    with pytest.raises(TypeError, match="state envelope"):
        e._reply_parts([])


def test_evaluation_aborts_when_a_test_image_is_in_training(tmp_path):
    training = tmp_path / "train"
    held_out = tmp_path / "test"
    training.mkdir()
    held_out.mkdir()
    (training / "train.jpg").write_bytes(b"same image")
    (held_out / "test.jpg").write_bytes(b"same image")
    import pytest
    with pytest.raises(ValueError, match="also occur in training"):
        e.assert_no_training_overlap(held_out, training)


def test_evaluation_hash_guard_accepts_distinct_images(tmp_path):
    training = tmp_path / "train"
    held_out = tmp_path / "test"
    training.mkdir()
    held_out.mkdir()
    (training / "train.jpg").write_bytes(b"training image")
    (held_out / "test.jpg").write_bytes(b"held-out image")
    assert e.assert_no_training_overlap(held_out, training) == 1


def test_evaluation_aborts_when_hash_is_only_in_training_manifest(tmp_path):
    import hashlib
    import pytest

    training = tmp_path / "train"
    held_out = tmp_path / "test"
    training.mkdir()
    held_out.mkdir()
    (training / "train.jpg").write_bytes(b"ordinary training image")
    held_photo = held_out / "held.jpg"
    held_photo.write_bytes(b"extra training image")
    digest = hashlib.sha256(held_photo.read_bytes()).hexdigest()
    manifest = tmp_path / "training_images.sha256"
    manifest.write_text(f"{digest}  tomato_early_blight\n", encoding="utf-8")

    with pytest.raises(ValueError, match="also occur in training"):
        e.assert_no_training_overlap(held_out, training, manifest)


def test_evaluation_checks_every_explicit_training_directory(tmp_path):
    import pytest

    training = tmp_path / "train"
    extra = tmp_path / "extra"
    held_out = tmp_path / "test"
    for directory in (training, extra, held_out):
        directory.mkdir()
    (training / "train.jpg").write_bytes(b"main training image")
    (extra / "extra.jpg").write_bytes(b"extra training image")
    (held_out / "test.jpg").write_bytes(b"extra training image")

    with pytest.raises(ValueError, match="also occur in training"):
        e.assert_no_training_overlap(held_out, [training, extra])


def test_training_hash_reader_rejects_malformed_digest(tmp_path):
    import pytest

    manifest = tmp_path / "training_images.sha256"
    manifest.write_text("not-a-sha256  tomato_healthy\n", encoding="utf-8")

    with pytest.raises(ValueError, match="Invalid SHA-256 digest"):
        e.read_training_hashes(manifest)


def test_training_hash_reader_rejects_empty_manifest(tmp_path):
    import pytest

    manifest = tmp_path / "training_images.sha256"
    manifest.write_text("# empty\n", encoding="utf-8")

    with pytest.raises(ValueError, match="No SHA-256 hashes"):
        e.read_training_hashes(manifest)


def test_ece_is_not_measured_when_there_are_no_predictions():
    assert e.expected_calibration_error([]) is None
    assert e.expected_calibration_error([
        ("tomato_healthy", reply(state="UNSUPPORTED")),
    ]) is None


def test_report_labels_missing_ece_as_not_measured(capsys):
    result = e.score([])
    e.print_report(result)
    assert "Expected calibration error (10 bins): NOT MEASURED" in capsys.readouterr().out
