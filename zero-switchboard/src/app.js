import {
  ACTIONS,
  ACTION_ORDER,
  ACHIEVEMENTS,
  CALLS,
  DIAGNOSTIC_CATEGORIES,
  ENDINGS,
  Game,
  NIGHT_ORDER,
  ROOMS,
  ROOM_ORDER,
  NIGHT_NOTES,
  STORY_FINAL_NIGHT,
  STORY_NIGHTS,
  ACT_TWO_START_NIGHT,
  localDateKey,
  roomStatusLabel,
  getArchiveEntries,
  getEndingCollection,
  getRulebook,
} from "./engine.js";
import { SoundKit } from "./audio.js";
import {
  APP_VERSION,
  appendPlaytestEvent,
  buildPlaytestExport,
} from "./playtest.js";
import {
  aggregatePlaytestRecords,
  PLAYTEST_TARGET_PLAYERS,
} from "./playtest-review.js";
import { RELEASE_CONFIG } from "./release-config.js";
import { RewardedAdController } from "./ads.js";
import { buildSaveBackup, parseSaveBackup } from "./save-backup.js";
import {
  appendDiagnosticError,
  buildDiagnosticReport,
} from "./diagnostics.js";
import {
  RECOVERY_SAVE_KEY,
  buildRecoveryPackage,
  readRecoveryText,
} from "./recovery.js";

const SAVE_KEY = "zero-switchboard-save-v3";
const LEGACY_SAVE_KEYS = [
  "zero-switchboard-save-v2",
  "zero-switchboard-save-v1",
];
const appEl = document.getElementById("app");
const modalRoot = document.getElementById("modal-root");
const toastEl = document.getElementById("toast");
const srStatusEl = document.getElementById("sr-status");
const networkEl = document.getElementById("network-status");
const storageEl = document.getElementById("storage-status");
const storageMessageEl = document.getElementById("storage-message");
const updateEl = document.getElementById("update-status");

let startupSaveError = false;
function loadProfile() {
  let raw = "";
  try {
    raw =
      localStorage.getItem(SAVE_KEY) ||
      LEGACY_SAVE_KEYS.map((key) => localStorage.getItem(key)).find(Boolean);
  } catch {
    startupSaveError = true;
    return null;
  }
  if (!raw) return null;
  try {
    return JSON.parse(raw);
  } catch {
    startupSaveError = true;
    try {
      localStorage.setItem(RECOVERY_SAVE_KEY, raw);
    } catch {
      // 存储自身不可用时无法保留修复副本，但游戏仍可进入新档。
    }
    return null;
  }
}

const game = new Game(loadProfile());
const audio = new SoundKit(game.profile.sound, game.profile.volume);
const rewardedAds = new RewardedAdController(
  RELEASE_CONFIG.rewardedAdUnitId,
  globalThis.tap,
);
let selectedNight = Math.min(
  STORY_FINAL_NIGHT,
  Math.max(1, game.profile.unlockedNight),
);
let modalOpen = false;
let previousFocus = null;
let toastTimer = 0;
let lastPhase = null;
let saveFailed = startupSaveError;
let suppressPersist = false;
let offlineReady = false;
let callShownAt = Date.now();
let lastCallUid = null;
let tutorialStartedAt = 0;
let lastAggregateReview = null;
let reviewRawRecords = [];
let reviewUnreadableFiles = 0;
let installPromptEvent = null;
let pendingSaveRestore = null;
let runtimeErrors = [];
let adUnavailableForSession = false;
let hadServiceWorkerController = Boolean(
  "serviceWorker" in navigator && navigator.serviceWorker.controller,
);
const requestedLaunch = new URLSearchParams(window.location.search).get("start");
let pendingLaunch = ["story", "daily"].includes(requestedLaunch)
  ? requestedLaunch
  : null;

function persist() {
  if (suppressPersist) return;
  try {
    game.profile.session = game.exportSession();
    localStorage.setItem(SAVE_KEY, JSON.stringify(game.profile));
    saveFailed = false;
  } catch {
    // 本地存储不可用时，仍允许继续游戏。
    saveFailed = true;
  } finally {
    updateStorageStatus();
  }
}

function clearLocalGameData() {
  const keys = [];
  for (let index = 0; index < localStorage.length; index += 1) {
    const key = localStorage.key(index);
    if (key?.startsWith("zero-switchboard-")) keys.push(key);
  }
  keys.forEach((key) => localStorage.removeItem(key));
  LEGACY_SAVE_KEYS.forEach((key) => localStorage.removeItem(key));
}

function haptic(pattern = 8) {
  if (!game.profile.haptics) return;
  try {
    navigator.vibrate?.(pattern);
  } catch {
    // 不支持震动的设备直接忽略。
  }
}

function track(type, data = {}) {
  appendPlaytestEvent(game.profile.playtest, type, {
    app_version: APP_VERSION,
    ...data,
  });
}

function recordRuntimeError(type, error) {
  runtimeErrors = appendDiagnosticError(runtimeErrors, {
    type,
    message: error?.message || String(error || "Unknown error"),
    at: new Date().toISOString(),
  });
  showToast("检测到运行错误，可在设置导出诊断摘要。", true);
}

function applyPreferences() {
  document.documentElement.dataset.textScale = game.profile.textScale;
  document.documentElement.dataset.reducedMotion = String(
    game.profile.reducedMotion,
  );
  document.documentElement.classList.toggle(
    "text-large",
    game.profile.textScale === "large",
  );
  audio.setVolume(game.profile.volume);
}

