/**
 * Zhouhuan / 昼环：纸灯花房
 *
 * Pure puzzle rules. This module has no DOM, canvas, timer, or audio code.
 * The renderer reads the result of traceBeam() and draws it.
 */

import { LEVELS } from "./levels.js";

export { LEVELS } from "./levels.js";

export const SNAP_DEG = 15;
export const SNAP_STEPS = 360 / SNAP_DEG;
export const BOARD_RADIUS = 1;
export const RING_RADII = [0.34, 0.57, 0.8];
export const MIRROR_HALF_LENGTH = 0.105;
export const BUD_RADIUS = 0.046;
export const PORTAL_RADIUS = 0.043;
export const LENS_RADIUS = 0.042;
export const MAX_BOUNCES = 38;
export const DEG = Math.PI / 180;
export const SAVE_VERSION = 2;
export const DAILY_KEEP = 60;

export const ACHIEVEMENTS = [
  {
    id: "first-bloom",
    test: (save) => Object.keys(save.completed ?? {}).length >= 1,
  },
  {
    id: "three-stars",
    test: (save) => Object.values(save.stars ?? {}).some((value) => value === 3),
  },
  {
    id: "chapter-one",
    test: (save) =>
      LEVELS.filter((level) => level.chapter === 0).every(
        (level) => save.completed?.[level.id],
      ),
  },
  {
    id: "chapter-two",
    test: (save) =>
      LEVELS.filter((level) => level.chapter === 1).every(
        (level) => save.completed?.[level.id],
      ),
  },
  {
    id: "chapter-three",
    test: (save) =>
      LEVELS.filter((level) => level.chapter === 2).every(
        (level) => save.completed?.[level.id],
      ),
  },
  {
    id: "chapter-four",
    test: (save) =>
      LEVELS.filter((level) => level.chapter === 3).every(
        (level) => save.completed?.[level.id],
      ),
  },
  {
    id: "daily-bloom",
    test: (save) => Object.keys(save.daily ?? {}).length >= 1,
  },
  {
    id: "whole-garden",
    test: (save) =>
      LEVELS.every((level) => save.completed?.[level.id]),
  },
];

export function achievementState(save) {
  return ACHIEVEMENTS.filter((achievement) => achievement.test(save)).map(
    (achievement) => achievement.id,
  );
}

const EPS = 1e-7;

function normDeg(value) {
  return ((value % 360) + 360) % 360;
}

function mod(value, divisor) {
  return ((value % divisor) + divisor) % divisor;
}

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

function point(angleDeg, radius) {
  const angle = angleDeg * DEG;
  return { x: Math.cos(angle) * radius, y: Math.sin(angle) * radius };
}

function cross(ax, ay, bx, by) {
  return ax * by - ay * bx;
}

function norm(x, y) {
  const length = Math.hypot(x, y);
  if (length < EPS) return { x: 0, y: 0, length: 0 };
  return { x: x / length, y: y / length, length };
}

function raySegment(px, py, dx, dy, ax, ay, bx, by) {
  const ex = bx - ax;
  const ey = by - ay;
  const denominator = cross(dx, dy, ex, ey);
  if (Math.abs(denominator) < 1e-9) return null;
  const t = cross(ax - px, ay - py, ex, ey) / denominator;
  const u = cross(ax - px, ay - py, dx, dy) / denominator;
  if (t <= EPS || u < -1e-5 || u > 1 + 1e-5) return null;
  return t;
}

function rayCircle(px, py, dx, dy, cx, cy, radius) {
  const ox = px - cx;
  const oy = py - cy;
  const b = ox * dx + oy * dy;
  const c = ox * ox + oy * oy - radius * radius;
  const discriminant = b * b - c;
  if (discriminant < 0) return null;
  const root = Math.sqrt(discriminant);
  const near = -b - root;
  const far = -b + root;
  if (near > EPS) return near;
  if (far > EPS) return far;
  return null;
}

