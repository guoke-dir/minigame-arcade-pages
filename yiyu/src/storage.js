import { LEVELS } from "./levels.js";

export const SAVE_KEY = "yiyu-save-v1";
export const SAVE_CODE_PREFIX = "YY1.";

export function defaultSave() {
  return {
    version: 1,
    tutorialSeen: false,
    settings: {
      sound: true,
      motion: true,
    },
    levels: {},
    daily: {
      date: null,
      bestScore: 0,
      bestStars: 0,
      plays: 0,
    },
    endless: {
      bestScore: 0,
      bestStars: 0,
      plays: 0,
    },
    totals: {
      kicks: 0,
      lanterns: 0,
      perfects: 0,
      bestCombo: 0,
      clears: 0,
      misses: 0,
      runs: 0,
    },
    createdAt: new Date().toISOString(),
  };
}

function integer(value, fallback = 0) {
  const number = Number(value);
  return Number.isFinite(number) ? Math.max(0, Math.floor(number)) : fallback;
}

function safeString(value, fallback = "") {
  return typeof value === "string" ? value.slice(0, 80) : fallback;
}

function todayKey() {
  const date = new Date();
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function sanitizeLevelEntry(entry) {
  const source = entry && typeof entry === "object" ? entry : {};
  return {
    stars: Math.min(3, integer(source.stars)),
    bestScore: integer(source.bestScore),
    bestCombo: integer(source.bestCombo),
    clears: integer(source.clears),
  };
}

export function sanitizeSave(input) {
  const base = defaultSave();
  if (!input || typeof input !== "object") return base;
  const source = input;
  base.tutorialSeen = Boolean(source.tutorialSeen);
  if (source.settings && typeof source.settings === "object") {
    base.settings.sound = source.settings.sound !== false;
    base.settings.motion = source.settings.motion !== false;
  }
  if (source.levels && typeof source.levels === "object") {
    for (const level of LEVELS) {
      if (source.levels[level.id]) base.levels[level.id] = sanitizeLevelEntry(source.levels[level.id]);
    }
  }
  if (source.daily && typeof source.daily === "object") {
    base.daily.date = safeString(source.daily.date, null);
    base.daily.bestScore = integer(source.daily.bestScore);
    base.daily.bestStars = Math.min(3, integer(source.daily.bestStars));
    base.daily.plays = integer(source.daily.plays);
  }
  if (source.endless && typeof source.endless === "object") {
    base.endless.bestScore = integer(source.endless.bestScore);
    base.endless.bestStars = Math.min(3, integer(source.endless.bestStars));
    base.endless.plays = integer(source.endless.plays);
  }
  if (source.totals && typeof source.totals === "object") {
    for (const key of Object.keys(base.totals)) {
      base.totals[key] = integer(source.totals[key]);
    }
  }
  base.createdAt = safeString(source.createdAt, base.createdAt);
  return base;
}

export function loadSave(storage = globalThis.localStorage) {
  try {
    const raw = storage?.getItem(SAVE_KEY);
    if (!raw) return defaultSave();
    return sanitizeSave(JSON.parse(raw));
  } catch {
    return defaultSave();
  }
}

export function persistSave(save, storage = globalThis.localStorage) {
  try {
    storage?.setItem(SAVE_KEY, JSON.stringify(save));
    return true;
  } catch {
    return false;
  }
}

export function exportSave(save) {
  return `${SAVE_CODE_PREFIX}${btoa(JSON.stringify(sanitizeSave(save)))}`;
}

export function importSave(code) {
  if (typeof code !== "string" || code.length > 100000) {
    throw new Error("invalid save code");
  }
  const clean = code.trim().replace(/\s+/g, "");
  if (!clean.startsWith(SAVE_CODE_PREFIX)) {
    throw new Error("invalid save code");
  }
  let json;
  try {
    json = atob(clean.slice(SAVE_CODE_PREFIX.length));
  } catch {
    throw new Error("invalid save code");
  }
  try {
    return sanitizeSave(JSON.parse(json));
  } catch {
    throw new Error("invalid save code");
  }
}

export function totalStars(save) {
  return Object.values(save.levels).reduce((sum, entry) => sum + Math.min(3, integer(entry?.stars)), 0);
}

export function levelIndex(levelId) {
  return LEVELS.findIndex((level) => level.id === levelId);
}

export function levelEntry(save, levelId) {
  return save.levels[levelId] ?? { stars: 0, bestScore: 0, bestCombo: 0, clears: 0 };
}

export function isLevelUnlocked(save, levelId) {
  const index = levelIndex(levelId);
  if (index <= 0) return true;
  const previous = LEVELS[index - 1];
  return levelEntry(save, previous.id).stars > 0 || levelEntry(save, levelId).stars > 0;
}

export function nextLevel(levelId) {
  const index = levelIndex(levelId);
  return index >= 0 && index < LEVELS.length - 1 ? LEVELS[index + 1] : null;
}

export function recordRun(save, rally) {
  const result = rally.result ?? {};
  const updated = sanitizeSave(save);
  updated.totals.runs += 1;
  updated.totals.kicks += integer(rally.hits);
  updated.totals.lanterns += integer(rally.lanternHits);
  updated.totals.perfects += integer(rally.perfects);
  updated.totals.bestCombo = Math.max(updated.totals.bestCombo, integer(rally.bestCombo));
  updated.totals.misses += integer(rally.misses);
  if (result.status === "clear") updated.totals.clears += 1;

  if (rally.mode === "story") {
    const previous = levelEntry(updated, rally.levelId);
    updated.levels[rally.levelId] = {
      stars: Math.max(previous.stars, integer(result.stars)),
      bestScore: Math.max(previous.bestScore, integer(result.score)),
      bestCombo: Math.max(previous.bestCombo, integer(result.bestCombo)),
      clears: previous.clears + (result.status === "clear" ? 1 : 0),
    };
  } else if (rally.mode === "daily") {
    const today = todayKey();
    if (updated.daily.date !== today) {
      updated.daily.date = today;
      updated.daily.bestScore = 0;
      updated.daily.bestStars = 0;
      updated.daily.plays = 0;
    }
    updated.daily.bestScore = Math.max(updated.daily.bestScore, integer(result.score));
    updated.daily.bestStars = Math.max(updated.daily.bestStars, integer(result.stars));
    updated.daily.plays += 1;
  } else if (rally.mode === "endless") {
    updated.endless.bestScore = Math.max(updated.endless.bestScore, integer(result.score));
    updated.endless.bestStars = Math.max(updated.endless.bestStars, integer(result.stars));
    updated.endless.plays += 1;
  }
  return updated;
}

export function achievementList(save) {
  const totals = save.totals;
  const storyLevels = LEVELS.filter((level) => level.chapter !== "trial");
  const trialLevels = LEVELS.filter((level) => level.chapter === "trial");
  const allStoryClears = storyLevels.every((level) => levelEntry(save, level.id).stars > 0);
  const allTrialClears = trialLevels.every((level) => levelEntry(save, level.id).stars > 0);
  return [
    {
      id: "first-light",
      mark: "灯",
      name: "第一盏",
      note: "点亮一盏灯",
      unlocked: totals.lanterns >= 1,
    },
    {
      id: "ten-kicks",
      mark: "十",
      name: "一口气",
      note: "单局最高连踢达到十次",
      unlocked: totals.bestCombo >= 10,
    },
    {
      id: "perfect",
      mark: "中",
      name: "正中脚心",
      note: "累计二十次正中踢",
      unlocked: totals.perfects >= 20,
    },
    {
      id: "daily",
      mark: "签",
      name: "今日灯签",
      note: "完成一次每日灯阵",
      unlocked: save.daily.bestScore > 0,
    },
    {
      id: "touring",
      mark: "巡",
      name: "长街客",
      note: "完成一次长街巡演",
      unlocked: save.endless.plays > 0,
    },
    {
      id: "all",
      mark: "收",
      name: "收灯人",
      note: `点亮主线全部 ${storyLevels.length} 盏`,
      unlocked: allStoryClears,
    },
    {
      id: "trial",
      mark: "试",
      name: "灯阵客",
      note: `完成全部 ${trialLevels.length} 道试炼`,
      unlocked: allTrialClears,
    },
  ];
}
