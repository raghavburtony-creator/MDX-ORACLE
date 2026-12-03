import { describe, expect, it } from "vitest";
import { renderReportTimeline } from "./report-timeline";

describe("report timeline", () => {
  it("lists every event in time order with its date", () => {
    const list = renderReportTimeline([
      { kind: "review", at: "2026-11-30T12:00:00+00:00", status: "VERIFIED", note: "Confirmed." },
      { kind: "submitted", at: "2026-11-30T08:00:00+00:00", status: "NEW", note: null },
      { kind: "review", at: "2026-11-30T10:00:00+00:00", status: "NEEDS_INFO", note: "More please." },
      { kind: "reply", at: "2026-11-30T11:00:00+00:00", body: "Here it is." },
    ]);
    const items = [...list.querySelectorAll("li")];
    expect(items.map((item) => item.querySelector("strong")?.textContent)).toEqual([
      "Sent",
      "The officer needs more details",
      "You",
      "Checked by an officer",
    ]);
    expect(items.every((item) => item.querySelector("time")?.textContent)).toBe(true);
    expect(items[1]?.textContent).toContain("Officer: More please.");
    expect(items[2]?.textContent).toContain("You: Here it is.");
    // #187: only the newest event carries the filled marker.
    expect(items.map((item) => item.classList.contains("report-timeline__item--latest"))).toEqual([false, false, false, true]);
  });

  it("labels notes by who wrote them: no officer label on the submission", () => {
    const list = renderReportTimeline([
      { kind: "submitted", at: "2026-11-30T08:00:00+00:00", status: "NEW", note: "should not show" },
      { kind: "review", at: "2026-11-30T10:00:00+00:00", status: "NEEDS_INFO", note: "More please." },
    ]);
    expect(list.textContent).not.toContain("should not show");
    expect(list.textContent).toContain("Officer: More please.");
  });

  it("puts server text in as text, never as HTML", () => {
    const list = renderReportTimeline([
      { kind: "review", at: "2026-11-30T10:00:00+00:00", status: "REJECTED", note: "<img src=x onerror=alert(1)>" },
    ]);
    expect(list.querySelector("img")).toBeNull();
    expect(list.textContent).toContain("<img src=x onerror=alert(1)>");
  });
});
