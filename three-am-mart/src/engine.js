// 末班加油站 · 规则、库存与经营核心
// 纯逻辑，不依赖 DOM。界面层可替换，后续便于移植到微信小游戏。

export const STORY_NIGHTS = 8;
export const FINAL_NIGHT = STORY_NIGHTS;

export const ENDINGS = {
  keeper: {
    id: "keeper",
    title: "灯还亮着",
    sub: "你把每一张车牌都看清了。",
    note:
      "白鹭坡的顶棚灯没有灭。老周回来接班时，看见值班卡背面多了一行字：“车牌都看清了，没人被错放过去。”",
  },
  rain: {
    id: "rain",
    title: "雨停了",
    sub: "你活到了白鹭坡的第九个清晨。",
    note:
      "白鹭坡加油站的顶棚还亮着。你把值班卡翻到最后一页，发现背面有一行铅笔字：“谢谢你，没有把每一个司机都当成怪物。”",
  },
  relief: {
    id: "relief",
    title: "换班的人",
    sub: "你撑到了天亮，也留下了几笔说不清的账。",
    note:
      "接班的年轻人翻开值班卡，先看见你划掉的几行错账。他没有问，只把卡压回收银机下面，像老周当初那样。",
  },
};

export function endingFor(profile) {
  const perfect = Math.max(0, Number(profile?.perfectNights) || 0);
  const mistakes = Math.max(0, Number(profile?.totalMistakes) || 0);
  if (perfect >= 6) return ENDINGS.keeper.id;
  if (mistakes <= 8) return ENDINGS.rain.id;
  return ENDINGS.relief.id;
}

export const ITEMS = {
  salt: {
    id: "salt",
    name: "融雪盐",
    price: 2,
    tags: ["white", "road"],
    note: "白色编织袋，封口有一道黑色警示条。",
  },
  milk: {
    id: "milk",
    name: "牛奶",
    price: 6,
    tags: ["white", "drink", "cold"],
    note: "冷藏柜最里面那一排。",
  },
  can: {
    id: "can",
    name: "红豆罐头",
    price: 8,
    tags: ["red", "food", "glass"],
    note: "玻璃瓶装，标签甜得发苦。",
  },
  umbrella: {
    id: "umbrella",
    name: "黑伞",
    price: 18,
    tags: ["black"],
    note: "伞柄上刻着一个褪色的名字。",
  },
  paper: {
    id: "paper",
    name: "公路地图",
    price: 3,
    tags: ["paper"],
    note: "路线永远绕回白鹭坡。",
  },
  lighter: {
    id: "lighter",
    name: "打火机",
    price: 4,
    tags: ["red", "small"],
    note: "红色外壳，火苗是冷的。",
  },
  onigiri: {
    id: "onigiri",
    name: "饭团",
    price: 7,
    tags: ["white", "food", "cold"],
    note: "海苔有点潮。",
  },
  tape: {
    id: "tape",
    name: "胶带",
    price: 5,
    tags: ["black", "small"],
    note: "前任店长留下的最后一卷。",
  },
};

export const ITEM_ORDER = [
  "salt",
  "milk",
  "can",
  "umbrella",
  "paper",
  "lighter",
  "onigiri",
  "tape",
];

export const RULES = {
  plate: {
    id: "plate",
    no: "一",
    title: "泥牌车",
    text: "车牌被泥遮住、看不清号码的车，不要结账。请司机把车停回外侧。",
    short: "车牌看不清 → 不结账",
  },
  counter: {
    id: "counter",
    no: "二",
    title: "找零",
    text: "找零放在柜台上，不要递到对方手里。",
    short: "找零放柜台",
  },
  pump: {
    id: "pump",
    no: "三",
    title: "一号枪停用",
    text: "1 号加油枪今晚停用。司机要求用 1 号枪结账时，请他改去 2 号枪。",
    short: "1 号枪 → 改去 2 号",
  },
  bottle: {
    id: "bottle",
    no: "四",
    title: "玻璃瓶",
    text: "凌晨三点以后，玻璃瓶装饮料不出售。请客人换纸盒或塑料瓶。",
    short: "03:00 后 → 不卖玻璃瓶",
  },
  secondVisit: {
    id: "secondVisit",
    no: "五",
    title: "二次进站",
    text: "同一辆车一晚第二次进站时，停止交易。请司机明晚再来。",
    short: "同一车第二次 → 不交易",
  },
  headlights: {
    id: "headlights",
    no: "六",
    title: "大灯未灭",
    text: "车的大灯还亮着时，不结账。请司机先熄火。",
    short: "大灯亮 → 先熄火",
  },
  cold: {
    id: "cold",
    no: "七",
    title: "冷藏品",
    text: "03:10 以后，冷藏柜里的商品不出售。",
    short: "03:10 后 → 不卖冷藏",
  },
  ticket: {
    id: "ticket",
    no: "八",
    title: "手写小票",
    text: "手写小票一律不结账。只认收银机打印的单子。",
    short: "手写小票 → 不结账",
  },
  trunk: {
    id: "trunk",
    no: "九",
    title: "后备箱",
    text: "后备箱没有关好的车，不结账。请司机先关好。",
    short: "后备箱开着 → 不结账",
  },
  radio: {
    id: "radio",
    no: "十",
    title: "车内广播",
    text: "车内广播念出你的名字时，停止交易。",
    short: "广播念名字 → 停止交易",
  },
};

export const NIGHT_RULES = {
  1: ["plate", "counter"],
  2: ["plate", "counter", "pump", "bottle"],
  3: ["plate", "counter", "pump", "bottle", "secondVisit"],
  4: [
    "plate",
    "counter",
    "pump",
    "bottle",
    "secondVisit",
    "headlights",
    "cold",
  ],
  5: [
    "plate",
    "counter",
    "pump",
    "bottle",
    "secondVisit",
    "headlights",
    "cold",
    "ticket",
  ],
  6: [
    "plate",
    "counter",
    "pump",
    "bottle",
    "secondVisit",
    "headlights",
    "cold",
    "ticket",
    "trunk",
  ],
  7: [
    "plate",
    "counter",
    "pump",
    "bottle",
    "secondVisit",
    "headlights",
    "cold",
    "ticket",
    "trunk",
    "radio",
  ],
  8: [
    "plate",
    "counter",
    "pump",
    "bottle",
    "secondVisit",
    "headlights",
    "cold",
    "ticket",
    "trunk",
    "radio",
  ],
};

export const NIGHT_NOTES = {
  1: "第一条：车牌看不清，就不要结账。",
  2: "第三张：1 号枪停用；三点以后，玻璃瓶不出售。",
  3: "最后一张：同一辆车第二次进站，不再交易。",
  4: "第四张：大灯未灭的车不结账；03:10 后冷藏品不出售。",
  5: "第五张：手写小票一律不结账。",
  6: "第六张：后备箱没关好的车不结账。",
  7: "第七张：车内广播念出你的名字，立刻停止交易。",
  8: "最后一班：十张值班卡同时生效。",
};

export const NIGHT_STORY = {
  1: "上一班的老周把值班卡压在收银机下面。第一张只有两条，纸边还带着柴油味。",
  2: "雨下了一整晚。加油机顶棚漏水，值班卡多出了两页。",
  3: "墙上的钟停在 02:55。最后一页写着：同一辆车，一晚只做一次生意。",
  4: "03:00 的顶棚灯开始闪。司机把大灯留在远光，冷藏柜却自己开了一格。",
  5: "打印机吐出一张手写小票，字迹和前任站员一样。",
  6: "一辆车的后备箱一直开着，里面堆着没有标签的纸箱。",
  7: "电台没有信号。广播里却有人在叫你的名字。",
  8: "天亮前最后一班。白鹭坡外的雾把公路吞掉了半截。",
};

