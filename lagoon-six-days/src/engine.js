/**
 * 礁湖六日 / Lagoon in Six Tides
 *
 * Pure tide and habitat rules. No DOM, Canvas, timer, or browser APIs.
 * A "plan" is six whole-number tide heights, one for each day.
 */

export const DAYS = 6;
export const MIN_TIDE = 0;
export const MAX_TIDE = 5;
export const SAVE_VERSION = 2;
export const DAILY_KEEP = 60;

export const SPECIES = {
  barnacle: {
    name: "藤壶",
    latin: "Balanus",
    tone: "shell",
    note: "滤食的甲壳小客，喜欢被潮水按时拜访。",
  },
  anemone: {
    name: "海葵",
    latin: "Actinia",
    tone: "coral",
    note: "触手在水里才舒展，长旱会让它合拢。",
  },
  limpet: {
    name: "帽贝",
    latin: "Patella",
    tone: "sand",
    note: "紧贴礁石，需要一段干爽的退潮时光。",
  },
  starfish: {
    name: "海星",
    latin: "Asterias",
    tone: "coral",
    note: "缓步的捕食者，怕连续缺氧，也怕一直晾着。",
  },
  hermit: {
    name: "寄居蟹",
    latin: "Pagurus",
    tone: "ink",
    note: "背着旧壳巡游，喜欢潮间的小水洼。",
  },
  isopod: {
    name: "潮虫",
    latin: "Ligia",
    tone: "sand",
    note: "高处的清道夫，太久的浸泡会让它疲惫。",
  },
  wrack: {
    name: "墨角藻",
    latin: "Fucus",
    tone: "sea",
    note: "潮水退去时仍会留住水分的褐色海藻。",
  },
  urchin: {
    name: "海胆",
    latin: "Echinus",
    tone: "ink",
    note: "藏在低处的石缝里，需要稳定的水。",
  },
  winkle: {
    name: "滨螺",
    latin: "Littorina",
    tone: "shell",
    note: "能忍受短暂的干燥，但不能一直暴露。",
  },
  goby: {
    name: "虾虎鱼",
    latin: "Gobius",
    tone: "sea",
    note: "小型底栖鱼，退潮时只能躲进残余水洼。",
  },
};

export function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

export function clampTide(value) {
  return clamp(Math.round(Number(value) || 0), MIN_TIDE, MAX_TIDE);
}

export function normalizePlan(input, fallback = [2, 3, 4, 3, 2, 3]) {
  const source = Array.isArray(input) ? input : [];
  return Array.from({ length: DAYS }, (_, index) => {
    const value = source[index];
    return Number.isFinite(Number(value)) ? clampTide(value) : clampTide(fallback[index] ?? 2);
  });
}

export function planKey(plan) {
  return normalizePlan(plan).join("");
}

export function tideAt(plan, day) {
  return normalizePlan(plan)[clamp(day, 0, DAYS - 1)];
}

export function withTide(plan, day, value) {
  const next = normalizePlan(plan);
  next[clamp(day, 0, DAYS - 1)] = clampTide(value);
  return next;
}

/**
 * Some levels pin one or more days to a storm tide. Pinned days are not
 * player choices, so every entry point has to put them back after loading a
 * draft or a hand-edited save.
 */
export function applyLocks(level, plan) {
  const next = normalizePlan(plan, level?.start ?? [2, 3, 4, 3, 2, 3]);
  const locked = Array.isArray(level?.locked) ? level.locked : [];
  for (let day = 0; day < DAYS; day += 1) {
    if (locked[day] !== undefined && locked[day] !== null) {
      next[day] = clampTide(locked[day]);
    }
  }
  return next;
}

export function isDayLocked(level, day) {
  const locked = Array.isArray(level?.locked) ? level.locked : [];
  return locked[day] !== undefined && locked[day] !== null;
}

/**
 * A resident can move between stone shelves during the week. A migration
 * entry applies from its day onward, inclusive.
 */
export function elevationAt(habitat, day) {
  let elevation = habitat.elevation;
  const migrations = Array.isArray(habitat.migrations) ? habitat.migrations : [];
  for (const migration of migrations) {
    if (day >= migration.day) elevation = migration.elevation;
  }
  return clampTide(elevation);
}

/**
 * A basin becomes wet whenever the tide reaches its rim. A shaded basin can
 * retain one or two extra damp days after the last submergence.
 */
export function retentionPattern(plan, habitat) {
  const tides = normalizePlan(plan);
  const retention = clamp(Math.round(Number(habitat.retention) || 0), 0, 2);
  let dampDays = 0;
  return tides.map((tide, day) => {
    const elevation = elevationAt(habitat, day);
    if (tide >= elevation) {
      dampDays = retention;
      return true;
    }
    if (dampDays > 0) {
      dampDays -= 1;
      return true;
    }
    return false;
  });
}

