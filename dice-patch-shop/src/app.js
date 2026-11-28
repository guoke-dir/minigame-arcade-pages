import {
  ACHIEVEMENT_DEFS,
  achievementProgress,
  betterRank,
  unlockedAchievements,
} from "./achievements.js";
import {
  DAILY_VARIANTS,
  MACHINE_DEFS,
  chooseUpgrade,
  createRun,
  dailySeed,
  dateKey,
  endTurn,
  getHint,
  getNearLines,
  getSummary,
  getUpgradeDef,
  getValidSlots,
  placeDie,
  prepareUpgrade,
  rerollHand,
  selectDie,
  skipUpgrade,
} from "./engine.js";
import {
  clearAllData,
  consumeLoadWarning,
  createBackup,
  getStorageInfo,
  importBackup,
  loadSavedRun,
  loadSettings,
  readRecords,
  readHistory,
  readAchievementStats,
  recordHistory,
  saveAchievementStats,
  saveRunState,
  saveSettings,
  writeRecords,
} from "./storage.js";
import { machineArt, pips, shopArt } from "./art.js";
import {
  guideEntriesForMachine,
  guideSummary,
} from "./guides.js";
import { Soundboard } from "./audio.js";
import { shortcutForKey } from "./keyboard.js";
import { platform } from "./platform.js";

const $ = (id) => document.getElementById(id);
const sound = new Soundboard();
const APP_VERSION = "1.0.0";

let state = null;
let shownModalKey = null;
let justPlacedIndex = null;
let toastTimer = 0;
let savedRun = null;
let settings = loadSettings();
let soundOn = settings.soundOn;
let lastFocusedElement = null;
let deferredInstallPrompt = null;
let swRegistration = null;
let updatePending = false;
let selectedDailyVariant = "morning";

const ICONS = {
  soundOn: `
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M4 9v6h4l5 4V5L8 9H4Z" />
      <path d="M16 8.5c1.4 1 2.2 2.2 2.2 3.5S17.4 14.5 16 15.5" />
      <path d="M18.7 6c2 1.5 3.1 3.4 3.1 6s-1.1 4.5-3.1 6" />
    </svg>`,
  soundOff: `
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M4 9v6h4l5 4V5L8 9H4Z" />
      <path d="m16.5 9 4 6M20.5 9l-4 6" />
    </svg>`,
  close: `
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M6 6l12 12M18 6L6 18" />
    </svg>`,
  share: `
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M12 16V4M7.5 8.5 12 4l4.5 4.5" />
      <path d="M5 13v6h14v-6" />
    </svg>`,
  dice: `
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <rect x="4" y="4" width="16" height="16" rx="4" />
      <circle cx="8.5" cy="8.5" r="1" fill="currentColor" stroke="none" />
      <circle cx="15.5" cy="8.5" r="1" fill="currentColor" stroke="none" />
      <circle cx="12" cy="12" r="1" fill="currentColor" stroke="none" />
      <circle cx="8.5" cy="15.5" r="1" fill="currentColor" stroke="none" />
      <circle cx="15.5" cy="15.5" r="1" fill="currentColor" stroke="none" />
    </svg>`,
  reroll: `
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M20 11a8 8 0 1 0-2.3 5.7" />
      <path d="M20 4v7h-7" />
    </svg>`,
  clock: `
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <circle cx="12" cy="12" r="8" />
      <path d="M12 7v5l3 2" />
    </svg>`,
  bolt: `
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="m13 3-7 10h5l-1 8 8-11h-5l0-7Z" />
    </svg>`,
  line: `
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M4 7h16M4 12h16M4 17h16" />
      <circle cx="8" cy="7" r="1.4" fill="currentColor" stroke="none" />
      <circle cx="16" cy="12" r="1.4" fill="currentColor" stroke="none" />
      <circle cx="12" cy="17" r="1.4" fill="currentColor" stroke="none" />
    </svg>`,
  star: `
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="m12 3 2.4 5.7L20 11l-5.6 2.3L12 19l-2.4-5.7L4 11l5.6-2.3L12 3Z" />
    </svg>`,
  chain: `
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M9.5 14.5 7 17a3.5 3.5 0 0 1-5-5l2.5-2.5a3.5 3.5 0 0 1 5 0" />
      <path d="m14.5 9.5 2.5-2.5a3.5 3.5 0 0 1 5 5l-2.5 2.5a3.5 3.5 0 0 1-5 0" />
      <path d="m8 16 8-8" />
    </svg>`,
  shield: `
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M12 3 20 6v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6l8-3Z" />
      <path d="m8.5 12 2.2 2.2 4.8-5" />
    </svg>`,
  recycle: `
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M8 7 5.5 11h5L8 7ZM16 7l2.5 4h-5L16 7Z" />
      <path d="M5.5 11 3 15.2M18.5 11 21 15.2M6 18h12M8 15l-2 3M16 15l2 3" />
    </svg>`,
  spark: `
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M12 3v4M12 17v4M3 12h4M17 12h4M6 6l2.8 2.8M15.2 15.2 18 18M18 6l-2.8 2.8M8.8 15.2 6 18" />
      <circle cx="12" cy="12" r="3" />
    </svg>`,
  coins: `
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <ellipse cx="9" cy="7" rx="5" ry="3" />
      <path d="M4 7v4c0 1.7 2.2 3 5 3s5-1.3 5-3V7M4 11v4c0 1.7 2.2 3 5 3s5-1.3 5-3v-4" />
      <path d="M14 9c2.8 0 5 1.1 5 2.5S16.8 14 14 14" />
    </svg>`,
  key: `
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <circle cx="8" cy="8" r="4" />
      <path d="m11 11 8 8M16 16l2-2M19 19l2-2" />
    </svg>`,
  trophy: `
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M8 4h8v4a4 4 0 0 1-8 0V4Z" />
      <path d="M8 6H4v2a4 4 0 0 0 4 4M16 6h4v2a4 4 0 0 1-4 4M12 12v5M8.5 21h7M10 17h4" />
    </svg>`,
};

function randomSeed() {
  if (globalThis.crypto?.getRandomValues) {
    const values = new Uint32Array(1);
    globalThis.crypto.getRandomValues(values);
    return values[0];
  }
  return (Date.now() ^ Math.floor(Math.random() * 0xffffffff)) >>> 0;
}

function escapeHtml(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

function formatDate(date = new Date()) {
  return new Intl.DateTimeFormat("zh-CN", {
    month: "long",
    day: "numeric",
    weekday: "short",
  }).format(date);
}

function todayKey() {
  return dateKey(new Date());
}

function dailyRecordKey(date, variant) {
  return `${date}:${variant}`;
}

function getDailyRecord(records, date, variant) {
  const daily = records?.daily;
  if (!daily) return null;
  if (daily.byVariant && typeof daily.byVariant === "object") {
    return daily.byVariant[dailyRecordKey(date, variant)] ?? null;
  }
  if (
    daily.date === date &&
    daily.score > 0 &&
    (!daily.variant || daily.variant === variant)
  ) {
    return daily;
  }
  return null;
}

function updateSoundButton() {
  const button = $("soundButton");
  if (!button) return;
  button.innerHTML = `<span class="icon-button__glyph">${soundOn ? ICONS.soundOn : ICONS.soundOff}</span>`;
  button.setAttribute("aria-pressed", String(soundOn));
  button.setAttribute("aria-label", soundOn ? "关闭音效" : "开启音效");
  button.classList.toggle("is-muted", !soundOn);
}

function toast(message) {
  const node = $("toast");
  if (!node) return;
  node.textContent = message;
  node.classList.add("is-visible");
  window.clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => {
    node.classList.remove("is-visible");
  }, 2200);
}

