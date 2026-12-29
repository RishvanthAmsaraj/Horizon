/* ════════════════════════════════════════════════════════════════
   The search bubble: one pill that opens into everything you can do
   with what you typed.

   Lines between "#full" and "#end" are left out of the Chrome Web Store
   edition, which may only search with the browser's own engine. Lines
   starting "//|" exist only there. tools/editions.mjs does the swapping.
   ════════════════════════════════════════════════════════════════ */
import { state, save, ext } from "./store.js";
import { $, esc, ICON, safeHref, debounce, focusQuietly, calm } from "./util.js";
import * as src from "./sources.js";
import { quickAnswer } from "./quick.js";
import { allLinks } from "./links.js";
import { kind, piece, elOf, rectOf, shown, fit, flow, still } from "./pieces.js";
import { pane } from "./glass.js";
// #full
import { askBridge } from "./permissions.js";
// #end

const root = document.documentElement;
const el = { search: $("search"), bubble: $("bubble"), pick: $("pick"), q: $("q"), mic: $("mic"), toggle: $("toggle"), scroll: $("scroll"), answer: $("answer"), suggest: $("suggest"), options: $("options") };
let onPick = () => {};              // the header shows the engine's name, so it wants to know
export const whenPicked = (fn) => { onPick = fn; };

/* ── Going places ── */
export function open(url, { newTab = false, active = true } = {}) {
  const web = /^https?:/i.test(url);
  if (newTab) ext?.tabs ? ext.tabs.create({ url, active }) : window.open(url, "_blank", "noopener");
  else if (web || !ext?.tabs) location.href = url;
  else ext.tabs.update({ url });    // chrome:// pages can only be opened this way
}
let toastTimer = 0;
/* A short message at the bottom, with one thing to press if there is one. */
export function toast(text, ms = 2600, does = null) {
  const t = $("toast"); t.textContent = text; t.classList.add("on"); clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.remove("on"), ms); if (!does) return;
  const b = document.createElement("button"); b.type = "button"; b.className = "textlink"; b.textContent = does.label; b.onclick = () => { t.classList.remove("on"); does.run(); }; t.append(b);
}
export async function copy(text) { try { await navigator.clipboard.writeText(text); return true; } catch { return false; } }

// #full
const canFill = async (origin) => { try { return !!origin && state.aiBridge && (await ext.permissions.contains({ origins: [origin] })); } catch { return false; } };

/* Ask one AI, or several at once. */
export async function askAI(text, { keys, newTab = state.newTab, style = state.aiStyle } = {}) {
  keys ||= state.aiMany && state.aiPicks.length ? state.aiPicks : [state.aiProvider];
  keys = keys.filter((k) => src.source("ai", k));
  const prompt = src.styled(text, style);
  if (keys.length === 1 && keys[0] === "device") { openBubble(); return (await import("./assistant.js")).ask(prompt, el.answer); }
  keys = keys.filter((k) => k !== "device"); const jobs = []; let copied = null;
  for (const k of keys) {
    const t = src.aiTarget(prompt, k); let url = t.url;
    const helper = (t.needsText || state.aiBridgeSubmit) && t.mode !== "run" && (await canFill(t.origin));
    if (helper) {
      // The words go through the extension itself, never the address bar, so no
      // other site can make a link that types into your AI chat.
      const token = await ext.runtime.sendMessage({ action: "hz-handoff", origin: t.origin, prompt, send: state.aiBridgeSubmit }).catch(() => null);
      if (token) url = (src.source("ai", k).url.includes("%s") ? new URL(t.url).origin + (k === "claude" ? "/new" : "/") : src.source("ai", k).url) + "#hz=" + token;
      else copied ??= t.label;
    } else if (t.needsText) copied ??= t.label;
    jobs.push(url);
  }
  if (copied) { const ok = await copy(prompt); toast(ok ? `Copied. Paste it into ${copied} with ${/Mac/.test(navigator.platform) ? "⌘" : "Ctrl+"}V.` : `Couldn't copy. You'll need to retype it in ${copied}.`); await new Promise((r) => setTimeout(r, 850)); }
  if (jobs.length > 1) jobs.forEach((url, i) => open(url, { newTab: true, active: i === 0 }));
  else if (jobs[0]) open(jobs[0], { newTab });
}

