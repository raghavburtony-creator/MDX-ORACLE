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

export type DiagnosisState = "SUPPORTED" | "LOW_CONFIDENCE" | "AMBIGUOUS" | "UNSUPPORTED";
export type VerificationStatus = "VERIFIED" | "UNDER_REVIEW" | "SUPERSEDED" | "UNVERIFIED" | "UNKNOWN";

export interface DiagnoseReply {
  state: DiagnosisState;
  suggestions: Array<{ problem_id: string; confidence: number }>;
  /** Development-mode result; the photo model still runs locally. */
  demo?: boolean;
  /** The exact vision model that produced the suggestions, or null if none did. */
  model_name?: string | null;
}

export interface SaveScanRequest {
  crop: CropId;
  chosen_problem_id: string | null;
  model_name: string | null;
  photo_guess: string | null;
  photo_confidence: number | null;
  water_nearby: "yes" | "no" | "not_sure" | null;
}

// Report follow-up (#78, A8). Only the #65 status names exist; anything else is "not confirmed".
export const REPORT_STATUSES = ["NEW", "UNDER_REVIEW", "NEEDS_INFO", "VERIFIED", "REJECTED", "RESOLVED"] as const;
export type ReportStatus = (typeof REPORT_STATUSES)[number];

export interface ReportListItem {
  ref: string;
  crop: string;
  created_at: string;
  description: string;
  status: string;
  last_update: string;
}

export interface ReportListReply {
  reports: ReportListItem[];
  mock?: boolean;
  /** Fixture reply (D-33); the screens show the demo banner only when this is true. */
  demo?: boolean;
}

export interface TimelineEvent {
  kind: "submitted" | "review" | "reply";
  at: string;
  status?: string | null;
  note?: string | null;
  body?: string | null;
}

export interface ReportSubmissionRequest {
  crop: CropId;
  problem_id: string;
  description: string;
  farmer_confirmed: true;
  photo: File;
  ai_candidate?: string | null;
  ai_confidence?: number | null;
  locality: string | null;
  location_precision: "LOCALITY" | "UNKNOWN";
  idempotency_key: string;
}

export interface ReportSubmissionReply {
  report_id: number;
  ref: string;
  status: string;
  message: string;
}

export interface ReportDetail {
  ref: string;
  crop: string;
  problem_id: string;
  description: string;
  locality: string | null;
  created_at: string;
  status: string;
  timeline: TimelineEvent[];
  officer_reply: { at: string; status: string | null; note: string | null } | null;
  open_request: { at: string; note: string | null } | null;
  mock?: boolean;
  /** Fixture reply (D-33); the screens show the demo banner only when this is true. */
  demo?: boolean;
}

export interface ReportsClient {
  submit(request: ReportSubmissionRequest): Promise<ReportSubmissionReply>;
  list(): Promise<ReportListReply>;
  detail(ref: string): Promise<ReportDetail>;
  reply(ref: string, body: string): Promise<ReportDetail>;
}


// My Crops (#167): rows come only from the authenticated farmer's crop_profiles and crop_notes.
export interface CropNote {
  note_id: number;
  profile_id: number;
  note_text: string;
  noted_at: string;
}

export interface CropProfile {
  profile_id: number;
  crop_id: CropId;
  crop_name: string;
  nickname: string | null;
  locality: string | null;
  date_added: string;
  farm_name: string | null;
  farm_locality: string | null;
  notes: CropNote[];
}


/** Farm and field records are returned only by the authenticated FARMER routes (#61). */
export interface FarmRecord {
  farm_id: number;
  name: string;
  locality: string | null;
  notes: string | null;
  created_at: string;
  updated_at: string;
}
export interface FieldRecord {
  field_id: number;
  farm_id: number;
  name: string;
  locality: string | null;
  location_precision: "LOCALITY" | "UNKNOWN";
  notes: string | null;
  created_at: string;
  updated_at: string;
}
export interface CropCycleRecord {
  cycle_id: number;
  crop_id: string;
  profile_id: number | null;
  started_on: string | null;
  ended_on: string | null;
  status: "ACTIVE" | "COMPLETED" | string;
}
export interface FieldObservation {
  observation_id: number;
  cycle_id: number;
  observed_at: string;
  observation_type: string;
  description: string;
}
export interface FieldActivity {
  activity_id: number;
  field_id: number;
  cycle_id: number | null;
  activity_type: string;
  description: string | null;
  activity_date: string;
}
export interface FieldHarvest {
  harvest_id: number;
  cycle_id: number;
  harvested_at: string;
  quantity: number | null;
  unit: string | null;
  notes: string | null;
}
export interface FieldHistory {
  crop_cycles: CropCycleRecord[];
  observations: FieldObservation[];
  activities: FieldActivity[];
  harvests: FieldHarvest[];
}
export interface MyFieldsClient {
  farms(): Promise<FarmRecord[]>;
  farm(farmId: number): Promise<FarmRecord>;
  fields(farmId: number): Promise<FieldRecord[]>;
  createFarm(request: { name: string; locality?: string | null; notes?: string | null }): Promise<FarmRecord>;
  createField(farmId: number, request: { name: string; locality?: string | null; location_precision?: "LOCALITY" | "UNKNOWN"; notes?: string | null }): Promise<FieldRecord>;
  field(fieldId: number): Promise<FieldRecord>;
  history(fieldId: number): Promise<FieldHistory>;
}