function mirrorGeometry(mirror, ring) {
  const rotation = ring.rotation * SNAP_DEG;
  const center = point(mirror.angle + rotation, ring.radius);
  const lineAngle = (mirror.tilt + rotation) * DEG;
  const ex = Math.cos(lineAngle) * MIRROR_HALF_LENGTH;
  const ey = Math.sin(lineAngle) * MIRROR_HALF_LENGTH;
  return {
    center,
    a: { x: center.x - ex, y: center.y - ey },
    b: { x: center.x + ex, y: center.y + ey },
    angle: lineAngle,
  };
}

export function levelById(id) {
  return LEVELS.find((level) => level.id === id) ?? LEVELS[0];
}

export function createGame(level, options = {}) {
  const provided = Array.isArray(options.rotations) ? options.rotations : null;
  const rotations =
    level.rings.map((ring, index) => {
      if (ring.locked) return mod(ring.start ?? 0, SNAP_STEPS);
      const value = provided?.[index];
      return Number.isFinite(value) ? mod(Math.trunc(value), SNAP_STEPS) : mod(ring.start ?? 0, SNAP_STEPS);
    });
  return {
    levelId: level.id,
    level,
    moves: 0,
    rotations: rotations.map((value) => mod(value, SNAP_STEPS)),
    history: [],
    status: "playing",
  };
}

export function ringView(game, ringIndex) {
  const ring = game.level.rings[ringIndex];
  return {
    ...ring,
    index: ringIndex,
    radius: RING_RADII[ringIndex] ?? ring.radius ?? 0.5,
    rotation: game.rotations[ringIndex] ?? 0,
  };
}

export function rotateRing(game, ringIndex, steps, options = {}) {
  if (game.status !== "playing") {
    return { ok: false, reason: "status" };
  }
  if (!Number.isInteger(ringIndex) || !game.level.rings[ringIndex]) {
    return { ok: false, reason: "ring" };
  }
  if (game.level.rings[ringIndex].locked) {
    return { ok: false, reason: "locked" };
  }
  if (!Number.isFinite(steps) || steps === 0) {
    return { ok: false, reason: "steps" };
  }
  const amount = Math.trunc(steps);
  const before = game.rotations[ringIndex];
  game.rotations[ringIndex] = mod(before + amount, SNAP_STEPS);
  const followers = linkedFollowers(game.level, ringIndex);
  const linked = followers.map((index) => {
    const delta = linkedDelta(game.level, ringIndex, amount);
    game.rotations[index] = mod(game.rotations[index] + delta, SNAP_STEPS);
    return { ringIndex: index, steps: delta };
  });
  const moved =
    Math.abs(amount) +
    linked.reduce((sum, entry) => sum + Math.abs(entry.steps), 0);
  if (!options.silent) {
    game.moves += moved;
    game.history.push({ ringIndex, steps: amount, linked, at: game.moves });
  }
  const result = traceBeam(game);
  if (result.solved) {
    game.status = "solved";
  }
  return {
    ok: true,
    moved,
    ringIndex,
    rotation: game.rotations[ringIndex],
    ...result,
  };
}

export function resetGame(game) {
  const fresh = createGame(game.level);
  Object.assign(game, fresh);
  return game;
}

export function undoMove(game) {
  if (game.status !== "playing") return { ok: false, reason: "status" };
  const last = game.history.pop();
  if (!last) return { ok: false, reason: "empty" };
  game.rotations[last.ringIndex] = mod(
    game.rotations[last.ringIndex] - last.steps,
    SNAP_STEPS,
  );
  for (const linked of last.linked ?? []) {
    game.rotations[linked.ringIndex] = mod(
      game.rotations[linked.ringIndex] - linked.steps,
      SNAP_STEPS,
    );
  }
  game.moves = Math.max(
    0,
    game.moves -
      Math.abs(last.steps) -
      (last.linked ?? []).reduce((sum, entry) => sum + Math.abs(entry.steps), 0),
  );
  const result = traceBeam(game);
  return { ok: true, ringIndex: last.ringIndex, steps: last.steps, ...result };
}

