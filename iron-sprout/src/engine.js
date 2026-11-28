import { distance, keyOf, roundAxial } from "./hex.js?v=22";
import { createWorld, isFogEdge, random01, WORLD_SEED } from "./world.js?v=22";
import {
  WEATHER_ORDER,
  WEATHERS,
  WORLD_EVENT_ORDER,
  WORLD_EVENTS,
} from "./content.js?v=22";

export const SAVE_VERSION = 1;
export const BEACON_RANGE = 2;
export const BEACON_LIMIT = 4;
export const UNIT_SPEED = 2.7;
export const UNIT_YIELD = 1;
export const RESOURCE_CAP = 7;
export const UNITS_PER_BEACON = 2;
export const TURRET_LIMIT = 3;
export const TURRET_RANGE = 2.7;
export const TURRET_HP = 3;
export const TURRET_INTERVAL = 0.72;
export const BEACON_HP = 3;
export const ENEMY_NEST_LIMIT = 3;
export const REGULAR_NEST_LIMIT = 2;
export const ENEMY_NEST_HP = 6;
export const BOSS_NEST_HP = 14;
export const ENEMY_PER_NEST = 3;
export const BOSS_ENEMY_PER_NEST = 4;
export const ENEMY_HP = 2;
export const ENEMY_SPEED = 1.15;
export const ENEMY_GRACE = 6.5;
export const ENEMY_SPAWN_INTERVAL = 9;
export const GUARD_RANGE = 1.25;
export const GUARD_SPEED = 1.85;
export const GUARD_INTERVAL = 0.62;
export const FOREMAN_HP = 4;
export const FOREMAN_SPEED = 1.55;
export const FOREMAN_RANGE = 1.25;
export const FOREMAN_ATTACK_INTERVAL = 0.72;
export const FOREMAN_REPAIR_INTERVAL = 2.2;
export const FOREMAN_RESPAWN_TIME = 10;
export const WASP_RANGE = 2.8;
export const WASP_STING_RANGE = 0.48;
export const WASP_SPEED = 3.25;
export const WASP_INTERVAL = 0.62;
export const WASP_CHARGE = 6;
export const WASP_RELOAD_TIME = 5;
export const COMBAT_FOCUS_TIME = 6;
export const CORE_HP = 8;
export const CORE_UPGRADE_HP = 4;
export const WORLD_EVENT_THRESHOLDS = Object.freeze([24, 30, 36, 43, 50, 58]);
export const ENEMY_KINDS = Object.freeze({
  louse: { hp: 2, speed: 1.15, range: 0, windup: 0, cooldown: 0, damage: 1 },
  spitter: { hp: 2, speed: 0.8, range: 2, windup: 0.55, cooldown: 2.1, damage: 1, projectileSpeed: 3 },
  burrower: { hp: 1, speed: 1.8, range: 0, windup: 0, cooldown: 0, damage: 1, burrowTime: 2 },
  swarm: { hp: 1, speed: 1.45, range: 0, windup: 0, cooldown: 0, damage: 1 },
});

const NEST_VARIANTS = Object.freeze({
  brood: ["louse", "swarm", "louse", "burrower"],
  spitter: ["spitter", "louse", "burrower", "swarm"],
  boss: ["spitter", "swarm", "burrower", "louse", "spitter", "swarm"],
});
const NEST_PHASE_SEQUENCES = Object.freeze({
  brood: Object.freeze([
    Object.freeze(["louse", "swarm", "louse", "burrower"]),
    Object.freeze(["swarm", "burrower", "louse", "swarm"]),
  ]),
  spitter: Object.freeze([
    Object.freeze(["spitter", "louse", "burrower", "swarm"]),
    Object.freeze(["spitter", "swarm", "spitter", "burrower"]),
  ]),
  boss: Object.freeze([
    Object.freeze(["spitter", "swarm", "burrower", "louse"]),
    Object.freeze(["spitter", "burrower", "spitter", "louse"]),
    Object.freeze(["swarm", "burrower", "swarm", "spitter"]),
  ]),
});
const NEST_PHASE_INTERVALS = Object.freeze({
  brood: Object.freeze([ENEMY_SPAWN_INTERVAL, 6.6]),
  spitter: Object.freeze([ENEMY_SPAWN_INTERVAL, 6.9]),
  boss: Object.freeze([6.5, 5, 3.8]),
});
const ENEMY_KIND_SET = new Set(Object.keys(ENEMY_KINDS));

export const COSTS = Object.freeze({
  beacon: { bolt: 1, fiber: 0, cell: 0 },
  fog: { bolt: 2, fiber: 1, cell: 1 },
  turret: { bolt: 1, fiber: 1, cell: 0 },
  repair: { bolt: 2, fiber: 1, cell: 0 },
  decoy: { bolt: 1, fiber: 0, cell: 1 },
  converter: { bolt: 2, fiber: 2, cell: 0 },
  storage: { bolt: 2, fiber: 1, cell: 0 },
  pylon: { bolt: 2, fiber: 0, cell: 1 },
  wasp: { bolt: 2, fiber: 1, cell: 1 },
  core: { bolt: 3, fiber: 2, cell: 1 },
});

export const SUPPORT_KINDS = Object.freeze({
  repair: { hp: 3, range: 2.5, interval: 2, limit: 2 },
  decoy: { hp: 4, range: 4.5, interval: 0, limit: 2 },
  converter: { hp: 2, range: 0, interval: 5, limit: 1 },
  storage: { hp: 2, range: 0, interval: 0, limit: 2, capBonus: 2 },
  pylon: { hp: 2, range: 2.5, interval: 3, limit: 1 },
  wasp: { hp: 3, range: WASP_RANGE, interval: WASP_INTERVAL, limit: 2 },
});
const SUPPORT_TYPES = new Set(Object.keys(SUPPORT_KINDS));

const RESOURCE_TYPES = new Set(["bolt", "fiber", "cell"]);
const TUTORIAL_STATES = new Set(["placeBeacon", "waitHarvest", "revealFog", "done"]);

function blankResources() {
  return { bolt: 1, fiber: 1, cell: 0 };
}

function safeInt(value, fallback = 0, min = 0, max = 1000000) {
  const number = Number(value);
  if (!Number.isFinite(number)) return fallback;
  return Math.min(max, Math.max(min, Math.floor(number)));
}

function clamp01(value) {
  return Math.max(0, Math.min(1, value));
}

export function resourceCap(game) {
  const storage = game.support.filter((structure) => structure.kind === "storage").length;
  return RESOURCE_CAP + storage * 2;
}

function addResources(game, cargo) {
  if (!cargo || !RESOURCE_TYPES.has(cargo.type)) return { accepted: 0, wasted: 0 };
  const cap = resourceCap(game);
  const amount = safeInt(cargo.amount, 0, 0, 99);
  const before = safeInt(game.resources[cargo.type], 0);
  const accepted = Math.min(amount, Math.max(0, cap - before));
  game.resources[cargo.type] = before + accepted;
  return { accepted, wasted: amount - accepted };
}

function nearestCell(unit) {
  return roundAxial(Number(unit.aq) || 0, Number(unit.ar) || 0);
}

function canAfford(game, cost) {
  return Object.entries(cost).every(([type, amount]) => (game.resources[type] || 0) >= amount);
}

function pay(game, cost) {
  if (!canAfford(game, cost)) return false;
  for (const [type, amount] of Object.entries(cost)) game.resources[type] -= amount;
  return true;
}

function gainResource(game, type, amount = 1) {
  if (!RESOURCE_TYPES.has(type)) return 0;
  const before = safeInt(game.resources[type], 0);
  const accepted = Math.min(safeInt(amount, 0, 0, 99), Math.max(0, resourceCap(game) - before));
  game.resources[type] = before + accepted;
  return accepted;
}

function buildingAt(game, q, r) {
  if (q === 0 && r === 0) return "nest";
  if (game.beacons.some((beacon) => beacon.q === q && beacon.r === r)) return "beacon";
  if (game.turrets.some((turret) => turret.q === q && turret.r === r)) return "turret";
  if (game.support.some((structure) => structure.q === q && structure.r === r)) return "support";
  if (game.enemyNests.some((nest) => nest.q === q && nest.r === r)) return "enemyNest";
  return null;
}

function emit(game, event) {
  game.events.push(event);
  if (game.events.length > 48) game.events.shift();
}

function addFx(game, fx) {
  game.fx.push({ age: 0, duration: 0.7, ...fx });
  if (game.fx.length > 48) game.fx.shift();
}

function shuffledEvents(seed) {
  const order = [...WORLD_EVENT_ORDER];
  for (let index = order.length - 1; index > 0; index -= 1) {
    const swapIndex = Math.floor(random01(seed, index, 0, 901) * (index + 1));
    [order[index], order[swapIndex]] = [order[swapIndex], order[index]];
  }
  return order;
}

function initialWeather(seed) {
  const index = Math.floor(random01(seed, 3, 7, 902) * WEATHER_ORDER.length) % WEATHER_ORDER.length;
  return {
    kind: "clear",
    remaining: 0,
    nextIn: 30 + random01(seed, 5, 9, 903) * 9,
    index,
    cycle: 0,
  };
}

export function createGame(seed = WORLD_SEED) {
  return {
    version: SAVE_VERSION,
    seed,
    world: createWorld(seed),
    resources: blankResources(),
    beacons: [],
    units: [],
    guards: [],
    foreman: {
      id: 0,
      aq: 0,
      ar: 0,
      hp: FOREMAN_HP,
      maxHp: FOREMAN_HP,
      state: "idle",
      timer: 0,
      cooldown: 0.4,
      respawn: 0,
      respawnMax: FOREMAN_RESPAWN_TIME,
      path: [],
      segment: 0,
      progress: 0,
    },
    harvestFocus: null,
    combatFocus: null,
    turrets: [],
    support: [],
    wasps: [],
    enemyNests: [],
    enemies: [],
    projectiles: [],
    probes: [],
    fx: [],
    events: [],
    tutorial: "placeBeacon",
    weather: initialWeather(seed),
    worldEventOrder: shuffledEvents(seed),
    worldEventCursor: 0,
    bossSpawned: false,
    contract: null,
    contractRewarded: false,
    runRecorded: false,
    runMode: "standard",
    coreHp: CORE_HP,
    coreMaxHp: CORE_HP,
    coreLevel: 0,
    coreArmor: 0,
    outcome: null,
    defeatCause: null,
    victoryAcknowledged: false,
    muted: false,
    elapsed: 0,
    nextId: 1,
    stats: {
      deliveries: 0,
      revealed: 0,
      kills: 0,
      stolen: 0,
      beaconsLost: 0,
      guardsLost: 0,
      turretsLost: 0,
      supportsLost: 0,
      nestsDestroyed: 0,
      enemyNestsSpawned: 0,
      worldEvents: 0,
      landmarks: 0,
      structuresBuilt: 0,
    },
  };
}

export function beaconReason(game, q, r) {
  if (game.beacons.length >= BEACON_LIMIT) return "limit";
  const tile = game.world.get(q, r);
  if (!tile || !tile.revealed) return "fog";
  if (tile.blocked) return "blocked";
  if (tile.key === "0,0") return "nest";
  if (tile.landmark) return "landmark";
  if (tile.resource) return "resource";
  if (buildingAt(game, q, r)) return "occupied";
  if (!canAfford(game, COSTS.beacon)) return "cost";
  return null;
}

export function placeBeacon(game, q, r) {
  const reason = beaconReason(game, q, r);
  if (reason) {
    emit(game, { type: "rejected", reason });
    return { ok: false, reason };
  }
  if (!pay(game, COSTS.beacon)) return { ok: false, reason: "cost" };

  const id = game.nextId++;
  const units = [];
  for (let index = 0; index < UNITS_PER_BEACON; index += 1) {
    units.push({
      id: game.nextId++,
      beaconId: id,
      aq: 0,
      ar: 0,
      state: "idle",
      timer: 0.2 + index * 0.7,
      targetKey: null,
      path: [],
      segment: 0,
      progress: 0,
      cargo: null,
    });
  }
  const beacon = { id, q, r, unitId: units[0].id, hp: BEACON_HP, maxHp: BEACON_HP, shield: 0 };
  game.beacons.push(beacon);
  game.units.push(...units);
  game.guards.push({
    id: game.nextId++,
    beaconId: id,
    aq: q,
    ar: r,
    hp: 2,
    maxHp: 2,
    shield: 0,
    state: "idle",
    timer: 0.5,
    targetId: null,
    path: [],
    segment: 0,
    progress: 0,
    cooldown: 0.35,
  });
  game.tutorial = "waitHarvest";
  addFx(game, { type: "build", q, r, color: "bolt" });
  emit(game, { type: "beacon", q, r });
  return { ok: true, beacon, units };
}

export function orderForeman(game, q, r) {
  const foreman = game.foreman;
  if (!foreman) return { ok: false, reason: "down" };
  if (foreman.state === "down") {
    emit(game, { type: "foremanUnavailable" });
    return { ok: false, reason: "down" };
  }
  const tile = game.world.get(q, r);
  if (!tile || !tile.revealed) return { ok: false, reason: "fog" };
  if (tile.blocked) return { ok: false, reason: "blocked" };
  const start = nearestCell(foreman);
  const path = game.world.findPath(start, { q, r });
  if (!path) return { ok: false, reason: "blocked" };
  foreman.path = path;
  foreman.segment = 0;
  foreman.progress = 0;
  foreman.state = path.length < 2 ? "idle" : "moving";
  foreman.timer = 0;
  emit(game, { type: "foremanOrder", q, r });
  return { ok: true, path };
}

