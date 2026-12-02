import { t } from "../i18n";
import type { RegionalRainfallDay, RegionalRainfallMonth } from "../types";

function node<K extends keyof HTMLElementTagNameMap>(tag: K, cls?: string, text?: string): HTMLElementTagNameMap[K] {
  const element = document.createElement(tag);
  if (cls) element.className = cls;
  if (text !== undefined) element.textContent = text;
  return element;
}

function fmt(value: number | null, suffix = "mm"): string {
  return value === null ? t("regional.unavailableValue") : `${value.toFixed(1)} ${suffix}`;
}

export function renderRainfallCalendar(days: RegionalRainfallDay[]): HTMLElement {
  const section = node("section", "regional-chart regional-calendar");
  section.setAttribute("aria-labelledby", "regional-calendar-title");
  const heading = node("h4", "", t("regional.calendarTitle"));
  heading.id = "regional-calendar-title";
  section.append(heading, node("p", "regional-help", t("regional.calendarHelp")));
  const legend = node("ul", "regional-legend");
  for (const [kind, label] of [
    ["rain-1", t("regional.legendRainLow")],
    ["rain-2", t("regional.legendRainMid")],
    ["rain-3", t("regional.legendRainHigh")],
    ["rain-4", t("regional.legendRainHeavy")],
    ["zero", t("regional.legendZero")],
    ["missing", t("regional.legendMissing")],
  ]) {
    const item = node("li", "");
    item.append(node("span", `regional-swatch regional-swatch--${kind}`), node("span", "", label));
    legend.append(item);
  }
  section.append(legend);

  const grid = node("div", "regional-calendar-grid");
  grid.setAttribute("role", "group");
  grid.setAttribute("aria-label", t("regional.calendarAccessible"));
  const detail = node("output", "regional-selection", t("regional.selectDay"));
  detail.setAttribute("aria-live", "polite");
  const months = new Map<string, HTMLElement>();
  for (const day of days) {
    const dateValue = new Date(`${day.date}T00:00:00Z`);
    const monthName = dateValue.toLocaleDateString(undefined, { month: "short", year: "numeric", timeZone: "UTC" });
    const monthKey = day.date.slice(0, 7);
    let month = months.get(monthKey);
    if (!month) {
      month = node("div", "regional-calendar-month");
      month.append(node("strong", "regional-calendar-month__name", monthName));
      const cells = node("div", "regional-calendar-month__cells");
      month.append(cells);
      months.set(monthKey, month);
      grid.append(month);
    }
    const cells = month.querySelector(".regional-calendar-month__cells") as HTMLElement;
    if (day.date.endsWith("-01") || cells.children.length === 0) {
      const weekday = new Date(`${day.date}T00:00:00Z`).getUTCDay();
      for (let blank = 0; blank < weekday; blank++) cells.append(node("span", "regional-day regional-day--blank"));
    }
    const kind = day.status === "MISSING" ? "missing" : day.value === 0 ? "zero"
      : (day.value ?? 0) > 10 ? "rain-4" : (day.value ?? 0) > 5 ? "rain-3"
      : (day.value ?? 0) > 1 ? "rain-2" : "rain-1";
    const button = node("button", `regional-day regional-day--${kind}`);
    button.type = "button";
    button.textContent = day.value === null ? "·" : day.value === 0 ? "0" : "";
    const label = day.value === null
      ? t("regional.dayMissing", { date: day.date })
      : t("regional.dayValue", { date: day.date, value: day.value.toFixed(1) });
    button.setAttribute("aria-label", label);
    button.title = label;
    button.addEventListener("click", () => { detail.textContent = label; });
    cells.append(button);
  }
  section.append(grid, detail);

  const alternative = node("details", "regional-data-details");
  alternative.append(node("summary", "", t("regional.calendarTable")));
  const table = node("table", "regional-data-table");
  const caption = node("caption", "", t("regional.calendarTableCaption"));
  table.append(caption);
  const head = node("tr");
  for (const value of [t("regional.dateColumn"), t("regional.rainfallColumn"), t("regional.statusColumn")]) {
    head.append(node("th", "", value));
  }
  const thead = node("thead"); thead.append(head); table.append(thead);
  const body = node("tbody");
  for (const day of days) {
    const row = node("tr");
    row.append(node("th", "", day.date), node("td", "", day.value === null ? t("regional.missing") : fmt(day.value, "mm/day")),
      node("td", "", day.status === "MISSING" ? t("regional.missing") : t("regional.estimated")));
    body.append(row);
  }
  table.append(body);
  alternative.append(table);
  section.append(alternative);
  return section;
}

