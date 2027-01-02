/* ================= 0.66.0: Parties, in the Grand Graph's layout =================
   Noyr (2 Dec): "revamp the Party page, it's lacking compared to other things because it was one of the first pages
   we did. With Party, I want you to use the same layout as the grand graph system."
   - A party is a stage (76-formation.js): its name, what it's for, its totals and its buttons in the head, then its
     starting members (the support takes the empty starting slot, as before) and its sub members as columns in their
     metal, each with its position over it, their Saint Graph, class, stars, name, skills and NP, the Craft Essence,
     Lv and deck, HP and ATK. Pressing a member opens their page, as before.
   - HP, ATK and the totals count the Craft Essences too, as the game's formation does (Fou too): your own
     copies (95-my-ces.js), or their max level when you don't have them.
   - Editing a party is the same stage: press a column to choose who goes there (your servants; for the support your
     Guests or a friend's copy of your servant), press its strip for a Craft Essence, × takes either off. The name, what
     it's for and the strategy are fields around it. What's saved is the same as before (names, Craft Essence names),
     so Share image, Party DNA and Battle read parties as they did.
   - The old form and cards (partyForm, memberCard, supportCard, guestSelectHTML) are gone; renderParties in 07 calls
     ptViewHTML and ptEditHTML. */
const PT_POS = ["Leader", "2nd", "3rd", "4th", "5th", "6th"];
const ptByName = (n) => n ? S.servants.find((s) => s.name === n) || null : null;
// n: a Craft Essence's name; at: which of your copies of it (two in one party are two copies), or nothing for a friend's
const ptCe = (n, at) => { const c = n ? ceByName(n) : null; return at == null ? c : ceMine(c, at); };
// for each of the six, how many before them have the same Craft Essence
function ptCopyNo(p) {
  const ce = Array.isArray(p.ce) ? p.ce : [], names = ptNames(p), seen = new Map();
  return names.map((n, i) => { const c = n && ce[i] ? ceByName(ce[i]) : null; if (!c) return 0; const k = seen.get(c.no) || 0; seen.set(c.no, k + 1); return k; });
}
const ptNames = (p) => [0, 1, 2].map((i) => (p.front || [])[i] || "").concat([0, 1, 2].map((i) => (p.back || [])[i] || ""));
const ptCeAdd = (c, k) => (c && c[k] && c[k][1]) || 0;
function ptStat(s, ceName, k, at) { const b = s ? total(s, k) : null; return b == null ? null : b + ptCeAdd(ptCe(ceName, at), k); }
function ptPosHTML(i) { const k = i === 0 ? "lead" : i < 3 ? "start" : "sub"; return `<span class="pt-pos ${k}">${PT_POS[i]}</span>`; }
function ptCeStrip(name, o, at) {
  const c = ptCe(name, at);
  if (c) return fmCeHTML(c, Object.assign({note: at == null ? "" : ceTagHTML(c)}, o));
  // a name typed by hand that the data doesn't know: the name on the strip
  return o && o.act ? fmCeHTML(null, Object.assign({}, o, {empty: name || o.empty})) : `<span class="gs-ce${name ? " typed" : " none"}" title="${esc(name || "")}"><span>${esc(name || "No Craft Essence")}</span></span>`;
}

