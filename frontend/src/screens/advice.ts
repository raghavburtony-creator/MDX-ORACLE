import { escapeHtml } from "../html";
import { t } from "../i18n";
import type { ProblemRecord, RecommendReply } from "../types";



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

/** Hidden rows are not treatment options available to a farmer. */
export function recommendationReadyMessage(
  _reply: Pick<RecommendReply, "treatments">,
): string {
  return t("advice.readyMessage");
}

export function renderAdviceScreen(
  problem: Pick<ProblemRecord, "name" | "kind">,
  databaseAdvice: string | null,
  onRestart: () => void,
): HTMLElement {
  const section = document.createElement("section");
  section.className = "screen stack";
  section.setAttribute("aria-labelledby", "advice-title");
  const message = adviceMessage(problem, databaseAdvice);

  section.innerHTML = `
    <div class="safety-banner safety-banner--info" role="status">
      <span class="safety-banner__icon" aria-hidden="true">i</span>
      <div class="safety-banner__content">
        <h2 id="advice-title" class="banner-title">${escapeHtml(problem.name)}</h2>
        <p><strong>${t("advice.only")}</strong></p>
        <p data-advice-message>${escapeHtml(message)}</p>
        <p>${t("advice.questionsSkipped")}</p>
      </div>
    </div>
    <button type="button" class="button button--secondary" data-restart>${t("common.startAgain")}</button>
  `;
  section.querySelector<HTMLButtonElement>("[data-restart]")?.addEventListener("click", onRestart);
  return section;
}