export function harvestFocusReason(game, q, r) {
  const tile = game.world.get(q, r);
  if (!tile || !tile.revealed) return "fog";
  if (!tile.resource) return "resource";
  if (tile.resource.remaining <= 0) return "depleted";
  return null;
}

export function setHarvestFocus(game, q, r) {
  const reason = harvestFocusReason(game, q, r);
  if (reason) return { ok: false, reason };
  const tile = game.world.get(q, r);
  if (game.harvestFocus?.key === tile.key) {
    game.harvestFocus = null;
    emit(game, { type: "harvestFocus", cleared: true, q, r });
    return { ok: true, cleared: true };
  }
  game.harvestFocus = {
    q,
    r,
    key: tile.key,
    type: tile.resource.type,
  };
  addFx(game, {
    type: "harvestFocus",
    q,
    r,
    color: tile.resource.type,
    duration: 0.8,
  });
  emit(game, { type: "harvestFocus", q, r, resource: tile.resource.type, cleared: false });
  return { ok: true, cleared: false, focus: game.harvestFocus };
}

function combatFocusTarget(game) {
  const focus = game.combatFocus;
  if (!focus) return null;
  if (focus.type === "enemy") {
    return game.enemies.find((enemy) => enemy.id === focus.id) || null;
  }
  if (focus.type === "nest") {
    return game.enemyNests.find((nest) => nest.id === focus.id) || null;
  }
  return null;
}

function focusCell(target) {
  if (!target) return { q: 0, r: 0 };
  return target.kind ? enemyCell(target) : { q: target.q, r: target.r };
}

function clearCombatFocus(game, reason) {
  if (!game.combatFocus) return;
  const target = combatFocusTarget(game);
  const cell = focusCell(target);
  game.combatFocus = null;
  if (target) addFx(game, { type: "focusClear", q: cell.q, r: cell.r, duration: 0.45 });
  emit(game, { type: "combatFocus", cleared: true, reason });
}

function clearHarvestFocus(game, reason) {
  if (!game.harvestFocus) return;
  const focus = game.harvestFocus;
  game.harvestFocus = null;
  emit(game, { type: "harvestFocus", cleared: true, q: focus.q, r: focus.r, reason });
}

export function combatFocusReason(game, type, id) {
  if (type === "enemy") {
    const enemy = game.enemies.find((entry) => entry.id === id);
    if (!enemy) return "target";
    if (enemy.state === "burrowing") return "burrow";
    return null;
  }
  if (type === "nest") {
    return game.enemyNests.some((nest) => nest.id === id) ? null : "target";
  }
  return "target";
}

export function setCombatFocus(game, type, id) {
  const reason = combatFocusReason(game, type, id);
  if (reason) return { ok: false, reason };
  const target = type === "enemy"
    ? game.enemies.find((enemy) => enemy.id === id)
    : game.enemyNests.find((nest) => nest.id === id);
  game.combatFocus = {
    type,
    id,
    remaining: COMBAT_FOCUS_TIME,
  };
  const cell = focusCell(target);
  addFx(game, { type: "focusSet", q: cell.q, r: cell.r, duration: 0.7 });
  emit(game, { type: "combatFocus", cleared: false, targetType: type, targetId: id });
  return { ok: true, focus: game.combatFocus, target };
}

function updateFocus(game, dt) {
  if (game.harvestFocus) {
    const tile = game.world.get(game.harvestFocus.q, game.harvestFocus.r);
    if (
      !tile ||
      !tile.revealed ||
      !tile.resource ||
      tile.resource.remaining <= 0
    ) {
      clearHarvestFocus(game, "lost");
    }
  }
  if (!game.combatFocus) return;
  const target = combatFocusTarget(game);
  if (!target) {
    clearCombatFocus(game, "lost");
    return;
  }
  game.combatFocus.remaining = Math.max(0, game.combatFocus.remaining - dt);
  if (game.combatFocus.remaining <= 0) clearCombatFocus(game, "expired");
}

export function turretReason(game, q, r) {
  if (game.turrets.length >= TURRET_LIMIT) return "limit";
  const tile = game.world.get(q, r);
  if (!tile || !tile.revealed) return "fog";
  if (tile.blocked) return "blocked";
  if (tile.key === "0,0") return "nest";
  if (tile.landmark) return "landmark";
  if (tile.resource) return "resource";
  if (buildingAt(game, q, r)) return "occupied";
  if (!canAfford(game, COSTS.turret)) return "cost";
  return null;
}

export function placeTurret(game, q, r) {
  const reason = turretReason(game, q, r);
  if (reason) {
    emit(game, { type: "rejected", reason });
    return { ok: false, reason };
  }
  if (!pay(game, COSTS.turret)) return { ok: false, reason: "cost" };
  const turret = {
    id: game.nextId++,
    q,
    r,
    hp: TURRET_HP,
    maxHp: TURRET_HP,
    shield: 0,
    cooldown: 0.25,
  };
  game.turrets.push(turret);
  addFx(game, { type: "build", q, r, color: "fiber", duration: 0.8 });
  emit(game, { type: "turret", q, r });
  return { ok: true, turret };
}

export function supportReason(game, kind, q, r) {
  if (kind === "core") {
    if (game.coreLevel >= 1) return "limit";
    if (q !== 0 || r !== 0) return "nest";
    if (!canAfford(game, COSTS.core)) return "cost";
    return null;
  }
  if (!SUPPORT_TYPES.has(kind)) return "kind";
  const limit = SUPPORT_KINDS[kind].limit;
  if (game.support.filter((structure) => structure.kind === kind).length >= limit) return "limit";
  const tile = game.world.get(q, r);
  if (!tile || !tile.revealed) return "fog";
  if (tile.blocked) return "blocked";
  if (tile.key === "0,0") return "nest";
  if (tile.landmark) return "landmark";
  if (tile.resource) return "resource";
  if (buildingAt(game, q, r)) return "occupied";
  if (!canAfford(game, COSTS[kind])) return "cost";
  return null;
}

function spawnWaspForHive(game, hive) {
  const wasp = {
    id: game.nextId++,
    hiveId: hive.id,
    aq: hive.q + 0.2,
    ar: hive.r - 0.12,
    charge: WASP_CHARGE,
    maxCharge: WASP_CHARGE,
    state: "patrol",
    timer: 0,
    cooldown: 0.3,
    targetId: null,
    heading: -0.7,
    orbit: (hive.id * 1.7) % (Math.PI * 2),
  };
  game.wasps.push(wasp);
  addFx(game, { type: "waspHatch", q: hive.q, r: hive.r, duration: 0.8 });
  emit(game, { type: "waspHatch", id: wasp.id, hiveId: hive.id });
  return wasp;
}

export function placeSupport(game, kind, q, r) {
  const reason = supportReason(game, kind, q, r);
  if (reason) {
    emit(game, { type: "rejected", reason });
    return { ok: false, reason };
  }
  if (!pay(game, COSTS[kind])) return { ok: false, reason: "cost" };
  game.stats.structuresBuilt += 1;
  if (kind === "core") {
    game.coreLevel = 1;
    game.coreMaxHp = CORE_HP + CORE_UPGRADE_HP;
    game.coreHp = Math.min(game.coreMaxHp, game.coreHp + CORE_UPGRADE_HP);
    addFx(game, { type: "coreUpgrade", q: 0, r: 0, duration: 1 });
    emit(game, { type: "coreUpgrade", hp: game.coreHp });
    return { ok: true, coreLevel: 1 };
  }
  const data = SUPPORT_KINDS[kind];
  const structure = {
    id: game.nextId++,
    kind,
    q,
    r,
    hp: data.hp,
    maxHp: data.hp,
    cooldown: 0.6,
    shield: 0,
  };
  game.support.push(structure);
  if (kind === "wasp") spawnWaspForHive(game, structure);
  addFx(game, { type: "build", q, r, color: "fiber", duration: 0.8 });
  emit(game, { type: "support", kind, q, r });
  return { ok: true, structure };
}

export function fogCostAvailable(game) {
  return canAfford(game, COSTS.fog);
}

export function startProbe(game, q, r) {
  if (!isFogEdge(game.world, q, r)) {
    emit(game, { type: "rejected", reason: "fogEdge" });
    return { ok: false, reason: "fogEdge" };
  }
  if (!fogCostAvailable(game)) {
    emit(game, { type: "rejected", reason: "cost" });
    return { ok: false, reason: "cost" };
  }
  if (game.probes.some((probe) => probe.q === q && probe.r === r)) {
    return { ok: false, reason: "probe" };
  }
  pay(game, COSTS.fog);
  const probe = {
    id: game.nextId++,
    q,
    r,
    time: 0,
    duration: 0.82,
  };
  game.probes.push(probe);
  emit(game, { type: "probe", q, r });
  return { ok: true, probe };
}

function spawnEnemyNest(game, q, r, variant = null) {
  const isBoss = variant === "boss";
  const maxHp = isBoss ? BOSS_NEST_HP : ENEMY_NEST_HP;
  const nest = {
    id: game.nextId++,
    q,
    r,
    hp: maxHp,
    maxHp,
    timer: isBoss ? 4.5 : ENEMY_GRACE,
    variant: variant || (game.stats.enemyNestsSpawned === 0 ? "brood" : "spitter"),
    phase: 1,
    spawnCount: 0,
  };
  game.enemyNests.push(nest);
  game.stats.enemyNestsSpawned += 1;
  if (isBoss) game.bossSpawned = true;
  addFx(game, { type: "enemyNest", q, r, duration: 1.4 });
  emit(game, { type: isBoss ? "bossAwake" : "enemyNest", q, r });
  return nest;
}

function maybeSpawnEnemyNest(game) {
  const spawned = game.stats.enemyNestsSpawned || 0;
  if (spawned >= REGULAR_NEST_LIMIT) return;
  const revealedCount = [...game.world.tiles.values()].filter((tile) => tile.revealed).length;
  const required = spawned === 0 ? 20 : 30;
  if (revealedCount < required) return;
  const candidates = [];
  for (const tile of game.world.tiles.values()) {
    if (!tile.revealed || tile.blocked || tile.resource) continue;
    if (tile.landmark) continue;
    if (buildingAt(game, tile.q, tile.r)) continue;
    const distanceToCore = distance({ q: tile.q, r: tile.r }, { q: 0, r: 0 });
    if (distanceToCore < 2) continue;
    candidates.push({ tile, distanceToCore });
  }
  const screenBias = (tile) => Math.abs(tile.q + tile.r / 2) + Math.abs(tile.r) * 0.25;
  candidates.sort(
    (a, b) =>
      (a.distanceToCore >= 3 ? 0 : 1) - (b.distanceToCore >= 3 ? 0 : 1) ||
      screenBias(a.tile) - screenBias(b.tile) ||
      b.distanceToCore - a.distanceToCore ||
      a.tile.q - b.tile.q ||
      a.tile.r - b.tile.r,
  );
  const chosen = candidates[0];
  if (!chosen) return;
  spawnEnemyNest(game, chosen.tile.q, chosen.tile.r);
}

function maybeSpawnBoss(game) {
  if (game.bossSpawned || game.stats.nestsDestroyed < REGULAR_NEST_LIMIT || game.outcome) return null;
  const candidates = [];
  for (const tile of game.world.tiles.values()) {
    if (!tile.revealed || tile.blocked || tile.resource || tile.landmark) continue;
    if (buildingAt(game, tile.q, tile.r)) continue;
    const distanceToCore = distance({ q: tile.q, r: tile.r }, { q: 0, r: 0 });
    if (distanceToCore < 3) continue;
    candidates.push({ tile, distanceToCore });
  }
  candidates.sort((a, b) => b.distanceToCore - a.distanceToCore || a.tile.q - b.tile.q || a.tile.r - b.tile.r);
  const chosen = candidates[0];
  if (!chosen) return null;
  const nest = spawnEnemyNest(game, chosen.tile.q, chosen.tile.r, "boss");
  addFx(game, { type: "bossAwake", q: chosen.tile.q, r: chosen.tile.r, duration: 2 });
  return nest;
}

function weatherDuration(game, kind) {
  const data = WEATHERS[kind] || WEATHERS.clear;
  const roll = random01(game.seed, game.weather.cycle, game.weather.index, 904);
  return data.min + roll * (data.max - data.min);
}

function setWeather(game, kind, duration = null, source = "cycle") {
  if (!WEATHERS[kind] || kind === "clear") return;
  game.weather.kind = kind;
  game.weather.remaining = duration || weatherDuration(game, kind);
  game.weather.nextIn = 0;
  addFx(game, { type: "weather", weather: kind, q: 0, r: 0, duration: 1.5 });
  emit(game, { type: "weather", weather: kind, source });
}

