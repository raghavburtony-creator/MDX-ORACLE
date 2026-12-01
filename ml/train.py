"""Train our own photo model for tomato, chilli and cabbage.

    python train.py                          all three crops (use a GPU, e.g. Google Colab)
    python train.py --crops chilli cabbage   only these crops
    python train.py --epochs 1               quick check that everything runs
    python train.py --extra a b              also train on the photos in a/ and b/
    python train.py --model efficientnet_b2  a larger model

It downloads the photos, trains, tests on photos kept aside, and writes
models/crop_model.onnx and models/labels.json for diagnose.py.
An --extra folder holds one folder of .jpg photos per problem name. They are used
for training only, so check first that none of them is a test photo.

Photo sets (credit them in the README):
    tomato   PlantDoc, CC BY 4.0
    chilli   Mendeley wzc6r6w5w5, CC BY 4.0 (its description also says non-commercial)
    cabbage  Mendeley sjmgzhwrxv, CC BY 4.0 (original photos only)
"""

import argparse
import hashlib
import http.client
import io
import json
import os
import random
import shutil
import subprocess
import sys
import tempfile
import time
import urllib.error
import urllib.parse
import urllib.request
import zipfile
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path, PurePosixPath

from PIL import Image

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))

from diagnose import IMAGE_SIZE, load_photo  # noqa: E402

PLANTDOC = "https://github.com/pratikkayal/PlantDoc-Dataset.git"
PLANTDOC_COMMIT = "5467f6012d78d1c446145d5f582da6096f852ae8"
PLANTDOC_RAW = "https://raw.githubusercontent.com/pratikkayal/PlantDoc-Dataset"
CHILLI_ZIP = "https://data.mendeley.com/public-api/zip/wzc6r6w5w5/download/3"
CABBAGE_ZIP = "https://data.mendeley.com/public-api/zip/sjmgzhwrxv/download/1"

# The chilli and cabbage site refuses Python's default client name (error 403, code 1010).
CLIENT_NAME = "crop-photo-trainer/1.0"

# PlantDoc folder -> problem_id. It has only 2 spider mite photos, so they are left out.
TOMATO_FOLDERS = {
    "Tomato Early blight leaf": "tomato_early_blight",
    "Tomato Septoria leaf spot": "tomato_septoria_leaf_spot",
    "Tomato leaf": "tomato_healthy",
    "Tomato leaf bacterial spot": "tomato_bacterial_spot",
    "Tomato leaf late blight": "tomato_late_blight",
    "Tomato leaf mosaic virus": "tomato_mosaic_virus",
    "Tomato leaf yellow virus": "tomato_yellow_leaf_curl_virus",
    "Tomato mold leaf": "tomato_leaf_mold",
}

# PlantDoc training photos that show the same picture as a PlantDoc test photo
# (checked by eye, 1 Dec 2026). Trained on, they would make the test score too good.
PLANTDOC_TEST_COPIES = frozenset({
    "tomato_bacterial_spot/0069.jpg",
    "tomato_early_blight/0039.jpg",
    "tomato_late_blight/0055.jpg",
    "tomato_septoria_leaf_spot/0031.jpg",
    "tomato_septoria_leaf_spot/0042.jpg",
    "tomato_septoria_leaf_spot/0079.jpg",
    "tomato_septoria_leaf_spot/0120.jpg",
    "tomato_septoria_leaf_spot/0130.jpg",
    "tomato_yellow_leaf_curl_virus/0002.jpg",
    "tomato_yellow_leaf_curl_virus/0045.jpg",
    "tomato_yellow_leaf_curl_virus/0065.jpg",
})

MODELS = ("mobilenet_v3_large", "efficientnet_b2")


# ---------------------------------------------------------------- which photo is what

