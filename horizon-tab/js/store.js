/* ════════════════════════════════════════════════════════════════
   Settings: one live object every module shares, plus where it's kept.

   Three copies, each for a reason:
     localStorage   read instantly, so the first paint is already right
     storage.sync   follows you to your other computers
     storage.local  a safety net for when the other two can't be used

   sync refuses any single item over 8 KB. Everything used to be one item,
   and a refused save was ignored, so somewhere past 25 links every setting
   silently stopped saving. Large lists are now split across several items.
   ════════════════════════════════════════════════════════════════ */
import { safeTemplate, safeImage, within, note } from "./util.js";

/* Firefox's promise-based API is `browser`; Chrome's is `chrome`. Undefined
   when the page is opened as a plain file, which still works, without sync. */
export const ext = globalThis.browser?.runtime?.id ? globalThis.browser : globalThis.chrome?.runtime?.id ? globalThis.chrome : null;

const fav = (d) => `https://www.google.com/s2/favicons?domain=${d}&sz=64`;
/* ── The page is made of pieces ──
   Each one: id, t (what it is), and where it sits. Sideways it's measured from
   the left edge, the middle or the right edge (h: l, c, r); up and down from the
   top, the bottom, or the middle of the window, growing up or down from there
   (v: t, b, u, d). That way a corner stays a corner and the middle stays the
   middle on any screen. Distances are in rem, so they follow "Size of
   everything". Anything else in here (bg, tint, font, s for size, w for width…)
   is that piece's own choice; what's missing follows the rest of the page. */
export const PAGE = [
  { id: "clock", t: "clock", v: "u", y: -5, greet: true, date: true },
  { id: "weather", t: "weather", v: "u", y: -0.2 },
  { id: "search", t: "search", v: "d", y: 1.4 },
  { id: "links", t: "links", v: "d", y: 6.75 },
  { id: "buttons", t: "buttons", h: "r", v: "b", x: 1.25, y: 1.25 },
];
export const DEFAULTS = {
  rev: 0,
  // the page. room: how big the window was, in rem, when it was last arranged
  pieces: PAGE, room: [80, 44], layouts: [],
  // what every piece is made of, unless it has its own
  surface: "glass", tint: null, tintAmount: 40, glass: 50, glassBlur: 22, frost: 5, bend: 60, round: 50, edge: 50, depth: 50, font: "wide",
  shapes: "fill", shadow: "auto",
  // look
  theme: "slate", customBg: "#0d0d0d", customAccent: "#7a8a9a", textMode: "auto", textColor: null, accentMode: "auto", accentColor: "#ff7a59",
  liteGlass: false, contrastMode: "auto", uiScale: 1, motion: "full", ambient: true, rest: 0,
  // how a new tab arrives: the picture, and then the things on it
  enter: "settle", arrive: "rise",
  // your own CSS, for the page and what's on it
  css: "",
  wall: "none", wallBlur: 0, wallDim: 0, rotate: "off",
  // time
  clock24: "auto", clockSeconds: false, userName: "",
  // search
  mode: "web", searchEngine: "google", aiProvider: "perplexity", shopSite: "amazon", vertical: "all", refiners: [], fileExt: "pdf", aiFreeOn: false, resetFilters: false,
  placeholder: "", newTab: false, grabFocus: false, suggest: true, suggestNet: false, history: false,
  hiddenWeb: ["ecosia"], hiddenAI: [], hiddenShop: [], customWeb: [], customAI: [], customShop: [],
  // AI chat
  aiStyle: "plain", customStyles: [], aiMany: false, aiPicks: [], aiWeb: false, aiBridge: false, aiBridgeSubmit: false, onDevice: false,
  // voice
  voice: true, voiceLang: "auto", voiceSend: true, voiceTalk: true, voiceAs: "", voiceEngine: "auto", voiceAI: "none",
  // links
  linksNewTab: false,
  links: [
    { id: "l1", label: "ChatGPT", url: "https://chatgpt.com", image: fav("chatgpt.com") },
    { id: "l2", label: "GitHub", url: "https://github.com", image: fav("github.com") },
    { id: "l3", label: "Calendar", url: "https://calendar.google.com", image: fav("calendar.google.com") },
    { id: "l4", label: "Mail", url: "https://mail.google.com", image: fav("mail.google.com") },
    { id: "l5", label: "Canvas", url: "https://canvas.psu.edu", image: fav("psu.edu") },
    { id: "l6", label: "OpenClaw", url: "https://openclaw.ai", image: fav("openclaw.ai") },
  ],
  // weather
  weatherLat: null, weatherLon: null, weatherPlace: "", weatherCountry: "", weatherFollow: false, weatherUnit: "auto", weatherWind: "auto", skyArt: "color", weatherHide: [],
  // AI Signal (read by the detector's own scripts)
  aiSignal: false, aiSensitivity: "med", aiHideAbove: 0, aiPageDetector: false, aiFullPages: "off", aiMoreEngines: false,
};
const LISTS = ["links", "pieces", "layouts", "customWeb", "customAI", "customShop", "customStyles", "css"];

