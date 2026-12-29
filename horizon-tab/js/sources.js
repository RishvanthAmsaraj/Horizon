/* ════════════════════════════════════════════════════════════════
   Where a search can go: engines, AI chats, stores and !shortcuts.

   Plain tables on purpose. Adding an engine, chat or store is one
   entry here and nothing else: the drawer, settings, shortcuts and
   voice commands all read from these tables.
   ════════════════════════════════════════════════════════════════ */
import { state } from "./store.js";
import { esc } from "./util.js";

/* ── Search engines ───────────────────────────────────────────────
   url / article / images / video : %s is the encoded query
   month : URL parameter for "past month" (null = engine has none)
   noAI  : how to get results without an AI answer on top
           { param } added to the URL
           { op }    added to the query text
           null      the engine doesn't put one there by default

   The noAI values were re-checked in December 2026. The previous
   ones did nothing on DuckDuckGo (ia=web) and Brave (source=web), and
   on Bing they switched on strict SafeSearch instead. */
export const WEB = {
  google: {
    label: "Google", url: "https://www.google.com/search?q=%s",
    article: "https://www.google.com/search?q=%s&tbm=nws", images: "https://www.google.com/search?q=%s&tbm=isch", video: "https://www.google.com/search?q=%s&tbm=vid",
    month: "&tbs=qdr:m", noAI: { param: "&udm=14" },
  },
  duckduckgo: {
    label: "DuckDuckGo", url: "https://duckduckgo.com/?q=%s",
    article: "https://duckduckgo.com/?q=%s&iar=news&ia=news", images: "https://duckduckgo.com/?q=%s&iax=images&ia=images", video: "https://duckduckgo.com/?q=%s&iax=videos&ia=videos",
    month: "&df=m", noAI: { param: "&assist=false&kbe=0&kbg=-1" },
  },
  brave: {
    label: "Brave", url: "https://search.brave.com/search?q=%s",
    article: "https://search.brave.com/news?q=%s", images: "https://search.brave.com/images?q=%s", video: "https://search.brave.com/videos?q=%s",
    month: "&tf=pm", noAI: { param: "&summary=0" },
  },
  bing: {
    label: "Bing", url: "https://www.bing.com/search?q=%s",
    article: "https://www.bing.com/news/search?q=%s", images: "https://www.bing.com/images/search?q=%s", video: "https://www.bing.com/videos/search?q=%s",
    month: "&filters=ex1%3A%22ez3%22", noAI: { op: " -ai" },
  },
  startpage: {
    label: "Startpage", url: "https://www.startpage.com/do/dsearch?query=%s",
    article: "https://www.startpage.com/sp/search?query=%s&cat=news", images: "https://www.startpage.com/sp/search?query=%s&cat=images", video: "https://www.startpage.com/sp/search?query=%s&cat=video",
    month: "&with_date=m", noAI: null,
  },
  kagi: {
    label: "Kagi", url: "https://kagi.com/search?q=%s",
    article: "https://kagi.com/news?q=%s", images: "https://kagi.com/images?q=%s", video: "https://kagi.com/videos?q=%s",
    month: null, noAI: null,
  },
  qwant: {
    label: "Qwant", url: "https://www.qwant.com/?q=%s",
    article: "https://www.qwant.com/?q=%s&t=news", images: "https://www.qwant.com/?q=%s&t=images", video: "https://www.qwant.com/?q=%s&t=videos",
    month: "&freshness=month", noAI: null,
  },
  ecosia: {
    label: "Ecosia", url: "https://www.ecosia.org/search?q=%s", mark: "E", color: "#2B7A4B",
    article: "https://www.ecosia.org/news?q=%s", images: "https://www.ecosia.org/images?q=%s", video: "https://www.ecosia.org/videos?q=%s",
    month: null, noAI: null,
  },
  searxng: {
    label: "SearXNG", url: "https://searx.be/search?q=%s",
    article: "https://searx.be/search?q=%s&categories=news", images: "https://searx.be/search?q=%s&categories=images", video: "https://searx.be/search?q=%s&categories=videos",
    month: "&time_range=month", noAI: null,
  },
};

