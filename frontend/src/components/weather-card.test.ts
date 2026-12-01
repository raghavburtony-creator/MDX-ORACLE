import { afterEach, describe, expect, it, vi } from "vitest";
import { refreshWeatherCard, renderWeatherCard } from "./weather-card";

afterEach(() => vi.unstubAllGlobals());

function cardShell(): HTMLElement {
  const card = document.createElement("section");
  const heading = document.createElement("h3");
  heading.textContent = "Weather";
  card.append(heading);
  return card;
}

describe("Home weather card", () => {
  it("shows Weather unavailable when the weather API returns 503", async () => {
    const fetcher = vi.fn(async () => new Response("Unavailable", { status: 503 }));
    const card = cardShell();

    await refreshWeatherCard(card, fetcher);

    expect(card.textContent).toContain("Weather unavailable");
    expect(card.textContent).not.toContain("°C");
    expect(fetcher).toHaveBeenCalledWith("/api/weather", {
      cache: "no-store",
      signal: expect.any(AbortSignal),
    });
  });

  it("shows Weather unavailable for a network failure, without stale data", async () => {
    const fetcher = vi.fn(async () => {
      throw new Error("Network down");
    });
    const card = cardShell();

    await refreshWeatherCard(card, fetcher);

    expect(card.textContent).toContain("Weather unavailable");
    expect(card.textContent).not.toContain("24 °C");
  });

  it("renders fresh metrics, a short forecast, attribution and context disclaimer", async () => {
    const fetcher = vi.fn(async () => new Response(JSON.stringify({
      location_label: "Moka",
      observed_at: "2026-12-01T08:00:00+04:00",
      current: {
        temperature_c: 24,
        precipitation_mm: 0.2,
        humidity_pct: 78,
        wind_m_s: 3.1,
        condition: "Partly cloudy",
      },
      forecast: [
        { label: "Today", temperature_c: 25, precipitation_mm: 1.2 },
        { label: "Tomorrow", temperature_c: 26, precipitation_mm: 0 },
        { label: "Wednesday", temperature_c: 25, precipitation_mm: 2 },
        { label: "Thursday", temperature_c: 24, precipitation_mm: 3 },
      ],
      source: { name: "Open-Meteo", url: "https://open-meteo.com/" },
    }), { status: 200, headers: { "Content-Type": "application/json" } }));
    const card = cardShell();

    await refreshWeatherCard(card, fetcher);

    expect(card.textContent).toContain("Moka");
    expect(card.textContent).toContain("24 °C");
    expect(card.querySelector(".weather-card__current")).not.toBeNull();
    expect(card.querySelectorAll(".weather-card__metrics > div")).toHaveLength(3);
    expect(card.textContent).toContain("78 %");
    expect(card.textContent).toContain("Weather is background information");
    expect(card.querySelectorAll(".weather-card__forecast li")).toHaveLength(3);
    expect(card.querySelector("a")?.href).toBe("https://open-meteo.com/");
  });

  it("starts with a loading status and requests the live endpoint without HTTP caching", async () => {
    const fetcher = vi.fn(async () => new Response("Unavailable", { status: 503 }));
    vi.stubGlobal("fetch", fetcher);
    const card = renderWeatherCard();

    expect(card.querySelector('[role="status"]')?.textContent).toBe("Loading weather…");
    await vi.waitFor(() => expect(card.textContent).toContain("Weather unavailable"));
    expect(fetcher).toHaveBeenCalledWith("/api/weather", {
      cache: "no-store",
      signal: expect.any(AbortSignal),
    });
  });

  it("shows Weather unavailable when the request times out", async () => {
    const fetcher = vi.fn(async (_input: RequestInfo | URL, init?: RequestInit) => {
      expect(init?.signal).toBeInstanceOf(AbortSignal);
      throw new DOMException("The operation timed out", "TimeoutError");
    });
    const card = cardShell();

    await refreshWeatherCard(card, fetcher);

    expect(card.textContent).toContain("Weather unavailable");
  });

  it("does not display malformed or unnormalised provider data", async () => {
    const fetcher = vi.fn(async () => new Response(JSON.stringify({
      location_label: "Moka",
      observed_at: "not a date",
      current: { temperature_c: "24", precipitation_mm: null, humidity_pct: 78, wind_m_s: 3, condition: null },
      forecast: [],
      source: { name: "Open-Meteo", url: null },
    }), { status: 200 }));
    const card = cardShell();

    await refreshWeatherCard(card, fetcher);

    expect(card.textContent).toContain("Weather unavailable");
    expect(card.textContent).not.toContain("Moka");
  });
});
