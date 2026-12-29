/* The weather, opened up: now, the next day hour by hour, the week, and the
   details, in one big pane that grows out of the weather pill (js/grow.js).
   Press a day to see that day instead. */
import { esc, ICON } from "./util.js";
import { state } from "./store.js";
import { latest, sky, place, windUnit, WIND, CREDIT, hourNow, fahrenheit, onWeather, refreshWeather } from "./weather.js";
import { clockOf, dayOf, uvText, airFor } from "./forecast.js";
import { grow, isGrown, shrink } from "./grow.js";
import { font } from "./fonts.js";
import { use } from "../tab.js";

const r = Math.round, deg = (v) => (Number.isFinite(v) ? r(v) + "°" : "–"), has = Number.isFinite, COMPASS = ["N", "NE", "E", "SE", "S", "SW", "W", "NW"], from8 = (a) => (has(a) ? COMPASS[r(a / 45) % 8] : "");
const wantsPart = (k) => !(state.weatherHide || []).includes(k);
const longDay = (iso) => new Date(iso + "T12:00").toLocaleDateString(undefined, { weekday: "long", month: "long", day: "numeric" });

/* ── In a sentence ── what you'd want someone to tell you before you go out */
export function outlook(d) {
  const H = d.hourly, D = d.daily, n = hourNow(d), wet = H?.precipitation_probability || [], at = (i) => clockOf(H.time[i], false), snowy = (i) => [71, 73, 75, 77, 85, 86].includes(H.weather_code[i]), falls = (i) => H.weather_code[i] >= 51; if (!H?.time?.length) return "";
  if (d.current.weather_code >= 51) { let i = n; while (i < n + 18 && i < H.time.length && (falls(i) || wet[i] >= 50)) i++; const what = snowy(n) || d.current.weather_code >= 71 && d.current.weather_code < 80 ? "Snow" : "Rain"; return i >= n + 18 || !H.time[i] ? `${what} for the rest of the day` : i > n ? `${what} until about ${at(i)}` : `${what} is easing off`; }
  for (let i = n + 1; i < Math.min(n + 14, H.time.length); i++) if (wet[i] >= 55 || (falls(i) && wet[i] >= 40)) return `${snowy(i) ? "Snow" : "Rain"} likely around ${at(i)}`;
  const jump = (D.temperature_2m_max[1] - D.temperature_2m_max[0]) / (fahrenheit() ? 1.8 : 1); if (Math.abs(jump) >= 4) return `${jump > 0 ? "Warmer" : "Colder"} tomorrow, with a high of ${deg(D.temperature_2m_max[1])}`;
  const next = D.precipitation_probability_max?.findIndex((v, i) => i && v >= 50); return next > 0 ? `Dry until ${next === 1 ? "tomorrow" : new Date(D.time[next] + "T12:00").toLocaleDateString(undefined, { weekday: "long" })}` : "No rain in sight this week";
}

