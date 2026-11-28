import { EXTRA_LEVELS } from "./levels-extra.js";

const BASE_LEVELS = [
  {
    id: "first-light",
    number: 1,
    chapter: 0,
    title: "第一缕光",
    subtitle: "把清晨交给第一朵花",
    hint: "拖动最内圈，让铜镜迎向光。",
    i18n: {
      en: {
        title: "First Light",
        subtitle: "Give the morning to the first flower",
        hint: "Turn the innermost ring so the brass mirror meets the light.",
      },
    },
    sunRays: [0],
    buds: [{ angle: 45, radius: 0.965, name: "花影1" }],
    rings: [
      { mirrors: [{ angle: 180, tilt: 31.7 }], start: 7 },
      { mirrors: [], start: 5 },
      { mirrors: [], start: 8 },
    ],
    par: 5,
  },
  {
    id: "twin-bloom",
    number: 2,
    chapter: 0,
    title: "双生花",
    subtitle: "两束光，两朵花",
    hint: "两束光需要两次不同的转折。",
    i18n: {
      en: {
        title: "Twin Bloom",
        subtitle: "Two beams, two flowers",
        hint: "Two beams need two different bends.",
      },
    },
    sunRays: [-45, 45],
    buds: [
      { angle: 210, radius: 0.965, name: "花影1" },
      { angle: 270, radius: 0.965, name: "花影2" },
    ],
    rings: [
      { mirrors: [{ angle: 150, tilt: 90 }], start: 7 },
      { mirrors: [{ angle: 105, tilt: 30 }], start: 0 },
      { mirrors: [{ angle: 285, tilt: 45 }], start: 2 },
    ],
    par: 8,
  },
  {
    id: "echo-gallery",
    number: 3,
    chapter: 0,
    title: "回声廊",
    subtitle: "绕一点远路",
    hint: "有时绕远一点，光才回得来。",
    i18n: {
      en: {
        title: "Echo Gallery",
        subtitle: "Take the longer way",
        hint: "Sometimes the light only returns when it goes the long way.",
      },
    },
    sunRays: [-90, 135],
    buds: [
      { angle: 300, radius: 0.965, name: "花影1" },
      { angle: 30, radius: 0.965, name: "花影2" },
    ],
    rings: [
      { mirrors: [{ angle: 90, tilt: 30 }], start: 22 },
      { mirrors: [{ angle: 300, tilt: 150 }], start: 2 },
      { mirrors: [], start: 14 },
    ],
    par: 9,
  },
  {
    id: "two-lamps",
    number: 4,
    chapter: 0,
    title: "两盏灯",
    subtitle: "灯影在纸廊里相碰",
    hint: "两束光在纸廊里会互相让路。",
    i18n: {
      en: {
        title: "Two Lamps",
        subtitle: "Lantern shadows meet in the paper hall",
        hint: "The two beams make room for each other.",
      },
    },
    sunRays: [45, 180],
    buds: [
      { angle: 30, radius: 0.965, name: "花影1" },
      { angle: 180, radius: 0.965, name: "花影2" },
    ],
    rings: [
      { mirrors: [{ angle: 0, tilt: 0 }], start: 17 },
      { mirrors: [{ angle: 210, tilt: 135 }], start: 7 },
      { mirrors: [], start: 3 },
    ],
    par: 11,
  },
  {
    id: "three-windows",
    number: 5,
    chapter: 0,
    title: "三扇窗",
    subtitle: "三束光各有去处",
    hint: "三束光分别寻找自己的花苞。",
    i18n: {
      en: {
        title: "Three Windows",
        subtitle: "Three beams, three destinations",
        hint: "Send each beam to its own bud.",
      },
    },
    sunRays: [-45, 210, 330],
    buds: [
      { angle: 225, radius: 0.965, name: "花影1" },
      { angle: 210, radius: 0.965, name: "花影2" },
      { angle: 315, radius: 0.965, name: "花影3" },
    ],
    rings: [
      {
        mirrors: [
          { angle: 240, tilt: 45 },
          { angle: 135, tilt: 90 },
        ],
        start: 6,
      },
      { mirrors: [{ angle: 345, tilt: 0 }], start: 14 },
      { mirrors: [{ angle: 345, tilt: 120 }], start: 12 },
    ],
    par: 11,
  },
  {
    id: "dusk",
    number: 6,
    chapter: 0,
    title: "薄暮",
    subtitle: "在日落前留住光",
    hint: "有一面镜子会把光送回外圈。",
    i18n: {
      en: {
        title: "Dusk",
        subtitle: "Keep the light before sunset",
        hint: "One mirror sends the beam back to the outer ring.",
      },
    },
    sunRays: [135, 90],
    buds: [
      { angle: 90, radius: 0.965, name: "花影1" },
      { angle: 45, radius: 0.965, name: "花影2" },
    ],
    rings: [
      { mirrors: [{ angle: 45, tilt: 0 }], start: 15 },
      { mirrors: [{ angle: 60, tilt: 0 }], start: 17 },
      { mirrors: [], start: 19 },
    ],
    par: 12,
  },
  {
    id: "folded-petal",
    number: 7,
    chapter: 0,
    title: "折瓣",
    subtitle: "让光在花心里多停一会儿",
    hint: "先让中间两圈接力，再照顾外圈。",
    i18n: {
      en: {
        title: "Folded Petal",
        subtitle: "Let the light rest in the flower's heart",
        hint: "Let the middle two rings relay before the outer one.",
      },
    },
    sunRays: [225, 180],
    buds: [
      { angle: 240, radius: 0.965, name: "花影1" },
      { angle: 225, radius: 0.965, name: "花影2" },
    ],
    rings: [
      { mirrors: [{ angle: 120, tilt: 135 }], start: 12 },
      { mirrors: [{ angle: 15, tilt: 90 }], start: 11 },
      { mirrors: [{ angle: 120, tilt: 0 }], start: 10 },
    ],
    par: 13,
  },
  {
    id: "midday-knot",
    number: 8,
    chapter: 0,
    title: "正午结",
    subtitle: "最亮的时候也最容易看错",
    hint: "不要让最短的路线骗了你。",
    i18n: {
      en: {
        title: "Midday Knot",
        subtitle: "The brightest hour is easiest to misread",
        hint: "Do not let the shortest route fool you.",
      },
    },
    sunRays: [225, 255, 150],
    buds: [
      { angle: 150, radius: 0.965, name: "花影1" },
      { angle: 225, radius: 0.965, name: "花影2" },
      { angle: 105, radius: 0.965, name: "花影3" },
    ],
    rings: [
      {
        mirrors: [
          { angle: 165, tilt: 135 },
          { angle: 240, tilt: 90 },
        ],
        start: 5,
      },
      { mirrors: [{ angle: 180, tilt: 90 }], start: 17 },
      { mirrors: [{ angle: 240, tilt: 135 }], start: 10 },
    ],
    par: 14,
  },
  {
    id: "rain-mirror",
    number: 9,
    chapter: 0,
    title: "雨镜",
    subtitle: "雨声把方向弄乱了",
    hint: "让光绕过雨滴留下的黑刺。",
    i18n: {
      en: {
        title: "Rain Mirror",
        subtitle: "The rain has tangled the directions",
        hint: "Guide the light around the black thorns left by the rain.",
      },
    },
    sunRays: [180, 255, 240],
    buds: [
      { angle: 45, radius: 0.965, name: "花影1" },
      { angle: 210, radius: 0.965, name: "花影2" },
      { angle: 255, radius: 0.965, name: "花影3" },
    ],
    rings: [
      {
        mirrors: [
          { angle: 270, tilt: 150 },
          { angle: 285, tilt: 135 },
        ],
        start: 13,
      },
      {
        mirrors: [
          { angle: 0, tilt: 120 },
          { angle: 165, tilt: 90 },
        ],
        start: 16,
      },
      { mirrors: [{ angle: 15, tilt: 150 }], start: 17 },
    ],
    par: 14,
  },
  {
    id: "glass-wasp",
    number: 10,
    chapter: 0,
    title: "琉璃蜂",
    subtitle: "它把光藏进了翅膀",
    hint: "试着从下方折回一束光。",
    i18n: {
      en: {
        title: "Glass Wasp",
        subtitle: "It hid the light in its wings",
        hint: "Try folding a beam back from below.",
      },
    },
    sunRays: [45, 75, 60],
    buds: [
      { angle: 45, radius: 0.965, name: "花影1" },
      { angle: 60, radius: 0.965, name: "花影2" },
      { angle: 240, radius: 0.965, name: "花影3" },
    ],
    rings: [
      {
        mirrors: [
          { angle: 255, tilt: 45 },
          { angle: 345, tilt: 30 },
        ],
        start: 19,
      },
      { mirrors: [{ angle: 330, tilt: 90 }], start: 14 },
      { mirrors: [{ angle: 165, tilt: 135 }], start: 2 },
    ],
    par: 17,
  },
  {
    id: "cicada-song",
    number: 11,
    chapter: 0,
    title: "蝉声",
    subtitle: "最后一面镜子藏在声音里",
    hint: "三束光里只有一束能走到最后。",
    i18n: {
      en: {
        title: "Cicada Song",
        subtitle: "The last mirror hides in the sound",
        hint: "Only one of the three beams can reach the end.",
      },
    },
    sunRays: [90, 30, 60],
    buds: [
      { angle: 135, radius: 0.965, name: "花影1" },
      { angle: 30, radius: 0.965, name: "花影2" },
      { angle: 300, radius: 0.965, name: "花影3" },
    ],
    rings: [
      {
        mirrors: [
          { angle: 270, tilt: 0 },
          { angle: 270, tilt: 120 },
        ],
        start: 2,
      },
      {
        mirrors: [
          { angle: 240, tilt: 90 },
          { angle: 300, tilt: 120 },
        ],
        start: 11,
      },
      { mirrors: [{ angle: 330, tilt: 30 }], start: 14 },
    ],
    par: 27,
  },
  {
    id: "dayring",
    number: 12,
    chapter: 0,
    title: "昼环",
    subtitle: "让整座花园同时醒来",
    hint: "让三束光在花心交叉。",
    i18n: {
      en: {
        title: "Zhouhuan",
        subtitle: "Wake the whole garden at once",
        hint: "Let the three beams cross at the heart of the garden.",
      },
    },
    sunRays: [0, 165, 60],
    buds: [
      { angle: 30, radius: 0.965, name: "花影1" },
      { angle: 240, radius: 0.965, name: "花影2" },
      { angle: 75, radius: 0.965, name: "花影3" },
    ],
    rings: [
      {
        mirrors: [
          { angle: 90, tilt: 90 },
          { angle: 285, tilt: 30 },
        ],
        start: 21,
      },
      {
        mirrors: [
          { angle: 45, tilt: 150 },
          { angle: 165, tilt: 135 },
        ],
        start: 21,
      },
      { mirrors: [{ angle: 60, tilt: 120 }], start: 1 },
    ],
    par: 27,
  },
];

export const LEVELS = [...BASE_LEVELS, ...EXTRA_LEVELS];
