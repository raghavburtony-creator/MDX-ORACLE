import { afterEach, describe, expect, it, vi } from "vitest";
import { createHttpClient, createMockClient } from "./api";

afterEach(() => vi.unstubAllGlobals());

describe("HTTP API client", () => {
  it("calls the documented routes with the expected request shapes", async () => {
    const fetchMock = vi.fn(async (_input: RequestInfo | URL, _init?: RequestInit) =>
      new Response(JSON.stringify({ suggestions: [], matches: [], mock: true }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      }),
    );
    vi.stubGlobal("fetch", fetchMock);
    const client = createHttpClient();

    await client.diagnose(new File(["leaf"], "leaf.jpg", { type: "image/jpeg" }), "tomato");
    await client.symptoms("tomato", "brown spots");
    await client.recommend({
      problem_id: "tomato_early_blight",
      tank_litres: 16,
      days_to_harvest: 7,
      water_nearby: "no",
    });
    await client.saveScan({
      crop: "tomato",
      chosen_problem_id: "tomato_early_blight",
      model_name: "crop_model.onnx",
      photo_guess: "tomato_early_blight",
      photo_confidence: 0.91,
      water_nearby: null,
    });
    await client.checkProduct("A+B");

    const diagnose = fetchMock.mock.calls[0];
    expect(diagnose?.[0]).toBe("/api/diagnose");
    expect(diagnose?.[1]).toMatchObject({ method: "POST" });
    expect(diagnose?.[1]?.body).toBeInstanceOf(FormData);
    expect((diagnose?.[1]?.body as FormData).get("crop")).toBe("tomato");

    expect(fetchMock.mock.calls[1]?.[0]).toBe("/api/symptoms");
    expect(fetchMock.mock.calls[1]?.[1]).toMatchObject({
      method: "POST",
      body: JSON.stringify({ crop: "tomato", text: "brown spots" }),
    });
    expect(fetchMock.mock.calls[2]?.[0]).toBe("/api/recommend");
    expect(fetchMock.mock.calls[2]?.[1]).toMatchObject({
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        problem_id: "tomato_early_blight",
        tank_litres: 16,
        days_to_harvest: 7,
        water_nearby: "no",
      }),
    });
    expect(fetchMock.mock.calls[3]?.[0]).toBe("/api/scans");
    expect(fetchMock.mock.calls[3]?.[1]).toMatchObject({
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        crop: "tomato",
        chosen_problem_id: "tomato_early_blight",
        model_name: "crop_model.onnx",
        photo_guess: "tomato_early_blight",
        photo_confidence: 0.91,
        water_nearby: null,
      }),
    });
    expect(fetchMock.mock.calls[4]?.[0]).toBe("/api/check-product?q=A%2BB");
    for (const call of fetchMock.mock.calls) {
      expect(call[1]).toMatchObject({ cache: "no-store" });
    }
  });
});

describe("mock API client", () => {
  it("puts whitefly first for the demo sentence", async () => {
    const reply = await createMockClient().symptoms(
      "tomato",
      "small white flies come out in a cloud when I shake my tomato plants",
    );
    expect(reply.matches[0]?.problem_id).toBe("tomato_whitefly");
  });

  it("uses the tap-list fallback when checked crop data is unavailable", async () => {
    const reply = await createMockClient().symptoms("chilli", "curled leaves");
    expect(reply).toMatchObject({ matches: [], fallback: "tap_list" });
  });
});

describe("reports client (#80)", () => {
  it("calls the three farmer routes and encodes the reference", async () => {
    const { createReportsClient } = await import("./api");
    const send = vi.fn(async (_path: string, _init?: RequestInit) => new Response(JSON.stringify({ reports: [] }), { status: 200 }));
    const client = createReportsClient(send);
    await client.list();
    await client.detail("R-2026-000100");
    await client.reply("R-2026-000100", "Photo sent.");
    expect(send.mock.calls[0]?.[0]).toBe("/api/farmer-reports/mine");
    expect(send.mock.calls[1]?.[0]).toBe("/api/farmer-reports/R-2026-000100");
    expect(send.mock.calls[2]?.[0]).toBe("/api/farmer-reports/R-2026-000100/reply");
    expect(send.mock.calls[2]?.[1]).toMatchObject({ method: "POST", body: JSON.stringify({ body: "Photo sent." }) });
  });

  it("turns a failed reply into an ApiError with its status, never mock rows", async () => {
    const { createReportsClient, ApiError } = await import("./api");
    const send = vi.fn(async (_path: string, _init?: RequestInit) => new Response(JSON.stringify({ detail: "No." }), { status: 409 }));
    await expect(createReportsClient(send).reply("R-2026-000100", "x")).rejects.toMatchObject({ status: 409 });
    await expect(createReportsClient(send).list()).rejects.toBeInstanceOf(ApiError);
  });
});
