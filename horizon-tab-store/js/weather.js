/* Weather from Open-Meteo: every country, free, no key, no account.
   One request covers now and every hour of the week, and is reused for ten
   minutes, so ten new tabs cost one request.

   Where: a place you've picked, or where you are if you've allowed that, or
   else the main city of your computer's time zone, which needs no permission
   and works anywhere on Earth. A guess always says so.
   Its license (CC BY 4.0) asks for the link in CREDIT wherever the data shows. */
import { state } from "./store.js";
import { esc, ICON, calm } from "./util.js";
import { kind, eachPiece, piece, elOf } from "./pieces.js";

export const CREDIT = '<a class="textlink" href="https://open-meteo.com/" target="_blank" rel="noopener">Weather data by Open-Meteo.com</a>';
const KEY = "hzWeather6", FRESH = 10 * 60e3;
const S = (d) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
const CLOUD = '<path d="M17.500 10.500h-1a6.500 6.500 0 1 0-6.500 8h7.500a4 4 0 0 0 0-8z"/>', LOW = '<path d="M17.500 8h-1A6.500 6.500 0 1 0 10 15.500h7.500a3.750 3.750 0 0 0 0-7.500z"/>';
const SUN = '<circle cx="12" cy="12" r="4.200"/><path d="M12 2.500v2M12 19.500v2M5.300 5.300l1.400 1.400M17.300 17.300l1.400 1.400M2.500 12h2M19.500 12h2M5.300 18.700l1.400-1.400M17.300 6.700l1.400-1.400"/>', MOON = '<path d="M20.500 13.200A8.500 8.500 0 1 1 10.800 3.500a6.600 6.600 0 0 0 9.700 9.700z"/>';
const CODES = [
  [[0], "Clear", (d) => (d ? SUN : MOON)], [[1], "Mostly clear", (d) => (d ? SUN : MOON)],
  [[2], "Partly cloudy", (d) => (d ? '<path d="M8 4.500V3M3.900 6.400l-1-1M2.500 10.500H1M12.100 6.400l1-1M5.200 12.600a4 4 0 1 1 7.200-3.300"/><path d="M18.500 13h-.700a5 5 0 1 0-4.800 7h5.500a3.500 3.500 0 0 0 0-7z"/>' : '<path d="M6.600 12.700A4.900 4.900 0 0 1 8 3.500a4.300 4.300 0 0 0 5.300 5"/><path d="M18.500 13h-.700a5 5 0 1 0-4.800 7h5.500a3.500 3.500 0 0 0 0-7z"/>')],
  [[3], "Cloudy", () => CLOUD], [[45, 48], "Fog", () => LOW + '<path d="M5 19h14M8 22h8"/>'],
  [[51, 53, 55], "Drizzle", () => LOW + '<path d="M9 19v1.500M13 19v1.500M17 19v1.500"/>'], [[56, 57, 66, 67], "Freezing rain", () => LOW + '<path d="M9 18.500V21M13 18.500V21M17 18.500V21"/>'],
  [[61], "Light rain", () => LOW + '<path d="M9.500 18.500l-1 3M15.500 18.500l-1 3"/>'], [[63, 80, 81], "Rain", () => LOW + '<path d="M8.500 18.500l-1 3M12.500 18.500l-1 3M16.500 18.500l-1 3"/>'], [[65, 82], "Heavy rain", () => LOW + '<path d="M8 18l-1.500 4M12 18l-1.500 4M16 18l-1.500 4"/>'],
  [[71, 73, 75, 77, 85, 86], "Snow", () => LOW + '<path d="M8.500 19h.01M12.500 21h.01M16.500 19h.01M8.500 22h.01M16.500 22h.01"/>'], [[95, 96, 99], "Thunderstorm", () => LOW + '<path d="M12.500 13.500l-2.500 4.500h3.500L11.500 22"/>'],
];
/* The same sky in color: flat shapes, a yellow sun, a cloud the color of the words. */
const PUFF = (y = 0) => `<g class="puff" fill="var(--cloud)" transform="translate(0 ${y})"><circle cx="7.100" cy="14.400" r="4.600"/><circle cx="12.700" cy="10.900" r="6"/><circle cx="18" cy="14.900" r="4.100"/><path d="M7.100 12h10.900v7H7.100z"/></g>`;
const RAYS = "M12 1.700v2.300M12 20v2.300M1.700 12h2.300M20 12h2.300M4.720 4.720l1.630 1.630M17.650 17.650l1.630 1.630M4.720 19.280l1.630-1.630M17.650 6.350l1.630-1.630";
const BRIGHT = '<circle cx="12" cy="12" r="4.900" fill="var(--sunny)"/><path class="rays" d="' + RAYS + '" stroke="var(--sunny)" stroke-width="2"/>', CRESCENT = '<path d="M20.600 14.300A8.900 8.900 0 1 1 10 3.200a7 7 0 0 0 10.600 11.100z" fill="var(--moony)"/>';
const FALL = (d, w = 1.9) => `<path class="fall" d="${d}" stroke="var(--wet)" stroke-width="${w}"/>`, FLAKES = (d) => `<path class="fall slow" d="${d}" stroke="var(--cloud)" stroke-width="2.300"/>`, UP = -4.2;
const ARTS = [
  (d) => (d ? BRIGHT : CRESCENT), (d) => (d ? BRIGHT : CRESCENT), (d) => `<g transform="translate(${d ? "-.280 -.280) scale(.740)" : "-.900 -1.500) scale(.660)"}">${d ? BRIGHT : CRESCENT}</g><g transform="translate(6.100 7.200) scale(.800)">${PUFF()}</g>`, () => PUFF(-0.6),
  () => PUFF(UP) + '<path d="M5.500 18.500h13M8.500 22h7" stroke="var(--cloud)" stroke-width="1.900"/>', () => PUFF(UP) + FALL("M8 18.600v.800M12.500 20.200v.800M17 18.600v.800"), () => PUFF(UP) + FALL("M8 18v2.600M17 18v2.600") + FLAKES("M12.500 20.500h.010"),
  () => PUFF(UP) + FALL("M9.600 18l-.900 2.700M15.300 18l-.900 2.700"), () => PUFF(UP) + FALL("M7.800 18l-.900 2.700M12.600 18l-1.200 3.800M17.300 18l-.900 2.700"), () => PUFF(UP) + FALL("M7 17.800l-1.500 4.300M11.300 17.800l-1.500 4.300M15.600 17.800l-1.500 4.300M19.600 17.800l-1.200 3.400", 2),
  () => PUFF(UP) + FLAKES("M7.800 18.500h.010M12.500 18.200h.010M17.200 18.500h.010M10.100 21.700h.010M14.900 21.700h.010"), () => PUFF(UP) + '<path d="M13.900 12.600l-4.300 5.700h3.100l-1.400 4.300 4.900-6h-3.200l1.600-4z" fill="var(--sunny)" stroke="var(--sunny)" stroke-width=".600"/>',
];
export function sky(code, day = 1) {
  const i = Math.max(0, CODES.findIndex(([n]) => n.includes(code))), c = CODES[i], line = S(c[2](day)), art = `<svg class="art" viewBox="0 0 24 24" fill="none" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ARTS[i](day)}</svg>`;
  return { text: c[1], line, art, icon: state.skyArt === "line" ? line : art };
}
/* Which hour it is there now, as a place in the list of hours. Worked out from
   the clock, not from when the weather was fetched, so an old answer still
   starts at the right spot. */
