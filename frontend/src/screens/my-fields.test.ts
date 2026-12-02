import { describe, expect, it, vi } from "vitest";
import { renderMyFieldsScreen } from "./my-fields";
import type { FarmRecord, FieldRecord } from "../types";

const farm: FarmRecord = {
  farm_id: 4, name: "North Farm", locality: "Moka", notes: null,
  created_at: "2026-12-01T08:00:00Z", updated_at: "2026-12-01T08:00:00Z",
};
const field: FieldRecord = {
  field_id: 8, farm_id: 4, name: "Upper field", locality: "Moka",
  location_precision: "LOCALITY", notes: null,
  created_at: "2026-12-02T08:00:00Z", updated_at: "2026-12-02T08:00:00Z",
};
const secondFarm: FarmRecord = {
  farm_id: 9, name: "South Farm", locality: null, notes: null,
  created_at: "2026-12-01T08:00:00Z", updated_at: "2026-12-01T08:00:00Z",
};
const anotherField: FieldRecord = {
  field_id: 11, farm_id: 4, name: "South bed", locality: null,
  location_precision: "UNKNOWN", notes: null,
  created_at: "2026-12-02T08:00:00Z", updated_at: "2026-12-02T08:00:00Z",
};
const secondField: FieldRecord = {
  field_id: 10, farm_id: 9, name: "Lower field", locality: null,
  location_precision: "UNKNOWN", notes: null,
  created_at: "2026-12-02T08:00:00Z", updated_at: "2026-12-02T08:00:00Z",
};

describe("My Fields overview (#169)", () => {
  it("shows only returned farms and their associated fields", async () => {
    const screen = renderMyFieldsScreen({
      loadFarms: async () => [farm, secondFarm],
      loadFields: async (farmId) => farmId === 4 ? [field, anotherField] : farmId === 9 ? [secondField] : [],
      createFarm: vi.fn(), createField: vi.fn(),
      onOpenField: vi.fn(), onBack: vi.fn(),
    });
    await vi.waitFor(() => expect(screen.textContent).toContain("Upper field"));
    expect(screen.textContent).toContain("North Farm");
    expect(screen.textContent).toContain("Moka");
    expect(screen.textContent).toContain("South Farm");
    expect(screen.textContent).toContain("Lower field");
    expect(screen.textContent).toContain("South bed");
    expect(screen.querySelectorAll(".my-fields-farm")).toHaveLength(2);
    expect(screen.querySelectorAll<HTMLElement>(".my-fields-farm")[1]?.textContent).not.toContain("Moka");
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

  it("adds a field under its selected farmer-owned farm", async () => {
    const createField = vi.fn(async () => field);
    const screen = renderMyFieldsScreen({
      loadFarms: async () => [farm],
      loadFields: async () => [],
      createFarm: vi.fn(), createField, onOpenField: vi.fn(), onBack: vi.fn(),
    });
    await vi.waitFor(() => expect(screen.querySelector(".my-fields-add-field")).not.toBeNull());
    const name = screen.querySelector<HTMLInputElement>("#field-name-4");
    const locality = screen.querySelector<HTMLInputElement>("#field-locality-4");
    if (name) name.value = "Upper field";
    if (locality) locality.value = "Moka";
    screen.querySelector<HTMLFormElement>(".my-fields-add-field form")?.dispatchEvent(
      new Event("submit", { bubbles: true, cancelable: true }),
    );
    await vi.waitFor(() => expect(createField).toHaveBeenCalledWith(4, {
      name: "Upper field", locality: "Moka", location_precision: "LOCALITY",
    }));
  });

  it("opens a selected field detail route", async () => {
    const onOpenField = vi.fn();
    const screen = renderMyFieldsScreen({
      loadFarms: async () => [farm],
      loadFields: async () => [field],
      createFarm: vi.fn(), createField: vi.fn(), onOpenField, onBack: vi.fn(),
    });
    await vi.waitFor(() => expect(screen.querySelector(".my-fields-field button")).not.toBeNull());
    screen.querySelector<HTMLButtonElement>(".my-fields-field button")?.click();
    expect(onOpenField).toHaveBeenCalledWith(8);
  });

});
