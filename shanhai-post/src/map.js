import { NODES, ROUTES, STATIONS, TEAM_TYPES } from "./data.js?v=27";
import { isReachable, routeTravelDays } from "./engine.js?v=27";

const NS = "http://www.w3.org/2000/svg";
const WORLD = Object.freeze({ width: 1200, height: 1200 });
const HOME_CENTER = Object.freeze({ x: 600, y: 545 });
const MAX_SCALE = 4;
const NODE_MARKS = Object.freeze({
  gate: "驿",
  stone: "城",
  deer: "渡",
  snow: "岭",
  black: "沼",
  mist: "谷",
});
const EVENT_OFFSETS = {
  r1: [0, -52],
  r2: [-58, 18],
  r3: [0, 42],
  r4: [-62, -2],
  r5: [0, -55],
};

function treeClusterMarkup(x, y, scale = 1) {
  return `
    <g class="tree-cluster" transform="translate(${x} ${y}) scale(${scale})">
      <ellipse class="tree-shadow" cx="2" cy="11" rx="18" ry="5"/>
      <path class="tree-trunk" d="M-5 10 L-5 1 M7 10 L7 -2"/>
      <path class="tree-canopy" d="M-7 -15 L8 3 L2 1 L10 10 L-12 10 L-5 1 L-14 3 Z"/>
      <path class="tree-canopy light" d="M7 -17 L21 -1 L15 1 L22 9 L3 9 L8 1 L0 1 Z"/>
    </g>
  `;
}

function rockMarkup(x, y, scale = 1) {
  return `
    <g class="map-rock" transform="translate(${x} ${y}) scale(${scale})">
      <ellipse class="rock-shadow" cx="4" cy="7" rx="15" ry="5"/>
      <path class="rock-body" d="M-13 5 L-7 -7 L3 -11 L13 -3 L11 6 L-2 9 Z"/>
      <path class="rock-light" d="M-5 -6 L3 -9 L10 -3 L4 0 Z"/>
    </g>
  `;
}

function nodeShape(id) {
  if (id === "stone") {
    return `<path class="node-shape" d="M0 -48 L48 0 L0 48 L-48 0 Z"/>`;
  }
  if (id === "deer") {
    return `<path class="node-shape" d="M-50 -26 L50 -26 L58 0 L50 26 L-50 26 L-58 0 Z"/>`;
  }
  if (id === "snow") {
    return `<path class="node-shape" d="M0 -54 L48 -20 L34 44 L-34 44 L-48 -20 Z"/>`;
  }
  if (id === "mist") {
    return `<path class="node-shape" d="M-54 -28 L54 -28 L44 30 L-44 30 Z"/>`;
  }
  return `<circle class="node-shape" cx="0" cy="0" r="${id === "black" ? 46 : 48}"/>`;
}

function nodeLandmarkMarkup(id) {
  if (id === "gate") {
    return `
      <g class="node-landmark gate-landmark">
        <path class="gate-roof-shadow" d="M-39 -33 Q0 -58 39 -33 L30 -27 Q0 -46 -30 -27 Z"/>
        <path class="gate-roof" d="M-35 -35 Q0 -56 35 -35 L27 -30 Q0 -47 -27 -30 Z"/>
        <line class="gate-flagpole" x1="22" y1="-47" x2="22" y2="-74"/>
        <path class="gate-banner" d="M22 -73 L48 -66 L22 -58 Z"/>
      </g>
    `;
  }
  if (id === "stone") {
    return `
      <g class="node-landmark stone-landmark">
        <path class="city-tower" d="M-43 -34 L-28 -34 L-28 -9 L-43 -9 Z"/>
        <path class="city-tower dark" d="M28 -34 L43 -34 L43 -9 L28 -9 Z"/>
        <path class="city-crown" d="M-46 -34 L-43 -42 L-39 -34 L-35 -42 L-31 -34 L-27 -42 L-24 -34 Z"/>
        <path class="city-crown" d="M25 -34 L28 -42 L32 -34 L36 -42 L40 -34 L44 -42 L47 -34 Z"/>
      </g>
    `;
  }
  if (id === "deer") {
    return `
      <g class="node-landmark deer-landmark">
        <path class="water-ripple" d="M-68 15 Q-54 8 -40 15 Q-29 20 -18 14"/>
        <path class="water-ripple faint" d="M-59 24 Q-46 18 -33 24"/>
        <path class="ferry-boat" d="M31 11 L59 7 L52 21 L36 22 Z"/>
        <path class="ferry-sail" d="M45 5 L46 -18 L60 5 Z"/>
        <line class="ferry-mast" x1="45" y1="7" x2="45" y2="-20"/>
      </g>
    `;
  }
  if (id === "snow") {
    return `
      <g class="node-landmark snow-landmark">
        <path class="snow-cap-shadow" d="M-31 -32 L0 -61 L31 -32 L17 -28 L0 -44 L-17 -28 Z"/>
        <path class="snow-cap" d="M-27 -34 L0 -57 L27 -34 L16 -30 L0 -43 L-16 -30 Z"/>
        <path class="snow-streak" d="M-19 -27 L-8 -20 L0 -26 L9 -19 L18 -27"/>
      </g>
    `;
  }
  if (id === "black") {
    return `
      <g class="node-landmark marsh-landmark">
        <path class="marsh-pool" d="M-67 24 Q-44 14 -20 22 Q-36 36 -68 32 Z"/>
        <path class="marsh-pool faint" d="M37 18 Q58 12 72 20 Q55 32 33 27 Z"/>
        <path class="reeds" d="M-57 17 L-60 -8 M-52 18 L-49 -5 M-46 18 L-43 -2 M57 15 L55 -7 M64 15 L65 -4"/>
        <path class="plank-path" d="M-25 30 L5 24 L18 31 L-10 37 Z"/>
      </g>
    `;
  }
  return `
    <g class="node-landmark mist-landmark">
      <path class="mist-puff" d="M-64 3 Q-64 -12 -50 -12 Q-44 -24 -29 -17 Q-20 -20 -15 -10 Q-2 -9 -3 3 Q-13 9 -26 4 Q-45 12 -64 3 Z"/>
      <path class="mist-puff faint" d="M22 5 Q23 -8 35 -8 Q43 -17 54 -8 Q68 -9 70 3 Q60 11 48 6 Q35 14 22 5 Z"/>
      <path class="valley-hut" d="M-38 20 L-15 20 L-15 2 L-38 2 Z"/>
      <path class="valley-roof" d="M-44 2 L-26 -12 L-8 2 L-14 7 L-26 -2 L-32 7 Z"/>
    </g>
  `;
}

