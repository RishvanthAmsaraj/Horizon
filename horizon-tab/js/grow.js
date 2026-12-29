/* ════════════════════════════════════════════════════════════════
   Something small on the page opens into something big in the middle of the
   screen, and goes back into it when you're done.

   It's one piece of glass all the way. It starts out exactly where the pill
   was, with its size and corners, and springs carry it to the middle. Inside
   it is your wallpaper, softened once for the whole window and slid the other
   way as the glass moves, so it always shows what's really behind it and
   nothing has to be blurred live.

   In what's inside:
     data-hero="svg"   also in the pill (that's where to find it there), so it
                       travels from its old place to its new one
     data-late         shows once there's room for it
   Change your mind halfway and it turns around from wherever it is.
   ════════════════════════════════════════════════════════════════ */
import { $, clamp, focusQuietly } from "./util.js";
import { state } from "./store.js";
import * as look from "./look.js";
import { pane } from "./glass.js";
import { around, dressPanel, elOf, shown, looks, seenAs, still, fit, flow, rem } from "./pieces.js";

let up = null;
export const isGrown = (name) => !!up && (!name || up.name === name);
export const shrink = () => up?.close();

/* Each side has a spring of its own. `response` is about how long a swing takes,
   in seconds. A damping under 1 lets it pass the mark by a hair before settling,
   which is what makes glass feel like it has some give. */
const spring = (response, damping) => ({ k: (6.2832 / response) ** 2, c: (12.5664 * damping) / response });
const OPEN = { x: spring(0.44, 0.92), y: spring(0.46, 0.9), w: spring(0.47, 0.84), h: spring(0.53, 0.86) }, SHUT = { x: spring(0.37, 0.96), y: spring(0.37, 0.96), w: spring(0.35, 0.94), h: spring(0.33, 0.94) };
const SIDES = ["x", "y", "w", "h"], middle = (r) => ({ x: r.left + r.width / 2, y: r.top + r.height / 2, w: r.width, h: r.height }), resting = (r) => Object.fromEntries(SIDES.map((s) => [s, { v: r[s], s: 0 }]));

/* from: the button that was pressed, or nothing. width: how wide the inside would
   like to be, in rem. In a window that can't fit it, it gets smaller, then scrolls. */
