const PALETTES = {
  coral: { main: "#ff8a6b", dark: "#c9543d", light: "#ffd8c9" },
  mint: { main: "#71d2ac", dark: "#2f8d72", light: "#d6f5e7" },
  lilac: { main: "#b6a4e8", dark: "#6f5aaa", light: "#e9e2ff" },
  gold: { main: "#f4c65a", dark: "#b88622", light: "#fff0bd" },
  berry: { main: "#e88fb0", dark: "#a84f72", light: "#fbe0ea" },
  ocean: { main: "#68b8d8", dark: "#2f7f9e", light: "#d9f2fb" },
  rose: { main: "#e7a6a0", dark: "#a95f58", light: "#f8e0dd" },
  slate: { main: "#8ea8b5", dark: "#4d6b78", light: "#e3eef2" },
  teal: { main: "#6fc6bd", dark: "#2f7f79", light: "#dcf7f2" },
  sand: { main: "#e8c48a", dark: "#a97836", light: "#fbefd8" },
  indigo: { main: "#8f9ad8", dark: "#4d589d", light: "#e3e7fb" },
  ember: { main: "#ef9a6e", dark: "#b45c35", light: "#fce2d4" },
};

function palette(name) {
  return PALETTES[name] ?? PALETTES.coral;
}

export function machineArt(id, colorName = "coral") {
  const c = palette(colorName);
  const common = `
    <defs>
      <linearGradient id="body-${id}" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stop-color="${c.light}" />
        <stop offset="1" stop-color="${c.main}" />
      </linearGradient>
      <linearGradient id="shine-${id}" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stop-color="#ffffff" stop-opacity=".8" />
        <stop offset="1" stop-color="#ffffff" stop-opacity="0" />
      </linearGradient>
    </defs>
    <ellipse cx="100" cy="144" rx="62" ry="9" fill="#243b3a" opacity=".12" />
  `;

  if (id === "kettle") {
    return `
      <svg class="machine-art" viewBox="0 0 200 160" role="img" aria-label="一台圆滚滚的云朵水壶">
        ${common}
        <path d="M52 70 C52 45 148 45 148 70 L148 106 C148 130 52 130 52 106 Z" fill="url(#body-${id})" stroke="#243b3a" stroke-width="4" />
        <path d="M58 76 C70 70 130 70 142 76" fill="none" stroke="url(#shine-${id})" stroke-width="8" stroke-linecap="round" />
        <path d="M148 82 C176 78 178 108 150 108" fill="none" stroke="#243b3a" stroke-width="6" stroke-linecap="round" />
        <path d="M54 88 C28 92 32 115 54 111" fill="none" stroke="#243b3a" stroke-width="6" stroke-linecap="round" />
        <path d="M78 52 L122 52 L128 64 L72 64 Z" fill="${c.main}" stroke="#243b3a" stroke-width="4" stroke-linejoin="round" />
        <rect x="88" y="40" width="24" height="13" rx="6" fill="${c.dark}" stroke="#243b3a" stroke-width="4" />
        <circle cx="100" cy="94" r="22" fill="#fffaf0" stroke="#243b3a" stroke-width="4" />
        <circle cx="94" cy="90" r="2.6" fill="#243b3a" />
        <circle cx="106" cy="90" r="2.6" fill="#243b3a" />
        <path d="M94 99 Q100 104 106 99" fill="none" stroke="#243b3a" stroke-width="2.5" stroke-linecap="round" />
        <path d="M72 130 L64 140 M128 130 L136 140" stroke="#243b3a" stroke-width="4" stroke-linecap="round" />
        <path d="M64 34 C58 25 68 20 64 12 M84 30 C78 21 90 16 86 8" fill="none" stroke="${c.dark}" stroke-width="3" stroke-linecap="round" opacity=".65" />
      </svg>
    `;
  }

  if (id === "radio") {
    return `
      <svg class="machine-art" viewBox="0 0 200 160" role="img" aria-label="一台星星图案的收音机">
        ${common}
        <rect x="38" y="58" width="124" height="78" rx="18" fill="url(#body-${id})" stroke="#243b3a" stroke-width="4" />
        <rect x="48" y="70" width="104" height="54" rx="12" fill="#fffaf0" stroke="#243b3a" stroke-width="3" />
        <circle cx="76" cy="97" r="18" fill="${c.light}" stroke="#243b3a" stroke-width="3" />
        <circle cx="76" cy="97" r="5" fill="${c.dark}" />
        <path d="M76 97 L88 84" stroke="#243b3a" stroke-width="3" stroke-linecap="round" />
        <g fill="none" stroke="#243b3a" stroke-width="3" stroke-linecap="round">
          <path d="M102 84 L132 84 M102 96 L132 96 M102 108 L124 108" />
        </g>
        <path d="M116 58 L132 32" stroke="#243b3a" stroke-width="4" stroke-linecap="round" />
        <circle cx="133" cy="30" r="4" fill="${c.dark}" stroke="#243b3a" stroke-width="3" />
        <g transform="translate(158 46) rotate(12)" fill="${c.light}" stroke="#243b3a" stroke-width="2.5">
          <path d="M0 -18 L5 -5 L18 0 L5 5 L0 18 L-5 5 L-18 0 L-5 -5 Z" />
        </g>
        <path d="M62 136 L54 144 M128 136 L136 144" stroke="#243b3a" stroke-width="4" stroke-linecap="round" />
        <g fill="${c.dark}" opacity=".7">
          <circle cx="46" cy="48" r="3" /><circle cx="168" cy="83" r="2.5" /><circle cx="34" cy="105" r="2" />
        </g>
      </svg>
    `;
  }

  if (id === "fan") {
    return `
      <svg class="machine-art" viewBox="0 0 200 160" role="img" aria-label="一台带月亮罩的风扇">
        ${common}
        <circle cx="100" cy="80" r="45" fill="url(#body-${id})" stroke="#243b3a" stroke-width="4" />
        <circle cx="100" cy="80" r="35" fill="#fffaf0" opacity=".9" />
        <g fill="none" stroke="#243b3a" stroke-width="2.5" opacity=".55">
          <circle cx="100" cy="80" r="42" />
          <circle cx="100" cy="80" r="29" />
          <path d="M100 38 L100 122 M58 80 L142 80 M70 50 L130 110 M130 50 L70 110" />
        </g>
        <g fill="${c.main}" stroke="#243b3a" stroke-width="3">
          <path d="M100 80 C92 66 92 48 100 40 C108 54 108 66 100 80 Z" />
          <path d="M100 80 C114 88 132 86 140 78 C126 70 112 72 100 80 Z" />
          <path d="M100 80 C92 94 94 112 102 120 C110 106 108 94 100 80 Z" />
          <path d="M100 80 C86 72 68 74 60 82 C74 90 88 88 100 80 Z" />
        </g>
        <circle cx="100" cy="80" r="8" fill="${c.dark}" stroke="#243b3a" stroke-width="3" />
        <path d="M100 125 L100 139 M78 139 L122 139" stroke="#243b3a" stroke-width="5" stroke-linecap="round" />
        <path d="M150 40 C146 34 154 30 150 22" fill="none" stroke="${c.dark}" stroke-width="3" stroke-linecap="round" opacity=".65" />
        <path d="M42 44 C38 38 46 34 42 26" fill="none" stroke="${c.dark}" stroke-width="3" stroke-linecap="round" opacity=".65" />
      </svg>
    `;
  }

  if (id === "mixer") {
    return `
      <svg class="machine-art" viewBox="0 0 200 160" role="img" aria-label="一台泡泡搅拌机">
        ${common}
        <ellipse cx="92" cy="134" rx="56" ry="10" fill="${c.dark}" opacity=".25" />
        <rect x="52" y="118" width="78" height="16" rx="8" fill="${c.main}" stroke="#243b3a" stroke-width="4" />
        <path d="M48 82 C48 110 62 120 92 120 C122 120 136 110 136 82 Z" fill="#fffaf0" stroke="#243b3a" stroke-width="4" />
        <path d="M54 88 C62 102 78 108 92 108 C110 108 124 100 130 86" fill="none" stroke="${c.light}" stroke-width="5" stroke-linecap="round" opacity=".8" />
        <path d="M104 36 L148 36 L148 94 C148 102 140 106 132 102 L104 88 Z" fill="url(#body-${id})" stroke="#243b3a" stroke-width="4" />
        <rect x="112" y="48" width="26" height="16" rx="6" fill="#fffaf0" stroke="#243b3a" stroke-width="3" />
        <circle cx="126" cy="76" r="6" fill="${c.dark}" stroke="#243b3a" stroke-width="3" />
        <path d="M132 92 L126 104 L138 104 L132 92 Z" fill="${c.main}" stroke="#243b3a" stroke-width="3" stroke-linejoin="round" />
        <path d="M72 82 C66 102 70 112 80 116 M92 82 C92 104 92 112 92 116 M112 82 C116 100 110 110 102 116" fill="none" stroke="#243b3a" stroke-width="4" stroke-linecap="round" />
        <g fill="${c.light}" stroke="#243b3a" stroke-width="2">
          <circle cx="64" cy="52" r="6" /><circle cx="42" cy="72" r="4" /><circle cx="54" cy="34" r="3" />
        </g>
      </svg>
    `;
  }

  if (id === "lamp") {
    return `
      <svg class="machine-art" viewBox="0 0 200 160" role="img" aria-label="一盏晨光台灯">
        ${common}
        <ellipse cx="100" cy="140" rx="58" ry="10" fill="${c.dark}" opacity=".22" />
        <path d="M64 132 L136 132 L128 122 L72 122 Z" fill="${c.main}" stroke="#243b3a" stroke-width="4" stroke-linejoin="round" />
        <path d="M100 122 L100 82 L142 52" fill="none" stroke="#243b3a" stroke-width="6" stroke-linecap="round" />
        <circle cx="100" cy="82" r="6" fill="${c.dark}" stroke="#243b3a" stroke-width="3" />
        <path d="M122 56 L158 38 L174 72 L140 88 Z" fill="url(#body-${id})" stroke="#243b3a" stroke-width="4" stroke-linejoin="round" />
        <path d="M140 88 C152 94 160 98 166 92" fill="none" stroke="#243b3a" stroke-width="4" stroke-linecap="round" />
        <circle cx="150" cy="66" r="10" fill="#fff3b0" stroke="#243b3a" stroke-width="3" />
        <g stroke="${c.dark}" stroke-width="3" stroke-linecap="round" opacity=".75">
          <path d="M150 92 L150 104 M132 96 L124 106 M168 96 L176 106 M144 110 L140 120 M158 108 L164 118" />
        </g>
        <path d="M74 44 C66 32 80 26 74 14" fill="none" stroke="${c.dark}" stroke-width="3" stroke-linecap="round" opacity=".55" />
      </svg>
    `;
  }

  if (id === "sewing") {
    return `
      <svg class="machine-art" viewBox="0 0 200 160" role="img" aria-label="一台彩虹缝纫机">
        ${common}
        <rect x="34" y="104" width="132" height="24" rx="10" fill="${c.main}" stroke="#243b3a" stroke-width="4" />
        <path d="M52 104 L52 54 L118 54 L118 76 L92 76 L92 104" fill="url(#body-${id})" stroke="#243b3a" stroke-width="4" stroke-linejoin="round" />
        <circle cx="68" cy="78" r="16" fill="#fffaf0" stroke="#243b3a" stroke-width="4" />
        <circle cx="68" cy="78" r="5" fill="${c.dark}" />
        <path d="M68 78 L79 68" stroke="#243b3a" stroke-width="3" stroke-linecap="round" />
        <rect x="104" y="62" width="38" height="12" rx="5" fill="${c.light}" stroke="#243b3a" stroke-width="3" />
        <path d="M136 74 L136 96 L128 104" fill="none" stroke="#243b3a" stroke-width="3" stroke-linecap="round" />
        <path d="M40 114 C62 108 78 122 100 114 C122 106 138 120 160 112" fill="none" stroke="${c.dark}" stroke-width="3" stroke-linecap="round" stroke-dasharray="5 5" />
        <rect x="48" y="30" width="16" height="20" rx="5" fill="${c.main}" stroke="#243b3a" stroke-width="3" />
        <path d="M56 30 L56 20" stroke="#243b3a" stroke-width="2.5" />
        <circle cx="56" cy="18" r="4" fill="${c.light}" stroke="#243b3a" stroke-width="2.5" />
      </svg>
    `;
  }

  if (id === "gate") {
    return `
      <svg class="machine-art" viewBox="0 0 200 160" role="img" aria-label="一座云门总闸">
        ${common}
        <rect x="46" y="34" width="108" height="104" rx="14" fill="url(#body-${id})" stroke="#243b3a" stroke-width="4" />
        <rect x="58" y="46" width="84" height="30" rx="8" fill="#fffaf0" stroke="#243b3a" stroke-width="3" />
        <path d="M66 61 L82 61 L90 51 L100 71 L110 56 L120 61 L134 61" fill="none" stroke="${c.dark}" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" />
        <circle cx="76" cy="100" r="14" fill="${c.light}" stroke="#243b3a" stroke-width="3" />
        <path d="M76 100 L86 90" stroke="#243b3a" stroke-width="3" stroke-linecap="round" />
        <circle cx="124" cy="100" r="14" fill="${c.light}" stroke="#243b3a" stroke-width="3" />
        <path d="M124 100 L114 90" stroke="#243b3a" stroke-width="3" stroke-linecap="round" />
        <rect x="88" y="88" width="24" height="30" rx="6" fill="${c.main}" stroke="#243b3a" stroke-width="3" />
        <path d="M100 92 L100 108" stroke="#243b3a" stroke-width="4" stroke-linecap="round" />
        <path d="M46 126 L154 126 M58 134 L142 134" stroke="#243b3a" stroke-width="5" stroke-linecap="round" opacity=".55" />
        <path d="M38 42 L30 34 M162 42 L170 34 M30 120 L38 112 M170 120 L162 112" stroke="${c.dark}" stroke-width="4" stroke-linecap="round" />
      </svg>
    `;
  }

  if (id === "printer") {
    return `
      <svg class="machine-art" viewBox="0 0 200 160" role="img" aria-label="一台云纹打印机">
        ${common}
        <rect x="42" y="62" width="116" height="62" rx="12" fill="url(#body-${id})" stroke="#243b3a" stroke-width="4" />
        <rect x="58" y="30" width="84" height="52" rx="5" fill="#fffaf0" stroke="#243b3a" stroke-width="3" />
        <path d="M70 44h60M70 56h48M70 68h55" stroke="${c.dark}" stroke-width="3" stroke-linecap="round" opacity=".55" />
        <path d="M54 62h92l-8-18H62Z" fill="${c.light}" stroke="#243b3a" stroke-width="3" stroke-linejoin="round" />
        <rect x="58" y="76" width="84" height="10" rx="5" fill="#243b3a" />
        <path d="M58 86h84l-10 20H68Z" fill="${c.main}" stroke="#243b3a" stroke-width="3" stroke-linejoin="round" />
        <path d="M76 106h42l-4 18H80Z" fill="#fffaf0" stroke="#243b3a" stroke-width="3" />
        <circle cx="134" cy="104" r="8" fill="${c.dark}" stroke="#243b3a" stroke-width="3" />
        <circle cx="154" cy="104" r="5" fill="${c.light}" stroke="#243b3a" stroke-width="2.5" />
        <path d="M48 136 L42 144 M152 136 L158 144" stroke="#243b3a" stroke-width="4" stroke-linecap="round" />
      </svg>
    `;
  }

  if (id === "oven") {
    return `
      <svg class="machine-art" viewBox="0 0 200 160" role="img" aria-label="一台暖风烤箱">
        ${common}
        <rect x="44" y="48" width="112" height="86" rx="16" fill="url(#body-${id})" stroke="#243b3a" stroke-width="4" />
        <rect x="58" y="62" width="84" height="42" rx="10" fill="#fffaf0" stroke="#243b3a" stroke-width="3" />
        <path d="M62 68h76v30H62Z" fill="${c.light}" opacity=".55" />
        <path d="M72 82 Q82 72 92 82 T112 82 T132 82" fill="none" stroke="${c.main}" stroke-width="4" stroke-linecap="round" />
        <rect x="58" y="112" width="84" height="8" rx="4" fill="#243b3a" />
        <circle cx="72" cy="108" r="7" fill="${c.main}" stroke="#243b3a" stroke-width="3" />
        <circle cx="128" cy="108" r="7" fill="${c.dark}" stroke="#243b3a" stroke-width="3" />
        <path d="M100 108 L100 100" stroke="#243b3a" stroke-width="3" stroke-linecap="round" />
        <path d="M72 38 C66 28 78 24 72 14 M96 38 C90 28 102 24 96 14 M120 38 C114 28 126 24 120 14" fill="none" stroke="${c.dark}" stroke-width="3" stroke-linecap="round" opacity=".6" />
        <path d="M48 136 L40 144 M152 136 L160 144" stroke="#243b3a" stroke-width="5" stroke-linecap="round" />
      </svg>
    `;
  }

  if (id === "piano") {
    return `
      <svg class="machine-art" viewBox="0 0 200 160" role="img" aria-label="一台雨声钢琴">
        ${common}
        <path d="M38 58 L152 42 L162 64 L48 82 Z" fill="url(#body-${id})" stroke="#243b3a" stroke-width="4" stroke-linejoin="round" />
        <path d="M48 82 L162 64 L158 100 L44 116 Z" fill="${c.main}" stroke="#243b3a" stroke-width="4" stroke-linejoin="round" />
        <path d="M48 82 L60 80 L56 112 L44 116 Z M72 78 L84 76 L80 108 L66 111 Z M96 74 L108 72 L104 104 L90 107 Z M120 70 L132 68 L128 100 L114 103 Z M144 66 L156 64 L152 96 L138 99 Z" fill="#fffaf0" stroke="#243b3a" stroke-width="2.5" />
        <path d="M66 82 L62 108 M90 79 L86 104 M114 76 L110 100 M138 73 L134 96" stroke="#243b3a" stroke-width="3" />
        <path d="M56 116 L50 142 M150 100 L158 138 M50 142 L170 142" stroke="#243b3a" stroke-width="5" stroke-linecap="round" />
        <g fill="none" stroke="${c.dark}" stroke-width="3" stroke-linecap="round">
          <path d="M48 48 C40 38 52 32 44 20" />
          <path d="M62 30 C56 22 66 18 60 10" opacity=".6" />
        </g>
        <g fill="${c.dark}">
          <circle cx="164" cy="42" r="4" /><circle cx="176" cy="30" r="2.5" />
        </g>
      </svg>
    `;
  }

  if (id === "beacon") {
    return `
      <svg class="machine-art" viewBox="0 0 200 160" role="img" aria-label="一座云海灯塔">
        ${common}
        <path d="M74 136 L86 62 L114 62 L126 136 Z" fill="url(#body-${id})" stroke="#243b3a" stroke-width="4" stroke-linejoin="round" />
        <path d="M78 136 L90 62 M122 136 L110 62" stroke="#fffaf0" stroke-width="5" opacity=".35" />
        <path d="M82 58 L118 58 L112 40 L88 40 Z" fill="${c.main}" stroke="#243b3a" stroke-width="4" stroke-linejoin="round" />
        <circle cx="100" cy="49" r="11" fill="#fff3b0" stroke="#243b3a" stroke-width="3" />
        <path d="M88 34 L76 18 L92 28 M112 34 L124 18 L108 28" fill="none" stroke="${c.dark}" stroke-width="3" stroke-linecap="round" />
        <path d="M70 136 L130 136 L140 148 L60 148 Z" fill="${c.dark}" stroke="#243b3a" stroke-width="4" stroke-linejoin="round" />
        <circle cx="100" cy="98" r="13" fill="#fffaf0" stroke="#243b3a" stroke-width="3" />
        <path d="M100 98 L108 90" stroke="#243b3a" stroke-width="3" stroke-linecap="round" />
        <path d="M84 78 L84 92 M116 78 L116 92" stroke="#243b3a" stroke-width="3" stroke-linecap="round" opacity=".5" />
        <g stroke="#fffaf0" stroke-width="4" stroke-linecap="round" opacity=".8">
          <path d="M70 30 L58 22 M130 30 L142 22 M64 44 L48 42" />
        </g>
      </svg>
    `;
  }

  return `
    <svg class="machine-art" viewBox="0 0 200 160" role="img" aria-label="一台天气钟">
      ${common}
      <circle cx="100" cy="82" r="48" fill="url(#body-${id})" stroke="#243b3a" stroke-width="4" />
      <circle cx="100" cy="82" r="38" fill="#fffaf0" stroke="#243b3a" stroke-width="3" />
      <g stroke="#243b3a" stroke-width="2.5" stroke-linecap="round">
        <path d="M100 52 L100 58 M100 106 L100 112 M70 82 L76 82 M124 82 L130 82" />
        <path d="M100 82 L100 62 M100 82 L116 90" />
      </g>
      <circle cx="100" cy="82" r="4" fill="${c.dark}" />
      <circle cx="76" cy="66" r="6" fill="${c.main}" stroke="#243b3a" stroke-width="2.5" />
      <path d="M54 82 C46 82 44 92 52 94 C54 102 66 102 68 94 C76 92 74 82 66 82 Z" fill="${c.light}" stroke="#243b3a" stroke-width="2.5" />
      <path d="M124 70 C118 70 116 78 122 80 C124 86 134 86 136 80 C142 78 140 70 134 70 Z" fill="${c.main}" stroke="#243b3a" stroke-width="2.5" />
      <path d="M78 126 L68 142 M122 126 L132 142" stroke="#243b3a" stroke-width="5" stroke-linecap="round" />
      <path d="M76 42 C76 32 88 32 88 42" fill="none" stroke="#243b3a" stroke-width="4" stroke-linecap="round" />
      <path d="M112 42 C112 32 124 32 124 42" fill="none" stroke="#243b3a" stroke-width="4" stroke-linecap="round" />
      <g fill="${c.dark}" opacity=".7">
        <circle cx="160" cy="48" r="3" /><circle cx="38" cy="55" r="2.5" /><circle cx="166" cy="116" r="2" />
      </g>
    </svg>
  `;
}

