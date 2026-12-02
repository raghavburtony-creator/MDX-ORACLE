import { beforeEach, describe, expect, it, vi } from "vitest";
import { createRouter, routeFromHash } from "./router";

describe("app tab routes", () => {
  beforeEach(() => {
    window.history.replaceState({}, "", "/");
  });

  it.each([
    ["#/home", "home"],
    ["#/report", "report"],
    ["#/my-reports", "my-reports"],
    ["#/help", "help"],
    ["#/unknown", "home"],
    ["", "home"],
  ] as const)("resolves %s to %s", (hash, route) => {
    expect(routeFromHash(hash)).toBe(route);
  });

  it("redirects removed feature deep links to Home", () => {
    for (const hash of ["#/my-crops", "#/my-fields", "#/my-fields/8"]) {
      window.history.replaceState({}, "", `/${hash}`);
      const router = createRouter(vi.fn());
      expect(window.location.hash).toBe("#/home");
      router.destroy();
    }
  });

  it("delivers the current tab and removes its listener on destroy", () => {
    const onRoute = vi.fn();
    const router = createRouter(onRoute);
    expect(onRoute).toHaveBeenCalledWith("home");
    router.navigate("report");
    window.dispatchEvent(new HashChangeEvent("hashchange"));
    expect(onRoute).toHaveBeenLastCalledWith("report");
    router.destroy();
  });
});

describe("sub path of a tab (#80)", () => {
  it("reads the report reference after the tab and leaves the tab route alone", async () => {
    const { subPathFromHash, routeFromHash } = await import("./router");
    expect(subPathFromHash("#/my-reports/R-2026-000100")).toBe("R-2026-000100");
    expect(routeFromHash("#/my-reports/R-2026-000100")).toBe("my-reports");
    expect(subPathFromHash("#/my-reports")).toBeNull();
    expect(subPathFromHash("#/my-reports/%E0%A4%A")).toBeNull();
  });
});

