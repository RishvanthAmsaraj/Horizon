/* ════════════════════════════════════════════════════════════════
   Settings. Most of it is a table: each line below becomes a control
   (js/controls.js draws them) and shows up in "Find a setting" by itself.
   Things that need more than a switch, choice or slider have their own small
   function further down. Everything about a single piece, like the font of
   the clock, is on that piece's own card: js/options.js.
   ════════════════════════════════════════════════════════════════ */
import { state, save, ext, walls, exportJSON, importJSON, resetAll, DEFAULTS, before, pasts, goBack } from "./store.js";
import { esc, ICON, perFrame, safeTemplate, debounce } from "./util.js";
import * as look from "./look.js";
import * as src from "./sources.js";
import { toast, toggle, copy, render as renderSearch, forgetRecent, loadRecent } from "./search.js";
import { renderLinks } from "./links.js";
import { CREDIT, refreshWeather, findPlaces, usePlace, followMe, place } from "./weather.js";
import { refresh, use, settled } from "../tab.js";
import { panel, isUp, shut, closeButton } from "./panel.js";
import { KINDS, adapt, remember, layout, piece } from "./pieces.js";
import { sw, seg, range, choose, text, color, fonts, own, head, px, pct, mount } from "./controls.js";
import { ABOUT, surface, ticks, SHADES } from "./options.js";
import { LOOKS, wears } from "./layouts.js";
import { FONTS } from "./fonts.js";
import { voiceHTML, wireVoice } from "./keys.js";
import "./cards.js";

const LANGS = [["auto", "Same as my browser"], ["en-US", "English (US)"], ["en-GB", "English (UK)"], ["en-IN", "English (India)"], ["es-ES", "Español"], ["es-MX", "Español (México)"], ["fr-FR", "Français"], ["de-DE", "Deutsch"], ["it-IT", "Italiano"], ["pt-BR", "Português (Brasil)"], ["hi-IN", "हिन्दी"], ["ta-IN", "தமிழ்"], ["te-IN", "తెలుగు"], ["ja-JP", "日本語"], ["ko-KR", "한국어"], ["cmn-Hans-CN", "中文 (普通话)"], ["ar-EG", "العربية"], ["ru-RU", "Русский"], ["tr-TR", "Türkçe"], ["vi-VN", "Tiếng Việt"]];