function escapeHtml(value) {
  return String(value ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function money(value) {
  return Number(value || 0).toLocaleString("zh-CN");
}

function stars(count) {
  return `${"★".repeat(count)}${"☆".repeat(3 - count)}`;
}

function showToast(message, bad = false) {
  if (!toastEl) return;
  window.clearTimeout(toastTimer);
  toastEl.textContent = message;
  toastEl.classList.toggle("bad", bad);
  toastEl.classList.add("show");
  toastTimer = window.setTimeout(() => {
    toastEl.classList.remove("show");
  }, 2200);
}

function announce(message) {
  if (!srStatusEl) return;
  srStatusEl.textContent = "";
  window.setTimeout(() => {
    srStatusEl.textContent = message;
  }, 30);
}

function isStandalone() {
  return (
    window.matchMedia?.("(display-mode: standalone)")?.matches ||
    window.navigator.standalone === true
  );
}

function installSupportLabel() {
  if (isStandalone()) return "已作为独立应用运行";
  if (installPromptEvent) return "浏览器已准备安装，可添加到主屏幕";
  if (offlineReady) return "离线资源已就绪，可添加到主屏幕";
  if (/iPhone|iPad|iPod/i.test(navigator.userAgent)) {
    return "Safari 分享菜单 → 添加到主屏幕";
  }
  return "通过浏览器菜单安装，离线也能打开";
}

function updateNetworkStatus(offline = navigator.onLine === false) {
  if (!networkEl) return;
  networkEl.hidden = !offline;
  document.documentElement.dataset.network = offline ? "offline" : "online";
  networkEl.textContent = offline
    ? "当前离线：已缓存的班次仍可继续；联网后会同步应用更新。"
    : "";
}

async function refreshNetworkStatus() {
  if (navigator.onLine !== false) {
    updateNetworkStatus(false);
    return;
  }
  try {
    const response = await fetch("./healthz", { cache: "no-store" });
    updateNetworkStatus(!response.ok);
  } catch {
    updateNetworkStatus(true);
  }
}

function updateStorageStatus() {
  if (!storageEl) return;
  storageEl.hidden = !saveFailed;
  if (!saveFailed) return;
  const hasRecovery = Boolean(readRecoveryText(localStorage));
  if (storageMessageEl) {
    storageMessageEl.textContent = hasRecovery
      ? "检测到无法读取的本地存档，已保留修复副本，可从设置导出。"
      : "本地存档写入失败，当前进度可能无法保留。";
  }
}

function showUpdateAvailable() {
  if (!updateEl) return;
  updateEl.hidden = false;
}

function installHelpModal() {
  return openModal(`
    <h2>安装到桌面</h2>
    <p class="modal-sub">安装后会以竖屏独立窗口打开，已访问过的游戏资源可离线使用。</p>
    <div class="consent-summary">
      <p><b>Android Chrome：</b>打开浏览器菜单，选择“安装应用”或“添加到主屏幕”。</p>
      <p><b>iPhone / iPad：</b>在 Safari 中点“分享”，再选“添加到主屏幕”。</p>
      <p><b>微信内置浏览器：</b>先点右上角菜单，选择“在浏览器打开”，再按上面的方式安装。</p>
    </div>
    <p class="install-note">浏览器仅在 HTTPS 或 localhost 下允许安装。当前若通过局域网 IP 访问，请先部署到 HTTPS。</p>
    <div class="modal-actions">
      <a class="primary-button" href="./privacy.html" target="_blank" rel="noopener"><span>查看隐私说明</span></a>
      <button type="button" class="secondary-button" data-action="close-modal"><span>返回游戏</span></button>
    </div>
  `);
}

async function requestInstall() {
  if (isStandalone()) {
    showToast("当前已经作为独立应用运行。");
    return;
  }
  if (!installPromptEvent) {
    installHelpModal();
    return;
  }
  const prompt = installPromptEvent;
  installPromptEvent = null;
  await prompt.prompt();
  const choice = await prompt.userChoice;
  if (choice?.outcome === "accepted") {
    showToast("正在安装零点总机。");
  } else {
    showToast("已取消安装，可稍后从设置重试。", true);
  }
}

function consumeLaunchIntent() {
  const intent = pendingLaunch;
  pendingLaunch = null;
  if (!intent) return false;
  window.history.replaceState({}, "", window.location.pathname);
  if (intent === "daily") {
    startDaily();
  } else {
    startStory(selectedNight);
  }
  return true;
}

function switchboardArt() {
  const rows = [48, 88, 128];
  const jacks = rows
    .map((y, rowIndex) =>
      Array.from({ length: 11 }, (_, index) => {
        const x = 57 + index * 25 + rowIndex * 3;
        const lit = (index + rowIndex * 3) % 7 === 0;
        return `<g>
          <circle cx="${x}" cy="${y}" r="7.5" fill="#08140e" stroke="rgba(143,196,161,.28)" stroke-width="1"/>
          <circle cx="${x}" cy="${y}" r="2.7" fill="${lit ? "#d8a653" : "#3d5b49"}" ${lit ? 'filter="url(#soft-glow)"' : ""}/>
          <path d="M${x - 15} ${y - 4}v8" stroke="rgba(143,196,161,.12)" stroke-width="1"/>
        </g>`;
      }).join(""),
    )
    .join("");

  return `<svg class="switchboard-art" viewBox="0 0 400 208" role="img" aria-label="老式饭店总机，插孔和线路在昏暗中亮着">
    <defs>
      <linearGradient id="board-face" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stop-color="#183328"/>
        <stop offset=".52" stop-color="#10251b"/>
        <stop offset="1" stop-color="#091811"/>
      </linearGradient>
      <linearGradient id="desk-face" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stop-color="#1b2b23"/>
        <stop offset="1" stop-color="#09130e"/>
      </linearGradient>
      <linearGradient id="cable-a" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stop-color="#e0b264" stop-opacity=".8"/>
        <stop offset="1" stop-color="#6c9e7e" stop-opacity=".2"/>
      </linearGradient>
    </defs>
    <path d="M39 22h322l17 24v127H22V46z" fill="url(#board-face)" stroke="rgba(178,214,187,.25)" stroke-width="1.4"/>
    <path d="M22 46h356" stroke="rgba(178,214,187,.12)"/>
    <path d="M44 29h312" stroke="rgba(255,255,255,.075)"/>
    <path d="M39 168h322" stroke="rgba(0,0,0,.38)"/>
    ${jacks}
    <g fill="none" stroke-linecap="round">
      <path d="M367 34c-25 30-47 56-83 84-37 29-82 52-152 77" stroke="url(#cable-a)" stroke-width="3.2" opacity=".68"/>
      <path d="M35 39c39 26 74 52 111 70 61 30 120 52 203 77" stroke="#13231a" stroke-width="5" opacity=".85"/>
      <path d="M35 39c39 26 74 52 111 70 61 30 120 52 203 77" stroke="rgba(142,205,169,.12)" stroke-width="1"/>
      <path d="M388 110c-44 18-82 38-150 54-70 16-138 21-226 18" stroke="#3c2d1b" stroke-width="4.5" opacity=".8"/>
    </g>
    <g>
      <rect x="352" y="22" width="19" height="31" rx="7" fill="#25241b" stroke="#a9854b" stroke-opacity=".6"/>
      <path d="M356 31h11M361 27v8" stroke="#d8a653" stroke-width="2"/>
      <circle cx="362" cy="60" r="4.2" fill="#d8a653" opacity=".5"/>
    </g>
    <g transform="translate(0 168)">
      <path d="M0 0h400v40H0z" fill="url(#desk-face)"/>
      <path d="M0 8h400" stroke="rgba(229,211,174,.16)"/>
      <rect x="45" y="14" width="76" height="19" rx="3" fill="#1a1c14" stroke="rgba(224,178,100,.25)"/>
      <path d="M53 20h58M53 25h36" stroke="rgba(224,178,100,.28)"/>
      <rect x="246" y="11" width="104" height="23" rx="4" fill="#09140e" stroke="rgba(142,205,169,.18)"/>
      <circle cx="260" cy="22.5" r="3" fill="#8ecda9" opacity=".8"/>
      <circle cx="272" cy="22.5" r="3" fill="#3c7556" opacity=".6"/>
      <path d="M285 22.5h48" stroke="rgba(142,205,169,.35)"/>
    </g>
    <g fill="#efe2c5" font-family="monospace" font-size="7" opacity=".42">
      <text x="48" y="16">HUA IAN HOTEL · PBX 03</text>
      <text x="326" y="16">23:59</text>
    </g>
    <circle cx="386" cy="192" r="2.5" fill="#df6b5c" opacity=".9" filter="url(#soft-glow)"/>
  </svg>`;
}

function waveform(call) {
  const seed = [...call.id].reduce((sum, char) => sum + char.charCodeAt(0), 0);
  return Array.from({ length: 32 }, (_, index) => {
    const height = 16 + ((seed * (index + 3) * 17) % 72);
    return `<i style="--i:${index};--h:${height}%"></i>`;
  }).join("");
}

function sessionLabel(session) {
  if (!session) return "";
  if (session.mode === "diagnostic") return `试玩诊断 · 第 ${session.idx + 1} / 5 通`;
  if (session.mode === "daily") return `每日挑战 · 第 ${session.idx + 1} 通`;
  if (session.mode === "endless") return `加班线路 · 第 ${session.idx + 1} 通`;
  return `第 ${session.night} 夜 · 第 ${session.idx + 1} 通`;
}

function renderTitle() {
  selectedNight = Math.min(
    Math.max(1, Number(selectedNight) || game.profile.unlockedNight),
    game.profile.unlockedNight,
  );
  const done = game.profile.completedNights;
  const endlessUnlocked = done.includes(3);
  const today = localDateKey();
  const dailyBest = game.profile.bestDaily[today] || 0;
  const dailyStreak = game.profile.dailyStreak || 0;
  const session = game.profile.session;
  const achievementCount = game.profile.achievements.length;
  const archiveCount = game.profile.archiveCalls.length;
  const endingCount = game.profile.endingTiers.length;
  const startLabel =
    done.length >= STORY_NIGHTS && selectedNight === STORY_FINAL_NIGHT
      ? "从头值班"
      : `开始第 ${selectedNight} 夜`;
  return `<section class="screen title-screen">
    <div class="title-topline">
      <span>槐安饭店 · 总机室 · V${APP_VERSION}</span>
      <b>00:00 / NIGHT SHIFT</b>
    </div>
    <div class="hero">
      <p class="eyebrow">PLEASE ANSWER BEFORE IT RINGS AGAIN</p>
      <h1>零点<em>总机</em></h1>
      <p class="subtitle">十三号插孔</p>
      <p class="tagline">
        零点以后，电话比住客多。<br />
        <strong>请先读守则，再接第一通。</strong>
      </p>
    </div>
    ${switchboardArt()}
    <div class="start-card">
      ${
        session
          ? `<div class="resume-card">
              <div>
                <span>UNFINISHED / 未下班</span>
                <b>${escapeHtml(sessionLabel(session))}</b>
              </div>
              <button type="button" class="text-button" data-action="resume-session">继续接线 →</button>
            </div>`
          : ""
      }
      <div class="night-picker" role="group" aria-label="选择夜班">
        <span class="night-act-label">ACT I · 第 1–${ACT_TWO_START_NIGHT - 1} 夜</span>
        ${NIGHT_ORDER.slice(0, ACT_TWO_START_NIGHT - 1)
          .map(
            (night) => `<button
              type="button"
              class="night-chip"
              data-action="select-night"
              data-night="${night}"
              aria-pressed="${selectedNight === night}"
              aria-label="第 ${night} 夜${game.profile.bestStars[String(night)] ? `，最佳 ${game.profile.bestStars[String(night)]} 星` : ""}"
              ${night > game.profile.unlockedNight ? "disabled" : ""}
            ><b>N${night}</b>第 ${night} 夜${game.profile.bestStars[String(night)] ? `<span class="night-stars" aria-hidden="true">${"★".repeat(game.profile.bestStars[String(night)])}</span>` : ""}</button>`,
          )
          .join("")}
        <span class="night-act-label">ACT II · 第 ${ACT_TWO_START_NIGHT}–${STORY_FINAL_NIGHT} 夜</span>
        ${NIGHT_ORDER.slice(ACT_TWO_START_NIGHT - 1)
          .map(
            (night) => `<button
              type="button"
              class="night-chip"
              data-action="select-night"
              data-night="${night}"
              aria-pressed="${selectedNight === night}"
              aria-label="第 ${night} 夜${game.profile.bestStars[String(night)] ? `，最佳 ${game.profile.bestStars[String(night)]} 星` : ""}"
              ${night > game.profile.unlockedNight ? "disabled" : ""}
            ><b>N${night}</b>第 ${night} 夜${game.profile.bestStars[String(night)] ? `<span class="night-stars" aria-hidden="true">${"★".repeat(game.profile.bestStars[String(night)])}</span>` : ""}</button>`,
          )
          .join("")}
      </div>
      <button type="button" class="primary-button" data-action="start-story">
        <span>${startLabel}</span>
        <small>${session ? "重新选夜" : done.length >= STORY_NIGHTS && selectedNight === STORY_FINAL_NIGHT ? "从第一夜重新开始" : "接起总机"}</small>
      </button>
      <button type="button" class="secondary-button daily-button" data-action="start-daily">
        每日挑战 · ${today}${dailyBest ? ` · 最佳 ${money(dailyBest)}` : ""}${dailyStreak ? ` · 连签 ${dailyStreak} 天` : ""}
      </button>
      <button type="button" class="secondary-button diagnostic-button" data-action="start-diagnostic" ${game.profile.tutorialDone ? "" : "disabled"}>
        试玩诊断 · 5 通线索${game.profile.tutorialDone ? "" : " · 完成引导后开放"}
      </button>
      <button
        type="button"
        class="secondary-button"
        data-action="start-endless"
        ${endlessUnlocked ? "" : "disabled"}
      >${endlessUnlocked ? "加班线路 · 没有下班时间" : "加班线路 · 守完三夜后开放"}</button>
      <div class="save-strip">
        <span>已解锁 第 ${game.profile.unlockedNight} 夜</span>
        <span>${done.length} / ${STORY_NIGHTS} 夜完成</span>
        <span>${archiveCount} / ${CALLS.length} 通归档</span>
        <span>${achievementCount} / ${Object.keys(ACHIEVEMENTS).length} 枚徽章</span>
      </div>
      <div class="title-foot">
        <span>建议戴耳机 · 单夜 8–12 分钟</span>
        <button type="button" class="text-button sound-label" data-action="toggle-sound">声音：${game.profile.sound ? "开" : "关"}</button>
      </div>
    </div>
    <div class="title-tools">
      <button type="button" class="text-button" data-action="open-intro">值班前情</button>
      <button type="button" class="text-button" data-action="open-help">怎么接线</button>
      <button type="button" class="text-button" data-action="open-rulebook">守则全册</button>
      <button type="button" class="text-button" data-action="open-archive">事件簿 ${archiveCount}/${CALLS.length}</button>
      <button type="button" class="text-button" data-action="open-endings">结局 ${endingCount}/${Object.keys(ENDINGS).length}</button>
      <button type="button" class="text-button" data-action="open-achievements">徽章 ${achievementCount}/${Object.keys(ACHIEVEMENTS).length}</button>
      <button type="button" class="text-button" data-action="open-stats">统计</button>
      <button type="button" class="text-button" data-action="open-settings">设置</button>
    </div>
    ${game.profile.notes.length ? `<div class="notes-link"><button type="button" class="text-button" data-action="open-notes">查看 ${game.profile.notes.length} 条交班记录 →</button></div>` : ""}
  </section>`;
}

function tutorialDots(step) {
  return `<div class="tutorial-dots" role="progressbar" aria-valuemin="1" aria-valuemax="3" aria-valuenow="${step + 1}" aria-label="引导进度 ${step + 1} / 3">
    ${[0, 1, 2].map((index) => `<i class="${index <= step ? "on" : ""}"></i>`).join("")}
  </div>`;
}

function tutorialCallHTML(compact = false) {
  const call = game.current;
  return `<div class="tutorial-call">
    <div class="tutorial-call-top">
      <span>INCOMING / ${escapeHtml(call.port)}</span>
      <b>${escapeHtml(call.time)}</b>
    </div>
    <div class="tutorial-call-main">
      <div class="ringer"><svg viewBox="0 0 32 32" aria-hidden="true"><use href="#i-phone"></use></svg></div>
      <div>
        <span>${escapeHtml(call.source)} · ${escapeHtml(call.room)}</span>
        <h3>${escapeHtml(call.caller)}</h3>
        <p>${escapeHtml(call.line)}</p>
      </div>
    </div>
    ${
      compact
        ? ""
        : `<div class="tutorial-call-meta">
            <span>声音 <b>${escapeHtml(call.voice)}</b></span>
            <span>背景 <b>${escapeHtml(call.background)}</b></span>
          </div>`
    }
  </div>`;
}

function renderTutorialIntro() {
  return `<section class="screen tutorial-screen">
    <div class="tutorial-topline">
      <span>FIRST SHIFT / 第一班</span>
      <b>${tutorialDots(0)}</b>
    </div>
    <div class="tutorial-hero">
      <p class="eyebrow">三分钟，只教一通</p>
      <h2>先接一通，<br /><em>再读守则。</em></h2>
      <p>前任接线员留下的守则太长了。第一通电话，我们一步一步来。</p>
    </div>
    <div class="tutorial-steps">
      <div><i>1</i><b>看房号</b><span>来电人说他是谁，不等于登记簿上真的有。</span></div>
      <div><i>2</i><b>翻登记簿</b><span>确认这一间今晚有没有住客。</span></div>
      <div><i>3</i><b>选线路</b><span>把电话接到客房、经理室、保安室，或者挂断。</span></div>
    </div>
    <button type="button" class="primary-button" data-action="tutorial-next">
      <span>接起第一通</span><small>引导不会扣信号灯</small>
    </button>
    <button type="button" class="text-button" data-action="quit">先回标题</button>
  </section>`;
}

function renderTutorialShift() {
  return `<section class="screen tutorial-screen">
    <div class="tutorial-topline">
      <span>STEP 01 / 看房号</span>
      <b>${tutorialDots(0)}</b>
    </div>
    <div class="tutorial-copy">
      <p class="eyebrow">电话已经接进来了</p>
      <h2>先别听他说什么。</h2>
      <p>来电人自称“周起”，要找 402。先记住房号，别看声音像不像。</p>
    </div>
    ${tutorialCallHTML()}
    <div class="tutorial-prompt">
      <span>下一步</span>
      <b>402 今晚有没有住客？</b>
      <p>登记簿就在左手边。翻到今晚这一页。</p>
    </div>
    <button type="button" class="primary-button" data-action="tutorial-next">
      <span>去翻登记簿</span><small>第二步</small>
    </button>
    <button type="button" class="text-button" data-action="quit">先回标题</button>
  </section>`;
}

function renderTutorialLookup() {
  const opened = Boolean(game.tutorial?.viewedRegistry);
  const rows = ["402", "203", "404"];
  return `<section class="screen tutorial-screen">
    <div class="tutorial-topline">
      <span>STEP 02 / 登记簿</span>
      <b>${tutorialDots(1)}</b>
    </div>
    <div class="tutorial-copy">
      <p class="eyebrow">只认今晚这一页</p>
      <h2>402，在住吗？</h2>
      <p>如果登记簿上没有，或者已经退房，就不能把电话接进客房。</p>
    </div>
    ${
      opened
        ? `<div class="tutorial-registry paper-card">
            <div class="paper-kicker"><span>11 月 27 日 · 夜班</span><span>今晚住客</span></div>
            ${rows
              .map((number) => {
                const room = ROOMS[number];
                return `<div class="tutorial-room ${number === "402" ? "focus" : ""}">
                  <span class="room-number">${number}</span>
                  <div class="room-guest"><b>${escapeHtml(room.guest || "—")}</b><span>${escapeHtml(room.note)}</span></div>
                  <span class="room-status ${room.status}">${roomStatusLabel(room)}</span>
                </div>`;
              })
              .join("")}
          </div>
          <button type="button" class="primary-button" data-action="tutorial-next">
            <span>402 在住，回到电话</span><small>第三步</small>
          </button>`
        : `<button type="button" class="registry-cover" data-action="tutorial-open-registry">
            <svg viewBox="0 0 32 32" aria-hidden="true"><use href="#i-book"></use></svg>
            <span>翻开今晚的登记簿</span>
            <small>点击打开</small>
          </button>`
    }
    <button type="button" class="text-button" data-action="quit">先回标题</button>
  </section>`;
}

function renderTutorialRoute() {
  return `<section class="screen tutorial-screen">
    <div class="tutorial-topline">
      <span>STEP 03 / 选线路</span>
      <b>${tutorialDots(2)}</b>
    </div>
    <div class="tutorial-copy">
      <p class="eyebrow">最后一步</p>
      <h2>这通电话，接去哪？</h2>
      <p>402 在住，时间是 00:12，背景安静，来电人也不是维修或送物。</p>
    </div>
    ${tutorialCallHTML(true)}
    <div class="tutorial-evidence">
      <span>登记簿 <b>402 周起 · 在住</b></span>
      <span>时间 <b>00:12 · 未过零点四十</b></span>
      <span>身份 <b>住客 · 不是维修</b></span>
    </div>
    <div class="route-grid tutorial-route-grid">
      ${ACTION_ORDER.map(
        (id, index) => `<button
          type="button"
          class="route-button ${id}"
          data-action="tutorial-answer"
          data-answer="${id}"
          aria-label="${ACTIONS[id].label}，引导快捷键 ${index + 1}"
        >${ACTIONS[id].short}</button>`,
      ).join("")}
    </div>
    <p class="tutorial-foot">${game.tutorial?.mistakes ? `刚才选错 ${game.tutorial.mistakes} 次，不收灯。再试一次。` : "选错不会扣灯，试一次。"}</p>
  </section>`;
}

function briefingTip() {
  if (game.mode === "diagnostic") {
    return "五通线索，分别考登记簿、时间、听筒背景、身份和插孔。这里不计入故事进度，只用来确认玩家能不能独立说出判断依据。";
  }
  if (game.mode === "endless") {
    return "所有守则同时生效。每次判断都要先看房间，再看时间、插孔和听筒背景。撑过十六通电话。";
  }
  if (game.mode === "daily") {
    return "今天的八通电话已经排好。所有守则同时生效，同一天重新开始会得到同一组来电。";
  }
  if (game.night === 1) {
    if (game.profile.tutorialDone) {
      return "第一通已经接对并计入本夜。开门后从第二通开始，先看房号，再看守则。";
    }
    return "登记簿就在左手边。先看房号，再看对方是谁；拿不准时，守则会告诉你往哪条线接。";
  }
  if (game.night === 2) {
    return "今夜多两条。听见雨声就挂断；13 号插孔亮红时，不要接。";
  }
  if (game.night === 3) {
    return "第三夜，402 不接电话；两点以后，所有来电都转经理室。包括你不想接的那一通。";
  }
  if (game.night === 4) {
    return "第四夜，先核对姓名。自称住客、但姓名和登记簿不一致，直接挂断。";
  }
  if (game.night === 5) {
    return "第一幕后半段。沉默、第三次来电和此前所有守则同时生效。";
  }
  if (game.night === 6) {
    return "第一幕最后一夜。自称住客时，声音与登记备注明显不符，也直接挂断。";
  }
  if (game.night === 7) {
    return "第二幕开始。听筒背景里出现磁带倒转声，直接挂断。";
  }
  if (game.night === 8) {
    return "第二幕继续。房号、时间、声音、身份和插孔要交叉核对。";
  }
  if (game.night === 9) {
    return "第三次来电和沉默来电会同时出现。先看房号，再听背景。";
  }
  if (game.night === 10) {
    return "第二幕后半段。旧班表的顺序开始错位，先核对今晚的登记簿。";
  }
  if (game.night === 11) {
    return "旧班表上的电话开始重复。只认今晚的登记簿和全部守则。";
  }
  return "十二夜最后一班。所有守则同时生效。02:03 的来电必须转经理室。";
}

function renderBriefing() {
  const endless = game.mode === "endless";
  const daily = game.mode === "daily";
  const diagnostic = game.mode === "diagnostic";
  const newRuleIds = new Set(
    game.mode === "story"
      ? getRulebook().find((entry) => entry.night === game.night)?.newRules || []
      : [],
  );
  const remaining = Math.max(0, game.queue.length - game.idx);
  const kicker = diagnostic
    ? "DIAGNOSTIC / 五种线索"
    : endless
      ? "OVERTIME / 加班线路"
      : daily
        ? `DAILY / ${game.dailyKey}`
        : `NIGHT ${game.night} / 夜班守则`;
  const heading = diagnostic
    ? "试玩诊断"
    : endless
      ? "加班线路"
      : daily
        ? "每日挑战"
        : `第 ${game.night} 夜`;
  return `<section class="screen briefing-screen">
    <div class="paper-card">
      <div class="paper-kicker">
        <span>${kicker}</span>
        <span>共 ${game.queue.length} 通 · 剩余 ${remaining} 通 · 3 盏信号灯</span>
      </div>
      <h2>${heading}</h2>
      <p class="paper-sub">总机台下压着前任留下的守则。请先读完，再把线路接通。</p>
      <ol class="rule-list">
        ${game.fullRules
          .map(
            (rule) => `<li class="${newRuleIds.has(rule.id) ? "is-new" : ""}"><div><strong>${escapeHtml(rule.title)}${newRuleIds.has(rule.id) ? '<em class="rule-new">本夜新增</em>' : ""}</strong><span>${escapeHtml(rule.text)}</span></div></li>`,
          )
          .join("")}
      </ol>
      <p class="paper-note">${escapeHtml(briefingTip())}</p>
      <div class="paper-actions">
        <button type="button" class="back" data-action="quit">回标题</button>
        <button type="button" class="back" data-action="open-registry">翻登记簿</button>
        <button type="button" class="go" data-action="begin-shift">我记住了，接线</button>
      </div>
    </div>
  </section>`;
}

function renderShift() {
  const call = game.current;
  if (!call) return "";
  const isWhisper = call.voice.includes("呼吸") || call.voice.includes("你的声音");
  const isSilence = call.line.startsWith("（");
  const nightLabel =
    game.mode === "endless"
      ? "加班"
      : game.mode === "daily"
        ? "每日"
        : game.mode === "diagnostic"
          ? "诊断"
        : `第${game.night}夜`;
  const portIs13 = call.port === "13";
  return `<section class="screen shift-screen">
    <header class="hud">
      <div class="hud-clock"><strong>${escapeHtml(call.time)}</strong><span>${nightLabel}</span></div>
      <div class="hud-lamps" role="status" aria-label="信号灯，剩余 ${game.composure} 盏">
        ${Array.from({ length: game.maxComposure }, (_, index) => `<i class="lamp ${index < game.composure ? "on" : ""}"></i>`).join("")}
      </div>
      <div class="hud-actions">
        <button type="button" class="icon-button" data-action="toggle-sound" aria-label="${game.profile.sound ? "关闭声音" : "开启声音"}">${game.profile.sound ? "♪" : "×"}</button>
        <button type="button" class="icon-button" data-action="open-pause" aria-label="暂停">Ⅱ</button>
      </div>
    </header>
    <div class="hud-progress">
      <span>CALL ${String(game.idx + 1).padStart(2, "0")} / ${String(game.queue.length).padStart(2, "0")}</span>
      <span>${game.mode === "endless" ? "没有下班时间" : game.mode === "daily" ? game.dailyKey : game.mode === "diagnostic" ? "五种线索 · 不计入故事进度" : `第 ${game.night} 夜 · 凌晨`}${saveFailed ? " · 存档失败" : ""}</span>
    </div>

    <div class="console">
      <div class="console-topline">
        <span class="live-dot">INCOMING</span>
        <span>${call.diagnosticLabel ? `诊断 / ${escapeHtml(call.diagnosticLabel)}` : `LINE ${escapeHtml(call.port)} · ${escapeHtml(call.source)}`}</span>
      </div>
      <div class="caller-row">
        <div class="ringer"><svg viewBox="0 0 32 32" aria-hidden="true"><use href="#i-phone"></use></svg></div>
        <div>
          <span class="caller-label">${escapeHtml(call.source)} · ${escapeHtml(call.room || "总机")}</span>
          <h2>${escapeHtml(call.caller || "（没有说话）")}</h2>
          <p>${escapeHtml(call.voice)}</p>
        </div>
        <div class="port-badge ${portIs13 ? "bad" : ""}" role="img" aria-label="插孔 ${call.port}">${escapeHtml(call.port)}</div>
      </div>
      <div class="waveform" aria-hidden="true">${waveform(call)}</div>
      <div class="background-tag">听筒背景 <b>${escapeHtml(call.background)}</b></div>
      <blockquote class="transcript ${isWhisper ? "whisper" : ""} ${isSilence ? "silence" : ""}">“${escapeHtml(call.line)}”</blockquote>
      <div class="call-meta">
        <span>来电时间 ${escapeHtml(call.time)}</span>
        <span>${game.hintPenalty ? `提示扣分 −${game.hintPenalty}` : "“先看房号，再看守则”"}</span>
      </div>
    </div>

    ${
      game.hint
        ? `<div class="hint-card">
            <span>RULE CHECK / ${escapeHtml(game.hint.title)}</span>
            <p>${escapeHtml(game.hint.text)}</p>
            <b>${game.hint.cost ? "本通提示已扣 20 分" : "本通提示免费"}</b>
          </div>`
        : ""
    }

    <div class="desk-tools">
      <button type="button" class="tool-button" data-action="open-registry">
        <svg viewBox="0 0 32 32" aria-hidden="true"><use href="#i-book"></use></svg>
        <div><b>登记簿</b><span>谁住在哪一间</span></div>
      </button>
      <button type="button" class="tool-button" data-action="open-rules">
        <svg viewBox="0 0 32 32" aria-hidden="true"><use href="#i-rule"></use></svg>
        <div><b>夜班守则</b><span>${game.fullRules.length} 条生效中</span></div>
      </button>
      <button type="button" class="tool-button hint-tool" data-action="request-hint" ${game.hint ? "disabled" : ""}>
        <svg viewBox="0 0 32 32" aria-hidden="true"><use href="#i-rule"></use></svg>
        <div><b>${game.hint ? "已提示" : "提示"}</b><span>${game.hint ? (game.hint.cost ? "−20 分" : "免扣分") : rewardedAds.available && !adUnavailableForSession ? "看视频免扣分" : "本通扣 20 分"}</span></div>
      </button>
    </div>

    <div class="route-panel">
      <p class="route-label"><span>把电话接到哪里？</span><span>1–4 快速接线</span></p>
      <div class="route-grid">
        ${ACTION_ORDER.map(
          (id, index) => `<button
            type="button"
            class="route-button ${id}"
            data-action="answer"
            data-answer="${id}"
            aria-label="${ACTIONS[id].label}，快捷键 ${index + 1}"
          >${ACTIONS[id].short}</button>`,
        ).join("")}
      </div>
    </div>
    <div class="shift-foot">
      <span>SESSION ${game.startedAt.toString().slice(-6)}</span>
      <span>接错三次，总机断电</span>
    </div>
  </section>`;
}

function renderFeedback() {
  const result = game.lastResult;
  if (!result) return "";
  const bad = !result.ok;
  const nextLabel =
    game.composure <= 0
      ? "总机断电…"
      : game.isLastCall
        ? game.mode === "endless"
          ? "结束加班"
          : game.mode === "daily"
            ? "提交今日记录"
            : game.mode === "diagnostic"
              ? "查看诊断结果"
            : "打烊结算"
        : "接下一通";
  return `<section class="screen feedback-screen">
    <div class="feedback-card ${bad ? "bad" : "good"}" role="status" aria-live="polite">
      <div class="stamp">${bad ? "接错线" : "线路正确"}</div>
      <h2>${bad ? "接错线了" : "接通了"}</h2>
      <p>${escapeHtml(result.message)}</p>
      <div class="feedback-route">
        <span>依据 / ${escapeHtml(result.ruleTitle)}</span>
        <b>${bad ? `应接：${ACTIONS[result.correctAction].label}` : ACTIONS[result.action].label}</b>
      </div>
      <div class="feedback-meta">
        <span>信号灯<b>${Math.max(0, game.composure)} / ${game.maxComposure}</b></span>
        <span>正确<b>${game.correct} 通</b></span>
        <span>错误<b>${game.mistakes} 次</b></span>
      </div>
      <button type="button" class="primary-button" data-action="next">
        <span>${nextLabel}</span>
        <small>${game.composure <= 0 ? "线路正在断开" : "按 Enter 继续"}</small>
      </button>
    </div>
  </section>`;
}

function achievementStrip(items = game.newAchievements) {
  if (!items.length) return "";
  return `<div class="achievement-list" role="group" aria-label="新徽章">
    ${items
      .map(
        (item) => `<div class="achievement">
          <i>★</i>
          <div><b>${escapeHtml(item.title)}</b><span>${escapeHtml(item.description)}</span></div>
        </div>`,
      )
      .join("")}
  </div>`;
}

function ruleReviewHTML() {
  const items = game.getRuleReview();
  if (!items.length) return "";
  return `<div class="rule-review">
    <span>USED RULES / 本夜用到的守则</span>
    ${items
      .map(
        (item) => `<div><b>${escapeHtml(item.title)}</b><em>${item.count} 次</em></div>`,
      )
      .join("")}
  </div>`;
}

const SURVEY_LABELS = {
  difficulty: { easy: "偏简单", ok: "刚好", hard: "偏难" },
  next: { yes: "想继续", maybe: "再看", no: "不想" },
};

function surveyCardHTML() {
  if (game.night !== 1 || game.mode !== "story") return "";
  const answers = game.profile.surveyAnswers;
  if (game.profile.surveyDone && !answers) return "";
  if (answers) {
    return `<div class="survey-card submitted">
      <span>PLAYTEST NOTE / 已提交</span>
      <h3>谢谢，这张反馈已经记下。</h3>
      <p>难度：${SURVEY_LABELS.difficulty[answers.difficulty]} · 规则：${answers.understood ? "说得出依据" : "还说不清"} · 下一夜：${SURVEY_LABELS.next[answers.next]}</p>
      ${answers.comment ? `<blockquote>${escapeHtml(answers.comment)}</blockquote>` : ""}
    </div>`;
  }
  return `<div class="survey-card">
    <span>PLAYTEST NOTE / 两分钟</span>
    <h3>第一夜之后，留下四个判断。</h3>
    <p>只用于验证规则是否讲清楚。不要填写姓名、电话或其他个人信息。</p>
    <div class="survey-group">
      <b>1. 难度</b>
      <label><input type="radio" name="survey-difficulty" value="easy" /> 偏简单</label>
      <label><input type="radio" name="survey-difficulty" value="ok" /> 刚好</label>
      <label><input type="radio" name="survey-difficulty" value="hard" /> 偏难</label>
    </div>
    <div class="survey-group">
      <b>2. 你能说出刚才为什么那样接线吗？</b>
      <label><input type="radio" name="survey-understood" value="yes" /> 能</label>
      <label><input type="radio" name="survey-understood" value="no" /> 还不能</label>
    </div>
    <div class="survey-group">
      <b>3. 想不想接第二夜？</b>
      <label><input type="radio" name="survey-next" value="yes" /> 想</label>
      <label><input type="radio" name="survey-next" value="maybe" /> 再看</label>
      <label><input type="radio" name="survey-next" value="no" /> 不想</label>
    </div>
    <label class="survey-select">4. 最没把握的一条
      <select name="survey-hardest">
        <option value="">没有特别难的</option>
        ${game.fullRules.map((rule) => `<option value="${escapeHtml(rule.id)}">${escapeHtml(rule.title)}</option>`).join("")}
      </select>
    </label>
    <label class="survey-comment">一句话，哪里最卡？
      <textarea name="survey-comment" maxlength="160" rows="2" placeholder="选填，请勿填写个人信息"></textarea>
    </label>
    <button type="button" class="primary-button" data-action="submit-survey">
      <span>提交夜班反馈</span><small>不会上传服务器</small>
    </button>
    <button type="button" class="text-button" data-action="skip-survey">这次先跳过</button>
  </div>`;
}

function renderNightEnd() {
  const summary = game.getSummary();
  const lastNight = game.night >= STORY_FINAL_NIGHT;
  const actBreak = game.night === ACT_TWO_START_NIGHT - 1;
  const finalFailed = lastNight && !summary.finalResolved;
  return `<section class="screen summary-screen">
    <div class="receipt-wrap">
      <div class="receipt">
        <div class="receipt-head">
          <h2>${lastNight ? "最后一夜 · 打烊" : actBreak ? "第一幕结束 · 打烊" : `第 ${game.night} 夜 · 打烊`}</h2>
          <p>槐安饭店 · 总机室 · 夜班记录</p>
          <div class="receipt-stars" role="img" aria-label="${summary.stars} 星">${stars(summary.stars)}</div>
        </div>
        <ul class="receipt-lines">
          <li><span>接听来电</span><b>${summary.calls} 通</b></li>
          <li><span>接线正确</span><b>${summary.correct} 通</b></li>
          <li><span>接错线路</span><b>${summary.mistakes} 次</b></li>
          <li><span>剩余信号灯</span><b>${summary.composure} / 3</b></li>
          ${game.hintPenalty ? `<li><span>提示扣分</span><b>−${game.hintPenalty}</b></li>` : ""}
          <li><span>夜班评分</span><b>${money(summary.score)}</b></li>
          <li><span>本夜最佳</span><b>${money(summary.best)}</b></li>
        </ul>
        ${ruleReviewHTML()}
        <div class="receipt-total"><span>TOTAL / 值班评价</span><span>${money(summary.score)} 分</span></div>
        <p class="receipt-note">${escapeHtml(summary.note || "总机安静下来。窗外还没有天亮。")}${finalFailed ? " 最后一通电话，你没有转给经理室。" : ""}</p>
        <div class="share-row">
          <button type="button" class="text-button share-button" data-action="share">分享文字 ↗</button>
          <button type="button" class="text-button share-button" data-action="share-image">保存小票图片 ↓</button>
        </div>
      </div>
    </div>
    ${surveyCardHTML()}
    ${achievementStrip()}
    <div class="summary-actions">
      <button type="button" class="secondary-button" data-action="retry">重守本夜</button>
      <button type="button" class="primary-button" data-action="advance-story"><span>${lastNight ? "天亮之后" : actBreak ? "第二幕" : `第 ${game.night + 1} 夜`}</span><small>${lastNight ? "查看结局" : actBreak ? "下一周的值班表" : "下一本守则"}</small></button>
    </div>
  </section>`;
}

function renderEndlessEnd() {
  const summary = game.getSummary();
  return `<section class="screen summary-screen">
    <div class="receipt-wrap">
      <div class="receipt">
        <div class="receipt-head">
          <h2>加班结束</h2>
          <p>没有下班时间 · 第 ${summary.calls} 通之后</p>
          <div class="receipt-stars" role="img" aria-label="值班评分 ${summary.stars} 星">${stars(summary.stars)}</div>
        </div>
        <ul class="receipt-lines">
          <li><span>接线正确</span><b>${summary.correct} 通</b></li>
          <li><span>接错线路</span><b>${summary.mistakes} 次</b></li>
          <li><span>剩余信号灯</span><b>${summary.composure} / 3</b></li>
          ${game.hintPenalty ? `<li><span>提示扣分</span><b>−${game.hintPenalty}</b></li>` : ""}
          <li><span>加班评分</span><b>${money(summary.score)}</b></li>
          <li><span>历史最佳</span><b>${money(summary.best)}</b></li>
        </ul>
        ${ruleReviewHTML()}
        <div class="receipt-total"><span>OVERTIME / 加班</span><span>${money(summary.score)} 分</span></div>
        <p class="receipt-note">总机没有下班。只是你暂时拔掉了自己的那根线。</p>
        <div class="share-row">
          <button type="button" class="text-button share-button" data-action="share">分享文字 ↗</button>
          <button type="button" class="text-button share-button" data-action="share-image">保存小票图片 ↓</button>
        </div>
      </div>
    </div>
    ${achievementStrip()}
    <div class="summary-actions">
      <button type="button" class="secondary-button" data-action="retry">再来一班</button>
      <button type="button" class="primary-button" data-action="title"><span>回到总机</span></button>
    </div>
  </section>`;
}

function renderDailyEnd() {
  const summary = game.getSummary();
  return `<section class="screen summary-screen">
    <div class="receipt-wrap">
      <div class="receipt">
        <div class="receipt-head">
          <h2>今日总机</h2>
          <p>DAILY / ${escapeHtml(summary.dailyKey || localDateKey())}</p>
          <div class="receipt-stars" role="img" aria-label="值班评分 ${summary.stars} 星">${stars(summary.stars)}</div>
        </div>
        <ul class="receipt-lines">
          <li><span>接听来电</span><b>${summary.calls} 通</b></li>
          <li><span>接线正确</span><b>${summary.correct} 通</b></li>
          <li><span>接错线路</span><b>${summary.mistakes} 次</b></li>
          <li><span>剩余信号灯</span><b>${summary.composure} / 3</b></li>
          <li><span>今日评分</span><b>${money(summary.score)}</b></li>
          <li><span>今日最佳</span><b>${money(summary.best)}</b></li>
        </ul>
        ${ruleReviewHTML()}
        <div class="receipt-total"><span>DAILY / 今日记录</span><span>${money(summary.score)} 分</span></div>
        <p class="receipt-note">同一天再次接线会得到同一组电话。明天零点，线路会重新排班。</p>
        <div class="share-row">
          <button type="button" class="text-button share-button" data-action="share">分享文字 ↗</button>
          <button type="button" class="text-button share-button" data-action="share-image">保存小票图片 ↓</button>
        </div>
      </div>
    </div>
    ${achievementStrip()}
    <div class="summary-actions">
      <button type="button" class="secondary-button" data-action="retry">再守一次</button>
      <button type="button" class="primary-button" data-action="title"><span>回到总机</span></button>
    </div>
  </section>`;
}

function renderDiagnosticEnd() {
  const summary = game.getSummary();
  const results = game.getDiagnosticReview();
  return `<section class="screen summary-screen">
    <div class="receipt-wrap">
      <div class="receipt">
        <div class="receipt-head">
          <h2>试玩诊断 · 完成</h2>
          <p>五种线索 · 答错不扣灯，五通都会走完</p>
          <div class="receipt-stars" role="img" aria-label="${summary.stars} 星">${stars(summary.stars)}</div>
        </div>
        <div class="diagnostic-score">
          <strong>${summary.correct} / ${results.length || 5}</strong>
          <span>能独立判断的线索</span>
        </div>
        <div class="diagnostic-list">
          ${results
            .map(
              (item) => `<div class="diagnostic-row ${item.ok ? "ok" : "bad"}">
                <i>${item.ok ? "✓" : "×"}</i>
                <div><b>${escapeHtml(item.label)}</b><span>${escapeHtml(item.ruleId === "standard" ? "普通客房" : game.fullRules.find((rule) => rule.id === item.ruleId)?.title || "判断依据")}</span></div>
                <em>${item.ok ? "判断正确" : `应接：${ACTIONS[item.correct].label}`}</em>
              </div>`,
            )
            .join("")}
        </div>
        <p class="receipt-note">诊断结果只保存在本地。若有三条以上没把握，回到登记簿和守则重新看一遍，再进第一夜。</p>
        <button type="button" class="text-button share-button" data-action="export-playtest">导出匿名记录</button>
      </div>
    </div>
    <div class="summary-actions">
      <button type="button" class="secondary-button" data-action="retry">再测一次</button>
      <button type="button" class="primary-button" data-action="title"><span>回到总机</span></button>
    </div>
  </section>`;
}

function renderFailed() {
  return `<section class="screen failed-screen">
    <div class="big-mark">断电</div>
    <h2>总机不亮了</h2>
    <p>三次接错之后，信号灯一盏接一盏熄灭。听筒里还有人在等，但你已经分不清哪一根线是自己的。</p>
    <div class="ending-stats">
      <span>正确<b>${game.correct}</b></span>
      <span>错误<b>${game.mistakes}</b></span>
      <span>评分<b>${money(game.getScore())}</b></span>
    </div>
    <div class="failed-actions">
      <button type="button" class="secondary-button" data-action="title">回到标题</button>
      <button type="button" class="primary-button" data-action="retry"><span>重守本夜</span></button>
    </div>
  </section>`;
}

function renderEnding() {
  const finalResolved = Boolean(game.lastResult?.final && game.lastResult?.ok);
  const perfect = finalResolved && game.getEndingTier() === "perfect";
  const threeStarNights = NIGHT_ORDER.filter(
    (night) => game.profile.bestStars[String(night)] === 3,
  ).length;
  if (!finalResolved) {
    return `<section class="screen ending-screen">
      <div class="big-mark" style="color:var(--red)">06:00</div>
      <h2>接班的人来了</h2>
      <p>你把最后一通电话挂断了。门外没有脚步。经理室的灯亮了一整夜，但没有人走出来。</p>
      <div class="ending-letter">
        <b>FROM / 交接记录</b>
        02:03，有一通内线。你没有转经理室。<br />
        登记簿第 402 页的客人栏是空的。总机台上多了一根没有插回去的线。<br /><br />
        接班的人问你：昨晚有人来过吗？<br />
        你说：没有。
      </div>
      <div class="ending-stats">
        <span>完成夜班<b>${game.profile.completedNights.length} / ${STORY_NIGHTS}</b></span>
        <span>交班记录<b>${game.profile.notes.length}</b></span>
        <span>结局收集<b>${game.profile.endingTiers.length} / ${Object.keys(ENDINGS).length}</b></span>
        <span>十二夜三星<b>${threeStarNights} / ${STORY_NIGHTS}</b></span>
        <span>加班最佳<b>${money(game.profile.bestEndless)}</b></span>
      </div>
      <button type="button" class="text-button share-button" data-action="share">分享结局 ↗</button>
      <div class="ending-actions">
        <button type="button" class="secondary-button" data-action="title">回到总机</button>
        <button type="button" class="secondary-button" data-action="retry">重守最后一夜</button>
      </div>
    </section>`;
  }
  return `<section class="screen ending-screen">
    <div class="big-mark">06:00</div>
    <h2>${perfect ? "灯全亮着" : "第一班公交进站了"}</h2>
    <p>${perfect ? "十二夜，没有一盏信号灯熄灭。02:03，你把最后一通电话转给经理室。铃响三声，有人接起。" : "02:03，你把最后一通电话转给经理室。铃响三声，有人接起。那是你自己的声音。"}</p>
    <div class="ending-letter">
      <b>FROM / ${perfect ? "值班记录" : "前任接线员"}</b>
      ${perfect ? "你把十二夜全部守成了三星。每一本守则都翻到最后一页，每一通电话都没有接错。<br /><br />天亮时，总机台上的十三号插孔第一次没有闪红。你把听筒挂回去，听见值班室里有人说：这班可以交给你。" : "谢谢你替我把这十二夜都守完了。第一幕的六夜，和第二幕的六夜，电话都没有停过。<br /><br />守则是拿来保护人的，不是拿来害怕人的。402 那位客人每晚都打来，只是想听一句“有人接”。<br />经理室从来没有人。你接起的，是下一个接线员。<br /><br />如果你还愿意回来，明天零点，电话还会响。"}
    </div>
    <div class="ending-stats">
      <span>完成夜班<b>${game.profile.completedNights.length} / ${STORY_NIGHTS}</b></span>
      <span>交班记录<b>${game.profile.notes.length}</b></span>
      <span>结局收集<b>${game.profile.endingTiers.length} / ${Object.keys(ENDINGS).length}</b></span>
      <span>十二夜三星<b>${threeStarNights} / ${STORY_NIGHTS}</b></span>
      <span>加班最佳<b>${money(game.profile.bestEndless)}</b></span>
    </div>
    <button type="button" class="text-button share-button" data-action="share">分享结局 ↗</button>
    <div class="ending-actions">
      <button type="button" class="secondary-button" data-action="title">回到总机</button>
      <button type="button" class="primary-button" data-action="start-endless"><span>加班线路</span></button>
    </div>
  </section>`;
}

function render() {
  applyPreferences();
  const phase = game.phase;
  if (phase === "title") {
    appEl.innerHTML = renderTitle();
  } else if (phase === "tutorial_intro") {
    appEl.innerHTML = renderTutorialIntro();
  } else if (phase === "tutorial_shift") {
    appEl.innerHTML = renderTutorialShift();
  } else if (phase === "tutorial_lookup") {
    appEl.innerHTML = renderTutorialLookup();
  } else if (phase === "tutorial_route") {
    appEl.innerHTML = renderTutorialRoute();
  } else if (phase === "briefing") {
    appEl.innerHTML = renderBriefing();
  } else if (phase === "shift") {
    appEl.innerHTML = renderShift();
  } else if (phase === "feedback") {
    appEl.innerHTML = renderFeedback();
  } else if (phase === "nightEnd") {
    appEl.innerHTML = renderNightEnd();
  } else if (phase === "endlessEnd") {
    appEl.innerHTML = renderEndlessEnd();
  } else if (phase === "dailyEnd") {
    appEl.innerHTML = renderDailyEnd();
  } else if (phase === "diagnosticEnd") {
    appEl.innerHTML = renderDiagnosticEnd();
  } else if (phase === "failed") {
    appEl.innerHTML = renderFailed();
  } else if (phase === "ending") {
    appEl.innerHTML = renderEnding();
  }
  if (lastPhase !== phase) {
    if (
      phase === "nightEnd" ||
      phase === "endlessEnd" ||
      phase === "dailyEnd" ||
      phase === "diagnosticEnd" ||
      phase === "ending"
    ) {
      audio.dawn();
    }
    if (game.newAchievements.length) {
      showToast(`获得徽章：${game.newAchievements.map((item) => item.title).join("、")}`);
    }
    lastPhase = phase;
    announce(`已进入：${phaseAnnouncement(phase)}`);
    window.scrollTo(0, 0);
  }
  if (phase === "shift" && game.current && game.current.uid !== lastCallUid) {
    lastCallUid = game.current.uid;
    callShownAt = Date.now();
  }
}

function phaseAnnouncement(phase) {
  const labels = {
    title: "总机标题页",
    tutorial_intro: "互动新手引导",
    tutorial_shift: "引导：查看来电",
    tutorial_lookup: "引导：翻登记簿",
    tutorial_route: "引导：选择线路",
    briefing: "夜班守则",
    shift: "接线中",
    feedback: "接线结果",
    nightEnd: "夜班结算",
    dailyEnd: "每日挑战结算",
    endlessEnd: "加班结算",
    diagnosticEnd: "线索诊断结果",
    failed: "总机断电",
    ending: "结局",
  };
  return labels[phase] || "游戏界面";
}

function openModal(html) {
  if (!modalOpen) {
    previousFocus =
      document.activeElement instanceof HTMLElement
        ? document.activeElement
        : null;
  }
  modalRoot.innerHTML = `<div class="modal-backdrop"><div class="modal" role="dialog" aria-modal="true">${html}</div></div>`;
  modalOpen = true;
  const modal = modalRoot.querySelector(".modal");
  const heading = modalRoot.querySelector(".modal h2");
  if (modal && heading) {
    heading.id = "modal-title";
    modal.setAttribute("aria-labelledby", "modal-title");
  }
  const focusTarget =
    modalRoot.querySelector(".modal button, .modal a[href], .modal input, .modal select, .modal textarea") ||
    modal;
  if (focusTarget) {
    if (!focusTarget.hasAttribute("tabindex") && focusTarget === modal) {
      focusTarget.setAttribute("tabindex", "-1");
    }
    focusTarget.focus({ preventScroll: true });
  }
}

function closeModal() {
  modalRoot.innerHTML = "";
  modalOpen = false;
  if (previousFocus?.isConnected) {
    previousFocus.focus({ preventScroll: true });
  }
  previousFocus = null;
}

function hasReleaseConsent() {
  return game.profile.consentVersion >= RELEASE_CONFIG.privacyVersion;
}

function startSessionTracking() {
  track("session_start", {
    resumed: Boolean(game.profile.session),
    tutorial_done: game.profile.tutorialDone,
  });
  persist();
}

function consentModal(review = false) {
  const operator = RELEASE_CONFIG.operatorName || "发布主体待配置";
  const contact = RELEASE_CONFIG.contactEmail || "发布前待配置";
  openModal(`
    <h2>${review ? "隐私与适龄说明" : "开始值班之前"}</h2>
    <div class="consent-rating"><b>${RELEASE_CONFIG.ageRating}</b><span>建议适龄</span></div>
    <p class="modal-sub">${escapeHtml(RELEASE_CONFIG.ageNotice)}</p>
    <div class="consent-summary">
      <p><b>本地保存：</b>夜班进度、设置和匿名玩法记录保存在当前浏览器。</p>
      <p><b>匿名记录：</b>只含安装级随机 ID 和玩法事件，不上传服务器；你可以在设置中导出或清除。</p>
      <p><b>主动反馈：</b>问卷备注由你主动填写，请不要填写姓名、电话或其他个人信息。</p>
      <p><b>不会申请：</b>定位、通讯录、相机、麦克风或设备指纹权限。</p>
    </div>
    <details class="consent-details">
      <summary>完整隐私与用户协议摘要</summary>
      <p>运营主体：${escapeHtml(operator)} · 联系邮箱：${escapeHtml(contact)}</p>
      <p>本游戏提供离线规则判断与本地存档。只有在你点击导出时，匿名记录才会离开浏览器。清除本地记录会删除存档、设置和匿名事件。</p>
      <p>分享功能只在你主动点击时打开系统分享或生成图片。游戏不读取系统剪贴板，不建立账号，不进行广告画像。</p>
      <p>本作含悬疑、惊吓与深夜氛围，建议 12 岁以上玩家体验。正式发布前还需完成运营主体信息、隐私保护指引和平台审核。</p>
    </details>
    <p class="consent-link"><a href="./privacy.html" target="_blank" rel="noopener">打开完整隐私说明页 ↗</a></p>
    <div class="consent-actions">
      ${
        review
          ? `<button type="button" class="primary-button" data-action="close-modal"><span>返回游戏</span></button>
             <button type="button" class="secondary-button" data-action="revoke-consent">撤回同意</button>`
          : `<button type="button" class="primary-button" data-action="agree-consent"><span>同意并开始</span><small>可随时在设置中撤回</small></button>
             <button type="button" class="secondary-button" data-action="decline-consent">不同意</button>`
      }
    </div>
  `);
  modalRoot.querySelector(".modal")?.setAttribute("data-consent-gate", review ? "review" : "required");
}

function grantConsent() {
  game.profile.consentVersion = RELEASE_CONFIG.privacyVersion;
  game.profile.consentAt = new Date().toISOString();
  closeModal();
  startSessionTracking();
  render();
  consumeLaunchIntent();
  showToast("隐私与适龄说明已确认，开始值班。");
}

function declineConsent() {
  openModal(`
    <h2>无法继续</h2>
    <p class="modal-sub">游戏只会在你同意本地存档与匿名玩法记录说明后启动。</p>
    <div class="modal-actions">
      <button type="button" class="primary-button" data-action="open-consent"><span>重新阅读</span></button>
    </div>
  `);
  modalRoot.querySelector(".modal")?.setAttribute("data-consent-gate", "required");
}

function helpModal() {
  return openModal(`
    <h2>怎么接线</h2>
    <p class="modal-sub">每通电话先查证据，再选线路。接错三次会断电，本夜重来。</p>
    <div class="modal-rule"><i>1</i><div><b>读来电</b><span>看时间、插孔、房号和对方自称的身份。</span></div></div>
    <div class="modal-rule"><i>2</i><div><b>查登记簿与守则</b><span>登记簿只认今晚这一页；守则按当夜生效列表判断。</span></div></div>
    <div class="modal-rule"><i>3</i><div><b>选择线路</b><span>客房、经理室、保安室、挂断。数字键 1–4 也可以操作。</span></div></div>
    <div class="modal-rule"><i>4</i><div><b>检查反馈</b><span>每次接线后都会说明依据；不确定时可用一次提示，但会扣分。</span></div></div>
    <div class="modal-actions">
      <button type="button" class="primary-button" data-action="close-modal"><span>开始接线</span></button>
    </div>
  `);
}

function rulebookModal() {
  const rulebook = getRulebook();
  return openModal(`
    <h2>夜班守则全册</h2>
    <p class="modal-sub">十二夜共 12 条生效守则。每页只显示当夜会生效的全部规则，标有“本夜新增”的是第一次出现的条目。</p>
    <div class="rulebook">
      ${rulebook
        .map(({ night, rules, newRules }) => {
          const newIds = new Set(newRules);
          return `<details class="rulebook-night" ${night === 1 ? "open" : ""}>
            <summary>
              <span>第 ${night} 夜</span>
              <em>${rules.length} 条生效${newRules.length ? ` · 新增 ${newRules.length}` : " · 巩固旧规则"}</em>
            </summary>
            <div class="rulebook-list">
              ${rules
                .map(
                  (rule) => `<div class="modal-rule ${newIds.has(rule.id) ? "is-new" : ""}">
                    <i>${escapeHtml(rule.no)}</i>
                    <div><b>${escapeHtml(rule.title)}${newIds.has(rule.id) ? '<span class="rule-new">本夜新增</span>' : ""}</b><span>${escapeHtml(rule.text)}</span></div>
                  </div>`,
                )
                .join("")}
            </div>
          </details>`;
        })
        .join("")}
    </div>
    <div class="modal-actions">
      <button type="button" class="primary-button" data-action="close-modal"><span>合上守则全册</span></button>
    </div>
  `);
}

function rulesModal() {
  const modeLabel =
    game.mode === "story"
      ? `第 ${game.night} 夜`
      : game.mode === "daily"
        ? "每日挑战"
        : game.mode === "diagnostic"
          ? "试玩诊断"
          : "加班线路";
  const newRuleIds = new Set(
    game.mode === "story"
      ? getRulebook().find((entry) => entry.night === game.night)?.newRules || []
      : [],
  );
  return openModal(`
    <h2>夜班守则</h2>
    <p class="modal-sub">${game.mode === "story" ? `${modeLabel}，当前生效的 ${game.fullRules.length} 条。` : `${modeLabel}，所有守则同时生效。`}</p>
    ${game.fullRules
      .map(
        (rule) => `<div class="modal-rule ${newRuleIds.has(rule.id) ? "is-new" : ""}"><i>${escapeHtml(rule.no)}</i><div><b>${escapeHtml(rule.title)}${newRuleIds.has(rule.id) ? '<span class="rule-new">本夜新增</span>' : ""}</b><span>${escapeHtml(rule.text)}</span></div></div>`,
      )
      .join("")}
    <div class="modal-actions">
      <button type="button" class="primary-button" data-action="close-modal"><span>继续接线</span></button>
    </div>
  `);
}

function registryModal() {
  return openModal(`
    <h2>今晚住客登记</h2>
    <p class="modal-sub">槐安饭店 · 11 月 27 日 · 夜班。只认这一页，不认来电人说什么。</p>
    <div class="room-list">
      ${ROOM_ORDER.map((number) => {
        const room = ROOMS[number];
        return `<div class="room-row">
          <span class="room-number">${number}</span>
          <div class="room-guest">
            <b>${escapeHtml(room.guest || "—")}</b>
            <span>${escapeHtml(room.note)}</span>
          </div>
          <span class="room-status ${room.status}">${roomStatusLabel(room)}</span>
        </div>`;
      }).join("")}
    </div>
    <div class="modal-actions">
      <button type="button" class="primary-button" data-action="close-modal"><span>合上登记簿</span></button>
    </div>
  `);
}

function notesModal() {
  const notes = game.profile.notes;
  return openModal(`
    <h2>交班记录</h2>
    <p class="modal-sub">每守完一夜，守则背面会多出一句话。</p>
    ${
      notes.length
        ? notes
            .map(
              (note, index) => `<div class="modal-rule"><i>${index + 1}</i><div><b>第 ${index + 1} 夜</b><span>${escapeHtml(note.replace(/^第.夜：/, ""))}</span></div></div>`,
            )
            .join("")
        : `<p class="modal-sub">还没有交班记录。先去守第一夜。</p>`
    }
    <div class="modal-actions">
      <button type="button" class="primary-button" data-action="close-modal"><span>合上本子</span></button>
    </div>
  `);
}

function archiveModal() {
  const unlocked = new Set(game.profile.archiveCalls);
  const entries = getArchiveEntries();
  return openModal(`
    <h2>接线事件簿</h2>
    <p class="modal-sub">已归档 ${unlocked.size} / ${entries.length} 通不同来电。接通后自动记录，回听不会重复计数。</p>
    ${NIGHT_ORDER
      .map((night) => {
        const nightEntries = entries.filter((entry) => entry.night === night);
        const nightCount = nightEntries.filter((entry) => unlocked.has(entry.id)).length;
        return `<div class="archive-night">
          <h3>第 ${night} 夜 <em>${nightCount} / ${nightEntries.length}</em></h3>
          <div class="room-list compact">
            ${nightEntries
              .map((entry) => {
                const seen = unlocked.has(entry.id);
                return `<div class="room-row archive-row ${seen ? "seen" : "locked"}">
                  <span class="room-number">${entry.time}</span>
                  <div class="room-guest">
                    <b>${seen ? escapeHtml(entry.room || "总机内线") : "未归档"}${entry.final && seen ? " · 终局来电" : ""}</b>
                    <span>${seen ? escapeHtml(entry.line) : "在值班中接到这通电话后解锁。"}</span>
                  </div>
                  <span class="room-status ${seen ? "inhouse" : "vacant"}">${seen ? "已归档" : "未解锁"}</span>
                </div>`;
              })
              .join("")}
          </div>
        </div>`;
      })
      .join("")}
    <div class="modal-actions">
      <button type="button" class="primary-button" data-action="close-modal"><span>合上事件簿</span></button>
    </div>
  `);
}

function achievementsModal() {
  const unlocked = new Set(game.profile.achievements);
  return openModal(`
    <h2>值班徽章</h2>
    <p class="modal-sub">已解锁 ${unlocked.size} / ${Object.keys(ACHIEVEMENTS).length} 枚。徽章只记录玩法里程碑，不提供数值加成。</p>
    <div class="achievement-list full">
      ${Object.values(ACHIEVEMENTS)
        .map(
          (item) => `<div class="achievement ${unlocked.has(item.id) ? "unlocked" : "locked"}">
            <i>${unlocked.has(item.id) ? "★" : "☆"}</i>
            <div><b>${escapeHtml(item.title)}</b><span>${escapeHtml(item.description)}</span></div>
          </div>`,
        )
        .join("")}
    </div>
    <div class="modal-actions">
      <button type="button" class="primary-button" data-action="close-modal"><span>合上徽章册</span></button>
    </div>
  `);
}

function endingsModal() {
  const endings = getEndingCollection(game.profile.endingTiers);
  const unlocked = endings.filter((ending) => ending.unlocked).length;
  return openModal(`
    <h2>结局收集</h2>
    <p class="modal-sub">已解锁 ${unlocked} / ${endings.length} 种结局。十二夜全部三星并正确处理最后一通电话，会进入最高等级结局。</p>
    <div class="achievement-list full">
      ${endings
        .map(
          (ending) => `<div class="achievement ${ending.unlocked ? "unlocked" : "locked"}">
            <i>${ending.unlocked ? "★" : "☆"}</i>
            <div><b>${escapeHtml(ending.unlocked ? ending.title : "未解锁结局")}</b><span>${escapeHtml(ending.description)}</span></div>
          </div>`,
        )
        .join("")}
    </div>
    <div class="modal-actions">
      <button type="button" class="primary-button" data-action="close-modal"><span>合上结局册</span></button>
    </div>
  `);
}

function statsModal() {
  const stats = game.profile.stats;
  const accuracy = stats.calls ? Math.round((stats.correct / stats.calls) * 100) : 0;
  return openModal(`
    <h2>值班统计</h2>
    <p class="modal-sub">只保存在当前浏览器。清除浏览器数据会一并清除。</p>
    <div class="stats-grid">
      <span>接听总数<b>${money(stats.calls)}</b></span>
      <span>接线正确<b>${money(stats.correct)}</b></span>
      <span>准确率<b>${accuracy}%</b></span>
      <span>接错次数<b>${money(stats.mistakes)}</b></span>
      <span>使用提示<b>${money(stats.hints)}</b></span>
      <span>完成班次<b>${money(stats.shifts)}</b></span>
      <span>每日挑战<b>${money(stats.dailyCompleted)}</b></span>
      <span>加班次数<b>${money(stats.endlessCompleted)}</b></span>
      <span>通关结局<b>${money(stats.storyEndings)}</b></span>
    </div>
    <div class="modal-actions">
      <button type="button" class="primary-button" data-action="close-modal"><span>合上统计</span></button>
    </div>
  `);
}

function settingsModal() {
  const recoveryAvailable = Boolean(readRecoveryText(localStorage));
  return openModal(`
    <h2>总机设置</h2>
    <p class="modal-sub">版本 ${APP_VERSION} · 试玩版不会上传任何数据。</p>
    <div class="playtest-card">
      <div>
        <span>PLAYTEST / 匿名记录</span>
        <b>${game.profile.playtest?.events?.length || 0} 条事件</b>
        <p>只记录玩法事件和安装级随机 ID，不采集姓名、联系方式或设备指纹。你可以随时导出或随本地记录一起清除。</p>
      </div>
      <button type="button" class="secondary-button" data-action="export-playtest">导出 JSON</button>
    </div>
    <div class="backup-card">
      <div>
        <span>SAVE / 本地存档</span>
        <b>${saveFailed ? "写入异常" : "备份与恢复"}</b>
        <p>备份文件包含夜班进度、设置、徽章和匿名记录；恢复时会替换当前存档。文件只下载到本机。</p>
      </div>
      <div class="backup-actions">
        <button type="button" class="secondary-button" data-action="export-save">备份存档</button>
        <label class="file-button">恢复存档
          <input type="file" data-save-file aria-label="导入存档备份" accept="application/json,.json" />
        </label>
      </div>
    </div>
    <div class="tester-card">
      <span>TESTER / 本机状态</span>
      <div class="tester-grid">
        <span>应用<b>V${escapeHtml(APP_VERSION)}</b></span>
        <span>存档<b>${saveFailed ? "异常" : "正常"}</b></span>
        <span>离线<b>${offlineReady ? "就绪" : "检测中"}</b></span>
        <span>运行<b>${isStandalone() ? "已安装" : "浏览器"}</b></span>
      </div>
    </div>
    <div class="review-import-card">
      <span>RECRUIT / 试玩回收台</span>
      <p>把玩家导出的 JSON 批量带入本机，检查 20 人目标、首夜完成率、规则理解和薄弱线索。每批最多 16 份，可继续追加；文件不会上传。</p>
      <div class="review-import-actions">
        <label class="file-button">选择 JSON
          <input type="file" data-playtest-files aria-label="导入试玩 JSON" accept="application/json,.json" multiple />
        </label>
        <button type="button" class="secondary-button" data-action="open-review" ${lastAggregateReview ? "" : "disabled"}>查看回收进度</button>
      </div>
    </div>
    <div class="settings-list">
      <div class="settings-row">
        <div><b>隐私与适龄</b><span>${escapeHtml(RELEASE_CONFIG.ageRating)} · 本地数据说明</span></div>
        <button type="button" class="setting-toggle" data-action="open-consent">查看</button>
      </div>
      <div class="settings-row">
        <div><b>安装到桌面</b><span>${escapeHtml(installSupportLabel())}</span></div>
        <button type="button" class="setting-toggle" data-action="install-app" aria-pressed="${isStandalone()}">${isStandalone() ? "已安装" : "安装"}</button>
      </div>
      <div class="settings-row">
        <div><b>运行诊断</b><span>${runtimeErrors.length ? `已记录 ${runtimeErrors.length} 条运行错误` : "可导出运行环境与错误摘要"}</span></div>
        <button type="button" class="setting-toggle" data-action="export-diagnostics">导出</button>
      </div>
      ${
        recoveryAvailable
          ? `<div class="settings-row">
              <div><b>存档修复包</b><span>检测到无法读取的原始存档副本</span></div>
              <button type="button" class="setting-toggle" data-action="export-recovery">导出</button>
            </div>`
          : ""
      }
      <div class="settings-row">
        <div><b>隐私政策全文</b><span>运营主体、数据用途与删除方式</span></div>
        <a class="setting-toggle" href="./privacy.html" target="_blank" rel="noopener">查看</a>
      </div>
      <div class="settings-row">
        <div><b>帮助与支持</b><span>继续班次、备份迁移、删除数据与常见问题</span></div>
        <a class="setting-toggle" href="./support.html" target="_blank" rel="noopener">查看</a>
      </div>
      <div class="settings-row">
        <div><b>声音</b><span>合成铃音与线路底噪</span></div>
        <button type="button" class="setting-toggle" data-action="toggle-setting-sound" aria-pressed="${game.profile.sound}">${game.profile.sound ? "开" : "关"}</button>
      </div>
      <div class="settings-row volume-row">
        <div>
          <b>音量与试听</b>
          <span>外放与耳机共用这套合成音</span>
          <input
            class="volume-slider"
            type="range"
            min="0"
            max="100"
            step="5"
            value="${Math.round(game.profile.volume * 100)}"
            data-setting-volume
            aria-label="游戏音量"
          />
        </div>
        <button type="button" class="setting-toggle" data-action="audition-sound">试听</button>
      </div>
      <div class="settings-row">
        <div><b>大字模式</b><span>放大对白和守则文字</span></div>
        <button type="button" class="setting-toggle" data-action="toggle-text-scale" aria-pressed="${game.profile.textScale === "large"}">${game.profile.textScale === "large" ? "开" : "关"}</button>
      </div>
      <div class="settings-row">
        <div><b>触感反馈</b><span>接错线路时轻微震动</span></div>
        <button type="button" class="setting-toggle" data-action="toggle-haptics" aria-pressed="${game.profile.haptics}">${game.profile.haptics ? "开" : "关"}</button>
      </div>
      <div class="settings-row">
        <div><b>减少动态效果</b><span>关闭闪烁、位移和长过渡动画</span></div>
        <button type="button" class="setting-toggle" data-action="toggle-reduced-motion" aria-pressed="${game.profile.reducedMotion}">${game.profile.reducedMotion ? "开" : "关"}</button>
      </div>
    </div>
    <div class="modal-actions">
      <button type="button" class="secondary-button" data-action="confirm-clear-save">删除全部本地数据</button>
      <button type="button" class="primary-button" data-action="close-modal"><span>完成设置</span></button>
    </div>
  `);
}

function reviewModal() {
  const review = lastAggregateReview;
  if (!review) {
    showToast("先导入至少一份匿名试玩 JSON。", true);
    return;
  }
  const pct = (value) => `${Math.round(value * 100)}%`;
  return openModal(`
    <h2>试玩回收台</h2>
    <p class="modal-sub">本地汇总，不上传。重复安装 ID 只保留最新导出。</p>
    <div class="review-gate ${review.passed ? "passed" : ""}">
      <strong>${review.metrics.submittedPlayers} / ${review.target}</strong>
      <span>${review.passed ? "已达到 P0 数据门槛" : "真人样本尚未达标"}</span>
    </div>
    <div class="review-metrics">
      <span>首夜完成率<b>${pct(review.metrics.nightCompletionRate)}</b></span>
      <span>问卷覆盖<b>${pct(review.metrics.surveyCoverageRate)}</b></span>
      <span>能说依据<b>${pct(review.metrics.understoodRate)}</b></span>
      <span>愿意继续<b>${pct(review.metrics.continueRate)}</b></span>
      <span>诊断正确率<b>${review.metrics.diagnosticAnswers ? pct(review.metrics.diagnosticAccuracy) : "暂无"}</b></span>
      <span>主动查簿<b>${pct(review.metrics.registryOpenRate)}</b></span>
    </div>
    ${
      review.issues.length
        ? `<div class="review-issues">
            ${review.issues.map((issue) => `<p>${escapeHtml(issue)}</p>`).join("")}
          </div>`
        : `<p class="review-ok">20 人样本的完成率、问卷覆盖和规则理解均达到门槛。</p>`
    }
    ${
      review.categoryStats.length
        ? `<div class="review-categories">
            <span>DIAGNOSTIC / 薄弱线索</span>
            ${review.categoryStats
              .map(
                (item) => `<div><b>${escapeHtml(item.label)}</b><em>${item.correct} / ${item.total} · ${pct(item.rate)}</em></div>`,
              )
              .join("")}
          </div>`
        : ""
    }
    ${
      review.mistakeStats?.length
        ? `<div class="review-categories">
            <span>MISTAKES / 高频接错</span>
            ${review.mistakeStats
              .slice(0, 5)
              .map(
                (item) =>
                  `<div><b>${escapeHtml(item.label)}</b><em>${item.count} 次</em></div>`,
              )
              .join("")}
          </div>`
        : ""
    }
    <div class="review-participants">
      <span>RECORDS / 已收记录</span>
      ${review.participants
        .map(
          (item) => `<div>
            <b>${escapeHtml(item.installId.slice(-10))}</b>
            <span>${item.firstNightCompleted ? "首夜完成" : "未完成首夜"} · ${item.understood === null ? "未交问卷" : item.understood ? "说得出依据" : "还说不清"} · 诊断 ${item.diagnosticAnswers} 通</span>
          </div>`,
        )
        .join("")}
    </div>
    <div class="modal-actions">
      <label class="file-button compact">追加 JSON
        <input type="file" data-playtest-files aria-label="追加试玩 JSON" accept="application/json,.json" multiple />
      </label>
      <button type="button" class="secondary-button" data-action="export-review">导出汇总</button>
      <button type="button" class="secondary-button" data-action="reset-review">清空回收台</button>
      <button type="button" class="primary-button" data-action="close-modal"><span>关闭</span></button>
    </div>
  `);
}

function confirmClearModal() {
  return openModal(`
    <h2>删除全部本地数据？</h2>
    <p class="modal-sub">会删除已解锁夜班、最佳评分、徽章、结局、设置、匿名玩法记录、未完成的班次和隐私同意状态。此操作无法撤销。</p>
    <div class="modal-actions">
      <button type="button" class="secondary-button" data-action="open-settings">保留数据</button>
      <button type="button" class="primary-button" data-action="confirm-reset"><span>确认删除</span></button>
    </div>
  `);
}

function pauseModal() {
  return openModal(`
    <h2>线路保持</h2>
    <p class="modal-sub">电话没有倒计时。想清楚，再把插头接上去。</p>
    <div class="modal-actions">
      <button type="button" class="primary-button" data-action="close-modal"><span>继续接线</span></button>
      <button type="button" class="secondary-button" data-action="open-rules">再看守则</button>
      <button type="button" class="secondary-button" data-action="open-registry">翻登记簿</button>
      <button type="button" class="secondary-button" data-action="restart-night">重守本夜</button>
      <button type="button" class="secondary-button" data-action="quit">回到标题</button>
    </div>
  `);
}

function introModal() {
  game.profile.introSeen = true;
  persist();
  return openModal(`
    <h2>总机室没有窗</h2>
    <p class="modal-sub">槐安饭店 · 1998 年冬 · 前任接线员留下的纸条</p>
    <div class="ending-letter" style="margin:0">
      <b>NOTE / 给下一班</b>
      零点以后，电话会比住客多。不要凭声音认人，先看登记簿。<br /><br />
      空房不会有人打来。维修和送物，都走保安。<br />
      过了零点四十，别把外线接进客房。<br /><br />
      还有，十三号插孔是空的。<br />
      如果它亮了，不要接。
    </div>
    <div class="modal-actions">
      <button type="button" class="primary-button" data-action="close-modal"><span>把纸条压在总机下面</span></button>
    </div>
  `);
}

function startStory(night) {
  closeModal();
  audio.init();
  audio.startAmbience();
  audio.ring();
  game.startNight(night);
  track("night_start", {
    night: Number(night),
    tutorial: !game.profile.tutorialDone,
  });
  if (game.phase === "tutorial_intro") {
    track("tutorial_start", { night: 1 });
    tutorialStartedAt = Date.now();
  }
  persist();
  render();
}

function startEndless() {
  if (!game.profile.completedNights.includes(3)) {
    showToast("先把三夜守完，才能开加班线路。", true);
    return;
  }
  closeModal();
  audio.init();
  audio.startAmbience();
  audio.ring();
  game.startEndless(Date.now());
  track("endless_start", { seed: game.lastSeed });
  persist();
  render();
}

function startDaily() {
  closeModal();
  audio.init();
  audio.startAmbience();
  audio.ring();
  game.startDaily(localDateKey());
  track("daily_start", { daily_key: game.dailyKey });
  persist();
  render();
}

function startDiagnostic() {
  closeModal();
  audio.init();
  audio.startAmbience();
  audio.ring();
  game.startDiagnostic();
  track("diagnostic_start", { diagnostics: game.queue.length });
  persist();
  render();
}

function resumeSession() {
  const session = game.profile.session;
  if (!game.resumeSession(session)) {
    showToast("这段班次已经失效，请重新开始。", true);
    game.profile.session = null;
    persist();
    render();
    return;
  }
  closeModal();
  audio.init();
  audio.startAmbience();
  if (game.phase === "shift") audio.ring();
  if (game.phase.startsWith("tutorial_")) tutorialStartedAt = Date.now();
  track("resume", {
    mode: game.mode,
    night: game.night,
    idx: game.idx,
  });
  persist();
  render();
  showToast("已回到未下班的线路。");
}

function toggleSound() {
  game.profile.sound = !game.profile.sound;
  if (game.profile.sound) {
    audio.init();
    audio.startAmbience();
  }
  audio.setEnabled(game.profile.sound);
  persist();
  render();
}

function answerCall(action) {
  const result = game.answer(action);
  if (!result) return;
  if (result.ok) {
    audio.connect();
    haptic(8);
  } else {
    audio.fail();
    haptic([24, 36, 24]);
  }
  track("answer", {
    call_id: game.current?.id || "",
    category: game.mode === "diagnostic" ? game.current?.diagnostic || "" : "",
    choice: action,
    correct: result.ok,
    rule: result.ruleId,
    call_index: game.idx,
    composure: game.composure,
    time_on_call_ms: Math.max(0, Date.now() - callShownAt),
  });
  persist();
  render();
}

function tutorialNextStep() {
  const result = game.tutorialNext();
  if (!result) return;
  track("tutorial_lock", { step: result.step, phase: result.phase });
  audio.click();
  persist();
  render();
}

function tutorialOpenRegistry() {
  if (!game.tutorialMarkRegistry()) return;
  track("tutorial_lookup", { room: "402", opened: true });
  audio.click();
  persist();
  render();
}

function tutorialAnswerCall(action) {
  const result = game.tutorialAnswer(action);
  if (!result) return;
  if (result.ok) {
    track("tutorial_complete", {
      mistakes: result.mistakes || 0,
      choice: action,
      duration_ms: tutorialStartedAt
        ? Math.max(0, Date.now() - tutorialStartedAt)
        : 0,
      next_call_index: result.nextIndex,
    });
    audio.connect();
    haptic(8);
    showToast("第一通已计入本夜。读完守则，从第二通开始。");
  } else {
    track("tutorial_miss", {
      choice: action,
      correct: result.correctAction,
    });
    audio.fail();
    haptic(18);
    showToast("引导不扣灯。再看一眼房号。", true);
  }
  persist();
  render();
}

async function shareResult() {
  const summary = game.getSummary();
  const label =
    game.mode === "endless"
      ? "加班线路"
      : game.mode === "daily"
        ? `每日挑战 ${summary.dailyKey || localDateKey()}`
        : game.mode === "diagnostic"
          ? "试玩诊断"
        : `第 ${game.night} 夜`;
  const text = `我在《零点总机：十三号插孔》守完了${label}：正确 ${summary.correct} 通，评分 ${summary.score}。凌晨两点以后，所有电话都转经理室。`;
  const payload = {
    title: "零点总机 · 十三号插孔",
    text,
    url: window.location.href,
  };
  try {
    if (navigator.share) {
      await navigator.share(payload);
      return;
    }
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(`${text} ${window.location.href}`);
      showToast("值班记录已复制。");
      return;
    }
    showToast("当前浏览器不支持分享，直接截图这张小票。");
  } catch (error) {
    if (error?.name !== "AbortError") {
      showToast("分享没有完成，直接截图吧。", true);
    }
  }
}

function saveReceiptImage() {
  const summary = game.getSummary();
  const canvas = document.createElement("canvas");
  canvas.width = 720;
  canvas.height = 1080;
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    showToast("当前浏览器无法生成图片，请直接截图。", true);
    return;
  }
  const title =
    game.mode === "endless"
      ? "加班线路"
      : game.mode === "daily"
        ? "每日挑战"
        : game.mode === "diagnostic"
          ? "试玩诊断"
        : `第 ${game.night} 夜`;
  ctx.fillStyle = "#07130c";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.strokeStyle = "#b58a52";
  ctx.lineWidth = 3;
  ctx.strokeRect(28, 28, canvas.width - 56, canvas.height - 56);
  ctx.fillStyle = "#efe2c5";
  ctx.font = "600 42px serif";
  ctx.fillText("零点总机", 68, 110);
  ctx.fillStyle = "#a9c6b0";
  ctx.font = "22px monospace";
  ctx.fillText("HUA IAN HOTEL · NIGHT SHIFT RECEIPT", 68, 148);
  ctx.fillStyle = "#d9c49d";
  ctx.font = "600 30px serif";
  ctx.fillText(title, 68, 220);
  const rows = [
    ["接听来电", `${summary.calls} 通`],
    ["接线正确", `${summary.correct} 通`],
    ["接错线路", `${summary.mistakes} 次`],
    ["剩余信号灯", `${summary.composure} / 3`],
    ["夜班评分", `${summary.score} 分`],
  ];
  ctx.font = "24px sans-serif";
  rows.forEach(([label, value], index) => {
    const y = 290 + index * 68;
    ctx.fillStyle = "#9eb4a4";
    ctx.fillText(label, 68, y);
    ctx.fillStyle = "#efe2c5";
    ctx.textAlign = "right";
    ctx.fillText(value, 652, y);
    ctx.textAlign = "left";
    ctx.strokeStyle = "rgba(158,180,164,.18)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(68, y + 21);
    ctx.lineTo(652, y + 21);
    ctx.stroke();
  });
  ctx.fillStyle = "#d8a653";
  ctx.font = "600 26px serif";
  ctx.fillText("五类线索：房号、时间、声音、身份、插孔。", 68, 720);
  ctx.fillStyle = "#8ba393";
  ctx.font = "20px sans-serif";
  ctx.fillText("推荐戴耳机 · 竖屏 · 本地存档", 68, 770);
  ctx.fillStyle = "#efe2c5";
  ctx.font = "24px serif";
  ctx.fillText("“先看房号，再看守则。”", 68, 880);
  ctx.fillStyle = "#778d7f";
  ctx.font = "18px monospace";
  ctx.fillText("ZERO SWITCHBOARD · V" + APP_VERSION, 68, 1010);
  try {
    const link = document.createElement("a");
    link.download = `zero-switchboard-receipt_${game.mode}_${Date.now()}.png`;
    link.href = canvas.toDataURL("image/png");
    link.click();
    showToast("值班小票图片已生成。");
  } catch {
    showToast("图片生成失败，请直接截图。", true);
  }
}

