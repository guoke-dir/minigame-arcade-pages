import {
  BEACON_LIMIT,
  COSTS,
  SUPPORT_KINDS,
  TURRET_LIMIT,
  beaconReason,
  createGame,
  drainEvents,
  fogCostAvailable,
  orderForeman,
  placeBeacon,
  placeSupport,
  placeTurret,
  resourceCap,
  setCombatFocus,
  setHarvestFocus,
  startProbe,
  supportReason,
  tick,
  turretReason,
} from "./engine.js?v=22";
import { CONTRACTS, LANDMARKS, UNLOCKS, WEATHERS, WORLD_EVENTS } from "./content.js?v=22";
import {
  META_KEY,
  contractProgress,
  contractValue,
  dailyChallenge,
  normalizeMeta,
  settleMeta,
  startRun,
  unlockedIds,
} from "./meta.js?v=22";
import { clearSave, getStorage, loadGameDetails, saveGame } from "./storage.js?v=22";
import { Renderer } from "./render.js?v=22";
import { Sound } from "./audio.js?v=22";
import { AdaptiveQuality, detectDeviceProfile } from "./device.js?v=22";

const canvas = document.querySelector("#board");
const toolButtons = [...document.querySelectorAll(".tool[data-tool]")];
const buildToggle = document.querySelector("#build-toggle");
const buildDrawer = document.querySelector("#build-drawer");
const buildClose = document.querySelector("#build-close");
const buildButtons = [...document.querySelectorAll(".build-card[data-support]")];
const soundButton = document.querySelector("#sound");
const pauseButton = document.querySelector("#pause");
const pauseScreen = document.querySelector("#pause-screen");
const resetScreen = document.querySelector("#reset-screen");
const outcomeScreen = document.querySelector("#outcome-screen");
const resumeButton = document.querySelector("#resume");
const pauseSoundButton = document.querySelector("#pause-sound");
const restartButton = document.querySelector("#restart");
const confirmResetButton = document.querySelector("#confirm-reset");
const cancelResetButton = document.querySelector("#cancel-reset");
const outcomeContinueButton = document.querySelector("#outcome-continue");
const outcomeRestartButton = document.querySelector("#outcome-restart");
const zoomInButton = document.querySelector("#zoom-in");
const zoomOutButton = document.querySelector("#zoom-out");
const toast = document.querySelector("#toast");
const worldStatus = document.querySelector("#world-status");
const weatherIcon = document.querySelector("#weather-icon");
const worldEvent = document.querySelector("#world-event");
const worldEventIcon = document.querySelector("#world-event-icon");
const contractScreen = document.querySelector("#contract-screen");
const contractButtons = [...document.querySelectorAll(".contract-card[data-contract]")];
const contractTotal = document.querySelector("#contract-total");
const contractHud = document.querySelector("#contract-hud");
const contractIcon = document.querySelector("#contract-icon");
const contractScore = document.querySelector("#contract-score");
const dailyRunButton = document.querySelector("#daily-run");
const dailyContractIcon = document.querySelector("#daily-contract-icon");
const unlockElements = [...document.querySelectorAll(".unlock-strip [data-unlock]")];
const toolGuide = document.querySelector("#tool-guide");
const live = document.querySelector("#live");
const resourceElements = new Map(
  [...document.querySelectorAll(".resource[data-resource]")].map((element) => [element.dataset.resource, element]),
);

const storage = getStorage();
function loadMeta() {
  try {
    return normalizeMeta(JSON.parse(storage.getItem(META_KEY) || "null"));
  } catch {
    return normalizeMeta(null);
  }
}

function saveMeta() {
  try {
    storage.setItem(META_KEY, JSON.stringify(meta));
  } catch {
    // The run remains playable even when local progression storage is unavailable.
  }
}

let meta = loadMeta();
const saveLoad = loadGameDetails(storage);
const savedGame = saveLoad.game;
let game = savedGame || createGame();
let choosingContract = !savedGame;
if (savedGame && !savedGame.contract) {
  savedGame.contract = meta.selectedContract;
  savedGame.runMode = "standard";
}
const deviceProfile = detectDeviceProfile(window.navigator, window.matchMedia?.bind(window));
const renderer = new Renderer(canvas, {
  quality: deviceProfile.quality,
  dprCap: deviceProfile.dprCap,
  reducedMotion: deviceProfile.reducedMotion,
});
const sound = new Sound(game.muted);
const adaptiveQuality = new AdaptiveQuality({ quality: deviceProfile.quality });
document.body.dataset.quality = deviceProfile.quality;

let selectedTool = "beacon";
let selectedSupport = null;
let foremanSelected = false;
let buildOpen = false;
let hovered = null;
let paused = false;
let resetPending = false;
let lastFrame = performance.now();
let lastSave = performance.now();
let toastTimer = 0;
let worldEventTimer = 0;
let pulseTimer = 0;
let tutorialAlerted = game.tutorial;
let guideTimer = 0;
let fogWasReady = fogCostAvailable(game);
let guidePinned = game.tutorial === "placeBeacon";
let activePointers = new Map();
let gesture = null;
let frameHandle = 0;
let hudSignature = "";
let qualityNoticeShown = false;

function saveNow() {
  if (choosingContract) {
    saveMeta();
    return;
  }
  saveGame(game, storage);
  saveMeta();
  lastSave = performance.now();
}