/* ── AI chats ─────────────────────────────────────────────────────
   mode is what actually happens when the page opens:
     run    the question is sent for you
     fill   the question is waiting in the box; you press Enter
     paste  the site ignores links, so Horizon copies the question for
            you to paste, or types it in if "Fill it in for me" is on
   Checked against published tests from November 2026. None of these
   links are officially documented except Claude's desktop one, so a
   site can change its mind at any time. */
export const AI = {
  perplexity: { label: "Perplexity", url: "https://www.perplexity.ai/search?q=%s", origin: "https://www.perplexity.ai/*", mode: "run" },
  chatgpt: { label: "ChatGPT", url: "https://chatgpt.com/?q=%s", origin: "https://chatgpt.com/*", mode: "fill", web: "&hints=search" },
  claude: { label: "Claude", url: "https://claude.ai/new?q=%s", origin: "https://claude.ai/*", mode: "fill" },
  gemini: { label: "Gemini", url: "https://gemini.google.com/app", origin: "https://gemini.google.com/*", mode: "paste" },
  grok: { label: "Grok", url: "https://grok.com/?q=%s", origin: "https://grok.com/*", mode: "fill" },
  googleai: { label: "Google AI", url: "https://www.google.com/search?udm=50&q=%s", mode: "run", logo: "google" },
  copilot: { label: "Copilot", url: "https://copilot.microsoft.com/", origin: "https://copilot.microsoft.com/*", mode: "paste", mark: "C", color: "#2466D1" },
  deepseek: { label: "DeepSeek", url: "https://chat.deepseek.com/", origin: "https://chat.deepseek.com/*", mode: "paste" },
  mistral: { label: "Mistral", url: "https://chat.mistral.ai/chat?q=%s", origin: "https://chat.mistral.ai/*", mode: "run", mark: "M", color: "#D9480F" },
  duckai: { label: "Duck.ai", url: "https://duckduckgo.com/?q=%s&ia=chat", mode: "fill", logo: "duckduckgo" },
};

/* Ways to phrase a question before it's sent. */
export const STYLES = {
  plain: { label: "As typed", tpl: "%s" },
  simple: { label: "Explain simply", tpl: "Explain this in simple terms, as if I'm new to it:\n\n%s" },
  brief: { label: "Short answer", tpl: "Answer in three sentences or fewer:\n\n%s" },
  steps: { label: "Step by step", tpl: "Walk me through this step by step:\n\n%s" },
  compare: { label: "Pros and cons", tpl: "Give me the main pros and cons, then a recommendation:\n\n%s" },
  polish: { label: "Fix my writing", tpl: "Fix the grammar and clarity of this text. Keep my voice, and list what you changed:\n\n%s" },
  code: { label: "Write code", tpl: "Write clean, working code for this, with a short explanation:\n\n%s" },
};

/* ── Stores ───────────────────────────────────────────────────────
   Letter tiles, deliberately not imitation brand logos. */
export const SHOP = {
  amazon: { label: "Amazon", url: "https://www.amazon.com/s?k=%s", mark: "a", color: "#C45500" },
  ebay: { label: "eBay", url: "https://www.ebay.com/sch/i.html?_nkw=%s", mark: "e", color: "#D32B30" },
  walmart: { label: "Walmart", url: "https://www.walmart.com/search?q=%s", mark: "W", color: "#0071DC" },
  target: { label: "Target", url: "https://www.target.com/s?searchTerm=%s", mark: "T", color: "#CC0000" },
  bestbuy: { label: "Best Buy", url: "https://www.bestbuy.com/site/searchpage.jsp?st=%s", mark: "B", color: "#0046BE" },
  costco: { label: "Costco", url: "https://www.costco.com/CatalogSearch?keyword=%s", mark: "C", color: "#D0202A" },
  homedepot: { label: "Home Depot", url: "https://www.homedepot.com/s/%s", mark: "H", color: "#D45300" },
  lowes: { label: "Lowe's", url: "https://www.lowes.com/search?searchTerm=%s", mark: "L", color: "#004990" },
  etsy: { label: "Etsy", url: "https://www.etsy.com/search?q=%s", mark: "E", color: "#D5490F" },
  newegg: { label: "Newegg", url: "https://www.newegg.com/p/pl?d=%s", mark: "N", color: "#0070CD" },
  bhphoto: { label: "B&H", url: "https://www.bhphotovideo.com/c/search?q=%s", mark: "B", color: "#0A2240" },
  ikea: { label: "IKEA", url: "https://www.ikea.com/us/en/search/?q=%s", mark: "I", color: "#0058A3" },
  wayfair: { label: "Wayfair", url: "https://www.wayfair.com/keyword.php?keyword=%s", mark: "W", color: "#7F187F" },
  aliexpress: { label: "AliExpress", url: "https://www.aliexpress.com/wholesale?SearchText=%s", mark: "A", color: "#D62A04" },
};

