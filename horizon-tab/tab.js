/* ════════════════════════════════════════════════════════════════
   Horizon — starts the page and ties the parts together.

   Loaded on every new tab:   js/store, util, look, pieces, glass, fonts,
                              clock, letters, sources, search, quick,
                              permissions, links, weather, and js/lens in the
                              background
   Loaded when first used:    js/arrange, layouts, options, settings, keys,
                              voice, wave, aloud, ai, assistant, check,
                              links-edit, forecast, weather-view, grow, cards,
                              scenes, notes, zones, rest, own
   Only if it won't start:    rescue
   ════════════════════════════════════════════════════════════════ */
import { state, save, ext, loadInstant, loadLatest, onRemoteChange, plain, leavePlain } from "./js/store.js";
import { $, ICON, clamp, debounce, sheet, note, within, calm, calmNow } from "./js/util.js";
import * as look from "./js/look.js";
import { kind, renderPieces, layout, adapt, remember, eachPiece, isOn, elOf, outgrown, entrance } from "./js/pieces.js";
import { onFont, fontsHere } from "./js/fonts.js";
import { glassDone, recall } from "./js/glass.js";
import * as src from "./js/sources.js";
// #store
//| import "./js/clock.js";
// #full
import { nameChanged } from "./js/clock.js";
// #end
import { initSearch, render as renderSearch, whenPicked, openBubble, closeBubble, callSearch, isOpen, loadRecent, toast } from "./js/search.js";
import "./js/links.js";
import { refreshWeather, lastWeather } from "./js/weather.js";

const root = document.documentElement;
addEventListener("error", (e) => e.message && note("page", e.error || `${e.message} ${e.filename}:${e.lineno}`)); addEventListener("unhandledrejection", (e) => note("page", e.reason));

/* ── The row of buttons ── */
const BUTTONS = { notes: [ICON.note, "Notes"], arrange: [ICON.move, "Arrange the page"], wall: [ICON.image, "Wallpaper"], settings: [ICON.gear, "Settings"] };
kind("buttons", {
  name: "Buttons", icon: ICON.dots,
  make(box) { box.innerHTML = `<div class="dock" id="dock"></div>`; box.firstChild.addEventListener("click", (e) => { const g = e.target.closest("[data-go]")?.dataset.go; if (g) go(g, e.target.closest("[data-go]")); }); },
  draw(box, p) { const d = box.firstChild, show = Object.keys(BUTTONS).filter((k) => !(p.hide || []).includes(k)); d.classList.toggle("upright", !!p.upright); d.innerHTML = show.map((k) => `<button type="button" class="round" data-go="${k}" aria-label="${BUTTONS[k][1]}" title="${BUTTONS[k][1]}">${BUTTONS[k][0]}</button>`).join(""); },
});
export async function go(what, from) {
  if (what === "settings") openSettings(); else if (what === "wall") openSettings("wallpaper");
  else if (what === "notes") (await use("notes")).toggleNotes(from); else if (what === "arrange") (await use("arrange")).arrange();
}

/* Wakes once a minute, on the minute (once a second only if you show seconds). */
let tickTimer = 0, wasDay = null, ticked = 0;
function tick() {
  clearTimeout(tickTimer); ticked = Date.now(); eachPiece((k, box, p, e) => k.tick?.(box, p, e)); if (outgrown()) settled();
  if (state.theme === "modern") { const d = look.theme().base; if (wasDay && wasDay !== d) { look.paintTheme(); adapt(); } wasDay = d; }
  const n = new Date(); if (!document.hidden) tickTimer = setTimeout(tick, state.clockSeconds && isOn("clock") ? 1000 - n.getMilliseconds() : 60020 - n.getSeconds() * 1000 - n.getMilliseconds());
}