function updateWeather(game, dt) {
  const weather = game.weather;
  if (weather.remaining > 0) {
    weather.remaining = Math.max(0, weather.remaining - dt);
    if (weather.remaining === 0) {
      weather.kind = "clear";
      weather.cycle += 1;
      weather.index = (weather.index + 1) % WEATHER_ORDER.length;
      weather.nextIn = WEATHERS.clear.min + random01(game.seed, weather.cycle, 3, 905) * (WEATHERS.clear.max - WEATHERS.clear.min);
      emit(game, { type: "weather", weather: "clear", source: "cycle" });
    }
    return;
  }
  weather.nextIn = Math.max(0, weather.nextIn - dt);
  if (weather.nextIn > 0) return;
  const kind = WEATHER_ORDER[weather.index % WEATHER_ORDER.length];
  setWeather(game, kind);
}

function unitWeatherSpeed(game) {
  if (game.weather.kind === "ashfall") return 0.82;
  if (game.weather.kind === "glassstorm") return 0.72;
  return 1;
}

function enemyWeatherSpeed(game) {
  if (game.weather.kind === "ashfall") return 0.86;
  if (game.weather.kind === "glassstorm") return 1.08;
  return 1;
}

function weaponWeatherCooldown(game) {
  return game.weather.kind === "static" ? 1.42 : 1;
}

function claimLandmarks(game, changedKeys) {
  for (const key of changedKeys) {
    const tile = game.world.getByKey(key);
    const kind = game.world.claimLandmark(tile);
    if (!kind) continue;
    game.stats.landmarks += 1;
    if (kind === "relay") {
      const extra = game.world.reveal(tile.q, tile.r, true);
      game.stats.revealed += extra.length;
      claimLandmarks(game, extra);
      addFx(game, { type: "landmarkRelay", q: tile.q, r: tile.r, duration: 1.1 });
    } else if (kind === "cistern") {
      gainResource(game, "fiber", 4);
      addFx(game, { type: "landmarkCache", q: tile.q, r: tile.r, color: "fiber", duration: 1.1 });
    } else if (kind === "vault") {
      gainResource(game, "bolt", 3);
      gainResource(game, "cell", 2);
      addFx(game, { type: "landmarkCache", q: tile.q, r: tile.r, color: "bolt", duration: 1.1 });
    }
    emit(game, { type: "landmark", kind, q: tile.q, r: tile.r });
  }
}

function triggerWorldEvent(game, index) {
  const eventId = game.worldEventOrder[index % game.worldEventOrder.length] || WORLD_EVENT_ORDER[0];
  let q = 0;
  let r = 0;
  if (eventId === "supply_drop") {
    gainResource(game, "bolt", 1);
    gainResource(game, "fiber", 1);
    gainResource(game, "cell", 1);
  } else if (eventId === "rich_vein") {
    const nodes = [...game.world.tiles.values()].filter(
      (tile) => tile.revealed && tile.resource && tile.resource.remaining > 0,
    );
    if (nodes.length) {
      const tile = nodes[Math.floor(random01(game.seed, index, 17, 906) * nodes.length) % nodes.length];
      tile.resource.remaining = Math.min(tile.resource.capacity + 6, tile.resource.remaining + 5);
      q = tile.q;
      r = tile.r;
      addFx(game, { type: "vein", q, r, color: tile.resource.type, duration: 1.2 });
    } else {
      gainResource(game, "bolt", 2);
    }
  } else if (eventId === "survey_flare") {
    const frontier = game.world.fogFrontier();
    if (frontier.length) {
      const tile = frontier[Math.floor(random01(game.seed, index, 29, 907) * frontier.length) % frontier.length];
      const changed = game.world.reveal(tile.q, tile.r, false);
      game.stats.revealed += changed.length;
      claimLandmarks(game, changed);
      q = tile.q;
      r = tile.r;
      addFx(game, { type: "reveal", q, r, duration: 1 });
      emit(game, { type: "reveal", q, r, count: changed.length });
    }
  } else if (eventId === "repair_swarm") {
    let repaired = 0;
    for (const entry of playerStructures(game)) {
      if (entry.ref.hp < entry.ref.maxHp) {
        entry.ref.hp = Math.min(entry.ref.maxHp, entry.ref.hp + 1);
        repaired += 1;
      }
    }
    if (game.coreHp < game.coreMaxHp) {
      game.coreHp = Math.min(game.coreMaxHp, game.coreHp + 1);
      repaired += 1;
    }
    if (repaired === 0) gainResource(game, "fiber", 2);
    addFx(game, { type: "repairSwarm", q: 0, r: 0, duration: 1.4 });
  } else if (eventId === "storm_shift") {
    const kind = WEATHER_ORDER[Math.floor(random01(game.seed, index, 37, 908) * WEATHER_ORDER.length) % WEATHER_ORDER.length];
    setWeather(game, kind, 16, "event");
    q = 0;
    r = 0;
  } else if (eventId === "migration") {
    const nest = [...game.enemyNests].sort((a, b) => a.id - b.id)[0];
    const cap = nest && nest.variant === "boss" ? BOSS_ENEMY_PER_NEST : ENEMY_PER_NEST;
    const alive = nest ? game.enemies.filter((enemy) => enemy.nestId === nest.id).length : 0;
    if (nest && alive < cap) {
      spawnEnemy(game, nest, nextEnemyKind(nest));
      q = nest.q;
      r = nest.r;
    } else {
      gainResource(game, "bolt", 2);
    }
    addFx(game, { type: "migration", q, r, duration: 1.2 });
  }
  game.stats.worldEvents += 1;
  addFx(game, { type: "worldEvent", event: eventId, q, r, duration: 2 });
  emit(game, { type: "worldEvent", event: eventId, index });
}

function updateWorldEvents(game) {
  if (game.worldEventCursor >= WORLD_EVENT_THRESHOLDS.length) return;
  const revealedCount = [...game.world.tiles.values()].filter((tile) => tile.revealed).length;
  if (revealedCount < WORLD_EVENT_THRESHOLDS[game.worldEventCursor]) return;
  triggerWorldEvent(game, game.worldEventCursor);
  game.worldEventCursor += 1;
}

function completeProbe(game, probe) {
  const changed = game.world.reveal(probe.q, probe.r, true);
  game.stats.revealed += changed.length;
  claimLandmarks(game, changed);
  addFx(game, { type: "reveal", q: probe.q, r: probe.r, duration: 1.15 });
  emit(game, { type: "reveal", q: probe.q, r: probe.r, count: changed.length });
  maybeSpawnEnemyNest(game);
  if (game.tutorial === "revealFog") game.tutorial = "done";
}

function updateProbes(game, dt) {
  for (const probe of [...game.probes]) {
    probe.time += dt;
    if (probe.time >= probe.duration) {
      completeProbe(game, probe);
      game.probes = game.probes.filter((entry) => entry !== probe);
    }
  }
}

function startMoving(unit, path, state) {
  if (!path || path.length < 2) {
    unit.state = "idle";
    unit.timer = 0.5;
    unit.path = [];
    return false;
  }
  unit.state = state;
  unit.path = path;
  unit.segment = 0;
  unit.progress = 0;
  return true;
}

function reservedTargets(game, exceptUnit) {
  return new Set(
    game.units
      .filter((unit) => unit !== exceptUnit && unit.targetKey && (unit.state === "toNode" || unit.state === "harvesting"))
      .map((unit) => unit.targetKey),
  );
}

function assignTarget(game, unit) {
  const beacon = game.beacons.find((entry) => entry.id === unit.beaconId);
  if (!beacon) {
    unit.state = "idle";
    unit.timer = 1;
    return false;
  }
  const reserved = reservedTargets(game, unit);
  const start = nearestCell(unit);
  const candidates = [];
  for (const tile of game.world.tiles.values()) {
    if (!tile.revealed || tile.blocked || !tile.resource || tile.resource.remaining <= 0) continue;
    if ((game.resources[tile.resource.type] || 0) >= resourceCap(game)) continue;
    if (distance({ q: tile.q, r: tile.r }, beacon) > BEACON_RANGE) continue;
    if (reserved.has(tile.key)) continue;
    const path = game.world.findPath(start, tile);
    if (!path) continue;
    candidates.push({ tile, path });
  }
  candidates.sort((a, b) => {
    const focusKey = game.harvestFocus?.key;
    const focusDelta = (a.tile.key === focusKey ? 0 : 1) - (b.tile.key === focusKey ? 0 : 1);
    if (focusDelta !== 0) return focusDelta;
    if (a.path.length !== b.path.length) return a.path.length - b.path.length;
    return b.tile.resource.remaining - a.tile.resource.remaining;
  });
  const chosen = candidates[0];
  if (!chosen) {
    unit.targetKey = null;
    unit.state = "idle";
    unit.timer = 1.2;
    return false;
  }
  unit.targetKey = chosen.tile.key;
  if (!startMoving(unit, chosen.path, "toNode")) {
    unit.state = "harvesting";
    unit.timer = 1.1;
  }
  return true;
}

function finishNodeHarvest(game, unit) {
  const tile = unit.targetKey ? game.world.getByKey(unit.targetKey) : null;
  if (!tile || !tile.resource || tile.resource.remaining <= 0) {
    unit.targetKey = null;
    unit.state = "idle";
    unit.timer = 0.3;
    return;
  }
  const amount = Math.min(UNIT_YIELD, tile.resource.remaining);
  tile.resource.remaining -= amount;
  unit.cargo = { type: tile.resource.type, amount };
  addFx(game, {
    type: "harvest",
    q: tile.q,
    r: tile.r,
    color: tile.resource.type,
    amount,
  });
  emit(game, { type: "harvest", resource: tile.resource.type, remaining: tile.resource.remaining });
  if (tile.resource.remaining === 0) {
    emit(game, { type: "depleted", q: tile.q, r: tile.r });
    addFx(game, { type: "depleted", q: tile.q, r: tile.r, duration: 1 });
  }
  const path = game.world.findPath({ q: tile.q, r: tile.r }, { q: 0, r: 0 });
  if (!startMoving(unit, path, "toNest")) {
    unit.state = "unloading";
    unit.timer = 0.3;
  }
}

function finishUnload(game, unit) {
  if (unit.cargo) {
    const delivered = addResources(game, unit.cargo);
    game.stats.deliveries += 1;
    emit(game, { type: "delivery", cargo: unit.cargo, accepted: delivered.accepted, wasted: delivered.wasted });
    addFx(game, { type: "delivery", q: 0, r: 0, color: unit.cargo.type });
    if (delivered.wasted > 0) addFx(game, { type: "overflow", q: 0, r: 0, color: unit.cargo.type, duration: 0.9 });
    unit.cargo = null;
  }
  unit.targetKey = null;
  unit.state = "idle";
  unit.timer = 0.35;
}

function moveUnit(game, unit, dt) {
  let remaining = dt;
  const speed = UNIT_SPEED * unitWeatherSpeed(game);
  while (remaining > 0 && (unit.state === "toNode" || unit.state === "toNest")) {
    const next = unit.path[unit.segment + 1];
    if (!next) {
      unit.state = unit.state === "toNode" ? "harvesting" : "unloading";
      unit.timer = unit.state === "harvesting" ? 1.05 : 0.38;
      break;
    }
    const need = (1 - unit.progress) / speed;
    const step = Math.min(remaining, need);
    unit.progress += step * speed;
    const from = unit.path[unit.segment];
    unit.aq = from.q + (next.q - from.q) * unit.progress;
    unit.ar = from.r + (next.r - from.r) * unit.progress;
    remaining -= step;
    if (unit.progress >= 0.9999) {
      unit.segment += 1;
      unit.progress = 0;
      unit.aq = next.q;
      unit.ar = next.r;
      if (unit.segment >= unit.path.length - 1) {
        unit.state = unit.state === "toNode" ? "harvesting" : "unloading";
        unit.timer = unit.state === "harvesting" ? 1.05 : 0.38;
        break;
      }
    }
  }
}

function updateUnit(game, unit, dt) {
  if (unit.state === "toNode" || unit.state === "toNest") {
    moveUnit(game, unit, dt);
    return;
  }
  unit.timer -= dt;
  if (unit.state === "harvesting") {
    if (unit.timer <= 0) finishNodeHarvest(game, unit);
    return;
  }
  if (unit.state === "unloading") {
    if (unit.timer <= 0) finishUnload(game, unit);
    return;
  }
  if (unit.timer <= 0) assignTarget(game, unit);
}

function enemyCell(enemy) {
  return roundAxial(Number(enemy.aq) || 0, Number(enemy.ar) || 0);
}

function enemyStats(enemy) {
  return ENEMY_KINDS[enemy.kind] || ENEMY_KINDS.louse;
}

function damageCore(game, cause, amount = 1) {
  if (game.coreArmor > 0) {
    game.coreArmor = Math.max(0, game.coreArmor - 1);
    addFx(game, { type: "coreArmorBreak", q: 0, r: 0, duration: 0.8 });
    emit(game, { type: "coreArmorBreak", hp: game.coreHp });
    return;
  }
  game.coreHp = Math.max(0, game.coreHp - amount);
  game.defeatCause = ENEMY_KIND_SET.has(cause) ? cause : "louse";
  addFx(game, { type: "coreHit", q: 0, r: 0, duration: 0.8 });
  emit(game, { type: "coreHit", hp: game.coreHp, cause: game.defeatCause });
  if (game.coreHp <= 0 && !game.outcome) {
    game.outcome = "defeat";
    emit(game, { type: "defeat", cause: game.defeatCause });
  }
}