export function linkedFollowers(level, ringIndex) {
  const followers = [];
  const seen = new Set([ringIndex]);
  let current = ringIndex;
  while (Number.isInteger(level.rings[current]?.linkedTo)) {
    const next = level.rings[current].linkedTo;
    if (seen.has(next) || !level.rings[next] || level.rings[next].locked) break;
    seen.add(next);
    followers.push(next);
    current = next;
  }
  return followers;
}

export function linkedDelta(level, ringIndex, steps) {
  const ratio = level.rings[ringIndex]?.linkRatio ?? 1;
  const amount = Math.round(steps * ratio);
  return amount === 0 ? 1 : amount;
}

function rayAt(game, angleDeg) {
  const rings = game.level.rings.map((ring, index) => ({
    ...ring,
    radius: RING_RADII[index],
    rotation: game.rotations[index] ?? 0,
  }));
  const buds = (game.level.buds ?? []).map((bud, index) => ({
    ...bud,
    index,
    center: point(bud.angle, bud.radius),
  }));
  const blockers = (game.level.blockers ?? []).map((blocker) => ({
    ...blocker,
    center: point(blocker.angle, blocker.radius),
  }));
  const portals = (game.level.portals ?? []).map((portal, index) => ({
    ...portal,
    index,
    a: point(portal.a.angle, portal.a.radius),
    b: point(portal.b.angle, portal.b.radius),
  }));
  const lenses = (game.level.lenses ?? []).map((lens, index) => ({
    ...lens,
    index,
    center: point(lens.angle, lens.radius),
  }));
  const fixedMirrors = (game.level.fixedMirrors ?? []).map((mirror, index) => {
    const center = point(mirror.angle, mirror.radius);
    const lineAngle = (mirror.tilt ?? 0) * DEG;
    const ex = Math.cos(lineAngle) * (mirror.length ?? MIRROR_HALF_LENGTH);
    const ey = Math.sin(lineAngle) * (mirror.length ?? MIRROR_HALF_LENGTH);
    return {
      ...mirror,
      index,
      center,
      angle: lineAngle,
      a: { x: center.x - ex, y: center.y - ey },
      b: { x: center.x + ex, y: center.y + ey },
    };
  });
  const mirrors = [];
  for (const ring of rings) {
    for (const mirror of ring.mirrors ?? []) {
      const geometry = mirrorGeometry(mirror, ring);
      mirrors.push({ ...geometry, base: mirror });
    }
  }

  const startAngle = angleDeg * DEG;
  let px = 0;
  let py = 0;
  let dx = Math.cos(startAngle);
  let dy = Math.sin(startAngle);
  const segments = [{ x1: px, y1: py, x2: px, y2: py }];
  const lit = [];

  for (let bounce = 0; bounce < MAX_BOUNCES; bounce += 1) {
    let nearest = null;

    for (const mirror of mirrors) {
      const t = raySegment(
        px,
        py,
        dx,
        dy,
        mirror.a.x,
        mirror.a.y,
        mirror.b.x,
        mirror.b.y,
      );
      if (t !== null && (!nearest || t < nearest.t)) {
        nearest = { type: "mirror", t, mirror };
      }
    }

    for (const bud of buds) {
      const t = rayCircle(
        px,
        py,
        dx,
        dy,
        bud.center.x,
        bud.center.y,
        BUD_RADIUS,
      );
      if (t !== null && (!nearest || t < nearest.t)) {
        nearest = { type: "bud", t, bud };
      }
    }

    for (const blocker of blockers) {
      const t = rayCircle(
        px,
        py,
        dx,
        dy,
        blocker.center.x,
        blocker.center.y,
        blocker.size ?? 0.05,
      );
      if (t !== null && (!nearest || t < nearest.t)) {
        nearest = { type: "blocker", t, blocker };
      }
    }

    for (const portal of portals) {
      for (const [side, center] of [["a", portal.a], ["b", portal.b]]) {
        const t = rayCircle(
          px,
          py,
          dx,
          dy,
          center.x,
          center.y,
          PORTAL_RADIUS,
        );
        if (t !== null && (!nearest || t < nearest.t)) {
          nearest = { type: "portal", t, portal, side };
        }
      }
    }

    for (const lens of lenses) {
      const t = rayCircle(
        px,
        py,
        dx,
        dy,
        lens.center.x,
        lens.center.y,
        LENS_RADIUS,
      );
      if (t !== null && (!nearest || t < nearest.t)) {
        nearest = { type: "lens", t, lens };
      }
    }

    for (const mirror of fixedMirrors) {
      const t = raySegment(
        px,
        py,
        dx,
        dy,
        mirror.a.x,
        mirror.a.y,
        mirror.b.x,
        mirror.b.y,
      );
      if (t !== null && (!nearest || t < nearest.t)) {
        nearest = { type: "fixed-mirror", t, mirror };
      }
    }

    const boundary = rayCircle(px, py, dx, dy, 0, 0, BOARD_RADIUS);
    const boundaryT = boundary ?? 0;
    if (!nearest || boundaryT < nearest.t) {
      const endT = boundaryT > EPS ? boundaryT : 1.4;
      segments[segments.length - 1].x2 = px + dx * endT;
      segments[segments.length - 1].y2 = py + dy * endT;
      break;
    }

    const hitX = px + dx * nearest.t;
    const hitY = py + dy * nearest.t;
    segments[segments.length - 1].x2 = hitX;
    segments[segments.length - 1].y2 = hitY;

    if (nearest.type === "bud") {
      lit.push({ budIndex: nearest.bud.index, x: hitX, y: hitY });
      break;
    }
    if (nearest.type === "blocker") {
      segments.push({ x1: hitX, y1: hitY, x2: hitX, y2: hitY, end: "thorn" });
      break;
    }

    if (nearest.type === "portal") {
      const target = nearest.side === "a" ? nearest.portal.b : nearest.portal.a;
      const exitX = target.x + dx * (PORTAL_RADIUS + 1e-5);
      const exitY = target.y + dy * (PORTAL_RADIUS + 1e-5);
      segments.push({
        x1: hitX,
        y1: hitY,
        x2: hitX,
        y2: hitY,
        portal: nearest.portal.index,
      });
      segments.push({ x1: exitX, y1: exitY, x2: exitX, y2: exitY });
      px = exitX;
      py = exitY;
      continue;
    }

    if (nearest.type === "lens") {
      const bend = (nearest.lens.bend ?? 0) * DEG;
      const angle = Math.atan2(dy, dx) + bend;
      dx = Math.cos(angle);
      dy = Math.sin(angle);
      segments.push({
        x1: hitX,
        y1: hitY,
        x2: hitX,
        y2: hitY,
        lens: nearest.lens.index,
      });
      px = hitX + dx * 1e-5;
      py = hitY + dy * 1e-5;
      continue;
    }

    if (nearest.type === "fixed-mirror") {
      const normal = norm(
        -Math.sin(nearest.mirror.angle),
        Math.cos(nearest.mirror.angle),
      );
      const dot = dx * normal.x + dy * normal.y;
      if (Math.abs(dot) < 1e-5) break;
      const reflected = norm(
        dx - 2 * dot * normal.x,
        dy - 2 * dot * normal.y,
      );
      px = hitX + reflected.x * 1e-5;
      py = hitY + reflected.y * 1e-5;
      dx = reflected.x;
      dy = reflected.y;
      segments.push({ x1: px, y1: py, x2: px, y2: py, mirror: true });
      continue;
    }

    const normal = norm(-Math.sin(nearest.mirror.angle), Math.cos(nearest.mirror.angle));
    const dot = dx * normal.x + dy * normal.y;
    if (Math.abs(dot) < 1e-5) {
      break;
    }
    const reflected = norm(dx - 2 * dot * normal.x, dy - 2 * dot * normal.y);
    px = hitX + reflected.x * 1e-5;
    py = hitY + reflected.y * 1e-5;
    dx = reflected.x;
    dy = reflected.y;
    segments.push({ x1: px, y1: py, x2: px, y2: py, mirror: true });
  }

  return { segments, lit };
}

