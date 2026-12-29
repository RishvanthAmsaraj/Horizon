/* AI Signal's page: try the detector, and change how it behaves. */
(async () => {
  "use strict";
  const K = globalThis.HZKit, $ = (id) => document.getElementById(id), SB = "aisignal_sb_key";
  const DEFAULTS = { aiSignal: false, aiSensitivity: "med", aiHideAbove: 0, aiPageDetector: false, aiFullPages: "off", aiMoreEngines: false };
  let s = { ...DEFAULTS }, timer = 0;
  const toast = (t, ms = 2600) => { $("toast").textContent = t; $("toast").classList.add("on"); clearTimeout(timer); timer = setTimeout(() => $("toast").classList.remove("on"), ms); };
  const get = async () => { try { return await K.api.storage.sync.get(null); } catch { return {}; } };
  const save = async (k, v) => { s[k] = v; draw(); try { await K.api.storage.sync.set({ [K.KEY]: { ...((await get())[K.KEY] || {}), [k]: v } }); } catch { toast("Couldn't save. Your browser's sync may be full."); } };
  const engines = async () => { try { return await K.api.permissions.request({ origins: ["*://*.bing.com/*", "*://search.yahoo.com/*", "*://*.ecosia.org/*", "*://*.startpage.com/*", "*://kagi.com/*", "*://*.qwant.com/*"] }); } catch { return false; } };
  const everySite = async () => { try { return await K.api.permissions.request({ origins: ["<all_urls>"] }); } catch { return false; } };

  document.querySelector("#check [type=file]").accept = K.ACCEPT; const box = K.checker($("check"), { toast, strict: () => s.aiSensitivity });

  function draw() {
    document.querySelectorAll(".sw[data-k]").forEach((b) => b.setAttribute("aria-checked", !!s[b.dataset.k]));
    document.querySelectorAll(".seg[data-k]").forEach((g) => { const b = [...g.children], i = Math.max(0, b.findIndex((x) => x.dataset.v === s[g.dataset.k])); g.style.setProperty("--i", i); b.forEach((x, n) => x.setAttribute("aria-checked", n === i)); });
    $("fullrow").hidden = $("morerow").hidden = !s.aiSignal; $("fade").value = s.aiHideAbove; $("fade").style.setProperty("--at", (s.aiHideAbove / 95) * 100 + "%"); $("fadeOut").textContent = s.aiHideAbove || "Never";
    AIScore.setCalibration(s.aiSensitivity); box.run();
  }
  document.querySelectorAll(".sw[data-k]").forEach((b) => (b.onclick = async () => { const k = b.dataset.k, on = !s[k]; if ((k === "aiPageDetector" && on && !(await everySite())) || (k === "aiMoreEngines" && on && !(await engines()))) return toast("Not switched on, because permission wasn't given."); save(k, on); }));
  document.querySelectorAll(".seg[data-k]").forEach((g) => (g.onclick = async (e) => { const v = e.target.closest("button")?.dataset.v; if (!v) return; if (g.dataset.k === "aiFullPages" && v !== "off" && !(await everySite())) return toast("Not switched on, because permission wasn't given."); save(g.dataset.k, v); }));
  $("fade").oninput = (e) => { s.aiHideAbove = +e.target.value; draw(); }; $("fade").onchange = (e) => save("aiHideAbove", +e.target.value);
  $("key").onchange = async () => { const v = $("key").value.trim(); try { if (v) await K.api.storage.sync.set({ [SB]: v }); else await K.api.storage.sync.remove(SB); toast(v ? "Key saved." : "Key removed."); } catch { toast("Couldn't save the key."); } };

  /* ── Sites you've decided on, with a way back ── */
  function sites() {
    const m = K.allMarks(), rows = [...Object.entries(m.aiUserMarks).map(([h, v]) => [h, v === "human" ? "Trusted" : "Marked as AI"]), ...Object.keys(m.aiDismissed).map((h) => [h, "Not rated"])].sort();
    $("sites").hidden = !rows.length; $("sites").innerHTML = `<div class="top"><span>Sites you've decided on</span></div><div class="srcs">${rows.map(([h, what]) => `<div class="one"><span class="nm">${K.esc(h)}</span><span>${what}</span><button type="button" class="btn quiet" data-h="${K.esc(h)}">Undo</button></div>`).join("")}</div>`;
  }
  $("sites").onclick = async (e) => { const h = e.target.closest("[data-h]")?.dataset.h; if (h) { await K.markSite(h, ""); sites(); } };

  /* ── Start ── */
  $("how").innerHTML = "<h2>How it works</h2>" + K.HOW;
  await K.settings(); const all = await get(); s = { ...DEFAULTS, ...(all[K.KEY] || {}) }; $("key").value = all[SB] || ""; draw(); sites();
  K.onSettings(async () => { s = { ...DEFAULTS, ...((await get())[K.KEY] || {}) }; draw(); sites(); });
  const at = location.hash.slice(1), kept = (await K.api.storage.session?.get("hzCheck").catch(() => ({})))?.hzCheck;
  if (kept) { box.say(kept); K.api.storage.session.remove("hzCheck"); } if (at) $(at)?.scrollIntoView({ block: "start" }); if (at === "check") $("text").focus();
})();
