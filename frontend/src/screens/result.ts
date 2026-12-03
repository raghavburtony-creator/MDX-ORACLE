import { t, tSafe } from "../i18n";
import type { MessageKey } from "../i18n/en";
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
export const SAFETY_STEP_KEYS: ReadonlyArray<MessageKey> = [
  "result.safetyRaincoat",
  "result.safetyHalfFill",
  "result.safetyWind",
  "result.safetyWash",
  "result.safetyStore",
];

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
  const base = ingredient || t("result.productFallback");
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
function hiddenReason(row: TreatmentRow): { key: MessageKey; values: Record<string, string> } {
  // Legal status wins over a harvest wait, so a phase-out reason is never lost.
  const reason =
    row.legal_status === "PHASE_OUT" || row.legal_status === "BANNED"
      ? row.legal_status
      : (row.hide_reason ?? row.legal_status);
  if (reason === "PHASE_OUT") return { key: "result.hiddenPhaseOut", values: {} };
  if (reason === "BANNED") return { key: "result.hiddenBanned", values: {} };
  if (reason === "HARVEST_WAIT") {
    return row.phi_days === null
      ? { key: "result.hiddenWaitMissing", values: {} }
      : {
          key: "result.hiddenWait",
          values: {
            days: formatNumber(row.phi_days),
            unit: t(row.phi_days === 1 ? "result.day" : "result.days"),
          },
        };
  }
  return { key: "result.hiddenNotSafe", values: {} };
}

export function hiddenReasonText(row: TreatmentRow): string {
  const { key, values } = hiddenReason(row);
  return t(key, values);
}

function hiddenReasonHtml(row: TreatmentRow): string {
  const { key, values } = hiddenReason(row);
  return tSafe(key, values);
}

/** Missing values stay unknown, never 0; use the same farmer-facing wording everywhere. */
export const MISSING_WAITING_TIME = "Not in our data. Ask FAREI before spraying";

export function daysText(value: number | null): string {
  if (value === null) return t("result.missingWait");
  return `${formatNumber(value)} ${t(value === 1 ? "result.day" : "result.days")}`;
}

export function hoursText(value: number | null): string {
  if (value === null) return t("result.missingWait");
  return `${formatNumber(value)} ${t(value === 1 ? "result.hour" : "result.hours")}`;
}

export function intervalText(row: TreatmentRow): string | null {
  const { interval_min_days: min, interval_max_days: max } = row;
  if (min === null && max === null) return null;
  if (min === null || max === null || min === max) {
    return t("result.repeatEvery", { interval: formatNumber((min ?? max) as number) });
  }
  return t("result.repeatEvery", { interval: `${formatNumber(min)}-${formatNumber(max)}` });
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
        `<li data-hidden-row><strong>${escapeHtml(productName(row))}</strong> <span>${hiddenReasonHtml(row)}</span><small data-source-verification>${escapeHtml(sourceAndVerificationText(row))}</small></li>`,
    )
    .join("");
  return `<section class="hidden-products result-section" aria-labelledby="hidden-title" data-hidden-products><h3 id="hidden-title" class="banner-title">${tSafe("result.hiddenTitle")}</h3><ul class="plain-list">${items}</ul></section>`;
}

export function verificationText(row: TreatmentRow): string {
  switch (row.verification) {
    case "VERIFIED": return t("result.checked");
    case "UNVERIFIED":
    case "UNDER_REVIEW": return t("result.notYetChecked");
    case "SUPERSEDED": return t("result.superseded");
    default: return t("result.statusNotConfirmed");
  }
}

export function sourceAndVerificationText(row: TreatmentRow): string {
  const title = row.source?.title?.trim()
    || (row.source_page !== null ? t("result.sourceName") : null);
  const page = row.source?.page ?? row.source_page;
  const pageText = page === null ? "" : `, p.${page}`;
  const sourceText = title
    ? t("result.sourceWithTitle", { title, page: pageText })
    : t("result.sourceNotConfirmed");
  return `${sourceText} · ${verificationText(row)}`;
}

/** A safety banner. `body` is HTML that is already escaped. */
function banner(tone: string, icon: string, body: string, attrs = "", role = "note"): string {
  return `<div class="safety-banner safety-banner--${tone}" role="${role}" ${attrs}><span class="safety-banner__icon" aria-hidden="true">${icon}</span><div class="safety-banner__content">${body}</div></div>`;
}

