/*
 * App-shell service worker: installability + offline page only.
 * Caches nothing but same-origin static build assets, icons and the offline page.
 * Never cached: page HTML (may carry signed-in state), server functions / API calls,
 * Supabase, Mapbox or any other cross-origin request, and any URL with a query string
 * (signed URLs, tokens). Bump VERSION to drop old caches.
 */
const VERSION = "v1";
const CACHE = `static-${VERSION}`;
const OFFLINE_URL = "/offline.html";
const PRECACHE = [OFFLINE_URL, "/icons/icon-192.png", "/icons/icon-512.png", "/favicon.ico"];
const STATIC_PATH = /^\/(assets|icons)\/|\.(?:js|css|woff2?|ttf|png|jpe?g|webp|svg|ico)$/i;
const NEVER_PATH = /^\/(_serverFn|api|auth|app|host|admin|onboarding)(\/|$)/;

self.addEventListener("install", (event) => {
  event.waitUntil(caches.open(CACHE).then((cache) => cache.addAll(PRECACHE)).then(() => self.skipWaiting()));
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

function isCacheableAsset(url) {
  return url.origin === self.location.origin && !url.search && !NEVER_PATH.test(url.pathname) && STATIC_PATH.test(url.pathname);
}

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;
  const url = new URL(request.url);

  // Pages always come from the network; show the offline page only when it is unreachable.
  if (request.mode === "navigate") {
    event.respondWith(fetch(request).catch(() => caches.match(OFFLINE_URL)));
    return;
  }

  if (!isCacheableAsset(url)) return;

  event.respondWith(
    caches.match(request).then((hit) => {
      if (hit) return hit;
      return fetch(request).then((response) => {
        const cacheControl = response.headers.get("cache-control") || "";
        if (response.ok && response.type === "basic" && !/no-store|private/i.test(cacheControl)) {
          const copy = response.clone();
          void caches.open(CACHE).then((cache) => cache.put(request, copy));
        }
        return response;
      });
    }),
  );
});
