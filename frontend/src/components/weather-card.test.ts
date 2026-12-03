import { afterEach, describe, expect, it, vi } from "vitest";
import { renderWeatherCard } from "./weather-card";

afterEach(() => vi.unstubAllGlobals());

describe("Home weather card (fixed demo forecast, #189)", () => {
  it("always shows the demo forecast without calling fetch", () => {
    const fetcher = vi.fn();
    vi.stubGlobal("fetch", fetcher);
    const card = renderWeatherCard();
    const rows = [...card.querySelectorAll(".weather-card__metrics > div")].map((r) => [
      r.querySelector("dt")?.textContent,
      r.querySelector("dd")?.textContent,
    ]);

    expect(card.querySelector(".weather-card__location")?.textContent).toBe("Friday 4 December");
    expect(card.querySelector(".weather-card__condition")?.textContent).toBe("Showers");
    expect(card.querySelector(".weather-card__temperature strong")?.textContent).toBe("26 °C");
    expect(rows).toEqual([
      ["Chance of rain", "50 %"],
      ["Humidity", "82 %"],
      ["Wind", "SE, 15–30 km/h"],
      ["UV index", "9 (very high)"],
      ["Sunrise", "05:20"],
      ["Sunset", "18:38"],
    ]);
    expect(card.textContent).toContain("Demo forecast, not live data");
    expect(card.textContent).toContain("Weather is background information");
    expect(card.textContent).not.toContain("Weather unavailable");
    expect(fetcher).not.toHaveBeenCalled();
  });
});
