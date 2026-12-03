import { describe, expect, it, vi } from "vitest";
import { renderCropScreen, renderPhotoPreviewScreen, renderPhotoScreen, renderProblemTypeScreen } from "./crop";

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

  it("shows the install hint as a dismissible banner, not a dialog (#185)", () => {
    const dismiss = vi.fn();
    const screen = renderCropScreen(vi.fn(), { canPrompt: false, onInstall: vi.fn(), onDismiss: dismiss });
    document.body.append(screen);
    const banner = screen.querySelector("[data-install-hint]");
    expect(banner?.tagName).toBe("ASIDE");
    expect(screen.querySelector("dialog, [role=dialog], [aria-modal]")).toBeNull();
    // Without the browser prompt the iPhone instructions stay, with no Install button.
    expect(screen.querySelector("[data-install]")).toBeNull();
    screen.querySelector<HTMLButtonElement>("[data-install-dismiss]")?.click();
    expect(dismiss).toHaveBeenCalledOnce();
    expect(screen.querySelector("[data-install-hint]")).toBeNull();
    expect(document.activeElement?.id).toBe("crop-title");
    // The crop choices are still there and usable.
    expect(screen.querySelectorAll("[data-crop-list] .choice-card").length).toBeGreaterThan(0);
    screen.remove();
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
  it("shows chilli and cabbage disabled with their own description lines, never 'Coming soon'", () => {
    const screen = renderCropScreen(vi.fn());
    const cards = Array.from(screen.querySelectorAll<HTMLButtonElement>("[data-crop-list] button"));
    const byName = (name: string) => cards.find((card) => card.textContent?.includes(name));
    const details = { Chilli: "Chilli crop problems", Cabbage: "Leaves, pests and common cabbage diseases" };
    for (const [name, detail] of Object.entries(details)) {
      const card = byName(name);
      expect(card?.disabled).toBe(true);
      expect(card?.textContent).toContain(detail);
      expect(card?.textContent).not.toContain("Not in this demo");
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

describe("diagnose flow layout (#186)", () => {
  it("shows the photo guide as one yes card and two no cards, each with a word", () => {
    const screen = renderPhotoScreen(vi.fn(), vi.fn(), vi.fn());
    const yes = screen.querySelectorAll(".photo-guide__item--yes");
    const no = screen.querySelectorAll(".photo-guide__item--no");
    expect(yes).toHaveLength(1);
    expect(no).toHaveLength(2);
    expect(yes[0]?.textContent).toContain("Good");
    for (const item of no) expect(item.textContent).toContain("Avoid");
  });

  it("makes the camera the first, FAB-style action", () => {
    const screen = renderPhotoScreen(vi.fn(), vi.fn(), vi.fn());
    const first = screen.querySelector(".photo-actions .photo-file-control");
    expect(first?.classList.contains("photo-file-control--camera")).toBe(true);
    expect(first?.querySelector("label.camera-action")?.getAttribute("for")).toBe("camera-photo");
  });

  it("gives the problem-type choices pictures and the check-product card its own icon", () => {
    const type = renderProblemTypeScreen("Tomato", vi.fn(), vi.fn(), vi.fn());
    expect(type.querySelectorAll(".problem-type-card__icon svg")).toHaveLength(2);
    expect(type.textContent).not.toContain("●");
    const crop = renderCropScreen(vi.fn(), undefined, vi.fn());
    expect(crop.querySelector(".check-product-card .check-product-card__icon svg")).not.toBeNull();
    expect(crop.querySelectorAll("[data-crop-list] .crop-card").length).toBeGreaterThan(0);
  });
});
