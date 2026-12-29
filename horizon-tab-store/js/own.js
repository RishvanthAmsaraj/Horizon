/* Your own CSS. It reaches the page and what's on it, never Settings, menus or
   messages, so nothing you write can lock you out. It can't fetch anything from
   the web either: pictures and fonts have to be data: addresses. */
import { state } from "./store.js";

const away = (t) => t.replace(/url\((?!"data:)[^)]*\)/gi, 'url("data:,")');
/* The browser reads it first and hands back tidy rules, so there's no spelling
   of a web address that gets past the line above. */
export function scoped(css) {
  const sheet = new CSSStyleSheet(); sheet.replaceSync(String(css || "").slice(0, 20000));
  const walk = (rules) => [...rules].map((r) => { if (r instanceof CSSStyleRule) return `.page{${away(r.cssText)}}`; const at = r.constructor.name; return /^CSS(?:Media|Supports|Container|LayerBlock)Rule$/.test(at) ? `${r.cssText.slice(0, r.cssText.indexOf("{"))}{${walk(r.cssRules)}}` : /^CSS(?:Keyframes|FontFace|Property)Rule$/.test(at) ? away(r.cssText) : ""; }).join("\n");
  return walk(sheet.cssRules);
}
export function applyOwn(css = state.css) {
  let e = document.getElementById("hz-own"); if (!css) return e?.remove(); if (!e) { e = document.createElement("style"); e.id = "hz-own"; } document.head.append(e); // last, so it wins
  try { e.textContent = scoped(css); } catch { e.textContent = ""; }
}
