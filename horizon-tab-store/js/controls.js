/* The controls in Settings and on the style card. Each one is described by a
   line like sw("clockSeconds", "Show seconds"); mount() draws a list of them
   and keeps them in step with whatever they change. */
import { esc, ICON } from "./util.js";
import { toggle, toast } from "./search.js";
import { FONTS, font, addFont, myFonts, dropFont, hasFont } from "./fonts.js";
import * as look from "./look.js";

export const sw = (k, label, tip, o = {}) => ({ t: "sw", k, label, tip, ...o });
export const seg = (k, label, opts, tip, o = {}) => ({ t: "seg", k, label, opts, tip, ...o });
export const range = (k, label, min, max, step, fmt, tip, o = {}) => ({ t: "range", k, label, min, max, step, fmt, tip, ...o });
export const choose = (k, label, opts, tip, o = {}) => ({ t: "select", k, label, opts, tip, ...o });
export const text = (k, label, ph, tip, o = {}) => ({ t: "text", k, label, ph, tip, ...o });
export const color = (k, label, tip, o = {}) => ({ t: "color", k, label, tip, ...o });
export const tint = (k, label, tip, o = {}) => ({ t: "tint", k, label, tip, ...o });
export const looks = (k, label, opts, tip, o = {}) => ({ t: "looks", k, label, opts, tip, ...o });
export const fonts = (k, label, tip, o = {}) => ({ t: "fonts", k, label, tip, ...o });
export const own = (label, html, wire, tip, o = {}) => ({ t: "own", label, html, wire, tip, ...o });
export const head = (label, o = {}) => ({ t: "head", label, ...o });
export const px = (v) => (v ? v + " px" : "Off"), pct = (v) => (v ? v + "%" : "Off");

const NAMES = { none: "None", line: "Outline", blur: "Blur", glass: "Liquid glass", solid: "Solid" };
export const surfaces = (first) => [["", first], ["none", NAMES.none], ["line", NAMES.line], ["blur", NAMES.blur], ["glass", NAMES.glass], ["solid", NAMES.solid]];
let made = 0;

