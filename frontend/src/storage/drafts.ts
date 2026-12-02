import type { CropId } from "../types";
import { openDraftStore, type DraftStore } from "./db";

export type DraftState = "Draft" | "Ready" | "Sending" | "Needs attention";

/**
 * Only text and choices belong in a local draft. Deliberately no File, Blob,
 * image URL, photo bytes, farmer key or authentication token is part of this type.
 */
export interface ReportDraft {
  submission_id: string;
  crop: CropId;
  /** Confirmed problem used by the existing report endpoint. Older Part 1 drafts lack it. */
  problem_id?: string | null;
  description: string;
  locality_choice: string | null;
  step_reached: string;
  created_at: string;
  state: DraftState;
}

export type DraftInput = Omit<ReportDraft, "state"> & { state?: DraftState };

type DraftRepository = DraftStore<ReportDraft>;

async function repository(store?: DraftRepository): Promise<DraftRepository> {
  return store ?? openDraftStore<ReportDraft>();
}

/** Generate a UUID once when a draft is first created; retain it on later saves. */
export function createSubmissionId(): string {
  const cryptoApi = globalThis.crypto;
  if (typeof cryptoApi.randomUUID === "function") return cryptoApi.randomUUID();

  const bytes = cryptoApi.getRandomValues(new Uint8Array(16));
  bytes[6] = ((bytes[6] ?? 0) & 0x0f) | 0x40;
  bytes[8] = ((bytes[8] ?? 0) & 0x3f) | 0x80;
  const hex = Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("");
  return [
    hex.slice(0, 8),
    hex.slice(8, 12),
    hex.slice(12, 16),
    hex.slice(16, 20),
    hex.slice(20),
  ].join("-");
}

/**
 * Persist only the allow-listed text/choice fields. This explicit projection
 * also drops accidental extra properties (including any photo/File field).
 */
export async function saveDraft(
  input: DraftInput,
  store?: DraftRepository,
): Promise<ReportDraft> {
  const storage = await repository(store);
  const existing = await storage.get(input.submission_id);
  const draft: ReportDraft = {
    submission_id: input.submission_id,
    crop: input.crop,
    description: input.description,
    locality_choice: input.locality_choice,
    step_reached: input.step_reached,
    created_at: existing?.created_at ?? input.created_at,
    state: input.state ?? existing?.state ?? "Draft",
  };
  if (input.problem_id !== undefined || existing?.problem_id !== undefined) {
    draft.problem_id = input.problem_id ?? existing?.problem_id ?? null;
  }

  await storage.put(draft);
  return draft;
}

export async function loadDraft(
  submissionId: string,
  store?: DraftRepository,
): Promise<ReportDraft | undefined> {
  return (await repository(store)).get(submissionId);
}

export async function listDrafts(store?: DraftRepository): Promise<ReportDraft[]> {
  return (await repository(store)).getAll();
}

export async function deleteDraft(
  submissionId: string,
  store?: DraftRepository,
): Promise<void> {
  await (await repository(store)).delete(submissionId);
}

export async function updateDraftState(
  submissionId: string,
  state: DraftState,
  store?: DraftRepository,
): Promise<ReportDraft | undefined> {
  const storage = await repository(store);
  const existing = await storage.get(submissionId);
  if (!existing) return undefined;

  const updated: ReportDraft = { ...existing, state };
  await storage.put(updated);
  return updated;
}
