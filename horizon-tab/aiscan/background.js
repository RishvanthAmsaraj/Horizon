/* ════════════════════════════════════════════════════════════════════
   Horizon — background worker
   Asleep unless something here is needed.

     1. Adds the page detector and the chat helper to sites, only while their
        settings are on and you've given permission. Takes them away otherwise.
     2. The toolbar button and the right-click menu.
     3. Passes a question from the new tab page to an AI chat, once, privately.
     4. Reads a search result's page, or a picture's labels, when you ask.
     5. Google Safe Browsing, only with your own key. (Version 2 had a key in
        the source code, which made it public. Never put one here.)

   This file is shared with the detector-only extension, which skips 3.
   ════════════════════════════════════════════════════════════════════ */

/* Firefox exposes promise-based `browser`; Chrome exposes promise-based
   `chrome`. Awaiting Firefox's `chrome` gives undefined, so pick once here. */
const API = globalThis.browser?.runtime?.id ? globalThis.browser : globalThis.chrome;
const MANIFEST = API.runtime.getManifest(), IN_TAB = !!MANIFEST.chrome_url_overrides;
const KEY = IN_TAB ? "hz" : "aisignal", SB_KEY = IN_TAB ? "hz_sb_key" : "aisignal_sb_key", DIR = IN_TAB ? "aiscan/" : "";
const HOME = IN_TAB ? "tab.html" : "options.html";
const FILES = ["score.js", "kit.js", "detector.js"].map((f) => DIR + f);
if (typeof importScripts === "function") importScripts("picture.js"); // Firefox loads it from the manifest instead
const settings = async () => { try { return (await API.storage.sync.get(KEY))[KEY] || (IN_TAB && (await API.storage.local.get("hzFull")).hzFull) || {}; } catch { return {}; } };
const allowed = async (origins) => { try { return await API.permissions.contains({ origins }); } catch { return false; } };

/* ── 1. Scripts that come and go with your settings ── */
const SEARCH_PAGES = ["*://*.google.com/search*", "*://*.duckduckgo.com/*", "*://search.brave.com/search*"];
/* Only with your permission, asked for when you switch them on. */
const MORE_PAGES = ["*://*.bing.com/search*", "*://search.yahoo.com/*", "*://*.ecosia.org/search*", "*://*.startpage.com/*", "*://kagi.com/search*", "*://*.qwant.com/*"], MORE_SITES = MORE_PAGES.map((p) => p.replace(/^(\*:\/\/[^/]+\/).*$/, "$1*"));
const CHATS = ["https://gemini.google.com/*", "https://copilot.microsoft.com/*", "https://chat.deepseek.com/*", "https://chatgpt.com/*", "https://claude.ai/*", "https://grok.com/*"];
async function keep(id, spec) { // spec: what should be registered, or null
  try {
    const [have] = await API.scripting.getRegisteredContentScripts({ ids: [id] }).catch(() => []);
    if (!spec) return have && (await API.scripting.unregisterContentScripts({ ids: [id] }));
    const same = have && JSON.stringify([have.js, have.matches?.slice().sort()]) === JSON.stringify([spec.js, spec.matches.slice().sort()]);
    if (!same) await API.scripting[have ? "updateContentScripts" : "registerContentScripts"]([{ id, persistAcrossSessions: true, ...spec }]);
  } catch (e) { console.warn("[Horizon]", id, e?.message || e); }
}
let queue = Promise.resolve();
const sync = () => (queue = queue.then(async () => {
  const s = await settings();
  await keep("hz-page-detector", null); await keep("hz-ai-bridge", null); // the 1.x versions
  await keep("hz-pages", s.aiPageDetector && (await allowed(["<all_urls>"])) ? { js: FILES, css: [DIR + "badge.css"], matches: ["<all_urls>"], excludeMatches: [...SEARCH_PAGES, ...MORE_PAGES], runAt: "document_idle" } : null);
  await keep("hz-engines", s.aiSignal && s.aiMoreEngines && (await allowed(MORE_SITES)) ? { js: ["score.js", "kit.js", "content.js"].map((f) => DIR + f), css: [DIR + "badge.css"], matches: MORE_PAGES, runAt: "document_idle" } : null);
  if (!IN_TAB) return;
  const chats = []; if (s.aiBridge) for (const o of CHATS) if (await allowed([o])) chats.push(o);
  await keep("hz-chats", chats.length ? { js: [DIR + "ai-bridge.js"], matches: chats, runAt: "document_start" } : null);
}));

