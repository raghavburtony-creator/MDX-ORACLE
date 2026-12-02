import { t } from "../i18n";
import type { FieldHistory, FieldRecord } from "../types";

export interface FieldDetailOptions {
  loadField: (fieldId: number) => Promise<FieldRecord>;
  loadHistory: (fieldId: number) => Promise<FieldHistory>;
  loadFarm: (farmId: number) => Promise<{ farm_id: number; name: string; locality: string | null }>;
  onBack: () => void;
}
type HistoryItem = { at: string; title: string; detail: string | null; id: string };

function el<K extends keyof HTMLElementTagNameMap>(tag: K, className?: string, text?: string): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}
function dateLabel(value: string | null | undefined): string {
  if (!value) return t("myFields.dateUnavailable");
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? t("myFields.dateUnavailable")
    : date.toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" });
}
function dateOnlyLabel(value: string | null | undefined): string {
  if (!value) return t("myFields.dateUnavailable");
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? t("myFields.dateUnavailable")
    : date.toLocaleDateString(undefined, { dateStyle: "medium" });
}
function cropLabel(value: string): string {
  return value.replace(/[_-]+/g, " ").replace(/\b\w/g, (letter) => letter.toUpperCase());
}

function renderHistory(history: FieldHistory): HTMLElement {
  const section = el("section", "stack my-fields-history");
  section.setAttribute("aria-labelledby", "my-fields-history-title");
  const heading = el("h3", "section-title home-section__title", t("myFields.history"));
  heading.id = "my-fields-history-title";
  section.append(heading);

  if (history.crop_cycles.length) {
    const cycles = el("section", "my-fields-history-group");
    cycles.append(el("h4", "", t("myFields.cropCycles")));
    const cyclesInOrder = [...history.crop_cycles].sort((a, b) => {
      const left = a.started_on ? Date.parse(a.started_on) : Number.NaN;
      const right = b.started_on ? Date.parse(b.started_on) : Number.NaN;
      if (Number.isNaN(left)) return Number.isNaN(right) ? 0 : 1;
      if (Number.isNaN(right)) return -1;
      return right - left;
    });
    for (const cycle of cyclesInOrder) {
      const item = el("article", "my-fields-history-item");
      item.append(el("strong", "", cropLabel(cycle.crop_id)));
      const endDate = cycle.ended_on
        ? dateOnlyLabel(cycle.ended_on)
        : cycle.status === "ACTIVE" ? t("myFields.ongoing") : t("myFields.endDateUnknown");
      const range = cycle.started_on || cycle.ended_on
        ? `${cycle.started_on ? dateOnlyLabel(cycle.started_on) : t("myFields.dateUnavailable")} – ${cycle.ended_on ? dateOnlyLabel(cycle.ended_on) : endDate}`
        : t("myFields.datesNotRecorded");
      item.append(el("p", "supporting-text", range));
      item.append(el("p", "supporting-text", cycle.status === "ACTIVE" ? t("myFields.active") : t("myFields.completed")));
      cycles.append(item);
    }
    section.append(cycles);
  }

  const items: HistoryItem[] = [
    ...history.observations.map((item) => ({
      at: item.observed_at, title: cropLabel(item.observation_type), detail: item.description,
      id: `observation-${item.observation_id}`,
    })),
    ...history.activities.map((item) => ({
      at: item.activity_date, title: cropLabel(item.activity_type), detail: item.description,
      id: `activity-${item.activity_id}`,
    })),
    ...history.harvests.map((item) => ({
      at: item.harvested_at, title: t("myFields.harvest"), detail: [
        item.quantity === null ? null : String(item.quantity),
        item.quantity === null ? null : item.unit,
        item.notes,
      ].filter(Boolean).join(" ") || null,
      id: `harvest-${item.harvest_id}`,
    })),
  ].sort((a, b) => {
    const left = Date.parse(a.at), right = Date.parse(b.at);
    if (Number.isNaN(left)) return Number.isNaN(right) ? 0 : 1;
    if (Number.isNaN(right)) return -1;
    return right - left;
  });

  if (items.length) {
    const list = el("ol", "my-fields-timeline");
    for (const entry of items) {
      const item = el("li", "my-fields-history-item");
      item.dataset.historyId = entry.id;
      item.append(el("strong", "", entry.title));
      const time = el("time", "supporting-text", dateLabel(entry.at));
      time.dateTime = entry.at;
      item.append(time);
      if (entry.detail) item.append(el("p", "", entry.detail));
      list.append(item);
    }
    section.append(list);
  }
  if (!history.crop_cycles.length && !items.length) {
    const empty = el("div", "state-card my-fields-empty", t("myFields.noHistory"));
    empty.setAttribute("role", "status");
    section.append(empty);
  }
  return section;
}

export function renderFieldDetailScreen(fieldId: number, options: FieldDetailOptions): HTMLElement {
  const section = el("section", "screen stack my-field-detail");
  section.setAttribute("aria-labelledby", "my-field-title");
  section.setAttribute("aria-label", t("myFields.title"));
  const back = el("button", "back-button", `← ${t("common.back")}`);
  back.type = "button";
  back.addEventListener("click", options.onBack);
  const state = el("p", "supporting-text", t("myFields.loading"));
  state.setAttribute("role", "status");
  section.append(back, state);

  const load = async () => {
    state.textContent = t("myFields.loading");
    try {
      const [field, history] = await Promise.all([
        options.loadField(fieldId), options.loadHistory(fieldId),
      ]);
      const farm = await options.loadFarm(field.farm_id);
      const heading = el("div", "stack");
      const title = el("h2", "section-title", field.name);
      title.id = "my-field-title";
      heading.append(title);
      if (field.locality) heading.append(el("p", "section-intro", field.locality));
      const metadata = el("dl", "my-fields-meta");
      const add = (label: string, value: string | null) => {
        if (!value) return;
        const group = el("div");
        group.append(el("dt", "supporting-text", label), el("dd", "", value));
        metadata.append(group);
      };
      add(t("myFields.farm"), farm.name);
      add(t("myFields.farmLocality"), farm.locality);
      add(t("myFields.created"), dateLabel(field.created_at));
      add(t("myFields.notes"), field.notes);
      if (metadata.childElementCount) heading.append(metadata);
      section.replaceChildren(back, heading, renderHistory(history));
    } catch (cause) {
      const failure = el("div", "state-card state-card--error");
      failure.setAttribute("role", "alert");
      failure.append(el("p", "", cause instanceof Error ? cause.message : t("myFields.loadError")));
      const retry = el("button", "button button--secondary", t("myFields.retry"));
      retry.type = "button";
      retry.addEventListener("click", () => void load());
      failure.append(retry);
      section.replaceChildren(back, failure);
    }
  };
  void load();
  return section;
}
