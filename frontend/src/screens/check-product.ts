import { escapeHtml } from "../html";
import { t, tSafe } from "../i18n";
import type { MessageKey } from "../i18n/en";
import type { CheckProductReply, ProductMatch, ProductStatus } from "../types";

// Fixed wording for "Check my product" (A9, D-15, Q-09). The status always comes from the reply;
// the screen only explains it. Phase-out never says "banned" or "illegal" (Q-09).
export const MIN_LENGTH = 3;
export const EMPTY_MESSAGE = "Type a product or chemical name.";
export const SHORT_MESSAGE = `Type at least ${MIN_LENGTH} letters.`;
export const NO_MATCH_MESSAGE =
  "No match in our lists. This does not mean it is safe. Check the label and ask FAREI before use.";
export const ERROR_MESSAGE =
  "We could not check this product. Do not assume it is safe. Try again, or ask FAREI.";
export const UNKNOWN_LINE = "Unknown does not mean safe";
export const RECOMMENDED_LINE = "In our tomato data";
// Unknown, but a row in our data names it: it exists there and no person has checked it (D-38).
export const UNCHECKED_EXPLANATION = `${UNKNOWN_LINE}. It is in our data but not yet checked by a person. Check the label and ask FAREI before use.`;

interface StatusText {
  label: string;
  chip: string;
  explanation: string;
  labelKey: MessageKey;
  explanationKey: MessageKey;
}

export const STATUS_TEXT: Record<ProductStatus, StatusText> = {
  BANNED: {
    labelKey: "check.bannedLabel",
    explanationKey: "check.bannedExplanation",
    label: "Banned",
    chip: "banned",
    explanation: "On the banned list. Do not buy or use it. Ask FAREI what to use instead.",
  },
  PHASE_OUT: {
    labelKey: "check.phaseOutLabel",
    explanationKey: "check.phaseOutExplanation",
    label: "Phasing out",
    chip: "phase-out",
    explanation: "Being phased out. Do not buy it. Ask FAREI what to use instead.",
  },
  RESTRICTED: {
    labelKey: "check.restrictedLabel",
    explanationKey: "result.restrictedLine",
    label: "Restricted",
    chip: "restricted",
    explanation: "Restricted: a permit is needed to buy or use this. Check with FAREI before use.",
  },
  RECOMMENDED: {
    labelKey: "check.recommendedLabel",
    explanationKey: "check.recommendedExplanation",
    label: "Recommended",
    chip: "recommended",
    explanation: `${RECOMMENDED_LINE}. This only means FAREI lists it for a tomato problem we cover. It does not mean it suits your crop. Check the label and ask FAREI.`,
  },
  UNKNOWN: {
    labelKey: "check.unknownLabel",
    explanationKey: "check.unknownExplanation",
    label: "Unknown",
    chip: "unknown",
    explanation: `${UNKNOWN_LINE}. We could not find it on our lists. Check the label and ask FAREI before use.`,
  },
};

/** Banner tone per status (#186): banned is the danger banner; Recommended and Unknown stay plain text (D-32). */
const STATUS_BANNER: Partial<Record<ProductStatus, { tone: string; icon: string }>> = {
  BANNED: { tone: "danger", icon: "!" },
  PHASE_OUT: { tone: "warning", icon: "!" },
  RESTRICTED: { tone: "restricted", icon: "!" },
};

const ORDER: readonly ProductStatus[] = ["BANNED", "PHASE_OUT", "RESTRICTED", "RECOMMENDED", "UNKNOWN"];

/** A status we do not know is shown as UNKNOWN: fail closed, never safe. */
export function normaliseStatus(value: unknown): ProductStatus {
  return ORDER.includes(value as ProductStatus) ? (value as ProductStatus) : "UNKNOWN";
}

/** The status the screen shows. Recommended needs a checked row (D-38): any other check state
 * reads Unknown, so an old or odd reply never looks approved. No `verification` field (an older
 * backend) leaves the status as sent. */
export function shownStatus(match: ProductMatch): ProductStatus {
  const status = normaliseStatus(match.status);
  if (status === "RECOMMENDED" && match.verification !== undefined && match.verification !== "VERIFIED") {
    return "UNKNOWN";
  }
  return status;
}

/** Every row, worst status first; rows with the same status keep the reply's order. */
export function sortMatches(matches: readonly ProductMatch[]): ProductMatch[] {
  return matches
    .map((match, index) => ({ match, index }))
    .sort(
      (a, b) =>
        ORDER.indexOf(shownStatus(a.match)) - ORDER.indexOf(shownStatus(b.match)) ||
        a.index - b.index,
    )
    .map(({ match }) => match);
}

