/* Asks js/lens.js for finished panes of glass and puts them in place.
   Until a pane arrives, or if a browser can't run the worker, a piece shows its
   plain tint, so nothing ever depends on this.

   Finished panes are kept. Most tabs open on the same picture, in the same size
   of window, with everything in the same place. So the next one has its glass
   from the start, and the worker isn't even needed. */
import { scenes, walls } from "./store.js";
import { note, calm, debounce, within } from "./util.js";
const root = document.documentElement;
let worker = null, broken = false, key = "", source = null, ready = false, seq = 0, falls = 0, watch = 0, nap = 0, wrote = 0;
const jobs = new Map(), queue = [], idlers = []; let opening = 0; // files being opened

function start() {
  if (worker || broken) return worker;
  try {
    const w = (worker = new Worker(new URL("lens.js", import.meta.url), { type: "module" }));
    w.onmessage = ({ data: d }) => {
      if (w !== worker) return d.img?.close?.(); falls = 0; if (d.small) return keepSmall(d); const j = jobs.get(d.id); if (!j || j.seq !== d.seq) return d.img?.close?.(); jobs.delete(d.id); guard();
      if (d.error) note("glass", d.error); try { j.then(d); } catch (e) { note("glass", e); } done();
    };
    w.onerror = (e) => { e.preventDefault?.(); if (w === worker) again(e.message || "stopped"); };
  } catch (e) { note("glass", e); fallBack(); }
  return worker;
}
/* It crashed or went quiet. Start a fresh one and ask again for whatever hadn't
   come back. The third time in a row, do without. */
function again(why) {
  note("glass", why); worker?.terminate(); worker = null; if (++falls > 2) return fallBack(); const left = [...jobs]; jobs.clear(); ready = false; load();
  for (const [id, j] of left) if (j.m.key) j.then({}); else if (id !== "wall") whenReady(() => ask(id, j.m, j.then));
}
/* The browser's own live blur. No bending, but it always works. */
function fallBack() { broken = true; worker?.terminate(); worker = null; const left = [...jobs.values()]; jobs.clear(); queue.length = 0; root.dataset.css = "1"; for (const j of left) if (j.m.do === "letters" || j.m.key) j.then({}); done(); }
export const canBend = () => !broken;
/* Waiting for something? Then there'd better be a sign of life within a few seconds.
   Nothing left to do? Then let it go after a while: it holds a few copies of your
   wallpaper, and people keep a lot of tabs open. It's back in a moment when needed. */
function guard() {
  clearTimeout(watch); clearTimeout(nap); if (jobs.size) watch = setTimeout(() => again("no answer"), 7000);
  else if (worker) nap = setTimeout(function rest() { if (jobs.size || !worker) return; if (!document.hidden && Date.now() - wrote < 90e3) return void (nap = setTimeout(rest, 30e3)); worker.terminate(); worker = null; ready = false; }, 20e3);
}
/* Everything that was asked for has arrived. */
const done = () => { if (!jobs.size && !queue.length && !opening) for (const ok of idlers.splice(0)) ok(); };
export const glassDone = () => new Promise((ok) => { idlers.push(ok); done(); });

function ask(id, m, then) { if (!start()) return; const s = ++seq; jobs.set(id, { seq: s, then, m }); worker.postMessage({ key, ...m, id, seq: s }); guard(); }

/* What's behind the glass. wall: a record from js/look.js. theme: a small
   drawing of the theme, for glass letters when there's no wallpaper. The worker
   only gets to see it once there's something to make. */
export const glassKey = (wall) => `${wall.id}|${wall.added}`;
export function behindGlass(wall, theme) {
  const next = wall ? glassKey(wall) : theme ? theme.id : ""; if (next === key) return; key = next; ready = false; jobs.delete("wall"); source = wall ? { wall } : theme ? { pixels: theme.pixels } : null;
}
const load = () => source && ask("wall", { do: "wall", blob: source.wall?.blob, small: source.wall?.small, pixels: source.pixels }, () => { ready = true; for (const go of queue.splice(0)) go(); });
const whenReady = (fn) => { if (broken) return; if (ready && worker) return fn(); queue.push(fn); if (!jobs.has("wall")) load(); };
/* The size it works from, kept with the picture, so next time it doesn't have to open the big one. */
let lined = null; function keepSmall({ small, key: k }) { const w = [source?.wall, lined].find((w) => w && !w.small && glassKey(w) === k); if (!w) return; w.small = small; calm.then(() => walls.put(w)).catch(() => {}); }

