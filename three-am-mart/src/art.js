const iconPaths = {
  gear: `
    <circle cx="12" cy="12" r="3.2"/>
    <path d="M12 3.2v2.2M12 18.6v2.2M3.2 12h2.2M18.6 12h2.2M5.8 5.8l1.6 1.6M16.6 16.6l1.6 1.6M18.2 5.8l-1.6 1.6M7.4 16.6l-1.6 1.6"/>
  `,
  book: `
    <path d="M5 4.5h9.2a3.8 3.8 0 0 1 3.8 3.8V20H8.8A3.8 3.8 0 0 1 5 16.2V4.5Z"/>
    <path d="M5 16.2A3.8 3.8 0 0 1 8.8 12H18"/>
    <path d="M8.2 8h5.4M8.2 11h3.8"/>
  `,
  sound: `
    <path d="M4 9.2h3.5L12 5.4v13.2l-4.5-3.8H4V9.2Z"/>
    <path d="M15.2 9a4.2 4.2 0 0 1 0 6M17.8 6.5a7.8 7.8 0 0 1 0 11"/>
  `,
  mute: `
    <path d="M4 9.2h3.5L12 5.4v13.2l-4.5-3.8H4V9.2Z"/>
    <path d="m15.2 9.5 4.4 5M19.6 9.5l-4.4 5"/>
  `,
  share: `
    <circle cx="17.5" cy="5.5" r="2.5"/>
    <circle cx="6.5" cy="12" r="2.5"/>
    <circle cx="17.5" cy="18.5" r="2.5"/>
    <path d="m8.7 10.8 6.6-4M8.7 13.2l6.6 4"/>
  `,
  check: `<path d="m5 12.5 4.2 4.1L19 6.8"/>`,
  cross: `<path d="m6 6 12 12M18 6 6 18"/>`,
  arrow: `<path d="M5 12h13M13 6l6 6-6 6"/>`,
  home: `<path d="m4 11 8-6.5 8 6.5v8.5h-5.5v-5h-5v5H4V11Z"/>`,
  coin: `
    <ellipse cx="12" cy="7" rx="7" ry="3"/>
    <path d="M5 7v5c0 1.7 3.1 3 7 3s7-1.3 7-3V7"/>
    <path d="M5 12v5c0 1.7 3.1 3 7 3s7-1.3 7-3v-5"/>
  `,
  clock: `
    <circle cx="12" cy="12" r="8"/>
    <path d="M12 7.5V12l3.2 2"/>
  `,
  rule: `
    <path d="M6 3.8h9l3 3V20H6V3.8Z"/>
    <path d="M9 8.2h6M9 11.5h6M9 14.8h3.5"/>
  `,
  rain: `
    <path d="M7 14.5a4 4 0 0 1 .2-8 5.6 5.6 0 0 1 10.6 1.8A3.4 3.4 0 0 1 17.5 15H7Z"/>
    <path d="m8 18-1 2M12 18l-1 2M16 18l-1 2"/>
  `,
  star: `<path d="m12 3.5 2.6 5.3 5.9.9-4.3 4.1 1 5.8-5.2-2.8-5.2 2.8 1-5.8-4.3-4.1 5.9-.9L12 3.5Z"/>`,
  refresh: `<path d="M19 8.5A7.5 7.5 0 1 0 19.5 15"/><path d="M19 4v5h-5"/>`,
  box: `
    <path d="m4 8 8-4 8 4-8 4-8-4Z"/>
    <path d="M4 8v8l8 4 8-4V8M12 12v8"/>
  `,
  eye: `
    <path d="M3.5 12s3.1-5.2 8.5-5.2 8.5 5.2 8.5 5.2-3.1 5.2-8.5 5.2S3.5 12 3.5 12Z"/>
    <circle cx="12" cy="12" r="2.2"/>
  `,
  door: `
    <path d="M5 20V5.2c0-.7.5-1.2 1.2-1.2h11.6c.7 0 1.2.5 1.2 1.2V20"/>
    <path d="M3.5 20h17M8 20V7h8v13"/>
    <circle cx="13.6" cy="13.4" r=".8" fill="currentColor" stroke="none"/>
  `,
};

export function icon(name, className = "") {
  const path = iconPaths[name] || iconPaths.rule;
  return `<svg class="icon ${className}" viewBox="0 0 24 24" aria-hidden="true">${path}</svg>`;
}

