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
  readonly location: Location;
  readonly clients: { claim(): Promise<void> };
  skipWaiting(): Promise<void>;
  addEventListener(type: "install" | "activate", listener: (event: ExtendableEventLike) => void): void;
  addEventListener(type: "fetch", listener: (event: FetchEventLike) => void): void;
}

const serviceWorker = globalThis as unknown as ServiceWorkerScopeLike;
const CACHE_PREFIX = "crop-helper-shell-";
const CACHE_NAME = `${CACHE_PREFIX}${CACHE_VERSION}`;
const precachePaths = new Set(
  PRECACHE_URLS.map((url) => new URL(url, serviceWorker.location.origin).pathname),
);

function isApiRequest(request: Request): boolean {
  const url = new URL(request.url);
  return url.origin === serviceWorker.location.origin && isApiPath(url.pathname);
}

serviceWorker.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then((cache) => cache.addAll(PRECACHE_URLS))
      .then(() => serviceWorker.skipWaiting()),
  );
});

serviceWorker.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((names) =>
        Promise.all(
          names
            .filter((name) => name.startsWith(CACHE_PREFIX) && name !== CACHE_NAME)
            .map((name) => caches.delete(name)),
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
      fetch(request).catch(async () => {
        const shell = await caches.match("/");
        return shell ?? new Response("The app is unavailable offline.", { status: 503 });
      }),
    );
    return;
  }

  if (precachePaths.has(url.pathname)) {
    event.respondWith(
      caches.match(request, { ignoreSearch: true }).then((cached) => cached ?? fetch(request)),
    );
  }
});

export {};
