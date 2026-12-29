/* ════════════════════════════════════════════════════════════════
   The glass, worked out in the background.

   A browser can blur what's behind something, but only Chrome can bend it,
   and doing either live means redoing it on every frame that anything moves.
   Horizon knows what's behind every piece: your wallpaper. So each pane is
   worked out once, here, off the page's own thread, and is a plain picture
   from then on. Sliding it around costs nothing, it looks the same in every
   browser, and nothing is left running while the page sits there.

   How a pane is made: the wallpaper, softened. Near an edge the glass curves
   like the rim of a thick lens, and light passing through it bends inward by
   Snell's law, a little more for blue than for red. The tint, the shine and
   the bright rim are CSS on top, so sliders for those never come back here.
   ════════════════════════════════════════════════════════════════ */
"use strict";

/* ── The wallpaper ── kept small: once softened it holds no finer detail */
const FULL = 1280;
let pic = null;                      // { key, w, h, d }  RGBA
let soft = [];                       // parts of it, softened: { id, x, y, w, h, W, H, d }

async function load({ key, blob, small, pixels }) {
  if (pic?.key === key) return;
  soft = [];
  if (pixels) { pic = { key, w: pixels.width, h: pixels.height, d: pixels.data }; return; }
  const b = await createImageBitmap(small || blob), s = Math.min(1, FULL / b.width), w = Math.round(b.width * s), h = Math.round(b.height * s);
  const c = new OffscreenCanvas(w, h), x = c.getContext("2d", { willReadFrequently: true }); x.imageSmoothingQuality = "high"; x.drawImage(b, 0, 0, w, h); b.close();
  pic = { key, w, h, d: x.getImageData(0, 0, w, h).data };
  if (!small && s < 0.9) return () => c.convertToBlob({ type: "image/webp", quality: 0.92 }).then((small) => postMessage({ small, key })); // for next time
}

/* Three quick box blurs look like one slow, smooth one. */
function sweep(src, out, n, lines, step, jump, r) {
  const k = 1 / (2 * r + 1), back = r * step, ahead = (r + 1) * step;
  for (let l = 0; l < lines; l++) for (let c = 0; c < 3; c++) {
    const at = l * jump + c, last = at + (n - 1) * step, first = src[at], end = src[last]; let sum = first * (r + 1), o = at;
    for (let i = 1; i <= r; i++) sum += i < n ? src[at + i * step] : end;
    for (let i = 0; i < n; i++, o += step) { out[o] = sum * k; sum += (i + r + 1 < n ? src[o + ahead] : end) - (i >= r ? src[o - back] : first); }
  }
}
function boxes(a, w, h, r, times) { r = Math.min(r, w - 1, h - 1); const b = new Float32Array(a.length); for (let n = 0; n < times; n++) { sweep(a, b, w, h, 3, w * 3, r); sweep(b, a, h, w, w * 3, 3, r); } return a; }
/* The wallpaper at a given softness (in its own pixels), colors a touch richer
   the way they are through real glass, and with your own dimming applied. Only
   the part that's asked for: `at` is its left, top, right and bottom. */
function softened(sigma, dim, rich, at, rough = 0) {
  const n = Math.max(1, Math.floor(sigma / (rough || 2.4))), W = Math.max(2, Math.floor(pic.w / n)), H = Math.max(2, Math.floor(pic.h / n)), rad = Math.round(sigma / n - 0.5), m = 3 * Math.max(0, rad) + 3, id = `${sigma.toFixed(1)}|${dim}|${rich}|${n}`;
  const from = (v, hi) => Math.min(hi - 2, Math.max(0, Math.floor(v / n) - m)), to = (v, lo, hi) => Math.max(lo + 2, Math.min(hi, Math.ceil(v / n) + m)), x0 = from(at[0], W), y0 = from(at[1], H), x1 = to(at[2], x0, W), y1 = to(at[3], y0, H);
  const had = soft.find((s) => s.id === id && s.x <= x0 && s.y <= y0 && s.x + s.w >= x1 && s.y + s.h >= y1); if (had) return had;
  const w = x1 - x0, h = y1 - y0, a = new Float32Array(w * h * 3), d = pic.d, k = (1 - dim) / (n * n);
  for (let y = y0, o = 0; y < y1; y++) for (let x = x0; x < x1; x++, o += 3) {
    let r = 0, g = 0, b = 0; for (let j = 0; j < n; j++) for (let i = 0, p = ((y * n + j) * pic.w + x * n) * 4; i < n; i++, p += 4) { r += d[p]; g += d[p + 1]; b += d[p + 2]; }
    r *= k; g *= k; b *= k; const l = 0.2126 * r + 0.7152 * g + 0.0722 * b; a[o] = Math.min(255, Math.max(0, l + (r - l) * rich)); a[o + 1] = Math.min(255, Math.max(0, l + (g - l) * rich)); a[o + 2] = Math.min(255, Math.max(0, l + (b - l) * rich));
  }
  const out = { id, x: x0, y: y0, w, h, W, H, d: rad > 0 ? boxes(a, w, h, rad, rough ? 2 : 3) : a }; soft.push(out); if (soft.length > 16) soft.shift(); return out;
}

