/* ================= 0.99.5: your Craft Essence collection =================
   The road to 1.0, item 12 (Noyr said yes to the whole list on 2 Jan 2027): "Which ones you own, how many copies, limit
   breaks and level, for both NA and JP."
   - A page, Craft Essences: every one with + and − under it, filters, and how far along each kind is.
   - On a Craft Essence's own window (from here or from Past Chaldea): its copies, each with limit breaks and a level.
   Kept apart from the roster, in spirit-origin-list:v1:ces = {c: {collection number: [[limit breaks, level, copies], …]}},
   strongest first; the JP Chaldea has its own (72-regions.js). Syncs as EXTRA_KEYS.ces, goes into backups as settings.ces.
   For other pages: cesOf(no) is the copies, cesBest(no) the strongest one with its HP and ATK at that level (null = not
   owned), ceStatsAt(c, lv) any level. Where the rest of the page uses them: 95-my-ces.js.
   Left out: the EXP cards. Bond, Valentine and commemorative ones have one effect and the same HP and ATK at any level,
   so they only count copies (stored as fully limit broken). */
const CES_KEY = "spirit-origin-list:v1:ces", CES_VIEW = "spirit-origin-list:v1:cesview", CES_MAX = 999;
// the level cap after 0 to 4 limit breaks, by stars (mstSvtLimit in the game's data)
const CE_CAP = {1: [10, 20, 30, 40, 50], 2: [15, 25, 35, 45, 55], 3: [20, 30, 40, 50, 60], 4: [20, 35, 50, 65, 80], 5: [20, 40, 60, 80, 100]};
const ceCap = (c, lb) => (CE_CAP[c.r] || CE_CAP[5])[clamp(lb, 0, 4)];
// (c.mine: a copy of yours from 95-my-ces.js, whose numbers are its own level's)
const ceFlat = (c) => { if (c.mine) c = CE_BY_NO.get(c.no); return !c.x && c.hp[0] === c.hp[1] && c.atk[0] === c.atk[1]; };
const ceIsExp = (c) => c.f === "X" || (c.f === "R" && !c.hp[1] && !c.atk[1]);
const CES_ALL = ATLAS_C.filter((c) => !ceIsExp(c));
// HP and ATK at a level: base + floor((max − base) × curve ÷ 1000), and a Craft Essence's curve is a straight line
// (checked against every one in NA's and JP's data)
function ceStatsAt(c, lv) {
  const k = Math.floor(1000 * (clamp(lv, 1, ceCap(c, 4)) - 1) / (ceCap(c, 4) - 1)), at = (v) => v[0] + Math.floor((v[1] - v[0]) * k / 1000);
  return {hp: at(c.hp), atk: at(c.atk)};
}

