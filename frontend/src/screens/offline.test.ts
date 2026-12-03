import { afterEach, describe, expect, it, vi } from "vitest";
import { setLanguage } from "../i18n";
import { renderOfflineScreen } from "./offline";

afterEach(() => setLanguage("en"));

describe("offline screen", () => {
  it("explains why advice needs a signal and retries on request", () => {
    const retry = vi.fn();
    const screen = renderOfflineScreen(retry);
    expect(screen.textContent).toContain("No signal");
    expect(screen.textContent).toContain("Advice needs the internet so it is always up to date.");
    screen.querySelector<HTMLButtonElement>("button")?.click();
    expect(retry).toHaveBeenCalledOnce();
  });

  it("uses the new state-card style with a decorative icon and one primary action (#185)", () => {
    const screen = renderOfflineScreen(vi.fn());
    const card = screen.querySelector(".state-card--offline");
    expect(card?.getAttribute("role")).toBe("alert");
    expect(card?.querySelector(".state-card__icon")?.getAttribute("aria-hidden")).toBe("true");
    expect(screen.querySelectorAll(".button--primary")).toHaveLength(1);
  });

  it("re-renders in Kreol", () => {
    setLanguage("mfe");
    const screen = renderOfflineScreen(vi.fn());
    expect(screen.textContent).not.toContain("No signal");
  });
});