def cabbage_problem(path):
    """problem_id for a cabbage photo, or None for altered copies and anything else."""
    if "ORIGINAL_ALL_COMBINE" not in path:
        return None
    folder = PurePosixPath(path).parent.name.lower()
    for keyword, problem in (
        ("black_rot", "cabbage_black_rot"),
        ("downy", "cabbage_downy_mildew"),
        ("altenaria", "cabbage_alternaria_leaf_spot"),  # spelled this way in the dataset
        ("alternaria", "cabbage_alternaria_leaf_spot"),
        ("healthy", "cabbage_healthy"),
    ):
        if keyword in folder:
            return problem
    return None


def chilli_problem(path):
    """problem_id for a chilli photo, read from its class zip (not the dataset title)."""
    parts = path.lower().split("/")
    zips = [i for i, part in enumerate(parts) if part.endswith(".zip")]
    inside = "/".join(parts[zips[0]:]) if zips else path.lower()
    for keyword, problem in (
        ("anthracnose", "chilli_anthracnose"),
        ("cercospora", "chilli_cercospora_leaf_spot"),
        ("curl", "chilli_leaf_curl_virus"),
        ("fresh", "chilli_healthy"),
        ("healthy", "chilli_healthy"),
    ):
        if keyword in inside:
            return problem
    return None


def zip_images(zip_path, prefix=""):
    """Yield (path, read) for every photo in a zip, including zips inside it."""
    with zipfile.ZipFile(zip_path) as archive:
        for name in archive.namelist():
            lower = name.lower()
            if lower.endswith(".zip"):
                with tempfile.TemporaryDirectory() as folder:
                    inner = Path(folder, "inner.zip")
                    with archive.open(name) as source, open(inner, "wb") as target:
                        shutil.copyfileobj(source, target)
                    yield from zip_images(inner, f"{prefix}{name}/")
            elif lower.endswith((".jpg", ".jpeg", ".png")):
                yield f"{prefix}{name}", lambda name=name: archive.read(name)


def split(items, seed, test_share=0.2):
    """Keep a share of the photos aside for testing. Same seed, same split."""
    shuffled = sorted(items)
    random.Random(seed).shuffle(shuffled)
    count = round(len(shuffled) * test_share)
    return shuffled[count:], shuffled[:count]


def extra_photos(folders, known):
    """(path, problem_id) for every photo in DIR/<problem_id>/*.jpg.

    Stops on anything unexpected, so a wrong path can't quietly train on less.
    """
    items = []
    for folder in map(Path, folders):
        problems = sorted(p for p in folder.iterdir() if p.is_dir()) if folder.is_dir() else []
        if not problems:
            sys.exit(f"No photos found in {folder}")
        for problem in problems:
            if problem.name not in known:
                sys.exit(f"Unknown problem name: {problem}")
            paths = sorted(problem.glob("*.jpg"))
            if not paths:
                sys.exit(f"No photos found in {problem}")
            items += [(path, problem.name) for path in paths]
    return items


def training_items(found, crops, extra):
    """The photos to train on: those found, less copies of test photos, plus the extra ones."""
    items = found
    if "tomato" in crops:
        items = [(path, problem) for path, problem in found
                 if f"{problem}/{path.name}" not in PLANTDOC_TEST_COPIES]
        left_out = len(found) - len(items)
        if left_out != len(PLANTDOC_TEST_COPIES):
            sys.exit(f"Found {left_out} of the {len(PLANTDOC_TEST_COPIES)} copies of test "
                     "photos to leave out. Use a fresh --work folder.")
    return items + extra_photos(extra, {problem for _, problem in found})


# ---------------------------------------------------------------- download and prepare

def save_small(photo_bytes, path):
    """Save a smaller upright copy, so training is quick. False if unreadable."""
    try:
        image = load_photo(photo_bytes)
    except ValueError:
        return False
    image.thumbnail((512, 512), Image.BILINEAR)
    path.parent.mkdir(parents=True, exist_ok=True)
    image.save(path, quality=92)
    return True