/* ---------- what's kept ---------- */
// copies that are alike are one entry, strongest first. A number this page's data doesn't have yet is kept as it is.
function cesClean(no, list) {
  const c = CE_BY_NO.get(Number(no)), m = new Map();
  (Array.isArray(list) ? list : []).forEach((g) => {
    if (!Array.isArray(g)) return;
    let lb = clamp(Math.round(num(g[0]) || 0), 0, 4), lv = Math.max(1, Math.round(num(g[1]) || 1));
    const n = clamp(Math.round(num(g[2]) || 0), 0, CES_MAX); if (!n) return;
    if (c && ceFlat(c)) lb = 4;
    lv = c ? (ceFlat(c) ? ceCap(c, 4) : Math.min(lv, ceCap(c, lb))) : Math.min(lv, 100);
    const k = lb + ":" + lv, was = m.get(k); if (was) was[2] = Math.min(CES_MAX, was[2] + n); else m.set(k, [lb, lv, n]);
  });
  return [...m.values()].sort((a, b) => b[0] - a[0] || b[1] - a[1]);
}
function cesParse(raw) {
  const out = {c: {}};
  try { const v = JSON.parse(raw || "{}"), c = v && v.c; if (c && typeof c === "object" && !Array.isArray(c)) Object.keys(c).forEach((no) => { if (!/^\d{1,5}$/.test(no)) return; const g = cesClean(no, c[no]); if (g.length) out.c[no] = g; }); } catch (e) {}
  return out;
}
// (read again whenever it changed: another tab, or sync bringing it from another device)
let cesRaw = null, cesObj = {c: {}};
function cesState() { const r = lsGet(CES_KEY); if (r !== cesRaw) { cesRaw = r; cesObj = cesParse(r); } return cesObj; }
function cesSave() {
  const r = JSON.stringify(cesObj);
  try { localStorage.setItem(CES_KEY, r); cesRaw = r; return true; } catch (e) { cesRaw = null; toast("This browser couldn't save that: its storage is full or off."); return false; }
}
EXTRA_KEYS.ces = CES_KEY; EXTRA_BY_KEY.set(CES_KEY, "ces");
// two collections into one (combining a browser with an account, 42-sync.js): everything from both, and where both have
// the same Craft Essence, the account's copies
EXTRA_MERGE.ces = (mine, theirs) => JSON.stringify({c: Object.assign({}, cesParse(mine).c, cesParse(theirs).c)});
const cesOf = (no) => (cesState().c[no] || []).map((g) => g.slice());
const cesCount = (no) => (cesState().c[no] || []).reduce((t, g) => t + g[2], 0);
function cesBest(no) {
  const g = (cesState().c[no] || [])[0], c = CE_BY_NO.get(Number(no)); if (!g || !c) return null;
  return Object.assign({lb: g[0], lv: g[1], mlb: g[0] === 4}, ceStatsAt(c, g[1]));
}
function cesPut(no, list) { const st = cesState(), g = cesClean(no, list); if (g.length) st.c[no] = g; else delete st.c[no]; return cesSave(); }
// what a new copy is, from the choice on the page: fresh from a summon, or finished
const cesFresh = (c) => CSV.fresh === "max" ? [4, ceCap(c, 4), 1] : [0, 1, 1];
// Undo puts back just the ones it changed
function cesUndo(before, msg) { toastAction(msg, "Undo", () => { const st = cesState(); Object.keys(before).forEach((no) => { if (before[no].length) st.c[no] = before[no]; else delete st.c[no]; }); cesSave(); cesAfter(); }); }

/* ---------- a Craft Essence in a few words ---------- */
const cesPips = (lb) => `<i class="ces-pips" aria-hidden="true">${[1, 2, 3, 4].map((i) => `<b${i <= lb ? ` class="on"` : ""}></b>`).join("")}</i>`;
const cesLb = (lb) => lb === 4 ? "max limit break" : lb ? plural(lb, "limit break") : "no limit breaks";
function cesWords(c) { const n = cesCount(c.no), b = cesBest(c.no); return !b ? "not in your collection" : plural(n, "copy", "copies") + (ceFlat(c) ? "" : ", best: " + cesLb(b.lb) + ", level " + b.lv); }
// the tag on its card in Past Chaldea (14-past-chaldea.js)
function cesTagHTML(c) { if (S.readOnly || ceIsExp(c)) return ""; const b = cesBest(c.no); return b ? `<i class="pc-tag">${b.mlb && !ceFlat(c) ? "MLB" : "Yours"}</i>` : ""; }

/* ---------- the page ---------- */
const CES_SHOW = [["", "All"], ["own", "Yours"], ["miss", "Missing"], ["low", "Not max limit break"]];
const CES_SORT = [["r", "Rarest first"], ["new", "Newest first"], ["no", "Collection order"], ["n", "Name"], ["cnt", "Most copies"], ["lv", "Highest level"]];
const CES_KINDS = ["N", "E", "R", "M", "C", "B", "V", "U"].filter((k) => CES_ALL.some((c) => c.f === k));
const CSV = Object.assign({q: "", k: "", r: 0, show: "", sort: "r", fresh: "new", limit: 180, was: false},
  (() => { try { const v = JSON.parse(lsGet(CES_VIEW) || "{}") || {}; return {k: CES_KINDS.includes(v.k) ? v.k : "", r: [1, 2, 3, 4, 5].includes(v.r) ? v.r : 0, show: CES_SHOW.some((x) => x[0] === v.show) ? v.show : "", sort: CES_SORT.some((x) => x[0] === v.sort) ? v.sort : "r", fresh: v.fresh === "max" ? "max" : "new"}; } catch (e) { return {}; } })());
