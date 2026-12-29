/* Time and words: the clock, the greeting, the date, the name of what you're
   searching, and words of your own. They sit straight on the picture unless
   you give them a background. */
import { state } from "./store.js";
import { ICON, esc } from "./util.js";
import { kind, eachPiece, still, EASE } from "./pieces.js";
import { glassy, moveOf } from "./letters.js";
import { font } from "./fonts.js";
import * as src from "./sources.js";

const localeUses24 = /h23|h24/.test(new Intl.DateTimeFormat(undefined, { hour: "numeric" }).resolvedOptions().hourCycle || "");
export const uses24 = () => state.clock24 === "24" || (state.clock24 === "auto" && localeUses24);
/* The wall clock in another city, as an ordinary Date. */
export const timeIn = (zone, d = new Date()) => { if (!zone) return d; try { return new Date(d.toLocaleString("en-US", { timeZone: zone })); } catch { return d; } };
const two = (v) => String(v).padStart(2, "0"), hourText = (h) => (uses24() ? two(h) : String(h % 12 || 12)), half = (h) => (uses24() ? "" : h < 12 ? "AM" : "PM");
export const clockText = (d) => `${hourText(d.getHours())}:${two(d.getMinutes())}${half(d.getHours()) ? " " + half(d.getHours()) : ""}`;
/* The date, the way you like it written. */
export const DAYS = { "": { weekday: "long", month: "long", day: "numeric" }, short: { weekday: "short", month: "short", day: "numeric" }, plain: { month: "long", day: "numeric" }, year: { month: "long", day: "numeric", year: "numeric" }, full: { weekday: "long", month: "long", day: "numeric", year: "numeric" }, day: { weekday: "long" }, num: { year: "numeric", month: "numeric", day: "numeric" } };
export const dayText = (d, style = "") => d.toLocaleDateString(undefined, DAYS[style] || DAYS[""]);
function greeting(h) { const t = h >= 5 && h < 12 ? "Good morning" : h >= 12 && h < 17 ? "Good afternoon" : "Good evening"; return state.userName ? `${t}, ${state.userName}` : t; }
const put = (e, text) => { if (e.textContent !== text) e.textContent = text; };

/* Digits that change on their own: the old one leaves as the new one lands.
   Whatever an earlier change left is cleared first, and if you aren't looking,
   or the digits are glass (js/letters.js moves those), nothing moves at all. */
function digits(e, text, move) {
  const was = e.dataset.was; if (was === text) return; e.dataset.was = text; e.querySelectorAll(".gone").forEach((g) => g.remove());
  if (!was || was.length !== text.length) { e.innerHTML = [...text].map((c) => (c === ":" ? "<i>:</i>" : c === "\n" ? "<br>" : `<b>${c}</b>`)).join(""); return; }
  const kids = e.children; [...text].forEach((c, i) => {
    if (c === was[i]) return; const b = kids[i]; b.textContent = c; if (!move || still() || document.hidden || e.dataset.glass) return;
    const old = b.cloneNode(); old.textContent = was[i]; old.className = "gone"; old.style.left = b.offsetLeft + "px"; old.style.top = b.offsetTop + "px"; e.append(old);
    const o = { duration: move.ms, easing: EASE.go }, soft = move.soft ? `blur(${move.soft}px)` : "none", at = (y) => ({ opacity: 0, transform: `translateY(${y * move.by}em)`, filter: soft }), here = { opacity: 1, transform: "none", filter: "none" };
    b.animate([{ ...at(1), offset: 0 }, { ...at(0.4), offset: 0.2 }, here], { ...o, easing: "ease-out" }); old.animate([here, at(-1)], { duration: move.ms * 0.34, easing: "ease-in", fill: "forwards" }); setTimeout(() => old.remove(), move.ms * 0.34);
  });
}
/* Big digits have more air at their sides than small words do, a 1 most of all.
   Lined up on a side, they move out by that much, so the edges you see line up. */
const AIR = [0.016, 0.092, 0.073, 0.06, 0.035, 0.066, 0.063, 0.076, 0.056, 0.059], pen = new OffscreenCanvas(1, 1).getContext("2d");
function trim(t, p) {
  const n = t.firstChild, s = getComputedStyle(n), text = n.dataset.was, even = !t.classList.contains("glassy") && /^"?Horizon Sans/.test(s.fontFamily);
  const air = (c, right) => { if (even) return AIR[+c] || 0; try { pen.fontStretch = s.fontStretch === "125%" ? "expanded" : "normal"; } catch { /* older */ } pen.font = `${s.fontWeight} 100px ${s.fontFamily}`; const m = pen.measureText(c); return Math.max(0, Math.min(0.2, (right ? m.width - m.actualBoundingBoxRight : -m.actualBoundingBoxLeft) / 100)); };
  n.style.setProperty("--air-l", `${-air(text[0]).toFixed(3)}em`); n.style.setProperty("--air-r", t.lastChild.textContent ? "0em" : `calc(${-air(text.at(-1), true).toFixed(3)}em - var(--dig, 0em))`);
}
const DIAL = `<svg class="dial" viewBox="0 0 200 200" fill="none" stroke="currentColor" stroke-linecap="round">${Array.from({ length: 60 }, (_, i) => `<path d="M100 ${i % 5 ? 11 : 10}V${i % 5 ? 14 : 22}" stroke-width="${i % 5 ? 1.4 : 4}" transform="rotate(${i * 6} 100 100)"${i % 5 ? ' opacity=".6"' : ""}/>`).join("")}<path class="hh" d="M100 108V54" stroke-width="8"/><path class="mm" d="M100 112V28" stroke-width="5"/><path class="ss" d="M100 118V24" stroke="var(--accent)" stroke-width="2"/><circle cx="100" cy="100" r="6" fill="currentColor" stroke="none"/></svg>`;