function startEnemyMoving(enemy, path, state) {
  if (!path || path.length < 2) {
    enemy.state = "idle";
    enemy.timer = 0.8;
    enemy.path = [];
    return false;
  }
  enemy.state = state;
  enemy.path = path;
  enemy.segment = 0;
  enemy.progress = 0;
  return true;
}

function buildingTarget(game, type, id) {
  if (type === "beacon") return game.beacons.find((beacon) => beacon.id === id) || null;
  if (type === "guard") return game.guards.find((guard) => guard.id === id) || null;
  if (type === "foreman") {
    const foreman = game.foreman;
    if (!foreman || foreman.state === "down" || foreman.hp <= 0) return null;
    return { ...foreman, q: Math.round(foreman.aq), r: Math.round(foreman.ar), shield: 0 };
  }
  if (type === "turret") return game.turrets.find((turret) => turret.id === id) || null;
  if (type === "support") return game.support.find((structure) => structure.id === id) || null;
  if (type === "nest") return { id: 0, q: 0, r: 0 };
  return null;
}

function pickEnemyTarget(game, enemy) {
  const start = enemyCell(enemy);
  const decoys = game.support
    .filter((structure) => structure.kind === "decoy")
    .filter((structure) => distance(start, structure) <= SUPPORT_KINDS.decoy.range)
    .map((structure) => ({ type: "support", id: structure.id, q: structure.q, r: structure.r }));
  const targets = [
    ...game.beacons.map((beacon) => ({ type: "beacon", id: beacon.id, q: beacon.q, r: beacon.r })),
    ...game.guards.map((guard) => ({ type: "guard", id: guard.id, q: Math.round(guard.aq), r: Math.round(guard.ar) })),
    ...(game.foreman && game.foreman.state !== "down"
      ? [{
        type: "foreman",
        id: 0,
        q: Math.round(game.foreman.aq),
        r: Math.round(game.foreman.ar),
      }]
      : []),
    ...game.turrets.map((turret) => ({ type: "turret", id: turret.id, q: turret.q, r: turret.r })),
    ...game.support
      .filter((structure) => structure.kind !== "decoy")
      .map((structure) => ({ type: "support", id: structure.id, q: structure.q, r: structure.r })),
    { type: "nest", id: 0, q: 0, r: 0 },
  ];
  let best = null;
  for (const target of decoys.length ? decoys : targets) {
    const path = game.world.findPath(start, { q: target.q, r: target.r });
    if (!path) continue;
    const score =
      path.length * 10 +
      (target.type === "nest" ? 2 : 0) +
      (target.type === "foreman" ? 4 : 0);
    if (!best || score < best.score) best = { ...target, path, score };
  }
  if (!best) {
    enemy.state = "idle";
    enemy.timer = 2;
    return false;
  }
  enemy.targetType = best.type;
  enemy.targetId = best.id;
  if (enemy.kind === "burrower") {
    const stats = enemyStats(enemy);
    enemy.burrowFromQ = enemy.aq;
    enemy.burrowFromR = enemy.ar;
    enemy.burrowToQ = best.q;
    enemy.burrowToR = best.r;
    enemy.path = [];
    enemy.state = "burrowing";
    enemy.timer = stats.burrowTime;
    addFx(game, { type: "burrowStart", q: Math.round(enemy.aq), r: Math.round(enemy.ar), duration: 0.7 });
    emit(game, { type: "burrowStart", kind: "burrower" });
    return true;
  }
  if (enemy.kind === "spitter" && startSpitterWindup(game, enemy, { q: best.q, r: best.r })) {
    return true;
  }
  if (!startEnemyMoving(enemy, best.path, "toTarget")) {
    enemy.state = "chewing";
    enemy.timer = 0.8;
  }
  return true;
}

function removeBeacon(game, beacon) {
  game.beacons = game.beacons.filter((entry) => entry !== beacon);
  game.units = game.units.filter((unit) => unit.beaconId !== beacon.id);
  game.guards = game.guards.filter((guard) => guard.beaconId !== beacon.id);
  game.stats.beaconsLost += 1;
  addFx(game, { type: "beaconLost", q: beacon.q, r: beacon.r, duration: 1.2 });
  emit(game, { type: "beaconLost", q: beacon.q, r: beacon.r, id: beacon.id });
}

function removeGuard(game, guard) {
  game.guards = game.guards.filter((entry) => entry !== guard);
  game.stats.guardsLost += 1;
  addFx(game, { type: "guardLost", q: Math.round(guard.aq), r: Math.round(guard.ar), duration: 0.8 });
  emit(game, { type: "guardLost", id: guard.id });
}

function removeSupport(game, structure) {
  game.support = game.support.filter((entry) => entry !== structure);
  if (structure.kind === "wasp") {
    const lost = game.wasps.filter((wasp) => wasp.hiveId === structure.id);
    game.wasps = game.wasps.filter((wasp) => wasp.hiveId !== structure.id);
    for (const wasp of lost) {
      addFx(game, { type: "waspLost", q: wasp.aq, r: wasp.ar, duration: 0.8 });
    }
  }
  game.stats.supportsLost += 1;
  addFx(game, { type: "guardLost", q: structure.q, r: structure.r, duration: 0.8 });
  emit(game, { type: "supportLost", kind: structure.kind, id: structure.id });
}

function removeTurret(game, turret) {
  game.turrets = game.turrets.filter((entry) => entry !== turret);
  game.stats.turretsLost += 1;
  addFx(game, { type: "beaconLost", q: turret.q, r: turret.r, duration: 1 });
  emit(game, { type: "turretLost", q: turret.q, r: turret.r, id: turret.id });
}

function removeEnemyNest(game, nest) {
  game.enemyNests = game.enemyNests.filter((entry) => entry !== nest);
  if (game.combatFocus?.type === "nest" && game.combatFocus.id === nest.id) {
    clearCombatFocus(game, "lost");
  }
  game.stats.nestsDestroyed += 1;
  gainResource(game, "bolt", 2);
  gainResource(game, "fiber", 1);
  addFx(game, { type: "nestDestroyed", q: nest.q, r: nest.r, duration: 1.4 });
  emit(game, { type: "nestDestroyed", q: nest.q, r: nest.r, id: nest.id });
  checkOutcome(game);
}

function checkOutcome(game) {
  if (game.outcome) return;
  if (game.coreHp <= 0) {
    game.outcome = "defeat";
    emit(game, { type: "defeat", cause: game.defeatCause || "louse" });
    return;
  }
  if (game.victoryAcknowledged) return;
  if (!game.bossSpawned && game.stats.nestsDestroyed >= REGULAR_NEST_LIMIT && game.enemyNests.length === 0) {
    if (maybeSpawnBoss(game)) return;
  }
  if (
    game.bossSpawned &&
    game.enemyNests.length === 0 &&
    game.enemies.length === 0
  ) {
    game.outcome = "victory";
    emit(game, { type: "victory" });
  }
}

function damageEnemyTarget(game, enemy) {
  const target = buildingTarget(game, enemy.targetType, enemy.targetId);
  if (!target) {
    enemy.state = "idle";
    enemy.timer = 0.4;
    return;
  }
  if (enemy.targetType === "nest") {
    const types = ["bolt", "fiber", "cell"];
    const type = types.find((entry) => (game.resources[entry] || 0) > 0);
    if (type) {
      game.resources[type] -= 1;
      game.stats.stolen += 1;
      emit(game, { type: "theft", resource: type, q: target.q, r: target.r });
      addFx(game, { type: "theft", q: target.q, r: target.r, color: type, duration: 0.9 });
    }
    damageCore(game, enemy.kind);
    const home = game.enemyNests.find((nest) => nest.id === enemy.nestId);
    if (home) {
      const path = game.world.findPath({ q: target.q, r: target.r }, { q: home.q, r: home.r });
      if (startEnemyMoving(enemy, path, "returning")) return;
    }
    enemy.state = "idle";
    enemy.timer = 1.5;
    return;
  }
  if (enemy.targetType === "foreman") {
    const foreman = game.foreman;
    if (!foreman || foreman.state === "down") {
      enemy.state = "idle";
      enemy.timer = 0.4;
      return;
    }
    if (distance(nearestCell(foreman), enemyCell(enemy)) > 1.5) {
      enemy.state = "idle";
      enemy.timer = 0.25;
      return;
    }
    const stats = enemyStats(enemy);
    foreman.hp = Math.max(0, foreman.hp - stats.damage);
    addFx(game, { type: "foremanHit", q: target.q, r: target.r, duration: 0.4 });
    emit(game, { type: "foremanHit", hp: foreman.hp });
    if (foreman.hp <= 0) {
      downForeman(game);
      enemy.state = "idle";
      enemy.timer = 0.7;
      return;
    }
    enemy.state = "chewing";
    enemy.timer = 0.9;
    return;
  }
  const stats = enemyStats(enemy);
  if (target.shield > 0) {
    target.shield = 0;
    addFx(game, { type: "shieldBreak", q: target.q, r: target.r, duration: 0.5 });
    emit(game, { type: "shieldBreak" });
    enemy.state = "chewing";
    enemy.timer = 0.9;
    return;
  }
  target.hp -= stats.damage;
  addFx(game, { type: "enemyHit", q: target.q, r: target.r, duration: 0.35 });
  emit(game, { type: "enemyHit", target: enemy.targetType, id: target.id });
  if (target.hp <= 0) {
    if (enemy.targetType === "beacon") removeBeacon(game, target);
    else if (enemy.targetType === "guard") removeGuard(game, target);
    else if (enemy.targetType === "support") removeSupport(game, target);
    else removeTurret(game, target);
    enemy.state = "idle";
    enemy.timer = 0.7;
    return;
  }
  enemy.state = "chewing";
  enemy.timer = 0.9;
}

function arriveEnemy(game, enemy) {
  if (enemy.state === "returning") {
    enemy.state = "idle";
    enemy.timer = 2.4;
    return;
  }
  const target = buildingTarget(game, enemy.targetType, enemy.targetId);
  if (!target) {
    enemy.state = "idle";
    enemy.timer = 0.3;
    return;
  }
  enemy.state = "chewing";
  enemy.timer = 0.55;
  addFx(game, { type: "enemyAttack", q: target.q, r: target.r, duration: 0.5 });
}

function moveEnemy(game, enemy, dt) {
  let remaining = dt;
  const stats = enemyStats(enemy);
  const speed = stats.speed * enemyWeatherSpeed(game);
  while (remaining > 0 && (enemy.state === "toTarget" || enemy.state === "returning")) {
    const next = enemy.path[enemy.segment + 1];
    if (!next) {
      arriveEnemy(game, enemy);
      break;
    }
    const need = (1 - enemy.progress) / speed;
    const step = Math.min(remaining, need);
    enemy.progress += step * speed;
    const from = enemy.path[enemy.segment];
    enemy.aq = from.q + (next.q - from.q) * enemy.progress;
    enemy.ar = from.r + (next.r - from.r) * enemy.progress;
    remaining -= step;
    if (enemy.progress >= 0.9999) {
      enemy.segment += 1;
      enemy.progress = 0;
      enemy.aq = next.q;
      enemy.ar = next.r;
      if (enemy.segment >= enemy.path.length - 1) {
        arriveEnemy(game, enemy);
        break;
      }
    }
  }
}

function startSpitterWindup(game, enemy, target) {
  const stats = enemyStats(enemy);
  if (!target || distance(enemyCell(enemy), target) > stats.range) return false;
  enemy.state = "winding";
  enemy.timer = stats.windup;
  enemy.path = [];
  addFx(game, { type: "enemyTelegraph", q: Math.round(enemy.aq), r: Math.round(enemy.ar), duration: stats.windup });
  emit(game, { type: "enemyTelegraph", kind: enemy.kind });
  return true;
}

function fireSpitterProjectile(game, enemy) {
  const target = buildingTarget(game, enemy.targetType, enemy.targetId);
  if (!target) {
    enemy.state = "idle";
    enemy.timer = 0.5;
    return;
  }
  const stats = enemyStats(enemy);
  const start = enemyCell(enemy);
  const distanceToTarget = distance(start, target);
  game.projectiles.push({
    id: game.nextId++,
    kind: "acid",
    enemyKind: enemy.kind,
    fromQ: start.q,
    fromR: start.r,
    q: target.q,
    r: target.r,
    targetType: enemy.targetType,
    targetId: enemy.targetId,
    time: 0,
    duration: Math.max(0.18, distanceToTarget / stats.projectileSpeed),
    damage: stats.damage,
  });
  addFx(game, { type: "enemyShot", q: start.q, r: start.r, duration: 0.3 });
  emit(game, { type: "enemyShot", kind: enemy.kind });
  enemy.state = "recover";
  enemy.timer = stats.cooldown;
}

