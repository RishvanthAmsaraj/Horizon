/* ════════════════════════════════════════════════════════════════
   Arranging the page.

   A see-through layer goes over the page with one frame per piece. Drag a frame
   to move it: it snaps to the middle, the margins, the other pieces and the
   spacing you've already used (hold Alt to place it freely). Drag its corner to
   resize. Click it and a card opens beside it with everything about that piece:
   what it shows, what it's made of, its letters.

   Keys: Tab goes from piece to piece, arrows move (Shift for bigger steps), + and
   - resize, Enter opens the card, Delete hides, Ctrl+Z undoes, Esc finishes.
   ════════════════════════════════════════════════════════════════ */
import { state, save, before } from "./store.js";
import { $, esc, ICON, clamp } from "./util.js";
import { KINDS, piece, elOf, shown, rectOf, allRects, layout, adapt, looks, redress, renderPieces, glide, still, EASE, fit, flow, rem, dressPanel } from "./pieces.js";
import { tie, put, ripple, freeSpot, snap, overlap } from "./places.js";
import { toast, closeBubble } from "./search.js";
import { panel, beside, closeButton, shut, isUp } from "./panel.js";
import { mount } from "./controls.js";
import { ABOUT, piecesOwn, surface, lettering } from "./options.js";
import * as layouts from "./layouts.js";
import { paintTheme } from "./look.js";
import { use, openSettings } from "../tab.js";

const root = document.documentElement, REACH = 64;
let studio = null, bar = null, card = null, picked = null, tab = "own", past = [], ahead = [];
const isBare = (p) => KINDS[p.t]?.bare, nameOf = (p) => p.title || p.place || (p.t === "text" && p.words?.slice(0, 24)) || KINDS[p.t]?.name || p.t;

/* ── Undo ── a copy of the page before each change. Sliding a slider is one change. */
const copy = () => JSON.stringify({ pieces: state.pieces, room: state.room, style: Object.fromEntries(layouts.STYLE.map((k) => [k, state[k]])) });
let was = "", lastKind = "", lastAt = 0;
function mark(kind = "") { const now = copy(); if (now === was) return; if (!(kind && kind === lastKind && Date.now() - lastAt < 900)) { past.push(was); if (past.length > 60) past.shift(); ahead = []; } was = now; lastKind = kind; lastAt = Date.now(); buttons(); }
async function go(from, to) { if (!from.length) return; to.push(copy()); const s = JSON.parse(from.pop()); await glide(async () => { Object.assign(state, { pieces: s.pieces, room: s.room }, s.style); await all(); }); was = copy(); save(); frames(); if (picked && !shown().some((p) => p.id === picked)) pick(null); else if (card) openCard(false); buttons(); }
export const undo = () => go(past, ahead), redo = () => go(ahead, past);
const buttons = () => { if (!bar) return; bar.querySelector('[data-b="undo"]').disabled = !past.length; bar.querySelector('[data-b="redo"]').disabled = !ahead.length; };

/* Where everything is, with room for the pane words may need behind them. */
const visible = () => new Map([...allRects()].map(([i, r]) => { const p = piece(i), k = isBare(p) ? rem() * fit * (p.s || 1) : 0; return [i, { left: r.left - k * 2.1, top: r.top - k * 1.1, right: r.right + k * 2.1, bottom: r.bottom + k * 1.1 }]; }));

/* ── Changing things ── */
async function all(o) { paintTheme(); await renderPieces(); layout({ hold: !!studio && !o?.fresh }); adapt(o); }
const shift = (id, dy) => { const p = piece(id), d = dy / rem() / fit; p.y = Math.round(((p.y || 0) + (p.v === "t" || p.v === "d" || p.v === "u" ? d : -d)) * 1000) / 1000; };
/* Change one piece. If it ends up taller or shorter, or comes or goes, its
   neighbours keep their distance. */
