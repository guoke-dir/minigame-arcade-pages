import {
  MACHINE_DEFS,
  UPGRADE_DEFS,
  getDailyVariant,
} from "./engine.js";

export const STORE = {
  best: "dice-patch-shop:best",
  runs: "dice-patch-shop:runs",
  daily: "dice-patch-shop:daily",
  run: "dice-patch-shop:run",
  settings: "dice-patch-shop:settings",
  history: "dice-patch-shop:history",
  achievements: "dice-patch-shop:achievements",
  corrupt: "dice-patch-shop:corrupt",
  legacyTutorial: "dice-patch-shop:tutorial",
  legacySound: "dice-patch-shop:sound",
};

export const STORAGE_VERSION = 4;
export const DEFAULT_SETTINGS = {
  soundOn: true,
  reducedMotion: false,
  tutorialSeen: false,
  hapticsOn: false,
};

const KNOWN_UPGRADES = new Set(UPGRADE_DEFS.map((upgrade) => upgrade.id));
const KNOWN_MACHINES = new Set(MACHINE_DEFS.map((machine) => machine.id));
let lastLoadWarning = null;
let lastStorageError = null;

function isObject(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function isInt(value, min, max) {
  return Number.isInteger(value) && value >= min && value <= max;
}

function safeStorage() {
  try {
    return globalThis.localStorage ?? null;
  } catch {
    return null;
  }
}

export function readString(key, fallback = "") {
  try {
    return safeStorage()?.getItem(key) ?? fallback;
  } catch {
    return fallback;
  }
}

export function writeString(key, value) {
  try {
    const storage = safeStorage();
    if (!storage) return false;
    storage.setItem(key, String(value));
    return true;
  } catch (error) {
    lastStorageError = error;
    return false;
  }
}

export function readNumber(key, fallback = 0) {
  const value = Number(readString(key, ""));
  return Number.isFinite(value) ? value : fallback;
}

export function readJson(key) {
  try {
    const value = safeStorage()?.getItem(key);
    return value ? JSON.parse(value) : null;
  } catch {
    return null;
  }
}

export function writeJson(key, value) {
  return writeString(key, JSON.stringify(value));
}

export function removeKey(key) {
  try {
    safeStorage()?.removeItem(key);
    return true;
  } catch (error) {
    lastStorageError = error;
    return false;
  }
}

export function getLastLoadWarning() {
  return lastLoadWarning;
}

export function consumeLoadWarning() {
  const warning = lastLoadWarning;
  lastLoadWarning = null;
  return warning;
}

export function getLastStorageError() {
  return lastStorageError;
}

function normalizeDie(raw, usedIds) {
  if (!isObject(raw)) return null;
  if (!isInt(raw.value, 1, 6)) return null;
  let id = isInt(raw.id, 1, 1000000000) ? raw.id : 1;
  while (usedIds.has(id)) id += 1;
  usedIds.add(id);
  return { id, value: raw.value, wild: raw.wild === true };
}

function normalizeSlots(rawMachine, def, usedIds) {
  if (!Array.isArray(rawMachine.slots) || rawMachine.slots.length !== 9) {
    return null;
  }
  const slots = rawMachine.slots.map((rawSlot, index) => {
    if (!isObject(rawSlot)) return null;
    const fallbackNeed = def.slots[index] ?? 0;
    const need = isInt(rawSlot.need, 0, 6) ? rawSlot.need : fallbackNeed;
    const die = rawSlot.die ? normalizeDie(rawSlot.die, usedIds) : null;
    return { index, need, die };
  });
  return slots.some((slot) => slot === null) ? null : slots;
}

function normalizeUpgrades(raw) {
  if (!Array.isArray(raw)) return [];
  const counts = new Map();
  const result = [];
  for (const id of raw) {
    if (!KNOWN_UPGRADES.has(id)) continue;
    const def = UPGRADE_DEFS.find((upgrade) => upgrade.id === id);
    const count = counts.get(id) ?? 0;
    if (count >= def.max) continue;
    counts.set(id, count + 1);
    result.push(id);
  }
  return result;
}

/**
 * Validate and repair a saved run. Gameplay state is never silently invented:
 * malformed boards, targets, turns and upgrade offers are rejected so the
 * player can be offered a clean restart instead of an unwinnable state.
 */
export function normalizeRun(raw) {
  if (!isObject(raw)) {
    return { ok: false, reason: "not-object" };
  }
  if (!["free", "daily"].includes(raw.mode)) {
    return { ok: false, reason: "mode" };
  }
  if (!isInt(raw.seed, 0, 4294967295)) {
    return { ok: false, reason: "seed" };
  }
  if (!isInt(raw.machineIndex, 0, MACHINE_DEFS.length - 1)) {
    return { ok: false, reason: "machine-index" };
  }
  if (!isObject(raw.machine) || !KNOWN_MACHINES.has(raw.machine.id)) {
    return { ok: false, reason: "machine" };
  }
  if (!["playing", "machineClear", "upgrade"].includes(raw.status)) {
    return { ok: false, reason: "status" };
  }

  const def = MACHINE_DEFS.find((machine) => machine.id === raw.machine.id);
  const saveVariant = getDailyVariant(raw.dailyVariant);
  const effectiveFaultEvery =
    raw.mode === "daily" && saveVariant.faultEvery
      ? saveVariant.faultEvery
      : def.faultEvery ?? 2;
  const usedIds = new Set();
  const slots = normalizeSlots(raw.machine, def, usedIds);
  if (!slots) {
    return { ok: false, reason: "slots" };
  }

  const target = def.target;
  const charge = isInt(raw.machine.charge, 0, 1000000)
    ? raw.machine.charge
    : 0;
  const turnsLeft = isInt(raw.machine.turnsLeft, 1, 30)
    ? raw.machine.turnsLeft
    : def.turns +
      (isInt(raw.bonusTurns, 0, 2) ? raw.bonusTurns : 0) +
      (raw.mode === "daily" ? saveVariant.turnDelta : 0);
  if (raw.status === "machineClear" && charge < target) {
    return { ok: false, reason: "clear-without-target" };
  }

  const hand = Array.isArray(raw.hand)
    ? raw.hand
        .slice(0, 8)
        .map((die) => normalizeDie(die, usedIds))
        .filter(Boolean)
    : [];

  const upgrades = normalizeUpgrades(raw.upgrades);
  let upgradeChoices = Array.isArray(raw.upgradeChoices)
    ? raw.upgradeChoices.filter((id) => KNOWN_UPGRADES.has(id)).slice(0, 3)
    : [];
  if (raw.status === "upgrade") {
    if (upgradeChoices.length === 0) {
      return { ok: false, reason: "empty-upgrade-offer" };
    }
    const counts = new Map();
    for (const id of upgrades) counts.set(id, (counts.get(id) ?? 0) + 1);
    upgradeChoices = upgradeChoices.filter((id) => {
      const upgrade = UPGRADE_DEFS.find((item) => item.id === id);
      return (counts.get(id) ?? 0) < upgrade.max;
    });
    if (upgradeChoices.length === 0) {
      return { ok: false, reason: "maxed-upgrade-offer" };
    }
  }

  const machineIndex = raw.machineIndex;
  const clearedMachines = Math.min(
    MACHINE_DEFS.length,
    machineIndex + (raw.status === "playing" ? 0 : 1),
  );
  const selectedDieId =
    isInt(raw.selectedDieId, 1, 1000000000) &&
    hand.some((die) => die.id === raw.selectedDieId)
      ? raw.selectedDieId
      : null;

  const allDieIds = [
    ...hand.map((die) => die.id),
    ...slots.filter((slot) => slot.die).map((slot) => slot.die.id),
  ];
  const minimumNextDieId = Math.max(
    1,
    ...allDieIds.map((id) => id + 1),
  );
  const nextDieId =
    isInt(raw.nextDieId, minimumNextDieId, 1000000000)
      ? raw.nextDieId
      : minimumNextDieId;

  const state = {
    seed: raw.seed,
    rngState: isInt(raw.rngState, 0, 4294967295) ? raw.rngState : raw.seed,
    mode: raw.mode,
    dailyVariant:
      raw.mode === "daily" ? getDailyVariant(raw.dailyVariant).id : null,
    nextDieId,
    machineIndex,
    machine: {
      id: def.id,
      name: def.name,
      tag: def.tag,
      intro: def.intro,
      palette: def.palette,
      target,
      turns: def.turns,
      turnsLeft,
      charge,
      clears: isInt(raw.machine.clears, 0, 1000000) ? raw.machine.clears : 0,
      fault: def.fault,
      faultEvery: effectiveFaultEvery,
      faultGuardUsed: raw.machine.faultGuardUsed === true,
      firstClearUsed: raw.machine.firstClearUsed === true,
      feverGranted: raw.machine.feverGranted === true,
      bonusSlotsHit: isInt(raw.machine.bonusSlotsHit, 0, 1000)
        ? raw.machine.bonusSlotsHit
        : 0,
      boss: Boolean(def.boss),
      mods: { ...(def.mods ?? {}) },
      locks: Object.fromEntries(
        Object.entries(def.locks ?? {}).map(([index, clears]) => [
          index,
          Math.max(0, clears - (raw.lockpick === true ? 1 : 0)),
        ]),
      ),
      slots,
    },
    hand,
    selectedDieId,
    turn: isInt(raw.turn, 1, 1000000) ? raw.turn : 1,
    rerollsLeft: isInt(raw.rerollsLeft, 0, 10) ? raw.rerollsLeft : 1,
    runScore: isInt(raw.runScore, 0, 100000000) ? raw.runScore : 0,
    clearedMachines,
    upgrades,
    bonusDice: isInt(raw.bonusDice, 0, 2) ? raw.bonusDice : 0,
    bonusRerolls: isInt(raw.bonusRerolls, 0, 2) ? raw.bonusRerolls : 0,
    bonusTurns: isInt(raw.bonusTurns, 0, 2) ? raw.bonusTurns : 0,
    headStart: isInt(raw.headStart, 0, 16) ? raw.headStart : 0,
    lineBonus: isInt(raw.lineBonus, 0, 6) ? raw.lineBonus : 0,
    wildPerTurn: raw.wildPerTurn === true,
    comboPlus: isInt(raw.comboPlus, 0, 1) ? raw.comboPlus : 0,
    faultGuard: raw.faultGuard === true,
    keepOneDie: raw.keepOneDie === true,
    firstLine: raw.firstLine === true,
    startingWild: raw.startingWild === true,
    machineBonus: isInt(raw.machineBonus, 0, 12) ? raw.machineBonus : 0,
    doubleTap: raw.doubleTap === true,
    lockpick: raw.lockpick === true,
    fever: raw.fever === true,
    coupon: raw.coupon === true,
    lastClearScore: isInt(raw.lastClearScore, 0, 100000000)
      ? raw.lastClearScore
      : null,
    status: raw.status,
    upgradeChoices,
    lastEvents: [],
    storageVersion: STORAGE_VERSION,
  };

  if (state.machine.charge >= state.machine.target && state.status === "playing") {
    return { ok: false, reason: "playing-over-target" };
  }
  return { ok: true, state };
}

export function loadSavedRun() {
  const rawText = readString(STORE.run, "");
  if (!rawText) return null;
  let raw;
  try {
    raw = JSON.parse(rawText);
  } catch {
    lastLoadWarning = "invalid-json";
    writeJson(STORE.corrupt, {
      at: new Date().toISOString(),
      reason: "invalid-json",
      raw: rawText.slice(0, 20000),
    });
    removeKey(STORE.run);
    return null;
  }
  const result = normalizeRun(raw);
  if (!result.ok) {
    lastLoadWarning = result.reason;
    writeJson(STORE.corrupt, {
      at: new Date().toISOString(),
      reason: result.reason,
      raw: JSON.stringify(raw).slice(0, 20000),
    });
    removeKey(STORE.run);
    return null;
  }
  writeJson(STORE.run, result.state);
  return result.state;
}

export function saveRunState(state) {
  if (!state) return false;
  if (state.status === "runClear" || state.status === "failed") {
    removeKey(STORE.run);
    return true;
  }
  state.storageVersion = STORAGE_VERSION;
  return writeJson(STORE.run, state);
}

export function clearSavedRun() {
  return removeKey(STORE.run);
}

export function loadSettings() {
  const raw = readJson(STORE.settings);
  if (isObject(raw)) {
    return {
      soundOn: raw.soundOn !== false,
      reducedMotion: raw.reducedMotion === true,
      tutorialSeen: raw.tutorialSeen === true,
      hapticsOn: raw.hapticsOn === true,
    };
  }
  const settings = {
    soundOn: readString(STORE.legacySound, "on") !== "off",
    reducedMotion: false,
    tutorialSeen: readString(STORE.legacyTutorial, "no") === "yes",
    hapticsOn: false,
  };
  writeJson(STORE.settings, settings);
  return settings;
}

export function saveSettings(settings) {
  return writeJson(STORE.settings, {
    soundOn: settings.soundOn !== false,
    reducedMotion: settings.reducedMotion === true,
    tutorialSeen: settings.tutorialSeen === true,
    hapticsOn: settings.hapticsOn === true,
  });
}

export function readRecords() {
  return {
    best: readNumber(STORE.best, 0),
    runs: readNumber(STORE.runs, 0),
    daily: readJson(STORE.daily),
  };
}

export function writeRecords({ best, runs, daily }) {
  if (Number.isFinite(best)) writeString(STORE.best, Math.max(0, Math.floor(best)));
  if (Number.isFinite(runs)) writeString(STORE.runs, Math.max(0, Math.floor(runs)));
  if (daily && typeof daily === "object") writeJson(STORE.daily, daily);
}

export function readHistory() {
  const raw = readJson(STORE.history);
  if (!Array.isArray(raw)) return [];
  return raw
    .filter(isObject)
    .map((entry) => ({
      date:
        typeof entry.date === "string" && /^\d{4}-\d{2}-\d{2}$/.test(entry.date)
          ? entry.date
          : "",
      mode: entry.mode === "daily" ? "daily" : "free",
      variant: typeof entry.variant === "string" ? entry.variant : null,
      score: isInt(entry.score, 0, 100000000) ? entry.score : 0,
      cleared: isInt(entry.cleared, 0, MACHINE_DEFS.length) ? entry.cleared : 0,
      total: MACHINE_DEFS.length,
      rank: ["S", "A", "B", "C"].includes(entry.rank) ? entry.rank : "C",
      outcome: entry.outcome === "failed" ? "failed" : "runClear",
      seed: isInt(entry.seed, 0, 4294967295) ? entry.seed : 0,
    }))
    .filter((entry) => entry.date)
    .slice(0, 12);
}

export function recordHistory(entry) {
  const history = readHistory();
  history.unshift(entry);
  return writeJson(STORE.history, history.slice(0, 12));
}

export const DEFAULT_ACHIEVEMENT_STATS = {
  runs: 0,
  wins: 0,
  bestRank: "C",
  bestCleared: 0,
  totalMachines: 0,
  toolsMax: 0,
  dailyVariants: [],
};

export function readAchievementStats() {
  const raw = readJson(STORE.achievements);
  if (!isObject(raw)) return { ...DEFAULT_ACHIEVEMENT_STATS };
  const ranks = ["S", "A", "B", "C"];
  return {
    runs: isInt(raw.runs, 0, 1000000) ? raw.runs : 0,
    wins: isInt(raw.wins, 0, 1000000) ? raw.wins : 0,
    bestRank: ranks.includes(raw.bestRank) ? raw.bestRank : "C",
    bestCleared: isInt(raw.bestCleared, 0, MACHINE_DEFS.length)
      ? raw.bestCleared
      : 0,
    totalMachines: isInt(raw.totalMachines, 0, 100000000)
      ? raw.totalMachines
      : 0,
    toolsMax: isInt(raw.toolsMax, 0, 64) ? raw.toolsMax : 0,
    dailyVariants: Array.isArray(raw.dailyVariants)
      ? [...new Set(raw.dailyVariants.filter((id) => ["morning", "afternoon", "night"].includes(id)))]
      : [],
  };
}

export function saveAchievementStats(stats) {
  return writeJson(STORE.achievements, {
    ...DEFAULT_ACHIEVEMENT_STATS,
    ...stats,
  });
}

export function clearAllData() {
  const storage = safeStorage();
  if (!storage) return 0;
  let removed = 0;
  const keys = [];
  for (let index = 0; index < storage.length; index += 1) {
    const key = storage.key(index);
    if (key?.startsWith("dice-patch-shop:")) keys.push(key);
  }
  for (const key of keys) {
    try {
      storage.removeItem(key);
      removed += 1;
    } catch {
      // Continue removing the remaining keys.
    }
  }
  return removed;
}

export function getStorageInfo() {
  const storage = safeStorage();
  if (!storage) {
    return { supported: false, keys: 0, bytes: 0 };
  }
  let keys = 0;
  let bytes = 0;
  for (let index = 0; index < storage.length; index += 1) {
    const key = storage.key(index);
    if (!key?.startsWith("dice-patch-shop:")) continue;
    keys += 1;
    bytes += key.length + (storage.getItem(key)?.length ?? 0);
  }
  return { supported: true, keys, bytes };
}

export function createBackup() {
  const run = loadSavedRun();
  return JSON.stringify(
    {
      app: "dice-patch-shop",
      storageVersion: STORAGE_VERSION,
      exportedAt: new Date().toISOString(),
      settings: loadSettings(),
      records: readRecords(),
      history: readHistory(),
      achievements: readAchievementStats(),
      run,
    },
    null,
    2,
  );
}

export function importBackup(text) {
  let data;
  try {
    data = JSON.parse(text);
  } catch {
    return { ok: false, reason: "invalid-json" };
  }
  if (!isObject(data) || data.app !== "dice-patch-shop") {
    return { ok: false, reason: "wrong-app" };
  }
  if (isObject(data.settings)) {
    saveSettings(data.settings);
  }
  if (isObject(data.records)) {
    writeRecords(data.records);
  }
  if (Array.isArray(data.history)) {
    writeJson(STORE.history, data.history.slice(0, 12));
  }
  if (isObject(data.achievements)) {
    saveAchievementStats(data.achievements);
  }
  let importedRun = false;
  if (isObject(data.run)) {
    const normalized = normalizeRun(data.run);
    if (normalized.ok) {
      writeJson(STORE.run, normalized.state);
      importedRun = true;
    }
  }
  return { ok: true, importedRun };
}
