/* ════════════════════════════════════════════════════════════════
   Color and pictures: themes, wallpapers, measuring what's behind a spot on
   the page, and working out how much help the words there need.

   The readability rule: words never change to gray to cope with a
   background. The words stay white (or near-black on a bright, calm
   picture) and what's *behind* them adapts instead. solve() finds the
   smallest amount that works, so a dark, simple wallpaper is left alone.
   js/pieces.js applies it to each piece.
   ════════════════════════════════════════════════════════════════ */
import { state, walls } from "./store.js";
import { $, clamp, note, calm } from "./util.js";
import { recall } from "./glass.js";

const root = document.documentElement;

/* ── Themes ── base color, three soft lights, and an accent */
export const THEMES = {
  slate: { label: "Slate", base: "#0b0d10", orbs: ["#4d5764", "#434b57", "#626c7a"], o: 0.72 },
  midnight: { label: "Midnight", base: "#000000", orbs: null },
  navy: { label: "Navy", base: "#001738", orbs: ["#1f4fb0", "#2a55c0", "#153a80"], o: 0.6, accent: "#9cc9ff" },
  forest: { label: "Forest", base: "#06170f", orbs: ["#1d6a49", "#2b7d5a", "#0f4630"], o: 0.55, accent: "#86e5b8" },
  sunset: { label: "Sunset", base: "#170d30", orbs: ["#c9512f", "#a92a7c", "#4a2bb8"], o: 0.6, accent: "#ffb48a" },
  modern: { label: "Modern", base: "#0d0d0d", orbs: ["#ff6a2a", "#e62a7a", "#7a2dff"], o: 0.42, accent: "#ff8a4c" },
  "modern-day": { base: "#f8f6f0", orbs: ["#ffb37a", "#ff8fb3", "#c9a0ff"], o: 0.5, accent: "#b83e00" },
  ivory: { label: "Ivory", base: "#f3f1ed", orbs: ["#c9ad80", "#ba9a6c", "#a88857"], o: 0.45, accent: "#7d4f16" },
  custom: { label: "Custom" },
};
const daytime = () => { const h = new Date().getHours(); return h >= 6 && h < 20; };
export function theme() {
  const t = state.theme;
  if (t === "modern") return THEMES[daytime() ? "modern-day" : "modern"];
  if (t === "custom") {
    const a = state.customAccent, b = state.customBg;
    return { base: b, orbs: [mix(a, b, 0.45), mix(a, b, 0.6), mix(a, b, 0.35)], o: 0.6, accent: a };
  }
  return THEMES[t] || THEMES.slate;
}

/* ── Color arithmetic ── */
export const rgb = (h) => { h = h.replace("#", ""); if (h.length < 6) h = [...h.slice(0, 3)].map((c) => c + c).join(""); return [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16) || 0); };
export const hex = (c) => "#" + c.map((v) => Math.round(clamp(v, 0, 255)).toString(16).padStart(2, "0")).join("");
export function mix(a, b, t) { const x = rgb(a), y = rgb(b); return hex(x.map((v, i) => v + (y[i] - v) * t)); }
const LIN = Float32Array.from({ length: 256 }, (_, i) => { const c = i / 255; return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; });
export const lum = (r, g, b) => 0.2126 * LIN[r | 0] + 0.7152 * LIN[g | 0] + 0.0722 * LIN[b | 0];
export const contrast = (a, b) => (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);

/* Averaging a picture's reds gives a muddy red; keep the hue, restore the life. */
function vivid([r, g, b]) { const hi = Math.max(r, g, b), lo = Math.min(r, g, b), k = Math.max(1, 0.62 / ((hi - lo) / hi || 1)), up = 235 / hi; return hex([r, g, b].map((v) => (hi - (hi - v) * k) * up)); }

/* Smallest opacity of `tint` over these samples that keeps ink readable on
   (nearly) all of them. WCAG contrast, solved by halving. */
export function solve(cells, tint, inkL, target, share = 0.96) {
  if (!cells.length) return 0;
  const [tr, tg, tb] = tint, need = cells.length * share;
  const ok = (a) => { let n = 0; for (const c of cells) if (contrast(inkL, lum(c[0] + (tr - c[0]) * a, c[1] + (tg - c[1]) * a, c[2] + (tb - c[2]) * a)) >= target) n++; return n >= need; };
  if (ok(0)) return 0;
  let lo = 0, hi = 1; for (let i = 0; i < 8; i++) { const m = (lo + hi) / 2; if (ok(m)) hi = m; else lo = m; }
  return hi;
}

