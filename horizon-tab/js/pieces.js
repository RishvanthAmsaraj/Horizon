/* ════════════════════════════════════════════════════════════════
   The page, made of pieces.

   Everything you see is one: the clock, the search box, the links. This file
   puts them where you left them, keeps them clear of each other on any window,
   and dresses each in its own background. What a piece *is* lives elsewhere
   (clock.js, links.js, weather.js, search.js, cards.js); each announces itself
   with kind(). Moving and styling them by hand is arrange.js.

   Dressing follows one rule: words stay white and readable. For every piece it
   looks at the wallpaper right behind it and works out the least tint that
   does the job, for that piece's own background, color and size.
   ════════════════════════════════════════════════════════════════ */
import { state, plain } from "./store.js";
import { $, clamp, note, esc, debounce } from "./util.js";
import * as look from "./look.js";
import { rgb, hex, mix, lum, contrast, solve, behind, busyness } from "./look.js";
import { font, spacing } from "./fonts.js";
import { pane, behindGlass, glassKey, getReady } from "./glass.js";

const root = document.documentElement, page = $("page");
const styleTag = (id) => $(id) || document.head.appendChild(Object.assign(document.createElement("style"), { id }));
const SHAPE = styleTag("hz-shape"), LOOKS = styleTag("hz-looks");
const DARK = [16, 18, 24], LIGHT = [251, 251, 253], BLACK = [12, 14, 18], WHITE = [255, 255, 255];

/* ── What a piece can be ──
   name, icon      for lists and labels
   make(box, p)    build it, once
   draw(box, p)    bring it up to date
   tick(box, p)    the minute (or second) changed
   bare            words that sit straight on the picture unless told otherwise
   frost           at least this much softness under it, for things you read
   area(rect, p)   judge a bigger spot than the piece itself (search opens up)
   glass(…)        place its own panes
   many            you can have more than one */
export const KINDS = Object.create(null); // no built-in names in here
export const kind = (t, def) => { KINDS[t] = def; };
/* These come from js/cards.js, which isn't loaded without them. */
const EXTRA = { forecast: 1, note: 1, todo: 1, calendar: 1, world: 1, countdown: 1, timer: 1 };
export const piece = (id) => state.pieces.find((p) => p.id === id);
export const first = (t) => state.pieces.find((p) => p.t === t && p.on !== false) || state.pieces.find((p) => p.t === t);
export const elOf = (id) => $("p-" + id);
export const shown = () => state.pieces.filter((p) => p.on !== false && KINDS[p.t]);
export const isOn = (t) => shown().some((p) => p.t === t);

/* ── Drawing them ── One piece that trips doesn't take the rest down with it.
   If it can't be drawn at all it says so, in its own place, with a way to try
   again. */
const safely = (p, fn) => { try { return fn(); } catch (e) { note(p.t, e); return false; } };
function stumbled(p, e) { if ("stay" in e.dataset) return; const box = e.querySelector(".in"); box.innerHTML = `<p class="oops">${esc(KINDS[p.t].name)} didn't load. <button type="button" class="textlink">Try again</button></p>`; box.querySelector("button").onclick = async () => { e.remove(); await renderPieces(); layout(); adapt(); }; }
export async function renderPieces() {
  if (state.pieces.some((p) => p.on !== false && !KINDS[p.t])) await import("./cards.js").catch((e) => note("cards", e));
  const live = shown(), ids = new Set(live.map((p) => "p-" + p.id));
  for (const e of [...page.children]) if (!ids.has(e.id) || e.dataset.t !== state.pieces.find((p) => "p-" + p.id === e.id).t) { if ("stay" in e.dataset) e.hidden = true; else { safely({ t: e.dataset.t }, () => KINDS[e.dataset.t]?.gone?.(e)); e.remove(); } }
  for (const p of live) {
    const k = KINDS[p.t]; let e = elOf(p.id);
    if (!e) { e = document.createElement("section"); e.className = "piece"; e.id = "p-" + p.id; e.dataset.t = p.t; e.innerHTML = `<div class="skin" aria-hidden="true"></div><div class="in"></div>`; page.append(e); if (safely(p, () => void k.make?.(e.lastChild, p, e)) === false) { stumbled(p, e); continue; } }
    else if (e.dataset.made !== "1" && "stay" in e.dataset) { safely(p, () => k.make?.(e.querySelector(".in"), p, e)); e.dataset.made = "1"; }
    if (e.querySelector(":scope > .in > .oops")) continue;
    e.hidden = false; for (const [k2, v] of [["shapes", p.shapes], ["quiet", p.quiet && "1"]]) if (v) e.dataset[k2] = v; else delete e.dataset[k2];
    if (safely(p, () => void k.draw?.(e.querySelector(".in"), p, e)) === false) stumbled(p, e);
  }
  // Tab goes through them the way you'd read them. Whatever has the cursor stays put.
  const want = inOrder(live).map((p) => elOf(p.id)), now = [...page.children].filter((e) => !e.hidden), held = want.findIndex((e) => e.contains(document.activeElement));
  if (want.some((e, i) => now[i] !== e)) want.forEach((e, i) => { if (i < held) page.insertBefore(e, want[held]); else if (i > held) page.append(e); });
}
/* The middle first, top to bottom, then what's on the left and on the right. */
function inOrder(list) {
  const at = { t: 0, u: 1, d: 2, b: 3 }, side = { c: 0, l: 1, r: 2 }, y = (p) => (p.v === "b" ? -1 : 1) * (p.y || 0);
  return [...list].sort((a, b) => (a.t === "buttons") - (b.t === "buttons") || side[a.h || "c"] - side[b.h || "c"] || at[a.v] - at[b.v] || y(a) - y(b));
}
export const eachPiece = (fn) => { for (const p of shown()) { const e = elOf(p.id), box = e?.querySelector(".in"); if (box && !box.querySelector(":scope > .oops")) safely(p, () => fn(KINDS[p.t], box, p, e)); } };

