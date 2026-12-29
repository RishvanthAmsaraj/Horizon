/* Ready-made arrangements, and your own saved ones. A layout only says where
   things go and how big they are. What's in them (your links, your words, your
   notes) stays yours. */
import { state, pieces as clean, PAGE } from "./store.js";
import { esc, ICON } from "./util.js";
import { spot } from "./pieces.js";

export const STYLE = ["surface", "tint", "tintAmount", "glass", "glassBlur", "frost", "bend", "round", "edge", "depth", "shapes", "shadow", "font"];
const at = (t, h, v, x, y, o = {}) => ({ id: t, t, h, v, x, y, ...o });
/* What a layout may decide about a piece; the rest is left as you had it. */
const PLACE = ["h", "v", "x", "y", "s", "w", "tall", "face", "greet", "date", "time", "letters", "font", "weight", "align", "bg", "upright", "names", "across", "days", "hours", "more", "range", "text", "half", "over", "caps", "milk"];
/* …and what's yours, which no layout ever carries. Put on an old one and the
   links you've added since are still there. */
const YOURS = new Set(["links", "words", "title", "cities", "to", "at", "zone", "place", "work", "pause", "chime", "on"]);
export const READY = [
  { name: "Centered", about: "The clock, then search, then links", pieces: PAGE },
  { name: "Living room", about: "Glass numbers on top, links along the bottom", pieces: [
    at("clock", "c", "t", 0, 4.2, { font: "tall", s: 1.55, letters: "glass", date: true, half: "off" }), at("search", "c", "d", 0, 1.2, { w: 38 }), at("links", "c", "b", 0, 2.2, { s: 1.32, w: 60 }), at("weather", "l", "t", 2, 1.75, { text: false }), at("buttons", "r", "t", 2, 1.6)] },
  { name: "Just search", about: "A name and a box. Nothing else", pieces: [at(NAMED(), "c", "u", 0, -3.2), at("search", "c", "u", 0, 1.8), at("buttons", "r", "b", 1.25, 1.25)] },
  { name: "Corner", about: "Big time in the corner, picture in the middle", pieces: [
    at("clock", "l", "b", 2.5, 2.25, { s: 1.35, greet: true, date: true }), at("search", "c", "t", 0, 2.2, { w: 44 }), at("weather", "r", "t", 2, 2.65), at("links", "r", "b", 2, 6.2, { w: 20 }), at("buttons", "r", "b", 2, 1.75)] },
  { name: "Side by side", about: "Time and weather on the left, search on the right", pieces: [
    at("clock", "l", "u", 4.5, 1.2, { face: "stack", s: 1.7, weight: 420, date: false }), at("date", "l", "d", 4.8, 2.4, { s: 1.3 }), at("weather", "l", "d", 4.6, 6), at("search", "r", "u", 4.5, -1.6, { w: 37.5 }), at("links", "r", "d", 4.5, 0.6, { w: 37.5 }), at("buttons", "r", "b", 1.25, 1.25)] },
  { name: "Dashboard", about: "Search in the middle, everything else around it", pieces: [
    at("clock", "c", "t", 0, 3.4, { greet: true, date: true }), at("search", "c", "u", 0, -1.4, { w: 37 }), at("links", "c", "d", 0, 0.6, { w: 37 }), at("forecast", "l", "t", 1.75, 1.75, { days: 6, more: false, w: 21 }), at("calendar", "l", "b", 1.75, 1.75), at("todo", "r", "t", 1.75, 1.75, { w: 18, tall: 17 }), at("note", "r", "b", 1.75, 6, { w: 18, tall: 11 }), at("buttons", "r", "b", 1.75, 1.75)] },
];
function NAMED() {
  // #store
  //| return "clock";
  // #full
  return "name";
  // #end
}

/* Whole looks in one press. They change what everything is made of, never where
   it is. A piece with a look of its own keeps it. */
