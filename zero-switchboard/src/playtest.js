// 匿名试玩记录：只保存玩法事件和安装级随机 ID，不采集姓名、联系方式或设备指纹。
export const PLAYTEST_VERSION = 1;
export const APP_VERSION = "0.9.1";
export const MAX_PLAYTEST_EVENTS = 600;

export const PLAYTEST_EVENT_TYPES = new Set([
  "session_start",
  "tutorial_start",
  "tutorial_lock",
  "tutorial_lookup",
  "tutorial_miss",
  "tutorial_complete",
  "night_start",
  "daily_start",
  "endless_start",
  "shift_begin",
  "registry_open",
  "rules_open",
  "rulebook_open",
  "pause_open",
  "settings_open",
  "hint",
  "answer",
  "next_call",
  "night_end",
  "daily_end",
  "endless_end",
  "diagnostic_start",
  "diagnostic_end",
  "survey_submit",
  "survey_skip",
  "advance_story",
  "ending",
  "retry",
  "quit",
  "resume",
  "share",
  "share_image",
  "export",
  "archive_open",
  "save_export",
  "save_restore",
  "update_reload",
]);

const SAFE_DATA_KEYS = new Set([
  "app_version",
  "night",
  "tutorial",
  "seed",
  "daily_key",
  "mode",
  "idx",
  "call_id",
  "choice",
  "correct",
  "rule",
  "call_index",
  "composure",
  "time_on_call_ms",
  "step",
  "phase",
  "room",
  "opened",
  "mistakes",
  "score",
  "events",
  "tutorial_done",
  "resumed",
  "penalty",
  "calls",
  "retry",
  "duration_ms",
  "next_call_index",
  "difficulty",
  "understood",
  "next",
  "hardest_rule",
  "has_comment",
  "category",
  "diagnostics",
]);

function makeInstallId() {
  const uuid = globalThis.crypto?.randomUUID?.();
  if (uuid) return `pt_${uuid}`;
  const random = Math.random().toString(36).slice(2, 12);
  return `pt_${Date.now().toString(36)}_${random}`;
}

function validIso(value, fallback = new Date().toISOString()) {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? fallback : date.toISOString();
}

function safeEventData(data) {
  const result = {};
  if (!data || typeof data !== "object" || Array.isArray(data)) return result;
  for (const [key, value] of Object.entries(data).slice(0, 16)) {
    if (!SAFE_DATA_KEYS.has(key)) continue;
    if (typeof value === "string") {
      result[key] = value.slice(0, 80);
    } else if (typeof value === "number" && Number.isFinite(value)) {
      result[key] = value;
    } else if (typeof value === "boolean") {
      result[key] = value;
    }
  }
  return result;
}

export function sanitizePlaytestEvent(raw) {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  if (!PLAYTEST_EVENT_TYPES.has(raw.type)) return null;
  return {
    at: validIso(raw.at),
    type: raw.type,
    data: safeEventData(raw.data),
  };
}

export function createPlaytestState(raw = null) {
  const events = Array.isArray(raw?.events)
    ? raw.events.map(sanitizePlaytestEvent).filter(Boolean).slice(-MAX_PLAYTEST_EVENTS)
    : [];
  return {
    version: PLAYTEST_VERSION,
    installId:
      typeof raw?.installId === "string" &&
      /^pt_[A-Za-z0-9_-]{8,80}$/.test(raw.installId)
        ? raw.installId
        : makeInstallId(),
    startedAt: validIso(raw?.startedAt),
    events,
  };
}

export function appendPlaytestEvent(playtest, type, data = {}, now = new Date()) {
  if (!PLAYTEST_EVENT_TYPES.has(type)) return null;
  const event = sanitizePlaytestEvent({
    at: validIso(now),
    type,
    data: safeEventData(data),
  });
  if (!event) return null;
  playtest.events.push(event);
  if (playtest.events.length > MAX_PLAYTEST_EVENTS) {
    playtest.events.splice(0, playtest.events.length - MAX_PLAYTEST_EVENTS);
  }
  return event;
}

export function buildPlaytestExport(profile, now = new Date()) {
  const stats = profile?.stats || {};
  const completedNights = Array.isArray(profile?.completedNights)
    ? [...profile.completedNights]
    : [];
  return {
    format: "zero-switchboard-playtest",
    version: PLAYTEST_VERSION,
    appVersion: APP_VERSION,
    exportedAt: validIso(now),
    installId: profile?.playtest?.installId || null,
    startedAt: profile?.playtest?.startedAt || null,
    tutorialDone: Boolean(profile?.tutorialDone),
    summary: {
      calls: Number(stats.calls) || 0,
      correct: Number(stats.correct) || 0,
      mistakes: Number(stats.mistakes) || 0,
      hints: Number(stats.hints) || 0,
      shifts: Number(stats.shifts) || 0,
      dailyCompleted: Number(stats.dailyCompleted) || 0,
      endlessCompleted: Number(stats.endlessCompleted) || 0,
      storyEndings: Number(stats.storyEndings) || 0,
      diagnosticsCompleted: Number(stats.diagnosticsCompleted) || 0,
      surveyResponses: Number(stats.surveyResponses) || 0,
      mistakeByRule:
        profile?.mistakeRuleUsage &&
        typeof profile.mistakeRuleUsage === "object" &&
        !Array.isArray(profile.mistakeRuleUsage)
          ? { ...profile.mistakeRuleUsage }
          : {},
      completedNights,
      achievements: Array.isArray(profile?.achievements)
        ? [...profile.achievements]
        : [],
    },
    survey: profile?.surveyAnswers
      ? {
          difficulty: profile.surveyAnswers.difficulty,
          understood: Boolean(profile.surveyAnswers.understood),
          next: profile.surveyAnswers.next,
          hardestRule: profile.surveyAnswers.hardestRule || "",
          comment: profile.surveyAnswers.comment || "",
          answeredAt: profile.surveyAnswers.answeredAt,
        }
      : null,
    events: Array.isArray(profile?.playtest?.events)
      ? profile.playtest.events.map((event) => ({
          at: event.at,
          type: event.type,
          data: { ...event.data },
        }))
      : [],
  };
}