export const state = structuredClone(DEFAULTS);
/* Settings that belong to an older or newer version are carried along untouched. */
let others = {};

const listeners = new Set();
/* fn(why) runs when settings arrive from another tab, computer or backup file. */
export const onRemoteChange = (fn) => listeners.add(fn);
const announce = (why) => listeners.forEach((fn) => fn(why));

/* ── Reading ── */
const LS = "hzState", CORE = "hz", PART = "hzx";
/* Starting plain: the page as it ships, with nothing of yours touched and
   nothing kept, for when your own won't start (rescue.js offers it). */
export let plain = false; const PLAIN = "hzPlain";
export function leavePlain() { plain = false; try { localStorage.removeItem(PLAIN); } catch { /* blocked */ } }
export function loadInstant() {
  try { if (localStorage.getItem(PLAIN)) { plain = true; Object.assign(state, structuredClone(DEFAULTS), { liteGlass: true, enter: "none", arrive: "none" }); return true; } } catch { /* blocked */ }
  try { const s = JSON.parse(localStorage.getItem(LS)); if (s?.rev) { adopt(s); return true; } } catch { /* first run, or storage is blocked */ }
  return false;
}
async function readSync() {
  const got = await ext.storage.sync.get(null), core = got[CORE];
  if (!core) return null;
  if (core.parts) {
    let json = ""; for (let i = 0; i < core.parts; i++) json += got[PART + i] || "";
    try { Object.assign(core, JSON.parse(json)); } catch { return null; } // still arriving from another device
  }
  return core;
}
/* Picks the newest copy. Returns true if it changed anything. */
export async function loadLatest() {
  if (!ext || plain) return false;
  let best = null;
  try { best = await within(readSync(), 2500); } catch { /* sync off, or asleep */ }
  try { const l = (await within(ext.storage.local.get("hzFull"), 2500)).hzFull; if (l && (!best || (l.rev || 0) > (best.rev || 0))) best = l; } catch { /* no-op */ }
  if (!best) return false;
  const legacy = !best.rev;
  if (legacy ? state.rev : best.rev <= state.rev) return false;
  adopt(legacy ? upgrade(best) : best);
  if (legacy) save(); else cache();
  return true;
}
/* Settings from 1.x, translated. */
function upgrade(o) {
  const n = { ...o };
  if (o.bgText) n.textMode = o.bgText;
  if (o.bgBlur) n.wallBlur = o.bgBlur;
  if (Array.isArray(o.refiners)) n.refiners = o.refiners.map((r) => (r === "pdf" ? "file" : r));
  if (!["web", "ai", "shop"].includes(o.mode)) { // before 1.13 the mode and filter shared one value
    const t = o.searchMode === "ai" ? "ai" : o.searchType;
    n.mode = t === "ai" ? "ai" : "web";
    n.vertical = ["article", "images", "video"].includes(t) ? t : "all";
    n.refiners = t === "reddit" ? ["reddit"] : t === "pdf" ? ["file"] : [];
  }
  n.hiddenWeb = [...(o.hiddenWeb || []), "ecosia"]; // new in 2.0: waiting in settings, not sprung on anyone
  return n;
}
/* Up to 2.0 the page was one fixed column with switches for its parts. Build the
   same page out of pieces. */