/* What Enter does. */
// #store
//| /* Always your browser's own search engine. Horizon doesn't pick one or change it. */
//| export function lookUp(text, { newTab = state.newTab } = {}) { ext.search.query({ text, disposition: newTab ? "NEW_TAB" : "CURRENT_TAB" }); }
//| export async function submit(raw, { newTab = state.newTab } = {}) {
//|   const q = raw.trim(); if (!q) return; const a = src.addressOf(q); if (a) return open(a, { newTab });
//|   remember(q); lookUp(q, { newTab });
//| }
// #full
export async function submit(raw, { newTab = state.newTab, mode = state.mode } = {}) {
  const q = raw.trim(); if (!q) return;
  const b = src.parseBang(q);
  if (b?.q) {
    remember(q);
    if (b.kind === "ai") return askAI(b.q, { keys: [b.val], newTab });
    return open({ web: () => src.webURL(b.q, { engine: b.val }), shop: () => src.shopURL(b.q, b.val), vertical: () => src.webURL(b.q, { vertical: b.val }), url: () => src.siteURL(b.val, b.q) }[b.kind](), { newTab });
  }
  if (mode !== "ai") { const a = src.addressOf(q); if (a) return open(a, { newTab }); }
  remember(q);
  if (mode === "ai") return askAI(q, { newTab });
  open(mode === "shop" ? src.shopURL(q) : src.webURL(q), { newTab });
}
// #end

/* ── Recent searches: off unless you turn it on, and only on this computer ── */
let recent = [];
export async function loadRecent() { if (state.history && ext) recent = (await ext.storage.local.get("hzRecent").catch(() => ({}))).hzRecent || []; else recent = []; }
function remember(q) { if (!state.history || !ext) return; recent = [q, ...recent.filter((x) => x.toLowerCase() !== q.toLowerCase())].slice(0, 80); ext.storage.local.set({ hzRecent: recent }).catch(() => {}); }
export function forgetRecent() { recent = []; ext?.storage.local.remove("hzRecent"); }

/* ── Opening and closing ──
   The box opens downward if there's room, upward if it sits low on the page, and
   otherwise slides up a little to make room. Whatever it would cover makes way,
   and comes back when it closes. */
const TALL = 31 * 16, GUEST = 17 * 16; // px
const zoomOf = () => { const s = piece("search")?.s || 1; return flow ? Math.min(s, 1.2) : s * fit; };
/* Where a piece is, leaving out any animation it's in the middle of. A column scrolls. */
const whereIs = (id) => { if (!flow) return rectOf(id); const e = elOf(id), left = e.offsetLeft, top = e.offsetTop - scrollY; return { left, top, right: left + e.offsetWidth, bottom: top + e.offsetHeight }; };
function openTo(at, tall = TALL) {
  const z = zoomOf(), H = innerHeight, want = Math.min(tall * z * (+state.uiScale || 1), H - 24), below = H - 14 - at.top, above = at.bottom - 14;
  if (below >= want) return { up: false, lift: 0, h: want };
  if (above >= want && at.top > H * 0.62) return { up: true, lift: 0, h: want };
  const lift = Math.max(0, Math.min(want - below, at.top - 14)); return { up: false, lift, h: below + lift };
}
const openRect = (at, o = openTo(at)) => ({ left: at.left, right: at.right, top: o.up ? at.bottom - o.h : at.top - o.lift, bottom: o.up ? at.bottom : at.top - o.lift + o.h });
export const isOpen = () => root.dataset.open === "1";
let opened = null; // where it opened to, while it's open
export function openBubble() {
  if (isOpen() || root.dataset.arrange) return; if (!rectOf("search")) return callSearch(); const me = elOf("search"), at = whereIs("search"), z = zoomOf(), o = (opened = openTo(at, guest ? GUEST : TALL)); if (guest) { const n = openTo(at); if (n.up !== o.up || n.lift !== o.lift) bigPane({ ...o, h: most(at, o) }); }
  me.dataset.up = o.up ? "1" : "0"; if (o.lift) me.style.setProperty("--ride", `0 ${-o.lift / fit}px`); el.bubble.style.setProperty("--room", Math.round(o.h / z) + "px"); if (!guest) makeWay(at, o); else opened.made = 0;
  root.dataset.open = "1"; el.toggle.setAttribute("aria-expanded", "true"); el.toggle.setAttribute("aria-label", "Hide options"); renderSuggestions(); measure();
}
const most = (at, o) => Math.min(TALL * zoomOf() * (+state.uiScale || 1), o.up ? at.bottom - 14 : innerHeight - 14 - at.top + o.lift);
function makeWay(at, o) {
  const box = openRect(at, o), over = { left: box.left - 8, right: box.right + 8, top: box.top - 8, bottom: box.bottom + 8 };
  for (const p of shown()) {
    if (p.id === "search") continue; const e = elOf(p.id), r = whereIs(p.id), across = r.left < over.right && r.right > over.left;
    // What sits above it rides along, so the page keeps its shape.
    const ride = o.lift && across && r.bottom <= at.top + 6 ? o.lift : 0, top = r.top - ride, hidden = (across && top < over.bottom && r.bottom - ride > over.top) || (ride && top < -(r.bottom - r.top) * 0.25);
    if (ride) e.style.setProperty("--ride", `0 ${-ride / fit}px`); e.classList.toggle("away", !!hidden);
  }
}
/* Something smaller over the page, like your words while you dictate. A piece it
   would cut into steps aside, and comes back when it's gone (no box). */