/* ── Wallpapers ── */
export let wall = null; // the picture on screen: { id, blob, low, gw, gh, grid, w, h, accent }
let shownURL = null;

/* Shrink a picture to screen size and measure it: a 128-wide color map,
   plus how busy each spot is. Done once, when it's added. */
export async function measure(source, { id, name = "", keep = null } = {}) {
  const max = clamp(Math.max(screen.width, screen.height) * (devicePixelRatio || 1), 1920, 3840);
  const s = Math.min(1, max / Math.max(source.width, source.height)), w = Math.round(source.width * s), h = Math.round(source.height * s);
  let blob = keep;
  if (!blob || s < 1) { const c = new OffscreenCanvas(w, h), x = c.getContext("2d"); x.imageSmoothingQuality = "high"; x.drawImage(source, 0, 0, w, h); blob = await c.convertToBlob({ type: "image/webp", quality: 0.88 }); }
  const gw = 128, gh = Math.max(16, Math.round((gw * h) / w)), k = 4;
  const c = new OffscreenCanvas(gw * k, gh * k), x = c.getContext("2d", { willReadFrequently: true }); x.imageSmoothingQuality = "high"; x.drawImage(source, 0, 0, gw * k, gh * k);
  const d = x.getImageData(0, 0, gw * k, gh * k).data, grid = new Uint8Array(gw * gh * 4), hues = new Map();
  for (let cy = 0; cy < gh; cy++) for (let cx = 0; cx < gw; cx++) {
    let r = 0, g = 0, b = 0, y1 = 0, y2 = 0;
    for (let j = 0; j < k; j++) for (let i = 0; i < k; i++) { const p = ((cy * k + j) * gw * k + cx * k + i) * 4, Y = 0.299 * d[p] + 0.587 * d[p + 1] + 0.114 * d[p + 2]; r += d[p]; g += d[p + 1]; b += d[p + 2]; y1 += Y; y2 += Y * Y; }
    const n = k * k, o = (cy * gw + cx) * 4; r /= n; g /= n; b /= n;
    grid[o] = r; grid[o + 1] = g; grid[o + 2] = b; grid[o + 3] = Math.min(255, Math.sqrt(Math.max(0, y2 / n - (y1 / n) ** 2)) * 4);
    // vote for an accent: vivid, mid-bright colors count most
    const hi = Math.max(r, g, b), lo = Math.min(r, g, b), sat = hi ? (hi - lo) / hi : 0, v = hi / 255;
    if (sat > 0.35 && v > 0.3) { const hue = hi === r ? ((g - b) / (hi - lo) + 6) % 6 : hi === g ? (b - r) / (hi - lo) + 2 : (r - g) / (hi - lo) + 4, key = Math.round(hue * 3), e = hues.get(key) || [0, 0, 0, 0], q = sat * sat * v; hues.set(key, [e[0] + q, e[1] + r * q, e[2] + g * q, e[3] + b * q]); }
  }
  const top = [...hues.values()].sort((a, b) => b[0] - a[0])[0], accent = top && top[0] > gw * gh * 0.012 ? vivid([1, 2, 3].map((i) => top[i] / top[0])) : null;
  const tw = 240, tc = new OffscreenCanvas(tw, 150), tx = tc.getContext("2d"), q = Math.max(tw / w, 150 / h); tx.imageSmoothingQuality = "high"; tx.drawImage(source, (tw - w * q) / 2, (150 - h * q) / 2, w * q, h * q);
  return { id, name, blob, thumb: await tc.convertToBlob({ type: "image/webp", quality: 0.8 }), haze: haze(grid, gw, gh), w, h, gw, gh, grid, accent, added: Date.now() };
}
/* The first thing you see on a new tab, before the picture itself is ready: a
   tiny copy that's so soft already, it can fill a window without showing its
   pixels. Blurring it on the page instead would be redone for the whole window
   every time anything changed, and that's what used to make opening a tab stutter. */
