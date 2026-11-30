import { afterEach, describe, expect, it } from "vitest";
import { en } from "./en";
import { fr } from "./fr";
import { isFrenchReviewed, language, setLanguage, t } from "./index";

afterEach(() => {
  setLanguage("en");
  window.localStorage.clear();
});

describe("farmer app wording", () => {
  it("has the same keys in English and French", () => {
    expect(Object.keys(fr).sort()).toEqual(Object.keys(en).sort());
  });

  it("changes labels and persists the chosen language", () => {
    setLanguage("fr");
    expect(language()).toBe("fr");
    expect(t("nav.home")).toBe("Accueil");
    expect(window.localStorage.getItem("crop-helper-language")).toBe("fr");
    expect(document.documentElement.lang).toBe("fr");
  });

  it("keeps unreviewed agricultural guidance in English", () => {
    setLanguage("fr");
    expect(isFrenchReviewed("advice.only")).toBe(false);
    expect(isFrenchReviewed("nav.home")).toBe(false);
    expect(t("advice.only")).toBe(en["advice.only"]);
    expect(t("taps.waterQuestion")).toBe(en["taps.waterQuestion"]);
  });

  it("falls back to English for any French key marked for review", () => {
    setLanguage("fr");
    expect(t("typing.example")).toBe(en["typing.example"]);
    expect(t("confirm.lowTitle")).toBe(en["confirm.lowTitle"]);
  });

  it("interpolates parameters in translated labels", () => {
    setLanguage("fr");
    expect(t("confirm.photoMatch", { score: 82 })).toBe("Correspondance photo : 82 %");
  });
});
