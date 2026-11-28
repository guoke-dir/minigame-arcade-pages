import { MAX_TIDE, SPECIES, elevationAt } from "./engine.js";

export const CHART = {
  width: 360,
  height: 178,
  left: 28,
  right: 14,
  top: 14,
  bottom: 34,
  plotBottom: 144,
  step: 26,
};

export function chartX(day) {
  const width = CHART.width - CHART.left - CHART.right;
  return CHART.left + ((day + 0.5) * width) / 6;
}

export function chartY(tide) {
  return CHART.plotBottom - tide * CHART.step;
}

export function tideFromChartY(y) {
  return Math.max(0, Math.min(MAX_TIDE, Math.round((CHART.plotBottom - y) / CHART.step)));
}

const GLYPHS = {
  barnacle: `
    <path d="M8 31h24" class="brush" />
    <path d="M12 30l4-13 5 13Z" class="soft" />
    <path d="M17 17l2 13M19.5 17l-1.5 13" class="detail" />
    <path d="M21 31l5-9 4 9Z" class="soft" />
    <path d="M25 22l1 9" class="detail" />
    <path d="M5 30l5-8 4 8Z" class="soft" />
  `,
  anemone: `
    <path d="M10 32c2-5 5-7 10-7s8 2 10 7Z" class="soft" />
    <path d="M20 26V15M20 20c-4 0-7-3-8-7M20 18c4-1 6-4 7-8M20 23c-5 1-8-1-10-4M20 22c5 0 8-2 9-6" class="brush" />
    <circle cx="12" cy="8" r="1.7" class="dot" />
    <circle cx="27" cy="9" r="1.7" class="dot" />
    <circle cx="9" cy="19" r="1.5" class="dot" />
    <circle cx="30" cy="15" r="1.5" class="dot" />
  `,
  limpet: `
    <path d="M7 30c2-11 8-18 13-18s11 7 13 18Z" class="soft" />
    <path d="M20 12v18M15 15l-4 15M25 15l4 15M10 23h20" class="detail" />
    <path d="M5 31h30" class="brush" />
  `,
  starfish: `
    <path d="M20 5l4.1 9.9L34 16.5l-7.6 6.8 2.2 10.1L20 28l-8.6 5.4 2.2-10.1L6 16.5l9.9-1.6Z" class="soft" />
    <circle cx="20" cy="19" r="2.4" class="dot" />
    <path d="M16 12h8M14 24l3-3M26 24l-3-3" class="detail" />
  `,
  hermit: `
    <path d="M13 30c5 3 13 3 18-1l3 3H11Z" class="brush" />
    <path d="M15 25c-2-10 5-17 13-14 6 2 7 9 2 12-4 3-9 1-9-3 0-3 3-5 6-3" class="soft" />
    <path d="M14 28l-5 3M17 29l-4 4M25 31h-2M8 29h4" class="brush" />
    <circle cx="12" cy="26" r="1.1" class="dot" />
  `,
  isopod: `
    <path d="M10 22c1-8 6-13 12-13s11 5 12 13c0 7-5 10-12 10s-12-3-12-10Z" class="soft" />
    <path d="M16 10v20M20 9v22M24 10v20M11 21h18" class="detail" />
    <path d="M14 10C9 5 7 6 5 3M26 10c5-5 7-4 9-7" class="brush" />
    <circle cx="9" cy="25" r="1.1" class="dot" />
  `,
  wrack: `
    <path d="M20 35c-2-8-1-15 1-22 2-6 1-10-2-12" class="brush" />
    <path d="M20 17c-5-1-8-4-9-8 5 0 9 2 10 6M22 23c6 0 10-3 12-7-6 0-11 2-12 6M19 28c-5 0-8-2-10-6 5 0 9 1 11 5" class="soft" />
    <path d="M20 34h8M17 31h7" class="detail" />
  `,
  urchin: `
    <circle cx="20" cy="20" r="9" class="soft" />
    <path d="M20 4v5M20 31v5M4 20h5M31 20h5M9 9l4 4M27 27l4 4M31 9l-4 4M13 27l-4 4M14 6l2 5M26 6l-2 5M6 14l5 2M29 26l-5-2" class="brush" />
    <circle cx="17" cy="19" r="1.2" class="dot" />
    <circle cx="23" cy="19" r="1.2" class="dot" />
  `,
  winkle: `
    <path d="M9 29c0-11 7-19 17-18 8 1 11 9 7 14-3 4-9 4-11 0-2-3 1-7 4-5" class="soft" />
    <path d="M8 30h26" class="brush" />
    <path d="M20 18c3-1 5 1 5 4M19 20c-2-4 1-8 5-8" class="detail" />
  `,
  goby: `
    <path d="M7 21c7-8 18-8 25 0-7 8-18 8-25 0Z" class="soft" />
    <path d="M32 21l4-6v12Z" class="soft" />
    <path d="M16 14c1-4-1-6-4-8M16 28c1 4-1 6-4 8M14 21h8" class="brush" />
    <circle cx="11" cy="19" r="1.2" class="dot" />
    <path d="M19 17c2 2 2 6 0 8" class="detail" />
  `,
};

