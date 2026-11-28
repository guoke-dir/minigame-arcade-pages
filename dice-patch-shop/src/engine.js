/**
 * Dice Patch Shop - pure game rules.
 *
 * The engine owns no DOM and no timers. It only reads and mutates the
 * serialisable run state passed to it, which keeps the rules easy to test.
 */

export const GRID_SIZE = 3;

export const MACHINE_DEFS = [
  {
    id: "kettle",
    name: "云朵水壶",
    tag: "漏水",
    intro: "壶盖一直冒白气，先把补丁对齐。",
    target: 60,
    turns: 6,
    palette: "coral",
    fault: false,
    faultEvery: 2,
    tools: ["extra-turn", "extra-die", "line-bonus"],
    slots: [2, 0, 4, 0, 5, 0, 3, 0, 6],
  },
  {
    id: "radio",
    name: "星星收音机",
    tag: "串台",
    intro: "它只会播放昨天的天气，天线也歪了。",
    target: 78,
    turns: 5,
    palette: "mint",
    fault: false,
    faultEvery: 2,
    tools: ["extra-reroll", "wild-die", "head-start"],
    slots: [4, 0, 2, 0, 6, 0, 5, 0, 3],
  },
  {
    id: "fan",
    name: "月亮风扇",
    tag: "卡叶",
    intro: "每完成两次修补，就有一个格子换数字。",
    target: 96,
    turns: 5,
    palette: "lilac",
    fault: true,
    faultEvery: 2,
    tools: ["fault-guard", "extra-die", "line-bonus"],
    slots: [6, 0, 5, 0, 0, 0, 4, 0, 6],
  },
  {
    id: "clock",
    name: "天气钟",
    tag: "停摆",
    intro: "整座云岛的天气都卡在三点。修好它。",
    target: 114,
    turns: 6,
    palette: "gold",
    fault: true,
    faultEvery: 1,
    boss: true,
    tools: ["extra-turn", "wild-die", "fault-guard"],
    slots: [6, 0, 6, 0, 5, 0, 6, 0, 6],
  },
  {
    id: "mixer",
    name: "泡泡搅拌机",
    tag: "打结",
    intro: "搅拌棒缠住了云朵，每次整线都会抖一下。",
    target: 124,
    turns: 5,
    palette: "berry",
    fault: true,
    faultEvery: 2,
    tools: ["salvage", "extra-reroll", "line-bonus"],
    slots: [5, 0, 3, 0, 6, 0, 2, 0, 5],
  },
  {
    id: "lamp",
    name: "晨光台灯",
    tag: "接触不良",
    intro: "灯丝时亮时灭，空格会不停换需要点数。",
    target: 136,
    turns: 5,
    palette: "ocean",
    fault: true,
    faultEvery: 1,
    tools: ["fault-guard", "extra-turn", "wild-die"],
    slots: [3, 0, 4, 0, 6, 0, 4, 0, 3],
  },
  {
    id: "sewing",
    name: "彩虹缝纫机",
    tag: "断线",
    intro: "针脚一乱，补丁格就跟着换数字。慢一点，对好线。",
    target: 148,
    turns: 6,
    palette: "rose",
    fault: true,
    faultEvery: 2,
    tools: ["extra-die", "line-bonus", "head-start"],
    slots: [5, 0, 4, 0, 6, 0, 5, 0, 4],
  },
  {
    id: "gate",
    name: "云门总闸",
    tag: "过载",
    intro: "云街最后一台机器。每修好一条线，它都会重新洗牌。",
    target: 164,
    turns: 6,
    palette: "slate",
    fault: true,
    faultEvery: 1,
    boss: true,
    tools: ["fault-guard", "wild-die", "extra-turn"],
    slots: [6, 0, 5, 0, 6, 0, 5, 0, 6],
  },
  {
    id: "printer",
    name: "云纹打印机",
    tag: "卡纸",
    intro: "纸卷卡在双倍格里，修好它能多算一份。",
    target: 174,
    turns: 6,
    palette: "teal",
    fault: true,
    faultEvery: 2,
    mods: { 4: "bonus" },
    tools: ["line-bonus", "combo-bonus", "head-start"],
    slots: [4, 0, 6, 0, 5, 0, 3, 0, 5],
  },
  {
    id: "oven",
    name: "暖风烤箱",
    tag: "门闩卡住",
    intro: "中间的格子被门闩压住，先修好一条线再打开它。",
    target: 186,
    turns: 6,
    palette: "sand",
    fault: true,
    faultEvery: 1,
    locks: { 4: 1 },
    tools: ["lockpick", "extra-turn", "salvage"],
    slots: [6, 0, 4, 0, 6, 0, 3, 0, 4],
  },
  {
    id: "piano",
    name: "雨声钢琴",
    tag: "走音",
    intro: "两端的琴键会放大音符，吃到双倍格就能加速。",
    target: 198,
    turns: 6,
    palette: "indigo",
    fault: true,
    faultEvery: 1,
    mods: { 0: "bonus", 8: "bonus" },
    tools: ["combo-bonus", "line-bonus", "double-tap"],
    slots: [6, 0, 5, 0, 6, 0, 4, 0, 6],
  },
  {
    id: "beacon",
    name: "云海灯塔",
    tag: "断电",
    intro: "灯塔的核心被锁住了。先完成两次修补，才能碰到它。",
    target: 210,
    turns: 7,
    palette: "ember",
    fault: true,
    faultEvery: 1,
    boss: true,
    locks: { 4: 2 },
    tools: ["lockpick", "extra-turn", "coupon"],
    slots: [6, 0, 5, 0, 6, 0, 6, 0, 5],
  },
];