const asided = new Set();
export function aside(box) {
  if (!box) { for (const e of asided) e.classList.remove("away"); asided.clear(); if (opened) makeWay(whereIs("search"), guest ? { ...opened, h: opened.made } : opened); return; } // the box may have opened in the meantime
  for (const p of shown()) {
    if (p.id === "search") continue; const e = elOf(p.id); if (e.classList.contains("away")) continue; const r = whereIs(p.id), w = Math.min(r.right, box.right) - Math.max(r.left, box.left), h = Math.min(r.bottom, box.bottom) - Math.max(r.top, box.top);
    if (w > 0 && h > 0 && (r.bottom - r.top < 96 || (w * h) / ((r.right - r.left) * (r.bottom - r.top)) > 0.14)) { e.classList.add("away"); asided.add(e); } // a big one can take a corner of it
  }
}
export function closeBubble() {
  if (!isOpen()) return; const g = guest; if (g) { showOut(); setTimeout(() => !isOpen() && bigPane(), 460); } opened = null; delete root.dataset.open; el.toggle.setAttribute("aria-expanded", "false"); el.toggle.setAttribute("aria-label", "Show options"); select(-1);
  for (const e of document.querySelectorAll(".piece")) { if (e.classList.contains("away")) { e.classList.replace("away", "back"); setTimeout(() => e.classList.remove("back"), 480); } e.style.removeProperty("--ride"); } el.bubble.style.removeProperty("--bh"); const me = elOf("search"); if (me.classList.contains("called")) { me.classList.remove("called"); if (piece("search")?.on === false || !piece("search")) { me.hidden = true; el.q.value = ""; el.q.blur(); } } // it only came because you called
  g?.gone();
}
/* ── Someone else's turn ── The open box can hold something other than the
   options for a while. Voice mode talks to you in there (js/voice.js), so it
   opens, moves and looks like the box always does. gone: it was closed. */
let guest = null; const watching = new ResizeObserver(() => measure());
export function host(node, gone) {
  guest = { node, gone, was: isOpen() }; $("more").append(node); el.scroll.inert = true; el.bubble.classList.add("hosting"); watching.observe(node); if (isOpen()) measure(); else openBubble();
}
function showOut() { const g = guest; guest = null; if (!g) return null; el.bubble.classList.remove("hosting"); el.scroll.inert = false; watching.unobserve(g.node); g.node.classList.add("leaving"); setTimeout(() => g.node.remove(), 420); return g; }
/* It's done. Back to the options if they were open before, or else closed. */
export function unhost() { if (!guest) return; if (!guest.was) { guest.gone = () => {}; return closeBubble(); } showOut(); measure(); }
/* The closed box, wherever it has moved to, in window pixels. zoom: how much bigger it's drawn. */
export function boxAt() { const r = whereIs("search"), me = elOf("search"), up = opened?.lift || 0; if (!rectOf("search")) { const w = me.offsetWidth, l = (innerWidth - w) / 2; return { left: l, right: l + w, top: innerHeight * 0.2, bottom: innerHeight * 0.2 + 60, zoom: 1 }; } return { left: r.left, right: r.right, top: r.top - up, bottom: r.bottom - up, zoom: zoomOf() }; }
/* The box is exactly as tall as what's in it, up to the room there is. */
function measure() { const row = el.bubble.querySelector(".row").offsetHeight; if (row) el.bubble.style.setProperty("--row", row + "px"); if (!isOpen()) return;
  if (guest && opened) guest.node.style.maxHeight = Math.floor(most(whereIs("search"), opened) / zoomOf() - row - 4) + "px"; // anything longer scrolls in there
  const need = row + 4 + (guest ? guest.node.offsetHeight : el.scroll.firstElementChild.offsetHeight + 28), z = zoomOf(); let room = parseFloat(el.bubble.style.getPropertyValue("--room")) || 480;
  // A guest gets the room it turns out to need, and only what it really covers has to go.
  if (guest && opened) { const at = whereIs("search"), h = Math.min(need * z, most(at, opened)); if (h / z > room) { opened.h = h; el.bubble.style.setProperty("--room", (room = Math.round(h / z)) + "px"); } if (!(opened.made >= h)) { opened.made = h; makeWay(at, { ...opened, h }); } }
  el.bubble.style.setProperty("--bh", Math.min(room, need) + "px"); }
