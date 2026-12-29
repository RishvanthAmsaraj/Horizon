/* The extra pieces: forecast, notes, to-do list, calendar, other cities, a
   countdown and a focus timer. None of this is loaded unless one of them is on
   your page (or you're choosing what to add). */
import { state, save } from "./store.js";
import { esc, ICON, sheet } from "./util.js";
import { kind, elOf } from "./pieces.js";
import { timeIn, clockText } from "./clock.js";
import { latest, openWeather } from "./weather.js";
import { forecastHTML, airFor } from "./forecast.js";
import { book, writeNote, writeTodos } from "./notes.js";
import { toast } from "./search.js";
import { settled, use } from "../tab.js";

await sheet("cards.css");
const once = (box, html) => { if (box.dataset.html === html) return false; box.innerHTML = html; box.dataset.html = html; return true; };
const title = (p, other = "") => (p.title || other ? `<h2>${esc(p.title || other)}</h2>` : "");

kind("forecast", {
  name: "Forecast", icon: ICON.sun, weather: true, frost: 14, many: false,
  make(box, p) { box.classList.add("card", "fc"); box.onclick = (e) => latest && !e.target.closest("a") && openWeather(p.id); box.onpointerenter = () => { box.onpointerenter = null; use("weather-view", true); }; },
  draw(box, p) {
    const had = box.offsetHeight, html = latest ? forecastHTML(latest, { ...p, opens: true }) : "<p>Getting the weather</p>"; if (once(box, html) && had && Math.abs(box.offsetHeight - had) > 4) settled();
    if (latest && p.more !== false) airFor().then((a) => { const e = box.querySelector("[data-air]"); if (e) a ? (e.innerHTML = a) : e.remove(); });
  },
});
kind("note", {
  name: "Note", icon: ICON.note, frost: 14, fresh: () => ({ w: 20, tall: 15 }),
  make(box, p) { box.classList.add("card", "notecard"); box.innerHTML = `<div class="hd"></div><div class="bd"></div>`; writeNote(box.lastChild); },
  draw(box, p) { once(box.firstChild, title(p)); box.style.cssText = `width:${p.w || 20}rem;height:${p.tall || 15}rem`; },
});
kind("todo", {
  name: "To do", icon: ICON.todo, frost: 14, fresh: () => ({ w: 20, tall: 16 }),
  make(box, p) { box.classList.add("card", "todocard"); box.innerHTML = `<div class="hd"></div><div class="bd"></div>`; writeTodos(box.lastChild); },
  draw(box, p) { once(box.firstChild, title(p, "To do")); box.style.cssText = `width:${p.w || 20}rem;height:${p.tall || 16}rem`; },
});

/* ── Calendar ── */
const firstDay = (p) => { if (p.start === "0" || p.start === "1") return +p.start; try { const l = new Intl.Locale(navigator.language), i = l.getWeekInfo?.() || l.weekInfo; return (i?.firstDay ?? 7) % 7; } catch { return 0; } };
const weekNo = (d) => { const t = new Date(d.getFullYear(), d.getMonth(), d.getDate() + 3 - ((d.getDay() + 6) % 7)), f = new Date(t.getFullYear(), 0, 4); return 1 + Math.round(((t - f) / 864e5 - 3 + ((f.getDay() + 6) % 7)) / 7); };
kind("calendar", {
  name: "Calendar", icon: ICON.calendar, frost: 14,
  make(box, p) { box.classList.add("card", "cal"); box.onclick = (e) => { const g = e.target.closest("[data-m]")?.dataset.m; if (g === undefined) return; box.dataset.off = g === "0" ? 0 : (+box.dataset.off || 0) + +g; this.draw(box, p); }; },
  draw(box, p) {
    const now = new Date(), off = +box.dataset.off || 0, m = new Date(now.getFullYear(), now.getMonth() + off, 1), s = firstDay(p), lead = (m.getDay() - s + 7) % 7, days = new Date(m.getFullYear(), m.getMonth() + 1, 0).getDate(), rows = Math.ceil((lead + days) / 7);
    const names = Array.from({ length: 7 }, (_, i) => new Date(2024, 0, 7 + ((s + i) % 7)).toLocaleDateString(undefined, { weekday: "narrow" }));
    let html = `<header><h2>${esc(m.toLocaleDateString(undefined, { month: "long", ...(off ? { year: "numeric" } : {}) }))}</h2>${off ? `<button type="button" class="textlink" data-m="0">Today</button>` : ""}<button type="button" class="round" data-m="-1" aria-label="Month before" style="rotate:90deg">${ICON.chevron}</button><button type="button" class="round" data-m="1" aria-label="Month after" style="rotate:-90deg">${ICON.chevron}</button></header><div class="grid${p.weeks ? " wk" : ""}">${p.weeks ? "<i></i>" : ""}${names.map((n) => `<b>${esc(n)}</b>`).join("")}`;
    for (let r = 0; r < rows; r++) { if (p.weeks) html += `<i>${weekNo(new Date(m.getFullYear(), m.getMonth(), 1 - lead + r * 7 + (s === 0 ? 1 : 0)))}</i>`; for (let c = 0; c < 7; c++) { const d = r * 7 + c - lead + 1; html += d < 1 || d > days ? "<span></span>" : `<span${!off && d === now.getDate() ? ' class="today" aria-current="date"' : ""}>${d}</span>`; } }
    if (once(box, html + "</div>")) settled();
  },
  tick(box, p) { this.draw(box, p); },
});