/* ── The hours ── twelve of them, two apart, with the temperature drawn as one line */
function hours(d, day) {
  const H = d.hourly, first = day ? day * 24 : hourNow(d), list = Array.from({ length: 12 }, (_, i) => first + i * 2).filter((j) => H?.time?.[j]); if (list.length < 3) return "";
  const t = list.map((j, i) => (!day && !i ? d.current.temperature_2m : H.temperature_2m[j])), lo = Math.min(...t), hi = Math.max(...t), y = t.map((v) => (hi - lo < 1 ? 50 : 100 - ((v - lo) / (hi - lo)) * 100)), n = list.length;
  // A smooth line through every point that never swings past one
  const x = (i) => i + 0.5, slope = y.map((_, i) => { if (!i || i === n - 1) return 0; const a = y[i] - y[i - 1], b = y[i + 1] - y[i]; return a * b <= 0 ? 0 : (2 * a * b) / (a + b); }); let path = `M0 ${y[0].toFixed(1)}L${x(0)} ${y[0].toFixed(1)}`;
  for (let i = 1; i < n; i++) path += `C${(x(i - 1) + 1 / 3).toFixed(3)} ${(y[i - 1] + slope[i - 1] / 3).toFixed(1)} ${(x(i) - 1 / 3).toFixed(3)} ${(y[i] - slope[i] / 3).toFixed(1)} ${x(i)} ${y[i].toFixed(1)}`; path += `L${n} ${y[n - 1].toFixed(1)}`;
  return `<section class="next" data-late><h3>${day ? "Hour by hour" : "Next hours"}</h3><div class="strip" style="--n:${n}"><svg class="curve" viewBox="0 -10 ${n} 160" preserveAspectRatio="none" aria-hidden="true"><defs><linearGradient id="wx-fade" x2="0" y2="1"><stop stop-color="currentColor" stop-opacity=".22"/><stop offset="1" stop-color="currentColor" stop-opacity="0"/></linearGradient></defs><path class="under" d="${path}V150H0Z"/><path d="${path}" vector-effect="non-scaling-stroke"/></svg>${list.map((j, i) => { const k = !day && !i ? sky(d.current.weather_code, d.current.is_day) : sky(H.weather_code[j], H.is_day[j]), wet = H.precipitation_probability?.[j]; return `<div class="hr" title="${esc(k.text)}" style="--y:${(y[i] / 100).toFixed(3)}"><b>${deg(t[i])}</b><i></i>${k.icon}<small>${wet >= 10 ? r(wet) + "%" : ""}</small><span>${!day && !i ? "Now" : clockOf(H.time[j], false)}</span></div>`; }).join("")}</div></section>`;
}

/* ── The week ── */
function week(d, day) {
  const D = d.daily, n = D?.time?.length || 0, lo = Math.min(...D.temperature_2m_min), hi = Math.max(...D.temperature_2m_max), span = hi - lo || 1, pct = (v) => (Math.max(0, Math.min(1, (v - lo) / span)) * 100).toFixed(1);
  return `<section class="week" data-late><h3>This week</h3><div role="radiogroup" aria-label="Day">${Array.from({ length: n }, (_, i) => { const k = sky(D.weather_code[i]), wet = D.precipitation_probability_max?.[i], a = D.temperature_2m_min[i], b = D.temperature_2m_max[i]; return `<button type="button" role="radio" aria-checked="${i === day}" data-day="${i}" title="${esc(k.text)}"><span>${i ? dayOf(D.time[i]) : "Today"}</span>${k.icon}<small>${wet >= 10 ? r(wet) + "%" : ""}</small><span class="lo">${deg(a)}</span><span class="range"><i style="left:${pct(a)}%;right:${(100 - pct(b)).toFixed(1)}%"></i>${i ? "" : `<em style="left:${pct(d.current.temperature_2m)}%"></em>`}</span><b>${deg(b)}</b></button>`; }).join("")}</div></section>`;
}

