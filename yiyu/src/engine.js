/**
 * 一羽 / Yi Yu
 *
 * Pure, deterministic rally rules. No DOM, canvas, timers, audio or storage.
 * World coordinates: x = 0..100 from left to right, y = 0..100 from top to
 * bottom. The tree line sits near y = 88.
 */

import { CHAPTERS, LEVELS, levelById } from "./levels.js";

export { CHAPTERS, LEVELS, levelById };

export const SAVE_VERSION = 1;
export const WORLD_W = 100;
export const WORLD_H = 160;
export const GROUND_Y = 146;
export const FOOT_Y = 140;
export const SHUTTLE_RADIUS = 2.7;
export const FOOT_REACH = 16;
export const PERFECT_REACH = 3.4;
export const GRAVITY = 55;
export const DRAG = 0.12;
export const MIN_KICK_SPEED = 58;
export const MAX_KICK_SPEED = 104;
export const KICK_COOLDOWN = 0.18;
export const FIXED_STEP = 1 / 120;

const FIELD_TOP = 52;
const FIELD_STEP = 1.08;

function fieldY(authoredY) {
  return FIELD_TOP + authoredY * FIELD_STEP;
}

const EPS = 1e-7;

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

function lerp(a, b, t) {
  return a + (b - a) * t;
}