function resolveProjectile(game, projectile) {
  const target = buildingTarget(game, projectile.targetType, projectile.targetId);
  if (!target) return;
  if (projectile.targetType === "nest") {
    damageCore(game, projectile.enemyKind, projectile.damage);
  } else if (projectile.targetType === "foreman") {
    const foreman = game.foreman;
    if (!foreman || foreman.state === "down") return;
    if (distance({ q: projectile.q, r: projectile.r }, nearestCell(foreman)) > 1.5) return;
    foreman.hp = Math.max(0, foreman.hp - projectile.damage);
    addFx(game, { type: "foremanHit", q: target.q, r: target.r, duration: 0.4 });
    emit(game, { type: "foremanHit", hp: foreman.hp });
    if (foreman.hp <= 0) downForeman(game);
  } else {
    if (target.shield > 0) {
      target.shield = 0;
      addFx(game, { type: "shieldBreak", q: target.q, r: target.r, duration: 0.5 });
      emit(game, { type: "shieldBreak" });
      return;
    }
    target.hp -= projectile.damage;
    addFx(game, { type: "enemyHit", q: target.q, r: target.r, duration: 0.35 });
    emit(game, { type: "projectileHit", kind: projectile.enemyKind, target: projectile.targetType });
    if (target.hp <= 0) {
      if (projectile.targetType === "beacon") removeBeacon(game, target);
      else if (projectile.targetType === "guard") removeGuard(game, target);
      else if (projectile.targetType === "support") removeSupport(game, target);
      else removeTurret(game, target);
    }
  }
}

function updateProjectiles(game, dt) {
  for (const projectile of [...game.projectiles]) {
    projectile.time += dt;
    if (projectile.time < projectile.duration) continue;
    resolveProjectile(game, projectile);
    game.projectiles = game.projectiles.filter((entry) => entry !== projectile);
  }
}

function playerStructures(game, includeCore = false) {
  const structures = [
    ...game.beacons.map((beacon) => ({ type: "beacon", ref: beacon })),
    ...game.turrets.map((turret) => ({ type: "turret", ref: turret })),
    ...game.guards.map((guard) => ({ type: "guard", ref: guard })),
    ...game.support.map((structure) => ({ type: "support", ref: structure })),
  ];
  if (includeCore) structures.push({ type: "core", ref: { q: 0, r: 0, hp: game.coreHp, maxHp: game.coreMaxHp } });
  return structures;
}

function updateSupports(game, dt) {
  for (const structure of game.support) {
    const data = SUPPORT_KINDS[structure.kind];
    structure.cooldown = Math.max(0, structure.cooldown - dt);
    if (structure.kind === "repair" && structure.cooldown <= 0) {
      let target = null;
      let ratio = 1;
      for (const entry of playerStructures(game)) {
        const ref = entry.ref;
        if (entry.type === "support" && ref.id === structure.id) continue;
        if (ref.hp >= ref.maxHp) continue;
        const q = entry.type === "guard" ? Math.round(ref.aq) : ref.q;
        const r = entry.type === "guard" ? Math.round(ref.ar) : ref.r;
        if (distance(structure, { q, r }) > data.range) continue;
        const nextRatio = ref.hp / ref.maxHp;
        if (nextRatio < ratio) {
          ratio = nextRatio;
          target = { entry, q, r };
        }
      }
      if (target) {
        target.entry.ref.hp = Math.min(target.entry.ref.maxHp, target.entry.ref.hp + 1);
        structure.cooldown = data.interval;
        addFx(game, { type: "repair", q: target.q, r: target.r, duration: 0.6 });
        emit(game, { type: "repair", kind: target.entry.type });
      }
    } else if (structure.kind === "pylon" && structure.cooldown <= 0) {
      let granted = false;
      for (const entry of playerStructures(game)) {
        const ref = entry.ref;
        const q = entry.type === "guard" ? Math.round(ref.aq) : ref.q;
        const r = entry.type === "guard" ? Math.round(ref.ar) : ref.r;
        if (distance(structure, { q, r }) > data.range) continue;
        if (ref.shield > 0) continue;
        ref.shield = 1;
        addFx(game, { type: "shield", q, r, duration: 0.5 });
        granted = true;
      }
      if (granted) {
        structure.cooldown = data.interval;
        emit(game, { type: "shield" });
      }
    } else if (structure.kind === "converter" && structure.cooldown <= 0) {
      const cap = resourceCap(game);
      const types = ["bolt", "fiber", "cell"];
      const source = types.find((type) => (game.resources[type] || 0) >= cap);
      if (source) {
        const target = types
          .filter((type) => type !== source && (game.resources[type] || 0) < cap)
          .sort((a, b) => (game.resources[a] || 0) - (game.resources[b] || 0))[0];
        if (target) {
          game.resources[source] -= 2;
          game.resources[target] += 1;
          structure.cooldown = data.interval;
          addFx(game, { type: "convert", q: structure.q, r: structure.r, color: target, duration: 0.8 });
          emit(game, { type: "convert", from: source, to: target });
        }
      }
    }
  }
}

function waspThreatPriority(enemy) {
  if (enemy.kind === "spitter") return 0;
  if (enemy.kind === "burrower") return 1;
  if (enemy.kind === "swarm") return 2;
  return 3;
}

function waspHoverPoint(wasp, hive, time) {
  const angle = wasp.orbit + time * 0.72;
  return {
    q: hive.q + Math.cos(angle) * 0.5,
    r: hive.r + Math.sin(angle) * 0.34,
  };
}

function moveWaspToward(wasp, q, r, dt, speed = WASP_SPEED) {
  const dq = q - wasp.aq;
  const dr = r - wasp.ar;
  const distanceToGoal = Math.hypot(dq, dr);
  if (distanceToGoal < 0.001) return 0;
  const step = Math.min(distanceToGoal, speed * dt);
  wasp.aq += (dq / distanceToGoal) * step;
  wasp.ar += (dr / distanceToGoal) * step;
  wasp.heading = Math.atan2(dr, dq);
  return distanceToGoal - step;
}

function findWaspTarget(game, hive) {
  const focus = game.combatFocus;
  if (focus?.type === "enemy") {
    const focused = game.enemies.find((enemy) => enemy.id === focus.id);
    if (
      focused &&
      focused.state !== "burrowing" &&
      distance(hive, enemyCell(focused)) <= WASP_RANGE
    ) {
      return focused;
    }
  }
  let target = null;
  let bestPriority = Infinity;
  let bestDistance = Infinity;
  for (const enemy of game.enemies) {
    if (enemy.state === "burrowing") continue;
    const d = distance(hive, enemyCell(enemy));
    if (d > WASP_RANGE) continue;
    const priority = waspThreatPriority(enemy);
    if (priority < bestPriority || (priority === bestPriority && d < bestDistance)) {
      target = enemy;
      bestPriority = priority;
      bestDistance = d;
    }
  }
  return target;
}

function updateWasps(game, dt) {
  for (const wasp of [...game.wasps]) {
    const hive = game.support.find((structure) => structure.id === wasp.hiveId && structure.kind === "wasp");
    if (!hive) {
      game.wasps = game.wasps.filter((entry) => entry !== wasp);
      continue;
    }
    wasp.cooldown = Math.max(0, wasp.cooldown - dt);
    if (wasp.state === "recharge") {
      const remaining = moveWaspToward(wasp, hive.q, hive.r, dt, WASP_SPEED * 1.12);
      if (remaining > 0.08) continue;
      wasp.timer = Math.max(0, wasp.timer - dt);
      if (wasp.timer <= 0) {
        wasp.charge = wasp.maxCharge;
        wasp.state = "patrol";
        wasp.cooldown = 0.2;
        wasp.targetId = null;
        addFx(game, { type: "waspReady", q: hive.q, r: hive.r, duration: 0.75 });
        emit(game, { type: "waspReady", id: wasp.id });
      }
      continue;
    }

    let target = game.enemies.find((enemy) => enemy.id === wasp.targetId);
    if (
      target &&
      (target.state === "burrowing" ||
        !game.enemies.includes(target) ||
        distance(hive, enemyCell(target)) > WASP_RANGE + 0.35)
    ) {
      target = null;
      wasp.targetId = null;
    }
    const focusedEnemy = game.combatFocus?.type === "enemy"
      ? game.enemies.find((enemy) => enemy.id === game.combatFocus.id)
      : null;
    if (
      focusedEnemy &&
      focusedEnemy.state !== "burrowing" &&
      distance(hive, enemyCell(focusedEnemy)) <= WASP_RANGE &&
      target?.id !== focusedEnemy.id
    ) {
      target = null;
      wasp.targetId = null;
    }
    if (!target) target = findWaspTarget(game, hive);

    if (!target) {
      wasp.state = "patrol";
      wasp.targetId = null;
      const hover = waspHoverPoint(wasp, hive, game.elapsed);
      moveWaspToward(wasp, hover.q, hover.r, dt, 1.8);
      continue;
    }

    wasp.state = "hunt";
    if (wasp.targetId !== target.id) {
      wasp.targetId = target.id;
      emit(game, { type: "waspLock", id: wasp.id, enemyId: target.id });
    }
    const remaining = moveWaspToward(wasp, target.aq, target.ar, dt);
    if (remaining > WASP_STING_RANGE || wasp.cooldown > 0) continue;

    const targetCell = enemyCell(target);
    wasp.cooldown = WASP_INTERVAL * weaponWeatherCooldown(game);
    wasp.charge = Math.max(0, wasp.charge - 1);
    target.hp -= 1;
    addFx(game, { type: "waspSting", q: targetCell.q, r: targetCell.r, duration: 0.32 });
    emit(game, { type: "waspSting", id: wasp.id, enemyId: target.id });
    if (target.hp <= 0) killEnemy(game, target);
    if (wasp.charge <= 0) {
      wasp.state = "recharge";
      wasp.timer = WASP_RELOAD_TIME;
      wasp.targetId = null;
      addFx(game, { type: "waspRecharge", q: wasp.aq, r: wasp.ar, duration: 0.75 });
      emit(game, { type: "waspRecharge", id: wasp.id, hiveId: hive.id });
    }
  }
}

function updateEnemy(game, enemy, dt) {
  if (enemy.state === "burrowing") {
    const stats = enemyStats(enemy);
    enemy.timer -= dt;
    const progress = clamp01(1 - enemy.timer / stats.burrowTime);
    enemy.aq = enemy.burrowFromQ + (enemy.burrowToQ - enemy.burrowFromQ) * progress;
    enemy.ar = enemy.burrowFromR + (enemy.burrowToR - enemy.burrowFromR) * progress;
    if (enemy.timer <= 0) {
      enemy.aq = enemy.burrowToQ;
      enemy.ar = enemy.burrowToR;
      enemy.state = "chewing";
      enemy.timer = 0.55;
      addFx(game, { type: "burrowEmerge", q: enemy.burrowToQ, r: enemy.burrowToR, duration: 0.8 });
      emit(game, { type: "burrowEmerge", kind: "burrower" });
    }
    return;
  }
  if (enemy.state === "winding") {
    enemy.timer -= dt;
    if (enemy.timer <= 0) fireSpitterProjectile(game, enemy);
    return;
  }
  if (enemy.state === "recover") {
    enemy.timer -= dt;
    if (enemy.timer <= 0) pickEnemyTarget(game, enemy);
    return;
  }
  if (enemy.state === "toTarget" || enemy.state === "returning") {
    if (enemy.kind === "spitter") {
      const target = buildingTarget(game, enemy.targetType, enemy.targetId);
      if (startSpitterWindup(game, enemy, target)) return;
    }
    moveEnemy(game, enemy, dt);
    if (enemy.state === "toTarget" && enemy.kind === "spitter") {
      const target = buildingTarget(game, enemy.targetType, enemy.targetId);
      startSpitterWindup(game, enemy, target);
    }
    return;
  }
  enemy.timer -= dt;
  if (enemy.state === "chewing") {
    if (enemy.timer <= 0) damageEnemyTarget(game, enemy);
    return;
  }
  if (enemy.timer <= 0) pickEnemyTarget(game, enemy);
}

function nextEnemyKind(nest) {
  const phases = NEST_PHASE_SEQUENCES[nest.variant] || NEST_PHASE_SEQUENCES.brood;
  const phaseIndex = Math.max(0, Math.min(phases.length - 1, (nest.phase || 1) - 1));
  const sequence = phases[phaseIndex] || NEST_VARIANTS.brood;
  const kind = sequence[nest.spawnCount % sequence.length];
  nest.spawnCount += 1;
  return kind;
}

function spawnEnemy(game, nest, kind) {
  const stats = ENEMY_KINDS[kind] || ENEMY_KINDS.louse;
  const enemy = {
    id: game.nextId++,
    nestId: nest.id,
    aq: nest.q,
    ar: nest.r,
    kind,
    hp: stats.hp,
    maxHp: stats.hp,
    state: "idle",
    timer: 1.3,
    targetType: null,
    targetId: null,
    path: [],
    segment: 0,
    progress: 0,
    burrowFromQ: nest.q,
    burrowFromR: nest.r,
    burrowToQ: nest.q,
    burrowToR: nest.r,
  };
  game.enemies.push(enemy);
  addFx(game, { type: "enemySpawn", q: nest.q, r: nest.r, duration: 0.7 });
  emit(game, { type: "enemySpawn", nestId: nest.id, kind });
}

function maxNestPhase(nest) {
  return nest.variant === "boss" ? 3 : 2;
}

function phaseForNestHp(nest) {
  if (nest.variant === "boss") {
    if (nest.hp * 3 <= nest.maxHp) return 3;
    if (nest.hp * 3 <= nest.maxHp * 2) return 2;
    return 1;
  }
  return nest.hp * 2 <= nest.maxHp ? 2 : 1;
}

