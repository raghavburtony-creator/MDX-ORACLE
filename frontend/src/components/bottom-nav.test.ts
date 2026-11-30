import { afterEach, describe, expect, it, vi } from "vitest";
import { setLanguage } from "../i18n";
import { renderBottomNav } from "./bottom-nav";

afterEach(() => setLanguage("en"));

describe("four-tab bottom navigation", () => {
  it("renders all four labelled tabs and marks the active page", () => {
    const nav = renderBottomNav("home", vi.fn());
    expect(nav.querySelectorAll("a[data-route]")).toHaveLength(4);
    expect(nav.querySelector('[data-route="home"]')?.getAttribute("aria-current")).toBe("page");
    expect(nav.querySelector('[data-route="report"]')?.getAttribute("aria-current")).toBeNull();
    expect(nav.getAttribute("aria-label")).toBe("Main navigation");
  });

  it("uses the selected language for all tab labels", () => {
    setLanguage("fr");
    const nav = renderBottomNav("report", vi.fn());
    expect(nav.textContent).toContain("Accueil");
    expect(nav.textContent).toContain("Signaler");
    expect(nav.textContent).toContain("Mes signalements");
    expect(nav.textContent).toContain("Aide");
  });

  it("routes a selected tab without relying on a full-page link", () => {
    const navigate = vi.fn();
    const nav = renderBottomNav("home", navigate);
    nav.querySelector<HTMLAnchorElement>('[data-route="my-reports"]')?.click();
    expect(navigate).toHaveBeenCalledWith("my-reports");
  });
});
