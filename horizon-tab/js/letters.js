/* ════════════════════════════════════════════════════════════════
   Words made of glass: the clock, the engine's name, your own words.

   The real text stays where it is, for screen readers and in case the glass
   can't be made, and turns clear once its glass twin lies exactly on top.

   Each word has one picture, ever, and changes are drawn inside it. It used to
   be a new picture for every minute, with the last one left to fade out by
   itself. In a tab you aren't looking at nothing fades, so the old minutes
   piled up and 11:19 showed through 11:29. With one there's nothing to leave
   behind.
   ════════════════════════════════════════════════════════════════ */
import { state } from "./store.js";
import { clamp } from "./util.js";
import { looks, rectOf, fit, flow, still } from "./pieces.js";
import { glassLetters } from "./glass.js";
import * as look from "./look.js";
import { lum, contrast, behind } from "./look.js";

/* How a number that changed comes and goes: how far it travels (in its own
   heights), how far out of focus it starts, and how long it takes. */
export const MOVES = { lift: { by: 0.15, soft: 0, ms: 460 }, roll: { by: 0.42, soft: 7, ms: 640 }, fade: { by: 0, soft: 0, ms: 420 }, none: null };
export const moveOf = (p) => (p?.turn in MOVES ? MOVES[p.turn] : MOVES.lift);
const settle = (u) => 1 - (1 - u) ** 4, part = (u, a, b) => clamp((u - a) / (b - a), 0, 1);

/* ── The one picture ── */
const twins = new WeakMap();
/* The soft shade under glass words is part of their picture too. As a filter it
   would be worked out again for every frame that anything on the page moves. */
