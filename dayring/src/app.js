import {
  ACHIEVEMENTS,
  BUD_RADIUS,
  LENS_RADIUS,
  LEVELS,
  MIRROR_HALF_LENGTH,
  PORTAL_RADIUS,
  RING_RADII,
  SNAP_DEG,
  SNAP_STEPS,
  createGame,
  dailyLevel,
  dateKey,
  getHintStep,
  resetGame,
  rotateRing,
  sanitizeSave,
  starsFor,
  traceBeam,
  undoMove,
  achievementState,
} from "./engine.js";
import { audio } from "./audio.js";
import { applyTranslations, getLang, levelCopy, setLang, t } from "./i18n.js";

const TAU = Math.PI * 2;
const DEG = Math.PI / 180;
const SAVE_KEY = "zhouhuan.save.v1";
const LEGACY_SAVE_KEY = "dayring.save.v1";
const SYSTEM_REDUCED_MOTION =
  window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches ?? false;

const canvas = document.querySelector("#stage");
const ctx = canvas?.getContext?.("2d", { alpha: true }) ?? null;
const gameTop = document.querySelector("#game-top");
const hud = document.querySelector("#hud");
const story = document.querySelector("#story");
const controls = document.querySelector("#controls");
const titleScreen = document.querySelector("#title-screen");
const selectScreen = document.querySelector("#select-screen");
const introScreen = document.querySelector("#intro-screen");
const winScreen = document.querySelector("#win-screen");
const pauseScreen = document.querySelector("#pause-screen");
const settingsScreen = document.querySelector("#settings-screen");
const fatalScreen = document.querySelector("#fatal-screen");
const levelGrid = document.querySelector("#level-grid");
const toastEl = document.querySelector("#toast");
const srLive = document.querySelector("#sr-live");
const levelEyebrow = document.querySelector("#level-eyebrow");
const levelTitle = document.querySelector("#level-title");
const litCount = document.querySelector("#lit-count");
const budCount = document.querySelector("#bud-count");
const moveCount = document.querySelector("#move-count");
const parCount = document.querySelector("#par-count");
const storySubtitle = document.querySelector("#story-subtitle");
const storyHint = document.querySelector("#story-hint");
const playLabel = document.querySelector("#play-label");
const soundIcon = document.querySelector("#sound-icon");
const soundButton = document.querySelector("#sound");
const dailyNote = document.querySelector("#daily-note");
const resetSaveButton = document.querySelector("#reset-save");
const winKicker = document.querySelector("#win-kicker");
const winTitle = document.querySelector("#win-title");
const winStars = document.querySelector("#win-stars");
const winCopy = document.querySelector("#win-copy");
const winMoves = document.querySelector("#win-moves");
const winPar = document.querySelector("#win-par");
const winNext = document.querySelector("#win-next");
const winNextLabel = document.querySelector("#win-next-label");
const settingSound = document.querySelector("#setting-sound");
const settingHaptics = document.querySelector("#setting-haptics");
const settingMotion = document.querySelector("#setting-motion");
const settingSoundValue = document.querySelector("#setting-sound-value");
const settingHapticsValue = document.querySelector("#setting-haptics-value");
const settingMotionValue = document.querySelector("#setting-motion-value");
const settingsStats = document.querySelector("#settings-stats");
const achievementList = document.querySelector("#achievement-list");
const exportSaveButton = document.querySelector("#export-save");
const importSaveButton = document.querySelector("#import-save");
const importFile = document.querySelector("#import-file");
const langZh = document.querySelector("#lang-zh");
const langEn = document.querySelector("#lang-en");
const installButton = document.querySelector("#install-button");
const installLabel = document.querySelector("#install-label");
const offlineState = document.querySelector("#offline-state");
const pauseButton = document.querySelector("#pause");
const updateBanner = document.querySelector("#update-banner");
const updateReload = document.querySelector("#update-reload");
const storageState = document.querySelector("#storage-state");
const fatalKicker = document.querySelector("#fatal-kicker");
const fatalTitle = document.querySelector("#fatal-title");
const fatalCopy = document.querySelector("#fatal-copy");
const fatalReload = document.querySelector("#fatal-reload");

let save = loadSave();
setLang(save.lang);
let game = null;
let currentLevel = null;
let mode = "campaign";
let screen = "title";
let settingsReturn = "title";
let activeRing = -1;
let hoverRing = -1;
let hintRing = -1;
let hintTimer = 0;
let pointerState = null;
let toastTimer = 0;
let solvedAt = 0;
let winTimer = 0;
let resetSaveTimer = 0;
let sessionTimer = 0;
let currentDailyKey = "";
let nowSeconds = 0;
let layout = { width: 0, height: 0, cx: 0, cy: 0, radius: 0 };
let traceCache = null;
let traceKey = "";
let needsDraw = true;
let lastDrawAt = 0;
let rafId = 0;
let installPrompt = null;
let updateWorker = null;
let reloadingForUpdate = false;
let hadServiceWorker = false;
let persistentStorage = null;
let wakeLock = null;
let historyGuardPushed = false;
let handlingHistory = false;
let storageWarningShown = false;
let fatalVisible = false;
const litTimes = new Map();

const ringTints = [
  ["rgba(196, 128, 103, 0.22)", "rgba(214, 158, 126, 0.38)"],
  ["rgba(119, 166, 147, 0.19)", "rgba(154, 202, 175, 0.34)"],
  ["rgba(212, 179, 113, 0.17)", "rgba(232, 196, 129, 0.34)"],
];

const paperMarks = makePaperMarks(83);

function loadSave() {
  try {
    const raw =
      localStorage.getItem(SAVE_KEY) ?? localStorage.getItem(LEGACY_SAVE_KEY);
    if (raw && !localStorage.getItem(SAVE_KEY)) {
      localStorage.setItem(SAVE_KEY, raw);
    }
    const clean = sanitizeSave(raw ? JSON.parse(raw) : null);
    if (clean.current) {
      if (clean.current.kind === "daily" && clean.current.dailyKey !== dateKey()) {
        clean.current = null;
      } else if (
        clean.current.kind === "campaign" &&
        clean.completed[clean.current.levelId]
      ) {
        clean.current = null;
      }
    }
    return clean;
  } catch {
    return sanitizeSave(null);
  }
}

function writeSave() {
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify(save));
    return true;
  } catch {
    if (!storageWarningShown) {
      storageWarningShown = true;
      showToast(t("toast.storageBlocked"), 4200);
    }
    return false;
  }
}

function reduceMotion() {
  return SYSTEM_REDUCED_MOTION || save.motion === false;
}

function moveUnit() {
  return t("unit.moves");
}

function invalidateTrace() {
  traceCache = null;
  traceKey = "";
  needsDraw = true;
}

function getTrace() {
  if (!game) return null;
  const key = `${game.level.id}|${game.rotations.join(",")}`;
  if (!traceCache || key !== traceKey) {
    traceCache = traceBeam(game);
    traceKey = key;
  }
  return traceCache;
}

function sessionSnapshot() {
  if (!game || game.status !== "playing") return null;
  return {
    levelId: game.level.id,
    kind: mode,
    dailyKey: mode === "daily" ? currentDailyKey : "",
    rotations: [...game.rotations],
    moves: game.moves,
  };
}

function persistSession() {
  if (!game || game.status !== "playing") return;
  save.current = sessionSnapshot();
  writeSave();
}

function schedulePersist() {
  window.clearTimeout(sessionTimer);
  sessionTimer = window.setTimeout(persistSession, 140);
}

function makePaperMarks(count) {
  let seed = 117;
  const values = [];
  const random = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  for (let i = 0; i < count; i += 1) {
    values.push({
      angle: random() * TAU,
      radius: 0.08 + random() * 0.86,
      length: 0.003 + random() * 0.018,
      alpha: 0.025 + random() * 0.065,
      rotation: random() * TAU,
    });
  }
  return values;
}

function polar(angleDeg, radius) {
  const angle = angleDeg * DEG;
  return { x: Math.cos(angle) * radius, y: Math.sin(angle) * radius };
}

function showToast(message, duration = 2500) {
  toastEl.textContent = message;
  srLive.textContent = message;
  toastEl.classList.add("is-visible");
  window.clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => {
    toastEl.classList.remove("is-visible");
  }, duration);
}

function vibrate(pattern) {
  if (!save.haptics || !navigator.vibrate) return;
  try {
    navigator.vibrate(pattern);
  } catch {
    // Haptics are optional.
  }
}

function setSoundUI() {
  soundIcon.textContent = save.sound ? "♪" : "∅";
  soundButton.setAttribute(
    "aria-label",
    save.sound ? t("controls.soundOn") : t("controls.soundOff"),
  );
  soundButton.setAttribute("aria-pressed", String(save.sound));
}