export const UPGRADE_DEFS = [
  {
    id: "extra-die",
    name: "多一颗骰子",
    desc: "每回合多掷 1 颗补丁骰。",
    max: 2,
    icon: "die",
  },
  {
    id: "extra-reroll",
    name: "多一次重掷",
    desc: "每回合可以多重掷 1 次。",
    max: 2,
    icon: "reroll",
  },
  {
    id: "extra-turn",
    name: "多一回合",
    desc: "之后的机器多 1 回合耐心。",
    max: 2,
    icon: "clock",
  },
  {
    id: "head-start",
    name: "预充能",
    desc: "每台机器开局 +8 修补值。",
    max: 2,
    icon: "bolt",
  },
  {
    id: "line-bonus",
    name: "顺线奖励",
    desc: "每次完成整线额外 +3 修补值。",
    max: 2,
    icon: "line",
  },
  {
    id: "wild-die",
    name: "万能补丁",
    desc: "每回合第 1 颗骰子可以当任意数字。",
    max: 1,
    icon: "star",
  },
  {
    id: "combo-bonus",
    name: "连锁修补",
    desc: "一次完成 2 条以上时，额外 +1 倍率。",
    max: 1,
    icon: "chain",
  },
  {
    id: "fault-guard",
    name: "防抖支架",
    desc: "每台机器第一次故障不会改格子。",
    max: 1,
    icon: "shield",
  },
  {
    id: "salvage",
    name: "余料回收",
    desc: "结束回合时，保留 1 颗点数最大的骰子。",
    max: 1,
    icon: "recycle",
  },
  {
    id: "first-line",
    name: "首线加急",
    desc: "每台机器第一次整线额外获得双倍修补值。",
    max: 1,
    icon: "spark",
  },
  {
    id: "spare-wild",
    name: "备用万能贴",
    desc: "每台机器开局多 1 颗万能补丁骰。",
    max: 1,
    icon: "star",
  },
  {
    id: "scrap-cash",
    name: "拆件回收",
    desc: "每修好一台机器，额外获得 12 修补值。",
    max: 1,
    icon: "coins",
  },
  {
    id: "double-tap",
    name: "双倍补丁",
    desc: "每次整线有 20% 几率再补一次，额外 +6。",
    max: 1,
    icon: "spark",
  },
  {
    id: "lockpick",
    name: "门闩撬棒",
    desc: "被锁住的格子提前一次整线打开。",
    max: 1,
    icon: "key",
  },
  {
    id: "fever",
    name: "加班咖啡",
    desc: "本局每台机器第一次整线后，额外获得 1 次重掷。",
    max: 1,
    icon: "clock",
  },
  {
    id: "coupon",
    name: "熟客券",
    desc: "结算时修补值 +10%，向上取整。",
    max: 1,
    icon: "coins",
  },
];

