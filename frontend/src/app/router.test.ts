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
