import { beforeEach, describe, expect, it, vi } from "vitest";
import { createRouter, isMyCropsHash, isMyFieldsHash, routeFromHash } from "./router";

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

describe("My Crops Home child route (#167)", () => {
  it("recognises the Home child path without adding a fifth tab", () => {
    expect(isMyCropsHash("#/my-crops")).toBe(true);
    expect(isMyCropsHash("#/my-crops/child")).toBe(false);
    expect(isMyCropsHash("#/my-reports")).toBe(false);
    expect(routeFromHash("#/my-crops")).toBe("home");
  });

  it("does not redirect a direct My Crops link to Home", () => {
    window.history.replaceState({}, "", "/#/my-crops");
    const onRoute = vi.fn();
    const router = createRouter(onRoute);
    expect(window.location.hash).toBe("#/my-crops");
    expect(onRoute).toHaveBeenCalledWith("home");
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

describe("My Fields Home child route (#169)", () => {
  it("recognises overview and field detail without adding a fifth tab", () => {
    expect(isMyFieldsHash("#/my-fields")).toBe(true);
    expect(isMyFieldsHash("#/my-fields/8")).toBe(true);
    expect(routeFromHash("#/my-fields/8")).toBe("home");
  });

  it("preserves a direct field-detail link", () => {
    window.history.replaceState({}, "", "/#/my-fields/8");
    const onRoute = vi.fn();
    const router = createRouter(onRoute);
    expect(window.location.hash).toBe("#/my-fields/8");
    expect(onRoute).toHaveBeenCalledWith("home");
    router.destroy();
  });
});
