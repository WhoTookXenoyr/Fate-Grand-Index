/* ================= Quests: a page for any quest (item 25 of the road to 1.0, approved by Noyr on 2 Jan 2027) =================
   "Any quest with its waves, HP, classes, drops and who in your roster fits."
   - Two places it comes from. The quests you can farm now (free, daily and Advanced Quests, the event that's on) are in a file
     of ours, made by tools/fetch_quests.py (its comment says what a quest's record holds) and fetched only when something
     needs a quest, so the page itself stays as light as it was. Every other battle (story, Interludes, old events) is asked
     of Atlas Academy when you open it; qpSmall makes the same record of it.
   - For other pages (where to farm, item 16, and the turn finder, item 26): `await qpData()` gives {items, q, by}, qpDrops(q)
     what a run gives on average, qpPhase(q) the waves as the Story page and the NP damage calculator read them, and
     qpFit(q) who on your list fits.
   - Who fits is worked out with the NP damage calculator: one NP with no buffs against every wave, lowest roll. What's still
     missing is said as a multiplier ("×1.6"), because that's what buffs are. Servants of your own can't enter a real quest,
     so they aren't in it.
   - Addresses: #quests, and #quest/<id> or #quest/<id>/<battle>. The page is one tab ("quests") either way (navHash). */
const QP_FILES = @@questfiles@@, QP_V = 1, QP_STATIC = "https://static.atlasacademy.io/";
const QP = {id: 0, ph: 0, q: "", drop: "", cls: "", open: new Set(), all: new Set(), y: 0, was: false, data: null, err: false, one: {}, oneErr: {}, war: "", wars: null, warQ: {}, warErr: "", more: false, fitAll: false, focus: false};

/* ---------- the data ---------- */
let qpAsk = null;
// every quest you can farm now: {items: {id: [name, picture, kind, number]}, q: [records], by: Map(id → record)}
function qpData() {
  if (QP.data) return Promise.resolve(QP.data);
  if (!qpAsk) qpAsk = (async () => {
    const r = RG.id === "jp" ? "jp" : "na", site = location.protocol === "file:" ? "https://fategrandindex.com/" : "";
    let d = null;
    // (the downloaded page asks the site, whose newest file may be newer than this page's)
    for (const u of site ? ["data/quests-" + r + ".json"] : [QP_FILES[r], "data/quests-" + r + ".json"]) {
      if (!u || d) continue;
      try { const x = await fetch(site + u); if (x.ok) d = await x.json(); } catch (e) {}
    }
    if (!d || d.v !== QP_V || !Array.isArray(d.q)) throw new Error("no quests");
    return (QP.data = {items: d.items || {}, q: d.q, by: new Map(d.q.map((q) => [q.id, q]))});
  })().finally(() => { qpAsk = null; });
  return qpAsk;
}
const QP_OUT = /^(unknown|canBeInBattle|(notB|b)asedOnServant|class[A-Z]\w*|attribute[A-Z]\w*)$/;
const qpTraits = (l) => (l || []).map((t) => t && t.name).filter((t) => t && !QP_OUT.test(t)), qpLine = (s) => String(s || "").replace(/\s+/g, " ").trim();
const qpPath = (u) => typeof u === "string" && u.startsWith(QP_STATIC) ? u.slice(QP_STATIC.length) : "";
// Atlas Academy's answer for one battle as our record: the same as small() in tools/fetch_quests.py (the tests compare them)
function qpSmall(d) {
  const r4 = (v, n) => Number(v.toFixed(n));
  const st = (d.stages || []).map((sg) => {
    const es = sg.enemies || [], later = new Map(es.filter((e) => e.deck === "shift").map((e) => [e.npcId, e]));
    const one = (e) => {
      const s = e.svt || {}, o = {n: qpLine(e.name || s.name), c: s.className || "", a: s.attribute || "", hp: e.hp || 0, atk: e.atk || 0, lv: e.lv || 0, ct: e.chargeTurn || 0, role: e.roleType || "", sid: s.id || 0, f: qpPath(s.face), tr: qpTraits(e.traits)};
      const bars = ((e.enemyScript && e.enemyScript.shift) || []).filter((i) => later.has(i)).map((i) => later.get(i).hp), td = ((e.serverMod && e.serverMod.tdRate) || 1000) / 1000;
      if (bars.length) o.bars = bars;
      if (td !== 1) o.td = r4(td, 3);
      return o;
    };
    const on = (k) => es.filter((e) => e.deck === k).sort((a, b) => (a.deckId || 0) - (b.deckId || 0)).map(one), w = {e: on("enemy")}, call = on("call");
    if (call.length) w.call = call;
    return w;
  }).filter((w) => w.e.length || w.call);
  const drops = (d.drops || []).filter((x) => x.dropCount && x.runs).sort((a, b) => a.objectId - b.objectId || a.num - b.num);
  const o = {id: d.id, w: d.warId || 0, wn: qpLine(d.warLongName), n: qpLine(d.name), sp: qpLine(d.spotName), ap: d.consume || 0, lv: String(d.recommendLv || ""), bond: d.bond || 0, exp: d.exp || 0, ph: d.phase || 1, from: d.openedAt || 0,
    cls: d.className || [], fld: qpTraits(d.individuality), nv: Math.max(1, (d.availableEnemyHashes || []).length), runs: Math.max(0, ...drops.map((x) => x.runs)), d: drops.map((x) => [x.objectId, x.num, r4(x.dropCount / x.runs, 4)]), st: st};
  const pod = (d.consumeItem || []).reduce((n, x) => n + (x.item && x.item.id === 49 ? x.amount || 0 : 0), 0), day = (d.releaseConditions || []).find((c) => c.type === "weekdays");
  if (pod) o.pod = pod;
  if ((d.flags || []).includes("dropFirstTimeOnly")) o.once = 1;
  if (day) o.day = [0, 1, 2, 3, 4, 5, 6].filter((i) => day.targetId >> (i + 1) & 1);
  const hint = (d.hints || []).map((h) => String(h.message || "").trim()).join("\n").trim(); if (hint) o.hint = hint;
  return o;
}
// one battle from Atlas Academy: {q: its record, phs: the quest's battles, items: the names of what it drops}
async function qpLive(id, ph) {
  const key = "quest:" + id + "-" + (ph || 0), had = await kv.get(key);
  if (had && had.v === QP_V && Date.now() - had.at < 7 * 86400e3) return had;
  try {
    const head = await evJSON(EV_NICE + "quest/" + id + EV_LANG), phs = head.phasesWithEnemies || [], at = ph && phs.includes(ph) ? ph : phs[phs.length - 1];
    if (!at) return {v: QP_V, at: Date.now(), q: null, n: qpLine(head.name), phs: [], items: {}};
    const q = qpSmall(await evJSON(EV_NICE + "quest/" + id + "/" + at + EV_LANG)), items = {}, file = q.d.length ? ((await qpData().catch(() => null)) || {}).items || {} : {}, need = [...new Set(q.d.map((x) => x[0]))].filter((i) => !file[i]);
    // (what our file doesn't name is asked too; without an answer the waves still show, and it's asked again next time)
    let its = {}, names = {}, ok = true; try { if (need.length) its = await evItems(); const l = need.filter((i) => !its[i]); if (l.length) names = await evNames(l); } catch (e) { ok = false; }
    q.d.forEach((x) => {
      if (file[x[0]]) { items[x[0]] = file[x[0]]; return; }
      const i = its[x[0]], s = names[x[0]], ember = Math.floor(x[0] / 100000) === 97;
      items[x[0]] = i ? [i[0], qpPath(i[1]) || i[1], i[2], 0] : s ? [s[1], qpPath(s[3]) || s[3], s[4] === "ce" ? "ce" : ember ? "exp" : "svt", ember ? s[2] : s[0]] : ["Item " + x[0], "", "", 0];
    });
    const out = {v: QP_V, at: Date.now(), q: q, phs: phs, items: items}; if (ok) await kv.set(key, out); return out;
  } catch (e) { if (had && had.v === QP_V) return had; throw e; }
}

