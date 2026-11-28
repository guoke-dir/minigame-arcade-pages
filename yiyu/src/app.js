import {
  CHAPTERS,
  FIXED_STEP,
  LEVELS,
  createRally,
  dailyLevel,
  endlessLevel,
  kick,
  levelById,
  localDateKey,
  remainingTime,
  setFootTarget,
  update,
} from "./engine.js";
import { createArtState, drawScene, handleGameEvents } from "./art.js";
import { createAudio } from "./audio.js";
import { hasSeenLoginNotice, isTapTapHost, loginWithTapTap, markLoginNoticeSeen } from "./platform.js";
import {
  achievementList,
  defaultSave,
  exportSave,
  importSave,
  isLevelUnlocked,
  levelEntry,
  loadSave,
  nextLevel,
  persistSave,
  recordRun,
  totalStars,
} from "./storage.js";

const $ = (selector, root = document) => root.querySelector(selector);
const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];

const canvas = $("#stage");
const ctx = canvas.getContext("2d", { alpha: false });
const frame = $("#frame");

const screens = {
  home: $("#home-screen"),
  chapters: $("#chapters-screen"),
  records: $("#records-screen"),
  game: $("#game-screen"),
};

const modalLayer = $("#modal-layer");
const modals = {
  intro: $("#intro-modal"),
  tutorial: $("#tutorial-modal"),
  pause: $("#pause-modal"),
  result: $("#result-modal"),
  ending: $("#ending-modal"),
  login: $("#login-modal"),
  settings: $("#settings-modal"),
  howto: $("#howto-modal"),
  credits: $("#credits-modal"),
  backup: $("#backup-modal"),
};

let save = loadSave();
let audio = createAudio();
audio.setEnabled(save.settings.sound);
const artState = createArtState();
let current = null;
let currentLevel = null;
let currentMode = "story";
let pendingLevel = null;
let pendingMode = "story";
let activeScreen = "home";
let paused = false;
let resultShown = false;
let resultTimer = 0;
let recorded = false;
let lastTime = performance.now();
let accumulator = 0;
let view = { width: 1, height: 1 };
let toastTimer = 0;
let introPreviousBest = 0;
let installPrompt = null;
let restoreArmed = false;
let resetArmed = false;

const input = {
  down: false,
  start: null,
  last: null,
  pointerId: null,
};

const ambient = createRally(LEVELS[0], { seed: "yiyu-window-light" });
ambient.status = "idle";
ambient.shuttle.x = 50;
ambient.shuttle.y = 112;
ambient.shuttle.vy = -5;

function formatTime(seconds) {
  const value = Math.max(0, Math.ceil(seconds));
  const minutes = Math.floor(value / 60);
  const rest = String(value % 60).padStart(2, "0");
  return `${String(minutes).padStart(2, "0")}:${rest}`;
}

function setHidden(element, hidden) {
  if (element) element.hidden = hidden;
}

function showScreen(name) {
  activeScreen = name;
  for (const [key, element] of Object.entries(screens)) {
    setHidden(element, key !== name);
  }
  if (name !== "game") $("#hud").hidden = true;
  if (name === "home") {
    paused = false;
    current = null;
    setHidden(modalLayer, true);
    setHidden($("#hud"), true);
  }
  updateHome();
}

function hideModals() {
  setHidden(modalLayer, true);
  for (const modal of Object.values(modals)) setHidden(modal, true);
}

function openModal(name) {
  setHidden(modalLayer, false);
  for (const [key, modal] of Object.entries(modals)) setHidden(modal, key !== name);
}

function closeModal() {
  if (modals.settings.hidden === false || modals.howto.hidden === false) {
    hideModals();
    if (activeScreen === "game" && current && current.status === "playing") paused = false;
    return;
  }
  if (modals.intro.hidden === false) {
    hideModals();
    showScreen("chapters");
  }
}

function openLogin() {
  $("#login-status").textContent = "灯谱仍然只保存在这台设备上。";
  $("#tap-login").disabled = false;
  openModal("login");
}

async function connectTapTap() {
  const button = $("#tap-login");
  button.disabled = true;
  $("#login-status").textContent = "正在连接 TapTap…";
  const result = await loginWithTapTap();
  button.disabled = false;
  if (result.ok) {
    markLoginNoticeSeen();
    hideModals();
    showToast("已通过 TapTap 登录进入灯会。", 1800);
    return;
  }
  const message =
    result.reason === "cancelled"
      ? "已取消登录，可以直接开踢。"
      : result.reason === "unavailable"
        ? "当前不是 TapTap 小游戏环境，可以直接开踢。"
        : "登录没有完成，可以直接开踢。";
  $("#login-status").textContent = message;
}

