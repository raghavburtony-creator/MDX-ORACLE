import { t } from "../i18n";

/** The report journey has four steps (brief section 6): crop, show the problem, what we see, confirm. */
export const REPORT_STEPS = 4;

/**
 * "Step 2 of 4" in words plus a segmented bar. The words carry the meaning; the bar is
 * decoration only, so colour is never the only cue (WCAG 1.4.1).
 */
export function stepProgressHtml(step: number, total = REPORT_STEPS): string {
  const segments = Array.from(
    { length: total },
    (_, index) => `<span class="step-progress__segment${index < step ? " step-progress__segment--done" : ""}"></span>`,
  ).join("");
  return `<div class="step-progress" data-step="${step}"><p class="step-label">${t("common.stepOf", { n: step, total })}</p><span class="step-progress__bar" aria-hidden="true">${segments}</span></div>`;
}
