import { hexToPixel, pixelToHex, corners } from "./hex.js?v=21";
import { BIOMES } from "./content.js?v=21";

const TAU = Math.PI * 2;

const RESOURCE = {
  bolt: { light: "#f6d184", mid: "#c78a37", dark: "#65401d" },
  fiber: { light: "#a7d7c2", mid: "#568f79", dark: "#284b3f" },
  cell: { light: "#f09772", mid: "#b74b35", dark: "#62251d" },
};

const TERRAIN_TINT = {
  sand: "rgba(203, 158, 92, .20)",
  rust: "rgba(139, 81, 52, .18)",
  slate: "rgba(73, 80, 72, .16)",
  salt: "rgba(225, 211, 170, .14)",
};

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

function hash(value) {
  let x = (value | 0) >>> 0;
  x ^= x >>> 16;
  x = Math.imul(x, 0x7feb352d);
  x ^= x >>> 15;
  x = Math.imul(x, 0x846ca68b);
  x ^= x >>> 16;
  return (x >>> 0) / 0xffffffff;
}

function random(seed) {
  return hash(Math.floor(seed * 1000003) ^ 0x9e3779b9);
}

function roundRect(ctx, x, y, width, height, radius) {
  const r = Math.min(radius, width / 2, height / 2);
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + width, y, x + width, y + height, r);
  ctx.arcTo(x + width, y + height, x, y + height, r);
  ctx.arcTo(x, y + height, x, y, r);
  ctx.arcTo(x, y, x + width, y, r);
  ctx.closePath();
}

function hexPath(ctx, cx, cy, size) {
  const points = corners(size);
  ctx.beginPath();
  points.forEach((point, index) => {
    if (index === 0) ctx.moveTo(cx + point.x, cy + point.y);
    else ctx.lineTo(cx + point.x, cy + point.y);
  });
  ctx.closePath();
}

function drawRivet(ctx, x, y, radius, color = "rgba(51, 36, 22, .72)") {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, TAU);
  ctx.fill();
  ctx.fillStyle = "rgba(255, 235, 181, .28)";
  ctx.beginPath();
  ctx.arc(x - radius * 0.24, y - radius * 0.28, radius * 0.45, 0, TAU);
  ctx.fill();
}

function drawBoltIcon(ctx, x, y, size) {
  const c = RESOURCE.bolt;
  ctx.save();
  ctx.translate(x, y);
  hexPath(ctx, 0, 0, size * 0.72);
  const gradient = ctx.createLinearGradient(-size, -size, size, size);
  gradient.addColorStop(0, c.light);
  gradient.addColorStop(0.55, c.mid);
  gradient.addColorStop(1, c.dark);
  ctx.fillStyle = gradient;
  ctx.fill();
  ctx.strokeStyle = c.dark;
  ctx.lineWidth = Math.max(1, size * 0.1);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(0, 0, size * 0.27, 0, TAU);
  ctx.fillStyle = "#493322";
  ctx.fill();
  ctx.beginPath();
  ctx.arc(-size * 0.05, -size * 0.06, size * 0.11, 0, TAU);
  ctx.fillStyle = "rgba(255, 248, 212, .3)";
  ctx.fill();
  ctx.restore();
}

function drawFiberIcon(ctx, x, y, size) {
  const c = RESOURCE.fiber;
  ctx.save();
  ctx.lineCap = "round";
  ctx.strokeStyle = c.dark;
  ctx.lineWidth = size * 0.25;
  ctx.beginPath();
  ctx.arc(x, y, size * 0.55, 0, TAU);
  ctx.stroke();
  ctx.strokeStyle = c.mid;
  ctx.lineWidth = size * 0.16;
  ctx.beginPath();
  ctx.arc(x, y, size * 0.55, 0, TAU);
  ctx.stroke();
  ctx.strokeStyle = c.light;
  ctx.lineWidth = size * 0.1;
  for (let index = 0; index < 3; index += 1) {
    ctx.beginPath();
    ctx.arc(x, y, size * (0.16 + index * 0.14), -0.4, Math.PI * 1.45);
    ctx.stroke();
  }
  ctx.fillStyle = c.mid;
  ctx.beginPath();
  ctx.arc(x, y, size * 0.12, 0, TAU);
  ctx.fill();
  ctx.restore();
}

function drawCellIcon(ctx, x, y, size) {
  const c = RESOURCE.cell;
  ctx.save();
  roundRect(ctx, x - size * 0.4, y - size * 0.58, size * 0.8, size * 1.08, size * 0.17);
  const gradient = ctx.createLinearGradient(x - size, y, x + size, y);
  gradient.addColorStop(0, c.light);
  gradient.addColorStop(0.5, c.mid);
  gradient.addColorStop(1, c.dark);
  ctx.fillStyle = gradient;
  ctx.fill();
  ctx.strokeStyle = "#4b241c";
  ctx.lineWidth = Math.max(1, size * 0.1);
  ctx.stroke();
  ctx.fillStyle = "#4e2b21";
  roundRect(ctx, x - size * 0.16, y - size * 0.8, size * 0.32, size * 0.24, size * 0.07);
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(x + size * 0.07, y - size * 0.38);
  ctx.lineTo(x - size * 0.23, y + size * 0.02);
  ctx.lineTo(x - size * 0.03, y + size * 0.02);
  ctx.lineTo(x - size * 0.13, y + size * 0.36);
  ctx.lineTo(x + size * 0.24, y - size * 0.1);
  ctx.lineTo(x + size * 0.02, y - size * 0.1);
  ctx.closePath();
  ctx.fillStyle = "#ffe8ad";
  ctx.fill();
  ctx.restore();
}

function drawResourceIcon(ctx, type, x, y, size, alpha = 1) {
  ctx.save();
  ctx.globalAlpha = alpha;
  if (type === "bolt") drawBoltIcon(ctx, x, y, size);
  else if (type === "fiber") drawFiberIcon(ctx, x, y, size);
  else if (type === "cell") drawCellIcon(ctx, x, y, size);
  ctx.restore();
}

function drawPallet(ctx, size, depleted = false) {
  ctx.save();
  ctx.fillStyle = "rgba(31, 21, 13, .3)";
  ctx.beginPath();
  ctx.ellipse(size * 0.13, size * 0.24, size * 0.53, size * 0.2, 0, 0, TAU);
  ctx.fill();
  const top = depleted ? "#65523d" : "#80603e";
  const edge = depleted ? "#4a3a2a" : "#513721";
  roundRect(ctx, -size * 0.4, size * 0.05, size * 0.8, size * 0.24, size * 0.04);
  ctx.fillStyle = edge;
  ctx.fill();
  roundRect(ctx, -size * 0.42, -size * 0.04, size * 0.84, size * 0.16, size * 0.035);
  ctx.fillStyle = top;
  ctx.fill();
  ctx.strokeStyle = "rgba(50, 33, 19, .55)";
  ctx.lineWidth = 1;
  for (let index = -2; index <= 2; index += 1) {
    ctx.beginPath();
    ctx.moveTo(index * size * 0.14, -size * 0.03);
    ctx.lineTo(index * size * 0.14, size * 0.11);
    ctx.stroke();
  }
  for (let index = 0; index < 4; index += 1) {
    drawRivet(ctx, -size * 0.32 + index * size * 0.21, size * 0.14, size * 0.03, "rgba(44, 29, 17, .72)");
  }
  ctx.restore();
}

function drawBoltPile(ctx, size, time) {
  ctx.save();
  const breathe = Math.sin(time * 1.4) * size * 0.006;
  ctx.fillStyle = "rgba(28, 18, 10, .24)";
  ctx.beginPath();
  ctx.ellipse(size * 0.05, -size * 0.1, size * 0.38, size * 0.13, 0.02, 0, TAU);
  ctx.fill();

  const crateX = -size * 0.02;
  const crateY = -size * 0.36 + breathe;
  ctx.fillStyle = "#4c3420";
  roundRect(ctx, crateX - size * 0.29, crateY - size * 0.1, size * 0.58, size * 0.24, size * 0.035);
  ctx.fill();
  ctx.fillStyle = "#86613a";
  roundRect(ctx, crateX - size * 0.31, crateY - size * 0.14, size * 0.62, size * 0.16, size * 0.03);
  ctx.fill();
  ctx.strokeStyle = "#402b19";
  ctx.lineWidth = 1;
  ctx.stroke();
  for (let index = 0; index < 4; index += 1) {
    ctx.strokeStyle = "rgba(65, 43, 24, .48)";
    ctx.beginPath();
    ctx.moveTo(crateX - size * 0.22 + index * size * 0.15, crateY - size * 0.13);
    ctx.lineTo(crateX - size * 0.22 + index * size * 0.15, crateY + size * 0.02);
    ctx.stroke();
  }
  for (const side of [-1, 1]) {
    ctx.fillStyle = "#57402a";
    roundRect(ctx, crateX + side * size * 0.26 - size * 0.035, crateY - size * 0.14, size * 0.07, size * 0.2, size * 0.02);
    ctx.fill();
    drawRivet(ctx, crateX + side * size * 0.255, crateY - size * 0.04, size * 0.015, "rgba(220, 186, 120, .5)");
  }

  const nuts = [
    [-size * 0.17, -size * 0.32, 0.135],
    [size * 0.04, -size * 0.35, 0.125],
    [size * 0.2, -size * 0.29, 0.12],
    [-size * 0.23, -size * 0.15, 0.145],
    [-size * 0.02, -size * 0.13, 0.165],
    [size * 0.19, -size * 0.11, 0.14],
    [size * 0.02, size * 0.03, 0.15],
  ];
  for (const [x, y, radius] of nuts) {
    drawHexNut(ctx, x, y + breathe, size * radius, (x + y) * 0.004);
  }

  ctx.save();
  ctx.translate(-size * 0.02, -size * 0.06 + breathe);
  ctx.rotate(-0.42);
  ctx.fillStyle = "#5c3d22";
  roundRect(ctx, -size * 0.03, -size * 0.05, size * 0.46, size * 0.1, size * 0.045);
  ctx.fill();
  const shaft = ctx.createLinearGradient(0, -size * 0.05, 0, size * 0.05);
  shaft.addColorStop(0, "#f0cf8a");
  shaft.addColorStop(0.42, "#b98a47");
  shaft.addColorStop(1, "#6a4724");
  ctx.fillStyle = shaft;
  roundRect(ctx, -size * 0.02, -size * 0.042, size * 0.43, size * 0.084, size * 0.04);
  ctx.fill();
  ctx.strokeStyle = "rgba(70, 45, 22, .7)";
  ctx.lineWidth = 1;
  for (let index = 1; index < 8; index += 1) {
    ctx.beginPath();
    ctx.moveTo(index * size * 0.052, -size * 0.04);
    ctx.lineTo(index * size * 0.052 - size * 0.008, size * 0.04);
    ctx.stroke();
  }
  drawHexNut(ctx, -size * 0.07, 0, size * 0.092, 0);
  ctx.restore();

  ctx.strokeStyle = "rgba(255, 232, 164, .7)";
  ctx.lineWidth = 1;
  const glint = (Math.sin(time * 2 + 0.6) + 1) / 2;
  ctx.globalAlpha = 0.25 + glint * 0.45;
  ctx.beginPath();
  ctx.moveTo(-size * 0.11, -size * 0.43 + breathe);
  ctx.lineTo(size * 0.02, -size * 0.4 + breathe);
  ctx.stroke();
  ctx.restore();
}

function drawHexNut(ctx, x, y, r, rotation) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rotation);
  ctx.fillStyle = "#6d4824";
  hexPath(ctx, 0, r * 0.17, r);
  ctx.fill();
  const metal = ctx.createLinearGradient(-r, -r, r, r);
  metal.addColorStop(0, "#f6d68c");
  metal.addColorStop(0.42, "#c8974a");
  metal.addColorStop(0.78, "#94632b");
  metal.addColorStop(1, "#65401f");
  ctx.fillStyle = metal;
  hexPath(ctx, 0, 0, r);
  ctx.fill();
  ctx.strokeStyle = "#3d2917";
  ctx.lineWidth = Math.max(1, r * 0.13);
  ctx.stroke();
  ctx.strokeStyle = "rgba(255, 242, 194, .62)";
  ctx.lineWidth = Math.max(0.8, r * 0.08);
  ctx.beginPath();
  ctx.moveTo(-r * 0.62, -r * 0.2);
  ctx.lineTo(-r * 0.22, -r * 0.66);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.38, 0, TAU);
  ctx.fillStyle = "#463020";
  ctx.fill();
  ctx.strokeStyle = "#2c1d12";
  ctx.lineWidth = Math.max(1, r * 0.1);
  ctx.stroke();
  ctx.strokeStyle = "rgba(245, 203, 116, .52)";
  ctx.lineWidth = Math.max(0.7, r * 0.055);
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.47, -2.6, -0.9);
  ctx.stroke();
  ctx.restore();
}

function drawFiberPile(ctx, size, time) {
  ctx.save();
  const bob = Math.sin(time * 1.2) * size * 0.008;
  ctx.fillStyle = "rgba(28, 18, 10, .25)";
  ctx.beginPath();
  ctx.ellipse(size * 0.02, -size * 0.04, size * 0.37, size * 0.12, 0, 0, TAU);
  ctx.fill();
  drawThreadSpool(ctx, -size * 0.14, -size * 0.18 + bob, size * 0.28, size * 0.38, -0.06);
  drawThreadSpool(ctx, size * 0.14, -size * 0.15 - bob, size * 0.3, size * 0.4, 0.08);
  ctx.strokeStyle = "rgba(120, 224, 205, .72)";
  ctx.lineWidth = size * 0.014;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(size * 0.17, -size * 0.26);
  ctx.bezierCurveTo(size * 0.34, -size * 0.38, size * 0.4, -size * 0.16, size * 0.31, -size * 0.06);
  ctx.stroke();
  ctx.fillStyle = "#8be3ce";
  ctx.beginPath();
  ctx.arc(size * 0.31, -size * 0.06, size * 0.022, 0, TAU);
  ctx.fill();
  ctx.restore();
}

