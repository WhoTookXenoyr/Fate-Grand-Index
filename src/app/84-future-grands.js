/* ================= 0.77.0: Future Grands (the NA Chaldea) =================
   Noyr (17 Dec 2026): "I've been meaning to select some of my servants as Grand Servants for when the GGS comes out. It
   shouldn't resemble the same grand graph system. [...] they don't become grand servants with grand frame cards if I put
   them as Future Grand Assassin or something for example, only what I still need to do to have them meet that
   prerequisite."
   NA has no Grand Graph yet, so its Servants page gets Servants | Future Grands at the top, where the JP Chaldea has
   Servants | Grand Graph (80-grand-servants.js). It's a to-do list, not a Grand Graph:
   - JP's slots: one for each of the seven classes and four for the Extra classes (JP has had four since Oct 2026).
   - You pick a servant for a slot; the page says what they still need for JP's bar (Lv 100, all three skills at 10;
     append skills don't count): the Grails, EXP (as Gold Embers), QP and skill materials, from the Planner's own sums
     (29-planner.js, planCost), against what you have (the Materials page's numbers).
   - Nothing Grand happens to them: no crown, no frame or card, no +1,000 ATK/HP, nothing in the calculators. Their page
     only says they're the Future Grand <class> and what's left.
   - "Add to their plan" sets their Planner target to Lv 100 and 10/10/10, so the Materials page counts it too.
   - Kept under its own key (FG_KEY, {s: {slot id: servant id}}), synced like the other remembered things; the roster is
     never touched. When NA's data has a Grand Graph (ggOn()), the real one takes over and this steps aside. */
const FG_KEY = "spirit-origin-list:v1:futuregrand";
const FG_LV = 100, FG_SK = 10;
const FG_EXTRA = ["Shielder", "Ruler", "Alter Ego", "Avenger", "Moon Cancer", "Foreigner", "Pretender", "Beast"].filter((c) => CLASSES.includes(c));
const FG = ["Saber", "Archer", "Lancer", "Rider", "Caster", "Assassin", "Berserker"].map((c, i) => ({id: i + 1, n: c, cls: [c]}))
  .concat([1, 2, 3, 4].map((k) => ({id: 7 + k, n: "Extra " + k, cls: FG_EXTRA, x: true})));
const FG_BY = new Map(FG.map((g) => [g.id, g]));
const fgOn = () => RG.id === "na" && !ggOn();
const fgName = (g) => g ? "Future Grand " + g.n : "";
const FG_ICON = '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M3 8l4.2 3.6L12 4l4.8 7.6L21 8l-1.8 10H4.8z" stroke-dasharray="2.6 2"/><path d="M5 20.5h14"/></svg>';

/* ---------- who's picked ---------- */
let fgRaw = null, fgObj = {s: {}};
function fgState() {
  const r = lsGet(FG_KEY);
  if (r !== fgRaw) {
    fgRaw = r;
    try { const v = JSON.parse(r || "{}"); fgObj = v && typeof v === "object" && !Array.isArray(v) ? v : {}; } catch (e) { fgObj = {}; }
    if (!fgObj.s || typeof fgObj.s !== "object" || Array.isArray(fgObj.s)) fgObj.s = {};
  }
  return fgObj;
}
const fgSave = () => { fgRaw = JSON.stringify(fgObj); lsSet(FG_KEY, fgRaw); };
if (typeof EXTRA_KEYS !== "undefined" && RG.id === "na") { EXTRA_KEYS.futuregrand = FG_KEY; EXTRA_BY_KEY.set(FG_KEY, "futuregrand"); }
// the servant in a slot (only one still on the roster, of a class the slot takes)
const fgWho = (g) => { const id = fgState().s[g.id]; const s = id && S.servants.find((x) => x.id === id && !x.wish); return s && g.cls.includes(s.cls) ? s : null; };
function fgSlotOf(s) {
  if (!fgOn() || !s || s.wish) return null;
  const st = fgState().s;
  for (const g of FG) if (st[g.id] === s.id && g.cls.includes(s.cls)) return g;
  return null;
}
const fgSlotsFor = (s) => FG.filter((g) => g.cls.includes(s.cls)).sort((a, b) => (!!fgWho(a) - !!fgWho(b)) || a.id - b.id);

