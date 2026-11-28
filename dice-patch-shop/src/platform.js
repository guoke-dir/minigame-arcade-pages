/**
 * Platform seam for future distribution wrappers.
 *
 * The Web prototype intentionally has no ads, purchases, cloud save or
 * leaderboard. These methods return explicit "not configured" results so a
 * future wrapper cannot silently pretend a paid action succeeded.
 */
export const platform = {
  kind: "web",
  capabilities: {
    rewardedAds: false,
    purchases: false,
    cloudSave: false,
    leaderboard: false,
    haptics:
      typeof navigator !== "undefined" && typeof navigator.vibrate === "function",
  },

  init() {
    return { ok: true, kind: "web" };
  },

  async showRewardedAd() {
    return { shown: false, rewarded: false, reason: "not-configured" };
  },

  async purchase() {
    return { purchased: false, reason: "not-configured" };
  },

  track() {
    // No analytics in the prototype. Keep the call site explicit.
    return false;
  },

  vibrate(pattern = 12) {
    if (
      this.capabilities.haptics &&
      typeof navigator !== "undefined" &&
      typeof navigator.vibrate === "function"
    ) {
      return navigator.vibrate(pattern);
    }
    return false;
  },
};