function drawThreadSpool(ctx, x, y, width, height, tilt) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(tilt);
  ctx.fillStyle = "#563b23";
  roundRect(ctx, -width * 0.42, -height * 0.4, width * 0.84, height * 0.8, width * 0.08);
  ctx.fill();
  const body = ctx.createLinearGradient(-width * 0.4, 0, width * 0.4, 0);
  body.addColorStop(0, RESOURCE.fiber.dark);
  body.addColorStop(0.32, RESOURCE.fiber.mid);
  body.addColorStop(0.58, RESOURCE.fiber.light);
  body.addColorStop(1, RESOURCE.fiber.dark);
  ctx.fillStyle = body;
  roundRect(ctx, -width * 0.37, -height * 0.33, width * 0.74, height * 0.66, width * 0.06);
  ctx.fill();
  ctx.strokeStyle = "rgba(24, 54, 48, .42)";
  ctx.lineWidth = 1;
  for (let ring = 0; ring < 6; ring += 1) {
    const ringY = -height * 0.25 + ring * height * 0.09;
    ctx.beginPath();
    ctx.ellipse(0, ringY, width * 0.33, height * 0.038, 0, 0.05, Math.PI - 0.05);
    ctx.stroke();
  }
  const top = ctx.createLinearGradient(-width * 0.5, -height * 0.5, width * 0.5, -height * 0.2);
  top.addColorStop(0, "#d7b57a");
  top.addColorStop(0.55, "#a27946");
  top.addColorStop(1, "#654729");
  ctx.fillStyle = top;
  ctx.beginPath();
  ctx.ellipse(0, -height * 0.38, width * 0.46, height * 0.1, 0, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = "#4d3420";
  ctx.lineWidth = 1.2;
  ctx.stroke();
  ctx.fillStyle = RESOURCE.fiber.mid;
  ctx.beginPath();
  ctx.ellipse(0, -height * 0.39, width * 0.27, height * 0.05, 0, 0, TAU);
  ctx.fill();
  ctx.fillStyle = "#4b3220";
  ctx.beginPath();
  ctx.arc(0, -height * 0.39, width * 0.09, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = "rgba(255, 255, 225, .5)";
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.arc(0, -height * 0.39, width * 0.075, Math.PI * 1.05, Math.PI * 1.55);
  ctx.stroke();
  ctx.fillStyle = "#4e3420";
  roundRect(ctx, -width * 0.48, -height * 0.06, width * 0.96, height * 0.08, width * 0.04);
  ctx.fill();
  ctx.fillStyle = "rgba(255, 236, 188, .2)";
  roundRect(ctx, -width * 0.34, -height * 0.28, width * 0.08, height * 0.55, width * 0.03);
  ctx.fill();
  ctx.restore();
}

function drawCellPile(ctx, size, time) {
  ctx.save();
  const pulse = 0.65 + (Math.sin(time * 2.4) + 1) * 0.15;
  const glow = ctx.createRadialGradient(0, -size * 0.24, 0, 0, -size * 0.24, size * 0.5);
  glow.addColorStop(0, `rgba(255, 124, 76, ${0.2 * pulse})`);
  glow.addColorStop(1, "rgba(255, 124, 76, 0)");
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(0, -size * 0.24, size * 0.5, 0, TAU);
  ctx.fill();

  ctx.fillStyle = "rgba(28, 18, 10, .24)";
  ctx.beginPath();
  ctx.ellipse(size * 0.02, -size * 0.04, size * 0.4, size * 0.13, 0, 0, TAU);
  ctx.fill();

  ctx.fillStyle = "#4a3020";
  roundRect(ctx, -size * 0.36, -size * 0.44, size * 0.72, size * 0.36, size * 0.06);
  ctx.fill();
  ctx.strokeStyle = "#2c1c13";
  ctx.lineWidth = 1.4;
  ctx.stroke();
  ctx.fillStyle = "#7c5a38";
  roundRect(ctx, -size * 0.31, -size * 0.49, size * 0.62, size * 0.12, size * 0.035);
  ctx.fill();
  ctx.strokeStyle = "#3d2819";
  ctx.lineWidth = 1;
  ctx.stroke();
  for (const side of [-1, 1]) {
    ctx.fillStyle = "#59402a";
    roundRect(ctx, side * size * 0.31 - size * 0.045, -size * 0.48, size * 0.09, size * 0.36, size * 0.02);
    ctx.fill();
    drawRivet(ctx, side * size * 0.3, -size * 0.39, size * 0.02, "rgba(234, 204, 143, .45)");
    drawRivet(ctx, side * size * 0.3, -size * 0.19, size * 0.02, "rgba(234, 204, 143, .45)");
  }
  ctx.fillStyle = "#3a2718";
  roundRect(ctx, -size * 0.29, -size * 0.16, size * 0.58, size * 0.09, size * 0.02);
  ctx.fill();

  for (let index = 0; index < 2; index += 1) {
    const x = (index - 0.5) * size * 0.23;
    drawCellIcon(ctx, x, -size * 0.28, size * 0.25);
    ctx.fillStyle = "rgba(255, 214, 145, .32)";
    roundRect(ctx, x - size * 0.09, -size * 0.52, size * 0.18, size * 0.03, size * 0.015);
    ctx.fill();
  }
  ctx.strokeStyle = "#312118";
  ctx.lineWidth = size * 0.025;
  ctx.beginPath();
  ctx.moveTo(-size * 0.31, -size * 0.34);
  ctx.bezierCurveTo(-size * 0.47, -size * 0.24, -size * 0.42, -size * 0.04, -size * 0.26, -size * 0.02);
  ctx.stroke();
  ctx.fillStyle = `rgba(255, 178, 90, ${pulse})`;
  ctx.beginPath();
  ctx.arc(-size * 0.37, -size * 0.09, size * 0.04, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = "rgba(255, 216, 138, .55)";
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(size * 0.14, -size * 0.43);
  ctx.lineTo(size * 0.25, -size * 0.36);
  ctx.stroke();
  ctx.restore();
}

function drawResourceNode(ctx, screen, tile, size, time) {
  if (!tile.resource) return;
  const ratio = Math.min(1, tile.resource.remaining / tile.resource.capacity);
  const rich = tile.resource.remaining > tile.resource.capacity;
  const depleted = tile.resource.remaining <= 0;
  ctx.save();
  ctx.translate(screen.x, screen.y + size * 0.06);
  if (rich && !depleted) {
    const glow = ctx.createRadialGradient(0, 0, 0, 0, 0, size * 0.65);
    glow.addColorStop(0, `${RESOURCE[tile.resource.type].light}33`);
    glow.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(0, 0, size * 0.65, 0, TAU);
    ctx.fill();
    ctx.strokeStyle = "rgba(248, 220, 153, .34)";
    ctx.lineWidth = 1.2;
    ctx.setLineDash([size * 0.05, size * 0.08]);
    ctx.beginPath();
    ctx.ellipse(0, size * 0.02, size * 0.56, size * 0.32, 0, 0, TAU);
    ctx.stroke();
    ctx.setLineDash([]);
  }
  drawPallet(ctx, size, depleted);
  if (depleted) {
    ctx.strokeStyle = "rgba(62, 43, 27, .55)";
    ctx.lineWidth = size * 0.035;
    ctx.beginPath();
    ctx.arc(0, -size * 0.06, size * 0.22, 0.3, Math.PI * 1.7);
    ctx.stroke();
    ctx.setLineDash([size * 0.04, size * 0.05]);
    ctx.beginPath();
    ctx.arc(0, -size * 0.06, size * 0.29, 0, TAU);
    ctx.stroke();
    ctx.restore();
    return;
  }
  if (tile.resource.type === "bolt") drawBoltPile(ctx, size, time + tile.variant);
  else if (tile.resource.type === "fiber") drawFiberPile(ctx, size, time + tile.variant);
  else drawCellPile(ctx, size, time + tile.variant);

  ctx.fillStyle = "rgba(35, 24, 15, .55)";
  roundRect(ctx, -size * 0.27, size * 0.215, size * 0.54, size * 0.045, size * 0.02);
  ctx.fill();
  ctx.fillStyle = RESOURCE[tile.resource.type].light;
  roundRect(ctx, -size * 0.27, size * 0.215, size * 0.54 * ratio, size * 0.045, size * 0.02);
  ctx.fill();
  ctx.restore();
}

function drawBiomeScenery(ctx, screen, tile, size, time) {
  if (tile.resource || tile.landmark || hash(tile.variant) > 0.34) return;
  const s = size;
  ctx.save();
  ctx.translate(screen.x + (hash(tile.variant + 4) - 0.5) * s * 0.46, screen.y + s * 0.25);
  if (tile.biome === "ashfield") {
    ctx.fillStyle = "rgba(38, 29, 24, .38)";
    ctx.beginPath();
    ctx.ellipse(0, s * 0.04, s * 0.28, s * 0.09, 0, 0, TAU);
    ctx.fill();
    ctx.fillStyle = "#4e3b31";
    ctx.beginPath();
    ctx.moveTo(-s * 0.17, s * 0.03);
    ctx.quadraticCurveTo(-s * 0.05, -s * 0.18, s * 0.05, s * 0.03);
    ctx.quadraticCurveTo(s * 0.14, -s * 0.1, s * 0.2, s * 0.03);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = "rgba(230, 122, 72, .5)";
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(-s * 0.06, s * 0.0);
    ctx.lineTo(s * 0.01, -s * 0.08);
    ctx.lineTo(s * 0.06, -s * 0.02);
    ctx.stroke();
    const smoke = Math.sin(time * 0.8 + tile.variant) * s * 0.04;
    ctx.fillStyle = "rgba(201, 189, 165, .12)";
    ctx.beginPath();
    ctx.arc(smoke, -s * (0.17 + ((time * 0.08 + tile.variant) % 0.6)), s * 0.055, 0, TAU);
    ctx.fill();
  } else if (tile.biome === "glassmarsh") {
    ctx.fillStyle = "rgba(100, 179, 160, .12)";
    ctx.beginPath();
    ctx.ellipse(0, s * 0.04, s * 0.31, s * 0.1, 0.08, 0, TAU);
    ctx.fill();
    ctx.strokeStyle = "rgba(147, 219, 203, .45)";
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.fillStyle = "rgba(126, 201, 186, .36)";
    ctx.strokeStyle = "rgba(44, 83, 76, .6)";
    ctx.lineWidth = 1;
    for (let index = 0; index < 3; index += 1) {
      const x = (index - 1) * s * 0.09;
      const height = s * (0.14 + index * 0.06);
      ctx.beginPath();
      ctx.moveTo(x - s * 0.045, s * 0.03);
      ctx.lineTo(x + s * 0.02, -height);
      ctx.lineTo(x + s * 0.055, s * 0.03);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
    ctx.fillStyle = "rgba(220, 255, 244, .5)";
    ctx.beginPath();
    ctx.arc(s * 0.055, -s * 0.08, s * 0.012, 0, TAU);
    ctx.fill();
  } else {
    ctx.strokeStyle = "rgba(247, 233, 191, .34)";
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.moveTo(-s * 0.28, s * 0.05);
    ctx.lineTo(-s * 0.1, -s * 0.02);
    ctx.lineTo(0, s * 0.045);
    ctx.lineTo(s * 0.16, -s * 0.03);
    ctx.lineTo(s * 0.3, s * 0.04);
    ctx.stroke();
    ctx.fillStyle = "rgba(246, 229, 183, .4)";
    for (let index = 0; index < 4; index += 1) {
      const x = (index - 1.5) * s * 0.11;
      const y = index % 2 ? -s * 0.09 : s * 0.01;
      ctx.beginPath();
      ctx.moveTo(x - s * 0.03, y + s * 0.04);
      ctx.lineTo(x, y - s * 0.08 - (index % 3) * s * 0.025);
      ctx.lineTo(x + s * 0.035, y + s * 0.04);
      ctx.closePath();
      ctx.fill();
    }
  }
  ctx.restore();
}

function drawLandmark(ctx, screen, tile, size, time) {
  const landmark = tile.landmark;
  if (!landmark) return;
  const s = size * 0.56;
  const claimed = landmark.claimed;
  const pulse = 0.62 + (Math.sin(time * 2 + tile.variant) + 1) * 0.16;
  ctx.save();
  ctx.globalAlpha = claimed ? 0.72 : 1;
  ctx.translate(screen.x, screen.y + size * 0.14);
  ctx.fillStyle = "rgba(28, 18, 11, .3)";
  ctx.beginPath();
  ctx.ellipse(s * 0.08, s * 0.44, s * 0.62, s * 0.18, 0, 0, TAU);
  ctx.fill();
  if (landmark.kind === "relay") {
    ctx.strokeStyle = "#3e2c1e";
    ctx.lineWidth = s * 0.09;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(0, s * 0.38);
    ctx.lineTo(0, -s * 0.7);
    ctx.stroke();
    ctx.strokeStyle = "#b28a50";
    ctx.lineWidth = s * 0.035;
    ctx.stroke();
    ctx.save();
    ctx.translate(0, -s * 0.65);
    ctx.rotate(-0.4 + Math.sin(time * 0.45) * 0.12);
    ctx.fillStyle = claimed ? "#5d6f62" : "#8cb5a0";
    ctx.beginPath();
    ctx.ellipse(0, 0, s * 0.38, s * 0.14, 0, 0, TAU);
    ctx.fill();
    ctx.strokeStyle = "#342518";
    ctx.lineWidth = 1.2;
    ctx.stroke();
    ctx.fillStyle = claimed ? "#7b684a" : "#efcb80";
    ctx.beginPath();
    ctx.arc(0, 0, s * 0.07, 0, TAU);
    ctx.fill();
    ctx.restore();
    ctx.strokeStyle = claimed ? "rgba(164, 190, 166, .18)" : `rgba(166, 239, 210, ${pulse * 0.6})`;
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.arc(0, -s * 0.66, s * 0.52, -2.7, -0.4);
    ctx.stroke();
  } else if (landmark.kind === "cistern") {
    ctx.fillStyle = claimed ? "#6f6146" : "#819b7c";
    roundRect(ctx, -s * 0.3, -s * 0.42, s * 0.6, s * 0.8, s * 0.26);
    ctx.fill();
    ctx.strokeStyle = "#342618";
    ctx.lineWidth = 1.5;
    ctx.stroke();
    for (let index = 0; index < 3; index += 1) {
      const y = -s * 0.28 + index * s * 0.26;
      ctx.strokeStyle = "#d0ac68";
      ctx.lineWidth = s * 0.045;
      ctx.beginPath();
      ctx.ellipse(0, y, s * 0.3, s * 0.075, 0, 0, Math.PI);
      ctx.stroke();
    }
    ctx.fillStyle = claimed ? "#887b5a" : "#a9dfc8";
    ctx.beginPath();
    ctx.arc(0, -s * 0.28, s * 0.12, 0, TAU);
    ctx.fill();
    ctx.strokeStyle = "#3c2a1b";
    ctx.lineWidth = 1;
    ctx.stroke();
  } else {
    ctx.save();
    ctx.rotate(-0.12);
    ctx.fillStyle = claimed ? "#5b513c" : "#90714a";
    roundRect(ctx, -s * 0.38, -s * 0.24, s * 0.76, s * 0.52, s * 0.06);
    ctx.fill();
    ctx.strokeStyle = "#322318";
    ctx.lineWidth = 1.6;
    ctx.stroke();
    ctx.fillStyle = claimed ? "#6e654c" : "#b39257";
    ctx.beginPath();
    ctx.arc(0, 0, s * 0.24, 0, TAU);
    ctx.fill();
    ctx.strokeStyle = "#3a291a";
    ctx.lineWidth = 1.2;
    ctx.stroke();
    ctx.fillStyle = claimed ? "#847e67" : "#d5b76c";
    ctx.beginPath();
    ctx.arc(0, 0, s * 0.095, 0, TAU);
    ctx.fill();
    ctx.strokeStyle = "rgba(52, 36, 22, .7)";
    ctx.beginPath();
    ctx.moveTo(-s * 0.07, 0);
    ctx.lineTo(s * 0.07, 0);
    ctx.stroke();
    ctx.restore();
  }
  if (!claimed) {
    ctx.strokeStyle = `rgba(244, 210, 137, ${0.24 + pulse * 0.2})`;
    ctx.lineWidth = 1.2;
    ctx.setLineDash([s * 0.08, s * 0.1]);
    ctx.beginPath();
    ctx.ellipse(0, s * 0.28, s * 0.62, s * 0.22, 0, 0, TAU);
    ctx.stroke();
    ctx.setLineDash([]);
  }
  ctx.restore();
}

function drawScavenger(ctx, screen, size, time, unit) {
  const s = size * 1.0;
  const moving = unit.state === "toNode" || unit.state === "toNest";
  const harvesting = unit.state === "harvesting";
  const phase = time * (moving ? 10.5 : 3.1) + unit.id * 1.9;
  const bob = moving ? Math.sin(phase * 2) * s * 0.02 : Math.sin(phase) * s * 0.01;
  const heading = unit.renderHeading || 0;
  const cargo = unit.cargo ? RESOURCE[unit.cargo.type] : null;

  ctx.save();
  ctx.translate(screen.x, screen.y);
  ctx.fillStyle = "rgba(24, 15, 9, .32)";
  ctx.beginPath();
  ctx.ellipse(s * 0.06, s * 0.3, s * 0.62, s * 0.23, heading, 0, TAU);
  ctx.fill();
  ctx.fillStyle = "rgba(20, 13, 8, .2)";
  ctx.beginPath();
  ctx.ellipse(s * 0.26, s * 0.31, s * 0.28, s * 0.1, heading, 0, TAU);
  ctx.fill();
  ctx.rotate(heading);

  for (let side = -1; side <= 1; side += 2) {
    for (let leg = 0; leg < 3; leg += 1) {
      const hipX = s * (-0.12 + leg * 0.18);
      const hipY = side * s * 0.13;
      const swing = moving
        ? Math.sin(phase + leg * 2.1 + (side > 0 ? Math.PI : 0)) * s * 0.14
        : Math.sin(time * 2.2 + leg + unit.id) * s * 0.014;
      const lift = moving ? Math.max(0, Math.sin(phase * 2 + leg * 2 + side)) * s * 0.05 : 0;
      const kneeX = hipX + swing * 0.45 + s * 0.03;
      const kneeY = side * (s * 0.4 - lift * 0.4);
      const footX = hipX + swing + s * 0.07;
      const footY = side * (s * 0.58 - lift);
      ctx.strokeStyle = "rgba(33, 21, 12, .52)";
      ctx.lineWidth = Math.max(2, s * 0.09);
      ctx.lineCap = "round";
      ctx.lineJoin = "round";
      ctx.beginPath();
      ctx.moveTo(hipX, hipY);
      ctx.lineTo(kneeX, kneeY);
      ctx.lineTo(footX, footY);
      ctx.stroke();
      ctx.strokeStyle = "#bb8a45";
      ctx.lineWidth = Math.max(1.4, s * 0.052);
      ctx.stroke();
      ctx.strokeStyle = "rgba(255, 236, 181, .38)";
      ctx.lineWidth = Math.max(0.7, s * 0.014);
      ctx.beginPath();
      ctx.moveTo(hipX, hipY - side * s * 0.012);
      ctx.lineTo(kneeX, kneeY - side * s * 0.012);
      ctx.lineTo(footX, footY - side * s * 0.012);
      ctx.stroke();
      ctx.fillStyle = "#e2b665";
      ctx.beginPath();
      ctx.arc(kneeX, kneeY, Math.max(1.6, s * 0.048), 0, TAU);
      ctx.fill();
      ctx.strokeStyle = "#4a301b";
      ctx.lineWidth = 1;
      ctx.stroke();
      ctx.fillStyle = "#704b27";
      ctx.beginPath();
      ctx.ellipse(footX, footY, s * 0.062, s * 0.034, 0, 0, TAU);
      ctx.fill();
      ctx.strokeStyle = "#3b2717";
      ctx.stroke();
      ctx.fillStyle = "rgba(255, 229, 166, .45)";
      ctx.beginPath();
      ctx.arc(footX - s * 0.012, footY - s * 0.008, s * 0.016, 0, TAU);
      ctx.fill();
    }
  }

  ctx.save();
  ctx.translate(0, bob);

  ctx.fillStyle = "#4b311a";
  ctx.beginPath();
  ctx.ellipse(-s * 0.36, 0, s * 0.38, s * 0.27, 0, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = "#332014";
  ctx.lineWidth = Math.max(1.4, s * 0.04);
  ctx.stroke();

  const plates = [
    { x: -0.52, rx: 0.13, ry: 0.17, top: "#f6d48a", mid: "#c08b42", low: "#754b23" },
    { x: -0.37, rx: 0.17, ry: 0.215, top: "#ffdc91", mid: "#c9964c", low: "#7a4c22" },
    { x: -0.2, rx: 0.19, ry: 0.235, top: "#f2c979", mid: "#b47d35", low: "#654020" },
  ];
  for (const plate of plates) {
    const shell = ctx.createRadialGradient(
      s * (plate.x - plate.rx * 0.35),
      -s * plate.ry * 0.45,
      s * 0.01,
      s * plate.x,
      0,
      s * plate.rx * 1.2,
    );
    shell.addColorStop(0, plate.top);
    shell.addColorStop(0.5, plate.mid);
    shell.addColorStop(1, plate.low);
    ctx.fillStyle = shell;
    ctx.beginPath();
    ctx.ellipse(s * plate.x, 0, s * plate.rx, s * plate.ry, -0.06, 0, TAU);
    ctx.fill();
    ctx.strokeStyle = "#422b18";
    ctx.lineWidth = Math.max(1.2, s * 0.035);
    ctx.stroke();
    ctx.strokeStyle = "rgba(78, 48, 22, .45)";
    ctx.lineWidth = Math.max(1, s * 0.02);
    ctx.beginPath();
    ctx.ellipse(s * plate.x, 0, s * plate.rx * 0.72, s * plate.ry * 0.72, -0.06, -2.5, -0.7);
    ctx.stroke();
  }
  drawRivet(ctx, -s * 0.5, -s * 0.07, s * 0.026, "rgba(70, 43, 19, .66)");
  drawRivet(ctx, -s * 0.36, s * 0.09, s * 0.024, "rgba(70, 43, 19, .66)");
  drawRivet(ctx, -s * 0.27, -s * 0.12, s * 0.022, "rgba(70, 43, 19, .66)");

  ctx.strokeStyle = "#59401f";
  ctx.lineWidth = Math.max(1.2, s * 0.028);
  ctx.beginPath();
  ctx.moveTo(-s * 0.54, -s * 0.055);
  ctx.bezierCurveTo(-s * 0.38, -s * 0.14, -s * 0.22, -s * 0.12, -s * 0.08, -s * 0.07);
  ctx.stroke();
  ctx.strokeStyle = "rgba(255, 224, 158, .45)";
  ctx.lineWidth = Math.max(0.7, s * 0.012);
  ctx.beginPath();
  ctx.moveTo(-s * 0.52, -s * 0.07);
  ctx.bezierCurveTo(-s * 0.38, -s * 0.155, -s * 0.22, -s * 0.135, -s * 0.08, -s * 0.085);
  ctx.stroke();
  ctx.fillStyle = "#8e6837";
  ctx.beginPath();
  ctx.arc(-s * 0.33, -s * 0.11, s * 0.034, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = "#4a311b";
  ctx.lineWidth = 1;
  ctx.stroke();

  const body = ctx.createLinearGradient(-s * 0.14, -s * 0.22, s * 0.2, s * 0.24);
  body.addColorStop(0, "#eac473");
  body.addColorStop(0.35, "#b9823a");
  body.addColorStop(0.72, "#805525");
  body.addColorStop(1, "#54371d");
  roundRect(ctx, -s * 0.12, -s * 0.24, s * 0.36, s * 0.47, s * 0.1);
  ctx.fillStyle = body;
  ctx.fill();
  ctx.strokeStyle = "#412a18";
  ctx.lineWidth = Math.max(1.4, s * 0.045);
  ctx.stroke();
  ctx.fillStyle = "#2f5348";
  roundRect(ctx, -s * 0.05, -s * 0.15, s * 0.18, s * 0.25, s * 0.035);
  ctx.fill();
  ctx.strokeStyle = "#d3aa5c";
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.strokeStyle = "rgba(10, 27, 22, .55)";
  for (let index = 0; index < 3; index += 1) {
    ctx.beginPath();
    ctx.moveTo(-s * 0.02, -s * 0.08 + index * s * 0.055);
    ctx.lineTo(s * 0.09, -s * 0.08 + index * s * 0.055);
    ctx.stroke();
  }
  for (const [x, y] of [[-0.03, -0.15], [0.1, -0.15], [-0.03, 0.11], [0.1, 0.11]]) {
    drawRivet(ctx, s * x, s * y, s * 0.016, "rgba(255, 235, 175, .52)");
  }
  ctx.fillStyle = "#d9b467";
  ctx.beginPath();
  ctx.arc(s * 0.04, -s * 0.02, s * 0.052, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = "#4a301b";
  ctx.stroke();
  ctx.strokeStyle = "#5a3a1f";
  ctx.lineWidth = Math.max(1, s * 0.018);
  ctx.beginPath();
  ctx.moveTo(s * 0.04, -s * 0.02);
  ctx.lineTo(s * 0.075, -s * 0.05);
  ctx.stroke();

  ctx.fillStyle = "#5a3c21";
  roundRect(ctx, -s * 0.1, -s * 0.38, s * 0.12, s * 0.2, s * 0.035);
  ctx.fill();
  ctx.strokeStyle = "#332114";
  ctx.lineWidth = 1.2;
  ctx.stroke();
  ctx.fillStyle = "#2c1f15";
  ctx.beginPath();
  ctx.ellipse(-s * 0.04, -s * 0.385, s * 0.07, s * 0.028, 0, 0, TAU);
  ctx.fill();
  for (let index = 0; index < 3; index += 1) {
    const puff = (time * 0.5 + index * 0.33 + unit.id * 0.17) % 1;
    ctx.fillStyle = `rgba(214, 204, 180, ${(1 - puff) * 0.28})`;
    ctx.beginPath();
    ctx.arc(
      -s * 0.04 + Math.sin(puff * 6 + unit.id) * s * 0.04,
      -s * 0.4 - puff * s * 0.26,
      s * (0.022 + puff * 0.04),
      0,
      TAU,
    );
    ctx.fill();
  }

  const rackY = cargo ? -s * 0.52 : -s * 0.42;
  ctx.strokeStyle = "#4a311b";
  ctx.lineWidth = Math.max(1.2, s * 0.028);
  ctx.beginPath();
  ctx.moveTo(-s * 0.1, -s * 0.24);
  ctx.lineTo(-s * 0.11, rackY + s * 0.1);
  ctx.moveTo(s * 0.16, -s * 0.22);
  ctx.lineTo(s * 0.17, rackY + s * 0.1);
  ctx.stroke();
  if (cargo) {
    ctx.fillStyle = "#4b3420";
    roundRect(ctx, -s * 0.15, rackY, s * 0.34, s * 0.2, s * 0.045);
    ctx.fill();
    ctx.strokeStyle = "#2c1d12";
    ctx.lineWidth = 1.2;
    ctx.stroke();
    ctx.fillStyle = cargo.dark;
    roundRect(ctx, -s * 0.12, rackY + s * 0.025, s * 0.28, s * 0.15, s * 0.035);
    ctx.fill();
    ctx.strokeStyle = cargo.light;
    ctx.globalAlpha = 0.55;
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.globalAlpha = 1;
    drawResourceIcon(ctx, unit.cargo.type, s * 0.02, rackY + s * 0.1, s * 0.16);
    ctx.strokeStyle = "#302116";
    ctx.lineWidth = 1;
    for (const x of [-0.07, 0.12]) {
      ctx.beginPath();
      ctx.moveTo(s * x, rackY + s * 0.01);
      ctx.lineTo(s * (x + 0.01), rackY + s * 0.18);
      ctx.stroke();
    }
  } else {
    ctx.strokeStyle = "#8e6a3d";
    ctx.lineWidth = Math.max(1.2, s * 0.026);
    roundRect(ctx, -s * 0.15, rackY, s * 0.33, s * 0.15, s * 0.035);
    ctx.stroke();
    ctx.strokeStyle = "rgba(60, 40, 23, .5)";
    ctx.lineWidth = 1;
    for (let index = 0; index < 3; index += 1) {
      ctx.beginPath();
      ctx.moveTo(-s * 0.12 + index * s * 0.1, rackY + s * 0.03);
      ctx.lineTo(-s * 0.1 + index * s * 0.1, rackY + s * 0.12);
      ctx.stroke();
    }
  }

  ctx.strokeStyle = "#4a2f1a";
  ctx.lineWidth = s * 0.1;
  ctx.beginPath();
  ctx.moveTo(s * 0.19, 0);
  ctx.lineTo(s * 0.27, 0);
  ctx.stroke();
  ctx.strokeStyle = "#d0a055";
  ctx.lineWidth = s * 0.055;
  ctx.stroke();

  const helmet = ctx.createRadialGradient(s * 0.32, -s * 0.08, s * 0.015, s * 0.38, 0, s * 0.28);
  helmet.addColorStop(0, "#ffe0a0");
  helmet.addColorStop(0.45, "#c9954a");
  helmet.addColorStop(0.82, "#8c5c28");
  helmet.addColorStop(1, "#5b3a1d");
  ctx.fillStyle = helmet;
  ctx.beginPath();
  ctx.arc(s * 0.38, s * 0.01, s * 0.2, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = "#422a18";
  ctx.lineWidth = Math.max(1.4, s * 0.045);
  ctx.stroke();
  ctx.fillStyle = "#2b1d14";
  roundRect(ctx, s * 0.38, -s * 0.075, s * 0.19, s * 0.15, s * 0.06);
  ctx.fill();
  ctx.strokeStyle = "#d6ac62";
  ctx.lineWidth = 1;
  ctx.stroke();
  for (const side of [-1, 1]) {
    ctx.fillStyle = "#ffc75e";
    ctx.shadowColor = "#ffca63";
    ctx.shadowBlur = s * 0.16;
    ctx.beginPath();
    ctx.arc(s * 0.45, side * s * 0.06, s * 0.046, 0, TAU);
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.fillStyle = "rgba(255, 255, 228, .9)";
    ctx.beginPath();
    ctx.arc(s * 0.438, side * s * 0.06 - s * 0.012, s * 0.015, 0, TAU);
    ctx.fill();
  }
  ctx.strokeStyle = "#d5ad64";
  ctx.lineWidth = Math.max(0.8, s * 0.018);
  ctx.beginPath();
  ctx.arc(s * 0.37, -s * 0.015, s * 0.16, Math.PI * 1.08, Math.PI * 1.55);
  ctx.stroke();

  for (const side of [-1, 1]) {
    ctx.strokeStyle = "#55361d";
    ctx.lineWidth = Math.max(1.2, s * 0.035);
    ctx.beginPath();
    ctx.moveTo(s * 0.52, side * s * 0.09);
    ctx.quadraticCurveTo(s * 0.62, side * s * 0.12, s * 0.65, side * s * 0.035);
    ctx.stroke();
    ctx.strokeStyle = "rgba(255, 222, 150, .55)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(s * 0.53, side * s * 0.075);
    ctx.quadraticCurveTo(s * 0.61, side * s * 0.1, s * 0.64, side * s * 0.04);
    ctx.stroke();
  }

  for (const side of [-1, 1]) {
    ctx.strokeStyle = "#5b3a20";
    ctx.lineWidth = Math.max(1, s * 0.022);
    ctx.beginPath();
    ctx.moveTo(s * 0.36, side * s * 0.16);
    ctx.bezierCurveTo(
      s * 0.5,
      side * s * 0.47,
      s * 0.68,
      side * s * 0.4,
      s * 0.6,
      side * s * 0.3,
    );
    ctx.stroke();
    ctx.fillStyle = "#ffd06a";
    ctx.shadowColor = "#ffca63";
    ctx.shadowBlur = s * 0.1;
    ctx.beginPath();
    ctx.arc(s * 0.6, side * s * 0.3, s * 0.024, 0, TAU);
    ctx.fill();
    ctx.shadowBlur = 0;
  }

  ctx.save();
  ctx.translate(s * 0.34, s * 0.19);
  ctx.rotate(0.16);
  ctx.strokeStyle = "#4a2f1a";
  ctx.lineWidth = s * 0.07;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(s * 0.16, s * 0.02);
  ctx.stroke();
  ctx.strokeStyle = "#b88943";
  ctx.lineWidth = s * 0.035;
  ctx.stroke();
  const drill = ctx.createLinearGradient(0, -s * 0.08, 0, s * 0.08);
  drill.addColorStop(0, "#f9dc97");
  drill.addColorStop(0.45, "#c5954c");
  drill.addColorStop(1, "#6c4623");
  ctx.fillStyle = drill;
  ctx.beginPath();
  ctx.moveTo(s * 0.14, -s * 0.075);
  ctx.lineTo(s * 0.42, -s * 0.012);
  ctx.lineTo(s * 0.14, s * 0.075);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = "#3f2917";
  ctx.lineWidth = 1.2;
  ctx.stroke();
  const spin = harvesting ? time * 15 : time * 1.2;
  ctx.strokeStyle = "rgba(72, 45, 23, .75)";
  ctx.lineWidth = Math.max(0.8, s * 0.016);
  for (let index = 0; index < 3; index += 1) {
    const offset = ((spin + index * 0.7) % 1) * 0.22;
    ctx.beginPath();
    ctx.moveTo(s * (0.14 + offset), -s * 0.062);
    ctx.lineTo(s * (0.2 + offset), s * 0.062);
    ctx.stroke();
  }
  if (harvesting) {
    ctx.fillStyle = "rgba(255, 188, 82, .8)";
    ctx.beginPath();
    ctx.arc(s * 0.43, 0, s * 0.024, 0, TAU);
    ctx.fill();
  }
  ctx.restore();

  ctx.restore();
  ctx.restore();
}

function drawBeacon(ctx, screen, size, time, ghost = false, strong = false) {
  const s = size * 0.88;
  ctx.save();
  ctx.globalAlpha = ghost ? 0.4 : 1;
  ctx.translate(screen.x, screen.y);
  const sway = Math.sin(time * 1.7) * 0.022;
  const pulse = 0.72 + (Math.sin(time * 2.4) + 1) * 0.14;

  ctx.fillStyle = "rgba(27, 18, 11, .34)";
  ctx.beginPath();
  ctx.ellipse(s * 0.12, s * 0.29, s * 0.55, s * 0.19, 0, 0, TAU);
  ctx.fill();

  const feet = [
    { angle: -Math.PI / 2 + 0.45, reach: 0.52, depth: -0.05 },
    { angle: Math.PI / 2 + 0.5, reach: 0.5, depth: 0.07 },
    { angle: Math.PI / 2 - 0.62, reach: 0.44, depth: 0.04 },
  ];
  for (const foot of feet) {
    const fx = Math.cos(foot.angle) * s * foot.reach;
    const fy = s * 0.12 + Math.sin(foot.angle) * s * foot.reach * 0.42 + s * foot.depth;
    ctx.strokeStyle = "#3f2b1a";
    ctx.lineWidth = s * 0.075;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(0, -s * 0.06);
    ctx.lineTo(fx, fy);
    ctx.stroke();
    ctx.strokeStyle = "#a47a41";
    ctx.lineWidth = s * 0.032;
    ctx.beginPath();
    ctx.moveTo(0, -s * 0.06);
    ctx.lineTo(fx, fy);
    ctx.stroke();
    ctx.fillStyle = "#6b4b2a";
    ctx.beginPath();
    ctx.ellipse(fx, fy, s * 0.105, s * 0.055, 0, 0, TAU);
    ctx.fill();
    ctx.strokeStyle = "#3a2716";
    ctx.lineWidth = 1;
    ctx.stroke();
    drawRivet(ctx, fx, fy, s * 0.018, "rgba(255, 231, 165, .45)");
  }

  ctx.fillStyle = "#5a3e24";
  ctx.beginPath();
  ctx.ellipse(0, s * 0.15, s * 0.4, s * 0.15, 0, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = "#392416";
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.fillStyle = "#8a6338";
  ctx.beginPath();
  ctx.ellipse(0, s * 0.12, s * 0.34, s * 0.115, 0, 0, TAU);
  ctx.fill();
  for (let index = 0; index < 6; index += 1) {
    const angle = index * (TAU / 6) + 0.26;
    drawRivet(
      ctx,
      Math.cos(angle) * s * 0.28,
      s * 0.12 + Math.sin(angle) * s * 0.09,
      s * 0.02,
      "rgba(47, 30, 15, .7)",
    );
  }

  const housing = ctx.createLinearGradient(-s * 0.26, -s * 0.24, s * 0.26, s * 0.14);
  housing.addColorStop(0, "#e6c076");
  housing.addColorStop(0.4, "#b1813d");
  housing.addColorStop(0.8, "#7c5225");
  housing.addColorStop(1, "#5b3a1d");
  roundRect(ctx, -s * 0.26, -s * 0.22, s * 0.52, s * 0.34, s * 0.07);
  ctx.fillStyle = housing;
  ctx.fill();
  ctx.strokeStyle = "#412a17";
  ctx.lineWidth = Math.max(1.4, s * 0.042);
  ctx.stroke();
  ctx.fillStyle = "#2f4d44";
  roundRect(ctx, -s * 0.17, -s * 0.14, s * 0.2, s * 0.18, s * 0.03);
  ctx.fill();
  ctx.strokeStyle = "#dab369";
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.fillStyle = "#f0cf8c";
  ctx.beginPath();
  ctx.arc(-s * 0.074, -s * 0.05, s * 0.045, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = "#5a3b20";
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.strokeStyle = "#6b4524";
  ctx.lineWidth = Math.max(0.8, s * 0.018);
  ctx.beginPath();
  ctx.moveTo(-s * 0.074, -s * 0.05);
  ctx.lineTo(-s * 0.045, -s * 0.075);
  ctx.stroke();
  for (let index = 0; index < 3; index += 1) {
    ctx.strokeStyle = "rgba(73, 46, 22, .55)";
    ctx.beginPath();
    ctx.moveTo(s * 0.06, -s * 0.13 + index * s * 0.05);
    ctx.lineTo(s * 0.19, -s * 0.13 + index * s * 0.05);
    ctx.stroke();
  }
  drawRivet(ctx, s * 0.17, s * 0.06, s * 0.022, "rgba(255, 233, 174, .48)");
  drawRivet(ctx, -s * 0.19, s * 0.06, s * 0.02, "rgba(255, 233, 174, .42)");

  ctx.strokeStyle = "#48301b";
  ctx.lineWidth = s * 0.045;
  ctx.beginPath();
  ctx.moveTo(0, -s * 0.2);
  ctx.lineTo(sway * s, -s * 1.02);
  ctx.stroke();
  ctx.strokeStyle = "#c79a51";
  ctx.lineWidth = s * 0.022;
  ctx.beginPath();
  ctx.moveTo(-s * 0.012, -s * 0.2);
  ctx.lineTo(sway * s - s * 0.012, -s * 1.0);
  ctx.stroke();

  ctx.strokeStyle = "rgba(69, 46, 25, .62)";
  ctx.lineWidth = 1;
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(sway * s, -s * 0.92);
    ctx.quadraticCurveTo(side * s * 0.32, -s * 0.55, side * s * 0.3, s * 0.16);
    ctx.stroke();
  }

  ctx.save();
  ctx.translate(sway * s, -s * 0.98);
  const bulbGlow = ctx.createRadialGradient(0, 0, 0, 0, 0, s * 0.26);
  bulbGlow.addColorStop(0, `rgba(255, 230, 158, ${0.4 * pulse})`);
  bulbGlow.addColorStop(1, "rgba(255, 204, 111, 0)");
  ctx.fillStyle = bulbGlow;
  ctx.beginPath();
  ctx.arc(0, 0, s * 0.26, 0, TAU);
  ctx.fill();
  ctx.fillStyle = "#fbe3a3";
  ctx.shadowColor = "#ffd477";
  ctx.shadowBlur = strong ? s * 0.28 : s * 0.11;
  ctx.beginPath();
  ctx.arc(0, 0, s * 0.075, 0, TAU);
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.strokeStyle = "#6d4a25";
  ctx.lineWidth = Math.max(0.9, s * 0.018);
  for (let index = 0; index < 3; index += 1) {
    ctx.beginPath();
    ctx.arc(0, 0, s * 0.115, -Math.PI / 2 + index * (TAU / 3), -Math.PI / 2 + index * (TAU / 3) + 0.75);
    ctx.stroke();
  }
  ctx.restore();

  ctx.save();
  ctx.translate(sway * s, -s * 1.08);
  ctx.rotate(time * 1.35);
  ctx.strokeStyle = "#4b331d";
  ctx.lineWidth = Math.max(0.9, s * 0.018);
  for (let index = 0; index < 3; index += 1) {
    ctx.save();
    ctx.rotate(index * (TAU / 3));
    const blade = ctx.createLinearGradient(s * 0.05, 0, s * 0.36, 0);
    blade.addColorStop(0, "#8f6632");
    blade.addColorStop(0.55, "#e3bf78");
    blade.addColorStop(1, "#6c4a24");
    ctx.fillStyle = blade;
    ctx.beginPath();
    ctx.ellipse(s * 0.2, 0, s * 0.18, s * 0.045, 0, 0, TAU);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }
  ctx.fillStyle = "#e8c47c";
  ctx.beginPath();
  ctx.arc(0, 0, s * 0.045, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = "#3d2918";
  ctx.stroke();
  ctx.restore();

  ctx.strokeStyle = strong ? "rgba(255, 218, 139, .8)" : "rgba(236, 192, 113, .4)";
  ctx.lineWidth = 1.4;
  for (let index = 0; index < 2; index += 1) {
    const radius = s * (0.4 + index * 0.22) + Math.sin(time * 2.2 + index) * s * 0.02;
    ctx.beginPath();
    ctx.arc(sway * s, -s * 0.98, radius, -0.9, 0.5);
    ctx.stroke();
  }
  ctx.restore();
}

function drawNest(ctx, screen, size, time, options) {
  const s = size * 0.94;
  ctx.save();
  ctx.translate(screen.x, screen.y);
  const breathe = Math.sin(time * 1.2) * s * 0.008;
  const spin = time * 0.42;

  ctx.fillStyle = "rgba(28, 18, 11, .36)";
  ctx.beginPath();
  ctx.ellipse(s * 0.12, s * 0.66, s * 0.92, s * 0.28, 0, 0, TAU);
  ctx.fill();

  ctx.fillStyle = "#5c4128";
  ctx.beginPath();
  ctx.ellipse(0, s * 0.56, s * 0.82, s * 0.23, 0, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = "#332216";
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = "#896640";
  ctx.beginPath();
  ctx.ellipse(0, s * 0.49, s * 0.76, s * 0.19, 0, 0, TAU);
  ctx.fill();
  for (let index = 0; index < 8; index += 1) {
    const angle = index * (TAU / 8) + 0.2;
    drawRivet(ctx, Math.cos(angle) * s * 0.66, s * 0.49 + Math.sin(angle) * s * 0.15, s * 0.03, "rgba(48, 31, 18, .7)");
  }

  const mk = ctx.createLinearGradient(-s * 0.52, 0, s * 0.55, 0);
  mk.addColorStop(0, "#6e4b2b");
  mk.addColorStop(0.18, "#bd9450");
  mk.addColorStop(0.52, "#e3bc6e");
  mk.addColorStop(0.8, "#a47636");
  mk.addColorStop(1, "#5e3d22");
  ctx.fillStyle = mk;
  roundRect(ctx, -s * 0.52, -s * 0.42 + breathe, s * 1.04, s * 0.92, s * 0.24);
  ctx.fill();
  ctx.strokeStyle = "#3c2818";
  ctx.lineWidth = Math.max(2, s * 0.035);
  ctx.stroke();

  ctx.save();
  roundRect(ctx, -s * 0.5, -s * 0.4 + breathe, s, s * 0.88, s * 0.22);
  ctx.clip();
  for (let index = 0; index < 8; index += 1) {
    const x = -s * 0.42 + index * s * 0.12;
    ctx.strokeStyle = "rgba(78, 48, 23, .24)";
    ctx.lineWidth = Math.max(1, s * 0.015);
    ctx.beginPath();
    ctx.moveTo(x, -s * 0.4 + breathe);
    ctx.lineTo(x + s * 0.02, s * 0.46 + breathe);
    ctx.stroke();
  }
  ctx.fillStyle = "rgba(255, 244, 203, .16)";
  ctx.beginPath();
  ctx.ellipse(-s * 0.26, -s * 0.24 + breathe, s * 0.16, s * 0.4, 0.22, 0, TAU);
  ctx.fill();
  ctx.restore();

  ctx.fillStyle = "#73502f";
  roundRect(ctx, -s * 0.55, -s * 0.18 + breathe, s * 1.1, s * 0.105, s * 0.03);
  ctx.fill();
  ctx.fillStyle = "#b78b4b";
  roundRect(ctx, -s * 0.55, -s * 0.21 + breathe, s * 1.1, s * 0.04, s * 0.02);
  ctx.fill();
  for (let index = 0; index < 7; index += 1) {
    drawRivet(ctx, -s * 0.45 + index * s * 0.15, -s * 0.08 + breathe, s * 0.02, "rgba(53, 34, 19, .76)");
  }

  [-1, 0, 1].forEach((slot, index) => {
    const x = slot * s * 0.27;
    const y = s * 0.12 + breathe;
    ctx.fillStyle = "#4b3421";
    ctx.beginPath();
    ctx.arc(x, y, s * 0.105, 0, TAU);
    ctx.fill();
    ctx.strokeStyle = "#d6ad60";
    ctx.lineWidth = Math.max(1.5, s * 0.026);
    ctx.stroke();
    const glass = ctx.createRadialGradient(x - s * 0.025, y - s * 0.03, 0, x, y, s * 0.085);
    glass.addColorStop(0, index === 1 ? "#ffdc91" : "#f5a85e");
    glass.addColorStop(0.55, index === 1 ? "#c17a3a" : "#7e4a2a");
    glass.addColorStop(1, "#2b2117");
    ctx.fillStyle = glass;
    ctx.beginPath();
    ctx.arc(x, y, s * 0.078, 0, TAU);
    ctx.fill();
    ctx.strokeStyle = "rgba(255, 226, 161, .3)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(x - s * 0.015, y - s * 0.015, s * 0.055, Math.PI * 1.1, Math.PI * 1.7);
    ctx.stroke();
  });

  ctx.fillStyle = "#5d3f26";
  roundRect(ctx, s * 0.27, -s * 0.93 + breathe, s * 0.2, s * 0.57, s * 0.05);
  ctx.fill();
  ctx.strokeStyle = "#352317";
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = "#462d1a";
  ctx.beginPath();
  ctx.ellipse(s * 0.37, -s * 0.94 + breathe, s * 0.14, s * 0.065, 0, 0, TAU);
  ctx.fill();
  const smoke = 0.12 + (Math.sin(time * 1.4) + 1) * 0.04;
  for (let index = 0; index < 3; index += 1) {
    ctx.fillStyle = `rgba(221, 211, 184, ${smoke / (index + 1)})`;
    ctx.beginPath();
    ctx.arc(s * 0.38 + Math.sin(time * 0.7 + index) * s * 0.06, -s * (1.02 + index * 0.14), s * (0.08 + index * 0.03), 0, TAU);
    ctx.fill();
  }

  ctx.strokeStyle = "#4b301d";
  ctx.lineWidth = s * 0.055;
  ctx.beginPath();
  ctx.moveTo(-s * 0.43, -s * 0.03 + breathe);
  ctx.lineTo(-s * 0.61, -s * 0.03 + breathe);
  ctx.lineTo(-s * 0.64, s * 0.18 + breathe);
  ctx.stroke();
  ctx.fillStyle = "#8b693f";
  ctx.beginPath();
  ctx.arc(-s * 0.64, s * 0.18 + breathe, s * 0.055, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = "#3d2917";
  ctx.lineWidth = 1.2;
  ctx.stroke();

  ctx.save();
  ctx.translate(-s * 0.58, s * 0.3 + breathe);
  ctx.rotate(spin);
  ctx.strokeStyle = "#4f351e";
  ctx.lineWidth = s * 0.035;
  ctx.beginPath();
  ctx.arc(0, 0, s * 0.11, 0, TAU);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(0, -s * 0.11);
  ctx.lineTo(0, -s * 0.25);
  ctx.moveTo(0, s * 0.11);
  ctx.lineTo(0, s * 0.2);
  ctx.stroke();
  ctx.strokeStyle = "#d4ad63";
  ctx.lineWidth = s * 0.018;
  ctx.beginPath();
  ctx.arc(0, 0, s * 0.11, 0, TAU);
  ctx.stroke();
  ctx.restore();

  ctx.fillStyle = "#45301d";
  roundRect(ctx, -s * 0.39, s * 0.35, s * 0.78, s * 0.16, s * 0.05);
  ctx.fill();
  ctx.strokeStyle = "#2d1f13";
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.strokeStyle = "rgba(237, 187, 100, .5)";
  ctx.lineWidth = 1;
  for (let index = 0; index < 6; index += 1) {
    ctx.beginPath();
    ctx.moveTo(-s * 0.32 + index * s * 0.13, s * 0.36);
    ctx.lineTo(-s * 0.35 + index * s * 0.13, s * 0.5);
    ctx.stroke();
  }

  const lamp = options.fogReady ? "#ffd67b" : "#e19658";
  ctx.fillStyle = lamp;
  ctx.shadowColor = lamp;
  ctx.shadowBlur = options.fogReady ? s * 0.32 : s * 0.08;
  ctx.beginPath();
  ctx.arc(0, s * 0.5, s * 0.045, 0, TAU);
  ctx.fill();
  ctx.shadowBlur = 0;

  if (options.coreLevel > 0) {
    ctx.strokeStyle = "rgba(92, 226, 190, .36)";
    ctx.lineWidth = 1.4;
    ctx.setLineDash([s * 0.08, s * 0.11]);
    ctx.lineDashOffset = -time * s * 0.1;
    ctx.beginPath();
    ctx.ellipse(0, s * 0.17 + breathe, s * 0.72, s * 0.54, 0, 0, TAU);
    ctx.stroke();
    ctx.setLineDash([]);
    for (const side of [-1, 1]) {
      ctx.save();
      ctx.translate(side * s * 0.49, s * 0.04 + breathe);
      ctx.rotate(side * 0.28);
      const armor = ctx.createLinearGradient(0, -s * 0.2, 0, s * 0.22);
      armor.addColorStop(0, "#d8b46b");
      armor.addColorStop(0.5, "#8d6a3c");
      armor.addColorStop(1, "#4b3421");
      ctx.fillStyle = armor;
      roundRect(ctx, -s * 0.07, -s * 0.2, s * 0.14, s * 0.4, s * 0.035);
      ctx.fill();
      ctx.strokeStyle = "#382417";
      ctx.lineWidth = 1.3;
      ctx.stroke();
      drawRivet(ctx, 0, -s * 0.13, s * 0.018, "rgba(255, 234, 178, .5)");
      drawRivet(ctx, 0, s * 0.13, s * 0.018, "rgba(55, 35, 19, .72)");
      ctx.restore();
    }
    ctx.save();
    ctx.translate(0, -s * 1.18);
    ctx.rotate(time * 0.75);
    ctx.strokeStyle = "rgba(156, 238, 211, .68)";
    ctx.lineWidth = 1.2;
    for (let index = 0; index < 4; index += 1) {
      const angle = index * (TAU / 4);
      ctx.beginPath();
      ctx.arc(Math.cos(angle) * s * 0.11, Math.sin(angle) * s * 0.07, s * 0.035, angle, angle + 1.9);
      ctx.stroke();
    }
    ctx.fillStyle = "#c2f1dd";
    ctx.shadowColor = "#8de7c9";
    ctx.shadowBlur = s * 0.12;
    ctx.beginPath();
    ctx.arc(0, 0, s * 0.026, 0, TAU);
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.restore();
  }

  if (Number.isFinite(options.coreHp)) {
    const segments = options.coreMaxHp || 8;
    const radius = s * 0.62;
    const gap = 0.08;
    for (let index = 0; index < segments; index += 1) {
      const start = -Math.PI / 2 + (index / segments) * TAU + gap / 2;
      const end = -Math.PI / 2 + ((index + 1) / segments) * TAU - gap / 2;
      ctx.strokeStyle = index < options.coreHp
        ? (options.coreHp <= 3 ? "#e47755" : "#efc87a")
        : "rgba(58, 41, 25, .5)";
      ctx.lineWidth = options.coreHp <= 3 ? 3 : 2;
      ctx.beginPath();
      ctx.arc(0, s * 0.52, radius, start, end);
      ctx.stroke();
    }
  }

  if (options.fogReady) {
    const flutter = Math.sin(time * 10.5);
    const hover = Math.sin(time * 2.2) * s * 0.03;
    const glow = ctx.createRadialGradient(0, -s * 1.0, 0, 0, -s * 1.0, s * 0.42);
    glow.addColorStop(0, "rgba(255, 218, 143, .22)");
    glow.addColorStop(1, "rgba(255, 202, 107, 0)");
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(0, -s * 1.0, s * 0.42, 0, TAU);
    ctx.fill();
    ctx.save();
    ctx.translate(0, -s * 1.0 + hover);
    for (const side of [-1, 1]) {
      const wing = ctx.createLinearGradient(0, 0, side * s * 0.34, -s * 0.1);
      wing.addColorStop(0, "#f7e2b1");
      wing.addColorStop(0.55, "#d9b272");
      wing.addColorStop(1, "#967044");
      ctx.fillStyle = wing;
      ctx.beginPath();
      ctx.ellipse(
        side * s * 0.17,
        -s * 0.02,
        s * 0.17,
        s * (0.075 + Math.abs(flutter) * 0.022),
        side * (-0.32 + flutter * 0.05),
        0,
        TAU,
      );
      ctx.fill();
      ctx.strokeStyle = "#5a3c22";
      ctx.lineWidth = 1;
      ctx.stroke();
      ctx.strokeStyle = "rgba(97, 66, 36, .58)";
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(side * s * 0.3, -s * 0.055);
      ctx.stroke();
    }
    ctx.fillStyle = "#e9c47e";
    ctx.beginPath();
    ctx.ellipse(0, 0, s * 0.035, s * 0.12, 0, 0, TAU);
    ctx.fill();
    ctx.strokeStyle = "#4f341e";
    ctx.stroke();
    ctx.strokeStyle = "#d6ad68";
    ctx.lineWidth = 1;
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(side * s * 0.012, -s * 0.08);
      ctx.quadraticCurveTo(side * s * 0.09, -s * 0.2, side * s * 0.14, -s * 0.19);
      ctx.stroke();
    }
    ctx.restore();

    ctx.strokeStyle = `rgba(255, 214, 131, ${0.32 + Math.abs(flutter) * 0.25})`;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.ellipse(0, s * 0.52, s * 0.55, s * 0.2, 0, 0, TAU);
    ctx.stroke();
  }
  ctx.restore();
}

function drawHealthPips(ctx, x, y, hp, maxHp, color, segmentWidth = 3) {
  const total = maxHp * (segmentWidth + 1) - 1;
  ctx.save();
  ctx.translate(x - total / 2, y);
  for (let index = 0; index < maxHp; index += 1) {
    ctx.fillStyle = index < hp ? color : "rgba(45, 30, 20, .62)";
    ctx.fillRect(index * (segmentWidth + 1), 0, segmentWidth, 2);
  }
  ctx.restore();
}

function drawEnemyNest(ctx, screen, size, time, nest) {
  const isBoss = nest.variant === "boss";
  const s = size * (isBoss ? 1.16 : 0.98);
  const isSpitter = nest.variant === "spitter";
  ctx.save();
  ctx.translate(screen.x, screen.y);
  ctx.fillStyle = "rgba(20, 10, 8, .45)";
  ctx.beginPath();
  ctx.ellipse(s * 0.08, s * 0.2, s * 0.62, s * 0.24, 0, 0, TAU);
  ctx.fill();

  const pulse = 0.55 + (Math.sin(time * 2.1 + nest.id) + 1) * 0.2;
  ctx.strokeStyle = isBoss
    ? `rgba(241, 184, 90, ${0.22 + pulse * 0.2})`
    : isSpitter
      ? `rgba(184, 208, 82, ${0.2 + pulse * 0.16})`
      : `rgba(218, 74, 54, ${0.2 + pulse * 0.16})`;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.ellipse(0, s * 0.1, s * (0.7 + Math.sin(time * 1.2) * 0.03), s * 0.28, 0, 0, TAU);
  ctx.stroke();

  for (let index = 0; index < 6; index += 1) {
    const angle = -Math.PI / 2 + index * (TAU / 6) + 0.26;
    const reach = s * (0.46 + (index % 2) * 0.1);
    ctx.strokeStyle = "#2d211a";
    ctx.lineWidth = s * 0.09;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(Math.cos(angle) * s * 0.18, s * 0.08 + Math.sin(angle) * s * 0.12);
    ctx.lineTo(Math.cos(angle) * reach, s * 0.12 + Math.sin(angle) * reach * 0.55);
    ctx.stroke();
    ctx.strokeStyle = "#604334";
    ctx.lineWidth = s * 0.025;
    ctx.stroke();
  }

  const mound = ctx.createRadialGradient(-s * 0.18, -s * 0.22, 0, 0, 0, s * 0.6);
  mound.addColorStop(0, "#8c4a35");
  mound.addColorStop(0.45, "#5a3428");
  mound.addColorStop(1, "#2d211b");
  ctx.fillStyle = mound;
  ctx.beginPath();
  ctx.ellipse(0, s * 0.04, s * 0.47, s * 0.38, 0, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = "#211713";
  ctx.lineWidth = Math.max(1.6, s * 0.04);
  ctx.stroke();

  for (let index = 0; index < 5; index += 1) {
    const angle = -2.4 + index * 0.7;
    ctx.strokeStyle = "rgba(30, 19, 15, .8)";
    ctx.lineWidth = s * 0.02;
    ctx.beginPath();
    ctx.moveTo(Math.cos(angle) * s * 0.12, Math.sin(angle) * s * 0.1);
    ctx.lineTo(Math.cos(angle) * s * 0.42, Math.sin(angle) * s * 0.3);
    ctx.stroke();
  }

  ctx.fillStyle = "#211815";
  ctx.beginPath();
  ctx.ellipse(0, -s * 0.08, s * 0.21, s * 0.16, 0, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = "#8f4935";
  ctx.lineWidth = 1.4;
  ctx.stroke();
  ctx.fillStyle = isSpitter ? `rgba(211, 231, 108, ${pulse})` : `rgba(255, 103, 69, ${pulse})`;
  ctx.shadowColor = isSpitter ? "#c3dd61" : "#f15d3f";
  ctx.shadowBlur = s * 0.28;
  ctx.beginPath();
  ctx.ellipse(0, -s * 0.08, s * 0.075, s * 0.047, 0, 0, TAU);
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.fillStyle = "#e8b071";
  ctx.beginPath();
  ctx.arc(-s * 0.018, -s * 0.095, s * 0.018, 0, TAU);
  ctx.fill();
  if (isSpitter) {
    const sac = ctx.createRadialGradient(-s * 0.3, -s * 0.01, 0, -s * 0.28, s * 0.06, s * 0.2);
    sac.addColorStop(0, "#d2e67e");
    sac.addColorStop(0.55, "#91ad4a");
    sac.addColorStop(1, "#435a2b");
    ctx.fillStyle = sac;
    ctx.beginPath();
    ctx.ellipse(-s * 0.27, s * 0.06, s * 0.18, s * 0.14, 0, 0, TAU);
    ctx.fill();
    ctx.strokeStyle = "#344a25";
    ctx.lineWidth = 1.2;
    ctx.stroke();
  }

  ctx.fillStyle = "#3c2a21";
  roundRect(ctx, -s * 0.4, -s * 0.12, s * 0.12, s * 0.2, s * 0.025);
  ctx.fill();
  roundRect(ctx, s * 0.29, -s * 0.1, s * 0.11, s * 0.18, s * 0.025);
  ctx.fill();
  ctx.strokeStyle = "#8e4a35";
  ctx.lineWidth = 1;
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(side * s * 0.34, -s * 0.1);
    ctx.quadraticCurveTo(side * s * 0.46, -s * 0.34, side * s * 0.3, -s * 0.42);
    ctx.stroke();
  }
  for (let index = 0; index < 2; index += 1) {
    const drift = Math.sin(time * 0.8 + index + nest.id) * s * 0.05;
    ctx.fillStyle = `rgba(133, 103, 81, ${0.2 - index * 0.05})`;
    ctx.beginPath();
    ctx.arc(s * 0.3 + drift, -s * (0.42 + index * 0.13), s * (0.05 + index * 0.02), 0, TAU);
    ctx.fill();
  }
  if (isBoss) {
    ctx.strokeStyle = "rgba(240, 192, 101, .42)";
    ctx.lineWidth = 1.6;
    ctx.setLineDash([s * 0.08, s * 0.1]);
    ctx.lineDashOffset = -time * s * 0.1;
    ctx.beginPath();
    ctx.ellipse(0, s * 0.06, s * 0.68, s * 0.42, 0, 0, TAU);
    ctx.stroke();
    ctx.setLineDash([]);
    for (const side of [-1, 1]) {
      ctx.strokeStyle = "#33231b";
      ctx.lineWidth = s * 0.11;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(side * s * 0.32, -s * 0.15);
      ctx.quadraticCurveTo(side * s * 0.58, -s * 0.42, side * s * 0.35, -s * 0.64);
      ctx.stroke();
      ctx.strokeStyle = "#b3724d";
      ctx.lineWidth = s * 0.035;
      ctx.stroke();
      ctx.fillStyle = "#e8ba6c";
      ctx.beginPath();
      ctx.arc(side * s * 0.35, -s * 0.64, s * 0.045, 0, TAU);
      ctx.fill();
    }
    ctx.save();
    ctx.translate(0, -s * 0.27);
    ctx.rotate(time * 0.3);
    ctx.strokeStyle = "rgba(255, 205, 115, .58)";
    ctx.lineWidth = 1.3;
    for (let index = 0; index < 5; index += 1) {
      const angle = index * (TAU / 5);
      ctx.beginPath();
      ctx.moveTo(Math.cos(angle) * s * 0.18, Math.sin(angle) * s * 0.11);
      ctx.lineTo(Math.cos(angle) * s * 0.31, Math.sin(angle) * s * 0.18);
      ctx.stroke();
    }
    ctx.restore();
  }
  ctx.restore();
  drawHealthPips(ctx, screen.x, screen.y - s * 0.62, nest.hp, nest.maxHp, isBoss ? "#f0c274" : "#df6448", 4);
}

function drawLouse(ctx, screen, size, time, enemy, heading = 0) {
  const kind = enemy.kind || "louse";
  const s = size * (kind === "swarm" ? 0.56 : kind === "spitter" ? 0.8 : kind === "burrower" ? 0.74 : 0.76);
  const chewing = enemy.state === "chewing";
  const moving = enemy.state === "toTarget" || enemy.state === "returning";
  const charging = enemy.state === "winding";
  const phase = time * (moving ? 12 : 5) + enemy.id;
  ctx.save();
  ctx.translate(screen.x, screen.y);
  const glow = ctx.createRadialGradient(0, 0, 0, 0, 0, s * 0.7);
  glow.addColorStop(0, "rgba(229, 82, 55, .16)");
  glow.addColorStop(0.62, "rgba(185, 58, 40, .07)");
  glow.addColorStop(1, "rgba(185, 58, 40, 0)");
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(0, 0, s * 0.7, 0, TAU);
  ctx.fill();
  ctx.fillStyle = "rgba(19, 9, 6, .42)";
  ctx.beginPath();
  ctx.ellipse(s * 0.05, s * 0.22, s * 0.48, s * 0.2, heading, 0, TAU);
  ctx.fill();
  ctx.rotate(heading);
  for (const side of [-1, 1]) {
    for (let leg = 0; leg < 3; leg += 1) {
      const hipX = s * (-0.18 + leg * 0.18);
      const swing = moving ? Math.sin(phase + leg * 2 + side) * s * 0.1 : 0;
      ctx.strokeStyle = "#241813";
      ctx.lineWidth = Math.max(1.4, s * 0.06);
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(hipX, side * s * 0.13);
      ctx.lineTo(hipX + swing - s * 0.04, side * s * 0.34);
      ctx.lineTo(hipX + swing + s * 0.08, side * s * 0.52);
      ctx.stroke();
      ctx.strokeStyle = "#7c4b38";
      ctx.lineWidth = Math.max(0.7, s * 0.022);
      ctx.stroke();
    }
  }
  const shell = ctx.createRadialGradient(-s * 0.35, -s * 0.12, 0, -s * 0.25, 0, s * 0.39);
  shell.addColorStop(0, kind === "spitter" ? "#b6c96b" : kind === "burrower" ? "#bd7551" : "#cf7956");
  shell.addColorStop(0.5, kind === "spitter" ? "#667b3e" : kind === "burrower" ? "#784932" : "#8b4735");
  shell.addColorStop(1, "#3d241b");
  ctx.fillStyle = shell;
  ctx.beginPath();
  ctx.ellipse(-s * 0.28, 0, s * 0.31, s * 0.23, 0, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = "#21130f";
  ctx.lineWidth = Math.max(1.2, s * 0.04);
  ctx.stroke();

  if (kind === "spitter") {
    const sac = ctx.createRadialGradient(-s * 0.42, -s * 0.08, 0, -s * 0.4, 0, s * 0.22);
    sac.addColorStop(0, "#d6e58c");
    sac.addColorStop(0.55, "#9bbd51");
    sac.addColorStop(1, "#4f6c30");
    ctx.fillStyle = sac;
    ctx.beginPath();
    ctx.ellipse(-s * 0.4, 0, s * 0.2, s * 0.17, 0, 0, TAU);
    ctx.fill();
    ctx.strokeStyle = "#344d25";
    ctx.lineWidth = 1.2;
    ctx.stroke();
    for (const [x, y] of [[-0.44, -0.04], [-0.37, 0.04], [-0.47, 0.06]]) {
      ctx.fillStyle = "rgba(242, 255, 192, .55)";
      ctx.beginPath();
      ctx.arc(s * x, s * y, s * 0.018, 0, TAU);
      ctx.fill();
    }
    ctx.fillStyle = "rgba(184, 229, 97, .34)";
    ctx.shadowColor = "#b9e565";
    ctx.shadowBlur = s * 0.12;
    ctx.beginPath();
    ctx.arc(-s * 0.4, 0, s * 0.23, 0, TAU);
    ctx.fill();
    ctx.shadowBlur = 0;
  }

  if (kind === "burrower") {
    ctx.fillStyle = "#3a261b";
    ctx.beginPath();
    ctx.ellipse(0, s * 0.02, s * 0.28, s * 0.16, 0, 0, TAU);
    ctx.fill();
    ctx.strokeStyle = "#b47754";
    ctx.lineWidth = Math.max(1, s * 0.025);
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(s * 0.44, side * s * 0.07);
      ctx.quadraticCurveTo(s * 0.58, side * s * 0.16, s * 0.52, side * s * 0.27);
      ctx.stroke();
    }
  }
  ctx.strokeStyle = "rgba(25, 13, 10, .65)";
  ctx.lineWidth = 1;
  for (let index = -1; index <= 1; index += 1) {
    ctx.beginPath();
    ctx.moveTo(-s * 0.34 + index * s * 0.08, -s * 0.2);
    ctx.lineTo(-s * 0.3 + index * s * 0.08, s * 0.2);
    ctx.stroke();
  }
  ctx.fillStyle = "#3a251c";
  roundRect(ctx, -s * 0.06, -s * 0.2, s * 0.27, s * 0.4, s * 0.08);
  ctx.fill();
  ctx.strokeStyle = "#1f130f";
  ctx.stroke();
  ctx.fillStyle = "#241612";
  ctx.beginPath();
  ctx.arc(s * 0.25, 0, s * 0.17, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = "#a45a3d";
  ctx.lineWidth = 1.2;
  ctx.stroke();
  ctx.fillStyle = `rgba(255, 95, 60, ${chewing ? 0.95 : 0.74})`;
  ctx.shadowColor = "#f05b3c";
  ctx.shadowBlur = chewing ? s * 0.22 : s * 0.1;
  ctx.beginPath();
  ctx.arc(s * 0.3, -s * 0.055, s * 0.04, 0, TAU);
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.strokeStyle = "#7f4935";
  ctx.lineWidth = Math.max(1, s * 0.03);
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(s * 0.37, side * s * 0.08);
    ctx.quadraticCurveTo(s * 0.5, side * s * 0.14, s * 0.47, side * s * 0.02);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(s * 0.27, side * s * 0.15);
    ctx.quadraticCurveTo(s * 0.38, side * s * 0.34, s * 0.5, side * s * 0.28);
    ctx.stroke();
  }
  if (chewing) {
    ctx.strokeStyle = `rgba(255, 105, 64, ${0.4 + Math.sin(time * 8) * 0.2})`;
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.arc(0, 0, s * 0.55, -0.7, 0.7);
    ctx.stroke();
  }
  if (charging) {
    ctx.strokeStyle = `rgba(184, 229, 97, ${0.45 + Math.sin(time * 12) * 0.2})`;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(0, 0, s * (0.52 + Math.sin(time * 6) * 0.04), 0, TAU);
    ctx.stroke();
  }
  ctx.restore();
  drawHealthPips(ctx, screen.x, screen.y - s * 0.68, enemy.hp, enemy.maxHp, "#e36a4b", 3);
}

function drawBurrowerMound(ctx, screen, size, time, enemy) {
  const s = size * 0.78;
  ctx.save();
  ctx.translate(screen.x, screen.y);
  ctx.fillStyle = "rgba(24, 14, 9, .34)";
  ctx.beginPath();
  ctx.ellipse(0, s * 0.18, s * 0.38, s * 0.14, 0, 0, TAU);
  ctx.fill();
  const mound = ctx.createRadialGradient(-s * 0.1, -s * 0.1, 0, 0, 0, s * 0.4);
  mound.addColorStop(0, "#8e6544");
  mound.addColorStop(0.55, "#5c3c28");
  mound.addColorStop(1, "#2e2118");
  ctx.fillStyle = mound;
  ctx.beginPath();
  ctx.ellipse(0, s * 0.04, s * 0.34, s * 0.2, 0, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = "#3a2819";
  ctx.lineWidth = 1.2;
  ctx.stroke();
  for (let index = 0; index < 4; index += 1) {
    const angle = index * 1.7 + time * 1.3;
    ctx.fillStyle = "rgba(203, 171, 120, .32)";
    ctx.beginPath();
    ctx.arc(
      Math.cos(angle) * s * (0.28 + (index % 2) * 0.1),
      s * 0.08 + Math.sin(angle) * s * 0.1,
      s * 0.035,
      0,
      TAU,
    );
    ctx.fill();
  }
  ctx.fillStyle = "#4a2f21";
  ctx.beginPath();
  ctx.ellipse(0, -s * 0.04, s * 0.18, s * 0.1, 0, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = "#2c1b13";
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.fillStyle = `rgba(255, 107, 72, ${0.7 + Math.sin(time * 8) * 0.2})`;
  ctx.shadowColor = "#ef5e43";
  ctx.shadowBlur = s * 0.15;
  ctx.beginPath();
  ctx.arc(0, -s * 0.055, s * 0.045, 0, TAU);
  ctx.fill();
  ctx.shadowBlur = 0;
  for (let index = 0; index < 3; index += 1) {
    ctx.fillStyle = `rgba(187, 151, 106, ${0.28 - index * 0.06})`;
    ctx.beginPath();
    ctx.arc(
      Math.sin(time * 4 + index) * s * 0.12,
      -s * (0.2 + index * 0.12),
      s * (0.035 + index * 0.012),
      0,
      TAU,
    );
    ctx.fill();
  }
  ctx.strokeStyle = `rgba(230, 103, 69, ${0.5 + Math.sin(time * 6 + enemy.id) * 0.2})`;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(0, s * 0.04, s * 0.44, 0, TAU);
  ctx.stroke();
  ctx.restore();
}

function drawTurret(ctx, screen, size, time, turret, aim, engaged, ghost = false) {
  const s = size * 0.86;
  ctx.save();
  ctx.globalAlpha = ghost ? 0.4 : 1;
  ctx.translate(screen.x, screen.y);
  ctx.fillStyle = "rgba(20, 13, 8, .35)";
  ctx.beginPath();
  ctx.ellipse(s * 0.12, s * 0.3, s * 0.52, s * 0.2, 0, 0, TAU);
  ctx.fill();
  for (let index = 0; index < 3; index += 1) {
    const angle = -Math.PI / 2 + index * (TAU / 3) + 0.5;
    ctx.strokeStyle = "#3b2a1b";
    ctx.lineWidth = s * 0.075;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(0, s * 0.04);
    ctx.lineTo(Math.cos(angle) * s * 0.42, s * 0.12 + Math.sin(angle) * s * 0.3);
    ctx.stroke();
    ctx.strokeStyle = "#a47c48";
    ctx.lineWidth = s * 0.03;
    ctx.stroke();
    ctx.fillStyle = "#6a4c2d";
    ctx.beginPath();
    ctx.ellipse(Math.cos(angle) * s * 0.42, s * 0.12 + Math.sin(angle) * s * 0.3, s * 0.08, s * 0.04, 0, 0, TAU);
    ctx.fill();
  }
  ctx.fillStyle = "#4b3522";
  ctx.beginPath();
  ctx.ellipse(0, s * 0.12, s * 0.32, s * 0.14, 0, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = "#2f2015";
  ctx.lineWidth = 1.2;
  ctx.stroke();
  const body = ctx.createLinearGradient(-s * 0.22, -s * 0.3, s * 0.24, s * 0.18);
  body.addColorStop(0, "#e3c078");
  body.addColorStop(0.45, "#a87a40");
  body.addColorStop(1, "#5d4025");
  roundRect(ctx, -s * 0.25, -s * 0.27, s * 0.5, s * 0.38, s * 0.09);
  ctx.fillStyle = body;
  ctx.fill();
  ctx.strokeStyle = "#3c2918";
  ctx.lineWidth = Math.max(1.3, s * 0.04);
  ctx.stroke();
  ctx.fillStyle = "#2f4f45";
  roundRect(ctx, -s * 0.15, -s * 0.19, s * 0.3, s * 0.18, s * 0.04);
  ctx.fill();
  ctx.strokeStyle = "#e2bd72";
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.save();
  ctx.translate(0, -s * 0.32);
  ctx.rotate(aim);
  ctx.fillStyle = "#3b2b1d";
  ctx.beginPath();
  ctx.arc(0, 0, s * 0.18, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = "#d9b16a";
  ctx.lineWidth = 1.3;
  ctx.stroke();
  ctx.fillStyle = engaged ? "#ff7b52" : "#7fc9b2";
  ctx.shadowColor = engaged ? "#ff6245" : "#8fe0c4";
  ctx.shadowBlur = engaged ? s * 0.16 : s * 0.08;
  ctx.beginPath();
  ctx.arc(0, 0, s * 0.075, 0, TAU);
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.strokeStyle = "#49321d";
  ctx.lineWidth = s * 0.08;
  ctx.beginPath();
  ctx.moveTo(s * 0.12, 0);
  ctx.lineTo(s * 0.52, 0);
  ctx.stroke();
  ctx.strokeStyle = "#d8b06b";
  ctx.lineWidth = s * 0.035;
  ctx.stroke();
  ctx.fillStyle = "#ffd994";
  ctx.beginPath();
  ctx.arc(s * 0.5, 0, s * 0.025, 0, TAU);
  ctx.fill();
  ctx.restore();
  for (let index = 0; index < 4; index += 1) {
    drawRivet(ctx, -s * 0.19 + index * s * 0.13, s * 0.1, s * 0.016, "rgba(79, 49, 23, .62)");
  }
  ctx.restore();
  if (turret.hp < turret.maxHp || ghost) {
    drawHealthPips(ctx, screen.x, screen.y - s * 0.66, turret.hp, turret.maxHp, "#8fd2ad", 3);
  }
}

function drawShieldBubble(ctx, screen, size, alpha = 0.72) {
  const s = size * 0.72;
  ctx.save();
  ctx.translate(screen.x, screen.y - size * 0.06);
  ctx.globalAlpha = alpha;
  const glow = ctx.createRadialGradient(0, -s * 0.08, s * 0.12, 0, 0, s * 0.72);
  glow.addColorStop(0, "rgba(134, 235, 208, .035)");
  glow.addColorStop(0.7, "rgba(114, 223, 196, .09)");
  glow.addColorStop(1, "rgba(104, 213, 188, .24)");
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.ellipse(0, 0, s * 0.72, s * 0.56, 0, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = "rgba(157, 244, 217, .68)";
  ctx.lineWidth = Math.max(1, s * 0.022);
  ctx.beginPath();
  ctx.ellipse(0, 0, s * 0.72, s * 0.56, 0, 0, TAU);
  ctx.stroke();
  ctx.strokeStyle = "rgba(222, 255, 240, .5)";
  ctx.lineWidth = Math.max(0.7, s * 0.012);
  ctx.beginPath();
  ctx.arc(0, 0, s * 0.62, Math.PI * 1.08, Math.PI * 1.54);
  ctx.stroke();
  for (let index = 0; index < 5; index += 1) {
    const angle = index * (TAU / 5) + 0.28;
    ctx.fillStyle = "rgba(207, 255, 238, .58)";
    ctx.beginPath();
    ctx.arc(Math.cos(angle) * s * 0.69, Math.sin(angle) * s * 0.53, s * 0.026, 0, TAU);
    ctx.fill();
  }
  ctx.restore();
}

function drawSupport(ctx, screen, size, time, structure, ghost = false) {
  const s = size * 0.74;
  const kind = structure.kind;
  const pulse = 0.68 + (Math.sin(time * 2.8 + (structure.id || 0)) + 1) * 0.13;
  ctx.save();
  ctx.globalAlpha = ghost ? 0.42 : 1;
  ctx.translate(screen.x, screen.y);

  ctx.fillStyle = "rgba(22, 14, 8, .34)";
  ctx.beginPath();
  ctx.ellipse(s * 0.1, s * 0.36, s * 0.52, s * 0.18, 0, 0, TAU);
  ctx.fill();

  if (kind === "repair") {
    ctx.fillStyle = "#4c3521";
    ctx.beginPath();
    ctx.ellipse(0, s * 0.28, s * 0.46, s * 0.13, 0, 0, TAU);
    ctx.fill();
    ctx.fillStyle = "#9c7744";
    roundRect(ctx, -s * 0.39, s * 0.14, s * 0.78, s * 0.16, s * 0.04);
    ctx.fill();
    ctx.strokeStyle = "#362315";
    ctx.lineWidth = 1.4;
    ctx.stroke();
    for (const side of [-1, 1]) {
      ctx.strokeStyle = "#3c2a1a";
      ctx.lineWidth = s * 0.06;
      ctx.beginPath();
      ctx.moveTo(side * s * 0.3, s * 0.2);
      ctx.lineTo(side * s * 0.37, s * 0.06);
      ctx.stroke();
      ctx.strokeStyle = "#b9894c";
      ctx.lineWidth = s * 0.022;
      ctx.stroke();
    }
    const body = ctx.createLinearGradient(-s * 0.25, -s * 0.34, s * 0.3, s * 0.17);
    body.addColorStop(0, "#e0bd78");
    body.addColorStop(0.44, "#a97b42");
    body.addColorStop(1, "#5e4025");
    roundRect(ctx, -s * 0.25, -s * 0.34, s * 0.5, s * 0.5, s * 0.08);
    ctx.fillStyle = body;
    ctx.fill();
    ctx.strokeStyle = "#382517";
    ctx.lineWidth = Math.max(1.3, s * 0.035);
    ctx.stroke();
    ctx.fillStyle = "#2e5247";
    roundRect(ctx, -s * 0.16, -s * 0.22, s * 0.32, s * 0.2, s * 0.035);
    ctx.fill();
    ctx.strokeStyle = "#d9b36c";
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.fillStyle = pulse > 0.78 ? "#ffe3a1" : "#a8ddbf";
    ctx.shadowColor = ctx.fillStyle;
    ctx.shadowBlur = s * 0.11;
    ctx.beginPath();
    ctx.arc(-s * 0.055, -s * 0.12, s * 0.035, 0, TAU);
    ctx.arc(s * 0.055, -s * 0.12, s * 0.035, 0, TAU);
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.fillStyle = "#d7b66d";
    ctx.beginPath();
    ctx.arc(-s * 0.055, -s * 0.12, s * 0.012, 0, TAU);
    ctx.arc(s * 0.055, -s * 0.12, s * 0.012, 0, TAU);
    ctx.fill();
    const piston = Math.sin(time * 3.2 + (structure.id || 0)) * s * 0.035;
    ctx.strokeStyle = "#3d2a1a";
    ctx.lineWidth = s * 0.075;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(0, -s * 0.29);
    ctx.lineTo(0, -s * 0.59 + piston);
    ctx.stroke();
    ctx.strokeStyle = "#c79852";
    ctx.lineWidth = s * 0.032;
    ctx.stroke();
    ctx.save();
    ctx.translate(0, -s * 0.6 + piston);
    ctx.rotate(-0.3);
    ctx.strokeStyle = "#46301d";
    ctx.lineWidth = s * 0.065;
    ctx.beginPath();
    ctx.arc(s * 0.02, 0, s * 0.085, 0.2, Math.PI * 1.65);
    ctx.stroke();
    ctx.strokeStyle = "#dbb46a";
    ctx.lineWidth = s * 0.026;
    ctx.stroke();
    ctx.restore();
    drawRivet(ctx, -s * 0.17, s * 0.08, s * 0.016, "rgba(62, 39, 20, .72)");
    drawRivet(ctx, s * 0.17, s * 0.08, s * 0.016, "rgba(62, 39, 20, .72)");
  } else if (kind === "decoy") {
    for (let index = 0; index < 3; index += 1) {
      const angle = -Math.PI / 2 + index * (TAU / 3) + 0.35;
      ctx.strokeStyle = "#3b291a";
      ctx.lineWidth = s * 0.065;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(0, s * 0.03);
      ctx.lineTo(Math.cos(angle) * s * 0.4, s * 0.17 + Math.sin(angle) * s * 0.3);
      ctx.stroke();
      ctx.strokeStyle = "#a87e48";
      ctx.lineWidth = s * 0.025;
      ctx.stroke();
    }
    ctx.fillStyle = "#59402a";
    ctx.beginPath();
    ctx.ellipse(0, s * 0.08, s * 0.27, s * 0.11, 0, 0, TAU);
    ctx.fill();
    ctx.strokeStyle = "#352417";
    ctx.lineWidth = 1.3;
    ctx.stroke();
    ctx.save();
    ctx.translate(0, -s * 0.18);
    ctx.rotate(-0.22 + Math.sin(time * 0.55 + (structure.id || 0)) * 0.1);
    const dish = ctx.createLinearGradient(-s * 0.26, -s * 0.2, s * 0.27, s * 0.16);
    dish.addColorStop(0, "#d9c58b");
    dish.addColorStop(0.48, "#8da68b");
    dish.addColorStop(1, "#425c50");
    ctx.fillStyle = dish;
    ctx.beginPath();
    ctx.ellipse(0, 0, s * 0.35, s * 0.24, 0.08, 0, TAU);
    ctx.fill();
    ctx.strokeStyle = "#38271a";
    ctx.lineWidth = Math.max(1.2, s * 0.03);
    ctx.stroke();
    ctx.strokeStyle = "rgba(238, 219, 161, .55)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.ellipse(0, 0, s * 0.23, s * 0.15, 0.08, 0, TAU);
    ctx.stroke();
    ctx.fillStyle = "#304e43";
    ctx.beginPath();
    ctx.arc(0, 0, s * 0.09, 0, TAU);
    ctx.fill();
    ctx.strokeStyle = "#d6b46f";
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.fillStyle = pulse > 0.75 ? "#ff9c63" : "#ef7454";
    ctx.shadowColor = "#ff6c4c";
    ctx.shadowBlur = s * 0.16;
    ctx.beginPath();
    ctx.arc(0, 0, s * 0.035, 0, TAU);
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.strokeStyle = "rgba(228, 202, 139, .48)";
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(s * 0.48, -s * 0.23);
    ctx.stroke();
    ctx.restore();
    ctx.strokeStyle = "rgba(232, 118, 84, .45)";
    ctx.lineWidth = 1.2;
    for (let index = 0; index < 2; index += 1) {
      const radius = s * (0.48 + index * 0.16) + Math.sin(time * 2.1 + index) * s * 0.02;
      ctx.beginPath();
      ctx.arc(0, -s * 0.22, radius, -2.75, -1.7);
      ctx.stroke();
    }
    ctx.fillStyle = "#e36e50";
    ctx.beginPath();
    ctx.arc(s * 0.12, -s * 0.55, s * 0.026, 0, TAU);
    ctx.fill();
  } else if (kind === "converter") {
    ctx.fillStyle = "#49331f";
    ctx.beginPath();
    ctx.ellipse(0, s * 0.3, s * 0.47, s * 0.14, 0, 0, TAU);
    ctx.fill();
    ctx.fillStyle = "#87653c";
    roundRect(ctx, -s * 0.4, s * 0.17, s * 0.8, s * 0.16, s * 0.04);
    ctx.fill();
    ctx.strokeStyle = "#352315";
    ctx.lineWidth = 1.4;
    ctx.stroke();
    for (const side of [-1, 1]) {
      const hopperX = side * s * 0.24;
      ctx.fillStyle = "#513a24";
      ctx.beginPath();
      ctx.moveTo(hopperX - s * 0.2, s * 0.02);
      ctx.lineTo(hopperX + s * 0.2, s * 0.02);
      ctx.lineTo(hopperX + s * 0.12, s * 0.28);
      ctx.lineTo(hopperX - s * 0.12, s * 0.28);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = "#a77b44";
      ctx.lineWidth = 1.2;
      ctx.stroke();
      ctx.fillStyle = side < 0 ? "#ca9850" : "#6ca393";
      ctx.beginPath();
      ctx.ellipse(hopperX, s * 0.07, s * 0.17, s * 0.045, 0, 0, TAU);
      ctx.fill();
    }
    const drum = ctx.createLinearGradient(-s * 0.26, -s * 0.24, s * 0.27, s * 0.17);
    drum.addColorStop(0, "#dfbf7b");
    drum.addColorStop(0.35, "#a98445");
    drum.addColorStop(0.72, "#72522c");
    drum.addColorStop(1, "#49321e");
    roundRect(ctx, -s * 0.26, -s * 0.25, s * 0.52, s * 0.41, s * 0.12);
    ctx.fillStyle = drum;
    ctx.fill();
    ctx.strokeStyle = "#382515";
    ctx.lineWidth = Math.max(1.3, s * 0.033);
    ctx.stroke();
    ctx.fillStyle = "#2d4740";
    roundRect(ctx, -s * 0.16, -s * 0.17, s * 0.32, s * 0.2, s * 0.04);
    ctx.fill();
    ctx.strokeStyle = "#d9b672";
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.save();
    ctx.translate(0, -s * 0.07);
    ctx.rotate(time * 0.95 + (structure.id || 0));
    ctx.strokeStyle = "#a6dcc4";
    ctx.lineWidth = Math.max(0.8, s * 0.018);
    for (let index = 0; index < 3; index += 1) {
      const angle = index * (TAU / 3);
      ctx.beginPath();
      ctx.arc(Math.cos(angle) * s * 0.055, Math.sin(angle) * s * 0.055, s * 0.046, angle - 1, angle + 0.85);
      ctx.stroke();
    }
    ctx.fillStyle = "#e8ce8c";
    ctx.beginPath();
    ctx.arc(0, 0, s * 0.026, 0, TAU);
    ctx.fill();
    ctx.restore();
    ctx.strokeStyle = "rgba(250, 213, 143, .5)";
    ctx.lineWidth = 1;
    for (let index = 0; index < 3; index += 1) {
      ctx.beginPath();
      ctx.arc(0, -s * 0.07, s * (0.24 + index * 0.025), -0.75, 0.75);
      ctx.stroke();
    }
    drawRivet(ctx, -s * 0.35, s * 0.25, s * 0.016, "rgba(60, 39, 21, .72)");
    drawRivet(ctx, s * 0.35, s * 0.25, s * 0.016, "rgba(60, 39, 21, .72)");
  } else if (kind === "storage") {
    ctx.fillStyle = "#4a321e";
    ctx.beginPath();
    ctx.ellipse(0, s * 0.33, s * 0.48, s * 0.14, 0, 0, TAU);
    ctx.fill();
    const drawCrate = (x, y, width, height, tint) => {
      const crate = ctx.createLinearGradient(x - width / 2, y - height, x + width / 2, y);
      crate.addColorStop(0, "#d1b071");
      crate.addColorStop(0.45, tint);
      crate.addColorStop(1, "#5b4026");
      ctx.fillStyle = crate;
      roundRect(ctx, x - width / 2, y - height, width, height, s * 0.045);
      ctx.fill();
      ctx.strokeStyle = "#3a2717";
      ctx.lineWidth = Math.max(1, s * 0.028);
      ctx.stroke();
      ctx.strokeStyle = "rgba(74, 48, 24, .65)";
      ctx.lineWidth = Math.max(0.8, s * 0.018);
      ctx.beginPath();
      ctx.moveTo(x - width / 2 + s * 0.04, y - height * 0.55);
      ctx.lineTo(x + width / 2 - s * 0.04, y - height * 0.55);
      ctx.stroke();
      for (const side of [-1, 1]) {
        ctx.fillStyle = "#d5b46e";
        roundRect(ctx, x + side * width * 0.47 - s * 0.018, y - height, s * 0.036, height, s * 0.012);
        ctx.fill();
      }
      drawRivet(ctx, x - width * 0.33, y - height + s * 0.035, s * 0.013, "rgba(62, 40, 21, .76)");
      drawRivet(ctx, x + width * 0.33, y - height + s * 0.035, s * 0.013, "rgba(62, 40, 21, .76)");
    };
    drawCrate(-s * 0.16, s * 0.27, s * 0.39, s * 0.3, "#9f7a47");
    drawCrate(s * 0.17, s * 0.27, s * 0.39, s * 0.3, "#88683e");
    drawCrate(0, s * 0.0, s * 0.48, s * 0.28, "#ae854c");
    ctx.fillStyle = "#e8c97e";
    ctx.font = `700 ${Math.max(7, s * 0.13)}px ui-monospace, monospace`;
    ctx.textAlign = "center";
    ctx.fillText("+2", 0, s * -0.075);
    ctx.fillStyle = "#78a994";
    for (let index = 0; index < 3; index += 1) {
      ctx.beginPath();
      ctx.arc(-s * 0.08 + index * s * 0.08, s * 0.16, s * 0.015, 0, TAU);
      ctx.fill();
    }
  } else if (kind === "pylon") {
    ctx.fillStyle = "#4c351f";
    ctx.beginPath();
    ctx.ellipse(0, s * 0.31, s * 0.34, s * 0.11, 0, 0, TAU);
    ctx.fill();
    ctx.fillStyle = "#967447";
    roundRect(ctx, -s * 0.27, s * 0.2, s * 0.54, s * 0.13, s * 0.035);
    ctx.fill();
    ctx.strokeStyle = "#392517";
    ctx.lineWidth = 1.2;
    ctx.stroke();
    ctx.strokeStyle = "#3b2919";
    ctx.lineWidth = s * 0.05;
    ctx.beginPath();
    ctx.moveTo(0, s * 0.24);
    ctx.lineTo(0, -s * 0.27);
    ctx.stroke();
    ctx.strokeStyle = "#b58a4c";
    ctx.lineWidth = s * 0.018;
    ctx.stroke();
    for (let index = 0; index < 4; index += 1) {
      const y = s * 0.16 - index * s * 0.105;
      const width = s * (0.29 - index * 0.028);
      ctx.fillStyle = index % 2 ? "#b7a785" : "#8c9f8e";
      ctx.beginPath();
      ctx.ellipse(0, y, width, s * 0.041, 0, 0, TAU);
      ctx.fill();
      ctx.strokeStyle = "#433225";
      ctx.lineWidth = 1;
      ctx.stroke();
      ctx.fillStyle = "rgba(250, 237, 199, .24)";
      ctx.beginPath();
      ctx.ellipse(-width * 0.24, y - s * 0.008, width * 0.27, s * 0.009, 0, 0, TAU);
      ctx.fill();
    }
    ctx.save();
    ctx.translate(0, -s * 0.3);
    ctx.rotate(time * 0.6 + (structure.id || 0));
    ctx.strokeStyle = "rgba(157, 244, 216, .74)";
    ctx.lineWidth = Math.max(1, s * 0.02);
    for (let index = 0; index < 3; index += 1) {
      const angle = index * (TAU / 3);
      ctx.beginPath();
      ctx.arc(Math.cos(angle) * s * 0.08, Math.sin(angle) * s * 0.05, s * 0.045, angle, angle + 2.2);
      ctx.stroke();
    }
    ctx.restore();
    ctx.fillStyle = "#a3e0c8";
    ctx.shadowColor = "#8fe5c9";
    ctx.shadowBlur = s * 0.14 * pulse;
    ctx.beginPath();
    ctx.arc(0, -s * 0.33, s * 0.055, 0, TAU);
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.strokeStyle = "rgba(159, 237, 213, .45)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.ellipse(0, s * 0.03, s * 0.43, s * 0.56, 0, 0, TAU);
    ctx.stroke();
    for (let index = 0; index < 3; index += 1) {
      const angle = index * 2.1 + time * 0.7;
      ctx.fillStyle = "rgba(196, 255, 236, .62)";
      ctx.beginPath();
      ctx.arc(Math.cos(angle) * s * 0.34, -s * 0.02 + Math.sin(angle) * s * 0.18, s * 0.014, 0, TAU);
      ctx.fill();
    }
  } else if (kind === "wasp") {
    ctx.fillStyle = "#4b331f";
    ctx.beginPath();
    ctx.ellipse(0, s * 0.31, s * 0.48, s * 0.14, 0, 0, TAU);
    ctx.fill();
    ctx.fillStyle = "#8c6b40";
    roundRect(ctx, -s * 0.38, s * 0.18, s * 0.76, s * 0.15, s * 0.035);
    ctx.fill();
    ctx.strokeStyle = "#382416";
    ctx.lineWidth = 1.2;
    ctx.stroke();

    const hive = ctx.createLinearGradient(-s * 0.27, -s * 0.28, s * 0.3, s * 0.2);
    hive.addColorStop(0, "#dfbd76");
    hive.addColorStop(0.42, "#a97c42");
    hive.addColorStop(1, "#5e4024");
    ctx.fillStyle = hive;
    roundRect(ctx, -s * 0.27, -s * 0.22, s * 0.54, s * 0.43, s * 0.08);
    ctx.fill();
    ctx.strokeStyle = "#382416";
    ctx.lineWidth = Math.max(1.3, s * 0.035);
    ctx.stroke();
    ctx.fillStyle = "#2e4c42";
    roundRect(ctx, -s * 0.18, -s * 0.12, s * 0.36, s * 0.24, s * 0.045);
    ctx.fill();
    ctx.strokeStyle = "#d8b26a";
    ctx.lineWidth = Math.max(0.8, s * 0.014);
    for (let row = 0; row < 2; row += 1) {
      for (let column = 0; column < 3; column += 1) {
        const x = -s * 0.115 + column * s * 0.115;
        const y = -s * 0.035 + row * s * 0.105;
        ctx.beginPath();
        for (let point = 0; point < 6; point += 1) {
          const angle = point * (TAU / 6) - Math.PI / 6;
          const px = x + Math.cos(angle) * s * 0.045;
          const py = y + Math.sin(angle) * s * 0.045;
          if (point === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.closePath();
        ctx.stroke();
      }
    }
    ctx.save();
    ctx.translate(0, -s * 0.25);
    ctx.rotate(time * 0.75 + (structure.id || 0));
    ctx.strokeStyle = "rgba(255, 211, 126, .62)";
    ctx.lineWidth = Math.max(0.8, s * 0.018);
    for (let index = 0; index < 3; index += 1) {
      const angle = index * (TAU / 3);
      ctx.beginPath();
      ctx.arc(Math.cos(angle) * s * 0.1, Math.sin(angle) * s * 0.1, s * 0.07, angle, angle + 1.4);
      ctx.stroke();
    }
    ctx.restore();
    ctx.fillStyle = "#ffd38a";
    ctx.shadowColor = "#ffb95a";
    ctx.shadowBlur = s * 0.16 * pulse;
    ctx.beginPath();
    ctx.arc(0, -s * 0.27, s * 0.035, 0, TAU);
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.fillStyle = "#c69852";
    roundRect(ctx, -s * 0.27, s * 0.14, s * 0.54, s * 0.065, s * 0.018);
    ctx.fill();
    ctx.strokeStyle = "#3b2718";
    ctx.lineWidth = 1;
    ctx.stroke();
    for (let index = 0; index < 4; index += 1) {
      drawRivet(ctx, -s * 0.22 + index * s * 0.15, s * 0.09, s * 0.014, "rgba(64, 40, 21, .76)");
    }
  }
  ctx.restore();

  if (structure.shield > 0 && !ghost) {
    drawShieldBubble(ctx, { x: screen.x, y: screen.y - size * 0.2 }, size * 1.18, 0.8);
  }
  if (!ghost && structure.hp < structure.maxHp) {
    drawHealthPips(ctx, screen.x, screen.y - size * 0.78, structure.hp, structure.maxHp, "#9ed5b7", 3);
  }
}

function drawGuard(ctx, screen, size, time, guard, aim, engaged) {
  const s = size * 0.62;
  const bob = Math.sin(time * 3 + guard.id) * s * 0.02;
  ctx.save();
  ctx.translate(screen.x, screen.y);
  ctx.fillStyle = "rgba(20, 13, 8, .32)";
  ctx.beginPath();
  ctx.ellipse(s * 0.05, s * 0.26, s * 0.42, s * 0.16, 0, 0, TAU);
  ctx.fill();
  for (const side of [-1, 1]) {
    ctx.strokeStyle = "#3b2a1b";
    ctx.lineWidth = Math.max(1.4, s * 0.08);
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(0, s * 0.1);
    ctx.lineTo(side * s * 0.22, s * 0.36);
    ctx.lineTo(side * s * 0.16, s * 0.55);
    ctx.stroke();
    ctx.strokeStyle = "#ba8a49";
    ctx.lineWidth = Math.max(0.7, s * 0.028);
    ctx.stroke();
  }
  const shell = ctx.createRadialGradient(-s * 0.2, -s * 0.24, 0, 0, 0, s * 0.5);
  shell.addColorStop(0, "#f3d58c");
  shell.addColorStop(0.45, "#c3934b");
  shell.addColorStop(1, "#62431f");
  ctx.fillStyle = shell;
  ctx.beginPath();
  ctx.arc(0, bob, s * 0.34, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = "#3b2818";
  ctx.lineWidth = Math.max(1.3, s * 0.045);
  ctx.stroke();
  ctx.strokeStyle = "rgba(255, 237, 180, .42)";
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.arc(-s * 0.05, bob - s * 0.04, s * 0.25, Math.PI * 1.05, Math.PI * 1.5);
  ctx.stroke();
  ctx.fillStyle = "#31564b";
  ctx.beginPath();
  ctx.arc(0, bob, s * 0.17, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = "#e2bd72";
  ctx.stroke();
  ctx.fillStyle = engaged ? "#ff8a60" : "#a9e1c3";
  ctx.shadowColor = engaged ? "#ff6746" : "#9fe3c7";
  ctx.shadowBlur = engaged ? s * 0.2 : s * 0.1;
  ctx.beginPath();
  ctx.arc(0, bob, s * 0.075, 0, TAU);
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.save();
  ctx.translate(0, bob - s * 0.18);
  ctx.rotate(aim);
  ctx.strokeStyle = "#45301d";
  ctx.lineWidth = s * 0.08;
  ctx.beginPath();
  ctx.moveTo(s * 0.1, 0);
  ctx.lineTo(s * 0.55, 0);
  ctx.stroke();
  ctx.strokeStyle = "#ddba73";
  ctx.lineWidth = s * 0.035;
  ctx.stroke();
  ctx.fillStyle = "#ffe1a0";
  ctx.beginPath();
  ctx.arc(s * 0.55, 0, s * 0.025, 0, TAU);
  ctx.fill();
  ctx.restore();
  for (let index = 0; index < 3; index += 1) {
    drawRivet(ctx, Math.cos(index * 2.1 + 0.2) * s * 0.23, bob + Math.sin(index * 2.1 + 0.2) * s * 0.23, s * 0.018, "rgba(80, 48, 22, .62)");
  }
  ctx.restore();
  if (guard.hp < guard.maxHp) {
    drawHealthPips(ctx, screen.x, screen.y - s * 0.72, guard.hp, guard.maxHp, "#f0c77f", 3);
  }
}

function drawWasp(ctx, screen, size, time, wasp) {
  const s = size * 0.62;
  const hunting = wasp.state === "hunt";
  const recharging = wasp.state === "recharge";
  const heading = Number.isFinite(wasp.heading) ? wasp.heading : -0.7;
  const bob = Math.sin(time * (hunting ? 12 : 4.2) + wasp.id) * s * 0.055;
  const flutter = Math.sin(time * 38 + wasp.id * 2.1);
  const wingLift = 0.18 + Math.abs(flutter) * 0.2;

  ctx.save();
  ctx.fillStyle = "rgba(28, 17, 9, .3)";
  ctx.beginPath();
  ctx.ellipse(screen.x + s * 0.12, screen.y + size * 0.28, s * 0.3, s * 0.11, 0, 0, TAU);
  ctx.fill();
  ctx.restore();

  ctx.save();
  ctx.translate(screen.x, screen.y - size * 0.32 + bob);
  ctx.rotate(heading);
  if (hunting) {
    ctx.strokeStyle = "rgba(255, 211, 123, .34)";
    ctx.lineWidth = Math.max(0.8, s * 0.018);
    ctx.lineCap = "round";
    for (let index = 0; index < 3; index += 1) {
      ctx.beginPath();
      ctx.moveTo(-s * (0.48 + index * 0.12), -s * 0.07 + index * s * 0.06);
      ctx.lineTo(-s * (0.76 + index * 0.14), -s * 0.07 + index * s * 0.06);
      ctx.stroke();
    }
  }
  for (const side of [-1, 1]) {
    ctx.save();
    ctx.rotate(side * wingLift);
    const wing = ctx.createLinearGradient(0, 0, -s * 0.18, side * s * 0.42);
    wing.addColorStop(0, "rgba(245, 234, 192, .72)");
    wing.addColorStop(0.58, "rgba(205, 205, 166, .38)");
    wing.addColorStop(1, "rgba(174, 183, 152, .16)");
    ctx.fillStyle = wing;
    ctx.beginPath();
    ctx.ellipse(-s * 0.08, side * s * 0.25, s * 0.27, s * 0.105, side * -0.38, 0, TAU);
    ctx.fill();
    ctx.strokeStyle = "rgba(94, 66, 34, .55)";
    ctx.lineWidth = Math.max(0.7, s * 0.014);
    ctx.stroke();
    ctx.strokeStyle = "rgba(111, 80, 41, .32)";
    ctx.beginPath();
    ctx.moveTo(0, side * s * 0.03);
    ctx.lineTo(-s * 0.18, side * s * 0.35);
    ctx.stroke();
    ctx.restore();
  }

  ctx.strokeStyle = "#322116";
  ctx.lineWidth = Math.max(1.2, s * 0.035);
  ctx.lineCap = "round";
  for (const side of [-1, 1]) {
    for (let index = 0; index < 3; index += 1) {
      ctx.beginPath();
      ctx.moveTo(-s * 0.08 + index * s * 0.08, side * s * 0.1);
      ctx.lineTo(-s * 0.14 + index * s * 0.08 + flutter * s * 0.02, side * s * 0.22);
      ctx.stroke();
    }
  }

  const abdomen = ctx.createLinearGradient(-s * 0.42, -s * 0.12, s * 0.12, s * 0.14);
  abdomen.addColorStop(0, "#f0c677");
  abdomen.addColorStop(0.42, "#bd8940");
  abdomen.addColorStop(1, "#5d3c20");
  ctx.fillStyle = abdomen;
  ctx.beginPath();
  ctx.ellipse(-s * 0.2, 0, s * 0.3, s * 0.18, 0, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = "#352216";
  ctx.lineWidth = Math.max(1.1, s * 0.028);
  ctx.stroke();
  ctx.strokeStyle = "#4e321c";
  ctx.lineWidth = Math.max(1.3, s * 0.055);
  for (let index = 0; index < 3; index += 1) {
    ctx.beginPath();
    ctx.moveTo(-s * (0.35 - index * 0.09), -s * 0.14);
    ctx.lineTo(-s * (0.35 - index * 0.09), s * 0.14);
    ctx.stroke();
  }
  ctx.fillStyle = "#3c3022";
  ctx.beginPath();
  ctx.moveTo(-s * 0.49, 0);
  ctx.lineTo(-s * 0.41, -s * 0.05);
  ctx.lineTo(-s * 0.41, s * 0.05);
  ctx.closePath();
  ctx.fill();

  const thorax = ctx.createRadialGradient(0, -s * 0.08, 0, 0, 0, s * 0.22);
  thorax.addColorStop(0, "#c7d0a8");
  thorax.addColorStop(0.45, "#789b82");
  thorax.addColorStop(1, "#355448");
  ctx.fillStyle = thorax;
  ctx.beginPath();
  ctx.ellipse(s * 0.02, 0, s * 0.18, s * 0.16, 0, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = "#322317";
  ctx.stroke();
  ctx.strokeStyle = "#e0bf77";
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.arc(s * 0.02, 0, s * 0.1, Math.PI * 1.1, Math.PI * 1.8);
  ctx.stroke();

  ctx.fillStyle = "#c0944e";
  ctx.beginPath();
  ctx.arc(s * 0.24, 0, s * 0.12, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = "#352216";
  ctx.stroke();
  ctx.fillStyle = recharging ? "#95e2c8" : hunting ? "#ff8058" : "#ffc16e";
  ctx.shadowColor = ctx.fillStyle;
  ctx.shadowBlur = s * (hunting ? 0.18 : 0.1);
  ctx.beginPath();
  ctx.arc(s * 0.29, -s * 0.025, s * 0.045, 0, TAU);
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.strokeStyle = "#3a2718";
  ctx.lineWidth = Math.max(0.8, s * 0.018);
  ctx.beginPath();
  ctx.moveTo(s * 0.32, -s * 0.08);
  ctx.quadraticCurveTo(s * 0.47, -s * 0.17, s * 0.48, -s * 0.08);
  ctx.moveTo(s * 0.33, s * 0.07);
  ctx.quadraticCurveTo(s * 0.45, s * 0.15, s * 0.48, s * 0.09);
  ctx.stroke();
  ctx.restore();

  ctx.save();
  ctx.translate(screen.x, screen.y - size * 0.7 + bob);
  if (recharging) {
    const total = Math.max(0.01, wasp.maxCharge || 6);
    const progress = 1 - Math.max(0, Math.min(1, (wasp.timer || 0) / 5));
    ctx.strokeStyle = "rgba(47, 35, 22, .55)";
    ctx.lineWidth = Math.max(1.2, s * 0.035);
    ctx.beginPath();
    ctx.arc(0, 0, s * 0.14, 0, TAU);
    ctx.stroke();
    ctx.strokeStyle = "#9de4c9";
    ctx.lineWidth = Math.max(1.2, s * 0.035);
    ctx.beginPath();
    ctx.arc(0, 0, s * 0.14, -Math.PI / 2, -Math.PI / 2 + progress * TAU);
    ctx.stroke();
  } else {
    const charge = Math.max(0, Number(wasp.charge) || 0);
    const total = Math.max(1, Number(wasp.maxCharge) || 1);
    const gap = s * 0.055;
    const start = -((total - 1) * gap) / 2;
    for (let index = 0; index < total; index += 1) {
      ctx.fillStyle = index < charge ? "#f2c777" : "rgba(50, 34, 20, .46)";
      ctx.beginPath();
      ctx.arc(start + index * gap, 0, s * 0.018, 0, TAU);
      ctx.fill();
    }
  }
  ctx.restore();
}

function drawForeman(ctx, screen, size, time, foreman, options = {}) {
  const s = size * 0.86;
  const down = foreman.state === "down";
  const moving = foreman.state === "moving";
  const working = foreman.state === "repairing";
  const attacking = foreman.state === "attacking";
  const bob = down
    ? 0
    : Math.sin(time * (moving ? 9 : 2.4) + 0.7) * s * (moving ? 0.035 : 0.014);
  ctx.save();
  ctx.translate(screen.x, screen.y);

  if (options.selected) {
    ctx.save();
    ctx.strokeStyle = "rgba(255, 218, 129, .85)";
    ctx.lineWidth = Math.max(1.4, s * 0.035);
    ctx.setLineDash([s * 0.11, s * 0.07]);
    ctx.lineDashOffset = -time * s * 0.12;
    ctx.beginPath();
    ctx.ellipse(0, s * 0.28, s * 0.52, s * 0.27, 0, 0, TAU);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.globalAlpha = 0.34;
    ctx.strokeStyle = "#d7b36b";
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.ellipse(0, s * 0.26, size * 1.25, size * 0.72, 0, 0, TAU);
    ctx.stroke();
    ctx.restore();
  } else if (options.hint && !down) {
    const pulse = (Math.sin(time * 3.2) + 1) / 2;
    ctx.strokeStyle = `rgba(255, 206, 111, ${0.28 + pulse * 0.38})`;
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.ellipse(0, s * 0.28, s * (0.44 + pulse * 0.1), s * (0.23 + pulse * 0.05), 0, 0, TAU);
    ctx.stroke();
  }

  ctx.fillStyle = "rgba(26, 17, 9, .34)";
  ctx.beginPath();
  ctx.ellipse(s * 0.04, s * 0.34, s * 0.4, s * 0.14, 0, 0, TAU);
  ctx.fill();

  if (down) {
    ctx.save();
    ctx.translate(-s * 0.05, s * 0.12);
    ctx.rotate(-0.32);
    ctx.fillStyle = "#77644a";
    ctx.strokeStyle = "#3b291c";
    ctx.lineWidth = Math.max(1.2, s * 0.04);
    ctx.beginPath();
    ctx.ellipse(0, 0, s * 0.31, s * 0.18, 0, 0, TAU);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = "#b17f43";
    ctx.beginPath();
    ctx.arc(-s * 0.2, -s * 0.04, s * 0.13, 0, TAU);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
    ctx.strokeStyle = "#d8b36c";
    ctx.lineWidth = Math.max(1, s * 0.026);
    for (let index = 0; index < 3; index += 1) {
      const angle = -1.7 + index * 0.55;
      ctx.beginPath();
      ctx.moveTo(Math.cos(angle) * s * 0.26, s * 0.04 + Math.sin(angle) * s * 0.18);
      ctx.lineTo(Math.cos(angle) * s * 0.42, s * 0.1 + Math.sin(angle) * s * 0.25);
      ctx.stroke();
    }
    ctx.strokeStyle = "rgba(255, 207, 111, .6)";
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    const respawnTotal = Math.max(1, foreman.respawnMax || 10);
    const respawnProgress = 1 - Math.max(0, Math.min(1, foreman.respawn / respawnTotal));
    ctx.arc(0, s * 0.16, s * 0.45, -Math.PI / 2, -Math.PI / 2 + TAU * respawnProgress, false);
    ctx.stroke();
    ctx.restore();
    return;
  }

  ctx.save();
  ctx.translate(s * 0.07, bob);
  ctx.fillStyle = "#7c5b31";
  ctx.strokeStyle = "#382719";
  ctx.lineWidth = Math.max(1.1, s * 0.04);
  roundRect(ctx, -s * 0.27, -s * 0.2, s * 0.18, s * 0.4, s * 0.05);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = "#a88a5c";
  ctx.beginPath();
  ctx.arc(-s * 0.18, -s * 0.22, s * 0.08, 0, TAU);
  ctx.fill();
  ctx.stroke();
  ctx.restore();

  const stride = moving ? Math.sin(time * 9) * s * 0.13 : 0;
  ctx.lineCap = "round";
  for (const side of [-1, 1]) {
    ctx.strokeStyle = "#42301e";
    ctx.lineWidth = Math.max(2, s * 0.105);
    ctx.beginPath();
    ctx.moveTo(side * s * 0.12, s * 0.13);
    ctx.lineTo(side * s * 0.17 + stride * side, s * 0.4);
    ctx.stroke();
    ctx.strokeStyle = "#b8894d";
    ctx.lineWidth = Math.max(1, s * 0.032);
    ctx.stroke();
  }

  const suit = ctx.createLinearGradient(-s * 0.25, -s * 0.24, s * 0.25, s * 0.32);
  suit.addColorStop(0, "#9ab19d");
  suit.addColorStop(0.52, "#547e70");
  suit.addColorStop(1, "#315149");
  ctx.fillStyle = suit;
  ctx.strokeStyle = "#35261a";
  ctx.lineWidth = Math.max(1.5, s * 0.045);
  roundRect(ctx, -s * 0.25, -s * 0.25, s * 0.5, s * 0.53, s * 0.13);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = "#b44f39";
  ctx.beginPath();
  ctx.moveTo(-s * 0.23, -s * 0.19);
  ctx.lineTo(s * 0.23, -s * 0.19);
  ctx.lineTo(s * 0.13, -s * 0.06);
  ctx.lineTo(0, -s * 0.12);
  ctx.lineTo(-s * 0.14, -s * 0.04);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = "#f0b56b";
  ctx.lineWidth = Math.max(0.8, s * 0.02);
  ctx.beginPath();
  ctx.moveTo(-s * 0.15, s * 0.01);
  ctx.lineTo(s * 0.15, s * 0.01);
  ctx.stroke();

  const headY = -s * 0.39;
  ctx.fillStyle = "#d2a04e";
  ctx.strokeStyle = "#35261a";
  ctx.lineWidth = Math.max(1.2, s * 0.04);
  ctx.beginPath();
  ctx.arc(0, headY, s * 0.19, 0, TAU);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = "#2f4e47";
  roundRect(ctx, -s * 0.13, headY - s * 0.03, s * 0.26, s * 0.17, s * 0.06);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = attacking ? "#ff9770" : "#d8f3ad";
  ctx.shadowColor = attacking ? "#ff6b47" : "#b9e9a3";
  ctx.shadowBlur = s * 0.12;
  ctx.beginPath();
  ctx.arc(s * 0.06, headY + s * 0.055, s * 0.035, 0, TAU);
  ctx.fill();
  ctx.shadowBlur = 0;

  const hat = ctx.createLinearGradient(0, headY - s * 0.3, 0, headY - s * 0.05);
  hat.addColorStop(0, "#e2be71");
  hat.addColorStop(1, "#a46e31");
  ctx.fillStyle = hat;
  ctx.strokeStyle = "#3a291b";
  ctx.lineWidth = Math.max(1.3, s * 0.04);
  ctx.beginPath();
  ctx.arc(0, headY - s * 0.08, s * 0.2, Math.PI, TAU);
  ctx.lineTo(s * 0.2, headY - s * 0.06);
  ctx.lineTo(-s * 0.2, headY - s * 0.06);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  ctx.ellipse(0, headY - s * 0.055, s * 0.29, s * 0.065, 0, 0, TAU);
  ctx.fill();
  ctx.stroke();
  drawRivet(ctx, 0, headY - s * 0.15, Math.max(1, s * 0.02), "rgba(78, 48, 22, .6)");

  const armSwing = working
    ? Math.sin(time * 15) * 0.72 - 0.35
    : attacking
      ? Math.sin((1 - foreman.timer / 0.24) * Math.PI) * 1.9 - 0.9
      : Math.sin(time * 2.2) * 0.14 + 0.22;
  ctx.save();
  ctx.translate(s * 0.2, -s * 0.04);
  ctx.rotate(armSwing);
  ctx.strokeStyle = "#3a291b";
  ctx.lineWidth = Math.max(1.5, s * 0.06);
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(s * 0.34, 0);
  ctx.stroke();
  ctx.strokeStyle = "#e3c279";
  ctx.lineWidth = Math.max(1, s * 0.025);
  ctx.stroke();
  ctx.fillStyle = "#c38c45";
  ctx.strokeStyle = "#3a291b";
  ctx.lineWidth = Math.max(1, s * 0.025);
  roundRect(ctx, s * 0.3, -s * 0.13, s * 0.12, s * 0.26, s * 0.06);
  ctx.fill();
  ctx.stroke();
  ctx.restore();

  if (options.selected) {
    const pulse = (Math.sin(time * 4.2) + 1) / 2;
    ctx.fillStyle = `rgba(255, 216, 125, ${0.58 + pulse * 0.3})`;
    ctx.beginPath();
    ctx.moveTo(0, headY - s * (0.42 + pulse * 0.05));
    ctx.lineTo(-s * 0.075, headY - s * 0.55);
    ctx.lineTo(s * 0.075, headY - s * 0.55);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();

  if (options.selected || foreman.hp < foreman.maxHp) {
    drawHealthPips(ctx, screen.x, screen.y - s * 0.72, foreman.hp, foreman.maxHp, "#9ee0bd", 4);
  }
}

function drawMoth(ctx, from, to, progress, size) {
  const arcHeight = Math.max(size * 1.8, Math.abs(to.y - from.y) * 0.65 + size * 1.2);
  const cx = (from.x + to.x) / 2;
  const cy = Math.min(from.y, to.y) - arcHeight;
  const inv = 1 - progress;
  const x = inv * inv * from.x + 2 * inv * progress * cx + progress * progress * to.x;
  const y = inv * inv * from.y + 2 * inv * progress * cy + progress * progress * to.y;

  ctx.save();
  ctx.globalAlpha = 0.22 + progress * 0.35;
  ctx.strokeStyle = "#ffe1a1";
  ctx.lineWidth = 1.2;
  ctx.setLineDash([2, 7]);
  ctx.beginPath();
  ctx.moveTo(from.x, from.y);
  ctx.quadraticCurveTo(cx, cy, x, y);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.globalAlpha = 1;
  ctx.translate(x, y);
  const flap = Math.sin(progress * 54) * 0.5;
  ctx.fillStyle = "rgba(30, 20, 12, .28)";
  ctx.beginPath();
  ctx.ellipse(0, size * 0.22, size * 0.24, size * 0.09, 0, 0, TAU);
  ctx.fill();
  for (let side = -1; side <= 1; side += 2) {
    const wing = ctx.createLinearGradient(0, 0, side * size * 0.4, 0);
    wing.addColorStop(0, "#be9655");
    wing.addColorStop(0.65, "#f1d28f");
    wing.addColorStop(1, "#fff0bd");
    ctx.fillStyle = wing;
    ctx.beginPath();
    ctx.ellipse(side * size * 0.19, -size * 0.06, size * 0.21, size * 0.1, side * (0.32 + flap * 0.25), 0, TAU);
    ctx.fill();
    ctx.strokeStyle = "rgba(89, 57, 28, .58)";
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.fillStyle = "#f6d793";
    ctx.beginPath();
    ctx.ellipse(side * size * 0.2, size * 0.075, size * 0.15, size * 0.065, side * (0.2 + flap * 0.18), 0, TAU);
    ctx.fill();
    ctx.stroke();
  }
  ctx.fillStyle = "#4b3220";
  roundRect(ctx, -size * 0.05, -size * 0.06, size * 0.1, size * 0.19, size * 0.05);
  ctx.fill();
  ctx.fillStyle = "#ffc36b";
  ctx.shadowColor = "#ffbb62";
  ctx.shadowBlur = size * 0.15;
  ctx.beginPath();
  ctx.arc(0, size * 0.105, size * 0.035, 0, TAU);
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.strokeStyle = "#4e331f";
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(-size * 0.02, -size * 0.06);
  ctx.quadraticCurveTo(-size * 0.12, -size * 0.17, -size * 0.16, -size * 0.12);
  ctx.moveTo(size * 0.02, -size * 0.06);
  ctx.quadraticCurveTo(size * 0.12, -size * 0.17, size * 0.16, -size * 0.12);
  ctx.stroke();
  ctx.restore();
}

function drawFogLantern(ctx, x, y, size, time, active) {
  const pulse = (Math.sin(time * 2.2 + x * 0.02) + 1) / 2;
  ctx.save();
  ctx.translate(x, y);
  ctx.fillStyle = "rgba(25, 19, 13, .3)";
  ctx.beginPath();
  ctx.ellipse(0, size * 0.18, size * 0.18, size * 0.07, 0, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = "#4d3b2b";
  ctx.lineWidth = Math.max(1, size * 0.035);
  ctx.beginPath();
  ctx.moveTo(0, size * 0.14);
  ctx.lineTo(0, -size * 0.2);
  ctx.stroke();
  ctx.fillStyle = "#5b452f";
  roundRect(ctx, -size * 0.11, -size * 0.34, size * 0.22, size * 0.22, size * 0.03);
  ctx.fill();
  ctx.strokeStyle = "#38291b";
  ctx.stroke();
  const alpha = active ? 0.7 + pulse * 0.25 : 0.4 + pulse * 0.12;
  ctx.fillStyle = `rgba(255, 153, 72, ${alpha})`;
  ctx.shadowColor = "#ff9e53";
  ctx.shadowBlur = active ? size * 0.4 : size * 0.15;
  ctx.beginPath();
  ctx.arc(0, -size * 0.23, size * 0.055, 0, TAU);
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.fillStyle = "#d1b57d";
  roundRect(ctx, -size * 0.13, -size * 0.37, size * 0.26, size * 0.035, size * 0.015);
  ctx.fill();
  ctx.restore();
}

function drawFx(ctx, fx, screen, size, extra = null) {
  const progress = clamp(fx.age / fx.duration, 0, 1);
  ctx.save();
  if (fx.type === "shot" && extra) {
    ctx.globalAlpha = 1 - progress;
    const gradient = ctx.createLinearGradient(extra.from.x, extra.from.y, extra.to.x, extra.to.y);
    gradient.addColorStop(0, "rgba(255, 238, 181, .95)");
    gradient.addColorStop(0.6, "rgba(159, 227, 194, .8)");
    gradient.addColorStop(1, "rgba(255, 139, 89, .9)");
    ctx.strokeStyle = gradient;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(extra.from.x, extra.from.y);
    ctx.lineTo(extra.to.x, extra.to.y);
    ctx.stroke();
    ctx.fillStyle = "rgba(255, 232, 166, .9)";
    ctx.beginPath();
    ctx.arc(extra.from.x, extra.from.y, size * 0.05 * (1 - progress), 0, TAU);
    ctx.fill();
  } else if (fx.type === "enemyTelegraph") {
    ctx.globalAlpha = 0.35 + Math.sin(progress * Math.PI) * 0.45;
    ctx.strokeStyle = "#c8e878";
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(screen.x, screen.y, size * (0.62 + Math.sin(progress * Math.PI * 4) * 0.04), 0, TAU);
    ctx.stroke();
  } else if (fx.type === "enemyShot") {
    ctx.globalAlpha = 1 - progress;
    ctx.fillStyle = "#d9f07f";
    ctx.shadowColor = "#b9df62";
    ctx.shadowBlur = size * 0.18;
    ctx.beginPath();
    ctx.arc(screen.x, screen.y, size * (0.08 + progress * 0.06), 0, TAU);
    ctx.fill();
    ctx.shadowBlur = 0;
  } else if (fx.type === "burrowStart" || fx.type === "burrowEmerge") {
    ctx.globalAlpha = 1 - progress;
    for (let index = 0; index < 7; index += 1) {
      const angle = index * 1.7 + fx.q * 0.2;
      ctx.fillStyle = index % 2 ? "#9b744e" : "#5b3b27";
      ctx.beginPath();
      ctx.arc(
        screen.x + Math.cos(angle) * size * (0.16 + progress * 0.4),
        screen.y + Math.sin(angle) * size * (0.1 + progress * 0.24),
        size * 0.04,
        0,
        TAU,
      );
      ctx.fill();
    }
  } else if (fx.type === "enemyHit") {
    ctx.globalAlpha = 1 - progress;
    for (let index = 0; index < 5; index += 1) {
      const angle = index * 1.3 + fx.q * 0.2;
      ctx.strokeStyle = index % 2 ? "#ffb26e" : "#e75e44";
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(screen.x, screen.y - size * 0.15);
      ctx.lineTo(
        screen.x + Math.cos(angle) * size * (0.14 + progress * 0.24),
        screen.y - size * 0.15 + Math.sin(angle) * size * (0.14 + progress * 0.2),
      );
      ctx.stroke();
    }
  } else if (fx.type === "foremanRepair") {
    ctx.globalAlpha = 1 - progress;
    ctx.strokeStyle = "#b9f0c8";
    ctx.lineWidth = 1.6;
    for (let index = 0; index < 3; index += 1) {
      const angle = -1.9 + index * 0.7;
      ctx.beginPath();
      ctx.moveTo(screen.x + Math.cos(angle) * size * 0.22, screen.y + Math.sin(angle) * size * 0.12);
      ctx.lineTo(
        screen.x + Math.cos(angle) * size * (0.38 + progress * 0.28),
        screen.y + Math.sin(angle) * size * (0.2 + progress * 0.24),
      );
      ctx.stroke();
    }
    ctx.fillStyle = "#f4df9e";
    ctx.beginPath();
    ctx.arc(screen.x, screen.y - size * 0.28, size * 0.05, 0, TAU);
    ctx.fill();
  } else if (fx.type === "foremanStrike") {
    ctx.globalAlpha = 1 - progress;
    ctx.strokeStyle = "#ffe3a1";
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.arc(screen.x, screen.y - size * 0.12, size * (0.18 + progress * 0.3), -1.1, 0.9);
    ctx.stroke();
    ctx.fillStyle = "#f1a960";
    for (let index = 0; index < 3; index += 1) {
      ctx.beginPath();
      ctx.arc(
        screen.x + Math.cos(index * 2.1) * size * (0.18 + progress * 0.3),
        screen.y - size * 0.12 + Math.sin(index * 2.1) * size * (0.12 + progress * 0.18),
        size * 0.025,
        0,
        TAU,
      );
      ctx.fill();
    }
  } else if (fx.type === "foremanHit") {
    ctx.globalAlpha = 1 - progress;
    ctx.strokeStyle = "#f08a62";
    ctx.lineWidth = 1.5;
    for (let index = 0; index < 4; index += 1) {
      const angle = index * 1.56 + 0.3;
      ctx.beginPath();
      ctx.moveTo(screen.x + Math.cos(angle) * size * 0.16, screen.y + Math.sin(angle) * size * 0.1);
      ctx.lineTo(screen.x + Math.cos(angle) * size * (0.32 + progress * 0.22), screen.y + Math.sin(angle) * size * (0.2 + progress * 0.16));
      ctx.stroke();
    }
  } else if (fx.type === "foremanDown") {
    ctx.globalAlpha = 1 - progress;
    ctx.strokeStyle = "#d9bd83";
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.arc(screen.x, screen.y, size * (0.3 + progress * 0.7), 0, TAU);
    ctx.stroke();
    ctx.fillStyle = "#8f6135";
    for (let index = 0; index < 5; index += 1) {
      const angle = index * 1.25;
      ctx.beginPath();
      ctx.arc(
        screen.x + Math.cos(angle) * size * (0.16 + progress * 0.5),
        screen.y + Math.sin(angle) * size * (0.1 + progress * 0.26),
        size * 0.035,
        0,
        TAU,
      );
      ctx.fill();
    }
  } else if (fx.type === "harvestFocus") {
    ctx.globalAlpha = 1 - progress;
    const color = fx.color === "fiber" ? "#9ed9bf" : fx.color === "cell" ? "#f08a65" : "#f1c777";
    ctx.strokeStyle = color;
    ctx.lineWidth = 1.7;
    ctx.setLineDash([size * 0.07, size * 0.06]);
    ctx.beginPath();
    for (let index = 0; index < 6; index += 1) {
      const angle = -Math.PI / 2 + index * (TAU / 6);
      const radius = size * (0.38 + progress * 0.3);
      const x = screen.x + Math.cos(angle) * radius;
      const y = screen.y + Math.sin(angle) * radius * 0.58;
      if (index === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.closePath();
    ctx.stroke();
    ctx.setLineDash([]);
  } else if (fx.type === "focusSet" || fx.type === "focusClear") {
    ctx.globalAlpha = 1 - progress;
    ctx.strokeStyle = fx.type === "focusSet" ? "#f2c174" : "#db8b66";
    ctx.lineWidth = 1.8;
    const radius = size * (fx.type === "focusSet" ? 0.32 + progress * 0.45 : 0.75 - progress * 0.25);
    ctx.beginPath();
    for (let corner = 0; corner < 4; corner += 1) {
      const angle = corner * (Math.PI / 2) + Math.PI / 4;
      const x = screen.x + Math.cos(angle) * radius;
      const y = screen.y - size * 0.12 + Math.sin(angle) * radius * 0.62;
      ctx.moveTo(x, y - size * 0.09);
      ctx.lineTo(x, y);
      ctx.lineTo(x + size * 0.09, y);
    }
    ctx.stroke();
  } else if (fx.type === "waspSting") {
    ctx.globalAlpha = 1 - progress;
    ctx.strokeStyle = "#ffd88b";
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.arc(screen.x, screen.y - size * 0.26, size * (0.1 + progress * 0.28), 0, TAU);
    ctx.stroke();
    ctx.fillStyle = "#f5b95f";
    for (let index = 0; index < 4; index += 1) {
      const angle = index * 1.57 + 0.35;
      ctx.beginPath();
      ctx.arc(
        screen.x + Math.cos(angle) * size * (0.1 + progress * 0.24),
        screen.y - size * 0.26 + Math.sin(angle) * size * (0.1 + progress * 0.16),
        size * 0.022,
        0,
        TAU,
      );
      ctx.fill();
    }
  } else if (fx.type === "waspHatch") {
    ctx.globalAlpha = 1 - progress;
    ctx.strokeStyle = "#f0c777";
    ctx.lineWidth = 1.5;
    ctx.setLineDash([size * 0.07, size * 0.08]);
    ctx.lineDashOffset = -progress * size * 0.3;
    ctx.beginPath();
    ctx.arc(screen.x, screen.y, size * (0.28 + progress * 0.64), 0, TAU);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = "#eed092";
    for (let index = 0; index < 6; index += 1) {
      const angle = index * (TAU / 6);
      ctx.beginPath();
      ctx.arc(
        screen.x + Math.cos(angle) * size * (0.2 + progress * 0.5),
        screen.y + Math.sin(angle) * size * (0.14 + progress * 0.34),
        size * 0.025,
        0,
        TAU,
      );
      ctx.fill();
    }
  } else if (fx.type === "waspRecharge" || fx.type === "waspReady") {
    ctx.globalAlpha = 1 - progress;
    ctx.strokeStyle = fx.type === "waspReady" ? "#d6f2b5" : "#9fe0c8";
    ctx.lineWidth = 1.5;
    for (let index = 0; index < 3; index += 1) {
      const angle = -Math.PI / 2 + index * (TAU / 3) + progress * 1.5;
      ctx.beginPath();
      ctx.arc(
        screen.x,
        screen.y - size * 0.22,
        size * (0.18 + index * 0.09 + progress * 0.12),
        angle,
        angle + 1.2,
      );
      ctx.stroke();
    }
  } else if (fx.type === "waspLost") {
    ctx.globalAlpha = 1 - progress;
    ctx.fillStyle = "#ddb269";
    for (let index = 0; index < 5; index += 1) {
      const angle = index * 1.37 + 0.2;
      ctx.beginPath();
      ctx.arc(
        screen.x + Math.cos(angle) * size * (0.1 + progress * 0.42),
        screen.y - size * 0.24 + Math.sin(angle) * size * (0.08 + progress * 0.28),
        size * 0.022,
        0,
        TAU,
      );
      ctx.fill();
    }
  } else if (fx.type === "enemyAttack") {
    ctx.globalAlpha = 1 - progress;
    ctx.strokeStyle = "rgba(255, 106, 67, .8)";
    ctx.lineWidth = 1.5;
    for (let index = 0; index < 3; index += 1) {
      ctx.beginPath();
      ctx.arc(screen.x, screen.y, size * (0.22 + progress * 0.3 + index * 0.08), -0.8 + index * 0.45, 0.5 + index * 0.45);
      ctx.stroke();
    }
  } else if (fx.type === "enemyNest") {
    for (let ring = 0; ring < 3; ring += 1) {
      const p = clamp(progress - ring * 0.12, 0, 1);
      ctx.globalAlpha = (1 - p) * 0.5;
      ctx.strokeStyle = "#e86749";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(screen.x, screen.y, size * (0.3 + p * 1.8 + ring * 0.3), 0, TAU);
      ctx.stroke();
    }
  } else if (fx.type === "enemySpawn") {
    ctx.globalAlpha = 1 - progress;
    for (let index = 0; index < 6; index += 1) {
      const angle = index * (TAU / 6);
      ctx.fillStyle = "rgba(221, 92, 63, .55)";
      ctx.beginPath();
      ctx.arc(
        screen.x + Math.cos(angle) * size * (0.12 + progress * 0.35),
        screen.y + Math.sin(angle) * size * (0.08 + progress * 0.24),
        size * 0.035,
        0,
        TAU,
      );
      ctx.fill();
    }
  } else if (fx.type === "nestDestroyed") {
    ctx.globalAlpha = 1 - progress;
    for (let index = 0; index < 8; index += 1) {
      const angle = index * 0.9 + 0.3;
      const radius = size * (0.2 + progress * 0.7);
      ctx.fillStyle = index % 3 === 0 ? "#d7b36b" : "#6b3b2b";
      ctx.beginPath();
      ctx.arc(
        screen.x + Math.cos(angle) * radius,
        screen.y + Math.sin(angle) * radius * 0.55 - progress * size * 0.2,
        size * (0.03 + (index % 2) * 0.02),
        0,
        TAU,
      );
      ctx.fill();
    }
    ctx.strokeStyle = "rgba(255, 206, 125, .6)";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(screen.x, screen.y, size * (0.4 + progress * 0.8), 0, TAU);
    ctx.stroke();
  } else if (fx.type === "coreHit") {
    ctx.globalAlpha = 1 - progress;
    for (let index = 0; index < 8; index += 1) {
      const angle = index * (TAU / 8) + progress;
      ctx.strokeStyle = index % 2 ? "#f06c4d" : "#f2cb7a";
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(screen.x + Math.cos(angle) * size * 0.28, screen.y + Math.sin(angle) * size * 0.2);
      ctx.lineTo(
        screen.x + Math.cos(angle) * size * (0.45 + progress * 0.35),
        screen.y + Math.sin(angle) * size * (0.3 + progress * 0.25),
      );
      ctx.stroke();
    }
  } else if (fx.type === "theft") {
    ctx.globalAlpha = 1 - progress;
    drawResourceIcon(ctx, fx.color || "bolt", screen.x, screen.y - size * (0.3 + progress * 0.6), size * 0.16);
    ctx.strokeStyle = "rgba(226, 91, 62, .8)";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(screen.x, screen.y - size * 0.15, size * (0.2 + progress * 0.3), 0, TAU);
    ctx.stroke();
  } else if (fx.type === "beaconLost" || fx.type === "guardLost") {
    ctx.globalAlpha = 1 - progress;
    for (let index = 0; index < 7; index += 1) {
      const angle = index * 0.9;
      ctx.fillStyle = index % 2 ? "#4f3725" : "#d17a4d";
      ctx.beginPath();
      ctx.arc(
        screen.x + Math.cos(angle) * size * (0.1 + progress * 0.5),
        screen.y + Math.sin(angle) * size * (0.06 + progress * 0.28) - progress * size * 0.2,
        size * 0.035,
        0,
        TAU,
      );
      ctx.fill();
    }
  } else if (fx.type === "reveal") {
    for (let ring = 0; ring < 3; ring += 1) {
      const p = clamp(progress - ring * 0.14, 0, 1);
      ctx.globalAlpha = (1 - p) * 0.36;
      ctx.strokeStyle = "#f5dda5";
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.arc(screen.x, screen.y, size * (0.35 + p * 2.5 + ring * 0.35), 0, TAU);
      ctx.stroke();
    }
  } else if (fx.type === "delivery") {
    ctx.globalAlpha = 1 - progress;
    drawResourceIcon(ctx, fx.color, screen.x, screen.y - size * (0.55 + progress * 0.65), size * 0.17);
    for (let index = 0; index < 5; index += 1) {
      const angle = index * (TAU / 5) + progress * 0.8;
      const radius = size * (0.4 + progress * 0.35);
      ctx.fillStyle = index % 2 ? RESOURCE[fx.color].light : "#f2d591";
      ctx.beginPath();
      ctx.arc(screen.x + Math.cos(angle) * radius, screen.y - size * 0.2 + Math.sin(angle) * radius * 0.45, size * 0.025, 0, TAU);
      ctx.fill();
    }
  } else if (fx.type === "overflow") {
    ctx.globalAlpha = (1 - progress) * 0.5;
    for (let index = 0; index < 4; index += 1) {
      const drift = Math.sin(progress * 4 + index * 1.7) * size * 0.08;
      ctx.fillStyle = index % 2 ? "#c9bda6" : "#8f8574";
      ctx.beginPath();
      ctx.arc(
        screen.x + drift + (index - 1.5) * size * 0.07,
        screen.y - size * (0.45 + progress * 0.4 + index * 0.05),
        size * (0.035 + progress * 0.03),
        0,
        TAU,
      );
      ctx.fill();
    }
  } else if (fx.type === "harvest") {
    ctx.globalAlpha = 1 - progress;
    drawResourceIcon(ctx, fx.color, screen.x, screen.y - size * (0.22 + progress * 0.5), size * 0.17);
    for (let index = 0; index < 4; index += 1) {
      const angle = index * 1.9 + progress * 2;
      ctx.strokeStyle = "rgba(255, 231, 170, .55)";
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(screen.x + Math.cos(angle) * size * 0.12, screen.y + Math.sin(angle) * size * 0.08);
      ctx.lineTo(screen.x + Math.cos(angle) * size * (0.3 + progress * 0.2), screen.y + Math.sin(angle) * size * (0.16 + progress * 0.15));
      ctx.stroke();
    }
  } else if (fx.type === "repair") {
    ctx.globalAlpha = 1 - progress;
    ctx.translate(screen.x, screen.y - size * (0.1 + progress * 0.22));
    ctx.strokeStyle = "#a7e7c6";
    ctx.lineWidth = Math.max(1.6, size * 0.045);
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(-size * 0.1, 0);
    ctx.lineTo(size * 0.1, 0);
    ctx.moveTo(0, -size * 0.1);
    ctx.lineTo(0, size * 0.1);
    ctx.stroke();
    for (let index = 0; index < 5; index += 1) {
      const angle = index * (TAU / 5) + 0.4;
      const radius = size * (0.18 + progress * 0.3);
      ctx.fillStyle = index % 2 ? "#d8b76d" : "#b7efd1";
      ctx.beginPath();
      ctx.arc(Math.cos(angle) * radius, Math.sin(angle) * radius * 0.55, size * 0.022, 0, TAU);
      ctx.fill();
    }
  } else if (fx.type === "shield") {
    ctx.globalAlpha = (1 - progress) * 0.9;
    for (let index = 0; index < 3; index += 1) {
      const p = clamp(progress - index * 0.1, 0, 1);
      ctx.strokeStyle = index === 1 ? "#e4fff3" : "#8ce8ca";
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.ellipse(screen.x, screen.y - size * 0.08, size * (0.32 + p * 0.72), size * (0.24 + p * 0.5), 0, 0, TAU);
      ctx.stroke();
    }
  } else if (fx.type === "shieldBreak" || fx.type === "coreArmorBreak") {
    ctx.globalAlpha = 1 - progress;
    for (let index = 0; index < 8; index += 1) {
      const angle = index * (TAU / 8) + 0.2;
      const radius = size * (0.28 + progress * 0.7);
      ctx.strokeStyle = index % 2 ? "#d9fff0" : "#83dfc3";
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(screen.x + Math.cos(angle) * radius * 0.65, screen.y + Math.sin(angle) * radius * 0.42);
      ctx.lineTo(screen.x + Math.cos(angle) * radius, screen.y + Math.sin(angle) * radius * 0.72);
      ctx.stroke();
    }
  } else if (fx.type === "convert") {
    ctx.globalAlpha = 1 - progress;
    for (let index = 0; index < 3; index += 1) {
      const p = clamp(progress - index * 0.12, 0, 1);
      ctx.strokeStyle = index === 1 ? "#f2d38d" : "#9bdcc2";
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(screen.x, screen.y - size * 0.1, size * (0.24 + p * 0.36), -0.8, 1.9);
      ctx.stroke();
    }
    drawResourceIcon(
      ctx,
      fx.color || "bolt",
      screen.x,
      screen.y - size * (0.35 + progress * 0.45),
      size * 0.16,
    );
  } else if (fx.type === "coreUpgrade") {
    for (let ring = 0; ring < 4; ring += 1) {
      const p = clamp(progress - ring * 0.1, 0, 1);
      ctx.globalAlpha = (1 - p) * 0.72;
      ctx.strokeStyle = ring % 2 ? "#f0cc7d" : "#9be7cb";
      ctx.lineWidth = ring % 2 ? 2 : 1.3;
      ctx.beginPath();
      ctx.arc(screen.x, screen.y, size * (0.36 + p * 1.45 + ring * 0.2), 0, TAU);
      ctx.stroke();
    }
    for (let index = 0; index < 10; index += 1) {
      const angle = index * (TAU / 10) + 0.2;
      const radius = size * (0.5 + progress * 0.8);
      ctx.fillStyle = index % 2 ? "#ecd18e" : "#b8f3db";
      ctx.beginPath();
      ctx.arc(screen.x + Math.cos(angle) * radius, screen.y + Math.sin(angle) * radius * 0.58, size * 0.022, 0, TAU);
      ctx.fill();
    }
  } else if (fx.type === "worldEvent") {
    ctx.globalAlpha = (1 - progress) * 0.82;
    const color = fx.event === "migration"
      ? "235, 99, 72"
      : fx.event === "storm_shift"
        ? "143, 227, 208"
        : "241, 204, 130";
    for (let ring = 0; ring < 3; ring += 1) {
      const p = clamp(progress - ring * 0.12, 0, 1);
      ctx.strokeStyle = `rgba(${color}, ${0.68 - ring * 0.16})`;
      ctx.lineWidth = ring === 0 ? 2 : 1.2;
      ctx.beginPath();
      ctx.arc(screen.x, screen.y - size * 0.1, size * (0.26 + p * 1.1 + ring * 0.2), 0, TAU);
      ctx.stroke();
    }
    for (let index = 0; index < 6; index += 1) {
      const angle = index * (TAU / 6) + progress * 0.5;
      ctx.fillStyle = `rgba(${color}, .68)`;
      ctx.beginPath();
      ctx.arc(
        screen.x + Math.cos(angle) * size * (0.55 + progress * 0.45),
        screen.y - size * 0.1 + Math.sin(angle) * size * (0.34 + progress * 0.24),
        size * 0.022,
        0,
        TAU,
      );
      ctx.fill();
    }
  } else if (fx.type === "vein") {
    ctx.globalAlpha = 1 - progress;
    for (let index = 0; index < 8; index += 1) {
      const angle = index * 1.9 + 0.3;
      ctx.strokeStyle = index % 2 ? "#f3cd7f" : RESOURCE[fx.color].light;
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.moveTo(screen.x, screen.y);
      ctx.lineTo(
        screen.x + Math.cos(angle) * size * (0.16 + progress * 0.34),
        screen.y + Math.sin(angle) * size * (0.1 + progress * 0.24) - progress * size * 0.16,
      );
      ctx.stroke();
    }
  } else if (fx.type === "landmarkCache") {
    ctx.globalAlpha = 1 - progress;
    drawResourceIcon(ctx, fx.color, screen.x, screen.y - size * (0.3 + progress * 0.38), size * 0.18);
    ctx.strokeStyle = "rgba(242, 213, 151, .58)";
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.arc(screen.x, screen.y - size * 0.12, size * (0.25 + progress * 0.36), 0, TAU);
    ctx.stroke();
  } else if (fx.type === "landmarkRelay") {
    ctx.globalAlpha = 1 - progress;
    ctx.strokeStyle = "rgba(156, 235, 207, .72)";
    ctx.lineWidth = 1.4;
    for (let ring = 0; ring < 3; ring += 1) {
      ctx.beginPath();
      ctx.arc(screen.x, screen.y, size * (0.28 + progress * 1.4 + ring * 0.28), 0, TAU);
      ctx.stroke();
    }
  } else if (fx.type === "repairSwarm") {
    ctx.globalAlpha = 1 - progress;
    for (let index = 0; index < 5; index += 1) {
      const angle = index * (TAU / 5) + progress * 1.2;
      const radius = size * (0.3 + progress * 0.45);
      const x = screen.x + Math.cos(angle) * radius;
      const y = screen.y - size * 0.16 + Math.sin(angle) * radius * 0.55;
      ctx.strokeStyle = "#ade6c8";
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(x - size * 0.035, y);
      ctx.lineTo(x + size * 0.035, y);
      ctx.moveTo(x, y - size * 0.035);
      ctx.lineTo(x, y + size * 0.035);
      ctx.stroke();
    }
  } else if (fx.type === "migration") {
    ctx.globalAlpha = 1 - progress;
    ctx.strokeStyle = "rgba(235, 99, 72, .72)";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(screen.x, screen.y, size * (0.3 + progress * 0.8), 0, TAU);
    ctx.stroke();
    for (let index = 0; index < 4; index += 1) {
      const angle = index * (TAU / 4) + 0.4;
      ctx.fillStyle = "#e8674b";
      ctx.beginPath();
      ctx.arc(
        screen.x + Math.cos(angle) * size * (0.25 + progress * 0.4),
        screen.y + Math.sin(angle) * size * (0.16 + progress * 0.26),
        size * 0.024,
        0,
        TAU,
      );
      ctx.fill();
    }
  } else if (fx.type === "weather") {
    ctx.globalAlpha = (1 - progress) * 0.55;
    const color = fx.weather === "ashfall" ? "212, 145, 104" : fx.weather === "glassstorm" ? "139, 208, 194" : "160, 231, 208";
    ctx.strokeStyle = `rgba(${color}, .7)`;
    ctx.lineWidth = 1.4;
    for (let index = 0; index < 4; index += 1) {
      ctx.beginPath();
      ctx.arc(screen.x, screen.y, size * (0.5 + progress * 2.4 + index * 0.34), 0, TAU);
      ctx.stroke();
    }
  } else if (fx.type === "bossAwake") {
    for (let ring = 0; ring < 5; ring += 1) {
      const p = clamp(progress - ring * 0.08, 0, 1);
      ctx.globalAlpha = (1 - p) * 0.72;
      ctx.strokeStyle = ring % 2 ? "#f0c274" : "#e2674b";
      ctx.lineWidth = ring % 2 ? 2 : 1.3;
      ctx.beginPath();
      ctx.arc(screen.x, screen.y, size * (0.4 + p * 2.2 + ring * 0.22), 0, TAU);
      ctx.stroke();
    }
  } else if (fx.type === "build" || fx.type === "depleted") {
    ctx.globalAlpha = 1 - progress;
    ctx.strokeStyle = fx.type === "build" ? "#f7dca0" : "#d47653";
    ctx.lineWidth = 1.5;
    for (let index = 0; index < 9; index += 1) {
      const angle = index * (TAU / 9) + 0.4;
      const inner = size * (0.16 + progress * 0.22);
      const outer = size * (0.32 + progress * 0.54);
      ctx.beginPath();
      ctx.moveTo(screen.x + Math.cos(angle) * inner, screen.y + Math.sin(angle) * inner);
      ctx.lineTo(screen.x + Math.cos(angle) * outer, screen.y + Math.sin(angle) * outer);
      ctx.stroke();
    }
  }
  ctx.restore();
}

function drawTapPulse(ctx, x, y, time, size) {
  const pulse = (Math.sin(time * 3.2) + 1) / 2;
  ctx.save();
  ctx.strokeStyle = `rgba(255, 224, 158, ${0.3 + pulse * 0.45})`;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(x, y, size * (0.3 + pulse * 0.3), 0, TAU);
  ctx.stroke();
  ctx.fillStyle = "rgba(255, 235, 185, .86)";
  ctx.beginPath();
  ctx.arc(x, y, size * 0.055, 0, TAU);
  ctx.fill();
  ctx.restore();
}

function drawHarvestFocus(ctx, screen, size, time, focus) {
  const color =
    focus.type === "fiber" ? "#9ed9bf" :
      focus.type === "cell" ? "#f08a65" :
        "#f1c777";
  ctx.save();
  ctx.translate(screen.x, screen.y);
  ctx.strokeStyle = color;
  ctx.lineWidth = 1.8;
  ctx.setLineDash([size * 0.08, size * 0.07]);
  ctx.lineDashOffset = -time * size * 0.13;
  for (const radius of [0.48, 0.6]) {
    ctx.beginPath();
    for (let index = 0; index < 6; index += 1) {
      const angle = -Math.PI / 2 + index * (TAU / 6);
      const x = Math.cos(angle) * size * radius;
      const y = Math.sin(angle) * size * radius * 0.58;
      if (index === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.closePath();
    ctx.stroke();
  }
  ctx.setLineDash([]);
  const flagX = size * 0.3;
  const flagY = -size * 0.58;
  ctx.strokeStyle = "#4c321d";
  ctx.lineWidth = Math.max(1.4, size * 0.035);
  ctx.beginPath();
  ctx.moveTo(flagX, size * 0.08);
  ctx.lineTo(flagX, flagY);
  ctx.stroke();
  const flutter = Math.sin(time * 5.5) * size * 0.025;
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(flagX, flagY);
  ctx.quadraticCurveTo(flagX + size * 0.18, flagY + size * 0.02 + flutter, flagX + size * 0.3, flagY + size * 0.08);
  ctx.lineTo(flagX, flagY + size * 0.17);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = "#4b311c";
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.fillStyle = "rgba(255, 245, 210, .74)";
  ctx.beginPath();
  ctx.arc(0, 0, size * 0.035, 0, TAU);
  ctx.fill();
  ctx.restore();
}

function drawCombatFocus(ctx, screen, size, time, remaining, targetType) {
  const color = targetType === "nest" ? "#f0c274" : "#f07b58";
  const radius = size * (targetType === "nest" ? 0.78 : 0.58);
  ctx.save();
  ctx.translate(screen.x, screen.y - size * 0.12);
  ctx.strokeStyle = color;
  ctx.lineWidth = 2;
  for (let corner = 0; corner < 4; corner += 1) {
    const angle = corner * (Math.PI / 2) + Math.PI / 4;
    const x = Math.cos(angle) * radius;
    const y = Math.sin(angle) * radius * 0.64;
    const tangent = angle + Math.PI / 2;
    ctx.beginPath();
    ctx.moveTo(x - Math.cos(tangent) * size * 0.12, y - Math.sin(tangent) * size * 0.08);
    ctx.lineTo(x, y);
    ctx.lineTo(x + Math.cos(angle) * size * 0.08, y + Math.sin(angle) * size * 0.05);
    ctx.stroke();
  }
  ctx.save();
  ctx.rotate(time * 1.4);
  ctx.strokeStyle = "rgba(255, 235, 176, .62)";
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(0, -size * 0.2);
  ctx.lineTo(size * 0.07, 0);
  ctx.lineTo(0, size * 0.12);
  ctx.lineTo(-size * 0.07, 0);
  ctx.closePath();
  ctx.stroke();
  ctx.restore();
  const progress = Math.max(0, Math.min(1, remaining / 6));
  ctx.strokeStyle = "rgba(53, 33, 20, .5)";
  ctx.lineWidth = Math.max(1.2, size * 0.032);
  ctx.beginPath();
  ctx.arc(0, 0, radius * 0.82, -Math.PI / 2, Math.PI * 1.5);
  ctx.stroke();
  ctx.strokeStyle = color;
  ctx.beginPath();
  ctx.arc(0, 0, radius * 0.82, -Math.PI / 2, -Math.PI / 2 + progress * TAU);
  ctx.stroke();
  ctx.restore();
}

function drawRangeAura(ctx, screen, size, time, strong) {
  const radius = size * 3.12;
  ctx.save();
  const aura = ctx.createRadialGradient(screen.x, screen.y, size * 0.2, screen.x, screen.y, radius);
  aura.addColorStop(0, strong ? "rgba(247, 198, 111, .15)" : "rgba(230, 183, 106, .055)");
  aura.addColorStop(0.65, strong ? "rgba(247, 198, 111, .065)" : "rgba(230, 183, 106, .02)");
  aura.addColorStop(1, "rgba(230, 183, 106, 0)");
  ctx.fillStyle = aura;
  ctx.beginPath();
  ctx.arc(screen.x, screen.y, radius, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = strong ? "rgba(255, 214, 138, .48)" : "rgba(232, 187, 111, .16)";
  ctx.lineWidth = strong ? 1.5 : 1;
  ctx.setLineDash([size * 0.1, size * 0.16]);
  ctx.lineDashOffset = -time * size * 0.12;
  ctx.beginPath();
  ctx.arc(screen.x, screen.y, radius, 0, TAU);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.restore();
}

function drawTurretRange(ctx, screen, size, time) {
  const radius = size * 2.7;
  ctx.save();
  const aura = ctx.createRadialGradient(screen.x, screen.y, size * 0.2, screen.x, screen.y, radius);
  aura.addColorStop(0, "rgba(116, 201, 175, .12)");
  aura.addColorStop(0.7, "rgba(116, 201, 175, .035)");
  aura.addColorStop(1, "rgba(116, 201, 175, 0)");
  ctx.fillStyle = aura;
  ctx.beginPath();
  ctx.arc(screen.x, screen.y, radius, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = "rgba(137, 222, 192, .5)";
  ctx.lineWidth = 1.5;
  ctx.setLineDash([size * 0.08, size * 0.14]);
  ctx.lineDashOffset = -time * size * 0.16;
  ctx.beginPath();
  ctx.arc(screen.x, screen.y, radius, 0, TAU);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.strokeStyle = "rgba(255, 226, 166, .5)";
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(screen.x - size * 0.16, screen.y);
  ctx.lineTo(screen.x + size * 0.16, screen.y);
  ctx.moveTo(screen.x, screen.y - size * 0.16);
  ctx.lineTo(screen.x, screen.y + size * 0.16);
  ctx.stroke();
  ctx.restore();
}

function drawSupportRange(ctx, screen, size, time, range, kind) {
  if (!Number.isFinite(range) || range <= 0) return;
  const radius = size * range;
  const decoy = kind === "decoy";
  const wasp = kind === "wasp";
  const color = decoy ? "236, 127, 88" : wasp ? "238, 193, 104" : "137, 222, 192";
  ctx.save();
  const aura = ctx.createRadialGradient(screen.x, screen.y, size * 0.2, screen.x, screen.y, radius);
  aura.addColorStop(0, `rgba(${color}, .13)`);
  aura.addColorStop(0.7, `rgba(${color}, .035)`);
  aura.addColorStop(1, `rgba(${color}, 0)`);
  ctx.fillStyle = aura;
  ctx.beginPath();
  ctx.arc(screen.x, screen.y, radius, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = `rgba(${color}, .54)`;
  ctx.lineWidth = 1.5;
  ctx.setLineDash([size * 0.08, size * 0.14]);
  ctx.lineDashOffset = -time * size * (decoy ? 0.1 : 0.16);
  ctx.beginPath();
  ctx.arc(screen.x, screen.y, radius, 0, TAU);
  ctx.stroke();
  ctx.setLineDash([]);
  if (decoy) {
    for (let index = 0; index < 3; index += 1) {
      const angle = time * 0.32 + index * (TAU / 3);
      const x = screen.x + Math.cos(angle) * size * 0.22;
      const y = screen.y + Math.sin(angle) * size * 0.16;
      ctx.fillStyle = "rgba(247, 157, 106, .58)";
      ctx.beginPath();
      ctx.arc(x, y, size * 0.025, 0, TAU);
      ctx.fill();
    }
  } else if (wasp) {
    ctx.strokeStyle = `rgba(${color}, .28)`;
    ctx.lineWidth = 1;
    for (let index = 0; index < 6; index += 1) {
      const angle = index * (TAU / 6) + 0.15;
      ctx.beginPath();
      ctx.moveTo(screen.x + Math.cos(angle) * size * 0.2, screen.y + Math.sin(angle) * size * 0.2);
      ctx.lineTo(screen.x + Math.cos(angle) * radius * 0.82, screen.y + Math.sin(angle) * radius * 0.82);
      ctx.stroke();
    }
  } else {
    ctx.strokeStyle = `rgba(${color}, .28)`;
    ctx.lineWidth = 1;
    for (let index = 0; index < 4; index += 1) {
      const angle = index * (TAU / 4) + 0.15;
      ctx.beginPath();
      ctx.moveTo(screen.x + Math.cos(angle) * size * 0.24, screen.y + Math.sin(angle) * size * 0.24);
      ctx.lineTo(screen.x + Math.cos(angle) * radius * 0.84, screen.y + Math.sin(angle) * radius * 0.84);
      ctx.stroke();
    }
  }
  ctx.restore();
}

function drawWeatherOverlay(ctx, kind, time, width, height, size, quality = "high", reducedMotion = false) {
  if (!kind || kind === "clear") return;
  const detail = quality === "performance" ? 0.52 : 1;
  const motionTime = reducedMotion ? 0 : time;
  ctx.save();
  if (kind === "ashfall") {
    ctx.fillStyle = "rgba(75, 49, 36, .055)";
    ctx.fillRect(0, 0, width, height);
    for (let index = 0; index < Math.ceil(34 * detail); index += 1) {
      const drift = Math.sin(motionTime * 0.6 + index * 1.7) * size * 0.9;
      const x = ((hash(index * 7.3) * width + drift) % (width + 40) + width + 40) % (width + 40) - 20;
      const speed = size * (0.15 + hash(index * 2.1) * 0.22);
      const y = ((hash(index * 4.9) * height + motionTime * 28 + index * 23) % (height + 50)) - 25;
      ctx.globalAlpha = 0.18 + hash(index * 9.1) * 0.3;
      ctx.fillStyle = index % 4 === 0 ? "#d08a63" : "#bcae98";
      ctx.beginPath();
      ctx.arc(x, y, size * (0.018 + hash(index * 3.3) * 0.028) + speed * 0.004, 0, TAU);
      ctx.fill();
    }
  } else if (kind === "static") {
    ctx.fillStyle = "rgba(70, 148, 132, .045)";
    ctx.fillRect(0, 0, width, height);
    ctx.lineCap = "round";
    for (let index = 0; index < Math.ceil(6 * detail); index += 1) {
      const cycle = (motionTime * 0.55 + hash(index * 4.2)) % 1;
      if (cycle > 0.26) continue;
      const x = hash(index * 8.7) * width;
      const y = hash(index * 6.1) * height;
      ctx.globalAlpha = 0.26 + (0.26 - cycle) * 2.2;
      ctx.strokeStyle = index % 2 ? "#d8fff1" : "#8de4cd";
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + size * 0.2, y + size * 0.08);
      ctx.lineTo(x + size * 0.08, y + size * 0.18);
      ctx.lineTo(x + size * 0.32, y + size * 0.26);
      ctx.stroke();
    }
  } else if (kind === "glassstorm") {
    ctx.fillStyle = "rgba(62, 127, 119, .055)";
    ctx.fillRect(0, 0, width, height);
    for (let index = 0; index < Math.ceil(24 * detail); index += 1) {
      const speed = size * (0.4 + hash(index * 3.9) * 0.55);
      const x = ((hash(index * 5.7) * width + motionTime * speed) % (width + 80)) - 40;
      const y = hash(index * 8.2) * height + Math.sin(motionTime * 0.7 + index) * size * 0.2;
      ctx.globalAlpha = 0.16 + hash(index * 1.4) * 0.22;
      ctx.strokeStyle = index % 3 ? "#9ce0cf" : "#d8f1e8";
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + size * 0.26, y - size * 0.1);
      ctx.stroke();
    }
  }
  ctx.restore();
}

class IslandSprite {
  constructor(canvas, width, height, offsetX, offsetY) {
    this.canvas = canvas;
    this.width = width;
    this.height = height;
    this.offsetX = offsetX;
    this.offsetY = offsetY;
  }
}

export class Renderer {
  constructor(canvas, { quality = "high", dprCap = 2, reducedMotion = false } = {}) {
    this.canvas = canvas;
    this.ctx = canvas.getContext("2d");
    this.camera = { x: 0, y: 0 };
    this.width = 1;
    this.height = 1;
    this.dpr = 1;
    this.size = 42;
    this.zoom = 1.16;
    this.baseSize = 42;
    this.quality = quality === "performance" ? "performance" : "high";
    this.dprCap = clamp(Number(dprCap) || 2, 1, 2);
    this.reducedMotion = Boolean(reducedMotion);
    this.island = null;
    this.islandKey = "";
    this.resize();
  }

  resize() {
    const rect = this.canvas.getBoundingClientRect();
    this.width = Math.max(1, rect.width || window.innerWidth);
    this.height = Math.max(1, rect.height || window.innerHeight);
    const qualityCap = this.quality === "performance" ? 1.35 : 2;
    this.dpr = Math.min(this.dprCap, qualityCap, window.devicePixelRatio || 1);
    this.canvas.width = Math.floor(this.width * this.dpr);
    this.canvas.height = Math.floor(this.height * this.dpr);
    const ratio = this.width < 520 ? 0.093 : 0.105;
    this.baseSize = clamp(Math.min(this.width, this.height) * ratio, 30, 52);
    this.size = this.baseSize * this.zoom;
    this.island = null;
    this.islandKey = "";
  }

  get origin() {
    return {
      x: this.width / 2 + this.camera.x,
      y: this.height * 0.46 + this.camera.y,
    };
  }

  worldToScreen(q, r) {
    const point = hexToPixel(q, r, this.size);
    const origin = this.origin;
    return { x: origin.x + point.x, y: origin.y + point.y };
  }

  screenToTile(x, y) {
    const origin = this.origin;
    return pixelToHex(x - origin.x, y - origin.y, this.size);
  }

  pan(dx, dy) {
    const max = this.size * 20;
    this.camera.x = clamp(this.camera.x + dx, -max, max);
    this.camera.y = clamp(this.camera.y + dy, -max, max);
  }

  centerNest() {
    this.camera.x = 0;
    this.camera.y = 0;
  }

  setZoom(value) {
    const next = clamp(value, 0.82, 1.55);
    if (Math.abs(next - this.zoom) < 0.001) return;
    this.zoom = next;
    this.size = this.baseSize * this.zoom;
    this.island = null;
    this.islandKey = "";
  }

  zoomAt(x, y, value) {
    const next = clamp(value, 0.82, 1.55);
    if (Math.abs(next - this.zoom) < 0.001) return;
    const origin = this.origin;
    const worldX = (x - origin.x) / this.size;
    const worldY = (y - origin.y) / this.size;
    this.zoom = next;
    this.size = this.baseSize * this.zoom;
    const max = this.size * 20;
    this.camera.x = clamp(x - worldX * this.size - this.width / 2, -max, max);
    this.camera.y = clamp(y - worldY * this.size - this.height * 0.46, -max, max);
    this.island = null;
    this.islandKey = "";
  }

  setQuality(quality) {
    const next = quality === "performance" ? "performance" : "high";
    if (next === this.quality) return false;
    this.quality = next;
    this.resize();
    return true;
  }

  buildIsland(game) {
    const revealed = [...game.world.tiles.values()].filter((tile) => tile.revealed);
    const key = `${this.quality}:${this.size.toFixed(2)}:${revealed.map((tile) => tile.key).sort().join("|")}`;
    if (this.island && this.islandKey === key) return this.island;

    const points = revealed.map((tile) => ({ tile, point: hexToPixel(tile.q, tile.r, this.size) }));
    const minCenterX = Math.min(...points.map((entry) => entry.point.x));
    const maxCenterX = Math.max(...points.map((entry) => entry.point.x));
    const minCenterY = Math.min(...points.map((entry) => entry.point.y));
    const maxCenterY = Math.max(...points.map((entry) => entry.point.y));
    const padX = this.size * (this.width < 520 ? 0.82 : 1.45);
    const padY = this.size * (this.width < 520 ? 0.92 : 1.35);
    const minX = minCenterX - padX;
    const maxX = maxCenterX + padX;
    const minY = minCenterY - padY;
    const maxY = maxCenterY + padY;
    const margin = this.size * 0.9;
    const width = maxX - minX + margin * 2;
    const height = maxY - minY + margin * 2;
    const resolution = this.quality === "performance"
      ? 1
      : Math.min(2, Math.max(1, this.dpr));
    const sprite = document.createElement("canvas");
    sprite.width = Math.ceil(width * resolution);
    sprite.height = Math.ceil(height * resolution);
    const ctx = sprite.getContext("2d");
    ctx.scale(resolution, resolution);

    const seed = game.seed ^ 0x5f3759df;
    const cx = width / 2;
    const cy = height / 2;
    const rx = (maxCenterX - minCenterX) / 2 + padX * 0.96;
    const ry = (maxCenterY - minCenterY) / 2 + padY * 0.96;
    const blobPoints = [];
    for (let index = 0; index < 32; index += 1) {
      const angle = (index / 32) * TAU;
      const wobble =
        1 +
        Math.sin(angle * 3 + 0.8) * 0.035 +
        Math.sin(angle * 7 + 1.9) * 0.018 +
        (random(seed + index * 2.7) - 0.5) * 0.025;
      blobPoints.push({
        x: cx + Math.cos(angle) * rx * wobble,
        y: cy + Math.sin(angle) * ry * wobble,
      });
    }
    const blob = new Path2D();
    const midpoint = (a, b) => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });
    const first = midpoint(blobPoints[blobPoints.length - 1], blobPoints[0]);
    blob.moveTo(first.x, first.y);
    for (let index = 0; index < blobPoints.length; index += 1) {
      const point = blobPoints[index];
      const next = midpoint(point, blobPoints[(index + 1) % blobPoints.length]);
      blob.quadraticCurveTo(point.x, point.y, next.x, next.y);
    }
    blob.closePath();

    ctx.save();
    ctx.shadowColor = "rgba(31, 21, 14, .46)";
    ctx.shadowBlur = this.size * 0.9;
    ctx.shadowOffsetX = this.size * 0.18;
    ctx.shadowOffsetY = this.size * 0.5;
    ctx.fillStyle = "#6f5338";
    ctx.fill(blob);
    ctx.restore();

    ctx.save();
    ctx.translate(0, this.size * 0.24);
    ctx.fillStyle = "#5a402c";
    ctx.fill(blob);
    ctx.restore();

    const base = ctx.createLinearGradient(0, 0, width, height);
    base.addColorStop(0, "#b39467");
    base.addColorStop(0.45, "#a9875d");
    base.addColorStop(1, "#8e6e4d");
    ctx.fillStyle = base;
    ctx.fill(blob);

    ctx.save();
    ctx.clip(blob);
    for (const entry of points) {
      const biome = BIOMES[entry.tile.biome] || BIOMES.ashfield;
      const radius = this.size * 1.55;
      const patch = ctx.createRadialGradient(entry.point.x, entry.point.y, 0, entry.point.x, entry.point.y, radius);
      patch.addColorStop(0, biome.tint);
      patch.addColorStop(0.7, biome.tint.replace(/[\d.]+\)$/, "0.1)"));
      patch.addColorStop(1, "rgba(0,0,0,0)");
      ctx.fillStyle = patch;
      ctx.beginPath();
      ctx.arc(entry.point.x, entry.point.y, radius, 0, TAU);
      ctx.fill();
    }
    const patchTypes = Object.keys(TERRAIN_TINT);
    const groundPatchCount = this.quality === "performance" ? 9 : 17;
    for (let index = 0; index < groundPatchCount; index += 1) {
      const type = patchTypes[Math.floor(random(seed + index * 6.7) * patchTypes.length) % patchTypes.length];
      const tint = TERRAIN_TINT[type];
      const x = this.size + random(seed + index * 3.1) * (width - this.size * 2);
      const y = this.size + random(seed + index * 5.9) * (height - this.size * 2);
      const radius = this.size * (1.8 + random(seed + index * 8.7) * 1.8);
      const patch = ctx.createRadialGradient(x, y, 0, x, y, radius);
      patch.addColorStop(0, tint);
      patch.addColorStop(0.74, tint.replace(/[\d.]+\)$/, "0.07)"));
      patch.addColorStop(1, "rgba(0,0,0,0)");
      ctx.fillStyle = patch;
      ctx.beginPath();
      ctx.arc(x, y, radius, 0, TAU);
      ctx.fill();
    }
    const stainCount = this.quality === "performance" ? 11 : 22;
    for (let index = 0; index < stainCount; index += 1) {
      const r1 = random(seed + index * 3.7);
      const r2 = random(seed + index * 8.3);
      const x = this.size + r1 * (width - this.size * 2);
      const y = this.size + r2 * (height - this.size * 2);
      const radius = this.size * (0.35 + random(seed + index * 13.1) * 1.4);
      const stain = ctx.createRadialGradient(x, y, 0, x, y, radius);
      const rust = index % 3 === 0;
      stain.addColorStop(0, rust ? "rgba(111, 57, 34, .16)" : "rgba(70, 54, 34, .12)");
      stain.addColorStop(1, "rgba(70, 54, 34, 0)");
      ctx.fillStyle = stain;
      ctx.beginPath();
      ctx.arc(x, y, radius, 0, TAU);
      ctx.fill();
    }

    ctx.lineCap = "round";
    const crackCount = this.quality === "performance" ? 14 : 26;
    for (let index = 0; index < crackCount; index += 1) {
      const startX = this.size + random(seed + index * 17.3) * (width - this.size * 2);
      const startY = this.size + random(seed + index * 23.9) * (height - this.size * 2);
      let x = startX;
      let y = startY;
      let angle = random(seed + index * 31.1) * TAU;
      const segments = 2 + Math.floor(random(seed + index * 41.7) * 4);
      ctx.strokeStyle = index % 5 === 0 ? "rgba(60, 40, 26, .28)" : "rgba(67, 48, 31, .18)";
      ctx.lineWidth = this.size * (index % 4 === 0 ? 0.035 : 0.02);
      ctx.beginPath();
      ctx.moveTo(x, y);
      for (let step = 0; step < segments; step += 1) {
        angle += (random(seed + index * 19 + step) - 0.5) * 1.4;
        x += Math.cos(angle) * this.size * (0.2 + random(seed + step + index) * 0.35);
        y += Math.sin(angle) * this.size * (0.12 + random(seed + step * 2 + index) * 0.3);
        ctx.lineTo(x, y);
      }
      ctx.stroke();
    }

    const grainCount = this.quality === "performance" ? 220 : 420;
    for (let index = 0; index < grainCount; index += 1) {
      const x = this.size + random(seed + index * 1.3) * (width - this.size * 2);
      const y = this.size + random(seed + index * 2.9) * (height - this.size * 2);
      const grain = random(seed + index * 4.1);
      ctx.fillStyle = grain > 0.7 ? "rgba(255, 238, 194, .13)" : "rgba(60, 42, 26, .14)";
      ctx.fillRect(x, y, Math.max(0.6, this.size * 0.015), Math.max(0.6, this.size * 0.015));
    }

    const debrisCount = this.quality === "performance" ? 7 : 13;
    for (let index = 0; index < debrisCount; index += 1) {
      const x = this.size + random(seed + index * 51.7) * (width - this.size * 2);
      const y = this.size + random(seed + index * 61.3) * (height - this.size * 2);
      const type = index % 3;
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate((random(seed + index * 71.9) - 0.5) * TAU);
      if (type === 0) {
        const scale = this.size * (0.1 + random(seed + index * 4.3) * 0.07);
        ctx.strokeStyle = "rgba(55, 39, 24, .24)";
        ctx.fillStyle = "rgba(67, 48, 30, .14)";
        ctx.lineWidth = Math.max(1, this.size * 0.012);
        ctx.beginPath();
        ctx.arc(0, 0, scale, 0, TAU);
        ctx.fill();
        ctx.stroke();
        for (let tooth = 0; tooth < 8; tooth += 1) {
          const angle = tooth * (TAU / 8);
          ctx.beginPath();
          ctx.moveTo(Math.cos(angle) * scale * 0.9, Math.sin(angle) * scale * 0.9);
          ctx.lineTo(Math.cos(angle) * scale * 1.25, Math.sin(angle) * scale * 1.25);
          ctx.stroke();
        }
        ctx.beginPath();
        ctx.arc(0, 0, scale * 0.3, 0, TAU);
        ctx.stroke();
      } else if (type === 1) {
        const w = this.size * (0.4 + random(seed + index * 4.7) * 0.3);
        const h = this.size * 0.17;
        ctx.fillStyle = "rgba(71, 49, 30, .15)";
        ctx.strokeStyle = "rgba(51, 35, 21, .23)";
        ctx.lineWidth = 1;
        roundRect(ctx, -w / 2, -h / 2, w, h, 2);
        ctx.fill();
        ctx.stroke();
        drawRivet(ctx, -w * 0.35, 0, Math.max(1, this.size * 0.018), "rgba(55, 38, 23, .25)");
        drawRivet(ctx, w * 0.35, 0, Math.max(1, this.size * 0.018), "rgba(55, 38, 23, .25)");
      } else {
        ctx.strokeStyle = "rgba(54, 39, 25, .22)";
        ctx.lineWidth = this.size * 0.045;
        ctx.lineCap = "round";
        ctx.beginPath();
        ctx.moveTo(-this.size * 0.24, this.size * 0.08);
        ctx.quadraticCurveTo(0, -this.size * 0.2, this.size * 0.28, this.size * 0.03);
        ctx.stroke();
        ctx.strokeStyle = "rgba(229, 195, 129, .18)";
        ctx.lineWidth = this.size * 0.012;
        ctx.stroke();
      }
      ctx.restore();
    }

    ctx.strokeStyle = "rgba(255, 237, 190, .12)";
    ctx.lineWidth = 1;
    for (let index = 0; index < 18; index += 1) {
      const x = this.size + random(seed + index * 37.1) * (width - this.size * 2);
      const y = this.size + random(seed + index * 43.7) * (height - this.size * 2);
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + this.size * (0.18 + random(seed + index) * 0.45), y - this.size * 0.08);
      ctx.stroke();
    }
    const rim = ctx.createRadialGradient(cx, cy, Math.min(rx, ry) * 0.54, cx, cy, Math.max(rx, ry) * 1.03);
    rim.addColorStop(0, "rgba(47, 32, 20, 0)");
    rim.addColorStop(0.7, "rgba(47, 32, 20, .035)");
    rim.addColorStop(0.92, "rgba(47, 32, 20, .22)");
    rim.addColorStop(1, "rgba(39, 27, 18, .42)");
    ctx.fillStyle = rim;
    ctx.fillRect(0, 0, width, height);
    ctx.restore();

    ctx.save();
    ctx.strokeStyle = "rgba(45, 30, 18, .66)";
    ctx.lineWidth = this.size * 0.09;
    ctx.stroke(blob);
    ctx.strokeStyle = "rgba(247, 222, 165, .2)";
    ctx.lineWidth = this.size * 0.025;
    ctx.stroke(blob);
    ctx.restore();

    this.island = new IslandSprite(sprite, width, height, minX - margin, minY - margin);
    this.islandKey = key;
    return this.island;
  }

  drawBackdrop(ctx) {
    const { width, height } = this;
    const bg = ctx.createLinearGradient(0, 0, width, height);
    bg.addColorStop(0, "#d0bc97");
    bg.addColorStop(0.5, "#af9470");
    bg.addColorStop(1, "#7c6048");
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, width, height);

    ctx.save();
    ctx.globalAlpha = 0.12;
    ctx.strokeStyle = "#4e3826";
    ctx.lineWidth = 1;
    for (let index = 0; index < 22; index += 1) {
      const x = random(index * 9.1 + 3.4) * width;
      const y = random(index * 5.7 + 8.2) * height;
      const length = 14 + random(index * 3.1 + 1.7) * 44;
      const angle = random(index * 8.3 + 2.1) * TAU;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.quadraticCurveTo(
        x + Math.cos(angle) * length * 0.5 + 5,
        y + Math.sin(angle) * length * 0.5 - 4,
        x + Math.cos(angle) * length,
        y + Math.sin(angle) * length,
      );
      ctx.stroke();
    }
    ctx.globalAlpha = 0.2;
    ctx.fillStyle = "#f6e7c4";
    for (let index = 0; index < 90; index += 1) {
      const x = random(index * 12.3 + 1.8) * width;
      const y = random(index * 7.9 + 5.6) * height;
      const radius = 0.4 + random(index * 4.1 + 2.2) * 1.3;
      ctx.beginPath();
      ctx.arc(x, y, radius, 0, TAU);
      ctx.fill();
    }
    ctx.restore();

    const glow = ctx.createRadialGradient(width * 0.28, height * 0.16, 0, width * 0.28, height * 0.16, Math.max(width, height) * 0.76);
    glow.addColorStop(0, "rgba(255, 237, 190, .3)");
    glow.addColorStop(0.52, "rgba(255, 221, 158, .035)");
    glow.addColorStop(1, "rgba(39, 26, 17, .34)");
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, width, height);

    ctx.save();
    ctx.globalAlpha = 0.43;
    for (let index = 0; index < 5; index += 1) {
      const x = width * (0.09 + index * 0.21);
      const y = height * (0.17 + random(index * 7.3) * 0.68);
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(random(index * 3.3) * TAU);
      drawBoltIcon(ctx, 0, 0, this.size * 0.11);
      ctx.restore();
    }
    ctx.restore();
  }

  drawFog(ctx, game, time, options) {
    const frontier = game.world.fogFrontier();
    const active = options.tool === "fog" && options.fogReady;
    for (const tile of frontier) {
      const screen = this.worldToScreen(tile.q, tile.r);
      if (screen.x < -this.size * 4 || screen.x > this.width + this.size * 4 || screen.y < -this.size * 4 || screen.y > this.height + this.size * 4) continue;
      const point = hexToPixel(tile.q, tile.r, this.size);
      const len = Math.max(1, Math.hypot(point.x, point.y));
      const ox = (point.x / len) * this.size * 0.6;
      const oy = (point.y / len) * this.size * 0.52;
      for (let puff = 0; puff < 3; puff += 1) {
        const jitterX = (hash(tile.variant + puff * 31) - 0.5) * this.size * 1.5;
        const jitterY = (hash(tile.variant + puff * 71) - 0.5) * this.size * 0.95;
        const drift = Math.sin(time * 0.24 + puff + tile.q * 0.4) * this.size * 0.08;
        const x = screen.x + ox + jitterX + drift;
        const y = screen.y + oy + jitterY;
        const radius = this.size * (1.25 + hash(tile.variant + puff * 11) * 1.15);
        const fog = ctx.createRadialGradient(x, y, 0, x, y, radius);
        fog.addColorStop(0, "rgba(226, 216, 194, .14)");
        fog.addColorStop(0.48, "rgba(93, 89, 77, .23)");
        fog.addColorStop(1, "rgba(47, 45, 38, 0)");
        ctx.fillStyle = fog;
        ctx.beginPath();
        ctx.arc(x, y, radius, 0, TAU);
        ctx.fill();
      }
      if (active || game.tutorial === "revealFog") {
        drawFogLantern(ctx, screen.x + ox * 1.15, screen.y + oy * 1.15, this.size, time, active);
        if (active) {
          ctx.save();
          ctx.globalAlpha = 0.1 + (Math.sin(time * 2 + tile.q + tile.r) + 1) * 0.05;
          ctx.fillStyle = "#ffc06d";
          ctx.beginPath();
          ctx.arc(screen.x, screen.y, this.size * 0.82, 0, TAU);
          ctx.fill();
          ctx.restore();
        }
      }
    }
  }

  drawFogBank(ctx, time) {
    if (!this.island) return;
    const island = this.island;
    const origin = this.origin;
    const cx = origin.x + island.offsetX + island.width / 2;
    const cy = origin.y + island.offsetY + island.height / 2;
    const inner = Math.max(island.width, island.height) * 0.44;
    const outer = Math.hypot(this.width, this.height) * 0.64;
    const shade = ctx.createRadialGradient(cx, cy, inner, cx, cy, outer);
    shade.addColorStop(0, "rgba(45, 40, 31, 0)");
    shade.addColorStop(0.48, "rgba(45, 40, 31, .035)");
    shade.addColorStop(0.78, "rgba(40, 36, 29, .15)");
    shade.addColorStop(1, "rgba(31, 28, 23, .24)");
    ctx.fillStyle = shade;
    ctx.fillRect(0, 0, this.width, this.height);

    for (let index = 0; index < 5; index += 1) {
      const angle = index * 1.38 + 0.4;
      const orbit = 0.82 + random(index * 5.7) * 0.14;
      const x = cx + Math.cos(angle) * island.width * orbit * 0.48;
      const y = cy + Math.sin(angle) * island.height * orbit * 0.48;
      const radius = this.size * (2 + random(index * 8.1) * 1.3);
      const drift = Math.sin(time * 0.18 + index) * this.size * 0.1;
      const haze = ctx.createRadialGradient(x + drift, y, 0, x + drift, y, radius);
      haze.addColorStop(0, "rgba(190, 181, 160, .075)");
      haze.addColorStop(0.58, "rgba(75, 72, 63, .055)");
      haze.addColorStop(1, "rgba(62, 60, 53, 0)");
      ctx.fillStyle = haze;
      ctx.beginPath();
      ctx.arc(x + drift, y, radius, 0, TAU);
      ctx.fill();
    }
  }

  render(game, options = {}) {
    const ctx = this.ctx;
    const time = options.time || 0;
    const { width, height, size } = this;
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    ctx.clearRect(0, 0, width, height);
    this.drawBackdrop(ctx);

    const island = this.buildIsland(game);
    const origin = this.origin;
    ctx.drawImage(island.canvas, origin.x + island.offsetX, origin.y + island.offsetY, island.width, island.height);

    this.drawFogBank(ctx, time);
    this.drawFog(ctx, game, time, options);

    const selected = options.hovered;
    if (selected && game.world.get(selected.q, selected.r)) {
      const screen = this.worldToScreen(selected.q, selected.r);
      ctx.save();
      ctx.globalAlpha = 0.5;
      ctx.strokeStyle = options.selectedSupport
        ? "rgba(159, 226, 198, .78)"
        : options.tool === "beacon" ? "rgba(255, 219, 144, .7)" : "rgba(255, 192, 109, .72)";
      ctx.lineWidth = 2;
      ctx.setLineDash([4, 6]);
      ctx.beginPath();
      ctx.arc(screen.x, screen.y, size * 0.52, 0, TAU);
      ctx.stroke();
      ctx.restore();
    }

    for (const beacon of game.beacons) drawRangeAura(ctx, this.worldToScreen(beacon.q, beacon.r), size, time, false);
    if (options.tool === "beacon" && selected && game.world.get(selected.q, selected.r)?.revealed) {
      drawRangeAura(ctx, this.worldToScreen(selected.q, selected.r), size, time, true);
    }

    for (const tile of game.world.tiles.values()) {
      if (!tile.revealed) continue;
      const screen = this.worldToScreen(tile.q, tile.r);
      if (screen.x < -size || screen.x > width + size || screen.y < -size || screen.y > height + size) continue;
      drawBiomeScenery(ctx, screen, tile, size, time);
      if (tile.resource) drawResourceNode(ctx, screen, tile, size, time);
      if (game.harvestFocus?.key === tile.key) {
        drawHarvestFocus(ctx, screen, size, time, game.harvestFocus);
      }
      if (tile.landmark) drawLandmark(ctx, screen, tile, size, time);
    }

    const nestScreen = this.worldToScreen(0, 0);
    for (const enemyNest of game.enemyNests) {
      drawEnemyNest(ctx, this.worldToScreen(enemyNest.q, enemyNest.r), size, time, enemyNest);
    }
    drawNest(ctx, nestScreen, size, time, {
      fogReady: options.fogReady,
      coreHp: options.coreHp,
      coreMaxHp: options.coreMaxHp,
      coreLevel: options.coreLevel,
    });
    if (game.coreArmor > 0) {
      drawShieldBubble(ctx, { x: nestScreen.x, y: nestScreen.y + size * 0.12 }, size * 1.45, 0.62);
    }

    for (const beacon of game.beacons) {
      drawBeacon(ctx, this.worldToScreen(beacon.q, beacon.r), size, time, false, options.tool === "beacon");
      if (beacon.shield > 0) {
        drawShieldBubble(ctx, this.worldToScreen(beacon.q, beacon.r), size, 0.72);
      }
      if (beacon.hp < beacon.maxHp) {
        drawHealthPips(
          ctx,
          this.worldToScreen(beacon.q, beacon.r).x,
          this.worldToScreen(beacon.q, beacon.r).y - size * 0.92,
          beacon.hp,
          beacon.maxHp,
          "#f0c77f",
          3,
        );
      }
    }

    for (const structure of game.support) {
      const screen = this.worldToScreen(structure.q, structure.r);
      if (screen.x < -size || screen.x > width + size || screen.y < -size || screen.y > height + size) continue;
      drawSupport(ctx, screen, size, time, structure);
    }

    for (const turret of game.turrets) {
      const turretScreen = this.worldToScreen(turret.q, turret.r);
      let aim = -Math.PI / 2 + Math.sin(time * 0.7 + turret.id) * 0.35;
      let engaged = false;
      let best = Infinity;
      let bestPriority = Infinity;
      for (const enemy of game.enemies) {
        if (enemy.state === "burrowing") continue;
        const enemyScreen = this.worldToScreen(enemy.aq, enemy.ar);
        const distanceToTurret = Math.hypot(enemyScreen.x - turretScreen.x, enemyScreen.y - turretScreen.y);
        const priority = enemy.kind === "spitter" ? 0 : enemy.kind === "burrower" ? 1 : enemy.kind === "swarm" ? 2 : 3;
        if (
          distanceToTurret <= size * 2.7 &&
          (priority < bestPriority || (priority === bestPriority && distanceToTurret < best))
        ) {
          bestPriority = priority;
          best = distanceToTurret;
          aim = Math.atan2(enemyScreen.y - turretScreen.y, enemyScreen.x - turretScreen.x);
          engaged = true;
        }
      }
      if (!engaged) {
        for (const enemyNest of game.enemyNests) {
          const enemyScreen = this.worldToScreen(enemyNest.q, enemyNest.r);
          const distanceToTurret = Math.hypot(enemyScreen.x - turretScreen.x, enemyScreen.y - turretScreen.y);
          if (distanceToTurret <= size * 2.7 && distanceToTurret < best) {
            best = distanceToTurret;
            aim = Math.atan2(enemyScreen.y - turretScreen.y, enemyScreen.x - turretScreen.x);
            engaged = true;
          }
        }
      }
      drawTurret(ctx, turretScreen, size, time, turret, aim, engaged);
      if (turret.shield > 0) drawShieldBubble(ctx, turretScreen, size, 0.72);
    }

    for (const guard of game.guards) {
      const base = this.worldToScreen(guard.aq, guard.ar);
      const angle = -1.15 + (guard.id % 3) * 0.9;
      const guardScreen = {
        x: base.x + Math.cos(angle) * size * 0.45,
        y: base.y + Math.sin(angle) * size * 0.26 + size * 0.12,
      };
      let aim = -Math.PI / 2 + Math.sin(time * 2.2 + guard.id) * 0.6;
      let engaged = false;
      let best = Infinity;
      for (const enemy of game.enemies) {
        if (enemy.state === "burrowing") continue;
        const enemyScreen = this.worldToScreen(enemy.aq, enemy.ar);
        const distanceToGuard = Math.hypot(enemyScreen.x - guardScreen.x, enemyScreen.y - guardScreen.y);
        if (distanceToGuard <= size * 1.25 && distanceToGuard < best) {
          best = distanceToGuard;
          aim = Math.atan2(enemyScreen.y - guardScreen.y, enemyScreen.x - guardScreen.x);
          engaged = true;
        }
      }
      drawGuard(ctx, guardScreen, size, time, guard, aim, engaged);
    }

    const foreman = game.foreman;
    if (foreman) {
      const foremanScreen = this.worldToScreen(foreman.aq, foreman.ar);
      if (options.foremanSelected && foreman.state === "moving" && foreman.path.length > 0) {
        const destination = foreman.path[foreman.path.length - 1];
        const target = this.worldToScreen(destination.q, destination.r);
        ctx.save();
        ctx.strokeStyle = "rgba(255, 215, 128, .66)";
        ctx.lineWidth = 1.6;
        ctx.setLineDash([size * 0.08, size * 0.1]);
        ctx.lineDashOffset = -time * size * 0.08;
        ctx.beginPath();
        ctx.moveTo(foremanScreen.x, foremanScreen.y + size * 0.2);
        for (let index = Math.max(1, foreman.segment + 1); index < foreman.path.length; index += 1) {
          const cell = foreman.path[index];
          const point = this.worldToScreen(cell.q, cell.r);
          ctx.lineTo(point.x, point.y + size * 0.2);
        }
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.strokeStyle = "rgba(255, 229, 158, .82)";
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.ellipse(target.x, target.y + size * 0.24, size * 0.3, size * 0.16, 0, 0, TAU);
        ctx.stroke();
        ctx.restore();
      }
      drawForeman(ctx, foremanScreen, size, time, foreman, {
        selected: options.foremanSelected,
        hint: !options.foremanSelected && game.elapsed < 26 && foreman.state === "idle",
      });
      if (options.foremanSelected && foreman.state !== "down") {
        ctx.save();
        ctx.translate(foremanScreen.x, foremanScreen.y - size * 0.98);
        for (const side of [-1, 1]) {
          ctx.fillStyle = "rgba(54, 37, 22, .76)";
          ctx.beginPath();
          ctx.arc(side * size * 0.17, 0, size * 0.115, 0, TAU);
          ctx.fill();
          ctx.strokeStyle = side < 0 ? "rgba(240, 196, 108, .75)" : "rgba(240, 120, 82, .78)";
          ctx.lineWidth = 1.2;
          ctx.stroke();
          if (side < 0) {
            ctx.fillStyle = "#edc475";
            ctx.beginPath();
            for (let index = 0; index < 6; index += 1) {
              const angle = -Math.PI / 2 + index * (TAU / 6);
              const x = side * size * 0.17 + Math.cos(angle) * size * 0.052;
              const y = Math.sin(angle) * size * 0.052;
              if (index === 0) ctx.moveTo(x, y);
              else ctx.lineTo(x, y);
            }
            ctx.closePath();
            ctx.fill();
          } else {
            ctx.strokeStyle = "#f08b62";
            ctx.lineWidth = 1.2;
            ctx.beginPath();
            ctx.arc(side * size * 0.17, 0, size * 0.048, 0, TAU);
            ctx.stroke();
            ctx.beginPath();
            ctx.moveTo(side * size * 0.17 - size * 0.075, 0);
            ctx.lineTo(side * size * 0.17 + size * 0.075, 0);
            ctx.moveTo(side * size * 0.17, -size * 0.075);
            ctx.lineTo(side * size * 0.17, size * 0.075);
            ctx.stroke();
          }
        }
        ctx.restore();
      }
    }

    for (const unit of game.units) {
      const screen = this.worldToScreen(unit.aq, unit.ar);
      if (screen.x < -size || screen.x > width + size || screen.y < -size || screen.y > height + size) continue;
      let drawScreen = screen;
      if (Math.hypot(screen.x - nestScreen.x, screen.y - nestScreen.y) < size * 0.55) {
        const angle = -Math.PI / 2 + (unit.id % 4) * (Math.PI / 2) + 0.38;
        drawScreen = {
          x: nestScreen.x + Math.cos(angle) * size * 0.8,
          y: nestScreen.y + Math.sin(angle) * size * 0.44 + size * 0.2,
        };
      }
      let heading = unit.renderHeading;
      const next = unit.path && unit.path[unit.segment + 1];
      if (next) {
        const a = hexToPixel(unit.aq, unit.ar, size);
        const b = hexToPixel(next.q, next.r, size);
        const target = Math.atan2(b.y - a.y, b.x - a.x);
        let delta = target - (heading || 0);
        while (delta > Math.PI) delta -= TAU;
        while (delta < -Math.PI) delta += TAU;
        heading = (heading || 0) + delta * 0.22;
        unit.renderHeading = heading;
      }
      drawScavenger(ctx, drawScreen, size, time, unit);
    }

    for (const enemy of game.enemies) {
      const screen = this.worldToScreen(enemy.aq, enemy.ar);
      if (screen.x < -size || screen.x > width + size || screen.y < -size || screen.y > height + size) continue;
      let drawScreen = screen;
      for (const enemyNest of game.enemyNests) {
        const nestPoint = this.worldToScreen(enemyNest.q, enemyNest.r);
        if (Math.hypot(screen.x - nestPoint.x, screen.y - nestPoint.y) < size * 0.55) {
          const angle = -Math.PI / 2 + (enemy.id % 4) * (Math.PI / 2) + 0.3;
          drawScreen = {
            x: nestPoint.x + Math.cos(angle) * size * 0.68,
            y: nestPoint.y + Math.sin(angle) * size * 0.42 + size * 0.18,
          };
          break;
        }
      }
      let heading = enemy.renderHeading;
      const next = enemy.path && enemy.path[enemy.segment + 1];
      if (next) {
        const a = hexToPixel(enemy.aq, enemy.ar, size);
        const b = hexToPixel(next.q, next.r, size);
        const target = Math.atan2(b.y - a.y, b.x - a.x);
        let delta = target - (heading || 0);
        while (delta > Math.PI) delta -= TAU;
        while (delta < -Math.PI) delta += TAU;
        heading = (heading || 0) + delta * 0.24;
        enemy.renderHeading = heading;
      }
      if (enemy.state === "burrowing") {
        drawBurrowerMound(ctx, drawScreen, size, time, enemy);
        const target = this.worldToScreen(enemy.burrowToQ, enemy.burrowToR);
        ctx.save();
        ctx.strokeStyle = `rgba(235, 105, 70, ${0.3 + Math.sin(time * 5) * 0.12})`;
        ctx.lineWidth = 1.4;
        ctx.setLineDash([3, 7]);
        ctx.beginPath();
        ctx.arc(target.x, target.y, size * 0.6, 0, TAU);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.fillStyle = `rgba(235, 103, 70, ${0.55 + Math.sin(time * 6) * 0.2})`;
        ctx.beginPath();
        ctx.moveTo(target.x, target.y - size * 0.78);
        ctx.lineTo(target.x - size * 0.1, target.y - size * 0.94);
        ctx.lineTo(target.x + size * 0.1, target.y - size * 0.94);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      } else {
        drawLouse(ctx, drawScreen, size, time, enemy, heading || 0);
      }
      if (enemy.state === "winding") {
        let targetScreen = null;
        if (enemy.targetType === "beacon") {
          const target = game.beacons.find((entry) => entry.id === enemy.targetId);
          if (target) targetScreen = this.worldToScreen(target.q, target.r);
        } else if (enemy.targetType === "turret") {
          const target = game.turrets.find((entry) => entry.id === enemy.targetId);
          if (target) targetScreen = this.worldToScreen(target.q, target.r);
        } else if (enemy.targetType === "guard") {
          const target = game.guards.find((entry) => entry.id === enemy.targetId);
          if (target) targetScreen = this.worldToScreen(target.aq, target.ar);
        } else if (enemy.targetType === "support") {
          const target = game.support.find((entry) => entry.id === enemy.targetId);
          if (target) targetScreen = this.worldToScreen(target.q, target.r);
        } else if (enemy.targetType === "nest") {
          targetScreen = nestScreen;
        }
        if (targetScreen) {
          ctx.save();
          ctx.strokeStyle = "rgba(190, 226, 107, .45)";
          ctx.lineWidth = 1;
          ctx.setLineDash([2, 6]);
          ctx.beginPath();
          ctx.moveTo(drawScreen.x, drawScreen.y);
          ctx.lineTo(targetScreen.x, targetScreen.y);
          ctx.stroke();
          ctx.restore();
        }
      }
    }

    for (const wasp of game.wasps) {
      const screen = this.worldToScreen(wasp.aq, wasp.ar);
      if (screen.x < -size || screen.x > width + size || screen.y < -size || screen.y > height + size) continue;
      drawWasp(ctx, screen, size, time, wasp);
    }

    if (game.combatFocus) {
      const target = game.combatFocus.type === "enemy"
        ? game.enemies.find((enemy) => enemy.id === game.combatFocus.id)
        : game.enemyNests.find((nest) => nest.id === game.combatFocus.id);
      if (target) {
        const point = game.combatFocus.type === "enemy"
          ? this.worldToScreen(target.aq, target.ar)
          : this.worldToScreen(target.q, target.r);
        drawCombatFocus(
          ctx,
          point,
          size,
          time,
          game.combatFocus.remaining,
          game.combatFocus.type,
        );
      }
    }

    for (const projectile of game.projectiles) {
      const progress = clamp(projectile.time / projectile.duration, 0, 1);
      const from = this.worldToScreen(projectile.fromQ, projectile.fromR);
      const to = this.worldToScreen(projectile.q, projectile.r);
      const x = from.x + (to.x - from.x) * progress;
      const y = from.y + (to.y - from.y) * progress - Math.sin(progress * Math.PI) * size * 0.3;
      ctx.save();
      const glow = ctx.createRadialGradient(x, y, 0, x, y, size * 0.18);
      glow.addColorStop(0, "rgba(222, 255, 135, .95)");
      glow.addColorStop(0.45, "rgba(155, 202, 78, .7)");
      glow.addColorStop(1, "rgba(120, 168, 58, 0)");
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(x, y, size * 0.18, 0, TAU);
      ctx.fill();
      ctx.fillStyle = "#d4ef7c";
      ctx.beginPath();
      ctx.arc(x, y, size * 0.045, 0, TAU);
      ctx.fill();
      ctx.restore();
    }

    if (options.tool === "turret") {
      for (const turret of game.turrets) {
        drawTurretRange(ctx, this.worldToScreen(turret.q, turret.r), size, time);
      }
    }
    if (options.tool === "turret" && selected && game.world.get(selected.q, selected.r)?.revealed) {
      const preview = this.worldToScreen(selected.q, selected.r);
      drawTurretRange(ctx, preview, size, time);
      drawTurret(
        ctx,
        preview,
        size,
        time,
        { hp: 3, maxHp: 3 },
        -Math.PI / 2 + Math.sin(time * 1.4) * 0.3,
        false,
        true,
      );
    }
    if (options.selectedSupport) {
      if (options.selectedSupport === "core") {
        ctx.save();
        ctx.translate(nestScreen.x, nestScreen.y);
        ctx.strokeStyle = "rgba(255, 220, 151, .66)";
        ctx.lineWidth = 2;
        ctx.setLineDash([size * 0.09, size * 0.12]);
        ctx.lineDashOffset = -time * size * 0.12;
        ctx.beginPath();
        ctx.arc(0, size * 0.12, size * 1.02, 0, TAU);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.strokeStyle = "rgba(151, 233, 204, .55)";
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.arc(0, size * 0.12, size * 0.86, 0, TAU);
        ctx.stroke();
        for (let index = 0; index < 3; index += 1) {
          const angle = time * 0.32 + index * (TAU / 3);
          const x = Math.cos(angle) * size * 0.96;
          const y = size * 0.12 + Math.sin(angle) * size * 0.62;
          ctx.fillStyle = "rgba(241, 207, 135, .72)";
          ctx.fillRect(x - size * 0.055, y - size * 0.02, size * 0.11, size * 0.04);
        }
        ctx.restore();
        drawTapPulse(ctx, nestScreen.x, nestScreen.y + size * 0.25, time, size * 0.72);
      } else if (selected && game.world.get(selected.q, selected.r)?.revealed) {
        const preview = this.worldToScreen(selected.q, selected.r);
        drawSupportRange(ctx, preview, size, time, options.supportRange, options.selectedSupport);
        drawSupport(
          ctx,
          preview,
          size,
          time,
          { kind: options.selectedSupport, id: 0, hp: 1, maxHp: 1, shield: 0 },
          true,
        );
        const pulse = (Math.sin(time * 3.2) + 1) / 2;
        ctx.save();
        ctx.strokeStyle = `rgba(178, 238, 211, ${0.3 + pulse * 0.35})`;
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.arc(preview.x, preview.y + size * 0.18, size * (0.4 + pulse * 0.08), 0, TAU);
        ctx.stroke();
        ctx.restore();
      }
    }

    for (const probe of game.probes) drawMoth(ctx, nestScreen, this.worldToScreen(probe.q, probe.r), clamp(probe.time / probe.duration, 0, 1), size);
    for (const fx of game.fx) {
      const extra =
        fx.type === "shot"
          ? { from: this.worldToScreen(fx.q, fx.r), to: this.worldToScreen(fx.toQ, fx.toR) }
          : null;
      drawFx(ctx, fx, this.worldToScreen(fx.q, fx.r), size, extra);
    }
    drawWeatherOverlay(ctx, options.weather, time, width, height, size, this.quality, this.reducedMotion);

    if (game.tutorial === "placeBeacon" && game.beacons.length === 0) {
      const ghost = this.worldToScreen(1, -1);
      drawBeacon(ctx, ghost, size, time, true, true);
      drawTapPulse(ctx, ghost.x, ghost.y + size * 0.35, time, size);
      ctx.save();
      ctx.globalAlpha = 0.32;
      ctx.strokeStyle = "#f8d897";
      ctx.lineWidth = 1.5;
      ctx.setLineDash([4, 7]);
      ctx.beginPath();
      ctx.arc(ghost.x, ghost.y, size * 0.55, 0, TAU);
      ctx.stroke();
      ctx.restore();
    } else if (game.tutorial === "waitHarvest") {
      drawTapPulse(ctx, nestScreen.x, nestScreen.y + size * 0.4, time, size * 0.8);
    } else if (game.tutorial === "revealFog") {
      const frontier = game.world.fogFrontier();
      if (frontier[0]) {
        const point = this.worldToScreen(frontier[0].q, frontier[0].r);
        drawTapPulse(ctx, point.x, point.y, time, size * 0.58);
      }
    }

    const vignette = ctx.createRadialGradient(width / 2, height * 0.44, Math.min(width, height) * 0.25, width / 2, height * 0.44, Math.max(width, height) * 0.82);
    vignette.addColorStop(0, "rgba(28, 18, 11, 0)");
    vignette.addColorStop(1, "rgba(28, 18, 11, .34)");
    ctx.fillStyle = vignette;
    ctx.fillRect(0, 0, width, height);
  }
}
