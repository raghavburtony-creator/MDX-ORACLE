"""Fail-closed ONNX inference wrapper for a separately trained leaf/non-leaf gate.

No model is shipped until issue #104 has a labelled, licensed dataset and held-out
evaluation. Callers must handle LeafGateUnavailableError rather than silently
falling back to the crop classifier.
"""
import json
from functools import lru_cache
from pathlib import Path

import numpy as np
from PIL import Image

from diagnose import IMAGE_SIZE, load_photo

MODEL_DIR = Path(__file__).resolve().parent / "models"
DEFAULT_THRESHOLD = 0.5


class LeafGateUnavailableError(RuntimeError):
    """The validated leaf gate has not been installed."""


@lru_cache(maxsize=2)
def _session(model_path):
    import onnxruntime
    return onnxruntime.InferenceSession(model_path, providers=["CPUExecutionProvider"])


def classify_leaf(photo_bytes, model_dir=MODEL_DIR, threshold=None):
    """Return (is_leaf, leaf_probability); never infer from the crop classifier.

    Model output contract: one row with [non_leaf_probability, leaf_probability].
    Threshold is read from leaf_gate.json unless explicitly supplied.
    """
    directory = Path(model_dir)
    model_path = directory / "leaf_gate.onnx"
    config_path = directory / "leaf_gate.json"
    if not model_path.is_file() or not config_path.is_file():
        raise LeafGateUnavailableError(
            "Leaf-photo gate is not trained/installed; do not run crop diagnosis."
        )
    config = json.loads(config_path.read_text(encoding="utf-8"))
    selected_threshold = float(config["threshold"] if threshold is None else threshold)
    if not 0.0 < selected_threshold < 1.0:
        raise ValueError("Leaf gate threshold must be between 0 and 1.")

    image = load_photo(photo_bytes, allowed_formats=("JPEG", "PNG", "WEBP"))
    image = image.resize((IMAGE_SIZE, IMAGE_SIZE), Image.Resampling.BILINEAR)
    array = np.asarray(image, dtype=np.float32) / 255.0
    tensor = array.transpose(2, 0, 1)[np.newaxis, ...]
    session = _session(str(model_path))
    output = session.run(None, {session.get_inputs()[0].name: tensor})[0]
    probabilities = np.asarray(output, dtype=np.float64)
    if probabilities.shape != (1, 2) or not np.isfinite(probabilities).all():
        raise RuntimeError("Leaf gate returned an invalid probability tensor.")
    if (probabilities < 0).any() or (probabilities > 1).any():
        raise RuntimeError("Leaf gate probabilities must be between 0 and 1.")
    if not np.isclose(probabilities.sum(), 1.0, atol=1e-3):
        raise RuntimeError("Leaf gate probabilities must sum to 1.")
    leaf_probability = float(probabilities[0, 1])
    return leaf_probability >= selected_threshold, leaf_probability
