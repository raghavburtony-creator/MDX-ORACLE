import { describe, expect, it, vi } from "vitest";
import { createMockClient } from "../api";
import { setLanguage } from "../i18n";
import type { RecommendReply, TapAnswers, TreatmentRow } from "../types";
import {
  BIGGER_FIELD_LINE,
  NO_SAFE_OPTION,
  RESTRICTED_LINE,
  SOURCE_LINE,
  SPRAY_LINE,
  daysText,
  formatNumber,
  hoursText,
  intervalText,
  renderResultScreen,
  resultKind,
} from "./result";

function row(overrides: Partial<TreatmentRow>): TreatmentRow {
  return {
    sort_order: 1,
    treatment_id: 1,
    product_name: null,
    active_ingredient: "Azoxystrobin",
    active_ingredient_2: null,
    formulation: "250 SC",
    product_type: "chemical",
    application_method: "SPRAY",
    dose_value: 1,
    dose_unit: "mL/L",
    partner_name: null,
    partner_dose_value: null,
    partner_dose_unit: null,
    instruction_text: null,
    interval_min_days: 10,
    interval_max_days: 10,
    reentry_hours: 24,
    phi_days: 3,
    chemical_family: "Strobilurin",
    notes: null,
    source_page: 436,
    source: { title: "FAREI Guide Agricole 2019", page: 436 },
    verification: "UNVERIFIED",
    verification_label: "Not yet checked",
    legal_status: null,
    hide_reason: null,
    restricted_flag: "N",
    amount_per_tank: 16,
    amount_unit: "mL",
    partner_amount_per_tank: null,
    partner_amount_unit: null,
    ...overrides,
  };
}

const answers: TapAnswers = { tank_litres: 16, days_to_harvest: 3, water_nearby: "no" };
const blight = { name: "Early blight", kind: "fungus" as const };

function render(
  treatments: TreatmentRow[],
  reply: Partial<RecommendReply> = {},
  taps: TapAnswers = answers,
  problem: { name: string; kind: "fungus" | "insect" | "virus" } = blight,
) {
  return renderResultScreen(problem, { treatments, advice: null, mock: false, ...reply }, taps, vi.fn());
}

