export const RECOVERY_SAVE_KEY = "zero-switchboard-save-recovery";
const MAX_RECOVERY_BYTES = 2_000_000;

export function buildRecoveryPackage(rawText, appVersion, now = new Date()) {
  const raw = typeof rawText === "string" ? rawText : "";
  if (!raw || raw.length > MAX_RECOVERY_BYTES) return null;
  return {
    format: "zero-switchboard-recovery-raw",
    schemaVersion: 1,
    appVersion: String(appVersion || "unknown"),
    capturedAt: new Date(now).toISOString(),
    note: "原始存档无法解析时保留的修复副本，仅供本地排查或客服分析。",
    raw,
  };
}

export function readRecoveryText(storage) {
  try {
    const raw = storage?.getItem?.(RECOVERY_SAVE_KEY);
    return typeof raw === "string" && raw ? raw : "";
  } catch {
    return "";
  }
}
