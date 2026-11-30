import { describe, expect, it, vi } from "vitest";
import { renderOfflineScreen } from "./offline";

describe("offline screen", () => {
  it("explains why advice needs a signal and retries on request", () => {
    const retry = vi.fn();
    const screen = renderOfflineScreen(retry);
    expect(screen.textContent).toContain("No signal");
    expect(screen.textContent).toContain("Advice needs the internet so it is always up to date.");
    screen.querySelector<HTMLButtonElement>("button")?.click();
    expect(retry).toHaveBeenCalledOnce();
  });
});
