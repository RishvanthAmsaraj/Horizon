/* What each piece lets you change, for the style card and Settings. */
import { state, save } from "./store.js";
import { esc, ICON, debounce } from "./util.js";
import { sw, seg, range, choose, text, color, tint, looks, fonts, own, head, px, surfaces } from "./controls.js";
import { KINDS } from "./pieces.js";
import { font, FONTS } from "./fonts.js";
import { findPlaces } from "./weather.js";
import { uses24, DAYS, dayText } from "./clock.js";
import { use, openSettings } from "../tab.js";

export const ABOUT = {
  clock: "The time, as digits or a dial", greeting: "Good morning, by name", date: "Today", name: "The engine or AI you've picked, in big letters", text: "Any words you like",
  weather: "Right now, in a small pill", forecast: "The next hours and the week", search: "The web, AI chats and stores", links: "A shelf of your favorite sites", buttons: "Notes, arranging, wallpaper, settings",
  note: "A page to jot on", todo: "Things to tick off", calendar: "The month at a glance", world: "The time in other cities", countdown: "Days until something", timer: "Focus, then take a break",
};
const go = (label, page) => own(label, () => `<div class="rowline"><button type="button" class="btn" data-go>${esc(label)}</button></div>`, (e) => (e.querySelector("[data-go]").onclick = () => openSettings(page)), "", { bare: true });

/* Pick a city by name; used for clocks elsewhere. */
export const cityPicker = (label, now, chosen, clear) => own(label, () => `<div class="top"><span>${esc(label)}</span>${now() ? `<button type="button" class="btn quiet" data-none>${esc(clear)}</button>` : ""}</div><input class="field" data-city placeholder="${esc(now() || "Search for a city")}" autocomplete="off" spellcheck="false" aria-label="${esc(label)}"><div class="hits"></div>`, (e, again) => {
  const i = e.querySelector("[data-city]"), hits = e.querySelector(".hits"); e.querySelector("[data-none]")?.addEventListener("click", () => { chosen(null); again(); });
  i.oninput = debounce(async () => { const q = i.value.trim(); if (q.length < 2) return (hits.innerHTML = ""); const found = await findPlaces(q); if (i.value.trim() !== q) return; hits.innerHTML = found?.length ? found.filter((h) => h.zone).map((h, n) => `<button type="button" data-h="${n}">${esc(h.name)}</button>`).join("") : `<p class="tip">${found ? "No city by that name." : "Couldn't reach the place finder."}</p>`; hits.onclick = (ev) => { const h = found.filter((x) => x.zone)[ev.target.closest("[data-h]")?.dataset.h]; if (h) { chosen(h); again(); } }; }, 260);
}, "", { bare: true });