function routeMarkup(route) {
  const labelWidth = 220;
  let labelX =
    route.label.anchor === "middle"
      ? route.label.x - labelWidth / 2
      : route.label.x;
  if (labelX + labelWidth > 1178) labelX = 1178 - labelWidth;
  return `
    <g class="route-group" data-route="${route.id}">
      <path class="route-embankment" d="${route.path}"/>
      <path class="route-shadow" d="${route.path}"/>
      <path class="route-line" d="${route.path}"/>
      <path class="route-highlight" d="${route.path}"/>
      <path class="route-hit" d="${route.path}" data-route="${route.id}" role="button" tabindex="0" aria-label="${route.name}，查看修路与通行"/>
      <g class="route-label-anchor" transform="translate(${labelX} ${route.label.y - 26})">
        <g class="route-label" data-route="${route.id}" role="button" tabindex="0" aria-label="${route.name}，查看修路与通行">
          <title>${route.name}：点开查看修路</title>
          <rect class="route-label-shadow" x="5" y="6" width="${labelWidth}" height="52" rx="24"/>
          <rect class="route-label-face" width="${labelWidth}" height="52" rx="26"/>
          <rect class="route-label-lip" x="2" y="49" width="${labelWidth - 4}" height="4" rx="2"/>
          <circle class="route-number-disc" cx="24" cy="26" r="17"/>
          <text class="route-number" x="24" y="34" text-anchor="middle">${route.order}</text>
          <text class="route-name" x="49" y="36">${route.short}</text>
          <g class="route-state" transform="translate(150 9)">
            <rect width="62" height="34" rx="17"/>
            <text class="route-state-text" x="31" y="24" text-anchor="middle">未修</text>
          </g>
        </g>
      </g>
      <g class="route-event-anchor" data-event-for="${route.id}" transform="translate(0 0)">
        <g class="route-event"></g>
      </g>
    </g>
  `;
}

function nodeMarkup(node) {
  return `
    <g class="node-group" data-node="${node.id}" transform="translate(${node.x} ${node.y})">
      <title>${node.name}：${node.subtitle}</title>
      <circle class="node-hit" r="88" data-node="${node.id}" role="button" tabindex="0" aria-label="${node.name}，${node.subtitle}"/>
      <g class="node-beacon" aria-hidden="true">
        <ellipse class="node-ground-shadow" cx="2" cy="35" rx="25" ry="7"/>
        <circle class="node-beacon-radar" r="43"/>
        <circle class="node-beacon-halo" r="37"/>
        <circle class="node-beacon-ring" r="25"/>
        <circle class="node-beacon-core" r="7"/>
        <path class="node-beacon-cross" d="M-14 0 H14 M0 -14 V14"/>
        <text class="node-beacon-glyph" y="5.5" text-anchor="middle">${NODE_MARKS[node.id]}</text>
      </g>
      <g class="node-label" transform="translate(${node.labelX || 0} ${node.labelY || 82})" aria-hidden="true">
        <g class="node-ui-scale">
          <rect class="node-label-shadow" x="-81" y="-17" width="172" height="42" rx="21"/>
          <rect class="node-label-face" x="-86" y="-21" width="172" height="42" rx="21"/>
          <circle class="node-label-dot" cx="-64" cy="0" r="5"/>
          <text class="node-label-name" y="8" text-anchor="middle">${node.name}</text>
        </g>
      </g>
    </g>
  `;
}

function stationMarkup(station) {
  const modelHref = station.art || "./assets/station-model.webp";
  return `
    <g class="station-group" data-station="${station.id}" data-route="${station.routeId}" transform="translate(${station.x} ${station.y})">
      <title>${station.name}</title>
      <circle class="station-hit" r="80" data-route="${station.routeId}" role="button" tabindex="0" aria-label="${station.name}"/>
      <g class="station-house" aria-hidden="true">
        <g class="station-model" transform="scale(1.35)">
          <ellipse class="station-ground-shadow" cx="2" cy="28" rx="68" ry="14"/>
          <path class="station-landing-shadow" d="M-58 24 Q-30 12 1 16 Q36 11 65 25 L51 41 Q1 52 -47 40 Z"/>
          <image
            class="station-model-art"
            href="${modelHref}"
            x="-86"
            y="-146"
            width="172"
            height="172"
            preserveAspectRatio="xMidYMid meet"
          />
        </g>
      </g>
      <g class="station-nameplate" aria-hidden="true" transform="translate(0 63)">
        <g class="station-ui-scale">
          <rect class="station-nameplate-shadow" x="-60" y="-13" width="126" height="31" rx="15"/>
          <rect x="-63" y="-16" width="126" height="32" rx="16"/>
          <circle class="station-status-dot" cx="-46" cy="0" r="4"/>
          <text x="8" y="7" text-anchor="middle">${station.name}</text>
        </g>
      </g>
    </g>
  `;
}

function teamArtMarkup(type) {
  if (type === "merchant") {
    return `
      <rect class="journey-cargo" x="-16" y="-15" width="29" height="18" rx="4"/>
      <path class="journey-canopy" d="M-17 -15 Q-1 -31 15 -15"/>
      <circle class="journey-wheel" cx="-10" cy="8" r="4.6"/>
      <circle class="journey-wheel" cx="10" cy="8" r="4.6"/>
    `;
  }
  if (type === "courier") {
    return `
      <path class="journey-horse" d="M-19 7 Q-15 -2 -7 -5 L-1 -14 L8 -9 L18 -13 L17 -5 L9 0 Q17 6 10 11 L1 7 L-8 12 Z"/>
      <circle class="journey-head" cx="17" cy="-13" r="4"/>
      <path class="journey-scarf" d="M-4 -8 L6 -13 L12 -8"/>
    `;
  }
  return `
    <circle class="journey-person" cx="-10" cy="-13" r="5"/>
    <path class="journey-person" d="M-15 -7 Q-10 -10 -5 -7 L-3 8 L-8 8 L-10 1 L-13 8 L-18 8 Z"/>
    <circle class="journey-person small" cx="7" cy="-9" r="4"/>
    <path class="journey-person" d="M3 -4 Q7 -7 11 -4 L13 9 L8 9 L7 2 L4 9 L0 9 Z"/>
  `;
}

