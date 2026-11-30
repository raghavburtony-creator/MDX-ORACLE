import { describe, expect, it } from "vitest";
import { isDemoReply } from "./demo";

describe("demo reply marker", () => {
  it("is true for a photo or typed-symptom reply the backend marked demo", () => {
    expect(isDemoReply({ demo: true })).toBe(true);
  });

  it("is false when the marker is missing or false", () => {
    expect(isDemoReply({})).toBe(false);
    expect(isDemoReply({ demo: false })).toBe(false);
  });
});