export async function change(id, fn, { live = false, kind = "" } = {}) {
  const before = allRects(), a = before.get(id); fn(); await renderPieces(); layout({ hold: !!studio }); const b = shown().some((p) => p.id === id) ? rectOf(id) : null;
  if (!flow && (a || b) && (!a || !b || Math.abs(b.bottom - b.top - (a.bottom - a.top)) > 1)) { const others = new Map([...before].filter(([i]) => i !== id)); for (const [i, dy] of ripple(id, a, b, others, REACH * fit)) shift(i, dy); layout({ hold: !!studio }); }
  adapt({ live }); if (studio) frames(); if (!live) { save(); if (studio) mark(kind); } else if (studio) { was = was || copy(); }
}
/* Fix every piece to whichever edges it now belongs to. Nothing moves on screen. */
function settle() {
  if (flow) return; const r = rem(), W = innerWidth / fit, H = innerHeight / fit, at = new Map([...allRects()].map(([i, q]) => [i, { left: q.left / fit, top: q.top / fit, right: q.right / fit, bottom: q.bottom / fit }])), ties = tie(at, W, H, r);
  for (const [i, q] of at) { const p = piece(i); Object.assign(p, ties.get(i)); put(p, q, W, H, r); } state.room = [+(W / r).toFixed(2), +(H / r).toFixed(2)];
}
export async function hide(id, { quiet = false } = {}) { const p = piece(id); if (!p) return; const n = nameOf(p); if (studio) pick(null); await glide(() => change(id, () => (p.on = false)), 420); if (p.t === "buttons") toast("Right-click the page whenever you need settings.", 4600); else if (!studio && !quiet) toast(`${n} hidden. Bring it back in Settings, Page.`, 4200); }
export const resize = (id, by) => glide(() => change(id, () => { const p = piece(id); p.s = clamp(Math.round((p.s || 1) * by * 100) / 100, 0.45, 4.5); if (p.s === 1) delete p.s; }), 420);
export const show = (id) => glide(() => change(id, () => delete piece(id).on), 420);
export async function bring(t, { fresh = false } = {}) {
  await import("./cards.js"); let p = !fresh && state.pieces.find((x) => x.t === t && x.on === false); const k = KINDS[t];
  if (p) await glide(() => change(p.id, () => delete p.on), 420);
  else {
    p = { id: state.pieces.some((x) => x.id === t) ? `${t}-${Date.now().toString(36)}` : t, t, v: "d", y: 0, ...(k.fresh?.() || {}) }; const others = visible(); state.pieces.push(p); await renderPieces(); layout({ hold: !!studio }); const e = elOf(p.id), w = e.offsetWidth * fit, h = e.offsetHeight * fit;
    put(p, freeSpot(w, h, others, innerWidth, innerHeight - (studio ? 80 : 0)), innerWidth, innerHeight, rem() * fit); layout({ hold: !!studio }); settle(); layout({ hold: !!studio }); adapt(); if (!still()) e.animate([{ opacity: 0, transform: "scale(.9)" }, { opacity: 1, transform: "none" }], { duration: 380, easing: EASE.go }); save();
  }
  const s = rectOf(p.id); if (!flow && (s.left < 0 || s.top < 0 || s.right > innerWidth + 1 || s.bottom > innerHeight + 1)) { const o = visible(); o.delete(p.id); put(p, freeSpot(s.right - s.left, s.bottom - s.top, o, innerWidth, innerHeight), innerWidth, innerHeight, rem() * fit); layout({ hold: !!studio }); adapt(); save(); }
  if (studio) { mark(); frames(); pick(p.id); } return p;
}

