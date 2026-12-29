/* ════════════════════════════════════════════════════════════════
   Voice, two ways, both in the search box.
     Dictation   click the microphone: the box turns into your voice, your
                 words gather just above it, and drop into it when you're done
     Voice mode  hold it (or Alt+V): the box opens the way it does for its
                 options. Say what you want and it happens

   Listening uses the browser's own speech recognition. If the browser can do
   that on this device, it does; otherwise the browser sends the sound to its
   maker's service while the microphone is on. Settings can insist on
   this-device-only. Horizon itself never records or keeps any sound.

   Answers are shown, and also said out loud if there's a voice for it that
   doesn't sound like a machine (js/aloud.js). What voice mode doesn't know what
   to do with can go to your own AI (js/ai.js), which answers right in the box,
   or puts it in words that voice mode does know.
   ════════════════════════════════════════════════════════════════ */
import { state, save, before as keep } from "./store.js";
import { $, esc, ICON, focusQuietly } from "./util.js";
import { wave } from "./wave.js";
import * as src from "./sources.js";
// #store
//| import { toast, open, lookUp, setText, host, unhost, boxAt, aside } from "./search.js";
// #full
import { toast, open, askAI, setText, host, unhost, boxAt, aside } from "./search.js";
// #end
import { understand, names } from "./intents.js";
import { latest, sky, place, refreshWeather, openWeather } from "./weather.js";
import { dressBit, elOf, inDark, still } from "./pieces.js";
import { refresh, use } from "../tab.js";
import * as look from "./look.js";

const SR = globalThis.SpeechRecognition || globalThis.webkitSpeechRecognition;
const lang = () => (state.voiceLang === "auto" ? navigator.language || "en-US" : state.voiceLang), later = (name) => import(`./${name}.js`);
const within = (p, ms) => Promise.race([p, new Promise((_, no) => setTimeout(() => no(new Error("timeout")), ms))]); // some browsers never answer

const SORRY = {
  "not-allowed": "The microphone is blocked. Allow it from the icon at the left of the address bar, then try again.",
  "service-not-allowed": "This browser doesn't offer speech recognition.",
  network: "Your browser's speech service can't be reached. Some browsers, like Brave, switch it off.",
  "audio-capture": "No microphone found. Plug one in, or check your computer's sound settings.",
  "language-not-supported": "Speech recognition doesn't know that language here. Pick another in Settings, Voice.",
  pack: "This device can't listen in that language on its own. Change Listening to Automatic in Settings, Voice.",
};
const explain = (e) => toast(SORRY[e] || "Couldn't listen just now. Try again.", 6000);

/* ── Listening ── */
/* Can this device do it by itself? Asked once for a language, and already when
   the mouse gets near the microphone, so pressing it doesn't have to wait. */
