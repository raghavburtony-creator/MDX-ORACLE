import { describe, expect, it } from "vitest";
import { officerUrlFrom } from "./config";

describe("officer dashboard configuration", () => {
  it("shows only an explicitly configured HTTP or HTTPS address", () => {
    expect(officerUrlFrom("https://example.test/apex")).toBe("https://example.test/apex");
    expect(officerUrlFrom("javascript:alert(1)")).toBeNull();
    expect(officerUrlFrom("not a URL")).toBeNull();
    expect(officerUrlFrom(undefined)).toBeNull();
  });
});
