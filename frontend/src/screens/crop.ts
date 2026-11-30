import { CROPS, cropHasCheckedData } from "../data";
import { escapeHtml } from "../html";
import type { CropId } from "../types";

export interface InstallControls {
  canPrompt: boolean;
  onInstall: () => void;
}

export function renderCropScreen(
  onChoose: (cropId: CropId) => void,
  install?: InstallControls,
  onCheckProduct?: () => void,
): HTMLElement {
  const section = document.createElement("section");
  section.className = "screen stack";
  section.setAttribute("aria-labelledby", "crop-title");
  section.innerHTML = `
    <div>
      <p class="step-label">Step 1</p>
      <h2 id="crop-title" class="section-title">Choose your crop</h2>
      <p class="section-intro">Choose the plant you want to check.</p>
    </div>
    ${
      install
        ? `<aside class="install-hint" aria-labelledby="install-title" data-install-hint>
      <div>
        <h3 id="install-title" class="state-title">Install the app</h3>
        <p>Keep Crop Helper on your home screen. On iPhone, use Share → Add to Home Screen.</p>
      </div>
      ${install.canPrompt ? '<button type="button" class="button button--secondary" data-install>Install</button>' : ""}
    </aside>`
        : ""
    }
    <div class="choice-grid" data-crop-list></div>
    ${
      onCheckProduct
        ? `<aside class="state-card" aria-labelledby="check-product-title"><h3 id="check-product-title" class="state-title">Already have a product?</h3><p>Check if it is banned, being phased out or restricted.</p><button type="button" class="button button--secondary" data-check-product>Check my product</button></aside>`
        : ""
    }
  `;

  const list = section.querySelector<HTMLElement>("[data-crop-list]");
  if (!list) throw new Error("Crop list container is missing.");

  section.querySelector<HTMLButtonElement>("[data-install]")?.addEventListener("click", () =>
    install?.onInstall(),
  );

  section
    .querySelector<HTMLButtonElement>("[data-check-product]")
    ?.addEventListener("click", () => onCheckProduct?.());

  for (const crop of CROPS) {
    const available = cropHasCheckedData(crop.id);
    const button = document.createElement("button");
    button.type = "button";
    button.className = "choice-card";
    button.disabled = !available;
    button.innerHTML = `
      <span class="choice-card__mark" aria-hidden="true">${available ? "✓" : "–"}</span>
      <span>
        <span class="choice-card__label">${escapeHtml(crop.name)}</span>
        <span class="choice-card__detail">${escapeHtml(available ? crop.detail : "Coming soon — checked data is not ready")}</span>
      </span>
    `;
    if (available) button.addEventListener("click", () => onChoose(crop.id));
    list.append(button);
  }
  return section;
}

export function renderProblemTypeScreen(
  cropName: string,
  onSpots: () => void,
  onInsects: () => void,
  onBack: () => void,
): HTMLElement {
  const section = document.createElement("section");
  section.className = "screen stack";
  section.setAttribute("aria-labelledby", "problem-type-title");
  section.innerHTML = `
    <button type="button" class="back-button" data-back>← Back</button>
    <div>
      <p class="step-label">Step 2 · ${escapeHtml(cropName)}</p>
      <h2 id="problem-type-title" class="section-title">What do you see?</h2>
      <p class="section-intro">Choose the closest option. You can correct it later.</p>
    </div>
    <div class="choice-grid">
      <button type="button" class="choice-card" data-spots>
        <span class="choice-card__mark" aria-hidden="true">●</span>
        <span><span class="choice-card__label">Spots on leaves</span><span class="choice-card__detail">Use a photo or describe the marks.</span></span>
      </button>
      <button type="button" class="choice-card" data-insects>
        <span class="choice-card__mark" aria-hidden="true">●</span>
        <span><span class="choice-card__label">Insects or holes</span><span class="choice-card__detail">Describe what you see.</span></span>
      </button>
    </div>
  `;
  section.querySelector<HTMLButtonElement>("[data-back]")?.addEventListener("click", onBack);
  section.querySelector<HTMLButtonElement>("[data-spots]")?.addEventListener("click", onSpots);
  section.querySelector<HTMLButtonElement>("[data-insects]")?.addEventListener("click", onInsects);
  return section;
}

export function renderPhotoScreen(
  onPhoto: (file: File) => void,
  onType: () => void,
  onBack: () => void,
): HTMLElement {
  const section = document.createElement("section");
  section.className = "screen stack";
  section.setAttribute("aria-labelledby", "photo-title");
  section.innerHTML = `
    <button type="button" class="back-button" data-back>← Back</button>
    <div>
      <p class="step-label">Step 2</p>
      <h2 id="photo-title" class="section-title">Show the leaf</h2>
      <p class="section-intro">Use one leaf, close up, against a plain background.</p>
    </div>
    <div class="safety-banner safety-banner--info" role="note">
      <span class="safety-banner__icon" aria-hidden="true">i</span>
      <div class="safety-banner__content"><p class="banner-title"><strong>Photo tip</strong></p><p>Use good light and keep the leaf in focus.</p></div>
    </div>
    <div class="stack">
      <label class="button button--primary" for="camera-photo">Take a photo</label>
      <input class="visually-hidden" id="camera-photo" data-camera type="file" accept="image/*" capture="environment" />
      <label class="button button--secondary" for="upload-photo">Upload a photo</label>
      <input class="visually-hidden" id="upload-photo" data-upload type="file" accept="image/*" />
      <button type="button" class="button button--secondary" data-type>Describe it instead</button>
    </div>
  `;
  const handle = (event: Event) => {
    const input = event.currentTarget as HTMLInputElement;
    const file = input.files?.[0];
    if (file) onPhoto(file);
  };
  section.querySelector<HTMLInputElement>("[data-camera]")?.addEventListener("change", handle);
  section.querySelector<HTMLInputElement>("[data-upload]")?.addEventListener("change", handle);
  section.querySelector<HTMLButtonElement>("[data-type]")?.addEventListener("click", onType);
  section.querySelector<HTMLButtonElement>("[data-back]")?.addEventListener("click", onBack);
  return section;
}

export function renderTypingScreen(
  onSubmit: (text: string) => void,
  onBack: () => void,
): HTMLElement {
  const section = document.createElement("section");
  section.className = "screen stack";
  section.setAttribute("aria-labelledby", "typing-title");
  section.innerHTML = `
    <button type="button" class="back-button" data-back>← Back</button>
    <div>
      <p class="step-label">Step 2</p>
      <h2 id="typing-title" class="section-title">Describe what you see</h2>
      <p class="section-intro">Include the colour, shape, and where it appears on the plant.</p>
    </div>
    <form class="stack" data-form>
      <label class="field-label" for="symptoms">What is happening?</label>
      <textarea id="symptoms" name="symptoms" rows="5" minlength="1" maxlength="500" required aria-describedby="typing-example"></textarea>
      <p id="typing-example" class="supporting-text">Example: small white flies come out in a cloud when I shake my tomato plants</p>
      <button class="button button--primary" type="submit">Find possible problems</button>
    </form>
  `;
  section.querySelector<HTMLFormElement>("[data-form]")?.addEventListener("submit", (event) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget as HTMLFormElement);
    const text = String(form.get("symptoms") ?? "").trim();
    if (text) onSubmit(text);
  });
  section.querySelector<HTMLButtonElement>("[data-back]")?.addEventListener("click", onBack);
  return section;
}