/* ---------- what they still need ---------- */
// level and skills against JP's bar, and (for a servant matched to NA's data) what getting there costs
function fgNeed(s) {
  const lv = num(s.level) || 1, sk = skLevels(s), a = atlasOf(s);
  const lvLeft = Math.max(0, FG_LV - lv), skLeft = sk.map((v) => Math.max(0, FG_SK - Math.max(v, 1))), skN = skLeft.reduce((x, y) => x + y, 0);
  const cost = a ? planCost(s, a, {lv: Math.max(lv, FG_LV), sk: sk.map((v) => Math.max(v, FG_SK)), ap: apLevels(s)}) : null;
  const grails = cost ? cost.grails : null;
  const miss = [];
  if (lvLeft) miss.push("Lv " + lv + " → " + FG_LV + (grails ? " (" + plural(grails, "Grail") + ")" : ""));
  sk.forEach((v, i) => { if (skLeft[i]) miss.push("skill " + (i + 1) + " " + (v || "locked") + " → " + FG_SK); });
  // how far along: the level and the 27 skill levels from 1 to 10, half each
  const pct = Math.round(100 * (0.5 * Math.min(lv, FG_LV) / FG_LV + 0.5 * sk.reduce((x, v) => x + Math.max(0, Math.min(v, FG_SK) - 1), 0) / 27));
  return {ok: !lvLeft && !skN, lv: lv, sk: sk, lvLeft: lvLeft, skLeft: skLeft, skN: skN, grails: grails, cost: cost, a: a, miss: miss, pct: pct};
}
// a rough "how much is left", to put the closest candidates first: a Grail is about as much work as two skill levels
const fgWork = (n) => n.skN + 2 * (n.grails != null ? n.grails : Math.ceil(n.lvLeft / 10));
const fgSkTxt = (sk) => sk.map((v) => v || "–").join("/");

/* ---------- changing who's picked ---------- */
function fgPick(g, s) {
  const st = fgState().s, was = Object.assign({}, st), had = fgWho(g), from = fgSlotOf(s);
  if (from) delete st[from.id];
  st[g.id] = s.id; fgSave(); fgPaint();
  toastAction(s.name + " is your " + fgName(g) + " now" + (had && had.id !== s.id ? ", in place of " + had.name : "") + (from && from.id !== g.id ? " (was the " + fgName(from) + ")" : "") + ".",
    "Undo", () => { fgState().s = was; fgSave(); fgPaint(); });
}
function fgDrop(g) {
  const st = fgState().s, was = Object.assign({}, st), had = fgWho(g); if (!had && !st[g.id]) return;
  delete st[g.id]; fgSave(); fgPaint();
  toastAction((had ? had.name + " isn't your " : "No one is your ") + fgName(g) + (had ? " any more." : " now."), "Undo", () => { fgState().s = was; fgSave(); fgPaint(); });
}
// their Planner target: at least Lv 100 and 10/10/10 (a higher target they already have stays)
const fgPlanned = (s) => { const a = atlasOf(s); if (!a) return false; const p = planOf(s, a); return p.any && p.lv >= FG_LV && p.sk.every((v) => v >= FG_SK); };
function fgToPlan(s) {
  if (!atlasOf(s) || S.readOnly) return;
  setPlan(s, (p) => { p.lv = Math.max(p.lv, FG_LV); p.sk = p.sk.map((v) => Math.max(v, FG_SK)); });
  fgPaint(); toast(s.name + "'s plan is Lv " + FG_LV + " and skills 10/10/10 now: the Materials page counts it.");
}