/* ── Where they go ── */
export const rem = () => 16 * clamp(+state.uiScale || 1, 0.8, 1.5), len = (v) => +(v || 0).toFixed(3) + "rem";
function shape(p, i, turn) {
  const f = font(p.font || state.font), y = len(p.y), x = len(p.x), at = { t: `top:${y}`, b: `bottom:${y}`, u: `bottom:calc(50% - ${y})`, d: `top:calc(50% + ${y})` }[p.v];
  const side = { l: `left:${x}`, r: `right:${x}`, c: `left:${x};right:${len(-(p.x || 0))};margin-inline:auto` }[p.h || "c"], align = p.align || { l: "left", r: "right" }[p.h] || "center";
  const w = (v) => clamp(v, f.w[0], f.w[1]);
  return `#p-${p.id}{${side};${at};z-index:${i + 1};--i:${turn};--s:${p.s || 1};${p.op ? `--op:${p.op / 100};` : ""}${p.round >= 0 ? `--rk:${Math.min(1, p.round / 50)};` : ""}${p.w ? `--w:${p.w}rem;` : ""}${p.tall ? `--tall:${p.tall}rem;` : ""}--al:${align};--le:${+(align === "left")};--ri:${+(align === "right")};--ji:${{ left: "start", right: "end" }[align] || "center"};--font:${f.css};--track:${f.track}em;--dig:${spacing(f)}em;--stretch:${f.stretch || "100%"};--big:${f.big || 1};--small:${f.small || 1};${f.under ? `--under:${f.under}em;` : ""}--wt:${w((p.weight ? clamp(p.weight, 400, 600) : 500) + (f.add || 0))}}`;
}
/* A piece's rectangle in a window of W × H, from its size and where it's tied to. */
export function spot(p, w, h, W, H, r = rem()) {
  const x = (p.x || 0) * r, y = (p.y || 0) * r, left = { l: x, r: W - x - w, c: (W - w) / 2 + x }[p.h || "c"], top = { t: y, b: H - y - h, u: H / 2 + y - h, d: H / 2 + y }[p.v];
  return { left, top, right: left + w, bottom: top + h };
}
const hit = (a, b, by = 0) => a.left < b.right - by && b.left < a.right - by && a.top < b.bottom - by && b.top < a.bottom - by;

/* On a window smaller than the one you arranged it for, everything shrinks
   together, just enough that nothing new touches. Too small even for that, and
   the pieces line up in one column you can scroll. It starts from what boot.js
   put on the page, which may have been for a window of another size. */