const PAGES = [
  ["page", "Page", () => [
    own("What's on the page", piecesHTML, wirePieces, "Drag things anywhere with Arrange. You can also hold any piece for a moment, or right-click the page.", { bare: true }),
    own("Layouts", () => `<div class="top"><span>Layouts</span><button type="button" class="btn quiet" data-all>See all</button></div>`, (e) => { const b = e.querySelector("[data-all]"); b.onclick = async () => (await use("arrange")).layoutMenu(b); }, "Ready-made pages, and any you've saved.", { bare: true }),
    head("Time"),
    seg("clock24", "Hours", [["auto", "Automatic"], ["12", "2:30 PM"], ["24", "14:30"]]), sw("clockSeconds", "Show seconds"), text("userName", "Your name", "Used in the greeting", "", { max: 30 }),
    head("Links"),
    sw("linksNewTab", "Open links in a new tab"),
    own("Edit links", () => `<div class="rowline"><button type="button" class="btn main" data-edit>${ICON.pencil}Edit links</button>${wireTop ? `<button type="button" class="btn" data-top>Add my most visited</button>` : ""}</div>`, wireLinkTools, "", { bare: true }),
  ]],
  ["look", "Look", () => [
    own("Whole looks", looksHTML, wireLooks, "One press changes what everything is made of. Then fine-tune it below."),
    ...surface({ page: true }),
    fonts("font", "Font", "Used everywhere. Any piece can have its own."),
    head("Reading"),
    seg("textMode", "Text", [["auto", "Automatic"], ["white", "White"], ["black", "Black"]], "Automatic is white, and only switches to black on bright, plain pictures."),
    color("textColor", "Your own text color", "Overrides the choice above.", { clear: "Stop using it", fallback: "#ffffff" }),
    seg("contrastMode", "Contrast", [["auto", "Automatic"], ["boost", "More"], ["max", "Most"]], "Automatic already meets the standard for readable text on any picture. The others go further."),
    choose("shadow", "Shade behind words on the wallpaper", SHADES, ""),
    range("uiScale", "Size of everything", 0.8, 1.5, 0.05, (v) => Math.round(v * 100) + "%", ""),
    head("Accent"),
    seg("accentMode", "Accent color", [["auto", "From the picture"], ["custom", "My own"]], "Used for switches that are on, and the horizon line."),
    color("accentColor", "My accent", "", { show: () => state.accentMode === "custom" }),
    head("Motion"),
    seg("motion", "Animations", [["full", "All"], ["calm", "Fewer"], ["off", "None"]]),
    choose("enter", "The background of a new tab", [["settle", "Comes into focus and settles"], ["rise", "Rises into place"], ["focus", "Comes into focus"], ["fade", "Fades in"], ["horizon", "Opens from the horizon"], ["none", "Is just there"]], "", { show: () => state.motion === "full" }), choose("arrive", "What's on it", [["rise", "Rises, one after another"], ["grow", "Grows, one after another"], ["fade", "Fades in"], ["none", "Is just there"]], "", { show: () => state.motion === "full" }),
    own("See it", () => `<div class="rowline"><button type="button" class="btn" data-play>Play it again</button></div>`, (e) => (e.querySelector("[data-play]").onclick = replay), "", { bare: true, show: () => state.motion === "full" }),
    sw("ambient", "Drifting lights behind themes", "They rest whenever you stop moving the mouse."),
    choose("rest", "Resting screen", [["0", "Never"], ["1", "After a minute"], ["3", "After 3 minutes"], ["10", "After 10 minutes"], ["30", "After half an hour"]], "Just the time, large, over your softened wallpaper. Moving the mouse brings everything back."),
    own("See the resting screen", () => `<div class="rowline"><button type="button" class="btn" data-rest>Show it now</button></div>`, (e) => (e.querySelector("[data-rest]").onclick = async () => { shut("settings"); const r = await use("rest"); setTimeout(() => r.sleep(), 300); }), "", { bare: true }),
    sw("liteGlass", "Go easy on my computer", "Plain see-through panels: no glass, no blur. Good for older laptops, or to save battery."),
    head("Your own CSS"),
    own("Your own CSS", () => `<textarea class="field" data-css rows="6" spellcheck="false" placeholder=".date { font-style: italic; }&#10;.time { letter-spacing: .04em; }" aria-label="Your own CSS"></textarea>`, wireCSS, "For the page and what's on it. It can't reach Settings, so you can always undo it here. Each piece has an id, like <b>#p-clock</b> or <b>#p-search</b>. If something won't change, add <b>!important</b>.", { bare: true }),
  ]],
  ["wallpaper", "Wallpaper", () => [
    own("Pictures", wallsHTML, wireWalls, "You can also drop a picture anywhere on the page. Pictures stay on this computer."),
    range("wallBlur", "Blur the picture", 0, 40, 1, px, ""), range("wallDim", "Dim the picture", 0, 80, 1, pct, "You shouldn't need this to read things. It's here if you like it darker."),
    own("How it sits", frameHTML, wireFrame, "", { bare: true, show: () => !!look.wall }),
    seg("rotate", "Change it for me", [["off", "Never"], ["tab", "Every new tab"], ["day", "Every day"]], "Goes through your own pictures. Until you've added two, it uses the built-in ones.", { after: () => look.lineUpNext(remember) }),
    own("Theme", themesHTML, wireThemes),
    color("customBg", "Background color", "", { show: () => state.theme === "custom" }), color("customAccent", "Light and accent color", "", { show: () => state.theme === "custom" }),
  ]],
  ["search", "Search", () => [
    sw("suggest", "Suggestions as I type", "Sums, unit conversions, world time and your links. All worked out on your computer."),
    sw("history", "Remember my recent searches", "Kept on this computer and never synced.", { after: async () => { if (!state.history) forgetRecent(); await loadRecent(); } }),
    sw("grabFocus", "Start with the cursor in the search box", "On a new tab your browser puts the cursor in its address bar. This moves it here, but Horizon's address then shows up there."),
    sw("newTab", "Open results in a new tab", "Ctrl+Enter (⌘+Enter on a Mac) does this for one search."),
    head("Shortcuts"), own("Search engines", () => sourceHTML("web"), wireSources, "Choose which ones appear under the search box. Your searches always use your browser's own engine."), own("AI chats", () => sourceHTML("ai"), wireSources), own("Stores", () => sourceHTML("shop"), wireSources),
  ]],
  ["voice", "Voice", () => [
    sw("voice", "Microphone button", "Click to dictate. Hold it for a moment, or press Alt+V, for hands-free voice mode."),
    choose("voiceLang", "Language", LANGS, ""), sw("voiceSend", "Go as soon as I stop talking", "In voice mode. Otherwise you press Go."),
    seg("voiceEngine", "Listening", [["auto", "Automatic"], ["device", "This device"], ["cloud", "Online"]], "Automatic listens on your device when it can. Otherwise your browser sends the sound to its own speech service (Google's, in Chrome) while the microphone is on."),
    head("Answers"),
    sw("voiceTalk", "Answer out loud", "In voice mode, whenever there's a voice that sounds natural."),
    own("The voice", voiceHTML, wireVoice, "", { bare: true, show: () => state.voiceTalk }),
    own("Try it", () => `<div class="rowline"><button type="button" class="btn main" data-voice>${ICON.wave}Start voice mode</button></div>`, (e) => e.querySelector("[data-voice]").onclick = async () => { shut("settings"); (await use("voice")).voiceMode(); }),
  ]],
  ["weather", "Weather", () => [
    own("Place", placeHTML, wireWeather, "", { bare: true }),
    seg("weatherUnit", "Temperature", [["auto", "Automatic"], ["f", "°F"], ["c", "°C"]], "Automatic goes by the country the weather is for."),
    choose("weatherWind", "Wind", [["auto", "Automatic"], ["mph", "Miles per hour"], ["kmh", "Kilometers per hour"], ["ms", "Meters per second"], ["kn", "Knots"]], ""),
    seg("skyArt", "Icons", [["color", "Color"], ["line", "Lines"]]),
    ticks({ get hide() { return state.weatherHide; }, set hide(v) { state.weatherHide = v; } }, save, "In the big view", { hours: "Hours", details: "Details", week: "Week", sun: "Sun" }),
    own("Where it comes from", () => `<p class="tip">${CREDIT}, for every country, free and without an account.</p>`),
  ]],
  ["backup", "Backup", () => [
    own("Backup", () => `<p class="tip">Your settings follow you to other computers through your browser's own sync. A backup file is for moving to another browser, or just in case. Wallpapers aren't included.</p><div class="rowline"><button type="button" class="btn main" data-save>Save a backup</button><button type="button" class="btn" data-load>Restore one</button><input type="file" accept=".json,application/json" hidden></div>`, wireBackup, "", { bare: true }),
    own("Go back", () => `<div class="top"><span>Go back</span></div><div class="srcs" data-past><p class="tip">Nothing to go back to yet.</p></div>`, wirePast, "Horizon keeps a copy from before every big change, and from the end of each day.", { bare: true }),
    own("Start over", () => `<div class="top"><span>Start over</span><button type="button" class="btn" data-reset>Reset everything</button></div>`, wireReset, `Puts every setting back${FORGETS}. Your wallpapers are kept.`, { bare: true }),
    own("A report", () => `<div class="top"><span>Something not right?</span><button type="button" class="btn" data-report>Copy a report</button></div>`, (e) => (e.querySelector("[data-report]").onclick = async () => toast((await copy(await report())) ? "Copied. Paste it wherever you're reporting the problem." : "Couldn't copy.")), "What went wrong lately, your browser and your look settings. No links, notes, searches or places.", { bare: true }),
    own("Keyboard", () => `<div class="top"><span>Keyboard</span></div><p class="tip"><b>/</b> or <b>Ctrl+K</b> search &ensp;<b>?</b> settings &ensp;<b>Alt+V</b> voice<br>${LONG_KEYS}</p>`, null, "", { bare: true }),
    own("About Horizon", () => `<p class="tip">Horizon ${esc(ext?.runtime?.getManifest?.().version || "")}. Open source, no accounts, no tracking. <a href="https://github.com/RishvanthAmsaraj/Horizon" target="_blank" rel="noopener">See the code</a></p>`, null, "", { bare: true }),
  ]],
];