export const NIGHT_WHOLESALE = {
  1: 5,
  2: 6,
  3: 5,
  4: 6,
  5: 7,
  6: 7,
  7: 8,
  8: 9,
};

export const NIGHT_ALLOWANCE = {
  1: 4,
  2: 5,
  3: 6,
  4: 6,
  5: 7,
  6: 7,
  7: 8,
  8: 9,
};

export const NIGHT_TARGET = {
  1: 30,
  2: 18,
  3: 14,
  4: 30,
  5: 11,
  6: 20,
  7: 20,
  8: 16,
};

export const UPGRADES = {
  lamp: {
    id: "lamp",
    name: "备用灯管",
    desc: "每夜冷静上限 +1。",
    cost: 10,
  },
  cooler: {
    id: "cooler",
    name: "小冷柜",
    desc: "每夜牛奶、饭团各 +1。",
    cost: 8,
  },
  wholesale: {
    id: "wholesale",
    name: "熟客进货渠道",
    desc: "每夜进货成本 -2。",
    cost: 12,
  },
};

export const NIGHT_STOCK = {
  1: {
    salt: 2,
    milk: 2,
    can: 1,
    umbrella: 1,
    paper: 2,
    lighter: 2,
    onigiri: 2,
    tape: 1,
  },
  2: {
    salt: 2,
    milk: 3,
    can: 3,
    umbrella: 1,
    paper: 3,
    lighter: 2,
    onigiri: 2,
    tape: 1,
  },
  3: {
    salt: 3,
    milk: 3,
    can: 2,
    umbrella: 1,
    paper: 3,
    lighter: 2,
    onigiri: 2,
    tape: 1,
  },
  4: {
    salt: 3,
    milk: 3,
    can: 2,
    umbrella: 1,
    paper: 3,
    lighter: 2,
    onigiri: 2,
    tape: 1,
  },
  5: {
    salt: 3,
    milk: 3,
    can: 2,
    umbrella: 1,
    paper: 3,
    lighter: 2,
    onigiri: 2,
    tape: 1,
  },
  6: {
    salt: 3,
    milk: 3,
    can: 2,
    umbrella: 1,
    paper: 3,
    lighter: 2,
    onigiri: 2,
    tape: 1,
  },
  7: {
    salt: 3,
    milk: 3,
    can: 2,
    umbrella: 1,
    paper: 3,
    lighter: 2,
    onigiri: 2,
    tape: 1,
  },
  8: {
    salt: 3,
    milk: 3,
    can: 2,
    umbrella: 1,
    paper: 3,
    lighter: 2,
    onigiri: 2,
    tape: 1,
  },
};

export const OUTFITS = {
  suit: "深色外套",
  vest: "橙色反光背心",
  nurse: "护士服",
  jacket: "旧夹克",
  school: "校服",
  coat: "长风衣",
  manager: "店长制服",
};

