import { t } from "../i18n";
import { escapeHtml } from "../html";
import type { ProblemRecord, RecommendReply, TapAnswers, TreatmentRow } from "../types";

// Fixed lines the spec requires (A9, issue #11). Do not reword.
export const SPRAY_LINE = "Spray until the leaves are evenly wet; stop before they drip";
export const BIGGER_FIELD_LINE = "For a bigger field, refill and add the same amount each time";
export const SOURCE_LINE =
  "Source: FAREI Guide Agricole 2019. Check with FAREI before use. The product label overrides the app.";
export const RESTRICTED_LINE =
  "Restricted: a permit is needed to buy or use this. Check with FAREI before use.";
export const NO_SAFE_OPTION = "No safe option in our data. Contact FAREI.";
// Q-05: with 0 days to harvest and every product hidden.
export const HARVEST_FIRST =
  "Harvest first. Nothing in our data is safe to spray this close to harvest. Contact FAREI.";
export const NO_TREATMENT_ADVICE = "No FAREI treatment listed. Contact FAREI.";
export const WATER_LINE =
  "Leave an unsprayed strip next to the water. Don't mix or fill your sprayer near it. Our cautious trigger is 16 m from the water.";
export const PEST_LINE =
  "Spray only when the pests are present. Do not repeat the same product or chemical family (FAREI p.428).";

// ASSUMPTION: SAMU 114 or 999 come from P2.6 (UK travel advice), not from a Mauritian source.
// [verify] Confirm the numbers before the demo, then set this to true to drop the notice.
export const EMERGENCY_NUMBERS_VERIFIED = false;

// Safety steps from FAREI p.29-31 as summarised in docs/research/agriculture.md P2.3.
// The rinse-water step is left out: FAREI and the Ministry's Code of Practice differ (P2.3 item 8).
export const SAFETY_STEPS: ReadonlyArray<string> = [
  "Wear a raincoat, gloves, boots, goggles and a mask (p.29-30).",
  "Half fill the sprayer with water, add the product, then top up. Never prepare more than needed (p.29).",
  "Do not spray in wind, rain or heat. Spray early morning or late afternoon (p.30).",
  "Wash your equipment away from rivers. Rinse empty containers 3 times, pierce them and never reuse them (p.30-31).",
  "Store pesticides outside the home, locked (p.31).",
];

/** Up to 2 decimals, no trailing zeros: 16, 20.8, 0.25. */
export function formatNumber(value: number): string {
  return String(Number(value.toFixed(2)));
}

export function productName(row: TreatmentRow): string {
  const name = row.product_name?.trim();
  if (name) return name;
  const ingredient = [row.active_ingredient, row.active_ingredient_2]
    .filter((part): part is string => Boolean(part?.trim()))
    .join(" + ");
  const base = ingredient || "Product";
  return row.formulation?.trim() ? `${base} ${row.formulation.trim()}` : base;
}

/** A row is hidden when the database says so, or its legal status is banned or phase-out. */
export function isHidden(row: TreatmentRow): boolean {
  return (
    row.hide_reason !== null ||
    row.legal_status === "BANNED" ||
    row.legal_status === "PHASE_OUT"
  );
}

/** "Being phased out" for PHASE_OUT, never "banned" or "illegal" (Q-09, D-15). */
export function hiddenReasonText(row: TreatmentRow): string {
  // Legal status wins over a harvest wait, so a phase-out reason is never lost.
  const reason =
    row.legal_status === "PHASE_OUT" || row.legal_status === "BANNED"
      ? row.legal_status
      : (row.hide_reason ?? row.legal_status);
  if (reason === "PHASE_OUT") return "Hidden: being phased out";
  if (reason === "BANNED") return "Hidden: on the banned list";
  if (reason === "HARVEST_WAIT") {
    return row.phi_days === null
      ? "Hidden: needs more days before harvest"
      : `Hidden: needs ${formatNumber(row.phi_days)} ${row.phi_days === 1 ? "day" : "days"} before harvest`;
  }
  return "Hidden: not safe to show";
}

/** Missing values stay unknown, never 0; use the same farmer-facing wording everywhere. */
export const MISSING_WAITING_TIME = "Not in our data. Ask FAREI before spraying";

export function daysText(value: number | null): string {
  if (value === null) return MISSING_WAITING_TIME;
  return `${formatNumber(value)} ${value === 1 ? "day" : "days"}`;
}

export function hoursText(value: number | null): string {
  if (value === null) return MISSING_WAITING_TIME;
  return `${formatNumber(value)} ${value === 1 ? "hour" : "hours"}`;
}

export function intervalText(row: TreatmentRow): string | null {
  const { interval_min_days: min, interval_max_days: max } = row;
  if (min === null && max === null) return null;
  if (min === null || max === null || min === max) {
    return `Repeat every ${formatNumber((min ?? max) as number)} days`;
  }
  return `Repeat every ${formatNumber(min)}-${formatNumber(max)} days`;
}

function amountText(value: number | null, unit: string | null): string | null {
  if (value === null || !unit) return null;
  return `${formatNumber(value)} ${unit}`;
}