/* ── Frames ── */
const frameOf = (id) => studio?.querySelector(`.frame[data-id="${CSS.escape(id)}"]`);
function placeFrame(f, r) { const p = piece(f.dataset.id), box = looks.get(p.id)?.box, by = isBare(p) && !box ? 14 : 7; if (isBare(p) && box) r = { left: r.left - box.l, top: r.top - box.t, right: r.right + box.r, bottom: r.bottom + box.b }; Object.assign(f.style, { left: r.left - by + "px", top: r.top - by + "px", width: r.right - r.left + by * 2 + "px", height: r.bottom - r.top + by * 2 + "px" }); }
function frames() {
  if (!studio) return; const live = shown(), ids = new Set(live.map((p) => p.id)); for (const f of studio.querySelectorAll(".frame")) if (!ids.has(f.dataset.id)) f.remove();
  live.forEach((p, i) => {
    let f = frameOf(p.id); if (!f) { f = document.createElement("div"); f.className = "frame"; f.dataset.id = p.id; f.tabIndex = 0; f.setAttribute("role", "button"); f.innerHTML = `<span class="tag"></span><i data-h="size"></i>${wide(p) ? '<i data-h="w"></i>' : ""}${tall(p) ? '<i data-h="tall"></i>' : ""}`; studio.querySelector(".frames").append(f); }
    f.querySelector(".tag").textContent = nameOf(p); f.setAttribute("aria-label", `${nameOf(p)}. Arrow keys move it, Enter for its options, Delete hides it.`); f.style.zIndex = i + 1; f.classList.toggle("on", p.id === picked); f.dataset.side = p.h || "c"; f.dataset.up = upward(p) ? "1" : "0";
    if (flow) { const q = elOf(p.id).getBoundingClientRect(); placeFrame(f, q); } else placeFrame(f, rectOf(p.id));
  });
  placeBar();
}
const upward = (p) => p.v === "u" || p.v === "b"; // tied at the bottom, so it grows upward
const wide = (p) => ["search", "links", "note", "todo"].includes(p.t) || (p.t === "text" && p.plain), tall = (p) => ["note", "todo"].includes(p.t);
const WIDTH = { search: [18, 80, 42.5], links: [6, 90, 42.5], note: [10, 60, 20], todo: [12, 50, 20], text: [8, 60, 30] }, HEIGHT = { note: [6, 40, 15], todo: [8, 40, 16] };
function pick(id, open = true) {
  picked = id; studio?.querySelectorAll(".frame").forEach((f) => f.classList.toggle("on", f.dataset.id === id)); if (!id) return closeCard(); if (open) openCard(true);
}