/* ── Drawing everything ─────────────────────────────────────────── */
/* Each part on its own feet: if one can't be drawn, the rest still are. */
const part = async (name, fn) => { try { await fn(); } catch (e) { note(name, e); } };
export async function refresh({ picture = true } = {}) {
  const first = !root.dataset.arrived;
  // #full
  src.ensureActive(); if (state.resetFilters && !refresh.done) { state.vertical = "all"; state.refiners = []; state.aiFreeOn = false; } refresh.done = true;
  // #end
  if (state.css || $("hz-own")) await import("./js/own.js").then((o) => o.applyOwn()).catch(() => {});
  await part("theme", look.paintTheme); await part("search", renderSearch); await part("pieces", () => { lastWeather(); return renderPieces(); }); await part("layout", () => { layout(); tick(); });
  $("mic").hidden = !(state.voice && (globalThis.SpeechRecognition || globalThis.webkitSpeechRecognition)); $("mic").title = "Dictate. Hold for voice mode (Alt+V)";
  if (first) await part("fonts", async () => { await within(fontsHere(), 600).catch(() => {}); if (outgrown()) layout(); }); // measured in the right letters, or the glass would be cut to the wrong size
  loadRecent(); await part("wallpaper", () => (picture ? look.showWall() : adapt())); if (!adapt.done) await part("looks", adapt);
  refreshWeather().then(() => calm).then(() => (!first || outgrown()) && settled()); // a new tab only looks again if it has to
}
/* Something changed size on its own (the weather arrived, a font loaded). */
const settled = debounce(async () => { await calm; if (isOpen() || root.dataset.arrange) return setTimeout(settled, 900); layout(); adapt(); }, 60);
export { settled };
/* A change made by hand: draw it, place it, dress it. */
export async function redraw(o) { await renderPieces(); layout(); adapt(o); }

/* ── Panels, fetched the first time they're opened ── */
export async function use(name, quietly = false) { // quietly: just getting it ready
  try { return (await Promise.all([import(`./js/${name}.js`), sheet("panels.css")]))[0]; }
  catch (e) { note(name, e); if (!quietly) toast("That didn't open. Reloading this tab usually fixes it.", 12000, { label: "Reload", run: () => location.reload() }); return new Proxy({}, { get: (_, k) => (k === "then" ? undefined : () => {}) }); } // most often Horizon was updated while this tab was open
}
export const openSettings = async (tab) => (await use("settings")).openSettings(tab);

/* ── Keyboard ── */
document.addEventListener("keydown", (e) => {
  const typing = /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName) || e.target.isContentEditable, panel = document.querySelector(".panel.on");
  if (root.dataset.arrange) return; // js/arrange.js has its own keys
  if (e.key === "Escape") { if (panel) return; if (isOpen()) { closeBubble(); $("q").blur(); } return; }
  if (panel) return;
  if (e.altKey && e.code === "KeyV" && state.voice && !$("mic").hidden) { e.preventDefault(); use("voice").then((v) => v.voiceMode()); return; }
  const find = () => { if (elOf("search").hidden) callSearch(); else $("q").focus(); };
  if ((e.key === "k" && (e.ctrlKey || e.metaKey)) || (e.key === "/" && !typing)) { e.preventDefault(); find(); openBubble(); }
  else if (e.key === "?" && !typing) { e.preventDefault(); openSettings(); }
  else if (!typing && e.key.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey && e.key !== " ") find(); // just start typing
});

/* ── Getting to things without the buttons ── right-click for a small menu, or
   hold a piece for a moment to start arranging, like a phone's home screen. */
document.addEventListener("contextmenu", async (e) => {
  if (e.target.closest("#mic, .ears")) return e.preventDefault(); // holding it on a touch screen
  if (e.shiftKey || root.dataset.arrange || e.target.closest("a, input, textarea, .panel")) return; e.preventDefault(); (await use("arrange")).menu(e.clientX, e.clientY, e.target.closest(".piece"));
});
let holding = 0, heldAt = null; const letGo = () => { clearTimeout(holding); heldAt = null; };
document.addEventListener("pointerdown", (e) => {
  const on = e.target.closest(".piece"); letGo(); if (!on || e.button || root.dataset.arrange || isOpen() || e.target.closest("input, textarea, #mic, #pick, #toggle, [contenteditable], .ears")) return;
  heldAt = [e.clientX, e.clientY]; holding = setTimeout(async () => { heldAt = null; addEventListener("click", (c) => { c.preventDefault(); c.stopPropagation(); }, { capture: true, once: true }); (await use("arrange")).arrange({ pick: on.id.slice(2) }); }, 620);
});
document.addEventListener("pointermove", (e) => { if (heldAt && Math.hypot(e.clientX - heldAt[0], e.clientY - heldAt[1]) > 8) letGo(); }, { passive: true });
for (const t of ["pointerup", "pointercancel", "dragstart", "scroll"]) document.addEventListener(t, letGo, { passive: true, capture: true });

