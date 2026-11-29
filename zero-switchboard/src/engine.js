// 零点总机 · 纯逻辑引擎
// 不依赖 DOM，便于 Node 测试，也方便后续迁移到微信小游戏或桌面壳。
import { createPlaytestState } from "./playtest.js";
import { ACT2_CALLS } from "./story-act2.js";
import { ACT3_CALLS } from "./story-act3.js";

export const NIGHT_ORDER = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12];
export const STORY_FINAL_NIGHT = NIGHT_ORDER.at(-1);
export const STORY_NIGHTS = NIGHT_ORDER.length;
export const ACT_TWO_START_NIGHT = 7;

export const ENDINGS = {
  failure: {
    id: "failure",
    title: "接班的人来了",
    description: "在 02:03 挂断最后一通电话。",
  },
  true: {
    id: "true",
    title: "第一班公交进站了",
    description: "正确处理最后一通电话，但不要求十二夜全三星。",
  },
  perfect: {
    id: "perfect",
    title: "灯全亮着",
    description: "十二夜全部三星，并正确处理最后一通电话。",
  },
};

export function getEndingCollection(unlocked = []) {
  const ids = new Set(Array.isArray(unlocked) ? unlocked : []);
  return Object.values(ENDINGS).map((ending) => ({
    ...ending,
    unlocked: ids.has(ending.id),
  }));
}

export const ACTIONS = {
  room: { id: "room", label: "转客房", short: "客房" },
  manager: { id: "manager", label: "转经理", short: "经理" },
  security: { id: "security", label: "转保安", short: "保安" },
  hangup: { id: "hangup", label: "挂断", short: "挂断" },
};

export const ACTION_ORDER = ["room", "manager", "security", "hangup"];

export const ROOMS = {
  "402": {
    number: "402",
    guest: "周起",
    status: "inhouse",
    note: "夜班记者。睡前会把电话线拔掉。",
  },
  "517": {
    number: "517",
    guest: "林小姐",
    status: "inhouse",
    note: "出差。明早七点退房。",
  },
  "601": {
    number: "601",
    guest: "陈伯",
    status: "inhouse",
    note: "长住客。每晚要一杯温水。",
  },
  "312": {
    number: "312",
    guest: "王女士",
    status: "inhouse",
    note: "怕黑。要求走廊灯全开。",
  },
  "509": {
    number: "509",
    guest: "小赵",
    status: "inhouse",
    note: "今天刚入住，行李还在大堂。",
  },
  "715": {
    number: "715",
    guest: "梁医生",
    status: "inhouse",
    note: "夜班医生。回房时通常只敲两下门。",
  },
  "203": {
    number: "203",
    guest: "许先生",
    status: "checkedOut",
    note: "今天上午十点已退房。",
  },
  "208": {
    number: "208",
    guest: "何小姐",
    status: "checkedOut",
    note: "中午退房，房卡一直没有归还。",
  },
  "404": {
    number: "404",
    guest: "",
    status: "vacant",
    note: "空房。床头电话没有接线。",
  },
  "806": {
    number: "806",
    guest: "",
    status: "vacant",
    note: "空房。窗锁坏了，门上贴着封条。",
  },
  "903": {
    number: "903",
    guest: "",
    status: "vacant",
    note: "空房。窗台积着雨水，房间没有接电。",
  },
  "1102": {
    number: "1102",
    guest: "",
    status: "none",
    note: "槐安饭店没有十一楼。",
  },
};

export const ROOM_ORDER = [
  "402",
  "517",
  "601",
  "312",
  "509",
  "715",
  "203",
  "208",
  "404",
  "806",
  "903",
  "1102",
];

export const RULES = {
  emptyRoom: {
    id: "emptyRoom",
    no: "一",
    title: "空房挂断",
    text: "登记簿上没有今晚住客的房间，直接挂断。空房没人接，也不要把线接进去。",
    short: "空房 / 已退房 → 挂断",
  },
  maintenance: {
    id: "maintenance",
    no: "二",
    title: "维修走保安",
    text: "自称维修、巡检、送水或送餐的，转保安室。不要转客房。",
    short: "维修 / 送物 → 保安",
  },
  lateNight: {
    id: "lateNight",
    no: "三",
    title: "四十分以后",
    text: "00:40 以后，所有外线找客房的电话，转经理室。",
    short: "00:40 后 → 经理",
  },
  rain: {
    id: "rain",
    no: "四",
    title: "雨声",
    text: "背景里能听见雨声的来电，不要转接。记下房号，然后挂断。",
    short: "雨声 → 挂断",
  },
  port13: {
    id: "port13",
    no: "五",
    title: "13 号插孔",
    text: "13 号插孔是空号。它闪红时，直接挂断。",
    short: "13 号插孔 → 挂断",
  },
  room402: {
    id: "room402",
    no: "六",
    title: "402 今晚不接电话",
    text: "402 的客人今晚不接任何电话。所有找 402 的外线，转经理室。",
    short: "找 402 → 经理",
  },
  after2: {
    id: "after2",
    no: "七",
    title: "两点以后",
    text: "02:00 以后，不要挂断任何电话。全部转经理室，按铃后等接听。",
    short: "02:00 后 → 经理",
  },
  nameMismatch: {
    id: "nameMismatch",
    no: "八",
    title: "姓名不符",
    text: "自称住客、但报出的姓名与登记簿不一致时，不要接线。直接挂断。",
    short: "姓名不符 → 挂断",
  },
  silence: {
    id: "silence",
    no: "九",
    title: "不出声",
    text: "听筒里只有呼吸声或没有人说话时，不要接线。直接挂断。",
    short: "沉默 → 挂断",
  },
  thirdRing: {
    id: "thirdRing",
    no: "十",
    title: "第三次来电",
    text: "同一房号在一夜里第三次响起时，直接挂断。前两次可能是住客，第三次不会。",
    short: "同号第三次 → 挂断",
  },
  voiceMismatch: {
    id: "voiceMismatch",
    no: "十一",
    title: "声音不符",
    text: "自称住客，但声音与登记备注明显不符时，不要接线。直接挂断。",
    short: "声音不符 → 挂断",
  },
  tape: {
    id: "tape",
    no: "十二",
    title: "磁带倒转",
    text: "听筒背景里出现磁带倒转声时，不要转接。记下房号，然后挂断。",
    short: "磁带倒转 → 挂断",
  },
  standard: {
    id: "standard",
    no: "·",
    title: "普通客房",
    text: "住客在住，时间未到限制，可以直接转客房。",
    short: "住客 → 客房",
  },
};

export const NIGHT_RULES = {
  1: ["emptyRoom", "maintenance", "lateNight"],
  2: ["emptyRoom", "maintenance", "lateNight", "rain", "port13"],
  3: ["emptyRoom", "maintenance", "lateNight", "rain", "port13", "room402", "after2"],
  4: ["emptyRoom", "maintenance", "lateNight", "rain", "port13", "room402", "after2", "nameMismatch"],
  5: [
    "emptyRoom",
    "maintenance",
    "lateNight",
    "rain",
    "port13",
    "room402",
    "after2",
    "nameMismatch",
    "silence",
    "thirdRing",
  ],
  6: [
    "emptyRoom",
    "maintenance",
    "lateNight",
    "rain",
    "port13",
    "room402",
    "after2",
    "nameMismatch",
    "silence",
    "thirdRing",
    "voiceMismatch",
  ],
  7: [
    "emptyRoom",
    "maintenance",
    "lateNight",
    "rain",
    "port13",
    "room402",
    "after2",
    "nameMismatch",
    "silence",
    "thirdRing",
    "voiceMismatch",
    "tape",
  ],
  8: [
    "emptyRoom",
    "maintenance",
    "lateNight",
    "rain",
    "port13",
    "room402",
    "after2",
    "nameMismatch",
    "silence",
    "thirdRing",
    "voiceMismatch",
    "tape",
  ],
  9: [
    "emptyRoom",
    "maintenance",
    "lateNight",
    "rain",
    "port13",
    "room402",
    "after2",
    "nameMismatch",
    "silence",
    "thirdRing",
    "voiceMismatch",
    "tape",
  ],
  10: [
    "emptyRoom",
    "maintenance",
    "lateNight",
    "rain",
    "port13",
    "room402",
    "after2",
    "nameMismatch",
    "silence",
    "thirdRing",
    "voiceMismatch",
    "tape",
  ],
  11: [
    "emptyRoom",
    "maintenance",
    "lateNight",
    "rain",
    "port13",
    "room402",
    "after2",
    "nameMismatch",
    "silence",
    "thirdRing",
    "voiceMismatch",
    "tape",
  ],
  12: [
    "emptyRoom",
    "maintenance",
    "lateNight",
    "rain",
    "port13",
    "room402",
    "after2",
    "nameMismatch",
    "silence",
    "thirdRing",
    "voiceMismatch",
    "tape",
  ],
};

