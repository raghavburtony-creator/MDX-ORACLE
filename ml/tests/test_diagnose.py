import io
import json

import numpy as np
import pytest
from PIL import Image

import diagnose as d


def photo_bytes(size=(40, 20), mode="RGB", fmt="PNG", color=None, exif=None):
    image = Image.new(mode, size, color if color is not None else 0)
    buffer = io.BytesIO()
    extra = {"exif": exif} if exif is not None else {}
    image.save(buffer, format=fmt, **extra)
    return buffer.getvalue()


def test_every_tomato_model_label_has_a_problem_id():
    # Labels copied from the model's config.json on Hugging Face.
    model_labels = [
        "A healthy tomato leaf",
        "A tomato leaf with Leaf Mold",
        "A tomato leaf with Target Spot",
        "A tomato leaf with Late Blight",
        "A tomato leaf with Early Blight",
        "A tomato leaf with Bacterial Spot",
        "A tomato leaf with Septoria Leaf Spot",
        "A tomato leaf with Tomato Mosaic Virus",
        "A tomato leaf with Tomato Yellow Leaf Curl Virus",
        "A tomato leaf with Spider Mites Two-spotted Spider Mite",
    ]
    ids = [d.TOMATO_LABELS[label] for label in model_labels]
    assert len(set(ids)) == 10
    assert all(i.startswith("tomato_") for i in ids)
    assert d.TOMATO_LABELS["A tomato leaf with Early Blight"] == "tomato_early_blight"


def test_top_matches_returns_three_best_first():
    probabilities = {"tomato_a": 0.1, "tomato_b": 0.6, "tomato_c": 0.05, "tomato_d": 0.25}
    assert d.top_matches(probabilities, "tomato") == [
        {"problem_id": "tomato_b", "confidence": 0.6},
        {"problem_id": "tomato_d", "confidence": 0.25},
        {"problem_id": "tomato_a", "confidence": 0.1},
    ]


def test_top_matches_keeps_only_the_chosen_crop_without_inflating_scores():
    probabilities = {"cabbage_black_rot": 0.9, "chilli_anthracnose": 0.07, "chilli_healthy": 0.03}
    assert d.top_matches(probabilities, "chilli") == [
        {"problem_id": "chilli_anthracnose", "confidence": 0.07},
        {"problem_id": "chilli_healthy", "confidence": 0.03},
    ]


@pytest.mark.parametrize("crop", ["tomato", "chilli", "cabbage"])
def test_mock_mode_replies_for_the_chosen_crop_without_any_model(crop):
    result = d.diagnose(photo_bytes(), crop, mock=True)
    assert result["state"] in d.DIAGNOSIS_STATES
    assert 1 <= len(result["suggestions"]) <= 3
    assert all(r["problem_id"].startswith(crop + "_") for r in result["suggestions"])
    assert all(0 <= r["confidence"] <= 1 for r in result["suggestions"])
    assert result["model_name"] == "mock"


def test_crop_outside_the_model_is_unsupported():
    assert d.diagnose(photo_bytes(), "lettuce", mock=True) == {
        "state": "UNSUPPORTED", "suggestions": [], "model_name": None
    }


def test_a_file_that_is_not_a_photo_is_refused():
    with pytest.raises(ValueError, match="photo"):
        d.diagnose(b"this is not a picture", "tomato", mock=True)


@pytest.mark.parametrize("mode", ["L", "RGBA", "RGB"])
def test_load_photo_always_gives_three_colour_channels(mode):
    assert d.load_photo(photo_bytes(mode=mode)).mode == "RGB"


def test_load_photo_turns_a_sideways_phone_photo_upright():
    exif = Image.Exif()
    exif[0x0112] = 6  # phone held sideways: rotate 90 degrees to view
    sideways = photo_bytes(size=(40, 20), fmt="JPEG", exif=exif.tobytes())
    assert d.load_photo(sideways).size == (20, 40)


def test_to_model_input_is_a_batch_of_one_scaled_to_0_1():
    array = d.to_model_input(Image.new("RGB", (50, 30), (255, 0, 0)))
    assert array.shape == (1, 3, 224, 224)
    assert array.dtype == np.float32
    assert array[0, 0].max() == pytest.approx(1.0)
    assert array[0, 1].max() == pytest.approx(0.0)


