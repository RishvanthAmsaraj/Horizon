/* The part of Settings, Voice where you connect your own AI and pick a voice. */
import { state, save } from "./store.js";
import { esc } from "./util.js";
import { toast } from "./search.js";
import { speaker, voices, voiceNow } from "./aloud.js";
// #full
import { WHO, keys, connect, forget, pickModel, whose } from "./ai.js";

/* ── The key ── shown as dots. It isn't a password field, or the browser would
   offer to save it with your passwords. */
export const aiHTML = () => `<div data-key-box></div>`;
export async function wireAI(e, again) {
  const box = e.querySelector("[data-key-box]"), who = state.voiceAI, w = WHO[who]; if (!w) return; const me = (await keys())[who]; if (!box.isConnected) return;
  if (me) {
    box.innerHTML = `<div class="top"><span>${w.name} is connected</span><button type="button" class="btn quiet" data-out>Remove the key</button></div>${me.models?.length ? `<div class="top" style="margin-top:.75rem"><label for="aiModel">Model</label></div><select class="field" id="aiModel"><option value="">Automatic${me.model ? ` (${esc(me.model)})` : ""}</option>${me.models.map((m) => `<option${m === me.pick ? " selected" : ""}>${esc(m)}</option>`).join("")}</select><p class="tip">Automatic is the newest quick one. That's what you want for talking.</p>` : ""}`;
    box.querySelector("[data-out]").onclick = async () => { await forget(who); toast(`Forgot your ${w.name} key.`); again(); }; const m = box.querySelector("select"); if (m) m.onchange = () => pickModel(who, m.value); return;
  }
  box.innerHTML = `<form class="rowline"><input class="field" name="key" placeholder="Paste your ${w.name} key" aria-label="Your ${w.name} key" autocomplete="off" autocapitalize="off" spellcheck="false" style="flex:1;min-width:12rem;-webkit-text-security:disc"><button class="btn main">Connect</button></form><p class="tip" role="alert" hidden></p><p class="tip">It comes from your own account: <a href="${w.keys}" target="_blank" rel="noopener">get one from ${w.from}</a>. ${w.by} may bill you for what you use. The key stays on this computer, and only ${w.by} ever gets it.</p>`;
  const f = box.querySelector("form"), b = f.querySelector("button"), no = box.querySelector("[role=alert]");
  f.onsubmit = async (ev) => {
    ev.preventDefault(); const key = f.key.value.trim(), it = whose(key) || who; if (!key) return f.key.focus(); b.disabled = true; b.textContent = "Checking…"; no.hidden = true;
    try { await connect(it, key); if (it !== who) { state.voiceAI = it; save(); } toast(`${WHO[it].name} is connected. Hold the microphone and ask something.`); again(); } // a key for one of the others? Then it's theirs
    catch (err) { b.disabled = false; b.textContent = "Connect"; no.textContent = err.kind === "key" ? `${WHO[it].name} doesn't accept that key. Copy it again, all of it.` : err.message; no.hidden = false; }
  };
}
// #end

/* ── The voice ── */
export const voiceHTML = () => `<div data-voice-box></div>`;
export async function wireVoice(e, again) {
  const box = e.querySelector("[data-voice-box]"), [all, now] = await Promise.all([voices(), voiceNow()]); if (!box.isConnected) return; let where = "Microsoft Edge comes with good ones.", from = () => "This browser";
  // #full
  from = (v) => (v.who ? WHO[v.who].name : "This browser");
  where = `To hear them, ${state.voiceAI === "claude" ? "add a Gemini or OpenAI key too: Claude writes, but has no voice of its own" : "connect Gemini or OpenAI above"}.${globalThis.chrome?.tts ? " Chrome also has natural voices for its Reading mode. Open that once (the ⋮ menu, then More tools), and Horizon can use them until you quit Chrome." : ""}`;
  // #end
  if (!all.length) { box.innerHTML = `<p class="tip">This browser only has voices that sound like a robot, so answers stay on the screen. ${esc(where)}</p>`; return; }
  const groups = Map.groupBy ? Map.groupBy(all, from) : all.reduce((m, v) => m.set(from(v), [...(m.get(from(v)) || []), v]), new Map());
  box.innerHTML = `<div class="top"><label for="voiceAs">Voice</label><button type="button" class="btn" data-hear>Hear it</button></div><select class="field" id="voiceAs"><option value="">Automatic</option>${[...groups].map(([g, vs]) => `<optgroup label="${esc(g)}">${vs.map((v) => `<option value="${esc(v.id)}"${v.id === state.voiceAs ? " selected" : ""}>${esc(v.name)}${v.how ? `, ${esc(v.how)}` : ""}</option>`).join("")}</optgroup>`).join("")}</select>`;
  const pick = box.querySelector("select"), hear = box.querySelector("[data-hear]"); if (!state.voiceAs) pick.options[0].textContent = `Automatic (${now.name})`; let on = null; const quiet = () => { on?.stop(); on = null; hear.textContent = "Hear it"; };
  pick.onchange = () => { quiet(); state.voiceAs = pick.value; save(); };
  hear.onclick = async () => { if (on) return quiet(); hear.textContent = "Stop"; const s = await speaker({ ended: () => on === s && quiet(), failed: (err) => { quiet(); toast(err?.kind ? err.message : "That voice isn't working right now.", 6000); } }); if (!s) return quiet(); on = s; s.say("Hi! This is how I'll sound when I answer you."); };
}
