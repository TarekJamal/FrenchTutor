/* =========================================================
   كرواسو — محرّك Phonon TTS
   نطق فرنسي حقيقي داخل المتصفح (WASM / WebGPU) بدون سيرفر.
   المحرّك نفسه (phonon-tts) مستضاف محلياً في vendor/phonon.
   الموديل (Phonon 40M Multilingual) يُحمّل مرة واحدة ويُخزّن
   في Cache API، ثم يعمل أوفلاين.
   الترخيص: CC BY-NC 4.0 (غير تجاري) — راجع README.
   ========================================================= */

window.PhononEngine = (() => {
  "use strict";

  /* ---------- إعدادات الموديل ---------- */
  // نسخة مثبّتة (commit) حتى لا تتغيّر الملفات تحت أقدامنا.
  const MODEL_REPO = "empyrealworks/Phonon-40M-multilingual";
  const MODEL_REV = "9eedfd90e9a06a2e4a47dc57473b2997f155c005";
  const MODEL_BASE = `https://huggingface.co/${MODEL_REPO}/resolve/${MODEL_REV}/`;

  const VOICE_REPO = "gradium/phonon-voices";
  const VOICE_REV = "0ee17205f254b5abc43b266c8a0f215565c352f7";
  const VOICE_BASE = `https://huggingface.co/${VOICE_REPO}/resolve/${VOICE_REV}/`;

  const CACHE_NAME = "phonon-tts-v1";

  const FILES = {
    config: { url: MODEL_BASE + "config.json", size: 4674, label: "الإعدادات" },
    tokenizer: { url: MODEL_BASE + "tokenizer.json", size: 277749, label: "المفردات" },
    weights: { url: MODEL_BASE + "model.q8.gguf", size: 74553568, label: "الموديل" }
  };

  // أصوات فرنسية جاهزة (Apache 2.0) — تُحمّل عند الاختيار فقط.
  const VOICES = [
    { name: "Noémie", id: "FXxJ9mANRq6BCTX5", gender: "أنثى", note: "باريسية شابة، دافئة ومرحة" },
    { name: "Coralie", id: "ZeSg853xFACESHHI", gender: "أنثى", note: "شابة، خفيفة وودودة" },
    { name: "Maëlys", id: "s048cR1l2Jmu4k3B", gender: "أنثى", note: "شابة، حيوية ومشجّعة" },
    { name: "Solène", id: "YhIHaAfQ0cQPDV9R", gender: "أنثى", note: "شابة، مشرقة ومتحمسة" },
    { name: "Lilou", id: "4iKxBtHBRzr1YOph", gender: "أنثى", note: "شابة، رقيقة ومرحة" },
    { name: "Tiphaine", id: "0fvH6XAKvA748v2v", gender: "أنثى", note: "نبرة منخفضة وواضحة" },
    { name: "Orianne", id: "TUk4X11S6UytB3G6", gender: "أنثى", note: "هادئة وواضحة" },
    { name: "Ninon", id: "qtPlUYAZ4EJDuWMm", gender: "أنثى", note: "متوسطة النبرة مع لمسة فكاهة" },
    { name: "Hélène", id: "Vvakv7iWZCUrBooR", gender: "أنثى", note: "عميقة وواضحة، مناسبة للمبتدئين" },
    { name: "Augustin", id: "Tek4tJXiX6_yvXq7", gender: "ذكر", note: "حيوي وفضولي" },
    { name: "Jules", id: "YKeBw3OV1RgpdhLh", gender: "ذكر", note: "معبّر وودود" },
    { name: "Baptiste", id: "rqqeErpASHVQXHDd", gender: "ذكر", note: "حيوي ومرح" },
    { name: "Lucien", id: "LIv4NaG8ay4Mhqtd", gender: "ذكر", note: "هادئ ومتّزن" },
    { name: "Arnaud", id: "aXMVwiUhITMrwPzd", gender: "ذكر", note: "صوت منخفض وحازم" },
    { name: "Marius", id: "biuhvu17TxVKOcyy", gender: "ذكر", note: "واثق وحيوي" }
  ];
  const VOICES_BY_NAME = new Map(VOICES.map((v) => [v.name, v]));

  /* ---------- الحالة ---------- */
  const listeners = [];
  const status = {
    state: "idle", // idle | checking | loading | starting | ready | error | unsupported
    percent: 0,
    loaded: 0,
    total: 0,
    file: "",
    cached: false,
    error: "",
    device: "",
    threads: 0
  };

  let enabled = true;
  let voiceName = VOICES[0].name;
  let tts = null;
  let loading = null;
  let lastError = null;

  let ctx = null;
  let seq = 0;
  let controller = null;
  let sources = [];
  let pendingEnd = null;

  /* ---------- كاش النطق ----------
     الصوت المتولّد يُحفظ حسب (الصوت + النص) عشان الكلمات المتكررة
     تشتغل فوراً من غير إعادة توليد. الحد الأعلى ≈13 ميجا. */
  const pcmCache = new Map();
  let pcmCacheSamples = 0;
  const PCM_CACHE_MAX_SAMPLES = 3.2e6;
  const PCM_CACHE_MAX_TEXT = 200;

  function rememberPcm(key, pcm) {
    if (pcmCache.has(key) || pcm.length > PCM_CACHE_MAX_SAMPLES) return;
    pcmCache.set(key, pcm);
    pcmCacheSamples += pcm.length;
    for (const [k, v] of pcmCache) {
      if (pcmCacheSamples <= PCM_CACHE_MAX_SAMPLES) break;
      pcmCache.delete(k);
      pcmCacheSamples -= v.length;
    }
  }

  function clearPcmCache() {
    pcmCache.clear();
    pcmCacheSamples = 0;
  }

  /* ---------- أدوات ---------- */
  const clamp = (n, min, max) => Math.min(max, Math.max(min, n));
  const mb = (bytes) => (bytes / 1e6).toFixed(1);

  function emit() {
    listeners.forEach((fn) => {
      try { fn(Object.assign({}, status)); } catch (_) { /* تجاهل */ }
    });
  }

  function setStatus(patch) {
    Object.assign(status, patch);
    emit();
  }

  function voiceFile(name) {
    const v = VOICES_BY_NAME.get(name) || VOICES[0];
    return { name: v.name, url: VOICE_BASE + "voices/" + v.id + ".safetensors", size: 256136 };
  }

  function spec() {
    const voices = {};
    VOICES.forEach((v) => { voices[v.name] = VOICE_BASE + "voices/" + v.id + ".safetensors"; });
    return {
      config: FILES.config.url,
      tokenizer: FILES.tokenizer.url,
      weights: { q8: FILES.weights.url },
      voices,
      defaultVoice: voiceName
    };
  }

  function requiredFiles() {
    const v = voiceFile(voiceName);
    return [
      Object.assign({ key: "config" }, FILES.config),
      Object.assign({ key: "tokenizer" }, FILES.tokenizer),
      Object.assign({ key: "weights" }, FILES.weights),
      { key: "voice:" + v.name, url: v.url, size: v.size, label: "الصوت" }
    ];
  }

  /* ---------- دعم المتصفح ---------- */
  function hasSimd() {
    // وحدة wasm صغيرة تختبر تعليمات SIMD.
    try {
      return WebAssembly.validate(new Uint8Array([
        0, 97, 115, 109, 1, 0, 0, 0, 1, 5, 1, 96, 0, 1, 123,
        3, 2, 1, 0, 10, 10, 1, 8, 0, 65, 0, 253, 15, 253, 98, 11
      ]));
    } catch (_) {
      return false;
    }
  }

  function isSupported() {
    if (typeof window === "undefined") return false;
    if (typeof WebAssembly !== "object" || typeof Worker === "undefined") return false;
    if (!hasSimd()) return false;
    if (typeof caches === "undefined") return false;
    const proto = window.location.protocol;
    if (proto !== "http:" && proto !== "https:") return false;
    return true;
  }

  function unsupportedReason() {    if (typeof WebAssembly !== "object") return "المتصفح لا يدعم WebAssembly.";
    if (!hasSimd()) return "المتصفح لا يدعم WebAssembly SIMD.";
    if (typeof Worker === "undefined") return "المتصفح لا يدعم Web Workers.";
    if (typeof caches === "undefined") return "المتصفح لا يدعم التخزين المؤقت (Cache API).";
    if (!/^https?:$/.test(window.location.protocol)) {
      return "لازم تشغّل التطبيق من سيرفر محلي (مثال: node serve.js) بدل فتح الملف مباشرة.";
    }
    return "";
  }

  function friendlyError(message) {
    const m = String(message || "");
    if (/quota|storage|space|exceed/i.test(m)) return "مساحة التخزين على الجهاز مش كفاية. محتاج حوالي 80 ميجا فاضية.";
    if (/Failed to fetch|NetworkError|Load failed|network|fetch/i.test(m)) return "تعذّر الوصول لملفات الصوت. اطمن على الإنترنت وجرّب تاني.";
    if (/WebAssembly|SIMD|Worker|module/i.test(m)) return "المتصفح مش قادر يشغّل محرّك الصوت. جرّب Chrome أو Edge.";
    if (/HTTP 4\d\d/.test(m)) return "ملفات الموديل مش متاحة دلوقتي. جرّب تاني بعد شوي.";
    if (/memory|allocation/i.test(m)) return "الذاكرة مش كفاية لتشغيل الموديل. جرّب تقفل تابات تانية.";
    return "تعذّر تشغيل محرّك الصوت. جرّب تاني.";
  }

  /* ---------- التخزين المؤقت ---------- */
  async function openStore() {
    try { return await caches.open(CACHE_NAME); } catch (_) { return null; }
  }

  async function cachedBytes() {
    const store = await openStore();
    if (!store) return { complete: false, bytes: 0, missing: requiredFiles() };
    let bytes = 0;
    const missing = [];
    for (const file of requiredFiles()) {
      const hit = await store.match(file.url).catch(() => null);
      if (hit) bytes += Number(hit.headers.get("content-length")) || file.size;
      else missing.push(file);
    }
    return { complete: missing.length === 0, bytes, missing };
  }

  async function prefetch(files) {
    const store = await openStore();
    const total = files.reduce((sum, f) => sum + f.size, 0);
    let done = 0;

    for (const file of files) {
      if (store) {
        const hit = await store.match(file.url).catch(() => null);
        if (hit) {
          done += file.size;
          setStatus({ percent: total ? done / total : 0, loaded: done, total, file: file.label, cached: true });
          continue;
        }
      }

      const response = await fetch(file.url, { mode: "cors", credentials: "omit" });
      if (!response.ok) {
        throw new Error(`تعذّر تحميل ${file.label} (HTTP ${response.status})`);
      }

      const declared = Number(response.headers.get("content-length")) || file.size;
      const buffer = await readWithProgress(response, file, done, total, declared);
      done += buffer.byteLength;
      setStatus({ percent: total ? done / total : 0, loaded: done, total, file: file.label, cached: false });

      if (store) {
        try {
          await store.put(file.url, new Response(buffer, {
            headers: {
              "content-length": String(buffer.byteLength),
              "content-type": "application/octet-stream"
            }
          }));
        } catch (err) {
          // امتلاء المساحة ليس قاتلاً: الموديل يشتغل في الجلسة الحالية.
          console.warn("[phonon] تعذّر تخزين الموديل مؤقتاً:", err);
        }
      }
    }
  }

  async function readWithProgress(response, file, doneBefore, total, declared) {
    if (!response.body) {
      const all = new Uint8Array(await response.arrayBuffer());
      return all;
    }
    const reader = response.body.getReader();
    let out = new Uint8Array(declared || 0);
    let loaded = 0;
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      if (loaded + value.length > out.length) {
        const grown = new Uint8Array(Math.max(out.length * 2, loaded + value.length));
        grown.set(out.subarray(0, loaded));
        out = grown;
      }
      out.set(value, loaded);
      loaded += value.length;
      setStatus({
        percent: total ? (doneBefore + loaded) / total : 0,
        loaded: doneBefore + loaded,
        total,
        file: file.label,
        cached: false
      });
    }
    return loaded === out.length ? out : out.slice(0, loaded);
  }

  /* ---------- التحميل ---------- */
  async function init() {
    if (tts) return true;
    if (loading) return loading;

    if (!isSupported()) {
      const reason = unsupportedReason();
      lastError = reason;
      setStatus({ state: "unsupported", error: reason });
      throw new Error(reason);
    }

    loading = (async () => {
      lastError = null;
      setStatus({ state: "checking", percent: 0, loaded: 0, total: 0, error: "" });
      try {
        const cached = await cachedBytes();
        if (cached.complete) {
          setStatus({ percent: 1, loaded: cached.bytes, total: cached.bytes, file: "من الذاكرة", cached: true });
        } else {
          setStatus({ state: "loading", percent: 0, loaded: 0, total: cached.bytes + cached.missing.reduce((s, f) => s + f.size, 0) });
          await prefetch(cached.missing);
        }

        setStatus({ state: "starting", percent: 1 });
        const { PhononTTS } = await import("../vendor/phonon/index.js");
        const instance = await PhononTTS.load({
          lang: "fr",
          device: "auto",
          rewrites: "default",
          cache: true,
          model: spec()
        });

        tts = instance;
        setStatus({
          state: "ready",
          percent: 1,
          error: "",
          device: instance.device || "cpu",
          threads: instance.threads || 1
        });
        return true;
      } catch (err) {
        lastError = (err && err.message) || String(err);
        tts = null;
        setStatus({ state: "error", error: lastError });
        throw err;
      } finally {
        loading = null;
      }
    })();

    return loading;
  }

  /* ---------- التشغيل ---------- */
  function ensureContext() {
    if (ctx) {
      if (ctx.state === "suspended") { try { ctx.resume(); } catch (_) { /* تجاهل */ } }
      return ctx;
    }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    try { ctx = new AC(); } catch (_) { return null; }
    return ctx;
  }

  function stop() {
    seq++;
    if (controller) {
      try { controller.abort(); } catch (_) { /* تجاهل */ }
      controller = null;
    }
    const list = sources;
    sources = [];
    list.forEach((src) => {
      try { src.stop(); } catch (_) { /* تجاهل */ }
      try { src.disconnect(); } catch (_) { /* تجاهل */ }
    });
    pendingEnd = null;
  }

  function canSpeak() {
    return enabled && !!tts && status.state === "ready";
  }

  // يُستدعى من أول لمسة/ضغطة مفتاح عشان نفتح AudioContext على الموبايل والتابلت.
  function prime() {
    const audio = ensureContext();
    if (audio && audio.state === "suspended") {
      try { audio.resume(); } catch (_) { /* تجاهل */ }
    }
  }

  async function speak(text, opts) {
    if (!text || !canSpeak()) return false;
    const options = opts || {};
    const rate = clamp(options.rate == null ? 1 : options.rate, 0.7, 1.25);
    const audio = ensureContext();
    if (!audio) {
      if (typeof options.onerror === "function") options.onerror();
      return false;
    }

    stop();
    const mine = ++seq;
    pendingEnd = typeof options.onend === "function" ? options.onend : null;
    controller = new AbortController();

    const key = voiceName + "\u0000" + String(text);
    const sampleRate = tts.sampleRate || 24000;

    try {
      // نجمع النطق بالكامل (أو نجيبه من الكاش) ونشغّله كمقطع واحد.
      // ده يمنع الفجوات والتقطيع على الأجهزة البطيئة، خاصة التابلت.
      let pcm = pcmCache.get(key);

      if (!pcm) {
        const parts = [];
        let total = 0;
        for await (const chunk of tts.stream(String(text), {
          voice: voiceName,
          signal: controller.signal
        })) {
          if (mine !== seq) return true;
          if (!chunk || !chunk.length) continue;
          parts.push(chunk);
          total += chunk.length;
        }
        if (mine !== seq) return true;

        if (!total) {
          const done = pendingEnd;
          pendingEnd = null;
          if (done) { try { done(); } catch (_) { /* تجاهل */ } }
          return true;
        }

        pcm = new Float32Array(total);
        let offset = 0;
        for (const part of parts) {
          pcm.set(part, offset);
          offset += part.length;
        }
        if (String(text).length <= PCM_CACHE_MAX_TEXT) rememberPcm(key, pcm);
      }

      if (mine !== seq) return true;

      // بعض المتصفحات (iOS/تابلت) بتعلّق السياق لو اتفتح من غير لمسة.
      if (audio.state !== "running") {
        try {
          await Promise.race([audio.resume(), new Promise((resolve) => setTimeout(resolve, 180))]);
        } catch (_) { /* تجاهل */ }
      }
      if (mine !== seq) return true;

      const buffer = audio.createBuffer(1, pcm.length, sampleRate);
      buffer.getChannelData(0).set(pcm);

      const src = audio.createBufferSource();
      src.buffer = buffer;
      src.playbackRate.value = rate;
      src.connect(audio.destination);
      src.onended = () => {
        const at = sources.indexOf(src);
        if (at !== -1) sources.splice(at, 1);
        if (mine !== seq) return;
        const done = pendingEnd;
        pendingEnd = null;
        if (done) { try { done(); } catch (_) { /* تجاهل */ } }
      };
      src.start();
      sources.push(src);
      return true;
    } catch (err) {
      if (mine === seq) {
        pendingEnd = null;
        if (typeof options.onerror === "function") options.onerror();
      }
      return false;
    }
  }

  /* ---------- الواجهة ---------- */
  async function clearModel() {
    stop();
    clearPcmCache();
    if (tts) {
      try { tts.dispose(); } catch (_) { /* تجاهل */ }
    }
    tts = null;
    try { await caches.delete(CACHE_NAME); } catch (_) { /* تجاهل */ }
    setStatus({ state: "idle", percent: 0, loaded: 0, total: 0, file: "", device: "", threads: 0, error: "" });
  }

  function unload() {
    stop();
    if (tts) {
      try { tts.dispose(); } catch (_) { /* تجاهل */ }
    }
    tts = null;
    if (status.state === "ready") setStatus({ state: "idle", device: "", threads: 0 });
  }

  function setEnabled(value) {
    enabled = !!value;
    if (!enabled) stop();
  }

  function setVoice(name) {
    if (!VOICES_BY_NAME.has(name)) return false;
    if (name === voiceName) return true;
    voiceName = name;
    clearPcmCache();
    // الصوت الجديد يُحمّل تلقائياً عند أول نطق (≈250KB).
    return true;
  }

  return {
    isSupported,
    unsupportedReason,
    friendlyError,
    init,
    speak,
    stop,
    prime,
    unload,
    clearModel,
    cachedBytes,
    setEnabled,
    setVoice,
    canSpeak,
    onChange(fn) { listeners.push(fn); try { fn(Object.assign({}, status)); } catch (_) { /* تجاهل */ } },
    getStatus() { return Object.assign({}, status); },
    get voices() { return VOICES.map((v) => Object.assign({}, v)); },
    get voiceName() { return voiceName; },
    get ready() { return !!tts && status.state === "ready"; },
    get error() { return lastError; },
    get totalBytes() { return FILES.weights.size + FILES.config.size + FILES.tokenizer.size + voiceFile(voiceName).size; },
    formatMB: mb
  };
})();
