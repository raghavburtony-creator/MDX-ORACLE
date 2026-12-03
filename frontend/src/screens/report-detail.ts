import { ApiError } from "../api";
import { isDemoReply } from "../app/demo";
import { renderStatusPill } from "../components/report-status";
import { formatWhen, renderReportTimeline } from "../components/report-timeline";
import { renderDemoNotice, renderReportSkeleton } from "./report-list";
import { CROPS, problemById } from "../data";
import { t } from "../i18n";
import type { ReportDetail } from "../types";

export const REPLY_MAX = 1000;

export interface ReportDetailOptions {
  load: () => Promise<ReportDetail>;
  send: (body: string) => Promise<ReportDetail>;
  onBack: () => void;
  /** Called when the farmer has seen the report as of `lastUpdate` (badge). */
  onOpened?: (ref: string, lastUpdate: string) => void;
}

function field(label: string, value: string): HTMLElement {
  const wrap = document.createElement("div");
  const term = document.createElement("dt");
  term.textContent = label;
  const detail = document.createElement("dd");
  detail.textContent = value;
  wrap.append(term, detail);
  return wrap;
}

// The list's last update is the newest event of the timeline.
function lastUpdateOf(detail: ReportDetail): string {
  return detail.timeline.reduce(
    (latest, event) => (Date.parse(event.at) > Date.parse(latest) ? event.at : latest),
    detail.created_at,
  );
}