export type ResultKind = "treatments" | "all-hidden" | "no-rows";

export function splitRows(rows: readonly TreatmentRow[]): {
  shown: TreatmentRow[];
  hidden: TreatmentRow[];
} {
  const ordered = [...rows].sort((a, b) => a.sort_order - b.sort_order);
  return { shown: ordered.filter((row) => !isHidden(row)), hidden: ordered.filter(isHidden) };
}

function hiddenList(hidden: readonly TreatmentRow[]): string {
  if (hidden.length === 0) return "";
  const items = hidden
    .map(
      (row) =>
        `<li data-hidden-row><strong>${escapeHtml(productName(row))}</strong> <span>${escapeHtml(hiddenReasonText(row))}</span><small data-source-verification>${escapeHtml(sourceAndVerificationText(row))}</small></li>`,
    )
    .join("");
  return `<section class="hidden-products" aria-labelledby="hidden-title"><h3 id="hidden-title" class="banner-title">Hidden products: do not use</h3><ul class="plain-list">${items}</ul></section>`;
}

export function verificationText(row: TreatmentRow): string {
  switch (row.verification) {
    case "VERIFIED": return "Checked";
    case "UNVERIFIED":
    case "UNDER_REVIEW": return "Not yet checked";
    case "SUPERSEDED": return "Superseded";
    default: return "Status not confirmed";
  }
}

export function sourceAndVerificationText(row: TreatmentRow): string {
  const title = row.source?.title?.trim()
    || (row.source_page !== null ? "FAREI Guide Agricole 2019" : null);
  const page = row.source?.page ?? row.source_page;
  const pageText = page === null ? "" : `, p.${page}`;
  const sourceText = title ? `Source: ${title}${pageText}` : "Source not confirmed";
  return `${sourceText} · ${verificationText(row)}`;
}

function productCard(row: TreatmentRow, tankLitres: number, primary: boolean): string {
  const amount = amountText(row.amount_per_tank, row.amount_unit);
  const partnerAmount = amountText(row.partner_amount_per_tank, row.partner_amount_unit);
  const interval = intervalText(row);
  const ingredient = [row.active_ingredient, row.active_ingredient_2].filter(Boolean).join(" + ");
  const provenance = sourceAndVerificationText(row);
  const amountBlock = amount
    ? `<div class="metric" data-amount><span class="metric-label">Amount for one ${formatNumber(tankLitres)} L tank</span><span class="metric-value">${escapeHtml(amount)}</span></div>`
    : `<div class="metric" data-amount><span class="metric-label">Amount for one ${formatNumber(tankLitres)} L tank</span><span class="metric-value metric-value--text">${escapeHtml(row.instruction_text?.trim() || "Not in our data. Ask FAREI.")}</span></div>`;
  const partnerBlock =
    row.partner_name && partnerAmount
      ? `<div class="metric" data-partner><span class="metric-label">Mix in ${escapeHtml(row.partner_name)}</span><span class="metric-value">${escapeHtml(partnerAmount)}</span></div>`
      : row.partner_name
        ? `<div class="metric" data-partner><span class="metric-label">Mix in ${escapeHtml(row.partner_name)}</span><span class="metric-value metric-value--text">Amount not in our data</span></div>`
        : "";
  const restricted =
    row.restricted_flag === "Y" || row.legal_status === "RESTRICTED"
      ? `<div class="safety-banner safety-banner--restricted" role="note"><span class="safety-banner__icon" aria-hidden="true">!</span><div class="safety-banner__content"><p><strong>${escapeHtml(RESTRICTED_LINE)}</strong></p></div></div>`
      : "";
  const lines = amount
    ? `<ul class="safety-lines"><li>${SPRAY_LINE}</li><li>${BIGGER_FIELD_LINE}</li></ul>`
    : "";
  return `
    <article class="result-card" data-product-card${primary ? " data-primary" : ""}>
      <div class="result-card__header">
        <div>
          <h3 class="state-title">${escapeHtml(productName(row))}</h3>
          ${ingredient && row.product_name ? `<p>${escapeHtml(ingredient)}</p>` : ""}
          ${row.chemical_family ? `<p>Chemical family: ${escapeHtml(row.chemical_family)}</p>` : ""}
        </div>
        <span class="status-chip ${row.product_type === "biological" ? "status-chip--recommended" : "status-chip--unknown"}">${escapeHtml(row.product_type === "biological" ? "Biological" : row.product_type === "chemical" ? "Chemical" : "Product")}</span>
      </div>
      ${restricted}
      <div class="metric-grid">${amountBlock}${partnerBlock}</div>
      ${lines}
      <dl class="wait-list">
        <div data-wait="reentry"><dt>Wait before going back in</dt><dd>${escapeHtml(hoursText(row.reentry_hours))}</dd></div>
        <div data-wait="harvest"><dt>Wait before harvest</dt><dd>${escapeHtml(daysText(row.phi_days))}</dd></div>
      </dl>
      ${interval ? `<p data-interval>${escapeHtml(interval)}</p>` : ""}
      ${row.notes?.trim() ? `<p data-notes>${escapeHtml(row.notes.trim())}</p>` : ""}
      <p class="supporting-text" data-source-verification>${escapeHtml(provenance)}</p>
    </article>`;
}

