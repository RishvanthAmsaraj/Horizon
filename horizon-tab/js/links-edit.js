/* Editing the quick links: add, change, remove, and drag into order. */
import { state, save } from "./store.js";
import { $, esc, ICON, safeHref } from "./util.js";
import { renderLinks, picture, favicon, newId, removeLink, listOf, shelfOf } from "./links.js";
import { toast, closeBubble } from "./search.js";
import { panel } from "./panel.js";
import { piece, elOf } from "./pieces.js";
import { settled } from "../tab.js";

let nav = null, p = null; // the shelf being edited
const list = () => listOf(p);
export function toggleEditing(on = !nav, id = "links") {
  closeBubble(); if (nav) { delete nav.dataset.edit; nav.querySelector(".editbar")?.remove(); renderLinks(); nav = null; document.documentElement.removeAttribute("data-editing"); if (!on) return settled(); }
  const want = piece(id)?.on !== false && piece(id)?.t === "links" ? id : state.pieces.find((x) => x.t === "links" && x.on !== false)?.id; if (!want) return toast("There are no links on the page. Add them with Arrange.");
  p = piece(want); nav = elOf(want).querySelector(".links"); nav.dataset.edit = "1"; document.documentElement.dataset.editing = "1"; hook(nav); draw(); settled();
}
export function addTo(shelf) { p = shelfOf(shelf); const had = nav; nav = shelf; hook(nav); form(); if (!had) nav = null; }
function draw() {
  renderLinks(); if (nav?.dataset.edit !== "1") return settled();
  nav.querySelectorAll(".link[data-id]").forEach((a) => a.insertAdjacentHTML("beforeend", `<button type="button" class="rm" aria-label="Remove ${esc(a.querySelector(".name").textContent)}">${ICON.close}</button>`));
  nav.insertAdjacentHTML("beforeend", `<div class="editbar"><button type="button" class="btn main" data-done>Done</button></div>`); settled();
}
const hooked = new WeakSet();
function hook(box) {
  if (hooked.has(box)) return; hooked.add(box);
  box.addEventListener("click", (e) => {
    if (box.dataset.edit !== "1") return; e.preventDefault(); if (justDragged) return;
    const a = e.target.closest(".link"), id = a?.dataset.id;
    if (e.target.closest("[data-done]")) toggleEditing(false);
    else if (e.target.closest(".rm")) { const undo = removeLink(p, id); draw(); toast("Link removed.", 5000, { label: "Undo", run: () => { undo(); draw(); } }); }
    else if (e.target.closest("[data-add]")) form();
    else if (id) form(list().find((l) => l.id === id));
  }, true);
  box.addEventListener("pointerdown", (e) => { const a = e.target.closest(".link[data-id]"); if (box.dataset.edit !== "1" || !a || e.button || e.target.closest(".rm")) return; drag = { a, x: e.clientX, y: e.clientY, id: e.pointerId }; });
}
document.addEventListener("keydown", (e) => { if (e.key === "Escape" && nav && !document.querySelector(".panel.on")) toggleEditing(false); });