export function renderReportDetailScreen(options: ReportDetailOptions): HTMLElement {
  const section = document.createElement("section");
  section.className = "screen stack report-detail-screen";
  section.setAttribute("aria-labelledby", "report-title");
  const back = document.createElement("button");
  back.type = "button";
  back.className = "back-button";
  back.textContent = `← ${t("report.back")}`;
  back.addEventListener("click", options.onBack);
  const body = document.createElement("div");
  body.className = "stack";
  section.append(back, body);

  function showError(error: unknown, retry: () => void): void {
    const card = document.createElement("div");
    card.className = "state-card state-card--error";
    card.setAttribute("role", "alert");
    const title = document.createElement("h2");
    title.id = "report-title";
    title.className = "state-title";
    const missing = error instanceof ApiError && error.status === 404;
    title.textContent = missing ? t("report.notFound") : t("report.error");
    card.append(title);
    if (!missing) {
      const again = document.createElement("button");
      again.type = "button";
      again.className = "button button--primary";
      again.textContent = t("common.tryAgain");
      again.addEventListener("click", retry);
      card.append(again);
    }
    body.replaceChildren(card);
  }

  function show(detail: ReportDetail, notice?: { text: string; alert: boolean }): void {
    const parts: HTMLElement[] = [];
    const heading = document.createElement("h2");
    heading.id = "report-title";
    heading.className = "section-title";
    heading.textContent = t("report.reference", { ref: detail.ref });
    const status = document.createElement("p");
    status.className = "report-detail__status";
    status.append(renderStatusPill(detail.status));
    const header = document.createElement("div");
    header.className = "report-detail__header";
    header.append(heading, status);
    parts.push(header);

    if (isDemoReply(detail)) parts.push(renderDemoNotice());
    if (notice) {
      const message = document.createElement("p");
      message.className = notice.alert ? "field-error" : "safety-banner safety-banner--info";
      message.setAttribute("role", notice.alert ? "alert" : "status");
      message.dataset.notice = "";
      message.textContent = notice.text;
      parts.push(message);
    }

    const facts = document.createElement("dl");
    facts.className = "report-facts";
    const crop = CROPS.find((item) => item.id === detail.crop)?.name ?? detail.crop;
    // The farmer-confirmed problem's name; never an AI candidate and never a treatment.
    const problem = problemById(detail.problem_id)?.name ?? t("report.problemUnknown");
    facts.append(field(t("report.problem"), `${crop} · ${problem}`));
    facts.append(field(t("report.description"), detail.description));
    if (detail.locality) facts.append(field(t("report.locality"), detail.locality));
    facts.append(field(t("report.sentOn"), formatWhen(detail.created_at)));
    parts.push(facts);

    // The officer is waiting for an answer only while a request is open; once the farmer
    // has answered, the backend sends open_request: null and the form goes away (#137).
    const asking = detail.status === "NEEDS_INFO" && Boolean(detail.open_request);
    // While asking, the request banner already shows the officer's note.
    if (detail.officer_reply && !asking) {
      const reply = document.createElement("section");
      reply.className = "state-card report-officer-reply";
      const title = document.createElement("h3");
      title.className = "card-title";
      title.textContent = t("report.officerReply");
      const note = document.createElement("p");
      note.textContent = detail.officer_reply.note ?? t("report.noNote");
      reply.append(title, note);
      parts.push(reply);
    }

    const timeline = document.createElement("section");
    timeline.className = "stack report-detail__timeline";
    timeline.setAttribute("aria-labelledby", "report-timeline-title");
    const timelineTitle = document.createElement("h3");
    timelineTitle.id = "report-timeline-title";
    timelineTitle.className = "section-title report-detail__subtitle";
    timelineTitle.textContent = t("report.timeline");
    timeline.append(timelineTitle, renderReportTimeline(detail.timeline));
    parts.push(timeline);

    if (asking) parts.push(renderReplyForm(detail));
    // ASSUMPTION (#187 test case 3): a "closed request" is NEEDS_INFO with open_request null (the
    // farmer answered or the officer closed it). The composer stays visible but disabled, with the
    // reason in words, so the farmer knows why they cannot type. Other statuses show no composer.
    else if (detail.status === "NEEDS_INFO") parts.push(renderReplyForm(detail, true));
    body.replaceChildren(...parts);
    // The button that was pressed is gone: focus the message so it is read out.
    const message = body.querySelector<HTMLElement>("[data-notice]");
    if (message) {
      message.tabIndex = -1;
      message.focus();
    }
  }

  function renderReplyForm(detail: ReportDetail, closed = false): HTMLElement {
    const form = document.createElement("form");
    form.className = `stack report-reply${closed ? " report-reply--closed" : ""}`;
    form.noValidate = true;
    if (closed) {
      const reason = document.createElement("p");
      reason.id = "report-reply-closed";
      reason.className = "report-reply__closed";
      reason.setAttribute("data-reply-closed", "");
      reason.textContent = t("report.replyClosedReason");
      form.append(reason);
    } else if (detail.open_request) {
      const ask = document.createElement("p");
      ask.className = "safety-banner safety-banner--info";
      ask.textContent = `${t("report.openRequest")}: ${detail.open_request.note ?? t("report.noNote")}`;
      form.append(ask);
    }
    const label = document.createElement("label");
    label.htmlFor = "report-reply";
    label.textContent = t("report.replyLabel");
    const hint = document.createElement("p");
    hint.id = "report-reply-hint";
    hint.className = "section-intro";
    hint.textContent = t("report.replyHint", { max: REPLY_MAX });
    const text = document.createElement("textarea");
    text.id = "report-reply";
    text.maxLength = REPLY_MAX;
    text.setAttribute("aria-describedby", "report-reply-hint report-reply-count report-reply-error");
    const count = document.createElement("p");
    count.id = "report-reply-count";
    count.className = "report-reply__count";
    const updateCount = () => {
      count.textContent = t("report.replyCount", { used: text.value.length, max: REPLY_MAX });
      // Near the limit the count turns bold; the words still carry the meaning.
      count.classList.toggle("report-reply__count--near", text.value.length >= REPLY_MAX * 0.9);
    };
    updateCount();
    text.addEventListener("input", updateCount);
    const error = document.createElement("p");
    error.id = "report-reply-error";
    error.className = "field-error";
    error.setAttribute("role", "alert");
    error.hidden = true;
    const submit = document.createElement("button");
    submit.type = "submit";
    submit.className = "button button--primary";
    submit.textContent = t("report.replySend");
    form.append(label, hint, text, count, error, submit);
    if (closed) {
      text.disabled = true;
      submit.disabled = true;
      text.setAttribute("aria-describedby", "report-reply-closed report-reply-hint report-reply-count");
      // Nothing can be sent: the composer is only there to explain why.
      form.addEventListener("submit", (event) => event.preventDefault());
      return form;
    }

    form.addEventListener("submit", (event) => {
      event.preventDefault();
      const answer = text.value.trim();
      if (!answer) {
        error.textContent = t("report.replyEmpty");
        error.hidden = false;
        text.setAttribute("aria-invalid", "true");
        text.focus();
        return;
      }
      error.hidden = true;
      text.removeAttribute("aria-invalid");
      submit.disabled = true;
      submit.textContent = t("report.replySending");
      options.send(answer).then(
        (updated) => {
          show(updated, { text: t("report.replySent"), alert: false });
          // The farmer's own answer is not news to them: no dot for it.
          options.onOpened?.(updated.ref, lastUpdateOf(updated));
        },
        (failure) => {
          if (failure instanceof ApiError && failure.status === 409) {
            // The officer moved on: show the report as it is now.
            void load({ text: t("report.replyClosed"), alert: false });
            return;
          }
          // No automatic retry: the text stays and the farmer decides.
          submit.disabled = false;
          submit.textContent = t("report.replySend");
          error.textContent = t("report.replyError");
          error.hidden = false;
        },
      );
    });
    return form;
  }

  let attempt = 0;
  function load(notice?: { text: string; alert: boolean }): Promise<void> {
    const mine = ++attempt;
    if (!notice) {
      body.setAttribute("aria-busy", "true");
      body.replaceChildren(renderReportSkeleton(t("report.loading"), 1));
    }
    return options.load().then(
      (detail) => {
        if (mine !== attempt) return;
        body.setAttribute("aria-busy", "false");
        show(detail, notice);
        options.onOpened?.(detail.ref, lastUpdateOf(detail));
      },
      (failure) => {
        if (mine !== attempt) return;
        body.setAttribute("aria-busy", "false");
        showError(failure, () => void load());
      },
    );
  }
  void load();
  return section;
}