function updateHud() {
  const cap = resourceCap(game);
  const supportSignature = ["repair", "decoy", "converter", "storage", "pylon", "wasp"]
    .map((kind) => `${kind}${game.support.filter((structure) => structure.kind === kind).length}`)
    .join(",");
  const signature = [
    game.resources.bolt,
    game.resources.fiber,
    game.resources.cell,
    cap,
    game.beacons.length,
    game.units.length,
    game.turrets.length,
    game.wasps.length,
    game.wasps.map((wasp) => `${wasp.state}${wasp.charge}`).join("."),
    game.harvestFocus?.key || "-",
    game.combatFocus ? `${game.combatFocus.type}${game.combatFocus.id}${Math.ceil(game.combatFocus.remaining)}` : "-",
    game.enemies.length,
    game.enemyNests.length,
    game.enemyNests.map((nest) => `${nest.variant}${nest.phase || 1}${nest.hp}`).join("."),
    game.coreHp,
    game.outcome,
    game.foreman.state,
    game.foreman.hp,
    Math.ceil(game.foreman.respawn),
    foremanSelected,
    supportSignature,
    game.coreLevel,
    game.tutorial,
  ].join("|");
  if (signature === hudSignature) return;
  hudSignature = signature;
  for (const [type, element] of resourceElements) {
    const meter = element.querySelector(".meter");
    while (meter.children.length < cap) meter.appendChild(document.createElement("i"));
    const pips = [...meter.querySelectorAll("i")];
    const count = Math.max(0, Math.floor(game.resources[type] || 0));
    pips.forEach((pip, index) => {
      pip.hidden = index >= cap;
      pip.classList.toggle("on", index < Math.min(pips.length, count));
    });
    element.classList.toggle("full", count >= cap);
    element.setAttribute(
      "aria-label",
      `${type === "bolt" ? "铜栓" : type === "fiber" ? "纤维" : "电芯"} ${count}/${cap}${count >= cap ? "，已满" : ""}`,
    );
  }
  const beaconButton = document.querySelector('.tool[data-tool="beacon"]');
  const fogButton = document.querySelector('.tool[data-tool="fog"]');
  beaconButton.classList.toggle("ready", game.resources.bolt >= COSTS.beacon.bolt && game.beacons.length < BEACON_LIMIT);
  beaconButton.classList.toggle("not-ready", game.resources.bolt < COSTS.beacon.bolt || game.beacons.length >= BEACON_LIMIT);
  beaconButton.classList.toggle("limit", game.beacons.length >= BEACON_LIMIT);
  fogButton.classList.toggle("ready", fogCostAvailable(game));
  fogButton.classList.toggle("not-ready", !fogCostAvailable(game));
  const turretButton = document.querySelector('.tool[data-tool="turret"]');
  const turretReady = game.resources.bolt >= COSTS.turret.bolt && game.resources.fiber >= COSTS.turret.fiber;
  turretButton.classList.toggle("ready", turretReady && game.turrets.length < TURRET_LIMIT);
  turretButton.classList.toggle("not-ready", !turretReady || game.turrets.length >= TURRET_LIMIT);
  turretButton.classList.toggle("limit", game.turrets.length >= TURRET_LIMIT);
  for (const button of toolButtons) {
    const cost = COSTS[button.dataset.tool];
    const seen = {};
    for (const icon of button.querySelectorAll(".tool-cost [data-cost-type]")) {
      const type = icon.dataset.costType;
      const index = seen[type] || 0;
      seen[type] = index + 1;
      icon.classList.toggle("short", (game.resources[type] || 0) <= index);
    }
    const affordable = Object.entries(cost).every(([type, amount]) => (game.resources[type] || 0) >= amount);
    const limited =
      (button.dataset.tool === "beacon" && game.beacons.length >= BEACON_LIMIT) ||
      (button.dataset.tool === "turret" && game.turrets.length >= TURRET_LIMIT);
    button.setAttribute("aria-disabled", String(!affordable || limited));
  }
  let anyBuildReady = false;
  for (const button of buildButtons) {
    const kind = button.dataset.support;
    const cost = COSTS[kind];
    const count = kind === "core"
      ? game.coreLevel
      : game.support.filter((structure) => structure.kind === kind).length;
    const limit = kind === "core" ? 1 : SUPPORT_KINDS[kind].limit;
    const limited = count >= limit;
    const affordable = Object.entries(cost).every(([type, amount]) => (game.resources[type] || 0) >= amount);
    anyBuildReady ||= affordable && !limited;
    button.classList.toggle("ready", affordable && !limited);
    button.classList.toggle("not-ready", !affordable || limited);
    button.classList.toggle("limit", limited);
    button.classList.toggle("active", selectedSupport === kind);
    button.setAttribute("aria-disabled", String(!affordable || limited));
    [...button.querySelectorAll(".build-status i")].forEach((pip, index) => {
      pip.hidden = index >= limit;
      pip.classList.toggle("on", index < count);
    });
    for (const icon of button.querySelectorAll(".build-cost [data-cost-type]")) {
      icon.classList.toggle("short", (game.resources[icon.dataset.costType] || 0) < cost[icon.dataset.costType]);
    }
  }
  buildToggle.classList.toggle("active", buildOpen || Boolean(selectedSupport));
  buildToggle.classList.toggle("ready", anyBuildReady);
  buildToggle.setAttribute("aria-expanded", String(buildOpen));
  buildToggle.setAttribute(
    "aria-label",
    selectedSupport
      ? "工程已选中，点击打开工程抽屉"
      : `打开工程抽屉，${anyBuildReady ? "有可建造项目" : "资源或名额不足"}`,
  );
  const fogReady = fogCostAvailable(game);
  if (fogReady && !fogWasReady && game.tutorial === "revealFog") {
    showGuide("fog", 4800);
  }
  fogWasReady = fogReady;
  document.body.dataset.tutorial = game.tutorial;
  const outcomeText = game.outcome === "victory" ? "锈巢已清除" : game.outcome === "defeat" ? "巢核失守" : "";
  const waspHives = game.support.filter((structure) => structure.kind === "wasp").length;
  const waspCharge = game.wasps.length
    ? game.wasps
      .map((wasp) => `${wasp.charge}/${wasp.maxCharge}${wasp.state === "recharge" ? "充能中" : "随时出击"}`)
      .join("，")
    : "无";
  const foremanState = game.foreman.state === "moving"
    ? "移动中"
    : game.foreman.state === "attacking"
      ? "迎敌中"
      : game.foreman.state === "repairing"
        ? "维修中"
        : game.foreman.state === "down"
          ? `停工，${Math.ceil(game.foreman.respawn)}秒后复工`
          : foremanSelected
            ? "已选中"
            : "待命";
  const harvestFocusText = game.harvestFocus
    ? `采集优先 ${game.harvestFocus.type} 位于 ${game.harvestFocus.q},${game.harvestFocus.r}`
    : "无采集优先";
  const combatFocusText = game.combatFocus
    ? `集火${game.combatFocus.type === "nest" ? "敌巢" : "锈虫"}，剩余 ${Math.ceil(game.combatFocus.remaining)} 秒`
    : "无集火目标";
  const nestPhaseText = game.enemyNests.length
    ? game.enemyNests
      .map((nest) => `${nest.variant === "boss" ? "\u9996\u9886\u5de2" : "\u9508\u5de2"}\u9636\u6bb5 ${nest.phase || 1}/${nest.variant === "boss" ? 3 : 2}`)
      .join("\uff0c")
    : "\u65e0\u654c\u5de2";
  canvas.setAttribute(
    "aria-label",
    `锈原地图。铜栓 ${game.resources.bolt}，纤维 ${game.resources.fiber}，电芯 ${game.resources.cell}。` +
      `信标 ${game.beacons.length}，采集蚁 ${game.units.length}，哨戒针 ${game.turrets.length}。` +
      `蜂哨台 ${waspHives}，巡哨蜂 ${game.wasps.length}，${waspCharge}。` +
      `${harvestFocusText}；${combatFocusText}。` +
      `锈虫 ${game.enemies.length}，未清除敌巢 ${game.enemyNests.length}，${nestPhaseText}。` +
      `工长${foremanState}，耐久 ${game.foreman.hp}/${game.foreman.maxHp}。${outcomeText}`,
  );
}