function teamTokenMarkup(type, { title, scale = 0.78, className = "" } = {}) {
  const config = TEAM_TYPES[type];
  return `
    <g class="map-team-token ${className}" role="img" aria-label="${title}">
      <title>${title}</title>
      <g transform="scale(${scale})">
        <g class="map-team-bob">
          <ellipse class="journey-ground-shadow" cx="1" cy="11" rx="23" ry="7"/>
          ${teamArtMarkup(type)}
          <circle class="journey-badge" cx="22" cy="-19" r="9" fill="${config.color}"/>
          <text class="map-team-glyph" x="22" y="-15" text-anchor="middle">${config.glyph}</text>
        </g>
      </g>
    </g>
  `;
}

function routePathsById(svg) {
  return new Map(
    [...svg.querySelectorAll(".route-line")].map((path) => [
      path.closest(".route-group").dataset.route,
      path,
    ]),
  );
}

export class RouteMap {
  constructor(svg, { onSelectRoute, onSelectNode }) {
    this.svg = svg;
    this.onSelectRoute = onSelectRoute;
    this.onSelectNode = onSelectNode;
    this.selected = null;
    this.animating = new Set();
    this.camera = { scale: 1, x: WORLD.width / 2, y: WORLD.height / 2 };
    this.pointers = new Map();
    this.dragStart = null;
    this.pinchStart = null;
    this.didMove = false;
    this.suppressClick = false;
    this.expanded = false;
    this.lastRenderedScale = null;
    this.cameraAnimating = false;
    this.cameraFrame = 0;
    this.lastTap = null;
    this.pulseTimer = 0;
    this.buildSvg();
    this.bindEvents();
    this.bindParallax();
    this.bindViewport();
    this.bindResize();
    this.applyCamera();
  }