/* ── Bending ──
   Across the rim the surface falls away like a quarter circle. How far each
   color lands from where it entered, for every distance from the edge. */
const STEPS = 256, bendOf = (ior) => Float32Array.from({ length: STEPS + 1 }, (_, i) => { const s = Math.min(0.998, 1 - i / STEPS); return Math.tan(Math.asin(s) - Math.asin(s / ior)); });
const BENDS = [bendOf(1.46), bendOf(1.5), bendOf(1.55)]; // red, green, blue

/* Where a spot on the screen falls on the softened wallpaper, which fills the
   window the way `object-fit: cover` does. fx and fy: which part of it shows. */
function mapping(s, W, H, zoom, fx, fy) { const k = Math.max(W / s.W, H / s.H) * zoom; return { k: 1 / k, x: (s.W - W / k) * fx - 0.5 - s.x, y: (s.H - H / k) * fy - 0.5 - s.y }; }
/* …and which part of the picture lies behind a spot on the screen. */
function under(x, y, w, h, more, W, H, zoom, fx, fy) { const m = mapping({ W: pic.w, H: pic.h, x: 0, y: 0 }, W, H, zoom, fx, fy); return [(x - more) * m.k + m.x, (y - more) * m.k + m.y, (x + w + more) * m.k + m.x, (y + h + more) * m.k + m.y]; }
function pick(s, x, y, c) { // one color at one spot, blended from its four neighbours
  x = x < 0 ? 0 : x > s.w - 1.001 ? s.w - 1.001 : x; y = y < 0 ? 0 : y > s.h - 1.001 ? s.h - 1.001 : y;
  const i = x | 0, j = y | 0, u = x - i, v = y - j, d = s.d, a = (j * s.w + i) * 3 + c, b = a + s.w * 3;
  return (d[a] * (1 - u) + d[a + 3] * u) * (1 - v) + (d[b] * (1 - u) + d[b + 3] * u) * v;
}

/* A pane at (x, y), w × h, with corners of radius r. `q` is how many pixels to
   work out per screen pixel: fewer while something is being dragged. */