kind("clock", {
  name: "Clock", icon: ICON.clock, bare: true, many: true,
  make(box) { box.innerHTML = `<p class="greeting" data-line></p><div class="face"></div><p class="date" data-line></p>`; },
  draw(box, p) {
    const d = timeIn(p.zone), face = box.children[1], style = p.face === "dial" ? "dial" : p.face === "stack" ? "stack" : "digits", main = p.id === "clock"; box.classList.add("hero");
    if (face.dataset.style !== style) { face.dataset.style = style; face.innerHTML = style === "dial" ? `<span class="time" data-line="big" role="img">${DIAL}</span>` : `<h1 class="time ${style}" data-line="big"${main ? ' id="time"' : ""}><span class="n" aria-hidden="true"></span><small aria-hidden="true"></small></h1>`; }
    const t = face.firstChild, sec = state.clockSeconds, ap = p.half === "off" || style === "stack" ? "" : half(d.getHours()), big = ap && p.half === "big"; t.setAttribute("aria-label", clockText(d)); t.classList.toggle("glassy", p.letters === "glass"); t.classList.toggle("even", !!sec);
    if (style === "dial") { const s = d.getSeconds(), m = d.getMinutes() + s / 60, h = (d.getHours() % 12) + m / 60, turn = (c, a) => (t.querySelector(c).style.transform = `rotate(${a}deg)`); turn(".hh", h * 30); turn(".mm", m * 6); const ss = t.querySelector(".ss"); ss.style.display = sec ? "" : "none"; if (sec) turn(".ss", s * 6); }
    else { digits(t.firstChild, `${hourText(d.getHours()).padStart(style === "stack" ? 2 : 1, "0")}${style === "stack" ? "\n" : ":"}${two(d.getMinutes())}${sec ? (style === "stack" ? "\n" : ":") + two(d.getSeconds()) : ""}${big ? "\u00a0" + ap : ""}`, moveOf(p)); put(t.lastChild, big ? "" : ap); if (style === "digits") trim(t, p); }
    const g = box.children[0], date = box.children[2]; g.hidden = !p.greet; date.hidden = !p.date && !p.place; put(g, greeting(d.getHours())); put(date, [p.place, p.date && dayText(d, p.day)].filter(Boolean).join(", ")); box.classList.toggle("over", !!p.over); box.classList.toggle("caps", !!p.caps);
    if (main) { g.id = "greeting"; date.id = "date"; }
  },
  tick(box, p, e) { this.draw(box, p); if (p.letters === "glass") glassy(box, p, e); },
  dressed(box, p, e, d) { glassy(box, p, e, d); },
});
kind("greeting", { name: "Greeting", icon: ICON.hand, bare: true, make(box) { box.innerHTML = `<p class="greeting" data-line></p>`; }, draw(box, p) { put(box.firstChild, greeting(new Date().getHours())); box.classList.toggle("caps", !!p.caps); }, tick(box, p) { this.draw(box, p); } });
kind("date", { name: "Date", icon: ICON.calendar, bare: true, many: true, make(box) { box.innerHTML = `<p class="date" data-line></p>`; }, draw(box, p) { const d = timeIn(p.zone); put(box.firstChild, dayText(d, p.day || (p.short ? "short" : ""))); box.classList.toggle("caps", !!p.caps); }, tick(box, p) { this.draw(box, p); } });

const under = (p) => { const d = new Date(); return p.time ? `<b>${clockText(d)}</b>${p.date !== false ? "&ensp;" + esc(dayText(d)) : ""}` : ""; };
function heading(box, p, text) {
  box.classList.add("hero"); if (!box.firstChild) box.innerHTML = `<p class="greeting" data-line></p><p class="wordmark" data-line="big"></p><p class="date" data-line></p>`;
  const [g, w, d] = box.children; g.hidden = !p.greet; put(g, greeting(new Date().getHours())); const h = under(p); d.hidden = !h; if (d.dataset.was !== h) { d.innerHTML = h; d.dataset.was = h; }
  w.hidden = !text; if (w.textContent !== text) { const had = w.textContent; w.textContent = text; if (had) { w.classList.remove("swap"); void w.offsetWidth; w.classList.add("swap"); } }
}
// #full
let engine = "";
const engineName = () => { const k = state.mode, key = src.active(k); return k === "ai" && state.aiMany && state.aiPicks.length > 1 ? `${state.aiPicks.length} AIs` : src.label(k, key); };
kind("name", { name: "Engine name", icon: ICON.search, bare: true, make() {}, draw(box, p) { heading(box, p, (engine = engineName())); }, tick(box, p, e) { this.draw(box, p); if (p.letters === "glass") glassy(box, p, e); }, dressed(box, p, e, d) { glassy(box, p, e, d); } });
/* The search box picked another engine. */
export function nameChanged() { if (engineName() === engine) return false; let any = false; eachPiece((k, box, p, e) => { if (p.t === "name") { k.tick(box, p, e); any = true; } }); return any; }
// #end
kind("text", { name: "My own words", icon: ICON.text, bare: true, many: true, make() {}, draw(box, p) { heading(box, p, p.words || "Your words here"); box.children[1].classList.toggle("plain", !!p.plain); }, tick(box, p, e) { this.draw(box, p); if (p.letters === "glass") glassy(box, p, e); }, dressed(box, p, e, d) { glassy(box, p, e, d); } });
