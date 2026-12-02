import { afterEach, describe, expect, it, vi } from "vitest";
import { createMyFieldsClient } from "./api";

afterEach(() => vi.unstubAllGlobals());

describe("My Fields API client (#169)", () => {
  it("uses the authenticated sender for farm, field and history requests", async () => {
    const history = {
      crop_cycles: [], observations: [], activities: [], harvests: [],
      treatment_records: [{ treatment_record_id: 99 }],
    };
    const send = vi.fn(async (path: string, init?: RequestInit) => {
      const farmReply = {
        farm_id: 4, name: "North Farm", locality: "Moka", notes: null,
        created_at: "2026-12-02T10:00:00Z", updated_at: "2026-12-02T10:00:00Z",
      };
      const fieldReply = {
        field_id: 8, farm_id: 4, name: "North", locality: null, location_precision: "UNKNOWN",
        notes: null, created_at: "2026-12-02T10:00:00Z", updated_at: "2026-12-02T10:00:00Z",
      };
      const payload =
        path.endsWith("/history") ? history :
        path === "/api/farms" && init?.method === "POST" ? farmReply :
        path === "/api/farms" ? { farms: [farmReply] } :
        path === "/api/farms/4" ? farmReply :
        path === "/api/farms/4/fields" && init?.method === "POST" ? fieldReply :
        path === "/api/farms/4/fields" ? { fields: [fieldReply] } :
        path === "/api/fields/8" ? fieldReply :
        { detail: "Unexpected test request." };
      return new Response(JSON.stringify(payload), {
        status: 200, headers: { "Content-Type": "application/json" },
      });
    });
    const client = createMyFieldsClient(send);
    await client.farms();
    await client.farm(4);
    await client.fields(4);
    await client.createFarm({ name: "Home farm", locality: "Moka" });
    await client.createField(4, { name: "North", location_precision: "UNKNOWN" });
    await client.field(8);
    const result = await client.history(8);

    expect(send.mock.calls.map(([path]) => path)).toEqual([
      "/api/farms", "/api/farms/4", "/api/farms/4/fields", "/api/farms", "/api/farms/4/fields",
      "/api/fields/8", "/api/fields/8/history",
    ]);
    expect(send.mock.calls[3]?.[1]).toMatchObject({
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: "Home farm", locality: "Moka" }),
    });
    expect(send.mock.calls[4]?.[1]?.body).toBe(JSON.stringify({
      name: "North", location_precision: "UNKNOWN",
    }));
    expect(result).not.toHaveProperty("treatment_records");
  });

  it("surfaces unavailable and ownership errors without substituting records", async () => {
    const client = createMyFieldsClient(async () => new Response(
      JSON.stringify({ detail: "Farm or field not found." }),
      { status: 404, headers: { "Content-Type": "application/json" } },
    ));
    await expect(client.field(88)).rejects.toMatchObject({ status: 404 });
  });
  it("keeps database-unavailable responses as errors", async () => {
    const client = createMyFieldsClient(async () => new Response(
      JSON.stringify({ detail: "Farm records are unavailable until the database is connected." }),
      { status: 503, headers: { "Content-Type": "application/json" } },
    ));
    await expect(client.farms()).rejects.toMatchObject({ status: 503 });
  });
});