export function hourNow(d) { const now = new Date(Date.now() + (d.utc_offset_seconds || 0) * 1000).toISOString().slice(0, 13); return Math.max(0, d.hourly?.time?.findIndex((t) => t.slice(0, 13) >= now) ?? 0); }

const read = (k) => { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } }, keep = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* full or blocked */ } };
const get = async (url, ms = 8000) => { const c = new AbortController(), t = setTimeout(() => c.abort(), ms); try { const r = await fetch(url, { signal: c.signal, credentials: "omit" }); if (!r.ok) throw new Error(r.status); return await r.json(); } finally { clearTimeout(t); } };

/* ── Where ── */
const zone = () => Intl.DateTimeFormat().resolvedOptions().timeZone || "";
let here = read("hzPlace") || { lat: 40.7, lon: -74, name: "New York", country: "US", guess: true };
export const place = () => here;
const locate = () => new Promise((ok, no) => navigator.geolocation.getCurrentPosition((p) => ok({ lat: +p.coords.latitude.toFixed(2), lon: +p.coords.longitude.toFixed(2) }), no, { timeout: 9000, maximumAge: 30 * 60e3 }));
export async function settle({ ask = false } = {}) {
  const had = read("hzPlace"); let now = null;
  if (state.weatherFollow) {
    if (had?.live && Date.now() - had.t < 30 * 60e3 && !ask) return (here = had);
    // Only look again quietly if you've already said yes on this computer.
    const allowed = ask || (await navigator.permissions?.query({ name: "geolocation" }).then((p) => p.state === "granted").catch(() => false));
    if (allowed) try { const p = await locate(); now = { ...p, name: "Where you are", country: "", live: true, t: Date.now() }; } catch (e) { if (ask) throw e; }
    if (!now && had?.live) now = had;
  }
  if (!now && Number.isFinite(state.weatherLat) && Number.isFinite(state.weatherLon)) now = { lat: state.weatherLat, lon: state.weatherLon, name: state.weatherPlace, country: state.weatherCountry };
  if (!now) { const z = zone(); if (had?.guess && had.zone === z) return (here = had); const c = (await import("./zones.js")).cityOf(z); now = c ? { ...c, guess: true, zone: z } : { lat: 51.5, lon: -0.1, name: "London", country: "GB", guess: true, zone: z }; }
  keep("hzPlace", now); return (here = now);
}

