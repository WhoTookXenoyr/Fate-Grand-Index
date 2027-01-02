/* ================= 0.91.0: the servant page's fields in the Workshop, with bond levels and Bond CEs of your own =================
   Noyr (30 Dec 2026): "We should also add these to the Servant Workshop so we can also make our own custom Bond CE's and
   bond system". A kit (s.kit, 44/45) has them in one part, "pg":
     ja, cost, cv, il; pr (six ranks); b (star absorption, star generation, NP charge ATK and DEF, death rate, as the page
     shows them); hc (hits of Quick, Arts, Buster, Extra); bd: top (highest level, 10 to 15), pts, coins, sq (a number for
     each level), t (a reward in your own words), ce {n, hp, atk, e, l}.
   A number that's null is the usual one: of the servants of their class and rarity, as everywhere in the Workshop. So a
   servant made before this has a full page too, and "pg" isn't saved at all until something is filled in.
   The Bond CE's picture is one of the servant's pictures (s.art.bce), so backups, sync, the servant file and deleting
   them take it along like any other. */
const PG_COST = {1: 3, 2: 4, 3: 7, 4: 12, 5: 16}, PG_LV = 15, PG_ART = "bce";
const PG_RANKS = ["EX", "A++", "A+", "A", "A-", "B++", "B+", "B", "B-", "C++", "C+", "C", "C-", "D++", "D+", "D", "D-", "E++", "E+", "E", "E-", "?"];
// [key, label, step, highest]
const PG_BASE = [["sa", "Star Absorption", 1, 9999], ["sg", "Star Generation %", 0.1, 100], ["na", "NP Charge ATK %", 0.01, 100], ["nd", "NP Charge DEF %", 0.1, 100], ["dt", "Death Rate %", 0.1, 100]];
const PG_DIV = {sa: 1, sg: 10, na: 100, nd: 100, dt: 10};

function pgClean(p) {
  p = p && typeof p === "object" ? p : {};
  const obj = (v) => v && typeof v === "object" ? v : {}, at = (l, i) => Array.isArray(l) ? l[i] : null, line = (v, n) => String(v == null ? "" : v).replace(/[\u0000-\u001f]+/g, " ").slice(0, n);
  const text = (v, n) => String(v == null ? "" : v).replace(/\r\n?/g, "\n").replace(/[\u0000-\u0009\u000b-\u001f]+/g, " ").slice(0, n);
  const n0 = (v, a, b, d) => { const x = v === "" || v == null ? null : num(v); if (x == null) return null; const k = Math.pow(10, d || 0); return clamp(Math.round(x * k) / k, a, b); };
  const b = obj(p.b), bd = obj(p.bd), ce = obj(bd.ce), lv = (f) => Array.from({length: PG_LV}, (_, i) => f(i));
  return {ja: line(p.ja, 80), cost: n0(p.cost, 0, 99), cv: line(p.cv, 60), il: line(p.il, 60),
    pr: [0, 1, 2, 3, 4, 5].map((i) => PG_RANKS.includes(at(p.pr, i)) ? p.pr[i] : ""),
    b: Object.fromEntries(PG_BASE.map((x) => [x[0], n0(b[x[0]], 0, x[3], x[0] === "sa" ? 0 : 2)])),
    hc: [0, 1, 2, 3].map((i) => n0(at(p.hc, i), 1, 20)),
    bd: {top: n0(bd.top, 10, PG_LV) || PG_LV, pts: lv((i) => n0(at(bd.pts, i), 0, 99999999)), coins: lv((i) => n0(at(bd.coins, i), 0, 9999)), sq: lv((i) => n0(at(bd.sq, i), 0, 9999)), t: lv((i) => line(at(bd.t, i), 60)),
      ce: {n: line(ce.n, 80), hp: n0(ce.hp, 0, 9999), atk: n0(ce.atk, 0, 9999), e: text(ce.e, 1200), l: text(ce.l, 1500)}}};
}
const PG_NONE = JSON.stringify(pgClean(null));
// a kit as it's stored: without the part nobody filled in
function pgSlim(k) { if (k && k.pg && JSON.stringify(pgClean(k.pg)) === PG_NONE) delete k.pg; return k; }

