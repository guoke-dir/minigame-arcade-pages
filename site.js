const shareButton = document.querySelector("#share");
const shareStatus = document.querySelector("#share-status");
const clock = document.querySelector("#clock");

let statusTimer;

function setStatus(message) {
  shareStatus.textContent = message;
  window.clearTimeout(statusTimer);
  statusTimer = window.setTimeout(() => {
    shareStatus.textContent = "";
  }, 2600);
}

async function copyLink() {
  try {
    await navigator.clipboard.writeText(window.location.href);
    setStatus("试玩链接已复制");
  } catch {
    const field = document.createElement("textarea");
    field.value = window.location.href;
    field.setAttribute("readonly", "");
    field.style.position = "fixed";
    field.style.opacity = "0";
    document.body.append(field);
    field.select();
    const copied = document.execCommand("copy");
    field.remove();
    setStatus(copied ? "试玩链接已复制" : "请从地址栏复制链接");
  }
}

shareButton?.addEventListener("click", async () => {
  if (navigator.share) {
    try {
      await navigator.share({
        title: document.title,
        text: "五款手机竖屏小游戏，点开就能玩。",
        url: window.location.href,
      });
      setStatus("分享面板已打开");
      return;
    } catch (error) {
      if (error?.name === "AbortError") return;
    }
  }
  await copyLink();
});

function updateClock() {
  const now = new Date();
  const value = [now.getHours(), now.getMinutes()]
    .map((part) => String(part).padStart(2, "0"))
    .join(":");
  if (clock) clock.textContent = value;
}

updateClock();
window.setInterval(updateClock, 30_000);