function updateWorldStatus() {
  if (!worldStatus || !weatherIcon) return;
  const weather = game.weather || { kind: "clear", remaining: 0, nextIn: 0 };
  const data = WEATHERS[weather.kind] || WEATHERS.clear;
  const active = weather.remaining > 0;
  const span = active ? Math.max(8, (data.min + data.max) / 2) : 40;
  const progress = active
    ? Math.max(0, Math.min(1, weather.remaining / span))
    : Math.max(0.08, Math.min(1, 1 - (weather.nextIn || 0) / span));
  worldStatus.style.setProperty("--weather-progress", progress.toFixed(3));
  worldStatus.dataset.weather = weather.kind;
  worldStatus.setAttribute("aria-label", `当前天气：${data.label}`);
  const icon = weather.kind === "ashfall" ? "ash" : weather.kind === "glassstorm" ? "glass" : weather.kind;
  weatherIcon.setAttribute("href", `#icon-${icon}`);
  document.body.dataset.weather = weather.kind;
}

function updateContractScreen() {
  if (!contractScreen) return;
  contractTotal.textContent = String(meta.gear);
  const unlocked = new Set(unlockedIds(meta.gear));
  for (const element of unlockElements) {
    element.classList.toggle("unlocked", unlocked.has(element.dataset.unlock));
  }
  for (const button of contractButtons) {
    button.classList.toggle("active", button.dataset.contract === meta.selectedContract);
  }
  const daily = dailyChallenge();
  const contract = CONTRACTS[daily.contract];
  dailyContractIcon.setAttribute("href", `#icon-${contract.icon}`);
  dailyRunButton.classList.toggle("complete", meta.dailyCompleted && meta.dailyDay === daily.day);
  dailyRunButton.setAttribute("aria-label", `开始今日固定种子的${contract.label}每日契约`);
}

function updateContractHud() {
  if (!contractHud) return;
  const contract = CONTRACTS[game.contract];
  contractHud.hidden = !contract;
  if (!contract) return;
  const progress = contractProgress(game);
  contractHud.style.setProperty("--contract-progress", progress.toFixed(3));
  contractHud.classList.toggle("complete", progress >= 1);
  contractIcon.setAttribute("href", `#icon-${contract.icon}`);
  contractScore.textContent = String(meta.gear);
  contractHud.dataset.mode = game.runMode;
  const shownValue = Math.min(contractValue(game), contract.goal);
  contractHud.setAttribute(
    "aria-label",
    `当前契约 ${shownValue}/${contract.goal}${progress >= 1 ? "，已达成" : ""}，累计齿轮 ${meta.gear}`,
  );
}

function focusControl(control) {
  if (!control) return;
  requestAnimationFrame(() => control.focus({ preventScroll: true }));
}

function showContractScreen() {
  choosingContract = true;
  paused = false;
  setForemanSelected(false);
  activePointers.clear();
  gesture = null;
  buildOpen = false;
  buildDrawer.hidden = true;
  document.body.classList.remove("build-open");
  pauseScreen.hidden = true;
  resetScreen.hidden = true;
  outcomeScreen.hidden = true;
  hideGuide();
  updateContractScreen();
  contractScreen.hidden = false;
  sound.play("ui");
  const preferred = contractButtons.find((button) => button.dataset.contract === meta.selectedContract);
  focusControl(preferred || contractButtons[0]);
}

function beginRun(contractId = null, { daily = false } = {}) {
  const muted = game.muted;
  game = startRun(meta, { contract: contractId, daily });
  game.muted = muted;
  sound.setMuted(muted);
  choosingContract = false;
  setForemanSelected(false);
  contractScreen.hidden = true;
  selectedTool = "beacon";
  selectedSupport = null;
  hovered = null;
  buildOpen = false;
  buildDrawer.hidden = true;
  document.body.classList.remove("build-open");
  paused = false;
  tutorialAlerted = game.tutorial;
  guidePinned = true;
  hudSignature = "";
  renderer.centerNest();
  renderer.resize();
  updateHud();
  updateContractHud();
  updateWorldStatus();
  updateSoundIcons();
  setTool("beacon", { quiet: true });
  showGuide("beacon", 4200);
  saveNow();
  live.textContent = daily ? "每日契约已开始" : "契约已选择，战局开始";
  sound.play("beacon");
  focusControl(toolButtons.find((button) => button.dataset.tool === "beacon"));
}

function showWorldEvent(icon, label, duration = 2600) {
  if (!worldEvent || !worldEventIcon) return;
  worldEventIcon.setAttribute("href", `#icon-${icon}`);
  worldEvent.classList.add("show");
  worldEvent.setAttribute("aria-hidden", "false");
  worldEvent.setAttribute("aria-label", label);
  window.clearTimeout(worldEventTimer);
  worldEventTimer = window.setTimeout(() => {
    worldEvent.classList.remove("show");
    worldEvent.setAttribute("aria-hidden", "true");
  }, duration);
}

function showGuide(tool, duration = 3400) {
  if (!["beacon", "fog", "turret"].includes(tool) || !toolGuide) return;
  toolGuide.dataset.tool = tool;
  toolGuide.classList.add("show");
  toolGuide.setAttribute("aria-hidden", "false");
  window.clearTimeout(guideTimer);
  if (guidePinned && tool === "beacon") return;
  guideTimer = window.setTimeout(() => {
    hideGuide();
  }, duration);
}

function hideGuide() {
  if (!toolGuide) return;
  toolGuide.classList.remove("show");
  toolGuide.setAttribute("aria-hidden", "true");
}

function setForemanSelected(value) {
  const canSelect = Boolean(
    value &&
    game.foreman &&
    game.foreman.state !== "down" &&
    !choosingContract &&
    !paused &&
    !game.outcome,
  );
  const wasSelected = foremanSelected;
  foremanSelected = canSelect;
  document.body.classList.toggle("foreman-selected", foremanSelected);
  if (foremanSelected) {
    selectedSupport = null;
    buildButtons.forEach((button) => button.classList.remove("active"));
    setBuildOpen(false, { quiet: true });
    buildToggle.classList.remove("active");
  }
  toolButtons.forEach((button) => {
    const active = !foremanSelected && button.dataset.tool === selectedTool;
    button.classList.toggle("active", active);
    button.setAttribute("aria-pressed", String(active));
  });
  hudSignature = "";
  if (foremanSelected && !wasSelected) {
    live.textContent = "工长已选中，点锈虫或敌巢集火，点资源设为采集优先，点空地移动";
  } else if (!foremanSelected && wasSelected) {
    live.textContent = "已退出工长指挥";
  }
}

function setTool(tool, { quiet = false } = {}) {
  if (!["beacon", "fog", "turret"].includes(tool)) return;
  setForemanSelected(false);
  selectedTool = tool;
  selectedSupport = null;
  setBuildOpen(false, { quiet: true });
  document.body.dataset.tool = tool;
  toolButtons.forEach((button) => {
    const active = button.dataset.tool === tool;
    button.classList.toggle("active", active);
    button.setAttribute("aria-pressed", String(active));
  });
  hudSignature = "";
  updateHud();
  if (!quiet) sound.play("ui");
}

