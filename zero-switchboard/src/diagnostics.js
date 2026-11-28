const MAX_DIAGNOSTIC_ERRORS = 6;
const MAX_MESSAGE_LENGTH = 280;

export function sanitizeDiagnosticMessage(value) {
  return String(value ?? "")
    .replace(/[\u0000-\u001f\u007f]+/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, MAX_MESSAGE_LENGTH);
}

export function appendDiagnosticError(errors, entry, limit = MAX_DIAGNOSTIC_ERRORS) {
  const next = Array.isArray(errors) ? [...errors] : [];
  const type = sanitizeDiagnosticMessage(entry?.type || "error").slice(0, 40);
  const message = sanitizeDiagnosticMessage(entry?.message || "Unknown error");
  const at = Number.isFinite(new Date(entry?.at).getTime())
    ? new Date(entry.at).toISOString()
    : new Date().toISOString();
  next.push({ type, message, at });
  return next.slice(-Math.max(1, Number(limit) || MAX_DIAGNOSTIC_ERRORS));
}

export function buildDiagnosticReport({
  appVersion,
  errors = [],
  context = {},
  now = new Date(),
} = {}) {
  const safeErrors = (Array.isArray(errors) ? errors : [])
    .slice(-MAX_DIAGNOSTIC_ERRORS)
    .map((entry) => ({
      type: sanitizeDiagnosticMessage(entry?.type || "error").slice(0, 40),
      message: sanitizeDiagnosticMessage(entry?.message || "Unknown error"),
      at: Number.isFinite(new Date(entry?.at).getTime())
        ? new Date(entry.at).toISOString()
        : null,
    }));
  return {
    format: "zero-switchboard-diagnostic",
    schemaVersion: 1,
    appVersion: sanitizeDiagnosticMessage(appVersion).slice(0, 32),
    exportedAt: new Date(now).toISOString(),
    context: {
      displayMode:
        context.displayMode === "standalone" ? "standalone" : "browser",
      online: context.online !== false,
      storageFailed: context.storageFailed === true,
      night: Math.max(0, Math.floor(Number(context.night) || 0)),
      phase: sanitizeDiagnosticMessage(context.phase || "unknown").slice(0, 40),
      nights: Math.max(0, Math.floor(Number(context.nights) || 0)),
      calls: Math.max(0, Math.floor(Number(context.calls) || 0)),
    },
    errors: safeErrors,
  };
}
