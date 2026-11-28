/**
 * Canvas painting for 一羽. All shapes are original vector drawings.
 * World space is 100 x 160 and the canvas is laid out at 10:16.
 */

import { FOOT_REACH, FOOT_Y, GRAVITY, GROUND_Y } from "./engine.js";

const COLORS = {
  ink: "#071521",
  deep: "#0b2230",
  paper: "#f7e9cf",
  paperDim: "#cfbfa8",
  coral: "#ff6b4a",
  gold: "#ffc857",
  jade: "#62c7a1",
  plum: "#c48bd8",
  blue: "#7bb8d4",
};

const PALETTE = {
  coral: { body: "#ff6b4a", light: "#ffc1a1", dark: "#8e2d2d", glow: "rgba(255,107,74,.38)" },
  gold: { body: "#ffc857", light: "#fff0bb", dark: "#8c5b20", glow: "rgba(255,200,87,.4)" },
  jade: { body: "#62c7a1", light: "#caf5de", dark: "#246550", glow: "rgba(98,199,161,.34)" },
  plum: { body: "#c48bd8", light: "#f0d6f6", dark: "#5d386c", glow: "rgba(196,139,216,.34)" },
};

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

export function createArtState() {
  const stars = [];
  for (let index = 0; index < 46; index += 1) {
    const x = (index * 37.7) % 96 + 2;
    const y = 4 + ((index * 23.3) % 52);
    stars.push({ x, y, size: 0.18 + (index % 4) * 0.12, phase: index * 0.9 });
  }
  return {
    stars,
    particles: [],
    trail: [],
    shake: 0,
    flash: 0,
    kickAnim: 0,
    lastTime: 0,
    windLinePhase: 0,
  };
}

export function handleGameEvents(state, events) {
  for (const event of events) {
    if (event.type === "kick") {
      state.kickAnim = 1;
      state.flash = Math.max(state.flash, 0.18);
      burst(state, event.x, event.y, event.perfect ? COLORS.gold : COLORS.paper, event.perfect ? 16 : 8, 8);
    } else if (event.type === "perfect") {
      ring(state, event.x, event.y, COLORS.gold);
    } else if (event.type === "lantern") {
      const palette = PALETTE[event.color] ?? PALETTE.gold;
      state.flash = Math.max(state.flash, 0.32);
      state.shake = Math.max(state.shake, 0.25);
      burst(state, event.x, event.y, palette.light, 18, 10);
      ring(state, event.x, event.y, palette.light);
    } else if (event.type === "drop") {
      state.shake = Math.max(state.shake, 0.65);
      burst(state, event.x, 146, COLORS.blue, 18, 7);
    } else if (event.type === "obstacle") {
      burst(state, event.x, event.y, "#c49b68", 7, 5);
    }
  }
}

function burst(state, x, y, color, count, speed) {
  for (let index = 0; index < count; index += 1) {
    const angle = (Math.PI * 2 * index) / count + Math.random() * 0.6;
    const velocity = speed * (0.35 + Math.random() * 0.9);
    state.particles.push({
      x,
      y,
      vx: Math.cos(angle) * velocity,
      vy: Math.sin(angle) * velocity - 2,
      life: 0.55 + Math.random() * 0.6,
      maxLife: 1.15,
      size: 0.35 + Math.random() * 1.1,
      color,
    });
  }
}

function ring(state, x, y, color) {
  state.particles.push({
    ring: true,
    x,
    y,
    vx: 0,
    vy: 0,
    life: 0.55,
    maxLife: 0.55,
    size: 1.2,
    color,
  });
}