/* ── Drawing ── */
const LONG_KEYS = "<b>Ctrl+Enter</b> new tab", FORGETS = "";
let ui, at = "page", again = () => {};
const draw = () => ui && again();
function show(page = at) {
  at = page; const body = ui.el.querySelector(".body"); body.scrollTop = 0;
  again = mount(body, PAGES.find(([k]) => k === at)[2], { get: (k) => state[k], set: change });
  ui.el.querySelectorAll("nav button").forEach((b) => { const on = b.dataset.p === at; b.setAttribute("aria-selected", on); if (on) b.scrollIntoView({ inline: "center", block: "nearest", behavior: ui.shown ? "smooth" : "auto" }); }); ui.shown = true;
}
/* Colors and surfaces only need repainting. The rest may change what's on the page. */
const PAINT = new Set(["surface", "tint", "tintAmount", "glass", "glassBlur", "frost", "bend", "round", "edge", "depth", "shapes", "shadow", "textMode", "textColor", "contrastMode", "enter", "arrive", "accentMode", "accentColor", "customBg", "customAccent", "wallBlur", "wallDim", "liteGlass"]);
const paint = perFrame((live) => { look.paintTheme(); adapt({ live }); }), size = perFrame((live) => { look.paintTheme(); layout(); adapt({ live }); });
async function change(k, v, { live }) {
  state[k] = v === null || v === undefined ? DEFAULTS[k] : typeof DEFAULTS[k] === "number" ? +v : v;
  if (!live) save(); if (PAINT.has(k)) paint(live); else if (k === "uiScale") size(live); else if (k === "font") { await refresh({ picture: false }); document.fonts.ready.then(settled); } else if (!live) await refresh({ picture: k === "rotate" });
}

