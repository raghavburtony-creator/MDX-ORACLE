import { escapeHtml } from "../html";
import type { ProblemRecord, RecommendReply } from "../types";

type Treatment = Record<string, unknown>;

const SOURCE_LINE =
  "Source: FAREI Guide Agricole 2019. Check with FAREI before use. The product label overrides the app.";
const SPRAY_LINES = [
  "Spray until the leaves are evenly wet; stop before they drip",
  "For a bigger field, refill and add the same amount each time",
];

function isRecord(value: unknown): value is Treatment {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function valueText(value: unknown): string {
  if (typeof value === "string") return value.trim();
  if (typeof value === "number" && Number.isFinite(value)) return String(value);
  return "";
}

function numberValue(value: unknown): number | null {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (typeof value === "string" && value.trim() !== "") {
    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : null;
  }
  return null;
}

function formatNumber(value: number): string {
  return value.toFixed(2).replace(/\.0+$|(?<=\.[0-9])0$/, "");
}

function amountLine(label: string, value: unknown, unit: unknown): string {
  const amount = numberValue(value);
  const unitText = valueText(unit);
  if (amount === null || !unitText) return "";
  return `<p class="result-amount"><strong>${escapeHtml(label)}: ${escapeHtml(formatNumber(amount))} ${escapeHtml(unitText)}</strong></p>`;
}

function treatmentName(row: Treatment): string {
  const product = valueText(row.product_name);
  if (product) return product;
  const ingredient = valueText(row.active_ingredient);
  const formulation = valueText(row.formulation);
  return [ingredient, formulation].filter(Boolean).join(" ") || "Treatment listed by FAREI";
}

function waitText(value: unknown, unit: "hours" | "days"): string {
  const amount = numberValue(value);
  if (amount === null) return "Unknown — not given by FAREI";
  return `${formatNumber(amount)} ${unit}`;
}

function hiddenReason(row: Treatment): string {
  const reason = valueText(row.hide_reason).toUpperCase();
  const legalStatus = valueText(row.legal_status).toUpperCase();
  if (reason === "PHASE_OUT" || legalStatus === "PHASE_OUT") return "Being phased out";
  if (reason === "BANNED" || legalStatus === "BANNED") return "Not available under current restrictions";
  if (reason === "HARVEST_WAIT") {
    const days = numberValue(row.phi_days);
    return days === null
      ? "Hidden: harvest waiting time is unknown. Contact FAREI."
      : `Hidden: needs ${formatNumber(days)} days before harvest`;
  }
  return "Not available for this situation. Contact FAREI.";
}

function isHidden(row: Treatment): boolean {
  const reason = valueText(row.hide_reason).toUpperCase();
  const legalStatus = valueText(row.legal_status).toUpperCase();
  return Boolean(reason) || legalStatus === "BANNED" || legalStatus === "PHASE_OUT";
}

function isRestricted(row: Treatment): boolean {
  return valueText(row.restricted_flag).toUpperCase() === "Y" ||
    valueText(row.legal_status).toUpperCase() === "RESTRICTED";
}

function renderTreatment(row: Treatment, index: number): string {
  const name = treatmentName(row);
  const method = valueText(row.application_method).toUpperCase();
  const instruction = valueText(row.instruction_text);
  const amount = amountLine("Amount per tank", row.amount_per_tank, row.amount_unit);
  const partnerAmount = amountLine(
    `Partner product (${valueText(row.partner_name) || "second product"}) per tank`,
    row.partner_amount_per_tank,
    row.partner_amount_unit,
  );
  const intervalMin = numberValue(row.interval_min_days);
  const intervalMax = numberValue(row.interval_max_days);
  const interval = intervalMin === null
    ? ""
    : `<p><strong>Repeat:</strong> ${escapeHtml(intervalMin === intervalMax || intervalMax === null
        ? `every ${formatNumber(intervalMin)} days`
        : `every ${formatNumber(intervalMin)}–${formatNumber(intervalMax)} days`)}</p>`;
  const notes = valueText(row.notes);
  const sourcePage = numberValue(row.source_page);
  const restricted = isRestricted(row)
    ? `<div class="safety-banner safety-banner--restricted" role="note"><span class="safety-banner__icon" aria-hidden="true">!</span><div class="safety-banner__content"><strong>Restricted</strong><p>Restricted: a permit is needed to buy or use this. Check with FAREI before use.</p></div></div>`
    : "";
  const instructions = method === "BAIT" && instruction
    ? `<p><strong>FAREI instruction:</strong> ${escapeHtml(instruction)}</p>`
    : instruction
      ? `<p><strong>Application:</strong> ${escapeHtml(instruction)}</p>`
      : "";
  const amountBlock = amount || partnerAmount
    ? `<div class="result-amounts">${amount}${partnerAmount}<ul class="safety-lines"><li>${SPRAY_LINES.map(escapeHtml)[0]}</li><li>${SPRAY_LINES.map(escapeHtml)[1]}</li></ul></div>`
    : method === "BAIT" && instruction
      ? ""
      : `<p class="supporting-text">Amount per tank is not available in this response. Contact FAREI before use.</p>`;
  return `
    <article class="result-card treatment-card" data-treatment-index="${index}">
      <div class="result-card__header"><h3 class="card-title">${escapeHtml(name)}</h3><span class="status-chip status-chip--recommended">Available option</span></div>
      ${restricted}
      ${amountBlock}
      ${instructions}
      ${interval}
      <div class="metric-grid">
        <div class="metric"><span class="metric-label">Wait before people re-enter</span><strong class="metric-value">${escapeHtml(waitText(row.reentry_hours, "hours"))}</strong></div>
        <div class="metric"><span class="metric-label">Wait before harvest</span><strong class="metric-value">${escapeHtml(waitText(row.phi_days, "days"))}</strong></div>
      </div>
      ${notes ? `<p class="treatment-notes">${escapeHtml(notes)}</p>` : ""}
      ${sourcePage === null ? "" : `<p class="supporting-text">FAREI reference: printed page ${escapeHtml(formatNumber(sourcePage))}.</p>`}
    </article>`;
}

function renderHidden(rows: Treatment[]): string {
  if (rows.length === 0) return "";
  return `
    <section class="stack" aria-labelledby="hidden-products-title">
      <h3 id="hidden-products-title" class="section-title">Not available for this situation</h3>
      <ul class="hidden-treatment-list">
        ${rows.map((row) => `<li><strong>${escapeHtml(treatmentName(row))}</strong><span>${escapeHtml(hiddenReason(row))}</span></li>`).join("")}
      </ul>
    </section>`;
}

function renderSafety(waterNearby: boolean, pestResult: boolean): string {
  return `
    <section class="stack" aria-labelledby="safety-title">
      <h3 id="safety-title" class="section-title">Before, during and after spraying</h3>
      ${pestResult ? `<div class="safety-banner safety-banner--warning" role="note"><span class="safety-banner__icon" aria-hidden="true">!</span><div class="safety-banner__content"><strong>Spray only when pests are present</strong><p>For insect and mite problems, do not spray preventively. Do not repeat the same product or chemical family in consecutive treatments (FAREI p.428).</p></div></div>` : ""}
      ${waterNearby ? `<div class="safety-banner safety-banner--water" role="note"><span class="safety-banner__icon" aria-hidden="true">!</span><div class="safety-banner__content"><strong>Protect nearby water</strong><p>Leave an unsprayed strip next to the water. Don’t mix or fill your sprayer near it. River reserves are 3 to 16 m on each bank. The 16 m question is our cautious trigger, not a legal spraying distance.</p></div></div>` : ""}
      <div class="result-card">
        <h4 class="card-title">Protect yourself and others</h4>
        <ul class="safety-list">
          <li>Wear a raincoat or protective clothing, gloves, boots, goggles and a mask.</li>
          <li>Keep children, other people and animals away. Put up warning signs and tell neighbours.</li>
          <li>Do not spray in wind, rain or strong heat. Prefer early morning or late afternoon to protect bees and other pollinators.</li>
          <li>Respect the re-entry and pre-harvest waiting times shown above. If a time is unknown, ask FAREI and do not assume it is zero.</li>
        </ul>
      </div>
      <div class="result-card">
        <h4 class="card-title">Mix safely</h4>
        <ul class="safety-list">
          <li>Half-fill the sprayer with water, add the measured product, then top up with water.</li>
          <li>Do not mix pesticides with fertilisers. Prepare only the amount you need.</li>
        </ul>
      </div>
      <div class="result-card">
        <h4 class="card-title">Clean up and store safely</h4>
        <ul class="safety-list">
          <li>Wash equipment away from rivers and drains.</li>
          <li>Triple-rinse empty containers; follow the current Ministry code and product label for rinsate and disposal. Never reuse containers.</li>
          <li>Make empty containers unusable and dispose of them through the approved route. Never burn or leave them in the field.</li>
          <li>Store pesticides locked away, outside the home and out of reach of children.</li>
        </ul>
      </div>
      <div class="safety-banner safety-banner--info" role="note">
        <span class="safety-banner__icon" aria-hidden="true">i</span>
        <div class="safety-banner__content">
          <strong>Emergency help</strong>
          <p>SAMU 114 or 999 — confirm these numbers locally before relying on them.</p>
        </div>
      </div>
    </section>`;
}

/** Renders only database-supplied treatment facts; the frontend never calculates a dose. */
export function renderResultScreen(
  problem: Pick<ProblemRecord, "name" | "kind">,
  reply: RecommendReply,
  onRestart: () => void,
  waterNearby = false,
): HTMLElement {
  const rows = Array.isArray(reply.treatments) ? reply.treatments.filter(isRecord) : [];
  const available = rows.filter((row) => !isHidden(row));
  const hidden = rows.filter(isHidden);
  const section = document.createElement("section");
  section.className = "screen stack result-screen";
  section.setAttribute("aria-labelledby", "result-title");

  if (rows.length === 0) {
    const advice = valueText(reply.advice) || "No FAREI treatment listed. Contact FAREI.";
    section.innerHTML = `
      <div class="safety-banner safety-banner--info" role="status">
        <span class="safety-banner__icon" aria-hidden="true">i</span>
        <div class="safety-banner__content">
          <h2 id="result-title" class="banner-title">${escapeHtml(problem.name)}</h2>
          <p><strong>Advice only. No spray.</strong></p>
          <p>${escapeHtml(advice)}</p>
        </div>
      </div>
      <p class="result-source">${SOURCE_LINE}</p>
      <button type="button" class="button button--secondary" data-restart>Start again</button>`;
  } else if (available.length === 0) {
    section.innerHTML = `
      <div class="safety-banner safety-banner--warning" role="status">
        <span class="safety-banner__icon" aria-hidden="true">!</span>
        <div class="safety-banner__content">
          <h2 id="result-title" class="banner-title">${escapeHtml(problem.name)}</h2>
          <p><strong>No safe option in our data. Contact FAREI.</strong></p>
          <p>Products below are hidden and are not treatment options.</p>
        </div>
      </div>
      ${renderHidden(hidden)}
      <p class="result-source">${SOURCE_LINE}</p>
      <button type="button" class="button button--secondary" data-restart>Start again</button>`;
  } else {
    const first = available[0];
    const more = available.slice(1);
    section.innerHTML = `
      <div class="result-heading">
        <p class="step-label">FAREI treatment advice</p>
        <h2 id="result-title" class="section-title">${escapeHtml(problem.name)}</h2>
        <p class="supporting-text">The database selected these options for the answers you gave. Follow the product label.</p>
      </div>
      ${renderTreatment(first, 0)}
      ${more.length > 0 ? `<details class="more-options"><summary>More options (${more.length})</summary><div class="stack">${more.map((row, index) => renderTreatment(row, index + 1)).join("")}</div></details>` : ""}
      ${renderHidden(hidden)}
      ${renderSafety(waterNearby, problem.kind === "insect" || problem.kind === "mite")}
      <p class="result-source">${SOURCE_LINE}</p>
      <button type="button" class="button button--secondary" data-restart>Start again</button>`;
  }

  if (reply.mock) {
    const notice = document.createElement("div");
    notice.className = "safety-banner safety-banner--warning";
    notice.setAttribute("role", "alert");
    notice.innerHTML = '<span class="safety-banner__icon" aria-hidden="true">!</span><div class="safety-banner__content"><strong>Demonstration data — not for real spraying</strong><p>This is a mock response. Do not apply a pesticide based on it. Confirm all advice with FAREI and the product label.</p></div>';
    section.prepend(notice);
  }

  section.querySelector<HTMLButtonElement>("[data-restart]")?.addEventListener("click", onRestart);
  return section;
}
