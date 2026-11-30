import { t } from "../i18n";

export function renderOfflineScreen(onRetry: () => void): HTMLElement {
  const section = document.createElement("section");
  section.className = "screen stack";
  section.setAttribute("aria-labelledby", "offline-title");
  section.innerHTML = `
    <div class="state-card state-card--offline" role="alert">
      <h2 id="offline-title" class="state-title">${t("offline.title")}</h2>
      <p>${t("offline.body")}</p>
    </div>
    <button type="button" class="button button--primary">${t("common.tryAgain")}</button>
  `;
  section.querySelector("button")?.addEventListener("click", onRetry);
  return section;
}