function setBuildOpen(value, { quiet = false } = {}) {
  buildOpen = Boolean(value);
  buildDrawer.hidden = !buildOpen;
  document.body.classList.toggle("build-open", buildOpen);
  buildToggle.setAttribute("aria-expanded", String(buildOpen));
  buildToggle.classList.toggle("active", buildOpen || Boolean(selectedSupport));
  if (!quiet) sound.play("ui");
}

function setSupport(kind, { quiet = false } = {}) {
  if (kind !== "core" && !SUPPORT_KINDS[kind]) return;
  setForemanSelected(false);
  selectedSupport = kind;
  selectedTool = null;
  document.body.dataset.tool = "support";
  toolButtons.forEach((button) => {
    button.classList.remove("active");
    button.setAttribute("aria-pressed", "false");
  });
  buildButtons.forEach((button) => button.classList.toggle("active", button.dataset.support === kind));
  setBuildOpen(false, { quiet: true });
  hudSignature = "";
  updateHud();
  if (!quiet) sound.play("ui");
}

function showCostToast(cost) {
  const icons = [...toast.querySelectorAll(".toast-icon")];
  const types = ["bolt", "fiber", "cell"];
  icons.forEach((icon, index) => {
    const type = types[index];
    const needed = cost[type];
    const missing = needed > (game.resources[type] || 0);
    icon.style.display = needed ? "" : "none";
    icon.classList.toggle("is-short", missing);
  });
  toast.classList.add("show");
  window.clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => toast.classList.remove("show"), 1800);
  for (const type of types) {
    if (cost[type] > (game.resources[type] || 0)) flashNeed(type);
  }
}

function flashNeed(type) {
  const element = resourceElements.get(type);
  if (!element) return;
  element.classList.remove("need");
  void element.offsetWidth;
  element.classList.add("need");
  window.setTimeout(() => element.classList.remove("need"), 1800);
}

function popResource(type) {
  const element = resourceElements.get(type);
  if (!element) return;
  element.classList.remove("pop");
  void element.offsetWidth;
  element.classList.add("pop");
  window.setTimeout(() => element.classList.remove("pop"), 560);
}

function spawnFlyIcon(type) {
  const target = resourceElements.get(type)?.querySelector(".resource-icon");
  if (!target) return;
  const nest = renderer.worldToScreen(0, 0);
  const box = target.getBoundingClientRect();
  const fly = document.createElement("div");
  fly.className = "fly-resource";
  fly.style.color = type === "bolt" ? "#e9b85f" : type === "fiber" ? "#91c5b3" : "#ef8464";
  fly.style.left = `${nest.x + (Math.random() - 0.5) * 10}px`;
  fly.style.top = `${nest.y - 6}px`;
  fly.innerHTML = `<svg viewBox="0 0 48 48" aria-hidden="true"><use href="#icon-${type}"></use></svg>`;
  document.body.appendChild(fly);
  requestAnimationFrame(() => {
    fly.style.left = `${box.left + box.width / 2}px`;
    fly.style.top = `${box.top + box.height / 2}px`;
    fly.style.opacity = "0.12";
    fly.style.transform = "translate(-50%, -50%) scale(0.45)";
  });
  window.setTimeout(() => fly.remove(), 780);
}

function shakeTool(tool = selectedTool, support = selectedSupport) {
  const button = support
    ? document.querySelector(`.build-card[data-support="${support}"]`)
    : document.querySelector(`.tool[data-tool="${tool}"]`);
  if (!button) return;
  button.classList.remove("shake");
  void button.offsetWidth;
  button.classList.add("shake");
  window.setTimeout(() => button.classList.remove("shake"), 420);
}

function reject(reason) {
  sound.play("rejected");
  shakeTool();
  if (selectedSupport && reason !== "cost" && reason !== "limit") {
    buildToggle.classList.remove("shake");
    void buildToggle.offsetWidth;
    buildToggle.classList.add("shake");
    window.setTimeout(() => buildToggle.classList.remove("shake"), 420);
  } else if (selectedSupport) {
    setBuildOpen(true, { quiet: true });
  }
  const messages = {
    cost: "资源不足",
    limit: selectedSupport ? "工程名额已达上限" : selectedTool === "turret" ? "哨戒针数量已达上限" : "信标数量已达上限",
    blocked: "这里无法放置",
    fog: "迷雾中无法建造",
    fogEdge: "只能对雾边派出探针",
    occupied: "这里已有建筑",
    resource: "资源节点上无法建造",
    landmark: "地标上无法建造",
    nest: "不能覆盖巢核",
  };
  live.textContent = messages[reason] || "操作无法完成";
  if (reason === "cost") showCostToast(COSTS[selectedSupport] || COSTS[selectedTool] || COSTS.beacon);
}

function combatTargetAt(point) {
  if (!point) return null;
  let best = null;
  let bestDistance = Infinity;
  for (const enemy of game.enemies) {
    const screen = renderer.worldToScreen(enemy.aq, enemy.ar);
    const d = Math.hypot(point.x - screen.x, point.y - screen.y);
    if (d <= renderer.size * 0.58 && d < bestDistance) {
      best = { type: "enemy", id: enemy.id, target: enemy };
      bestDistance = d;
    }
  }
  if (best) return best;
  for (const nest of game.enemyNests) {
    const screen = renderer.worldToScreen(nest.q, nest.r);
    const d = Math.hypot(point.x - screen.x, point.y - screen.y);
    if (d <= renderer.size * 0.94 && d < bestDistance) {
      best = { type: "nest", id: nest.id, target: nest };
      bestDistance = d;
    }
  }
  return best;
}

