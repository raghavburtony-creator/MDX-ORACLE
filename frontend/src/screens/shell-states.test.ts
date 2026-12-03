import { afterEach, describe, expect, it, vi } from "vitest";
import { setLanguage } from "../i18n";
import { renderContactScreen, renderErrorScreen, renderLoadingScreen } from "./shell-states";

afterEach(() => setLanguage("en"));

describe("global loading, error and contact screens (#185)", () => {
  it("announces loading politely with a decorative spinner", () => {
    const screen = renderLoadingScreen("loading.treatments");
    expect(screen.getAttribute("aria-live")).toBe("polite");
    expect(screen.textContent).toContain("Loading");
    expect(screen.textContent).toContain("Checking suitable treatments…");
    expect(screen.querySelector(".spinner")?.getAttribute("aria-hidden")).toBe("true");
  });

  it("shows the error text as text, never as HTML, and retries", () => {
    const retry = vi.fn();
    const screen = renderErrorScreen("<img src=x onerror=alert(1)>", retry);
    expect(screen.querySelector("img")).toBeNull();
    expect(screen.querySelector("[role=alert]")?.textContent).toContain("<img src=x onerror=alert(1)>");
    expect(screen.textContent).toContain("Something went wrong");
    screen.querySelector<HTMLButtonElement>("button")?.click();
    expect(retry).toHaveBeenCalledOnce();
  });

  it("does not translate the server's error text in Kreol (D-43)", () => {
    setLanguage("mfe");
    const screen = renderErrorScreen("Server said no", vi.fn());
    expect(screen.textContent).toContain("Server said no");
  });

  it("tells the farmer to contact FAREI and offers Start again", () => {
    const again = vi.fn();
    const screen = renderContactScreen(again);
    expect(screen.textContent).toContain("Contact FAREI");
    expect(screen.textContent).toContain("Do not choose a pesticide from this result. Ask FAREI to identify the problem.");
    screen.querySelector<HTMLButtonElement>("button")?.click();
    expect(again).toHaveBeenCalledOnce();
  });
});
