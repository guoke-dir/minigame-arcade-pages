import { LEVELS } from "./levels.js";
import { CHAPTERS, chapterForIndex, levelsInChapter } from "./chapters.js";
import {
  DAYS,
  MAX_TIDE,
  SPECIES,
  applyLocks,
  bondText,
  clamp,
  clampTide,
  dailyLevel,
  elevationAt,
  evaluateLevel,
  hintFor,
  idealText,
  isDayLocked,
  normalizePlan,
  requirementText,
  sanitizeProgress,
} from "./engine.js";
import { summarizeJournal } from "./journal.js";
import { CHART, chartSvg, sceneSvg, speciesIcon, tideFromChartY, uiIcon } from "./art.js";
import { pluck, setSound, splash, tap, warn, win } from "./audio.js";
import { renderShareCard, shareFileName } from "./share.js";

const SAVE_KEY = "lagoon-six-days.progress.v2";
const LEGACY_SAVE_KEY = "lagoon-six-days.progress.v1";
const $ = (id) => document.getElementById(id);

const elements = {
  titleScreen: $("titleScreen"),
  titleProgress: $("titleProgress"),
  gameScreen: $("gameScreen"),
  startButton: $("startButton"),
  dailyButton: $("dailyButton"),
  dailyStatus: $("dailyStatus"),
  levelRail: $("levelRail"),
  howButton: $("howButton"),
  journalButton: $("journalButton"),
  settingsButton: $("settingsButton"),
  backButton: $("backButton"),
  soundButton: $("soundButton"),
  levelKicker: $("levelKicker"),
  levelTitle: $("levelTitle"),
  levelSubtitle: $("levelSubtitle"),
  levelBrief: $("levelBrief"),
  levelNote: $("levelNote"),
  helpButton: $("helpButton"),
  chartWrap: $("chartWrap"),
  lockedNotice: $("lockedNotice"),
  dayReadoutLabel: $("dayReadoutLabel"),
  tideReadout: $("tideReadout"),
  dayPrev: $("dayPrev"),
  dayNext: $("dayNext"),
  tideDown: $("tideDown"),
  tideUp: $("tideUp"),
  sceneDay: $("sceneDay"),
  sceneWrap: $("sceneWrap"),
  aliveSummary: $("aliveSummary"),
  speciesList: $("speciesList"),
  resetButton: $("resetButton"),
  undoButton: $("undoButton"),
  hintButton: $("hintButton"),
  runButton: $("runButton"),
  sheetBackdrop: $("sheetBackdrop"),
  howSheet: $("howSheet"),
  detailSheet: $("detailSheet"),
  settingsSheet: $("settingsSheet"),
  detailContent: $("detailContent"),
  resultOverlay: $("resultOverlay"),
  resultStars: $("resultStars"),
  resultKicker: $("resultKicker"),
  resultTitle: $("resultTitle"),
  resultMessage: $("resultMessage"),
  resultSummary: $("resultSummary"),
  replayButton: $("replayButton"),
  nextButton: $("nextButton"),
  settingsSound: $("settingsSound"),
  settingsSoundValue: $("settingsSoundValue"),
  replayTutorialButton: $("replayTutorialButton"),
  installAppButton: $("installAppButton"),
  installAppValue: $("installAppValue"),
  resetProgressButton: $("resetProgressButton"),
  settingsResetValue: $("settingsResetValue"),
  journalSheet: $("journalSheet"),
  journalContent: $("journalContent"),
  shareSheet: $("shareSheet"),
  sharePreview: $("sharePreview"),
  saveShareButton: $("saveShareButton"),
  systemShareButton: $("systemShareButton"),
  shareButton: $("shareButton"),
  toast: $("toast"),
};

function readProgress() {
  for (const key of [SAVE_KEY, LEGACY_SAVE_KEY]) {
    try {
      const raw = window.localStorage.getItem(key);
      if (raw) return JSON.parse(raw);
    } catch {
      // Try the next save key.
    }
  }
  return null;
}

let progress = sanitizeProgress(readProgress(), LEVELS);
let currentLevel = LEVELS[0];
let currentIndex = 0;
let currentMode = "level";
let plan = [...currentLevel.start];
let selectedDay = 0;
let previewTide = plan[0];
let revealDay = -1;
let evaluation = evaluateLevel(currentLevel, plan);
let busy = false;
let runToken = 0;
let dragging = false;
let dragPointer = null;
let activeSheet = null;
let lastSuccess = false;
let toastTimer = 0;
let draftTimer = 0;
let sheetReturnFocus = null;
let resetArmed = false;
let resetTimer = 0;
let deferredInstallPrompt = null;
let shareFileNameValue = "lagoon-six-tides.png";
let planHistory = [];
let sessionActive = false;
const PLAN_HISTORY_LIMIT = 30;

function saveProgress() {
  try {
    window.localStorage.setItem(SAVE_KEY, JSON.stringify(progress));
  } catch {
    // Storage can be unavailable in private browsing; the session still works.
  }
}

function rememberPlan() {
  planHistory.push({ plan: [...plan], selectedDay });
  if (planHistory.length > PLAN_HISTORY_LIMIT) planHistory.shift();
}

function undoPlan() {
  if (busy) return;
  const previous = planHistory.pop();
  if (!previous) {
    showToast("已经回到这一池的起笔位置。");
    return;
  }
  plan = applyLocks(currentLevel, previous.plan);
  selectedDay = clamp(previous.selectedDay, 0, DAYS - 1);
  previewTide = plan[selectedDay];
  revealDay = -1;
  evaluation = evaluateLevel(currentLevel, plan);
  scheduleDraftSave();
  renderAll();
  tap();
  showToast("已撤回上一笔潮线。");
}