const GONE = ["header", "headerText", "clockFont", "clockBack", "showGreeting", "showDate", "showWeather", "showLinks", "linkLabels", "linkSize", "layout"];
function toPieces(o) {
  const old = { header: "clock", showGreeting: true, showDate: true, showWeather: true, showLinks: true, linkLabels: true, linkSize: "m", clockFont: "wide", clockBack: "auto", ...o };
  const P = structuredClone(PAGE), get = (id) => P.find((p) => p.id === id), clock = get("clock"), h = old.header, timed = h === "clock" || h === "both";
  Object.assign(clock, { greet: timed && old.showGreeting, date: old.showDate });
  if (h === "name" || h === "both") Object.assign(clock, { t: "name", time: h === "both" }); else if (h === "text") Object.assign(clock, { t: "text", words: String(old.headerText || "") }); else if (h === "none") clock.on = false;
  for (const k of ["greet", "date"]) if (!clock[k]) delete clock[k];
  const font = { system: "system", rounded: "soft", serif: "book", mono: "mono", din: "din" }[old.clockFont]; if (font) clock.font = font;
  const back = { none: "none", card: "blur" }[old.clockBack]; if (back) clock.bg = back;
  if (!(old.showWeather && timed)) get("weather").on = false;
  const links = get("links"); if (!old.showLinks) links.on = false; if (!old.linkLabels) links.names = false; if (old.linkSize === "s") links.s = 0.85; if (old.linkSize === "l") links.s = 1.25;
  // close the gaps the missing parts would leave
  if (get("weather").on === false) { clock.y = -1.6; get("search").y = 0; links.y = 5.35; }
  if (clock.on === false) { get("search").y = -4; links.y = 1.35; }
  if (old.layout === "top") for (const p of P) if (p.id !== "buttons") p.y = +(p.y - 5).toFixed(2);
  const n = { ...o, pieces: P, surface: "glass" };
  // Until you picked a place, the weather was for State College. Keep it if that's your part of the world.
  if (!Number.isFinite(o.weatherLat) && Intl.DateTimeFormat().resolvedOptions().timeZone === "America/New_York") Object.assign(n, { weatherLat: 40.8, weatherLon: -77.86, weatherPlace: "State College, Pennsylvania", weatherCountry: "US" });
  for (const k of GONE) delete n[k]; return n;
}
function adopt(o) {
  if (!Array.isArray(o.pieces)) o = toPieces(o);
  if (o.textHalo && !o.shadow) o = { ...o, shadow: "soft" }; delete o.textHalo; // up to 3.0 this drew a hard line around words
  const clean = {}; others = {};
  for (const [k, v] of Object.entries(o)) if (k in DEFAULTS) clean[k] = v; else if (k !== "parts") others[k] = v;
  for (const k of Object.keys(DEFAULTS)) state[k] = k in clean && sameKind(clean[k], DEFAULTS[k]) ? clean[k] : structuredClone(DEFAULTS[k]);
  tidy();
}
const sameKind = (v, d) => d === null || v === null || (Array.isArray(d) ? Array.isArray(v) : typeof v === typeof d);

const id = (x, p) => String(x.id || p + Math.random().toString(36).slice(2, 8));
const links = (a) => a.filter((l) => l && l.url).map((l) => ({ id: id(l, "l"), label: String(l.label ?? "").slice(0, 60), url: String(l.url), ...(l.emoji && l.emoji !== "🌐" ? { emoji: String(l.emoji).slice(0, 8) } : {}), image: safeImage(l.image) }));
/* Drop anything the page itself couldn't have produced, so a hand-edited
   backup or a half-synced profile can't put it in a broken state. */