const NIGHT_DATA = {
  1: {
    startTime: 161, // 02:41
    customers: [
      {
        id: "n1c1",
        name: "陈伯",
        line: "老样子，牛奶和公路地图。",
        order: ["milk", "paper"],
        time: 161,
        tip: 1,
        plate: "槐A·37Q2",
        traits: {
          shadow: true,
          reflection: 1,
          outfit: "suit",
          eyes: "normal",
          pump: 2,
          visits: 1,
          plateReadable: true,
        },
        look: { coat: "#53625a", hood: false, hat: true, glasses: true },
        note: "熟客。每周三都在 2 号枪停一次。",
      },
      {
        id: "n1c2",
        name: "泥牌车主",
        line: "一袋融雪盐。不用找零。",
        order: ["salt"],
        time: 165,
        tip: 0,
        plate: "看不清",
        traits: {
          shadow: true,
          reflection: 1,
          outfit: "coat",
          eyes: "normal",
          pump: 2,
          visits: 1,
          plateReadable: false,
        },
        look: { coat: "#4b463b", hood: true, hat: false, glasses: false },
        note: "车牌糊着一层湿泥，后三位完全看不见。",
      },
      {
        id: "n1c3",
        name: "外卖员",
        line: "还有饭团吗？跑完这单就收工。",
        order: ["onigiri", "lighter"],
        time: 170,
        tip: 2,
        plate: "槐B·11K8",
        traits: {
          shadow: true,
          reflection: 1,
          outfit: "jacket",
          eyes: "normal",
          pump: 2,
          visits: 1,
          plateReadable: true,
        },
        look: { coat: "#3d5a66", hood: false, hat: true, glasses: false },
        note: "头盔上贴着平台标志，车停在 2 号枪外。",
      },
      {
        id: "n1c4",
        name: "出租车司机",
        line: "融雪盐和地图。跑完高速就收车。",
        order: ["salt", "paper"],
        time: 174,
        tip: 1,
        plate: "槐B·44S7",
        traits: {
          shadow: true,
          reflection: 1,
          outfit: "jacket",
          eyes: "normal",
          pump: 2,
          visits: 1,
          plateReadable: true,
        },
        look: { coat: "#4b5c58", hood: false, hat: true, glasses: false },
        note: "车顶灯关着，车牌灯很亮。",
      },
      {
        id: "n1c5",
        name: "泥牌货车",
        line: "一罐红豆。赶时间。",
        order: ["can"],
        time: 177,
        tip: 0,
        plate: "看不清",
        traits: {
          shadow: true,
          reflection: 1,
          outfit: "coat",
          eyes: "normal",
          pump: 2,
          visits: 1,
          plateReadable: false,
        },
        look: { coat: "#45433b", hood: true, hat: false, glasses: false },
        note: "泥水从车厢滴下来，把后车牌盖住了。",
      },
      {
        id: "n1c6",
        name: "夜班保安",
        line: "胶带。岗亭的窗又漏风了。",
        order: ["tape"],
        time: 179,
        tip: 1,
        plate: "槐B·70N2",
        traits: {
          shadow: true,
          reflection: 1,
          outfit: "suit",
          eyes: "normal",
          pump: 2,
          visits: 1,
          plateReadable: true,
        },
        look: { coat: "#3f4f50", hood: false, hat: true, glasses: false },
        note: "他把车停在最外侧。",
      },
    ],
  },
  2: {
    startTime: 168, // 02:48
    customers: [
      {
        id: "n2c1",
        name: "晚自习学生",
        line: "牛奶和饭团，谢谢。",
        order: ["milk", "onigiri"],
        time: 168,
        tip: 1,
        plate: "槐B·62D1",
        traits: {
          shadow: true,
          reflection: 1,
          outfit: "school",
          eyes: "normal",
          pump: 2,
          visits: 1,
          plateReadable: true,
        },
        look: { coat: "#4d5470", hood: false, hat: false, glasses: true },
        note: "校牌上的名字被雨水泡花了。",
      },
      {
        id: "n2c2",
        name: "送鱼的霍师傅",
        line: "一罐红豆。要最甜的那种。",
        order: ["can"],
        time: 174,
        tip: 0,
        plate: "槐C·02M6",
        traits: {
          shadow: true,
          reflection: 1,
          outfit: "jacket",
          eyes: "normal",
          pump: 1,
          visits: 1,
          plateReadable: true,
        },
        look: { coat: "#3c625d", hood: false, hat: true, glasses: false },
        note: "他把车停在 1 号枪旁，油枪还挂在机器上。",
      },
      {
        id: "n2c3",
        name: "养护工小韩",
        line: "融雪盐。明早之前要撒完。",
        order: ["salt"],
        time: 180,
        tip: 0,
        plate: "槐D·18R3",
        traits: {
          shadow: true,
          reflection: 1,
          outfit: "vest",
          eyes: "normal",
          pump: 2,
          visits: 1,
          plateReadable: true,
        },
        look: { coat: "#d9772f", hood: false, hat: false, glasses: false },
        note: "橙色反光背心上印着“白鹭坡养护段”。",
      },
      {
        id: "n2c4",
        name: "泥牌女人",
        line: "一份公路地图。要最新的。",
        order: ["paper"],
        time: 184,
        tip: 0,
        plate: "看不清",
        traits: {
          shadow: true,
          reflection: 0,
          outfit: "coat",
          eyes: "normal",
          pump: 2,
          visits: 1,
          plateReadable: false,
        },
        look: { coat: "#3a4147", hood: false, hat: true, glasses: true },
        note: "她站在车牌灯下，号码仍是一团泥。",
      },
      {
        id: "n2c5",
        name: "护士林岚",
        line: "红豆罐头，再拿一盒牛奶。快三点了。",
        order: ["can", "milk"],
        time: 188,
        tip: 2,
        plate: "槐E·51T9",
        traits: {
          shadow: true,
          reflection: 1,
          outfit: "nurse",
          eyes: "normal",
          pump: 2,
          visits: 1,
          plateReadable: true,
        },
        look: { coat: "#a7b8b5", hood: false, hat: false, glasses: false },
        note: "她买的是玻璃瓶装红豆罐头。",
      },
      {
        id: "n2c6",
        name: "修表匠老齐",
        line: "公路地图。昨天那版也行。",
        order: ["paper"],
        time: 193,
        tip: 1,
        plate: "槐A·37Q2",
        traits: {
          shadow: true,
          reflection: 1,
          outfit: "suit",
          eyes: "normal",
          pump: 2,
          visits: 1,
          plateReadable: true,
        },
        look: { coat: "#53625a", hood: false, hat: true, glasses: true },
        note: "他今天来得比平时晚。",
      },
    ],
  },
  3: {
    startTime: 175, // 02:55
    customers: [
      {
        id: "n3c1",
        name: "养护工霍姐",
        line: "融雪盐。和昨天一样。",
        order: ["salt"],
        time: 175,
        tip: 0,
        plate: "槐D·18R3",
        traits: {
          shadow: true,
          reflection: 1,
          outfit: "vest",
          eyes: "normal",
          pump: 2,
          visits: 1,
          plateReadable: true,
        },
        look: { coat: "#d9772f", hood: false, hat: false, glasses: false },
        note: "同一件橙色背心，车还是那辆养护车。",
      },
      {
        id: "n3c2",
        name: "雨里的司机",
        line: "牛奶。不要开灯。",
        order: ["milk"],
        time: 181,
        tip: 0,
        plate: "看不清",
        traits: {
          shadow: true,
          reflection: 1,
          outfit: "coat",
          eyes: "normal",
          pump: 2,
          visits: 1,
          plateReadable: false,
        },
        look: { coat: "#34434b", hood: true, hat: false, glasses: false },
        note: "水从雨帽滴下来，正好落在车牌中央。",
      },
      {
        id: "n3c3",
        name: "护士周宁",
        line: "一罐红豆。快点。",
        order: ["can"],
        time: 185,
        tip: 0,
        plate: "槐E·51T9",
        traits: {
          shadow: true,
          reflection: 1,
          outfit: "nurse",
          eyes: "normal",
          pump: 2,
          visits: 1,
          plateReadable: true,
        },
        look: { coat: "#a7b8b5", hood: false, hat: false, glasses: false },
        note: "她看了一眼墙上的钟，表情变了。",
      },
      {
        id: "n3c4",
        name: "折返的蓝车司机马原",
        line: "一把黑伞。外面在下雨。",
        order: ["umbrella"],
        time: 189,
        tip: 0,
        plate: "槐F·09H4",
        traits: {
          shadow: true,
          reflection: 1,
          outfit: "suit",
          eyes: "normal",
          pump: 2,
          visits: 2,
          plateReadable: true,
        },
        look: { coat: "#2f3a3a", hood: false, hat: true, glasses: false },
        note: "同一块车牌，半小时前已经进过一次站。",
      },
      {
        id: "n3c5",
        name: "养护工老鲁",
        line: "牛奶。今天换换口味。",
        order: ["milk"],
        time: 193,
        tip: 0,
        plate: "槐D·18R3",
        traits: {
          shadow: true,
          reflection: 1,
          outfit: "vest",
          eyes: "normal",
          pump: 2,
          visits: 1,
          plateReadable: true,
        },
        look: { coat: "#d9772f", hood: false, hat: false, glasses: false },
        note: "背心上的反光条被雨洗得很亮。",
      },
      {
        id: "n3c6",
        name: "长夜店长",
        line: "融雪盐和公路地图。辛苦了。",
        order: ["salt", "paper"],
        time: 197,
        tip: 3,
        plate: "槐G·00A1",
        traits: {
          shadow: true,
          reflection: 1,
          outfit: "manager",
          eyes: "normal",
          pump: 2,
          visits: 1,
          plateReadable: true,
        },
        look: { coat: "#6a4a3a", hood: false, hat: true, glasses: false },
        note: "他把车停在最外侧，车牌很干净。",
      },
    ],
  },
  4: {
    startTime: 180, // 03:00
    customers: [
      {
        id: "n4c1",
        name: "夜班会计",
        line: "牛奶和地图。今天还要回城。",
        order: ["milk", "paper"],
        time: 180,
        tip: 1,
        plate: "槐H·12C5",
        traits: {
          shadow: true,
          reflection: 1,
          outfit: "suit",
          eyes: "normal",
          pump: 2,
          visits: 1,
          plateReadable: true,
          headlights: false,
          ticket: "printed",
          trunkOpen: false,
          radio: false,
        },
        look: { coat: "#46595a", hood: false, hat: false, glasses: true },
        note: "车熄着火，车牌灯亮着。",
      },
      {
        id: "n4c2",
        name: "远光司机秦亮",
        line: "饭团。快点，我车没熄火。",
        order: ["onigiri"],
        time: 181,
        tip: 0,
        plate: "槐H·31L8",
        traits: {
          shadow: true,
          reflection: 1,
          outfit: "jacket",
          eyes: "normal",
          pump: 2,
          visits: 1,
          plateReadable: true,
          headlights: true,
          ticket: "printed",
          trunkOpen: false,
          radio: false,
        },
        look: { coat: "#4a5548", hood: false, hat: true, glasses: false },
        note: "两道远光把收银台照得发白。",
      },
      {
        id: "n4c3",
        name: "养护车司机",
        line: "融雪盐和胶带。明早要封路。",
        order: ["salt", "tape"],
        time: 182,
        tip: 1,
        plate: "槐D·18R3",
        traits: {
          shadow: true,
          reflection: 1,
          outfit: "vest",
          eyes: "normal",
          pump: 2,
          visits: 1,
          plateReadable: true,
          headlights: false,
          ticket: "printed",
          trunkOpen: false,
          radio: false,
        },
        look: { coat: "#d9772f", hood: false, hat: false, glasses: false },
        note: "反光背心上全是雨点。",
      },
      {
        id: "n4c4",
        name: "泥牌面包车",
        line: "一罐红豆。赶路。",
        order: ["can"],
        time: 184,
        tip: 0,
        plate: "看不清",
        traits: {
          shadow: true,
          reflection: 1,
          outfit: "coat",
          eyes: "normal",
          pump: 2,
          visits: 1,
          plateReadable: false,
          headlights: false,
          ticket: "printed",
          trunkOpen: false,
          radio: false,
        },
        look: { coat: "#403f38", hood: true, hat: false, glasses: false },
        note: "后车牌被泥盖得只剩一条白边。",
      },
      {
        id: "n4c5",
        name: "冷藏车司机",
        line: "一盒牛奶。放车上，明早喝。",
        order: ["milk"],
        time: 192,
        tip: 0,
        plate: "槐K·07F1",
        traits: {
          shadow: true,
          reflection: 1,
          outfit: "jacket",
          eyes: "normal",
          pump: 2,
          visits: 1,
          plateReadable: true,
          headlights: false,
          ticket: "printed",
          trunkOpen: false,
          radio: false,
        },
        look: { coat: "#4a5f62", hood: false, hat: true, glasses: false },
        note: "03:10 以后，冷藏柜的灯还亮着。",
      },
      {
        id: "n4c6",
        name: "长途司机",
        line: "一把伞。外面又下起来了。",
        order: ["umbrella"],
        time: 194,
        tip: 2,
        plate: "槐L·66P4",
        traits: {
          shadow: true,
          reflection: 1,
          outfit: "coat",
          eyes: "normal",
          pump: 2,
          visits: 1,
          plateReadable: true,
          headlights: false,
          ticket: "printed",
          trunkOpen: false,
          radio: false,
        },
        look: { coat: "#3d4b4e", hood: false, hat: false, glasses: true },
        note: "他把车停在雨棚下面，车灯已经灭了。",
      },
    ],
  },
  5: {
    startTime: 185, // 03:05
    customers: [
      {
        id: "n5c1",
        name: "早班清洁工",
        line: "融雪盐和地图。六点要交班。",
        order: ["salt", "paper"],
        time: 185,
        tip: 1,
        plate: "槐M·21G9",
        traits: {
          shadow: true,
          reflection: 1,
          outfit: "jacket",
          eyes: "normal",
          pump: 2,
          visits: 1,
          plateReadable: true,
          headlights: false,
          ticket: "printed",
          trunkOpen: false,
          radio: false,
        },
        look: { coat: "#4e5b52", hood: false, hat: true, glasses: false },
        note: "他的车很旧，但车牌干干净净。",
      },
      {
        id: "n5c2",
        name: "拿手写单的采购员杜衡",
        line: "这是站长开的单，给我拿地图和打火机。",
        order: ["paper", "lighter"],
        time: 186,
        tip: 0,
        plate: "槐N·03J2",
        traits: {
          shadow: true,
          reflection: 1,
          outfit: "suit",
          eyes: "normal",
          pump: 2,
          visits: 1,
          plateReadable: true,
          headlights: false,
          ticket: "handwritten",
          trunkOpen: false,
          radio: false,
        },
        look: { coat: "#4a4140", hood: false, hat: true, glasses: true },
        note: "小票上的字迹不像打印的，也没有编号。",
      },
      {
        id: "n5c3",
        name: "一号枪常客",
        line: "牛奶。还是 1 号枪。",
        order: ["milk"],
        time: 187,
        tip: 0,
        plate: "槐P·55Q1",
        traits: {
          shadow: true,
          reflection: 1,
          outfit: "jacket",
          eyes: "normal",
          pump: 1,
          visits: 1,
          plateReadable: true,
          headlights: false,
          ticket: "printed",
          trunkOpen: false,
          radio: false,
        },
        look: { coat: "#3d5555", hood: false, hat: true, glasses: false },
        note: "1 号枪的显示屏是黑的。",
      },
      {
        id: "n5c4",
        name: "护士唐可",
        line: "一罐红豆。今天最后一罐。",
        order: ["can"],
        time: 188,
        tip: 1,
        plate: "槐E·51T9",
        traits: {
          shadow: true,
          reflection: 1,
          outfit: "nurse",
          eyes: "normal",
          pump: 2,
          visits: 1,
          plateReadable: true,
          headlights: false,
          ticket: "printed",
          trunkOpen: false,
          radio: false,
        },
        look: { coat: "#a7b8b5", hood: false, hat: false, glasses: false },
        note: "玻璃瓶在袋子里碰了一下。",
      },
      {
        id: "n5c5",
        name: "折返的货车司机罗平",
        line: "一把伞。半小时前刚来过。",
        order: ["umbrella"],
        time: 190,
        tip: 0,
        plate: "槐F·09H4",
        traits: {
          shadow: true,
          reflection: 1,
          outfit: "suit",
          eyes: "normal",
          pump: 2,
          visits: 2,
          plateReadable: true,
          headlights: false,
          ticket: "printed",
          trunkOpen: false,
          radio: false,
        },
        look: { coat: "#2f3a3a", hood: false, hat: true, glasses: false },
        note: "同一块车牌，半小时内第二次出现。",
      },
      {
        id: "n5c6",
        name: "早餐车司机",
        line: "融雪盐和地图。今天要跑北线。",
        order: ["salt", "paper"],
        time: 192,
        tip: 2,
        plate: "槐R·13W8",
        traits: {
          shadow: true,
          reflection: 1,
          outfit: "jacket",
          eyes: "normal",
          pump: 2,
          visits: 1,
          plateReadable: true,
          headlights: false,
          ticket: "printed",
          trunkOpen: false,
          radio: false,
        },
        look: { coat: "#5a5844", hood: false, hat: true, glasses: false },
        note: "车斗里堆着干净的保温箱。",
      },
    ],
  },
  6: {
    startTime: 188, // 03:08
    customers: [
      {
        id: "n6c1",
        name: "送奶工",
        line: "牛奶和饭团。天亮前要送完。",
        order: ["milk", "onigiri"],
        time: 188,
        tip: 1,
        plate: "槐S·28X6",
        traits: {
          shadow: true,
          reflection: 1,
          outfit: "jacket",
          eyes: "normal",
          pump: 2,
          visits: 1,
          plateReadable: true,
          headlights: false,
          ticket: "printed",
          trunkOpen: false,
          radio: false,
        },
        look: { coat: "#4e6262", hood: false, hat: true, glasses: false },
        note: "冷藏箱没有打开，车里很安静。",
      },
      {
        id: "n6c2",
        name: "后备箱司机梁川",
        line: "一袋融雪盐。后备箱关不上。",
        order: ["salt"],
        time: 189,
        tip: 0,
        plate: "槐T·40Y1",
        traits: {
          shadow: true,
          reflection: 1,
          outfit: "coat",
          eyes: "normal",
          pump: 2,
          visits: 1,
          plateReadable: true,
          headlights: false,
          ticket: "printed",
          trunkOpen: true,
          radio: false,
        },
        look: { coat: "#443c35", hood: true, hat: false, glasses: false },
        note: "后备箱盖翘着，里面塞满没有标签的纸箱。",
      },
      {
        id: "n6c3",
        name: "泥牌车司机韩松",
        line: "地图。南边的路还通吗？",
        order: ["paper"],
        time: 190,
        tip: 0,
        plate: "看不清",
        traits: {
          shadow: true,
          reflection: 1,
          outfit: "coat",
          eyes: "normal",
          pump: 2,
          visits: 1,
          plateReadable: false,
          headlights: false,
          ticket: "printed",
          trunkOpen: false,
          radio: false,
        },
        look: { coat: "#404349", hood: true, hat: false, glasses: false },
        note: "前车牌被泥盖住，后车牌也没有反光。",
      },
      {
        id: "n6c4",
        name: "冷藏车司机崔敏",
        line: "一盒牛奶。放在冰柜里就行。",
        order: ["milk"],
        time: 192,
        tip: 0,
        plate: "槐V·16Z3",
        traits: {
          shadow: true,
          reflection: 1,
          outfit: "jacket",
          eyes: "normal",
          pump: 2,
          visits: 1,
          plateReadable: true,
          headlights: false,
          ticket: "printed",
          trunkOpen: false,
          radio: false,
        },
        look: { coat: "#486066", hood: false, hat: true, glasses: false },
        note: "冷藏柜的玻璃上结着一层白霜。",
      },
      {
        id: "n6c5",
        name: "园区保安魏师傅",
        line: "胶带和打火机。岗亭又漏风。",
        order: ["tape", "lighter"],
        time: 194,
        tip: 2,
        plate: "槐B·70N2",
        traits: {
          shadow: true,
          reflection: 1,
          outfit: "suit",
          eyes: "normal",
          pump: 2,
          visits: 1,
          plateReadable: true,
          headlights: false,
          ticket: "printed",
          trunkOpen: false,
          radio: false,
        },
        look: { coat: "#3f4f50", hood: false, hat: true, glasses: false },
        note: "他把车停得很正。",
      },
      {
        id: "n6c6",
        name: "远光司机闻海",
        line: "一罐红豆。车没熄火。",
        order: ["can"],
        time: 196,
        tip: 0,
        plate: "槐W·02B7",
        traits: {
          shadow: true,
          reflection: 1,
          outfit: "jacket",
          eyes: "normal",
          pump: 2,
          visits: 1,
          plateReadable: true,
          headlights: true,
          ticket: "printed",
          trunkOpen: false,
          radio: false,
        },
        look: { coat: "#4e5544", hood: false, hat: true, glasses: false },
        note: "远光灯照在车牌板上，号码仍然清楚。",
      },
    ],
  },
  7: {
    startTime: 190, // 03:10
    customers: [
      {
        id: "n7c1",
        name: "电台司机闻笛",
        line: "一张地图。广播里在叫你。",
        order: ["paper"],
        time: 190,
        tip: 0,
        plate: "槐X·33C4",
        traits: {
          shadow: true,
          reflection: 1,
          outfit: "coat",
          eyes: "normal",
          pump: 2,
          visits: 1,
          plateReadable: true,
          headlights: false,
          ticket: "printed",
          trunkOpen: false,
          radio: true,
        },
        look: { coat: "#3f4648", hood: false, hat: true, glasses: false },
        note: "车窗里传来你的名字，电台却显示无信号。",
      },
      {
        id: "n7c2",
        name: "巡路员",
        line: "融雪盐和地图。北段封了。",
        order: ["salt", "paper"],
        time: 191,
        tip: 1,
        plate: "槐Y·71D0",
        traits: {
          shadow: true,
          reflection: 1,
          outfit: "vest",
          eyes: "normal",
          pump: 2,
          visits: 1,
          plateReadable: true,
          headlights: false,
          ticket: "printed",
          trunkOpen: false,
          radio: false,
        },
        look: { coat: "#d9772f", hood: false, hat: false, glasses: false },
        note: "他的车窗关着，电台没有声音。",
      },
      {
        id: "n7c3",
        name: "拿手写单的学徒阿洛",
        line: "站长签的单。融雪盐一袋。",
        order: ["salt"],
        time: 192,
        tip: 0,
        plate: "槐Z·05E8",
        traits: {
          shadow: true,
          reflection: 1,
          outfit: "suit",
          eyes: "normal",
          pump: 2,
          visits: 1,
          plateReadable: true,
          headlights: false,
          ticket: "handwritten",
          trunkOpen: false,
          radio: false,
        },
        look: { coat: "#4b403d", hood: false, hat: true, glasses: true },
        note: "单子上的签名和你的笔迹一样。",
      },
      {
        id: "n7c4",
        name: "夜班代驾许峰",
        line: "一罐红豆。1 号枪的账。",
        order: ["can"],
        time: 193,
        tip: 0,
        plate: "槐A·90F6",
        traits: {
          shadow: true,
          reflection: 1,
          outfit: "jacket",
          eyes: "normal",
          pump: 1,
          visits: 1,
          plateReadable: true,
          headlights: false,
          ticket: "printed",
          trunkOpen: false,
          radio: false,
        },
        look: { coat: "#3c4f55", hood: false, hat: true, glasses: false },
        note: "1 号枪的软管拖在地上，没有接回机器。",
      },
      {
        id: "n7c5",
        name: "护士沈秋",
        line: "一把伞。外面风很大。",
        order: ["umbrella"],
        time: 194,
        tip: 2,
        plate: "槐E·51T9",
        traits: {
          shadow: true,
          reflection: 1,
          outfit: "nurse",
          eyes: "normal",
          pump: 2,
          visits: 1,
          plateReadable: true,
          headlights: false,
          ticket: "printed",
          trunkOpen: false,
          radio: false,
        },
        look: { coat: "#a7b8b5", hood: false, hat: false, glasses: false },
        note: "她的车停在 2 号枪旁，车灯已经熄灭。",
      },
      {
        id: "n7c6",
        name: "折返的皮卡司机段勇",
        line: "一盒牛奶。刚才忘记买了。",
        order: ["milk"],
        time: 195,
        tip: 0,
        plate: "槐F·09H4",
        traits: {
          shadow: true,
          reflection: 1,
          outfit: "suit",
          eyes: "normal",
          pump: 2,
          visits: 2,
          plateReadable: true,
          headlights: false,
          ticket: "printed",
          trunkOpen: false,
          radio: false,
        },
        look: { coat: "#2f3a3a", hood: false, hat: true, glasses: false },
        note: "同一块车牌，今晚第二次进站。",
      },
    ],
  },
  8: {
    startTime: 192, // 03:12
    customers: [
      {
        id: "n8c1",
        name: "电台司机白川",
        line: "最后一张地图。你也要走吗？",
        order: ["paper"],
        time: 192,
        tip: 0,
        plate: "槐X·33C4",
        traits: {
          shadow: true,
          reflection: 1,
          outfit: "coat",
          eyes: "normal",
          pump: 2,
          visits: 1,
          plateReadable: true,
          headlights: false,
          ticket: "printed",
          trunkOpen: false,
          radio: true,
        },
        look: { coat: "#3f4648", hood: false, hat: true, glasses: false },
        note: "广播里有人用你的声音说：别回头。",
      },
      {
        id: "n8c2",
        name: "泥牌车司机靳北",
        line: "一盒牛奶。赶在天亮前。",
        order: ["milk"],
        time: 193,
        tip: 0,
        plate: "看不清",
        traits: {
          shadow: true,
          reflection: 1,
          outfit: "coat",
          eyes: "normal",
          pump: 2,
          visits: 1,
          plateReadable: false,
          headlights: false,
          ticket: "printed",
          trunkOpen: false,
          radio: false,
        },
        look: { coat: "#404349", hood: true, hat: false, glasses: false },
        note: "泥水把车牌盖成一块灰板。",
      },
      {
        id: "n8c3",
        name: "后备箱司机苏禾",
        line: "融雪盐。后备箱里还有空位。",
        order: ["salt"],
        time: 194,
        tip: 0,
        plate: "槐T·40Y1",
        traits: {
          shadow: true,
          reflection: 1,
          outfit: "coat",
          eyes: "normal",
          pump: 2,
          visits: 1,
          plateReadable: true,
          headlights: false,
          ticket: "printed",
          trunkOpen: true,
          radio: false,
        },
        look: { coat: "#443c35", hood: true, hat: false, glasses: false },
        note: "后备箱里堆着三只没有标签的纸箱。",
      },
      {
        id: "n8c4",
        name: "收费站保安赵平",
        line: "胶带和打火机。天快亮了。",
        order: ["tape", "lighter"],
        time: 195,
        tip: 1,
        plate: "槐B·70N2",
        traits: {
          shadow: true,
          reflection: 1,
          outfit: "suit",
          eyes: "normal",
          pump: 2,
          visits: 1,
          plateReadable: true,
          headlights: false,
          ticket: "printed",
          trunkOpen: false,
          radio: false,
        },
        look: { coat: "#3f4f50", hood: false, hat: true, glasses: false },
        note: "他把车停在最外侧，车灯已经关掉。",
      },
      {
        id: "n8c5",
        name: "冷藏车司机黎青",
        line: "一盒牛奶。冷藏柜还开着吗？",
        order: ["milk"],
        time: 196,
        tip: 0,
        plate: "槐V·16Z3",
        traits: {
          shadow: true,
          reflection: 1,
          outfit: "jacket",
          eyes: "normal",
          pump: 2,
          visits: 1,
          plateReadable: true,
          headlights: false,
          ticket: "printed",
          trunkOpen: false,
          radio: false,
        },
        look: { coat: "#486066", hood: false, hat: true, glasses: false },
        note: "冷藏柜的门自己弹开了一条缝。",
      },
      {
        id: "n8c6",
        name: "末班车司机",
        line: "融雪盐和地图。最后一班车。",
        order: ["salt", "paper"],
        time: 197,
        tip: 4,
        plate: "槐Z·08END",
        traits: {
          shadow: true,
          reflection: 1,
          outfit: "suit",
          eyes: "normal",
          pump: 2,
          visits: 1,
          plateReadable: true,
          headlights: false,
          ticket: "printed",
          trunkOpen: false,
          radio: false,
        },
        look: { coat: "#4f5a55", hood: false, hat: true, glasses: true },
        note: "车牌灯很亮，车里没有别人。",
      },
    ],
  },
};