function localDateKey(date = new Date()) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function showToast(message, duration = 2600) {
  window.clearTimeout(toastTimer);
  elements.toast.textContent = message;
  elements.toast.classList.remove("is-hidden");
  toastTimer = window.setTimeout(() => elements.toast.classList.add("is-hidden"), duration);
}

function starsMarkup(stars, label = "星级") {
  return Array.from({ length: 3 }, (_, index) => {
    const empty = index >= stars ? " is-empty" : "";
    return `<span class="star${empty}">★</span>`;
  }).join("");
}

function renderIcons() {
  elements.backButton.innerHTML = uiIcon("back");
  elements.soundButton.innerHTML = uiIcon(progress.sound ? "sound" : "mute");
  elements.soundButton.setAttribute("aria-label", progress.sound ? "关闭声音" : "打开声音");
  document.querySelectorAll(".sheet-close").forEach((button) => {
    button.innerHTML = uiIcon("close");
  });
  document.querySelectorAll("[data-icon]").forEach((slot) => {
    slot.innerHTML = uiIcon(slot.dataset.icon);
  });
}

function nextUnfinishedIndex() {
  const available = Math.min(progress.unlocked, LEVELS.length);
  for (let index = 0; index < available; index += 1) {
    if (!progress.completed[LEVELS[index].id]) return index;
  }
  return Math.max(0, available - 1);
}

function renderTitle(showScreen = true) {
  const nextIndex = nextUnfinishedIndex();
  const hasAnyProgress = Object.keys(progress.completed).length > 0;
  const journal = summarizeJournal(progress, LEVELS, localDateKey());
  elements.startButton.textContent = hasAnyProgress
    ? `继续观察 · ${LEVELS[nextIndex].title}`
    : "开始观察";
  elements.titleProgress.textContent = journal.completedCount
    ? `已完成 ${journal.completedCount} / ${LEVELS.length} 池 · ${journal.totalStars} / ${journal.maxStars} 星 · 图鉴 ${journal.discoveredCount} / ${journal.totalSpecies}`
    : `0 / ${LEVELS.length} 池 · 每池最多 3 星 · 图鉴 0 / ${journal.totalSpecies}`;
  elements.journalButton.textContent = `潮间图鉴 · ${journal.discoveredCount}/${journal.totalSpecies}`;

  elements.levelRail.innerHTML = journal.chapterStats.map((chapter) => {
    const chapterLevels = levelsInChapter(chapter, LEVELS);
    const complete = chapter.done === chapter.total;
    const items = chapterLevels.map((level, offset) => {
      const index = chapter.start + offset;
      const locked = index >= progress.unlocked;
      const stars = progress.stars[level.id] || 0;
      const starText = locked ? "锁" : stars ? "★".repeat(stars) : "···";
      const classes = [
        "level-chip",
        locked ? "is-locked" : "",
        index === nextIndex && !locked ? "is-current" : "",
      ]
        .filter(Boolean)
        .join(" ");
      return `<button class="${classes}" type="button" data-level="${index}" ${
        locked ? "disabled" : ""
      } aria-label="${chapter.title}，第 ${index + 1} 池 ${level.title}${locked ? "，尚未解锁" : `，${stars} 星`}">
        <span class="rail-num">${String(index + 1).padStart(2, "0")}</span>
        <span class="rail-stars">${starText}</span>
      </button>`;
    }).join("");
    return `<section class="chapter-block ${complete ? "is-complete" : ""}">
      <div class="chapter-heading">
        <span class="chapter-title">${chapter.title}</span>
        <span class="chapter-count">${chapter.done}/${chapter.total} · ${chapter.stars}/${chapter.maxStars}★</span>
      </div>
      <div class="chapter-levels">${items}</div>
    </section>`;
  }).join("");

  const today = progress.daily[localDateKey()];
  elements.dailyStatus.innerHTML = today?.stars
    ? `今日记录 · <span class="daily-stars">${"★".repeat(today.stars)}</span>${
        journal.streak.current > 1 ? ` · 连续 ${journal.streak.current} 天` : ""
      }`
    : "一池一画 · 每天换新";

  if (showScreen) {
    elements.titleScreen.classList.remove("is-hidden");
    elements.gameScreen.classList.add("is-hidden");
  }
}

function updateDayReadout() {
  elements.dayReadoutLabel.textContent = `第 ${selectedDay + 1} 日`;
  elements.tideReadout.textContent = `潮位 ${plan[selectedDay]}`;
  elements.dayPrev.disabled = selectedDay === 0;
  elements.dayNext.disabled = selectedDay === DAYS - 1;
  const locked = isDayLocked(currentLevel, selectedDay);
  elements.tideDown.disabled = locked;
  elements.tideUp.disabled = locked;
}

function renderScene(phase = 0) {
  elements.sceneDay.textContent =
    revealDay >= 0
      ? `第 ${selectedDay + 1} 日 · 潮位 ${previewTide.toFixed(1)}`
      : `第 ${selectedDay + 1} 日 · 潮位 ${plan[selectedDay]}`;
  elements.sceneWrap.innerHTML = sceneSvg(
    currentLevel,
    evaluation,
    previewTide,
    selectedDay,
    revealDay,
    phase,
  );
}