/* ── Filters ──────────────────────────────────────────────────────
   Verticals: pick one. Refiners: pick any, on top of any vertical.
   Text refiners ride along inside the query, so they work on every
   engine; "Past month" is a per-engine URL parameter. */
export const VERTICALS = { all: "All", article: "News", images: "Images", video: "Video" };
export const REFINERS = {
  exact: { label: "Exact", tip: "Match these exact words" },
  reddit: { label: "Reddit", tip: "Only results from Reddit", op: () => " site:reddit.com" },
  academic: { label: "Academic", tip: "Universities, arXiv and JSTOR", op: () => " (site:.edu OR site:arxiv.org OR site:jstor.org)" },
  recent: { label: "Past month", tip: "Only results from the last month" },
  file: { label: "File", tip: "Only this kind of file. Type any ending: pdf, docx, pptx, csv…", op: () => " filetype:" + (state.fileExt || "pdf") },
};
export const REFINER_ORDER = ["exact", "reddit", "academic", "recent", "file"];

/* ── !shortcuts ───────────────────────────────────────────────────
   "!yt kittens" jumps straight to YouTube for that one search. */
export const BANGS = {
  g: "web:google", ddg: "web:duckduckgo", br: "web:brave", bing: "web:bing", kagi: "web:kagi", sp: "web:startpage", qw: "web:qwant", eco: "web:ecosia", sx: "web:searxng",
  p: "ai:perplexity", gpt: "ai:chatgpt", claude: "ai:claude", gem: "ai:gemini", grok: "ai:grok", ai: "ai:googleai", cop: "ai:copilot", ds: "ai:deepseek", mis: "ai:mistral", duck: "ai:duckai",
  a: "shop:amazon", amazon: "shop:amazon", ebay: "shop:ebay", wm: "shop:walmart", tgt: "shop:target", bb: "shop:bestbuy", costco: "shop:costco", hd: "shop:homedepot", lowes: "shop:lowes", etsy: "shop:etsy", newegg: "shop:newegg", bh: "shop:bhphoto", ikea: "shop:ikea", wf: "shop:wayfair", ali: "shop:aliexpress",
  img: "vertical:images", news: "vertical:article", vid: "vertical:video",
  yt: "url:https://www.youtube.com/results?search_query=%s", w: "url:https://en.wikipedia.org/w/index.php?search=%s", r: "url:https://www.reddit.com/search/?q=%s", maps: "url:https://www.google.com/maps/search/%s", gh: "url:https://github.com/search?q=%s", so: "url:https://stackoverflow.com/search?q=%s", mdn: "url:https://developer.mozilla.org/en-US/search?q=%s", npm: "url:https://www.npmjs.com/search?q=%s", imdb: "url:https://www.imdb.com/find/?q=%s", x: "url:https://x.com/search?q=%s", tr: "url:https://translate.google.com/?sl=auto&tl=en&text=%s", def: "url:https://www.merriam-webster.com/dictionary/%s", gs: "url:https://scholar.google.com/scholar?q=%s",
};
const SITE_NAMES = { yt: "YouTube", w: "Wikipedia", r: "Reddit", maps: "Google Maps", gh: "GitHub", so: "Stack Overflow", mdn: "MDN", npm: "npm", imdb: "IMDb", x: "X", tr: "Google Translate", def: "Merriam-Webster", gs: "Google Scholar" };

export function bangLabel(tok) {
  const spec = BANGS[tok]; if (!spec) return "";
  const i = spec.indexOf(":"), kind = spec.slice(0, i), val = spec.slice(i + 1);
  if (kind === "url") return SITE_NAMES[tok] || new URL(val).hostname.replace(/^www\./, "");
  if (kind === "vertical") return VERTICALS[val];
  return { web: WEB, ai: AI, shop: SHOP }[kind][val].label;
}
/* { "Search engines": [["g","Google"], …], … } — generated, so the list in
   settings can never drift from what actually works. */
