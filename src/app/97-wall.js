/* ================= Fill a roster in minutes: the wall of faces =================
   The road to 1.0, item 17 (Noyr said yes to the whole list on 2 Jan 2027): "A wall of faces: tap everyone you own, then set
   levels in bulk. The first evening is where new people give up."
   - Who do you have?: every servant of this Chaldea's server. Tap the ones you own, or a whole class or rarity at once, and
     add them in one go at Lv 1. What you tapped is remembered (WL_KEY) until you add it, also after a reload.
   - Levels: the servants on your roster. Tap the ones that are alike and set their level, NP, skills, appends, Bond and Fou
     together.
   An existing roster is safe here: nobody on it can be added again or taken off, nothing changes before a press on the
   button that says how many it changes, "Only raise" is on, and Undo takes back step by step what was done here, leaving
   alone anything you changed elsewhere since.
   The wall is a part (tools/split.py): it's fetched when it's opened. */
const WL_KEY = "spirit-origin-list:v1:wall";
document.addEventListener("click", (e) => {
  const b = e.target.closest && e.target.closest('[data-action="wl-open"]'); if (!b || S.readOnly || VIEWING()) return;
  e.preventDefault(); if (S.editing) { toast("Save or cancel your changes first."); return; } // (the open form still has the old levels)
  wlOpen();
});
// the roster changed (another tab, sync, or the wall itself)
const renderAll97 = renderAll;
renderAll = function () { const r = renderAll97.apply(this, arguments); if (document.documentElement.classList.contains("wl-on")) wlRefresh(); return r; };
// (a reload with the wall open starts with it closed)
try { if (history.state && history.state.wall) history.replaceState(null, "", location.hash); } catch (e) {}

// @part wall: wlOpen wlRefresh
const WL = {on: false, step: "who", q: "", cls: "", r: "", by: "cls", show: "", up: true, picks: new Set(), sel: new Set(), fresh: new Set(), set: null, undo: [], msg: "", last: null, back: null, html: "", more: false};
const wlBlank = () => ({lv: null, np: null, sk: [null, null, null], ap: [null, null, null, null, null], bond: null, fouHp: null, fouAtk: null});
WL.set = wlBlank();
const wlEl = document.createElement("div");
wlEl.id = "wall"; wlEl.className = "wl"; wlEl.hidden = true; wlEl.tabIndex = -1;
wlEl.setAttribute("role", "dialog"); wlEl.setAttribute("aria-modal", "true"); wlEl.setAttribute("aria-labelledby", "wl-h");
wlEl.innerHTML = `<div class="wl-top"></div><div class="wl-main" tabindex="-1"></div><p class="wl-msg" role="status" hidden></p><div class="wl-dock"></div>`;
document.body.appendChild(wlEl);
const wlQ = (s) => wlEl.querySelector(s);
const wlDraft = () => { if (WL.picks.size) lsSet(WL_KEY, JSON.stringify([...WL.picks])); else try { localStorage.removeItem(WL_KEY); } catch (e) {} };

/* ---------- saving many at once ----------
   One write for all of them: saving 400 servants one by one wrote the whole list 400 times. The servants in `list` are
   copies, so if the browser has no room, nothing has changed. What writeDoc does on the way (13-, 19-, 42- and
   45-*.js) is done here too, except that filling in a roster isn't put in the progress log. */
function wlPut(list, gone) {
  if (!S.db || S.readOnly || VIEWING()) return false;
  const out = new Set(gone || []), was = store.servants, next = was.filter((d) => !out.has(d.id)), at = new Map(next.map((d, i) => [d.id, i]));
  list.forEach((s) => {
    try { kitSync(s); } catch (e) {}
    const o = Object.assign({id: s.id}, bodyOf(s));
    if (at.has(s.id)) next[at.get(s.id)] = o; else { at.set(s.id, next.length); next.push(o); }
  });
  store.servants = next;
  if (!persist()) { store.servants = was; persist(); return false; }
  const ids = list.map((s) => s.id).concat([...out]);
  // (a change from elsewhere still waiting half a second to be saved is in these copies already)
  ids.forEach((id) => { const k = "servants/" + id; clearTimeout(timers[k]); timers[k] = null; delete dirty[k]; });
  logInit();
  list.forEach((s) => { lvSeen.set(s.id, num(s.level)); if (logSnap) logSnap.set(s.id, snapOf(s)); });
  out.forEach((id) => { lvSeen.delete(id); if (logSnap) logSnap.delete(id); });
  if (S.importUndo) S.importUndo.later = true;
  const mine = new Map(list.map((s) => [s.id, s]));
  S.servants = S.servants.filter((s) => !out.has(s.id)).map((s) => mine.get(s.id) || s);
  const have = new Set(S.servants.map((s) => s.id)); list.forEach((s) => { if (!have.has(s.id)) S.servants.push(s); });
  mineCache = null;
  ids.forEach((id) => syncMark("servants", id));
  notifySoon("servants");
  return true;
}
const wlCopy = (v) => v === undefined ? undefined : JSON.parse(JSON.stringify(v));
const wlSame = (a, b) => stableJSON(a === undefined ? null : a) === stableJSON(b === undefined ? null : b);