function updateHome() {
  const stars = totalStars(save);
  const maxStars = LEVELS.length * 3;
  $("#chapter-star-total").textContent = `${stars} / ${maxStars}`;
  $("#record-star-total").textContent = `${stars} / ${maxStars}`;
  const last = LEVELS.find((level, index) => {
    if (index === 0) return false;
    const previous = LEVELS[index - 1];
    return isLevelUnlocked(save, level.id) && levelEntry(save, previous.id).stars === 0;
  });
  const next = last ?? LEVELS.find((level) => levelEntry(save, level.id).stars === 0) ?? LEVELS[LEVELS.length - 1];
  $("#continue-label").textContent = stars > 0 ? "继续守灯" : "开始守灯";
  $("#continue-note").textContent = `${CHAPTERS.find((chapter) => chapter.id === next.chapter)?.number ?? "一"} · ${next.name}`;
  const dailyKey = localDateKey();
  const dailyToday = save.daily.date === dailyKey;
  $("#daily-note").textContent = dailyToday && save.daily.bestScore > 0 ? `今日最好 ${save.daily.bestScore}` : "每日固定灯阵";
  $("#endless-note").textContent = save.endless.bestScore > 0 ? `最好 ${save.endless.bestScore}` : "九十秒 · 三条命";
}

function renderChapters() {
  const list = $("#chapter-list");
  list.innerHTML = "";
  for (const chapter of CHAPTERS) {
    const levels = LEVELS.filter((level) => level.chapter === chapter.id);
    const stars = levels.reduce((sum, level) => sum + levelEntry(save, level.id).stars, 0);
    const unlocked = levels.some((level) => isLevelUnlocked(save, level.id));
    const completed = levels.every((level) => levelEntry(save, level.id).stars > 0);
    const card = document.createElement("article");
    card.className = `chapter-card${unlocked ? "" : " locked"}${completed ? " complete" : ""}`;
    card.innerHTML = `
      <div class="chapter-head">
        <div class="chapter-number">${chapter.number}</div>
        <div>
          <h3>${chapter.title}</h3>
          <p>${chapter.place} · ${chapter.blurb}</p>
        </div>
        <div class="chapter-progress">${stars} / ${levels.length * 3}</div>
      </div>
    `;
    const row = document.createElement("div");
    row.className = "level-row";
    for (const level of levels) {
      const unlockedLevel = isLevelUnlocked(save, level.id);
      const entry = levelEntry(save, level.id);
      const node = document.createElement("button");
      node.type = "button";
      node.className = `level-node${entry.stars > 0 ? " cleared" : ""}`;
      node.disabled = !unlockedLevel;
      node.dataset.level = level.id;
      node.innerHTML = `
        <span class="node-name">${level.name}</span>
        <span class="node-stars">${unlockedLevel ? starText(entry.stars) : "未点灯"}</span>
      `;
      node.addEventListener("click", () => openIntro(level));
      row.appendChild(node);
    }
    card.appendChild(row);
    list.appendChild(card);
  }
}

function starText(stars) {
  return `${"★".repeat(stars)}${"☆".repeat(3 - stars)}`;
}

function renderRecords() {
  const recordGrid = $("#record-grid");
  recordGrid.innerHTML = `
    <div><span>累计点亮</span><strong>${save.totals.lanterns}</strong></div>
    <div><span>最高连踢</span><strong>${save.totals.bestCombo}</strong></div>
    <div><span>正中脚心</span><strong>${save.totals.perfects}</strong></div>
    <div><span>守灯次数</span><strong>${save.totals.clears}</strong></div>
    <div><span>今日最好</span><strong>${save.daily.bestScore}</strong></div>
    <div><span>巡演最好</span><strong>${save.endless.bestScore}</strong></div>
  `;
  const stamps = $("#chapter-stamps");
  stamps.innerHTML = "";
  for (const chapter of CHAPTERS) {
    const levels = LEVELS.filter((level) => level.chapter === chapter.id);
    const complete = levels.every((level) => levelEntry(save, level.id).stars > 0);
    const stamp = document.createElement("div");
    stamp.className = `stamp${complete ? " lit" : ""}`;
    stamp.textContent = chapter.number;
    stamp.title = `${chapter.title}${complete ? " · 已收灯" : ""}`;
    stamps.appendChild(stamp);
  }
  const badges = $("#badge-list");
  badges.innerHTML = "";
  for (const badge of achievementList(save)) {
    const item = document.createElement("div");
    item.className = `badge${badge.unlocked ? " unlocked" : ""}`;
    item.innerHTML = `
      <div class="badge-mark">${badge.mark}</div>
      <span>${badge.name}<small>${badge.note}</small></span>
    `;
    badges.appendChild(item);
  }
}

