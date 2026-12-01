"""Name the likely crop problem in a photo.

The backend calls one function:

    diagnose(photo_bytes, crop) -> {"state": ..., "suggestions": [{"problem_id": ..., "confidence": 0..1}, ...]}

It returns up to 3 suggestions, best first. It never chooses a pesticide or a dose:
the farmer confirms the problem and the database does the rest.
"""

import io
import json
from functools import lru_cache
from pathlib import Path

import numpy as np
from PIL import Image, ImageOps, UnidentifiedImageError

CROPS = ("tomato", "chilli", "cabbage")
IMAGE_SIZE = 224
SUPPORTED_THRESHOLD = 0.75
AMBIGUOUS_MARGIN = 0.15
DIAGNOSIS_STATES = ("SUPPORTED", "LOW_CONFIDENCE", "AMBIGUOUS", "UNSUPPORTED")
# The public API accepts only these formats; the ML data pipeline keeps its wider decoder.
API_PHOTO_FORMATS = ("JPEG", "PNG", "WEBP")
TRAINING_PHOTO_FORMATS = ("JPEG", "PNG", "WEBP", "GIF", "BMP")
MODEL_DIR = Path(__file__).resolve().parent / "models"

# Ready-made tomato model (Apache-2.0). The revision is fixed so it can't change under us.
TOMATO_MODEL = "wellCh4n/tomato-leaf-disease-classification-vit"
TOMATO_REVISION = "5de07efc02c314d9c328043f967c6502eb8457ec"

TOMATO_LABELS = {
    "A healthy tomato leaf": "tomato_healthy",
    "A tomato leaf with Leaf Mold": "tomato_leaf_mold",
    "A tomato leaf with Target Spot": "tomato_target_spot",
    "A tomato leaf with Late Blight": "tomato_late_blight",
    "A tomato leaf with Early Blight": "tomato_early_blight",
    "A tomato leaf with Bacterial Spot": "tomato_bacterial_spot",
    "A tomato leaf with Septoria Leaf Spot": "tomato_septoria_leaf_spot",
    "A tomato leaf with Tomato Mosaic Virus": "tomato_mosaic_virus",
    "A tomato leaf with Tomato Yellow Leaf Curl Virus": "tomato_yellow_leaf_curl_virus",
    "A tomato leaf with Spider Mites Two-spotted Spider Mite": "tomato_spider_mites",
}

# Made-up replies so the backend and screens can be built before the models are ready.
MOCK_PROBABILITIES = {
    "tomato_early_blight": 0.82,
    "tomato_late_blight": 0.11,
    "tomato_bacterial_spot": 0.04,
    "chilli_anthracnose": 0.78,
    "chilli_cercospora_leaf_spot": 0.15,
    "chilli_healthy": 0.04,
    "cabbage_black_rot": 0.74,
    "cabbage_downy_mildew": 0.17,
    "cabbage_alternaria_leaf_spot": 0.06,
}


def load_photo(photo_bytes, allowed_formats=TRAINING_PHOTO_FORMATS):
    """Open a photo upright and in colour.

    The backend passes its strict API allow-list. The default remains wider for local
    training and evaluation utilities that reuse this decoder.
    """
    try:
        image = Image.open(io.BytesIO(photo_bytes), formats=allowed_formats)
        image = ImageOps.exif_transpose(image)
        return image.convert("RGB")
    # SyntaxError: some broken PNGs. DecompressionBombError: far too many pixels.
    except (UnidentifiedImageError, OSError, SyntaxError, Image.DecompressionBombError) as error:
        raise ValueError("The file is not a readable photo.") from error


def to_model_input(image):
    """The input our own model expects: 1 x 3 x 224 x 224, values 0 to 1.

    The training notebook prepares photos the same way.
    """
    resized = image.resize((IMAGE_SIZE, IMAGE_SIZE), Image.BILINEAR)
    array = np.asarray(resized, dtype=np.float32) / 255.0
    return array.transpose(2, 0, 1)[np.newaxis, ...]