/* ---------- a party ---------- */
function ptMemberCol(name, i, ceName, edit, at) {
  const top = ptPosHTML(i), li = i === 3 ? "pt-sub-first" : "";
  const s = ptByName(name);
  const editMain = `data-action="pe-pick" data-i="${i}"`;
  if (!name || (!s && !edit)) {
    if (name) return fmColHTML({li: li + " pt-miss", metal: "gold", top: top, main: "", disabled: true, label: `${PT_POS[i]}: ${name}, not in your roster`, empty: {t: esc(name), sub: "Not in your roster"}});
    return fmColHTML({li: li, metal: "gold", top: top, main: edit ? editMain : "", disabled: !edit, label: `${PT_POS[i]}: empty${edit ? ". Choose a servant" : ""}`, empty: {t: "Empty", sub: edit ? "Choose" : ""}});
  }
  if (!s) return fmColHTML({li: li + " pt-miss", metal: "gold", top: top, main: editMain, label: `${PT_POS[i]}: ${name}, not in your roster. Change`, empty: {t: esc(name), sub: "Not in your roster"},
    after: `<button type="button" class="pt-x" data-action="pe-x" data-i="${i}" aria-label="Take ${esc(name)} out">×</button>`});
  const ces = edit ? ptCeStrip(ceName, {act: `data-action="pe-ce" data-i="${i}"`, empty: "Craft Essence", label: ceName ? `${PT_POS[i]}'s Craft Essence: ${ceName}. Change` : `Choose a Craft Essence for ${s.name}`}, at)
      + (ceName ? `<button type="button" class="gs-cex" data-action="pe-cex" data-i="${i}" aria-label="Take ${esc(ceName)} off" title="Take it off">×</button>` : "")
    : ptCeStrip(ceName, {empty: "No Craft Essence"}, at);
  return fmColHTML({s: s, li: li, top: top, main: edit ? editMain : `data-action="goto" data-id="${esc(s.id)}"`,
    label: edit ? `${PT_POS[i]}: ${s.name}. Change` : `${PT_POS[i]}: ${s.name}, level ${s.level ?? "not set"}. Open details`,
    ces: ces, hp: ptStat(s, ceName, "hp", at), atk: ptStat(s, ceName, "atk", at),
    after: edit ? `<button type="button" class="pt-x" data-action="pe-x" data-i="${i}" aria-label="Take ${esc(s.name)} out of the party">×</button>` : ""});
}
function ptSupportCol(p, edit, li) {
  const top = `<span class="pt-pos sup">Support</span>`, name = p.guest || "";
  const own = ptByName(name), g = S.guests.find((x) => x.name === name);
  const main = edit ? `data-action="pe-pick" data-i="g"` : own && !own.wish ? `data-action="goto" data-id="${esc(own.id)}"` : "";
  const ces = edit ? ptCeStrip(p.guestCe, {act: `data-action="pe-ce" data-i="g"`, empty: "Craft Essence", label: p.guestCe ? `The support's Craft Essence: ${p.guestCe}. Change` : "Choose the support's Craft Essence"})
      + (p.guestCe ? `<button type="button" class="gs-cex" data-action="pe-cex" data-i="g" aria-label="Take ${esc(p.guestCe)} off the support" title="Take it off">×</button>` : "")
    : ptCeStrip(p.guestCe, {empty: "No Craft Essence"});
  if (!name) return fmColHTML({li: li || "", metal: "gold", top: top, main: edit ? main : "", disabled: !edit, label: `Support: none${edit ? ". Choose one" : ""}`, empty: {t: "Support", sub: edit ? "Choose" : "None"}});
  if (!own) return fmColHTML({li: (li || "") + " pt-guest", metal: "gold", top: top, main: main, disabled: !edit, label: `Support: ${name}${edit ? ". Change" : ""}`,
    empty: {emb: g && CLASS_LOGO[g.cls] ? `<img class="gs-vemb" src="${CLASS_LOGO[g.cls]}" alt="">` : "", t: esc(name), sub: g && g.cls ? g.cls : "Support"},
    after: edit ? `<button type="button" class="pt-x" data-action="pe-x" data-i="g" aria-label="No support">×</button>` : ""});
  return fmColHTML({s: own, li: (li || "") + " pt-guest", top: top, main: main, disabled: !main, label: `Support: ${name}${own.wish ? " (a Guest)" : " (a friend's copy)"}${edit ? ". Change" : ""}`,
    ces: ces, hp: ptStat(own, p.guestCe, "hp"), atk: ptStat(own, p.guestCe, "atk"),
    after: edit ? `<button type="button" class="pt-x" data-action="pe-x" data-i="g" aria-label="No support">×</button>` : ""});
}
function ptCols(p, edit) {
  const ce = Array.isArray(p.ce) ? p.ce : [], front = [0, 1, 2].map((i) => (p.front || [])[i] || ""), back = [0, 1, 2].map((i) => (p.back || [])[i] || "");
  const at = ptCopyNo(p);
  let cols;
  if (edit) cols = front.map((n, i) => ptMemberCol(n, i, ce[i], true, at[i])).concat([ptSupportCol(p, true)]);
  else {
    const gi = p.guest ? front.findIndex((n) => !n) : -1;
    cols = front.map((n, i) => i === gi ? ptSupportCol(p, false) : ptMemberCol(n, i, ce[i], false, at[i]));
    if (p.guest && gi < 0) cols.push(ptSupportCol(p, false));
  }
  return cols.concat(back.map((n, i) => ptMemberCol(n, 3 + i, ce[3 + i], edit, at[3 + i])));
}
function ptTotals(p) {
  const ce = Array.isArray(p.ce) ? p.ce : [], names = ptNames(p), at = ptCopyNo(p);
  const own = names.map((n, i) => ({s: ptByName(n), c: ce[i], at: at[i]})).filter((x) => x.s);
  const sum = (k) => { const v = own.map((x) => ptStat(x.s, x.c, k, x.at)); return v.some((y) => y != null) ? v.reduce((a, y) => a + (y || 0), 0) : null; };
  const cost = own.reduce((a, x) => a + (COST[clamp(num(x.s.rarity) || 0, 0, 5)] || 0), 0);
  return {atk: sum("atk"), hp: sum("hp"), cost: cost, gaps: own.some((x) => total(x.s, "atk") == null)};
}
function ptViewHTML(p) {
  const T = ptTotals(p);
  const head = `<div class="pt-name"><h3>${esc(p.name)}</h3>${p.bestFor ? `<p class="for">${esc(p.bestFor)}</p>` : ""}</div>
    <p class="pt-tot"><span><i>TOTAL ATK</i><b>${fmt(T.atk)}</b></span><span><i>TOTAL HP</i><b>${fmt(T.hp)}</b></span><span><i>COST</i><b>${T.cost}</b></span></p>
    <div class="party-acts"><button class="btn sm ghost" type="button" data-action="party-img" data-id="${esc(p.id)}" title="Make a picture of this party to save or share">Share image</button>${S.readOnly ? "" : `<button class="btn sm" type="button" data-action="edit-party" data-id="${esc(p.id)}">Edit party</button>`}</div>`;
  return `<article class="party pt-stage" data-party="${esc(p.id)}">${fmStageHTML({cls: "gs-party", label: `Party: ${p.name}`, head: head, cols: ptCols(p, false)})}
    ${T.gaps ? `<p class="sup-note">Some stats aren't filled in, so the totals leave them out.</p>` : ""}${ptCeNote(p)}
    ${p.strategy ? `<p class="strategy pt-strategy">${esc(p.strategy)}</p>` : ""}</article>`;
}

/* ---------- editing a party ---------- */
// what's being edited is kept here until it's saved, so choosing someone doesn't lose what was typed
function ptDraft(p) {
  const key = S.partyEdit;
  if (!S.ptDraft || S.ptDraft._k !== key) {
    const b = p || {};
    S.ptDraft = {_k: key, name: b.name || "", bestFor: b.bestFor || "", strategy: b.strategy || "", guest: b.guest || "", guestCe: b.guestCe || "",
      front: [0, 1, 2].map((i) => (b.front || [])[i] || ""), back: [0, 1, 2].map((i) => (b.back || [])[i] || ""), ce: [0, 1, 2, 3, 4, 5].map((i) => (Array.isArray(b.ce) ? b.ce : [])[i] || "")};
  }
  return S.ptDraft;
}
function ptEditHTML(p) {
  const isNew = !p, d = ptDraft(p);
  const view = {name: d.name, front: d.front, back: d.back, ce: d.ce, guest: d.guest, guestCe: d.guestCe};
  return `<article class="party pt-stage pt-editing"><form class="party form pt-edit" id="party-form" novalidate>
    <div class="form-grid">
      ${fld("pt-name", "Party name", inp("pt-name", d.name), "wide")}
      ${fld("pt-for", "Best for", inp("pt-for", d.bestFor), "wide")}
    </div>
    ${fmStageHTML({cls: "gs-party", label: `Editing ${d.name || "a new party"}`, cols: ptCols(view, true),
      head: `<div class="pt-name"><h3>${esc(d.name || "New party")}</h3><p class="for">Press a column to choose who goes there, and its strip for a Craft Essence.</p></div>`})}
    <p class="pt-edit-note">The support takes the empty starting slot, so leave one of the first three empty for it.</p>${ptCeNote(view)}
    <div class="form-grid">${fld("pt-strategy", "Strategy", area("pt-strategy", d.strategy), "full")}</div>
    <p class="form-error" id="pt-error" hidden></p>
    <div class="form-actions">
      <button class="btn primary" type="submit">${isNew ? "Add party" : "Save party"}</button>
      <button class="btn ghost" type="button" data-action="cancel-party">Cancel</button>
      <span class="spacer"></span>
      ${isNew ? "" : `<button class="btn danger" type="button" data-action="ask-delete-party">Delete</button>`}
    </div>
    <div id="pt-confirm"></div>
  </form></article>`;
}
function ptRedraw() { const y = window.scrollY; renderParties(); window.scrollTo(0, y); }
// a new edit starts from the party as it's saved
document.addEventListener("click", (e) => {
  const t = e.target.closest && e.target.closest('[data-action="edit-party"], [data-action="add-party"], [data-action="cancel-party"], [data-action="do-delete-party"]');
  if (t) S.ptDraft = null;
}, true);
document.addEventListener("input", (e) => {
  const t = e.target, d = S.ptDraft; if (!d || !t || !t.closest || !t.closest("#party-form")) return;
  if (t.id === "pt-name") d.name = t.value; else if (t.id === "pt-for") d.bestFor = t.value; else if (t.id === "pt-strategy") d.strategy = t.value;
});
document.addEventListener("click", (e) => {
  const t = e.target.closest && e.target.closest('#party-form [data-action^="pe-"]'); if (!t || S.readOnly) return;
  e.preventDefault();
  const d = S.ptDraft; if (!d) return;
  const act = t.dataset.action, gi = t.dataset.i === "g", i = gi ? -1 : clamp(num(t.dataset.i) || 0, 0, 5);
  const names = () => d.front.concat(d.back);
  const setAt = (j, v) => { if (j < 3) d.front[j] = v; else d.back[j - 3] = v; };
  const label = gi ? "Support" : PT_POS[i];
  if (act === "pe-x") { if (gi) { d.guest = ""; d.guestCe = ""; } else { setAt(i, ""); d.ce[i] = ""; } ptRedraw(); return; }
  if (act === "pe-cex") { if (gi) d.guestCe = ""; else d.ce[i] = ""; ptRedraw(); return; }
  if (act === "pe-ce") {
    const who = gi ? d.guest : names()[i];
    CEP.who = calcKitOf(ptByName(who)); CEP.not = gi; // (a support's Craft Essence is a friend's)
    openCep(`${label}'s Craft Essence${who ? " (" + who + ")" : ""}`, (c) => { if (!c) return; if (gi) d.guestCe = c.n; else d.ce[i] = c.n; ptRedraw(); });
    return;
  }
  if (act === "pe-pick") {
    const cur = gi ? d.guest : names()[i], curS = ptByName(cur);
    let list;
    if (gi) list = wished().map((s) => ({key: "r:" + s.id, n: s.name, a: atlasOf(s), s: s, g: "Your Guests"}))
      .concat(owned().map((s) => ({key: "r:" + s.id, n: s.name, a: atlasOf(s), s: s, g: "A friend's copy of your servant"})));
    else list = owned().slice().sort((a, b) => (num(b.level) || 0) - (num(a.level) || 0) || String(a.name).localeCompare(String(b.name)))
      .map((s) => { const at = names().indexOf(s.name); return {key: "r:" + s.id, n: s.name, a: atlasOf(s), s: s, g: "Your servants", m: at >= 0 && at !== i ? "the " + PT_POS[at] + " now" : "Lv " + (num(s.level) || "?")}; });
    openSpk(`${label} for ${d.name || "this party"}`, curS ? "r:" + curS.id : "", (key) => {
      if (!key) { if (gi) { d.guest = ""; d.guestCe = ""; } else { setAt(i, ""); d.ce[i] = ""; } ptRedraw(); return; }
      const s = S.servants.find((v) => v.id === key.slice(2)); if (!s) return;
      if (gi) { d.guest = s.name; ptRedraw(); return; }
      // someone already in the party trades places with whoever was here
      const at = names().indexOf(s.name);
      if (at >= 0 && at !== i) { setAt(at, cur || ""); const c0 = d.ce[at]; d.ce[at] = d.ce[i]; d.ce[i] = c0; }
      setAt(i, s.name); ptRedraw();
    }, list, gi ? "No support" : "Leave it empty");
  }
});
submitParty = async function () {
  const err = $("#pt-error"), d = S.ptDraft; if (!d) return;
  const base = S.partyEdit === "new" ? null : S.parties.find((x) => x.id === S.partyEdit);
  const o = Object.assign({}, base || {});
  o.name = String(d.name || "").trim(); o.bestFor = String(d.bestFor || "").trim() || null; o.strategy = String(d.strategy || "").trim() || null;
  o.front = d.front.slice(); o.back = d.back.slice(); o.ce = d.ce.slice(); o.guest = d.guest || null; o.guestCe = d.guestCe || null;
  const members = o.front.concat(o.back).filter(Boolean);
  const fail = (m) => { err.textContent = m; err.hidden = false; err.scrollIntoView({block: "nearest"}); };
  if (!o.name) { fail("Give the party a name before saving."); const f = document.getElementById("pt-name"); if (f) f.focus(); return; }
  if (new Set(members).size !== members.length) { fail("A servant can only be in a party once. Remove the duplicate, then save."); return; }
  if (o.guest && o.front.every(Boolean)) { fail("Leave one starting slot empty for the support, or take the support out."); return; }
  if (!base) { o.id = slug(o.name, S.parties); o.order = nextOrder(S.parties); }
  const ok = await writeDoc("parties", o);
  if (!ok) return;
  S.partyEdit = null; S.ptDraft = null;
  const i = S.parties.findIndex((x) => x.id === o.id); if (i >= 0) S.parties[i] = o; else S.parties.push(o);
  toast("Party saved."); renderParties();
};