describe("result screen", () => {
  it("case 1: early blight, 16 L, 3-6 days shows Azoxystrobin first, others behind More options", () => {
    const element = render([
      row({}),
      row({ sort_order: 2, treatment_id: 2, product_name: "Fungus Leaf Control", active_ingredient: "Enzymes", formulation: null, amount_per_tank: 8 }),
      row({ sort_order: 3, treatment_id: 3, active_ingredient: "Difenoconazole", formulation: "250 EC", phi_days: 7, hide_reason: "HARVEST_WAIT", amount_per_tank: null, amount_unit: null }),
    ]);
    const primary = element.querySelector("[data-primary]");
    expect(primary?.textContent).toContain("Azoxystrobin");
    expect(primary?.textContent).toContain("16 mL");
    const more = element.querySelector("[data-more-options]");
    expect(more?.querySelectorAll("[data-product-card]")).toHaveLength(1);
    expect(more?.textContent).toContain("Fungus Leaf Control");
    expect(more?.textContent).not.toContain("Difenoconazole");
    expect(element.querySelector("[data-hidden-row]")?.textContent).toContain("Difenoconazole");
    expect(element.textContent).toContain("Hidden: needs 7 days before harvest");
  });

  it("case 2: a PHASE_OUT row says being phased out, never banned or illegal", () => {
    const element = render(
      [
        row({ sort_order: 2, active_ingredient: "Flonicamide", formulation: "50 WG" }),
        row({ sort_order: 1, active_ingredient: "Acetamiprid", formulation: null, legal_status: "PHASE_OUT", hide_reason: "PHASE_OUT", amount_per_tank: null, amount_unit: null }),
      ],
      {},
      { tank_litres: 16, days_to_harvest: 7, water_nearby: "no" },
      { name: "Whitefly", kind: "insect" },
    );
    const hidden = element.querySelector("[data-hidden-row]");
    expect(hidden?.textContent).toContain("Acetamiprid");
    expect(hidden?.textContent).toContain("being phased out");
    expect(element.textContent).not.toMatch(/banned|illegal/i);
    expect(element.querySelector("[data-primary]")?.textContent).toContain("Flonicamide");
    expect(element.querySelector("[data-pest-note]")?.textContent).toContain("p.428");
  });

  it("a phase-out row is hidden even if hide_reason is missing", () => {
    const element = render([row({ legal_status: "PHASE_OUT", hide_reason: null }), row({ sort_order: 2, active_ingredient: "Other" })]);
    expect(element.querySelector("[data-primary]")?.textContent).toContain("Other");
    expect(element.querySelector("[data-hidden-row]")?.textContent).toContain("being phased out");
  });

  it("case 3: all rows hidden shows the no-safe-option message and no product card", () => {
    const element = render([row({ hide_reason: "HARVEST_WAIT", phi_days: 7, amount_per_tank: null })]);
    expect(element.textContent).toContain(NO_SAFE_OPTION);
    expect(element.querySelector("[data-product-card]")).toBeNull();
    expect(resultKind([row({ hide_reason: "PHASE_OUT" })])).toBe("all-hidden");
  });

  it("0 days with every row hidden says harvest first (Q-05)", () => {
    const element = render([row({ hide_reason: "HARVEST_WAIT" })], {}, { ...answers, days_to_harvest: 0 });
    expect(element.textContent).toContain("Harvest first.");
  });

  it("no rows shows the no-pesticide advice, with no safety steps or amounts", () => {
    const element = render([], { advice: "Remove infected plants." }, answers, { name: "Mosaic virus", kind: "virus" });
    expect(element.querySelector("[data-no-rows]")?.textContent).toContain("Remove infected plants.");
    expect(element.querySelector("[data-product-card]")).toBeNull();
    expect(element.querySelector("[data-safety]")).toBeNull();
    expect(render([]).textContent).toContain("No FAREI treatment listed. Contact FAREI.");
  });

  it("case 4: an empty waiting time uses the FAREI wording, never 0", () => {
    const element = render([row({ phi_days: null, reentry_hours: null })]);
    expect(element.querySelector('[data-wait="harvest"] dd')?.textContent).toBe(
      "Not in our data. Ask FAREI before spraying",
    );
    expect(element.querySelector('[data-wait="reentry"] dd')?.textContent).toBe("Not in our data. Ask FAREI before spraying");
    expect(daysText(null)).toBe("Not in our data. Ask FAREI before spraying");
    expect(hoursText(null)).toBe("Not in our data. Ask FAREI before spraying");
    expect(daysText(0)).toBe("0 days");
  });

  it("case 5: any amount has both required lines under it, and the source line is on the page", () => {
    const element = render([row({})]);
    const card = element.querySelector("[data-product-card]");
    expect(card?.textContent).toContain(SPRAY_LINE);
    expect(card?.textContent).toContain(BIGGER_FIELD_LINE);
    expect(element.querySelector("[data-source]")?.textContent).toBe(SOURCE_LINE);
  });

  it("shows the source page and the row's verification state on each treatment card", () => {
    const checked = render([row({ verification: "VERIFIED", verification_label: "Checked" })]);
    expect(checked.querySelector("[data-source-verification]")?.textContent)
      .toBe("Source: FAREI Guide Agricole 2019, p.436 · Checked");

    const unknown = render([row({ source: null, source_page: null, verification: "UNKNOWN", verification_label: "Status not confirmed" })]);
    expect(unknown.querySelector("[data-source-verification]")?.textContent)
      .toBe("Source not confirmed · Status not confirmed");
  });

  it("offers report submission without changing the treatment result", () => {
    const onReport = vi.fn();
    const element = renderResultScreen(blight, { treatments: [row({})], advice: null, mock: false }, answers, vi.fn(), onReport);
    element.querySelector<HTMLButtonElement>("[data-report]")?.click();
    expect(element.textContent).toContain("Send report to an officer");
    expect(onReport).toHaveBeenCalledOnce();
  });

  it("shows the restricted warning", () => {
    const element = render([row({ restricted_flag: "Y", legal_status: "RESTRICTED" })]);
    expect(element.textContent).toContain(RESTRICTED_LINE);
  });

  it("shows notes, the interval, the partner amount and up to 2 decimals", () => {
    const element = render([
      row({
        product_name: "Fungus Leaf Control",
        active_ingredient: "Enzymes",
        notes: "Alternate with PF Control 83.",
        interval_min_days: 7,
        interval_max_days: 14,
        amount_per_tank: 20.8,
        partner_name: "Complement Super",
        partner_amount_per_tank: 8.333333,
        partner_amount_unit: "mL",
      }),
    ]);
    const text = element.textContent ?? "";
    expect(text).toContain("Alternate with PF Control 83.");
    expect(text).toContain("Repeat every 7-14 days");
    expect(text).toContain("20.8 mL");
    expect(text).toContain("Complement Super");
    expect(text).toContain("8.33 mL");
    expect(formatNumber(0.25)).toBe("0.25");
    expect(intervalText(row({ interval_min_days: null, interval_max_days: null }))).toBeNull();
  });

  it("does not invent an amount when the row has none", () => {
    const element = render([row({ amount_per_tank: null, amount_unit: null, instruction_text: "Place 5 g near plants." })]);
    const card = element.querySelector("[data-product-card]");
    expect(card?.textContent).toContain("Place 5 g near plants.");
    expect(card?.textContent).not.toContain(SPRAY_LINE);
  });

  it("shows the water strip line only when water is yes or not sure", () => {
    expect(render([row({})], {}, { ...answers, water_nearby: "yes" }).querySelector("[data-water]")).not.toBeNull();
    expect(render([row({})]).querySelector("[data-water]")).toBeNull();
  });

  it("shows safety steps, emergency numbers and the demo marker", () => {
    const element = render([row({})], { mock: true });
    expect(element.querySelector("[data-safety]")?.textContent).toContain("Half fill the sprayer");
    expect(element.querySelector("[data-emergency]")?.textContent).toMatch(/114.*999/);
    expect(element.querySelector("[data-unverified]")).toBeNull();
    expect(element.textContent).not.toContain("still to be confirmed");
    expect(element.querySelector("[data-demo]")).not.toBeNull();
  });

  it("escapes values from the reply", () => {
    const element = render([row({ product_name: "<img src=x onerror=alert(1)>" })]);
    expect(element.querySelector("img")).toBeNull();
  });

  it("restarts from the Start again button", () => {
    const onRestart = vi.fn();
    const element = renderResultScreen(blight, { treatments: [], advice: null, mock: false }, answers, onRestart);
    element.querySelector<HTMLButtonElement>("[data-restart]")?.click();
    expect(onRestart).toHaveBeenCalledOnce();
  });

  it("the mock client hides Difenoconazole at 3 days and scales the amount to the tank", async () => {
    const reply = await createMockClient().recommend({
      problem_id: "tomato_early_blight",
      tank_litres: 20,
      days_to_harvest: 3,
      water_nearby: "no",
    });
    const azoxystrobin = reply.treatments.find((item) => item.active_ingredient === "Azoxystrobin");
    expect(azoxystrobin?.amount_per_tank).toBe(20);
    const difenoconazole = reply.treatments.find((item) => item.active_ingredient === "Difenoconazole");
    expect(difenoconazole?.hide_reason).toBe("HARVEST_WAIT");
    expect(difenoconazole?.amount_per_tank).toBeNull();
  });

  it("Kreol: shows Kreol safety lines with the English original, numbers and names unchanged (D-43)", () => {
    setLanguage("mfe");
    try {
      const element = render([row({})], {}, { tank_litres: 16, days_to_harvest: 3, water_nearby: "yes" });
      const text = element.textContent ?? "";
      expect(text).toContain("Ki pou fer");
      expect(text).toContain("Azoxystrobin 250 SC");
      expect(text).toContain("16 mL");
      expect(text).toContain(SPRAY_LINE);
      expect(text).toContain("Spre ziska ki bann fey mouye");
      expect(element.querySelector("[data-water] .safety-original")?.textContent).toContain("16 m");
      expect(element.querySelector("[data-source] .safety-original")?.textContent).toBe(SOURCE_LINE);
    } finally {
      setLanguage("en");
    }
  });
});

