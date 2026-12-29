/* ════════════════════════════════════════════════════════════════════
   Horizon — typing your question into an AI chat   (opt-in, off by default)
   ════════════════════════════════════════════════════════════════════
   Gemini, Copilot and DeepSeek ignore questions in a link, so a search from
   the new tab page would land on an empty chat. This types it in for you.

   HOW IT STAYS SAFE
   • Only runs on the chats you've allowed, and only while the setting is on.
   • The address holds a one-time code, never your words. The words stay in the
     extension until this script trades the code for them, and the code only
     works once, on that site, for a minute.
   • Version 1 read the question from the address itself, so any website could
     have made a link that typed (or even sent) something in your account.
   • Sending is a separate switch. Normally you read it and press Enter.
   ════════════════════════════════════════════════════════════════════ */
(function () {
  "use strict";
  if (window.top !== window) return;
  const m = location.hash.match(/(?:^#|&)hz=([a-f0-9-]{36})/); if (!m) return;
  try { history.replaceState(history.state, "", location.pathname + location.search + location.hash.replace(m[0], "").replace(/^&/, "#")); } catch { /* no-op */ }
  const api = globalThis.browser?.runtime?.id ? globalThis.browser : globalThis.chrome;
  const wait = (ms) => new Promise((ok) => setTimeout(ok, ms));

  /* Known boxes first, then anything that looks like where you'd type. */
  const BOXES = ["rich-textarea div[contenteditable='true']", "div.ql-editor[contenteditable='true']", "#prompt-textarea", "textarea#userInput", "#chat-input", "div[contenteditable='true'][role='textbox']", "textarea[data-testid*='chat']", "div.ProseMirror[contenteditable='true']", "textarea[placeholder]", "div[contenteditable='true']", "textarea"];
  function box() {
    for (const s of BOXES) for (const e of document.querySelectorAll(s)) { const r = e.getBoundingClientRect(); if (r.width > 80 && r.height > 15 && !e.disabled && !e.readOnly && !e.closest("[aria-hidden='true']")) return e; }
    return null;
  }
  const squash = (t) => String(t).replace(/\s+/g, ""), textIn = (e) => squash(e.value ?? e.innerText);
  const holds = (e, q) => textIn(e).includes(squash(q).slice(0, 60));
  const caret = (e, all) => { const s = getSelection(), r = document.createRange(); r.selectNodeContents(e); if (!all) r.collapse(false); s.removeAllRanges(); s.addRange(r); };

  /* These pages keep their own copy of what's typed, so setting the text alone
     gets thrown away. Try the ways a person's typing would arrive. */
  async function put(e, q) {
    e.focus();
    if ("value" in e) { const set = Object.getOwnPropertyDescriptor(Object.getPrototypeOf(e), "value")?.set; set ? set.call(e, q) : (e.value = q); e.dispatchEvent(new Event("input", { bubbles: true })); e.dispatchEvent(new Event("change", { bubbles: true })); await wait(60); return holds(e, q); }
    if (!q.includes("\n")) { caret(e, true); document.execCommand("insertText", false, q); await wait(60); if (holds(e, q)) return true; }
    try { caret(e, true); const d = new DataTransfer(); d.setData("text/plain", q); e.dispatchEvent(new ClipboardEvent("paste", { clipboardData: d, bubbles: true, cancelable: true })); await wait(80); if (holds(e, q)) return true; } catch { /* not allowed here */ }
    caret(e, true); document.execCommand("insertText", false, q); await wait(60); if (holds(e, q)) { caret(e); return true; }
    e.textContent = q; e.dispatchEvent(new InputEvent("input", { bubbles: true, data: q, inputType: "insertText" })); await wait(60); caret(e); return holds(e, q);
  }
  async function send(e) {
    for (let i = 0; i < 25; i++) { // the button wakes up a moment after the text arrives
      const b = [...document.querySelectorAll("button[data-testid='send-button'], button[data-testid='submit-button'], button[aria-label*='Send' i], button[aria-label*='Submit' i], form button[type='submit']")].find((x) => !x.disabled && x.getAttribute("aria-disabled") !== "true" && x.getBoundingClientRect().width);
      if (b) return b.click(); await wait(160);
    }
    for (const t of ["keydown", "keypress", "keyup"]) e.dispatchEvent(new KeyboardEvent(t, { key: "Enter", code: "Enter", keyCode: 13, which: 13, bubbles: true, cancelable: true }));
  }
  /* The chat changed its layout, or you're signed out: hand the words back. */
  function giveBack(q) {
    const host = document.createElement("horizon-note"), root = host.attachShadow({ mode: "closed" }), d = document.createElement("div"), b = document.createElement("button");
    host.style.cssText = "position:fixed;z-index:2147483647;left:50%;bottom:28px;translate:-50% 0"; d.style.cssText = "display:flex;align-items:center;gap:14px;padding:10px 10px 10px 18px;border-radius:24px;background:#181a20;color:#fff;font:500 14px/1.4 system-ui,sans-serif;box-shadow:0 0 0 1px rgb(255 255 255/.16),0 16px 40px -10px rgb(0 0 0/.6)"; b.style.cssText = "border:0;border-radius:16px;padding:7px 15px;background:#fff;color:#14161b;font:600 14px system-ui,sans-serif;cursor:pointer;white-space:nowrap";
    d.append("Horizon couldn't type your question in.", b); b.textContent = "Copy it"; b.onclick = async () => { try { await navigator.clipboard.writeText(q); b.textContent = "Copied"; setTimeout(() => host.remove(), 900); } catch { b.textContent = "Couldn't copy"; } }; root.append(d); document.documentElement.append(host); setTimeout(() => host.remove(), 20000);
  }

  (async () => {
    const job = await api.runtime.sendMessage({ action: "hz-claim", token: m[1] }).catch(() => null); if (!job?.prompt) return;
    const until = Date.now() + 15000; let e = null;
    while (Date.now() < until) { e = box(); if (e) { await wait(150); e = box() || e; if (await put(e, job.prompt)) { if (job.send) { await wait(250); await send(box() || e); } return; } } await wait(250); }
    giveBack(job.prompt);
  })();
})();