function tidy() {
  const hex = (c, d) => (/^#[0-9a-f]{3,8}$/i.test(c || "") ? c : d);
  const src = (a, p) => a.filter((x) => x && safeTemplate(x.url)).map((x) => ({ id: id(x, p), label: String(x.label || "Custom").slice(0, 40), url: safeTemplate(x.url), mark: String(x.mark || x.label || "?").charAt(0).toUpperCase(), color: hex(x.color, "#4A5160"), ...(p === "ca" ? { mode: x.mode === "search" || x.mode === "run" ? "run" : "fill" } : {}) }));
  state.customWeb = src(state.customWeb, "cw"); state.customAI = src(state.customAI, "ca"); state.customShop = src(state.customShop, "cs");
  state.customStyles = state.customStyles.filter((x) => x?.tpl?.includes("%s")).map((x) => ({ id: id(x, "st"), label: String(x.label || "Custom").slice(0, 30), tpl: String(x.tpl).slice(0, 2000) }));
  state.links = links(state.links);
  state.refiners = [...new Set(state.refiners)].filter((r) => ["exact", "reddit", "academic", "recent", "file"].includes(r));
  state.pieces = pieces(state.pieces); state.layouts = state.layouts.filter((l) => l && Array.isArray(l.pieces)).slice(0, 12).map((l) => ({ name: String(l.name || "Layout").slice(0, 30), room: roomy(l.room), pieces: pieces(l.pieces), ...(l.style && typeof l.style === "object" ? { style: lookOf(l.style) } : {}) }));
  Object.assign(state, { ...lookOf(state), customBg: hex(state.customBg, DEFAULTS.customBg), customAccent: hex(state.customAccent, DEFAULTS.customAccent), accentColor: hex(state.accentColor, DEFAULTS.accentColor), textColor: hex(state.textColor, null), uiScale: near(state.uiScale, 1, 0.8, 1.5) });
  state.room = roomy(state.room);
  if (!["settle", "rise", "focus", "fade", "horizon", "none"].includes(state.enter)) state.enter = "settle"; if (!["rise", "grow", "fade", "none"].includes(state.arrive)) state.arrive = "rise"; if (!["color", "line"].includes(state.skyArt)) state.skyArt = "color"; state.weatherHide = state.weatherHide.filter((x) => ["hours", "week", "details", "sun"].includes(x));
  state.css = state.css.slice(0, 20000); state.placeholder = state.placeholder.slice(0, 60);
  state.fileExt = String(state.fileExt || "pdf").toLowerCase().replace(/[^a-z0-9]/g, "").slice(0, 6) || "pdf";
  if (!["all", "article", "images", "video"].includes(state.vertical)) state.vertical = "all";
  if (!["web", "ai", "shop"].includes(state.mode)) state.mode = "web";
}

const roomy = (r) => (Array.isArray(r) && r[0] > 20 && r[1] > 12 && r[0] < 1000 && r[1] < 1000 ? [+r[0], +r[1]] : [80, 44]);
const near = (v, d, lo, hi) => (Number.isFinite(+v) && v !== null && v !== "" ? Math.min(hi, Math.max(lo, +v)) : d);
const MADE_OF = ["none", "line", "blur", "glass", "solid"], SHAPES = ["fill", "line"], SHADES = ["auto", "off", "soft", "strong"], fontKey = (f) => (typeof f === "string" && f.length < 90 && /^(?:[a-z]+|any:.+|file:\w+)$/.test(f) ? f : null);
/* What everything is made of: the page's own answer, or a saved layout's. */
function lookOf(o) {
  const out = {}; for (const k of ["tintAmount", "glass", "glassBlur", "frost", "bend", "round", "edge", "depth"]) if (k in o) out[k] = near(o[k], DEFAULTS[k], 0, 100);
  if ("surface" in o) out.surface = MADE_OF.includes(o.surface) ? o.surface : DEFAULTS.surface; if ("shapes" in o) out.shapes = SHAPES.includes(o.shapes) ? o.shapes : DEFAULTS.shapes; if ("shadow" in o) out.shadow = SHADES.includes(o.shadow) ? o.shadow : DEFAULTS.shadow; if ("tint" in o) out.tint = /^#[0-9a-f]{6}$/i.test(o.tint) ? o.tint : null; if ("font" in o) out.font = fontKey(o.font) || DEFAULTS.font; return out;
}
/* One of each id, sane numbers, and only things a piece can have. */
const NUMBERS = { s: [0.4, 5], w: [4, 120], tall: [4, 80], glass: [0, 100], blur: [0, 60], bend: [0, 100], round: [0, 100], tintAmount: [0, 100], weight: [100, 900], edge: [0, 100], depth: [0, 100], op: [15, 100], milk: [0, 100], gap: [0, 4] };
const ONE_OF = { bg: MADE_OF, shapes: SHAPES, shadow: SHADES, align: ["left", "center", "right"] };
export function pieces(list) {
  const seen = new Set(), out = [];
  for (const p of list) {
    if (!p || typeof p !== "object" || !/^[a-z]{2,12}$/.test(p.t) || !/^[a-z][a-z0-9-]{1,30}$/.test(p.id) || seen.has(p.id)) continue; seen.add(p.id);
    const q = { ...p, x: near(p.x, 0, -300, 300), y: near(p.y, 0, -300, 300) };
    if (!/^[lcr]$/.test(q.h)) delete q.h; if (!/^[tbud]$/.test(q.v)) q.v = "d"; if (!q.x) delete q.x; if (q.on !== false) delete q.on;
    for (const k in NUMBERS) if (k in q) { q[k] = near(q[k], null, ...NUMBERS[k]); if (q[k] === null) delete q[k]; }
    for (const k of ["tint", "ink"]) if (k in q && !/^#[0-9a-f]{6}$/i.test(q[k])) delete q[k];
    if (q.half === false) q.half = "off"; // it was a switch until 3.0
    for (const k in ONE_OF) if (k in q && !ONE_OF[k].includes(q[k])) delete q[k]; if ("font" in q && !fontKey(q.font)) delete q.font;
    if (q.links) q.links = links([].concat(q.links)); if (q.cities) q.cities = [].concat(q.cities).filter((c) => c?.name && typeof c.zone === "string").slice(0, 24).map((c) => ({ name: String(c.name).slice(0, 60), zone: c.zone.slice(0, 60) })); if (q.hide) q.hide = [].concat(q.hide).filter((x) => /^[a-z]{2,12}$/.test(x));
    for (const k in q) if (typeof q[k] === "string") q[k] = q[k].slice(0, k === "words" ? 2000 : 90); else if (q[k] && typeof q[k] === "object" && !["links", "cities", "hide"].includes(k)) delete q[k];
    out.push(q);
  }
  return out;
}

/* ── Writing ── */
const snapshot = () => ({ ...others, ...state });
const bytes = (s) => new TextEncoder().encode(s).length;
const cache = () => { try { localStorage.setItem(LS, JSON.stringify(state)); if (state.grabFocus) localStorage.setItem("hzGrab", "1"); else localStorage.removeItem("hzGrab"); } catch { /* full or blocked */ } };
let timer = 0, dirty = false;
/* Call after any change. Rapid changes (typing, dragging a slider) become one
   write, because sync allows 120 a minute. */
export function save() {
  if (plain) return; state.rev = Date.now(); dirty = true; cache();
  clearTimeout(timer); timer = setTimeout(flush, 700);
}
export async function flush() {
  clearTimeout(timer); if (!dirty || !ext || plain) return; if (!ext.runtime?.id) return; dirty = false; // updated or reloaded under this tab: the next one takes over
  const all = snapshot();
  try { const last = (await ext.storage.local.get("hzFull")).hzFull; if (last?.rev && new Date(last.rev).toDateString() !== new Date().toDateString()) file({ t: last.rev, why: "", s: last }); } catch { /* it's a nicety */ }
  ext.storage.local.set({ hzFull: all }).catch(() => {});
  const items = {}; let parts = 0;
  if (bytes(JSON.stringify(all)) < 7600) items[CORE] = all;
  else {
    const big = {}; for (const k of LISTS) { big[k] = all[k]; delete all[k]; }
    // Split on characters, budgeting for the worst case of escaping and 3-byte text.
    const json = JSON.stringify(big); let i = 0;
    while (i < json.length) { let n = 7000; while (bytes(JSON.stringify(json.slice(i, i + n))) > 7900) n = Math.floor(n * 0.7); items[PART + parts++] = json.slice(i, i + n); i += n; }
    items[CORE] = { ...all, parts };
  }
  try {
    await ext.storage.sync.set(items);
    const stale = []; for (let i = parts; i < parts + 12; i++) stale.push(PART + i);
    ext.storage.sync.remove(stale).catch(() => {});
  } catch (e) { console.warn("[Horizon] Couldn't sync settings; they're saved on this computer.", e?.message || e); }
}
addEventListener("pagehide", flush);
document.addEventListener("visibilitychange", () => document.hidden && flush());

/* Another tab or computer changed something: pick it up without a reload. */
ext?.storage?.onChanged?.addListener((ch, area) => {
  const next = area === "sync" ? ch[CORE]?.newValue?.rev : area === "local" ? ch.hzFull?.newValue?.rev : 0;
  if (next > state.rev) loadLatest().then((did) => did && announce("sync"));
});

/* ── Backup file ── */
export function exportJSON() { const s = snapshot(); return JSON.stringify({ app: "horizon", version: 2, saved: new Date().toISOString(), settings: s }, null, 2); }
export function importJSON(text) {
  const o = JSON.parse(text), s = o?.settings;
  if (o?.app !== "horizon" || !s || typeof s !== "object") throw new Error("That file isn't a Horizon backup.");
  if (plain) leavePlain(); else before("restoring a backup"); adopt(s); save(); announce("import");
}
export function resetAll() { if (plain) leavePlain(); else before("starting over"); others = {}; for (const k of Object.keys(DEFAULTS)) state[k] = structuredClone(DEFAULTS[k]); save(); announce("reset"); }

/* ── Ways back ── a copy of everything from before each big change, and from the
   end of each day you changed something. The last dozen, on this computer only. */
const PAST = "hzPast"; let filing = Promise.resolve();
const file = (p) => (filing = filing.then(async () => { const list = await pasts(), plain = (s) => JSON.stringify({ ...s, rev: 0 }); if (list[0] && plain(list[0].s) === plain(p.s)) return; list.unshift(p); await ext.storage.local.set({ [PAST]: list.slice(0, 12) }); }).catch(() => {}));
export async function pasts() { try { const l = (await ext.storage.local.get(PAST))[PAST]; return Array.isArray(l) ? l.filter((p) => p?.s && p.t) : []; } catch { return []; } }
/* Call it before the change. why: what you're about to do, in a few words. */
export function before(why) { if (ext && state.rev) file({ t: Date.now(), why, s: structuredClone(snapshot()) }); }
export async function goBack(i) { await filing; const p = (await pasts())[i]; if (!p) return false; if (plain) leavePlain(); else before("going back"); adopt(structuredClone(p.s)); save(); announce("back"); return true; }

/* ── Pictures live in IndexedDB as files, not text ──
   The old way kept one picture as base64 text squeezed under 500 KB. */
function shelf(name, store) {
  let dbp; const db = () => (dbp ||= new Promise((ok, no) => { const r = indexedDB.open(name, 1); r.onupgradeneeded = () => r.result.createObjectStore(store, { keyPath: "id" }); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); }));
  const tx = async (mode, fn) => { const d = await db(); return new Promise((ok, no) => { const t = d.transaction(store, mode), q = fn(t.objectStore(store)); t.oncomplete = () => ok(q?.result); t.onerror = t.onabort = () => no(t.error); }); };
  /* boot.js asks for the first two things a new tab needs before any of this is loaded. */
  const early = async (id) => { const e = globalThis.hzEarly?.[id]; if (e) { delete globalThis.hzEarly[id]; const r = await e; if (r) return r; } return tx("readonly", (s) => s.get(id)); };
  return { get: (id) => within(early(id), 4000, "pictures aren't answering"), put: (w) => tx("readwrite", (s) => s.put(w)), del: (id) => tx("readwrite", (s) => s.delete(id)), all: () => tx("readonly", (s) => s.getAll()), ids: () => tx("readonly", (s) => s.getAllKeys()) };
}
export const walls = shelf("horizon", "walls");
/* Finished glass, kept from one tab to the next (js/glass.js). Losing it only means making it again. */
export const scenes = shelf("horizon-glass", "scenes");