describe("result layout (#186)", () => {
  it("styles an empty pre-harvest wait as a warning with the not-in-data line, never 0", () => {
    const element = render([row({ phi_days: null })]);
    const harvest = element.querySelector('[data-wait="harvest"]');
    expect(harvest?.hasAttribute("data-missing")).toBe(true);
    expect(harvest?.classList.contains("wait-list__item--missing")).toBe(true);
    expect(harvest?.querySelector("dd")?.textContent).toBe("Not in our data. Ask FAREI before spraying");
    expect(harvest?.textContent).not.toMatch(/\b0\b/);
    const reentry = element.querySelector('[data-wait="reentry"]');
    expect(reentry?.hasAttribute("data-missing")).toBe(false);
    expect(reentry?.querySelector("dd")?.textContent).toBe("24 hours");
  });

  it("makes the primary card's amount per tank and waits the prominent tiles", () => {
    const element = render([row({}), row({ sort_order: 2, treatment_id: 2 })]);
    const primary = element.querySelector("[data-primary]");
    expect(primary?.classList.contains("product-card--primary")).toBe(true);
    expect(primary?.querySelector(".metric--amount .metric-value")?.textContent).toBe("16 mL");
    expect(primary?.querySelectorAll(".product-card__waits [data-wait]")).toHaveLength(2);
    expect(element.querySelectorAll(".product-card--primary")).toHaveLength(1);
  });

  it("gives the product type a neutral label, not a legal-status chip", () => {
    const element = render([row({ product_type: "biological" }), row({ sort_order: 2, treatment_id: 2, product_type: "chemical" })]);
    const labels = Array.from(element.querySelectorAll(".product-type-label"));
    expect(labels.map((label) => label.textContent)).toEqual(["Biological", "Chemical"]);
    for (const label of labels) {
      expect(label.className).not.toMatch(/status-chip/);
    }
    expect(element.querySelector(".status-chip--recommended, .status-chip--unknown")).toBeNull();
  });

  it("keeps the safety lines and hidden products outside any disclosure", () => {
    const element = render([
      row({}),
      row({ sort_order: 2, treatment_id: 2 }),
      row({ sort_order: 3, treatment_id: 3, legal_status: "BANNED", amount_per_tank: null, amount_unit: null }),
    ], {}, { ...answers, water_nearby: "yes" });
    expect(element.querySelector("details [data-safety], details [data-hidden-products], details [data-water]")).toBeNull();
    const hidden = element.querySelector("[data-hidden-products]");
    expect(hidden?.textContent).toContain("Hidden products: do not use");
    expect(hidden?.textContent).toContain("Hidden: on the banned list");
    expect(element.querySelector("[data-safety]")?.textContent).toContain("Wear a raincoat");
  });
});
