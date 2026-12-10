/* كرواسو — Service Worker
   استراتيجية network-first مع fallback للكاش، عشان التحديثات تظهر فوراً
   والتطبيق يفضل شغال أوفلاين بعد أول زيارة. */
const CACHE_NAME = "croassou-v7";
/* علامة بيكتبها التطبيق لو اكتشف إن العزل بيكسر الـworkers على الجهاز.
   لما تكون موجودة بنبطل نحط ترويسات العزل، فالمحرّك يشتغل بخيط واحد
   بدل ما يقف خالص. في كاش منفصل عشان تنظيف نسخ التطبيق مايمسحهاش. */
const COI_CACHE = "coi-flag";
const COI_FLAG = "./__coi_off__";

async function coiDisabled() {
  try {
    const cache = await caches.open(COI_CACHE);
    return !!(await cache.match(COI_FLAG));
  } catch (_) {
    return false;
  }
}

/* ترويسات «العزل بين الأصول» (Cross-Origin Isolation). من غيرها محرّك
   Phonon بيشتغل على خيط واحد بس، وده اللي بيخلي توليد أول كلمة ياخد
   وقت طويل على الأجهزة الضعيفة زي J6. بترويسات دي بيشتغل على 3 خيوط
   (أسرع 2-3 مرات). بنحطها هنا لأن الاستضافة الثابتة مش بتسمح نضيف
   ترويسات من عندنا. */
function isolate(response) {
  if (!response) return response;
  try {
    const headers = new Headers(response.headers);
    headers.set("Cross-Origin-Opener-Policy", "same-origin");
    headers.set("Cross-Origin-Embedder-Policy", "credentialless");
    return new Response(response.body, {
      status: response.status,
      statusText: response.statusText,
      headers
    });
  } catch (_) {
    return response;
  }
}

/* العكس: استضافة بتحط الترويسات دي بنفسها. لو الجهاز عرفنا إن العزل
   بيكسره، لازم نشيلها من الرد نفسه — مش كفاية إننا مبضيفهاش. */
function stripIsolation(response) {
  if (!response) return response;
  try {
    const headers = new Headers(response.headers);
    headers.delete("Cross-Origin-Opener-Policy");
    headers.delete("Cross-Origin-Embedder-Policy");
    headers.delete("Cross-Origin-Resource-Policy");
    return new Response(response.body, {
      status: response.status,
      statusText: response.statusText,
      headers
    });
  } catch (_) {
    return response;
  }
}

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

  // صفحة التطبيق نفسها: لازم تترجع بترويسات العزل عشان المحرّك يستخدم خيوط.
  if (request.mode === "navigate") {
    event.respondWith(
      coiDisabled().then((off) => {
        const wrap = (response) => (off ? stripIsolation(response) : isolate(response));
        return fetch(request)
          .then((response) => {
            if (response && response.ok) {
              const copy = response.clone();
              caches.open(CACHE_NAME).then((cache) => cache.put(request, copy)).catch(() => {});
            }
            return wrap(response);
          })
          .catch(() => caches.match(request).then((cached) => {
            if (cached) return wrap(cached);
            return caches.match("./index.html").then((fallback) => wrap(fallback || Response.error()));
          }));
      })
    );
    return;
  }

  // محرّك Phonon (JS + WASM) ثابت: من الشبكة الأول عشان أي ملف قديم أو
  // ناقص في الكاش مايقعدش يكسر الصوت للأبد، والكاش احتياطي أوفلاين.
  if (url.pathname.includes("/vendor/phonon/")) {
    event.respondWith(
      fetch(request)
        .then((response) => {
          if (response && response.ok) {
            const copy = response.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(request, copy)).catch(() => {});
          }
          return response;
        })
        .catch(() => caches.match(request).then((cached) => cached || Response.error()))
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