function handleTile(tile, point = null) {
  if (!tile || paused || choosingContract || game.outcome) return;
  const worldTile = game.world.get(tile.q, tile.r);
  if (!worldTile) return;
  const foreman = game.foreman;
  if (foreman && point) {
    const foremanScreen = renderer.worldToScreen(foreman.aq, foreman.ar);
    if (Math.hypot(point.x - foremanScreen.x, point.y - foremanScreen.y) <= renderer.size * 0.58) {
      if (foreman.state === "down") {
        live.textContent = "工长正在巢核修复，稍后会重新投入工作";
        sound.play("rejected");
        return;
      }
      setForemanSelected(!foremanSelected);
      sound.play("ui");
      return;
    }
  }
  if (foremanSelected) {
    const combatTarget = combatTargetAt(point);
    if (combatTarget) {
      const result = setCombatFocus(game, combatTarget.type, combatTarget.id);
      if (!result.ok) {
        live.textContent = result.reason === "burrow"
          ? "钻地中的锈虫无法标记"
          : "这个目标已经无法标记";
        sound.play("rejected");
        return;
      }
      live.textContent = combatTarget.type === "nest"
        ? "敌巢已设为集火目标，持续六秒"
        : "锈虫已设为集火目标，持续六秒";
      hudSignature = "";
      updateHud();
      saveNow();
      return;
    }
    if (worldTile.resource) {
      const result = setHarvestFocus(game, worldTile.q, worldTile.r);
      if (!result.ok) {
        live.textContent = result.reason === "depleted"
          ? "这个资源节点已经枯竭"
          : "只能标记已揭开的资源节点";
        sound.play("rejected");
        return;
      }
      live.textContent = result.cleared
        ? "已取消采集优先"
        : "已标记采集优先，自动机会优先前往";
      hudSignature = "";
      updateHud();
      saveNow();
      return;
    }
    const result = orderForeman(game, tile.q, tile.r);
    if (!result.ok) {
      live.textContent = result.reason === "down"
        ? "工长正在停工修复"
        : result.reason === "fog"
          ? "只能前往已揭开的地块"
          : "工长无法到达那里";
      sound.play("rejected");
      return;
    }
    live.textContent = "工长正在前往目标";
    hudSignature = "";
    updateHud();
    saveNow();
    sound.play("ui");
    return;
  }

  if (selectedSupport) {
    const reason = supportReason(game, selectedSupport, tile.q, tile.r);
    if (reason) {
      reject(reason);
      return;
    }
    const result = placeSupport(game, selectedSupport, tile.q, tile.r);
    if (!result.ok) {
      reject(result.reason);
      return;
    }
    sound.play("turret");
    if (selectedSupport === "core") {
      selectedSupport = null;
      selectedTool = "beacon";
      toolButtons.forEach((button) => button.classList.toggle("active", button.dataset.tool === "beacon"));
      document.body.dataset.tool = "beacon";
      live.textContent = "巢核已升级，耐久上限提高";
    } else {
      live.textContent = selectedSupport === "wasp"
        ? "蜂哨台已架设，巡哨蜂开始巡防"
        : "工程建筑已放置";
    }
    hudSignature = "";
    saveNow();
  } else if (selectedTool === "beacon") {
    const reason = beaconReason(game, tile.q, tile.r);
    if (reason) {
      reject(reason);
      return;
    }
    const result = placeBeacon(game, tile.q, tile.r);
    if (!result.ok) {
      reject(result.reason);
      return;
    }
    sound.play("beacon");
    live.textContent = "采集信标已放置，自动机开始工作";
    guidePinned = false;
    hideGuide();
    saveNow();
  } else if (selectedTool === "fog") {
    if (!fogCostAvailable(game)) {
      reject("cost");
      return;
    }
    const result = startProbe(game, tile.q, tile.r);
    if (!result.ok) {
      reject(result.reason === "probe" ? "fogEdge" : result.reason);
      return;
    }
    sound.play("probe");
    live.textContent = "探针已出发";
    saveNow();
  } else if (selectedTool === "turret") {
    const reason = turretReason(game, tile.q, tile.r);
    if (reason) {
      reject(reason);
      return;
    }
    const result = placeTurret(game, tile.q, tile.r);
    if (!result.ok) {
      reject(result.reason);
      return;
    }
    sound.play("turret");
    live.textContent = "哨戒针已架设";
    saveNow();
  }
  updateHud();
}

function toggleSound() {
  sound.unlock();
  game.muted = !game.muted;
  sound.setMuted(game.muted);
  updateSoundIcons();
  saveNow();
  if (!game.muted) sound.play("ui");
  live.textContent = game.muted ? "声音已关闭" : "声音已开启";
}

function updateSoundIcons() {
  for (const button of [soundButton, pauseSoundButton]) {
    if (!button) continue;
    const use = button.querySelector("use");
    use.setAttribute("href", game.muted ? "#icon-mute" : "#icon-sound");
    button.setAttribute("aria-label", game.muted ? "开启声音" : "关闭声音");
  }
}

function setPaused(value) {
  paused = value;
  pauseScreen.hidden = !paused || resetPending;
  pauseButton.setAttribute("aria-label", paused ? "继续" : "暂停");
  pauseButton.querySelector("use").setAttribute("href", paused ? "#icon-play" : "#icon-pause");
  if (paused) saveNow();
  sound.play("pause");
  live.textContent = paused ? "游戏已暂停" : "游戏继续";
  focusControl(paused ? resumeButton : pauseButton);
}

function showOutcome(outcome, cause = null) {
  const panel = outcomeScreen.querySelector(".outcome-panel");
  panel.dataset.outcome = outcome;
  const causeIcon = outcomeScreen.querySelector("#outcome-cause use");
  if (causeIcon) {
    causeIcon.setAttribute(
      "href",
      `#icon-${["louse", "spitter", "burrower", "swarm"].includes(cause) ? cause : "louse"}`,
    );
  }
  outcomeScreen.hidden = false;
  outcomeScreen.setAttribute("aria-label", outcome === "victory" ? "清除锈巢" : "巢核失守");
  live.textContent = outcome === "victory" ? "锈巢已全部清除" : "巢核被锈虱掏空";
  focusControl(outcomeContinueButton);
}

function dismissVictory() {
  if (game.outcome !== "victory") return;
  game.outcome = null;
  game.victoryAcknowledged = true;
  outcomeScreen.hidden = true;
  lastFrame = performance.now();
  saveNow();
  live.textContent = "战局继续";
  focusControl(toolButtons.find((button) => button.dataset.tool === selectedTool));
}

function openResetConfirm() {
  resetPending = true;
  resetScreen.hidden = false;
  pauseScreen.hidden = true;
  live.textContent = "确认重新开始";
  focusControl(cancelResetButton);
}

function closeResetConfirm() {
  resetPending = false;
  resetScreen.hidden = true;
  pauseScreen.hidden = !paused;
  live.textContent = "已取消重新开始";
  focusControl(paused ? resumeButton : pauseButton);
}

function resetGame() {
  clearSave(storage);
  game = createGame();
  setForemanSelected(false);
  selectedTool = "beacon";
  selectedSupport = null;
  buildOpen = false;
  buildDrawer.hidden = true;
  document.body.classList.remove("build-open");
  buildToggle.classList.remove("active");
  buildToggle.setAttribute("aria-expanded", "false");
  hovered = null;
  resetPending = false;
  pauseScreen.hidden = true;
  resetScreen.hidden = true;
  outcomeScreen.hidden = true;
  paused = false;
  tutorialAlerted = game.tutorial;
  renderer.centerNest();
  updateWorldStatus();
  worldEvent.classList.remove("show");
  worldEvent.setAttribute("aria-hidden", "true");
  updateHud();
  updateSoundIcons();
  guidePinned = true;
  setTool("beacon", { quiet: true });
  contractHud.hidden = true;
  live.textContent = "选择新的契约";
  showContractScreen();
}