function pane({ x, y, w, h, r, blur, bend, W, H, dim = 0, zoom = 1, fx = 0.5, fy = 0.5, rich = 1.3, q = 1, own = 0, more = 4 }) { // own: blur you've put on the wallpaper itself. more: a wider part, while it's being dragged
  const cw = Math.max(1, Math.round(w * q)), ch = Math.max(1, Math.round(h * q)), out = new Uint8ClampedArray(cw * ch * 4);
  const unit = Math.max(W / pic.w, H / pic.h) * zoom, at = under(x, y, w, h, more, W, H, zoom, fx, fy), s = softened(Math.max(0, blur / unit), dim, rich, at), m = mapping(s, W, H, zoom, fx, fy), sw = s.w * 3, d = s.d;
  // Frosted in the middle, clear at the rim, so you can see it bend.
  const rim = bend && blur > 1.5 ? softened(Math.max(1, own) / unit, dim, rich, at) : s, n = mapping(rim, W, H, zoom, fx, fy);
  const hw = w / 2, hh = h / 2, R = Math.min(r, hw, hh), band = Math.min(12 + bend * 0.3, Math.min(hw, hh) * 0.72), depth = band * bend * 0.021, inner = bend ? band : 0, step = 1 / q;
  let seed = 1;
  for (let j = 0, o = 0; j < ch; j++) {
    const py = (j + 0.5) * step, dy = py - hh, ay = Math.abs(dy) - (hh - R), nearY = Math.min(py, h - py) < inner, side = ay > 0 ? Math.max(R, inner) : inner;
    const Y = (y + py) * m.k + m.y, fy = Y < 0 ? 0 : Y > s.h - 1.001 ? s.h - 1.001 : Y, jy = fy | 0, v = fy - jy, row = jy * sw;
    for (let i = 0; i < cw; i++, o += 4) {
      const px = (i + 0.5) * step; seed = (seed * 16807) % 2147483647; const grain = (seed & 255) / 255; // hides banding in long, soft shades
      if (nearY || px < side || w - px < side) {
        const dx = px - hw, ax = Math.abs(dx) - (hw - R); let e, nx = 0, ny = 0;
        if (ax > 0 && ay > 0) { const l = Math.sqrt(ax * ax + ay * ay) || 1e-6; e = R - l; nx = ax / l; ny = ay / l; } else if (ax > ay) { e = R - ax; nx = 1; } else { e = R - ay; ny = 1; }
        if (e < inner) {
          if (dx < 0) nx = -nx; if (dy < 0) ny = -ny;
          const f = e <= 0 ? 0 : e / inner, t = f * STEPS, ti = t | 0, tf = t - ti, frost = rim === s ? 1 : f < 0.25 ? 0 : f > 0.95 ? 1 : (f - 0.25) / 0.7;
          for (let c = 0; c < 3; c++) {
            const B = BENDS[c], kk = (B[ti] + ((B[ti + 1] ?? 0) - B[ti]) * tf) * depth, sx = x + px - nx * kk, sy = y + py - ny * kk;
            out[o + c] = (frost > 0 ? pick(s, sx * m.k + m.x, sy * m.k + m.y, c) * frost : 0) + (frost < 1 ? pick(rim, sx * n.k + n.x, sy * n.k + n.y, c) * (1 - frost) : 0) + grain;
          }
          out[o + 3] = 255; continue;
        }
      }
      const X = (x + px) * m.k + m.x, fx = X < 0 ? 0 : X > s.w - 1.001 ? s.w - 1.001 : X, ix = fx | 0, u = fx - ix, a = row + ix * 3, b = a + sw, p = (1 - u) * (1 - v), qq = u * (1 - v), rr = (1 - u) * v, ss = u * v;
      out[o] = d[a] * p + d[a + 3] * qq + d[b] * rr + d[b + 3] * ss + grain; out[o + 1] = d[a + 1] * p + d[a + 4] * qq + d[b + 1] * rr + d[b + 4] * ss + grain; out[o + 2] = d[a + 2] * p + d[a + 5] * qq + d[b + 2] * rr + d[b + 5] * ss + grain; out[o + 3] = 255;
    }
  }
  return new ImageData(out, cw, ch);
}

/* ── Letters made of glass ──
   The page draws the words as a flat shape. From how deep each spot lies
   inside a letter comes the curve of its surface, and from that, what it
   bends and where it catches the light. `fill` is how much white is mixed in:
   the page asks for as much as it takes to read. */
const LX = -0.55, LY = -0.835;       // the light: top left, everywhere on the page
/* Exact distance to the nearest edge: one sweep down the columns, one along the
   rows (Felzenszwalb and Huttenlocher's method). */
