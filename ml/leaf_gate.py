"""Zero-shot CLIP leaf gate; runtime uses ONNX Runtime, NumPy and Pillow only.

The exporter stores text embeddings in leaf_gate.json. The backend never imports
PyTorch, open_clip or a tokenizer. A validation-tuned threshold is mandatory.
"""
import hashlib
import json
from functools import lru_cache
from pathlib import Path

import numpy as np
from PIL import Image

try:
    from .diagnose import IMAGE_SIZE, load_photo
except ImportError:  # Support the standalone ml/tests and script invocation layout.
    from diagnose import IMAGE_SIZE, load_photo

MODEL_DIR = Path(__file__).resolve().parent / "models"
CLIP_MEAN = np.asarray((0.48145466, 0.4578275, 0.40821073), dtype=np.float32)
CLIP_STD = np.asarray((0.26862954, 0.26130258, 0.27577711), dtype=np.float32)


class LeafGateUnavailableError(RuntimeError):
    """The validated leaf gate is not installed or has not been tuned."""


def clip_model_input(image):
    """Apply OpenAI CLIP's resize-short-edge, centre-crop and channel normalisation."""
    width, height = image.size
    if width <= 0 or height <= 0:
        raise ValueError("Photo has invalid dimensions.")
    scale = IMAGE_SIZE / min(width, height)
    resized_size = (max(IMAGE_SIZE, round(width * scale)),
                    max(IMAGE_SIZE, round(height * scale)))
    resized = image.resize(resized_size, Image.Resampling.BICUBIC)
    left = (resized.width - IMAGE_SIZE) // 2
    top = (resized.height - IMAGE_SIZE) // 2
    cropped = resized.crop((left, top, left + IMAGE_SIZE, top + IMAGE_SIZE))
    array = np.asarray(cropped, dtype=np.float32) / 255.0
    array = (array - CLIP_MEAN) / CLIP_STD
    return array.transpose(2, 0, 1)[np.newaxis, ...].astype(np.float32)


@lru_cache(maxsize=2)
def _session(model_path, model_mtime_ns, model_size):
    import onnxruntime
    return onnxruntime.InferenceSession(model_path, providers=["CPUExecutionProvider"])


@lru_cache(maxsize=2)
def _sha256_file(path):
    digest = hashlib.sha256()
    with Path(path).open("rb") as stream:
        for chunk in iter(lambda: stream.read(1024 * 1024), b""):
            digest.update(chunk)
    return digest.hexdigest()


@lru_cache(maxsize=2)
def _read_config(config_path, config_mtime_ns, model_path, model_mtime_ns, model_size):
    config = json.loads(Path(config_path).read_text(encoding="utf-8"))
    expected = config.get("model_sha256")
    if not isinstance(expected, str) or len(expected) != 64:
        raise LeafGateUnavailableError("Leaf gate model checksum is missing.")
    digest = _sha256_file(model_path)
    if digest != expected.lower():
        raise LeafGateUnavailableError("Leaf gate model checksum does not match its config.")
    if not isinstance(config.get("prompt_embeddings"), dict):
        raise LeafGateUnavailableError("Leaf gate prompt embeddings are missing.")
    for label in ("leaf", "non_leaf"):
        values = np.asarray(config["prompt_embeddings"].get(label), dtype=np.float32)
        if values.ndim != 2 or values.shape[0] < 1 or not np.isfinite(values).all():
            raise LeafGateUnavailableError(f"Leaf gate {label} prompt embeddings are invalid.")
    return config


