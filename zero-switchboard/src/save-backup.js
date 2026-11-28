import { SAVE_VERSION, defaultProfile, mergeProfile } from "./engine.js";
import { APP_VERSION } from "./playtest.js";

export const SAVE_BACKUP_FORMAT = "zero-switchboard-save-backup";
export const SAVE_BACKUP_VERSION = 1;
const PROFILE_KEYS = new Set(Object.keys(defaultProfile()));

function sanitizeProfile(raw) {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const picked = {};
  for (const key of PROFILE_KEYS) {
    if (Object.hasOwn(raw, key)) picked[key] = raw[key];
  }
  return mergeProfile(picked);
}

function summarizeProfile(profile) {
  const stats = profile.stats || {};
  return {
    unlockedNight: profile.unlockedNight,
    completedNights: Array.isArray(profile.completedNights)
      ? [...profile.completedNights]
      : [],
    calls: Number(stats.calls) || 0,
    correct: Number(stats.correct) || 0,
    achievements: Array.isArray(profile.achievements)
      ? [...profile.achievements]
      : [],
    hasSession: Boolean(profile.session),
  };
}

export function buildSaveBackup(profile, now = new Date()) {
  const safeProfile = sanitizeProfile(profile);
  return {
    format: SAVE_BACKUP_FORMAT,
    version: SAVE_BACKUP_VERSION,
    appVersion: APP_VERSION,
    saveVersion: SAVE_VERSION,
    exportedAt: now.toISOString(),
    summary: summarizeProfile(safeProfile),
    profile: safeProfile,
  };
}

export function parseSaveBackup(raw) {
  let value = raw;
  if (typeof raw === "string") {
    try {
      value = JSON.parse(raw);
    } catch {
      return { ok: false, code: "invalid_json", message: "文件不是有效 JSON。" };
    }
  }
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    return { ok: false, code: "invalid_file", message: "备份文件结构无效。" };
  }
  if (value.format !== SAVE_BACKUP_FORMAT) {
    return { ok: false, code: "wrong_format", message: "这不是零点总机存档备份。" };
  }
  if (value.version !== SAVE_BACKUP_VERSION) {
    return { ok: false, code: "unsupported_version", message: "备份版本暂不支持。" };
  }
  if (!value.profile || typeof value.profile !== "object" || Array.isArray(value.profile)) {
    return { ok: false, code: "missing_profile", message: "备份中没有存档数据。" };
  }

  const profile = sanitizeProfile(value.profile);
  if (!profile) {
    return { ok: false, code: "invalid_profile", message: "备份存档内容无效。" };
  }
  return {
    ok: true,
    profile,
    summary: summarizeProfile(profile),
    sourceVersion: value.appVersion || "unknown",
    exportedAt: value.exportedAt || null,
  };
}