function saveSummaryText(summary = {}) {
  const completed = Array.isArray(summary.completedNights)
    ? summary.completedNights.length
    : 0;
  return `已完成 ${completed} / ${STORY_NIGHTS} 夜 · 接线 ${Number(summary.calls) || 0} 通 · 徽章 ${Array.isArray(summary.achievements) ? summary.achievements.length : 0} 枚`;
}

function exportSaveBackup() {
  track("save_export", {
    calls: game.profile.stats.calls,
    tutorial_done: game.profile.tutorialDone,
  });
  persist();
  const payload = buildSaveBackup(game.profile);
  const text = JSON.stringify(payload, null, 2);
  const stamp = new Date()
    .toISOString()
    .slice(0, 19)
    .replaceAll(":", "-")
    .replace("T", "_");
  try {
    const blob = new Blob([text], { type: "application/json;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `zero-switchboard-save_${stamp}.json`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1500);
    showToast("存档备份已导出。");
  } catch {
    showToast("备份导出失败，请允许浏览器下载。", true);
  }
}

function downloadJsonFile(payload, filename) {
  const blob = new Blob([JSON.stringify(payload, null, 2)], {
    type: "application/json;charset=utf-8",
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1500);
}

function exportRecoveryBackup() {
  const raw = readRecoveryText(localStorage);
  const payload = buildRecoveryPackage(raw, APP_VERSION);
  if (!payload) {
    showToast("没有可导出的损坏存档副本。", true);
    return;
  }
  try {
    downloadJsonFile(
      payload,
      `zero-switchboard-recovery_${Date.now()}.json`,
    );
    showToast("存档修复包已导出，不含姓名或联系方式。");
  } catch {
    showToast("修复包导出失败，请允许浏览器下载。", true);
  }
}

function exportDiagnosticReport() {
  try {
    downloadJsonFile(
      buildDiagnosticReport({
        appVersion: APP_VERSION,
        errors: runtimeErrors,
        context: {
          displayMode: isStandalone() ? "standalone" : "browser",
          online: navigator.onLine !== false,
          storageFailed: saveFailed,
          night: game.night,
          phase: game.phase,
          nights: STORY_NIGHTS,
          calls: CALLS.length,
        },
      }),
      `zero-switchboard-diagnostic_${Date.now()}.json`,
    );
    showToast("诊断摘要已导出，不含姓名或联系方式。");
  } catch {
    showToast("诊断摘要导出失败，请允许浏览器下载。", true);
  }
}

function restoreSaveModal(result, filename) {
  pendingSaveRestore = result;
  return openModal(`
    <h2>恢复这份存档？</h2>
    <p class="modal-sub">${escapeHtml(filename)} · 来源版本 ${escapeHtml(result.sourceVersion)}</p>
    <div class="consent-summary">
      <p><b>备份内容：</b>${escapeHtml(saveSummaryText(result.summary))}</p>
      <p><b>将被替换：</b>${escapeHtml(saveSummaryText({
        completedNights: game.profile.completedNights,
        calls: game.profile.stats.calls,
        achievements: game.profile.achievements,
      }))}</p>
      <p><b>注意：</b>恢复后页面会重新载入；当前未导出的进度会被备份内容覆盖。</p>
    </div>
    <div class="consent-actions">
      <button type="button" class="primary-button" data-action="confirm-restore-save"><span>确认恢复</span></button>
      <button type="button" class="secondary-button" data-action="cancel-restore-save">取消</button>
    </div>
  `);
}

async function importSaveFile(file) {
  if (!file) return;
  if (file.size > 2_000_000) {
    showToast("存档文件超过 2 MB，已拒绝读取。", true);
    return;
  }
  try {
    const result = parseSaveBackup(await file.text());
    if (!result.ok) {
      showToast(result.message || "存档文件无效。", true);
      return;
    }
    restoreSaveModal(result, file.name);
  } catch {
    showToast("无法读取存档文件。", true);
  }
}

function applyPendingSaveRestore() {
  if (!pendingSaveRestore) return;
  appendPlaytestEvent(pendingSaveRestore.profile.playtest, "save_restore", {
    calls: pendingSaveRestore.profile.stats.calls,
  });
  suppressPersist = true;
  try {
    localStorage.setItem(
      SAVE_KEY,
      JSON.stringify(pendingSaveRestore.profile),
    );
  } catch {
    suppressPersist = false;
    showToast("恢复失败：浏览器不允许写入本地存档。", true);
    return;
  }
  window.location.reload();
}

function exportPlaytestRecord() {
  track("export", {
    events: game.profile.playtest?.events?.length || 0,
    tutorial_done: game.profile.tutorialDone,
  });
  persist();
  const payload = buildPlaytestExport(game.profile);
  const text = JSON.stringify(payload, null, 2);
  const stamp = new Date()
    .toISOString()
    .slice(0, 19)
    .replaceAll(":", "-")
    .replace("T", "_");
  try {
    const blob = new Blob([text], { type: "application/json;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `zero-switchboard-playtest_${stamp}.json`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1500);
    showToast("匿名试玩记录已导出。");
  } catch {
    showToast("导出失败，请在浏览器设置中允许下载。", true);
  }
}

async function importPlaytestFiles(fileList) {
  const files = Array.from(fileList || []).slice(0, 200);
  if (!files.length) return;
  const rawRecords = [];
  let unreadable = 0;
  for (const file of files) {
    if (file.size > 2_000_000) {
      unreadable += 1;
      continue;
    }
    try {
      rawRecords.push(JSON.parse(await file.text()));
    } catch {
      unreadable += 1;
    }
  }
  reviewRawRecords = [...reviewRawRecords, ...rawRecords].slice(-500);
  reviewUnreadableFiles += unreadable;
  lastAggregateReview = aggregatePlaytestRecords(reviewRawRecords);
  lastAggregateReview.unreadableFiles = reviewUnreadableFiles;
  reviewModal();
  if (unreadable) {
    showToast(`${unreadable} 个文件无法读取或超过 2 MB，已跳过。`, true);
  }
}

function exportAggregateReview() {
  if (!lastAggregateReview) {
    showToast("还没有可导出的汇总。", true);
    return;
  }
  const stamp = new Date()
    .toISOString()
    .slice(0, 19)
    .replaceAll(":", "-")
    .replace("T", "_");
  try {
    const blob = new Blob(
      [JSON.stringify(lastAggregateReview, null, 2)],
      { type: "application/json;charset=utf-8" },
    );
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `zero-switchboard-review_${stamp}.json`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1500);
    showToast("回收汇总已导出。");
  } catch {
    showToast("汇总导出失败，请允许浏览器下载。", true);
  }
}

async function revealHint() {
  if (game.hint) return null;
  let free = false;
  if (rewardedAds.available && !adUnavailableForSession) {
    const outcome = await rewardedAds.show();
    if (outcome.status === "cancelled") {
      showToast("需要完整观看视频，才能获得本次免费提示。", true);
      return null;
    }
    if (outcome.status !== "rewarded") {
      adUnavailableForSession = true;
      render();
      showToast("广告暂时不可用，再次点击提示将按普通规则扣 20 分。", true);
      return null;
    }
    free = true;
    track("ad_reward", { placement: "hint" });
  }
  const hint = game.requestHint({ free });
  if (!hint) return null;
  track("hint", {
    call_id: game.current?.id || "",
    rule: hint.ruleId,
    penalty: hint.cost,
    ad_rewarded: free,
  });
  haptic(10);
  persist();
  render();
  showToast(free ? "广告观看完成，本通提示免扣分。" : "已查看提示，本通扣 20 分。");
  return hint;
}

document.addEventListener("click", async (event) => {
  if (
    event.target.classList?.contains("modal-backdrop") &&
    modalRoot.contains(event.target)
  ) {
    if (modalRoot.querySelector('[data-consent-gate="required"]')) return;
    closeModal();
    return;
  }
  const target = event.target.closest("[data-action]");
  if (!target) return;
  const action = target.dataset.action;
  if (!action) return;

  switch (action) {
    case "select-night":
      selectedNight = Number(target.dataset.night);
      render();
      break;
    case "start-story":
      startStory(selectedNight);
      break;
    case "start-daily":
      startDaily();
      break;
    case "start-diagnostic":
      startDiagnostic();
      break;
    case "start-endless":
      startEndless();
      break;
    case "resume-session":
      resumeSession();
      break;
    case "tutorial-next":
      tutorialNextStep();
      break;
    case "tutorial-open-registry":
      tutorialOpenRegistry();
      break;
    case "tutorial-answer":
      tutorialAnswerCall(target.dataset.answer);
      break;
    case "begin-shift":
      closeModal();
      if (game.beginShift()) {
        audio.connect();
        audio.ring();
        track("shift_begin", {
          mode: game.mode,
          night: game.night,
          calls: game.queue.length,
          tutorial_done: game.profile.tutorialDone,
        });
        persist();
        render();
      }
      break;
    case "answer":
      answerCall(target.dataset.answer);
      break;
    case "request-hint": {
      await revealHint();
      break;
    }
    case "next": {
      const result = game.next();
      if (result?.phase === "failed") audio.fail();
      else if (game.phase === "shift") audio.ring();
      if (game.phase === "shift") {
        track("next_call", {
          call_id: game.current?.id || "",
          call_index: game.idx,
        });
      } else if (game.phase === "nightEnd") {
        track("night_end", {
          night: game.night,
          correct: game.correct,
          mistakes: game.mistakes,
          score: game.getScore(),
        });
      } else if (game.phase === "dailyEnd") {
        track("daily_end", {
          daily_key: game.dailyKey,
          correct: game.correct,
          mistakes: game.mistakes,
          score: game.getScore(),
        });
      } else if (game.phase === "endlessEnd") {
        track("endless_end", {
          correct: game.correct,
          mistakes: game.mistakes,
          score: game.getScore(),
        });
      } else if (game.phase === "diagnosticEnd") {
        track("diagnostic_end", {
          correct: game.correct,
          mistakes: game.mistakes,
          score: game.getScore(),
          diagnostics: game.diagnosticResults.length,
        });
      }
      persist();
      render();
      break;
    }
    case "advance-story":
      if (game.night === 1 && !game.profile.surveyDone) {
        showToast("先提交或跳过第一夜反馈，再进入下一夜。");
        document.querySelector(".survey-card")?.scrollIntoView({
          behavior: "smooth",
          block: "center",
        });
        break;
      }
      game.advanceStory();
      track(game.phase === "ending" ? "ending" : "advance_story", {
        night: game.night,
        phase: game.phase,
      });
      persist();
      render();
      break;
    case "submit-survey": {
      const difficulty = document.querySelector(
        'input[name="survey-difficulty"]:checked',
      )?.value;
      const understoodValue = document.querySelector(
        'input[name="survey-understood"]:checked',
      )?.value;
      const next = document.querySelector(
        'input[name="survey-next"]:checked',
      )?.value;
      const hardestRule =
        document.querySelector('select[name="survey-hardest"]')?.value ||
        "unsure";
      const comment =
        document.querySelector('textarea[name="survey-comment"]')?.value || "";
      const result = game.submitSurvey({
        difficulty,
        understood: understoodValue === "yes",
        next,
        hardestRule,
        comment,
      });
      if (!result.ok) {
        showToast(result.message || "请先回答全部三个问题。", true);
        break;
      }
      track("survey_submit", {
        difficulty: result.answers.difficulty,
        understood: result.answers.understood,
        next: result.answers.next,
        hardest_rule: result.answers.hardestRule,
        has_comment: Boolean(result.answers.comment),
      });
      persist();
      render();
      showToast("反馈已保存，可随匿名记录一起导出。");
      break;
    }
    case "skip-survey":
      if (game.skipSurvey()) {
        track("survey_skip", { night: 1 });
        persist();
        render();
        showToast("已跳过第一夜反馈。");
      }
      break;
    case "retry":
    case "restart-night":
      closeModal();
      game.retry();
      track("retry", { mode: game.mode, night: game.night });
      persist();
      render();
      break;
    case "quit":
    case "title":
      closeModal();
      game.quitToTitle();
      track("quit", { mode: game.mode, night: game.night });
      persist();
      render();
      break;
    case "open-rules":
      track("rules_open", { mode: game.mode, night: game.night });
      persist();
      rulesModal();
      break;
    case "open-rulebook":
      track("rulebook_open", { mode: game.mode, night: game.night });
      persist();
      rulebookModal();
      break;
    case "open-help":
      helpModal();
      break;
    case "open-registry":
      track("registry_open", {
        mode: game.mode,
        night: game.night,
        call_id: game.current?.id || "",
      });
      persist();
      registryModal();
      break;
    case "open-pause":
      track("pause_open", { call_id: game.current?.id || "" });
      persist();
      pauseModal();
      break;
    case "open-notes":
      notesModal();
      break;
    case "open-archive":
      track("archive_open", {
        calls: game.profile.archiveCalls?.length || 0,
      });
      persist();
      archiveModal();
      break;
    case "open-endings":
      endingsModal();
      break;
    case "open-achievements":
      achievementsModal();
      break;
    case "open-stats":
      statsModal();
      break;
    case "open-settings":
      track("settings_open", {});
      persist();
      settingsModal();
      break;
    case "open-consent":
      closeModal();
      consentModal(hasReleaseConsent());
      break;
    case "install-app":
      await requestInstall();
      break;
    case "agree-consent":
      if (hasReleaseConsent()) {
        closeModal();
        render();
      } else {
        grantConsent();
      }
      break;
    case "decline-consent":
      declineConsent();
      break;
    case "revoke-consent":
      game.profile.consentVersion = 0;
      game.profile.consentAt = null;
      persist();
      consentModal(false);
      showToast("已撤回同意，游戏将暂停启动。");
      break;
    case "export-playtest":
      exportPlaytestRecord();
      break;
    case "export-save":
      exportSaveBackup();
      break;
    case "export-diagnostics":
      exportDiagnosticReport();
      break;
    case "export-recovery":
      exportRecoveryBackup();
      break;
    case "confirm-restore-save":
      applyPendingSaveRestore();
      break;
    case "cancel-restore-save":
      pendingSaveRestore = null;
      closeModal();
      settingsModal();
      break;
    case "retry-save":
      persist();
      showToast(
        saveFailed ? "仍然无法保存，请检查浏览器存储空间。" : "本地存档已恢复写入。",
        saveFailed,
      );
      break;
    case "reload-update":
      track("update_reload", { app_version: APP_VERSION });
      persist();
      window.location.reload();
      break;
    case "open-review":
      reviewModal();
      break;
    case "export-review":
      exportAggregateReview();
      break;
    case "reset-review":
      reviewRawRecords = [];
      reviewUnreadableFiles = 0;
      lastAggregateReview = null;
      closeModal();
      settingsModal();
      showToast("回收台已清空，玩家存档不受影响。");
      break;
    case "toggle-setting-sound":
      game.profile.sound = !game.profile.sound;
      if (game.profile.sound) audio.init();
      audio.setEnabled(game.profile.sound);
      persist();
      settingsModal();
      break;
    case "audition-sound":
      audio.init();
      audio.startAmbience();
      audio.ring();
      showToast("正在试听铃音与线路底噪。");
      break;
    case "toggle-text-scale":
      game.profile.textScale =
        game.profile.textScale === "large" ? "normal" : "large";
      applyPreferences();
      persist();
      render();
      settingsModal();
      break;
    case "toggle-haptics":
      game.profile.haptics = !game.profile.haptics;
      if (game.profile.haptics) haptic(12);
      persist();
      settingsModal();
      break;
    case "toggle-reduced-motion":
      game.profile.reducedMotion = !game.profile.reducedMotion;
      applyPreferences();
      persist();
      settingsModal();
      break;
    case "confirm-clear-save":
      confirmClearModal();
      break;
    case "confirm-reset":
      suppressPersist = true;
      try {
        clearLocalGameData();
      } catch {
        // 存储不可用时直接重载，不保留内存进度。
      }
      window.location.reload();
      break;
    case "open-intro":
      introModal();
      break;
    case "close-modal":
      closeModal();
      break;
    case "toggle-sound":
      toggleSound();
      break;
    case "share":
      track("share", { mode: game.mode, night: game.night });
      persist();
      await shareResult();
      break;
    case "share-image":
      track("share_image", { mode: game.mode, night: game.night });
      persist();
      saveReceiptImage();
      break;
    default:
      break;
  }
});

document.addEventListener("input", (event) => {
  if (!event.target.matches?.("[data-setting-volume]")) return;
  const volume = Math.min(1, Math.max(0, Number(event.target.value) / 100));
  game.profile.volume = volume;
  audio.setVolume(volume);
  persist();
});

document.addEventListener("change", async (event) => {
  if (event.target.matches?.("[data-setting-volume]")) {
    audio.init();
    audio.ring();
    return;
  }
  if (event.target.matches?.("[data-save-file]")) {
    await importSaveFile(event.target.files?.[0]);
    event.target.value = "";
    return;
  }
  if (!event.target.matches?.("[data-playtest-files]")) return;
  await importPlaytestFiles(event.target.files);
  event.target.value = "";
});

document.addEventListener("keydown", (event) => {
  if (event.key === "Escape") {
    if (modalOpen) {
      if (modalRoot.querySelector('[data-consent-gate="required"]')) return;
      closeModal();
      return;
    }
    if (game.phase === "shift") pauseModal();
    return;
  }
  if (modalOpen) {
    if (event.key !== "Tab") return;
    const focusable = [
      ...modalRoot.querySelectorAll(
        'button:not([disabled]), a[href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])',
      ),
    ].filter((element) => element.getClientRects().length > 0);
    if (!focusable.length) return;
    const first = focusable[0];
    const last = focusable.at(-1);
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
    return;
  }

  if (
    event.target instanceof HTMLElement &&
    event.target.closest("input, textarea, select, [contenteditable=true]")
  ) {
    return;
  }

  if (game.phase === "tutorial_route" && /^[1-4]$/.test(event.key)) {
    tutorialAnswerCall(ACTION_ORDER[Number(event.key) - 1]);
    return;
  }
  if (game.phase === "shift") {
    if (/^[1-4]$/.test(event.key)) {
      answerCall(ACTION_ORDER[Number(event.key) - 1]);
      return;
    }
    if (event.key.toLowerCase() === "r") {
      rulesModal();
      return;
    }
    if (event.key.toLowerCase() === "b") {
      registryModal();
      return;
    }
    if (event.key.toLowerCase() === "h") {
      void revealHint();
      return;
    }
  }
  if (event.key.toLowerCase() === "m") {
    toggleSound();
    return;
  }
  if (game.phase === "feedback" && event.key === "Enter") {
    event.preventDefault();
    const result = game.next();
    if (result?.phase === "failed") audio.fail();
    else if (game.phase === "shift") audio.ring();
    persist();
    render();
  }
});

window.addEventListener("pagehide", persist);
document.addEventListener("visibilitychange", () => {
  if (document.visibilityState === "hidden") {
    persist();
    audio.suspend();
  } else if (
    !modalOpen &&
    ["shift", "tutorial_shift", "tutorial_route"].includes(game.phase)
  ) {
    audio.resume();
  }
});

window.addEventListener("error", (event) => {
  recordRuntimeError("error", event.error || event.message);
});
window.addEventListener("unhandledrejection", (event) => {
  recordRuntimeError("unhandledrejection", event.reason);
});

applyPreferences();
render();
void refreshNetworkStatus();
updateStorageStatus();
if (hasReleaseConsent()) {
  startSessionTracking();
  consumeLaunchIntent();
} else {
  consentModal(false);
}

if ("serviceWorker" in navigator && location.protocol !== "file:") {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("./sw.js")
      .then(() => navigator.serviceWorker.ready)
      .then(() => {
        offlineReady = true;
      })
      .catch(() => {
        // 离线缓存不可用时，线上游戏仍可正常加载。
      });
  });
  navigator.serviceWorker.addEventListener("controllerchange", () => {
    if (!hadServiceWorkerController) {
      hadServiceWorkerController = true;
      return;
    }
    showUpdateAvailable();
  });
}

window.addEventListener("online", () => refreshNetworkStatus());
window.addEventListener("offline", () => updateNetworkStatus(true));
window.addEventListener("beforeinstallprompt", (event) => {
  event.preventDefault();
  installPromptEvent = event;
});
window.addEventListener("appinstalled", () => {
  installPromptEvent = null;
  showToast("零点总机已安装到桌面。");
});