export const DAILY_VARIANTS = [
  {
    id: "morning",
    name: "早班",
    desc: "标准工单",
    turnDelta: 0,
    scoreMultiplier: 1,
    faultEvery: null,
    extraReroll: 0,
  },
  {
    id: "afternoon",
    name: "午班",
    desc: "少 1 回合耐心，修补值 +10%",
    turnDelta: -1,
    scoreMultiplier: 1.1,
    faultEvery: null,
    extraReroll: 0,
  },
  {
    id: "night",
    name: "晚班",
    desc: "每次整线都会故障，但多 1 次重掷",
    turnDelta: 0,
    scoreMultiplier: 1,
    faultEvery: 1,
    extraReroll: 1,
  },
];

const CORE_UPGRADES = new Set([
  "extra-die",
  "extra-turn",
  "head-start",
  "line-bonus",
  "wild-die",
]);

const LINE_META = [
  { kind: "row", index: 0, indexes: [0, 1, 2] },
  { kind: "row", index: 1, indexes: [3, 4, 5] },
  { kind: "row", index: 2, indexes: [6, 7, 8] },
  { kind: "col", index: 0, indexes: [0, 3, 6] },
  { kind: "col", index: 1, indexes: [1, 4, 7] },
  { kind: "col", index: 2, indexes: [2, 5, 8] },
];

