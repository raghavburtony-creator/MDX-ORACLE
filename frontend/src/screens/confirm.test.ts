import { describe, expect, it, vi } from "vitest";
import { confidenceLevel, needsLowConfidenceWarning, nextAfterNone, renderConfirmScreen, renderProblemCheckScreen } from "./confirm";
import { setLanguage } from "../i18n";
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
    expect(element.textContent).toContain("Step 3");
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


  it("labels a supported model result as a possible issue", () => {
    const element = renderConfirmScreen(lowScore, "photo", {
      onChoose: vi.fn(), onNone: vi.fn(), onNotSure: vi.fn(), onRetryPhoto: vi.fn(), onType: vi.fn(),
    }, false, "SUPPORTED");
    expect(element.querySelector("h2")?.textContent).toBe("Possible issue");
    expect(element.textContent).toContain("not a confirmed diagnosis");
  });

  it("keeps an ambiguous state visible even when the top score is above 75%", () => {
    const highScore: Suggestion[] = [{ ...lowScore[0]!, confidence: 0.91 }];
    const element = renderConfirmScreen(highScore, "photo", {
      onChoose: vi.fn(), onNone: vi.fn(), onNotSure: vi.fn(), onRetryPhoto: vi.fn(), onType: vi.fn(),
    }, false, "AMBIGUOUS");
    expect(element.querySelector("h2")?.textContent).toBe("Not sure");
    expect(element.querySelector("[role=alert]")?.textContent).toContain("more than one close match");
  });

  it("shows an unsupported-photo state and offers typing rather than problem choices", () => {
    const onType = vi.fn();
    const element = renderConfirmScreen([], "photo", {
      onChoose: vi.fn(), onNone: vi.fn(), onNotSure: vi.fn(), onRetryPhoto: vi.fn(), onType,
    }, false, "UNSUPPORTED");
    expect(element.textContent).toContain("We can't recognise this photo");
    expect(element.querySelector(".suggestion-card")).toBeNull();
    const typeButton = Array.from(element.querySelectorAll("button"))
      .find(button => button.textContent === "Describe it instead");
    typeButton?.click();
    expect(onType).toHaveBeenCalledOnce();
  });

  it("routes none-of-these according to the origin", () => {
    expect(nextAfterNone("photo")).toBe("typing");
    expect(nextAfterNone("typing")).toBe("tap_list");
  });
});

describe("Step 4: is this the problem on your plant? (brief section 6)", () => {
  const handlers = () => ({ onYes: vi.fn(), onBack: vi.fn(), onNotSure: vi.fn() });

  it("shows the chosen problem with its match score and no 'This one' button", () => {
    const element = renderProblemCheckScreen(lowScore[0]!, handlers());
    expect(element.textContent).toContain("Step 4 of 4");
    expect(element.textContent).toContain("Is this the problem on your plant?");
    expect(element.textContent).toContain("Early blight");
    expect(element.textContent).toContain("Photo match 60%");
    expect(element.textContent).not.toContain("This one");
  });

  it("only Yes moves on; Not sure explains it never leads to a pesticide", () => {
    const h = handlers();
    const element = renderProblemCheckScreen(lowScore[0]!, h);
    element.querySelector<HTMLButtonElement>("[data-other]")?.click();
    element.querySelector<HTMLButtonElement>("[data-not-sure]")?.click();
    expect(h.onYes).not.toHaveBeenCalled();
    expect(h.onBack).toHaveBeenCalledOnce();
    expect(h.onNotSure).toHaveBeenCalledOnce();
    expect(element.textContent).toContain("never a pesticide");
    element.querySelector<HTMLButtonElement>("[data-yes]")?.click();
    expect(h.onYes).toHaveBeenCalledOnce();
  });

  it("asks in Kreol", () => {
    setLanguage("mfe");
    try {
      const element = renderProblemCheckScreen(lowScore[0]!, handlers());
      expect(element.textContent).toContain("Eski se sa problem ki ena lor to plant?");
      expect(element.textContent).toContain("Wi, se sa problem la");
    } finally {
      setLanguage("en");
    }
  });

  it("shows an example photo with credit when one exists, and a compact note when not", () => {
    const make = (problemId: string): Suggestion[] => [
      { problemId, name: "Name", description: "Text.", kind: "fungus", confidence: 0.5 },
    ];
    const handlers = { onChoose: vi.fn(), onNone: vi.fn(), onNotSure: vi.fn(), onRetryPhoto: vi.fn(), onType: vi.fn() };

    const withPhoto = renderConfirmScreen(make("tomato_septoria_leaf_spot"), "photo", handlers);
    expect(withPhoto.querySelector("img")).not.toBeNull();
    expect(withPhoto.textContent).toContain("Wolan268, CC0");

    const plantDoc = renderConfirmScreen(make("tomato_bacterial_spot"), "photo", handlers);
    expect(plantDoc.querySelector("img")).not.toBeNull();
    expect(plantDoc.textContent).not.toContain("PlantDoc");

    const withoutPhoto = renderConfirmScreen(make("tomato_not_a_real_problem"), "photo", handlers);
    expect(withoutPhoto.querySelector("img")).toBeNull();
    expect(withoutPhoto.querySelector(".suggestion-card__media--empty")).not.toBeNull();
    expect(withoutPhoto.textContent).toContain("No example photo is available");
  });
});

describe("confidence in words (#186)", () => {
  it("maps the photo score to words at the 75% and 50% lines", () => {
    expect(confidenceLevel(0.91)).toBe("high");
    expect(confidenceLevel(0.75)).toBe("high");
    expect(confidenceLevel(0.6)).toBe("medium");
    expect(confidenceLevel(0.5)).toBe("medium");
    expect(confidenceLevel(0.2)).toBe("low");
  });

  it("shows the words beside the percentage on each suggestion card", () => {
    setLanguage("en");
    const element = renderConfirmScreen(lowScore, "photo", {
      onChoose: vi.fn(),
      onNone: vi.fn(),
      onNotSure: vi.fn(),
      onRetryPhoto: vi.fn(),
      onType: vi.fn(),
    });
    const confidence = element.querySelector("[data-confidence]");
    expect(confidence?.getAttribute("data-confidence")).toBe("medium");
    expect(confidence?.querySelector(".confidence__words")?.textContent).toBe("Possible match");
    expect(confidence?.textContent).toContain("60%");
  });

  it("shows no confidence for a typed suggestion without a score", () => {
    const { confidence: _score, ...withoutScore } = lowScore[0]!;
    const typed: Suggestion[] = [withoutScore];
    const element = renderConfirmScreen(typed, "typing", {
      onChoose: vi.fn(),
      onNone: vi.fn(),
      onNotSure: vi.fn(),
      onRetryPhoto: vi.fn(),
      onType: vi.fn(),
    });
    expect(element.querySelector("[data-confidence]")).toBeNull();
  });
});