def _leaf_score(image_embedding, prompt_embeddings, logit_scale):
    """Compare the image with the best leaf and non-leaf prompt, then softmax."""
    vector = np.asarray(image_embedding, dtype=np.float32).reshape(-1)
    norm = float(np.linalg.norm(vector))
    if not np.isfinite(vector).all() or not np.isfinite(norm) or norm <= 0:
        raise RuntimeError("Leaf gate returned an invalid image embedding.")
    vector = vector / norm
    scores = {}
    for label in ("leaf", "non_leaf"):
        prompts = np.asarray(prompt_embeddings[label], dtype=np.float32)
        if prompts.ndim != 2 or prompts.shape[1] != vector.size:
            raise RuntimeError("Leaf gate prompt embedding dimensions do not match the model.")
        norms = np.linalg.norm(prompts, axis=1, keepdims=True)
        if not np.isfinite(prompts).all() or (norms <= 0).any():
            raise RuntimeError("Leaf gate prompt embeddings are invalid.")
        prompts = prompts / norms
        scores[label] = float(np.max(prompts @ vector))
    scale = float(logit_scale)
    if not np.isfinite(scale) or scale <= 0:
        raise RuntimeError("Leaf gate logit scale is invalid.")
    logits = np.asarray([scores["non_leaf"], scores["leaf"]], dtype=np.float64) * scale
    logits -= logits.max()
    probabilities = np.exp(logits)
    probabilities /= probabilities.sum()
    return float(probabilities[1])


def validate_leaf_gate_model(model_dir=MODEL_DIR):
    """Verify model, checksum, prompt embeddings and validation threshold at startup."""
    directory = Path(model_dir)
    model_path = directory / "leaf_gate.onnx"
    config_path = directory / "leaf_gate.json"
    if not model_path.is_file() or not config_path.is_file():
        raise LeafGateUnavailableError("Enabled leaf-photo gate model/config is missing.")
    model_stat, config_stat = model_path.stat(), config_path.stat()
    config = _read_config(str(config_path), config_stat.st_mtime_ns, str(model_path),
                          model_stat.st_mtime_ns, model_stat.st_size)
    try:
        threshold = float(config["threshold"])
    except (KeyError, TypeError, ValueError) as error:
        raise LeafGateUnavailableError("Leaf gate threshold has not been tuned on validation data.") from error
    if not 0.0 < threshold < 1.0:
        raise LeafGateUnavailableError("Leaf gate validation threshold is invalid.")
    return True


def classify_leaf(photo_bytes, model_dir=MODEL_DIR, threshold=None):
    """Return (accepted_as_leaf, leaf_score); never use the crop model as a gate.

    An explicit threshold is for validation/tuning tools only. Production callers
    must use the threshold stored after validation tuning.
    """
    directory = Path(model_dir)
    model_path = directory / "leaf_gate.onnx"
    config_path = directory / "leaf_gate.json"
    if not model_path.is_file() or not config_path.is_file():
        raise LeafGateUnavailableError(
            "Leaf-photo gate is not exported/installed; do not run crop diagnosis."
        )
    model_stat, config_stat = model_path.stat(), config_path.stat()
    config = _read_config(str(config_path), config_stat.st_mtime_ns, str(model_path),
                          model_stat.st_mtime_ns, model_stat.st_size)
    configured_threshold = config.get("threshold")
    selected_threshold = configured_threshold if threshold is None else threshold
    if selected_threshold is None:
        raise LeafGateUnavailableError("Leaf gate threshold has not been tuned on validation data.")
    selected_threshold = float(selected_threshold)
    if not 0.0 < selected_threshold < 1.0:
        raise ValueError("Leaf gate threshold must be between 0 and 1.")

    image = load_photo(photo_bytes, allowed_formats=("JPEG", "PNG", "WEBP"))
    tensor = clip_model_input(image)
    session = _session(str(model_path), model_stat.st_mtime_ns, model_stat.st_size)
    output = session.run(None, {session.get_inputs()[0].name: tensor})[0]
    embedding = np.asarray(output, dtype=np.float32)
    if embedding.ndim != 2 or embedding.shape[0] != 1:
        raise RuntimeError("Leaf gate returned an invalid image embedding tensor.")
    score = _leaf_score(embedding[0], config["prompt_embeddings"],
                        config.get("logit_scale", 100.0))
    return score >= selected_threshold, score
