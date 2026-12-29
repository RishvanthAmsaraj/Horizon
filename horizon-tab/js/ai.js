/* ════════════════════════════════════════════════════════════════
   Your own AI: Gemini, Claude or OpenAI, with a key from your own account.
   Voice mode asks it whatever it doesn't understand by itself. It answers right
   in the search box, and js/aloud.js reads that to you. Or, if you wanted
   something done ("could you make that clock a bit larger for me"), it says so
   in words that js/intents.js knows, and then it simply happens.

   A key stays on this computer. It's never synced, and it's in no backup and no
   report. It only goes to the company it's from, and so do your questions:
   straight from here, with nobody in between.

   Models come and go. Horizon asks which ones your account has when you add a
   key, and about once a week after that, and uses the newest quick one unless
   you pick another. The names in WHO are only for when that list can't be had.
   ════════════════════════════════════════════════════════════════ */
import { state, ext } from "./store.js";
import { LOOKS, LAYOUTS } from "./intents.js";

const G = "https://generativelanguage.googleapis.com/v1beta/", A = "https://api.anthropic.com/v1/", O = "https://api.openai.com/v1/";
/* newest(ids, pattern): the one with the highest version number in its name. */
const newest = (ids, re) => ids.map((id) => [id, id.match(re)]).filter(([, m]) => m).sort((a, b) => parseFloat(b[1][1]) - parseFloat(a[1][1]))[0]?.[0];
export const WHO = {
  gemini: {
    name: "Gemini", by: "Google", keys: "https://aistudio.google.com/apikey", from: "Google AI Studio", looks: /^(?:AIza|AQ\.)/, model: "gemini-3.8-flash", say: "gemini-3.8-flash-lite-tts",
    head: (k) => ({ "x-goog-api-key": k }), list: G + "models?pageSize=1000",
    read: (d) => { const all = (d.models || []).map((m) => ({ id: m.name.replace(/^models\//, ""), can: m.supportedGenerationMethods || [] })), ids = all.map((m) => m.id); return { models: all.filter((m) => /^gemini-/.test(m.id) && m.can.includes("generateContent") && !/tts|image|audio|live|embed|vision|computer|robotics|-\d{3}$|-\d\d-\d{4}$/.test(m.id)).map((m) => m.id), model: newest(ids, /^gemini-(\d+(?:\.\d+)?)-flash$/), say: newest(ids, /^gemini-(\d+(?:\.\d+)?)-flash-lite-tts$/) || newest(ids, /^gemini-(\d+(?:\.\d+)?)-flash-tts$/) || ids.filter((x) => /flash.*tts/.test(x)).sort().pop() }; },
    voices: [["Sulafat", "warm"], ["Achird", "friendly"], ["Aoede", "breezy"], ["Kore", "firm"], ["Puck", "upbeat"], ["Charon", "informative"], ["Leda", "youthful"], ["Algieba", "smooth"], ["Vindemiatrix", "gentle"], ["Iapetus", "clear"], ["Zubenelgenubi", "casual"], ["Gacrux", "mature"]],
  },
  claude: {
    name: "Claude", by: "Anthropic", keys: "https://platform.claude.com/settings/keys", from: "the Claude Console", looks: /^sk-ant-/, model: "claude-haiku-5-5",
    head: (k) => ({ "x-api-key": k, "anthropic-version": "2023-06-01", "anthropic-dangerous-direct-browser-access": "true" }), list: A + "models?limit=100", // that last one says: yes, from a browser, with the person's own key
    read: (d) => { const all = [...(d.data || [])].sort((a, b) => String(b.created_at).localeCompare(String(a.created_at))).map((m) => m.id); return { models: all, model: all.find((x) => /haiku/.test(x)) }; },
    voices: [], // it only writes
  },
  openai: {
    name: "OpenAI", by: "OpenAI", keys: "https://platform.openai.com/api-keys", from: "OpenAI", looks: /^sk-(?!ant-)/, model: "gpt-realtime-2.1-mini",
    head: (k) => ({ authorization: "Bearer " + k }), list: O + "models",
    read: (d) => { const ids = (d.data || []).map((m) => m.id).filter((x) => /^gpt-realtime(?:-\d+(?:\.\d+)?)?(?:-mini)?$/.test(x)).sort((a, b) => b.localeCompare(a, "en", { numeric: true })); return { models: ids, model: newest(ids, /^gpt-realtime-(\d+(?:\.\d+)?)-mini$/) || ids[0] }; },
    voices: [["marin", "natural"], ["cedar", "natural, deeper"], ["coral", "warm"], ["sage", "calm"], ["ash", "clear"], ["ballad", "soft"], ["verse", "lively"], ["alloy", "neutral"], ["echo", "even"], ["shimmer", "bright"]],
  },
};

/* ── Keys ── { gemini: { key, models, model, say, pick, t }, … } */
const KEEP = "hzKeys"; let mine = null, coming = null;
export async function keys() { if (!mine) { coming ??= ext ? ext.storage.local.get(KEEP).catch(() => ({})) : Promise.resolve({}); const got = await coming; mine ??= got[KEEP] || {}; } return mine; }
const keep = async () => { if (ext) await ext.storage.local.set({ [KEEP]: mine }); };
ext?.storage?.onChanged?.addListener((ch, area) => { if (area === "local" && ch[KEEP]) mine = ch[KEEP].newValue || {}; }); // added or removed in another tab
/* Whose key is this? They can be told apart by how they start. */
export const whose = (key) => Object.keys(WHO).find((w) => WHO[w].looks.test(key.trim()));
/* Tries a key by asking what it may use. Only one that works is kept. (403: one
   that may ask questions, but not look at the list.) */
export async function connect(who, key) {
  key = key.trim(); const got = await call(who, key, WHO[who].list).then((r) => r.json()).then(WHO[who].read, (e) => { if (e.status === 403) return {}; throw e; }); await keys(); mine[who] = { key, ...got, pick: mine[who]?.pick || "", t: Date.now() }; await keep(); return mine[who];
}
export async function forget(who) { await keys(); if (who) delete mine[who]; else mine = {}; await keep(); }
export async function pickModel(who, id) { await keys(); if (mine[who]) { mine[who].pick = id; await keep(); } }
const use = (who, me) => me.pick || me.model || WHO[who].model;
/* Who answers in voice mode, if there's a key for them on this computer. */
export async function answerer() { const who = state.voiceAI, me = (await keys())[who]; return me && WHO[who] ? { who, name: WHO[who].name, model: use(who, me) } : null; }
const fresh = new Set();
function lookAgain(who) { const me = mine?.[who]; if (!me || fresh.has(who) || Date.now() - (me.t || 0) < 7 * 864e5) return; fresh.add(who); connect(who, me.key).catch(() => {}); }

/* ── Asking ── */
class Trouble extends Error { constructor(kind, text, status = 0) { super(text); Object.assign(this, { kind, status }); } }
/* Every company words its problems its own way. These are the ones people run into. */
function trouble(who, status, d) {
  const n = WHO[who].name, e = d?.error || d || {}, t = [e.code, e.status, e.type, e.message, e.details && JSON.stringify(e.details)].filter(Boolean).join(" "), said = String(e.message || "").replace(/(?:sk-|AIza|AQ\.)[\w*.-]{6,}/g, "your key").slice(0, 180);
  if (status === 401 || /api.?key.?(?:not.valid|invalid|expired)|(?:invalid|incorrect|expired).{0,16}key|leaked/i.test(t)) return new Trouble("key", `${n} doesn't accept that key. Check it in Settings, Voice.`);
  if (status === 402 || /insufficient_quota|credit balance|billing/i.test(t)) return new Trouble("credit", `Your ${n} account has no credit left to use for this.`);
  if (status === 429 || /rate_limit|resource_exhausted/i.test(t)) return new Trouble("limit", `You've reached your ${n} limit for now. Try again in a little while.`);
  if (status === 404 || /model_not_found|not_found_error/i.test(t)) return new Trouble("model", `${n} doesn't have that model for you. Pick another in Settings, Voice.`);
  if (status >= 500 || /overloaded|unavailable|server_error/i.test(t)) return new Trouble("busy", `${n} has too much going on right now. Try again in a moment.`);
  return new Trouble("other", said ? `${n} says: ${said}` : `${n} couldn't answer that.`, status);
}
async function call(who, key, url, { body, signal } = {}) {
  let r; try { r = await fetch(url, { method: body ? "POST" : "GET", signal, credentials: "omit", cache: "no-store", headers: { ...WHO[who].head(key), ...(body ? { "content-type": "application/json" } : {}) }, body: body && JSON.stringify(body) }); }
  catch (e) { if (e.kind || e.name === "AbortError") throw e; throw new Trouble("away", `Couldn't reach ${WHO[who].name}. Are you online?`); }
  if (!r.ok) throw trouble(who, r.status, await r.json().catch(() => null)); return r;
}
/* Answers arrive as lines of "data: {…}", one for every few words. */
async function* lines(r) {
  const from = r.body.pipeThrough(new TextDecoderStream()).getReader(); let rest = "";
  for (;;) { const { value = "", done } = await from.read(); rest += done ? "\n" : value; const all = rest.split(/\r?\n/); rest = all.pop(); for (const l of all) if (/^data: ?\{/.test(l)) yield JSON.parse(l.slice(5)); if (done) return; }
}
/* The one thing it can do besides answering. */
const DO = { name: "do_on_page", description: `Does something on the person's new tab page, or searches the web for them. Use it when they want something done, and whenever a good answer takes live information (weather in other places, news, prices, scores, opening hours, places near them). The command is one of these, filled in: open <a site or app>; search <words>; search YouTube for <words>; search Amazon for <words>; images of <words>; news about <words>; add <something> to my to-do list; note <text>; make the <clock, weather, links or another thing on the page> bigger, or smaller; hide the <links>; show the <calendar, forecast, notes, to-do list, world clock, countdown, focus timer, clock, links>; use the <${LOOKS.join(", ")}> look; switch to the <${LAYOUTS.join(", ")}> layout; switch to <midnight, navy, forest, sunset, ivory, slate> mode; change the wallpaper; open settings; open my notes; show the weather; arrange the page. Keep it in English, except for the person's own words.` };
const TAKES = { type: "object", properties: { command: { type: "string", description: "The command, such as: make the clock bigger" } }, required: ["command"] };
const about = (aloud) => `You're answering someone who spoke to the new tab page of their browser. ${aloud ? "Your answer is read out loud, so talk the way a friendly, well-informed person would: a few short sentences, with no lists, headings, links or other formatting." : "Your answer is shown in a small box, so keep it to a few short sentences, or a short list when that's clearer."} Get straight to it. Say so if you aren't sure. If they want something done, or it takes live information, use the tool and write nothing. Answer in the language you were spoken to in. It's now ${new Date().toLocaleString("en-US", { dateStyle: "full", timeStyle: "short" })}.`;

/* talk: the conversation so far, [{ me: true, text }, { text }, …], ending with the
   question. The answer is added to it, or as much of it as there was when you
   interrupted. voice: OpenAI only, the voice to answer in. show(text) gets
   everything so far each time there's more, and sound(pcm) the voice. What comes
   back is a command, if you wanted something done instead. */
export async function ask(o) {
  const me = (await keys())[o.who]; if (!me) throw new Trouble("key", `There's no ${WHO[o.who].name} key on this computer any more. Add one in Settings, Voice.`); lookAgain(o.who);
  try { return await answer(o, me); } catch (e) {
    if (e.kind === "model" && !me.pick) { await connect(o.who, me.key); return answer(o, (await keys())[o.who]); } // that model is gone. The list says what's come instead
    if (e.kind === "other" && /thinking/i.test(e.message)) return answer({ ...o, simply: true }, me); throw e; // not every model lets you say how hard to think
  }
}
async function answer({ who, talk, aloud = false, voice = null, signal: stop, show, sound, simply = false }, me) {
  const model = use(who, me), system = about(aloud), own = new AbortController(), signal = own.signal; let all = "", on = null, late = 0, todo = ""; stop?.addEventListener("abort", () => own.abort(stop.reason), { once: true });
  const alive = () => { clearTimeout(late); late = setTimeout(() => own.abort(new Trouble("slow", `${WHO[who].name} is taking too long. Try again.`)), 30000); }, more = (t) => { alive(); if (t) show((all += t)); }, done = () => { if (!all.trim()) return; const turn = { text: all }; talk.push(turn); on?.knows.add(turn); }; alive();
  try {
    if (who === "openai") { on = await line({ me, model, voice, system }); if (stop?.aborted) hangUp(); todo = await on.ask(talk, { signal, more, sound: (b) => { alive(); sound?.(b); } }); }
    else if (who === "claude") for await (const e of lines(await call(who, me.key, A + "messages", { signal, body: { model, max_tokens: 4000, stream: true, system, tools: [{ ...DO, input_schema: TAKES }], messages: talk.map((t) => ({ role: t.me ? "user" : "assistant", content: t.text })) } }))) { if (e.type === "error") throw trouble(who, 0, e); if (e.delta?.type === "text_delta") more(e.delta.text); else if (e.delta?.type === "input_json_delta") todo += e.delta.partial_json; }
    else {
      const body = { systemInstruction: { parts: [{ text: system }] }, tools: [{ functionDeclarations: [{ ...DO, parameters: TAKES }] }], contents: talk.map((t) => ({ role: t.me ? "user" : "model", parts: [{ text: t.text }] })), ...(!simply && /^gemini-(?:[3-9]|\d\d)/.test(model) ? { generationConfig: { thinkingConfig: { thinkingLevel: "low" } } } : {}) }; // sooner rather than deeper
      for await (const e of lines(await call(who, me.key, `${G}models/${encodeURIComponent(model)}:streamGenerateContent?alt=sse`, { signal, body }))) { if (e.error) throw trouble(who, e.error.code, e); for (const p of e.candidates?.[0]?.content?.parts || []) if (p.functionCall) todo = JSON.stringify(p.functionCall.args); else if (!p.thought) more(p.text); }
    }
  } catch (e) { if (stop?.aborted) done(); throw e; } finally { clearTimeout(late); }
  if (todo && !all.trim()) { let c = ""; try { c = String(JSON.parse(todo).command || "").trim().slice(0, 300); } catch { /* cut off */ } if (c) return c; }
  if (!all.trim()) throw new Trouble("other", `${WHO[who].name} didn't want to answer that.`); done(); return null;
}

/* ── OpenAI ── answers over an open line: a question goes in as text, and what
   comes back is a voice, together with the words it's saying. The line stays open
   for the next question, until voice mode closes or nothing has been said for a
   while. */
let open = null, count = 0, quiet = 0, direct = false;
const bytes = (b) => { const d = Uint8Array.from(atob(b), (c) => c.charCodeAt(0)); return d[0] === 82 && d[1] === 73 && d[2] === 70 && d[3] === 70 ? d.subarray(44) : d; }; // without the header, if it's a whole WAV file
async function line({ me, model, voice, system }) {
  const id = [me.key, model, voice].join(" "); if (open?.id === id && open.ws.readyState < 2) return open; hangUp();
  const config = { type: "realtime", model, instructions: system, tools: [{ type: "function", ...DO, parameters: TAKES }], tool_choice: "auto", output_modalities: [voice ? "audio" : "text"], ...(voice ? { audio: { output: { format: { type: "audio/pcm", rate: 24000 }, voice } } } : {}) };
  /* The line gets a pass that's good for a minute instead of your key. If this
     browser isn't let through to where those come from, the key has to do. */
  const pass = direct ? null : await call("openai", me.key, O + "realtime/client_secrets", { body: { expires_after: { anchor: "created_at", seconds: 60 }, session: config } }).then((r) => r.json()).then((d) => d.value, (e) => { if (e.kind !== "away") throw e; });
  const ws = new WebSocket("wss://api.openai.com/v1/realtime?model=" + encodeURIComponent(model), ["realtime", "openai-insecure-api-key." + (pass || me.key)]), knows = new WeakSet(), send = (m) => ws.readyState === 1 && ws.send(JSON.stringify(m)), gone = () => new Trouble("away", up ? "The line to OpenAI dropped. Try again." : "Couldn't reach OpenAI. Are you online?"); let up = false;
  ws.onopen = () => { up = true; direct = !pass; if (direct) send({ type: "session.update", session: { ...config, model: undefined } }); };
  /* What's been asked for and isn't over yet, oldest first. Each one carries a
     number, so what still arrives for one that was called off isn't taken for the next. */
  let jobs = []; const end = (j, e, todo = "") => { if (!j || j.over) return; j.over = true; jobs = jobs.filter((x) => x !== j); e ? j.no(e) : j.ok(todo); j.free(); };
  ws.onmessage = ({ data }) => {
    let e; try { e = JSON.parse(data); } catch { return; } const r = e.response, j = jobs.find((x) => (r ? r.metadata?.n === x.n || r.id === x.id : e.response_id === x.id)) || (e.type === "response.created" && jobs.find((x) => !x.id));
    if (e.type === "error") { if (!/cancel/i.test(e.error?.code + e.error?.message)) end(jobs[0], trouble("openai", 0, e)); } else if (!j) return; else if (e.type === "response.created") j.id = r.id;
    else if (/^response\.output_(?:audio_transcript|text)\.delta$/.test(e.type)) j.off || j.more?.(e.delta); else if (e.type === "response.output_audio.delta") j.off || j.sound?.(bytes(e.delta)); else if (e.type === "response.done") { const f = r.output?.find((x) => x.type === "function_call"); if (f) send({ type: "conversation.item.create", item: { type: "function_call_output", call_id: f.call_id, output: "Done." } }); end(j, r.status === "failed" ? trouble("openai", 0, r.status_details) : null, f?.arguments); }
  };
  ws.onclose = ws.onerror = () => { for (const j of [...jobs]) end(j, gone()); };
  const ready = new Promise((ok, no) => { ws.addEventListener("open", ok, { once: true }); ws.addEventListener("close", () => no(gone()), { once: true }); setTimeout(() => no(gone()), 15000); }); ready.catch(() => {});
  /* One thing at a time, and it can be called off. */
  let before = Promise.resolve(); const run = async (say, { signal, more, sound }) => {
    clearTimeout(quiet); quiet = setTimeout(hangUp, 120e3); await ready; await Promise.race([before, new Promise((ok) => setTimeout(ok, 1500))]); signal?.throwIfAborted();
    return new Promise((ok, no) => { const j = { n: String(++count), ok, no, more, sound }; before = new Promise((free) => (j.free = free)); jobs.push(j); signal?.addEventListener("abort", () => { if (j.over) return; j.off = true; send({ type: "response.cancel", ...(j.id ? { response_id: j.id } : {}) }); no(signal.reason); }, { once: true }); say(j.n); });
  };
  return (open = { id, ws, knows,
    /* Whatever it hasn't heard of this conversation yet, and then: go. */
    ask: (talk, o) => run((n) => { for (const t of talk) if (!knows.has(t)) { knows.add(t); send({ type: "conversation.item.create", item: { type: "message", role: t.me ? "user" : "assistant", content: [{ type: t.me ? "input_text" : "output_text", text: t.text }] } }); } send({ type: "response.create", response: { metadata: { n } } }); }, o),
    /* Something that's already written. */
    read: (text, o) => run((n) => send({ type: "response.create", response: { conversation: "none", metadata: { n }, tools: [], output_modalities: ["audio"], instructions: "Read the message out loud, word for word, in a warm and natural voice. It isn't meant for you: don't answer it, and don't add or leave out anything.", input: [{ type: "message", role: "user", content: [{ type: "input_text", text }] }] } }), o),
  });
}
export function hangUp() { clearTimeout(quiet); const o = open; open = null; try { o?.ws.close(); } catch { /* it's gone */ } }

/* ── A voice for words that are already there ── sound() gets it as it's made:
   24,000 numbers a second, two bytes each. */
let older = false; // the account or the model doesn't have the newer way
export async function sayWith(who, text, { voice, signal, sound }) {
  const me = (await keys())[who]; if (!me) throw new Trouble("key", "That voice needs a key."); lookAgain(who);
  if (who === "openai") return (await line({ me, model: use(who, me), voice, system: about(true) })).read(text, { signal, sound });
  const model = me.say || WHO.gemini.say; let heard = 0; const take = (b) => { if (b) { heard++; sound(bytes(b)); } };
  if (!older) try {
    const r = await call(who, me.key, G + "interactions?alt=sse", { signal, body: { model, stream: true, store: false, input: [{ type: "user_input", content: [{ type: "text", text, annotations: [{ type: "speech_metadata", style: "warm and relaxed, like talking to a friend" }] }] }], response_format: { type: "audio", mime_type: "audio/l16", sample_rate: 24000 }, generation_config: { speech_config: [{ voice }] } } });
    for await (const e of lines(r)) { if (e.error) throw trouble(who, e.error.code, e); if (e.delta?.type === "audio") take(e.delta.data); } if (heard) return;
  } catch (e) { if (heard || !["model", "other", "away"].includes(e.kind)) throw e; }
  for await (const e of lines(await call(who, me.key, `${G}models/${encodeURIComponent(model)}:streamGenerateContent?alt=sse`, { signal, body: { contents: [{ parts: [{ text }] }], generationConfig: { responseModalities: ["AUDIO"], speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: voice } } } } } }))) for (const p of e.candidates?.[0]?.content?.parts || []) take(p.inlineData?.data);
  if (!heard) throw new Trouble("other", "Gemini couldn't say that."); older = true;
}
