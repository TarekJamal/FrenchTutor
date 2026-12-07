/* =========================================================
   كرواسو — طبقة الصوت
   Voice: نطق فرنسي/عربي عبر Web Speech API
   SoundKit: مؤثرات صوتية مولّدة بـ Web Audio
   ========================================================= */

const Voice = (() => {
  const supported = typeof window !== "undefined" && "speechSynthesis" in window;
  let voices = [];
  let frVoices = [];
  let arVoices = [];
  let seq = 0;
  const listeners = [];

  /* مراجع لازم تفضل موجودة طول النطق: كروم على أندرويد بيجمع الـ
     utterance من الذاكرة (GC) لو مفيش مرجع ليه، وبعد كده الصوت
     بيقطع بعد أول كلمة. */
  let currentUtterance = null;
  let startTimer = 0;
  let keepAliveTimer = 0;

  function clearTimers() {
    if (startTimer) { window.clearTimeout(startTimer); startTimer = 0; }
    if (keepAliveTimer) { window.clearInterval(keepAliveTimer); keepAliveTimer = 0; }
  }

  function refresh() {
    if (!supported) return;
    voices = window.speechSynthesis.getVoices() || [];
    frVoices = voices.filter((v) => (v.lang || "").toLowerCase().startsWith("fr"));
    arVoices = voices.filter((v) => (v.lang || "").toLowerCase().startsWith("ar"));
    listeners.forEach((fn) => {
      try { fn(); } catch (_) { /* ignore */ }
    });
  }

  function init() {
    if (!supported) return;
    refresh();
    if (typeof window.speechSynthesis.addEventListener === "function") {
      window.speechSynthesis.addEventListener("voiceschanged", refresh);
    }
    window.speechSynthesis.onvoiceschanged = refresh;
  }

  function onVoices(fn) {
    listeners.push(fn);
    if (voices.length) fn();
  }

  function pickFr(preferredURI) {
    if (preferredURI) {
      const exact = voices.find((v) => v.voiceURI === preferredURI);
      if (exact) return exact;
    }
    if (!frVoices.length) return null;
    const frFR = frVoices.filter((v) => /^fr[-_]FR/i.test(v.lang || ""));
    const pool = frFR.length ? frFR : frVoices;
    const google = pool.find((v) => /google/i.test(v.name));
    if (google) return google;
    const natural = pool.find((v) => /(amelie|thomas|audrey|denise|natural|neural)/i.test(v.name));
    return natural || pool[0];
  }

  function pickAr() {
    if (!arVoices.length) return null;
    const eg = arVoices.find((v) => /^ar[-_]EG/i.test(v.lang || ""));
    if (eg) return eg;
    const sa = arVoices.find((v) => /^ar[-_]SA/i.test(v.lang || ""));
    return sa || arVoices[0];
  }

  /* لازم الصوتين (Phonon وصوت النظام) مايشتغلوش في نفس الوقت:
     التشغيل المزدوج بيعمل تقطيع وصوت غير واضح. */
  function stopPhonon() {
    const p = window.PhononEngine;
    if (p && typeof p.stop === "function") {
      try { p.stop(); } catch (_) { /* ignore */ }
    }
  }

  /* لما التطبيق يرجع من الخلفية، كروم بيسيب النطق متوقف — نكمّل. */
  if (typeof document !== "undefined" && document.addEventListener) {
    document.addEventListener("visibilitychange", () => {
      if (!supported || document.hidden) return;
      try {
        if (window.speechSynthesis.paused) window.speechSynthesis.resume();
      } catch (_) { /* ignore */ }
    });
  }

  /* تقدير مدة النطق بالثواني — للتأكد إن الصوت خلص فعلاً وماتقطعش بدري. */
  function estimateSeconds(text, rate) {
    const words = String(text).trim().split(/\s+/).filter(Boolean).length || 1;
    return (words * 0.42 + 0.3) / Math.max(0.4, rate);
  }

  /* كروم أحياناً بيسيب طابور النطق متوقف (paused) لوحده، خاصة بعد ما
     الصفحة تتخفي أو الجهاز يدخل في وضع توفير الطاقة. */
  function startKeepAlive(mySeq) {
    if (keepAliveTimer) window.clearInterval(keepAliveTimer);
    keepAliveTimer = window.setInterval(() => {
      if (mySeq !== seq) {
        window.clearInterval(keepAliveTimer);
        keepAliveTimer = 0;
        return;
      }
      try {
        const synth = window.speechSynthesis;
        if (!synth.speaking) {
          window.clearInterval(keepAliveTimer);
          keepAliveTimer = 0;
          return;
        }
        if (synth.paused) synth.resume();
      } catch (_) { /* ignore */ }
    }, 4000);
  }

  function speakNow(text, lang, rate, options, mySeq, isRetry) {
    if (mySeq !== seq) return;
    const synth = window.speechSynthesis;
    let u;
    try { u = new SpeechSynthesisUtterance(text); } catch (_) { return; }

    u.lang = lang;
    u.rate = rate;
    u.pitch = options.pitch == null ? 1 : options.pitch;
    u.volume = 1;
    const voice = lang.toLowerCase().startsWith("fr") ? pickFr(options.voiceURI) : pickAr();
    if (voice) u.voice = voice;

    currentUtterance = u;
    // كل حدث بيتأكد إنه لسه بتاع نفس الـ utterance (مش واحدة قديمة/ملغية).
    const mineUtterance = () => mySeq === seq && currentUtterance === u;
    let started = false;
    let startedAt = 0;

    u.onstart = () => {
      if (!mineUtterance()) return;
      started = true;
      startedAt = Date.now();
      if (startTimer) { window.clearTimeout(startTimer); startTimer = 0; }
      startKeepAlive(mySeq);
    };

    u.onend = () => {
      if (!mineUtterance()) return;
      clearTimers();
      currentUtterance = null;

      // لو النطق خلص بسرعة غير طبيعية يبقى اتقطع — جرّب مرة واحدة.
      const spokenMs = started ? Date.now() - startedAt : 0;
      if (!isRetry && started && estimateSeconds(text, rate) > 1.4 && spokenMs < 400) {
        window.setTimeout(() => speakNow(text, lang, rate, options, mySeq, true), 140);
        return;
      }
      if (typeof options.onend === "function") {
        try { options.onend(); } catch (_) { /* ignore */ }
      }
    };

    u.onerror = (event) => {
      if (!mineUtterance()) return;
      const code = (event && event.error) || "";
      clearTimers();
      currentUtterance = null;

      // الإلغاء من عندنا مش خطأ.
      if (code === "interrupted" || code === "canceled") return;
      if (!isRetry && code !== "not-allowed") {
        window.setTimeout(() => speakNow(text, lang, rate, options, mySeq, true), 160);
        return;
      }
      if (typeof options.onerror === "function") {
        try { options.onerror(event); } catch (_) { /* ignore */ }
      }
    };

    try {
      if (synth.paused) synth.resume();
      synth.speak(u);
    } catch (_) { return; }

    /* مراقب البداية: لو onstart مجاش خالص في خلال 1.6 ثانية
       (طابور متعطل) نلغي ونجرّب تاني بدل ما التطبيق يفضل ساكت. */
    if (startTimer) window.clearTimeout(startTimer);
    startTimer = window.setTimeout(() => {
      if (mySeq !== seq || started || currentUtterance !== u) return;
      try { synth.cancel(); } catch (_) { /* ignore */ }
      currentUtterance = null;
      if (!isRetry) speakNow(text, lang, rate, options, mySeq, true);
      else if (typeof options.onerror === "function") {
        try { options.onerror(); } catch (_) { /* ignore */ }
      }
    }, 1600);
  }

  function speak(text, opts) {
    if (!supported || !text) return false;
    const options = opts || {};
    const lang = options.lang || "fr-FR";
    const rate = Math.min(1.5, Math.max(0.4, options.rate == null ? 0.92 : options.rate));
    const mySeq = ++seq;
    const synth = window.speechSynthesis;

    let busy = false;
    try { busy = !!(synth.speaking || synth.pending); } catch (_) { /* ignore */ }

    // صوت النظام بياخد مكان Phonon فوراً.
    stopPhonon();
    clearTimers();
    currentUtterance = null;
    if (busy) { try { synth.cancel(); } catch (_) { /* ignore */ } }

    // بعد cancel لازم فاصل صغير قبل speak، وإلا كروم على أندرويد بينطق
    // أول كلمة بس (bug معروف في الـ Web Speech API).
    window.setTimeout(() => {
      if (mySeq !== seq) return;
      speakNow(String(text), lang, rate, options, mySeq, false);
    }, busy ? 140 : 60);

    return true;
  }

  /* Phonon TTS نطق فرنسي داخل المتصفح — الأولوية له لو جاهز ومفعّل. */
  function phonon() {
    const engine = window.PhononEngine;
    return engine && typeof engine.canSpeak === "function" && engine.canSpeak() ? engine : null;
  }

  return {
    supported,
    init,
    refresh,
    onVoices,
    speak,
    speakFr(text, opts) {
      const p = phonon();
      if (p) {
        const options = opts || {};
        if (window.console && console.debug) console.debug("[audio] Phonon →", text);
        return p.speak(text, { rate: options.rate, onend: options.onend, onerror: options.onerror });
      }
      if (window.console && console.debug) console.debug("[audio] System fr-FR →", text);
      return speak(text, Object.assign({ lang: "fr-FR" }, opts || {}));
    },
    speakAr(text, opts) {
      // من غير صوت عربي مثبت، المتصفح بيقرأ العربي بصوت لغة تانية (فرنسي مثلاً)
      // وده بيدخل مع النطق الفرنسي ويعمل تشويش. الأفضل نسكت ونبيّن رسالة.
      if (!arVoices.length) return false;
      return speak(text, Object.assign({ lang: "ar-EG" }, opts || {}));
    },
    getVoices() { return voices.slice(); },
    getFrVoices() { return frVoices.slice(); },
    getArVoices() { return arVoices.slice(); },
    hasArabic() { return arVoices.length > 0; },
    hasFrench() { return frVoices.length > 0 || !!phonon(); },
    systemHasFrench() { return frVoices.length > 0; },
    usingPhonon() { return !!phonon(); },
    /* إلغاء أي نطق نظام مجدول أو شغال، من غير ما نلمس Phonon.
       Phonon بينده عليها قبل ما يبدأ عشان مايشتغلش صوتين مع بعض. */
    cancelPending() {
      seq++;
      clearTimers();
      currentUtterance = null;
      if (!supported) return;
      try {
        const synth = window.speechSynthesis;
        // بنلغي بس لو فعلاً فيه حاجة شغالة: cancel على طابور فاضي
        // بيخلي كروم على أندرويد يقطع النطق اللي بعده.
        if (synth.speaking || synth.pending) synth.cancel();
      } catch (_) { /* ignore */ }
    },
    stop() {
      stopPhonon();
      seq++;
      clearTimers();
      currentUtterance = null;
      if (!supported) return;
      try { window.speechSynthesis.cancel(); } catch (_) { /* ignore */ }
    }
  };
})();

