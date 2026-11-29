const CACHE_NAME = "zero-switchboard-0.9.2";
const APP_SHELL = [
  "./",
  "./index.html",
  "./styles.css",
  "./privacy.html",
  "./support.html",
  "./manifest.webmanifest",
  "./assets/icon-192.png",
  "./assets/icon-512.png",
  "./assets/icon-maskable-512.png",
  "./assets/apple-touch-icon.png",
  "./src/app.js",
  "./src/ads.js",
  "./src/audio.js",
  "./src/engine.js",
  "./src/story-act2.js",
  "./src/story-act3.js",
  "./src/diagnostics.js",
  "./src/recovery.js",
  "./src/playtest.js",
  "./src/playtest-review.js",
  "./src/save-backup.js",
  "./src/release-config.js",
  "./src/privacy.js",
  "./src/support.js",
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(CACHE_NAME)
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
            .filter((key) => key.startsWith("zero-switchboard-") && key !== CACHE_NAME)
            .map((key) => caches.delete(key)),
        ),
      )
      .then(() => self.clients.claim()),
  );
});

self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  if (url.pathname === new URL("./sw.js", self.location.href).pathname) return;

  if (request.mode === "navigate") {
    const fallback =
      url.pathname.endsWith("/privacy.html") ? "./privacy.html" : "./index.html";
    event.respondWith(
      fetch(request)
        .then((response) => {
          const copy = response.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(request, copy));
          return response;
        })
        .catch(() => caches.match(fallback)),
    );
    return;
  }

  event.respondWith(
    caches.match(request).then((cached) => {
      const network = fetch(request)
        .then((response) => {
          if (response.ok) {
            const copy = response.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(request, copy));
          }
          return response;
        })
        .catch(() => cached);
      return cached || network;
    }),
  );
});
