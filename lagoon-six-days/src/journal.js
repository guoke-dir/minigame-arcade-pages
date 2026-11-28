import { CHAPTERS, levelsInChapter } from "./chapters.js";
import { SPECIES } from "./engine.js";

export const BADGES = [
  {
    id: "first-note",
    title: "第一笔潮线",
    note: "完成第一座潮池",
    earned: (summary) => summary.completedCount >= 1,
  },
  {
    id: "first-chapter",
    title: "合上手账第一页",
    note: "完成第一章",
    earned: (summary) => summary.chapterCompletion["first-lines"] === 1,
  },
  {
    id: "ten-stars",
    title: "十颗潮星",
    note: "累计获得 10 颗星",
    earned: (summary) => summary.totalStars >= 10,
  },
  {
    id: "five-species",
    title: "池畔初识",
    note: "遇见 5 类住户",
    earned: (summary) => summary.discoveredCount >= 5,
  },
  {
    id: "three-perfect",
    title: "三次刚好",
    note: "让 3 座潮池全部舒适",
    earned: (summary) => summary.perfectCount >= 3,
  },
  {
    id: "storm-witness",
    title: "风暴见证者",
    note: "完成第四章",
    earned: (summary) => summary.chapterCompletion["storm-week"] === 1,
  },
  {
    id: "halfway",
    title: "半本观察录",
    note: "完成 40 座潮池",
    earned: (summary) => summary.completedCount >= 40,
  },
  {
    id: "daily-seven",
    title: "七次潮汐留痕",
    note: "在 7 个不同日期打开今日潮池",
    earned: (summary) => summary.dailyCount >= 7,
  },
  {
    id: "daily-perfect",
    title: "今日刚好",
    note: "任意今日潮池拿到 3 星",
    earned: (summary) => summary.dailyPerfect,
  },
  {
    id: "all-species",
    title: "潮间带熟人",
    note: "遇见全部 10 类住户",
    earned: (summary) => summary.discoveredCount >= Object.keys(SPECIES).length,
  },
  {
    id: "all-pools",
    title: "八十池观察家",
    note: "完成全部 80 座潮池",
    earned: (summary) => summary.completedCount >= summary.totalLevels,
  },
  {
    id: "all-stars",
    title: "满潮星图",
    note: "收集全部 240 颗星",
    earned: (summary) => summary.totalStars >= summary.totalLevels * 3,
  },
];

function dateKeyToUtc(key) {
  const [year, month, day] = key.split("-").map(Number);
  return Date.UTC(year, month - 1, day);
}

export function dailyStreak(daily, todayKey) {
  let current = 0;
  let cursor = dateKeyToUtc(todayKey);
  while (daily[new Date(cursor).toISOString().slice(0, 10)]) {
    current += 1;
    cursor -= 86400000;
  }
  const all = Object.keys(daily).sort();
  let best = 0;
  let run = 0;
  let previous = null;
  for (const key of all) {
    const value = dateKeyToUtc(key);
    run = previous !== null && value - previous === 86400000 ? run + 1 : 1;
    best = Math.max(best, run);
    previous = value;
  }
  return { current, best };
}

export function summarizeJournal(progress, levels, todayKey) {
  const completed = new Set(
    levels.filter((level) => progress.completed[level.id]).map((level) => level.id),
  );
  const discovered = new Set(progress.discovered ?? []);
  for (const level of levels) {
    if (!completed.has(level.id)) continue;
    for (const habitat of level.habitats) discovered.add(habitat.species);
  }
  const totalStars = levels.reduce((total, level) => total + (progress.stars[level.id] || 0), 0);
  const perfectCount = levels.filter((level) => progress.stars[level.id] === 3).length;
  const chapterCompletion = {};
  const chapterStats = CHAPTERS.map((chapter) => {
    const chapterLevels = levelsInChapter(chapter, levels);
    const done = chapterLevels.filter((level) => completed.has(level.id)).length;
    const stars = chapterLevels.reduce(
      (total, level) => total + (progress.stars[level.id] || 0),
      0,
    );
    chapterCompletion[chapter.id] =
      chapterLevels.length > 0 && done === chapterLevels.length ? 1 : 0;
    return { ...chapter, done, total: chapterLevels.length, stars, maxStars: chapterLevels.length * 3 };
  });
  const dailyEntries = Object.values(progress.daily ?? {});
  const summary = {
    completedCount: completed.size,
    totalLevels: levels.length,
    totalStars,
    maxStars: levels.length * 3,
    perfectCount,
    discovered: [...discovered],
    discoveredCount: discovered.size,
    totalSpecies: Object.keys(SPECIES).length,
    chapterCompletion,
    chapterStats,
    dailyCount: dailyEntries.length,
    dailyPerfect: dailyEntries.some((entry) => entry.stars === 3),
    streak: dailyStreak(progress.daily ?? {}, todayKey),
  };
  summary.badges = BADGES.map((badge) => ({
    ...badge,
    earned: badge.earned(summary),
  }));
  summary.earnedBadges = summary.badges.filter((badge) => badge.earned);
  return summary;
}
