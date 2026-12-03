import { t } from "../i18n";

// Issue #189: fixed demo forecast for the 4 December pitch. Not live data; no network call.
const DEMO_WEATHER = {
  date: "Friday 4 December",
  temperature: "26 °C",
  condition: "Showers",
  wind: "SE, 15–30 km/h",
  chanceOfRain: "50 %",
  humidity: "82 %",
  uv: "9 (very high)",
  sunrise: "05:20",
  sunset: "18:38",
};

function el<K extends keyof HTMLElementTagNameMap>(tag: K, className: string, text?: string): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

export function renderWeatherCard(): HTMLElement {
  const card = el("section", "home-context-card weather-card");
  card.setAttribute("aria-labelledby", "home-weather-title");
  const heading = document.createElement("h3");
  heading.id = "home-weather-title";
  heading.textContent = t("home.weather");
  const header = el("div", "weather-card__header");
  header.append(heading, el("span", "weather-card__context", t("weather.context")));

  const content = el("div", "weather-card__content");
  const current = el("div", "weather-card__current");
  const currentCopy = document.createElement("div");
  currentCopy.append(
    el("p", "weather-card__location", DEMO_WEATHER.date),
    el("p", "weather-card__condition", DEMO_WEATHER.condition),
  );
  const temperature = el("p", "weather-card__temperature");
  temperature.append(
    el("span", "", t("weather.temperature")),
    el("strong", "", DEMO_WEATHER.temperature),
  );
  current.append(currentCopy, temperature);

  const metrics = el("dl", "weather-card__metrics");
  const rows: Array<[string, string]> = [
    [t("weather.chanceOfRain"), DEMO_WEATHER.chanceOfRain],
    [t("weather.humidity"), DEMO_WEATHER.humidity],
    [t("weather.wind"), DEMO_WEATHER.wind],
    [t("weather.uv"), DEMO_WEATHER.uv],
    [t("weather.sunrise"), DEMO_WEATHER.sunrise],
    [t("weather.sunset"), DEMO_WEATHER.sunset],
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

  content.append(
    current,
    metrics,
    el("p", "weather-card__updated", t("weather.demoLabel")),
    el("p", "weather-card__disclaimer", t("weather.disclaimer")),
  );
  card.append(header, content);
  return card;
}