/* ---------- a quest's numbers ---------- */
const qpNow = () => window.__qpNow || Date.now() / 1000; // (the tests set the clock)
const qpOpen = (q) => !q.to || q.to > qpNow();
// what one run gives on average, materials first: [{k: item id or "qp" or "exp5", n name, ic picture, t kind, no, avg, ap: AP for one}]
function qpDrops(q, items) {
  const m = new Map(), I = items || (QP.data && QP.data.items) || {};
  (q.d || []).forEach(([id, num, rate]) => {
    const it = I[id] || ["Item " + id, "", "", 0], exp = it[2] === "exp", k = id === 1 ? "qp" : exp ? "exp" + it[3] : String(id);
    const was = m.get(k); if (was) was.avg += num * rate; else m.set(k, {k: k, n: id === 1 ? "QP" : exp ? `${it[3]}★ embers` : MAT_BY_ID.has(id) ? MAT_BY_ID.get(id)[1] : it[0], ic: it[1], t: it[2], no: it[3], avg: num * rate});
  });
  const rank = (x) => x.k === "qp" ? 5 : x.t === "exp" ? 4 : MAT_BY_ID.has(Number(x.k)) ? 1 : x.t === "ce" ? 3 : 2, tier = {g: 0, s: 1, b: 2, x: 3}, ti = (x) => { const a = MAT_BY_ID.get(Number(x.k)); return a ? (tier[a[3]] != null ? tier[a[3]] : 4) : 5; };
  const l = [...m.values()]; l.forEach((x) => { x.ap = x.avg > 0 && q.ap ? q.ap / x.avg : 0; });
  return l.sort((a, b) => rank(a) - rank(b) || ti(a) - ti(b) || (b.no || 0) - (a.no || 0) || Number(a.k) - Number(b.k));
}
// its waves the way waveHTML (32-story.js), the damage calculator and Battle read them
const qpPhases = new WeakMap();
function qpPhase(q) {
  if (qpPhases.has(q)) return qpPhases.get(q);
  const one = (e) => ({n: e.n, c: liveCls(e.c), a: ATTR_N[e.a] || "", hp: e.hp, atk: e.atk, bars: e.bars || [], td: e.td || 1, f: e.f ? QP_STATIC + e.f : "", sid: e.sid, lv: e.lv, ct: e.ct, role: e.role, tr: (e.tr || []).filter((t) => !TRAIT_SKIP.test(t)).map(traitWords)});
  const p = {cls: (q.cls || []).map(liveCls), fld: (q.fld || []).map((t) => traitWords(String(t).replace(/^field(?=[A-Z])/, ""))), st: q.st.map((w, i) => ({w: i + 1, e: w.e.map(one), call: (w.call || []).map(one)}))};
  qpPhases.set(q, p); return p;
}
const qpHp = (e) => e.hp + (e.bars || []).reduce((a, b) => a + b, 0);

/* ---------- who fits ----------
   For a servant whose NP hits everyone: for every wave, what the NP's damage has to be multiplied by to clear it alone (the
   enemy that needs most decides; 1 or less: it clears). An NP can only break one HP bar, so for an enemy with more bars it's
   the first. For one whose NP hits a single enemy: the same for the quest's toughest enemy. */
