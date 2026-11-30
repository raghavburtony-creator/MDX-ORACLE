import { describe, expect, it, vi } from "vitest";
import { canPromptInstall, initializePwa, promptInstall } from "./pwa";

describe("PWA installation", () => {
  it("holds the browser prompt until the farmer chooses Install", async () => {
    const prompt = vi.fn(async () => undefined);
    const event = Object.assign(new Event("beforeinstallprompt", { cancelable: true }), {
      prompt,
      userChoice: Promise.resolve({ outcome: "accepted" as const }),
    });

    initializePwa();
    window.dispatchEvent(event);
    expect(event.defaultPrevented).toBe(true);
    expect(canPromptInstall()).toBe(true);

    await promptInstall();
    expect(prompt).toHaveBeenCalledOnce();
    expect(canPromptInstall()).toBe(false);
  });
});
