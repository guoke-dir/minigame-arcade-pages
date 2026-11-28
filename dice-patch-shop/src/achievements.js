export const ACHIEVEMENT_DEFS = [
  {
    id: "first-run",
    name: "初次开张",
    desc: "完成第一局云街工单",
    hint: "先修好第一台机器，再完成整局。",
    icon: "🏪",
  },
  {
    id: "cloud-street",
    name: "云街全亮",
    desc: "修好一局里的全部 12 台机器",
    hint: "优先选顺线奖励和万能补丁，稳过后期锁格。",
    icon: "💡",
  },
  {
    id: "s-rank",
    name: "金牌修理工",
    desc: "拿到一次 S 评级",
    hint: "熟客券和双倍格能把结算分数推过 S 线。",
    icon: "🏅",
  },
  {
    id: "three-shifts",
    name: "三班倒",
    desc: "完成早班、午班、晚班各一局",
    hint: "每天三档工单共用日期，但规则不同。",
    icon: "🌤️",
  },
  {
    id: "toolbox",
    name: "工具箱满员",
    desc: "一局里收集 5 件工具",
    hint: "尽量不要跳过升级，核心工具保底会帮你。",
    icon: "🧰",
  },
  {
    id: "ten-runs",
    name: "老主顾",
    desc: "累计完成 10 局",
    hint: "失败局不计入完成数，但会进入最近营业记录。",
    icon: "🪑",
  },
  {
    id: "hundred-machines",
    name: "百台纪念",
    desc: "累计修好 100 台机器",
    hint: "每次通关大约能修 10–12 台，十局左右可达成。",
    icon: "⚙️",
  },
  {
    id: "night-owl",
    name: "夜班常客",
    desc: "完成一局晚班工单",
    hint: "晚班每次整线故障，带防抖支架会轻松很多。",
    icon: "🌙",
  },
];

const RANK_ORDER = { C: 0, B: 1, A: 2, S: 3 };

export function betterRank(a, b) {
  return (RANK_ORDER[a] ?? 0) >= (RANK_ORDER[b] ?? 0) ? a : b;
}

export function unlockedAchievements(stats) {
  if (!stats) return [];
  const unlocked = [];
  if (stats.wins >= 1) unlocked.push("first-run");
  if (stats.bestCleared >= 12) unlocked.push("cloud-street");
  if (stats.bestRank === "S") unlocked.push("s-rank");
  if (Array.isArray(stats.dailyVariants) && stats.dailyVariants.length >= 3) {
    unlocked.push("three-shifts");
  }
  if (stats.toolsMax >= 5) unlocked.push("toolbox");
  if (stats.runs >= 10) unlocked.push("ten-runs");
  if (stats.totalMachines >= 100) unlocked.push("hundred-machines");
  if (stats.dailyVariants?.includes("night")) unlocked.push("night-owl");
  return unlocked;
}

export function achievementProgress(stats) {
  const unlocked = unlockedAchievements(stats);
  return {
    unlocked,
    total: ACHIEVEMENT_DEFS.length,
    ratio: unlocked.length / ACHIEVEMENT_DEFS.length,
  };
}
