import { isApiPath } from "./sw-policy";

declare const PRECACHE_URLS: readonly string[];
declare const CACHE_VERSION: string;

interface ExtendableEventLike extends Event {
  waitUntil(promise: Promise<unknown>): void;
}

interface FetchEventLike extends ExtendableEventLike {
  readonly request: Request;
  respondWith(response: Promise<Response>): void;
}

interface ServiceWorkerScopeLike {
  readonly location: { readonly origin: string };
  readonly clients: { claim(): Promise<void> };
  skipWaiting(): Promise<void>;
  addEventListener(type: "install" | "activate", listener: (event: ExtendableEventLike) => void): void;
  addEventListener(type: "fetch", listener: (event: FetchEventLike) => void): void;
}

const CACHE_PREFIX = "crop-helper-shell-";

interface CacheStorageLike {
  open(name: string): Promise<{ addAll(requests: readonly string[]): Promise<void> }>;
  keys(): Promise<string[]>;
  delete(name: string): Promise<boolean>;
  match(request: RequestInfo | URL, options?: CacheQueryOptions): Promise<Response | undefined>;
}

export interface ServiceWorkerRuntime {
  serviceWorker: ServiceWorkerScopeLike;
  cacheStorage: CacheStorageLike;
  fetcher: typeof fetch;
  precacheUrls: readonly string[];
  cacheVersion: string;
}

export function registerServiceWorkerRuntime({
  serviceWorker,
  cacheStorage,
  fetcher,
  precacheUrls,
  cacheVersion,
}: ServiceWorkerRuntime): void {
  const cacheName = `${CACHE_PREFIX}${cacheVersion}`;
  const precachePaths = new Set(
    precacheUrls.map((url) => new URL(url, serviceWorker.location.origin).pathname),
  );

  function isApiRequest(request: Request): boolean {
    const url = new URL(request.url);
    return url.origin === serviceWorker.location.origin && isApiPath(url.pathname);
  }

  serviceWorker.addEventListener("install", (event) => {
    event.waitUntil(
      cacheStorage
        .open(cacheName)
        .then((cache) => cache.addAll(precacheUrls))
        .then(() => serviceWorker.skipWaiting()),
    );
  });

  serviceWorker.addEventListener("activate", (event) => {
    event.waitUntil(
      cacheStorage
        .keys()
        .then((names) =>
          Promise.all(
            names
              .filter((name) => name.startsWith(CACHE_PREFIX) && name !== cacheName)
              .map((name) => cacheStorage.delete(name)),
          ),
        )
        .then(() => serviceWorker.clients.claim()),
    );
  });

  serviceWorker.addEventListener("fetch", (event) => {
    const { request } = event;
    if (request.method !== "GET" || isApiRequest(request)) return;

    const url = new URL(request.url);
    if (url.origin !== serviceWorker.location.origin) return;

    if (request.mode === "navigate") {
      event.respondWith(
        fetcher(request).catch(async () => {
          const shell = await cacheStorage.match("/");
          return shell ?? new Response("The app is unavailable offline.", { status: 503 });
        }),
      );
      return;
    }

    if (precachePaths.has(url.pathname)) {
      event.respondWith(
        cacheStorage
          .match(request, { ignoreSearch: true })
          .then((cached) => cached ?? fetcher(request)),
      );
    }
  });
}

if (typeof PRECACHE_URLS !== "undefined" && typeof CACHE_VERSION !== "undefined") {
  registerServiceWorkerRuntime({
    serviceWorker: globalThis as unknown as ServiceWorkerScopeLike,
    cacheStorage: caches,
    fetcher: fetch,
    precacheUrls: PRECACHE_URLS,
    cacheVersion: CACHE_VERSION,
  });
}

export {};
