import { afterEach, describe, expect, it, vi } from "vitest";
import { renderPageHeader } from "../components/page-header";
import { setLanguage } from "../i18n";
import { captureTyped, focusLanguageSelect, restoreTyped } from "./rerender";

afterEach(() => {
  setLanguage("en");
  document.body.replaceChildren();
});

describe("language re-render helpers", () => {
  it("keeps typed text across a re-render", () => {
    const first = document.createElement("div");
    first.innerHTML = '<textarea></textarea><input type="text" />';
    first.querySelector("textarea")!.value = "yellow spots";
    first.querySelectorAll("input")[0]!.value = "copper";
    const saved = captureTyped(first);
    const second = document.createElement("div");
    second.innerHTML = '<textarea></textarea><input type="text" />';
    restoreTyped(second, saved);
    expect(second.querySelector("textarea")!.value).toBe("yellow spots");
    expect(second.querySelector("input")!.value).toBe("copper");
  });

  it("does not look for or focus a language selector in the English-only demo", () => {
    const mount = document.createElement("div");
    document.body.append(mount);
    mount.replaceChildren(renderPageHeader());
    const scroll = vi.spyOn(window, "scrollTo").mockImplementation(() => undefined);
    setLanguage("fr");
    mount.replaceChildren(renderPageHeader());
    expect(mount.querySelector("[data-language]")).toBeNull();
    focusLanguageSelect(mount);
    expect(document.activeElement).toBe(document.body);
    expect(scroll).not.toHaveBeenCalled();
    scroll.mockRestore();
  });
});