function hideAllScreens() {
  titleScreen.hidden = true;
  selectScreen.hidden = true;
  introScreen.hidden = true;
  winScreen.hidden = true;
  pauseScreen.hidden = true;
  settingsScreen.hidden = true;
  fatalScreen.hidden = true;
  needsDraw = true;
}

function setGameChrome(visible) {
  gameTop.hidden = !visible;
  hud.hidden = !visible;
  story.hidden = !visible;
  controls.hidden = !visible;
}

function levelText(level) {
  if (level.daily) {
    return {
      title: t("daily.title"),
      subtitle: t("daily.subtitle"),
      hint: t("daily.hint"),
    };
  }
  return levelCopy(level);
}

function updateChrome(level, trace) {
  if (!level) return;
  const copy = levelText(level);
  levelEyebrow.textContent =
    mode === "daily"
      ? t("level.dailyEyebrow", { date: currentDailyKey })
      : t("level.eyebrowChapter", {
          chapter: (level.chapter ?? 0) + 1,
          number: String(level.number).padStart(2, "0"),
        });
  levelTitle.textContent = copy.title;
  litCount.textContent = trace?.litCount ?? 0;
  budCount.textContent = trace?.totalBuds ?? 0;
  moveCount.textContent = game?.moves ?? 0;
  parCount.textContent = level.par ?? 0;
  storySubtitle.textContent = copy.subtitle;
  storyHint.textContent = copy.hint || t("daily.hint");
  canvas.setAttribute(
    "aria-label",
    `${copy.title} — ${t("aria.lit", {
      lit: trace?.litCount ?? 0,
      total: trace?.totalBuds ?? 0,
    })}`,
  );
}

function refreshGame(feedback = null) {
  if (!game) return;
  const trace = getTrace();
  const newlyLit = [];
  for (const index of trace.litBuds) {
    if (!litTimes.has(index)) {
      litTimes.set(index, performance.now());
      newlyLit.push(index);
      audio.bloom(index);
    }
  }
  if (newlyLit.length > 0) {
    vibrate(14);
    srLive.textContent = t("aria.lit", {
      lit: trace.litCount,
      total: trace.totalBuds,
    });
  }
  updateChrome(game.level, trace);
  if (trace.solved && game.status === "solved" && solvedAt === 0) {
    finishLevel();
  }
  needsDraw = true;
  return { trace, feedback };
}

function focusSoon(element) {
  if (!element) return;
  window.requestAnimationFrame(() => element.focus({ preventScroll: true }));
}

function pushHistoryGuard() {
  if (handlingHistory || historyGuardPushed || screen === "title" || screen === "fatal") {
    return;
  }
  try {
    history.pushState({ zhouhuan: true }, "");
    historyGuardPushed = true;
  } catch {
    // History is an enhancement for hardware/browser back buttons.
  }
}

function onHistoryBack() {
  historyGuardPushed = false;
  if (screen === "title" || screen === "fatal") return;
  handlingHistory = true;
  try {
    if (screen === "settings") closeSettings();
    else if (screen === "pause") showTitle();
    else if (screen === "game") showPause();
    else if (screen === "select" || screen === "intro" || screen === "win") {
      showSelect();
    }
  } finally {
    handlingHistory = false;
  }
  pushHistoryGuard();
}

async function updatePersistentStorage() {
  if (!storageState) return;
  if (!navigator.storage?.persisted) {
    persistentStorage = false;
    updateStorageLabel();
    return;
  }
  try {
    persistentStorage = await navigator.storage.persisted();
    if (!persistentStorage && navigator.storage.persist) {
      persistentStorage = await navigator.storage.persist();
    }
  } catch {
    persistentStorage = false;
  }
  updateStorageLabel();
}

function updateStorageLabel() {
  if (!storageState) return;
  storageState.textContent = t(
    persistentStorage === null
      ? "settings.storageChecking"
      : persistentStorage
        ? "settings.storageProtected"
        : "settings.storageBrowser",
  );
}

async function requestWakeLock() {
  if (!("wakeLock" in navigator) || screen !== "game" || document.hidden) return;
  if (wakeLock) return;
  try {
    wakeLock = await navigator.wakeLock.request("screen");
    wakeLock.addEventListener?.("release", () => {
      wakeLock = null;
    });
  } catch {
    wakeLock = null;
  }
}

function releaseWakeLock() {
  try {
    wakeLock?.release?.();
  } catch {
    // Wake lock is optional.
  }
  wakeLock = null;
}

function showFatal(kind = "runtime") {
  if (fatalVisible) return;
  fatalVisible = true;
  persistSession();
  hideAllScreens();
  setGameChrome(false);
  fatalKicker.textContent =
    kind === "canvas" ? "CANVAS UNAVAILABLE" : "UNEXPECTED ERROR";
  fatalTitle.textContent = t(
    kind === "canvas" ? "fatal.title" : "fatal.runtimeTitle",
  );
  fatalCopy.textContent = t(
    kind === "canvas" ? "fatal.copy" : "fatal.runtimeCopy",
  );
  fatalReload.textContent = t("fatal.reload");
  fatalScreen.hidden = false;
  screen = "fatal";
  releaseWakeLock();
}

function startLevel(level, kind = "campaign", resume = null) {
  if (!level) return;
  window.clearTimeout(winTimer);
  window.clearTimeout(hintTimer);
  hideAllScreens();
  currentLevel = level;
  currentDailyKey =
    kind === "daily" ? resume?.dailyKey || dateKey() : "";
  mode = kind;
  game = createGame(level, {
    rotations: Array.isArray(resume?.rotations) ? resume.rotations : undefined,
  });
  if (resume && Number.isFinite(resume.moves)) {
    game.moves = Math.max(0, Math.trunc(resume.moves));
  } else {
    save.stats.plays += 1;
  }
  activeRing = -1;
  hoverRing = -1;
  hintRing = -1;
  pointerState = null;
  solvedAt = 0;
  litTimes.clear();
  invalidateTrace();
  setGameChrome(true);
  screen = "game";
  pushHistoryGuard();
  requestWakeLock();
  audio.ambientStart();
  const initialTrace = getTrace();
  for (const index of initialTrace.litBuds) {
    litTimes.set(index, performance.now());
  }
  updateChrome(level, initialTrace);
  schedulePersist();

  if (
    kind === "campaign" &&
    level.number === 1 &&
    !save.tutorialSeen &&
    !resume
  ) {
    openIntro();
  } else {
    if (resume) {
      showToast(t("toast.resume", { number: level.number }), 1400);
    }
    focusSoon(canvas);
  }
}

function openIntro() {
  screen = "intro";
  hideAllScreens();
  introScreen.hidden = false;
  setGameChrome(false);
  focusSoon(document.querySelector("#intro-start"));
}

function closeIntro() {
  if (!save.tutorialSeen) {
    save.tutorialSeen = true;
    writeSave();
  }
  hideAllScreens();
  setGameChrome(true);
  screen = "game";
  pushHistoryGuard();
  requestWakeLock();
  updateChrome(game.level, getTrace());
  audio.enable();
  focusSoon(canvas);
}

function showTitle() {
  persistSession();
  audio.ambientStop();
  releaseWakeLock();
  window.clearTimeout(winTimer);
  hideAllScreens();
  setGameChrome(false);
  titleScreen.hidden = false;
  screen = "title";
  historyGuardPushed = false;
  try {
    history.replaceState({ zhouhuan: true, title: true }, "");
  } catch {
    // History is optional outside a normal browser tab.
  }
  game = null;
  currentLevel = null;
  invalidateTrace();
  playLabel.textContent = save.current ? t("title.continue") : t("title.play");
  setSoundUI();
  focusSoon(document.querySelector("#play"));
}

function showSelect() {
  persistSession();
  audio.ambientStop();
  releaseWakeLock();
  window.clearTimeout(winTimer);
  hideAllScreens();
  setGameChrome(false);
  renderGrid();
  selectScreen.hidden = false;
  screen = "select";
  pushHistoryGuard();
  setSoundUI();
  focusSoon(document.querySelector("#select-back"));
}

