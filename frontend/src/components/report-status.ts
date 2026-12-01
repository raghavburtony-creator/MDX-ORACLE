import { t } from "../i18n";
import { REPORT_STATUSES, type ReportStatus } from "../types";

export function isReportStatus(value: unknown): value is ReportStatus {
  return typeof value === "string" && (REPORT_STATUSES as readonly string[]).includes(value);
}

/**
 * The farmer wording for a status (A9). Only the six #65 names are known. Anything else is
 * "Status not confirmed": a made-up word is never shown, and only VERIFIED can say "Checked by
 * an officer".
 */
export function statusWording(status: string | null | undefined): string {
  return isReportStatus(status) ? t(`status.${status}`) : t("status.unknown");
}

/** A text pill: the status is always words, never colour alone (WCAG 1.4.1). */
export function renderStatusPill(status: string | null | undefined): HTMLElement {
  const pill = document.createElement("span");
  const known = isReportStatus(status);
  pill.className = `status-pill${known ? ` status-pill--${status.toLowerCase().replace("_", "-")}` : ""}`;
  pill.textContent = statusWording(status);
  return pill;
}
