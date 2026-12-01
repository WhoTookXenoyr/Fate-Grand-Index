/* ================= 0.65.0: the Grand Graph, laid out like the game's =================
   Noyr (1 Dec), with two screenshots of the game's 冠位編成 (Grand Graph) screen: "For the grand servant selection.
   Make a place that it resembles like this." So the Grand Graph page opens on the game's own layout:
   - A blue sky with light falling from the top, a pale panel, and one column per slot in the game's order: the seven
     classes, then the four Extra slots. Over each column, the slot's emblem (Noyr's; the Extra slots have the cross),
     gold once someone's crowned and pale while it's empty.
   - A crowned column: their formation picture (the game's NarrowFigure for the stage or costume their icon follows;
     their stage picture if the game has none), their class's emblem and name in the corner, skills and NP under it,
     the three Craft Essences a Grand Servant takes, their level and deck, and their HP and ATK as a Grand Servant.
   - An empty column: the slot's Grand card (Noyr's), faint, with the emblem and the slot's name.
   - Picking a column opens the slot under the Grand Graph: who's crowned (their page, Step down), their three Craft
     Essences, and everyone who could take the slot. The game's three Craft Essence slots for a Grand Servant:
       a  any Craft Essence but a Bond one (a Bond CE only ever goes on its own servant, in the second slot)
       b  their own Bond Craft Essence (from Bond 10), which gives either its effect or a 50% NP charge at the start
       c  a Mana Prism Craft Essence (Chaldea Teatime, Bella Lisa and the rest of the shop's)
     They're kept with the rest of the Grand Graph (GG_KEY's "ce": {slot id: {a: CE no, b: "fx" | "off", c: CE no}};
     b is the NP charge unless it says otherwise, as the calculators had it since 0.63.0), so the roster is never touched.
   - The HP and ATK: base and Fou, +1,000 as a Grand Servant, and the Craft Essences at their max level (the page has
     no Craft Essence levels; favourite Craft Essences count them the same way).
   Nothing in it moves on its own: the sky and its light are drawn once, and only the column you pick lifts a little. */
const GS_CE = [
  {k: "a", n: "Craft Essence", short: "Craft Essence", hint: "Any but a Bond Craft Essence"},
  {k: "b", n: "Bond Craft Essence", short: "Bond CE", hint: "Their own, from Bond 10"},
  {k: "c", n: "Mana Prism Craft Essence", short: "Mana Prism", hint: "One from the Mana Prism shop"}
];
const GS_ONLY = {a: (c) => c.f !== "B", c: (c) => c.f === "M"};
function gsCe(g) { const st = ggState(), o = st.ce && typeof st.ce === "object" && !Array.isArray(st.ce) ? st.ce[g.id] : null; return o && typeof o === "object" && !Array.isArray(o) ? o : {}; }
function gsSetCe(g, k, v) {
  const st = ggState(); if (!st.ce || typeof st.ce !== "object" || Array.isArray(st.ce)) st.ce = {};
  const o = Object.assign({}, gsCe(g)); if (v == null) delete o[k]; else o[k] = v;
  if (Object.keys(o).length) st.ce[g.id] = o; else delete st.ce[g.id];
  if (!Object.keys(st.ce).length) delete st.ce;
  ggSave();
}
// the Craft Essence in slot a or c (one the data still has, of the kind the slot takes)
function gsCeAt(g, k) { const c = CE_BY_NO.get(num(gsCe(g)[k])); return c && (!GS_ONLY[k] || GS_ONLY[k](c)) ? c : null; }
// their Bond Craft Essence, and whether it's in the slot: they need Bond 10, and the slot not set to nothing
function gsBondCe(s) { const a = s && atlasOf(s); if (!a || !a.no) return null; return ATLAS_C.find((c) => c.f === "B" && c.b === a.no) || null; }
const gsBondMode = (g) => ({fx: "fx", off: "off"})[gsCe(g).b] || "np";
function gsBondOn(g, s) { const c = gsBondCe(s); return c && (num(s.bond) || 0) >= 10 && gsBondMode(g) !== "off" ? c : null; }
// the calculators' 50% NP charge at the start of a Grand battle (73-grand-graph.js): the second slot's, as it's set
function gsNpCharge(g) { return gsBondMode(g) === "np"; }
function gsStats(g, s) {
  const ces = [gsCeAt(g, "a"), gsBondOn(g, s), gsCeAt(g, "c")].filter(Boolean);
  const one = (k) => { const b = total(s, k); return b == null ? null : b + (num(g[k]) || 1000) + ces.reduce((t, c) => t + ((c[k] && c[k][1]) || 0), 0); };
  return {hp: one("hp"), atk: one("atk"), ces: ces.length};
}

