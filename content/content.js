"use strict";

(() => {
  const CLASS = "ytwfs-on";
  const BTN_ID = "ytwfs-toggle-button";
  const root = document.documentElement;
  const DEFAULTS = globalThis.YTWFS_DEFAULTS;

  const ICONS = {
    enter: "M10 10h8v2h-6v6h-2z M18 10h8v8h-2v-6h-6z M10 18h2v6h6v2h-8z M24 18h2v8h-8v-2h6z",
    exit:  "M18 18h-8v-2h6v-6h2z M18 18v-8h2v6h6v2z M18 18v8h-2v-6h-6v-2z M18 18h8v2h-6v6h-2z"
  };

  let settings = { ...DEFAULTS };
  let active = false;
  let suspended = false;   // paused while native fullscreen is used
  let savedScrollY = 0;
  let btn = null;

  const getPlayer = () => document.querySelector("#movie_player");
  const onWatchPage = () => location.pathname.startsWith("/watch");

  /* Make YouTube's player recompute its size after the layout changes */
  function nudgeResize() {
    for (const delay of [0, 80, 250, 600]) {
      setTimeout(() => window.dispatchEvent(new Event("resize")), delay);
    }
  }

  function shortcutSuffix() {
    return settings.shortcutEnabled && settings.shortcutKey
      ? ` (${settings.shortcutKey.toUpperCase()})`
      : "";
  }

  function paint() {
    const on = active && !suspended;
    root.classList.toggle(CLASS, on);

    if (btn) {
      btn.querySelector("path").setAttribute("d", on ? ICONS.exit : ICONS.enter);
      btn.setAttribute("aria-pressed", String(on));
      const label = on ? "Exit windowed fullscreen" : "Windowed fullscreen";
      btn.setAttribute("aria-label", label);
      btn.title = label + shortcutSuffix();
    }

    browser.runtime.sendMessage({ type: "ytwfs:badge", active: on }).catch(() => {});
  }

  function enable() {
    if (active || !getPlayer()) return;
    savedScrollY = window.scrollY;
    active = true;
    suspended = !!document.fullscreenElement;
    paint();
    nudgeResize();
  }

  function disable({ restore = true } = {}) {
    if (!active) return;
    active = false;
    suspended = false;
    paint();
    nudgeResize();
    if (restore && settings.restoreScroll) {
      const y = savedScrollY;
      requestAnimationFrame(() => requestAnimationFrame(() => window.scrollTo(0, y)));
    }
  }

  function toggle() {
    active ? disable() : enable();
  }

  /* ---------- button inside the player controls ---------- */
  function ensureButton() {
    if (!settings.showPlayerButton) {
      if (btn) { btn.remove(); btn = null; }
      return;
    }
    if (btn && btn.isConnected) return;

    const player = getPlayer();
    const controls = player && player.querySelector(".ytp-right-controls");
    if (!controls) return;

    btn = document.createElement("button");
    btn.id = BTN_ID;
    btn.type = "button";
    btn.className = "ytp-button ytwfs-button";
    btn.setAttribute("data-priority", "10");
    btn.innerHTML =
      '<svg height="100%" width="100%" viewBox="0 0 36 36" version="1.1">' +
      `<path class="ytwfs-icon" d="${ICONS.enter}" fill="#fff"></path></svg>`;

    btn.addEventListener("click", (e) => {
      e.preventDefault();
      e.stopPropagation();
      toggle();
    });
    btn.addEventListener("dblclick", (e) => e.stopPropagation());

    const fs = controls.querySelector(".ytp-fullscreen-button");
    const host = fs ? fs.parentNode : controls;
    host.insertBefore(btn, fs || null);

    paint();
  }

  /* ---------- YouTube is a SPA: react to navigations ---------- */
  function whenPlayerReady(cb, tries = 60) {
    if (getPlayer()) return cb();
    if (tries > 0) setTimeout(() => whenPlayerReady(cb, tries - 1), 200);
  }

  function onNavigate() {
    if (!onWatchPage()) {
      disable({ restore: false });
      return;
    }
    whenPlayerReady(() => {
      ensureButton();
      if (settings.autoEnable && !active) enable();
    });
  }

  window.addEventListener("yt-navigate-finish", onNavigate, true);
  window.addEventListener("yt-page-data-updated", () => ensureButton(), true);

  /* ---------- native fullscreen takes priority, then we come back ---------- */
  document.addEventListener("fullscreenchange", () => {
    if (document.fullscreenElement) {
      if (active && !suspended) { suspended = true; paint(); }
    } else if (suspended) {
      suspended = false; paint(); nudgeResize();
    }
  });

  /* ---------- miniplayer would fight with the overlay ---------- */
  document.addEventListener("click", (e) => {
    if (active && e.target instanceof Element && e.target.closest(".ytp-miniplayer-button")) {
      disable({ restore: false });
    }
  }, true);

  /* ---------- keyboard ---------- */
  window.addEventListener("keydown", (e) => {
    if (e.defaultPrevented || e.ctrlKey || e.altKey || e.metaKey) return;

    const t = e.target;
    const typing = t instanceof Element &&
      (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName));
    if (typing) return;

    if (settings.exitOnEsc && e.key === "Escape" && active && !suspended) {
      disable();
      return;
    }

    if (settings.shortcutEnabled && settings.shortcutKey &&
        e.key.toLowerCase() === String(settings.shortcutKey).toLowerCase()) {
      if (!getPlayer()) return;
      e.preventDefault();
      e.stopPropagation();
      toggle();
    }
  }, true);

  /* ---------- settings ---------- */
  browser.storage.local.get(DEFAULTS).then((stored) => {
    settings = { ...DEFAULTS, ...stored };
    ensureButton();
    paint();
  }).catch(() => {});

  browser.storage.onChanged.addListener((changes, area) => {
    if (area !== "local") return;
    for (const [key, { newValue }] of Object.entries(changes)) {
      if (key in settings) settings[key] = newValue;
    }
    ensureButton();
    paint();
  });

  /* ---------- messages from popup / background ---------- */
  const state = () => ({
    active: active && !suspended,
    available: !!getPlayer(),
    watch: onWatchPage()
  });

  browser.runtime.onMessage.addListener((msg) => {
    if (!msg || !msg.type) return;
    switch (msg.type) {
      case "ytwfs:toggle": toggle(); break;
      case "ytwfs:set": msg.value ? enable() : disable(); break;
      case "ytwfs:state": break;
      default: return;
    }
    return Promise.resolve(state());
  });

  /* ---------- self-healing (YouTube re-renders its DOM constantly) ---------- */
  setInterval(() => {
    if (active && !suspended && !root.classList.contains(CLASS)) root.classList.add(CLASS);
    ensureButton();
  }, 1000);

  onNavigate();
})();