/* ---------- who do you have? ---------- */
const wlHas = (no) => { const s = mineMap().get(no); return s && !s.wish ? s : null; };
// the ones on your list this page can't tell who they are: they may look missing on the wall
const wlLost = () => unmatched().filter((s) => !s.custom && !s.wish);
function wlAdd() {
  const list = [...WL.picks].map((no) => ATLAS_BY_NO.get(no)).filter((x) => x && !wlHas(x.no)).sort((a, b) => a.no - b.no); if (!list.length) return;
  const all = S.servants.slice(), put = [], step = {t: "", add: [], ch: []}; let order = nextOrder(all);
  list.forEach((x) => {
    const g = mineMap().get(x.no); let o;
    if (g) { o = wlCopy(g); step.ch.push({id: g.id, all: wlCopy(g)}); guestToRoster(o); syncStats(o); step.ch[step.ch.length - 1].now = wlOwn(o); }
    else { o = freshServant(x); o.id = slug(x.n, all); o.order = order++; all.push(o); step.add.push({id: o.id, now: wlOwn(o)}); }
    put.push(o);
  });
  if (!wlPut(put)) { wlSay("This browser has no room for them, so nobody was added. What you tapped is still here."); return; }
  WL.picks.clear(); wlDraft(); WL.fresh = new Set(put.map((s) => s.id)); WL.sel.clear(); WL.last = null;
  step.t = plural(put.length, "servant") + " added"; WL.undo.push(step);
  Object.assign(WL, {step: "lv", q: "", cls: "", r: "", show: "fresh"});
  wlDraw(true); wlSay(plural(put.length, "servant") + (put.length === 1 ? " is" : " are") + " on your roster now, at Lv 1. Next: their levels.", true);
}

/* ---------- levels ---------- */
const wlTop = (s) => { const a = atlasOf(s); return a ? lvMax(a) : CAPS[num(s.rarity)] || 90; };
// what the choices in the dock change on this servant: {field: its new value}, or null
function wlPatch(s) {
  const v = WL.set, o = {}, go = (cur, n) => n != null && cur !== n && !(WL.up && cur != null && cur > n);
  const one = (k, n) => { if (go(num(s[k]), n)) o[k] = n; };
  one("level", v.lv === "max" ? wlTop(s) : v.lv); one("npLevel", v.np);
  one("bond", v.bond == null ? null : Math.min(v.bond, bondTopOf(s))); one("fouHp", v.fouHp); one("fouAtk", v.fouAtk);
  const many = (k, cur, list, as) => { const next = cur.slice(); let ch = false; list.forEach((n, i) => { if (go(as(cur[i]), n)) { next[i] = n; ch = true; } }); if (ch) o[k] = next; };
  many("skills", Array.isArray(s.skills) ? [0, 1, 2].map((i) => s.skills[i] === undefined ? 1 : s.skills[i]) : [1, 1, 1], v.sk, (x) => typeof x === "number" ? x : 0);
  many("appends", apLevels(s), v.ap, (x) => x);
  return Object.keys(o).length ? o : null;
}
const wlAny = () => { const v = WL.set; return [v.lv, v.np, v.bond, v.fouHp, v.fouAtk].concat(v.sk, v.ap).some((x) => x != null); };
const wlPicked = () => owned().filter((s) => WL.sel.has(s.id));
function wlWords() {
  const v = WL.set, l = (a) => a.map((x) => x == null ? "–" : x).join("/");
  return [v.lv == null ? "" : v.lv === "max" ? "max level" : "Lv " + v.lv, v.np ? "NP" + v.np : "", v.sk.some((x) => x != null) ? "skills " + l(v.sk) : "", v.ap.some((x) => x != null) ? "appends " + l(v.ap) : "",
    v.bond != null ? "Bond " + v.bond : "", v.fouHp != null ? "Fou HP " + fmt(v.fouHp) : "", v.fouAtk != null ? "Fou ATK " + fmt(v.fouAtk) : ""].filter(Boolean).join(", ");
}
function wlApply() {
  const put = [], step = {t: "", add: [], ch: []};
  wlPicked().forEach((s) => {
    const p = wlPatch(s); if (!p) return;
    const o = wlCopy(s), was = {}, keys = Object.keys(p).concat("level" in p ? ["hp", "atk"] : []);
    keys.forEach((k) => { was[k] = wlCopy(s[k]); }); Object.assign(o, p); if ("level" in p) syncStats(o);
    step.ch.push({id: s.id, was: was, now: Object.fromEntries(keys.map((k) => [k, wlCopy(o[k])]))}); put.push(o);
  });
  if (!put.length) return;
  if (!wlPut(put)) { wlSay("This browser has no room for that, so nothing was changed."); return; }
  step.t = plural(put.length, "servant") + " changed"; WL.undo.push(step);
  const w = wlWords(); WL.sel.clear(); WL.last = null;
  wlDraw(); wlSay(plural(put.length, "servant") + " changed: " + w + ".", true);
}