/* ── Dragging ── */
let drag = null;
function down(e) {
  $("toast").classList.remove("on");
  if (e.button || e.target.closest(".studio-bar, .panel")) return; const f = e.target.closest(".frame"); if (!f) return pick(null);
  e.preventDefault(); f.focus({ preventScroll: true }); const p = piece(f.dataset.id), how = e.target.dataset.h || "move", r = { ...rectOf(p.id) };
  drag = { p, f, how, r, x: e.clientX, y: e.clientY, id: e.pointerId, e: elOf(p.id), others: [...allRects()].filter(([i]) => i !== p.id).map(([, q]) => q), s: p.s || 1, w: WIDTH[p.t] && (p.w || (p.t === "links" ? (r.right - r.left) / rem() / fit / (p.s || 1) : WIDTH[p.t][2])), t: HEIGHT[p.t] && (p.tall || HEIGHT[p.t][2]), had: card && picked === p.id };
  studio.setPointerCapture(e.pointerId);
}
function move(e) {
  if (!drag || e.pointerId !== drag.id) return; const { p, f, r } = drag, dx = e.clientX - drag.x, dy = e.clientY - drag.y;
  if (!drag.on) { if (Math.hypot(dx, dy) < 4) return; if (flow) { drag = null; return toast("This window is too small to move things. Make it bigger, or change how things look.", 4200); } drag.on = true; root.dataset.dragging = "1"; f.classList.add("on"); closeCard(true); picked = p.id; if (drag.how === "move") { drag.e.classList.add("held"); drag.e.style.setProperty("z-index", "80", "important"); } }
  drag.ev = e; drag.frame ||= requestAnimationFrame(step);
}
function step() {
  if (!drag) return; drag.frame = 0; const { p, f, r, ev } = drag, dx = ev.clientX - drag.x, dy = ev.clientY - drag.y, W = innerWidth, H = innerHeight;
  if (drag.how === "move") {
    const w = r.right - r.left, h = r.bottom - r.top, left = clamp(r.left + dx, 2, Math.max(2, W - w - 2)), top = clamp(r.top + dy, 2, Math.max(2, H - h - 2)); let at = { left, top, right: left + w, bottom: top + h };
    const s = ev.altKey ? { rect: at } : snap(at, drag.others, W, H); at = s.rect; guide(s, at); drag.at = at; drag.e.style.transform = `translate(${(at.left - r.left) / fit}px,${(at.top - r.top) / fit}px)`; placeFrame(f, at); redress(p, at); return;
  }
  // Resizing: what the piece is tied to stays put, and the corner you hold follows your hand.
  const ax = drag.x - ({ l: r.left, r: r.right }[p.h] ?? (r.left + r.right) / 2), ay = drag.y - (upward(p) ? r.bottom : r.top), px = ax + dx, py = ay + dy;
  if (drag.how === "size") p.s = Math.round(clamp(drag.s * Math.max(0.1, (px * ax + py * ay) / (ax * ax + ay * ay)), 0.45, 4.5) * 100) / 100;
  if (drag.how === "w") p.w = Math.round(clamp(drag.w * Math.max(0.05, px / ax), ...WIDTH[p.t]) * 2) / 2;
  if (drag.how === "tall") p.tall = Math.round(clamp(drag.t * Math.max(0.05, py / ay), ...HEIGHT[p.t]) * 2) / 2;
  layout({ hold: true }); redress(p); placeFrame(f, rectOf(p.id));
}
async function up(e) {
  if (!drag || e.pointerId !== drag.id) return; const d = drag; if (d.frame) { cancelAnimationFrame(d.frame); if (d.on) step(); } drag = null; delete root.dataset.dragging; guide(null);
  if (!d.on) { if (!d.had) pick(d.p.id); else pick(null); return; }
  d.e.classList.remove("held"); d.e.style.transform = ""; d.e.style.removeProperty("z-index");
  if (d.how === "move") { if (d.at) { const r = rem(); put(d.p, d.at, innerWidth, innerHeight, r * fit); layout({ hold: true }); } }
  else { const now = rectOf(d.p.id), others = new Map([...allRects()].filter(([i]) => i !== d.p.id)); if (d.p.s === 1) delete d.p.s; const moves = ripple(d.p.id, d.r, now, others, REACH * fit); if (moves.size) await glide(() => { for (const [i, dy] of moves) shift(i, dy); layout({ hold: true }); }, 320); }
  settle(); layout({ hold: true }); adapt(); save(); mark(); frames(); if (d.had) openCard(true);
}
/* The lines that show what it's lining up with. */
function guide(s, at) {
  const g = studio?.querySelectorAll(".guide"); if (!g) return; const put = (e, on, css) => { e.classList.toggle("on", !!on); if (on) e.style.cssText = css; };
  put(g[0], s && s.x !== null && s.x !== undefined, `left:${s?.x}px`); put(g[1], s && s.y !== null && s.y !== undefined, `top:${s?.y}px`); const gap = s?.gap; put(g[2], gap, gap && `left:${(at.left + at.right) / 2}px;top:${Math.min(gap[0], gap[0] + gap[1])}px;height:${Math.abs(gap[1])}px`);
}

