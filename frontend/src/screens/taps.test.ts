import { describe, expect, it, vi } from "vitest";
import { problemById } from "../data";
import { parseOtherTank, renderTapsScreen, requestWithoutTaps, shouldSkipTaps } from "./taps";

function click(element: Element | null): void {
  if (!(element instanceof HTMLButtonElement)) throw new Error("Expected a button.");
  element.click();
}

function submit(element: HTMLElement): void {
  const form = element.querySelector<HTMLFormElement>("form");
  if (!form) throw new Error("Expected a form.");
  form.dispatchEvent(new SubmitEvent("submit", { bubbles: true, cancelable: true }));
}

describe("three-tap screen", () => {
  it("omits the step label but keeps the confirmed problem name", () => {
    const element = renderTapsScreen("Early blight", vi.fn(), vi.fn());
    expect(element.textContent).not.toContain("Step 2");
    expect(element.textContent).not.toContain("Step 3");
    expect(element.querySelector("[data-problem-name]")?.textContent).toBe("Early blight");
    expect(element.textContent).toContain("Today");
    expect(element.textContent).toContain("1–2 days");
    expect(element.textContent).toContain("3–6 days");
    expect(element.textContent).toContain("7–13 days");
    expect(element.textContent).toContain("14 days or more");
  });

  it("maps the harvest ranges and water answer to the A8 request values", () => {
    const onSubmit = vi.fn();
    const element = renderTapsScreen("Early blight", onSubmit, vi.fn());
    click(element.querySelector('[data-tank="16"]'));
    click(element.querySelector('[data-choice="days-3"]'));
    click(element.querySelector('[data-choice="water-not_sure"]'));
    submit(element);

    expect(onSubmit).toHaveBeenCalledWith({
      tank_litres: 16,
      days_to_harvest: 3,
      water_nearby: "not_sure",
    });
  });

  it("maps 14+ to 14", () => {
    const onSubmit = vi.fn();
    const element = renderTapsScreen("Early blight", onSubmit, vi.fn());
    click(element.querySelector('[data-tank="20"]'));
    click(element.querySelector('[data-choice="days-14"]'));
    click(element.querySelector('[data-choice="water-no"]'));
    submit(element);
    expect(onSubmit.mock.calls[0]?.[0].days_to_harvest).toBe(14);
  });

  it("accepts an Other tank value of 25 litres", () => {
    const onSubmit = vi.fn();
    const element = renderTapsScreen("Early blight", onSubmit, vi.fn());
    click(element.querySelector('[data-tank="other"]'));
    const input = element.querySelector<HTMLInputElement>("#other-tank");
    if (!input) throw new Error("Other tank input is missing.");
    input.value = "25";
    input.dispatchEvent(new Event("input", { bubbles: true }));
    click(element.querySelector('[data-choice="days-0"]'));
    click(element.querySelector('[data-choice="water-yes"]'));
    submit(element);
    expect(onSubmit.mock.calls[0]?.[0].tank_litres).toBe(25);
  });

  it.each(["0", "51", "abc"])("asks again for invalid Other tank value %s", (value) => {
    const onSubmit = vi.fn();
    const element = renderTapsScreen("Early blight", onSubmit, vi.fn());
    click(element.querySelector('[data-tank="other"]'));
    const input = element.querySelector<HTMLInputElement>("#other-tank");
    if (!input) throw new Error("Other tank input is missing.");
    input.value = value;
    input.dispatchEvent(new Event("input", { bubbles: true }));
    expect(input.getAttribute("aria-invalid")).toBe("true");
    expect(element.textContent).toContain("Enter a whole number from 1 to 50.");
    expect(element.querySelector<HTMLButtonElement>('button[type="submit"]')?.disabled).toBe(true);
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it("keeps the main action disabled until all three answers are valid", () => {
    const element = renderTapsScreen("Early blight", vi.fn(), vi.fn());
    const submit = element.querySelector<HTMLButtonElement>('button[type="submit"]');
    expect(submit?.disabled).toBe(true);
    click(element.querySelector('[data-tank="16"]'));
    click(element.querySelector('[data-choice="days-1"]'));
    expect(submit?.disabled).toBe(true);
    click(element.querySelector('[data-choice="water-no"]'));
    expect(submit?.disabled).toBe(false);
  });
});

describe("Other tank validation", () => {
  it.each([
    ["1", 1],
    ["25", 25],
    ["50", 50],
    [" 16 ", 16],
  ])("accepts %s", (value, expected) => expect(parseOtherTank(value)).toBe(expected));

  it.each(["", "0", "51", "2.5", "abc", "1e1"])("rejects %s", (value) =>
    expect(parseOtherTank(value)).toBeNull(),
  );
});

describe("no-treatment routing", () => {
  it("builds the neutral A8 request used only to fetch database advice", () => {
    expect(requestWithoutTaps("tomato_mosaic_virus")).toEqual({
      problem_id: "tomato_mosaic_virus",
      tank_litres: 16,
      days_to_harvest: 0,
      water_nearby: "not_sure",
    });
  });

  it.each(["tomato_mosaic_virus", "tomato_healthy", "tomato_leaf_mold"])(
    "skips all three taps for %s",
    (problemId) => {
      const problem = problemById(problemId);
      if (!problem) throw new Error(`Missing test problem ${problemId}.`);
      expect(shouldSkipTaps(problem)).toBe(true);
    },
  );

  it("keeps sprayable problems in the three-tap flow", () => {
    const problem = problemById("tomato_early_blight");
    if (!problem) throw new Error("Missing early blight test problem.");
    expect(shouldSkipTaps(problem)).toBe(false);
  });
});

describe("tap groups layout (#186)", () => {
  it("uses segmented groups for tank and water and chips for days, keeping aria-pressed", () => {
    const element = renderTapsScreen("Early blight", vi.fn(), vi.fn());
    expect(element.querySelector("[data-tank-choices]")?.classList.contains("choice-segmented")).toBe(true);
    expect(element.querySelector("[data-water-choices]")?.classList.contains("choice-segmented")).toBe(true);
    expect(element.querySelector("[data-days-choices]")?.classList.contains("choice-chips")).toBe(true);
    const chips = element.querySelectorAll(".choice-chip");
    expect(chips).toHaveLength(3 + 5 + 3);
    for (const chip of chips) expect(chip.getAttribute("aria-pressed")).toBe("false");
  });

  it("reveals the other-tank field (with the reveal motion class) only after Other is chosen", () => {
    const element = renderTapsScreen("Early blight", vi.fn(), vi.fn());
    const field = element.querySelector<HTMLElement>("[data-other-field]");
    expect(field?.classList.contains("motion-reveal")).toBe(true);
    expect(field?.hidden).toBe(true);
    click(element.querySelector('[data-tank="other"]'));
    expect(field?.hidden).toBe(false);
    click(element.querySelector('[data-tank="16"]'));
    expect(field?.hidden).toBe(true);
  });
});
