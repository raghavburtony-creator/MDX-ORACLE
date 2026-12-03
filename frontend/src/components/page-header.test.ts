import { beforeEach, describe, expect, it } from "vitest";
import { language, setLanguage } from "../i18n";
import { renderPageHeader } from "./page-header";

beforeEach(() => {
  window.localStorage.clear();
  setLanguage("en");
});

describe("language selector (D-43)", () => {
  it("offers English, French and Kreol Morisien", () => {
    const header = renderPageHeader();
    const options = Array.from(header.querySelectorAll<HTMLOptionElement>("[data-language] option"));
    expect(options.map((option) => option.value)).toEqual(["en", "fr", "mfe"]);
    expect(options[1]?.textContent).toBe("Français");
    expect(options[2]?.textContent).toBe("Kreol Morisien");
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

describe("compact top app bar (#185)", () => {
  it("shows the eyebrow, one h1 title and the subtitle beside a native language select", () => {
    const header = renderPageHeader();
    expect(header.tagName).toBe("HEADER");
    expect(header.querySelector(".eyebrow")?.textContent).toBe("Crop problem helper");
    expect(header.querySelectorAll("h1")).toHaveLength(1);
    expect(header.querySelector("h1")?.textContent).toBe("Crop Helper");
    expect(header.querySelector(".page-header__subtitle")?.textContent).toBe("What is happening to your crop?");
    const select = header.querySelector("select[data-language]");
    expect(select?.closest("label")?.textContent).toContain("Language");
  });

  it("re-renders its words in Kreol without changing the product name", () => {
    setLanguage("mfe");
    const header = renderPageHeader();
    expect(header.querySelector(".eyebrow")?.textContent).toBe("Led pou problem dan plantasion");
    expect(header.querySelector("h1")?.textContent).toBe("Crop Helper");
  });
});