const QP_FITS = {id: null, sig: "", list: null};
function qpFit(q) {
  const ph = qpPhase(q), all = ph.st.map((w) => w.e).filter((l) => l.length); if (!all.length) return {farm: [], boss: [], big: null};
  let big = null, bigW = 0; all.forEach((l, i) => l.forEach((e) => { if (!big || qpHp(e) > qpHp(big)) { big = e; bigW = i; } }));
  const farm = [], boss = [];
  owned().forEach((s) => {
    if (s.custom) return;
    const np = npcNp(s); if (!np || np.none || npcBaseAtk(s) == null) return;
    const a = atlasOf(s), tgt = s.npTarget || (a && a.np && a.np.tg) || ""; if (/support/i.test(tgt)) return;
    const hit = (e) => { const r = npcCalc(s, np, {lv: clamp(num(s.npLevel) || 1, 1, 5), oc: 1, se: traitHit(np, e), auto: true, atk: 0, def: 0, card: 0, np: 0, pow: 0, dp: 0, ecls: e.c, eattr: e.a}, AFF_CLASSES.includes(e.c) ? e.c : "Shielder"); return r ? r.min : 0; };
    if (/aoe/i.test(tgt)) {
      const w = all.map((l) => Math.max(...l.map((e) => e.hp / Math.max(1, hit(e))))), se = all.some((l) => l.some((e) => traitHit(np, e)));
      farm.push({s: s, w: w, se: se, score: w.reduce((t, f) => t + Math.min(1, 1 / f), 0) / w.length, need: Math.max(...w)});
    } else { const d = hit(big); if (d > 0) boss.push({s: s, dmg: d, need: big.hp / d, se: traitHit(np, big)}); }
  });
  farm.sort((x, y) => y.score - x.score || x.need - y.need); boss.sort((x, y) => x.need - y.need);
  return {farm: farm, boss: boss, big: big, bigW: bigW};
}
// (worked out again only when the quest or your list changed)
function qpFitOf(q) {
  const sig = S.servants.length + "|" + JSON.stringify(S.servants.map((s) => [s.id, s.level, s.npLevel, s.atk, s.fouAtk, s.wish, s.stage, s.ce]));
  if (QP_FITS.q !== q || QP_FITS.sig !== sig) Object.assign(QP_FITS, {q: q, sig: sig, list: qpFit(q)});
  return QP_FITS.list;
}

/* ---------- words and pictures ---------- */
const qpImg = (p) => !p ? "" : /^https?:/.test(p) ? p : QP_STATIC + p;
const qpIc = (x) => x.ic ? `<img src="${esc(qpImg(x.ic))}" alt="" loading="lazy" decoding="async">` : `<i class="qp-noic" aria-hidden="true"></i>`;
const qpAvg = (v) => v >= 1000 ? fmt(Math.round(v)) : v >= 10 ? v.toFixed(1) : v >= .1 ? v.toFixed(2) : v.toFixed(3);
const qpAp = (v) => v >= 100 ? fmt(Math.round(v)) : v.toFixed(1);
const QP_DAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const qpToday = () => new Date((qpNow() + (RG.id === "jp" ? 9 * 3600 : 0)) * 1000).getUTCDay(); // a day starts at 00:00 UTC on NA, 00:00 in Japan on JP
const qpList = (l) => l.length > 1 ? l.slice(0, -1).join(", ") + " and " + l[l.length - 1] : l[0] || "";
const qpWhen = (t) => new Date(t * 1000).toLocaleString("en-GB", {day: "numeric", month: "short", hour: "2-digit", minute: "2-digit"});
const qpCost = (q) => (q.ap ? q.ap + " AP" : "No AP") + (q.pod ? ` + ${plural(q.pod, "Storm Pod")}` : "");
const qpWar = (q) => { const c = STORY_BY.get(q.w); return c ? c.n : q.w === 1002 ? "Daily Quests" : q.w === 1006 ? "Advanced Quests" : q.w === 1007 ? "Azrael's Mausoleum" : q.wn || "Other quests"; };
const qpMul = (f) => f <= 1 ? "clears" : "×" + (f >= 10 ? Math.round(f) : (Math.ceil(f * 10) / 10).toFixed(1));