export function renderSeasonalComparison(months: RegionalRainfallMonth[]): HTMLElement {
  const section = node("section", "regional-chart regional-seasonal");
  section.setAttribute("aria-labelledby", "regional-seasonal-title");
  const heading = node("h4", "", t("regional.seasonalTitle"));
  heading.id = "regional-seasonal-title";
  section.append(heading, node("p", "regional-help", t("regional.seasonalHelp")));
  const max = Math.max(1, ...months.flatMap((month) => [month.q3_mm ?? 0, month.current_total_mm ?? 0]));
  const list = node("div", "regional-seasonal-list");
  for (const month of months) {
    const row = node("article", "regional-seasonal-row");
    row.append(node("h5", "", month.label));
    if (month.median_mm === null || month.q1_mm === null || month.q3_mm === null) {
      row.append(node("p", "regional-baseline-missing", t("regional.baselineMissing")));
    } else {
      const track = node("div", "regional-seasonal-track");
      track.setAttribute("role", "img");
      track.setAttribute("aria-label", t("regional.bandAccessible", {
        month: month.label, q1: month.q1_mm.toFixed(1), median: month.median_mm.toFixed(1), q3: month.q3_mm.toFixed(1),
        current: fmt(month.current_total_mm),
      }));
      const band = node("span", "regional-seasonal-band");
      band.style.left = `${(month.q1_mm / max) * 100}%`;
      band.style.width = `${Math.max(1, ((month.q3_mm - month.q1_mm) / max) * 100)}%`;
      const median = node("span", "regional-seasonal-median");
      median.style.left = `${(month.median_mm / max) * 100}%`;
      track.append(band, median);
      if (month.current_total_mm !== null) {
        const current = node("span", "regional-seasonal-current");
        current.style.left = `${Math.min(100, (month.current_total_mm / max) * 100)}%`;
        track.append(current);
      }
      row.append(track);
      row.append(node("p", "regional-seasonal-values",
        t("regional.bandValues", {
          q1: fmt(month.q1_mm), median: fmt(month.median_mm), q3: fmt(month.q3_mm),
          current: fmt(month.current_total_mm),
          years: String(month.baseline_years),
        })));
      if (month.anomaly_mm !== null) {
        const anomalyScale = Math.max(1, ...months.map((item) => Math.abs(item.anomaly_mm ?? 0)));
        const anomalyTrack = node("div", "regional-anomaly-track");
        anomalyTrack.setAttribute("role", "img");
        anomalyTrack.setAttribute("aria-label", t("regional.anomaly", {
          difference: fmt(Math.abs(month.anomaly_mm)),
          direction: month.anomaly_mm >= 0 ? t("regional.above") : t("regional.below"),
          percentage: month.anomaly_pct === null ? "" : ` (${month.anomaly_pct > 0 ? "+" : ""}${month.anomaly_pct}%)`,
        }));
        const zero = node("span", "regional-anomaly-zero");
        const bar = node("span", `regional-anomaly-bar ${month.anomaly_mm >= 0 ? "is-positive" : "is-negative"}`);
        const width = Math.abs(month.anomaly_mm) / anomalyScale * 48;
        bar.style.width = `${width}%`;
        bar.style.left = month.anomaly_mm >= 0 ? "50%" : `${50 - width}%`;
        anomalyTrack.append(zero, bar);
        row.append(anomalyTrack);
        row.append(node("p", "regional-anomaly", t("regional.anomaly", {
          difference: fmt(Math.abs(month.anomaly_mm)),
          direction: month.anomaly_mm >= 0 ? t("regional.above") : t("regional.below"),
          percentage: month.anomaly_pct === null ? "" : ` (${month.anomaly_pct > 0 ? "+" : ""}${month.anomaly_pct}%)`,
        })));
      }
    }
    list.append(row);
  }
  section.append(list);

  const alternative = node("details", "regional-data-details");
  alternative.append(node("summary", "", t("regional.seasonalTable")));
  const table = node("table", "regional-data-table");
  table.append(node("caption", "", t("regional.seasonalTableCaption")));
  const header = node("tr");
  for (const value of [t("regional.monthColumn"), t("regional.rangeColumn"), t("regional.currentColumn"), t("regional.anomalyColumn")]) {
    header.append(node("th", "", value));
  }
  const thead = node("thead"); thead.append(header); table.append(thead);
  const body = node("tbody");
  for (const month of months) {
    const row = node("tr");
    row.append(node("th", "", month.label),
      node("td", "", month.median_mm === null ? t("regional.baselineMissing") : `${fmt(month.q1_mm)} / ${fmt(month.median_mm)} / ${fmt(month.q3_mm)}`),
      node("td", "", fmt(month.current_total_mm)),
      node("td", "", month.anomaly_mm === null ? "—" : `${month.anomaly_mm > 0 ? "+" : ""}${fmt(month.anomaly_mm)}`));
    body.append(row);
  }
  table.append(body);
  alternative.append(table);
  section.append(alternative);
  return section;
}