export function speciesGlyph(speciesId) {
  return GLYPHS[speciesId] || GLYPHS.barnacle;
}

export function speciesIcon(speciesId, className = "") {
  const species = SPECIES[speciesId] || SPECIES.barnacle;
  return `<svg class="species-icon tone-${species.tone} ${className}" viewBox="0 0 40 40" aria-hidden="true">
    ${speciesGlyph(speciesId)}
  </svg>`;
}

function smoothPath(points) {
  if (!points.length) return "";
  let path = `M${points[0].x.toFixed(1)} ${points[0].y.toFixed(1)}`;
  for (let index = 1; index < points.length; index += 1) {
    const previous = points[index - 1];
    const point = points[index];
    const midX = (previous.x + point.x) / 2;
    path += ` C${midX.toFixed(1)} ${previous.y.toFixed(1)} ${midX.toFixed(1)} ${point.y.toFixed(1)} ${point.x.toFixed(1)} ${point.y.toFixed(1)}`;
  }
  return path;
}

export function chartSvg(plan, selectedDay, revealDay = -1, locked = []) {
  const points = plan.map((tide, day) => ({ x: chartX(day), y: chartY(tide), tide, day }));
  const line = smoothPath(points);
  const area = `${line} L${points[points.length - 1].x.toFixed(1)} ${CHART.plotBottom} L${points[0].x.toFixed(1)} ${CHART.plotBottom} Z`;
  const selectedX = chartX(selectedDay);
  const grid = Array.from({ length: MAX_TIDE + 1 }, (_, tide) => {
    const y = chartY(tide);
    return `<g class="chart-grid">
      <line x1="${CHART.left}" y1="${y}" x2="${CHART.width - CHART.right}" y2="${y}" />
      <text x="${CHART.left - 7}" y="${y + 2.7}" text-anchor="end">${tide}</text>
    </g>`;
  }).join("");
  const dayGrid = plan.map((_, day) => {
    const x = chartX(day);
    return `<line class="day-grid" x1="${x}" y1="${CHART.top}" x2="${x}" y2="${CHART.plotBottom}" />`;
  }).join("");
  const labels = ["一", "二", "三", "四", "五", "六"].map((label, day) => {
    const x = chartX(day);
    const active = day === selectedDay ? "is-active" : "";
    return `<text class="day-label ${active}" x="${x}" y="166" text-anchor="middle">${label}</text>`;
  }).join("");
  const handles = points.map((point) => {
    const active = point.day === selectedDay ? "is-active" : "";
    const future = revealDay >= 0 && point.day > revealDay ? "is-future" : "";
    const pinned = locked[point.day] !== undefined && locked[point.day] !== null;
    const pinnedClass = pinned ? "is-locked" : "";
    const pin = pinned
      ? `<circle class="handle-pin" cx="${point.x}" cy="${point.y - 10}" r="2.2" />`
      : "";
    return `<g class="tide-handle ${active} ${future} ${pinnedClass}" data-day="${point.day}">
      <circle class="handle-hit" cx="${point.x}" cy="${point.y}" r="18" />
      <circle class="handle-ring" cx="${point.x}" cy="${point.y}" r="${point.day === selectedDay ? 6.6 : 4.8}" />
      <circle class="handle-dot" cx="${point.x}" cy="${point.y}" r="${point.day === selectedDay ? 2.3 : 1.5}" />
      ${pin}
      <title>第${point.day + 1}日，潮位 ${point.tide}${pinned ? "，风暴日固定" : ""}</title>
    </g>`;
  }).join("");
  const pinnedDays = locked
    .map((tide, day) => (tide === undefined || tide === null ? null : day + 1))
    .filter(Boolean);
  const lockLabel = pinnedDays.length ? `，第${pinnedDays.join("、")}日固定` : "";

  return `<svg class="chart-svg" viewBox="0 0 ${CHART.width} ${CHART.height}" role="img" aria-label="六日潮汐图，第${selectedDay + 1}日潮位${plan[selectedDay]}${lockLabel}">
    <defs>
      <linearGradient id="tide-area" x1="0" x2="0" y1="0" y2="1">
        <stop offset="0%" stop-color="var(--water)" stop-opacity="0.33"/>
        <stop offset="100%" stop-color="var(--water)" stop-opacity="0.03"/>
      </linearGradient>
      <filter id="soft-glow" x="-40%" y="-40%" width="180%" height="180%">
        <feGaussianBlur stdDeviation="2.2" result="blur"/>
        <feMerge><feMergeNode in="blur"/><feMergeNode in="SourceGraphic"/></feMerge>
      </filter>
    </defs>
    <rect class="chart-bg" x="0" y="0" width="${CHART.width}" height="${CHART.height}" rx="16"/>
    <rect class="selected-band" x="${selectedX - 20}" y="${CHART.top - 2}" width="40" height="${CHART.plotBottom - CHART.top + 4}" rx="12"/>
    ${dayGrid}
    ${grid}
    <path class="tide-area" d="${area}" />
    <path class="tide-line-shadow" d="${line}" />
    <path class="tide-line" d="${line}" />
    ${handles}
    <line class="selected-line" x1="${selectedX}" y1="${CHART.top}" x2="${selectedX}" y2="${CHART.plotBottom}" />
    ${labels}
    <text class="chart-axis-note" x="${CHART.width - CHART.right}" y="166" text-anchor="end">六日</text>
  </svg>`;
}

