/* ================= 0.90.0: the servant page, top to bottom like a wiki page =================
   Noyr (30 Dec 2026): Servant info and Stats, Skills, Passive Skills, Append Skills, Noble Phantasm, Ascension Materials,
   Skill Reinforcement Materials, Bond Level, Availability, "all in our own design", in every look. What was on the page
   and isn't on that list keeps its place beside what it belongs to: your levels, HP and ATK after Stats, the Planner after
   the materials, the bond calculator in Bond Level; Command Codes, teammates, supports, Team and Notes come last.
   The order itself is renderDossier's (07-core-rendering-forms-events.js); this file has the new sections.
   - What's in them comes with the servant data (tools/fetch_pages.py, tools/gen_atlas.py): "co", "ja", "cv", "il", "pr", "hc",
     "bc", "ga" and ATLAS_GT. A servant of your own shows what they have and leaves out the rest.
   - Paper (60-paper.css) lays its top out like the wiki: the name and stars across, the facts on the left, the picture on
     the right, as wide as in the other looks (compactDossier). */
// how the HP and ATK climb: the game's curves come in fives, one for each rarity (names as on the F/GO wiki, checked against their shapes)
const SP_CURVES = ["Linear", "Reverse S", "S", "", "Semi Reverse S", "Semi S"], spCurve = (id) => SP_CURVES[Math.ceil(id / 5) - 1] || "";
const spPaper = () => document.documentElement.dataset.skin === "paper" && isWide();
const SP_FACT_IC = {sa: "B:325", sg: "B:321", na: "B:303", nd: "B:335", dt: "B:337"};
const SP_CARDS = ["Quick", "Arts", "Buster", "Extra"];

/* ---------- Servant info ---------- */
// what the page says about a servant: the game's data, or what a servant of your own was given
function spFacts(s) {
  const a = atlasOf(s);
  if (!a) {
    // (0.91.0) a servant of your own: what the Workshop was given, else the usual numbers of their class and rarity
    const p = pgKit(s), g = growthRec(s), at = (k) => [g[k][0], g[k][1], statAt(g, 100, k), statAt(g, 120, k)], st = g ? {hp: at("hp"), atk: at("atk"), lv: maxLvOf(num(s.rarity) || 5), curve: (GROWTH_BY[s.growth.type] || {}).t || ""} : {};
    if (!p) return {};
    const k = kitAt(s.kit, skSetIdx(s), kitNpIdx(s, s.kit)), np = k.np || {};
    return Object.assign(st, {ja: p.ja, cost: p.cost, cv: p.cv, il: p.il, base: baseStatsOf(pgRaw(p.b)), pr: p.pr, hits: p.hc, npHits: np.tg !== "Support" ? num(np.hits) || 0 : 0});
  }
  return recFacts(a);
}
// the same for a record of the game's data by itself: Past Chaldea's page (pcInfoHTML)
function recFacts(a) {
  return {no: a.no, ja: a.ja || a.jn || "", cost: a.co, cv: a.cv || "", il: a.il || "", curve: a.gc ? spCurve(a.gc) : "", hp: a.hp, atk: a.atk, lv: a.lv, base: baseStatsOf(a), pr: a.pr || null, hits: a.hc || null, npHits: a.np && a.np.h && a.np.tg !== "Support" ? a.np.h : 0};
}
/* Noyr (1 Jan 2027): hovering ATK or HP, the Grail rows too, fades in what it is with Fou: +1,000 (★3) and +2,000 (★4), and on
   JP +3,000 (★5), which NA doesn't have yet (FOU_CAP). A tap or the Tab key shows it too. */
