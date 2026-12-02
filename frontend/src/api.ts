import { cropHasCheckedData, problemById } from "./data";
import type {
  ApiClient,
  CheckProductReply,
  CropId,
  DiagnoseReply,
  ProductMatch,
  ReportDetail,
  ReportListReply,
  ReportSubmissionReply,
  ReportSubmissionRequest,
  ReportsClient,
  MyCropsClient,
  CropProfile,
  CropNote,
  FarmListItem,
  FarmRecord,
  FieldRecord,
  FieldHistory,
  MyFieldsClient,
  RecommendReply,
  RecommendRequest,
  RegionalEnvironmentContext,
  SaveScanReply,
  SaveScanRequest,
  SymptomMatch,
  SymptomsReply,
  TreatmentRow,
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

/** Public, read-only regional context; the client sends no farmer identifiers or coordinates. */
export async function fetchRegionalEnvironmentContext(baseUrl = ""): Promise<RegionalEnvironmentContext> {
  return parseResponse<RegionalEnvironmentContext>(
    await fetch(`${baseUrl}/api/environment/context`, { cache: "no-store" }),
  );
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
      return parseResponse<CheckProductReply>(
        await fetch(`${baseUrl}/api/check-product?q=${encodeURIComponent(query)}`, {
          cache: "no-store",
        }),
      );
    },
    async saveScan(request: SaveScanRequest) {
      return parseResponse<SaveScanReply>(
        await fetch(`${baseUrl}/api/scans`, {
          method: "POST",
          cache: "no-store",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(request),
        }),
      );
    },
  };
}

// The sender is the signed-in farmer fetch (#77): it adds the token. Real backend only, never
// mock rows: a failure must reach the screen as an error (#80).
export type SendFarmerRequest = (path: `/api/${string}`, init?: RequestInit) => Promise<Response>;

export function createReportsClient(send: SendFarmerRequest): ReportsClient {
  const path = (ref: string) => `/api/farmer-reports/${encodeURIComponent(ref)}` as const;
  return {
    async submit(request: ReportSubmissionRequest): Promise<ReportSubmissionReply> {
      const form = new FormData();
      form.append("crop", request.crop);
      form.append("problem_id", request.problem_id);
      form.append("description", request.description);
      form.append("farmer_confirmed", "true");
      form.append("photo", request.photo, request.photo.name);
      if (request.ai_candidate) form.append("ai_candidate", request.ai_candidate);
      if (request.ai_confidence !== undefined && request.ai_confidence !== null) {
        form.append("ai_confidence", String(request.ai_confidence));
      }
      if (request.locality) form.append("locality", request.locality);
      form.append("location_precision", request.location_precision);
      return parseResponse<ReportSubmissionReply>(
        await send("/api/farmer-reports", {
          method: "POST",
          headers: { "Idempotency-Key": request.idempotency_key },
          body: form,
        }),
      );
    },
    async list() {
      return parseResponse<ReportListReply>(await send("/api/farmer-reports/mine"));
    },
    async detail(ref) {
      return parseResponse<ReportDetail>(await send(path(ref)));
    },
    async reply(ref, body) {
      return parseResponse<ReportDetail>(
        await send(`${path(ref)}/reply`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ body }),
        }),
      );
    },
  };
}


export function createMyCropsClient(send: SendFarmerRequest): MyCropsClient {
  return {
    async list(): Promise<CropProfile[]> {
      const reply = await parseResponse<{ crops: CropProfile[] }>(await send("/api/my-crops"));
      return reply.crops;
    },
    async farms(): Promise<FarmListItem[]> {
      const reply = await parseResponse<{ farms: FarmListItem[] }>(await send("/api/farms"));
      return reply.farms;
    },
    async create(request): Promise<CropProfile> {
      return parseResponse<CropProfile>(await send("/api/my-crops", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(request),
      }));
    },
    async addNote(profileId: number, noteText: string): Promise<CropNote> {
      return parseResponse<CropNote>(await send(`/api/my-crops/${profileId}/notes`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ note_text: noteText }),
      }));
    },
  };
}