const PG_USUAL = {};
function pgUsual(cls, r) {
  const key = cls + "|" + r; if (PG_USUAL[key]) return PG_USUAL[key];
  const L = peersOf(cls, r).list, b = {};
  PG_BASE.forEach(([k]) => { b[k] = Math.round((median(L.map((x) => x[k])) || 0) / PG_DIV[k] * 100) / 100; });
  const T = (typeof ATLAS_BOND !== "undefined" && (ATLAS_BOND[modeOf(L.map((x) => x.bg))] || ATLAS_BOND[0])) || [];
  return PG_USUAL[key] = {cost: PG_COST[r] || 16, b: b, hc: [0, 1, 2, 3].map((i) => modeOf(L.map((x) => (x.hc || [])[i] || null)) || [2, 2, 1, 3][i]),
    pts: Array.from({length: PG_LV}, (_, i) => Math.max(0, (T[i] || 0) - (T[i - 1] || 0))), coins: SP_COINS, sq: Array.from({length: PG_LV}, (_, i) => BOND_SQ[i + 1] || 0)};
}
// what a kit's page says: what was filled in, and the usual numbers for the rest
function pgOf(k, cls, r) {
  const p = pgClean(k && k.pg), u = pgUsual(cls || (k && k.cls) || "Saber", clamp(num(r) || (k && k.r) || 5, 1, 5)), or = (a, b) => a.map((v, i) => v == null ? b[i] : v), bd = p.bd, n = bd.top;
  const ce = bd.ce, has = !!(ce.n.trim() || ce.e.trim());
  return {ja: p.ja.trim(), cv: p.cv.trim(), il: p.il.trim(), cost: p.cost == null ? u.cost : p.cost, pr: p.pr, hc: or(p.hc, u.hc),
    b: Object.fromEntries(PG_BASE.map(([q]) => [q, p.b[q] == null ? u.b[q] : p.b[q]])),
    top: n, pts: or(bd.pts, u.pts).slice(0, n), coins: or(bd.coins, u.coins).slice(0, n), sq: or(bd.sq, u.sq).slice(0, n), t: bd.t.slice(0, n).map((x) => x.trim()),
    ce: has ? {n: ce.n.trim() || "Their Bond Craft Essence", hp: ce.hp == null ? 100 : ce.hp, atk: ce.atk == null ? 100 : ce.atk, e: ce.e.trim(), l: ce.l.trim()} : null};
}
const pgKit = (s) => s && s.custom && s.kit && typeof s.kit === "object" ? pgOf(s.kit, s.cls, s.rarity) : null;
// the game's units, as baseStatsOf (14-past-chaldea.js) and the battle read them
const pgRaw = (b) => Object.fromEntries(PG_BASE.map(([k]) => [k, Math.round(b[k] * PG_DIV[k] * 100) / 100]));
function pgTable(p) { let t = 0; return p.pts.map((v) => (t += v)); }
// an NA servant's page, for "From a real servant" (their Bond CE stays theirs)
function pgFromNa(x) {
  const T = typeof ATLAS_BOND !== "undefined" ? ATLAS_BOND[x.bg] : null, u = pgUsual(x.c, clamp(x.r || 1, 1, 5)), b = {};
  PG_BASE.forEach(([k]) => { if (x[k] != null) b[k] = x[k] / PG_DIV[k]; });
  return pgClean({ja: x.ja, cost: x.co, cv: x.cv, il: x.il, pr: x.pr, b: b, hc: (x.hc || []).map((v) => v || null),
    bd: {pts: T ? u.pts.map((v, i) => { const d = T[i] - (T[i - 1] || 0); return d === v ? null : d; }) : null, coins: x.bc || null}});
}

/* ---------- their Bond Craft Essence, in the shape of the game's ---------- */
function pgCe(s) {
  const p = pgKit(s), pic = artOf(s, PG_ART) ? artSrc(artOf(s, PG_ART)) : "";
  if (!p || (!p.ce && !pic)) return null;
  const c = p.ce || {n: "Their Bond Craft Essence", hp: 100, atk: 100, e: "", l: ""};
  return {own: true, n: c.n, r: 4, hp: [c.hp, c.hp], atk: [c.atk, c.atk], e: c.e.split("\n").map((l) => l.trim()).filter(Boolean), l: c.l, pic: pic};
}
function pgCeHTML(c) {
  return `<div class="pg-ce">${c.pic ? `<img class="pg-cep" src="${esc(c.pic)}" alt="${esc(c.n)}" decoding="async">` : ""}
    <div class="pg-cet"><span class="sp-k">Bond 10 Craft Essence</span><h4>${esc(c.n)}</h4><p class="pg-ces"><span class="stars">${"★".repeat(c.r)}</span> HP +${fmt(c.hp[1])} · ATK +${fmt(c.atk[1])}</p>
      ${c.e.length ? `<div class="effect">${iconLinesHTML(null, c.e.join("\n"), true)}</div>` : ""}${c.l ? `<p class="pg-cel">${esc(c.l)}</p>` : ""}</div></div>`;
}

