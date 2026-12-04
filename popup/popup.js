"use strict";

const $ = (id) => document.getElementById(id);
const DEFAULTS = globalThis.YTWFS_DEFAULTS;
let tabId = null;

function isYouTube(url) {
  try { return /(^|\.)youtube\.com$/.test(new URL(url).hostname); }
  catch { return false; }
}

function render(state) {
  const btn = $("toggle");
  if (!state) {
    $("status").textContent = "Can't reach this tab.";
    btn.disabled = true;
    return;
  }
  $("status").textContent = state.available
    ? (state.active ? "Windowed fullscreen is ON" : "Windowed fullscreen is OFF")
    : "No player found — open a YouTube video.";
  btn.disabled = !state.available;
  btn.textContent = state.active ? "Exit windowed fullscreen" : "Enter windowed fullscreen";
}

async function init() {
  const s = await browser.storage.local.get(DEFAULTS);
  $("autoEnable").checked = s.autoEnable;
  $("showPlayerButton").checked = s.showPlayerButton;
  $("hint").textContent = s.shortcutEnabled
    ? `Key: ${String(s.shortcutKey).toUpperCase()} · Esc exits`
    : "Esc exits";

  const [tab] = await browser.tabs.query({ active: true, currentWindow: true });
  tabId = tab && tab.id;

  if (!tab || !isYouTube(tab.url)) {
    $("status").textContent = "Open a YouTube video first.";
    $("toggle").disabled = true;
    return;
  }

  try {
    render(await browser.tabs.sendMessage(tabId, { type: "ytwfs:state" }));
  } catch {
    $("status").textContent = "Reload this YouTube tab to activate the extension.";
    $("toggle").disabled = true;
  }
}

$("toggle").addEventListener("click", async () => {
  try {
    await browser.tabs.sendMessage(tabId, { type: "ytwfs:toggle" });
  } catch {}
  window.close();
});

for (const key of ["autoEnable", "showPlayerButton"]) {
  $(key).addEventListener("change", (e) => {
    browser.storage.local.set({ [key]: e.target.checked });
  });
}

$("openOptions").addEventListener("click", (e) => {
  e.preventDefault();
  browser.runtime.openOptionsPage();
  window.close();
});

init();
