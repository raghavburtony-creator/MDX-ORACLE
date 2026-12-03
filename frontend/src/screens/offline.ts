import { ICONS } from "../components/icons";
import { t } from "../i18n";

/** "No signal" screen (#185): never shows advice, only the reason and Try again. */
export function renderOfflineScreen(onRetry: () => void): HTMLElement {
  const section = document.createElement("section");
  section.className = "screen stack";
  section.setAttribute("aria-labelledby", "offline-title");
  section.innerHTML = `
    <div class="state-card state-card--offline state-card--hero" role="alert">
      <span class="state-card__icon" aria-hidden="true">${ICONS.offlineLarge}</span>
      <h2 id="offline-title" class="state-title">${t("offline.title")}</h2>
      <p>${t("offline.body")}</p>
    </div>
    <button type="button" class="button button--primary">${t("common.tryAgain")}</button>
  `;
  section.querySelector("button")?.addEventListener("click", onRetry);
  return section;
}