function openIntro(level) {
  if (!level || !isLevelUnlocked(save, level.id)) {
    showToast("前面的灯还没亮。");
    return;
  }
  pendingLevel = level;
  pendingMode = "story";
  introPreviousBest = levelEntry(save, level.id).bestScore;
  current = null;
  currentLevel = null;
  showScreen("game");
  $("#hud").hidden = true;
  fillIntro(level);
  openModal("intro");
}

function openDaily() {
  const level = dailyLevel(localDateKey());
  pendingLevel = level;
  pendingMode = "daily";
  introPreviousBest = save.daily.date === localDateKey() ? save.daily.bestScore : 0;
  current = null;
  currentLevel = null;
  showScreen("game");
  $("#hud").hidden = true;
  fillIntro(level);
  openModal("intro");
}

function openEndless() {
  const level = endlessLevel(Date.now());
  pendingLevel = level;
  pendingMode = "endless";
  introPreviousBest = save.endless.bestScore;
  current = null;
  currentLevel = null;
  showScreen("game");
  $("#hud").hidden = true;
  fillIntro(level);
  openModal("intro");
}

function fillIntro(level) {
  $("#intro-chapter").textContent = `${level.chapterTitle ?? level.chapter ?? "巡演"}`;
  $("#intro-title").textContent = level.name;
  $("#intro-subtitle").textContent = level.subtitle;
  $("#intro-story").textContent = level.story;
  $("#intro-target").textContent =
    level.kind === "endless" ? "不限" : level.target >= Number.POSITIVE_INFINITY ? "不限" : `${level.target} 盏`;
  $("#intro-lives").textContent = `${level.lives} 羽`;
  $("#intro-wind").textContent =
    level.wind < 0.12 ? "风歇" : level.wind < 0.4 ? "微风" : level.wind < 0.7 ? "侧风" : "横风";
  $("#intro-shot").textContent = level.shot;
  $("#intro-start").firstChild.textContent =
    level.kind === "endless" ? "开始巡演" : level.kind === "daily" ? "开始今日灯阵" : "开始这一脚";
}

function beginPending() {
  if (!pendingLevel) return;
  hideModals();
  if (!save.tutorialSeen && pendingMode === "story") {
    openModal("tutorial");
    return;
  }
  startRally(pendingLevel, pendingMode);
}

function startRally(level, mode) {
  currentLevel = level;
  currentMode = mode;
  current = createRally(level, { seed: `${mode}-${level.id}-${Date.now()}` });
  paused = false;
  resultShown = false;
  recorded = false;
  resultTimer = 0;
  accumulator = 0;
  artState.particles.length = 0;
  artState.trail.length = 0;
  artState.shake = 0;
  artState.flash = 0;
  artState.kickAnim = 0;
  showScreen("game");
  $("#hud").hidden = false;
  updateHud();
  hideModals();
  audio.start();
  showToast(mode === "daily" ? "今日灯阵 · 同风同灯" : mode === "endless" ? "巡演开始 · 九十秒" : "灯会最后一夜", 1800);
}

function restartCurrent() {
  if (!currentLevel) return;
  if (currentMode === "endless") {
    const level = endlessLevel(Date.now());
    startRally(level, "endless");
  } else if (currentMode === "daily") {
    startRally(dailyLevel(localDateKey()), "daily");
  } else {
    startRally(currentLevel, "story");
  }
}

