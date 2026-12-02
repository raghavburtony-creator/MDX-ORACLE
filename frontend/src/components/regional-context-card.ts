import { t } from "../i18n";
import type { RegionalEnvironmentContext } from "../types";
import { renderRainfallCalendar, renderSeasonalComparison } from "./environmental-visualizations";

function el<K extends keyof HTMLElementTagNameMap>(tag: K, className?: string, text?: string): HTMLElementTagNameMap[K] {
  const item = document.createElement(tag);
  if (className) item.className = className;
  if (text !== undefined) item.textContent = text;
  return item;
}

function dateLabel(value?: string): string {
  if (!value) return t("regional.dateUnavailable");
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? t("regional.dateUnavailable")
    : date.toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" });
}

export function renderRegionalContextCard(load: () => Promise<RegionalEnvironmentContext>): HTMLElement {
  const section = el("section", "home-context-card regional-context");
  section.setAttribute("aria-labelledby", "regional-context-title");
  const heading = el("h3", "section-title home-section__title", t("regional.title"));
  heading.id = "regional-context-title";
  section.append(heading);
  const content = el("div", "regional-context__content");
  section.append(content);

  const loading = () => {
    content.replaceChildren(el("p", "supporting-text", t("regional.loading")));
    content.setAttribute("role", "status");
  };
  const unavailable = () => {
    content.replaceChildren(
      el("p", "regional-state regional-state--unavailable", t("regional.unavailable")),
      el("p", "regional-help", t("regional.noSubstitution")),
      el("p", "regional-source", t("regional.sourceAttribution")),
    );
    content.setAttribute("role", "status");
  };
  const render = (data: RegionalEnvironmentContext) => {
    content.removeAttribute("role");
    if (data.status === "UNAVAILABLE" || !data.calendar?.length) {
      unavailable();
      return;
    }
    if (data.status === "DELAYED") {
      content.append(el("p", "regional-state regional-state--delayed", t("regional.delayed")));
    }
    content.append(
      el("p", "regional-disclaimer", t("regional.disclaimer")),
      el("p", "regional-context__location", data.location_label ?? t("regional.configuredLocation")),
    );
    const meta = el("dl", "regional-meta");
    const pairs: Array<[string, string]> = [
      [t("regional.product"), `${data.source.name} · ${data.source.version}`],
      [t("regional.resolution"), data.source.spatial_resolution],
      [t("regional.quality"), t("regional.estimated")],
      [t("regional.observedThrough"), dateLabel(data.latest_observation_at)],
      [t("regional.retrievedAt"), dateLabel(data.retrieved_at)],
      [t("regional.latency"), data.source.latency_target],
      [t("regional.completeness"), `${data.coverage.completeness_pct}% · ${data.coverage.available_days}/${data.coverage.expected_days} ${t("regional.days")}`],
    ];
    for (const [label, value] of pairs) {
      const pair = el("div");
      pair.append(el("dt", "", label), el("dd", "", value));
      meta.append(pair);
    }
    content.append(meta, el("p", "regional-source", t("regional.sourceAttribution")));
    const link = el("a", "regional-source-link", t("regional.openSource"));
    link.href = data.source.url;
    link.target = "_blank";
    link.rel = "noopener noreferrer";
    content.append(link, renderRainfallCalendar(data.calendar), renderSeasonalComparison(data.monthly_comparison));
    content.append(el("p", "regional-help", t("regional.baselineNote")));
  };

  loading();
  void load().then(render).catch(() => unavailable());
  return section;
}
