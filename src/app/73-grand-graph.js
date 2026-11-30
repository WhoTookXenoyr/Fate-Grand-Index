/* ================= 0.63.0: the Grand Graph and the Grand Score (JP) =================
   JP's Grand Graph (May 2025): one Grand Servant for each of the seven classes and four for the Extra classes (Shielder,
   Ruler, Alter Ego, Avenger, Moon Cancer, Foreigner, Pretender; the Beasts and UnBeast can't be crowned). A servant can
   be crowned at Lv 100 with all three skills at 10. A Grand Servant gets +1,000 ATK and +1,000 HP in every quest, and in
   Grand battles their slot's Grand Score board counts, and they can start with a 50% NP charge in place of their Bond CE.
   The slots and their boards come with JP's data (RG.data.GG from Atlas Academy's nice_grand_graph.json; the boards in
   ATLAS_CB.grand). NA has no Grand Graph yet, so none of this shows in the NA Chaldea; when NA's data has it, it will.

   - The page: Class Score gets a second half, Grand Graph (Class Score | Grand Graph at the top): the eleven slots with
     their Grand Servants, a picker of who can take each, and the nine Grand Score boards, drawn by Class Score's own
     board (68-class-score.js), opened and kept the same way (in spirit-origin-list:v1:classscore, by board id).
   - Who's crowned is kept under its own key, GG_KEY ({s: {slot id: servant id}, battle}), per Chaldea, synced like the
     other remembered things; the roster is never touched.
   - A Grand Servant's page says so (a crown in the header, +1,000 under their stats), and their roster row has a crown.
     A servant who's ready and not crowned gets a button to crown them.
   - The calculators: +1,000 ATK (NP calculator) and +1,000 ATK and HP (Battle simulator) always; with "Count Grand
     battles" on, their board's card and Extra card effectiveness, and a 50% NP charge at the start of a battle. */
const GG_KEY = "spirit-origin-list:v1:grand";
const GG = RG.data && Array.isArray(RG.data.GG) ? RG.data.GG : [];
const GG_BY = new Map(GG.map((g) => [g.id, g]));
const ggOn = () => GG.length > 0;
// the Grand Score's boards: built like Class Score's, their classes in the page's names (the Beasts can't be crowned)
const GG_CLS = {grandSaber: "Saber", grandArcher: "Archer", grandLancer: "Lancer", grandRider: "Rider", grandCaster: "Caster", grandAssassin: "Assassin", grandBerserker: "Berserker",
  grandShielder: "Shielder", grandRuler: "Ruler", grandAvenger: "Avenger", grandMoonCancer: "Moon Cancer", grandAlterego: "Alter Ego", grandForeigner: "Foreigner", grandPretender: "Pretender"};
const GSB = (typeof ATLAS_CB !== "undefined" && ATLAS_CB && Array.isArray(ATLAS_CB.grand) ? ATLAS_CB.grand : []).map((b) => Object.assign({}, b, {cls: (b.cls || []).map((c) => GG_CLS[c]).filter(Boolean), grand: true}));
GSB.forEach((b) => { CSB_BY.set(b.id, b); csGraph(b); });
const ggBoards = () => ggOn() ? GSB : [];