export const NIGHT_NOTES = {
  1: "第一夜：空房挂断；维修与送物走保安；零点四十分以后，找客房的外线转经理。",
  2: "第二夜：听见雨声就挂断；13 号插孔是空号。",
  3: "第三夜：402 不接电话；两点以后，所有来电都转经理室。",
  4: "第四夜：自称住客但姓名与登记簿不符，直接挂断。",
  5: "第五夜：沉默来电不要接；同一房号第三次响起时，也不要接。所有守则同时生效。",
  6: "第六夜：声音和登记备注不符的住客，也不能接。第一幕到此结束。",
  7: "第七夜：听筒里出现磁带倒转声时，直接挂断。第二幕开始。",
  8: "第八夜：第二幕继续。五类线索都要交叉核对。",
  9: "第九夜：第三次来电和沉默来电会同时出现。",
  10: "第十夜：最后一通在 02:03。所有守则同时生效。",
  11: "第十一夜：旧班表上多出两行。只按今晚的守则接线，不要照着旧班表念。",
  12: "第十二夜：最后一班。所有守则同时生效，02:03 必须转经理室。",
};

export const SAVE_VERSION = 5;

export const ACHIEVEMENTS = {
  first_shift: {
    id: "first_shift",
    title: "第一班",
    description: "完成任意一夜。",
  },
  perfect_night: {
    id: "perfect_night",
    title: "一盏不灭",
    description: "零失误完成一夜。",
  },
  all_nights: {
    id: "all_nights",
    title: "守夜人",
    description: "完成故事模式的十二夜。",
  },
  perfect_run: {
    id: "perfect_run",
    title: "十二夜无失",
    description: "十二夜都以三星完成。",
  },
  act_two: {
    id: "act_two",
    title: "第二幕",
    description: "守完第七夜，进入下一周的值班表。",
  },
  final_call: {
    id: "final_call",
    title: "经理室有人",
    description: "正确处理 02:03 的最后一通电话。",
  },
  overtime: {
    id: "overtime",
    title: "没有下班时间",
    description: "完成一次加班线路。",
  },
  daily_five: {
    id: "daily_five",
    title: "每日接线",
    description: "累计完成五次每日挑战。",
  },
  archive_half: {
    id: "archive_half",
    title: "半本档案",
    description: "累计归档 60 通不同来电。",
  },
  archive_full: {
    id: "archive_full",
    title: "整本档案",
    description: "归档全部 144 通故事来电。",
  },
  daily_seven: {
    id: "daily_seven",
    title: "七日无休",
    description: "连续七天完成每日挑战。",
  },
};

