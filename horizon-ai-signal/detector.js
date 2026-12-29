/* ════════════════════════════════════════════════════════════════════
   Horizon AI Signal — rating the page you're on

   Arrives one of two ways:
     • You click the toolbar button, or right-click some selected text. It runs
       once, on that tab only, and needs no standing permission.
     • You turned on "Rate every article I open", which adds it to every page.

   Highlights use the browser's own highlighter, so nothing in the page changes.
   ════════════════════════════════════════════════════════════════════ */
(function () {
  "use strict";
  const K = globalThis.HZKit; if (!K || globalThis.HZPage || window.top !== window) return;
  if (document.contentType && !/html/.test(document.contentType)) return;
  const site = location.hostname.replace(/^www\./, ""), still = matchMedia("(prefers-reduced-motion: reduce)").matches;
  let set = { pages: false }, ui = null, art = null, r = null, warn = "", lit = false, byHand = false, picked = "";

  /* ── Where the pill sits ──
     Kept as distances from the two edges it's nearest. Opening the card then
     grows away from those edges, and the pill never drifts. */
  const POS = "hzPillPos", EDGE = 14; let pos = { ax: "right", ay: "bottom", ix: 22, iy: 22 };
  const near = (x, y, w, h) => { const ax = x + w / 2 > innerWidth / 2 ? "right" : "left", ay = y + h / 2 > innerHeight / 2 ? "bottom" : "top"; return { ax, ay, ix: ax === "right" ? innerWidth - x - w : x, iy: ay === "bottom" ? innerHeight - y - h : y }; };
  function place(p = pos) {
    if (!ui) return; const s = ui.host.style, b = ui.box, fit = (v, room, size) => Math.min(Math.max(EDGE, v), Math.max(EDGE, room - size - EDGE)) + "px";
    s[p.ax] = fit(p.ix, innerWidth, b.offsetWidth); s[p.ax === "right" ? "left" : "right"] = "auto"; s[p.ay] = fit(p.iy, innerHeight, b.offsetHeight); s[p.ay === "bottom" ? "top" : "bottom"] = "auto";
  }

  /* ── Drawing ── */
  const LOOK = `:host { position: fixed; z-index: 2147483647; }
.box { border-radius: 22px; background: rgb(var(--bg) / .95); backdrop-filter: blur(18px) saturate(1.5); -webkit-backdrop-filter: blur(18px) saturate(1.5); box-shadow: 0 0 0 1px rgb(var(--ink) / .16), 0 14px 44px -12px rgb(0 0 0 / .6); overflow: hidden; width: max-content; max-width: calc(100vw - 28px); }
.box .pill { height: 38px; padding: 0 16px 0 13px; font-size: 14px; background: none; border-radius: 22px; cursor: grab; touch-action: none; user-select: none; -webkit-user-select: none; }
.box.drag, .box.drag * { cursor: grabbing !important; } .box.open .pill, .box:not(.open) .card { display: none; }
.box.open .top { cursor: grab; touch-action: none; user-select: none; -webkit-user-select: none; } .box .card { width: 350px; max-height: calc(100vh - 28px); overflow-y: auto; outline: none; }`;
  function build() {
    const { host, root } = K.mount(LOOK), box = document.createElement("div"); box.className = "dark box"; box.innerHTML = `<button class="pill"></button><div class="card" role="dialog" aria-label="AI writing rating"></div>`; root.append(box);
    ui = { host, box, pill: box.firstChild, card: box.lastChild }; document.documentElement.append(host); drag(box);
    ui.pill.addEventListener("click", () => ui.moved || toggle(true)); ui.card.addEventListener("click", act); ui.card.tabIndex = -1;
  }
  function draw() {
    if (!ui) build(); const mark = K.siteMark(site), c = mark === "ai" ? "high" : mark === "human" ? "low" : K.tone(r);
    ui.pill.style.setProperty("--c", warn ? "var(--high)" : `var(--${c})`);
    ui.pill.innerHTML = `<i class="dot full"></i>${warn ? "Unsafe site" : mark === "ai" ? "You marked this site as AI" : mark === "human" ? "You trust this site" : r.enough ? `<span><b>${r.overall}</b> ${K.esc(AIScore.label(r))}</span>` : "Too short to tell"}`;
    const marks = !picked && r.enough && globalThis.CSS?.highlights;
    ui.card.innerHTML = K.card(r, { host: picked ? "" : site, warn, go: !picked && art, note: r.enough ? (lit ? "The stronger the red, the more a sentence reads like AI." : "") : picked ? "Select a paragraph or two and try again." : "There isn't enough writing on this page to judge. You can also select some text, right-click it, and choose “Check this for AI writing”.", buttons: marks ? [["mark", lit ? "Hide highlights" : "Highlight sentences", !lit]] : [] });
  }
  function toggle(on) {
    if (!ui || ui.box.classList.contains("open") === on) return; const a = ui.box.getBoundingClientRect(); ui.box.classList.toggle("open", on); place(); const b = ui.box.getBoundingClientRect();
    if (!still) ui.box.animate([{ width: a.width + "px", height: a.height + "px" }, { width: b.width + "px", height: b.height + "px" }], { duration: 300, easing: "cubic-bezier(.2, .9, .25, 1)" });
    if (on) ui.card.focus({ preventScroll: true });
  }
  function remove() { ui?.host.remove(); ui = null; light(false); }
  async function act(e) {
    const what = e.target.closest("[data-do]")?.dataset.do; if (!what) return;
    if (what === "close") return byHand ? remove() : toggle(false);
    if (what === "how" || what === "signal") return K.ask({ action: "hz-open", what });
    if (what === "mark") { light(!lit); draw(); return place(); }
    if (what === "checker") { remove(); return K.ask({ action: "hz-open", what: "check" }); }
    if (what.startsWith("go:")) return goTo(+what.slice(3));
    const was = K.siteMark(site); await K.markSite(site, was === what ? "" : what); if (what === "hidden") remove(); else { draw(); place(); }
  }
  /* Scroll to one part of a long page. */
  function goTo(i) {
    if (!art || !r.spans?.length) return; const from = r.spans.slice(0, i).reduce((a, b) => a + b, 0); let n = 0; const at = art.blocks.find((b) => (n += b.n) > from + 4);
    if (!lit) { light(true); draw(); place(); } at?.el.scrollIntoView({ behavior: still ? "auto" : "smooth", block: "center" });
  }
  /* The number on the toolbar button. */
  const badge = () => K.ask({ action: "hz-badge", text: r?.enough && !picked ? String(r.overall) : "", tone: K.tone(r) });
  function drag(box) {
    let on = false, sx, sy, r0, frame = 0, p = null;
    box.addEventListener("pointerdown", (e) => { ui.moved = false; if (e.button || e.target.closest(".x") || (box.classList.contains("open") && !e.target.closest(".top"))) return; on = true; sx = e.clientX; sy = e.clientY; r0 = box.getBoundingClientRect(); });
    addEventListener("pointermove", (e) => {
      if (!on || !ui) return; const dx = e.clientX - sx, dy = e.clientY - sy; if (!ui.moved && Math.hypot(dx, dy) < 5) return;
      ui.moved = true; box.classList.add("drag"); p = near(Math.min(innerWidth - r0.width - EDGE, Math.max(EDGE, r0.left + dx)), Math.min(innerHeight - r0.height - EDGE, Math.max(EDGE, r0.top + dy)), r0.width, r0.height); frame ||= requestAnimationFrame(() => { frame = 0; if (p) place(p); });
    }, true);
    addEventListener("pointerup", () => { if (!on) return; on = false; box.classList.remove("drag"); if (p) { pos = p; p = null; place(); K.api.storage.local.set({ [POS]: pos }).catch(() => {}); setTimeout(() => ui && (ui.moved = false)); } }, true);
  }
  addEventListener("resize", () => place()); document.addEventListener("pointerdown", (e) => { if (ui && !byHand && !e.composedPath().includes(ui.host)) toggle(false); }, true);
  document.addEventListener("keydown", (e) => { if (e.key === "Escape" && ui?.box.classList.contains("open")) byHand ? remove() : toggle(false); }, true);

  /* ── Highlighting ── */
  function light(on) {
    lit = on; const H = globalThis.CSS?.highlights; if (!H) return; for (const i of [1, 2, 3]) H.delete("hz-ai-" + i); if (!on || !art) return;
    const spots = [];
    for (const { el } of art.blocks) {
      // Every letter's home, so a sentence can run through links and bold text.
      const nodes = [], w = document.createTreeWalker(el, NodeFilter.SHOW_TEXT, (t) => (t.parentElement.closest("script,style,noscript,sup") ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT)); let raw = ""; for (let t; (t = w.nextNode()); ) { nodes.push([raw.length, t]); raw += t.data; }
      const same = raw.replace(/[\u201C\u201D]/g, '"').replace(/[\u2018\u2019]/g, "'").replace(/\s/g, " "); let from = 0; const cuts = [...same.matchAll(/(?<=[.!?]["')\]]?) +(?=["'(\[]?[A-Z0-9])/g)].map((m) => [m.index, m.index + m[0].length]); cuts.push([raw.length, raw.length]);
      const at = (i, end) => { let k = nodes.length - 1; while (k > 0 && (end ? nodes[k][0] >= i : nodes[k][0] > i)) k--; return [nodes[k][1], Math.min(i - nodes[k][0], nodes[k][1].length)]; };
      for (const [a, b] of cuts) { const text = same.slice(from, a); if (K.count(text) >= 4 && nodes.length) spots.push({ text, a: at(from + (text.length - text.trimStart().length)), b: at(a, true) }); from = b; }
    }
    const heat = AIScore.heats(spots.map((s) => s.text)), sets = [null, [], [], []];
    spots.forEach((s, i) => { const h = heat[i], k = h > 0.8 ? 3 : h > 0.5 ? 2 : h > 0.22 ? 1 : 0; if (!k) return; const x = new Range(); try { x.setStart(...s.a); x.setEnd(...s.b); sets[k].push(x); } catch { /* the page changed under us */ } });
    for (const i of [1, 2, 3]) if (sets[i].length) H.set("hz-ai-" + i, new Highlight(...sets[i]));
  }

  /* ── Running ── */
  async function safety() { const a = await K.ask({ action: "checkSafeBrowsing", hostname: location.hostname }), t = a?.result?.threats; if (!t?.length) return; warn = `Google Safe Browsing lists this site as dangerous (${[...new Set(t.map((x) => String(x.threatType || "").replace(/_/g, " ").toLowerCase()))].join(", ")}).`; draw(); place(); }
  function look() {
    if (K.siteMark(site) === "hidden") return remove(); art = K.article(document); r = AIScore.score(art.text, { url: location.href, links: art.links });
    if ((art.words < 150 && !r.leftovers) || !r.enough) return remove(); draw(); place(); safety(); badge();
  }
  /* The toolbar button and the right-click menu land here. */
  async function check(text) {
    set = await K.settings(); await getPos(); byHand = !set.pages || !!text; light(false); picked = text || ""; ui?.box.classList.remove("open");
    if (picked) { art = null; r = AIScore.score(picked); } else { art = K.article(document); r = AIScore.score(art.text, { url: location.href, links: art.links }); badge(); } draw(); place(); toggle(true); if (!picked) safety();
  }
  /* Right-click on a picture. The background tries first; if the site only gives
     pictures to its own pages, this page asks for it instead. */
  async function picture(url) {
    set = await K.settings(); await getPos(); if (ui) remove(); byHand = true; picked = "picture"; art = null; r = { enough: false, band: "unknown", reasons: [""], words: 0 }; const say = (p, o) => { if (ui) { ui.card.innerHTML = K.picCard(p, o); place(); } };
    build(); say(null, { busy: true }); place(); toggle(true); let p = /^https?:/.test(url) ? (await K.ask({ action: "hz-picture", url }))?.picture : null;
    if (!p) try { const res = await fetch(url, { cache: "force-cache" }); if (res.ok) p = await globalThis.HZFiles.picture(await res.arrayBuffer()); } catch { /* not from here either */ } say(p, { why: !p });
  }
  const getPos = async () => { try { const p = (await K.api.storage.local.get(POS))[POS]; if (/^(left|right)$/.test(p?.ax) && /^(top|bottom)$/.test(p.ay) && Number.isFinite(p.ix + p.iy)) pos = p; } catch { /* default corner */ } };
  globalThis.HZPage = { check, picture };

  let started = false, last = location.href;
  function begin() {
    if (started) return; started = true; const go = () => (globalThis.requestIdleCallback || setTimeout)(() => set.pages && !byHand && look(), { timeout: 2500 }); if (document.readyState === "complete") setTimeout(go, 600); else addEventListener("load", () => setTimeout(go, 600), { once: true });
    // Sites that swap articles without loading a new page
    const moved = () => { if (location.href.split("#")[0] === last.split("#")[0]) return; last = location.href; if (set.pages) { byHand = false; picked = ""; remove(); setTimeout(go, 1400); } }; globalThis.navigation?.addEventListener?.("navigatesuccess", moved); addEventListener("popstate", moved);
  }
  (async () => { set = await K.settings(); if (!set.pages) return; await getPos(); begin(); })();
  K.onSettings((s) => { if (s) { set = s; if (!s.pages && !byHand) return remove(); if (s.pages) { begin(); if (ui) look(); } } else if (ui) { if (K.siteMark(site) === "hidden") remove(); else { draw(); place(); } } });
})();
