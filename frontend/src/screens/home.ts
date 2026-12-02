import { renderEmptyState } from "../components/empty-state";
import { renderNetworkStatus } from "../components/network-status";
import { renderWeatherCard } from "../components/weather-card";
import { renderNoticeFeed } from "../components/notice-card";
import { t } from "../i18n";
import { renderReportRow } from "./report-list";
import { isDemoReply } from "../app/demo";
import type { ReportDraft } from "../storage/drafts";
import type { ReportListItem, ReportListReply } from "../types";

export interface HomeOptions {
  /** The farmer's own reports from the existing #78 route. Without it, Home shows the empty state. */
  loadReports?: () => Promise<ReportListReply>;
  onOpenReport?: (ref: string) => void;
  onAllReports?: () => void;
  /** Opens the farmer's crop profiles as a child screen under Home. */
  onMyCrops?: () => void;
  /** Opens farms and fields as a Home child screen, not a bottom-navigation tab. */
  onMyFields?: () => void;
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
    card.className = "home-context-card stack";
    card.dataset.draftId = draft.submission_id;
    const crop = document.createElement("p");
    crop.className = "supporting-text";
    crop.textContent = t("home.draftCrop", { crop: draft.crop });
    const description = document.createElement("p");
    description.textContent = draft.description || t("home.draftNoDescription");
    const locality = document.createElement("p");
    locality.className = "supporting-text";
    locality.textContent = draft.locality_choice ?? "";
    const state = document.createElement("p");
    state.className = "supporting-text";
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

  // Keep the welcome copy and live weather together as one visual hero.
  const hero = document.createElement("section");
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
  section.append(hero, weather);

  if (options.onMyFields) {
    const fieldsShortcut = document.createElement("section");
    fieldsShortcut.className = "home-context-card my-fields-shortcut";
    fieldsShortcut.setAttribute("aria-labelledby", "home-my-fields-title");
    const fieldsHeading = document.createElement("h3");
    fieldsHeading.id = "home-my-fields-title";
    fieldsHeading.className = "home-section__title";
    fieldsHeading.textContent = t("home.myFields");
    const fieldsIntro = document.createElement("p");
    fieldsIntro.textContent = t("home.myFieldsHelp");
    const fieldsButton = document.createElement("button");
    fieldsButton.type = "button";
    fieldsButton.className = "button button--secondary";
    fieldsButton.dataset.openMyFields = "";
    fieldsButton.textContent = t("home.openMyFields");
    fieldsButton.addEventListener("click", options.onMyFields);
    fieldsShortcut.append(fieldsHeading, fieldsIntro, fieldsButton);
    section.append(fieldsShortcut);
  }

  if (options.onMyCrops) {
    const cropsShortcut = document.createElement("section");
    cropsShortcut.className = "home-context-card my-crops-shortcut";
    cropsShortcut.setAttribute("aria-labelledby", "home-my-crops-title");
    const cropsHeading = document.createElement("h3");
    cropsHeading.id = "home-my-crops-title";
    cropsHeading.className = "home-section__title";
    cropsHeading.textContent = t("home.myCrops");
    const cropsIntro = document.createElement("p");
    cropsIntro.textContent = t("home.myCropsHelp");
    const cropsButton = document.createElement("button");
    cropsButton.type = "button";
    cropsButton.className = "button button--secondary";
    cropsButton.dataset.openMyCrops = "";
    cropsButton.textContent = t("home.openMyCrops");
    cropsButton.addEventListener("click", options.onMyCrops);
    cropsShortcut.append(cropsHeading, cropsIntro, cropsButton);
    section.append(cropsShortcut);
  }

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

  section.append(renderNoticeFeed());
  return section;
}
