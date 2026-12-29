/* ════════════════════════════════════════════════════════════════════
   Horizon AI Signal — shared parts
   Settings, finding the article on a page, and drawing the rating card.
   Used by content.js (search results), detector.js (pages) and the checker
   on the new tab page. The same files run in the detector-only extension.

   Everything drawn on someone else's page lives in a closed shadow root:
   the page's styles can't break it, and the page can't read the result.
   ════════════════════════════════════════════════════════════════════ */
(function () {
  "use strict";
  if (globalThis.HZKit) return;
  // Firefox's promise-based API is `browser`; Chrome's is `chrome`.
  const api = globalThis.browser?.runtime?.id ? globalThis.browser : globalThis.chrome;
  const inTab = !!api.runtime.getManifest().chrome_url_overrides; // Horizon Tab, or the detector on its own
  const KEY = inTab ? "hz" : "aisignal", SITES = inTab ? "hzAI" : "aisignalMarks";
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

  /* ── Settings ── */
  const read = (s) => ({ on: !!s?.aiSignal, pages: !!s?.aiPageDetector, strict: s?.aiSensitivity || "med", fade: +s?.aiHideAbove || 0, full: ["ask", "auto"].includes(s?.aiFullPages) ? s.aiFullPages : "off", more: !!s?.aiMoreEngines });
  let sites = { aiDismissed: {}, aiUserMarks: {} };
  const adopt = (v) => { sites = { aiDismissed: v?.aiDismissed || {}, aiUserMarks: v?.aiUserMarks || {} }; };
  async function settings() {
    let s; try { const g = await api.storage.sync.get([KEY, SITES]); s = g[KEY]; adopt(g[SITES]); } catch { /* sync is off */ }
    if (!s && inTab) try { s = (await api.storage.local.get("hzFull")).hzFull; } catch { /* no-op */ }
    s = read(s); AIScore.setCalibration(s.strict); return s;
  }
  function onSettings(fn) {
    api.storage.onChanged.addListener((ch, area) => {
      if (area !== "sync") return;
      if (ch[SITES]) adopt(ch[SITES].newValue);
      if (ch[KEY]) { const next = read(ch[KEY].newValue), was = read(ch[KEY].oldValue); AIScore.setCalibration(next.strict); if (JSON.stringify(next) !== JSON.stringify(was)) fn(next); }
      if (ch[SITES]) fn(null);
    });
  }
  /* What you've decided about a site: "human", "ai", "hidden" or nothing.
     Read, change, write, so two tabs can't wipe each other's choices. */
  const siteMark = (h) => (sites.aiDismissed[h] ? "hidden" : sites.aiUserMarks[h] || "");
  async function markSite(h, what) {
    try { adopt((await api.storage.sync.get(SITES))[SITES]); } catch { /* use what we have */ }
    delete sites.aiDismissed[h]; delete sites.aiUserMarks[h];
    if (what === "hidden") sites.aiDismissed[h] = true; else if (what) sites.aiUserMarks[h] = what;
    // One synced item holds 8 KB. Past that, the oldest choices make room.
    for (const list of [sites.aiDismissed, sites.aiUserMarks]) while (JSON.stringify(sites).length > 7000 && Object.keys(list).length > 1) delete list[Object.keys(list)[0]];
    try { await api.storage.sync.set({ [SITES]: sites }); } catch { /* kept for this page only */ }
  }

  /* ── Finding the writing ──
     Works on a live page and on a page fetched as text. Menus, captions,
     comments and link lists aren't the author's prose, so they're left out. */
  const NOT = "nav,header,footer,aside,form,figure,figcaption,button,select,menu,dialog,table,pre,[role=navigation],[role=banner],[role=contentinfo],[role=complementary],[role=dialog],[aria-hidden=true],[hidden],#comments,.comments,.comment,.comment-list,.related,.related-posts,.newsletter,.sidebar,.cookie-banner,.share,.toc,.reflist,.references,.mw-editsection,.navbox";
  const count = (t) => (t.match(/[A-Za-z0-9][\w'’-]*/g) || []).length;
  function textOf(el) {
    if (el.querySelector("script,style,noscript,svg,sup,template")) { el = el.cloneNode(true); el.querySelectorAll("script,style,noscript,svg,sup,template").forEach((x) => x.remove()); }
    return el.textContent.replace(/\s+/g, " ").trim();
  }
  function blocksIn(root) {
    const out = [], take = (el, t) => { const n = count(t); if (n < 8 || el.closest(NOT)) return; let links = 0; for (const a of el.querySelectorAll("a")) links += a.textContent.length; if (links < t.length * 0.5) out.push({ el, text: t, n }); };
    for (const el of root.querySelectorAll("p, li, blockquote, dd")) if (!el.querySelector("p, li, blockquote, dd")) take(el, textOf(el));
    if (out.reduce((a, b) => a + b.n, 0) >= 100) return out;
    // Some sites never use paragraphs, only boxes with text straight inside them.
    for (const el of root.querySelectorAll("div, section, td, article")) { let own = ""; for (const c of el.childNodes) if (c.nodeType === 3 || (c.nodeType === 1 && /^(A|B|I|EM|STRONG|SPAN|CODE|U|MARK|SMALL|FONT|BR)$/.test(c.nodeName))) own += c.nodeName === "BR" ? " " : c.textContent; own = own.replace(/\s+/g, " ").trim(); if (count(own) >= 12) take(el, own); }
    return out;
  }
  function article(doc) {
    const all = blocksIn(doc.body || doc), total = all.reduce((a, b) => a + b.n, 0); if (!total) return { text: "", blocks: [], words: 0, links: [] };
    const sum = new Map(), add = (el, n) => el && el !== doc.body && sum.set(el, (sum.get(el) || 0) + n);
    for (const b of all) { let e = b.el.parentElement; for (let i = 0; e && i < 7; i++, e = e.parentElement) add(e, b.n); }
    // The tightest box that still holds most of the writing, or else the fullest single post.
    const named = [...doc.querySelectorAll("article,[itemprop=articleBody],main,[role=main]")].filter((e) => sum.has(e));
    const inside = (e) => all.filter((b) => e.contains(b.el)), size = (l) => l.reduce((a, b) => a + b.n, 0);
    let pick = all; const boxes = [...sum].filter(([, n]) => n >= total * 0.6).sort((a, b) => a[1] - b[1]);
    if (boxes.length) pick = inside(boxes[0][0]);
    const posts = named.map((e) => inside(e)).filter((l) => size(l) >= 120).sort((a, b) => size(b) - size(a));
    if (posts.length && size(posts[0]) >= size(pick) * 0.8) pick = posts[0];
    return { text: pick.map((b) => b.text).join("\n"), blocks: pick, words: size(pick), links: pick.flatMap((b) => [...b.el.querySelectorAll("a[href*='utm_source='], a[href*='referrer=']")].map((a) => a.getAttribute("href"))) };
  }

  /* ── Look ── */
  const COLOR = { dark: { low: "#5fd39a", med: "#ffc05c", high: "#ff7d72", unknown: "#a9b0ba" }, light: { low: "#14804a", med: "#b56a00", high: "#cf2e22", unknown: "#69707a" } };
  /* Is the page behind this spot light or dark? */
  function shade(el) {
    for (let e = el; e; e = e.parentElement) { const m = getComputedStyle(e).backgroundColor.match(/[\d.]+/g)?.map(Number); if (m && (m.length < 4 || m[3] > 0.5)) return (m[0] * 299 + m[1] * 587 + m[2] * 114) / 1000 < 128 ? "dark" : "light"; }
    return matchMedia("(prefers-color-scheme: dark)").matches && getComputedStyle(document.documentElement).colorScheme.includes("dark") ? "dark" : "light";
  }
  const CSS_TEXT = `
:host { all: initial; }
* { box-sizing: border-box; margin: 0; }
.dark { --ink: 255 255 255; --bg: 24 26 32; --low: ${COLOR.dark.low}; --med: ${COLOR.dark.med}; --high: ${COLOR.dark.high}; --unknown: ${COLOR.dark.unknown}; }
.light { --ink: 20 22 27; --bg: 255 255 255; --low: ${COLOR.light.low}; --med: ${COLOR.light.med}; --high: ${COLOR.light.high}; --unknown: ${COLOR.light.unknown}; }
.dark, .light { font: 500 14px/1.45 system-ui, -apple-system, "Segoe UI", Roboto, sans-serif; color: rgb(var(--ink)); letter-spacing: 0; text-align: left; -webkit-font-smoothing: antialiased; }
button { font: inherit; color: inherit; background: none; border: 0; padding: 0; cursor: pointer; text-align: inherit; }
button:focus-visible { outline: 2px solid rgb(var(--ink)); outline-offset: 2px; }
.dot { flex: none; width: 9px; height: 9px; border-radius: 50%; border: 2px solid var(--c); }
.dot.full { background: var(--c); }
.busy .dot { border-color: rgb(var(--ink) / .25); border-top-color: rgb(var(--ink)); animation: spin .7s linear infinite; }
@keyframes spin { to { rotate: 1turn; } }
.pill { display: inline-flex; align-items: center; gap: 7px; height: 26px; padding: 0 11px 0 9px; border-radius: 13px; background: rgb(var(--ink) / .08); font-size: 13px; font-weight: 550; white-space: nowrap; transition: background .15s; }
.pill:hover { background: rgb(var(--ink) / .15); }
.pill b, .top b { font-variant-numeric: tabular-nums; font-weight: 700; }
.card { width: 330px; max-width: calc(100vw - 24px); padding: 16px 18px 14px; }
.float { border-radius: 20px; background: rgb(var(--bg)); box-shadow: 0 0 0 1px rgb(var(--ink) / .12), 0 18px 50px -12px rgb(0 0 0 / .45); animation: rise .2s cubic-bezier(.2, .9, .3, 1); }
@keyframes rise { from { opacity: 0; translate: 0 -6px; } }
.top { display: flex; align-items: center; gap: 12px; }
.top .num { font-size: 40px; line-height: 1; font-weight: 400; letter-spacing: -.04em; font-variant-numeric: tabular-nums; }
.top strong { display: block; font-size: 16px; font-weight: 650; }
.top .grow { flex: 1; min-width: 0; }
.x { width: 30px; height: 30px; margin: -4px -8px 0 0; align-self: flex-start; border-radius: 50%; display: grid; place-items: center; }
.x:hover, .act button:not(.main):hover, .site button:hover { background: rgb(var(--ink) / .1); }
.x svg { width: 16px; height: 16px; }
.strip { display: flex; gap: 3px; margin-top: 10px; }
.strip > * { flex: 1; min-width: 0; padding: 4px 0; } .strip i { display: block; height: 8px; border-radius: 4px; background: rgb(var(--ink) / .14); overflow: hidden; }
.strip i::after { content: ""; display: block; height: 100%; width: var(--w, 100%); background: var(--c); border-radius: 4px; }
.strip button:hover i { box-shadow: 0 0 0 2px rgb(var(--ink) / .35); }
.said { margin-top: 12px; padding: 9px 12px; border-radius: 12px; background: rgb(var(--ink) / .08); font-size: 13px; overflow-wrap: anywhere; max-height: 7.5em; overflow-y: auto; }
ul { list-style: none; padding: 0; margin: 14px 0 0; display: grid; gap: 7px; }
li { padding-left: 15px; position: relative; }
li::before { content: ""; position: absolute; left: 1px; top: .62em; width: 5px; height: 5px; border-radius: 50%; background: rgb(var(--ink) / .55); }
.say { margin-top: 14px; }
.act { display: flex; flex-wrap: wrap; gap: 6px; margin-top: 14px; }
.act button { height: 34px; padding: 0 14px; border-radius: 17px; background: rgb(var(--ink) / .08); font-weight: 600; }
.act .main { background: rgb(var(--ink)); color: rgb(var(--bg)); }
.act button[aria-pressed=true] { background: rgb(var(--ink)); color: rgb(var(--bg)); }
.site { display: flex; flex-wrap: wrap; align-items: center; gap: 2px; margin: 12px -8px 0; padding-top: 10px; border-top: 1px solid rgb(var(--ink) / .12); font-size: 13px; }
.site span { padding: 0 8px; }
.site button { padding: 5px 9px; border-radius: 9px; font-weight: 600; }
.site button[aria-pressed=true] { background: rgb(var(--ink) / .14); }
.foot { margin-top: 10px; font-size: 13px; }
.foot button { text-decoration: underline; text-underline-offset: 2px; font-weight: 600; margin-right: 8px; }
.warn { margin: 0 0 12px; padding: 9px 12px; border-radius: 12px; background: #b3261e; color: #fff; font-weight: 600; }
@media (prefers-reduced-motion: reduce) { * { animation: none !important; transition: none !important; } }`;
  let sheet;
  /* A place to draw that belongs to neither the page's styles nor its scripts. */
  function mount(extra = "") {
    const host = document.createElement("horizon-signal"), root = host.attachShadow({ mode: "closed" });
    try { if (!sheet) { sheet = new CSSStyleSheet(); sheet.replaceSync(CSS_TEXT); } const more = new CSSStyleSheet(); more.replaceSync(extra); root.adoptedStyleSheets = [sheet, more]; }
    catch { const st = document.createElement("style"); st.textContent = CSS_TEXT + extra; root.append(st); } // Firefox won't share sheets with pages
    // Clicks here are ours: don't let the page treat them as clicks on its result.
    for (const t of ["click", "mousedown", "mouseup", "pointerup", "auxclick", "dblclick", "keydown", "keyup", "keypress"]) host.addEventListener(t, (e) => e.stopPropagation());
    return { host, root };
  }

  const X = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg>';
  const tone = (r) => (r?.enough ? r.band : "unknown");
  const n = (v) => v.toLocaleString();
  /* r: a score. o: { full, host, buttons:[[id,label,main?,pressed?]], note, site, go } */
  function card(r, o = {}) {
    const mark = o.host ? siteMark(o.host) : "", c = tone(r);
    const cells = r.pieces?.length > 1 ? r.pieces.map((v, i) => { const bar = `<i style="--c:var(--${AIScore.band(v)})"></i>`, name = `Part ${i + 1} of ${r.pieces.length}: ${v}`; return o.go ? `<button data-do="go:${i}" title="${name}. Click to see it" aria-label="${name}. Show it">${bar}</button>` : `<span title="${name}">${bar}</span>`; }).join("") : r.enough ? `<span><i style="--c:var(--${c});--w:${r.overall}%"></i></span>` : "";
    const bad = r.pieces?.filter((v) => v >= 65).length || 0;
    const basis = !r.words ? "" : o.full === false ? `Only ${n(r.words)} words to go on, from the search result.` : `Read ${n(r.words)} words${r.pieces?.length > 1 && bad && bad < r.pieces.length ? `. ${bad} of ${r.pieces.length} parts read like AI` : ""}.`;
    return `${o.warn ? `<p class="warn">${esc(o.warn)}</p>` : ""}${head(r.enough ? r.overall : "", AIScore.label(r), basis)}
${cells ? `<div class="strip">${cells}</div>` : ""}${r.enough && r.reasons.length ? list(r.reasons) : ""}
${o.note ? `<p class="say">${o.note}</p>` : ""}${o.buttons?.length ? `<div class="act">${o.buttons.map(([id, l, main, on]) => `<button data-do="${id}"${main ? ' class="main"' : ""}${on === undefined ? "" : ` aria-pressed="${on}"`}>${esc(l)}</button>`).join("")}</div>` : ""}
${o.host ? `<div class="site"><span>This site:</span><button data-do="human" aria-pressed="${mark === "human"}">Trust it</button><button data-do="ai" aria-pressed="${mark === "ai"}">It's AI</button><button data-do="hidden">Don't rate it</button></div>` : ""}
${FOOT}`;
  }
  const head = (num, title, sub) => `<div class="top">${num === "" ? "" : `<span class="num">${num}</span>`}<div class="grow"><strong>${esc(title)}</strong>${esc(sub)}</div><button class="x" data-do="close" aria-label="Close">${X}</button></div>`;
  const list = (l) => `<ul>${l.map((x) => `<li>${esc(x)}</li>`).join("")}</ul>`, FOOT = `<p class="foot">A hint, never proof. <button data-do="how">How this works</button> <button data-do="signal">Settings</button></p>`;

  /* ── Pictures ── p: what picture.js found */
  const SAID = { ai: "Made with AI", partly: "Partly made with AI", maybe: "Probably made with AI", camera: "Taken with a camera", none: "No AI label", unknown: "Can't read this picture" };
  const picTitle = (p) => SAID[p.verdict] + (p.by && /^(?:ai|partly|maybe)$/.test(p.verdict) ? `, by ${p.by}` : "");
  const picNote = (p) => (p.verdict === "none" ? "That proves nothing by itself: most sites strip these labels when a picture is uploaded, and some AI tools never add one." : p.verdict === "unknown" ? "" : "This is what the file says about itself. Horizon doesn't check the label's signature.");
  const picCard = (p, o = {}) => `${head("", o.busy ? "Reading the picture" : o.why ? "Couldn't get the picture" : picTitle(p), "")}${o.busy ? "" : o.why ? `<p class="say">This site doesn't let Horizon open the picture file. Save the picture, then drop it into the checker.</p><div class="act"><button data-do="checker" class="main">Open the checker</button></div>` : `${p.lines.length ? list(p.lines) : ""}${p.prompt ? `<p class="said">“${esc(p.prompt)}”</p>` : ""}${picNote(p) ? `<p class="say">${picNote(p)}</p>` : ""}`}${FOOT}`;
  const ask = (m) => { try { return api.runtime.sendMessage(m).catch(() => null); } catch { return Promise.resolve(null); } }; // the extension was reloaded under us

  /* ── The full report ── for the checker. Every sentence keeps the number of
     the part it belongs to, so a click on the strip can find it. */
  function report(text) {
    const r = AIScore.score(text), title = AIScore.label(r), why = r.reasons.length ? `<ul class="why">${r.reasons.map((x) => `<li>${esc(x)}</li>`).join("")}</ul>` : "";
    if (!r.enough) return { r, words: r.words, html: `<div class="verdict"><div><b>${esc(title)}</b>${r.words < 25 ? "<p>Paste at least a couple of sentences.</p>" : ""}</div></div>` };
    const say = r.leftovers ? "These don't get into writing by accident." : { good: "There's enough here to judge.", some: "A longer piece would give a surer answer.", low: "Short pieces are easy to get wrong." }[r.sure], S = AIScore.sentences(text); let part = 0, seen = 0;
    const cells = r.pieces.length > 1 ? `<div class="parts">${r.pieces.map((v, i) => `<button type="button" data-part="${i}" title="Part ${i + 1}: ${v}" aria-label="Part ${i + 1} of ${r.pieces.length}, rated ${v}. Show it"><i style="background:${COLOR.dark[AIScore.band(v)]}"></i></button>`).join("")}</div>` : `<div class="gauge"><i style="width:${r.overall}%;background:${COLOR.dark[r.band]}"></i></div>`;
    const marked = S.map((s) => { const w = (s.text.match(/[a-z]+(?:[-'][a-z]+)*/gi) || []).length; while (part < r.spans.length - 1 && seen >= r.spans.slice(0, part + 1).reduce((a, x) => a + x, 0)) part++; seen += w; return `<${s.heat > 0.22 ? `mark style="--h:${s.heat.toFixed(2)}"` : "span"} data-p="${part}">${esc(s.text)}</${s.heat > 0.22 ? "mark" : "span"}>`; }).join(" ");
    const copy = `AI Signal: ${r.overall} out of 100 (${title}), ${n(r.words)} words\n${r.reasons.map((x) => "- " + x).join("\n")}\nA hint, never proof.`;
    return { r, copy, words: r.words, html: `<div class="verdict"><span class="n">${r.overall}</span><div><b>${esc(title)}</b><p>${say}</p></div></div>${cells}${why}<p>The stronger the red, the more a sentence reads like AI.</p><div class="marked">${marked}</div><p class="tip">A hint, never proof. Please don't use it to accuse someone.</p>` };
  }
  const picReport = (p) => `<div class="verdict"><div><b>${esc(picTitle(p))}</b></div></div>${p.lines.length ? `<ul class="why">${p.lines.map((x) => `<li>${esc(x)}</li>`).join("")}</ul>` : ""}${p.prompt ? `<p>What it was asked for:</p><div class="marked">${esc(p.prompt)}</div>` : ""}<p class="tip">${picNote(p)}</p>`;

  /* ── The checker ── one box for writing, documents and pictures, shared by the
     new tab page and AI Signal's own page. `root` holds a textarea, a file input
     and places marked data-open, data-count and data-out. */
  function checker(root, { toast, buttons = "", strict } = {}) {
    const q = (s) => root.querySelector(s), box = q("textarea"), out = q("[data-out]"), n1 = q("[data-count]"), file = q("[type=file]"), F = globalThis.HZFiles; let last = null, timer = 0, showing = false;
    const run = () => { if (strict) AIScore.setCalibration(strict()); const t = box.value; if (!t.trim() && showing) return; showing = false; last = t.trim() ? report(t) : { html: "", words: 0 }; out.innerHTML = last.html + (last.copy ? `<div class="rowline"><button type="button" class="btn" data-copy>${buttons}Copy this</button></div>` : ""); n1.textContent = last.words ? (last.words === 1 ? "1 word" : `${n(last.words)} words`) : ""; };
    const open = async (f) => {
      try {
        if (F.isPicture(f)) { box.value = ""; last = null; showing = true; n1.textContent = f.name || "Picture"; const u = URL.createObjectURL(f), r = await F.picture(await f.arrayBuffer()); out.innerHTML = `<div class="pictured"><img alt=""><div>${picReport(r)}</div></div>`; const i = out.querySelector("img"); i.onload = i.onerror = () => URL.revokeObjectURL(u); i.src = u; }
        else { box.value = await F.words(f); showing = false; run(); n1.textContent += ` in ${f.name}`; }
      } catch (e) { toast(e.message || "That file couldn't be opened.", 5200); }
    };
    q("[data-open]").onclick = () => file.click(); file.onchange = () => { if (file.files[0]) open(file.files[0]); file.value = ""; };
    root.addEventListener("dragover", (e) => { if (e.dataTransfer?.types.includes("Files")) { e.preventDefault(); root.classList.add("over"); } }); root.addEventListener("dragleave", (e) => { if (!root.contains(e.relatedTarget)) root.classList.remove("over"); });
    root.addEventListener("drop", (e) => { const f = e.dataTransfer?.files[0]; root.classList.remove("over"); if (f) { e.preventDefault(); e.stopPropagation(); open(f); } });
    out.addEventListener("click", async (e) => {
      const part = e.target.closest("[data-part]")?.dataset.part; if (part !== undefined) { const m = out.querySelector(".marked"), s = m.querySelector(`[data-p="${part}"]`); if (s) m.scrollTo({ top: s.offsetTop - m.offsetTop - 12, behavior: "smooth" }); }
      if (e.target.closest("[data-copy]")) try { await navigator.clipboard.writeText(last.copy); toast("Copied."); } catch { toast("Couldn't copy that."); }
    });
    box.addEventListener("input", () => { clearTimeout(timer); showing = false; timer = setTimeout(run, 220); }); box.addEventListener("paste", (e) => { const f = [...(e.clipboardData?.files || [])].find(F.isPicture); if (f) { e.preventDefault(); open(f); } else setTimeout(run); });
    return { run, open, say(t) { box.value = t; run(); } };
  }
  const ACCEPT = "image/*,.docx,.odt,.txt,.md,.html,.htm,text/plain";

  /* ── How it works, in one place ── */
  const HOW = `<p>AI Signal reads the writing and estimates how much it's like text from an AI chat, from 0 to 100. It happens on your computer, and the text is never sent anywhere.</p>
<h3>What it looks at</h3><p><b>How words are strung together.</b> The topic is taken out first, so only the shape of the writing is left, and every run of three words is compared with 16,000 learned patterns. <b>157 habits</b>, like how much sentence lengths vary, stock phrases, and endings like “, making it…”. And <b>leftovers</b>: codes, blanks and lines that get pasted along with a chat's answer. Those count the most, and work in any language.</p><p>It learned from about 13,700 texts, half by people and half by more than 100 versions of AI models, up to December 2026.</p>
<h3>How often it's right</h3><p>Measured on about 4,100 other texts, set to Balanced:</p>
<table><tr><th></th><th>AI writing caught</th><th>People wrongly flagged</th></tr><tr><td>A search result's few words</td><td>24 in 100</td><td>1 in 100</td></tr><tr><td>A paragraph (80 words)</td><td>62 in 100</td><td>3 in 100</td></tr><tr><td>Half a page (160 words)</td><td>78 in 100</td><td>4 in 100</td></tr><tr><td>A full article (480+ words)</td><td>88 in 100</td><td>1 in 100</td></tr></table>
<p>For people writing in their second language, 0 to 9 in 100 were wrongly flagged, depending on the group. AI writing that had been through a “humanizer” was caught 69 in 100 times at half a page. On a kind of writing it had never met, up to 19 in 100 people were wrongly flagged.</p>
<h3>Pictures</h3><p>Nobody can reliably spot an AI picture from its pixels, so this reads the label inside the file instead: Content Credentials (OpenAI, Google, Adobe, Microsoft), the label news agencies use, the one China requires, and settings that Stable Diffusion tools leave behind. Right-click a picture on any page, or drop one into the checker. Finding no label proves nothing.</p>
<h3>What it can't do</h3><p>It can't prove anything, so please don't use it to accuse someone. Edited or carefully prompted AI writing often gets through, and plain how-to instructions are the hardest to tell. Apart from leftovers, it only works on English, and it can't judge audio or video.</p>`;
  globalThis.HZKit = { api, inTab, KEY, SITES, esc, settings, onSettings, siteMark, markSite, allMarks: () => sites, article, count, shade, mount, card, picCard, tone, ask, report, picReport, checker, ACCEPT, HOW };
})();