export function shopArt() {
  return `
    <svg class="shop-art" viewBox="0 0 360 300" role="img" aria-label="云海上的骰子补丁铺">
      <defs>
        <linearGradient id="island" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stop-color="#d8eee6" />
          <stop offset="1" stop-color="#9fd2c5" />
        </linearGradient>
        <linearGradient id="shop-roof" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stop-color="#ffb49d" />
          <stop offset="1" stop-color="#ff8162" />
        </linearGradient>
      </defs>
      <g opacity=".55" fill="#ffffff">
        <ellipse cx="54" cy="236" rx="58" ry="22" />
        <ellipse cx="92" cy="226" rx="42" ry="20" />
        <ellipse cx="300" cy="216" rx="52" ry="19" />
        <ellipse cx="335" cy="228" rx="38" ry="16" />
        <ellipse cx="28" cy="270" rx="46" ry="16" />
      </g>
      <path d="M78 196 C70 230 92 252 126 258 C168 266 232 264 274 248 C306 236 310 210 292 190 Z" fill="url(#island)" stroke="#243b3a" stroke-width="4" />
      <path d="M120 188 L120 118 L244 118 L244 190 Z" fill="#fff6e4" stroke="#243b3a" stroke-width="4" />
      <path d="M108 120 L188 72 L272 120 Z" fill="url(#shop-roof)" stroke="#243b3a" stroke-width="4" stroke-linejoin="round" />
      <path d="M118 120 L188 82 L262 120" fill="none" stroke="#fff6e4" stroke-width="5" stroke-linecap="round" opacity=".7" />
      <path d="M126 128 L252 128 L252 146 L126 146 Z" fill="#ffd36b" stroke="#243b3a" stroke-width="4" />
      <g fill="#ff8a6b" stroke="#243b3a" stroke-width="2">
        <path d="M126 146 Q138 160 150 146 Z" /><path d="M150 146 Q162 160 174 146 Z" /><path d="M174 146 Q186 160 198 146 Z" /><path d="M198 146 Q210 160 222 146 Z" /><path d="M222 146 Q234 160 246 146 Z" />
      </g>
      <rect x="154" y="158" width="56" height="34" rx="8" fill="#b9e7dc" stroke="#243b3a" stroke-width="3" />
      <rect x="136" y="166" width="10" height="26" rx="4" fill="#ffd8c9" stroke="#243b3a" stroke-width="3" />
      <rect x="218" y="166" width="10" height="26" rx="4" fill="#ffd8c9" stroke="#243b3a" stroke-width="3" />
      <circle cx="220" cy="214" r="22" fill="#fffaf0" stroke="#243b3a" stroke-width="4" />
      <g transform="translate(220 214) rotate(-10)" fill="#fffaf0" stroke="#243b3a" stroke-width="3">
        <rect x="-16" y="-16" width="32" height="32" rx="8" />
      </g>
      <g fill="#243b3a">
        <circle cx="214" cy="208" r="2.6" /><circle cx="226" cy="208" r="2.6" />
        <circle cx="220" cy="214" r="2.6" /><circle cx="214" cy="220" r="2.6" /><circle cx="226" cy="220" r="2.6" />
      </g>
      <path d="M72 196 C84 182 106 180 118 190" fill="none" stroke="#7bbfae" stroke-width="5" stroke-linecap="round" />
      <path d="M268 188 C284 178 306 182 314 196" fill="none" stroke="#7bbfae" stroke-width="5" stroke-linecap="round" />
      <g fill="#f4c65a" stroke="#243b3a" stroke-width="2">
        <circle cx="96" cy="146" r="7" /><circle cx="278" cy="154" r="5" />
      </g>
      <path d="M96 146 C96 134 108 134 108 146" fill="none" stroke="#2f8d72" stroke-width="3" stroke-linecap="round" />
      <path d="M70 104 C62 94 74 88 68 76 M84 100 C76 90 88 84 82 72" fill="none" stroke="#ffffff" stroke-width="4" stroke-linecap="round" opacity=".8" />
      <g transform="translate(286 92) rotate(8)" fill="#fffaf0" stroke="#243b3a" stroke-width="3">
        <rect x="-24" y="-24" width="48" height="48" rx="12" />
      </g>
      <g fill="#ff8a6b">
        <circle cx="278" cy="84" r="4" /><circle cx="294" cy="84" r="4" /><circle cx="286" cy="92" r="4" /><circle cx="278" cy="100" r="4" /><circle cx="294" cy="100" r="4" />
      </g>
    </svg>
  `;
}

export function pips(value, className = "") {
  const layouts = {
    1: [4],
    2: [0, 8],
    3: [0, 4, 8],
    4: [0, 2, 6, 8],
    5: [0, 2, 4, 6, 8],
    6: [0, 2, 3, 5, 6, 8],
  };
  const on = new Set(layouts[value] ?? []);
  return `<span class="pip-grid ${className}" aria-hidden="true">${Array.from(
    { length: 9 },
    (_, index) => `<i class="pip ${on.has(index) ? "is-on" : ""}"></i>`,
  ).join("")}</span>`;
}
