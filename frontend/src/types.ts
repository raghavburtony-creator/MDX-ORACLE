export type CropId = "tomato" | "chilli" | "cabbage";
export type ProblemKind = "fungus" | "bacteria" | "virus" | "healthy" | "insect" | "mite";
export type SuggestionOrigin = "photo" | "typing";

export interface ProblemRecord {
  id: string;
  cropId: string;
  name: string;
  kind: ProblemKind;
  sprayable: boolean;
  description: string;
  photoModel: boolean;
}

export interface Suggestion {
  problemId: string;
  name: string;
  description: string;
  kind: string;
  confidence?: number;
}

export interface DiagnoseReply {
  suggestions: Array<{ problem_id: string; confidence: number }>;
}

export interface SymptomMatch {
  match_rank: number;
  problem_id: string;
  name_en: string;
  kind: string;
  best_sentence: string;
  distance: number;
}

export interface SymptomsReply {
  matches: SymptomMatch[];
  fallback?: "tap_list";
  mock: boolean;
}

export interface RecommendRequest {
  problem_id: string;
  tank_litres: number;
  days_to_harvest: 0 | 1 | 3 | 7 | 14;
  water_nearby: "yes" | "no" | "not_sure";
}

export type TapAnswers = Omit<RecommendRequest, "problem_id">;

export interface RecommendReply {
  treatments: unknown[];
  advice: string | null;
  mock: boolean;
}

export interface ApiClient {
  diagnose(photo: File, crop: CropId): Promise<DiagnoseReply>;
  symptoms(crop: CropId, text: string): Promise<SymptomsReply>;
  recommend(request: RecommendRequest): Promise<RecommendReply>;
  checkProduct(query: string): Promise<unknown>;
}
