import { describe, expect, it, vi } from "vitest";
import { canAnimateScreens, swapScreen } from "./view-transition";

const motionOk = () => ({ matches: false });
const reduced = () => ({ matches: true });

describe("screen transitions (#185)", () => {
  it("swaps instantly when the browser has no View Transitions API", () => {
    const update = vi.fn();
    swapScreen(update, {}, motionOk);
    expect(update).toHaveBeenCalledOnce();
    expect(canAnimateScreens({}, motionOk)).toBe(false);
  });

  it("uses a view transition when supported and motion is allowed", () => {
    const start = vi.fn((update: () => void) => update());
    const update = vi.fn();
    swapScreen(update, { startViewTransition: start }, motionOk);
    expect(start).toHaveBeenCalledOnce();
    expect(update).toHaveBeenCalledOnce();
  });

  it("never animates under prefers-reduced-motion", () => {
    const start = vi.fn();
    const update = vi.fn();
    swapScreen(update, { startViewTransition: start }, reduced);
    expect(start).not.toHaveBeenCalled();
    expect(update).toHaveBeenCalledOnce();
  });

  it("does not animate when the motion preference cannot be read", () => {
    expect(canAnimateScreens({ startViewTransition: vi.fn() }, null)).toBe(false);
  });

  it("still shows the screen if starting the transition throws", () => {
    const update = vi.fn();
    swapScreen(update, { startViewTransition: () => { throw new Error("hidden"); } }, motionOk);
    expect(update).toHaveBeenCalledOnce();
  });
});