export function patternStats(pattern) {
  const wet = pattern.map(Boolean);
  let wetCount = 0;
  let dryCount = 0;
  let current = wet[0] ? "wet" : "dry";
  let run = 0;
  let maxWetRun = 0;
  let maxDryRun = 0;
  for (const value of wet) {
    if (value) wetCount += 1;
    else dryCount += 1;
    const kind = value ? "wet" : "dry";
    if (kind === current) {
      run += 1;
    } else {
      current = kind;
      run = 1;
    }
    if (kind === "wet") maxWetRun = Math.max(maxWetRun, run);
    else maxDryRun = Math.max(maxDryRun, run);
  }
  return {
    wet,
    wetCount,
    dryCount,
    maxWetRun,
    maxDryRun,
    first: wet[0] ? "wet" : "dry",
    final: wet[wet.length - 1] ? "wet" : "dry",
  };
}

function passesRequirement(pattern, need = {}) {
  const stats = patternStats(pattern);
  if (Number.isFinite(need.minWet) && stats.wetCount < need.minWet) return false;
  if (Number.isFinite(need.maxWet) && stats.wetCount > need.maxWet) return false;
  if (Number.isFinite(need.minDry) && stats.dryCount < need.minDry) return false;
  if (Number.isFinite(need.maxDry) && stats.dryCount > need.maxDry) return false;
  if (Number.isFinite(need.maxDryRun) && stats.maxDryRun > need.maxDryRun) return false;
  if (Number.isFinite(need.maxWetRun) && stats.maxWetRun > need.maxWetRun) return false;
  if (need.final && stats.final !== need.final) return false;
  if (need.first && stats.first !== need.first) return false;
  return true;
}

export function speciesState(plan, habitat) {
  const pattern = retentionPattern(plan, habitat);
  const stats = patternStats(pattern);
  const alive = passesRequirement(pattern, habitat.need);
  const ideal = habitat.ideal || {};
  const thriving = alive && passesRequirement(pattern, ideal);
  return {
    ...stats,
    alive,
    thriving,
    idle: thriving ? "thriving" : alive ? "alive" : "warning",
  };
}

export function starsFor(alive, thriving, total) {
  if (!alive || total <= 0) return 0;
  let stars = 1;
  if (thriving >= Math.ceil(total / 2)) stars += 1;
  if (thriving >= total) stars += 1;
  return stars;
}

export function evaluateLevel(level, plan) {
  const tides = normalizePlan(plan, level.start ?? [2, 3, 4, 3, 2, 3]);
  const patterns = level.habitats.map((habitat) => retentionPattern(tides, habitat));
  const habitats = level.habitats.map((habitat, index) => {
    const state = speciesState(tides, habitat);
    let together = null;
    let bondOk = true;
    if (habitat.bond) {
      const partnerIndex = level.habitats.findIndex((entry) => entry.species === habitat.bond.with);
      if (partnerIndex < 0) {
        bondOk = false;
      } else {
        const partnerPattern = patterns[partnerIndex];
        together = patterns[index].reduce(
          (count, wet, day) => count + (wet && partnerPattern[day] ? 1 : 0),
          0,
        );
        if (Number.isFinite(habitat.bond.minTogether) && together < habitat.bond.minTogether) bondOk = false;
        if (Number.isFinite(habitat.bond.maxTogether) && together > habitat.bond.maxTogether) bondOk = false;
      }
    }
    return {
      ...habitat,
      ...state,
      together,
      bondOk,
      alive: state.alive && bondOk,
      thriving: state.thriving && bondOk,
      idle: !(state.alive && bondOk) ? "warning" : state.thriving && bondOk ? "thriving" : "alive",
    };
  });
  const aliveCount = habitats.filter((habitat) => habitat.alive).length;
  const thrivingCount = habitats.filter((habitat) => habitat.thriving).length;
  const allAlive = aliveCount === habitats.length;
  return {
    plan: tides,
    habitats,
    aliveCount,
    thrivingCount,
    allAlive,
    allThriving: thrivingCount === habitats.length,
    stars: starsFor(aliveCount === habitats.length, thrivingCount, habitats.length),
  };
}

export function bondText(bond) {
  if (!bond) return "";
  const partner = SPECIES[bond.with]?.name ?? bond.with;
  if (Number.isFinite(bond.minTogether)) return `与${partner}同湿 ≥${bond.minTogether} 天`;
  if (Number.isFinite(bond.maxTogether)) return `与${partner}同湿 ≤${bond.maxTogether} 天`;
  return "";
}

