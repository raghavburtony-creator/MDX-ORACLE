import { describe, expect, it, vi } from "vitest";
import { renderCropScreen, renderPhotoPreviewScreen, renderPhotoScreen } from "./crop";

describe("PWA entry controls", () => {
  it("shows the install hint only when install controls are supplied", () => {
    const install = vi.fn();
    const screen = renderCropScreen(vi.fn(), { canPrompt: true, onInstall: install });
    expect(screen.textContent).toContain("Install the app");
    screen.querySelector<HTMLButtonElement>("[data-install]")?.click();
    expect(install).toHaveBeenCalledOnce();
    expect(screen.querySelector("[data-install]")?.textContent).not.toContain("${");
    expect(renderCropScreen(vi.fn()).querySelector("[data-install-hint]")).toBeNull();
  });

  it("keeps separate back-camera and plain-upload inputs", () => {
    const screen = renderPhotoScreen(vi.fn(), vi.fn(), vi.fn());
    const camera = screen.querySelector<HTMLInputElement>("[data-camera]");
    const upload = screen.querySelector<HTMLInputElement>("[data-upload]");
    expect(camera?.accept).toBe("image/*");
    expect(camera?.getAttribute("capture")).toBe("environment");
    expect(upload?.accept).toBe("image/*");
    expect(upload?.hasAttribute("capture")).toBe(false);
    expect(camera?.parentElement?.classList.contains("photo-file-control")).toBe(true);
    expect(upload?.parentElement?.classList.contains("photo-file-control")).toBe(true);
    // Focus must be tested while mounted: detached inputs cannot receive focus.
    document.body.append(screen);
    camera?.focus();
    expect(document.activeElement).toBe(camera);
    screen.remove();
  });
});

describe("Check my product link", () => {
  it("is offered only when a handler is supplied and calls it", () => {
    const open = vi.fn();
    const screen = renderCropScreen(vi.fn(), undefined, open);
    screen.querySelector<HTMLButtonElement>("[data-check-product]")?.click();
    expect(open).toHaveBeenCalledOnce();
    expect(renderCropScreen(vi.fn()).querySelector("[data-check-product]")).toBeNull();
  });
});

describe("Crops without checked data", () => {
  it("shows chilli and cabbage disabled with the demo label, never 'Coming soon'", () => {
    const screen = renderCropScreen(vi.fn());
    const cards = Array.from(screen.querySelectorAll<HTMLButtonElement>("[data-crop-list] button"));
    const byName = (name: string) => cards.find((card) => card.textContent?.includes(name));
    for (const name of ["Chilli", "Cabbage"]) {
      const card = byName(name);
      expect(card?.disabled).toBe(true);
      expect(card?.textContent).toContain("Not in this demo — tomato only");
    }
    expect(byName("Tomato")?.disabled).toBe(false);
    expect(screen.textContent).not.toContain("Coming soon");
  });
});

describe("Check your photo (brief section 6)", () => {
  it("shows the photo and lets the farmer retake or use it", () => {
    const create = vi.fn(() => "blob:leaf");
    const revoke = vi.fn();
    Object.assign(URL, { createObjectURL: create, revokeObjectURL: revoke });
    const file = new File(["leaf"], "leaf.jpg", { type: "image/jpeg" });
    const onUse = vi.fn();
    const onRetake = vi.fn();
    const screen = renderPhotoPreviewScreen(file, onUse, onRetake);
    expect(screen.querySelector<HTMLImageElement>("[data-preview]")?.getAttribute("src")).toBe("blob:leaf");
    screen.querySelector<HTMLButtonElement>("[data-use]")?.click();
    expect(onUse).toHaveBeenCalledWith(file);
    expect(revoke).toHaveBeenCalledWith("blob:leaf");
    renderPhotoPreviewScreen(file, onUse, onRetake).querySelector<HTMLButtonElement>("[data-retake]")?.click();
    expect(onRetake).toHaveBeenCalledOnce();
  });
});

describe("Visual report journey (brief section 6)", () => {
  it("shows a picture and progress on the crop cards", () => {
    const screen = renderCropScreen(vi.fn());
    expect(screen.textContent).toContain("Step 1 of 4");
    expect(screen.querySelectorAll(".crop-card__icon").length).toBeGreaterThan(0);
    expect(screen.querySelector(".step-progress__bar")?.getAttribute("aria-hidden")).toBe("true");
  });

  it("puts the camera first, gallery second, describing third, with a photo guide", () => {
    const screen = renderPhotoScreen(vi.fn(), vi.fn(), vi.fn());
    const order = Array.from(screen.querySelectorAll("label.button, [data-type]")).map((el) => el.textContent?.trim() ?? "");
    expect(order[0]).toContain("Take a photo");
    expect(order[1]).toContain("Upload a photo");
    expect(order[2]).toContain("Describe it instead");
    expect(screen.querySelectorAll("[data-photo-guide] li")).toHaveLength(3);
    expect(screen.textContent).toContain("Step 2 of 4");
  });
});