/* ── The style card ── */
function closeCard(keep) { if (!card) return; const c = card; card = null; c.classList.remove("on"); setTimeout(() => c.remove(), 220); if (!keep) picked = null; studio?.querySelectorAll(".frame").forEach((f) => f.classList.toggle("on", f.dataset.id === picked)); }
function openCard(fresh) {
  const p = picked === "page" ? null : piece(picked); if (!picked || (!p && picked !== "page")) return; const page = picked === "page";
  if (!card || fresh || card.dataset.for !== picked) {
    card?.remove(); card = document.createElement("section"); card.className = "panel stylecard"; card.dataset.for = picked; card.setAttribute("role", "dialog"); card.setAttribute("aria-label", page ? "The look of the page" : nameOf(p));
    card.innerHTML = `<div class="skin" aria-hidden="true"></div><header><h2>${esc(page ? "The whole page" : nameOf(p))}</h2>${page ? "" : `${KINDS[p.t].many ? `<button type="button" class="round" data-do="copy" aria-label="Make a copy" title="Make a copy">${ICON.copy}</button>` : ""}<button type="button" class="round" data-do="hide" aria-label="Hide" title="Hide it">${ICON.trash}</button>`}<button type="button" class="round" data-do="close" aria-label="Close">${ICON.close}</button></header>${page ? "" : '<div class="seg" role="tablist"></div>'}<div class="body"></div>`;
    document.body.append(card); card.addEventListener("click", cardClick); card.addEventListener("keydown", (e) => e.key === "Escape" && (e.stopPropagation(), pick(null)));
  }
  const body = card.querySelector(".body"), tabs = page ? [] : [["own", "Content"], ["skin", "Background"], ["ink", "Letters"]].filter(([k]) => k !== "own" || piecesOwn(p, () => {}).length).filter(([k]) => k !== "ink" || !["search", "buttons"].includes(p.t) || k === "ink"); if (!page && !tabs.some(([k]) => k === tab)) tab = tabs[0][0];
  const seg = card.querySelector(":scope > .seg"); if (seg) { seg.style.cssText = `--n:${tabs.length};--i:${tabs.findIndex(([k]) => k === tab)}`; seg.innerHTML = tabs.map(([k, l]) => `<button type="button" role="tab" data-tab="${k}" aria-selected="${k === tab}">${l}</button>`).join(""); }
  const touched = () => change(p.id, () => {}, { kind: "own" });
  if (page) mount(body, () => [...surface({ page: true }), ...fontsForAll()], { get: (k) => state[k], set: (k, v, { live }) => { state[k] = v ?? DEFAULT[k] ?? null; all({ live }); if (!live) { save(); mark(k); } } });
  else mount(body, () => (tab === "own" ? piecesOwn(p, touched) : tab === "skin" ? [...surface({ p }), backToPage(p)] : lettering(p)), {
    get: (k, c) => (k[0] === "=" ? state[k.slice(1)] : p[k] ?? c.fallback ?? (c.t === "sw" ? false : null)),
    set: (k, v, { live, c }) => change(p.id, () => { if (k[0] === "=") return void (state[k.slice(1)] = v); if (v === null || v === undefined || v === "" || v === false && !c.fallback || v === c.fallback) delete p[k]; else p[k] = v; if (k === "tint" && !v) delete p.tintAmount; if (k === "bg" && v) for (const x of ["blur"]) delete p[x]; }, { live, kind: p.id + k }),
  });
  beside(card, page ? bar : frameOf(p.id), { side: !page, gap: 16 }); if (!page) makeRoom(p); dressPanel(card, { least: 0.6 }); requestAnimationFrame(() => card?.classList.add("on"));
}
/* The bar steps aside for the card. If there's nowhere to go, the card moves to
   the far edge, and in a really small window it gets shorter. */
function makeRoom(p) {
  const box = (e) => ({ left: e.offsetLeft, top: e.offsetTop, right: e.offsetLeft + e.offsetWidth, bottom: e.offsetTop + e.offsetHeight }), clash = () => overlap(box(card), box(bar)); card.style.maxHeight = ""; placeBar(); if (!clash()) return;
  const r = flow ? box(frameOf(p.id)) : rectOf(p.id); card.style.left = ((r.left + r.right) / 2 > innerWidth / 2 ? 12 : innerWidth - card.offsetWidth - 12) + "px"; placeBar(); if (!clash()) return;
  card.style.top = "12px"; card.style.maxHeight = innerHeight - bar.offsetHeight - 44 + "px"; placeBar();
}
const DEFAULT = { surface: "glass", font: "wide" };
const fontsForAll = () => [{ t: "fonts", k: "font", label: "Font", tip: "" }];
/* What a piece may have its own answer for */
const OWN_LOOK = ["bg", "tint", "tintAmount", "glass", "blur", "bend", "round", "edge", "depth", "shapes"];
const backToPage = (p) => ({ t: "own", label: "", bare: true, html: () => `<div class="rowline"><button type="button" class="btn" data-same>Use this on every piece</button>${OWN_LOOK.some((k) => k in p) ? '<button type="button" class="btn quiet" data-back>Back to the page’s look</button>' : ""}</div>`, wire: (e, again) => {
  e.querySelector("[data-same]").onclick = async () => { before("one look for every piece"); const bg = p.bg || (isBare(p) ? null : state.surface); if (bg) state.surface = bg; if (p.tint) Object.assign(state, { tint: p.tint, tintAmount: p.tintAmount ?? 40 }); for (const k of ["glass", "bend", "round", "edge", "depth", "shapes"]) if (k in p) state[k] = p[k]; if ("blur" in p) state[state.surface === "blur" ? "glassBlur" : "frost"] = p.blur; for (const q of state.pieces) for (const k of OWN_LOOK) if (k !== "bg" || !isBare(q)) delete q[k]; await all(); save(); mark(); again(); toast("Every piece has this look now."); };
  e.querySelector("[data-back]")?.addEventListener("click", async () => { await change(p.id, () => { for (const k of OWN_LOOK) delete p[k]; }); again(); });
} });
async function cardClick(e) {
  const t = e.target.closest("[data-tab]"); if (t) { tab = t.dataset.tab; return openCard(false); } const what = e.target.closest("[data-do]")?.dataset.do; if (!what || (what !== "close" && !piece(picked))) return; // pressed twice, and it's already gone
  if (what === "close") pick(null); if (what === "hide") hide(picked); if (what === "copy") { const p = piece(picked), q = structuredClone(p); q.id = `${p.t}-${Date.now().toString(36)}`; if (p.t === "links") q.links = structuredClone(p.links || state.links).map((l) => ({ ...l, id: l.id + "c" })); const r = rectOf(p.id), o = visible(); state.pieces.push(q); await renderPieces(); layout({ hold: true }); put(q, freeSpot(r.right - r.left, r.bottom - r.top, o, innerWidth, innerHeight - 80, [r.right, r.bottom]), innerWidth, innerHeight, rem() * fit); await all(); settle(); save(); mark(); frames(); pick(q.id); }
}

