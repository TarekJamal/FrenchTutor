/* =========================================================
   كرواسو — محرّك التطبيق
   ========================================================= */
(() => {
  "use strict";

  const STORAGE_KEY = "croassou_v1";
  const DAILY_GOAL = 50;
  const MAX_HEARTS = 5;
  const APP_VERSION = "2.8";

  const LEVELS = [
    { xp: 0, title: "مبتدئ", fr: "Débutant" },
    { xp: 100, title: "فضولي", fr: "Curieux" },
    { xp: 250, title: "متعلّم", fr: "Apprenti" },
    { xp: 450, title: "مغامر", fr: "Aventurier" },
    { xp: 700, title: "واثق", fr: "Confiant" },
    { xp: 1000, title: "متمكن", fr: "Connaisseur" },
    { xp: 1500, title: "خبير", fr: "Expert" },
    { xp: 2200, title: "أسطورة", fr: "Légende" }
  ];

  /* ---------- أدوات مساعدة ---------- */
  const $ = (sel, root) => (root || document).querySelector(sel);
  const $$ = (sel, root) => Array.from((root || document).querySelectorAll(sel));
  const clamp = (n, min, max) => Math.min(max, Math.max(min, n));

  function esc(value) {
    return String(value == null ? "" : value).replace(/[&<>"']/g, (c) => ({
      "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
    }[c]));
  }
  const attr = esc;
  const frSpan = (text) => `<span class="fr" dir="ltr">${esc(text)}</span>`;

  function shuffle(list) {
    const arr = list.slice();
    for (let i = arr.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      const tmp = arr[i]; arr[i] = arr[j]; arr[j] = tmp;
    }
    return arr;
  }
  const pick = (list) => list[Math.floor(Math.random() * list.length)];

  function dateKey(d) {
    const dt = d || new Date();
    const y = dt.getFullYear();
    const m = String(dt.getMonth() + 1).padStart(2, "0");
    const day = String(dt.getDate()).padStart(2, "0");
    return `${y}-${m}-${day}`;
  }
  const todayKey = () => dateKey(new Date());
  function addDaysKey(key, delta) {
    const parts = key.split("-").map(Number);
    const dt = new Date(parts[0], parts[1] - 1, parts[2], 12, 0, 0);
    dt.setDate(dt.getDate() + delta);
    return dateKey(dt);
  }
  function dayOfYear() {
    const now = new Date();
    const start = new Date(now.getFullYear(), 0, 0, 12, 0, 0);
    return Math.floor((now - start) / 86400000);
  }
  function formatTime(totalSeconds) {
    const s = Math.max(0, Math.floor(totalSeconds || 0));
    return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
  }

  function normalizeFr(text) {
    return String(text || "")
      .toLowerCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/œ/g, "oe")
      .replace(/æ/g, "ae")
      .replace(/[’]/g, "'")
      .replace(/[^a-z0-9' ]/g, " ")
      .replace(/\s+/g, " ")
      .trim();
  }

  function normalizeLoose(text) {
    return String(text || "")
      .toLowerCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/œ/g, "oe")
      .replace(/æ/g, "ae")
      .replace(/[\u064B-\u0652\u0670]/g, "")
      .replace(/[’]/g, "'")
      .replace(/[^\p{L}\p{N}]+/gu, " ")
      .trim();
  }
  function levenshtein(a, b) {
    if (a === b) return 0;
    if (!a.length) return b.length;
    if (!b.length) return a.length;
    let prev = new Array(b.length + 1);
    for (let j = 0; j <= b.length; j++) prev[j] = j;
    for (let i = 1; i <= a.length; i++) {
      const cur = [i];
      for (let j = 1; j <= b.length; j++) {
        cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      }
      prev = cur;
    }
    return prev[b.length];
  }
  function similarity(a, b) {
    const max = Math.max(a.length, b.length, 1);
    return 1 - levenshtein(a, b) / max;
  }

  /* ---------- فهارس المحتوى ---------- */
  const ALL_LESSONS = [];
  const ALL_ITEMS = [];
  const LESSON_BY_ID = new Map();

  COURSE.forEach((unit) => {
    unit.lessons.forEach((lesson) => {
      lesson.unitId = unit.id;
      lesson.unitTitle = unit.title;
      lesson.unitColor = unit.color;
      ALL_LESSONS.push(lesson);
      LESSON_BY_ID.set(lesson.id, lesson);
      lesson.items.forEach((item) => {
        item.lessonId = lesson.id;
        item.unitId = unit.id;
        item.lessonTitle = lesson.title;
        ALL_ITEMS.push(item);
      });
    });
  });

  const getLesson = (id) => LESSON_BY_ID.get(id) || null;
  const getUnit = (id) => COURSE.find((u) => u.id === id) || null;
  function getNextLesson(id) {
    const idx = ALL_LESSONS.findIndex((l) => l.id === id);
    return idx >= 0 && idx + 1 < ALL_LESSONS.length ? ALL_LESSONS[idx + 1] : null;
  }
  function getContinueLesson() {
    return ALL_LESSONS.find((l) => !state.lessons[l.id]) || ALL_LESSONS[0];
  }
  function unitStats(unit) {
    let done = 0;
    let stars = 0;
    unit.lessons.forEach((l) => {
      const rec = state.lessons[l.id];
      if (rec) { done++; stars += rec.stars || 0; }
    });
    return { total: unit.lessons.length, done, stars, pct: unit.lessons.length ? done / unit.lessons.length : 0 };
  }
  const lessonsDone = () => Object.keys(state.lessons).length;
  const wordsDone = () => state.learnedWords.length;
  const perfectDone = () => Object.values(state.lessons).filter((l) => l && l.stars === 3).length;
  const accuracyPct = () => state.stats.answered ? Math.round((state.stats.correct / state.stats.answered) * 100) : 0;

  /* ---------- الحالة والتخزين ---------- */
  function freshState() {
    return {
      xp: 0,
      streak: { count: 0, last: null },
      activeDays: [],
      daily: { date: todayKey(), xp: 0 },
      lessons: {},
      learnedWords: [],
      favorites: [],
      achievements: {},
      stats: {
        correct: 0,
        answered: 0,
        matchWins: 0,
        quick: 0,
        listen: 0,
        dailyGoals: 0,
        alphabet: [],
        pronounced: []
      },
      settings: {
        rate: 0.92,
        sfx: true,
        theme: "dark",
        voice: "",
        autoSpeak: true,
        ttsEngine: "auto",
        audioPath: "auto",
        phononVoice: "Noémie",
        setupDone: false
      },
      seenWelcome: false,
      createdAt: Date.now()
    };
  }

  function mergeState(base, saved) {
    const out = Object.assign({}, base, saved || {});
    out.streak = Object.assign({}, base.streak, (saved && saved.streak) || {});
    out.daily = Object.assign({}, base.daily, (saved && saved.daily) || {});
    out.settings = Object.assign({}, base.settings, (saved && saved.settings) || {});
    out.stats = Object.assign({}, base.stats, (saved && saved.stats) || {});
    out.lessons = (saved && saved.lessons) || {};
    out.learnedWords = Array.isArray(saved && saved.learnedWords) ? saved.learnedWords : [];
    out.favorites = Array.isArray(saved && saved.favorites) ? saved.favorites : [];
    out.achievements = (saved && saved.achievements) || {};
    out.activeDays = Array.isArray(saved && saved.activeDays) ? saved.activeDays : [];
    return out;
  }

  function loadState() {
    const base = freshState();
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) return mergeState(base, JSON.parse(raw));
    } catch (_) { /* تجاهل */ }
    return base;
  }

  let state = loadState();
  function save() {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); } catch (_) { /* تجاهل */ }
  }

  function ensureDaily() {
    const key = todayKey();
    if (state.daily.date !== key) {
      state.daily = { date: key, xp: 0 };
      save();
    }
  }

  function levelInfo() {
    let idx = 0;
    for (let i = 0; i < LEVELS.length; i++) if (state.xp >= LEVELS[i].xp) idx = i;
    const current = LEVELS[idx];
    const next = LEVELS[idx + 1] || null;
    const pct = next ? clamp((state.xp - current.xp) / (next.xp - current.xp), 0, 1) : 1;
    return { index: idx, current, next, pct };
  }

  function addXp(amount) {
    if (!amount) return;
    ensureDaily();
    const beforeLevel = levelInfo().index;
    const beforeDaily = state.daily.xp;
    state.xp += amount;
    state.daily.xp += amount;
    if (beforeDaily < DAILY_GOAL && state.daily.xp >= DAILY_GOAL) {
      state.stats.dailyGoals = (state.stats.dailyGoals || 0) + 1;
      window.setTimeout(() => {
        SoundKit.win();
        toast("🎯 هدف اليوم اكتمل! استمر كده…", "gold", 3800);
      }, 500);
    }
    const afterLevel = levelInfo().index;
    if (afterLevel > beforeLevel) {
      window.setTimeout(() => {
        SoundKit.levelUp();
        toast(`🏅 مستوى جديد: ${LEVELS[afterLevel].title} · ${LEVELS[afterLevel].fr}`, "gold", 4200);
      }, 420);
    }
    save();
    updateTop();
  }

  function touchStreak() {
    const key = todayKey();
    if (!state.activeDays.includes(key)) state.activeDays.push(key);
    state.activeDays = state.activeDays.slice(-90);
    if (state.streak.last !== key) {
      state.streak.count = state.streak.last === addDaysKey(key, -1) ? state.streak.count + 1 : 1;
      state.streak.last = key;
    }
    save();
    updateTop();
  }

  function markWord(item) {
    if (!item) return false;
    if (state.learnedWords.includes(item.fr)) return false;
    state.learnedWords.push(item.fr);
    if (session.active && !session.newWords.includes(item.fr)) session.newWords.push(item.fr);
    save();
    return true;
  }

  /* ---------- الإنجازات ---------- */
  const ACHIEVEMENTS = [
    { id: "first_lesson", icon: "🌱", title: "أول خطوة", desc: "أكمل أول درس ليك.", target: 1, progress: lessonsDone },
    { id: "lessons5", icon: "📚", title: "طالب مجتهد", desc: "أكمل 5 دروس.", target: 5, progress: lessonsDone },
    { id: "lessons10", icon: "🎓", title: "نص الطريق", desc: "أكمل 10 دروس.", target: 10, progress: lessonsDone },
    { id: "lessons_all", icon: "🏅", title: "المنهج كامل", desc: "أكمل كل دروس المنهج.", target: ALL_LESSONS.length, progress: lessonsDone },
    { id: "xp250", icon: "⚡", title: "شعلة النقاط", desc: "اجمع 250 نقطة خبرة.", target: 250, progress: () => state.xp },
    { id: "xp1000", icon: "💎", title: "جامع النقاط", desc: "اجمع 1000 نقطة خبرة.", target: 1000, progress: () => state.xp },
    { id: "streak3", icon: "🔥", title: "3 أيام متتالية", desc: "ذاكر 3 أيام ورا بعض.", target: 3, progress: () => state.streak.count },
    { id: "streak7", icon: "🗓️", title: "أسبوع بلا انقطاع", desc: "حافظ على السلسلة 7 أيام.", target: 7, progress: () => state.streak.count },
    { id: "perfect", icon: "⭐", title: "درس مثالي", desc: "خلّص درس بثلاث نجوم.", target: 1, progress: perfectDone },
    { id: "words25", icon: "🧠", title: "25 كلمة", desc: "تعلّم 25 كلمة وجملة.", target: 25, progress: wordsDone },
    { id: "words75", icon: "📖", title: "75 كلمة", desc: "تعلّم 75 كلمة وجملة.", target: 75, progress: wordsDone },
    { id: "words150", icon: "🏆", title: "150 كلمة", desc: "تعلّم 150 كلمة وجملة.", target: 150, progress: wordsDone },
    { id: "alphabet", icon: "🔤", title: "أستاذ الأبجدية", desc: "استمع لكل حروف الفرنسية الـ26.", target: 26, progress: () => (state.stats.alphabet || []).length },
    { id: "match", icon: "🧩", title: "ملك التوصيل", desc: "اكسب لعبة توصيل واحدة.", target: 1, progress: () => state.stats.matchWins || 0 },
    { id: "quick", icon: "⚡", title: "سريع كالبرق", desc: "خلّص تحدي سريع.", target: 1, progress: () => state.stats.quick || 0 },
    { id: "listen", icon: "🎧", title: "أذن ذهبية", desc: "خلّص تدريب سمع.", target: 1, progress: () => state.stats.listen || 0 },
    { id: "daily", icon: "🎯", title: "هدف اليوم", desc: "حقّق هدف الـ50 نقطة في يوم.", target: 1, progress: () => state.stats.dailyGoals || 0 },
    { id: "favs", icon: "❤️", title: "جامع الكلمات", desc: "أضف 10 كلمات للمفضلة.", target: 10, progress: () => state.favorites.length },
    { id: "correct50", icon: "🎯", title: "إجابات دقيقة", desc: "جاوب 50 سؤال صح.", target: 50, progress: () => state.stats.correct || 0 }
  ];

  function checkAchievements(notify) {
    const unlocked = [];
    ACHIEVEMENTS.forEach((a) => {
      if (!state.achievements[a.id] && a.progress() >= a.target) {
        state.achievements[a.id] = Date.now();
        unlocked.push(a);
      }
    });
    if (unlocked.length) {
      save();
      if (notify) {
        unlocked.forEach((a, i) => {
          window.setTimeout(() => {
            SoundKit.coin();
            toast(`🏆 إنجاز جديد: ${a.title}`, "gold", 4000);
          }, 700 + i * 900);
        });
      }
    }
    return unlocked;
  }

  /* ---------- الشريط العلوي والتنقل ---------- */
  function updateTop() {
    const streakEl = $("#topStreak");
    const xpEl = $("#topXp");
    if (streakEl) streakEl.textContent = state.streak.count || 0;
    if (xpEl) xpEl.textContent = state.xp || 0;
    const soundBtn = $("#soundToggle");
    if (soundBtn) {
      soundBtn.textContent = state.settings.sfx ? "🔊" : "🔇";
      soundBtn.setAttribute("aria-label", state.settings.sfx ? "إيقاف المؤثرات الصوتية" : "تشغيل المؤثرات الصوتية");
    }
    const themeBtn = $("#themeToggle");
    if (themeBtn) themeBtn.textContent = state.settings.theme === "dark" ? "🌙" : "☀️";
    const streakChip = $("#streakChip");
    if (streakChip) streakChip.title = `${state.streak.count || 0} يوم متتالي`;
    const xpChip = $("#xpChip");
    if (xpChip) xpChip.title = `${state.xp || 0} نقطة خبرة`;
  }

  function applyTheme() {
    document.documentElement.dataset.theme = state.settings.theme === "light" ? "light" : "dark";
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute("content", state.settings.theme === "light" ? "#eef2fb" : "#070d1a");
    updateTop();
  }

  /* ---------- تثبيت التطبيق (PWA) ---------- */
  let deferredInstall = null;
  let appInstalled = false;

  function isStandalone() {
    try {
      if (window.matchMedia && window.matchMedia("(display-mode: standalone)").matches) return true;
      if (navigator.standalone === true) return true;
    } catch (_) { /* تجاهل */ }
    return false;
  }

  function isIosDevice() {
    const ua = navigator.userAgent || "";
    if (/iPad|iPhone|iPod/i.test(ua)) return true;
    return navigator.platform === "MacIntel" && (navigator.maxTouchPoints || 0) > 1;
  }

  function isAndroidDevice() {
    return /Android/i.test(navigator.userAgent || "");
  }

  function installAvailable() {
    /* الزرار بيظهر على طول طول ما التطبيق مش متثبت.
       beforeinstallprompt مش كل المتصفحات بتبعته (وأحياناً مش بيوصل
       خالص)، فمينفعش نعلّق ظهور الزرار عليه. */
    return !appInstalled && !isStandalone();
  }

  function updateInstallUI() {
    const showInstall = installAvailable();
    const showInstalled = appInstalled || isStandalone();
    $$("[data-install]").forEach((el) => { el.hidden = !showInstall; });
    $$("[data-installed]").forEach((el) => { el.hidden = !showInstalled; });
  }

  async function promptInstall() {
    if (appInstalled || isStandalone()) {
      toast("التطبيق متثبت بالفعل على جهازك ✅", "info", 2400);
      return;
    }
    if (deferredInstall) {
      try {
        deferredInstall.prompt();
        const choice = await deferredInstall.userChoice;
        if (choice && choice.outcome === "accepted") {
          deferredInstall = null;
          updateInstallUI();
        } else {
          toast("تقدر تثبّت كرواسو من قائمة المتصفح (⋮) ← «تثبيت التطبيق».", "info", 4200);
        }
      } catch (_) {
        toast("تقدر تثبّت كرواسو من قائمة المتصفح (⋮) ← «تثبيت التطبيق».", "info", 4200);
      }
      return;
    }
    if (isIosDevice()) {
      openModal(`<h3>ثبّت كرواسو على الآيفون/الآيباد</h3>
        <p>افتح التطبيق في <b>Safari</b>، دوس على زرار المشاركة (Share) في شريط المتصفح، وبعدها اختار <b>«إضافة إلى الشاشة الرئيسية»</b>.</p>
        <p class="muted">ملحوظة: لازم تكون فاتحه من Safari — التثبيت مش بيشتغل من متصفحات تانية على iOS.</p>
        <div class="modal-actions"><button class="btn primary" data-action="close-modal">تمام</button></div>`);
      return;
    }
    if (isAndroidDevice()) {
      openModal(`<h3>ثبّت كرواسو على الأندرويد</h3>
        <p>افتح التطبيق في <b>Chrome</b> أو <b>Edge</b>، وبعدها:</p>
        <p>١. دوس على قائمة المتصفح <b>⋮</b> فوق.<br />
           ٢. اختار <b>«تثبيت التطبيق»</b> أو <b>«إضافة إلى الشاشة الرئيسية»</b>.</p>
        <p class="muted">لو الخيار مش موجود: اتأكد إنك على Chrome/Edge وافتح الصفحة على طول من غير ما تكون في وضع التصفح المتخفي.</p>
        <div class="modal-actions"><button class="btn primary" data-action="close-modal">تمام</button></div>`);
      return;
    }
    openModal(`<h3>ثبّت كرواسو على جهازك</h3>
      <p>على الكمبيوتر: دوس على أيقونة التثبيت (⊕ أو شاشة صغيرة) في شريط عنوان المتصفح، أو من القائمة <b>⋮</b> اختار <b>«تثبيت التطبيق»</b>.</p>
      <p>على الموبايل: افتح التطبيق من <b>Chrome</b> واختار <b>«إضافة إلى الشاشة الرئيسية»</b> من القائمة.</p>
      <div class="modal-actions"><button class="btn primary" data-action="close-modal">تمام</button></div>`);
  }

  /* ---------- تحديث التطبيق من غير ما نمسح التقدم أو موديل الصوت ---------- */
  let updating = false;

  async function forceUpdate(btn) {
    if (updating) return;
    updating = true;
    if (btn) { btn.disabled = true; btn.textContent = "بنحدّث…"; }
    toast("🔄 بنجيب آخر نسخة… تقدمك وموديل الصوت محفوظين.", "info", 4200);

    try {
      if ("serviceWorker" in navigator) {
        const regs = await navigator.serviceWorker.getRegistrations();
        await Promise.all(regs.map((reg) => reg.unregister()));
      }
    } catch (_) { /* تجاهل */ }

    try {
      if (window.caches) {
        const keys = await caches.keys();
        // كاش ملفات التطبيق بس — phonon-tts-v1 ممنوع يتمسح.
        await Promise.all(keys.filter((k) => k.startsWith("croassou-")).map((k) => caches.delete(k)));
      }
    } catch (_) { /* تجاهل */ }

    const url = new URL(window.location.href);
    url.searchParams.set("v", String(Date.now()));
    window.location.replace(url.toString());
  }

  function initInstall() {
    if (isStandalone()) appInstalled = true;
    window.addEventListener("beforeinstallprompt", (event) => {
      event.preventDefault();
      deferredInstall = event;
      updateInstallUI();
    });
    window.addEventListener("appinstalled", () => {
      appInstalled = true;
      deferredInstall = null;
      updateInstallUI();
      toast("✅ تم تثبيت كرواسو! افتحه من الشاشة الرئيسية.", "success", 3800);
    });
    updateInstallUI();
  }

  let currentScreen = "home";
  function showScreen(name, opts) {
    const screen = ["home", "learn", "dictionary", "achievements", "settings", "alphabet"].includes(name) ? name : "home";
    currentScreen = screen;
    $$(".screen").forEach((el) => el.classList.toggle("active", el.id === "screen-" + screen));
    $$("[data-nav]").forEach((el) => el.classList.toggle("active", el.dataset.nav === screen));
    renderScreen(screen, opts || {});
    window.scrollTo(0, 0);
    if (opts && opts.unit) {
      window.setTimeout(() => {
        const el = document.getElementById("unit-" + opts.unit);
        if (el) {
          el.scrollIntoView({ behavior: "smooth", block: "start" });
          el.classList.add("highlight");
          window.setTimeout(() => el.classList.remove("highlight"), 1900);
        }
      }, 90);
    }
  }

  function renderScreen(name, opts) {
    updateTop();
    if (name === "home") renderHome();
    else if (name === "learn") renderLearn();
    else if (name === "dictionary") renderDictionary();
    else if (name === "achievements") renderAchievements();
    else if (name === "settings") renderSettings();
    else if (name === "alphabet") renderAlphabet();
    updateInstallUI();
  }

  /* ---------- توست ومودال ---------- */
  function toast(message, type, ms) {
    const wrap = $("#toastWrap");
    if (!wrap) return;
    const el = document.createElement("div");
    el.className = "toast " + (type || "info");
    el.innerHTML = message;
    wrap.appendChild(el);
    const life = ms || 3000;
    window.setTimeout(() => {
      el.classList.add("out");
      window.setTimeout(() => el.remove(), 320);
    }, life);
  }

  function openModal(html) {
    const layer = $("#modalLayer");
    const body = $("#modalBody");
    if (!layer || !body) return;
    body.innerHTML = html;
    layer.hidden = false;
    document.body.classList.add("no-scroll");
  }
  function closeModal() {
    const layer = $("#modalLayer");
    if (layer) layer.hidden = true;
    if (!session.active) document.body.classList.remove("no-scroll");
  }

  /* ---------- كونفيتي ---------- */
  const Confetti = (() => {
    const canvas = $("#confetti");
    if (!canvas) return { burst() {} };
    const ctx = canvas.getContext("2d");
    let particles = [];
    let raf = null;
    const colors = ["#5b8cff", "#ff5d73", "#ffc857", "#43d9a3", "#a78bfa", "#ffffff"];

    function resize() {
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      canvas.width = window.innerWidth * dpr;
      canvas.height = window.innerHeight * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
    resize();
    window.addEventListener("resize", resize);

    function loop() {
      ctx.clearRect(0, 0, window.innerWidth, window.innerHeight);
      particles.forEach((p) => {
        p.vy += p.g;
        p.x += p.vx;
        p.y += p.vy;
        p.rot += p.vr;
        p.life -= p.decay;
        p.vx *= 0.995;
        ctx.save();
        ctx.globalAlpha = Math.max(0, p.life);
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        ctx.fillStyle = p.color;
        if (p.shape === "circle") {
          ctx.beginPath();
          ctx.arc(0, 0, p.size / 2, 0, Math.PI * 2);
          ctx.fill();
        } else {
          ctx.fillRect(-p.size / 2, -p.size / 2, p.size, p.size * 0.62);
        }
        ctx.restore();
      });
      particles = particles.filter((p) => p.life > 0 && p.y < window.innerHeight + 60);
      if (particles.length) raf = requestAnimationFrame(loop);
      else { ctx.clearRect(0, 0, window.innerWidth, window.innerHeight); raf = null; }
    }

    function burst(count) {
      const total = count || 150;
      for (let i = 0; i < total; i++) {
        particles.push({
          x: window.innerWidth / 2 + (Math.random() - 0.5) * window.innerWidth * 0.55,
          y: window.innerHeight * 0.3 + (Math.random() - 0.5) * 90,
          vx: (Math.random() - 0.5) * 15,
          vy: -Math.random() * 15 - 4,
          g: 0.32 + Math.random() * 0.22,
          size: 5 + Math.random() * 8,
          color: colors[Math.floor(Math.random() * colors.length)],
          rot: Math.random() * Math.PI,
          vr: (Math.random() - 0.5) * 0.32,
          life: 1,
          decay: 0.007 + Math.random() * 0.009,
          shape: Math.random() < 0.42 ? "circle" : "rect"
        });
      }
      if (!raf) loop();
    }
    return { burst };
  })();

  /* ---------- تشغيل الصوت ---------- */
  let speechUiToken = 0;
  const SPEECH_PENDING_LABEL = '<span class="sp-dot"></span> بيجهّز النطق…';
  function hideSpeechPending() {
    const el = document.getElementById("speechPending");
    if (el) { el.hidden = true; el.innerHTML = SPEECH_PENDING_LABEL; }
  }

  function speakText(text, lang, rate) {
    if (!text) return;
    const useRate = rate == null ? state.settings.rate : rate;
    if (lang === "ar") {
      if (!Voice.hasArabic()) {
        toast("مفيش صوت عربي متاح على جهازك، لكن تقدر تسمع النطق الفرنسي.", "info", 3500);
      }
      Voice.speakAr(text, { rate: Math.max(0.75, useRate) });
    } else {
      // افتح/رجّع سياق الصوت فوراً قبل النطق عشان مايتأخرش أو يتقطع.
      const engine = window.PhononEngine;
      if (engine && typeof engine.prime === "function") {
        try { engine.prime(); } catch (_) { /* تجاهل */ }
      }

      /* مؤشّر «بيجهّز النطق»: توليد كلمة جديدة على جهاز بطيء بياخد وقت،
         فبنبيّن للمستخدم إن فيه شغل بيحصل بدل ما يفتكر التطبيق اتعلّق.
         لو الكلمة متخزّنة في الكاش مش بنبيّن حاجة لأنها بتشتغل فوراً. */
      const token = ++speechUiToken;
      const willPhonon = !!(engine && engine.canSpeak() &&
        (typeof engine.isEnabled !== "function" || engine.isEnabled() || !Voice.systemHasFrench()));
      const instant = willPhonon && typeof engine.isCached === "function" && engine.isCached(text);
      let pendingTimer = 0;
      let pendingTick = 0;
      const settle = () => {
        if (token !== speechUiToken) return;
        if (pendingTimer) { window.clearTimeout(pendingTimer); pendingTimer = 0; }
        if (pendingTick) { window.clearInterval(pendingTick); pendingTick = 0; }
        hideSpeechPending();
      };
      hideSpeechPending();
      if (willPhonon && !instant) {
        pendingTimer = window.setTimeout(() => {
          if (token !== speechUiToken) return;
          const chip = document.getElementById("speechPending");
          if (!chip) return;
          /* عدّاد بسيط: التوليد على جهاز بطيء بياخد ثواني، والعدّاد
             بيطمن المستخدم إن فيه شغل بيحصل مش التطبيق اتعلّق. */
          const t0 = Date.now();
          const paint = () => {
            if (token !== speechUiToken) return;
            const sec = Math.round((Date.now() - t0) / 1000);
            chip.innerHTML = '<span class="sp-dot"></span> ' +
              (sec >= 2 ? `بيجهّز النطق… ${sec} ث` : "بيجهّز النطق…");
          };
          chip.hidden = false;
          paint();
          pendingTick = window.setInterval(paint, 1000);
        }, 600);
      }

      const started = Voice.speakFr(text, {
        rate: useRate,
        onstart: settle,
        onend: settle,
        onerror: settle
      });
      // مفيش محرّك قدر ينطق (لا Phonon ولا صوت فرنسي) — اقفل المؤشّر فوراً.
      if (started === false) settle();
    }
  }

  /* ---------- الصفحة الرئيسية ---------- */
  function wordOfDay() {
    if (!ALL_ITEMS.length) return null;
    return ALL_ITEMS[dayOfYear() % ALL_ITEMS.length];
  }

  function weekStripHtml() {
    const labels = ["ح", "ن", "ث", "ر", "خ", "ج", "س"];
    const today = todayKey();
    let out = "";
    for (let i = 6; i >= 0; i--) {
      const key = addDaysKey(today, -i);
      const dt = new Date(key + "T12:00:00");
      const on = state.activeDays.includes(key);
      out += `<div class="week-dot ${on ? "on" : ""} ${key === today ? "today" : ""}"><i></i><span>${labels[dt.getDay()]}</span></div>`;
    }
    return out;
  }

  function starsHtml(n) {
    let out = "";
    for (let i = 0; i < 3; i++) out += `<span class="${i < n ? "" : "off"}">★</span>`;
    return out;
  }

  function unitCardHtml(unit) {
    const st = unitStats(unit);
    return `<button class="unit-card glass" style="--unit-color:${unit.color}" data-action="open-unit" data-unit="${unit.id}">
      <div>
        <div class="unit-icon">${unit.icon}</div>
        <h3>${esc(unit.title)}</h3>
        <div class="unit-fr">${esc(unit.fr)}</div>
      </div>
      <div>
        <div class="unit-meta"><span>${st.done}/${st.total} دروس</span><span>${Math.round(st.pct * 100)}%</span></div>
        <div class="mini-bar"><div class="mini-bar-fill" style="width:${st.pct * 100}%"></div></div>
      </div>
    </button>`;
  }

  function renderHome() {
    ensureDaily();
    const lvl = levelInfo();
    const next = getContinueLesson();
    const word = wordOfDay();
    const done = lessonsDone();
    const dailyPct = clamp(state.daily.xp / DAILY_GOAL, 0, 1);
    const circ = 2 * Math.PI * 52;
    const remaining = Math.max(0, DAILY_GOAL - state.daily.xp);
    const totalLessons = ALL_LESSONS.length;
    const overall = totalLessons ? done / totalLessons : 0;

    const hero = `<section class="hero">
      <div class="hero-copy">
        <span class="eyebrow">🥐 أهلاً بيك في كرواسو</span>
        <h1>اتعلم <span class="fr grad">le français</span><br />من الصفر… <span class="grad">بالصوت واللعب</span></h1>
        <p class="lead">دروس قصيرة، نطق فرنسي أصلي، وألعاب تخليك تحب اللغة. ابدأ من أول كلمة وهتلاقي نفسك بتتكلم.</p>
        <div class="hero-actions">
          <button class="btn primary" data-action="start-lesson" data-lesson="${next.id}">${done ? "كمّل التعلم" : "ابدأ التعلم"} ▶</button>
          <button class="btn ghost" data-action="quick">⚡ تحدي سريع</button>
          <button class="btn ghost" data-action="alphabet">🔤 الأبجدية</button>
        </div>
        <p class="muted" style="font-size:12px;margin-top:14px">التالي: <b style="color:var(--text)">${esc(next.title)}</b> · ${done}/${totalLessons} درس مكتمل</p>
      </div>
      <div class="hero-mascot">
        <div class="speech-bubble">Bonjour ! 👋</div>
        <div class="mascot"><img src="assets/mascot.svg" alt="كرواسو" /></div>
        <div class="mascot-shadow"></div>
      </div>
    </section>`;

    const phonon = window.PhononEngine;
    let voiceHelp = "";
    if (state.settings.ttsEngine !== "system") {
      if (!phonon || !phonon.ready) {
        if (phonon && phonon.isSupported()) {
          voiceHelp = `<div class="voice-banner phonon-banner">
            <span class="vb-ico">🎙️</span>
            <div class="vb-body">
              <strong>نطق فرنسي حقيقي جوّه متصفحك</strong>
              <small>فعّل محرّك Phonon: تحميل مرة واحدة (~75 ميجا) وبعدها بيشتغل أوفلاين. صوت طبيعي حتى لو جهازك مفيهوش صوت فرنسي.</small>
            </div>
            <button class="btn primary tiny" data-action="open-setup">فعّل الصوت</button>
          </div>`;
        } else if (!Voice.systemHasFrench()) {
          voiceHelp = `<div class="voice-banner">
            <span class="vb-ico">🔈</span>
            <div class="vb-body">
              <strong>مفيش صوت فرنسي — هنقرأ بأقرب صوت متاح</strong>
              <small>المتصفح ده مش بيدعم Phonon، فالتطبيق هيقرأ الفرنساوي بأقرب صوت على جهازك (إنجليزي غالبًا). النطق مش مظبوط ١٠٠٪، لكن مسموع. للأفضل: ثبّت حزمة اللغة الفرنسية من إعدادات النظام.</small>
            </div>
            <button class="btn ghost tiny" data-nav="settings">إعدادات الصوت</button>
          </div>`;
        }
      }
    } else if (!Voice.systemHasFrench()) {
      voiceHelp = `<div class="voice-banner">
        <span class="vb-ico">🔈</span>
        <div class="vb-body">
          <strong>صوت النظام مفعّل لكن مفيش صوت فرنسي</strong>
          <small>هنقرأ الفرنساوي بأقرب صوت متاح على الجهاز (إنجليزي غالبًا) بدل السكوت. للأفضل: ثبّت حزمة اللغة الفرنسية، أو ارجع لمحرّك Phonon.</small>
        </div>
        <button class="btn ghost tiny" data-action="open-setup">فعّل Phonon</button>
      </div>`;
    }

    const installBanner = `<div class="voice-banner install-banner" data-install hidden>
      <span class="vb-ico">📲</span>
      <div class="vb-body">
        <strong>ثبّت كرواسو على جهازك</strong>
        <small>أيقونة على الشاشة الرئيسية، ويفتح على طول من غير المتصفح — أسرع وبيشتغل أوفلاين.</small>
      </div>
      <button class="btn primary tiny" data-action="install">تثبيت</button>
    </div>`;

    const dash = `<div class="dash-grid">
      <div class="dash-card daily-card glass">
        <div class="dc-label">🎯 هدف اليوم</div>
        <div class="ring-wrap">
          <svg class="ring" viewBox="0 0 120 120" aria-hidden="true">
            <defs>
              <linearGradient id="ringGrad" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stop-color="#5b8cff" />
                <stop offset="55%" stop-color="#a78bfa" />
                <stop offset="100%" stop-color="#ff8fb1" />
              </linearGradient>
            </defs>
            <circle class="ring-bg" cx="60" cy="60" r="52"></circle>
            <circle class="ring-fill" cx="60" cy="60" r="52" style="stroke-dasharray:${circ.toFixed(2)};stroke-dashoffset:${(circ * (1 - dailyPct)).toFixed(2)}"></circle>
          </svg>
          <div class="ring-center"><strong>${state.daily.xp}</strong><span>من ${DAILY_GOAL} XP</span></div>
        </div>
        <div class="dc-sub">${dailyPct >= 1 ? "تم الهدف! 🎉" : "باقي " + remaining + " XP"}</div>
      </div>
      <div class="dash-card streak-card glass">
        <div class="dc-label">🔥 السلسلة اليومية</div>
        <div style="display:flex;align-items:center;justify-content:space-between;gap:8px">
          <div class="dc-value">${state.streak.count || 0} <small style="font-size:12px;color:var(--muted);font-weight:700">يوم</small></div>
          <div class="flame">🔥</div>
        </div>
        <div class="week-dots">${weekStripHtml()}</div>
      </div>
      <div class="dash-card level-card glass">
        <div class="dc-label">🏅 المستوى</div>
        <div class="level-badge">${esc(lvl.current.title)} · ${esc(lvl.current.fr)}</div>
        <div>
          <div style="display:flex;justify-content:space-between;font-size:10.5px;color:var(--muted);font-weight:700">
            <span>${state.xp} XP</span><span>${lvl.next ? lvl.next.xp + " XP" : "أعلى مستوى"}</span>
          </div>
          <div class="xp-bar"><div class="xp-bar-fill" style="width:${Math.round(lvl.pct * 100)}%"></div></div>
        </div>
        <div class="dc-sub">${Math.round(overall * 100)}% من المنهج</div>
      </div>
      <button class="dash-card word-card glass" data-action="speak" data-text="${attr(word.fr)}" data-lang="fr" style="text-align:start" aria-label="اسمع كلمة اليوم">
        <span class="word-play">🔊</span>
        <div class="dc-label">✨ كلمة اليوم</div>
        <div class="word-fr fr" dir="ltr">${esc(word.fr)}</div>
        <div style="font-size:11.5px;color:var(--gold);font-weight:700;margin-top:-2px">${esc(word.pr)}</div>
        <div class="word-ar">${esc(word.ar)}</div>
      </button>
    </div>`;

    const units = `<div class="section-head">
      <h2>وحداتك</h2>
      <button class="link-btn" data-nav="learn">عرض كل الدروس ←</button>
    </div>
    <div class="unit-strip">${COURSE.map(unitCardHtml).join("")}</div>`;

    const games = `<div class="section-head">
      <h2>ألعاب سريعة</h2>
      <span class="muted" style="font-size:12px">اختار لعبة وابدأ فوراً</span>
    </div>
    <div class="games-grid">
      <button class="game-card glass" data-action="quick">
        <span class="game-icon">⚡</span>
        <span><strong>تحدي سريع</strong><small>10 أسئلة عشوائية من كل المنهج</small></span>
      </button>
      <button class="game-card glass" data-action="match">
        <span class="game-icon">🧩</span>
        <span><strong>لعبة التوصيل</strong><small>وصّل الكلمة الفرنسية بمعناها</small></span>
      </button>
      <button class="game-card glass" data-action="listen">
        <span class="game-icon">🎧</span>
        <span><strong>تدريب السمع</strong><small>اسمع واختار الكلمة الصح</small></span>
      </button>
    </div>`;

    $("#screen-home").innerHTML = hero + installBanner + voiceHelp + dash + units + games;
    updateInstallUI();

    // جهّز كلمة اليوم في الخلفية عشان أول لمسة تسمعها تبقى فورية.
    if (word && window.PhononEngine && typeof window.PhononEngine.prewarm === "function") {
      window.setTimeout(() => {
        if (currentScreen === "home") {
          try { window.PhononEngine.prewarm(word.fr); } catch (_) { /* تجاهل */ }
        }
      }, 2200);
    }
  }

  /* ---------- صفحة الدروس ---------- */
  function lessonRowHtml(lesson) {
    const rec = state.lessons[lesson.id];
    const completed = !!rec;
    return `<div class="lesson-row" data-action="start-lesson" data-lesson="${lesson.id}">
      <div class="lesson-index">${completed ? "✓" : lesson.icon}</div>
      <div class="lesson-info">
        <div class="lesson-title">${esc(lesson.title)}${completed ? '<span class="done-badge">مكتمل</span>' : ""}</div>
        <div class="lesson-sub">${esc(lesson.fr)} · ${lesson.items.length} كلمات</div>
      </div>
      <div class="lesson-stars">${starsHtml(rec ? rec.stars : 0)}</div>
      <span class="lesson-start">${completed ? "راجع" : "ابدأ"}</span>
    </div>`;
  }

  function renderLearn() {
    const done = lessonsDone();
    const total = ALL_LESSONS.length;
    const pct = total ? done / total : 0;
    const heard = (state.stats.alphabet || []).length;

    const head = `<div class="page-head">
      <div>
        <span class="eyebrow">📚 منهج كامل من الصفر</span>
        <h1>الدروس</h1>
        <p>9 وحدات و${total} درس قصير. كل درس فيه بطاقات نطق وكويز ممتع. تقدر تبدأ من أي درس، لكن الترتيب أسهل.</p>
      </div>
      <div class="overall-progress">
        <div class="op-top"><span>تقدمك الكامل</span><strong>${Math.round(pct * 100)}%</strong></div>
        <div class="progress-track"><div class="progress-fill" style="width:${pct * 100}%"></div></div>
        <div class="op-top" style="margin-top:9px;margin-bottom:0"><span>${done} من ${total} درس</span><span>${state.xp} XP</span></div>
      </div>
    </div>

    <div class="alphabet-banner glass" data-action="alphabet" role="button" tabindex="0">
      <div class="ab-icon">Aa</div>
      <div>
        <strong>الأبجدية الفرنسية</strong>
        <small>26 حرف بالنطق وأمثلة — سمعت ${heard}/26</small>
      </div>
      <span class="ab-arrow">←</span>
    </div>`;

    const units = COURSE.map((unit) => {
      const st = unitStats(unit);
      return `<section class="unit-block glass" id="unit-${unit.id}" style="--unit-color:${unit.color}">
        <div class="unit-block-head">
          <div class="unit-icon">${unit.icon}</div>
          <div>
            <h2>${esc(unit.title)}</h2>
            <div class="ub-fr">${esc(unit.fr)}</div>
          </div>
          <div class="ub-progress">
            <span>${st.done}/${st.total} دروس</span>
            <div class="mini-bar"><div class="mini-bar-fill" style="width:${st.pct * 100}%"></div></div>
          </div>
        </div>
        <div class="lesson-list">${unit.lessons.map(lessonRowHtml).join("")}</div>
      </section>`;
    }).join("");

    $("#screen-learn").innerHTML = head + `<div class="unit-list">${units}</div>`;
  }

  /* ---------- المعجم ---------- */
  let dictQuery = "";
  let dictUnit = "all";
  let dictFav = false;

  function dictMatches() {
    const q = normalizeLoose(dictQuery);
    return ALL_ITEMS.filter((item) => {
      if (dictFav && !state.favorites.includes(item.fr)) return false;
      if (dictUnit !== "all" && item.unitId !== dictUnit) return false;
      if (!q) return true;
      const hay = normalizeLoose(`${item.fr} ${item.ar} ${item.pr} ${item.ex} ${item.exAr}`);
      return hay.includes(q);
    });
  }

  function wordCardHtml(item) {
    const fav = state.favorites.includes(item.fr);
    return `<article class="word-card-dict">
      <div class="word-top">
        <div class="word-main">
          <div class="word-fr-big">${esc(item.fr)}</div>
          <div class="word-pr">${esc(item.pr)}</div>
          <div class="word-ar-dict">${esc(item.ar)}</div>
        </div>
        <div class="word-actions">
          <button class="mini-action" data-action="speak" data-text="${attr(item.fr)}" data-lang="fr" title="اسمع النطق" aria-label="اسمع النطق">🔊</button>
          <button class="mini-action ${fav ? "fav-on" : ""}" data-action="fav" data-fr="${attr(item.fr)}" title="أضف للمفضلة" aria-label="أضف للمفضلة">${fav ? "★" : "☆"}</button>
        </div>
      </div>
      <div class="word-ex-dict">
        <div style="display:flex;gap:8px;align-items:flex-start">
          <div style="flex:1">
            <div class="fr" dir="ltr">${esc(item.ex)}</div>
            <div style="margin-top:2px">${esc(item.exAr)}</div>
          </div>
          <button class="mini-action" data-action="speak" data-text="${attr(item.ex)}" data-lang="fr" title="اسمع المثال" aria-label="اسمع المثال">▶</button>
        </div>
      </div>
    </article>`;
  }

  function renderDictResults() {
    const list = dictMatches();
    const countEl = $("#dictCount");
    const resEl = $("#dictResults");
    if (countEl) countEl.textContent = `${list.length} كلمة${dictFav ? " في المفضلة" : ""}`;
    if (!resEl) return;
    if (!list.length) {
      resEl.innerHTML = `<div class="empty-state" style="grid-column:1/-1">
        <span class="es-ico">🔍</span>
        <strong>مفيش نتائج</strong>
        <span>جرّب تكتب كلمة تانية أو غيّر الفلتر.</span>
      </div>`;
      return;
    }
    resEl.innerHTML = list.map(wordCardHtml).join("");
  }

  function renderDictionary() {
    const chips = [`<button class="chip-btn ${dictUnit === "all" ? "active" : ""}" data-action="dict-unit" data-unit="all">الكل</button>`]
      .concat(COURSE.map((u) => `<button class="chip-btn ${dictUnit === u.id ? "active" : ""}" data-action="dict-unit" data-unit="${u.id}">${u.icon} ${esc(u.title)}</button>`))
      .concat([`<button class="chip-btn ${dictFav ? "active" : ""}" data-action="dict-fav"><span class="fav-ico">★</span> المفضلة</button>`])
      .join("");

    $("#screen-dictionary").innerHTML = `<div class="page-head">
      <div>
        <span class="eyebrow">🔎 كل الكلمات في مكان واحد</span>
        <h1>المعجم</h1>
        <p>ابحث بالعربي أو الفرنسي أو حتى النطق، واضغط 🔊 تسمع الكلمة والمثال. علّم الكلمات المهمة بنجمة.</p>
      </div>
    </div>
    <div class="search-wrap">
      <span class="search-ico">🔎</span>
      <input class="search-input" id="dictSearch" type="search" placeholder="اكتب كلمة… مثال: bonjour أو مرحباً" value="${attr(dictQuery)}" autocomplete="off" />
      <button class="search-clear" id="dictClear" data-action="dict-clear" style="display:${dictQuery ? "grid" : "none"}" aria-label="مسح البحث">✕</button>
    </div>
    <div class="filter-chips">${chips}</div>
    <div class="word-count" id="dictCount"></div>
    <div class="word-grid" id="dictResults"></div>`;
    renderDictResults();
  }

  /* ---------- الإنجازات ---------- */
  function renderAchievements() {
    const unlocked = Object.keys(state.achievements).length;
    const stats = `<div class="stats-grid">
      <div class="stat-card glass"><div class="sc-ico">⚡</div><div class="sc-val">${state.xp}</div><div class="sc-lbl">إجمالي XP</div></div>
      <div class="stat-card glass"><div class="sc-ico">🧠</div><div class="sc-val">${state.learnedWords.length}</div><div class="sc-lbl">كلمة تعلمتها</div></div>
      <div class="stat-card glass"><div class="sc-ico">📚</div><div class="sc-val">${lessonsDone()}/${ALL_LESSONS.length}</div><div class="sc-lbl">درس مكتمل</div></div>
      <div class="stat-card glass"><div class="sc-ico">🎯</div><div class="sc-val">${accuracyPct()}%</div><div class="sc-lbl">دقة الإجابات</div></div>
    </div>`;

    const cards = ACHIEVEMENTS.map((a) => {
      const done = !!state.achievements[a.id];
      const current = clamp(a.progress(), 0, a.target);
      const pct = a.target ? (current / a.target) * 100 : 0;
      return `<div class="ach-card glass ${done ? "unlocked" : "locked"}">
        <div class="ach-icon">${done ? a.icon : "🔒"}</div>
        <div class="ach-body">
          <div class="ach-title">${esc(a.title)} ${done ? '<span class="lock">✓</span>' : ""}</div>
          <div class="ach-desc">${esc(a.desc)}</div>
          <div class="ach-progress"><span style="width:${pct}%"></span></div>
          <div class="ach-progress-text">${done ? "مفتوح" : current + " / " + a.target}</div>
        </div>
      </div>`;
    }).join("");

    $("#screen-achievements").innerHTML = `<div class="page-head">
      <div>
        <span class="eyebrow">🏆 اجمع الشارات</span>
        <h1>الإنجازات</h1>
        <p>${unlocked} من ${ACHIEVEMENTS.length} إنجاز مفتوح. كل إنجاز بيحكي حكاية خطوة في رحلتك مع الفرنسية.</p>
      </div>
      <div class="overall-progress">
        <div class="op-top"><span>نسبة الإنجاز</span><strong>${Math.round((unlocked / ACHIEVEMENTS.length) * 100)}%</strong></div>
        <div class="progress-track"><div class="progress-fill" style="width:${(unlocked / ACHIEVEMENTS.length) * 100}%"></div></div>
      </div>
    </div>
    ${stats}
    <div class="achievements-grid">${cards}</div>`;
  }

  /* ---------- الإعدادات ---------- */
  function renderSettings() {
    const frVoices = Voice.getFrVoices();
    const rate = state.settings.rate;
    const phonon = window.PhononEngine;
    const pStatus = phonon ? phonon.getStatus() : { state: "unsupported" };
    const phononReady = !!(phonon && phonon.ready);
    const phononSupported = !!(phonon && phonon.isSupported());
    const useSystem = state.settings.ttsEngine === "system";
    const audioPath = state.settings.audioPath || "auto";
    const sizeMb = phonon ? phonon.formatMB(phonon.totalBytes) : "75";

    // تشخيص آخر نطق من Phonon: قد إيه اتولّد وقد إيه اتشغّل فعلاً.
    let diagText = "—";
    try {
      const d = phonon && typeof phonon.getDiagnostics === "function" ? phonon.getDiagnostics() : null;
      if (d && d.samples) {
        const played = (d.playedSec || 0).toFixed(1);
        const pathLabel = d.path === "media" ? "الوسائط" : d.path === "webaudio" ? "WebAudio" : "—";
        const flag = d.result === "ok" ? "✅" : d.result === "stalled" ? "⚠️ اتقطع" : d.result === "error" ? "❌ خطأ" : "…";
        const gen = d.cached ? "من الكاش" : `توليد ${((d.genMs || 0) / 1000).toFixed(1)}ث`;
        const thr = d.device === "webgpu" ? "WebGPU" : d.threads > 1 ? `${d.threads} خيوط` : "خيط واحد";
        diagText = `${flag} ${pathLabel} · ${gen} · نطق ${played}ث · ${thr}`;
      } else {
        const le = typeof Voice.lastEngine === "function" ? Voice.lastEngine() : "";
        if (le === "system") diagText = "🔈 صوت بديل — مفيش فرنسي (فعّل Phonon لنطق مظبوط)";
        else if (le === "phonon") diagText = "🎙️ Phonon — لسه مااشتغلش";
      }
    } catch (_) { /* تجاهل */ }

    const voiceOptions = frVoices.map((v) => `<option value="${attr(v.voiceURI)}" ${state.settings.voice === v.voiceURI ? "selected" : ""}>${esc(v.name)} (${esc(v.lang)})</option>`).join("");
    const systemVoiceControl = frVoices.length
      ? `<select class="select" id="voiceSelect"><option value="">تلقائي — أفضل صوت متاح</option>${voiceOptions}</select>`
      : `<span class="muted" style="font-size:11px;max-width:190px;text-align:end;line-height:1.6">مفيش صوت فرنسي مثبّت — هنقرأ بأقرب صوت متاح (إنجليزي غالبًا). تقدر تثبّت صوت فرنسي من إعدادات النظام.</span>`;

    const phononVoices = phonon ? phonon.voices : [];
    const phononVoiceControl = phononReady
      ? `<select class="select" id="phononVoiceSelect">${phononVoices.map((v) => `<option value="${attr(v.name)}" ${state.settings.phononVoice === v.name ? "selected" : ""}>${esc(v.name)} · ${esc(v.gender)}</option>`).join("")}</select>`
      : "";

    let engineState = "غير محمّل";
    let engineDetail = `تحميل مرة واحدة (~${sizeMb} ميجا) وبعدها يشتغل أوفلاين.`;
    let engineTone = "idle";
    if (!phononSupported) {
      engineState = "غير مدعوم";
      engineDetail = phonon ? phonon.unsupportedReason() : "المتصفح لا يدعم WebAssembly SIMD.";
      engineTone = "bad";
    } else if (phononReady) {
      engineState = "جاهز";
      const device = pStatus.device === "webgpu" ? "WebGPU" : "المعالج";
      engineDetail = `نطق فرنسي داخل المتصفح · ${device}${pStatus.threads > 1 ? ` · ${pStatus.threads} خيوط` : ""}`;
      engineTone = "good";
    } else if (pStatus.state === "loading" || pStatus.state === "checking" || pStatus.state === "starting") {
      engineState = `جارٍ التحميل ${Math.round((pStatus.percent || 0) * 100)}%`;
      engineDetail = `${phonon.formatMB(pStatus.loaded || 0)} من ${phonon.formatMB(pStatus.total || phonon.totalBytes)} ميجا · ${esc(pStatus.file || "")}`;
      engineTone = "busy";
    } else if (pStatus.state === "error") {
      engineState = "تعذّر التحميل";
      engineDetail = esc(phonon.friendlyError(pStatus.error));
      engineTone = "bad";
    }

    const engineAction = phononReady
      ? `<button class="btn ghost tiny" data-action="phonon-remove" style="color:var(--red)">حذف الموديل</button>`
      : phononSupported
        ? `<button class="btn primary tiny" data-action="phonon-load">${pStatus.state === "error" ? "إعادة المحاولة" : "تحميل الموديل"}</button>`
        : `<button class="btn ghost tiny" data-action="open-setup">التفاصيل</button>`;

    $("#screen-settings").innerHTML = `<div class="page-head">
      <div>
        <span class="eyebrow">⚙️ خصّص تجربتك</span>
        <h1>الإعدادات</h1>
        <p>اختار الصوت والسرعة والمظهر اللي يريحك. كل حاجة محفوظة على جهازك.</p>
      </div>
    </div>
    <div class="settings-grid">
      <div class="setting-card glass">
        <h3>🎙️ محرّك النطق الفرنسي</h3>
        <p>Phonon ينطق فرنسي طبيعي داخل متصفحك — بدون سيرفر وبدون إرسال أي نص.</p>
        <div class="engine-pill ${engineTone}">
          <span class="dot"></span>
          <div><b>${engineState}</b><small>${engineDetail}</small></div>
          ${engineAction}
        </div>
        <div class="setting-row">
          <div><div class="sr-label">محرّك الصوت</div><div class="sr-sub">${phononReady ? "Phonon متاح" : "صوت النظام احتياطي"}</div></div>
          <div class="engine-seg">
            <button class="${!useSystem ? "on" : ""}" data-action="tts-engine" data-engine="auto">🎙️ Phonon</button>
            <button class="${useSystem ? "on" : ""}" data-action="tts-engine" data-engine="system">🔈 النظام</button>
          </div>
        </div>
        <div class="setting-row">
          <div><div class="sr-label">طريقة تشغيل الصوت</div><div class="sr-sub">لو الصوت بيقطع، جرّب «الوسائط»</div></div>
          <div class="engine-seg">
            <button class="${audioPath === "auto" ? "on" : ""}" data-action="audio-path" data-path="auto">تلقائي</button>
            <button class="${audioPath === "webaudio" ? "on" : ""}" data-action="audio-path" data-path="webaudio">WebAudio</button>
            <button class="${audioPath === "media" ? "on" : ""}" data-action="audio-path" data-path="media">الوسائط</button>
          </div>
        </div>
        ${phononReady ? `<div class="setting-row">
          <div><div class="sr-label">صوت المعلمة/المعلم</div><div class="sr-sub">${phononVoices.length} صوت فرنسي</div></div>
          ${phononVoiceControl}
        </div>` : ""}
        <div class="setting-row">
          <div><div class="sr-label">ترخيص الموديل</div><div class="sr-sub">Phonon 40M Multilingual</div></div>
          <span class="sr-value" style="font-size:11px">CC BY-NC 4.0</span>
        </div>
      </div>

      <div class="setting-card glass">
        <h3>🔊 صوت النظام والسرعة</h3>
        <p>${phononReady ? "الصوت الاحتياطي لو Phonon متوقف." : "الصوت شغال من متصفحك مباشرة، مفيش ملفات تحميل."}</p>
        <div class="setting-row">
          <div><div class="sr-label">صوت النطق الفرنسي</div><div class="sr-sub">${frVoices.length ? frVoices.length + " صوت متاح" : "لا يوجد صوت فرنسي ظاهر"}</div></div>
          ${systemVoiceControl}
        </div>
        <div class="setting-row">
          <div><div class="sr-label">سرعة النطق</div><div class="sr-sub">أبطأ = أوضح للمبتدئين</div></div>
          <div style="display:flex;align-items:center;gap:10px">
            <input type="range" class="range" id="rateRange" min="0.55" max="1.25" step="0.05" value="${rate}" />
            <span class="sr-value" id="rateValue">${rate.toFixed(2)}×</span>
          </div>
        </div>
        <div class="setting-row">
          <div><div class="sr-label">نطق تلقائي</div><div class="sr-sub">ينطق الكلمة أول ما تظهر</div></div>
          <button class="switch ${state.settings.autoSpeak ? "on" : ""}" data-action="toggle-autospeak" aria-label="النطق التلقائي"></button>
        </div>
        <div class="setting-row">
          <div><div class="sr-label">المؤثرات الصوتية</div><div class="sr-sub">أصوات الصح والغلط والمكافآت</div></div>
          <button class="switch ${state.settings.sfx ? "on" : ""}" data-action="toggle-sfx" aria-label="المؤثرات الصوتية"></button>
        </div>
        <div class="setting-row">
          <div><div class="sr-label">جرّب الصوت</div><div class="sr-sub">اسمع جملة قصيرة</div></div>
          <div style="display:flex;gap:6px">
            <button class="btn ghost tiny" data-action="test-voice" data-lang="fr">🇫🇷 فرنسي</button>
            <button class="btn ghost tiny" data-action="test-voice" data-lang="ar">🇪🇬 عربي</button>
          </div>
        </div>
      </div>

      <div class="setting-card glass">
        <h3>🎨 المظهر</h3>
        <p>اختار الوضع اللي مريح لعينك.</p>
        <div class="setting-row">
          <div><div class="sr-label">وضع العرض</div><div class="sr-sub">داكن أو فاتح</div></div>
          <div class="theme-seg">
            <button class="${state.settings.theme !== "light" ? "on" : ""}" data-action="theme" data-theme-value="dark">🌙 داكن</button>
            <button class="${state.settings.theme === "light" ? "on" : ""}" data-action="theme" data-theme-value="light">☀️ فاتح</button>
          </div>
        </div>
        <div class="setting-row">
          <div><div class="sr-label">المؤثرات من الشريط</div><div class="sr-sub">زر 🔊 في أعلى الصفحة</div></div>
          <span class="muted" style="font-size:11px">${state.settings.sfx ? "مفعّلة" : "مكتومة"}</span>
        </div>
        <div class="setting-row">
          <div><div class="sr-label">اللغة</div><div class="sr-sub">الواجهة عربي والمنهج فرنسي</div></div>
          <span class="sr-value">🇪🇬 ← 🇫🇷</span>
        </div>
      </div>

      <div class="setting-card glass">
        <h3>📲 التطبيق على جهازك</h3>
        <p>ثبّت كرواسو على الشاشة الرئيسية: بيفتح أسرع، من غير شريط المتصفح، وبيشتغل أوفلاين.</p>
        <div class="setting-row" data-install hidden>
          <div><div class="sr-label">تثبيت التطبيق</div><div class="sr-sub">أيقونة على الشاشة الرئيسية</div></div>
          <button class="btn primary tiny" data-action="install">تثبيت دلوقتي</button>
        </div>
        <div class="about-box" data-installed hidden>✅ كرواسو متثبت على جهازك بالفعل.</div>
      </div>

      <div class="setting-card glass">
        <h3>🔄 تحديث التطبيق</h3>
        <p>لو نزلت نسخة جديدة ومش ظاهرة عندك، دوس تحديث. تقدمك وموديل الصوت محفوظين زي ما هما.</p>
        <div class="setting-row">
          <div><div class="sr-label">نسخة التطبيق</div><div class="sr-sub">اللي شغالة عندك دلوقتي</div></div>
          <span class="sr-value">v${APP_VERSION}</span>
        </div>
        <div class="setting-row">
          <div><div class="sr-label">حالة الصوت</div><div class="sr-sub">المحرّك ومسار التشغيل</div></div>
          <span class="sr-value" style="font-size:11px">${(phononReady && !useSystem) ? "Phonon" : "النظام"} · ${(phonon && phonon.playbackMode === "media") ? "الوسائط" : "WebAudio"}</span>
        </div>
        <div class="setting-row">
          <div><div class="sr-label">تشخيص آخر نطق</div><div class="sr-sub">آخر كلمة اتقالت</div></div>
          <span class="sr-value" style="font-size:10.5px;text-align:end">${esc(diagText)}</span>
        </div>
        <div class="setting-row">
          <div><div class="sr-label">تحميل آخر نسخة</div><div class="sr-sub">بدون مسح التقدم أو الصوت</div></div>
          <button class="btn primary tiny" data-action="force-update">تحديث</button>
        </div>
      </div>

      <div class="setting-card glass">
        <h3>📊 تقدمك</h3>
        <p>كل البيانات محفوظة محلياً في المتصفح.</p>
        <div class="setting-row"><div><div class="sr-label">النقاط</div><div class="sr-sub">إجمالي XP</div></div><span class="sr-value">${state.xp} XP</span></div>
        <div class="setting-row"><div><div class="sr-label">الكلمات</div><div class="sr-sub">كلمة وجملة تعلمتها</div></div><span class="sr-value">${state.learnedWords.length}</span></div>
        <div class="setting-row"><div><div class="sr-label">الدروس</div><div class="sr-sub">درس مكتمل</div></div><span class="sr-value">${lessonsDone()} / ${ALL_LESSONS.length}</span></div>
        <div class="setting-row"><div><div class="sr-label">السلسلة</div><div class="sr-sub">أيام متتالية</div></div><span class="sr-value">🔥 ${state.streak.count || 0}</span></div>
        <div class="setting-row">
          <div><div class="sr-label">إعادة التعيين</div><div class="sr-sub">مسح كل التقدم نهائياً</div></div>
          <button class="btn ghost tiny" data-action="reset-progress" style="color:var(--red)">مسح</button>
        </div>
      </div>

      <div class="setting-card glass">
        <h3>🥐 عن كرواسو</h3>
        <p>رفيقك في أول خطوة مع اللغة الفرنسية.</p>
        <div class="about-box">
          <b>النسخة ${APP_VERSION}</b> — 9 وحدات، ${ALL_LESSONS.length} درس، وأكثر من ${ALL_ITEMS.length} كلمة وجملة.<br />
          النطق الفرنسي عبر Phonon TTS داخل المتصفح (CC BY-NC 4.0)، مع صوت النظام كاحتياطي. التقدم محفوظ في المتصفح.<br />
          <b>نصيحة:</b> استخدم Chrome أو Edge لأفضل أداء، وثبّت صوت عربي لو عايز تسمع الشرح.<br />
          <b>اختصارات:</b> 1–4 للإجابة، Enter للتالي، Esc للخروج من الدرس.
        </div>
      </div>
    </div>`;
    updateInstallUI();
  }

  /* ---------- التهيئة (أول تشغيل) ---------- */
  let setupForced = ""; // "" | "intro" | "error"
  let lastSetupState = "";
  let healingAudio = false; // بنصلّح إعدادات الجهاز ونعيد التحميل

  const setupOpen = () => {
    const layer = $("#setupLayer");
    return !!layer && !layer.hidden;
  };

  function enginePercent(s) {
    return Math.round(clamp(s.percent || 0, 0, 1) * 100);
  }

  function setupIntroHtml(phonon, supported) {
    const sizeMb = phonon ? phonon.formatMB(phonon.totalBytes) : "75";
    const alert = supported
      ? ""
      : `<div class="setup-alert">⚠️ ${esc(phonon ? phonon.unsupportedReason() : "المتصفح لا يدعم تشغيل الصوت المحلي.")}</div>`;
    const primary = supported
      ? `<button class="btn primary" data-action="setup-start">يلا نحمّل الصوت 🎙️</button>`
      : `<button class="btn primary" data-action="setup-skip">استخدم صوت الجهاز</button>`;
    const secondary = supported
      ? `<button class="btn ghost" data-action="setup-skip">استخدم صوت الجهاز دلوقتي</button>`
      : "";
    return `<div class="setup-card glass">
      <div class="setup-mascot"><img src="assets/mascot.svg" alt="" /></div>
      <span class="eyebrow">🥐 تهيئة أول مرة</span>
      <h2 id="setupTitle">خلّي كرواسو ينطق فرنسي حقيقي</h2>
      <p class="setup-lead">جهازك مش لازم يكون فيه صوت فرنسي. كرواسو بيحمّل محرّك نطق ذكي مرة واحدة بس، وبعدها بينطق كل كلمة وجملة بصوت فرنسي طبيعي — حتى من غير إنترنت.</p>
      <ul class="setup-points">
        <li><b>🎧 نطق واضح</b><span>صوت فرنسي حقيقي للحروف والكلمات والجمل، مش صوت روبوت.</span></li>
        <li><b>📥 تحميل مرة واحدة (~${sizeMb} ميجا)</b><span>بعد كده الملفات محفوظة على جهازك ومش هتتحمّل تاني.</span></li>
        <li><b>🔒 خصوصية كاملة</b><span>كل حاجة بتشتغل جوّه المتصفح. مفيش نصوص بتتبعت لأي سيرفر.</span></li>
        <li><b>📶 أوفلاين</b><span>بعد التحميل الأول، النطق شغال حتى بدون نت.</span></li>
      </ul>
      ${alert}
      <div class="setup-note">ترخيص الموديل: <b>CC BY-NC 4.0</b> (استخدام غير تجاري) · الأصوات: Apache 2.0.</div>
      <div class="setup-actions">${primary}${secondary}</div>
      <p class="setup-fine">تقدر تغيّر الاختيار أو تحذف الموديل في أي وقت من الإعدادات.</p>
    </div>`;
  }

  function setupProgressHtml(s) {
    const pct = enginePercent(s);
    const sizeMb = window.PhononEngine ? window.PhononEngine.formatMB : (n) => (n / 1048576).toFixed(1);
    return `<div class="setup-card glass setup-progress-card">
      <div class="setup-mascot small"><img src="assets/mascot.svg" alt="" /></div>
      <span class="eyebrow">⏳ خطوة واحدة</span>
      <h2 id="setupTitle">بنحمّل الصوت الفرنسي…</h2>
      <p class="setup-lead" id="setupProgressFile">${esc(s.file || "بنجهّز الملفات")}</p>
      <div class="setup-bar" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${pct}">
        <div class="setup-bar-fill" id="setupBarFill" style="width:${pct}%"></div>
      </div>
      <div class="setup-meter">
        <b id="setupPercent">${pct}%</b>
        <span id="setupMB">${sizeMb(s.loaded || 0)} من ${sizeMb(s.total || 0)} ميجا</span>
      </div>
      <p class="setup-fine">${s.cached ? "بنقرأ من الذاكرة المحلية…" : "سيبه شغال… التحميل مرة واحدة بس."}</p>
      <div class="setup-actions"><button class="btn ghost" data-action="setup-cancel">إلغاء واستخدام صوت الجهاز</button></div>
    </div>`;
  }

  function setupReadyHtml(phonon) {
    const chips = (phonon ? phonon.voices : []).slice(0, 8).map((v) => `<button class="voice-chip ${phonon.voiceName === v.name ? "on" : ""}" data-action="setup-voice" data-voice="${attr(v.name)}">
      <b>${esc(v.name)}</b><small>${esc(v.gender)} · ${esc(v.note)}</small>
    </button>`).join("");
    return `<div class="setup-card glass">
      <div class="setup-mascot"><img src="assets/mascot.svg" alt="" /></div>
      <span class="eyebrow">✅ تم</span>
      <h2 id="setupTitle">صوتك الفرنسي جاهز!</h2>
      <p class="setup-lead">جرّب النطق، واختار الصوت اللي تحبه. تقدر تغيّره في أي وقت.</p>
      <button class="btn primary wide" data-action="setup-test">🔊 اسمعنا: <span class="fr">Bonjour ! Bienvenue dans Croassou.</span></button>
      <div class="setup-sub">اختار الصوت</div>
      <div class="voice-grid">${chips}</div>
      <div class="setup-actions"><button class="btn primary" data-action="setup-done">ابدأ التعلم ▶</button></div>
    </div>`;
  }

  function setupHealingHtml() {
    return `<div class="setup-card glass">
      <div class="setup-mascot small"><img src="assets/mascot.svg" alt="" /></div>
      <span class="eyebrow">🔧 لحظة</span>
      <h2 id="setupTitle">بنظبّط إعدادات الصوت…</h2>
      <p class="setup-lead">المتصفح على الجهاز ده بيمنع تشغيل المحرّك في وضع معيّن. بنغيّره ونعيد التشغيل — ثانية واحدة.</p>
      <p class="setup-fine">الصفحة هتعيد التحميل لوحدها. التقدّم والموديل محفوظين.</p>
    </div>`;
  }

  function setupErrorHtml(s) {
    // لو الملفات اتحمّلت كلها (75/75 ميجا) المشكلة مش في التحميل أصلًا،
    // فمن الغلط نطمن المستخدم إن «التحميل مش مكتمل» — وده كان بيضيّع وقت
    // في إعادة محاولة تحميل حاجة موجودة أصلًا.
    const total = Number(s.total) || 0;
    const loaded = Number(s.loaded) || 0;
    const full = total > 0 && loaded >= total * 0.999;
    const title = full ? "الصوت اتحمّل — بس التشغيل وقف" : "التحميل مش مكتمل";
    const points = full
      ? `<li><b>🔁 جرّب تاني</b><span>سيب التطبيق شغال لحظة وجرّب «إعادة المحاولة».</span></li>
         <li><b>🧹 إعادة تحميل الموديل</b><span>لو فضل واقف، امسح الموديل وحمّله من الأول — ده بصلّح أغلب الحالات.</span></li>
         <li><b>📱 قفل التابات التانية</b><span>المحرّك محتاج ذاكرة فاضية على الأجهزة القديمة.</span></li>`
      : `<li><b>🌐 اطمن على النت</b><span>التحميل محتاج اتصال أول مرة بس.</span></li>
         <li><b>🛡️ مانع الإعلانات</b><span>ممكن يمنع ملفات الموديل. جرّب توقفه مؤقتاً.</span></li>
         <li><b>💾 مساحة التخزين</b><span>محتاج حوالي 80 ميجا مساحة فاضية.</span></li>`;
    return `<div class="setup-card glass">
      <div class="setup-mascot small"><img src="assets/mascot.svg" alt="" /></div>
      <span class="eyebrow">⚠️ حصلت مشكلة</span>
      <h2 id="setupTitle">${title}</h2>
      <p class="setup-lead">${esc(window.PhononEngine ? window.PhononEngine.friendlyError(s.error) : (s.error || ""))}</p>
      <ul class="setup-points">${points}</ul>
      <div class="setup-actions">
        <button class="btn primary" data-action="setup-retry">إعادة المحاولة</button>
        <button class="btn ghost" data-action="setup-skip">استخدم صوت الجهاز</button>
      </div>
      <button class="btn ghost tiny" data-action="setup-reset" style="margin-top:10px;color:var(--red)">مسح الموديل وإعادة تحميله من الأول</button>
      <p class="setup-fine" id="setupErrorDetail">${esc(s.error || "")}${window.PhononEngine ? ` · اتحمّل ${window.PhononEngine.formatMB(loaded)} من ${window.PhononEngine.formatMB(total)} ميجا` : ""} · ${self.crossOriginIsolated ? "عزل مفعّل" : "عزل مقفول"} · v${APP_VERSION}</p>
    </div>`;
  }

  function renderSetup() {
    const layer = $("#setupLayer");
    if (!layer || layer.hidden) return;
    const shell = $("#setupShell");
    if (!shell) return;
    if (healingAudio) { shell.innerHTML = setupHealingHtml(); return; }
    const phonon = window.PhononEngine;
    const s = phonon ? phonon.getStatus() : { state: "unsupported" };
    const supported = !!(phonon && phonon.isSupported());

    let html;
    if (!supported) {
      html = setupIntroHtml(phonon, false);
    } else if (s.state === "ready" && setupForced !== "intro") {
      html = setupReadyHtml(phonon);
    } else if ((s.state === "checking" || s.state === "loading" || s.state === "starting") && setupForced !== "intro") {
      html = setupProgressHtml(s);
    } else if (s.state === "error" && setupForced !== "intro") {
      html = healingAudio ? setupHealingHtml() : setupErrorHtml(s);
    } else {
      html = setupIntroHtml(phonon, true);
    }
    shell.innerHTML = html;
  }

  function updateSetupProgress(s) {
    const fill = $("#setupBarFill");
    if (!fill) return;
    const pct = enginePercent(s);
    fill.style.width = pct + "%";
    const bar = fill.parentElement;
    if (bar) bar.setAttribute("aria-valuenow", String(pct));
    const pctEl = $("#setupPercent");
    if (pctEl) pctEl.textContent = pct + "%";
    const mbEl = $("#setupMB");
    if (mbEl && window.PhononEngine) {
      mbEl.textContent = `${window.PhononEngine.formatMB(s.loaded || 0)} من ${window.PhononEngine.formatMB(s.total || 0)} ميجا`;
    }
    const fileEl = $("#setupProgressFile");
    if (fileEl) fileEl.textContent = s.file || "بنجهّز الملفات";
  }

  function openSetup(force) {
    const layer = $("#setupLayer");
    if (!layer) return;
    setupForced = force || "";
    layer.hidden = false;
    layer.setAttribute("aria-hidden", "false");
    document.body.classList.add("setup-open");
    renderSetup();
    const first = layer.querySelector("button");
    if (first) { try { first.focus({ preventScroll: true }); } catch (_) { /* تجاهل */ } }

    // لو الموديل محفوظ من تحميل سابق، ابدأ على طول بدل ما نعرض المقدمة.
    const phonon = window.PhononEngine;
    if (!force && phonon && phonon.isSupported() && phonon.getStatus().state === "idle") {
      phonon.cachedBytes().then((info) => {
        if (!info.complete || !setupOpen() || setupForced) return;
        startSetupDownload();
      }).catch(() => { /* تجاهل */ });
    }
  }

  function closeSetup(markDone) {
    const layer = $("#setupLayer");
    if (!layer) return;
    layer.hidden = true;
    layer.setAttribute("aria-hidden", "true");
    document.body.classList.remove("setup-open");
    setupForced = "";
    if (markDone && !state.settings.setupDone) {
      state.settings.setupDone = true;
      save();
    }
  }

  function startSetupDownload() {
    const phonon = window.PhononEngine;
    if (!phonon) return;
    const now = phonon.getStatus().state;
    if (now === "checking" || now === "loading" || now === "starting") {
      setupForced = "";
      renderSetup();
      return;
    }
    setupForced = "";
    renderSetup();
    phonon.init().then(() => {
      state.settings.ttsEngine = "auto";
      state.settings.setupDone = true;
      save();
      window.PhononEngine.setEnabled(true);
      setupForced = "";
      renderSetup();
      SoundKit.win();
      window.setTimeout(() => {
        if (window.PhononEngine && window.PhononEngine.ready) {
          window.PhononEngine.speak("Bonjour ! Bienvenue dans Croassou.", { rate: 1 });
        }
      }, 350);
    }).catch(() => {
      renderSetup();
    });
  }

  function useSystemEngine(message) {
    state.settings.ttsEngine = "system";
    state.settings.setupDone = true;
    save();
    if (window.PhononEngine) window.PhononEngine.setEnabled(false);
    closeSetup(true);
    if (currentScreen === "settings") renderSettings();
    else if (currentScreen === "home") renderHome();
    if (message) toast(message, "info", 3200);
  }

  function enablePhononEngine() {
    state.settings.ttsEngine = "auto";
    save();
    if (window.PhononEngine) {
      window.PhononEngine.setEnabled(true);
      if (window.PhononEngine.ready) {
        toast("🎙️ Phonon شغال — نطق فرنسي حقيقي", "success", 2400);
      } else {
        openSetup();
        return;
      }
    }
    if (currentScreen === "settings") renderSettings();
    else if (currentScreen === "home") renderHome();
  }

  /* ---------- الأبجدية ---------- */
  let selectedLetter = null;

  function renderAlphabet() {
    const heard = new Set(state.stats.alphabet || []);
    const detail = selectedLetter ? ALPHABET.find((l) => l.letter === selectedLetter) : null;

    const detailHtml = detail
      ? `<div class="letter-detail glass">
          <div class="ld-letter">${esc(detail.letter)}</div>
          <div class="ld-info">
            <div class="ld-word">${esc(detail.word)} <span class="muted" style="font-family:var(--font-ar);font-size:13px">— ${esc(detail.wordAr)}</span></div>
            <div class="ld-ar">الحرف بينطق «${esc(detail.name)}»</div>
          </div>
          <div class="ld-actions">
            <button class="audio-btn small" data-action="speak" data-text="${attr(detail.letter)}" data-lang="fr" data-rate="0.8">🔊 الحرف</button>
            <button class="audio-btn small" data-action="speak" data-text="${attr(detail.word)}" data-lang="fr">🔊 الكلمة</button>
          </div>
        </div>`
      : `<div class="letter-detail glass">
          <div class="ld-letter">Aa</div>
          <div class="ld-info">
            <div class="ld-word">Bienvenue !</div>
            <div class="ld-ar">اختار أي حرف من تحت عشان تسمع اسمه وكلمة تبدأ بيه.</div>
          </div>
        </div>`;

    const tiles = ALPHABET.map((l) => `<button class="letter-tile ${heard.has(l.letter) ? "heard" : ""} ${selectedLetter === l.letter ? "active" : ""}" data-action="letter" data-letter="${l.letter}">
      ${heard.has(l.letter) ? '<span class="heard-dot">✓</span>' : ""}
      <div class="letter-big">${esc(l.letter)}</div>
      <div class="letter-name">${esc(l.name)}</div>
    </button>`).join("");

    $("#screen-alphabet").innerHTML = `<div class="page-head">
      <div>
        <span class="eyebrow">🔤 26 حرف</span>
        <h1>الأبجدية الفرنسية</h1>
        <p>اضغط على أي حرف تسمع اسمه وكلمة تبدأ بيه. الحروف اللي سمعتها بتتعلّم عليها ✓</p>
      </div>
      <div class="overall-progress">
        <div class="op-top"><span>سمعت</span><strong>${heard.size}/26</strong></div>
        <div class="progress-track"><div class="progress-fill" style="width:${(heard.size / 26) * 100}%"></div></div>
      </div>
    </div>
    ${detailHtml}
    <div class="alphabet-grid">${tiles}</div>`;
  }

  function selectLetter(letter) {
    const item = ALPHABET.find((l) => l.letter === letter);
    if (!item) return;
    selectedLetter = letter;
    if (!state.stats.alphabet.includes(letter)) {
      state.stats.alphabet.push(letter);
      save();
      checkAchievements(true);
    }
    SoundKit.pop();
    Voice.speakFr(letter, {
      rate: 0.78,
      onend: () => window.setTimeout(() => Voice.speakFr(item.word, { rate: 0.86 }), 180)
    });
    renderAlphabet();
    window.setTimeout(() => {
      const detail = document.querySelector(".letter-detail");
      if (detail) detail.scrollIntoView({ behavior: "smooth", block: "center" });
    }, 60);
  }

  /* ---------- جلسة الدرس ---------- */
  const session = {
    active: false,
    mode: null,
    lesson: null,
    title: "",
    items: [],
    questions: [],
    qIndex: 0,
    phase: null,
    cardIndex: 0,
    hearts: 0,
    maxHearts: MAX_HEARTS,
    earned: 0,
    correct: 0,
    answered: 0,
    qStreak: 0,
    locked: false,
    newWords: [],
    order: null,
    match: null,
    stars: 0,
    accuracy: 0,
    bonus: 0,
    passed: false,
    learnOffset: 0,
    autoNextTimer: null,
    timerId: null,
    startTime: 0
  };

  function clearSessionTimers() {
    if (session.autoNextTimer) {
      clearTimeout(session.autoNextTimer);
      session.autoNextTimer = null;
    }
    if (session.timerId) {
      clearInterval(session.timerId);
      session.timerId = null;
    }
  }

  function openLessonLayer() {
    const layer = $("#lessonLayer");
    if (!layer) return;
    layer.hidden = false;
    layer.setAttribute("aria-hidden", "false");
    document.body.classList.add("no-scroll");
  }

  function closeLesson() {
    clearSessionTimers();
    Voice.stop();
    session.active = false;
    session.phase = null;
    const layer = $("#lessonLayer");
    if (layer) {
      layer.hidden = true;
      layer.setAttribute("aria-hidden", "true");
    }
    document.body.classList.remove("no-scroll");
    updateTop();
    showScreen(currentScreen);
  }

  function beginSession(opts) {
    clearSessionTimers();
    Voice.stop();
    Object.assign(session, {
      active: true,
      mode: opts.mode,
      lesson: opts.lesson || null,
      title: opts.title || "",
      items: opts.items || [],
      questions: opts.questions || [],
      qIndex: 0,
      phase: opts.phase,
      cardIndex: 0,
      hearts: opts.hearts == null ? MAX_HEARTS : opts.hearts,
      maxHearts: opts.hearts == null ? MAX_HEARTS : opts.hearts,
      earned: 0,
      correct: 0,
      answered: 0,
      qStreak: 0,
      locked: false,
      newWords: [],
      order: null,
      match: null,
      stars: 0,
      accuracy: 0,
      bonus: 0,
      passed: false,
      learnOffset: opts.learnOffset || 0,
      autoNextTimer: null,
      timerId: null,
      startTime: Date.now()
    });
    openLessonLayer();
    updateHearts();
    updateLessonProgress(0, session.learnOffset + session.questions.length);
    if (opts.phase === "learn") renderLearnCard();
    else if (opts.phase === "quiz") renderQuestion();
  }

  function startLesson(lessonId) {
    const lesson = getLesson(lessonId);
    if (!lesson) return;
    const questions = buildQuestions(lesson.items);
    beginSession({
      mode: "lesson",
      lesson,
      title: lesson.title,
      items: lesson.items,
      questions,
      hearts: MAX_HEARTS,
      phase: "learn",
      learnOffset: lesson.items.length
    });
  }

  function randomUniqueItems(count) {
    const seen = new Set();
    const out = [];
    shuffle(ALL_ITEMS).forEach((item) => {
      if (out.length >= count) return;
      if (seen.has(item.fr)) return;
      seen.add(item.fr);
      out.push(item);
    });
    return out;
  }

  function startQuick() {
    const items = randomUniqueItems(10);
    beginSession({
      mode: "quick",
      title: "تحدي سريع",
      items,
      questions: items.map((it) => makeQuestion(it)),
      hearts: 3,
      phase: "quiz"
    });
  }

  function startListen() {
    const items = randomUniqueItems(8);
    beginSession({
      mode: "listen",
      title: "تدريب السمع",
      items,
      questions: items.map((it) => makeQuestion(it, "listen")),
      hearts: 4,
      phase: "quiz"
    });
  }

  function updateHearts() {
    const el = $("#lessonHearts");
    if (!el) return;
    if (session.mode === "match" && session.match) {
      el.innerHTML = `<span class="match-timer">⏱ ${formatTime(session.match.seconds)}</span>`;
      return;
    }
    let html = "";
    for (let i = 0; i < session.maxHearts; i++) {
      html += `<span class="heart ${i < session.hearts ? "" : "lost"}">${i < session.hearts ? "❤️" : "🖤"}</span>`;
    }
    el.innerHTML = html;
  }

  function updateLessonProgress(done, total) {
    const fill = $("#lessonProgressFill");
    if (!fill) return;
    const pct = total > 0 ? clamp(done / total, 0, 1) : 0;
    fill.style.width = (pct * 100).toFixed(2) + "%";
  }

  /* ---------- أسئلة ---------- */
  function distractorsFor(item, field, count) {
    const seen = new Set([item[field]]);
    const out = [];
    for (const candidate of shuffle(ALL_ITEMS)) {
      const value = candidate[field];
      if (!value || seen.has(value)) continue;
      seen.add(value);
      out.push(candidate);
      if (out.length >= count) break;
    }
    return out;
  }

  function orderWords(fr) {
    return String(fr || "").replace(/[?!.…]+$/g, "").trim().split(/\s+/).filter(Boolean);
  }

  function makeQuestion(item, forcedKind) {
    let kind = forcedKind;
    if (!kind) {
      const words = orderWords(item.fr);
      if (words.length >= 3 && words.length <= 6 && Math.random() < 0.24) kind = "order";
      else kind = pick(["meaning", "french", "listen"]);
    }
    if (kind === "order") {
      const words = orderWords(item.fr);
      if (words.length < 3) kind = "meaning";
      else {
        return {
          kind: "order",
          item,
          tokens: words.map((text, i) => ({ text, id: "w" + i })),
          solution: words.join(" "),
          options: null,
          answer: -1
        };
      }
    }
    const field = kind === "meaning" ? "ar" : "fr";
    const options = shuffle([item].concat(distractorsFor(item, field, 3)));
    return {
      kind,
      item,
      options,
      answer: options.indexOf(item)
    };
  }

  function buildQuestions(items) {
    const unique = [];
    const seen = new Set();
    items.forEach((item) => {
      if (seen.has(item.fr)) return;
      seen.add(item.fr);
      unique.push(item);
    });
    const base = shuffle(unique).slice(0, 10);
    const questions = base.map((item) => makeQuestion(item));
    let guard = 0;
    while (questions.length < 10 && guard < 40) {
      guard++;
      questions.push(makeQuestion(pick(unique)));
    }
    return shuffle(questions).slice(0, 10);
  }

  /* ---------- بطاقات التعلم ---------- */
  function renderLearnCard() {
    if (!session.active || session.phase !== "learn") return;
    if (session.cardIndex >= session.items.length) { startQuiz(); return; }
    const item = session.items[session.cardIndex];
    const total = session.items.length;
    markWord(item);
    updateHearts();
    updateLessonProgress(session.cardIndex, total + session.questions.length);

    const dots = Array.from({ length: total }, (_, i) => `<i class="${i <= session.cardIndex ? "on" : ""}"></i>`).join("");
    const canPronounce = !!(window.SpeechRecognition || window.webkitSpeechRecognition);
    const lessonTip = session.lesson && session.lesson.tip

    const stage = $("#lessonStage");
    stage.innerHTML = `<div class="learn-wrap">
      <div class="learn-topline">
        <span class="lt-label">${session.lesson ? esc(session.lesson.icon) + " " + esc(session.lesson.title) : "بطاقة تعلم"} · ${session.cardIndex + 1}/${total}</span>
        <div class="learn-dots">${dots}</div>
      </div>
      <div class="learn-card">
        <span class="lc-badge">✨ كلمة أو جملة جديدة</span>
        <div class="learn-fr">${esc(item.fr)}</div>
        <div class="learn-pr">${esc(item.pr)}</div>
        <div class="learn-ar">${esc(item.ar)}</div>
        <div class="learn-audio-row">
          <button class="audio-btn" data-action="speak" data-text="${attr(item.fr)}" data-lang="fr">🔊 اسمع النطق</button>
          <button class="audio-btn small" data-action="speak" data-text="${attr(item.fr)}" data-lang="fr" data-rate="0.6">🐢 ببطء</button>
          <button class="audio-btn small" data-action="speak-ar" data-text="${attr(item.ar + ". " + item.exAr)}">🗣️ شرح بالعربي</button>
          ${canPronounce ? `<button class="audio-btn small mic-btn" data-action="pronounce" data-fr="${attr(item.fr)}">🎙️ جرّب تنطق</button>` : ""}
        </div>
        <div class="pronounce-result" id="pronounceResult"></div>
        <div class="example-box">
          <div class="eb-fr" dir="ltr">${esc(item.ex)}<button class="eb-play" data-action="speak" data-text="${attr(item.ex)}" data-lang="fr" aria-label="اسمع المثال">▶</button></div>
          <div class="eb-ar">${esc(item.exAr)}</div>
        </div>
      </div>
      ${lessonTip ? `<div class="tip-banner"><span class="tb-ico">💡</span><span>${esc(lessonTip)}</span></div>` : ""}
      <div class="learn-actions">
        <button class="btn ghost small" data-action="skip-learn">تخطّى للاختبار ⏭️</button>
        <div class="la-right">
          ${session.cardIndex > 0 ? '<button class="btn ghost small" data-action="prev-card">السابق</button>' : ""}
          <button class="btn primary" data-action="next-card">${session.cardIndex === total - 1 ? "يلا نختبر 🎯" : "التالي"}</button>
        </div>
      </div>
    </div>`;

    if (state.settings.autoSpeak) {
      window.setTimeout(() => {
        if (session.active && session.phase === "learn" && session.cardIndex === session.items.indexOf(item)) {
          speakText(item.fr, "fr", state.settings.rate);
        }
      }, 380);
    }

    /* جهّز كلمة الكارت الجاي في الخلفية أثناء ما المستخدم لسه بيقرا
       الحالي. على الأجهزة البطيئة (J6) التوليد بياخد وقت، وده بيخلي
       النطق في الكارت الجاي فوري بدل ما يستنى. */
    const nextIndex = session.cardIndex + 1;
    const nextItem = session.items[nextIndex];
    if (nextItem && window.PhononEngine && typeof window.PhononEngine.prewarm === "function") {
      window.setTimeout(() => {
        if (session.active && session.phase === "learn" && session.cardIndex === nextIndex - 1) {
          try { window.PhononEngine.prewarm(nextItem.fr); } catch (_) { /* تجاهل */ }
        }
      }, 2000);
    }
  }

  function nextCard() {
    if (!session.active || session.phase !== "learn") return;
    SoundKit.click();
    if (session.cardIndex < session.items.length - 1) {
      session.cardIndex++;
      renderLearnCard();
    } else {
      startQuiz();
    }
  }

  function prevCard() {
    if (!session.active || session.phase !== "learn" || session.cardIndex <= 0) return;
    SoundKit.click();
    session.cardIndex--;
    renderLearnCard();
  }

  function startQuiz() {
    if (!session.active) return;
    session.phase = "quiz";
    session.qIndex = 0;
    session.locked = false;
    updateHearts();
    renderQuestion();
  }

  /* ---------- عرض السؤال ---------- */
  function renderQuestion() {
    if (!session.active || session.phase !== "quiz") return;
    const q = session.questions[session.qIndex];
    if (!q) { finishSession(true); return; }
    session.locked = false;
    session.order = null;
    updateHearts();
    updateLessonProgress(session.learnOffset + session.qIndex, session.learnOffset + session.questions.length);

    const kicker = `<div class="quiz-kicker">
      <span class="qk-label">سؤال ${session.qIndex + 1} من ${session.questions.length} · ${esc(session.title)}</span>
      <span class="qk-xp">+10 XP</span>
    </div>`;

    if (q.kind === "order") { renderOrderQuestion(q, kicker); return; }

    let prompt = "";
    if (q.kind === "meaning") {
      prompt = `<div class="qp-instruction">إيه معنى الكلمة دي؟</div>
        <div class="qp-fr">${esc(q.item.fr)}</div>
        <div class="qp-pr">${esc(q.item.pr)}</div>
        <button class="audio-btn small" data-action="speak" data-text="${attr(q.item.fr)}" data-lang="fr" style="margin-top:6px">🔊 اسمع الكلمة</button>`;
    } else if (q.kind === "french") {
      prompt = `<div class="qp-instruction">اختار الترجمة الفرنسية</div>
        <div class="qp-ar">${esc(q.item.ar)}</div>`;
    } else {
      prompt = `<div class="qp-instruction">استمع للكلمة واختار اللي سمعته</div>
        <button class="quiz-audio" data-action="speak" data-text="${attr(q.item.fr)}" data-lang="fr" aria-label="اسمع الكلمة">🔊</button>
        <div class="muted" style="font-size:11.5px">اضغط لإعادة السماع</div>`;
    }

    const options = q.options.map((opt, i) => {
      const text = q.kind === "meaning" ? esc(opt.ar) : `<span class="opt-fr">${esc(opt.fr)}</span>`;
      return `<button class="option-btn" data-action="answer" data-index="${i}"><span class="opt-key">${i + 1}</span>${text}</button>`;
    }).join("");

    $("#lessonStage").innerHTML = `<div class="quiz-wrap">
      ${kicker}
      <div class="quiz-card">
        <div class="quiz-prompt">${prompt}</div>
        <div class="options-grid">${options}</div>
      </div>
      <div id="feedbackSlot"></div>
    </div>`;

    if (q.kind === "listen" && state.settings.autoSpeak) {
      window.setTimeout(() => {
        if (session.active && session.phase === "quiz" && session.questions[session.qIndex] === q) {
          speakText(q.item.fr, "fr", state.settings.rate);
        }
      }, 420);
    }
  }

  function recordAnswer(isCorrect, item) {
    session.answered++;
    state.stats.answered++;
    let gain = 0;
    if (isCorrect) {
      session.correct++;
      state.stats.correct++;
      session.qStreak++;
      const streakBonus = Math.min(10, Math.max(0, (session.qStreak - 1) * 2));
      gain = 10 + streakBonus;
      session.earned += gain;
      addXp(gain);
      markWord(item);
      SoundKit.correct();
    } else {
      session.qStreak = 0;
      session.hearts = Math.max(0, session.hearts - 1);
      SoundKit.wrong();
    }
    save();
    return gain;
  }

  function showFeedback(good, title, sub) {
    const slot = $("#feedbackSlot");
    if (!slot) return;
    const nextLabel = session.hearts <= 0 ? "شوف النتيجة" : "التالي";
    slot.innerHTML = `<div class="feedback ${good ? "good" : "bad"}">
      <div class="fb-ico">${good ? "🎉" : "😅"}</div>
      <div class="fb-body">
        <div class="fb-title">${title}</div>
        <div class="fb-sub">${sub}</div>
      </div>
      ${good ? "" : `<button class="btn primary small fb-next" data-action="next-question">${nextLabel} ▶</button>`}
    </div>`;
    try { slot.scrollIntoView({ behavior: "smooth", block: "nearest" }); } catch (_) { /* تجاهل */ }
  }

  function answerChoice(index) {
    if (!session.active || session.phase !== "quiz" || session.locked) return;
    const q = session.questions[session.qIndex];
    if (!q || q.kind === "order") return;
    session.locked = true;
    const isCorrect = index === q.answer;
    $$(".option-btn").forEach((btn, i) => {
      btn.disabled = true;
      if (i === q.answer) btn.classList.add("correct");
      else if (i === index) btn.classList.add("wrong");
    });
    const gain = recordAnswer(isCorrect, q.item);
    if (isCorrect) {
      showFeedback(true, `ممتاز! +${gain} XP`, `${frSpan(q.item.fr)} = ${esc(q.item.ar)}`);
      session.autoNextTimer = window.setTimeout(() => {
        if (session.active && session.phase === "quiz") nextQuestion();
      }, 1150);
    } else {
      updateHearts();
      showFeedback(false, "مش صح… بس هنتعلمها", `الإجابة الصحيحة: ${frSpan(q.item.fr)} = ${esc(q.item.ar)}`);
    }
  }

  function nextQuestion() {
    if (!session.active || session.phase !== "quiz") return;
    if (session.autoNextTimer) { clearTimeout(session.autoNextTimer); session.autoNextTimer = null; }
    if (session.hearts <= 0) { finishSession(false); return; }
    session.qIndex++;
    if (session.qIndex >= session.questions.length) { finishSession(true); return; }
    renderQuestion();
  }

  /* ---------- سؤال ترتيب الكلمات ---------- */
  function renderOrderQuestion(q, kicker) {
    session.order = {
      placed: [],
      bank: shuffle(q.tokens.map((t) => ({ text: t.text, id: t.id, used: false })))
    };
    $("#lessonStage").innerHTML = `<div class="quiz-wrap">
      ${kicker}
      <div class="quiz-card">
        <div class="quiz-prompt">
          <div class="qp-instruction">رتّب الكلمات عشان تكوّن الجملة الفرنسية</div>
          <div class="qp-ar">${esc(q.item.ar)}</div>
          <div class="qp-pr">${esc(q.item.pr)}</div>
        </div>
        <div class="order-area">
          <div class="order-slots" id="orderSlots"></div>
          <div class="token-bank" id="tokenBank"></div>
          <div class="check-row"><button class="btn primary" id="checkOrderBtn" data-action="check-order" disabled>تحقق ✓</button></div>
        </div>
      </div>
      <div id="feedbackSlot"></div>
    </div>`;
    updateOrderUI();
  }

  function updateOrderUI() {
    const o = session.order;
    if (!o) return;
    const slots = $("#orderSlots");
    const bank = $("#tokenBank");
    const btn = $("#checkOrderBtn");
    if (slots) {
      slots.innerHTML = o.placed.length
        ? o.placed.map((t) => `<button class="order-token" data-action="order-remove" data-id="${t.id}">${esc(t.text)}</button>`).join("")
        : `<span class="muted" style="font-size:12px;padding:7px 4px">اضغط على الكلمات بالترتيب…</span>`;
      slots.classList.toggle("filled", o.placed.length > 0);
    }
    if (bank) {
      bank.innerHTML = o.bank.map((t) => `<button class="order-token ${t.used ? "used" : ""}" data-action="order-add" data-id="${t.id}">${esc(t.text)}</button>`).join("");
    }
    if (btn) btn.disabled = session.locked || o.placed.length !== o.bank.length;
  }

  function orderAdd(id) {
    const o = session.order;
    if (!o || session.locked) return;
    const token = o.bank.find((t) => t.id === id && !t.used);
    if (!token) return;
    token.used = true;
    o.placed.push(token);
    SoundKit.click();
    updateOrderUI();
  }

  function orderRemove(id) {
    const o = session.order;
    if (!o || session.locked) return;
    const idx = o.placed.findIndex((t) => t.id === id);
    if (idx < 0) return;
    const token = o.placed.splice(idx, 1)[0];
    token.used = false;
    SoundKit.click();
    updateOrderUI();
  }

  function checkOrder() {
    const q = session.questions[session.qIndex];
    const o = session.order;
    if (!q || !o || session.locked) return;
    if (o.placed.length !== o.bank.length) return;
    session.locked = true;
    const answer = o.placed.map((t) => t.text).join(" ");
    const isCorrect = normalizeFr(answer) === normalizeFr(q.solution);
    const btn = $("#checkOrderBtn");
    if (btn) {
      btn.disabled = true;
      btn.textContent = isCorrect ? "صحيح ✓" : "غلط ✕";
    }
    const gain = recordAnswer(isCorrect, q.item);
    updateHearts();
    if (isCorrect) {
      showFeedback(true, `ممتاز! +${gain} XP`, `${frSpan(q.item.fr)} = ${esc(q.item.ar)}`);
      session.autoNextTimer = window.setTimeout(() => {
        if (session.active && session.phase === "quiz") nextQuestion();
      }, 1250);
    } else {
      showFeedback(false, "الترتيب مش مظبوط", `الصح: ${frSpan(q.item.fr)} — ${esc(q.item.ar)}`);
    }
  }

  /* ---------- إنهاء الجلسة والنتائج ---------- */
  function finishSession(passedFlag) {
    if (!session.active || session.phase !== "quiz") return;
    clearSessionTimers();
    session.phase = "results";
    const accuracy = session.answered ? session.correct / session.answered : 0;
    session.accuracy = accuracy;
    session.passed = !!passedFlag && session.hearts > 0;
    let stars = 0;
    if (session.passed) {
      stars = accuracy >= 0.9 ? 3 : accuracy >= 0.7 ? 2 : 1;
    }
    session.stars = stars;
    let bonus = 0;

    if (session.passed) {
      if (session.mode === "lesson" && session.lesson) {
        bonus = 20 + stars * 10 + (accuracy === 1 ? 30 : 0);
        const prev = state.lessons[session.lesson.id];
        state.lessons[session.lesson.id] = {
          stars: Math.max((prev && prev.stars) || 0, stars),
          best: Math.max((prev && prev.best) || 0, Math.round(accuracy * 100)),
          plays: ((prev && prev.plays) || 0) + 1,
          last: Date.now()
        };
        session.items.forEach((item) => markWord(item));
      } else {
        bonus = 20;
        if (session.mode === "quick") state.stats.quick = (state.stats.quick || 0) + 1;
        if (session.mode === "listen") state.stats.listen = (state.stats.listen || 0) + 1;
      }
      session.bonus = bonus;
      addXp(bonus);
      touchStreak();
    }

    save();
    checkAchievements(true);
    updateTop();
    updateLessonProgress(1, 1);

    if (session.passed) {
      SoundKit.win();
      if (stars >= 2) Confetti.burst(stars === 3 ? 190 : 140);
    }
    renderResults();
  }

  function animateStars() {
    $$(".result-stars .star").forEach((el, i) => {
      if (el.dataset.lit !== "1") return;
      window.setTimeout(() => {
        el.classList.add("lit");
        SoundKit.star();
      }, 220 + i * 240);
    });
  }

  function renderResults() {
    const stage = $("#lessonStage");
    if (!stage) return;
    const totalXp = session.earned + session.bonus;
    const pct = Math.round(session.accuracy * 100);
    const isLesson = session.mode === "lesson" && session.lesson;
    const next = isLesson ? getNextLesson(session.lesson.id) : null;
    const newChips = session.newWords.slice(0, 10).map((w) => `<span>${esc(w)}</span>`).join("");

    if (!session.passed) {
      stage.innerHTML = `<div class="results">
        <div class="res-mascot">😅</div>
        <h2>خلصت القلوب!</h2>
        <p class="res-sub">مفيش مشكلة، كلنا بنغلط ونتعلم. جرّب تاني وهتنجح 💪</p>
        <div class="result-stats">
          <div class="result-stat"><strong>${session.correct} / ${session.answered}</strong><span>إجابات صحيحة</span></div>
          <div class="result-stat"><strong>+${session.earned}</strong><span>XP مكتسب</span></div>
          <div class="result-stat"><strong>${pct}%</strong><span>الدقة</span></div>
        </div>
        <div class="result-actions">
          <button class="btn primary" data-action="repeat">🔁 حاول تاني</button>
          <button class="btn ghost" data-action="close-lesson">إنهاء</button>
        </div>
      </div>`;
      return;
    }

    const title = session.stars === 3 ? "ممتاز! درس مثالي 🌟" : session.stars === 2 ? "عمل رائع! 👏" : "خلصت الدرس! 🎉";
    const sub = isLesson
      ? `أكملت درس «${session.lesson.title}» بنجاح.`
      : session.mode === "quick"
        ? "خلصت التحدي السريع. جرّب تحدي جديد لنتائج أفضل!"
        : "خلصت تدريب السمع. أذنك بتتعود على الفرنسي!";

    stage.innerHTML = `<div class="results">
      <div class="res-mascot"><img src="assets/mascot.svg" alt="كرواسو" /></div>
      <div class="result-stars">
        ${[0, 1, 2].map((i) => `<span class="star" data-lit="${i < session.stars ? 1 : 0}">★</span>`).join("")}
      </div>
      <h2>${title}</h2>
      <p class="res-sub">${esc(sub)}</p>
      <div class="result-stats">
        <div class="result-stat"><strong>+${totalXp}</strong><span>XP مكتسب</span></div>
        <div class="result-stat"><strong>${pct}%</strong><span>دقة الإجابات</span></div>
        <div class="result-stat"><strong>${session.newWords.length}</strong><span>كلمة جديدة</span></div>
      </div>
      ${newChips ? `<div class="new-word-chips">${newChips}</div>` : ""}
      <div class="result-actions">
        <button class="btn ghost" data-action="repeat">🔁 ${session.mode === "lesson" ? "إعادة الدرس" : "تحدي جديد"}</button>
        ${isLesson && next ? `<button class="btn primary" data-action="next-lesson" data-lesson="${next.id}">الدرس التالي ▶</button>` : `<button class="btn primary" data-action="home">الرئيسية 🏠</button>`}
        <button class="btn ghost" data-action="close-lesson">إنهاء</button>
      </div>
    </div>`;
    animateStars();
  }

  function repeatSession() {
    const mode = session.mode;
    const lesson = session.lesson;
    if (mode === "lesson" && lesson) startLesson(lesson.id);
    else if (mode === "quick") startQuick();
    else if (mode === "listen") startListen();
    else if (mode === "match") startMatch();
  }

  /* ---------- تدريب النطق ---------- */
  let activeRecognition = null;

  function startPronounce(targetFr) {
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    const out = $("#pronounceResult");
    const btn = document.querySelector('[data-action="pronounce"]');
    if (!SR) {
      toast("المتصفح ده مش بيدعم التعرف على الصوت. جرّب Chrome أو Edge.", "error", 3800);
      return;
    }
    if (activeRecognition) {
      try { activeRecognition.abort(); } catch (_) { /* تجاهل */ }
      activeRecognition = null;
    }
    const rec = new SR();
    activeRecognition = rec;
    rec.lang = "fr-FR";
    rec.interimResults = false;
    rec.maxAlternatives = 4;
    const originalLabel = btn ? btn.textContent : "";

    rec.onstart = () => {
      if (btn) { btn.classList.add("listening"); btn.textContent = "🎙️ بيتكلم…"; }
      if (out) { out.textContent = "اتكلم دلوقتي…"; out.classList.remove("bad"); }
    };
    rec.onresult = (event) => {
      const alternatives = Array.from(event.results[0]).map((r) => r.transcript || "");
      let best = 0;
      let heard = "";
      alternatives.forEach((text) => {
        const score = similarity(normalizeFr(text), normalizeFr(targetFr));
        if (score > best) { best = score; heard = text; }
      });
      const percent = Math.round(best * 100);
      if (best >= 0.82) {
        if (out) { out.classList.remove("bad"); out.textContent = `🌟 نطقك ممتاز! ${percent}%`; }
        SoundKit.correct();
      } else if (best >= 0.58) {
        if (out) { out.classList.remove("bad"); out.textContent = `👏 قريب جداً! ${percent}% — جرّب مرة كمان`; }
        SoundKit.pop();
      } else {
        if (out) { out.classList.add("bad"); out.textContent = `🙂 لسه بدري — سمعت «${heard || "…"}» (${percent}%)`; }
        SoundKit.wrong();
      }
      if (best >= 0.72 && !state.stats.pronounced.includes(targetFr)) {
        state.stats.pronounced.push(targetFr);
        addXp(5);
        toast("🎙️ نطق رائع! +5 XP", "success", 2600);
      }
    };
    rec.onerror = (event) => {
      const code = event && event.error;
      let message = "مقدرتش أسمعك. جرّب تاني.";
      if (code === "not-allowed" || code === "service-not-allowed") message = "لازم تسمح للمتصفح باستخدام الميكروفون.";
      else if (code === "no-speech") message = "مسمعتش صوت. قرّب الميكروفون وجرّب تاني.";
      else if (code === "audio-capture") message = "مفيش ميكروفون متاح على الجهاز.";
      if (out) { out.classList.add("bad"); out.textContent = message; }
    };
    rec.onend = () => {
      if (btn) { btn.classList.remove("listening"); btn.textContent = originalLabel || "🎙️ جرّب تنطق"; }
      activeRecognition = null;
    };
    try {
      rec.start();
    } catch (_) {
      if (out) { out.classList.add("bad"); out.textContent = "مقدرتش أبدأ الميكروفون. جرّب تاني."; }
    }
  }

  /* ---------- لعبة التوصيل ---------- */
  function startMatch() {
    const pairs = shuffle(ALL_ITEMS).slice(0, 6).map((item, i) => Object.assign({}, item, { key: i }));
    beginSession({
      mode: "match",
      title: "لعبة التوصيل",
      items: pairs,
      questions: [],
      hearts: 0,
      phase: "match"
    });
    session.match = {
      pairs,
      fr: shuffle(pairs.slice()),
      ar: shuffle(pairs.slice()),
      sel: { fr: null, ar: null },
      matched: [],
      mistakes: 0,
      seconds: 0,
      lock: false
    };
    session.timerId = window.setInterval(() => {
      if (!session.active || session.phase !== "match" || !session.match) return;
      session.match.seconds++;
      updateHearts();
    }, 1000);
    renderMatch();
  }

  function renderMatch() {
    const m = session.match;
    if (!m) return;
    updateHearts();
    updateLessonProgress(m.matched.length, m.pairs.length);
    const frTiles = m.fr.map((item) => `<button class="match-tile fr-tile" data-action="match-tile" data-side="fr" data-key="${item.key}">${esc(item.fr)}</button>`).join("");
    const arTiles = m.ar.map((item) => `<button class="match-tile" data-action="match-tile" data-side="ar" data-key="${item.key}">${esc(item.ar)}</button>`).join("");
    $("#lessonStage").innerHTML = `<div class="match-wrap">
      <div class="match-head">
        <h2>🧩 لعبة التوصيل</h2>
        <p>وصّل كل كلمة فرنسية بمعناها العربي. ${m.pairs.length} أزواج — خلي بالك من الغلطات!</p>
      </div>
      <div class="match-board">
        <div class="match-col">
          <div class="match-col-title fr-title">Français</div>
          ${frTiles}
        </div>
        <div class="match-col">
          <div class="match-col-title">العربية</div>
          ${arTiles}
        </div>
      </div>
      <div style="display:flex;justify-content:center;gap:14px;margin-top:18px;font-size:12px;color:var(--muted);font-weight:800">
        <span>✅ ${m.matched.length}/${m.pairs.length}</span>
        <span>❌ ${m.mistakes} غلطة</span>
      </div>
    </div>`;
  }

  function syncMatchSelection() {
    const m = session.match;
    if (!m) return;
    $$(".match-tile").forEach((tile) => {
      const side = tile.dataset.side;
      const key = Number(tile.dataset.key);
      tile.classList.toggle("selected", m.sel[side] === key);
    });
  }

  function onMatchTile(el) {
    const m = session.match;
    if (!m || m.lock || m.matched.includes(Number(el.dataset.key))) return;
    const side = el.dataset.side;
    const key = Number(el.dataset.key);
    if (m.sel[side] === key) {
      m.sel[side] = null;
      syncMatchSelection();
      return;
    }
    m.sel[side] = key;
    syncMatchSelection();
    SoundKit.click();
    if (m.sel.fr != null && m.sel.ar != null) resolveMatch();
  }

  function resolveMatch() {
    const m = session.match;
    if (!m) return;
    m.lock = true;
    const frKey = m.sel.fr;
    const arKey = m.sel.ar;
    if (frKey != null && frKey === arKey) {
      const key = frKey;
      m.matched.push(key);
      m.sel = { fr: null, ar: null };
      $$(`.match-tile[data-key="${key}"]`).forEach((tile) => {
        tile.classList.remove("selected");
        tile.classList.add("matched");
      });
      SoundKit.match();
      session.correct++;
      session.answered++;
      state.stats.correct++;
      state.stats.answered++;
      session.earned += 5;
      addXp(5);
      save();
      updateLessonProgress(m.matched.length, m.pairs.length);
      window.setTimeout(() => {
        $$(`.match-tile[data-key="${key}"]`).forEach((tile) => tile.classList.add("empty"));
        m.lock = false;
        if (m.matched.length >= m.pairs.length) finishMatch();
      }, 340);
    } else {
      m.mistakes++;
      session.answered++;
      state.stats.answered++;
      SoundKit.wrong();
      const wrongTiles = $$(".match-tile.selected");
      wrongTiles.forEach((tile) => tile.classList.add("wrong"));
      save();
      window.setTimeout(() => {
        wrongTiles.forEach((tile) => tile.classList.remove("wrong", "selected"));
        m.sel = { fr: null, ar: null };
        m.lock = false;
      }, 560);
    }
  }

  function finishMatch() {
    const m = session.match;
    if (!m || session.phase !== "match") return;
    clearSessionTimers();
    session.phase = "results";
    const total = m.pairs.length;
    const accuracy = total / (total + m.mistakes);
    const stars = m.mistakes === 0 ? 3 : m.mistakes <= 2 ? 2 : 1;
    session.accuracy = accuracy;
    session.stars = stars;
    session.passed = true;
    session.bonus = 20 + stars * 10;
    m.matched.forEach((key) => {
      const pair = m.pairs.find((p) => p.key === key);
      if (pair) markWord(pair);
    });
    addXp(session.bonus);
    state.stats.matchWins = (state.stats.matchWins || 0) + 1;
    touchStreak();
    save();
    checkAchievements(true);
    updateTop();
    updateLessonProgress(1, 1);
    SoundKit.win();
    if (stars >= 2) Confetti.burst(stars === 3 ? 180 : 130);
    renderMatchResults();
  }

  function renderMatchResults() {
    const m = session.match;
    if (!m) return;
    const totalXp = session.earned + session.bonus;
    const pct = Math.round(session.accuracy * 100);
    const title = m.mistakes === 0 ? "توصيل مثالي! 🌟" : m.mistakes <= 2 ? "لعبة رائعة! 👏" : "خلصت اللعبة! 🎉";
    const sub = m.mistakes === 0 ? "مفيش ولا غلطة. ذاكرتك حديد!" : `خلصت ${m.pairs.length} أزواج بـ ${m.mistakes} غلطة في ${formatTime(m.seconds)}.`;
    $("#lessonStage").innerHTML = `<div class="results">
      <div class="res-mascot"><img src="assets/mascot.svg" alt="كرواسو" /></div>
      <div class="result-stars">
        ${[0, 1, 2].map((i) => `<span class="star" data-lit="${i < session.stars ? 1 : 0}">★</span>`).join("")}
      </div>
      <h2>${title}</h2>
      <p class="res-sub">${esc(sub)}</p>
      <div class="result-stats">
        <div class="result-stat"><strong>+${totalXp}</strong><span>XP مكتسب</span></div>
        <div class="result-stat"><strong>${pct}%</strong><span>دقة التوصيل</span></div>
        <div class="result-stat"><strong>${formatTime(m.seconds)}</strong><span>الوقت</span></div>
      </div>
      <div class="result-actions">
        <button class="btn primary" data-action="match">🔁 لعبة جديدة</button>
        <button class="btn ghost" data-action="home">الرئيسية 🏠</button>
        <button class="btn ghost" data-action="close-lesson">إنهاء</button>
      </div>
    </div>`;
    animateStars();
  }

  /* ---------- المفضلة وإعادة التعيين ---------- */
  function toggleFavorite(fr) {
    if (!fr) return;
    const idx = state.favorites.indexOf(fr);
    if (idx >= 0) {
      state.favorites.splice(idx, 1);
      toast("اتشالت من المفضلة", "info", 1600);
    } else {
      state.favorites.push(fr);
      SoundKit.pop();
      toast("⭐ اتضافت للمفضلة", "success", 1700);
    }
    save();
    renderDictResults();
    checkAchievements(true);
  }

  function resetProgress() {
    state = freshState();
    state.seenWelcome = true;
    selectedLetter = null;
    dictQuery = "";
    dictUnit = "all";
    dictFav = false;
    save();
    applyTheme();
    SoundKit.setEnabled(state.settings.sfx);
    updateTop();
    closeModal();
    showScreen("home");
    toast("تم مسح كل التقدم. بداية جديدة! 🥐", "success", 3600);
  }

  /* ---------- الأحداث ---------- */
  document.addEventListener("click", (event) => {
    const nav = event.target.closest("[data-nav]");
    if (nav) {
      event.preventDefault();
      SoundKit.click();
      showScreen(nav.dataset.nav);
      return;
    }

    const el = event.target.closest("[data-action]");
    if (!el) return;
    const action = el.dataset.action;

    switch (action) {
      case "speak": {
        const rate = el.dataset.rate != null ? parseFloat(el.dataset.rate) : null;
        speakText(el.dataset.text || "", el.dataset.lang || "fr", rate);
        if (el.classList.contains("audio-btn")) {
          el.classList.add("speaking");
          window.setTimeout(() => el.classList.remove("speaking"), 1000);
        }
        break;
      }
      case "speak-ar":
        speakText(el.dataset.text || "", "ar");
        break;
      case "start-lesson":
        startLesson(el.dataset.lesson);
        break;
      case "open-unit":
        showScreen("learn", { unit: el.dataset.unit });
        break;
      case "quick":
        SoundKit.click();
        startQuick();
        break;
      case "listen":
        SoundKit.click();
        startListen();
        break;
      case "match":
        SoundKit.click();
        startMatch();
        break;
      case "alphabet":
        SoundKit.click();
        showScreen("alphabet");
        break;
      case "next-card":
        nextCard();
        break;
      case "prev-card":
        prevCard();
        break;
      case "skip-learn":
        SoundKit.click();
        startQuiz();
        break;
      case "answer":
        answerChoice(Number(el.dataset.index));
        break;
      case "next-question":
        SoundKit.click();
        nextQuestion();
        break;
      case "check-order":
        checkOrder();
        break;
      case "order-add":
        orderAdd(el.dataset.id);
        break;
      case "order-remove":
        orderRemove(el.dataset.id);
        break;
      case "close-lesson":
        closeLesson();
        break;
      case "repeat":
        repeatSession();
        break;
      case "next-lesson":
        startLesson(el.dataset.lesson);
        break;
      case "home":
        closeLesson();
        showScreen("home");
        break;
      case "fav":
        toggleFavorite(el.dataset.fr);
        break;
      case "dict-unit":
        dictUnit = el.dataset.unit || "all";
        renderDictionary();
        break;
      case "dict-fav":
        dictFav = !dictFav;
        renderDictionary();
        break;
      case "dict-clear":
        dictQuery = "";
        {
          const input = $("#dictSearch");
          if (input) { input.value = ""; input.focus(); }
          const clear = $("#dictClear");
          if (clear) clear.style.display = "none";
        }
        renderDictResults();
        break;
      case "toggle-sfx":
        state.settings.sfx = !state.settings.sfx;
        SoundKit.setEnabled(state.settings.sfx);
        save();
        updateTop();
        if (currentScreen === "settings") renderSettings();
        toast(state.settings.sfx ? "🔊 المؤثرات شغالة" : "🔇 المؤثرات مكتومة", "info", 1700);
        if (state.settings.sfx) SoundKit.pop();
        break;
      case "toggle-autospeak":
        state.settings.autoSpeak = !state.settings.autoSpeak;
        save();
        if (currentScreen === "settings") renderSettings();
        toast(state.settings.autoSpeak ? "🔈 النطق التلقائي مفعّل" : "🔇 النطق التلقائي متوقف", "info", 1900);
        break;
      case "theme":
        state.settings.theme = el.dataset.themeValue === "light" ? "light" : "dark";
        save();
        applyTheme();
        if (currentScreen === "settings") renderSettings();
        break;
      case "test-voice": {
        const lang = el.dataset.lang || "fr";
        const refreshDiag = () => {
          if (currentScreen === "settings") window.setTimeout(renderSettings, 120);
        };
        if (lang === "ar") {
          speakText("أهلاً بيك في كرواسو! جاهز تتعلم فرنساوي؟", "ar", 0.95);
        } else {
          Voice.speakFr("Bonjour ! Bienvenue dans Croassou. C'est parti !", {
            rate: state.settings.rate,
            onend: refreshDiag,
            onerror: refreshDiag
          });
        }
        break;
      }
      case "reset-progress":
        openModal(`<h3>إعادة تعيين التقدم؟</h3>
          <p>هتمسح كل النقاط والدروس والإنجازات والمفضلة نهائياً. الخطوة دي مش هينفع ترجعها.</p>
          <div class="modal-actions">
            <button class="btn ghost" data-action="close-modal">إلغاء</button>
            <button class="btn primary" data-action="confirm-reset">مسح كل حاجة</button>
          </div>`);
        break;
      case "confirm-reset":
        resetProgress();
        break;
      case "close-modal":
        closeModal();
        break;
      case "match-tile":
        onMatchTile(el);
        break;
      case "letter":
        selectLetter(el.dataset.letter);
        break;
      case "pronounce":
        startPronounce(el.dataset.fr || "");
        break;
      case "open-setup":
        openSetup();
        break;
      case "install":
        promptInstall();
        break;
      case "force-update":
        forceUpdate(el);
        break;
      case "setup-start":
      case "setup-retry":
        SoundKit.pop();
        startSetupDownload();
        break;
      case "setup-reset":
        (async () => {
          try {
            if (window.PhononEngine) await window.PhononEngine.clearModel();
          } catch (_) { /* تجاهل */ }
          startSetupDownload();
        })();
        break;
      case "setup-skip":
        useSystemEngine("🔈 تمام، هنستخدم صوت الجهاز. تقدر تفعّل Phonon من الإعدادات.");
        break;
      case "setup-cancel":
        useSystemEngine("تم إلغاء التحميل. تقدر تكمّل بعدين من الإعدادات.");
        break;
      case "setup-done":
        closeSetup(true);
        SoundKit.win();
        /* أول تشغيل بيبقى من غير «عزل» (خيط واحد للتوليد) لحد ما الصفحة
           تتعاد. بنعيد التحميل هنا مرة واحدة عشان أول درس يبقى سريع. */
        try {
          if (!self.crossOriginIsolated && navigator.serviceWorker.controller &&
              !coiDisabled() &&
              window.PhononEngine && window.PhononEngine.isSupported() &&
              !sessionStorage.getItem("croassou_coi_v1")) {
            sessionStorage.setItem("croassou_coi_v1", "1");
            window.__croassouReloading = true;
            toast("⚡ ثانية واحدة… بنشغّل النطق السريع", "info", 1200);
            window.setTimeout(() => window.location.reload(), 700);
          }
        } catch (_) { /* تجاهل */ }
        break;
      case "setup-test":
        if (window.PhononEngine && window.PhononEngine.ready) {
          window.PhononEngine.speak("Bonjour ! Bienvenue dans Croassou. C'est parti !", { rate: state.settings.rate });
        }
        break;
      case "setup-voice":
        if (window.PhononEngine && el.dataset.voice) {
          window.PhononEngine.setVoice(el.dataset.voice);
          state.settings.phononVoice = el.dataset.voice;
          save();
          renderSetup();
          window.setTimeout(() => {
            window.PhononEngine.speak("Bonjour ! Je m'appelle " + el.dataset.voice + ".", { rate: state.settings.rate });
          }, 120);
        }
        break;
      case "tts-engine":
        if (window.PhononEngine && window.PhononEngine.ready && el.dataset.engine === "auto") {
          enablePhononEngine();
        } else if (el.dataset.engine === "system") {
          useSystemEngine("🔈 هنستخدم صوت النظام. تقدر ترجع لـ Phonon في أي وقت.");
        } else {
          enablePhononEngine();
        }
        break;
      case "audio-path":
        state.settings.audioPath = el.dataset.path || "auto";
        save();
        if (window.PhononEngine && typeof window.PhononEngine.setPlaybackMode === "function") {
          try { window.PhononEngine.setPlaybackMode(state.settings.audioPath); } catch (_) { /* تجاهل */ }
        }
        if (currentScreen === "settings") renderSettings();
        toast("تم. جرّب تنطق كلمة دلوقتي — لو لسه بيقطع غيّرها للتاني.", "info", 3000);
        break;
      case "phonon-load":
        openSetup();
        break;
      case "phonon-remove":
        openModal(`<h3>حذف موديل الصوت؟</h3>
          <p>هيتمسح ملف الصوت الفرنسي (~75 ميجا) من جهازك. تقدر تحمّله تاني في أي وقت، وهنرجع لصوت النظام مؤقتاً.</p>
          <div class="modal-actions">
            <button class="btn ghost" data-action="close-modal">إلغاء</button>
            <button class="btn primary" data-action="confirm-phonon-remove">حذف الموديل</button>
          </div>`);
        break;
      case "confirm-phonon-remove":
        closeModal();
        if (window.PhononEngine) {
          state.settings.ttsEngine = "system";
          save();
          window.PhononEngine.clearModel().then(() => {
            toast("🗑️ تم حذف الموديل. هنستخدم صوت النظام.", "info", 3000);
            if (currentScreen === "settings") renderSettings();
            else if (currentScreen === "home") renderHome();
          });
        }
        break;
      default:
        break;
    }
  });

  document.addEventListener("input", (event) => {
    if (event.target.id === "dictSearch") {
      dictQuery = event.target.value;
      const clear = $("#dictClear");
      if (clear) clear.style.display = dictQuery ? "grid" : "none";
      renderDictResults();
    } else if (event.target.id === "rateRange") {
      state.settings.rate = parseFloat(event.target.value);
      const label = $("#rateValue");
      if (label) label.textContent = state.settings.rate.toFixed(2) + "×";
      save();
    }
  });

  document.addEventListener("change", (event) => {
    if (event.target.id === "voiceSelect") {
      state.settings.voice = event.target.value;
      save();
      Voice.speakFr("Bonjour, bienvenue dans Croassou !", { rate: state.settings.rate });
      toast("تم اختيار الصوت ✅", "success", 1600);
    } else if (event.target.id === "phononVoiceSelect") {
      const name = event.target.value;
      state.settings.phononVoice = name;
      save();
      if (window.PhononEngine) {
        window.PhononEngine.setVoice(name);
        window.PhononEngine.speak("Bonjour ! Je m'appelle " + name + ".", { rate: state.settings.rate });
      }
      toast("🎙️ تم اختيار صوت " + name, "success", 1800);
    }
  });

  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && setupOpen()) {
      const s = window.PhononEngine ? window.PhononEngine.getStatus() : null;
      if (s && (s.state === "loading" || s.state === "checking" || s.state === "starting")) return;
      if (s && s.state === "ready") closeSetup(true);
      else useSystemEngine("");
      return;
    }
    if ((event.key === "Enter" || event.key === " ") && event.target instanceof Element) {
      const roleButton = event.target.closest('[role="button"][data-action]');
      if (roleButton) {
        event.preventDefault();
        roleButton.click();
        return;
      }
    }
    const modalLayer = $("#modalLayer");
    if (modalLayer && !modalLayer.hidden) {
      if (event.key === "Escape") closeModal();
      return;
    }
    const layer = $("#lessonLayer");
    if (!layer || layer.hidden) return;
    if (event.key === "Escape") {
      closeLesson();
      return;
    }
    if (session.phase === "quiz" && !session.locked) {
      const n = parseInt(event.key, 10);
      if (n >= 1 && n <= 4) {
        const btn = document.querySelector(`.option-btn[data-index="${n - 1}"]`);
        if (btn) { event.preventDefault(); btn.click(); }
      }
    }
    if (event.key === "Enter" && session.locked) {
      const next = document.querySelector('[data-action="next-question"]');
      if (next) { event.preventDefault(); next.click(); }
    }
  });

  const soundToggle = $("#soundToggle");
  if (soundToggle) {
    soundToggle.addEventListener("click", () => {
      state.settings.sfx = !state.settings.sfx;
      SoundKit.setEnabled(state.settings.sfx);
      save();
      updateTop();
      if (state.settings.sfx) SoundKit.pop();
      if (currentScreen === "settings") renderSettings();
    });
  }

  const themeToggle = $("#themeToggle");
  if (themeToggle) {
    themeToggle.addEventListener("click", () => {
      state.settings.theme = state.settings.theme === "light" ? "dark" : "light";
      save();
      applyTheme();
      if (currentScreen === "settings") renderSettings();
    });
  }

  const lessonClose = $("#lessonClose");
  if (lessonClose) lessonClose.addEventListener("click", closeLesson);

  const modalLayer = $("#modalLayer");
  if (modalLayer) {
    modalLayer.addEventListener("click", (event) => {
      if (event.target === modalLayer) closeModal();
    });
  }

  // بنفتح مسار الصوت مع كل لمسة: بعض المتصفحات بتقفله تاني بعد
  // ما التطبيق يتخفى أو الجهاز يرجع من وضع الخمول.
  document.addEventListener("pointerdown", () => {
    SoundKit.ensure();
    if (window.PhononEngine && typeof window.PhononEngine.prime === "function") {
      try { window.PhononEngine.prime(); } catch (_) { /* تجاهل */ }
    }
  });

  document.addEventListener("visibilitychange", () => {
    if (document.hidden) return;
    if (window.PhononEngine && typeof window.PhononEngine.prime === "function") {
      try { window.PhononEngine.prime(); } catch (_) { /* تجاهل */ }
    }
    // كل مرة التطبيق يرجع للواجهة، اسأل عن نسخة جديدة من الـ Service Worker.
    try {
      if (navigator.serviceWorker && navigator.serviceWorker.getRegistration) {
        navigator.serviceWorker.getRegistration()
          .then((reg) => { if (reg) reg.update(); })
          .catch(() => { /* تجاهل */ });
      }
    } catch (_) { /* تجاهل */ }
  });

  /* هل عطّلنا «العزل بين الأصول» على الجهاز ده؟ (بنعمله لو ثبت إنه
     بيكسر تشغيل الـ Web Workers). العلامة في الكاش عشان الـ Service
     Worker يقدر يقراها قبل ما يحط الترويسات. */
  const COI_FLAG_KEY = "./__coi_off__";
  function coiDisabled() {
    try { return localStorage.getItem("croassou_coi_off") === "1"; } catch (_) { return false; }
  }
  async function markCoIDisabled() {
    try { localStorage.setItem("croassou_coi_off", "1"); } catch (_) { /* تجاهل */ }
    try {
      const cache = await caches.open("coi-flag");
      await cache.put(COI_FLAG_KEY, new Response("1"));
    } catch (_) { /* تجاهل */ }
  }

  /* إصلاح ذاتي أخير: لو المحرّك وقف وهو بيشغّل «العامل» والصفحة معزولة،
     نعطّل العزل ونعيد التحميل مرة واحدة بدل ما نعرض شاشة خطأ مالها لازمة.
     (ده بيغطّي أي جهاز الاختبار بتاعه ما التقطش المشكلة بدري.) */
  function healIsolation(s) {
    try {
      if (!s || s.state !== "error") return false;
      if (!self.crossOriginIsolated) return false;
      const msg = String(s.error || "");
      if (!/worker failed|could not start|SecurityError/i.test(msg)) return false;
      if (sessionStorage.getItem("croassou_coi_heal")) return false;
      sessionStorage.setItem("croassou_coi_heal", "1");
      window.__croassouReloading = true;
      markCoIDisabled().then(() => window.location.reload(), () => window.location.reload());
      return true;
    } catch (_) { return false; }
  }

  /* نفس الفكرة بس لما العلامة موجودة والعزل لسه مفعّل: معناها إن نسخة
     الـ Service Worker على الجهاز قديمة. بنجبر تحديثها ونعيد التحميل مرة. */
  function syncServiceWorker() {
    try {
      if (!navigator.serviceWorker || !navigator.serviceWorker.getRegistration) return;
      navigator.serviceWorker.getRegistration()
        .then((reg) => (reg ? reg.update() : null))
        .catch(() => { /* تجاهل */ });
    } catch (_) { /* تجاهل */ }
  }

  /* ---------- التشغيل ---------- */
  function init() {
    ensureDaily();
    if (!Array.isArray(state.stats.alphabet)) state.stats.alphabet = [];
    if (!Array.isArray(state.stats.pronounced)) state.stats.pronounced = [];
    applyTheme();
    Voice.init();
    initInstall();
    SoundKit.setEnabled(state.settings.sfx);

    /* ترحيل v1.9: بقى WebAudio هو المسار الافتراضي (الوسائط كانت بتقطع
       على سامسونج). بنصفّر أي اختيار قديم لـ«الوسائط» مرة واحدة عشان
       المستخدم يبدأ على المسار الشغّال. */
    try {
      if (!localStorage.getItem("croassou_audio_v19")) {
        state.settings.audioPath = "auto";
        localStorage.setItem("croassou_audio_v19", "1");
        save();
      }
    } catch (_) { /* تجاهل */ }

    /* Phonon: تهيئة المحرّك وربط حالة التحميل بالواجهة */
    const phonon = window.PhononEngine;
    if (phonon) {
      phonon.setVoice(state.settings.phononVoice || "Noémie");
      phonon.setEnabled(state.settings.ttsEngine !== "system");
      if (typeof phonon.setPlaybackMode === "function") {
        phonon.setPlaybackMode(state.settings.audioPath || "auto");
      }
      phonon.onChange((s) => {
        /* لو المحرّك وقع بسبب العزل، نصلّح ونعيد التحميل بدل شاشة الخطأ. */
        if (healIsolation(s)) {
          healingAudio = true;
          if (setupOpen()) renderSetup();
          else toast("🔧 بنظبّط إعدادات الصوت… ثانية", "info", 3000);
          return;
        }
        if (setupOpen()) {
          if (s.state !== lastSetupState) {
            lastSetupState = s.state;
            renderSetup();
          } else {
            updateSetupProgress(s);
          }
        }
        if (s.state === "ready") {
          if (currentScreen === "home") renderHome();
          else if (currentScreen === "settings") renderSettings();
        }
      });

      // لو الموديل محفوظ من قبل، شغّله في الخلفية من غير ما نزعج المستخدم.
      if (state.settings.ttsEngine !== "system" && state.settings.setupDone && phonon.isSupported()) {
        phonon.cachedBytes().then((info) => {
          if (info.complete) phonon.init().catch(() => { /* تجاهل — الصوت الاحتياطي شغال */ });
        }).catch(() => { /* تجاهل */ });
      }
    }

    updateTop();
    checkAchievements(false);
    showScreen("home");

    if (phonon && !state.settings.setupDone) {
      window.setTimeout(() => openSetup(), 650);
    }

    Voice.onVoices(() => {
      if (currentScreen === "settings") renderSettings();
      else if (currentScreen === "home" && Voice.hasFrench()) renderHome();
    });

    if (!state.seenWelcome) {
      state.seenWelcome = true;
      save();
      window.setTimeout(() => {
        toast("👋 أهلاً بيك في كرواسو! اضغط على أي كلمة فرنسية تسمع نطقها.", "gold", 5200);
      }, 900);
    }

    if (window.console && console.info) console.info("[croassou] v" + APP_VERSION);

    if ("serviceWorker" in navigator && /^https?:$/.test(window.location.protocol)) {
      const wasControlled = !!navigator.serviceWorker.controller;
      window.addEventListener("load", () => {
        /* updateViaCache: "none" بيمنع المتصفح من استخدام نسخة sw.js قديمة
           من كاش HTTP — وده كان بيخلي التحديثات متوصلش للموبايل. */
        navigator.serviceWorker.register("sw.js", { updateViaCache: "none" })
          .then((reg) => { try { reg.update(); } catch (_) { /* تجاهل */ } })
          .catch(() => { /* تجاهل */ });
      });
      navigator.serviceWorker.addEventListener("controllerchange", () => {
        if (!wasControlled || window.__croassouReloading) return;
        // مانعملش reload وسط تحميل الموديل (75 ميجا) — هياخد التحديث بعدين.
        try {
          const st = window.PhononEngine && window.PhononEngine.getStatus();
          if (st && (st.state === "loading" || st.state === "starting")) return;
        } catch (_) { /* تجاهل */ }
        window.__croassouReloading = true;
        window.location.reload();
      });

      /* تفعيل «العزل بين الأصول» عشان Phonon يستخدم 3 خيوط بدل خيط واحد
         (توليد أسرع 2-3 مرات). الترويسات بتيجي من الـ Service Worker،
         فأول زيارة الصفحة بتكون مش معزولة — محتاجة إعادة تحميل واحدة
         بعد ما الـ SW يسيطر. بنعملها مرة واحدة في الجلسة بس. */
      const ensureIsolation = () => {
        try {
          if (coiDisabled()) return; // الجهاز ده العزل بيكسر الصوت عنده
          if (self.crossOriginIsolated) return;
          if (!navigator.serviceWorker.controller) return;
          if (!window.PhononEngine || !window.PhononEngine.isSupported()) return;
          if (!state.settings.setupDone) return; // مانقاطعش شاشة التجهيز
          const layer = document.getElementById("setupLayer");
          if (layer && !layer.hidden) return; // مانقاطعش تحميل الموديل
          const st = window.PhononEngine.getStatus();
          if (st && (st.state === "checking" || st.state === "loading" || st.state === "starting")) return;
          if (sessionStorage.getItem("croassou_coi_v1")) return;
          sessionStorage.setItem("croassou_coi_v1", "1");
          window.__croassouReloading = true;
          window.location.reload();
        } catch (_) { /* تجاهل */ }
      };

      /* في بعض نسخ Chromium، الصفحة المعزولة (اللي ترويساتها بتيجي من
         الـ Service Worker) بترفض تشغيل الـ Worker من رابط — وده كان
         بيوقف محرّك الصوت بعد ما نفعّلنا العزل. بنختبر بنفس الملف اللي
         المحرّك بيشغّله فعلاً (module worker) — أي حاجة تانية مش دليل.
         لو فشل: بنكتب علامة للـ SW إنه يبطل يحط ترويسات العزل، وبنعيد
         التحميل مرة واحدة. النطق يفضل شغال بخيط واحد بدل ما يقف. */
      const probeIsolation = () => {
        try {
          if (!self.crossOriginIsolated) return;
          if (sessionStorage.getItem("croassou_coi_probe")) return;
          // مانقطعش تحميل موديل شغّال بإعادة تحميل الصفحة.
          const st = window.PhononEngine && window.PhononEngine.getStatus();
          if (st && (st.state === "checking" || st.state === "loading" || st.state === "starting")) return;
          sessionStorage.setItem("croassou_coi_probe", "1");
          // العلامة موجودة بس العزل لسه شغال: نسخة الـ SW على الجهاز قديمة.
          // بنجبر تحديثها ونعيد التحميل مرة واحدة بس.
          if (coiDisabled()) {
            if (!sessionStorage.getItem("croassou_coi_sync")) {
              sessionStorage.setItem("croassou_coi_sync", "1");
              window.__croassouReloading = true;
              syncServiceWorker();
              window.setTimeout(() => window.location.reload(), 900);
            }
            return;
          }
          let done = false;
          const ok = () => {
            if (done) return;
            done = true;
            window.clearTimeout(timer);
            try { worker.terminate(); } catch (_) { /* تجاهل */ }
          };
          const fail = () => {
            if (done) return;
            done = true;
            window.clearTimeout(timer);
            try { window.__croassouReloading = true; } catch (_) { /* تجاهل */ }
            markCoIDisabled().then(() => window.location.reload(), () => window.location.reload());
          };
          const timer = window.setTimeout(ok, 5000);
          let worker;
          try {
            worker = new Worker(new URL("vendor/phonon/worker.js", window.location.href).href, { type: "module" });
            worker.onerror = fail;
            worker.onmessage = ok; // مش متوقع رد، لكن لو وصل يبقى شغال
          } catch (_) {
            fail();
            return;
          }
        } catch (_) { /* تجاهل */ }
      };

      navigator.serviceWorker.ready
        .then(() => {
          window.setTimeout(ensureIsolation, 1200);
          window.setTimeout(probeIsolation, 1600);
        })
        .catch(() => { /* تجاهل */ });
    }
  }

  init();
})();
