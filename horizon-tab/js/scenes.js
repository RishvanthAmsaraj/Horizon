/* Wallpapers drawn on the spot, so they cost nothing to ship and are always
   exactly as sharp as your screen. Each is a function of width and height. */
const rng = (s) => () => ((s = Math.imul(s ^ (s >>> 15), 2246822519) ^ Math.imul(s ^ (s >>> 13), 3266489917)), ((s ^= s >>> 16) >>> 0) / 4294967296);
const grad = (x, x0, y0, x1, y1, stops) => { const g = x.createLinearGradient(x0, y0, x1, y1); stops.forEach(([p, c]) => g.addColorStop(p, c)); return g; };
/* smooth 1-D hills: a few octaves of interpolated noise */
function hills(seed, rough = 0.5) { const r = rng(seed), v = Array.from({ length: 512 }, r); return (t) => { let y = 0, a = 1, f = 1, n = 0; for (let o = 0; o < 6; o++) { const p = t * f, i = Math.floor(p), u = p - i, s = u * u * (3 - 2 * u); y += a * (v[i & 511] * (1 - s) + v[(i + 1) & 511] * s); n += a; a *= rough; f *= 2.07; } return y / n; }; }
/* fine grain hides banding in long gradients */
function grain(x, w, h, amount) { const n = 128, c = new OffscreenCanvas(n, n), g = c.getContext("2d"), d = g.createImageData(n, n), r = rng(77); for (let i = 0; i < d.data.length; i += 4) { const v = r() * 255; d.data[i] = d.data[i + 1] = d.data[i + 2] = v; d.data[i + 3] = amount; } g.putImageData(d, 0, 0); x.fillStyle = x.createPattern(c, "repeat"); x.globalCompositeOperation = "overlay"; x.fillRect(0, 0, w, h); x.globalCompositeOperation = "source-over"; }