const packs = new Map();
const pack = () => { const l = lang(); if (!packs.has(l)) packs.set(l, SR?.available ? within(SR.available({ langs: [l], processLocally: true }), 1500).catch(() => "unavailable") : Promise.resolve("unavailable")); return packs.get(l); };
export const warm = () => {
  if (state.voiceEngine !== "cloud") pack(); if (state.voiceTalk) later("aloud").then((a) => a.voiceNow()).catch(() => {});
  // #full
  owning = state.voiceAI === "none" ? Promise.resolve((own = null)) : later("ai").then((a) => a.answerer()).then((o) => (own = o), () => (own = null));
  // #end
};
// #full
let own = null, owning = null; // your own AI, if there's a key for it here: { who, name }
/* What it can't know, because it can't look things up. A search does better. */
const LIVE = /\b(?:near (?:me|here)|nearby|nearest|closest|open now|directions?|weather|forecast|temperature|news|headlines|scores?|who won|who's winning|prices? of|stocks?|traffic|flights?|showtimes|latest)\b/i;
const SITE = { gemini: "gemini", claude: "claude", openai: "chatgpt" }; // "ask Claude …" means it, if that's the one you've connected
// #end
/* On this device if possible. Returns true for on-device, false for the browser's service. */
async function onDevice() {
  if (state.voiceEngine === "cloud") return false; const must = state.voiceEngine === "device", a = await pack(); if (a === "available") return true;
  if (must) {
    if (a === "downloadable" || a === "downloading") { toast("Getting the speech pack for this language. This happens once.", 9000); packs.delete(lang()); if (await within(SR.install({ langs: [lang()], processLocally: true }), 120000).catch(() => false)) return true; }
    throw "pack";
  }
  if (!localStorage.getItem("hzVoiceNote")) { localStorage.setItem("hzVoiceNote", "1"); toast("Your browser's speech service turns this into text. You can change that in Settings, Voice.", 6000); }
  return false;
}

/* One stretch of listening. on: { ready(), text(final, interim), level(0–1, [low, middle, high]), end(error) }
   Answers at once with a way to stop it, so it can be called off even while
   the browser is still asking for the microphone. */
function listen({ continuous, on }) {
  let stream, ctx, rec = null, unmeter = () => {}, over = false, error = null, quiet = 0, soon = 0;
  const halt = () => { over = true; unmeter(); clearTimeout(quiet); clearTimeout(soon); stream?.getTracks().forEach((t) => t.stop()); ctx?.close().catch(() => {}); };
  const finish = (e = error) => { if (over) return; halt(); on.end(e); };
  const measure = async () => { try { const { meter } = await later("aloud"); if (over) return; ctx = new AudioContext(); unmeter = meter(ctx, ctx.createMediaStreamSource(stream), on.level); } catch { /* seeing how loud you are is a nicety */ } };
  (async () => {
    try { stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } }); }
    catch (e) { return finish(e.name === "NotFoundError" ? "audio-capture" : "not-allowed"); }
    if (over) return stream.getTracks().forEach((t) => t.stop());
    try {
      const local = await onDevice(); if (over) return; const r = new SR(); Object.assign(r, { lang: lang(), continuous, interimResults: true, maxAlternatives: 1 }); if (local) r.processLocally = true;
      const hush = () => { clearTimeout(quiet); if (continuous) quiet = setTimeout(() => r.stop(), 9000); }; let ready = false; const up = () => { if (!ready && !over) { ready = true; on.ready?.(); } };
      r.onstart = up; r.onresult = (e) => { if (over) return; up(); hush(); let done = "", more = ""; for (const x of e.results) (x.isFinal ? (done += x[0].transcript) : (more += x[0].transcript)); on.text(done, more); };
      r.onerror = (e) => { if (e.error !== "no-speech" && e.error !== "aborted") error = e.error; }; r.onend = () => finish(); r.start(); rec = r; hush(); soon = setTimeout(measure, 260); // once the box has finished turning
    } catch (e) { finish(typeof e === "string" ? e : "service-not-allowed"); }
  })();
  return {
    /* You're done talking. The last words may still be on their way, but not forever. */
    stop() { if (over) return; if (!rec) return finish(); try { rec.stop(); } catch { return finish(); } setTimeout(finish, 1600); },
    cancel() { if (over) return; halt(); if (rec) { rec.onstart = rec.onresult = rec.onend = rec.onerror = null; try { rec.abort(); } catch { /* already over */ } } },
  };
}

/* ── The box while it listens ── What's in its first row steps aside for the
   wave. The microphone turns into a check where it stands, and the arrow into a cross. */