function updateHud() {
  if (!current) return;
  $("#hud-chapter").textContent =
    current.mode === "endless" ? "长街巡演" : current.mode === "daily" ? "今日灯签" : `${chapterNumber(currentLevel.chapter)} · ${currentLevel.chapterTitle}`;
  $("#hud-level").textContent = currentLevel.name;
  $("#hud-score").textContent = String(current.score).padStart(current.score > 9999 ? 5 : 4, "0");
  $("#hud-lit").textContent = current.lanternHits;
  $("#hud-target").textContent =
    current.mode === "endless" ? "∞" : String(currentLevel.target);
  $("#hud-time").textContent = formatTime(remainingTime(current));
  $("#hud-time").style.color = remainingTime(current) <= 10 ? "var(--coral)" : "";
  $("#hud-combo").textContent = `连踢 ${current.combo}`;
  $("#hud-combo").classList.toggle("hot", current.combo >= 5);
  const feathers = $("#hud-lives");
  feathers.innerHTML = "";
  for (let index = 0; index < current.maxLives; index += 1) {
    const feather = document.createElement("span");
    feather.className = `feather${index >= current.lives ? " used" : ""}`;
    feathers.appendChild(feather);
  }
  const wind = current.wind;
  const strength = Math.abs(wind);
  const windArrow = $("#wind-arrow");
  const windLabel = $("#wind-label");
  windArrow.textContent = strength < 0.06 ? "·" : wind > 0 ? "→" : "←";
  windLabel.textContent = strength < 0.06 ? "风歇" : strength < 0.35 ? "微风" : strength < 0.7 ? "侧风" : "横风";
  $("#wind-strip").style.opacity = String(0.3 + Math.min(0.7, strength));
  const hint = $("#gesture-hint");
  hint.classList.toggle("visible", !current.served || (current.time < 3.6 && current.status === "playing"));
  $("#gesture-text").textContent = current.served ? "向上划 · 踢起毽子" : "向上划 · 发球";
}

function chapterNumber(id) {
  return CHAPTERS.find((chapter) => chapter.id === id)?.number ?? "一";
}

function showToast(text, duration = 1150) {
  const toast = $("#toast");
  toast.textContent = text;
  toast.classList.add("visible");
  clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => toast.classList.remove("visible"), duration);
}

function handleEvents(events) {
  if (!events?.length) return;
  handleGameEvents(artState, events);
  for (const event of events) {
    if (event.type === "kick") {
      audio.kick(event.perfect);
      if (event.perfect) showToast("正中脚心 +", 650);
    } else if (event.type === "lantern") {
      audio.lantern(event.color, event.combo);
      showToast(`灯亮 · +${event.points}`, 800);
    } else if (event.type === "drop") {
      audio.drop();
      showToast(event.lives > 0 ? `毽子落地 · 还剩 ${event.lives} 羽` : "毽子落地", 1100);
    } else if (event.type === "obstacle") {
      audio.ui();
    } else if (event.type === "finish") {
      if (event.status === "clear") audio.clear();
      else audio.fail();
      resultTimer = 0.65;
      resultShown = false;
    }
  }
}

function tick(dt) {
  if (!current || paused) return;
  if (current.status !== "playing") {
    if (!resultShown) {
      resultTimer -= dt;
      if (resultTimer <= 0) showResult();
    }
    return;
  }
  accumulator += dt;
  let steps = 0;
  while (accumulator >= FIXED_STEP && steps < 8) {
    update(current, FIXED_STEP);
    handleEvents(current.events);
    accumulator -= FIXED_STEP;
    steps += 1;
    if (current.status !== "playing") {
      accumulator = 0;
      break;
    }
  }
  updateHud();
}

function showResult() {
  if (!current || resultShown) return;
  resultShown = true;
  if (!recorded) {
    save = recordRun(save, current);
    persistSave(save);
    recorded = true;
    updateHome();
  }
  const result = current.result ?? {};
  const clear = result.status === "clear";
  $("#result-eyebrow").textContent =
    current.mode === "daily" ? "今日灯签" : current.mode === "endless" ? "长街巡演" : clear ? "灯亮了" : "风把灯吹灭了";
  $("#result-title").textContent =
    current.mode === "daily" ? "今日收灯" : current.mode === "endless" ? "巡演收场" : clear ? "今夜收灯" : "再留一盏";
  $("#result-line").textContent = clear
    ? current.mode === "endless"
      ? "九十秒的灯都亮过了，掌声还在。"
      : "你替这条街留住了光。"
    : "毽子落地了。脚再早半步，灯就会等你。";
  const stars = result.stars ?? 0;
  const starsEl = $("#result-stars");
  starsEl.innerHTML = "";
  for (let index = 0; index < 3; index += 1) {
    const span = document.createElement("span");
    span.textContent = "★";
    if (index < stars) span.className = "on";
    starsEl.appendChild(span);
  }
  starsEl.setAttribute("aria-label", `${stars} 星`);
  $("#result-score").textContent = String(result.score ?? current.score);
  $("#result-kicks").textContent = String(result.hits ?? current.hits);
  $("#result-combo").textContent = String(result.bestCombo ?? current.bestCombo);
  $("#result-perfect").textContent = String(result.perfects ?? current.perfects);
  $("#result-misses").textContent = String(result.misses ?? current.misses);

  const best = current.mode === "daily" ? save.daily.bestScore : current.mode === "endless" ? save.endless.bestScore : levelEntry(save, currentLevel.id).bestScore;
  if (clear) {
    $("#best-line").textContent =
      best > introPreviousBest ? "新的灯谱记录。" : `灯谱最好：${best}`;
  } else {
    $("#best-line").textContent = "";
  }

  const next = current.mode === "story" ? nextLevel(currentLevel.id) : null;
  const nextButton = $("#result-next");
  if (current.mode === "story" && next) {
    nextButton.textContent = `下一盏 · ${next.name}`;
    nextButton.hidden = false;
  } else if (current.mode === "daily") {
    nextButton.textContent = "再签一次";
    nextButton.hidden = false;
  } else if (current.mode === "endless") {
    nextButton.textContent = "再巡一程";
    nextButton.hidden = false;
  } else {
    nextButton.textContent = "回到章回";
    nextButton.hidden = false;
  }
  const isFinalStory =
    current.mode === "story" && clear && currentLevel.chapter !== "trial" && (!next || next.chapter === "trial");
  $("#ending-button").hidden = !isFinalStory;
  openModal("result");
  updateHome();
  renderChapters();
}

