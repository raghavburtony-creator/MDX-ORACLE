import { describe, expect, it, vi } from "vitest";
import { needsLowConfidenceWarning, nextAfterNone, renderConfirmScreen } from "./confirm";
import type { Suggestion } from "../types";

const lowScore: Suggestion[] = [
  {
    problemId: "tomato_early_blight",
    name: "Early blight",
    description: "Round brown spots.",
    kind: "fungus",
    confidence: 0.6,
  },
];

describe("confirmation flow", () => {
  it("warns below 75% while keeping suggestions and all three choices", () => {
    const element = renderConfirmScreen(lowScore, "photo", {
      onChoose: vi.fn(),
      onNone: vi.fn(),
      onNotSure: vi.fn(),
      onRetryPhoto: vi.fn(),
      onType: vi.fn(),
    });
    expect(needsLowConfidenceWarning(lowScore)).toBe(true);
    expect(element.textContent).toContain("Not sure");
    expect(element.textContent).toContain("Early blight");
    expect(element.textContent).toContain("This one");
    expect(element.textContent).toContain("None of these");
    expect(element.textContent).toContain("contact FAREI");
    expect(element.textContent).toContain("Step 2");
    expect(element.textContent).not.toContain("of 3");
    const image = element.querySelector("img");
    image?.dispatchEvent(new Event("error"));
    expect(element.textContent).toContain("Example photo unavailable.");
  });

  it("labels a development-mode result as demo output", () => {
    const element = renderConfirmScreen(lowScore, "photo", {
      onChoose: vi.fn(),
      onNone: vi.fn(),
      onNotSure: vi.fn(),
      onRetryPhoto: vi.fn(),
      onType: vi.fn(),
    }, true);

    expect(element.querySelector("[data-demo]")).not.toBeNull();
    expect(element.textContent).toContain("Demo output. Not a verified diagnosis.");
  });

  it("routes none-of-these according to the origin", () => {
    expect(nextAfterNone("photo")).toBe("typing");
    expect(nextAfterNone("typing")).toBe("tap_list");
  });
});