function ears(onMain, onX, title = "Done") {
  const me = elOf("search"), row = $("bubble").querySelector(".row"), mic = $("mic"), e = document.createElement("div"); e.className = "ears again";
  e.innerHTML = `<canvas aria-hidden="true"></canvas><button type="button" class="round main"><span class="a">${ICON.check}</span><span class="b">${ICON.mic}</span></button><button type="button" class="round" data-x aria-label="Cancel" title="Cancel (Esc)">${ICON.close}</button>`;
  const [canvas, main, x] = e.children; main.onclick = onMain; x.onclick = onX; row.querySelector(".ears")?.remove();
  // The button starts out looking just like the microphone does right now, and ends up as one again.
  if (!mic.classList.contains("charge")) main.style.cssText = `background:${getComputedStyle(mic).backgroundColor};color:rgb(var(--ink))`; row.append(e); void e.offsetWidth; main.style.cssText = ""; e.className = "ears";
  me.classList.remove("hushed"); me.classList.add("hears"); clearTimeout(ears.tidy); ears.tidy = setTimeout(() => $("pick").classList.add("small"), 170); // out of sight by then, and the words will need the room
  const w = wave(canvas, { dark: inDark("search"), bare: me.dataset.bare === "1", scale: boxAt().zoom }); w.mood("wait");
  const say = (t) => { main.title = t; main.setAttribute("aria-label", t); }; say(title);
  return {
    el: e, hear: w.hear, mood: w.mood, main,
    /* again: not listening now, but one press and it will be. */
    again(on, t) { e.classList.toggle("again", on); say(on ? t : title); },
    leave() { clearTimeout(ears.tidy); me.classList.remove("hears"); me.classList.add("hushed"); e.classList.add("again", "off"); $("pick").classList.toggle("small", !!$("q").value); w.stop().then(() => { e.remove(); if (!me.classList.contains("hears")) me.classList.remove("hushed"); }); },
  };
}
/* Words as they're understood. What's there already stays put, and a new or
   corrected one fades in where it belongs. */
function say(el, text) {
  const next = text.trim().split(/\s+/).filter(Boolean), kids = [...el.children], bare = (s) => s.toLowerCase().replace(/[^\p{L}\p{N}]/gu, "");
  next.forEach((w, i) => { let s = kids[i]; if (s?.textContent === w) return; const same = s && bare(s.textContent) === bare(w); if (!s) { s = document.createElement("span"); if (i) el.append(" "); el.append(s); } s.textContent = w; if (!same) { s.className = ""; void s.offsetWidth; s.className = "new"; } });
  for (const s of kids.slice(next.length)) { if (s.previousSibling?.nodeType === 3) s.previousSibling.remove(); s.remove(); }
}