function renderGrid() {
  levelGrid.replaceChildren();
  let chapter = -1;
  for (const level of LEVELS) {
    if (level.chapter !== chapter) {
      chapter = level.chapter;
      const heading = document.createElement("h3");
      heading.className = "chapter-heading";
      heading.textContent = t(`chapter.${chapter + 1}`);
      levelGrid.append(heading);
    }
    const unlocked = level.number <= save.unlocked || save.completed[level.id];
    const stars = save.stars[level.id] ?? 0;
    const copy = levelCopy(level);
    const button = document.createElement("button");
    button.type = "button";
    button.className = "level-card";
    button.disabled = !unlocked;
    button.setAttribute(
      "aria-label",
      unlocked
        ? t("level.starsAria", { title: copy.title, stars })
        : t("level.lockedAria", { title: copy.title }),
    );
    button.innerHTML = `
      <span class="level-card__top">
        <span class="level-card__number">${String(level.number).padStart(2, "0")}</span>
        <span class="level-card__stars" aria-hidden="true">${starMarkup(stars)}</span>
      </span>
      <span class="level-card__title">${copy.title}</span>
      <span class="level-card__label">${
        !unlocked
          ? t("select.locked")
          : save.completed[level.id]
            ? t("select.replay")
            : t("select.play")
      }</span>
    `;
    button.addEventListener("click", () => {
      audio.enable();
      audio.click();
      startLevel(level);
    });
    levelGrid.append(button);
  }

  const today = save.daily[dateKey()];
  const best = save.bestDaily[dateKey()];
  const done = today
    ? t("select.dailyDone", {
        moves: today.moves,
        stars: today.stars,
      })
    : t("select.dailyNew");
  dailyNote.textContent =
    today && best ? `${done} · ${t("select.dailyBest", { moves: best.moves })}` : done;
}

function starMarkup(stars) {
  return Array.from({ length: 3 }, (_, index) => {
    return `<span class="${index < stars ? "" : "dim"}">★</span>`;
  }).join("");
}

function restoreSession() {
  const current = save.current;
  if (!current || !Array.isArray(current.rotations)) return false;
  if (current.kind === "daily") {
    if (current.dailyKey !== dateKey()) return false;
    const daily = dailyLevel(current.dailyKey);
    const probe = createGame(daily, { rotations: current.rotations });
    if (traceBeam(probe).solved) return false;
    startLevel(daily, "daily", current);
    return true;
  }
  const level = LEVELS.find((item) => item.id === current.levelId);
  if (!level || level.number > save.unlocked || save.completed[level.id]) return false;
  const probe = createGame(level, { rotations: current.rotations });
  if (traceBeam(probe).solved) return false;
  startLevel(level, "campaign", current);
  return true;
}

function continueGame() {
  audio.enable();
  audio.click();
  if (restoreSession()) return;
  const next =
    LEVELS.find((level) => level.number <= save.unlocked && !save.completed[level.id]) ??
    LEVELS[Math.min(save.unlocked - 1, LEVELS.length - 1)];
  startLevel(next);
}

function startDaily() {
  audio.enable();
  audio.click();
  const key = dateKey();
  const level = dailyLevel(key);
  const resume =
    save.current?.kind === "daily" && save.current.dailyKey === key
      ? save.current
      : null;
  startLevel(level, "daily", resume);
}

function finishLevel() {
  if (!game || solvedAt > 0) return;
  solvedAt = performance.now();
  const stars = starsFor(game.moves, game.level.par);
  audio.win();
  vibrate([25, 40, 25]);
  save.current = null;
  if (mode === "daily") {
    save.daily[currentDailyKey] = { moves: game.moves, stars };
    save.stats.daily += 1;
    const best = save.bestDaily[currentDailyKey];
    if (!best || game.moves < best.moves) {
      save.bestDaily[currentDailyKey] = { moves: game.moves, stars };
    }
  } else {
    const id = game.level.id;
    save.completed[id] = true;
    save.stars[id] = Math.max(save.stars[id] ?? 0, stars);
    save.unlocked = Math.max(
      save.unlocked,
      Math.min(LEVELS.length, game.level.number + 1),
    );
  }
  writeSave();
  window.clearTimeout(winTimer);
  winTimer = window.setTimeout(showWin, reduceMotion() ? 120 : 650);
}

function showWin() {
  if (!game) return;
  const stars = starsFor(game.moves, game.level.par);
  const isFinal = mode === "campaign" && game.level.number >= LEVELS.length;
  const copy = levelText(game.level);
  hideAllScreens();
  winScreen.hidden = false;
  setGameChrome(true);
  controls.hidden = true;
  screen = "win";
  releaseWakeLock();
  pushHistoryGuard();
  winKicker.textContent = mode === "daily"
    ? t("win.daily")
    : isFinal
      ? t("win.final")
      : t("win.scene");
  winTitle.textContent = mode === "daily"
    ? t("win.today")
    : isFinal
      ? t("win.full")
      : t("win.bloom");
  winCopy.textContent = mode === "daily"
    ? t("win.dailyCopy")
    : isFinal
      ? t("win.finalCopy")
      : copy.subtitle;
  winMoves.textContent = `${game.moves} ${moveUnit()}`;
  winPar.textContent = `${game.level.par} ${moveUnit()}`;
  winStars.innerHTML = Array.from({ length: 3 }, (_, index) => {
    return `<span class="star ${index < stars ? "" : "dim"}" style="animation-delay:${index * 90}ms">★</span>`;
  }).join("");
  winStars.setAttribute(
    "aria-label",
    `${t("win.rating")}: ${t("common.stars", { count: stars })}`,
  );
  winNextLabel.textContent = mode === "daily"
    ? t("win.replay")
    : isFinal
      ? t("win.select")
      : t("win.next");
  focusSoon(winNext);
  needsDraw = true;
}

function leaveWin() {
  winScreen.hidden = true;
  if (screen === "win") {
    screen = "game";
    setGameChrome(true);
  }
}

function nextLevel() {
  leaveWin();
  if (mode === "daily") {
    startDaily();
    return;
  }
  const next = LEVELS.find((level) => level.number === game.level.number + 1);
  if (next) {
    startLevel(next);
  } else {
    showSelect();
  }
}

function replayLevel() {
  leaveWin();
  startLevel(currentLevel, mode);
}

function resetCurrent() {
  if (!game) return;
  resetGame(game);
  litTimes.clear();
  solvedAt = 0;
  hintRing = -1;
  activeRing = -1;
  pointerState = null;
  window.clearTimeout(winTimer);
  invalidateTrace();
  audio.click();
  updateChrome(game.level, getTrace());
  persistSession();
  showToast(t("toast.reset"));
}

function undo() {
  if (!game || game.status !== "playing") return;
  const result = undoMove(game);
  if (!result.ok) {
    showToast(t("toast.undoEmpty"));
    return;
  }
  save.stats.undos += 1;
  hintRing = -1;
  invalidateTrace();
  refreshGame();
  persistSession();
  audio.rotate(result.ringIndex, -Math.sign(result.steps || 1));
  showToast(t("toast.undo"), 1400);
}

function hint() {
  if (!game || game.status !== "playing") return;
  const result = getHintStep(game);
  if (!result.ok) {
    showToast(t("toast.solved"));
    return;
  }
  hintRing = result.ringIndex;
  save.stats.hints += 1;
  writeSave();
  const direction =
    result.steps > 0 ? t("direction.clockwise") : t("direction.counter");
  showToast(
    t("toast.hint", { ring: hintRing + 1, direction }),
    3000,
  );
  window.clearTimeout(hintTimer);
  hintTimer = window.setTimeout(() => {
    hintRing = -1;
    needsDraw = true;
  }, 2600);
  audio.click();
  needsDraw = true;
}

function goBack() {
  if (screen === "game") showPause();
  else if (screen === "win" || screen === "intro") showSelect();
  else showTitle();
}

function toggleSound() {
  save.sound = !save.sound;
  audio.setEnabled(save.sound);
  if (save.sound) {
    audio.enable();
    audio.click();
  }
  setSoundUI();
  syncSettings();
  writeSave();
}

function toggleHaptics() {
  save.haptics = !save.haptics;
  writeSave();
  syncSettings();
  if (save.haptics) vibrate(12);
}

function toggleMotion() {
  save.motion = !save.motion;
  document.querySelector("#app").classList.toggle("reduce-motion", reduceMotion());
  writeSave();
  syncSettings();
  needsDraw = true;
}

function applyLanguage(lang) {
  save.lang = setLang(lang);
  save.lang = getLang();
  applyTranslations(document);
  document.title = t("meta.title");
  syncSettings();
  setSoundUI();
  playLabel.textContent = save.current ? t("title.continue") : t("title.play");
  if (game) updateChrome(game.level, getTrace());
  if (screen === "select") renderGrid();
  if (screen === "win" && game) showWin();
  writeSave();
}

