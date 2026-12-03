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

  it("gives every tab an icon in an indicator pill and an always-visible label (#185)", () => {
    const nav = renderBottomNav("help", vi.fn());
    const items = Array.from(nav.querySelectorAll<HTMLAnchorElement>("a[data-route]"));
    for (const item of items) {
      const indicator = item.querySelector(".bottom-nav__indicator");
      expect(indicator?.getAttribute("aria-hidden")).toBe("true");
      expect(indicator?.querySelector("svg")).not.toBeNull();
      expect(item.querySelector(".bottom-nav__label")?.textContent?.trim()).not.toBe("");
    }
    expect(nav.querySelectorAll(".is-active")).toHaveLength(1);
    expect(nav.querySelector(".is-active")?.getAttribute("aria-current")).toBe("page");
  });

  it("uses the selected language for all tab labels", () => {
    setLanguage("fr");
    const nav = renderBottomNav("report", vi.fn());
    expect(nav.textContent).toContain("Accueil");
    expect(nav.textContent).toContain("Signaler");
    expect(nav.textContent).toContain("Mes rapports");
    expect(nav.textContent).toContain("Aide");
  });

  it("routes a selected tab without relying on a full-page link", () => {
    const navigate = vi.fn();
    const nav = renderBottomNav("home", navigate);
    nav.querySelector<HTMLAnchorElement>('[data-route="my-reports"]')?.click();
    expect(navigate).toHaveBeenCalledWith("my-reports");
  });
});

describe("My Reports update dot (#80)", () => {
  it("shows the dot with words only when asked, and only on My Reports", () => {
    const withDot = renderBottomNav("home", vi.fn(), { reportsBadge: true });
    expect(withDot.querySelectorAll(".bottom-nav__dot")).toHaveLength(1);
    expect(withDot.querySelector('[data-route="my-reports"] .visually-hidden')?.textContent).toBe("New update");
    expect(withDot.querySelector('[data-route="my-reports"]')?.textContent).toContain("New update");
    expect(renderBottomNav("home", vi.fn()).querySelector(".bottom-nav__dot")).toBeNull();
    expect(renderBottomNav("home", vi.fn()).textContent).not.toContain("New update");
  });
});
