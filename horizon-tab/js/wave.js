/* ════════════════════════════════════════════════════════════════
   What listening looks like: the search box turns into your voice.

   A few threads of light run along the box from the microphone, like strings
   it's plucking. Each one is moved by the sound at the microphone and carries
   that on down the box, so what you see on the left is what you said a moment
   ago. Quiet, the threads lie on top of each other and make one white line.
   The louder you are, the further apart their colors come.

   It has to be light in the other sense too. A thread is one height per column,
   so its light is worked out only for the few pixels around it: the fine lines
   at full sharpness, the soft glow around them on a coarser sheet underneath.
   That's a small part of what drawing soft lines would take, and it can't reach
   outside the box. It only runs while you talk to it.
   ════════════════════════════════════════════════════════════════ */
import { clamp, reducedMotion } from "./util.js";

const SPEED = 330, STEP = 4;                        // how fast the sound runs along the box, in pixels a second, and how often a thread's height is worked out
/* The color on dark glass and on bright glass, and how far it strays from the others. */
const THREADS = [[[255, 92, 138], [214, 40, 100], -1.5], [[255, 176, 92], [226, 128, 20], -0.55], [[74, 222, 205], [20, 168, 160], 0.5], [[96, 128, 255], [70, 96, 240], 1.5]];
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); }, bell = (d, w) => Math.exp(-((d / w) ** 2));
const N = 240, LEFT = Float64Array.from({ length: 1201 }, (_, i) => Math.exp(-i / 200)); // steps from a thread to the end of its light, and what's left of white under so much ink

/* Something to put light on. q: how many of its pixels to one of the page's, far: how far light reaches from a thread. */
function sheet(q, far, dark, x = new OffscreenCanvas(1, 1).getContext("2d", { willReadFrequently: true })) {
  const s = { q, far, x, W: 0, H: 0, at: new Float64Array(N + 2), under: null }; let img, out, sums;
  s.size = (w, h) => { s.W = x.canvas.width = Math.max(1, Math.round(w * q)); s.H = x.canvas.height = Math.max(1, Math.round(h * q)); img = x.createImageData(s.W, s.H); out = new Uint32Array(img.data.buffer); sums = [0, 0, 0, 0].map(() => new Float64Array(s.H)); };
  /* How bright it is at each distance from a thread. */
  s.light = (f) => { for (let i = 0; i <= N; i++) s.at[i] = f((i / N) * far); };
  s.paint = (ys, ink, { front, fade, silk = 0, spot = null }) => {
    const { W, H, at, under } = s, [R, G, B, S] = sums, unit = N / (far * q); out.fill(0);
    for (let X = Math.max(0, Math.floor(front * q)); X < W; X++) {
      const px = (X + 0.5) / q, f = px / STEP + 1, i = f | 0, u = f - i, h1 = u * u * (3 - 2 * u), h2 = u * (1 - u) * (1 - u), h3 = u * u * (u - 1), come = smooth(0, fade, px - front); let top = H, end = -1, was = 0; if (come <= 0) continue;
      for (let j = 0; j < 4; j++) {
        const Y = ys[j], a = Y[i], b = Y[i + 1], m = (b - Y[i - 1]) / 2, o = (Y[i + 2] - a) / 2, y = (a + (b - a) * h1 + m * h2 + o * h3) * q, lean = (m + (o - m) * u) / STEP, near = unit / Math.sqrt(1 + lean * lean), reach = N / near, from = Math.max(0, Math.ceil(y - reach - 0.5)), till = Math.min(H - 1, Math.floor(y + reach - 0.5)), c = ink[j], r = c[0] * come, g = c[1] * come, l = c[2] * come;
        for (let k = from, d = (from + 0.5 - y) * near; k <= till; k++, d += near) { const e = at[(d < 0 ? -d : d) | 0]; R[k] += e * r; G[k] += e * g; B[k] += e * l; } if (from < top) top = from; if (till > end) end = till;
        if (under && (j === 0 || j === 3)) for (let k = from, d = (from + 0.5 - y) * near; k <= till; k++, d += near) S[k] += under[(d < 0 ? -d : d) | 0] * come;
        if (j && silk > 0.004) { const p = Math.min(was, y), z = Math.min(H, Math.max(was, y)), c = ink[j - 1], n = silk * come; for (let k = Math.max(0, p | 0); k < z; k++) { const e = n * (Math.min(z, k + 1) - Math.max(p, k)); R[k] += e * c[0]; G[k] += e * c[1]; B[k] += e * c[2]; } } was = y; // silk between neighbors
      }
      if (spot) { const e = (1 - Math.abs(px - spot.x) / spot.wide) * spot.much * come; if (e > 0) for (let k = Math.max(0, (spot.y - far) * q | 0), z = Math.min(H, (spot.y + far) * q); k < z; k++) { const d = (k + 0.5) / q - spot.y, c = e * (bell(d, 1.8) + 0.35 * bell(d, 3.8)); R[k] += c; G[k] += c; B[k] += c; if (k < top) top = k; if (k > end) end = k; } }
      for (let k = top, n = top * W + X; k <= end; k++, n += W) {
        // Light adds up to white, ink to black. Either way, as much of it as there is, and no more.
        let r = R[k], g = G[k], b = B[k], a; const v = Math.min(0.72, S[k]); R[k] = G[k] = B[k] = S[k] = 0;
        if (dark) { r = LEFT[Math.min(1200, r * 200) | 0]; g = LEFT[Math.min(1200, g * 200) | 0]; b = LEFT[Math.min(1200, b * 200) | 0]; const low = Math.min(r, g, b); a = 1 - low; r -= low; g -= low; b -= low; if (v) { const w = v * (1 - a); r += w; g += w; b += w; a += w; } }
        else { if (r > 1) r = 1; if (g > 1) g = 1; if (b > 1) b = 1; a = Math.max(r, g, b); if (v) a += v * (1 - a); }
        if (a > 0.004) { const m = 255 / a; out[n] = (a * 255 << 24) | (b * m << 16) | (g * m << 8) | (r * m); }
      }
    }
    x.putImageData(img, 0, 0);
  };
  return s;
}