function updateState(state, game, dt) {
  state.windLinePhase += dt * (0.2 + Math.abs(game.wind) * 0.4);
  state.kickAnim = Math.max(0, state.kickAnim - dt * 3.8);
  state.shake = Math.max(0, state.shake - dt * 2.8);
  state.flash = Math.max(0, state.flash - dt * 1.8);

  for (const particle of state.particles) {
    particle.life -= dt;
    if (particle.ring) {
      particle.size += dt * 22;
      continue;
    }
    particle.vy += 8 * dt;
    particle.x += particle.vx * dt;
    particle.y += particle.vy * dt;
  }
  state.particles = state.particles.filter((particle) => particle.life > 0);

  if (game.status === "playing") {
    state.trail.push({ x: game.shuttle.x, y: game.shuttle.y, life: 0.45, maxLife: 0.45 });
    if (state.trail.length > 34) state.trail.shift();
  }
  for (const dot of state.trail) dot.life -= dt;
  state.trail = state.trail.filter((dot) => dot.life > 0);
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

function drawSky(ctx, game, state, w, h) {
  const gradient = ctx.createLinearGradient(0, 0, 0, h);
  gradient.addColorStop(0, "#06131e");
  gradient.addColorStop(0.42, "#102d3a");
  gradient.addColorStop(0.72, "#1b3a42");
  gradient.addColorStop(1, "#09202a");
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, w, h);

  const moonX = w * 0.79;
  const moonY = h * 0.13;
  const moonR = Math.min(w, h) * 0.075;
  const moonGlow = ctx.createRadialGradient(moonX, moonY, moonR * 0.2, moonX, moonY, moonR * 4.5);
  moonGlow.addColorStop(0, "rgba(255,240,194,.35)");
  moonGlow.addColorStop(0.4, "rgba(255,225,160,.08)");
  moonGlow.addColorStop(1, "rgba(255,225,160,0)");
  ctx.fillStyle = moonGlow;
  ctx.fillRect(moonX - moonR * 5, moonY - moonR * 5, moonR * 10, moonR * 10);
  ctx.fillStyle = "#f4e3b3";
  ctx.beginPath();
  ctx.arc(moonX, moonY, moonR, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "rgba(181,148,92,.16)";
  ctx.beginPath();
  ctx.arc(moonX - moonR * 0.28, moonY - moonR * 0.18, moonR * 0.22, 0, Math.PI * 2);
  ctx.arc(moonX + moonR * 0.3, moonY + moonR * 0.2, moonR * 0.15, 0, Math.PI * 2);
  ctx.fill();

  for (const star of state.stars) {
    const alpha = 0.2 + 0.4 * (0.5 + 0.5 * Math.sin(game.time * 1.2 + star.phase));
    ctx.fillStyle = `rgba(255,239,206,${alpha})`;
    ctx.beginPath();
    ctx.arc((star.x / 100) * w, (star.y / 160) * h, star.size * (w / 100), 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.save();
  ctx.fillStyle = "rgba(6,19,30,.55)";
  ctx.beginPath();
  ctx.moveTo(0, h * 0.41);
  ctx.bezierCurveTo(w * 0.14, h * 0.33, w * 0.27, h * 0.4, w * 0.42, h * 0.35);
  ctx.bezierCurveTo(w * 0.6, h * 0.29, w * 0.72, h * 0.4, w, h * 0.32);
  ctx.lineTo(w, h * 0.47);
  ctx.lineTo(0, h * 0.47);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  drawRooftops(ctx, w, h, game);
  drawBridge(ctx, w, h);
  drawMarket(ctx, w, h);
  drawCrowd(ctx, w, h, game);
}

function drawRooftops(ctx, w, h, game) {
  const horizon = h * 0.43;
  const roofs = [
    { x: -0.06, y: 0.43, w: 0.3, h: 0.16, windows: 4 },
    { x: 0.2, y: 0.4, w: 0.22, h: 0.19, windows: 3 },
    { x: 0.65, y: 0.41, w: 0.26, h: 0.16, windows: 5 },
    { x: 0.82, y: 0.37, w: 0.22, h: 0.2, windows: 3 },
  ];
  for (const house of roofs) {
    const x = house.x * w;
    const y = house.y * h;
    ctx.fillStyle = "#0a1c25";
    ctx.fillRect(x, y, house.w * w, house.h * h);
    ctx.beginPath();
    ctx.moveTo(x - w * 0.035, y);
    ctx.quadraticCurveTo(x + house.w * w * 0.5, y - h * 0.045, x + house.w * w + w * 0.035, y);
    ctx.quadraticCurveTo(x + house.w * w * 0.5, y + h * 0.014, x - w * 0.035, y);
    ctx.fillStyle = "#07161e";
    ctx.fill();
    for (let index = 0; index < house.windows; index += 1) {
      const wx = x + house.w * w * (0.12 + index * 0.2);
      const wy = y + house.h * h * 0.38;
      const glow = 0.28 + 0.2 * Math.sin(game.time * 0.8 + index + house.x * 4);
      ctx.fillStyle = `rgba(255,193,100,${glow})`;
      ctx.fillRect(wx, wy, w * 0.025, h * 0.025);
    }
  }
  ctx.fillStyle = "rgba(5,19,27,.45)";
  ctx.fillRect(0, horizon, w, h - horizon);
}

function drawBridge(ctx, w, h) {
  const bridgeY = h * 0.735;
  ctx.save();
  ctx.strokeStyle = "rgba(194,162,114,.34)";
  ctx.lineWidth = Math.max(1, w * 0.006);
  ctx.beginPath();
  ctx.moveTo(-w * 0.03, bridgeY);
  ctx.quadraticCurveTo(w * 0.5, bridgeY - h * 0.14, w * 1.03, bridgeY);
  ctx.stroke();
  ctx.strokeStyle = "rgba(194,162,114,.18)";
  ctx.lineWidth = Math.max(1, w * 0.003);
  ctx.beginPath();
  ctx.moveTo(-w * 0.03, bridgeY + h * 0.025);
  ctx.quadraticCurveTo(w * 0.5, bridgeY - h * 0.11, w * 1.03, bridgeY + h * 0.025);
  ctx.stroke();
  for (let index = 1; index < 8; index += 1) {
    const t = index / 8;
    const x = w * (-0.03 + t * 1.06);
    const y = bridgeY - h * 0.14 * 4 * t * (1 - t) * 0.5;
    ctx.fillStyle = "rgba(203,172,123,.22)";
    ctx.beginPath();
    ctx.arc(x, y, w * 0.006, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawMarket(ctx, w, h) {
  const baseY = h * 0.86;
  ctx.fillStyle = "#07141c";
  ctx.beginPath();
  ctx.moveTo(-w * 0.02, h);
  ctx.lineTo(-w * 0.02, baseY + h * 0.04);
  ctx.quadraticCurveTo(w * 0.12, baseY - h * 0.02, w * 0.25, baseY + h * 0.04);
  ctx.lineTo(w * 0.25, h);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(w * 0.76, h);
  ctx.lineTo(w * 0.76, baseY + h * 0.05);
  ctx.quadraticCurveTo(w * 0.89, baseY - h * 0.035, w * 1.02, baseY + h * 0.03);
  ctx.lineTo(w * 1.02, h);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = "rgba(255,190,92,.14)";
  for (let index = 0; index < 16; index += 1) {
    const x = (index * 19.7) % 100;
    const y = 119 + ((index * 13) % 18);
    ctx.beginPath();
    ctx.arc((x / 100) * w, (y / 160) * h, w * 0.007, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawCrowd(ctx, w, h, game) {
  ctx.save();
  ctx.fillStyle = "rgba(4,13,20,.86)";
  for (let index = 0; index < 12; index += 1) {
    const x = -1 + index * 9.4;
    const bob = Math.sin(game.time * 0.9 + index * 0.8) * 0.35;
    const y = 150 + (index % 3) * 2 + bob;
    ctx.beginPath();
    ctx.arc((x / 100) * w, (y / 160) * h, w * 0.014, 0, Math.PI * 2);
    ctx.fill();
    roundRect(
      ctx,
      (x / 100) * w - w * 0.017,
      (y / 160) * h + w * 0.009,
      w * 0.034,
      h * 0.035,
      w * 0.01,
    );
    ctx.fill();
  }
  ctx.restore();
}

function drawWind(ctx, game, w, h, state) {
  const strength = Math.abs(game.wind);
  if (strength < 0.035) return;
  const direction = Math.sign(game.wind);
  ctx.save();
  ctx.strokeStyle = `rgba(186,228,231,${0.08 + strength * 0.16})`;
  ctx.lineWidth = Math.max(0.7, w * 0.0022);
  for (let index = 0; index < 6; index += 1) {
    const baseY = 48 + index * 13 + Math.sin(state.windLinePhase + index) * 3;
    const startX = direction > 0 ? -8 + ((index * 17 + state.windLinePhase * 9) % 40) : 108 - ((index * 17 + state.windLinePhase * 9) % 40);
    const length = 20 + strength * 30;
    const y = (baseY / 160) * h;
    ctx.beginPath();
    ctx.moveTo((startX / 100) * w, y);
    ctx.quadraticCurveTo(
      ((startX + length * 0.5 * direction) / 100) * w,
      y - h * 0.015,
      ((startX + length * direction) / 100) * w,
      y,
    );
    ctx.stroke();
  }
  ctx.restore();
}

function drawLantern(ctx, lantern, w, h, game) {
  const palette = PALETTE[lantern.color] ?? PALETTE.gold;
  const x = (lantern.x / 100) * w;
  const y = (lantern.y / 160) * h;
  const radius = Math.max(10, (lantern.r / 100) * w);
  const lit = lantern.hit;
  const pulse = 0.94 + Math.sin(game.time * 2.1 + lantern.phase) * 0.04;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(pulse, pulse);
  const glow = ctx.createRadialGradient(0, 0, radius * 0.2, 0, 0, radius * (lit ? 3.7 : 2.5));
  glow.addColorStop(0, lit ? "rgba(255,247,205,.72)" : palette.glow);
  glow.addColorStop(1, "rgba(255,240,190,0)");
  ctx.fillStyle = glow;
  ctx.fillRect(-radius * 4, -radius * 4, radius * 8, radius * 8);

  ctx.fillStyle = "rgba(5,17,24,.65)";
  ctx.beginPath();
  ctx.ellipse(0, 0, radius * 0.8, radius * 1.02, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = lit ? palette.light : "rgba(220,189,141,.68)";
  ctx.lineWidth = Math.max(1, w * 0.0035);
  ctx.beginPath();
  ctx.ellipse(0, 0, radius * 0.87, radius * 1.08, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = lit ? palette.light : "rgba(26,38,43,.92)";
  ctx.beginPath();
  ctx.ellipse(0, 0, radius * 0.65, radius * 0.9, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = lit ? "rgba(255,250,225,.95)" : "rgba(255,212,143,.22)";
  ctx.beginPath();
  ctx.ellipse(0, radius * 0.05, radius * 0.26, radius * 0.52, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = lit ? "rgba(132,54,39,.34)" : "rgba(201,164,108,.22)";
  ctx.lineWidth = Math.max(0.8, w * 0.0018);
  for (let index = -2; index <= 2; index += 1) {
    ctx.beginPath();
    ctx.ellipse(0, 0, radius * 0.87, radius * 1.08, 0, Math.PI * 0.08 * index, Math.PI * 0.92);
    ctx.stroke();
  }
  ctx.fillStyle = lit ? "#5d342b" : "#25343a";
  ctx.fillRect(-radius * 0.22, -radius * 1.12, radius * 0.44, radius * 0.17);
  ctx.fillRect(-radius * 0.18, radius * 0.96, radius * 0.36, radius * 0.14);
  ctx.strokeStyle = lit ? palette.light : "rgba(184,145,92,.36)";
  ctx.lineWidth = Math.max(0.8, w * 0.002);
  ctx.beginPath();
  ctx.moveTo(0, radius * 1.1);
  ctx.quadraticCurveTo(radius * 0.28, radius * 1.55, 0, radius * 1.88);
  ctx.stroke();
  ctx.fillStyle = lit ? palette.light : palette.body;
  ctx.globalAlpha = lit ? 1 : 0.55;
  ctx.beginPath();
  ctx.arc(0, radius * 1.9, radius * 0.11, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawObstacle(ctx, obstacle, w, h) {
  const x = (obstacle.x / 100) * w;
  const y = (obstacle.y / 160) * h;
  const width = (obstacle.w / 100) * w;
  const height = (obstacle.h / 160) * h;
  ctx.save();
  ctx.globalAlpha = 0.38;
  if (obstacle.kind === "post") {
    ctx.fillStyle = "#2b1d1c";
    roundRect(ctx, x - width / 2, y - height / 2, width, height, width * 0.2);
    ctx.fill();
    ctx.fillStyle = "rgba(230,190,127,.2)";
    ctx.fillRect(x - width * 0.08, y - height * 0.43, width * 0.16, height * 0.86);
    ctx.restore();
    return;
  }
  ctx.fillStyle = obstacle.kind === "beam" ? "#251a1b" : "#7f2d2b";
  roundRect(ctx, x - width / 2, y - height / 2, width, height, height * 0.35);
  ctx.fill();
  const line = ctx.createLinearGradient(x - width / 2, y, x + width / 2, y);
  line.addColorStop(0, "rgba(255,214,138,.08)");
  line.addColorStop(0.38, "rgba(255,232,188,.48)");
  line.addColorStop(0.62, "rgba(255,232,188,.32)");
  line.addColorStop(1, "rgba(255,214,138,.05)");
  ctx.fillStyle = obstacle.kind === "beam" ? "rgba(134,97,65,.34)" : line;
  ctx.fillRect(x - width / 2 + width * 0.025, y - height * 0.14, width * 0.95, height * 0.28);
  if (obstacle.kind !== "beam") {
    ctx.strokeStyle = "rgba(255,216,154,.35)";
    ctx.lineWidth = Math.max(0.8, w * 0.0018);
    for (let index = 1; index < 8; index += 1) {
      const px = x - width / 2 + (width / 8) * index;
      ctx.beginPath();
      ctx.moveTo(px, y + height / 2);
      ctx.lineTo(px - width * 0.015, y + height / 2 + h * 0.012);
      ctx.stroke();
    }
  }
  ctx.restore();
}

function drawPlayer(ctx, game, state, w, h) {
  const x = (game.footX / 100) * w;
  const ground = (146 / 160) * h;
  const kick = state.kickAnim;
  ctx.save();
  ctx.fillStyle = "rgba(2,10,15,.4)";
  ctx.beginPath();
  ctx.ellipse(x, ground, w * 0.075, w * 0.018, 0, 0, Math.PI * 2);
  ctx.fill();

  const bodyY = ground - h * 0.065;
  ctx.fillStyle = "#07141c";
  roundRect(ctx, x - w * 0.035, bodyY, w * 0.07, h * 0.06, w * 0.025);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(x, bodyY - w * 0.018, w * 0.021, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = "#0a1a21";
  ctx.lineWidth = Math.max(3, w * 0.014);
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(x + w * 0.012, bodyY + h * 0.032);
  ctx.quadraticCurveTo(
    x + w * 0.018 + kick * w * 0.01,
    ground - h * 0.025 - kick * h * 0.045,
    x + w * 0.012 + kick * w * 0.035,
    ground - kick * h * 0.058,
  );
  ctx.stroke();
  ctx.fillStyle = "#f2c46d";
  ctx.save();
  ctx.translate(x + w * 0.012 + kick * w * 0.035, ground - kick * h * 0.058);
  ctx.rotate(-0.25 - kick * 0.35);
  roundRect(ctx, -w * 0.018, -w * 0.006, w * 0.05, w * 0.018, w * 0.008);
  ctx.fill();
  ctx.fillStyle = "rgba(255,236,189,.6)";
  ctx.fillRect(-w * 0.009, -w * 0.002, w * 0.028, w * 0.004);
  ctx.restore();

  ctx.fillStyle = "rgba(255,193,94,.7)";
  ctx.beginPath();
  ctx.arc(x - w * 0.02, bodyY + h * 0.013, w * 0.005, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawShuttle(ctx, game, state, w, h) {
  const shuttle = game.shuttle;
  const x = (shuttle.x / 100) * w;
  const y = (shuttle.y / 160) * h;
  const base = Math.max(5, w * 0.018);
  const angle = Math.atan2(shuttle.vy, shuttle.vx || 0.01);
  const kickable =
    game.status === "playing" &&
    Math.abs(shuttle.x - game.footX) <= FOOT_REACH &&
    shuttle.y >= FOOT_Y - 28 &&
    shuttle.y <= 143;
  ctx.save();
  ctx.translate(x, y);
  if (kickable) {
    const pulse = 0.55 + Math.sin(game.time * 7) * 0.2;
    ctx.strokeStyle = `rgba(255,200,87,${pulse})`;
    ctx.lineWidth = Math.max(1, w * 0.003);
    ctx.beginPath();
    ctx.arc(0, 0, base * 2.2, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.rotate(angle + Math.PI / 2);

  for (const dot of state.trail) {
    const alpha = clamp(dot.life / dot.maxLife, 0, 1) * 0.18;
    ctx.fillStyle = `rgba(255,226,158,${alpha})`;
    ctx.beginPath();
    ctx.arc(
      ((dot.x - shuttle.x) / 100) * w,
      ((dot.y - shuttle.y) / 160) * h,
      base * 0.34 * (0.4 + alpha * 2),
      0,
      Math.PI * 2,
    );
    ctx.fill();
  }
  ctx.shadowColor = "rgba(255,204,104,.7)";
  ctx.shadowBlur = w * 0.03;
  ctx.fillStyle = "#f8e9c7";
  for (let index = -2; index <= 2; index += 1) {
    ctx.save();
    ctx.rotate(index * 0.18);
    ctx.beginPath();
    ctx.moveTo(0, -base * 0.25);
    ctx.quadraticCurveTo(base * 0.55, -base * 2.2, base * 0.2, -base * 3.3);
    ctx.quadraticCurveTo(base * 0.02, -base * 2.3, 0, -base * 0.4);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = "rgba(162,97,66,.6)";
    ctx.lineWidth = Math.max(0.8, w * 0.0015);
    ctx.stroke();
    ctx.restore();
  }
  ctx.shadowBlur = 0;
  ctx.fillStyle = "#f2c46d";
  ctx.beginPath();
  ctx.arc(0, 0, base, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#87422f";
  ctx.beginPath();
  ctx.arc(0, 0, base * 0.55, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "rgba(255,245,207,.65)";
  ctx.beginPath();
  ctx.arc(-base * 0.2, -base * 0.23, base * 0.12, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawLandingMark(ctx, game, w, h) {
  const shuttle = game.shuttle;
  if (game.status !== "playing" || shuttle.vy <= 0) return;
  const disc = shuttle.vy * shuttle.vy + 2 * GRAVITY * (GROUND_Y - shuttle.y);
  if (disc < 0) return;
  const time = (-shuttle.vy + Math.sqrt(disc)) / GRAVITY;
  const x = shuttle.x + shuttle.vx * time;
  if (x < 2 || x > 98 || time < 0.08) return;
  const pulse = 0.14 + Math.sin(game.time * 4) * 0.05;
  ctx.save();
  ctx.strokeStyle = `rgba(247,233,207,${pulse})`;
  ctx.lineWidth = Math.max(0.8, w * 0.002);
  ctx.beginPath();
  ctx.ellipse((x / 100) * w, (GROUND_Y / 160) * h, w * 0.038, w * 0.011, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
}

function drawParticles(ctx, state, w, h) {
  for (const particle of state.particles) {
    const alpha = clamp(particle.life / particle.maxLife, 0, 1);
    const x = (particle.x / 100) * w;
    const y = (particle.y / 160) * h;
    ctx.save();
    ctx.globalAlpha = alpha;
    if (particle.ring) {
      ctx.strokeStyle = particle.color;
      ctx.lineWidth = Math.max(1, w * 0.003);
      ctx.beginPath();
      ctx.arc(x, y, (particle.size / 100) * w, 0, Math.PI * 2);
      ctx.stroke();
    } else {
      ctx.fillStyle = particle.color;
      ctx.beginPath();
      ctx.arc(x, y, Math.max(0.8, (particle.size / 100) * w), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }
}

function drawLanternStrings(ctx, game, w, h) {
  ctx.save();
  ctx.strokeStyle = "rgba(225,181,118,.18)";
  ctx.lineWidth = Math.max(0.8, w * 0.002);
  for (let row = 0; row < 2; row += 1) {
    const y = h * (0.36 + row * 0.16);
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.quadraticCurveTo(w * 0.5, y + h * 0.025, w, y);
    ctx.stroke();
    for (let index = 1; index < 8; index += 1) {
      const x = (w / 8) * index;
      ctx.fillStyle = "rgba(255,199,104,.18)";
      ctx.beginPath();
      ctx.arc(x, y + h * 0.006, w * 0.004, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();
}

export function drawScene(ctx, game, state, width, height, dt = 0.016) {
  const w = width;
  const h = height;
  const scale = Math.min(w / 100, h / 160);
  const offsetX = (w - 100 * scale) / 2;
  const offsetY = (h - 160 * scale) / 2;
  updateState(state, game, dt);

  ctx.save();
  ctx.clearRect(0, 0, w, h);
  ctx.translate(offsetX, offsetY);
  ctx.scale(scale, scale);
  const logicalW = 100;
  const logicalH = 160;
  const shake = state.shake;
  if (shake > 0) {
    ctx.translate((Math.random() - 0.5) * shake * 1.8, (Math.random() - 0.5) * shake * 1.8);
  }
  drawSky(ctx, game, state, logicalW, logicalH);
  drawLanternStrings(ctx, game, logicalW, logicalH);
  drawWind(ctx, game, logicalW, logicalH, state);
  drawLandingMark(ctx, game, logicalW, logicalH);
  for (const obstacle of game.obstacles ?? []) drawObstacle(ctx, obstacle, logicalW, logicalH);
  for (const lantern of game.lanterns) {
    drawLantern(
      ctx,
      { ...lantern, ...lanternPositionForDraw(lantern, game.time) },
      logicalW,
      logicalH,
      game,
    );
  }
  drawPlayer(ctx, game, state, logicalW, logicalH);
  drawShuttle(ctx, game, state, logicalW, logicalH);
  drawParticles(ctx, state, logicalW, logicalH);

  if (state.flash > 0) {
    ctx.fillStyle = `rgba(255,221,150,${state.flash * 0.22})`;
    ctx.fillRect(0, 0, logicalW, logicalH);
  }
  ctx.restore();

  const vignette = ctx.createRadialGradient(w / 2, h * 0.47, h * 0.12, w / 2, h * 0.5, h * 0.78);
  vignette.addColorStop(0, "rgba(0,0,0,0)");
  vignette.addColorStop(1, "rgba(1,8,13,.56)");
  ctx.fillStyle = vignette;
  ctx.fillRect(0, 0, w, h);
}

function lanternPositionForDraw(lantern, time) {
  if (!lantern.sway && !lantern.bob) return { x: lantern.x, y: lantern.y };
  const wave = Math.sin(time * lantern.speed + lantern.phase) * (lantern.sway || 0);
  const bob = Math.cos(time * lantern.speed * 0.72 + lantern.phase) * (lantern.bob || 0);
  return { x: lantern.x + wave, y: lantern.y + bob };
}

export { COLORS, PALETTE };