export const LOOKS = [
  { name: "Liquid glass", surface: "glass", glass: 50, frost: 5, bend: 60, round: 50, edge: 50, depth: 50, shapes: "fill", font: "wide" },
  { name: "Frosted", surface: "blur", glassBlur: 32, glass: 46, round: 50, edge: 42, depth: 40, shapes: "fill", font: "soft" },
  { name: "Outlines", surface: "line", round: 50, edge: 60, depth: 0, shapes: "line", font: "wide" },
  { name: "Horizon 1", surface: "blur", glassBlur: 14, glass: 64, round: 50, edge: 62, depth: 12, shapes: "line", font: "first" },
  { name: "Crystal", surface: "glass", glass: 6, frost: 1, bend: 92, round: 50, edge: 84, depth: 34, shapes: "line", font: "tall" },
  { name: "Solid", surface: "solid", glass: 90, round: 34, edge: 20, depth: 62, shapes: "fill", font: "soft" },
];
export const wears = (l) => Object.keys(l).every((k) => k === "name" || state[k] === l[k]);
/* Put a layout on, keeping what's inside each piece. */
export function wear({ pieces, style, room }) {
  const had = new Map(state.pieces.map((p) => [p.id, p])), out = [];
  for (const w of structuredClone(pieces)) {
    const old = had.get(w.id) || state.pieces.find((p) => p.t === w.t && !out.some((o) => o.id === p.id) && !pieces.some((x) => x.id === p.id)); if (old) had.delete(old.id);
    const p = { ...(old || {}), ...w, id: old?.id || w.id }; delete p.on; if (old && old.t === p.t) for (const k of PLACE) if (!(k in w)) delete p[k]; out.push(p);
  }
  for (const p of had.values()) out.push({ ...p, on: false });
  state.pieces = clean(out); state.room = room || [90, 50]; if (style) Object.assign(state, structuredClone(style));
}
/* A little map of it. Sizes are typical ones, in rem. */
const SIZE = { clock: [21, 9.5], greeting: [12, 1.6], date: [12, 1.6], name: [24, 6], text: [24, 6], weather: [12, 2.75], search: [42.5, 3.75], links: [36, 7], buttons: [11, 3.1], forecast: [20, 21], note: [20, 15], todo: [20, 16], calendar: [19, 19], world: [16, 11], countdown: [12, 7], timer: [14, 11] };
export function map({ pieces, room }) {
  const W = Math.max(90, room?.[0] || 90), H = Math.max(50, Math.min(room?.[1] || 50.6, W * 0.62)), k = 144 / W; const box = (p) => { const [w0, h0] = SIZE[p.t] || [16, 8], s = p.s || 1, w = (p.w || w0) * s * (p.t === "links" && p.w < 24 ? 1 : 1), h = (p.tall || (p.face === "stack" ? 11 : p.t === "links" && p.w < 24 ? 13 : h0)) * s; return spot(p, p.t === "links" && p.w > 40 ? w0 * s : w, h, W, H, 1); };
  return `<svg viewBox="0 0 144 ${(H * k).toFixed(0)}" aria-hidden="true">${pieces.filter((p) => p.on !== false).map((p) => { const b = box(p), x = b.left * k, y = b.top * k, w = (b.right - b.left) * k, h = (b.bottom - b.top) * k, bare = ["clock", "greeting", "date", "name", "text"].includes(p.t); return bare && p.t === "clock" ? `<text x="${p.h === "l" ? x : p.h === "r" ? x + w : x + w / 2}" y="${y + h * 0.72}" font-size="${h * 0.62}" text-anchor="${p.h === "l" ? "start" : p.h === "r" ? "end" : "middle"}">10:48</text>` : `<rect x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${w.toFixed(1)}" height="${h.toFixed(1)}" rx="${Math.min(h / 2, 4).toFixed(1)}"${bare ? ' class="b"' : ""}/>`; }).join("")}</svg>`;
}
const same = (l) => { const on = (list) => JSON.stringify(list.filter((p) => p.on !== false).map((p) => [p.id, p.h || "c", p.v, Math.round((p.x || 0) * 4), Math.round((p.y || 0) * 4)]).sort()); return on(l.pieces) === on(state.pieces); };
export const list = () => `<div class="maps">${READY.map((l, i) => `<button type="button" data-ready="${i}" aria-pressed="${same(l)}" title="${esc(l.about)}">${map(l)}<span>${l.name}</span></button>`).join("")}${state.layouts.map((l, i) => `<div><button type="button" data-mine="${i}" aria-pressed="${same(l)}">${map(l)}<span>${esc(l.name)}</span></button><button type="button" class="x" data-drop="${i}" aria-label="Remove ${esc(l.name)}">${ICON.close}</button></div>`).join("")}</div><form class="rowline keep"><input class="field" name="n" placeholder="Name this one to keep it" maxlength="30" aria-label="Name for this layout"><button class="btn">Save</button></form>`;
export function keep(name) { const l = { name, room: [...state.room], pieces: state.pieces.filter((p) => p.on !== false).map((p) => Object.fromEntries(Object.entries(structuredClone(p)).filter(([k]) => !YOURS.has(k)))), style: Object.fromEntries(STYLE.map((k) => [k, state[k]])) }, i = state.layouts.findIndex((x) => x.name.toLowerCase() === name.toLowerCase()); if (i >= 0) state.layouts[i] = l; else state.layouts.push(l); }