function haptic(pattern) {
  if (settings.hapticsOn) platform.vibrate(pattern);
}

function refreshTitle() {
  const records = readRecords();
  $("bestScore").textContent = String(records.best);
  $("runCount").textContent = String(records.runs);
  const achievementCount = $("achievementCount");
  if (achievementCount) {
    const progress = achievementProgress(readAchievementStats());
    achievementCount.textContent = String(progress.unlocked.length);
  }
  $("dailyDate").textContent = formatDate();

  const daily = getDailyRecord(records, todayKey(), selectedDailyVariant);
  const record = $("dailyRecord");
  const variantDef = DAILY_VARIANTS.find(
    (item) => item.id === selectedDailyVariant,
  );
  const note = $("dailyVariantNote");
  if (note) note.textContent = variantDef?.desc ?? "标准工单";
  document.querySelectorAll("[data-daily-variant]").forEach((node) => {
    const active = node.dataset.dailyVariant === selectedDailyVariant;
    node.classList.toggle("is-active", active);
    node.setAttribute("aria-pressed", String(active));
  });
  if (daily) {
    const variantName =
      DAILY_VARIANTS.find((item) => item.id === selectedDailyVariant)?.name ?? "";
    record.hidden = false;
    record.textContent = `${variantName}最佳 ${daily.score} 分 · ${daily.rank}`;
  } else {
    record.hidden = true;
  }

  const recent = $("recentRuns");
  const history = readHistory().slice(0, 3);
  if (recent) {
    recent.hidden = history.length === 0;
    if (history.length > 0) {
      recent.innerHTML = `
        <h3>最近营业</h3>
        ${history
          .map((entry) => {
            const modeLabel =
              entry.mode === "daily"
                ? `今日${escapeHtml(
                    DAILY_VARIANTS.find((item) => item.id === entry.variant)?.name ??
                      "",
                  )}`
                : "自由营业";
            return `
              <div class="recent-run">
                <b>${modeLabel}</b>
                <span>${entry.cleared}/${entry.total} 台 · ${entry.score} 分</span>
                <span>${entry.outcome === "failed" ? "未完成" : entry.rank}</span>
              </div>
            `;
          })
          .join("")}
      `;
    }
  }

  savedRun = loadSavedRun();
  $("resumeButton").hidden = !savedRun;
}

function saveCurrentRun() {
  if (!state) return;
  if (!saveRunState(state) && state.status !== "runClear" && state.status !== "failed") {
    toast("本地存档写入失败，进度可能无法恢复");
  }
}

function setScreen(name) {
  const title = $("titleScreen");
  const game = $("gameScreen");
  const isTitle = name === "title";
  title.hidden = !isTitle;
  game.hidden = isTitle;
  const pause = $("pauseButton");
  if (pause) pause.hidden = isTitle;
  window.scrollTo(0, 0);
}

function startRun(mode = "free", seed = null, variant = selectedDailyVariant) {
  const chosenSeed =
    seed ??
    (mode === "daily" ? dailySeed(todayKey(), variant) : randomSeed());
  state = createRun(chosenSeed, mode, variant);
  shownModalKey = null;
  justPlacedIndex = null;
  closeModal({ force: true });
  setScreen("game");
  saveCurrentRun();
  render();
  if (!settings.tutorialSeen) {
    window.setTimeout(showTutorial, 420);
  } else if (mode === "daily") {
    const variantName =
      DAILY_VARIANTS.find((item) => item.id === variant)?.name ?? "今日";
    toast(`${variantName}的云街工单已经装好`);
  }
}

function resumeRun() {
  if (!savedRun) {
    toast("没有可以继续的工单");
    return;
  }
  state = savedRun;
  state.lastEvents = [];
  state.selectedDieId = null;
  shownModalKey = null;
  setScreen("game");
  render();
  window.setTimeout(maybeShowStatusModal, 260);
}

function showTitle() {
  saveCurrentRun();
  setScreen("title");
  closeModal({ force: true });
  refreshTitle();
}

function render() {
  if (!state) return;
  setScreen("game");

  const machine = state.machine;
  if (!machine) return;

  $("runStep").textContent = `${Math.min(state.machineIndex + 1, MACHINE_DEFS.length)} / ${MACHINE_DEFS.length}`;
  $("runScore").textContent = String(state.runScore);
  $("runDots").innerHTML = MACHINE_DEFS.map((_, index) => {
    const done = index < state.clearedMachines;
    const current = index === state.machineIndex && state.status !== "runClear";
    return `<span class="run-dot ${done ? "is-done" : ""} ${current ? "is-current" : ""}"></span>`;
  }).join("");

  const card = $("machineCard");
  card.dataset.palette = machine.palette;
  $("machineAvatar").innerHTML = machineArt(machine.id, machine.palette);
  $("machineTag").textContent = machine.tag;
  $("machineName").textContent = machine.name;
  $("machineIntro").textContent = machine.intro;
  const recommended = guideEntriesForMachine(machine.id)
    .filter((entry) => entry.result === "recommended")
    .map((entry) => getUpgradeDef(entry.upgradeId)?.name)
    .filter(Boolean);
  $("machineGuideHint").textContent = recommended.length
    ? `推荐工具：${recommended.join(" / ")}`
    : "";
  $("turnsLeft").textContent = String(machine.turnsLeft);
  $("chargeText").textContent = `${machine.charge} / ${machine.target}`;
  const percent = Math.min(100, (machine.charge / machine.target) * 100);
  $("chargeFill").style.width = `${percent}%`;
  $("chargeTrack").setAttribute("aria-valuemax", String(machine.target));
  $("chargeTrack").setAttribute("aria-valuenow", String(machine.charge));

  renderBoard();
  renderDice();
  renderControls();
  $("hint").textContent = getHint(state);

  window.setTimeout(maybeShowStatusModal, 60);
}

