import { beforeEach, describe, expect, it } from "vitest";
import { language, setLanguage } from "../i18n";
import { renderPageHeader } from "./page-header";

beforeEach(() => {
  window.localStorage.clear();
  setLanguage("en");
});

describe("demo language selector", () => {
  it("hides the entire language control without changing language during rendering", () => {
    setLanguage("fr");
    const header = renderPageHeader();
    expect(header.querySelector("[data-language]")).toBeNull();
    expect(header.querySelector(".language-control")).toBeNull();
    expect(language()).toBe("fr");
    expect(window.localStorage.getItem("crop-helper-language")).toBe("fr");
  });
});
