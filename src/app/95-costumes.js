/* ================= your costumes =================
   The road to 1.0, item 14 (Noyr said yes to the whole list on 2 Jan 2027): "Your Command Codes and costumes. Tick what you
   own and see what's missing." The Command Codes are in 64-command-codes.js; this is the costumes:
   - a page, Costumes: every one the region has, with a tick on its picture, and how far along you are in all and for the
     servants you have;
   - the same ticks on a servant's own page, under their Command Codes.
   The pictures of a servant's costumes come with the servant (all of them), so those never said which ones you have.
   Kept apart from the roster in spirit-origin-list:v1:costumes = {o: [costume ids]}, the game's own ids (cosIdOf,
   38-servant-icons.js); the JP Chaldea has its own. Syncs as EXTRA_KEYS.costumes, goes into backups as settings.costumes.
   For other pages: cstHas(id). */
const CST_KEY = "spirit-origin-list:v1:costumes", CST_VIEW = "spirit-origin-list:v1:costumeview";
// {id, a: the servant's record, i: which of theirs, n: its name, kind: "" or what sort of smaller dress it is}
const CST_ALL = ATLAS_S.flatMap((a) => (a.cs || []).map((p, i) => {
  const full = (a.csn || [])[i] || "Costume " + (i + 1), m = /^(Simple Spiritron Dress|Glasses Spiritron Dress|簡易霊衣)\s*[:：]\s*(.+)$/.exec(full);
  return {id: cosIdOf(p), a: a, i: i, full: full, n: m ? m[2] : full, kind: m ? (m[1] === "簡易霊衣" ? "Simple Spiritron Dress" : m[1]) : ""};
})).filter((c) => c.id);
const CST_BY = new Map(CST_ALL.map((c) => [c.id, c]));

/* ---------- what's kept ---------- */
// (an id this page's data doesn't have yet is kept as it is)
const cstClean = (l) => [...new Set((Array.isArray(l) ? l : []).map(Number).filter((n) => Number.isInteger(n) && n > 0 && n < 1e9))].sort((a, b) => a - b);
const cstParse = (raw) => { try { return cstClean((JSON.parse(raw || "{}") || {}).o); } catch (e) { return []; } };
let cstRaw = null, cstSet = new Set();
function cstState() { const r = lsGet(CST_KEY); if (r !== cstRaw) { cstRaw = r; cstSet = new Set(cstParse(r)); } return cstSet; }
const cstAll = () => cstClean([...cstState()]), cstHas = (id) => cstState().has(id);
function cstPut(l) {
  try { localStorage.setItem(CST_KEY, JSON.stringify({o: cstClean(l)})); } catch (e) { toast("This browser couldn't save that: its storage is full or off."); }
  cstRaw = null;
}
EXTRA_KEYS.costumes = CST_KEY; EXTRA_BY_KEY.set(CST_KEY, "costumes");
EXTRA_MERGE.costumes = (mine, theirs) => JSON.stringify({o: cstClean(cstParse(mine).concat(cstParse(theirs)))});

/* ---------- a costume ---------- */
const CST_TICK = '<i class="cst-tick" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M5.5 12.5l4.2 4.2 8.8-9.4"/></svg></i>';
const cstLang = (t) => /[\u3040-\u30ff\u4e00-\u9fff]/.test(t) ? ' lang="ja"' : "";
// link: on the page its name opens it in Past Chaldea; on a servant's own page it's only a name
function cstTileHTML(c, link) {
  const on = cstHas(c.id), name = `<b${cstLang(c.n)}>${esc(c.n)}</b>${c.kind ? `<small>${c.kind}</small>` : ""}`;
  return `<li class="cst-t${on ? " own" : ""}" data-cst="${c.id}"><button type="button" class="cst-pic" data-cst-tick="${c.id}" aria-pressed="${on}" aria-label="${esc("I have " + c.full + (link ? ", " + c.a.n : ""))}">
      <img src="${esc(aimg(`NarrowFigure/${c.id}/${c.id}@0.png`))}" data-alt="${esc(aimg(`Faces/f_${c.id}0.png`))}" alt="" loading="lazy" decoding="async" width="148" height="375">${CST_TICK}</button>
    ${link ? `<button type="button" class="cst-n" data-cst-open="${c.id}" title="${esc(c.full)}: see it in Past Chaldea">${name}<small class="cst-who">${esc(c.a.n)}</small></button>` : `<p class="cst-n">${name}</p>`}</li>`;
}