const cesvSave = () => lsSet(CES_VIEW, JSON.stringify({k: CSV.k, r: CSV.r, show: CSV.show, sort: CSV.sort, fresh: CSV.fresh}));
const cesOwner = (c) => { const a = c.b && ATLAS_BY_NO.get(c.b); return a ? a.n : ""; };
function cesList() {
  const q = nname(CSV.q), st = cesState().c, top = (c) => st[c.no] ? st[c.no][0] : [0, 0];
  return CES_ALL.filter((c) => (!CSV.k || c.f === CSV.k) && (!CSV.r || c.r === CSV.r)
    && (!CSV.show || (CSV.show === "own" ? !!st[c.no] : CSV.show === "miss" ? !st[c.no] : !!st[c.no] && !ceFlat(c) && top(c)[0] < 4))
    && (!q || String(c.no) === q || nname([c.n, cesOwner(c)].concat(c.e, c.x || []).join(" ")).includes(q)))
    .sort({r: (a, b) => b.r - a.r || b.no - a.no, new: (a, b) => b.no - a.no, no: (a, b) => a.no - b.no, n: (a, b) => a.n.localeCompare(b.n),
      cnt: (a, b) => cesCount(b.no) - cesCount(a.no) || b.r - a.r || b.no - a.no, lv: (a, b) => top(b)[1] - top(a)[1] || b.r - a.r || b.no - a.no}[CSV.sort]);
}
// under the picture: how good your best one is, and − n +
function cesBitHTML(c) {
  const n = cesCount(c.no), b = cesBest(c.no);
  return `<p class="ces-best">${b ? (ceFlat(c) ? "Yours" : cesPips(b.lb) + `<span>Lv ${b.lv}</span>`) : `<span class="no">No. ${c.no}</span>`}</p>
    <div class="ces-step">${n ? `<button type="button" data-ces-sub="${c.no}" aria-label="One ${esc(c.n)} less">−</button><b>${n}</b>` : ""}<button type="button" data-ces-add="${c.no}" aria-label="Add a copy of ${esc(c.n)}">+</button></div>`;
}
const cesLabel = (c) => c.n + ", " + c.r + " star Craft Essence, " + cesWords(c);
function cesTileHTML(c) {
  return `<li class="ces-t${cesCount(c.no) ? " own" : ""}" data-ces-no="${c.no}"><button type="button" class="pc-card is-ce r${c.r}" data-action="ce-open" data-no="${c.no}" aria-label="${esc(cesLabel(c))}">
    <span class="pc-face"><img src="${esc(ceFace(c))}" alt="" loading="lazy" decoding="async"><span class="pc-st">${stars(c.r)}</span></span><span class="pc-n">${esc(c.n)}</span></button>
    <div class="ces-bit">${cesBitHTML(c)}</div></li>`;
}
// servants of yours at Bond 10 whose Bond Craft Essence isn't here
function cesBondMissing() {
  const st = cesState().c, by = new Map(ATLAS_C.filter((c) => c.f === "B" && c.b).map((c) => [c.b, c]));
  return [...new Set(S.servants.filter((s) => !s.wish && (num(s.bond) || 0) >= 10).map((s) => { const a = atlasOf(s); return a && by.get(a.no); }).filter((c) => c && !st[c.no]))];
}
function cesHeadHTML() {
  const st = cesState().c, have = CES_ALL.filter((c) => st[c.no]), copies = have.reduce((t, c) => t + cesCount(c.no), 0), mlb = have.filter((c) => !ceFlat(c) && st[c.no][0][0] === 4).length;
  const bond = cesBondMissing(), pct = (a, b) => b ? Math.round(a / b * 1000) / 10 : 0;
  const kind = (k) => { const all = k ? CES_ALL.filter((c) => c.f === k) : CES_ALL, n = all.filter((c) => st[c.no]).length;
    return `<button type="button" class="ces-kind" data-ces-k="${k}" aria-pressed="${CSV.k === k}"><b>${k ? esc(CE_TYPE[k]) : "All kinds"}</b><span>${fmt(n)} / ${fmt(all.length)}</span><i style="--p:${pct(n, all.length)}%" aria-hidden="true"></i></button>`; };
  return `<p class="ces-lead">${have.length ? `You have <b>${fmt(have.length)}</b> of ${RGN}'s ${fmt(CES_ALL.length)} Craft Essences: ${plural(copies, "copy", "copies")}, ${fmt(mlb)} at max limit break.` : `Which of ${RGN}'s ${fmt(CES_ALL.length)} Craft Essences do you have? Press <b>+</b> under one for each copy.`} Press a picture to set its limit breaks and level. EXP cards aren't listed.</p>
    ${bond.length ? `<p class="ces-bond"><span>${bond.length === 1 ? `Your ${esc(cesOwner(bond[0]))} is` : `${bond.length} of your servants are`} at Bond 10 or higher, so you should have ${bond.length === 1 ? "their Bond Craft Essence" : "their Bond Craft Essences"} too.</span> <button type="button" class="btn sm" data-ces-bond>Add ${bond.length === 1 ? "it" : "all " + bond.length}</button></p>` : ""}
    <div class="ces-kinds" role="group" aria-label="Kind">${[""].concat(CES_KINDS).map(kind).join("")}</div>`;
}
function cesGridHTML() {
  const all = cesList(), list = all.slice(0, CSV.limit), st = cesState().c, miss = all.filter((c) => !st[c.no]).length, narrow = !!(CSV.q.trim() || CSV.k || CSV.r);
  return `<div class="ces-count"><p class="pc-count" aria-live="polite">${fmt(all.length)} Craft Essence${all.length === 1 ? "" : "s"}</p>${narrow && miss > 1 ? `<button type="button" class="btn ghost sm" data-ces-all>I have all of these</button>` : ""}</div>
    ${list.length ? `<ul class="pc-grid ces-grid">${list.map(cesTileHTML).join("")}</ul>` : `<p class="tr-none">${CSV.show === "own" && !Object.keys(st).length ? "Nothing here yet. Pick All and press + under the ones you have." : "No Craft Essence matches."}</p>`}
    ${all.length > list.length ? `<div class="pc-more"><button type="button" class="btn" data-ces-more>Show ${Math.min(180, all.length - list.length)} more</button></div>` : ""}`;
}
function cesPageHTML() {
  if (S.readOnly) return `<section class="d-sec"><p class="ces-lead">${VIEWING() ? "Craft Essences aren't part of a shared roster. Go back to yours to see your own." : "Your Craft Essences can't be changed right now."}</p></section>`;
  const sel = (k, name, pairs, cur) => `<select data-ces-f="${k}" aria-label="${name}">${opt2(pairs, cur)}</select>`;
  return `<section class="d-sec ces-head">${cesHeadHTML()}</section>
    <div class="toolbar pc-tools ces-tools"><input class="grow" type="search" data-ces-q value="${esc(CSV.q)}" placeholder="Search names, effects or a bond servant" aria-label="Search Craft Essences" autocomplete="off">
      <div class="seg" role="group" aria-label="Show">${CES_SHOW.map((x) => `<button type="button" data-ces-show="${x[0]}" aria-pressed="${CSV.show === x[0]}">${x[1]}</button>`).join("")}</div>
      ${sel("r", "Rarity", [[0, "All rarities"], [5, "★5"], [4, "★4"], [3, "★3"], [2, "★2"], [1, "★1"]], CSV.r)}${sel("sort", "Sort", CES_SORT, CSV.sort)}
      <label class="ces-new">+ adds a copy ${sel("fresh", "What a new copy is", [["new", "at Lv 1, no limit breaks"], ["max", "at max limit break and level"]], CSV.fresh)}</label></div>
    <div class="ces-results">${cesGridHTML()}</div>`;
}
const cesBox = () => document.getElementById("ces");
function cesRender() {
  const box = cesBox(); if (!box) return;
  const a = document.activeElement, f = a && box.contains(a) ? (a.matches("[data-ces-q]") ? "[data-ces-q]" : a.dataset.cesF ? `[data-ces-f="${a.dataset.cesF}"]` : a.dataset.cesShow != null ? `[data-ces-show="${a.dataset.cesShow}"]` : a.dataset.cesK != null ? `[data-ces-k="${a.dataset.cesK}"]` : "") : "";
  const pos = f === "[data-ces-q]" ? [a.selectionStart, a.selectionEnd] : null;
  const back = !pcDlg.hidden && pcBack && box.contains(pcBack) ? pcBack.dataset.no : "";
  box.innerHTML = cesPageHTML();
  if (back) pcBack = box.querySelector(`[data-ces-no="${back}"] .pc-card`); // (its window is open: closing it goes back to the new tile)
  const el = f && box.querySelector(f); if (el) { el.focus({preventScroll: true}); if (pos) try { el.setSelectionRange(pos[0], pos[1]); } catch (e) {} }
}
const cesResults = () => { const r = document.querySelector("#ces .ces-results"); if (r) r.innerHTML = cesGridHTML(); };
// one changed: its tile and the counts follow. The list isn't drawn again, so nothing moves while you're filling it in.
function cesPatch(no) {
  const c = CE_BY_NO.get(Number(no)), head = document.querySelector("#ces .ces-head"); if (!c) return;
  if (head) head.innerHTML = cesHeadHTML();
  const t = document.querySelector(`#ces [data-ces-no="${c.no}"]`); if (!t) return;
  const a = document.activeElement, had = t.contains(a) && a.closest(".ces-step") ? (a.dataset.cesSub ? "sub" : "add") : "";
  t.classList.toggle("own", !!cesCount(c.no)); t.querySelector(".pc-card").setAttribute("aria-label", cesLabel(c)); t.querySelector(".ces-bit").innerHTML = cesBitHTML(c);
  if (had) (t.querySelector(`[data-ces-${had}]`) || t.querySelector("[data-ces-add]")).focus({preventScroll: true});
}
// more than one changed, or something from elsewhere did
function cesAfter() {
  ceMineRedraw();
  if (S.tab === "ces") cesRender();
  if (S.tab === "past" && PC.view === "ces") pcResults();
  cesPaintMine();
}
function cesAddMany(list, msg) {
  const before = {}, st = cesState(); list.forEach((c) => { before[c.no] = []; st.c[c.no] = cesClean(c.no, [cesFresh(c)]); });
  if (cesSave()) cesUndo(before, msg);
  cesAfter();
}

