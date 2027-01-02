/* ================= 0.99.9: your Craft Essences everywhere =================
   The road to 1.0, item 13 (Noyr said yes to the whole list on 2 Jan 2027): "Parties, Support Setup, the damage
   calculator and suggestions put the ones you own first." The collection itself is 94-ces.js.
   - Your copy counts: wherever a Craft Essence adds HP, ATK or its effect, it's as good as your best copy is now. One you
     don't have counts at max limit break and level, as all of them did before. Two in one party are two copies of yours.
   - The picker (23-craft-essences.js) shows yours first, and above those the ones that suit whoever it's for.
   - The damage calculator can try any Craft Essence, and lists which of yours hit hardest with this NP.
   - Past Chaldea's suggestions (36-ce-suggest.js) and Party DNA's "to look for" name yours first.
   With an empty collection, and on a friend's roster, all of this is as it was. A support's Craft Essence in a party is a
   friend's, so it never looks at yours. */
const ceMineOn = () => !S.readOnly && !VIEWING();
const cesAny = () => ceMineOn() && Object.keys(cesState().c).length > 0;
// Craft Essence c as your copy of it is (at: 0 the strongest, 1 the next…): its HP, ATK and effects at that level, and
// c.mine = {lb, lv, mlb}. One you don't have comes back as it is; c.short marks one you have too few copies of.
function ceMine(c, at) {
  if (!c || !c.no || !ceMineOn() || CE_BY_NO.get(c.no) !== c) return c || null;
  const list = cesState().c[c.no]; if (!list || !list.length) return c;
  let i = at || 0, g = null; for (const x of list) { if (i < x[2]) { g = x; break; } i -= x[2]; }
  if (!g) return Object.assign({}, c, {short: true});
  const v = ceStatsAt(c, g[1]), mlb = g[0] === 4;
  return Object.assign({}, c, {hp: [c.hp[0], v.hp], atk: [c.atk[0], v.atk], x: mlb ? c.x : undefined, mine: {lb: g[0], lv: g[1], mlb: mlb}});
}
const cesMineList = () => cesAny() ? Object.keys(cesState().c).map((no) => ceMine(CE_BY_NO.get(Number(no)))).filter((c) => c && c.mine) : [];
// changes with the collection: for what's remembered about it
let cesKeyRaw = null, cesKeyN = 0;
function cesMineKey() { if (!cesAny()) return "-"; if (cesRaw !== cesKeyRaw) { cesKeyRaw = cesRaw; cesKeyN++; } return "c" + cesKeyN; }
const cesMineWords = (c) => ceFlat(c) ? "Yours" : (c.mine.mlb ? "MLB" : cesLb(c.mine.lb)) + ", Lv " + c.mine.lv;
// on a formation's Craft Essence strip: your copy's level, or that it isn't yours
function ceTagHTML(c) {
  if (!c || !cesAny()) return "";
  return c.mine ? (ceFlat(c) ? "" : `<span class="gs-mine">Lv ${c.mine.lv}</span>`) : `<span class="gs-mine no">${c.short ? "No spare" : "Not yours"}</span>`;
}
// under a party: the ones it uses more of than you have
function ptCeNote(p) {
  if (!cesAny()) return "";
  const at = ptCopyNo(p), need = new Map();
  ptNames(p).forEach((n, i) => { const c = n && p.ce && p.ce[i] ? ceByName(p.ce[i]) : null; if (c) need.set(c, at[i] + 1); });
  const few = [...need].filter(([c, n]) => cesCount(c.no) && cesCount(c.no) < n);
  return few.length ? `<p class="sup-note">${few.map(([c, n]) => `This party uses ${n} of ${esc(c.n)} and you have ${cesCount(c.no)}.`).join(" ")}</p>` : "";
}