/* ── Whole looks ── each drawn in its own font, on a bit of your wallpaper */
const looksHTML = () => `<div class="mats looks" role="radiogroup" aria-label="Whole looks">${LOOKS.map((l, i) => { const f = FONTS[l.font]; return `<button type="button" role="radio" data-look="${i}" aria-checked="${wears(l)}"><i data-m="${l.surface}"${l.shapes === "line" ? ' data-line="1"' : ""}><b style="font-family:${esc(f.css)};font-stretch:${f.stretch || "normal"};font-weight:${l.font === "first" ? 300 : 500}">10:48</b></i>${l.name}</button>`; }).join("")}</div>`;
function wireLooks(e) { e.querySelector(".looks").onclick = async (ev) => { const l = LOOKS[ev.target.closest("[data-look]")?.dataset.look]; if (!l) return; const { name, ...set } = l; before(`the look “${name}”`); Object.assign(state, set); save(); await refresh({ picture: false }); document.fonts.ready.then(settled); draw(); }; }
/* ── How the picture sits ── zoom, and which part of it you see */
const FRAME = [["Zoom in", 2, 1, 3, 0.02, (v) => (v > 1 ? Math.round(v * 100) + "%" : "Off")], ["Left or right", 0, 0, 100, 1, (v) => (v < 50 ? "Left" : v > 50 ? "Right" : "Middle")], ["Up or down", 1, 0, 100, 1, (v) => (v < 50 ? "Up" : v > 50 ? "Down" : "Middle")]];
function frameHTML() { const at = look.wall.at || [50, 50, 1]; return FRAME.map(([l, k, a, b, s, f]) => `<div class="top"${k === 2 ? "" : ' style="margin-top:.5rem"'}><label for="fr${k}">${l}</label><output>${f(at[k])}</output></div><input type="range" id="fr${k}" data-k="${k}" min="${a}" max="${b}" step="${s}" value="${at[k]}" style="--at:${((at[k] - a) / (b - a)) * 100}%">`).join("") + `<div class="rowline"><button type="button" class="btn quiet" data-reset${at.join() === "50,50,1" ? " disabled" : ""}>Put it back</button></div>`; }
function wireFrame(e, again) {
  const set = perFrame((at, live) => { look.reframe(at, { live }); adapt({ live, fade: 0 }); }), now = () => [...(look.wall?.at || [50, 50, 1])];
  for (const r of e.querySelectorAll("input")) { const row = FRAME.find((x) => x[1] === +r.dataset.k), go = (live) => { const at = now(); at[+r.dataset.k] = +r.value; r.previousElementSibling.lastChild.textContent = row[5](+r.value); r.style.setProperty("--at", ((r.value - row[2]) / (row[3] - row[2])) * 100 + "%"); e.querySelector("[data-reset]").disabled = false; set(at, live); }; r.oninput = () => go(true); r.onchange = () => go(false); }
  e.querySelector("[data-reset]").onclick = async () => { await look.reframe([50, 50, 1]); adapt(); again(); };
}
/* ── Your own CSS ── on the page as you type */
function wireCSS(e) { const t = e.querySelector("[data-css]"); t.value = state.css; t.oninput = debounce(async () => { state.css = t.value; save(); (await import("./own.js")).applyOwn(); layout(); adapt(); }, 350); }
/* ── The way a new tab opens, once more ── */
async function replay() {
  const r = document.documentElement; shut("settings"); await new Promise((ok) => setTimeout(ok, 320)); const ready = r.dataset.ready; Object.assign(r.dataset, { enter: state.enter, arrive: state.arrive }); delete r.dataset.ready; delete r.dataset.arrived; void r.offsetHeight;
  setTimeout(() => { if (ready) r.dataset.ready = ready; r.dataset.arrived = "1"; setTimeout(() => { delete r.dataset.enter; delete r.dataset.arrive; openSettings("look"); }, 1700); }, 260);
}

