import { afterEach, describe, expect, it, vi } from "vitest";
import { createFarmerFetch } from "./farmer-session";

const KEY = "0123456789abcdef0123456789abcdef";

afterEach(() => vi.unstubAllGlobals());

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status });

// A server that hands out token-1, token-2, ... and answers other requests with `statuses`.
function server(...statuses: number[]) {
  let tokens = 0;
  const fetchMock = vi.fn(async (input: string, _init?: RequestInit) =>
    input === "/api/farmer/session"
      ? json({ token: `token-${++tokens}`, expires_in: 86400 })
      : json({}, statuses.shift() ?? 200),
  );
  vi.stubGlobal("fetch", fetchMock);
  const sent = () => fetchMock.mock.calls.map(([path, init]) =>
    [path, new Headers(init?.headers).get("Authorization")]);
  return { fetchMock, sent };
}

describe("farmer requests", () => {
  it("sends the key in the body only and the token in the header", async () => {
    const { fetchMock, sent } = server();
    const farmerFetch = createFarmerFetch(async () => KEY);

    await farmerFetch("/api/reports", { headers: { "Idempotency-Key": "abc" } });

    expect(fetchMock.mock.calls[0]?.[1]).toMatchObject({
      method: "POST",
      cache: "no-store",
      body: JSON.stringify({ key: KEY }),
    });
    expect(sent()).toEqual([
      ["/api/farmer/session", null],
      ["/api/reports", "Bearer token-1"],
    ]);
    expect(new Headers(fetchMock.mock.calls[1]?.[1]?.headers).get("Idempotency-Key")).toBe("abc");
    expect(fetchMock.mock.calls[1]?.[1]).toMatchObject({ cache: "no-store" });
    expect(JSON.stringify(sent())).not.toContain(KEY);
  });

  it("asks for one token for requests started together and reuses it", async () => {
    const { sent } = server();
    const farmerFetch = createFarmerFetch(async () => KEY);

    await Promise.all([farmerFetch("/api/reports"), farmerFetch("/api/reports/1")]);
    await farmerFetch("/api/reports/2");

    expect(sent().filter(([path]) => path === "/api/farmer/session")).toHaveLength(1);
  });

  it("signs in again once after a 401 and repeats the request", async () => {
    const { sent } = server(401);
    const response = await createFarmerFetch(async () => KEY)("/api/reports");

    expect(response.status).toBe(200);
    expect(sent().map(([, header]) => header)).toEqual([
      null, "Bearer token-1", null, "Bearer token-2",
    ]);
  });

  it("does not loop when the new token is refused too", async () => {
    const { fetchMock } = server(401, 401);
    const response = await createFarmerFetch(async () => KEY)("/api/reports");

    expect(response.status).toBe(401);
    expect(fetchMock).toHaveBeenCalledTimes(4);
  });

  it("passes on another farmer's 404 without signing in again", async () => {
    const { fetchMock } = server(404);
    const response = await createFarmerFetch(async () => KEY)("/api/reports/9");

    expect(response.status).toBe(404);
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("reports the server's message when sign-in fails, then tries again", async () => {
    const fetchMock = vi.fn(async () =>
      json({ detail: "Farmer sign-in is not set up on this server." }, 503));
    vi.stubGlobal("fetch", fetchMock);
    const farmerFetch = createFarmerFetch(async () => KEY);

    await expect(farmerFetch("/api/reports")).rejects.toMatchObject({
      status: 503,
      message: "Farmer sign-in is not set up on this server.",
    });
    await expect(farmerFetch("/api/reports")).rejects.toMatchObject({ status: 503 });
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("sends nothing when the key can't be read", async () => {
    const { fetchMock } = server();
    const farmerFetch = createFarmerFetch(() => Promise.reject(new Error("blocked")));

    await expect(farmerFetch("/api/reports")).rejects.toThrow("blocked");
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
