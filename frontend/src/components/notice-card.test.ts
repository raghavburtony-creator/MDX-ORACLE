import { afterEach, describe, expect, it, vi } from "vitest";
import { renderNoticeFeed } from "./notice-card";

afterEach(() => vi.unstubAllGlobals());

const SPRAY_TITLE = "Protect yourself when spraying";
const SPRAY_BODY = "Wear gloves, a mask and long clothes. Do not spray in wind. Keep people out of the field for the re-entry time on your result.";

describe("Farmer notice feed", () => {
  it("shows the fixed spraying-safety notice first, with no source or verification line", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response(JSON.stringify({ notices: [{
      notice_id: 7, title: "Service announcement", body: "General farmer service information.",
      crop: null, locality: null, expires_at: null,
      source: { title: "Bulletin", publisher: "Agricultural Services", publication_date: null, url: null,
        verification_status: "VERIFIED", verification_label: "Checked" },
    }] }), { status: 200 })));
    const feed = renderNoticeFeed();
    const first = feed.querySelector(".notice-card");
    expect(first?.querySelector("h4")?.textContent).toBe(SPRAY_TITLE);
    expect(first?.querySelector("p")?.textContent).toBe(SPRAY_BODY);
    expect(first?.querySelector(".notice-card__source, a, [data-verification]")).toBeNull();
    expect(first?.textContent).not.toContain("Source checked");
    await vi.waitFor(() => expect(feed.querySelectorAll(".notice-card")).toHaveLength(2));
    const cards = [...feed.querySelectorAll(".notice-card")];
    expect(cards[0]?.textContent).toContain(SPRAY_TITLE);
    expect(cards[1]?.textContent).toContain("Service announcement");
  });

  it("shows an honest empty state when no current notices exist", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response(JSON.stringify({ notices: [] }), { status: 200 })));
    const feed = renderNoticeFeed();
    await vi.waitFor(() => expect(feed.textContent).toContain("There are no current farmer notices."));
    expect(feed.querySelectorAll(".notice-card")).toHaveLength(1);
    expect(feed.textContent).toContain(SPRAY_TITLE);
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
    await vi.waitFor(() => expect(feed.textContent).toContain("Service announcement"));
    expect(feed.textContent).toContain("Moka");
    expect(feed.textContent).toContain("Agricultural Services");
    expect(feed.textContent).toContain("Source not yet checked");
    expect(feed.querySelector('[data-verification="UNVERIFIED"]')).not.toBeNull();
    expect(feed.querySelector("a")?.getAttribute("href")).toBe("https://example.org/source");
  });

  it("shows only the fixed notice on request failure, with no error text", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response("Unavailable", { status: 503 })));
    const feed = renderNoticeFeed();
    await vi.waitFor(() => expect(feed.textContent).not.toContain("Loading notices"));
    expect(feed.textContent).not.toContain("temporarily unavailable");
    expect(feed.querySelectorAll(".notice-card")).toHaveLength(1);
    expect(feed.textContent).toContain(SPRAY_BODY);
  });
});
