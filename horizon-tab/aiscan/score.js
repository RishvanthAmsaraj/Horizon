/* ════════════════════════════════════════════════════════════════════
   Horizon AI Signal — scorer (v4, trained)
   ════════════════════════════════════════════════════════════════════
   Estimates how much a piece of English writing reads like it came from an
   AI chat. Runs entirely on this computer: no model download, no requests.

   HOW IT WORKS
   Three things, all in this file and all readable:
     1. Leftovers: codes, blanks and lines that get pasted along with a
        chat's answer. Nearly certain, in any language, but rare.
     2. Patterns: how words are strung together once the topic is taken out.
     3. 157 habits: sentence rhythm, punctuation, everyday word choices,
        stock phrases.
   2 and 3 were learned from about 13,700 texts: people's essays, news,
   how-tos, Wikipedia, Reddit, reviews, letters, student papers and blogs,
   and writing from 100+ versions of AI models, 2023 to December 2026.

   WHAT CHANGED FROM v3
   v3 had only the habits. With patterns it catches 78 instead of 69 of every
   100 AI texts at half a page, and flags 4 instead of 3 of every 100 people's.

   WHAT IT CAN'T DO
   Prove anything. It misses a lot of short, polished or edited AI writing,
   and sometimes flags careful, formal human writing. Scores are set so that
   65 is where about 4 in 100 human texts land by mistake ("Balanced").
   Results and method: see docs/AI-SIGNAL.md in the repository.
   ════════════════════════════════════════════════════════════════════ */