  buildSvg() {
    this.svg.innerHTML = `
      <defs>
        <linearGradient id="paper" x1="0" y1="0" x2="0.85" y2="1">
          <stop offset="0" stop-color="#f7f0df"/>
          <stop offset="0.52" stop-color="#e7dac0"/>
          <stop offset="1" stop-color="#cfbe9c"/>
        </linearGradient>
        <radialGradient id="stageLight" cx="0.45" cy="0.34" r="0.72">
          <stop offset="0" stop-color="#fff9e9" stop-opacity="0.18"/>
          <stop offset="0.62" stop-color="#f2e8d1" stop-opacity="0.06"/>
          <stop offset="1" stop-color="#8f7957" stop-opacity="0.04"/>
        </radialGradient>
        <radialGradient id="mapVignette" cx="0.5" cy="0.46" r="0.74">
          <stop offset="0" stop-color="#fff7df" stop-opacity="0.08"/>
          <stop offset="0.68" stop-color="#3d3828" stop-opacity="0"/>
          <stop offset="1" stop-color="#2b312a" stop-opacity="0.2"/>
        </radialGradient>
        <linearGradient id="mountainFar" x1="0" y1="0" x2="0.15" y2="1">
          <stop offset="0" stop-color="#c7d2c0"/>
          <stop offset="1" stop-color="#9eb3a5"/>
        </linearGradient>
        <linearGradient id="mountainMid" x1="0" y1="0" x2="0.2" y2="1">
          <stop offset="0" stop-color="#a9bda8"/>
          <stop offset="1" stop-color="#7c9583"/>
        </linearGradient>
        <linearGradient id="mountainNear" x1="0" y1="0" x2="0.25" y2="1">
          <stop offset="0" stop-color="#a4b594"/>
          <stop offset="1" stop-color="#6f8873"/>
        </linearGradient>
        <linearGradient id="cliffFace" x1="0" y1="0" x2="0.2" y2="1">
          <stop offset="0" stop-color="#95886c"/>
          <stop offset="1" stop-color="#655a47"/>
        </linearGradient>
        <linearGradient id="waterDeep" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stop-color="#557d80"/>
          <stop offset="0.5" stop-color="#83a9a6"/>
          <stop offset="1" stop-color="#557d80"/>
        </linearGradient>
        <linearGradient id="waterShallow" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stop-color="#94b8b1"/>
          <stop offset="0.5" stop-color="#d2e0d3"/>
          <stop offset="1" stop-color="#8eb1aa"/>
        </linearGradient>
        <pattern id="grain" width="12" height="12" patternUnits="userSpaceOnUse">
          <circle cx="2" cy="2" r="0.8" fill="#5b4934" opacity="0.08"/>
          <circle cx="8" cy="7" r="0.6" fill="#5b4934" opacity="0.06"/>
        </pattern>
        <filter id="dropSoft" x="-30%" y="-40%" width="170%" height="200%">
          <feDropShadow dx="0" dy="9" stdDeviation="7" flood-color="#5b4a32" flood-opacity="0.18"/>
        </filter>
        <filter id="dropSmall" x="-40%" y="-40%" width="190%" height="200%">
          <feDropShadow dx="1" dy="4" stdDeviation="3" flood-color="#55442d" flood-opacity="0.24"/>
        </filter>
        <filter id="blurBig" x="-40%" y="-40%" width="180%" height="180%">
          <feGaussianBlur stdDeviation="18"/>
        </filter>
        <filter id="softGlow" x="-60%" y="-60%" width="220%" height="220%">
          <feGaussianBlur stdDeviation="6" result="blur"/>
          <feMerge><feMergeNode in="blur"/><feMergeNode in="SourceGraphic"/></feMerge>
        </filter>
        <radialGradient id="stationContactShadow" cx="0.5" cy="0.42" r="0.58">
          <stop offset="0" stop-color="#2c2114" stop-opacity="0.42"/>
          <stop offset="0.74" stop-color="#3e2e1c" stop-opacity="0.2"/>
          <stop offset="1" stop-color="#3e2e1c" stop-opacity="0"/>
        </radialGradient>
      </defs>
      <rect width="1200" height="1200" fill="#d9cbb0"/>
      <g class="map-terrain-motion" aria-hidden="true">
        <image
          class="map-diorama"
          href="./assets/map-diorama.webp"
          x="0"
          y="0"
          width="1200"
          height="1200"
          preserveAspectRatio="xMidYMid slice"
        />
      </g>
      <rect width="1200" height="1200" fill="url(#stageLight)"/>
      <rect width="1200" height="1200" fill="url(#grain)" opacity="0.22"/>
      <rect width="1200" height="1200" fill="url(#mapVignette)" pointer-events="none"/>
      <g class="map-clouds" aria-hidden="true">
        <path d="M-80 420 Q-20 392 44 406 Q72 376 122 397 Q170 388 188 420 Q124 438 49 430 Z"/>
        <path d="M1010 760 Q1062 731 1122 746 Q1157 728 1198 754 Q1232 766 1216 787 Q1139 800 1065 786 Z"/>
        <path d="M120 1080 Q180 1052 240 1066 Q276 1044 326 1064 Q374 1056 390 1084 Q320 1102 246 1096 Z"/>
      </g>

      <g class="terrain-back" aria-hidden="true">
        <path d="M-20 266 L86 170 L136 202 L210 108 L284 204 L352 148 L432 236 L504 122 L598 218 L670 158 L780 260 L780 0 L-20 0 Z" fill="url(#mountainFar)" opacity="0.72" filter="url(#dropSoft)"/>
        <path d="M-20 266 L86 170 L136 202 L210 108 L284 204 L352 148 L432 236 L504 122 L598 218 L670 158 L780 260 L780 310 L-20 310 Z" fill="url(#mountainMid)" opacity="0.68"/>
        <path d="M205 110 L223 137 L210 142 L193 166 L178 141 L208 162 L229 144 Z" fill="#f4efe1" opacity="0.48"/>
        <path d="M501 124 L520 157 L504 163 L484 191 L470 160 L500 181 L522 159 Z" fill="#f8f2e4" opacity="0.54"/>
        <path d="M18 306 C112 258 188 298 260 246 C334 194 408 252 476 212 C552 166 626 222 760 184 L760 330 L18 330 Z" fill="#e3d5ba" opacity="0.66"/>
      </g>

      <g class="terrain-river" aria-hidden="true">
        <path d="M622 -20 C606 56 568 114 552 172 C529 244 555 306 496 378 C444 440 407 500 400 568 C395 606 386 626 376 660" fill="none" stroke="#b9a47f" stroke-width="42" stroke-linecap="round" opacity="0.55"/>
        <path d="M622 -20 C606 56 568 114 552 172 C529 244 555 306 496 378 C444 440 407 500 400 568 C395 606 386 626 376 660" fill="none" stroke="url(#waterDeep)" stroke-width="29" stroke-linecap="round"/>
        <path d="M619 -14 C604 55 569 112 553 170 C531 241 554 303 497 373 C446 435 410 498 404 566 C399 604 390 624 381 650" fill="none" stroke="url(#waterShallow)" stroke-width="17" stroke-linecap="round"/>
        <path class="river-glint" d="M615 -5 C600 64 568 113 551 174 C530 241 556 300 499 369 C450 430 411 498 405 565" fill="none" stroke="#edf0e4" stroke-width="3.5" stroke-linecap="round" stroke-dasharray="5 14" opacity="0.8"/>
        <path d="M522 115 C503 151 510 187 493 222 M468 291 C432 325 439 362 419 397 M398 477 C369 508 369 536 376 563" fill="none" stroke="#d9e4d7" stroke-width="2.2" stroke-linecap="round" opacity="0.48"/>
      </g>

      <g class="terrain-mid" aria-hidden="true">
        <path d="M-20 440 L72 360 L142 405 L218 326 L296 409 L368 356 L444 430 L528 342 L614 412 L696 350 L780 424 L780 510 L-20 510 Z" fill="url(#mountainMid)" opacity="0.68" filter="url(#dropSoft)"/>
        <path d="M330 358 L350 389 L338 394 L322 414 L306 392 L332 410 L352 390 Z" fill="#eef0e1" opacity="0.38"/>
        <path d="M-20 545 C74 493 142 532 224 474 C300 420 371 476 438 438 C508 398 568 454 630 424 C690 396 732 420 780 392 L780 640 L-20 640 Z" fill="url(#mountainNear)" opacity="0.82" filter="url(#dropSoft)"/>
        <path d="M-20 594 C66 552 148 588 226 540 C305 490 375 538 446 510 C522 480 588 522 656 494 C704 474 744 488 780 468 L780 640 L-20 640 Z" fill="#627b66" opacity="0.72"/>
        <path d="M-20 594 C66 552 148 588 226 540 C305 490 375 538 446 510 C522 480 588 522 656 494 C704 474 744 488 780 468" fill="none" stroke="#8ba087" stroke-width="4" opacity="0.65"/>
        <path d="M25 618 C92 592 157 608 208 583 C283 548 333 577 391 556 C470 527 520 552 575 531 C644 505 696 520 750 493" fill="none" stroke="#758b76" stroke-width="2" opacity="0.46"/>
      </g>

      <g class="terrain-props" aria-hidden="true">
        ${treeClusterMarkup(72, 242, 1.1)}
        ${treeClusterMarkup(104, 276, 0.76)}
        ${treeClusterMarkup(85, 331, 0.9)}
        ${treeClusterMarkup(650, 247, 1)}
        ${treeClusterMarkup(694, 282, 0.78)}
        ${treeClusterMarkup(659, 529, 0.92)}
        ${treeClusterMarkup(86, 520, 0.95)}
        ${rockMarkup(292, 122, 0.72)}
        ${rockMarkup(621, 340, 0.72)}
        ${rockMarkup(150, 469, 0.66)}
        ${rockMarkup(535, 584, 0.58)}
        <path class="field-patch" d="M260 205 L340 185 L356 216 L279 235 Z"/>
        <path class="field-row" d="M273 211 L335 195 M281 221 L344 204"/>
      </g>

      <g class="terrain-foreground" aria-hidden="true">
        <path d="M-20 612 C66 574 124 606 190 593 C264 578 318 612 382 606 C460 598 523 568 592 591 C659 612 713 596 780 570 L780 660 L-20 660 Z" fill="#506a5b" opacity="0.6"/>
        <path d="M-20 611 C66 573 124 605 190 592 C264 577 318 611 382 605 C460 597 523 567 592 590 C659 611 713 595 780 569" fill="none" stroke="#89a086" stroke-width="3" opacity="0.5"/>
      </g>

      <g class="route-layer">
        ${Object.values(ROUTES).map(routeMarkup).join("")}
      </g>
      <g class="route-effect-layer"></g>
      <g class="station-layer">
        ${Object.values(STATIONS).map(stationMarkup).join("")}
      </g>
      <g class="node-layer">
        ${Object.values(NODES).map(nodeMarkup).join("")}
      </g>
      <g class="team-status-layer"></g>
      <g class="team-travel-layer"></g>
      <g class="team-animation-layer"></g>
    `;
    this.paths = routePathsById(this.svg);
  }