function renderSpecies() {
  const total = evaluation.habitats.length;
  const allAlive = evaluation.aliveCount === total;
  elements.aliveSummary.textContent = `${evaluation.aliveCount} / ${total} 可活`;
  elements.aliveSummary.classList.toggle("is-warning", !allAlive);
  elements.speciesList.innerHTML = evaluation.habitats
    .map((habitat, index) => {
      const species = SPECIES[habitat.species] ?? SPECIES.barnacle;
      const requirement = requirementText(habitat.need).join(" · ") || "维持当前节奏";
      const bond = habitat.bond ? ` · ${bondText(habitat.bond)}` : "";
      const migration = habitat.migrations?.length
        ? ` · 第 ${habitat.migrations[0].day + 1} 日起阶 ${habitat.migrations[0].elevation}`
        : "";
      const pips = habitat.wet
        .map((wet, day) => {
          const classes = [
            "pip",
            wet ? "is-wet" : "is-dry",
            day === selectedDay ? "is-today" : "",
            revealDay >= 0 && day > revealDay ? "is-muted" : "",
          ]
            .filter(Boolean)
            .join(" ");
          return `<span class="${classes}" title="第 ${day + 1} 日${wet ? "浸水" : "晾干"}"></span>`;
        })
        .join("");
      const stateLabel =
        habitat.idle === "thriving" ? "舒适" : habitat.idle === "alive" ? "可活" : "告急";
      return `<button class="species-row status-${habitat.idle}" type="button" data-species-index="${index}" aria-label="${species.name}，${stateLabel}，查看详情">
        <span class="species-icon-wrap">${speciesIcon(habitat.species)}</span>
        <span class="species-body">
          <span class="species-title">
            <span class="species-name">${species.name}</span>
            <span class="species-elevation">阶 ${habitat.elevation}${
              habitat.retention ? ` · 蓄 ${habitat.retention}` : ""
            }${migration}</span>
          </span>
          <span class="species-requirement">${requirement}${bond}</span>
          <span class="pips">${pips}</span>
        </span>
        <span class="species-state ${habitat.idle}">${stateLabel}</span>
      </button>`;
    })
    .join("");
}

function renderAll() {
  elements.levelTitle.textContent = currentLevel.title;
  const chapter = chapterForIndex(currentIndex);
  elements.levelSubtitle.textContent = currentLevel.subtitle ?? "";
  elements.levelNote.textContent =
    currentLevel.note ??
    "今日潮池由日期生成，住户和潮线每天换一组。先看低处，再给高处留出退潮。";
  elements.levelBrief.open =
    currentMode === "level" &&
    (currentIndex === 0 ||
      currentIndex === chapter.start ||
      currentLevel.habitats.some((habitat) => habitat.migrations?.length) ||
      currentLevel.locked?.some((tide) => tide !== null));
  elements.levelKicker.textContent =
    currentMode === "daily"
      ? `${currentLevel.dateKey.slice(5).replace("-", ".")} · 今日潮池`
      : `${chapter.title} · 第 ${currentIndex + 1} 池`;
  const lockedDays = (currentLevel.locked || [])
    .map((tide, day) => (tide === null || tide === undefined ? null : `第 ${day + 1} 日 ${tide}`))
    .filter(Boolean);
  elements.lockedNotice.textContent = lockedDays.length
    ? `风暴日固定：${lockedDays.join("、")}，只需调整其余日子。`
    : "";
  elements.lockedNotice.classList.toggle("is-hidden", !lockedDays.length);
  elements.chartWrap.innerHTML = chartSvg(plan, selectedDay, revealDay, currentLevel.locked || []);
  updateDayReadout();
  renderScene();
  renderSpecies();
  elements.undoButton.disabled = planHistory.length === 0;
}

function cancelRun() {
  runToken += 1;
  busy = false;
  revealDay = -1;
  elements.runButton.disabled = false;
  const label = elements.runButton.querySelector("span");
  if (label) label.textContent = "看潮起潮落";
}

function enterLevel(index) {
  if (index < 0 || index >= Math.min(progress.unlocked, LEVELS.length)) {
    showToast("先让上一池的居民都活下来，才能打开这里。");
    return;
  }
  cancelRun();
  planHistory = [];
  currentMode = "level";
  currentIndex = index;
  currentLevel = LEVELS[index];
  const stored = progress.plans[currentLevel.id];
  plan = applyLocks(currentLevel, stored ?? currentLevel.start);
  beginSession();
}

function enterDaily() {
  cancelRun();
  planHistory = [];
  const dateKey = localDateKey();
  currentMode = "daily";
  currentIndex = -1;
  currentLevel = dailyLevel(dateKey);
  const stored = progress.daily[dateKey]?.plan;
  plan = applyLocks(currentLevel, stored ?? currentLevel.start);
  beginSession();
}

function beginSession() {
  sessionActive = true;
  selectedDay = 0;
  previewTide = plan[0];
  revealDay = -1;
  evaluation = evaluateLevel(currentLevel, plan);
  const discovered = new Set(progress.discovered ?? []);
  const fresh = evaluation.habitats
    .map((habitat) => habitat.species)
    .filter((species) => !discovered.has(species));
  if (fresh.length) {
    progress.discovered = [...discovered, ...fresh];
    saveProgress();
  }
  elements.titleScreen.classList.add("is-hidden");
  elements.gameScreen.classList.remove("is-hidden");
  renderAll();
  window.scrollTo(0, 0);
  if (currentMode === "level" && currentIndex === 0 && !progress.tutorialSeen) {
    progress.tutorialSeen = true;
    saveProgress();
    openSheet("howSheet");
  }
}

function backToTitle() {
  cancelRun();
  flushDraftSave();
  sessionActive = false;
  closeSheets();
  elements.resultOverlay.classList.add("is-hidden");
  renderTitle();
  window.scrollTo(0, 0);
}

function flushDraftSave() {
  window.clearTimeout(draftTimer);
  if (busy || !sessionActive) return;
  if (currentMode === "level") {
    progress.plans[currentLevel.id] = [...plan];
  } else {
    const dateKey = currentLevel.dateKey;
    progress.daily[dateKey] = {
      stars: progress.daily[dateKey]?.stars ?? 0,
      plan: [...plan],
    };
  }
  saveProgress();
}

