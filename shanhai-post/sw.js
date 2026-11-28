const CACHE_NAME = "shanhai-post-slice-v29";
const APP_SHELL = [
  "./",
  "./index.html",
  "./styles.css?v=29",
  "./manifest.webmanifest",
  "./assets/icon.svg",
  "./src/boot.js?v=29",
  "./src/main.js?v=29",
  "./src/audio.js?v=29",
  "./src/data.js?v=29",
  "./src/engine.js?v=29",
  "./src/map.js?v=29",
  "./src/storage.js?v=29",
  "./assets/map-diorama.webp",
  "./assets/station-model.webp",
  "./assets/station-model-s2.webp",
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
            .filter((key) => key !== CACHE_NAME)
            .map((key) => caches.delete(key)),
        ),
      )
      .then(() => self.clients.claim()),
  );
});

self.addEventListener("fetch", (event) => {
  if (event.request.method !== "GET") return;
  const url = new URL(event.request.url);
  if (url.origin !== self.location.origin) return;

  const networkFirst =
    event.request.mode === "navigate" ||
    event.request.destination === "script" ||
    event.request.destination === "style";

  if (networkFirst) {
    event.respondWith(
      fetch(event.request)
        .then((response) => {
          if (response?.status === 200) {
            const copy = response.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(event.request, copy));
          }
          return response;
        })
        .catch(async () => {
          const cached = await caches.match(event.request);
          if (cached) return cached;
          if (event.request.mode === "navigate") {
            return caches.match("./index.html");
          }
          return Response.error();
        }),
    );
    return;
  }

  event.respondWith(
    caches.match(event.request).then((cached) => {
      if (cached) return cached;
      return fetch(event.request).then((response) => {
        if (!response || response.status !== 200) return response;
        const copy = response.clone();
        caches.open(CACHE_NAME).then((cache) => cache.put(event.request, copy));
        return response;
      });
    }),
  );
});
