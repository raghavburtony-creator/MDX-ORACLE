# Photo diagnosis

The photo model only **names the problem**. The farmer confirms it, and the database chooses the treatment and amount from FAREI's guide.

## For the backend (Python)

```python
from ml.diagnose import diagnose

diagnose(photo_bytes, "tomato")             # our model knows tomato only (D-40)
# {"state": "SUPPORTED", "suggestions": [{"problem_id": "tomato_early_blight", "confidence": 0.82}, ...], "model_name": "crop_model.onnx"}
diagnose(photo_bytes, "chilli", mock=True)  # made-up reply, no model needed
```

- Every valid photo reply has `state`, `suggestions` and `model_name`. The name identifies the model that actually produced a suggestion; it is null when no model returned one.
- `UNSUPPORTED` means the crop is outside the model or no model can return suggestions; ask for typed symptoms.
- `ValueError` means the file is not a readable photo.
- D-34 gates: `SUPPORTED` needs top-1 ≥0.75 and top-1/top-2 margin ≥0.15; `AMBIGUOUS` wins when margin <0.15; otherwise top-1 <0.75 is `LOW_CONFIDENCE`.
- The public backend upload accepts **JPEG, PNG and WebP only**, up to **8 MB**. GIF and BMP are not accepted by the API. The shared `load_photo()` default remains wider for local ML training and evaluation utilities; the backend passes its stricter allow-list explicitly.
- Install: `pip install -r ml/requirements.txt`

**Screen rules**
- Always let the farmer confirm, or say "none of these" and type symptoms.
- Ask for one leaf, close up, on a plain background (for example a sheet of paper).
- Don't treat `confidence` as proof. The ready-made model was often confident and wrong.

## Which model answers