function renderBoard() {
  const machine = state.machine;
  if (!machine) return;
  const selected = state.hand.find((die) => die.id === state.selectedDieId) ?? null;
  const valid = selected ? new Set(getValidSlots(state, selected.id)) : new Set();
  const near = new Set(getNearLines(machine).map((line) => line.emptyIndex));

  $("board").innerHTML = machine.slots
    .map((slot) => {
      const empty = !slot.die;
      const blank = slot.need === 0;
      const lockAt = machine.locks?.[slot.index] ?? 0;
      const locked = lockAt > machine.clears;
      const bonus = machine.mods?.[slot.index] === "bonus";
      const canUse = empty && selected && valid.has(slot.index);
      const dim = empty && selected && !valid.has(slot.index);
      const isNear = empty && near.has(slot.index);
      const classes = [
        "slot",
        empty ? "slot--empty" : "slot--filled",
        blank ? "slot--blank" : "slot--need",
        locked ? "slot--locked" : "",
        bonus ? "slot--bonus" : "",
        canUse ? "is-valid" : "",
        dim ? "is-dim" : "",
        isNear ? "is-near" : "",
        justPlacedIndex === slot.index ? "is-new" : "",
      ]
        .filter(Boolean)
        .join(" ");
      const row = Math.floor(slot.index / 3) + 1;
      const col = (slot.index % 3) + 1;
      const label = slot.die
        ? `第${row}行第${col}列，已放${slot.die.value}点骰子`
        : locked
          ? `第${row}行第${col}列，锁住，完成${lockAt}次整线后打开`
        : blank
          ? `第${row}行第${col}列，空白格，任意点数`
          : `第${row}行第${col}列，需要${slot.need}点`;

      if (slot.die) {
        return `
          <button class="${classes}" type="button" data-slot="${slot.index}" aria-label="${label}">
            <span class="slot__filled-face ${slot.die.wild ? "is-wild" : ""}">
              ${pips(slot.die.value, "pip-grid--slot")}
              ${slot.die.wild ? '<span class="wild-badge" aria-hidden="true">★</span>' : ""}
            </span>
            <span class="slot__filled-label">${slot.need > 0 ? `补 ${slot.need}` : "任意"}</span>
            ${bonus ? '<span class="slot__bonus" aria-hidden="true">×2</span>' : ""}
          </button>
        `;
      }

      return `
        <button class="${classes}" type="button" data-slot="${slot.index}" aria-label="${label}">
          ${
            locked
              ? `<span class="slot__lock" aria-hidden="true">锁</span><span class="slot__hint">${lockAt} 次整线后开</span>`
              : blank
              ? '<span class="slot__plus" aria-hidden="true">+</span><span class="slot__hint">任意</span>'
              : `${pips(slot.need, "pip-grid--need")}<span class="slot__num">需 ${slot.need}</span>`
          }
          ${bonus ? '<span class="slot__bonus" aria-hidden="true">×2</span>' : ""}
          ${isNear ? '<span class="near-flag" aria-hidden="true">差 1 格</span>' : ""}
        </button>
      `;
    })
    .join("");

  justPlacedIndex = null;
}

function renderDice() {
  const row = $("diceRow");
  if (state.hand.length === 0) {
    row.innerHTML = `
      <div class="dice-empty">
        <span>骰子都用完了</span>
        <small>结束回合，等下一批补丁骰</small>
      </div>
    `;
    return;
  }

  row.innerHTML = state.hand
    .map((die) => {
      const stuck = getValidSlots(state, die.id).length === 0;
      const selected = state.selectedDieId === die.id;
      const tone = (die.id % 4) + 1;
      return `
        <button
          class="die die--${tone} ${selected ? "is-selected" : ""} ${stuck ? "is-stuck" : ""} ${die.wild ? "is-wild" : ""}"
          type="button"
          data-die="${die.id}"
          aria-label="补丁骰 ${die.value} 点${die.wild ? "，万能补丁" : ""}${stuck ? "，当前没有可放的位置" : ""}"
          aria-pressed="${selected}"
        >
          ${pips(die.value, "pip-grid--die")}
          ${die.wild ? '<span class="wild-badge" aria-hidden="true">★</span>' : ""}
          <span class="die__value" aria-hidden="true">${die.value}</span>
        </button>
      `;
    })
    .join("");
}

function renderControls() {
  const playing = state.status === "playing";
  const reroll = $("rerollButton");
  const endTurn = $("endTurnButton");
  reroll.disabled = !playing || state.rerollsLeft <= 0 || state.hand.length === 0;
  reroll.querySelector("span").textContent =
    state.rerollsLeft > 0 ? `重掷 ${state.rerollsLeft}` : "已重掷";
  endTurn.disabled = !playing;
  endTurn.querySelector("span").textContent =
    state.hand.length === 0 ? "下一回合" : "结束回合";
  $("rerollCount").textContent =
    state.rerollsLeft > 0 ? `重掷 ${state.rerollsLeft} 次` : "本回合已重掷";
}

function onSelectDie(dieId) {
  if (!state || state.status !== "playing") return;
  const selected = selectDie(state, dieId);
  if (selected) {
    sound.click();
  }
  renderBoard();
  renderDice();
  $("hint").textContent = getHint(state);
}

function onSlotClick(slotIndex) {
  if (!state || state.status !== "playing") return;
  const slot = state.machine.slots[slotIndex];
  if (!slot) return;
  if (slot.die) {
    toast("这个格子已经补好了");
    return;
  }
  if (state.selectedDieId === null) {
    toast("先点一颗补丁骰");
    return;
  }

  const dieId = state.selectedDieId;
  const result = placeDie(state, dieId, slotIndex);
  if (!result.ok) {
    if (result.reason === "need") {
      toast(`这个格子要 ${result.need} 点，手里是 ${result.value} 点`);
    } else if (result.reason === "occupied") {
      toast("这个格子已经补好了");
    } else if (result.reason === "locked") {
      toast("这个格子的门闩还没打开");
    } else {
      toast("这里放不进去，换一格试试");
    }
    const node = $("board").querySelector(`[data-slot="${slotIndex}"]`);
    node?.classList.add("is-shaking");
    window.setTimeout(() => node?.classList.remove("is-shaking"), 380);
    return;
  }

  sound.place();
  haptic(12);
  justPlacedIndex = slotIndex;
  let cleared = 0;
  let combo = 1;
  let fault = false;
  let blocked = false;
  let firstLine = false;
  let doubleProc = false;
  let fever = false;
  let bonusHit = false;
  for (const event of result.events) {
    if (event.type === "clear") {
      cleared += event.lines.length;
      combo = Math.max(combo, event.multiplier);
      firstLine = firstLine || event.firstLineBonus === true;
      bonusHit = bonusHit || event.bonusSlotsHit > 0;
      doubleProc = doubleProc || event.doubleProc === true;
      sound.clear(event.multiplier);
      haptic(event.multiplier > 1 ? 30 : 20);
      burstConfetti(event.multiplier > 1 || firstLine ? 22 : 10);
      showFloat(`+${event.gained}`, event.multiplier > 1);
      $("board").classList.add("is-flashing");
      window.setTimeout(() => $("board").classList.remove("is-flashing"), 460);
      if (event.multiplier > 1) {
        toast(`双线修补 ×${event.multiplier}！`);
      }
    }
    if (event.type === "fault") {
      fault = true;
      haptic(35);
    }
    if (event.type === "faultBlocked") {
      blocked = true;
    }
    if (event.type === "fever") {
      fever = true;
    }
    if (event.type === "machineClear") {
      sound.win();
      haptic(40);
    }
  }
  if (fault) {
    toast("机器抖了一下，有个格子的数字变了");
  } else if (blocked) {
    toast("防抖支架挡住了这次故障");
  } else if (doubleProc) {
    toast("双倍补丁触发，额外 +6");
  } else if (bonusHit) {
    toast("双倍格生效，整线修补值加成");
  } else if (fever) {
    toast("加班咖啡：本回合多 1 次重掷");
  } else if (firstLine) {
    toast("首线加急：这一次整线双倍修补值");
  }

  saveCurrentRun();
  render();
}