/** An empty wait is styled as a warning (#186): it never means zero and never looks like a value. */
function waitAttrs(value: number | null): string {
  return value === null ? ' class="wait-list__item wait-list__item--missing" data-missing' : ' class="wait-list__item"';
}

function productCard(row: TreatmentRow, tankLitres: number, primary: boolean): string {
  const amount = amountText(row.amount_per_tank, row.amount_unit);
  const partnerAmount = amountText(row.partner_amount_per_tank, row.partner_amount_unit);
  const interval = intervalText(row);
  const ingredient = [row.active_ingredient, row.active_ingredient_2].filter(Boolean).join(" + ");
  const provenance = sourceAndVerificationText(row);
  const tank = { litres: formatNumber(tankLitres) };
  const amountValue = amount
    ? `<span class="metric-value">${escapeHtml(amount)}</span>`
    : row.instruction_text?.trim()
      ? `<span class="metric-value metric-value--text">${escapeHtml(row.instruction_text.trim())}</span>`
      : `<span class="metric-value metric-value--text metric-value--missing" data-missing>${tSafe("result.amountNotAvailable")}</span>`;
  const amountBlock = `<div class="metric metric--amount" data-amount><span class="metric-label">${tSafe("result.amountForTank", tank)}</span>${amountValue}</div>`;
  const partnerLabel = row.partner_name
    ? `<span class="metric-label">${escapeHtml(t("result.mixIn", { product: row.partner_name }))}</span>`
    : "";
  const partnerBlock =
    row.partner_name && partnerAmount
      ? `<div class="metric" data-partner>${partnerLabel}<span class="metric-value">${escapeHtml(partnerAmount)}</span></div>`
      : row.partner_name
        ? `<div class="metric" data-partner>${partnerLabel}<span class="metric-value metric-value--text metric-value--missing" data-missing>${tSafe("result.partnerAmountMissing")}</span></div>`
        : "";
  const restricted =
    row.restricted_flag === "Y" || row.legal_status === "RESTRICTED"
      ? banner("restricted", "!", `<p><strong>${tSafe("result.restrictedLine")}</strong></p>`)
      : "";
  const lines = amount
    ? `<ul class="safety-lines"><li>${tSafe("result.sprayLine")}</li><li>${tSafe("result.biggerFieldLine")}</li></ul>`
    : "";
  const typeLabel = t(
    row.product_type === "biological"
      ? "result.productTypeBiological"
      : row.product_type === "chemical"
        ? "result.productTypeChemical"
        : "result.productTypeOther",
  );
  return `
    <article class="result-card product-card${primary ? " product-card--primary" : ""}" data-product-card${primary ? " data-primary" : ""}>
      <div class="result-card__header">
        <div>
          <h3 class="state-title">${escapeHtml(productName(row))}</h3>
          ${ingredient && row.product_name ? `<p>${escapeHtml(ingredient)}</p>` : ""}
          ${row.chemical_family ? `<p>${escapeHtml(t("result.chemicalFamily", { family: row.chemical_family }))}</p>` : ""}
        </div>
        <span class="product-type-label" data-product-type="${escapeHtml(row.product_type ?? "other")}">${escapeHtml(typeLabel)}</span>
      </div>
      ${restricted}
      <p class="result-card__step" aria-hidden="true">${escapeHtml(t("result.howMuch"))}</p>
      <div class="metric-grid product-card__amounts">${amountBlock}${partnerBlock}</div>
      ${lines}
      <p class="result-card__step" aria-hidden="true">${escapeHtml(t("result.when"))}</p>
      <dl class="wait-list product-card__waits">
        <div data-wait="reentry"${waitAttrs(row.reentry_hours)}><dt>${tSafe("result.waitReentry")}</dt><dd>${escapeHtml(hoursText(row.reentry_hours))}</dd></div>
        <div data-wait="harvest"${waitAttrs(row.phi_days)}><dt>${tSafe("result.waitHarvest")}</dt><dd>${escapeHtml(daysText(row.phi_days))}</dd></div>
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

/**
 * Farmer order (brief section 8): what to do (product), how much and when (inside the card),
 * then safety, why, and the source. The water and pest warnings sit in Safety, before the
 * general steps, so they are never below the fold of a long card list.
 */
export function renderResultScreen(
  problem: Pick<ProblemRecord, "name" | "kind">,
  reply: RecommendReply,
  answers: TapAnswers,
  onRestart: () => void,
  onReport?: () => void,
): HTMLElement {
  const section = document.createElement("section");
  section.className = "screen stack result-screen";
  section.setAttribute("aria-labelledby", "result-title");
  const kind = resultKind(reply.treatments);
  const { shown, hidden } = splitRows(reply.treatments);
  const advice = reply.advice?.trim() || "";
  const parts: string[] = [];

  parts.push(`<div><p class="step-label">${escapeHtml(t("result.title"))}</p><h2 id="result-title" class="section-title">${escapeHtml(problem.name)}</h2></div>`);

  if (reply.mock) {
    parts.push(banner("warning", "!", `<p><strong>${tSafe("result.demoData")}</strong></p>`, "data-demo"));
  }

  if (kind === "no-rows") {
    parts.push(
      banner(
        "info",
        "i",
        `<p><strong>${tSafe("result.adviceOnly")}</strong></p><p>${advice ? escapeHtml(advice) : tSafe("result.noTreatmentAdvice")}</p>`,
        "data-no-rows",
        "status",
      ),
    );
  } else if (kind === "all-hidden") {
    const key = answers.days_to_harvest === 0 ? "result.harvestFirst" : "result.noSafeOption";
    parts.push(banner("danger", "!", `<p><strong>${tSafe(key)}</strong></p>`, "data-all-hidden", "alert"));
  } else {
    parts.push(`<h3 class="result-heading" data-what>${escapeHtml(t("result.whatToDo"))}</h3>`);
    const [first, ...others] = shown;
    if (first) parts.push(productCard(first, answers.tank_litres, true));
    if (others.length > 0) {
      parts.push(
        `<details class="more-options" data-more-options><summary class="button button--secondary">${escapeHtml(t("result.moreOptions", { count: others.length }))}</summary><div class="stack">${others.map((row) => productCard(row, answers.tank_litres, false)).join("")}</div></details>`,
      );
    }
  }

  parts.push(hiddenList(hidden));

  if (kind !== "no-rows") {
    const warnings: string[] = [];
    if (kind === "treatments" && answers.water_nearby !== "no") {
      warnings.push(
        banner("water", "!", `<p>${tSafe("result.waterLine")}</p><p>${tSafe("result.waterNote")}</p>`, "data-water"),
      );
    }
    if (kind === "treatments" && (problem.kind === "insect" || problem.kind === "mite")) {
      warnings.push(`<p data-pest-note><strong>${tSafe("result.pestLine")}</strong></p>`);
    }
    parts.push(
      `<section class="stack result-section result-safety" aria-labelledby="safety-title" data-safety><h3 id="safety-title" class="banner-title">${tSafe("result.safetyTitle")}</h3>${warnings.join("")}<ul class="plain-list">${SAFETY_STEP_KEYS.map((key) => `<li>${tSafe(key)}</li>`).join("")}</ul></section>`,
    );
    if (advice) {
      parts.push(
        `<section class="result-section result-why" aria-labelledby="why-title" data-why><h3 id="why-title" class="banner-title">${escapeHtml(t("result.why"))}</h3><p data-advice>${escapeHtml(advice)}</p></section>`,
      );
    }
  }

  parts.push(
    `<section class="safety-banner safety-banner--danger" aria-labelledby="emergency-title" data-emergency><span class="safety-banner__icon" aria-hidden="true">!</span><div class="safety-banner__content"><h3 id="emergency-title" class="banner-title">${tSafe("result.emergencyTitle")}</h3><p>${tSafe("result.emergencyCall", { first: "114", second: "999" })}</p><p class="call-row"><a class="button button--danger" href="tel:114">114</a><a class="button button--danger" href="tel:999">999</a></p>${EMERGENCY_NUMBERS_VERIFIED ? "" : `<p data-unverified>${tSafe("result.emergencyUnverified")}</p>`}</div></section>`,
  );
  parts.push(`<p class="supporting-text" data-source>${tSafe("result.sourceLine")}</p>`);
  const report = onReport
    ? `<button type="button" class="button button--primary" data-report>${escapeHtml(t("report.sendToOfficer"))}</button>`
    : "";
  parts.push(
    `<div class="stack result-actions">${report}<button type="button" class="button button--secondary" data-restart>${escapeHtml(t("common.startAgain"))}</button></div>`,
  );

  section.innerHTML = parts.join("");
  section.querySelector<HTMLButtonElement>("[data-restart]")?.addEventListener("click", onRestart);
  section.querySelector<HTMLButtonElement>("[data-report]")?.addEventListener("click", onReport ?? (() => undefined));
  return section;
}
