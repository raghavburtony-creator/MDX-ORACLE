import { afterEach, describe, expect, it, vi } from "vitest";
import { createHttpClient, createMockClient, fetchRegionalEnvironmentContext } from "./api";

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

  it("submits a farmer-confirmed report as multipart with a stable idempotency key", async () => {
    const { createReportsClient } = await import("./api");
    const send = vi.fn(async (_path: string, _init?: RequestInit) => new Response(JSON.stringify({
      report_id: 42, ref: "R-2026-000042", status: "NEW", message: "Awaiting verification",
    }), { status: 201 }));
    const client = createReportsClient(send);
    const photo = new File(["leaf"], "leaf.jpg", { type: "image/jpeg" });
    const reply = await client.submit({
      crop: "tomato", problem_id: "tomato_early_blight", description: "Brown spots on lower leaves",
      farmer_confirmed: true, photo, ai_candidate: "tomato_early_blight", ai_confidence: 0.91,
      locality: "Moka", location_precision: "LOCALITY", idempotency_key: "submission-123",
    });

    expect(reply.ref).toBe("R-2026-000042");
    expect(send).toHaveBeenCalledWith("/api/farmer-reports", expect.objectContaining({
      method: "POST", headers: { "Idempotency-Key": "submission-123" },
    }));
    const body = send.mock.calls[0]?.[1]?.body as FormData;
    expect(body).toBeInstanceOf(FormData);
    expect(body.get("farmer_confirmed")).toBe("true");
    expect(body.get("photo")).toMatchObject({ name: "leaf.jpg", type: "image/jpeg", size: 4 });
    expect(body.get("location_precision")).toBe("LOCALITY");
    expect(body.get("locality")).toBe("Moka");
  });

  it("turns a failed reply into an ApiError with its status, never mock rows", async () => {
    const { createReportsClient, ApiError } = await import("./api");
    const send = vi.fn(async (_path: string, _init?: RequestInit) => new Response(JSON.stringify({ detail: "No." }), { status: 409 }));
    await expect(createReportsClient(send).reply("R-2026-000100", "x")).rejects.toMatchObject({ status: 409 });
    await expect(createReportsClient(send).list()).rejects.toBeInstanceOf(ApiError);
  });


});

describe("My Crops client (#167)", () => {
  it("uses the signed-in sender for listing, farm choices, profile creation and dated notes", async () => {
    const { createMyCropsClient } = await import("./api");
    const profile = {
      profile_id: 14, crop_id: "tomato", crop_name: "Tomato", nickname: "Back garden",
      locality: "Moka", date_added: "2026-12-02T09:15:00Z",
      farm_name: "North Farm", farm_locality: "Moka", notes: [],
    };
    const send = vi.fn(async (path: string, init?: RequestInit) => {
      if (path === "/api/my-crops" && !init?.method) {
        return new Response(JSON.stringify({ crops: [profile] }), { status: 200 });
      }
      if (path === "/api/farms") {
        return new Response(JSON.stringify({ farms: [{ farm_id: 8, name: "North Farm", locality: "Moka" }] }), { status: 200 });
      }
      if (path === "/api/my-crops") return new Response(JSON.stringify(profile), { status: 201 });
      return new Response(JSON.stringify({
        note_id: 91, profile_id: 14, note_text: "First flowers", noted_at: "2026-12-02T10:30:00Z",
      }), { status: 201 });
    });
    const client = createMyCropsClient(send);
    expect((await client.list())[0]?.profile_id).toBe(14);
    expect((await client.farms())[0]?.farm_id).toBe(8);
    await client.create({ crop_id: "tomato", nickname: "Back garden", farm_id: 8 });
    const note = await client.addNote(14, "First flowers");

    expect(note.note_text).toBe("First flowers");
    expect(send.mock.calls.map(([path]) => path)).toEqual([
      "/api/my-crops", "/api/farms", "/api/my-crops", "/api/my-crops/14/notes",
    ]);
    expect(send.mock.calls[2]?.[1]).toMatchObject({
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ crop_id: "tomato", nickname: "Back garden", farm_id: 8 }),
    });
    expect(send.mock.calls[3]?.[1]).toMatchObject({
      method: "POST", body: JSON.stringify({ note_text: "First flowers" }),
    });
  });

  it("surfaces an owner-scope failure rather than inventing crop records", async () => {
    const { createMyCropsClient, ApiError } = await import("./api");
    const send = vi.fn(async () => new Response(JSON.stringify({ detail: "Crop not found." }), { status: 404 }));
    await expect(createMyCropsClient(send).addNote(99, "Private")).rejects.toBeInstanceOf(ApiError);
  });
});


describe("regional environmental API (#171)", () => {
  it("loads only the public regional context endpoint without sending personal location data", async () => {
    const payload = {
      status: "UNAVAILABLE",
      context_label: "Regional context — not a field measurement",
      quality: "ESTIMATED",
      source: { id: "NASA_GPM_IMERG_EARLY" },
      coverage: { expected_days: 0, available_days: 0, completeness_pct: 0, missing_days: 0 },
      calendar: [],
      monthly_comparison: [],
    };
    const fetchMock = vi.fn(async () => new Response(JSON.stringify(payload), {
      status: 200, headers: { "Content-Type": "application/json" },
    }));
    vi.stubGlobal("fetch", fetchMock);
    await expect(fetchRegionalEnvironmentContext()).resolves.toMatchObject(payload);
    expect(fetchMock).toHaveBeenCalledWith("/api/environment/context", { cache: "no-store" });
  });
});