function scheduleDraftSave() {
  window.clearTimeout(draftTimer);
  draftTimer = window.setTimeout(flushDraftSave, 240);
}

function setTide(day, value, withSound = true) {
  if (busy) return;
  const safeDay = clamp(Math.trunc(day), 0, DAYS - 1);
  if (isDayLocked(currentLevel, safeDay)) {
    selectedDay = safeDay;
    previewTide = plan[safeDay];
    revealDay = -1;
    renderAll();
    showToast(`第 ${safeDay + 1} 日是风暴日，潮位固定在 ${plan[safeDay]}。调整其余日子吧。`);
    return;
  }
  const next = clampTide(value);
  const changed = plan[safeDay] !== next;
  selectedDay = safeDay;
  if (changed) {
    rememberPlan();
    plan[safeDay] = next;
    evaluation = evaluateLevel(currentLevel, plan);
    previewTide = next;
    revealDay = -1;
    scheduleDraftSave();
    if (withSound) pluck(next);
  }
  renderAll();
}

function selectDay(day) {
  if (busy) return;
  selectedDay = clamp(Math.trunc(day), 0, DAYS - 1);
  previewTide = plan[selectedDay];
  revealDay = -1;
  renderAll();
}

function chartCoordinates(event) {
  const svg = elements.chartWrap.querySelector("svg");
  if (!svg) return null;
  const rect = svg.getBoundingClientRect();
  if (!rect.width || !rect.height) return null;
  return {
    x: ((event.clientX - rect.left) / rect.width) * CHART.width,
    y: ((event.clientY - rect.top) / rect.height) * CHART.height,
  };
}

function dayFromChartX(x) {
  const plotWidth = CHART.width - CHART.left - CHART.right;
  return clamp(Math.floor(((x - CHART.left) / plotWidth) * DAYS), 0, DAYS - 1);
}

function handleChartPointer(event) {
  if (busy) return;
  const point = chartCoordinates(event);
  if (!point) return;
  const day = dayFromChartX(point.x);
  const tide = tideFromChartY(point.y);
  event.preventDefault();
  setTide(day, tide);
}

function openSheet(id) {
  closeSheets(false);
  const sheet = $(id);
  if (!sheet) return;
  sheetReturnFocus = document.activeElement;
  activeSheet = sheet;
  elements.sheetBackdrop.classList.remove("is-hidden");
  sheet.classList.remove("is-hidden");
  const close = sheet.querySelector(".sheet-close");
  if (close) window.setTimeout(() => close.focus(), 40);
}

function closeSheets(restoreFocus = true) {
  [
    elements.howSheet,
    elements.detailSheet,
    elements.settingsSheet,
    elements.journalSheet,
    elements.shareSheet,
  ].forEach((sheet) => sheet?.classList.add("is-hidden"));
  elements.sheetBackdrop.classList.add("is-hidden");
  document.body.classList.remove("share-open");
  activeSheet = null;
  if (restoreFocus && sheetReturnFocus?.isConnected) {
    sheetReturnFocus.focus();
  }
  sheetReturnFocus = null;
}

function renderDetail(index) {
  const habitat = evaluation.habitats[index];
  if (!habitat) return;
  const species = SPECIES[habitat.species] ?? SPECIES.barnacle;
  const stateLabel =
    habitat.idle === "thriving" ? "舒适" : habitat.idle === "alive" ? "可活" : "告急";
  const required = requirementText(habitat.need);
  const ideal = idealText(habitat);
  const bond = bondText(habitat.bond);
  const migrationText = habitat.migrations?.length
    ? habitat.migrations
        .map((migration) => `第 ${migration.day + 1} 日起移至第 ${migration.elevation} 级`)
        .join("，")
    : "本周不换阶";
  const forecasts = habitat.wet
    .map(
      (wet, day) =>
        `<span class="pip ${wet ? "is-wet" : "is-dry"} ${
          day === selectedDay ? "is-today" : ""
        }" title="第 ${day + 1} 日${wet ? "浸水" : "晾干"}"></span>`,
    )
    .join("");
  const bondNote =
    habitat.bond && habitat.together !== null
      ? `当前与${SPECIES[habitat.bond.with]?.name ?? "邻居"}同湿 ${habitat.together} 天。`
      : "";

  elements.detailContent.innerHTML = `
    <div class="detail-hero">
      <span class="species-icon-wrap">${speciesIcon(habitat.species)}</span>
      <div>
        <h2 id="detailTitle">${species.name}</h2>
        <p class="detail-latin">${species.latin}</p>
      </div>
      <span class="species-state ${habitat.idle}">${stateLabel}</span>
    </div>
    <p class="detail-note">${species.note}</p>
    <div class="detail-grid">
      <div class="detail-stat"><span>石阶高度</span><strong>第 ${elevationAt(habitat, selectedDay)} 级</strong></div>
      <div class="detail-stat"><span>蓄水余量</span><strong>${habitat.retention ? `${habitat.retention} 天` : "不蓄水"}</strong></div>
      <div class="detail-stat"><span>实际浸润</span><strong>${habitat.wetCount} 湿 / ${habitat.dryCount} 干</strong></div>
      <div class="detail-stat"><span>最长连续</span><strong>${habitat.maxWetRun} 湿 · ${habitat.maxDryRun} 干</strong></div>
    </div>
    <div class="detail-section">
      <h3>本周换阶</h3>
      <div class="detail-tags"><span class="detail-tag ${habitat.migrations?.length ? "is-bond" : ""}">${migrationText}</span></div>
    </div>
    <div class="detail-section">
      <h3>必须满足</h3>
      <div class="detail-tags">${(required.length ? required : ["维持当前节奏"])
        .map((item) => `<span class="detail-tag">${item}</span>`)
        .join("")}</div>
    </div>
    <div class="detail-section">
      <h3>舒适偏好</h3>
      <div class="detail-tags"><span class="detail-tag">${ideal}</span></div>
    </div>
    ${
      bond
        ? `<div class="detail-section"><h3>邻里关系</h3><div class="detail-tags">
            <span class="detail-tag is-bond">${bond}</span>
            ${bondNote ? `<span class="detail-tag ${habitat.bondOk ? "" : "is-warning"}">${bondNote}</span>` : ""}
          </div></div>`
        : ""
    }
    <div class="detail-section">
      <h3>六日浸润</h3>
      <div class="detail-forecast">${forecasts}</div>
    </div>
    <p class="detail-hint-line">潮位达到或超过住户当天的石阶时浸水${
      habitat.retention ? `；水退后还会多湿 ${habitat.retention} 天` : ""
    }。</p>
  `;
  openSheet("detailSheet");
}