/* ── Kept from last time ── one bundle for each picture and size of window.
   A closed pane is a picture like any other, part of its piece. A canvas would be
   a layer of its own, with a mask of its own for the corners, and with a page
   full of those the graphics chip has five times as much to put together for
   every frame that anything moves. The big pane under the open search box does
   get a canvas: it only has to be faded in, right when you click. */
const HOLD = 6; let scene = "", kept = new Map(), here = new Map(), fresh = false; // want → file, and want → ready to go on screen
const unpack = async (file, how) => { // how: 1 a closed pane, 2 words, 0 for later
  if (how !== 1) return createImageBitmap(file); const i = new Image(), url = URL.createObjectURL(file); i.alt = ""; i.decoding = "sync"; i.src = url; try { await i.decode(); return i; } finally { URL.revokeObjectURL(url); }
};
const opened = (file, how, then, not) => { opening++; unpack(file, how).then(then, not).catch((e) => note("glass", e)).finally(() => { opening--; done(); }); };
const view = () => `${innerWidth}x${innerHeight}@${devicePixelRatio}`, sceneOf = (wall) => `${glassKey(wall)}|${view()}`, idle = () => new Promise((ok) => (globalThis.requestIdleCallback || setTimeout)(ok, { timeout: 4000 }));
export async function recall(wall) {
  const id = sceneOf(wall); if (id === scene) return; scene = id; kept = new Map(); for (const b of here.values()) b.close?.(); here = new Map(); let rec = null; try { rec = await within(scenes.get(id), 500); } catch { return; } if (!rec || scene !== id) return;
  await Promise.all(rec.panes.map(async ([want, file, how]) => { kept.set(want, file); if (how) try { const b = await unpack(file, how); scene === id ? here.set(want, b) : b.close?.(); } catch { kept.delete(want); } }));
  if (Date.now() - rec.t > 36e5) calm.then(idle).then(() => scenes.put({ ...rec, t: Date.now() })).catch(() => {}); // still in use, so it isn't the next to go
}
async function store(id, panes) { await scenes.put({ id, t: Date.now(), panes }); for (const old of (await scenes.all()).sort((a, b) => b.t - a.t).slice(HOLD)) await scenes.del(old.id); }
const inPage = new Set(), words = new Map(); // every pane that belongs to a piece, and every glass word: { want, img }
const asFile = (img) => new Promise((ok) => { try { const c = document.createElement("canvas"); c.width = img.width; c.height = img.height; c.getContext("2d").drawImage(img, 0, 0); c.toBlob(ok, "image/webp", 0.96); } catch { ok(null); } }); // it may be gone already
const keep = debounce(async () => {
  await calm; await idle(); if (!fresh || !source?.wall || broken || document.hidden) return; fresh = false; const at = view(), id = sceneOf(source.wall), panes = []; if (scene !== id) { scene = id; kept = new Map(); }
  for (const s of inPage) { if (!s.skin.isConnected) { inPage.delete(s); continue; } const file = s.shown === s.want && s.want.includes(at) && kept.get(s.want); if (file) panes.push([s.want, file, s.slot === "big" ? 0 : 1]); }
  for (const { want, img } of words.values()) { if (!img.width || !want.includes(at)) continue; const file = kept.get(want) || (await asFile(img)); if (file) panes.push([want, file, 2]); }
  if (scene !== id || !panes.length) return; kept = new Map(panes); try { await store(id, panes); } catch { /* it'll be made again */ }
}, 1800);

/* The next tab shows another picture? Then its glass is made now, while nothing
   is going on. panes: a list of { spec, css, slot }, the way pane() takes them. */
export async function getReady(wall, panes) {
  const id = sceneOf(wall), as = glassKey(wall), at = view(); if (broken || !panes.length || as === key || (await scenes.get(id).catch(() => true)) || !start()) return; lined = wall; ready = false; // it looks at one picture at a time
  const files = await Promise.all([new Promise((ok) => ask("next", { do: "wall", key: as, blob: wall.blob, small: wall.small }, ok)), ...panes.map(({ spec }, i) => new Promise((ok) => ask("next" + i, { do: "pane", file: true, key: as, ...pixels(), ...spec }, ok)))]);
  const made = panes.map(({ spec, css, slot }, i) => [wanted(spec, false, css, as, at), files[i + 1].file, slot === "big" ? 0 : 1]); if (made.every((m) => m[1]) && at === view()) await store(id, made).catch(() => {});
}

