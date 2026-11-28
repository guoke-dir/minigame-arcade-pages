import { SAVE_VERSION, deserialize, serialize } from "./engine.js?v=19";

export const SAVE_KEY = "iron-sprout.save.v1";
export const SAVE_BACKUP_KEY = "iron-sprout.save.backup.v1";
export const SAVE_ENVELOPE_VERSION = 2;

function memoryStorage() {
  const data = new Map();
  return {
    getItem(key) {
      return data.has(key) ? data.get(key) : null;
    },
    setItem(key, value) {
      data.set(key, String(value));
    },
    removeItem(key) {
      data.delete(key);
    },
  };
}

export function getStorage() {
  try {
    if (typeof localStorage !== "undefined") {
      const probe = "__iron_sprout_probe__";
      localStorage.setItem(probe, "1");
      localStorage.removeItem(probe);
      return localStorage;
    }
  } catch {
    // Private browsing or a blocked storage API falls back to memory.
  }
  return memoryStorage();
}

function decodeSave(raw) {
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw);
    const wrapped = parsed?.wrapperVersion === SAVE_ENVELOPE_VERSION && parsed?.data;
    const payload = wrapped ? parsed.data : parsed;
    const game = deserialize(payload);
    if (!game) return null;
    return { game, legacy: !wrapped };
  } catch {
    return null;
  }
}

function readItem(storage, key) {
  try {
    return storage.getItem(key);
  } catch {
    return null;
  }
}

export function loadGameDetails(storage = getStorage()) {
  const primary = decodeSave(readItem(storage, SAVE_KEY));
  if (primary) {
    return {
      game: primary.game,
      source: primary.legacy ? "legacy" : "primary",
      recovered: false,
    };
  }
  const backup = decodeSave(readItem(storage, SAVE_BACKUP_KEY));
  if (backup) {
    return { game: backup.game, source: "backup", recovered: true };
  }
  return { game: null, source: "none", recovered: false };
}

export function loadGame(storage = getStorage()) {
  return loadGameDetails(storage).game;
}

export function saveGame(game, storage = getStorage()) {
  const previous = readItem(storage, SAVE_KEY);
  try {
    storage.setItem(SAVE_KEY, JSON.stringify({
      wrapperVersion: SAVE_ENVELOPE_VERSION,
      gameVersion: SAVE_VERSION,
      savedAt: new Date().toISOString(),
      data: serialize(game),
    }));
    if (previous && decodeSave(previous)) {
      try {
        storage.setItem(SAVE_BACKUP_KEY, previous);
      } catch {
        // The primary save is already durable; a full quota must not fail it.
      }
    }
    return true;
  } catch {
    return false;
  }
}

export function clearSave(storage = getStorage()) {
  try {
    storage.removeItem(SAVE_KEY);
    storage.removeItem(SAVE_BACKUP_KEY);
  } catch {
    // Ignore unavailable storage.
  }
}