/* ── What's on the page ── one switch for each thing there is */
const ORDER = ["clock", "date", "greeting", "name", "text", "weather", "forecast", "search", "links", "note", "todo", "calendar", "world", "countdown", "timer", "buttons"];
function piecesHTML() {
  const row = (t, p) => { const k = KINDS[t], on = p && p.on !== false, called = p?.title || p?.place || (t === "text" && p?.words); return `<div class="one" data-t="${t}"${p ? ` data-id="${esc(p.id)}"` : ""}>${k.icon}<span class="nm"${ABOUT[t] ? ` title="${esc(ABOUT[t])}"` : ""}>${esc(k.name)}${called ? `<small>${esc(String(called).slice(0, 30))}</small>` : ""}</span>${on ? `<button type="button" class="round" data-style aria-label="Change the ${esc(k.name)}" title="Change how it looks">${ICON.look}</button>` : ""}${toggle("on", "", on).replace("<button", `<button aria-label="Show ${esc(k.name)}"`)}</div>`; };
  return `<div class="rowline" style="margin-top:0"><button type="button" class="btn main" data-arrange>${ICON.move}Arrange the page</button></div><div class="srcs pieces">${ORDER.filter((t) => KINDS[t]).flatMap((t) => { const mine = state.pieces.filter((p) => p.t === t); return mine.length ? mine.map((p) => row(t, p)) : [row(t)]; }).join("")}</div>`;
}
function wirePieces(e) {
  e.querySelector("[data-arrange]").onclick = async () => (await use("arrange")).arrange();
  e.querySelector(".pieces").onclick = async (ev) => {
    const row = ev.target.closest(".one"), b = ev.target.closest("button"); if (!row || !b) return; const a = await use("arrange"), { t, id } = row.dataset;
    if ("style" in b.dataset) return a.arrange({ pick: id }); const on = b.getAttribute("aria-checked") !== "true"; b.setAttribute("aria-checked", on);
    if (!on) await a.hide(id, { quiet: true }); else if (id) await a.show(id); else await a.bring(t); setTimeout(draw, 330);
  };
}