/* ── The bar along the bottom ── */
async function addMenu(from) {
  await import("./cards.js"); const order = ["clock", "date", "greeting", "name", "text", "weather", "forecast", "search", "links", "note", "todo", "calendar", "world", "countdown", "timer", "buttons"].filter((t) => KINDS[t]);
  const p = panel("adder", `<h2>Add to the page</h2><div class="kinds">${order.map((t) => { const k = KINDS[t], on = shown().some((x) => x.t === t), done = on && !k.many; return `<button type="button" data-t="${t}"${done ? ' aria-disabled="true"' : ""}>${k.icon}<b>${esc(k.name)}</b><span>${done ? "On the page" : esc(ABOUT[t] || "")}</span></button>`; }).join("")}</div>`, { label: "Add to the page", from, stay: ".studio-bar" });
  p.el.onclick = (e) => { const b = e.target.closest("[data-t]"); if (!b) return; const t = b.dataset.t; p.close(); if (b.getAttribute("aria-disabled")) return pick(shown().find((x) => x.t === t).id); bring(t); };
}
export async function putOn(l) { before(`the layout “${l.name}”`); if (studio) pick(null); await glide(async () => { layouts.wear(l); await all({ fresh: true }); }, 640); save(); if (studio) { mark(); frames(); } }
export function layoutMenu(from) {
  if (isUp("layoutlist")) return shut("layoutlist"); const p = panel("layoutlist", `<h2>Layouts</h2><div class="inside"></div>`, { label: "Layouts", from, stay: ".studio-bar" }), inside = p.el.querySelector(".inside"); const draw = () => (inside.innerHTML = layouts.list()); draw(); p.dress();
  inside.addEventListener("click", async (e) => {
    const b = e.target.closest("button"); if (!b) return; if (b.dataset.drop) { state.layouts.splice(+b.dataset.drop, 1); save(); draw(); return p.dress(); } const l = b.dataset.ready ? layouts.READY[b.dataset.ready] : b.dataset.mine ? state.layouts[b.dataset.mine] : null; if (!l) return;
    await putOn(l); draw();
  });
  inside.addEventListener("submit", (e) => { e.preventDefault(); const n = e.target.n.value.trim(); if (!n) return e.target.n.focus(); if (state.layouts.length > 11) return toast("That's twelve already. Remove one first."); if (studio) settle(); layouts.keep(n); save(); draw(); p.dress(); toast(`Saved “${n}”.`); });
}
function build() {
  studio = document.createElement("div"); studio.className = "studio"; studio.innerHTML = `<div class="frames"></div><i class="guide v"></i><i class="guide h"></i><i class="guide gap"></i>`; document.body.append(studio);
  bar = document.createElement("div"); bar.className = "panel studio-bar"; bar.setAttribute("role", "toolbar"); bar.setAttribute("aria-label", "Arrange"); const b = (id, icon, text, label = text) => `<button type="button" class="${text ? "btn quiet" : "round"}" data-b="${id}" aria-label="${label}" title="${label}">${icon}${text}</button>`;
  bar.innerHTML = `<div class="skin" aria-hidden="true"></div>${b("add", ICON.plus, "Add")}${b("layouts", ICON.layout, "Layouts")}${b("look", ICON.look, "Look")}${b("undo", ICON.undo, "", "Undo")}${b("redo", ICON.redo, "", "Redo")}<button type="button" class="btn main" data-b="done">Done</button>`; document.body.append(bar);
  bar.onclick = (e) => { const w = e.target.closest("[data-b]"); if (!w) return; $("toast").classList.remove("on"); const k = w.dataset.b; if (k === "done") stop(); else if (k === "undo") undo(); else if (k === "redo") redo(); else if (k === "look") pick(picked === "page" ? null : "page"); else { pick(null); if (k === "add") isUp("adder") ? shut("adder") : addMenu(w); else layoutMenu(w); } };
  studio.addEventListener("pointerdown", down); studio.addEventListener("pointermove", move); studio.addEventListener("pointerup", up); studio.addEventListener("pointercancel", up);
  placeBar(); requestAnimationFrame(() => { bar?.classList.add("on"); studio?.classList.add("on"); }); buttons();
}
/* The bar takes the free spot nearest the bottom middle, so it never covers
   what you're arranging. Once it has one it stays put until something is there. */