function hint() {
  if (busy) return;
  const next = hintFor(currentLevel, plan);
  if (!next) {
    showToast("这条潮线已经能拿三星了。按“看潮起潮落”验证一下。");
    tap();
    return;
  }
  selectedDay = next.day;
  setTide(next.day, next.tide, false);
  tap();
  showToast(`提示：第 ${next.day + 1} 日先试潮位 ${next.tide}。其余几天还可以自己调。`, 3600);
}

function resetPlan() {
  if (busy) return;
  rememberPlan();
  plan = applyLocks(currentLevel, currentLevel.start);
  selectedDay = 0;
  previewTide = plan[0];
  revealDay = -1;
  evaluation = evaluateLevel(currentLevel, plan);
  scheduleDraftSave();
  renderAll();
  tap();
  showToast("潮线回到第一天的起笔。");
}

function easeInOutCubic(value) {
  return value < 0.5 ? 4 * value ** 3 : 1 - (-2 * value + 2) ** 3 / 2;
}

function animateDay(day, token) {
  selectedDay = day;
  revealDay = day;
  elements.chartWrap.innerHTML = chartSvg(plan, day, day);
  updateDayReadout();
  const from = day === 0 ? Math.max(0, plan[0] - 2) : plan[day - 1];
  const to = plan[day];
  const reduceMotion = window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches;
  if (reduceMotion) {
    previewTide = to;
    renderScene(day);
    return Promise.resolve();
  }
  const started = performance.now();
  const duration = 430;
  return new Promise((resolve) => {
    function frame(now) {
      if (token !== runToken) {
        resolve();
        return;
      }
      const ratio = Math.min(1, (now - started) / duration);
      previewTide = from + (to - from) * easeInOutCubic(ratio);
      renderScene(ratio * 2.4 + day * 0.8);
      if (ratio < 1) requestAnimationFrame(frame);
      else resolve();
    }
    requestAnimationFrame(frame);
  });
}

async function runTides() {
  if (busy) return;
  busy = true;
  closeSheets();
  elements.resultOverlay.classList.add("is-hidden");
  elements.runButton.disabled = true;
  const runLabel = elements.runButton.querySelector("span");
  if (runLabel) runLabel.textContent = "潮水来了…";
  const token = ++runToken;
  splash();
  for (let day = 0; day < DAYS; day += 1) {
    if (token !== runToken) return;
    if (day === 3) splash();
    await animateDay(day, token);
  }
  if (token !== runToken) return;
  if (!window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches) {
    await new Promise((resolve) => window.setTimeout(resolve, 180));
  }
  busy = false;
  revealDay = -1;
  selectedDay = DAYS - 1;
  previewTide = plan[selectedDay];
  evaluation = evaluateLevel(currentLevel, plan);
  elements.runButton.disabled = false;
  if (runLabel) runLabel.textContent = "再看一次";
  renderAll();
  showResult();
}

function showResult() {
  const total = evaluation.habitats.length;
  lastSuccess = evaluation.allAlive;
  const stars = lastSuccess ? evaluation.stars : 0;

  if (lastSuccess) {
    if (currentMode === "level") {
      progress.completed[currentLevel.id] = true;
      progress.stars[currentLevel.id] = Math.max(
        progress.stars[currentLevel.id] || 0,
        stars,
      );
      progress.unlocked = Math.max(
        progress.unlocked,
        Math.min(LEVELS.length, currentIndex + 2),
      );
      progress.plans[currentLevel.id] = [...plan];
    } else {
      const dateKey = currentLevel.dateKey;
      progress.daily[dateKey] = {
        stars: Math.max(progress.daily[dateKey]?.stars || 0, stars),
        plan: [...plan],
      };
    }
    saveProgress();
    renderTitle(false);
    win(stars);
  } else {
    warn();
  }

  elements.resultStars.innerHTML = starsMarkup(stars);
  elements.resultStars.setAttribute("aria-label", `${stars} 星`);
  elements.resultKicker.textContent = lastSuccess ? "六日记录完成" : "潮池仍有告急";
  elements.resultTitle.textContent = lastSuccess ? "岩池活过来了" : "还有居民没撑住";
  elements.resultMessage.textContent = lastSuccess
    ? stars === 3
      ? "六天的潮水刚好接住了每一户。这条潮线值得收进手账。"
      : "所有住户都活了下来。再让更多居民达到舒适条件，就能补满剩下的星。"
    : "点开住户记录，看看哪一天的浸润不合要求；也可以按提示只改一天。";

  const warnings = evaluation.habitats
    .filter((habitat) => !habitat.alive)
    .slice(0, 3)
    .map((habitat) => SPECIES[habitat.species]?.name ?? "未知住户");
  const freshBadges = lastSuccess ? updateBadges() : [];
  elements.resultSummary.innerHTML = [
    `<span class="result-chip ${lastSuccess ? "" : "is-warning"}">${evaluation.aliveCount} / ${total} 可活</span>`,
    `<span class="result-chip">${evaluation.thrivingCount} / ${total} 舒适</span>`,
    ...freshBadges.map(
      (badge) => `<span class="result-chip is-badge">新徽记 · ${badge.title}</span>`,
    ),
    ...warnings.map(
      (name) => `<span class="result-chip is-warning">${name}告急</span>`,
    ),
  ].join("");

  elements.replayButton.hidden = !lastSuccess;
  elements.shareButton.hidden = !lastSuccess;
  if (!lastSuccess) {
    elements.nextButton.textContent = "调整潮线";
  } else if (currentMode === "daily") {
    elements.nextButton.textContent = "收好今日记录";
  } else if (currentIndex < LEVELS.length - 1) {
    elements.nextButton.textContent = "下一池";
  } else {
    elements.nextButton.textContent = "回到封面";
  }
  elements.resultOverlay.classList.remove("is-hidden");
  if (freshBadges.length) {
    window.setTimeout(
      () => showToast(`新徽记 · ${freshBadges.map((badge) => badge.title).join("、")}`, 3600),
      450,
    );
  }
  window.setTimeout(() => elements.nextButton.focus(), 50);
}

