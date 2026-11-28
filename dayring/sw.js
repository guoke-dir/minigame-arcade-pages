/* Zhouhuan offline shell. Bump CACHE_VERSION for every release. */
const CACHE_VERSION = "zhouhuan-v0.4.0";
const APP_SHELL = [
  "./",
  "./index.html",
  "./styles.css",
  "./legal.css",
  "./privacy.html",
  "./credits.html",
  "./manifest.webmanifest",
  "./icon.svg",
  "./icons/icon-192.png",
  "./icons/icon-512.png",
  "./icons/icon-maskable-512.png",
  "./icons/apple-touch-icon.png",
  "./store/og-cover.png",
  "./store/screenshots/mobile-game-390x844.png",
  "./store/screenshots/mobile-select-390x844.png",
  "./store/screenshots/mobile-gate-390x844.png",
  "./store/screenshots/mobile-linked-390x844.png",
  "./store/screenshots/desktop-game-1280x720.png",
  "./src/app.js",
  "./src/engine.js",
  "./src/levels.js",
  "./src/levels-extra.js",
  "./src/audio.js",
  "./src/i18n.js",
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(CACHE_VERSION)
      .then((cache) => cache.addAll(APP_SHELL))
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
            .filter(
              (key) =>
                (key.startsWith("zhouhuan-") || key.startsWith("dayring-")) &&
                key !== CACHE_VERSION,
            )
            .map((key) => caches.delete(key)),
        ),
      )
      .then(() => self.clients.claim()),
  );
});

self.addEventListener("message", (event) => {
  if (event.data?.type === "SKIP_WAITING") self.skipWaiting();
});

self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  if (request.mode === "navigate") {
    event.respondWith(
      fetch(request)
        .then((response) => {
          const copy = response.clone();
          caches.open(CACHE_VERSION).then((cache) => cache.put("./index.html", copy));
          return response;
        })
        .catch(() => caches.match("./index.html")),
    );
    return;
  }

  event.respondWith(
    caches.match(request).then((cached) => {
      if (cached) return cached;
      return fetch(request)
        .then((response) => {
          if (response.ok) {
            const copy = response.clone();
            caches.open(CACHE_VERSION).then((cache) => cache.put(request, copy));
          }
          return response;
        })
        .catch(() => new Response("Offline", { status: 503, headers: { "Content-Type": "text/plain" } }));
    }),
  );
});