/* No search box on the page? Typing, or pressing /, still brings one up. */
export function callSearch() {
  const me = elOf("search"); if (!me.hidden || isOpen()) return; me.hidden = false; me.classList.add("called"); const w = Math.min(680, innerWidth - 32), at = { left: (innerWidth - w) / 2, right: (innerWidth + w) / 2, top: innerHeight * 0.2, bottom: innerHeight * 0.2 + 60 };
  el.bubble.style.setProperty("--room", Math.min(TALL, innerHeight * 0.75) + "px"); root.dataset.open = "1"; el.toggle.setAttribute("aria-expanded", "true"); renderSuggestions(); measure(); el.q.focus();
  if (!still()) me.animate([{ opacity: 0, transform: "translateY(-10px) scale(.98)" }, { opacity: 1, transform: "none" }], { duration: 260, easing: "cubic-bezier(.2,0,0,1)" });
}
let big = null; const bigPane = (to) => big?.(to);
kind("search", {
  frost: 8,
  name: "Search", icon: ICON.search,
  area: (at) => { const o = openRect(at); return { left: o.left, right: o.right, top: Math.min(o.top, at.top), bottom: Math.max(o.bottom, at.bottom) }; },
  draw(box, p, e) { e.dataset.hide = (p.hide || []).join(" "); lay(); },
  /* Two panes: one for the closed box, and one ready for the open box, so
     opening never waits. Text sits on the open one, so it's softer. */
  glass(e, spec, p, o) {
    const skin = e.querySelector(".skin"), z = zoomOf(), at = rectOf(p.id), from = spec || o.open; if (!from) { if (o.list) return; big = null; pane(skin, null); pane(skin, null, { slot: "big" }); return; }
    const list = o.list, open = (to) => { const r = openRect(at, to), b = { ...from, x: Math.round(r.left), y: Math.round(r.top), w: Math.round(r.right - r.left), h: Math.round(r.bottom - r.top), blur: Math.max(from.blur, 20) }; pane(skin, b, { slot: "big", fade: 0, css: [b.w / z, b.h / z], list }); };
    pane(skin, spec, { ...o, css: spec && [spec.w / z, spec.h / z] }); if (o.live) return; if (list) return open(openTo(at));
    big = (to = openTo(at)) => { e.dataset.up = to.up ? "1" : "0"; open(to); };
    e.dataset.up = openTo(at).up ? "1" : "0"; calm.then(() => { clearTimeout(this.soon); this.soon = setTimeout(bigPane, 350); });
  },
});

/* ── Drawing the options ── */
const seg = (name, items, val, off = {}) => `<div class="seg" role="${name === "mode" ? "tablist" : "radiogroup"}" data-seg="${name}" style="--n:${items.length};--i:${Math.max(0, items.findIndex(([k]) => k === val))}">${items.map(([k, l]) => `<button type="button" role="${name === "mode" ? "tab" : "radio"}" data-v="${k}" aria-${name === "mode" ? "selected" : "checked"}="${k === val}"${off[k] ? ` disabled title="${esc(off[k])}"` : ""}>${esc(l)}</button>`).join("")}</div>`;
export const toggle = (id, text, on, { off = "", tip = "" } = {}) => `<button type="button" class="sw" role="switch" data-sw="${id}" aria-checked="${!!on}"${off ? ` disabled title="${esc(off)}"` : tip ? ` title="${esc(tip)}"` : ""}><i></i>${esc(text)}</button>`;