function showFloat(text, strong = false) {
  const node = document.createElement("span");
  node.className = `float-score ${strong ? "is-strong" : ""}`;
  node.textContent = text;
  node.style.left = `${44 + Math.random() * 18}%`;
  node.style.top = `${38 + Math.random() * 12}%`;
  $("boardOverlay").append(node);
  window.setTimeout(() => node.remove(), 1000);
}

function burstConfetti(count) {
  const colors = ["#ff8a6b", "#71d2ac", "#b6a4e8", "#f4c65a", "#7db7e8"];
  for (let index = 0; index < count; index += 1) {
    const piece = document.createElement("i");
    piece.className = "confetti";
    piece.style.setProperty("--x", `${Math.random() * 100}%`);
    piece.style.setProperty("--y", `${45 + Math.random() * 35}%`);
    piece.style.setProperty("--r", `${Math.random() * 360}deg`);
    piece.style.setProperty("--dx", `${(Math.random() - 0.5) * 120}px`);
    piece.style.setProperty("--color", colors[index % colors.length]);
    piece.style.animationDelay = `${Math.random() * 0.12}s`;
    $("boardOverlay").append(piece);
    window.setTimeout(() => piece.remove(), 1200);
  }
}

function onReroll() {
  if (!state) return;
  const result = rerollHand(state);
  if (!result.ok) {
    toast(result.reason === "empty" ? "没有没放上的骰子" : "本回合已经重掷过了");
    return;
  }
  sound.reroll();
  saveCurrentRun();
  render();
}

function onEndTurn() {
  if (!state || state.status !== "playing") return;
  const discarded = state.hand.length;
  const result = endTurn(state);
  if (!result.ok) return;
  if (result.failed) {
    sound.fail();
    haptic(60);
    saveCurrentRun();
    render();
    return;
  }
  if (discarded > 0) {
    toast(`收起了 ${discarded} 颗没放上的骰子`);
  }
  saveCurrentRun();
  render();
}

function statusKey() {
  return [
    state?.status,
    state?.machineIndex,
    state?.runScore,
    state?.clearedMachines,
  ].join(":");
}

function maybeShowStatusModal() {
  if (!state) return;
  if (!["machineClear", "upgrade", "runClear", "failed"].includes(state.status)) {
    return;
  }
  const key = statusKey();
  if (shownModalKey === key) return;
  shownModalKey = key;

  if (state.status === "machineClear") {
    showMachineClearModal();
  } else if (state.status === "upgrade") {
    showUpgradeModal();
  } else if (state.status === "runClear") {
    recordFinishedRun();
    showRunClearModal();
  } else {
    recordRunHistory();
    showFailModal();
  }
}

function openModal(html, { locked = false } = {}) {
  const modal = $("modal");
  const wasHidden = modal.hidden;
  if (wasHidden) {
    lastFocusedElement = document.activeElement;
  }
  $("modalContent").innerHTML = html;
  modal.dataset.locked = String(locked);
  modal.hidden = false;
  document.querySelector(".app-shell")?.setAttribute("inert", "");
  document.body.classList.add("is-modal-open");
  window.setTimeout(() => {
    const target = getModalFocusable()[0];
    target?.focus({ preventScroll: true });
  }, 30);
}

function closeModal({ force = false } = {}) {
  const modal = $("modal");
  if (!modal || modal.hidden) return;
  if (modal.dataset.locked === "true" && !force) return;
  modal.hidden = true;
  modal.dataset.locked = "false";
  document.querySelector(".app-shell")?.removeAttribute("inert");
  document.body.classList.remove("is-modal-open");
  const previous = lastFocusedElement;
  lastFocusedElement = null;
  if (previous?.isConnected) {
    window.setTimeout(() => previous.focus({ preventScroll: true }), 20);
  }
}

function getModalFocusable() {
  const root = $("modalContent");
  if (!root) return [];
  return Array.from(
    root.querySelectorAll(
      'button:not([disabled]):not([hidden]), a[href], input:not([disabled]):not([hidden]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])',
    ),
  ).filter((node) => node.getClientRects().length > 0);
}

function trapModalFocus(event) {
  const modal = $("modal");
  if (!modal || modal.hidden) return false;
  const focusable = getModalFocusable();
  if (focusable.length === 0) {
    event.preventDefault();
    return true;
  }
  const first = focusable[0];
  const last = focusable[focusable.length - 1];
  if (event.shiftKey && document.activeElement === first) {
    event.preventDefault();
    last.focus();
    return true;
  }
  if (!event.shiftKey && document.activeElement === last) {
    event.preventDefault();
    first.focus();
    return true;
  }
  return false;
}

function modalHeader(kicker, title, text = "") {
  return `
    <div class="modal-head">
      <span class="modal-kicker">${kicker}</span>
      <h2 id="modalTitle">${title}</h2>
      ${text ? `<p>${text}</p>` : ""}
    </div>
  `;
}

function showMachineClearModal() {
  const machine = state.machine;
  const recommended = guideEntriesForMachine(machine.id)
    .filter((entry) => entry.result === "recommended")
    .map((entry) => getUpgradeDef(entry.upgradeId)?.name)
    .filter(Boolean);
  openModal(
    `
      ${modalHeader("工单完成", `${machine.name}，修好了`, "最后一下补丁正好压住故障点。云街的灯又亮了一格。")}
      <div class="result-stats">
        <div><b>+${state.lastClearScore ?? machine.charge}</b><span>本次计入</span></div>
        ${state.machineBonus > 0 ? `<div><b>+${state.machineBonus}</b><span>拆件回收</span></div>` : ""}
        <div><b>${state.runScore}</b><span>累计修补值</span></div>
      </div>
      <div class="machine-guide-strip">
        <b>这台机器的工具倾向</b>
        <span>${recommended.join(" · ")}</span>
      </div>
      <div class="modal-actions">
        <button class="button button--primary button--wide" type="button" data-action="continue">
          <span>收下工钱，继续</span>
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h13M13 6l6 6-6 6" /></svg>
        </button>
      </div>
    `,
    { locked: true },
  );
}

function upgradeCard(id) {
  const def = getUpgradeDef(id);
  if (!def) return "";
  const icon = ICONS[def.icon] ?? ICONS.dice;
  return `
    <button class="upgrade-card" type="button" data-action="upgrade" data-id="${def.id}">
      <span class="upgrade-card__icon">${icon}</span>
      <span class="upgrade-card__copy">
        <b>${def.name}</b>
        <small>${def.desc}</small>
      </span>
      <span class="upgrade-card__pick" aria-hidden="true">选它</span>
    </button>
  `;
}

function showUpgradeModal() {
  const owned = state.upgrades
    .map((id) => getUpgradeDef(id)?.name)
    .filter(Boolean);
  openModal(
    `
      ${modalHeader("工具箱", "挑一件趁手的工具", "下一台机器会更旧一点。选一个能和你现在的节奏配合的工具。")}
      <div class="upgrade-list">
        ${state.upgradeChoices.map(upgradeCard).join("")}
      </div>
      ${
        owned.length
          ? `<div class="owned-row"><span>已带工具</span>${owned.map((name) => `<i>${escapeHtml(name)}</i>`).join("")}</div>`
          : ""
      }
      <button class="text-button" type="button" data-action="skip">这次什么都不拿</button>
    `,
    { locked: true },
  );
}

