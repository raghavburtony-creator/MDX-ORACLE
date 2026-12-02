import { describe, expect, it, vi } from "vitest";
import { renderMyCropsScreen } from "./my-crops";
import type { CropProfile } from "../types";

const profile: CropProfile = {
  profile_id: 14, crop_id: "tomato", crop_name: "Tomato", nickname: "Back garden",
  locality: "Moka", date_added: "2026-12-02T09:15:00Z",
  farm_name: "North Farm", farm_locality: "Moka", notes: [],
};

function options(overrides: Partial<Parameters<typeof renderMyCropsScreen>[0]> = {}) {
  return {
    load: vi.fn(async () => [] as CropProfile[]),
    loadFarms: vi.fn(async () => []),
    create: vi.fn(async () => profile),
    addNote: vi.fn(async () => ({
      note_id: 91, profile_id: profile.profile_id, note_text: "First flowers",
      noted_at: "2026-12-02T10:30:00Z",
    })),
    onBack: vi.fn(),
    onStartReport: vi.fn(),
    ...overrides,
  };
}

describe("My Crops screen (#167)", () => {
  it("shows an honest empty state when the farmer has no crop profiles", async () => {
    const controls = options();
    const screen = renderMyCropsScreen(controls);
    await vi.waitFor(() => expect(screen.textContent).toContain("No crops saved yet"));
    expect(screen.textContent).toContain("Add a crop to keep notes about it here.");
    expect(screen.querySelector(".my-crops-card")).toBeNull();
  });

  it("shows the saved crop, locality, farm, creation date and dated notes", async () => {
    const controls = options({ load: vi.fn(async () => [{ ...profile, notes: [{
      note_id: 2, profile_id: profile.profile_id, note_text: "First flowers",
      noted_at: "2026-12-02T10:30:00Z",
    }] }]) });
    const screen = renderMyCropsScreen(controls);
    await vi.waitFor(() => expect(screen.textContent).toContain("First flowers"));
    expect(screen.textContent).toContain("Back garden");
    expect(screen.textContent).toContain("North Farm");
    expect(screen.textContent).toContain("Moka");
    expect(screen.textContent).toContain("Dec 2, 2026");
  });

  it("starts the existing report flow with the selected crop", async () => {
    const controls = options({ load: vi.fn(async () => [profile]) });
    const screen = renderMyCropsScreen(controls);
    await vi.waitFor(() => expect(screen.querySelector(".my-crops-card")).not.toBeNull());
    screen.querySelector<HTMLButtonElement>(".my-crops-card .button--primary")?.click();
    expect(controls.onStartReport).toHaveBeenCalledWith("tomato");
  });

  it("creates a profile with the selected crop and optional farm", async () => {
    const controls = options({ loadFarms: vi.fn(async () => [{ farm_id: 8, name: "North Farm", locality: "Moka" }]) });
    const screen = renderMyCropsScreen(controls);
    await vi.waitFor(() => expect(screen.querySelector("#my-crops-farm option[value='8']")).not.toBeNull());
    const form = screen.querySelector<HTMLFormElement>(".my-crops-create form");
    const farm = screen.querySelector<HTMLSelectElement>("#my-crops-farm");
    const crop = screen.querySelector<HTMLSelectElement>("#my-crops-crop");
    const nickname = screen.querySelector<HTMLInputElement>("#my-crops-nickname");
    if (farm) farm.value = "8";
    if (crop) crop.value = "tomato";
    if (nickname) nickname.value = "Tomato bed";
    form?.dispatchEvent(new Event("submit", { bubbles: true, cancelable: true }));
    await vi.waitFor(() => expect(controls.create).toHaveBeenCalledWith({
      crop_id: "tomato", nickname: "Tomato bed", locality: null, farm_id: 8,
    }));
  });

  it("adds a note and immediately shows the saved timestamp from the API", async () => {
    const load = vi.fn(async () => [profile]);
    const controls = options({ load });
    const screen = renderMyCropsScreen(controls);
    await vi.waitFor(() => expect(screen.querySelector("#crop-note-14")).not.toBeNull());
    const note = screen.querySelector<HTMLTextAreaElement>("#crop-note-14");
    if (note) note.value = "  First flowers  ";
    screen.querySelector<HTMLFormElement>(".my-crops-note-form")?.dispatchEvent(
      new Event("submit", { bubbles: true, cancelable: true }),
    );
    await vi.waitFor(() => expect(screen.textContent).toContain("First flowers"));
    expect(controls.addNote).toHaveBeenCalledWith(14, "First flowers");
    expect(screen.textContent).toContain("Dec 2, 2026");
    expect(load).toHaveBeenCalledOnce();
  });

  it("returns to Home", () => {
    const controls = options();
    const screen = renderMyCropsScreen(controls);
    screen.querySelector<HTMLButtonElement>(".back-button")?.click();
    expect(controls.onBack).toHaveBeenCalledOnce();
  });
});