/* ---------- pictures ---------- */
// an emblem, with what to try if it can't be loaded (74-grand-look.js's error handler walks data-gsteps, then data-gfb2)
function gsEmbHTML(cls, cl, src0) {
  const cid = ggGid(cls), steps = [src0 || ggIcon(cls)];
  if (cid) steps.push(CF_AA + "class3_" + (10000 + cid) + ".png", CF_AA + "class3_" + cid + ".png");
  const all = steps.filter(Boolean), logo = CLASS_LOGO[cls] || "";
  if (!all.length) return logo ? `<img class="${cl}" src="${logo}" alt="" draggable="false">` : `<i class="${cl} gg-ex">${GG_CROWN}</i>`;
  return `<img class="${cl}" src="${esc(all[0])}" alt="" draggable="false" data-gsteps="${esc(JSON.stringify(all.slice(1)))}" data-gfb2="${esc(logo)}">`;
}
const gsSlotEmbHTML = (g, cl) => g.cls.length === 1 ? gsEmbHTML(g.cls[0], cl) : gsEmbHTML("Shielder", cl, ggFile("icon-extra"));
// their formation picture: the game's tall one for their icon's stage or costume, else their stage picture
function gsFig(s) {
  const a = atlasOf(s), st = a && a.id ? iconStage(s, a) : null, k = iconSlot(s), art = k ? artSrc(artOf(s, k)) : "";
  const fig = st ? aimg(atlasIcon(a, "formation", st)) : "";
  return {src: fig || art, fb: fig ? art : ""};
}
function gsDeck(s) {
  let d = deckOf(s).filter(Boolean);
  if (d.length < 5) { const a = atlasOf(s); if (a && typeof a.d === "string" && a.d.length === 5) d = a.d.split("").map((c) => CARD_OF[c]).filter(Boolean); }
  return d.length === 5 ? d : [];
}
const gsSk = (s) => [0, 1, 2].map((i) => { const v = (s.skills || [])[i]; return typeof v === "number" ? v : "–"; }).join("/");
const gsUp = (s) => String(s || "").toUpperCase();