function handleEvents() {
  for (const event of drainEvents(game)) {
    if (event.type === "harvest") {
      sound.play("harvest");
    } else if (event.type === "delivery") {
      sound.play("delivery");
      updateHud();
      spawnFlyIcon(event.cargo.type);
      popResource(event.cargo.type);
    } else if (event.type === "reveal") {
      sound.play("reveal");
      updateHud();
      saveNow();
    } else if (event.type === "tutorial" && event.stage === "revealFog" && tutorialAlerted !== "revealFog") {
      tutorialAlerted = "revealFog";
      setTool("fog", { quiet: true });
      showGuide("fog", 4800);
      live.textContent = "资源足够揭开迷雾";
    } else if (event.type === "weather") {
      updateWorldStatus();
      if (event.weather !== "clear") sound.play("ui");
      live.textContent = event.weather === "clear" ? "天气恢复平静" : `天气变化：${WEATHERS[event.weather]?.label || ""}`;
    } else if (event.type === "worldEvent") {
      const data = WORLD_EVENTS[event.event] || WORLD_EVENTS.supply_drop;
      const icon = event.event === "storm_shift"
        ? (game.weather.kind === "ashfall" ? "ash" : game.weather.kind === "glassstorm" ? "glass" : "static")
        : data.icon;
      showWorldEvent(icon, `地图事件：${event.event}`, 2800);
      sound.play(event.event === "migration" ? "alarm" : "reveal");
      live.textContent = "地图事件已触发";
    } else if (event.type === "landmark") {
      const data = LANDMARKS[event.kind] || LANDMARKS.relay;
      showWorldEvent(data.icon, `发现地标：${event.kind}`, 2400);
      sound.play("reveal");
      live.textContent = "发现地图地标";
    } else if (event.type === "bossNest" || event.type === "bossAwake") {
      sound.play("alarm");
      showWorldEvent("boss", "首领锈巢苏醒", 3600);
      setTool("turret", { quiet: true });
      showGuide("turret", 7000);
      live.textContent = "首领锈巢苏醒，需要集中防御";
    } else if (event.type === "enemyNest") {
      sound.play("alarm");
      setTool("turret", { quiet: true });
      showGuide("turret", 6200);
      live.textContent = "雾边出现锈蚀巢穴，需要架设哨戒针";
    } else if (event.type === "nestPhase") {
      sound.play("phase");
      showWorldEvent(
        event.variant === "boss" ? "boss" : "swarm",
        event.variant === "boss"
          ? `\u9996\u9886\u5de2\u8fdb\u5165\u7b2c ${event.phase} \u9636\u6bb5`
          : `\u9508\u5de2\u8fdb\u5165\u7b2c ${event.phase} \u9636\u6bb5`,
        event.variant === "boss" ? 2400 : 1800,
      );
      live.textContent = event.variant === "boss"
        ? `\u9996\u9886\u5de2\u51fa\u73b0\u65b0\u5f62\u6001\uff0c\u9632\u5b88\u538b\u529b\u4e0a\u5347`
        : `\u9508\u5de2\u5916\u58f3\u7834\u88c2\uff0c\u51fa\u602a\u52a0\u5feb`;
      hudSignature = "";
      updateHud();
    } else if (event.type === "enemySpawn") {
      sound.play("alarm");
    } else if (event.type === "enemyTelegraph") {
      sound.play("spit");
    } else if (event.type === "enemyShot") {
      sound.play("spit");
    } else if (event.type === "burrowStart") {
      sound.play("burrow");
    } else if (event.type === "burrowEmerge") {
      sound.play("hit");
    } else if (event.type === "projectileHit") {
      sound.play("hit");
    } else if (event.type === "theft") {
      sound.play("theft");
      flashNeed(event.resource);
      live.textContent = "锈虱偷走了一份资源";
    } else if (event.type === "beaconLost") {
      sound.play("loss");
      live.textContent = "一座信标被锈虱破坏";
    } else if (event.type === "guardLost") {
      sound.play("loss");
      live.textContent = "一只铆钉卫士被锈虱拆毁";
    } else if (event.type === "turretLost") {
      sound.play("loss");
      live.textContent = "一座哨戒针被锈虱破坏";
    } else if (event.type === "supportLost") {
      sound.play("loss");
      live.textContent = event.kind === "wasp"
        ? "蜂哨台被锈虫破坏，巡哨蜂已失去归巢点"
        : "一座工程建筑被锈虫破坏";
      hudSignature = "";
      updateHud();
      saveNow();
    } else if (event.type === "convert") {
      sound.play("delivery");
    } else if (event.type === "coreUpgrade") {
      sound.play("reveal");
      hudSignature = "";
      updateHud();
      saveNow();
    } else if (event.type === "coreArmorBreak") {
      sound.play("hit");
      showWorldEvent("core", "巢核装甲已耗尽", 2200);
      live.textContent = "巢核装甲吸收了一次伤害";
    } else if (event.type === "coreHit") {
      sound.play("loss");
      live.textContent = "巢核被锈虱啃咬";
    } else if (event.type === "victory") {
      sound.play("victory");
      showOutcome("victory");
    } else if (event.type === "defeat") {
      sound.play("loss");
      showOutcome("defeat", event.cause);
    } else if (event.type === "nestDestroyed") {
      sound.play("victory");
      live.textContent = "锈蚀巢穴已清除";
    } else if (event.type === "turretShot") {
      sound.play("shot");
    } else if (event.type === "guardShot") {
      sound.play("shot");
    } else if (event.type === "foremanAttack") {
      sound.play("shot");
    } else if (event.type === "foremanRepair") {
      sound.play("delivery");
    } else if (event.type === "foremanHit") {
      sound.play("hit");
    } else if (event.type === "foremanDown") {
      setForemanSelected(false);
      sound.play("loss");
      live.textContent = "工长受损停工，十秒后将在巢核复工";
      showWorldEvent("foreman", "工长停工，十秒后复工", 3000);
    } else if (event.type === "foremanRevived") {
      sound.play("reveal");
      live.textContent = "工长已在巢核复工";
      showWorldEvent("foreman", "工长已复工", 2400);
    } else if (event.type === "foremanUnavailable") {
      sound.play("rejected");
    } else if (event.type === "harvestFocus") {
      if (event.cleared) {
        live.textContent = event.reason === "lost"
          ? "采集优先节点已不可用，标记解除"
          : "已取消采集优先";
        sound.play("ui");
      } else {
        showWorldEvent(event.resource, "采集优先已标记", 1800);
        live.textContent = "采集优先已标记";
        sound.play("command");
      }
      hudSignature = "";
      updateHud();
      saveNow();
    } else if (event.type === "combatFocus") {
      if (event.cleared) {
        live.textContent = event.reason === "expired"
          ? "集火标记已结束"
          : "集火目标已消失";
        sound.play("ui");
      } else {
        showWorldEvent("target", event.targetType === "nest" ? "敌巢集火" : "锈虫集火", 1600);
        live.textContent = "集火目标已标记，持续六秒";
        sound.play("command");
      }
      hudSignature = "";
      updateHud();
      saveNow();
    } else if (event.type === "waspHatch") {
      sound.play("wasp");
      live.textContent = "蜂哨台架设完成，巡哨蜂开始巡防";
      hudSignature = "";
      updateHud();
      saveNow();
    } else if (event.type === "waspSting") {
      sound.play("sting");
    } else if (event.type === "waspRecharge") {
      sound.play("wasp");
      showWorldEvent("wasp", "巡哨蜂回巢充能", 1500);
      live.textContent = "巡哨蜂蜇刺耗尽，回巢充能";
    } else if (event.type === "waspReady") {
      sound.play("ui");
      showWorldEvent("wasp", "巡哨蜂充能完毕", 1400);
      live.textContent = "巡哨蜂充能完毕，恢复巡防";
    } else if (event.type === "enemyKilled") {
      sound.play("hit");
    } else if (event.type === "rejected") {
      // The direct action path already plays the rejection feedback.
    }
  }
}

