// What the farmer has seen, kept on the phone only (#80): { reference: the report's last update
// that was shown, in ms }. Only server times are compared, so a wrong phone clock changes nothing.
// It never leaves the phone and holds no report text.

import type { ReportListItem } from "../types";

const STORAGE_KEY = "crop-helper-reports-seen";

function read(): Record<string, number> {
  try {
    const parsed: unknown = JSON.parse(window.localStorage.getItem(STORAGE_KEY) ?? "{}");
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return {};
    return Object.fromEntries(
      Object.entries(parsed).filter(([, value]) => typeof value === "number" && Number.isFinite(value)),
    ) as Record<string, number>;
  } catch {
    return {};
  }
}

/** Record that the farmer saw the report as of its last update. Failing storage changes nothing. */
export function markSeen(ref: string, lastUpdate: string): void {
  const seenAt = Date.parse(lastUpdate);
  if (Number.isNaN(seenAt)) return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify({ ...read(), [ref]: seenAt }));
  } catch {
    // Without storage the dot may come back; nothing else breaks.
  }
}

/**
 * ASSUMPTION: a report changed when its last update is later than the last update the farmer saw.
 * One never opened counts as changed only if it was updated after it was sent, so a report the
 * farmer has just sent has no dot.
 */
export function hasUpdate(report: ReportListItem, seen: Record<string, number> = read()): boolean {
  const updated = Date.parse(report.last_update);
  if (Number.isNaN(updated)) return false;
  const opened = seen[report.ref];
  if (opened !== undefined) return updated > opened;
  const created = Date.parse(report.created_at);
  return !Number.isNaN(created) && updated > created;
}

export function anyUpdate(reports: readonly ReportListItem[]): boolean {
  const seen = read();
  return reports.some((report) => hasUpdate(report, seen));
}