function syncSettings() {
  if (!settingSound) return;
  settingSound.setAttribute("aria-checked", String(save.sound));
  settingHaptics.setAttribute("aria-checked", String(save.haptics));
  const reduced = reduceMotion();
  settingMotion.setAttribute("aria-checked", String(reduced));
  settingSoundValue.textContent = t(save.sound ? "settings.on" : "settings.off");
  settingHapticsValue.textContent = t(save.haptics ? "settings.on" : "settings.off");
  settingMotionValue.textContent = t(reduced ? "settings.on" : "settings.off");
  langZh.setAttribute("aria-pressed", String(getLang() === "zh"));
  langEn.setAttribute("aria-pressed", String(getLang() === "en"));
  updateInstallUI();
  updateStorageLabel();
  renderStats();
}

function renderStats() {
  if (!settingsStats || !achievementList) return;
  const done = Object.keys(save.completed).length;
  const stars = Object.values(save.stars).reduce((sum, value) => sum + value, 0);
  settingsStats.textContent = t("settings.stats", {
    done,
    total: LEVELS.length,
    stars,
    daily: save.stats.daily,
  });
  const earned = new Set(achievementState(save));
  achievementList.replaceChildren();
  for (const achievement of ACHIEVEMENTS) {
    const badge = document.createElement("span");
    badge.className = `achievement${earned.has(achievement.id) ? " is-earned" : ""}`;
    badge.textContent = t(`achievement.${achievement.id}`);
    badge.title = t(`achievement.${achievement.id}Desc`);
    achievementList.append(badge);
  }
}

function exportSave() {
  const payload = {
    game: "zhouhuan",
    exportedAt: new Date().toISOString(),
    ...save,
  };
  const link = document.createElement("a");
  link.href = `data:application/json;charset=utf-8,${encodeURIComponent(
    JSON.stringify(payload, null, 2),
  )}`;
  link.download = `zhouhuan-save-${dateKey()}.json`;
  document.body.append(link);
  link.click();
  link.remove();
  showToast(t("settings.exportDone"));
}

async function importSaveFile(file) {
  if (!file) return;
  try {
    const raw = JSON.parse(await file.text());
    if (
      (raw?.game !== "zhouhuan" && raw?.game !== "dayring") ||
      !Number.isInteger(raw.version)
    ) {
      throw new Error("invalid save");
    }
    save = sanitizeSave(raw);
    setLang(save.lang);
    applyTranslations(document);
    document.querySelector("#app").classList.toggle("reduce-motion", reduceMotion());
    audio.setEnabled(save.sound);
    writeSave();
    setSoundUI();
    syncSettings();
    game = null;
    currentLevel = null;
    showTitle();
    showToast(t("settings.importDone"), 3200);
  } catch {
    showToast(t("settings.importError"), 3200);
  } finally {
    if (importFile) importFile.value = "";
  }
}