function openEnding() {
  const storyLevels = LEVELS.filter((level) => level.chapter !== "trial");
  const storyClears = storyLevels.filter((level) => levelEntry(save, level.id).stars > 0).length;
  $("#ending-stats").innerHTML = `
    <div><span>章回</span><strong>${storyClears}/${storyLevels.length}</strong></div>
    <div><span>灯谱</span><strong>${totalStars(save)}</strong></div>
    <div><span>最高连踢</span><strong>${save.totals.bestCombo}</strong></div>
  `;
  hideModals();
  openModal("ending");
}

function nextFromResult() {
  if (!current) return;
  if (current.mode === "story") {
    const next = nextLevel(currentLevel.id);
    if (next) {
      openIntro(next);
      return;
    }
    hideModals();
    showScreen("chapters");
  } else if (current.mode === "daily") {
    hideModals();
    startRally(dailyLevel(localDateKey()), "daily");
  } else {
    hideModals();
    startRally(endlessLevel(Date.now()), "endless");
  }
}

function togglePause(force) {
  if (!current || current.status !== "playing") return;
  paused = force ?? !paused;
  if (paused) {
    openModal("pause");
  } else {
    hideModals();
  }
}

function screenToWorldX(clientX) {
  const rect = canvas.getBoundingClientRect();
  const scale = Math.min(rect.width / 100, rect.height / 160);
  const offsetX = (rect.width - 100 * scale) / 2;
  return ((clientX - rect.left - offsetX) / scale);
}

function pointerPosition(event) {
  return { x: event.clientX, y: event.clientY, t: performance.now() };
}

function onPointerDown(event) {
  if (!current || paused || current.status !== "playing") return;
  if (event.pointerType === "mouse" && event.button !== 0) return;
  audio.unlock();
  input.down = true;
  input.pointerId = event.pointerId;
  input.start = pointerPosition(event);
  input.last = input.start;
  setFootTarget(current, screenToWorldX(event.clientX));
  canvas.setPointerCapture?.(event.pointerId);
  event.preventDefault();
}

function onPointerMove(event) {
  if (!input.down || input.pointerId !== event.pointerId) return;
  if (!current || paused) return;
  input.last = pointerPosition(event);
  setFootTarget(current, screenToWorldX(event.clientX));
  event.preventDefault();
}

function onPointerUp(event) {
  if (!input.down || input.pointerId !== event.pointerId) return;
  const end = pointerPosition(event);
  input.down = false;
  input.pointerId = null;
  if (!current || paused || current.status !== "playing") return;
  setFootTarget(current, screenToWorldX(event.clientX));
  const start = input.start ?? end;
  const dx = end.x - start.x;
  const dy = end.y - start.y;
  const length = Math.hypot(dx, dy);
  if (length < 12) {
    showToast("向上划一下，把毽子踢起来。", 900);
    return;
  }
  const power = 58 + Math.min(1, length / 175) * 46;
  const result = kick(current, { dx, dy, power });
  if (result.ok) {
    handleEvents(current.events);
    updateHud();
  } else if (result.reason === "reach") {
    showToast("脚离毽子还差一点。", 850);
  } else if (result.reason === "height") {
    showToast("等毽子落近一点再踢。", 850);
  }
}