/* A row of names to tick. What's left out is kept in p.hide. */
export const ticks = (p, changed, label, all, tip) => own(label, () => `<div class="top"><span>${esc(label)}</span></div><div class="ticks">${Object.entries(all).map(([k, l]) => `<button type="button" class="pill" role="checkbox" data-k="${k}" aria-checked="${!(p.hide || []).includes(k)}">${l}</button>`).join("")}</div>`, (e, again) => (e.querySelector(".ticks").onclick = (ev) => { const k = ev.target.closest("[data-k]")?.dataset.k; if (!k) return; const h = new Set(p.hide || []); h.has(k) ? h.delete(k) : h.add(k); p.hide = [...h]; if (!h.size) delete p.hide; changed(); again(); }), tip, { bare: true });
// #store
//| const BOX = { mic: "Microphone", toggle: "Arrow" }, OPENS = { modes: "Web, AI chat, Shop", tiles: "Shortcuts", note: "Notes" };
// #full
const BOX = { pick: "Engine", mic: "Microphone", toggle: "Arrow" }, OPENS = { modes: "Web, AI chat, Shop", tiles: "Engines", kinds: "News, images, video", filters: "Filters", styles: "Ways to ask", note: "Notes" };
// #end
/* The first tab of the card: what this piece shows. Keys starting with "=" belong to every piece. */
export function piecesOwn(p, changed) {
  const width = (min, max, def) => range("w", "Width", min, max, 0.5, (v) => Math.round((v / def) * 100) + "%", "", { fallback: def });
  const time = [seg("=clock24", "Hours", [["auto", "Automatic"], ["12", "12 hours"], ["24", "24 hours"]])];
  const DATES = Object.keys(DAYS).map((k) => [k, dayText(new Date(), k)]);
  const LIST = {
    clock: () => [seg("face", "Style", [["row", "Digits"], ["stack", "Stacked"], ["dial", "Dial"]], "", { fallback: "row" }), sw("greet", "Greeting above it"), text("=userName", "Your name", "Used in the greeting", "", { show: () => p.greet, max: 30 }), sw("date", "Date"), choose("day", "Written like", DATES, "", { show: () => p.date, fallback: "" }), sw("over", "Date above the time", "", { show: () => p.date }), sw("caps", "Small capitals", "For the greeting and the date.", { show: () => p.date || p.greet }), ...time, seg("half", "AM and PM", [["", "Small"], ["big", "Large"], ["off", "None"]], "", { show: () => !uses24() && !p.face, fallback: "" }), sw("=clockSeconds", "Seconds"), seg("turn", "When a number changes", [["", "Lift"], ["roll", "Roll"], ["fade", "Fade"], ["none", "Just change"]], "", { show: () => p.face !== "dial", fallback: "" }), cityPicker("Another city", () => p.place, (h) => { if (h) Object.assign(p, { zone: h.zone, place: h.name.split(",")[0] }); else { delete p.zone; delete p.place; } changed(); }, "Back to my time")],
    greeting: () => [text("=userName", "Your name", "Used in the greeting", "", { max: 30 }), sw("caps", "Small capitals")],
    date: () => [choose("day", "Written like", DATES, "", { fallback: p.short ? "short" : "" }), sw("caps", "Small capitals")],
    name: () => [sw("greet", "Greeting above it"), sw("time", "Time and date below it")],
    text: () => [text("words", "Words", "Make something today", "", { max: 300, lines: 2 }), sw("plain", "Small text"), sw("greet", "Greeting above it"), sw("time", "Time and date below it"), { ...width(8, 60, 30), show: () => p.plain }],
    weather: () => [seg("opens", "Opens", [["", "In the middle"], ["beside", "Beside it"]], "", { fallback: "" }), sw("text", "Conditions in words", "", { fallback: true }), sw("range", "High and low"), sw("place", "Name of the place"), go("Place, units and icons", "weather")],
    forecast: () => [sw("hours", "Next hours", "", { fallback: true }), range("days", "Days", 0, 7, 1, (v) => v || "None", "", { fallback: 5 }), sw("more", "Wind, sun, UV and air", "", { fallback: true }), go("Place, units and icons", "weather")],
    search: () => [width(18, 80, 42.5), text("=placeholder", "Words in the empty box", "Search the web", "", { max: 60 }), seg("tiles", "Engines", [["", "Centered"], ["left", "To the left"], ["big", "Large"], ["marks", "Just logos"]], "", { fallback: "" }), ticks(p, changed, "In the box", BOX), ticks(p, changed, "When it opens", OPENS, "Leave out what you never use. Your links, sums and past searches still show as you type."), go("Search settings", "search")],
    links: () => [text("title", "Title", "None", "", { max: 30 }), sw("names", "Names under the icons", "", { fallback: true }), seg("tile", "Behind the icons", [["", "White"], ["glass", "See-through"], ["none", "Nothing"]], "", { fallback: "" }), sw("circles", "Round icons"), range("gap", "Space between them", 0, 3, 0.25, (v) => (v ? Math.round(v * 16) + " px" : "None"), "", { fallback: 0.25 }), sw("swell", "Grow under the mouse", "", { fallback: true }), sw("upright", "One tall column"), { ...width(6, 90, 42.5), show: () => !p.upright }, sw("=linksNewTab", "Open in a new tab"), own("Edit", () => `<div class="rowline"><button type="button" class="btn main" data-edit>${ICON.pencil}Edit links</button></div>`, (e) => (e.querySelector("[data-edit]").onclick = async () => { (await use("arrange")).stop(); (await use("links-edit")).toggleEditing(true, p.id); }), "", { bare: true })],
    buttons: () => [ticks(p, changed, "Show", { notes: "Notes", arrange: "Arrange", wall: "Wallpaper", settings: "Settings" }, "Whatever you leave out is still there when you right-click the page."), sw("upright", "One tall column")],
    note: () => [text("title", "Title", "None", "", { max: 30 }), width(10, 60, 20), range("tall", "Height", 6, 40, 0.5, (v) => Math.round((v / 15) * 100) + "%", "", { fallback: 15 })],
    todo: () => [text("title", "Title", "To do", "", { max: 30 }), width(12, 50, 20), range("tall", "Height", 8, 40, 0.5, (v) => Math.round((v / 16) * 100) + "%", "", { fallback: 16 })],
    calendar: () => [seg("start", "Weeks start on", [["auto", "Automatic"], ["0", "Sunday"], ["1", "Monday"]], "", { fallback: "auto" }), sw("weeks", "Week numbers")],
    world: () => [own("Cities", () => `<div class="srcs">${(p.cities || []).map((c, i) => `<div class="one"><span class="nm">${esc(c.name)}</span><button type="button" class="round" data-x="${i}" aria-label="Remove ${esc(c.name)}">${ICON.trash}</button></div>`).join("")}</div>`, (e, again) => (e.onclick = (ev) => { const x = ev.target.closest("[data-x]"); if (!x) return; p.cities.splice(+x.dataset.x, 1); changed(); again(); })), cityPicker("Add a city", () => "", (h) => { p.cities = [...(p.cities || []), { name: h.name.split(",")[0], zone: h.zone }].slice(0, 10); changed(); }, ""), sw("across", "Side by side"), ...time],
    countdown: () => [text("title", "What for", "Finals", "", { max: 40 }), text("to", "Date", "", "", { type: "date" }), text("at", "Time", "", "", { type: "time" })],
    timer: () => [range("work", "Focus", 5, 90, 5, (v) => v + " min", "", { fallback: 25 }), range("pause", "Break", 1, 30, 1, (v) => v + " min", "", { fallback: 5 }), sw("chime", "Soft chime at the end", "", { fallback: true })],
  };
  return LIST[p.t]?.() || [];
}