export function requirementText(need = {}) {
  const parts = [];
  if (Number.isFinite(need.minWet) && Number.isFinite(need.maxWet)) {
    parts.push(need.minWet === need.maxWet ? `浸水 ${need.minWet} 天` : `浸水 ${need.minWet}–${need.maxWet} 天`);
  } else if (Number.isFinite(need.minWet)) {
    parts.push(`浸水 ≥${need.minWet} 天`);
  } else if (Number.isFinite(need.maxWet)) {
    parts.push(`最多浸水 ${need.maxWet} 天`);
  }
  if (Number.isFinite(need.minDry) && Number.isFinite(need.maxDry)) {
    parts.push(need.minDry === need.maxDry ? `晾干 ${need.minDry} 天` : `晾干 ${need.minDry}–${need.maxDry} 天`);
  } else if (Number.isFinite(need.minDry)) {
    parts.push(`晾干 ≥${need.minDry} 天`);
  } else if (Number.isFinite(need.maxDry)) {
    parts.push(`最多晾干 ${need.maxDry} 天`);
  }
  if (Number.isFinite(need.maxDryRun)) {
    parts.push(need.maxDryRun <= 1 ? "不可连续 2 天干" : `连干不超过 ${need.maxDryRun} 天`);
  }
  if (Number.isFinite(need.maxWetRun)) {
    parts.push(need.maxWetRun <= 1 ? "不可连续 2 天湿" : `连湿不超过 ${need.maxWetRun} 天`);
  }
  if (need.final === "wet") parts.push("末日浸水");
  if (need.final === "dry") parts.push("末日晾干");
  if (need.first === "wet") parts.push("首日浸水");
  if (need.first === "dry") parts.push("首日晾干");
  return parts;
}

export function idealText(species) {
  const parts = requirementText(species.ideal || {});
  return parts.length ? parts.join(" · ") : "没有额外偏好";
}

export function eachPlan(visitor, options = {}) {
  const min = clampTide(options.min ?? MIN_TIDE);
  const max = clampTide(options.max ?? MAX_TIDE);
  const locked = Array.isArray(options.locked) ? options.locked : [];
  const plan = [];
  function visit(day) {
    if (day === DAYS) {
      return visitor(plan.slice());
    }
    for (let tide = min; tide <= max; tide += 1) {
      if (locked[day] !== undefined && locked[day] !== null && tide !== clampTide(locked[day])) {
        continue;
      }
      plan.push(tide);
      if (visit(day + 1) === true) return true;
      plan.pop();
    }
    return false;
  }
  return visit(0);
}

export function countPlans(level, options = {}) {
  let total = 0;
  let allAlive = 0;
  let threeStars = 0;
  const examples = [];
  eachPlan((plan) => {
    const result = evaluateLevel(level, plan);
    total += 1;
    if (result.allAlive) {
      allAlive += 1;
      if (result.stars === 3) {
        threeStars += 1;
        if (examples.length < 5) examples.push(plan);
      }
    }
  }, { ...options, locked: options.locked ?? level.locked });
  return { total, allAlive, threeStars, examples };
}

export function findSolution(level, options = {}) {
  const requireThree = options.threeStars !== false;
  let found = null;
  eachPlan((plan) => {
    const result = evaluateLevel(level, plan);
    if (result.allAlive && (!requireThree || result.stars === 3)) {
      found = plan;
      return true;
    }
    return false;
  }, { ...options, locked: options.locked ?? level.locked });
  return found;
}

const solutionCache = new Map();

export function solutionFor(level) {
  const key = level.id || level.title || "level";
  if (!solutionCache.has(key)) {
    const target = Array.isArray(level.target) ? applyLocks(level, level.target) : null;
    const targetResult = target ? evaluateLevel(level, target) : null;
    solutionCache.set(
      key,
      target && targetResult?.stars === 3 ? target : findSolution(level, { threeStars: true }),
    );
  }
  return solutionCache.get(key)?.slice() ?? null;
}

export function hintFor(level, plan) {
  const solution = solutionFor(level);
  if (!solution) return null;
  const current = normalizePlan(plan);
  const day = current.findIndex((value, index) => value !== solution[index]);
  if (day === -1) return null;
  return { day, tide: solution[day], solution };
}

export function starsString(stars) {
  return "★".repeat(stars) + "☆".repeat(Math.max(0, 3 - stars));
}

function makeRng(seed) {
  let state = seed >>> 0;
  return () => {
    state ^= state << 13;
    state ^= state >>> 17;
    state ^= state << 5;
    return (state >>> 0) / 4294967296;
  };
}

