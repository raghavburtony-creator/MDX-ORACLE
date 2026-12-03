import { afterEach, describe, expect, it, vi } from "vitest";
import { setLanguage } from "../i18n";
import { en } from "../i18n/en";
import { renderHelpScreen } from "./help";

afterEach(() => setLanguage("en"));

describe("Help screen", () => {
  it("covers photo, describing, results, treatment, safety and when unsure", () => {
    const screen = renderHelpScreen(vi.fn());
    const ids = Array.from(screen.querySelectorAll<HTMLElement>("[data-help]")).map((item) => item.dataset.help);
    expect(ids).toEqual(["photo", "describe", "result", "treatment", "safety", "unsure"]);
    expect(screen.textContent).toContain("does not mean zero");
    expect(screen.querySelector('a[href="tel:114"]')).not.toBeNull();
    expect(screen.querySelector("[data-source]")?.textContent).toContain("FAREI Guide Agricole 2019");
  });

  it("shows the emergency numbers without the 'still to be confirmed' note", () => {
    const screen = renderHelpScreen(vi.fn());
    expect(screen.querySelector("[data-emergency]")?.textContent).toContain("114");
    expect(screen.querySelector("[data-unverified]")).toBeNull();
    expect(screen.textContent).not.toContain("still to be confirmed");
  });

  it("opens the report flow", () => {
    const onReport = vi.fn();
    renderHelpScreen(onReport).querySelector<HTMLButtonElement>("[data-report]")?.click();
    expect(onReport).toHaveBeenCalledOnce();
  });

  it("in Kreol keeps the English original under safety lines (D-43)", () => {
    setLanguage("mfe");
    const safety = renderHelpScreen(vi.fn()).querySelector("[data-help=safety]");
    expect(safety?.querySelector(".safety-original")?.textContent).toBe(en["result.safetyRaincoat"]);
  });

  it("topics are <details> accordions; the emergency banner and calls are always expanded (#187)", () => {
    const screen = renderHelpScreen(vi.fn());
    const topics = [...screen.querySelectorAll(".help-topic")];
    expect(topics.every((item) => item.tagName === "DETAILS")).toBe(true);
    const emergency = screen.querySelector("[data-emergency]");
    expect(emergency?.closest("details")).toBeNull();
    expect(emergency?.querySelector('a[href="tel:999"]')).not.toBeNull();
    expect(screen.querySelector("[data-report]")?.closest("details")).toBeNull();
  });
});
