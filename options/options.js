"use strict";

const $ = (id) => document.getElementById(id);
const DEFAULTS = globalThis.YTWFS_DEFAULTS;
const BOOLS = ["autoEnable", "showPlayerButton", "shortcutEnabled", "exitOnEsc", "restoreScroll"];
const RESERVED = "k j l f t i c m o p s a d 0 1 2 3 4 5 6 7 8 9".split(" ");

let toast;
function saved() {
  $("saved").textContent = "Saved ✓";
  clearTimeout(toast);
  toast = setTimeout(() => ($("saved").textContent = ""), 1200);
}

function warnKey(key) {
  $("keyWarning").textContent = RESERVED.includes(key.toLowerCase())
    ? `“${key.toUpperCase()}” is already used by YouTube — pick another letter (e.g. W).`
    : "";
}

async function load() {
  const s = await browser.storage.local.get(DEFAULTS);
  for (const k of BOOLS) $(k).checked = !!s[k];
  $("shortcutKey").value = s.shortcutKey;
  warnKey(s.shortcutKey);
}

for (const k of BOOLS) {
  $(k).addEventListener("change", (e) => {
    browser.storage.local.set({ [k]: e.target.checked }).then(saved);
  });
}

$("shortcutKey").addEventListener("input", (e) => {
  const key = e.target.value.replace(/\s/g, "").slice(-1) || DEFAULTS.shortcutKey;
  e.target.value = key;
  warnKey(key);
  browser.storage.local.set({ shortcutKey: key }).then(saved);
});

$("reset").addEventListener("click", async () => {
  await browser.storage.local.set(DEFAULTS);
  await load();
  saved();
});

load();
