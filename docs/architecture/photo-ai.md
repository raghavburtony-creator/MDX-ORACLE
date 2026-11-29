# Photo AI

> **Part of:** [Architecture spec](README.md) · **Sections:** A4 · **Implements:** [D-09](../decisions/stack.md), [D-13](../decisions/rules.md) · **Read with:** [ml/README.md](../../ml/README.md) (details, problem names, results), [uml/05](../uml/05-sequence-photo.md)

**At a glance**

- **What it is:** How the photo AI names the problem (A4).
- **In plain words:** Our own small model looks at one leaf photo and returns up to three likely problems with a score; below 75% the screen warns "Not sure". It never picks a product.
- **Related files:** [ml/README.md](../../ml/README.md) · [uml/05 photo](../uml/05-sequence-photo.md) · [photo-models.md (P6)](../research/photo-models.md) · [endpoints.md (A8)](endpoints.md) · [decisions: rules (D-13, Q-03)](../decisions/rules.md)

```mermaid
flowchart LR
  P["Leaf photo"] --> B["POST /api/diagnose"]
  B --> M["diagnose(): ONNX model on the VM"]
  M --> T["Top 3 problems + score"]
  T --> C{"Score >= 75%?"}
  C -->|no| W["Not sure warning"]
  C -->|yes| F["Farmer confirms"]
  W --> F
```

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
