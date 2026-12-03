import { renderEmptyState } from "../components/empty-state";
import { renderNetworkStatus } from "../components/network-status";
import { renderWeatherCard } from "../components/weather-card";
import { renderDashboardCard } from "../components/dashboard-card";
import { renderNoticeFeed } from "../components/notice-card";
import { t } from "../i18n";
import { renderDemoNotice, renderReportRow, renderReportSkeleton } from "./report-list";
import { isDemoReply } from "../app/demo";
import type { ReportDraft } from "../storage/drafts";
import type { ReportListItem, ReportListReply } from "../types";

export interface HomeOptions {
  /** The farmer's own reports from the existing #78 route. Without it, Home shows the empty state. */
  loadReports?: () => Promise<ReportListReply>;
  onOpenReport?: (ref: string) => void;
  onAllReports?: () => void;
  loadDrafts?: () => Promise<ReportDraft[]>;
  onResumeDraft?: (draft: ReportDraft) => void;
  /** Legacy count-only fallback retained for existing callers and tests. */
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
  container.setAttribute("aria-busy", "true");
  container.replaceChildren(renderReportSkeleton(t("home.latestLoading"), 1));
  loadReports().then(
    (reply) => {
      container.setAttribute("aria-busy", "false");
      const latest = latestReport(reply.reports ?? []);
      if (!latest) return container.replaceChildren(emptyLatest());
      const list = document.createElement("ul");
      list.className = "report-list";
      list.append(renderReportRow(latest, onOpenReport));
      const parts: HTMLElement[] = [];
      if (isDemoReply(reply)) parts.push(renderDemoNotice());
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
    () => {
      container.setAttribute("aria-busy", "false");
      container.replaceChildren(emptyLatest());
    },
  );
}

function unsentNotice(count: number): HTMLElement {
  const notice = document.createElement("div");
  notice.className = "safety-banner safety-banner--warning";
  notice.setAttribute("role", "status");
  notice.setAttribute("data-unsent", "");
  const icon = document.createElement("span");
  icon.className = "safety-banner__icon";
  icon.setAttribute("aria-hidden", "true");
  icon.textContent = "!";
  const content = document.createElement("div");
  content.className = "safety-banner__content";
  const title = document.createElement("p");
  const strong = document.createElement("strong");
  strong.textContent = t("home.draftsTitle");
  title.append(strong);
  const body = document.createElement("p");
  body.textContent = t(count === 1 ? "home.draftsBody" : "home.draftsBodyMany", { count });
  content.append(title, body);
  notice.append(icon, content);
  return notice;
}

function draftStateLabel(state: ReportDraft["state"]): string {
  switch (state) {
    case "Draft": return t("home.draftStatusDraft");
    case "Ready": return t("home.draftStatusReady");
    case "Sending": return t("home.draftStatusSending");
    case "Needs attention": return t("home.draftStatusNeedsAttention");
  }
}

function renderSavedDrafts(drafts: ReportDraft[], onResume?: (draft: ReportDraft) => void): HTMLElement {
  const section = document.createElement("section");
  section.className = "home-section stack";
  section.setAttribute("aria-labelledby", "home-drafts-title");
  const heading = document.createElement("h3");
  heading.id = "home-drafts-title";
  heading.className = "section-title home-section__title";
  heading.textContent = t("home.draftSectionTitle");
  section.append(heading);

  const sorted = [...drafts].sort((a, b) => Date.parse(b.created_at) - Date.parse(a.created_at));
  for (const draft of sorted) {
    const card = document.createElement("article");
    card.className = "home-draft-card";
    card.dataset.draftId = draft.submission_id;
    const crop = document.createElement("p");
    crop.className = "home-draft-card__crop";
    crop.textContent = t("home.draftCrop", { crop: draft.crop });
    const description = document.createElement("p");
    description.className = "home-draft-card__description";
    description.textContent = draft.description || t("home.draftNoDescription");
    const locality = document.createElement("p");
    locality.className = "supporting-text home-draft-card__locality";
    locality.textContent = draft.locality_choice ?? "";
    const state = document.createElement("p");
    state.className = "home-draft-card__state";
    state.textContent = draftStateLabel(draft.state);
    const resume = document.createElement("button");
    resume.type = "button";
    resume.className = "button button--secondary";
    resume.dataset.draftResume = "";
    resume.textContent = t("home.draftResume");
    resume.disabled = !onResume;
    resume.addEventListener("click", () => onResume?.(draft));
    card.append(crop, description);
    if (draft.locality_choice) card.append(locality);
    card.append(state, resume);
    section.append(card);
  }
  return section;
}

export function renderHomeScreen(onReport: () => void, options: HomeOptions = {}): HTMLElement {
  const section = document.createElement("section");
  section.className = "screen stack home-screen";
  section.setAttribute("aria-labelledby", "home-title");
  section.append(renderNetworkStatus());

  // Welcome copy over the field photo. A strong scrim keeps the text >= 4.5:1 at every crop (screens.css).
  const hero = document.createElement("div");
  hero.className = "home-hero";
  const intro = document.createElement("div");
  intro.className = "home-intro";
  const copy = document.createElement("div");
  copy.className = "home-intro__copy";
  const eyebrow = document.createElement("p");
  eyebrow.className = "eyebrow home-intro__eyebrow";
  eyebrow.textContent = t("home.eyebrow");
  const title = document.createElement("h2");
  title.id = "home-title";
  title.className = "section-title";
  title.textContent = t("home.title");
  const description = document.createElement("p");
  description.className = "section-intro";
  description.textContent = t("home.intro");
  copy.append(eyebrow, title, description);

  const reportAction = document.createElement("button");
  reportAction.type = "button";
  reportAction.className = "button button--primary home-report-action";
  reportAction.textContent = t("home.reportAction");
  reportAction.addEventListener("click", onReport);
  intro.append(copy, reportAction);
  hero.append(intro);
  const weather = renderWeatherCard();
  weather.classList.add("home-weather-card");
  // Order: welcome, residue dashboard, weather, notices, latest report, unsent drafts.
  const dashboard = renderDashboardCard();
  dashboard.classList.add("home-dashboard-card");
  section.append(hero, dashboard, weather, renderNoticeFeed());

  const latest = document.createElement("section");
  latest.className = "home-section stack";
  latest.setAttribute("aria-labelledby", "home-latest-title");
  const latestHeading = document.createElement("h3");
  latestHeading.id = "home-latest-title";
  latestHeading.className = "section-title home-section__title";
  latestHeading.textContent = t("home.latestReport");
  latest.append(latestHeading);
  const latestBody = document.createElement("div");
  latestBody.className = "stack";
  latest.append(latestBody);
  fillLatest(latestBody, options);
  section.append(latest);

  const unsent = document.createElement("div");
  unsent.className = "home-drafts";
  section.append(unsent);
  if (options.loadDrafts) {
    void options.loadDrafts().then(
      (drafts) => {
        if (drafts.length === 0) return;
        unsent.replaceChildren(unsentNotice(drafts.length), renderSavedDrafts(drafts, options.onResumeDraft));
      },
      () => undefined,
    );
  } else {
    void options.countUnsent?.().then(
      (count) => {
        if (count > 0) unsent.replaceChildren(unsentNotice(count));
      },
      () => undefined,
    );
  }

  return section;
}