function resultMedal(rank) {
  return `
    <div class="rank-medal rank-medal--${rank.toLowerCase()}">
      <span>评级</span>
      <b>${rank}</b>
    </div>
  `;
}

function showRunClearModal() {
  const summary = getSummary(state);
  openModal(
    `
      ${modalHeader("整条云街", "所有机器都亮起来了", "天气钟重新走动，云街的招牌一盏接一盏亮回去。今天可以提前收摊。")}
      <div class="final-result">
        ${resultMedal(summary.rank)}
        <div class="final-result__numbers">
          <b>${summary.score}</b>
          <span>总修补值 · 修好 ${summary.cleared}/${summary.total} 台</span>
        </div>
      </div>
      <div class="final-best">店铺最佳 <b>${readRecords().best}</b></div>
      <div class="modal-actions modal-actions--stack">
        <button class="button button--primary button--wide" type="button" data-action="share">
          ${ICONS.share}<span>分享这次修补</span>
        </button>
        <button class="button button--paper button--wide" type="button" data-action="restart">再开一班</button>
        <button class="text-button" type="button" data-action="title">回到店铺</button>
      </div>
    `,
    { locked: true },
  );
}

function showFailModal() {
  const machine = state.machine;
  openModal(
    `
      ${modalHeader("耐心用完", "顾客把机器抱走了", `${machine.name}还差一点点。别急，云街的工单明天还会有。`)}
      <div class="result-stats">
        <div><b>${state.runScore}</b><span>本次修补值</span></div>
        <div><b>${state.clearedMachines}/${MACHINE_DEFS.length}</b><span>修好的机器</span></div>
      </div>
      <div class="modal-actions modal-actions--stack">
        <button class="button button--primary button--wide" type="button" data-action="restart">
          ${ICONS.reroll}<span>再试一次</span>
        </button>
        <button class="text-button" type="button" data-action="title">回到店铺</button>
      </div>
    `,
    { locked: true },
  );
}

function showTutorial() {
  openModal(
    `
      ${modalHeader("第一次营业", "三十秒上手", "把骰子放进补丁格，凑满一整行或一整列，就能完成一次修补。")}
      <div class="tutorial-list">
        <div class="tutorial-row">
          <span class="tutorial-row__visual"><i class="mini-die mini-die--coral"><i></i><i></i><i></i></i></span>
          <div><b>选骰子，再点格子</b><p>格子上的点数要和骰子相同。空白格什么点数都能放。</p></div>
        </div>
        <div class="tutorial-row">
          <span class="tutorial-row__visual"><i class="tutorial-line"><i></i><i></i><i></i></i></span>
          <div><b>填满整行或整列</b><p>整线亮起会按点数增加修补值。一次完成两条线，倍率更高。</p></div>
        </div>
        <div class="tutorial-row">
          <span class="tutorial-row__visual"><i class="tutorial-reroll">↻</i></span>
          <div><b>重掷没放上的骰子</b><p>每回合一次。回合结束后，没放上的骰子会收回盒子里。</p></div>
        </div>
      </div>
      <div class="modal-actions">
        <button class="button button--primary button--wide" type="button" data-action="finish-tutorial">
          <span>开工</span>
          ${ICONS.dice}
        </button>
      </div>
    `,
    { locked: true },
  );
}

function showHelp() {
  openModal(
    `
      ${modalHeader("玩法", "修理工手册", "这是一间开在云上的修补铺。每台机器都有自己的脾气，耐心只有几个回合。")}
      <div class="help-list">
        <p><b>放骰子：</b>点一颗骰子，再点数字相同的格子。带 <i>+</i> 的空白格可以放任意点数。</p>
        <p><b>完成修补：</b>整行或整列填满时，线上的骰子会被收走，点数计入修补值。一次完成两条线会乘倍率。</p>
        <p><b>重掷：</b>每回合可以重掷一次没放上的骰子，已经放好的骰子不会动。</p>
        <p><b>耐心：</b>结束回合会消耗 1 点耐心。耐心归零还没修好，顾客就会把机器抱走。</p>
        <p><b>工具箱：</b>每修好一台机器，可以从三个工具里选一个。多一颗骰子、多一次重掷、万能补丁，都会改变后面的节奏。</p>
        <p><b>特殊格：</b>带 ×2 的格子会把点数翻倍；带锁的格子要先完成指定次数的整线才会打开。</p>
        <p><b>每日工单：</b>早班是标准规则；午班少 1 回合但修补值 +10%；晚班每次整线都会故障，但多 1 次重掷。</p>
        <p><b>键盘：</b>数字键 1–7 选骰子，R 重掷，N 结束回合，P 暂停。设置里可以关闭动效或清除本地进度。</p>
      </div>
      <div class="modal-actions">
        <button class="button button--paper button--wide" type="button" data-action="close">继续玩</button>
        <button class="button button--primary button--wide" type="button" data-action="settings">打开设置</button>
      </div>
    `,
  );
}

function showPause() {
  if (!state) return;
  saveCurrentRun();
  openModal(
    `
      ${modalHeader("暂停营业", "工单已经收好", "进度已保存在本机。可以继续修，也可以先回店铺。")}
      <div class="result-stats">
        <div><b>${state.runScore}</b><span>当前修补值</span></div>
        <div><b>${Math.min(state.machineIndex + 1, MACHINE_DEFS.length)}/${MACHINE_DEFS.length}</b><span>当前工单</span></div>
      </div>
      <div class="modal-actions modal-actions--stack">
        <button class="button button--primary button--wide" type="button" data-action="resume">继续修</button>
        <button class="button button--paper button--wide" type="button" data-action="pause-title">回到店铺</button>
      </div>
    `,
    { locked: true },
  );
}

function recordFinishedRun() {
  if (!state || state.recorded) return;
  state.recorded = true;
  const summary = getSummary(state);
  const records = readRecords();
  const nextBest = Math.max(records.best, summary.score);
  let daily = records.daily;
  if (state.mode === "daily") {
    const byVariant =
      daily?.byVariant && typeof daily.byVariant === "object"
        ? { ...daily.byVariant }
        : {};
    if (daily?.date && daily?.score > 0 && !daily.byVariant) {
      byVariant[dailyRecordKey(daily.date, daily.variant ?? "morning")] = {
        date: daily.date,
        variant: daily.variant ?? "morning",
        score: daily.score,
        rank: daily.rank,
        cleared: daily.cleared,
      };
    }
    const key = dailyRecordKey(todayKey(), state.dailyVariant);
    const previous = byVariant[key];
    if (!previous || summary.score > previous.score) {
      byVariant[key] = {
        date: todayKey(),
        variant: state.dailyVariant,
        score: summary.score,
        rank: summary.rank,
        cleared: summary.cleared,
      };
    }
    const cutoffDate = new Date();
    cutoffDate.setDate(cutoffDate.getDate() - 13);
    const cutoff = dateKey(cutoffDate);
    for (const recordKey of Object.keys(byVariant)) {
      if (recordKey.slice(0, 10) < cutoff) delete byVariant[recordKey];
    }
    daily = { byVariant };
  }
  writeRecords({
    best: nextBest,
    runs: records.runs + 1,
    daily,
  });
  recordRunHistory();
  saveCurrentRun();
  refreshTitle();
}

