// Requests to farmer routes (#77, A8): the phone's key buys a FARMER token, and the token goes
// in the Authorization header. The token is kept in memory only. Never log the key or token.

import { ApiError } from "./api";
import { getFarmerKey } from "./storage/farmer-key";

export type FarmerFetch = (path: `/api/${string}`, init?: RequestInit) => Promise<Response>;

export function createFarmerFetch(readKey: () => Promise<string> = getFarmerKey): FarmerFetch {
  // One shared promise, so requests started together ask for one token.
  let session: Promise<string> | null = null;

  async function signIn(): Promise<string> {
    const key = await readKey();
    const response = await fetch("/api/farmer/session", {
      method: "POST",
      cache: "no-store",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ key }), // the body only: a URL ends up in the server's log
    });
    const reply = (await response.json().catch(() => null)) as
      | { token?: unknown; detail?: unknown }
      | null;
    if (response.ok && typeof reply?.token === "string") return reply.token;
    const detail = typeof reply?.detail === "string" ? reply.detail : null;
    throw new ApiError(detail ?? "The request could not be completed.", response.status);
  }

  function currentSession(): Promise<string> {
    if (session) return session;
    const started = signIn();
    session = started;
    // A failed sign-in is not remembered: the next request tries again.
    started.catch(() => {
      if (session === started) session = null;
    });
    return started;
  }

  // A 401 sends the request again, so `init.body` must be replayable (a string or FormData,
  // not a stream).
  async function send(path: string, init: RequestInit, token: string): Promise<Response> {
    const headers = new Headers(init.headers);
    headers.set("Authorization", `Bearer ${token}`);
    return fetch(path, { ...init, headers, cache: "no-store" });
  }

  return async (path, init = {}) => {
    const used = currentSession();
    const response = await send(path, init, await used);
    if (response.status !== 401) return response;
    // The token expired (24 hours) or the server's signing key changed: sign in again, once.
    if (session === used) session = null;
    return send(path, init, await currentSession());
  };
}