const itemArtMap = {
  salt: `
    <svg viewBox="0 0 64 64" aria-hidden="true">
      <path d="M17 14h30l3 39H14l3-39Z" fill="#d8d3c2"/>
      <path d="M17 14h30l-2 9H19l-2-9Z" fill="#ece6d4"/>
      <path d="M15 37h34" stroke="#b9aa94" stroke-width="1.5"/>
      <path d="M17 20h30" stroke="#b34d40" stroke-width="2.4" stroke-dasharray="4 3"/>
      <circle cx="26" cy="29" r="1.2" fill="#a69a83"/>
      <circle cx="35" cy="44" r="1.1" fill="#a69a83"/>
      <circle cx="39" cy="30" r="1.2" fill="#a69a83"/>
      <path d="M22 51h20" stroke="#9b8e79" stroke-width="1" opacity=".7"/>
    </svg>
  `,
  milk: `
    <svg viewBox="0 0 64 64" aria-hidden="true">
      <path d="M21 17 27 9h18l5 8v40H21V17Z" fill="#e9e2cf"/>
      <path d="m27 9 5 8h18l-4-8H27Z" fill="#b9d3ce"/>
      <path d="M20 23h34v11H20z" fill="#6d9f99"/>
      <path d="M24 38h22v18H24z" fill="#e4ddca"/>
      <path d="M27 42h16M27 46h12M27 50h9" stroke="#9b9c8d" stroke-width="1.4"/>
      <path d="M20 17h34" stroke="#b9aa94" stroke-width="1"/>
    </svg>
  `,
  can: `
    <svg viewBox="0 0 64 64" aria-hidden="true">
      <ellipse cx="32" cy="16" rx="17" ry="5" fill="#e8b6a1"/>
      <path d="M15 16v32c0 2.8 7.6 5 17 5s17-2.2 17-5V16" fill="#a84034"/>
      <ellipse cx="32" cy="16" rx="17" ry="5" fill="#d0604d"/>
      <ellipse cx="32" cy="16" rx="12" ry="2.8" fill="#e8b6a1" opacity=".45"/>
      <path d="M19 29h26v12H19z" fill="#e7d3aa"/>
      <path d="M23 33h18M24 37h14" stroke="#71392e" stroke-width="1.4"/>
      <path d="M15 25h34M15 42h34" stroke="#7e2d27" stroke-width="1" opacity=".55"/>
    </svg>
  `,
  umbrella: `
    <svg viewBox="0 0 64 64" aria-hidden="true">
      <path d="M8 30c2-12 12-20 24-20s22 8 24 20c-4-3-8-3-12 0-4-3-8-3-12 0-4-3-8-3-12 0-4-3-8-3-12 0Z" fill="#263a3b"/>
      <path d="M32 10v29" stroke="#685f4b" stroke-width="2.2"/>
      <path d="M32 39v7c0 6-9 6-9 0" fill="none" stroke="#685f4b" stroke-width="2.2"/>
      <path d="M19 13c4 2 7 6 8 12M45 13c-4 2-7 6-8 12" stroke="#526e69" stroke-width="1.2" opacity=".8"/>
    </svg>
  `,
  paper: `
    <svg viewBox="0 0 64 64" aria-hidden="true">
      <path d="M10 18h44v30H10z" fill="#cfc6b1"/>
      <path d="M12 15h40v31H12z" fill="#e5ddcb"/>
      <path d="M17 22h16v8H17z" fill="#8f9b8c"/>
      <path d="M18 27h14" stroke="#d8d0be" stroke-width="1"/>
      <path d="M17 34h29M17 38h25M17 42h27" stroke="#918b7c" stroke-width="1"/>
      <path d="M36 21h9M36 24h8" stroke="#918b7c" stroke-width=".8"/>
    </svg>
  `,
  lighter: `
    <svg viewBox="0 0 64 64" aria-hidden="true">
      <path d="M23 25h21v30H23V25Z" fill="#a93e35"/>
      <path d="M23 25h21v6H23z" fill="#7f2e28"/>
      <path d="M28 18h8v7h-8z" fill="#8e9388"/>
      <path d="M33 9c5 4 4 7 1 10 3-1 6-4 4-8 5 3 7 8 3 12-2.3 2.3-8.8 2.4-11-.8-1.6-2.4.2-5 3-13.2Z" fill="#e6b86b"/>
      <path d="M31 18c2-1 4-2 4-4" stroke="#f3d69e" stroke-width="1.2"/>
      <path d="M27 34h13M27 38h13" stroke="#d99a85" stroke-width="1.2" opacity=".6"/>
    </svg>
  `,
  onigiri: `
    <svg viewBox="0 0 64 64" aria-hidden="true">
      <path d="M32 8 57 52H7L32 8Z" fill="#eae4d5"/>
      <path d="M32 18 47 45H17l15-27Z" fill="#f3edde"/>
      <path d="M24 36h16v18H24z" fill="#2e4038"/>
      <path d="M24 37h16" stroke="#1f302a" stroke-width="1.4"/>
      <circle cx="32" cy="43" r="1.2" fill="#607568"/>
      <circle cx="29" cy="47" r="1" fill="#607568"/>
      <circle cx="35" cy="48" r="1" fill="#607568"/>
    </svg>
  `,
  tape: `
    <svg viewBox="0 0 64 64" aria-hidden="true">
      <circle cx="32" cy="32" r="23" fill="#2d3a38"/>
      <circle cx="32" cy="32" r="12" fill="#0b1b1a"/>
      <circle cx="32" cy="32" r="17" fill="none" stroke="#52625c" stroke-width="1.2"/>
      <path d="M15 25c7-8 21-10 31-3" stroke="#6b7a72" stroke-width="1" opacity=".7"/>
      <path d="m48 39 9 11-8 4-8-11" fill="#3e4c48"/>
    </svg>
  `,
};

