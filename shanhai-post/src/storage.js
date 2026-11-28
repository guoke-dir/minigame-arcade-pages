import { createGame, sanitizeSavedGame, serializeGame } from "./engine.js?v=27";

export const SAVE_KEY = "shanhai-post.slice.v1";

function getStore(storage) {
  if (storage) return storage;
  if (typeof globalThis !== "undefined" && globalThis.localStorage) {
    return globalThis.localStorage;
  }
  return null;
}

export function saveGame(state, storage) {
  const store = getStore(storage);
  if (!store) return false;
  try {
    store.setItem(SAVE_KEY, JSON.stringify(serializeGame(state)));
    return true;
  } catch {
    return false;
  }
}

export function loadGame(storage, seed) {
  const store = getStore(storage);
  if (!store) return { state: createGame(seed), restored: false, reason: "missing-store" };
  try {
    const raw = store.getItem(SAVE_KEY);
    if (!raw) return { state: createGame(seed), restored: false, reason: "empty" };
    const parsed = JSON.parse(raw);
    const state = sanitizeSavedGame(parsed);
    if (!state) return { state: createGame(seed), restored: false, reason: "invalid" };
    return { state, restored: true, reason: null };
  } catch {
    return { state: createGame(seed), restored: false, reason: "corrupt" };
  }
}

export function clearGame(storage) {
  const store = getStore(storage);
  if (!store) return false;
  try {
    store.removeItem(SAVE_KEY);
    return true;
  } catch {
    return false;
  }
}