// #full
export function render() {
  const kind = state.mode, key = src.active(kind), many = kind === "ai" && state.aiMany && state.aiPicks.length > 1;
  el.pick.innerHTML = `${many ? ICON.spark : src.icon(kind, key)}<span>${esc(many ? `${state.aiPicks.length} AIs` : src.label(kind, key))}</span>`;
  el.pick.classList.toggle("small", !!el.q.value); el.pick.title = "Choose where to search";
  el.q.placeholder = kind === "ai" ? (many ? "Ask them all" : key === "device" ? "Ask anything" : `Ask ${src.label("ai", key)}`) : kind === "shop" ? `Search ${src.label("shop", key)}` : state.placeholder || "Search the web";
  const modes = el.options.querySelector('[data-seg="mode"]');
  if (modes) setSeg(modes, kind); else el.options.innerHTML = `<div class="bar o-modes">${seg("mode", Object.entries(src.KINDS), kind)}</div><div class="tiles" id="tiles" role="group"></div><div id="extras"></div>`;
  renderTiles(); renderExtras(); onPick(kind, key); measure();
}
// #store
//| export function render() {
//|   el.pick.innerHTML = ICON.search; el.pick.title = "Show shortcuts"; el.pick.setAttribute("aria-label", "Show shortcuts"); el.q.placeholder = state.placeholder || "Search the web";
//|   const modes = el.options.querySelector('[data-seg="mode"]');
//|   if (modes) setSeg(modes, state.mode); else el.options.innerHTML = `<div class="bar o-modes">${seg("mode", Object.entries(src.KINDS), state.mode)}</div><div class="tiles" id="tiles" role="group"></div><p class="note">Searches use your browser's own search engine. These open the site.</p>`;
//|   renderTiles();
//| }
// #end
function setSeg(s, val) { const b = [...s.children], i = b.findIndex((x) => x.dataset.v === val), attr = s.dataset.seg === "mode" ? "aria-selected" : "aria-checked"; b.forEach((x, n) => x.setAttribute(attr, n === i)); s.style.setProperty("--i", Math.max(0, i)); }
/* Names centered beside their icons, or whichever way its card says. */
const lay = () => { const box = $("tiles"), how = piece("search")?.tiles; if (box) for (const k of ["left", "big", "marks"]) box.classList.toggle(k, how === k); };
function renderTiles() {
  const kind = state.mode, box = $("tiles"); lay(); box.classList.toggle("ai", kind === "ai"); box.setAttribute("aria-label", src.KINDS[kind]);
  const all = src.list(kind), sizes = kind === "ai" ? [5, 4, 3] : [4, 3, 5]; box.dataset.per = all.length <= sizes[0] ? sizes[0] : sizes.find((n) => all.length % n !== 1) || sizes[0]; // nobody left alone on the last row
  // #store
  //| box.innerHTML = all.map(({ key, label, home }) => `<a class="tile" href="${esc(home)}" target="_blank" rel="noopener" title="${esc(label)}">${src.icon(kind, key)}<span>${esc(label)}</span></a>`).join("");
  // #full
  box.innerHTML = all.map(({ key, label }) => { const on = kind === "ai" && state.aiMany ? state.aiPicks.includes(key) : src.active(kind) === key; return `<button type="button" class="tile" data-key="${esc(key)}" aria-pressed="${on}" title="${esc(label)}">${src.icon(kind, key)}<span>${esc(label)}</span></button>`; }).join("");
  // #end
}
// #full
function renderExtras() {
  const x = $("extras"), kind = state.mode;
  if (kind === "web") {
    const e = src.source("web", state.searchEngine), custom = !src.WEB[state.searchEngine], off = {};
    if (custom) for (const v of ["article", "images", "video"]) off[v] = `Horizon doesn't know ${e.label}'s address for this`;
    x.innerHTML = `<div class="bar o-kinds" style="margin-bottom:.625rem">${seg("vertical", Object.entries(src.VERTICALS), custom ? "all" : state.vertical, off)}${toggle("noai", "No AI answers", state.aiFreeOn && e.noAI, { off: e.noAI ? "" : `${e.label} doesn't put an AI answer on top`, tip: "Leave out the AI answer above the results" })}</div><div class="bar o-filters">` +
      src.REFINER_ORDER.map((k) => {
        const r = src.REFINERS[k], on = state.refiners.includes(k), no = k === "recent" && !e.month ? `${e.label} has no link for this` : "";
        if (k !== "file") return toggle(k, r.label, on && !no, { tip: r.tip, off: no });
        return `<span class="bar" style="gap:.25rem" title="${esc(r.tip)}">${toggle("file", "File", on)}<input class="ext" id="ext" value="${esc(state.fileExt)}" maxlength="6" spellcheck="false" aria-label="File type"></span>`;
      }).join("") + `</div>`;
  } else if (kind === "ai") {
    const styles = [...Object.entries(src.STYLES).map(([k, s]) => [k, s.label]), ...state.customStyles.map((s) => [s.id, s.label])], gpt = state.aiMany ? state.aiPicks.includes("chatgpt") : state.aiProvider === "chatgpt";
    x.innerHTML = `<div class="pills o-styles" role="radiogroup" aria-label="How to ask">${styles.map(([k, l]) => `<button type="button" class="pill" role="radio" data-style="${esc(k)}" aria-checked="${state.aiStyle === k}">${esc(l)}</button>`).join("")}</div>
      <div class="bar o-styles" style="margin-top:.625rem">${toggle("many", "Ask several at once", state.aiMany)}${gpt ? toggle("aiweb", "Let ChatGPT search the web", state.aiWeb) : ""}</div><p class="note">${aiNote()}</p>`;
  } else x.innerHTML = `<p class="note">Searches ${esc(src.label("shop", state.shopSite))} directly.</p>`;
}
function aiNote() {
  if (state.aiMany) { const n = state.aiPicks.map((k) => src.label("ai", k)); return n.length < 2 ? "Pick two or more to ask them all the same thing." : `Opens ${n.length} tabs: ${esc(n.slice(0, -1).join(", "))} and ${esc(n.at(-1))}.`; }
  const p = src.source("ai", state.aiProvider), n = esc(p.label);
  if (p.mode === "device") return "Answers right here, on your computer. Nothing you ask leaves it.";
  if (p.mode === "run") return `${n} answers as soon as it opens.`;
  if (p.mode === "paste") return state.aiBridge ? `${n} opens with your question ${state.aiBridgeSubmit ? "already sent" : "typed in for you"}.` : `${n} can't be filled in by a link, so your question is copied for you to paste. <button type="button" class="textlink" data-act="bridge">Fill it in for me</button>`;
  return state.aiBridge && state.aiBridgeSubmit ? `${n} opens and your question is sent for you.` : `${n} opens with your question typed in. Press Enter there to send it.`;
}
// #end