function spFouHTML(v, lv) {
  return v == null ? "" : `<span class="sp-fou"><b>Lv ${lv} with Fou</b>${[1000, 2000, 3000].filter((n) => n <= FOU_CAP).map((n) => `<span class="sp-fou-${n / 1000}"><i>+${fmt(n)}</i>${fmt(v + n)}</span>`).join("")}</span>`;
}
// the rows: what's known (spFacts), their traits, and the button a trait becomes (on your list it filters your servants, in Past Chaldea everyone)
function spFactRows(f, info, chip) {
  const none = `<span class="muted">—</span>`, chips = (l) => l.length ? l.map((t) => chip(t)).join("") : none;
  const row = (t, v, o) => { o = o || {}; return `<div class="sp-f${o.cls ? " " + o.cls : ""}${o.fou ? " has-fou" : ""}"${o.h ? ` title="${esc(o.h)}"` : ""}${o.fou ? ` tabindex="0"` : ""}>${o.ic ? icHTML(o.ic, "sp-ic") : ""}<dt>${t}</dt><dd>${v}</dd>${o.fou || ""}</div>`; };
  const pair = (l) => `${fmt(l[0])}<i class="sp-sl">/</i>${fmt(l[1])}`, sex = info.traits.filter((t) => t === "Male" || t === "Female"), R = [];
  if (f.ja) R.push(row("Japanese name", `<span lang="ja">${esc(f.ja)}</span>`, {cls: "wide"}));
  if (f.no) R.push(row("ID", f.no));
  if (f.cost != null) R.push(row("Cost", f.cost, {cls: f.no ? "" : "wide"})); // (alone on its line, so ATK and HP stay side by side)
  if (f.atk) R.push(row("ATK", pair(f.atk), {fou: spFouHTML(f.atk[1], f.lv)}));
  if (f.hp) R.push(row("HP", pair(f.hp), {fou: spFouHTML(f.hp[1], f.lv)}));
  [[2, 100], [3, 120]].forEach(([i, L]) => { if (f.atk && f.hp && f.atk[i] != null && f.hp[i] != null) R.push(row(`Lv ${L} Grail ATK`, fmt(f.atk[i]), {cls: "gr", fou: spFouHTML(f.atk[i], L)}), row(`Lv ${L} Grail HP`, fmt(f.hp[i]), {cls: "gr", fou: spFouHTML(f.hp[i], L)})); });
  if (f.cv) R.push(row("Voice actor", esc(f.cv)));
  if (f.il) R.push(row("Illustrator", esc(f.il)));
  R.push(row("Attribute", info.attr ? chip("attr:" + info.attr) : none));
  R.push(row("Alignment", chips(info.order.concat(info.moral).map((v) => "align:" + v))));
  if (sex.length) R.push(row("Gender", chips(sex.map((v) => "trait:" + v))));
  if (f.curve) R.push(row("Growth curve", f.curve, {h: "How their HP and ATK climb between Lv 1 and their max level"}));
  (f.base || []).forEach((o) => R.push(row(esc(o.t), esc(o.v), {ic: SP_FACT_IC[o.k], h: o.h, cls: "bs-" + o.k})));
  R.push(row("Basic traits", chips(info.traits.filter((t) => !sex.includes(t)).map((v) => "trait:" + v)), {cls: "wide tags"}));
  return R.join("");
}
function spInfoHTML(s) {
  const f = spFacts(s), info = traitInfo(s); if (f.ja === s.name || s.asForm) f.ja = "";
  return `<section class="d-sec sp-info"><div class="sec-head"><h3>Servant info</h3>${S.readOnly || s.asForm ? "" : `<button type="button" class="btn ghost sm" data-action="edit-traits">${infoTags(info).length ? "Edit traits" : "Add traits"}</button>`}</div>
    <dl class="sp-facts">${spFactRows(f, info, tagChip)}</dl>${libLink(f.no) ? `<p class="sp-foot sp-lib"><a href="${libLink(f.no)}" target="_blank" rel="noopener">Read about them on Fate/Grand Librorum ↗</a></p>` : ""}</section>`;
}
/* Noyr (2 Jan 2027): "For Past Chaldea servant pages, can you add the servant information there too?" The same rows and Stats as
   on your own servant's page, from the game's data (`x` is the one on show, Super Aoko included). They took the place of the
   small table, the line of numbers and the tags that were there; a trait still filters Past Chaldea. */