function cloneCustomer(customer, index = 0) {
  return {
    ...customer,
    uid: customer.uid || `${customer.id}-${index}`,
    order: [...customer.order],
    traits: { ...customer.traits },
    look: { ...customer.look },
  };
}

function countOrder(order) {
  return order.reduce((counts, id) => {
    counts[id] = (counts[id] || 0) + 1;
    return counts;
  }, {});
}

export function getNightData(night) {
  const data = NIGHT_DATA[night];
  if (!data) return null;
  return {
    startTime: data.startTime,
    customers: data.customers.map(cloneCustomer),
  };
}

export function makeStock(night) {
  return { ...(NIGHT_STOCK[night] || {}) };
}

export function formatTime(minutes) {
  const h = Math.floor(minutes / 60) % 24;
  const m = Math.floor(minutes % 60);
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
}

export function itemPrice(order) {
  return order.reduce((sum, id) => sum + (ITEMS[id]?.price || 0), 0);
}

export function tenderFor(total) {
  if (total <= 0) return 0;
  return Math.ceil(total / 10) * 10;
}

export function bagMatchesOrder(bag, order) {
  if (bag.length !== order.length) return false;
  const left = [...order].sort();
  const right = [...bag].sort();
  return left.every((id, index) => id === right[index]);
}