/* Drop a picture anywhere to make it the wallpaper. */
document.addEventListener("dragover", (e) => { if ([...(e.dataTransfer?.items || [])].some((i) => i.kind === "file" && i.type.startsWith("image/"))) e.preventDefault(); });
document.addEventListener("drop", async (e) => {
  if (e.defaultPrevented) return; const f = [...(e.dataTransfer?.files || [])].find((x) => x.type.startsWith("image/")); if (!f) return; e.preventDefault();
  try { state.wall = (await look.addPicture(f)).id; localStorage.removeItem("hzWall"); save(); await look.showWall(state.wall); toast("New wallpaper set."); } catch (err) { toast(err.message); }
});

/* The drifting lights rest when nobody's using the page. */
const amb = $("ambient"); let restTimer = 0, sleepTimer = 0, idleTimer = 0, stirred = 0;
const awake = (e) => {
  if (e && Date.now() - ticked > 61500 && !document.hidden) tick(); // the computer was asleep, and timers sleep with it
  // A mouse sends hundreds of these a second. A few are plenty.
  const now = performance.now(); if (e && now - stirred < 200 && !(root.dataset.idle && e.type === "pointermove")) return; stirred = now;
  // Pieces that stay out of sight until you're here (each has a switch for it)
  if (e?.type === "pointermove") delete root.dataset.idle; clearTimeout(idleTimer); idleTimer = setTimeout(() => (root.dataset.idle = "1"), 3500);
  if (amb.classList.contains("rest")) amb.classList.remove("rest"); clearTimeout(restTimer); restTimer = setTimeout(() => amb.classList.add("rest"), 15000);
  clearTimeout(sleepTimer); if (+state.rest) sleepTimer = setTimeout(async () => !document.hidden && !root.dataset.arrange && !document.querySelector(".panel.on, .hears") && (await use("rest")).sleep(), state.rest * 60e3);
};
root.dataset.idle = "1"; addEventListener("pointermove", awake, { passive: true }); addEventListener("keydown", awake); awake();

let sizing = 0; const settle = debounce(async () => { if (look.wall) await recall(look.wall); adapt(); }, 140); // the glass for a window of this size may still be there
addEventListener("resize", () => { if (isOpen()) closeBubble(); sizing ||= requestAnimationFrame(() => { sizing = 0; layout(); settle(); }); });
document.addEventListener("visibilitychange", () => { if (!document.hidden) { tick(); refreshWeather(); } });
addEventListener("pageshow", (e) => { if (e.persisted) { tick(); settle(); } }); // back from another page with the Back button
/* A different zoom, or another monitor: the glass is redrawn at the new sharpness. */
(function sharpness() { matchMedia(`(resolution: ${devicePixelRatio}dppx)`).addEventListener("change", () => { layout(); settle(); sharpness(); }, { once: true }); })();
setInterval(() => !document.hidden && refreshWeather(), 15 * 60e3);
/* Click to dictate, hold for voice mode. It starts while you're still holding, so
   you feel it catch. What it needs is fetched when the mouse gets there. */
const mic = $("mic"); let holdMic = 0, caught = false; const slip = () => { clearTimeout(holdMic); mic.classList.remove("charge"); }, ready = () => use("voice", true).then((v) => v.warm());
mic.addEventListener("pointerenter", ready, { once: true });
mic.addEventListener("pointerdown", (e) => { if (e.button) return; ready(); caught = false; mic.classList.add("charge"); holdMic = setTimeout(async () => { caught = true; const v = await use("voice"); v.voiceMode(); setTimeout(slip, 200); }, 430); });
for (const t of ["pointerup", "pointerleave", "pointercancel"]) mic.addEventListener(t, () => caught || slip()); addEventListener("pointerup", () => setTimeout(() => (caught = false), 60));
mic.addEventListener("click", async () => { slip(); if (!caught) (await use("voice")).dictate(); });

/* ── Start ──────────────────────────────────────────────────────── */
// #full
whenPicked(() => { if (nameChanged()) settled(); });
// #end
onFont(settled);
/* Bring the background over from 1.x, once. It only counts as done when it's
   finished, so closing the tab halfway through just means the next one does it. */
async function oldPicture() {
  try { if (!ext || localStorage.getItem("hzOldPic")) return false; } catch { return false; }
  const id = await look.importOldPicture(ext); localStorage.setItem("hzOldPic", "1");
  if (!id || state.wall !== "none") return false; state.wall = id; save(); return true;
}
/* A function rather than top-level await: js/cards.js imports from this file,
   so waiting for it up here would have the two waiting for each other. */
