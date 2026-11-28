(function () {
  "use strict";

  var pendingMessage = "";

  function showError(message) {
    pendingMessage = message || "页面加载时遇到问题，请重新载入。";
    var panel = document.getElementById("fatalError");
    var text = document.getElementById("fatalErrorText");
    if (!panel) return;
    if (text) text.textContent = pendingMessage;
    panel.hidden = false;
    var reload = document.getElementById("reloadButton");
    if (reload) reload.focus({ preventScroll: true });
  }

  window.__dicePatchShowError = showError;

  window.addEventListener("error", function (event) {
    if (window.__dicePatchReady) return;
    showError("页面加载时遇到问题：" + (event.message || "脚本没有完成初始化") + "。可以先重新载入。");
  });

  window.addEventListener("unhandledrejection", function () {
    if (window.__dicePatchReady) return;
    showError("页面初始化没有完成。可以先重新载入；如果仍然打不开，再清除本地存档。");
  });

  document.addEventListener("DOMContentLoaded", function () {
    var reload = document.getElementById("reloadButton");
    var clear = document.getElementById("clearStorageButton");
    if (reload) {
      reload.addEventListener("click", function () {
        window.location.reload();
      });
    }
    if (clear) {
      clear.addEventListener("click", function () {
        try {
          var keys = [];
          for (var index = 0; index < localStorage.length; index += 1) {
            var key = localStorage.key(index);
            if (key && key.indexOf("dice-patch-shop:") === 0) {
              keys.push(key);
            }
          }
          keys.forEach(function (key) {
            localStorage.removeItem(key);
          });
        } catch (error) {
          // Reloading is still the best recovery path when storage is blocked.
        }
        window.location.reload();
      });
    }

    window.setTimeout(function () {
      if (!window.__dicePatchReady) {
        showError("加载时间比预期长。可以重新载入，或清除本地存档后再试。");
      }
    }, 8000);
  });
})();