def test_chilli_gives_no_suggestion_while_our_model_does_not_exist(tmp_path):
    assert d.diagnose(photo_bytes(), "chilli", model_dir=tmp_path) == {
        "state": "UNSUPPORTED", "suggestions": [], "model_name": None
    }


def test_our_model_is_loaded_from_disk_and_filtered_by_crop(tmp_path):
    torch = pytest.importorskip("torch")

    class Fixed(torch.nn.Module):
        def __init__(self):
            super().__init__()
            self.register_buffer("scores", torch.tensor([[0.5, 0.3, 0.2]]))

        def forward(self, x):
            return self.scores + 0 * x.sum()

    torch.onnx.export(
        Fixed(), torch.zeros(1, 3, 224, 224), str(tmp_path / "crop_model.onnx"),
        input_names=["photo"], output_names=["probabilities"],
    )
    labels = ["cabbage_black_rot", "chilli_anthracnose", "chilli_healthy"]
    (tmp_path / "labels.json").write_text(json.dumps(labels))

    result = d.diagnose(photo_bytes(), "chilli", model_dir=tmp_path)

    assert result["state"] == "AMBIGUOUS"
    assert result["model_name"] == "crop_model.onnx"
    assert [r["problem_id"] for r in result["suggestions"]] == ["chilli_anthracnose", "chilli_healthy"]
    assert result["suggestions"][0]["confidence"] == pytest.approx(0.3)


def fixed_model(folder, labels, scores):
    """Save a tiny ONNX model that always answers with the same scores."""
    torch = pytest.importorskip("torch")

    class Fixed(torch.nn.Module):
        def __init__(self):
            super().__init__()
            self.register_buffer("scores", torch.tensor([scores]))

        def forward(self, x):
            return self.scores + 0 * x.sum()

    torch.onnx.export(
        Fixed(), torch.zeros(1, 3, 224, 224), str(folder / "crop_model.onnx"),
        input_names=["photo"], output_names=["probabilities"],
    )
    (folder / "labels.json").write_text(json.dumps(labels))


def test_our_model_replaces_the_ready_tomato_model_when_it_knows_tomato(tmp_path):
    fixed_model(tmp_path, ["tomato_healthy", "tomato_late_blight"], [0.3, 0.7])
    result = d.diagnose(photo_bytes(), "tomato", model_dir=tmp_path)
    assert [r["problem_id"] for r in result["suggestions"]] == ["tomato_late_blight", "tomato_healthy"]


def test_ready_tomato_model_is_used_when_ours_has_no_tomato(tmp_path, monkeypatch):
    fixed_model(tmp_path, ["chilli_healthy"], [1.0])
    monkeypatch.setattr(d, "_tomato_probabilities", lambda image: {"tomato_early_blight": 0.9})
    result = d.diagnose(photo_bytes(), "tomato", model_dir=tmp_path)
    assert result == {
        "state": "SUPPORTED",
        "suggestions": [{"problem_id": "tomato_early_blight", "confidence": 0.9}],
        "model_name": f"{d.TOMATO_MODEL}@{d.TOMATO_REVISION}",
    }



@pytest.mark.parametrize(
    "suggestions, expected",
    [
        ([{"problem_id": "tomato_a", "confidence": 0.50},
          {"problem_id": "tomato_b", "confidence": 0.45}], "AMBIGUOUS"),
        ([{"problem_id": "tomato_a", "confidence": 0.60}], "LOW_CONFIDENCE"),
        ([{"problem_id": "tomato_a", "confidence": 0.90},
          {"problem_id": "tomato_b", "confidence": 0.05}], "SUPPORTED"),
        ([], "UNSUPPORTED"),
    ],
)
def test_diagnosis_state_uses_confidence_and_margin(suggestions, expected):
    assert d.diagnosis_state(suggestions) == expected


def test_ambiguous_takes_precedence_over_low_confidence():
    suggestions = [
        {"problem_id": "tomato_a", "confidence": 0.50},
        {"problem_id": "tomato_b", "confidence": 0.45},
    ]
    assert d.diagnosis_state(suggestions) == "AMBIGUOUS"
