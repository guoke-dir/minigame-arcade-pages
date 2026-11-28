// 本地试玩回收台：只依赖已导出的匿名 JSON，不上传、不读取原始备注。
import { sanitizePlaytestEvent } from "./playtest.js";
import { STORY_FINAL_NIGHT } from "./engine.js";

export const PLAYTEST_TARGET_PLAYERS = 20;
export const PLAYTEST_THRESHOLDS = {
  nightCompletion: 0.7,
  surveyCoverage: 0.7,
  understood: 0.7,
  continue: 0.5,
};

const DIAGNOSTIC_LABELS = {
  registry: "登记簿矛盾",
  time: "时间规则",
  sound: "听筒背景",
  identity: "来电身份",
  line: "插孔编号",
};

const RULE_LABELS = {
  emptyRoom: "空房挂断",
  maintenance: "维修走保安",
  lateNight: "四十分以后",
  rain: "雨声",
  port13: "13 号插孔",
  room402: "402 不接电话",
  after2: "两点以后",
  nameMismatch: "姓名不符",
  silence: "沉默来电",
  thirdRing: "同一房号第三次",
  voiceMismatch: "声音不符",
  tape: "磁带倒转",
  standard: "普通客房",
};

function ratio(count, total) {
  return total > 0 ? Math.round((count / total) * 1000) / 1000 : 0;
}

function validIso(value, fallback = "") {
  const time = new Date(value).getTime();
  return Number.isFinite(time) ? new Date(time).toISOString() : fallback;
}

function normalizeSurvey(raw) {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  if (!["easy", "ok", "hard"].includes(raw.difficulty)) return null;
  if (typeof raw.understood !== "boolean") return null;
  if (!["yes", "maybe", "no"].includes(raw.next)) return null;
  return {
    difficulty: raw.difficulty,
    understood: raw.understood,
    next: raw.next,
    hardestRule:
      typeof raw.hardestRule === "string" ? raw.hardestRule.slice(0, 40) : "",
  };
}

export function normalizePlaytestRecord(raw) {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  if (raw.format !== "zero-switchboard-playtest") return null;
  if (
    typeof raw.installId !== "string" ||
    !/^pt_[A-Za-z0-9_-]{8,80}$/.test(raw.installId)
  ) {
    return null;
  }
  const summary =
    raw.summary && typeof raw.summary === "object" && !Array.isArray(raw.summary)
      ? raw.summary
      : {};
  const completedNights = Array.isArray(summary.completedNights)
    ? [
        ...new Set(
          summary.completedNights
            .map(Number)
            .filter(
              (night) =>
                Number.isInteger(night) &&
                night >= 1 &&
                night <= STORY_FINAL_NIGHT,
            ),
        ),
      ].sort((a, b) => a - b)
    : [];
  const events = Array.isArray(raw.events)
    ? raw.events.map(sanitizePlaytestEvent).filter(Boolean).slice(-600)
    : [];
  const firstNightEnd = events.some(
    (event) => event.type === "night_end" && Number(event.data.night) === 1,
  );
  const firstNightAnswers = events.filter(
    (event) =>
      event.type === "answer" &&
      /^n1c\d+$/.test(String(event.data.call_id || "")),
  );
  const diagnosticAnswers = events.filter(
    (event) => event.type === "answer" && DIAGNOSTIC_LABELS[event.data.category],
  );
  return {
    installId: raw.installId,
    appVersion:
      typeof raw.appVersion === "string" ? raw.appVersion.slice(0, 20) : "",
    exportedAt: validIso(raw.exportedAt),
    tutorialDone:
      raw.tutorialDone === true ||
      events.some((event) => event.type === "tutorial_complete"),
    completedNights,
    firstNightCompleted: completedNights.includes(1) || firstNightEnd,
    summary: {
      calls: Math.max(0, Number(summary.calls) || 0),
      mistakes: Math.max(0, Number(summary.mistakes) || 0),
      hints: Math.max(0, Number(summary.hints) || 0),
      diagnosticsCompleted: Math.max(
        0,
        Number(summary.diagnosticsCompleted) || 0,
      ),
    },
    survey: normalizeSurvey(raw.survey),
    events,
    firstNightMistakes: firstNightAnswers.filter(
      (event) => event.data.correct === false,
    ).length,
    openedRegistry: events.some((event) => event.type === "registry_open"),
    openedRules: events.some((event) => event.type === "rules_open"),
    diagnosticAnswers: diagnosticAnswers.map((event) => ({
      category: event.data.category,
      correct: event.data.correct === true,
    })),
  };
}

