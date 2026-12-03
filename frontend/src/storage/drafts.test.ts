import { describe, expect, it } from "vitest";
import type { DraftStore } from "./db";
import {
  deleteDraft,
  listDrafts,
  loadDraft,
  saveDraft,
  updateDraftState,
  type ReportDraft,
} from "./drafts";

function memoryStore(): DraftStore<ReportDraft> {
  const records = new Map<string, ReportDraft>();
  return {
    async get(id) {
      const value = records.get(id);
      return value ? structuredClone(value) : undefined;
    },
    async put(draft) {
      records.set(draft.submission_id, structuredClone(draft));
    },
    async getAll() {
      return Array.from(records.values(), (draft) => structuredClone(draft));
    },
    async delete(id) {
      records.delete(id);
    },
  };
}

const draft: ReportDraft = {
  submission_id: "f47ac10b-58cc-4372-a567-0e02b2c3d479",
  crop: "tomato",
  description: "Small brown spots on lower leaves",
  locality_choice: "Moka",
  step_reached: "description",
  created_at: "2026-11-30T10:00:00.000Z",
  state: "Draft",
};

describe("local report drafts", () => {
  it("restores the same draft and step after a repository reload", async () => {
    const persistentStub = memoryStore();

    await saveDraft(draft, persistentStub);

    // A new caller after a page reload uses the same persistent storage boundary.
    const restored = await loadDraft(draft.submission_id, persistentStub);
    expect(restored).toEqual(draft);
    expect(restored?.step_reached).toBe("description");
  });

  it("lists and deletes drafts by their stable submission id", async () => {
    const store = memoryStore();
    await saveDraft(draft, store);
    expect(await listDrafts(store)).toEqual([draft]);

    await deleteDraft(draft.submission_id, store);
    expect(await listDrafts(store)).toEqual([]);
  });

  it("keeps the original creation time and state when updating a draft", async () => {
    const store = memoryStore();
    await saveDraft(draft, store);
    await saveDraft({ ...draft, description: "Updated description", created_at: "later" }, store);

    const saved = await loadDraft(draft.submission_id, store);
    expect(saved?.created_at).toBe(draft.created_at);
    expect(saved?.description).toBe("Updated description");
    expect(saved?.state).toBe("Draft");
  });

  it("keeps a confirmed problem ID when a draft is updated", async () => {
    const store = memoryStore();
    await saveDraft({ ...draft, problem_id: "tomato_early_blight" }, store);
    await saveDraft({ ...draft, description: "Updated", problem_id: "tomato_early_blight" }, store);
    expect(await loadDraft(draft.submission_id, store)).toMatchObject({
      problem_id: "tomato_early_blight",
      description: "Updated",
    });
  });

  it("updates a known state without inventing a missing draft", async () => {
    const store = memoryStore();
    await saveDraft(draft, store);
    expect(await updateDraftState(draft.submission_id, "Ready", store)).toMatchObject({
      submission_id: draft.submission_id,
      state: "Ready",
    });
    expect(await updateDraftState("missing", "Sending", store)).toBeUndefined();
  });

  it("never persists photo bytes or unexpected properties", async () => {
    const store = memoryStore();
    const withAccidentalPhoto = {
      ...draft,
      photo: new File(["private photo bytes"], "leaf.jpg", { type: "image/jpeg" }),
      photo_bytes: new Uint8Array([1, 2, 3]),
    };

    await saveDraft(withAccidentalPhoto, store);
    const saved = await loadDraft(draft.submission_id, store);

    expect(saved).toEqual(draft);
    expect(saved).not.toHaveProperty("photo");
    expect(saved).not.toHaveProperty("photo_bytes");
  });
});