function nestSpawnInterval(nest) {
  const intervals = NEST_PHASE_INTERVALS[nest.variant] || NEST_PHASE_INTERVALS.brood;
  return intervals[Math.max(0, Math.min(intervals.length - 1, (nest.phase || 1) - 1))];
}

function syncNestPhase(game, nest) {
  const required = Math.max(1, Math.min(maxNestPhase(nest), phaseForNestHp(nest)));
  const current = Math.max(1, Math.min(maxNestPhase(nest), safeInt(nest.phase, 1, 1, maxNestPhase(nest))));
  if (required <= current) {
    nest.phase = current;
    return false;
  }
  nest.phase = required;
  addFx(game, {
    type: "nestPhase",
    q: nest.q,
    r: nest.r,
    variant: nest.variant,
    phase: required,
    duration: nest.variant === "boss" ? 1.8 : 1.15,
  });
  emit(game, {
    type: "nestPhase",
    id: nest.id,
    q: nest.q,
    r: nest.r,
    variant: nest.variant,
    phase: required,
  });
  const cap = nest.variant === "boss" ? BOSS_ENEMY_PER_NEST : ENEMY_PER_NEST;
  let alive = game.enemies.filter((enemy) => enemy.nestId === nest.id).length;
  const reinforcements = required >= 3 ? 2 : 1;
  for (let index = 0; index < reinforcements && alive < cap; index += 1) {
    spawnEnemy(game, nest, nextEnemyKind(nest));
    alive += 1;
  }
  nest.timer = Math.min(Math.max(0.4, nest.timer), nestSpawnInterval(nest));
  return true;
}

function updateEnemyNests(game, dt) {
  for (const nest of game.enemyNests) {
    syncNestPhase(game, nest);
    nest.timer -= dt;
    if (nest.timer > 0) continue;
    const alive = game.enemies.filter((enemy) => enemy.nestId === nest.id).length;
    const cap = nest.variant === "boss" ? BOSS_ENEMY_PER_NEST : ENEMY_PER_NEST;
    if (alive < cap) {
      const kind = nextEnemyKind(nest);
      const count = kind === "swarm" ? 2 : 1;
      for (let index = 0; index < count && alive + index < cap; index += 1) {
        spawnEnemy(game, nest, kind);
      }
    }
    nest.timer = nestSpawnInterval(nest);
  }
}

function updateEnemies(game, dt) {
  for (const enemy of [...game.enemies]) updateEnemy(game, enemy, dt);
}

function killEnemy(game, enemy) {
  game.enemies = game.enemies.filter((entry) => entry !== enemy);
  if (game.combatFocus?.type === "enemy" && game.combatFocus.id === enemy.id) {
    clearCombatFocus(game, "lost");
  }
  game.stats.kills += 1;
  emit(game, { type: "enemyKilled" });
  checkOutcome(game);
}

function downForeman(game) {
  const foreman = game.foreman;
  if (!foreman || foreman.state === "down") return;
  addFx(game, {
    type: "foremanDown",
    q: Math.round(foreman.aq),
    r: Math.round(foreman.ar),
    duration: 1,
  });
  foreman.hp = 0;
  foreman.state = "down";
  foreman.respawn = FOREMAN_RESPAWN_TIME;
  foreman.timer = 0;
  foreman.cooldown = 0;
  foreman.aq = 0;
  foreman.ar = 0;
  foreman.path = [];
  foreman.segment = 0;
  foreman.progress = 0;
  emit(game, { type: "foremanDown", respawn: FOREMAN_RESPAWN_TIME });
}

function reviveForeman(game) {
  const foreman = game.foreman;
  if (!foreman) return;
  foreman.hp = foreman.maxHp;
  foreman.state = "idle";
  foreman.respawn = 0;
  foreman.timer = 0;
  foreman.cooldown = 0.5;
  foreman.aq = 0;
  foreman.ar = 0;
  foreman.path = [];
  foreman.segment = 0;
  foreman.progress = 0;
  addFx(game, { type: "build", q: 0, r: 0, color: "bolt", duration: 0.8 });
  emit(game, { type: "foremanRevived" });
}

function moveForeman(game, dt) {
  const foreman = game.foreman;
  let remaining = dt;
  const speed = FOREMAN_SPEED * unitWeatherSpeed(game);
  while (remaining > 0 && foreman.state === "moving") {
    const next = foreman.path[foreman.segment + 1];
    if (!next) {
      foreman.state = "idle";
      foreman.path = [];
      break;
    }
    const need = (1 - foreman.progress) / speed;
    const step = Math.min(remaining, need);
    foreman.progress += step * speed;
    const from = foreman.path[foreman.segment];
    foreman.aq = from.q + (next.q - from.q) * foreman.progress;
    foreman.ar = from.r + (next.r - from.r) * foreman.progress;
    remaining -= step;
    if (foreman.progress >= 0.9999) {
      foreman.segment += 1;
      foreman.progress = 0;
      foreman.aq = next.q;
      foreman.ar = next.r;
      if (foreman.segment >= foreman.path.length - 1) {
        foreman.state = "idle";
        foreman.cooldown = 0.15;
        foreman.path = [];
        break;
      }
    }
  }
}

function repairTargetsNearForeman(game) {
  const foreman = game.foreman;
  const start = nearestCell(foreman);
  const targets = [];
  const addTarget = (type, id, q, r, entry) => {
    if (!entry || entry.hp >= entry.maxHp) return;
    if (distance(start, { q, r }) > FOREMAN_RANGE) return;
    targets.push({ type, id, q, r, entry });
  };
  if (game.coreHp < game.coreMaxHp) {
    addTarget("core", 0, 0, 0, { hp: game.coreHp, maxHp: game.coreMaxHp });
  }
  for (const beacon of game.beacons) addTarget("beacon", beacon.id, beacon.q, beacon.r, beacon);
  for (const guard of game.guards) {
    addTarget("guard", guard.id, Math.round(guard.aq), Math.round(guard.ar), guard);
  }
  for (const turret of game.turrets) addTarget("turret", turret.id, turret.q, turret.r, turret);
  for (const structure of game.support) addTarget("support", structure.id, structure.q, structure.r, structure);
  targets.sort((a, b) => a.entry.hp / a.entry.maxHp - b.entry.hp / b.entry.maxHp);
  return targets;
}

function updateForeman(game, dt) {
  const foreman = game.foreman;
  if (!foreman) return;
  if (foreman.state === "down") {
    foreman.respawn = Math.max(0, foreman.respawn - dt);
    if (foreman.respawn <= 0) reviveForeman(game);
    return;
  }
  if (foreman.state === "moving") {
    moveForeman(game, dt);
    return;
  }
  if (foreman.state === "repairing" || foreman.state === "attacking") {
    foreman.timer = Math.max(0, foreman.timer - dt);
    if (foreman.timer === 0) foreman.state = "idle";
    return;
  }
  foreman.cooldown = Math.max(0, foreman.cooldown - dt);
  if (foreman.cooldown > 0) return;

  let target = null;
  let bestPriority = Infinity;
  let bestDistance = Infinity;
  for (const enemy of game.enemies) {
    if (enemy.state === "burrowing") continue;
    const d = distance(nearestCell(foreman), enemyCell(enemy));
    const priority =
      game.combatFocus?.type === "enemy" && enemy.id === game.combatFocus.id
        ? -1
        : enemyThreatPriority(enemy);
    if (d <= FOREMAN_RANGE && (priority < bestPriority || (priority === bestPriority && d < bestDistance))) {
      bestPriority = priority;
      bestDistance = d;
      target = enemy;
    }
  }
  if (target) {
    const targetCell = enemyCell(target);
    foreman.state = "attacking";
    foreman.timer = 0.24;
    foreman.cooldown = FOREMAN_ATTACK_INTERVAL;
    addFx(game, {
      type: "foremanStrike",
      q: targetCell.q,
      r: targetCell.r,
      duration: 0.32,
    });
    emit(game, { type: "foremanAttack", kind: target.kind });
    target.hp -= 1;
    if (target.hp <= 0) {
      addFx(game, { type: "enemyHit", q: targetCell.q, r: targetCell.r, duration: 0.3 });
      killEnemy(game, target);
    }
    return;
  }

  const repair = repairTargetsNearForeman(game)[0];
  if (!repair) return;
  foreman.state = "repairing";
  foreman.timer = 0.36;
  foreman.cooldown = FOREMAN_REPAIR_INTERVAL;
  if (repair.type === "core") {
    game.coreHp = Math.min(game.coreMaxHp, game.coreHp + 1);
  } else {
    repair.entry.hp = Math.min(repair.entry.maxHp, repair.entry.hp + 1);
  }
  addFx(game, {
    type: "foremanRepair",
    q: repair.q,
    r: repair.r,
    duration: 0.75,
  });
  emit(game, { type: "foremanRepair", target: repair.type, id: repair.id });
}

function updateGuards(game, dt) {
  for (const guard of game.guards) {
    guard.cooldown = Math.max(0, guard.cooldown - dt);
    if (guard.cooldown > 0) continue;
    let target = null;
    let best = Infinity;
    const focus = game.combatFocus;
    const focusedEnemy = focus?.type === "enemy"
      ? game.enemies.find((enemy) => enemy.id === focus.id)
      : null;
    if (
      focusedEnemy &&
      focusedEnemy.state !== "burrowing" &&
      distance(guard, enemyCell(focusedEnemy)) <= GUARD_RANGE
    ) {
      target = focusedEnemy;
    } else {
      for (const enemy of game.enemies) {
        if (enemy.state === "burrowing") continue;
        const d = distance(guard, enemyCell(enemy));
        if (d <= GUARD_RANGE && d < best) {
          best = d;
          target = enemy;
        }
      }
    }
    if (!target) continue;
    guard.cooldown = GUARD_INTERVAL * weaponWeatherCooldown(game);
    const targetCell = enemyCell(target);
    addFx(game, {
      type: "shot",
      q: Math.round(guard.aq),
      r: Math.round(guard.ar),
      toQ: targetCell.q,
      toR: targetCell.r,
      duration: 0.16,
    });
    emit(game, { type: "guardShot" });
    target.hp -= 1;
    if (target.hp <= 0) {
      addFx(game, { type: "enemyHit", q: targetCell.q, r: targetCell.r, duration: 0.3 });
      killEnemy(game, target);
    }
  }
}

function enemyThreatPriority(enemy) {
  if (enemy.kind === "spitter") return 0;
  if (enemy.kind === "burrower") return 1;
  if (enemy.kind === "swarm") return 2;
  return 3;
}

function updateTurrets(game, dt) {
  for (const turret of game.turrets) {
    turret.cooldown = Math.max(0, turret.cooldown - dt);
    if (turret.cooldown > 0) continue;
    let target = null;
    let targetKind = null;
    let bestDistance = Infinity;
    let bestPriority = Infinity;
    const focus = game.combatFocus;
    const focusedNest = focus?.type === "nest"
      ? game.enemyNests.find((nest) => nest.id === focus.id)
      : null;
    if (focusedNest && distance(turret, focusedNest) <= TURRET_RANGE) {
      target = focusedNest;
      targetKind = "nest";
      bestPriority = -1;
    } else {
      for (const enemy of game.enemies) {
        if (enemy.state === "burrowing") continue;
        const d = distance(turret, enemyCell(enemy));
        const priority =
          focus?.type === "enemy" && enemy.id === focus.id
            ? -1
            : enemyThreatPriority(enemy);
        if (d <= TURRET_RANGE && (priority < bestPriority || (priority === bestPriority && d < bestDistance))) {
          bestPriority = priority;
          bestDistance = d;
          target = enemy;
          targetKind = "enemy";
        }
      }
    }
    if (!target) {
      for (const nest of game.enemyNests) {
        const d = distance(turret, nest);
        if (d <= TURRET_RANGE && (bestPriority > 4 || (bestPriority === 4 && d < bestDistance))) {
          bestPriority = 4;
          bestDistance = d;
          target = nest;
          targetKind = "nest";
        }
      }
    }
    if (!target) continue;
    turret.cooldown = TURRET_INTERVAL * weaponWeatherCooldown(game);
    const targetCell = targetKind === "enemy" ? enemyCell(target) : target;
    addFx(game, {
      type: "shot",
      q: turret.q,
      r: turret.r,
      toQ: targetCell.q,
      toR: targetCell.r,
      duration: 0.16,
    });
    emit(game, { type: "turretShot" });
    target.hp -= 1;
    if (targetKind === "enemy") {
      addFx(game, { type: "enemyHit", q: targetCell.q, r: targetCell.r, duration: 0.3 });
      if (target.hp <= 0) killEnemy(game, target);
    } else if (target.hp <= 0) {
      removeEnemyNest(game, target);
    } else {
      syncNestPhase(game, target);
    }
  }
}

function updateFx(game, dt) {
  for (const fx of game.fx) fx.age += dt;
  game.fx = game.fx.filter((fx) => fx.age < fx.duration);
}

