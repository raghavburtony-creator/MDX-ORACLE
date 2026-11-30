"""Pick a leaf photo with the mouse and see what the model says.

    python ml/try_photo.py              tomato
    python ml/try_photo.py chilli       or cabbage
"""

import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))

from diagnose import CROPS, diagnose  # noqa: E402


def describe(reply):
    state = reply["state"]
    suggestions = reply["suggestions"]
    if not suggestions:
        return f"State: {state}\\nNo suggestion: use typed symptoms."
    names = [s["problem_id"].replace("_", " ").capitalize() for s in suggestions]
    width = max(len(name) for name in names) + 2
    ranked = "\\n".join(
        f"{number}. {name:<{width}}{suggestion['confidence']:>4.0%}"
        for number, (name, suggestion) in enumerate(zip(names, suggestions), start=1)
    )
    return f"State: {state}\\n{ranked}"


def main():
    from tkinter import Tk, filedialog

    crop = sys.argv[1] if len(sys.argv) > 1 else "tomato"
    if crop not in CROPS:
        sys.exit(f"Use one of: {', '.join(CROPS)}")

    window = Tk()
    window.withdraw()
    window.attributes("-topmost", True)  # keep the chooser in front of VS Code
    print(f"Choose a {crop} leaf photo in the window that opened. Press Cancel to stop.")
    while True:
        chosen = filedialog.askopenfilename(
            parent=window,
            title=f"Choose a {crop} leaf photo",
            filetypes=[("Photos", "*.jpg *.jpeg *.png *.webp"), ("All files", "*.*")],
        )
        if not chosen:
            break
        print(f"\n{Path(chosen).parent.name} / {Path(chosen).name}")
        try:
            print(describe(diagnose(Path(chosen).read_bytes(), crop)))
        except ValueError as error:
            print(error)
    window.destroy()


if __name__ == "__main__":
    main()
