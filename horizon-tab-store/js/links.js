/* Quick links: shelves of icons. The first shelf holds your links; you can add
   more, each with its own ("School", "Fun"). Editing, adding and dragging live
   in links-edit.js and load when you ask for them. */
import { state, save } from "./store.js";
import { esc, safeHref, safeImage, ICON } from "./util.js";
import { kind, piece, still, eachPiece } from "./pieces.js";

export const favicon = (url) => { try { return `https://www.google.com/s2/favicons?domain=${new URL(safeHref(url)).hostname}&sz=64`; } catch { return ""; } };
const letter = (l) => { const h = l.url.replace(/^https?:\/\/(www\.)?/, ""); return (l.label || h || "?").trim().charAt(0).toUpperCase(); };
export const listOf = (p) => p?.links || state.links;
export const shelfOf = (e) => piece(e?.closest(".piece")?.id.slice(2));
/* Every link on every shelf, for suggestions and voice. */
export const allLinks = () => [...state.links, ...state.pieces.flatMap((p) => (p.on !== false && p.links) || [])];

export function picture(l) {
  if (l.emoji) return `<span class="pic ok">${esc(l.emoji)}</span>`;
  const src = safeImage(l.image) || favicon(l.url);
  // The first letter shows until the icon arrives, and stays if it never does.
  return `<span class="pic" data-l="${esc(letter(l))}">${src ? `<img src="${esc(src)}" alt="" decoding="async" referrerpolicy="no-referrer">` : ""}</span>`;
}
function draw(nav, p) {
  const edit = nav.dataset.edit === "1", target = state.linksNewTab ? ' target="_blank" rel="noopener"' : "", list = listOf(p);
  nav.classList.toggle("bare", p.names === false); nav.classList.toggle("upright", !!p.upright); nav.classList.toggle("circles", !!p.circles); nav.classList.toggle("frosty", p.tile === "glass"); nav.classList.toggle("naked", p.tile === "none"); nav.dataset.swell = p.swell === false ? "0" : "1"; if (p.gap >= 0) nav.style.setProperty("--gap", p.gap + "rem"); else nav.style.removeProperty("--gap"); nav.setAttribute("aria-label", p.title || "Quick links");
  const html = (p.title ? `<h2 class="shelf-name">${esc(p.title)}</h2>` : "") + list.map((l) => `<a class="link" data-id="${esc(l.id)}" href="${esc(safeHref(l.url))}"${target} title="${esc(l.label ? l.label + "\n" + l.url : l.url)}" draggable="false">${picture(l)}<span class="name">${esc(l.label)}</span></a>`).join("")
    + (edit || !list.length ? `<button type="button" class="link add" data-add><span class="pic ok">${ICON.plus}</span><span class="name">Add</span></button>` : "");
  if (nav.dataset.html !== html || edit) { nav.innerHTML = html; nav.dataset.html = html; }
}
export const renderLinks = () => eachPiece((k, box, p) => p.t === "links" && draw(box.firstChild, p));

/* Pointing at a shelf makes the icon under the pointer the biggest and lets the
   ones beside it follow, the way the middle app leads on a TV home screen. */
function swell(nav) {
  let frame = 0, x = 0, y = 0; const pics = () => nav.querySelectorAll(".link .pic");
  const rest = () => { cancelAnimationFrame(frame); frame = 0; nav.classList.remove("swell"); pics().forEach((e) => e.style.removeProperty("--m")); };
  nav.addEventListener("pointermove", (e) => {
    if (e.pointerType === "touch" || nav.dataset.swell === "0" || nav.dataset.edit === "1" || still() || document.documentElement.dataset.arrange) return; x = e.clientX; y = e.clientY;
    frame ||= requestAnimationFrame(() => { frame = 0; nav.classList.add("swell"); for (const a of nav.querySelectorAll(".link")) { const r = a.getBoundingClientRect(), d = Math.hypot((x - r.left - r.width / 2) / r.width, (y - r.top - r.height / 2) / (r.height * 1.15)); a.querySelector(".pic").style.setProperty("--m", (0.97 + 0.3 * Math.max(0, 1 - (d / 1.9) ** 2) ** 2).toFixed(3)); } });
  }, { passive: true });
  nav.addEventListener("pointerleave", rest);
}
let tools = null; const edit = () => (tools ||= import("./links-edit.js"));
kind("links", {
  name: "Links", icon: ICON.link, many: true, frost: 9,
  make(box, p) {
    const nav = document.createElement("nav"); nav.className = "links"; if (p.id === "links") nav.id = "links"; box.append(nav); swell(nav);
    nav.addEventListener("load", (e) => e.target.parentNode?.classList.add("ok"), true);
    nav.addEventListener("error", (e) => { if (e.target.tagName === "IMG") e.target.remove(); }, true);
    nav.addEventListener("click", async (e) => { if (nav.dataset.edit !== "1" && e.target.closest("[data-add]")) (await edit()).addTo(nav); });
  },
  draw(box, p) { draw(box.firstChild, p); },
});
export const newId = () => "l" + Date.now().toString(36) + Math.random().toString(36).slice(2, 5);
export function removeLink(p, id) { const list = listOf(p), i = list.findIndex((l) => l.id === id); if (i < 0) return null; const [gone] = list.splice(i, 1); save(); renderLinks(); return () => { list.splice(i, 0, gone); save(); renderLinks(); }; }