/* ---------- Undo ---------- */
// what tells if somebody was changed since: if so, Undo leaves them
const WL_OWN = ["level", "npLevel", "skills", "fouHp", "fouAtk", "bond", "appends", "coins", "notes", "plan", "role", "name", "mates", "favCe", "wish"];
const wlOwn = (s) => Object.fromEntries(WL_OWN.map((k) => [k, wlCopy(s[k])]));
function wlUndo() {
  const u = WL.undo[WL.undo.length - 1]; if (!u) return;
  const by = new Map(S.servants.map((s) => [s.id, s])), put = [], gone = []; let kept = 0;
  u.add.forEach((x) => { const s = by.get(x.id); if (!s) return; if (wlSame(wlOwn(s), x.now)) gone.push(x.id); else kept++; });
  u.ch.forEach((x) => {
    const s = by.get(x.id); if (!s) return;
    if (x.all) { if (wlSame(wlOwn(s), x.now)) put.push(wlCopy(x.all)); else kept++; return; }
    const o = wlCopy(s), keys = Object.keys(x.now), ok = keys.filter((k) => wlSame(s[k], x.now[k]));
    // (HP and ATK belong to the level: they only go back with it)
    const back = ok.filter((k) => !((k === "hp" || k === "atk") && !ok.includes("level"))); if (back.length < keys.length) kept++;
    back.forEach((k) => { if (x.was[k] === undefined) delete o[k]; else o[k] = wlCopy(x.was[k]); }); if (back.length) put.push(o);
  });
  if ((put.length || gone.length) && !wlPut(put, gone)) { wlSay("Undo couldn't be saved, so nothing was changed."); return; }
  WL.undo.pop(); gone.forEach((id) => { WL.sel.delete(id); WL.fresh.delete(id); });
  if (u.add.length || u.ch.some((x) => x.all)) { if (WL.show === "fresh") WL.show = ""; if (!owned().length) WL.step = "who"; }
  wlDraw(); wlSay("Undone: " + u.t + "." + (kept ? " " + plural(kept, "servant") + " you changed since " + (kept === 1 ? "stays" : "stay") + " as " + (kept === 1 ? "it is." : "they are.") : ""), !!WL.undo.length);
}