export function traceBeam(game) {
  const allSegments = [];
  const litBuds = new Set();
  const rayEnds = [];
  for (const angle of game.level.sunRays ?? [-90]) {
    const result = rayAt(game, angle);
    allSegments.push(...result.segments);
    for (const lit of result.lit) {
      litBuds.add(lit.budIndex);
      rayEnds.push(lit);
    }
  }
  const totalBuds = game.level.buds?.length ?? 0;
  const solved = totalBuds > 0 && litBuds.size >= totalBuds;
  return {
    segments: allSegments,
    litBuds,
    litCount: litBuds.size,
    totalBuds,
    solved,
    rayEnds,
  };
}

export function starsFor(moves, par) {
  if (moves <= par) return 3;
  if (moves <= par + 5) return 2;
  return 1;
}

export function rotationDistance(a, b) {
  const diff = Math.abs(mod(a, SNAP_STEPS) - mod(b, SNAP_STEPS));
  return Math.min(diff, SNAP_STEPS - diff);
}

export function solutionMoves(startRotations, solution) {
  return startRotations.reduce(
    (total, rotation, index) => total + rotationDistance(rotation, solution[index]),
    0,
  );
}

/**
 * Enumerate every ring rotation and return the shortest solution. This is
 * used by tests, hints and the daily-puzzle validator.
 *
 * A full scan of 24^3 states is intentionally small enough to run in a
 * browser on demand, and it guarantees that campaign levels are solvable.
 */
