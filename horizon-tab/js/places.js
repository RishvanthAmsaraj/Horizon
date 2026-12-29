/* The geometry behind arranging: which edge a piece should be tied to, moving
   the others aside when one grows, and finding an empty spot. Only loaded when
   you change the layout. Everything here is plain arithmetic on rectangles in
   screen pixels: { left, top, right, bottom }. */
const W = (r) => r.right - r.left, H = (r) => r.bottom - r.top, midX = (r) => (r.left + r.right) / 2, midY = (r) => (r.top + r.bottom) / 2;
export const overlap = (a, b, by = 0) => a.left < b.right - by && b.left < a.right - by && a.top < b.bottom - by && b.top < a.bottom - by;
const spread = (r, by) => ({ left: r.left - by, top: r.top - by, right: r.right + by, bottom: r.bottom + by });
const beside = (a, b) => Math.min(a.right, b.right) - Math.max(a.left, b.left) > Math.min(W(a), W(b)) * 0.2; // one above the other

/* Which edges each piece belongs to. Things right by an edge stay with it.
   Things that sit close together are one group and share an answer, so a column
   never comes apart on a taller window. */
export function tie(rects, w, h, rem = 16) {
  const ids = [...rects.keys()], group = new Map(ids.map((i) => [i, i])), root = (i) => (group.get(i) === i ? i : root(group.get(i))), hug = 2.2 * rem, out = new Map();
  const edges = new Map(ids.map((i) => { const r = rects.get(i); return [i, { l: r.left < hug, r: w - r.right < hug, t: r.top < hug, b: h - r.bottom < hug }]; }));
  const corner = (i) => { const e = edges.get(i), r = rects.get(i); return (e.l || e.r) && (e.t || e.b) && W(r) < w * 0.5; }; // alone in its corner
  for (const a of ids) for (const b of ids) if (a < b && !corner(a) && !corner(b) && overlap(spread(rects.get(a), 1.6 * rem), spread(rects.get(b), 1.6 * rem))) group.set(root(a), root(b));
  const boxes = new Map(); for (const i of ids) { const k = root(i), r = rects.get(i), b = boxes.get(k); boxes.set(k, b ? { left: Math.min(b.left, r.left), top: Math.min(b.top, r.top), right: Math.max(b.right, r.right), bottom: Math.max(b.bottom, r.bottom) } : { ...r }); }
  for (const i of ids) {
    const r = rects.get(i), g = boxes.get(root(i)), acrossMid = g.left < w * 0.46 && g.right > w * 0.54, downMid = g.top < h * 0.44 && g.bottom > h * 0.56, off = midX(g) - w / 2;
    const side = Math.abs(off) < w * 0.02 || (acrossMid && Math.abs(off) < w * 0.16) ? "c" : off < 0 ? "l" : "r";
    const v = downMid ? (midY(r) < h / 2 ? "u" : "d") : midY(g) < h / 2 ? (g.top < h * 0.3 ? "t" : "u") : g.bottom > h * 0.7 ? "b" : "d";
    out.set(i, { h: side, v });
  }
  return out;
}
/* Write a rectangle down as a position tied to those edges. */
export function put(p, r, w, h, rem) {
  const x = { l: r.left, r: w - r.right, c: midX(r) - w / 2 }[p.h || "c"], y = { t: r.top, b: h - r.bottom, u: r.bottom - h / 2, d: r.top - h / 2 }[p.v], round = (v) => Math.round((v / rem) * 1000) / 1000;
  p.x = round(x); p.y = round(y); if (Math.abs(p.x) < 0.03 && (p.h || "c") === "c") p.x = 0; if (!p.x) delete p.x; if (p.h === "c") delete p.h; return p;
}

/* Everything stacked against `id`, going one way (-1 up, 1 down), nearest first. */
export function column(id, rects, way, reach) {
  const out = []; let from = rects.get(id), left = [...rects].filter(([i]) => i !== id);
  for (;;) { const next = left.filter(([, r]) => beside(r, from) && (way > 0 ? midY(r) > midY(from) && r.top - from.bottom < reach : midY(r) < midY(from) && from.top - r.bottom < reach)).sort((a, b) => way * (midY(a[1]) - midY(b[1])))[0]; if (!next) return out; out.push(next[0]); from = next[1]; left = left.filter((x) => x !== next); }
}
/* `id` changed from `was` to `now` (null if it's gone). Its column keeps the same
   gaps. Returns how far each of the others should move, up or down. */
