const MAX_EDGE = 1024;
const MAX_FILE_BYTES = 500 * 1024;
const JPEG_QUALITY = 0.85;
const MAX_ENCODINGS = 5;

/**
 * Shrink an oversized photo before it is uploaded.
 *
 * Files that already fit within the edge and size limits are returned unchanged.
 * If the browser cannot decode or encode the image, preserve the original file so
 * the API can return its normal validation response.
 */
export async function shrinkPhoto(file: File): Promise<File> {
  if (typeof createImageBitmap !== "function") return file;

  let bitmap: ImageBitmap | null = null;
  try {
    bitmap = await createImageBitmap(file);
    const { width, height } = bitmap;
    if (width <= 0 || height <= 0) return file;

    const longestSide = Math.max(width, height);
    if (longestSide <= MAX_EDGE && file.size <= MAX_FILE_BYTES) return file;

    let scale = Math.min(1, MAX_EDGE / longestSide);
    let encoded: Blob | null = null;

    for (let attempt = 0; attempt < MAX_ENCODINGS; attempt += 1) {
      const outputWidth = Math.max(1, Math.round(width * scale));
      const outputHeight = Math.max(1, Math.round(height * scale));
      const canvas = document.createElement("canvas");
      canvas.width = outputWidth;
      canvas.height = outputHeight;

      const context = canvas.getContext("2d");
      if (!context) return file;

      // Use the browser's highest-quality resampling when reducing detail.
      context.imageSmoothingEnabled = true;
      context.imageSmoothingQuality = "high";
      // Draw the whole image into the same aspect ratio. Nothing is cropped.
      context.drawImage(bitmap, 0, 0, outputWidth, outputHeight);
      encoded = await new Promise<Blob | null>((resolve) => {
        canvas.toBlob(resolve, "image/jpeg", JPEG_QUALITY);
      });
      if (!encoded || encoded.size <= MAX_FILE_BYTES) break;

      // Keep the requested JPEG quality and reduce dimensions if the first
      // encoding is still larger than the upload target.
      const sizeRatio = Math.sqrt(MAX_FILE_BYTES / encoded.size) * 0.95;
      scale *= Math.min(0.9, Math.max(0.1, sizeRatio));
    }

    if (!encoded || encoded.size > MAX_FILE_BYTES) return file;
    const baseName = file.name.replace(/\.[^.]+$/, "") || "photo";
    return new File([encoded], baseName + ".jpg", {
      type: "image/jpeg",
      lastModified: file.lastModified,
    });
  } catch {
    return file;
  } finally {
    bitmap?.close();
  }
}
