/* The checker: paste writing, open a document, or drop in a picture.
   Uses the same scorer as the ratings on search results and pages. */
import "../aiscan/score.js";
import "../aiscan/kit.js";
import "../aiscan/picture.js";
import { panel, closeButton } from "./panel.js";
import { state, ext } from "./store.js";
import { ICON } from "./util.js";
import { toast } from "./search.js";

const { HZKit } = globalThis;
export async function openCheck(text = "") {
  const from = await ext?.storage.session?.get("hzCheck").catch(() => ({})); if (!text && from?.hzCheck) { text = from.hzCheck; ext.storage.session.remove("hzCheck"); }
  const p = panel("check", `<header><h2>Check writing or a picture</h2>${closeButton()}</header><div class="body"><textarea class="field" placeholder="Paste writing here, or drop in a picture or a Word file. A few paragraphs works best." aria-label="Writing to check"></textarea><div class="act"><button type="button" class="btn" data-open>${ICON.image}Open a file</button><span data-count></span><button type="button" class="textlink" data-how>How this works</button><input type="file" accept="${HZKit.ACCEPT}" hidden></div><div data-out aria-live="polite"></div></div>`, { modal: true, label: "Check writing or a picture for AI" });
  p.el.querySelector("[data-how]").onclick = () => { p.close(); openHow(); };
  const c = HZKit.checker(p.el, { toast, buttons: ICON.copy, strict: () => state.aiSensitivity }); if (text) c.say(text); p.el.querySelector("textarea").focus();
}
export function openHow() { panel("check", `<header><h2>How AI Signal works</h2>${closeButton()}</header><div class="body how">${HZKit.HOW}</div>`, { modal: true, label: "How AI Signal works" }).el.querySelector("[data-close]").focus(); }