const DROP = 1.6, SOFT = 17.6; // how far down, and how soft, in px of the page
function under(img, q, sh, tone) {
  if (!(sh > 0)) return { m: 0 }; const m = Math.ceil(SOFT * 2.6 * q), c = new OffscreenCanvas(img.width + 2 * m, img.height + 2 * m), x = c.getContext("2d"), off = c.width * 2;
  x.shadowColor = `rgb(${tone} / ${Math.min(1, 0.3 * sh).toFixed(3)})`; x.shadowBlur = SOFT * 2 * q; x.shadowOffsetX = off; x.shadowOffsetY = DROP * q; x.drawImage(img, m - off, m); return { m, c }; // the words themselves are drawn out of sight, so only their shade is left
}
function twin(host, t) {
  const c = document.createElement("canvas"), x = c.getContext("2d"); c.setAttribute("aria-hidden", "true");
  let now = null, was = null, frame = 0, began = 0, move = null, late = 0, clear = 0, dark = "";
  const box = (l, y, w, h) => { const W = Math.ceil(w * now.q), H = Math.ceil(h * now.q); c.style.cssText = `left:${l}px;top:${y}px;width:${W / now.q}px;height:${H / now.q}px`; if (c.width !== W || c.height !== H) { c.width = W; c.height = H; } else x.clearRect(0, 0, W, H); };
  /* Exactly the picture it should be, and nothing else. Every change ends here. */
  const rest = () => { cancelAnimationFrame(frame); frame = 0; was?.img.close(); was = null; if (!now) return; const m = now.shade.m, e = m / now.q; x.globalAlpha = 1; box(now.left - e, now.top - e, now.w + 2 * e, now.h + 2 * e); if (m) x.drawImage(now.shade.c, 0, 0); x.drawImage(now.img, m, m); };
  function step(time) {
    began ||= time; const u = (time - began) / move.ms; if (u >= 1 || !was) return rest(); frame = requestAnimationFrame(step);
    const q = now.q, slip = was.slip, m = Math.max(now.shade.m, was.shade.m), e = m / q, far = move.by * now.tall, left = Math.min(now.left, was.left + slip) - e, top = Math.min(now.top, was.top) - far - e, w = Math.max(now.left + now.w, was.left + slip + was.w) + e - left, h = Math.max(now.top + now.h, was.top + was.h) + far + e - top;
    if (c.width !== Math.ceil(w * q) || c.height !== Math.ceil(h * q)) box(left, top, w, h); else x.clearRect(0, 0, c.width, c.height);
    const nx = (now.left - left) * q, ny = (now.top - top) * q, wx = (was.left + slip - left) * q, wy = (was.top - top) * q; for (const [p, X, Y, a] of [[was, wx, wy, 1 - part(u, 0, 0.7)], [now, nx, ny, part(u, 0.15, 0.85)]]) if (p.shade.m && a > 0) { x.globalAlpha = a; x.drawImage(p.shade.c, X - p.shade.m, Y - p.shade.m); }
    const one = (pic, s, X, Y, a, soft = 0) => { if (a <= 0) return; x.globalAlpha = a; if (soft > 0.3) x.filter = `blur(${(soft * q).toFixed(1)}px)`; x.drawImage(pic.img, s.x, s.y, s.w, s.h, X + s.x, Y + s.y, s.w, s.h); if (soft > 0.3) x.filter = "none"; };
    if (was.text === now.text) { one(was, whole(was), wx, wy, 1); one(now, whole(now), nx, ny, u); }           // same words, new surroundings
    else if (!was.cuts || !now.cuts) { one(was, whole(was), wx, wy, 1 - part(u, 0, 0.35)); one(now, whole(now), nx, ny, part(u, 0.28, 0.9)); } // letters that touch: one goes, then the other comes
    else {
      // Digits that stay glide to their new place. The rest leave as the new ones land.
      const g = settle(u), n = now.cuts, o = was.cuts, lag = n.length - o.length;
      for (let i = Math.min(0, lag); i < n.length; i++) {
        const a = o[i - lag], b = n[i]; if (a && b && a.c === b.c) { one(now, b, nx + (wx + a.x - nx - b.x) * (1 - g), ny, 1); continue; }
        // …and never both at once, or for a moment it reads as neither
        if (a) one(was, a, wx, wy - far * q * g, 1 - part(u, 0, 0.3), move.soft * part(u, 0, 0.3)); if (b) one(now, b, nx, ny + far * q * (1 - g), part(u, 0.2, 0.62), move.soft * (1 - part(u, 0.2, 0.75)));
      }
    }
    x.globalAlpha = 1;
  }
  c.addEventListener("contextrestored", rest); // the graphics chip was reset, after sleep for example
  return {
    get text() { return now?.text; },
    /* New words are on their way. Until they're here the old ones stay put, even if the page has already made room for the new. If they don't come, plain text is better than the wrong time. */
    wait(page, z, giveUp) { if (now) c.style.translate = `${(now.page - page) / z}px`; clearTimeout(late); late = setTimeout(giveUp, 2200); },
    /* How much shade there is under the words. It may change while they don't. */
    shade(sh, tone) { const d = sh.toFixed(2) + tone; if (d === dark) return; dark = d; if (now) { now.shade = under(now.img, now.q, sh, tone); if (!frame) rest(); } },
    show(next, how, sh, tone) {
      clearTimeout(late); if (was) rest(); const old = now; now = next; now.shade = under(next.img, next.q, sh, tone); dark = sh.toFixed(2) + tone; c.style.translate = "";
      if (!old) { t.after(c); rest(); if (still() || document.hidden || !document.documentElement.dataset.arrived) t.dataset.glass = "1"; else { c.animate([{ opacity: 0 }, { opacity: 1 }], 240); clear = setTimeout(() => (t.dataset.glass = "1"), 240); } return; }
      const same = old.text === now.text; was = old; was.slip = same ? 0 : (old.page - now.page) / now.z; move = same ? MOVES.fade : how;
      if (!move || still() || document.hidden || (same && (old.w !== now.w || old.h !== now.h))) return rest(); began = 0; frame = requestAnimationFrame(step);
    },
    gone() { clearTimeout(late); clearTimeout(clear); cancelAnimationFrame(frame); was?.img.close(); now?.img.close(); was = now = null; c.remove(); delete t.dataset.glass; twins.delete(host); },
  };
}
const whole = (p) => ({ x: 0, y: 0, w: p.img.width, h: p.img.height });