/* ---------- the page ---------- */
const CST_SHOW = [["", "All"], ["own", "Yours"], ["miss", "Missing"]];
const CST_SORT = [["no", "Collection order"], ["new", "Newest servants first"], ["r", "Rarest first"], ["n", "Servant name"]];
const CSTV = Object.assign({q: "", who: "", show: "", sort: "no", was: false},
  (() => { try { const v = JSON.parse(lsGet(CST_VIEW) || "{}") || {}; return {who: v.who === "mine" ? "mine" : "", show: CST_SHOW.some((x) => x[0] === v.show) ? v.show : "", sort: CST_SORT.some((x) => x[0] === v.sort) ? v.sort : "no"}; } catch (e) { return {}; } })());
const cstvSave = () => lsSet(CST_VIEW, JSON.stringify({who: CSTV.who, show: CSTV.show, sort: CSTV.sort}));
const cstMine = () => new Set(S.servants.filter((s) => !s.wish).map((s) => { const a = atlasOf(s); return a && a.no; }).filter(Boolean));
function cstList() {
  const q = nname(CSTV.q), mine = CSTV.who ? cstMine() : null;
  return CST_ALL.filter((c) => (!mine || mine.has(c.a.no)) && (!CSTV.show || cstHas(c.id) === (CSTV.show === "own")) && (!q || nname(c.full + " " + c.a.n).includes(q) || (q === "glasses" && c.kind.startsWith("Glasses"))))
    .sort({no: (x, y) => x.a.no - y.a.no || x.i - y.i, new: (x, y) => y.a.no - x.a.no || x.i - y.i, r: (x, y) => y.a.r - x.a.r || x.a.no - y.a.no || x.i - y.i, n: (x, y) => x.a.n.localeCompare(y.a.n) || x.a.no - y.a.no || x.i - y.i}[CSTV.sort]);
}
function cstHeadHTML() {
  const have = CST_ALL.filter((c) => cstHas(c.id)).length, mine = cstMine(), my = CST_ALL.filter((c) => mine.has(c.a.no)), got = my.filter((c) => cstHas(c.id)).length, left = my.length - got;
  const tile = (k, t, n, of) => `<button type="button" class="ces-kind" data-cst-who="${k}" aria-pressed="${CSTV.who === k}"><b>${t}</b><span>${n} / ${of}</span><i style="--p:${of ? Math.round(n / of * 1000) / 10 : 0}%" aria-hidden="true"></i></button>`;
  return `<p class="ces-lead">${have ? `You have <b>${have}</b> of ${RGN}'s ${CST_ALL.length} costumes.${my.length ? left ? ` The servants you have are missing ${left}.` : " The servants you have are missing none." : ""}` : `Which of ${RGN}'s ${CST_ALL.length} costumes do you have?`} Press a picture to tick it, and a name to see it in Past Chaldea.</p>
    <div class="ces-kinds cst-whos" role="group" aria-label="Whose">${tile("", "Every servant", have, CST_ALL.length)}${tile("mine", "Servants you have", got, my.length)}</div>`;
}
function cstGridHTML() {
  const list = cstList(), miss = list.filter((c) => !cstHas(c.id)).length, plain = !CSTV.q.trim();
  return `<div class="ces-count"><p class="pc-count" aria-live="polite">${plural(list.length, "costume")}</p>${(!plain || CSTV.who) && miss > 1 ? `<button type="button" class="btn ghost sm" data-cst-all>I have all of these</button>` : ""}</div>
    ${list.length ? `<ul class="cst-grid${cstState().size ? " counted" : ""}">${list.map((c) => cstTileHTML(c, true)).join("")}</ul>` : `<p class="tr-none">${plain && CSTV.show === "own" ? "Nothing here yet. Pick All and press the ones you have." : plain && CSTV.show === "miss" ? "Nothing's missing here." : plain ? "None of the servants you have has a costume." : "No costume matches."}</p>`}`;
}
function cstPageHTML() {
  if (S.readOnly) return `<section class="d-sec"><p class="ces-lead">${VIEWING() ? "Costumes aren't part of a shared roster. Go back to yours to see your own." : "Your costumes can't be changed right now."}</p></section>`;
  return `<section class="d-sec cst-head">${cstHeadHTML()}</section>
    <div class="toolbar pc-tools ces-tools"><input class="grow" type="search" data-cst-q value="${esc(CSTV.q)}" placeholder="Search costumes or servants" aria-label="Search costumes" autocomplete="off">
      <div class="seg" role="group" aria-label="Show">${CST_SHOW.map((x) => `<button type="button" data-cst-show="${x[0]}" aria-pressed="${CSTV.show === x[0]}">${x[1]}</button>`).join("")}</div>
      <select data-cst-sort aria-label="Sort">${opt2(CST_SORT, CSTV.sort)}</select></div>
    <div class="cst-results">${cstGridHTML()}</div>`;
}
const cstBox = () => document.getElementById("costumes");
const cstResults = () => { const r = document.querySelector("#costumes .cst-results"); if (r) r.innerHTML = cstGridHTML(); };
function cstRender() {
  const box = cstBox(); if (!box) return;
  const a = document.activeElement, d = a && box.contains(a) ? a.dataset : {}, f = d.cstQ != null ? "[data-cst-q]" : d.cstSort != null ? "[data-cst-sort]" : d.cstShow != null ? `[data-cst-show="${d.cstShow}"]` : d.cstWho != null ? `[data-cst-who="${d.cstWho}"]` : "";
  const pos = d.cstQ != null ? [a.selectionStart, a.selectionEnd] : null, back = !pcDlg.hidden && pcBack && box.contains(pcBack) ? pcBack.dataset.cstOpen : "";
  box.innerHTML = cstPageHTML();
  if (back) pcBack = box.querySelector(`[data-cst-open="${back}"]`);
  const el = f && box.querySelector(f); if (el) { el.focus({preventScroll: true}); if (pos) try { el.setSelectionRange(pos[0], pos[1]); } catch (e) {} }
}

