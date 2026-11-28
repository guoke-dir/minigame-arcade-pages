export const CHAPTERS = [
  {
    id: "first-lines",
    title: "第一章 · 潮线初识",
    short: "潮线初识",
    subtitle: "学会画一条让住户呼吸的线",
    start: 0,
    end: 3,
  },
  {
    id: "ebb-notes",
    title: "第二章 · 退潮手记",
    short: "退潮手记",
    subtitle: "连续干湿、首末日与邻里关系",
    start: 4,
    end: 7,
  },
  {
    id: "relations",
    title: "第三章 · 连续与关系",
    short: "连续与关系",
    subtitle: "六户叠加，错峰与风暴前夜",
    start: 8,
    end: 17,
  },
  {
    id: "storm-week",
    title: "第四章 · 风暴周",
    short: "风暴周",
    subtitle: "不可移动的日子越来越多",
    start: 18,
    end: 23,
  },
  {
    id: "moon-echo",
    title: "第五章 · 月潮回声",
    short: "月潮回声",
    subtitle: "在固定潮位之间收束旧规则",
    start: 24,
    end: 29,
  },
  {
    id: "salt-garden",
    title: "第六章 · 盐雾花园",
    short: "盐雾花园",
    subtitle: "住户会在周中换一层石阶",
    start: 30,
    end: 39,
  },
  {
    id: "migration-route",
    title: "第七章 · 迁徙航线",
    short: "迁徙航线",
    subtitle: "把换阶、邻里与风暴叠在同一条线",
    start: 40,
    end: 49,
  },
  {
    id: "grand-tide",
    title: "第八章 · 大潮回声",
    short: "大潮回声",
    subtitle: "三次风暴后的礁湖，还有外海",
    start: 50,
    end: 59,
  },
  {
    id: "outer-route",
    title: "第九章 · 外海航线",
    short: "外海航线",
    subtitle: "风暴之间，六户重新分房",
    start: 60,
    end: 69,
  },
  {
    id: "archipelago",
    title: "第十章 · 群岛终章",
    short: "群岛终章",
    subtitle: "把最后一条潮线写进手账",
    start: 70,
    end: 79,
  },
];

export function chapterForIndex(index) {
  return (
    CHAPTERS.find((chapter) => index >= chapter.start && index <= chapter.end) ??
    CHAPTERS[CHAPTERS.length - 1]
  );
}

export function levelsInChapter(chapter, levels) {
  return levels.slice(chapter.start, chapter.end + 1);
}
