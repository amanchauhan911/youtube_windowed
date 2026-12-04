"use strict";

const COMMAND = "toggle-windowed-fullscreen";

async function getActiveTab() {
  const [tab] = await browser.tabs.query({ active: true, currentWindow: true });
  return tab;
}

// Global keyboard shortcut (works even if the page eats key events)
browser.commands.onCommand.addListener(async (name) => {
  if (name !== COMMAND) return;
  const tab = await getActiveTab();
  if (!tab || tab.id == null) return;
  try {
    await browser.tabs.sendMessage(tab.id, { type: "ytwfs:toggle" });
  } catch (_) {
    /* not a YouTube tab / content script not injected */
  }
});

// Badge feedback + first-run defaults
browser.runtime.onMessage.addListener((msg, sender) => {
  if (msg && msg.type === "ytwfs:badge" && sender.tab) {
    const tabId = sender.tab.id;
    browser.browserAction.setBadgeBackgroundColor({ color: "#cc0000", tabId });
    browser.browserAction.setBadgeText({ text: msg.active ? "ON" : "", tabId });
  }
});

browser.runtime.onInstalled.addListener(async ({ reason }) => {
  if (reason !== "install") return;
  const current = await browser.storage.local.get(null);
  await browser.storage.local.set({ ...globalThis.YTWFS_DEFAULTS, ...current });
});
