/* Typefaces. The ones that come with Horizon are only fetched from disk when a
   piece uses them. You can also name any font on your computer, or add a font
   file, which stays on this computer.
   A choice is one of the keys below, "any:Font name", or "file:id". */
import { state, walls } from "./store.js";

const PLAIN = '"Horizon Sans", system-ui, -apple-system, "Segoe UI", sans-serif';
/* css, letter spacing for big text, stretch, lightest and heaviest weight, size nudge */
export const FONTS = {
  first: { label: "Original", css: '-apple-system, BlinkMacSystemFont, "Segoe UI", Inter, Roboto, system-ui, sans-serif', track: -0.02, w: [200, 800], add: -70 }, // the thin one from Horizon 1
  wide: { label: "Horizon", css: PLAIN, track: -0.04, dig: 0, swell: 0.00016, stretch: "125%", w: [300, 700] },
  tall: { label: "Tall", css: `"Hz Tall", ${PLAIN}`, track: 0, w: [100, 700], big: 1.28, under: 0.1 },
  soft: { label: "Soft", css: `"Hz Soft", ${PLAIN}`, track: -0.03, dig: -0.01, w: [300, 700] },
  serif: { label: "Editorial", css: `"Hz Editorial", ${PLAIN}`, track: -0.02, dig: 0, w: [400, 400], big: 1.16, small: 1.14 },
  book: { label: "Book", css: 'ui-serif, "New York", "Iowan Old Style", Georgia, serif', track: -0.03, dig: -0.01, w: [400, 700], thin: true },
  hand: { label: "Handwritten", css: `"Hz Hand", ${PLAIN}`, track: 0, w: [400, 700], big: 1.14, small: 1.24 },
  dots: { label: "Dots", css: `"Hz Dots", ${PLAIN}`, track: -0.02, w: [300, 900], add: 380 },
  block: { label: "Block", css: `"Hz Block", ${PLAIN}`, track: 0, w: [400, 400], big: 0.86 },
  din: { label: "Signpost", css: `Bahnschrift, "DIN Alternate", "D-DIN", ${PLAIN}`, track: -0.02, w: [300, 700] },
  mono: { label: "Typewriter", css: 'ui-monospace, "SF Mono", "Cascadia Mono", Consolas, monospace', track: -0.07, w: [300, 700], thin: true },
  system: { label: "My computer's own", css: 'system-ui, -apple-system, "Segoe UI", sans-serif', track: -0.025, w: [200, 800] },
};
/* The same for numbers. They're all equally wide, so where words can sit close
   together, the zeros of 7:00 would touch. More so the thicker they are. */
export const spacing = (f, weight = 340) => +((f.dig ?? f.track) + Math.max(0, weight - 370) * (f.swell || 0)).toFixed(4);
const named = (n) => `"${String(n).replace(/["\\;{}<>]/g, "").slice(0, 80)}"`;
export function font(key) {
  if (FONTS[key]) return FONTS[key]; const [how, ...rest] = String(key || "").split(":"), v = rest.join(":");
  if (how === "any" && v) return { label: v, css: `${named(v)}, ${PLAIN}`, track: -0.02, w: [100, 900] };
  if (how === "file" && v) { load(v); return { label: names.get(v) || "Your font", css: `${named("hzf-" + v)}, ${PLAIN}`, track: -0.02, w: [100, 900] }; }
  return FONTS.wide;
}

/* Your own font files, kept beside the wallpapers. */
const names = new Map(), loading = new Map();
let arrived = () => {}; export const onFont = (fn) => { arrived = fn; };
/* Every font the page is using right now, ready to be measured. */
export const fontsHere = async () => { await Promise.all(loading.values()); await document.fonts.ready; };
function load(id) {
  if (loading.has(id)) return; loading.set(id, (async () => {
    try { const r = await walls.get("font:" + id); if (!r) return; names.set(id, r.name); const f = new FontFace("hzf-" + id, await r.blob.arrayBuffer(), { weight: "100 900" }); document.fonts.add(await f.load()); arrived(); } catch (e) { console.warn("[Horizon] font", e?.message || e); }
  })());
}
export async function addFont(file) {
  const buf = await file.arrayBuffer(); try { await new FontFace("hz-test", buf).load(); } catch { throw new Error("That file couldn't be opened as a font. Try a TTF, OTF or WOFF2."); }
  const id = Date.now().toString(36), name = file.name.replace(/\.\w+$/, "").replace(/[-_]+/g, " ").slice(0, 40); await walls.put({ id: "font:" + id, name, blob: new Blob([buf]), added: Date.now() }); names.set(id, name); return "file:" + id;
}
export async function myFonts() { try { return (await walls.all()).filter((r) => r.id.startsWith("font:")).map((r) => { names.set(r.id.slice(5), r.name); return { key: "file:" + r.id.slice(5), label: r.name }; }); } catch { return []; } }
export const dropFont = (key) => walls.del("font:" + key.slice(5));
/* Is a font by this name on the computer? If it is, some letters come out a
   different width than they do in both of these. */
export function hasFont(name) {
  const x = document.createElement("canvas").getContext("2d"), text = "mmmmWWiillQ10@&"; const wide = (f) => { x.font = `72px ${f}`; return x.measureText(text).width; };
  return ["monospace", "serif", "sans-serif"].some((b) => wide(`${named(name)}, ${b}`) !== wide(b));
}
export const used = () => new Set([state.font, ...state.pieces.map((p) => p.font).filter(Boolean)]);
