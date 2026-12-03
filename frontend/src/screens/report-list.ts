import { renderStatusPill } from "../components/report-status";
import { isDemoReply } from "../app/demo";
import { formatWhen } from "../components/report-timeline";
import { renderEmptyState } from "../components/empty-state";
import { CROPS } from "../data";
import { t } from "../i18n";
import { hasUpdate } from "../app/seen-reports";
import type { ReportListItem, ReportListReply } from "../types";

export interface ReportListOptions {
  load: () => Promise<ReportListReply>;
  onOpen: (ref: string) => void;
  /** Called with the rows after a successful load (the tab badge uses it). */
  onLoaded?: (reports: ReportListItem[]) => void;
}

function cropName(crop: string): string {
  return CROPS.find((item) => item.id === crop)?.name ?? crop;
}

/**
 * The D-33 demo marker as a visible information banner (words first, the icon is decoration).
 * Shared by Home, My Reports and the report detail so demo data always looks the same.
 */
export function renderDemoNotice(): HTMLElement {
  const banner = document.createElement("div");
  banner.className = "safety-banner safety-banner--info demo-notice";
  banner.setAttribute("data-demo", "");
  const icon = document.createElement("span");
  icon.className = "safety-banner__icon";
  icon.setAttribute("aria-hidden", "true");
  icon.textContent = "i";
  const content = document.createElement("div");
  content.className = "safety-banner__content";
  const text = document.createElement("p");
  const strong = document.createElement("strong");
  strong.textContent = t("myReports.demo");
  text.append(strong);
  content.append(text);
  banner.append(icon, content);
  return banner;
}

/**
 * Skeleton rows while the list loads (#187). The visible words are the text equivalent and the
 * live status; the grey rows are decoration. The caller sets `aria-busy` on the region.
 */
export function renderReportSkeleton(label: string, rows = 3): HTMLElement {
  const wrap = document.createElement("div");
  wrap.className = "report-skeleton";
  wrap.setAttribute("data-skeleton", "");
  const status = document.createElement("p");
  status.className = "supporting-text report-skeleton__label";
  status.setAttribute("role", "status");
  status.textContent = label;
  const list = document.createElement("ul");
  list.className = "report-list report-skeleton__list";
  list.setAttribute("aria-hidden", "true");
  for (let index = 0; index < rows; index += 1) {
    const row = document.createElement("li");
    row.className = "report-skeleton__row";
    for (const part of ["title", "line", "meta"]) {
      const bar = document.createElement("span");
      bar.className = `report-skeleton__bar report-skeleton__bar--${part}`;
      row.append(bar);
    }
    list.append(row);
  }
  wrap.append(status, list);
  return wrap;
}

export function renderReportRow(report: ReportListItem, onOpen: (ref: string) => void): HTMLElement {
  const item = document.createElement("li");
  item.className = "report-list__item";
  const button = document.createElement("button");
  button.type = "button";
  button.className = "report-row";
  button.addEventListener("click", () => onOpen(report.ref));

  const top = document.createElement("span");
  top.className = "report-row__top";
  const title = document.createElement("strong");
  title.textContent = `${cropName(report.crop)} · ${report.ref}`;
  top.append(title, renderStatusPill(report.status));
  if (hasUpdate(report)) {
    const mark = document.createElement("span");
    mark.className = "report-row__update";
    mark.textContent = t("myReports.updateBadge");
    top.append(mark);
  }

  const description = document.createElement("span");
  description.className = "report-row__description";
  description.textContent = report.description;
  const dates = document.createElement("small");
  dates.className = "report-row__dates";
  dates.textContent = `${t("myReports.sent", { date: formatWhen(report.created_at) })} · ${t("myReports.lastUpdate", { date: formatWhen(report.last_update) })}`;
  button.append(top, description, dates);
  item.append(button);
  return item;
}

export function renderReportListScreen(options: ReportListOptions): HTMLElement {
  const section = document.createElement("section");
  section.className = "screen stack my-reports-screen";
  section.setAttribute("aria-labelledby", "my-reports-title");
  const heading = document.createElement("h2");
  heading.id = "my-reports-title";
  heading.className = "section-title";
  heading.textContent = t("myReports.title");
  const intro = document.createElement("p");
  intro.className = "section-intro";
  intro.textContent = t("myReports.intro");
  const body = document.createElement("div");
  body.className = "stack report-list-body";
  section.append(heading, intro, body);

  let attempt = 0;
  function load(): void {
    const mine = ++attempt;
    body.setAttribute("aria-busy", "true");
    body.replaceChildren(renderReportSkeleton(t("myReports.loading")));
    options.load().then(
      (reply) => {
        if (mine !== attempt) return;
        body.setAttribute("aria-busy", "false");
        options.onLoaded?.(reply.reports);
        const parts: HTMLElement[] = [];
        if (isDemoReply(reply)) parts.push(renderDemoNotice());
        if (reply.reports.length === 0) {
          parts.push(renderEmptyState({ title: t("myReports.empty"), description: t("myReports.emptyMessage") }));
        } else {
          const list = document.createElement("ul");
          list.className = "report-list";
          for (const report of reply.reports) list.append(renderReportRow(report, options.onOpen));
          parts.push(list);
        }
        body.replaceChildren(...parts);
      },
      () => {
        if (mine !== attempt) return;
        body.setAttribute("aria-busy", "false");
        // A failure is an error, never made-up rows.
        const card = document.createElement("div");
        card.className = "state-card state-card--error";
        card.setAttribute("role", "alert");
        const title = document.createElement("h3");
        title.className = "state-title";
        title.textContent = t("myReports.error");
        const message = document.createElement("p");
        message.textContent = t("myReports.errorMessage");
        const retry = document.createElement("button");
        retry.type = "button";
        retry.className = "button button--primary";
        retry.textContent = t("common.tryAgain");
        retry.addEventListener("click", load);
        card.append(title, message, retry);
        body.replaceChildren(card);
      },
    );
  }
  load();
  return section;
}
