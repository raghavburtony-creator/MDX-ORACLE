import { describe, expect, it, vi } from "vitest";
import { problemById } from "../data";
import {
  adviceMessage,
  needsAdviceLookup,
  recommendationReadyMessage,
  renderAdviceScreen,
} from "./advice";

function getProblem(problemId: string) {
  const problem = problemById(problemId);
  if (!problem) throw new Error(`Missing test problem ${problemId}.`);
  return problem;
}

describe("advice-only outcomes (#90)", () => {
  it("shows healthy wording locally without an advice lookup", () => {
    const healthy = getProblem("tomato_healthy");
    expect(needsAdviceLookup(healthy)).toBe(false);
    const screen = renderAdviceScreen(healthy, null, vi.fn());
    expect(screen.textContent).toContain("No spray needed.");
  });

  it.each([
    "tomato_leaf_mold",
    "tomato_septoria_leaf_spot",
    "tomato_target_spot",
  ])("shows the no-FAREI-treatment wording locally for %s", (problemId) => {
    const problem = getProblem(problemId);
    expect(problem.sprayable).toBe(false);
    expect(needsAdviceLookup(problem)).toBe(false);
    expect(adviceMessage(problem)).toBe("No FAREI treatment listed. Contact FAREI.");
    const screen = renderAdviceScreen(problem, null, vi.fn());
    expect(screen.textContent).toContain("No FAREI treatment listed. Contact FAREI.");
  });

  it("uses database-provided non-chemical advice for a virus", () => {
    const virus = getProblem("tomato_mosaic_virus");
    expect(needsAdviceLookup(virus)).toBe(true);
    const screen = renderAdviceScreen(virus, "Remove infected plants and manage whitefly.", vi.fn());
    expect(screen.textContent).toContain("Remove infected plants and manage whitefly.");
  });

  it("shows a safe virus fallback and a restart action when advice is unavailable", () => {
    const virus = getProblem("tomato_mosaic_virus");
    const onRestart = vi.fn();
    const screen = renderAdviceScreen(virus, null, onRestart);
    expect(screen.textContent).toContain("Contact FAREI for non-chemical steps.");
    const restart = screen.querySelector<HTMLButtonElement>("[data-restart]");
    expect(restart?.textContent).toBe("Start again");
    restart?.click();
    expect(onRestart).toHaveBeenCalledOnce();
  });

  it("does not count four hidden treatment rows as farmer-visible options", () => {
    const hiddenReply = {
      treatments: [
        { hidden: true, reason: "BANNED" },
        { hidden: true, reason: "PHASING_OUT" },
        { hidden: true, reason: "HARVEST_WAIT" },
        { hidden: true, reason: "HARVEST_WAIT" },
      ],
    };
    const message = recommendationReadyMessage(hiddenReply);
    expect(message).toBe("Your answers are ready for the result screen.");
    expect(message).not.toMatch(/\d|treatment option/i);
  });
});