export interface FarmListItem {
  farm_id: number;
  name: string;
  locality: string | null;
}

export interface MyCropsClient {
  list(): Promise<CropProfile[]>;
  farms(): Promise<FarmListItem[]>;
  create(request: { crop_id: CropId; nickname?: string | null; locality?: string | null; farm_id?: number | null }): Promise<CropProfile>;
  addNote(profileId: number, noteText: string): Promise<CropNote>;
}

export interface SaveScanReply {
  saved: boolean;
  mock: boolean;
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
  demo?: boolean;
}

export interface RecommendRequest {
  problem_id: string;
  tank_litres: number;
  days_to_harvest: 0 | 1 | 3 | 7 | 14;
  water_nearby: "yes" | "no" | "not_sure";
}

export type TapAnswers = Omit<RecommendRequest, "problem_id">;

/**
 * One row of `advice_pkg.allowed_treatments` (db/README.md call contract), as `POST /api/recommend`
 * returns it. Every value comes from FAREI rows; null means "not in our data", never zero.
 */
export interface TreatmentRow {
  sort_order: number;
  treatment_id: number;
  product_name: string | null;
  active_ingredient: string | null;
  active_ingredient_2: string | null;
  formulation: string | null;
  product_type: string | null;
  application_method: string | null;
  dose_value: number | null;
  dose_unit: string | null;
  partner_name: string | null;
  partner_dose_value: number | null;
  partner_dose_unit: string | null;
  instruction_text: string | null;
  interval_min_days: number | null;
  interval_max_days: number | null;
  reentry_hours: number | null;
  phi_days: number | null;
  chemical_family: string | null;
  notes: string | null;
  source_page: number | null;
  /** Provenance added by #58; absent data must never be presented as checked. */
  source?: { title: string; page: number | null } | null;
  verification?: VerificationStatus;
  verification_label?: string;
  legal_status: "BANNED" | "PHASE_OUT" | "RESTRICTED" | null;
  hide_reason: "BANNED" | "PHASE_OUT" | "HARVEST_WAIT" | null;
  restricted_flag: "Y" | "N" | null;
  amount_per_tank: number | null;
  amount_unit: string | null;
  partner_amount_per_tank: number | null;
  partner_amount_unit: string | null;
}

export interface RecommendReply {
  treatments: TreatmentRow[];
  advice: string | null;
  mock: boolean;
}

export type ProductStatus = "BANNED" | "PHASE_OUT" | "RESTRICTED" | "RECOMMENDED" | "UNKNOWN";

/** One row of `advice_pkg.check_product` (db/02_advice_pkg.sql): one per name and chemical. */
export interface ProductMatch {
  matched_name: string | null;
  match_type: "ingredient" | "trade name" | "product name" | null;
  active_ingredient: string | null;
  status: ProductStatus;
  list_name: string | null;
  /** Added by the backend (#58, D-32). Absent on a reply from an older backend. */
  source?: { title: string; page: number | null } | null;
  verification?: VerificationStatus;
  verification_label?: string;
}

export interface CheckProductReply {
  matches: ProductMatch[];
  mock: boolean;
}

export interface ApiClient {
  diagnose(photo: File, crop: CropId): Promise<DiagnoseReply>;
  symptoms(crop: CropId, text: string): Promise<SymptomsReply>;
  recommend(request: RecommendRequest): Promise<RecommendReply>;
  checkProduct(query: string): Promise<CheckProductReply>;
  saveScan(request: SaveScanRequest): Promise<SaveScanReply>;
}


// Regional satellite context (#171). These are regional estimates, never field readings.
export interface RegionalRainfallDay {
  date: string;
  value: number | null;
  status: "ESTIMATED" | "MISSING";
}
export interface RegionalRainfallMonth {
  month: number;
  label: string;
  q1_mm: number | null;
  median_mm: number | null;
  q3_mm: number | null;
  current_total_mm: number | null;
  anomaly_mm: number | null;
  anomaly_pct: number | null;
  baseline_years: number;
  baseline_start_year: number;
  baseline_end_year: number;
  baseline_method: string;
}
export interface RegionalEnvironmentContext {
  status: "AVAILABLE" | "DELAYED" | "UNAVAILABLE";
  location_label?: string;
  context_label: string;
  period?: { start: string; end: string };
  latest_observation_at?: string;
  retrieved_at?: string;
  quality: "ESTIMATED";
  source: {
    id: string;
    name: string;
    product: string;
    version: string;
    url: string;
    unit: string;
    spatial_resolution: string;
    latency_target: string;
  };
  metric?: string;
  unit?: string;
  coverage: {
    expected_days: number;
    available_days: number;
    completeness_pct: number;
    missing_days: number;
  };
  calendar: RegionalRainfallDay[];
  monthly_comparison: RegionalRainfallMonth[];
  baseline_note?: string;
}