/* ---------- the picker: yours first ---------- */
function cepMineCard(c) {
  const at = [c.hp[1] ? "HP " + fmt(c.hp[1]) : "", c.atk[1] ? "ATK " + fmt(c.atk[1]) : ""].filter(Boolean).join(" · ") || "No stats", n = cesCount(c.no);
  return cepCardHTML(c).replace(/<span class="pc-m">.*?<\/span><\/button>/, () => `<span class="cep-mine">${ceFlat(c) ? "" : cesPips(c.mine.lb) + "<span>Lv " + c.mine.lv + "</span>"}${n > 1 ? "<span>×" + n + "</span>" : ""}</span><span class="pc-m">${at}</span></button>`);
}
const cepGrid95 = cepGrid;
cepGrid = function () {
  if (CEP.not || !cesAny()) return cepGrid95();
  const all = cepList(), own = all.filter((c) => cesCount(c.no)).map((c) => ceMine(c)), rest = CEP.own ? [] : all.filter((c) => !cesCount(c.no));
  // the ones that suit them best, while nothing is searched for
  let fit = [];
  if (CEP.who && !CEP.q.trim() && own.length > 5) try { const ok = new Set(own.map((c) => c.no)); fit = ceSuggest(CEP.who, 12, true).map((r) => r.c).filter((c) => ok.has(c.no)).slice(0, 5); } catch (e) { console.error(e); }
  const top = new Set(fit.map((c) => c.no)), mine = own.filter((c) => !top.has(c.no)), groups = [["Yours, and they suit " + (CEP.who ? CEP.who.n : ""), fit, cepMineCard], [fit.length ? "The rest of yours" : "Yours", mine, cepMineCard], ["Not in your collection", rest, cepCardHTML]];
  let left = CEP.n;
  const html = groups.map(([t, list, card]) => {
    const part = list.slice(0, Math.max(0, left)); left -= part.length; if (!part.length) return "";
    return `<section class="cep-g"><h3>${esc(t)} <small>${fmt(list.length)}</small></h3><ul class="pc-grid ce-grid cep-grid">${part.map(card).join("")}</ul></section>`;
  }).join(""), total = own.length + rest.length;
  return `<p class="pc-count">${plural(total, "Craft Essence")}</p>${html || `<p class="tr-none">${CEP.own ? "None of yours matches." : "No Craft Essence matches."}</p>`}
    ${total > CEP.n ? `<p class="cep-more"><button type="button" class="btn ghost sm" data-cep-more>Show more (${fmt(total - CEP.n)} left)</button></p>` : ""}`;
};
const cepRender95 = cepRender;
cepRender = function (full) {
  const r = cepRender95.apply(this, arguments);
  if (full && !CEP.not && cesAny()) { const b = cep.querySelector(".cep-rs"); if (b) b.insertAdjacentHTML("beforebegin", `<button type="button" class="chip cep-own" data-cep-own aria-pressed="${!!CEP.own}">Only mine</button>`); }
  return r;
};
cep.addEventListener("click", (e) => {
  const b = e.target.closest("[data-cep-own]"); if (!b) return;
  CEP.own = !CEP.own; CEP.n = 96; b.setAttribute("aria-pressed", String(CEP.own)); cepRender(false);
});

/* ---------- the damage calculator: try a Craft Essence ---------- */
// servant id → the collection number being tried, 0 for none; not here: the equipped one. Only until the page is closed.
const NPC_CE = {};
const npcPaint95 = npcPaint;
npcPaint = function (box) {
  const id = box.dataset.npcFor, no = NPC_CE[id];
  npcTry = no == null ? null : {id: id, c: no ? ceMine(CE_BY_NO.get(no)) : null};
  try { return npcPaint95.apply(this, arguments); } finally { npcTry = null; }
};
// which of yours make this NP hit hardest: [{c, v}]. Those with an effect of their own for someone else (Bond) or for
// nobody (Valentine) are left out.
function npcCeBest(s, np, I, n) {
  const a = calcKitOf(s), was = npcTry, out = [];
  try {
    cesMineList().forEach((c) => {
      if (c.f === "V" || (c.f === "B" && !(a && a.no && a.no === c.b))) return;
      npcTry = {id: s.id, c: c}; const r = npcCalc(s, np, I); if (r) out.push({c: c, v: r.avg});
    });
  } finally { npcTry = was; }
  return out.sort((x, y) => y.v - x.v || y.c.r - x.c.r || y.c.no - x.c.no).slice(0, n);
}
function npcCeHTML(s, np, I) {
  const c = npcCe(s), eq = favOn(s), tried = NPC_CE[s.id] != null && (c ? c.no : 0) !== (eq ? eq.no : 0), best = npcCeBest(s, np, I, 4);
  const what = !c ? "Press to try one" : (c.mine ? "Yours: " + cesMineWords(c) : cesAny() ? "Not in your collection, at max level" : "At max limit break and level") + (tried ? "" : " · equipped");
  return `<h5 class="npc-th">Craft Essence <small>try one here; ${esc(s.name)}'s equipped one stays as it is</small></h5>
    <div class="npc-cerow"><button type="button" class="npc-pick${c ? " on" : ""}" data-npc-ce="pick" aria-label="Craft Essence: ${esc(c ? c.n : "none")}. Change">
      ${c ? `<img src="${esc(ceFace(c))}" alt="" loading="lazy">` : `<i class="npc-pick-none" aria-hidden="true">+</i>`}<span><b>${esc(c ? c.n : "No Craft Essence")}</b><small>${esc(what)}</small></span><i class="npc-pick-c" aria-hidden="true">▾</i></button>
      ${c ? `<button type="button" class="npc-unpick" data-npc-ce="none" aria-label="Count without a Craft Essence">×</button>` : ""}
      ${tried && c && !S.readOnly ? `<button type="button" class="btn ghost sm" data-npc-ce="equip">Equip it</button>` : ""}${tried ? `<button type="button" class="btn ghost sm" data-npc-ce="back">${eq ? "Back to the equipped one" : "Clear"}</button>` : ""}</div>
    ${best.length ? `<p class="npc-none">Yours that hit hardest with this NP:</p><ol class="npc-cebest">${best.map((x) => `<li><button type="button" data-npc-ce="${x.c.no}" aria-pressed="${!!c && c.no === x.c.no}" title="${esc(x.c.n + "\n" + (x.c.x && x.c.x.length ? x.c.x : x.c.e).join("\n"))}"><img src="${esc(ceFace(x.c))}" alt="" loading="lazy"><span><b>${esc(x.c.n)}</b><small>${esc(cesMineWords(x.c))}</small></span><strong>${fmt(Math.round(x.v))}</strong></button></li>`).join("")}</ol>` : ""}`;
}
document.addEventListener("click", (e) => {
  const b = e.target.closest && e.target.closest("[data-npc-ce]"), box = b && b.closest(".npc"); if (!box) return;
  const id = box.dataset.npcFor, s = S.servants.find((x) => x.id === id), k = b.dataset.npcCe; if (!s) return;
  const live = () => document.querySelector(`.npc[data-npc-for="${CSS.escape(id)}"]`) || box;
  const put = (no) => { if (no == null) delete NPC_CE[id]; else NPC_CE[id] = no; const x = live(); npcPaint(x); const f = x.querySelector(`[data-npc-ce="${/^\d+$/.test(k) ? k : "pick"}"]`) || x.querySelector('[data-npc-ce="pick"]'); if (f) f.focus({preventScroll: true}); };
  if (k === "pick") { CEP.who = calcKitOf(s); openCep("Try a Craft Essence on " + s.name, (c) => put(c.no)); return; }
  if (k === "none") { put(0); return; }
  if (k === "back") { put(null); return; }
  if (k === "equip") {
    const c = CE_BY_NO.get(NPC_CE[id]), f = favOf(s); if (!c || S.readOnly) return;
    let i = f.indexOf(c.no); if (i < 0) i = f.findIndex((v) => v == null);
    if (i < 0) { toast(s.name + " already has five favourite Craft Essences. Remove one first."); return; }
    delete NPC_CE[id]; setFav(s, () => { f[i] = c.no; s.favCe = f; s.favCeOn = i; }, c.n + " is equipped on " + s.name + " now.", true); return;
  }
  put(Number(k));
});