/* ---------- your copies, on a Craft Essence's own window ---------- */
const CESW = {no: 0, all: false};
function cesMineHTML(c) {
  const list = cesOf(c.no), n = cesCount(c.no), flat = ceFlat(c), title = `<h3>In your Chaldea <small>${n ? plural(n, "copy", "copies") : "none yet"}</small></h3>`;
  const add = `<button type="button" class="btn sm" data-cesw="add">${n ? "Add a copy" : "I have this one"}</button>`;
  if (flat) return title + `<div class="cesw-foot">${n ? `<button type="button" class="btn ghost sm" data-cesw="sub" data-i="0">Remove a copy</button>` : ""}${add}</div>`;
  const rows = list.map((g, i) => {
    const at = ceStatsAt(c, g[1]), cap = ceCap(c, g[0]), many = g[2] > 1, name = "Copy " + (i + 1);
    return `<li data-i="${i}" role="group" aria-label="${esc(cesLb(g[0]) + ", level " + g[1] + ", " + plural(g[2], "copy", "copies"))}">
      <div class="cesw-lb" role="group" aria-label="Limit breaks">${[0, 1, 2, 3, 4].map((v) => `<button type="button" data-cesw="lb" data-v="${v}" aria-pressed="${g[0] === v}" title="${esc(cesLb(v))}, up to Lv ${ceCap(c, v)}">${v === 4 ? "MLB" : v}</button>`).join("")}</div>
      <label class="cesw-lv">Lv <input type="number" inputmode="numeric" min="1" max="${cap}" value="${g[1]}" data-cesw-lv aria-label="Level, up to ${cap}"> / ${cap}</label>${g[1] < cap ? `<button type="button" class="btn ghost sm" data-cesw="max">Max</button>` : ""}
      <span class="cesw-n"><button type="button" data-cesw="sub" aria-label="One less like this">−</button><b>×${g[2]}</b><button type="button" data-cesw="more" aria-label="One more like this">+</button></span>
      <p class="cesw-at">${[at.hp ? "HP " + fmt(at.hp) : "", at.atk ? "ATK " + fmt(at.atk) : ""].filter(Boolean).join(" · ") || "No stats"}${g[0] < 4 && (many || i < list.length - 1) ? ` · <button type="button" class="linkish" data-cesw="burn">Limit break it with another copy</button>` : ""}</p></li>`;
  }).join("");
  return title + (rows ? `<ul class="cesw-list">${rows}</ul>` : "") + `<div class="cesw-foot">${add}${list.some((g) => g[2] > 1) ? `<label><input type="checkbox" data-cesw-all${CESW.all ? " checked" : ""}> Change all copies in a row together</label>` : ""}</div>`;
}
function cesPaintMine(at) {
  if (!pcOpen || !pcOpen.ce || S.readOnly) return;
  const c = CE_BY_NO.get(pcOpen.no), sec = pcDlg.querySelector(".cesw"); if (!c || !sec) return;
  sec.innerHTML = cesMineHTML(c);
  if (at) { const li = sec.querySelectorAll(".cesw-list li")[at.i], el = (li && li.querySelector(at.sel)) || sec.querySelector('[data-cesw="add"]'); if (el) el.focus({preventScroll: true}); }
}
const pcRenderDetail94 = pcRenderDetail;
pcRenderDetail = function () {
  const r = pcRenderDetail94.apply(this, arguments);
  const c = pcOpen && pcOpen.ce && !S.readOnly ? CE_BY_NO.get(pcOpen.no) : null, at = c && !ceIsExp(c) ? pcDlg.querySelector(".pcd-info .ce-eff") : null;
  if (at) { if (CESW.no !== c.no) { CESW.no = c.no; CESW.all = false; } at.insertAdjacentHTML("beforebegin", `<section class="cesw" aria-label="In your Chaldea">${cesMineHTML(c)}</section>`); }
  return r;
};
// group i becomes `to` ([limit breaks, level]): one copy of it, or all of them when that's ticked
function cesChange(list, i, to) {
  const g = list[i], n = CESW.all ? g[2] : 1;
  g[2] -= n; list.push([to[0], to[1], n]);
  return list;
}
function cesCommit(c, list, sel, like) {
  cesPut(c.no, list); cesPatch(c.no); if (S.tab === "past" && PC.view === "ces") pcResults();
  const i = like ? cesOf(c.no).findIndex((g) => g[0] === like[0] && g[1] === like[1]) : 0;
  cesPaintMine({i: Math.max(0, i), sel: sel});
}
function cesSub(c, list, i) {
  const before = {[c.no]: cesOf(c.no)}, g = list[i]; if (!g) return list;
  g[2]--;
  if (!ceFlat(c) && (g[0] || g[1] > 1)) cesUndo(before, "One " + c.n + " less (" + cesLb(g[0]) + ", Lv " + g[1] + ").");
  return list;
}

