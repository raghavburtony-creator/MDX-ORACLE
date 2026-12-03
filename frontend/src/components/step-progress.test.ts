import { afterEach, describe, expect, it } from "vitest";
import { setLanguage } from "../i18n";
import { REPORT_STEPS, stepProgressHtml } from "./step-progress";

afterEach(() => setLanguage("en"));

function render(step: number, total?: number): HTMLElement {
  const host = document.createElement("div");
  host.innerHTML = stepProgressHtml(step, total);
  return host.querySelector<HTMLElement>(".step-progress")!;
}

describe("step progress (#185)", () => {
  it("says the step in words and hides the bar from screen readers", () => {
    const progress = render(2);
    expect(progress.querySelector(".step-label")?.textContent).toBe(`Step 2 of ${REPORT_STEPS}`);
    expect(progress.querySelector(".step-progress__bar")?.getAttribute("aria-hidden")).toBe("true");
  });

  it("fills the segments up to the current step and marks only that one as current", () => {
    const progress = render(3);
    expect(progress.querySelectorAll(".step-progress__segment")).toHaveLength(4);
    expect(progress.querySelectorAll(".step-progress__segment--done")).toHaveLength(3);
    const current = progress.querySelectorAll(".step-progress__segment--current");
    expect(current).toHaveLength(1);
    expect(Array.from(progress.querySelectorAll(".step-progress__segment")).indexOf(current[0]!)).toBe(2);
  });

  it("supports another total", () => {
    expect(render(1, 2).querySelectorAll(".step-progress__segment")).toHaveLength(2);
  });
});