export let fit = +root.style.getPropertyValue("--fit") || 1, flow = !!root.dataset.flow; const rects = new Map();
export const rectOf = (id) => rects.get(id); export const allRects = () => new Map(shown().map((p) => [p.id, { ...rects.get(p.id) }]).filter(([, r]) => Number.isFinite(r.left)));
function judge(sizes, W, H) {
  const r = rem(), AIR = -12, at = (list, w, h) => list.map((q) => spot(q.p, q.w, q.h, w, h, r)), pairs = (S, by) => { const out = []; for (let i = 0; i < S.length; i++) for (let j = i + 1; j < S.length; j++) if (hit(S[i], S[j], by)) out.push(i * 99 + j); return out; };
  const outside = (S, w, h) => S.flatMap((s, i) => (s.left < -2 || s.top < -2 || s.right > w + 2 || s.bottom > h + 2 ? [i] : []));
  // What overlaps, sits close together or hangs off the edge in your own layout is meant that way. Nothing else may.
  const w0 = state.room[0] * r, h0 = state.room[1] * r, was = at(sizes, w0, h0), over = new Set(pairs(was, 1)), close = new Set(pairs(was, AIR)), out = new Set(outside(was, w0, h0));
  return (k, list) => { const S = at(list, W / k, H / k); return outside(S, W / k, H / k).every((i) => out.has(i)) && pairs(S, 1).every((x) => over.has(x)) && pairs(S, AIR).every((x) => close.has(x)); };
}
const read = (live) => live.map((p) => { const e = elOf(p.id); return { p, w: e.offsetWidth, h: e.offsetHeight }; });
function scale(k) { flow = !k; fit = k || 1; root.style.setProperty("--fit", fit.toFixed(3)); if (flow) root.dataset.flow = "1"; else delete root.dataset.flow; }
/* hold: keep the current scale, so nothing jumps while you're arranging. */
export function layout({ hold = false } = {}) {
  const live = shown().filter((p) => elOf(p.id)), W = innerWidth, H = innerHeight, r = rem(), order = new Map(inOrder(live).map((p, i) => [p.id, i]));
  const css = live.map((p, i) => shape(p, i, order.get(p.id))).join("\n") + "\n" + live.map((p) => `[data-flow] #p-${p.id}{order:${order.get(p.id)}}`).join(""); if (SHAPE.textContent !== css) SHAPE.textContent = css;
  // Always measured at full size first. What's as wide as the window grows when
  // the page shrinks, so each try is measured again before it counts.
  if (!hold && (flow || fit !== 1)) scale(1);
  let sizes = read(live);
  if (!hold && (W < state.room[0] * r || H < state.room[1] * r)) {
    const ok = judge(sizes, W, H); let k = 1;
    for (; k > 0.61; k -= 0.03) { if (!ok(k, sizes)) continue; if (k === 1) break; scale(k); sizes = read(live); if (ok(k, sizes)) break; }
    if (k <= 0.61) scale(0);
  }
  rects.clear();
  // In a column everything has a new width, and what can't wrap gets smaller.
  if (flow) for (const q of sizes) { const e = elOf(q.p.id), box = e.querySelector(".in"); if (q.p.t !== "search") { box.style.removeProperty("--tight"); const wide = Math.max(box.scrollWidth, ...[...box.querySelectorAll("[data-line]")].map((x) => x.offsetWidth)); if (wide > box.clientWidth + 1) box.style.setProperty("--tight", (box.clientWidth / wide).toFixed(3)); } q.w = e.offsetWidth; q.h = e.offsetHeight; }
  for (const q of sizes) { if (flow) { rects.set(q.p.id, { left: Math.max(0, (W - q.w) / 2), right: Math.min(W, (W + q.w) / 2), top: 0, bottom: H }); continue; } const s = spot(q.p, q.w, q.h, W / fit, H / fit, r); rects.set(q.p.id, { left: s.left * fit, top: s.top * fit, right: s.right * fit, bottom: s.bottom * fit }); }
  sized = new Map(sizes.map((q) => [q.p.id, q.w + "x" + q.h]));
}
/* Has anything changed size by itself since? At one o'clock the time gets narrower. */
let sized = new Map(); export const outgrown = () => read(shown().filter((p) => sized.has(p.id) && elOf(p.id))).some((q) => sized.get(q.p.id) !== q.w + "x" + q.h);

/* ── How they look ── */
const grow = (r, x, y = x) => ({ left: r.left - x, right: r.right + x, top: r.top - y, bottom: r.bottom + y });
/* A pane stops short of the window's edges, unless its words are out there too. */
const inside = (a, r, by = 8) => ({ left: Math.max(a.left, Math.min(r.left, by)), right: Math.min(a.right, Math.max(r.right, innerWidth - by)), top: flow ? a.top : Math.max(a.top, Math.min(r.top, by)), bottom: flow ? a.bottom : Math.min(a.bottom, Math.max(r.bottom, innerHeight - by)) });
const GOAL = { auto: 6.4, boost: 9, max: 12 }, BARE = { auto: 5.8, boost: 7, max: 9 }, FLOOR = { auto: 0, boost: 0.72, max: 0.88 };
const css = (c) => c.map(Math.round).join(" "), ofCSS = (c) => lum(...c);

/* White, unless what the words sit on is so bright and calm that near-black is
   clearly better. One choice for the whole page, so it stays one design. */