/* ── 2. Toolbar button and right-click menu ── */
async function menu() { try { await API.contextMenus?.removeAll(); API.contextMenus?.create({ id: "hz-check", title: "Check this for AI writing", contexts: ["selection"] }, () => void API.runtime.lastError); API.contextMenus?.create({ id: "hz-picture", title: "Check this picture for an AI label", contexts: ["image"] }, () => void API.runtime.lastError); } catch { /* no menus here */ } }
API.runtime.onInstalled.addListener(() => { menu(); sync(); });
API.runtime.onStartup?.addListener(() => { menu(); sync(); });
API.storage.onChanged.addListener((ch, area) => { if (area === "sync" && ch[KEY]) { const a = ch[KEY].oldValue || {}, b = ch[KEY].newValue || {}; if (["aiPageDetector", "aiBridge", "aiSignal", "aiMoreEngines"].some((k) => a[k] !== b[k])) sync(); } });
API.permissions.onAdded?.addListener(sync); API.permissions.onRemoved?.addListener(sync);

async function openHome(hash, tab) {
  const url = API.runtime.getURL(HOME) + "#" + hash, here = tab?.url && (tab.url.startsWith(API.runtime.getURL("")) || /^(chrome|edge|brave|about):\/*(newtab|home)/.test(tab.url));
  if (here) { await API.tabs.update(tab.id, { url }); if (tab.url.split("#")[0] === url.split("#")[0]) await API.tabs.reload(tab.id); } else await API.tabs.create({ url });
}
async function check(tab, text = "") {
  try {
    const target = { tabId: tab.id };
    await API.scripting.insertCSS({ target, files: [DIR + "badge.css"] });
    await API.scripting.executeScript({ target, files: FILES });
    await API.scripting.executeScript({ target, func: (t) => { globalThis.HZPage ? globalThis.HZPage.check(t) : 0; }, args: [text] });
  } catch { // browser pages, the extension store, PDFs: use the checker instead
    if (text) await API.storage.session?.set({ hzCheck: text }).catch(() => {});
    await openHome("check", tab);
  }
}
async function checkPicture(tab, url) {
  try {
    const target = { tabId: tab.id }; await API.scripting.executeScript({ target, files: [DIR + "picture.js", ...FILES] });
    await API.scripting.executeScript({ target, func: (u) => { globalThis.HZPage ? globalThis.HZPage.picture(u) : 0; }, args: [url] });
  } catch { await openHome("check", tab); }
}
API.action?.onClicked.addListener((tab) => check(tab));
API.contextMenus?.onClicked.addListener((info, tab) => { if (!tab) return; if (info.menuItemId === "hz-check") check(tab, info.selectionText || ""); if (info.menuItemId === "hz-picture" && info.srcUrl) checkPicture(tab, info.srcUrl); });
/* The page's rating on the toolbar button. The browser clears it when you leave the page. */
async function badge({ text, tone }, tab) {
  if (!tab?.id || !API.action?.setBadgeText) return; const color = { low: "#1f8f58", med: "#b56a00", high: "#cf2e22" }[tone] || "#5b626c";
  await API.action.setBadgeBackgroundColor({ tabId: tab.id, color }); await API.action.setBadgeTextColor?.({ tabId: tab.id, color: "#ffffff" }); await API.action.setBadgeText({ tabId: tab.id, text: String(text || "").slice(0, 3) });
}

/* ── 3. Handing a question to an AI chat ──
   Kept in memory-only storage that web pages and page scripts can't see. */
async function handoff({ origin, prompt, send }) {
  origin = String(origin).replace(/\/\*$/, "");
  if (!CHATS.includes(origin + "/*") || !prompt || !(await allowed([origin + "/*"])) || !(await settings()).aiBridge) return null;
  await sync(); const token = crypto.randomUUID(), old = Object.entries(await API.storage.session.get(null)).filter(([k, v]) => k.startsWith("go:") && Date.now() - v.at > 60000).map(([k]) => k);
  if (old.length) await API.storage.session.remove(old);
  await API.storage.session.set({ ["go:" + token]: { origin, prompt: String(prompt).slice(0, 60000), send: !!send, at: Date.now() } }); return token;
}
async function claim(token, from) {
  const k = "go:" + token, job = (await API.storage.session.get(k))[k]; if (!job) return null;
  await API.storage.session.remove(k); return job.origin === from && Date.now() - job.at < 60000 ? { prompt: job.prompt, send: job.send } : null;
}

/* ── 4. Reading a result's page ──
   A plain visit without your cookies or logins, and the page's own scripts
   never run. */
const PRIVATE = /^(localhost|.*\.local|.*\.internal|\[.*\]|0\..*|10\..*|127\..*|169\.254\..*|192\.168\..*|172\.(1[6-9]|2\d|3[01])\..*|[^.]+)$/i;
async function readPage(url) {
  let u; try { u = new URL(url); } catch { return { why: "blocked" }; } if (!/^https?:$/.test(u.protocol) || PRIVATE.test(u.hostname)) return { why: "blocked" };
  const s = await settings(); if (!["ask", "auto"].includes(s.aiFullPages) || !(await allowed(["<all_urls>"]))) return { why: "permission" };
  try {
    const res = await fetch(u.href, { credentials: "omit", referrerPolicy: "no-referrer", headers: { Accept: "text/html" }, signal: AbortSignal.timeout(10000) });
    if (!res.ok) return { why: "blocked" }; const type = res.headers.get("content-type") || ""; if (!/html/i.test(type)) return { why: "type" };
    const reader = res.body.getReader(), bits = []; let size = 0; for (;;) { const { done, value } = await reader.read(); if (done) break; bits.push(value); size += value.length; if (size > 1.5e6) { reader.cancel(); break; } }
    const all = new Uint8Array(size); let at = 0; for (const b of bits) { all.set(b, at); at += b.length; }
    const set = type.match(/charset=["']?([\w-]+)/i)?.[1] || new TextDecoder("latin1").decode(all.slice(0, 2048)).match(/<meta[^>]+charset=["']?([\w-]+)/i)?.[1] || "utf-8";
    let text; try { text = new TextDecoder(set).decode(all); } catch { text = new TextDecoder().decode(all); } return { html: text };
  } catch { return { why: "blocked" }; }
}

/* A picture's file, for its labels. Works where the site shares its pictures,
   or once you've allowed Horizon on all sites. */
async function readPicture(url) {
  const res = await fetch(url, { credentials: "omit", referrerPolicy: "no-referrer", signal: AbortSignal.timeout(12000) }); if (!res.ok || +res.headers.get("content-length") > 6e7) return null;
  return { picture: await globalThis.HZFiles.picture(await res.arrayBuffer()) };
}

/* ── 5. Safe Browsing ── */
const known = new Map();
async function safety(hostname) {
  const hit = known.get(hostname); if (hit && Date.now() - hit.t < 3600000) return hit.result;
  const key = (await API.storage.sync.get(SB_KEY).catch(() => ({})))[SB_KEY]; if (typeof key !== "string" || key.length < 11) return { skipped: true };
  try {
    const res = await fetch("https://safebrowsing.googleapis.com/v4/threatMatches:find?key=" + encodeURIComponent(key), { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ client: { clientId: "horizon-tab", clientVersion: MANIFEST.version }, threatInfo: { threatTypes: ["MALWARE", "SOCIAL_ENGINEERING", "UNWANTED_SOFTWARE", "POTENTIALLY_HARMFUL_APPLICATION"], platformTypes: ["ANY_PLATFORM"], threatEntryTypes: ["URL"], threatEntries: [{ url: `https://${hostname}/` }, { url: `http://${hostname}/` }] } }) });
    if (!res.ok) throw new Error("HTTP " + res.status); const result = { checked: true, threats: (await res.json()).matches || [] }; if (known.size > 500) known.clear(); known.set(hostname, { t: Date.now(), result }); return result;
  } catch (e) { console.warn("[Horizon] Safe Browsing check failed:", e?.message || e); return { skipped: true }; }
}

/* ── Messages ── */
API.runtime.onMessage.addListener((m, sender, reply) => {
  if (sender.id !== API.runtime.id) return;
  const page = !sender.tab || sender.url?.startsWith(API.runtime.getURL("")), from = sender.origin || (sender.url ? new URL(sender.url).origin : "");
  const job = m?.action === "hz-handoff" && page && IN_TAB ? handoff(m)
    : m?.action === "hz-claim" ? claim(m.token, from)
    : m?.action === "hz-read" ? readPage(m.url)
    : m?.action === "hz-picture" && /^https?:/.test(m.url) ? readPicture(m.url)
    : m?.action === "hz-badge" ? badge(m, sender.tab)
    : m?.action === "hz-open" ? openHome(["how", "check"].includes(m.what) ? m.what : "signal")
    : m?.action === "checkSafeBrowsing" && m.hostname ? safety(m.hostname).then((result) => ({ ok: true, result })) : null;
  if (!job) return; job.then(reply, () => reply(null)); return true;
});
sync();
