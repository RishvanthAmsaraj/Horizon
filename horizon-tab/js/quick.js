/* Instant answers while you type: sums, percentages, units and world time.
   All worked out here. Nothing is looked up or sent. */

/* ── Sums ── a small parser, because extensions (rightly) can't eval() */
function sum(src) {
  const t = src.toLowerCase().replace(/\s+/g, "").replace(/×|x(?=[\d(])/g, "*").replace(/÷/g, "/").replace(/,(?=\d{3}(\D|$))/g, "").replace(/π/g, "pi").match(/\d+\.?\d*(?:e[+-]?\d+)?|\.\d+|sqrt|pi|[-+*/^()%!]/g);
  if (!t || t.join("").length !== src.toLowerCase().replace(/\s+/g, "").replace(/,(?=\d{3}(\D|$))/g, "").replace(/π/g, "pi").length) return null;
  let i = 0;
  const atom = () => {
    const k = t[i++];
    if (k === "(") { const v = add(); if (t[i++] !== ")") throw 0; return v; }
    if (k === "-") return -power(); if (k === "+") return power();
    if (k === "sqrt") return Math.sqrt(atom()); if (k === "pi") return Math.PI;
    if (k === undefined || isNaN(k)) throw 0; return +k;
  };
  const post = () => { let v = atom(); while (t[i] === "%" && !/^[\d.(]|sqrt|pi/.test(t[i + 1] || "")) { i++; v /= 100; } while (t[i] === "!") { i++; if (v < 0 || v > 170 || v % 1) throw 0; let f = 1; for (let n = 2; n <= v; n++) f *= n; v = f; } return v; };
  const power = () => { const v = post(); if (t[i] === "^") { i++; return v ** power(); } return v; };
  const mul = () => { let v = power(); for (;;) { if (t[i] === "*") { i++; v *= power(); } else if (t[i] === "/") { i++; v /= power(); } else if (t[i] === "%") { i++; v %= power(); } else if (t[i] === "(") v *= power(); else return v; } };
  const add = () => { let v = mul(); for (;;) { const op = t[i]; if (op !== "+" && op !== "-") return v; i++; const at = i, b = mul(), pct = t[i - 1] === "%" && i - at === 2; v = op === "+" ? v + (pct ? v * b : b) : v - (pct ? v * b : b); } };
  try { const v = add(); return i === t.length && Number.isFinite(v) ? v : null; } catch { return null; }
}
const show = (v) => (Math.abs(v) >= 1e15 || (v && Math.abs(v) < 1e-6) ? v.toPrecision(6) : (+v.toPrecision(12)).toLocaleString(undefined, { maximumFractionDigits: Math.abs(v) < 1 ? 6 : 4 }));

/* ── Units ── each: names, size in the group's base unit, short label */
const U = [
  ["length", [["mm millimeter millimetre", 0.001, "mm"], ["cm centimeter centimetre", 0.01, "cm"], ["m meter metre", 1, "m"], ["km kilometer kilometre", 1000, "km"], ["in inch inches", 0.0254, "in"], ["ft foot feet", 0.3048, "ft"], ["yd yard", 0.9144, "yd"], ["mi mile", 1609.344, "mi"], ["nmi nautical", 1852, "nmi"]]],
  ["mass", [["mg milligram", 1e-6, "mg"], ["g gram", 0.001, "g"], ["kg kilo kilogram", 1, "kg"], ["oz ounce", 0.028349523125, "oz"], ["lb lbs pound", 0.45359237, "lb"], ["st stone", 6.35029318, "st"], ["t tonne", 1000, "t"], ["ton", 907.18474, "US tons"]]],
  ["volume", [["ml milliliter millilitre", 0.001, "ml"], ["l liter litre", 1, "L"], ["tsp teaspoon", 0.00492892159375, "tsp"], ["tbsp tablespoon", 0.01478676478125, "tbsp"], ["floz fl-oz", 0.0295735295625, "fl oz"], ["cup", 0.2365882365, "cups"], ["pt pint", 0.473176473, "pt"], ["qt quart", 0.946352946, "qt"], ["gal gallon", 3.785411784, "gal"]]],
  ["speed", [["mph", 0.44704, "mph"], ["kph kmh km/h", 1 / 3.6, "km/h"], ["m/s mps", 1, "m/s"], ["kn knot", 0.514444, "knots"]]],
  ["data", [["b byte", 1, "bytes"], ["kb kilobyte", 1e3, "KB"], ["mb megabyte", 1e6, "MB"], ["gb gigabyte", 1e9, "GB"], ["tb terabyte", 1e12, "TB"], ["mib", 1048576, "MiB"], ["gib", 1073741824, "GiB"]]],
  ["time", [["s sec second", 1, "s"], ["min minute", 60, "min"], ["h hr hour", 3600, "h"], ["day", 86400, "days"], ["week wk", 604800, "weeks"], ["month", 2629800, "months"], ["year yr", 31557600, "years"]]],
];
const TEMP = { c: "c", celsius: "c", centigrade: "c", f: "f", fahrenheit: "f", k: "k", kelvin: "k" };
const UNIT = new Map(); for (const [g, list] of U) for (const [names, size, lab] of list) for (const n of names.split(" ")) { UNIT.set(n, { g, size, lab }); if (n.length > 2 && !n.endsWith("s")) UNIT.set(n + "s", { g, size, lab }); }
function units(q) {
  const m = q.toLowerCase().replace(/°/g, "").match(/^(?:convert\s+)?(-?[\d.,]+)\s*([a-z/-]+(?:\s?oz)?)\s+(?:in|to|as|into)\s+([a-z/-]+(?:\s?oz)?)$/); if (!m) return null;
  const n = parseFloat(m[1].replace(/,/g, "")), a = m[2].replace(" ", ""), b = m[3].replace(" ", ""); if (!Number.isFinite(n)) return null;
  if (TEMP[a] && TEMP[b]) { const c = { c: n, f: (n - 32) / 1.8, k: n - 273.15 }[TEMP[a]], v = { c, f: c * 1.8 + 32, k: c + 273.15 }[TEMP[b]]; return `${show(+v.toFixed(1))} ${TEMP[b] === "k" ? "K" : "°" + TEMP[b].toUpperCase()}`; }
  const x = UNIT.get(a), y = UNIT.get(b); if (!x || !y || x.g !== y.g) return null;
  return `${show((n * x.size) / y.size)} ${y.lab}`;
}

/* ── World time ── "time in tokyo" */
let zones;
const ALIAS = { "san francisco": "America/Los_Angeles", sf: "America/Los_Angeles", seattle: "America/Los_Angeles", california: "America/Los_Angeles", boston: "America/New_York", nyc: "America/New_York", miami: "America/New_York", washington: "America/New_York", pennsylvania: "America/New_York", texas: "America/Chicago", houston: "America/Chicago", dallas: "America/Chicago", india: "Asia/Kolkata", mumbai: "Asia/Kolkata", delhi: "Asia/Kolkata", chennai: "Asia/Kolkata", bangalore: "Asia/Kolkata", beijing: "Asia/Shanghai", china: "Asia/Shanghai", japan: "Asia/Tokyo", korea: "Asia/Seoul", uk: "Europe/London", england: "Europe/London", germany: "Europe/Berlin", france: "Europe/Paris", spain: "Europe/Madrid", italy: "Europe/Rome", utc: "UTC", gmt: "UTC", hawaii: "Pacific/Honolulu" };
function worldTime(q) {
  const m = q.toLowerCase().match(/^(?:what(?:'s| is)? )?(?:the )?(?:current )?time (?:is it )?in ([a-z .'-]{2,30})\??$/); if (!m) return null;
  const want = m[1].trim(); zones ||= Intl.supportedValuesOf?.("timeZone") || [];
  const z = ALIAS[want] || zones.find((x) => x.split("/").pop().replace(/_/g, " ").toLowerCase() === want); if (!z) return null;
  const f = new Intl.DateTimeFormat(undefined, { timeZone: z, hour: "numeric", minute: "2-digit", weekday: "long" });
  return `${f.format(new Date())}`;
}

export function quickAnswer(q) {
  q = q.trim(); const sure = q.endsWith("="); q = q.replace(/\s*=$/, ""); // "7/2=" is a sum; "7/2" could be a date
  if ((q.length < 3 && !/^\d!$/.test(q)) || q.length > 80) return null;
  let v = units(q) || worldTime(q); if (v) return v;
  const pct = q.match(/^([\d.]+)\s*%\s*(of|off)\s*([\d.,]+)$/i);
  if (pct) { const p = +pct[1] / 100, n = parseFloat(pct[3].replace(/,/g, "")); v = pct[2].toLowerCase() === "of" ? p * n : n * (1 - p); return Number.isFinite(v) ? show(v) : null; }
  if (!/\d/.test(q) || !/.[-+*/^%×÷x!]|sqrt/i.test(q) || /[a-wyz]{2,}/i.test(q.replace(/sqrt|pi/gi, ""))) return null;
  if (!sure && /^\d{1,4}[-/]\d{1,2}([-/]\d{1,4})?$/.test(q) || /^[\d-]+$/.test(q) && /^\d{3}-/.test(q)) return null; // a date or phone number, not a sum
  v = sum(q); return v === null ? null : show(v);
}