  bindEvents() {
    this.svg.addEventListener("click", (event) => {
      if (this.suppressClick) {
        this.suppressClick = false;
        event.preventDefault();
        return;
      }
      const target = event.target.closest("[data-route], [data-node]");
      if (!target) return;
      if (target.dataset.node) {
        this.onSelectNode?.(target.dataset.node);
        return;
      }
      if (target.dataset.route) this.onSelectRoute?.(target.dataset.route);
    });
    this.svg.addEventListener("keydown", (event) => {
      if (event.key !== "Enter" && event.key !== " ") return;
      const target = event.target.closest("[data-route], [data-node]");
      if (!target) return;
      event.preventDefault();
      if (target.dataset.node) this.onSelectNode?.(target.dataset.node);
      else if (target.dataset.route) this.onSelectRoute?.(target.dataset.route);
    });
  }

  bindViewport() {
    const pointerDistance = () => {
      const points = [...this.pointers.values()];
      return Math.hypot(points[0].x - points[1].x, points[0].y - points[1].y);
    };
    const pinchMetrics = () => {
      const points = [...this.pointers.values()];
      const point = this.viewportPoint(
        (points[0].x + points[1].x) / 2,
        (points[0].y + points[1].y) / 2,
      );
      return {
        distance: pointerDistance(),
        x: point.x,
        y: point.y,
      };
    };
    const endGesture = () => {
      this.cameraAnimating = false;
      if (this.didMove) {
        this.suppressClick = true;
        window.setTimeout(() => {
          this.suppressClick = false;
        }, 320);
      }
      this.didMove = false;
    };

    this.svg.addEventListener("pointerdown", (event) => {
      if (event.pointerType === "mouse" && event.button !== 0) return;
      this.pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
      if (this.pointers.size === 1) {
        this.dragStart = {
          x: event.clientX,
          y: event.clientY,
          cameraX: this.camera.x,
          cameraY: this.camera.y,
        };
        this.didMove = false;
      } else {
        this.dragStart = null;
        this.pinchStart = pinchMetrics();
      }
    });

    window.addEventListener("pointermove", (event) => {
      if (!this.pointers.has(event.pointerId)) return;
      this.pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
      if (this.pointers.size >= 2) {
        event.preventDefault();
        const metrics = pinchMetrics();
        if (this.pinchStart && metrics.distance > 0) {
          const factor = metrics.distance / this.pinchStart.distance;
          if (Math.abs(factor - 1) > 0.012) {
            this.zoomAt(metrics.x, metrics.y, factor);
            this.didMove = true;
          }
          this.pinchStart = metrics;
        }
        return;
      }
      if (!this.dragStart) return;
      const dx = event.clientX - this.dragStart.x;
      const dy = event.clientY - this.dragStart.y;
      if (!this.didMove && Math.hypot(dx, dy) < 4) return;
      this.didMove = true;
      this.cameraAnimating = false;
      cancelAnimationFrame(this.cameraFrame);
      event.preventDefault();
      const rect = this.svg.getBoundingClientRect();
      const view = this.viewportSize(this.camera.scale);
      this.setCamera(
        this.camera.scale,
        this.dragStart.cameraX - (dx / rect.width) * view.width,
        this.dragStart.cameraY - (dy / rect.height) * view.height,
      );
    });

    const releasePointer = (event) => {
      this.pointers.delete(event.pointerId);
      if (this.pointers.size < 2) this.pinchStart = null;
      if (this.pointers.size === 1) {
        const [remaining] = this.pointers.values();
        this.dragStart = {
          x: remaining.x,
          y: remaining.y,
          cameraX: this.camera.x,
          cameraY: this.camera.y,
        };
      } else if (this.pointers.size === 0) {
        this.dragStart = null;
        endGesture();
      }
    };
    window.addEventListener("pointerup", releasePointer);
    window.addEventListener("pointercancel", releasePointer);

    this.svg.addEventListener("pointerup", (event) => {
      if (this.didMove || event.target.closest("[data-route], [data-node]")) {
        return;
      }
      const now = performance.now();
      const previous = this.lastTap;
      const closeToPrevious =
        previous &&
        now - previous.time < 320 &&
        Math.hypot(event.clientX - previous.x, event.clientY - previous.y) < 30;
      if (!closeToPrevious) {
        this.lastTap = { x: event.clientX, y: event.clientY, time: now };
        return;
      }
      this.lastTap = null;
      const point = this.viewportPoint(event.clientX, event.clientY);
      this.suppressClick = true;
      window.setTimeout(() => {
        this.suppressClick = false;
      }, 360);
      this.zoomAt(point.x, point.y, this.camera.scale < 1.8 ? 1.8 : 1 / 1.8, {
        animate: true,
      });
    });

    this.svg.addEventListener("dblclick", (event) => {
      if (event.target.closest("[data-route], [data-node]")) return;
      event.preventDefault();
      const point = this.viewportPoint(event.clientX, event.clientY);
      this.zoomAt(point.x, point.y, this.camera.scale < 1.8 ? 1.8 : 1 / 1.8, {
        animate: true,
      });
    });

    this.svg.addEventListener(
      "wheel",
      (event) => {
        event.preventDefault();
        const point = this.viewportPoint(event.clientX, event.clientY);
        const factor = Math.min(1.35, Math.max(0.74, Math.exp(-event.deltaY * 0.0015)));
        this.zoomAt(point.x, point.y, factor);
      },
      { passive: false },
    );
  }