export function grow({ name, from, label, html, width = 62, onClose }) {
  if (up?.name === name) { up.toggle(); return null; } up?.close(true);
  const home = from?.closest(".piece"), page = $("page"), was = document.activeElement, e = document.createElement("section");
  e.className = `panel grown ${name}`; e.setAttribute("role", "dialog"); e.setAttribute("aria-modal", "true"); e.setAttribute("aria-label", label);
  e.innerHTML = `<div class="skin" aria-hidden="true"></div><div class="cut"><div class="inner" tabindex="-1">${html}</div><div class="seed" aria-hidden="true"></div></div>`; document.body.append(e);
  const inner = e.querySelector(".inner"), skin = e.querySelector(".skin"), seed = e.querySelector(".seed");
  let start, end, zoom = 1, heroes = [], frame = 0, last = 0, now, to, how = OPEN, open = true, over = false;

  /* ── Measuring ── where it comes from… */
  function source() {
    const id = home?.id.slice(2), here = home?.isConnected && !home.hidden && from.getBoundingClientRect(), d = looks.get(id);
    const r = here?.width ? (d?.spec || d?.m ? home.querySelector(".skin").getBoundingClientRect() : here) : { left: innerWidth / 2 - 90, top: innerHeight * 0.82, width: 180, height: 44 };
    start = { ...middle(r), left: r.left, top: r.top, r: Math.min(r.height / 2, here?.width ? (d?.r ?? 99) * fit : 99) };
  }
  /* …where it's going… */
  function target() {
    const W = innerWidth, H = innerHeight, m = W < 700 ? 10 : 20, want = Math.min(width * rem(), W - m * 2); Object.assign(inner.style, { transform: "none", zoom: 1, width: want + "px", height: "auto" }); const h = inner.offsetHeight;
    // Made to fit, down to a point. In a narrow window it's one long column, and that scrolls.
    zoom = want < 50 * rem() ? 1 : clamp(Math.min((W - m * 2) / want, (H - m * 2) / h, Math.max(1, Math.min(W / 1500, H / 860))), 0.8, 1.3); const w1 = Math.round(want * zoom), h1 = Math.round(Math.min(h * zoom, H - m * 2)), left = Math.round((W - w1) / 2), top = Math.round((H - h1) / 2);
    Object.assign(inner.style, { zoom, height: h1 / zoom + "px" }); end = { ...middle({ left, top, width: w1, height: h1 }), left, top, r: Math.min(2.25 * rem() * clamp(state.round / 50, 0, 1.4), h1 / 2) };
  }
  /* …and what makes the trip with it. Only while the big one is standing still at full size. */
  function trip() {
    const base = e.getBoundingClientRect(); heroes = []; if (!from?.isConnected) return;
    for (const b of inner.querySelectorAll("[data-hero]")) { const a = from.querySelector(b.dataset.hero)?.getBoundingClientRect(); b.style.transform = "none"; const z = b.getBoundingClientRect(); if (a?.width && z.width) heroes.push({ b, a: { x: a.left - start.left, y: a.top - start.top, w: a.width }, z: { x: z.left - base.left, y: z.top - base.top, w: z.width } }); }
  }
  /* The page's own kind of glass, for where it will end up, and the softened wallpaper it carries on the way. */
  function dress() {
    dressPanel(e, { frost: 22, least: 0.42, box: { left: end.left, top: end.top, right: end.left + end.w, bottom: end.top + end.h, r: end.r } });
    pane(skin, look.wall && !state.liteGlass ? { x: 0, y: 0, w: innerWidth, h: innerHeight, r: 0, ...around(22), bend: 0 } : null, { slot: "far", live: true, fade: 0, css: [innerWidth, innerHeight] });
  }
  const clearWay = (on) => { for (const p of shown()) { const q = elOf(p.id); if (!q || q === home) continue; const r = flow ? q.getBoundingClientRect() : seenAs(p.id); q.classList.toggle("away", !!(on && r && r.left < end.left + end.w + 10 && r.right > end.left - 10 && r.top < end.top + end.h + 10 && r.bottom > end.top - 10)); } };

  /* ── Moving ── */
  const lates = () => inner.querySelectorAll("[data-late]");
  function draw() {
    const w = Math.max(8, now.w.v), h = Math.max(8, now.h.v), left = now.x.v - w / 2, top = now.y.v - h / 2, t = clamp((w - start.w) / (end.w - start.w || 1), 0, 1.1), k = w / end.w, s = e.style, late = clamp((t - 0.32) / 0.45, 0, 1), first = clamp(t * 10, 0, 1);
    s.left = s.top = "0"; s.width = w + "px"; s.height = h + "px"; s.transform = `translate(${left}px,${top}px)`; s.borderRadius = Math.min(h / 2, start.r + (end.r - start.r) * Math.min(1, t)) + "px"; inner.style.transform = `scale(${k})`; seed.style.opacity = 1 - first;
    for (const b of lates()) b.style.opacity = late; const far = skin.querySelector(".far"); if (far) far.style.transform = `translate(${-left}px,${-top}px)`;
    for (const { b, a, z } of heroes) { b.style.transform = `translate(${((a.x + (z.x - a.x) * t) / k - z.x) / zoom}px,${((a.y + (z.y - a.y) * t) / k - z.y) / zoom}px) scale(${(a.w + (z.w - a.w) * t) / z.w / k})`; b.style.opacity = first; }
  }
  function step(time) {
    let dt = Math.min(0.034, last ? (time - last) / 1000 : 0.016), moving = false; last = time;
    for (; dt > 0; dt -= 1 / 240) for (const s of SIDES) { const q = now[s], d = Math.min(dt, 1 / 240); q.s += (how[s].k * (to[s] - q.v) - how[s].c * q.s) * d; q.v += q.s * d; }
    for (const s of SIDES) if (Math.abs(to[s] - now[s].v) > 0.4 || Math.abs(now[s].s) > 10) moving = true;
    if (!moving) return rest(); draw(); frame = requestAnimationFrame(step);
  }
  function run() { cancelAnimationFrame(frame); last = 0; e.classList.remove("still"); if (still() || document.hidden) return rest(); frame = requestAnimationFrame(step); }
  /* Standing still: whole numbers and no transforms, so words are sharp, with the bent-edge glass on top. */
  function rest() {
    cancelAnimationFrame(frame); frame = 0; if (!open) return finish(); now = resting(end); Object.assign(e.style, { left: end.left + "px", top: end.top + "px", width: end.w + "px", height: end.h + "px", transform: "none", borderRadius: end.r + "px" }); e.style.setProperty("--x", -end.left + "px"); e.style.setProperty("--y", -end.top + "px");
    inner.style.transform = "none"; seed.style.opacity = 0; for (const b of lates()) b.style.opacity = ""; for (const b of inner.querySelectorAll("[data-hero]")) b.style.transform = b.style.opacity = ""; const far = skin.querySelector(".far"); if (far) far.style.transform = ""; e.classList.add("still");
  }

  /* ── Opening, closing, and changing your mind ── */
  function listen(on) { if (!on) { document.removeEventListener("keydown", key, true); document.removeEventListener("pointerdown", out, true); return; } document.addEventListener("keydown", key, true); setTimeout(() => open && !over && document.addEventListener("pointerdown", out, true)); }
  function begin() { open = true; page.inert = true; clearWay(true); listen(true); how = OPEN; to = end; run(); }
  function close(atOnce) { if (over || (!open && !atOnce)) return; open = false; page.inert = false; clearWay(false); listen(false); onClose?.(); if (atOnce) return finish(); inner.scrollTop = 0; source(); if (!frame) trip(); how = SHUT; to = start; run(); }
  function finish() { if (over) return; over = true; cancelAnimationFrame(frame); removeEventListener("resize", sized); home?.classList.remove("lent"); e.remove(); if (up?.e === e) up = null; if (!up) focusQuietly(was?.isConnected && was !== document.body ? was : from); }
  const key = (ev) => { if (ev.key === "Escape") { ev.preventDefault(); ev.stopPropagation(); close(); } }, out = (ev) => { if (!e.contains(ev.target) && !ev.target.closest?.(".toast")) close(); };
  function sized() { source(); target(); dress(); if (!open) return void (to = start); clearWay(true); to = end; if (!frame) rest(); }

  source(); target(); Object.assign(e.style, { left: 0, top: 0, width: end.w + "px", height: end.h + "px" }); trip();
  if (home) { // what was in the pill comes along, and fades as the big version takes over
    const c = getComputedStyle(from), copy = from.cloneNode(true), at = from.getBoundingClientRect(), z = at.width / from.offsetWidth || 1; copy.removeAttribute("id"); copy.tabIndex = -1; seed.append(copy); for (const k of ["--wt", "--small", "--ink"]) seed.style.setProperty(k, c.getPropertyValue(k));
    Object.assign(seed.style, { fontFamily: c.fontFamily, zoom: z, left: (at.left - start.left) / z + "px", top: (at.top - start.top) / z + "px" }); home.classList.add("lent");
  }
  now = resting(start); to = end; if (!still()) draw(); dress(); e.classList.add("on"); addEventListener("resize", sized); begin(); inner.focus({ preventScroll: true });
  e.addEventListener("click", (ev) => ev.target.closest("[data-close]") && close()); up = { name, e, close, toggle: () => (open ? close() : begin()) };
  /* The inside changed. Same place, maybe another size. */
  return { el: inner, close, refit() { if (over) return; const had = end; target(); if (had.w !== end.w || had.h !== end.h) { dress(); clearWay(true); if (open) { to = end; run(); } } else if (!frame) rest(); } };
}
