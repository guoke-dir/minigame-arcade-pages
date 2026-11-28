/**
 * Map a keyboard event key to a game shortcut.
 * Kept pure so the shortcut contract can be tested without a DOM.
 */
export function shortcutForKey(key, handLength = 0) {
  if (typeof key !== "string") return null;
  if (/^[1-7]$/.test(key)) {
    const index = Number(key) - 1;
    return index < handLength ? { type: "select", index } : null;
  }
  const normalized = key.toLowerCase();
  if (normalized === "r") return { type: "reroll" };
  if (normalized === "n") return { type: "end-turn" };
  if (normalized === "p") return { type: "pause" };
  return null;
}
