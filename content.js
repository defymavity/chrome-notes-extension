chrome.runtime.sendMessage({ type: "CONTENT_READY" }, function () {
  if (chrome.runtime.lastError) {}
});

chrome.runtime.onMessage.addListener(function (msg) {
  if (msg.type === "SHOW_TOAST") {
    showToast(msg.count, msg.names);
  }
});

function showToast(count, names) {
  var existing = document.getElementById("page-notes-toast");
  if (existing) existing.remove();

  var toast = document.createElement("div");
  toast.id = "page-notes-toast";

  var label = count === 1 ? "1 page note" : count + " page notes";
  var nameList = names.join(", ");

  toast.innerHTML =
    "<div style='display:flex;align-items:flex-start;gap:10px;'>" +
      "<div style='width:28px;height:28px;background:#534AB7;border-radius:6px;display:flex;align-items:center;justify-content:center;flex-shrink:0;'>" +
        "<svg width='14' height='14' viewBox='0 0 24 24' fill='none' stroke='#fff' stroke-width='2.5' stroke-linecap='round' stroke-linejoin='round'><path d='M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z'/></svg>" +
      "</div>" +
      "<div style='flex:1;min-width:0;'>" +
        "<div style='font-weight:600;font-size:13px;color:#1a1a1a;margin-bottom:2px;'>" + label + "</div>" +
        "<div style='font-size:12px;color:#666;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;'>" + escHtml(nameList) + "</div>" +
      "</div>" +
    "</div>";

  toast.style.cssText =
    "position:fixed;" +
    "top:20px;" +
    "right:20px;" +
    "background:#fff;" +
    "border:1px solid #e5e5e5;" +
    "border-radius:10px;" +
    "padding:12px 14px;" +
    "box-shadow:0 4px 16px rgba(0,0,0,0.12);" +
    "z-index:2147483647;" +
    "font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;" +
    "max-width:280px;" +
    "min-width:200px;" +
    "opacity:0;" +
    "transform:translateY(-8px);" +
    "transition:opacity 0.2s ease,transform 0.2s ease;" +
    "cursor:pointer;";

  document.body.appendChild(toast);

  requestAnimationFrame(function () {
    requestAnimationFrame(function () {
      toast.style.opacity = "1";
      toast.style.transform = "translateY(0)";
    });
  });

  var timer = setTimeout(function () { dismissToast(toast); }, 8000);

  toast.addEventListener("click", function () {
    clearTimeout(timer);
    dismissToast(toast);
    chrome.runtime.sendMessage({ type: "OPEN_PANEL" }, function () {
      if (chrome.runtime.lastError) {}
    });
  });
}

function dismissToast(toast) {
  toast.style.opacity = "0";
  toast.style.transform = "translateY(-8px)";
  setTimeout(function () {
    if (toast.parentNode) toast.parentNode.removeChild(toast);
  }, 220);
}

function escHtml(s) {
  return String(s)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}