/* ---------- who's crowned ---------- */
let ggRaw = null, ggObj = {s: {}};
function ggState() {
  const r = lsGet(GG_KEY);
  if (r !== ggRaw) {
    ggRaw = r;
    try { const v = JSON.parse(r || "{}"); ggObj = v && typeof v === "object" && !Array.isArray(v) ? v : {}; } catch (e) { ggObj = {}; }
    if (!ggObj.s || typeof ggObj.s !== "object" || Array.isArray(ggObj.s)) ggObj.s = {};
  }
  return ggObj;
}
const ggSave = () => { ggRaw = JSON.stringify(ggObj); lsSet(GG_KEY, ggRaw); };
if (typeof EXTRA_KEYS !== "undefined") { EXTRA_KEYS.grand = GG_KEY; EXTRA_BY_KEY.set(GG_KEY, "grand"); }
const ggBattle = () => !!ggState().battle;
const ggName = (g) => g ? "Grand " + g.n : "";
// the slot a servant holds (only a servant still on the roster, of a class the slot takes)
function ggSlotOf(s) {
  if (!ggOn() || !s || s.wish) return null;
  const st = ggState().s;
  for (const g of GG) if (st[g.id] === s.id && g.cls.includes(s.cls)) return g;
  return null;
}
const ggWho = (g) => { const id = ggState().s[g.id]; const s = id && S.servants.find((x) => x.id === id && !x.wish); return s && g.cls.includes(s.cls) ? s : null; };
// can they be crowned: Lv 100 and all three skills at 10 (append skills don't count); what's missing, if not
function ggReady(s, g) {
  g = g || GG.find((x) => x.cls.includes(s.cls));
  const lv = num(s.level) || 0, sk = (s.skills || []).slice(0, 3), miss = [];
  if (lv < ((g && g.lv) || 100)) miss.push("Lv " + lv + " of " + ((g && g.lv) || 100));
  const low = sk.filter((v) => v !== 10 && v !== ((g && g.sk) || 10)).length + Math.max(0, 3 - sk.length);
  if (low) miss.push(sk.map((v) => typeof v === "number" ? v : "–").join("/") + " skills");
  return {ok: !miss.length, miss: miss};
}
// the slots this servant could take (their class's, or the Extra slots), empty ones first
const ggSlotsFor = (s) => GG.filter((g) => g.cls.includes(s.cls)).sort((a, b) => (!!ggWho(a) - !!ggWho(b)) || a.id - b.id);
function ggCrown(g, s, quiet) {
  const st = ggState().s, was = Object.assign({}, st), had = ggWho(g), from = ggSlotOf(s);
  if (from) delete st[from.id];
  st[g.id] = s.id; ggSave(); ggPaintAll();
  if (!quiet) toastAction(s.name + " is the " + ggName(g) + " now" + (had && had.id !== s.id ? ", in place of " + had.name : "") + (from && from.id !== g.id ? " (was the " + ggName(from) + ")" : "") + ".",
    "Undo", () => { ggState().s = was; ggSave(); ggPaintAll(); });
}
function ggUncrown(g) {
  const st = ggState().s, was = Object.assign({}, st), had = ggWho(g); if (!had && !st[g.id]) return;
  delete st[g.id]; ggSave(); ggPaintAll();
  toastAction((had ? had.name + " isn't the " : "No one is the ") + ggName(g) + (had ? " any more." : " now."), "Undo", () => { ggState().s = was; ggSave(); ggPaintAll(); });
}

/* ---------- what a Grand Servant gets ---------- */
// +1,000 ATK and HP in every quest
function ggBonus(s) { const g = ggSlotOf(s); return g ? {g: g, atk: num(g.atk) || 1000, hp: num(g.hp) || 1000} : null; }
// in Grand battles: their board's card and Extra card effectiveness (the other signs are shown on the board)
function ggMods(s) {
  const g = ggSlotOf(s); if (!g || !ggBattle()) return null;
  const set = csSet(g.b); if (!set.size) return {g: g, card: {B: 0, A: 0, Q: 0, E: 0}};
  const L = csLevels(g.b, set), m = {g: g, card: {B: 0, A: 0, Q: 0, E: 0}};
  Object.keys(L.lv).forEach((ref) => { const sk = CSB.sk[ref]; if (sk && !sk.x && sk.b === "upCommandall" && sk.c) m.card[sk.c] += csVal(sk, L.lv[ref]); });
  return m;
}