/* ── One link ── */
function form(l) {
  const cur = l ? { ...l } : { label: "", url: "", image: "" };
  const shelf = p, w = panel("linkform", `<h2>${l ? "Edit link" : "Add a link"}</h2><label>Address<input class="field" name="url" placeholder="example.com" value="${esc(cur.url)}" spellcheck="false" autocomplete="off"></label><label>Name<input class="field" name="label" placeholder="Filled in for you" value="${esc(cur.label)}" maxlength="60"></label><div class="iconrow"><span data-pic></span><button type="button" class="btn" data-up>Choose a picture</button><input class="field" name="emoji" placeholder="or 🎧" maxlength="8" style="width:5rem;text-align:center" value="${esc(cur.emoji || "")}" aria-label="Emoji"><input type="file" accept="image/*" hidden></div><div class="act"><button type="button" class="btn quiet" data-close>Cancel</button><button type="button" class="btn main" data-ok>${l ? "Save" : "Add"}</button></div>`, { modal: true, label: l ? "Edit link" : "Add a link" });
  const f = (n) => w.el.querySelector(`[name="${n}"]`), show = () => { w.el.querySelector("[data-pic]").innerHTML = picture({ ...cur, url: cur.url || "?" }); const im = w.el.querySelector("[data-pic] img"); if (im) { im.onload = () => im.parentNode.classList.add("ok"); im.onerror = () => im.remove(); } };
  show(); f("url").focus();
  let named = !!cur.label;
  f("label").oninput = () => { cur.label = f("label").value; named = !!cur.label; };
  f("url").oninput = () => { cur.url = f("url").value.trim(); if (!cur.image?.startsWith("data:")) cur.image = ""; };
  f("url").onchange = () => { const h = safeHref(cur.url); if (h === "#") return; if (!cur.image?.startsWith("data:")) cur.image = favicon(h); if (!named) { const n = new URL(h).hostname.replace(/^www\./, "").split("."); cur.label = f("label").value = (n.length > 2 ? n[0] : n[0]).replace(/^./, (c) => c.toUpperCase()); } show(); };
  f("emoji").oninput = () => { cur.emoji = f("emoji").value.trim(); show(); };
  const file = w.el.querySelector("[type=file]"); w.el.querySelector("[data-up]").onclick = () => file.click();
  file.onchange = async () => { try { const b = await createImageBitmap(file.files[0]), c = document.createElement("canvas"), n = 96, s = Math.min(n / b.width, n / b.height); c.width = c.height = n; c.getContext("2d").drawImage(b, (n - b.width * s) / 2, (n - b.height * s) / 2, b.width * s, b.height * s); cur.image = c.toDataURL("image/webp", 0.8); cur.emoji = f("emoji").value = ""; show(); } catch { toast("That file couldn't be opened as a picture."); } };
  const ok = () => { f("url").onchange(); if (safeHref(cur.url) === "#") { f("url").classList.add("bad"); return f("url").focus(); } cur.url = safeHref(cur.url); if (!cur.emoji) delete cur.emoji; const all = listOf(shelf); if (l) Object.assign(all.find((x) => x.id === l.id), cur, cur.emoji ? {} : { emoji: undefined }); else all.push({ ...cur, id: newId() }); save(); draw(); w.close(); };
  w.el.querySelector("[data-ok]").onclick = ok; w.el.addEventListener("keydown", (e) => { if (e.key === "Enter" && e.target.tagName === "INPUT") { e.preventDefault(); ok(); } });
}

/* ── Dragging ── the others glide out of the way as you pass over them */
let drag = null, justDragged = false;
addEventListener("pointermove", (e) => {
  if (!drag || e.pointerId !== drag.id) return;
  if (!drag.ghost) { if (Math.hypot(e.clientX - drag.x, e.clientY - drag.y) < 7) return; const r = drag.a.getBoundingClientRect(); drag.ghost = drag.a.cloneNode(true); drag.ghost.style.zoom = r.width / drag.a.offsetWidth; drag.ghost.classList.add("ghost"); drag.ghost.querySelector(".rm")?.remove(); drag.ghost.style.width = drag.a.offsetWidth + "px"; drag.z = r.width / drag.a.offsetWidth; drag.dx = drag.x - r.left; drag.dy = drag.y - r.top; document.body.append(drag.ghost); drag.a.classList.add("drag"); }
  drag.ghost.style.left = (e.clientX - drag.dx) / drag.z + "px"; drag.ghost.style.top = (e.clientY - drag.dy) / drag.z + "px";
  const all = [...nav.querySelectorAll(".link[data-id]")], over = all.find((b) => { if (b === drag.a) return false; const r = b.getBoundingClientRect(); return e.clientX > r.left && e.clientX < r.right && e.clientY > r.top && e.clientY < r.bottom; }); if (!over || over.getAnimations().some((n) => n.id === "glide")) return;
  const was = new Map(all.map((b) => [b, b.getBoundingClientRect()])); if (all.indexOf(over) > all.indexOf(drag.a)) over.after(drag.a); else over.before(drag.a);
  for (const b of all) { const o = was.get(b), n = b.getBoundingClientRect(); if (b !== drag.a && (o.left !== n.left || o.top !== n.top)) b.animate([{ transform: `translate(${o.left - n.left}px, ${o.top - n.top}px)` }, { transform: "none" }], { duration: 220, easing: "cubic-bezier(.22,1,.36,1)", id: "glide" }); }
});
const drop = () => { if (!drag) return; if (drag.ghost) { drag.ghost.remove(); drag.a.classList.remove("drag"); const order = [...nav.querySelectorAll(".link[data-id]")].map((b) => b.dataset.id); list().sort((a, b) => order.indexOf(a.id) - order.indexOf(b.id)); save(); justDragged = true; setTimeout(() => (justDragged = false), 60); } drag = null; };
addEventListener("pointerup", drop); addEventListener("pointercancel", drop);