export function ripple(id, was, now, rects, reach) {
  const move = new Map(), all = new Map(rects); if (was) all.set(id, was); else all.set(id, now); const up = column(id, all, -1, reach), down = column(id, all, 1, reach);
  if (was && now) { for (const i of up) move.set(i, now.top - was.top); for (const i of down) move.set(i, now.bottom - was.bottom); }
  else if (was) { if (up.length && down.length) { const gap = Math.max(0, Math.min(rects.get(down[0]).top - rects.get(up[0]).bottom - 26, H(was) + 26)); for (const i of up) move.set(i, gap / 2); for (const i of down) move.set(i, -gap / 2); } }
  else { // it's new here: open up just enough room
    let edge = now.top; for (const i of up) { const r = rects.get(i), d = Math.min(0, edge - 16 - r.bottom); if (d) move.set(i, d); edge = r.top + d; } edge = now.bottom; for (const i of down) { const r = rects.get(i), d = Math.max(0, edge + 16 - r.top); if (d) move.set(i, d); edge = r.bottom + d; }
  }
  return move;
}
/* The empty spot of this size nearest to where you'd look for it. */
export function freeSpot(w, h, rects, winW, winH, want = [winW / 2, winH / 2]) {
  let best = null; const step = 24, m = 20; for (let y = m; y + h <= winH - m; y += step) for (let x = m; x + w <= winW - m; x += step) { const r = { left: x, top: y, right: x + w, bottom: y + h }, d = Math.hypot(x + w / 2 - want[0], (y + h / 2 - want[1]) * 1.3); if (best && d >= best.d) continue; if ([...rects.values()].every((o) => !overlap(spread(r, 9), o))) best = { d, r }; }
  return best?.r || { left: (winW - w) / 2, top: (winH - h) / 2, right: (winW + w) / 2, bottom: (winH + h) / 2 };
}
/* Lines to snap to while dragging: the window's middle and margins, the edges
   and middles of everything else, and the spacing already used between them.
   The window's middle wins over a neighbor that's a pixel or two off it. */
export function snap(r, others, winW, winH, { near = 7, margin = 20 } = {}) {
  const w = W(r), h = H(r), xs = [[winW / 2 - w / 2, winW / 2], [margin, margin], [winW - margin - w, winW - margin]], ys = [[winH / 2 - h / 2, winH / 2], [margin, margin], [winH - margin - h, winH - margin]];
  for (const o of others) {
    for (const [at, line] of [[o.left, o.left], [o.right - w, o.right], [midX(o) - w / 2, midX(o)]]) xs.push([at, line]); for (const [at, line] of [[o.top, o.top], [o.bottom - h, o.bottom], [midY(o) - h / 2, midY(o)]]) ys.push([at, line]);
    for (const a of others) if (a !== o && beside(a, o)) { const gap = o.top - a.bottom; if (gap > 4 && gap < 90) for (const b of others) if (beside(b, r)) { ys.push([b.bottom + gap, null, b.bottom, gap]); ys.push([b.top - gap - h, null, b.top, -gap]); } }
  }
  const pick = (list, v) => list.filter(([at]) => Math.abs(at - v) <= near).sort((a, b) => Math.abs(a[0] - v) - Math.abs(b[0] - v) || (a[1] === null) - (b[1] === null))[0];
  const x = Math.abs(xs[0][0] - r.left) <= near ? xs[0] : pick(xs, r.left), y = pick(ys, r.top), left = x ? x[0] : r.left, top = y ? y[0] : r.top; return { rect: { left, top, right: left + w, bottom: top + h }, x: x?.[1] ?? null, y: y?.[1] ?? null, gap: y && y[1] === null ? [y[2], y[3]] : null };
}