function hashString(value) {
  let hash = 2166136261;
  for (let i = 0; i < value.length; i += 1) {
    hash ^= value.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

export function dailySeed(dateKey, variant = "morning") {
  return hashString(`dice-patch-shop:${variant}:${dateKey}`);
}

export function getDailyVariant(id) {
  return DAILY_VARIANTS.find((variant) => variant.id === id) ?? DAILY_VARIANTS[0];
}

export function dateKey(date = new Date()) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function normalizeSeed(seed) {
  if (typeof seed === "number" && Number.isFinite(seed)) {
    return seed >>> 0;
  }
  if (typeof seed === "string" && seed.length > 0) {
    return hashString(seed);
  }
  return 1;
}

function nextRandom(state) {
  let t = (state.rngState = (state.rngState + 0x6d2b79f5) >>> 0);
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

function randInt(state, min, max) {
  return min + Math.floor(nextRandom(state) * (max - min + 1));
}

function shuffle(state, values) {
  const copy = [...values];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = randInt(state, 0, i);
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function makeDie(state, wild = false) {
  return {
    id: state.nextDieId++,
    value: randInt(state, 1, 6),
    wild,
  };
}

function rollHand(state, kept = [], startingWild = 0) {
  const count = Math.max(0, 5 + state.bonusDice - kept.length);
  const fresh = Array.from({ length: count }, (_, index) =>
    makeDie(state, index < startingWild),
  );
  state.hand = [...kept, ...fresh];
  if (state.wildPerTurn && state.hand.length > 0) {
    state.hand[0].wild = true;
  }
}

function buildMachine(state, def) {
  const variant = getDailyVariant(state.dailyVariant);
  const daily = state.mode === "daily";
  return {
    id: def.id,
    name: def.name,
    tag: def.tag,
    intro: def.intro,
    palette: def.palette,
    target: def.target,
    turns: def.turns,
    turnsLeft:
      def.turns + state.bonusTurns + (daily ? variant.turnDelta : 0),
    charge: Math.min(state.headStart, def.target - 1),
    clears: 0,
    fault: def.fault,
    faultEvery:
      daily && variant.faultEvery ? variant.faultEvery : def.faultEvery ?? 2,
    faultGuardUsed: false,
    firstClearUsed: false,
    feverGranted: false,
    bonusSlotsHit: 0,
    boss: Boolean(def.boss),
    mods: { ...(def.mods ?? {}) },
    locks: Object.fromEntries(
      Object.entries(def.locks ?? {}).map(([index, clears]) => [
        index,
        Math.max(0, clears - (state.lockpick ? 1 : 0)),
      ]),
    ),
    slots: def.slots.map((need, index) => ({ index, need, die: null })),
  };
}

export function startMachine(state, index) {
  if (index >= MACHINE_DEFS.length) {
    state.status = "runClear";
    state.machineIndex = MACHINE_DEFS.length - 1;
    return;
  }

  state.machineIndex = index;
  state.machine = buildMachine(state, MACHINE_DEFS[index]);
  state.turn = 1;
  const variant = getDailyVariant(state.dailyVariant);
  state.rerollsLeft =
    1 +
    state.bonusRerolls +
    (state.mode === "daily" ? variant.extraReroll : 0);
  state.hand = [];
  state.selectedDieId = null;
  state.upgradeChoices = [];
  state.status = "playing";
  rollHand(state, [], state.startingWild ? 1 : 0);
  state.lastEvents = [
    {
      type: "machineStart",
      machineIndex: index,
      machineId: state.machine.id,
      name: state.machine.name,
    },
  ];
}

export function createRun(seed, mode = "free", dailyVariant = "morning") {
  const normalized = normalizeSeed(seed);
  const variant = getDailyVariant(dailyVariant).id;
  const state = {
    seed: normalized,
    rngState: normalized,
    mode,
    dailyVariant: mode === "daily" ? variant : null,
    nextDieId: 1,
    machineIndex: 0,
    machine: null,
    hand: [],
    selectedDieId: null,
    turn: 1,
    rerollsLeft: 1,
    runScore: 0,
    clearedMachines: 0,
    upgrades: [],
    bonusDice: 0,
    bonusRerolls: 0,
    bonusTurns: 0,
    headStart: 0,
    lineBonus: 0,
    wildPerTurn: false,
    comboPlus: 0,
    faultGuard: false,
    keepOneDie: false,
    firstLine: false,
    startingWild: false,
    machineBonus: 0,
    doubleTap: false,
    lockpick: false,
    fever: false,
    coupon: false,
    lastClearScore: null,
    status: "playing",
    upgradeChoices: [],
    lastEvents: [],
  };

  startMachine(state, 0);
  state.lastEvents = [
    {
      type: "runStart",
      seed: normalized,
      mode,
      machineIndex: 0,
    },
  ];
  return state;
}

export function slotValue(slot) {
  if (!slot || !slot.die) {
    return 0;
  }
  return slot.need > 0 ? slot.need : slot.die.value;
}

function slotLocked(machine, index) {
  return (machine.locks?.[index] ?? 0) > machine.clears;
}

function slotMultiplier(machine, index) {
  return machine.mods?.[index] === "bonus" ? 2 : 1;
}

export function getCompleteLines(machine) {
  if (!machine) {
    return [];
  }
  return LINE_META.filter((line) =>
    line.indexes.every((index) => Boolean(machine.slots[index]?.die)),
  ).map((line) => ({
    ...line,
    sum: line.indexes.reduce(
      (total, index) =>
        total +
        slotValue(machine.slots[index]) * slotMultiplier(machine, index),
      0,
    ),
  }));
}

export function getNearLines(machine) {
  if (!machine) {
    return [];
  }
  return LINE_META.filter((line) => {
    const empty = line.indexes.filter((index) => !machine.slots[index]?.die);
    return empty.length === 1 && !slotLocked(machine, empty[0]);
  }).map((line) => ({
    ...line,
    emptyIndex: line.indexes.find((index) => !machine.slots[index]?.die),
  }));
}

function mutateFaultSlot(state) {
  if (!state.machine?.fault) {
    return null;
  }
  const candidates = state.machine.slots.filter(
    (slot) => slot.die === null && slot.need > 0,
  );
  if (candidates.length === 0) {
    return null;
  }
  const slot = candidates[randInt(state, 0, candidates.length - 1)];
  const oldNeed = slot.need;
  let nextNeed = randInt(state, 1, 6);
  if (nextNeed === oldNeed) {
    nextNeed = (nextNeed % 6) + 1;
  }
  slot.need = nextNeed;
  return { slotIndex: slot.index, oldNeed, need: nextNeed };
}

export function resolveLines(state) {
  if (state.status !== "playing" || !state.machine) {
    return [];
  }

  const lines = getCompleteLines(state.machine);
  if (lines.length === 0) {
    return [];
  }

  const multiplier =
    lines.length >= 2 ? lines.length + state.comboPlus : 1;
  const firstLineBonus = state.firstLine && !state.machine.firstClearUsed;
  if (firstLineBonus) {
    state.machine.firstClearUsed = true;
  }
  const bonusIndexes = new Set();
  for (const line of lines) {
    for (const index of line.indexes) {
      if (slotMultiplier(state.machine, index) > 1) bonusIndexes.add(index);
    }
  }
  const bonusMultiplier = 1;
  let gained =
    lines.reduce(
      (total, line) => total + line.sum + state.lineBonus,
      0,
    ) *
    multiplier *
    (firstLineBonus ? 2 : 1) *
    bonusMultiplier;
  let doubleProc = false;
  if (state.doubleTap && nextRandom(state) < 0.2) {
    doubleProc = true;
    gained += 6;
  }
  gained = Math.round(gained);

  state.machine.charge += gained;
  state.machine.clears += lines.length;
  state.machine.bonusSlotsHit += bonusIndexes.size;

  const cleared = new Set();
  for (const line of lines) {
    for (const index of line.indexes) {
      cleared.add(index);
    }
  }
  for (const index of cleared) {
    state.machine.slots[index].die = null;
  }

  const events = [
    {
      type: "clear",
      lines: lines.map(({ kind, index, indexes, sum }) => ({
        kind,
        index,
        indexes,
        sum,
      })),
      gained,
      multiplier,
      firstLineBonus,
      bonusMultiplier,
      bonusSlotsHit: bonusIndexes.size,
      doubleProc,
      charge: state.machine.charge,
    },
  ];

  if (state.fever && state.machine.clears > 0 && !state.machine.feverGranted) {
    state.machine.feverGranted = true;
    state.rerollsLeft += 1;
    events.push({ type: "fever", rerollsLeft: state.rerollsLeft });
  }

  if (
    state.machine.fault &&
    state.machine.clears > 0 &&
    state.machine.clears % state.machine.faultEvery === 0
  ) {
    if (state.faultGuard && !state.machine.faultGuardUsed) {
      state.machine.faultGuardUsed = true;
      events.push({ type: "faultBlocked" });
    } else {
      const fault = mutateFaultSlot(state);
      if (fault) {
        events.push({ type: "fault", ...fault });
      }
    }
  }

  if (state.machine.charge >= state.machine.target) {
    const dailyMultiplier =
      state.mode === "daily"
        ? getDailyVariant(state.dailyVariant).scoreMultiplier
        : 1;
    const scoreMultiplier = dailyMultiplier * (state.coupon ? 1.1 : 1);
    const clearScore = Math.round(
      (state.machine.charge + state.machineBonus) * scoreMultiplier,
    );
    state.lastClearScore = clearScore;
    state.runScore += clearScore;
    state.clearedMachines = state.machineIndex + 1;
    const isLast = state.machineIndex >= MACHINE_DEFS.length - 1;
    state.status = isLast ? "runClear" : "machineClear";
    events.push({
      type: "machineClear",
      machineIndex: state.machineIndex,
      charge: state.machine.charge,
      machineBonus: state.machineBonus,
      scoreMultiplier,
      clearScore,
      score: state.runScore,
      won: isLast,
    });
  }

  return events;
}

export function getValidSlots(state, dieId) {
  const die = state.hand.find((item) => item.id === dieId);
  if (!die || !state.machine) {
    return [];
  }
  return state.machine.slots
    .filter(
      (slot) =>
        slot.die === null &&
        !slotLocked(state.machine, slot.index) &&
        (slot.need === 0 || die.wild || die.value === slot.need),
    )
    .map((slot) => slot.index);
}

export function selectDie(state, dieId) {
  if (state.selectedDieId === dieId) {
    state.selectedDieId = null;
    return null;
  }
  const die = state.hand.find((item) => item.id === dieId);
  if (!die) {
    return null;
  }
  state.selectedDieId = dieId;
  return die;
}

export function placeDie(state, dieId, slotIndex) {
  if (state.status !== "playing") {
    return { ok: false, reason: "status" };
  }
  const handIndex = state.hand.findIndex((die) => die.id === dieId);
  if (handIndex < 0) {
    return { ok: false, reason: "no-die" };
  }
  const slot = state.machine?.slots?.[slotIndex];
  if (!slot) {
    return { ok: false, reason: "no-slot" };
  }
  if (slot.die) {
    return { ok: false, reason: "occupied" };
  }
  if (slotLocked(state.machine, slotIndex)) {
    return { ok: false, reason: "locked" };
  }
  const die = state.hand[handIndex];
  if (slot.need > 0 && !die.wild && die.value !== slot.need) {
    return { ok: false, reason: "need", need: slot.need, value: die.value };
  }

  state.hand.splice(handIndex, 1);
  slot.die = die;
  state.selectedDieId = null;

  const events = [
    {
      type: "place",
      slotIndex,
      die,
      need: slot.need,
      value: slotValue(slot),
    },
    ...resolveLines(state),
  ];
  state.lastEvents = events;
  return { ok: true, events };
}

export function rerollHand(state) {
  if (state.status !== "playing" || state.rerollsLeft <= 0) {
    return { ok: false, reason: "reroll" };
  }
  if (state.hand.length === 0) {
    return { ok: false, reason: "empty" };
  }
  for (const die of state.hand) {
    die.value = randInt(state, 1, 6);
  }
  state.rerollsLeft -= 1;
  state.selectedDieId = null;
  state.lastEvents = [
    {
      type: "reroll",
      values: state.hand.map((die) => die.value),
      left: state.rerollsLeft,
    },
  ];
  return { ok: true };
}

export function endTurn(state) {
  if (state.status !== "playing" || !state.machine) {
    return { ok: false, reason: "status" };
  }

  const kept =
    state.keepOneDie && state.hand.length > 0
      ? state.hand.reduce((best, die) => (die.value > best.value ? die : best))
      : null;
  const discarded = state.hand.length - (kept ? 1 : 0);
  state.hand = [];
  state.selectedDieId = null;
  state.machine.turnsLeft -= 1;
  state.turn += 1;

  if (state.machine.turnsLeft <= 0) {
    state.status = "failed";
    state.lastEvents = [
      {
        type: "fail",
        discarded,
        machineIndex: state.machineIndex,
        charge: state.machine.charge,
        target: state.machine.target,
      },
    ];
    return { ok: true, failed: true };
  }

  state.rerollsLeft = 1 + state.bonusRerolls;
  rollHand(state, kept ? [kept] : []);
  state.lastEvents = [
    {
      type: "turnStart",
      turn: state.turn,
      discarded,
      turnsLeft: state.machine.turnsLeft,
      keptDieValue: kept?.value ?? null,
    },
  ];
  return { ok: true, failed: false };
}

export function upgradeCount(state, id) {
  return state.upgrades.filter((upgrade) => upgrade === id).length;
}

export function prepareUpgrade(state) {
  if (state.status !== "machineClear") {
    return false;
  }
  const available = UPGRADE_DEFS.filter(
    (upgrade) => upgradeCount(state, upgrade.id) < upgrade.max,
  );
  const shuffled = shuffle(state, available);
  const core = shuffled.find((upgrade) => CORE_UPGRADES.has(upgrade.id));
  const offers = core
    ? [core, ...shuffled.filter((upgrade) => upgrade.id !== core.id).slice(0, 2)]
    : shuffled.slice(0, 3);
  state.upgradeChoices = offers.map((upgrade) => upgrade.id);
  state.status = "upgrade";
  state.lastEvents = [
    { type: "upgradeOffer", choices: [...state.upgradeChoices] },
  ];
  return true;
}

function applyUpgrade(state, id) {
  switch (id) {
    case "extra-die":
      state.bonusDice += 1;
      break;
    case "extra-reroll":
      state.bonusRerolls += 1;
      break;
    case "extra-turn":
      state.bonusTurns += 1;
      break;
    case "head-start":
      state.headStart += 8;
      break;
    case "line-bonus":
      state.lineBonus += 3;
      break;
    case "wild-die":
      state.wildPerTurn = true;
      break;
    case "combo-bonus":
      state.comboPlus += 1;
      break;
    case "fault-guard":
      state.faultGuard = true;
      break;
    case "salvage":
      state.keepOneDie = true;
      break;
    case "first-line":
      state.firstLine = true;
      break;
    case "spare-wild":
      state.startingWild = true;
      break;
    case "scrap-cash":
      state.machineBonus += 12;
      break;
    case "double-tap":
      state.doubleTap = true;
      break;
    case "lockpick":
      state.lockpick = true;
      break;
    case "fever":
      state.fever = true;
      break;
    case "coupon":
      state.coupon = true;
      break;
    default:
      break;
  }
}

export function chooseUpgrade(state, id) {
  if (state.status !== "upgrade") {
    return false;
  }
  if (!state.upgradeChoices.includes(id)) {
    return false;
  }
  const def = UPGRADE_DEFS.find((upgrade) => upgrade.id === id);
  if (!def || upgradeCount(state, id) >= def.max) {
    return false;
  }

  applyUpgrade(state, id);
  state.upgrades.push(id);
  state.upgradeChoices = [];
  startMachine(state, state.machineIndex + 1);
  return true;
}

export function skipUpgrade(state) {
  if (state.status !== "upgrade") {
    return false;
  }
  state.upgradeChoices = [];
  startMachine(state, state.machineIndex + 1);
  return true;
}

export function getHint(state) {
  if (!state) {
    return "";
  }
  if (state.status === "machineClear") {
    return "机器修好了，收下工钱继续。";
  }
  if (state.status === "upgrade") {
    return "挑一件顺手的工具。";
  }
  if (state.status === "runClear") {
    return "整条云街都亮了。";
  }
  if (state.status === "failed") {
    return "耐心用完了，顾客把机器抱走了。";
  }
  if (state.hand.length === 0) {
    return "这一回合的骰子用完了，结束回合吧。";
  }
  if (state.selectedDieId !== null) {
    const valid = getValidSlots(state, state.selectedDieId);
    return valid.length > 0
      ? "发光的位置可以放，点一下试试。"
      : "这颗骰子没有合适的位置，换一颗或重掷。";
  }
  if (state.hand.every((die) => getValidSlots(state, die.id).length === 0)) {
    return "没有能放的位置，重掷或结束回合。";
  }
  return "点一颗骰子，再点对应的补丁格。";
}

export function getRank(score, cleared) {
  const total = MACHINE_DEFS.length;
  const targetSum = MACHINE_DEFS.reduce(
    (sum, machine) => sum + machine.target,
    0,
  );
  if (cleared >= total && score >= targetSum) {
    return "S";
  }
  if (cleared >= Math.ceil(total * 0.75) && score >= targetSum * 0.8) {
    return "A";
  }
  if (cleared >= Math.ceil(total * 0.5) && score >= targetSum * 0.55) {
    return "B";
  }
  return "C";
}

export function getSummary(state) {
  return {
    score: state.runScore,
    cleared: state.clearedMachines,
    total: MACHINE_DEFS.length,
    rank: getRank(state.runScore, state.clearedMachines),
    mode: state.mode,
    dailyVariant: state.dailyVariant,
    seed: state.seed,
    upgrades: [...state.upgrades],
  };
}

export function getUpgradeDef(id) {
  return UPGRADE_DEFS.find((upgrade) => upgrade.id === id) ?? null;
}

export function getMachineDef(id) {
  return MACHINE_DEFS.find((machine) => machine.id === id) ?? null;
}
