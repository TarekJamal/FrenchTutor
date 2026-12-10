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
  let playToken = 0;

  /* تشخيص آخر نطق — بيتعرض في الإعدادات عشان نعرف من الجهاز نفسه:
     قد إيه صوت اتولّد، وقد إيه اتشغّل فعلاً، وعلى أنهي مسار. */
  let lastPlay = { text: "", samples: 0, sampleRate: 0, generatedSec: 0, genMs: 0, cached: false, threads: 0, device: "", path: "", result: "", playedSec: 0 };
  function resetLastPlay(text, samples, sampleRate) {
    lastPlay = {
      text: String(text || "").slice(0, 70),
      samples: samples || 0,
      sampleRate: sampleRate || 0,
      generatedSec: sampleRate ? (samples || 0) / sampleRate : 0,
      genMs: 0,
      cached: false,
      threads: tts ? (tts.threads || 1) : 0,
      device: tts ? (tts.device || "cpu") : "",
      path: "",
      result: "",
      playedSec: 0
    };
  }

  /* ---------- كاش النطق ----------
     الصوت المتولّد يُحفظ حسب (الصوت + النص) عشان الكلمات المتكررة
     تشتغل فوراً من غير إعادة توليد. الحد الأعلى ≈13 ميجا. */
  const pcmCache = new Map();
  let pcmCacheSamples = 0;
  const PCM_CACHE_MAX_SAMPLES = 3.2e6;
  const PCM_CACHE_MAX_TEXT = 200;

  function cacheInMemory(key, pcm) {
    if (pcmCache.has(key) || pcm.length > PCM_CACHE_MAX_SAMPLES) return;
    pcmCache.set(key, pcm);
    pcmCacheSamples += pcm.length;
    for (const [k, v] of pcmCache) {
      if (pcmCacheSamples <= PCM_CACHE_MAX_SAMPLES) break;
      pcmCache.delete(k);
      pcmCacheSamples -= v.length;
    }
  }

  function rememberPcm(key, pcm) {
    if (pcmCache.has(key) || pcm.length > PCM_CACHE_MAX_SAMPLES) return;
    cacheInMemory(key, pcm);
    // وبعد ما نحفظه في الذاكرة، نحفظ نسخة على القرص كمان (بدون انتظار).
    savePcmToDisk(key, pcm).catch(() => { /* تجاهل */ });
  }

  function clearPcmCache() {
    pcmCache.clear();
    pcmCacheSamples = 0;
  }

  /* ---------- كاش القرص ----------
     الكاش اللي فوق في الذاكرة بس، بيتفضّى مع كل قفل للتطبيق. هنا بنحفظ
     نفس المقاطع على القرص (Cache API) عشان الكلمات اللي سمعتها قبل كده
     تشتغل فوراً حتى بعد ما تقفل وتفتح. الاسم **مش** بيبدأ بـ «croassou-»
     عشان الـ Service Worker مايمسحهوش مع تحديثات كاش التطبيق. */
  const PCM_STORE = "speech-pcm-v1";
  const PCM_INDEX_KEY = "croassou_pcm_index_v1";
  const PCM_DISK_MAX_ENTRIES = 320;
  const PCM_DISK_MAX_BYTES = 2.4e7;

  function pcmDiskKey(key, sampleRate) {
    const text = String(key);
    const at = text.indexOf("\u0000");
    const voice = at < 0 ? "" : text.slice(0, at);
    const phrase = at < 0 ? text : text.slice(at + 1);
    return "https://phonon-pcm.local/pcm?r=" + (sampleRate || 24000) +
      "&v=" + encodeURIComponent(voice) +
      "&t=" + encodeURIComponent(phrase);
  }

  function readPcmIndex() {
    try {
      const raw = window.localStorage.getItem(PCM_INDEX_KEY);
      const list = raw ? JSON.parse(raw) : [];
      if (!Array.isArray(list)) return [];
      return list.filter((e) => e && typeof e.k === "string");
    } catch (_) { return []; }
  }

  function writePcmIndex(list) {
    try { window.localStorage.setItem(PCM_INDEX_KEY, JSON.stringify(list)); } catch (_) { /* تجاهل */ }
  }

  function touchPcmIndex(url, bytes) {
    const list = readPcmIndex().filter((e) => e.k !== url);
    list.push({ k: url, b: bytes || 0, t: Date.now() });
    writePcmIndex(list);
  }

  /* قبل أي كتابة: نشيل الأقدم لو زاد عدد المقاطع أو مساحتها،
     ونحترم حصة التخزين المتاحة على الجهاز (J6 مساحته ضيّقة). */
  async function trimPcmStore(store, incoming) {
    const list = readPcmIndex();
    if (!list.length) return true;
    let total = list.reduce((n, e) => n + (e.b || 0), 0);
    let budget = PCM_DISK_MAX_BYTES;
    try {
      if (navigator.storage && navigator.storage.estimate) {
        const est = await navigator.storage.estimate();
        if (est && est.quota) {
          const free = est.quota * 0.85 - (est.usage || 0);
          budget = Math.max(0, Math.min(budget, free));
        }
      }
    } catch (_) { /* تجاهل */ }
    let cut = 0;
    while (cut < list.length &&
      ((list.length - cut) >= PCM_DISK_MAX_ENTRIES || total + incoming > budget)) {
      total -= list[cut].b || 0;
      cut++;
    }
    for (let i = 0; i < cut; i++) {
      try { await store.delete(list[i].k); } catch (_) { /* تجاهل */ }
    }
    if (cut) writePcmIndex(list.slice(cut));
    return total + incoming <= budget;
  }

  async function savePcmToDisk(key, pcm) {
    const sampleRate = (tts && tts.sampleRate) || 24000;
    const bytes = pcm.length * 2;
    if (!bytes || bytes > 2.4e6) return; // مقطع أكبر من ~50 ثانية مش بنحفظه
    try {
      if (!window.caches) return;
      const store = await window.caches.open(PCM_STORE);
      if (!store) return;
      const url = pcmDiskKey(key, sampleRate);
      if (!(await trimPcmStore(store, bytes + 2048))) return;
      const buffer = new ArrayBuffer(bytes);
      const view = new DataView(buffer);
      for (let i = 0; i < pcm.length; i++) {
        const s = Math.max(-1, Math.min(1, pcm[i]));
        view.setInt16(i * 2, s < 0 ? s * 0x8000 : s * 0x7fff, true);
      }
      await store.put(url, new Response(buffer, {
        headers: {
          "content-type": "application/octet-stream",
          "content-length": String(bytes)
        }
      }));
      touchPcmIndex(url, bytes);
    } catch (_) { /* الكاش على القرص رفاهية — لو فشل بنكمّل عادي */ }
  }

  async function loadPcmFromDisk(key) {
    try {
      if (!window.caches) return null;
      const sampleRate = (tts && tts.sampleRate) || 24000;
      const url = pcmDiskKey(key, sampleRate);
      const store = await window.caches.open(PCM_STORE);
      if (!store) return null;
      const hit = await store.match(url);
      if (!hit) return null;
      const buffer = await hit.arrayBuffer();
      const count = Math.floor(buffer.byteLength / 2);
      if (!count) return null;
      const view = new DataView(buffer);
      const pcm = new Float32Array(count);
      for (let i = 0; i < count; i++) pcm[i] = view.getInt16(i * 2, true) / 0x8000;
      cacheInMemory(key, pcm);
      touchPcmIndex(url, buffer.byteLength);
      return pcm;
    } catch (_) { return null; }
  }

  /* ---------- أدوات ---------- */
  const clamp = (n, min, max) => Math.min(max, Math.max(min, n));
  const mb = (bytes) => (bytes / 1e6).toFixed(1);

  /* ---------- مسار التشغيل ----------
     الافتراضي بقى WebAudio: على أجهزة سامسونج (زي J6) مسار <audio>
     كان بيقطع الصوت ويسرق Audio Focus من WebAudio. WebAudio هو
     اللي أثبت إنه شغال. ممكن المستخدم يختار «الوسائط» يدوياً،
     وبنستخدمه كاحتياطي لو WebAudio فشل.
     يمكن فرض المسار يدوياً: ?audio=media أو ?audio=webaudio */
  let forcedMode = null;
  let media = null;
  let mediaUrl = null;
  let mediaUnlocked = false;
  let mediaUnlockUrl = null;
  let wakeLock = null;

  function useMediaPlayback() {
    // باراميتر الـ URL للتشخيص وبيغلب كل حاجة.
    try {
      const forced = new URLSearchParams(window.location.search).get("audio");
      if (forced === "media") return true;
      if (forced === "webaudio") return false;
    } catch (_) { /* تجاهل */ }
    if (forcedMode !== null) return forcedMode;
    return false;
  }

  /* اختيار المستخدم لمسار التشغيل من الإعدادات — بيحل مشاكل
     الأجهزة اللي مسار منها بيقطع (خصوصاً سامسونج). */
  function setPlaybackMode(mode) {
    const next = mode === "media" ? true : mode === "webaudio" ? false : null;
    if (next === forcedMode) return;
    forcedMode = next;
    stop();
    if (useMediaPlayback()) {
      // مسار الوسائط: نطفي سياق WebAudio ومذبذب الإبقاء عشان مايتعارضوش.
      endAudioKeepAlive();
      unlockMedia();
    } else {
      // الرجوع لـ WebAudio: لازم نتأكد إن السياق رجع شغّال بعد ما
      // مسار الوسائط كان سارق Audio Focus.
      const audio = ensureContext();
      if (audio && audio.state !== "running") {
        try { audio.resume(); } catch (_) { /* تجاهل */ }
      }
      beginAudioKeepAlive();
    }
  }

  function encodeWav(pcm, sampleRate) {
    const samples = pcm.length;
    const buffer = new ArrayBuffer(44 + samples * 2);
    const view = new DataView(buffer);
    const write = (offset, text) => {
      for (let i = 0; i < text.length; i++) view.setUint8(offset + i, text.charCodeAt(i));
    };
    write(0, "RIFF");
    view.setUint32(4, 36 + samples * 2, true);
    write(8, "WAVE");
    write(12, "fmt ");
    view.setUint32(16, 16, true);
    view.setUint16(20, 1, true);
    view.setUint16(22, 1, true);
    view.setUint32(24, sampleRate, true);
    view.setUint32(28, sampleRate * 2, true);
    view.setUint16(32, 2, true);
    view.setUint16(34, 16, true);
    write(36, "data");
    view.setUint32(40, samples * 2, true);
    let offset = 44;
    for (let i = 0; i < samples; i++) {
      const s = Math.max(-1, Math.min(1, pcm[i]));
      view.setInt16(offset, s < 0 ? s * 0x8000 : s * 0x7fff, true);
      offset += 2;
    }
    return new Blob([view], { type: "audio/wav" });
  }

  function ensureMedia() {
    if (!media) {
      media = new Audio();
      media.preload = "auto";
      media.setAttribute("playsinline", "");
    }
    return media;
  }

  function releaseMediaUrl() {
    if (mediaUrl) {
      try { URL.revokeObjectURL(mediaUrl); } catch (_) { /* تجاهل */ }
      mediaUrl = null;
    }
  }

  function stopMedia() {
    if (media) {
      media.onended = null;
      media.onerror = null;
      try { media.pause(); } catch (_) { /* تجاهل */ }
      try { media.removeAttribute("src"); } catch (_) { /* تجاهل */ }
      // load() بيضمن إن أي تشغيل قديم اتلغى فعلاً (مهم على Safari/أندرويد).
      try { media.load(); } catch (_) { /* تجاهل */ }
    }
    releaseMediaUrl();
    if (mediaUnlockUrl) {
      try { URL.revokeObjectURL(mediaUnlockUrl); } catch (_) { /* تجاهل */ }
      mediaUnlockUrl = null;
    }
  }

  // تشغيل صامت قصير عند أول لمسة: يفتح مسار الوسائط على أندرويد/iOS
  // عشان النطق التلقائي بعد كده يشتغل من غير ما المتصفح يمنعه.
  // بنستخدم عنصر منفصل تماماً عن عنصر النطق، عشان مايقدرش يوقّف
  // أو يقطع كلمة بتتقال في نفس اللحظة.
  function unlockMedia() {
    if (mediaUnlocked) return;
    try {
      const el = new Audio();
      el.preload = "auto";
      el.setAttribute("playsinline", "");
      el.volume = 0;
      mediaUnlockUrl = URL.createObjectURL(encodeWav(new Float32Array(800), 8000));
      el.src = mediaUnlockUrl;
      el.play().then(() => {
        mediaUnlocked = true;
        try { el.pause(); } catch (_) { /* تجاهل */ }
        try { el.removeAttribute("src"); } catch (_) { /* تجاهل */ }
        if (mediaUnlockUrl) {
          try { URL.revokeObjectURL(mediaUnlockUrl); } catch (_) { /* تجاهل */ }
          mediaUnlockUrl = null;
        }
      }).catch(() => {
        if (mediaUnlockUrl) {
          try { URL.revokeObjectURL(mediaUnlockUrl); } catch (_) { /* تجاهل */ }
          mediaUnlockUrl = null;
        }
      });
    } catch (_) { /* تجاهل */ }
  }

  /* تغيير السرعة قبل التشغيل بدل playbackRate: بعض أجهزة أندرويد
     بتقطع الصوت أو توقفه بعد أول لحظة لو playbackRate اتنقل من 1. */
  function timeScale(pcm, rate) {
    if (!(rate > 0) || Math.abs(rate - 1) < 0.005) return pcm;
    const outLen = Math.max(1, Math.round(pcm.length / rate));
    const out = new Float32Array(outLen);
    for (let i = 0; i < outLen; i++) {
      const pos = i * rate;
      const i0 = pos | 0;
      const frac = pos - i0;
      const a = pcm[i0] || 0;
      const b = i0 + 1 < pcm.length ? pcm[i0 + 1] : a;
      out[i] = a + (b - a) * frac;
    }
    return out;
  }

  function playViaMedia(pcm, sampleRate, mine, onStart, final, onDone) {
    return new Promise((resolve) => {
      let el;
      try { el = ensureMedia(); } catch (_) { resolve(false); return; }

      const token = ++playToken;
      const playAt = Date.now();
      let url = null;
      try { url = URL.createObjectURL(encodeWav(pcm, sampleRate)); } catch (_) { resolve(false); return; }

      let settled = false;
      let started = false;
      let lastTime = -1;
      let lastMove = Date.now();
      let watchdog = 0;

      const settle = (ok) => {
        if (settled) return;
        settled = true;
        if (watchdog) { window.clearInterval(watchdog); watchdog = 0; }
        // لو جه تشغيل جديد مكان ده، مانلمسش العنصر ولا نلغي النطق الجديد.
        const stillMine = mediaUrl === url;
        if (stillMine) {
          el.onended = null;
          el.onerror = null;
          mediaUrl = null;
        }
        try { URL.revokeObjectURL(url); } catch (_) { /* تجاهل */ }

        if (!ok && stillMine) {
          try { el.pause(); } catch (_) { /* تجاهل */ }
          try { el.removeAttribute("src"); } catch (_) { /* تجاهل */ }
          try { el.load(); } catch (_) { /* تجاهل */ }
        }
        resolve(ok);
        if (ok) {
          // مقطع في نص جملة: مانقفلش الشاشة ولا نعلن «خلص النطق» غير في الآخر.
          if (final !== false) { allowSleep(); emitEnd(mine); }
          if (typeof onDone === "function") { try { onDone(); } catch (_) { /* تجاهل */ } }
        }
      };

      el.onended = () => {
        const dur = Number(el.duration) || 0;
        const played = Number(el.currentTime) || 0;
        lastPlay.playedSec = played || dur;
        if (dur > 0 && played > 0 && played < dur - 0.35) {
          // وقف قبل آخر المقطع → اعتبره قطع وجرّب مسار تاني.
          lastPlay.result = "stalled";
          settle(false);
          return;
        }
        lastPlay.result = "ok";
        settle(true);
      };
      el.onerror = () => { lastPlay.result = "error"; settle(false); };

      // اتأكد إن العنصر مش مشغول بحاجة قديمة.
      try { el.pause(); } catch (_) { /* تجاهل */ }
      releaseMediaUrl();
      mediaUrl = url;
      el.src = url;
      el.volume = 1;
      try { el.playbackRate = 1; } catch (_) { /* تجاهل */ }
      // من غير time-stretch: خوارزمية الحفاظ على النبرة بتقطع على بعض الأجهزة.
      try { el.preservesPitch = false; } catch (_) { /* تجاهل */ }
      try { el.webkitPreservesPitch = false; } catch (_) { /* تجاهل */ }

      el.play().then(() => {
        if (settled || token !== playToken) return;
        started = true;
        lastTime = el.currentTime || 0;
        lastMove = Date.now();
        lastPlay.path = "media";
        if (typeof onStart === "function") { try { onStart(); } catch (_) { /* تجاهل */ } }
      }).catch(() => settle(false));

      /* مراقب: لو الصوت بدأ ووقف من غير ما يخلص (أو play نفسه علّق)،
         نرجّع false عشان speak يجرّب مسار تاني بدل ما التطبيق يسكت.
         على الأجهزة البطيئة (زي J6) التحميل/التقطيع المؤقت بياخد وقت،
         فبنصبر أطول قبل ما نعتبره فشل. */
      watchdog = window.setInterval(() => {
        if (settled) { window.clearInterval(watchdog); watchdog = 0; return; }
        if (token !== playToken) { settle(false); return; }
        if (el.ended) { settle(true); return; }
        if (el.error) { settle(false); return; }
        if (!started) {
          if (Date.now() - playAt > 6000) settle(false);
          return;
        }
        const t = el.currentTime || 0;
        if (t > lastTime + 0.002) {
          lastTime = t;
          lastMove = Date.now();
          return;
        }
        if (el.paused) {
          if (Date.now() - lastMove > 1500) settle(false);
          return;
        }
        if (Date.now() - lastMove > 5000) settle(false);
      }, 250);
    });
  }

  /* سياق الصوت على أندرويد لازم يترجّع «شغّال» جوه لمسة. لو هو معلّق
     ومفيش لمسة، مش بنجدول الصوت خالص: لو جدولناه على سياق معلّق كان
     بيفضل مستني لحد ما لمسة تانية تصحّيه — وده كان سبب إن الكلمة تنطق
     بعد دقيقة. هنا بنستنى أول لمسة وبعدين نشغّل فوراً. */
  function waitForAudioRunning(audio, mine) {
    if (audio.state === "running") return Promise.resolve(true);
    if (audio.state === "closed") return Promise.resolve(false);
    return new Promise((resolve) => {
      let settled = false;
      let poll = 0;
      const cleanup = () => {
        settled = true;
        try { audio.removeEventListener("statechange", onState); } catch (_) { /* تجاهل */ }
        document.removeEventListener("pointerdown", onGesture, true);
        document.removeEventListener("touchstart", onGesture, true);
        document.removeEventListener("keydown", onGesture, true);
        if (poll) { window.clearInterval(poll); poll = 0; }
      };
      const finish = (ok) => {
        if (settled) return;
        cleanup();
        resolve(ok);
      };
      const onState = () => { if (audio.state === "running") finish(true); };
      const onGesture = () => {
        try {
          const p = audio.resume();
          if (p && typeof p.then === "function") {
            p.then(() => finish(audio.state === "running"), () => { /* تجاهل */ });
          } else if (audio.state === "running") {
            finish(true);
          }
        } catch (_) { /* تجاهل */ }
      };
      try { audio.addEventListener("statechange", onState); } catch (_) { /* تجاهل */ }
      document.addEventListener("pointerdown", onGesture, true);
      document.addEventListener("touchstart", onGesture, true);
      document.addEventListener("keydown", onGesture, true);
      // لو جه نطق جديد (أو اتلغى)، بطّل الانتظار.
      poll = window.setInterval(() => { if (mine !== seq) finish(false); }, 400);
      // جرّب مرة كمان من غير لمسة: بيشتغل على أجهزة كتير.
      try {
        const p = audio.resume();
        if (p && typeof p.then === "function") {
          p.then(() => finish(audio.state === "running"), () => { /* تجاهل */ });
        }
      } catch (_) { /* تجاهل */ }
    });
  }

  /* WebAudio: أدق مسار وأثبت واحد للمقاطع المتولّدة. بيرجّع false
     لو السياق مقفول على الموبايل عشان نجرّب عنصر الوسائط.
     المقطع بيوصل معدّل السرعة بالفعل، فبينتشغّل دايماً بسرعة 1 —
     تغيير playbackRate مباشرةً بيقطع الصوت على أندرويد. */
  /* إعادة تشكيل لمعدّل عيّنات مختلف. بعض نسخ Chromium بتشغّل
     مقطع 24kHz جوّه سياق 48kHz بسرعة نص (صوت بطيء وأخفض). فبنطابق
     عيّنات المقطع مع معدّل السياق قبل ما نعمل الـ buffer. */
  function resamplePcm(pcm, from, to) {
    if (!(from > 0) || !(to > 0) || Math.abs(from - to) < 1) return pcm;
    const outLen = Math.max(1, Math.round(pcm.length * to / from));
    const out = new Float32Array(outLen);
    const step = from / to;
    for (let i = 0; i < outLen; i++) {
      const pos = i * step;
      const i0 = pos | 0;
      const frac = pos - i0;
      const a = pcm[i0] || 0;
      const b = i0 + 1 < pcm.length ? pcm[i0 + 1] : a;
      out[i] = a + (b - a) * frac;
    }
    return out;
  }

  async function playViaWebAudio(pcm, sampleRate, mine, onStart, final, onDone) {
    const audio = ensureContext();
    if (!audio) return false;

    // ماتجدولش الصوت على سياق معلّق — استنى لحد ما يبقى شغّال فعلاً.
    const running = await waitForAudioRunning(audio, mine);
    if (!running || mine !== seq) return false;

    try {
      const ctxRate = audio.sampleRate || sampleRate;
      const data = resamplePcm(pcm, sampleRate, ctxRate);
      const buffer = audio.createBuffer(1, data.length, ctxRate);
      buffer.getChannelData(0).set(data);

      const src = audio.createBufferSource();
      src.buffer = buffer;
      src.playbackRate.value = 1;
      src.connect(audio.destination);
      lastPlay.path = "webaudio";
      const wallStart = Date.now();
      let done = false;
      src.onended = () => {
        if (done) return;
        done = true;
        const at = sources.indexOf(src);
        if (at !== -1) sources.splice(at, 1);
        if (watchdog) { window.clearInterval(watchdog); watchdog = 0; }
        lastPlay.result = "ok";
        lastPlay.playedSec = (Date.now() - wallStart) / 1000;
        if (final !== false) allowSleep();
        if (final !== false) emitEnd(mine);
        if (typeof onDone === "function") { try { onDone(); } catch (_) { /* تجاهل */ } }
      };
      sources.push(src);

      /* مراقب: لو السياق اتعليق (قفل الشاشة/توفير الطاقة) نرجّعه؛
         ولو خلص الوقت المتوقع وإحنا لسه بنعتبره شغال، نقفل ونكمّل
         عشان التطبيق مايفضلش عالق في حالة "بيتكلم". */
      let watchdog = 0;
      const expectedMs = (pcm.length / sampleRate) * 1000;
      watchdog = window.setInterval(() => {
        if (done) { window.clearInterval(watchdog); watchdog = 0; return; }
        if (mine !== seq) { window.clearInterval(watchdog); watchdog = 0; try { src.stop(); } catch (_) { /* تجاهل */ } return; }
        if (audio.state !== "running") {
          try { audio.resume(); } catch (_) { /* تجاهل */ }
          return;
        }
        if (Date.now() - wallStart > expectedMs + 4000) {
          try { src.stop(); } catch (_) { /* تجاهل */ }
        }
      }, 400);

      // هامش صغير جداً قبل البدء بيمنع "طقطقة" أول المقطع على بعض الأنظمة.
      src.start(audio.currentTime + 0.02);
      if (typeof onStart === "function") { try { onStart(); } catch (_) { /* تجاهل */ } }
      return true;
    } catch (_) {
      return false;
    }
  }

  /* ---------- إبقاء الشاشة صاحية أثناء النطق ---------- */
  async function keepAwake() {
    if (wakeLock || !navigator.wakeLock) return;
    try {
      wakeLock = await navigator.wakeLock.request("screen");
      wakeLock.addEventListener("release", () => { wakeLock = null; });
    } catch (_) {
      wakeLock = null;
    }
  }

  function allowSleep() {
    const lock = wakeLock;
    wakeLock = null;
    if (lock) {
      try { lock.release(); } catch (_) { /* تجاهل */ }
    }
  }

  function emitEnd(mine) {
    if (mine !== seq) return;
    const done = pendingEnd;
    pendingEnd = null;
    if (done) { try { done(); } catch (_) { /* تجاهل */ } }
  }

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
    if (/اتقطع|اتعلق|stalled|timeout/i.test(m)) return "الاتصال اتقطع أثناء التحميل. جرّب تاني — التحميل هيكمّل من النقطة اللي وقف عندها.";
    if (/Failed to fetch|NetworkError|Load failed|network|fetch/i.test(m)) return "تعذّر الوصول لملفات الصوت. اطمن على الإنترنت وجرّب تاني.";
    if (/HTTP 4\d\d/.test(m)) return "ملفات الموديل مش متاحة دلوقتي. جرّب تاني بعد شوي.";
    if (/HTTP 5\d\d/.test(m)) return "سيرفر ملفات الصوت مش متاح دلوقتي. استنى دقيقة وجرّب تاني — هيكمّل من اللي اتحمّل.";
    if (/WebAssembly|SIMD|Worker|module/i.test(m)) return "المتصفح مش قادر يشغّل محرّك الصوت. جرّب Chrome أو Edge.";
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
      if (!hit) { missing.push(file); continue; }
      const stored = Number(hit.headers.get("content-length")) || 0;
      // نسخة ناقصة من تحميل قديم اتقطع: نمسحها عشان تتحمّل تاني بدل ما
      // تفضل «مكتملة» في نظر التطبيق وتفشّل التشغيل كل مرة.
      if (stored && file.size && stored !== file.size) {
        try { await store.delete(file.url); } catch (_) { /* تجاهل */ }
        missing.push(file);
        continue;
      }
      bytes += stored || file.size;
    }
    return { complete: missing.length === 0, bytes, missing };
  }

  const DOWNLOAD_STALL_MS = 20000;  // مفيش بيانات ٢٠ ثانية → الاتصال اتعلق
  const DOWNLOAD_ATTEMPTS = 6;      // محاولات إكمال لكل ملف
  const wait = (ms) => new Promise((resolve) => window.setTimeout(resolve, ms));

  function readChunk(reader, ms) {
    return new Promise((resolve, reject) => {
      let settled = false;
      const timer = window.setTimeout(() => {
        if (settled) return;
        settled = true;
        reject(new Error("stalled"));
      }, ms);
      reader.read().then(
        (value) => {
          if (settled) return;
          settled = true;
          window.clearTimeout(timer);
          resolve(value);
        },
        (err) => {
          if (settled) return;
          settled = true;
          window.clearTimeout(timer);
          reject(err);
        }
      );
    });
  }

  /* رابط التحميل الفعلي. مهم جداً نضيف ?download=true: من غيره سيرفر
     Hugging Face بيرجّع الملفات النصية مضغوطة (gzip)، وساعتها أي طلب
     Range بيبقى على البايتات المضغوطة مش الأصلية — فالرد بييجي ناقص
     ومش بيتفكّ ضغطه أصلاً (Failed to fetch)، والاستكمال بيفشل للأبد.
     بكلمة download بيتم تقديم الملف زي ما هو والـRange بيبقى صح. */
  function networkUrl(url) {
    return url + (url.indexOf("?") === -1 ? "?" : "&") + "download=true";
  }

  /* طلب بترويسة Range عشان نكمّل من المكان اللي وقفنا فيه، مع مهلة
     لانتظار الرد نفسه (مش جسم الملف). */
  async function fetchRange(url, from, timeoutMs) {
    const ac = new AbortController();
    const timer = window.setTimeout(() => { try { ac.abort(); } catch (_) { /* تجاهل */ } }, timeoutMs);
    try {
      const headers = {};
      if (from > 0) headers.Range = "bytes=" + from + "-";
      return await fetch(networkUrl(url), { mode: "cors", credentials: "omit", headers, signal: ac.signal });
    } finally {
      window.clearTimeout(timer);
    }
  }

  /* مفتاح منفصل لحفظ الجزء اللي اتحمّل من ملف كبير لسه ماخلصش. بنستخدم
     بارامتر في الرابط بدل #fragment لأن الكاش بيشيل الـfragment. */
  function partialKey(url) {
    return url + (url.indexOf("?") === -1 ? "?" : "&") + "phonon-partial=1";
  }

  /* بنحفظ اللي اتحمّل قبل الفشل عشان لما المستخدم يدوس «إعادة المحاولة»
     نكمّل من نفس المكان بدل ما نرجّع الـ75 ميجا من الأول — ده كان سبب
     إحساس إن «التحميل مش عايز يكمل» على الموبايل. */
  async function savePartial(url, bytes) {
    const store = await openStore();
    if (!store) return;
    try {
      await store.put(partialKey(url), new Response(bytes, {
        headers: {
          "content-length": String(bytes.byteLength),
          "content-type": "application/octet-stream"
        }
      }));
    } catch (err) {
      // مساحة مش كفاية لحفظ الجزء: مش قاتل، المحاولة الجاية هتبدأ من الأول.
      console.warn("[phonon] تعذّر حفظ جزء التحميل:", err);
    }
  }

  /* تحميل ملف مع استكمال تلقائي: لو الاتصال اتقطع أو علّق، بيكمّل من
     آخر بايت وصل بدل ما يبدأ من الصفر. ده اللي كان بيخلي «التحميل
     مش عايز يكمل» على الموبايل. */
  async function downloadFile(file, doneBefore, total) {
    let expected = file.size || 0;
    let out = new Uint8Array(expected > 0 ? expected : 1 << 20);
    let loaded = 0;
    let attempt = 0;
    const store = await openStore();

    const grow = (needed) => {
      if (needed <= out.length) return;
      const next = new Uint8Array(Math.max(out.length * 2, needed));
      next.set(out.subarray(0, loaded));
      out = next;
    };
    const report = () => setStatus({
      percent: total ? (doneBefore + loaded) / total : 0,
      loaded: doneBefore + loaded,
      total,
      file: file.label,
      cached: false
    });

    // جزء محفوظ من محاولة سابقة (قفل الصفحة أو فشل التحميل) → نكمّل منه.
    if (store && expected > 0) {
      const saved = await store.match(partialKey(file.url)).catch(() => null);
      if (saved) {
        try {
          const bytes = new Uint8Array(await saved.arrayBuffer());
          if (bytes.length > 0 && bytes.length < expected) {
            if (bytes.length > out.length) out = new Uint8Array(expected);
            out.set(bytes, 0);
            loaded = bytes.length;
            report();
          }
        } catch (_) { /* تجاهل */ }
        try { await store.delete(partialKey(file.url)); } catch (_) { /* تجاهل */ }
      }
    }

    try {
      for (;;) {
        let response;
        try {
          response = await fetchRange(file.url, loaded, 30000);
        } catch (_) {
          if (++attempt > DOWNLOAD_ATTEMPTS) throw new Error(`تعذّر تحميل ${file.label}: الاتصال بالإنترنت اتقطع.`);
          await wait(400 * attempt);
          continue;
        }

        if (response.status === 416) break; // الملف مكمّل بالفعل
        if (response.status !== 200 && response.status !== 206) {
          if (response.status === 401 || response.status === 403 || response.status === 404) {
            throw new Error(`تعذّر تحميل ${file.label} (HTTP ${response.status})`);
          }
          if (++attempt > DOWNLOAD_ATTEMPTS) throw new Error(`تعذّر تحميل ${file.label} (HTTP ${response.status})`);
          await wait(500 * attempt);
          continue;
        }

        const declared = Number(response.headers.get("content-length")) || 0;
        if (response.status === 206) {
          const range = /bytes\s+\d+-\d+\/(\d+)/i.exec(response.headers.get("content-range") || "");
          if (range) expected = Math.max(expected, Number(range[1]) || 0);
        } else {
          // السيرفر مادعمش الاستكمال: لازم نبدأ من الأول.
          if (loaded > 0) loaded = 0;
          if (declared) expected = declared;
        }
        if (expected && expected > out.length) grow(expected);

        let completed = false;
        if (!response.body || typeof response.body.getReader !== "function") {
          const all = new Uint8Array(await response.arrayBuffer());
          grow(loaded + all.length);
          out.set(all, loaded);
          loaded += all.length;
          report();
          completed = !expected || loaded >= expected;
        } else {
          const reader = response.body.getReader();
          for (;;) {
            let chunk;
            try {
              chunk = await readChunk(reader, DOWNLOAD_STALL_MS);
            } catch (_) {
              try { reader.cancel(); } catch (_) { /* تجاهل */ }
              break;
            }
            if (chunk.done) break;
            const value = chunk.value;
            grow(loaded + value.length);
            out.set(value, loaded);
            loaded += value.length;
            report();
          }
          completed = !expected || loaded >= expected;
        }

        if (completed) break;
        if (++attempt > DOWNLOAD_ATTEMPTS) {
          throw new Error("التحميل اتقطع قبل ما يخلص. جرّب تاني — هيكمّل من اللي اتحمّل.");
        }
        await wait(400 * attempt);
      }

      // مانخزّنش ملف ناقص أبداً: لازم الطول النهائي يطابق المعلن.
      if (expected && loaded < expected) {
        throw new Error("التحميل اتقطع قبل ما يخلص. جرّب تاني — هيكمّل من اللي اتحمّل.");
      }
    } catch (err) {
      // نحفظ اللي وصلنا له قبل ما نطلع بالخطأ، عشان «إعادة المحاولة» تكمّل.
      if (store && loaded > 0 && (!expected || loaded < expected)) {
        await savePartial(file.url, out.slice(0, loaded));
      }
      throw err;
    }

    if (store) {
      try { await store.delete(partialKey(file.url)); } catch (_) { /* تجاهل */ }
    }
    return loaded === out.length ? out : out.slice(0, loaded);
  }

  async function prefetch(files, base, grandTotal) {
    const store = await openStore();
    const total = grandTotal || files.reduce((sum, f) => sum + f.size, 0);
    let done = base || 0;

    for (const file of files) {
      if (store) {
        const hit = await store.match(file.url).catch(() => null);
        if (hit) {
          done += Number(hit.headers.get("content-length")) || file.size;
          setStatus({ percent: total ? done / total : 0, loaded: done, total, file: file.label, cached: true });
          continue;
        }
      }

      const buffer = await downloadFile(file, done, total);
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
      let completeCache = false;
      let allowReset = true;
      const looksNetwork = (m) => /fetch|network|offline|timeout|HTTP \d{3}|اتقطع|اتعلق|الاتصال|الإنترنت/i.test(m);
      const looksEngine = (m) => /WebAssembly|SIMD|Worker|module|not supported|secure context|memory|allocation/i.test(m);
      try {
        for (;;) {
          lastError = null;
          setStatus({ state: "checking", percent: 0, loaded: 0, total: 0, file: "", error: "" });
          const cached = await cachedBytes();
          completeCache = cached.complete;
          if (cached.complete) {
            setStatus({ percent: 1, loaded: cached.bytes, total: cached.bytes, file: "من الذاكرة", cached: true });
          } else {
            const total = cached.bytes + cached.missing.reduce((s, f) => s + f.size, 0);
            setStatus({
              state: "loading",
              percent: total ? cached.bytes / total : 0,
              loaded: cached.bytes,
              total,
              file: "",
              cached: false
            });
            await prefetch(cached.missing, cached.bytes, total);
          }

          setStatus({ state: "starting", percent: 1 });
          try {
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
              file: "",
              cached: completeCache,
              device: instance.device || "cpu",
              threads: instance.threads || 1
            });
            /* تسخين في الخلفية: أول توليد بعد التحميل بيدفع تكلفة تهيئة
               إضافية على الأجهزة الضعيفة. كلمة قصيرة بتخلّي أول ضغطة من
               المستخدم أسرع بكتير. لو المستخدم نطق حاجة بسرعة، بيتلغي. */
            window.setTimeout(() => {
              try {
                if (tts && status.state === "ready") prewarm("Bonjour");
              } catch (_) { /* تجاهل */ }
            }, 600);
            return true;
          } catch (err) {
            const message = (err && err.message) || String(err);
            /* لو الملفات كانت محفوظة «كاملة» وفشل التشغيل بسببها (نسخة تالفة
               من تحميل قديم اتقطع في النص)، نمسحها ونحمّلها مرة واحدة تاني
               تلقائياً. من غير كده كان «إعادة المحاولة» بيفضل يفشل للأبد. */
            if (allowReset && completeCache && !looksNetwork(message) && !looksEngine(message)) {
              allowReset = false;
              console.warn("[phonon] الملفات المحفوظة تالفة — بنمسحها ونعيد التحميل:", message);
              try { await caches.delete(CACHE_NAME); } catch (_) { /* تجاهل */ }
              setStatus({ state: "checking", percent: 0, loaded: 0, total: 0, file: "", error: "" });
              continue;
            }
            throw err;
          }
        }
      } catch (err) {
        lastError = (err && err.message) || String(err);
        tts = null;
        setStatus({
          state: "error",
          error: lastError,
          // معلومات للتشخيص: هل الصفحة «معزولة»؟ وهل الفشل في تشغيل العامل؟
          coi: self.crossOriginIsolated === true,
          workerFailed: /worker failed|could not start|SecurityError/i.test(lastError)
        });
        throw err;
      } finally {
        loading = null;
      }
    })();

    return loading;
  }

  /* ---------- التشغيل ---------- */
  function ensureContext() {
    if (ctx && ctx.state === "closed") ctx = null;
    if (ctx) {
      if (ctx.state === "suspended") { try { ctx.resume(); } catch (_) { /* تجاهل */ } }
      return ctx;
    }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    try { ctx = new AC({ latencyHint: "playback" }); } catch (_) {
      try { ctx = new AC(); } catch (_) { return null; }
    }
    return ctx;
  }

  /* مذبذب صامت «إبقاء» عشان أندرويد ما يعلّقش سياق الصوت. بنشغّله مع
     أول لمسة ويفضل شغّال طول ما التطبيق مفتوح (بنقفله لما التطبيق يتخفى
     أو لما نستخدم مسار الوسائط). ده بيمنع إن الكلام يتقطع بعد ٣-٤ كلمات
     أو يتأخر دقيقة لحد ما لمسة تانية تصحّي الصوت. */
  let keepAlive = null;
  function beginAudioKeepAlive() {
    // مسار الوسائط مش محتاج سياق WebAudio — ومينفعش الاتنين مع بعض.
    if (useMediaPlayback()) return;
    const audio = ensureContext();
    if (!audio) return;
    if (audio.state === "suspended") { try { audio.resume(); } catch (_) { /* تجاهل */ } }
    if (keepAlive) return;
    try {
      const osc = audio.createOscillator();
      const gain = audio.createGain();
      gain.gain.value = 0.0001;
      osc.frequency.value = 44;
      osc.connect(gain);
      gain.connect(audio.destination);
      osc.start();
      keepAlive = { osc, gain };
    } catch (_) { keepAlive = null; }
  }
  function endAudioKeepAlive() {
    const k = keepAlive;
    keepAlive = null;
    if (!k) return;
    try { k.osc.stop(); } catch (_) { /* تجاهل */ }
    try { k.osc.disconnect(); } catch (_) { /* تجاهل */ }
    try { k.gain.disconnect(); } catch (_) { /* تجاهل */ }
  }

  /* لما التطبيق يتخفى نحرّر جلسة الصوت؛ ولما يرجع نرجّع السياق صاحي. */
  if (typeof document !== "undefined" && document.addEventListener) {
    document.addEventListener("visibilitychange", () => {
      if (document.hidden) {
        endAudioKeepAlive();
      } else if (!useMediaPlayback()) {
        prime();
      }
    });
  }

  function stop() {
    seq++;
    playToken++;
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
    stopMedia();
    cancelPrewarm();
    allowSleep();
    pendingEnd = null;
  }

  function canSpeak() {
    // مش بنشترط «enabled» هنا: طبقة Voice هي اللي بتقرر تستخدم Phonon
    // ولا النظام. وده عشان نستخدم Phonon للفرنسي حتى لو المستخدم
    // مختار «النظام» ومفيش صوت فرنسي على الجهاز.
    return !!tts && status.state === "ready";
  }

  /* ---------- توليد مسبق (اختياري) ----------
     في الدروس بنولّد كلمة الكارت الجاي في الخلفية أثناء ما المستخدم
     لسه بيقرا الكارت الحالي، عشان لما يوصلها تبقى جاهزة في الكاش
     وتنطق فوراً. بيتلغي فوراً لو جه نطق حقيقي. */
  let prewarmController = null;
  function cancelPrewarm() {
    const ac = prewarmController;
    prewarmController = null;
    if (ac) { try { ac.abort(); } catch (_) { /* تجاهل */ } }
  }

  /* هل النطق ده متولّد ومحفوظ بالفعل؟ (بنفس تقسيم speak بالظبط) */
  function isCached(text) {
    if (!text) return false;
    return splitSpeech(String(text)).every((seg) => pcmCache.has(voiceName + "\u0000" + seg));
  }

  async function prewarm(text) {
    if (!text || !canSpeak() || controller || prewarmController) return false;
    // لو المستخدم مختار النظام وفيه صوت فرنسي على الجهاز، مالوش لازمة
    // نستهلك المعالج في توليد Phonon.
    if (!enabled) {
      const sysFr = window.Voice && typeof window.Voice.systemHasFrench === "function" && window.Voice.systemHasFrench();
      if (sysFr) return false;
    }
    if (String(text).length > PCM_CACHE_MAX_TEXT) return false;
    // بنولّد بنفس تقسيم النطق (قطعة قطعة) عشان لما المستخدم يدوس
    // على الكلمة يلاقيها متخزّنة بنفس المفاتيح وتشتغل فوراً.
    const segments = splitSpeech(String(text));
    const ac = new AbortController();
    prewarmController = ac;
    try {
      for (const segment of segments) {
        if (ac.signal.aborted) return false;
        const segKey = voiceName + "\u0000" + segment;
        if (pcmCache.has(segKey)) continue;
        // موجود على القرص من جلسة قديمة؟ مش محتاج توليد.
        if (await loadPcmFromDisk(segKey)) {
          if (ac.signal.aborted) return false;
          continue;
        }
        if (ac.signal.aborted) return false;
        const parts = [];
        let total = 0;
        for await (const chunk of tts.stream(segment, { voice: voiceName, signal: ac.signal })) {
          if (ac.signal.aborted) return false;
          if (!chunk || !chunk.length) continue;
          parts.push(chunk);
          total += chunk.length;
        }
        if (ac.signal.aborted) return false;
        if (!total) continue;
        const pcm = new Float32Array(total);
        let offset = 0;
        for (const part of parts) { pcm.set(part, offset); offset += part.length; }
        rememberPcm(segKey, pcm);
      }
      return true;
    } catch (_) {
      return false;
    } finally {
      if (prewarmController === ac) prewarmController = null;
    }
  }

  // يُستدعى من أول لمسة/ضغطة مفتاح عشان نفتح مسار الصوت على الموبايل والتابلت.
  // بننادي عليها مع كل لمسة (مش مرة واحدة) لأن أندرويد/iOS بيرجعوا يعلّقوا
  // الصوت بعد ما التطبيق يتخفى أو الجهاز يقفل.
  function prime() {
    const audio = ensureContext();
    if (audio && audio.state === "suspended") {
      try {
        const p = audio.resume();
        if (p && typeof p.catch === "function") p.catch(() => { /* تجاهل */ });
      } catch (_) { /* تجاهل */ }
    }
    if (useMediaPlayback()) {
      unlockMedia();
    } else {
      // خلّي السياق صاحي طول ما التطبيق مفتوح عشان النطق يشتغل فوراً
      // من غير ما يستنى لمسة تانية.
      beginAudioKeepAlive();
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
    cancelPrewarm();
    const mine = ++seq;
    pendingEnd = typeof options.onend === "function" ? options.onend : null;
    controller = new AbortController();
    keepAwake();
    // سيب سياق الصوت صاحي طول فترة التوليد والتشغيل.
    beginAudioKeepAlive();

    // أوقف نطق صوت النظام لو كان شغال أو مجدول، عشان مايشتغلش الاتنين مع بعض
    // (ده كان بيسبب تقطيع وصوت غير واضح على الأجهزة اللي فيها صوت فرنسي).
    try {
      if (window.Voice && typeof window.Voice.cancelPending === "function") {
        window.Voice.cancelPending();
      } else if (typeof window.speechSynthesis !== "undefined") {
        window.speechSynthesis.cancel();
      }
    } catch (_) { /* تجاهل */ }

    // نداء «بدأ الصوت فعلاً» — الواجهة بتستخدمه عشان تشيل مؤشّر التجهيز.
    let started = false;
    const notifyStart = () => {
      if (started) return;
      started = true;
      if (typeof options.onstart === "function") { try { options.onstart(); } catch (_) { /* تجاهل */ } }
    };

    const segments = splitSpeech(String(text));
    // بنبدأ توليد أول قطعة فوراً.
    let nextJob = prepareSegment(segments[0], mine);

    for (let i = 0; i < segments.length; i++) {
      if (mine !== seq) return true;
      const isLast = i === segments.length - 1;
      const prep = await nextJob;
      if (mine !== seq) return true;
      if (!prep) {
        if (mine !== seq) return true;
        allowSleep();
        controller = null;
        if (started) {
          emitEnd(mine);
        } else {
          pendingEnd = null;
          if (typeof options.onerror === "function") { try { options.onerror(); } catch (_) { /* تجاهل */ } }
        }
        return false;
      }

      /* توليد القطعة اللي بعدها يبدأ دلوقتي — وقت ما القطعة الحالية
         بتتشغّل — عشان مايبقاش فيه صمت طويل بين القطع على J6. */
      if (!isLast) nextJob = prepareSegment(segments[i + 1], mine);

      const ok = await playSegment(segments[i], prep, rate, mine, notifyStart, isLast);
      if (!ok) {
        if (mine !== seq) return true;
        allowSleep();
        controller = null;
        if (started) {
          emitEnd(mine);
        } else {
          pendingEnd = null;
          if (typeof options.onerror === "function") { try { options.onerror(); } catch (_) { /* تجاهل */ } }
        }
        return false;
      }
    }
    if (mine === seq) controller = null;
    return true;
  }

  /* توليد (أو استرجاع من الكاش) قطعة واحدة. بيرجّع null لو حصل خطأ
     أو اتلغى النطق قبل ما يخلص. */
  async function prepareSegment(text, mine) {
    const key = voiceName + "\u0000" + String(text);
    const sampleRate = (tts && tts.sampleRate) || 24000;
    try {
      let pcm = pcmCache.get(key);
      let cached = !!pcm;
      // الذاكرة فاضية بعد قفل التطبيق؟ نشوف كاش القرص قبل التوليد.
      if (!pcm) {
        pcm = await loadPcmFromDisk(key);
        if (mine !== seq) return null;
        cached = !!pcm;
      }
      const genStart = Date.now();

      if (!pcm) {
        const parts = [];
        let total = 0;
        const signal = controller ? controller.signal : undefined;
        for await (const chunk of tts.stream(String(text), { voice: voiceName, signal })) {
          if (mine !== seq) return null;
          if (!chunk || !chunk.length) continue;
          parts.push(chunk);
          total += chunk.length;
        }
        if (mine !== seq) return null;
        if (!total) return { text: String(text), pcm: null, sampleRate, cached: false, genMs: 0 };

        pcm = new Float32Array(total);
        let offset = 0;
        for (const part of parts) {
          pcm.set(part, offset);
          offset += part.length;
        }
        if (String(text).length <= PCM_CACHE_MAX_TEXT) rememberPcm(key, pcm);
      }

      return {
        text: String(text),
        pcm,
        sampleRate,
        cached,
        genMs: cached ? 0 : Math.max(0, Date.now() - genStart)
      };
    } catch (_) {
      return null;
    }
  }

  /* تشغيل قطعة واحدة والانتظار لحد ما تخلص. */
  async function playSegment(text, prep, rate, mine, notifyStart, isLast) {
    if (!prep || !prep.pcm) {
      if (isLast) emitEnd(mine);
      return true;
    }
    const pcm = prep.pcm;
    const sampleRate = prep.sampleRate;

    // إشارة «القطعة خلصت» — بنستناها قبل ما نبدأ اللي بعدها.
    let ended = null;
    const endPromise = new Promise((resolve) => { ended = resolve; });
    const finishSegment = () => {
      const fn = ended;
      ended = null;
      if (fn) fn();
    };

    try {
      if (mine !== seq) return true;

      resetLastPlay(text, pcm.length, sampleRate);
      lastPlay.cached = prep.cached;
      lastPlay.genMs = prep.genMs;

      /* اختيار مسار التشغيل:
         1) WebAudio (المسار الافتراضي — أثبت على سامسونج).
         2) عنصر <audio> كاحتياطي لو WebAudio فشل.
         أي مسار بيرجّع false لو فشل، فبنجرّب اللي بعده بدل ما نسكت. */
      const preferMedia = useMediaPlayback();
      // نعدّل السرعة مرة واحدة ونشغّل بسرعة 1 على كل المسارات، عشان
      // تغيير playbackRate مباشرةً بيقطع الصوت على أندرويد (سامسونج بالذات).
      const playable = timeScale(pcm, rate);
      let played = false;

      if (preferMedia) {
        played = await playViaMedia(playable, sampleRate, mine, notifyStart, isLast, finishSegment);
        if (!played) stopMedia();
      }
      if (!played && mine === seq) {
        played = await playViaWebAudio(playable, sampleRate, mine, notifyStart, isLast, finishSegment);
      }
      if (!played && mine === seq) {
        // قبل ما نجرّب الوسائط، اقفل مذبذب الإبقاء عشان مايتعارضش مع Audio Focus.
        endAudioKeepAlive();
        played = await playViaMedia(playable, sampleRate, mine, notifyStart, isLast, finishSegment);
      }
      if (!played) throw new Error("playback failed");

      // استنى القطعة تخلص (أو مهلة أمان) قبل ما نبدأ اللي بعدها.
      const expectedMs = (pcm.length / sampleRate) * 1000;
      await waitEnd(endPromise, expectedMs + 4000);
      return true;
    } catch (err) {
      allowSleep();
      if (mine === seq) {
        lastPlay.result = lastPlay.result || "error";
      }
      return false;
    }
  }

  /* ---------- تقسيم النص للنطق ----------
     على الأجهزة الضعيفة (J6 مثلًا) توليد الجملة الطويلة بياكل وقت كبير،
     والمستخدم بيقعد مستني من غير ما يسمع حاجة. فبنقسم النص لقطع قصيرة
     عند نهاية الجملة أو الفاصلة، ونولّد وننطق كل قطعة لوحدها — أول كلام
     بيوصل أسرع بكتير، والوقفة بين القطع بتبان زي وقفة طبيعية. */
  const SPEECH_SEGMENT_MAX = 72;
  const SPEECH_FIRST_MAX = 42;
  function splitSpeech(text) {
    const clean = String(text).replace(/\s+/g, " ").trim();
    if (!clean || clean.length <= SPEECH_FIRST_MAX) return [clean];

    const sentences = clean.match(/[^.!?…]+[.!?…]*/g) || [clean];
    const pieces = [];
    const pushPiece = (value) => {
      let rest = String(value).trim();
      while (rest.length > SPEECH_SEGMENT_MAX) {
        let cut = rest.lastIndexOf(" ", SPEECH_SEGMENT_MAX);
        if (cut < 24) cut = rest.indexOf(" ", SPEECH_SEGMENT_MAX);
        if (cut === -1) break;
        pieces.push(rest.slice(0, cut).trim());
        rest = rest.slice(cut).trim();
      }
      if (rest) pieces.push(rest);
    };

    for (const sentence of sentences) {
      const t = sentence.trim();
      if (!t) continue;
      if (t.length <= SPEECH_SEGMENT_MAX) { pieces.push(t); continue; }
      // جملة طويلة: نقسمها عند الفواصل الأول (نفس طبيعة الوقفة في الكلام).
      const clauses = t.replace(/\s*([,;:])\s*/g, "$1\u0001").split("\u0001");
      for (const clause of clauses) pushPiece(clause);
    }

    // مانسيبش قطعة قصيرة أوي لوحدها (كلمة واحدة مقطوعة) — نضمّها للي بعدها.
    const merged = [];
    for (const piece of pieces) {
      const last = merged.length ? merged[merged.length - 1] : "";
      if (last && last.length < 16 && (last.length + piece.length) <= SPEECH_SEGMENT_MAX + 14) {
        merged[merged.length - 1] = last + " " + piece;
      } else {
        merged.push(piece);
      }
    }

    /* أول قطعة نخليها أقصر شوية (≈42 حرف). هي اللي بتحدد مدة الانتظار
       الأول على الأجهزة البطيئة، والباقي بيتولّد في الخلفية أثناء النطق
       فمش بيزوّد وقت. */
    if (merged.length && merged[0].length > SPEECH_FIRST_MAX) {
      const first = merged[0];
      let cut = first.lastIndexOf(" ", SPEECH_FIRST_MAX);
      if (cut < 18) cut = first.indexOf(" ", SPEECH_FIRST_MAX);
      if (cut > 0) {
        merged.splice(0, 1, first.slice(0, cut).trim(), first.slice(cut).trim());
      }
    }
    return merged.length ? merged : [clean];
  }

  /* بنستنى نهاية تشغيل القطعة قبل ما نولّد اللي بعدها، عشان النطق
     مايتداخلش. لو حصل حاجة منعت الإعلان (إلغاء) بنكمّل بعد مهلة. */
  function waitEnd(promise, ms) {
    return Promise.race([
      promise,
      new Promise((resolve) => window.setTimeout(resolve, ms))
    ]);
  }

  /* ---------- الواجهة ---------- */
  async function clearModel() {
    stop();
    endAudioKeepAlive();
    clearPcmCache();
    if (tts) {
      try { tts.dispose(); } catch (_) { /* تجاهل */ }
    }
    tts = null;
    try { await caches.delete(CACHE_NAME); } catch (_) { /* تجاهل */ }
    // النطق المحفوظ على القرص بيخص نفس الموديل، فبيتمسح معاه.
    try { await caches.delete(PCM_STORE); } catch (_) { /* تجاهل */ }
    try { window.localStorage.removeItem(PCM_INDEX_KEY); } catch (_) { /* تجاهل */ }
    setStatus({ state: "idle", percent: 0, loaded: 0, total: 0, file: "", device: "", threads: 0, error: "" });
  }

  function unload() {
    stop();
    endAudioKeepAlive();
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
    prewarm,
    stop,
    prime,
    unload,
    clearModel,
    cachedBytes,
    setEnabled,
    setVoice,
    setPlaybackMode,
    canSpeak,
    isCached,
    isEnabled() { return enabled; },
    onChange(fn) { listeners.push(fn); try { fn(Object.assign({}, status)); } catch (_) { /* تجاهل */ } },
    getStatus() { return Object.assign({}, status); },
    getDiagnostics() { return Object.assign({}, lastPlay); },
    get voices() { return VOICES.map((v) => Object.assign({}, v)); },
    get voiceName() { return voiceName; },
    get playbackMode() { return useMediaPlayback() ? "media" : "webaudio"; },
    get ready() { return !!tts && status.state === "ready"; },
    get error() { return lastError; },
    get totalBytes() { return FILES.weights.size + FILES.config.size + FILES.tokenizer.size + voiceFile(voiceName).size; },
    formatMB: mb
  };
})();
