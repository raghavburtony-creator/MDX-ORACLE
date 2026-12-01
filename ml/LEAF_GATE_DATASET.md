# Leaf-gate dataset and model

Issue #104 supplies the data contract and validation scaffolding. Issue #106 adds a
frozen CLIP ViT-B/32 export path and ONNX-only inference. No trained/validated
production gate is included yet. Do not enable photo diagnosis through this gate
until team photos have been reviewed, the threshold has been selected on validation,
and held-out results have been recorded.

## Accepted scope

A photo is in scope only when it contains an identifiable leaf from one of the
currently supported crops: tomato, chilli or cabbage. Out of scope: people,
animals, objects, scenery, food, non-leaf plant parts, and photos where no
supported-crop leaf can be identified. Multi-subject, heavily occluded, severely
blurred or otherwise uncertain examples should be labelled for manual review or
excluded from the first binary evaluation set; do not silently label them as leaves.

## Dataset layout and manifest

Keep original images outside Git (the existing ml/data ignore rule covers them):

```
ml/data/leaf-gate/
  images/
  manifest.jsonl
```

Each JSONL row records the image path, human-reviewed label (leaf or non_leaf),
source, exact licence/permission, capture_group, split, SHA-256, reviewer and
crop context (tomato, chilli or cabbage). For non-leaf images, crop is the crop
selected by the person submitting the photo; this allows false accepts to be
reported per crop as well as false rejects.

```json
{"path":"images/example.jpg","label":"leaf","crop":"tomato","source":"team capture","licence":"permission granted","capture_group":"plant-01-session-01","split":"train","sha256":"<sha256>","reviewed_by":"team reviewer"}
```

Do not copy this example as evidence. Record the actual source and permission for
each image. Do not include faces, personal details, or location metadata unless
necessary and consented.

Validate the manifest before scoring:

```bash
python ml/leaf_gate_data.py ml/data/leaf-gate/manifest.jsonl
```

The validator rejects invalid labels/splits, missing or malformed files, path
traversal, incorrect SHA-256 values, duplicate hashes and capture groups shared
between splits. Hashes do not detect resized, cropped or recompressed near-duplicates;
a human must review those too.

## CLIP export and runtime

The exporter uses the frozen OpenAI CLIP ViT-B/32 checkpoint through
open_clip_torch==2.32.0. It exports only the image encoder to ONNX and computes
the text prompt embeddings in the export environment. The backend requires only
ONNX Runtime, NumPy and Pillow; it does not load PyTorch, a tokenizer or CLIP
weights at request time.

```bash
python ml/export_leaf_gate.py --output-dir ml/models --int8
```

The generated files are ml/models/leaf_gate.onnx and ml/models/leaf_gate.json.
The --int8 option attempts ONNX Runtime dynamic int8 weight quantisation; compare
the quantised and FP32 variants on the VM rather than assuming the smaller model
is accurate or fast enough.
The JSON records prompts, prompt embeddings, model SHA-256, preprocessing,
checkpoint and licence notes. The ONNX model is not committed by this script.
If it exceeds the repository's 50 MB guideline, distribute it through the
deployment download step with its SHA-256 pinned; never commit a large model
artifact just to make local inference work.

Preprocessing is CLIP's RGB resize-short-edge to 224 px with bicubic interpolation,
centre crop, then channel normalisation with CLIP mean/std. Prompt embeddings are
stored in the JSON; runtime computes cosine similarities and a two-class softmax.
The threshold is deliberately written as null by the exporter. Inference refuses
to run until the validation tuner writes an empirical threshold.

The exporter records the open_clip code licence as MIT. The selected checkpoint's
weight redistribution terms still need explicit confirmation before distributing
the ONNX file. Do not treat the code licence as the weights licence.

## Threshold selection and evaluation

Use distinct capture groups for train, validation and held-out sets. The required
collection target in #106 is at least 100 validation and 100 held-out leaf photos
across the three crops, plus at least 100 validation and 100 held-out non-leaf
photos captured by the team in Mauritius (no faces). Use team phone photos in
real field light where possible. Record the true source, licence/permission and
reviewer for every image.

```bash
# Select the threshold from validation only; writes it to leaf_gate.json
python ml/tune_leaf_gate.py ml/data/leaf-gate/manifest.jsonl

# After the threshold has been frozen, produce the held-out report
python ml/tune_leaf_gate.py ml/data/leaf-gate/manifest.jsonl --evaluate-held-out
```

The current selection rule maximises balanced accuracy on validation and prefers
the higher threshold on ties. The held-out split does not influence threshold
selection. Run the held-out report once after the threshold has been frozen and
retain the report with the PR. It includes leaf false-reject rate per supported
crop, overall non-leaf false-accept rate, counts and ROC AUC. If a class or crop
has no examples, its rate is reported as unavailable rather than zero.

Do not describe 0 false accepts among 100 non-leaf examples as a zero population
risk. At 95% confidence, the rule-of-three approximation is that the underlying
false-accept rate is likely below 3%.

## Runtime contract and remaining work

The ONNX model returns an image embedding; the JSON contains normalised prompt
embeddings for leaf and non_leaf. ml/leaf_gate.py verifies the model SHA-256,
uses CLIP preprocessing, and fails closed if model/config/checksum/threshold is
missing or invalid. It never falls back to the crop classifier.

The backend integration is now present behind LEAF_GATE_ENABLED (default false).
When enabled, the backend calls the gate before diagnose(); a rejected image
returns UNSUPPORTED without calling the crop model. A missing or failing gate
produces a visibly marked demo response in development and blocks production
startup. If an enabled gate fails during a production request, the route returns
503 and does not run crop diagnosis. PR #103 has merged the D-34 state contract.
Model size, peak RAM and CPU latency must still be measured on the actual Always
Free VM before enabling the feature. No held-out results or VM measurements are
claimed by this change.
