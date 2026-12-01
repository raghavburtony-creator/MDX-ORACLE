import { beforeEach, describe, expect, it, vi } from "vitest";
import { itemOf } from "../test-reports";
import { anyUpdate, hasUpdate, markSeen } from "./seen-reports";

beforeEach(() => window.localStorage.clear());

describe("update badge rule", () => {
  const updated = itemOf({ last_update: "2026-11-30T10:00:00+00:00" });

  it("a report updated after it was last opened shows the dot, and opening clears it", () => {
    markSeen(updated.ref, "2026-11-30T09:00:00+00:00");
    expect(anyUpdate([updated])).toBe(true);
    markSeen(updated.ref, "2026-11-30T10:00:00+00:00"); // the update the farmer has now seen
    expect(anyUpdate([updated])).toBe(false);
  });

  it("a report just sent and never opened has no dot; one updated since sending has", () => {
    expect(hasUpdate(itemOf())).toBe(false);
    expect(hasUpdate(updated)).toBe(true);
  });

  it("compares only server times, so the phone clock cannot change the dot", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2020-01-01T00:00:00Z")); // a phone clock far behind
    markSeen(updated.ref, updated.last_update);
    expect(hasUpdate(updated)).toBe(false);
    vi.setSystemTime(new Date("2030-01-01T00:00:00Z")); // and far ahead
    expect(hasUpdate(itemOf({ last_update: "2026-12-01T10:00:00+00:00" }))).toBe(true);
    vi.useRealTimers();
  });

  it("an unreadable date or broken storage never shows a dot", () => {
    expect(hasUpdate(itemOf({ last_update: "not a date" }))).toBe(false);
    window.localStorage.setItem("crop-helper-reports-seen", "{broken");
    expect(anyUpdate([itemOf()])).toBe(false);
  });
});