function mainInk(wall) {
  if (state.textColor && /^#[0-9a-f]{6}$/i.test(state.textColor)) return rgb(state.textColor);
  if (state.textMode === "black") return BLACK; if (state.textMode === "white") return WHITE;
  const live = shown(), bare = live.filter((p) => KINDS[p.t].bare), seen = (bare.length ? bare : live).flatMap((p) => behind(rects.get(p.id) || { left: 0, top: 0, right: innerWidth, bottom: innerHeight }, wall));
  return seen.length && solve(seen, [0, 0, 0], 1, 4.5) > 0.46 && solve(seen, WHITE, lum(...BLACK), 4.5) < 0.12 ? BLACK : WHITE;
}
/* The glass for one spot: its color, how solid, and the ink that reads on it.
   A strong, light tint gets dark words; any other tint is deepened until white
   words read on it. */
export function mixGlass(r, { ink, tint, amount = 40, solid = state.glass, blur = 20, keepInk = false, least = 0, more = 1, wall = look.wall }) {
  const a = tint ? amount / 100 : 0; let c = ink, pale = lum(...c) > 0.18;
  if (tint && !keepInk) { const L = lum(...rgb(tint)); if (pale && a >= 0.35 && L > 0.42) { c = BLACK; pale = false; } else if (!pale && a >= 0.35 && L < 0.12) { c = WHITE; pale = true; } }
  const goal = (GOAL[state.contrastMode] || 6.4) * (blur < 12 || state.liteGlass ? 1.16 : 1) * more, L = lum(...c), base = pale ? DARK : LIGHT;
  let g = tint ? rgb(mix(hex(base), tint, 0.3 + 0.7 * a)) : base; for (let i = 0; i < 30 && contrast(L, lum(...g)) < goal * 1.08; i++) g = rgb(mix(hex(g), pale ? "#000000" : "#ffffff", 0.07));
  const s = solid / 100, low = Math.max(least, FLOOR[state.contrastMode] || 0, state.liteGlass ? 0.7 + 0.26 * s : 0.05 + 0.9 * s * s, a * 0.62);
  return { ink: c, pale, glass: g, base, ga: clamp(Math.max(low, solve(behind(r, wall), g, L, goal, blur < 12 ? 0.985 : 0.96)), 0, 0.97) };
}
const words = (m) => `--ink:${css(m.ink)};--ink-on:${css(m.pale ? DARK : LIGHT)};--glass:${css(m.glass)};--ga:${m.ga.toFixed(3)};`;
/* Corners: small things become pills, bigger ones get a soft square corner. */
const corner = (p, h, r = rem()) => { const k = (p.round ?? state.round) / 50, half = h / 2; return Math.round(Math.min(half, (h < 4.7 * r ? half : 1.75 * r) * k)); };
/* The edge of a pane and the shadow under it, as strong as you like them. */
const edges = (bends, p = {}) => { const e = (p.edge ?? state.edge) / 50, d = (p.depth ?? state.depth) / 50; return `--rim:${bends ? 1 : 0};--ro:${Math.min(1, e).toFixed(2)};--rw:${(1.25 + Math.max(0, e - 1) * 1.5).toFixed(2)}px;--line:${bends ? 0 : (0.14 * e).toFixed(3)};--drop:${d.toFixed(2)};`; };
/* Soft shade around words with nothing else behind them: as much as you chose,
   or else as much as the picture asks for. It melts away. There's never a line. */
const shadeOf = (p, wall, need) => { const k = p.shadow || state.shadow; return k === "off" ? 0 : k === "soft" ? 0.6 : k === "strong" ? 1.45 : wall ? clamp(need, 0, 1.45) : 0; };
/* Small words with a lot of shade behind them are standing on something busy, and thicker letters hold up better there. */
const thicker = (p, sh) => { const f = font(p.font || state.font); return sh > 0.55 && !p.weight ? `--wt:${clamp(600 + (f.add || 0), f.w[0], f.w[1])};` : ""; };
const materialOf = (p) => (state.liteGlass && p.bg !== "none" ? "solid" : p.bg || (KINDS[p.t].bare ? "" : state.surface));

const boxed = (at, area) => ({ l: Math.max(0, at.left - area.left), t: Math.max(0, at.top - area.top), r: Math.max(0, area.right - at.right), b: Math.max(0, area.bottom - at.bottom) });
function dress(p, wall, main) {
  const e = elOf(p.id), k = KINDS[p.t], s = p.s || 1, at = rects.get(p.id); if (!e || !at) return null;
  const mine = p.ink && rgb(p.ink), ink = mine || main, out = { css: "", spec: null }; let bg = materialOf(p);
  const tint = p.tint || state.tint, amount = p.tint ? p.tintAmount ?? 40 : state.tintAmount, solid = p.glass ?? state.glass, z = s * fit, r1 = rem();

  let area = k.bare ? inside(grow(at, 2.1 * r1 * z, 1.1 * r1 * z), at) : k.area?.(at, p) || at;
  if (k.bare) {
    // Words straight on the picture. Each line is judged on its own, so one bright
    // thing behind the date counts even when the rest of the sky is dark. Big
    // numbers need less help than small words.
    const lines = [...e.querySelectorAll("[data-line]")].filter((x) => x.offsetWidth).map((x) => { let l = 0, t = 0; for (let o = x; o && o !== e; o = o.offsetParent) { l += o.offsetLeft; t += o.offsetTop; } return { big: x.dataset.line === "big", r: flow ? at : { left: at.left + l * z, top: at.top + t * z, right: at.left + (l + x.offsetWidth) * z, bottom: at.top + (t + x.offsetHeight) * z } }; });
    const cells = behind(grow(at, 8), wall), L = lum(...ink), pale = L > 0.18, busy = busyness(cells, wall), avg = [0, 1, 2].map((i) => cells.reduce((a, c) => a + c[i], 0) / cells.length), veil = avg.map((v) => (pale ? v * 0.16 : 255 - (255 - v) * 0.16));
    const goal = BARE[state.contrastMode] || 5.8, blur = busy > 0.16 ? clamp((busy - 0.1) * 34, 5, 18) : 0, needs = (list, by = 1) => Math.max(0, ...list.map((x) => solve(behind(grow(x.r, 6, 2), wall), veil, L, (x.big ? goal * 0.78 : goal) * by, blur ? 0.95 : 0.98)));
    let help = needs(lines);
    const stands = (r, white) => { const q = behind(r, wall), t = white ? 255 : 10; return q.filter((c) => contrast(lum(...c.map((v) => v + (t - v) * 0.88)), lum(...c)) >= 3.4).length >= q.length * 0.965; };
    // Glass letters carry their own light. If they can stand on the picture by
    // themselves, only the small line above or below them needs something behind it.
    const big = lines.find((x) => x.big), small = lines.filter((x) => !x.big), above = big && small.every((x) => x.r.bottom < big.r.top + 4), below = big && small.every((x) => x.r.top > big.r.bottom - 4);
    if (p.letters === "glass" && big && !flow && !state.liteGlass && bg !== "blur" && bg !== "glass" && bg !== "solid" && stands(big.r, pale) && (above || below)) { out.free = true; help = small.length ? needs(small) : 0; if (small.length) area = grow({ left: Math.min(...small.map((x) => x.r.left)), top: Math.min(...small.map((x) => x.r.top)), right: Math.max(...small.map((x) => x.r.right)), bottom: Math.max(...small.map((x) => x.r.bottom)) }, 1.15 * r1 * z, 0.45 * r1 * z); }
    const f = font(p.font || state.font), heavy = clamp(Math.round((p.weight || 330 + busy * 230 + (f.add || 0)) / 10) * 10, ...f.w); out.css += `--shade:${pale ? "0 0 0" : "255 255 255"};--heavy:${heavy};--dig:${spacing(f, heavy)}em;`; out.help = help; out.busy = busy;
    // A little shade behind the words is enough for a plain sky. Past a point, or
    // over lots of detail, it just looks like a smudge. Use a pane.
    if (!bg) bg = help > 0.42 || (help > 0.18 && busy > 0.45) || (out.free && help > 0.06) ? (state.surface === "none" ? "blur" : state.surface) : help > 0.02 ? "soft" : "clear";
    if (bg === "clear" || bg === "none") { out.sh = shadeOf(p, wall, 0.14 + busy * 0.3 + help * 1.6); out.css += UNDER + `--ink:${css(ink)};--ga:0;--rim:0;--line:0;--drop:0;` + thicker(p, out.sh); return out; }
    if (bg === "soft") {
      const px = 9 * r1 * fit, py = 4 * r1 * fit; out.css += UNDER + `--ink:${css(ink)};--pad:${-4 * r1}px ${-9 * r1}px;--fade:var(--melt);--glass:${css(veil)};--ga:${help.toFixed(3)};--rim:0;--line:0;--drop:0;`; out.sh = shadeOf(p, wall, 0.14 + busy * 0.4);
      if (blur && wall && !flow) out.spec = { ...place(grow(at, px, py)), r: 0, blur: +blur.toFixed(1), bend: 0, rich: 1 }; return out;
    }
  }
  /* Opened up, a piece is something you read from. So whatever it has behind it
     when closed, even nothing, it gets a soft pane then. */
  const opens = (ink, line = 0.14) => { if (!k.area) return; out.bare = true; const m = mixGlass(area, { ink, tint, amount, blur: 22, more: 1.1, least: 0.42, keepInk: true, wall }); out.css += `--glass:${css(m.glass)};--oga:${m.ga.toFixed(3)};--ol:${line};`; if (wall && !flow && !state.liteGlass) out.open = { ...place(at), r: 0, blur: 22, bend: 0 }; };
  const h = area.bottom - area.top, pads = [area.top - at.top, at.right - area.right, at.bottom - area.bottom, area.left - at.left].map((v) => Math.round((v / fit) * 100) / 100);
  if (bg === "none") {
    // With nothing behind them, the words themselves have to do the adapting.
    const cells = behind(area, wall), by = (c, back) => solve(cells, back, lum(...c), 4.5); let mineInk = ink; if (!mine && !state.textColor && state.textMode === "auto") { const white = by(WHITE, DARK), black = by(BLACK, LIGHT); mineInk = white > 0.3 && black < white * 0.5 ? BLACK : WHITE; }
    const L = lum(...mineInk); out.css += `--ink:${css(mineInk)};--ink-on:${css(L > 0.18 ? DARK : LIGHT)};--shade:${L > 0.18 ? "0 0 0" : "255 255 255"};--ga:0;--rim:0;--line:0;--drop:0;`; out.sh = shadeOf(p, wall, 0.14 + solve(cells, L > 0.18 ? DARK : LIGHT, L, 5.2) * 1.7); out.css += thicker(p, out.sh); opens(mineInk);
    out.r = corner(p, (at.bottom - at.top) / fit); return out;
  }
  if (bg === "line") {
    // Just an edge, and only as much tint inside it as it takes to read. A tint of your own colors the line.
    const m = mixGlass(area, { ink, blur: 20, solid: 0, more: 0.72, keepInk: !!mine, wall }), tall = (k.bare ? h : at.bottom - at.top) / fit, rr = corner(p, tall), e = (p.edge ?? state.edge) / 50, need = m.ga > 0.06 ? m.ga : 0; Object.assign(out, { r: rr, m: { ...m, ga: need }, sh: shadeOf(p, wall, 0.14 + busyness(behind(area, wall), wall) * 0.5) }); if (k.bare) out.box = boxed(at, area);
    out.css += `${words({ ...m, ga: need })}--r:${rr}px;--shade:${m.pale ? "0 0 0" : "255 255 255"};--rim:0;--line:${clamp(0.42 * e, 0, 1).toFixed(3)};--lc:${css(tint ? rgb(tint) : m.ink)};--drop:0;` + (k.bare ? `--pad:${pads.map((v) => v + "px").join(" ")};--mb:1.1rem;` : ""); if (rr * 2 < tall - 4 && rr) out.css += "--sq:squircle;--sk:1.8;"; opens(m.ink, clamp(0.42 * e, 0, 1).toFixed(3)); return out;
  }
  const bends = bg === "glass", blur = p.blur ?? Math.max(bends ? state.frost : state.glassBlur, k.frost ?? (k.bare ? 8 : 0)), m = mixGlass(area, { ink, tint, amount, solid, blur, keepInk: !!mine, least: bg === "solid" ? 0.94 : 0, wall });
  const rr = corner(p, (k.bare ? h : at.bottom - at.top) / fit); out.r = rr; out.m = m;
  if (k.bare) out.box = boxed(at, area); out.sh = shadeOf(p, wall, 0); out.css += `${words(m)}--r:${rr}px;--shade:${m.pale ? "0 0 0" : "255 255 255"};${edges(bends, p)}` + (k.bare ? `--pad:${pads.map((v) => v + "px").join(" ")};--mb:1.1rem;` : "");
  if (wall && !flow && bg !== "solid") out.spec = { ...place(k.bare ? area : at), r: rr * fit, blur, bend: bends ? p.bend ?? state.bend : 0 };
  if (rr * 2 < (k.bare ? h : at.bottom - at.top) / fit - 4 && rr) out.css += "--sq:squircle;--sk:1.8;";
  return out;
}
/* Shade that fades out at its edges reaches past the piece it belongs to. Kept
   out of the piece's own layer, it lies under everything, so it never dims the
   words next door. */
const UNDER = "z-index:auto!important;--a:none;--b:var(--come);--c:appear;--wa:auto;--wc:transform,opacity;";
const half = (v) => Math.round(v * 2) / 2, place = (r) => ({ x: half(r.left), y: half(r.top), w: half(r.right - r.left), h: half(r.bottom - r.top) });
export const around = (blur, wall) => ({ blur: Math.round(Math.hypot(blur, state.wallBlur) * 10) / 10, own: state.wallBlur, ...look.framing(wall) });

/* The accent, nudged until it shows up on glass with words like these on it. */
function accented(acc, pale) {
  for (let i = 0; i < 12 && contrast(lum(...rgb(acc)), lum(...(pale ? DARK : LIGHT))) < 4.5; i++) acc = mix(acc, pale ? "#ffffff" : "#000000", 0.14);
  return `--accent:${acc};--on-accent:${contrast(lum(...rgb(acc)), 1) > 4.5 ? "#ffffff" : "#0c0e12"};`;
}
/* Everything that depends on the picture, as styles, without touching the page. */
function lookFor(wall) {
  const main = mainInk(wall), pale = lum(...main) > 0.18, out = new Map(), rules = [];
  const acc = state.accentMode === "custom" ? state.accentColor : (wall ? wall.accent : look.theme().accent) || (pale ? "#ffffff" : "#14161b"); // the theme's, the picture's, or yours
  const m = mixGlass({ left: 0, top: 0, right: innerWidth, bottom: innerHeight }, { ink: main, tint: state.tint, amount: state.tintAmount, blur: 24, wall });
  rules.push(`:root{${words(m)}--shade:${pale ? "0 0 0" : "255 255 255"};${accented(acc, pale)}color-scheme:${pale ? "dark" : "light"}}`);
  for (const p of shown()) { const d = safely(p, () => dress(p, wall, main)); if (d) { out.set(p.id, d); const own = d.css.match(/--ink:(\d+) (\d+) (\d+)/), other = own && lum(+own[1], +own[2], +own[3]) > 0.18 !== pale; rules.push(`#p-${p.id}{${d.css}--sh:${(d.sh || 0).toFixed(2)};${other ? accented(acc, !pale) : ""}}`); } }
  return { css: rules.join("\n"), pieces: out, pale };
}
export let ink = "white"; export const looks = new Map();
/* What you see of a piece: its pane if it has one, or else its words. */
export const seenAs = (id) => { const p = piece(id), at = rects.get(id), b = looks.get(id)?.box; return KINDS[p.t].bare && b && !flow ? { left: at.left - b.l, top: at.top - b.t, right: at.right + b.r, bottom: at.bottom + b.b } : at; };
/* Look again at what's behind everything, and dress every piece for it. */
export function adapt({ fade, live = false } = {}) {
  behindGlass(look.wall, !look.wall && shown().some((p) => p.letters === "glass") ? look.themePicture() : null);
  const now = lookFor(look.wall); LOOKS.textContent = now.css; ink = now.pale ? "white" : "black"; root.dataset.ink = ink; looks.clear();
  for (const p of shown()) { const d = now.pieces.get(p.id), e = elOf(p.id); if (!d) continue; looks.set(p.id, d); e.dataset.sh = d.sh ? "1" : "0"; e.dataset.bare = d.bare ? "1" : "0"; safely(p, () => putGlass(p, e, d, { fade, live })); if (!e.querySelector(":scope > .in > .oops")) safely(p, () => KINDS[p.t].dressed?.(e.querySelector(".in"), p, e, d)); }
  adapt.done = true; if (!live) remember();
}
function putGlass(p, e, d, o, wall) {
  const k = KINDS[p.t], spec = d.spec && { ...d.spec, ...around(d.spec.blur, wall) };
  if (k.glass) k.glass(e, spec, p, { ...o, open: d.open && { ...d.open, ...around(d.open.blur, wall) } }); else pane(e.querySelector(".skin"), spec, o);
}
/* One piece changed on its own: being dragged, or resized. */
export function redress(p, at, o = { live: true }) { if (at) rects.set(p.id, at); const main = mainInk(look.wall), d = dress(p, look.wall, main); if (d) { looks.set(p.id, d); putGlass(p, elOf(p.id), d, o); } }
/* The same glass for a panel that isn't part of the page: settings, a menu.
   Goes by where it will end up (`box`, if it isn't there yet), not where its
   opening animation has it now. */
export function dressPanel(e, { frost = 26, least = 0.5, box = null } = {}) {
  const skin = e.querySelector(":scope > .skin"); if (!skin) return; const b = box || { left: e.offsetLeft, top: e.offsetTop, right: e.offsetLeft + e.offsetWidth, bottom: e.offsetTop + e.offsetHeight }, main = mainInk(look.wall), m = mixGlass(b, { ink: main, tint: state.tint, amount: state.tintAmount, blur: 24, more: 1.2, least: state.liteGlass ? 0.95 : Math.max(least, look.wall ? 0 : 0.86) });
  const bends = state.surface === "glass" && !state.liteGlass, r = box?.r ?? (parseFloat(getComputedStyle(e).borderTopLeftRadius) || 0);
  e.style.cssText += `;${words(m)}${edges(bends)}`;
  pane(skin, look.wall && !state.liteGlass ? { ...place(b), r, ...around(frost), bend: bends ? state.bend : 0 } : null, { fade: 200 });
}

/* The color of a piece's words, and whether they're dark ones. */
const inkOf = (id) => { const c = getComputedStyle(elOf(id)).getPropertyValue("--ink").trim().split(/\s+/).map(Number); return c.length === 3 ? c : mainInk(look.wall); };
export const inDark = (id) => lum(...inkOf(id)) <= 0.18;

/* A small pane that comes and goes with a piece, like the words over the search
   box while you talk. It wears the piece's own colors. box: the most room it may
   take up in the window, k: how much bigger than its own pixels it's drawn. It's
   made for all of that once, so it can grow and shrink without being redrawn. */
export function dressBit(e, id, box, k) {
  const skin = e.querySelector(":scope > .skin"), p = piece(id) || {}, wall = look.wall && !state.liteGlass && !flow;
  const m = mixGlass(box, { ink: inkOf(id), tint: p.tint || state.tint, amount: p.tint ? p.tintAmount ?? 40 : state.tintAmount, blur: 22, more: 1.15, keepInk: true, least: wall ? 0.5 : 0.94 }); e.style.cssText += `;${words(m)}${edges(materialOf(p) === "glass" && wall)}`;
  pane(skin, wall ? { ...place(box), r: 0, ...around(22), bend: 0 } : null, { fade: 160, css: [(box.right - box.left) / k, (box.bottom - box.top) / k] });
}

/* The whole window, softened, behind the resting screen: one picture made once,
   where a live blur would be redone for every frame that moves. */
export function soften(e, blur) { pane(e.querySelector(":scope > .skin"), look.wall && !state.liteGlass ? { x: 0, y: 0, w: innerWidth, h: innerHeight, r: 0, ...around(blur), bend: 0 } : null, { live: true, fade: 300 }); }

/* How the next tab comes in. On a computer that couldn't keep up with it the last
   few times, everything simply fades in: see pace() in tab.js. */
export const entrance = () => { const gentle = (() => { try { return +localStorage.getItem("hzPace") >= 2; } catch { return false; } })(), as = (how) => (still() ? "none" : how !== "none" && gentle ? "fade" : how); return { enter: as(state.enter), arrive: as(state.arrive), gentle: gentle ? "1" : "0" }; };
/* The page as it would be over another picture. Small words get thicker on a busy
   one, and wider with that, so it's measured that way, and put back before
   anything is drawn. */
function over(wall, see) { const had = LOOKS.textContent; LOOKS.textContent = lookFor(wall).css; layout({ hold: true }); try { return see(lookFor(wall)); } finally { LOOKS.textContent = had; layout({ hold: true }); } }
/* Leave a note for boot.js so the next tab's very first frame looks right.
   When every tab gets another wallpaper, that note describes the one coming next. */
let coming = null; const soon = debounce(() => (globalThis.requestIdleCallback || setTimeout)(() => coming && state.rotate === "tab" && remember(coming)), 1200);
export function remember(next) {
  if (plain) return; if (next) coming = next; else if (coming && state.rotate === "tab") return soon();
  const probe = document.createElement("i"), data = { ...root.dataset, ready: undefined, open: undefined, arrange: undefined, rest: undefined, arrived: undefined, idle: "1", ...entrance(), cards: shown().some((p) => p.t in EXTRA) ? "1" : undefined }; let looksCSS = LOOKS.textContent;
  probe.setAttribute("style", root.getAttribute("style") || "");
  if (next) over(next, (l) => {
    looksCSS = l.css; look.frame(next, probe.style); Object.assign(data, { wall: "1", ink: l.pale ? "white" : "black" }); if (flow || state.liteGlass) return;
    const list = []; for (const p of shown()) { const d = l.pieces.get(p.id); if (d) putGlass(p, elOf(p.id), d, { list }, next); } getReady(next, list); // its glass too
  });
  const w = next || look.wall; try { localStorage.setItem("hzBoot", JSON.stringify({ data, css: probe.getAttribute("style"), low: look.lowCSS(w), shape: SHAPE.textContent, looks: looksCSS, own: $("hz-own")?.textContent, wall: w?.id, glass: w && glassKey(w) })); } catch { /* full or blocked */ }
}

/* ── Moving things ── Every move on the page uses the same few curves: quick to
   start and gentle to settle when something travels, plain ease-out when it
   appears. Only position and opacity ever move, so it stays smooth. */
export const EASE = { go: "cubic-bezier(.2,0,0,1)", io: "cubic-bezier(.45,0,.15,1)", in: "cubic-bezier(0,0,.2,1)", out: "cubic-bezier(.3,0,1,1)" };
export const still = () => state.motion !== "full" || matchMedia("(prefers-reduced-motion: reduce)").matches;
const seen = () => new Map(shown().map((p) => [p.id, elOf(p.id)?.getBoundingClientRect()]).filter(([, r]) => r));
/* Change the page however you like inside `fn`; everything glides from where it was. */
export async function glide(fn, ms = 520) {
  const was = still() ? null : seen(); await fn(); if (!was) return; let i = 0;
  for (const p of shown()) {
    const e = elOf(p.id), a = was.get(p.id), b = e.getBoundingClientRect(), o = { duration: ms, easing: EASE.go, delay: Math.min(90, i++ * 12), fill: "backwards" };
    if (!a) { e.animate([{ opacity: 0, transform: "scale(.94)" }, { opacity: 1, transform: "none" }], { ...o, easing: EASE.in, duration: ms * 0.7 }); continue; }
    const dx = (a.left + a.width / 2 - b.left - b.width / 2) / fit, dy = (a.top + a.height / 2 - b.top - b.height / 2) / fit, k = clamp(a.width / b.width || 1, 0.5, 2);
    if (Math.abs(dx) + Math.abs(dy) > 0.5 || Math.abs(k - 1) > 0.02) e.animate([{ transform: `translate(${dx}px,${dy}px) scale(${k})` }, { transform: "none" }], o);
  }
}
/* The wallpaper changed under the glass. */
look.onWall((had) => { if (rects.size) adapt({ fade: had && !still() ? 700 : 260 }); else behindGlass(look.wall); });