1. `ml/models/crop_model.onnx` (ours), if it exists and knows the crop.
2. Otherwise, for tomato only, [wellCh4n/tomato-leaf-disease-classification-vit](https://huggingface.co/wellCh4n/tomato-leaf-disease-classification-vit) (Apache-2.0, about 340 MB, downloaded on first use).

## Train our model (Google Colab)

Open `train_colab.ipynb` in [Colab](https://colab.research.google.com), choose a T4 GPU and run all cells. When asked, upload `train.py`, `diagnose.py` and `run-a-photos.zip`: the folders `slif/` and `pakistan/`, each holding `<problem_id>/*.jpg`. It trains two tomato models (MobileNetV3-Large and EfficientNet-B2). Unzip `crop_model_a.zip` and `crop_model_b.zip` into `ml/candidates/<name>/`.

`train.py` options: `--extra <folder>` adds photos for training only (check first that none is a test photo); `--model` picks the model. It always leaves out 11 PlantDoc training photos that copy test photos.

## Choosing between models

We will train more models and keep the best one.

- To train on a computer, always pass `--output ml/candidates/<name>`. Without it, `train.py` **overwrites** the model in `ml/models/`.
- Don't commit `ml/candidates/`. Only the chosen model goes into `ml/models/`.
- Keep the problem names below: the database uses them. A new name also needs a database row.
- A model must take a 224×224 photo with values 0 to 1 and return probabilities. Anything else needs a change in `diagnose.py`.
- Compare on the same photos: right first time, right in the top 3, and how many answers at 75% or more are right. The tomato set has only 69 photos, so a gap of 2 or 3 means little.
- `train.py` writes `training_images.sha256` beside the model, covering every image used for training, including all `--extra` folders; it records hashes and labels, not local paths. `score_photos.py` checks that manifest automatically when present, as well as every `--training-dir` supplied. For older models without a manifest, repeat `--training-dir` for each directory passed to `train.py --extra`. It reports top-1, top-3, unsupported rejection, ECE and per-crop results. To score a candidate, copy its files (including the hash manifest) into `ml/models/`, run it, then undo with `git restore ml/models`.
- After choosing, copy the winner into `ml/models/` and update the accuracy figures here, in [photo-ai.md](../docs/architecture/photo-ai.md) (A4) and in the slides ([slides.md](../docs/research/slides.md), P7.1). Choose by Wednesday 2 December.

## Test on real photos

```
python ml/score_photos.py ml/data/training/photos/test \
  --training-dir ml/data/training/photos/train \
  --unsupported-dir ml/data/eval/non_leaf
```

Tests for the code: `python -m pytest ml/tests`

## State contract and evaluation

The backend returns one envelope: `{"state": "...", "suggestions": [...], "model_name": "... or null"}`. Each suggestion still contains the raw model confidence; scores are not rescaled after crop filtering (Q-03). The model name is the ONNX filename or the ready-made model identifier and fixed revision. The 0.75 confidence and 0.15 margin thresholds are project assumptions, not universal guarantees.

The evaluator requires separate training and labelled held-out folders; a known non-leaf / unsupported folder is optional. It aborts if a SHA-256 image hash appears in any supplied training source or the model's training manifest, or if the two evaluation sets overlap. The manifest is generated from the exact `train_items` used by `train.py`, including `--extra`; older models without it need one `--training-dir` option for each training source. The unsupported rejection figure is the current classifier's measured state output on those photos, not proof of leaf detection. Without `--unsupported-dir`, the report explicitly says NOT MEASURED. Do not put private farmer photos in Git. Run the command above after downloading and preparing the datasets with `ml/train.py`.

**Known limitation:** there is no dedicated leaf-vs-non-leaf detector in this model. The state machine can reject a crop outside the model or an empty model result, but it cannot reliably recognise an unrelated image as non-leaf. The non-leaf rejection score therefore measures the current limitation; do not claim non-leaf detection is solved. A separate detector and a curated non-leaf set are still needed for that acceptance criterion.

## Problem names

The database must use exactly these `problem_id`s. "Page" is the FAREI Guide Agricole 2019 printed page.

| problem_id | App shows | Page |
|---|---|---|
| tomato_early_blight | Treatments | 435-436 |
| tomato_late_blight | Treatments for a disease already there (no crop age question) | 436 |
| tomato_bacterial_spot | Treatments | 434-435 |
| tomato_spider_mites (ready-made model only) | Treatments | 431-433 |
| tomato_mosaic_virus, tomato_yellow_leaf_curl_virus | Advice, no spray | 436-437 |
| tomato_leaf_mold, tomato_septoria_leaf_spot, tomato_target_spot (last: ready-made only) | "No FAREI treatment listed. Contact FAREI." | not in tomato chapter |
| chilli_anthracnose | FAREI's advice (a visible attack is hard to control) and "Contact FAREI" | 371-372 |
| chilli_cercospora_leaf_spot ("taches brunes") | Treatments | 371-372 |
| chilli_leaf_curl_virus | Advice, no spray. FAREI doesn't name "leaf curl": team to confirm | 372 |
| cabbage_alternaria_leaf_spot ("taches noires") | Treatments | 171-172 |
| cabbage_black_rot ("nervation noire") | Treatments | 171-172 |
| cabbage_downy_mildew | Treatments | 171-172 |
| tomato_healthy, chilli_healthy, cabbage_healthy | No spray | |

Never show a different problem's treatment because the real one has none. Every treatment still goes through the banned and phase-out filter.

The model in `ml/models/` names only tomato problems (D-40). The chilli and cabbage names above are kept for later.

## Photos used for training

The model in `ml/models/` (1 December 2026) was trained on 1,967 tomato photos:

| Source | Licence | Photos used | Note |
|---|---|---|---|
| [PlantDoc](https://github.com/pratikkayal/PlantDoc-Dataset), Singh et al. 2020 | CC BY 4.0 | 664 | Photos from the internet; no spider mites. 11 copies of test photos left out |
| [SLIF-Tomato](https://www.kaggle.com/datasets/romiyalgeorge/slif-tomato-dataset), Sri Lanka | CC BY 4.0 | 822 | Original photos only, resized. The authors require the paper below to be cited |
| [Tomato Leaf Disease Classification Dataset in Pakistan](https://data.mendeley.com/datasets/3mbnb82mxd) (version 2, doi:10.17632/3mbnb82mxd.2), Mohammad Naeem Malik, Syed Hashir Ali, Hamid Ali | CC BY 4.0 | 481 | Original photos only, resized; copies and test-photo matches removed |

SLIF-Tomato citation: George, R., Thuseethan, S., Ragel, R.G., Pakeerathan, K., Sivalingam, V. and Mithuran, T., 2026. SLIF-Tomato: Inverted Residual Convolutional Block Attention Module for In-field Tomato Leaf Disease Recognition. Neural Computing and Applications, 38(13), p.554. [Article](https://link.springer.com/article/10.1007/s00521-026-12271-0)

SLIF supplies most early blight (513 of 665) and mosaic virus (198 of 242) photos, with repeated shots of the same scenes.

The first model (28 November) also used chilli ([Mendeley wzc6r6w5w5](https://data.mendeley.com/datasets/wzc6r6w5w5), Biswas, Hossain, Hasan, CC BY 4.0; its description also says non-commercial) and cabbage ([Mendeley sjmgzhwrxv](https://data.mendeley.com/datasets/sjmgzhwrxv), Ayawli et al., CC BY 4.0) photos. `train.py` can still use them.

## Test results

### Ready-made tomato model (28 Nov 2026)
PlantDoc test photos, which are not its training set:

| Problem | Photos | Right first | In top 3 |
|---|---|---|---|
| Early blight | 9 | 7 | 9 |
| Late blight | 10 | 8 | 10 |
| Septoria leaf spot | 11 | 7 | 11 |
| Yellow leaf curl virus | 6 | 3 | 4 |
| Leaf mold | 6 | 1 | 3 |
| Bacterial spot | 9 | 0 | 2 |
| Healthy | 8 | 0 | 0 |
| Mosaic virus | 10 | 0 | 0 |
| **All** | **69** | **26** | **39** |

- On 100 of its own validation photos it got all 100 right, so our code loads and uses it correctly.
- On real photos, of 52 answers at 75% confidence or more only 23 were right.
- All 8 healthy leaves were called a disease or virus.
- Spider mites and target spot were not tested.

### Our model (trained 1 Dec 2026, MobileNetV3-Large, 16 rounds, tomato only)
69 PlantDoc test photos, none of them found in its training photos, run on a laptop with `python ml/score_photos.py ml/data/tomato_test`:

| Problem | Photos | Right first | In top 3 |
|---|---|---|---|
| Early blight | 9 | 5 | 7 |
| Late blight | 10 | 8 | 10 |
| Septoria leaf spot | 11 | 10 | 11 |
| Yellow leaf curl virus | 6 | 4 | 5 |
| Leaf mold | 6 | 3 | 4 |
| Bacterial spot | 9 | 2 | 5 |
| Healthy | 8 | 6 | 6 |
| Mosaic virus | 10 | 3 | 8 |
| **All** | **69** | **41** | **56** |

Of 29 answers at 75% confidence or more, 24 were right; below 75%, 17 of 40.

`accuracy.txt` in `ml/models/` comes from the Colab run, which scores resized copies of the same photos: 42 of 69 right first.

Our model covers tomato, so the ready-made tomato model is not used and the server needs neither `torch` nor `transformers`.

### Compared with the first model (28 Nov 2026)
On 1 December, 10 of the 69 test photos were found among the first model's PlantDoc training photos, so its earlier figures (36 of 69 first, 24 of 30 at 75% or more) were too good. On the other 59, which no model here trained on:

| Measure | First model | Current model | Larger model tried (EfficientNet-B2) |
|---|---|---|---|
| Right first | 29 | **35** | 29 |
| In top 3 | 47 | **48** | 44 |
| Right at 75% confidence or more | 18 of 24 | **21 of 24** | 16 of 23 |

Early blight (6 to 5 of 9 right first) and bacterial spot (2 to 1 of 6) got slightly worse. The model was chosen on these same 59 photos, so its lead is a little optimistic.

## Limits
- Leaf diseases only: no insects, no fruit. Our model has no spider mites or target spot: use typed symptoms.
- There is no dedicated leaf-vs-non-leaf detector yet; a non-leaf image can still receive a disease suggestion. The rejection evaluation measures this limitation but does not remove it.
- The test set is small and not from Mauritius, and no plant disease expert has checked the labels.
- Mosaic virus and bacterial spot are still weak.

## Leaf-vs-non-leaf gate (issue #104)

The separate gate's implementation and dataset requirements are in [LEAF_GATE_DATASET.md](LEAF_GATE_DATASET.md). The inference wrapper expects `models/leaf_gate.onnx` and `models/leaf_gate.json`; if either is missing it raises `LeafGateUnavailableError`. It never treats a crop-classifier prediction as proof that the input is a leaf.

The team dataset has not yet been supplied, so **there is no trained gate, selected threshold, held-out score, or production integration in this change**. Do not claim non-leaf rejection is validated until those items are completed. The manifest validator can be run with:

```bash
python ml/leaf_gate_data.py ml/data/leaf-gate/manifest.jsonl
```

## Zero-shot leaf gate (issue #106; not yet enabled)

The next issue adds a separate frozen CLIP ViT-B/32 image encoder. The exporter
writes an ONNX image encoder and precomputed leaf/non-leaf text embeddings;
the request path uses only ONNX Runtime, NumPy and Pillow. It does not load
PyTorch or a tokenizer. See [LEAF_GATE_DATASET.md](LEAF_GATE_DATASET.md) for the
dataset contract, export, threshold selection and deployment steps.

Export with `python ml/export_leaf_gate.py --output-dir ml/models`. The exported
config deliberately has no threshold. Supply a reviewed manifest and run
`python ml/tune_leaf_gate.py ml/data/leaf-gate/manifest.jsonl` to select one
using validation data only. After freezing it, run the same command with
`--evaluate-held-out` to produce the held-out report once.

**Current status (#106):** the exporter, ONNX inference path,
validation/held-out reporting scripts and backend route integration are present.
The route remains disabled by default. The team dataset has not yet been
supplied, so no threshold or held-out score is available. The ONNX model has not
been exported or measured on the VM; size, RAM and latency are unknown. Keep
`LEAF_GATE_ENABLED` off until the dataset evaluation, model licence review and
deployment checks pass.