def top_matches(probabilities, crop, count=3):
    """The best suggestions for one crop. Scores are not rescaled after filtering."""
    own = [(pid, p) for pid, p in probabilities.items() if pid.startswith(crop + "_")]
    own.sort(key=lambda item: item[1], reverse=True)
    return [{"problem_id": pid, "confidence": float(p)} for pid, p in own[:count]]


@lru_cache(maxsize=1)
def _tomato_model():
    from transformers import AutoImageProcessor, ViTForImageClassification

    processor = AutoImageProcessor.from_pretrained(TOMATO_MODEL, revision=TOMATO_REVISION)
    model, info = ViTForImageClassification.from_pretrained(
        TOMATO_MODEL, revision=TOMATO_REVISION, use_safetensors=True, output_loading_info=True
    )
    # Missing weights would be filled with random numbers and give nonsense answers.
    if info["missing_keys"]:
        raise RuntimeError(f"Tomato model is missing weights: {info['missing_keys']}")
    model.eval()
    return processor, model


def _tomato_probabilities(image):
    import torch

    processor, model = _tomato_model()
    inputs = processor(images=image, return_tensors="pt")
    with torch.no_grad():
        scores = model(**inputs).logits[0].softmax(dim=0)
    return {TOMATO_LABELS[model.config.id2label[i]]: float(s) for i, s in enumerate(scores)}


@lru_cache(maxsize=4)
def _own_model(model_path, labels_path):
    import onnxruntime

    session = onnxruntime.InferenceSession(model_path, providers=["CPUExecutionProvider"])
    labels = json.loads(Path(labels_path).read_text(encoding="utf-8"))
    return session, labels


def _own_probabilities(image, model_dir):
    model_path = Path(model_dir) / "crop_model.onnx"
    labels_path = Path(model_dir) / "labels.json"
    if not (model_path.exists() and labels_path.exists()):
        return {}  # not trained yet: the app falls back to typed symptoms
    session, labels = _own_model(str(model_path), str(labels_path))
    input_name = session.get_inputs()[0].name
    output = session.run(None, {input_name: to_model_input(image)})[0][0]
    return dict(zip(labels, output.tolist()))


def diagnosis_state(suggestions):
    """Apply D-34's confidence and margin gates to ranked model suggestions."""
    if not suggestions:
        return "UNSUPPORTED"
    top1 = float(suggestions[0]["confidence"])
    top2 = float(suggestions[1]["confidence"]) if len(suggestions) > 1 else 0.0
    margin = top1 - top2
    if margin < AMBIGUOUS_MARGIN:
        return "AMBIGUOUS"
    if top1 < SUPPORTED_THRESHOLD:
        return "LOW_CONFIDENCE"
    return "SUPPORTED"


def diagnose(photo_bytes, crop, mock=False, model_dir=MODEL_DIR):
    """Return a D-34 state and up to three likely problems, best first.

    UNSUPPORTED is returned for a crop outside this model or when no model can
    produce suggestions. A dedicated non-leaf detector is not part of this model.
    mock=True gives a made-up reply for building the rest of the app.
    """
    image = load_photo(photo_bytes)
    if crop not in CROPS:
        return {"state": "UNSUPPORTED", "suggestions": [], "model_name": None}
    if mock:
        suggestions = top_matches(MOCK_PROBABILITIES, crop)
        model_name = "mock"
    else:
        # Record the model that actually produced a usable suggestion, not merely a model
        # file that is installed but does not contain this crop's labels.
        suggestions = top_matches(_own_probabilities(image, model_dir), crop)
        model_name = "crop_model.onnx" if suggestions else None
        # Our own model wins. The ready-made one covers tomato until ours includes it.
        if not suggestions and crop == "tomato":
            suggestions = top_matches(_tomato_probabilities(image), crop)
            if suggestions:
                model_name = f"{TOMATO_MODEL}@{TOMATO_REVISION}"
    return {
        "state": diagnosis_state(suggestions),
        "suggestions": suggestions,
        "model_name": model_name,
    }
