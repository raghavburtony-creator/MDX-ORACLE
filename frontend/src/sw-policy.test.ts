import { describe, expect, it } from "vitest";
import { isApiPath } from "./sw-policy";

describe("service worker cache boundary", () => {
  it("recognises every API route so advice is never handled by the cache", () => {
    expect(isApiPath("/api")).toBe(true);
    expect(isApiPath("/api/recommend")).toBe(true);
    expect(isApiPath("/api/check-product")).toBe(true);
    expect(isApiPath("/assets/app.js")).toBe(false);
  });
});