/* ---------- the list ---------- */
// the groups, in the order that's useful: what's on now, then what you farm most, then the chapters, newest first
function qpGroups(list) {
  const by = new Map(); list.forEach((q) => { const l = by.get(q.w); if (l) l.push(q); else by.set(q.w, [q]); });
  const out = [], rest = [];
  by.forEach((l, w) => {
    const c = STORY_BY.get(w), ev = !c && l.some((q) => q.ev), all = QP.data.q.filter((q) => q.w === w).length;
    if (!c && w !== 401 && (w < 1000 || w > 1999) && all < 5 && !l.some((q) => q.to)) { rest.push(...l); return; }
    const end = ev ? Math.max(...l.map((q) => q.to || 0)) : 0;
    out.push({k: String(w), n: qpWar(l[0]), l: l, s: end ? `until ${qpWhen(end)}` : "", o: end ? 0 : w === 401 ? 1 : w === 1002 ? 2 : c ? 5 : w === 1006 ? 4 : 3, i: c ? -chIdx(w) : w});
  });
  if (rest.length) out.push({k: "rest", n: "Memorial battles", l: rest, s: "", o: 6, i: 0});
  return out.sort((a, b) => a.o - b.o || a.i - b.i);
}
const qpOn = () => !!(nick(QP.q) || QP.drop || QP.cls);
function qpMatches() {
  const t = nick(QP.q), day = qpToday();
  const l = QP.data.q.filter((q) => {
    if (!qpOpen(q)) return false;
    if (QP.cls && !qpPhase(q).cls.includes(QP.cls)) return false;
    if (QP.drop && (q.once || !qpDrops(q).some((x) => x.k === QP.drop))) return false;
    if (!t) return true;
    if (q.find == null) q.find = nick([q.n, q.sp, q.wn, qpWar(q)].join(" ")) + " " + [...new Set(q.st.flatMap((w) => w.e.map((e) => nick(e.n))))].join(" ");
    return q.find.includes(t);
  });
  if (QP.drop) { const ap = new Map(l.map((q) => [q, qpDrops(q).find((x) => x.k === QP.drop).ap])); l.sort((a, b) => ap.get(a) - ap.get(b)); }
  else if (!qpOn()) l.sort((a, b) => a.w === 1002 && b.w === 1002 ? !!(b.day && b.day.includes(day)) - !!(a.day && a.day.includes(day)) : 0);
  return l;
}
function qpRow(q) {
  const ds = qpDrops(q).filter((x) => x.k !== "qp" && x.t !== "exp"), pick = QP.drop && qpDrops(q).find((x) => x.k === QP.drop), show = (ds.length ? ds : qpDrops(q)).slice(0, 7), ph = qpPhase(q);
  const day = q.day ? q.day.includes(qpToday()) ? `<i class="qp-tag on">Open today</i>` : `<i class="qp-tag">${qpList(q.day.filter((d) => d % 6).map((d) => QP_DAYS[d].slice(0, 3)).concat("weekend"))}</i>` : "";
  return `<li><a class="qp-row" href="#quest/${q.id}" data-qp="${q.id}"><span class="qp-n"><b>${esc(q.n)}</b><small>${[q.w === 1002 || q.w === 1006 ? "" : esc(q.sp), QP.drop || QP.q ? esc(qpWar(q)) : "", qpCost(q), q.lv ? "Lv " + esc(q.lv) : ""].filter(Boolean).join(" · ")}</small></span>
    <span class="qp-cl">${day}${ph.cls.slice(0, 5).map(clsChip).join("")}</span>
    ${pick ? `<span class="qp-pick">${qpIc(pick)}<span><b>${pick.ap ? qpAp(pick.ap) + " AP each" : "free"}</b><small>${qpAvg(pick.avg)} a run${q.runs < 200 ? `, from only ${q.runs} runs` : ""}</small></span></span>` : `<span class="qp-dr" aria-label="Drops: ${esc(show.map((x) => x.n).join(", "))}">${show.map((x) => `<span title="${esc(x.n)}">${qpIc(x)}</span>`).join("")}</span>`}</a></li>`;
}
function qpResultsHTML() {
  const l = qpMatches(), on = qpOn();
  if (!l.length) return `<p class="tr-none">No quest you can farm now matches that.</p>`;
  const cut = (k, rows, n) => QP.all.has(k) || rows.length <= n ? "" : `<button type="button" class="btn ghost sm" data-qp-all="${esc(k)}">Show all ${rows.length}</button>`;
  if (on) { const n = QP.all.has("find") ? l.length : 40; return `<p class="qp-count" role="status">${plural(l.length, "quest")}${QP.drop ? ", the least AP for one first" : ""}</p><ul class="qp-l">${l.slice(0, n).map(qpRow).join("")}</ul>${cut("find", l, 40)}`; }
  return qpGroups(l).map((g) => `<details class="qp-g" data-g="${esc(g.k)}"${QP.open.has(g.k) ? " open" : ""}><summary><b>${esc(g.n)}</b><small>${plural(g.l.length, "quest")}${g.s ? " · " + esc(g.s) : ""}</small></summary>${QP.open.has(g.k) ? `<ul class="qp-l">${g.l.map(qpRow).join("")}</ul>` : ""}</details>`).join("");
}
function qpDropOptions() {
  const seen = new Map(); QP.data.q.forEach((q) => { if (qpOpen(q) && !q.once) qpDrops(q).forEach((x) => seen.set(x.k, x)); });
  const g = [["Gold materials", (x, m) => m && m[3] === "g"], ["Silver materials", (x, m) => m && m[3] === "s"], ["Bronze materials, gems and pieces", (x, m) => m], ["Everything else", () => true]], left = [...seen.values()];
  return g.map(([t, f]) => { const l = left.filter((x) => f(x, MAT_BY_ID.get(Number(x.k)))); l.forEach((x) => left.splice(left.indexOf(x), 1)); l.sort((a, b) => a.n.localeCompare(b.n)); return l.length ? `<optgroup label="${t}">${l.map((x) => `<option value="${esc(x.k)}"${QP.drop === x.k ? " selected" : ""}>${esc(x.n)}</option>`).join("")}</optgroup>` : ""; }).join("");
}
function qpListHTML() {
  if (!QP.data) return QP.err ? `<section class="d-sec"><h2>Quests</h2><div class="st-msg"><p>${navigator.onLine === false ? "You're offline, and the quests aren't saved in this browser." : "The quests couldn't be loaded."}</p><button type="button" class="btn sm" data-qp-retry>Try again</button></div></section>` : `<div class="skeleton" style="height:320px"></div>`;
  const n = QP.data.q.filter(qpOpen).length, cl = [...new Set(QP.data.q.flatMap((q) => qpPhase(q).cls))].sort((a, b) => STORY_CLASSES.indexOf(a) - STORY_CLASSES.indexOf(b));
  return `<section class="d-sec qp-head"><p class="qp-lead">${n} quests you can farm on ${RGN} right now. Open one for its waves, its drops and who on ${S.readOnly ? "this" : "your"} list fits.</p>
      <div class="qp-tools"><input type="search" class="qp-q" data-qp-q value="${esc(QP.q)}" placeholder="Find a quest, place or enemy" aria-label="Find a quest, place or enemy">
        <label><span>Drops</span><select data-qp-f="drop"><option value="">Anything</option>${qpDropOptions()}</select></label>
        <label><span>Enemy class</span><select data-qp-f="cls"><option value="">Any</option>${cl.map((c) => `<option${QP.cls === c ? " selected" : ""}>${esc(c)}</option>`).join("")}</select></label>
        ${qpOn() ? `<button type="button" class="btn ghost sm" data-qp-clear>Clear</button>` : ""}</div></section>
    <div id="qp-results">${qpResultsHTML()}</div>${qpMoreHTML()}
    <p class="qp-foot">Waves and drops are what players recorded, from <a href="https://apps.atlasacademy.io/db/${RGN}" target="_blank" rel="noopener">Atlas Academy</a>.</p>`;
}