function wavePath(top, phase) {
  const segments = 24;
  let path = `M-40 ${top.toFixed(1)}`;
  for (let index = 1; index <= segments; index += 1) {
    const x = -40 + (480 * index) / segments;
    const y = top + Math.sin(index * 0.75 + phase) * 1.4;
    path += ` L${x.toFixed(1)} ${y.toFixed(1)}`;
  }
  path += " L440 140 L-40 140 Z";
  return path;
}

function sceneX(count, index) {
  if (count <= 1) return 180;
  return 44 + (index * 272) / (count - 1);
}

function sceneY(elevation) {
  return 114 - elevation * 19;
}

export function sceneSvg(level, evaluation, previewTide, day, revealDay = -1, phase = 0) {
  const waterTop = 120 - previewTide * 19;
  const sceneDay = revealDay >= 0 ? Math.min(revealDay, 5) : day;
  const paired = new Set();
  const bonds = [];
  level.habitats.forEach((habitat, index) => {
    if (!habitat.bond) return;
    const partner = level.habitats.findIndex((entry) => entry.species === habitat.bond.with);
    if (partner < 0) return;
    const key = [index, partner].sort((a, b) => a - b).join("-");
    if (paired.has(key)) return;
    paired.add(key);
    const ax = sceneX(level.habitats.length, index);
    const bx = sceneX(level.habitats.length, partner);
    const ay = sceneY(elevationAt(level.habitats[index], sceneDay)) - 2;
    const by = sceneY(elevationAt(level.habitats[partner], sceneDay)) - 2;
    const control = Math.max(ay, by) + 15;
    const label =
      habitat.bond.minTogether !== undefined
        ? `同湿≥${habitat.bond.minTogether}`
        : `同湿≤${habitat.bond.maxTogether}`;
    bonds.push(`<g class="bond-line">
      <path d="M${ax} ${ay} Q${(ax + bx) / 2} ${control} ${bx} ${by}" />
      <text x="${(ax + bx) / 2}" y="${control + 5}" text-anchor="middle">${label}</text>
    </g>`);
  });

  const inhabitants = level.habitats.map((habitat, index) => {
    const x = sceneX(level.habitats.length, index);
    const elevation = elevationAt(habitat, sceneDay);
    const y = sceneY(elevation);
    const state = evaluation.habitats[index];
    const wet = revealDay >= 0 ? state.wet[Math.min(revealDay, 5)] : state.wet[day];
    const status = state.alive ? (state.thriving ? "thriving" : "alive") : "warning";
    const bob = wet ? Math.sin(phase + index * 1.3) * 1.2 : 0;
    const migration = habitat.migrations?.[0];
    const migrated = migration && sceneDay >= migration.day;
    const migrationMark = migration
      ? `<g class="migration-mark ${migrated ? "is-migrated" : ""}">
          <path d="M-24 8h8M-21 5l-3 3 3 3" />
          <text x="-28" y="11" text-anchor="end">${migration.elevation > habitat.elevation ? "↑" : "↓"}</text>
        </g>`
      : "";
    const retention = habitat.retention
      ? `<g class="retention-badge"><circle cx="${x + 13}" cy="${y - 15}" r="6"/><text x="${x + 13}" y="${y - 12.8}" text-anchor="middle">${habitat.retention}</text></g>`
      : "";
    return `<g class="scene-creature ${wet ? "is-wet" : "is-dry"} status-${status}" transform="translate(${x} ${y + bob})">
      <ellipse class="niche" cx="0" cy="12" rx="19" ry="5" />
      <g transform="translate(-14 -14) scale(0.7)" class="scene-glyph">${speciesGlyph(habitat.species)}</g>
      <g class="elevation-tag"><rect x="-8" y="16" width="16" height="9" rx="4"/><text x="0" y="22.7" text-anchor="middle">${elevation}</text></g>
      ${retention}
      ${migrationMark}
    </g>`;
  }).join("");

  return `<svg class="scene-svg" viewBox="0 0 360 140" role="img" aria-label="岩池断面，当前潮位 ${previewTide.toFixed(1)}">
    <defs>
      <linearGradient id="scene-water" x1="0" x2="0" y1="0" y2="1">
        <stop offset="0%" stop-color="var(--water-bright)" stop-opacity="0.82"/>
        <stop offset="100%" stop-color="var(--water-deep)" stop-opacity="0.92"/>
      </linearGradient>
      <linearGradient id="scene-sky" x1="0" x2="0" y1="0" y2="1">
        <stop offset="0%" stop-color="var(--sky-top)"/>
        <stop offset="100%" stop-color="var(--sky-bottom)"/>
      </linearGradient>
      <linearGradient id="rock-face" x1="0" x2="1" y1="0" y2="1">
        <stop offset="0%" stop-color="var(--rock-light)"/>
        <stop offset="100%" stop-color="var(--rock-dark)"/>
      </linearGradient>
    </defs>
    <rect x="0" y="0" width="360" height="140" rx="16" fill="url(#scene-sky)"/>
    <circle class="scene-moon" cx="310" cy="24" r="9" />
    <path class="far-rock" d="M0 63l34-16 26 13 34-30 35 24 31-12 29 20 31-30 42 33 36-18 30 13 32-17v97H0Z"/>
    <path class="rock-back" d="M0 92l28-8 27 5 31-21 30 17 27-8 29 15 32-19 31 13 30-10 30 14 30-8 25 7v41H0Z"/>
    <g class="water-group">
      <path class="water-fill" d="${wavePath(waterTop, phase * 0.55)}" fill="url(#scene-water)" />
      <path class="water-surface" d="${wavePath(waterTop, phase * 0.55)}" />
      <path class="water-glint" d="M18 ${waterTop + 8}q28-7 55 0t55 0t55 0t55 0t55 0t55 0" />
      <path class="water-glint second" d="M8 ${waterTop + 20}q22-5 45 0t45 0t45 0t45 0t45 0t45 0t45 0" />
    </g>
    <path class="rock-front" d="M0 125c18-3 31-8 47-5l28 9 24-4 36 7 26-7 37 4 29-8 34 7 31-5 31 7 37-3v13H0Z"/>
    ${bonds.join("")}
    ${inhabitants}
    <g class="water-label"><rect x="312" y="105" width="37" height="16" rx="8"/><text x="330.5" y="116" text-anchor="middle">潮位 ${previewTide.toFixed(0)}</text></g>
  </svg>`;
}