/* ── The sun's way across the sky ── */
function sunPath(d, day) {
  const D = d.daily, up = D.sunrise?.[day], down = D.sunset?.[day]; if (!up || !down) return ""; const min = (t) => +t.slice(11, 13) * 60 + +t.slice(14, 16), a = min(up), b = min(down), there = new Date(Date.now() + (d.utc_offset_seconds || 0) * 1000), now = there.getUTCHours() * 60 + there.getUTCMinutes(), f = (now - a) / (b - a), light = !day && f > 0 && f < 1, long = Math.max(0, b - a), span = (m) => (m >= 60 ? `${Math.floor(m / 60)} hr ${m % 60} min` : `${m} min`);
  // What's worth knowing depends on when you look: how long the light lasts, or when it's back.
  const [what, much] = day ? ["Daylight", span(long)] : light ? ["Sunset in", span(b - now)] : ["Sunrise in", span(now < a ? a - now : min(D.sunrise[1] || up) + 1440 - now)];
  const p = (k) => [100 - 74 * Math.cos(Math.PI * k), 56 - 46 * Math.sin(Math.PI * k)], [sx, sy] = p(light ? f : 0.5), arc = "M26 56A74 46 0 0 1 174 56";
  return `<section class="sunpath" data-late aria-label="Sunrise ${clockOf(up)}, sunset ${clockOf(down)}"><svg viewBox="0 0 200 66" aria-hidden="true"><path class="faint" d="${arc}"/>${light ? `<path class="lit" d="M26 56A74 46 0 0 1 ${sx.toFixed(2)} ${sy.toFixed(2)}"/>` : ""}<path class="ground" d="M6 56H194"/>${light ? `<circle class="halo" cx="${sx}" cy="${sy}" r="11"/><circle class="sol" cx="${sx}" cy="${sy}" r="5"/>` : ""}</svg><p><span>Sunrise<b>${clockOf(up)}</b></span><span>${what}<b>${much}</b></span><span>Sunset<b>${clockOf(down)}</b></span></p></section>`;
}

/* ── The details ── */
function facts(d, day) {
  const c = d.current, D = d.daily, us = fahrenheit(), w = " " + WIND[windUnit()], uv = D.uv_index_max?.[day], far = c.visibility / (us || windUnit() === "mph" ? 1609.344 : 1000), rain = D.precipitation_probability_max?.[day], sum = D.precipitation_sum?.[day];
  const list = day
    ? [["Feels like", deg(D.apparent_temperature_max?.[day])], ["Chance of rain", has(rain) ? r(rain) + "%" : null], ["Rain or snow", has(sum) ? (sum ? `${us ? sum.toFixed(2) : +sum.toFixed(1)} ${us ? "in" : "mm"}` : "None") : null], ["UV", has(uv) ? `${r(uv)}, ${uvText(uv)}` : null], ["Wind", has(D.wind_speed_10m_max?.[day]) ? r(D.wind_speed_10m_max[day]) + w + " " + from8(D.wind_direction_10m_dominant?.[day]) : null], ["Gusts", has(D.wind_gusts_10m_max?.[day]) ? r(D.wind_gusts_10m_max[day]) + w : null]]
    : [["Wind", r(c.wind_speed_10m) + w + " " + from8(c.wind_direction_10m)], ["Gusts", has(c.wind_gusts_10m) ? r(c.wind_gusts_10m) + w : null], ["Humidity", r(c.relative_humidity_2m) + "%"], ["Dew point", has(c.dew_point_2m) ? deg(c.dew_point_2m) : null], ["UV", has(uv) ? `${r(uv)}, ${uvText(uv)}` : null], ["Chance of rain", has(rain) ? r(rain) + "%" : null], ["Visibility", has(far) ? (far >= 10 ? r(far) : far.toFixed(1)) + (us || windUnit() === "mph" ? " mi" : " km") : null], ["Pressure", has(c.pressure_msl) ? (us ? (c.pressure_msl * 0.02953).toFixed(2) + " in" : r(c.pressure_msl) + " hPa") : null], ["Clouds", has(c.cloud_cover) ? r(c.cloud_cover) + "%" : null], ["Air quality", "", "air"]];
  return `<dl class="more-facts" data-late>${list.filter(([, v]) => v !== null).map(([k, v, id]) => `<div${id ? ` data-${id}` : ""}><dt>${k}</dt><dd>${v || "&nbsp;"}</dd></div>`).join("")}</dl>`;
}