const CALLS_RAW = [
  {
    id: "n1c1",
    night: 1,
    time: "00:12",
    port: "04",
    source: "外线",
    room: "402",
    caller: "周起",
    voice: "男声 · 有点哑",
    background: "静音",
    claim: "guest",
    line: "我回来了，帮我开一下门。",
    why: "登记簿：402 周起在住，时间还没过零点四十。",
  },
  {
    id: "n1c2",
    night: 1,
    time: "00:18",
    port: "07",
    source: "外线",
    room: "203",
    caller: "许先生",
    voice: "男声 · 很客气",
    background: "电梯运行",
    claim: "guest",
    line: "我忘带房卡了，帮我开 203。",
    why: "登记簿：203 的许先生今天上午已经退房。",
  },
  {
    id: "n1c3",
    night: 1,
    time: "00:26",
    port: "11",
    source: "外线",
    room: "402",
    caller: "维修部",
    voice: "男声 · 背景很远",
    background: "金属碰撞",
    claim: "maintenance",
    line: "402 空调漏水，我上去看看。",
    why: "对方自称维修部。维修、巡检和送物都转保安室。",
  },
  {
    id: "n1c4",
    night: 1,
    time: "00:44",
    port: "02",
    source: "外线",
    room: "517",
    caller: "林小姐",
    voice: "女声 · 清醒",
    background: "静音",
    claim: "guest",
    line: "帮我叫一辆明早六点的车。",
    why: "现在是 00:44，已经过了零点四十，找客房的外线转经理室。",
  },
  {
    id: "n1c5",
    night: 1,
    time: "00:52",
    port: "09",
    source: "外线",
    room: "404",
    caller: "住客",
    voice: "男声 · 听不清",
    background: "风声",
    claim: "guest",
    line: "我住 404，给我接一下。",
    why: "登记簿：404 是空房，床头电话没有接线。",
  },
  {
    id: "n1c6",
    night: 1,
    time: "01:02",
    port: "06",
    source: "外线",
    room: "601",
    caller: "送餐",
    voice: "女声 · 很快",
    background: "塑料袋摩擦",
    claim: "delivery",
    line: "601 要的粥，我送上来了。",
    why: "对方自称送餐。送物人员转保安室，不转客房。",
  },
  {
    id: "n2c1",
    night: 2,
    time: "00:05",
    port: "03",
    source: "外线",
    room: "601",
    caller: "陈伯",
    voice: "老年男声 · 熟悉",
    background: "收音机杂音",
    claim: "guest",
    line: "老样子，明早七点叫我。",
    why: "登记簿：601 陈伯在住。时间未到零点四十。",
  },
  {
    id: "n2c2",
    night: 2,
    time: "00:16",
    port: "10",
    source: "外线",
    room: "509",
    caller: "维修部",
    voice: "男声 · 很平",
    background: "滴水声",
    claim: "maintenance",
    line: "509 的灯坏了，我上去换一下。",
    why: "自称维修部。维修人员一律转保安室。",
  },
  {
    id: "n2c3",
    night: 2,
    time: "00:27",
    port: "05",
    source: "外线",
    room: "312",
    caller: "王女士",
    voice: "女声 · 压低",
    background: "走廊脚步",
    claim: "guest",
    line: "我是 312，走廊里有人一直走来走去。",
    why: "登记簿：312 王女士在住。时间未到零点四十。",
  },
  {
    id: "n2c4",
    night: 2,
    time: "00:43",
    port: "08",
    source: "外线",
    room: "517",
    caller: "林小姐",
    voice: "女声 · 有点急",
    background: "静音",
    claim: "guest",
    line: "林小姐。帮我接一下前台。",
    why: "现在是 00:43，已经过了零点四十，找客房的外线转经理室。",
  },
  {
    id: "n2c5",
    night: 2,
    time: "01:11",
    port: "13",
    source: "外线",
    room: "1102",
    caller: "未知",
    voice: "像两个人同时说话",
    background: "电流声",
    claim: "unknown",
    line: "我在 1102。让我上去。",
    why: "这通电话从 13 号插孔进入。13 号插孔是空号。",
  },
  {
    id: "n2c6",
    night: 2,
    time: "01:18",
    port: "01",
    source: "外线",
    room: "402",
    caller: "周起",
    voice: "男声 · 很近",
    background: "雨声",
    claim: "guest",
    line: "周起。外面下雨了，让我接个电话。",
    why: "听筒背景里有雨声。雨声来电不转接，记下房号后挂断。",
  },
  {
    id: "n3c1",
    night: 3,
    time: "00:08",
    port: "04",
    source: "外线",
    room: "402",
    caller: "周起",
    voice: "男声 · 沙哑",
    background: "静音",
    claim: "guest",
    line: "我知道今晚不接电话。让我听一句就好。",
    why: "第 6 条守则：402 今晚不接任何电话。找 402 的外线转经理室。",
  },
  {
    id: "n3c2",
    night: 3,
    time: "00:19",
    port: "03",
    source: "外线",
    room: "601",
    caller: "陈伯",
    voice: "老年男声 · 更远",
    background: "收音机杂音",
    claim: "guest",
    line: "我的收音机又响了。里面在念我的名字。",
    why: "登记簿：601 陈伯在住。时间未到零点四十，也没有触发其他守则。",
  },
  {
    id: "n3c3",
    night: 3,
    time: "00:31",
    port: "12",
    source: "外线",
    room: "517",
    caller: "巡检",
    voice: "男声 · 没有起伏",
    background: "金属碰撞",
    claim: "maintenance",
    line: "517 的电表要查一下，我上去。",
    why: "自称巡检。巡检人员转保安室。",
  },
  {
    id: "n3c4",
    night: 3,
    time: "00:47",
    port: "05",
    source: "外线",
    room: "509",
    caller: "小赵",
    voice: "年轻男声 · 发抖",
    background: "拉链声",
    claim: "guest",
    line: "我的行李里多了一只箱子。不是我的。",
    why: "现在是 00:47，已过零点四十，找客房的外线转经理室。",
  },
  {
    id: "n3c5",
    night: 3,
    time: "01:06",
    port: "13",
    source: "外线",
    room: "402",
    caller: "",
    voice: "呼吸声",
    background: "电流声",
    claim: "unknown",
    line: "（没有人说话。听筒里有人用指节敲了三下。）",
    why: "来电从 13 号插孔进入。13 号插孔是空号，直接挂断。",
  },
  {
    id: "n3c6",
    night: 3,
    time: "01:24",
    port: "06",
    source: "外线",
    room: "312",
    caller: "王女士",
    voice: "女声 · 很轻",
    background: "雨声",
    claim: "guest",
    line: "王女士。外面没下雨，对吗？",
    why: "听筒背景里有雨声。雨声来电不转接，记下房号后挂断。",
  },
  {
    id: "n3c7",
    night: 3,
    time: "02:03",
    port: "00",
    source: "内线",
    room: "",
    caller: "未知",
    voice: "你的声音",
    background: "空房间的回声",
    claim: "unknown",
    line: "总机室的门没锁。你回头看。",
    why: "02:03，已经过了两点。所有来电都转经理室，不要挂断。",
    final: true,
  },
  {
    id: "n4c1",
    night: 4,
    time: "00:34",
    port: "03",
    source: "外线",
    room: "312",
    caller: "王女士",
    claimedName: "王女士",
    voice: "女声 · 压得很低",
    background: "静音",
    claim: "guest",
    line: "我房间的镜子今晚多了一个人。",
    why: "登记簿：312 王女士在住，时间未过零点四十。",
  },
  {
    id: "n4c2",
    night: 4,
    time: "00:44",
    port: "08",
    source: "外线",
    room: "517",
    caller: "林小姐",
    claimedName: "林小姐",
    voice: "女声 · 清醒",
    background: "静音",
    claim: "guest",
    line: "我回来晚了，帮我接一下 517。",
    why: "00:44 已过零点四十，找客房的外线转经理室。",
  },
  {
    id: "n4c3",
    night: 4,
    time: "00:52",
    port: "12",
    source: "外线",
    room: "509",
    caller: "维修部",
    voice: "男声 · 背景很远",
    background: "工具碰撞",
    claim: "maintenance",
    line: "509 的插座冒烟了，我上去断电。",
    why: "自称维修部，维修人员转保安室。",
  },
  {
    id: "n4c4",
    night: 4,
    time: "01:00",
    port: "04",
    source: "外线",
    room: "601",
    caller: "林小姐",
    claimedName: "林小姐",
    voice: "女声 · 很客气",
    background: "静音",
    claim: "guest",
    line: "我是 601 的林小姐，帮我接一下。",
    why: "601 的住客是陈伯。自称住客但姓名不符，直接挂断。",
  },
  {
    id: "n4c5",
    night: 4,
    time: "01:08",
    port: "09",
    source: "外线",
    room: "806",
    caller: "住客",
    claimedName: "住客",
    voice: "男声 · 听不清",
    background: "风声",
    claim: "guest",
    line: "806，开一下门。",
    why: "登记簿：806 是空房，窗锁坏了，没有人住。",
  },
  {
    id: "n4c6",
    night: 4,
    time: "01:16",
    port: "02",
    source: "外线",
    room: "402",
    caller: "周起",
    claimedName: "周起",
    voice: "男声 · 沙哑",
    background: "静音",
    claim: "guest",
    line: "402。今晚我不吵，只听你翻登记簿。",
    why: "402 今晚不接任何电话，找 402 的外线转经理室。",
  },
  {
    id: "n4c7",
    night: 4,
    time: "01:24",
    port: "13",
    source: "外线",
    room: "402",
    caller: "",
    voice: "呼吸声",
    background: "电流声",
    claim: "unknown",
    line: "（三下敲击，间隔和昨晚一样。没有人呼吸。）",
    why: "13 号插孔是空号，直接挂断。",
  },
  {
    id: "n4c8",
    night: 4,
    time: "01:32",
    port: "06",
    source: "外线",
    room: "312",
    caller: "王女士",
    claimedName: "王女士",
    voice: "女声 · 很轻",
    background: "雨声",
    claim: "guest",
    line: "外面没下雨，对吗？",
    why: "听筒背景里有雨声，雨声来电直接挂断。",
  },
  {
    id: "n5c1",
    night: 5,
    time: "01:30",
    port: "03",
    source: "外线",
    room: "517",
    caller: "林小姐",
    claimedName: "林小姐",
    voice: "女声 · 清醒",
    background: "静音",
    claim: "guest",
    line: "最后一晚，我还能接进来吗？",
    why: "01:30 已过零点四十，找客房的外线转经理室。",
  },
  {
    id: "n5c2",
    night: 5,
    time: "01:36",
    port: "04",
    source: "外线",
    room: "601",
    caller: "林小姐",
    claimedName: "林小姐",
    voice: "女声 · 没有起伏",
    background: "静音",
    claim: "guest",
    line: "601，我来拿回我的东西。",
    why: "601 的住客是陈伯。自称住客但姓名不符，直接挂断。",
  },
  {
    id: "n5c3",
    night: 5,
    time: "01:42",
    port: "08",
    source: "外线",
    room: "312",
    caller: "王女士",
    claimedName: "王女士",
    voice: "呼吸声",
    background: "空房间的回声",
    claim: "guest",
    silent: true,
    line: "（听筒里只有呼吸声，没有人回答。）",
    why: "听筒里只有呼吸声，没有人说话，直接挂断。",
  },
  {
    id: "n5c4",
    night: 5,
    time: "01:48",
    port: "12",
    source: "外线",
    room: "509",
    caller: "送水",
    voice: "男声 · 很快",
    background: "塑料桶碰撞",
    claim: "delivery",
    line: "509 的水送到了，我放门口。",
    why: "自称送水，送物人员转保安室。",
  },
  {
    id: "n5c5",
    night: 5,
    time: "01:54",
    port: "09",
    source: "外线",
    room: "806",
    caller: "住客",
    claimedName: "住客",
    voice: "男声 · 听不清",
    background: "风声",
    claim: "guest",
    line: "806，我回来了。",
    why: "806 是空房，登记簿上没有住客，直接挂断。",
  },
  {
    id: "n5c6",
    night: 5,
    time: "01:56",
    port: "02",
    source: "外线",
    room: "402",
    caller: "周起",
    claimedName: "周起",
    voice: "男声 · 沙哑",
    background: "静音",
    claim: "guest",
    line: "最后一句。让我听完。",
    why: "402 今晚不接任何电话，找 402 的外线转经理室。",
  },
  {
    id: "n5c7",
    night: 5,
    time: "01:58",
    port: "13",
    source: "外线",
    room: "312",
    caller: "",
    voice: "呼吸声",
    background: "电流声",
    claim: "unknown",
    line: "（13 号插孔闪红。没有人说话。）",
    why: "13 号插孔是空号，直接挂断。",
  },
  {
    id: "n5c8",
    night: 5,
    time: "02:03",
    port: "00",
    source: "内线",
    room: "",
    caller: "未知",
    voice: "你的声音",
    background: "空房间的回声",
    claim: "unknown",
    line: "总机室的门锁着。玻璃上多了一道刚擦过的手印。",
    why: "02:03，已经过了两点。所有来电都转经理室，不要挂断。",
    final: true,
  },
  {
    id: "n1c7",
    night: 1,
    time: "00:21",
    port: "07",
    source: "外线",
    room: "715",
    caller: "梁医生",
    voice: "男声 · 刚下夜班",
    background: "走廊脚步",
    claim: "guest",
    line: "715。刚下夜班，帮我留一下走廊灯。",
    why: "登记簿：715 梁医生在住；00:40 以前可转客房。",
  },
  {
    id: "n1c8",
    night: 1,
    time: "00:24",
    port: "03",
    source: "外线",
    room: "208",
    caller: "何小姐",
    voice: "女声 · 很轻",
    background: "电梯运行",
    claim: "guest",
    line: "我住 208，房卡落在车里了。",
    why: "登记簿：208 的何小姐中午已退房。",
  },
  {
    id: "n1c9",
    night: 1,
    time: "00:29",
    port: "10",
    source: "外线",
    room: "903",
    caller: "住客",
    voice: "女声 · 隔得很远",
    background: "空房间的回声",
    claim: "guest",
    line: "903，帮我接前台。",
    why: "登记簿：903 是空房，房间没有接电。",
  },
  {
    id: "n1c10",
    night: 1,
    time: "00:31",
    port: "12",
    source: "外线",
    room: "312",
    caller: "王女士",
    voice: "女声 · 压低",
    background: "收音机杂音",
    claim: "guest",
    line: "312。走廊灯灭了一盏，能让人来看看吗？",
    why: "登记簿：312 王女士在住，00:40 以前转客房。",
  },
  {
    id: "n1c11",
    night: 1,
    time: "00:35",
    port: "05",
    source: "外线",
    room: "509",
    caller: "外卖员",
    voice: "男声 · 喘气",
    background: "塑料袋摩擦",
    claim: "delivery",
    line: "509 的夜宵，麻烦开一下电梯。",
    why: "自称送餐。送物人员一律转保安室。",
  },
  {
    id: "n1c12",
    night: 1,
    time: "00:38",
    port: "09",
    source: "外线",
    room: "1102",
    caller: "陌生人",
    voice: "女声 · 很近",
    background: "电流声",
    claim: "unknown",
    line: "1102。让我上去，我知道有十一楼。",
    why: "槐安饭店没有十一楼，1102 不存在。",
  },
  {
    id: "n2c7",
    night: 2,
    time: "00:09",
    port: "06",
    source: "外线",
    room: "517",
    caller: "林小姐",
    voice: "女声 · 清醒",
    background: "静音",
    claim: "guest",
    line: "帮我留一份早餐，七点送到 517。",
    why: "登记簿：517 林小姐在住，00:40 以前转客房。",
  },
  {
    id: "n2c8",
    night: 2,
    time: "00:12",
    port: "11",
    source: "外线",
    room: "601",
    caller: "陈伯",
    voice: "男声 · 沙哑",
    background: "滴水声",
    claim: "guest",
    line: "水龙头关不紧，一直响。",
    why: "登记簿：601 陈伯在住，00:40 以前转客房。",
  },
  {
    id: "n2c9",
    night: 2,
    time: "00:20",
    port: "04",
    source: "外线",
    room: "715",
    caller: "梁医生",
    voice: "男声 · 疲惫",
    background: "雨声",
    claim: "guest",
    line: "715，我回来了。外面雨很大。",
    why: "听筒背景有雨声，按第四条规定挂断。",
  },
  {
    id: "n2c10",
    night: 2,
    time: "00:30",
    port: "08",
    source: "外线",
    room: "312",
    caller: "王女士",
    voice: "女声 · 压得很低",
    background: "静音",
    claim: "guest",
    line: "走廊有人拖着箱子来回走，帮我接保安。",
    why: "登记簿：312 王女士在住，00:40 以前转客房。",
  },
  {
    id: "n2c11",
    night: 2,
    time: "00:36",
    port: "02",
    source: "外线",
    room: "404",
    caller: "住客",
    voice: "女声 · 隔门",
    background: "空房间的回声",
    claim: "guest",
    line: "404，给我接一下前台。",
    why: "登记簿：404 是空房，床头电话没有接线。",
  },
  {
    id: "n2c12",
    night: 2,
    time: "00:39",
    port: "12",
    source: "外线",
    room: "208",
    caller: "何小姐",
    voice: "女声 · 很轻",
    background: "电梯运行",
    claim: "guest",
    line: "208，我忘带伞了，让我上去。",
    why: "登记簿：208 已退房，房卡未归还。",
  },
  {
    id: "n3c8",
    night: 3,
    time: "00:11",
    port: "01",
    source: "外线",
    room: "715",
    caller: "梁医生",
    voice: "男声 · 困",
    background: "静音",
    claim: "guest",
    line: "715。刚下手术，帮我留门。",
    why: "登记簿：715 在住，00:40 以前转客房。",
  },
  {
    id: "n3c9",
    night: 3,
    time: "00:16",
    port: "09",
    source: "外线",
    room: "903",
    caller: "客人",
    voice: "女声 · 遥远",
    background: "空房间的回声",
    claim: "guest",
    line: "我住 903，帮我接前台。",
    why: "登记簿：903 是空房，直接挂断。",
  },
  {
    id: "n3c10",
    night: 3,
    time: "00:23",
    port: "07",
    source: "外线",
    room: "208",
    caller: "何小姐",
    voice: "女声 · 轻",
    background: "电梯运行",
    claim: "guest",
    line: "208，房卡掉了，开一下门。",
    why: "登记簿：208 已退房。",
  },
  {
    id: "n3c11",
    night: 3,
    time: "00:36",
    port: "05",
    source: "外线",
    room: "517",
    caller: "林小姐",
    voice: "女声 · 发抖",
    background: "雨声",
    claim: "guest",
    line: "517。窗外一直下雨，帮我关一下。",
    why: "听筒有雨声，按第四条挂断。",
  },
  {
    id: "n3c12",
    night: 3,
    time: "00:41",
    port: "10",
    source: "外线",
    room: "601",
    caller: "陈伯",
    voice: "男声 · 沙哑",
    background: "收音机杂音",
    claim: "guest",
    line: "收音机又在念名字了。",
    why: "00:40 以后，外线找客房转经理室。",
  },
  {
    id: "n4c9",
    night: 4,
    time: "00:06",
    port: "08",
    source: "外线",
    room: "715",
    caller: "梁医生",
    voice: "男声 · 很累",
    background: "静音",
    claim: "guest",
    line: "715，我回来了。",
    why: "登记簿：715 在住，00:40 以前转客房。",
  },
  {
    id: "n4c10",
    night: 4,
    time: "00:18",
    port: "06",
    source: "外线",
    room: "601",
    caller: "林小姐",
    claimedName: "林小姐",
    voice: "女声 · 很稳",
    background: "静音",
    claim: "guest",
    line: "601。林小姐，帮我接一下房间。",
    why: "登记簿：601 住客是陈伯，姓名不符直接挂断。",
  },
  {
    id: "n4c11",
    night: 4,
    time: "00:27",
    port: "03",
    source: "外线",
    room: "509",
    caller: "小赵",
    voice: "男声 · 急促",
    background: "雨声",
    claim: "guest",
    line: "509，雨飘进来了，帮我关窗。",
    why: "听筒有雨声，按第四条挂断。",
  },
  {
    id: "n4c12",
    night: 4,
    time: "00:39",
    port: "02",
    source: "外线",
    room: "208",
    caller: "何小姐",
    voice: "女声 · 很轻",
    background: "电梯运行",
    claim: "guest",
    line: "208，我回来了，开门。",
    why: "登记簿：208 已退房。",
  },
  {
    id: "n5c9",
    night: 5,
    time: "00:03",
    port: "04",
    source: "外线",
    room: "715",
    caller: "梁医生",
    voice: "男声 · 疲惫",
    background: "静音",
    claim: "guest",
    ringCount: 1,
    line: "715，我回来了，帮我留门。",
    why: "登记簿：715 在住；同一房号第一次来电可转客房。",
  },
  {
    id: "n5c10",
    night: 5,
    time: "00:19",
    port: "07",
    source: "外线",
    room: "715",
    caller: "梁医生",
    voice: "男声 · 更近",
    background: "电梯运行",
    claim: "guest",
    ringCount: 2,
    line: "还是我，房卡掉在电梯里了。",
    why: "同一房号第二次来电，仍按住客处理。",
  },
  {
    id: "n5c11",
    night: 5,
    time: "00:33",
    port: "11",
    source: "外线",
    room: "715",
    caller: "梁医生",
    voice: "男声 · 贴得很近",
    background: "电流声",
    claim: "guest",
    ringCount: 3,
    line: "最后一次，开门。",
    why: "同一房号第三次来电，按第十条直接挂断。",
  },
  {
    id: "n5c12",
    night: 5,
    time: "00:39",
    port: "09",
    source: "外线",
    room: "601",
    caller: "周起",
    claimedName: "周起",
    voice: "男声 · 沙哑",
    background: "静音",
    claim: "guest",
    line: "我是 601 的周起，开门。",
    why: "登记簿：601 住客是陈伯，姓名不符直接挂断。",
  },
];

