export const HEX_DIRECTIONS = [
  [1, 0],
  [1, -1],
  [0, -1],
  [-1, 0],
  [-1, 1],
  [0, 1],
];

export const NEST_KEY = "0,0";

export function keyOf(q, r) {
  return `${q},${r}`;
}

export function parseKey(key) {
  const [q, r] = String(key).split(",").map(Number);
  return Number.isInteger(q) && Number.isInteger(r) ? { q, r } : null;
}

export function distance(a, b) {
  const dq = a.q - b.q;
  const dr = a.r - b.r;
  return (Math.abs(dq) + Math.abs(dr) + Math.abs(dq + dr)) / 2;
}

export function neighbors(q, r) {
  return HEX_DIRECTIONS.map(([dq, dr]) => ({ q: q + dq, r: r + dr }));
}

export function ring(radius) {
  if (radius === 0) return [{ q: 0, r: 0 }];
  const points = [];
  for (let q = -radius; q <= radius; q += 1) {
    for (let r = -radius; r <= radius; r += 1) {
      if (distance({ q, r }, { q: 0, r: 0 }) === radius) points.push({ q, r });
    }
  }
  return points;
}

export function hexToPixel(q, r, size) {
  return {
    x: size * Math.sqrt(3) * (q + r / 2),
    y: size * 1.5 * r,
  };
}

export function pixelToHex(x, y, size) {
  const q = ((Math.sqrt(3) / 3) * x - y / 3) / size;
  const r = ((2 / 3) * y) / size;
  return roundAxial(q, r);
}

export function roundAxial(q, r) {
  let x = q;
  let z = r;
  let y = -x - z;
  let rx = Math.round(x);
  let ry = Math.round(y);
  let rz = Math.round(z);
  const dx = Math.abs(rx - x);
  const dy = Math.abs(ry - y);
  const dz = Math.abs(rz - z);
  if (dx > dy && dx > dz) {
    rx = -ry - rz;
  } else if (dy > dz) {
    ry = -rx - rz;
  } else {
    rz = -rx - ry;
  }
  return { q: rx, r: rz };
}

export function corners(size, inset = 0) {
  const radius = size - inset;
  return Array.from({ length: 6 }, (_, index) => {
    const angle = (Math.PI / 180) * (60 * index - 30);
    return { x: Math.cos(angle) * radius, y: Math.sin(angle) * radius };
  });
}

export function buildPath(world, start, end) {
  if (!start || !end) return null;
  const startKey = keyOf(start.q, start.r);
  const endKey = keyOf(end.q, end.r);
  if (!world.isWalkable(end.q, end.r)) return null;
  if (startKey === endKey) return [{ q: start.q, r: start.r }];

  const queue = [{ q: start.q, r: start.r }];
  const cameFrom = new Map([[startKey, null]]);
  let head = 0;
  while (head < queue.length) {
    const current = queue[head];
    head += 1;
    for (const next of neighbors(current.q, current.r)) {
      const nextKey = keyOf(next.q, next.r);
      if (cameFrom.has(nextKey) || !world.isWalkable(next.q, next.r)) continue;
      cameFrom.set(nextKey, current);
      if (nextKey === endKey) {
        const path = [{ q: next.q, r: next.r }];
        let cursor = current;
        while (cursor) {
          path.push({ q: cursor.q, r: cursor.r });
          cursor = cameFrom.get(keyOf(cursor.q, cursor.r));
        }
        return path.reverse();
      }
      queue.push(next);
    }
  }
  return null;
}
