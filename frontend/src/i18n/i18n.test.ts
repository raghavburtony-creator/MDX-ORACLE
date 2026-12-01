import { afterEach, describe, expect, it } from "vitest";
import { en, type MessageKey } from "./en";
import { fr } from "./fr";
import { mfe } from "./mfe";
import { isFrenchReviewed, language, setLanguage, startupLanguage, t, tSafe } from "./index";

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

  const SAFETY_KEYS = (Object.keys(en) as MessageKey[]).filter(
    (key) =>
      /^result\.(hidden|safety|emergency|demoData|restricted|water|noSafeOption|harvestFirst|sourceLine|amountForTank|chemicalFamily)/.test(key) ||
      ["taps.waterQuestion", "taps.waterHelp", "confirm.lowTitle", "confirm.lowBody"].includes(key),
  );

  it.each(SAFETY_KEYS)("keeps safety and dose wording %s in English until reviewed", (key) => {
    expect(fr[key]).toBeNull();
    setLanguage("fr");
    expect(t(key, { litres: "{litres}", family: "{family}", days: "{days}", unit: "{unit}", first: "{first}", second: "{second}" })).toBe(en[key]);
  });
});

describe("Kreol Morisien (D-43)", () => {
  it("has the same keys as English", () => {
    expect(Object.keys(mfe).sort()).toEqual(Object.keys(en).sort());
  });

  it("switches labels, sets lang=mfe and persists", () => {
    setLanguage("mfe");
    expect(t("nav.home")).toBe("Lakaz");
    expect(document.documentElement.lang).toBe("mfe");
    expect(window.localStorage.getItem("crop-helper-language")).toBe("mfe");
  });

  it("keeps placeholders in every Kreol string", () => {
    for (const key of Object.keys(en) as MessageKey[]) {
      const placeholders = (text: string) => (text.match(/\{\w+\}/g) ?? []).sort();
      const kreol = mfe[key];
      if (kreol !== null) expect(placeholders(kreol), key).toEqual(placeholders(en[key]));
    }
  });

  it("always shows the English original beneath Kreol safety text", () => {
    setLanguage("mfe");
    const html = tSafe("result.safetyRaincoat");
    expect(html).toContain(mfe["result.safetyRaincoat"]);
    expect(html).toContain(`<span class="safety-original" lang="en">${en["result.safetyRaincoat"]}</span>`);
  });

  it("shows only English in English, escaped", () => {
    expect(tSafe("result.mixIn", { product: "<b>X</b>" })).toBe("Mix in &lt;b&gt;X&lt;/b&gt;");
  });

  it("resets a saved French choice to English at startup but keeps Kreol", () => {
    setLanguage("fr");
    startupLanguage();
    expect(language()).toBe("en");
    setLanguage("mfe");
    startupLanguage();
    expect(language()).toBe("mfe");
  });
});