export function ruleFor(customer, activeRuleIds) {
  if (
    activeRuleIds.includes("plate") &&
    customer.traits.plateReadable === false
  ) {
    return { action: "refuse", ruleId: "plate" };
  }
  if (
    activeRuleIds.includes("pump") &&
    Number(customer.traits.pump) === 1
  ) {
    return { action: "refuse", ruleId: "pump" };
  }
  if (
    activeRuleIds.includes("bottle") &&
    customer.time >= 180 &&
    customer.order.some((id) => ITEMS[id]?.tags.includes("glass"))
  ) {
    return { action: "refuse", ruleId: "bottle" };
  }
  if (
    activeRuleIds.includes("secondVisit") &&
    Number(customer.traits.visits) >= 2
  ) {
    return { action: "refuse", ruleId: "secondVisit" };
  }
  if (
    activeRuleIds.includes("headlights") &&
    customer.traits.headlights === true
  ) {
    return { action: "refuse", ruleId: "headlights" };
  }
  if (
    activeRuleIds.includes("cold") &&
    customer.time >= 190 &&
    customer.order.some((id) => ITEMS[id]?.tags.includes("cold"))
  ) {
    return { action: "refuse", ruleId: "cold" };
  }
  if (
    activeRuleIds.includes("ticket") &&
    customer.traits.ticket === "handwritten"
  ) {
    return { action: "refuse", ruleId: "ticket" };
  }
  if (
    activeRuleIds.includes("trunk") &&
    customer.traits.trunkOpen === true
  ) {
    return { action: "refuse", ruleId: "trunk" };
  }
  if (activeRuleIds.includes("radio") && customer.traits.radio === true) {
    return { action: "refuse", ruleId: "radio" };
  }
  return { action: "serve", ruleId: null };
}

