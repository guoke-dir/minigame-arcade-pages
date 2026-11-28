import { buildPath, distance, keyOf, neighbors, ring } from "./hex.js?v=21";
import { BIOME_ORDER, BIOMES } from "./content.js?v=21";

export const WORLD_SEED = 0x1a2b3c4d;
export const INITIAL_REVEAL_RADIUS = 2;

const STARTING_RESOURCES = {
  "1,0": "bolt",
  "-1,0": "fiber",
  "0,1": "cell",
  "2,-1": "fiber",
  "-1,1": "cell",
  "0,-2": "fiber",
  "1,-1": null,
  "2,0": null,
};

const TERRAIN_TYPES = ["sand", "rust", "slate", "salt"];
const TAU = Math.PI * 2;
const LANDMARK_CELLS = Object.freeze({
  "4,0": "relay",
  "-3,-1": "cistern",
  "1,3": "vault",
});

export function hash32(seed, q, r, salt = 0) {
  let value = seed >>> 0;
  value ^= Math.imul(q | 0, 0x9e3779b1);
  value ^= Math.imul(r | 0, 0x85ebca77);
  value ^= Math.imul(salt | 0, 0xc2b2ae3d);
  value ^= value >>> 16;
  value = Math.imul(value, 0x7feb352d);
  value ^= value >>> 15;
  value = Math.imul(value, 0x846ca68b);
  value ^= value >>> 16;
  return value >>> 0;
}

export function random01(seed, q, r, salt) {
  return hash32(seed, q, r, salt) / 0xffffffff;
}

function makeBiomeCenters(seed) {
  return BIOME_ORDER.map((id, index) => {
    const angle = index * (TAU / 3) + (random01(seed, index, 0, 71) - 0.5) * 0.62;
    const radius = 6.5 + random01(seed, index, 1, 72) * 4.5;
    return {
      id,
      x: Math.cos(angle) * radius,
      y: Math.sin(angle) * radius * 0.88,
    };
  });
}

function biomeFor(seed, q, r, centers) {
  const x = q * 0.88 + (random01(seed, q, r, 73) - 0.5) * 2.1;
  const y = r + (q * 0.5) * 0.32 + (random01(seed, q, r, 74) - 0.5) * 2.1;
  let best = centers[0];
  let bestDistance = Infinity;
  for (const center of centers) {
    const distanceToCenter = (x - center.x) ** 2 + (y - center.y) ** 2;
    if (distanceToCenter < bestDistance) {
      bestDistance = distanceToCenter;
      best = center;
    }
  }
  return BIOMES[best.id] ? best.id : "ashfield";
}

function generateTile(seed, q, r, centers) {
  const dist = distance({ q, r }, { q: 0, r: 0 });
  const shore = random01(seed, q, r, 11);
  const blocked = dist > INITIAL_REVEAL_RADIUS && shore < 0.055;
  const biome = biomeFor(seed, q, r, centers);
  const typeIndex = Math.floor(random01(seed, q, r, 12) * TERRAIN_TYPES.length);
  const tile = {
    q,
    r,
    key: keyOf(q, r),
    type: TERRAIN_TYPES[typeIndex],
    blocked,
    revealed: false,
    variant: hash32(seed, q, r, 13),
    biome,
    landmark: null,
    resource: null,
  };

  const manual = Object.prototype.hasOwnProperty.call(STARTING_RESOURCES, tile.key)
    ? STARTING_RESOURCES[tile.key]
    : undefined;
  let resourceType = manual;
  const density = biome === "ashfield" ? 0.62 : biome === "glassmarsh" ? 0.6 : 0.52;
  if (manual === undefined && !blocked && random01(seed, q, r, 14) < density) {
    const roll = random01(seed, q, r, 15);
    if (biome === "glassmarsh") {
      resourceType = roll < 0.16 ? "bolt" : roll < 0.82 ? "fiber" : "cell";
    } else if (biome === "saltrift") {
      resourceType = roll < 0.25 ? "bolt" : roll < 0.57 ? "fiber" : "cell";
    } else {
      resourceType = roll < 0.58 ? "bolt" : roll < 0.79 ? "fiber" : "cell";
    }
  }
  if (resourceType) {
    const capacity = 8 + Math.floor(random01(seed, q, r, 16) * 7);
    tile.resource = {
      type: resourceType,
      remaining: capacity,
      capacity,
    };
  }
  const landmarkKind = LANDMARK_CELLS[tile.key];
  if (landmarkKind) {
    tile.blocked = false;
    tile.resource = null;
    tile.landmark = { kind: landmarkKind, claimed: false };
  }
  return tile;
}