function pcInfoHTML(x) {
  const f = recFacts(x), K = {attr: () => "attr", align: (v) => ORDERS.includes(v) ? "ord" : "mor", trait: () => "tr"}; if (f.ja === x.n || x.base) f.ja = "";
  const chip = (tag) => { const i = tag.indexOf(":"), v = tag.slice(i + 1); return `<button type="button" class="tr-tag k-${tagKind(tag)}" data-action="pc-tag" data-k="${K[tag.slice(0, i)](v)}" data-v="${esc(v)}" title="Show every servant with this">${esc(tagShort(tag))}</button>`; };
  const sex = x.g && x.g !== "Unknown" ? [x.g] : [], info = {attr: x.a || "", order: x.o || [], moral: x.m || [], traits: uniq(sex.concat(x.t || []))};
  return `<section class="d-sec sp-info"><h3>Servant info</h3><dl class="sp-facts">${spFactRows(f, info, chip)}</dl></section>`;
}
// under the five cards: how often each one hits; a support Noble Phantasm hits nobody
const spHitsHTML = (s) => hitsHTML(spFacts(s));
function hitsHTML(f) {
  if (!f.hits || !f.hits.some(Boolean)) return "";
  const one = (k, n, pic) => `<li class="h-${k.toLowerCase()}" title="${k}: ${plural(n, "hit")}">${pic}<span>${k}</span><b>${n}</b></li>`;
  return `<div class="sp-hits"><span class="sp-hk">Hits</span><ul>${f.hits.map((n, i) => n ? one(SP_CARDS[i], n, CARD_IMG[SP_CARDS[i]] ? `<img src="${CARD_IMG[SP_CARDS[i]]}" alt="">` : `<i class="sp-ex" aria-hidden="true">EX</i>`) : "").join("")}${f.npHits ? one("NP", f.npHits, `<i class="sp-ex np" aria-hidden="true">NP</i>`) : ""}</ul></div>`;
}

/* ---------- Stats: the six parameters ---------- */
const SP_PARAMS = ["Strength", "Endurance", "Agility", "Mana", "Luck", "NP"];
// E is one bar and A five; a + or − is in the letter only, and EX goes past the scale
const spRank = (r) => { const m = /^(EX|[A-E])/.exec(String(r || "").trim().toUpperCase()); return !m ? 0 : m[1] === "EX" ? 6 : 5 - "ABCDE".indexOf(m[1]); };
const spParamsHTML = (s) => paramsHTML(spFacts(s));
function paramsHTML(f) {
  if (!f.pr || !f.pr.some(Boolean)) return "";
  return `<section class="d-sec sp-stats"><h3>Stats</h3><dl class="sp-params">${SP_PARAMS.map((t, i) => {
    const r = f.pr[i] && f.pr[i] !== "None" ? f.pr[i] : "—", n = spRank(r);
    return `<div class="${n === 6 ? "ex" : ""}"><dt>${t}</dt><dd>${esc(r)}</dd><span class="sp-bar" aria-hidden="true">${[1, 2, 3, 4, 5].map((k) => `<i${k <= n ? ' class="on"' : ""}></i>`).join("")}</span></div>`;
  }).join("")}</dl></section>`;
}

/* ---------- Ascension and Skill Reinforcement Materials ---------- */
const spItem = (pic, n, name) => `<span class="sp-item" title="${esc(name)}: ${fmt(n)}"><img src="${esc(pic)}" alt="${esc(name)}" loading="lazy" decoding="async"><b>${n >= 1e4 ? qpShort(n) : fmt(n)}</b></span>`;
/* (0.96.0) Noyr (1 Jan 2027): "When I add materials, does it show here that i have enough?" Under each material of a step
   still to come: what you have / what it takes, and a green tick once that's enough for the step. The counts are the
   Materials page's and the Planner's (evPref.have). Until you've filled one in, and on someone else's list, only the cost
   shows, and a step you've passed keeps its cost alone. Each step is looked at by itself: two steps that take the same
   material both count all of it (what everything takes together is the Planner's job). */
