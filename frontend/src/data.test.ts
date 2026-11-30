import { describe, expect, it } from "vitest";
import { cropHasCheckedData, photoSuggestions, problemsForCrop } from "./data";

describe("checked crop data", () => {
  it("derives availability from generated project data", () => {
    expect(cropHasCheckedData("tomato")).toBe(true);
    expect(cropHasCheckedData("chilli")).toBe(false);
    expect(cropHasCheckedData("cabbage")).toBe(false);
    expect(problemsForCrop("tomato").length).toBeGreaterThan(0);
  });

  it("keeps the backend order and limits photo suggestions to three", () => {
    const suggestions = photoSuggestions([
      { problem_id: "tomato_early_blight", confidence: 0.9 },
      { problem_id: "tomato_late_blight", confidence: 0.8 },
      { problem_id: "tomato_mosaic_virus", confidence: 0.7 },
      { problem_id: "tomato_healthy", confidence: 0.6 },
    ]);
    expect(suggestions).toHaveLength(3);
    expect(suggestions.map((item) => item.problemId)).toEqual([
      "tomato_early_blight",
      "tomato_late_blight",
      "tomato_mosaic_virus",
    ]);
  });
});
