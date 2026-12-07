/* كرواسو — Service Worker
   استراتيجية network-first مع fallback للكاش، عشان التحديثات تظهر فوراً
   والتطبيق يفضل شغال أوفلاين بعد أول زيارة. */
const CACHE_NAME = "croassou-v4";
const ASSETS = [
  "./",
  "./index.html",
  "./css/styles.css",
  "./js/data.js",
  "./js/audio.js",
  "./js/phonon-engine.js",
  "./js/app.js",
  "./assets/icon.svg",
  "./assets/icon-180.png",
  "./assets/icon-192.png",
  "./assets/icon-512.png",
  "./assets/mascot.svg",
  "./manifest.webmanifest"
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then((cache) => cache.addAll(ASSETS))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys()
      // بنمسح نسخ التطبيق القديمة بس — كاش موديل Phonon (phonon-tts-v1)
      // يقعد مكانه عشان المستخدم مايحمّلش 75 ميجا تاني مع كل تحديث.
      .then((keys) => Promise.all(
        keys.filter((key) => key.startsWith("croassou-") && key !== CACHE_NAME).map((key) => caches.delete(key))
      ))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  // محرّك Phonon (JS + WASM) ثابت: cache-first عشان مايتحمّلش كل مرة.
  if (url.pathname.includes("/vendor/phonon/")) {
    event.respondWith(
      caches.match(request).then((cached) => cached || fetch(request).then((response) => {
        if (response && response.ok) {
          const copy = response.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(request, copy)).catch(() => {});
        }
        return response;
      }))
    );
    return;
  }

  event.respondWith(
    fetch(request)
      .then((response) => {
        if (response && response.ok) {
          const copy = response.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(request, copy)).catch(() => {});
        }
        return response;
      })
      .catch(() => caches.match(request).then((cached) => {
        if (cached) return cached;
        if (request.mode === "navigate") return caches.match("./index.html");
        return Response.error();
      }))
  );
});
