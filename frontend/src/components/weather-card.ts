import { t } from "../i18n";

interface WeatherMetricSet {
  temperature_c: number | null;
  precipitation_mm: number | null;
  humidity_pct: number | null;
  wind_m_s: number | null;
  condition: string | null;
}

interface WeatherForecastItem {
  label: string;
  temperature_c: number | null;
  precipitation_mm: number | null;
}

interface WeatherReply {
  location_label: string;
  observed_at: string;
  current: WeatherMetricSet;
  forecast: WeatherForecastItem[];
  source: { name: string; url: string | null };
}

type Fetcher = (input: RequestInfo | URL, init?: RequestInit) => Promise<Response>;

function isNumberOrNull(value: unknown): value is number | null {
  return value === null || (typeof value === "number" && Number.isFinite(value));
}

function parseWeatherReply(value: unknown): WeatherReply | null {
  if (!value || typeof value !== "object") return null;
  const data = value as Partial<WeatherReply>;
  const current = data.current;
  const source = data.source;
  if (
    typeof data.location_label !== "string" ||
    typeof data.observed_at !== "string" ||
    !Number.isFinite(Date.parse(data.observed_at)) ||
    !current ||
    !isNumberOrNull(current.temperature_c) ||
    !isNumberOrNull(current.precipitation_mm) ||
    !isNumberOrNull(current.humidity_pct) ||
    !isNumberOrNull(current.wind_m_s) ||
    !(current.condition === null || typeof current.condition === "string") ||
    !Array.isArray(data.forecast) ||
    !source ||
    typeof source.name !== "string" ||
    !(source.url === null || typeof source.url === "string")
  ) return null;

  const forecast = data.forecast.filter((item): item is WeatherForecastItem =>
    Boolean(item) &&
    typeof item.label === "string" &&
    isNumberOrNull(item.temperature_c) &&
    isNumberOrNull(item.precipitation_mm),
  );
  return { ...data, current, forecast, source } as WeatherReply;
}

function metric(value: number | null, unit: string): string {
  return value === null ? t("weather.notAvailable") : `${value}${unit}`;
}

function formatUpdatedAt(value: string): string {
  const date = new Date(value);
  if (!Number.isFinite(date.getTime())) return t("weather.notAvailable");
  return new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeStyle: "short" }).format(date);
}

function unavailable(card: HTMLElement): void {
  const header = card.querySelector(".weather-card__header") ?? card.querySelector("h3");
  const message = document.createElement("p");
  message.className = "weather-card__state";
  message.setAttribute("role", "status");
  message.textContent = t("weather.unavailable");
  card.replaceChildren(...(header ? [header, message] : [message]));
}

export function renderWeatherCard(fetcher: Fetcher = fetch): HTMLElement {
  const card = document.createElement("section");
  card.className = "home-context-card weather-card";
  card.setAttribute("aria-labelledby", "home-weather-title");
  const heading = document.createElement("h3");
  heading.id = "home-weather-title";
  heading.textContent = t("home.weather");
  const header = document.createElement("div");
  header.className = "weather-card__header";
  const context = document.createElement("span");
  context.className = "weather-card__context";
  context.textContent = t("weather.context");
  header.append(heading, context);
  card.append(header);
  const loading = document.createElement("p");
  loading.className = "weather-card__state";
  loading.setAttribute("role", "status");
  loading.textContent = t("weather.loading");
  card.append(loading);
  void refreshWeatherCard(card, fetcher);
  return card;
}

/** Fetch fresh weather only; failures never fall back to cached readings. */
export async function refreshWeatherCard(card: HTMLElement, fetcher: Fetcher = fetch): Promise<void> {
  try {
    const response = await fetcher("/api/weather", {
      cache: "no-store",
      signal: AbortSignal.timeout(10_000),
    });
    if (!response.ok) {
      unavailable(card);
      return;
    }
    const payload = parseWeatherReply(await response.json());
    if (!payload) {
      unavailable(card);
      return;
    }

    const content = document.createElement("div");
    content.className = "weather-card__content";
    const current = document.createElement("div");
    current.className = "weather-card__current";
    const currentCopy = document.createElement("div");
    const location = document.createElement("p");
    location.className = "weather-card__location";
    location.textContent = payload.location_label;
    currentCopy.append(location);

    if (payload.current.condition) {
      const condition = document.createElement("p");
      condition.className = "weather-card__condition";
      condition.textContent = payload.current.condition;
      currentCopy.append(condition);
    }

    const temperature = document.createElement("p");
    temperature.className = "weather-card__temperature";
    const temperatureLabel = document.createElement("span");
    temperatureLabel.textContent = t("weather.temperature");
    const temperatureValue = document.createElement("strong");
    temperatureValue.textContent = metric(payload.current.temperature_c, " °C");
    temperature.append(temperatureLabel, temperatureValue);
    current.append(currentCopy, temperature);
    content.append(current);

    const metrics = document.createElement("dl");
    metrics.className = "weather-card__metrics";
    const rows: Array<[string, string]> = [
      [t("weather.humidity"), metric(payload.current.humidity_pct, " %")],
      [t("weather.rain"), metric(payload.current.precipitation_mm, " mm")],
      [t("weather.wind"), metric(payload.current.wind_m_s, " m/s")],
    ];
    for (const [label, value] of rows) {
      const wrapper = document.createElement("div");
      const term = document.createElement("dt");
      term.textContent = label;
      const detail = document.createElement("dd");
      detail.textContent = value;
      wrapper.append(term, detail);
      metrics.append(wrapper);
    }
    content.append(metrics);

    if (payload.forecast.length) {
      const forecastHeading = document.createElement("h4");
      forecastHeading.textContent = t("weather.forecast");
      content.append(forecastHeading);
      const forecastList = document.createElement("ul");
      forecastList.className = "weather-card__forecast";
      for (const item of payload.forecast.slice(0, 3)) {
        const entry = document.createElement("li");
        entry.textContent = `${item.label}: ${metric(item.temperature_c, " °C")} · ${metric(item.precipitation_mm, " mm")}`;
        forecastList.append(entry);
      }
      content.append(forecastList);
    }

    const updated = document.createElement("p");
    updated.className = "weather-card__updated";
    updated.textContent = `${t("weather.updated")}: ${formatUpdatedAt(payload.observed_at)}`;
    content.append(updated);

    const source = document.createElement("p");
    source.className = "weather-card__source";
    const sourceUrl = payload.source.url ? new URL(payload.source.url, window.location.href) : null;
    if (sourceUrl && sourceUrl.protocol === "https:") {
      const link = document.createElement("a");
      link.href = sourceUrl.href;
      link.rel = "noopener noreferrer";
      link.target = "_blank";
      link.textContent = payload.source.name;
      source.append(document.createTextNode(`${t("weather.source")}: `), link);
    } else {
      source.textContent = `${t("weather.source")}: ${payload.source.name}`;
    }
    content.append(source);

    const disclaimer = document.createElement("p");
    disclaimer.className = "weather-card__disclaimer";
    disclaimer.textContent = t("weather.disclaimer");
    content.append(disclaimer);

    const header = card.querySelector(".weather-card__header") ?? card.querySelector("h3");
    card.replaceChildren(...(header ? [header, content] : [content]));
  } catch {
    unavailable(card);
  }
}