export function bangGroups() {
  const names = { web: "Search engines", ai: "AI chats", shop: "Stores", vertical: "Filters", url: "Sites" }, out = {}, seen = new Set();
  for (const [tok, spec] of Object.entries(BANGS)) {
    if (seen.has(spec)) continue; seen.add(spec);
    (out[names[spec.slice(0, spec.indexOf(":"))]] ||= []).push([tok, bangLabel(tok)]);
  }
  return out;
}

/* ── Icons ── */
const tile = (mark, color) => `<svg viewBox="0 0 24 24"><rect width="24" height="24" rx="6" fill="${esc(color)}"/><text x="12" y="16.7" text-anchor="middle" font-size="13" font-weight="700" fill="#fff" font-family="system-ui,sans-serif">${esc(mark)}</text></svg>`;
const LOGOS = {
  google: `<svg viewBox="0 0 24 24"><path fill="#4285F4" d="M22.5 12.2c0-.7-.1-1.5-.2-2.2H12v4.2h5.9c-.3 1.4-1.1 2.5-2.3 3.3v2.7h3.7c2.2-2 3.4-5 3.4-8z"/><path fill="#34A853" d="M12 23c2.9 0 5.4-1 7.2-2.6l-3.7-2.7c-1 .7-2.3 1.1-3.5 1.1-2.7 0-5-1.8-5.9-4.3H2.3v2.7C4.1 20.5 7.8 23 12 23z"/><path fill="#FBBC05" d="M6.1 14.5c-.2-.6-.4-1.3-.4-2s.1-1.4.4-2V7.7H2.3C1.5 9.1 1 10.5 1 12s.5 2.9 1.3 4.3l3.8-2.8z"/><path fill="#EA4335" d="M12 5.4c1.6 0 3 .6 4.2 1.6l3.1-3.1C17.4 2.1 14.9 1 12 1 7.8 1 4.1 3.5 2.3 7.7l3.8 2.8c.9-2.5 3.2-4.3 5.9-4.3z"/></svg>`,
  duckduckgo: `<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="10" fill="#DE5833"/><path fill="#FFF" d="M7 10.5c0-.7.6-1.3 1.3-1.3s1.3.6 1.3 1.3v.6c.4-.3.9-.5 1.4-.5h.5c.3 0 .5.2.5.5s-.2.5-.5.5h-.5c-.8 0-1.4.6-1.4 1.4v1.3c0 .9-.5 1.7-1.3 2-.3.1-.6.2-.9.2-.8 0-1.5-.4-1.9-1-.4-.6-.5-1.4-.3-2.1.2-.7.7-1.2 1.4-1.5.1 0 .2-.1.3-.1v-1.3zm9 0c0-.7.6-1.3 1.3-1.3s1.3.6 1.3 1.3v1.3c.1 0 .2.1.3.1.7.3 1.2.8 1.4 1.5.2.7.1 1.5-.3 2.1-.4.6-1.1 1-1.9 1-.3 0-.6-.1-.9-.2-.8-.3-1.3-1.1-1.3-2v-1.3c0-.8-.6-1.4-1.4-1.4h-.5c-.3 0-.5-.2-.5-.5s.2-.5.5-.5h.5c.5 0 1 .2 1.4.5v-.6z"/><path fill="#FFF" d="M9.5 14.5c-.3.3-.6.5-1 .6-.4.1-.8 0-1.1-.3-.3-.3-.4-.7-.3-1.1.1-.4.4-.7.8-.8.4-.1.9 0 1.2.3.3.3.5.7.4 1.3z"/></svg>`,
  brave: `<svg viewBox="0 0 24 24"><path fill="#FB542B" d="M12 1.5L3 5.4v6.5c0 5.6 4 9.7 9 10.6 5-.9 9-5 9-10.6V5.4L12 1.5z"/><path fill="#FFF" d="M12 4.5L6.7 7.1l.9 4.4L12 14l4.4-2.5.9-4.4L12 4.5z"/><path fill="#FB542B" d="M9.2 13l2.8 1.6 2.8-1.6L12 16.2 9.2 13z"/></svg>`,
  bing: `<svg viewBox="0 0 24 24"><path fill="#008373" d="M3 3l9 2.2v15.6L3 18.5V3z"/><path fill="#0066CC" d="M12 5.2l9-2.2v15.6l-9 2.4V5.2z"/><path fill="#FFF" d="M14.5 9.8c1.6-.5 3.2.3 3.6 1.8.4 1.5-.5 3-2.1 3.5l-2.4.7-1.5-1.4 2.4-.6zm-3 4.7l1.5 1.4-1.2.4-1.8-.4 1.5-1.4z" opacity=".95"/></svg>`,
  startpage: `<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="10" fill="#7B68EE"/><circle cx="12" cy="12" r="7" fill="none" stroke="#FFF" stroke-width="1.5"/><circle cx="12" cy="12" r="4.2" fill="#FFF"/><circle cx="12" cy="12" r="2" fill="#7B68EE"/></svg>`,
  kagi: `<svg viewBox="0 0 24 24"><path fill="#FFB300" d="M12 1.5L3 5.4v6.4c0 5.4 4.1 9.4 9 10.2 4.9-.8 9-4.8 9-10.2V5.4L12 1.5z"/><path fill="#FFF" d="M8.5 7h2v4.2L14.5 7h2.5l-4.5 5 4.8 5h-2.6L10.5 12.4V17h-2V7z"/></svg>`,
  qwant: `<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="10" fill="#4CC2FF"/><path fill="#FF596A" d="M12 16.5s-4.5-2.7-4.5-6.2c0-1.8 1.4-3.3 3.2-3.3 1 0 1.9.5 2.3 1.3.4-.8 1.3-1.3 2.3-1.3 1.8 0 3.2 1.5 3.2 3.3 0 3.5-4.5 6.2-4.5 6.2z"/></svg>`,
  searxng: `<svg viewBox="0 0 24 24"><rect x="2" y="4" width="20" height="16" rx="2.5" fill="#3056D3"/><path fill="#FFF" d="M7 8.5h7v1.6H7zm0 3h7v1.6H7zm0 3h4.5v1.6H7z"/><circle cx="17" cy="15" r="2.6" fill="none" stroke="#F3C623" stroke-width="1.6"/><path stroke="#F3C623" stroke-width="1.6" stroke-linecap="round" d="M19 17l2 2"/></svg>`,
  perplexity: `<svg viewBox="0 0 24 24"><rect width="24" height="24" rx="3.5" fill="#1F1F1F"/><path fill="none" stroke="#20808D" stroke-width="2" stroke-linecap="round" d="M5 8l3.5 4-3.5 4M19 8l-3.5 4 3.5 4M9.5 17l5-10"/></svg>`,
  grok: `<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="11" fill="#000"/><path stroke="#FFF" stroke-width="3.2" stroke-linecap="round" d="M16 7.5L8 16.5"/></svg>`,
  gemini: `<svg viewBox="0 0 24 24"><defs><linearGradient id="gG" x1="0" x2="1"><stop offset="0" stop-color="#4796E3"/><stop offset="1" stop-color="#9177C7"/></linearGradient></defs><path fill="url(#gG)" d="M12 2l1.8 8.2L22 12l-8.2 1.8L12 22l-1.8-8.2L2 12l8.2-1.8L12 2z"/></svg>`,
  chatgpt: `<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="11" fill="#10A37F"/><path fill="#FFF" d="M15.4 8.6c.5-1.3.1-2.7-1-3.4-1.1-.8-2.6-.7-3.6.2-1-.9-2.5-1-3.6-.2-1.1.7-1.5 2.1-1 3.4-1.3.5-2 1.7-1.8 3 .2 1.3 1.2 2.3 2.5 2.5.2 1.3 1.2 2.3 2.5 2.5.5 0 1-.1 1.5-.3.5.2 1 .3 1.5.3 1.3-.2 2.3-1.2 2.5-2.5 1.3-.2 2.3-1.2 2.5-2.5.2-1.3-.5-2.5-1.8-3zm-3.4 7c-1.1 0-2-.9-2-2s.9-2 2-2 2 .9 2 2-.9 2-2 2z"/></svg>`,
  claude: `<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="11" fill="#D97757"/><path fill="#FFF" d="M16.4 8.5c-.6-.9-1.6-1.5-2.7-1.5H11c-.4 0-.8.1-1.1.3-.3-.5-.9-.8-1.5-.8-1 0-1.8.8-1.8 1.8 0 .4.1.7.3 1-.6.6-1 1.5-1 2.4 0 1.9 1.5 3.4 3.4 3.4.6 0 1.2-.2 1.7-.5.5.3 1.1.5 1.7.5 1.9 0 3.4-1.5 3.4-3.4 0-1.4-.8-2.5-2-3 .4-.1.6-.4.6-.7 0-.3-.1-.5-.3-.5zm-5.9 5.5c-.7 0-1.3-.6-1.3-1.3 0-.4.2-.7.4-.9.2.1.5.2.8.2.1.3.2.5.4.7-.1.7-.3 1.3-.3 1.3zm3.2-2c-.4 0-.7-.3-.7-.7s.3-.7.7-.7.7.3.7.7-.3.7-.7.7z"/></svg>`,
  deepseek: `<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="11" fill="#4D6BFE"/><path fill="#FFF" d="M12 4a8 8 0 1 0 0 16 8 8 0 0 0 0-16zm-1 4h2v6h-2V8zm0 7h2v2h-2v-2z"/></svg>`,
  device: `<svg viewBox="0 0 24 24"><rect width="24" height="24" rx="6" fill="#5B4BD6"/><path fill="none" stroke="#fff" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" d="M8 8h8v8H8zM10 5v3M14 5v3M10 16v3M14 16v3M5 10h3M5 14h3M16 10h3M16 14h3"/></svg>`,
};