def download(url, target, attempts=8, pause=5):
    """Save a web file. After a break, carry on from where it stopped and try again."""
    partial = Path(f"{target}.part")
    partial.parent.mkdir(parents=True, exist_ok=True)
    for attempt in range(1, attempts + 1):
        have = partial.stat().st_size if partial.exists() else 0
        headers = {"User-Agent": CLIENT_NAME}
        if have:
            headers["Range"] = f"bytes={have}-"
        try:
            request = urllib.request.Request(url, headers=headers)
            with urllib.request.urlopen(request, timeout=120) as response:
                if response.status != 206:  # the server sent the whole file again
                    have = 0
                expected = response.headers.get("Content-Length")
                with open(partial, "ab" if have else "wb") as file:
                    shutil.copyfileobj(response, file, length=1024 * 1024)
            if expected and partial.stat().st_size - have < int(expected):
                raise OSError("the connection closed early")
            partial.replace(target)
            return
        except (OSError, http.client.HTTPException) as error:
            if isinstance(error, urllib.error.HTTPError) and error.code == 416:
                partial.unlink(missing_ok=True)  # saved part doesn't fit: start again
            if attempt == attempts:
                raise OSError(
                    f"Download failed after {attempts} tries: {url}. "
                    "Run the same command again to continue."
                ) from error
            print(f"Download interrupted ({error}); trying again...")
            time.sleep(pause)


def prepare_tomato(work):
    """PlantDoc already separates training and test photos; keep its split."""
    clone = work / "PlantDoc"
    if not (clone / ".git").exists():
        subprocess.run(
            ["git", "clone", "--filter=blob:none", "--no-checkout", PLANTDOC, str(clone)],
            check=True,
        )

    def fetch(job):
        name, target = job
        if target.exists():  # already done in an earlier run
            return
        url = f"{PLANTDOC_RAW}/{PLANTDOC_COMMIT}/{urllib.parse.quote(name)}"
        raw = target.with_suffix(".raw")
        download(url, raw)
        save_small(raw.read_bytes(), target)
        raw.unlink()

    jobs = []
    for part in ("train", "test"):
        for folder, problem in TOMATO_FOLDERS.items():
            listing = subprocess.run(
                ["git", "-C", str(clone), "ls-tree", "-z", "--name-only",
                 PLANTDOC_COMMIT, f"{part}/{folder}/"],
                check=True, capture_output=True,
            ).stdout.decode("utf-8")
            for number, name in enumerate(filter(None, listing.split("\0")), start=1):
                jobs.append((name, work / "photos" / part / problem / f"{number:04}.jpg"))
    print(f"Downloading {len(jobs)} tomato photos...")
    with ThreadPoolExecutor(max_workers=16) as pool:
        list(pool.map(fetch, jobs))


def prepare_zip(work, crop, url, problem_of, seed=1):
    archive = work / f"{crop}.zip"
    if not archive.exists():
        print(f"Downloading {crop} photos (chilli is about 3 GB)...")
        download(url, archive)

    seen, photos = set(), {}
    staging = work / "staging" / crop
    for number, (path, read) in enumerate(zip_images(archive)):
        problem = problem_of(path)
        if problem is None:
            continue
        data = read()
        digest = hashlib.sha1(data).hexdigest()
        if digest in seen:  # the same file twice must not end up in train and test
            continue
        seen.add(digest)
        target = staging / problem / f"{number:05}.jpg"
        if save_small(data, target):
            photos.setdefault(problem, []).append(target)

    for problem, paths in photos.items():
        for part, chosen in zip(("train", "test"), split(paths, seed)):
            folder = work / "photos" / part / problem
            folder.mkdir(parents=True, exist_ok=True)
            for source in chosen:
                shutil.move(str(source), folder / source.name)


def prepare(work, crops):
    for crop in crops:
        marker = work / f"{crop}.ready"
        if marker.exists():
            continue
        if crop == "tomato":
            prepare_tomato(work)
        elif crop == "chilli":
            prepare_zip(work, crop, CHILLI_ZIP, chilli_problem)
        else:
            prepare_zip(work, crop, CABBAGE_ZIP, cabbage_problem)
        marker.touch()


# ---------------------------------------------------------------- train, test, export

