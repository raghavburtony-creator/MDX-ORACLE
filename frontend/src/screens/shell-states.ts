import { ICONS } from "../components/icons";
import { escapeHtml } from "../html";
import { t } from "../i18n";

// Global loading, error and contact screens (#185), moved out of main.ts unchanged in wording
// so they can be tested. Server error text is shown as text and never translated (D-43).

export type LoadingKey = "loading.photo" | "loading.symptoms" | "loading.treatments" | "loading.advice";

export function renderLoadingScreen(messageKey: LoadingKey): HTMLElement {
  const section = document.createElement("section");
  section.className = "screen";
  section.setAttribute("aria-live", "polite");
  section.innerHTML = `<div class="state-card state-card--hero loading-row"><span class="spinner" aria-hidden="true"></span><div><h2 class="state-title">${t("loading.title")}</h2><p>${t(messageKey)}…</p></div></div>`;
  return section;
}

export function renderErrorScreen(message: string, onRetry: () => void): HTMLElement {
  const section = document.createElement("section");
  section.className = "screen stack";
  section.innerHTML = `
    <div class="state-card state-card--error state-card--hero" role="alert">
      <span class="state-card__icon" aria-hidden="true">${ICONS.alert}</span>
      <h2 class="state-title">${t("error.title")}</h2>
      <p>${escapeHtml(message)}</p>
    </div>
    <button type="button" class="button button--primary">${t("common.tryAgain")}</button>
  `;
  section.querySelector("button")?.addEventListener("click", onRetry);
  return section;
}

export function renderContactScreen(onStartAgain: () => void): HTMLElement {
  const section = document.createElement("section");
  section.className = "screen stack";
  section.innerHTML = `
    <div class="safety-banner safety-banner--info" role="status">
      <span class="safety-banner__icon" aria-hidden="true">i</span>
      <div class="safety-banner__content">
        <h2 class="banner-title">${t("contact.title")}</h2>
        <p>${t("contact.body")}</p>
      </div>
    </div>
    <button type="button" class="button button--secondary">${t("common.startAgain")}</button>
  `;
  section.querySelector("button")?.addEventListener("click", onStartAgain);
  return section;
}