/* ── Units ── by the country the weather is for, not the browser's language:
   plenty of people outside the US browse in American English. */
const F = /^(US|PR|GU|VI|AS|MP|UM|BS|BZ|KY|PW|FM|MH|LR)$/, MPH = /^(US|PR|GU|VI|AS|MP|UM|GB|IM|JE|GG|KY|BS|BZ|LR|AG|DM|GD|KN|LC|VC|VG|TC|AI|MS|FK|SH)$/, MS = /^(SE|NO|FI|DK|IS|EE|LV|LT|RU|BY|KZ|MN|CN|TW|JP|KR|MO)$/;
export const fahrenheit = () => (state.weatherUnit === "f" ? true : state.weatherUnit === "c" ? false : F.test(here.country || latest?.country || ""));
export const windUnit = () => { const w = state.weatherWind, c = here.country || latest?.country || ""; return w !== "auto" ? w : MPH.test(c) ? "mph" : MS.test(c) ? "ms" : "kmh"; };
export const WIND = { mph: "mph", kmh: "km/h", ms: "m/s", kn: "knots" };

/* ── Fetching ── */
export let latest = null, trouble = false;
const parts = {
  current: "temperature_2m,apparent_temperature,relative_humidity_2m,wind_speed_10m,wind_direction_10m,wind_gusts_10m,weather_code,is_day,dew_point_2m,pressure_msl,visibility,cloud_cover",
  hourly: "temperature_2m,weather_code,is_day,precipitation_probability",
  daily: "weather_code,temperature_2m_max,temperature_2m_min,apparent_temperature_max,precipitation_probability_max,precipitation_sum,sunrise,sunset,uv_index_max,wind_speed_10m_max,wind_gusts_10m_max,wind_direction_10m_dominant",
};
let going = null;
export function refreshWeather({ force = false, asked = false } = {}) { if (!wanted() && !asked) return Promise.resolve(); return (going ||= fetchIt(force).finally(() => (going = null))); }
/* What was fetched last, if it's for the same place and in the same units. */
function kept() { const old = read(KEY), spot = `${here.lat},${here.lon}`; if (!here.country && old?.spot === spot && old.d.country) here = { ...here, country: old.d.country }; const id = `${spot},${fahrenheit()},${windUnit()}`; return { old, spot, id, same: old?.id === id }; }
/* A new tab starts out with what the last one knew, so the pill has its words
   and its size from the first moment. */