function currentTileAt(x, y) {
  return renderer.screenToTile(x, y);
}

function canvasPoint(event) {
  const rect = canvas.getBoundingClientRect();
  return { x: event.clientX - rect.left, y: event.clientY - rect.top };
}

function pointerPair() {
  return [...activePointers.values()].slice(0, 2);
}

function beginPanGesture(entry) {
  gesture = {
    mode: "pan",
    id: entry.id,
    lastX: entry.x,
    lastY: entry.y,
  };
}

function beginPinchGesture() {
  const [first, second] = pointerPair();
  if (!first || !second) return;
  first.moved = true;
  second.moved = true;
  const midX = (first.x + second.x) / 2;
  const midY = (first.y + second.y) / 2;
  gesture = {
    mode: "pinch",
    midX,
    midY,
    distance: Math.max(24, Math.hypot(second.x - first.x, second.y - first.y)),
  };
}

canvas.addEventListener("pointerdown", (event) => {
  if (event.button !== undefined && event.button > 0) return;
  if (activePointers.size >= 2) return;
  sound.unlock();
  if (buildOpen) setBuildOpen(false, { quiet: true });
  const point = canvasPoint(event);
  activePointers.set(event.pointerId, {
    id: event.pointerId,
    x: point.x,
    y: point.y,
    startX: point.x,
    startY: point.y,
    moved: false,
  });
  canvas.setPointerCapture?.(event.pointerId);
  if (activePointers.size === 1) beginPanGesture(activePointers.get(event.pointerId));
  else beginPinchGesture();
  event.preventDefault();
});

canvas.addEventListener("pointermove", (event) => {
  const point = canvasPoint(event);
  const entry = activePointers.get(event.pointerId);
  if (entry) {
    entry.x = point.x;
    entry.y = point.y;
    entry.moved ||= Math.hypot(point.x - entry.startX, point.y - entry.startY) > 9;
  }
  if (gesture?.mode === "pinch" && activePointers.size >= 2) {
    const [first, second] = pointerPair();
    const midX = (first.x + second.x) / 2;
    const midY = (first.y + second.y) / 2;
    const distance = Math.max(24, Math.hypot(second.x - first.x, second.y - first.y));
    const factor = Math.max(0.5, Math.min(2, distance / gesture.distance));
    renderer.zoomAt(midX, midY, renderer.zoom * factor);
    renderer.pan(midX - gesture.midX, midY - gesture.midY);
    gesture.distance = distance;
    gesture.midX = midX;
    gesture.midY = midY;
  } else if (entry && gesture?.mode === "pan" && gesture.id === event.pointerId) {
    if (entry.moved) renderer.pan(entry.x - gesture.lastX, entry.y - gesture.lastY);
    gesture.lastX = entry.x;
    gesture.lastY = entry.y;
  } else if (event.pointerType === "mouse" && activePointers.size === 0) {
    hovered = currentTileAt(point.x, point.y);
  }
});

canvas.addEventListener("pointerup", (event) => {
  const entry = activePointers.get(event.pointerId);
  if (!entry) return;
  const point = canvasPoint(event);
  const wasTap =
    activePointers.size === 1 &&
    gesture?.mode === "pan" &&
    !entry.moved &&
    !paused;
  activePointers.delete(event.pointerId);
  canvas.releasePointerCapture?.(event.pointerId);
  if (wasTap) {
    handleTile(currentTileAt(point.x, point.y), point);
  }
  if (activePointers.size === 1) {
    const remaining = pointerPair()[0];
    remaining.moved = true;
    beginPanGesture(remaining);
  } else if (activePointers.size === 0) {
    gesture = null;
  }
});

canvas.addEventListener("pointercancel", (event) => {
  activePointers.delete(event.pointerId);
  if (activePointers.size === 1) {
    const remaining = pointerPair()[0];
    remaining.moved = true;
    beginPanGesture(remaining);
  } else if (activePointers.size === 0) {
    gesture = null;
  }
});

canvas.addEventListener("pointerleave", () => {
  if (activePointers.size === 0) hovered = null;
});

canvas.addEventListener("contextmenu", (event) => event.preventDefault());

window.addEventListener("wheel", (event) => {
  if (Math.abs(event.deltaY) < 1) return;
  if (paused) return;
  renderer.pan(0, -event.deltaY * 0.45);
}, { passive: true });

toolButtons.forEach((button) => {
  button.addEventListener("click", (event) => {
    event.stopPropagation();
    sound.unlock();
    setTool(button.dataset.tool);
    showGuide(button.dataset.tool);
    if (button.dataset.tool === "fog" && !fogCostAvailable(game)) {
      showCostToast(COSTS.fog);
    } else if (button.dataset.tool === "beacon") {
      if (game.beacons.length >= BEACON_LIMIT) {
        shakeTool("beacon");
      } else if (game.resources.bolt < COSTS.beacon.bolt) {
        showCostToast(COSTS.beacon);
      }
    } else if (button.dataset.tool === "turret") {
      if (game.turrets.length >= TURRET_LIMIT) {
        shakeTool("turret");
      } else if (
        game.resources.bolt < COSTS.turret.bolt ||
        game.resources.fiber < COSTS.turret.fiber
      ) {
        showCostToast(COSTS.turret);
      }
    }
  });
});

buildToggle.addEventListener("click", (event) => {
  event.stopPropagation();
  sound.unlock();
  setForemanSelected(false);
  setBuildOpen(!buildOpen);
});

buildClose.addEventListener("click", () => {
  setBuildOpen(false);
  buildToggle.focus();
});

