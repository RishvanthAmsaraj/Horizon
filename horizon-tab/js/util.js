/* Small helpers shared by every part of the page. */
export const $ = (id) => document.getElementById(id);
export const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

/* Only web addresses come back from here. A javascript: or data: link typed by
   hand, synced, or restored from a backup file becomes "#". */
export function safeHref(u) {
  const raw = String(u || "").trim();
  try { const p = new URL(raw); if (/^https?:$/.test(p.protocol)) return p.href; } catch { /* not a full address */ }
  try { const p = new URL("https://" + raw.replace(/^\/+/, "")); if (p.hostname.includes(".") || p.hostname === "localhost") return p.href; } catch { /* not an address at all */ }
  return "#";
}
/* Search templates must be web addresses with a %s where the words go. */
export const safeTemplate = (u) => { const raw = String(u || "").trim(); return /^https?:\/\//i.test(raw) && raw.includes("%s") ? raw : null; };
export const safeImage = (u) => (/^(?:https?:\/\/|data:image\/(?:png|jpeg|webp|gif|svg\+xml|x-icon);)/i.test(String(u || "").trim()) ? String(u).trim() : "");

/* ── When something goes wrong ── The last twenty problems, with the time, on
   this computer only. Settings, Backup can copy them for a bug report. */
export function note(where, e) {
  console.warn("[Horizon]", where, e);
  try { const l = JSON.parse(localStorage.getItem("hzTrouble") || "[]"), what = String(e?.stack || e?.message || e).slice(0, 600); if (l[0]?.where === where && l[0].what === what) { l[0].t = Date.now(); l[0].n = (l[0].n || 1) + 1; } else l.unshift({ t: Date.now(), where, what }); localStorage.setItem("hzTrouble", JSON.stringify(l.slice(0, 20))); } catch { /* full or blocked */ }
}
/* Storage is supposed to answer in milliseconds. Now and then a browser's
   doesn't answer at all, and the page shouldn't wait for it forever. */
export const within = (p, ms, why = "no answer") => { let t; return Promise.race([p, new Promise((_, no) => { t = setTimeout(() => no(new Error(why)), ms); })]).finally(() => clearTimeout(t)); };

/* ── Calm ── While the page arrives, nothing else may take the computer's time, or
   the arriving stutters. Whatever can wait does `await calm` first. */
let settleDown; export const calm = new Promise((ok) => (settleDown = ok)); export const calmNow = () => { calm.now = true; settleDown(); };

/* Put the cursor somewhere without that counting as "the person went there",
   so returning to the search box doesn't pop its options open. */
export function focusQuietly(e) { focusQuietly.on = true; e?.focus?.({ preventScroll: true }); focusQuietly.on = false; }
/* A stylesheet that isn't needed until something is opened. */
const sheets = new Map();
export const sheet = (name) => { if (!sheets.has(name)) sheets.set(name, new Promise((ok) => { const l = document.createElement("link"); l.rel = "stylesheet"; l.href = name; l.onload = l.onerror = ok; document.head.append(l); })); return sheets.get(name); };
export const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
export const debounce = (fn, ms) => { let t; return (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); }; };
/* Many slider events, one repaint. */
export const perFrame = (fn) => { let f = 0, last; return (...a) => { last = a; f ||= requestAnimationFrame(() => { f = 0; fn(...last); }); }; };
export const reducedMotion = () => document.documentElement.dataset.motion === "off" || matchMedia("(prefers-reduced-motion: reduce)").matches;

