import { renderEmptyState } from "../components/empty-state";
import { renderNetworkStatus } from "../components/network-status";
import { renderWeatherCard } from "../components/weather-card";
import { t } from "../i18n";
import { renderReportRow } from "./report-list";
import { isDemoReply } from "../app/demo";
import type { ReportListItem, ReportListReply } from "../types";

export interface HomeOptions {
  /** The farmer's own reports from the existing #78 route. Without it, Home shows the empty state. */
  loadReports?: () => Promise<ReportListReply>;
  onOpenReport?: (ref: string) => void;
  onAllReports?: () => void;
  /** Reports saved on this phone and not yet sent (brief section 10). */
  countUnsent?: () => Promise<number>;
}

/** Newest activity first: the report the farmer most likely wants to check. */
export function latestReport(reports: readonly ReportListItem[]): ReportListItem | null {
  let latest: ReportListItem | null = null;
  for (const report of reports) {
    if (!latest || Date.parse(report.last_update) > Date.parse(latest.last_update)) latest = report;
  }
  return latest;
}

function emptyLatest(): HTMLElement {
  return renderEmptyState({ title: t("home.noReports"), description: t("home.noReportsMessage") });
}

function fillLatest(container: HTMLElement, options: HomeOptions): void {
  const { loadReports, onOpenReport, onAllReports } = options;
  if (!loadReports || !onOpenReport) {
    container.replaceChildren(emptyLatest());
    return;
  }
  const loading = document.createElement("p");
  loading.className = "supporting-text";
  loading.setAttribute("role", "status");
  loading.textContent = t("home.latestLoading");
  container.replaceChildren(loading);
  loadReports().then(
    (reply) => {
      const latest = latestReport(reply.reports ?? []);
      if (!latest) return container.replaceChildren(emptyLatest());
      const list = document.createElement("ul");
      list.className = "report-list";
      list.append(renderReportRow(latest, onOpenReport));
      const parts: HTMLElement[] = [];
      if (isDemoReply(reply)) {
        const demo = document.createElement("p");
        demo.className = "supporting-text";
        demo.setAttribute("data-demo", "");
        demo.textContent = t("myReports.demo");
        parts.push(demo);
      }
      parts.push(list);
      if (onAllReports && reply.reports.length > 1) {
        const all = document.createElement("button");
        all.type = "button";
        all.className = "button button--secondary";
        all.textContent = t("home.allReports");
        all.addEventListener("click", onAllReports);
        parts.push(all);
      }
      container.replaceChildren(...parts);
    },
    // A failed load is not an error on Home: My Reports explains failures.
    () => container.replaceChildren(emptyLatest()),
  );
}

function unsentNotice(count: number): HTMLElement {
  const notice = document.createElement("div");
  notice.className = "safety-banner safety-banner--warning";
  notice.setAttribute("role", "status");
  notice.setAttribute("data-unsent", "");
  const content = document.createElement("div");
  content.className = "safety-banner__content";
  const title = document.createElement("p");
  const strong = document.createElement("strong");
  strong.textContent = t("home.draftsTitle");
  title.append(strong);
  const body = document.createElement("p");
  body.textContent = t(count === 1 ? "home.draftsBody" : "home.draftsBodyMany", { count });
  content.append(title, body);
  notice.append(content);
  return notice;
}

export function renderHomeScreen(onReport: () => void, options: HomeOptions = {}): HTMLElement {
  const section = document.createElement("section");
  section.className = "screen stack home-screen";
  section.setAttribute("aria-labelledby", "home-title");
  section.append(renderNetworkStatus());
  const intro = document.createElement("div");
  intro.className = "stack home-intro";
  intro.innerHTML = `
    <div>
      <h2 id="home-title" class="section-title">${t("home.title")}</h2>
      <p class="section-intro">${t("home.intro")}</p>
    </div>
    <button type="button" class="button button--primary home-report-action">${t("home.reportAction")}</button>
  `;
  intro.querySelector("button")?.addEventListener("click", onReport);
  section.append(intro);

  const latest = document.createElement("section");
  latest.className = "home-section stack";
  const latestHeading = document.createElement("h3");
  latestHeading.className = "section-title home-section__title";
  latestHeading.textContent = t("home.latestReport");
  latest.append(latestHeading);
  const latestBody = document.createElement("div");
  latestBody.className = "stack";
  latest.append(latestBody);
  fillLatest(latestBody, options);
  section.append(latest);

  const unsent = document.createElement("div");
  section.append(unsent);
  void options.countUnsent?.().then(
    (count) => {
      if (count > 0) unsent.replaceChildren(unsentNotice(count));
    },
    () => undefined,
  );

  const context = document.createElement("div");
  context.className = "home-context-grid";
  context.append(renderWeatherCard());
  const notices = document.createElement("section");
  notices.className = "home-context-card";
  const noticesHeading = document.createElement("h3");
  noticesHeading.textContent = t("home.notices");
  const noticesMessage = document.createElement("p");
  noticesMessage.textContent = t("home.noticesPlaceholder");
  notices.append(noticesHeading, noticesMessage);
  context.append(notices);
  section.append(context);
  return section;
}