buildButtons.forEach((button) => {
  button.addEventListener("click", (event) => {
    event.stopPropagation();
    sound.unlock();
    const kind = button.dataset.support;
    const limit = kind === "core" ? 1 : SUPPORT_KINDS[kind].limit;
    const count = kind === "core"
      ? game.coreLevel
      : game.support.filter((structure) => structure.kind === kind).length;
    if (count >= limit) {
      shakeTool(null, kind);
      live.textContent = "这项工程已经达到数量上限";
      return;
    }
    setSupport(kind);
    const cost = COSTS[kind];
    const short = Object.entries(cost).some(([type, amount]) => (game.resources[type] || 0) < amount);
    if (short) showCostToast(cost);
  });
});

contractButtons.forEach((button) => {
  button.addEventListener("click", () => {
    sound.unlock();
    beginRun(button.dataset.contract);
  });
});

dailyRunButton.addEventListener("click", () => {
  sound.unlock();
  beginRun(null, { daily: true });
});

soundButton.addEventListener("click", toggleSound);
pauseSoundButton.addEventListener("click", toggleSound);
pauseButton.addEventListener("click", () => setPaused(!paused));
pauseButton.addEventListener("pointerdown", () => sound.unlock());
resumeButton.addEventListener("click", () => {
  sound.unlock();
  setPaused(false);
});
restartButton.addEventListener("click", openResetConfirm);
confirmResetButton.addEventListener("click", resetGame);
cancelResetButton.addEventListener("click", closeResetConfirm);
outcomeContinueButton.addEventListener("click", dismissVictory);
outcomeRestartButton.addEventListener("click", resetGame);
zoomInButton.addEventListener("click", () => {
  sound.unlock();
  renderer.setZoom(renderer.zoom + 0.12);
  sound.play("ui");
});
zoomOutButton.addEventListener("click", () => {
  sound.unlock();
  renderer.setZoom(renderer.zoom - 0.12);
  sound.play("ui");
});

document.addEventListener("keydown", (event) => {
  if (choosingContract) return;
  if (event.key === "Escape") {
    if (resetPending) {
      closeResetConfirm();
    } else if (buildOpen) {
      setBuildOpen(false);
    } else if (selectedSupport) {
      setTool("beacon");
    } else if (foremanSelected) {
      setForemanSelected(false);
    } else {
      setPaused(!paused);
    }
    return;
  }
  if (event.key === "1") {
    setTool("beacon");
    showGuide("beacon");
  }
  if (event.key === "2") {
    setTool("fog");
    showGuide("fog");
  }
  if (event.key === "3") {
    setTool("turret");
    showGuide("turret");
  }
  if (event.key === "4") {
    setForemanSelected(false);
    setBuildOpen(!buildOpen);
  }
  const arrow = {
    ArrowLeft: [28, 0],
    ArrowRight: [-28, 0],
    ArrowUp: [0, 28],
    ArrowDown: [0, -28],
  }[event.key];
  if (arrow && !paused) {
    renderer.pan(arrow[0], arrow[1]);
    event.preventDefault();
  }
});

function onResize() {
  renderer.resize();
}

window.addEventListener("resize", onResize);
window.visualViewport?.addEventListener("resize", onResize);

document.addEventListener("visibilitychange", () => {
  if (document.visibilityState === "hidden") {
    saveNow();
  } else {
    lastFrame = performance.now();
    adaptiveQuality.reset();
  }
});

window.addEventListener("pagehide", saveNow);

function frame(now) {
  const rawDt = (now - lastFrame) / 1000;
  lastFrame = now;
  const dt = Math.min(0.05, Math.max(0, rawDt));
  if (rawDt > 0) {
    const previousQuality = adaptiveQuality.quality;
    const quality = adaptiveQuality.sample(rawDt * 1000);
    if (quality !== previousQuality) {
      renderer.setQuality(quality);
      document.body.dataset.quality = quality;
      if (!qualityNoticeShown) {
        qualityNoticeShown = true;
        live.textContent = quality === "performance"
          ? "帧率偏低，已自动降低画面细节"
          : "帧率恢复，已提高画面细节";
      }
    }
  }
  if (!paused && !choosingContract && document.visibilityState !== "hidden") {
    tick(game, dt);
    handleEvents();
    const recordedBefore = game.runRecorded;
    const settlement = settleMeta(meta, game);
    updateHud();
    updateContractHud();
    updateWorldStatus();
    pulseTimer += dt;
    if (settlement.gearEarned > 0) {
      showWorldEvent("gear", `契约完成，获得 ${settlement.gearEarned} 枚齿轮`, 3200);
      sound.play("reveal");
      live.textContent = settlement.unlocked.length ? "契约完成，新徽记已解锁" : "契约完成，获得齿轮";
      saveNow();
    } else if (!recordedBefore && game.runRecorded) {
      saveNow();
    }
    if (now - lastSave > 2000) saveNow();
  }
  renderer.render(game, {
    time: game.elapsed,
    tool: selectedTool,
    selectedSupport,
    supportRange: selectedSupport && SUPPORT_KINDS[selectedSupport]
      ? SUPPORT_KINDS[selectedSupport].range
      : 0,
    hovered,
    fogReady: fogCostAvailable(game),
    resources: game.resources,
    fogCost: COSTS.fog,
    coreHp: game.coreHp,
    coreMaxHp: game.coreMaxHp,
    coreLevel: game.coreLevel,
    weather: game.weather.kind,
    foremanSelected,
  });
  frameHandle = requestAnimationFrame(frame);
}

function boot() {
  const initialTool = game.enemyNests.length > 0
    ? "turret"
    : game.tutorial === "revealFog"
      ? "fog"
      : "beacon";
  setTool(initialTool, { quiet: true });
  updateSoundIcons();
  updateHud();
  updateContractHud();
  updateContractScreen();
  updateWorldStatus();
  renderer.centerNest();
  renderer.resize();
  if (choosingContract) {
    showContractScreen();
  } else {
    if (savedGame && !savedGame.contract) saveNow();
    if (game.enemyNests.length > 0) {
      showGuide("turret", 6200);
    } else {
      showGuide(initialTool, 6500);
    }
    if (game.outcome && (!game.victoryAcknowledged || game.outcome === "defeat")) {
      showOutcome(game.outcome, game.defeatCause);
    }
    if (saveLoad.recovered) live.textContent = "战局已从本地备份恢复";
  }
  if ("serviceWorker" in navigator && location.protocol !== "file:") {
    navigator.serviceWorker.register("./sw.js").catch(() => {});
  }
  frameHandle = requestAnimationFrame(frame);
}

boot();

// Kept for local debugging without changing the game's visible controls.
window.__ironSprout = {
  get game() {
    return game;
  },
  get renderer() {
    return renderer;
  },
  get quality() {
    return adaptiveQuality.snapshot();
  },
  get saveSource() {
    return saveLoad.source;
  },
  saveNow,
};

window.addEventListener("beforeunload", () => {
  cancelAnimationFrame(frameHandle);
});