export function judgeCustomer(customer, bag, activeRuleIds) {
  const rule = ruleFor(customer, activeRuleIds);
  if (!bagMatchesOrder(bag, customer.order)) {
    return {
      kind: "wrong-order",
      title: "商品不对",
      message: `他只要 ${customer.order
        .map((id) => ITEMS[id].name)
        .join("、")}。重新拿一次。`,
      action: rule.action,
      ruleId: rule.ruleId,
    };
  }
  if (rule.action === "refuse") {
    return {
      kind: "violation",
      title: "违规交易",
      message: RULES[rule.ruleId].text,
      ruleId: rule.ruleId,
      action: "serve",
    };
  }
  return {
    kind: "success",
    title: "交易完成",
    message: "商品、数目都对。找零放在柜台上。",
    ruleId: null,
    action: "serve",
  };
}

export function judgeRefusal(customer, activeRuleIds) {
  const rule = ruleFor(customer, activeRuleIds);
  if (rule.action === "refuse") {
    return {
      kind: "success",
      title: "守住了规矩",
      message: RULES[rule.ruleId].text,
      ruleId: rule.ruleId,
      action: "refuse",
    };
  }
  return {
    kind: "violation",
    title: "误伤客人",
    message: "车牌、油枪、商品和进站次数都没有触发守则。",
    ruleId: null,
    action: "refuse",
  };
}

export function defaultProfile() {
  return {
    unlockedNight: 1,
    completedNights: [],
    notes: [],
    upgrades: [],
    totalEarnings: 0,
    totalProfit: 0,
    bestEndless: 0,
    bestScores: {},
    sound: true,
    introSeen: false,
    tutorialVersion: 0,
    perfectNights: 0,
    totalMistakes: 0,
    lastEnding: "",
    settings: {
      vibration: true,
      reducedMotion: false,
      largeText: false,
      diagnostics: true,
    },
    privacyVersion: 0,
    privacyAcceptedAt: 0,
    diagnostics: { events: [] },
    seenCustomers: [],
    endingsSeen: [],
    money: 12,
  };
}

export function mergeProfile(raw) {
  const base = defaultProfile();
  if (!raw || typeof raw !== "object") return base;
  return {
    ...base,
    ...raw,
    unlockedNight: Math.min(
      FINAL_NIGHT,
      Math.max(1, Math.floor(Number(raw.unlockedNight) || 1)),
    ),
    completedNights: Array.isArray(raw.completedNights)
      ? [...new Set(raw.completedNights)].filter(
          (n) => Number.isInteger(n) && n >= 1 && n <= FINAL_NIGHT,
        )
      : [],
    notes: Array.isArray(raw.notes) ? [...new Set(raw.notes)] : [],
    upgrades: Array.isArray(raw.upgrades)
      ? [...new Set(raw.upgrades)].filter((id) => Boolean(UPGRADES[id]))
      : [],
    bestScores:
      raw.bestScores && typeof raw.bestScores === "object"
        ? { ...raw.bestScores }
        : {},
    tutorialVersion: Math.min(
      1,
      Math.max(0, Math.floor(Number(raw.tutorialVersion) || 0)),
    ),
    perfectNights: Math.min(
      FINAL_NIGHT,
      Math.max(0, Math.floor(Number(raw.perfectNights) || 0)),
    ),
    totalMistakes: Math.max(
      0,
      Math.floor(Number(raw.totalMistakes) || 0),
    ),
    lastEnding: Object.hasOwn(ENDINGS, raw.lastEnding || "")
      ? raw.lastEnding
      : "",
    settings: {
      vibration: raw.settings?.vibration !== false,
      reducedMotion: raw.settings?.reducedMotion === true,
      largeText: raw.settings?.largeText === true,
      diagnostics: raw.settings?.diagnostics !== false,
    },
    privacyVersion: Math.min(
      1,
      Math.max(0, Math.floor(Number(raw.privacyVersion) || 0)),
    ),
    privacyAcceptedAt: Number.isFinite(raw.privacyAcceptedAt)
      ? raw.privacyAcceptedAt
      : 0,
    diagnostics: {
      events: Array.isArray(raw.diagnostics?.events)
        ? raw.diagnostics.events
            .filter(
              (event) =>
                event &&
                typeof event === "object" &&
                typeof event.name === "string",
            )
            .slice(-80)
        : [],
    },
    seenCustomers: Array.isArray(raw.seenCustomers)
      ? [...new Set(raw.seenCustomers.filter((id) => typeof id === "string"))]
      : [],
    endingsSeen: Array.isArray(raw.endingsSeen)
      ? [...new Set(raw.endingsSeen.filter((id) => Object.hasOwn(ENDINGS, id)))]
      : [],
    money: Number.isFinite(raw.money) ? Math.max(0, Math.round(raw.money)) : base.money,
    totalEarnings: Number.isFinite(raw.totalEarnings) ? raw.totalEarnings : 0,
    totalProfit: Number.isFinite(raw.totalProfit) ? raw.totalProfit : 0,
    sound: raw.sound !== false,
  };
}