/* ── Other cities ── */
kind("world", {
  name: "World clock", icon: ICON.globe, frost: 10, many: true,
  fresh: () => { const mine = Intl.DateTimeFormat().resolvedOptions().timeZone; return { cities: [["London", "Europe/London"], ["New York", "America/New_York"], ["Tokyo", "Asia/Tokyo"], ["Dubai", "Asia/Dubai"]].filter(([, z]) => z !== mine).slice(0, 3).map(([name, zone]) => ({ name, zone })) }; },
  make(box) { box.classList.add("card", "world"); },
  draw(box, p) {
    const now = new Date(), day = (d) => Math.round((new Date(d.getFullYear(), d.getMonth(), d.getDate()) - new Date(now.getFullYear(), now.getMonth(), now.getDate())) / 864e5); box.classList.toggle("across", !!p.across);
    once(box, (p.cities || []).map((c) => { const d = timeIn(c.zone, now), n = day(d); return `<div><span>${esc(c.name)}${n ? `<small>${n > 0 ? "Tomorrow" : "Yesterday"}</small>` : ""}</span><b>${esc(clockText(d))}</b></div>`; }).join("") || "<p>Add a city to see its time.</p>");
  },
  tick(box, p) { this.draw(box, p); },
});

/* ── Countdown ── */
kind("countdown", {
  name: "Countdown", icon: ICON.flag, many: true, frost: 6,
  fresh: () => { const n = new Date(), y = new Date(n.getFullYear() + 1, 0, 1); return { title: "New Year", to: `${y.getFullYear()}-01-01` }; },
  make(box) { box.classList.add("card", "count"); },
  draw(box, p) {
    const to = p.to ? new Date(`${p.to}T${p.at || "00:00"}`) : null, now = new Date(); if (!to || isNaN(to)) return void once(box, `<p>Pick a date for ${esc(p.title || "this")}.</p>`);
    const days = Math.round((new Date(to.getFullYear(), to.getMonth(), to.getDate()) - new Date(now.getFullYear(), now.getMonth(), now.getDate())) / 864e5), left = to - now, name = esc(p.title || ""); let n, what;
    if (p.at && left > 0 && left < 864e5) { const m = Math.ceil(left / 6e4); n = `${Math.floor(m / 60)}:${String(m % 60).padStart(2, "0")}`; what = `until ${name || "then"}`; } else if (days > 0) { n = days; what = `${days === 1 ? "day" : "days"} until ${name || to.toLocaleDateString()}`; } else if (!days) { n = "Today"; what = name; } else { n = -days; what = `${days === -1 ? "day" : "days"} since ${name || to.toLocaleDateString()}`; }
    if (once(box, `<b>${n}</b><span>${what}</span>`)) settled();
  },
  tick(box, p) { this.draw(box, p); },
});