/* ---------- the page: Class Score | Grand Graph ---------- */
const GGU = {pick: null};
const GG_CROWN = '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M3 8l4.2 3.6L12 4l4.8 7.6L21 8l-1.8 10H4.8z"/><path d="M5 20.5h14"/></svg>';
const ggMode = () => ggOn() && csState().mode === "grand";
function ggModeHTML() {
  if (!ggOn()) return "";
  const g = ggMode();
  return `<div class="seg gg-mode" role="group" aria-label="Class Score or Grand Graph"><button type="button" data-action="gg-mode" data-v="cs" aria-pressed="${!g}">Class Score</button><button type="button" data-action="gg-mode" data-v="grand" aria-pressed="${g}">${GG_CROWN}<span>Grand Graph</span></button></div>`;
}
function ggSlotHTML(g) {
  const s = ggWho(g), open = GGU.pick === g.id, logo = CLASS_LOGO[g.cls.length === 1 ? g.cls[0] : "Shielder"];
  const b = CSB_BY.get(g.b), gr = CSB_G.get(g.b), n = b ? csSet(g.b).size : 0;
  return `<li class="gg-slot${s ? " on" : ""}${open ? " picking" : ""}">
    <p class="gg-sn">${logo && g.cls.length === 1 ? `<img src="${logo}" alt="">` : `<i class="gg-ex">${GG_CROWN}</i>`}<span>${esc(ggName(g))}</span></p>
    ${s ? `<button type="button" class="gg-who" data-action="goto" data-id="${esc(s.id)}" title="Open ${esc(s.name)}">${miniAva(s)}<span><b>${nmHTML(s)}</b><small>${esc(s.cls)} · Lv ${esc(String(num(s.level) || "?"))}</small></span></button>`
      : `<p class="gg-none">${g.cls.length === 1 ? "No Grand " + esc(g.cls[0]) + " yet." : "No one yet. " + esc(g.cls.join(", ").replace(/, ([^,]*)$/, " or $1")) + "."}</p>`}
    <p class="gg-acts"><button type="button" class="btn sm${s ? " ghost" : ""}" data-action="gg-pick" data-g="${g.id}" aria-expanded="${open}">${s ? "Change" : "Choose"}</button>${s ? `<button type="button" class="btn ghost sm" data-action="gg-off" data-g="${g.id}">Step down</button>` : ""}</p>
    ${b && gr ? `<button type="button" class="gg-bd linkish" data-action="csx-board" data-b="${g.b}">${esc(b.n)}: ${n} of ${gr.signs} signs</button>` : ""}</li>`;
}
function ggPickHTML() {
  const g = GG_BY.get(GGU.pick); if (!g) return "";
  const cur = ggWho(g), list = owned().filter((s) => g.cls.includes(s.cls)).map((s) => ({s: s, r: ggReady(s, g), at: ggSlotOf(s)}))
    .sort((a, b) => (b.r.ok - a.r.ok) || (num(b.s.level) || 0) - (num(a.s.level) || 0) || String(a.s.name).localeCompare(String(b.s.name)));
  return `<section class="gg-pick" aria-label="Choose the ${esc(ggName(g))}"><h4>Who can be the ${esc(ggName(g))}</h4>
    ${list.length ? `<ul>${list.map((x) => `<li class="${x.r.ok ? "ok" : "not"}${cur && cur.id === x.s.id ? " cur" : ""}">${miniAva(x.s)}<span class="gg-pn"><b>${nmHTML(x.s)}</b><small>${esc(x.s.cls)} · ${x.r.ok ? "Lv " + esc(String(num(x.s.level))) + ", skills 10/10/10" : "needs " + esc(x.r.miss.join(" and "))}${x.at && x.at.id !== g.id ? " · the " + esc(ggName(x.at)) + " now" : ""}</small></span>
      ${cur && cur.id === x.s.id ? `<span class="gg-tag">${GG_CROWN}Crowned</span>` : x.r.ok ? `<button type="button" class="btn sm" data-action="gg-crown" data-g="${g.id}" data-id="${esc(x.s.id)}">Crown</button>` : ""}</li>`).join("")}</ul>`
      : `<p class="csx-none">No ${esc(g.cls.join(" or "))} on your roster yet.</p>`}
    <p class="gg-note">A servant can be crowned at Lv 100 with all three skills at 10, as in the game. Append skills don't count.</p>
    <button type="button" class="btn ghost sm" data-action="gg-pick" data-g="${g.id}">Done</button></section>`;
}
function ggBoardPickHTML(cur) {
  return `<div class="csx-pick gg-bpick" role="tablist" aria-label="Grand Score boards">${GSB.map((b) => {
    const set = csSet(b.id), gr = CSB_G.get(b.id), n = set.size, on = cur && cur.id === b.id, logo = b.cls.length === 1 ? CLASS_LOGO[b.cls[0]] : "";
    return `<button type="button" role="tab" class="csx-tab${on ? " on" : ""}${n >= gr.signs ? " full" : ""}" style="--p:${(n / gr.signs).toFixed(3)}" aria-selected="${on}" data-action="csx-board" data-b="${b.id}">
      ${logo ? `<img src="${logo}" alt="">` : `<i class="gg-ex">${GG_CROWN}</i>`}<span class="csx-tn">${esc(b.n)}</span><span class="csx-tc">${n}/${gr.signs}</span><i class="csx-bar" aria-hidden="true"></i></button>`;
  }).join("")}</div>`;
}
function ggPageHTML() {
  const b = csBoard(), crowned = GG.filter((g) => ggWho(g)).length;
  return `<section class="d-sec csx-head gg-head">${ggModeHTML()}
      <p class="csx-lead">JP's Grand Graph: one Grand Servant for each class, and four for the Extra classes. A servant can be crowned at Lv 100 with all three skills at 10. A Grand Servant gets <b>+1,000 ATK and HP</b> in every quest; their slot's Grand Score board counts in Grand battles. <b>${crowned}</b> of ${GG.length} crowned.</p>
      <label class="csx-on"><input type="checkbox" data-gg-battle${ggBattle() ? " checked" : ""}> Count Grand battles in the calculators (the Grand Score's card effectiveness, and a 50% NP charge at the start)</label>
      <ul class="gg-slots">${GG.map(ggSlotHTML).join("")}</ul>
      ${ggPickHTML()}</section>
    <section class="d-sec csx-head gg-score"><h3 class="gg-h">Grand Score</h3>
      <p class="csx-lead">Each Grand Servant's board, bought with Stellar Crown Crystals. It only counts in Grand battles. (In the game, the card signs grow with that class's Class Score, from +20% to +50%; the boards here count the +20% they start at.)</p>
      ${ggBoardPickHTML(b)}</section>
    ${b ? csBoardHTML(b) : ""}`;
}
// the board picked: a Grand Score board in Grand Graph, a Class Score board in Class Score
const csBoard73 = csBoard;
csBoard = function () {
  const st = csState(), b = CSB_BY.get(num(st.sel));
  if (ggMode()) return b && b.grand ? b : GSB[0] || null;
  return b && !b.grand ? b : CSB.boards[0] || null;
};
const csPageHTML73 = csPageHTML;
csPageHTML = function () {
  if (ggMode()) return ggPageHTML();
  const h = csPageHTML73.apply(this, arguments);
  return ggOn() ? h.replace('<section class="d-sec csx-head">', `<section class="d-sec csx-head">${ggModeHTML()}`) : h;
};
// (0.63.0: the Grand Score's boards say which Grand Servant they're for)
const csBoardHTML73 = csBoardHTML;
csBoardHTML = function (b) {
  const h = csBoardHTML73.apply(this, arguments); if (!b || !b.grand) return h;
  const who = GG.filter((g) => g.b === b.id).map((g) => ggWho(g)).filter(Boolean);
  return h.replace(/<small>for [^<]*<\/small>/, `<small>${who.length ? "for " + esc(who.map((s) => s.name).join(" and ")) : "for the " + esc(GG.filter((g) => g.b === b.id).map(ggName).join(" and "))}</small>`);
};