const spTracks = () => !S.readOnly && Object.keys(evPref.have).length > 0;
const spAmt = (n) => n >= 1e4 ? qpShort(n) : fmt(n);
// rounded down, so 2,999,000 QP never reads as 3M/3M without its tick
const spHaveAmt = (n) => { const u = n >= 1e9 ? 1e7 : n >= 1e8 ? 1e6 : n >= 1e6 ? 1e5 : n >= 1e4 ? 1e3 : 1; return spAmt(Math.floor(n / u) * u); };
function spNeedParts(k, n, name) {
  if (!spTracks()) return {cls: "sp-item", tip: `${name}: ${fmt(n)}`, b: spAmt(n)};
  const h = haveOf(k), ok = h >= n;
  return {cls: "sp-item hv" + (ok ? " ok" : ""), tip: `${name}: you have ${fmt(h)} of ${fmt(n)}, ${ok ? "enough" : fmt(n - h) + " short"}`, b: `<span class="sp-h">${spHaveAmt(h)}</span>/${spAmt(n)}${ok ? `<span class="sr"> enough</span>` : ""}`};
}
const spNeed = (pic, k, n, name) => { const p = spNeedParts(k, n, name); return `<span class="${p.cls}" data-sp-k="${esc(k)}" data-sp-n="${n}" data-sp-t="${esc(name)}" title="${esc(p.tip)}"><img src="${esc(pic)}" alt="${esc(name)}" loading="lazy" decoding="async"><b>${p.b}</b></span>`; };
// a count changed (here, on the Materials or Event page, by Class Score, an import or sync): the open page follows
function spHavePatch() {
  const d = document.getElementById("dossier"); if (!d) return;
  document.querySelectorAll("#dossier [data-sp-k], #pc-dlg [data-sp-k]").forEach((el) => { const p = spNeedParts(el.dataset.spK, num(el.dataset.spN) || 0, el.dataset.spT); el.className = p.cls; el.title = p.tip; el.querySelector("b").innerHTML = p.b; });
  d.querySelectorAll("input[data-ev-have]").forEach((x) => { if (x !== document.activeElement) x.value = evPref.have[x.dataset.evHave] || ""; });
  plPatch();
}
const evPrefSave85 = evPrefSave;
evPrefSave = function () { evPrefSave85(); spHavePatch(); };
const evPrefFresh85 = evPrefFresh;
evPrefFresh = function () { const r = evPrefFresh85(); if (r) spHavePatch(); return r; };
// a row of the game's data: [material, amount, material, amount, …] and its QP
function spMatRow(label, sub, list, qp, done) {
  const it = [];
  for (let i = 0; i + 1 < (list || []).length; i += 2) { const m = ATLAS_MATS[list[i]]; if (m) it.push(done ? spItem(aimg(m[2]), list[i + 1], m[1]) : spNeed(aimg(m[2]), String(m[0]), list[i + 1], m[1])); }
  if (qp) it.push(done ? spItem(aimg(QP_IC), qp, "QP") : spNeed(aimg(QP_IC), "qp", qp, "QP"));
  return `<li class="${done ? "done" : ""}"><span class="sp-ml"><b>${label}</b><small>${done ? "Done" : sub}</small></span><span class="sp-items">${it.join("") || `<span class="muted">Nothing</span>`}</span></li>`;
}
const spSum = (l) => (l || []).reduce((x, y) => x + (y || 0), 0);
function spAscHTML(s) {
  const a = atlasOf(s); if (!a || !(a.ma || []).some((r) => r && r.length)) return "";
  const caps = ascCaps(a), n = ascDone(s, a);
  return `<section class="d-sec sp-mats mt-asc"><h3>Ascension Materials <small>${qpShort(spSum(a.qa))} QP for all four</small></h3>
    <ol class="sp-ml-list">${a.ma.map((r, i) => spMatRow(["1st", "2nd", "3rd", "4th"][i] || i + 1, `At Lv ${caps[i]}`, r, (a.qa || [])[i], i < n)).join("")}</ol></section>`;
}
let spApOpen = false;
/* (0.97.0) Noyr (1 Jan 2027): "where we can see how many of those we need for all 3 skills". The switch on the heading; what it
   says stays for every servant. With all three, a step takes its materials once for each skill that isn't past it yet, and a
   step all three have passed shows what it took. */
