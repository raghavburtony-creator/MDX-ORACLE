import { escapeHtml } from "../html";
import { language, SELECTABLE_LANGUAGES, setLanguage, t, type Language } from "../i18n";
import type { MessageKey } from "../i18n/en";

const LANGUAGE_NAMES: Record<Language, MessageKey> = {
  en: "language.english",
  fr: "language.french",
  mfe: "language.kreol",
};

/** Each option names its language in that language, so a farmer can find their own. */
const OPTION_LANG: Record<Language, string> = { en: "en", fr: "fr", mfe: "mfe" };

export function renderPageHeader(): HTMLElement {
  const header = document.createElement("header");
  header.className = "app-header";
  const current = language();
  const options = SELECTABLE_LANGUAGES.map(
    (code) =>
      `<option value="${code}" lang="${OPTION_LANG[code]}"${code === current ? " selected" : ""}>${escapeHtml(t(LANGUAGE_NAMES[code]))}</option>`,
  ).join("");
  header.innerHTML = `
    <div class="app-header__inner">
      <div class="page-header__copy">
        <p class="eyebrow">${t("app.eyebrow")}</p>
        <h1 class="app-title">${t("app.title")}</h1>
        <p class="page-header__subtitle">${t("app.subtitle")}</p>
      </div>
      <label class="language-control">
        <span>${t("language.label")}</span>
        <select data-language>${options}</select>
      </label>
    </div>
  `;
  const select = header.querySelector<HTMLSelectElement>("[data-language]");
  select?.addEventListener("change", () => {
    const next = select.value as Language;
    if (SELECTABLE_LANGUAGES.includes(next)) setLanguage(next);
  });
  return header;
}