(function (root) {
  "use strict";

  /* ── Reading ── */
  const clean = (t) => String(t || "").slice(0, 60000)
    .replace(/[\u201C\u201D\u201E\u00AB\u00BB]/g, '"').replace(/[\u2018\u2019\u201A`]/g, "'").replace(/\u2026/g, "...")
    .replace(/[\u00A0\u2002-\u200A]/g, " ").replace(/[\u200B-\u200D\uFEFF]/g, "").replace(/\*\*|__/g, "").replace(/[ \t]+/g, " ").trim();
  const split = (t) => t.split(/(?<=[.!?]["')\]]?)\s+(?=["'(\[]?[A-Z0-9])|\n+/).map((s) => s.trim()).filter((s) => /[a-z]/i.test(s));

  /* Words that act alike, counted together */
  const GROUPS = {
    fps: "i me my mine myself i'm i've i'd i'll", fpp: "we us our ours we're we've we'll", sp: "you your yours you're you've you'll",
    hedge: "very really just actually pretty quite maybe probably basically literally honestly stuff thing things lot lots bit kinda sorta guess anyway yeah ok okay well got get getting",
    conj: "but so because though although yet since until unless",
    conn: "additionally furthermore moreover however overall therefore thus consequently nevertheless nonetheless similarly ultimately notably importantly specifically meanwhile",
    modal: "can may could might", modal2: "would will should must shall",
    focal: "delve delves delving showcase showcases showcasing underscore underscores underscoring crucial pivotal vital intricate intricacies meticulous meticulously realm tapestry testament multifaceted nuanced comprehensive robust seamless seamlessly leverage leverages leveraging foster fosters fostering enhance enhances enhancing enhanced ensure ensures ensuring navigate navigating navigates landscape vibrant bustling embark embarking elevate resonate resonates holistic myriad plethora harness harnessing invaluable paramount profound profoundly transformative streamline empowering empower empowers compelling captivating endeavor endeavors align aligns noteworthy insightful insights valuable unwavering relentless solace poignant cornerstone beacon intertwined interplay illuminate illuminates grappling evolving timeless enduring",
  };
  const SETS = Object.fromEntries(Object.entries(GROUPS).map(([k, v]) => [k, new Set(v.split(" "))]));
  const OPENERS = new Set("while by with in".split(" "));

  /* Stock phrases, with how much more often AI writes them than people do
     (log scale, measured). Shown to the reader as reasons. */
  const PHRASES = /*PHRASES*/[
    [3,"newfound"], [3.0,"unwavering"], [2.9,"foster(?:ing|s|ed)? (?:a|an) (?:sense|culture|spirit|environment|more)"],
    [2.9,"navigat(?:e|ing|es|ed) (?:the|these|this|those|life's)(?: \\w+)? (?:complexities|nuances|intricacies|challenges|complex\\w*|landscape|world|uncertaint\\w+)"],
    [2.7,"highlight(?:s|ing|ed)? the (?:importance|need|significance|potential|complexity)"], [2.7,"grappl(?:e|es|ing|ed) with"],
    [2.6,"a (?:powerful |stark |gentle |poignant )?reminder (?:that|of)"], [2.6,"delv(?:e|es|ed|ing) (?:in|into|deeper)"],
    [2.5,"(?:serve|serves|served|serving) as (?:a|an) (?:\\w+ )?(?:reminder|testament|beacon|foundation|catalyst|symbol|bridge|cornerstone)"],
    [2.5,"profound (?:impact|sense|effect|influence|implications)"], [2.5,"(?:crucial|pivotal|vital|significant) role"],
    [2.4,"comprehensive (?:guide|overview|analysis|resource|solution|understanding|approach|range|framework)"], [2.4,"in conclusion"],
    [2.4,"(?:a|as a|stands? as a) testament to"], [2.4,"delicate balance"], [2.3,"revolutioni[sz](?:e|ed|es|ing)"],
    [2.3,"is known for (?:its|his|her|their)"], [2.3,"valuable insights?"], [2.2,"underscor(?:e|es|ing|ed) the"],
    [2.2,"embark(?:ing|ed|s)? on (?:a|an|this|their|her|his)"], [2.2,"ever-?(?:evolving|changing)"], [2.2,"catalyst for"],
    [2.1,"(?:potential|various|several) (?:benefits|challenges|risks|consequences|factors|solutions)"],
    [2.1,"a deeper (?:understanding|appreciation|connection)"], [2.1,"cutting-?edge"],
    [2.1,"by (?:understanding|embracing|fostering|leveraging|incorporating|promoting|prioriti[sz]ing|implementing|following these)"],
    [2.1,"sense of (?:belonging|community|purpose|wonder|urgency)"], [2.0,"thriv(?:e|ing) in"], [2.0,"at the forefront of"],
    [2.0,"(?:commitment|dedication) to"], [1.9,"renowned for"], [1.9,"unparalleled"],
    [1.9,"(?:gain|provides?|providing|offers?|offering) (?:valuable |deeper |new )?insights?"], [1.9,"transformative"],
    [1.9,"in this (?:article|post|guide|piece|blog),? we(?:'ll| will| shall)?\\s*(?:explore|discuss|delve|examine|uncover|cover)"],
    [1.8,"strik(?:e|es|ing) (?:a|the right) balance"], [1.8,"multifaceted"], [1.7,"breathtaking"], [1.7,"in summary"],
    [1.7,"shed(?:s|ding)? light on"],
    [1.7,"(?:play|plays|played|playing) (?:a|an) (?:crucial|pivotal|vital|key|significant|important|essential|central) (?:role|part)"],
    [1.6,"in an (?:increasingly|ever|era)"], [1.6,"tapestry of"], [1.6,"nestled (?:in|along|among|between|amidst)"],
    [1.6,"nuanced (?:understanding|approach|perspective|view)"], [1.5,"the (?:human spirit|weight of|hum of|scent of|kind of \\w+ that)"],
    [1.5,"pave the way"], [1.5,"resonat(?:e|es|ed|ing) with"], [1.5,"overall,"], [1.5,"elevate (?:your|the|their)"],
    [1.5,"leverag(?:e|ing|es|ed) (?:the|their|its|these|advanced|technology)"], [1.5,"(?:lasting|significant|positive|far-reaching) impact on"],
    [1.4,"daunting"], [1.4,"additionally,"], [1.4,"seamless(?:ly)?"], [1.4,"key (?:takeaways?|factors?|aspects?|considerations|components|features)"],
    [1.4,"not (?:just|merely|simply) (?:a|an|the|about) [^.;:!?]{2,50}[,;\\u2014-] ?(?:but|it's|it is|they're)"],
    [1.4,"(?:rich|vibrant|intricate) tapestry"], [1.3,"ultimately,"],
    [1.2,"unlock(?:ing|s|ed)? (?:the |your |their |its )?(?:full )?(?:potential|power|secrets)"], [1.2,"in a world where"],
    [1.2,"meaningful (?:impact|difference|change|connections?)"],
    [1.2,"it(?:'s| is) (?:important|essential|crucial|vital|worth) (?:to )?(?:note|noting|remember|understand|recognize|acknowledge|consider)"],
    [1.1,"whether you(?:'re| are) (?:a|an|looking|new|just)"], [1.1,"adapt to (?:changing|new|the)"], [1.1,"align(?:s|ed|ing)? with"],
    [1.1,"boasts? (?:a|an|the|its|stunning|impressive)"], [1.0,"(?:addressing|overcoming|tackling) (?:these|this|the) (?:challenges|issues?)"],
    [1.0,"robust"], [1.0,"(?:diverse|wide) (?:range|array|perspectives|backgrounds)"], [1.0,"in the realm of"], [1.0,"first and foremost"],
    [1.0,"in today's (?:digital|fast-paced|modern|ever-changing|ever-evolving|rapidly evolving)?\\s*(?:landscape|world|era|age)"],
    [0.9,"(?:quietly|genuinely|precisely)"],
    [0.9,"isn't (?:just|merely|simply|about|a|an|the|that) [^.;:!?]{2,60}[.;,\\u2014-] ?(?:it's|it is|they're)"],
    [0.9,"empower(?:ing|s|ed)? (?:\\w+ )?(?:individuals|people|users|businesses|teams|communities|students|you|them|us) to"], [0.9,"furthermore,"],
    [0.8,"(?:peace of mind|quality time)"], [0.8,"paving the way"],
  ]/*END*/;
  const LEX = PHRASES.map(([w, p]) => [w, new RegExp("\\b(?:" + p + ")\\b", "gi")]);

  const hits = (t, re) => { const m = t.match(re); return m ? m.length : 0; };
  function measure(raw) {
    const t = clean(raw), low = t.toLowerCase(), W = low.match(/[a-z]+(?:[-'][a-z]+)*/g) || [], n = W.length || 1;
    const S = split(t), L = S.map((s) => (s.match(/[A-Za-z0-9][\w'-]*/g) || []).length).filter(Boolean), m = L.length || 1;
    const words = Object.create(null), g = Object.fromEntries(Object.keys(SETS).map((k) => [k, 0])); let chars = 0, long = 0;
    for (const w of W) { words[w] = (words[w] || 0) + 1; chars += w.length; if (w.length >= 9) long++; for (const k in SETS) if (SETS[k].has(w)) g[k]++; }
    const mean = L.reduce((a, b) => a + b, 0) / m, sd = Math.sqrt(L.reduce((a, b) => a + (b - mean) ** 2, 0) / m);
    const first = S.map((s) => (s.toLowerCase().match(/[a-z]+(?:'[a-z]+)?/) || [""])[0]); let rep = 0; for (let i = 1; i < first.length; i++) if (first[i] && first[i] === first[i - 1]) rep++;
    let ttr = 0, k = 0; const w0 = Math.min(50, n); for (let i = 0; i + w0 <= n; i += 25) { ttr += new Set(W.slice(i, i + w0)).size / w0; k++; }
    let lex = 0; const found = []; for (const [w, re] of LEX) { const q = low.match(re); if (q) { lex += w * Math.min(2, q.length); found.push([w, q[0]]); } }
    const f = {
      fps: [g.fps, n], fpp: [g.fpp, n], sp: [g.sp, n], hedge: [g.hedge, n], conj: [g.conj, n], conn: [g.conn, n], modal: [g.modal, n], modal2: [g.modal2, n], focal: [g.focal, n], lex: [lex, n],
      contr: [hits(low, /\b[a-z]+(?:n't|'(?:re|ve|ll|d|m))\b|\b(?:it|that|there|he|she|what|who|let|here)'s\b/g), n],
      informal: [hits(low, /\b(?:lol|lmao|gonna|wanna|gotta|dunno|cuz|btw|imo|tbh|idk|y'all|ain't|etc|haha\w*|hmm+|ugh|damn|crap)\b/g), n],
      comma: [hits(t, /,/g), n], semi: [hits(t, /;/g), n], colon: [hits(t, /:/g), n], paren: [hits(t, /\(/g), n], quote: [hits(t, /"/g), n], excl: [hits(t, /!/g), n], quest: [hits(t, /\?/g), n], ellip: [hits(t, /\.\.\./g), n],
      digit: [hits(t, /\b\d[\d.,]*\b/g), n], dash: [hits(t, /\u2014|\u2013| - | -- /g), n], cap: [hits(t, /(?<=[a-z,;]\s)[A-Z][a-z]+/g), n], acro: [hits(t, /\b[A-Z]{2,}\b/g), n],
      wlong: [long, n], nominal: [hits(low, /\b[a-z]{3,}(?:tion|tions|ment|ments|ness|ity|ities|ance|ence)\b/g), n], ly: [hits(low, /\b[a-z]{3,}ly\b/g), n],
      cing: [hits(low, /, (?:\w+ly )?[a-z]{3,}ing\b/g), n], triad: [hits(low, /\b[a-z'-]+, (?:[a-z'-]+ ){0,3}[a-z'-]+,? and [a-z'-]+/g), n], asyn: [hits(low, /\b[a-z'-]+, [a-z'-]+, [a-z'-]+[.!?;]/g), n],
      notjust: [hits(low, /\bnot (?:only|just|merely)\b|n't (?:just|only)\b/g), n], xnoty: [hits(low, /, not (?!only|to mention|just|merely)[a-z]/g), n],
      negpar: [hits(low, /\b(?:isn't|wasn't|aren't|weren't|is not|was not|are not|not) [^.!?\n]{2,60}?(?:[;,.\u2014-]|\bbut\b) ?(?:it|this|that|they|he|she)(?:'s|'re| is| was| are)\b/g), n],
      theof: [hits(low, /\bthe [a-z]+ (?:of|and) [a-z]+/g), n],
      sshort: [L.filter((x) => x <= 6).length, m], slong: [L.filter((x) => x >= 30).length, m], rep: [rep, m],
      sThe: [first.filter((w) => w === "the" || w === "this" || w === "these").length, m], sConj: [first.filter((w) => w === "but" || w === "and" || w === "so" || w === "or").length, m],
      sConn: [first.filter((w) => SETS.conn.has(w) || OPENERS.has(w)).length, m], thatis: [first.filter((w) => w === "that" || w === "that's" || w === "it's" || w === "it").length, m],
    };
    const avg = { slen: [mean, m], scv: [m >= 3 ? sd / Math.max(mean, 1) : null, m], wlen: [chars / n, n], ttr: [k ? ttr / k : null, n] };
    return { t, n, m, f, avg, words, S, found };
  }

  /* ── Weighing ──
     Each row: name, usual rate, pull, mean, spread, weight. "Pull" drags short
     texts toward the average, so three sentences can't look extreme by luck. */
  const MODEL = /*MODEL*/{ bias: 0.1148, a: 0.32416, b: 0.27003, pbias: 0.67296, step: 1.07161, cuts: [[35, -0.635, 0.471, 0.842, 1.174, 1.553], [85, -1.033, 0.198, 0.632, 1.026, 1.542], [165, -1.32, -0.089, 0.308, 0.727, 1.286], [330, -1.631, -0.328, 0.154, 0.516, 1.033]],
    rows: "fps 0.005834 60 0.06224 0.04327 -0.134;fpp 0.005557 60 0.06386 0.03832 -0.04971;sp 0.009139 60 0.0819 0.04796 0.09962;hedge 0.005905 60 0.06888 0.033 -0.2224;conj 0.007753 60 0.08254 0.03057 -0.1189;conn 0.001791 60 0.03565 0.02303 -0.02744;modal 0.007262 60 0.079 0.03237 0.04495;modal2 0.006132 60 0.07139 0.03145 -0.07464;focal 0.00213 60 0.03854 0.02515 0.1422;lex 0.002288 60 0.03851 0.02834 0.3336;contr 0.005723 60 0.0656 0.03709 -0.1271;comma 0.05576 60 0.2328 0.0385 0.05634;semi 0.001895 60 0.03658 0.02463 -0.05605;colon 0.005904 60 0.06727 0.03727 0.4042;paren 0.004452 60 0.05715 0.03438 -0.3677;quote 0.01051 60 0.08962 0.04881 -0.1071;excl 0.0006513 60 0.01895 0.01677 -0.03061;quest 0.001553 60 0.03104 0.02407 -0.1277;ellip 0.0002827 60 0.01175 0.01176 -0.1255;digit 0.01111 60 0.09201 0.05342 -0.04501;dash 0.003051 60 0.04644 0.03113 0.04778;cap 0.04346 60 0.1916 0.07746 -0.2377;acro 0.006091 60 0.06733 0.03902 -0.1276;wlong 0.1273 60 0.353 0.05987 -0.05326;nominal 0.03959 60 0.1939 0.04753 -0.08292;ly 0.01371 60 0.1127 0.03244 -0.04143;cing 0.004234 60 0.05824 0.02861 0.2277;triad 0.006018 60 0.07152 0.02937 0.03158;asyn 7.57e-05 60 0.005811 0.006468 0.03683;notjust 0.0003247 60 0.01322 0.01211 0.03571;xnoty 0.0006602 60 0.01999 0.01689 0.1587;negpar 0.0006529 60 0.01993 0.01707 0.2288;theof 0.008798 60 0.0876 0.03234 0.03442;sshort 0.1237 5 0.3274 0.1152 0.03529;slong 0.1147 5 0.3269 0.1248 -0.2996;rep 0.05143 5 0.2027 0.09377 0.027;sThe 0.1613 5 0.3887 0.1108 0.01688;sConn 0.06018 5 0.2271 0.1036 0.07272;thatis 0.04943 5 0.2018 0.09154 -0.01254;slen 19.01 3 18.75 4.964 -0.1828;scv 0.4477 3 0.4491 0.1301 -0.304;wlen 5.085 30 5.082 0.4665 0.1732;ttr 0.8237 30 0.8213 0.04989 -0.08218;w_the 0.06126 60 0.244 0.04112 0.04897;w_and 0.02896 60 0.1668 0.03244 0.09358;w_a 0.02608 60 0.1581 0.03414 0.1955;w_to 0.02643 60 0.1586 0.03309 -0.1422;w_of 0.02481 60 0.1526 0.03735 -0.2357;w_in 0.01586 60 0.1209 0.03365 -0.2045;w_that 0.01153 60 0.103 0.03217 0.07649;w_is 0.01239 60 0.1059 0.0373 -0.1041;w_on 0.00679 60 0.07696 0.02916 -0.09891;w_with 0.006955 60 0.07796 0.02861 -0.05192;w_as 0.006072 60 0.07152 0.02987 -0.04224;w_this 0.005491 60 0.0678 0.0297 -0.08201;w_by 0.004389 60 0.06017 0.02783 -0.0561;w_from 0.004133 60 0.05823 0.02704 -0.09169;w_be 0.004913 60 0.06357 0.02916 -0.1598;w_an 0.003797 60 0.0556 0.02674 -0.0848;w_are 0.005139 60 0.0652 0.03011 -0.1331;w_at 0.003603 60 0.05347 0.02703 -0.1325;w_or 0.00496 60 0.06358 0.0308 0.09068;w_more 0.002481 60 0.04298 0.02486 -0.04724;w_was 0.004129 60 0.0553 0.03142 -0.1094;w_its 0.002089 60 0.03845 0.02455 0.06096;w_all 0.001709 60 0.03465 0.022 -0.1755;w_other 0.001452 60 0.03168 0.02099 -0.0423;w_time 0.00143 60 0.03116 0.02133 -0.03386;w_will 0.002551 60 0.04266 0.02641 -0.09184;w_about 0.001692 60 0.0343 0.02245 -0.112;w_there 0.001462 60 0.03153 0.02117 -0.07556;w_so 0.00163 60 0.03363 0.02193 -0.04238;w_only 0.001389 60 0.03109 0.02079 -0.07656;w_out 0.00144 60 0.03134 0.02094 -0.101;w_up 0.001365 60 0.03026 0.02069 -0.0785;w_while 0.001281 60 0.02979 0.02041 0.07357;w_than 0.001447 60 0.03168 0.02097 -0.06617;w_where 0.001278 60 0.02949 0.02036 0.07683;w_what 0.001853 60 0.0361 0.02357 -0.05403;w_how 0.001528 60 0.03201 0.02225 -0.05982;w_we 0.003045 60 0.04632 0.03013 -0.02851;w_new 0.001485 60 0.03145 0.02195 -0.08771;w_could 0.00136 60 0.03005 0.02104 0.02424;w_were 0.001496 60 0.0313 0.02223 -0.103;w_had 0.002485 60 0.04077 0.02731 0.02835;w_do 0.001426 60 0.03106 0.02157 -0.04928;w_after 0.0008798 60 0.02358 0.01796 -0.03137;w_two 0.0009047 60 0.02386 0.01824 -0.06611;w_work 0.001113 60 0.02674 0.0198 -0.01866;w_most 0.0009557 60 0.02478 0.01829 -0.06763;w_use 0.001415 60 0.03069 0.02168 -0.03443;w_before 0.0009643 60 0.02492 0.01845 0.04895;w_many 0.0007708 60 0.02172 0.01686 -0.05784;w_however 0.0005988 60 0.01888 0.01557 0.05084;w_should 0.001084 60 0.02625 0.01978 -0.07716;w_every 0.0009787 60 0.02514 0.01939 0.1125;w_without 0.000892 60 0.024 0.01856 0.09046;w_see 0.0006688 60 0.02 0.0162 -0.09775;w_using 0.0008187 60 0.02234 0.01785 -0.02647;w_help 0.0007653 60 0.02136 0.01727 -0.02507;w_same 0.0007649 60 0.02175 0.01733 -0.04862;w_own 0.0006819 60 0.02028 0.0162 0.05881;w_being 0.0005924 60 0.0187 0.01544 -0.07084;w_it's 0.0009164 60 0.02374 0.01876 0.09644;w_once 0.0005174 60 0.01733 0.01475 0.1113;w_very 0.0006189 60 0.01911 0.01595 -0.05989;w_much 0.0005419 60 0.0177 0.01486 -0.06418;w_including 0.0004606 60 0.01618 0.0142 0.08107;w_provide 0.0005431 60 0.01764 0.01557 0.1044;w_since 0.0003922 60 0.01469 0.01307 -0.097;w_part 0.0004063 60 0.01494 0.01325 -0.05476;w_never 0.0005406 60 0.0178 0.01552 0.08027;w_open 0.0005272 60 0.01712 0.01504 -0.04967;w_keep 0.0004417 60 0.01571 0.01395 0.08596;w_often 0.0005246 60 0.0174 0.01488 0.07964;w_best 0.0003605 60 0.01396 0.01272 -0.02839;w_want 0.000522 60 0.01709 0.01472 -0.06477;w_example 0.0004561 60 0.01591 0.01391 -0.1112;w_overall 0.0002411 60 0.01117 0.01109 0.1633;w_known 0.0002826 60 0.01212 0.01161 0.1257;w_significant 0.0002824 60 0.01216 0.01162 0.09516;w_think 0.0003954 60 0.01461 0.01322 -0.07609;w_potential 0.0003339 60 0.01324 0.01259 0.1102;w_key 0.0003203 60 0.01296 0.01227 0.07469;w_case 0.0003987 60 0.01475 0.01337 -0.08245;w_let 0.0003083 60 0.01277 0.01198 0.08748;w_great 0.0003273 60 0.01314 0.01207 -0.07807;w_though 0.0002446 60 0.01123 0.0107 -0.05268;w_yet 0.0003413 60 0.01366 0.01261 0.07158;w_held 0.000253 60 0.01139 0.01087 0.09942;w_behind 0.000242 60 0.01117 0.01074 0.07222;w_order 0.0003156 60 0.01281 0.01226 -0.05429;w_needs 0.0003527 60 0.01379 0.0127 -0.07473;w_general 0.0003226 60 0.01308 0.01224 -0.1377;w_include 0.0002704 60 0.01186 0.01137 -0.05254;w_among 0.0002389 60 0.01108 0.0107 -0.06649;w_understanding 0.0002643 60 0.01164 0.01136 0.09552;w_working 0.0003361 60 0.01335 0.01234 -0.03919;w_impact 0.0002662 60 0.01168 0.01133 0.05426;w_going 0.0003143 60 0.01285 0.01203 -0.08183;w_cannot 0.00067 60 0.02023 0.01774 0.1388;w_share 0.0003209 60 0.01296 0.01243 -0.05054;w_strong 0.0002272 60 0.01066 0.01061 0.07517;w_result 0.0002601 60 0.01163 0.01117 -0.0705;w_available 0.0002717 60 0.01188 0.01148 -0.09254;w_deep 0.0001881 60 0.009578 0.009903 0.1196;w_actually 0.000365 60 0.01419 0.01304 0.1021;w_similar 0.0001946 60 0.009833 0.009841 -0.08207;w_complex 0.0002018 60 0.01001 0.01007 0.08584;w_although 0.0001605 60 0.008847 0.00898 -0.08074;w_particular 0.0001561 60 0.008698 0.008985 -0.09834;w_stay 0.0001657 60 0.008954 0.009259 0.1284;w_thus 0.0001377 60 0.008086 0.008428 -0.1756;w_therefore 0.0001814 60 0.009477 0.009628 -0.1047;w_remains 0.0001735 60 0.009304 0.009849 0.1013;w_remain 0.0001603 60 0.008881 0.009308 0.101;w_via 0.0001175 60 0.007378 0.007953 -0.06164",
    table: "lpVWaId4eIaodmenl1h0iJd5Z2d4iFZ3aGZnR3h5p4aIpmp3d3pkWKZWd4VmZpgpdnmWiKWWiamIl3d4iHZVeWeEaHmHiIh4ZoeXaVl2dFh3d4eYiWhYd3aHdnd3ZmV1dXd3dmhSR1ibuHZ4iXaHm3eHZ4Z5eEdoZnh2VmhpiHZop3WHZ5VXZ4eYiWZ5aHRpaYZyhpaFZ2aGdpdWVXaYh3V3YjhnV4eIeGZoZmdZdomXl3mJh1eHV2lXi6p4d3lmd2doaKZnl4dmfHhnhYaHeHh2l3dop3d5a3iGeHqYZVeJiIh3d2aXZYlnh4h5Z3J3dXdHl3toZnZ1dmdoh2d2hYZnmHZ3iGlqeWeGhadpd3VoZ2eIk3d3iFpFZ4aJiId3l3Z4ZohWeHl4WIhZp3d2ZYh4lYhoVjZ1dXWpZYiWebZadnhHZmd0dpiJd2ZYVYmZd1dnlKQ3h+mHZ3Z3RCeWeIuFh0aHZ3lmd2l1VWV4h2l6ZmVnaIeIh2h2iGcZWHt1dohFZoZoZ3eFaWZ2dGlHh3eHhmh5dJd3WmdpZ6elZ2dmd3h4ZZVoV3dYhmWKeHiHVnWGdnaYVmh1hGmXmHd1ZoiGhWhFV1eJemhnh3Z6hmmHdmV2eHZhhnxnZ413h1R4eHhpZ3d4l3hmh3doeHiIiGiJiKN2hWeId0aFh4ZWl3ZWeId1enhoR3dnZ2lmqGZZl1Z3mWdneGh1h2d3dXeKpWflh1h2eGc3domGaIaHeHZqhmhnhnindpd2aIeIlmc2h4t4OGZnZ1hnVHVohHZwh3aZd3aliHVVWIV0WGeGdnZ0eIdYiHdnhnl3aIhUhmdphnl2h4iJaGeWlneGiFdnZ2mYSJZXVneodYaHOWeGZZjFR4hqpYdpdoZ2d3Z2eoZ3dnZ4lYpmV4Z5hWSHmIdniVeF2Yd2eYh2ZadmdXpnlFZ3aIZppjx3iHZXmIdndYeIV0hVWUdViXdmhqZ2Vohod4Z0eLZ2d4Nphot1Z3dmaHhpdqZXpnV3d2lnx4aIh4R2hZi2VmV5l3ZreHaVNzZneHiniVl0d4mGmIOIfGd2d2WId2aFo3mHmGaXZ1eXaHmWiGiWdSdIaWh2Z4h4WXVaWJSFdmdZSkdWiId1hlV3t1hnd3iHRod3hniId4d2aWeHh3h1V4iHWWiWZlV3hod5iDeVhpiGd3dmWZd2ZqZniFaGeGV3iVhmpWdqh3Z4V1dVRnh4aJmFRWaHaId2d3dnh4ZjaEhadYZnNYuIpWiFqIt0l5mZZ2VnWIdoV3mHhYhnZoCnV3h4Z4e3iHh5h4dYWXZlmXl1h4eKZ2ZohmZneGeJo6eVZmd3h2eGpYiXfHiISGxlZnd1WHaHRoiHend2d4dmZmd4d5h4h1pLdXh2dndoeIdGhYV3enh5hzWVhldne4h2hmWHVoVViWd6lolnl0aGd2h4h3dXl1hoaHeIWWd2Vnh2V1dlZlh2d5iFeLdphjh1dXpoiHZqOHZ5l4d3d5ZYdlh2ZmeHR3eneXZmSWg3l3ZpdlhmZWeVdIiIJ5eIeGZXN5g4tnd4dnhodYeFeJeWV1hoWHeGt4aGdpiHeXlld3eIZ2mGh2Z2VFmHhFZ4h6hnZXdnhohmeYdniGmIiGh3WIh5RpeFeYlXpWdnqIdnZnd2l4V2OYZnl2c3l1l2dWaYiYZnWHl6ZYeGZ3hYhnVnloV6mGV4p3dnlnqId4hpSIZ3l2hnlmaJallml3l3h3d1hWaIO2lodYeHZ2dpl3eXdHZlp1aJZ0dlR2lodGdFZnZohmd4doa3dlZ5WGR2dph5ZneHdXplV2aIh3WYiGd3WGZ2V4Z2eVVXaWeHh1eId3ZKZ2hYToaKaHeJZoeJZ4iWeJeYZ0N2lnZ2aXN4eHiUd1aXp3aGV3c3mJdnmGZ3eoh5dnhXeOaHh3lod3dmhWR4hpdraIeIV3eIeXVleWaIWFh3lmhnloJ0d0Z3ZVeHeZhohXZXZ2tYd3iHlndnWHaVVpZph3doZIh4hVZWdmhoh3eIhohXl0Z4V4dndoiXZ1VEWHiXh4V4NkV1p6aXd3eIaGd3d5VneGdneJeYSXh3dnh3V3eIeYiGZ4eHZ2bFmGh2dXV2h6poZZaHlVV1VkhohmdVl3h3Z1doZ1dnZ2lmdndoZp6Xp3qJY9mGiJiHh4c3h4d3VohmZ4llhHjGWmdnZoVXeGVGpXV5d3dXd3eXZlhF53tYZoaKlXZ2Rking2aZWHZ3mViFaTeHdnd1p5Z1aGaqaId0d1tYZJp2VmlYl4ZYaIl5l1h3aFWHZmhFdmhWZ4iHiGaJiIZXiHdlh2epZ2d2WKeIdoVmdzeYZ3d2doaVdohmeEp6iZdXdWdododlWHiGZoeJlohlVmhHiDp1eJZ1d3h3fIhlh3aJeIWWaYZpVkeIZ3d2hoeGdnmal2VWWpd4d4ZXemd3loiHeHiIWEZ4l4aYSXdXh2ZkhohUhnmGiXeGWGZ3h3dFiIlWaGh4p3WHZXdnmGd2Z2dnaHi3lnaXmWhYVnl4dolmqHl4anaWdoaHZ3R4dqZnhHeHd1qWdpqGlmh3iHeGlmhjh3iEeDd2p3dnZmd8OISJeIZZmJSFd4WHhYR3h2ZWiHeFWIaXSHZ3l4hobXdYV5d3VWiHeGd4VqSXeHaIdYh1aHeJhpeIhXdnlneGZpmFd1lmV2R2iIZ3d1U2dYaJl2p5NUZ6d5V3djdnd3eHdolXhnl2V5RziJd2h3VUh3eGaIaGimVmiWZnZphkh1iHpYiKc4h3l2hFlpSHV1eHp4Z4ZjaWWIp4hmh1iIWIaXl4eJRmeHpaeHepVWh3iYaKiHlolmd2Z3l4dXd5Zopnd2Z3d5eImYZomXd4iGdmdkaGOIaGh3h2lXlnhImHh3ZomGZlmHhlh2mHF2hWdUZ3hpeWZpOIiGg4WIh3eKlnhoeGaFd3uZmnaDdlZVd4V3imlWdoh1SJZoWHSHeHNYeIdXdraYV4aFaJWoJ3hmdWaJV5Z3iaV3d4Z3ZniJhpZndnZ2Z4RmZ3lpiYZIlYamhmd3V6l3doZ4l4h3eFdoeXdmanhzmeeHhnd5e4VldmZXmIeINnSod3h2ZnZpd2hYibd5l3aGZ3ZXl6XpN3mHhoV3hoVWamVomIZ3dmh2NpmneHhmh2amdVd4aGd2h4ZHZ1h4aIaMl3h2h1d2Z5l45XiVqJupdVZpZ3d3h4eVeUhWg4hWRlp3eIhIaYZnlmVnh2aniIl1d3hrhnh2hmeHR3anh3V3ZmR1doiIdYd2dZd2Z4d4l2Z5eKdoZGeCl5S2aYeXlmZVeFiKh2d4dUhoh4h3iJZ2eod6aHV3V4Rpash4d4eHeWZXd3d4dXp1eYZYZmV3d5dlWHdYd1uEfFV4k4iHVlhpd6emaHeXZmZmhol4Z4iXiWaHdYmHd4d2NGeHmHd3h0V2iWd4dnh2Zot2iSaYZqd3Z1dpV3V4iIiGp2aHtYZ3hoWIiIeGeJd4VXdnaIiah1eauHZsd2d3dGVYRnl2Zoh4d4hoeHh3aWeKd1WWdXV3lUR5inh2hGSJaYmId5ZWdmiYRoaVVoeJZXd4SEiXd3eXqWV2SaaXRVitV3h2hVh4Z2enl3eZiGd3h2aYRod4eHZ2Vnd3WKeWV0ilZ4h3hnaJpUiKdmh6d4l4dWd2hQeWdnJ3h5Z3mGqXZoaHhYd3d3WZdpeHhXlmaGl4ZUd0eZZYeGaGiFZYVnVWiXiWOGZnR0d5Vndmdqd5WGlnZmeHtmVmtndViIS3iYeGdoiGZ3eHdXeGiItoZ2t4doN3d2iGZ3aHeFd3aGlqZlVmV2doh3eWlWdoaVh3d3d6hnZ3h4dqN3eJeJV2d2iGd1aWdpaWV2lmemhld3h3eJZWlYdnh4ZYUlWHVkaHhYh1h4eWl2VXhEVmd3WFqXhml3WHiYaIh5Z3eGaHZ5l4mGhXdWV5hmhoh0h1aJZ3apdnlYl5doeHpoiWhWeGd5RXlnqHl3Vol4dmaCRplXZ4p3iWhkZnl2hmaHqHZlZmhod2mId5iEiWdoiIhotolXmWdXeql5lmqZWGVHiWZHineGh3h4dlp4eVZnlnltqHeHZndXamh5p7V3mXh3h3doZ8eIVZZmmHaGmHdnaGZ4d3dWh2ZmWVaoZYiGemiHdnWHiHZ1and3VlZXh1Y2imZ3l1l3V52HeWV5Z4eHVWZ2Z0d4iYiIhWdlloW2dnjXd2eGdld2h3hXV3dnd2Z3eHZ4eWdmd2d2h3R5ZUVlhZeWaYaWZmhmaGumd3dndIdnZoWJhnd3aWd2h3h5k5l2VXZ3Z2hVaKiodnl1l2hndmlnd4Z2ZWhnhHaGaXdmZ1aXqKV2hXWId3Z3Z2h1V5V3d3Z4hYdpaFdoZTd3p3Z2V3ZnZoiHeZdoeYdmeXiYh4VWdHlpWGZIh0d2SIWIeKZpaHdndmiGZjdleHd3d2dHZ0emiGl3eIiZiHVpaGd4dWipZYhnh4aIVoZWdZd1Z6qZalh3dYl3hHhnhoenVoeHVmpbaGh2lnaGiHd3aVanl2iWiIWJVol3h5iGZmd4dZiGZIeEhmd3ZWp4dpeHd3eIlTaHWmaHd3Z5hreGWXpJh4Z3dWeGRWdmeHZmpnhmZomGd2iKlUd3WIiGWHZ3xXdniWZYh2ZoV6aIlKd3d4dxaHmIWHh3Z2yIh3h2iKZ2gVaLZXSJdYWZhGhmhnZ4hZh2V3iGd5V6d3doeIaHl5dXZ5RXWGaHqHiHZ2WIhqdYZ4h3iHhWdnd3h3eIhnNld2WFd1ZbeKdGeIZnZ8iKaomFWIiXeHd4dmZ4hmV3hlh2hndnh4k3ZoZ3hnhnZYVpd4eXaGRlZVVGdqZ4i3ZXVnh3eLd3d3WFd2h3dniVZqh4eGaHp3dXhZl4a3dmhnVpaWZmdoiJd4SGV2ZHdoSFhWaFeIZXl6iHZnZUd4d2h3iFd2RneIR2dWd0l4dnfFZml3htZ4ZnhmdleFV3hTh2hFZ4eHiGhXl3Z5dld1dlZ3d2WUUnhViHlnmHV1RqmEhnfIZmZ3aIhVdmh3pndmmIiGdXFlWIZZeGeIVmh2d5hnaIiXZYdodneId1iYiXd2dVaHZmiHabeJeIV4V0iHiHNoWoeXZ2VqY3hnhXdGllqZZ3ZmaIZ2aVdWlodneHZ5iaeml3Z4iGd6h0eohXhHV5lpeZeHh3iGSHd3pWZoZ2d2h2hXd2ZWVGa4dmVomaZodnh4ZqVnZoZ1aGpoSYeIlXR1aHhmeWd3d3h1aFd1dnZ3eImlhohmV4Rnh2iGVld2aYZ5d5l4l3SElZhXaHp3Z6andopVdoZ1Z3ZYl5VmN0aIZ3lVdoeXeHRmtoV4h5mZZ3dmRnaIeHilaIV4hHd2Vod1NXdnl2dYdnd5h4h1mGd4VIeGh2Woh2iYhHhndkiHZFZ4Z2d2e3d3d3Z1Z5d4hnfHZnhniFZ4lnR2V1hmZVd5V3dHZniGWGaGaKdmZld2l4YIiIh5WIqXWXiGmGd3lniXd3hnh4dWV3mnSaVWZ5aHWYVpaGd3a6dniIV0Z+uohXZne2dnR2daenVnh2dYN5eHh0e2dniGaHeIh4l4hmZXZ3l4WJZ4Z7d4mHZodZZmpmeGaXVZend4Zld2RnZXhadoZ4OHdah2mGd3d4h2qXh2h2Z4dWeXdHlod2d4hYeVlWWolnhpqKuIZcd2Z5eHdkdmV6Z5eWaXeIdWdoZmiYh3h2dZZ2hpl5iFWHhkaHZ2i3h4dnZ5V1VJd4mHaHd4Z3hoeGlnd3aod2h3iFd6ZmaGZXeIaGmYiFdIZomGmFZ1h2VnhmeFh2dmh4Z2d3V1l4hkd2eGZsZpppWHd3d3dmd3dxeIZld3Vmh3VUiIZol4eDeIdmZ2mEZ2dnlpg4iGmVZnl3VWWGhmZ5p2aHZ3dpZKVZdnd4iGeYZolmh2h1iFeGV1d0dqh3Z3dmd2VlpldndnilV4eHeFhnZqZ2hmGHZYh3V4aneJaHaGeJh2hodYeYZHd4V2dXhoZoZ3d2aGeHaJhDhoiWdmd4aGp2iJd1iGiKaYhIWJeoiGVnaHZ0aXd2VmckpXdXdmeImFZ3VniIlYdXV5R4lXV3V4Z3VWR2Z7h1eGhmdnZVdmdXh2h3hwhodmp7hod4uHh2hndnh2iGdpd4iYg6eIaIZ5h3ZYd4dpVnl5iXh3iHdXeVR2VYZ3hpZodoeGhnmFZnZnd3hneXU4dziJZnZklneXRXdpeHc4ZYd0eHhXdFWXWFZoWHd2eXpniINnaIZ3Z2WViGeIeFeEh2pad1ZodnVpZ4p4d3l2R5dmWGqlZGd4hreXd2dnZoiGdmZoaIB2RnhniId2VnWJlYlnaSd5JpeXaIhoVmZ1d4eFeIiVeneHh4h3eHdnd3hnd3V5dlmLmpZmZGaIhWaHd3iYN3aHhnZjd4hoeHhpV5d6lXSId3eJZ1ZXeXdlmIiHhmd2h3SFd4WXZ3aGiIh3V4eWeHeXZlZpaGe5ZoZmR3h2l4dWdld3lZZph4Z2hmhYaGqHZ4mIZ3SXZ4WId5WIikaYbYZYh3dng4d1d2aKh3lnaIhWeolqZ3eHdmZ5lnl3h3d5h3h3dkhJdod4ZqdaZ3doeGdWV2h5dmd1eVWGl1hndoZ4ZnaIdXh2Vod5eHZZqVaEqYZXZoh3ZYiGaEd3hoZIeGVndnV3ZpZ2dXdnmHVXmGiFZndmaXd5ameJeYWIloZ2VXaIaVd7dIh3hnV2V1dXWGeneIaHZWhWaYhmeFVpdXiJhWZ4aGlmhXeHdnZ6RYiEd5hleVdYZ3iXWmaJeGZ2eHeIeHl1iIeGZoaGdml5hWemeWaGdnh3Z3d2aHl4V3aGaXaIZ2d4ZYiWh1l3Z2Z3dodreHV5l3aFdkZ1l3aGiDeFlWZnaIZ5dlZlR3h4d3d1lnaod4d2imVleIZqdoaWeFhnd4iFeXZlaYWJdXloiJyGVnhIh3Z2d1h4h2hXeJiGl3lGiIdZd3eWaEdIZ0RnhXiGmJdnaph2h1WGZ3Z3mGVVqXdmZXd5h2iIlph2l3doZ5qXhYh1hWlZh3ZZlnd2d4VmeHd3ZlhmlHdlZ2R2aQd4Z0h2d1dld3d3Z3Z6lWSIp1hZeEhHaIdHhmd2eGmYiWZ0mJiHZ3iIqIiHZmdlaFdmiFZlaXd2d1l4dlameGeJhqRoiYd4eHZ3d3d4hWhqVoiIl1d3aGR2d1eFd3Z1a4dpaYZ3ZHdXiXemWKhoV0RXNmioh3SHRXWUaWd3hJR2iIhFmXhVd3dniGSGZ3ZXd3aFhod3d2RXeHdlhmSoV3iGZ2d1hkd2iVhlVGiEd3l5VIVlaGZkZ3dmd4aHZ2OHt1mGZ5dXd5Z3aFp2dpVldnhzRnZWaFV2mGdodoeIa2o2hXZWaGhnd2gkhXSXZpZ4aZZniGiYiIdWuJiImGZ3h2h4d3Z3Z1aHdplXZmjId1Z2h1d3d6iJpoiGem1naGZ2hlZ3d4ZHd2lmZ2dWfGeWdnh2GFdolpaOiIp6d0hnhoeWZkdoeHR2hWiWZWd4Z5p4aJh3d3dZeGaHh4qWdmeEWlVpe4h5Z5ZmZnioZ3eIdFd2VkVmaVaHZmx1dZlpZ3hVeHZ3iHZmR6ZndVeHaIl1enlmiodGZlVmZod1dnd2VoeGeHdWiHd4iIpZNXZ4d5lHd3eHV5fZhmh5doVGd0Z4dneWloeHaEiFloVnlYZnd3aHmHdFd2ZmSXV4dnaIhWhmVmZ3WIaVZoaIg2aXdoiHSGZ4SIh3dmZ2ZXdoaFh3UXdnZ2dnhWd2Z5h2h3iJh3d3lXV2l4Z3hXiWZ4dml7aHiXeEl3lyhmmYl3aYh4dyZ1h2mEWWZ3ZJiHZ5hoiHaYWGdHiIiJZFdndoSBV2d2aIh2Z2V3h3iGhYZHaHaGWHhpllRjd3WHmHh4a3Z3mIVlZnd1hGh3d4dmeHVrxmd3iWhll2hmiGdXV2OJalZnZ1iGaCh4d3Z3VZh4dnh2l0l42YhHh4iGZ2d5eXd3mnaIplaJZ4ZWZoaHdlZndqdod4VnmXdVWGd2d2NXSVh2l4iHiodGh6dmeGdniGmYWGhXh3V4doeIZohXiZeVlpaXc4d6ZXZnd3eId4Vod1aKd1hodIZ6eKdHdmeYlYZlSIdoh8hmeYNpR2mEiIaFiEZ2Z2SXhnd2iHSGeWd1iGeHhodnh3eZp2d1h4Zpd3V2apSXOGZ4dmh4iHVZdGZ3R3d4RYZ3iHZnZnhkeYWHlZd5VYaVaYdYhoiXZXiGZpR3h3hmd3aGhomHdnlldWl5hnN3dJh4dWWmh5Z4hWdZZoh5Z5h4Z3d3d4doameId4aJdpaGdYhmaYV4lIl1holmdHh2d3dnVoZ4dmZmZnaHh3eIF3dnZWl4hnCZh4iFZWZ2eHaXSIhWlouIRmeHV5aHdpZmiaZmiGZnZWSJh5iId2l1RYd2Z3dpaHeXeGeWaFWIZmh2aIpoZXZmeJl3tWhmZ3h1djhodYgmdnWHeYh2Z3dnR5mHaWWZdoZ4SHeXd3iFdGh3h2ZXaHaXhliXaEh6d3d5Z3lWd4dmaXpkKGdXl1ZXhnh4ZoZ1aKZ3ZXZ6aIaId4doiGiWdcWWeZNmhnlnWVdHZ1d2Z3h4ZmZ2ZndnlmVVlWdpaHVmhll4amhlZ3h3iXipqGaHdoiXl1dYh4Z2hZl1iGl5hph3enZnRXeHeHeHd4Z1iGhpp4Z7iGiHaYdYaFaIdmRmeXRmd4eGV4iIdziFeHV3hYaHdoZ4d3doiYlmd2hod1l4WGWHhoV3iXaHeGh1N0h1VXeHV4hTeGiGlnh2qXVohWd3Z3Z4tYdmdWd3mHl3h5ZndmiWZ2V4V3hpdXU3iGpHZldleEd2dnd3d3loaJeFZYV1iXiHiHi4Z3hYiVhpZmZod2dYaEZnJod4lnhod3VmaFd3aIWIeFhVZ2aXZ4aXaIaGmIh2lohWZXh2hnZod4d1WHd6Z3eHaWeJd3dIaGaIaFWHd2ikBYh3eYdXd3iIpXd4aIhoaIendmuIiId4doeGh5iHeHZVaIdmmHioh2dWd3d0d5V5hoR2eniFh2eHmJdZhnR3aJZlZ3Z3d1dmhnpXeXeFd2hneHhneFlpZnVXd3hoeHx4h3Z5eGuIinmIuFdXZ4eHiXiIl3h5mJp3KHZnd1eGZnR2RoR4d3eGeYVWZmd4aIZ3Z1p5WJl4hel5ZpmpeIh3SIaWd3ioeYd1ZomJd3aVZ2hnhVh5h1ZYZ3l5iIlWaHeIaWZXhHZ4dml4dnVHZ1l7Z3eHZ3VYh2iHeHh2SHiIWHlGloi3WHhsZoQnh4dWd4d3Z4mnWYZpZnd3hHZYqXZpZph2R4mkhoeHlodnh3eLd5aGeJWJiWd2eolnZHhndYhnlXiGZlmHZ2hohWl4eGZ4h3Zmd4ZphneXZ2ZnaJeHZnd2iHdXl2mGeHh4hXV2dnVnmll2eX14l3Zod2h3eXiGZ4eZZ2h2Z3Z0hmd2eImId4hmWHd3dld3aJZHqYBmd1h2Z2dXmIdmdJ14aHd3lWeGV3lpZ4R3eFeId3l2dViFmXd5VoeYeIZ4WIeXmHdnZ4ZVd4imp4eGVVd4ZoZ5aHaFeJV2aJdkeYl3d0Z8iHeXd1dYVWlnhld2dploh3eaiGU4iYVoh5dnl1SHlXdrd2Z3d2mYlmaEqYdYd3dViHgod3d4dnZnaGmGd2WmeYh2amhpeFeHJ3d1mIempIZWdmh4dphmeGh1llmRdYZ3mYdmi2hYZ4iJaYqJVXaVd2RnhmhmV2Z2l3dYdYdpclV2mGhnZmdnV2Vmd1Zod2d2hndneIZ1qYdniZR6d2pniZh3hnaIemZ4ZmZoqGZ3dYeIdUZWZXl3dmeHhHd2VXeYeHhneGhoeVh3h5iFdGh2ZndZd4hXBWd2eXdmdkiJiGaGZmZ3d6aJdop4aoh1lnaIeHZohmiGR3aHhWZVVlaVd2eJV3dYRmaYeXZolnh3Z3ZoqEWJCXqYl1iYd2eIx3ZnZmSFRYamdodnZ0Z3l3qKeGVleIZ3l4h5R2ZXaId3SEaGZHl0h3Z5h3aIi2h3mGdnd3aGeJhpeFhnh7eXmGeHZ2hYZ4d2dliIhldpdJimZkeYjXi2Z4doh4iYZIiKaXl1ZriGeFdkZXl4nHdIZWh2Z3eHmYh5V3WXVpVZd6h6WHZnd2Z3aHp2eHhndododGZYZoeHd4dqh3eKllaGd1eXmnRnZnlnZ3iWd2hmZ1SGd3Z6coiGhpllZXp3FVd2eHdmhleIaIZoiHeIZ3dnl2eXh4WImGt2h2hnaJV4hUh2d3Z1h1hmhmhnhHmHmHaZeHh1d3d3aWmnlYaHl2dYVnZ3aXdWeHl2lXaNaKeJdmZmhnV4d2doZmlpmVZ3eYd5WHiFdFeGhmk1eXZmZ3h3h2h1dWdWeFd1iUZmaHiIaHdmdmmoamdlaHV4d3WDdZd2VqhodoqIZ3mIRYeJp3ZTd5WHeUeJpoRnaXhYeWZHmHdnd4VniIh1ZuZul2d4iHZ1h7enl1ZoZ3VlVIRVSFZ2Z4R3ZpZpVXeGZaeFd+VWVIWUd4iHh6Voh7iYZniHR4R3hnmXd1h3Z2Z1ZYd1aGZXhGh5hFdohoV5aHeHZYanZ3eFh5hXiFd0eHmGeUd4d5d1VEZoZ2VoWGl2Z2lZZ0h2eXiHV1eHSYh3V2h2l2h3lnmYiGe4aIaHhldYioZmeGSYhlhmVmiFhIhaZ4Woh2mneHelZ0V1d3aFN2lneFh3eGdod3eWWIV4mWh2Z2l4h5eWeVaHhghmZ3hYZXemlZd3l3eIWLZHh2d5dneHVmd3h4aWhnmYhoZnlnaHd3d2eUdnZoaIalh3dodoaoZWiJhVZnaXeHiIV3eGdmt2l4h3amdoeId3hmd4lkd2d1pmdLd4eGcneXeYbIiHaWZ6d1aWV4eHdnh2d3d2eGeEZYZ3ZnZoepiCZoZnV2d4hohkp3d4d3pWd3iXioZneHeFeEdoljd5iGeIeGh4pnVnV4hneWF2WGiGl0eHapd2ZWdmhYo=" }/*END*/;
  const ROWS = MODEL.rows ? MODEL.rows.split(";").map((r) => { const p = r.split(" "); return [p[0], ...p.slice(1).map(Number)]; }) : [];
  function weigh(q) {
    let s = MODEL.bias; const parts = [];
    for (const [name, p, k, mu, sd, w] of ROWS) {
      let v;
      if (name in q.avg) { const [a, d] = q.avg[name]; v = ((a === null ? p : a) * d + k * p) / (d + k); }
      else { const [c, d] = q.f[name] || [q.words[name.slice(2)] || 0, q.n]; v = Math.sqrt((c + k * p) / (d + k)); }
      const z = Math.max(-3, Math.min(3, (v - mu) / sd)), c = z * w; s += c; parts.push([name, c]);
    }
    const shape = pattern(q.t); return { s: s * MODEL.a + shape * MODEL.b, parts, shape };
  }

  /* ── Patterns ──
     The habits above miss how words are strung together. For this, the topic is
     taken out: 500 everyday words stay as they are, and every other word becomes
     only its ending and rough length, so "the quiet harbor glittered" turns into
     "the ~b ~b ~D". Then every run of one, two and three of those is looked up in
     a table of 16,384 small weights, seven steps up and seven down. */
  const COMMON = new Set("the a and of to in that for is with on as it this an by be from or are at not their one have can but which more they other into its when has while if these about through first only where new two between than over there all some time make also well out who been would both so them no what work any may was such how we i high most like need even people will do before however after use up same used own then without different long way because each many just being still were could world system should made second small known very those large power under making within years point given future based better around another set much become find clear three against real times end see you further now help low good form information rather day down does right part state using free during case number take life show less found human back across history did working must single change our place great non instead current several too often once us order process far behind possible last might space full short year know level since get few old every provide give higher question present home strong important off lower simple line support ability whether here early needed key next source finally field close lead family impact left itself result either various makes side hand research means available attention name least along turn away including look later above face open problem following creating light had larger city understanding able top designed called never best already data states having beyond among self local term play per enough little certain until company knowledge structure want potential always systems terms energy hours hold specific wide building comes move she past changes seen response built nature limited cost reach s focus her idea fact my age go required choice yet complex area takes something natural growth ever say common done loss meet control true paper return development whole run body due public post interest approach come follow others class job your figure money though value design major hard needs allowing lack longer simply similar taken direct directly act general final evidence together smaller leaving word matter size thought four network despite action build almost complete fully today force deep break direction towards law written note safety it's mean center things cannot decision individual speed allow likely considered why outside increase results language cases faster third scale ground shows study group fast rate rule community below provided presence problems physical feel additional lost late lines ways start hands content remains care multiple five standard report quality produce ones expected rest address looking worth young remain months understand performance test sound consider entire days strength cross particular parts half role reading course necessary traditional heavy am put resources model water rise existing effective moment sense event release background gives relationship powerful reason earlier learning leave distance series improve forward offer growing whose separate allowed allows air basic leading continue".split(" "));
  const ENDS = "tions T tion T sions T sion T ments M ment M ness N ities Y ity Y ances A ance A ences A ence A ingly L ly L ings G ing G ized D ed D ous O ive V ful F less F able B ible B ical K ial K al K ic K est E ers R ors R er R or R ies S ss Z us Z is Z s S".split(" ").reduce((a, x, i, all) => (i % 2 ? a : [...a, [x, "~" + all[i + 1]]]), []);
  const kind = (w) => { if (w.length > 4) for (const [e, k] of ENDS) if (w.endsWith(e)) return k; return w.length <= 4 ? "~a" : w.length <= 6 ? "~b" : w.length <= 8 ? "~c" : "~d"; };
  const PIECES = /[A-Za-z]+(?:['-][A-Za-z]+)*|\d[\d.,]*|\.\.\.|[.,;:!?()"\u2014\u2013-]/g;
  function outline(t) {
    const out = []; let start = true;
    for (const m of t.match(PIECES) || []) {
      if (/^[A-Za-z]/.test(m)) { const w = m.toLowerCase(); out.push(COMMON.has(w) ? w : !start && m[0] !== w[0] ? "~C" : w.includes("-") ? "~h" : kind(w)); start = false; }
      else if (/^\d/.test(m)) { out.push("#"); start = false; } else { out.push(m === "\u2013" ? "\u2014" : m); if (/^[.!?]|\.\.\./.test(m)) start = true; }
    }
    return out;
  }
  let table = null; // two weights to a byte
  const weights = () => { if (table) return table; const b = atob(MODEL.table); table = new Int8Array(b.length * 2); for (let i = 0; i < b.length; i++) { const v = b.charCodeAt(i); table[i * 2] = (v & 15) - 7; table[i * 2 + 1] = (v >> 4) - 7; } return table; };
  function pattern(t) {
    const w = weights(), tok = outline(t), seen = new Map(); let runs = 0, sum = 0;
    for (let i = 0; i < tok.length; i++) { let h = 2166136261; for (let n = 0; n < 3 && i + n < tok.length; n++) { const s = tok[i + n] + " "; for (let j = 0; j < s.length; j++) { h ^= s.charCodeAt(j); h = Math.imul(h, 16777619); } h >>>= 0; const k = ((h ^ (h >>> 15)) >>> 0) % w.length; seen.set(k, (seen.get(k) || 0) + 1); runs++; } }
    for (const [k, c] of seen) sum += w[k] * Math.sqrt(c); return MODEL.pbias + (runs ? (sum * MODEL.step) / Math.sqrt(runs) : 0);
  }

  /* ── Reading the scale ──
     cuts: for a given length, the raw score that 50%, 8%, 3%, 1% and 0.2% of
     human texts exceed. Those become 12, 50, 65, 80 and 96 on the 0–100 scale. */
  const MARKS = [12, 50, 65, 80, 96];
  let CAL = "med";
  function toScale(s, n) {
    const C = MODEL.cuts; if (!C.length) return 0;
    const x = Math.log(Math.max(20, Math.min(400, n))); let i = 0; while (i < C.length - 2 && x > Math.log(C[i + 1][0])) i++;
    const a = C[i], b = C[Math.min(i + 1, C.length - 1)], u = a === b ? 0 : Math.max(0, Math.min(1, (x - Math.log(a[0])) / (Math.log(b[0]) - Math.log(a[0])))), c = a.slice(1).map((v, j) => v + (b[j + 1] - v) * u);
    // How strict moves the line: "Only obvious" needs what 1 in 100 people's texts reach, "Suspicious" 8 in 100.
    s += CAL === "low" ? c[2] - c[3] : CAL === "high" ? c[2] - c[1] : 0;
    if (n < 60) s += c[2] - c[3];                      // short texts must clear the stricter bar
    if (s <= c[0]) return Math.max(1, 12 - (c[0] - s) * 9);
    for (let j = 1; j < c.length; j++) if (s <= c[j]) return MARKS[j - 1] + ((s - c[j - 1]) / (c[j] - c[j - 1])) * (MARKS[j] - MARKS[j - 1]);
    return Math.min(99, 96 + (s - c[4]) * 2);
  }

  /* ── Where it was published ──
     An address can only ever lower a score (places with editors), never raise it.
     A cheap-looking site isn't evidence about who wrote the words. */
  const EDITED = "reuters.com apnews.com afp.com bbc.com bbc.co.uk nytimes.com wsj.com washingtonpost.com theguardian.com ft.com economist.com bloomberg.com npr.org pbs.org latimes.com chicagotribune.com bostonglobe.com seattletimes.com usatoday.com cbsnews.com nbcnews.com abcnews.go.com cnn.com time.com axios.com politico.com propublica.org theatlantic.com newyorker.com vox.com slate.com motherjones.com theintercept.com nature.com science.org scientificamerican.com nationalgeographic.com smithsonianmag.com arxiv.org ncbi.nlm.nih.gov wikipedia.org britannica.com jstor.org ieee.org acm.org plos.org arstechnica.com theverge.com wired.com techcrunch.com engadget.com 404media.co hbr.org lwn.net".split(" ");
  const hostOf = (u) => { try { return new URL(/^https?:/i.test(u) ? u : "https://" + u).hostname.toLowerCase().replace(/^www\./, ""); } catch { return ""; } };
  const isEdited = (h) => EDITED.some((d) => h === d || h.endsWith("." + d));
  function nudge(url) {
    const h = hostOf(url);
    return h && (isEdited(h) || /\.(edu|gov|mil)$|\.(edu|ac|gov)\.[a-z]{2}$/.test(h)) ? [-0.5, "Published somewhere with human editors"] : [0, null];
  }
  /* ── Leftovers ──
     The surest sign isn't style at all: it's what gets pasted along with the
     answer. Codes a chat uses for its own footnotes, a reply addressed to
     whoever was chatting, or the text saying what it is. These work in any
     language, and count for far more than the habits above. */
  const CODES = [
    [/(?:cite|\bi)?turn\d+(?:search|news|view|file|image|video|product|finance|sports|forecast|academia|reddit|maps?)\d+/i, "ChatGPT"], [/\boaicite\b|:contentReference\[|\boai_citation\b|citegenerated-reference/i, "ChatGPT"],
    [/\{"attribution":\s*\{"attributableIndex"/, "ChatGPT"], [/\u3010\d+(?::\d+)?\u2020[^\u3011\n]{0,60}\u3011/, "ChatGPT"], [/sandbox:\/mnt\/data\//, "ChatGPT"], [/\[(?:attached_(?:file|image)|web):\d+\]/, "Perplexity"],
    [/<?grok[-_]card\b/i, "Grok"], [/\[cite(?:_start|_end|:\s?\d[\d,\s-]*)\]/, "Gemini"], [/={2,}(?:INSERT|PASTE|SOURCE)_[A-Z0-9_]{3,}={2,}/, "an AI chat"],
  ];
  /* "As an AI language model", the way chats put it in other languages. */
  const SELF = new RegExp([
    "\\bas an? (?:ai|artificial intelligence)(?: language)? model\\b", "\\bas of my (?:last|latest) (?:knowledge |training )?(?:update|cut-?off)\\b", "\\bup to my last training update\\b", "\\bi(?:'m| am) sorry,? but i can(?:'t|not) (?:assist|help) with (?:that|this)", "\\bi (?:cannot|can't) (?:fulfill|assist with) (?:that|this|your) request\\b",
    "como (?:un )?modelo de lenguaje", "como (?:um )?modelo de linguagem", "en tant que mod\u00E8le (?:de langage|linguistique)", "als (?:ki-?|gro\u00DFes )?sprachmodell", "come modello linguistico", "als (?:ai-?)?taalmodel", "jako model j\u0119zykowy", "som (?:en )?(?:ai-)?spr\u00E5kmodell?", "bir (?:yapay zek[a\u00E2] )?dil modeli olarak", "sebagai (?:sebuah )?model bahasa", "l\u00E0 m\u1ED9t m\u00F4 h\u00ECnh ng\u00F4n ng\u1EEF",
    "\u043A\u0430\u043A (?:\u0431\u043E\u043B\u044C\u0448\u0430\u044F )?\u044F\u0437\u044B\u043A\u043E\u0432\u0430\u044F \u043C\u043E\u0434\u0435\u043B\u044C", "\u4F5C\u4E3A(?:\u4E00\u4E2A|\u4E00\u6B3E)?(?:ai|\u4EBA\u5DE5\u667A\u80FD|\u5927\u578B)?\\s?\u8BED\u8A00\u6A21\u578B", "(?:ai|\u5927\u898F\u6A21)?\\s?\u8A00\u8A9E\u30E2\u30C7\u30EB\u3068\u3057\u3066", "\uC5B8\uC5B4 \uBAA8\uB378\uB85C\uC11C", "\u092D\u093E\u0937\u093E \u092E\u0949\u0921\u0932 \u0915\u0947 \u0930\u0942\u092A \u092E\u0947\u0902", "\u0628\u0635\u0641\u062A\u064A \u0646\u0645\u0648\u0630\u062C|\u0643\u0646\u0645\u0648\u0630\u062C \u0644\u063A",
  ].join("|"), "i");
  const DECLARED = /\bthis (?:article|post|page|content|text|story|answer) (?:was|is|has been) (?:ai[- ]generated|written (?:by|with|using) (?:an? )?ai|generated (?:by|with|using) (?:an? )?(?:ai|chatgpt))\b/i;
  const CHATTY = [
    /^\W{0,3}(?:certainly|sure|absolutely|of course|great question)[!,.]+ (?:here(?:'s| is| are)|below (?:is|are)|let's|i(?:'d| would) be happy)/i,
    /\bhere(?:'s| is) (?:a|an|the|your) (?:more )?(?:polished|revised|refined|rewritten|reworked|improved|concise|professional|shortened|expanded|updated|humani[sz]ed)[\w ,-]{0,30}(?:version|draft|rewrite|email|essay|paragraph)\b[^\n]{0,60}:/i,
    /(?:would you like|let me know if you(?:'d| would) like|if you(?:'d| would) like, i can|want) (?:me to |me )?(?:adjust|tweak|refine|expand|tailor|rewrite|shorten|turn (?:this|it)|make it (?:more|less|shorter|longer)|create a|draft|convert|format)[^\n]{0,120}[?.!]?\s*$/i,
  ];
  const BLANKS = /\[(?:your|insert|company|recipient|client|hiring manager|professor|name|date|city|phone|email|address|position|job title|organi[sz]ation|school|university|product|link|number)\b[^\]\n]{0,40}\]/gi;
  const FROM_CHAT = /[?&]utm_source=(?:chatgpt\.com|openai|copilot\.com|perplexity)|[?&]referrer=grok\.com/i;
  function leftovers(raw, links = []) {
    const t = String(raw || "").replace(/[\u2018\u2019]/g, "'").slice(0, 60000), sure = [], hint = []; let near = 0, most = 0, m;
    for (const [re, who] of CODES) if ((m = t.match(re))) { sure.push(`Has a code ${who} leaves behind: “${m[0].slice(0, 28)}”`); break; }
    // An article about AI may quote these. Then it's a mention, not a slip.
    if ((m = t.match(SELF) || t.match(DECLARED))) { const before = t.slice(Math.max(0, m.index - 160), m.index), quoted = /["\u201C\u00AB'][^"\u201D\u00BB\n]{0,120}$/.test(before) && !/["\u201D\u00BB]\s*$/.test(before.trimEnd().slice(0, -1)), about = (t.match(/chat ?gpt|openai|chatbots?|language models?|generative ai|claude|gemini/gi) || []).length > 3; if (!quoted && !about) sure.push(`Says so itself: “${m[0].trim().slice(0, 44)}”`); }
    if (CHATTY.some((re, i) => re.test(i < 2 ? t.trimStart().slice(0, 400) : t.slice(-320)))) { most = 88; hint.push("Has a line meant for whoever was chatting with the AI"); }
    const blanks = t.match(BLANKS), bold = (t.match(/(?:^|[\s(])\*\*[^*\n]{2,70}\*\*(?=[\s.,:;)!?]|$)/g) || []).length, heads = (t.match(/^#{1,4} \S/gm) || []).length;
    if (blanks) { near += 0.45; hint.push(`Has blanks left to fill in, like “${blanks[0].slice(0, 26)}”`); }
    if (bold > 1 || heads > 1) { near += 0.35; hint.push(`Has a chat's formatting left in it, like “${bold > 1 ? "**bold**" : "## heading"}”`); }
    if (FROM_CHAT.test(t) || links.some((l) => FROM_CHAT.test(l))) { near += 0.3; hint.push("Its links were copied out of an AI chat"); }
    return { sure, hint, near: Math.min(0.8, near), most };
  }

  /* ── Saying why ── */
  const WHY = {
    scv: ["Sentences are all about the same length", "Sentence lengths vary a lot"], slong: ["", "Has some long, winding sentences"], slen: ["", "Sentences run long"], cing: ["Sentences trail off with “, making it…” endings", ""], negpar: ["Uses “it's not this, it's that”", ""], xnoty: ["Uses “this, not that”", ""],
    focal: ["Leans on words AI favors", ""], lex: ["Uses stock AI phrases", ""], colon: ["Sets up points with colons", ""], dash: ["Lots of dashes", ""], conn: ["Lots of linking words", ""], triad: ["Lists things in threes", ""], sConn: ["Openings follow a pattern", ""],
    hedge: ["", "Uses casual words like “really” and “pretty”"], fps: ["", "Written from personal experience"], contr: ["", "Uses contractions"], paren: ["", "Adds asides in brackets"], cap: ["", "Names specific people and places"], digit: ["", "Gives specific numbers"], quote: ["", "Quotes people"], informal: ["", "Uses slang"], quest: ["", "Asks questions"], acro: ["", "Uses real-world abbreviations"], ellip: ["", "Trails off…"], conj: ["", "Joins thoughts with but, so and because"],
  };
  function reasons(q, parts, high) {
    const out = []; if (high && q.found.length) out.push(`Uses stock AI phrases: ${q.found.sort((a, b) => b[0] - a[0]).slice(0, 3).map((x) => `“${x[1]}”`).join(", ")}`);
    const odd = parts.reduce((a, [k, c]) => a + (k.startsWith("w_") ? c : 0), 0), say = high ? "Everyday word choices match AI writing" : "Everyday word choices sound like a person's";
    for (const [name, c] of parts.slice().sort((a, b) => (high ? b[1] - a[1] : a[1] - b[1]))) { if (out.length >= 4 || Math.abs(c) < 0.09 || c > 0 !== high) break; const w = WHY[name]?.[high ? 0 : 1]; if (w && !(name === "lex" && out.length)) out.push(w); }
    if ((high ? odd : -odd) > 0.35) out.splice(Math.min(2, out.length), 0, say);
    return out;
  }

  const HEAT = [0.28, 1.15];            // 9 in 10 human sentences sit below the first number

  /* ── The parts other files use ── */
  const MIN = 25;
  const LITTLE = ["the", "of", "and", "to", "a", "in", "is", "it", "that", "for", "on", "with", "was", "i", "you"];
  function score(text, opts = {}) {
    const q = measure(text), left = leftovers(text, opts.links), sure = left.sure.length > 0;
    const no = (why) => (sure ? { overall: 97, enough: true, sure: "good", words: q.n, reasons: left.sure.concat(left.hint).slice(0, 4), band: "high", raw: 9, pieces: [], leftovers: true } : { overall: 0, enough: false, sure: "none", words: q.n, reasons: [why, ...left.hint], band: "unknown" });
    if ((String(text).match(/[^\x00-\x7F\u00A0-\u024F\u2010-\u2027]/g) || []).length > q.n * 0.5 || (q.n >= 12 && LITTLE.reduce((a, w) => a + (q.words[w] || 0), 0) / q.n < 0.1)) return no("This only works on English");
    if (q.n < MIN) return no("Too short to tell");
    let { s, parts } = weigh(q); const [near, where] = opts.url ? nudge(opts.url) : [0, null], pieces = q.n > 480 ? inPieces(q.S) : null;
    if (pieces) s = pieces.reduce((a, p) => a + p.s * p.n, 0) / pieces.reduce((a, p) => a + p.n, 0);
    let v = Math.max(toScale(s + near + left.near, pieces ? 330 : q.n), left.most); if (sure) v = Math.max(v, 97);
    const overall = Math.round(v), high = overall >= 50, why = [...left.sure, ...(high ? left.hint : []), ...reasons(q, parts, high)]; if (where && near > 0 === high) why.push(where);
    return { overall, enough: true, sure: sure || q.n >= 250 ? "good" : q.n >= 90 ? "some" : "low", words: q.n, reasons: why.slice(0, 4), band: band(overall), raw: s, pieces: pieces ? pieces.map((p) => Math.round(toScale(p.s + near, p.n))) : [], spans: pieces ? pieces.map((p) => p.n) : [], ...(sure ? { leftovers: true } : {}) };
  }
  /* A long page is judged in stretches of about 330 words, the length the scale
     was set on, then averaged. It also shows which part of a page stands out. */
  function inPieces(S) {
    const count = (t) => (t.match(/[a-z]+(?:[-'][a-z]+)*/gi) || []).length, N = S.map(count), total = N.reduce((a, b) => a + b, 0), k = Math.max(1, Math.round(total / 330)), out = []; let cur = [], n = 0;
    S.forEach((t, i) => { cur.push(t); n += N[i]; if (n >= total / k && out.length < k - 1) { out.push(cur); cur = []; n = 0; } }); if (cur.length) out.push(cur);
    return out.map((c) => { const q = measure(c.join("\n")); return { n: q.n, s: weigh(q).s }; });
  }
  const band = (v) => (v < 35 ? "low" : v < 65 ? "med" : "high");
  function label(r) { return !r.enough ? r.reasons[0] : r.leftovers ? "AI leftovers found" : r.band === "high" ? "Likely AI" : r.sure === "low" && !(r.words >= 50 && r.overall < 15) ? "Too short to be sure" : r.band === "low" ? "Reads human" : "Could be either"; }

  /* Heat for each sentence: mostly its own words, partly its neighbours'. One
     sentence proves little, so this only colors a passage already scored. */
  function heats(S) {
    const own = S.map((t) => weigh(measure(t)).s);
    return S.map((t, i) => { const s = 0.7 * own[i] + 0.3 * weigh(measure(S.slice(Math.max(0, i - 1), i + 2).join(" "))).s; return Math.max(0, Math.min(1, (s - HEAT[0]) / (HEAT[1] - HEAT[0]))); });
  }
  const sentences = (text) => { const S = split(clean(text)), h = heats(S); return S.map((t, i) => ({ text: t, heat: h[i] })); };
  const api = { score, sentences, heats, label, leftovers, band, isEdited, hostOf, setCalibration: (l) => { if (l === "low" || l === "med" || l === "high") CAL = l; }, getCalibration: () => CAL, _: { measure, weigh, clean, split, PHRASES, ROWS } };
  if (typeof module !== "undefined" && module.exports) module.exports = api; else root.AIScore = api;
})(typeof window !== "undefined" ? window : globalThis);
