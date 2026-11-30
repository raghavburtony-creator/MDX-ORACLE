import { describe, expect, it } from "vitest";
import { createRequestGuard } from "./request-guard";

describe("request guard", () => {
  it("keeps the newest ticket current", () => {
    const guard = createRequestGuard();
    const ticket = guard.begin();
    expect(guard.isCurrent(ticket)).toBe(true);
  });

  it("makes an older ticket stale when a new request starts", () => {
    const guard = createRequestGuard();
    const first = guard.begin();
    const second = guard.begin();
    expect(guard.isCurrent(first)).toBe(false);
    expect(guard.isCurrent(second)).toBe(true);
  });

  it("makes every ticket stale after a route change", () => {
    const guard = createRequestGuard();
    const ticket = guard.begin();
    guard.invalidate();
    expect(guard.isCurrent(ticket)).toBe(false);
  });
});