/* ---------- the Workshop's fields ---------- */
// @part workshop
const pgNum = (path, v, usual, lab, o) => `<label class="ws-num"><span>${lab}</span><input type="number" min="${(o || {}).min || 0}" max="${(o || {}).max || 9999}" step="${(o || {}).step || 1}" inputmode="decimal" data-wk="${path}" data-t="num" value="${esc(v ?? "")}" placeholder="${esc(usual)}"></label>`;
const pgTx = (path, v, lab, ph, n) => `<label class="ws-f"><span class="ws-lab">${lab}</span><input type="text" data-wk="${path}" value="${esc(v || "")}" maxlength="${n}" placeholder="${esc(ph)}" autocomplete="off"></label>`;
const pgHow = `<small class="muted">left empty: the usual number, shown in grey</small>`;
function pgWhoHTML() {
  const p = W.k.pg, u = pgUsual(W.k.cls, W.k.r);
  return `<div class="ws-field pg-who"><p class="ws-lab">On their page <small class="muted">all optional</small></p><div class="ws-grid2">${pgTx("pg.ja", p.ja, "Japanese name", "ヴァン・ゴッホ", 80)}${pgTx("pg.cv", p.cv, "Voice actor", "Who you hear in your head", 60)}${pgTx("pg.il", p.il, "Illustrator", "Who drew them", 60)}
    <label class="ws-f"><span class="ws-lab">Cost</span><input type="number" min="0" max="99" inputmode="numeric" data-wk="pg.cost" data-t="num" value="${esc(p.cost ?? "")}" placeholder="${u.cost}"></label></div></div>`;
}
function pgStatsHTML() {
  const p = W.k.pg, u = pgUsual(W.k.cls, W.k.r);
  return `<div class="ws-field pg-prs"><p class="ws-lab">Parameters <small class="muted">the six ranks of their Stats; optional</small></p><div class="pg-pr">${SP_PARAMS.map((t, i) => `<label class="ws-num"><span>${t}</span><select data-wk="pg.pr.${i}">${[""].concat(PG_RANKS).map((r) => `<option value="${r}"${p.pr[i] === r ? " selected" : ""}>${r || "–"}</option>`).join("")}</select></label>`).join("")}</div></div>
    <div class="ws-field"><p class="ws-lab">Stars, NP charge and death rate ${pgHow}</p><div class="pg-base">${PG_BASE.map(([k, t, st, mx]) => pgNum("pg.b." + k, p.b[k], u.b[k], t, {step: st, max: mx})).join("")}</div></div>`;
}
function pgHitsHTML() {
  const p = W.k.pg, u = pgUsual(W.k.cls, W.k.r);
  return `<div class="ws-field"><p class="ws-lab">Hits of each card ${pgHow}</p><div class="pg-hits">${SP_CARDS.map((c, i) => pgNum("pg.hc." + i, p.hc[i], u.hc[i], `${CARD_IMG[c] ? `<img src="${CARD_IMG[c]}" alt="">` : `<i class="sp-ex" aria-hidden="true">EX</i>`}${c}`, {min: 1, max: 20})).join("")}</div>
    <p class="ws-note">The Noble Phantasm's hits are on the next step.</p></div>`;
}
const PG_FAST = [[0.5, "Quick to warm up"], [1, "Usual"], [1.5, "Takes a while"], [2, "Hard to reach"]];
function wsBondHTML() {
  const k = W.k, p = k.pg.bd, u = pgUsual(k.cls, k.r), ce = p.ce, own = p.pts.some((v) => v != null);
  const cell = (f, i, lab, usual) => `<input type="number" min="0" inputmode="numeric" data-wk="pg.bd.${f}.${i}" data-t="num" value="${esc(p[f][i] ?? "")}" placeholder="${usual}" aria-label="Bond ${i + 1}: ${lab}">`;
  return `<h3>Bond</h3>
    <p class="ws-lede">How far their bond goes, what each level takes and what it gives, and the Craft Essence at Bond 10.</p>
    <div class="ws-field"><p class="ws-lab">Bond 10 Craft Essence <small class="muted">optional</small></p>
      <div class="pg-cef"><div><label class="ws-drop pg-drop${W.bart ? " has" : ""}">${W.bart ? `<img src="${esc(artSrc(W.bart))}" alt="">` : `<span>${S.assets ? "Drop its picture here or press to choose one" : "Pictures can't be added in this view"}</span>`}<input type="file" accept="image/*" data-ws-file="bart" aria-label="The Craft Essence's picture"${S.assets ? "" : " disabled"}></label>
        ${W.bart ? `<button type="button" class="btn ghost sm" data-ws="bart-del">Remove picture</button>` : ""}</div>
      <div>${pgTx("pg.bd.ce.n", ce.n, "Name", "What it's called", 80)}
        <label class="ws-f"><span class="ws-lab">What it does <small class="muted">a line for each effect</small></span><textarea rows="4" maxlength="1200" data-wk="pg.bd.ce.e" placeholder="When equipped to this Servant: increase party's Arts Card effectiveness by 15% while they're on the field">${esc(ce.e)}</textarea></label>
        <div class="effect pg-pv" data-live="cepv">${WS_LIVE.cepv()}</div>
        <label class="ws-f"><span class="ws-lab">Its story</span><textarea rows="3" maxlength="1500" data-wk="pg.bd.ce.l" placeholder="The words on the back of the card">${esc(ce.l)}</textarea></label>
        <div class="pg-two">${pgNum("pg.bd.ce.hp", ce.hp, 100, "HP")}${pgNum("pg.bd.ce.atk", ce.atk, 100, "ATK")}</div></div></div></div>
    <div class="ws-field"><p class="ws-lab">Highest bond level</p>${seg("pg.bd.top", [10, 11, 12, 13, 14, 15], p.top, "Highest bond level")}</div>
    <div class="ws-field"><p class="ws-lab">How long it takes <small class="muted">fills in the points below</small></p><div class="ws-sugg">${PG_FAST.map(([f, t]) => `<button type="button" class="chip" data-ws="bd-fast" data-v="${f}">${t}</button>`).join("")}</div></div>
    <div class="ws-field"><p class="ws-lab">Each level ${pgHow}</p>
      <div class="pg-lvs" role="group" aria-label="Bond levels"><div class="pg-lh" aria-hidden="true"><span></span><span>Points</span><span>Total</span><span>Saint Quartz</span><span>Coins</span><span>And something of your own</span></div>
      ${Array.from({length: p.top}, (_, i) => `<div class="pg-lv"><span class="sp-bn"><i class="bg g${i < 10 ? i + 1 : i - 9}" aria-hidden="true"></i><b>${i + 1}</b></span>${cell("pts", i, "points", u.pts[i])}<span class="pg-tot" data-live="bdtot" data-n="${i}">${WS_LIVE.bdtot({n: i})}</span>${cell("sq", i, "Saint Quartz", u.sq[i])}${cell("coins", i, "Servant Coins", u.coins[i])}<input type="text" class="pg-t" maxlength="60" data-wk="pg.bd.t.${i}" value="${esc(p.t[i])}" placeholder="${i === 0 ? "A line, a costume, a secret…" : ""}" aria-label="Bond ${i + 1}: something of your own"></div>`).join("")}</div>
      ${own ? `<button type="button" class="linkish" data-ws="bd-fast" data-v="1">Go back to the usual points</button>` : ""}</div>`;
}
Object.assign(WS_LIVE, {
  cepv: () => { const e = W.k.pg.bd.ce.e.trim(); return e ? iconLinesHTML(null, e, true) : ""; },
  bdtot: (d) => fmt(pgTable(pgOf(W.k))[num(d.n)] || 0)
});
// a click on one of this step's buttons; true when it was one
function pgClick(a, b) {
  const p = W.k.pg.bd;
  if (a === "bd-fast") {
    const f = num(b.dataset.v), u = pgUsual(W.k.cls, W.k.r), round = (v) => { const st = v >= 1e5 ? 5000 : v >= 1e4 ? 500 : 100; return Math.round(v / st) * st; };
    p.pts = f === 1 ? u.pts.map(() => null) : u.pts.map((v) => round(v * f)); wsSaveSoon(); wsRender(); return true;
  }
  if (a === "bart-del") { wsBart(null); return true; }
  return false;
}
// another picture for the Craft Essence; one uploaded since the last save that nobody has now is deleted
function wsBart(id) {
  const old = W.bart; W.bart = id; if (id) W.artNew.push(id);
  if (old && W.artNew.includes(old)) { W.artNew = W.artNew.filter((x) => x !== old); wsFreeArt([old]); }
  wsSaveSoon(); wsRender();
}
// @end part
document.addEventListener("click", (e) => {
  const b = e.target.closest && e.target.closest('#dossier [data-action="ws-bond"]'); if (!b) return;
  withPart("workshop", () => { wsOpen({id: b.dataset.id}); if (W.open && W.k) wsGo(WS_STEPS.findIndex((x) => x.k === "bond")); });
});
// @after workshop: wsGo