document.addEventListener("click", (e) => {
  const t = e.target.closest && e.target.closest('[data-action^="gg-"]'); if (!t) return;
  const act = t.dataset.action, g = GG_BY.get(num(t.dataset.g));
  if (act === "gg-mode") { csState().mode = t.dataset.v === "grand" ? "grand" : undefined; csState().sel = null; CSU.sel = null; CSU.z = 1; CSU.anim = null; csSave(); csRender(); return; }
  if (S.readOnly && act !== "gg-pick") return;
  if (act === "gg-pick" && g) { GGU.pick = GGU.pick === g.id ? null : g.id; csRender(); const p = document.querySelector(".gg-pick"); if (p && GGU.pick) p.scrollIntoView({block: "nearest", behavior: "smooth"}); return; }
  if (act === "gg-crown" && g) { const s = S.servants.find((x) => x.id === t.dataset.id); if (!s || !ggReady(s, g).ok) return; GGU.pick = null; ggCrown(g, s); return; }
  if (act === "gg-off" && g) { ggUncrown(g); return; }
  if (act === "gg-me") {
    // from a servant's page: their class's slot (an Extra servant: the first empty Extra slot, else the first)
    const s = S.servants.find((x) => x.id === t.dataset.id); if (!s) return;
    const slot = ggSlotsFor(s)[0]; if (!slot || !ggReady(s, slot).ok) return;
    ggCrown(slot, s);
  }
});
document.addEventListener("change", (e) => {
  const t = e.target; if (!t || !t.matches || !t.matches("#classscore input[data-gg-battle]")) return;
  ggState().battle = t.checked ? true : undefined; ggSave();
  toast(t.checked ? "Grand battles count in the calculators: your Grand Servants' Grand Score and a 50% NP charge." : "Grand battles don't count in the calculators now (the +1,000 ATK and HP still do).");
});