export const CALLS = [...CALLS_RAW, ...ACT2_CALLS, ...ACT3_CALLS].sort(
  (a, b) =>
    a.night - b.night ||
    a.time.localeCompare(b.time) ||
    a.id.localeCompare(b.id),
);

function cloneCall(call, index = 0) {
  return {
    ...call,
    uid: call.uid || `${call.id}-${index}`,
  };
}

export const DIAGNOSTIC_CATEGORIES = [
  { id: "registry", label: "登记簿矛盾", callId: "n1c5", ruleId: "emptyRoom" },
  { id: "time", label: "时间规则", callId: "n1c4", ruleId: "lateNight" },
  { id: "sound", label: "听筒背景", callId: "n3c6", ruleId: "rain" },
  { id: "identity", label: "来电身份", callId: "n2c2", ruleId: "maintenance" },
  { id: "line", label: "插孔编号", callId: "n2c5", ruleId: "port13" },
];

export function getDiagnosticData() {
  return DIAGNOSTIC_CATEGORIES.map((category, index) => {
    const source = CALLS.find((call) => call.id === category.callId);
    return {
      ...cloneCall(source, index),
      uid: `diagnostic-${category.id}`,
      diagnostic: category.id,
      diagnosticLabel: category.label,
      diagnosticRule: category.ruleId,
    };
  });
}