/* ── Dictation ── */
let now = null; // whoever is listening: { mode, done(), now(), cancel() }
/* Where something is inside the search box, in the box's own pixels. */
const spotOf = (n) => { const top = elOf("search").querySelector(".in"); let x = 0, y = 0; for (let e = n; e && e !== top; e = e.offsetParent) { x += e.offsetLeft; y += e.offsetTop; } return { x, y }; };
/* A copy of the box's text lying exactly over it, to know where words go. */
function twin(before, mine, after) {
  const q = $("q"), e = document.createElement("div"), s = document.createElement("span"); e.className = "twin"; e.setAttribute("aria-hidden", "true"); s.textContent = mine; e.append(before, s, after); q.after(e); Object.assign(e.style, { left: q.offsetLeft + "px", top: q.offsetTop + "px", width: q.offsetWidth + "px", height: q.offsetHeight + "px" }); e.scrollTop = q.scrollHeight;
  return { e, s, at() { const p = spotOf(s); return { x: p.x, y: p.y - e.scrollTop, lines: s.getClientRects().length }; } };
}
/* Look at the box the way it'll be once there are words in it: the name beside the icon gone. */
function settled(fn) { const p = $("pick"), name = p.querySelector("span"), had = p.classList.contains("small"); if (name) name.style.transition = "none"; p.classList.add("small"); const v = fn(); p.classList.toggle("small", had); void p.offsetWidth; if (name) name.style.transition = ""; return v; }
/* The little pane your words gather in, right above where they'll go. */
function gather(before) {
  const inn = elOf("search").querySelector(".in"), at = boxAt(), k = at.zoom, q = $("q"), [to, room] = settled(() => { const t = twin(before, "x", ""), p = t.at(); t.e.remove(); return [p, q.clientWidth - 16]; }), PX = 17, PY = 10, GAP = 10, wide = (at.right - at.left) / k;
  const left = Math.max(0, Math.min(to.x - PX, wide - Math.min(room + 2 * PX, 260))), max = Math.min(room, wide - left - 2 * PX), over = (at.top - 12) / k - GAP, tall = (e) => Math.min(170, e), up = over > 64, high = tall(up ? over : (innerHeight - at.bottom - 12) / k - GAP), row = $("bubble").querySelector(".row").offsetHeight;
  const e = document.createElement("div"); e.className = "speech" + (up ? "" : " under"); e.innerHTML = `<div class="skin" aria-hidden="true"></div><div class="cut"><p role="status" aria-live="polite"></p></div>`; const p = e.querySelector("p"); p.style.maxWidth = max + "px"; Object.assign(e.style, { left: left + "px", maxHeight: high + "px", [up ? "bottom" : "top"]: `calc(100% + ${GAP}px${up ? "" : ` + ${row - 60}px`})` });
  const x0 = at.left + left * k, w = (max + 2 * PX) * k, edge = up ? at.top - GAP * k : at.bottom + GAP * k; dressBit(e, "search", { left: x0, right: x0 + w, top: up ? edge - high * k : edge, bottom: up ? edge : edge + high * k }, k); inn.append(e);
  let tallWas = 0, note = 0, words = ""; const size = () => { const w = p.offsetWidth + 2 * PX, h = Math.min(high, p.offsetHeight + 2 * PY); if (tallWas && p.offsetHeight > tallWas && up && !still()) p.animate([{ transform: `translateY(${p.offsetHeight - tallWas}px)` }, { transform: "none" }], { duration: 260, easing: "cubic-bezier(.2,0,0,1)" }); tallWas = p.offsetHeight; e.style.width = w + "px"; e.style.height = h + "px"; aside({ left: x0 - 8, right: x0 + w * k + 8, top: up ? edge - h * k - 6 : edge - 4, bottom: up ? edge + 4 : edge + h * k + 6 }); };
  const show = () => { size(); if (!e.classList.contains("on")) { void e.offsetWidth; e.classList.add("on"); } };
  const gone = (how) => { clearTimeout(note); setTimeout(aside, 120); e.classList.remove("on"); e.classList.add(how); setTimeout(() => e.remove(), 260); };
  return {
    /* A word from us, until there are some of yours. */
    tell(t, ms) { clearTimeout(note); note = setTimeout(() => { if (words) return; p.textContent = t; show(); }, ms); },
    say(t) { if (!t) return; clearTimeout(note); if (!words) p.textContent = ""; words = t; say(p, t); show(); },
    drop: () => gone("drop"), fade: () => gone("fade"),
    /* Into the box: straight down to exactly where they'll stand. */
    async land(t) {
      clearTimeout(note); const to = t.at(), from = spotOf(p), lines = Math.round(p.offsetHeight / (parseFloat(getComputedStyle(p).lineHeight) || 26)), fits = to.lines === lines && (!before || lines === 1);
      if (still() || !words) { gone("fade"); return; } setTimeout(aside, 260); e.classList.add("landing"); const dx = to.x - from.x, dy = to.y - from.y, o = { duration: 420, fill: "forwards" };
      if (!fits) { e.animate([{ opacity: 1, transform: "none" }, { opacity: 0, transform: `translate(${Math.max(-40, Math.min(40, dx))}px, ${dy * 0.7}px)` }], { ...o, duration: 300, easing: "cubic-bezier(.4,0,.6,1)" }); t.s.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 260, delay: 90, fill: "both" }); await new Promise((r) => setTimeout(r, 360)); return e.remove(); }
      t.s.style.visibility = "hidden"; await e.animate([{ transform: "none", easing: "cubic-bezier(.3,0,.5,1)" }, { transform: `translateY(${up ? -5 : 5}px)`, offset: 0.24, easing: "cubic-bezier(.55,0,.2,1)" }, { transform: `translate(${dx}px, ${dy + (up ? 2 : -2)}px)`, offset: 0.84, easing: "ease-out" }, { transform: `translate(${dx}px, ${dy}px)` }], o).finished.catch(() => {}); e.remove();
    },
  };
}
export function dictate() {
  if (now) return now.done(); const q = $("q"); focusQuietly(q);
  const at = q.selectionStart ?? q.value.length, before = q.value.slice(0, at), after = q.value.slice(q.selectionEnd ?? at), pad = before && !/\s$/.test(before) ? " " : "", tail = after && !/^[\s,.!?;:]/.test(after) ? " " + after : after; let text = "", over = false;
  const light = ears(() => me.done(), () => me.cancel()), pop = gather(before + pad), all = () => before + pad + text + tail, end = () => (before + pad + text).length;
  light.el.firstChild.onclick = () => me.done(); // pressing the box means you want it back
  const close = () => { over = true; now = null; document.removeEventListener("keydown", key, true); document.removeEventListener("pointerdown", out, true); document.removeEventListener("visibilitychange", away); ear.cancel(); light.leave(); };
  const caret = (n) => { focusQuietly(q); q.setSelectionRange(n, n); };
  /* The words come down into the box as the wave runs back into the microphone. */
  async function land(e) {
    if (over) return; close(); if (e) explain(e); if (!text) { pop.fade(); return caret(at); }
    setText(all(), true); q.style.cssText += ";opacity:0;transition:none"; const t = settled(() => twin(before + pad, text, tail)); await pop.land(t); t.e.remove(); q.style.opacity = q.style.transition = ""; if (!now && [document.body, null].includes(document.activeElement) && !document.hidden && !document.querySelector(".panel.on")) focusQuietly(q); if (document.activeElement === q && q.value === all()) q.setSelectionRange(end(), end());
  }
  const me = (now = {
    done() { if (over) return; light.mood("think"); ear.stop(); },
    now() { if (over) return; close(); pop.fade(); if (text) setText(all(), true); caret(text ? end() : at); }, // no time for that
    cancel() { if (over) return; close(); pop.drop(); caret(at); },
  });
  // Typing means you'd rather type. Esc leaves the box as it was.
  const key = (e) => { if (/^(?:Shift|Control|Alt|Meta|Tab|CapsLock|Dead)$/.test(e.key) || (e.altKey && e.code === "KeyV")) return; if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); me.cancel(); } else if (e.target === q || e.target === document.body) me.now(); };
  // Nobody's listening once you've left the tab, or gone on to something else on the page.
  const away = () => document.hidden && me.now(), out = (e) => e.target.closest?.("#p-search") || me.done();
  document.addEventListener("keydown", key, true); document.addEventListener("pointerdown", out, true); document.addEventListener("visibilitychange", away);
  const ear = listen({ continuous: true, on: {
    ready: () => { light.mood("listen"); pop.tell("I'm listening", 2200); },
    text: (done, soon) => { if (over) return; text = (done + soon).trim(); if (before && !/[.!?]\s*$/.test(before)) text = text.replace(/^([A-Z])(?=[a-z])/, (c) => c.toLowerCase()); pop.say(text); },
    level: light.hear, end: land,
  } });
  pop.tell("Allow the microphone to start", 1500);
}

