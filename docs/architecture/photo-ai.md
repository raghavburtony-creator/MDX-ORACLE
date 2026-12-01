# Photo AI

> **Part of:** [Architecture spec](README.md) · **Sections:** A4 · **Implements:** [D-09](../decisions/stack.md), [D-13, D-34](../decisions/rules.md) · **Read with:** [user-flow.md](user-flow.md) (A3), [screens.md](screens.md) (A9), [ml/README.md](../../ml/README.md), [uml/05](../uml/05-sequence-photo.md)

**At a glance**

- **What it is:** How the photo AI names the problem (A4).
- **In plain words:** The model returns up to three possible problems plus a D-34 state based on confidence and the top-two margin. It never picks a product.
- **Related files:** [ml/README.md](../../ml/README.md) · [uml/05 photo](../uml/05-sequence-photo.md) · [photo-models.md (P6)](../research/photo-models.md) · [endpoints.md (A8)](endpoints.md) · [decisions: rules (D-13, Q-03)](../decisions/rules.md)

```mermaid
flowchart LR
  P["Leaf photo"] --> B["POST /api/diagnose"]
  B --> M["diagnose(): ONNX model on the VM"]
  M --> T["State + top 3 possible problems"]
  T --> F["Farmer confirms a possible problem"]
```

### Photo-state contract (D-34; issue #60)

```
diagnose(photo_bytes, crop) -> {
  "state": "SUPPORTED | LOW_CONFIDENCE | AMBIGUOUS | UNSUPPORTED",
  "suggestions": [{"problem_id": ..., "confidence": 0..1}],  # up to 3
  "model_name": "crop_model.onnx" or "model identifier@revision" or null
}
```

SUPPORTED requires top-1 ≥0.75 and a top-1/top-2 margin ≥0.15. AMBIGUOUS is margin <0.15 and takes precedence over LOW_CONFIDENCE. LOW_CONFIDENCE is top-1 <0.75 with a margin ≥0.15. UNSUPPORTED is currently returned for a crop outside the model or when no model can produce suggestions. It does not reliably reject unrelated/non-leaf photos because no validated leaf detector is integrated. The 0.75 and 0.15 thresholds are project assumptions, not validated universal cut-offs. D-37 adds a separate leaf-photo gate before the crop model (#106): a rejected photo is UNSUPPORTED and the crop model is not called. It is off (`LEAF_GATE_ENABLED`) until its held-out results pass; its model, cut-off and results are recorded here when #106 lands.

The evaluator reports top-1, top-3, unsupported rejection, expected calibration error (ECE) and per-crop results. `train.py` writes a path-free `training_images.sha256` manifest covering the exact training set, including `--extra` inputs; the evaluator checks this manifest plus any explicit `--training-dir` folders and aborts on hash overlap with training or the other evaluation set. **Limitation:** the current classifier has no separate leaf-vs-non-leaf detector, so it cannot reliably identify unrelated images as non-leaf; the rejection metric makes that gap visible but does not solve it. Farmer-facing copy is owned by #72 and is specified in [A3](user-flow.md) and [A9](screens.md).

## A4 Photo AI

Our own model: **MobileNetV3-Large**, transfer learning from ImageNet, 8 tomato classes (D-40), trained in Google Colab on 1 Dec 2026 with `ml/train.py` on 1,967 photos, exported to ONNX (`ml/models/`, about 17 MB). Details, problem names, data credits and limits are in `ml/README.md`.

```
diagnose(photo_bytes, crop) -> {"state": "...", "suggestions": [...], "model_name": "... or null"}  # up to 3
```

| Test (laptop, 69 PlantDoc tomato photos not found in its training photos) | Result |
|---|---|
| Right first time | 41 (59%) |
| Right in the top 3 | 56 (81%) |

Weak on mosaic virus and bacterial spot. It replaced the 28 Nov model after scoring 35 against 29 right first on the 59 photos neither had trained on ([ml/README.md](../../ml/README.md)). Chilli and cabbage get no photo suggestion (UNSUPPORTED). No insects, spider mites or target spot: those use typed symptoms.

The ready-made model wellCh4n is only a fallback when `ml/models` is missing; it scored 26 of 69 first time. Replacing our model means replacing the files in `ml/models`; keep a backup.

### Leaf-vs-non-leaf gate (issue #104)

A separate binary gate must run before crop diagnosis. Its inference wrapper is `ml/leaf_gate.py`; its manifest, provenance, split and evaluation contract is documented in [ml/LEAF_GATE_DATASET.md](../../ml/LEAF_GATE_DATASET.md). Missing model files raise an explicit unavailable error: the crop classifier must never be used as a substitute for leaf detection.

**Status of this implementation:** the wrapper, manifest validation and false-accept/false-reject metric helpers are added, but the team-labelled images have not yet been supplied. Therefore no detector has been trained, no threshold has been selected, no held-out performance can be reported. The live diagnosis path is wired to the gate behind `LEAF_GATE_ENABLED` (#106), which is off by default. These are required before issue #104's acceptance criteria can be marked complete. For the 4 December prototype the gate stays off (D-37, amended 1 Dec 2026): non-leaf photos are not reliably rejected, and the demo uses tomato leaf photos tested in advance.
