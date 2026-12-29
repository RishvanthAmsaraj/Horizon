/* Shared behavior for panels: they grow out of whatever opened them, close with
   Esc or a click outside, and give keyboard focus back to where it came from. */
import { esc, ICON, focusQuietly } from "./util.js";
import { dressPanel } from "./pieces.js";
const live = new Map();
const SKIN = '<div class="skin" aria-hidden="true"></div>';
export function panel(name, html, { modal = false, parent = document.body, onClose, label = name, from: opener, stay = "" } = {}) {
  if (live.has(name)) return live.get(name);
  const e = document.createElement("section"), from = document.activeElement; e.className = `panel ${name}`; e.innerHTML = SKIN + html; e.setAttribute("role", "dialog"); e.setAttribute("aria-label", label); if (modal) e.setAttribute("aria-modal", "true"); parent.append(e); if (opener) beside(e, opener);
  const close = () => { if (!live.has(name)) return; live.delete(name); e.classList.remove("on"); document.removeEventListener("keydown", key, true); document.removeEventListener("pointerdown", out, true); setTimeout(() => e.remove(), 260); onClose?.(); if (e.contains(document.activeElement) || document.activeElement === document.body) focusQuietly(from); };
  const key = (ev) => { if (ev.key === "Escape" && [...live.keys()].at(-1) === name) { ev.stopPropagation(); ev.preventDefault(); close(); } };
  const out = (ev) => { if (!e.contains(ev.target) && !ev.target.closest(`.panel, .dock, .toast${stay ? ", " + stay : ""}`) && [...live.keys()].at(-1) === name) close(); };
  document.addEventListener("keydown", key, true); setTimeout(() => live.has(name) && document.addEventListener("pointerdown", out, true));
  e.addEventListener("click", (ev) => ev.target.closest("[data-close]") && close());
  dressPanel(e); const p = { el: e, close, dress: () => { if (opener) beside(e, opener); dressPanel(e); } }; live.set(name, p); requestAnimationFrame(() => requestAnimationFrame(() => e.classList.add("on"))); return p;
}
/* Next to `to`: below if it fits, else above, else wherever there's most room.
   It opens from the spot nearest the thing it belongs to. */
export function beside(e, to, { gap = 12, side = false } = {}) {
  const b = to.getBoundingClientRect ? to.getBoundingClientRect() : to, w = e.offsetWidth, h = e.offsetHeight, W = innerWidth, H = innerHeight, m = 12, keep = (v, size, room) => Math.max(m, Math.min(v, room - size - m)); let x, y;
  const fits = { below: b.bottom + gap + h <= H - m, above: b.top - gap - h >= m, right: b.right + gap + w <= W - m, left: b.left - gap - w >= m }, order = side ? ["right", "left", "below", "above"] : ["below", "above", "right", "left"], at = order.find((k) => fits[k]) || (side ? "over" : "below");
  if (at === "below" || at === "above") { x = keep((b.left + b.right) / 2 - w / 2, w, W); y = at === "below" ? b.bottom + gap : b.top - gap - h; } else if (at === "right" || at === "left") { x = at === "right" ? b.right + gap : b.left - gap - w; y = keep((b.top + b.bottom) / 2 - h / 2, h, H); }
  else { x = (b.left + b.right) / 2 > W / 2 ? m : W - w - m; y = keep((b.top + b.bottom) / 2 - h / 2, h, H); }
  x = keep(x, w, W); y = keep(y, h, H); e.style.left = Math.round(x) + "px"; e.style.top = Math.round(y) + "px"; e.style.right = e.style.bottom = "auto"; e.style.margin = "0";
  e.style.transformOrigin = `${Math.max(0, Math.min(w, (b.left + b.right) / 2 - x))}px ${Math.max(0, Math.min(h, (b.top + b.bottom) / 2 - y))}px`;
}
export const isUp = (name) => live.has(name);
export const shut = (name) => live.get(name)?.close();
export const closeButton = (text = "Close") => `<button type="button" class="round" data-close aria-label="${esc(text)}">${ICON.close}</button>`;
