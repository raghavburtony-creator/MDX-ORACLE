import { describe, expect, it, vi } from "vitest";
import { registerServiceWorkerRuntime, type ServiceWorkerRuntime } from "./sw";

type Listener = (event: never) => void;

describe("service worker runtime", () => {
  it("precaches, replaces old shells, falls back offline, and bypasses APIs", async () => {
    const listeners = new Map<string, Listener>();
    const addAll = vi.fn().mockResolvedValue(undefined);
    const skipWaiting = vi.fn().mockResolvedValue(undefined);
    const claim = vi.fn().mockResolvedValue(undefined);
    const deleteCache = vi.fn().mockResolvedValue(true);
    const shell = new Response("shell");
    const match = vi.fn().mockResolvedValue(shell);
    const fetcher = vi.fn().mockRejectedValue(new Error("offline"));
    const serviceWorker = {
      location: { origin: "https://crop.example" },
      clients: { claim },
      skipWaiting,
      addEventListener: vi.fn((type: string, listener: Listener) => listeners.set(type, listener)),
    };
    const cacheStorage = {
      open: vi.fn().mockResolvedValue({ addAll }),
      keys: vi
        .fn()
        .mockResolvedValue(["crop-helper-shell-old", "crop-helper-shell-current", "other-cache"]),
      delete: deleteCache,
      match,
    };

    registerServiceWorkerRuntime({
      serviceWorker,
      cacheStorage,
      fetcher,
      precacheUrls: ["/", "/assets/app.js"],
      cacheVersion: "current",
    } as unknown as ServiceWorkerRuntime);

    let installPromise: Promise<unknown> | undefined;
    listeners.get("install")?.({
      waitUntil: (promise: Promise<unknown>) => {
        installPromise = promise;
      },
    } as never);
    await installPromise;
    expect(cacheStorage.open).toHaveBeenCalledWith("crop-helper-shell-current");
    expect(addAll).toHaveBeenCalledWith(["/", "/assets/app.js"]);
    expect(skipWaiting).toHaveBeenCalledOnce();

    let activatePromise: Promise<unknown> | undefined;
    listeners.get("activate")?.({
      waitUntil: (promise: Promise<unknown>) => {
        activatePromise = promise;
      },
    } as never);
    await activatePromise;
    expect(deleteCache).toHaveBeenCalledOnce();
    expect(deleteCache).toHaveBeenCalledWith("crop-helper-shell-old");
    expect(claim).toHaveBeenCalledOnce();

    const apiRespondWith = vi.fn();
    listeners.get("fetch")?.({
      request: { method: "GET", mode: "cors", url: "https://crop.example/api/recommend" },
      respondWith: apiRespondWith,
    } as never);
    expect(apiRespondWith).not.toHaveBeenCalled();
    expect(fetcher).not.toHaveBeenCalled();

    let navigationResponse: Promise<Response> | undefined;
    listeners.get("fetch")?.({
      request: { method: "GET", mode: "navigate", url: "https://crop.example/result" },
      respondWith: (response: Promise<Response>) => {
        navigationResponse = response;
      },
    } as never);
    await expect(navigationResponse).resolves.toBe(shell);
    expect(match).toHaveBeenCalledWith("/");
  });
});