function hashDate(dateKey) {
  let hash = 2166136261;
  for (const char of String(dateKey)) {
    hash ^= char.charCodeAt(0);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

const DAILY_NAMES = [
  "雾里的潮线",
  "退潮后的石阶",
  "月光水洼",
  "海风翻页",
  "小满潮",
  "背阴的池",
  "礁石上的午后",
  "慢潮",
  "落水线",
  "盐雾日",
];

/**
 * A daily pool is generated around a guaranteed target plan. Requirements are
 * derived from that plan, so the returned pool always has a 3-star solution.
 */
export function dailyLevel(dateKey = "2026-11-28") {
  const seed = hashDate(dateKey);
  const rng = makeRng(seed);
  const names = Object.keys(SPECIES);
  const target = Array.from({ length: DAYS }, () => 1 + Math.floor(rng() * 5));
  const chosen = [];
  while (chosen.length < 5) {
    const name = names[Math.floor(rng() * names.length)];
    if (!chosen.includes(name)) chosen.push(name);
  }
  const usedElevations = new Set();
  const habitats = chosen.map((species, index) => {
    let elevation = 1 + Math.floor(rng() * 5);
    while (usedElevations.has(elevation) && usedElevations.size < 5) {
      elevation = 1 + Math.floor(rng() * 5);
    }
    usedElevations.add(elevation);
    const retention = rng() < 0.28 ? 1 : 0;
    const pattern = retentionPattern(target, { elevation, retention });
    const stats = patternStats(pattern);
    const need = {
      minWet: Math.max(0, stats.wetCount - 1),
      maxWet: Math.min(DAYS, stats.wetCount + 1),
    };
    if (index % 2 === 0) need.final = stats.final;
    if (stats.maxDryRun >= 3) need.maxDryRun = Math.max(3, stats.maxDryRun);
    return {
      species,
      elevation,
      retention,
      need,
      ideal: {
        minWet: stats.wetCount,
        maxWet: stats.wetCount,
        final: stats.final,
      },
    };
  });
  return {
    id: `daily-${dateKey}`,
    title: DAILY_NAMES[seed % DAILY_NAMES.length],
    subtitle: "今日潮池",
    daily: true,
    dateKey,
    target,
    start: [2, 3, 4, 2, 3, 2],
    habitats,
  };
}

export function sanitizeProgress(raw, levels = []) {
  const ids = new Set(levels.map((level) => level.id));
  const safe = {
    version: SAVE_VERSION,
    unlocked: 1,
    stars: {},
    completed: {},
    plans: {},
    daily: {},
    sound: true,
    tutorialSeen: false,
    discovered: [],
    badges: [],
  };
  if (!raw || typeof raw !== "object") return safe;
  const unlocked = Number(raw.unlocked);
  safe.unlocked = clamp(Number.isFinite(unlocked) ? Math.trunc(unlocked) : 1, 1, Math.max(1, levels.length));
  if (raw.stars && typeof raw.stars === "object") {
    for (const [id, value] of Object.entries(raw.stars)) {
      if (ids.has(id)) safe.stars[id] = clamp(Math.trunc(Number(value) || 0), 0, 3);
    }
  }
  if (raw.completed && typeof raw.completed === "object") {
    for (const id of Object.keys(raw.completed)) {
      if (ids.has(id)) safe.completed[id] = true;
    }
  }
  if (raw.plans && typeof raw.plans === "object") {
    for (const id of ids) {
      if (Array.isArray(raw.plans[id])) {
        const level = levels.find((entry) => entry.id === id);
        safe.plans[id] = applyLocks(level, raw.plans[id]);
      }
    }
  }
  if (raw.daily && typeof raw.daily === "object") {
    for (const [date, entry] of Object.entries(raw.daily)) {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !entry || typeof entry !== "object") continue;
      safe.daily[date] = {
        stars: clamp(Math.trunc(Number(entry.stars) || 0), 0, 3),
        plan: normalizePlan(entry.plan ?? []),
      };
    }
    const keys = Object.keys(safe.daily).sort().slice(-DAILY_KEEP);
    safe.daily = Object.fromEntries(keys.map((key) => [key, safe.daily[key]]));
  }
  safe.sound = raw.sound !== false;
  safe.tutorialSeen = raw.tutorialSeen === true;

  const discovered = new Set();
  if (Array.isArray(raw.discovered)) {
    for (const species of raw.discovered) {
      if (Object.hasOwn(SPECIES, species)) discovered.add(species);
    }
  }
  for (const level of levels) {
    if (!safe.completed[level.id]) continue;
    for (const habitat of level.habitats) discovered.add(habitat.species);
  }
  safe.discovered = [...discovered];

  if (Array.isArray(raw.badges)) {
    safe.badges = [
      ...new Set(
        raw.badges.filter(
          (badge) => typeof badge === "string" && badge.length > 0 && badge.length <= 40,
        ),
      ),
    ].slice(0, 64);
  }
  return safe;
}