/* Every pane knows what it was last asked to show, so asking twice is free.
   live: while something is being dragged. Drawn in place, at half detail.
   css: a size for the picture, when it isn't just the size of its skin.
   list: don't make it, only write down what it would take (getReady above). */
const panes = new WeakMap(), pixels = (live) => ({ W: innerWidth, H: innerHeight, q: live ? 0.5 : Math.min(1.25, devicePixelRatio || 1) }), wanted = (spec, live, css, k = key, at = view()) => JSON.stringify([k, at, spec, live, css]);
export function pane(skin, spec, { slot = "lens", fade = 260, live = false, css = null, list = null } = {}) {
  if (list) return void (spec && list.push({ spec, css, slot }));
  if (!skin) return; let mine = panes.get(skin); if (!mine) panes.set(skin, (mine = {})); const s = (mine[slot] ||= { id: `${slot}${++seq}`, slot, skin }); if (skin.closest("#page")) inPage.add(s);
  if (!spec || broken || !key) { s.want = ""; jobs.delete(s.id); done(); skin.querySelectorAll(`.${slot}`).forEach((c) => c.remove()); s.canvas = null; return; }
  const want = wanted(spec, live, css), keeps = !live && inPage.has(s), how = slot === "big" ? 0 : 1; if (want === s.want) return; s.want = want;
  const put = (img, ms = fade) => {
    if (!img || s.want !== want) return img?.close?.();
    if (root.dataset.arrived && !calm.now) return void calm.then(() => put(img, ms)); // not in the middle of an entrance
    const old = s.canvas, c = img instanceof Image ? img : old && live && !(old instanceof Image) ? old : document.createElement("canvas");
    if (c !== img) { c.width = img.width; c.height = img.height; c.getContext("bitmaprenderer").transferFromImageBitmap(img); } c.className = slot; c.style.cssText = css ? `width:${css[0]}px;height:${css[1]}px` : ""; s.shown = want;
    if (c === old) return; if (old?.isConnected) old.after(c); else skin.prepend(c); s.canvas = c;
    if (!ms || !root.dataset.arrived || root.dataset.motion === "off") return old?.remove();
    const a = c.animate([{ opacity: 0 }, { opacity: 1 }], { duration: ms, easing: "ease-out" }); a.onfinish = a.oncancel = () => old?.remove();
  };
  const now = here.get(want); if (now) { here.delete(want); jobs.delete(s.id); return put(now, 0); }
  if (kept.has(want)) { jobs.delete(s.id); return opened(kept.get(want), how, put, () => { kept.delete(want); s.want = ""; pane(skin, spec, { slot, fade, live, css }); }); }
  whenReady(() => { if (s.want === want) ask(s.id, { do: "pane", file: keeps, ...pixels(live), ...(live && { more: 160 }), ...spec }, ({ img, file }) => { if (!file) return put(img); kept.set(want, file); fresh = true; keep(); opened(file, how, put); }); });
}

/* The same, for words. `mask` is an ImageData with the words drawn in it. */
const print = ({ data, width, height }) => { const d = new Uint32Array(data.buffer); let h = 2166136261; for (let i = 0; i < d.length; i++) h = Math.imul(h ^ d[i], 16777619); return `${width}x${height}:${h >>> 0}`; };
export function glassLetters(id, spec, then, has = false) { // has: it's wearing some already
  if (broken || !key) return then(null); const { mask, ...rest } = spec, want = JSON.stringify([key, view(), print(mask), rest]), had = words.get(id); if (has && had?.want === want && had.img.width) return; // still the right ones
  const show = (img) => { if (root.dataset.arrived && !calm.now) return void calm.then(() => show(img)); if (img) words.set(id, { want, img }); else words.delete(id); then(img); };
  const now = here.get(want); if (now) { here.delete(want); return show(now); }
  if (kept.has(want)) return opened(kept.get(want), 2, show, () => { kept.delete(want); glassLetters(id, spec, then); });
  const first = !wrote; wrote = Date.now(); whenReady(() => ask(id, { do: "letters", W: innerWidth, H: innerHeight, ...spec }, ({ img }) => { show(img); if (first) { fresh = true; keep(); } })); // the next tab may still be opened in the same minute
}
