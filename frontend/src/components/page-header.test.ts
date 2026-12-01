import { beforeEach, describe, expect, it } from "vitest";
import { language, setLanguage } from "../i18n";
import { renderPageHeader } from "./page-header";

beforeEach(() => {
  window.localStorage.clear();
  setLanguage("en");
});

describe("language selector (D-43)", () => {
  it("offers English and Kreol Morisien, not the incomplete French", () => {
    const header = renderPageHeader();
    const options = Array.from(header.querySelectorAll<HTMLOptionElement>("[data-language] option"));
    expect(options.map((option) => option.value)).toEqual(["en", "mfe"]);
    expect(options[1]?.textContent).toBe("Kreol Morisien");
  });

  it("switches to Kreol and saves the choice", () => {
    const header = renderPageHeader();
    const select = header.querySelector<HTMLSelectElement>("[data-language]")!;
    let changed = 0;
    window.addEventListener("language-change", () => changed++, { once: true });
    select.value = "mfe";
    select.dispatchEvent(new Event("change"));
    expect(language()).toBe("mfe");
    expect(changed).toBe(1);
    expect(window.localStorage.getItem("crop-helper-language")).toBe("mfe");
  });

  it("shows the current language as selected", () => {
    setLanguage("mfe");
    const select = renderPageHeader().querySelector<HTMLSelectElement>("[data-language]")!;
    expect(select.value).toBe("mfe");
  });
});
