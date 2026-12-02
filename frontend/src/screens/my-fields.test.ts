import { describe, expect, it, vi } from "vitest";
import { renderMyFieldsScreen } from "./my-fields";
import type { FarmRecord, FieldRecord } from "../types";

const farm: FarmRecord = {
  farm_id: 4, name: "North Farm", locality: "Moka", notes: null,
  created_at: "2026-12-01T08:00:00Z", updated_at: "2026-12-01T08:00:00Z",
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