function recordRunHistory() {
  if (!state || state.historyRecorded) return;
  state.historyRecorded = true;
  const summary = getSummary(state);
  const stats = readAchievementStats();
  const won = state.status === "runClear";
  stats.runs += 1;
  stats.totalMachines += summary.cleared;
  stats.toolsMax = Math.max(stats.toolsMax, state.upgrades.length);
  if (won) {
    stats.wins += 1;
    stats.bestCleared = Math.max(stats.bestCleared, summary.cleared);
    stats.bestRank = betterRank(stats.bestRank, summary.rank);
    if (state.mode === "daily" && state.dailyVariant) {
      stats.dailyVariants = [...new Set([...stats.dailyVariants, state.dailyVariant])];
    }
  }
  saveAchievementStats(stats);
  recordHistory({
    date: todayKey(),
    mode: state.mode,
    variant: state.dailyVariant,
    score: summary.score,
    cleared: summary.cleared,
    total: summary.total,
    rank: summary.rank,
    outcome: state.status === "failed" ? "failed" : "runClear",
    seed: state.seed,
  });
}

function shareResult() {
  if (!state) return;
  const summary = getSummary(state);
  const filled = "▰".repeat(summary.cleared);
  const empty = "▱".repeat(summary.total - summary.cleared);
  const dailyVariantName = DAILY_VARIANTS.find(
    (item) => item.id === state.dailyVariant,
  )?.name;
  const label =
    state.mode === "daily"
      ? `今日${dailyVariantName ?? ""}修补 ${todayKey()}`
      : `工单种子 ${state.seed}`;
  const text = [
    "《骰子补丁铺》",
    `修好 ${summary.cleared}/${summary.total} 台机器，修补值 ${summary.score}，评级 ${summary.rank}。`,
    `${filled}${empty}`,
    label,
  ].join("\n");

  if (navigator.share) {
    navigator
      .share({ title: "骰子补丁铺", text })
      .catch((error) => {
        if (error?.name !== "AbortError") copyText(text);
      });
    return;
  }
  copyText(text);
}

async function copyText(text) {
  try {
    await navigator.clipboard.writeText(text);
    toast("分享文案已复制");
  } catch {
    const area = document.createElement("textarea");
    area.value = text;
    area.setAttribute("readonly", "");
    area.style.position = "fixed";
    area.style.opacity = "0";
    document.body.append(area);
    area.select();
    const ok = document.execCommand("copy");
    area.remove();
    toast(ok ? "分享文案已复制" : "复制失败，请手动截图");
  }
}

function formatBytes(bytes) {
  if (!Number.isFinite(bytes) || bytes <= 0) return "0 KB";
  if (bytes < 1024) return `${bytes} B`;
  return `${(bytes / 1024).toFixed(1)} KB`;
}

function isStandalone() {
  return (
    window.matchMedia?.("(display-mode: standalone)").matches ||
    window.navigator.standalone === true
  );
}

function isIOS() {
  return /iPad|iPhone|iPod/.test(navigator.userAgent);
}

function updateNetworkStatus() {
  const badge = $("networkStatus");
  if (!badge) return;
  const offline = navigator.onLine === false;
  badge.hidden = !offline;
  badge.textContent = offline ? "离线可玩" : "";

  const status = $("offlineStatus");
  if (status) {
    status.textContent = offline
      ? "离线 · 继续可玩"
      : swRegistration?.active || navigator.serviceWorker?.controller
        ? "在线 · 已缓存"
        : "在线 · 缓存准备中";
  }
}

function syncSettingsControls() {
  document.querySelectorAll("[data-setting]").forEach((node) => {
    const key = node.dataset.setting;
    const on =
      key === "sound"
        ? settings.soundOn
        : key === "haptics"
          ? settings.hapticsOn
          : settings.reducedMotion;
    node.classList.toggle("is-on", on);
    const row = node.closest(".setting-row");
    row?.setAttribute("aria-pressed", String(on));
    row?.setAttribute(
      "aria-label",
      `${key === "sound" ? "音效" : key === "haptics" ? "震动反馈" : "减少动效"}：${on ? "开" : "关"}`,
    );
  });

  const installButton = document.querySelector('[data-action="install"]');
  const installHint = $("installHint");
  if (installButton) {
    installButton.hidden = isStandalone() || !deferredInstallPrompt;
  }
  if (installHint) {
    if (isStandalone()) {
      installHint.textContent = "已经从主屏幕打开，离线缓存可用。";
    } else if (deferredInstallPrompt) {
      installHint.textContent = "安装后可像 App 一样从主屏幕打开。";
    } else if (isIOS()) {
      installHint.textContent = "Safari：点“分享”→“添加到主屏幕”。";
    } else {
      installHint.textContent = "浏览器支持时可在这里安装；也可以使用“添加到主屏幕”。";
    }
  }

  const info = getStorageInfo();
  const storageInfo = $("storageInfo");
  if (storageInfo) {
    storageInfo.textContent = info.supported
      ? `本地存档 ${info.keys} 项 · 约 ${formatBytes(info.bytes)}。不会上传到服务器。`
      : "当前浏览器禁用了本地存储，进度只能保留到关闭页面。";
  }
  const updateInfo = $("updateInfo");
  if (updateInfo) {
    updateInfo.textContent = updatePending
      ? "发现新版本，重新载入后生效。"
      : `当前版本 v${APP_VERSION}。`;
  }
  const updateButton = document.querySelector('[data-action="reload"]');
  if (updateButton) updateButton.classList.toggle("is-highlight", updatePending);
  const achievementSettingCount = $("achievementSettingCount");
  if (achievementSettingCount) {
    const progress = achievementProgress(readAchievementStats());
    achievementSettingCount.textContent = `${progress.unlocked.length} / ${progress.total}`;
  }
  updateNetworkStatus();
}

function applySettings() {
  document.documentElement.dataset.reducedMotion = String(settings.reducedMotion);
  soundOn = settings.soundOn;
  sound.setEnabled(soundOn);
  updateSoundButton();
}