/* ── Suggestions ── */
let rows = [], at = -1, online = [], onlineFor = "";
const mark = (text, q) => { const i = text.toLowerCase().indexOf(q.toLowerCase()); return i < 0 || !q ? esc(text) : esc(text.slice(0, i)) + `<b>${esc(text.slice(i, i + q.length))}</b>` + esc(text.slice(i + q.length)); };
function build(q) {
  const out = []; if (!state.suggest) return out;
  if (!q) return recent.slice(0, 4).map((r) => ({ icon: ICON.clock, html: esc(r), run: (o) => submit(r, o) }));
  // #full
  const lone = q.match(/^!([a-z0-9]*)$/i);
  if (lone) return Object.keys(src.BANGS).filter((t) => t.startsWith(lone[1].toLowerCase())).slice(0, 7).map((t) => ({ icon: ICON.search, html: `<b>!${t}</b>&ensp;${esc(src.bangLabel(t))}`, fill: `!${t} ` }));
  const b = src.parseBang(q); if (b?.q) return [{ icon: ICON.search, html: `${b.kind === "ai" ? "Ask" : "Search"} ${esc(b.label)}: <b>${esc(b.q)}</b>`, run: (o) => submit(q, o) }];
  // #end
  const ans = quickAnswer(q); if (ans) out.push({ icon: ICON.calc, html: `<b>${esc(ans)}</b>`, hint: "Copy", run: async () => { await copy(ans.replace(/(?<=\d),(?=\d{3})/g, "")); toast("Copied"); } });
  const addr = !(state.mode === "ai" && src.aiTarget) && src.addressOf(q); if (addr) out.push({ icon: ICON.open, html: `Open <b>${esc(q)}</b>`, run: (o) => open(addr, o) });
  const low = q.toLowerCase();
  if (q.length > 1) for (const l of allLinks()) { if (out.length > 3) break; const host = l.url.replace(/^https?:\/\/(www\.)?/, ""); if (l.label.toLowerCase().startsWith(low) || host.toLowerCase().startsWith(low)) out.push({ icon: ICON.globe, html: `${mark(l.label || host, q)}`, run: (o) => open(safeHref(l.url), o) }); }
  const seen = new Set([low]);
  for (const r of recent) { if (out.length > 4) break; if (r.toLowerCase().startsWith(low) && !seen.has(r.toLowerCase())) { seen.add(r.toLowerCase()); out.push({ icon: ICON.clock, html: mark(r, q), run: (o) => submit(r, o) }); } }
  // #full
  if (onlineFor && low.startsWith(onlineFor.toLowerCase().slice(0, low.length))) for (const s of online) { if (out.length > 5) break; if (!seen.has(s.toLowerCase())) { seen.add(s.toLowerCase()); out.push({ icon: ICON.search, html: mark(s, q), run: (o) => submit(s, o) }); } }
  if (state.mode === "ai") out.push({ icon: ICON.search, html: `Search ${esc(src.label("web", state.searchEngine))} instead`, run: (o) => submit(q, { ...o, mode: "web" }) });
  else out.push({ icon: ICON.spark, html: `Ask ${esc(src.inWords("ai", state.aiProvider))} instead`, hint: "Shift+Enter", run: (o) => askAI(q, o) });
  // #end
  return out;
}
export function renderSuggestions() {
  const q = el.q.value.trim(); rows = build(q); at = -1;
  el.suggest.hidden = !rows.length; el.q.removeAttribute("aria-activedescendant"); el.q.setAttribute("aria-expanded", isOpen() && rows.length > 0);
  if (isOpen()) requestAnimationFrame(measure);
  el.suggest.innerHTML = rows.map((r, i) => `<button type="button" class="sug" role="option" id="s${i}" data-i="${i}" tabindex="-1" aria-selected="false">${r.icon}<span class="t">${r.html}</span>${r.hint ? `<kbd>${r.hint}</kbd>` : ""}</button>`).join("");
}
function select(i) { at = i; [...el.suggest.children].forEach((c, n) => c.setAttribute("aria-selected", n === i)); if (i >= 0) { el.q.setAttribute("aria-activedescendant", "s" + i); $("s" + i).scrollIntoView({ block: "nearest" }); } else el.q.removeAttribute("aria-activedescendant"); }
function choose(i, o) { const r = rows[i]; if (!r) return; if (r.fill) { setText(r.fill); el.q.focus(); } else r.run(o); }