async function start() {
  const instant = loadInstant(); Object.assign(root.dataset, entrance()); if (!instant) { await loadLatest(); await oldPicture(); }
  /* Focused before the box starts listening for focus, so a new tab is ready
     for typing without the options opening over your wallpaper. */
  if (state.pieces.some((p) => p.id === "search" && p.on !== false)) $("q").focus({ preventScroll: true });
  initSearch();
  /* First everything is drawn, out of sight: the pieces, the picture, the glass.
     What takes too long comes in by itself later, and icons that still have to be
     fetched don't hold anything up. */
  const atMost = (ms, p) => Promise.race([p, new Promise((ok) => setTimeout(ok, ms))]), icons = () => Promise.all([...$("page").querySelectorAll("img")].map((i) => i.decode().catch(() => {})));
  await atMost(Math.max(150, 900 - performance.now()), refresh().then(() => { look.pickNext(); return Promise.all([glassDone(), atMost(120, icons())]); }).catch((e) => note("start", e))); await frame(); await frame(); arrive();
  await calm; fontsHere().then(() => outgrown() && settled()); setTimeout(hint, 500);
  if (instant) loadLatest().then(async (changed) => ((await oldPicture()) || changed) && refresh());
  (globalThis.requestIdleCallback || setTimeout)(() => look.lineUpNext(remember));
  if (plain) toast("A plain page, to get you going. Yours is safe, and nothing you change here is kept.", 60000, { label: "Bring mine back", run: () => { leavePlain(); location.reload(); } });
}
const frame = () => new Promise((ok) => (document.hidden ? ok() : requestAnimationFrame(ok)));
/* ── Arriving ── Then it all comes in at once. By now every part is a finished
   picture that only has to be moved, and until it stands still nothing else on
   the page gets to do anything (see calm in js/util.js). */
function arrive() {
  if (!adapt.done) adapt(); if (document.hidden) Object.assign(root.dataset, { enter: "none", arrive: "none" }); // opened in the background: it's simply there
  const d = root.dataset, ms = d.enter === "none" && d.arrive === "none" ? 80 : d.gentle === "1" ? 420 : 1000; look.showPicture(); d.arrived = "1"; if (ms > 80) pace();
  setTimeout(() => { delete d.arrive; delete d.gentle; if (!d.wall || d.ready) delete d.enter; calmNow(); }, ms); // the picture isn't there yet? Then it still has its entrance to make
}
/* It's only nice when it's smooth, so it's timed. A computer that can't keep up
   gets the end of it right away, and after two like that the next tabs simply
   fade in. Once in a while it gets another try. */
function pace() {
  const t = []; let last = 0; requestAnimationFrame(function see(n) {
    if (last) t.push(n - last); last = n; if (document.hidden) return;
    if (root.dataset.enter || root.dataset.arrive) { if (t.length === 8 && t.reduce((a, b) => a + b) > 400) for (const a of document.getAnimations()) if (a.effect?.getTiming().iterations !== Infinity) a.finish(); return requestAnimationFrame(see); }
    try { const was = +localStorage.getItem("hzPace") || 0, now = clamp(was + (t.filter((d) => d > 45).length > t.length * 0.2 ? 1 : -0.04), 0, 3); localStorage.setItem("hzPace", now.toFixed(2)); if (was >= 2 !== now >= 2) remember(); } catch { /* blocked */ }
  });
}
/* Said once, ever: nothing on the page shows that it can be taken apart. */
function hint() {
  try { if (localStorage.getItem("hzHint") || document.hidden || isOpen() || plain || root.dataset.arrange || document.querySelector(".panel.on, .hears")) return; localStorage.setItem("hzHint", "1"); } catch { return; }
  toast("Hold anything to move or restyle it, or right-click.", 11000, { label: "Try it", run: async () => (await use("arrange")).arrange() });
}
start();
// #full
/* The toolbar button and AI Signal's links open the page at a certain place. */
async function goTo() { const at = location.hash.slice(1); if (!at) return; history.replaceState(null, "", location.pathname + location.search); if (at === "check") (await use("check")).openCheck(); else if (at === "how") (await use("check")).openHow(); else if (at === "signal") openSettings("signal"); }
goTo(); addEventListener("hashchange", goTo);
// #end
onRemoteChange((why) => { refresh().then(() => why === "import" && toast("Backup restored.")); });
