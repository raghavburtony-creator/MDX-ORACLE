"""Compare model top-1 predictions before and after the browser photo resize.

Run from the repository root:
    python ml/get_test_photos.py
    python ml/compare_photo_resize.py

The resize is performed by headless Chromium using createImageBitmap and canvas.toBlob,
matching frontend/src/photo.ts rather than approximating its JPEG encoder with Pillow.
Test photos are downloaded from the pinned PlantDoc commit and are not committed.
"""

import base64
import sys
from collections import defaultdict
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))

from diagnose import diagnose  # noqa: E402
from get_test_photos import main as download_test_photos  # noqa: E402
from score_photos import FOLDERS  # noqa: E402

DATA = Path(__file__).resolve().parent / "data" / "tomato_test"
MAX_EDGE = 1024
MAX_FILE_BYTES = 500 * 1024
MIN_SAME_TOP1 = 0.97

RESIZE_IN_BROWSER = r"""
async (encoded) => {
  const binary = atob(encoded);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
  const file = new File([bytes], "held-out-photo.jpg", { type: "image/jpeg" });
  let bitmap = null;

  try {
    bitmap = await createImageBitmap(file);
    const width = bitmap.width;
    const height = bitmap.height;
    const longestSide = Math.max(width, height);
    if (longestSide <= 1024 && file.size <= 500 * 1024) {
      return { data: encoded, width, height, size: file.size, changed: false };
    }

    let scale = Math.min(1, 1024 / longestSide);
    let output = null;
    let finalWidth = width;
    let finalHeight = height;
    for (let attempt = 0; attempt < 5; attempt += 1) {
      const outputWidth = Math.max(1, Math.round(width * scale));
      const outputHeight = Math.max(1, Math.round(height * scale));
      finalWidth = outputWidth;
      finalHeight = outputHeight;
      const canvas = document.createElement("canvas");
      canvas.width = outputWidth;
      canvas.height = outputHeight;
      const context = canvas.getContext("2d");
      if (!context) return { data: encoded, width, height, size: file.size, changed: false };

      context.imageSmoothingEnabled = true;
      context.imageSmoothingQuality = "high";
      context.drawImage(bitmap, 0, 0, outputWidth, outputHeight);
      output = await new Promise((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.85));
      if (!output || output.size <= 500 * 1024) break;
      const sizeRatio = Math.sqrt((500 * 1024) / output.size) * 0.95;
      scale *= Math.min(0.9, Math.max(0.1, sizeRatio));
    }

    if (!output || output.size > 500 * 1024) {
      return { data: encoded, width, height, size: file.size, changed: false };
    }
    const out = new Uint8Array(await output.arrayBuffer());
    let outputBinary = "";
    for (let offset = 0; offset < out.length; offset += 32768) {
      outputBinary += String.fromCharCode(...out.subarray(offset, offset + 32768));
    }
    return {
      data: btoa(outputBinary),
      width: finalWidth,
      height: finalHeight,
      size: out.length,
      changed: true
    };
  } catch {
    return { data: encoded, width: bitmap?.width ?? 0, height: bitmap?.height ?? 0, size: file.size, changed: false };
  } finally {
    bitmap?.close();
  }
}
"""


def main():
    if not all(any(DATA.glob(f"{folder}/*")) for folder in FOLDERS):
        download_test_photos()

    try:
        from playwright.sync_api import sync_playwright
    except ImportError as error:
        raise SystemExit("Install the pinned Playwright dependency before running this comparison.") from error

    results = defaultdict(lambda: {"total": 0, "same": 0, "before": 0, "after": 0})
    changed_predictions = []
    resized_count = 0
    bytes_before = 0
    bytes_after = 0
    dimension_failures = []
    size_failures = []

    with sync_playwright() as playwright:
        browser = playwright.chromium.launch()
        page = browser.new_page()
        for folder, truth in FOLDERS.items():
            for path in sorted((DATA / folder).glob("*")):
                original = path.read_bytes()
                original_result = diagnose(original, "tomato")["suggestions"]
                original_top = original_result[0]["problem_id"] if original_result else None

                encoded = base64.b64encode(original).decode("ascii")
                resized = page.evaluate(RESIZE_IN_BROWSER, encoded)
                resized_bytes = base64.b64decode(resized["data"])
                resized_result = diagnose(resized_bytes, "tomato")["suggestions"]
                resized_top = resized_result[0]["problem_id"] if resized_result else None

                row = results[truth]
                row["total"] += 1
                row["same"] += original_top == resized_top
                row["before"] += original_top == truth
                row["after"] += resized_top == truth
                bytes_before += len(original)
                bytes_after += len(resized_bytes)
                resized_count += bool(resized["changed"])

                longest_side = max(resized["width"], resized["height"])
                if resized["changed"] and longest_side > MAX_EDGE:
                    dimension_failures.append(path.name)
                if resized["changed"] and len(resized_bytes) > MAX_FILE_BYTES:
                    size_failures.append(path.name)
                if original_top != resized_top:
                    changed_predictions.append(
                        f"  {truth}/{path.name}: {original_top or 'none'} -> {resized_top or 'none'}"
                    )
                print(
                    f"{folder}: {path.name}: {original_top or 'none'} -> "
                    f"{resized_top or 'none'} ({len(original)} -> {len(resized_bytes)} bytes; "
                    f"{resized['width']}x{resized['height']})"
                )
        browser.close()

    total = sum(row["total"] for row in results.values())
    same = sum(row["same"] for row in results.values())
    before = sum(row["before"] for row in results.values())
    after = sum(row["after"] for row in results.values())

    print("\nTop-1 comparison (PlantDoc held-out tomato photos)")
    print(f"{'Problem':<34}{'N':>5}{'Original':>12}{'Resized':>12}{'Same top-1':>12}")
    for problem, row in sorted(results.items()):
        print(
            f"{problem:<34}{row['total']:>5}"
            f"{row['before']:>8}/{row['total']:<4}"
            f"{row['after']:>8}/{row['total']:<4}"
            f"{row['same']:>8}/{row['total']:<4}"
        )
    print(f"\nOverall: original {before}/{total} top-1 correct; resized {after}/{total}.")
    print(f"Top-1 prediction unchanged: {same}/{total} ({same / total:.1%}).")
    print(
        f"Files transformed: {resized_count}/{total}; total bytes "
        f"{bytes_before:,} -> {bytes_after:,} ({(1 - bytes_after / bytes_before):.1%} smaller)."
    )
    if changed_predictions:
        print("Changed top-1 predictions:")
        print("\n".join(changed_predictions))
    else:
        print("Changed top-1 predictions: none.")
    if dimension_failures or size_failures:
        print(f"Dimension-limit failures: {dimension_failures}")
        print(f"500-KB-limit failures: {size_failures}")
        raise SystemExit(1)
    # Agreed criterion: no accuracy regression and at least 97% of top-1 predictions unchanged.
    if after < before or same / total < MIN_SAME_TOP1:
        print(f"ERROR: resize regressed top-1 (correct {before} -> {after}; unchanged {same}/{total}).")
        raise SystemExit(1)


if __name__ == "__main__":
    main()
