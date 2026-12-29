/* Everything optional is asked for at the moment you turn it on, never before.
   Loaded up front because Firefox only allows the question to be asked
   directly inside your click. */
import { state, save, ext } from "./store.js";

const FILL = ["https://gemini.google.com/*", "https://copilot.microsoft.com/*", "https://chat.deepseek.com/*"];
const SEND = ["https://chatgpt.com/*", "https://claude.ai/*", "https://grok.com/*"];
const ask = async (what) => { try { return await ext.permissions.request(what); } catch { return false; } };

export async function askBridge(send = false) {
  if (!(await ask({ origins: send ? [...FILL, ...SEND] : FILL }))) return false;
  state.aiBridge = true; if (send) state.aiBridgeSubmit = true; save(); return true;
}
export const askEverySite = () => ask({ origins: ["<all_urls>"] });
export const askEngines = () => ask({ origins: ["*://*.bing.com/*", "*://search.yahoo.com/*", "*://*.ecosia.org/*", "*://*.startpage.com/*", "*://kagi.com/*", "*://*.qwant.com/*"] });
export const askSuggestions = () => ask({ origins: ["https://duckduckgo.com/*"] });
export const askTopSites = () => ask({ permissions: ["topSites"] });