/* ---------- the page ---------- */
const FGU = {on: false, pick: null};
const fgHome = () => fgOn() && FGU.on;
function fgModeHTML() {
  const on = fgHome(), ready = FG.filter((g) => { const s = fgWho(g); return s && fgNeed(s).ok; }).length;
  return `<div class="seg sv-mode-seg" role="group" aria-label="Servants or Future Grands"><button type="button" data-action="fg-home" data-v="0" aria-pressed="${!on}">Servants</button><button type="button" data-action="fg-home" data-v="1" aria-pressed="${on}">${FG_ICON}<span>Future Grands</span><small>${ready}/${FG.length}</small></button></div>`;
}
const fgBar = (p, label) => `<span class="fg-bar" role="img" aria-label="${esc(label)}"><i style="width:${clamp(p, 0, 100)}%"></i></span>`;
function fgCardHTML(g) {
  const s = fgWho(g), on = FGU.pick === g.id, logo = !g.x ? CLASS_LOGO[g.n] : "";
  const head = `<span class="fg-ch">${logo ? `<img src="${logo}" alt="">` : `<i class="fg-ex">${FG_ICON}</i>`}<span><b>${esc(fgName(g))}</b>${g.x ? `<small>Shielder, Ruler, Avenger, Alter Ego, Moon Cancer, Foreigner, Pretender${FG_EXTRA.includes("Beast") ? ", Beast" : ""}</small>` : ""}</span></span>`;
  if (!s) return `<button type="button" class="fg-card empty${on ? " on" : ""}" data-action="fg-pick" data-g="${g.id}" aria-expanded="${on}">${head}<span class="fg-none">No one yet. Pick a servant.</span></button>`;
  const n = fgNeed(s);
  return `<button type="button" class="fg-card${n.ok ? " ok" : ""}${on ? " on" : ""}" data-action="fg-pick" data-g="${g.id}" aria-expanded="${on}">${head}
    <span class="fg-who">${miniAva(s)}<span><b>${nmHTML(s)}</b><small>Lv ${esc(String(n.lv))} · skills ${esc(fgSkTxt(n.sk))}</small></span></span>
    ${fgBar(n.pct, n.pct + "% of the way")}
    <span class="fg-st">${n.ok ? `<span class="fg-ok">Meets the bar</span>` : esc(n.miss.join(" · "))}</span></button>`;
}
function fgItemsHTML(items) {
  const ids = [...items.keys()].sort((x, y) => x - y); if (!ids.length) return "";
  return `<div class="pl-scroll"><table class="pl-tb fg-tb"><thead><tr><th>Material</th><th class="n">Need</th><th class="n">Have</th><th class="n">Short</th></tr></thead><tbody>${ids.map((id) => {
    const m = MAT_BY_ID.get(id), nm = m ? m[1] : "Item " + id, need = items.get(id), have = haveOf(String(id)), sh = Math.max(0, need - have);
    return `<tr><td class="pl-it">${m && m[2] ? `<img src="${esc(aimg(m[2]))}" alt="" loading="lazy" decoding="async">` : ""}<span>${esc(nm)}</span></td><td class="n">${fmt(need)}</td><td class="n">${fmt(have)}</td><td class="n"><span class="pl-short${sh ? "" : " ok"}">${sh ? fmt(sh) + " short" : "enough"}</span></td></tr>`;
  }).join("")}</tbody></table></div>`;
}
function fgTilesHTML(c) {
  const t = [], tile = (ic, big, label, k, need) => {
    const sh = k ? Math.max(0, need - haveOf(k)) : 0;
    t.push(`<div class="pl-tile">${ic ? `<img src="${esc(aimg(ic))}" alt="" loading="lazy" decoding="async">` : `<i class="pl-tic" aria-hidden="true">EXP</i>`}<div><b>${big}</b><span>${label}</span>${k ? `<span class="pl-trow">have ${fmt(haveOf(k))} <span class="pl-short${sh ? "" : " ok"}">${sh ? (k === "qp" ? qpShort(sh) : fmt(sh)) + " short" : "enough"}</span></span>` : ""}</div></div>`);
  };
  if (c.grails) tile(GRAIL_IC, fmt(c.grails), c.grails === 1 ? "Holy Grail" : "Holy Grails", String(GRAIL_ID), c.grails);
  if (c.exp) tile("", fmt(c.embers), `Gold Embers <small>(same class, for ${qpShort(c.exp)} EXP)</small>`);
  if (c.qp) tile(QP_IC, qpShort(c.qp), `QP <small>(${fmt(c.qp)})</small>`, "qp", c.qp);
  return t.length ? `<div class="pl-tiles">${t.join("")}</div>` : "";
}
function fgSheetHTML() {
  const g = FG_BY.get(FGU.pick); if (!g) return "";
  const cur = fgWho(g), ro = S.readOnly;
  const list = owned().filter((s) => g.cls.includes(s.cls)).map((s) => ({s: s, n: fgNeed(s), at: fgSlotOf(s)}))
    .sort((x, y) => (y.n.ok - x.n.ok) || fgWork(x.n) - fgWork(y.n) || (num(y.s.level) || 0) - (num(x.s.level) || 0) || String(x.s.name).localeCompare(String(y.s.name)));
  let mine = "";
  if (cur) {
    const n = fgNeed(cur), c = n.cost;
    const steps = [`<li class="${n.lvLeft ? "" : "done"}"><b>Level</b><span>${n.lvLeft ? `Lv ${n.lv} of ${FG_LV}${n.grails != null ? ": " + plural(n.grails, "Grail") + " to go" : ""}` : `Lv ${n.lv}`}</span></li>`]
      .concat(n.sk.map((v, i) => `<li class="${n.skLeft[i] ? "" : "done"}"><b>Skill ${i + 1}</b><span>${v ? (n.skLeft[i] ? `${v} of ${FG_SK}: ${plural(n.skLeft[i], "level")} to go` : String(v)) : "Locked: unlock it, then 9 levels"}</span></li>`));
    mine = `<div class="fg-mine"><div class="gs-wh">${miniAva(cur)}<p class="gs-whn"><b>${nmHTML(cur)}</b><small>${esc(cur.cls)} · Lv ${esc(String(n.lv))} · skills ${esc(fgSkTxt(n.sk))}${num(cur.npLevel) ? " · NP" + esc(String(num(cur.npLevel))) : ""}</small></p>
        <p class="gs-wa"><button type="button" class="btn ghost sm" data-action="goto" data-id="${esc(cur.id)}">Open their page</button>${ro ? "" : `<button type="button" class="btn ghost sm" data-action="fg-off" data-g="${g.id}">Take them off</button>`}</p></div>
      ${n.ok ? `<p class="fg-done">${esc(cur.name)} meets JP's bar: Lv ${FG_LV} with skills at 10/10/10. Nothing left to do here until the Grand Graph comes to NA.</p>`
        : `<ol class="fg-steps">${steps.join("")}</ol>
      ${c ? `<h5 class="gs-h5">What that still takes</h5>${fgTilesHTML(c)}${fgItemsHTML(c.items)}
      ${ro ? "" : fgPlanned(cur) ? `<p class="fg-plan muted">It's in ${esc(cur.name)}'s plan, so the Materials page counts it.</p>` : `<p class="fg-plan"><button type="button" class="btn sm" data-action="fg-plan" data-id="${esc(cur.id)}">Add Lv ${FG_LV} and 10/10/10 to their plan</button><span class="muted">so the Materials page counts it too</span></p>`}`
        : `<p class="tr-none">${esc(cur.name)} isn't matched to NA's servant list, so there are no materials to count.</p>`}`}</div>`;
  }
  return `<section class="fg-sheet" aria-label="Your ${esc(fgName(g))}">
    <header class="gs-sh"><h4>${esc(fgName(g))}</h4><button type="button" class="btn ghost sm gs-done" data-action="fg-pick" data-g="${g.id}">Done</button></header>
    ${mine}
    <h5 class="gs-h5">${cur ? "Or pick someone else" : "Who could be your " + esc(fgName(g))}</h5>
    ${list.length ? `<ul class="fg-list">${list.map((x) => `<li class="${x.n.ok ? "ok" : "not"}${cur && cur.id === x.s.id ? " cur" : ""}">${miniAva(x.s)}<span class="gg-pn"><b>${nmHTML(x.s)}</b><small>${esc(x.s.cls)} · ${x.n.ok ? "meets the bar" : "needs " + esc(x.n.miss.join(", "))}${x.at && x.at.id !== g.id ? " · your " + esc(fgName(x.at)) + " now" : ""}</small></span>
      ${cur && cur.id === x.s.id ? `<span class="fg-picked">${FG_ICON}Picked</span>` : ro ? "" : `<button type="button" class="btn sm" data-action="fg-set" data-g="${g.id}" data-id="${esc(x.s.id)}">Pick</button>`}</li>`).join("")}</ul>`
      : `<p class="csx-none">No ${esc(g.x ? "Extra class servant" : g.n)} on your roster yet.</p>`}
  </section>`;
}
function fgTotalHTML() {
  const T = {items: new Map(), qp: 0, grails: 0, exp: 0, embers: 0}, who = [];
  FG.forEach((g) => {
    const s = fgWho(g), n = s && fgNeed(s); if (!n || n.ok || !n.cost) return;
    who.push(s); T.qp += n.cost.qp; T.grails += n.cost.grails; T.exp += n.cost.exp; T.embers += n.cost.embers;
    n.cost.items.forEach((v, id) => T.items.set(id, (T.items.get(id) || 0) + v));
  });
  if (!who.length) return "";
  return `<details class="fg-tot d-sec"><summary><b>Everything they still need</b><span class="muted">${who.length} ${who.length === 1 ? "servant" : "servants"} · ${plural(T.grails, "Grail")} · ${qpShort(T.qp)} QP</span></summary>
    ${fgTilesHTML(T)}${fgItemsHTML(T.items)}
    <p class="pl-foot">What you have comes from the <button type="button" class="linkish" data-action="tab" data-tab="materials">Materials</button> page. Ember QP and Fou aren't counted.</p></details>`;
}
function fgHomeHTML() {
  const picked = FG.filter((g) => fgWho(g)).length, ready = FG.filter((g) => { const s = fgWho(g); return s && fgNeed(s).ok; }).length;
  return `<section class="fg-home-in" aria-label="Future Grands">
    <p class="csx-lead">Getting ready for the Grand Graph. On JP, each class gets one Grand Servant (and the Extra classes four), and a servant needs <b>Lv ${FG_LV} with all three skills at 10</b> to take a slot (append skills don't count). Pick yours here and see what each one still needs. Nothing changes for them on NA until it gets there. <b>${picked}</b> of ${FG.length} picked, <b>${ready}</b> ready.</p>
    <div class="fg-grid">${FG.map(fgCardHTML).join("")}</div>
    ${fgSheetHTML()}
    ${fgTotalHTML()}
  </section>`;
}
// the switch and the page, under the Servants page's toolbar's spot (80-grand-servants.js made the boxes)
(function () {
  const v = document.getElementById("view-servants"), m = document.getElementById("sv-mode"); if (!v || !m) return;
  m.insertAdjacentHTML("afterend", `<div id="fg-home" class="fg-home" hidden></div>`);
})();
function fgRender() {
  const v = document.getElementById("view-servants"), bar = document.getElementById("sv-mode"), box = document.getElementById("fg-home"); if (!v || !bar || !box) return;
  if (!fgOn()) { v.classList.remove("fg-on"); box.hidden = true; return; }
  const show = S.dbState === "ok", on = show && fgHome();
  bar.hidden = !show; v.classList.toggle("fg-on", on); box.hidden = !on;
  if (show) bar.innerHTML = fgModeHTML();
  if (!on) { if (box.childElementCount) box.innerHTML = ""; return; }
  const a = document.activeElement, keep = a && a.closest && a.closest("#fg-home") && a.dataset.action ? `[data-action="${a.dataset.action}"]` + (a.dataset.g ? `[data-g="${a.dataset.g}"]` : "") + (a.dataset.id ? `[data-id="${CSS.escape(a.dataset.id)}"]` : "") : null;
  box.innerHTML = fgHomeHTML();
  if (keep) { const el = box.querySelector(keep); if (el) el.focus({preventScroll: true}); }
}
const ggHomeRender84 = ggHomeRender;
ggHomeRender = function () { if (!fgOn()) return ggHomeRender84.apply(this, arguments); fgRender(); };
const renderAll84 = renderAll;
renderAll = function () { if (S.tab !== "servants") FGU.on = false; return renderAll84.apply(this, arguments); };
const renderChrome84 = renderChrome;
renderChrome = function () { if (S.tab !== "servants") FGU.on = false; return renderChrome84.apply(this, arguments); };
function fgPaint() {
  try { if (S.tab === "servants") fgRender(); } catch (e) { console.error(e); }
  try { fgDecor(); } catch (e) { console.error(e); }
}