/* ---------- the columns ---------- */
function gsCeBtnHTML(g, s, x) {
  const ro = S.readOnly, nm = esc(ggName(g));
  let c = null, note = "";
  if (x.k === "b") {
    c = gsBondOn(g, s);
    if (c && gsBondMode(g) === "np") note = `<span class="gs-np">NP 50%</span>`;
  } else c = gsCeAt(g, x.k);
  const lab = c ? `${nm}'s ${x.n}: ${c.n}${x.k === "b" && gsBondMode(g) === "np" ? ", for a 50% NP charge" : ""}. Change` : `${nm}'s ${x.n}: none. Choose one`;
  return `<button type="button" class="gs-ce${c ? "" : " none"}" data-action="gs-ce" data-g="${g.id}" data-k="${x.k}"${ro ? " disabled" : ""} aria-label="${esc(lab)}" title="${esc(c ? c.n : x.n)}">
    ${c ? `<img src="${esc(ceFace(c))}" alt="" loading="lazy" decoding="async" draggable="false">${note}` : `<span>${esc(x.short)}</span>`}</button>`;
}
function gsColHTML(g) {
  const s = ggWho(g), pick = GGU.pick === g.id, nm = ggName(g);
  if (!s) {
    const card = ggCard(g);
    return `<li class="gg-slot gs-col gs-empty${pick ? " picking" : ""}">
      <span class="gs-top" aria-hidden="true">${gsSlotEmbHTML(g, "gs-emb")}</span>
      <div class="gs-card"><button type="button" class="gs-main" data-action="gg-pick" data-g="${g.id}" aria-pressed="${pick}" aria-label="${esc(nm)}: no one yet. Choose">
        ${card ? `<img class="gs-ghost" src="${esc(card)}" alt="" loading="lazy" draggable="false">` : ""}
        <span class="gs-void">${gsSlotEmbHTML(g, "gs-vemb")}<b>${esc(nm).replace(/ (\d)$/, "&nbsp;$1")}</b><small>${S.readOnly ? "No one yet" : "Choose"}</small></span></button></div></li>`;
  }
  const f = gsFig(s), st = gsStats(g, s), deck = gsDeck(s), np = num(s.npLevel);
  return `<li class="gg-slot gs-col on${pick ? " picking" : ""}">
    <span class="gs-top" aria-hidden="true">${gsSlotEmbHTML(g, "gs-emb")}</span>
    <div class="gs-card">
      <button type="button" class="gs-main" data-action="gg-pick" data-g="${g.id}" aria-pressed="${pick}" aria-label="${esc(nm)}: ${esc(s.name)}, Lv ${esc(String(num(s.level) || "?"))}">
        <span class="gs-figbox">${f.src ? `<img class="gs-fig" src="${esc(f.src)}"${f.fb ? ` data-fb="${esc(f.fb)}"` : ""} alt="" loading="lazy" draggable="false">` : ""}<span class="gs-logo" aria-hidden="true">${CLASS_LOGO[s.cls] ? `<img src="${CLASS_LOGO[s.cls]}" alt="">` : ""}</span></span>
        <span class="gs-badge">${gsEmbHTML(s.cls, "gs-bemb")}<b>${esc(gsUp(s.cls))}</b></span>
        <span class="gs-nm">${esc(s.name)}</span>
        <span class="gs-sk"><span title="Skills">${esc(gsSk(s))}</span>${np ? `<span title="Noble Phantasm level">NP${np}</span>` : ""}</span>
      </button>
      <div class="gs-ces">${GS_CE.map((x) => gsCeBtnHTML(g, s, x)).join("")}</div>
      <p class="gs-lv"><span>Lv <b>${esc(String(num(s.level) || "?"))}</b></span>${deck.length ? `<span class="gs-deck" title="${esc(deck.join(", "))}">${deck.map((c) => `<i class="${c[0].toLowerCase()}"></i>`).join("")}</span>` : ""}</p>
      <p class="gs-st"><span>HP</span><b>${st.hp == null ? "–" : fmt(st.hp)}</b></p>
      <p class="gs-st"><span>ATK</span><b>${st.atk == null ? "–" : fmt(st.atk)}</b></p>
    </div></li>`;
}
function gsStageHTML() {
  const crowned = GG.filter((g) => ggWho(g)).length;
  return `<div class="gs" role="group" aria-label="The Grand Graph: ${crowned} of ${GG.length} crowned">
    <div class="gs-head"><p class="gs-count">${GG_CROWN}<span><b>${crowned}</b> / ${GG.length}</span></p><p class="gs-title" aria-hidden="true"><span lang="ja">冠位編成</span><span>Grand Graph</span></p></div>
    <div class="gs-panel"><ul class="gs-cols">${GG.map(gsColHTML).join("")}</ul></div></div>`;
}

