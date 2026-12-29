/* Runs before anything is drawn, so a new tab opens already looking like
   yours instead of flashing the default colors first. Written by
   remember() in js/pieces.js. Keep this file tiny. */
try {
  // Chrome keeps the cursor in its address bar on a new tab. Loading the page
  // a second time moves it here. Only if you switched that on.
  if (localStorage.getItem("hzGrab") && !location.search && !location.hash && !document.hidden) location.replace("tab.html?go");
} catch { /* storage is blocked */ }
try {
  const b = localStorage.getItem("hzPlain") ? null : JSON.parse(localStorage.getItem("hzBoot")), r = document.documentElement;
  if (b?.shape) {
    r.setAttribute("style", b.css); Object.assign(r.dataset, b.data);
    for (const id of ["low", "shape", "looks", "own"]) if (b[id]) { const s = document.createElement("style"); s.id = "hz-" + id; s.textContent = b[id]; document.head.append(s); }
    if (b.data.cards) for (const [rel, href] of [["modulepreload", "js/cards.js"], ["stylesheet", "cards.css"]]) document.head.append(Object.assign(document.createElement("link"), { rel, href }));
    /* The picture takes the longest, so it's asked for first, together with the
       glass from last time. js/store.js picks them up when it gets here. */
    const ask = (db, store, id) => new Promise((ok) => { const q = indexedDB.open(db); q.onupgradeneeded = () => q.transaction.abort(); q.onerror = () => ok(); q.onsuccess = () => { try { const g = q.result.transaction(store).objectStore(store).get(id); g.onsuccess = () => { ok(g.result); q.result.close(); }; g.onerror = () => ok(); } catch { ok(); } }; });
    if (b.wall) {
      const scene = `${b.glass}|${innerWidth}x${innerHeight}@${devicePixelRatio}`;
      window.hzEarly = { [scene]: ask("horizon-glass", "scenes", scene), [b.wall]: ask("horizon", "walls", b.wall).then((w) => { const i = document.getElementById("wallImg"); if (w?.blob && i && !i.src) { w.url = i.src = URL.createObjectURL(w.blob); i.decode().catch(() => {}); } return w; }) };
    }
  }
} catch { /* first run */ }
/* Still nothing after a few seconds? Something is badly wrong, so offer a way out. */
setTimeout(() => { if (!document.documentElement.dataset.arrived && document.body) document.body.append(Object.assign(document.createElement("script"), { src: "rescue.js" })); }, 7000);