function haze(grid, w, h) {
  let a = new Float32Array(w * h * 3), b = new Float32Array(a.length); for (let i = 0, o = 0; i < grid.length; i += 4, o += 3) { a[o] = grid[i]; a[o + 1] = grid[i + 1]; a[o + 2] = grid[i + 2]; }
  const r = 3, at = (v, n) => (v < 0 ? 0 : v >= n ? n - 1 : v), sweep = (n, lines, step, jump) => { for (let l = 0; l < lines; l++) for (let c = 0; c < 3; c++) { let sum = 0; for (let k = -r; k <= r; k++) sum += a[(l * jump + at(k, n) * step) * 3 + c]; for (let i = 0; i < n; i++) { b[(l * jump + i * step) * 3 + c] = sum / (2 * r + 1); sum += a[(l * jump + at(i + r + 1, n) * step) * 3 + c] - a[(l * jump + at(i - r, n) * step) * 3 + c]; } } [a, b] = [b, a]; };
  for (let n = 0; n < 2; n++) { sweep(w, h, 1, w); sweep(h, w, w, 1); }
  const c = Object.assign(document.createElement("canvas"), { width: w, height: h }), x = c.getContext("2d"), d = x.createImageData(w, h); for (let i = 0, o = 0; o < a.length; i += 4, o += 3) { d.data[i] = a[o]; d.data[i + 1] = a[o + 1]; d.data[i + 2] = a[o + 2]; d.data[i + 3] = 255; } x.putImageData(d, 0, 0);
  return c.toDataURL("image/webp", 0.97);
}

export async function addPicture(file) {
  let bmp; try { bmp = await createImageBitmap(file); } catch { throw new Error("That file couldn't be opened as a picture. Try a JPG, PNG or WebP."); }
  const rec = await measure(bmp, { id: "pic:" + Date.now().toString(36), name: file.name || "Picture" }); bmp.close?.();
  await walls.put(rec); return rec;
}
/* The bundled and drawn-on-the-spot wallpapers go through the same path. */
export const BUILT_IN = [["circles", "Circles"], ["scene:sunrise", "Sunrise"], ["scene:ridges", "Ridges"], ["scene:aurora", "Aurora"], ["scene:dunes", "Dunes"], ["scene:contours", "Contours"]];
async function make(id) {
  let bmp, keep = null;
  if (id === "circles") { keep = await (await fetch("assets/circles.webp")).blob(); bmp = await createImageBitmap(keep); }
  else { const { drawScene } = await import("./scenes.js"); bmp = drawScene(id, 2560, 1440); }
  const rec = await measure(bmp, { id, keep }); await walls.put(rec); return rec;
}
/* 1.x kept one picture as text under the key "***". Bring it along once. */
export async function importOldPicture(ext) {
  try {
    const old = (await ext.storage.local.get("***"))["***"]; if (typeof old !== "string" || !old.startsWith("data:image/")) return null;
    const rec = await measure(await createImageBitmap(await (await fetch(old)).blob()), { id: "pic:old", name: "Your background" });
    await walls.put(rec); return rec.id;
  } catch { return null; }
}

/* Put a wallpaper on screen. The soft copy is already there from the first frame;
   the real one comes into focus over it. On a new tab it waits for the rest of
   the page, so everything arrives together (arrive() in tab.js). */
const LOW = $("hz-low") || document.head.appendChild(Object.assign(document.createElement("style"), { id: "hz-low" })); let waiting = false;
export const lowCSS = (rec) => (rec ? `.low{background-image:url("${rec.haze}")}` : "");
export function showPicture() { if (waiting) root.dataset.ready = "1"; waiting = false; }
export async function showWall(id = wallToShow()) {
  const img = $("wallImg");
  if (!id || id === "none") { const had = wall; wall = null; waiting = false; delete root.dataset.wall; img.removeAttribute("src"); LOW.textContent = ""; if (calm.now) delete root.dataset.enter; paintTheme(); changed(had); return; }
  let rec = null, silent = false; try { rec = await walls.get(id); } catch (e) { note("wallpaper", e); silent = true; }
  if (!rec) { try { rec = id.startsWith("pic:") ? null : await make(id); } catch (e) { note("wallpaper " + id, e); } }
  if (!rec && id !== state.wall) return showWall(state.wall); // lined up, and then deleted
  if (!rec) { if (!silent) state.wall = "none"; return showWall("none"); } // no answer isn't the same as no picture: next time it may be back
  if (!rec.haze) { rec.haze = haze(rec.grid, rec.gw, rec.gh); delete rec.low; const w = rec; calm.then(() => walls.put(w)).catch(() => {}); } // from before 3.3
  const url = rec.url || URL.createObjectURL(rec.blob); delete rec.url; await recall(rec); // the glass from last time, if nothing has changed
  const had = wall; wall = rec;
  // From one picture to the next: the old one stays put while the new one fades in over it.
  if (had && had.id !== rec.id && root.dataset.ready && !still()) { const old = img.cloneNode(); old.removeAttribute("id"); old.className = "old"; img.before(old); setTimeout(() => old.remove(), 1100); }
  root.dataset.wall = "1"; frame(rec);
  paintTheme(); changed(had);
  if (img.src !== url) { delete root.dataset.ready; img.src = url; }
  try { await img.decode(); } catch { /* shown when it can be */ }
  if (wall !== rec) return URL.revokeObjectURL(url); // another one was picked meanwhile
  if (!root.dataset.arrived) waiting = true; else { root.dataset.ready = "1"; if (root.dataset.enter) setTimeout(() => delete root.dataset.enter, 1000); } // a slow one makes its entrance late
  if (shownURL) setTimeout((u) => URL.revokeObjectURL(u), 1500, shownURL); shownURL = url;
}
/* Everything the page's styles need to know about a picture, on `e`. */
export function frame(rec, s = root.style) { const [x, y, z] = rec.at || [50, 50, 1]; for (const [k, v] of Object.entries({ wx: x / 100, wy: y / 100, wz: z })) s.setProperty("--" + k, v); if (s === root.style && LOW.textContent !== lowCSS(rec)) LOW.textContent = lowCSS(rec); }
/* Zoom in, or show another part. Kept with the picture, on this computer. */
export async function reframe(at, { live = false } = {}) { if (!wall) return; wall.at = at; frame(wall); if (!live) await walls.put(wall).catch(() => {}); }
const still = () => state.motion === "off" || matchMedia("(prefers-reduced-motion: reduce)").matches;
let changed = () => {}; // js/pieces.js wants to know when what's behind everything changes
export const onWall = (fn) => { changed = fn; };

