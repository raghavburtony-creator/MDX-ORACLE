"""Export frozen OpenAI CLIP ViT-B/32 image encoder and prompt embeddings.

Run only in the ML/export environment, never in the FastAPI server environment:
    python ml/export_leaf_gate.py --output-dir ml/models
The generated config has no threshold. Use tune_leaf_gate.py on labelled validation
photos before enabling inference. No model weights are committed by this script.
"""
import argparse
import hashlib
import json
from pathlib import Path

import torch
import torch.nn as nn
import torch.nn.functional as F

MODEL_NAME = "ViT-B-32"
PRETRAINED = "openai"
SOURCE_URL = "https://github.com/mlfoundations/open_clip"
OPEN_CLIP_LICENSE = "MIT"
WEIGHTS_LICENSE = "Verify the OpenAI CLIP weight terms for the selected checkpoint before redistribution."

PROMPTS = {
    "leaf": [
        "a close-up photo of a plant leaf",
        "a photo of a tomato leaf",
        "a photo of a chilli leaf",
        "a photo of a cabbage leaf",
        "a photo of a diseased plant leaf",
        "a photo of a green leaf on a plant",
        "a photo of a leaf in a field",
    ],
    "non_leaf": [
        "a photo of a person",
        "a photo of an animal",
        "a photo of a building",
        "a photo of a vehicle",
        "a photo of food",
        "a photo of a flower",
        "a photo of a document",
        "a photo of a landscape",
        "a photo of an everyday object",
        "a photo of soil",
        "a close-up photo of a hand",
        "a photo of fruit",
        "a photo of a pesticide sprayer",
        "a photo of farming tools",
        "a photo of the sky",
        "a photo of a plastic bag of pesticide",
    ],
}


class ImageEncoder(nn.Module):
    def __init__(self, model):
        super().__init__()
        self.model = model

    def forward(self, image):
        return self.model.encode_image(image)


def sha256_file(path):
    digest = hashlib.sha256()
    with Path(path).open("rb") as stream:
        for chunk in iter(lambda: stream.read(1024 * 1024), b""):
            digest.update(chunk)
    return digest.hexdigest()


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--output-dir", type=Path, default=Path("ml/models"))
    parser.add_argument("--opset", type=int, default=17)
    parser.add_argument("--int8", action="store_true",
                        help="try ONNX Runtime dynamic int8 weight quantisation")
    args = parser.parse_args()
    args.output_dir.mkdir(parents=True, exist_ok=True)

    try:
        import open_clip
    except ImportError as error:
        raise SystemExit("Install the pinned ML export requirements, including open_clip_torch.") from error

    model, _, _ = open_clip.create_model_and_transforms(MODEL_NAME, pretrained=PRETRAINED)
    model.eval()
    tokenizer = open_clip.get_tokenizer(MODEL_NAME)
    prompt_embeddings = {}
    with torch.no_grad():
        for label, prompts in PROMPTS.items():
            tokens = tokenizer(prompts)
            encoded = F.normalize(model.encode_text(tokens), dim=-1)
            prompt_embeddings[label] = encoded.cpu().tolist()

    model_path = args.output_dir / "leaf_gate.onnx"
    float_path = args.output_dir / "leaf_gate.float.onnx" if args.int8 else model_path
    wrapper = ImageEncoder(model).eval()
    example = torch.zeros(1, 3, 224, 224, dtype=torch.float32)
    with torch.no_grad():
        torch.onnx.export(
            wrapper, example, str(float_path), input_names=["image"],
            output_names=["image_embedding"], opset_version=args.opset,
            dynamic_axes={"image": {0: "batch"}, "image_embedding": {0: "batch"}},
            do_constant_folding=True, dynamo=False,
        )
    if args.int8:
        from onnxruntime.quantization import QuantType, quantize_dynamic
        quantize_dynamic(str(float_path), str(model_path), weight_type=QuantType.QInt8)
        float_path.unlink()

    config = {
        "architecture": MODEL_NAME,
        "pretrained": PRETRAINED,
        "quantization": "dynamic_int8" if args.int8 else "fp32",
        "source_url": SOURCE_URL,
        "code_license": OPEN_CLIP_LICENSE,
        "weights_license": WEIGHTS_LICENSE,
        "model_sha256": sha256_file(model_path),
        "input": {"size": 224, "layout": "NCHW", "colour": "RGB",
                  "normalisation": "CLIP mean/std", "resize": "bicubic short edge + centre crop"},
        "prompts": PROMPTS,
        "prompt_embeddings": prompt_embeddings,
        "logit_scale": float(model.logit_scale.detach().exp().cpu()),
        "threshold": None,
        "threshold_status": "NOT_TUNED",
    }
    config_path = args.output_dir / "leaf_gate.json"
    config_path.write_text(json.dumps(config, indent=2) + "\n", encoding="utf-8")
    print(json.dumps({
        "model": str(model_path),
        "model_sha256": config["model_sha256"],
        "model_bytes": model_path.stat().st_size,
        "config": str(config_path),
        "threshold": "NOT_TUNED",
    }, indent=2))


if __name__ == "__main__":
    main()