const SP_ALL3_KEY = "spirit-origin-list:v1:skmats3";
let spAll3 = lsGet(SP_ALL3_KEY) === "1";
function spSkillMatHTML(s) {
  const a = atlasOf(s); if (!a || !(a.ms || []).some((r) => r && r.length)) return "";
  const sk = skLevels(s), ap = apLevels(s), low = Math.min(...sk);
  const rows = (m, q, past, times = () => 1) => `<ol class="sp-ml-list two">${m.map((r, i) => { const x = times(i + 2); return spMatRow(`Lv ${i + 1} → ${i + 2}`, past(i + 2), (r || []).map((v, j) => j % 2 ? v * x : v), ((q || [])[i] || 0) * x, past(i + 2) === true); }).join("")}</ol>`;
  const left = (to) => sk.filter((v) => v < to).length, qpLeft = (a.qs || []).reduce((n, q, i) => n + (q || 0) * left(i + 2), 0), full = spSum(a.qs) * 3;
  const say = !spAll3 ? `for one skill; ${qpShort(full)} QP for all three` : !qpLeft ? `all three are at Lv 10; they took ${qpShort(full)} QP` : qpLeft < full ? `still to go for all three; ${qpShort(qpLeft)} QP` : `for all three; ${qpShort(full)} QP`;
  // (how many of yours are past a step; all of them: done)
  const by = (lv, total) => (to) => { const k = lv.filter((v) => v >= to).length; return k >= total ? true : k ? `${k} of ${total} done` : ""; };
  return `<section class="d-sec sp-mats mt-skill"><div class="sec-head"><h3>Skill Reinforcement Materials <small>${say}</small></h3>
      <div class="seg sp-all3" role="group" aria-label="Materials for">${[["One skill", false], ["All 3 skills", true]].map(([t, v]) => `<button type="button" data-action="sp-all3" data-v="${v ? 1 : 0}" aria-pressed="${spAll3 === v}">${t}</button>`).join("")}</div></div>
    ${rows(a.ms, a.qs, by(sk, 3), spAll3 ? (to) => left(to) || 3 : undefined)}
    ${(a.mp || []).some((r) => r && r.length) ? `<details class="sp-ap"${spApOpen ? " open" : ""}><summary>Append skill materials <small>for one skill</small></summary>${rows(a.mp, a.qp, by(ap, 5))}</details>` : ""}</section>`;
}
document.addEventListener("toggle", (e) => { if (e.target.matches && e.target.matches("#dossier .sp-ap, #pc-dlg .sp-ap")) spApOpen = e.target.open; }, true);

document.addEventListener("click", (e) => {
  const b = e.target.closest && e.target.closest('[data-action="sp-all3"]'); if (!b || (b.dataset.v === "1") === spAll3) return;
  spAll3 = b.dataset.v === "1"; lsSet(SP_ALL3_KEY, spAll3 ? "1" : "0"); const pc = pcDlg.contains(b); renderDossier(true);
  if (pc) { tfKeep(pcDlg, `[data-action="sp-all3"][data-v="${b.dataset.v}"]`, pcRenderDetail); return; } // (what you pressed stays under the pointer)
  const n = document.querySelector('#dossier .sp-all3 [aria-pressed="true"]'); if (n) n.focus({preventScroll: true});
});