function hashString(text) {
  let hash = 2166136261;
  for (let index = 0; index < text.length; index += 1) {
    hash ^= text.charCodeAt(index);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

function mulberry32(seed) {
  let state = seed >>> 0;
  return function random() {
    state += 0x6d2b79f5;
    let value = state;
    value = Math.imul(value ^ (value >>> 15), value | 1);
    value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  };
}

export function hashSeed(text) {
  return hashString(String(text));
}

export function localDateKey(date = new Date()) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function dailyLevel(dateKey = localDateKey()) {
  const random = mulberry32(hashSeed(`yiyu-daily-${dateKey}`));
  const palette = ["coral", "gold", "jade", "plum"];
  const lanterns = [];
  for (let index = 0; index < 5; index += 1) {
    lanterns.push({
      id: `d${index}`,
      x: 15 + random() * 70,
      y: 22 + index * 6 + random() * 5,
      r: 3.8,
      color: palette[index % palette.length],
      points: 120 + index * 20,
      sway: index > 2 ? 1.2 + random() * 2.2 : 0,
      bob: 0,
      speed: 0.55 + random() * 0.45,
      phase: random() * Math.PI * 2,
    });
  }
  return {
    id: `daily-${dateKey}`,
    kind: "daily",
    chapter: "每日",
    chapterTitle: "今日灯签",
    name: "今日灯阵",
    subtitle: "同一天，同一阵风。",
    story: "灯会每晚换一次阵。今天的风已经写在这五盏灯之间。",
    target: 4,
    lives: 2,
    duration: 75,
    wind: 0.5,
    lanterns,
    obstacles: [],
    starScore: [520, 1000, 1650],
    shot: "今天的灯位与风每天固定，适合和同一天的朋友比一场。",
  };
}

export function endlessLevel(seed = Date.now()) {
  const random = mulberry32(hashSeed(`yiyu-endless-${seed}`));
  const palette = ["coral", "gold", "jade", "plum"];
  const lanterns = [];
  for (let index = 0; index < 6; index += 1) {
    lanterns.push({
      id: `e${index}`,
      x: 12 + random() * 76,
      y: 20 + random() * 38,
      r: 3.5,
      color: palette[index % palette.length],
      points: 80 + index * 20,
      sway: 1 + random() * 3,
      bob: random() * 1.5,
      speed: 0.35 + random() * 0.7,
      phase: random() * Math.PI * 2,
    });
  }
  return {
    id: "endless",
    kind: "endless",
    chapter: "巡演",
    chapterTitle: "长街巡演",
    name: "九十个呼吸",
    subtitle: "灯一盏一盏亮，风一阵一阵紧。",
    story: "不设终点的一段巡演。毽子落地三次，掌声停下。",
    target: Number.POSITIVE_INFINITY,
    lives: 3,
    duration: 90,
    wind: 0.85,
    lanterns,
    obstacles: [],
    starScore: [3000, 8000, 15000],
    respawn: true,
    shot: "灯会反复亮起，撑到九十秒结束。",
  };
}

function normalizeLanterns(level) {
  return level.lanterns.map((lantern, index) => ({
    r: 3.8,
    points: 100 + index * 20,
    color: ["coral", "gold", "jade", "plum"][index % 4],
    sway: 0,
    bob: 0,
    speed: 0.6,
    phase: index * 0.9,
    ...lantern,
    y: fieldY(lantern.y),
    id: lantern.id ?? `l${index}`,
  }));
}

export function lanternPosition(lantern, time) {
  const wave = Math.sin(time * lantern.speed + lantern.phase) * lantern.sway;
  const bob = Math.cos(time * lantern.speed * 0.72 + lantern.phase) * lantern.bob;
  return {
    ...lantern,
    x: lantern.x + wave,
    y: lantern.y + bob,
  };
}

export function createRally(level, options = {}) {
  const selected = level ?? LEVELS[0];
  const lanterns = normalizeLanterns(selected);
  const obstacles = (selected.obstacles ?? []).map((rect) => ({
    ...rect,
    y: fieldY(rect.y),
    h: Math.max(4, rect.h * 1.5),
  }));
  const random = mulberry32(hashSeed(options.seed ?? `${selected.id}-${Date.now()}`));
  return {
    level: selected,
    levelId: selected.id,
    mode: selected.kind ?? "story",
    status: "playing",
    served: false,
    serveTime: 0,
    time: 0,
    elapsed: 0,
    wind: selected.wind ? -selected.wind : 0,
    windTarget: selected.wind ? selected.wind * 0.45 : 0,
    windTimer: 2.6,
    footX: 50,
    footTarget: 50,
    shuttle: {
      x: 50,
      y: 120,
      vx: 0,
      vy: -38,
      angle: 0,
      spin: 1.6,
    },
    lanterns: lanterns.map((lantern) => ({ ...lantern, hit: false, respawnAt: 0 })),
    obstacles,
    hits: 0,
    lanternHits: 0,
    lit: 0,
    score: 0,
    combo: 0,
    bestCombo: 0,
    lives: selected.lives ?? 1,
    maxLives: selected.lives ?? 1,
    perfects: 0,
    misses: 0,
    calls: [],
    events: [],
    lastKickAt: -10,
    recoverUntil: 0,
    nextWindAt: 4 + random() * 4,
    random,
    result: null,
  };
}

export function remainingTime(game) {
  if (game.level.kind === "endless" && game.status === "playing") {
    return Math.max(0, game.level.duration - game.time);
  }
  return Math.max(0, game.level.duration - game.time);
}

export function setFootTarget(game, x) {
  if (!game || (game.status !== "playing" && game.status !== "ready")) return false;
  game.footTarget = clamp(Number(x) || 0, 8, 92);
  return true;
}

export function getLanterns(game) {
  return game.lanterns.map((lantern) => {
    const position = lanternPosition(lantern, game.time);
    return { ...position, hit: lantern.hit, id: lantern.id, color: lantern.color };
  });
}

function hitLantern(game, lantern) {
  const position = lanternPosition(lantern, game.time);
  const reach = lantern.r + SHUTTLE_RADIUS + 1.4;
  return Math.hypot(game.shuttle.x - position.x, game.shuttle.y - position.y) <= reach;
}

function addEvent(game, event) {
  game.events.push({ at: game.elapsed, ...event });
}

export function kick(game, swipe) {
  if (!game || game.status !== "playing") return { ok: false, reason: "status" };
  if (game.elapsed < game.recoverUntil) return { ok: false, reason: "recover" };
  if (game.elapsed - game.lastKickAt < KICK_COOLDOWN) return { ok: false, reason: "cooldown" };

  const shuttle = game.shuttle;
  const dx = Number(swipe?.dx) || 0;
  const dy = Number(swipe?.dy) || 0;
  const length = Math.hypot(dx, dy);
  if (length < 2) return { ok: false, reason: "swipe" };
  if (Math.abs(shuttle.x - game.footX) > FOOT_REACH) return { ok: false, reason: "reach" };
  if (shuttle.y < FOOT_Y - 28 || shuttle.y > 143) return { ok: false, reason: "height" };

  game.served = true;
  const directionX = clamp(dx / Math.max(length, 0.001), -0.88, 0.88);

  const offer = Number(swipe?.power);
  const power = Number.isFinite(offer)
    ? clamp(offer, MIN_KICK_SPEED, MAX_KICK_SPEED)
    : clamp(MIN_KICK_SPEED + Math.min(1, length / 48) * (MAX_KICK_SPEED - MIN_KICK_SPEED), MIN_KICK_SPEED, MAX_KICK_SPEED);

  const precision = Math.max(0, 1 - Math.abs(shuttle.x - game.footX) / FOOT_REACH);
  const perfect = Math.abs(shuttle.x - game.footX) <= PERFECT_REACH;
  const speed = power * (perfect ? 1.08 : 0.96 + precision * 0.04);
  shuttle.vx = clamp(directionX * speed * 0.66 + game.wind * 1.8, -48, 48);
  shuttle.vy = -speed * 0.97;
  shuttle.angle = Math.atan2(shuttle.vy, shuttle.vx);
  shuttle.spin = 5.8 + power * 0.1 + (perfect ? 1.4 : 0);

  game.hits += 1;
  game.combo += 1;
  game.bestCombo = Math.max(game.bestCombo, game.combo);
  if (perfect) game.perfects += 1;
  const comboMultiplier = 1 + Math.min(2.5, game.combo * 0.16);
  const base = perfect ? 22 : 13;
  game.score += Math.round(base * comboMultiplier);
  game.lastKickAt = game.elapsed;
  addEvent(game, { type: "kick", perfect, x: shuttle.x, y: shuttle.y, combo: game.combo });
  if (perfect) addEvent(game, { type: "perfect", x: shuttle.x, y: shuttle.y });
  return { ok: true, perfect, speed, combo: game.combo, score: game.score };
}

function resetShuttle(game) {
  const spawnX = clamp(50 + (game.random() - 0.5) * 18, 24, 76);
  game.shuttle.x = spawnX;
  game.shuttle.y = 120;
  game.shuttle.vx = 0;
  game.shuttle.vy = -38;
  game.shuttle.angle = 0;
  game.shuttle.spin = 1.8;
  game.footX = 50;
  game.footTarget = 50;
  game.recoverUntil = game.elapsed + 0.55;
  game.status = "playing";
}

export function update(game, deltaSeconds) {
  if (!game || game.status !== "playing") return game;
  const dt = Math.max(0, Math.min(0.12, Number(deltaSeconds) || 0));
  if (dt === 0) return game;
  game.events = [];
  game.elapsed += dt;

  const follow = game.footTarget - game.footX;
  const footStep = clamp(follow, -120 * dt, 120 * dt);
  game.footX = clamp(game.footX + footStep, 7, 93);

  if (!game.served) {
    game.serveTime += dt;
    game.shuttle.x = 50 + Math.sin(game.serveTime * 1.6) * 1.2;
    game.shuttle.y = 120 + Math.sin(game.serveTime * 2.2) * 1.2;
    game.shuttle.vx = 0;
    game.shuttle.vy = 0;
    return game;
  }

  game.time += dt;

  if (game.level.kind === "endless") {
    if (game.time >= game.level.duration) {
      finish(game, "clear");
      return game;
    }
  } else if (game.time >= game.level.duration) {
    finish(game, "missed", "time");
    return game;
  }

  game.windTimer -= dt;
  if (game.windTimer <= 0) {
    game.windTimer = 3.8 + game.random() * 4.4;
    game.windTarget = (game.random() * 2 - 1) * (game.level.wind ?? 0) * (game.level.kind === "endless" ? 1.2 : 1);
  }
  game.wind = lerp(game.wind, game.windTarget, Math.min(1, dt * 1.15));

  const shuttle = game.shuttle;
  if (game.elapsed >= game.recoverUntil) {
    shuttle.vx += game.wind * 3.6 * dt;
    shuttle.vy += GRAVITY * dt;
    const drag = Math.max(0, 1 - DRAG * dt);
    shuttle.vx *= drag;
    shuttle.vy *= Math.max(0.75, 1 - DRAG * 0.45 * dt);
    shuttle.x += shuttle.vx * dt;
    shuttle.y += shuttle.vy * dt;
    shuttle.angle = Math.atan2(shuttle.vy, shuttle.vx || 0.01) * 0.55 + shuttle.angle * 0.45;

    if (shuttle.x < SHUTTLE_RADIUS + 1) {
      shuttle.x = SHUTTLE_RADIUS + 1;
      shuttle.vx = Math.abs(shuttle.vx) * 0.58;
      addEvent(game, { type: "wall", side: "left" });
    } else if (shuttle.x > WORLD_W - SHUTTLE_RADIUS - 1) {
      shuttle.x = WORLD_W - SHUTTLE_RADIUS - 1;
      shuttle.vx = -Math.abs(shuttle.vx) * 0.58;
      addEvent(game, { type: "wall", side: "right" });
    }
    if (shuttle.y < 8) {
      shuttle.y = 8;
      shuttle.vy = Math.abs(shuttle.vy) * 0.42;
      addEvent(game, { type: "ceiling" });
    }

    for (const lantern of game.lanterns) {
      if (lantern.hit) continue;
      if (hitLantern(game, lantern)) {
        lantern.hit = true;
        game.lanternHits += 1;
        game.lit += 1;
        const nextCombo = game.combo + 1;
        game.combo = nextCombo;
        game.bestCombo = Math.max(game.bestCombo, nextCombo);
        game.score += Math.round(lantern.points * (1 + Math.min(2.5, nextCombo * 0.14)));
        addEvent(game, {
          type: "lantern",
          lanternId: lantern.id,
          color: lantern.color,
          points: lantern.points,
          x: lantern.x,
          y: lantern.y,
          lit: game.lit,
        });
        if (game.level.respawn) lantern.respawnAt = game.time + 1.15;
      }
    }

    if (!game.level.respawn) {
      const target = game.level.target ?? 1;
      if (game.lanternHits >= target) {
        finish(game, "clear");
        return game;
      }
    }

    if (shuttle.y >= GROUND_Y) {
      game.misses += 1;
      game.combo = 0;
      game.lives -= 1;
      addEvent(game, { type: "drop", lives: game.lives, x: shuttle.x });
      if (game.lives <= 0) {
        finish(game, "missed", "ground");
        return game;
      }
      resetShuttle(game);
    }
  }

  if (game.level.respawn) {
    for (const lantern of game.lanterns) {
      if (lantern.hit && lantern.respawnAt > 0 && game.time >= lantern.respawnAt) {
        lantern.hit = false;
        lantern.respawnAt = 0;
        lantern.x = 12 + game.random() * 76;
        lantern.y = 20 + game.random() * 36;
        lantern.phase = game.random() * Math.PI * 2;
      }
    }
  }

  return game;
}

export function starForScore(game) {
  if (!game || game.status !== "clear") return 0;
  const thresholds = game.level.starScore ?? [400, 850, 1400];
  if (game.score >= thresholds[2]) return 3;
  if (game.score >= thresholds[1]) return 2;
  return 1;
}

export function finish(game, status, reason = "") {
  if (game.status === "clear" || game.status === "missed") return game;
  game.status = status;
  game.result = {
    status,
    reason,
    score: game.score,
    stars: status === "clear" ? starForScore({ ...game, status: "clear" }) : 0,
    hits: game.hits,
    lanternHits: game.lanternHits,
    bestCombo: game.bestCombo,
    perfects: game.perfects,
    misses: game.misses,
    elapsed: game.elapsed,
  };
  addEvent(game, { type: "finish", status, reason });
  return game;
}

export function summary(game) {
  return {
    levelId: game.levelId,
    mode: game.mode,
    status: game.status,
    score: game.score,
    stars: starForScore(game),
    hits: game.hits,
    lanternHits: game.lanternHits,
    bestCombo: game.bestCombo,
    perfects: game.perfects,
    misses: game.misses,
    elapsed: Math.round(game.elapsed * 10) / 10,
  };
}