/* Five colors out of the picture itself, for tinting glass to match. */
export function palette(rec = wall) {
  if (!rec) { const t = theme(); return [...new Set([t.accent, ...(t.orbs || []), t.base].filter(Boolean))].slice(0, 5); }
  if (rec.palette) return rec.palette;
  const bins = new Map(), g = rec.grid;
  for (let i = 0; i < g.length; i += 4) { const r = g[i], G = g[i + 1], b = g[i + 2], hi = Math.max(r, G, b), lo = Math.min(r, G, b), sat = hi ? (hi - lo) / hi : 0, key = ((r >> 5) << 6) | ((G >> 5) << 3) | (b >> 5), e = bins.get(key) || [0, 0, 0, 0]; const w = 0.35 + sat; bins.set(key, [e[0] + w, e[1] + r * w, e[2] + G * w, e[3] + b * w]); }
  const all = [...bins.values()].sort((a, b) => b[0] - a[0]).map((e) => [1, 2, 3].map((i) => e[i] / e[0])), out = [];
  for (const far of [90, 55, 30]) for (const c of all) { if (out.length >= 5) break; if (out.every((o) => Math.hypot(o[0] - c[0], o[1] - c[1], o[2] - c[2]) > far)) out.push(c); }
  return (rec.palette = out.map(hex));
}

/* ── Painting ── */
export function paintTheme() {
  const t = theme(), s = root.style;
  s.setProperty("--base", t.base);
  (t.orbs || ["#000", "#000", "#000"]).forEach((c, i) => s.setProperty("--orb" + (i + 1), c)); s.setProperty("--orb-o", t.orbs ? t.o : 0);
  Object.assign(root.dataset, { orbs: t.orbs && state.ambient ? "1" : "0", lite: state.liteGlass ? "1" : "0", motion: state.motion, shapes: state.shapes });
  s.setProperty("--ui", clamp(+state.uiScale || 1, 0.8, 1.5)); s.setProperty("--rk", Math.min(1, state.round / 50));
  root.dataset.wblur = state.wallBlur ? "1" : "0"; s.setProperty("--wall-blur", state.wallBlur + "px"); s.setProperty("--wall-dim", state.wallDim / 100);
}

/* How a picture sits in the window: it covers it, zoomed in as far as you like,
   and fx and fy say which part you see (0 is the left or top end, 1 the other).
   A blurred one is a touch bigger, so its soft edges stay out of sight. */
export const framing = (rec = wall) => { const [x, y, z] = rec?.at || [50, 50, 1]; return { dim: state.wallDim / 100, fx: x / 100, fy: y / 100, zoom: z * (state.wallBlur ? 1.06 : 1) }; };
/* Colors behind a rectangle of the page, exactly where the picture puts them,
   after your own dim and blur. */
