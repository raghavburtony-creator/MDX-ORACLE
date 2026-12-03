import { CROPS, cropHasCheckedData } from "../data";
import { escapeHtml } from "../html";
import { t } from "../i18n";
import { stepProgressHtml } from "../components/step-progress";

import { ICONS } from "../components/icons";

/** A picture for each crop card (brief section 6). Decoration only: the name is the label. */
const CROP_ICONS: Readonly<Record<string, string>> = { tomato: ICONS.tomato, chilli: ICONS.chilli, cabbage: ICONS.cabbage };
// ASSUMPTION: a small local insect icon for the "insects" card (#186); icons.ts has none and belongs to the shell.
const INSECT_ICON =
  '<svg viewBox="0 0 32 32" width="36" height="36" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><ellipse cx="16" cy="19" rx="6" ry="8" fill="currentColor" fill-opacity="0.15"/><circle cx="16" cy="9" r="3"/><path d="M16 11v16M10 15l-5-3M10 20H4M10 24l-5 3M22 15l5-3M22 20h6M22 24l5 3M14 6l-2-3M18 6l2-3"/></svg>';
import type { CropId } from "../types";

export interface InstallControls {
  canPrompt: boolean;
  onInstall: () => void;
  /** "Not now": the banner closes and the caller remembers the choice (#185). */
  onDismiss?: () => void;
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
      ${stepProgressHtml(1)}
      <h2 id="crop-title" class="section-title">${t("crop.title")}</h2>
      <p class="section-intro">${t("crop.intro")}</p>
    </div>
    ${
      install
        ? `<aside class="install-hint motion-enter" aria-labelledby="install-title" data-install-hint>
      <span class="install-hint__icon" aria-hidden="true">${ICONS.install}</span>
      <div class="install-hint__copy">
        <h3 id="install-title" class="state-title">${t("install.title")}</h3>
        <p>${t("install.body")}</p>
      </div>
      <div class="install-hint__actions">
        <button type="button" class="text-action" data-install-dismiss>${t("install.dismiss")}</button>
        ${install.canPrompt ? `<button type="button" class="button button--tonal" data-install>${t("install.button")}</button>` : ""}
      </div>
    </aside>`
        : ""
    }
    <div class="choice-grid crop-list" data-crop-list></div>
    ${
      onCheckProduct
        ? `<aside class="state-card check-product-card" aria-labelledby="check-product-title"><span class="check-product-card__icon" aria-hidden="true">${ICONS.alert}</span><div class="check-product-card__copy"><h3 id="check-product-title" class="state-title">${t("crop.checkTitle")}</h3><p>${t("crop.checkBody")}</p></div><button type="button" class="button button--secondary" data-check-product>${t("crop.checkButton")}</button></aside>`
        : ""
    }
  `;

  const list = section.querySelector<HTMLElement>("[data-crop-list]");
  if (!list) throw new Error("Crop list container is missing.");

  section.querySelector<HTMLButtonElement>("[data-install]")?.addEventListener("click", () =>
    install?.onInstall(),
  );
  // A banner, not a modal (#185): closing it never blocks the flow; focus moves to the screen title.
  section.querySelector<HTMLButtonElement>("[data-install-dismiss]")?.addEventListener("click", () => {
    section.querySelector("[data-install-hint]")?.remove();
    install?.onDismiss?.();
    const title = section.querySelector<HTMLElement>("#crop-title");
    title?.setAttribute("tabindex", "-1");
    title?.focus({ preventScroll: true });
  });

  section
    .querySelector<HTMLButtonElement>("[data-check-product]")
    ?.addEventListener("click", () => onCheckProduct?.());

  for (const crop of CROPS) {
    const available = cropHasCheckedData(crop.id);
    const button = document.createElement("button");
    button.type = "button";
    button.className = "choice-card crop-card";
    button.disabled = !available;
    button.innerHTML = `
      <span class="crop-card__icon" aria-hidden="true">${CROP_ICONS[crop.id] ?? ICONS.plant}</span>
      <span>
        <span class="choice-card__label">${escapeHtml(crop.name)}</span>
        <span class="choice-card__detail">${escapeHtml(available ? crop.detail : t("common.notInDemo"))}</span>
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
    <button type="button" class="back-button" data-back>← ${t("common.back")}</button>
    <div>
      ${stepProgressHtml(2)}
      <p class="supporting-text">${escapeHtml(cropName)}</p>
      <h2 id="problem-type-title" class="section-title">${t("problem.title")}</h2>
      <p class="section-intro">${t("problem.intro")}</p>
    </div>
    <div class="choice-grid problem-type-grid">
      <button type="button" class="choice-card problem-type-card" data-spots>
        <span class="problem-type-card__icon" aria-hidden="true">${ICONS.leaf}</span>
        <span><span class="choice-card__label">${t("problem.spots")}</span><span class="choice-card__detail">${t("problem.spotsHelp")}</span></span>
      </button>
      <button type="button" class="choice-card problem-type-card" data-insects>
        <span class="problem-type-card__icon" aria-hidden="true">${INSECT_ICON}</span>
        <span><span class="choice-card__label">${t("problem.insects")}</span><span class="choice-card__detail">${t("problem.insectsHelp")}</span></span>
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
    <button type="button" class="back-button" data-back>← ${t("common.back")}</button>
    <div>
      ${stepProgressHtml(2)}
      <h2 id="photo-title" class="section-title">${t("photo.title")}</h2>
      <p class="section-intro">${t("photo.intro")}</p>
    </div>
    <div class="stack photo-actions">
      <div class="photo-file-control photo-file-control--camera">
        <label class="button button--primary camera-action" for="camera-photo">
          <span class="camera-action__icon" aria-hidden="true">${ICONS.camera}</span>
          <span>${t("photo.take")}</span>
          <span class="camera-action__help">${t("photo.takeHelp")}</span>
        </label>
        <input class="visually-hidden" id="camera-photo" data-camera type="file" accept="image/*" capture="environment" />
      </div>
      <div class="photo-file-control">
        <label class="button button--secondary" for="upload-photo"><span class="button__icon" aria-hidden="true">${ICONS.gallery}</span>${t("photo.upload")}</label>
        <input class="visually-hidden" id="upload-photo" data-upload type="file" accept="image/*" />
      </div>
      <button type="button" class="text-action" data-type>${t("photo.describe")}</button>
    </div>
    <section aria-labelledby="photo-guide-title" class="stack photo-guide-section" data-photo-guide>
      <h3 id="photo-guide-title" class="banner-title">${t("photo.guideTitle")}</h3>
      <ul class="photo-guide">
        <li class="photo-guide__item photo-guide__item--yes"><span class="photo-guide__frame" aria-hidden="true">${ICONS.leaf}</span><span class="photo-guide__verdict photo-guide__verdict--yes">✓ ${t("photo.guideYes")}</span><span>${t("photo.guideGood")}</span></li>
        <li class="photo-guide__item photo-guide__item--no"><span class="photo-guide__frame photo-guide__frame--far" aria-hidden="true">${ICONS.leaves}</span><span class="photo-guide__verdict photo-guide__verdict--no">✗ ${t("photo.guideNo")}</span><span>${t("photo.guideFar")}</span></li>
        <li class="photo-guide__item photo-guide__item--no"><span class="photo-guide__frame photo-guide__frame--dark" aria-hidden="true">${ICONS.leaf}</span><span class="photo-guide__verdict photo-guide__verdict--no">✗ ${t("photo.guideNo")}</span><span>${t("photo.guideDark")}</span></li>
      </ul>
      <p class="supporting-text">${t("photo.tipBody")}</p>
    </section>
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
    <button type="button" class="back-button" data-back>← ${t("common.back")}</button>
    <div>
      ${stepProgressHtml(2)}
      <h2 id="typing-title" class="section-title">${t("typing.title")}</h2>
      <p class="section-intro">${t("typing.intro")}</p>
    </div>
    <form class="stack typing-form" data-form>
      <label class="field-label" for="symptoms">${t("typing.field")}</label>
      <textarea id="symptoms" name="symptoms" rows="5" minlength="1" maxlength="500" required aria-describedby="typing-example"></textarea>
      <p id="typing-example" class="supporting-text">${t("typing.example")}</p>
      <div class="primary-action-area"><button class="button button--primary" type="submit">${t("typing.submit")}</button></div>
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

/**
 * Step 2b, "Check your photo" (brief section 6). The farmer sees the photo before it is sent and
 * can retake it without starting again. The object URL is revoked as soon as they choose.
 */
export function renderPhotoPreviewScreen(
  file: File,
  onUse: (file: File) => void,
  onRetake: () => void,
): HTMLElement {
  const section = document.createElement("section");
  section.className = "screen stack";
  section.setAttribute("aria-labelledby", "preview-title");
  section.innerHTML = `
    <div>
      ${stepProgressHtml(2)}
      <h2 id="preview-title" class="section-title">${t("photo.previewTitle")}</h2>
      <p class="section-intro">${t("photo.previewIntro")}</p>
    </div>
    <figure class="photo-preview" data-photo-frame>
      <img data-preview alt="${escapeHtml(t("photo.previewAlt"))}" />
      <figcaption class="supporting-text">${t("photo.previewTip")}</figcaption>
    </figure>
    <div class="stack photo-preview__actions">
      <button type="button" class="button button--primary" data-use>${t("photo.use")}</button>
      <button type="button" class="button button--secondary" data-retake>${t("photo.retake")}</button>
    </div>
  `;
  const image = section.querySelector<HTMLImageElement>("[data-preview]");
  let url: string | null = null;
  try {
    url = URL.createObjectURL(file);
    if (image) image.src = url;
  } catch {
    // A browser without object URLs still lets the farmer send the photo.
    image?.closest("figure")?.setAttribute("hidden", "");
  }
  const release = () => {
    if (url) URL.revokeObjectURL(url);
    url = null;
  };
  section.querySelector<HTMLButtonElement>("[data-use]")?.addEventListener("click", () => {
    release();
    onUse(file);
  });
  section.querySelector<HTMLButtonElement>("[data-retake]")?.addEventListener("click", () => {
    release();
    onRetake();
  });
  return section;
}
