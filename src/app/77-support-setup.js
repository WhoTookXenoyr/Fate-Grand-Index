/* ================= 0.66.0: the Support Setup, as the game lays it out =================
   Noyr (2 Dec), with a screenshot of the game's Support Setup: "I also want to bring the Support Set for JP and NA
   with the same setup like this." The Parties page gets a second half, Parties | Support Setup, like Class Score's
   Class Score | Grand Graph.
   - As in the game: Normal and Event supports, ten sets of each (Support Set I to X, each with a name), and in each a
     support for every class column: All (any class), Saber to Berserker, and Extra (Shielder, Ruler, Alter Ego,
     Avenger, Moon Cancer, Foreigner, Pretender, Beast, UnBeast). A support is one of your servants and one Craft
     Essence (any but another servant's Bond Craft Essence).
   - The columns are 76-formation.js's in the servant's metal. Pressing one opens the servant picker with the class's
     servants (and "No support"); pressing its Craft Essence opens the Craft Essence picker. HP and ATK count the Craft
     Essence (your own copy since 95-my-ces.js, else at its max level), as the game shows a support's.
   - Kept per Chaldea under its own key, SUP_KEY ({k: "normal" | "event", i: {normal, event}, sets: {normal: [...],
     event: [...]}}, each set {n: name, s: {column: {id, ce}}}), and synced with the rest of the page ("support").
     The roster is never touched; a servant who leaves it leaves their column empty.
   - Looking at a friend's roster, the Support Setup is yours only, so it says so. */