/* ---------- the slot you picked ---------- */
function gsCeRowHTML(g, s, x) {
  const ro = S.readOnly;
  if (x.k === "b") {
    const bc = gsBondCe(s), bond = num(s.bond) || 0, mode = gsBondMode(g), has = bc && bond >= 10;
    const why = !bc ? "The game's data has no Bond Craft Essence for them." : bond < 10 ? `Their Bond Craft Essence comes at Bond 10 (Bond ${bond} now).` : "";
    return `<div class="gs-cer${has && mode !== "off" ? "" : " none"}"><p class="gs-cek"><b>${x.n}</b><small>${x.hint}</small></p>
      <p class="gs-cev">${bc ? `<img src="${esc(ceFace(bc))}" alt="" loading="lazy">` : ""}<span><b>${bc ? esc(bc.n) : "None"}</b><small>${why || esc(mode === "off" ? "Not in the slot" : mode === "fx" ? (bc.e || [])[0] || "" : "A 50% NP charge at the start, in place of its effect")}</small></span></p>
      ${has ? `<div class="seg gs-bond" role="group" aria-label="What their Bond Craft Essence gives">${[["np", "50% NP charge"], ["fx", "Its effect"], ["off", "Nothing"]].map(([v, t]) => `<button type="button" data-action="gs-bond" data-g="${g.id}" data-v="${v}" aria-pressed="${mode === v}"${ro ? " disabled" : ""}>${t}</button>`).join("")}</div>` : ""}</div>`;
  }
  const c = gsCeAt(g, x.k);
  return `<div class="gs-cer${c ? "" : " none"}"><p class="gs-cek"><b>${x.n}</b><small>${x.hint}</small></p>
    <p class="gs-cev">${c ? `<img src="${esc(ceFace(c))}" alt="" loading="lazy">` : ""}<span><b>${c ? esc(c.n) : "None"}</b>${c ? `<small>${stars(c.r)} · ${esc(ceStatsText(c))}</small>` : ""}</span></p>
    ${ro ? "" : `<p class="gs-cea"><button type="button" class="btn sm${c ? " ghost" : ""}" data-action="gs-ce" data-g="${g.id}" data-k="${x.k}">${c ? "Change" : "Choose"}</button>${c ? `<button type="button" class="btn ghost sm" data-action="gs-ce-x" data-g="${g.id}" data-k="${x.k}">Remove</button>` : ""}</p>`}</div>`;
}
function ggPickHTML() {
  const g = GG_BY.get(GGU.pick); if (!g) return "";
  const cur = ggWho(g), b = CSB_BY.get(g.b), gr = CSB_G.get(g.b), n = b ? csSet(g.b).size : 0;
  const list = owned().filter((s) => g.cls.includes(s.cls)).map((s) => ({s: s, r: ggReady(s, g), at: ggSlotOf(s)}))
    .sort((x, y) => (y.r.ok - x.r.ok) || (num(y.s.level) || 0) - (num(x.s.level) || 0) || String(x.s.name).localeCompare(String(y.s.name)));
  const st = cur ? gsStats(g, cur) : null, late = (g.lc || []).filter((c) => g.cls.includes(c));
  return `<section class="gg-pick gs-sheet" aria-label="The ${esc(ggName(g))}">
    <header class="gs-sh">${gsSlotEmbHTML(g, "gs-shemb")}<h4>${esc(ggName(g))}</h4>
      ${b && gr ? `<button type="button" class="gg-bd linkish" data-action="csx-board" data-b="${g.b}">${esc(b.n)}: ${n} of ${gr.signs} signs</button>` : ""}
      <button type="button" class="btn ghost sm gs-done" data-action="gg-pick" data-g="${g.id}">Done</button></header>
    ${cur ? `<div class="gs-who"><div class="gs-wh">${miniAva(cur)}<p class="gs-whn"><b>${nmHTML(cur)}</b><small>${esc(cur.cls)} · Lv ${esc(String(num(cur.level) || "?"))} · skills ${esc(gsSk(cur))}${num(cur.npLevel) ? " · NP" + esc(String(num(cur.npLevel))) : ""}${num(cur.bond) != null ? " · Bond " + esc(String(num(cur.bond))) : ""}</small></p>
        <p class="gs-wa"><button type="button" class="btn ghost sm" data-action="goto" data-id="${esc(cur.id)}">Open their page</button>${S.readOnly ? "" : `<button type="button" class="btn ghost sm" data-action="gg-off" data-g="${g.id}">Step down</button>`}</p></div>
      <div class="gs-cers">${GS_CE.map((x) => gsCeRowHTML(g, cur, x)).join("")}</div>
      <p class="gs-tot">HP <b>${st.hp == null ? "–" : fmt(st.hp)}</b> · ATK <b>${st.atk == null ? "–" : fmt(st.atk)}</b> <small>with Fou, +${fmt(num(g.hp) || 1000)} as the ${esc(ggName(g))}${st.ces ? " and these Craft Essences at their max level" : ""}</small></p></div>` : ""}
    <h5 class="gs-h5">Who can be the ${esc(ggName(g))}</h5>
    ${list.length ? `<ul>${list.map((x) => `<li class="${x.r.ok ? "ok" : "not"}${cur && cur.id === x.s.id ? " cur" : ""}">${miniAva(x.s)}<span class="gg-pn"><b>${nmHTML(x.s)}</b><small>${esc(x.s.cls)} · ${x.r.ok ? "Lv " + esc(String(num(x.s.level))) + ", skills 10/10/10" : "needs " + esc(x.r.miss.join(" and "))}${x.at && x.at.id !== g.id ? " · the " + esc(ggName(x.at)) + " now" : ""}</small></span>
      ${cur && cur.id === x.s.id ? `<span class="gg-tag">${GG_CROWN}Crowned</span>` : x.r.ok && !S.readOnly ? `<button type="button" class="btn sm" data-action="gg-crown" data-g="${g.id}" data-id="${esc(x.s.id)}">Crown</button>` : ""}</li>`).join("")}</ul>`
      : `<p class="csx-none">No ${esc(g.cls.join(" or "))} on your roster yet.</p>`}
    <p class="gg-note">A servant can be crowned at Lv 100 with all three skills at 10, as in the game. Append skills don't count.${late.length ? ` ${late.length > 1 ? "A " + esc(late.join(" or an ")) : "A " + esc(late[0])} can take an Extra slot once Olga Marie's fourth quest in Ordeal Call is cleared, as in the game.` : ""}</p>
  </section>`;
}

/* ---------- choosing ---------- */
// the Craft Essence picker (23-craft-essences.js) shows only what the slot takes
const cepList75 = cepList;
cepList = function () { const l = cepList75.apply(this, arguments); return CEP.only ? l.filter(CEP.only) : l; };
const closeCep75 = closeCep;
closeCep = function () { const r = closeCep75.apply(this, arguments); CEP.only = null; return r; };
function gsRender() { try { if (S.tab === "classscore") csRender(); } catch (e) { console.error(e); } }
document.addEventListener("click", (e) => {
  const t = e.target.closest && e.target.closest('[data-action^="gs-"]'); if (!t) return;
  const g = GG_BY.get(num(t.dataset.g)), s = g && ggWho(g); if (!g || !s || S.readOnly) return;
  const act = t.dataset.action, k = t.dataset.k, x = GS_CE.find((y) => y.k === k);
  if (act === "gs-ce" && x) {
    // the Bond slot is set from the slot's panel; the others open the picker
    if (k === "b") { if (GGU.pick !== g.id) { GGU.pick = g.id; gsRender(); } const p = document.querySelector(".gs-sheet"); if (p) p.scrollIntoView({block: "nearest", behavior: RM.matches ? "auto" : "smooth"}); return; }
    CEP.only = GS_ONLY[k]; CEP.r = "";
    openCep(`${x.n} for the ${ggName(g)}`, (c) => {
      if (!c || !GS_ONLY[k](c)) return;
      gsSetCe(g, k, c.no); gsRender(); toast(`${c.n} is the ${ggName(g)}'s ${x.n.charAt(0).toLowerCase() + x.n.slice(1)} now.`);
    });
    return;
  }
  if (act === "gs-ce-x" && x) {
    const was = gsCe(g)[k], c = gsCeAt(g, k); if (was == null) return;
    gsSetCe(g, k, null); gsRender();
    toastAction(`${c ? c.n : "The Craft Essence"} is off the ${ggName(g)}.`, "Undo", () => { gsSetCe(g, k, was); gsRender(); });
    return;
  }
  if (act === "gs-bond") {
    const v = t.dataset.v; if (!["np", "fx", "off"].includes(v)) return;
    gsSetCe(g, "b", v === "np" ? null : v); gsRender();
    toast(v === "np" ? `The ${ggName(g)} starts Grand battles with a 50% NP charge.` : v === "fx" ? `The ${ggName(g)}'s Bond Craft Essence gives its effect.` : `No Bond Craft Essence on the ${ggName(g)}.`);
  }
});
// a formation picture the game hasn't got: their stage picture, then the class's emblem
document.addEventListener("error", (e) => {
  const t = e.target; if (!t || t.tagName !== "IMG" || !t.classList.contains("gs-fig")) return;
  const fb = t.dataset.fb; delete t.dataset.fb;
  if (fb) { t.src = fb; return; }
  t.remove();
}, true);

// for the tests
window.__fgiGrand.stage = () => GG.map((g) => { const s = ggWho(g), st = s ? gsStats(g, s) : null, bc = s && gsBondCe(s);
  return {id: g.id, who: s ? s.id : null, cls: g.cls, ce: Object.assign({}, gsCe(g)), a: (gsCeAt(g, "a") || {}).no || null, c: (gsCeAt(g, "c") || {}).no || null,
    bond: bc ? bc.no : null, bondOn: !!(s && gsBondOn(g, s)), np: gsNpCharge(g), hp: st ? st.hp : null, atk: st ? st.atk : null}; });