/* ---------- on a servant's page, under Command Codes ---------- */
const cstOf = (s) => { const a = s && atlasOf(s); return a ? CST_ALL.filter((c) => c.a.no === a.no) : []; };
const cstSecTitle = (l) => `Costumes <small>${l.filter((c) => cstHas(c.id)).length} of ${l.length} yours</small>`;
function cstSecHTML(s) {
  const l = cstOf(s); if (!l.length) return "";
  return `<section class="d-sec cst-sec" data-cst-for="${esc(s.id)}"><div class="sec-head"><h3>${cstSecTitle(l)}</h3><button type="button" class="btn ghost sm" data-action="tab" data-tab="costumes">All costumes</button></div>
    <ul class="cst-grid counted">${l.map((c) => cstTileHTML(c, false)).join("")}</ul></section>`;
}
const renderDossier95 = renderDossier;
renderDossier = function () {
  const r = renderDossier95.apply(this, arguments), d = document.getElementById("dossier"), at = d && !S.editing && !S.readOnly && !d.querySelector(".cst-sec") ? d.querySelector(".cc-sec") : null;
  const s = at && S.servants.find((v) => v.id === at.dataset.ccFor); if (s) at.insertAdjacentHTML("afterend", cstSecHTML(s));
  return r;
};

/* ---------- wiring ---------- */
// one ticked: its tiles and the counts follow. The list isn't drawn again, so nothing moves while you fill it in.
function cstPatch(id) {
  const on = cstHas(id), head = document.querySelector("#costumes .cst-head"), grid = document.querySelector("#costumes .cst-grid"), sec = document.querySelector("#dossier .cst-sec");
  document.querySelectorAll(`.cst-t[data-cst="${id}"]`).forEach((t) => { t.classList.toggle("own", on); t.querySelector(".cst-pic").setAttribute("aria-pressed", String(on)); });
  if (head) head.innerHTML = cstHeadHTML();
  if (grid) grid.classList.toggle("counted", cstState().size > 0);
  if (sec) sec.querySelector("h3").innerHTML = cstSecTitle(cstOf(S.servants.find((s) => s.id === sec.dataset.cstFor)));
}
// more than one changed, or something from elsewhere did
function cstAfter() {
  if (S.tab === "costumes") cstRender();
  const sec = document.querySelector("#dossier .cst-sec"), s = sec && S.servants.find((v) => v.id === sec.dataset.cstFor); if (s) sec.outerHTML = cstSecHTML(s);
}
document.addEventListener("click", (e) => {
  const t = e.target.closest && e.target.closest("#costumes button, .cst-sec button"); if (!t || S.readOnly) return;
  const d = t.dataset;
  if (d.cstTick) { const id = Number(d.cstTick); cstPut(cstHas(id) ? cstAll().filter((x) => x !== id) : cstAll().concat(id)); cstPatch(id); return; }
  if (d.cstOpen) { const c = CST_BY.get(Number(d.cstOpen)); pcShow(c.a.no); pcOpen.k = c.a.im.length + c.i; pcRenderDetail(); const x = pcDlg.querySelector(".pcd-x"); if (x) x.focus({preventScroll: true}); return; }
  if (d.cstWho != null) { CSTV.who = d.cstWho; cstvSave(); cstRender(); return; }
  if (d.cstShow != null) { CSTV.show = d.cstShow; cstvSave(); cstRender(); return; }
  if (d.cstAll != null) {
    const add = cstList().filter((c) => !cstHas(c.id)).map((c) => c.id); cstPut(cstAll().concat(add)); cstAfter();
    toastAction(plural(add.length, "costume") + " ticked.", "Undo", () => { cstPut(cstAll().filter((x) => !add.includes(x))); cstAfter(); });
  }
});
let cstQT = 0;
document.addEventListener("input", (e) => {
  const t = e.target; if (!t || !t.matches || !t.matches("#costumes [data-cst-q]")) return;
  CSTV.q = t.value.slice(0, 80); clearTimeout(cstQT); cstQT = setTimeout(cstResults, 120);
});
document.addEventListener("change", (e) => {
  const t = e.target; if (!t || !t.matches || !t.matches("#costumes [data-cst-sort]")) return;
  CSTV.sort = t.value; cstvSave(); cstResults();
});