/* ---------- a Grand Servant's page, and their row ---------- */
function ggDecor() {
  const d = document.getElementById("dossier"), id = typeof shownId === "function" ? shownId() : null, s = id && S.servants.find((x) => x.id === id);
  if (!d || !s || !ggOn()) return;
  d.querySelectorAll(".gg-badge, .gg-plus, .gg-can").forEach((x) => x.remove());
  const g = ggSlotOf(s), meta = d.querySelector(".d-head .d-meta"), stats = d.querySelector(".stat-grid");
  if (g) {
    if (meta) meta.insertAdjacentHTML("afterbegin", `<button type="button" class="tag gg-badge" data-action="tab" data-tab="classscore" title="Their Grand Graph slot">${GG_CROWN}${esc(ggName(g))}</button>`);
    if (stats) stats.insertAdjacentHTML("afterend", `<p class="gg-plus">${GG_CROWN}<span>+${fmt(num(g.atk) || 1000)} ATK and +${fmt(num(g.hp) || 1000)} HP in every quest, as the ${esc(ggName(g))}.</span></p>`);
  } else if (!s.wish && !S.readOnly) {
    const slot = ggSlotsFor(s)[0];
    if (slot && ggReady(s, slot).ok && stats) {
      const had = ggWho(slot);
      stats.insertAdjacentHTML("afterend", `<p class="gg-can">${GG_CROWN}<span>Lv ${esc(String(num(s.level)))} with skills at 10/10/10: ${esc(s.name)} can be the ${esc(ggName(slot))}${had ? " (it's " + esc(had.name) + " now)" : ""}.</span><button type="button" class="btn sm" data-action="gg-me" data-id="${esc(s.id)}">Crown</button></p>`);
    }
  }
}
function ggMarkList() {
  if (!ggOn()) return;
  document.querySelectorAll("#list .row").forEach((r) => {
    const s = S.servants.find((x) => x.id === r.dataset.id), g = s && ggSlotOf(s), m = r.querySelector(":scope > .gg-mark");
    if (g && !m) r.insertAdjacentHTML("beforeend", `<i class="gg-mark" title="${esc(ggName(g))}" aria-hidden="true">${GG_CROWN}</i><span class="vh">, the ${esc(ggName(g))}</span>`);
    if (!g && m) { const v = m.nextElementSibling; m.remove(); if (v && v.classList.contains("vh") && /Grand/.test(v.textContent)) v.remove(); }
  });
}
function ggPaintAll() {
  try { if (S.tab === "classscore") csRender(); } catch (e) { console.error(e); }
  try { ggDecor(); ggMarkList(); } catch (e) { console.error(e); }
}
const renderDossier73 = renderDossier;
renderDossier = function () { const r = renderDossier73.apply(this, arguments); try { ggDecor(); } catch (e) { console.error(e); } return r; };
const renderList73 = renderList;
renderList = function () { const r = renderList73.apply(this, arguments); try { ggMarkList(); } catch (e) { console.error(e); } return r; };

