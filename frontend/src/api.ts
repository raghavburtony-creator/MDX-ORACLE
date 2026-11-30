import { cropHasCheckedData, problemById } from "./data";
import type {
  ApiClient,
  CropId,
  DiagnoseReply,
  RecommendReply,
  RecommendRequest,
  SymptomMatch,
  SymptomsReply,
} from "./types";

export class ApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
    this.name = "ApiError";
  }
}

async function parseResponse<T>(response: Response): Promise<T> {
  if (!response.ok) {
    const payload = (await response.json().catch(() => null)) as { detail?: string } | null;
    throw new ApiError(payload?.detail ?? "The request could not be completed.", response.status);
  }
  return (await response.json()) as T;
}

export function createHttpClient(baseUrl = ""): ApiClient {
  return {
    async diagnose(photo, crop) {
      const form = new FormData();
      form.append("photo", photo);
      form.append("crop", crop);
      return parseResponse<DiagnoseReply>(
        await fetch(`${baseUrl}/api/diagnose`, { method: "POST", body: form, cache: "no-store" }),
      );
    },
    async symptoms(crop, text) {
      return parseResponse<SymptomsReply>(
        await fetch(`${baseUrl}/api/symptoms`, {
          method: "POST",
          cache: "no-store",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ crop, text }),
        }),
      );
    },
    async recommend(request: RecommendRequest) {
      return parseResponse<RecommendReply>(
        await fetch(`${baseUrl}/api/recommend`, {
          method: "POST",
          cache: "no-store",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(request),
        }),
      );
    },
    async checkProduct(query) {
      return parseResponse<unknown>(
        await fetch(`${baseUrl}/api/check-product?q=${encodeURIComponent(query)}`, {
          cache: "no-store",
        }),
      );
    },
  };
}

function match(rank: number, problemId: string, sentence: string, distance: number): SymptomMatch {
  const problem = problemById(problemId);
  return {
    match_rank: rank,
    problem_id: problemId,
    name_en: problem?.name ?? problemId,
    kind: problem?.kind ?? "problem",
    best_sentence: sentence,
    distance,
  };
}

export function createMockClient(): ApiClient {
  return {
    async diagnose(_photo: File, crop: CropId) {
      if (!cropHasCheckedData(crop)) return { suggestions: [] };
      return {
        suggestions: [
          { problem_id: "tomato_early_blight", confidence: 0.91 },
          { problem_id: "tomato_late_blight", confidence: 0.78 },
          { problem_id: "tomato_mosaic_virus", confidence: 0.63 },
        ],
      };
    },
    async symptoms(crop, text) {
      if (!cropHasCheckedData(crop)) return { matches: [], fallback: "tap_list", mock: true };
      const whitefly = /white\s*fl(?:y|ies)|cloud.*shake|shake.*cloud/i.test(text);
      const matches = whitefly
        ? [
            match(
              1,
              "tomato_whitefly",
              "Tiny yellowish insects with white wings under the leaves that fly up when the plant is disturbed.",
              0.21,
            ),
            match(
              2,
              "tomato_early_blight",
              "Round brown spots on the lower leaves and stems.",
              0.55,
            ),
          ]
        : [
            match(1, "tomato_early_blight", "Round brown spots on the lower leaves and stems.", 0.31),
            match(2, "tomato_whitefly", "Small white insects fly up when the plant is disturbed.", 0.59),
          ];
      return { matches, mock: true };
    },
    async recommend() {
      return { treatments: [], advice: null, mock: true };
    },
    async checkProduct(query) {
      return { matches: [{ matched_name: query, status: "UNKNOWN" }], mock: true };
    },
  };
}

export function createApiClient(): ApiClient {
  return import.meta.env.VITE_API_MODE === "mock" ? createMockClient() : createHttpClient();
}
