/* The part of Settings, Voice where you connect your own AI and pick a voice. */
import { state, save } from "./store.js";
import { esc } from "./util.js";
import { toast } from "./search.js";
import { speaker, voices, voiceNow } from "./aloud.js";

/* ── The voice ── */
export const voiceHTML = () => `<div data-voice-box></div>`;
export async function wireVoice(e, again) {
  const box = e.querySelector("[data-voice-box]"), [all, now] = await Promise.all([voices(), voiceNow()]); if (!box.isConnected) return; let where = "Microsoft Edge comes with good ones.", from = () => "This browser";
  if (!all.length) { box.innerHTML = `<p class="tip">This browser only has voices that sound like a robot, so answers stay on the screen. ${esc(where)}</p>`; return; }
  const groups = Map.groupBy ? Map.groupBy(all, from) : all.reduce((m, v) => m.set(from(v), [...(m.get(from(v)) || []), v]), new Map());
  box.innerHTML = `<div class="top"><label for="voiceAs">Voice</label><button type="button" class="btn" data-hear>Hear it</button></div><select class="field" id="voiceAs"><option value="">Automatic</option>${[...groups].map(([g, vs]) => `<optgroup label="${esc(g)}">${vs.map((v) => `<option value="${esc(v.id)}"${v.id === state.voiceAs ? " selected" : ""}>${esc(v.name)}${v.how ? `, ${esc(v.how)}` : ""}</option>`).join("")}</optgroup>`).join("")}</select>`;
  const pick = box.querySelector("select"), hear = box.querySelector("[data-hear]"); if (!state.voiceAs) pick.options[0].textContent = `Automatic (${now.name})`; let on = null; const quiet = () => { on?.stop(); on = null; hear.textContent = "Hear it"; };
  pick.onchange = () => { quiet(); state.voiceAs = pick.value; save(); };
  hear.onclick = async () => { if (on) return quiet(); hear.textContent = "Stop"; const s = await speaker({ ended: () => on === s && quiet(), failed: (err) => { quiet(); toast(err?.kind ? err.message : "That voice isn't working right now.", 6000); } }); if (!s) return quiet(); on = s; s.say("Hi! This is how I'll sound when I answer you."); };
}
