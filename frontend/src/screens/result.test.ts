import { describe, expect, it, vi } from "vitest";
import type { ProblemRecord, RecommendReply } from "../types";
import { renderResultScreen } from "./result";

const problem: Pick<ProblemRecord, "name" | "kind"> = { name: "Early blight", kind: "fungus" };

function render(treatments: unknown[], advice: string | null = null): HTMLElement {
  return renderResultScreen(problem, { treatments, advice, mock: false }, vi.fn());
}

const azoxystrobin = {
  product_name: null,
  active_ingredient: "Azoxystrobin",
  formulation: "250 SC",
  amount_per_tank: 16,
  amount_unit: "mL",
  reentry_hours: 24,
  phi_days: 3,
  source_page: 436,
  hide_reason: null,
  legal_status: null,
  restricted_flag: "N",
};

describe("FAREI result screen", () => {
  it("shows the first database option and keeps further options collapsed", () => {
    const element = render([
      azoxystrobin,
      { ...azoxystrobin, product_name: "Alternative product", amount_per_tank: 8 },
    ]);
    expect(element.textContent).toContain("Azoxystrobin 250 SC");
    expect(element.textContent).toContain("16 mL");
    expect(element.querySelector("details")?.open).toBe(false);
    expect(element.querySelector("summary")?.textContent).toContain("More options (1)");
    expect(element.querySelectorAll(".treatment-card")).toHaveLength(1);
  });

  it("shows the harvest-wait reason for a hidden product without offering it", () => {
    const element = render([
      azoxystrobin,
      {
        active_ingredient: "Difenoconazole",
        formulation: "250 EC",
        phi_days: 7,
        hide_reason: "HARVEST_WAIT",
        legal_status: null,
      },
    ]);
    expect(element.textContent).toContain("Difenoconazole 250 EC");
    expect(element.textContent).toContain("Hidden: needs 7 days before harvest");
    expect(element.querySelectorAll(".treatment-card")).toHaveLength(1);
  });

  it("uses 'Being phased out' for phase-out products", () => {
    const element = render([], null);
    const phasedOut = render([
      { active_ingredient: "Acetamiprid", hide_reason: "PHASE_OUT", legal_status: "PHASE_OUT" },
    ]);
    expect(phasedOut.textContent).toContain("Being phased out");
    expect(phasedOut.textContent).not.toContain("banned");
    expect(element.textContent).toContain("No FAREI treatment listed. Contact FAREI.");
  });

  it("shows the exact no-safe-option message when every returned row is hidden", () => {
    const element = render([
      { active_ingredient: "Difenoconazole", phi_days: 7, hide_reason: "HARVEST_WAIT" },
      { active_ingredient: "Acetamiprid", hide_reason: "PHASE_OUT" },
    ]);
    expect(element.textContent).toContain("No safe option in our data. Contact FAREI.");
    expect(element.querySelectorAll(".treatment-card")).toHaveLength(0);
  });

  it("never turns an empty waiting time into zero", () => {
    const element = render([{ ...azoxystrobin, reentry_hours: null, phi_days: "" }]);
    expect(element.textContent).toContain("Unknown — not given by FAREI");
    expect(element.textContent).not.toContain("0 hours");
    expect(element.textContent).not.toContain("0 days");
  });

  it("shows restricted warnings, partner amounts, intervals and notes", () => {
    const element = render([{
      ...azoxystrobin,
      restricted_flag: "Y",
      partner_name: "Complement Super",
      partner_amount_per_tank: 8,
      partner_amount_unit: "mL",
      interval_min_days: 7,
      interval_max_days: 14,
      notes: "Use taking turns, not together.",
    }]);
    expect(element.textContent).toContain("Restricted: a permit is needed to buy or use this.");
    expect(element.textContent).toContain("Complement Super");
    expect(element.textContent).toContain("8 mL");
    expect(element.textContent).toContain("every 7–14 days");
    expect(element.textContent).toContain("Use taking turns, not together.");
  });

  it("renders both mandatory lines beneath every numeric amount and rounds display to two decimals", () => {
    const element = render([{ ...azoxystrobin, amount_per_tank: 16.129 }]);
    expect(element.textContent).toContain("16.13 mL");
    expect(element.textContent).toContain("Spray until the leaves are evenly wet; stop before they drip");
    expect(element.textContent).toContain("For a bigger field, refill and add the same amount each time");
    expect(element.textContent).toContain("Source: FAREI Guide Agricole 2019. Check with FAREI before use. The product label overrides the app.");
  });




  it("marks mock treatment responses as demonstration-only", () => {
    const element = renderResultScreen(problem, {
      treatments: [azoxystrobin],
      advice: null,
      mock: true,
    }, vi.fn());
    expect(element.textContent).toContain("Demonstration data — not for real spraying");
    expect(element.textContent).toContain("Do not apply a pesticide based on it.");
  });

  it("adds the FAREI pest-only spraying rule for insect and mite results", () => {
    const element = renderResultScreen(
      { name: "Whitefly", kind: "insect" },
      { treatments: [azoxystrobin], advice: null, mock: false },
      vi.fn(),
    );
    expect(element.textContent).toContain("Spray only when pests are present");
    expect(element.textContent).toContain("do not spray preventively");
    expect(element.textContent).toContain("Do not repeat the same product or chemical family");
    const fungus = render([azoxystrobin]);
    expect(fungus.textContent).not.toContain("Spray only when pests are present");
  });

  it("shows the water-protection warning and complete safety guidance when water is nearby", () => {
    const element = renderResultScreen(problem, {
      treatments: [azoxystrobin],
      advice: null,
      mock: false,
    }, vi.fn(), true);
    expect(element.textContent).toContain("Protect nearby water");
    expect(element.textContent).toContain("not a legal spraying distance");
    expect(element.textContent).toContain("Wear a raincoat or protective clothing, gloves, boots, goggles and a mask.");
    expect(element.textContent).toContain("Half-fill the sprayer with water");
    expect(element.textContent).toContain("Triple-rinse empty containers");
    expect(element.textContent).toContain("SAMU 114 or 999");
  });

  it("renders database advice rather than pesticide cards when no treatment rows exist", () => {
    const element = render([], "Clean up the crop well before treating. (FAREI p.435)");
    expect(element.textContent).toContain("Advice only. No spray.");
    expect(element.textContent).toContain("Clean up the crop well before treating.");
    expect(element.querySelector(".treatment-card")).toBeNull();
  });

  it("escapes database strings and attaches a restart action", () => {
    const onRestart = vi.fn();
    const element = renderResultScreen(problem, {
      treatments: [{ ...azoxystrobin, notes: "<script>alert(1)</script>" }],
      advice: null,
      mock: false,
    } satisfies RecommendReply, onRestart);
    expect(element.querySelector("script")).toBeNull();
    element.querySelector<HTMLButtonElement>("[data-restart]")?.click();
    expect(onRestart).toHaveBeenCalledOnce();
  });
});
