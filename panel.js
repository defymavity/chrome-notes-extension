var rules = [];
var checkStates = {};
var settings = { cooldownHours: 3 };
var editingId = null;

function genId() {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
}

function esc(s) {
  return String(s)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function loadAll(cb) {
  try {
    chrome.storage.local.get(["rules", "checkStates", "settings"], function (d) {
      rules = (d && d.rules) ? d.rules : [];
      checkStates = (d && d.checkStates) ? d.checkStates : {};
      settings = (d && d.settings) ? d.settings : { cooldownHours: 3 };
      cb();
    });
  } catch (e) {
    rules = [];
    checkStates = {};
    settings = { cooldownHours: 3 };
    cb();
  }
}

function saveRules(cb) {
  try {
    chrome.storage.local.set({ rules: rules }, function () { if (cb) cb(); });
  } catch (e) { if (cb) cb(); }
}

function saveSettings(cb) {
  try {
    chrome.storage.local.set({ settings: settings }, function () { if (cb) cb(); });
  } catch (e) { if (cb) cb(); }
}

function saveChecks() {
  try { chrome.storage.local.set({ checkStates: checkStates }); } catch (e) {}
}

// ── Tab switching ──
function switchTab(name) {
  ["notes", "manage", "settings"].forEach(function (n) {
    document.getElementById("tab-" + n).classList.toggle("active", n === name);
    document.getElementById("view-" + n).classList.toggle("active", n === name);
  });
  if (name === "notes") renderNotes();
  if (name === "manage") renderRulesList();
  if (name === "settings") renderSettings();
}

// ── Type toggle ──
function initTypeToggle() {
  document.getElementById("f-type").addEventListener("change", function () {
    document.getElementById("checklistBuilder").style.display = this.value === "checklist" ? "" : "none";
    document.getElementById("noteBuilder").style.display = this.value === "note" ? "" : "none";
  });
}

// ── Checklist builder ──
function addItem(val) {
  var c = document.getElementById("checklistItems");
  var d = document.createElement("div");
  d.className = "checklist-build-item";
  var inp = document.createElement("input");
  inp.type = "text";
  inp.placeholder = "Item";
  inp.value = val || "";
  var btn = document.createElement("button");
  btn.type = "button";
  btn.className = "rm-btn";
  btn.textContent = "x";
  d.appendChild(inp);
  d.appendChild(btn);
  c.appendChild(d);
}

function resetForm() {
  document.getElementById("f-keyword").value = "";
  document.getElementById("f-name").value = "";
  document.getElementById("f-type").value = "checklist";
  document.getElementById("checklistBuilder").style.display = "";
  document.getElementById("noteBuilder").style.display = "none";
  document.getElementById("f-notetext").value = "";
  document.getElementById("f-cooldown").value = "";
  var ci = document.getElementById("checklistItems");
  ci.innerHTML = "";
  var d = document.createElement("div");
  d.className = "checklist-build-item";
  var inp = document.createElement("input");
  inp.type = "text";
  inp.placeholder = "Item 1";
  var btn = document.createElement("button");
  btn.type = "button";
  btn.className = "rm-btn";
  btn.textContent = "x";
  d.appendChild(inp);
  d.appendChild(btn);
  ci.appendChild(d);
  document.getElementById("formHeading").textContent = "Add new rule";
  document.getElementById("cancelBtn").style.display = "none";
  editingId = null;
}

// ── Save rule ──
function saveRule() {
  var kw = document.getElementById("f-keyword").value.trim();
  var name = document.getElementById("f-name").value.trim();
  var type = document.getElementById("f-type").value;
  var cooldownVal = document.getElementById("f-cooldown").value.trim();
  var cooldownHours = cooldownVal !== "" ? parseFloat(cooldownVal) : null;

  if (!kw || !name) { alert("Please fill in the URL keyword and rule name."); return; }

  var items = [];
  var content = "";

  if (type === "checklist") {
    var inputs = document.querySelectorAll("#checklistItems input");
    for (var i = 0; i < inputs.length; i++) {
      if (inputs[i].value.trim()) items.push(inputs[i].value.trim());
    }
    if (!items.length) { alert("Please add at least one checklist item."); return; }
  } else {
    content = document.getElementById("f-notetext").value.trim();
    if (!content) { alert("Please enter your note text."); return; }
  }

  var ruleObj = { id: editingId || genId(), keyword: kw, name: name, type: type, items: items, content: content, cooldownHours: cooldownHours };

  if (editingId) {
    for (var j = 0; j < rules.length; j++) {
      if (rules[j].id === editingId) { rules[j] = ruleObj; break; }
    }
    editingId = null;
  } else {
    rules.push(ruleObj);
  }

  saveRules(function () { resetForm(); renderRulesList(); });
}

function editRule(id) {
  var rule = null;
  for (var i = 0; i < rules.length; i++) {
    if (rules[i].id === id) { rule = rules[i]; break; }
  }
  if (!rule) return;

  editingId = id;
  document.getElementById("f-keyword").value = rule.keyword;
  document.getElementById("f-name").value = rule.name;
  document.getElementById("f-type").value = rule.type;
  document.getElementById("f-cooldown").value = rule.cooldownHours !== null && rule.cooldownHours !== undefined ? rule.cooldownHours : "";

  if (rule.type === "checklist") {
    document.getElementById("checklistBuilder").style.display = "";
    document.getElementById("noteBuilder").style.display = "none";
    document.getElementById("checklistItems").innerHTML = "";
    var items = rule.items || [];
    for (var j = 0; j < items.length; j++) addItem(items[j]);
  } else {
    document.getElementById("checklistBuilder").style.display = "none";
    document.getElementById("noteBuilder").style.display = "";
    document.getElementById("f-notetext").value = rule.content || "";
  }

  document.getElementById("formHeading").textContent = "Editing rule";
  document.getElementById("cancelBtn").style.display = "inline-block";
  document.querySelector(".add-form").scrollIntoView({ behavior: "smooth" });
  switchTab("manage");
}

function delRule(id) {
  if (!confirm("Delete this rule?")) return;
  var newRules = [];
  for (var i = 0; i < rules.length; i++) {
    if (rules[i].id !== id) newRules.push(rules[i]);
  }
  rules = newRules;
  saveRules(function () { renderRulesList(); });
}

// ── Render rules list ──
function renderRulesList() {
  var c = document.getElementById("rulesList");
  if (!rules.length) {
    c.innerHTML = "<div class=\"no-rules-msg\">No rules yet. Add one above.</div>";
    return;
  }
  c.innerHTML = "";
  for (var i = 0; i < rules.length; i++) {
    var r = rules[i];
    var cooldownLabel = r.cooldownHours !== null && r.cooldownHours !== undefined
      ? r.cooldownHours + "h cooldown"
      : "Default cooldown";
    var card = document.createElement("div");
    card.className = "rule-card";
    card.innerHTML =
      "<div class=\"rule-card-header\">" +
        "<span class=\"rule-card-keyword\">" + esc(r.keyword) + "</span>" +
        "<div class=\"rule-card-actions\">" +
          "<button class=\"icon-btn\" data-action=\"edit\" data-id=\"" + r.id + "\" title=\"Edit\">Edit</button>" +
          "<button class=\"icon-btn del\" data-action=\"del\" data-id=\"" + r.id + "\" title=\"Delete\">Delete</button>" +
        "</div>" +
      "</div>" +
      "<div class=\"rule-card-name\">" + esc(r.name) + "</div>" +
      "<div class=\"rule-card-meta\">" +
        (r.type === "checklist" ? (r.items || []).length + " checklist items" : "Free-text note") +
        " &middot; " + cooldownLabel +
      "</div>";
    c.appendChild(card);
  }
}

// ── Render settings ──
function renderSettings() {
  document.getElementById("s-cooldown").value = settings.cooldownHours !== undefined ? settings.cooldownHours : 3;
}

// ── Render notes ──
function renderNotes() {
  var container = document.getElementById("notesContainer");
  var countEl = document.getElementById("matchCount");

  try {
    chrome.tabs.query({ active: true, currentWindow: true }, function (tabs) {
      var url = (tabs && tabs[0] && tabs[0].url) ? tabs[0].url : "";
      var matched = [];
      for (var i = 0; i < rules.length; i++) {
        if (url.toLowerCase().indexOf(rules[i].keyword.toLowerCase()) !== -1) {
          matched.push(rules[i]);
        }
      }

      countEl.textContent = matched.length + (matched.length === 1 ? " match" : " matches");

      if (!matched.length) {
        container.innerHTML = "<div class=\"empty-state\">No notes for this page.<br>Add a rule in the <strong>Rules</strong> tab.</div>";
        return;
      }

      container.innerHTML = "";
      for (var m = 0; m < matched.length; m++) {
        var rule = matched[m];
        var block = document.createElement("div");
        block.className = "rule-block";

        var title = document.createElement("div");
        title.className = "rule-block-title";
        title.innerHTML = "<span class=\"kw-badge\">" + esc(rule.keyword) + "</span> " + esc(rule.name);
        block.appendChild(title);

        if (rule.type === "checklist") {
          var items = rule.items || [];
          for (var k = 0; k < items.length; k++) {
            var key = rule.id + "_" + k;
            var checked = !!checkStates[key];
            var row = document.createElement("div");
            row.className = "checklist-item" + (checked ? " checked" : "");
            var cb = document.createElement("input");
            cb.type = "checkbox";
            cb.checked = checked;
            cb.id = "cb_" + key;
            (function (cbEl, rowEl, stateKey) {
              cbEl.addEventListener("change", function () {
                checkStates[stateKey] = cbEl.checked;
                saveChecks();
                rowEl.className = "checklist-item" + (cbEl.checked ? " checked" : "");
              });
            })(cb, row, key);
            var lbl = document.createElement("label");
            lbl.htmlFor = "cb_" + key;
            lbl.textContent = items[k];
            row.appendChild(cb);
            row.appendChild(lbl);
            block.appendChild(row);
          }
        } else {
          var note = document.createElement("div");
          note.className = "free-note";
          note.textContent = rule.content;
          block.appendChild(note);
        }

        container.appendChild(block);
      }
    });
  } catch (e) {
    countEl.textContent = "error";
    container.innerHTML = "<div class=\"empty-state\">Could not read current tab URL.</div>";
  }
}

function showConfirm(elId) {
  var el = document.getElementById(elId);
  el.classList.add("show");
  setTimeout(function () { el.classList.remove("show"); }, 2000);
}

document.addEventListener("DOMContentLoaded", function () {
  document.getElementById("tab-notes").addEventListener("click", function () { switchTab("notes"); });
  document.getElementById("tab-manage").addEventListener("click", function () { switchTab("manage"); });
  document.getElementById("tab-settings").addEventListener("click", function () { switchTab("settings"); });

  document.getElementById("refreshBtn").addEventListener("click", function () {
    var btn = document.getElementById("refreshBtn");
    btn.classList.add("spinning");
    setTimeout(function () { btn.classList.remove("spinning"); }, 500);
    renderNotes();
  });

  initTypeToggle();

  document.getElementById("addItemBtn").addEventListener("click", function () { addItem(""); });

  document.getElementById("checklistItems").addEventListener("click", function (e) {
    if (e.target.classList.contains("rm-btn")) {
      var c = document.getElementById("checklistItems");
      if (c.children.length > 1) e.target.parentElement.remove();
    }
  });

  document.getElementById("saveBtn").addEventListener("click", saveRule);

  document.getElementById("cancelBtn").addEventListener("click", function () {
    editingId = null;
    resetForm();
  });

  document.getElementById("rulesList").addEventListener("click", function (e) {
    var btn = e.target.closest("[data-action]");
    if (!btn) return;
    if (btn.dataset.action === "edit") editRule(btn.dataset.id);
    if (btn.dataset.action === "del") delRule(btn.dataset.id);
  });

  document.getElementById("saveCooldownBtn").addEventListener("click", function () {
    var val = parseFloat(document.getElementById("s-cooldown").value);
    if (isNaN(val) || val < 0) { alert("Please enter a valid number of hours (0 or more)."); return; }
    settings.cooldownHours = val;
    saveSettings(function () { showConfirm("cooldownConfirm"); });
  });

  document.getElementById("resetTimestampsBtn").addEventListener("click", function () {
    try {
      chrome.storage.local.remove("toastTimestamps", function () { showConfirm("resetConfirm"); });
    } catch (e) {}
  });

  loadAll(function () {
    renderNotes();
    renderRulesList();
    renderSettings();
  });
});
