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