export function uiIcon(name) {
  const icons = {
    back: `<path d="M15 5l-7 7 7 7M8 12h12"/>`,
    sound: `<path d="M5 10v4h3l4 4V6L8 10H5Z"/><path d="M15 9c1.7 1.5 1.7 4.5 0 6M18 6c3.5 3 3.5 9 0 12"/>`,
    mute: `<path d="M5 10v4h3l4 4V6L8 10H5Z"/><path d="M15 9l5 6M20 9l-5 6"/>`,
    reset: `<path d="M5 8V4m0 0h4M5 4l4 4"/><path d="M6.2 9.8A7 7 0 1 1 6.2 15"/>`,
    undo: `<path d="M9 7 4 12l5 5"/><path d="M5 12h7a6 6 0 0 1 6 6"/>`,
    hint: `<path d="M12 3a6 6 0 0 0-3.8 10.6c.8.7 1.3 1.5 1.3 2.4h5c0-.9.5-1.7 1.3-2.4A6 6 0 0 0 12 3Z"/><path d="M9.5 19h5M10.3 21h3.4"/>`,
    play: `<path d="M8 5l11 7-11 7Z"/>`,
    book: `<path d="M4 5.5C7 4 9.8 4.4 12 6c2.2-1.6 5-2 8-.5v13c-3-1.5-5.8-1.1-8 .5-2.2-1.6-5-2-8-.5Z"/><path d="M12 6v13"/>`,
    close: `<path d="M6 6l12 12M18 6L6 18"/>`,
    check: `<path d="M5 12l4.5 4.5L19 7"/>`,
    share: `<circle cx="6" cy="12" r="2.4"/><circle cx="18" cy="6" r="2.4"/><circle cx="18" cy="18" r="2.4"/><path d="M8.2 11l7.6-4M8.2 13l7.6 4"/>`,
  };
  return `<svg viewBox="0 0 24 24" aria-hidden="true">${icons[name] || ""}</svg>`;
}