export function solveLevel(level, options = {}) {
  if (level.rings.some((ring) => Number.isInteger(ring.linkedTo))) {
    return solveReachable(level, options);
  }
  const maxSolutions = options.maxSolutions ?? 8;
  const rings = level.rings.length;
  const start = options.rotations ?? level.rings.map((ring) => ring.start ?? 0);
  const solutions = [];
  let best = null;

  const game = createGame(level, { rotations: start.map((value) => mod(value, SNAP_STEPS)) });
  const candidate = [0, 0, 0];

  function visit(index) {
    if (index === rings) {
      for (let i = 0; i < rings; i += 1) {
        game.rotations[i] = candidate[i];
      }
      const result = traceBeam(game);
      if (!result.solved) return;
      const moves = solutionMoves(start, candidate);
      const solution = candidate.slice(0, rings);
      if (!best || moves < best.moves) {
        best = { rotations: solution, moves };
      }
      if (solutions.length < maxSolutions) {
        solutions.push({ rotations: solution, moves });
      }
      return;
    }
    if (level.rings[index].locked) {
      candidate[index] = mod(start[index], SNAP_STEPS);
      visit(index + 1);
      return;
    }
    for (let step = 0; step < SNAP_STEPS; step += 1) {
      candidate[index] = step;
      visit(index + 1);
    }
  }

  visit(0);
  return best
    ? { ...best, solutions, checked: SNAP_STEPS ** rings }
    : { rotations: null, moves: null, solutions: [], checked: SNAP_STEPS ** rings };
}

/**
 * Breadth-first search for levels where a ring drives another ring. The
 * simple 24^3 product search is not enough there because not every product
 * state is reachable from the start.
 */
export function solveReachable(level, options = {}) {
  const start = (options.rotations ?? level.rings.map((ring) => ring.start ?? 0)).map(
    (value) => mod(value, SNAP_STEPS),
  );
  const startGame = createGame(level, { rotations: start });
  const startKey = start.join(",");
  const visited = new Map([[startKey, 0]]);
  const queue = [{ rotations: start, moves: 0 }];
  let cursor = 0;

  while (cursor < queue.length) {
    const state = queue[cursor];
    cursor += 1;
    const game = createGame(level, { rotations: state.rotations });
    game.moves = state.moves;
    if (traceBeam(game).solved) {
      return {
        rotations: [...state.rotations],
        moves: state.moves,
        solutions: [{ rotations: [...state.rotations], moves: state.moves }],
        checked: visited.size,
      };
    }
    for (let index = 0; index < level.rings.length; index += 1) {
      if (level.rings[index].locked) continue;
      for (const step of [-1, 1]) {
        const next = [...state.rotations];
        next[index] = mod(next[index] + step, SNAP_STEPS);
        for (const follower of linkedFollowers(level, index)) {
          next[follower] = mod(
            next[follower] + linkedDelta(level, index, step),
            SNAP_STEPS,
          );
        }
        const key = next.join(",");
        if (visited.has(key)) continue;
        visited.set(key, state.moves + 1);
        queue.push({ rotations: next, moves: state.moves + 1 });
      }
    }
  }

  return {
    rotations: null,
    moves: null,
    solutions: [],
    checked: visited.size,
  };
}