export function aggregatePlaytestRecords(rawRecords) {
  const normalized = (Array.isArray(rawRecords) ? rawRecords : [])
    .map(normalizePlaytestRecord)
    .filter(Boolean);
  const byInstall = new Map();
  let duplicates = 0;
  for (const record of normalized) {
    const previous = byInstall.get(record.installId);
    if (!previous) {
      byInstall.set(record.installId, record);
      continue;
    }
    duplicates += 1;
    if (
      new Date(record.exportedAt).getTime() >=
      new Date(previous.exportedAt).getTime()
    ) {
      byInstall.set(record.installId, record);
    }
  }
  const records = [...byInstall.values()];
  const surveys = records.map((record) => record.survey).filter(Boolean);
  const completed = records.filter((record) => record.firstNightCompleted).length;
  const understood = surveys.filter((survey) => survey.understood).length;
  const continueYes = surveys.filter((survey) => survey.next === "yes").length;
  const diagnosticAnswers = records.flatMap(
    (record) => record.diagnosticAnswers,
  );
  const diagnosticCorrect = diagnosticAnswers.filter(
    (answer) => answer.correct,
  ).length;
  const categoryStats = {};
  for (const answer of diagnosticAnswers) {
    const current = categoryStats[answer.category] || {
      id: answer.category,
      label: DIAGNOSTIC_LABELS[answer.category],
      total: 0,
      correct: 0,
      rate: 0,
    };
    current.total += 1;
    if (answer.correct) current.correct += 1;
    categoryStats[answer.category] = current;
  }
  for (const item of Object.values(categoryStats)) {
    item.rate = ratio(item.correct, item.total);
  }
  const mistakeByRule = {};
  for (const record of records) {
    for (const event of record.events) {
      if (event.type !== "answer" || event.data.correct !== false) continue;
      const rule = String(event.data.rule || "");
      if (!RULE_LABELS[rule]) continue;
      mistakeByRule[rule] = (mistakeByRule[rule] || 0) + 1;
    }
  }
  const mistakeStats = Object.entries(mistakeByRule)
    .map(([id, count]) => ({
      id,
      label: RULE_LABELS[id],
      count,
    }))
    .sort((a, b) => b.count - a.count);
  const difficulty = { easy: 0, ok: 0, hard: 0 };
  for (const survey of surveys) difficulty[survey.difficulty] += 1;
  const metrics = {
    submittedPlayers: records.length,
    completedPlayers: completed,
    nightCompletionRate: ratio(completed, records.length),
    tutorialCompletionRate: ratio(
      records.filter((record) => record.tutorialDone).length,
      records.length,
    ),
    surveyResponses: surveys.length,
    surveyCoverageRate: ratio(surveys.length, records.length),
    understoodRate: ratio(understood, surveys.length),
    continueRate: ratio(continueYes, surveys.length),
    diagnosticAnswers: diagnosticAnswers.length,
    diagnosticAccuracy: diagnosticAnswers.length
      ? ratio(diagnosticCorrect, diagnosticAnswers.length)
      : null,
    registryOpenRate: ratio(
      records.filter((record) => record.openedRegistry).length,
      records.length,
    ),
    rulesOpenRate: ratio(
      records.filter((record) => record.openedRules).length,
      records.length,
    ),
    averageFirstNightMistakes: records.length
      ? Math.round(
          (records.reduce(
            (sum, record) => sum + record.firstNightMistakes,
            0,
          ) /
            records.length) *
            10,
        ) / 10
      : 0,
    difficulty,
  };
  const criteria = {
    targetPlayers: records.length >= PLAYTEST_TARGET_PLAYERS,
    nightCompletion:
      metrics.nightCompletionRate >= PLAYTEST_THRESHOLDS.nightCompletion,
    surveyCoverage:
      metrics.surveyCoverageRate >= PLAYTEST_THRESHOLDS.surveyCoverage,
    understood: metrics.understoodRate >= PLAYTEST_THRESHOLDS.understood,
  };
  const issues = [];
  if (!criteria.targetPlayers) {
    issues.push(
      `还差 ${PLAYTEST_TARGET_PLAYERS - records.length} 名有效玩家导出，目标 ${PLAYTEST_TARGET_PLAYERS} 名。`,
    );
  }
  if (!criteria.nightCompletion) {
    issues.push(
      `首夜完成率 ${(metrics.nightCompletionRate * 100).toFixed(0)}%，低于 70%。`,
    );
  }
  if (!criteria.surveyCoverage) {
    issues.push(
      `问卷覆盖率 ${(metrics.surveyCoverageRate * 100).toFixed(0)}%，低于 70%。`,
    );
  }
  if (!criteria.understood) {
    issues.push(
      `能说出接线依据的比例 ${(metrics.understoodRate * 100).toFixed(0)}%，低于 70%。`,
    );
  }
  if (surveys.length && metrics.continueRate < PLAYTEST_THRESHOLDS.continue) {
    issues.push(
      `愿意继续的比例 ${(metrics.continueRate * 100).toFixed(0)}%，低于 50%，先检查钩子。`,
    );
  }
  const weakestCategory = Object.values(categoryStats)
    .filter((item) => item.total > 0)
    .sort((a, b) => a.rate - b.rate)[0];
  if (weakestCategory && weakestCategory.rate < 0.7) {
    issues.push(
      `最薄弱线索是“${weakestCategory.label}”，正确率 ${(weakestCategory.rate * 100).toFixed(0)}%。`,
    );
  }
  return {
    generatedAt: new Date().toISOString(),
    target: PLAYTEST_TARGET_PLAYERS,
    thresholds: { ...PLAYTEST_THRESHOLDS },
    receivedFiles: normalized.length,
    duplicateRecords: duplicates,
    invalidRecords:
      (Array.isArray(rawRecords) ? rawRecords.length : 0) - normalized.length,
    metrics,
    criteria,
    passed: Object.values(criteria).every(Boolean),
    issues,
    categoryStats: Object.values(categoryStats).sort(
      (a, b) => a.rate - b.rate,
    ),
    mistakeStats,
    topMistakeRule: mistakeStats[0] || null,
    weakestCategory: weakestCategory || null,
    participants: records
      .map((record) => ({
        installId: record.installId,
        appVersion: record.appVersion,
        exportedAt: record.exportedAt,
        firstNightCompleted: record.firstNightCompleted,
        tutorialDone: record.tutorialDone,
        difficulty: record.survey?.difficulty || null,
        understood: record.survey?.understood ?? null,
        next: record.survey?.next || null,
        diagnosticAnswers: record.diagnosticAnswers.length,
      }))
      .sort((a, b) => a.installId.localeCompare(b.installId)),
  };
}
