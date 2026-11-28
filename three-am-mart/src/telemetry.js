// 本机诊断事件：不联网、不带个人信息，只用于导出问题现场。

export const DIAGNOSTICS_LIMIT = 80;

function safeData(data) {
  if (!data || typeof data !== "object") return {};
  try {
    return JSON.parse(JSON.stringify(data));
  } catch {
    return { note: "unserializable" };
  }
}

export function telemetryEnabled(profile) {
  return (
    Number(profile?.privacyAcceptedAt) > 0 &&
    profile?.settings?.diagnostics !== false
  );
}

export function recordEvent(profile, name, data = {}, now = Date.now()) {
  if (!profile || typeof name !== "string" || !name) return null;
  if (!telemetryEnabled(profile)) return null;
  if (!profile.diagnostics || !Array.isArray(profile.diagnostics.events)) {
    profile.diagnostics = { events: [] };
  }
  const event = { name, at: now, data: safeData(data) };
  profile.diagnostics.events.push(event);
  if (profile.diagnostics.events.length > DIAGNOSTICS_LIMIT) {
    profile.diagnostics.events.splice(
      0,
      profile.diagnostics.events.length - DIAGNOSTICS_LIMIT,
    );
  }
  return event;
}

export function diagnosticsSummary(profile) {
  const events = profile?.diagnostics?.events || [];
  const counts = {};
  for (const event of events) {
    counts[event.name] = (counts[event.name] || 0) + 1;
  }
  return {
    total: events.length,
    counts,
    lastAt: events.at(-1)?.at || 0,
  };
}

export function exportDiagnostics(profile, appVersion = "0.4.0") {
  return JSON.stringify(
    {
      app: "last-stop-fuel",
      version: appVersion,
      exportedAt: new Date().toISOString(),
      privacyAcceptedAt: profile?.privacyAcceptedAt || 0,
      profile: {
        completedNights: profile?.completedNights || [],
        perfectNights: profile?.perfectNights || 0,
        totalMistakes: profile?.totalMistakes || 0,
        lastEnding: profile?.lastEnding || "",
        tutorialVersion: profile?.tutorialVersion || 0,
      },
      events: profile?.diagnostics?.events || [],
    },
    null,
    2,
  );
}