  viewportPoint(clientX, clientY) {
    const rect = this.svg.getBoundingClientRect();
    if (!rect.width || !rect.height) return { x: 0.5, y: 0.5 };
    return {
      x: Math.max(0, Math.min(1, (clientX - rect.left) / rect.width)),
      y: Math.max(0, Math.min(1, (clientY - rect.top) / rect.height)),
    };
  }

  applyCamera() {
    const scale = this.camera.scale;
    const view = this.viewportSize(scale);
    const x = Math.max(
      view.width / 2,
      Math.min(WORLD.width - view.width / 2, this.camera.x),
    );
    const y = Math.max(
      view.height / 2,
      Math.min(WORLD.height - view.height / 2, this.camera.y),
    );
    this.camera.x = x;
    this.camera.y = y;
    this.svg.setAttribute("preserveAspectRatio", "xMidYMid meet");
    this.svg.setAttribute(
      "viewBox",
      `${x - view.width / 2} ${y - view.height / 2} ${view.width} ${view.height}`,
    );
    const value = document.querySelector("#mapZoomValue");
    const zoomIn = document.querySelector("#mapZoomIn");
    const zoomOut = document.querySelector("#mapZoomOut");
    this.svg.classList.toggle("is-zoomed", scale > 1.001);
    this.svg.classList.toggle(
      "is-pannable",
      view.width < WORLD.width - 1 || view.height < WORLD.height - 1,
    );
    if (value) {
      const percent = Math.round(scale * 100);
      value.textContent = `${percent}%`;
      value.setAttribute("aria-label", `当前地图缩放 ${percent}%，点按恢复全图`);
    }
    if (zoomIn) zoomIn.disabled = scale >= MAX_SCALE - 0.001;
    if (zoomOut) zoomOut.disabled = scale <= 1.001;
    this.applyUiScale(scale, view);
    if (
      !this.cameraAnimating &&
      this.lastRenderedScale !== null &&
      Math.abs(this.lastRenderedScale - scale) > 0.001
    ) {
      this.showZoomPulse(scale);
    }
    this.lastRenderedScale = scale;
  }

  viewportSize(scale = this.camera.scale) {
    const rect = this.svg.getBoundingClientRect();
    const aspect = rect.width && rect.height ? rect.width / rect.height : 1.2;
    if (aspect >= 1) {
      const width = WORLD.width / scale;
      return { width, height: width / aspect };
    }
    const height = WORLD.height / scale;
    return { width: height * aspect, height };
  }

  applyUiScale(scale, view = this.viewportSize(scale)) {
    const rect = this.svg.getBoundingClientRect();
    const renderScale = rect.width ? view.width / rect.width : 0.45;
    const baseUiScale = Math.max(1.05, Math.min(1.44, 0.52 / renderScale));
    const uiScale = baseUiScale / Math.pow(scale, 0.55);
    this.svg.style.setProperty("--map-ui-scale", uiScale.toFixed(4));
    for (const label of this.svg.querySelectorAll(".route-label")) {
      label.setAttribute("transform", `scale(${uiScale.toFixed(4)})`);
    }
    for (const label of this.svg.querySelectorAll(
      ".node-ui-scale, .station-ui-scale, .route-event",
    )) {
      label.setAttribute("transform", `scale(${uiScale.toFixed(4)})`);
    }
  }

  bindResize() {
    if (typeof ResizeObserver === "undefined") return;
    this.resizeObserver = new ResizeObserver(() => {
      this.applyCamera();
    });
    this.resizeObserver.observe(this.svg);
  }

  showZoomPulse(scale) {
    const pulse = document.querySelector("#mapZoomPulse");
    if (!pulse) return;
    window.clearTimeout(this.pulseTimer);
    pulse.textContent = scale <= 1.001 ? "全图" : `${Math.round(scale * 100)}%`;
    pulse.classList.remove("visible");
    void pulse.offsetWidth;
    pulse.classList.add("visible");
    this.pulseTimer = window.setTimeout(() => {
      pulse.classList.remove("visible");
    }, 900);
  }

  setExpanded(expanded) {
    this.expanded = Boolean(expanded);
    requestAnimationFrame(() => {
      if (this.camera.scale <= 1.001) {
        this.setCamera(1, HOME_CENTER.x, HOME_CENTER.y);
      } else {
        this.applyCamera();
      }
    });
  }

  setCamera(scale, x = HOME_CENTER.x, y = HOME_CENTER.y) {
    const nextScale = Math.max(1, Math.min(MAX_SCALE, scale));
    const view = this.viewportSize(nextScale);
    const nextX = view.width >= WORLD.width - 1
      ? WORLD.width / 2
      : Math.max(view.width / 2, Math.min(WORLD.width - view.width / 2, x));
    const nextY = view.height >= WORLD.height - 1
      ? WORLD.height / 2
      : Math.max(view.height / 2, Math.min(WORLD.height - view.height / 2, y));
    this.camera = {
      scale: nextScale,
      x: nextX,
      y: nextY,
    };
    this.applyCamera();
  }