/* ---------- wiring ---------- */
document.addEventListener("click", (e) => {
  const t = e.target.closest && e.target.closest("#ces button, .cesw button"); if (!t || S.readOnly) return;
  const d = t.dataset;
  if (d.cesAdd || d.cesSub) {
    const c = CE_BY_NO.get(Number(d.cesAdd || d.cesSub)), list = cesOf(c.no);
    if (d.cesAdd) { if (cesCount(c.no) >= CES_MAX) return; list.push(cesFresh(c)); } else cesSub(c, list, list.length - 1); // (the weakest one goes)
    cesPut(c.no, list); cesPatch(c.no); return;
  }
  if (d.cesK != null) { CSV.k = d.cesK; CSV.limit = 180; cesvSave(); cesRender(); return; }
  if (d.cesShow != null) { CSV.show = d.cesShow; CSV.limit = 180; cesvSave(); cesRender(); return; }
  if (d.cesMore != null) { CSV.limit += 180; cesResults(); return; }
  if (d.cesBond != null) { const l = cesBondMissing(); cesAddMany(l, plural(l.length, "Bond Craft Essence") + " added."); return; }
  if (d.cesAll != null) { const st = cesState().c, l = cesList().filter((c) => !st[c.no]); cesAddMany(l, plural(l.length, "Craft Essence") + " added, one copy each."); return; }
  if (!d.cesw || !pcOpen || !pcOpen.ce) return;
  const c = CE_BY_NO.get(pcOpen.no), li = t.closest("[data-i]"), i = li ? Number(li.dataset.i) : 0, list = cesOf(c.no), g = list[i];
  if (d.cesw === "add") { if (cesCount(c.no) < CES_MAX) { const f = cesFresh(c); list.push(f); cesCommit(c, list, '[data-cesw="more"]', f); } return; }
  if (!g) return;
  if (d.cesw === "more") { g[2]++; cesCommit(c, list, '[data-cesw="more"]', g); return; }
  if (d.cesw === "sub") { cesSub(c, list, i); cesCommit(c, list, '[data-cesw="sub"]', g); return; }
  if (d.cesw === "lb") { const lb = Number(d.v), to = [lb, Math.min(g[1], ceCap(c, lb))]; if (lb !== g[0]) cesCommit(c, cesChange(list, i, to), `[data-cesw="lb"][data-v="${lb}"]`, to); return; }
  if (d.cesw === "max") { const to = [g[0], ceCap(c, g[0])]; cesCommit(c, cesChange(list, i, to), "[data-cesw-lv]", to); return; }
  if (d.cesw === "burn") {
    // the weakest other copy goes into this one, with the limit breaks it had (never a better one: then there's no button)
    const before = {[c.no]: cesOf(c.no)}; g[2]--;
    const rest = list.filter((x) => x[2] > 0), o = rest[rest.length - 1]; if (!o) return;
    o[2]--; const to = [Math.min(4, g[0] + 1 + o[0]), g[1]]; rest.push([to[0], to[1], 1]);
    cesCommit(c, rest, '[data-cesw="more"]', to); cesUndo(before, c.n + ": " + cesLb(to[0]) + ", one copy used.");
  }
});
let cesQT = 0;
document.addEventListener("input", (e) => {
  const t = e.target; if (!t || !t.matches || !t.matches("#ces [data-ces-q]")) return;
  CSV.q = t.value.slice(0, 80); CSV.limit = 180; clearTimeout(cesQT); cesQT = setTimeout(cesResults, 120);
});
document.addEventListener("change", (e) => {
  const t = e.target; if (!t || !t.matches) return;
  if (t.matches("#ces [data-ces-f]")) { const k = t.dataset.cesF; CSV[k] = k === "r" ? Number(t.value) : t.value; CSV.limit = 180; cesvSave(); if (k !== "fresh") cesResults(); return; }
  if (t.matches(".cesw [data-cesw-all]")) { CESW.all = t.checked; return; }
  if (t.matches(".cesw [data-cesw-lv]") && pcOpen && pcOpen.ce) {
    const c = CE_BY_NO.get(pcOpen.no), i = Number(t.closest("[data-i]").dataset.i), list = cesOf(c.no), g = list[i]; if (!g) return;
    const lv = clamp(Math.round(num(t.value) || g[1]), 1, ceCap(c, g[0])), to = [g[0], lv];
    if (lv === g[1]) { t.value = lv; return; }
    // (drawn again a moment later, so the button or field you went to next still gets your press)
    const go = () => cesCommit(c, cesChange(list, i, to), "[data-cesw-lv]", to);
    if (document.activeElement === t) go(); else { cesPut(c.no, cesChange(list, i, to)); cesPatch(c.no); setTimeout(() => { const a = document.activeElement; if (!(a && a.matches && a.matches("[data-cesw-lv]"))) cesPaintMine(); }, 0); }
  }
});
document.addEventListener("keydown", (e) => { const t = e.target; if (e.key === "Enter" && t && t.matches && t.matches(".cesw [data-cesw-lv]")) { e.preventDefault(); t.dispatchEvent(new Event("change", {bubbles: true})); } });

