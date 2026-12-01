import { describe, expect, it, vi } from "vitest";
import { getFarmerKey, isFarmerKey, randomFarmerKey, type FarmerKeyStore } from "./farmer-key";

function memoryStore(): FarmerKeyStore {
  let saved: string | null = null;
  return {
    async getOrCreate(candidate) {
      return (saved ??= candidate);
    },
  };
}

describe("farmer key", () => {
  it("is 32 lower-case hex characters, as the backend requires", () => {
    expect(randomFarmerKey()).toMatch(/^[0-9a-f]{32}$/);
    expect(randomFarmerKey()).not.toBe(randomFarmerKey());
  });

  it("keeps leading zeros", () => {
    vi.spyOn(crypto, "getRandomValues").mockImplementationOnce((array) => array);
    expect(randomFarmerKey()).toBe("0".repeat(32));
    vi.restoreAllMocks();
  });

  it("is made once and then reused", async () => {
    const store = memoryStore();
    const first = await getFarmerKey(store);
    expect(isFarmerKey(first)).toBe(true);
    expect(await getFarmerKey(store)).toBe(first);
  });

  it("rejects other spellings", () => {
    for (const value of [undefined, 1, "", "A".repeat(32), "a".repeat(31), "g".repeat(32)]) {
      expect(isFarmerKey(value)).toBe(false);
    }
  });

  it("fails rather than hand out a key that could not be stored", async () => {
    const store: FarmerKeyStore = { getOrCreate: () => Promise.reject(new Error("blocked")) };
    await expect(getFarmerKey(store)).rejects.toThrow("blocked");
  });
});