function draw(c, i, v, uid) {
  if (c.t === "head") return `<h3 data-i="${i}">${esc(c.label)}</h3>`;
  const tip = c.tip ? `<p class="tip">${c.tip}</p>` : "", id = `c${uid}-${i}`;
  const top = (right = "") => `<div class="top"><label for="${id}">${esc(c.label)}</label>${right}</div>`, title = `<div class="top"><span>${esc(c.label)}</span></div>`;
  const wrap = (html) => `<div class="set" data-i="${i}">${html}${tip}</div>`;
  if (c.t === "sw") return wrap(`<div class="top"><span id="${id}l">${esc(c.label)}</span>${toggle(c.k, "", v).replace("<button", `<button aria-labelledby="${id}l"`)}</div>`);
  if (c.t === "seg") return wrap(`${title}<div class="seg" role="radiogroup" aria-label="${esc(c.label)}" style="--n:${c.opts.length};--i:${Math.max(0, c.opts.findIndex(([k]) => k === v))}">${c.opts.map(([k, l]) => `<button type="button" role="radio" data-v="${esc(k)}" aria-checked="${k === v}">${esc(l)}</button>`).join("")}</div>`);
  if (c.t === "range") return wrap(top(`<output>${esc(c.fmt(v))}</output>`) + `<input type="range" id="${id}" min="${c.min}" max="${c.max}" step="${c.step}" value="${v}" style="--at:${((v - c.min) / (c.max - c.min)) * 100}%">`);
  if (c.t === "select") return wrap(top() + `<select class="field" id="${id}">${c.opts.map(([k, l]) => `<option value="${esc(k)}"${k === String(v ?? "") ? " selected" : ""}>${esc(l)}</option>`).join("")}</select>`);
  if (c.t === "text") return wrap(top() + (c.lines ? `<textarea class="field" id="${id}" rows="${c.lines}" placeholder="${esc(c.ph)}" maxlength="${c.max || 200}">${esc(v || "")}</textarea>` : `<input class="field" id="${id}" type="${c.type || "text"}" value="${esc(v || "")}" placeholder="${esc(c.ph)}" maxlength="${c.max || 80}">`));
  if (c.t === "color") return wrap(top(`<span class="bar" style="gap:.5rem">${c.clear && v ? `<button type="button" class="btn quiet" data-clear>${esc(c.clear)}</button>` : ""}<input type="color" id="${id}" value="${esc(v || c.fallback || "#ffffff")}"></span>`));
  if (c.t === "tint") { const set = look.palette(), mine = v && !set.includes(v) ? v : ""; return wrap(`${title}<div class="tints" role="radiogroup" aria-label="${esc(c.label)}"><button type="button" role="radio" class="notint" data-v="" aria-checked="${!v}" aria-label="${esc(c.none || "No tint")}" title="${esc(c.none || "No tint")}"></button>${set.map((h) => `<button type="button" role="radio" data-v="${h}" aria-checked="${h === v}" aria-label="${h}" style="--c:${h}"></button>`).join("")}<label class="any" title="Any color" style="--c:${mine || "conic-gradient(#f55, #fd5, #5d8, #5cf, #a6f, #f5a, #f55)"}"${mine ? ' data-on="1"' : ""}><input type="color" aria-label="Any color" value="${mine || v || "#5a78a0"}"></label></div>`); }
  if (c.t === "looks") return wrap(`${title}<div class="mats" role="radiogroup" aria-label="${esc(c.label)}">${c.opts.map(([k, l]) => `<button type="button" role="radio" data-v="${k}" aria-checked="${k === (v || "")}"><i data-m="${k || "auto"}"><b>Aa</b></i>${esc(l)}</button>`).join("")}</div>`);
  if (c.t === "fonts") return wrap(`${title}<div class="faces" role="radiogroup" aria-label="${esc(c.label)}">${(c.first ? [["", c.first, font(c.inherit?.())]] : []).concat(Object.entries(FONTS).map(([k, f]) => [k, f.label, f])).map(([k, l, f]) => `<button type="button" role="radio" data-v="${k}" aria-checked="${k === (v || "")}"><b style="font-family:${esc(f.css)};font-stretch:${f.stretch || "normal"}">12:48</b>${esc(l)}</button>`).join("")}</div><div class="rowline"><input class="field" data-name placeholder="Any font on my computer" value="${esc(String(v || "").startsWith("any:") ? v.slice(4) : "")}" spellcheck="false" autocomplete="off" aria-label="Any font on my computer"><button type="button" class="btn" data-file>Add a font file</button><input type="file" accept=".ttf,.otf,.woff,.woff2,font/*" hidden></div>`);
  return wrap((c.bare ? "" : title) + c.html());
}
function wire(row, c, commit, again) {
  const q = (s) => row.querySelector(s), choice = (box, then) => (box.onclick = (e) => { const b = e.target.closest("button[data-v]"); if (!b) return; box.querySelectorAll("[data-v]").forEach((x) => x.setAttribute("aria-checked", x === b)); then(b); });
  if (c.t === "sw") q(".sw").onclick = (e) => { const b = e.currentTarget, on = b.getAttribute("aria-checked") !== "true"; b.setAttribute("aria-checked", on); commit(on, { later: 360 }); };
  if (c.t === "seg") choice(q(".seg"), (b) => { const s = b.parentNode; s.style.setProperty("--i", [...s.children].indexOf(b)); commit(b.dataset.v, { later: 360 }); });
  if (c.t === "range") { const r = q("input"); r.oninput = () => { const v = +r.value; r.style.setProperty("--at", ((v - c.min) / (c.max - c.min)) * 100 + "%"); q("output").textContent = c.fmt(v); commit(v, { redraw: false, live: true }); }; r.onchange = () => commit(+r.value, { redraw: false }); }
  if (c.t === "select") q("select").onchange = (e) => commit(e.target.value);
  if (c.t === "text") q("input, textarea").oninput = (e) => commit(c.lines ? e.target.value : e.target.value.trim(), { redraw: false });
  if (c.t === "color") { q("input[type=color]").oninput = (e) => commit(e.target.value, { redraw: false, live: true }); q("input[type=color]").onchange = (e) => commit(e.target.value, { redraw: false }); q("[data-clear]")?.addEventListener("click", () => commit(null)); }
  if (c.t === "tint") { choice(q(".tints"), (b) => commit(b.dataset.v || null)); const any = q("input"); any.oninput = () => { q(".any").style.setProperty("--c", any.value); q(".any").dataset.on = "1"; row.querySelectorAll("[role=radio]").forEach((x) => x.setAttribute("aria-checked", "false")); commit(any.value, { redraw: false, live: true }); }; any.onchange = () => commit(any.value); }
  if (c.t === "looks") choice(q(".mats"), (b) => commit(b.dataset.v || null));
  if (c.t === "fonts") {
    const box = q(".faces"), name = q("[data-name]"), file = q("[type=file]"); choice(box, (b) => commit(b.dataset.v || null, { redraw: false }));
    myFonts().then((mine) => { for (const f of mine) box.insertAdjacentHTML("beforeend", `<button type="button" role="radio" data-v="${esc(f.key)}" aria-checked="${f.key === row.dataset.now}"><b style="font-family:${esc(font(f.key).css)}">12:48</b>${esc(f.label)}<i class="x" data-drop="${esc(f.key)}" title="Remove this font">${ICON.close}</i></button>`); });
    box.addEventListener("click", async (e) => { const d = e.target.closest("[data-drop]"); if (!d) return; e.stopPropagation(); await dropFont(d.dataset.drop); commit(null); }, true);
    name.onchange = () => { const n = name.value.trim(); if (!n) return commit(null); if (!hasFont(n)) toast(`“${n}” doesn't seem to be on this computer. Check the spelling.`, 4200); else commit("any:" + n); };
    q("[data-file]").onclick = () => file.click(); file.onchange = async () => { try { commit(await addFont(file.files[0])); } catch (e) { toast(e.message); } };
  }
  c.wire?.(row, again);
}

/* list() returns the controls; get and set read and change whatever they're for.
   Returns a function that draws it all again. */
export function mount(box, list, { get, set }) {
  const uid = ++made; let timer = 0;
  const again = () => {
    clearTimeout(timer); const y = box.scrollTop, had = box.contains(document.activeElement) && document.activeElement.id, items = list();
    box.innerHTML = items.map((c, i) => (c.show && !c.show() ? "" : draw(c, i, c.k ? get(c.k, c) : null, uid))).join(""); box.scrollTop = y;
    items.forEach((c, i) => { const row = box.querySelector(`.set[data-i="${i}"]`); if (row) { if (c.k) row.dataset.now = get(c.k, c) ?? ""; wire(row, c, (v, o = {}) => commit(c, v, o), again); } });
    if (had) box.querySelector("#" + had)?.focus({ preventScroll: true });
  };
  async function commit(c, v, { redraw = true, live = false, later = 0 } = {}) {
    if (c.before && !(await c.before(v))) { toast("Not switched on, because permission wasn't given."); return again(); }
    await set(c.k, v, { live, c }); if (!live) await c.after?.(v); if (!redraw) return; clearTimeout(timer); if (later) timer = setTimeout(() => box.isConnected && again(), later); else again();
  }
  again(); return again;
}
