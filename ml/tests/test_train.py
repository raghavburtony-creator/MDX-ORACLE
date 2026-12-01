import io
import zipfile

import pytest

import train as t


@pytest.mark.parametrize(
    "path, problem",
    [
        ("a.zip/ORIGINAL_ALL_COMBINE_CABBAGE_DISEASES/Cabbage - Black_rot/1.jpg", "cabbage_black_rot"),
        ("a.zip/ORIGINAL_ALL_COMBINE_CABBAGE_DISEASES/Cabbage - Healthy/1.jpg", "cabbage_healthy"),
        ("a.zip/ORIGINAL_ALL_COMBINE_CABBAGE_DISEASES/Cabbage downy mildew - Original/1.jpeg", "cabbage_downy_mildew"),
        ("a.zip/ORIGINAL_ALL_COMBINE_CABBAGE_DISEASES/Cabbage_Altenaria_spot/1.jpg", "cabbage_alternaria_leaf_spot"),
    ],
)
def test_cabbage_original_folders_map_to_problems(path, problem):
    assert t.cabbage_problem(path) == problem


def test_cabbage_altered_copies_are_left_out():
    assert t.cabbage_problem("a.zip/augmented_rotation.zip/Cabbage - Black_rot/1.jpg") is None


@pytest.mark.parametrize(
    "path, problem",
    [
        ("Chili Dataset/Anthracnose.zip/Anthracnose/1.jpg", "chilli_anthracnose"),
        ("Chili Dataset/Cercospora Leaf Spot.zip/1.jpg", "chilli_cercospora_leaf_spot"),
        ("Chili Dataset/Leaf Curl Disease.zip/x/1.jpg", "chilli_leaf_curl_virus"),
        ("Chili Dataset/Fresh Leaf.zip/1.jpg", "chilli_healthy"),
    ],
)
def test_chilli_class_zips_map_to_problems(path, problem):
    assert t.chilli_problem(path) == problem


def test_chilli_ignores_words_in_the_dataset_title():
    title = "Chili Dataset of Anthracnose and Healthy Leaves"
    assert t.chilli_problem(f"{title}/Leaf Curl Disease.zip/1.jpg") == "chilli_leaf_curl_virus"


def photo_files(root, *names):
    for name in names:
        path = root / name
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_bytes(b"photo")
    return root


def plantdoc_items(folder):
    """Training photos as train() finds them: the copies of test photos and two others."""
    names = sorted(t.PLANTDOC_TEST_COPIES) + [
        "tomato_healthy/0001.jpg",
        "tomato_early_blight/0001.jpg",
    ]
    return [(folder / name, name.split("/")[0]) for name in names]


def test_the_eleven_copies_of_test_photos_are_never_trained_on(tmp_path):
    assert len(t.PLANTDOC_TEST_COPIES) == 11
    items = t.training_items(plantdoc_items(tmp_path), ["tomato"], [])
    assert items == [
        (tmp_path / "tomato_healthy/0001.jpg", "tomato_healthy"),
        (tmp_path / "tomato_early_blight/0001.jpg", "tomato_early_blight"),
    ]


def test_training_stops_if_a_listed_copy_is_not_there(tmp_path):
    found = plantdoc_items(tmp_path)[1:]
    with pytest.raises(SystemExit, match="test photo"):
        t.training_items(found, ["tomato"], [])


def test_the_tomato_list_is_not_needed_without_tomato(tmp_path):
    found = [(tmp_path / "chilli_healthy/00001.jpg", "chilli_healthy")]
    assert t.training_items(found, ["chilli"], []) == found


def test_extra_photos_are_added_to_the_training_photos(tmp_path):
    first = photo_files(tmp_path / "a", "tomato_healthy/a_2.jpg", "tomato_healthy/a_1.jpg")
    second = photo_files(tmp_path / "b", "tomato_early_blight/b_1.jpg")
    items = t.training_items(plantdoc_items(tmp_path), ["tomato"], [first, second])
    assert items[2:] == [
        (first / "tomato_healthy/a_1.jpg", "tomato_healthy"),
        (first / "tomato_healthy/a_2.jpg", "tomato_healthy"),
        (second / "tomato_early_blight/b_1.jpg", "tomato_early_blight"),
    ]


@pytest.mark.parametrize(
    "files, message",
    [
        ([], "No photos"),
        (["tomato_healthy/notes.txt"], "No photos"),
        (["slif/tomato_healthy/1.jpg"], "Unknown problem name"),
        (["tomato_healthy/1.jpg", "tomato_wilt/1.jpg"], "Unknown problem name"),
    ],
)
def test_training_stops_on_a_wrong_extra_folder(tmp_path, files, message):
    extra = photo_files(tmp_path / "extra", *files)
    with pytest.raises(SystemExit, match=message):
        t.training_items(plantdoc_items(tmp_path), ["tomato"], [extra])


def test_training_stops_if_an_extra_folder_is_missing(tmp_path):
    with pytest.raises(SystemExit, match="No photos"):
        t.training_items(plantdoc_items(tmp_path), ["tomato"], [tmp_path / "gone"])


def test_the_model_stays_mobilenet_unless_another_is_asked_for():
    plain = t.parse_arguments([])
    assert (plain.model, plain.extra) == ("mobilenet_v3_large", [])
    chosen = t.parse_arguments(["--model", "efficientnet_b2", "--extra", "x", "y"])
    assert chosen.model == "efficientnet_b2"
    assert [str(folder) for folder in chosen.extra] == ["x", "y"]


def zipped(files):
    buffer = io.BytesIO()
    with zipfile.ZipFile(buffer, "w") as archive:
        for name, data in files.items():
            archive.writestr(name, data)
    return buffer.getvalue()


def test_zip_images_looks_inside_nested_zips(tmp_path):
    inner = zipped({"Black/1.JPG": b"one", "notes.csv": b"no"})
    outer = tmp_path / "outer.zip"
    outer.write_bytes(zipped({"set/inner.zip": inner, "set/2.jpeg": b"two"}))
    found = {path: read() for path, read in t.zip_images(outer)}
    assert found == {"set/inner.zip/Black/1.JPG": b"one", "set/2.jpeg": b"two"}


def test_split_keeps_one_photo_in_five_for_testing_without_overlap():
    items = [f"{i}.jpg" for i in range(50)]
    train, test = t.split(items, seed=1)
    assert len(test) == 10
    assert sorted(train + test) == sorted(items)
    assert t.split(items, seed=1) == (train, test)


def test_training_hash_manifest_covers_every_source_without_exposing_paths(tmp_path):
    import hashlib

    main = photo_files(tmp_path / "main", "tomato_healthy/001.jpg")
    extra = photo_files(tmp_path / "extra", "tomato_early_blight/002.jpg")
    (main / "tomato_healthy/001.jpg").write_bytes(b"main training image")
    (extra / "tomato_early_blight/002.jpg").write_bytes(b"extra training image")
    items = [
        (main / "tomato_healthy/001.jpg", "tomato_healthy"),
        (extra / "tomato_early_blight/002.jpg", "tomato_early_blight"),
    ]

    manifest = t.write_training_hashes(items, tmp_path / "model")
    content = manifest.read_text(encoding="utf-8")

    assert hashlib.sha256((main / "tomato_healthy/001.jpg").read_bytes()).hexdigest() in content
    assert hashlib.sha256((extra / "tomato_early_blight/002.jpg").read_bytes()).hexdigest() in content
    assert "tomato_healthy" in content
    assert "tomato_early_blight" in content
    assert str(tmp_path) not in content