/* ── Themes ── */
const swatch = (t) => (t.orbs ? `radial-gradient(circle at 18% 12%, ${t.orbs[0]}, transparent 62%), radial-gradient(circle at 88% 22%, ${t.orbs[1]}, transparent 58%), radial-gradient(circle at 55% 105%, ${t.orbs[2]}, transparent 62%), ` : "") + `linear-gradient(${t.base}, ${t.base})`;
function themesHTML() { const now = state.theme; return `<div class="themes" role="radiogroup" aria-label="Theme">${Object.entries(look.THEMES).filter(([, t]) => t.label).map(([k, t]) => { state.theme = k; const s = k === "custom" ? look.theme() : t; return `<button type="button" role="radio" data-theme="${k}" aria-checked="${k === now}"><i style="background:${esc(swatch(s))}"></i>${t.label}</button>`; }).join("")}</div>${((state.theme = now), state.wall !== "none") ? `<p class="tip">Themes show when there's no wallpaper. Picking one removes yours from the page, but keeps it in Wallpaper.</p>` : ""}`; }
function wireThemes(e) { e.querySelector(".themes").onclick = async (ev) => { const b = ev.target.closest("[data-theme]"); if (!b) return; state.theme = b.dataset.theme; state.wall = "none"; state.rotate = "off"; save(); await refresh(); draw(); }; }

/* ── Wallpapers ── */
const wallsHTML = () => `<div class="walls" role="radiogroup" aria-label="Wallpaper"><div><button type="button" class="shotb" data-add><span class="shot">${ICON.plus}</span>Add a picture</button></div><div><button type="button" class="shotb" role="radio" data-w="none" aria-checked="${state.wall === "none"}"><span class="shot" style="background:${esc(swatch(look.theme()))}"></span>Just the theme</button></div>${look.BUILT_IN.map(([id, n]) => `<div><button type="button" class="shotb" role="radio" data-w="${id}" aria-checked="${state.wall === id}"><span class="shot">${id === "circles" ? '<img src="assets/circles.webp" alt="">' : `<canvas width="240" height="150" data-scene="${id}"></canvas>`}</span>${n}</button></div>`).join("")}</div><input type="file" accept="image/*" multiple hidden>`;
async function wireWalls(e) {
  const grid = e.querySelector(".walls"), file = e.querySelector("input[type=file]");
  import("./scenes.js").then(async ({ paintScene }) => { for (const c of grid.querySelectorAll("canvas")) { await new Promise(requestAnimationFrame); if (!c.isConnected) return; paintScene(c.dataset.scene, c.getContext("2d"), c.width, c.height); } }); // one per frame, so the page doesn't stop for them
  for (const w of (await walls.all().catch(() => [])).filter((x) => x.id.startsWith("pic:")).sort((a, b) => a.added - b.added)) {
    const d = document.createElement("div"), u = URL.createObjectURL(w.thumb || w.blob); d.innerHTML = `<button type="button" class="shotb" role="radio" data-w="${esc(w.id)}" aria-checked="${state.wall === w.id}"><span class="shot"><img alt=""></span><span style="max-width:100%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${esc((w.name || "Picture").replace(/\.\w{3,4}$/, ""))}</span></button><button type="button" class="x" data-del="${esc(w.id)}" aria-label="Remove ${esc(w.name)}">${ICON.close}</button>`;
    const im = d.querySelector("img"); im.onload = () => URL.revokeObjectURL(u); im.src = u; grid.append(d);
  }
  const pickWall = async (id) => { state.wall = id; if (id === "none") state.rotate = "off"; localStorage.removeItem("hzWall"); localStorage.removeItem("hzNextWall"); save(); await look.showWall(id); look.lineUpNext(remember); draw(); };
  grid.onclick = async (ev) => {
    const b = ev.target.closest("button"); if (!b) return;
    if ("add" in b.dataset) return file.click();
    if (b.dataset.del) { await walls.del(b.dataset.del); if (state.wall === b.dataset.del) return pickWall("none"); look.lineUpNext(remember); return draw(); }
    grid.querySelectorAll("[data-w]").forEach((x) => x.setAttribute("aria-checked", x === b)); pickWall(b.dataset.w);
  };
  file.onchange = async () => { let last; for (const f of file.files) { try { last = await look.addPicture(f); } catch (err) { toast(err.message); } } if (last) pickWall(last.id); };
}

/* ── Engines, chats and stores ── */
const sourceHTML = (kind) => `<div class="srcs" data-kind="${kind}">${src.list(kind, { all: true }).map((s) => `<div class="one" data-key="${esc(s.key)}">${src.icon(kind, s.key)}<span class="nm">${esc(s.label)}</span>${toggle("vis", "", !s.hidden).replace("<button", `<button aria-label="Show ${esc(s.label)}"`)}</div>`).join("")}</div>`;
function wireSources(e) { const box = e.querySelector(".srcs"); box.onclick = (ev) => { const b = ev.target.closest("button"); if (!b) return; src.toggleHidden(box.dataset.kind, b.closest(".one").dataset.key); save(); renderSearch(); draw(); }; }

/* ── Links, weather, key, backup ── */
function wireLinkTools(e) {
  e.querySelector("[data-edit]").onclick = async () => { shut("settings"); (await use("links-edit")).toggleEditing(true); };
  wireTop?.(e.querySelector("[data-top]"));
}
const wireTop = null;
const placeHTML = () => { const p = place(), how = p.live ? "" : p.guess ? "Going by your computer's time zone" : ""; return `<div class="top"><span>Place</span><span style="text-align:right">${esc(p.name || `${p.lat}, ${p.lon}`)}</span></div>${how ? `<p class="tip">${how}. Pick your own for an exact forecast.</p>` : ""}<input class="field" data-city placeholder="Any city in the world" autocomplete="off" spellcheck="false" aria-label="Find a city"><div class="hits"></div><div class="rowline"><button type="button" class="btn" data-here>Use my exact spot</button>${p.guess ? "" : `<button type="button" class="btn quiet" data-auto>Go by my time zone</button>`}</div>`; };
function wireWeather(e) {
  const inp = e.querySelector("[data-city]"), hits = e.querySelector(".hits"), done = async (go) => { try { await go; save(); } catch { toast("Couldn't get your location. Search for your city instead."); } draw(); settled(); };
  inp.oninput = debounce(async () => {
    const q = inp.value.trim(); if (q.length < 2) return (hits.innerHTML = ""); const found = await findPlaces(q); if (inp.value.trim() !== q) return;
    if (!found?.length) { hits.innerHTML = `<p class="tip">${found ? "No place by that name. Check the spelling, or try the nearest bigger city. Coordinates like 35.68, 139.69 work too." : "Couldn't reach the weather service. Check your connection."}</p>`; return; }
    hits.innerHTML = found.map((h, i) => `<button type="button" data-h="${i}">${esc(h.name)}</button>`).join(""); hits.onclick = (ev) => { const h = found[ev.target.closest("[data-h]")?.dataset.h]; if (h) done(usePlace(h)); };
  }, 280);
  inp.onkeydown = (ev) => { if (ev.key === "Enter") hits.querySelector("button")?.click(); };
  e.querySelector("[data-here]").onclick = () => done(followMe());
  e.querySelector("[data-auto]")?.addEventListener("click", () => { Object.assign(state, { weatherLat: null, weatherLon: null, weatherPlace: "", weatherCountry: "", weatherFollow: false }); localStorage.removeItem("hzPlace"); done(refreshWeather({ force: true })); });
}
function wireBackup(e) {
  e.querySelector("[data-save]").onclick = () => { const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([exportJSON()], { type: "application/json" })); a.download = `horizon-backup-${new Date().toISOString().slice(0, 10)}.json`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); };
  const f = e.querySelector("input[type=file]"); e.querySelector("[data-load]").onclick = () => f.click();
  f.onchange = async () => { try { importJSON(await f.files[0].text()); draw(); } catch (err) { toast(err instanceof SyntaxError ? "That file isn't a Horizon backup." : err.message); } f.value = ""; };
}
/* Only what helps find a fault */
async function report() {
  let l = []; try { l = JSON.parse(localStorage.getItem("hzTrouble")) || []; } catch { /* none */ } const keys = ["surface", "tint", "tintAmount", "glass", "glassBlur", "frost", "bend", "round", "edge", "depth", "shapes", "shadow", "font", "theme", "textMode", "contrastMode", "uiScale", "motion", "enter", "arrive", "liteGlass", "rotate", "mode", "voiceEngine", "weatherUnit"], parts = ["id", "t", "h", "v", "x", "y", "s", "w", "bg", "font", "letters", "face", "on"];
  return ["Horizon " + (ext?.runtime?.getManifest?.().version || ""), navigator.userAgent, `Window ${innerWidth} × ${innerHeight} at ${devicePixelRatio}, screen ${screen.width} × ${screen.height}`, `Look ${JSON.stringify(Object.fromEntries(keys.map((k) => [k, state[k]])))}`, `Wallpaper ${state.wall.replace(/^pic:.*/, "own picture")}, own CSS ${state.css ? "yes" : "no"}`, `Pieces ${JSON.stringify(state.pieces.map((p) => Object.fromEntries(parts.filter((k) => k in p).map((k) => [k, p[k]]))))}`, l.length ? "Trouble:" : "No trouble noted.", ...l.map((x) => `${new Date(x.t).toLocaleString()} ${x.where}${x.n ? ` (${x.n} times)` : ""}\n  ${x.what}`)].join("\n");
}
/* The last dozen ways things were */
async function wirePast(e) {
  const box = e.querySelector("[data-past]"), list = await pasts(), day = (t) => { const d = new Date(t), n = Math.round((new Date().setHours(0, 0, 0, 0) - new Date(t).setHours(0, 0, 0, 0)) / 864e5); return n < 1 ? "Today" : n === 1 ? "Yesterday" : d.toLocaleDateString(undefined, n < 7 ? { weekday: "long" } : { month: "long", day: "numeric" }); };
  if (!list.length || !box) return; box.innerHTML = list.map((p, i) => `<div class="one"><span class="nm">${esc(day(p.t))}, ${esc(new Date(p.t).toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" }))}${p.why ? `<small>Before ${esc(p.why)}</small>` : "<small>The last change that day</small>"}</span><button type="button" class="btn quiet" data-to="${i}">Go back</button></div>`).join("");
  box.onclick = async (ev) => { const b = ev.target.closest("[data-to]"); if (b && (await goBack(+b.dataset.to))) { draw(); toast("Back to how it was."); } };
}
function wireReset(e) { const b = e.querySelector("[data-reset]"); b.onclick = () => { if (b.dataset.sure) {
    resetAll(); draw(); toast("Everything's back to how it started."); } else { b.dataset.sure = "1"; b.textContent = "Yes, reset it all"; b.classList.add("main"); setTimeout(() => { if (b.isConnected) { delete b.dataset.sure; b.textContent = "Reset everything"; b.classList.remove("main"); } }, 5000); } }; }