document.addEventListener("click", (e) => {
  const t = e.target.closest && e.target.closest('[data-action^="fg-"], #fg-home [data-action="goto"]'); if (!t || !fgOn()) return;
  const act = t.dataset.action, g = FG_BY.get(num(t.dataset.g));
  if (act === "goto") { FGU.on = false; setTimeout(() => { if (S.tab === "servants") renderAll(); }, 0); return; }
  if (act === "fg-home") {
    const on = t.dataset.v === "1"; FGU.on = on;
    if (on) { S.editing = null; if (!isWide()) S.selected = null; }
    if (S.tab !== "servants") { S.tab = "servants"; renderChrome(); renderAll(); window.scrollTo({top: 0}); }
    else { fgRender(); if (!on) { renderList(); renderDossier(); } }
    const p = document.querySelector(`#sv-mode [data-action="fg-home"][data-v="${on ? 1 : 0}"]`); if (p && t.closest("#sv-mode")) p.focus({preventScroll: true});
    return;
  }
  if (act === "fg-pick" && g) {
    FGU.pick = FGU.pick === g.id ? null : g.id; fgRender();
    const p = document.querySelector(".fg-sheet"); if (p && FGU.pick) p.scrollIntoView({block: "nearest", behavior: RM.matches ? "auto" : "smooth"});
    return;
  }
  if (S.readOnly) return;
  if (act === "fg-set" && g) { const s = S.servants.find((x) => x.id === t.dataset.id); if (s && g.cls.includes(s.cls)) fgPick(g, s); return; }
  if (act === "fg-off" && g) { fgDrop(g); return; }
  if (act === "fg-plan") { const s = S.servants.find((x) => x.id === t.dataset.id); if (s) fgToPlan(s); return; }
  if (act === "fg-me") {
    // from a servant's page: their class's slot (an Extra servant: the first open Extra slot, else the first)
    const s = S.servants.find((x) => x.id === t.dataset.id), slot = s && fgSlotsFor(s)[0]; if (slot) fgPick(slot, s);
  }
}, true);

