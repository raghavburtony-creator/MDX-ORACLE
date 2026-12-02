import { describe, expect, it } from "vitest";
import { renderRainfallCalendar, renderSeasonalComparison } from "./environmental-visualizations";
import type { RegionalRainfallDay, RegionalRainfallMonth } from "../types";

describe("regional rainfall visualisations (#171)", () => {
  it("distinguishes observed zero rainfall from missing observations and exposes day details", () => {
    const days: RegionalRainfallDay[] = [
      { date: "2026-12-01", value: 0, status: "ESTIMATED" },
      { date: "2026-12-02", value: null, status: "MISSING" },
      { date: "2026-12-03", value: 12.4, status: "ESTIMATED" },
    ];
    const view = renderRainfallCalendar(days);
    expect(view.querySelector(".regional-day--zero")).toBeTruthy();
    expect(view.querySelector(".regional-day--missing")).toBeTruthy();
    expect(view.querySelector(".regional-day--rain-4")).toBeTruthy();
    const missing = view.querySelector<HTMLButtonElement>(".regional-day--missing");
    missing?.click();
    expect(view.querySelector("output")?.textContent).toContain("2026-12-02");
    expect(view.querySelector(".regional-data-table tbody")?.children).toHaveLength(3);
  });

  it("shows historical range and diverging anomaly while suppressing inadequate baselines", () => {
    const months: RegionalRainfallMonth[] = [
      { month: 1, label: "Jan", q1_mm: 12, median_mm: 18, q3_mm: 22, current_total_mm: 27,
        anomaly_mm: 9, anomaly_pct: 50, baseline_years: 5, baseline_start_year: 2021,
        baseline_end_year: 2025, baseline_method: "monthly totals" },
      { month: 2, label: "Feb", q1_mm: null, median_mm: null, q3_mm: null, current_total_mm: null,
        anomaly_mm: null, anomaly_pct: null, baseline_years: 2, baseline_start_year: 2021,
        baseline_end_year: 2025, baseline_method: "monthly totals" },
    ];
    const view = renderSeasonalComparison(months);
    expect(view.querySelector(".regional-seasonal-band")).toBeTruthy();
    expect(view.querySelector(".regional-anomaly-track")?.getAttribute("role")).toBe("img");
    expect(view.textContent).toContain("Not enough complete historical observations");
    expect(view.querySelectorAll(".regional-seasonal-row")).toHaveLength(2);
  });
});