/* ── Voice mode ── */
export function voiceMode() {
  if (now?.mode) return now.cancel(); now?.now(); warm();
  // #store
  //| const TRY = ["open GitHub", "best pizza near me", "what's 18 percent of 64", "add milk to my to-do list"];
  // #full
  const TRY = [own ? "why is the sky blue" : `ask ${state.aiProvider === "device" ? "this device" : src.label("ai", state.aiProvider)} how tides work`, "search YouTube for lofi beats", "what's 18 percent of 64", state.pieces.some((x) => x.t === "clock" && x.on !== false) ? "make the clock bigger" : "add the clock"];
  // #end
  const talk = document.createElement("section"); talk.className = "talk"; talk.setAttribute("aria-label", "Voice mode"); talk.innerHTML = `<p class="heard" aria-live="polite"></p><div class="below" aria-live="polite"></div>`; const heard = talk.firstChild, below = talk.lastChild;
  let ear = null, timer = 0, plan = null, waiting = null, chatting = false, over = false, last = "", mouth = null, hush = () => {}; const map = names(), q = $("q");
  /* Out loud, if there's a natural voice. Answers at once if there isn't. */
  const mute = () => { mouth?.stop(); mouth = null; }, voice = async (then) => { if (!state.voiceTalk) return null; const { speaker } = await later("aloud"); if (over) return null; mute(); const s = await speaker({ hear: light.hear, began: () => mouth === s && light.mood("talk"), ended: () => { if (over || mouth !== s) return; mouth = null; light.mood("rest"); then?.(); }, failed: (e) => { if (mouth !== s) return; mouth = null; light.mood("rest"); toast(e?.kind ? e.message : "Couldn't read that out loud.", 6000); } }).catch(() => null); if (over) { s?.stop(); return null; } return (mouth = s); };
  const speak = async (t) => (await voice())?.say(t), stopAll = () => { hush(); mute(); };
  const close = () => { if (over) return; over = true; now = null; clearTimeout(timer); ear?.cancel(); stopAll(); document.removeEventListener("keydown", key, true); document.removeEventListener("visibilitychange", away); light.leave(); unhost(); if (!elOf("search").hidden) focusQuietly(q);
    // #full
    if (state.voiceAI !== "none" || state.voiceTalk) later("ai").then((a) => a.hangUp());
    // #end
  }, away = () => document.hidden && close();
  const go = async () => { clearTimeout(timer); const p = plan; if (!p) return; close(); await act(p); };
  const key = (e) => { if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); close(); } else if (e.key === "Enter" && e.target.tagName !== "BUTTON") { e.preventDefault(); e.stopPropagation(); plan ? go() : last ? ear?.stop() : 0; } else if (e.target === q && e.key.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey) close(); }; // typing means you'd rather type
  document.addEventListener("keydown", key, true); document.addEventListener("visibilitychange", away); now = { mode: true, done: close, now: close, cancel: close };
  host(talk, close); const light = ears(() => (light.el.classList.contains("again") ? (stopAll(), hear(chatting)) : last ? ear?.stop() : close()), close); focusQuietly(q);

  /* What's under your words. The old goes as the new comes. */
  const put = (html) => { const old = below.querySelector(":scope > :not(.old)"), n = document.createElement("div"); n.innerHTML = html; if (old) { old.classList.add("old"); old.inert = true; setTimeout(() => old.remove(), 180); } if (html) below.append(n); return n; };
  const tries = () => put(`<div class="pills">${TRY.slice(0, $("bubble").offsetWidth < 480 ? 3 : 4).map((t) => `<button type="button" class="pill">${esc(t)}</button>`).join("")}</div>`).addEventListener("click", (e) => { const b = e.target.closest(".pill"); if (b) { ear?.cancel(); last = b.textContent; heard.textContent = ""; say(heard, last); settle(last); } });
  const rest = (mood = "rest") => { light.mood(mood); light.again(true, "Say something else"); };
  const settle = async (words, told = false) => { // told: by your own AI, so it doesn't go back there
    let p = understand(waiting ? `ask ${waiting.label} ${words}` : words, map); waiting = null;
    if (p.do === "cancel") return close(); if (p.do === "nothing") return nothing();
    // #full
    // What isn't a command or a search is a question, and your own AI takes it. Without one, a conversation with this device goes on.
    await owning; if (over) return; const plainly = p.do === "web" && !p.vertical && !p.key && !/^(?:please )?(?:search|google|look (?:up|for)|find|browse|shop|buy|open|go to|launch|visit|take me to)\b/i.test(words);
    if (told) { if (p.do === "ai" && p.key === "device") return chat(p.q); } else if (own && ((plainly && (chatting || !LIVE.test(words))) || (p.do === "ai" && (p.any || p.key === SITE[own.who])))) return mine(p.do === "ai" ? p.q : words);
    else { if (chatting && plainly) p = { do: "ai", key: "device", q: words }; if (p.do === "ai" && p.key === "device") return chat(p.q); }
    // #end
    if (p.do === "weather") { if (!latest) { light.mood("think"); await refreshWeather({ asked: true }); if (over) return; } const d = latest, s = d && sky(d.current.weather_code, d.current.is_day); p = { do: "tell", answer: d ? `${Math.round(d.current.temperature_2m)}° and ${s.text.toLowerCase()}` : "The weather isn't available right now.", aloud: d && `It's ${Math.round(d.current.temperature_2m)} degrees and ${s.text.toLowerCase()}${place().name && !place().live ? " in " + place().name.split(",")[0] : ""}. High of ${Math.round(d.daily.temperature_2m_max[0])}, low of ${Math.round(d.daily.temperature_2m_min[0])}.` }; }
    if (p.do === "more") { waiting = { label: src.label("ai", p.key) }; return hear(true, p.say); }
    rest(); if (p.do === "tell") { put(`<b class="tell">${esc(p.answer)}</b>`); return speak(p.aloud || p.answer); }
    plan = p; const n = put(`<div class="will"><span>${esc(p.say || "")}</span><button type="button" class="btn main${state.voiceSend ? " soon" : ""}">Go</button></div>`); n.querySelector("button").onclick = go;
    if (state.voiceSend) timer = setTimeout(go, 1100);   // long enough to read it and say no
  };
  // #full
  /* An answer right here, out loud if there's a voice, and then it's your turn again. */
  const yours = () => !over && light.el.classList.contains("again") && hear(true), box = () => put(`<div class="reply"></div>`).firstChild;
  async function chat(question) { // the model on this device
    chatting = true; rest("think"); const b = box(), a = await later("assistant"); if (over) return; hush = a.hush;
    await a.ask(question, b, { onDone: async (t, stopped) => { if (over || !light.el.classList.contains("again")) return; light.mood("rest"); if (!stopped && t) (await voice(yours))?.say(t); } });
  }
  const said = []; let asked = null; // the conversation with your own AI: [{ me: true, text }, { text }, …], and the question it's on
  async function mine(question) {
    chatting = true; const { who } = own, turn = (asked = { me: true, text: question }); rest("think"); const b = box(), [a, ai] = await Promise.all([later("assistant"), later("ai")]); if (over || asked !== turn) return;
    hush = a.hush; const s = await voice(yours); if (over || asked !== turn) return void (mouth === s ? mute() : s?.stop()); said.push(turn);
    const itself = s?.who === "openai" && who === "openai"; let had = 0, todo = null; // OpenAI's answer comes as a voice, with its words. For the others, the words come first
    await a.reply(b, async ({ signal, show }) => (todo = await ai.ask({ who, talk: said, aloud: !!s, voice: itself ? s.voice : null, signal, sound: s?.sound, show: (t) => { show(t); if (!itself) s?.add(t.slice(had)); had = t.length; if (!s) light.mood("rest"); } })) === null, {
      row: [[`${ICON.search}Search the web`, "", () => { close(); act({ do: "web", q: question }); }], ...(s ? [[ICON.sound, "Stop reading out loud", (x) => { mute(); light.mood("rest"); state.voiceTalk = !state.voiceTalk; save(); x.innerHTML = state.voiceTalk ? ICON.sound : ICON.mute; x.title = state.voiceTalk ? "Stop reading out loud" : "Read out loud again"; x.setAttribute("aria-label", x.title); }]] : [])],
      failed: (e) => { if (said.at(-1) === turn) said.pop(); return [e.message, ["key", "credit", "model"].includes(e.kind) ? ["Open settings", "", async () => { close(); (await use("settings")).openSettings("voice"); }] : [`${ICON.search}Search the web`, "", () => { close(); act({ do: "web", q: question }); }]]; },
      onDone: (t, stopped, e) => { if ((stopped || e || todo) && said.at(-1) === turn) said.pop(); if (over || asked !== turn) return; if (todo) { mute(); return settle(todo, true); } if (stopped || e) mute(); else s?.end(); if (!s || stopped || e) light.mood("rest"); },
    });
  }
  // #end
  const nothing = () => { rest(); heard.textContent = "I didn't catch that"; tries(); };
  function hear(keep, ask) {
    // #full
    asked = null;
    // #end
    ear?.cancel(); stopAll(); clearTimeout(timer); plan = null; last = ""; light.again(false); light.mood("wait"); heard.textContent = ask || (chatting ? "Go on" : "What can I do?"); if (!keep) tries(); else if (ask) put("");
    const mine = (ear = listen({ continuous: false, on: { ready: () => light.mood("listen"), level: light.hear, text: (d, s) => { const t = (d + s).trim(); if (!t || ear !== mine) return; if (!last) { heard.textContent = ""; put(""); } last = t; say(heard, t); }, end: (e) => { if (over || ear !== mine) return; if (e) { close(); return explain(e); } last ? settle(last) : nothing(); } } }));
  }
  hear();
}