function onKeyDown(event) {
  if (event.key === "Escape") {
    if (activeScreen === "game") togglePause();
    return;
  }
  if (activeScreen !== "game" || !current || paused || current.status !== "playing") return;
  if (event.key === "ArrowLeft" || event.key === "a" || event.key === "A") {
    setFootTarget(current, current.footTarget - 7);
    event.preventDefault();
  } else if (event.key === "ArrowRight" || event.key === "d" || event.key === "D") {
    setFootTarget(current, current.footTarget + 7);
    event.preventDefault();
  } else if (event.key === " " || event.key === "ArrowUp" || event.key === "w" || event.key === "W") {
    const result = kick(current, { dx: 0, dy: -12, power: 88 });
    if (result.ok) handleEvents(current.events);
    event.preventDefault();
  }
}

function onVisibilityChange() {
  if (document.hidden && current && current.status === "playing" && !paused) togglePause(true);
}

function updateToggleSettings() {
  $("#setting-sound").checked = save.settings.sound;
  $("#setting-motion").checked = save.settings.motion;
  $("#sound-button").textContent = save.settings.sound ? "声" : "静";
}

function updateVersion() {
  const version = document.querySelector('meta[name="app-version"]')?.content?.trim() || "0.9.2";
  $("#app-version").textContent = `版本 ${version} · TapTap H5`;
  $("#about-version").textContent = version;
}

function isStandalone() {
  return (
    window.matchMedia?.("(display-mode: standalone)")?.matches ||
    window.navigator.standalone === true
  );
}

function updateInstallButton() {
  const button = $("#install-button");
  if (!button) return;
  const ios = /iPad|iPhone|iPod/.test(navigator.userAgent);
  button.hidden = isStandalone() || (!installPrompt && !ios);
}

function openBackup() {
  restoreArmed = false;
  $("#import-save-button").textContent = "用输入框内容恢复";
  $("#backup-code").value = exportSave(save);
  openModal("backup");
}

async function copyBackup() {
  const text = $("#backup-code").value;
  try {
    await navigator.clipboard.writeText(text);
    showToast("备份码已复制。", 1800);
  } catch {
    $("#backup-code").focus();
    $("#backup-code").select();
    showToast("请长按输入框选择并复制。", 2200);
  }
}

function restoreBackup() {
  if (!restoreArmed) {
    restoreArmed = true;
    $("#import-save-button").textContent = "再点一次覆盖并恢复";
    window.setTimeout(() => {
      restoreArmed = false;
      $("#import-save-button").textContent = "用输入框内容恢复";
    }, 3200);
    return;
  }
  try {
    save = importSave($("#backup-code").value);
    persistSave(save);
    restoreArmed = false;
    $("#import-save-button").textContent = "用输入框内容恢复";
    updateToggleSettings();
    updateVersion();
    updateHome();
    renderChapters();
    renderRecords();
    hideModals();
    showScreen("home");
    showToast("灯谱已恢复。", 1800);
  } catch {
    restoreArmed = false;
    $("#import-save-button").textContent = "用输入框内容恢复";
    showToast("备份码无效，未覆盖当前灯谱。", 2200);
  }
}

function shareUrl() {
  const configured = document.querySelector('meta[name="share-url"]')?.content?.trim();
  if (configured) return configured;
  const url = new URL(location.href);
  url.search = "";
  url.hash = "";
  return url.href;
}

function saveSettings() {
  save.settings.sound = $("#setting-sound").checked;
  save.settings.motion = $("#setting-motion").checked;
  audio.setEnabled(save.settings.sound);
  persistSave(save);
  updateToggleSettings();
}

function resetSave() {
  if (!resetArmed) {
    resetArmed = true;
    $("#reset-save").textContent = "再点一次，清空全部灯谱";
    window.setTimeout(() => {
      resetArmed = false;
      $("#reset-save").textContent = "清除本地记录";
    }, 3200);
    return;
  }
  save = defaultSave();
  persistSave(save);
  resetArmed = false;
  $("#reset-save").textContent = "清除本地记录";
  audio.setEnabled(save.settings.sound);
  updateToggleSettings();
  updateHome();
  renderChapters();
  renderRecords();
  hideModals();
  showScreen("home");
  showToast("灯谱已清空。");
}