/* ── Lookups that include the user's own additions ── */
const BUILTIN = { web: WEB, ai: AI, shop: SHOP };
const CUSTOM = { web: "customWeb", ai: "customAI", shop: "customShop" };
const HIDDEN = { web: "hiddenWeb", ai: "hiddenAI", shop: "hiddenShop" };
export const ACTIVE = { web: "searchEngine", ai: "aiProvider", shop: "shopSite" };
export const KINDS = { web: "Web", ai: "AI chat", shop: "Shop" };

const DEVICE = { label: "On device", mode: "device" };
export function source(kind, key) {
  if (kind === "ai" && key === "device") return state.onDevice ? DEVICE : null;
  return BUILTIN[kind][key] || (state[CUSTOM[kind]] || []).find((x) => x.id === key) || null;
}
export const label = (kind, key) => source(kind, key)?.label || "Search";
/* The name inside a sentence: "Ask Claude", "Ask the on-device AI". */
export const inWords = (kind, key) => (key === "device" ? "the on-device AI" : label(kind, key));
export function icon(kind, key) {
  const s = source(kind, key) || {};
  if (LOGOS[s.logo || key]) return LOGOS[s.logo || key];
  return tile((s.mark || s.label || "?").charAt(0).toUpperCase(), s.color || "#4A5160");
}
/* every source of a kind, in order; settings show all, the drawer hides some */
export function list(kind, { all = false } = {}) {
  const hide = new Set(state[HIDDEN[kind]] || []);
  const keys = Object.keys(BUILTIN[kind]).concat((state[CUSTOM[kind]] || []).map((x) => x.id));
  if (kind === "ai" && state.onDevice) keys.unshift("device");
  return keys.filter((k) => all || !hide.has(k)).map((k) => ({ key: k, label: label(kind, k), builtin: !!BUILTIN[kind][k], hidden: hide.has(k) }));
}
export const active = (kind) => state[ACTIVE[kind]];
export function toggleHidden(kind, key) {
  const a = state[HIDDEN[kind]], i = a.indexOf(key);
  if (i >= 0) a.splice(i, 1); else a.push(key);
  ensureActive();
}
/* If the current pick was hidden or removed, fall back to the first one left
   so nothing on screen ever points at a source that isn't there. */