const DRAW = {
  /* the sun from Horizon's own icon, at full size */
  sunrise(x, w, h) {
    const y = h * 0.76, r = h * 0.17, m = w * 0.8; // off to one side, so the page never covers it
    x.fillStyle = grad(x, 0, 0, 0, y, [[0, "#1b1147"], [0.34, "#4a1f79"], [0.62, "#a5307c"], [0.83, "#f0615c"], [1, "#ffb36b"]]); x.fillRect(0, 0, w, y);
    const g = x.createRadialGradient(m, y, 0, m, y, h * 0.85); g.addColorStop(0, "rgba(255,214,150,.75)"); g.addColorStop(0.35, "rgba(255,140,100,.28)"); g.addColorStop(1, "rgba(255,120,110,0)"); x.fillStyle = g; x.fillRect(0, 0, w, y);
    x.save(); x.beginPath(); x.rect(0, 0, w, y); x.clip(); x.fillStyle = grad(x, 0, y - r, 0, y, [[0, "#fff3d6"], [1, "#ffc27a"]]); x.beginPath(); x.arc(m, y, r, 0, 7); x.fill(); x.restore();
    x.fillStyle = grad(x, 0, y, 0, h, [[0, "#8a2c6e"], [0.25, "#4a1f6b"], [1, "#140c33"]]); x.fillRect(0, y, w, h - y);
    const q = rng(5); for (let i = 0; i < 150; i++) { const t = q() ** 1.6, yy = y + 3 + t * (h - y), s = (0.35 + q()) * r * (0.55 + t * 1.7) * (1 - t * 0.35), dx = (q() - 0.5) * r * (0.4 + t * 2.4); x.fillStyle = `rgba(255,${190 - t * 60},${130 - t * 20},${0.55 * (1 - t) ** 1.5 + 0.03})`; x.fillRect(m + dx - s / 2, yy, s, Math.max(1.2, h * 0.0022 * (1 + t * 3))); }
    grain(x, w, h, 16);
  },
  ridges(x, w, h) {
    x.fillStyle = grad(x, 0, 0, 0, h, [[0, "#16283f"], [0.38, "#4d6a86"], [0.62, "#c9b9a8"], [0.72, "#f0cfae"]]); x.fillRect(0, 0, w, h);
    const g = x.createRadialGradient(w * 0.68, h * 0.55, 0, w * 0.68, h * 0.55, h * 0.6); g.addColorStop(0, "rgba(255,236,205,.8)"); g.addColorStop(1, "rgba(255,220,180,0)"); x.fillStyle = g; x.fillRect(0, 0, w, h);
    const far = [170, 176, 186], near = [9, 17, 27], N = 7;
    for (let k = 0; k < N; k++) { const t = k / (N - 1), f = hills(31 + k * 7, 0.52), base = h * (0.52 + t * 0.4), amp = h * (0.13 + t * 0.12), c = far.map((v, i) => Math.round(v + (near[i] - v) * t ** 0.72)); x.beginPath(); x.moveTo(0, h); for (let i = 0; i <= w; i += Math.max(1, w / 900)) x.lineTo(i, base - (f((i / w) * (2.2 + k * 0.5) + k * 9) - 0.42) * amp * 2); x.lineTo(w, h); x.closePath(); x.fillStyle = grad(x, 0, base - amp, 0, Math.min(h, base + amp * 1.6), [[0, `rgb(${c})`], [1, `rgb(${c.map((v) => Math.round(v + (205 - v) * 0.42 * (1 - t)))})`]]); x.fill(); }
    grain(x, w, h, 14);
  },
  aurora(x, w, h) {
    x.fillStyle = grad(x, 0, 0, 0, h, [[0, "#030a18"], [0.6, "#071d2e"], [1, "#0a2c36"]]); x.fillRect(0, 0, w, h);
    const q = rng(12); for (let i = 0; i < 420; i++) { x.fillStyle = `rgba(255,255,255,${q() ** 3 * 0.85})`; const s = (0.4 + q()) * h * 0.0012; x.beginPath(); x.arc(q() * w, q() * h * 0.85, s, 0, 7); x.fill(); }
    x.globalCompositeOperation = "screen";
    [["60,255,170", 0.42, 3], ["40,200,255", 0.33, 8], ["150,90,255", 0.26, 15]].forEach(([c, y0, s], k) => { const f = hills(s, 0.45), step = Math.max(1, w / 420); for (let i = 0; i < w; i += step) { const u = i / w, y = h * (y0 + (f(u * 2.6) - 0.5) * 0.42), len = h * (0.26 + f(u * 9 + 40) * 0.3), a = 0.1 + f(u * 14 + 80) ** 2 * 0.5 * (1 - k * 0.18); x.fillStyle = grad(x, 0, y - len, 0, y + h * 0.05, [[0, `rgba(${c},0)`], [0.78, `rgba(${c},${a})`], [0.93, `rgba(${c},${a * 0.8})`], [1, `rgba(${c},0)`]]); x.fillRect(i, y - len, step + 0.7, len + h * 0.05); } });
    x.globalCompositeOperation = "source-over"; const f = hills(91, 0.55); x.fillStyle = "#02070d"; x.beginPath(); x.moveTo(0, h); for (let i = 0; i <= w; i += Math.max(1, w / 700)) x.lineTo(i, h * (0.93 - (f((i / w) * 5) - 0.4) * 0.16)); x.lineTo(w, h); x.fill(); grain(x, w, h, 12);
  },
  /* bright on purpose, for people who like light pages */
  dunes(x, w, h) {
    x.fillStyle = grad(x, 0, 0, 0, h * 0.6, [[0, "#cfe3ef"], [1, "#f7ede1"]]); x.fillRect(0, 0, w, h);
    const lit = [[246, 226, 203], [240, 211, 181], [232, 195, 160], [222, 178, 139]], dark = [[226, 198, 172], [214, 179, 148], [200, 160, 126], [184, 141, 106]];
    for (let k = 0; k < 4; k++) { const f = hills(50 + k * 11, 0.3), base = h * (0.55 + k * 0.13), y = (i) => base - (f((i / w) * (1.1 + k * 0.35) + k * 5) - 0.5) * h * 0.3, st = Math.max(1, w / 700); x.beginPath(); x.moveTo(0, h); for (let i = 0; i <= w; i += st) x.lineTo(i, y(i)); x.lineTo(w, h); x.closePath(); x.fillStyle = grad(x, 0, base - h * 0.14, 0, base + h * 0.32, [[0, `rgb(${lit[k]})`], [1, `rgb(${dark[k]})`]]); x.fill(); x.beginPath(); for (let i = 0; i <= w; i += st) x[i ? "lineTo" : "moveTo"](i, y(i)); for (let i = w; i >= 0; i -= st) x.lineTo(i, y(i) + h * 0.05 * f((i / w) * 3 + 20 + k)); x.closePath(); x.fillStyle = `rgba(${dark[k]},.4)`; x.fill(); }
    grain(x, w, h, 14);
  },
  contours(x, w, h) {
    x.fillStyle = grad(x, 0, 0, w, h, [[0, "#0d2b2b"], [1, "#0a1a2b"]]); x.fillRect(0, 0, w, h);
    const r = rng(9), B = Array.from({ length: 11 }, () => [r() * 1.2 - 0.1, r() * 1.2 - 0.1, 0.1 + r() * 0.26, r() * 1.4 - 0.45]), W = w < 400 ? 84 : 200, H = Math.round((W * h) / w), F = (i, j) => { let v = 0; for (const [a, b, s, k] of B) { const dx = i / W - a, dy = (j / H - b) * (h / w); v += k * Math.exp(-(dx * dx + dy * dy) / (s * s)); } return v; };
    const Z = Array.from({ length: H + 1 }, (_, j) => Array.from({ length: W + 1 }, (_, i) => F(i, j))), sx = w / W, sy = h / H; x.lineCap = "round";
    for (let n = -14; n < 26; n++) { const L = n * 0.055, major = n % 5 === 0; x.strokeStyle = major ? "rgba(140,230,205,.5)" : "rgba(120,205,200,.22)"; x.lineWidth = (major ? 1.7 : 1) * (w / 1600) * (w < 400 ? 2.4 : 1); x.beginPath(); for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) { const a = Z[j][i], b = Z[j][i + 1], c = Z[j + 1][i + 1], d = Z[j + 1][i], p = []; if (a < L !== b < L) p.push([i + (L - a) / (b - a), j]); if (b < L !== c < L) p.push([i + 1, j + (L - b) / (c - b)]); if (d < L !== c < L) p.push([i + (L - d) / (c - d), j + 1]); if (a < L !== d < L) p.push([i, j + (L - a) / (d - a)]); for (let q = 0; q + 1 < p.length; q += 2) { x.moveTo(p[q][0] * sx, p[q][1] * sy); x.lineTo(p[q + 1][0] * sx, p[q + 1][1] * sy); } } x.stroke(); }
    grain(x, w, h, 10);
  },
};
export const paintScene = (id, x, w, h) => DRAW[id.replace("scene:", "")]?.(x, w, h);
export function drawScene(id, w, h) { const c = new OffscreenCanvas(w, h); if (!DRAW[id.replace("scene:", "")]) throw new Error("unknown scene " + id); paintScene(id, c.getContext("2d"), w, h); return c; }
