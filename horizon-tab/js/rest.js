/* The resting screen: after a while with nobody here, the page clears down to
   the time, large and in glass, over your softened wallpaper. Moving the mouse
   or pressing a key brings everything back. Off unless you turn it on. */
import { esc } from "./util.js";
import { shown, elOf, still, soften } from "./pieces.js";
import { font, spacing } from "./fonts.js";
import { state } from "./store.js";
import { clockText, timeIn } from "./clock.js";
import { latest, sky } from "./weather.js";

let up = null;
export function sleep() {
  if (up) return; const root = document.documentElement, e = document.createElement("div"), f = font(state.pieces.find((p) => p.t === "clock")?.font || state.font); e.className = "resting"; e.setAttribute("aria-hidden", "true"); e.style.cssText = `--font:${f.css};--dig:${spacing(f)}em;--stretch:${f.stretch || "100%"};--big:${f.big || 1};--heavy:${Math.max(f.w[0], Math.min(f.w[1], 340 + (f.add || 0)))}`;
  e.innerHTML = `<div class="skin"></div><div class="in2"><p class="t"></p><p class="d"></p></div>`; document.body.append(e); soften(e, 14); root.dataset.rest = "1"; for (const p of shown()) elOf(p.id).inert = true; let n = 0;
  const draw = () => {
    const d = timeIn(), w = latest && sky(latest.current.weather_code, latest.current.is_day); e.querySelector(".t").textContent = clockText(d).replace(/ [AP]M$/, ""); e.querySelector(".d").innerHTML = `${esc(d.toLocaleDateString(undefined, { weekday: "long", month: "long", day: "numeric" }))}${w ? `<span>${w.icon}${Math.round(latest.current.temperature_2m)}°</span>` : ""}`;
    if (!still()) e.lastChild.style.translate = `${[0, 14, -10, 6][n % 4]}px ${[0, -10, 8, -4][n++ % 4]}px`; // a few pixels now and then, kind to screens that remember
    up.timer = setTimeout(draw, 60050 - (Date.now() % 60000));
  };
  const wake = (ev) => { if (ev.type === "pointermove" && Math.hypot(ev.movementX, ev.movementY) < 3) return; for (const t of ["pointermove", "pointerdown", "keydown", "wheel"]) removeEventListener(t, wake, true); clearTimeout(up.timer); up = null; delete root.dataset.rest; for (const p of shown()) elOf(p.id).inert = false; e.classList.remove("on"); setTimeout(() => e.remove(), 700); };
  up = { timer: 0 }; draw(); requestAnimationFrame(() => requestAnimationFrame(() => e.classList.add("on"))); setTimeout(() => { if (up) for (const t of ["pointermove", "pointerdown", "keydown", "wheel"]) addEventListener(t, wake, { capture: true, passive: true }); }, 400);
}
