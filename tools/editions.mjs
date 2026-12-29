#!/usr/bin/env node
/* ════════════════════════════════════════════════════════════════
   Makes the two Chrome Web Store editions from the full one.

     node tools/editions.mjs          rebuild both, and the zips in dist/
     node tools/editions.mjs --check  only say whether they're up to date

   The full edition (horizon-tab/) has no build step: edit it, press reload.
   This exists because Google's rules don't allow one extension to change both
   the new tab page and the search experience, and keeping three hand-made
   copies in step was how they drifted apart.

     // #full  … // #end     left out of the store edition
     // #store … //| code    only in the store edition

   Written by hand and left alone by this script: each edition's manifest.json,
   README, PRIVACY and icons, plus the detector's options page.
   Needs Node 18 or newer. Nothing to install.
   ════════════════════════════════════════════════════════════════ */
import fs from "node:fs";
import path from "node:path";
import zlib from "node:zlib";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), ".."), FULL = path.join(ROOT, "horizon-tab"), STORE = path.join(ROOT, "horizon-tab-store"), SIGNAL = path.join(ROOT, "horizon-ai-signal");
const CHECK = process.argv.includes("--check"), read = (...p) => fs.readFileSync(path.join(...p)), stale = [];
function put(dir, name, data) {
  const to = path.join(dir, name), old = fs.existsSync(to) ? fs.readFileSync(to) : null; data = Buffer.from(data); if (old?.equals(data)) return;
  stale.push(path.relative(ROOT, to)); if (CHECK) return; fs.mkdirSync(path.dirname(to), { recursive: true }); fs.writeFileSync(to, data);
}
const files = (dir, base = dir) => fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? files(path.join(dir, e.name), base) : [path.relative(base, path.join(dir, e.name)).replaceAll(path.sep, "/")]));