function bindEvents() {
  $("#continue-button").addEventListener("click", () => {
    audio.unlock();
    audio.ui();
    const firstUncleared = LEVELS.find((level) => isLevelUnlocked(save, level.id) && levelEntry(save, level.id).stars === 0);
    openIntro(firstUncleared ?? LEVELS[0]);
  });
  $("#chapters-button").addEventListener("click", () => {
    audio.ui();
    renderChapters();
    showScreen("chapters");
  });
  $("#records-button").addEventListener("click", () => {
    audio.ui();
    renderRecords();
    showScreen("records");
  });
  $("#daily-button").addEventListener("click", () => {
    audio.unlock();
    audio.ui();
    openDaily();
  });
  $("#endless-button").addEventListener("click", () => {
    audio.unlock();
    audio.ui();
    openEndless();
  });
  $("#how-to-button").addEventListener("click", () => {
    audio.ui();
    openModal("howto");
  });
  $("#home-settings").addEventListener("click", () => {
    audio.ui();
    updateToggleSettings();
    openModal("settings");
  });
  for (const button of $$("[data-go]")) {
    button.addEventListener("click", () => {
      audio.ui();
      if (button.dataset.go === "home") showScreen("home");
    });
  }
  for (const button of $$("[data-close-modal]")) {
    button.addEventListener("click", () => {
      audio.ui();
      closeModal();
    });
  }
  $("#intro-start").addEventListener("click", () => {
    audio.ui();
    beginPending();
  });
  $("#tutorial-start").addEventListener("click", () => {
    save.tutorialSeen = true;
    persistSave(save);
    audio.ui();
    if (pendingLevel) startRally(pendingLevel, pendingMode);
  });
  $("#pause-button").addEventListener("click", () => {
    audio.ui();
    togglePause(true);
  });
  $("#resume-button").addEventListener("click", () => {
    audio.ui();
    togglePause(false);
  });
  $("#restart-button").addEventListener("click", () => {
    audio.ui();
    restartCurrent();
  });
  $("#quit-button").addEventListener("click", () => {
    audio.ui();
    paused = false;
    current = null;
    hideModals();
    renderChapters();
    showScreen("chapters");
  });
  $("#result-next").addEventListener("click", () => {
    audio.ui();
    nextFromResult();
  });
  $("#result-retry").addEventListener("click", () => {
    audio.ui();
    restartCurrent();
  });
  $("#ending-button").addEventListener("click", () => {
    audio.ui();
    openEnding();
  });
  $("#ending-trial").addEventListener("click", () => {
    audio.ui();
    const trial = LEVELS.find((level) => level.chapter === "trial");
    if (trial) openIntro(trial);
  });
  $("#ending-back").addEventListener("click", () => {
    audio.ui();
    hideModals();
    current = null;
    renderChapters();
    showScreen("chapters");
  });
  $("#result-share").addEventListener("click", shareResult);
  $("#result-back").addEventListener("click", () => {
    audio.ui();
    hideModals();
    current = null;
    renderChapters();
    showScreen(currentMode === "daily" || currentMode === "endless" ? "home" : "chapters");
  });
  $("#sound-button").addEventListener("click", () => {
    save.settings.sound = !save.settings.sound;
    audio.setEnabled(save.settings.sound);
    persistSave(save);
    updateToggleSettings();
    audio.ui();
  });
  $("#setting-sound").addEventListener("change", saveSettings);
  $("#setting-motion").addEventListener("change", saveSettings);
  $("#replay-howto").addEventListener("click", () => {
    audio.ui();
    openModal("howto");
  });
  $("#about-button").addEventListener("click", () => {
    audio.ui();
    openModal("credits");
  });
  $("#backup-button").addEventListener("click", () => {
    audio.ui();
    openBackup();
  });
  $("#account-button").addEventListener("click", () => {
    audio.ui();
    openLogin();
  });
  $("#tap-login").addEventListener("click", connectTapTap);
  $("#skip-login").addEventListener("click", () => {
    markLoginNoticeSeen();
    hideModals();
  });
  $("#copy-save").addEventListener("click", () => {
    audio.ui();
    copyBackup();
  });
  $("#import-save-button").addEventListener("click", () => {
    audio.ui();
    restoreBackup();
  });
  $("#install-button").addEventListener("click", async () => {
    audio.ui();
    if (!installPrompt) {
      showToast("Safari：点分享，再选“添加到主屏幕”。", 2600);
      return;
    }
    installPrompt.prompt();
    try {
      await installPrompt.userChoice;
    } catch {
      // The platform may reject a dismissed prompt.
    }
    installPrompt = null;
    updateInstallButton();
  });
  $("#reset-save").addEventListener("click", resetSave);

  canvas.addEventListener("pointerdown", onPointerDown);
  canvas.addEventListener("pointermove", onPointerMove);
  canvas.addEventListener("pointerup", onPointerUp);
  canvas.addEventListener("pointercancel", () => {
    input.down = false;
    input.pointerId = null;
  });
  window.addEventListener("keydown", onKeyDown);
  document.addEventListener("visibilitychange", onVisibilityChange);
  window.addEventListener("resize", resizeCanvas);
}