/* ---------- in the menu, after Command Codes (98-menu-groups.js) ---------- */
TABS.push("costumes");
UI_IC.costumes = '<path d="M9 3.5 4.5 6 3 11l3.2 1.2V20.5h11.6v-8.3L21 11l-1.5-5L15 3.5a3 3 0 0 1-6 0z"/>';
(function () {
  const nav = document.querySelector("nav.tabs"), cc = document.getElementById("tab-codes"), b = document.createElement("button");
  b.className = "tab"; b.setAttribute("role", "tab"); b.id = "tab-costumes"; b.dataset.action = "tab"; b.dataset.tab = "costumes"; b.setAttribute("aria-selected", "false");
  b.innerHTML = `<i class="tab-ic">${uiIcon("costumes")}</i><span class="tab-t">Costumes</span>`; b.title = "Costumes";
  if (cc && cc.parentNode) cc.after(b); else if (nav) nav.appendChild(b);
  const sec = document.createElement("section");
  sec.id = "view-costumes"; sec.setAttribute("aria-labelledby", "tab-costumes"); sec.hidden = true; sec.innerHTML = `<div id="costumes" class="cst"></div>`;
  const after = document.getElementById("view-codes"); if (after) after.after(sec); else document.querySelector(".shell").appendChild(sec);
  if ((location.hash || "").slice(1) === "costumes") S.tab = "costumes";
  const i = FOOT_TABS.findIndex((x) => x[0] === "codes"); FOOT_TABS.splice(i + 1, 0, ["costumes", "Costumes"]);
  try { foot.innerHTML = footHTML(); renderFoot(); } catch (e) {}
})();
MT_TIPS.costumes = "Every costume in one place, Senpai. Tick the ones you have, and the rest is what's still missing.";
const renderAll95c = renderAll;
renderAll = function () { const r = renderAll95c.apply(this, arguments); if (S.tab === "costumes") cstRender(); return r; };
const renderChrome95c = renderChrome;
// (drawn when you come to it, and put away when you leave, like the Craft Essences)
renderChrome = function () {
  const r = renderChrome95c.apply(this, arguments), on = S.tab === "costumes", b = cstBox();
  if (b && on && (!CSTV.was || !b.childElementCount)) cstRender(); else if (b && !on && CSTV.was) b.innerHTML = "";
  CSTV.was = on; return r;
};
// sync brought another device's ticks
const syncApply95c = syncApply;
syncApply = function (d) { const r = syncApply95c.apply(this, arguments); if (r === "extras" && d.id === "costumes") setTimeout(cstAfter, 0); return r; };
window.__fgiCostumes = {all: () => CST_ALL.map((c) => [c.id, c.a.no, c.full]), have: cstAll, merge: (a, b) => EXTRA_MERGE.costumes(a, b)}; // for the tests