/* ---------- in the menu, after Servants ---------- */
TABS.push("ces");
UI_IC.ces = '<rect x="4" y="5.5" width="11" height="15" rx="2"/><path d="M8 5.5V5a2 2 0 0 1 2.3-2l7.9 1.3A2 2 0 0 1 19.8 6.6l-1.9 10.5a2 2 0 0 1-2 1.6"/><path d="M9.5 9.5l2.3 3.5-2.3 3.5L7.2 13z"/>';
(function () {
  const nav = document.querySelector("nav.tabs"), sv = document.getElementById("tab-servants"), b = document.createElement("button");
  b.className = "tab"; b.setAttribute("role", "tab"); b.id = "tab-ces"; b.dataset.action = "tab"; b.dataset.tab = "ces"; b.setAttribute("aria-selected", "false");
  b.innerHTML = `<i class="tab-ic">${uiIcon("ces")}</i><span class="tab-t">Craft Essences</span>`; b.title = "Craft Essences";
  if (sv && sv.parentNode) sv.after(b); else if (nav) nav.appendChild(b);
  const sec = document.createElement("section");
  sec.id = "view-ces"; sec.setAttribute("aria-labelledby", "tab-ces"); sec.hidden = true; sec.innerHTML = `<div id="ces" class="ces"></div>`;
  const after = document.getElementById("view-servants"); if (after) after.after(sec); else document.querySelector(".shell").appendChild(sec);
  if ((location.hash || "").slice(1) === "ces") S.tab = "ces";
  const i = FOOT_TABS.findIndex((x) => x[0] === "servants"); FOOT_TABS.splice(i + 1, 0, ["ces", "Craft Essences"]);
  try { foot.innerHTML = footHTML(); renderFoot(); } catch (e) {}
})();
MT_TIPS.ces = "All the Craft Essences you own, Senpai. Add your copies here, with their limit breaks and levels.";
const renderAll94 = renderAll;
renderAll = function () { const r = renderAll94.apply(this, arguments); if (S.tab === "ces") cesRender(); return r; };
const renderChrome94 = renderChrome;
// (drawn when you come to it, and put away when you leave: it's a lot of pictures)
renderChrome = function () {
  const r = renderChrome94.apply(this, arguments), on = S.tab === "ces", b = cesBox();
  if (b && on && (!CSV.was || !b.childElementCount)) cesRender(); else if (b && !on && CSV.was) b.innerHTML = "";
  CSV.was = on; return r;
};
// sync brought another device's collection
const syncApply94 = syncApply;
syncApply = function (d) { const r = syncApply94.apply(this, arguments); if (r === "extras" && d.id === "ces") setTimeout(cesAfter, 0); return r; };
// for the tests, and for a look from the console
window.__fgiCes = {get: () => cesState().c, best: cesBest, at: (no, lv) => ceStatsAt(CE_BY_NO.get(no), lv), all: () => CES_ALL.map((c) => c.no), flat: (no) => ceFlat(CE_BY_NO.get(no)), merge: (a, b) => EXTRA_MERGE.ces(a, b)};
