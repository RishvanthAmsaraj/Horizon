/* The next hours and days: opened from the weather pill, or as a piece on the
   page. The forecast itself needs no extra request; only air quality does. */
import { esc, sheet } from "./util.js";
import { state } from "./store.js";
import { latest, sky, place, windUnit, WIND, CREDIT, hourNow, fahrenheit } from "./weather.js";
import { uses24 } from "./clock.js";
import { panel, isUp, shut } from "./panel.js";
import { use } from "../tab.js";

await sheet("cards.css");
const r = Math.round, DROP = '<svg viewBox="0 0 12 14" fill="currentColor" aria-hidden="true"><path d="M6 0.800C8.400 4 10.500 6.200 10.500 8.800a4.500 4.500 0 0 1-9 0C1.500 6.200 3.600 4 6 .800z"/></svg>';
/* The service answers in the place's own time, so read the clock off the text
   instead of converting it to this computer's zone. */
export const clockOf = (iso, minutes = true) => { const h = +iso.slice(11, 13), m = iso.slice(14, 16); return uses24() ? `${String(h).padStart(2, "0")}${minutes ? ":" + m : ""}` : `${h % 12 || 12}${minutes ? ":" + m : ""} ${h < 12 ? "AM" : "PM"}`; };
export const dayOf = (iso) => new Date(iso + "T12:00").toLocaleDateString(undefined, { weekday: "short" });
export const uvText = (v) => (v < 2.5 ? "low" : v < 5.5 ? "moderate" : v < 7.5 ? "high" : v < 10.5 ? "very high" : "extreme");

export function forecastHTML(d, { hours = true, days = 5, more = true, count = 7, opens = false } = {}) { // opens: the top is a button for the big view
  const c = d.current, s = sky(c.weather_code, c.is_day), D = d.daily, n = Math.min(days, D?.time?.length || 0), H = d.hourly;
  const top = opens ? ["button type=\"button\" aria-label=\"Open the weather\"", "button"] : ["div", "div"]; let html = `<${top[0]} class="now">${s.icon}<b>${r(c.temperature_2m)}°</b><span><strong>${esc(s.text)}</strong>High ${r(D.temperature_2m_max[0])}°, low ${r(D.temperature_2m_min[0])}°</span></${top[1]}>`;
  if (hours && H?.time) html += `<div class="hours" style="--n:${count}">${Array.from({ length: count }, (_, i) => hourNow(d) + i * 2).filter((j) => H.time[j]).map((j, i) => { const k = i ? sky(H.weather_code[j], H.is_day[j]) : s, wet = H.precipitation_probability?.[j]; return `<span title="${esc(k.text)}">${i ? clockOf(H.time[j], false) : "Now"}${k.icon}<b>${r(i ? H.temperature_2m[j] : c.temperature_2m)}°</b><small>${wet >= 15 ? r(wet) + "%" : ""}</small></span>`; }).join("")}</div>`;
  if (n) { const lo = Math.min(...D.temperature_2m_min.slice(0, n)), hi = Math.max(...D.temperature_2m_max.slice(0, n)), span = hi - lo || 1; html += `<div class="days">${Array.from({ length: n }, (_, i) => { const a = D.temperature_2m_min[i], b = D.temperature_2m_max[i], k = sky(D.weather_code[i]), wet = D.precipitation_probability_max?.[i], at = i ? "" : `<em style="left:${Math.max(0, Math.min(100, ((c.temperature_2m - lo) / span) * 100))}%"></em>`; return `<div class="day" title="${esc(k.text)}"><span>${i ? dayOf(D.time[i]) : "Today"}</span>${k.icon}<small>${wet >= 15 ? DROP + r(wet) + "%" : ""}</small><span>${r(a)}°</span><span class="range"><i style="left:${((a - lo) / span) * 100}%;right:${((hi - b) / span) * 100}%"></i>${at}</span><span>${r(b)}°</span></div>`; }).join("")}</div>`; }
  if (more) { const uv = D.uv_index_max?.[0]; html += `<dl class="facts"><div><dt>Feels like</dt><dd>${r(c.apparent_temperature)}°</dd></div><div><dt>Wind</dt><dd>${r(c.wind_speed_10m)} ${WIND[windUnit()]}</dd></div><div><dt>Humidity</dt><dd>${r(c.relative_humidity_2m)}%</dd></div>${Number.isFinite(uv) ? `<div><dt>UV</dt><dd>${r(uv)}, ${uvText(uv)}</dd></div>` : ""}${D.sunrise?.[0] ? `<div><dt>Sunrise</dt><dd>${clockOf(D.sunrise[0])}</dd></div><div><dt>Sunset</dt><dd>${clockOf(D.sunset[0])}</dd></div>` : ""}${Number.isFinite(D.precipitation_probability_max?.[0]) ? `<div><dt>Chance of rain</dt><dd>${r(D.precipitation_probability_max[0])}%</dd></div>` : ""}<div data-air><dt>Air quality</dt><dd>&nbsp;</dd></div></dl><p class="credit">${CREDIT}</p>`; }
  return html;
}
/* Air quality, worldwide, once an hour at most and only when it's on screen. */
let air = null;
export async function airFor() {
  const p = place(), id = `${p.lat},${p.lon}`; if (air?.id === id && Date.now() - air.t < 36e5) return air.html;
  try { const a = await (await fetch(`https://air-quality-api.open-meteo.com/v1/air-quality?latitude=${p.lat}&longitude=${p.lon}&current=us_aqi`, { credentials: "omit", signal: AbortSignal.timeout(7000) })).json(), v = r(a.current.us_aqi); if (!Number.isFinite(v)) throw 0; air = { id, t: Date.now(), html: `<dt>Air quality</dt><dd>${v}, ${v <= 50 ? "good" : v <= 100 ? "fair" : v <= 150 ? "poor for some" : v <= 200 ? "unhealthy" : v <= 300 ? "very unhealthy" : "hazardous"}</dd>` }; } catch { air = { id, t: Date.now(), html: "" }; }
  return air.html;
}
export function toggleForecast(from) {
  if (isUp("forecast")) return shut("forecast"); if (!latest) return; const p0 = place();
  const guess = p0.guess ? `<p class="guess">This is ${esc(p0.name)}, going by your computer's time zone.</p>` : "";
  const p = panel("forecast", `<div class="fc">${forecastHTML(latest, { days: 7 })}</div>${guess}<footer><span>${p0.guess ? "" : esc(p0.name || "")}</span><button type="button" class="btn" data-place>${p0.guess ? "Set my place" : "Change place"}</button></footer>`, { label: "Weather forecast", from, onClose: () => from?.setAttribute?.("aria-expanded", "false") });
  from?.setAttribute?.("aria-expanded", "true"); p.el.querySelector("[data-place]").onclick = async () => { p.close(); (await use("settings")).openSettings("weather"); };
  airFor().then((h) => { const e = p.el.querySelector("[data-air]"); if (e) h ? (e.innerHTML = h) : e.remove(); });
}
export { state };