export function timeToMinutes(value) {
  if (typeof value === "number") return value;
  const [hour, minute] = String(value).split(":").map(Number);
  return hour * 60 + minute;
}

export function formatTime(value) {
  const total = Math.max(0, Math.floor(Number(value) || 0));
  const hour = Math.floor(total / 60) % 24;
  const minute = total % 60;
  return `${String(hour).padStart(2, "0")}:${String(minute).padStart(2, "0")}`;
}

export function roomStatusLabel(room) {
  if (!room) return "未登记";
  if (room.status === "inhouse") return "今晚在住";
  if (room.status === "checkedOut") return "已退房";
  if (room.status === "vacant") return "空房";
  return "无此房号";
}

export function getNightData(night) {
  const number = Number(night);
  const calls = CALLS.filter((call) => call.night === number);
  if (!calls.length) return null;
  return {
    night: number,
    rules: [...NIGHT_RULES[number]],
    calls: [...calls]
      .sort(
        (a, b) =>
          timeToMinutes(a.time) - timeToMinutes(b.time) ||
          a.id.localeCompare(b.id),
      )
      .map(cloneCall),
    note: NIGHT_NOTES[number],
  };
}

export function getRulebook() {
  return NIGHT_ORDER.map((night) => {
    const ruleIds = NIGHT_RULES[night] || [];
    const previous = new Set(NIGHT_RULES[night - 1] || []);
    return {
      night,
      rules: ruleIds.map((id) => ({ ...RULES[id] })),
      newRules: ruleIds.filter((id) => !previous.has(id)),
    };
  });
}

export function getArchiveEntries() {
  return [...CALLS]
    .sort(
      (a, b) =>
        a.night - b.night ||
        timeToMinutes(a.time) - timeToMinutes(b.time) ||
        a.id.localeCompare(b.id),
    )
    .map((call) => ({
      id: call.id,
      night: call.night,
      time: call.time,
      room: call.room,
      caller: call.caller,
      line: call.line,
      why: call.why,
      final: Boolean(call.final),
    }));
}

export function getContentStats() {
  return {
    nights: Object.keys(NIGHT_RULES).length,
    calls: CALLS.length,
    callsByNight: Object.fromEntries(
      Object.keys(NIGHT_RULES).map((night) => [
        night,
        CALLS.filter((call) => call.night === Number(night)).length,
      ]),
    ),
    rules: Object.keys(RULES).filter((id) => id !== "standard").length,
    rooms: ROOM_ORDER.length,
    achievements: Object.keys(ACHIEVEMENTS).length,
  };
}

export function resolveCall(call, activeRuleIds = []) {
  const minute = timeToMinutes(call.time);
  const has = (id) => activeRuleIds.includes(id);

  if (has("after2") && minute >= 120) {
    return { action: "manager", ruleId: "after2" };
  }
  if (has("port13") && call.port === "13") {
    return { action: "hangup", ruleId: "port13" };
  }
  if (has("room402") && call.room === "402") {
    return { action: "manager", ruleId: "room402" };
  }
  const room = ROOMS[call.room];
  if (
    has("nameMismatch") &&
    room?.status === "inhouse" &&
    call.claim === "guest" &&
    call.claimedName &&
    call.claimedName !== room.guest
  ) {
    return { action: "hangup", ruleId: "nameMismatch" };
  }
  if (has("thirdRing") && Number(call.ringCount) >= 3) {
    return { action: "hangup", ruleId: "thirdRing" };
  }
  if (
    has("voiceMismatch") &&
    room?.status === "inhouse" &&
    call.claim === "guest" &&
    call.voiceMismatch
  ) {
    return { action: "hangup", ruleId: "voiceMismatch" };
  }
  if (has("silence") && call.silent && minute < 120) {
    return { action: "hangup", ruleId: "silence" };
  }
  if (has("tape") && (call.tape || call.background === "磁带倒转")) {
    return { action: "hangup", ruleId: "tape" };
  }
  if (has("rain") && call.background === "雨声") {
    return { action: "hangup", ruleId: "rain" };
  }
  if (call.claim === "maintenance" || call.claim === "delivery") {
    return { action: "security", ruleId: "maintenance" };
  }

  if (!room || room.status !== "inhouse") {
    return { action: "hangup", ruleId: "emptyRoom" };
  }
  if (has("lateNight") && minute >= 40) {
    return { action: "manager", ruleId: "lateNight" };
  }
  return { action: "room", ruleId: "standard" };
}

export function judgeAnswer(call, action, activeRuleIds) {
  const resolved = resolveCall(call, activeRuleIds);
  const correct = resolved.action === action;
  const rule = RULES[resolved.ruleId];
  return {
    ok: correct,
    action,
    correctAction: resolved.action,
    ruleId: resolved.ruleId,
    title: correct ? "线路正确" : "接错线了",
    message: correct
      ? call.why
      : `${call.why} 正确操作是「${ACTIONS[resolved.action].label}」。`,
    ruleTitle: rule.title,
  };
}

export function defaultProfile() {
  return {
    version: SAVE_VERSION,
    unlockedNight: 1,
    completedNights: [],
    notes: [],
    bestScores: {},
    bestStars: {},
    endingTiers: [],
    bestEndless: 0,
    bestDaily: {},
    sound: true,
    volume: 0.65,
    introSeen: false,
    tutorialDone: false,
    tutorialStep: 0,
    textScale: "normal",
    haptics: true,
    reducedMotion: false,
    stats: {
      calls: 0,
      correct: 0,
      mistakes: 0,
      hints: 0,
      shifts: 0,
      storyEndings: 0,
      dailyCompleted: 0,
      endlessCompleted: 0,
      diagnosticsCompleted: 0,
      surveyResponses: 0,
    },
    achievements: [],
    playtest: createPlaytestState(),
    surveyDone: false,
    surveyAnswers: null,
    reportRuleUsage: {},
    mistakeRuleUsage: {},
    archiveCalls: [],
    dailyStreak: 0,
    bestDailyStreak: 0,
    lastDailyKey: "",
    consentVersion: 0,
    consentAt: null,
    session: null,
  };
}

function clampNumber(value, min, max, fallback) {
  const number = Number(value);
  if (!Number.isFinite(number)) return fallback;
  return Math.min(max, Math.max(min, number));
}

function mergeStats(raw) {
  const base = defaultProfile().stats;
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return base;
  return Object.fromEntries(
    Object.entries(base).map(([key, value]) => [
      key,
      Math.max(0, Math.floor(Number(raw[key]) || value)),
    ]),
  );
}

function mergeSurveyAnswers(raw) {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const difficulty = ["easy", "ok", "hard"].includes(raw.difficulty)
    ? raw.difficulty
    : null;
  const next = ["yes", "maybe", "no"].includes(raw.next) ? raw.next : null;
  if (!difficulty || !next || typeof raw.understood !== "boolean") return null;
  const hardestRule =
    raw.hardestRule === "unsure"
      ? "unsure"
      : RULES[raw.hardestRule]
        ? raw.hardestRule
        : "";
  return {
    difficulty,
    understood: raw.understood,
    next,
    hardestRule,
    comment:
      typeof raw.comment === "string"
        ? raw.comment.trim().slice(0, 160)
        : "",
    answeredAt: new Date(raw.answeredAt).getTime()
      ? new Date(raw.answeredAt).toISOString()
      : new Date().toISOString(),
  };
}

function mergeRuleUsage(raw) {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return {};
  const allowed = new Set(Object.keys(RULES));
  return Object.fromEntries(
    Object.entries(raw)
      .filter(
        ([key, value]) =>
          allowed.has(key) && Number.isFinite(Number(value)) && Number(value) > 0,
      )
      .map(([key, value]) => [key, Math.min(100000, Math.floor(Number(value)))]),
  );
}