/* Where to cut the picture so that every digit can move by itself: down the
   empty columns between them, and across the empty rows between lines. Letters
   that touch can't be cut apart, and then the whole word changes at once. */
function cut({ data, width: W, height: H }, glyphs, q) {
  const lines = [...new Set(glyphs.map((g) => g.y))].sort((a, b) => a - b), out = []; const empty = (x0, x1, y0, y1) => { for (let y = y0; y < y1; y++) for (let x = x0, i = (y * W + x0) * 4 + 3; x < x1; x++, i += 4) if (data[i] > 6) return false; return true; };
  for (let n = 0; n < lines.length; n++) {
    const y0 = n ? Math.round(lines[n] * q) : 0, y1 = n < lines.length - 1 ? Math.round(lines[n + 1] * q) : H, row = glyphs.filter((g) => g.y === lines[n]).sort((a, b) => a.x - b.x); if (n && !empty(0, W, y0, y0 + 1)) return null; let from = 0;
    for (let i = 0; i < row.length; i++) {
      let to = W; if (i < row.length - 1) { const a = Math.round((row[i].x + row[i].w * 0.5) * q), b = Math.round((row[i + 1].x + row[i + 1].w * 0.5) * q), mid = Math.round(row[i + 1].x * q); to = -1; for (let d = 0; d <= b - a && to < 0; d++) for (const x of [mid - d, mid + d]) if (x > a && x < b && empty(x, x + 1, y0, y1)) { to = x; break; } if (to < 0) return null; }
      out.push({ c: row[i].c, x: from, y: y0, w: to - from, h: y1 - y0 }); from = to;
    }
  }
  return out;
}