function updateInstallUI() {
  const standalone =
    window.matchMedia?.("(display-mode: standalone)")?.matches ||
    window.navigator.standalone === true;
  const ios =
    /iPad|iPhone|iPod/.test(navigator.userAgent) ||
    (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  installLabel.textContent = standalone
    ? t("settings.installed")
    : ios
      ? t("settings.installIos")
      : t("settings.install");
  installButton.disabled = standalone;
}

async function requestInstall() {
  if (!installPrompt) {
    const ios =
      /iPad|iPhone|iPod/.test(navigator.userAgent) ||
      (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
    showToast(
      t(ios ? "toast.installIos" : "toast.installUnavailable"),
      4200,
    );
    return;
  }
  installPrompt.prompt();
  try {
    await installPrompt.userChoice;
  } catch {
    // The browser may dismiss the prompt without a choice.
  }
  installPrompt = null;
  updateInstallUI();
}

function showSettings(from = screen) {
  settingsReturn = from === "pause" ? "pause" : "title";
  hideAllScreens();
  setGameChrome(false);
  settingsScreen.hidden = false;
  screen = "settings";
  releaseWakeLock();
  pushHistoryGuard();
  syncSettings();
  focusSoon(document.querySelector("#settings-back"));
}

function closeSettings() {
  if (settingsReturn === "pause" && game) {
    showPause();
  } else {
    showTitle();
  }
}

function showPause() {
  if (!game) {
    showTitle();
    return;
  }
  if (game.status === "solved") {
    showWin();
    return;
  }
  persistSession();
  hideAllScreens();
  setGameChrome(false);
  pauseScreen.hidden = false;
  screen = "pause";
  releaseWakeLock();
  pushHistoryGuard();
  needsDraw = true;
  focusSoon(document.querySelector("#pause-resume"));
}

function resumeGame() {
  if (!game) return;
  hideAllScreens();
  setGameChrome(true);
  screen = "game";
  requestWakeLock();
  needsDraw = true;
  focusSoon(canvas);
}

function requestResetSave() {
  if (resetSaveTimer) {
    window.clearTimeout(resetSaveTimer);
    resetSaveTimer = 0;
    const lang = save.lang;
    save = sanitizeSave({ lang });
    setLang(lang);
    writeSave();
    resetSaveButton.textContent = t("select.reset");
    renderGrid();
    syncSettings();
    showToast(t("toast.savedReset"));
    return;
  }
  resetSaveButton.textContent = t("select.resetConfirm");
  showToast(t("toast.resetHint"), 3000);
  resetSaveTimer = window.setTimeout(() => {
    resetSaveTimer = 0;
    resetSaveButton.textContent = t("select.reset");
  }, 3500);
}

function resize() {
  if (!ctx) return;
  const width = window.innerWidth;
  const height = window.innerHeight;
  const dpr = Math.min(window.devicePixelRatio || 1, 2.5);
  canvas.width = Math.round(width * dpr);
  canvas.height = Math.round(height * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  const radius = Math.min(width * 0.445, height * 0.33, 370);
  layout = {
    width,
    height,
    cx: width / 2,
    cy: height * (height < 700 ? 0.53 : 0.515),
    radius,
  };
  canvas.style.touchAction = "none";
}

function withBoard(draw) {
  ctx.save();
  ctx.translate(layout.cx, layout.cy);
  ctx.scale(layout.radius, layout.radius);
  draw();
  ctx.restore();
}

function draw() {
  ctx.clearRect(0, 0, layout.width, layout.height);
  if (!game || screen === "title" || screen === "select") {
    drawAmbient();
    return;
  }
  drawGarden();
}

function drawAmbient() {
  if (!layout.radius) return;
  const time = reduceMotion() ? 0 : nowSeconds;
  withBoard(() => {
    ctx.save();
    ctx.globalAlpha = 0.28;
    ctx.strokeStyle = "rgba(229, 189, 112, 0.35)";
    ctx.lineWidth = 0.003;
    for (let radius = 0.3; radius <= 0.9; radius += 0.2) {
      ctx.beginPath();
      ctx.arc(0, 0, radius, 0, TAU);
      ctx.stroke();
    }
    ctx.setLineDash([0.008, 0.024]);
    ctx.beginPath();
    ctx.arc(0, 0, 0.96, 0, TAU);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.globalAlpha = 0.38;
    for (let index = 0; index < 8; index += 1) {
      const angle = index * 45 * DEG + time * 0.01;
      const p = polar(angle / DEG, 0.78);
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(angle);
      ctx.fillStyle = "rgba(232, 196, 129, 0.5)";
      ctx.beginPath();
      ctx.ellipse(0, -0.018, 0.009, 0.023, 0, 0, TAU);
      ctx.fill();
      ctx.restore();
    }
    ctx.globalAlpha = 0.64;
    const sunGradient = ctx.createRadialGradient(0, 0, 0, 0, 0, 0.15);
    sunGradient.addColorStop(0, "rgba(255, 236, 174, 0.85)");
    sunGradient.addColorStop(0.35, "rgba(229, 189, 112, 0.28)");
    sunGradient.addColorStop(1, "rgba(229, 189, 112, 0)");
    ctx.fillStyle = sunGradient;
    ctx.beginPath();
    ctx.arc(0, 0, 0.15, 0, TAU);
    ctx.fill();
    ctx.fillStyle = "rgba(255, 235, 171, 0.9)";
    ctx.beginPath();
    ctx.arc(0, 0, 0.026, 0, TAU);
    ctx.fill();
    ctx.strokeStyle = "rgba(255, 227, 160, 0.55)";
    ctx.lineWidth = 0.003;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(0.71, -0.47);
    ctx.stroke();
    ctx.globalAlpha = 1;
    ctx.restore();
  });
}

function drawGarden() {
  const time = reduceMotion() ? 0 : nowSeconds;
  const trace = getTrace();
  withBoard(() => {
    drawBoardDisc(time);
    for (let index = 2; index >= 0; index -= 1) {
      drawRing(index, time);
    }
    drawRingLinks();
    drawBeam(trace, time);
    drawSun(time);
    drawBlockers(time);
    for (let index = 0; index < game.level.rings.length; index += 1) {
      for (const mirror of game.level.rings[index].mirrors) {
        drawMirror(mirror, index, time);
      }
    }
    drawMechanics(time);
    game.level.buds.forEach((bud, index) => {
      drawBud(bud, index, trace.litBuds.has(index), time);
    });
    if (game.status === "solved" && !reduceMotion()) {
      drawBloomBurst(time);
    }
    drawRim(time);
  });
}

function drawBoardDisc(time) {
  ctx.save();
  ctx.shadowColor = "rgba(0, 0, 0, 0.58)";
  ctx.shadowBlur = 0.13;
  ctx.shadowOffsetY = 0.025;
  ctx.beginPath();
  ctx.arc(0, 0, 0.955, 0, TAU);
  const disc = ctx.createRadialGradient(0, 0, 0.06, 0, 0, 0.96);
  disc.addColorStop(0, "#1a4540");
  disc.addColorStop(0.44, "#103436");
  disc.addColorStop(0.78, "#0a2429");
  disc.addColorStop(1, "#071c22");
  ctx.fillStyle = disc;
  ctx.fill();
  ctx.restore();

  ctx.save();
  for (const mark of paperMarks) {
    const p = polar(mark.angle / DEG, mark.radius);
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(mark.rotation);
    ctx.strokeStyle = `rgba(244, 231, 201, ${mark.alpha})`;
    ctx.lineWidth = 0.0014;
    ctx.beginPath();
    ctx.moveTo(-mark.length / 2, 0);
    ctx.lineTo(mark.length / 2, 0);
    ctx.stroke();
    ctx.restore();
  }
  ctx.restore();

  ctx.save();
  ctx.strokeStyle = "rgba(229, 189, 112, 0.27)";
  ctx.lineWidth = 0.004;
  ctx.beginPath();
  ctx.arc(0, 0, 0.955, 0, TAU);
  ctx.stroke();
  ctx.strokeStyle = "rgba(244, 231, 201, 0.08)";
  ctx.lineWidth = 0.002;
  ctx.beginPath();
  ctx.arc(0, 0, 0.925, 0, TAU);
  ctx.stroke();
  ctx.restore();
}

function drawRim(time) {
  ctx.save();
  for (let index = 0; index < 48; index += 1) {
    const angle = (index / 48) * TAU;
    const long = index % 4 === 0;
    ctx.strokeStyle = long ? "rgba(229, 189, 112, 0.27)" : "rgba(244, 231, 201, 0.08)";
    ctx.lineWidth = long ? 0.003 : 0.0015;
    ctx.beginPath();
    ctx.moveTo(Math.cos(angle) * 0.918, Math.sin(angle) * 0.918);
    ctx.lineTo(Math.cos(angle) * (long ? 0.94 : 0.932), Math.sin(angle) * (long ? 0.94 : 0.932));
    ctx.stroke();
  }
  ctx.restore();
}

function drawRing(index, time) {
  const ring = game.level.rings[index];
  const radius = RING_RADII[index];
  const band = 0.077;
  const rotation = game.rotations[index] * SNAP_DEG * DEG;
  const locked = ring.locked === true;
  const highlighted = index === activeRing || index === hoverRing;
  const hinted = index === hintRing;
  const tint = ringTints[index];

  ctx.save();
  ctx.beginPath();
  ctx.arc(0, 0, radius + band / 2, 0, TAU);
  ctx.arc(0, 0, radius - band / 2, TAU, 0, true);
  ctx.closePath();
  ctx.fillStyle = locked ? "rgba(120, 112, 91, 0.14)" : tint[0];
  ctx.fill();

  if (highlighted || hinted) {
    ctx.fillStyle = hinted
      ? `rgba(255, 227, 160, ${0.08 + 0.04 * Math.sin(time * 5)})`
      : "rgba(255, 244, 214, 0.035)";
    ctx.fill();
  }

  ctx.strokeStyle = locked
    ? "rgba(179, 161, 119, 0.24)"
    : hinted
      ? "rgba(255, 227, 160, 0.74)"
      : "rgba(232, 207, 161, 0.25)";
  ctx.lineWidth = hinted ? 0.0045 : 0.0028;
  ctx.stroke();

  ctx.save();
  ctx.rotate(rotation);
  ctx.strokeStyle = "rgba(232, 207, 161, 0.18)";
  ctx.lineWidth = 0.0018;
  ctx.setLineDash([0.006, 0.03]);
  ctx.beginPath();
  ctx.arc(0, 0, radius, 0, TAU);
  ctx.stroke();
  ctx.setLineDash([]);

  for (let step = 0; step < 12; step += 1) {
    const angle = step * 30 * DEG;
    const x = Math.cos(angle) * (radius + band * 0.31);
    const y = Math.sin(angle) * (radius + band * 0.31);
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle + Math.PI / 2);
    ctx.strokeStyle = "rgba(244, 231, 201, 0.12)";
    ctx.lineWidth = 0.0015;
    ctx.beginPath();
    ctx.moveTo(-0.007, 0);
    ctx.quadraticCurveTo(0, -0.012, 0.007, 0);
    ctx.stroke();
    ctx.restore();
  }
  ctx.restore();

  const gripAngle = rotation;
  ctx.save();
  ctx.rotate(gripAngle);
  ctx.fillStyle = highlighted ? "rgba(255, 233, 169, 0.9)" : "rgba(229, 189, 112, 0.58)";
  ctx.beginPath();
  ctx.arc(0, -radius, 0.008, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = "rgba(229, 189, 112, 0.28)";
  ctx.lineWidth = 0.002;
  ctx.beginPath();
  ctx.moveTo(0, -radius - 0.026);
  ctx.lineTo(0, -radius - 0.014);
  ctx.stroke();
  ctx.restore();

  if (locked) {
    ctx.save();
    ctx.translate(0, -radius);
    ctx.fillStyle = "rgba(7, 24, 27, 0.9)";
    ctx.strokeStyle = "rgba(229, 189, 112, 0.7)";
    ctx.lineWidth = 0.0025;
    ctx.beginPath();
    ctx.arc(0, 0, 0.018, 0, TAU);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(-0.008, 0);
    ctx.lineTo(0.008, 0);
    ctx.moveTo(0, -0.008);
    ctx.lineTo(0, 0.008);
    ctx.stroke();
    ctx.restore();
  }

  // A small, quiet turn cue: a curved stroke with a direction nib.
  if (!locked) {
  ctx.save();
  ctx.rotate(rotation - 0.24);
  ctx.strokeStyle = highlighted
    ? "rgba(255, 233, 169, 0.48)"
    : "rgba(232, 207, 161, 0.17)";
  ctx.lineWidth = 0.0022;
  ctx.beginPath();
  ctx.arc(0, 0, radius + band * 0.17, -0.16, 0.24);
  ctx.stroke();
  ctx.fillStyle = ctx.strokeStyle;
  const tip = polar((0.24 / DEG), radius + band * 0.17);
  ctx.beginPath();
  ctx.moveTo(tip.x, tip.y);
  ctx.lineTo(tip.x - 0.011, tip.y - 0.005);
  ctx.lineTo(tip.x - 0.004, tip.y - 0.013);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
  }
  ctx.restore();
}

function drawMirror(mirror, ringIndex, time) {
  const radius = RING_RADII[ringIndex];
  const rotation = game.rotations[ringIndex] * SNAP_DEG * DEG;
  const center = polar(mirror.angle + game.rotations[ringIndex] * SNAP_DEG, radius);
  const lineAngle = mirror.tilt * DEG + rotation;
  const dx = Math.cos(lineAngle) * MIRROR_HALF_LENGTH;
  const dy = Math.sin(lineAngle) * MIRROR_HALF_LENGTH;
  const highlighted = ringIndex === hintRing;

  ctx.save();
  ctx.translate(center.x, center.y);
  ctx.rotate(lineAngle);
  ctx.lineCap = "round";
  ctx.shadowColor = "rgba(255, 222, 146, 0.38)";
  ctx.shadowBlur = highlighted ? 0.07 : 0.025;
  ctx.strokeStyle = "rgba(9, 25, 28, 0.72)";
  ctx.lineWidth = 0.019;
  ctx.beginPath();
  ctx.moveTo(-MIRROR_HALF_LENGTH, 0.006);
  ctx.lineTo(MIRROR_HALF_LENGTH, 0.006);
  ctx.stroke();

  ctx.strokeStyle = highlighted ? "#ffeab7" : "#dcb778";
  ctx.lineWidth = 0.012;
  ctx.beginPath();
  ctx.moveTo(-MIRROR_HALF_LENGTH, 0);
  ctx.lineTo(MIRROR_HALF_LENGTH, 0);
  ctx.stroke();

  ctx.strokeStyle = "rgba(255, 245, 209, 0.82)";
  ctx.lineWidth = 0.003;
  ctx.beginPath();
  ctx.moveTo(-MIRROR_HALF_LENGTH * 0.82, -0.004);
  ctx.lineTo(MIRROR_HALF_LENGTH * 0.82, -0.004);
  ctx.stroke();
  ctx.restore();

  ctx.save();
  ctx.translate(center.x, center.y);
  ctx.fillStyle = highlighted ? "#fff1c3" : "#e8c98d";
  ctx.beginPath();
  ctx.arc(0, 0, 0.006, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = "rgba(255, 227, 160, 0.38)";
  ctx.lineWidth = 0.002;
  ctx.beginPath();
  ctx.arc(0, 0, 0.013, 0, TAU);
  ctx.stroke();
  ctx.restore();
}

function drawBlockers(time) {
  for (const blocker of game.level.blockers ?? []) {
    const p = polar(blocker.angle, blocker.radius);
    const size = blocker.size ?? 0.05;
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(time * 0.12);
    ctx.fillStyle = "rgba(7, 18, 21, 0.9)";
    ctx.strokeStyle = "rgba(144, 72, 66, 0.7)";
    ctx.lineWidth = 0.003;
    ctx.beginPath();
    for (let index = 0; index < 12; index += 1) {
      const angle = (index / 12) * TAU;
      const length = index % 2 === 0 ? size : size * 0.45;
      const x = Math.cos(angle) * length;
      const y = Math.sin(angle) * length;
      if (index === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }
}

function drawMechanics(time) {
  for (const portal of game.level.portals ?? []) {
    const a = polar(portal.a.angle, portal.a.radius);
    const b = polar(portal.b.angle, portal.b.radius);
    ctx.save();
    ctx.strokeStyle = "rgba(142, 185, 164, 0.28)";
    ctx.lineWidth = 0.002;
    ctx.setLineDash([0.008, 0.026]);
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();
    drawPortal(a, time);
    drawPortal(b, time);
  }

  for (const lens of game.level.lenses ?? []) {
    const p = polar(lens.angle, lens.radius);
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate((lens.tilt ?? 0) * DEG);
    ctx.fillStyle = "rgba(142, 185, 164, 0.16)";
    ctx.strokeStyle = "rgba(190, 226, 202, 0.72)";
    ctx.lineWidth = 0.003;
    ctx.beginPath();
    ctx.ellipse(0, 0, 0.062, LENS_RADIUS * 0.72, 0, 0, TAU);
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = "rgba(255, 244, 214, 0.5)";
    ctx.lineWidth = 0.0015;
    ctx.beginPath();
    ctx.moveTo(-0.045, 0);
    ctx.lineTo(0.045, 0);
    ctx.stroke();
    ctx.restore();
  }

  for (const mirror of game.level.fixedMirrors ?? []) {
    const p = polar(mirror.angle, mirror.radius);
    const length = mirror.length ?? MIRROR_HALF_LENGTH;
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate((mirror.tilt ?? 0) * DEG);
    ctx.strokeStyle = "rgba(9, 25, 28, 0.72)";
    ctx.lineWidth = 0.018;
    ctx.beginPath();
    ctx.moveTo(-length, 0.005);
    ctx.lineTo(length, 0.005);
    ctx.stroke();
    ctx.strokeStyle = "#b99a65";
    ctx.lineWidth = 0.011;
    ctx.beginPath();
    ctx.moveTo(-length, 0);
    ctx.lineTo(length, 0);
    ctx.stroke();
    ctx.fillStyle = "rgba(255, 227, 160, 0.7)";
    ctx.beginPath();
    ctx.arc(0, 0, 0.008, 0, TAU);
    ctx.fill();
    ctx.restore();
  }
}

function drawRingLinks() {
  for (let index = 0; index < game.level.rings.length; index += 1) {
    const ring = game.level.rings[index];
    if (!Number.isInteger(ring.linkedTo)) continue;
    const follower = game.level.rings[ring.linkedTo];
    if (!follower) continue;
    const angle = game.rotations[index] * SNAP_DEG;
    const a = polar(angle, RING_RADII[index]);
    const b = polar(angle, RING_RADII[ring.linkedTo]);
    ctx.save();
    ctx.strokeStyle = "rgba(255, 227, 160, 0.62)";
    ctx.lineWidth = 0.0038;
    ctx.setLineDash([0.012, 0.012]);
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = "rgba(255, 227, 160, 0.72)";
    ctx.beginPath();
    ctx.arc(a.x, a.y, 0.011, 0, TAU);
    ctx.arc(b.x, b.y, 0.011, 0, TAU);
    ctx.fill();
    ctx.restore();
  }
}

function drawPortal(p, time) {
  ctx.save();
  ctx.translate(p.x, p.y);
  const pulse = 1 + 0.06 * Math.sin(time * 3 + p.x * 5);
  ctx.shadowColor = "rgba(142, 185, 164, 0.5)";
  ctx.shadowBlur = 0.035;
  ctx.fillStyle = "rgba(7, 30, 32, 0.74)";
  ctx.strokeStyle = "rgba(190, 226, 202, 0.78)";
  ctx.lineWidth = 0.003;
  ctx.beginPath();
  ctx.arc(0, 0, PORTAL_RADIUS * pulse, 0, TAU);
  ctx.fill();
  ctx.stroke();
  ctx.strokeStyle = "rgba(255, 227, 160, 0.52)";
  ctx.lineWidth = 0.0015;
  ctx.setLineDash([0.008, 0.012]);
  ctx.beginPath();
  ctx.arc(0, 0, PORTAL_RADIUS * 0.62, 0, TAU);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.fillStyle = "#ffe6a5";
  ctx.beginPath();
  ctx.arc(0, 0, 0.008, 0, TAU);
  ctx.fill();
  ctx.restore();
}

function drawSun(time) {
  ctx.save();
  const glow = ctx.createRadialGradient(0, 0, 0, 0, 0, 0.19);
  glow.addColorStop(0, "rgba(255, 243, 198, 0.84)");
  glow.addColorStop(0.18, "rgba(255, 222, 145, 0.36)");
  glow.addColorStop(0.55, "rgba(229, 189, 112, 0.09)");
  glow.addColorStop(1, "rgba(229, 189, 112, 0)");
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(0, 0, 0.19, 0, TAU);
  ctx.fill();

  ctx.strokeStyle = "rgba(255, 231, 166, 0.36)";
  ctx.lineWidth = 0.002;
  ctx.setLineDash([0.008, 0.024]);
  ctx.beginPath();
  ctx.arc(0, 0, 0.12 + 0.006 * Math.sin(time * 1.7), 0, TAU);
  ctx.stroke();
  ctx.setLineDash([]);

  ctx.fillStyle = "#ffe6a5";
  ctx.shadowColor = "rgba(255, 222, 145, 0.78)";
  ctx.shadowBlur = 0.06;
  ctx.beginPath();
  ctx.arc(0, 0, 0.033, 0, TAU);
  ctx.fill();
  ctx.restore();

  for (const ray of game.level.sunRays ?? []) {
    const end = polar(ray, 0.915);
    ctx.save();
    ctx.strokeStyle = "rgba(255, 231, 166, 0.13)";
    ctx.lineWidth = 0.002;
    ctx.setLineDash([0.012, 0.035]);
    ctx.beginPath();
    ctx.moveTo(Math.cos(ray * DEG) * 0.05, Math.sin(ray * DEG) * 0.05);
    ctx.lineTo(end.x, end.y);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();
  }
}

function drawBeam(trace, time) {
  const segments = trace.segments.filter(
    (segment) => Math.hypot(segment.x2 - segment.x1, segment.y2 - segment.y1) > 1e-4,
  );
  if (segments.length === 0) return;
  ctx.save();
  ctx.globalCompositeOperation = "lighter";
  ctx.lineCap = "round";

  for (const segment of segments) {
    ctx.strokeStyle = "rgba(255, 225, 145, 0.12)";
    ctx.lineWidth = 0.045;
    ctx.shadowColor = "rgba(255, 219, 128, 0.42)";
    ctx.shadowBlur = 0.08;
    ctx.beginPath();
    ctx.moveTo(segment.x1, segment.y1);
    ctx.lineTo(segment.x2, segment.y2);
    ctx.stroke();
  }

  for (let index = 0; index < segments.length; index += 1) {
    const segment = segments[index];
    const shimmer = 0.78 + 0.12 * Math.sin(time * 2.2 + index * 0.8);
    ctx.strokeStyle = `rgba(255, 232, 163, ${0.74 * shimmer})`;
    ctx.lineWidth = 0.012;
    ctx.shadowColor = "rgba(255, 227, 160, 0.72)";
    ctx.shadowBlur = 0.035;
    ctx.beginPath();
    ctx.moveTo(segment.x1, segment.y1);
    ctx.lineTo(segment.x2, segment.y2);
    ctx.stroke();

    ctx.strokeStyle = `rgba(255, 250, 220, ${0.9 * shimmer})`;
    ctx.lineWidth = 0.0038;
    ctx.beginPath();
    ctx.moveTo(segment.x1, segment.y1);
    ctx.lineTo(segment.x2, segment.y2);
    ctx.stroke();
  }

  if (!reduceMotion()) {
    for (let index = 0; index < segments.length; index += 1) {
      const segment = segments[index];
      const length = Math.hypot(segment.x2 - segment.x1, segment.y2 - segment.y1);
      const t = (time * 0.34 + index * 0.19) % 1;
      const x = segment.x1 + (segment.x2 - segment.x1) * t;
      const y = segment.y1 + (segment.y2 - segment.y1) * t;
      ctx.fillStyle = `rgba(255, 248, 208, ${0.66 + 0.25 * Math.sin(time * 8 + index)})`;
      ctx.beginPath();
      ctx.arc(x, y, Math.min(0.0065, 0.002 + length * 0.007), 0, TAU);
      ctx.fill();
    }
  }

  for (const segment of segments) {
    if (!segment.mirror) continue;
    ctx.fillStyle = "rgba(255, 242, 195, 0.8)";
    ctx.beginPath();
    ctx.arc(segment.x1, segment.y1, 0.006, 0, TAU);
    ctx.fill();
  }
  ctx.restore();
}

function drawBud(bud, index, lit, time) {
  const p = polar(bud.angle, bud.radius);
  const litAt = litTimes.get(index) ?? 0;
  const age = lit
    ? reduceMotion()
      ? 1
      : Math.min(1, (performance.now() - litAt) / 520)
    : 0;
  const pulse = lit && !reduceMotion()
    ? 1 + 0.055 * Math.sin(time * 2.8 + index * 1.3)
    : 1;
  const scale = lit ? (0.84 + 0.16 * age) * pulse : 0.94;
  const rotation = (bud.angle + 90) * DEG;

  ctx.save();
  ctx.translate(p.x, p.y);
  if (lit) {
    const glow = ctx.createRadialGradient(0, 0, 0.002, 0, 0, BUD_RADIUS * 2.2);
    glow.addColorStop(0, "rgba(255, 239, 183, 0.62)");
    glow.addColorStop(0.35, "rgba(255, 213, 119, 0.2)");
    glow.addColorStop(1, "rgba(255, 213, 119, 0)");
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(0, 0, BUD_RADIUS * 2.2, 0, TAU);
    ctx.fill();
  }
  ctx.rotate(rotation);
  ctx.scale(scale, scale);

  for (let petal = 0; petal < 5; petal += 1) {
    ctx.save();
    ctx.rotate((petal / 5) * TAU);
    ctx.beginPath();
    ctx.ellipse(0, -0.026, 0.017, 0.032, 0, 0, TAU);
    ctx.fillStyle = lit ? "rgba(247, 214, 137, 0.96)" : "rgba(137, 168, 156, 0.34)";
    ctx.strokeStyle = lit ? "rgba(255, 242, 195, 0.8)" : "rgba(244, 231, 201, 0.18)";
    ctx.lineWidth = 0.002;
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }
  ctx.fillStyle = lit ? "#fff2bd" : "rgba(229, 189, 112, 0.42)";
  ctx.beginPath();
  ctx.arc(0, 0, 0.011, 0, TAU);
  ctx.fill();
  ctx.restore();

  if (lit) {
    ctx.save();
    ctx.strokeStyle = "rgba(255, 229, 155, 0.32)";
    ctx.lineWidth = 0.0018;
    ctx.beginPath();
    ctx.arc(p.x, p.y, BUD_RADIUS * (1.55 + 0.08 * Math.sin(time * 3 + index)), 0, TAU);
    ctx.stroke();
    ctx.restore();
  }
}

function drawBloomBurst(time) {
  const elapsed = Math.max(0, (performance.now() - solvedAt) / 1000);
  const phase = Math.min(1, elapsed / 1.2);
  ctx.save();
  ctx.globalCompositeOperation = "lighter";
  const glow = ctx.createRadialGradient(0, 0, 0, 0, 0, 1.0);
  glow.addColorStop(0, `rgba(255, 226, 148, ${0.16 * (1 - phase)})`);
  glow.addColorStop(0.55, `rgba(255, 201, 104, ${0.04 * (1 - phase)})`);
  glow.addColorStop(1, "rgba(255, 201, 104, 0)");
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(0, 0, 1, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = `rgba(255, 227, 160, ${0.24 * (1 - phase)})`;
  ctx.lineWidth = 0.004;
  ctx.beginPath();
  ctx.arc(0, 0, 0.25 + phase * 0.72, 0, TAU);
  ctx.stroke();
  ctx.restore();
}

function hitRing(clientX, clientY) {
  if (!layout.radius) return -1;
  const nx = (clientX - layout.cx) / layout.radius;
  const ny = (clientY - layout.cy) / layout.radius;
  const distance = Math.hypot(nx, ny);
  if (distance < 0.19 || distance > 0.94) return -1;
  let nearest = -1;
  let nearestDelta = Infinity;
  for (let index = 0; index < RING_RADII.length; index += 1) {
    const delta = Math.abs(distance - RING_RADII[index]);
    if (delta < 0.12 && delta < nearestDelta) {
      nearest = index;
      nearestDelta = delta;
    }
  }
  return nearest;
}

function pointerAngle(clientX, clientY) {
  return Math.atan2(clientY - layout.cy, clientX - layout.cx);
}

function normalizeAngle(value) {
  return Math.atan2(Math.sin(value), Math.cos(value));
}

function applyRotation(ringIndex, steps) {
  if (!game || game.status !== "playing") return;
  const result = rotateRing(game, ringIndex, steps);
  if (!result.ok) {
    if (result.reason === "locked") showToast(t("toast.locked"));
    return;
  }
  save.stats.moves += result.moved;
  audio.rotate(ringIndex, steps);
  vibrate(8);
  hintRing = -1;
  invalidateTrace();
  refreshGame(result);
  schedulePersist();
}

function onPointerDown(event) {
  if (screen !== "game" || !game || game.status !== "playing") return;
  if (pointerState || event.isPrimary === false) return;
  const ringIndex = hitRing(event.clientX, event.clientY);
  if (ringIndex < 0) return;
  if (game.level.rings[ringIndex]?.locked) {
    showToast(t("toast.locked"));
    return;
  }
  event.preventDefault();
  audio.enable();
  try {
    canvas.setPointerCapture?.(event.pointerId);
  } catch {
    // Pointer capture is an enhancement; dragging still works without it.
  }
  activeRing = ringIndex;
  hoverRing = ringIndex;
  pointerState = {
    pointerId: event.pointerId,
    ringIndex,
    lastAngle: pointerAngle(event.clientX, event.clientY),
    accumulated: 0,
  };
  canvas.classList.add("is-grabbing");
  needsDraw = true;
}

function onPointerMove(event) {
  if (!game || screen !== "game") return;
  if (!pointerState) {
    if (event.pointerType === "mouse" && game.status === "playing") {
      const nextHover = hitRing(event.clientX, event.clientY);
      if (nextHover !== hoverRing) needsDraw = true;
      hoverRing = nextHover;
      canvas.classList.toggle("is-grabbable", hoverRing >= 0);
    }
    return;
  }
  if (event.pointerId !== pointerState.pointerId) return;
  event.preventDefault();
  const angle = pointerAngle(event.clientX, event.clientY);
  const delta = normalizeAngle(angle - pointerState.lastAngle);
  pointerState.lastAngle = angle;
  pointerState.accumulated += delta;
  const snap = SNAP_DEG * DEG;
  const steps = Math.trunc(pointerState.accumulated / snap);
  if (steps !== 0) {
    pointerState.accumulated -= steps * snap;
    applyRotation(pointerState.ringIndex, steps);
  }
}

function endPointer(event) {
  if (!pointerState) return;
  if (event.pointerId !== undefined && event.pointerId !== pointerState.pointerId) return;
  try {
    if (canvas.hasPointerCapture?.(pointerState.pointerId)) {
      canvas.releasePointerCapture(pointerState.pointerId);
    }
  } catch {
    // Capture may already be gone after a browser-level cancellation.
  }
  pointerState = null;
  activeRing = -1;
  canvas.classList.remove("is-grabbing");
  needsDraw = true;
}

function onKeyDown(event) {
  if (screen === "settings") {
    if (event.key === "Escape") {
      closeSettings();
      event.preventDefault();
    }
    return;
  }
  if (screen === "pause") {
    if (event.key === "Escape") {
      resumeGame();
      event.preventDefault();
    }
    return;
  }
  if (screen === "game" && game) {
    if (event.key === "1" || event.key === "2" || event.key === "3") {
      const index = Number(event.key) - 1;
      if (!game.level.rings[index]) return;
      if (game.level.rings[index].locked) {
        showToast(t("toast.locked"));
        event.preventDefault();
        return;
      }
      activeRing = index;
      hintRing = activeRing;
      showToast(t("toast.ringSelected", { ring: activeRing + 1 }), 1500);
      event.preventDefault();
      needsDraw = true;
      return;
    }
    if (event.key === "ArrowRight" || event.key === "ArrowUp") {
      if (activeRing >= 0) {
        applyRotation(activeRing, 1);
        event.preventDefault();
      }
      return;
    }
    if (event.key === "ArrowLeft" || event.key === "ArrowDown") {
      if (activeRing >= 0) {
        applyRotation(activeRing, -1);
        event.preventDefault();
      }
      return;
    }
    if (event.key.toLowerCase() === "h") {
      hint();
      event.preventDefault();
      return;
    }
    if (event.key.toLowerCase() === "r") {
      resetCurrent();
      event.preventDefault();
      return;
    }
    if (event.key.toLowerCase() === "u") {
      undo();
      event.preventDefault();
      return;
    }
    if (event.key === "Escape") {
      showPause();
      event.preventDefault();
      return;
    }
  }
  if (event.key === "Escape") {
    if (screen === "select") showTitle();
    else if (screen === "win" || screen === "intro") showSelect();
  }
}

function frame(timestamp) {
  nowSeconds = timestamp / 1000;
  if (needsDraw || (!reduceMotion() && timestamp - lastDrawAt > 33)) {
    draw();
    needsDraw = false;
    lastDrawAt = timestamp;
  }
  rafId = requestAnimationFrame(frame);
}

function startLoop() {
  if (!rafId) rafId = requestAnimationFrame(frame);
}

function stopLoop() {
  if (rafId) cancelAnimationFrame(rafId);
  rafId = 0;
}

function showUpdateReady(worker) {
  updateWorker = worker ?? null;
  if (updateBanner) updateBanner.hidden = false;
}

function reloadForUpdate() {
  reloadingForUpdate = true;
  try {
    updateWorker?.postMessage({ type: "SKIP_WAITING" });
  } catch {
    // The waiting worker may already be active.
  }
  window.setTimeout(() => location.reload(), 250);
}

async function registerServiceWorker() {
  if (!("serviceWorker" in navigator) || location.protocol === "file:") return;
  try {
    hadServiceWorker = Boolean(navigator.serviceWorker.controller);
    const registration = await navigator.serviceWorker.register("./sw.js", {
      scope: "./",
    });
    if (registration.waiting && hadServiceWorker) {
      showUpdateReady(registration.waiting);
      showToast(t("toast.update"), 3000);
    }
    registration.addEventListener("updatefound", () => {
      const worker = registration.installing;
      worker?.addEventListener("statechange", () => {
        if (worker.state === "installed" && hadServiceWorker) {
          showUpdateReady(worker);
          showToast(t("toast.update"), 3000);
        }
      });
    });
    navigator.serviceWorker.addEventListener("controllerchange", () => {
      if (reloadingForUpdate) location.reload();
    });
    await navigator.serviceWorker.ready;
    offlineState.textContent = "CACHE READY · PWA";
  } catch {
    offlineState.textContent = "ONLINE · WEB";
  }
}

canvas.addEventListener("pointerdown", onPointerDown);
canvas.addEventListener("pointermove", onPointerMove);
canvas.addEventListener("pointerup", endPointer);
canvas.addEventListener("pointercancel", endPointer);
canvas.addEventListener("pointerleave", (event) => {
  if (!pointerState && event.pointerType === "mouse") {
    hoverRing = -1;
    canvas.classList.remove("is-grabbable");
  }
});
window.addEventListener("keydown", onKeyDown);
window.addEventListener("resize", resize);
window.visualViewport?.addEventListener("resize", resize);
window.addEventListener("popstate", onHistoryBack);
window.addEventListener("error", (event) => {
  if (event.error) showFatal("runtime");
});
window.addEventListener("unhandledrejection", () => {
  showFatal("runtime");
});
document.addEventListener("visibilitychange", () => {
  if (document.hidden) {
    endPointer({});
    persistSession();
    stopLoop();
    releaseWakeLock();
    if (screen === "game" && game?.status === "playing") showPause();
  } else {
    needsDraw = true;
    startLoop();
    if (screen === "game") requestWakeLock();
  }
});
window.addEventListener("pagehide", persistSession);
window.addEventListener("beforeunload", persistSession);
window.addEventListener("online", () => {
  offlineState.textContent = "ONLINE · PWA";
});
window.addEventListener("offline", () => {
  offlineState.textContent = "OFFLINE · PWA";
});
window.addEventListener("beforeinstallprompt", (event) => {
  event.preventDefault();
  installPrompt = event;
  updateInstallUI();
});
window.addEventListener("appinstalled", () => {
  installPrompt = null;
  updateInstallUI();
  showToast(t("toast.offlineReady"), 3000);
});

document.querySelector("#play").addEventListener("click", continueGame);
document.querySelector("#open-select").addEventListener("click", () => {
  audio.enable();
  audio.click();
  showSelect();
});
document.querySelector("#open-daily").addEventListener("click", startDaily);
document.querySelector("#select-back").addEventListener("click", showTitle);
document.querySelector("#daily-card").addEventListener("click", startDaily);
document.querySelector("#reset-save").addEventListener("click", requestResetSave);
document.querySelector("#intro-start").addEventListener("click", closeIntro);
document.querySelector("#back").addEventListener("click", goBack);
document.querySelector("#pause").addEventListener("click", showPause);
document.querySelector("#sound").addEventListener("click", toggleSound);
document.querySelector("#hint").addEventListener("click", hint);
document.querySelector("#undo").addEventListener("click", undo);
document.querySelector("#reset").addEventListener("click", resetCurrent);
document.querySelector("#win-next").addEventListener("click", nextLevel);
document.querySelector("#win-replay").addEventListener("click", replayLevel);
document.querySelector("#win-select").addEventListener("click", showSelect);
document.querySelector("#open-settings").addEventListener("click", () => showSettings("title"));
document.querySelector("#settings-back").addEventListener("click", closeSettings);
document.querySelector("#setting-sound").addEventListener("click", toggleSound);
document.querySelector("#setting-haptics").addEventListener("click", toggleHaptics);
document.querySelector("#setting-motion").addEventListener("click", toggleMotion);
document.querySelector("#lang-zh").addEventListener("click", () => applyLanguage("zh"));
document.querySelector("#lang-en").addEventListener("click", () => applyLanguage("en"));
document.querySelector("#install-button").addEventListener("click", requestInstall);
document.querySelector("#export-save").addEventListener("click", exportSave);
document.querySelector("#import-save").addEventListener("click", () => importFile.click());
document.querySelector("#import-file").addEventListener("change", (event) => {
  importSaveFile(event.target.files?.[0]);
});
document.querySelector("#update-reload").addEventListener("click", reloadForUpdate);
document.querySelector("#fatal-reload").addEventListener("click", () => location.reload());
document.querySelector("#pause-resume").addEventListener("click", resumeGame);
document.querySelector("#pause-settings").addEventListener("click", () => showSettings("pause"));
document.querySelector("#pause-restart").addEventListener("click", () => {
  hideAllScreens();
  startLevel(currentLevel, mode);
});
document.querySelector("#pause-select").addEventListener("click", showSelect);
document.querySelector("#pause-title-button").addEventListener("click", showTitle);

function boot() {
  applyTranslations(document);
  document.title = t("meta.title");
  document.querySelector("#app").classList.toggle("reduce-motion", reduceMotion());
  audio.setEnabled(save.sound);
  setSoundUI();
  syncSettings();
  if (!ctx) {
    showFatal("canvas");
    return;
  }
  resize();
  showTitle();
  startLoop();
  registerServiceWorker();
  updatePersistentStorage();
}

boot();
