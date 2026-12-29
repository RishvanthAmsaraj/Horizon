# Contributing to Horizon

Thanks for helping out. Horizon is a small, dependency-free browser extension, so contributing is simple.

## Good first contributions

- **Add a search source.** `horizon-tab/js/sources.js` has plain tables for search engines (`WEB`), AI chats (`AI`), stores (`SHOP`) and shortcuts (`BANGS`). Adding one is usually a single line, and the drawer, settings and voice commands pick it up by themselves.
- **Add a layout or a look.** `horizon-tab/js/layouts.js` lists the ready ones. A layout is a few lines saying which pieces go where. A look is one line saying what everything is made of.
- **Add a piece.** Call `kind("name", { … })`, the way `horizon-tab/js/cards.js` does for the calendar and the timer. The comment at the top of `js/pieces.js` explains what a piece can say about itself. It gets arranging, surfaces, tint, fonts, sizes and undo for free. Add its own options in `js/options.js`, one line each, and its voice name in `js/intents.js`.
- **Add a setting.** `horizon-tab/js/settings.js` is mostly a table too. One line makes the control and puts it in "Find a setting". Add its default in `js/store.js`.
- **Fix a bug.** Please say how to reproduce it.

## Where things are

- `horizon-tab/`: the full edition, and the only one to edit. Its [README](horizon-tab/README.md) has a map of the files.
- `horizon-tab-store/`, `horizon-ai-signal/`: made from the full edition. After a change, run:

  ```
  node tools/editions.mjs
  ```

  It rebuilds both, remakes the zips in `dist/`, and stops with an explanation if something that isn't allowed in the Chrome Web Store would end up in the store edition. Code between `// #full` and `// #end` is left out of that edition; lines starting `//|` exist only there. Each edition's `manifest.json`, `README`, `PRIVACY` and icons are written by hand, and so is the detector's settings page (`options.*`).

## Ground rules

1. **No build step for the full edition.** Edit, press reload. No bundler, no framework, no dependencies.
2. **Comment the why, not the what.**
3. **Never commit secrets.** API keys are always user-provided. For example, the Safe Browsing key is entered in settings and stored in the browser, never in source.
4. **Privacy first.** Nothing is sent anywhere unless the person asked for it, and new network calls go in `PRIVACY.md`.
5. **Readable on anything.** Use the color variables at the top of `tab.css`, never a fixed gray, and the shape variables (`--fill`, `--edge`, `--on`) for anything you can press, so outlined shapes work too. Try a busy photo and a plain white picture before you're done.
6. **Load late.** If the page doesn't need it in its first second, `import()` it when it's used.

## Testing

Load the folder at `chrome://extensions` (Developer mode, **Load unpacked**), and check a photo wallpaper, a light theme, a narrow window and 150% size. If you touched a piece, also try it with each background (none, outline, blur, liquid glass, solid) and drag it into a corner.