export function getHintStep(game) {
  const solved = solveLevel(game.level, { rotations: game.rotations, maxSolutions: 1 });
  if (!solved.rotations) {
    return { ok: false, reason: "unsolvable" };
  }
  for (let index = 0; index < game.rotations.length; index += 1) {
    if (game.rotations[index] === solved.rotations[index]) continue;
    const forward = mod(solved.rotations[index] - game.rotations[index], SNAP_STEPS);
    const backward = mod(game.rotations[index] - solved.rotations[index], SNAP_STEPS);
    const steps = forward <= backward ? 1 : -1;
    return {
      ok: true,
      ringIndex: index,
      steps,
      targetRotations: solved.rotations,
      remaining: solved.moves,
    };
  }
  return { ok: false, reason: "already-solved" };
}

function hashString(value) {
  let hash = 2166136261;
  for (let i = 0; i < value.length; i += 1) {
    hash ^= value.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

export function dateKey(date = new Date()) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function seededRandom(seed) {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * A deterministic daily arrangement. It is generated from the date, then
 * checked by the same solver used by the campaign. The extra shuffle makes
 * the starting rings a meaningful setback without changing the guarantee.
 */
export function dailyLevel(key = dateKey()) {
  const seed = hashString(`dayring:${key}`);
  const random = seededRandom(seed);
  // Use a curated layout and scramble only its starting orientation. This is
  // intentionally more reliable than a fully random board: every daily room
  // is known to have a path, and the solver proves the particular scramble.
  const dailyPool = LEVELS.filter((item) => item.chapter <= 1);
  const base = dailyPool[seed % dailyPool.length];
  const level = {
    ...base,
    id: `daily-${key}`,
    number: 0,
    title: "每日花房",
    subtitle: key,
    hint: "每日花房没有固定答案，先让光找到第一朵花。",
    daily: true,
    rings: base.rings.map((ring) => ({
      mirrors: ring.mirrors.map((mirror) => ({ ...mirror })),
      start: 0,
    })),
    sunRays: [...base.sunRays],
    buds: base.buds.map((bud) => ({ ...bud })),
    blockers: (base.blockers ?? []).map((blocker) => ({ ...blocker })),
  };

  for (let attempt = 0; attempt < 18; attempt += 1) {
    level.rings = level.rings.map((ring) => ({
      ...ring,
      start: Math.floor(random() * SNAP_STEPS),
    }));
    const start = level.rings.map((ring) => ring.start);
    const startGame = createGame(level, { rotations: start });
    const startTrace = traceBeam(startGame);
    if (startTrace.solved) continue;
    const solved = solveLevel(level, { rotations: start });
    if (solved.rotations && solved.moves >= 4) {
      level.par = solved.moves;
      level.solution = solved.rotations;
      return level;
    }
  }

  // The curated base layout is itself solvable. This reset is only reachable
  // if a future edit breaks the generator, and still avoids a dead daily.
  level.rings = base.rings.map((ring) => ({
    mirrors: ring.mirrors.map((mirror) => ({ ...mirror })),
    start: ring.start,
  }));
  const fallback = solveLevel(level);
  level.par = Math.max(4, fallback.moves ?? base.par);
  level.solution = fallback.rotations;
  return level;
}

export function sanitizeSave(raw) {
  const safe = {
    version: SAVE_VERSION,
    unlocked: 1,
    stars: {},
    completed: {},
    daily: {},
    bestDaily: {},
    current: null,
    sound: true,
    haptics: true,
    motion: true,
    lang: "zh",
    stats: {
      plays: 0,
      moves: 0,
      hints: 0,
      undos: 0,
      daily: 0,
    },
    tutorialSeen: false,
  };
  if (!raw || typeof raw !== "object") return safe;
  if (Number.isInteger(raw.unlocked)) {
    safe.unlocked = clamp(raw.unlocked, 1, LEVELS.length);
  }
  if (raw.stars && typeof raw.stars === "object") {
    for (const level of LEVELS) {
      const value = raw.stars[level.id];
      if (Number.isInteger(value)) safe.stars[level.id] = clamp(value, 0, 3);
    }
  }
  if (raw.completed && typeof raw.completed === "object") {
    for (const level of LEVELS) {
      if (raw.completed[level.id] === true) safe.completed[level.id] = true;
    }
  }
  if (raw.daily && typeof raw.daily === "object") {
    const entries = [];
    for (const [key, value] of Object.entries(raw.daily)) {
      if (/^\d{4}-\d{2}-\d{2}$/.test(key) && typeof value === "object") {
        entries.push([key, {
          moves: Number.isFinite(value.moves) ? Math.max(0, Math.trunc(value.moves)) : 0,
          stars: Number.isInteger(value.stars) ? clamp(value.stars, 0, 3) : 0,
        }]);
      }
    }
    entries.sort((a, b) => (a[0] < b[0] ? 1 : -1));
    for (const [key, value] of entries.slice(0, DAILY_KEEP)) {
      safe.daily[key] = value;
    }
  }
  if (raw.bestDaily && typeof raw.bestDaily === "object") {
    const bestEntries = [];
    for (const [key, value] of Object.entries(raw.bestDaily)) {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(key) || typeof value !== "object") continue;
      const moves = Number.isFinite(value.moves) ? Math.max(0, Math.trunc(value.moves)) : null;
      if (moves === null) continue;
      bestEntries.push([key, {
        moves,
        stars: Number.isInteger(value.stars) ? clamp(value.stars, 0, 3) : 0,
      }]);
    }
    bestEntries.sort((a, b) => (a[0] < b[0] ? 1 : -1));
    for (const [key, value] of bestEntries.slice(0, DAILY_KEEP)) {
      safe.bestDaily[key] = value;
    }
  }
  if (raw.current && typeof raw.current === "object") {
    const kind = raw.current.kind === "daily" ? "daily" : "campaign";
    const dailyKey = typeof raw.current.dailyKey === "string" ? raw.current.dailyKey : "";
    const level =
      kind === "daily"
        ? /^\d{4}-\d{2}-\d{2}$/.test(dailyKey)
          ? dailyLevel(dailyKey)
          : null
        : LEVELS.find((item) => item.id === raw.current.levelId) ?? null;
    const rotations = Array.isArray(raw.current.rotations)
      ? raw.current.rotations.map((value) =>
          Number.isFinite(value) ? mod(Math.trunc(value), SNAP_STEPS) : 0,
        )
      : null;
    if (
      level &&
      rotations &&
      rotations.length === level.rings.length &&
      (kind === "campaign"
        ? level.number <= safe.unlocked
        : /^\d{4}-\d{2}-\d{2}$/.test(dailyKey))
    ) {
      safe.current = {
        levelId: level.id,
        kind,
        dailyKey: kind === "daily" ? dailyKey : "",
        rotations,
        moves: Number.isFinite(raw.current.moves)
          ? clamp(Math.trunc(raw.current.moves), 0, 1_000_000)
          : 0,
      };
    }
  }
  if (typeof raw.sound === "boolean") safe.sound = raw.sound;
  if (typeof raw.haptics === "boolean") safe.haptics = raw.haptics;
  else if (typeof raw.motion === "boolean") safe.haptics = raw.motion;
  if (typeof raw.motion === "boolean") safe.motion = raw.motion;
  if (raw.lang === "en" || raw.lang === "zh") safe.lang = raw.lang;
  if (raw.stats && typeof raw.stats === "object") {
    for (const key of Object.keys(safe.stats)) {
      const value = raw.stats[key];
      if (Number.isFinite(value)) {
        safe.stats[key] = clamp(Math.trunc(value), 0, 1_000_000_000);
      }
    }
  }
  if (typeof raw.tutorialSeen === "boolean") safe.tutorialSeen = raw.tutorialSeen;
  return safe;
}
