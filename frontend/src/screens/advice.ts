import { escapeHtml } from "../html";
import { t } from "../i18n";
import type { ProblemRecord } from "../types";


/** Healthy and no-treatment outcomes use fixed local wording; only viruses need lookup. */
export function needsAdviceLookup(problem: Pick<ProblemRecord, "kind">): boolean {
  return problem.kind === "virus";
}

export function adviceMessage(
  problem: Pick<ProblemRecord, "kind">,
  databaseAdvice: string | null = null,
): string {
  if (problem.kind === "healthy") return t("advice.healthy");
  if (problem.kind === "virus") {
    return databaseAdvice?.trim() || t("advice.virusFallback");
  }
  return t("advice.noTreatment");
}

export function renderAdviceScreen(
  problem: Pick<ProblemRecord, "name" | "kind">,
  databaseAdvice: string | null,
  onRestart: () => void,
  onReport?: () => void,
): HTMLElement {
  const section = document.createElement("section");
  section.className = "screen stack advice-screen";
  section.setAttribute("aria-labelledby", "advice-title");
  const message = adviceMessage(problem, databaseAdvice);

  section.innerHTML = `
    <div class="safety-banner safety-banner--info advice-card" role="status">
      <span class="safety-banner__icon" aria-hidden="true">i</span>
      <div class="safety-banner__content">
        <h2 id="advice-title" class="banner-title">${escapeHtml(problem.name)}</h2>
        <p><strong>${t("advice.only")}</strong></p>
        <p data-advice-message>${escapeHtml(message)}</p>
        <p>${t("advice.questionsSkipped")}</p>
      </div>
    </div>
    <div class="stack result-actions">
      ${onReport ? `<button type="button" class="button button--primary" data-report>${t("report.sendToOfficer")}</button>` : ""}
      <button type="button" class="button button--secondary" data-restart>${t("common.startAgain")}</button>
    </div>
  `;
  section.querySelector<HTMLButtonElement>("[data-restart]")?.addEventListener("click", onRestart);
  section.querySelector<HTMLButtonElement>("[data-report]")?.addEventListener("click", onReport ?? (() => undefined));
  return section;
}
