import { describe, expect, it, vi } from "vitest";
import { renderRegionalContextCard } from "./regional-context-card";
import type { RegionalEnvironmentContext } from "../types";

const base: RegionalEnvironmentContext = {
  status: "AVAILABLE", location_label: "Moka", context_label: "Regional context — not a field measurement",
  period: { start: "2025-12-02", end: "2026-12-01" },
  latest_observation_at: "2026-12-01T00:00:00Z", retrieved_at: "2026-12-02T10:00:00Z",
  quality: "ESTIMATED",
  source: { id: "NASA_GPM_IMERG_EARLY", name: "NASA GPM IMERG Early", product: "GPM_3IMERGDE_07_precipitation",
    version: "V07", url: "https://gpm.nasa.gov/data/imerg", unit: "mm/day",
    spatial_resolution: "0.1° (~10 km)", latency_target: "~4 hours" },
  metric: "PRECIPITATION", unit: "mm/day",
  coverage: { expected_days: 365, available_days: 360, completeness_pct: 98.6, missing_days: 5 },
  calendar: [{ date: "2026-12-01", value: 0, status: "ESTIMATED" }],
  monthly_comparison: [],
};

describe("regional rainfall context card (#171)", () => {
  it("shows source, grid resolution, quality and an explicit regional-only disclaimer", async () => {
    const view = renderRegionalContextCard(vi.fn().mockResolvedValue(base));
    await vi.waitFor(() => expect(view.textContent).toContain("NASA GPM IMERG Early"));
    expect(view.textContent).toContain("0.1° (~10 km)");
    expect(view.textContent).toContain("Satellite-derived estimate");
    expect(view.textContent).toContain("does not measure conditions");
  });

  it("shows unavailable instead of swapping in another provider", async () => {
    const unavailable: RegionalEnvironmentContext = {
      ...base, status: "UNAVAILABLE", calendar: [], monthly_comparison: [],
      coverage: { expected_days: 0, available_days: 0, completeness_pct: 0, missing_days: 0 },
    };
    const view = renderRegionalContextCard(async () => unavailable);
    await vi.waitFor(() => expect(view.textContent).toContain("currently unavailable"));
    expect(view.textContent).toContain("No other weather source");
    expect(view.querySelector(".regional-calendar")).toBeNull();
  });
});
