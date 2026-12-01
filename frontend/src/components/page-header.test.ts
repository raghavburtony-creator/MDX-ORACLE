import { beforeEach, describe, expect, it } from "vitest";
import { setLanguage } from "../i18n";
import { renderPageHeader } from "./page-header";

beforeEach(() => {
  window.localStorage.clear();
  setLanguage("en");
});

describe("demo language selector", () => {
  it("offers English only and resets a previously saved French choice", () => {
    window.localStorage.setItem("crop-helper-language", "fr");
    setLanguage("fr");

    const header = renderPageHeader();
    const select = header.querySelector<HTMLSelectElement>("[data-language]");

    expect(select?.value).toBe("en");
    expect(Array.from(select?.options ?? []).map((option) => option.value)).toEqual(["en"]);
    expect(window.localStorage.getItem("crop-helper-language")).toBe("en");
    expect(document.documentElement.lang).toBe("en");
  });
});