export function ensureActive() {
  for (const kind of ["web", "ai", "shop"]) {
    const keys = list(kind).map((e) => e.key);
    if (!keys.includes(state[ACTIVE[kind]])) state[ACTIVE[kind]] = keys[0] || Object.keys(BUILTIN[kind])[0];
  }
}

/* ── Building addresses ── */
const fill = (tpl, q) => tpl.replace("%s", () => encodeURIComponent(q));

export function webURL(q, { engine = state.searchEngine, vertical = state.vertical, refiners = state.refiners, noAI = state.aiFreeOn } = {}) {
  q = q.replace(/\s*\n\s*/g, " ").trim();
  const e = source("web", engine) || WEB.google;
  let text = refiners.includes("exact") && !/^".*"$/.test(q) ? `"${q}"` : q;
  for (const k of refiners) if (REFINERS[k]?.op) text += REFINERS[k].op();
  const special = vertical !== "all" && e[vertical];
  if (noAI && !special && e.noAI?.op) text += e.noAI.op;
  let url = fill(special || e.url, text);
  if (noAI && !special && e.noAI?.param) url += e.noAI.param;
  if (refiners.includes("recent") && e.month) url += e.month;
  return url;
}
export function styled(q, style = state.aiStyle) {
  const s = STYLES[style] || (state.customStyles || []).find((x) => x.id === style);
  return s && s.tpl.includes("%s") ? s.tpl.replace("%s", () => q) : q;
}
/* Returns how to deliver a prompt: a finished link, or a page plus text that
   still has to get into its box. */