export function tick(game, dt) {
  const safeDt = Math.min(0.05, Math.max(0, Number(dt) || 0));
  if (safeDt === 0) return game;
  game.elapsed += safeDt;
  if (game.outcome) {
    updateFx(game, safeDt);
    return game;
  }
  updateWeather(game, safeDt);
  updateFocus(game, safeDt);
  updateProbes(game, safeDt);
  updateWorldEvents(game);
  updateEnemyNests(game, safeDt);
  updateSupports(game, safeDt);
  updateForeman(game, safeDt);
  updateGuards(game, safeDt);
  updateWasps(game, safeDt);
  updateEnemies(game, safeDt);
  updateProjectiles(game, safeDt);
  updateTurrets(game, safeDt);
  for (const unit of game.units) updateUnit(game, unit, safeDt);
  updateFx(game, safeDt);
  if (game.tutorial === "waitHarvest" && game.units.length > 0 && fogCostAvailable(game)) {
    game.tutorial = "revealFog";
    emit(game, { type: "tutorial", stage: "revealFog" });
  }
  checkOutcome(game);
  return game;
}

export function drainEvents(game) {
  return game.events.splice(0, game.events.length);
}

export function serialize(game) {
  const nodes = {};
  for (const tile of game.world.tiles.values()) {
    if (tile.revealed && tile.resource) nodes[tile.key] = tile.resource.remaining;
  }
  return {
    v: SAVE_VERSION,
    seed: game.seed,
    revealed: [...game.world.tiles.values()].filter((tile) => tile.revealed).map((tile) => tile.key),
    landmarks: [...game.world.tiles.values()]
      .filter((tile) => tile.landmark?.claimed)
      .map((tile) => tile.key),
    weather: {
      kind: game.weather.kind,
      remaining: Number(game.weather.remaining.toFixed(2)),
      nextIn: Number(game.weather.nextIn.toFixed(2)),
      index: safeInt(game.weather.index, 0),
      cycle: safeInt(game.weather.cycle, 0),
    },
    worldEventCursor: safeInt(game.worldEventCursor, 0, 0, WORLD_EVENT_ORDER.length),
    bossSpawned: Boolean(game.bossSpawned),
    nodes,
    resources: {
      bolt: safeInt(game.resources.bolt),
      fiber: safeInt(game.resources.fiber),
      cell: safeInt(game.resources.cell),
    },
    beacons: game.beacons.map(({ id, q, r, unitId, hp, maxHp, shield }) => ({ id, q, r, unitId, hp, maxHp, shield })),
    units: game.units.map((unit) => ({
      id: unit.id,
      beaconId: unit.beaconId,
      aq: Number(unit.aq.toFixed(3)),
      ar: Number(unit.ar.toFixed(3)),
      cargo: unit.cargo ? { type: unit.cargo.type, amount: unit.cargo.amount } : null,
      state: unit.state,
    })),
    guards: game.guards.map((guard) => ({
      id: guard.id,
      beaconId: guard.beaconId,
      aq: Number(guard.aq.toFixed(3)),
      ar: Number(guard.ar.toFixed(3)),
      hp: guard.hp,
      maxHp: guard.maxHp,
      shield: guard.shield,
    })),
    foreman: {
      aq: Number(game.foreman.aq.toFixed(3)),
      ar: Number(game.foreman.ar.toFixed(3)),
      hp: safeInt(game.foreman.hp, 0, 0, game.foreman.maxHp),
      maxHp: game.foreman.maxHp,
      state: game.foreman.state === "down" ? "down" : "idle",
      respawn: Math.max(0, Number(game.foreman.respawn) || 0),
    },
    harvestFocus: game.harvestFocus
      ? {
        q: game.harvestFocus.q,
        r: game.harvestFocus.r,
        key: game.harvestFocus.key,
        type: game.harvestFocus.type,
      }
      : null,
    combatFocus: game.combatFocus
      ? {
        type: game.combatFocus.type,
        id: game.combatFocus.id,
        remaining: Math.max(0, Number(game.combatFocus.remaining) || 0),
      }
      : null,
    turrets: game.turrets.map(({ id, q, r, hp, maxHp, shield }) => ({ id, q, r, hp, maxHp, shield })),
    support: game.support.map(({ id, kind, q, r, hp, maxHp, shield }) => ({
      id,
      kind,
      q,
      r,
      hp,
      maxHp,
      shield,
    })),
    wasps: game.wasps.map((wasp) => ({
      id: wasp.id,
      hiveId: wasp.hiveId,
      aq: Number(wasp.aq.toFixed(3)),
      ar: Number(wasp.ar.toFixed(3)),
      charge: safeInt(wasp.charge, 0, 0, WASP_CHARGE),
      state: wasp.state === "recharge" ? "recharge" : "patrol",
      timer: Math.max(0, Number(wasp.timer) || 0),
    })),
    enemyNests: game.enemyNests.map(({ id, q, r, hp, maxHp, timer, variant, phase, spawnCount }) => ({
      id,
      q,
      r,
      hp,
      maxHp,
      timer,
      variant,
      phase,
      spawnCount,
    })),
    enemies: game.enemies.map((enemy) => ({
      id: enemy.id,
      nestId: enemy.nestId,
      kind: enemy.kind || "louse",
      aq: Number(enemy.aq.toFixed(3)),
      ar: Number(enemy.ar.toFixed(3)),
      hp: enemy.hp,
      maxHp: enemy.maxHp,
      state: enemy.state,
      targetType: enemy.targetType,
      targetId: enemy.targetId,
    })),
    probes: game.probes.map(({ q, r, time, duration }) => ({ q, r, time, duration })),
    tutorial: game.tutorial,
    muted: Boolean(game.muted),
    contract: ["harvest", "defense", "engineering"].includes(game.contract) ? game.contract : null,
    contractRewarded: Boolean(game.contractRewarded),
    runRecorded: Boolean(game.runRecorded),
    runMode: game.runMode === "daily" ? "daily" : "standard",
    coreHp: safeInt(game.coreHp, game.coreMaxHp, 0, game.coreMaxHp),
    coreMaxHp: game.coreMaxHp,
    coreLevel: safeInt(game.coreLevel, 0, 0, 1),
    coreArmor: safeInt(game.coreArmor, 0, 0, 1),
    outcome: game.outcome === "victory" || game.outcome === "defeat" ? game.outcome : null,
    defeatCause: ENEMY_KIND_SET.has(game.defeatCause) ? game.defeatCause : null,
    victoryAcknowledged: Boolean(game.victoryAcknowledged),
    stats: {
      deliveries: safeInt(game.stats.deliveries),
      revealed: safeInt(game.stats.revealed),
      kills: safeInt(game.stats.kills),
      stolen: safeInt(game.stats.stolen),
      beaconsLost: safeInt(game.stats.beaconsLost),
      guardsLost: safeInt(game.stats.guardsLost),
      turretsLost: safeInt(game.stats.turretsLost),
      supportsLost: safeInt(game.stats.supportsLost),
      nestsDestroyed: safeInt(game.stats.nestsDestroyed),
      enemyNestsSpawned: safeInt(game.stats.enemyNestsSpawned),
      worldEvents: safeInt(game.stats.worldEvents),
      landmarks: safeInt(game.stats.landmarks),
      structuresBuilt: safeInt(game.stats.structuresBuilt),
    },
    nextId: safeInt(game.nextId, 1, 1),
  };
}

