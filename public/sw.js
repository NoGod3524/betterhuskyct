// BetterHuskyCT service worker: makes the app shell work offline.
//
// Strategy: navigations go network-first (so a new deploy is picked up straight
// away, with the cached shell as the offline fallback), while hashed build
// assets are cache-first because their URLs change whenever their content does.
// Bump CACHE_VERSION when this caching behaviour changes.
// v3 ties writes to the fetch event and confines reads and cleanup to this app.
const CACHE_VERSION = "huskypilot-v3";
const APP_CACHE_NAME = /^huskypilot-v\d+$/;
const APP_SHELL = "/";

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(CACHE_VERSION)
      .then((cache) => cache.addAll([APP_SHELL]))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((key) => APP_CACHE_NAME.test(key) && key !== CACHE_VERSION)
            .map((key) => caches.delete(key)),
        ),
      )
      .then(() => self.clients.claim()),
  );
});

async function cachedResponse(key) {
  try {
    return await (await caches.open(CACHE_VERSION)).match(key);
  } catch {
    return undefined;
  }
}

function keepResponse(event, key, loading) {
  event.waitUntil(loading.then((response) => {
    if (!response?.ok || response.redirected || /\bno-store\b/i.test(response.headers.get("cache-control") ?? "")) return;
    const copy = response.clone();
    return caches.open(CACHE_VERSION).then((cache) => cache.put(key, copy));
  }).catch(() => undefined));
}

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  // Calendar imports must always hit the network, never the cache.
  if (url.pathname === "/api" || url.pathname.startsWith("/api/")) return;

  // Each route is cached under its own path. They all used to be written to "/",
  // so offline, every route served whichever page was visited last — /plan's
  // HTML at /tasks — and a 500 page could become the shell. Only a real page is
  // kept; offline falls back to the route's own copy, then to the home page.
  if (request.mode === "navigate") {
    const key = url.pathname;
    const loading = fetch(request);
    keepResponse(event, key, loading);
    event.respondWith(
      loading.then(async (response) => response.status >= 500 ? (await cachedResponse(key)) ?? response : response)
        .catch(async () => (await cachedResponse(key)) ?? (await cachedResponse(APP_SHELL)) ??
          new Response("Offline. Reconnect to open BetterHuskyCT.", { status: 503 })),
    );
    return;
  }

  if (
    url.pathname.startsWith("/_next/static/") ||
    url.pathname.startsWith("/icons/")
  ) {
    const cached = cachedResponse(request);
    const loading = cached.then((hit) => hit ? null : fetch(request));
    keepResponse(event, request, loading);
    event.respondWith(cached.then((hit) => hit ?? loading));
  }
});

// Tapping a reminder should bring the app forward instead of opening a copy.
self.addEventListener("notificationclick", (event) => {
  event.notification.close();

  event.waitUntil(
    self.clients
      .matchAll({ type: "window", includeUncontrolled: true })
      .then((clients) => {
        const existing = clients.find((client) =>
          client.url.startsWith(self.registration.scope),
        );
        return existing ? existing.focus() : self.clients.openWindow("/");
      }),
  );
});