export function behind(r, wall) {
  if (!wall) return themeCells();
  const W = innerWidth, H = innerHeight, { fx, fy, zoom } = framing(wall), s = Math.max(W / wall.w, H / wall.h) * zoom, dw = wall.w * s, dh = wall.h * s, ox = (W - dw) * fx, oy = (H - dh) * fy;
  const at = (v, o, d, n) => clamp(Math.floor(((v - o) / d) * n), 0, n - 1);
  const x0 = at(r.left, ox, dw, wall.gw), x1 = at(r.right, ox, dw, wall.gw), y0 = at(r.top, oy, dh, wall.gh), y1 = at(r.bottom, oy, dh, wall.gh);
  const dim = 1 - state.wallDim / 100, calm = 1 / (1 + state.wallBlur / 5), out = [];
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) { const o = (y * wall.gw + x) * 4; out.push([wall.grid[o] * dim, wall.grid[o + 1] * dim, wall.grid[o + 2] * dim, wall.grid[o + 3] * dim * calm]); }
  return out;
}
/* Themes drift, so assume any mix of their lights could end up behind a word. */
function themeCells() {
  const t = theme(), out = [[...rgb(t.base), 0]];
  if (t.orbs) for (let m = 1; m < 8; m++) { let c = t.base; t.orbs.forEach((o, i) => { if (m & (1 << i)) c = mix(c, o, t.o); }); out.push([...rgb(c), 0]); }
  return out;
}
/* A theme as a small picture, lights halfway through their drift. */
let drawn = null;
export function themePicture() {
  const t = theme(), W = innerWidth, H = innerHeight, id = JSON.stringify([t.base, t.orbs, t.o, W, H]); if (drawn?.id === id) return drawn;
  const w = 160, h = Math.max(40, Math.round((w * H) / W)), k = w / W, m = Math.max(W, H) / 100, x = new OffscreenCanvas(w, h).getContext("2d"); x.fillStyle = t.base; x.fillRect(0, 0, w, h); x.globalAlpha = t.o || 0;
  const at = [[-22 + 6.5, -26 + 4, 74], [W / m - 62 + 18 - 5, -10 + 5.5, 62], [16 - 4, H / m - 80 + 36 - 3.5, 80]];
  (t.orbs || []).forEach((c, i) => { const [l, y, s] = at[i].map((v) => v * m * k), g = x.createRadialGradient(l + s / 2, y + s / 2, 0, l + s / 2, y + s / 2, s / 2); g.addColorStop(0, c); g.addColorStop(1, c + "00"); x.fillStyle = g; x.fillRect(0, 0, w, h); });
  return (drawn = { id, pixels: x.getImageData(0, 0, w, h) });
}
/* 0 = a plain sky, 1 = a shelf full of boxes. Fine detail inside each spot plus
   how much neighbouring spots differ. */
export function busyness(cells, wall) {
  if (!wall || cells.length < 4) return 0;
  let d = 0, m = 0, q = 0; for (const c of cells) { const y = 0.299 * c[0] + 0.587 * c[1] + 0.114 * c[2]; d += c[3] / 4; m += y; q += y * y; }
  const n = cells.length; return clamp((d / n) / 26 + Math.sqrt(Math.max(0, q / n - (m / n) ** 2)) / 150, 0, 1);
}
/* ── Rotation ── which picture this tab shows, and lining up the next one.
   Kept per computer, so rotating never burns through the sync allowance. */
export function wallToShow() {
  if (state.rotate === "off") return state.wall;
  const next = localStorage.getItem("hzNextWall"); if (!next) return state.wall;
  const today = new Date().toDateString();
  if (state.rotate === "day" && localStorage.getItem("hzWallDay") === today) return localStorage.getItem("hzWall") || state.wall;
  localStorage.setItem("hzWallDay", today); localStorage.setItem("hzWall", next); return next;
}
/* Which one it is, is settled right away: the next tab may be opened any moment. */
export async function pickNext() {
  if (state.rotate === "off") return null;
  let ids = []; try { ids = (await walls.ids()).filter((id) => id.startsWith("pic:")).sort(); } catch { return null; } // what they're called starts with when they were added
  if (ids.length < 2) ids = [...BUILT_IN.map(([id]) => id), ...ids]; // not enough of your own yet
  const next = ids[(ids.indexOf(wall?.id) + 1) % ids.length]; localStorage.setItem("hzNextWall", next); return next;
}
export async function lineUpNext(remember) {
  const next = await pickNext(); if (!next || state.rotate === "day") return; // tomorrow's first tab can fade
  try { const rec = (await walls.get(next)) || (await make(next)); if (rec) remember?.(rec); } catch { /* it'll be drawn when it's shown */ }
}