/* The microphone is at the canvas's right end. dark: the words here are dark, so
   the light is ink instead. bare: there's no pane behind it, only the picture. */
export function wave(canvas, { dark = false, bare = false, scale = 1 } = {}) {
  const calm = reducedMotion(), fine = sheet(Math.min(2, (devicePixelRatio || 1) * scale), calm ? 5 : 1.7, dark, canvas.getContext("2d", { willReadFrequently: true })), soft = sheet(0.62, 8, dark), ink = THREADS.map((c) => (dark ? c[1].map((v) => -Math.log(v / 255)) : c[0].map((v) => v / 255)));
  const past = [], goal = [0, 0, 0, 0], v = [0, 0, 0, 0], now = { reach: 0, live: 0, think: 0, amp: 0 }, want = { reach: 1, live: 0, think: 0, amp: 0 }, pace = { reach: 6.5, live: 6, think: 8, amp: 12 }; let w = 0, h = 0, ys, frame = 0, last = 0, t = 0, over = false, ended = null;
  if (bare) soft.under = Float64Array.from({ length: N + 2 }, (_, i) => 0.42 * bell((i / N) * soft.far, 4.4)); // a little shade, as the words here have
  /* What the microphone heard `ago` seconds ago. Asked for further and further back, so it only walks the list once. */
  let mark = 0; const heard = (ago, j) => { const at = t - ago; while (mark > 0 && past[mark - 1].t > at) mark--; const b = past[mark], a = past[mark - 1]; if (!a || at >= b.t) return b.v[j]; const k = clamp((at - a.t) / (b.t - a.t || 1), 0, 1); return a.v[j] + (b.v[j] - a.v[j]) * k; };

  function draw(ms) {
    if (over) return; const dt = Math.min(0.05, last ? (ms - last) / 1000 : 0.016), cw = canvas.clientWidth, ch = canvas.clientHeight; last = ms; t += dt;
    if (cw !== w || ch !== h) { w = cw; h = ch; fine.size(w, h); soft.size(w, h); ys = THREADS.map(() => new Float64Array(Math.ceil(w / STEP) + 4)); }
    for (let i = 0; i < 4; i++) v[i] += (goal[i] - v[i]) * (1 - Math.exp(-dt * (goal[i] > v[i] ? 26 : 9))); for (const k in now) now[k] += (want[k] - now[k]) * (1 - Math.exp(-dt * pace[k]));
    past.push({ t, v: v.slice() }); while (past.length > 2 && past[1].t < t - 5) past.shift(); mark = past.length - 1;

    // Where each thread is, from the microphone outward, which is back in time.
    const mid = h / 2, room = h / 2 - 8, front = w * (1 - Math.min(1, now.reach * 1.03)); let loud = 0;
    for (let i = ys[0].length - 1; i >= 0; i--) {
      const at = (i - 1) * STEP, ago = Math.max(0, w - at) / SPEED, T = t - ago, k = smooth(0, 110, at - front) * smooth(-4, 30, w - at) * now.amp * (1.12 - 0.34 * (1 - at / w)), a0 = heard(ago, 0), a1 = heard(ago, 1), a2 = heard(ago, 2), a3 = heard(ago, 3); loud = Math.max(loud, a0 * k);
      for (let j = 0; j < 4; j++) { const far = THREADS[j][2] * (0.12 + 0.62 * a0); ys[j][i] = mid + (calm ? 0 : Math.tanh(((0.62 * a1 + 0.12 * a0) * Math.sin(T * 13.5 + far) + 0.46 * a2 * Math.sin(T * 23 + far * 1.6 + 1.3) + 0.24 * a3 * Math.sin(T * 41 + far * 2.2 + 2.1) + 0.045 * Math.sin(T * 5.2 + far * 0.8)) * k * 1.36) * room); } // the loudest bend over before they reach the edge
    }
    // The glow grows with your voice. While you wait for an answer, a light goes back and forth along the line.
    const dim = 0.5 + 0.5 * now.live, lit = clamp(loud * 1.5, 0, 1), much = dim * (dark ? 0.52 : 1), glow = (0.35 + 0.65 * lit) * much, half = calm ? 0.85 + 3 * v[0] : 0.85, where = { front, fade: clamp(110, 0.02 * (w - front), 0.7 * (w - front)) };
    fine.light((d) => 0.95 * dim * clamp((half - d) * fine.q + 0.5, 0, 1)); soft.light((d) => glow * (0.3 * bell(d, 2.4) + 0.11 * bell(d, 4.6)));
    soft.paint(ys, ink, { ...where, silk: 0.3 * lit * much, spot: now.think > 0.02 ? { x: 60 + (w - 120) * (calm ? 0.5 : 0.5 - 0.5 * Math.cos(t * 3)), y: mid, wide: w * 0.13, much: now.think * (dark ? 3 : 1) } : null }); fine.paint(ys, ink, where);
    fine.x.globalCompositeOperation = dark ? "multiply" : "lighter"; fine.x.drawImage(soft.x.canvas, 0, 0, fine.W, fine.H);
    if (ended && now.reach < 0.015) return finish(); frame = requestAnimationFrame(draw);
  }
  const finish = () => { if (over) return; over = true; cancelAnimationFrame(frame); canvas.width = canvas.height = 1; ended?.(); };
  frame = requestAnimationFrame(draw);
  return {
    /* level 0–1, and how much of it is low, middle and high */
    hear(level, [lo = level, mi = level, hi = level] = []) { [level, lo, mi, hi].forEach((n, i) => (goal[i] = clamp(n, 0, 1) ** 0.72)); },
    /* wait: not listening yet. listen: it is. think: working on it. talk: it's the one talking. rest: a calm line. */
    mood(name) { const loud = name === "listen" || name === "talk"; want.live = +(name !== "wait"); want.think = +(name === "think"); want.amp = +loud; if (!loud) goal.fill(0); },
    /* The threads run back into the microphone. */
    stop() { if (over) return Promise.resolve(); Object.assign(want, { reach: 0, amp: 0, think: 0 }); pace.reach = 11; goal.fill(0); return new Promise((ok) => { ended = ok; setTimeout(finish, 480); }); }, // even in a tab that stopped drawing
  };
}