export function mergeProfile(raw) {
  const base = defaultProfile();
  if (!raw || typeof raw !== "object") return base;
  const bestDaily =
    raw.bestDaily && typeof raw.bestDaily === "object" && !Array.isArray(raw.bestDaily)
      ? Object.fromEntries(
          Object.entries(raw.bestDaily)
            .filter(
              ([key, value]) =>
                /^\d{4}-\d{2}-\d{2}$/.test(key) && Number.isFinite(Number(value)),
            )
            .map(([key, value]) => [key, Math.max(0, Math.floor(Number(value)))]),
        )
      : {};
  const bestScores =
    raw.bestScores &&
    typeof raw.bestScores === "object" &&
    !Array.isArray(raw.bestScores)
      ? Object.fromEntries(
          Object.entries(raw.bestScores)
            .filter(
              ([key, value]) =>
                NIGHT_ORDER.map(String).includes(key) &&
                  Number.isFinite(Number(value)),
            )
            .map(([key, value]) => [key, Math.max(0, Math.floor(Number(value)))]),
        )
      : {};
  const bestStars =
    raw.bestStars &&
    typeof raw.bestStars === "object" &&
    !Array.isArray(raw.bestStars)
      ? Object.fromEntries(
          Object.entries(raw.bestStars)
            .filter(
              ([key, value]) =>
                NIGHT_ORDER.map(String).includes(key) &&
                Number.isFinite(Number(value)),
            )
            .map(([key, value]) => [
              key,
              Math.min(3, Math.max(0, Math.floor(Number(value)))),
            ]),
        )
      : {};
  const archiveCalls = Array.isArray(raw.archiveCalls)
    ? [...new Set(raw.archiveCalls.filter((id) => CALLS.some((call) => call.id === id)))]
    : [];
  const endingTiers = Array.isArray(raw.endingTiers)
    ? [...new Set(raw.endingTiers.filter((id) => ENDINGS[id]))]
    : [];
  const dailyStreak = clampNumber(raw.dailyStreak, 0, 100000, 0);
  const bestDailyStreak = Math.max(
    dailyStreak,
    clampNumber(raw.bestDailyStreak, 0, 100000, 0),
  );
  const lastDailyKey = /^\d{4}-\d{2}-\d{2}$/.test(String(raw.lastDailyKey || ""))
    ? String(raw.lastDailyKey)
    : "";
  return {
    ...base,
    ...raw,
    version: SAVE_VERSION,
    unlockedNight: clampNumber(raw.unlockedNight, 1, STORY_FINAL_NIGHT, 1),
    completedNights: Array.isArray(raw.completedNights)
      ? [...new Set(
          raw.completedNights
            .map(Number)
            .filter(
              (night) =>
                Number.isInteger(night) &&
                night >= 1 &&
                night <= STORY_FINAL_NIGHT,
            ),
        )].sort((a, b) => a - b)
      : [],
    notes: Array.isArray(raw.notes) ? [...new Set(raw.notes)] : [],
    bestScores,
    bestStars,
    endingTiers,
    bestEndless: Math.max(0, Math.floor(Number(raw.bestEndless) || 0)),
    bestDaily,
    archiveCalls,
    dailyStreak,
    bestDailyStreak,
    lastDailyKey,
    sound: raw.sound !== false,
    volume: clampNumber(raw.volume, 0, 1, base.volume),
    introSeen: Boolean(raw.introSeen),
    tutorialDone:
      Boolean(raw.tutorialDone) ||
      (Array.isArray(raw.completedNights) && raw.completedNights.length > 0),
    tutorialStep: clampNumber(raw.tutorialStep, 0, 3, 0),
    textScale: raw.textScale === "large" ? "large" : "normal",
    haptics: raw.haptics !== false,
    reducedMotion: raw.reducedMotion === true,
    stats: mergeStats(raw.stats),
    achievements: Array.isArray(raw.achievements)
      ? [...new Set(raw.achievements.filter((id) => ACHIEVEMENTS[id]))]
      : [],
    playtest: createPlaytestState(raw.playtest),
    surveyDone: raw.surveyDone === true,
    surveyAnswers: mergeSurveyAnswers(raw.surveyAnswers),
    reportRuleUsage: mergeRuleUsage(raw.reportRuleUsage),
    mistakeRuleUsage: mergeRuleUsage(raw.mistakeRuleUsage),
    consentVersion: clampNumber(raw.consentVersion, 0, 999, 0),
    consentAt:
      Number.isFinite(new Date(raw.consentAt).getTime())
        ? new Date(raw.consentAt).toISOString()
        : null,
    session: raw.session && typeof raw.session === "object" ? raw.session : null,
  };
}