// #full
/* Suggestions from the web are opt-in: with them on, what you type is sent to
   DuckDuckGo as you type it. */
let ctl;
const fetchOnline = debounce(async (q) => {
  if (!state.suggestNet || state.mode === "ai" || q.length < 2 || q.startsWith("!") || /^https?:/i.test(q)) return;
  ctl?.abort(); ctl = new AbortController();
  try { const j = await (await fetch(`https://duckduckgo.com/ac/?q=${encodeURIComponent(q)}&type=list`, { signal: ctl.signal, credentials: "omit" })).json(); if (el.q.value.trim() !== q) return; online = Array.isArray(j?.[1]) ? j[1].slice(0, 5) : []; onlineFor = q; const keep = at; renderSuggestions(); if (keep >= 0 && keep < rows.length) select(keep); } catch { /* offline, or typed on */ }
}, 130);
// #end

/* ── Text ── */
/* quiet: more is on its way (you're dictating), so don't open the options or look anything up yet. */
export function setText(t, quiet = false) { el.q.value = t; changed(quiet); }
const sized = CSS.supports("field-sizing", "content");
function changed(quiet) {
  // #full
  el.pick.classList.toggle("small", !!el.q.value); if (!(state.mode === "ai" && state.aiProvider === "device")) el.answer.hidden = true;
  // #end
  if (!sized) { el.q.style.height = "auto"; el.q.style.height = el.q.scrollHeight + "px"; }
  if (quiet === true) return; renderSuggestions(); if (el.q.value.trim()) openBubble();
  // #full
  fetchOnline(el.q.value.trim());
  // #end
}

/* ── Changing things ── */
// #full
export function pickSource(kind, key) { state.mode = kind; if (kind === "ai" && state.aiMany) { const p = new Set(state.aiPicks); p.has(key) ? p.delete(key) : p.add(key); state.aiPicks = [...p]; if (p.size) state.aiProvider = [...p][0]; } else state[src.ACTIVE[kind]] = key; save(); render(); renderSuggestions(); }
const flip = (a, k) => (a.includes(k) ? a.filter((x) => x !== k) : [...a, k]);
// #end

/* Arrow keys move to whatever is nearest in that direction. */
function move(from, dir) {
  const a = from.getBoundingClientRect(), ax = a.left + a.width / 2, ay = a.top + a.height / 2, v = dir === "ArrowUp" || dir === "ArrowDown", s = dir === "ArrowUp" || dir === "ArrowLeft" ? -1 : 1; let best, bd = 1e9;
  for (const b of el.options.querySelectorAll("button:not(:disabled), a, input")) { if (b === from) continue; const r = b.getBoundingClientRect(), dx = r.left + r.width / 2 - ax, dy = r.top + r.height / 2 - ay, along = (v ? dy : dx) * s, off = Math.abs(v ? dx : dy); if (along < 6 || (!v && off > 14)) continue; const d = along + off * (v ? 0.6 : 3); if (d < bd) { bd = d; best = b; } }
  if (best) best.focus(); else if (dir === "ArrowUp") el.q.focus();
}

