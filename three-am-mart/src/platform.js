function isWeChat() {
  return typeof wx !== "undefined" && typeof wx.shareAppMessage === "function";
}

export async function shareGame({ title, text, url, query = "" }) {
  if (isWeChat()) {
    try {
      wx.shareAppMessage({
        title,
        query,
      });
      return { ok: true, mode: "wechat" };
    } catch {
      return { ok: false, mode: "wechat" };
    }
  }

  if (navigator.share) {
    try {
      await navigator.share({ title, text, url });
      return { ok: true, mode: "web-share" };
    } catch (error) {
      if (error?.name === "AbortError") return { ok: false, mode: "cancelled" };
    }
  }

  const payload = `${text}\n${url}`;
  try {
    await navigator.clipboard.writeText(payload);
    return { ok: true, mode: "clipboard" };
  } catch {
    return { ok: false, mode: "unsupported", text: payload };
  }
}

export function vibrate(pattern = 18) {
  if (typeof navigator !== "undefined" && typeof navigator.vibrate === "function") {
    navigator.vibrate(pattern);
  }
}
