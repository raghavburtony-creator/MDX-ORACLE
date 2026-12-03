import { language, t } from "../i18n";
import type { TimelineEvent } from "../types";
import { statusWording } from "./report-status";

/** A date and time in the farmer's language; an unreadable value is shown as it came. */
export function formatWhen(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return new Intl.DateTimeFormat(language() === "fr" ? "fr-MU" : "en-GB", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(date);
}

/** The events in time order. All server text goes in with textContent, never as HTML. */
export function renderReportTimeline(events: readonly TimelineEvent[]): HTMLElement {
  const list = document.createElement("ol");
  list.className = "report-timeline";
  // An unreadable time sorts as 0 so the order stays steady.
  const when = (event: TimelineEvent) => Date.parse(event.at) || 0;
  const ordered = [...events].sort((a, b) => when(a) - when(b));
  for (const event of ordered) {
    const item = document.createElement("li");
    item.className = `report-timeline__item report-timeline__item--${event.kind}`;

    const head = document.createElement("p");
    head.className = "report-timeline__head";
    const time = document.createElement("time");
    time.dateTime = event.at;
    time.textContent = formatWhen(event.at);
    const what = document.createElement("strong");
    what.textContent =
      event.kind === "reply"
        ? t("report.you")
        : statusWording(event.kind === "submitted" ? "NEW" : event.status);
    head.append(what, " · ", time);
    item.append(head);

    // Only a review has an officer note and only a reply has the farmer's words.
    const text = event.kind === "reply" ? event.body : event.kind === "review" ? event.note : null;
    if (text) {
      const note = document.createElement("p");
      note.className = "report-timeline__note";
      const who = document.createElement("span");
      who.className = "report-timeline__who";
      who.textContent = `${event.kind === "reply" ? t("report.you") : t("report.officer")}: `;
      note.append(who, text);
      item.append(note);
    }
    list.append(item);
  }
  // The newest event gets the filled marker (#187); its words already say what it is.
  list.lastElementChild?.classList.add("report-timeline__item--latest");
  return list;
}