export function initSearch() {
  new ResizeObserver(measure).observe(el.scroll.firstElementChild); new ResizeObserver(measure).observe(el.bubble.querySelector(".row"));
  el.toggle.innerHTML = ICON.chevron; el.mic.innerHTML = ICON.mic; render();
  el.q.addEventListener("focus", () => focusQuietly.on || openBubble()); el.q.addEventListener("click", openBubble); el.q.addEventListener("input", changed);
  el.toggle.addEventListener("click", () => { if (isOpen()) { closeBubble(); el.q.blur(); } else { el.q.focus(); openBubble(); } });
  el.pick.addEventListener("click", () => { if (isOpen()) closeBubble(); else { el.q.focus(); openBubble(); } });
  el.bubble.addEventListener("submit", (e) => { e.preventDefault(); submit(el.q.value); });
  document.addEventListener("pointerdown", (e) => { if (isOpen() && !el.bubble.contains(e.target) && !e.target.closest(".panel, .veil")) closeBubble(); });

  el.q.addEventListener("keydown", (e) => {
    if (e.isComposing) return;                      // still choosing characters (Japanese, Chinese…)
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      const away = (e.key === "ArrowUp") === (elOf("search").dataset.up === "1"); // away from the box, whichever way it opens
      if (el.q.value.includes("\n") && at < 0 && e.key === "ArrowUp") return;
      e.preventDefault(); if (!isOpen()) return openBubble();
      const n = at + (away ? 1 : -1);
      if (away && n >= rows.length) { select(-1); el.options.querySelector('[aria-selected="true"], button')?.focus(); } else select(Math.max(-1, n));
    } else if (e.key === "Enter") {
      const newTab = e.ctrlKey || e.metaKey || state.newTab;
      // #full
      if (e.shiftKey && state.mode === "ai") return; // a new line, for longer questions
      if (e.shiftKey && at < 0) { e.preventDefault(); return askAI(el.q.value.trim(), { newTab }); }
      // #end
      e.preventDefault(); if (at >= 0) choose(at, { newTab }); else submit(el.q.value, { newTab });
    } else if (e.altKey && /^[123]$/.test(e.key)) { e.preventDefault(); state.mode = Object.keys(src.KINDS)[e.key - 1]; save(); render(); renderSuggestions(); }
  });
  el.suggest.addEventListener("mousedown", (e) => e.preventDefault());
  el.suggest.addEventListener("click", (e) => { const b = e.target.closest(".sug"); if (b) choose(+b.dataset.i, { newTab: e.ctrlKey || e.metaKey || state.newTab }); });

  // #store
  //| el.options.addEventListener("click", (e) => { const b = e.target.closest("[data-v]"); if (!b) return; state.mode = b.dataset.v; save(); render(); if (e.detail > 0) el.q.focus(); });
  //| el.options.addEventListener("keydown", (e) => { if (e.key.startsWith("Arrow")) { e.preventDefault(); move(document.activeElement, e.key); } });
  // #full
  el.options.addEventListener("click", async (e) => {
    const b = e.target.closest("button"); if (!b) return; const mouse = e.detail > 0; let back = mouse;
    if (b.dataset.key) { pickSource(state.mode, b.dataset.key); back = !state.aiMany || state.mode !== "ai"; }
    else if (b.dataset.v) { const s = b.closest(".seg"); if (s.dataset.seg === "mode") { state.mode = b.dataset.v; save(); render(); renderSuggestions(); } else { state.vertical = b.dataset.v; setSeg(s, b.dataset.v); save(); } }
    else if (b.dataset.style) { state.aiStyle = b.dataset.style; save(); b.parentNode.querySelectorAll(".pill").forEach((p) => p.setAttribute("aria-checked", p === b)); }
    else if (b.dataset.act === "bridge") { if (await askBridge()) { render(); toast("Done. Horizon will type your question in for you."); } }
    else if (b.dataset.sw) {
      const k = b.dataset.sw, on = b.getAttribute("aria-checked") !== "true"; b.setAttribute("aria-checked", on);
      if (k === "noai") state.aiFreeOn = on;
      else if (k === "aiweb") state.aiWeb = on;
      else if (k === "many") { state.aiMany = on; if (on && !state.aiPicks.length) state.aiPicks = [state.aiProvider]; }
      else state.refiners = flip(state.refiners, k);
      save(); if (k === "many") render();
    }
    if (back) el.q.focus();
  });
  el.options.addEventListener("input", (e) => { if (e.target.id !== "ext") return; const v = e.target.value.toLowerCase().replace(/[^a-z0-9]/g, ""); e.target.value = v; state.fileExt = v || "pdf"; if (v && !state.refiners.includes("file")) { state.refiners.push("file"); el.options.querySelector('[data-sw="file"]').setAttribute("aria-checked", "true"); } save(); });
  el.options.addEventListener("keydown", (e) => { if (e.key.startsWith("Arrow") && !(e.target.id === "ext" && /Left|Right/.test(e.key))) { e.preventDefault(); move(document.activeElement, e.key); } else if (e.target.id === "ext" && e.key === "Enter") { e.preventDefault(); el.q.focus(); } });
  // #end
}
