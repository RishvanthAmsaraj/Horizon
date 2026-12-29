/* Turns a spoken sentence into something to do. No audio here, just words in
   and a plan out, so it's easy to test and easy to extend. */
import { state } from "./store.js";
import * as src from "./sources.js";
import { quickAnswer } from "./quick.js";

const flat = (s) => s.toLowerCase().replace(/&/g, "and").replace(/[^\p{L}\p{N}]/gu, "");
/* What speech recognition tends to write instead of the real name. */
const MISHEARD = {
  chatgpt: "chatgbt chatgtp chadgpt chatjpt gpt gbt openai", claude: "cloud claud clod clawed klaud quad", gemini: "jiminy geminai googlegemini bard", grok: "grock groc grog croc", perplexity: "perplexityai proplexity", copilot: "microsoftcopilot copilots", deepseek: "deepsea deepseak", mistral: "mistralai lechat mistrial", googleai: "googleaimode aimode", duckai: "duckduckai", device: "chrome mycomputer thiscomputer thisdevice onthisdevice onmycomputer onthiscomputer",
  duckduckgo: "duckduck duckgo ddg", searxng: "searx", startpage: "startpagecom",
  bhphoto: "bandhphoto", homedepot: "thehomedepot", bestbuy: "bestbuys", ebay: "ebays",
};
export function names() {
  const m = new Map(), put = (n, v) => { const k = flat(n); if (k && !m.has(k)) m.set(k, v); };
  for (const kind of ["ai", "web", "shop"]) for (const s of src.list(kind, { all: true })) { const v = { kind, key: s.key, label: s.label }; put(s.label, v); (MISHEARD[s.key] || "").split(" ").forEach((x) => put(x, v)); }
  // #full
  for (const [tok, name] of src.bangGroups().Sites) put(name, { kind: "url", tpl: src.BANGS[tok].slice(4), label: name });
  put("twitter", m.get("x")); put("maps", m.get("googlemaps")); put("translate", m.get("googletranslate")); put("wiki", m.get("wikipedia"));
  // #end
  return m;
}
/* The longest name (up to three words) at the start or end of a phrase. */
function nameAt(words, map, end = false) { for (let n = Math.min(3, words.length); n > 0; n--) { const part = end ? words.slice(-n) : words.slice(0, n), hit = map.get(flat(part.join(""))); if (hit) return { hit, rest: end ? words.slice(0, -n) : words.slice(n) }; } return null; }

const tidy = (s) => s.replace(/^[\s,.:;-]+|[\s,.;-]+$/g, "");
const clean = (w) => tidy(w.join(" ")).replace(/^(?:to|about|for|if|whether|that)\s+(?=\S)/i, (m) => (/^(?:if|whether)/i.test(m) ? m : "")).trim();
const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);