function placeBar() {
  if (!bar) return; const w = bar.offsetWidth, h = bar.offsetHeight, m = 20, W = innerWidth, H = innerHeight, mid = Math.round((W - w) / 2), low = H - h - m, things = flow ? [] : [...visible().values()].map((r) => [r, 1]);
  if (card && picked !== "page") things.push([{ left: card.offsetLeft, top: card.offsetTop, right: card.offsetLeft + card.offsetWidth, bottom: card.offsetTop + card.offsetHeight }, 50]);
  const covers = (x, y) => things.reduce((sum, [r, k]) => sum + k * Math.max(0, Math.min(r.right, x + w + 8) - Math.max(r.left, x - 8)) * Math.max(0, Math.min(r.bottom, y + h + 8) - Math.max(r.top, y - 8)), 0);
  const was = bar.dataset.at?.split(" ").map(Number), ok = was && was[0] >= 0 && was[0] + w <= W && was[1] >= 0 && was[1] + h <= H; let at = [mid, low];
  if (ok && !covers(...was)) at = was;
  else {
    const xs = [mid], ys = [low, m]; for (let d = 48; mid - d >= m; d += 48) xs.push(mid - d, mid + d); for (let y = low - 16; y > m; y -= 16) ys.push(y);
    let best = Infinity; for (const x of xs) for (const y of ys) { const cost = covers(x, y) * 100 + Math.abs(x - mid) * 1.2 + (y === low ? 0 : y === m ? 60 : 120 + (low - y) / 2); if (cost < best) { best = cost; at = [x, y]; } }
  }
  if (!was || was[0] !== at[0] || was[1] !== at[1]) {
    const from = was && bar.getBoundingClientRect(); bar.dataset.at = at.join(" "); bar.style.left = at[0] + "px"; bar.style.top = at[1] + "px";
    if (from && !still()) bar.animate([{ transform: `translate(${from.left - at[0]}px,${from.top - at[1]}px)` }, { transform: "none" }], { duration: 420, easing: EASE.go });
  }
  dressPanel(bar, { least: 0.6 });
}
async function keys(e) {
  if (!studio) return; const field = /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName) && e.target.type !== "range"; if ((e.ctrlKey || e.metaKey) && !field && /^[zy]$/i.test(e.key)) { e.preventDefault(); return e.key.toLowerCase() === "y" || e.shiftKey ? redo() : undo(); }
  if (e.key === "Escape") { if (document.querySelector(".panel.adder.on, .panel.layoutlist.on")) return; e.preventDefault(); e.stopPropagation(); return card ? pick(null) : stop(); }
  const f = e.target.closest?.(".frame"); if (!f) return; const p = piece(f.dataset.id), step = (e.shiftKey ? 16 : 1), go = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] }[e.key];
  if (go && !flow) { e.preventDefault(); const r = rectOf(p.id), w = r.right - r.left, h = r.bottom - r.top, left = clamp(r.left + go[0], 0, innerWidth - w), top = clamp(r.top + go[1], 0, innerHeight - h); put(p, { left, top, right: left + w, bottom: top + h }, innerWidth, innerHeight, rem() * fit); layout({ hold: true }); adapt({ live: true }); placeFrame(f, rectOf(p.id)); clearTimeout(keys.t); keys.t = setTimeout(() => { if (!studio) return; settle(); layout({ hold: true }); adapt(); save(); mark("keys" + p.id); }, 350); }
  else if (e.key === "Enter" || e.key === " ") { e.preventDefault(); pick(p.id); card?.querySelector("button")?.focus(); }
  else if (e.key === "Delete" || e.key === "Backspace") { e.preventDefault(); hide(p.id); }
  else if (/^[+=-]$/.test(e.key)) { e.preventDefault(); change(p.id, () => { p.s = clamp(Math.round(((p.s || 1) + (e.key === "-" ? -0.05 : 0.05)) * 100) / 100, 0.45, 4.5); if (p.s === 1) delete p.s; }, { kind: "size" + p.id }); }
}
const again = () => { frames(); if (card) openCard(false); };
const follow = () => flow && frames(); // the column scrolls, and the frames have to go with it
export async function arrange({ pick: id } = {}) {
  if (studio) return stop(); closeBubble(); shut("settings"); shut("notes"); shut("forecast"); root.dataset.arrange = "1"; past = []; ahead = []; was = copy(); picked = null; build(); frames(); document.addEventListener("keydown", keys, true); addEventListener("resize", again); addEventListener("scroll", follow, { passive: true });
  if (flow) toast("This window is too small to move things. You can still change how they look.", 4500); else { let n = 0; try { n = +localStorage.getItem("hzArranged") || 0; localStorage.setItem("hzArranged", n + 1); } catch { /* blocked */ } if (n < 3 && !id) toast("Drag things anywhere. Click one to change it.", 4200); } if (id) pick(id);
}
export function stop() {
  if (!studio) return; closeCard(); shut("adder"); shut("layoutlist"); studio.remove(); studio = null; const b = bar; bar = null; b.classList.remove("on"); setTimeout(() => b.remove(), 240); delete root.dataset.arrange; document.removeEventListener("keydown", keys, true); removeEventListener("resize", again); removeEventListener("scroll", follow); layout(); adapt(); save();
}

