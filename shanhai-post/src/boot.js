(function showStartupError() {
  let shown = false;

  function render(message) {
    if (shown || document.querySelector(".boot-error")) return;
    shown = true;
    const panel = document.createElement("div");
    panel.className = "boot-error";
    panel.setAttribute("role", "alert");
    const title = document.createElement("strong");
    title.textContent = "山海驿没能开张";
    const detail = document.createElement("p");
    detail.textContent = message || "页面资源没有加载完整，请刷新一次。";
    panel.append(title, detail);
    document.body.append(panel);
  }

  window.addEventListener("error", (event) => {
    if (!event.message) return;
    render(`${event.message}（${event.filename || "脚本"}:${event.lineno || 0}）`);
  });

  window.addEventListener("unhandledrejection", (event) => {
    render(String(event.reason?.message || event.reason || "未知启动错误"));
  });

  window.setTimeout(() => {
    if (!document.querySelector("#routeMap .route-group")) {
      render("路图没有完成加载，请刷新一次。");
    }
  }, 2500);
})();
