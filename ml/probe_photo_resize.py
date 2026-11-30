"""Probe browser resize algorithms against every held-out photo.

Temporary investigation for Issue #40. Each candidate is executed by Chromium so its
JPEG encoder and resampler are the actual browser implementations.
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
VARIANTS = (
    "canvas-high", "canvas-medium", "canvas-low", "canvas-nearest",
    "staged-high", "staged-low",
    "bitmap-high", "bitmap-medium", "bitmap-low",
    "canvas-none-high", "canvas-none-low", "staged-none-high",
    "bitmap-none-high", "bitmap-none-low",
)
RESIZE = r"""
async ([encoded, variant]) => {
  const binary = atob(encoded);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
  const file = new File([bytes], "held-out-photo.jpg", { type: "image/jpeg" });
  let bitmap = null;
  try {
    const colorNone = variant.includes("none");
    bitmap = await createImageBitmap(file, colorNone ? { colorSpaceConversion: "none" } : {});
    const width = bitmap.width, height = bitmap.height;
    const longest = Math.max(width, height);
    if (longest <= 1024 && file.size <= 500 * 1024) {
      return { data: encoded, width, height, size: file.size, changed: false };
    }

    const scale = Math.min(1, 1024 / longest);
    const targetWidth = Math.max(1, Math.round(width * scale));
    const targetHeight = Math.max(1, Math.round(height * scale));
    let source = bitmap;
    let sourceWidth = width, sourceHeight = height;

    if (variant.startsWith("bitmap-")) {
      const quality = variant.slice("bitmap-".length);
      const resizeOptions = {
        resizeWidth: targetWidth,
        resizeHeight: targetHeight,
        resizeQuality: quality,
      };
      if (colorNone) resizeOptions.colorSpaceConversion = "none";
      const resizedBitmap = await createImageBitmap(file, resizeOptions);
      bitmap.close();
      bitmap = resizedBitmap;
      source = bitmap;
      sourceWidth = targetWidth;
      sourceHeight = targetHeight;
    }

    const smoothing = !variant.endsWith("nearest");
    const quality = variant.endsWith("high") ? "high"
      : variant.endsWith("medium") ? "medium" : "low";

    if (variant.startsWith("staged-")) {
      while (Math.max(sourceWidth, sourceHeight) > Math.max(targetWidth, targetHeight) * 2) {
        const nextWidth = Math.max(targetWidth, Math.round(sourceWidth / 2));
        const nextHeight = Math.max(targetHeight, Math.round(sourceHeight / 2));
        const step = document.createElement("canvas");
        step.width = nextWidth; step.height = nextHeight;
        const stepContext = step.getContext("2d");
        if (!stepContext) throw new Error("2D canvas unavailable");
        stepContext.imageSmoothingEnabled = true;
        stepContext.imageSmoothingQuality = quality;
        stepContext.drawImage(source, 0, 0, nextWidth, nextHeight);
        source = step;
        sourceWidth = nextWidth; sourceHeight = nextHeight;
      }
    }

    const canvas = document.createElement("canvas");
    canvas.width = targetWidth; canvas.height = targetHeight;
    const context = canvas.getContext("2d");
    if (!context) throw new Error("2D canvas unavailable");
    context.imageSmoothingEnabled = smoothing;
    context.imageSmoothingQuality = quality;
    context.drawImage(source, 0, 0, targetWidth, targetHeight);
    const output = await new Promise(resolve => canvas.toBlob(resolve, "image/jpeg", 0.85));
    if (!output || output.size > 500 * 1024) {
      return { data: encoded, width, height, size: file.size, changed: false };
    }
    const out = new Uint8Array(await output.arrayBuffer());
    let result = "";
    for (let offset = 0; offset < out.length; offset += 32768) {
      result += String.fromCharCode(...out.subarray(offset, offset + 32768));
    }
    return {
      data: btoa(result),
      width: targetWidth,
      height: targetHeight,
      size: out.length,
      changed: true,
    };
  } catch (error) {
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
        raise SystemExit("Install the pinned Playwright dependency before running this probe.") from error

    stats = {
        name: {"total": 0, "same": 0, "before": 0, "after": 0, "bytes_before": 0,
               "bytes_after": 0, "changed": 0, "limit_failures": 0, "mismatches": []}
        for name in VARIANTS
    }
    with sync_playwright() as playwright:
        browser = playwright.chromium.launch()
        page = browser.new_page()
        for folder, truth in FOLDERS.items():
            for path in sorted((DATA / folder).glob("*")):
                original = path.read_bytes()
                baseline = diagnose(original, "tomato")
                original_top = baseline[0]["problem_id"] if baseline else None
                encoded = base64.b64encode(original).decode("ascii")
                for variant in VARIANTS:
                    resized = page.evaluate(RESIZE, [encoded, variant])
                    transformed = base64.b64decode(resized["data"])
                    prediction = diagnose(transformed, "tomato")
                    resized_top = prediction[0]["problem_id"] if prediction else None
                    row = stats[variant]
                    row["total"] += 1
                    row["same"] += original_top == resized_top
                    row["before"] += original_top == truth
                    row["after"] += resized_top == truth
                    row["bytes_before"] += len(original)
                    row["bytes_after"] += len(transformed)
                    row["changed"] += bool(resized["changed"])
                    if (
                        max(resized["width"], resized["height"]) > 1024 or len(transformed) > 500 * 1024
                    ):
                        row["limit_failures"] += 1
                    if original_top != resized_top:
                        row["mismatches"].append(
                            f"{truth}/{path.name}: {original_top or 'none'} -> {resized_top or 'none'}"
                        )
        browser.close()

    print("Variant comparison (all 69 held-out PlantDoc tomato photos)")
    for name, row in stats.items():
        reduction = 1 - row["bytes_after"] / row["bytes_before"]
        print(
            f"{name:16} parity={row['same']}/{row['total']} "
            f"accuracy={row['before']}/{row['total']}->{row['after']}/{row['total']} "
            f"transformed={row['changed']} bytes_saved={reduction:.1%} limits={row['limit_failures']}"
        )
        for mismatch in row["mismatches"]:
            print(f"  {mismatch}")
    passing = [
        name for name, row in stats.items()
        if row["same"] == row["total"] and row["limit_failures"] == 0
    ]
    if passing:
        print("STRICT PARITY CANDIDATES: " + ", ".join(passing))
    else:
        print("No tested browser resampling strategy reaches strict top-1 parity.")
        raise SystemExit(1)

if __name__ == "__main__":
    main()