function closeResult() {
  elements.resultOverlay.classList.add("is-hidden");
  elements.chartWrap.focus();
}

function resultPrimary() {
  if (!lastSuccess) {
    closeResult();
    showToast("点“提示”可以只改一天，也可以直接拖动潮线。");
    return;
  }
  elements.resultOverlay.classList.add("is-hidden");
  if (currentMode === "daily") {
    backToTitle();
  } else if (currentIndex < LEVELS.length - 1) {
    enterLevel(currentIndex + 1);
  } else {
    backToTitle();
  }
}

function updateBadges() {
  const journal = summarizeJournal(progress, LEVELS, localDateKey());
  const known = new Set(progress.badges ?? []);
  const fresh = journal.earnedBadges.filter((badge) => !known.has(badge.id));
  if (fresh.length) {
    progress.badges = [...new Set([...known, ...fresh.map((badge) => badge.id)])];
    saveProgress();
  }
  return fresh;
}

function renderJournal() {
  const journal = summarizeJournal(progress, LEVELS, localDateKey());
  const discovered = new Set(journal.discovered);
  const speciesCards = Object.entries(SPECIES)
    .map(([id, species]) => {
      const seen = discovered.has(id);
      return `<article class="journal-species ${seen ? "is-seen" : "is-unknown"}">
        <span class="species-icon-wrap">${speciesIcon(id)}</span>
        <div>
          <strong>${seen ? species.name : "未记录"}</strong>
          <small>${seen ? species.latin : "继续观察潮池"}</small>
          <p>${seen ? species.note : "还没有在潮池里遇见这类住户。"}</p>
        </div>
      </article>`;
    })
    .join("");
  const badges = journal.badges
    .map(
      (badge) => `<article class="badge-card ${badge.earned ? "is-earned" : ""}">
        <span class="badge-mark">${badge.earned ? "★" : "·"}</span>
        <strong>${badge.title}</strong>
        <small>${badge.note}</small>
      </article>`,
    )
    .join("");
  const chapters = journal.chapterStats
    .map((chapter) => {
      const percent = chapter.total ? Math.round((chapter.done / chapter.total) * 100) : 0;
      return `<div class="journal-chapter">
        <div><strong>${chapter.short}</strong><span>${chapter.done}/${chapter.total}</span></div>
        <span class="journal-bar"><i style="width:${percent}%"></i></span>
      </div>`;
    })
    .join("");

  elements.journalContent.innerHTML = `
    <div class="journal-stats">
      <div><strong>${journal.completedCount}</strong><span>完成潮池</span></div>
      <div><strong>${journal.totalStars}</strong><span>潮星</span></div>
      <div><strong>${journal.discoveredCount}/${journal.totalSpecies}</strong><span>遇见住户</span></div>
      <div><strong>${journal.earnedBadges.length}</strong><span>徽记</span></div>
    </div>
    <div class="journal-streak">
      <span>今日潮池连续 ${journal.streak.current} 天</span>
      <span>最长 ${journal.streak.best} 天</span>
    </div>
    <div class="journal-section">
      <h3>${CHAPTERS.length} 章目录</h3>
      <div class="journal-chapters">${chapters}</div>
    </div>
    <div class="journal-section">
      <h3>住户图鉴</h3>
      <div class="journal-species-grid">${speciesCards}</div>
    </div>
    <div class="journal-section">
      <h3>观察徽记</h3>
      <div class="badge-grid">${badges}</div>
    </div>
    <p class="journal-note">图鉴只记录在这台设备上遇见和完成的潮池，不会上传。</p>
  `;
  openSheet("journalSheet");
}

function prepareShareCard() {
  const canvas = document.createElement("canvas");
  const chapter = currentMode === "daily" ? "今日潮池" : chapterForIndex(currentIndex).title;
  const kicker =
    currentMode === "daily"
      ? `${currentLevel.dateKey.replaceAll("-", ".")} · 今日潮池`
      : `${chapter} · 第 ${currentIndex + 1} 池`;
  renderShareCard(canvas, {
    levelTitle: currentLevel.title,
    kicker,
    stars: evaluation.stars,
    plan,
    speciesNames: evaluation.habitats.map(
      (habitat) => SPECIES[habitat.species]?.name ?? "未知住户",
    ),
    dateLabel: localDateKey().replaceAll("-", "."),
  });
  shareFileNameValue = shareFileName(currentLevel.title);
  elements.sharePreview.src = canvas.toDataURL("image/png");
  return canvas;
}