export function createWorld(seed = WORLD_SEED) {
  const tiles = new Map();
  let generatedRadius = -1;
  const biomeCenters = makeBiomeCenters(seed >>> 0);

  const world = {
    seed: seed >>> 0,
    tiles,
    generatedRadius,
    ensureRadius(targetRadius) {
      const radius = Math.max(0, Math.floor(targetRadius));
      while (generatedRadius < radius) {
        generatedRadius += 1;
        for (const cell of ring(generatedRadius)) {
          tiles.set(cell.q + "," + cell.r, generateTile(this.seed, cell.q, cell.r, biomeCenters));
        }
      }
      this.generatedRadius = generatedRadius;
    },
    get(q, r) {
      return tiles.get(keyOf(q, r)) || null;
    },
    getByKey(key) {
      return tiles.get(key) || null;
    },
    isRevealed(q, r) {
      const tile = this.get(q, r);
      return Boolean(tile && tile.revealed);
    },
    isWalkable(q, r) {
      const tile = this.get(q, r);
      return Boolean(tile && tile.revealed && !tile.blocked);
    },
    reveal(q, r, includeNeighbors = true) {
      this.ensureRadius(Math.max(INITIAL_REVEAL_RADIUS + 1, Math.abs(q) + Math.abs(r) + 2));
      const target = this.get(q, r);
      if (!target) return [];
      const changed = [];
      const cells = includeNeighbors ? [{ q, r }, ...neighbors(q, r)] : [{ q, r }];
      for (const cell of cells) {
        const tile = this.get(cell.q, cell.r);
        if (tile && !tile.revealed) {
          tile.revealed = true;
          changed.push(keyOf(cell.q, cell.r));
        }
      }
      return changed;
    },
    fogFrontier() {
      const frontier = new Map();
      for (const tile of tiles.values()) {
        if (!tile.revealed) continue;
        for (const next of neighbors(tile.q, tile.r)) {
          const neighbor = this.get(next.q, next.r);
          if (neighbor && !neighbor.revealed) frontier.set(neighbor.key, neighbor);
        }
      }
      return [...frontier.values()];
    },
    findPath(start, end) {
      this.ensureRadius(Math.max(INITIAL_REVEAL_RADIUS + 2, Math.abs(end.q) + Math.abs(end.r) + 1));
      return buildPath(this, start, end);
    },
    claimLandmark(tile) {
      if (!tile || !tile.landmark || tile.landmark.claimed) return null;
      tile.landmark.claimed = true;
      return tile.landmark.kind;
    },
  };

  world.ensureRadius(INITIAL_REVEAL_RADIUS);
  for (const tile of tiles.values()) {
    if (distance({ q: tile.q, r: tile.r }, { q: 0, r: 0 }) <= INITIAL_REVEAL_RADIUS) {
      tile.revealed = true;
    }
  }
  world.ensureRadius(INITIAL_REVEAL_RADIUS + 2);
  return world;
}

export function revealKeySet(world) {
  return [...world.tiles.values()].filter((tile) => tile.revealed).map((tile) => tile.key);
}

export function isFogEdge(world, q, r) {
  const radius = Math.max(Math.abs(q), Math.abs(r), Math.abs(q + r));
  world.ensureRadius(radius + 1);
  const tile = world.get(q, r);
  if (!tile || tile.revealed) return false;
  return neighbors(q, r).some((next) => world.isRevealed(next.q, next.r));
}
