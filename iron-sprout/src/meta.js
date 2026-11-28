import { createGame, resourceCap } from "./engine.js?v=21";
import { CONTRACTS, CONTRACT_ORDER, UNLOCKS } from "./content.js?v=21";
import { WORLD_SEED } from "./world.js?v=21";

export const META_KEY = "iron-sprout.meta.v1";

function safeInt(value, fallback = 0, min = 0, max = 1000000) {
  const number = Number(value);
  if (!Number.isFinite(number)) return fallback;
  return Math.min(max, Math.max(min, Math.floor(number)));
}

function hashText(text) {
  let value = 2166136261;
  for (let index = 0; index < text.length; index += 1) {
    value ^= text.charCodeAt(index);
    value = Math.imul(value, 16777619);
  }
  return value >>> 0;
}

export function dayKey(date = new Date()) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function dailyChallenge(key = dayKey()) {
  const hash = hashText(`iron-sprout-daily:${key}`);
  const contract = CONTRACT_ORDER[hash % CONTRACT_ORDER.length];
  return {
    day: key,
    contract,
    seed: (hash ^ 0x9e3779b9) >>> 0,
  };
}

export function unlockedIds(gear) {
  return UNLOCKS.filter((unlock) => gear >= unlock.threshold).map((unlock) => unlock.id);
}

export function createMeta() {
  return {
    version: 1,
    gear: 0,
    selectedContract: "harvest",
    unlocked: [],
    contractWins: { harvest: 0, defense: 0, engineering: 0 },
    records: { runs: 0, victories: 0, bestTime: null },
    dailyDay: "",
    dailyCompleted: false,
  };
}

export function normalizeMeta(raw) {
  const base = createMeta();
  if (!raw || typeof raw !== "object") return base;
  const gear = safeInt(raw.gear, 0, 0, 999);
  const selectedContract = CONTRACTS[raw.selectedContract] ? raw.selectedContract : "harvest";
  const contractWins = {};
  for (const id of CONTRACT_ORDER) contractWins[id] = safeInt(raw.contractWins?.[id], 0, 0, 9999);
  const bestTime = Number(raw.records?.bestTime);
  return {
    version: 1,
    gear,
    selectedContract,
    unlocked: unlockedIds(gear),
    contractWins,
    records: {
      runs: safeInt(raw.records?.runs, 0, 0, 999999),
      victories: safeInt(raw.records?.victories, 0, 0, 999999),
      bestTime: Number.isFinite(bestTime) && bestTime > 0 ? bestTime : null,
    },
    dailyDay: typeof raw.dailyDay === "string" ? raw.dailyDay : "",
    dailyCompleted: Boolean(raw.dailyCompleted),
  };
}

export function contractValue(game, contractId = game.contract) {
  if (!CONTRACTS[contractId]) return 0;
  const metric = CONTRACTS[contractId].metric;
  return safeInt(game.stats?.[metric], 0);
}

export function contractProgress(game, contractId = game.contract) {
  if (!CONTRACTS[contractId]) return 0;
  return Math.min(1, contractValue(game, contractId) / CONTRACTS[contractId].goal);
}

export function applyMetaPerks(meta, game) {
  const unlocked = new Set(unlockedIds(meta.gear));
  if (unlocked.has("scout") && game.resources.cell < resourceCap(game)) {
    game.resources.cell += 1;
  }
  if (unlocked.has("engineer")) {
    if (game.resources.bolt < resourceCap(game)) game.resources.bolt += 1;
    if (game.resources.fiber < resourceCap(game)) game.resources.fiber += 1;
  }
  if (unlocked.has("warden")) game.coreArmor = 1;
  return game;
}

export function startRun(meta, { contract = null, daily = false, seed = null, date = new Date() } = {}) {
  const challenge = dailyChallenge(dayKey(date));
  const contractId = daily
    ? challenge.contract
    : CONTRACTS[contract] ? contract : meta.selectedContract;
  const runSeed = seed === null ? (daily ? challenge.seed : WORLD_SEED) : seed >>> 0;
  const game = createGame(runSeed);
  game.contract = contractId;
  game.runMode = daily ? "daily" : "standard";
  if (!daily) meta.selectedContract = contractId;
  if (daily) {
    const sameDay = meta.dailyDay === challenge.day;
    meta.dailyDay = challenge.day;
    if (!sameDay) meta.dailyCompleted = false;
  }
  meta.records.runs += 1;
  applyMetaPerks(meta, game);
  return game;
}

export function settleMeta(meta, game) {
  const completed = [];
  const unlocked = [];
  let gearEarned = 0;
  if (game.contract && !game.contractRewarded && contractProgress(game) >= 1) {
    const contract = CONTRACTS[game.contract];
    const dailyAlreadyCompleted = game.runMode === "daily" && meta.dailyDay === dayKey() && meta.dailyCompleted;
    const before = unlockedIds(meta.gear).join(",");
    game.contractRewarded = true;
    meta.contractWins[game.contract] += 1;
    if (!dailyAlreadyCompleted) {
      meta.gear += contract.reward;
      meta.unlocked = unlockedIds(meta.gear);
      const afterIds = new Set(meta.unlocked);
      for (const id of afterIds) {
        if (!before.split(",").includes(id)) unlocked.push(id);
      }
      gearEarned = contract.reward;
      completed.push(game.contract);
    }
    if (game.runMode === "daily" && meta.dailyDay === dayKey()) meta.dailyCompleted = true;
  }
  if (!game.runRecorded && (game.outcome === "victory" || game.outcome === "defeat")) {
    game.runRecorded = true;
    if (game.outcome === "victory") {
      meta.records.victories += 1;
      const elapsed = Number(game.elapsed) || 0;
      if (!meta.records.bestTime || elapsed < meta.records.bestTime) meta.records.bestTime = elapsed;
    }
  }
  return { completed, unlocked, gearEarned };
}