function depths(a, w, h) {
  const f = new Float32Array(w * h), N = Math.max(w, h), v = new Int32Array(N), z = new Float32Array(N + 1), g = new Float32Array(N);
  for (let i = 0; i < f.length; i++) { const c = a[i * 4 + 3]; f[i] = c < 3 ? 0 : c > 252 ? 1e6 : (c / 255) ** 2; }
  const line = (at, step, n) => {
    let any = false; for (let i = 0, p = at; i < n; i++, p += step) { g[i] = f[p]; if (g[i]) any = true; } if (!any) return;
    let k = 0; v[0] = 0; z[0] = -1e9; z[1] = 1e9;
    for (let q = 1; q < n; q++) { let s; for (;;) { const p = v[k]; s = (g[q] + q * q - g[p] - p * p) / (2 * (q - p)); if (s > z[k] || !k) break; k--; } if (s <= z[k]) { v[k] = q; z[k + 1] = 1e9; } else { v[++k] = q; z[k] = s; z[k + 1] = 1e9; } }
    k = 0; for (let q = 0, p = at; q < n; q++, p += step) { while (z[k + 1] < q) k++; const t = v[k]; f[p] = (q - t) * (q - t) + g[t]; }
  };
  for (let x = 0; x < w; x++) line(x, w, h);
  for (let y = 0; y < h; y++) line(y * w, 1, w);
  for (let i = 0; i < f.length; i++) f[i] = Math.sqrt(f[i]);
  return f;
}
function letters({ mask, x, y, W, H, q, blur, bend, dim = 0, zoom = 1, fx = 0.5, fy = 0.5, fill, dark = false, over = null }) { // over: a tint already lying behind the words
  const { width: w, height: h, data } = mask, dist = depths(data, w, h), out = new Uint8ClampedArray(w * h * 4);
  const unit = Math.max(W / pic.w, H / pic.h) * zoom, s = softened(Math.max(0, blur / unit), dim, 1.3, under(x, y, w / q, h / q, 4 + bend / 2, W, H, zoom, fx, fy), 1), m = mapping(s, W, H, zoom, fx, fy); let deep = 0; for (const v of dist) if (v > deep) deep = v;
  const band = Math.max(2 * q, Math.min(deep * 0.95, 13 * q)), push = 0.45 * bend * m.k, ink = dark ? 10 : 255, D = (i) => Math.min(dist[i], band), size = Math.max(1, h);
  for (let j = 0, i = 0; j < h; j++) for (let k = 0; k < w; k++, i++) {
    const a = data[i * 4 + 3]; if (!a) continue; const l = k > 0 ? i - 1 : i, r = k < w - 1 ? i + 1 : i, u = j > 0 ? i - w : i, d = j < h - 1 ? i + w : i, l2 = k > 1 ? i - 2 : l, r2 = k < w - 2 ? i + 2 : r, u2 = j > 1 ? i - 2 * w : u, d2 = j < h - 2 ? i + 2 * w : d;
    let nx = -(D(r) - D(l)) * 0.6 - (D(r2) - D(l2)) * 0.2, ny = -(D(d) - D(u)) * 0.6 - (D(d2) - D(u2)) * 0.2; const g = Math.hypot(nx, ny); if (g > 1) { nx /= g; ny /= g; }
    const e = dist[i], t = Math.min(1, e / band) * STEPS, off = BENDS[1][t | 0] * push, X = (x + (k + 0.5) / q) * m.k + m.x - nx * off, Y = (y + (j + 0.5) / q) * m.k + m.y - ny * off, facing = nx * LX + ny * LY;
    // bright near the top, clearer through the middle, a little light pooling at the foot
    const v = j / size, sheen = v < 0.55 ? 0.3 * (1 - v / 0.55) : 0.14 * ((v - 0.55) / 0.45), edge = Math.max(0, 1 - Math.abs(e / q - 1) / 1.5), rim = edge * (0.3 + 0.7 * Math.abs(facing) ** 1.6 * (facing > 0 ? 1 : 0.6)) + Math.exp(-e / (q * 4.5)) * 0.16 * Math.max(0, facing);
    const white = 1 - (1 - fill) * (1 - sheen * (1 - fill)) * (1 - Math.min(1, rim)), shade = 1 - 0.2 * Math.max(0, -facing) * Math.exp(-(((e / q - 4) / 3) ** 2)) * (1 - fill), o = i * 4;
    for (let c = 0; c < 3; c++) { let b = Math.min(255, pick(s, X, Y, c) * 1.1); if (over) b += (over[c] - b) * over[3]; out[o + c] = (b + (ink - b) * white) * shade; } out[o + 3] = a;
  }
  return new ImageData(out, w, h);
}

/* ── One job at a time ── a newer request for the same pane replaces one still waiting */
const waiting = new Map(); let busy = false, later = null;
async function work() {
  if (busy) return; busy = true;
  while (waiting.size) {
    const [id, m] = waiting.entries().next().value; waiting.delete(id);
    try {
      if (m.do === "wall") { later = await load(m); postMessage({ id, seq: m.seq, ready: m.key }); continue; }
      if (!pic || pic.key !== m.key) { postMessage({ id, seq: m.seq }); continue; }
      const img = m.do === "letters" ? letters(m) : pane(m);
      if (m.file) { // to be kept
        const c = new OffscreenCanvas(img.width, img.height); c.getContext("2d").putImageData(img, 0, 0); postMessage({ id, seq: m.seq, file: await c.convertToBlob({ type: "image/webp", quality: 0.96 }) }); continue;
      }
      const b = await createImageBitmap(img); postMessage({ id, seq: m.seq, img: b }, [b]);
    } catch (e) { postMessage({ id, seq: m.seq, error: String(e?.message || e) }); }
    await 0;
  }
  busy = false; later?.().catch(() => {}); later = null;
}
if (typeof WorkerGlobalScope !== "undefined") onmessage = ({ data }) => { waiting.delete(data.id); waiting.set(data.id, data); work(); };
