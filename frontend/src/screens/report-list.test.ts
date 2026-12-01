import { beforeEach, describe, expect, it, vi } from "vitest";
import { flush, itemOf } from "../test-reports";
import { renderReportListScreen } from "./report-list";

beforeEach(() => window.localStorage.clear());

describe("My Reports list", () => {
  it("shows reference, crop, date, description, status and last update", async () => {
    const screen = renderReportListScreen({
      load: async () => ({ reports: [itemOf({ status: "VERIFIED" })] }),
      onOpen: vi.fn(),
    });
    await flush();
    const text = screen.textContent ?? "";
    expect(text).toContain("R-2026-000100");
    expect(text).toContain("Tomato");
    expect(text).toContain("Brown spots on lower leaves");
    expect(text).toContain("Checked by an officer");
    expect(text).toContain("Last update");
  });

  it("opens the report that was tapped and tells the badge what loaded", async () => {
    const onOpen = vi.fn();
    const onLoaded = vi.fn();
    const rows = [itemOf(), itemOf({ ref: "R-2026-000101" })];
    const screen = renderReportListScreen({ load: async () => ({ reports: rows }), onOpen, onLoaded });
    await flush();
    screen.querySelectorAll<HTMLButtonElement>(".report-row")[1]?.click();
    expect(onOpen).toHaveBeenCalledWith("R-2026-000101");
    expect(onLoaded).toHaveBeenCalledWith(rows);
  });

  it("shows an error with Try again and no rows when the fetch fails (case 3)", async () => {
    const load = vi.fn().mockRejectedValueOnce(new Error("down")).mockResolvedValueOnce({ reports: [itemOf()] });
    const screen = renderReportListScreen({ load, onOpen: vi.fn() });
    await flush();
    expect(screen.querySelector('[role="alert"]')?.textContent).toContain("could not be loaded");
    expect(screen.querySelector(".report-row")).toBeNull();
    screen.querySelector<HTMLButtonElement>(".state-card--error button")?.click();
    await flush();
    expect(screen.querySelectorAll(".report-row")).toHaveLength(1);
    expect(load).toHaveBeenCalledTimes(2);
  });

  it("has an honest empty state and flags demo data", async () => {
    const empty = renderReportListScreen({ load: async () => ({ reports: [] }), onOpen: vi.fn() });
    await flush();
    expect(empty.textContent).toContain("No reports yet");
    const demo = renderReportListScreen({ load: async () => ({ reports: [itemOf()], mock: true, demo: true }), onOpen: vi.fn() });
    await flush();
    expect(demo.textContent).toContain("Demo data, not a real report.");
  });

  it("the row is named by its visible text, not by a shorter label", async () => {
    const screen = renderReportListScreen({ load: async () => ({ reports: [itemOf()] }), onOpen: vi.fn() });
    await flush();
    expect(screen.querySelector(".report-row")?.hasAttribute("aria-label")).toBe(false);
  });

  it("marks a report that changed since it was last opened, in words", async () => {
    const screen = renderReportListScreen({
      load: async () => ({ reports: [itemOf({ last_update: "2026-11-30T10:00:00+00:00" })] }),
      onOpen: vi.fn(),
    });
    await flush();
    expect(screen.querySelector(".report-row__update")?.textContent).toBe("New update");
  });
});