/* ── Focus timer ── keeps its place if you close the tab. Only wakes while running. */
const T = "hzTimer"; let run = { on: false, rest: false, left: null, end: 0 }, beat = 0; try { run = { ...run, ...JSON.parse(localStorage.getItem(T)) }; } catch { /* first */ }
const len = (p) => (run.rest ? p.pause || 5 : p.work || 25) * 60, left = (p) => (run.on ? Math.max(0, Math.round((run.end - Date.now()) / 1000)) : run.left ?? len(p));
const hold = () => { try { localStorage.setItem(T, JSON.stringify(run)); } catch { /* full */ } };
function chime() { try { const a = new AudioContext(), t = a.currentTime; [523.25, 659.25, 783.99].forEach((f, i) => { const o = a.createOscillator(), g = a.createGain(); o.frequency.value = f; o.connect(g).connect(a.destination); g.gain.setValueAtTime(0, t + i * 0.16); g.gain.linearRampToValueAtTime(0.16, t + i * 0.16 + 0.03); g.gain.exponentialRampToValueAtTime(0.0001, t + i * 0.16 + 1.5); o.start(t + i * 0.16); o.stop(t + i * 0.16 + 1.6); }); setTimeout(() => a.close(), 2600); } catch { /* no sound here */ } }
kind("timer", {
  name: "Focus timer", icon: ICON.timer, frost: 6,
  make(box, p) {
    box.classList.add("card", "focus"); box.innerHTML = `<svg viewBox="0 0 120 120" fill="none" stroke-width="5" stroke-linecap="round" aria-hidden="true"><circle cx="60" cy="60" r="54" stroke="rgb(var(--ink) / .18)"/><circle class="go" cx="60" cy="60" r="54" pathLength="1" stroke="rgb(var(--ink))" transform="rotate(-90 60 60)"/></svg><div><b role="timer"></b><span></span></div><div class="act"><button type="button" class="round" data-t="go"></button><button type="button" class="round" data-t="over" aria-label="Start over" title="Start over">${ICON.undo}</button></div>`;
    box.onclick = (e) => { const t = e.target.closest("[data-t]")?.dataset.t; if (!t) return; if (t === "over") run = { on: false, rest: false, left: null, end: 0 }; else if (run.on) run = { ...run, on: false, left: left(p) }; else run = { ...run, on: true, end: Date.now() + left(p) * 1000 }; hold(); this.draw(box, p); };
    addEventListener("storage", (e) => { if (e.key === T) { try { run = JSON.parse(e.newValue) || run; } catch { /* keep ours */ } this.draw(box, p); } });
  },
  draw(box, p) {
    clearTimeout(beat); let s = left(p); if (run.on && !s) { const was = run.rest; run = { on: false, rest: !was, left: null, end: 0 }; hold(); if (p.chime !== false && !document.hidden) chime(); toast(was ? "Break's over." : "Time for a break.", 6000); s = left(p); }
    box.querySelector("b").textContent = `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`; box.querySelector("span").textContent = run.rest ? "Break" : "Focus"; box.querySelector(".go").style.strokeDasharray = `${Math.max(0.001, s / len(p))} 2`; const g = box.querySelector('[data-t="go"]'), html = run.on ? PAUSE : PLAY; if (g.dataset.on !== String(run.on)) { g.innerHTML = html; g.dataset.on = run.on; g.setAttribute("aria-label", run.on ? "Pause" : "Start"); g.title = run.on ? "Pause" : "Start"; }
    if (run.on) { document.title = `${box.querySelector("b").textContent} ${run.rest ? "Break" : "Focus"}`; beat = setTimeout(() => elOf(p.id) && this.draw(box, p), 1000 - ((Date.now() - run.end) % 1000 + 1000) % 1000 || 1000); } else if (document.title !== "Horizon") document.title = "Horizon";
  },
  tick(box, p) { this.draw(box, p); }, gone() { clearTimeout(beat); document.title = "Horizon"; },
});
const PLAY = '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M8 5.600v12.800a1 1 0 0 0 1.500.860l10.600-6.400a1 1 0 0 0 0-1.720L9.500 4.740A1 1 0 0 0 8 5.600z"/></svg>', PAUSE = '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><rect x="6.500" y="5" width="4" height="14" rx="1.400"/><rect x="13.500" y="5" width="4" height="14" rx="1.400"/></svg>';
export { state, save, book };
