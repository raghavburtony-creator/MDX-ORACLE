import { describe, expect, it, vi } from "vitest";
import { renderHomeScreen } from "./home";

describe("Home screen", () => {
  it("shows the report action, honest empty state and context placeholders", () => {
    const screen = renderHomeScreen(vi.fn());
    expect(screen.textContent).toContain("Report a crop problem");
    expect(screen.textContent).toContain("No reports yet");
    expect(screen.textContent).toContain("Weather");
    expect(screen.querySelector(".weather-card")).not.toBeNull();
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
