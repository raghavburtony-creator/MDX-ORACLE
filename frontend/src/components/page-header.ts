import { t } from "../i18n";

export function renderPageHeader(): HTMLElement {
  const header = document.createElement("header");
  header.className = "app-header";
  header.innerHTML = `
    <div class="app-header__inner">
      <div class="page-header__copy">
        <p class="eyebrow">${t("app.eyebrow")}</p>
        <h1 class="app-title">${t("app.title")}</h1>
        <p class="page-header__subtitle">${t("app.subtitle")}</p>
      </div>
    </div>
  `;
  return header;
}
