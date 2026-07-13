function getMatches(url, rules) {
  var matched = [];
  for (var i = 0; i < rules.length; i++) {
    if (url.toLowerCase().indexOf(rules[i].keyword.toLowerCase()) !== -1) {
      matched.push(rules[i]);
    }
  }
  return matched;
}

function updateBadge(tabId, matched) {
  var count = matched.length;
  if (count > 0) {
    chrome.action.setBadgeText({ text: String(count), tabId: tabId });
    chrome.action.setBadgeBackgroundColor({ color: "#534AB7", tabId: tabId });
  } else {
    chrome.action.setBadgeText({ text: "", tabId: tabId });
  }
}

function sendToastIfAllowed(tabId, matched) {
  if (!matched.length) return;

  chrome.storage.local.get(["toastTimestamps", "settings"], function (data) {
    var timestamps = (data && data.toastTimestamps) ? data.toastTimestamps : {};
    var globalHours = (data && data.settings && data.settings.cooldownHours !== undefined) ? data.settings.cooldownHours : 3;
    var now = Date.now();
    var toShow = [];

    for (var i = 0; i < matched.length; i++) {
      var rule = matched[i];
      var cooldownHours = (rule.cooldownHours !== null && rule.cooldownHours !== undefined) ? rule.cooldownHours : globalHours;
      var cooldownMs = cooldownHours * 60 * 60 * 1000;
      var last = timestamps[rule.keyword] || 0;
      if (now - last > cooldownMs) {
        toShow.push(rule);
        timestamps[rule.keyword] = now;
      }
    }

    if (!toShow.length) return;

    chrome.storage.local.set({ toastTimestamps: timestamps }, function () {
      var names = toShow.map(function (r) { return r.name; });
      chrome.tabs.sendMessage(tabId, { type: "SHOW_TOAST", count: toShow.length, names: names }, function () {
        if (chrome.runtime.lastError) {}
      });
    });
  });
}

function handleTab(tabId, url, showToast) {
  chrome.storage.local.get("rules", function (data) {
    var rules = (data && data.rules) ? data.rules : [];
    var matched = getMatches(url, rules);
    updateBadge(tabId, matched);
    if (showToast) sendToastIfAllowed(tabId, matched);
  });
}

chrome.action.onClicked.addListener(function (tab) {
  chrome.sidePanel.open({ tabId: tab.id });
});

chrome.tabs.onUpdated.addListener(function (tabId, changeInfo, tab) {
  if (changeInfo.status === "complete" && tab.url) {
    handleTab(tabId, tab.url, false);
  }
});

chrome.tabs.onActivated.addListener(function (activeInfo) {
  chrome.tabs.get(activeInfo.tabId, function (tab) {
    if (tab && tab.url) {
      handleTab(activeInfo.tabId, tab.url, true);
    }
  });
});

chrome.storage.onChanged.addListener(function (changes) {
  if (changes.rules) {
    chrome.tabs.query({ active: true, currentWindow: true }, function (tabs) {
      if (tabs && tabs[0] && tabs[0].url) {
        handleTab(tabs[0].id, tabs[0].url, false);
      }
    });
  }
});

chrome.runtime.onMessage.addListener(function (msg, sender) {
  if (msg.type === "OPEN_PANEL" && sender.tab) {
    chrome.sidePanel.open({ tabId: sender.tab.id });
  }
  if (msg.type === "CONTENT_READY" && sender.tab) {
    var tabId = sender.tab.id;
    var url = sender.tab.url;
    if (url) {
      chrome.storage.local.get("rules", function (data) {
        var rules = (data && data.rules) ? data.rules : [];
        var matched = getMatches(url, rules);
        updateBadge(tabId, matched);
        sendToastIfAllowed(tabId, matched);
      });
    }
  }
});
