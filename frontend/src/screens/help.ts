import { escapeHtml } from "../html";
import { t, tSafe } from "../i18n";
import { renderNoticeFeed } from "../components/notice-card";
import type { MessageKey } from "../i18n/en";
import { EMERGENCY_NUMBERS_VERIFIED, SAFETY_STEP_KEYS } from "./result";

interface Topic {
  id: string;
  title: MessageKey;
  lines: readonly MessageKey[];
  /** Safety or FAREI-derived lines: rendered with the English original under Kreol (D-43). */
  safety?: boolean;
}

// The emergency banner is never inside a <details>: it is always expanded (#187).
// Help reuses wording the app already shows, and FAREI p.29-31 for safety. No new advice.
const TOPICS: readonly Topic[] = [
  { id: "photo", title: "help.photoTitle", lines: ["help.photoBody1", "help.photoBody2", "help.photoBody3", "help.photoBody4"] },
  { id: "describe", title: "help.describeTitle", lines: ["help.describeBody"] },
  { id: "result", title: "help.resultTitle", lines: ["help.resultBody1", "help.resultBody2", "help.resultBody3"] },
  {
    id: "treatment",
    title: "help.treatmentTitle",
    lines: ["help.treatmentBody1", "help.treatmentBody2", "help.treatmentBody3", "help.treatmentBody4"],
    safety: true,
  },
  { id: "safety", title: "result.safetyTitle", lines: SAFETY_STEP_KEYS, safety: true },
  { id: "unsure", title: "help.unsureTitle", lines: ["help.unsureBody"], safety: true },
];

function topic(item: Topic, open: boolean): string {
  const text = (key: MessageKey) => (item.safety ? tSafe(key) : escapeHtml(t(key)));
  return `
    <details class="help-topic" data-help="${item.id}"${open ? " open" : ""}>
      <summary class="help-topic__summary"><span class="help-topic__title">${escapeHtml(t(item.title))}</span></summary>
      <ul class="plain-list help-topic__body">${item.lines.map((key) => `<li>${text(key)}</li>`).join("")}</ul>
    </details>`;
}

export function renderHelpScreen(onReport: () => void): HTMLElement {
  const section = document.createElement("section");
  section.className = "screen stack help-screen";
  section.setAttribute("aria-labelledby", "help-title");
  section.innerHTML = `
    <div>
      <h2 id="help-title" class="section-title">${escapeHtml(t("help.title"))}</h2>
      <p class="section-intro">${escapeHtml(t("help.intro"))}</p>
    </div>
    <div class="help-topics">${TOPICS.map((item, index) => topic(item, index === 0)).join("")}</div>
    <section class="safety-banner safety-banner--danger help-emergency" aria-labelledby="help-emergency-title" data-emergency>
      <span class="safety-banner__icon" aria-hidden="true">!</span>
      <div class="safety-banner__content">
        <h3 id="help-emergency-title" class="banner-title">${tSafe("result.emergencyTitle")}</h3>
        <p>${tSafe("result.emergencyCall", { first: "114", second: "999" })}</p>
        <p class="call-row"><a class="button button--danger" href="tel:114">114</a><a class="button button--danger" href="tel:999">999</a></p>
        ${EMERGENCY_NUMBERS_VERIFIED ? "" : `<p data-unverified>${tSafe("result.emergencyUnverified")}</p>`}
      </div>
    </section>
    <p class="supporting-text" data-source>${tSafe("result.sourceLine")}</p>
    <button type="button" class="button button--primary help-report-action" data-report>${escapeHtml(t("home.reportAction"))}</button>
  `;
  section.insertBefore(renderNoticeFeed(), section.querySelector("[data-emergency]"));
  section.querySelector<HTMLButtonElement>("[data-report]")?.addEventListener("click", onReport);
  return section;
}