/* ── All of it ── */
function left(d, day) {
  const c = d.current, D = d.daily, s = day ? sky(D.weather_code[day]) : sky(c.weather_code, c.is_day), say = day ? "" : outlook(d);
  return `<div class="now"><span class="hero" data-hero="svg">${s.icon}</span><b class="hero deg" data-hero="b">${deg(day ? D.temperature_2m_max[day] : c.temperature_2m)}</b><div data-late><strong>${esc(s.text)}</strong>${day ? `<span>${esc(longDay(D.time[day]))}</span><span>Low ${deg(D.temperature_2m_min[day])}</span>` : `<span>Feels like ${deg(c.apparent_temperature)}</span><span>High ${deg(D.temperature_2m_max[0])}, low ${deg(D.temperature_2m_min[0])}</span>`}</div></div>
    ${say ? `<p class="say" data-late>${esc(say)}.</p>` : ""}${wantsPart("hours") ? hours(d, day) : ""}${wantsPart("details") ? facts(d, day) : ""}`;
}
function page(d, day) {
  const p = place(), at = new Date(d.at || Date.now()), old = Date.now() - at > 20 * 36e5, when = at.toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" }), side = (wantsPart("week") ? week(d, day) : "") + (wantsPart("sun") ? sunPath(d, day) : "");
  return `<header data-late><h2>${esc(p.live ? "Where you are" : p.name?.split(",")[0] || "Weather")}</h2><span>${old ? at.toLocaleDateString(undefined, { weekday: "long" }) + "’s forecast" : `Updated ${when}`}</span><button type="button" class="round" data-close aria-label="Close" title="Close">${ICON.close}</button></header>
    <div class="cols${side ? "" : " one"}"><div class="main">${left(d, day)}</div>${side ? `<div class="side">${side}</div>` : ""}</div>
    <footer data-late>${p.guess ? `<span>This is ${esc(p.name)}, going by your computer's time zone.</span>` : ""}<button type="button" class="textlink" data-place>${p.guess ? "Set my place" : "Change place"}</button><span class="by">${CREDIT}</span></footer>`;
}
export function toggleWeather(from, p) {
  if (!latest) return; let day = 0; const f = font(p?.font || state.font), g = grow({ name: "wx", from, label: "Weather", html: page(latest, 0), onClose: () => { stop(); from?.setAttribute("aria-expanded", "false"); } }); if (!g) return;
  const box = g.el, air = () => airFor().then((h) => { const e = box.querySelector("[data-air]"); if (e) h ? (e.innerHTML = h) : e.remove(); }); from?.setAttribute("aria-expanded", "true");
  box.style.setProperty("--face", f.css); box.style.setProperty("--face-w", Math.max(f.w[0], Math.min(f.w[1], 250 + (f.add || 0)))); box.style.setProperty("--face-s", f.stretch || "100%"); box.style.setProperty("--face-b", f.big || 1); g.refit(); air();
  const swap = (e, html) => { e.innerHTML = html; e.animate?.([{ opacity: 0, transform: "translateY(6px)" }, { opacity: 1, transform: "none" }], { duration: 240, easing: "cubic-bezier(.2,0,0,1)" }); };
  const show = (i) => { day = i; swap(box.querySelector(".main"), left(latest, day)); const s = box.querySelector(".sunpath"); if (s) s.outerHTML = sunPath(latest, day); box.querySelectorAll("[data-day]").forEach((b, n) => b.setAttribute("aria-checked", n === day)); g.refit(); if (!day) air(); };
  box.addEventListener("click", async (e) => { const b = e.target.closest("[data-day]"); if (b) return show(+b.dataset.day === day && day ? 0 : +b.dataset.day); if (e.target.closest("[data-place]")) { g.close(); (await use("settings")).openSettings("weather"); } });
  box.addEventListener("keydown", (e) => { const at = e.target.closest("[data-day]"), by = { ArrowDown: 1, ArrowUp: -1 }[e.key]; if (!at || !by) return; e.preventDefault(); const to = box.querySelector(`[data-day="${+at.dataset.day + by}"]`); if (to) { to.focus(); show(+to.dataset.day); } });
  const stop = onWeather(() => { if (!latest || !box.isConnected) return; box.innerHTML = page(latest, day); g.refit(); air(); }); refreshWeather({ asked: true });
}
export { isGrown, shrink };