function showSettings() {
  openModal(`
    ${modalHeader("设置", "店铺设置", "音效、离线缓存和本地数据都在这里。设置只保存在当前设备。")}
    <div class="settings-list">
      <button class="setting-row" type="button" data-action="toggle-sound">
        <span class="setting-row__copy">
          <b>音效</b>
          <small>落骰、整线、机器修好时的合成音效。</small>
        </span>
        <span class="switch ${settings.soundOn ? "is-on" : ""}" data-setting="sound" aria-hidden="true"></span>
      </button>
      <button class="setting-row" type="button" data-action="toggle-motion">
        <span class="setting-row__copy">
          <b>减少动效</b>
          <small>关闭彩纸、漂浮和大部分过渡动画。</small>
        </span>
        <span class="switch ${settings.reducedMotion ? "is-on" : ""}" data-setting="motion" aria-hidden="true"></span>
      </button>
      <button class="setting-row" type="button" data-action="toggle-haptics">
        <span class="setting-row__copy">
          <b>震动反馈</b>
          <small>支持震动的手机上，落骰和整线时轻震。</small>
        </span>
        <span class="switch ${settings.hapticsOn ? "is-on" : ""}" data-setting="haptics" aria-hidden="true"></span>
      </button>
    </div>

    <div class="settings-section">
      <div class="settings-section__title">
        安装与离线
        <span id="offlineStatus">在线</span>
      </div>
      <div class="install-row">
        <button class="button button--paper" type="button" data-action="install">
          安装到主屏幕
        </button>
      </div>
      <p class="install-hint" id="installHint">正在检查安装条件…</p>
      <p class="settings-note">首次在线打开后，核心文件会缓存；之后断网也可以继续玩。</p>
    </div>

    <div class="settings-section">
      <div class="settings-section__title">
        本地数据
        <span>不上传</span>
      </div>
      <div class="settings-actions">
        <button class="button button--paper" type="button" data-action="export">导出备份</button>
        <button class="button button--paper" type="button" data-action="import">导入备份</button>
        <button class="button button--danger" type="button" data-action="clear-data">清除进度</button>
      </div>
      <p class="settings-note" id="storageInfo">正在读取本地存档…</p>
    </div>

    <div class="settings-section">
      <div class="settings-section__title">
        成长与记录
        <span id="achievementSettingCount">0 / 8</span>
      </div>
      <div class="settings-actions">
        <button class="button button--paper" type="button" data-action="achievements">查看成就</button>
        <button class="button button--paper" type="button" data-action="tutorial">重看教程</button>
      </div>
      <p class="settings-note">成就会根据本机完成的工单自动解锁，不会上传。</p>
      <p class="settings-note">已装载 ${guideSummary().total} 条工单提示：12 台机器 × 16 件工具，加上 8 条成就提示。</p>
    </div>

    <div class="settings-links">
      <a href="./privacy.html" target="_blank" rel="noopener">隐私说明</a>
      <a href="./terms.html" target="_blank" rel="noopener">使用条款</a>
      <a href="./RESEARCH.md" target="_blank" rel="noopener">调研说明</a>
    </div>
    <p class="settings-version">v${APP_VERSION} · Web/PWA 上架候选</p>
    <p class="settings-version">平台能力：无广告 · 无内购 · 无联网排行榜</p>
    <p class="settings-version" id="updateInfo">当前版本 v${APP_VERSION}。</p>
    <button class="button button--paper button--wide" type="button" data-action="reload">重新载入页面</button>
    <button class="button button--primary button--wide" type="button" data-action="close">关闭</button>
  `);
  syncSettingsControls();
}

function showAchievements() {
  const stats = readAchievementStats();
  const unlocked = new Set(unlockedAchievements(stats));
  const progress = achievementProgress(stats);
  openModal(`
    ${modalHeader(
      "成长记录",
      "成就与营业",
      "成就会根据本机完成的工单自动解锁。这里只记录进度，不上传任何数据。",
    )}
    <div class="achievement-progress">
      <div class="achievement-progress__label">
        <b>${progress.unlocked.length} / ${progress.total}</b>
        <span>已解锁</span>
      </div>
      <div class="achievement-track"><span style="width:${Math.round(progress.ratio * 100)}%"></span></div>
      <p>累计营业 ${stats.runs} 次 · 完成 ${stats.wins} 次 · 修好 ${stats.totalMachines} 台</p>
    </div>
    <div class="achievement-list">
      ${ACHIEVEMENT_DEFS.map((achievement) => {
        const done = unlocked.has(achievement.id);
        return `
          <div class="achievement-card ${done ? "is-unlocked" : "is-locked"}">
            <span class="achievement-card__icon" aria-hidden="true">${achievement.icon}</span>
            <span class="achievement-card__copy">
              <b>${achievement.name}</b>
              <small>${achievement.desc}</small>
              <small class="achievement-card__hint">${achievement.hint}</small>
            </span>
            <span class="achievement-card__state">${done ? "已解锁" : "未解锁"}</span>
          </div>
        `;
      }).join("")}
    </div>
    <div class="modal-actions modal-actions--stack">
      <button class="button button--paper button--wide" type="button" data-action="settings-back">返回设置</button>
      <button class="button button--primary button--wide" type="button" data-action="close">继续玩</button>
    </div>
  `);
}

function showClearConfirm() {
  openModal(`
    ${modalHeader("清除本地数据", "确定要清空店铺吗？", "这会删除最佳分、营业次数、今日记录和未完成的工单。清除后无法恢复。")}
    <div class="confirm-panel">
      <h3>清除范围</h3>
      <p>只影响当前浏览器里的《骰子补丁铺》数据，不会影响其他网站，也不会向服务器发送任何内容。</p>
    </div>
    <div class="modal-actions">
      <button class="button button--danger button--wide" type="button" data-action="confirm-clear">确认清除并重新载入</button>
      <button class="button button--paper button--wide" type="button" data-action="settings-back">返回设置</button>
    </div>
  `);
}

function handleGlobalKeydown(event) {
  const modal = $("modal");
  const modalOpen = modal && !modal.hidden;
  if (modalOpen) {
    if (event.key === "Escape") {
      closeModal();
      return;
    }
    if (event.key === "Tab") {
      trapModalFocus(event);
    }
    return;
  }

  if (!state || state.status !== "playing") return;
  const target = event.target;
  if (
    target instanceof Element &&
    target.closest("input, textarea, select, [contenteditable='true']")
  ) {
    return;
  }
  const shortcut = shortcutForKey(event.key, state.hand.length);
  if (!shortcut) return;
  event.preventDefault();
  if (shortcut.type === "select") {
    const die = state.hand[shortcut.index];
    if (die) onSelectDie(die.id);
  } else if (shortcut.type === "reroll") {
    if (!$("rerollButton").disabled) onReroll();
  } else if (shortcut.type === "end-turn") {
    if (!$("endTurnButton").disabled) onEndTurn();
  } else if (shortcut.type === "pause") {
    showPause();
  }
}

