/* ================= 0.24.0: the Story page, and a look for each chapter =================
   Pick where you stand in the main story (chapter, section, battle). Each chapter is its own title plate; its
   sections come in the game's order as rows that open (a strip of section numbers with arrows stays on top), with
   battles by wave and every enemy's class, attribute and HP, and for
   your next fight: the classes that hit it hardest and the servants on your list (and your Guests) best suited to it,
   worked out with the NP damage calculator. The chapters come from Atlas Academy's NA data while the page is online,
   kept in this browser afterwards (fate-grand-index-cache), so only what NA has released shows up.
   Away from the servant page, the page wears your chapter's colours and a moving backdrop of its own (CSS transforms
   and opacity only), until you turn it off, open an Event page, or move on to the next chapter. */
const STORY_KEY = "spirit-origin-list:v1:story";
const STORY_V = 3, STORY_FRESH = 7 * 86400e3; // 2: sections in the game's order, labels, side battles left out (0.24.0 fixes); 3: other ways a battle can end left out (0.88.1)
const ATLAS_NICE = "https://api.atlasacademy.io/nice/NA/";
const STORY_PARTS = [["1", "Part 1"], ["1.5", "Part 1.5"], ["2", "Part 2"], ["oc", "Ordeal Call"]];
// [war, part, short name, long name, palette (main, second, accent), backdrop]
const STORY_CH = [
  [100, "1", "Fuyuki", "Singularity F: Flame Contaminated City, Fuyuki", ["#d9542b", "#6b2a1a", "#f2b05e"], "embers"],
  [101, "1", "Orleans", "First Singularity: Hundred Years' War of the Evil Dragons, Orleans", ["#3b5ca8", "#b23a2e", "#e8c66a"], "embers"],
  [102, "1", "Septem", "Second Singularity: Eternal Madness Empire, Septem", ["#b3203a", "#e9c46a", "#7a1630"], "petals"],
  [103, "1", "Okeanos", "Third Singularity: Sealed Ends of the Four Seas, Okeanos", ["#1f7fb5", "#0d3c66", "#7fd6e8"], "waves"],
  [104, "1", "London", "Fourth Singularity: The Mist City, London", ["#6e7b85", "#2e3a42", "#c9b27a"], "fog"],
  [105, "1", "E Pluribus Unum", "Fifth Singularity: North American Myth War, E Pluribus Unum", ["#2b4a8c", "#b22234", "#e8e1d0"], "stars"],
  [106, "1", "Camelot", "Sixth Singularity: Divine Realm of the Round Table, Camelot", ["#e8d07a", "#8a6a2a", "#f6f0dc"], "beams"],
  [107, "1", "Babylonia", "Seventh Singularity: Absolute Demonic Front, Babylonia", ["#c2843c", "#5a3a7a", "#e8c48a"], "dust"],
  [108, "1", "Solomon", "Final Singularity: The Grand Temple of Time, Solomon", ["#3a2a6a", "#d4a73a", "#9a7cf0"], "rings"],
  [201, "1.5", "Shinjuku", "Pseudo-Singularity I: Quarantined Territory of Malice, Shinjuku", ["#5a2a8a", "#1a1a2a", "#e04a8a"], "rain"],
  [202, "1.5", "Agartha", "Pseudo-Singularity II: Subterranean World of Folklore, Agartha", ["#2a7a5a", "#7a4a1a", "#d8c08a"], "motes"],
  [203, "1.5", "Shimosa", "Pseudo-Parallel World: The Stage of Carnage, Shimousa", ["#7a1a2a", "#2a1a1a", "#d8a0b0"], "petals"],
  [204, "1.5", "Salem", "Pseudo-Singularity IV: The Forbidden Advent Garden, Salem", ["#5a4a32", "#2a3a2a", "#c0b090"], "fog"],
  [300, "2", "Prologue", "Prologue: Dec 26th, 2019", ["#3a4a6a", "#a0b0c8", "#e8eef6"], "snow"],
  [301, "2", "Anastasia", "Lostbelt No.1: Permafrost Empire, Anastasia", ["#8ab8e0", "#2a4a7a", "#f0f6fc"], "snow"],
  [302, "2", "Götterdämmerung", "Lostbelt No.2: The Eternal Icy Fire Century, Götterdämmerung", ["#c8283c", "#2ec8e0", "#f4e8ea"], "icefire"],
  [303, "2", "SIN", "Lostbelt No.3: The Synchronized Intellect Nation, SIN", ["#c03a2a", "#3a2a22", "#e8c070"], "grid"],
  [304, "2", "Yuga Kshetra", "Lostbelt No.4: Saṃsāra of Genesis and Terminus, Yugakshetra", ["#d07a2a", "#5a2a7a", "#f0d080"], "motes"],
  [305, "2", "Atlantis", "Lostbelt No.5: Ancient Ocean of the Dreadnought Gods, Atlantis", ["#1a6ab0", "#0a2a5a", "#80e0f0"], "waves"],
  [306, "2", "Olympus", "Lostbelt No.5: Interstellar Mountainous City, Olympus", ["#2a9ab0", "#d8dcf0", "#7a5ae0"], "stars"],
  [307, "2", "Heian-kyo", "Naraka Mandala, Heian-kyo", ["#b02a4a", "#2a1a3a", "#f0b0c8"], "petals"],
  [308, "2", "Avalon le Fae", "Lostbelt No.6: Fae Round Table Domain, Avalon le Fae", ["#5ab07a", "#7a3ab0", "#f0d0f0"], "motes"],
  [309, "2", "Tunguska Sanctuary", "Anti-Primate Biosphere, Tunguska Sanctuary", ["#2a2a5a", "#8a2aa0", "#e0d0ff"], "stars"],
  [310, "2", "Traum", "Realm of the Thanatos Impulse, Traum", ["#6a1a3a", "#2a1a2a", "#c08aa0"], "fog"],
  [311, "2", "Nahui Mictlan", "Lostbelt No.7: Golden Sea of Trees, Nahui Mictlān", ["#2a8a4a", "#d0a02a", "#1a3a2a"], "leaves"],
  [400, "oc", "Ordeal Call Prologue", "Ordeal Call Prologue", ["#5a6a8a", "#1a1a2a", "#c0d0f0"], "beams"],
  [402, "oc", "Paper Moon", "Ordeal Call I: Zero Compass Inner Domain, Paper Moon", ["#d8d0b8", "#3a3a5a", "#a0b0d0"], "grid"],
  [403, "oc", "Id", "Ordeal Call II: The Inescapable Gehenna, Id", ["#7a1a1a", "#1a0a0a", "#e05a3a"], "embers"],
  [404, "oc", "Archetype Inception", "Ordeal Call III: Bellum Novae Humanitatis, Archetype Inception", ["#3a6ae0", "#e0e8ff", "#ff5a8a"], "beams"]
].map((c) => ({id: c[0], part: c[1], n: c[2], ln: c[3], pal: c[4], m: c[5]}));
/* 0.68.0: JP's story in the JP Chaldea. Noyr (4 Dec 2026): "You can also add JP's story now alongside everything we need."
   NA's chapters (above) stay as they are, from NA's data in NA's words. The chapters only JP has come after them, from
   JP's data (W, made by the data job: tools/fetch_jp_story.py), in the order they opened. Each goes in the part it
   belongs to: Part 2's Final Chapter in Part 2, Ordeal Call's in Ordeal Call, and whatever comes after the Final Chapter
   in After Time. Their sections and battles come from Atlas Academy's JP data, in English where it has it. Their look
   (colours and a backdrop of particles; the drawn scenes are NA's chapters') is picked from their names, else by part. */
