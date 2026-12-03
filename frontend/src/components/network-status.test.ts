import { afterEach, describe, expect, it } from "vitest";
import { setLanguage } from "../i18n";
import { renderNetworkStatus } from "./network-status";

afterEach(() => setLanguage("en"));

describe("network status line (#185)", () => {
  it("says online in words, with a decorative icon", () => {
    const line = renderNetworkStatus(true);
    expect(line.textContent).toBe("You are online");
    expect(line.classList.contains("network-status--online")).toBe(true);
    expect(line.getAttribute("role")).toBe("status");
    expect(line.querySelector(".network-status__icon")?.getAttribute("aria-hidden")).toBe("true");
  });

  it("says offline in words and uses the offline style", () => {
    const line = renderNetworkStatus(false);
    expect(line.textContent).toBe("You are offline");
    expect(line.classList.contains("network-status--offline")).toBe(true);
  });

  it("uses the selected language", () => {
    setLanguage("mfe");
    expect(renderNetworkStatus(false).textContent).toBe("To pa konekte");
  });
});