/* ---------- every other battle ---------- */
function qpMoreHTML() {
  let body = "";
  if (QP.more) {
    const W = QP.wars, sel = (w, n) => `<option value="${w}"${String(w) === QP.war ? " selected" : ""}>${esc(n)}</option>`, L = QP.war && QP.warQ[QP.war];
    const other = W ? W.filter((x) => !STORY_BY.has(x[0])) : [], misc = other.filter((x) => x[0] > 1000 && x[0] < 2000), ev = other.filter((x) => x[0] > 7999 && x[0] < 10000);
    body = `<p class="qp-note">Names of story battles can give things away, so careful with chapters you haven't read.</p>
      <label class="qp-war"><span>Chapter or event</span><select data-qp-war><option value="">Pick one</option><optgroup label="Story">${STORY_CH.slice().reverse().map((c) => sel(c.id, c.n)).join("")}</optgroup>
        ${misc.length ? `<optgroup label="Interludes and more">${misc.map((x) => sel(x[0], x[1])).join("")}</optgroup>` : ""}${ev.length ? `<optgroup label="Events, newest first">${ev.map((x) => sel(x[0], x[1])).join("")}</optgroup>` : ""}</select></label>
      ${QP.warErr ? `<div class="st-msg"><p>Atlas Academy didn't answer.</p><button type="button" class="btn sm" data-qp-retry>Try again</button></div>` : !QP.war ? "" : !L ? `<div class="skeleton" style="height:120px"></div>` : !L.length ? `<p class="tr-none">No battles here.</p>`
        : `<ul class="qp-l qp-other">${(QP.all.has("war") ? L : L.slice(0, 60)).map((q) => `<li><a class="qp-row" href="#quest/${q[0]}/${q[2][0]}" data-qp="${q[0]}" data-ph="${q[2][0]}"><span class="qp-n"><b>${esc(q[1])}</b><small>${[q[5] && esc(q[5]), q[4] + " AP", q[3] && q[3] !== "0" ? "Lv " + esc(q[3]) : "", q[2].length > 1 ? q[2].length + " battles" : ""].filter(Boolean).join(" · ")}</small></span></a></li>`).join("")}</ul>${QP.all.has("war") || L.length <= 60 ? "" : `<button type="button" class="btn ghost sm" data-qp-all="war">Show all ${L.length}</button>`}`}`;
  }
  return `<details class="qp-g qp-else" data-g="else"${QP.more ? " open" : ""}><summary><b>Every other battle</b><small>story, Interludes and old events</small></summary>${body}</details>`;
}
async function qpWars() {
  if (QP.wars) return;
  let w = await kv.get("quest:wars");
  if (!w || Date.now() - w.at > 86400e3) try {
    const d = await evJSON(LIVE_API + liveFile("basic_war.json"));
    w = {at: Date.now(), l: d.map((x) => [x.id, qpLine(liveText(x.eventName || x.longName || x.name))]).filter((x) => x[1] && x[1] !== "-").sort((a, b) => b[0] - a[0])}; await kv.set("quest:wars", w);
  } catch (e) {}
  if (w) { QP.wars = w.l; qpPaintMore(); }
}
async function qpWarLoad(w) {
  QP.war = w; QP.warErr = ""; QP.all.delete("war"); qpPaintMore(); if (!w || QP.warQ[w]) return;
  const key = "quest:war:" + w; let d = await kv.get(key);
  if (!d || Date.now() - d.at > 7 * 86400e3) try {
    const x = await evJSON(EV_NICE + "war/" + w + EV_LANG), l = [];
    (x.spots || []).forEach((sp) => (sp.quests || []).forEach((q) => { const ph = q.phasesWithEnemies || [], n = qpLine(liveText(q.name)); if (ph.length && n) l.push([q.id, n, ph, String(q.recommendLv || ""), q.consume || 0, qpLine(liveText(sp.name)).replace(/^-$/, ""), q.priority || 0]); }));
    l.sort((a, b) => b[6] - a[6] || a[0] - b[0]); d = {at: Date.now(), l: l}; await kv.set(key, d);
  } catch (e) { if (!d) { if (QP.war === w) { QP.warErr = w; qpPaintMore(); } return; } }
  QP.warQ[w] = d.l; if (QP.war === w) qpPaintMore();
}
function qpPaintMore() { const el = document.querySelector("#quests .qp-else"); if (!el || QP.id) return; const f = el.contains(document.activeElement) && document.activeElement.matches("[data-qp-war]"); el.outerHTML = qpMoreHTML(); if (f) { const s = document.querySelector("#quests [data-qp-war]"); if (s) s.focus({preventScroll: true}); } }

/* ---------- one quest ---------- */
function qpDropHTML(x, q) {
  const short = MAT_BY_ID.has(Number(x.k)) ? matShort(x.k) : 0, runs = short && x.avg ? Math.ceil(short / x.avg) : 0;
  const name = x.t === "ce" && CE_BY_NO.has(x.no) ? `<button type="button" class="linkish" data-action="ce-open" data-no="${x.no}">${esc(x.n)}</button>` : esc(x.n);
  return `<li>${qpIc(x)}<span class="qp-dn"><b>${name}</b>${q.once ? "" : `<small>${x.k === "qp" || !x.ap ? "" : qpAp(x.ap) + " AP each"}</small>`}${!q.once && short ? `<small class="qp-short">${fmt(short)} short, about ${plural(runs, "run").replace(/^\d+/, fmt(runs))}</small>` : ""}</span>${q.once ? "" : `<span class="qp-avg"><b>${qpAvg(x.avg)}</b><small>a run</small></span>`}</li>`;
}
function qpDropsHTML(q, items) {
  const l = qpDrops(q, items);
  if (!l.length) return `<p class="tr-none">No drops recorded for this one.</p>`;
  if (!S.readOnly) try { evPrefFresh(); matNeeds(); } catch (e) {}
  return `<ul class="qp-drops">${l.map((x) => qpDropHTML(x, q)).join("")}</ul><p class="qp-note">${q.once ? "These drop once, with the first clear." : `Averages over ${fmt(q.runs)} recorded runs, without drop bonuses.${l.some((x) => MAT_BY_ID.has(Number(x.k)) && matShort(x.k)) ? " What you're short on is counted on the Materials page." : ""}`}</p>`;
}
function qpFitHTML(q) {
  const f = qpFitOf(q), n = QP.fitAll ? 40 : 6;
  if (!owned().length) return `<p class="tr-none">Your list is empty. Add your servants, and this shows who fits here.</p>`;
  if (!f.farm.length && !f.boss.length) return `<p class="tr-none">Nobody on ${S.readOnly ? "this" : "your"} list has ATK and an NP Damage row filled in yet, so there's nothing to compare.</p>`;
  const waves = qpPhase(q).st.filter((w) => w.e.length), who = (x, sub, res) => `<li><button type="button" class="qp-sv" data-action="goto" data-id="${esc(x.s.id)}">${iconHTML(x.s, "sm")}<span class="qp-svm"><b>${nmHTML(x.s)}</b><small>${esc(x.s.cls || "")} · NP${num(x.s.npLevel) || 1}${x.s.level ? " · Lv " + esc(String(x.s.level)) : ""}${x.se ? " · NP bonus damage" : ""}</small></span>${res}</button></li>`;
  const farm = f.farm.slice(0, n).map((x) => who(x, "", `<span class="qp-ws">${x.w.map((v, i) => `<i class="${v <= 1 ? "ok" : v <= 2 ? "near" : ""}"><small>${waves.length > 1 ? "Wave " + waves[i].w : "Wave"}</small>${qpMul(v)}</i>`).join("")}</span>`)).join("");
  const boss = f.boss.slice(0, n).map((x) => who(x, "", `<span class="qp-ws"><i class="${x.need <= 1 ? "ok" : x.need <= 2 ? "near" : ""}"><small>${fmt(Math.round(x.dmg))}</small>${qpMul(x.need)}</i></span>`)).join("");
  const more = Math.max(f.farm.length, f.boss.length) > 6;
  return `<div class="qp-fits">${farm ? `<div><h4>For whole waves</h4><ol class="qp-fit">${farm}</ol></div>` : ""}${boss && f.big ? `<div><h4>For ${esc(f.big.n)} <small>wave ${waves[f.bigW].w}, ${fmt(f.big.hp)} HP${f.big.bars.length ? " in the first bar" : ""}</small></h4><ol class="qp-fit">${boss}</ol></div>` : ""}</div>
    ${more ? `<button type="button" class="btn ghost sm" data-qp-fits>${QP.fitAll ? "Show fewer" : "Show more"}</button>` : ""}
    <p class="qp-note"><b>×1.6</b> means the NP needs 1.6 times its damage from buffs to clear that wave by itself, on its lowest roll. It counts level, NP level, class, attribute and the Craft Essence they wear, and no skills.${qpPhase(q).st.some((w) => w.e.some((e) => e.bars.length)) ? " An NP can only break one HP bar at a time." : ""}</p>`;
}
function qpPageHTML() {
  const back = `<button type="button" class="btn ghost sm qp-back" data-qp-back>‹ All quests</button>`, b = qpCur();
  if (!b) return back + (QP.oneErr[QP.id + "-" + QP.ph] ? `<div class="st-msg"><p>${navigator.onLine === false ? "You're offline, and this quest isn't saved in this browser." : "This quest couldn't be loaded from Atlas Academy."}</p><button type="button" class="btn sm" data-qp-retry>Try again</button></div>` : `<div class="skeleton" style="height:420px"></div>`);
  if (!b.q) return back + `<section class="d-sec"><h2>${esc(b.n || "This quest")}</h2><p class="tr-none">Nobody recorded a battle for this one.</p></section>`;
  const q = b.q, ph = qpPhase(q), es = fightEnemies(ph), hp = es.reduce((n, e) => n + e.tot, 0), by = new Map(); es.forEach((e) => by.set(e.c, (by.get(e.c) || 0) + e.tot));
  const cls = [...by].sort((x, y) => y[1] - x[1]), good = classAdvice(ph).filter((x) => x.off > 1.05).slice(0, 4), dt = (k, v) => v ? `<div><dt>${k}</dt><dd>${v}</dd></div>` : "";
  const place = [q.sp && q.sp !== "-" && !(q.w === 1002 || q.w === 1006) ? esc(q.sp) : "", STORY_BY.has(q.w) ? esc(STORY_BY.get(q.w).ln) : esc(qpWar(q))].filter(Boolean).join(" · ");
  const open = q.day ? `Open on ${qpList(q.day.filter((d) => d % 6).map((d) => QP_DAYS[d]).concat("the weekend"))}.${q.day.includes(qpToday()) ? " <b>That's today.</b>" : ""}` : q.to ? (q.to > qpNow() ? `Open until ${qpWhen(q.to)}.` : "This quest is over.") : "";
  return `${back}<section class="d-sec qp-top"><h2 tabindex="-1">${esc(q.n)}</h2><p class="qp-place">${place}</p>${open ? `<p class="qp-open">${open}</p>` : ""}
      <dl class="qp-st">${dt("Cost", qpCost(q))}${dt("Rec. Lv", esc(q.lv === "0" ? "" : q.lv))}${dt("Bond", q.bond ? fmt(q.bond) : "")}${dt("Master EXP", q.exp ? fmt(q.exp) : "")}${dt("Enemy HP", fmt(hp))}</dl>
      ${b.phs && b.phs.length > 1 ? `<div class="st-bats" role="group" aria-label="Battles">${b.phs.map((p, i) => `<button type="button" class="st-bat${p === q.ph ? " on" : ""}" data-qp-ph="${p}" aria-pressed="${p === q.ph}">Battle ${i + 1}</button>`).join("")}</div>` : ""}
      ${S.readOnly ? "" : `<p class="qp-acts"><button type="button" class="btn sm" data-qp-battle>Try it in Battle</button></p>`}</section>
    <div class="qp-cols"><section class="d-sec qp-waves"><div class="sec-head"><h3>Enemies</h3></div>
        <div class="qp-bar" role="img" aria-label="${esc(cls.map(([c, v]) => c + " " + Math.round(v / hp * 100) + "% of the HP").join(", "))}">${cls.map(([c, v]) => `<span style="flex:${v}">${v / hp > .07 ? clsChip(c) + `<b>${Math.round(v / hp * 100)}%</b>` : ""}</span>`).join("")}</div>
        ${good.length ? `<p class="qp-good">Strong here: ${good.map((x) => `<span>${clsChip(x.c)}${esc(x.c)}</span>`).join("")}</p>` : ""}
        ${ph.fld.length ? `<p class="st-fld">Field: ${ph.fld.map(esc).join(", ")}</p>` : ""}
        ${ph.st.map((w) => waveHTML(w, ph)).join("")}
        ${q.nv > 1 ? `<p class="qp-note">The enemies here can change from run to run. This is the last line-up players recorded.</p>` : ""}</section>
      <div class="qp-side"><section class="d-sec"><div class="sec-head"><h3>Drops</h3></div>${qpDropsHTML(q, b.items)}</section>
        ${q.hint ? `<section class="d-sec"><div class="sec-head"><h3>The game's own hint</h3></div><p class="qp-hint">${esc(liveText(q.hint.replace(/\n+/g, "\u2029"))).replace(/\u2029/g, "<br>")}</p></section>` : ""}</div></div>
    <section class="d-sec qp-who"><div class="sec-head"><h3>Who fits, from ${S.readOnly ? "this" : "your"} list</h3></div>${qpFitHTML(q)}</section>
    <p class="qp-foot">From <a href="https://apps.atlasacademy.io/db/${RGN}/quest/${q.id}/${q.ph}" target="_blank" rel="noopener">this quest on Atlas Academy</a>.</p>`;
}
// what's open: {q, phs, items}, or null while it's on its way
function qpCur() {
  const q = QP.data && QP.data.by.get(QP.id);
  if (q && (!QP.ph || QP.ph === q.ph)) return {q: q, items: QP.data.items};
  return QP.one[QP.id + "-" + QP.ph] || null;
}
const qpBusy = new Set(); // (the page is drawn again while an answer is on its way: one question is enough)
async function qpOneLoad() {
  const id = QP.id, ph = QP.ph, k = id + "-" + ph; if (qpBusy.has(k)) return; qpBusy.add(k);
  try { await qpOneGet(id, ph, k); } finally { qpBusy.delete(k); }
  if (QP.id === id && QP.ph === ph) qpRender();
}
async function qpOneGet(id, ph, k) {
  if (!QP.data) { try { await qpData(); } catch (e) {} if (QP.id !== id || QP.ph !== ph) return; }
  if (!qpCur()) { try { QP.one[k] = await qpLive(id, ph); delete QP.oneErr[k]; } catch (e) { QP.oneErr[k] = 1; } }
}

/* ---------- drawing, and getting there and back ---------- */
const qpBox = () => document.getElementById("quests");
function qpRender() {
  const box = qpBox(); if (!box || S.tab !== "quests") return;
  const a = document.activeElement, inp = a && box.contains(a) ? a : null, keep = !inp ? "" : inp.matches("[data-qp-q]") ? "[data-qp-q]" : inp.dataset.qpF ? `[data-qp-f="${inp.dataset.qpF}"]` : inp.dataset.qpFits != null ? "[data-qp-fits]" : "";
  const sel = keep === "[data-qp-q]" ? [a.selectionStart, a.selectionEnd] : null;
  box.innerHTML = QP.id ? qpPageHTML() : qpListHTML();
  if (QP.id && QP.focus && qpCur()) { QP.focus = false; const h = box.querySelector(".qp-top h2"); if (h) h.focus({preventScroll: true}); }
  else if (keep) { const el = box.querySelector(keep); if (el) { el.focus({preventScroll: true}); if (sel) try { el.setSelectionRange(sel[0], sel[1]); } catch (e) {} } }
  if (QP.id) { if (!qpCur() && !QP.oneErr[QP.id + "-" + QP.ph]) qpOneLoad(); }
  else if (!QP.data && !QP.err) qpData().then(() => { const g = qpGroups(QP.data.q.filter(qpOpen)); if (g[0] && !QP.open.size) QP.open.add(g[0].k); qpRender(); }, () => { QP.err = true; qpRender(); });
}
const qpOfHash = (h) => { const m = /^#?quest\/(\d{5,10})(?:\/(\d{1,2}))?$/.exec(h || ""); return m ? [Number(m[1]), Number(m[2]) || 0] : null; };
const qpSet = (id, ph) => { QP.id = id; QP.ph = ph; QP.fitAll = false; };
// opens a quest from anywhere on the site
function qpGo(id, ph) {
  if (S.tab === "quests" && !QP.id) QP.y = window.scrollY;
  qpSet(Number(id), Number(ph) || 0); QP.focus = true; S.tab = "quests";
  if (S.selected && !isWide()) { S.selected = null; renderList(); renderDossier(); }
  renderChrome(); if (typeof syncPageTheme === "function") syncPageTheme(); qpRender(); window.scrollTo({top: 0});
}
// Back and Forward (the popstate listener in 25-event-page.js asks here first): true when it was one of these addresses
function qpPop() {
  const at = qpOfHash(location.hash); if (!at && location.hash !== "#quests") return false;
  if (S.editing && S.tab === "servants" && !isWide()) return false; // (that one keeps what was typed)
  const list = !at && !!QP.id; qpSet(at ? at[0] : 0, at ? at[1] : 0); S.tab = "quests"; if (!isWide()) S.selected = null;
  renderChrome(); if (typeof syncPageTheme === "function") syncPageTheme(); renderAll(); window.scrollTo({top: list ? QP.y : 0}); return true;
}
const navHash95 = navHash;
navHash = () => S.tab === "quests" && QP.id ? "quest/" + QP.id + (QP.ph ? "/" + QP.ph : "") : navHash95();
// the quest's enemies in Battle, from the record that's already here
function qpBattle() {
  const b = qpCur(); if (!b || !b.q) return; const q = b.q, ph = qpPhase(q), P = btSetup();
  const d = {v: 1, n: q.n, lv: q.lv, st: ph.st.filter((w) => w.e.length).map((w) => ({w: w.w, e: w.e.slice(0, 6)}))};
  P.src = "quest"; P.quest = {q: q.id, ph: q.ph, w: String(q.w)}; btSave(); btStop(); BT.run = null; BT.war = null; BT.questErr = ""; BT.quest = Object.assign({q: q.id, ph: q.ph}, d);
  kv.set("battle:phase:" + q.id + "-" + q.ph + (niceJp(q.w) ? ":jp" : ""), d); // (Battle reads it from there after a reload)
  S.tab = "battle"; renderChrome(); if (typeof syncPageTheme === "function") syncPageTheme(); btRender(); window.scrollTo({top: 0});
}
// the menu's Quests is the list, also from a quest's own page
document.addEventListener("click", (e) => {
  const b = e.target.closest && e.target.closest('[data-action="tab"][data-tab="quests"]'); if (b && QP.id) { qpSet(0, 0); if (S.tab === "quests") setTimeout(() => { qpRender(); window.scrollTo({top: 0}); }, 0); }
}, true);
document.addEventListener("click", (e) => {
  const t = e.target.closest && e.target.closest("[data-qp]");
  if (t) { if (e.ctrlKey || e.metaKey || e.shiftKey || e.button) return; e.preventDefault(); qpGo(t.dataset.qp, t.dataset.ph); return; }
  const b = e.target.closest && e.target.closest("#quests button"); if (!b) return; const d = b.dataset;
  if (d.qpBack != null) { qpSet(0, 0); renderChrome(); qpRender(); window.scrollTo({top: QP.y}); }
  else if (d.qpPh) { qpSet(QP.id, Number(d.qpPh)); renderChrome(); qpRender(); }
  else if (d.qpAll) { QP.all.add(d.qpAll); if (d.qpAll === "war") qpPaintMore(); else document.getElementById("qp-results").innerHTML = qpResultsHTML(); }
  else if (d.qpClear != null) { QP.q = QP.drop = QP.cls = ""; qpRender(); const q = qpBox().querySelector("[data-qp-q]"); if (q) q.focus({preventScroll: true}); }
  else if (d.qpFits != null) { QP.fitAll = !QP.fitAll; qpRender(); }
  else if (d.qpBattle != null) qpBattle();
  else if (d.qpRetry != null) { if (QP.id) { delete QP.oneErr[QP.id + "-" + QP.ph]; qpRender(); } else if (QP.warErr) qpWarLoad(QP.warErr); else { QP.err = false; qpRender(); } }
});
document.addEventListener("toggle", (e) => {
  const d = e.target; if (!d || !d.matches || !d.matches("#quests .qp-g")) return; const k = d.dataset.g;
  if (k === "else") { if (QP.more !== d.open) { QP.more = d.open; if (d.open) { qpPaintMore(); qpWars(); } } return; }
  if (d.open === QP.open.has(k)) return;
  if (!d.open) { QP.open.delete(k); return; }
  QP.open.add(k); const g = qpGroups(qpMatches()).find((x) => x.k === k);
  if (g && !d.querySelector("ul")) d.insertAdjacentHTML("beforeend", `<ul class="qp-l">${g.l.map(qpRow).join("")}</ul>`);
}, true);
let qpQT = 0;
document.addEventListener("input", (e) => {
  const t = e.target; if (!t || !t.matches || !t.matches("#quests [data-qp-q]")) return;
  clearTimeout(qpQT); qpQT = setTimeout(() => { QP.q = t.value.slice(0, 80); QP.all.delete("find"); if (QP.data && !QP.id) qpRender(); }, 150);
});
document.addEventListener("change", (e) => {
  const t = e.target; if (!t || !t.matches) return;
  if (t.matches("#quests [data-qp-f]")) { QP[t.dataset.qpF] = t.value; QP.all.delete("find"); qpRender(); }
  else if (t.matches("#quests [data-qp-war]")) qpWarLoad(t.value);
});

/* ---------- in the menu, after Story ---------- */
TABS.push("quests");
UI_IC.quests = '<path d="M5 20.5V4.5M5 5h11.5l-2 3.5 2 3.5H5"/><path d="M13 20.5l6-6M13 14.5l6 6"/>';
(function () {
  const st = document.getElementById("tab-story"), nav = document.querySelector("nav.tabs"), b = document.createElement("button");
  b.className = "tab"; b.setAttribute("role", "tab"); b.id = "tab-quests"; b.dataset.action = "tab"; b.dataset.tab = "quests"; b.setAttribute("aria-selected", "false");
  b.innerHTML = `<i class="tab-ic">${uiIcon("quests")}</i><span class="tab-t">Quests</span>`; b.title = "Quests";
  if (st && st.parentNode) st.after(b); else if (nav) nav.appendChild(b);
  const sec = document.createElement("section");
  sec.id = "view-quests"; sec.setAttribute("aria-labelledby", "tab-quests"); sec.hidden = true; sec.innerHTML = `<div id="quests" class="qp"></div>`;
  const after = document.getElementById("view-story"); if (after) after.after(sec); else document.querySelector(".shell").appendChild(sec);
  const at = qpOfHash(location.hash); if (at) qpSet(at[0], at[1]);
  if (at || location.hash === "#quests") S.tab = "quests";
  const i = FOOT_TABS.findIndex((x) => x[0] === "story"); FOOT_TABS.splice(i + 1, 0, ["quests", "Quests"]);
  try { foot.innerHTML = footHTML(); renderFoot(); } catch (e) {}
})();
MT_TIPS.quests = "Every quest you can farm, Senpai, with its enemies and drops. Open one, and I'll show you who from your list fits.";
const renderAll95 = renderAll;
renderAll = function () { const r = renderAll95.apply(this, arguments); if (S.tab === "quests") qpRender(); return r; };
const renderChrome95 = renderChrome;
// (drawn when you come to it, and put away when you leave)
renderChrome = function () {
  const r = renderChrome95.apply(this, arguments), on = S.tab === "quests", b = qpBox();
  if (b && on && (!QP.was || !b.childElementCount)) qpRender(); else if (b && !on && QP.was) b.innerHTML = "";
  QP.was = on; return r;
};
// for the tests, and for a look from the console
window.__fgiQuests = {data: qpData, small: qpSmall, drops: (id) => qpDrops(QP.data.by.get(id)), fit: (id) => { const f = qpFit(QP.data.by.get(id)), o = (x) => ({n: x.s.name, need: x.need, w: x.w}); return {farm: f.farm.map(o), boss: f.boss.map(o), big: f.big && f.big.n}; }};
