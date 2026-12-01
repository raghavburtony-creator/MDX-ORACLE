// Shared fixtures for the My Reports tests (#80). Not part of the app bundle.
import type { ReportDetail, ReportListItem } from "./types";

export function detailOf(status: string, overrides: Partial<ReportDetail> = {}): ReportDetail {
  return {
    ref: "R-2026-000100",
    crop: "tomato",
    problem_id: "tomato_early_blight",
    description: "Brown spots on lower leaves",
    locality: null,
    created_at: "2026-11-30T08:00:00+00:00",
    status,
    timeline: [{ kind: "submitted", at: "2026-11-30T08:00:00+00:00", status: "NEW", note: null }],
    officer_reply: null,
    open_request: null,
    ...overrides,
  };
}

export function itemOf(overrides: Partial<ReportListItem> = {}): ReportListItem {
  return {
    ref: "R-2026-000100",
    crop: "tomato",
    created_at: "2026-11-30T08:00:00+00:00",
    description: "Brown spots on lower leaves",
    status: "UNDER_REVIEW",
    last_update: "2026-11-30T08:00:00+00:00",
    ...overrides,
  };
}

export const needsInfo = detailOf("NEEDS_INFO", {
  timeline: [
    { kind: "submitted", at: "2026-11-30T08:00:00+00:00", status: "NEW", note: null },
    { kind: "review", at: "2026-11-30T10:00:00+00:00", status: "NEEDS_INFO", note: "Send the underside of the leaf." },
  ],
  officer_reply: { at: "2026-11-30T10:00:00+00:00", status: "NEEDS_INFO", note: "Send the underside of the leaf." },
  open_request: { at: "2026-11-30T10:00:00+00:00", note: "Send the underside of the leaf." },
});

export const flush = () => new Promise<void>((resolve) => setTimeout(resolve, 0));