export function understand(heard, map = names()) {
  const said = tidy(heard.trim()), low = said.toLowerCase().replace(/[.?!]+$/, ""), W = said.split(/\s+/); let m;
  if (!said) return { do: "nothing" };
  if (/^(?:cancel|stop|never ?mind|close|go away|forget it)$/.test(low)) return { do: "cancel" };

  // the page itself
  if (/^(?:open |show )?(?:the )?settings$/.test(low)) return { do: "settings", say: "Opening settings" };
  if (/^(?:change|next|new|switch)(?: the| my)? (?:wallpaper|background|picture)$/.test(low)) return { do: "wallpaper", say: "Next wallpaper" };
  if ((m = low.match(/^(?:switch to |use |change to |turn on )(?:the )?(\w+)(?: theme| mode)$/)) && THEME[m[1]]) return { do: "theme", key: THEME[m[1]], say: `Switching to ${cap(m[1])}` };
  if (/^(?:show|open|expand)(?: me| up)? (?:the |my )?(?:weather|forecast)$/.test(low)) return { do: "forecast", say: "Opening the weather" };
  if (/^(?:what(?:'s| is) the |how(?:'s| is) the |tell me the )?(?:weather|forecast)(?: like)?(?: today| outside| right now)?$/.test(low)) return { do: "weather" };
  if (/^what time is it$|^what(?:'s| is) the time$/.test(low)) return { do: "tell", answer: new Date().toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" }) };
  if (/^what(?:'s| is) (?:the date|today'?s date|today)$|^what day is (?:it|today)$/.test(low)) return { do: "tell", answer: new Date().toLocaleDateString(undefined, { weekday: "long", month: "long", day: "numeric" }) };
  if ((m = said.match(/^(?:add|put) (.+?) (?:to|on) (?:my |the )?(?:to-?do|to do|shopping|task)s?(?: list)?$/i) || said.match(/^remind me to (.+)$/i))) return { do: "todo", text: cap(m[1]), say: `Adding “${cap(m[1])}” to your list` };
  if ((m = said.match(/^(?:take a note|make a note|note(?: down)?|write down|add (?:a )?note)[:,]?\s+(?:that |to )?(.+)$/i))) return { do: "note", text: cap(m[1]), say: "Added to your notes" };

  // what's on the page
  if (/^(?:open|show)(?: me)? (?:my |the )?(?:notes?|note ?pad|to-?do(?: list)?|to do list|tasks?)$/.test(low)) return { do: "notes", say: "Opening your notes" };
  if (/^(?:arrange|rearrange|edit|customi[sz]e|change) (?:the |my |this )?(?:page|layout|home ?page|new tab)$|^move things(?: around)?$/.test(low)) return { do: "arrange", say: "Arranging the page" };
  if ((m = low.match(/^(?:switch to|change to|use|go to|show(?: me)?|put on) (?:the |my )?(.+?) layout$/))) { const n = [...LAYOUTS, ...state.layouts.map((l) => l.name)].find((x) => flat(x) === flat(m[1])); if (n) return { do: "layout", name: n, say: `Switching to ${n}` }; }
  if ((m = low.match(/^(?:switch to|change to|use|try|put on) (?:the )?(.+?)(?: look| style)$/))) { const n = LOOKS.find((x) => flat(x) === flat(m[1]) || flat(x) === flat(m[1]) + "s"); if (n) return { do: "look", name: n, say: `Switching to ${n}` }; }
  if ((m = low.match(/^make (?:the |my )?(.+?) (?:a (?:bit|little) |much )?(bigger|larger|smaller)$/)) && PIECE.get(flat(m[1]))) return { do: "size", t: PIECE.get(flat(m[1])), by: m[2] === "smaller" ? 0.84 : 1.2, say: `Making the ${m[1]} ${m[2]}` };
  if ((m = low.match(/^(hide|remove|take away|get rid of|show|add|bring back|put) (?:me )?(?:the |my |a |an )?(.+?)(?: (?:on|to|from|off)(?: of)? the page| back)?$/)) && PIECE.get(flat(m[2]))) { const on = !/^(?:hide|remove|take|get)/.test(m[1]); return { do: "piece", t: PIECE.get(flat(m[2])), on, say: `${on ? "Showing" : "Hiding"} the ${m[2]}` }; }

  // sums and conversions, said the way people say them
  const spoken = low.replace(/^(?:what(?:'s| is)|how much is|calculate|convert)\s+/, "").replace(/\bplus\b/g, "+").replace(/\bminus\b/g, "-").replace(/\b(?:times|multiplied by)\b/g, "*").replace(/\bdivided by\b/g, "/").replace(/\s*percent\b/g, "%").replace(/\bsquared\b/g, "^2").replace(/\bdegrees?\s*/g, "").replace(/\bto the power of\b/g, "^"), ans = quickAnswer(spoken) || quickAnswer(low);
  if (ans) return { do: "tell", answer: ans };

  // #full
  // "ask Claude …", "hey Gemini, …"
  if ((m = low.match(/^(?:(?:hey|ok|okay|hi)[ ,]+|ask |tell |have |use )/))) {
    const f = nameAt(W.slice(m[0].trim().split(/\s+/).length), map);
    if (f?.hit.kind === "ai") { const q = clean(f.rest); return q ? { do: "ai", key: f.hit.key, q, say: `Asking ${src.inWords("ai", f.hit.key)}` } : { do: "more", kind: "ai", key: f.hit.key, say: `What do you want to ask ${f.hit.label}?` }; }
    if (/^ask /.test(low)) { const q = clean(W.slice(1).filter((w, i) => i || !/^(?:the|my|an?|ai)$/i.test(w))); if (q) return { do: "ai", key: state.aiProvider, q, any: true, say: `Asking ${src.inWords("ai", state.aiProvider)}` }; } // any: nobody in particular
  }
  // "images of …", "news about …"
  if ((m = said.match(/^(?:show (?:me )?|find (?:me )?|search (?:for )?|get (?:me )?)?(images?|pictures?|photos?|videos?|news|headlines)\s+(?:of|about|on|for|from)\s+(.+)$/i))) { const v = /^(?:image|picture|photo)/i.test(m[1]) ? "images" : /^video/i.test(m[1]) ? "video" : "article"; return { do: "web", vertical: v, q: m[2], say: `Finding ${{ images: "images of", video: "videos of", article: "news about" }[v]} ${m[2]}` }; }
  // #end
  // "open …"
  if ((m = low.match(/^(?:open|go to|launch|take me to|visit)\s+(?:up\s+)?/))) {
    const rest = said.slice(m[0].length), k = flat(rest), link = state.links.find((l) => flat(l.label) === k) || (k.length > 3 && state.links.find((l) => flat(l.label).startsWith(k)));
    if (link) return { do: "open", url: link.url, say: `Opening ${link.label}` };
    const addr = src.addressOf(rest.toLowerCase().replace(/\s+dot\s+/g, ".").replace(/\s+/g, "")), n = map.get(k);
    if (/\.|\bdot\b/.test(rest) && addr) return { do: "open", url: addr, say: `Opening ${new URL(addr).hostname}` };
    if (n) return { do: "open", url: new URL((n.tpl || src.source(n.kind, n.key)?.url || "https://www.google.com").replace("%s", "")).origin, say: `Opening ${n.label}` };
    return { do: "web", q: rest, say: `Searching for ${rest}` };
  }
  // #store
  //| const m2 = low.match(/^(?:search|look|find|look up|google)(?:\s+(?:up|for|me))*\s+/), what = m2 ? clean(said.slice(m2[0].length).split(/\s+/)) : said;
  //| return { do: "web", q: what, say: `Searching for ${what}` };
  // #full
  // "search Amazon for …", "look up … on YouTube", "YouTube lofi beats"
  const verb = low.match(/^(?:search|look|find|look up|check|browse|shop|buy|google|get)(?:\s+(?:up|on|in|for|me|at))*\s+/), body = verb ? said.slice(verb[0].length).split(/\s+/) : W;
  const go = (hit, q) => (hit.kind === "url" ? { do: "url", tpl: hit.tpl, q, say: `Searching ${hit.label} for ${q}` } : { do: hit.kind, key: hit.key, q, say: `${hit.kind === "ai" ? "Asking" : "Searching"} ${hit.label}${hit.kind === "ai" ? "" : " for " + q}` });
  let f = nameAt(body, map);
  if (f && f.rest.length && (verb || /^(?:youtube|wikipedia|amazon|ebay|etsy|walmart|google|reddit|googlemaps)$/.test(flat(f.hit.label)))) { const q = clean(f.rest); if (q) return go(f.hit, q); }
  f = nameAt(body, map, true);
  if (f && f.rest.length > 1 && /^(?:on|in|with|using|at|from)$/i.test(f.rest.at(-1))) { const q = clean(f.rest.slice(0, -1)); if (q) return go(f.hit, q); }
  if (verb && /^(?:shop|buy)/.test(verb[0])) return { do: "shop", key: state.shopSite, q: clean(body), say: `Searching ${src.label("shop", state.shopSite)} for ${clean(body)}` };
  const q = verb ? clean(body) : said, mode = state.mode;
  if (mode === "ai") return { do: "ai", key: state.aiProvider, q, any: true, say: `Asking ${src.inWords("ai", state.aiProvider)}` };
  if (mode === "shop" && !/^(?:who|what|why|how|when|where|is|are|can|does|do)\b/i.test(q)) return { do: "shop", key: state.shopSite, q, say: `Searching ${src.label("shop", state.shopSite)} for ${q}` };
  return { do: "web", q, say: `Searching ${src.label("web", state.searchEngine)} for ${q}` };
  // #end
}
/* The names in js/layouts.js, and what people call each piece. */
export const LAYOUTS = ["Centered", "Living room", "Just search", "Corner", "Side by side", "Dashboard"];
export const LOOKS = ["Liquid glass", "Frosted", "Outlines", "Horizon 1", "Crystal", "Solid"];
const PIECE = new Map(Object.entries({ clock: "clock time", date: "date", greeting: "greeting", name: "enginename", weather: "weather", forecast: "forecast", search: "searchbox searchbar search", links: "links quicklinks shortcuts", note: "note notes notepad", todo: "todo todos todolist tasks tasklist", calendar: "calendar", world: "worldclock worldclocks cities", countdown: "countdown", timer: "timer focustimer pomodoro", buttons: "buttons" }).flatMap(([t, all]) => all.split(" ").map((n) => [n, t])));
const THEME = { slate: "slate", dark: "slate", midnight: "midnight", black: "midnight", navy: "navy", blue: "navy", forest: "forest", green: "forest", sunset: "sunset", modern: "modern", ivory: "ivory", light: "ivory" };
