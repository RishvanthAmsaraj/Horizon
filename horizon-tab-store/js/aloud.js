/* ════════════════════════════════════════════════════════════════
   Reading out loud, but only in a voice that sounds like a person.

   Most browsers come with a robot. Horizon would rather say nothing, and shows
   its answers instead. A natural voice can come from
     the browser    Edge has good ones, and a Mac may have a Premium one
     your own AI    Gemini's or OpenAI's, if you've added a key (js/ai.js)
     Chrome         it has natural ones for its Reading mode, and lends them out
                    once you've had that open, until you quit it
   ════════════════════════════════════════════════════════════════ */
import { state } from "./store.js";
import { note } from "./util.js";

const FIRST = /\b(?:Ava|Emma|Andrew|Brian|Aria|Jenny)/; // Edge has dozens, and these are the best at talking
const REAL = /\b(?:natural|neural|premium|siri)\b/i, base = (l) => String(l || "").toLowerCase().split(/[-_]/)[0];
export const lang = () => (state.voiceLang === "auto" ? navigator.language || "en-US" : state.voiceLang);
/* "Microsoft Ava Online (Natural) - English (United States)" is just Ava. */
const short = (n) => n.replace(/^(?:Microsoft|Google|Apple)\s+/i, "").replace(/\s*\bOnline\b/gi, "").replace(/\s*Multilingual/i, ", any language").replace(/\s*\((?:Natural|Premium|Enhanced)\)/i, "").replace(/\s+-\s+.*$/, "").trim() || n;
/* What this browser has in your language. Its list may take a moment to arrive, but that's only waited for once. */
let arrived = null;
async function browsers() {
  const S = globalThis.speechSynthesis, out = [], mine = (v) => base(v.lang) === base(lang()), same = (l) => l?.replace("_", "-").toLowerCase() === lang().toLowerCase(); let all = S?.getVoices() || [];
  if (S && !all.length) { await (arrived ??= new Promise((ok) => { S.addEventListener?.("voiceschanged", ok, { once: true }); setTimeout(ok, 700); })); all = S.getVoices(); }
  for (const v of all) if (REAL.test(v.name) && mine(v)) out.push({ id: "here:" + v.name, name: short(v.name), near: same(v.lang), voice: v });
  return out.sort((a, b) => b.near - a.near || FIRST.test(b.name) - FIRST.test(a.name));
}
/* Every natural voice there is right now: [{ id, name, who }], best first. */
export async function voices() {
  const here = await browsers();
  return here;
}
/* The one that speaks: the one you picked, or else the best there is. Nothing if there's none. */
export async function voiceNow() { const all = await voices(); return all.find((v) => v.id === state.voiceAs) || all[0] || null; }

/* Words the way they're said: without the formatting. */
export const plain = (t) => t.replace(/```[\s\S]*?(?:```|$)/g, " The code is on the screen. ").replace(/!?\[([^\]]*)\]\([^)]*\)/g, "$1").replace(/https?:\/\/(?:www\.)?([^\s/]+)\S*/g, "$1").replace(/^\s*(?:#{1,6}|[-*•]|\d+[.)])\s+/gm, "").replace(/[*_`]/g, "").replace(/[ \t]*\n+[ \t]*/g, "\n").trim();
/* An answer that's still being written, cut where a person would breathe: the
   first sentence as soon as it's there, and after that a few at a time. */
function breaths(say) {
  let rest = "", some = false; const END = /[.!?…]+["'”’)\]]*(?=\s|$)|[。！？]+|\n/g, NOT = /(?:\b(?:Mr|Mrs|Ms|Dr|Prof|St|vs|etc|e\.g|i\.e|No|approx|Jan|Feb|Mar|Apr|Aug|Sept?|Oct|Nov|Dec)|\b[A-Z])\.$/;
  const cut = (all) => { for (;;) { let to = 0, m; END.lastIndex = 0; while ((m = END.exec(rest))) { const at = m.index + m[0].length; if (!all && at >= rest.length) break; if (NOT.test(rest.slice(0, at))) continue; if (at > 320 && to) break; to = at; if (!some && to >= 12) break; if (to >= 160) break; } if (all && !to) to = rest.length; if (!to || (!all && to < (some ? 90 : 12))) return; const part = rest.slice(0, to).replace(/\s+/g, " ").trim(); rest = rest.slice(to); if (part) { some = true; say(part); } if (!rest.trim()) return; } };
  return { add(t) { rest += t; cut(false); }, end() { cut(true); } };
}

/* How loud something is, and how that's shared between the low, middle and high of a voice. */
export function meter(ctx, from, hear, { gain = 7.5 } = {}) {
  const an = ctx.createAnalyser(); an.fftSize = 1024; an.smoothingTimeConstant = 0.55; from.connect(an); const buf = new Float32Array(1024), spec = new Uint8Array(an.frequencyBinCount), hz = ctx.sampleRate / 1024; let raf = 0;
  const band = (a, b) => { let s = 0, n = 0; for (let i = Math.max(1, Math.round(a / hz)); i <= b / hz; i++, n++) s += spec[i]; return Math.min(1, (s / (n || 1) / 255) * 1.7) ** 1.5; };
  const tick = () => { an.getFloatTimeDomainData(buf); an.getByteFrequencyData(spec); let s = 0; for (const x of buf) s += x * x; const v = Math.min(1, Math.max(0, Math.sqrt(s / 1024) - 0.004) * gain), k = 0.25 + 0.75 * v; hear(v, [band(80, 320) * k, band(320, 1400) * k, band(1400, 5200) * k]); raf = requestAnimationFrame(tick); }; tick(); return () => cancelAnimationFrame(raf);
}


/* Something to say, which may still be on its way: add(text) as it comes, then
   end(). Or say(text), if it's all there. began() is called with the first
   sound, ended() when it has all been said. Nothing at all if there's no natural
   voice, or you've turned it off. */
export async function speaker({ hear, began, ended, failed } = {}) {
  if (!state.voiceTalk) return null; const v = await voiceNow().catch((e) => (note("voice", e), null)); if (!v) return null; let over = false, line = Promise.resolve(); const no = new AbortController(), S = globalThis.speechSynthesis;
  const finish = () => { if (over) return; over = true; hear?.(0); ended?.(); }, wrong = (e) => { if (over || e?.name === "AbortError") return; note("voice", e?.message || e); failed?.(e); finish(); };
  /* The browser's own. There's no sound to look at, so the wave goes by its words. */
  let quiet = () => S.cancel();
  let first = true; const beat = () => { if (over) return; if (first) { first = false; began?.(); } hear?.(0.45 + Math.random() * 0.3); setTimeout(() => over || hear?.(0.12), 110); };
  const one = (t) => new Promise((ok, no2) => {
    const u = new SpeechSynthesisUtterance(t); u.voice = v.voice; u.lang = v.voice.lang; u.onstart = u.onboundary = beat; u.onend = () => ok(); u.onerror = (e) => (/interrupted|canceled/.test(e.error) ? ok() : no2(new Error(e.error))); S.speak(u); setTimeout(() => (S.speaking || S.pending ? 0 : ok()), 4000 + t.length * 120); // some browsers forget to say they're done
  });
  const cut = breaths((x) => { const t = plain(x); if (t) line = line.then(() => (over ? null : one(t))); line.catch(() => {}); });
  return { add: cut.add, end() { cut.end(); line.then(finish, wrong); }, say(t) { cut.add(plain(t)); this.end(); }, stop() { if (over) return; over = true; hear?.(0); quiet(); } };
}
