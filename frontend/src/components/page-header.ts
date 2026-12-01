import { language, setLanguage, t } from "../i18n";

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
      <label class="language-control">
        <span>${t("language.label")}</span>
        <select data-language aria-label="${t("language.label")}">
          <option value="en">${t("language.english")}</option>
        </select>
      </label>
    </div>
  `;
  const select = header.querySelector<HTMLSelectElement>("[data-language]");
  if (select) {
    if (language() !== "en") setLanguage("en");
    select.value = "en";
    select.addEventListener("change", () => setLanguage("en"));
  }
  return header;
}
