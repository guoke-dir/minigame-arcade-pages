// 末班加油站 · 版本化存档
// 纯函数 + 可注入的 storage，便于浏览器与 Node 测试共用。

export const SAVE_VERSION = 2;
export const SAVE_KEY = "last-stop-fuel.profile.v2";
export const BACKUP_KEY = "last-stop-fuel.profile.backup";
export const LEGACY_STORAGE_KEYS = [
  "last-stop-fuel.profile.v1",
  "three-am-mart.profile.v1",
];

function isPlainObject(value) {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

function looksLikeProfile(value) {
  if (!isPlainObject(value)) return false;
  return (
    "unlockedNight" in value ||
    "completedNights" in value ||
    "money" in value ||
    "introSeen" in value
  );
}

export function encodeSave(profile, { now = Date.now(), appVersion = "0.4.0" } = {}) {
  return JSON.stringify({
    version: SAVE_VERSION,
    savedAt: now,
    appVersion,
    profile,
  });
}

/**
 * 解析一段原始存档，返回统一的解码结果。
 * 不抛异常：损坏、未来版本、空值都返回可判断的 status。
 */
export function decodeSave(raw) {
  if (raw === null || raw === undefined || raw === "") {
    return {
      profile: null,
      status: "empty",
      version: 0,
      savedAt: 0,
      migrated: false,
      corrupt: false,
      future: false,
    };
  }
  if (typeof raw !== "string") {
    return {
      profile: null,
      status: "corrupt",
      version: 0,
      savedAt: 0,
      migrated: false,
      corrupt: true,
      future: false,
    };
  }

  let parsed;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return {
      profile: null,
      status: "corrupt",
      version: 0,
      savedAt: 0,
      migrated: false,
      corrupt: true,
      future: false,
    };
  }
  if (!isPlainObject(parsed)) {
    return {
      profile: null,
      status: "corrupt",
      version: 0,
      savedAt: 0,
      migrated: false,
      corrupt: true,
      future: false,
    };
  }

  if ("version" in parsed) {
    const version = Number(parsed.version);
    if (!Number.isFinite(version) || version < 1) {
      return {
        profile: null,
        status: "corrupt",
        version: 0,
        savedAt: 0,
        migrated: false,
        corrupt: true,
        future: false,
      };
    }
    if (version > SAVE_VERSION) {
      // 来自更新版本的存档：不猜测结构，安全回退到默认档。
      return {
        profile: null,
        status: "future",
        version,
        savedAt: Number(parsed.savedAt) || 0,
        migrated: false,
        corrupt: false,
        future: true,
      };
    }
    if (!looksLikeProfile(parsed.profile)) {
      return {
        profile: null,
        status: "corrupt",
        version,
        savedAt: Number(parsed.savedAt) || 0,
        migrated: false,
        corrupt: true,
        future: false,
      };
    }
    return {
      profile: parsed.profile,
      status: version === SAVE_VERSION ? "ok" : "migrated",
      version,
      savedAt: Number(parsed.savedAt) || 0,
      migrated: version < SAVE_VERSION,
      corrupt: false,
      future: false,
    };
  }

  // v1 直接存的是 profile 本体，没有 envelope。
  if (looksLikeProfile(parsed)) {
    return {
      profile: parsed,
      status: "migrated",
      version: 1,
      savedAt: 0,
      migrated: true,
      corrupt: false,
      future: false,
    };
  }
  return {
    profile: null,
    status: "corrupt",
    version: 0,
    savedAt: 0,
    migrated: false,
    corrupt: true,
    future: false,
  };
}

function safeGet(storage, key) {
  try {
    return storage?.getItem(key) ?? null;
  } catch {
    return null;
  }
}

function safeSet(storage, key, value) {
  try {
    storage.setItem(key, value);
    return true;
  } catch {
    return false;
  }
}

function safeRemove(storage, key) {
  try {
    storage.removeItem(key);
  } catch {
    // Ignore storage failures (private browsing, quota, disabled storage).
  }
}

/**
 * 依次尝试当前键、旧键、备份键。
 * 当前键损坏时尝试备份，并在结果里标记 recovered/corrupt。
 */
export function loadSave(storage) {
  const candidates = [
    { key: SAVE_KEY, raw: safeGet(storage, SAVE_KEY), source: "current" },
    ...LEGACY_STORAGE_KEYS.map((key) => ({
      key,
      raw: safeGet(storage, key),
      source: "legacy",
    })),
    { key: BACKUP_KEY, raw: safeGet(storage, BACKUP_KEY), source: "backup" },
  ].filter((entry) => entry.raw);

  let sawCorrupt = false;
  for (const entry of candidates) {
    const decoded = decodeSave(entry.raw);
    if (decoded.profile) {
      return {
        ...decoded,
        key: entry.key,
        source: entry.source,
        recovered: entry.source === "backup",
        sawCorrupt,
      };
    }
    if (decoded.corrupt) sawCorrupt = true;
  }
  return {
    profile: null,
    status: sawCorrupt ? "corrupt" : "empty",
    version: 0,
    savedAt: 0,
    migrated: false,
    corrupt: sawCorrupt,
    future: false,
    key: null,
    source: null,
    recovered: false,
    sawCorrupt,
  };
}

/**
 * 写入当前版本存档。只有上一条当前档可解析时才滚动到备份，
 * 避免把损坏内容覆盖掉上一份可用备份。
 */
export function saveGame(
  storage,
  profile,
  { now = Date.now(), appVersion = "0.4.0" } = {},
) {
  const previous = safeGet(storage, SAVE_KEY);
  if (previous) {
    const decoded = decodeSave(previous);
    if (decoded.profile) safeSet(storage, BACKUP_KEY, previous);
  }
  const ok = safeSet(storage, SAVE_KEY, encodeSave(profile, { now, appVersion }));
  if (ok) {
    for (const key of LEGACY_STORAGE_KEYS) safeRemove(storage, key);
  }
  return ok;
}

export function clearSave(storage) {
  safeRemove(storage, SAVE_KEY);
  safeRemove(storage, BACKUP_KEY);
  for (const key of LEGACY_STORAGE_KEYS) safeRemove(storage, key);
}

export function createMemoryStorage(initial = {}) {
  const data = new Map(Object.entries(initial));
  return {
    getItem: (key) => (data.has(key) ? data.get(key) : null),
    setItem: (key, value) => {
      data.set(key, String(value));
    },
    removeItem: (key) => {
      data.delete(key);
    },
    key: (index) => [...data.keys()][index] ?? null,
    get length() {
      return data.size;
    },
    dump: () => Object.fromEntries(data),
  };
}
