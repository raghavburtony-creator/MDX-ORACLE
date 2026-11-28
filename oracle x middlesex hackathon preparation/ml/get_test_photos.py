"""Copy PlantDoc's tomato test photos (CC BY 4.0) into ml/data/tomato_test.

Needs git. Some PlantDoc file names are not allowed on Windows, so we read the
photos straight from git and save them as 001.jpg, 002.jpg, ...

    python ml/get_test_photos.py
"""

import subprocess
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))

from score_photos import FOLDERS  # noqa: E402

REPOSITORY = "https://github.com/pratikkayal/PlantDoc-Dataset.git"
COMMIT = "5467f6012d78d1c446145d5f582da6096f852ae8"
DATA = Path(__file__).resolve().parent / "data"


def git(clone, *arguments):
    return subprocess.run(
        ["git", "-C", str(clone), *arguments], check=True, capture_output=True
    ).stdout


def main():
    clone = DATA / "PlantDoc"
    if not (clone / ".git").exists():
        DATA.mkdir(exist_ok=True)
        subprocess.run(
            ["git", "clone", "--filter=blob:none", "--no-checkout", REPOSITORY, str(clone)],
            check=True,
        )
    for folder in FOLDERS:
        listing = git(clone, "ls-tree", "-z", "--name-only", COMMIT, f"test/{folder}/")
        names = [name for name in listing.decode("utf-8").split("\0") if name]
        target = DATA / "tomato_test" / folder
        target.mkdir(parents=True, exist_ok=True)
        for number, name in enumerate(names, start=1):
            (target / f"{number:03}.jpg").write_bytes(git(clone, "show", f"{COMMIT}:{name}"))
        print(f"{len(names):>3} photos  {folder}")


if __name__ == "__main__":
    main()