/* ── Making it ── Call whenever the words, their place or what's behind them changed. */
export function glassy(box, p, e, d = looks.get(p.id)) {
  const t = box.querySelector(".time:not(:has(svg)) .n, .wordmark"), host = t?.parentElement; if (!t || !d) return;
  const drop = () => { twins.get(host)?.gone(); host.querySelectorAll("canvas").forEach((c) => c.remove()); delete t.dataset.glass; }, text = t.classList.contains("n") ? t.dataset.was || "" : t.textContent;
  if (p.letters !== "glass" || flow || state.liteGlass || !text) return drop();
  // Draw each letter exactly where the page put it. The padding is room for soft edges.
  const z = (p.s || 1) * fit, q = Math.min(2, devicePixelRatio || 1) * z, pad = 4, w = t.offsetWidth + pad * 2, h = t.offsetHeight + pad * 2, s = getComputedStyle(t); if (w < 12) return;
  const ink = new OffscreenCanvas(Math.ceil(w * q), Math.ceil(h * q)), x = ink.getContext("2d", { willReadFrequently: true }), page = t.getBoundingClientRect().left, had = twins.get(host); if (had && had.text !== text) had.wait(page, z, drop);
  x.scale(q, q); x.font = `${s.fontWeight} ${s.fontSize} ${s.fontFamily}`; try { x.fontStretch = { "125%": "expanded" }[s.fontStretch] || "normal"; } catch { /* older */ } x.textBaseline = "alphabetic";
  const m = x.measureText("0"), up = m.fontBoundingBoxAscent, down = m.fontBoundingBoxDescent, track = parseFloat(s.letterSpacing) || 0; let glyphs = null;
  if (t.classList.contains("n")) {
    glyphs = [...t.children].filter((b) => b.tagName !== "BR" && !b.classList.contains("gone")).map((b) => ({ c: b.textContent, x: b.offsetLeft - t.offsetLeft * (b.offsetParent === t ? 0 : 1) + pad, y: b.offsetTop - t.offsetTop * (b.offsetParent === t ? 0 : 1) + pad, w: b.offsetWidth, h: b.offsetHeight }));
    for (const g of glyphs) x.fillText(g.c, g.x + Math.max(0, (g.w - track - x.measureText(g.c).width) / 2), g.y + (g.h - up - down) / 2 + up); // in the middle of its place, for even-width numbers
    for (const g of glyphs) if (g.c === ":") g.y = glyphs[0].y; // the colon sits a little higher, on the same line
  } else { try { x.letterSpacing = s.letterSpacing; } catch { return drop(); } const lh = parseFloat(s.lineHeight); x.fillText(text, pad, pad + (lh - up - down) / 2 + up); if (t.offsetHeight > lh * 1.5) return drop(); }
  const mask = x.getImageData(0, 0, ink.width, ink.height), at = rectOf(p.id), inside = (k) => t[k] + (t.offsetParent !== box && t.offsetParent !== e ? t.offsetParent?.[k] || 0 : 0), left = at.left + (inside("offsetLeft") - pad) * z, top = at.top + (inside("offsetTop") - pad) * z;
  // As much white as it takes: big letters should stand 3 to 1 against what's behind them.
  const pale = d.css.includes("--shade:0 0 0"), tone = pale ? [255, 255, 255] : [10, 10, 10], cells = behind({ left, top, right: left + w * z, bottom: top + h * z }, look.wall), a = d.free ? 0 : d.m ? d.m.ga : d.help || 0, back = d.m && !d.free ? d.m.glass : pale ? [0, 0, 0] : [255, 255, 255], bed = cells.map((v) => [0, 1, 2].map((i) => v[i] + (back[i] - v[i]) * a));
  const L = (v, f) => lum(...v.map((u, i) => Math.min(255, u + (tone[i] - u) * f))), reads = (f, by) => bed.filter((v) => contrast(L(v, f), lum(...v)) >= by).length >= bed.length * 0.93;
  const mean = bed.reduce((sum, v) => sum + v[0] * 0.3 + v[1] * 0.59 + v[2] * 0.11, 0) / bed.length, shade = (f) => mean + (tone[0] - mean) * f; let fill;
  if (Number.isFinite(p.milk)) { fill = 0.2 + p.milk * 0.0076; while (fill < 0.9 && !reads(fill, 2)) fill += 0.03; } // you chose how clear. It still has to be there.
  else {
    fill = 0.58; while (fill < 0.82 && !reads(fill, d.m && !d.free ? 6 : 4.5)) fill += 0.04; while (fill < 0.95 && !reads(fill, 3.1)) fill += 0.03;
    const white = 224 + 19 * clamp(1 - mean / 128, 0, 1); while (fill < 0.95 && (pale ? shade(fill) < white : shade(fill) > 40)) fill += 0.02; // and white means white: over a dark picture, thin glass would just look gray
  }
  const sh = e.dataset.sh === "1" ? d.sh || 0 : 0, dye = pale ? "0 0 0" : "255 255 255"; if (had?.text === text) had.shade(sh, dye);
  glassLetters(p.id, { mask, x: left, y: top, q: q / z, blur: 3, bend: p.bend ?? state.bend, ...look.framing(), fill, dark: !pale, over: a ? [...back, a] : null }, (img) => {
    if (!img || !t.isConnected) return drop(); let k = twins.get(host); if (!k) twins.set(host, (k = twin(host, t)));
    k.show({ img, text, w, h, q, z, page, left: t.offsetLeft - pad, top: t.offsetTop - pad, tall: h / Math.max(1, new Set(glyphs?.map((g) => g.y)).size), cuts: glyphs && cut(mask, glyphs, q) }, moveOf(p), sh, dye);
  }, !!had && twins.get(host) === had);
}
