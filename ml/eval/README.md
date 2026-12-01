# Held-out photo evaluation

The ml/score_photos.py script evaluates the active ONNX model without mixing training images into the test set.

## Prepare the folders

1. Run the existing data preparation / training workflow so `ml/data/training/photos/train/` and `ml/data/training/photos/test/` exist. A successful `train.py` run writes `training_images.sha256` beside the model; it records every training image, including photos from every `--extra` folder, without recording local paths. When training a candidate only, use an output under `ml/candidates/` so the production model is not overwritten.
2. Create ml/data/eval/non_leaf/ locally and place a curated, labelled set of non-leaf / unsupported photos there. Keep these files out of Git unless their licence explicitly permits redistribution.
3. Run:

```sh
python ml/score_photos.py ml/data/training/photos/test \
  --training-dir ml/data/training/photos/train \
  --unsupported-dir ml/data/eval/non_leaf
```

The labelled test folder uses the class-folder names in score_photos.py. The non-leaf folder may contain nested folders; its labels are not used because every image is expected to be rejected.

## Safeguards and reported metrics

The evaluator computes SHA-256 hashes for every image in the labelled held-out and non-leaf folders. It checks those hashes against every `--training-dir` supplied and, when present, the `training_images.sha256` manifest beside the active model. The training manifest is emitted by `train.py` from the exact `train_items` list, so it includes every `--extra` source as well as the prepared training split. The scorer automatically uses `ml/models/training_images.sha256`; pass `--training-hashes` to select another manifest. It exits before inference if an exact image appears in more than one set. It reports top-1 accuracy, top-3 accuracy, unsupported rejection rate, 10-bin top-1 expected calibration error (ECE), and per-crop top-1 / top-3 results.

The chilli and cabbage split in `train.py` first removes duplicate source-file bytes, then makes a deterministic 80/20 split. The tomato PlantDoc source already separates train/ and test/. For older models that do not have a `training_images.sha256` manifest, repeat `--training-dir` for each folder supplied to `train.py --extra`; otherwise the check covers only the prepared training folder. Hashes detect exact byte copies, not resized, cropped or recompressed near-duplicates: check added photos against the test photos before training.

## Important limitation

The current MobileNet classifier has no separate leaf-vs-non-leaf detector. Its four-state rule can return UNSUPPORTED for a crop outside the model or when no model can produce suggestions, but it cannot reliably recognise an unrelated image as non-leaf. If `--unsupported-dir` is supplied, the reported rejection rate measures the current classifier's actual state outputs on those labelled images; a low (including zero) rate is an honest result, not evidence that detection works. The directory is optional, and without it the report says NOT MEASURED. A dedicated detector and a representative, separately held-out non-leaf dataset are needed before claiming that non-leaf photos are reliably rejected.

No evaluation result is recorded here because the image datasets are not committed to the repository and this change environment could not download or run them. Record the actual date, command and complete output here after running locally; never invent results.