/* The second tab: what it's made of. `page`: for everything at once. */
export function surface({ page = false, p } = {}) {
  const bare = p && KINDS[p.t]?.bare, now = () => (page ? state.surface : p.bg || (bare ? "" : state.surface)), glassy = () => ["glass", "blur", ""].includes(now()), bends = () => now() === "glass" || (now() === "" && state.surface === "glass"), any = () => now() !== "none", inherit = (v) => ({ fallback: v }), T = () => (page ? state.tint : p.tint || state.tint);
  return [
    looks(page ? "surface" : "bg", page ? "Behind every piece" : "Background", page ? surfaces("").slice(1) : surfaces(bare ? "Auto" : "Like the page"), bare ? "Auto adds only what it takes to read the words on this wallpaper." : ""),
    tint("tint", "Tint", "", { show: any, none: page || !state.tint ? "No tint" : "Same as the page" }), range("tintAmount", "Strength", 5, 100, 1, (v) => v + "%", "", { show: () => any() && !!T(), ...inherit(page ? 40 : p.tint ? 40 : state.tintAmount) }),
    range("glass", "Clear or solid", 0, 100, 1, (v) => (v < 15 ? "Clear" : v > 85 ? "Solid" : v + "%"), page ? "Over a busy or bright wallpaper things go more solid by themselves, just enough to stay readable." : "", { show: () => glassy(), ...inherit(state.glass) }),
    range(page ? (state.surface === "blur" ? "glassBlur" : "frost") : "blur", bends() ? "Frost" : "Blur", 0, 60, 1, px, "", { show: glassy, ...inherit(bends() ? state.frost : state.glassBlur) }),
    range("bend", "Edge bend", 0, 100, 1, (v) => (v ? v + "%" : "Flat"), page ? "How strongly the rim bends what's behind it." : "", { show: bends, ...inherit(state.bend) }),
    range("round", "Corners", 0, 100, 1, (v) => (v < 4 ? "Square" : v + "%"), "", { show: any, ...inherit(state.round) }),
    range("edge", "Edge line", 0, 100, 1, (v) => (v ? v + "%" : "None"), "", { show: any, ...inherit(state.edge) }), range("depth", "Shadow underneath", 0, 100, 1, (v) => (v ? v + "%" : "None"), "", { show: () => any() && now() !== "line", ...inherit(state.depth) }),
    seg("shapes", "Buttons and choices", page ? [["fill", "Filled"], ["line", "Outlined"]] : [["", "Like the page"], ["fill", "Filled"], ["line", "Outlined"]], page ? "Outlined is how the first Horizon looked." : "", { show: () => page || ["search", "todo", "calendar", "timer", "note"].includes(p.t), fallback: page ? "fill" : "" }),
    ...(page ? [] : [range("op", "Faded", 15, 100, 1, (v) => (v > 99 ? "Not at all" : 100 - v + "%"), "", { fallback: 100 }), sw("quiet", "Hide until I move the mouse", "", { show: () => p.t !== "search" })]),
  ];
}
export const SHADES = [["auto", "Only as much as it takes"], ["off", "None"], ["soft", "Soft"], ["strong", "Strong"]];
/* The third: its letters. */
export function lettering(p) {
  const f = () => font(p.font || state.font), big = ["clock", "name", "text"].includes(p.t) && !p.plain && p.face !== "dial";
  return [
    seg("letters", "Letters", [["", "Solid"], ["glass", "Liquid glass"]], "", { show: () => big, fallback: "" }), range("milk", "Clear or white", 0, 100, 1, (v) => (v < 12 ? "Clear" : v > 88 ? "White" : v + "%"), "Left alone, it's as white as the wallpaper asks for.", { show: () => big && p.letters === "glass", fallback: 60 }),
    choose("shadow", "Shade behind the words", [["", "Same as the page"], ...SHADES], "", { fallback: "" }),
    range("s", "Size", 0.5, 3.5, 0.05, (v) => Math.round(v * 100) + "%", "", { fallback: 1 }),
    range("weight", "Weight", f().w[0], Math.max(f().w[1], f().w[0] + 1), 10, (v) => (v < 300 ? "Thin" : v < 400 ? "Light" : v < 500 ? "Regular" : v < 600 ? "Medium" : "Bold"), "", { show: () => f().w[1] > f().w[0], fallback: big ? 380 : 500 }),
    tint("ink", "Color", "", { none: "White, or black where that reads better" }),
    seg("align", "Line up", [["", "Auto"], ["left", "Left"], ["center", "Middle"], ["right", "Right"]], "", { show: () => KINDS[p.t]?.bare, fallback: "" }),
    fonts("font", "Font", "", { first: "Same as the page", inherit: () => state.font }),
  ];
}
export { FONTS, head, choose, color, save };