/* ── Right-click ── */
export function menu(x, y, on) {
  shut("quickmenu"); const p = on && piece(on.id.slice(2)), row = (id, icon, text) => `<button type="button" data-m="${id}">${icon}${esc(text)}</button>`;
  const m = panel("quickmenu", `${p ? row("style", ICON.look, `Change the ${nameOf(p).toLowerCase()}`) + row("hide", ICON.eye, "Hide it") + "<hr>" : ""}${row("arrange", ICON.move, "Arrange the page")}${row("layouts", ICON.layout, "Layouts")}${row("wall", ICON.image, "Wallpaper")}${row("notes", ICON.note, "Notes")}${row("settings", ICON.gear, "Settings")}`, { label: "Page menu", from: { left: x, right: x, top: y, bottom: y } });
  m.el.onclick = async (e) => { const w = e.target.closest("[data-m]")?.dataset.m; if (!w) return; m.close(); if (w === "style") arrange({ pick: p.id }); else if (w === "hide") hide(p.id); else if (w === "arrange") arrange(); else if (w === "layouts") layoutMenu({ left: x, right: x, top: y, bottom: y }); else if (w === "wall") openSettings("wallpaper"); else if (w === "notes") (await use("notes")).toggleNotes(); else openSettings(); };
  m.el.querySelector("button").focus({ preventScroll: true });
}
export { overlap, $ };