function matchCard(match: ProductMatch): string {
  const status = shownStatus(match);
  const text = STATUS_TEXT[status];
  // Unknown with a source: never "not on our lists" (it is). Without one, the old wording stays.
  const explanationKey: MessageKey =
    status === "UNKNOWN" && match.source?.title ? "check.uncheckedExplanation" : text.explanationKey;
  const banner = STATUS_BANNER[status];
  const explanation = banner
    ? `<div class="safety-banner safety-banner--${banner.tone}" role="note" data-status-banner><span class="safety-banner__icon" aria-hidden="true">${banner.icon}</span><div class="safety-banner__content"><p data-explanation><strong>${tSafe(explanationKey)}</strong></p></div></div>`
    : `<p data-explanation>${tSafe(explanationKey)}</p>`;
  const name = match.matched_name?.trim() || match.active_ingredient?.trim() || t("check.thisProduct");
  const ingredient = match.active_ingredient?.trim();
  const details = [
    ingredient && ingredient.toLowerCase() !== name.toLowerCase()
      ? `<p data-ingredient>${escapeHtml(t("check.chemical", { name: ingredient }))}</p>`
      : "",
    match.match_type ? `<p data-match-type>${escapeHtml(t("check.matchedAs", { type: match.match_type }))}</p>` : "",
    match.list_name?.trim() ? `<p data-list-name>${escapeHtml(t("check.list", { name: match.list_name.trim() }))}</p>` : "",
  ].join("");
  return `
    <article class="result-card match-card match-card--${text.chip}" data-match data-status="${status}">
      <div class="result-card__header">
        <h3 class="state-title">${escapeHtml(name)}</h3>
        <span class="status-chip status-chip--${text.chip}" data-status-label>${escapeHtml(t(text.labelKey))}</span>
      </div>
      ${explanation}
      ${details}
    </article>`;
}

export function renderMatches(reply: CheckProductReply): string {
  const demo = reply.mock
    ? `<div class="safety-banner safety-banner--warning" role="note" data-demo><span class="safety-banner__icon" aria-hidden="true">!</span><div class="safety-banner__content"><p><strong>${tSafe("result.demoData")}</strong></p></div></div>`
    : "";
  const body =
    reply.matches.length === 0
      ? `<div class="safety-banner safety-banner--info" data-no-match><span class="safety-banner__icon" aria-hidden="true">i</span><div class="safety-banner__content"><p><strong>${tSafe("check.noMatch")}</strong></p></div></div>`
      : sortMatches(reply.matches).map(matchCard).join("");
  return `${demo}${body}<p class="supporting-text" data-source>${tSafe("result.sourceLine")}</p>`;
}

export function renderCheckProductScreen(
  check: (query: string) => Promise<CheckProductReply>,
  onBack: () => void,
): HTMLElement {
  const section = document.createElement("section");
  section.className = "screen stack";
  section.setAttribute("aria-labelledby", "check-title");
  section.innerHTML = `
    <div>
      <h2 id="check-title" class="section-title">${escapeHtml(t("check.title"))}</h2>
      <p class="section-intro">${escapeHtml(t("check.intro"))}</p>
    </div>
    <form class="stack check-form" data-check-form novalidate>
      <label class="field-label" for="product-query">${escapeHtml(t("check.field"))}</label>
      <input id="product-query" name="q" type="text" inputmode="search" autocomplete="off" autocapitalize="off" spellcheck="false" maxlength="200" aria-describedby="product-hint product-error" />
      <p id="product-hint" class="supporting-text">${escapeHtml(t("check.hint", { min: MIN_LENGTH }))}</p>
      <p id="product-error" class="field-error" role="alert" data-error hidden></p>
      <button type="submit" class="button button--primary">${escapeHtml(t("check.submit"))}</button>
    </form>
    <div class="stack" data-results aria-live="polite" aria-label="${escapeHtml(t("check.results"))}" tabindex="-1"></div>
    <button type="button" class="button button--secondary" data-back>${escapeHtml(t("common.back"))}</button>
  `;

  const form = section.querySelector<HTMLFormElement>("[data-check-form]");
  const input = section.querySelector<HTMLInputElement>("#product-query");
  const error = section.querySelector<HTMLElement>("[data-error]");
  const results = section.querySelector<HTMLElement>("[data-results]");
  const submit = section.querySelector<HTMLButtonElement>('button[type="submit"]');
  if (!form || !input || !error || !results || !submit) throw new Error("Check product screen is incomplete.");

  let latest = 0;

  function setError(message: string | null): void {
    error!.hidden = message === null;
    error!.textContent = message ?? "";
    if (message === null) input!.removeAttribute("aria-invalid");
    else input!.setAttribute("aria-invalid", "true");
  }

  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    const query = input.value.trim();
    results.replaceChildren();
    if (query.length === 0) return setError(t("check.empty"));
    if (query.length < MIN_LENGTH) return setError(t("check.short", { min: MIN_LENGTH }));
    setError(null);
    const ticket = ++latest;
    submit.disabled = true;
    results.innerHTML = `<div class="state-card loading-row" data-loading><span class="spinner" aria-hidden="true"></span><p>${escapeHtml(t("check.checking"))}</p></div>`;
    try {
      const reply = await check(query);
      if (ticket !== latest) return;
      results.innerHTML = renderMatches(reply);
    } catch {
      if (ticket !== latest) return;
      // Fail closed: never imply the product is safe when the check did not run.
      results.innerHTML = `<div class="state-card state-card--error" data-failed><p>${tSafe("check.error")}</p></div>`;
    } finally {
      if (ticket === latest) submit.disabled = false;
    }
    if (ticket === latest) results.focus({ preventScroll: false });
  });

  section.querySelector<HTMLButtonElement>("[data-back]")?.addEventListener("click", onBack);
  return section;
}