def train(work, crops, epochs, output, extra=(), model_name=MODELS[0]):
    import torch
    from torch import nn
    from torch.utils.data import DataLoader, Dataset, WeightedRandomSampler
    from torchvision import models, transforms

    def photos(part):
        found = []
        for folder in sorted((work / "photos" / part).iterdir()):
            if folder.name.split("_")[0] in crops:
                found += [(path, folder.name) for path in sorted(folder.glob("*.jpg"))]
        return found

    train_items = training_items(photos("train"), crops, extra)
    test_items = photos("test")
    labels = sorted({problem for _, problem in train_items})
    for problem in labels:
        counts = [sum(p == problem for _, p in items) for items in (train_items, test_items)]
        print(f"{problem:<32} train {counts[0]:>5}   test {counts[1]:>4}")
    print(f"{len(labels)} problem names, {len(train_items)} training photos, "
          f"{len(test_items)} test photos, model {model_name}")

    # Evaluation must prepare photos exactly like diagnose.to_model_input.
    plain = transforms.Compose([
        transforms.Resize((IMAGE_SIZE, IMAGE_SIZE)),
        transforms.ToTensor(),
    ])
    varied = transforms.Compose([
        transforms.RandomResizedCrop(IMAGE_SIZE, scale=(0.6, 1.0)),
        transforms.RandomHorizontalFlip(),
        transforms.RandomVerticalFlip(),
        transforms.RandomRotation(25),
        transforms.ColorJitter(0.3, 0.3, 0.3, 0.03),
        transforms.ToTensor(),
    ])

    class Photos(Dataset):
        def __init__(self, items, transform):
            self.items, self.transform = items, transform

        def __len__(self):
            return len(self.items)

        def __getitem__(self, index):
            path, problem = self.items[index]
            image = load_photo(path.read_bytes())
            return self.transform(image), labels.index(problem)

    # Classes with few photos are shown more often.
    per_class = {p: sum(q == p for _, q in train_items) for p in labels}
    sampler = WeightedRandomSampler(
        [1 / per_class[p] for _, p in train_items], num_samples=len(train_items)
    )
    device = "cuda" if torch.cuda.is_available() else "cpu"
    print(f"Training on {device}")
    workers = 0 if os.name == "nt" else 2  # Windows cannot send this dataset to workers
    loader = DataLoader(Photos(train_items, varied), batch_size=32, sampler=sampler,
                        num_workers=workers)

    class Normalised(nn.Module):
        """The model plus the colour scaling it needs, so diagnose.py stays simple."""

        def __init__(self, network):
            super().__init__()
            self.network = network
            self.register_buffer("mean", torch.tensor([0.485, 0.456, 0.406]).view(1, 3, 1, 1))
            self.register_buffer("std", torch.tensor([0.229, 0.224, 0.225]).view(1, 3, 1, 1))

        def forward(self, x):
            return self.network((x - self.mean) / self.std)

    # Start from a model that already knows general pictures (transfer learning).
    # Every model in MODELS has .features and ends in .classifier[-1].
    network = getattr(models, model_name)(weights="DEFAULT")
    network.classifier[-1] = nn.Linear(network.classifier[-1].in_features, len(labels))
    model = Normalised(network).to(device)
    loss_of = nn.CrossEntropyLoss(label_smoothing=0.05)

    # First teach only the new last part, then adjust the whole model gently.
    warm_up = max(1, epochs // 4)
    for epoch in range(epochs):
        if epoch in (0, warm_up):
            frozen = epoch < warm_up
            for parameter in network.features.parameters():
                parameter.requires_grad = not frozen
            trainable = [p for p in model.parameters() if p.requires_grad]
            optimiser = torch.optim.AdamW(trainable, lr=1e-3 if frozen else 1e-4, weight_decay=0.01)
        model.train()
        if epoch < warm_up:
            network.features.eval()
        total = right = 0
        for images, targets in loader:
            images, targets = images.to(device), targets.to(device)
            scores = model(images)
            loss = loss_of(scores, targets)
            optimiser.zero_grad()
            loss.backward()
            optimiser.step()
            total += len(targets)
            right += (scores.argmax(1) == targets).sum().item()
        print(f"epoch {epoch + 1}/{epochs}: right on training photos {right / total:.0%}")

    exportable = nn.Sequential(model, nn.Softmax(dim=1)).cpu().eval()
    output.mkdir(parents=True, exist_ok=True)
    options = dict(input_names=["photo"], output_names=["probabilities"], opset_version=17)
    example = torch.zeros(1, 3, IMAGE_SIZE, IMAGE_SIZE)
    try:  # newer PyTorch: ask for the single-file exporter
        torch.onnx.export(exportable, example, str(output / "crop_model.onnx"), dynamo=False, **options)
    except TypeError:
        torch.onnx.export(exportable, example, str(output / "crop_model.onnx"), **options)
    (output / "labels.json").write_text(json.dumps(labels, indent=2), encoding="utf-8")
    write_training_hashes(train_items, output)
    return test_items


def write_training_hashes(train_items, output):
    """Write hashes for every image used in training, including all --extra folders.

    File paths are deliberately omitted: the manifest is safe to keep beside a model
    without exposing a teammate's local directory structure or filenames.
    """
    labels_by_hash = {}
    for path, problem in train_items:
        digest = hashlib.sha256(path.read_bytes()).hexdigest()
        labels_by_hash.setdefault(digest, set()).add(problem)

    if not labels_by_hash:
        raise ValueError("Cannot write a training hash manifest for an empty training set.")

    lines = ["# SHA-256  problem_id(s); file paths are intentionally omitted"]
    lines.extend(
        f"{digest}  {','.join(sorted(labels_by_hash[digest]))}"
        for digest in sorted(labels_by_hash)
    )
    destination = Path(output) / "training_images.sha256"
    destination.parent.mkdir(parents=True, exist_ok=True)
    destination.write_text("\n".join(lines) + "\n", encoding="utf-8")
    return destination


def report(test_items, output):
    """Test the saved model through diagnose(), the same way the app will use it."""
    from diagnose import diagnose

    rows = {}
    for path, problem in test_items:
        crop = problem.split("_")[0]
        names = [s["problem_id"] for s in diagnose(path.read_bytes(), crop, model_dir=output)["suggestions"]]
        row = rows.setdefault(problem, [0, 0, 0])
        row[0] += 1
        row[1] += names[:1] == [problem]
        row[2] += problem in names

    lines = [f"{'problem':<32}{'photos':>7}{'1st':>6}{'top 3':>7}"]
    for problem, (total, first, top3) in sorted(rows.items()):
        lines.append(f"{problem:<32}{total:>7}{first / total:>6.0%}{top3 / total:>7.0%}")
    text = "\n".join(lines)
    print("\nPhotos the model never trained on:\n" + text)
    (output / "accuracy.txt").write_text(text + "\n", encoding="utf-8")


def parse_arguments(argv=None):
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("--crops", nargs="+", default=["tomato", "chilli", "cabbage"],
                        choices=["tomato", "chilli", "cabbage"])
    parser.add_argument("--epochs", type=int, default=16)
    parser.add_argument("--work", type=Path, default=HERE / "data" / "training")
    parser.add_argument("--output", type=Path, default=HERE / "models")
    parser.add_argument("--extra", type=Path, nargs="+", default=[],
                        help="folders of <problem_id>/*.jpg photos, used for training only")
    parser.add_argument("--model", choices=MODELS, default=MODELS[0])
    return parser.parse_args(argv)


def main():
    arguments = parse_arguments()
    arguments.work.mkdir(parents=True, exist_ok=True)
    random.seed(1)
    prepare(arguments.work, arguments.crops)
    test_items = train(arguments.work, arguments.crops, arguments.epochs, arguments.output,
                       arguments.extra, arguments.model)
    report(test_items, arguments.output)


if __name__ == "__main__":
    main()
