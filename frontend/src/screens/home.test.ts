import { describe, expect, it, vi } from "vitest";
import { renderHomeScreen } from "./home";
import type { ReportDraft } from "../storage/drafts";

describe("Home screen", () => {
  it("orders the home sections: dashboard, weather, notices, latest report", () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response("{}", { status: 503 })));
    const text = renderHomeScreen(vi.fn()).textContent ?? "";
    vi.unstubAllGlobals();
    const at = ["Pesticide residue results", "Weather", "Notices", "Latest report"].map((h) => text.indexOf(h));
    expect(at.every((n) => n >= 0)).toBe(true);
    expect([...at].sort((a, b) => a - b)).toEqual(at);
  });

  it("shows the report action, honest empty state and the fixed demo weather", () => {
    const fetcher = vi.fn();
    vi.stubGlobal("fetch", fetcher);
    const screen = renderHomeScreen(vi.fn());
    vi.unstubAllGlobals();
    const weatherText = screen.querySelector(".home-weather-card")?.textContent ?? "";
    for (const s of ["Friday 4 December", "26 °C", "Showers", "SE, 15–30 km/h", "50 %", "82 %", "9 (very high)", "05:20", "18:38"]) {
      expect(weatherText).toContain(s);
    }
    expect(weatherText).not.toContain("Weather unavailable");
    expect(fetcher).not.toHaveBeenCalledWith("/api/weather", expect.anything());
    expect(screen.textContent).toContain("Report a crop problem");
    expect(screen.textContent).toContain("Your farm at a glance");
    expect(screen.textContent).toContain("No reports yet");
    expect(screen.textContent).toContain("Weather");
    expect(screen.querySelector(".home-hero .weather-card")).toBeNull();
    expect(screen.querySelector(".home-weather-card")).not.toBeNull();
    expect(screen.textContent).toContain("Notices");
    expect(screen.textContent).not.toMatch(/#\d{3,}|REF[- ]\d+/i);
  });

  it("opens the existing report flow from the main action", () => {
    const onReport = vi.fn();
    const screen = renderHomeScreen(onReport);
    screen.querySelector<HTMLButtonElement>(".home-report-action")?.click();
    expect(onReport).toHaveBeenCalledOnce();
  });

  it("renders the online/offline state as text", () => {
    const screen = renderHomeScreen(vi.fn());
    expect(screen.querySelector('[role="status"]')?.textContent).toBe("You are online");
  });
});

describe("Home latest report and unsent copies", () => {
  const row = (ref: string, last: string) => ({
    ref, crop: "tomato", status: "NEEDS_INFO", description: `Report ${ref}`,
    created_at: "2026-11-30T08:00:00Z", last_update: last,
  });

  it("shows the newest report from the existing route", async () => {
    const onOpen = vi.fn();
    const screen = renderHomeScreen(vi.fn(), {
      loadReports: async () => ({ reports: [row("A1", "2026-11-30T09:00:00Z"), row("B2", "2026-12-01T09:00:00Z")] } as never),
      onOpenReport: onOpen,
      onAllReports: vi.fn(),
    });
    await vi.waitFor(() => expect(screen.querySelector(".report-row")).not.toBeNull());
    expect(screen.textContent).toContain("Report B2");
    expect(screen.textContent).not.toContain("Report A1");
    screen.querySelector<HTMLButtonElement>(".report-row")?.click();
    expect(onOpen).toHaveBeenCalledWith("B2");
  });

  it("falls back to the empty state when the load fails", async () => {
    const screen = renderHomeScreen(vi.fn(), { loadReports: async () => Promise.reject(new Error("x")), onOpenReport: vi.fn() });
    await vi.waitFor(() => expect(screen.textContent).toContain("No reports yet"));
  });

  it("says unsent reports are only on this phone", async () => {
    const screen = renderHomeScreen(vi.fn(), { countUnsent: async () => 2 });
    await vi.waitFor(() => expect(screen.querySelector("[data-unsent]")).not.toBeNull());
    expect(screen.textContent).toContain("only on this phone, not with an officer");
  });

  it("lists saved drafts and resumes the selected draft", async () => {
    const draft: ReportDraft = {
      submission_id: "f47ac10b-58cc-4372-a567-0e02b2c3d479",
      crop: "tomato",
      problem_id: "tomato_early_blight",
      description: "Brown marks under the leaves",
      locality_choice: "Moka",
      step_reached: "report",
      created_at: "2026-12-02T08:00:00.000Z",
      state: "Ready",
    };
    const resume = vi.fn();
    const screen = renderHomeScreen(vi.fn(), {
      loadDrafts: async () => [draft],
      onResumeDraft: resume,
    });
    await vi.waitFor(() => expect(screen.querySelector("[data-draft-resume]")).not.toBeNull());
    expect(screen.textContent).toContain("Brown marks under the leaves");
    expect(screen.textContent).toContain("Saved — reattach the photo before sending");
    screen.querySelector<HTMLButtonElement>("[data-draft-resume]")?.click();
    expect(resume).toHaveBeenCalledWith(draft);
  });

  it("shows an aria-busy skeleton with words while the latest report loads (#187)", async () => {
    let resolve: (value: never) => void = () => undefined;
    const screen = renderHomeScreen(vi.fn(), {
      loadReports: () => new Promise((done) => { resolve = done as never; }),
      onOpenReport: vi.fn(),
    });
    const busy = screen.querySelector(".home-section [aria-busy]");
    expect(busy?.getAttribute("aria-busy")).toBe("true");
    expect(busy?.querySelector('[role="status"]')?.textContent).toBe("Loading your latest report…");
    resolve({ reports: [row("A1", "2026-11-30T09:00:00Z")], mock: true, demo: true } as never);
    await vi.waitFor(() => expect(screen.querySelector(".report-row")).not.toBeNull());
    expect(busy?.getAttribute("aria-busy")).toBe("false");
    // D-33: demo data stays visibly marked on Home too.
    expect(screen.querySelector("[data-demo]")?.textContent).toContain("Demo data, not a real report.");
  });

  it("keeps the hero copy and the report action inside the scrimmed hero", () => {
    const screen = renderHomeScreen(vi.fn());
    const hero = screen.querySelector(".home-hero");
    expect(hero?.querySelector("#home-title")?.textContent).toBe("Your farm at a glance");
    expect(hero?.querySelector(".home-report-action")).not.toBeNull();
  });
});