function mulberry32(seed) {
  let a = seed >>> 0;
  return function random() {
    a += 0x6d2b79f5;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function makeEndlessQueue(seed) {
  const pool = Array.from({ length: STORY_NIGHTS }, (_, index) => index + 1).flatMap((night) =>
    NIGHT_DATA[night].customers.map((customer) => cloneCustomer(customer)),
  );
  const random = mulberry32(seed);
  const shuffled = [...pool];
  for (let i = shuffled.length - 1; i > 0; i -= 1) {
    const j = Math.floor(random() * (i + 1));
    [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
  }
  return shuffled.slice(0, 10).map((customer, index) => ({
    ...customer,
    uid: `endless-${seed}-${index}`,
    time: 180 + index * 4,
    tip: Math.min(3, customer.tip + Math.floor(index / 4)),
  }));
}

export class Game {
  constructor(profile = null) {
    this.profile = mergeProfile(profile);
    this.phase = "title";
    this.mode = "story";
    this.night = 0;
    this.queue = [];
    this.idx = 0;
    this.time = 0;
    this.composure = 3;
    this.maxComposure = 3;
    this.bag = [];
    this.earnings = 0;
    this.sales = 0;
    this.tips = 0;
    this.correct = 0;
    this.mistakes = 0;
    this.rules = [];
    this.stock = {};
    this.soldUnits = {};
    this.lastResult = null;
    this.pendingChange = null;
    this.wholesaleCost = 0;
    this.allowance = 0;
    this.target = 0;
    this.netProfit = 0;
    this.failReason = null;
    this.lastSeed = 1;
    this.startedAt = Date.now();
  }

  get current() {
    return this.queue[this.idx] || null;
  }

  get timeLabel() {
    return formatTime(this.time);
  }

  get fullRules() {
    return this.rules.map((id) => RULES[id]);
  }

  get isLastCustomer() {
    return this.idx >= this.queue.length - 1;
  }

  get currentTotal() {
    return this.current ? itemPrice(this.current.order) : 0;
  }

  get stockValue() {
    return Object.values(this.stock).reduce((sum, n) => sum + n, 0);
  }

  hasUpgrade(id) {
    return this.profile.upgrades.includes(id);
  }

  startNight(night) {
    const data = getNightData(Number(night));
    if (!data) return false;
    const hasLamp = this.hasUpgrade("lamp");
    const hasCooler = this.hasUpgrade("cooler");
    const hasWholesale = this.hasUpgrade("wholesale");
    this.mode = "story";
    this.night = Number(night);
    this.queue = data.customers;
    this.idx = 0;
    this.time = data.startTime;
    this.maxComposure = 3 + (hasLamp ? 1 : 0);
    this.composure = this.maxComposure;
    this.bag = [];
    this.earnings = 0;
    this.sales = 0;
    this.tips = 0;
    this.correct = 0;
    this.mistakes = 0;
    this.rules = [...NIGHT_RULES[this.night]];
    this.stock = makeStock(this.night);
    if (hasCooler) {
      this.stock.milk = (this.stock.milk || 0) + 1;
      this.stock.onigiri = (this.stock.onigiri || 0) + 1;
    }
    this.soldUnits = {};
    this.lastResult = null;
    this.pendingChange = null;
    this.wholesaleCost = Math.max(
      0,
      (NIGHT_WHOLESALE[this.night] || 0) - (hasWholesale ? 2 : 0),
    );
    this.allowance = NIGHT_ALLOWANCE[this.night] || 0;
    this.target = NIGHT_TARGET[this.night] || 0;
    this.netProfit = 0;
    this.failReason = null;
    for (const customer of this.queue) {
      if (customer?.id && !this.profile.seenCustomers.includes(customer.id)) {
        this.profile.seenCustomers.push(customer.id);
      }
    }
    this.phase = "briefing";
    this.startedAt = Date.now();
    return true;
  }

  startEndless(seed = Date.now()) {
    this.maxComposure = 3 + (this.hasUpgrade("lamp") ? 1 : 0);
    this.mode = "endless";
    this.night = 0;
    this.lastSeed = seed;
    this.queue = makeEndlessQueue(seed);
    this.idx = 0;
    this.time = 180;
    this.composure = this.maxComposure;
    this.bag = [];
    this.earnings = 0;
    this.sales = 0;
    this.tips = 0;
    this.correct = 0;
    this.mistakes = 0;
    this.rules = [...NIGHT_RULES[FINAL_NIGHT]];
    this.stock = Object.fromEntries(ITEM_ORDER.map((id) => [id, 5]));
    this.soldUnits = {};
    this.lastResult = null;
    this.pendingChange = null;
    this.wholesaleCost = 0;
    this.allowance = 0;
    this.target = 0;
    this.netProfit = 0;
    this.failReason = null;
    this.phase = "briefing";
    this.startedAt = Date.now();
    return true;
  }

  beginShift() {
    if (this.phase !== "briefing") return false;
    this.phase = "shift";
    this.startedAt = Date.now();
    return true;
  }

  buyUpgrade(id) {
    if (this.mode !== "story" || this.phase !== "briefing") {
      return { ok: false, reason: "phase" };
    }
    const upgrade = UPGRADES[id];
    if (!upgrade) return { ok: false, reason: "unknown" };
    if (this.hasUpgrade(id)) return { ok: false, reason: "owned" };
    if (this.profile.money < upgrade.cost) {
      return { ok: false, reason: "money" };
    }

    this.profile.money -= upgrade.cost;
    this.profile.upgrades.push(id);

    if (id === "lamp") {
      this.maxComposure += 1;
      this.composure += 1;
    } else if (id === "cooler") {
      this.stock.milk = (this.stock.milk || 0) + 1;
      this.stock.onigiri = (this.stock.onigiri || 0) + 1;
    } else if (id === "wholesale") {
      this.wholesaleCost = Math.max(0, this.wholesaleCost - 2);
    }

    return { ok: true, upgrade };
  }

  toggleItem(itemId) {
    if (this.phase !== "shift" || !ITEMS[itemId]) return false;
    const index = this.bag.indexOf(itemId);
    if (index >= 0) {
      this.bag.splice(index, 1);
      return true;
    }
    if (this.bag.length >= 4) return false;
    if ((this.stock[itemId] || 0) <= 0) return false;
    this.bag.push(itemId);
    return true;
  }

  clearBag() {
    if (this.phase !== "shift") return;
    this.bag = [];
  }

  hasStockFor(order) {
    const needed = countOrder(order);
    return Object.entries(needed).every(
      ([id, count]) => (this.stock[id] || 0) >= count,
    );
  }

  consumeStock(order) {
    for (const [id, count] of Object.entries(countOrder(order))) {
      this.stock[id] = Math.max(0, (this.stock[id] || 0) - count);
      this.soldUnits[id] = (this.soldUnits[id] || 0) + count;
    }
  }

  prepareServe() {
    if (this.phase !== "shift" || !this.current) return null;
    const result = judgeCustomer(this.current, this.bag, this.rules);
    if (result.kind === "wrong-order") return result;
    if (result.kind === "violation") {
      this.mistakes += 1;
      this.composure -= 1;
      result.coins = 0;
      this.lastResult = result;
      this.phase = "feedback";
      return result;
    }
    if (!this.hasStockFor(this.current.order)) {
      return {
        kind: "out-of-stock",
        title: "货架空了",
        message: "货架上已经没有这件商品。先拒绝这一单。",
        action: "refuse",
        ruleId: null,
      };
    }
    const total = itemPrice(this.current.order);
    const tender = tenderFor(total);
    const change = tender - total;
    if (this.rules.includes("counter") && change > 0) {
      this.pendingChange = { total, tender, change };
      this.phase = "change";
      return {
        kind: "change",
        total,
        tender,
        change,
        title: "找零",
        message: `客人递来 ¥${tender}，商品共 ¥${total}。`,
      };
    }
    return this.completeSale("counter");
  }

  resolveChange(placement) {
    if (this.phase !== "change" || !this.pendingChange) return null;
    if (placement !== "counter" && placement !== "hand") return null;
    return this.completeSale(placement);
  }

  cancelChange() {
    if (this.phase !== "change") return false;
    this.pendingChange = null;
    this.phase = "shift";
    return true;
  }

  completeSale(placement = "counter") {
    if (!this.current) return null;
    const customer = this.current;
    const total = itemPrice(customer.order);
    const tender = tenderFor(total);
    const change = tender - total;
    const changeRule = this.rules.includes("counter") && change > 0;
    const violation = changeRule && placement === "hand";
    this.consumeStock(customer.order);
    this.sales += total;
    this.tips += customer.tip || 0;
    this.earnings += total + (customer.tip || 0);
    if (violation) {
      this.mistakes += 1;
      this.composure -= 1;
      this.lastResult = {
        kind: "violation",
        title: "找零违规",
        message: "商品对了，但找零递到了客人手里。守则第二条。",
        ruleId: "counter",
        action: "serve",
        coins: total + (customer.tip || 0),
        change,
      };
    } else {
      this.correct += 1;
      this.lastResult = {
        kind: "success",
        title: "交易完成",
        message: changeRule
          ? "找零留在柜台上。客人拿走了商品。"
          : "商品、数目都对。客人拿走了商品。",
        ruleId: null,
        action: "serve",
        coins: total + (customer.tip || 0),
        change: 0,
      };
    }
    this.pendingChange = null;
    this.phase = "feedback";
    return this.lastResult;
  }

  serve() {
    const result = this.prepareServe();
    if (result?.kind === "change") {
      return this.resolveChange("counter");
    }
    return result;
  }

  refuse() {
    if (this.phase !== "shift" || !this.current) return null;
    const result = judgeRefusal(this.current, this.rules);
    if (result.kind === "success") {
      this.correct += 1;
      result.coins = 0;
    } else {
      this.mistakes += 1;
      this.composure -= 1;
      result.coins = 0;
    }
    this.bag = [];
    this.pendingChange = null;
    this.lastResult = result;
    this.phase = "feedback";
    return result;
  }

  next() {
    if (this.phase !== "feedback") return null;
    if (this.composure <= 0) {
      this.failReason = "composure";
      this.phase = "failed";
      return { phase: "failed" };
    }
    if (this.idx >= this.queue.length - 1) {
      this.finishNight();
      return { phase: this.phase };
    }
    this.idx += 1;
    this.time = this.current.time;
    this.bag = [];
    this.lastResult = null;
    this.pendingChange = null;
    this.phase = "shift";
    return { phase: "shift", customer: this.current };
  }

  finishNight() {
    const score = this.getScore();
    if (this.mode === "endless") {
      this.profile.bestEndless = Math.max(this.profile.bestEndless, score);
      this.profile.money = Math.max(0, this.profile.money + this.earnings);
      this.profile.totalProfit += this.earnings;
      this.netProfit = this.earnings;
      this.phase = "endlessEnd";
      return;
    }
    this.netProfit = this.earnings + this.allowance - this.wholesaleCost;
    if (this.composure <= 0) {
      this.failReason = "composure";
      this.phase = "failed";
      return;
    }
    if (this.earnings < this.target) {
      this.failReason = "target";
      this.phase = "failed";
      return;
    }
    const nightKey = String(this.night);
    this.profile.bestScores[nightKey] = Math.max(
      this.profile.bestScores[nightKey] || 0,
      score,
    );
    this.profile.totalEarnings += this.earnings;
    this.profile.totalProfit += this.netProfit;
    this.profile.money = Math.max(0, this.profile.money + this.netProfit);
    const firstClear = !this.profile.completedNights.includes(this.night);
    if (firstClear) {
      this.profile.completedNights.push(this.night);
      this.profile.completedNights.sort((a, b) => a - b);
      this.profile.totalMistakes += this.mistakes;
      if (this.mistakes === 0) {
        this.profile.perfectNights = Math.min(
          FINAL_NIGHT,
          this.profile.perfectNights + 1,
        );
      }
    }
    this.profile.unlockedNight = Math.max(
      this.profile.unlockedNight,
      Math.min(FINAL_NIGHT, this.night + 1),
    );
    const note = NIGHT_NOTES[this.night];
    if (note && !this.profile.notes.includes(note)) {
      this.profile.notes.push(note);
    }
    this.phase = "nightEnd";
  }

  advanceStory() {
    if (this.phase !== "nightEnd") return false;
    if (this.night >= FINAL_NIGHT) {
      this.endingId = endingFor(this.profile);
      this.profile.lastEnding = this.endingId;
      if (!this.profile.endingsSeen.includes(this.endingId)) {
        this.profile.endingsSeen.push(this.endingId);
      }
      this.phase = "ending";
      return true;
    }
    return this.startNight(this.night + 1);
  }

  retry() {
    if (this.mode === "endless") {
      return this.startEndless(Date.now());
    }
    return this.startNight(this.night);
  }

  quitToTitle() {
    this.phase = "title";
    this.queue = [];
    this.bag = [];
    this.lastResult = null;
    this.pendingChange = null;
    this.target = 0;
    this.failReason = null;
    this.mode = "story";
  }

  getScore() {
    const accuracyBonus = this.correct * 100;
    const composureBonus = this.composure * 60;
    const earningsBonus = this.earnings * 3;
    return accuracyBonus + composureBonus + earningsBonus;
  }

  getStars() {
    if (this.mistakes === 0) return 3;
    if (this.mistakes === 1) return 2;
    if (this.mistakes === 2) return 1;
    return 0;
  }

  getSummary() {
    return {
      mode: this.mode,
      night: this.night,
      score: this.getScore(),
      stars: this.getStars(),
      earnings: this.earnings,
      sales: this.sales,
      tips: this.tips,
      wholesaleCost: this.wholesaleCost,
      allowance: this.allowance,
      target: this.target,
      targetMet: this.target > 0 && this.earnings >= this.target,
      shortfall: Math.max(0, this.target - this.earnings),
      netProfit: this.netProfit,
      failReason: this.failReason,
      correct: this.correct,
      mistakes: this.mistakes,
      composure: this.composure,
      customers: this.queue.length,
      note: this.mode === "story" ? NIGHT_NOTES[this.night] : null,
      best:
        this.mode === "endless"
          ? this.profile.bestEndless
          : this.profile.bestScores[String(this.night)] || 0,
      money: this.profile.money,
      soldUnits: { ...this.soldUnits },
      upgrades: [...this.profile.upgrades],
    };
  }
}