  animateCameraTo(scale, x, y, duration = 220) {
    cancelAnimationFrame(this.cameraFrame);
    if (
      window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ||
      duration <= 0
    ) {
      this.setCamera(scale, x, y);
      return;
    }
    const from = { ...this.camera };
    const start = performance.now();
    const nextScale = Math.max(1, Math.min(MAX_SCALE, scale));
    this.cameraAnimating = true;
    const step = (now) => {
      const progress = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - progress, 3);
      const currentScale = from.scale + (nextScale - from.scale) * eased;
      this.setCamera(
        currentScale,
        from.x + (x - from.x) * eased,
        from.y + (y - from.y) * eased,
      );
      if (progress < 1) {
        this.cameraFrame = requestAnimationFrame(step);
        return;
      }
      this.cameraAnimating = false;
      this.setCamera(nextScale, x, y);
      this.showZoomPulse(nextScale);
    };
    this.cameraFrame = requestAnimationFrame(step);
  }

  zoomAt(x, y, factor, { animate = false } = {}) {
    const current = this.camera;
    const nextScale = Math.max(1, Math.min(MAX_SCALE, current.scale * factor));
    const currentView = this.viewportSize(current.scale);
    const nextView = this.viewportSize(nextScale);
    const mapX = current.x - currentView.width / 2 + x * currentView.width;
    const mapY = current.y - currentView.height / 2 + y * currentView.height;
    const nextX = mapX + (0.5 - x) * nextView.width;
    const nextY = mapY + (0.5 - y) * nextView.height;
    if (animate) {
      this.animateCameraTo(nextScale, nextX, nextY);
    } else {
      this.setCamera(nextScale, nextX, nextY);
    }
  }

  zoomBy(factor) {
    this.zoomAt(0.5, 0.5, factor, { animate: true });
  }

  resetView() {
    this.animateCameraTo(1, HOME_CENTER.x, HOME_CENTER.y, 260);
  }

  bindParallax() {
    const stage = this.svg.closest(".map-stage");
    if (!stage) return;
    if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;
    let frame = 0;
    const setShift = (x, y) => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        this.svg.style.setProperty("--map-px", x.toFixed(3));
        this.svg.style.setProperty("--map-py", y.toFixed(3));
      });
    };
    stage.addEventListener("pointermove", (event) => {
      const rect = stage.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      const x = (event.clientX - rect.left) / rect.width - 0.5;
      const y = (event.clientY - rect.top) / rect.height - 0.5;
      setShift(x, y);
    });
    stage.addEventListener("pointerleave", () => setShift(0, 0));
  }

  setSelected(selected) {
    this.selected = selected;
    for (const group of this.svg.querySelectorAll(".route-group")) {
      group.classList.toggle(
        "selected",
        selected?.type === "route" && selected.id === group.dataset.route,
      );
    }
    for (const group of this.svg.querySelectorAll(".node-group")) {
      group.classList.toggle(
        "selected",
        selected?.type === "node" && selected.id === group.dataset.node,
      );
    }
  }

  update(state, selected) {
    this.setSelected(selected);
    const reachable = new Set(
      Object.keys(NODES).filter((nodeId) => isReachable(state, nodeId)),
    );
    reachable.add("gate");

    for (const route of Object.values(ROUTES)) {
      const group = this.svg.querySelector(`.route-group[data-route="${route.id}"]`);
      const routeState = state.routes[route.id];
      group.dataset.status = routeState.status;
      group.classList.toggle("blocked", routeState.blockedDays > 0);
      group.classList.toggle("building", routeState.status === "building");
      const stateText = group.querySelector(".route-state-text");
      if (stateText) {
        stateText.textContent =
          routeState.blockedDays > 0
            ? "断路"
            : routeState.status === "building"
              ? "施工"
              : routeState.status === "built"
                ? "已通"
                : "未修";
      }
      const hit = group.querySelector(".route-hit");
      hit?.setAttribute(
        "aria-label",
        `${route.name}，${routeState.blockedDays > 0 ? "断路，点开抢修" : routeState.status === "building" ? "施工中，点开查看" : routeState.status === "built" ? "已通，点开查看" : "未修，点开修路"}`,
      );
      const eventNode = group.querySelector(".route-event");
      const eventAnchor = group.querySelector(".route-event-anchor");
      const midpoint = this.pointAt(route.id, 0.56);
      const [offsetX, offsetY] = EVENT_OFFSETS[route.id] || [0, 0];
      eventAnchor.setAttribute(
        "transform",
        `translate(${midpoint.x + offsetX} ${midpoint.y + offsetY})`,
      );
      if (routeState.blockedDays > 0) {
        eventNode.innerHTML = `
          <circle r="27" class="event-dot"/>
          <text y="10" class="event-mark" text-anchor="middle">!</text>
          <text y="51" class="event-copy" text-anchor="middle">${routeState.lastEvent || "断"} ${routeState.blockedDays}日</text>
        `;
      } else if (routeState.status === "building") {
        eventNode.innerHTML = `
          <g class="build-tag">
            <rect x="-62" y="-19" width="124" height="38" rx="19"/>
            <text y="8" text-anchor="middle">施工 ${routeState.remaining}日</text>
          </g>
        `;
      } else {
        eventNode.innerHTML = "";
      }
    }

    for (const station of Object.values(STATIONS)) {
      const group = this.svg.querySelector(`.station-group[data-station="${station.id}"]`);
      group.dataset.status = state.stations[station.id].status;
    }

    for (const node of Object.values(NODES)) {
      const group = this.svg.querySelector(`.node-group[data-node="${node.id}"]`);
      group.classList.toggle("reachable", reachable.has(node.id));
    }

    this.renderWaitingTeams(state);
    this.renderTravelingTeams(state);
  }

  renderWaitingTeams(state) {
    const layer = this.svg.querySelector(".team-status-layer");
    layer.innerHTML = "";
    const waiting = state.teams.filter((team) => team.status === "waiting");
    waiting.slice(0, 3).forEach((team, index) => {
      const x = NODES.gate.x + 96 + index * 58;
      const y = NODES.gate.y + 70;
      layer.insertAdjacentHTML(
        "beforeend",
        `<g transform="translate(${x} ${y})">
           ${teamTokenMarkup(team.type, {
             title: `${team.title}在山门驿候行`,
             scale: 0.92,
             className: `waiting-team wait-delay-${index}`,
           })}
         </g>`,
      );
    });
    if (waiting.length > 3) {
      layer.insertAdjacentHTML(
        "beforeend",
        `<text class="status-more" x="${NODES.gate.x + 292}" y="${NODES.gate.y + 76}" text-anchor="middle">+${waiting.length - 3}</text>`,
      );
    }
  }

  renderTravelingTeams(state) {
    const layer = this.svg.querySelector(".team-travel-layer");
    layer.innerHTML = "";
    const traveling = state.teams.filter((team) => team.status === "traveling");
    traveling.forEach((team, index) => {
      const position = this.travelPosition(state, team);
      if (!position) return;
      const mildOffset = index % 3;
      const x = position.x + mildOffset * 5;
      const y = position.y - mildOffset * 4;
      layer.insertAdjacentHTML(
        "beforeend",
        `<g transform="translate(${x} ${y})">
           ${teamTokenMarkup(team.type, {
             title: `${team.title}的第 ${team.arriveDay} 日到货行程`,
             scale: 1.16,
             className: "traveling-team",
           })}
         </g>`,
      );
    });
  }

  travelPosition(state, team) {
    const pathIds = team.path || [];
    if (!pathIds.length) return null;
    const legs = pathIds.map((routeId) => ({
      routeId,
      days: Math.max(1, routeTravelDays(state, ROUTES[routeId], team.type)),
    }));
    const totalDays = legs.reduce((total, leg) => total + leg.days, 0);
    const elapsed = Math.max(
      0,
      Math.min(totalDays - 0.15, state.day - (team.departDay ?? state.day) + 0.22),
    );
    let cursor = 0;
    let active = legs[legs.length - 1];
    let ratio = 1;
    for (const leg of legs) {
      if (elapsed <= cursor + leg.days) {
        active = leg;
        ratio = Math.max(0.08, Math.min(0.92, (elapsed - cursor) / leg.days));
        break;
      }
      cursor += leg.days;
    }
    const point = this.pointAt(active.routeId, ratio);
    return { ...point, routeId: active.routeId };
  }

  pointAt(routeId, ratio) {
    const path = this.paths.get(routeId);
    if (!path) return { x: 0, y: 0 };
    const length = path.getTotalLength();
    const point = path.getPointAtLength(length * Math.max(0, Math.min(1, ratio)));
    return { x: point.x, y: point.y };
  }

  animateRouteEffect(routeId, kind = "build") {
    if (typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) {
      return;
    }
    const layer = this.svg.querySelector(".route-effect-layer");
    const point = this.pointAt(routeId, 0.48);
    if (!layer || !point) return;
    const effect = document.createElementNS(NS, "g");
    effect.classList.add("route-effect", `route-effect-${kind}`);
    effect.setAttribute("transform", `translate(${point.x} ${point.y})`);
    if (kind === "repair") {
      effect.innerHTML = `
        <circle class="effect-ring" r="18"/>
        <circle class="effect-ring second" r="26"/>
      `;
    } else if (kind === "blocked") {
      effect.innerHTML = `
        <circle class="effect-warning-ring" r="20"/>
        <text class="effect-warn-mark" y="7" text-anchor="middle">!</text>
      `;
    } else {
      effect.innerHTML = `
        <circle class="effect-ring" r="16"/>
        ${[0, 1, 2, 3]
          .map(
            (index) =>
              `<circle class="effect-dust" r="${4 + (index % 2) * 2}" style="--dx:${(index - 1.5) * 13}px;--delay:${index * 0.04}s"/>`,
          )
          .join("")}
      `;
    }
    layer.append(effect);
    window.setTimeout(() => effect.remove(), 900);
  }

  animateJourney(pathIds, type, { reverse = false, duration = 560 } = {}) {
    if (!Array.isArray(pathIds) || !pathIds.length) return;
    if (typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) {
      return;
    }
    const config = TEAM_TYPES[type];
    const layer = this.svg.querySelector(".team-animation-layer");
    const trail = document.createElementNS(NS, "g");
    trail.classList.add("journey-trail");
    const token = document.createElementNS(NS, "g");
    token.classList.add("journey-token", `team-kind-${type}`);
    token.setAttribute("aria-label", `${config.name}沿驿路行进`);
    token.innerHTML = `
      <ellipse class="journey-ground-shadow" cx="1" cy="11" rx="23" ry="7"/>
      ${
        type === "merchant"
          ? `<rect class="journey-cargo" x="-16" y="-15" width="29" height="18" rx="4"/>
             <path class="journey-canopy" d="M-17 -15 Q-1 -31 15 -15"/>
             <circle class="journey-wheel" cx="-10" cy="8" r="4.6"/>
             <circle class="journey-wheel" cx="10" cy="8" r="4.6"/>`
          : type === "courier"
            ? `<path class="journey-horse" d="M-19 7 Q-15 -2 -7 -5 L-1 -14 L8 -9 L18 -13 L17 -5 L9 0 Q17 6 10 11 L1 7 L-8 12 Z"/>
               <circle class="journey-head" cx="17" cy="-13" r="4"/>
               <path class="journey-scarf" d="M-4 -8 L6 -13 L12 -8"/>`
            : `<circle class="journey-person" cx="-10" cy="-13" r="5"/>
               <path class="journey-person" d="M-15 -7 Q-10 -10 -5 -7 L-3 8 L-8 8 L-10 1 L-13 8 L-18 8 Z"/>
               <circle class="journey-person small" cx="7" cy="-9" r="4"/>
               <path class="journey-person" d="M3 -4 Q7 -7 11 -4 L13 9 L8 9 L7 2 L4 9 L0 9 Z"/>`
      }
      <circle class="journey-badge" cx="22" cy="-19" r="9" fill="${config.color}"/>
      <text x="22" y="-15" text-anchor="middle">${config.glyph}</text>
    `;
    layer.append(trail, token);
    this.animating.add(token);

    const routeId = reverse ? pathIds[0] : pathIds[pathIds.length - 1];
    const path = this.paths.get(routeId);
    if (!path) {
      token.remove();
      return;
    }
    const length = path.getTotalLength();
    const start = performance.now();
    let frame = 0;
    const step = (now) => {
      const progress = Math.min(1, (now - start) / duration);
      const eased = progress < 0.5 ? 2 * progress * progress : 1 - (-2 * progress + 2) ** 2 / 2;
      const ratio = reverse ? 1 - eased : eased;
      const point = path.getPointAtLength(length * ratio);
      token.setAttribute("transform", `translate(${point.x} ${point.y})`);
      token.style.opacity = String(Math.min(1, progress * 4, (1 - progress) * 4));
      frame += 1;
      if (frame % 5 === 0 && progress < 0.88) {
        const dust = document.createElementNS(NS, "circle");
        dust.classList.add("journey-trail-dot");
        dust.setAttribute("cx", String(point.x));
        dust.setAttribute("cy", String(point.y + 7));
        dust.setAttribute("r", String(2 + (1 - progress) * 2));
        dust.setAttribute("fill", config.color);
        trail.append(dust);
      }
      if (progress < 1) requestAnimationFrame(step);
      else {
        token.remove();
        this.animating.delete(token);
        window.setTimeout(() => trail.remove(), 650);
      }
    };
    requestAnimationFrame(step);
  }
}