export function resultKind(rows: readonly TreatmentRow[]): ResultKind {
  if (rows.length === 0) return "no-rows";
  return splitRows(rows).shown.length === 0 ? "all-hidden" : "treatments";
}

export function renderResultScreen(
  problem: Pick<ProblemRecord, "name" | "kind">,
  reply: RecommendReply,
  answers: TapAnswers,
  onRestart: () => void,
  onReport?: () => void,
): HTMLElement {
  const section = document.createElement("section");
  section.className = "screen stack";
  section.setAttribute("aria-labelledby", "result-title");
  const kind = resultKind(reply.treatments);
  const { shown, hidden } = splitRows(reply.treatments);
  const parts: string[] = [];

  parts.push(`<div><p class="step-label">Result</p><h2 id="result-title" class="section-title">${escapeHtml(problem.name)}</h2></div>`);

  if (reply.mock) {
    parts.push(
      `<div class="safety-banner safety-banner--warning" role="note" data-demo><span class="safety-banner__icon" aria-hidden="true">!</span><div class="safety-banner__content"><p><strong>Demo data. Not real advice.</strong></p></div></div>`,
    );
  }

  if (kind === "no-rows") {
    const advice = reply.advice?.trim() || NO_TREATMENT_ADVICE;
    parts.push(
      `<div class="safety-banner safety-banner--info" role="status" data-no-rows><span class="safety-banner__icon" aria-hidden="true">i</span><div class="safety-banner__content"><p><strong>Advice only. No spray.</strong></p><p>${escapeHtml(advice)}</p></div></div>`,
    );
  } else if (kind === "all-hidden") {
    const message = answers.days_to_harvest === 0 ? HARVEST_FIRST : NO_SAFE_OPTION;
    parts.push(
      `<div class="safety-banner safety-banner--danger" role="alert" data-all-hidden><span class="safety-banner__icon" aria-hidden="true">!</span><div class="safety-banner__content"><p><strong>${escapeHtml(message)}</strong></p></div></div>`,
    );
    if (reply.advice?.trim()) parts.push(`<p data-advice>${escapeHtml(reply.advice.trim())}</p>`);
  } else {
    if (answers.water_nearby !== "no") {
      parts.push(
        `<div class="safety-banner safety-banner--water" role="note" data-water><span class="safety-banner__icon" aria-hidden="true">!</span><div class="safety-banner__content"><p>${escapeHtml(WATER_LINE)}</p><p>16 m is a cautious trigger, not a legal spraying distance.</p></div></div>`,
      );
    }
    if (problem.kind === "insect" || problem.kind === "mite") {
      parts.push(`<p data-pest-note><strong>${escapeHtml(PEST_LINE)}</strong></p>`);
    }
    if (reply.advice?.trim()) parts.push(`<p data-advice>${escapeHtml(reply.advice.trim())}</p>`);
    const [first, ...others] = shown;
    if (first) parts.push(productCard(first, answers.tank_litres, true));
    if (others.length > 0) {
      parts.push(
        `<details class="more-options" data-more-options><summary class="button button--secondary">More options (${others.length})</summary><div class="stack">${others.map((row) => productCard(row, answers.tank_litres, false)).join("")}</div></details>`,
      );
    }
  }

  parts.push(hiddenList(hidden));

  if (kind !== "no-rows") {
    parts.push(
      `<section aria-labelledby="safety-title" data-safety><h3 id="safety-title" class="banner-title">Staying safe</h3><ul class="plain-list">${SAFETY_STEPS.map((step) => `<li>${escapeHtml(step)}</li>`).join("")}</ul></section>`,
    );
  }

  parts.push(
    `<section class="safety-banner safety-banner--danger" aria-labelledby="emergency-title" data-emergency><span class="safety-banner__icon" aria-hidden="true">!</span><div class="safety-banner__content"><h3 id="emergency-title" class="banner-title">Feeling unwell after spraying?</h3><p>Call SAMU <a href="tel:114">114</a> or <a href="tel:999">999</a>.</p>${EMERGENCY_NUMBERS_VERIFIED ? "" : `<p data-unverified>These numbers are still to be confirmed.</p>`}</div></section>`,
  );
  parts.push(`<p class="supporting-text" data-source>${escapeHtml(SOURCE_LINE)}</p>`);
  if (onReport) {
    parts.push(`<button type="button" class="button button--primary" data-report>${t("report.sendToOfficer")}</button>`);
  }
  parts.push(`<button type="button" class="button button--secondary" data-restart>Start again</button>`);

  section.innerHTML = parts.join("");
  section.querySelector<HTMLButtonElement>("[data-restart]")?.addEventListener("click", onRestart);
  section.querySelector<HTMLButtonElement>("[data-report]")?.addEventListener("click", onReport ?? (() => undefined));
  return section;
}