/* ── Interface icons: one stroke style, drawn for this page ── */
const S = (d, extra = "") => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"${extra}>${d}</svg>`;
export const ICON = {
  search: S('<circle cx="11" cy="11" r="6.5"/><path d="M20 20l-4.2-4.2"/>'),
  mic: S('<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5.5 11.5a6.5 6.5 0 0 0 13 0M12 18v3"/>'),
  hand: S('<path d="M7.500 12.500V6.700a1.500 1.500 0 0 1 3 0v4M10.500 10.500V5.200a1.500 1.500 0 0 1 3 0v5.300M13.500 10.500V6.700a1.500 1.500 0 0 1 3 0v6.800a6.500 6.500 0 0 1-6.500 6.500c-2.600 0-3.900-1.300-5-3.300l-1.700-3.100a1.500 1.500 0 0 1 2.600-1.500l1.600 2.400"/>'),
  text: S('<path d="M5 7.500V5h14v2.500M12 5v14M9.500 19h5"/>'),
  sound: S('<path d="M4 9.500v5h3.200l4.300 3.700V5.800L7.200 9.500zM15 9.200a4 4 0 0 1 0 5.600M17.600 6.600a7.600 7.600 0 0 1 0 10.800"/>'),
  mute: S('<path d="M4 9.500v5h3.200l4.300 3.700V5.800L7.200 9.500zM15.500 9.700l4.600 4.600M20.100 9.700l-4.600 4.600"/>'),
  calendar: S('<rect x="4" y="5.500" width="16" height="14.500" rx="2.500"/><path d="M4 10h16M8.500 3.500v3.500M15.500 3.500v3.500M8 13.500h.01M12 13.500h.01M16 13.500h.01M8 16.800h.01M12 16.800h.01"/>'),
  link: S('<rect x="4" y="4" width="6.500" height="6.500" rx="1.800"/><rect x="13.500" y="4" width="6.500" height="6.500" rx="1.800"/><rect x="4" y="13.500" width="6.500" height="6.500" rx="1.800"/><rect x="13.500" y="13.500" width="6.500" height="6.500" rx="1.800"/>'),
  sun: S('<circle cx="12" cy="12" r="4.200"/><path d="M12 2.500v2M12 19.500v2M5.300 5.300l1.400 1.400M17.300 17.300l1.400 1.400M2.500 12h2M19.500 12h2M5.300 18.700l1.400-1.400M17.300 6.700l1.400-1.400"/>'),
  move: S('<path d="M12 3v18M3 12h18M12 3l-2.600 2.600M12 3l2.600 2.600M12 21l-2.600-2.600M12 21l2.600-2.600M3 12l2.600-2.600M3 12l2.600 2.600M21 12l-2.600-2.600M21 12l-2.600 2.600"/>'),
  look: S('<path d="M12 3.500c3.600 4 6 7 6 10.300a6 6 0 0 1-12 0C6 10.500 8.400 7.500 12 3.500z"/><path d="M9.200 14.200a2.900 2.900 0 0 0 2.300 2.700"/>'),
  layout: S('<rect x="3.500" y="4.500" width="17" height="15" rx="2.500"/><path d="M3.500 9.500h17M9.500 9.500v10"/>'),
  undo: S('<path d="M8.500 5L4.500 9l4 4M5 9h9a5 5 0 0 1 0 10h-3"/>'),
  redo: S('<path d="M15.500 5l4 4-4 4M19 9h-9a5 5 0 0 0 0 10h3"/>'),
  eye: S('<path d="M2.500 12S6 5.500 12 5.500 21.500 12 21.500 12 18 18.500 12 18.500 2.500 12 2.500 12z"/><circle cx="12" cy="12" r="2.800"/>'),
  dots: S('<path d="M5.500 12h.01M12 12h.01M18.500 12h.01" stroke-width="3"/>'),
  timer: S('<circle cx="12" cy="13.500" r="7"/><path d="M12 9.800v3.700l2.300 1.500M9.500 3h5M12 3v3.500"/>'),
  flag: S('<path d="M6 21V4M6 5c4-2.500 7 2 12-.500v9c-5 2.500-8-2-12 .500"/>'),
  todo: S('<path d="M4 6.500l1.500 1.500L8 5.500M4 12.500L5.500 14 8 11.500M4 18.500L5.500 20 8 17.500M11.500 7H20M11.500 13H20M11.500 19H20"/>'),
  wave: S('<path d="M3 12h1.5M7.5 8v8M11 5v14M14.5 8.5v7M18 10.5v3M20.5 12H21"/>'),
  chevron: S('<path d="M6 9.5l6 6 6-6"/>'),
  send: S('<path d="M12 19V5M6 11l6-6 6 6"/>'),
  close: S('<path d="M6 6l12 12M18 6L6 18"/>'),
  check: S('<path d="M5 12.5l4.5 4.5L19 7.5"/>'),
  plus: S('<path d="M12 5v14M5 12h14"/>'),
  pencil: S('<path d="M4 20l1-4L16.5 4.5a2.1 2.1 0 0 1 3 3L8 19l-4 1z"/>'),
  trash: S('<path d="M5 7h14M10 11v6M14 11v6M7 7l.8 12.2a1 1 0 0 0 1 .8h6.4a1 1 0 0 0 1-.8L17 7M9.5 7V4.5h5V7"/>'),
  gear: S('<path d="M4 7h9M17 7h3M4 17h3M11 17h9"/><circle cx="15" cy="7" r="2.2"/><circle cx="9" cy="17" r="2.2"/>'),
  image: S('<rect x="3.5" y="5" width="17" height="14" rx="2.5"/><circle cx="9" cy="10" r="1.6"/><path d="M4 17l5-4 3.5 2.8L16 12l4.5 4"/>'),
  clock: S('<circle cx="12" cy="12" r="8"/><path d="M12 7.5V12l3 2"/>'),
  globe: S('<circle cx="12" cy="12" r="8.2"/><path d="M4 12h16M12 3.8c2.5 2.6 3.6 5.3 3.6 8.2s-1.1 5.6-3.6 8.2c-2.5-2.6-3.6-5.3-3.6-8.2S9.500 6.400 12 3.800z"/>'),
  spark: S('<path d="M12 4l1.7 5.1L19 11l-5.300 1.900L12 18l-1.700-5.100L5 11l5.300-1.900L12 4zM19 16.500v3M17.500 18h3"/>'),
  bag: S('<path d="M6 8.500h12l-.900 10.700a1 1 0 0 1-1 .800H7.900a1 1 0 0 1-1-.800L6 8.500zM9 8.500V7a3 3 0 0 1 6 0v1.500"/>'),
  copy: S('<rect x="8.500" y="8.500" width="11" height="11" rx="2.200"/><path d="M15.500 8.500V6.200A1.700 1.700 0 0 0 13.800 4.500H6.200A1.700 1.700 0 0 0 4.500 6.200v7.600a1.700 1.700 0 0 0 1.700 1.700h2.300"/>'),
  open: S('<path d="M14 5h5v5M19 5l-8 8M18 14v3.500a1.500 1.500 0 0 1-1.500 1.500h-10A1.500 1.500 0 0 1 5 17.500v-10A1.500 1.500 0 0 1 6.500 6H10"/>'),
  calc: S('<rect x="5" y="3.500" width="14" height="17" rx="2.500"/><path d="M8.500 7.500h7M8.500 12h.01M12 12h.01M15.500 12h.01M8.500 16h.01M12 16h.01M15.500 16h.01"/>'),
  note: S('<path d="M6 4.500h12a1 1 0 0 1 1 1V15l-4.500 4.500H6a1 1 0 0 1-1-1v-13a1 1 0 0 1 1-1zM19 15h-3.500a1 1 0 0 0-1 1v3.500M8.500 9h7M8.500 12.500h4"/>'),
  scan: S('<path d="M4.500 8.500V6a1.500 1.500 0 0 1 1.500-1.500h2.500M15.500 4.500H18A1.500 1.500 0 0 1 19.500 6v2.500M19.500 15.500V18a1.500 1.500 0 0 1-1.500 1.500h-2.500M8.500 19.500H6A1.500 1.500 0 0 1 4.500 18v-2.500M8 10h8M8 14h5"/>'),
};
