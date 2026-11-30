# Leaf-gate dataset

Issue #104 adds the data contract and inference/evaluation scaffolding. **No trained
leaf-gate model is included yet.** Do not enable photo diagnosis through this gate
until a reviewed dataset has been collected, the model trained, and a genuinely
held-out evaluation reviewed.

## Accepted scope

A photo is in scope only when it contains an identifiable leaf from one of the
currently supported crops: tomato, chilli or cabbage. Out of scope: people,
animals, objects, scenery, food, non-leaf plant parts, and photos where no
supported-crop leaf can be identified. Multi-subject, heavily occluded, severely
blurred or otherwise uncertain examples should be labelled for manual review or
excluded from the first binary training set; do not silently label them as leaves.

## Suggested layout

Keep original images outside Git (the existing `ml/data/` ignore rule covers them):

```
ml/data/leaf-gate/
  images/
  manifest.jsonl
```

Each JSONL row records the image path, human-reviewed label (`leaf` or
`non_leaf`), source, exact licence/permission, capture_group, split, SHA-256
and reviewer. Example (replace every value with real evidence):

```json
{"path":"images/example.jpg","label":"leaf","source":"team capture","licence":"permission granted","capture_group":"plant-01-session-01","split":"train","sha256":"<sha256>","reviewed_by":"team reviewer"}
```

Do not copy this example as evidence. Record the actual source and permission for
each image. Do not include faces, personal details, or location metadata unless
necessary and consented.

## Split and leakage rules

Use distinct capture groups for train, validation and held-out sets. A capture
group should cover at least the same plant and capture session; for public data,
group by original source/collection where possible. Exact SHA-256 duplicates are
rejected. Near-duplicate review is still required because hashes do not detect
resized, cropped or recompressed copies. Never tune the threshold on held-out data.

Validate a manifest:

```bash
python ml/leaf_gate_data.py ml/data/leaf-gate/manifest.jsonl
```

The current validator is available as a Python function. Metrics must be computed
on the untouched held-out set and include leaf false-reject rate and non-leaf
false-accept rate, overall and by relevant subgroup/crop. Report counts with every
rate; a small sample is not evidence of reliable production performance.

## Model/runtime contract

The eventual ONNX file is `ml/models/leaf_gate.onnx`, accompanied by
`ml/models/leaf_gate.json` containing the empirically selected `threshold`.
The model must output two probabilities in this order:
`[non_leaf_probability, leaf_probability]`. Input preprocessing currently matches
the crop model's 224x224 RGB, channel-first float32 values in [0,1]. Verify this
against the actual exported model before release.

`ml/leaf_gate.py` fails closed with `LeafGateUnavailableError` if the model or
configuration is absent. It must never fall back to the crop classifier. The
existing diagnosis route is intentionally not wired to this untrained gate yet;
integration belongs with the validated model and the photo-state API contract.