function openShareCard() {
  if (!lastSuccess) return;
  try {
    prepareShareCard();
    openSheet("shareSheet");
    document.body.classList.add("share-open");
  } catch {
    showToast("这张分享卡没有画出来，可以稍后再试。");
  }
}

function saveShareImage() {
  if (!elements.sharePreview.src) prepareShareCard();
  const bridge = window.LagoonNative;
  if (bridge?.saveImage) {
    try {
      const saved = bridge.saveImage(
        elements.sharePreview.src.split(",")[1] ?? "",
        shareFileNameValue,
      );
      if (saved) {
        tap();
        showToast("分享卡已保存到系统相册。");
        return;
      }
    } catch {
      // Fall back to the browser download path below.
    }
  }
  const link = document.createElement("a");
  link.href = elements.sharePreview.src;
  link.download = shareFileNameValue;
  document.body.append(link);
  link.click();
  link.remove();
  tap();
  showToast("分享卡已保存到下载目录。");
}

async function nativeShare() {
  if (!elements.sharePreview.src) prepareShareCard();
  const bridge = window.LagoonNative;
  if (bridge?.shareImage) {
    try {
      const shared = bridge.shareImage(
        elements.sharePreview.src.split(",")[1] ?? "",
        shareFileNameValue,
      );
      if (shared) {
        tap();
        showToast("已打开系统分享。");
        return;
      }
    } catch {
      // Fall back to the Web Share API or a local download.
    }
  }
  try {
    const response = await fetch(elements.sharePreview.src);
    const blob = await response.blob();
    const file = new File([blob], shareFileNameValue, { type: "image/png" });
    if (navigator.share && navigator.canShare?.({ files: [file] })) {
      await navigator.share({
        files: [file],
        title: "礁湖六日",
        text: `${currentLevel.title} · 六天，一条线，六户人家`,
      });
      return;
    }
  } catch (error) {
    if (error?.name === "AbortError") return;
  }
  saveShareImage();
}

function updateInstallUi() {
  const installed =
    Boolean(window.LagoonNative) ||
    window.matchMedia?.("(display-mode: standalone)")?.matches === true ||
    window.navigator.standalone === true;
  elements.installAppValue.textContent = installed ? "已安装" : deferredInstallPrompt ? "可安装" : "查看";
}

async function installApp() {
  if (window.LagoonNative) {
    showToast("你已经在这款游戏的应用版本中，进度会保存在本机。");
    return;
  }
  if (deferredInstallPrompt) {
    const prompt = deferredInstallPrompt;
    deferredInstallPrompt = null;
    updateInstallUi();
    await prompt.prompt();
    await prompt.userChoice.catch(() => null);
    return;
  }
  const ios = /iPad|iPhone|iPod/.test(navigator.userAgent);
  showToast(
    ios
      ? "Safari：点底部分享按钮，再选“添加到主屏幕”。"
      : "打开浏览器菜单，选择“安装应用”或“添加到主屏幕”。",
    4200,
  );
}

function toggleSound() {
  progress.sound = !progress.sound;
  setSound(progress.sound);
  saveProgress();
  renderIcons();
  renderSettings();
  if (progress.sound) tap();
  showToast(progress.sound ? "潮声已打开" : "已静音");
}

function renderSettings() {
  elements.settingsSoundValue.textContent = progress.sound ? "打开" : "静音";
  elements.settingsSound.setAttribute("aria-pressed", String(progress.sound));
  elements.settingsResetValue.textContent = resetArmed ? "再点一次" : "重置";
  elements.resetProgressButton.classList.toggle("is-armed", resetArmed);
  updateInstallUi();
}

function resetProgress() {
  if (!resetArmed) {
    resetArmed = true;
    renderSettings();
    window.clearTimeout(resetTimer);
    resetTimer = window.setTimeout(() => {
      resetArmed = false;
      renderSettings();
    }, 4000);
    showToast("这会清空关卡、星级和今日记录。再点一次确认。");
    return;
  }
  window.clearTimeout(resetTimer);
  resetArmed = false;
  progress = sanitizeProgress(null, LEVELS);
  saveProgress();
  closeSheets(false);
  renderTitle();
  renderSettings();
  showToast("本地进度已清空，可以从第一池重新开始。");
}

function replayTutorial() {
  closeSheets(false);
  openSheet("howSheet");
}

function nativeBack() {
  if (!elements.resultOverlay.classList.contains("is-hidden")) {
    closeResult();
    return true;
  }
  if (activeSheet) {
    closeSheets();
    return true;
  }
  if (!elements.gameScreen.classList.contains("is-hidden")) {
    backToTitle();
    return true;
  }
  return false;
}

function installNativeBridge() {
  if (!window.LagoonNative) return;
  window.__lagoonNativeBack = nativeBack;
  window.__lagoonNativePause = () => {
    if (sessionActive) flushDraftSave();
    return true;
  };
  document.body.classList.add("is-native");
  updateInstallUi();
}