/* ---------- their page: what's left, and nothing Grand ---------- */
function fgDecor() {
  const d = document.getElementById("dossier"), id = typeof shownId === "function" ? shownId() : null, s = id && S.servants.find((x) => x.id === id);
  if (!d) return;
  d.querySelectorAll(".fg-tag, .fg-line, .fg-make").forEach((x) => x.remove());
  if (!s || !fgOn() || S.editing) return;
  const g = fgSlotOf(s), stats = d.querySelector(".stat-grid"), meta = d.querySelector(".d-head .d-meta");
  if (!g) {
    // (Noyr, 17 Dec 2026: a button on every servant's page) beside Compare, so the page is no taller (its panel sticks
    // below the bar only while it fits the window); what they'd still need, and who has the slot, in its tooltip
    const slot = fgSlotsFor(s)[0], acts = d.querySelector(".d-head-actions"); if (!slot || s.wish || S.readOnly || !acts) return;
    const had = fgWho(slot), n = fgNeed(s);
    const tip = (n.ok ? "Meets JP's Grand bar (Lv " + FG_LV + ", skills 10/10/10)." : "For JP's Grand bar: " + n.miss.join(", ") + ".") + (had ? " Your " + fgName(slot) + " is " + had.name + " now." : "");
    acts.insertAdjacentHTML("beforeend", `<button type="button" class="btn sm fg-make" data-action="fg-me" data-id="${esc(s.id)}" title="${esc(tip)}">${FG_ICON}<span>Make ${esc(fgName(slot))}</span></button>`);
    return;
  }
  const n = fgNeed(s);
  if (meta) meta.insertAdjacentHTML("afterbegin", `<button type="button" class="tag fg-tag" data-action="fg-home" data-v="1" title="Your Future Grands">${FG_ICON}${esc(fgName(g))}</button>`);
  if (stats) stats.insertAdjacentHTML("afterend", `<p class="fg-line${n.ok ? " ok" : ""}">${FG_ICON}<span>${n.ok ? `Your ${esc(fgName(g))} meets JP's bar (Lv ${FG_LV}, skills 10/10/10).` : `Your ${esc(fgName(g))} still needs ${esc(n.miss.join(", "))}.`}</span></p>`);
}
const renderDossier84 = renderDossier;
renderDossier = function () {
  const r = renderDossier84.apply(this, arguments);
  try { fgDecor(); } catch (e) { console.error(e); }
  return r;
};
// a change to a servant (their level, a skill) shows on the page the next time it's drawn; saving one redraws it now
const saveNow84 = saveNow;
saveNow = function (col) { const r = saveNow84.apply(this, arguments); if (col === "servants" && fgHome()) try { fgRender(); } catch (e) { console.error(e); } return r; };

// for the tests
window.__fgiFuture = {on: fgOn, home: () => ({on: fgHome(), shown: !(document.getElementById("fg-home") || {}).hidden}),
  slots: () => FG.map((g) => ({id: g.id, n: fgName(g), cls: g.cls, who: (fgWho(g) || {}).id || null})),
  need: (id) => { const s = S.servants.find((x) => x.id === id); if (!s) return null; const n = fgNeed(s); return {ok: n.ok, lvLeft: n.lvLeft, skLeft: n.skLeft, grails: n.grails, miss: n.miss, qp: n.cost ? n.cost.qp : null, items: n.cost ? n.cost.items.size : null}; },
  plan: (id) => { const s = S.servants.find((x) => x.id === id); return s && s.plan ? JSON.parse(JSON.stringify(s.plan)) : null; },
  ok: (level, skills) => fgNeed({level: level, skills: skills, cls: "Saber"}).ok};