export function aiTarget(prompt, key) {
  const p = source("ai", key) || AI.perplexity;
  const home = p.url.includes("%s") ? new URL(p.url.replace("%s", "")).origin + (key === "claude" ? "/new" : "/") : p.url;
  const direct = p.url.includes("%s") ? fill(p.url, prompt) + (p.web && state.aiWeb ? p.web : "") : null;
  // Servers start refusing links somewhere around 8,000 characters.
  const tooLong = !direct || direct.length > 7000;
  return { label: p.label, origin: p.origin || null, mode: p.mode || "fill", url: tooLong ? home : direct, needsText: tooLong };
}
export const shopURL = (q, key = state.shopSite) => fill((source("shop", key) || SHOP.amazon).url, q.replace(/\s*\n\s*/g, " ").trim());

/* "!yt lofi" → { kind:"url", … }. Unknown !words are searched as typed. */
export function parseBang(raw) {
  const m = raw.match(/^!([a-z0-9]+)(?:\s+([\s\S]*))?$/i); if (!m) return null;
  const tok = m[1].toLowerCase(), spec = BANGS[tok]; if (!spec) return null;
  const i = spec.indexOf(":");
  return { tok, kind: spec.slice(0, i), val: spec.slice(i + 1), q: (m[2] || "").trim(), label: bangLabel(tok) };
}
export const siteURL = (tpl, q) => fill(tpl, q);

/* Typed an address? Full links, common domains, localhost and IPs open
   directly. Bare names only count with a real ending, so "node.js" searches
   and "svelte.dev" opens. */
const TLDS = new Set("com net org edu gov mil int io ai co dev app me us uk ca de fr jp cn in au br ru ch nl se no dk fi es it pl eu info biz tv gg sh xyz tech site online store shop blog news wiki to ly fm am so gl cc ws nz ie at be pt cz gr kr mx za ar cl tw hk sg my ph th vn id tr sa ae il pk page cloud design art studio live world today new".split(" "));
export function addressOf(q) {
  if (/\s/.test(q)) return null;
  if (/^https?:\/\//i.test(q)) { try { return new URL(q).href; } catch { return null; } }
  if (/^(?:chrome|edge|brave|about|view-source|chrome-extension):/i.test(q)) return q;
  if (/^localhost(:\d{1,5})?([/?#]|$)/i.test(q)) return "http://" + q;
  if (/^(?:(?:25[0-5]|2[0-4]\d|1?\d?\d)\.){3}(?:25[0-5]|2[0-4]\d|1?\d?\d)(:\d{1,5})?([/?#]\S*)?$/.test(q)) return "http://" + q;
  const m = q.match(/^[\w-]+(\.[\w-]+)*\.([a-z]{2,24})(:\d{1,5})?([/?#]\S*)?$/i);
  if (m && TLDS.has(m[2].toLowerCase())) { try { return new URL("https://" + q).href; } catch { return null; } }
  return null;
}