export function itemArt(id) {
  return itemArtMap[id] || itemArtMap.salt;
}

function eyesMarkup(eyes) {
  if (eyes === "closed") {
    return `
      <path d="M87 80c3-2 6-2 9 0M104 80c3-2 6-2 9 0" fill="none" stroke="#2b2a25" stroke-width="1.8" stroke-linecap="round"/>
    `;
  }
  if (eyes === "too_many") {
    return `
      <circle cx="87" cy="77" r="2" fill="#24241f"/>
      <circle cx="96" cy="80" r="2" fill="#24241f"/>
      <circle cx="105" cy="77" r="2" fill="#24241f"/>
      <circle cx="113" cy="80" r="2" fill="#24241f"/>
    `;
  }
  return `
    <circle cx="91" cy="79" r="2.4" fill="#24241f"/>
    <circle cx="109" cy="79" r="2.4" fill="#24241f"/>
    <circle cx="91.8" cy="78.2" r=".7" fill="#e6d8bd" opacity=".65"/>
    <circle cx="109.8" cy="78.2" r=".7" fill="#e6d8bd" opacity=".65"/>
  `;
}

export function figure(customer, options = {}) {
  const traits = customer?.traits || {
    shadow: true,
    reflection: 1,
    outfit: "suit",
    eyes: "normal",
  };
  const look = customer?.look || {
    coat: "#53625a",
    hood: false,
    hat: true,
    glasses: false,
  };
  const showShadow = options.shadow !== false && traits.shadow !== false;
  const skin = options.skin || "#b79d80";
  const coat = look.coat || "#53625a";
  const darkCoat = shade(coat, -18);
  const lightCoat = shade(coat, 17);
  const isVest = traits.outfit === "vest";
  const className = options.className ? ` ${options.className}` : "";

  return `
    <svg class="figure${className}" viewBox="0 0 200 340" role="img" aria-label="夜班客人">
      ${showShadow ? '<ellipse class="figure__shadow" cx="100" cy="324" rx="58" ry="9"/>' : ""}
      <path d="M73 226 61 311c-2 8 4 13 12 12l10-2 6-88M127 226l12 85c2 8-4 13-12 12l-10-2-6-88" fill="${shade(coat, -25)}"/>
      <path d="M67 302h24v17H60c-4 0-6-4-4-7l11-10ZM109 302h24l7 10c2 3 0 7-4 7H109v-17Z" fill="#171d1b"/>
      <path d="M67 126c7-15 20-23 33-23s26 8 33 23l9 76c-9 15-24 25-42 25s-33-10-42-25l9-76Z" fill="${coat}"/>
      <path d="M67 126c7-15 20-23 33-23 9 0 18 3 25 10l-5 112c-6 3-13 5-20 5-18 0-33-10-42-25l9-79Z" fill="${lightCoat}" opacity=".24"/>
      <path d="M73 142 53 228c-2 8 4 14 12 14 7 0 12-6 12-13l9-77M127 142l20 86c2 8-4 14-12 14-7 0-12-6-12-13l-9-77" fill="${coat}"/>
      <path d="M76 145c-6 21-9 44-9 70M124 145c6 21 9 44 9 70" stroke="${shade(coat, -15)}" stroke-width="2" fill="none" opacity=".65"/>
      <path d="M83 111c0-16 7-28 17-28s17 12 17 28v20H83v-20Z" fill="${skin}"/>
      <path d="M83 112c-4-14 4-27 17-29 12-2 21 7 21 22 0 7-4 14-4 14l-34 1v-8Z" fill="#2a2b27"/>
      <path d="M92 127c4 3 12 3 16 0" fill="none" stroke="${shade(skin, -25)}" stroke-width="1.4" stroke-linecap="round"/>
      ${eyesMarkup(traits.eyes)}
      ${
        look.glasses
          ? `
        <circle cx="91" cy="79" r="7.5" fill="none" stroke="#3c403b" stroke-width="1.4"/>
        <circle cx="109" cy="79" r="7.5" fill="none" stroke="#3c403b" stroke-width="1.4"/>
        <path d="M98.5 79h3M83.5 78l-4-1M116.5 78l4-1" fill="none" stroke="#3c403b" stroke-width="1.2"/>
      `
          : ""
      }
      ${
        look.hood
          ? `
        <path d="M76 103c-8-13-4-33 9-45 12-11 30-9 39 5 9 14 5 31-5 43l-8-17c-6 5-18 5-25 0l-10 14Z" fill="${isVest ? shade(coat, -8) : shade(coat, -15)}"/>
        <path d="M85 96c2-15 8-24 17-24 10 0 17 10 18 24" fill="none" stroke="${shade(coat, 18)}" stroke-width="2" opacity=".55"/>
      `
          : ""
      }
      ${
        look.hat
          ? `
        <ellipse cx="100" cy="55" rx="35" ry="7" fill="${shade(coat, -22)}"/>
        <path d="M78 54c0-16 7-27 22-27s22 11 22 27H78Z" fill="${shade(coat, -12)}"/>
        <path d="M83 51c5-4 29-4 34 0" fill="none" stroke="${shade(coat, 14)}" stroke-width="2" opacity=".6"/>
      `
          : ""
      }
      ${
        isVest
          ? `
        <path d="M70 166h60v9H70zM79 187h42v8H79z" fill="#f4d26a" opacity=".88"/>
        <path d="M100 143v78" stroke="${shade(coat, -32)}" stroke-width="1.6"/>
        <path d="M83 202h34v7H83z" fill="${shade(coat, -18)}" opacity=".72"/>
          `
          : `
        <path d="M100 145v77" stroke="${darkCoat}" stroke-width="1.6" opacity=".55"/>
        <path d="M84 173h32" stroke="${darkCoat}" stroke-width="1.2" opacity=".4"/>
      `
      }
      <circle cx="100" cy="152" r="2" fill="${shade(coat, 35)}" opacity=".65"/>
      <circle cx="100" cy="171" r="2" fill="${shade(coat, 35)}" opacity=".65"/>
      <path d="M100 4c31 0 57 29 57 64" fill="none" stroke="#f2b45f" stroke-width="1.2" opacity=".16"/>
    </svg>
  `;
}

function shade(hex, amount) {
  const value = hex.replace("#", "");
  const normalized =
    value.length === 3
      ? value
          .split("")
          .map((letter) => letter + letter)
          .join("")
      : value;
  const number = Number.parseInt(normalized, 16);
  if (!Number.isFinite(number)) return hex;
  const clamp = (n) => Math.max(0, Math.min(255, Math.round(n)));
  const r = clamp(((number >> 16) & 255) + amount);
  const g = clamp(((number >> 8) & 255) + amount);
  const b = clamp((number & 255) + amount);
  return `#${((r << 16) | (g << 8) | b).toString(16).padStart(6, "0")}`;
}