export function lastWeather() { if (latest || trouble || !wanted() || (!state.weatherFollow && Number.isFinite(state.weatherLat) && state.weatherLat !== here.lat)) return; const k = kept(); if (k.same) latest = k.old.d; }
async function fetchIt(force) {
  const p = await settle(), { old, spot, id, same } = kept(); if (same) { if (latest !== old.d && latest?.at !== old.d.at) show(old.d); if (!force && Date.now() - old.t < FRESH) return; }
  const url = `https://api.open-meteo.com/v1/forecast?latitude=${p.lat}&longitude=${p.lon}&current=${parts.current}&hourly=${parts.hourly}&daily=${parts.daily}&forecast_days=7&timezone=auto&temperature_unit=${fahrenheit() ? "fahrenheit" : "celsius"}&wind_speed_unit=${windUnit()}&precipitation_unit=${fahrenheit() ? "inch" : "mm"}`;
  for (let i = 0; i < 2; i++) {
    try {
      const d = await get(url); if (!d?.current) throw new Error("empty");
      // Only coordinates to go on: the answer says which time zone, and that says which country, and that says which units.
      if (!here.country && d.timezone) { const c = (await import("./zones.js")).cityOf(d.timezone)?.country; if (c) { here = { ...here, country: c }; keep("hzPlace", here); if (`${spot},${fahrenheit()},${windUnit()}` !== id) return fetchIt(true); } }
      d.country = here.country; d.at = Date.now(); await calm; show(d); keep(KEY, { id, spot, t: Date.now(), d }); return;
    } catch { if (!i) await new Promise((r) => setTimeout(r, 1200)); }
  }
  if (!same) { await calm; latest = null; trouble = true; paint(); } // nothing recent to show: say so, and make the pill the way to fix it
}
const show = (d) => { latest = d; trouble = false; paint(); };
const heard = new Set(); export const onWeather = (fn) => { heard.add(fn); return () => heard.delete(fn); };
const paint = () => { eachPiece((k, box, p, e) => k.weather && k.draw(box, p, e)); for (const fn of heard) fn(); };
/* Is anything on the page showing the weather? */
export const wanted = () => state.pieces.some((p) => p.on !== false && /^(weather|forecast)$/.test(p.t));

/* Open it up: in the middle of the screen, or in a small panel beside the pill. */
export async function openWeather(id) {
  if (!latest) await refreshWeather({ force: true, asked: true }); if (!latest) return; const on = (t) => state.pieces.find((x) => x.t === t && x.on !== false), p = piece(id) || on("weather") || on("forecast"), b = p && elOf(p.id)?.querySelector(".weather, .fc"), { use } = await import("../tab.js");
  if (p?.opens === "beside" && b) (await use("forecast")).toggleForecast(b); else (await use("weather-view")).toggleWeather(b, p);
}
/* ── The pill ── */
kind("weather", {
  name: "Weather", icon: ICON.sun, weather: true, frost: 8,
  make(box, p) { box.innerHTML = `<button type="button" class="weather"${p.id === "weather" ? ' id="weather"' : ""} aria-expanded="false" aria-label="Weather"></button>`; box.firstChild.onpointerenter = (e) => { e.currentTarget.onpointerenter = null; if (p.opens !== "beside") import("../tab.js").then((t) => t.use("weather-view", true)); }; /* so the first press opens at once */ box.firstChild.onclick = () => (latest ? openWeather(p.id) : refreshWeather({ force: true })); },
  draw(box, p) {
    const b = box.firstChild, d = latest; let html;
    if (!d) html = trouble ? `${S(CLOUD)}<span>Weather's unavailable. Try again</span>` : `${S(CLOUD)}<span>Getting the weather</span>`;
    else { const s = sky(d.current.weather_code, d.current.is_day), r = Math.round, name = here.name?.split(",")[0]; html = `${s.icon}<b>${r(d.current.temperature_2m)}°</b>${p.text === false ? "" : `<span>${esc(s.text)}</span>`}${p.range ? `<span>${r(d.daily.temperature_2m_max[0])}° / ${r(d.daily.temperature_2m_min[0])}°</span>` : ""}${(p.place || here.guess) && name ? `<span>${esc(name)}</span>` : ""}`; }
    if (b.dataset.html !== html) { b.innerHTML = html; b.dataset.html = html; } b.title = `${here.name || "Weather"}. Weather data by Open-Meteo.com`;
  },
});