/* ---------- the calculators ---------- */
// the NP calculator: +1,000 ATK; in Grand battles, the board's card effectiveness
const npcBaseAtk73 = npcBaseAtk;
npcBaseAtk = function (s) { const v = npcBaseAtk73.apply(this, arguments), g = v != null && ggBonus(s); return g ? v + g.atk : v; };
const npcAuto73 = npcAuto;
npcAuto = function (s) {
  const o = npcAuto73.apply(this, arguments), g = s && ggBonus(s); if (!g) return o;
  o.from.push(ggName(g.g) + ": ATK +" + fmt(g.atk));
  const m = ggMods(s); if (!m) return o;
  [["B", "Buster"], ["A", "Arts"], ["Q", "Quick"]].forEach((c) => { if (m.card[c[0]]) { o.card[c[1]] += m.card[c[0]]; o.from.push("Grand Score " + c[1] + " +" + csPct(m.card[c[0]])); } });
  return o;
};
// the Battle simulator: +1,000 ATK and HP; in Grand battles, the board's card and Extra card effectiveness (with Class
// Score's, t.cs) and a 50% NP charge at the start
const btFromServant73 = btFromServant;
btFromServant = function (s) {
  const t = btFromServant73.apply(this, arguments), g = t && ggBonus(s); if (!g) return t;
  t.atk += g.atk; t.hp += g.hp; t.grand = ggName(g.g);
  const m = ggMods(s);
  if (m) {
    t.npStart = Math.min(300, (num(t.npStart) || 0) + 50);
    const cs = t.cs || {board: "", card: {B: 0, A: 0, Q: 0, E: 0}, crit: {B: 0, A: 0, Q: 0}, critAll: 0, np: 0, star: 0};
    ["B", "A", "Q", "E"].forEach((c) => { cs.card[c] = Math.round(((cs.card[c] || 0) + m.card[c]) * 100) / 100; });
    cs.board = (cs.board ? cs.board + " + " : "") + "Grand Score"; t.cs = cs;
  }
  return t;
};

/* ---------- Materials: the Grand Score's rest, with Class Score's ---------- */
// (69-materials.js reads csGrandBoards when "and the rest of Class Score" is ticked)
window.csGrandBoards = ggBoards;

// for the tests
window.__fgiGrand = {on: ggOn, slots: () => GG.map((g) => ({id: g.id, n: ggName(g), cls: g.cls, b: g.b, who: (ggWho(g) || {}).id || null})),
  ready: (id) => { const s = S.servants.find((x) => x.id === id); return s ? ggReady(s) : null; }, bonus: (id) => { const s = S.servants.find((x) => x.id === id); const b = s && ggBonus(s); return b ? {n: ggName(b.g), atk: b.atk, hp: b.hp} : null; },
  mods: (id) => { const s = S.servants.find((x) => x.id === id); const m = s && ggMods(s); return m ? {n: ggName(m.g), card: m.card} : null; },
  boards: () => GSB.map((b) => ({id: b.id, n: b.n, cls: b.cls, signs: CSB_G.get(b.id).signs, open: csSet(b.id).size})),
  npAtk: (id) => { const s = S.servants.find((x) => x.id === id); return s ? npcBaseAtk(s) : null; }, battle: (id) => { const s = S.servants.find((x) => x.id === id); const t = s && btFromServant(s); return t ? {atk: t.atk, hp: t.hp, np: t.npStart, cs: t.cs || null, grand: t.grand || ""} : null; }};
