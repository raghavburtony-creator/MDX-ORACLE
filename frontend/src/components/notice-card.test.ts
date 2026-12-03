import { afterEach, describe, expect, it, vi } from "vitest";
import { renderNoticeFeed } from "./notice-card";

afterEach(() => vi.unstubAllGlobals());

describe("Farmer notice feed", () => {
  it("shows an honest empty state when no current notices exist", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response(JSON.stringify({ notices: [] }), { status: 200 })));
    const feed = renderNoticeFeed();
    await vi.waitFor(() => expect(feed.textContent).toContain("There are no current farmer notices."));
    expect(feed.querySelectorAll(".notice-card")).toHaveLength(0);
  });

  it("shows source details and keeps unverified material explicitly unverified", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response(JSON.stringify({ notices: [{
      notice_id: 7, title: "Service announcement", body: "General farmer service information.",
      crop: null, locality: "Moka", expires_at: null,
      source: { title: "Service bulletin", publisher: "Agricultural Services",
        publication_date: "2026-12-01T00:00:00Z", url: "https://example.org/source",
        verification_status: "UNVERIFIED", verification_label: "Not yet checked" },
    }] }), { status: 200 })));
    const feed = renderNoticeFeed();
    await vi.waitFor(() => expect(feed.querySelector(".notice-card")).not.toBeNull());
    expect(feed.textContent).toContain("Service announcement");
    expect(feed.textContent).toContain("Moka");
    expect(feed.textContent).toContain("Agricultural Services");
    expect(feed.textContent).toContain("Source not yet checked");
    expect(feed.querySelector('[data-verification="UNVERIFIED"]')).not.toBeNull();
    expect(feed.querySelector("a")?.getAttribute("href")).toBe("https://example.org/source");
  });

  it("shows an unavailable state on request failure without retaining old content", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response("Unavailable", { status: 503 })));
    const feed = renderNoticeFeed();
    await vi.waitFor(() => expect(feed.textContent).toContain("Notices are temporarily unavailable."));
    expect(feed.querySelector(".notice-card")).toBeNull();
  });
});