/* ── Find a setting ── */
function find(q) {
  const body = ui.el.querySelector(".body"); if (!q) return show(); const words = q.toLowerCase().split(/\s+/), hits = [];
  for (const [p, name, items] of PAGES) items().forEach((c, i) => { if (c.t === "head" || !c.label || (c.show && !c.show())) return; const t = `${name} ${c.label} ${c.tip || ""} ${(c.opts || []).map((o) => o[1]).join(" ")}${p === "page" && !i ? " " + ORDER.map((k) => KINDS[k]?.name).join(" ") : ""}`.toLowerCase(); if (words.every((w) => t.includes(w))) hits.push([p, name, c.label, i, c.label.toLowerCase().includes(words[0]) ? 0 : 1]); });
  hits.sort((a, b) => a[4] - b[4]);
  body.innerHTML = hits.length ? `<div class="hits">${hits.slice(0, 14).map(([p, n, l, i]) => `<button type="button" data-p="${p}" data-to="${i}"><b>${esc(l)}</b> in ${esc(n)}</button>`).join("")}</div>` : `<p class="tip" style="padding:.75rem 0">Nothing matches “${esc(q)}”.</p>`;
  body.querySelector(".hits")?.addEventListener("click", (e) => { const b = e.target.closest("[data-to]"); if (!b) return; ui.el.querySelector(".find").value = ""; show(b.dataset.p); const row = body.querySelector(`[data-i="${b.dataset.to}"]`); row?.scrollIntoView({ block: "center" }); row?.animate([{ background: "rgb(var(--ink) / .2)" }, { background: "transparent" }], 1400); });
}

export function openSettings(page) {
  if (!PAGES.some(([k]) => k === page)) page = null;
  if (isUp("settings")) { if (page && page !== at) return show(page); return shut("settings"); }
  if (page) at = page;
  ui = panel("settings", `<header><h2>Settings</h2>${closeButton()}</header><input class="field find" type="search" placeholder="Find a setting" aria-label="Find a setting"><nav role="tablist" aria-label="Settings sections">${PAGES.map(([k, n]) => `<button type="button" role="tab" data-p="${k}">${n}</button>`).join("")}</nav><div class="body"></div>`, { label: "Settings", onClose: () => { ui = null; } });
  ui.el.querySelector("nav").onclick = (e) => { const b = e.target.closest("[data-p]"); if (!b) return; ui.el.querySelector(".find").value = ""; show(b.dataset.p); };
  ui.el.querySelector(".find").oninput = (e) => find(e.target.value.trim());
  show(); ui.el.querySelector(".round").focus({ preventScroll: true });
}
export { piece };