/* ---------- Bond Level ---------- */
// the same for everyone in the game's data, except Mash ("bc"); the quartz isn't in Atlas's list, it's from the F/GO wiki
const SP_COINS = [5, 5, 5, 5, 5, 5, 20, 20, 20, 40, 50, 60, 60, 60, 60], BOND_SQ = {6: 3, 7: 3, 8: 3, 9: 3, 11: 30, 12: 30, 13: 30, 14: 30, 15: 30, 16: 30};
const SQ_PIC = "@@asset:saint-quartz.webp@@";
function spBondHTML(s) {
  const a = atlasOf(s), t = bcTable(s); if (!t) return "";
  const b = clamp(Math.floor(num(s.bond) || 0), 0, bondTopOf(s)), own = a ? null : pgKit(s), coins = own ? own.coins : a.bc || SP_COINS, sq = (n) => own ? own.sq[n - 1] : a.h ? 0 : BOND_SQ[n], ce = gsBondCe(s), top = bcTop(t);
  const cell = (n) => {
    const rw = [];
    if (coins[n - 1]) rw.push(a && a.ci ? spItem(aimg(a.ci), coins[n - 1], "Servant Coins") : `<span class="sp-item"><b>${coins[n - 1]} coins</b></span>`);
    if (sq(n)) rw.push(spItem(SQ_PIC, sq(n), "Saint Quartz"));
    if (n === 10 && ce && own) rw.push(`<span class="sp-item ce" title="${esc(ce.n)}">${ce.pic ? `<img src="${esc(ce.pic)}" alt="${esc(ce.n)}" loading="lazy" decoding="async">` : ""}<b>CE</b></span>`);
    else if (n === 10 && ce) rw.push(`<button type="button" class="sp-item ce" data-action="ce-open" data-no="${ce.no}"${s.pcNo ? ` data-from="${s.pcNo}"` : ""} title="${esc(ce.n)}"><img src="${esc(ceFace(ce))}" alt="${esc(ce.n)}" loading="lazy" decoding="async"><b>CE</b></button>`);
    if (own && own.t[n - 1]) rw.push(`<span class="sp-new">${esc(own.t[n - 1])}</span>`);
    if (n === 15 && !own && RG.id === "jp") rw.push(`<span class="sp-new">New passive</span>`);
    return `<li class="${n <= b ? "got" : n === b + 1 && !s.pcNo ? "next" : ""}"><span class="sp-bn"><i class="bg g${n <= 10 ? n : n - 10}" aria-hidden="true"></i><b>${n}</b></span>
      <span class="sp-bp"><b>${fmt(bcAt(t, n) - bcAt(t, n - 1))}</b><small><span class="sr">In total </span>${fmt(bcAt(t, n))}</small></span><span class="sp-items">${rw.join("")}</span></li>`;
  };
  const list = (from, to) => `<ol class="sp-bond">${Array.from({length: to - from + 1}, (_, i) => cell(from + i)).join("")}</ol>`;
  return `<section class="d-sec sp-bondsec"><div class="sec-head"><h3>Bond Level <small>${b ? `yours is ${b}; ` : ""}points for the level, the total so far, what it gives</small></h3>${own && !S.readOnly ? `<button type="button" class="btn ghost sm" data-action="ws-bond" data-id="${esc(s.id)}">${ce ? "Edit" : "Make their Bond CE"}</button>` : ""}</div>
    ${list(1, Math.min(10, top))}
    ${ce && own ? pgCeHTML(ce) : ce ? `<div class="sp-bce"><button type="button" class="sp-bce-p" data-action="ce-open" data-no="${ce.no}"${s.pcNo ? ` data-from="${s.pcNo}"` : ""} title="Open ${esc(ce.n)}"><img src="${esc(ceFace(ce))}" alt="" loading="lazy" decoding="async"></button>
      <div><span class="sp-k">Bond 10 Craft Essence</span><h4>${esc(ce.n)}</h4><div class="effect">${iconLinesHTML(null, (ce.x && ce.x.length ? ce.x : ce.e).join("\n"), true)}</div></div></div>` : ""}
    ${top > 10 ? `<h4 class="sp-h4">Past Bond 10 ${own ? "" : `<small>each level first takes a Chaldean Visionary Flame${top > 15 ? ", and Bond 16 a Great one" : ""}</small>`}</h4>${list(11, top)}` : ""}
  </section>`;
}