function bindEvents() {
  elements.startButton.addEventListener("click", () => enterLevel(nextUnfinishedIndex()));
  elements.dailyButton.addEventListener("click", enterDaily);
  elements.howButton.addEventListener("click", () => openSheet("howSheet"));
  elements.journalButton.addEventListener("click", renderJournal);
  elements.settingsButton.addEventListener("click", () => openSheet("settingsSheet"));
  elements.helpButton.addEventListener("click", () => openSheet("howSheet"));
  elements.backButton.addEventListener("click", backToTitle);
  elements.soundButton.addEventListener("click", toggleSound);

  elements.levelRail.addEventListener("click", (event) => {
    const chip = event.target.closest("[data-level]");
    if (!chip || chip.disabled) return;
    tap();
    enterLevel(Number(chip.dataset.level));
  });

  elements.speciesList.addEventListener("click", (event) => {
    const row = event.target.closest("[data-species-index]");
    if (!row) return;
    tap();
    renderDetail(Number(row.dataset.speciesIndex));
  });

  elements.chartWrap.addEventListener("pointerdown", (event) => {
    if (busy) return;
    dragging = true;
    dragPointer = event.pointerId;
    elements.chartWrap.setPointerCapture?.(event.pointerId);
    handleChartPointer(event);
  });
  elements.chartWrap.addEventListener("pointermove", (event) => {
    if (!dragging || event.pointerId !== dragPointer) return;
    handleChartPointer(event);
  });
  function endDrag(event) {
    if (event.pointerId !== dragPointer) return;
    dragging = false;
    dragPointer = null;
    scheduleDraftSave();
  }
  elements.chartWrap.addEventListener("pointerup", endDrag);
  elements.chartWrap.addEventListener("pointercancel", endDrag);

  elements.dayPrev.addEventListener("click", () => {
    tap();
    selectDay(selectedDay - 1);
  });
  elements.dayNext.addEventListener("click", () => {
    tap();
    selectDay(selectedDay + 1);
  });
  elements.tideDown.addEventListener("click", () => {
    setTide(selectedDay, plan[selectedDay] - 1);
  });
  elements.tideUp.addEventListener("click", () => {
    setTide(selectedDay, plan[selectedDay] + 1);
  });
  elements.resetButton.addEventListener("click", resetPlan);
  elements.undoButton.addEventListener("click", undoPlan);
  elements.hintButton.addEventListener("click", hint);
  elements.runButton.addEventListener("click", runTides);

  elements.replayButton.addEventListener("click", closeResult);
  elements.nextButton.addEventListener("click", resultPrimary);
  elements.shareButton.addEventListener("click", openShareCard);
  elements.saveShareButton.addEventListener("click", saveShareImage);
  elements.systemShareButton.addEventListener("click", nativeShare);
  elements.settingsSound.addEventListener("click", toggleSound);
  elements.replayTutorialButton.addEventListener("click", replayTutorial);
  elements.installAppButton.addEventListener("click", installApp);
  elements.resetProgressButton.addEventListener("click", resetProgress);
  elements.sheetBackdrop.addEventListener("click", closeSheets);
  document.querySelectorAll("[data-close-sheet]").forEach((button) => {
    button.addEventListener("click", closeSheets);
  });

  elements.chartWrap.addEventListener("keydown", (event) => {
    if (busy) return;
    const keys = ["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"];
    if (!keys.includes(event.key)) return;
    event.preventDefault();
    if (event.key === "ArrowLeft") selectDay(selectedDay - 1);
    if (event.key === "ArrowRight") selectDay(selectedDay + 1);
    if (event.key === "ArrowUp") setTide(selectedDay, plan[selectedDay] + 1);
    if (event.key === "ArrowDown") setTide(selectedDay, plan[selectedDay] - 1);
  });

  document.addEventListener("keydown", (event) => {
    const modal = !elements.resultOverlay.classList.contains("is-hidden")
      ? elements.resultOverlay
      : activeSheet;
    if (event.key === "Tab" && modal) {
      const focusable = [...modal.querySelectorAll(
        'button:not([disabled]), [href], input, select, textarea, [tabindex]:not([tabindex="-1"])',
      )].filter((node) => !node.hidden && node.getClientRects().length > 0);
      if (focusable.length) {
        const first = focusable[0];
        const last = focusable[focusable.length - 1];
        if (event.shiftKey && document.activeElement === first) {
          event.preventDefault();
          last.focus();
        } else if (!event.shiftKey && document.activeElement === last) {
          event.preventDefault();
          first.focus();
        }
      }
    }
    if (event.key === "Escape") {
      if (!elements.resultOverlay.classList.contains("is-hidden")) closeResult();
      else if (activeSheet) closeSheets();
      return;
    }
    if (elements.gameScreen.classList.contains("is-hidden") || activeSheet) return;
    if (!elements.resultOverlay.classList.contains("is-hidden")) return;
    if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "z") {
      event.preventDefault();
      undoPlan();
      return;
    }
    if (event.key.toLowerCase() === "h") hint();
    if (event.key.toLowerCase() === "r") resetPlan();
    if (event.key === "Enter" && event.target === elements.chartWrap) runTides();
  });

  window.addEventListener("blur", () => {
    dragging = false;
    dragPointer = null;
  });
  window.addEventListener("pagehide", flushDraftSave);
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "hidden") flushDraftSave();
  });

  window.addEventListener("beforeinstallprompt", (event) => {
    event.preventDefault();
    deferredInstallPrompt = event;
    updateInstallUi();
  });
  window.addEventListener("appinstalled", () => {
    deferredInstallPrompt = null;
    updateInstallUi();
    showToast("已经安装到桌面，可以离线打开。");
  });
}

function init() {
  setSound(progress.sound);
  renderIcons();
  renderTitle();
  renderSettings();
  bindEvents();
  installNativeBridge();
  saveProgress();
  if (
    "serviceWorker" in navigator &&
    location.protocol.startsWith("http") &&
    !window.LagoonNative
  ) {
    window.addEventListener("load", () => {
      navigator.serviceWorker.register("./sw.js").catch(() => {});
    });
  }
}

init();
