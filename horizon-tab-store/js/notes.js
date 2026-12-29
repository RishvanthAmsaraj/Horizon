/* A scratchpad and a to-do list, as a panel or as pieces on the page; it's the
   same note and the same list either way. Kept on this computer only. */
import { ext } from "./store.js";
import { esc, ICON, debounce, $, sheet } from "./util.js";
import { panel, isUp, shut, closeButton } from "./panel.js";

await sheet("cards.css");
const KEY = "hzNotes", heard = new Set(); let data = { tab: "note", note: "", todo: [] };
const take = (d) => { if (d) data = { tab: "note", note: "", todo: [], ...data, ...d }; };
try { take(JSON.parse(localStorage.getItem(KEY))); } catch { /* first use */ }
if (!data.note && !data.todo.length) ext?.storage.local.get(KEY).then((g) => { if (g?.[KEY]) { take(g[KEY]); tell(); } }).catch(() => {});
const put = () => { try { localStorage.setItem(KEY, JSON.stringify(data)); } catch { /* full */ } ext?.storage.local.set({ [KEY]: data }).catch(() => {}); }, soon = debounce(put, 300);
const tell = (from) => heard.forEach((fn) => fn(from)); addEventListener("storage", (e) => { if (e.key === KEY) { try { take(JSON.parse(e.newValue)); tell(); } catch { /* keep ours */ } } }); addEventListener("pagehide", put);
/* For voice: "add milk to my to-do list". */
export const book = { note(text) { data.note += (data.note ? "\n" : "") + text; put(); tell(); }, todo(text) { data.todo.push({ text, done: false }); put(); tell(); }, get: () => data };
/* Listens for changes made elsewhere for as long as it's on the page. */
const follow = (box, fn) => { const on = (from) => { if (!box.isConnected) return void heard.delete(on); if (from !== box) fn(); }; heard.add(on); };

export function writeNote(box, focus) {
  box.innerHTML = `<textarea placeholder="Jot something down. It's saved as you type." aria-label="Note"></textarea>`; const t = box.firstChild; t.value = data.note;
  t.oninput = () => { data.note = t.value; soon(); tell(box); }; follow(box, () => { if (t.isConnected && t.value !== data.note) t.value = data.note; }); if (focus) t.focus();
}
export function writeTodos(box, focus) {
  const draw = (keep) => {
    box.innerHTML = `<div class="todo">${data.todo.map((t, i) => `<label data-i="${i}"><input type="checkbox"${t.done ? " checked" : ""}><span>${esc(t.text)}</span><button type="button" class="round" aria-label="Remove">${ICON.close}</button></label>`).join("")}</div><form><input placeholder="Add something to do" maxlength="200" aria-label="New to-do"><button class="round" aria-label="Add">${ICON.plus}</button></form>`;
    const f = box.querySelector("form"), i = f.firstChild; f.onsubmit = (e) => { e.preventDefault(); const text = i.value.trim(); if (!text) return; data.todo.push({ text, done: false }); put(); draw(true); tell(box); box.querySelector(".todo").scrollTop = 1e6; }; if (keep) i.focus();
    box.querySelector(".todo").onclick = (e) => { const n = +e.target.closest("[data-i]")?.dataset.i; if (Number.isNaN(n)) return; if (e.target.closest(".round")) { e.preventDefault(); data.todo.splice(n, 1); put(); draw(); tell(box); } else if (e.target.type === "checkbox") { data.todo[n].done = e.target.checked; put(); tell(box); } };
  };
  draw(focus); follow(box, () => draw());
}
export function toggleNotes(from) {
  if (isUp("notes")) return shut("notes");
  const p = panel("notes", `<header><div class="seg" role="tablist" style="--n:2;--i:${data.tab === "todo" ? 1 : 0}"><button type="button" role="tab" data-t="note">Note</button><button type="button" role="tab" data-t="todo">To do</button></div>${closeButton()}</header><div class="inside"></div>`, { label: "Notes", onClose: put, from: from || $("dock") || { left: innerWidth - 90, right: innerWidth - 20, top: innerHeight - 70, bottom: innerHeight - 20 } });
  const inside = p.el.querySelector(".inside"), seg = p.el.querySelector(".seg"), draw = (focus) => { [...seg.children].forEach((b) => b.setAttribute("aria-selected", b.dataset.t === data.tab)); seg.style.setProperty("--i", data.tab === "todo" ? 1 : 0); const box = document.createElement("div"); box.className = "bd"; inside.replaceChildren(box); (data.tab === "note" ? writeNote : writeTodos)(box, focus); };
  seg.onclick = (e) => { const t = e.target.closest("[data-t]")?.dataset.t; if (t) { data.tab = t; put(); draw(true); } }; draw(true);
}
