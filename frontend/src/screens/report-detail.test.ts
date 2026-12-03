import { describe, expect, it, vi } from "vitest";
import { ApiError } from "../api";
import { detailOf, flush, needsInfo } from "../test-reports";
import { renderReportDetailScreen } from "./report-detail";

const screenFor = (detail: ReturnType<typeof detailOf>, send = vi.fn()) => {
  const onOpened = vi.fn();
  const screen = renderReportDetailScreen({ load: async () => detail, send, onBack: vi.fn(), onOpened });
  return { screen, onOpened, send };
};

describe("My Reports detail", () => {
  it("NEEDS_INFO shows the officer's request and the reply form; sending updates the timeline (case 1)", async () => {
    const sent = {
      ...needsInfo,
      timeline: [...needsInfo.timeline, { kind: "reply" as const, at: "2026-11-30T11:00:00+00:00", body: "Photo sent." }],
    };
    const { screen, send } = screenFor(needsInfo, vi.fn().mockResolvedValue(sent));
    await flush();
    expect(screen.textContent).toContain("Send the underside of the leaf.");
    const text = screen.querySelector<HTMLTextAreaElement>("#report-reply");
    expect(text).not.toBeNull();
    text!.value = "  Photo sent.  ";
    screen.querySelector("form")?.dispatchEvent(new Event("submit", { cancelable: true }));
    await flush();
    expect(send).toHaveBeenCalledWith("Photo sent.");
    expect(screen.querySelectorAll(".report-timeline li")).toHaveLength(3);
    expect(screen.textContent).toContain("You: Photo sent.");
    expect(screen.textContent).toContain("Your answer was sent.");
  });

  it("the farmer's own answer counts as seen, with the newest event time (no false dot)", async () => {
    const sent = {
      ...needsInfo,
      timeline: [...needsInfo.timeline, { kind: "reply" as const, at: "2026-11-30T11:00:00+00:00", body: "Photo sent." }],
    };
    const { screen, onOpened } = screenFor(needsInfo, vi.fn().mockResolvedValue(sent));
    await flush();
    expect(onOpened).toHaveBeenLastCalledWith("R-2026-000100", "2026-11-30T10:00:00+00:00");
    screen.querySelector<HTMLTextAreaElement>("#report-reply")!.value = "Photo sent.";
    screen.querySelector("form")?.dispatchEvent(new Event("submit", { cancelable: true }));
    await flush();
    expect(onOpened).toHaveBeenLastCalledWith("R-2026-000100", "2026-11-30T11:00:00+00:00");
  });

  it("VERIFIED has no form and says 'Checked by an officer' (case 2)", async () => {
    const { screen } = screenFor(detailOf("VERIFIED", { officer_reply: { at: "2026-11-30T12:00:00+00:00", status: "VERIFIED", note: "Confirmed." } }));
    await flush();
    expect(screen.querySelector("form")).toBeNull();
    expect(screen.textContent).toContain("Checked by an officer");
    expect(screen.textContent).toContain("Confirmed.");
  });

  it("every status except NEEDS_INFO hides the form, and none of them invents 'Checked'", async () => {
    for (const status of ["NEW", "UNDER_REVIEW", "REJECTED", "RESOLVED", "AI_CANDIDATE"]) {
      const { screen } = screenFor(detailOf(status));
      await flush();
      expect(screen.querySelector("form")).toBeNull();
      expect(screen.textContent).not.toContain("Checked by an officer");
    }
  });

  it("an empty answer is refused before anything is sent", async () => {
    const { screen, send } = screenFor(needsInfo);
    await flush();
    screen.querySelector("form")?.dispatchEvent(new Event("submit", { cancelable: true }));
    expect(send).not.toHaveBeenCalled();
    expect(screen.querySelector(".report-reply .field-error")?.textContent).toContain("Write your answer");
  });

  it("a failed send keeps the text and offers another try, with no automatic retry", async () => {
    const { screen, send } = screenFor(needsInfo, vi.fn().mockRejectedValue(new ApiError("down", 503)));
    await flush();
    const text = screen.querySelector<HTMLTextAreaElement>("#report-reply")!;
    text.value = "My answer";
    screen.querySelector("form")?.dispatchEvent(new Event("submit", { cancelable: true }));
    await flush();
    expect(send).toHaveBeenCalledTimes(1);
    expect(text.value).toBe("My answer");
    expect(screen.querySelector<HTMLButtonElement>("button[type=submit]")?.disabled).toBe(false);
    expect(screen.textContent).toContain("Your answer was not sent");
  });

  it("a 409 reloads the report: the officer moved on and the form is gone", async () => {
    const load = vi.fn().mockResolvedValueOnce(needsInfo).mockResolvedValueOnce(detailOf("VERIFIED"));
    const send = vi.fn().mockRejectedValue(new ApiError("not waiting", 409));
    const screen = renderReportDetailScreen({ load, send, onBack: vi.fn() });
    await flush();
    screen.querySelector<HTMLTextAreaElement>("#report-reply")!.value = "Late answer";
    screen.querySelector("form")?.dispatchEvent(new Event("submit", { cancelable: true }));
    await flush();
    expect(screen.querySelector("form")).toBeNull();
    expect(screen.textContent).toContain("no longer waiting for an answer");
  });

  it("a failed load shows an error with Try again; a missing report has no retry", async () => {
    const load = vi.fn().mockRejectedValueOnce(new ApiError("down", 503)).mockResolvedValueOnce(detailOf("NEW"));
    const screen = renderReportDetailScreen({ load, send: vi.fn(), onBack: vi.fn() });
    await flush();
    expect(screen.querySelector('[role="alert"]')).not.toBeNull();
    screen.querySelector<HTMLButtonElement>(".state-card--error button")?.click();
    await flush();
    expect(screen.querySelector(".state-card--error")).toBeNull();
    const missing = renderReportDetailScreen({ load: async () => { throw new ApiError("no", 404); }, send: vi.fn(), onBack: vi.fn() });
    await flush();
    expect(missing.querySelector(".state-card--error button")).toBeNull();
    expect(missing.textContent).toContain("was not found");
  });

  it("tells the badge the report was opened, flags demo data and escapes text", async () => {
    const { screen, onOpened } = screenFor(detailOf("NEW", { mock: true, demo: true, description: "<b>bold</b>" }));
    await flush();
    expect(onOpened).toHaveBeenCalledWith("R-2026-000100", "2026-11-30T08:00:00+00:00");
    expect(screen.textContent).toContain("Demo data, not a real report.");
    expect(screen.querySelector("[data-demo]")).not.toBeNull();
    expect(screen.querySelector("b")).toBeNull();
  });

  it("shows the demo banner only when the backend says demo (D-33)", async () => {
    const { screen } = screenFor(detailOf("NEW", { mock: true }));
    await flush();
    expect(screen.textContent).not.toContain("Demo data, not a real report.");
  });

  it("a closed request (NEEDS_INFO, open_request null) shows the composer disabled with the reason (#187 case 3)", async () => {
    const send = vi.fn();
    const { screen } = screenFor({ ...needsInfo, open_request: null }, send);
    await flush();
    const form = screen.querySelector<HTMLFormElement>("form.report-reply--closed");
    expect(form).not.toBeNull();
    const text = form!.querySelector<HTMLTextAreaElement>("#report-reply")!;
    const submit = form!.querySelector<HTMLButtonElement>("button[type=submit]")!;
    expect(text.disabled).toBe(true);
    expect(submit.disabled).toBe(true);
    const reason = form!.querySelector("[data-reply-closed]");
    expect(reason?.textContent).toContain("not waiting for an answer");
    expect(text.getAttribute("aria-describedby")).toContain(reason!.id);
    // No request banner and nothing can be sent.
    expect(form!.textContent).not.toContain("The officer asks");
    form!.dispatchEvent(new Event("submit", { cancelable: true }));
    expect(send).not.toHaveBeenCalled();
    expect(screen.textContent).toContain("Send the underside of the leaf.");
  });

  it("loads behind an aria-busy skeleton with words, then clears the busy state", async () => {
    let resolve: (value: ReturnType<typeof detailOf>) => void = () => undefined;
    const screen = renderReportDetailScreen({
      load: () => new Promise((done) => { resolve = done; }),
      send: vi.fn(),
      onBack: vi.fn(),
    });
    const body = screen.querySelector("[aria-busy]");
    expect(body?.getAttribute("aria-busy")).toBe("true");
    expect(body?.querySelector('[role="status"]')?.textContent).toBe("Loading the report…");
    resolve(detailOf("NEW"));
    await flush();
    expect(body?.getAttribute("aria-busy")).toBe("false");
    expect(screen.querySelector("[data-skeleton]")).toBeNull();
  });

  it("the live count follows the typing in the open composer", async () => {
    const { screen } = screenFor(needsInfo);
    await flush();
    const text = screen.querySelector<HTMLTextAreaElement>("#report-reply")!;
    text.value = "abc";
    text.dispatchEvent(new Event("input"));
    expect(screen.querySelector("#report-reply-count")?.textContent).toBe("3 of 1000 characters");
  });

  it("while the request is open the officer's note is shown in the banner and timeline, not in a third card", async () => {
    const { screen } = screenFor(needsInfo);
    await flush();
    const count = (screen.textContent ?? "").split("Send the underside of the leaf.").length - 1;
    expect(count).toBe(2);
  });
});