const SoundKit = (() => {
  let ctx = null;
  let enabled = true;

  function ensure() {
    if (ctx) {
      if (ctx.state === "suspended") { try { ctx.resume(); } catch (_) { /* ignore */ } }
      return ctx;
    }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    try { ctx = new AC(); } catch (_) { return null; }
    return ctx;
  }

  function tone(freq, dur, type, gain, when, slideTo) {
    if (!enabled) return;
    const c = ensure();
    if (!c) return;
    const t0 = c.currentTime + (when || 0);
    const osc = c.createOscillator();
    const g = c.createGain();
    osc.type = type || "sine";
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) {
      try { osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur); } catch (_) { /* ignore */ }
    }
    const peak = gain == null ? 0.08 : gain;
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(peak, t0 + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(g);
    g.connect(c.destination);
    osc.start(t0);
    osc.stop(t0 + dur + 0.06);
  }

  function notes(list, step, dur, type, gain) {
    list.forEach((f, i) => tone(f, dur, type, gain, i * step));
  }

  return {
    ensure,
    setEnabled(value) { enabled = !!value; },
    isEnabled() { return enabled; },
    correct() { notes([523.25, 659.25, 783.99], 0.07, 0.16, "sine", 0.075); },
    wrong() {
      tone(196, 0.26, "sawtooth", 0.055, 0, 130);
      tone(147, 0.3, "triangle", 0.045, 0.06, 105);
    },
    click() { tone(660, 0.05, "triangle", 0.035); },
    pop() { tone(880, 0.09, "sine", 0.05, 0, 1180); },
    match() { tone(740, 0.1, "sine", 0.055); tone(988, 0.15, "sine", 0.05, 0.08); },
    star() { tone(1046, 0.13, "sine", 0.06); tone(1318, 0.18, "sine", 0.05, 0.09); },
    win() { notes([523.25, 659.25, 783.99, 1046.5, 1318.5], 0.1, 0.24, "triangle", 0.07); },
    levelUp() { notes([392, 523.25, 659.25, 783.99, 1046.5], 0.11, 0.24, "sine", 0.08); },
    coin() { tone(988, 0.07, "square", 0.045); tone(1319, 0.12, "square", 0.04, 0.07); }
  };
})();

window.Voice = Voice;
window.SoundKit = SoundKit;
