import { describe, expect, it, vi } from "vitest";
import { renderMyFieldsScreen } from "./my-fields";
import { renderFieldDetailScreen } from "./field-detail";
import type { FarmRecord, FieldHistory, FieldRecord } from "../types";

const farm: FarmRecord = {
  farm_id: 4, name: "North Farm", locality: "Moka", notes: null,
  created_at: "2026-12-01T08:00:00Z", updated_at: "2026-12-01T08:00:00Z",
};
const field: FieldRecord = {
  field_id: 8, farm_id: 4, name: "Upper field", locality: "Moka",
  location_precision: "LOCALITY", notes: null,
  created_at: "2026-12-02T08:00:00Z", updated_at: "2026-12-02T08:00:00Z",
};
const history: FieldHistory = {
  crop_cycles: [{ cycle_id: 2, crop_id: "tomato", profile_id: null,
    started_on: "2026-11-01", ended_on: null, status: "ACTIVE" }],
  observations: [{ observation_id: 3, cycle_id: 2, observed_at: "2026-12-02T10:00:00Z",
    observation_type: "General observation", description: "First flowers are visible." }],
  activities: [{ activity_id: 5, field_id: 8, cycle_id: 2, activity_type: "Weeding",
    description: "Cleared weeds", activity_date: "2026-12-01T09:00:00Z" }],
  harvests: [{ harvest_id: 7, cycle_id: 2, harvested_at: "2026-12-03T08:00:00Z",
    quantity: 4, unit: "kg", notes: null }],
};

describe("My Fields overview (#169)", () => {
  it("shows only returned farms and their associated fields", async () => {
    const screen = renderMyFieldsScreen({
      loadFarms: async () => [farm],
      loadFields: async (farmId) => farmId === 4 ? [field] : [],
      createFarm: vi.fn(), createField: vi.fn(),
      onOpenField: vi.fn(), onBack: vi.fn(),
    });
    await vi.waitFor(() => expect(screen.textContent).toContain("Upper field"));
    expect(screen.textContent).toContain("North Farm");
    expect(screen.textContent).toContain("Moka");
    expect(screen.querySelectorAll(".my-fields-farm")).toHaveLength(1);
  });

  it("shows an honest empty state and a retry after a load failure", async () => {
    const empty = renderMyFieldsScreen({
      loadFarms: async () => [], loadFields: async () => [],
      createFarm: vi.fn(), createField: vi.fn(), onOpenField: vi.fn(), onBack: vi.fn(),
    });
    await vi.waitFor(() => expect(empty.textContent).toContain("No farms are registered yet"));
    const failed = renderMyFieldsScreen({
      loadFarms: async () => { throw new Error("Unavailable"); }, loadFields: async () => [],
      createFarm: vi.fn(), createField: vi.fn(), onOpenField: vi.fn(), onBack: vi.fn(),
    });
    await vi.waitFor(() => expect(failed.textContent).toContain("Unavailable"));
    expect(failed.textContent).toContain("Try loading again");
  });

  it("registers a farm using the existing API callback", async () => {
    const createFarm = vi.fn(async () => farm);
    const screen = renderMyFieldsScreen({
      loadFarms: async () => [], loadFields: async () => [],
      createFarm, createField: vi.fn(), onOpenField: vi.fn(), onBack: vi.fn(),
    });
    const name = screen.querySelector<HTMLInputElement>("#my-fields-farm-name");
    if (name) name.value = "North Farm";
    screen.querySelector<HTMLFormElement>(".my-fields-create form")?.dispatchEvent(
      new Event("submit", { bubbles: true, cancelable: true }),
    );
    await vi.waitFor(() => expect(createFarm).toHaveBeenCalledWith({ name: "North Farm", locality: null }));
  });
});

describe("Field detail and history (#169)", () => {
  it("shows cycles and neutral records in newest-first chronological order", async () => {
    const screen = renderFieldDetailScreen(8, {
      loadField: async () => field,
      loadHistory: async () => history,
      loadFarm: async () => farm,
      onBack: vi.fn(),
    });
    await vi.waitFor(() => expect(screen.textContent).toContain("First flowers are visible."));
    expect(screen.textContent).toContain("North Farm");
    expect(screen.textContent).toContain("Tomato");
    const entries = [...screen.querySelectorAll<HTMLElement>(".my-fields-timeline [data-history-id]")];
    expect(entries.map((entry) => entry.textContent)).toEqual([
      expect.stringContaining("Harvest"),
      expect.stringContaining("General observation"),
      expect.stringContaining("Weeding"),
    ]);
    expect(screen.textContent).not.toMatch(/treatment record|pesticide application/i);
  });

  it("shows an explicit empty history state", async () => {
    const screen = renderFieldDetailScreen(8, {
      loadField: async () => field,
      loadHistory: async () => ({ crop_cycles: [], observations: [], activities: [], harvests: [] }),
      loadFarm: async () => farm,
      onBack: vi.fn(),
    });
    await vi.waitFor(() => expect(screen.textContent).toContain("No field history has been recorded yet."));
  });
});
