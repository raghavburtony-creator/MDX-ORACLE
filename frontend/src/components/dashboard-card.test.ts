import { afterEach, describe, expect, it, vi } from "vitest";
import { DASHBOARD_URL, renderDashboardCard } from "./dashboard-card";

const setOnline = (v: boolean) => vi.spyOn(navigator, "onLine", "get").mockReturnValue(v);
afterEach(() => vi.restoreAllMocks());

describe("dashboard card", () => {
  it("links to the public dashboard", () => {
    setOnline(true);
    const card = renderDashboardCard();
    const a = card.querySelector("a")!;
    expect(a.getAttribute("href")).toBe(DASHBOARD_URL);
    expect(DASHBOARD_URL).not.toContain("?");
    expect(a.target).toBe("_blank");
    expect(a.rel).toBe("noopener noreferrer");
    expect(a.textContent).toBe("Open the dashboard");
    expect(card.querySelector("h3")!.textContent).toBe("Pesticide residue results");
    expect(card.textContent).toContain("Public page, no sign-in.");
    expect(a.hasAttribute("aria-disabled")).toBe(false);
  });

  it("shows the offline state and follows events", () => {
    setOnline(false);
    const card = renderDashboardCard();
    document.body.append(card);
    const a = card.querySelector("a")!;
    expect(a.getAttribute("aria-disabled")).toBe("true");
    expect(card.textContent).toContain("Needs a connection");
    setOnline(true);
    window.dispatchEvent(new Event("online"));
    expect(a.hasAttribute("aria-disabled")).toBe(false);
    expect(card.querySelector("[role=status]")!.hasAttribute("hidden")).toBe(true);
    card.remove();
  });
});