export function deserialize(raw, seed = WORLD_SEED) {
  let data = raw;
  if (typeof raw === "string") {
    try {
      data = JSON.parse(raw);
    } catch {
      return null;
    }
  }
  if (!data || typeof data !== "object" || data.v !== SAVE_VERSION || !Array.isArray(data.revealed)) {
    return null;
  }

  const hadBossField = typeof data.bossSpawned === "boolean";
  const resolvedSeed = Number.isFinite(Number(data.seed)) ? Number(data.seed) >>> 0 : seed >>> 0;
  const game = createGame(resolvedSeed);
  const maxRadius = data.revealed.reduce((max, key) => {
    const parts = String(key).split(",").map(Number);
    if (!Number.isInteger(parts[0]) || !Number.isInteger(parts[1])) return max;
    return Math.max(max, Math.abs(parts[0]), Math.abs(parts[1]), Math.abs(parts[0] + parts[1]));
  }, 2);
  game.world.ensureRadius(maxRadius + 2);

  for (const tile of game.world.tiles.values()) tile.revealed = false;
  for (const key of data.revealed) {
    const tile = game.world.getByKey(String(key));
    if (tile) tile.revealed = true;
  }
  game.world.ensureRadius(Math.max(4, maxRadius + 2));

  if (Array.isArray(data.landmarks)) {
    for (const key of data.landmarks) {
      const tile = game.world.getByKey(String(key));
      if (tile?.landmark) tile.landmark.claimed = true;
    }
  }

  if (data.nodes && typeof data.nodes === "object") {
    for (const [key, remaining] of Object.entries(data.nodes)) {
      const tile = game.world.getByKey(key);
      if (tile && tile.resource) {
        tile.resource.remaining = safeInt(remaining, tile.resource.remaining, 0, tile.resource.capacity + 6);
      }
    }
  }

  if (data.resources && typeof data.resources === "object") {
    game.resources = {
      bolt: safeInt(data.resources.bolt, 0, 0, 9999),
      fiber: safeInt(data.resources.fiber, 0, 0, 9999),
      cell: safeInt(data.resources.cell, 0, 0, 9999),
    };
  }

  const beaconIds = new Set();
  if (Array.isArray(data.beacons)) {
    for (const saved of data.beacons.slice(0, BEACON_LIMIT)) {
      const q = safeInt(saved.q, 0, -80, 80);
      const r = safeInt(saved.r, 0, -80, 80);
      const tile = game.world.get(q, r);
      if (!tile || !tile.revealed || tile.key === "0,0" || tile.landmark) continue;
      const id = safeInt(saved.id, game.nextId++, 1);
      if (beaconIds.has(id)) continue;
      beaconIds.add(id);
      game.beacons.push({
        id,
        q,
        r,
        unitId: safeInt(saved.unitId, 0, 0),
        hp: safeInt(saved.hp, BEACON_HP, 1, BEACON_HP),
        maxHp: BEACON_HP,
        shield: safeInt(saved.shield, 0, 0, 1),
      });
    }
  }

  if (Array.isArray(data.turrets)) {
    const occupied = new Set(game.beacons.map((beacon) => keyOf(beacon.q, beacon.r)));
    for (const saved of data.turrets.slice(0, TURRET_LIMIT)) {
      const q = safeInt(saved.q, 0, -80, 80);
      const r = safeInt(saved.r, 0, -80, 80);
      const tile = game.world.get(q, r);
      if (!tile || !tile.revealed || tile.blocked || tile.resource || tile.key === "0,0" || tile.landmark) continue;
      const k = keyOf(q, r);
      if (occupied.has(k)) continue;
      occupied.add(k);
      game.turrets.push({
        id: safeInt(saved.id, game.nextId++, 1),
        q,
        r,
        hp: safeInt(saved.hp, TURRET_HP, 1, TURRET_HP),
        maxHp: TURRET_HP,
        shield: safeInt(saved.shield, 0, 0, 1),
        cooldown: 0.4,
      });
    }
  }

  if (Array.isArray(data.support)) {
    const occupied = new Set([
      "0,0",
      ...game.beacons.map((beacon) => keyOf(beacon.q, beacon.r)),
      ...game.turrets.map((turret) => keyOf(turret.q, turret.r)),
    ]);
    for (const saved of data.support.slice(0, 12)) {
      if (!SUPPORT_TYPES.has(saved.kind)) continue;
      const kind = saved.kind;
      const limit = SUPPORT_KINDS[kind].limit;
      if (game.support.filter((structure) => structure.kind === kind).length >= limit) continue;
      const q = safeInt(saved.q, 0, -80, 80);
      const r = safeInt(saved.r, 0, -80, 80);
      const tile = game.world.get(q, r);
      if (!tile || !tile.revealed || tile.blocked || tile.resource || tile.key === "0,0" || tile.landmark) continue;
      const k = keyOf(q, r);
      if (occupied.has(k)) continue;
      occupied.add(k);
      const data = SUPPORT_KINDS[kind];
      game.support.push({
        id: safeInt(saved.id, game.nextId++, 1),
        kind,
        q,
        r,
        hp: safeInt(saved.hp, data.hp, 1, data.hp),
        maxHp: data.hp,
        cooldown: 0.6,
        shield: safeInt(saved.shield, 0, 0, 1),
      });
    }
  }

  const loadedHives = game.support.filter((structure) => structure.kind === "wasp");
  if (Array.isArray(data.wasps)) {
    const hiveIds = new Set();
    const waspIds = new Set();
    for (const saved of data.wasps.slice(0, 4)) {
      const hiveId = safeInt(saved.hiveId, -1, -1);
      const hive = loadedHives.find((structure) => structure.id === hiveId);
      if (!hive || hiveIds.has(hiveId)) continue;
      const id = safeInt(saved.id, game.nextId++, 1);
      if (waspIds.has(id)) continue;
      const aq = Number(saved.aq);
      const ar = Number(saved.ar);
      const recharge = saved.state === "recharge";
      const charge = recharge
        ? 0
        : safeInt(saved.charge, WASP_CHARGE, 1, WASP_CHARGE);
      hiveIds.add(hiveId);
      waspIds.add(id);
      game.wasps.push({
        id,
        hiveId,
        aq: Number.isFinite(aq) ? Math.max(-80, Math.min(80, aq)) : hive.q + 0.2,
        ar: Number.isFinite(ar) ? Math.max(-80, Math.min(80, ar)) : hive.r - 0.12,
        charge,
        maxCharge: WASP_CHARGE,
        state: recharge ? "recharge" : "patrol",
        timer: recharge
          ? Math.max(0.05, Math.min(WASP_RELOAD_TIME, Number(saved.timer) || 0))
          : 0,
        cooldown: 0.3,
        targetId: null,
        heading: -0.7,
        orbit: (id * 1.7) % (Math.PI * 2),
      });
    }
  }
  for (const hive of loadedHives) {
    if (game.wasps.some((wasp) => wasp.hiveId === hive.id)) continue;
    spawnWaspForHive(game, hive);
  }
  const loadedCap = resourceCap(game);
  for (const type of RESOURCE_TYPES) {
    game.resources[type] = Math.min(loadedCap, safeInt(game.resources[type], 0));
  }

  if (Array.isArray(data.enemyNests)) {
    const occupied = new Set([
      "0,0",
      ...game.beacons.map((beacon) => keyOf(beacon.q, beacon.r)),
      ...game.turrets.map((turret) => keyOf(turret.q, turret.r)),
      ...game.support.map((structure) => keyOf(structure.q, structure.r)),
    ]);
    for (const saved of data.enemyNests.slice(0, ENEMY_NEST_LIMIT)) {
      const q = safeInt(saved.q, 0, -80, 80);
      const r = safeInt(saved.r, 0, -80, 80);
      const tile = game.world.get(q, r);
      if (!tile || !tile.revealed || tile.blocked || tile.resource || tile.landmark) continue;
      const k = keyOf(q, r);
      if (occupied.has(k)) continue;
      occupied.add(k);
      const variant = NEST_VARIANTS[saved.variant] ? saved.variant : game.enemyNests.length === 0 ? "brood" : "spitter";
      const nestMaxHp = variant === "boss" ? BOSS_NEST_HP : ENEMY_NEST_HP;
      const nestHp = safeInt(saved.hp, nestMaxHp, 1, nestMaxHp);
      const phaseLimit = variant === "boss" ? 3 : 2;
      const phase = Math.max(
        phaseForNestHp({ variant, hp: nestHp, maxHp: nestMaxHp }),
        safeInt(saved.phase, 1, 1, phaseLimit),
      );
      game.enemyNests.push({
        id: safeInt(saved.id, game.nextId++, 1),
        q,
        r,
        hp: nestHp,
        maxHp: nestMaxHp,
        timer: Math.max(0, Number(saved.timer) || 0),
        variant,
        phase,
        spawnCount: safeInt(saved.spawnCount, 0, 0, 999),
      });
      if (variant === "boss") game.bossSpawned = true;
    }
  }

  if (Array.isArray(data.units)) {
    for (const saved of data.units.slice(0, BEACON_LIMIT * UNITS_PER_BEACON)) {
      const beacon = game.beacons.find((entry) => entry.id === safeInt(saved.beaconId, -1, -1));
      if (!beacon) continue;
      const cell = {
        q: safeInt(Math.round(Number(saved.aq) || 0), 0, -80, 80),
        r: safeInt(Math.round(Number(saved.ar) || 0), 0, -80, 80),
      };
      const start = game.world.isWalkable(cell.q, cell.r) ? cell : { q: 0, r: 0 };
      const cargo =
        saved.cargo && RESOURCE_TYPES.has(saved.cargo.type)
          ? { type: saved.cargo.type, amount: safeInt(saved.cargo.amount, 0, 0, UNIT_YIELD) }
          : null;
      const unit = {
        id: safeInt(saved.id, game.nextId++, 1),
        beaconId: beacon.id,
        aq: start.q,
        ar: start.r,
        state: "idle",
        timer: 0.45,
        targetKey: null,
        path: [],
        segment: 0,
        progress: 0,
        cargo: cargo && cargo.amount > 0 ? cargo : null,
      };
      if (unit.cargo) {
        const path = game.world.findPath(start, { q: 0, r: 0 });
        if (path && path.length > 1) {
          unit.state = "toNest";
          unit.path = path;
        } else if (path) {
          unit.state = "unloading";
          unit.timer = 0.22;
        }
      }
      game.units.push(unit);
      beacon.unitId = unit.id;
      game.nextId = Math.max(game.nextId, unit.id + 1);
    }
  }

  if (Array.isArray(data.guards)) {
    for (const saved of data.guards.slice(0, BEACON_LIMIT)) {
      const beacon = game.beacons.find((entry) => entry.id === safeInt(saved.beaconId, -1, -1));
      if (!beacon) continue;
      const cell = {
        q: safeInt(Math.round(Number(saved.aq) || 0), 0, -80, 80),
        r: safeInt(Math.round(Number(saved.ar) || 0), 0, -80, 80),
      };
      const start = game.world.isWalkable(cell.q, cell.r) ? cell : { q: beacon.q, r: beacon.r };
      game.guards.push({
        id: safeInt(saved.id, game.nextId++, 1),
        beaconId: beacon.id,
        aq: start.q,
        ar: start.r,
        hp: safeInt(saved.hp, 2, 1, 2),
        maxHp: 2,
        shield: safeInt(saved.shield, 0, 0, 1),
        state: "idle",
        timer: 0.5,
        targetId: null,
        path: [],
        segment: 0,
        progress: 0,
        cooldown: 0.35,
      });
    }
  }
  for (const beacon of game.beacons) {
    if (game.guards.some((guard) => guard.beaconId === beacon.id)) continue;
    game.guards.push({
      id: game.nextId++,
      beaconId: beacon.id,
      aq: beacon.q,
      ar: beacon.r,
      hp: 2,
      maxHp: 2,
      shield: 0,
      state: "idle",
      timer: 0.5,
      targetId: null,
      path: [],
      segment: 0,
      progress: 0,
      cooldown: 0.35,
    });
  }
  if (data.foreman && typeof data.foreman === "object") {
    const saved = data.foreman;
    const cell = {
      q: safeInt(Math.round(Number(saved.aq) || 0), 0, -80, 80),
      r: safeInt(Math.round(Number(saved.ar) || 0), 0, -80, 80),
    };
    const start = game.world.isWalkable(cell.q, cell.r) ? cell : { q: 0, r: 0 };
    const down = saved.state === "down";
    game.foreman.aq = start.q;
    game.foreman.ar = start.r;
    game.foreman.maxHp = FOREMAN_HP;
    game.foreman.hp = down ? 0 : safeInt(saved.hp, FOREMAN_HP, 1, FOREMAN_HP);
    game.foreman.state = down ? "down" : "idle";
    game.foreman.respawn = down
      ? Math.max(0, Math.min(FOREMAN_RESPAWN_TIME, Number(saved.respawn) || 0))
      : 0;
  }

  if (Array.isArray(data.enemies)) {
    for (const saved of data.enemies.slice(0, ENEMY_NEST_LIMIT * BOSS_ENEMY_PER_NEST)) {
      const nest = game.enemyNests.find((entry) => entry.id === safeInt(saved.nestId, -1, -1));
      if (!nest) continue;
      const cell = {
        q: safeInt(Math.round(Number(saved.aq) || 0), 0, -80, 80),
        r: safeInt(Math.round(Number(saved.ar) || 0), 0, -80, 80),
      };
      const start = game.world.isWalkable(cell.q, cell.r) ? cell : { q: nest.q, r: nest.r };
      const kind = ENEMY_KIND_SET.has(saved.kind) ? saved.kind : "louse";
      const stats = ENEMY_KINDS[kind];
      game.enemies.push({
        id: safeInt(saved.id, game.nextId++, 1),
        nestId: nest.id,
        kind,
        aq: start.q,
        ar: start.r,
        hp: safeInt(saved.hp, stats.hp, 1, stats.hp),
        maxHp: stats.hp,
        state: "idle",
        timer: 1.2,
        targetType: null,
        targetId: null,
        path: [],
        segment: 0,
        progress: 0,
        burrowFromQ: start.q,
        burrowFromR: start.r,
        burrowToQ: start.q,
        burrowToR: start.r,
      });
    }
  }

  if (Array.isArray(data.probes)) {
    for (const saved of data.probes.slice(0, 4)) {
      const q = safeInt(saved.q, 0, -80, 80);
      const r = safeInt(saved.r, 0, -80, 80);
      if (!isFogEdge(game.world, q, r)) continue;
      game.probes.push({
        id: game.nextId++,
        q,
        r,
        time: safeInt(Number(saved.time) * 1000, 0, 0, 820) / 1000,
        duration: 0.82,
      });
    }
  }

  if (data.harvestFocus && typeof data.harvestFocus === "object") {
    const q = safeInt(data.harvestFocus.q, 0, -80, 80);
    const r = safeInt(data.harvestFocus.r, 0, -80, 80);
    const tile = game.world.get(q, r);
    if (tile && tile.revealed && tile.resource && tile.resource.remaining > 0) {
      game.harvestFocus = {
        q,
        r,
        key: tile.key,
        type: tile.resource.type,
      };
    }
  }
  if (data.combatFocus && typeof data.combatFocus === "object") {
    const type = data.combatFocus.type;
    const id = safeInt(data.combatFocus.id, -1, -1);
    const remaining = Math.max(0, Math.min(COMBAT_FOCUS_TIME, Number(data.combatFocus.remaining) || 0));
    const validTarget =
      (type === "enemy" && game.enemies.some((enemy) => enemy.id === id)) ||
      (type === "nest" && game.enemyNests.some((nest) => nest.id === id));
    if (validTarget && remaining > 0) {
      game.combatFocus = { type, id, remaining };
    }
  }

  game.tutorial = TUTORIAL_STATES.has(data.tutorial) ? data.tutorial : "placeBeacon";
  if (game.units.length > 0 && game.tutorial === "placeBeacon") game.tutorial = "waitHarvest";
  game.muted = Boolean(data.muted);
  game.contract = ["harvest", "defense", "engineering"].includes(data.contract) ? data.contract : null;
  game.contractRewarded = Boolean(data.contractRewarded);
  game.runRecorded = Boolean(data.runRecorded);
  game.runMode = data.runMode === "daily" ? "daily" : "standard";
  game.coreArmor = safeInt(data.coreArmor, 0, 0, 1);
  if (data.weather && WEATHERS[data.weather.kind]) {
    game.weather = {
      kind: data.weather.kind,
      remaining: Math.max(0, Number(data.weather.remaining) || 0),
      nextIn: Math.max(0, Number(data.weather.nextIn) || 0),
      index: safeInt(data.weather.index, 0),
      cycle: safeInt(data.weather.cycle, 0),
    };
  }
  game.worldEventCursor = safeInt(data.worldEventCursor, 0, 0, WORLD_EVENT_ORDER.length);
  game.bossSpawned = Boolean(data.bossSpawned) || game.enemyNests.some((nest) => nest.variant === "boss");
  game.stats = {
    deliveries: safeInt(data.stats?.deliveries),
    revealed: safeInt(data.stats?.revealed),
    kills: safeInt(data.stats?.kills),
    stolen: safeInt(data.stats?.stolen),
    beaconsLost: safeInt(data.stats?.beaconsLost),
    guardsLost: safeInt(data.stats?.guardsLost),
    turretsLost: safeInt(data.stats?.turretsLost),
    supportsLost: safeInt(data.stats?.supportsLost),
    nestsDestroyed: safeInt(data.stats?.nestsDestroyed),
    enemyNestsSpawned: Math.max(
      safeInt(data.stats?.enemyNestsSpawned),
      game.enemyNests.length,
    ),
    worldEvents: safeInt(data.stats?.worldEvents),
    landmarks: safeInt(data.stats?.landmarks),
    structuresBuilt: safeInt(data.stats?.structuresBuilt),
  };
  game.coreLevel = safeInt(data.coreLevel, 0, 0, 1);
  game.coreMaxHp = CORE_HP + CORE_UPGRADE_HP * game.coreLevel;
  game.coreHp = safeInt(data.coreHp, game.coreMaxHp, 0, game.coreMaxHp);
  game.outcome =
    data.outcome === "victory" || data.outcome === "defeat"
      ? data.outcome
      : null;
  if (game.coreHp <= 0) game.outcome = "defeat";
  game.victoryAcknowledged = Boolean(data.victoryAcknowledged);
  game.defeatCause = ENEMY_KIND_SET.has(data.defeatCause) ? data.defeatCause : null;
  if (game.outcome === "victory" && game.victoryAcknowledged) game.outcome = null;
  const legacyAcknowledgedVictory = !hadBossField && data.outcome === "victory" && Boolean(data.victoryAcknowledged);
  if (!game.outcome && !legacyAcknowledgedVictory) checkOutcome(game);
  const highestId = Math.max(
    1,
    ...game.beacons.map((entry) => entry.id),
    ...game.units.map((entry) => entry.id),
    ...game.guards.map((entry) => entry.id),
    ...game.turrets.map((entry) => entry.id),
    ...game.support.map((entry) => entry.id),
    ...game.wasps.map((entry) => entry.id),
    ...game.enemyNests.map((entry) => entry.id),
    ...game.enemies.map((entry) => entry.id),
    safeInt(data.nextId, 1, 1),
  );
  game.nextId = highestId + 1;
  return game;
}