function downloadBackup() {
  try {
    const text = createBackup();
    const blob = new Blob([text], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `dice-patch-shop-backup-${todayKey()}.json`;
    document.body.append(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    toast("备份已导出");
  } catch {
    toast("导出失败，请检查浏览器下载权限");
  }
}

async function handleImportFile(file) {
  if (!file) return;
  try {
    const text = await file.text();
    const result = importBackup(text);
    if (!result.ok) {
      toast(result.reason === "wrong-app" ? "这不是本游戏的备份" : "备份文件无法读取");
      return;
    }
    closeModal({ force: true });
    window.location.reload();
  } catch {
    toast("备份文件读取失败");
  }
}

async function installApp() {
  if (!deferredInstallPrompt) {
    toast(isIOS() ? "Safari：分享 → 添加到主屏幕" : "当前浏览器没有提供安装入口");
    return;
  }
  deferredInstallPrompt.prompt();
  const choice = await deferredInstallPrompt.userChoice;
  deferredInstallPrompt = null;
  syncSettingsControls();
  if (choice?.outcome === "accepted") {
    toast("已添加到主屏幕");
  }
}

function registerServiceWorker() {
  if (!("serviceWorker" in navigator) || window.location.protocol === "file:") {
    return;
  }
  navigator.serviceWorker
    .register("./sw.js", { updateViaCache: "none" })
    .then((registration) => {
      swRegistration = registration;
      registration.update().catch(() => {});
      registration.addEventListener("updatefound", () => {
        const worker = registration.installing;
        worker?.addEventListener("statechange", () => {
          if (worker.state === "installed" && navigator.serviceWorker.controller) {
            updatePending = true;
            syncSettingsControls();
            toast("新版本已准备好，设置里可以重新载入");
          }
        });
      });
      updateNetworkStatus();
      syncSettingsControls();
    })
    .catch(() => {
      // The game remains playable online when caching is unavailable.
    });
}

function setupInstallPrompt() {
  window.addEventListener("beforeinstallprompt", (event) => {
    event.preventDefault();
    deferredInstallPrompt = event;
    syncSettingsControls();
  });
  window.addEventListener("appinstalled", () => {
    deferredInstallPrompt = null;
    syncSettingsControls();
    toast("安装完成");
  });
}

function handleModalAction(action, id) {
  if (action === "toggle-sound") {
    settings.soundOn = !settings.soundOn;
    saveSettings(settings);
    applySettings();
    syncSettingsControls();
    if (soundOn) sound.click();
    return;
  }
  if (action === "toggle-motion") {
    settings.reducedMotion = !settings.reducedMotion;
    saveSettings(settings);
    applySettings();
    syncSettingsControls();
    toast(settings.reducedMotion ? "已减少动效" : "已恢复动效");
    return;
  }
  if (action === "toggle-haptics") {
    settings.hapticsOn = !settings.hapticsOn;
    saveSettings(settings);
    syncSettingsControls();
    if (settings.hapticsOn) platform.vibrate(12);
    toast(settings.hapticsOn ? "已开启震动反馈" : "已关闭震动反馈");
    return;
  }
  if (action === "install") {
    installApp();
    return;
  }
  if (action === "export") {
    downloadBackup();
    return;
  }
  if (action === "import") {
    $("importFile")?.click();
    return;
  }
  if (action === "clear-data") {
    showClearConfirm();
    return;
  }
  if (action === "confirm-clear") {
    clearAllData();
    closeModal({ force: true });
    toast("本地数据已清除");
    window.setTimeout(() => window.location.reload(), 300);
    return;
  }
  if (action === "settings-back") {
    showSettings();
    return;
  }
  if (action === "settings") {
    showSettings();
    return;
  }
  if (action === "achievements") {
    showAchievements();
    return;
  }
  if (action === "tutorial") {
    showTutorial();
    return;
  }
  if (action === "reload") {
    window.location.reload();
    return;
  }
  if (action === "continue") {
    if (state?.status === "machineClear") {
      prepareUpgrade(state);
      saveCurrentRun();
      closeModal({ force: true });
      shownModalKey = null;
      render();
    }
    return;
  }
  if (action === "upgrade") {
    if (!state) return;
    if (chooseUpgrade(state, id)) {
      sound.upgrade();
      saveCurrentRun();
      closeModal({ force: true });
      shownModalKey = null;
      render();
    }
    return;
  }
  if (action === "skip") {
    if (!state) return;
    if (skipUpgrade(state)) {
      saveCurrentRun();
      closeModal({ force: true });
      shownModalKey = null;
      render();
    }
    return;
  }
  if (action === "restart") {
    const mode = state?.mode ?? "free";
    const variant = state?.dailyVariant ?? selectedDailyVariant;
    closeModal({ force: true });
    startRun(
      mode,
      mode === "daily" ? dailySeed(todayKey(), variant) : null,
      variant,
    );
    return;
  }
  if (action === "pause") {
    showPause();
    return;
  }
  if (action === "resume") {
    closeModal({ force: true });
    shownModalKey = null;
    return;
  }
  if (action === "pause-title") {
    closeModal({ force: true });
    showTitle();
    return;
  }
  if (action === "title") {
    closeModal({ force: true });
    showTitle();
    return;
  }
  if (action === "share") {
    if (!state) return;
    shareResult();
    return;
  }
  if (action === "finish-tutorial") {
    settings.tutorialSeen = true;
    saveSettings(settings);
    closeModal({ force: true });
    shownModalKey = null;
    return;
  }
  if (action === "close") {
    closeModal({ force: true });
    shownModalKey = null;
    return;
  }
}

function bindEvents() {
  $("shopArt").innerHTML = shopArt();

  $("startButton").addEventListener("click", () => startRun("free"));
  $("resumeButton").addEventListener("click", resumeRun);
  $("dailyButton").addEventListener("click", () => startRun("daily"));
  document.querySelectorAll("[data-daily-variant]").forEach((node) => {
    node.addEventListener("click", () => {
      selectedDailyVariant = node.dataset.dailyVariant;
      refreshTitle();
    });
  });
  $("helpButton").addEventListener("click", showHelp);
  $("pauseButton").addEventListener("click", showPause);
  $("settingsButton").addEventListener("click", showSettings);
  $("soundButton").addEventListener("click", () => {
    settings.soundOn = !settings.soundOn;
    saveSettings(settings);
    applySettings();
    syncSettingsControls();
    if (settings.soundOn) sound.click();
  });

  $("board").addEventListener("click", (event) => {
    const slot = event.target.closest("[data-slot]");
    if (slot) {
      onSlotClick(Number(slot.dataset.slot));
    }
  });
  $("diceRow").addEventListener("click", (event) => {
    const die = event.target.closest("[data-die]");
    if (die) {
      onSelectDie(Number(die.dataset.die));
    }
  });
  $("rerollButton").addEventListener("click", onReroll);
  $("endTurnButton").addEventListener("click", onEndTurn);

  $("modalContent").addEventListener("click", (event) => {
    const action = event.target.closest("[data-action]");
    if (!action) return;
    handleModalAction(action.dataset.action, action.dataset.id);
  });
  $("modal").addEventListener("click", (event) => {
    if (event.target.closest("[data-close-modal]")) {
      closeModal();
    }
  });
  $("importFile").addEventListener("change", (event) => {
    const file = event.target.files?.[0];
    handleImportFile(file);
    event.target.value = "";
  });
  document.addEventListener("keydown", handleGlobalKeydown);
  window.addEventListener("online", updateNetworkStatus);
  window.addEventListener("offline", updateNetworkStatus);
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "hidden") {
      saveCurrentRun();
    }
  });
  window.addEventListener("pagehide", saveCurrentRun);
  document.addEventListener(
    "pointerdown",
    () => {
      sound.ensure();
    },
    { once: true },
  );
}

function init() {
  platform.init();
  bindEvents();
  applySettings();
  updateSoundButton();
  refreshTitle();
  updateNetworkStatus();
  setupInstallPrompt();
  registerServiceWorker();
  const warning = consumeLoadWarning();
  if (warning) {
    window.setTimeout(() => {
      toast("上次工单存档损坏，已隔离；可以开始一局新的");
    }, 500);
  }
  window.__dicePatchReady = true;
}

init();
