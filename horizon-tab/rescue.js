/* Only loaded by boot.js, when a new tab hasn't finished starting after several
   seconds. It leans on nothing else: a box that still searches, and two ways out. */
(() => {
  const r = document.documentElement; if (r.dataset.arrived || document.getElementById("rescue")) return;
  const box = document.createElement("div"), q = document.getElementById("q"), at = document.getElementById("p-search"); box.id = "rescue"; box.setAttribute("role", "alert");
  box.style.cssText = "position:fixed;left:50%;bottom:32px;transform:translateX(-50%);z-index:99;display:flex;flex-wrap:wrap;gap:12px;align-items:center;justify-content:center;max-width:calc(100vw - 32px);padding:14px 20px;border-radius:22px;background:rgb(16 18 24 / .95);color:#fff;font:500 16px/1.4 system-ui,sans-serif;box-shadow:0 0 0 1px rgb(255 255 255 / .2),0 18px 44px rgb(0 0 0 / .5)";
  const button = (text, run) => { const b = document.createElement("button"); b.type = "button"; b.textContent = text; b.style.cssText = "padding:8px 16px;border:0;border-radius:99px;background:rgb(255 255 255 / .16);color:#fff;font:inherit;cursor:pointer"; b.onclick = run; return b; };
  box.append("Horizon is having trouble starting.", button("Try again", () => location.reload()), button("Start with a plain page", () => { try { localStorage.setItem("hzPlain", "1"); } catch { /* blocked */ } location.reload(); }));
  // #store
  //| const go = (text) => chrome.search.query({ text, disposition: "CURRENT_TAB" });
  // #full
  const go = (text) => { location.href = "https://www.google.com/search?q=" + encodeURIComponent(text); };
  // #end
  document.body.append(box); for (const k of ["arrive", "enter"]) delete r.dataset[k];
  if (at && q) { at.style.cssText += ";opacity:1;position:fixed;left:50%;top:40%;transform:translateX(-50%)"; q.placeholder = "Search the web"; q.focus(); q.addEventListener("keydown", (e) => { const v = q.value.trim(); if (e.key !== "Enter" || !v || r.dataset.arrived) return; e.preventDefault(); go(v); }); }
  // It got there after all.
  new MutationObserver((_, o) => { if (r.dataset.arrived) { o.disconnect(); box.remove(); if (at) for (const k of ["position", "left", "top", "transform", "opacity"]) at.style.removeProperty(k); } }).observe(r, { attributes: true, attributeFilter: ["data-arrived"] });
})();