/* ---------- Party DNA: what a servant alone should look for ---------- */
const ceLines = (c) => (c.x && c.x.length ? c.x : c.e).filter((l) => !/\[Event Only\]|only (?:if|when)|when equipped/i.test(l));
const DNA_CE = {"Guts": /\bGuts\b/, "Invincible or Evade": /\bapply (?:Invincible|Evade)\b|\bgrants? (?:Invincible|Evade)\b/i, "NP charge at battle start": /begin (?:the )?battles? with[^&]*NP/i, "Debuff immunity": /(?<!Defense )Debuff Immun|immunity to (?:all )?debuffs|nullif\w+ (?:\w+ )?debuffs?/i, "HP regen": /(?:restore|recover|regenerate|regain)[^&]*HP[^&]*(?:each|every|per) turn|HP Regen/i};
function dnaMineCe(x) {
  if (!x.ce.length || !cesAny()) return "";
  const list = cesMineList().filter((c) => CE_OK_KIND.has(c.f)).map((c) => ({c: c, n: x.ce.filter((w) => DNA_CE[w] && ceLines(c).some((l) => DNA_CE[w].test(l))).length})).filter((y) => y.n)
    .sort((a, b) => b.n - a.n || b.c.r - a.c.r || b.c.mine.lb - a.c.mine.lb || b.c.no - a.c.no).slice(0, 3);
  return list.length ? ` <b>You have:</b> ${list.map((y) => esc(y.c.n)).join(", ")}.` : "";
}

/* ---------- the collection changed: what's drawn with it follows ---------- */
let cesDrawn = lsGet(CES_KEY);
function ceMineRedraw() {
  const r = lsGet(CES_KEY); if (r === cesDrawn || S.dbState !== "ok") return;
  cesDrawn = r;
  try { if (!S.editing && !typingInDossier()) renderDossier(true); renderParties(); renderDna(); gsRender(); } catch (e) { console.error(e); }
}
const renderChrome95 = renderChrome;
renderChrome = function () { const r = renderChrome95.apply(this, arguments); if (S.tab !== "ces") ceMineRedraw(); return r; };
// for the tests
Object.assign(window.__fgiCes, {mine: (no, at) => { const c = ceMine(CE_BY_NO.get(no), at); return {hp: c.hp[1], atk: c.atk[1], e: (c.x && c.x.length ? c.x : c.e)[0], mine: c.mine || null, short: !!c.short}; },
  suits: (no, mine) => ceSuggest(ATLAS_BY_NO.get(no), 12, mine).map((r) => r.c.no),
  npc: (id, n) => { const s = S.servants.find((x) => x.id === id), np = npcNp(s); return npcCeBest(s, np, npcInputs(s, np), n || 10).map((x) => [x.c.no, x.c.n, Math.round(x.v)]); }, dna: (w) => cesMineList().filter((c) => CE_OK_KIND.has(c.f) && ceLines(c).some((l) => DNA_CE[w].test(l))).map((c) => c.n + ": " + ceLines(c)[0])});
