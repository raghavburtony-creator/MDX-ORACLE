import problemData from "./generated/problem-data.json";
import type { CropId, ProblemRecord, Suggestion, SymptomMatch } from "./types";

export const CROPS: ReadonlyArray<{ id: CropId; name: string; detail: string }> = [
  { id: "tomato", name: "Tomato", detail: "Leaves, fruit and common tomato pests" },
  { id: "chilli", name: "Chilli", detail: "Chilli crop problems" },
  { id: "cabbage", name: "Cabbage", detail: "Leaves, pests and common cabbage diseases" },
];

export const PROBLEMS = problemData as ProblemRecord[];

export function problemsForCrop(cropId: CropId): ProblemRecord[] {
  return PROBLEMS.filter((problem) => problem.cropId === cropId);
}

export function cropHasCheckedData(cropId: CropId): boolean {
  return problemsForCrop(cropId).length > 0;
}

export function problemById(problemId: string): ProblemRecord | undefined {
  return PROBLEMS.find((problem) => problem.id === problemId);
}

export function photoSuggestions(
  reply: Array<{ problem_id: string; confidence: number }>,
): Suggestion[] {
  return reply.slice(0, 3).map((item) => {
    const problem = problemById(item.problem_id);
    return {
      problemId: item.problem_id,
      name: problem?.name ?? item.problem_id.replaceAll("_", " "),
      description: problem?.description ?? "Compare this suggestion with what you see on the plant.",
      kind: problem?.kind ?? "problem",
      confidence: item.confidence,
    };
  });
}

export function typedSuggestions(matches: SymptomMatch[]): Suggestion[] {
  return matches.slice(0, 3).map((match) => ({
    problemId: match.problem_id,
    name: match.name_en,
    description: match.best_sentence,
    kind: match.kind,
  }));
}