const STORY_JP_LOOK = [
  [/metatron|奏章\s*(IV|Ⅳ)/i, ["#e8cf7a", "#3a3460", "#fff3d2"], "beams"],
  [/final chapter|終章/i, ["#2b3f9a", "#d8ae4a", "#e8eeff"], "rings"],
  [/after time|アフタータイム/i, ["#86a8d8", "#262a48", "#f2ead8"], "snow"],
  [/past chaldea|パスト|郷愁/i, ["#c9955a", "#3a2626", "#f2dcb4"], "embers"]
];
// names for the chapters Atlas Academy hasn't put into English yet (4 Dec 2026): the titles' own katakana in Latin
// letters, and plain words for the rest. Atlas's English is used as soon as it has one.
const STORY_JP_EN = {405: ["Trinity Metatronios", "Ordeal Call IV: Trinity Metatronios"], 500: ["After Time", "The Beginning of After Time"], 501: ["Past Chaldea", "??? Arc: Past Chaldea"]};
const STORY_JP_PART = {"2": [["#3a4a6a", "#a0b0c8", "#e8eef6"], "stars"], oc: [["#4a5a8a", "#1a1a2a", "#c0d0f0"], "beams"], at: [["#6a7ab0", "#1c1c30", "#f0e8d8"], "stars"]};
const JP_TXT = /[\u3040-\u30ff\u3400-\u9fff]/;
// a chapter's short name: what follows the colon in its long name ("…: Archetype Inception"), or, in Japanese, its last
// word ("奏章IV 人類裁決法廷 トリニティ・メタトロニオス": トリニティ・メタトロニオス)
const storyShort = (ln, n) => { const t = String(ln || n || "").trim(), c = t.lastIndexOf(":"); if (c > 0 && c < t.length - 1) return t.slice(c + 1).trim(); const w = t.split(/[\s\u3000]+/); return JP_TXT.test(t) && w.length > 1 && w[w.length - 1].length > 2 ? w[w.length - 1] : t; };
function storyJpChapters() {
  const W = typeof RG !== "undefined" && RG.id === "jp" && RG.data && Array.isArray(RG.data.W) ? RG.data.W : [];
  if (!W.length) return [];
  const str = (v) => typeof v === "string" ? v : "", na = new Set(STORY_CH.map((c) => c.id));
  // (only what opened after NA's last chapter did on JP: an older war that isn't on the list is a part of the game the
  // story list leaves out)
  const after = Math.max(0, ...W.filter((w) => w && na.has(w.id)).map((w) => w.t | 0));
  const fresh = W.filter((w) => w && Number.isInteger(w.id) && !na.has(w.id) && (w.q | 0) > 0 && (w.t | 0) > after).sort((a, b) => a.t - b.t || a.id - b.id);
  const isFin = (w) => /final chapter|終章/i.test([w.ln, w.n, w.jn].map(str).join(" "));
  const fin = fresh.filter(isFin).map((w) => w.t | 0);
  return fresh.map((w) => {
    const all = [w.ln, w.n, w.jn].map(str).join(" ");
    const part = isFin(w) ? "2" : fin.length && w.t > Math.max(...fin) ? "at" : w.id < 400 ? "2" : w.id < 500 ? "oc" : "at";
    const look = STORY_JP_LOOK.find((x) => x[0].test(all)) || [null].concat(STORY_JP_PART[part]);
    const en = (v) => str(v) && !JP_TXT.test(v) ? str(v) : "", own = STORY_JP_EN[w.id];
    const ln = en(w.ln) || (own && own[1]) || en(w.n) || str(w.jn) || str(w.ln) || str(w.n) || "Chapter " + w.id;
    return {id: w.id, part: part, n: en(w.ln) || en(w.n) || !own ? storyShort(ln, w.n) : own[0], ln: ln, pal: look[1], m: look[2], jp: true, jn: str(w.jn) && str(w.jn) !== ln ? str(w.jn) : "",
      b: /^https:\/\/static\.atlasacademy\.io\//.test(str(w.b)) ? w.b : "", t: w.t | 0};
  });
}
storyJpChapters().forEach((c) => STORY_CH.push(c));
if (STORY_CH.some((c) => c.part === "at")) STORY_PARTS.push(["at", "After Time"]);
const STORY_BY = new Map(STORY_CH.map((c) => [c.id, c]));
// which Atlas Academy answers for a war: NA's (in NA's words) for the story NA has; in the JP Chaldea, JP's (in English
// where Atlas has it) for JP's own chapters and for everything else it lists, like JP's events. (JP's answers are kept
// apart in this browser's cache, so NA never shows JP's words for a war it gets later.)
const ATLAS_NICE_JP = "https://api.atlasacademy.io/nice/JP/";
const niceJp = (w) => typeof RG !== "undefined" && RG.id === "jp" && (!STORY_BY.has(num(w)) || !!STORY_BY.get(num(w)).jp);
const niceUrl = (w, path) => niceJp(w) ? ATLAS_NICE_JP + path + (path.includes("?") ? "&" : "?") + "lang=en" : ATLAS_NICE + path;
// (for the tests)
window.__fgiStory = {chapters: () => STORY_CH.map((c) => ({id: c.id, part: c.part, n: c.n, ln: c.ln, jn: c.jn || "", jp: !!c.jp, m: c.m})), parts: () => STORY_PARTS.map((p) => p[0]), nice: (w, path) => niceUrl(w, path)};
// 0.54.0: GamePress's guides to each Lostbelt and Ordeal Call (Noyr asked for them): its spoiler-free walkthroughs,
// node by node, enemies and bosses (Lostbelt 4 has its Main Quests page instead). Linked, not copied: they're GamePress's.
// Checked on 18 Nov 2026; the older ones are still on fgo.gamepress.gg, the newer on grandorder.gamepress.gg.
const GP = "https://fgo.gamepress.gg/", GP2 = "https://grandorder.gamepress.gg/p/";
const STORY_GUIDES = {
  301: [["Walkthrough", GP + "lostbelt-1-anastasia-spoiler-free-walkthrough"]],
  302: [["Walkthrough", GP + "lostbelt-no2-gotterdammerung-spoiler-free-walkthrough"]],
  303: [["Walkthrough", GP + "lostbelt-no3-sin-spoiler-free-walkthrough"]],
  304: [["Main quests", GP + "lostbelt-4-yuga-kurukshetra-main-quests"]],
  305: [["Walkthrough", GP + "lostbelt-no5-atlantis-spoiler-free-walkthrough"]],
  306: [["Walkthrough", GP + "lostbelt-no52-olympus-spoiler-free-walkthrough"]],
  307: [["Walkthrough", GP + "lostbelt-no55-heian-kyo-spoiler-free-walkthrough"]],
  308: [["Walkthrough, part 1", GP + "lostbelt-no6-avalon-le-fae-spoiler-free-walkthrough"], ["Part 2", GP + "lostbelt-no6-avalon-le-fae-part-2-spoiler-free-walkthrough"]],
  309: [["Walkthrough", GP + "tunguska-sanctuary-spoiler-free-walkthrough"]],
  310: [["Walkthrough", GP + "lostbelt-no65-traum-spoiler-free-walkthrough"]],
  311: [["Walkthrough", GP2 + "lostbelt-7-nahui-mictlan-spoiler-free-walkthrough"], ["Boss guides", GP2 + "lostbelt-7-nahui-mictlan-boss-guides"]],
  402: [["Walkthrough", GP2 + "ordeal-call-i-paper-moon-spoiler-free-walkthrough"]],
  403: [["Walkthrough", GP2 + "ordeal-call-ii-id-spoiler-free-walkthrough"]],
  404: [["Walkthrough", GP2 + "ordeal-call-iii-archetype-inception-spoiler-free-walkthrough"]]
};
window.__fgiStoryGuides = () => STORY_GUIDES;
const storyGuidesHTML = (id) => {
  const g = STORY_GUIDES[id], c = STORY_BY.get(id);
  // (JP's own chapters: Atlas Academy's page for the chapter, with every quest and enemy; this page has each battle too)
  return (g ? `<p class="st-guides">On GamePress: ${g.map((x) => `<a href="${esc(x[1])}" target="_blank" rel="noopener">${esc(x[0])} ↗</a>`).join(" ")}</p>` : "")
    + (c && c.jp ? `<p class="st-guides">On Atlas Academy: <a href="https://apps.atlasacademy.io/db/JP/war/${c.id}" target="_blank" rel="noopener">every quest and enemy ↗</a></p>` : "");
};
// each chapter's title plate: from Lostbelt No.3 on, the picture's number isn't the chapter's (Atlas Academy's war
// data, 26 Oct 2026). Archetype Inception's war data still names the closed one, while its real plate is there (28 Dec 2026)
const STORY_CAP = {303: 304, 304: 305, 305: 307, 306: 308, 307: 309, 308: 312, 309: 313, 310: 315, 311: 317, 404: 405};
const capUrl = (id) => { const jc = STORY_BY.get(id); if (jc && jc.jp) return jc.b || ""; const n = Object.prototype.hasOwnProperty.call(STORY_CAP, id) ? STORY_CAP[id] : id; return n ? "https://static.atlasacademy.io/NA/Banner/questboard_cap" + n + ".png" : ""; };
const plateUrl = (c) => { const w = ST.wars[c.id], b = w && w.b; return b && !/_closed\.png$/.test(b) ? b : capUrl(c.id); };
const palVars = (c) => `--c1:${c.pal[0]};--c2:${c.pal[1]};--c3:${c.pal[2]}`;
// the plate itself, or (no plate on NA, or it didn't load) one drawn in the chapter's colours
function plateHTML(c, big) {
  const u = plateUrl(c), pre = c.ln.includes(":") ? c.ln.split(":")[0] : "";
  return `<span class="st-plate${big ? " big" : ""}${u ? "" : " drawn"}" style="${palVars(c)}">${u ? `<img class="st-cap" src="${esc(u)}" alt="" loading="lazy" decoding="async">` : ""}<span class="st-txt"${u ? " hidden" : ""}>${pre ? `<small>${esc(pre)}</small>` : ""}<b>${esc(c.n)}</b></span></span>`;
}

const ST = (() => {
  let v = {}; try { v = JSON.parse(lsGet(STORY_KEY) || "{}") || {}; } catch (e) { v = {}; }
  const pos = v.pos && STORY_BY.has(num(v.pos.w)) ? {w: num(v.pos.w), q: num(v.pos.q) || 0, ph: num(v.pos.ph) || 0} : null;
  return {pos: pos, theme: v.theme !== false, part: v.part || (pos ? STORY_BY.get(pos.w).part : "1"), view: pos ? {w: pos.w, q: pos.q, ph: pos.ph} : null, shut: false,
    wars: {}, phases: {}, busy: new Set(), err: {}};
})();
const storySave = () => { if (!ST.other) lsSet(STORY_KEY, JSON.stringify({pos: ST.pos, theme: ST.theme, part: ST.part})); };
// 0.26.1: looking at a friend's roster, the Story page shows where they are (ST.other = {name, pos}, set by
// 43-friends.js); your own place (ST.pos) and the chapter look stay yours, and nothing is saved meanwhile
const stPos = () => ST.other ? ST.other.pos : ST.pos;
const stWho = (you, them) => ST.other ? them.replace("{n}", esc(ST.other.name)) : you;
// cleared: every chapter before the one you're on, in the game's order
const chIdx = (w) => STORY_CH.findIndex((c) => c.id === w);
const chDone = (w) => { const p = stPos(); return !!p && chIdx(w) >= 0 && chIdx(w) < chIdx(p.w); };
const OK_MARK = `<i class="st-ok" aria-hidden="true"></i>`;

/* ---------- Atlas Academy's data, made small and kept ---------- */
const ATTR_N = {human: "Man", earth: "Earth", sky: "Sky", star: "Star", beast: "Beast"};
const TRAIT_SKIP = /^(canBeInBattle|notBasedOnServant|basedOnServant|attribute|class|gender|alignment|unknown|normalAttack|card|hominidaeServant$|humanoid$|living|divineOrDemonOrUndead|(zero|one|two|three|four|five)StarServant|standardClassServant|servant$)/;
const traitWords = (t) => String(t || "").replace(/([a-z])([A-Z])/g, "$1 $2").replace(/^./, (m) => m.toUpperCase());
function storyWarSmall(w) {
  let qs = [];
  (w.spots || []).forEach((sp) => (sp.quests || []).forEach((q) => {
    if (q.type !== "main" || (q.flags || []).includes("branch")) return; // a "branch" is another way one of a section's battles can end, not a section
    qs.push({id: q.id, n: liveText(q.name), c: q.chapterId | 0, sub: q.chapterSubId | 0, str: liveText(q.chapterSubStr || ""), blank: /^\s+$/.test(q.chapterSubStr || ""),
      pe: (q.phasesWithEnemies || []).slice(), ph: (q.phases || []).slice(), lv: q.recommendLv == null ? "" : String(q.recommendLv), ap: q.consume | 0, sp: liveText(sp.name || q.spotName || ""), pr: q.priority | 0});
  }));
  // Nahui Mictlan's 128 "Decisive Battle" rounds have chapter numbers under 100 next to the story's own: left out
  const all = qs.length, story = qs.some((q) => q.c >= 100);
  if (story) qs = qs.filter((q) => !(q.c > 0 && q.c < 100));
  // the game's own order (priority, highest first); a quest without a priority of its own (0 or below, like part of
  // Anastasia's story or Solomon's second "The Future") goes after the last section before it by number
  // a leftover copy of a section (same section and name, no battles, later in the order) is left out
  const once = (list) => { const seen = new Set(); return list.filter((q) => { const k = q.c + "|" + q.sub + "|" + q.n; if (seen.has(k) && !q.pe.length) return false; seen.add(k); return true; }); };
  const ord = once(qs.filter((q) => q.pr > 0).sort((a, b) => b.pr - a.pr || a.id - b.id));
  qs.filter((q) => q.pr <= 0).sort((a, b) => a.c - b.c || a.sub - b.sub || b.pr - a.pr || a.id - b.id).forEach((q) => {
    let at = 0; ord.forEach((p, i) => { if (p.c < q.c || (p.c === q.c && p.sub <= q.sub)) at = i + 1; }); ord.splice(at, 0, q);
  });
  qs = once(ord);
  // labels: the game's own (Prologue, Act II, Epilogue), the name for fragments, interludes and quests without a
  // section number, else Section N; a section in several parts (the same name again, in the same section or as one of
  // the 90s the game gives a second part, or the same label) becomes N-1, N-2 …
  let prev = null;
  qs.forEach((q) => {
    let lab = q.str ? q.str.replace(/[:：]\s*$/, "") : q.blank || !q.sub || q.sub >= 90 ? q.n : "Section " + q.sub;
    if (prev && prev.n === q.n && (q.sub === prev.sub || q.sub >= 90)) lab = prev.base;
    q.base = lab; prev = q;
  });
  const cnt = {}, at = {};
  qs.forEach((q) => { cnt[q.base] = (cnt[q.base] || 0) + 1; });
  qs.forEach((q) => { q.lab = cnt[q.base] > 1 ? q.base + "-" + (at[q.base] = (at[q.base] || 0) + 1) : q.base; delete q.base; });
  return {v: STORY_V, at: Date.now(), id: w.id, n: liveText(w.longName || w.name), b: w.banner || "", q: qs, side: all - qs.length};
}
function storyPhaseSmall(d) {
  const st = (d.stages || []).map((sg) => {
    const all = sg.enemies || [], shift = all.filter((e) => e.deck === "shift"), used = new Set();
    const one = (e) => {
      const sh = e.enemyScript && Array.isArray(e.enemyScript.shift) ? e.enemyScript.shift : [];
      const bars = shift.filter((x) => sh.includes(x.npcId)).map((x) => { used.add(x); return x.hp | 0; });
      const sv = e.svt || {};
      return {n: liveText(e.name || sv.name), c: liveCls(sv.className), a: ATTR_N[sv.attribute] || "", hp: e.hp | 0, bars: bars, f: sv.face || "", sid: sv.id | 0, lv: e.lv | 0, ct: e.chargeTurn | 0, role: e.roleType || "",
        tr: (e.traits || []).map((t) => t && t.name).filter((t) => t && !TRAIT_SKIP.test(t)).slice(0, 14).map(traitWords)};
    };
    const out = all.filter((e) => e.deck === "enemy").sort((a, b) => (a.deckId | 0) - (b.deckId | 0)).map(one);
    const left = shift.filter((x) => !used.has(x));
    if (left.length && out.length) { const big = out.reduce((m, e) => e.hp > m.hp ? e : m, out[0]); big.bars = big.bars.concat(left.map((x) => x.hp | 0)); }
    return {w: sg.wave | 0, e: out, call: all.filter((e) => e.deck === "call").map(one)};
  }).filter((x) => x.e.length || x.call.length);
  return {v: STORY_V, at: Date.now(), cls: (d.className || []).map(liveCls), fld: (d.individuality || []).map((t) => t && t.name).filter(Boolean).map(traitWords), st: st};
}
async function storyFetch(url) {
  const ac = new AbortController(), t = setTimeout(() => ac.abort(), 40000);
  try { const r = await fetch(url, {signal: ac.signal}); if (!r.ok) throw new Error("HTTP " + r.status); return await r.json(); }
  finally { clearTimeout(t); }
}
async function storyLoad(kind, key, url, small, sfx) {
  const box = kind === "war" ? ST.wars : ST.phases, k = "story:" + kind + ":" + key, ck = k + (sfx || "");
  if (box[key] && Date.now() - box[key].at < STORY_FRESH) return box[key];
  if (ST.busy.has(k)) return box[key] || null;
  if (ST.err[k]) return box[key] || null; // failed once: only Try again asks again (no loop of retries)
  if (!box[key]) { const c = await kv.get(ck); if (c && c.v === STORY_V) { box[key] = c; if (Date.now() - c.at < STORY_FRESH) return c; } }
  ST.busy.add(k);
  try { const d = small(await storyFetch(url)); box[key] = d; delete ST.err[k]; await kv.set(ck, d); return d; }
  catch (e) { if (!box[key]) ST.err[k] = navigator.onLine === false ? "offline" : "failed"; return box[key] || null; }
  finally { ST.busy.delete(k); }
}
const storyWar = (id) => storyLoad("war", String(id), niceUrl(id, "war/" + id), storyWarSmall, niceJp(id) ? ":jp" : "");
// (w: the quest's chapter, which says whose data it is)
const storyPhase = (q, ph, w) => storyLoad("phase", q + "-" + ph, niceUrl(w, "quest/" + q + "/" + ph), storyPhaseSmall, niceJp(w) ? ":jp" : "");

/* ---------- where you are, and what comes next ---------- */
const secLabel = (q) => q.lab || (q.str || (q.sub ? "Section " + q.sub : q.n));
const nodeLabel = (q) => secLabel(q).replace(/^Section\s+/, "");
// every fight of a chapter in order: [quest, phase]
function fightsOf(war) { const out = []; (war ? war.q : []).forEach((q) => (q.pe.length ? q.pe : []).forEach((p) => out.push([q, p]))); return out; }
function nextChapter(id) { const i = STORY_CH.findIndex((c) => c.id === id); return i >= 0 && i + 1 < STORY_CH.length ? STORY_CH[i + 1] : null; }

/* ---------- what beats the next fight ---------- */
const STORY_CLASSES = AFF_CLASSES.filter((c) => c !== "Beast");
function fightEnemies(ph) { return ph ? ph.st.flatMap((w) => w.e.map((e) => Object.assign({}, e, {w: w.w, tot: e.hp + e.bars.reduce((a, v) => a + v, 0)}))) : []; }
function classAdvice(ph) {
  const es = fightEnemies(ph), W = es.reduce((a, e) => a + e.tot, 0) || 1;
  return STORY_CLASSES.map((c) => {
    const off = es.reduce((a, e) => a + e.tot * aff(c, e.c), 0) / W, inc = es.reduce((a, e) => a + e.tot * aff(e.c, c), 0) / W;
    const strong = es.filter((e) => aff(c, e.c) > 1).reduce((a, e) => a + e.tot, 0) / W;
    return {c: c, off: off, inc: inc, strong: strong, sc: off / Math.sqrt(Math.max(0.5, inc))};
  }).sort((a, b) => b.sc - a.sc || a.c.localeCompare(b.c));
}
const traitHit = (np, e) => { if (!np || !np.se || np.se.add || !np.se.trait) return false; const t = nname(np.se.trait); return e.tr.some((x) => { const y = nname(x); return y === t || y.includes(t) || t.includes(y); }); };
function servantFight(s, ph) {
  const np = npcNp(s); if (!np || np.none || npcBaseAtk(s) == null) return null;
  const a = atlasOf(s), tgt = s.npTarget || (a && a.np && a.np.tg) || "", aoe = /aoe/i.test(tgt);
  if (/support/i.test(tgt)) return null;
  let removed = 0, total = 0, boss = null;
  ph.st.forEach((w) => {
    const es = w.e.map((e) => Object.assign({}, e, {tot: e.hp + e.bars.reduce((x, v) => x + v, 0)})); if (!es.length) return;
    const wt = es.reduce((x, e) => x + e.tot, 0); total += wt;
    const dm = es.map((e) => { const I = {lv: clamp(num(s.npLevel) || 1, 1, 5), oc: 1, se: traitHit(np, e), auto: true, atk: 0, def: 0, card: 0, np: 0, pow: 0, dp: 0, ecls: e.c, eattr: e.a};
      const r = npcCalc(s, np, I, AFF_CLASSES.includes(e.c) ? e.c : "Shielder"); return r ? r.avg : 0; });
    if (aoe) removed += es.reduce((x, e, i) => x + Math.min(e.tot, dm[i]), 0);
    else removed += Math.max.apply(null, es.map((e, i) => Math.min(e.tot, dm[i])));
    es.forEach((e, i) => { if (!boss || e.tot > boss.e.tot) boss = {e: e, dmg: dm[i]}; });
  });
  if (!total) return null;
  return {s: s, aoe: aoe, frac: removed / total, boss: boss, rank: scoreOf(s, null, "power").total};
}
function servantAdvice(ph) {
  return S.servants.map((s) => servantFight(s, ph)).filter(Boolean).sort((a, b) => b.frac - a.frac || b.rank - a.rank).slice(0, 6);
}

/* ---------- the page ---------- */
TABS.push("story");
(function () { if ((location.hash || "").slice(1) === "story") S.tab = "story"; })();
// some enemies have no picture on Atlas Academy (BB Dubai, Kishinami Hakuno in Archetype Inception): the playable
// servant's face stands in, then the class emblem; never an empty box
const enemyAtlas = new Map();
function enemyServant(e) {
  const k = e.sid + "|" + e.n + "|" + e.c; if (enemyAtlas.has(k)) return enemyAtlas.get(k);
  const nm = nick(e.n), cls = (x) => !e.c || x.c === e.c;
  // the same servant, or the same name (in its class first); "Kishinami Hakuno" is "Kishinami Hakuno (Male)"
  const a = (e.sid && ATLAS_S.find((x) => x.id === e.sid)) || (nm ? ATLAS_S.find((x) => NICK_N.get(x.no) === nm && cls(x)) || ATLAS_S.find((x) => NICK_N.get(x.no) === nm)
    || ATLAS_S.find((x) => NICK_B.get(x.no) === nm && cls(x)) || ATLAS_S.find((x) => NICK_B.get(x.no) === nm) : null) || null;
  enemyAtlas.set(k, a); return a;
}
function enemyFaces(e) {
  const out = [], a = enemyServant(e);
  if (e.f) out.push(e.f);
  if (a && a.f) out.push(aimg(a.f));
  return [...new Set(out)];
}
const enemyIcon = (e) => {
  const fs = enemyFaces(e), emb = CLASS_LOGO[e.c] ? `<img class="st-face emb" src="${CLASS_LOGO[e.c]}" alt="">` : `<i class="st-face none" aria-hidden="true"></i>`;
  return fs.length ? `<span class="st-fwrap"><img class="st-face" src="${esc(fs[0])}" data-alt="${esc(fs.slice(1).join("|"))}" alt="" loading="lazy" decoding="async">${emb.replace("st-face", "st-face fb")}</span>` : `<span class="st-fwrap">${emb}</span>`;
};
const clsChip = (c) => CLASS_LOGO[c] ? `<img class="st-cls" src="${CLASS_LOGO[c]}" alt="${esc(c)}" title="${esc(c)}">` : `<span class="st-cls t" title="${esc(c || "Unknown class")}">${esc(ABBR[c] || (c || "?").slice(0, 3).toUpperCase())}</span>`;
function waveHTML(w, ph) {
  return `<div class="st-wave"><h5>Wave ${w.w || "?"}${w.call.length ? ` <small>+ ${plural(w.call.length, "reinforcement")}</small>` : ""}</h5><ul class="st-enemies">${w.e.concat(w.call.map((x) => Object.assign({}, x, {rein: true}))).map((e) => `
    <li class="st-en${/^(servant|danger|boss)$/.test(e.role) || e.bars.length ? " boss" : ""}${e.rein ? " rein" : ""}">${enemyIcon(e)}${clsChip(e.c)}
      <div class="st-en-m"><b>${esc(e.n)}</b><span>${esc([e.c, e.a, e.lv ? "Lv " + e.lv : ""].filter(Boolean).join(" · "))}${e.ct ? ` · charge ${e.ct}` : ""}${e.rein ? " · arrives later" : ""}</span>
        ${e.tr.length ? `<span class="st-tr">${e.tr.slice(0, 6).map((t) => `<i>${esc(t)}</i>`).join("")}</span>` : ""}</div>
      <div class="st-hp"><b>${fmt(e.hp)}</b>${e.bars.length ? `<span>${e.bars.map((h) => "+ " + fmt(h)).join(" ")}</span>` : ""}<small>HP${e.bars.length ? " · " + (e.bars.length + 1) + " bars" : ""}</small></div></li>`).join("")}</ul></div>`;
}
// 0.26.1: worth borrowing for this fight: your Guests of the right classes (the Guests on the Servants page, not only
// the old Guests tab's list), and, signed in, your friends' supports (storyBorrowFriends, from 43-friends.js)
let storyBorrowFriends = () => [];
function storyBorrow(topCls) {
  const seen = new Set(), out = [];
  const add = (name, cls, who, cu) => { const k = normName(name) + "|" + (who || ""); if (!name || !topCls.has(cls) || seen.has(k)) return; seen.add(k); out.push({name: name, cls: cls, who: who, custom: !!cu}); };
  S.servants.filter((s) => s.wish).forEach((s) => add(s.name, s.cls, "", s.custom));
  (S.guests || []).forEach((g) => { if (g && !g.movedTo) add(g.name, g.cls); });
  storyBorrowFriends().forEach((f) => add(f.name, f.cls, f.who, f.custom));
  return out.slice(0, 6);
}
function adviceHTML(ph, q, p, war) {
  if (!ph) return "";
  const cls = classAdvice(ph).slice(0, 4), sv = servantAdvice(ph), mine = new Set(sv.map((x) => x.s.id));
  const topCls = new Set(cls.slice(0, 3).map((x) => x.c));
  const borrow = storyBorrow(topCls);
  const pct = (v) => Math.round(v * 100) + "%";
  return `<section class="st-next" aria-labelledby="st-next-h"><header><p class="st-k">${stWho("Your next fight", "{n}'s next fight")}</p><h3 id="st-next-h">${esc(secLabel(q))} · ${esc(q.n)} <small>battle ${q.pe.indexOf(p) + 1} of ${q.pe.length}</small></h3>${ST.other ? "" : `<button type="button" class="btn sm st-to-bt" data-action="st-battle" title="Load this fight's waves and enemies in the Battle simulator">Try it in Battle</button>`}</header>
    <div class="st-cls-row">${cls.map((x) => `<div class="st-ccard${x.off > 1.2 ? " good" : ""}">${clsChip(x.c)}<div><b>${esc(x.c)}</b><span>${x.strong ? `strong against ${pct(x.strong)} of the HP` : "no advantage"}; takes ${x.inc > 1.2 ? "<em>more</em>" : x.inc < 0.9 ? "less" : "normal"} damage</span></div></div>`).join("")}</div>
    ${sv.length ? `<h4 class="st-sub">${stWho("Best from your list", "Best from {n}'s list")}</h4><ol class="st-best">${sv.map((x, i) => `<li><button type="button" class="st-sv" data-action="goto" data-id="${esc(x.s.id)}">${iconHTML(x.s, "sm")}
        <span class="st-sv-m"><b>${nmHTML(x.s)}</b>${x.s.wish ? `<i class="tag">Guest</i>` : ""}<span>${esc(x.s.cls || "")} · ${x.aoe ? "AoE" : "single target"} NP${num(x.s.npLevel) || 1}</span></span>
        <span class="st-sv-n"><b>${pct(Math.min(1, x.frac))}</b><small>of the fight's HP with one NP a wave</small>${x.boss ? `<small>≈ ${fmt(Math.round(x.boss.dmg))} on ${esc(x.boss.e.n)} (${fmt(x.boss.e.tot)} HP)</small>` : ""}</span></button></li>`).join("")}</ol>`
      : `<p class="tr-none">${stWho("No servant on your list has ATK and an NP Damage row filled in yet, so there's nothing to compare. Fill in from NA on the servant page.", "No servant on {n}'s list has ATK and an NP Damage row filled in yet, so there's nothing to compare.")}</p>`}
    ${borrow.length ? `<p class="st-borrow">Worth borrowing: ${borrow.map((g) => `<b>${nmHTML(g)}</b> <small>(${esc(g.cls)}${g.who ? ", " + esc(g.who) + "'s support" : ""})</small>`).join(", ")}</p>` : ""}
    <p class="st-note">One NP a wave with no buffs, against each enemy's class and attribute, with class passives and your equipped Craft Essence. Buffs and the order you fire NPs in change it.</p></section>`;
}
function chipHTML(c) {
  const p = stPos(), on = !!(ST.view && ST.view.w === c.id), here = !!(p && p.w === c.id), done = chDone(c.id);
  return `<button type="button" class="st-ch${on ? " on" : ""}${here ? " here" : ""}${done ? " done" : ""}" data-action="st-ch" data-w="${c.id}" aria-pressed="${on}" style="${palVars(c)}">${plateHTML(c)}<b>${done ? OK_MARK : ""}${esc(c.n)}${done ? `<span class="sr"> (cleared)</span>` : ""}${c.jp ? `<i class="st-jpk" title="Only on JP so far">JP</i>` : ""}</b>${here ? `<small>${stWho("You're here", "{n}'s here")}</small>` : ""}</button>`;
}
// "24 sections, 3 fragments and an opening": the game's own numbers count as sections (one in two parts once), the rest goes by its name
function secTally(war) {
  const nums = new Set(), rest = new Map(), seen = new Set();
  war.q.forEach((q, i) => {
    const m = /^Section (\d+)/.exec(q.lab || ""); if (m) return void nums.add(m[1]);
    const lab = String(q.lab || "").replace(/-\d+$/, ""); if (seen.has(lab)) return; seen.add(lab); // in parts
    const k = (/fragment|interlude|prologue|epilogue|opening|introduction|prelude|side story|\bact\b/i.exec(q.lab + " " + q.n) || [i ? "interlude" : "opening"])[0].toLowerCase(); rest.set(k, (rest.get(k) || 0) + 1);
  });
  const l = [...rest].sort((a, b) => b[1] - a[1]).map(([k, n]) => n > 1 ? `${n} ${k === "side story" ? "side stories" : k + "s"}` : `${/^[aeiou]/.test(k) ? "an" : "a"} ${k}`);
  if (!nums.size) return plural(war.q.length, "section"); // events have no numbers of their own
  l.unshift(plural(nums.size, "section")); return l.length > 1 ? l.slice(0, -1).join(", ") + " and " + l[l.length - 1] : l[0];
}
// one section: a row you click open; the open one shows its battles and their enemies
function secRowHTML(war, q, i, ctx) {
  const done = ctx.posQi >= 0 && i < ctx.posQi, isPos = i === ctx.posQi, open = q.id === ctx.q.id && !ST.shut;
  const head = `<button type="button" class="st-row-h" data-action="st-q" data-q="${q.id}" aria-expanded="${open}">
      <span class="st-row-k">${secLabel(q) === q.n ? "" : esc(secLabel(q))}</span><span class="st-row-n"><b>${esc(q.n)}</b>${q.sp ? `<small>${esc(q.sp)}</small>` : ""}</span>
      <span class="st-row-m">${q.pe.length ? plural(q.pe.length, "battle") : "Story only"}${q.lv && q.lv !== "0" ? ` · Lv ${esc(q.lv)}` : ""}</span>
      ${isPos ? `<span class="st-row-tag">${stWho("You're here", "{n}'s here")}</span>` : done ? `<span class="st-row-done">${OK_MARK}Cleared</span>` : ""}<span class="st-row-ch" aria-hidden="true"></span></button>`;
  const cls = `st-row${done ? " done" : ""}${isPos ? " here" : ""}${open ? " open" : ""}`;
  if (!open) return `<article class="${cls}" data-q="${q.id}">${head}</article>`;
  const v = ST.view, pIdx = Math.max(0, q.pe.indexOf(v.ph));
  const ph = q.pe.length ? ST.phases[q.id + "-" + q.pe[pIdx]] : null, pk = "story:phase:" + q.id + "-" + q.pe[pIdx];
  const sp = stPos(), atQ = ctx.here && sp.q === q.id, pj = atQ ? q.pe.indexOf(sp.ph) : -1;
  const battles = q.pe.length > 1 ? `<div class="st-bats" role="tablist" aria-label="Battles">${q.pe.map((p, j) => { const bd = done || (atQ && j < pj); return `<button type="button" role="tab" class="st-bat${j === pIdx ? " on" : ""}${atQ && p === sp.ph ? " here" : ""}${bd ? " done" : ""}" data-action="st-ph" data-ph="${p}" aria-selected="${j === pIdx}">${bd ? OK_MARK : ""}Battle ${j + 1}</button>`; }).join("")}</div>` : "";
  const isHere = atQ && q.pe[pIdx] === sp.ph;
  const fight = !q.pe.length ? `<p class="tr-none">Story only: no battles in this section.</p>`
    : ph ? `${ph.fld.length ? `<p class="st-fld">Field: ${ph.fld.map(esc).join(", ")}</p>` : ""}${ph.st.map((w) => waveHTML(w, ph)).join("") || `<p class="tr-none">No enemies listed for this battle.</p>`}`
    : ST.err[pk] ? `<div class="st-msg"><p>Couldn't load this battle's enemies.</p><button type="button" class="btn sm" data-action="st-retry">Try again</button></div>` : `<div class="skeleton" style="height:180px"></div>`;
  return `<article class="${cls}" data-q="${q.id}">${head}
    <div class="st-row-b">
      <div class="st-row-top"><dl class="st-qm">${q.lv && q.lv !== "0" ? `<div><dt>Rec. Lv</dt><dd>${esc(q.lv)}</dd></div>` : ""}${q.ap ? `<div><dt>AP</dt><dd>${q.ap}</dd></div>` : ""}<div><dt>Battles</dt><dd>${q.pe.length}</dd></div></dl>
        ${q.pe.length ? `<div class="st-here-row">${ST.other ? (isHere ? `<span class="st-here-tag">${stWho("", "{n}'s here")}</span>` : "") : isHere ? `<span class="st-here-tag">You're here</span><button type="button" class="btn sm primary" data-action="st-next">Cleared it: next fight</button>` : `<button type="button" class="btn sm" data-action="st-here">I'm here</button>`}</div>` : ""}</div>
      ${battles}
      <div class="st-fight">${fight}</div></div></article>`;
}
function storyHTML() {
  const partDone = (k) => STORY_CH.filter((c) => c.part === k).every((c) => chDone(c.id));
  const parts = `<div class="seg st-parts" role="tablist" aria-label="Story parts">${STORY_PARTS.map(([k, t]) => `<button type="button" role="tab" data-action="st-part" data-k="${k}" aria-selected="${ST.part === k}"${partDone(k) ? ` class="done"` : ""}>${partDone(k) ? OK_MARK : ""}${t}${partDone(k) ? `<span class="sr"> (cleared)</span>` : ""}</button>`).join("")}</div>`;
  const chips = STORY_CH.filter((c) => c.part === ST.part).map(chipHTML).join("");
  const P = stPos(), nDone = P ? STORY_CH.filter((c) => chDone(c.id)).length : 0;
  const posLine = P ? (() => { const c = STORY_BY.get(P.w), w = ST.wars[P.w], q = w && w.q.find((x) => x.id === P.q); return `${stWho("You're at", "<b>{n}</b> is at")} <b>${esc(c.n)}</b>${q ? ` · ${esc(secLabel(q))}, battle ${Math.max(1, q.pe.indexOf(P.ph) + 1)}` : ""}.${nDone ? ` <span class="st-cleared">${OK_MARK}${plural(nDone, "chapter")} cleared</span>` : ""}`; })()
    : ST.other ? `<b>${esc(ST.other.name)}</b> hasn't set a story position yet.` : "Pick the chapter you're on, then the section and battle you've reached.";
  const head = `<header class="st-head"><div><h2>Story</h2><p class="st-pos">${posLine}</p></div>
    ${ST.other ? "" : `<label class="st-theme"><input type="checkbox" data-st-theme${ST.theme ? " checked" : ""}> Chapter look on the other pages</label>`}</header>`;
  let body = "";
  const v = ST.view;
  if (v) {
    const c = STORY_BY.get(v.w), war = ST.wars[v.w], k = "story:war:" + v.w;
    if (!war) body = ST.err[k] ? `<div class="st-msg"><p>${ST.err[k] === "offline" ? "You're offline, and this chapter isn't saved in this browser yet." : "Atlas Academy didn't answer for this chapter."}</p><button type="button" class="btn sm" data-action="st-retry">Try again</button></div>` : `<div class="skeleton" style="height:260px"></div>`;
    else if (!war.q.length) body = `<p class="tr-none">${esc(c.n)} has no story sections in ${RGN}'s data yet.</p>`;
    else {
      const qi = Math.max(0, war.q.findIndex((x) => x.id === v.q)), q = war.q[qi], here = !!(P && P.w === v.w);
      const posQi = here ? war.q.findIndex((x) => x.id === P.q) : chDone(v.w) ? war.q.length : -1;
      const strip = `<div class="st-strip"><button type="button" class="st-arrow" data-action="st-sec" data-d="-1" aria-label="Previous section"${qi ? "" : " disabled"}>‹</button>
        <div class="st-secs" role="tablist" aria-label="Sections">${war.q.map((x, i) => `<button type="button" role="tab" class="st-sec${i === qi ? " on" : ""}${i < posQi ? " done" : ""}${i === posQi ? " here" : ""}" data-action="st-go" data-q="${x.id}" aria-selected="${i === qi}" title="${esc(secLabel(x) + ": " + x.n + (i < posQi ? " (cleared)" : ""))}">${esc(nodeLabel(x))}</button>`).join("")}</div>
        <button type="button" class="st-arrow" data-action="st-sec" data-d="1" aria-label="Next section"${qi < war.q.length - 1 ? "" : " disabled"}>›</button></div>`;
      const ctx = {q: q, here: here, posQi: posQi};
      body = `<div class="st-chapter" style="${palVars(c)}">
        <div class="st-title">${plateHTML(c, true)}<div><h3>${esc(c.jp ? c.ln : war.n || c.ln)}</h3>${c.jn ? `<p class="st-jn" lang="ja">${esc(c.jn)}</p>` : ""}<p>${c.jp ? `<span class="st-only">Only on JP so far</span> · ` : ""}${secTally(war)} · ${plural(fightsOf(war).length, "battle")}${chDone(v.w) ? ` · <span class="st-cleared">${OK_MARK}Cleared</span>` : ""}</p>${storyGuidesHTML(c.id)}</div></div>
        ${strip}
        <div class="st-list">${war.q.map((x, i) => secRowHTML(war, x, i, ctx)).join("")}</div></div>`;
    }
  }
  // the next fight, wherever you're browsing
  let next = "";
  if (P) {
    const war = ST.wars[P.w], q = war && war.q.find((x) => x.id === P.q), ph = q ? ST.phases[q.id + "-" + P.ph] : null;
    if (q && ph) next = adviceHTML(ph, q, P.ph, war);
  }
  return head + next + `<nav class="st-nav" aria-label="Chapters">${parts}<div class="st-chips">${chips}</div></nav>` + body;
}
function renderStory() {
  const el = document.getElementById("story"); if (!el) return;
  if (S.tab !== "story") { if (el.firstChild) el.innerHTML = ""; return; }
  const sx = el.querySelector(".st-secs"), keep = sx ? sx.scrollLeft : null;
  el.innerHTML = storyHTML();
  const ns = el.querySelector(".st-secs");
  if (ns) {
    if (keep != null) ns.scrollLeft = keep;
    const on = ns.querySelector(".st-sec.on");
    if (on && (keep == null || on.offsetLeft < ns.scrollLeft || on.offsetLeft + on.offsetWidth > ns.scrollLeft + ns.clientWidth)) ns.scrollLeft = on.offsetLeft - ns.clientWidth / 2 + on.offsetWidth / 2;
  }
  storyNeed();
}
// load what the page shows: the chapter you're browsing and its battle, and your own next fight
let storyNeedBusy = false;
async function storyNeed() {
  if (storyNeedBusy) return; storyNeedBusy = true;
  let changed = false;
  try {
    const want = [];
    const P = stPos();
    if (ST.view) want.push(ST.view);
    if (P && (!ST.view || P.w !== ST.view.w || P.q !== ST.view.q || P.ph !== ST.view.ph)) want.push(P);
    for (const v of want) {
      const had = !!ST.wars[v.w], hadErr = !!ST.err["story:war:" + v.w], war = await storyWar(v.w); if (!had && war) changed = true;
      if (!war) { if (!hadErr && ST.err["story:war:" + v.w]) changed = true; continue; }
      let q = war.q.find((x) => x.id === v.q);
      if (!q && war.q.length) { q = war.q.find((x) => x.pe.length) || war.q[0]; v.q = q.id; v.ph = q.pe[0] || 0; changed = true; }
      if (q && q.pe.length && !q.pe.includes(v.ph)) { v.ph = q.pe[0]; changed = true; }
      if (q && q.pe.length) { const k = q.id + "-" + v.ph, had2 = !!ST.phases[k], hadE = !!ST.err["story:phase:" + k]; const ph = await storyPhase(q.id, v.ph, v.w); if ((ph && !had2) || (!ph && !hadE && ST.err["story:phase:" + k])) changed = true; }
    }
  } finally { storyNeedBusy = false; }
  if (changed && ST.pos) storySave();
  if (changed) { if (S.tab === "story") renderStory(); storyPaint(); }
}
function storySetPos(w, q, ph) {
  const was = ST.pos ? ST.pos.w : 0;
  ST.pos = {w: w, q: q, ph: ph}; storySave();
  if (was !== w) storyRepaint(); else storyPaint();
}
document.addEventListener("click", (e) => {
  const b = e.target.closest && e.target.closest("[data-action]"); if (!b) return;
  const a = b.dataset.action; if (!/^st-/.test(a)) return;
  const v = ST.view, war = v ? ST.wars[v.w] : null;
  if (a === "st-part") { ST.part = b.dataset.k; storySave(); renderStory(); return; }
  if (a === "st-ch") { const w = num(b.dataset.w), P = stPos(); ST.shut = false; ST.view = P && P.w === w ? {w: w, q: P.q, ph: P.ph} : {w: w, q: 0, ph: 0}; renderStory(); return; }
  if (a === "st-retry") { Object.keys(ST.err).forEach((k) => delete ST.err[k]); renderStory(); return; }
  if (!v || !war) return;
  const qi = Math.max(0, war.q.findIndex((x) => x.id === v.q));
  if (a === "st-sec" || a === "st-q" || a === "st-go") {
    const nq = a === "st-sec" ? war.q[clamp(qi + Number(b.dataset.d), 0, war.q.length - 1)] : war.q.find((x) => x.id === num(b.dataset.q));
    if (!nq) return;
    // a row's own heading opens or folds it, and stays where it was on screen; the strip and arrows open a
    // section and bring it into view
    const keepTop = a === "st-q" ? b.getBoundingClientRect().top : null;
    if (a === "st-q" && nq.id === v.q) ST.shut = !ST.shut;
    else { ST.shut = false; if (nq.id !== v.q) ST.view = {w: v.w, q: nq.id, ph: nq.pe[0] || 0}; }
    renderStory();
    const row = document.querySelector(`#story .st-row[data-q="${nq.id}"]`);
    if (row && keepTop != null) window.scrollBy(0, row.getBoundingClientRect().top - keepTop);
    else if (row) row.scrollIntoView({block: "start", behavior: RM.matches ? "auto" : "smooth"});
    const nb = document.querySelector(a === "st-sec" ? `#story [data-action="st-sec"][data-d="${b.dataset.d}"]` : `#story [data-action="${a}"][data-q="${nq.id}"]`);
    if (nb && !nb.disabled) nb.focus({preventScroll: true});
    return;
  }
  if (a === "st-ph") { ST.view = {w: v.w, q: v.q, ph: num(b.dataset.ph)}; renderStory(); return; }
  if (ST.other && (a === "st-here" || a === "st-next")) return;
  if (a === "st-here") { storySetPos(v.w, v.q, v.ph); renderStory(); toast("Story position set: " + STORY_BY.get(v.w).n + "."); return; }
  if (a === "st-next") {
    const all = fightsOf(war), i = all.findIndex(([q, p]) => q.id === ST.pos.q && p === ST.pos.ph);
    ST.shut = false;
    if (i >= 0 && i + 1 < all.length) {
      const [q, p] = all[i + 1], moved = q.id !== v.q; storySetPos(v.w, q.id, p); ST.view = {w: v.w, q: q.id, ph: p}; renderStory();
      const row = moved && document.querySelector(`#story .st-row[data-q="${q.id}"]`); if (row) row.scrollIntoView({block: "start", behavior: RM.matches ? "auto" : "smooth"});
      return;
    }
    const nc = nextChapter(v.w);
    if (nc) { storySetPos(nc.id, 0, 0); ST.view = {w: nc.id, q: 0, ph: 0}; ST.part = nc.part; storySave(); renderStory(); toast(STORY_BY.get(v.w).n + " cleared. On to " + nc.n + "!"); }
    else toast("That's the last chapter " + RGN + " has. Well done, Master.");
  }
});
document.addEventListener("change", (e) => {
  const t = e.target; if (!t || !t.matches || !t.matches("input[data-st-theme]")) return;
  ST.theme = t.checked; storySave(); storyRepaint();
});
document.addEventListener("error", (e) => {
  const t = e.target; if (!t || !t.classList) return;
  if (t.classList.contains("st-face") && t.dataset.alt) { const [nx, ...rest] = t.dataset.alt.split("|"); t.dataset.alt = rest.join("|"); t.src = nx; return; }
  if (t.classList.contains("st-face")) t.classList.add("bad");
  if (t.classList.contains("story-plate")) { t.classList.add("bad"); if (!t.nextElementSibling) t.insertAdjacentHTML("afterend", `<span class="story-plate txt">${esc(t.alt)}</span>`); }
  if (t.classList.contains("st-cap")) { t.classList.add("bad"); const tx = t.parentElement && t.parentElement.querySelector(".st-txt"); if (tx) tx.hidden = false; }
}, true);
// a plate that loads as an empty placeholder (a few pixels) is no plate: the drawn one stands in
document.addEventListener("load", (e) => {
  const t = e.target; if (!t || !t.classList || !(t.classList.contains("st-cap") || t.classList.contains("story-plate")) || t.naturalWidth >= 40) return;
  t.dispatchEvent(new Event("error"));
}, true);
const renderChrome24s = renderChrome;
renderChrome = function () {
  const r = renderChrome24s.apply(this, arguments);
  const v = document.getElementById("view-story"); if (v) v.hidden = S.tab !== "story";
  renderStory(); storyPaint();
  return r;
};
const renderAll24s = renderAll;
renderAll = function () { const r = renderAll24s.apply(this, arguments); renderStory(); return r; };

/* ---------- the chapter's look on the rest of the page ---------- */
const storyOn = () => !paperOn() && !!(ST.theme && ST.pos && STORY_BY.has(ST.pos.w)) && !pageActive() && S.tab !== "event";
// 0.26.1: livelier: more of the chapter's own particles, slow glows in its colours, light turning around the summoning
// circle (which stays, tinted), and one touch of its own per kind (heat, lightning, shooting stars, mist, pulses)
const SB_EXTRA = {embers: '<b class="sb-heat"></b>', icefire: '<b class="sb-heat"></b><b class="sb-mist"></b>', rain: '<b class="sb-flash"></b><b class="sb-mist"></b>',
  stars: '<b class="sb-shoot"></b><b class="sb-shoot s2"></b>', rings: '<b class="sb-shoot"></b><b class="sb-pulse"></b>', beams: '<b class="sb-shoot s2"></b><b class="sb-pulse"></b>',
  snow: '<b class="sb-mist"></b><b class="sb-mist m2"></b>', fog: '<b class="sb-mist"></b><b class="sb-mist m2"></b>', waves: '<b class="sb-shine"></b><b class="sb-shine s2"></b>',
  grid: '<b class="sb-pulse"></b><b class="sb-pulse p2"></b>', motes: '<b class="sb-pulse"></b>', dust: '<b class="sb-heat dusk"></b>', petals: '<b class="sb-shine petal"></b>', leaves: '<b class="sb-mist"></b>'};
function storyBgHTML(c) {
  let seed = c.id * 7919 + 17; const r = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const n = Math.round(({embers: 22, snow: 26, icefire: 28, petals: 18, leaves: 18, stars: 36, motes: 20, dust: 26, rain: 30, fog: 6, waves: 4, beams: 7, rings: 4, grid: 3}[c.m] || 18) * (["fog", "waves", "beams", "rings", "grid"].includes(c.m) ? 1 : 1.6));
  let h = "";
  for (let i = 0; i < n; i++) {
    const x = (r() * 100).toFixed(1), y = (r() * 100).toFixed(1), s = (0.55 + r() * 0.9).toFixed(2), d = (c.m === "rain" ? 0.9 + r() * 0.8 : c.m === "stars" ? 2.5 + r() * 4 : 9 + r() * 14).toFixed(1);
    const dl = (-r() * 20).toFixed(1), k = c.m === "icefire" ? (i % 2 ? 2 : 1) : 1 + (i % 3), rz = Math.round(r() * 360), sw = ((r() - 0.5) * 12).toFixed(1);
    h += `<i class="k${k}" style="--x:${x}%;--y:${y}%;--s:${s};--d:${d}s;--dl:${dl}s;--r:${rz}deg;--sw:${sw}vw;--i:${i}"></i>`;
  }
  return `<b class="sb-glow g1"></b><b class="sb-glow g2"></b><b class="sb-glow g3"></b><b class="sb-rays"></b>${SB_EXTRA[c.m] || ""}<div class="sb-parts">${h}</div>`;
}
let storyBgKey = "";
function storyPaint() {
  const on = storyOn(), c = on ? STORY_BY.get(ST.pos.w) : null;
  document.documentElement.classList.toggle("story-on", !!c);
  // the backdrop
  let bg = document.getElementById("story-bg");
  if (c && !bg) { const pb = document.querySelector(".page-bg"); if (pb) { pb.insertAdjacentHTML("afterend", `<div id="story-bg" class="story-bg" aria-hidden="true"></div>`); bg = document.getElementById("story-bg"); } }
  if (bg) {
    if (c && storyBgKey !== String(c.id)) { storyBgKey = String(c.id); bg.dataset.m = c.m; bg.style.cssText = `--c1:${c.pal[0]};--c2:${c.pal[1]};--c3:${c.pal[2]}`; bg.innerHTML = storyBgHTML(c); }
    bg.classList.toggle("on", !!c); bg.classList.toggle("lt", !isDark());
  }
  // the chapter's plate next to the logo
  const brand = document.querySelector(".brand");
  let plate = document.getElementById("story-plate");
  if (c && brand) {
    if (!plate) { brand.insertAdjacentHTML("beforeend", `<button type="button" id="story-plate" class="story-plate-btn" data-action="tab" data-tab="story"></button>`); plate = document.getElementById("story-plate"); }
    const src = plateUrl(c), key = c.id + "|" + src;
    if (plate.dataset.k !== key) { plate.dataset.k = key; plate.style.cssText = palVars(c); plate.innerHTML = src ? `<img class="story-plate" src="${esc(src)}" alt="${esc(c.n)}">` : `<span class="story-plate txt">${esc(c.n)}</span>`; }
    plate.title = "Story: " + c.n + ". Open the Story page"; plate.hidden = false;
  } else if (plate) plate.hidden = true;
  // the page's colours
  if (c) {
    const key = c.id + "|" + isDark();
    // 0.26.1: the chapter's main colour runs through the page a little stronger (like the brighter classes do)
    if (curPal !== c.pal || storyPalKey !== key) { storyPalKey = key; curPal = c.pal; curExtra = hexToRgb(c.pal[0]); PAGE.pal = c.pal.map(hexToRgb); paintPage(); }
    // and the summoning circle stays, in the chapter's colours (it used to be put away)
    setIdle(true);
    const idle = document.getElementById("idle-bg"); if (idle && idle.dataset.st !== String(c.id)) { idle.dataset.st = String(c.id); idle.classList.add("st-tint"); idle.style.cssText = palVars(c); }
  } else if (storyPalKey) {
    // it was on (an Event page opened, or the look was turned off): the page's own colours come back
    storyPalKey = ""; themeKey9 = ""; syncPageTheme();
  }
  if (!c) { const idle = document.getElementById("idle-bg"); if (idle && idle.dataset.st) { delete idle.dataset.st; idle.classList.remove("st-tint"); idle.style.cssText = ""; } }
}
let storyPalKey = "";
// turning the look on or off, or a new chapter: the page's own theme is worked out again first
function storyRepaint() { storyPalKey = ""; themeKey9 = ""; syncPageTheme(); setTimeout(storyPaint, 0); }
const applyTheme24s = applyTheme;
applyTheme = async function (s) { const r = await applyTheme24s(s); storyPaint(); return r; };
DARK_Q.addEventListener("change", () => { storyPalKey = ""; storyPaint(); });
// the light/dark switch: the backdrop and the page's colours are drawn again once the theme has changed (0.53.0: see setTheme)
document.addEventListener("fgi-theme", () => { storyPalKey = ""; storyPaint(); });
storyPaint();
if (ST.pos) storyWar(ST.pos.w).then((w) => { if (w) storyPaint(); });
