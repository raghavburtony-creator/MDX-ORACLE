import { afterEach, describe, expect, it, vi } from "vitest";
import { shrinkPhoto } from "./photo";

const MAX_FILE_BYTES = 500 * 1024;
const originalToBlob = Object.getOwnPropertyDescriptor(HTMLCanvasElement.prototype, "toBlob");

function sourceFile(size: number, name = "leaf.png"): File {
  return new File([new Uint8Array(size)], name, {
    type: "image/png",
    lastModified: 1234,
  });
}

function imageBitmap(width: number, height: number): ImageBitmap {
  return { width, height, close: vi.fn() } as unknown as ImageBitmap;
}

function mockCanvas(blobs: Blob[]) {
  const drawImage = vi.fn();
  const getContext = vi
    .spyOn(HTMLCanvasElement.prototype, "getContext")
    .mockReturnValue({ drawImage } as unknown as CanvasRenderingContext2D);
  const toBlob = vi.fn((callback: BlobCallback) => {
    callback(blobs.shift() ?? null);
  });
  Object.defineProperty(HTMLCanvasElement.prototype, "toBlob", {
    configurable: true,
    value: toBlob,
  });
  return { drawImage, getContext, toBlob };
}

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  if (originalToBlob) {
    Object.defineProperty(HTMLCanvasElement.prototype, "toBlob", originalToBlob);
  } else {
    Reflect.deleteProperty(HTMLCanvasElement.prototype, "toBlob");
  }
});

describe("shrinkPhoto", () => {
  it("resizes a landscape photo and exports JPEG below 500 KB", async () => {
    const original = sourceFile(900 * 1024);
    const bitmap = imageBitmap(4000, 3000);
    const jpeg = new Blob([new Uint8Array(200 * 1024)], { type: "image/jpeg" });
    vi.stubGlobal("createImageBitmap", vi.fn().mockResolvedValue(bitmap));
    const canvas = mockCanvas([jpeg]);

    const result = await shrinkPhoto(original);

    expect(result).not.toBe(original);
    expect(result.type).toBe("image/jpeg");
    expect(result.name).toBe("leaf.jpg");
    expect(result.size).toBeLessThan(MAX_FILE_BYTES);
    expect(canvas.drawImage).toHaveBeenCalledWith(bitmap, 0, 0, 1024, 768);
    expect(canvas.toBlob).toHaveBeenCalledWith(expect.any(Function), "image/jpeg", 0.85);
    expect(bitmap.close).toHaveBeenCalledOnce();
  });

  it("keeps a portrait photo upright in its original aspect ratio", async () => {
    const original = sourceFile(900 * 1024);
    const bitmap = imageBitmap(3000, 4000);
    vi.stubGlobal("createImageBitmap", vi.fn().mockResolvedValue(bitmap));
    const canvas = mockCanvas([
      new Blob([new Uint8Array(180 * 1024)], { type: "image/jpeg" }),
    ]);

    await shrinkPhoto(original);

    expect(canvas.drawImage).toHaveBeenCalledWith(bitmap, 0, 0, 768, 1024);
  });

  it("leaves a small image unchanged", async () => {
    const original = sourceFile(200 * 1024);
    vi.stubGlobal("createImageBitmap", vi.fn().mockResolvedValue(imageBitmap(600, 400)));
    const canvas = mockCanvas([]);

    const result = await shrinkPhoto(original);

    expect(result).toBe(original);
    expect(canvas.drawImage).not.toHaveBeenCalled();
    expect(canvas.toBlob).not.toHaveBeenCalled();
  });

  it("leaves an image unchanged when the browser cannot decode it", async () => {
    const original = sourceFile(900 * 1024);
    vi.stubGlobal("createImageBitmap", vi.fn().mockRejectedValue(new Error("decode failed")));

    await expect(shrinkPhoto(original)).resolves.toBe(original);
  });

  it("reduces the dimensions again when a 1024-pixel JPEG is still over 500 KB", async () => {
    const original = sourceFile(2 * 1024 * 1024);
    const bitmap = imageBitmap(4000, 3000);
    vi.stubGlobal("createImageBitmap", vi.fn().mockResolvedValue(bitmap));
    const canvas = mockCanvas([
      new Blob([new Uint8Array(700 * 1024)], { type: "image/jpeg" }),
      new Blob([new Uint8Array(400 * 1024)], { type: "image/jpeg" }),
    ]);

    const result = await shrinkPhoto(original);
    const firstDraw = canvas.drawImage.mock.calls[0];
    const secondDraw = canvas.drawImage.mock.calls[1];

    expect(result.size).toBeLessThan(MAX_FILE_BYTES);
    expect(canvas.toBlob).toHaveBeenCalledTimes(2);
    expect(firstDraw?.[3]).toBe(1024);
    expect(firstDraw?.[4]).toBe(768);
    expect(Number(secondDraw?.[3])).toBeLessThan(1024);
    expect(Number(secondDraw?.[4])).toBeLessThan(768);
  });
});
