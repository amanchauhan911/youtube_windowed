// Shared defaults for background, content script, popup and options page.
globalThis.YTWFS_DEFAULTS = {
  autoEnable: false,        // enter windowed mode automatically on /watch pages
  showPlayerButton: true,   // button inside the player control bar
  shortcutEnabled: true,    // in-page single-key shortcut
  shortcutKey: "w",         // 'w' is unused by YouTube's own shortcuts
  exitOnEsc: true,
  restoreScroll: true       // return to the old scroll position on exit
};
