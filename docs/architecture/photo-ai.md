# Photo AI

> **Part of:** [Architecture spec](README.md) · **Sections:** A4 · **Implements:** [D-09](../decisions/stack.md), [D-13, D-34](../decisions/rules.md) · **Read with:** [user-flow.md](user-flow.md) (A3), [screens.md](screens.md) (A9), [ml/README.md](../../ml/README.md), [uml/05](../uml/05-sequence-photo.md)

**At a glance**

- **What it is:** How the photo AI names the problem (A4).
- **In plain words:** The current model returns up to three suggestions with confidence only; D-34's explicit states and margin rule are planned under #60. It never picks a product.
- **Related files:** [ml/README.md](../../ml/README.md) · [uml/05 photo](../uml/05-sequence-photo.md) · [photo-models.md (P6)](../research/photo-models.md) · [endpoints.md (A8)](endpoints.md) · [decisions: rules (D-13, Q-03)](../decisions/rules.md)

```mermaid
flowchart LR
  P["Leaf photo"] --> B["POST /api/diagnose"]
  B --> M["diagnose(): ONNX model on the VM"]
  M --> T["Top 3 problems + score"]
  T --> C{"Current prototype: score >= 75%?"}
  C -->|no| W["Not sure warning"]
  C -->|yes| F["Farmer confirms"]
  W --> F
  T -.-> S["Planned D-34 state + margin gate (#60)"]
  S -.-> F
```

### Planned photo-state contract (D-34; implementation issue #60)

The current signature remains:

```
diagnose(photo_bytes, crop) -> [{"problem_id": ..., "confidence": 0..1}]  # up to 3; no state field yet
```

Issue #60 changes the response to include a state on every photo diagnosis. SUPPORTED requires top-1 ≥0.75 and a top-1/top-2 margin ≥0.15. AMBIGUOUS is margin <0.15 and takes precedence over LOW_CONFIDENCE when both conditions apply. LOW_CONFIDENCE is top-1 <0.75 with a margin ≥0.15. UNSUPPORTED is a non-leaf image or a crop outside the model. The thresholds are assumptions and must be evaluated, not presented as universal confidence guarantees.

The implementation also needs a held-out evaluation with no image-hash overlap against training. Report top-1, top-3, unsupported rejection, expected calibration error (ECE) and per-crop results. Farmer-facing copy is owned by #72 and is specified in [A3](user-flow.md) and [A9](screens.md).

## A4 Photo AI

Our own model: **MobileNetV3-Large**, transfer learning from ImageNet, 16 classes for tomato, chilli and cabbage, trained in Google Colab on 28 Nov 2026 with `ml/train.py`, exported to ONNX (`ml/models/`, about 17 MB). Details, problem names, data credits and limits are in `ml/README.md`.

```
diagnose(photo_bytes, crop) -> [{"problem_id": ..., "confidence": 0..1}]   # up to 3; [] if no model
```

| Test (laptop, 69 PlantDoc tomato photos not trained on) | Result |
|---|---|
| Right first time | 36 (52%) |
| Right in the top 3 | 56 (81%) |

Weak on mosaic virus, bacterial spot and healthy leaves. Chilli scored 99-100% only on photos from its training collection, so don't quote it as real-world accuracy. Cabbage test sets are very small. No insects, spider mites or target spot: those use typed symptoms.

The ready-made model wellCh4n is only a fallback when `ml/models` is missing; it scored 26 of 69 first time. Replacing our model means replacing the files in `ml/models`; keep a backup.


### Leaf-vs-non-leaf gate (issue #104)

A separate binary gate must run before crop diagnosis. Its inference wrapper is `ml/leaf_gate.py`; its manifest, provenance, split and evaluation contract is documented in [ml/LEAF_GATE_DATASET.md](../../ml/LEAF_GATE_DATASET.md). Missing model files raise an explicit unavailable error: the crop classifier must never be used as a substitute for leaf detection.

**Implementation status (PRs #105 and #106):** #105 adds the manifest validator and fail-closed wrapper. #106 adds the frozen CLIP ViT-B/32 export path, ONNX image-embedding inference, precomputed prompt embeddings and validation threshold/evaluation scripts. The backend route is now wired behind LEAF_GATE_ENABLED (default false). A rejected photo returns UNSUPPORTED without invoking the crop classifier; an enabled but unavailable gate is demo-marked in development and blocks production startup. The team-labelled photos have not yet been supplied, so no threshold or held-out performance is available. Keep the setting off until evaluation, model-licence review and VM resource checks pass.