async function shareResult() {
  if (!current) return;
  audio.ui();
  const result = current.result ?? {};
  const modeText =
    current.mode === "daily" ? "今日灯签" : current.mode === "endless" ? "长街巡演" : currentLevel?.name ?? "灯会";
  const title = "一羽 · 灯会毽子";
  const text = `我在《${title}》的${modeText}里收了 ${result.score ?? current.score} 分，最高连踢 ${result.bestCombo ?? current.bestCombo}。来替晚归的人留一盏灯。`;
  const url = shareUrl();
  if (navigator.share) {
    try {
      await navigator.share({ title, text, url });
      return;
    } catch {
      // The user may cancel the native sheet; fall through to copying.
    }
  }
  try {
    await navigator.clipboard.writeText(`${text} ${url}`);
    showToast("灯谱已复制，去分享吧。", 1800);
  } catch {
    showToast("长按地址栏，把这一夜分享出去。", 1800);
  }
}

function resizeCanvas() {
  const rect = frame.getBoundingClientRect();
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  view.width = Math.max(1, rect.width);
  view.height = Math.max(1, rect.height);
  canvas.width = Math.round(view.width * dpr);
  canvas.height = Math.round(view.height * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}

function paintAmbient(dt) {
  ambient.time += dt * 0.4;
  ambient.shuttle.x = 50 + Math.sin(ambient.time * 0.6) * 14;
  ambient.shuttle.y = 111 + Math.sin(ambient.time * 1.1) * 3;
  ambient.footX = 50 + Math.sin(ambient.time * 0.5) * 6;
  ambient.wind = Math.sin(ambient.time * 0.24) * 0.32;
  ambient.events = [];
  drawScene(ctx, ambient, artState, view.width, view.height, dt);
}

function loop(now) {
  const dt = Math.min(0.05, Math.max(0, (now - lastTime) / 1000));
  lastTime = now;
  if (current && activeScreen === "game") {
    if (!save.settings.motion) {
      artState.particles = [];
      artState.shake = 0;
    }
    tick(dt);
    drawScene(ctx, current, artState, view.width, view.height, dt);
  } else if (activeScreen === "game" && pendingLevel) {
    const preview = createRallyPreview();
    drawScene(ctx, preview, artState, view.width, view.height, dt);
  } else {
    paintAmbient(dt);
  }
  requestAnimationFrame(loop);
}

let previewCache = null;
function createRallyPreview() {
  if (previewCache?.levelId === pendingLevel.id) {
    previewCache.time += 0.016;
    previewCache.shuttle.x = 50 + Math.sin(previewCache.time * 0.8) * 10;
    previewCache.shuttle.y = 113 + Math.sin(previewCache.time) * 2;
    return previewCache;
  }
  previewCache = createRally(pendingLevel, { seed: `preview-${pendingLevel.id}` });
  previewCache.status = "idle";
  previewCache.shuttle.x = 50;
  previewCache.shuttle.y = 113;
  previewCache.wind = pendingLevel.wind * 0.35;
  return previewCache;
}

function init() {
  resizeCanvas();
  bindEvents();
  renderChapters();
  renderRecords();
  updateToggleSettings();
  updateVersion();
  updateHome();
  showScreen("home");
  if ("serviceWorker" in navigator && location.protocol.startsWith("http")) {
    navigator.serviceWorker.register("./sw.js").catch(() => {});
  }
  window.addEventListener("beforeinstallprompt", (event) => {
    event.preventDefault();
    installPrompt = event;
    updateInstallButton();
  });
  window.addEventListener("appinstalled", () => {
    installPrompt = null;
    updateInstallButton();
    showToast("已经装到主屏幕。", 1800);
  });
  updateInstallButton();
  const inTapTap = isTapTapHost();
  $("#account-button").hidden = !inTapTap;
  if (inTapTap && !hasSeenLoginNotice()) openLogin();
  requestAnimationFrame(loop);
}

init();