/* ---------- Availability ---------- */
const spDay = (d, y) => new Date(d * 864e5).toLocaleDateString("en-GB", {day: "numeric", month: "short", year: y ? "numeric" : undefined, timeZone: "UTC"});
const SP_SHOW = 9; let spAllFor = "";
function spAvailHTML(s) {
  const a = atlasOf(s); if (!a) return "";
  const now = Math.floor(Date.now() / 864e5), L = (a.ga || []).filter((g) => ATLAS_GT.t[g[0]]), all = spAllFor === s.id, list = all ? L : L.slice(0, SP_SHOW), nm = esc(a.n);
  const since = ATLAS_GT.s ? new Date(ATLAS_GT.s + "-01T00:00:00Z").toLocaleDateString("en-GB", {month: "long", year: "numeric", timeZone: "UTC"}) : "";
  const free = a.h ? `${nm} is with you from the start of the story.` : a.cn === 0 && !L.length ? `${nm} can't be summoned: they join you from an event, a reward or the story.` : "";
  const say = free || (L.length ? `${nm} had a rate-up on ${RGN} in:` : `No rate-up for ${nm} on ${RGN} in the summons this page knows.`);
  const li = (g) => { const on = g[1] <= now && now <= g[2], soon = g[1] > now, y = new Date(g[1] * 864e5).getUTCFullYear() !== new Date(g[2] * 864e5).getUTCFullYear();
    return `<li class="${on ? "on" : soon ? "soon" : ""}"><b${RG.id === "jp" && /[\u3040-\u9fff]/.test(ATLAS_GT.t[g[0]]) ? ' lang="ja"' : ""}>${esc(ATLAS_GT.t[g[0]])}</b><span>${spDay(g[1], y)} to ${spDay(g[2], true)}${on ? ` <em>On now</em>` : soon ? ` <em>Coming</em>` : ""}${g[3] === "p" ? " · guaranteed, paid" : g[3] === "f" ? " · Friend Points" : ""}</span></li>`; };
  return `<section class="d-sec sp-avail"><h3>Availability</h3><p class="sp-say">${say}</p>
    ${!free && L.length ? `<ul class="sp-av">${list.map(li).join("")}</ul>${L.length > SP_SHOW ? `<button type="button" class="btn ghost sm" data-action="sp-av-all">${all ? "Show fewer" : `Show all ${L.length}`}</button>` : ""}` : ""}
    ${free ? "" : `<p class="sp-foot">${since ? `Atlas Academy's list names everyone on a summon since ${since}${RG.id === "na" ? "; before that, only the one a summon was named after" : ""}.` : ""} <a href="${esc(servantWiki(a))}" target="_blank" rel="noopener">The F/GO wiki has the rest ↗</a></p>`}</section>`;
}
document.addEventListener("click", (e) => {
  const b = e.target.closest && e.target.closest('[data-action="sp-av-all"]'); if (!b) return;
  const pc = pcDlg.contains(b), id = pc ? pcStand(pcRec()).id : shownId(); spAllFor = spAllFor === id ? "" : id; if (pc) { tfKeep(pcDlg, '[data-action="sp-av-all"]', pcRenderDetail); return; } renderDossier(true);
  const n = document.querySelector('#dossier [data-action="sp-av-all"]'); if (n) n.focus({preventScroll: true});
});

/* Noyr (2 Jan 2027): the materials, Bond Level and Availability on Past Chaldea's pages too. The sections above read a servant
   of your list, so they get a stand-in who has just been summoned: everything still to come, whoever you have yourself. What
   you have of each material counts there as well. The same for both of a servant who turns into another one. */
const pcStand = (x) => ({id: "pc:" + x.no, pcNo: x.no, name: (x.base || x).n, asForm: x.base || x, level: 1, skills: [1, 1, 1], appends: [], bond: 0});
function pcMoreHTML(x) { const s = pcStand(x); return spAscHTML(s) + spSkillMatHTML(s) + spBondHTML(s) + iqSvHTML(s) + spAvailHTML(s); }

/* ---------- the links under the top, and Paper's top ---------- */
const SP_NAV = [["Battle sprite", ".spr-sec"], ["Skills", ".sk-sec"], ["Passive Skills", ".ps-sec"], ["Append Skills", ".ap-sec"], ["Noble Phantasm", ".np-sec"], ["Ascension", ".mt-asc"], ["Skill materials", ".mt-skill"], ["Planner", ".pl-sec"], ["Bond Level", ".sp-bondsec"], ["Interludes", ".iq-sec"], ["Availability", ".sp-avail"], ["Teammates", ".tr-sec"], ["Notes", ".nt-sec"]];
function spNav(d) {
  const at = d.querySelector(".spr-sec, .sk-ask, .sk-mgr, .sk-sec"); if (!at || d.querySelector(".sp-nav")) return;
  const on = SP_NAV.filter((x) => d.querySelector(x[1]));
  at.insertAdjacentHTML("beforebegin", `<nav class="sp-nav" aria-label="On this page">${on.map((x) => `<button type="button" data-sp-go="${esc(x[1])}">${x[0]}</button>`).join("")}</nav>`);
}
document.addEventListener("click", (e) => {
  const b = e.target.closest && e.target.closest("#dossier [data-sp-go]"); if (!b) return;
  const el = document.querySelector("#dossier " + b.dataset.spGo); if (el) el.scrollIntoView({behavior: RM.matches ? "auto" : "smooth", block: "start"});
});
const renderDossier85 = renderDossier;
renderDossier = function (force) {
  const r = renderDossier85.apply(this, arguments);
  const d = document.getElementById("dossier"); if (d && !S.editing && !d.querySelector("#servant-form")) spNav(d);
  return r;
};