async function act(p) {
  const o = { newTab: state.newTab };
  // #store
  //| if (p.do === "web") lookUp(p.q, o);
  // #full
  if (p.do === "web") open(src.webURL(p.q, { ...(p.key ? { engine: p.key } : {}), ...(p.vertical ? { vertical: p.vertical } : {}) }), o);
  else if (p.do === "ai") askAI(p.q, { keys: [p.key], ...o });
  else if (p.do === "shop") open(src.shopURL(p.q, p.key), o);
  else if (p.do === "url") open(src.siteURL(p.tpl, p.q), o);
  // #end
  else if (p.do === "open") open(/^https?:/i.test(p.url) ? p.url : "https://" + p.url, o);
  else if (p.do === "settings") (await use("settings")).openSettings();
  else if (p.do === "notes") (await use("notes")).toggleNotes();
  else if (p.do === "arrange") (await use("arrange")).arrange();
  else if (p.do === "forecast") openWeather();
  else if (p.do === "look") { const { LOOKS } = await import("./layouts.js"), l = LOOKS.find((x) => x.name === p.name); if (l) { const { name, ...set } = l; keep(`the look “${name}”`); Object.assign(state, set); save(); await refresh({ picture: false }); } }
  else if (p.do === "layout") { const { READY } = await import("./layouts.js"), l = [...READY, ...state.layouts].find((x) => x.name === p.name); if (l) (await use("arrange")).putOn(l); }
  else if (p.do === "size") { const w = state.pieces.find((x) => x.t === p.t && x.on !== false); w ? (await use("arrange")).resize(w.id, p.by) : toast("It's not on the page."); }
  else if (p.do === "piece") { const a = await use("arrange"), have = state.pieces.filter((x) => x.t === p.t), up = have.find((x) => x.on !== false); if (!p.on) up ? a.hide(up.id, { quiet: true }) : toast("It's not on the page."); else if (!up) have[0] ? a.show(have[0].id) : a.bring(p.t); else toast("It's already on the page."); }
  else if (p.do === "theme") { Object.assign(state, { theme: p.key, wall: "none", rotate: "off" }); save(); refresh(); }
  else if (p.do === "wallpaper") { const { walls } = await import("./store.js"), ids = [...new Set([...look.BUILT_IN.map(([id]) => id), ...(await walls.all()).map((w) => w.id).filter((w) => w.startsWith("pic:"))])]; state.wall = ids[(ids.indexOf(state.wall) + 1) % ids.length]; localStorage.removeItem("hzWall"); save(); look.showWall(state.wall); }
  else if (p.do === "note" || p.do === "todo") { (await use("notes")).book[p.do](p.text); toast(p.do === "note" ? "Added to your notes." : "Added to your to-do list."); }
}