/** Authenticated farm and field API (#169). No mock or fallback records are created. */
export function createMyFieldsClient(send: SendFarmerRequest): MyFieldsClient {
  return {
    async farms(): Promise<FarmRecord[]> {
      const reply = await parseResponse<{ farms: FarmRecord[] }>(await send("/api/farms"));
      return reply.farms;
    },
    async farm(farmId: number): Promise<FarmRecord> {
      return parseResponse<FarmRecord>(await send(`/api/farms/${farmId}`));
    },
    async fields(farmId: number): Promise<FieldRecord[]> {
      const reply = await parseResponse<{ fields: FieldRecord[] }>(
        await send(`/api/farms/${farmId}/fields`),
      );
      return reply.fields;
    },
    async createFarm(request): Promise<FarmRecord> {
      return parseResponse<FarmRecord>(await send("/api/farms", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(request),
      }));
    },
    async createField(farmId, request): Promise<FieldRecord> {
      return parseResponse<FieldRecord>(await send(`/api/farms/${farmId}/fields`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(request),
      }));
    },
    async field(fieldId): Promise<FieldRecord> {
      return parseResponse<FieldRecord>(await send(`/api/fields/${fieldId}`));
    },
    async history(fieldId): Promise<FieldHistory> {
      const reply = await parseResponse<FieldHistory & { treatment_records?: unknown[] }>(
        await send(`/api/fields/${fieldId}/history`),
      );
      // Deliberately project only neutral history. Treatment records are never surfaced.
      return {
        crop_cycles: reply.crop_cycles ?? [],
        observations: reply.observations ?? [],
        activities: reply.activities ?? [],
        harvests: reply.harvests ?? [],
      };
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

// Development-only rows (D-33). Doses, pages and waits are copied from backend/mocks.py (FAREI
// p.435-436); the legal filter and harvest wait are applied here the way advice_pkg does.
const MOCK_BLIGHT: Array<
  Pick<TreatmentRow, "product_name" | "active_ingredient" | "active_ingredient_2" | "formulation" | "product_type" | "dose_value" | "dose_unit" | "interval_min_days" | "interval_max_days" | "reentry_hours" | "phi_days" | "chemical_family" | "source_page" | "notes" | "partner_name" | "partner_dose_value" | "partner_dose_unit">
> = [
  { product_name: "Fungus Leaf Control", active_ingredient: "Enzymes", active_ingredient_2: null, formulation: null, product_type: "biological", dose_value: 0.5, dose_unit: "mL/L", interval_min_days: 7, interval_max_days: 14, reentry_hours: 4, phi_days: 1, chemical_family: null, source_page: 435, notes: "Alternate with PF Control 83. Use to prevent, or at the first symptoms.", partner_name: null, partner_dose_value: null, partner_dose_unit: null },
  { product_name: "PF Control 83", active_ingredient: "Oxymatrine", active_ingredient_2: "Thymol", formulation: null, product_type: "biological", dose_value: 1.3, dose_unit: "mL/L", interval_min_days: 7, interval_max_days: 14, reentry_hours: 4, phi_days: 1, chemical_family: null, source_page: 435, notes: "Alternate with Fungus Leaf Control. Use to prevent, or at the first symptoms.", partner_name: null, partner_dose_value: null, partner_dose_unit: null },
  { product_name: null, active_ingredient: "Azoxystrobin", active_ingredient_2: null, formulation: "250 SC", product_type: "chemical", dose_value: 1.0, dose_unit: "mL/L", interval_min_days: 10, interval_max_days: 10, reentry_hours: 24, phi_days: 3, chemical_family: "Strobilurin", source_page: 436, notes: null, partner_name: null, partner_dose_value: null, partner_dose_unit: null },
  { product_name: null, active_ingredient: "Difenoconazole", active_ingredient_2: null, formulation: "250 EC", product_type: "chemical", dose_value: 0.5, dose_unit: "mL/L", interval_min_days: 10, interval_max_days: 10, reentry_hours: 24, phi_days: 7, chemical_family: "Triazole", source_page: 436, notes: "Complement Super is an adjuvant (a helper product).", partner_name: "Complement Super", partner_dose_value: 0.5, partner_dose_unit: "mL/L" },
];

const MOCK_LINDANE: ProductMatch = {
  matched_name: "Lindane",
  match_type: "ingredient",
  active_ingredient: "Lindane",
  status: "BANNED",
  list_name: "Banned, Dangerous Chemicals Control Act 2004 (SAPReF copy)",
};

function mockRecommend(request: RecommendRequest): RecommendReply {
  if (request.problem_id !== "tomato_early_blight") return { treatments: [], advice: null, mock: true };
  const litres = request.tank_litres;
  const treatments = MOCK_BLIGHT.map((row, index): TreatmentRow => {
    // An empty harvest wait is unknown, never 0 (D-11): hide the row rather than call it safe.
    const hidden = row.phi_days === null || row.phi_days > request.days_to_harvest;
    const unit = (value: string | null) => (value ? value.split("/")[0] ?? null : null);
    return {
      ...row,
      sort_order: index + 1,
      treatment_id: index + 1,
      application_method: "SPRAY",
      instruction_text: null,
      legal_status: null,
      hide_reason: hidden ? "HARVEST_WAIT" : null,
      restricted_flag: "N",
      amount_per_tank: hidden || row.dose_value === null ? null : row.dose_value * litres,
      amount_unit: hidden ? null : unit(row.dose_unit),
      partner_amount_per_tank: hidden || row.partner_dose_value === null ? null : row.partner_dose_value * litres,
      partner_amount_unit: hidden ? null : unit(row.partner_dose_unit),
    };
  });
  return { treatments, advice: "Clean up the crop well (sanitation) before treating. (FAREI p.435)", mock: true };
}

export function createMockClient(): ApiClient {
  return {
    async diagnose(_photo: File, crop: CropId) {
      if (!cropHasCheckedData(crop)) return { state: "UNSUPPORTED", suggestions: [] };
      return {
        state: "SUPPORTED",
        suggestions: [
          { problem_id: "tomato_early_blight", confidence: 0.91 },
          { problem_id: "tomato_late_blight", confidence: 0.70 },
          { problem_id: "tomato_mosaic_virus", confidence: 0.40 },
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
    async recommend(request) {
      return mockRecommend(request);
    },
    async checkProduct(query) {
      // Same rules as backend/mocks.py check_product (D-33): under 3 characters no rows, lindane
      // is BANNED, any other name UNKNOWN. The mock has no restricted list, so paraquat is UNKNOWN
      // here although the database shows it as RESTRICTED.
      const typed = query.trim();
      if (typed.length < 3) return { matches: [], mock: true };
      if (typed.toLowerCase() === "lindane") return { matches: [MOCK_LINDANE], mock: true };
      return {
        matches: [{ matched_name: typed, match_type: null, active_ingredient: null, status: "UNKNOWN", list_name: null }],
        mock: true,
      };
    },
    async saveScan(_request: SaveScanRequest) {
      // Mock mode is deliberately read-only: do not pretend a dashboard row was persisted.
      return { saved: false, mock: true };
    },
  };
}

export function createApiClient(): ApiClient {
  return import.meta.env.VITE_API_MODE === "mock" ? createMockClient() : createHttpClient();
}


/** General farmer-service notices with source provenance (#168). */
export interface FarmerNotice {
  notice_id: number; title: string; body: string;
  crop: string | null; locality: string | null; expires_at: string | null;
  source: { title: string | null; publisher: string | null; publication_date: string | null;
    url: string | null; verification_status: "VERIFIED" | "UNDER_REVIEW" | "SUPERSEDED" | "UNVERIFIED" | "UNKNOWN";
    verification_label: string; };
}
export interface NoticesReply { notices: FarmerNotice[]; }
export async function fetchNotices(baseUrl = ""): Promise<NoticesReply> {
  return parseResponse<NoticesReply>(await fetch(`${baseUrl}/api/notices`, { cache: "no-store" }));
}