/* ── Horizon Tab, store edition ── */
function forStore(text, name) {
  const out = []; let keep = true;
  for (const line of text.split("\n")) {
    const mark = line.match(/^\s*\/\/ #(full|store|end)\s*$/)?.[1];
    if (mark) { if (mark === "full" && !keep) throw new Error(`${name}: #full inside #full`); keep = mark !== "full"; continue; }
    if (keep) out.push(line.replace(/^(\s*)\/\/\| ?/, "$1"));
  }
  if (!keep) throw new Error(`${name}: a #full with no #end`); return out.join("\n");
}
/* The tables become plain links: each entry keeps its name, icon and front page. */
const FRONT = { googleai: "https://www.google.com/ai", duckai: "https://duck.ai/" }; // where the site root isn't the chat
async function storeSources() {
  const text = read(FULL, "js/sources.js").toString(), stub = (code) => "data:text/javascript," + encodeURIComponent(code);
  const S = await import(stub(text.replace('"./store.js"', JSON.stringify(stub("export const state = {}"))).replace('"./util.js"', JSON.stringify(stub("export const esc = (s) => s")))));
  const front = (k, u) => FRONT[k] || (u.includes("%s") ? new URL(u.replace("%s", "")).origin + "/" : u);
  const row = (k, v) => `    ${k}: { ${Object.entries({ label: v.label, home: front(k, v.url), logo: v.logo, mark: v.mark, color: v.color }).filter(([, x]) => x).map(([n, x]) => `${n}: ${JSON.stringify(x)}`).join(", ")} },`;
  const table = (t) => Object.entries(t).map(([k, v]) => row(k, v)).join("\n");
  const cut = (from, to) => { const i = text.indexOf(from), j = to ? text.indexOf(to, i) : text.length; if (i < 0 || j < 0) throw new Error("js/sources.js changed shape near: " + from); return text.slice(i, j).trim(); };
  return `/* Made by tools/editions.mjs from horizon-tab/js/sources.js. Edit that one.
   In this edition every tile is an ordinary link to a site's front page.
   Searches always go to your browser's own search engine. */
import { state } from "./store.js";
import { esc } from "./util.js";

const TABLES = {
  web: {
${table(S.WEB)}
  },
  ai: {
${table(S.AI)}
  },
  shop: {
${table(S.SHOP)}
  },
};
export const KINDS = { web: "Web", ai: "AI chat", shop: "Shop" };
const HIDDEN = { web: "hiddenWeb", ai: "hiddenAI", shop: "hiddenShop" };

${cut("/* ── Icons ── */", "/* ── Lookups that include").replace(/\n  device: `[^`]*`,/, "")}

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

${cut("/* Typed an address?")}
`;
}
/* Everything on the page itself is shared. What's missing from this list only
   exists in the full edition: AI chats on this device, the checker, permissions. */
const PAGE = ["store", "util", "look", "pieces", "glass", "lens", "fonts", "clock", "letters", "links", "weather", "weather-view", "grow", "zones", "search", "quick", "panel", "controls", "options", "settings", "arrange", "layouts", "places", "cards", "forecast", "notes", "links-edit", "scenes", "rest", "voice", "wave", "aloud", "keys", "intents", "own"];
const SHARED = ["boot.js", "rescue.js", "tab.html", "tab.css", "cards.css", "panels.css", "tab.js", "assets/horizon-sans.woff2", "assets/horizon-sans-LICENSE.txt", "assets/circles.webp", ...files(path.join(FULL, "assets/fonts")).map((f) => "assets/fonts/" + f), ...PAGE.map((n) => `js/${n}.js`)];
for (const f of SHARED) put(STORE, f, /\.js$/.test(f) ? forStore(read(FULL, f).toString(), f) : read(FULL, f));
put(STORE, "js/sources.js", await storeSources());
for (const f of files(path.join(STORE, "js"))) if (f !== "sources.js" && !PAGE.includes(f.replace(/\.js$/, ""))) { stale.push(`horizon-tab-store/js/${f} (gone)`); if (!CHECK) fs.rmSync(path.join(STORE, "js", f)); } // no longer in the full edition either

/* Anything the store edition must never contain. Better to stop here than at review. */
const NEVER = [/=%s/, /hz-handoff|hz-claim|hz-read/, /all_urls/, /udm=|summary=0|assist=false/, /LanguageModel/, /api\.(?:openai|anthropic)\.com|generativelanguage|hzKeys/, /parseBang|bangGroups|BANGS/, /site:reddit|filetype:/, /search\?q=/, /AIScore|aiscan\//, /permissions\.request/];
for (const f of files(STORE).filter((x) => /\.(js|html|json)$/.test(x))) { const t = read(STORE, f).toString(); for (const no of NEVER) { const m = t.match(no); if (m) throw new Error(`Store edition: ${f} contains ${JSON.stringify(m[0].slice(0, 60))}, which isn't allowed there. Wrap it in #full … #end.`); } }

/* ── AI Signal on its own ── the same detector files, no folder */
for (const f of ["score.js", "kit.js", "picture.js", "content.js", "detector.js", "background.js", "badge.css"]) put(SIGNAL, f, read(FULL, "aiscan", f));
for (const f of ["panels.css", "assets/horizon-sans.woff2", "assets/horizon-sans-LICENSE.txt"]) put(SIGNAL, f, read(FULL, f));
put(SIGNAL, "tab.css", read(FULL, "tab.css").toString().replace(/^(?:@font-face \{ font-family: "Hz .*|\/\* These are only fetched from disk.*)\n/gm, "")); // it only needs the one typeface

/* ── Zips ── ready to upload, or to unzip and load */
const crcT = new Uint32Array(256).map((_, i) => { for (let k = 0; k < 8; k++) i = i & 1 ? 0xedb88320 ^ (i >>> 1) : i >>> 1; return i >>> 0; });
const crc = (b) => { let c = ~0; for (const x of b) c = crcT[(c ^ x) & 255] ^ (c >>> 8); return ~c >>> 0; };
function zip(dir, to) {
  const parts = [], index = []; let at = 0; // a fixed date, so the same files always make the same zip
  for (const f of files(dir).filter((x) => !/(^|\/)\./.test(x)).sort()) {
    const data = read(dir, f), small = zlib.deflateRawSync(data, { level: 9 }), use = small.length < data.length ? small : data, name = Buffer.from(f), h = Buffer.alloc(30);
    h.writeUInt32LE(0x04034b50, 0); h.writeUInt16LE(20, 4); h.writeUInt16LE(0x800, 6); h.writeUInt16LE(use === small ? 8 : 0, 8); h.writeUInt16LE(0, 10); h.writeUInt16LE(0x5c21, 12); h.writeUInt32LE(crc(data), 14); h.writeUInt32LE(use.length, 18); h.writeUInt32LE(data.length, 22); h.writeUInt16LE(name.length, 26);
    const c = Buffer.alloc(46); c.writeUInt32LE(0x02014b50, 0); c.writeUInt16LE(20, 4); h.copy(c, 6, 4, 30); c.writeUInt32LE(at, 42); index.push(c, name); parts.push(h, name, use); at += 30 + name.length + use.length;
  }
  const dirB = Buffer.concat(index), end = Buffer.alloc(22); end.writeUInt32LE(0x06054b50, 0); end.writeUInt16LE(index.length / 2, 8); end.writeUInt16LE(index.length / 2, 10); end.writeUInt32LE(dirB.length, 12); end.writeUInt32LE(at, 16); fs.mkdirSync(path.dirname(to), { recursive: true }); fs.writeFileSync(to, Buffer.concat([...parts, dirB, end])); console.log("zipped", path.relative(ROOT, to), Math.round((at + dirB.length) / 1024) + " KB");
}
if (CHECK) { console.log(stale.length ? "Out of date, run node tools/editions.mjs:\n  " + stale.join("\n  ") : "Both editions are up to date."); process.exit(stale.length ? 1 : 0); }
console.log(stale.length ? `Updated ${stale.length} files.` : "Nothing to update.");
for (const [dir, name] of [[FULL, "horizon-tab-full"], [STORE, "horizon-tab-store"], [SIGNAL, "horizon-ai-signal"]]) zip(dir, path.join(ROOT, "dist", `${name}-${JSON.parse(read(dir, "manifest.json")).version}.zip`));