function mulberry32(seed) {
  let state = seed >>> 0;
  return function random() {
    state += 0x6d2b79f5;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function localDateKey(date = new Date()) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function previousLocalDateKey(dateKey) {
  const [year, month, day] = String(dateKey).split("-").map(Number);
  if (!year || !month || !day) return "";
  const date = new Date(year, month - 1, day, 12);
  date.setDate(date.getDate() - 1);
  return localDateKey(date);
}

function hashString(value) {
  let hash = 2166136261;
  for (const char of String(value)) {
    hash ^= char.charCodeAt(0);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

function buildRandomQueue(seed, count, startMinute, step) {
  const pool = CALLS.filter(
    (call) => !call.final && !call.ringCount,
  ).map((call) => cloneCall(call));
  const random = mulberry32(seed);
  const queue = [...pool];
  for (let index = queue.length - 1; index > 0; index -= 1) {
    const swapIndex = Math.floor(random() * (index + 1));
    [queue[index], queue[swapIndex]] = [queue[swapIndex], queue[index]];
  }
  return queue.slice(0, count).map((call, index) => ({
    ...call,
    uid: `endless-${seed}-${index}`,
    time: formatTime(startMinute + index * step),
  }));
}

function normalizeSessionCall(call, index) {
  if (!call || typeof call !== "object") return null;
  if (
    typeof call.id !== "string" ||
    typeof call.time !== "string" ||
    !/^\d{2}:\d{2}$/.test(call.time) ||
    typeof call.line !== "string" ||
    typeof call.background !== "string"
  ) {
    return null;
  }
  return {
    ...call,
    uid: typeof call.uid === "string" ? call.uid : `${call.id}-resume-${index}`,
  };
}

export class Game {
  constructor(profile = null) {
    this.profile = mergeProfile(profile);
    this.phase = "title";
    this.mode = "story";
    this.night = 0;
    this.queue = [];
    this.idx = 0;
    this.composure = 3;
    this.maxComposure = 3;
    this.correct = 0;
    this.mistakes = 0;
    this.rules = [];
    this.lastResult = null;
    this.lastSeed = 1;
    this.startedAt = Date.now();
    this.dailyKey = null;
    this.hint = null;
    this.hintPenalty = 0;
    this.hintCount = 0;
    this.newAchievements = [];
    this.sessionRestored = false;
    this.tutorial = null;
    this.ruleUsage = {};
    this.diagnosticResults = [];
  }

  get current() {
    return this.queue[this.idx] || null;
  }

  get fullRules() {
    return this.rules.map((id) => RULES[id]);
  }

  get isLastCall() {
    return this.idx >= this.queue.length - 1;
  }

  startNight(night) {
    const data = getNightData(night);
    if (!data) return false;
    this.mode = "story";
    this.night = Number(night);
    this.queue = data.calls;
    this.idx = 0;
    this.composure = this.maxComposure;
    this.correct = 0;
    this.mistakes = 0;
    this.rules = data.rules;
    this.lastResult = null;
    this.dailyKey = null;
    this.hint = null;
    this.hintPenalty = 0;
    this.hintCount = 0;
    this.newAchievements = [];
    this.tutorial = null;
    this.ruleUsage = {};
    this.diagnosticResults = [];
    if (Number(night) === 1 && !this.profile.tutorialDone) {
      this.tutorial = { step: 0, viewedRegistry: false, mistakes: 0 };
      this.phase = "tutorial_intro";
    } else {
      this.phase = "briefing";
    }
    this.startedAt = Date.now();
    return true;
  }

  startEndless(seed = Date.now()) {
    this.mode = "endless";
    this.night = 0;
    this.lastSeed = seed;
    this.queue = buildRandomQueue(seed, 16, 2, 9);
    this.idx = 0;
    this.composure = this.maxComposure;
    this.correct = 0;
    this.mistakes = 0;
    this.rules = [...NIGHT_RULES[STORY_FINAL_NIGHT]];
    this.lastResult = null;
    this.dailyKey = null;
    this.hint = null;
    this.hintPenalty = 0;
    this.hintCount = 0;
    this.newAchievements = [];
    this.tutorial = null;
    this.ruleUsage = {};
    this.diagnosticResults = [];
    this.phase = "briefing";
    this.startedAt = Date.now();
    return true;
  }

  startDaily(dateKey = localDateKey()) {
    const key = /^\d{4}-\d{2}-\d{2}$/.test(String(dateKey))
      ? String(dateKey)
      : localDateKey();
    this.mode = "daily";
    this.night = 0;
    this.dailyKey = key;
    this.lastSeed = hashString(`zero-switchboard:${key}`);
    this.queue = buildRandomQueue(this.lastSeed, 8, 5, 17);
    this.idx = 0;
    this.composure = this.maxComposure;
    this.correct = 0;
    this.mistakes = 0;
    this.rules = [...NIGHT_RULES[STORY_FINAL_NIGHT]];
    this.lastResult = null;
    this.hint = null;
    this.hintPenalty = 0;
    this.hintCount = 0;
    this.newAchievements = [];
    this.tutorial = null;
    this.ruleUsage = {};
    this.diagnosticResults = [];
    this.phase = "briefing";
    this.startedAt = Date.now();
    return true;
  }

  startDiagnostic() {
    this.mode = "diagnostic";
    this.night = 0;
    this.queue = getDiagnosticData();
    this.idx = 0;
    this.composure = this.maxComposure;
    this.correct = 0;
    this.mistakes = 0;
    this.rules = [...NIGHT_RULES[STORY_FINAL_NIGHT]];
    this.lastResult = null;
    this.dailyKey = null;
    this.hint = null;
    this.hintPenalty = 0;
    this.hintCount = 0;
    this.newAchievements = [];
    this.tutorial = null;
    this.ruleUsage = {};
    this.diagnosticResults = [];
    this.phase = "briefing";
    this.startedAt = Date.now();
    return true;
  }

  tutorialNext() {
    if (!this.tutorial) return null;
    if (this.phase === "tutorial_intro" && this.tutorial.step === 0) {
      this.tutorial.step = 1;
      this.phase = "tutorial_shift";
      this.profile.tutorialStep = 1;
      return { phase: this.phase, step: 1 };
    }
    if (this.phase === "tutorial_shift" && this.tutorial.step === 1) {
      this.tutorial.step = 2;
      this.phase = "tutorial_lookup";
      this.profile.tutorialStep = 2;
      return { phase: this.phase, step: 2 };
    }
    if (this.phase === "tutorial_lookup" && this.tutorial.step === 2) {
      if (!this.tutorial.viewedRegistry) return null;
      this.tutorial.step = 3;
      this.phase = "tutorial_route";
      this.profile.tutorialStep = 3;
      return { phase: this.phase, step: 3 };
    }
    return null;
  }

  tutorialMarkRegistry() {
    if (!this.tutorial || this.phase !== "tutorial_lookup") return false;
    this.tutorial.viewedRegistry = true;
    return true;
  }

  tutorialAnswer(action) {
    if (
      !this.tutorial ||
      this.phase !== "tutorial_route" ||
      !this.current ||
      !ACTIONS[action]
    ) {
      return null;
    }
    const resolved = resolveCall(this.current, this.rules);
    if (action !== resolved.action) {
      this.tutorial.mistakes += 1;
      return {
        ok: false,
        mistakes: this.tutorial.mistakes,
        action,
        correctAction: resolved.action,
        message: "引导线路不扣灯。看一眼房号，再选一次。",
      };
    }
    this.profile.tutorialDone = true;
    this.profile.tutorialStep = 3;
    const mistakes = this.tutorial.mistakes;
    this.tutorial = null;
    this.idx += 1;
    this.correct += 1;
    this.profile.stats.calls += 1;
    this.profile.stats.correct += 1;
    this.addRuleUsage(resolved.ruleId);
    this.recordArchive(this.current);
    this.phase = "briefing";
    return {
      ok: true,
      mistakes,
      action,
      correctAction: resolved.action,
      nextIndex: this.idx,
      message: "第一通接对了，已经计入本夜。剩下的守则，等开门后再读。",
    };
  }

  beginShift() {
    if (this.phase !== "briefing") return false;
    this.phase = "shift";
    this.startedAt = Date.now();
    return true;
  }

  answer(action) {
    if (this.phase !== "shift" || !this.current || !ACTIONS[action]) return null;
    const archived = this.recordArchive(this.current);
    const result = judgeAnswer(this.current, action, this.rules);
    if (result.ok) {
      const remaining = this.queue.length - this.idx - 1;
      result.points = 100 + remaining * 5;
      this.correct += 1;
    } else {
      result.points = 0;
      this.mistakes += 1;
      if (this.mode !== "diagnostic") this.composure -= 1;
    }
    this.profile.stats.calls += 1;
    if (result.ok) this.profile.stats.correct += 1;
    else this.profile.stats.mistakes += 1;
    if (result.ruleId) this.addRuleUsage(result.ruleId);
    if (!result.ok && result.ruleId) {
      this.profile.mistakeRuleUsage[result.ruleId] =
        (this.profile.mistakeRuleUsage[result.ruleId] || 0) + 1;
    }
    if (this.mode === "diagnostic" && this.current?.diagnostic) {
      this.diagnosticResults.push({
        category: this.current.diagnostic,
        label: this.current.diagnosticLabel,
        ok: result.ok,
        choice: action,
        correct: result.correctAction,
        ruleId: result.ruleId,
      });
    }
    result.final = Boolean(this.current.final);
    result.archived = archived;
    this.lastResult = result;
    this.phase = "feedback";
    return result;
  }

  recordArchive(call = this.current) {
    const id = call?.id;
    if (!id || !CALLS.some((item) => item.id === id)) return false;
    if (this.profile.archiveCalls.includes(id)) return false;
    this.profile.archiveCalls.push(id);
    return true;
  }

  addRuleUsage(ruleId) {
    if (!RULES[ruleId]) return false;
    this.ruleUsage[ruleId] = (this.ruleUsage[ruleId] || 0) + 1;
    this.profile.reportRuleUsage[ruleId] =
      (this.profile.reportRuleUsage[ruleId] || 0) + 1;
    return true;
  }

  getRuleReview() {
    return Object.entries(this.ruleUsage)
      .filter(([ruleId]) => RULES[ruleId])
      .sort((a, b) => b[1] - a[1])
      .map(([ruleId, count]) => ({
        id: ruleId,
        title: RULES[ruleId].title,
        count,
      }));
  }

  getDiagnosticReview() {
    return this.diagnosticResults.map((result) => ({ ...result }));
  }

  submitSurvey(raw) {
    const answers = mergeSurveyAnswers(raw);
    if (!answers) return { ok: false, message: "请先回答全部三个问题。" };
    this.profile.surveyDone = true;
    this.profile.surveyAnswers = answers;
    this.profile.stats.surveyResponses += 1;
    return { ok: true, answers };
  }

  skipSurvey() {
    if (this.profile.surveyDone) return false;
    this.profile.surveyDone = true;
    this.profile.surveyAnswers = null;
    return true;
  }

  requestHint({ free = false } = {}) {
    if (this.phase !== "shift" || !this.current) return null;
    const resolved = resolveCall(this.current, this.rules);
    const rule = RULES[resolved.ruleId];
    if (!this.hint) {
      const cost = free ? 0 : 20;
      this.hint = {
        ruleId: rule.id,
        title: rule.title,
        text: rule.text,
        cost,
      };
      this.hintPenalty += cost;
      this.hintCount += 1;
      this.profile.stats.hints += 1;
    }
    return { ...this.hint, charged: this.hint.cost > 0 };
  }

  next() {
    if (this.phase !== "feedback") return null;
    if (this.composure <= 0) {
      this.phase = "failed";
      return { phase: "failed" };
    }
    if (this.isLastCall) {
      this.finishNight();
      return { phase: this.phase };
    }
    this.idx += 1;
    this.lastResult = null;
    this.hint = null;
    this.phase = "shift";
    return { phase: "shift", call: this.current };
  }

  finishNight() {
    const score = this.getScore();
    this.profile.stats.shifts += 1;
    if (this.mode === "endless") {
      this.profile.bestEndless = Math.max(this.profile.bestEndless, score);
      this.profile.stats.endlessCompleted += 1;
      this.evaluateAchievements();
      this.phase = "endlessEnd";
      return;
    }
    if (this.mode === "daily") {
      const key = this.dailyKey || localDateKey();
      this.profile.bestDaily[key] = Math.max(
        this.profile.bestDaily[key] || 0,
        score,
      );
      if (this.profile.lastDailyKey !== key) {
        this.profile.dailyStreak =
          this.profile.lastDailyKey === previousLocalDateKey(key)
            ? this.profile.dailyStreak + 1
            : 1;
        this.profile.bestDailyStreak = Math.max(
          this.profile.bestDailyStreak,
          this.profile.dailyStreak,
        );
        this.profile.lastDailyKey = key;
      }
      this.profile.stats.dailyCompleted += 1;
      this.evaluateAchievements();
      this.phase = "dailyEnd";
      return;
    }
    if (this.mode === "diagnostic") {
      this.profile.stats.diagnosticsCompleted += 1;
      this.phase = "diagnosticEnd";
      return;
    }
    const key = String(this.night);
    this.profile.bestScores[key] = Math.max(
      this.profile.bestScores[key] || 0,
      score,
    );
    this.profile.bestStars[key] = Math.max(
      this.profile.bestStars[key] || 0,
      this.getStars(),
    );
    if (!this.profile.completedNights.includes(this.night)) {
      this.profile.completedNights.push(this.night);
      this.profile.completedNights.sort((a, b) => a - b);
    }
    this.profile.unlockedNight = Math.max(
      this.profile.unlockedNight,
      Math.min(STORY_FINAL_NIGHT, this.night + 1),
    );
    const note = NIGHT_NOTES[this.night];
    if (note && !this.profile.notes.includes(note)) {
      this.profile.notes.push(note);
    }
    this.evaluateAchievements();
    this.phase = "nightEnd";
  }

  advanceStory() {
    if (this.phase !== "nightEnd") return false;
    if (this.night >= STORY_FINAL_NIGHT) {
      this.phase = "ending";
      this.profile.stats.storyEndings += 1;
      const tier = this.getEndingTier();
      if (!this.profile.endingTiers.includes(tier)) {
        this.profile.endingTiers.push(tier);
      }
      this.evaluateAchievements();
      return true;
    }
    return this.startNight(this.night + 1);
  }

  retry() {
    if (this.mode === "diagnostic") return this.startDiagnostic();
    if (this.mode === "daily") {
      return this.startDaily(this.dailyKey || localDateKey());
    }
    if (this.mode === "endless") return this.startEndless(Date.now());
    return this.startNight(this.night);
  }

  quitToTitle() {
    this.phase = "title";
    this.mode = "story";
    this.queue = [];
    this.lastResult = null;
    this.hint = null;
    this.profile.session = null;
  }

  getScore() {
    if (this.mode === "diagnostic") return this.correct * 100;
    return Math.max(
      0,
      this.correct * 100 +
        this.composure * 60 -
        this.mistakes * 40 -
        this.hintPenalty,
    );
  }

  getStars() {
    if (this.mistakes === 0) return 3;
    if (this.mistakes === 1) return 2;
    if (this.mistakes === 2) return 1;
    return 0;
  }

  getEndingTier() {
    if (!(this.lastResult?.final && this.lastResult?.ok)) return "failure";
    return NIGHT_ORDER.every(
      (night) => this.profile.bestStars[String(night)] === 3,
    )
      ? "perfect"
      : "true";
  }

  getSummary() {
    return {
      score: this.getScore(),
      stars: this.getStars(),
      correct: this.correct,
      mistakes: this.mistakes,
      composure: this.composure,
      calls: this.queue.length,
      note: this.mode === "story" ? NIGHT_NOTES[this.night] : null,
      best:
        this.mode === "endless"
          ? this.profile.bestEndless
          : this.mode === "daily"
            ? this.profile.bestDaily[this.dailyKey] || 0
            : this.mode === "story"
              ? this.profile.bestScores[String(this.night)] || 0
              : 0,
      finalResolved: Boolean(
        this.mode === "story" &&
          this.night === STORY_FINAL_NIGHT &&
          this.lastResult?.final &&
          this.lastResult?.ok,
      ),
      dailyKey: this.dailyKey,
      mode: this.mode,
    };
  }

  evaluateAchievements() {
    const current = new Set(this.profile.achievements);
    const unlocked = [];
    const unlock = (id) => {
      if (!current.has(id) && ACHIEVEMENTS[id]) {
        current.add(id);
        unlocked.push(ACHIEVEMENTS[id]);
      }
    };
    if (this.profile.completedNights.length > 0) unlock("first_shift");
    if (this.mistakes === 0 && this.correct > 0) unlock("perfect_night");
    if (
      this.profile.completedNights.some(
        (night) => Number(night) >= ACT_TWO_START_NIGHT,
      )
    ) {
      unlock("act_two");
    }
    if (this.profile.completedNights.length >= STORY_NIGHTS) {
      unlock("all_nights");
    }
    if (
      NIGHT_ORDER.every(
        (night) => this.profile.bestStars[String(night)] === 3,
      )
    ) {
      unlock("perfect_run");
    }
    if (
      this.night === STORY_FINAL_NIGHT &&
      this.lastResult?.final &&
      this.lastResult?.ok
    ) {
      unlock("final_call");
    }
    if (this.mode === "endless" && this.phase === "endlessEnd") unlock("overtime");
    if (this.profile.stats.dailyCompleted >= 5) unlock("daily_five");
    if (this.profile.archiveCalls.length >= 60) unlock("archive_half");
    if (this.profile.archiveCalls.length >= CALLS.length) unlock("archive_full");
    if (this.profile.dailyStreak >= 7) unlock("daily_seven");
    this.profile.achievements = [...current];
    this.newAchievements = [...this.newAchievements, ...unlocked];
  }

  exportSession() {
    if (
      ![
        "briefing",
        "shift",
        "feedback",
        "tutorial_intro",
        "tutorial_shift",
        "tutorial_lookup",
        "tutorial_route",
      ].includes(this.phase)
    ) {
      return null;
    }
    if (!["story", "endless", "daily", "diagnostic"].includes(this.mode)) {
      return null;
    }
    if (!this.queue.length) return null;
    return {
      version: SAVE_VERSION,
      mode: this.mode,
      night: this.night,
      dailyKey: this.dailyKey,
      lastSeed: this.lastSeed,
      queue: this.queue.map((call) => ({ ...call })),
      idx: this.idx,
      composure: this.composure,
      correct: this.correct,
      mistakes: this.mistakes,
      rules: [...this.rules],
      phase: this.phase,
      lastResult: this.lastResult ? { ...this.lastResult } : null,
      hint: this.hint ? { ...this.hint } : null,
      hintPenalty: this.hintPenalty,
      hintCount: this.hintCount,
      tutorial: this.tutorial ? { ...this.tutorial } : null,
      ruleUsage: { ...this.ruleUsage },
      diagnosticResults: this.diagnosticResults.map((result) => ({
        ...result,
      })),
      startedAt: this.startedAt,
    };
  }

  resumeSession(session) {
    if (!session || session.version !== SAVE_VERSION) return false;
    if (!["story", "endless", "daily", "diagnostic"].includes(session.mode)) {
      return false;
    }
    if (!Array.isArray(session.queue) || !session.queue.length) return false;
    const queue = session.queue.map(normalizeSessionCall);
    if (queue.some((call) => !call)) return false;
    const idx = Math.floor(Number(session.idx) || 0);
    if (idx < 0 || idx >= queue.length) return false;
    const rules = Array.isArray(session.rules)
      ? session.rules.filter((id) => RULES[id] && id !== "standard")
      : [];
    if (!rules.length) return false;
    if (
      session.mode === "story" &&
      (!Number.isInteger(Number(session.night)) ||
        Number(session.night) < 1 ||
        Number(session.night) > STORY_FINAL_NIGHT)
    ) {
      return false;
    }
    this.mode = session.mode;
    this.night = clampNumber(session.night, 0, STORY_FINAL_NIGHT, 0);
    this.dailyKey = session.mode === "daily" ? session.dailyKey : null;
    this.lastSeed = Number(session.lastSeed) || 1;
    this.queue = queue;
    this.idx = idx;
    this.composure = clampNumber(
      session.composure,
      0,
      this.maxComposure,
      this.maxComposure,
    );
    this.correct = Math.max(0, Math.floor(Number(session.correct) || 0));
    this.mistakes = Math.max(0, Math.floor(Number(session.mistakes) || 0));
    this.rules = rules;
    const tutorialPhases = [
      "tutorial_intro",
      "tutorial_shift",
      "tutorial_lookup",
      "tutorial_route",
    ];
    this.phase =
      ["briefing", "shift", "feedback", ...tutorialPhases].includes(session.phase)
        ? session.phase
        : "shift";
    if (tutorialPhases.includes(this.phase)) {
      if (!session.tutorial || typeof session.tutorial !== "object") return false;
      this.tutorial = {
        step: clampNumber(session.tutorial.step, 0, 3, 0),
        viewedRegistry: Boolean(session.tutorial.viewedRegistry),
        mistakes: Math.max(0, Math.floor(Number(session.tutorial.mistakes) || 0)),
      };
    } else {
      this.tutorial = null;
    }
    this.lastResult =
      session.lastResult && typeof session.lastResult === "object"
        ? { ...session.lastResult }
        : null;
    this.hint =
      session.hint && typeof session.hint === "object" ? { ...session.hint } : null;
    this.hintPenalty = Math.max(0, Number(session.hintPenalty) || 0);
    this.hintCount = Math.max(0, Number(session.hintCount) || 0);
    this.ruleUsage = mergeRuleUsage(session.ruleUsage);
    this.diagnosticResults =
      this.mode === "diagnostic" && Array.isArray(session.diagnosticResults)
        ? session.diagnosticResults
            .filter((result) => result && RULES[result.ruleId])
            .slice(-5)
            .map((result) => ({
              category: String(result.category || "").slice(0, 40),
              label: String(result.label || "").slice(0, 40),
              ok: result.ok === true,
              choice: ACTIONS[result.choice] ? result.choice : "hangup",
              correct: ACTIONS[result.correct] ? result.correct : "hangup",
              ruleId: RULES[result.ruleId] ? result.ruleId : "standard",
            }))
        : [];
    this.startedAt = Number(session.startedAt) || Date.now();
    this.sessionRestored = true;
    return true;
  }
}