/* ── Finding a place ──
   The service keeps one index per language, so the script you type in decides
   which to ask, and Japanese, Chinese and Korean cities are often filed with
   an ending (東京都, 서울특별시) that nobody types. */
const SCRIPTS = [[/\p{Script=Hangul}/u, ["ko"], ["", "시", "특별시", "광역시", "군"]], [/[\p{Script=Hiragana}\p{Script=Katakana}]/u, ["ja"], ["", "市"]], [/\p{Script=Han}/u, ["ja", "zh"], ["", "市", "都", "府"]], [/\p{Script=Cyrillic}/u, ["ru", "uk", "bg", "sr"]], [/\p{Script=Arabic}/u, ["ar", "fa", "ur"]], [/\p{Script=Devanagari}/u, ["hi", "mr", "ne"]], [/\p{Script=Tamil}/u, ["ta"]], [/\p{Script=Telugu}/u, ["te"]], [/\p{Script=Bengali}/u, ["bn"]], [/\p{Script=Gujarati}/u, ["gu"]], [/\p{Script=Kannada}/u, ["kn"]], [/\p{Script=Malayalam}/u, ["ml"]], [/\p{Script=Gurmukhi}/u, ["pa"]], [/\p{Script=Sinhala}/u, ["si"]], [/\p{Script=Thai}/u, ["th"]], [/\p{Script=Hebrew}/u, ["he"]], [/\p{Script=Greek}/u, ["el"]], [/\p{Script=Georgian}/u, ["ka"]], [/\p{Script=Armenian}/u, ["hy"]], [/\p{Script=Khmer}/u, ["km"]], [/\p{Script=Lao}/u, ["lo"]], [/\p{Script=Myanmar}/u, ["my"]], [/\p{Script=Ethiopic}/u, ["am"]]];
export function searches(q, mine = (navigator.language || "en").slice(0, 2).toLowerCase()) {
  const row = SCRIPTS.find(([re]) => re.test(q)); if (!row) return mine === "en" ? [[q, "en"]] : [[q, mine], [q, "en"]];
  const langs = row[1].includes(mine) ? [mine, ...row[1].filter((l) => l !== mine)] : row[1]; return langs.slice(0, 3).flatMap((l) => (row[2] || [""]).map((end) => [q.endsWith(end) && end ? q : q + end, l])).filter((x, i, a) => a.findIndex((y) => y[0] === x[0] && y[1] === x[1]) === i);
}
export async function findPlaces(q) {
  const at = q.match(/^\s*(-?\d{1,2}(?:\.\d+)?)\s*[,;\s]\s*(-?\d{1,3}(?:\.\d+)?)\s*$/); if (at && Math.abs(at[1]) <= 90 && Math.abs(at[2]) <= 180) return [{ lat: +at[1], lon: +at[2], name: `${at[1]}, ${at[2]}`, country: "", zone: "" }];
  const all = await Promise.allSettled(searches(q).map(([name, language]) => get(`https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(name)}&count=8&language=${language}&format=json`)));
  if (all.every((a) => a.status === "rejected")) return null; const seen = new Set(), out = [];
  for (const a of all) for (const p of a.value?.results || []) { const near = `${p.latitude.toFixed(1)},${p.longitude.toFixed(1)}`; if (seen.has(near)) continue; seen.add(near); out.push({ lat: +p.latitude.toFixed(2), lon: +p.longitude.toFixed(2), name: [...new Set([p.name, p.admin1, p.country].filter(Boolean))].join(", "), country: p.country_code || "", zone: p.timezone || "", size: p.population || 0, exact: p.name.toLowerCase().startsWith(q.toLowerCase().split(",")[0].trim()) }); }
  return out.sort((a, b) => b.exact - a.exact || b.size - a.size).slice(0, 7);
}
/* Choose a place, or go by where you are. */
export function usePlace(p) { Object.assign(state, { weatherLat: p.lat, weatherLon: p.lon, weatherPlace: p.name, weatherCountry: p.country || "", weatherFollow: false }); return refreshWeather({ force: true }); }
export async function followMe() { state.weatherFollow = true; try { await settle({ ask: true }); } catch (e) { state.weatherFollow = false; throw e; } return refreshWeather({ force: true }); }
