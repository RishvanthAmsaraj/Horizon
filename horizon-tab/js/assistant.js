/* Answers on this device, using the AI model built into Chrome.
   Nothing you ask leaves the computer, and it works offline. */
import { esc, ICON } from "./util.js";
import { state } from "./store.js";
import * as src from "./sources.js";
import { copy, toast, askAI } from "./search.js";
import { use } from "../tab.js";

const kind = { expectedInputs: [{ type: "text", languages: ["en"] }], expectedOutputs: [{ type: "text", languages: ["en"] }] };
/* no · get (needs downloading) · wait (downloading) · yes */
export async function ready() { const M = globalThis.LanguageModel; if (!M?.availability) return "no"; try { return { available: "yes", downloadable: "get", downloading: "wait" }[await M.availability(kind)] || "no"; } catch { return "no"; } }

/* Just enough formatting for a chat answer. Everything is escaped first. */
export function format(text) {
  const out = [], code = []; let list = null, para = [];
  const inline = (s) => s.replace(/`([^`]+)`/g, "<code>$1</code>").replace(/\*\*(.+?)\*\*/g, "<b>$1</b>").replace(/(^|\W)\*([^*\s][^*]*)\*(?=\W|$)/g, "$1<em>$2</em>");
  const flush = () => { if (para.length) out.push(`<p>${inline(para.join("<br>"))}</p>`); para = []; if (list) out.push(`<${list.t}>${list.i.map((x) => `<li>${inline(x)}</li>`).join("")}</${list.t}>`); list = null; };
  const src = esc(text).replace(/```[\w-]*\n?([\s\S]*?)(?:```|$)/g, (_, c) => { code.push(c.replace(/\n$/, "")); return `\n\u0000${code.length - 1}\n`; });
  for (const raw of src.split("\n")) { const l = raw.trim(); let m; if (!l) flush(); else if ((m = l.match(/^\u0000(\d+)$/))) { flush(); out.push(`<pre><code>${code[m[1]]}</code></pre>`); } else if ((m = l.match(/^(?:[-*•]|(\d+)[.)])\s+(.*)/))) { const t = m[1] ? "ol" : "ul"; if (para.length || (list && list.t !== t)) flush(); (list ||= { t, i: [] }).i.push(m[2]); } else if ((m = l.match(/^#{1,6}\s+(.*)/))) { flush(); out.push(`<p><b>${inline(m[1])}</b></p>`); } else { if (list) flush(); para.push(l); } }
  flush(); return out.join("");
}

/* ── An answer in a box ── shown while it's being written, with a way to stop it,
   and then what can be done with it. write({ signal, show, wait }) does the
   writing: show(text) gets everything so far, wait(html) says what's going on
   until then. If it turns out there's nothing to write, it says false.
   row: more buttons for the end, [html, title, what it does]. */
let stop = null; export const hush = () => stop?.abort();
export async function reply(box, write, { row = [], failed = (e) => e.message, onDone } = {}) {
  await use("panel").catch(() => {}); hush(); const mine = (stop = new AbortController()), { signal } = mine, button = ([html, title], i) => `<button type="button" class="btn" data-n="${i}"${title ? ` title="${esc(title)}" aria-label="${esc(title)}"` : ""}>${html}</button>`; let all = "", said = null, stopped = false; box.hidden = false;
  const wait = (html) => { said = null; box.innerHTML = html; }, show = (t) => { all = t; if (!said) { box.innerHTML = `<div class="said" aria-live="polite"></div><div class="rowline"><button type="button" class="btn" data-stop>Stop</button></div>`; said = box.firstChild; box.querySelector("[data-stop]").onclick = hush; } said.innerHTML = format(t); }; wait(`<p role="status">Thinking…</p>`);
  try {
    let none = false; try { none = (await write({ signal, show, wait })) === false; } catch (e) { if (!signal.aborted) throw e; stopped = true; } if (none || (stopped && !all)) { box.innerHTML = ""; box.hidden = true; return onDone?.("", true); }
    const end = [[`${ICON.copy}Copy`, "", async () => toast((await copy(all)) ? "Copied" : "Couldn't copy")], ...row]; show(all); box.querySelector(".rowline").innerHTML = end.map(button).join(""); box.querySelectorAll("[data-n]").forEach((b) => (b.onclick = () => end[b.dataset.n][2](b))); onDone?.(all, stopped);
  } catch (e) { const f = failed(e), [text, more] = Array.isArray(f) ? f : [f]; box.innerHTML = `<p>${esc(text)}</p>${more ? `<div class="rowline">${button(more, 0)}</div>` : ""}`; if (more) box.querySelector("[data-n]").onclick = more[2]; onDone?.("", false, e); }
}

/* ── On this device ── */
let session = null;
export function ask(prompt, box, { onDone } = {}) {
  const other = src.list("ai").find((x) => x.key !== "device");
  return reply(box, async ({ signal, show, wait }) => {
    const s = await ready(); if (s === "no") throw new Error("This computer or browser can't run answers on the device.");
    if (!session) session = await globalThis.LanguageModel.create({ ...kind, signal, initialPrompts: [{ role: "system", content: "You answer questions typed into a browser's new tab page. Be direct and brief: a few sentences, or a short list when that's clearer. Say so if you aren't sure." }], monitor: (m) => m.addEventListener("downloadprogress", (e) => wait(`<p>Downloading Chrome's model, ${Math.round((e.loaded / (e.total || 1)) * 100)}%. This happens once.</p><progress value="${e.loaded / (e.total || 1)}"></progress>`)) });
    let all = ""; show(all); for await (const part of session.promptStreaming(prompt, { signal })) { all = all && part.length > all.length && part.startsWith(all) ? part : all + part; show(all); }
  }, {
    row: other ? [[`Ask ${esc(other.label)} instead`, "", () => askAI(prompt, { keys: [other.key], style: "plain", newTab: state.newTab })]] : [], onDone,
    failed: (e) => { session?.destroy?.(); session = null; return e.name === "QuotaExceededError" ? "That's too long for the on-device model. Try something shorter, or ask one of the other chats." : e.message || "The on-device model couldn't answer that."; },
  });
}
