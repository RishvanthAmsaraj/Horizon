/* ════════════════════════════════════════════════════════════════════
   Horizon AI Signal — ratings on search results

   A result only shows about 30 words. That's enough to catch 24 in 100 AI
   pages; reading the whole page catches 88. So a result gets a rating only
   when its few words are a clear giveaway, and every other result offers to
   scan the page itself.

   Results are found by their shape (a heading that is a link, with text under
   it), not by class names. Those change every few months, and the old list
   had already stopped matching DuckDuckGo.
   ════════════════════════════════════════════════════════════════════ */
(function () {
  "use strict";
  const K = globalThis.HZKit; if (!K || window.top !== window) return;
  const host = location.hostname;
  const ENGINE = /(^|\.)google\./.test(host) ? { area: "#rso, #botstuff, #search", link: "a[href^='http']:has(h3)", row: true }
    : /(^|\.)duckduckgo\./.test(host) ? { area: "[data-testid=mainline], ol.react-results--main, #links, #react-layout", link: "article h2 a[href^='http'], .result__title a" }
    : /(^|\.)search\.brave\./.test(host) ? { area: "#results, main", link: ".snippet[data-type=web] a[href^='http'], .snippet a.result-header, .snippet a.heading-serpresult" }
    // The rest only run if you asked for them. A result is a heading that's a link, wherever it sits.
    : /(^|\.)(?:bing|yahoo|ecosia|startpage|kagi|qwant)\./.test(host) ? { area: "#b_results, #web, #results, [data-testid=containerWeb], .mainline, main, [role=main], body", link: ":is(h2, h3) a[href^='http'], a[href^='http']:has(h2, h3), a.result-title, a.result__link, a.__sri_title_link" }
    : null;
  if (!ENGINE) return;

  let set = { on: false }, seen = new WeakMap(), items = new Set(), mode = "light";
  const own = (h) => host === h || host.endsWith("." + h);
  const siteOf = (u) => { try { return new URL(u).hostname.replace(/^www\./, ""); } catch { return ""; } };
  /* Some engines wrap the real address in a redirect: DuckDuckGo and Google as
     it is, Bing in base64, Yahoo in the path. */
  const real = (a) => { try { const u = new URL(a.href), ya = u.pathname.match(/\/RU=([^/]+)\//), bing = u.pathname === "/ck/a" && u.searchParams.get("u"); if (ya) return decodeURIComponent(ya[1]); if (bing) return /^https?:/.test(bing) ? bing : atob(bing.replace(/^a1/, "").replace(/-/g, "+").replace(/_/g, "/")); return own(u.hostname) || /(^|\.)(google|duckduckgo)\./.test(u.hostname) ? u.searchParams.get("uddg") || u.searchParams.get("url") || u.searchParams.get("q") || "" : u.href; } catch { return ""; } };

  /* ── Finding results ── */
  const links = () => [...document.querySelectorAll(ENGINE.link)].filter((a) => a.closest(ENGINE.area) && !a.closest("horizon-signal"));
  /* Climb from the title until the box would include another result. */
  function boxOf(a, all) {
    let box = a; for (let e = a.parentElement; e && e !== document.body && !e.matches(ENGINE.area); e = e.parentElement) { let n = 0; for (const o of all) if (e.contains(o) && o.href !== a.href && ++n) break; if (n) break; box = e; } return box;
  }
  function snippetIn(box, a) {
    let best = ""; const title = a.textContent.trim(), walk = (el) => { for (const c of el.children) { if (c === a || c.contains(a)) { walk(c); continue; } if (/^(CITE|SCRIPT|STYLE|BUTTON|SVG|HORIZON-SIGNAL|NAV)$/i.test(c.nodeName)) continue; const t = K.count(c.textContent) ? c.textContent.replace(/\s+/g, " ").trim() : ""; const deep = [...c.children].find((x) => x.textContent.length > t.length * 0.92); if (deep && c.children.length > 1) { walk(c); continue; } if (t.length > best.length && t.length < 1500 && t !== title && !/^https?:|›/.test(t.slice(0, 40))) best = t; } };
    walk(box); return best.replace(/^(?:[A-Z][a-z]{2} \d{1,2}, \d{4}|\d+ (?:day|hour|week|month)s? ago)\s*[—·-]+\s*/, "").replace(/\s*(?:Read more|\.\.\.|…)\s*$/i, "");
  }

  /* ── One result ── */
  function add(a, all) {
    const url = real(a), site = siteOf(url); if (!site || K.siteMark(site) === "hidden") return;
    const box = boxOf(a, all), snippet = snippetIn(box, a); if (box === a || K.count(snippet) < 6) return; // videos, maps, "people also ask"
    const { host: el, root } = K.mount(":host { display: block; margin: 5px 0 3px; line-height: 1; }"); root.append(document.createElement("div")); const pill = document.createElement("button"); pill.className = "pill"; root.lastChild.className = mode; root.lastChild.append(pill);
    const it = { a, url, site, box, el, pill, full: false, r: AIScore.score(snippet, { url }) }; items.add(it); seen.set(a, it);
    // Google flips its title row upside down in CSS, so the pill goes after that row, never inside it.
    let after = a; while (after.parentElement !== box && after.parentElement.children.length === 1) after = after.parentElement; if (after.parentElement !== box && getComputedStyle(after.parentElement).transform !== "none") after = after.parentElement; if (ENGINE.row && after === a && a.parentElement !== box) after = a.parentElement; // its menu button shares that row
    after.after(el); pill.addEventListener("click", () => (open?.it === it ? hide() : it.full || it.fail || known(it) ? show(it) : scan(it, true))); draw(it); if (set.full === "auto") watcher.observe(box);
  }
  /* From a few words, only a clear giveaway is worth saying. */
  const known = (it) => it.r.enough && (it.full || it.r.overall >= 65);
  function draw(it) {
    const mark = K.siteMark(it.site), tell = it.fail && it.fail !== "permission"; it.pill.classList.toggle("busy", !!it.busy);
    const c = mark === "ai" ? "high" : mark === "human" ? "low" : known(it) ? it.r.band : "unknown";
    it.pill.style.setProperty("--c", `var(--${c})`);
    it.pill.innerHTML = `<i class="dot${it.full || mark ? " full" : ""}"></i>${it.busy ? "Reading the page" : mark === "ai" ? "You marked this site as AI" : mark === "human" ? "You trust this site" : known(it) ? `<span><b>${it.r.overall}</b> ${K.esc(AIScore.label(it.r))}</span>` : tell ? "Couldn't tell" : "Scan for AI"}`;
    it.pill.title = known(it) ? "How much this reads like AI writing, from 0 to 100" : "";
    const fade = set.fade > 0 && mark !== "human" && ((known(it) && it.r.overall >= set.fade) || mark === "ai"); it.box.classList.toggle("hz-faded", fade);
    if (open?.it === it) fill();
  }

  /* ── Reading the whole page ── */
  const WHY = { permission: "Reading whole pages needs your OK once.", type: "This isn't a web page, so there's nothing to read.", short: "There isn't enough writing on that page to judge.", blocked: "That site didn't let Horizon read the page. Open it and click Horizon's toolbar button instead." };
  let running = 0; const line = [];
  function scan(it, byHand) { if (it.busy || it.full) return; it.busy = true; it.byHand = byHand; draw(it); (byHand ? line.unshift(it) : line.push(it)); next(); }
  async function next() {
    if (running >= 3 || !line.length) return; running++; const it = line.shift(); next();
    const got = await K.ask({ action: "hz-read", url: it.url }); it.busy = false; it.fail = "";
    if (got?.html) {
      const doc = new DOMParser().parseFromString(got.html, "text/html"), art = K.article(doc), r = AIScore.score(art.text, { url: it.url, links: art.links });
      if (r.enough && (r.words >= 60 || r.leftovers)) { it.r = r; it.full = true; } else it.fail = r.words >= 60 ? "language" : "short";
    } else it.fail = got?.why || "blocked";
    running--; draw(it); if (it.byHand && open?.it !== it) show(it); next();
  }
  /* "Always" mode reads a page only once its result is on screen. */
  const watcher = new IntersectionObserver((es) => { for (const e of es) if (e.isIntersecting) { watcher.unobserve(e.target); for (const it of items) if (it.box === e.target && !it.full && !it.fail) scan(it, false); } });

  /* ── The card ── */
  let open = null;
  function hide() { open?.host.remove(); open = null; }
  function fill() {
    const { it, body } = open, note = it.busy ? "Reading the page…" : WHY[it.fail] || "";
    const buttons = it.fail === "permission" ? [["turnon", "Turn it on", true]] : it.full || it.busy || /type|short|language/.test(it.fail) ? [] : [["scan", it.fail ? "Try again" : "Scan the whole page", true]];
    body.innerHTML = K.card(known(it) ? it.r : { ...it.r, enough: false, reasons: [it.fail === "language" ? "This only works on English" : "Too short to tell"] }, { full: it.full ? undefined : false, host: it.site, buttons, note });
  }
  function show(it) {
    hide(); const { host: el, root } = K.mount(":host { position: absolute; z-index: 2147483647; }"), body = document.createElement("div"); body.className = `${mode} card float`; body.setAttribute("role", "dialog"); body.setAttribute("aria-label", "AI writing rating"); root.append(body); open = { it, host: el, body };
    fill(); document.body.append(el);
    const p = it.pill.getBoundingClientRect(), h = body.offsetHeight, up = p.bottom + h + 14 > innerHeight && p.top > h + 14;
    el.style.left = Math.max(12, Math.min(p.left, innerWidth - body.offsetWidth - 24)) + scrollX + "px"; el.style.top = (up ? p.top - h - 8 : p.bottom + 8) + scrollY + "px";
    body.addEventListener("click", async (e) => {
      const what = e.target.closest("[data-do]")?.dataset.do; if (!what) return;
      if (what === "close") hide(); else if (what === "scan") scan(it, true);
      else if (/^(how|signal|turnon)$/.test(what)) { K.ask({ action: "hz-open", what: what === "how" ? "how" : "signal" }); hide(); }
      else { const was = K.siteMark(it.site); await K.markSite(it.site, was === what ? "" : what); hide(); refresh(); }
    });
  }
  document.addEventListener("pointerdown", (e) => { if (open && !e.composedPath().includes(open.host) && !e.composedPath().includes(open.it.el)) hide(); }, true);
  document.addEventListener("keydown", (e) => { if (e.key === "Escape" && open) { hide(); e.stopPropagation(); } }, true);

  /* ── Keeping up with the page ── */
  function find() {
    if (!set.on) return; for (const it of items) if (!it.a.isConnected || !it.el.isConnected) { it.el.remove(); items.delete(it); seen.delete(it.a); }
    const all = links(), had = new Set([...items].map((i) => i.url)); mode = K.shade(document.querySelector(ENGINE.area) || document.body);
    for (const a of all) if (!seen.has(a) && !had.has(real(a))) { seen.set(a, null); add(a, all); had.add(real(a)); }
  }
  let timer = 0; const soon = () => { if (!timer) timer = setTimeout(() => { timer = 0; find(); }, 250); };
  const watch = new MutationObserver((ms) => { for (const m of ms) for (const x of m.addedNodes) if (x.nodeType === 1 && x.nodeName !== "HORIZON-SIGNAL") return soon(); });
  function clear() { hide(); line.length = 0; watcher.disconnect(); for (const it of items) { it.el.remove(); it.box.classList.remove("hz-faded"); } items.clear(); seen = new WeakMap(); }
  /* Something changed: redraw what's there, keeping pages that were already read. */
  function refresh() {
    for (const it of items) { if (K.siteMark(it.site) === "hidden") { it.el.remove(); it.box.classList.remove("hz-faded"); items.delete(it); seen.set(it.a, null); } else draw(it); } find();
  }
  function start() { if (set.on) { find(); watch.observe(document.body, { childList: true, subtree: true }); } else { watch.disconnect(); clear(); } }
  K.settings().then((s) => { set = s; start(); });
  K.onSettings((s) => { if (s) { set = s; watch.disconnect(); clear(); start(); } else refresh(); });
})();