const SUP_KEY = "spirit-origin-list:v1:support";
const SUP_N = 10, SUP_ROMAN = ["I", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX", "X"];
const SUP_EXTRA = ["Shielder", "Ruler", "Alter Ego", "Avenger", "Moon Cancer", "Foreigner", "Pretender", "Beast", "UnBeast"];
const SUP_COLS = [{k: "all", t: "All", cls: null, logo: "@@asset:class-logo-all.webp@@"}]
  .concat(["Saber", "Archer", "Lancer", "Rider", "Caster", "Assassin", "Berserker"].map((c) => ({k: c.toLowerCase(), t: c, cls: [c]})))
  .concat([{k: "extra", t: "Extra", cls: SUP_EXTRA, logo: "@@asset:class-logo-extra.webp@@"}]);
const SUP_BY = new Map(SUP_COLS.map((x) => [x.k, x]));
const SUP_MODE_KEY = "spirit-origin-list:v1:partymode";
let supRaw = null, supObj = {};
function supState() {
  const r = lsGet(SUP_KEY);
  if (r !== supRaw) {
    supRaw = r;
    try { const v = JSON.parse(r || "{}"); supObj = v && typeof v === "object" && !Array.isArray(v) ? v : {}; } catch (e) { supObj = {}; }
  }
  const o = supObj;
  if (o.k !== "event") o.k = "normal";
  if (!o.i || typeof o.i !== "object") o.i = {};
  if (!o.sets || typeof o.sets !== "object" || Array.isArray(o.sets)) o.sets = {};
  ["normal", "event"].forEach((k) => { if (!Array.isArray(o.sets[k])) o.sets[k] = []; o.i[k] = clamp(num(o.i[k]) || 0, 0, SUP_N - 1); });
  return o;
}
const supSave = () => { supRaw = JSON.stringify(supObj); lsSet(SUP_KEY, supRaw); };
if (typeof EXTRA_KEYS !== "undefined") { EXTRA_KEYS.support = SUP_KEY; EXTRA_BY_KEY.set(SUP_KEY, "support"); }
function supSet(make) {
  const st = supState(), k = st.k, i = st.i[k], list = st.sets[k];
  let set = list[i] && typeof list[i] === "object" ? list[i] : null;
  if (!set && make) { while (list.length <= i) list.push(null); set = list[i] = {}; }
  if (set && (!set.s || typeof set.s !== "object" || Array.isArray(set.s))) set.s = {};
  return set;
}
// a column's support: a servant still on the roster, of a class the column takes
function supWho(x) {
  const set = supSet(false), o = set && set.s[x.k]; if (!o || !o.id) return null;
  const s = S.servants.find((v) => v.id === o.id && !v.wish);
  return s && (!x.cls || x.cls.includes(s.cls)) ? s : null;
}
function supCe(x, s) {
  const set = supSet(false), o = set && set.s[x.k], c = o ? CE_BY_NO.get(num(o.ce)) : null;
  return c && supCeOk(c, s) ? ceMine(c) : null;
}
// any Craft Essence but another servant's Bond one
function supCeOk(c, s) { if (c.f !== "B") return true; const a = s && atlasOf(s); return !!(a && a.no === c.b); }
function supColStats(x, s) {
  const c = supCe(x, s), add = (k) => (c && c[k] && c[k][1]) || 0;
  const one = (k) => { const b = total(s, k); return b == null ? null : b + add(k); };
  return {hp: one("hp"), atk: one("atk")};
}
const supMode = () => { try { return localStorage.getItem(SUP_MODE_KEY) === "support"; } catch (e) { return false; } };
const supName = (st) => { st = st || supState(); const set = st.sets[st.k][st.i[st.k]]; return set && set.n ? String(set.n) : ""; };

/* ---------- the page ---------- */
function supColHTML(x) {
  const s = supWho(x), ro = S.readOnly || FV.on, logo = x.logo || CLASS_LOGO[x.t] || "", top = logo ? `<img class="gs-emb sup-emb" src="${logo}" alt="" draggable="false">` : "";
  const lab = `${x.t} support`;
  if (!s) return fmColHTML({li: "sup-col", metal: "gold", top: top, main: `data-action="sup-pick" data-k="${x.k}"`, disabled: ro, label: `${lab}: none. ${ro ? "" : "Choose one"}`,
    empty: {emb: logo ? `<img class="gs-vemb" src="${logo}" alt="">` : "", t: esc(x.t), sub: ro ? "Empty" : "Choose"}});
  const c = supCe(x, s), st = supColStats(x, s);
  return fmColHTML({s: s, li: "sup-col", top: top, main: `data-action="sup-pick" data-k="${x.k}"`, label: `${lab}: ${s.name}, Lv ${num(s.level) || "?"}${ro ? "" : ". Change"}`,
    ces: fmCeHTML(c, ro ? {note: ceTagHTML(c), empty: "No Craft Essence"} : {note: ceTagHTML(c), act: `data-action="sup-ce" data-k="${x.k}"`, empty: "Craft Essence", label: c ? `${x.t} support's Craft Essence: ${c.n}. Change` : `Choose a Craft Essence for the ${x.t} support`})
      + (c && !ro ? `<button type="button" class="gs-cex" data-action="sup-ce-x" data-k="${x.k}" aria-label="Take ${esc(c.n)} off the ${esc(x.t)} support" title="Take it off">×</button>` : ""),
    hp: st.hp, atk: st.atk});
}
function supHTML() {
  if (FV.on) return `<div class="list-note"><h2>Your Support Setup</h2><p>The Support Setup is kept for your own roster. Go back to yours to see it.</p></div>`;
  const st = supState(), k = st.k, i = st.i[k], ro = S.readOnly, nm = supName(st), filled = SUP_COLS.filter((x) => supWho(x)).length;
  const dots = SUP_ROMAN.map((r, j) => { const has = (st.sets[k][j] && Object.keys((st.sets[k][j] || {}).s || {}).length) ? " has" : "";
    return `<button type="button" class="sup-dot${j === i ? " on" : ""}${has}" data-action="sup-set" data-i="${j}" aria-label="Support Set ${r}" aria-pressed="${j === i}"></button>`; }).join("");
  const head = `<div class="sup-nav">
      <button type="button" class="sup-step" data-action="sup-set" data-i="${(i + SUP_N - 1) % SUP_N}" aria-label="Support Set ${SUP_ROMAN[(i + SUP_N - 1) % SUP_N]}">${FM_ARROW}</button>
      <p class="sup-which"><b>Support Set ${SUP_ROMAN[i]}</b><span class="sup-dots" role="group" aria-label="Support sets">${dots}</span></p>
      <button type="button" class="sup-step next" data-action="sup-set" data-i="${(i + 1) % SUP_N}" aria-label="Support Set ${SUP_ROMAN[(i + 1) % SUP_N]}">${FM_ARROW}</button></div>
    <label class="sup-name"><span class="vh">Name of Support Set ${SUP_ROMAN[i]}</span><input type="text" data-sup-name maxlength="40" value="${esc(nm)}" placeholder="Name this set"${ro ? " disabled" : ""} autocomplete="off"></label>
    <div class="seg sup-kind" role="group" aria-label="Normal or Event supports"><button type="button" data-action="sup-kind" data-v="normal" aria-pressed="${k === "normal"}">Normal</button><button type="button" data-action="sup-kind" data-v="event" aria-pressed="${k === "event"}">Event</button></div>
    <p class="gs-title" aria-hidden="true"><span lang="ja">サポート編成</span><span>Support Setup</span></p>`;
  return fmStageHTML({cls: "gs-sup", label: `Support Set ${SUP_ROMAN[i]}${nm ? ", " + nm : ""} (${k === "event" ? "Event" : "Normal"}): ${filled} of ${SUP_COLS.length} set`, head: head, cols: SUP_COLS.map(supColHTML)})
    + `<p class="sup-note">Support Servants and Craft Essences can be set for each class, as in the game: <b>All</b> takes any class, <b>Extra</b> takes Shielder, Ruler, Alter Ego, Avenger, Moon Cancer, Foreigner, Pretender, Beast and UnBeast. ${ro ? "" : "Press a column to choose its servant, and its strip to choose a Craft Essence."} HP and ATK count ${cesAny() ? "your own copy of the Craft Essence, or its max level when you don't have it" : "the Craft Essence at its max level"}.</p>`;
}
function ptModeHTML() {
  const sup = supMode();
  return `<div class="seg pt-mode" role="group" aria-label="Parties or Support Setup"><button type="button" data-action="pt-mode" data-v="parties" aria-pressed="${!sup}">Parties</button><button type="button" data-action="pt-mode" data-v="support" aria-pressed="${sup}">Support Setup</button></div>`;
}
const renderParties77 = renderParties;
renderParties = function () {
  const view = document.getElementById("view-parties"), el = $("#parties"), sup = supMode();
  if (view) view.classList.toggle("sup-on", sup);
  if (sup && el && S.dbState === "ok") {
    el.innerHTML = ptModeHTML() + supHTML();
    const dna = document.getElementById("dna"); if (dna) dna.innerHTML = "";
    fmArrowsSoon();
    return;
  }
  const r = renderParties77.apply(this, arguments);
  if (el && S.dbState === "ok" && !el.querySelector(".pt-mode")) el.insertAdjacentHTML("afterbegin", ptModeHTML());
  return r;
};

/* ---------- choosing ---------- */
function supRedraw(msg) { renderParties(); if (msg) toast(msg); }
document.addEventListener("click", (e) => {
  const t = e.target.closest && e.target.closest('[data-action^="sup-"], [data-action="pt-mode"]'); if (!t) return;
  const act = t.dataset.action;
  if (act === "pt-mode") { try { localStorage.setItem(SUP_MODE_KEY, t.dataset.v === "support" ? "support" : "parties"); } catch (err) {} renderParties(); return; }
  if (FV.on) return;
  const st = supState();
  if (act === "sup-kind") { st.k = t.dataset.v === "event" ? "event" : "normal"; supSave(); supRedraw(); return; }
  if (act === "sup-set") { st.i[st.k] = clamp(num(t.dataset.i) || 0, 0, SUP_N - 1); supSave(); supRedraw(); return; }
  if (S.readOnly) return;
  const x = SUP_BY.get(t.dataset.k); if (!x) return;
  const setNo = SUP_ROMAN[st.i[st.k]], cur = supWho(x);
  if (act === "sup-pick") {
    const list = owned().filter((s) => !x.cls || x.cls.includes(s.cls)).sort((a, b) => (num(b.level) || 0) - (num(a.level) || 0) || String(a.name).localeCompare(String(b.name)))
      .map((s) => ({key: "r:" + s.id, n: s.name, a: atlasOf(s), s: s, g: x.cls && x.cls.length === 1 ? "Your " + x.t + "s" : "Your servants", m: "Lv " + (num(s.level) || "?")}));
    if (!list.length) { toast(`No ${x.cls ? x.cls.join(" or ") : ""} servant on your roster yet.`); return; }
    openSpk(`${x.t} support, Support Set ${setNo}`, cur ? "r:" + cur.id : "", (key) => {
      const set = supSet(true), was = set.s[x.k];
      if (!key) { if (!was) return; delete set.s[x.k]; supSave(); supRedraw(`No ${x.t} support in Support Set ${setNo} now.`); return; }
      const id = key.slice(2), s = S.servants.find((v) => v.id === id); if (!s) return;
      const o = Object.assign({}, was || {}, {id: id});
      const c = CE_BY_NO.get(num(o.ce)); if (c && !supCeOk(c, s)) delete o.ce;
      set.s[x.k] = o; supSave(); supRedraw(`${s.name} is the ${x.t} support in Support Set ${setNo}.`);
    }, list);
    return;
  }
  if (act === "sup-ce" && cur) {
    CEP.only = (c) => supCeOk(c, cur); CEP.r = ""; CEP.who = calcKitOf(cur);
    openCep(`Craft Essence for ${cur.name} (${x.t} support)`, (c) => {
      if (!c || !supCeOk(c, cur)) return;
      const set = supSet(true); set.s[x.k] = Object.assign({}, set.s[x.k] || {id: cur.id}, {ce: c.no}); supSave(); supRedraw(`${c.n} is on ${cur.name}.`);
    });
    return;
  }
  if (act === "sup-ce-x" && cur) {
    const set = supSet(true), o = set.s[x.k]; if (!o || o.ce == null) return;
    const was = o.ce, c = CE_BY_NO.get(num(was)); delete o.ce; supSave(); renderParties();
    toastAction(`${c ? c.n : "The Craft Essence"} is off ${cur.name}.`, "Undo", () => { const s2 = supSet(true); if (s2.s[x.k]) { s2.s[x.k].ce = was; supSave(); renderParties(); } });
  }
});
// the set's name, kept as it's typed
document.addEventListener("change", (e) => {
  const t = e.target; if (!t || !t.matches || !t.matches("[data-sup-name]") || S.readOnly || FV.on) return;
  const set = supSet(true), v = t.value.trim().slice(0, 40);
  if (v) set.n = v; else delete set.n;
  supSave(); toast(v ? `Support Set ${SUP_ROMAN[supState().i[supState().k]]} is "${v}" now.` : "The set's name is cleared.");
});
document.addEventListener("keydown", (e) => { if (e.key === "Enter" && e.target && e.target.matches && e.target.matches("[data-sup-name]")) { e.preventDefault(); e.target.blur(); } });

// for the tests
window.__fgiSupport = {state: () => JSON.parse(JSON.stringify(supState())), cols: () => SUP_COLS.map((x) => { const s = supWho(x), c = s ? supCe(x, s) : null, st = s ? supColStats(x, s) : null;
  return {k: x.k, who: s ? s.id : null, ce: c ? c.no : null, hp: st ? st.hp : null, atk: st ? st.atk : null}; })};
