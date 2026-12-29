/* Made by tools/editions.mjs from horizon-tab/js/sources.js. Edit that one.
   In this edition every tile is an ordinary link to a site's front page.
   Searches always go to your browser's own search engine. */
import { state } from "./store.js";
import { esc } from "./util.js";

const TABLES = {
  web: {
    google: { label: "Google", home: "https://www.google.com/" },
    duckduckgo: { label: "DuckDuckGo", home: "https://duckduckgo.com/" },
    brave: { label: "Brave", home: "https://search.brave.com/" },
    bing: { label: "Bing", home: "https://www.bing.com/" },
    startpage: { label: "Startpage", home: "https://www.startpage.com/" },
    kagi: { label: "Kagi", home: "https://kagi.com/" },
    qwant: { label: "Qwant", home: "https://www.qwant.com/" },
    ecosia: { label: "Ecosia", home: "https://www.ecosia.org/", mark: "E", color: "#2B7A4B" },
    searxng: { label: "SearXNG", home: "https://searx.be/" },
  },
  ai: {
    perplexity: { label: "Perplexity", home: "https://www.perplexity.ai/" },
    chatgpt: { label: "ChatGPT", home: "https://chatgpt.com/" },
    claude: { label: "Claude", home: "https://claude.ai/" },
    gemini: { label: "Gemini", home: "https://gemini.google.com/app" },
    grok: { label: "Grok", home: "https://grok.com/" },
    googleai: { label: "Google AI", home: "https://www.google.com/ai", logo: "google" },
    copilot: { label: "Copilot", home: "https://copilot.microsoft.com/", mark: "C", color: "#2466D1" },
    deepseek: { label: "DeepSeek", home: "https://chat.deepseek.com/" },
    mistral: { label: "Mistral", home: "https://chat.mistral.ai/", mark: "M", color: "#D9480F" },
    duckai: { label: "Duck.ai", home: "https://duck.ai/", logo: "duckduckgo" },
  },
  shop: {
    amazon: { label: "Amazon", home: "https://www.amazon.com/", mark: "a", color: "#C45500" },
    ebay: { label: "eBay", home: "https://www.ebay.com/", mark: "e", color: "#D32B30" },
    walmart: { label: "Walmart", home: "https://www.walmart.com/", mark: "W", color: "#0071DC" },
    target: { label: "Target", home: "https://www.target.com/", mark: "T", color: "#CC0000" },
    bestbuy: { label: "Best Buy", home: "https://www.bestbuy.com/", mark: "B", color: "#0046BE" },
    costco: { label: "Costco", home: "https://www.costco.com/", mark: "C", color: "#D0202A" },
    homedepot: { label: "Home Depot", home: "https://www.homedepot.com/", mark: "H", color: "#D45300" },
    lowes: { label: "Lowe's", home: "https://www.lowes.com/", mark: "L", color: "#004990" },
    etsy: { label: "Etsy", home: "https://www.etsy.com/", mark: "E", color: "#D5490F" },
    newegg: { label: "Newegg", home: "https://www.newegg.com/", mark: "N", color: "#0070CD" },
    bhphoto: { label: "B&H", home: "https://www.bhphotovideo.com/", mark: "B", color: "#0A2240" },
    ikea: { label: "IKEA", home: "https://www.ikea.com/", mark: "I", color: "#0058A3" },
    wayfair: { label: "Wayfair", home: "https://www.wayfair.com/", mark: "W", color: "#7F187F" },
    aliexpress: { label: "AliExpress", home: "https://www.aliexpress.com/", mark: "A", color: "#D62A04" },
  },
};
export const KINDS = { web: "Web", ai: "AI chat", shop: "Shop" };
const HIDDEN = { web: "hiddenWeb", ai: "hiddenAI", shop: "hiddenShop" };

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
};

export const source = (kind, key) => { const s = TABLES[kind][key]; return s ? { ...s, url: s.home } : null; };
export const label = (kind, key) => TABLES[kind][key]?.label || "Search";
export function icon(kind, key) {
  const s = TABLES[kind][key] || {};
  return LOGOS[s.logo || key] || tile((s.mark || s.label || "?").charAt(0).toUpperCase(), s.color || "#4A5160");
}
export function list(kind, { all = false } = {}) {
  const hide = new Set(state[HIDDEN[kind]] || []);
  return Object.entries(TABLES[kind]).filter(([k]) => all || !hide.has(k)).map(([key, s]) => ({ key, label: s.label, home: s.home, hidden: hide.has(key) }));
}
export function toggleHidden(kind, key) { const a = state[HIDDEN[kind]], i = a.indexOf(key); if (i >= 0) a.splice(i, 1); else a.push(key); }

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
