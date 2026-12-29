/* ════════════════════════════════════════════════════════════════════
   Horizon AI Signal — picture labels, and opening files

   Nobody can reliably tell an AI picture from a photo by looking at pixels,
   so this doesn't pretend to. It reads the labels picture tools put inside
   the file:
     • Content Credentials (C2PA), used by OpenAI, Google, Adobe, Microsoft
       and several camera makers
     • the IPTC "digital source type" news agencies use, also written by
       Midjourney, Meta and others
     • China's mandatory AIGC label
     • settings that Stable Diffusion, ComfyUI, InvokeAI and NovelAI save
   A label is good evidence. No label means nothing: most sites strip them.
   It reads what a label says, but doesn't check its signature.
   ════════════════════════════════════════════════════════════════════ */
(function () {
  "use strict";
  if (globalThis.HZFiles) return;
  const latin = (b) => new TextDecoder("latin1").decode(b), utf8 = (b) => new TextDecoder().decode(b);
  const inflate = async (b, how) => new Uint8Array(await new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream(how))).arrayBuffer());

  /* ── Taking a file apart ── Only the parts that hold notes, never the pixels. */
  async function notes(u) {
    const v = new DataView(u.buffer, u.byteOffset, u.byteLength), out = [], add = (kind, bytes, key = "") => out.push({ kind, key, text: kind === "text" ? utf8(bytes) : latin(bytes), bytes }), tag = (i) => latin(u.subarray(i, i + 4)); let type = "";
    if (u[0] === 0xff && u[1] === 0xd8) {
      type = "JPEG"; let i = 2;
      while (i + 4 < u.length && u[i] === 0xff) {
        const m = u[i + 1]; if (m === 0xff) { i++; continue; } if (m === 0xda || m === 0xd9) break; const n = v.getUint16(i + 2), d = u.subarray(i + 4, i + 2 + n), head = latin(d.subarray(0, 36));
        if (m === 0xe1 && head.startsWith("Exif")) add("exif", d.subarray(6)); else if (m === 0xe1 && head.startsWith("http://ns.adobe.com/x")) add("xmp", d); else if (m === 0xeb) add("c2pa", d); else if (m === 0xed) add("iptc", d); else if (m === 0xfe) add("text", d, "Comment"); i += 2 + n;
      }
    } else if (u[0] === 0x89 && tag(0).endsWith("PNG")) {
      type = "PNG"; let i = 8;
      while (i + 12 <= u.length) {
        const n = v.getUint32(i), t = tag(i + 4), d = u.subarray(i + 8, i + 8 + n), z = d.indexOf(0), key = z > 0 ? latin(d.subarray(0, z)) : "";
        if (t === "caBX") add("c2pa", d); else if (t === "eXIf") add("exif", d); else if (t === "tEXt") add(/xmp/i.test(key) ? "xmp" : "text", d.subarray(z + 1), key);
        else if (t === "zTXt") add("text", await inflate(d.subarray(z + 2), "deflate").catch(() => new Uint8Array()), key);
        else if (t === "iTXt") { const packed = d[z + 1]; let j = z + 3; j = d.indexOf(0, j) + 1; j = d.indexOf(0, j) + 1; const body = d.subarray(j); add(/xmp/i.test(key) ? "xmp" : "text", packed ? await inflate(body, "deflate").catch(() => new Uint8Array()) : body, key); }
        if (t === "IEND") break; i += 12 + n;
      }
    } else if (tag(0) === "RIFF" && tag(8) === "WEBP") {
      type = "WebP"; for (let i = 12; i + 8 <= u.length; ) { const t = tag(i), n = v.getUint32(i + 4, true), d = u.subarray(i + 8, i + 8 + n); if (t === "C2PA") add("c2pa", d); else if (t === "XMP ") add("xmp", d); else if (t === "EXIF") add("exif", latin(d.subarray(0, 4)) === "Exif" ? d.subarray(6) : d); i += 8 + n + (n & 1); }
    } else if (tag(4) === "ftyp" || /^GIF8/.test(tag(0)) || /^(?:II\*|MM\0)/.test(tag(0))) {
      type = tag(4) === "ftyp" ? { avif: "AVIF", avis: "AVIF", heic: "HEIC", heix: "HEIC", mif1: "HEIF" }[tag(8)] || "HEIF" : /^GIF/.test(tag(0)) ? "GIF" : "TIFF";
      // Notes can sit anywhere in these. Look for the way each kind begins.
      const all = latin(u); for (const [kind, from, to] of [["xmp", "<x:xmpmeta", "</x:xmpmeta>"], ["c2pa", "jumb", ""]]) { const a = all.indexOf(from); if (a >= 0) { const b = to ? all.indexOf(to, a) : -1; add(kind, u.subarray(a, b > 0 ? b + to.length : Math.min(u.length, a + 262144))); } } const e = all.indexOf("Exif\0\0"); if (e >= 0) add("exif", u.subarray(e + 6, e + 65536)); if (type === "TIFF") add("exif", u);
    }
    return { type, notes: out };
  }
  /* The camera's own notes: maker, model, program and date. */
  function camera(b) {
    try {
      const v = new DataView(b.buffer, b.byteOffset, b.byteLength), le = b[0] === 0x49, o = {}; const dir = (at) => { const n = v.getUint16(at, le); for (let i = 0; i < n; i++) { const p = at + 2 + i * 12, id = v.getUint16(p, le), type = v.getUint16(p + 2, le), len = v.getUint32(p + 4, le); if (type === 2) { const s = len > 4 ? v.getUint32(p + 8, le) : p + 8; o[id] = latin(b.subarray(s, s + len)).replace(/\0.*$/s, "").trim(); } else if (id === 0x8769) o.more = v.getUint32(p + 8, le); } };
      dir(v.getUint32(4, le)); if (o.more) dir(o.more); const make = (o[0x10f] || "").replace(/\s*(?:corporation|imaging corp\.?|co\.,? ?ltd\.?|electronics)$/i, ""), model = o[0x110] || "";
      return { name: model ? (model.toLowerCase().startsWith(make.toLowerCase().split(" ")[0]) ? model : `${make} ${model}`).trim() : "", program: o[0x131] || "", when: (o[0x9003] || "").slice(0, 10).replace(/:/g, "-") };
    } catch { return { name: "", program: "", when: "" }; }
  }

  const MAKERS = [["OpenAI", /openai|chatgpt|dall[^a-z]{0,2}e|gpt-?image|\bsora\b/i], ["Adobe Firefly", /firefly/i], ["Google", /made with google ai|google[ _](?:generative|c2pa|llc)|\bimagen\b|gemini|nano ?banana/i], ["Microsoft", /microsoft[ _](?:responsible|designer|corp)|bing image creator|copilot/i], ["Midjourney", /midjourney|job id: ?[0-9a-f]{8}-/i], ["Stability AI", /stability[ ._]?ai|stable image/i], ["Black Forest Labs", /black forest labs|\bflux[ .\d_-]/i], ["Meta AI", /imagined? with (?:meta )?ai|meta ai/i], ["xAI", /\bx\.?ai\b|\bgrok\b/i], ["ByteDance", /seedream|jimeng|doubao|bytedance|douyin/i], ["Alibaba", /\bqwen\b|tongyi|\bwanx?\b/i], ["Amazon", /amazon[ _](?:titan|nova|bedrock)/i], ["Ideogram", /ideogram/i], ["Recraft", /recraft/i], ["Leonardo.Ai", /leonardo\.?ai/i], ["Canva", /\bcanva\b/i], ["Shutterstock", /shutterstock/i], ["Getty Images", /getty ?images/i]];
  const unxml = (t) => t.replace(/&quot;|&#34;/g, '"').replace(/&apos;|&#39;/g, "'").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&amp;/g, "&");

  /* What the labels say. verdict: ai, partly, maybe, camera, none */
  async function picture(buf) {
    const u = new Uint8Array(buf), { type, notes: list } = await notes(u); if (!type) return { type: "", verdict: "unknown", lines: ["This kind of picture can't be read. JPEG, PNG, WebP, AVIF, HEIC and GIF work."] };
    const of = (k) => list.filter((n) => n.kind === k), join = (k) => of(k).map((n) => n.text).join("\n"), c2pa = join("c2pa"), signed = /c2pa/i.test(c2pa), xmp = unxml(join("xmp").includes("\u00C3") ? of("xmp").map((n) => utf8(n.bytes)).join("\n") : join("xmp")), exif = join("exif").replace(/\0/g, ""), iptc = join("iptc"), said = new Set(), lines = [];
    // In Content Credentials the next field's length byte sits right against the word, so don't look for a word boundary.
    const labels = (t) => [...t.matchAll(/compositeWithTrainedAlgorithmicMedia|trainedAlgorithmicMedia|compositeSynthetic|digitalCapture|computationalCapture/gi)].map((m) => m[0].toLowerCase());
    for (const l of [...labels(c2pa), ...labels(xmp), ...labels(iptc), ...of("text").flatMap((n) => labels(n.text))]) said.add(l);
    const shot = said.has("digitalcapture") || said.has("computationalcapture"); let verdict = said.has("compositewithtrainedalgorithmicmedia") || (said.has("trainedalgorithmicmedia") && shot) || said.has("compositesynthetic") ? "partly" : said.has("trainedalgorithmicmedia") ? "ai" : shot && signed ? "camera" : "none", prompt = "", by = "";
    const everything = [c2pa, xmp, iptc, exif, ...of("text").map((n) => n.key + ": " + n.text)].join("\n"), maker = MAKERS.find(([, re]) => re.test(c2pa)) || MAKERS.find(([, re]) => re.test(everything));
    if (/made with google ai/i.test(everything) && verdict === "none") { verdict = "ai"; lines.push("Its credit line says “Made with Google AI”"); }
    // Settings the open image tools leave in the file, prompt and all
    const text = (k) => of("text").find((n) => k.test(n.key))?.text || "", sd = [text(/^parameters$/i), exif, text(/^comment$/i)].find((t) => /\bSteps: \d+/.test(t) && /Sampler:|CFG scale:|Seed:/.test(t));
    if (sd) { by = "Stable Diffusion"; prompt = sd.slice(sd.search(/UNICODE/) + 1 ? sd.search(/UNICODE/) + 7 : 0).split(/Negative prompt:|Steps: \d+/)[0].trim(); lines.push("Its Stable Diffusion settings are still inside the file"); }
    else if (/"class_type"/.test(text(/^prompt$/i)) || text(/^workflow$/i)) { by = "ComfyUI"; prompt = (text(/^prompt$/i).match(/"text":\s*"((?:[^"\\]|\\.){3,400})"/) || [])[1] || ""; lines.push("Its ComfyUI recipe is still inside the file"); }
    else if (text(/^(?:invokeai_metadata|sd-metadata|dream)$/i)) { by = "InvokeAI"; prompt = (text(/^invokeai_metadata$/i).match(/"positive_prompt":\s*"((?:[^"\\]|\\.)*)"/) || [])[1] || ""; lines.push("Its InvokeAI settings are still inside the file"); }
    else if (/novelai/i.test(text(/^software$/i))) { by = "NovelAI"; prompt = text(/^description$/i); lines.push("It says NovelAI made it"); }
    if (by) verdict = "ai"; else if (maker && verdict !== "none" && verdict !== "camera") by = maker[0];
    // China's rule: every AI picture carries {"AIGC": {"Label": "1", …}}. 1 is yes, 2 and 3 are "probably".
    const aigc = unxml(everything).match(/AIGC[\s\S]{0,60}?["']?Label["']?\s*[:=]\s*["']?(\d)/); if (aigc) { lines.push("Carries the label China requires on AI-made pictures"); if (aigc[1] === "1") verdict = verdict === "partly" ? "partly" : "ai"; else if (verdict === "none") verdict = "maybe"; }
    if (signed) lines.unshift(verdict === "camera" ? "Content Credentials: taken with a camera" : verdict === "partly" ? "Content Credentials: edited with AI" : verdict === "ai" ? "Content Credentials: made with AI" : "Has Content Credentials, but they don't mention AI"); else if (said.size && (verdict === "ai" || verdict === "partly")) lines.unshift(verdict === "ai" ? "Labeled as made by AI, the way news agencies do it (IPTC)" : "Labeled as partly made with AI (IPTC)");
    if (/"--(?:ar|v|stylize)\b| --(?:ar|v|niji|stylize) [\d:.]+/.test(xmp + iptc + text(/^description$/i)) && !prompt) prompt = ((xmp + "\n" + text(/^description$/i)).match(/([^<>\n]{4,400}?) --(?:ar|v|niji|stylize)\b/) || [])[1]?.trim() || "";
    const cam = camera(of("exif")[0]?.bytes || new Uint8Array()); if (cam.name) lines.push(`Its details say ${cam.name}${cam.when ? `, ${cam.when}` : ""}${verdict === "camera" ? "" : ". Anyone can type those in"}`); if (cam.program && !by && !cam.name) lines.push(`Last saved with ${cam.program.slice(0, 40)}`);
    return { type, verdict, by, signed, prompt: prompt.replace(/\\n/g, " ").replace(/\s+/g, " ").slice(0, 320), lines };
  }

  /* ── Reading documents ── Word and OpenDocument files are zips with the words in one XML file. */
  async function unzip(u, want) {
    const v = new DataView(u.buffer, u.byteOffset, u.byteLength); let e = u.length - 22; while (e >= 0 && v.getUint32(e, true) !== 0x06054b50) e--; if (e < 0) return null; let p = v.getUint32(e + 16, true);
    for (let i = v.getUint16(e + 10, true); i > 0; i--) { const how = v.getUint16(p + 10, true), size = v.getUint32(p + 20, true), n = v.getUint16(p + 28, true), at = v.getUint32(p + 42, true), name = utf8(u.subarray(p + 46, p + 46 + n)); if (name === want) { const from = at + 30 + v.getUint16(at + 26, true) + v.getUint16(at + 28, true), d = u.subarray(from, from + size); return utf8(how ? await inflate(d, "deflate-raw") : d); } p += 46 + n + v.getUint16(p + 30, true) + v.getUint16(p + 32, true); }
    return null;
  }
  async function words(file) {
    const name = file.name.toLowerCase(), odt = name.endsWith(".odt"); if (/\.pdf$/.test(name)) throw new Error("PDFs can't be opened here. Open it in a tab, select some text, right-click it and choose “Check this for AI writing”."); if (/\.(?:doc|pages|rtf)$/.test(name)) throw new Error("Save it as a .docx first, or paste the text.");
    if (/\.x?html?$/.test(name) || file.type === "text/html") { const doc = new DOMParser().parseFromString(await file.text(), "text/html"); doc.querySelectorAll("script, style, template, noscript").forEach((e) => e.remove()); return globalThis.HZKit?.article(doc).text || (doc.body?.textContent || "").replace(/[ \t]+/g, " ").replace(/\s*\n\s*/g, "\n").trim(); }
    if (!/\.docx$/.test(name) && !odt) return (await file.text()).replace(/\r/g, "");
    const xml = await unzip(new Uint8Array(await file.arrayBuffer()), odt ? "content.xml" : "word/document.xml").catch(() => null); if (!xml) throw new Error("That file couldn't be opened. Try pasting the text instead.");
    const doc = new DOMParser().parseFromString(xml, "text/xml"); if (odt) return [...doc.getElementsByTagName("*")].filter((e) => /^text:(?:p|h)$/.test(e.nodeName)).map((e) => e.textContent.trim()).filter(Boolean).join("\n\n");
    return [...doc.getElementsByTagName("w:p")].map((p) => [...p.getElementsByTagName("*")].map((e) => (e.nodeName === "w:t" ? e.textContent : /^w:(?:tab|br|cr)$/.test(e.nodeName) ? " " : "")).join("").trim()).filter(Boolean).join("\n\n");
  }
  globalThis.HZFiles = { picture, words, isPicture: (f) => /^image\//.test(f.type) || /\.(?:jpe?g|png|webp|avif|heic|heif|gif|tiff?)$/i.test(f.name || "") };
  if (typeof module !== "undefined" && module.exports) module.exports = globalThis.HZFiles;
})();