/* ---------- the wall ---------- */
const WL_BY = [["cls", "By class"], ["r", "By rarity"], ["new", "Newest first"]];
const wlItem = (s) => { const a = atlasOf(s); return {k: s.id, s: s, a: a, n: nmText(s), c: s.cls || (a && a.c) || "", r: num(s.rarity) != null ? num(s.rarity) : a ? a.r : 0, no: a ? a.no : 0}; };
function wlItems() {
  const q = nname(WL.q), who = WL.step === "who";
  const all = who ? ATLAS_S.filter((x) => !WL.show || !wlHas(x.no)).map((x) => ({k: String(x.no), a: x, n: x.n, c: x.c, r: x.r, no: x.no}))
    : owned().filter((s) => WL.show === "fresh" ? WL.fresh.has(s.id) : WL.show !== "one" || (num(s.level) || 1) <= 1).map(wlItem);
  return all.filter((x) => (!WL.cls || x.c === WL.cls) && (WL.r === "" || x.r === Number(WL.r)) && (!q || nname(x.n).includes(q) || (x.a && pcFind(x.a, q))));
}
// [[its heading, the servants under it] …]
function wlGroups() {
  const all = wlItems(), ci = (c) => { const i = CLASSES.indexOf(c); return i < 0 ? 99 : i; };
  all.sort(WL.by === "cls" ? (a, b) => ci(a.c) - ci(b.c) || b.r - a.r || a.no - b.no : WL.by === "r" ? (a, b) => b.r - a.r || ci(a.c) - ci(b.c) || a.no - b.no : (a, b) => b.no - a.no);
  if (WL.by === "new") return all.length ? [["", all]] : [];
  const m = new Map(); all.forEach((x) => { const k = WL.by === "cls" ? x.c || "No class" : x.r ? "★".repeat(x.r) : "No stars"; if (!m.has(k)) m.set(k, []); m.get(k).push(x); });
  return [...m];
}
function wlTile(x) {
  const who = WL.step === "who", s = who ? mineMap().get(x.no) : x.s, have = who && s && !s.wish, on = who ? WL.picks.has(x.no) : WL.sel.has(x.k);
  const sk = s && Array.isArray(s.skills) ? [0, 1, 2].map((i) => typeof s.skills[i] === "number" ? s.skills[i] : "–").join("/") : "–/–/–";
  const sub = who ? "" : `Lv ${s.level == null ? "–" : esc(s.level)}${s.npLevel ? " · NP" + esc(s.npLevel) : ""}`;
  const label = x.n + ", " + (x.c || "no class") + ", " + plural(x.r, "star") + (who ? have ? ", already on your roster" : s ? ", one of your Guests" : "" : ", level " + (s.level == null ? "not set" : s.level) + (s.npLevel ? ", NP " + s.npLevel : "") + ", skills " + sk);
  return `<li><button type="button" class="wl-t r${x.r}${on ? " on" : ""}${have ? " have" : ""}" data-wl-k="${esc(x.k)}" ${have ? `aria-disabled="true"` : `aria-pressed="${on}"`} aria-label="${esc(label)}">
    <span class="pc-face">${x.a ? `<img src="${esc(aimg(x.a.f))}" alt="" loading="lazy" decoding="async">` : iconHTML(s, "")}${CLASS_LOGO[x.c] ? `<img class="pc-cls" src="${CLASS_LOGO[x.c]}" alt="">` : ""}${have ? `<i class="pc-tag">Yours</i>` : who && s ? `<i class="pc-tag">Guest</i>` : ""}<i class="wl-tick" aria-hidden="true">✓</i></span>
    <span class="wl-n">${esc(x.n)}</span>${who ? "" : `<span class="wl-s">${sub}</span><span class="wl-s">${esc(sk)}</span>`}</button></li>`;
}
const wlFree = (x) => WL.step !== "who" || !wlHas(x.no); // (can be tapped)
const wlOn = (x) => WL.step === "who" ? WL.picks.has(x.no) : WL.sel.has(x.k);
function wlHeadBtn(list) { const f = list.filter(wlFree), all = f.length && f.every(wlOn); return f.length ? `<button type="button" class="linkish" data-wl="group">${all ? "Pick none" : f.length === list.length ? "Pick all " + f.length : "Pick the other " + f.length}</button>` : `<span class="wl-full">You have them all</span>`; }
function wlGridHTML() {
  const g = wlGroups(), who = WL.step === "who";
  if (!g.length) return `<p class="wl-none">${!who && !owned().length ? "Nobody is on your roster yet. Tap who you have first." : who && WL.show && !WL.q && !WL.cls && WL.r === "" ? "You have every servant there is. Wow." : !who && WL.show === "one" && !WL.q && !WL.cls && WL.r === "" ? "Nobody is at Lv 1 any more." : "Nobody matches."}</p>`;
  return g.map(([name, list], i) => `<section class="wl-g" data-g="${i}" aria-label="${esc(name || "Servants")}"><header>${WL.by === "cls" && CLASS_LOGO[name] ? `<img src="${CLASS_LOGO[name]}" alt="">` : ""}<h3>${esc(name || "Everyone")}</h3><span class="wl-gb">${wlHeadBtn(list)}</span></header><ul class="wl-grid">${list.map(wlTile).join("")}</ul></section>`).join("");
}
function wlTopHTML() {
  const who = WL.step === "who", have = owned().length, lost = who ? wlLost() : [], sel = (k, name, pairs) => `<select data-wl-f="${k}" aria-label="${name}">${opt2(pairs, WL[k])}</select>`;
  const show = who ? [["", "Everyone"], ["miss", "Not yours yet"]] : [["", "Everyone"]].concat(WL.fresh.size ? [["fresh", "Just added"]] : [], [["one", "Still at Lv 1"]]);
  return `<div class="wl-bar"><h2 id="wl-h">${who ? "Who do you have?" : "Set their levels"}</h2>
      <div class="seg wl-steps" role="group" aria-label="Step"><button type="button" data-wl="who" aria-pressed="${who}">1. Who you have</button><button type="button" data-wl="lv" aria-pressed="${!who}">2. Levels <small>${have}</small></button></div>
      <button type="button" class="wl-x" data-wl="close" aria-label="Close">×</button></div>
    <p class="wl-lead">${who ? "Tap everyone you own, then add them all at once. Servants already on your roster stay exactly as they are." : "Tap the servants that are alike, then set their levels together. Nobody else changes."}${lost.length ? ` <span class="wl-lost">${plural(lost.length, "servant")} on your list couldn't be matched (${esc(lost.slice(0, 3).map((s) => s.name).join(", "))}${lost.length > 3 ? "…" : ""}), so ${lost.length === 1 ? "it" : "they"} may look missing here. <button type="button" class="linkish" data-wl="match">Match ${lost.length === 1 ? "it" : "them"}</button></span>` : ""}</p>
    <div class="toolbar wl-tools"><input class="grow" type="search" data-wl-q value="${esc(WL.q)}" placeholder="Search names" aria-label="Search servants" autocomplete="off">
      ${sel("cls", "Class", [["", "All classes"]].concat(CLASSES.map((c) => [c, c])))}${sel("r", "Rarity", [["", "All rarities"], [5, "★5"], [4, "★4"], [3, "★3"], [2, "★2"], [1, "★1"], [0, "★0"]])}${sel("show", "Show", show)}${sel("by", "Order", WL_BY)}</div>`;
}
function wlDockHTML() {
  const undo = WL.undo.length ? `<button type="button" class="btn ghost" data-wl="undo" title="${esc("Undo: " + WL.undo[WL.undo.length - 1].t)}">Undo</button>` : "";
  if (WL.step === "who") {
    const n = WL.picks.size;
    return `<div class="wl-row"><p class="wl-count" aria-live="polite">${n ? `<b>${n}</b> tapped` : "Nobody tapped yet"}</p>${n ? `<button type="button" class="btn ghost" data-wl="clear">Clear</button>` : ""}${undo}<button type="button" class="btn primary" data-wl="add"${n ? "" : " disabled"}>${n ? "Add " + plural(n, "servant") : "Add them"}</button></div>`;
  }
  const n = wlPicked().length, v = WL.set;
  const foot = `<div class="wl-row"><p class="wl-count" aria-live="polite"></p>${n ? `<button type="button" class="btn ghost" data-wl="clear">Clear</button>` : ""}${undo}${n ? `<button type="button" class="btn primary" data-wl="apply"></button>` : `<button type="button" class="btn primary" data-wl="close">Done</button>`}</div>`;
  if (!n) return foot;
  const b = (k, val, label) => `<button type="button" data-wl-v="${k}" data-v="${val}" aria-pressed="${k === "sk" ? v.sk.every((x) => x === Number(val)) : String(v[k]) === String(val)}">${label}</button>`;
  const seg = (k, name, list) => `<div class="seg" role="group" aria-label="${name}">${list.map((x) => b(k, x[0], x[1])).join("")}</div>`;
  const nf = (k, name, max) => `<input type="number" inputmode="numeric" min="0" max="${max}" data-wl-n="${k}" value="${v[k] == null || v[k] === "max" ? "" : v[k]}" placeholder="–" aria-label="${name}">`;
  const pick = (k, i, name) => `<select data-wl-s="${k}${i}" aria-label="${name} ${i + 1}"><option value="">–</option>${[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((x) => `<option${v[k][i] === x ? " selected" : ""}>${x}</option>`).join("")}</select>`;
  return `<div class="wl-form">
      <div class="wl-f"><span>Level</span>${seg("lv", "Level", [["max", "Max"], [100, "100"], [120, "120"]])}${nf("lv", "Another level", 120)}</div>
      <div class="wl-f"><span>NP</span>${seg("np", "NP level", [1, 2, 3, 4, 5].map((x) => [x, x]))}</div>
      <div class="wl-f"><span>Skills</span>${seg("sk", "All three skills", [[6, "6/6/6"], [9, "9/9/9"], [10, "10/10/10"]])}<span class="wl-sk">${[0, 1, 2].map((i) => pick("sk", i, "Skill")).join("")}</span></div>
      <details class="wl-more"${WL.more ? " open" : ""}><summary>Appends, Bond and Fou</summary>
        <div class="wl-f"><span>Appends</span><span class="wl-sk">${[0, 1, 2, 3, 4].map((i) => pick("ap", i, "Append skill")).join("")}</span></div>
        <div class="wl-f"><span>Bond</span>${nf("bond", "Bond level", BOND_TOP)}</div>
        <div class="wl-f"><span>Fou HP</span>${nf("fouHp", "Fou HP", 3000)}<span>Fou ATK</span>${nf("fouAtk", "Fou ATK", 3000)}</div></details>
      <label class="wl-up"><input type="checkbox" data-wl-up${WL.up ? " checked" : ""}> Only raise, never lower</label></div>${foot}`;
}
// the line and the button in the dock: how many of them really change
function wlTell() {
  const c = wlQ(".wl-count"); if (WL.step === "who" || !c) return;
  const list = wlPicked(), n = list.length, ch = wlAny() ? list.filter(wlPatch).length : 0, seen = new Set(wlItems().map((x) => x.k)), hid = list.filter((s) => !seen.has(s.id)).length;
  c.innerHTML = n ? `<b>${n}</b> tapped${hid ? `, ${hid} of them not in view` : ""}${wlAny() && ch < n ? `. ${n - ch === n ? "None of them change" : plural(n - ch, "servant") + (n - ch === 1 ? " stays" : " stay") + " the same"}` : ""}` : owned().length ? "Tap who you want to change" : "";
  const b = wlQ('[data-wl="apply"]'); if (b) { b.disabled = !ch; b.textContent = !wlAny() ? "Pick what to set" : "Change " + plural(ch, "servant"); }
}
function wlDock() {
  const d = wlQ(".wl-dock"), a = document.activeElement, f = a && d.contains(a) ? ["wl", "wlV", "wlN", "wlS"].map((k) => a.dataset[k] != null ? `[data-${k.replace(/[A-Z]/, (c) => "-" + c.toLowerCase())}="${a.dataset[k]}"]${a.dataset.v != null ? `[data-v="${a.dataset.v}"]` : ""}` : "").find(Boolean) || (a.dataset.wlUp != null ? "[data-wl-up]" : "") : "";
  d.innerHTML = wlDockHTML(); wlTell();
  if (f) { const el = d.querySelector(f); if (el && !el.disabled) el.focus({preventScroll: true}); else wlQ(".wl-main").focus({preventScroll: true}); }
}
function wlGrid(top) {
  const m = wlQ(".wl-main"), h = wlGridHTML(), a = document.activeElement, k = a && m.contains(a) && a.dataset.wlK;
  if (h !== WL.html) { const y = m.scrollTop; m.innerHTML = WL.html = h; m.scrollTop = y; if (k) { const el = m.querySelector(`[data-wl-k="${CSS.escape(k)}"]`); (el || m).focus({preventScroll: true}); } }
  if (top) m.scrollTop = 0;
}
function wlDraw(top) { wlQ(".wl-top").innerHTML = wlTopHTML(); wlGrid(top); wlDock(); }
function wlSay(t, undo) {
  const p = wlQ(".wl-msg"); p.hidden = !t; p.textContent = t || "";
  if (t && undo) { const b = document.createElement("button"); b.type = "button"; b.className = "linkish"; b.dataset.wl = "undo"; b.textContent = "Undo"; p.append(" ", b); }
}
function wlRefresh() {
  if (!WL.on) return;
  if (S.readOnly || VIEWING()) { wlClose(); return; }
  const ids = new Set(owned().map((s) => s.id)); [WL.sel, WL.fresh].forEach((x) => x.forEach((id) => { if (!ids.has(id)) x.delete(id); }));
  let gone = 0; WL.picks.forEach((no) => { if (wlHas(no)) { WL.picks.delete(no); gone++; } }); if (gone) wlDraft();
  const n = wlQ(".wl-steps small"); if (n) n.textContent = ids.size;
  wlGrid(); const a = document.activeElement; if (!(a && a.dataset && a.dataset.wlN != null)) wlDock(); else wlTell(); // (a number being typed stays)
}
// one tile, or several, changed: only they, their headings and the dock follow, so the wall never jumps
function wlPaint() {
  const gs = wlGroups(), m = wlQ(".wl-main");
  m.querySelectorAll(".wl-t:not(.have)").forEach((t) => { const on = WL.step === "who" ? WL.picks.has(Number(t.dataset.wlK)) : WL.sel.has(t.dataset.wlK); if (t.classList.contains("on") !== on) { t.classList.toggle("on", on); t.setAttribute("aria-pressed", String(on)); } });
  m.querySelectorAll(".wl-g").forEach((g, i) => { if (gs[i]) { const b = g.querySelector(".wl-gb"), a = b.contains(document.activeElement); b.innerHTML = wlHeadBtn(gs[i][1]); if (a && b.firstElementChild) b.firstElementChild.focus({preventScroll: true}); } });
  WL.html = ""; wlDock(); if (WL.step === "who") wlDraft();
}
const wlMark = (x, on) => { const set = WL.step === "who" ? WL.picks : WL.sel, k = WL.step === "who" ? x.no : x.k; if (on) set.add(k); else set.delete(k); };
function wlTap(k, range) {
  const all = wlGroups().flatMap((g) => g[1]), i = all.findIndex((x) => x.k === k), x = all[i]; if (!x) return;
  if (!wlFree(x)) { const s = wlHas(x.no); wlSay(x.n + " is already on your roster" + (s.level ? ", at Lv " + s.level : "") + ". Levels is step 2."); return; }
  const on = !wlOn(x), j = range && WL.last != null ? all.findIndex((y) => y.k === WL.last) : -1;
  (j >= 0 ? all.slice(Math.min(i, j), Math.max(i, j) + 1).filter(wlFree) : [x]).forEach((y) => wlMark(y, on));
  WL.last = k; wlSay(""); wlPaint();
}

/* ---------- open and close ---------- */
function wlOpen() {
  if (WL.on || S.readOnly || VIEWING() || S.dbState !== "ok" || !S.loaded.servants) return;
  try { const v = JSON.parse(lsGet(WL_KEY) || "[]"); WL.picks = new Set((Array.isArray(v) ? v : []).filter((no) => ATLAS_BY_NO.has(no) && !wlHas(no))); } catch (e) { WL.picks = new Set(); }
  Object.assign(WL, {on: true, step: "who", q: "", cls: "", r: "", show: "", last: null, back: document.activeElement, html: ""}); WL.sel.clear();
  wlEl.hidden = false; document.documentElement.classList.add("wl-on");
  try { history.pushState({wall: 1}, "", location.hash); } catch (e) {}
  wlSay(WL.picks.size ? "You tapped " + plural(WL.picks.size, "servant") + " last time and didn't add " + (WL.picks.size === 1 ? "it" : "them") + " yet." : ""); wlDraw(true); wlEl.focus({preventScroll: true});
}
// (fromBack: Back closed it)
function wlClose(fromBack) {
  if (!WL.on) return;
  WL.on = false; wlEl.hidden = true; document.documentElement.classList.remove("wl-on"); wlQ(".wl-main").innerHTML = WL.html = "";
  if (!fromBack) try { if (history.state && history.state.wall) history.back(); } catch (e) {}
  const b = WL.back && WL.back.isConnected && WL.back.offsetParent ? WL.back : document.querySelector(`#view-${S.tab} [data-action="wl-open"]`); WL.back = null;
  if (b) b.focus({preventScroll: true});
}
window.addEventListener("popstate", (e) => { if (WL.on && !(e.state && e.state.wall)) wlClose(true); });

/* ---------- wiring ---------- */
wlEl.addEventListener("click", (e) => {
  const t = e.target.closest("button"); if (!t) return;
  const d = t.dataset;
  if (d.wlK != null) { wlTap(d.wlK, e.shiftKey); return; }
  if (d.wlV) {
    const k = d.wlV, v = d.v === "max" ? "max" : Number(d.v), s = WL.set, was = t.getAttribute("aria-pressed") === "true"; // (pressed again: leave it)
    if (k === "sk") s.sk = s.sk.map(() => was ? null : v); else s[k] = was ? null : v;
    wlDock(); return;
  }
  const a = d.wl;
  if (a === "close") wlClose();
  else if (a === "who" || a === "lv") { if (WL.step !== a) { Object.assign(WL, {step: a, show: "", last: null}); wlSay(""); wlDraw(true); const b = wlQ(`.wl-steps [data-wl="${a}"]`); if (b) b.focus({preventScroll: true}); } }
  else if (a === "group") { const g = wlGroups()[Number(t.closest(".wl-g").dataset.g)]; if (!g) return; const f = g[1].filter(wlFree), on = !f.every(wlOn); f.forEach((x) => wlMark(x, on)); WL.last = null; wlSay(""); wlPaint(); }
  else if (a === "clear") { (WL.step === "who" ? WL.picks : WL.sel).clear(); WL.last = null; wlPaint(); }
  else if (a === "add") wlAdd();
  else if (a === "apply") wlApply();
  else if (a === "undo") wlUndo();
  else if (a === "match") { wlClose(true); try { history.replaceState(null, "", location.hash); } catch (er) {} S.tab = "past"; PC.view = "servants"; PC.review = true; PC.all = false; renderChrome(); syncPageTheme(); renderPast(); window.scrollTo({top: 0}); }
});
let wlT = 0;
wlEl.addEventListener("input", (e) => {
  const t = e.target, d = t.dataset;
  if (d.wlQ != null) { WL.q = t.value.slice(0, 80); WL.last = null; clearTimeout(wlT); wlT = setTimeout(() => { wlGrid(true); wlTell(); }, 120); }
  else if (d.wlN) {
    const k = d.wlN, n = num(t.value);
    WL.set[k] = n == null ? null : clamp(Math.round(n), k === "lv" ? 1 : 0, Number(t.max));
    if (k === "lv") wlEl.querySelectorAll('[data-wl-v="lv"]').forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.v === String(WL.set.lv))));
    wlTell();
  }
});
wlEl.addEventListener("change", (e) => {
  const t = e.target, d = t.dataset;
  if (d.wlF) { WL[d.wlF] = t.value; WL.last = null; wlGrid(true); wlTell(); }
  else if (d.wlS) { WL.set[d.wlS.slice(0, 2)][Number(d.wlS[2])] = num(t.value); wlDock(); }
  else if (d.wlN) { const v = WL.set[d.wlN]; t.value = v == null || v === "max" ? "" : v; }
  else if (d.wlUp != null) { WL.up = t.checked; wlTell(); }
});
wlEl.addEventListener("toggle", (e) => { if (e.target.matches(".wl-more")) WL.more = e.target.open; }, true);
wlEl.addEventListener("keydown", (e) => {
  if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); wlClose(); return; }
  if (e.key !== "Tab") return;
  const all = [...wlEl.querySelectorAll("button:not(:disabled), input, select, summary")].filter((x) => x.offsetParent), a = all[0], z = all[all.length - 1];
  if (e.shiftKey && (document.activeElement === a || document.activeElement === wlEl)) { e.preventDefault(); z.focus(); } else if (!e.shiftKey && document.activeElement === z) { e.preventDefault(); a.focus(); }
});
window.__fgiWall = {state: () => ({step: WL.step, picks: [...WL.picks], sel: [...WL.sel], undo: WL.undo.length, set: WL.set})}; // for the tests
// @end part
