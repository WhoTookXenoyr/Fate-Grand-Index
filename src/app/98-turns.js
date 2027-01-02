// @part quests
/* ================= The turn finder, part 3: on a quest's page (item 26) =================
   Quests → a quest → "Teams that clear it in 3 turns". 96-turns-engine.js plays a plan, 97-turns-search.js looks for good
   ones, and this turns your list into fighters, runs the search between two frames, and writes down what it found.
   - Who's in it: everyone you own that isn't made in the Workshop (they can't enter a real quest), at their real level, Fou,
     NP level, skills, append skills and skill versions; your Craft Essences as your best copies are now (95-my-ces.js); the
     Mystic Codes at your levels; and one friend's support. Friends of yours on the site come with what they really lend, the
     often borrowed ones at NP1 with 10/10/10.
   - Without a collection it takes the Craft Essences most people have (TN_COMMON), and says so.
   - A first look takes seconds. If that finds fewer than three teams, it looks four times as long by itself.
   - Changed your mind about a choice here? They're all in TNP.o, kept in this browser (TN_KEY). */
const TN_FILES = @@teamfiles@@, TN_V = 1, TN_KEY = "spirit-origin-list:v1:turns";
// permanent Craft Essences: 5★ without limit breaks, the others at max
const TN_COMMON = [18, 23, 24, 25, 28, 29, 30, 31, 32, 33, 34, 35, 40, 48, 56, 247];
const TN_CECOST = {1: 1, 2: 3, 3: 5, 4: 9, 5: 12}, TN_FCE = [["", "None"], ["34", "Kaleidoscope, 100%"], ["48", "The Black Grail"]];
const TNP = {data: null, err: false, key: "", run: null, list: null, near: null, open: 0, raw: null, tried: 0, ms: 0, o: (() => { try { const v = JSON.parse(lsGet(TN_KEY) || "{}"); return v && typeof v === "object" ? v : {}; } catch (e) { return {}; } })(), set: false, all: false, seed: 1, mem: new Map()};
let tnAsk = null;
function tnData() {
  if (TNP.data) return Promise.resolve(TNP.data);
  if (!tnAsk) tnAsk = (async () => {
    const r = RG.id === "jp" ? "jp" : "na", site = location.protocol === "file:" ? "https://fategrandindex.com/" : ""; let d = null;
    for (const u of site ? ["data/teams-" + r + ".json"] : [TN_FILES[r], "data/teams-" + r + ".json"]) { if (!u || d) continue; try { const x = await fetch(site + u); if (x.ok) d = await x.json(); } catch (e) {} }
    if (!d || d.v !== TN_V || !d.sv) throw new Error("no team data");
    return (TNP.data = d);
  })().finally(() => { tnAsk = null; });
  return tnAsk;
}

/* ---------- who can be in a team ---------- */
// which of the record's versions (by name, oldest first) the page means with version i of vs
const tnVer = (l, vs, i) => { if (!l || !vs || i < 0 || !vs[i]) return null; if (l.length === vs.length) return i; const j = l.findIndex((k) => nname(k.n) === nname(vs[i].n)); return j < 0 ? null : j; };
// one of yours (or a friend's) as the search wants them, or null if it can't be one
function tnMine(s, friend, fields) {
  const a = s.custom ? null : atlasOf(s), d = a && TNP.data.sv[a.no], gg = ggBonus(s), atk = d ? total(s, "atk") : null; // (Fou included; not npcBaseAtk, which adds the Craft Essence they wear)
  if (!d || atk == null) return null;
  const inf = skInfos(s, skSetIdx(s)), skV = [0, 1, 2].map((i) => { const vs = skVersions(a, i); return vs ? tnVer(d.sk[i], vs, guessIdx(vs, inf[i])) : null; });
  let npV = null; try { const vs = npVersions(a); if (vs) { const T = npTableOf(s).T, vi = npVi(s, T); npV = tnVer(d.np, vs, npGuess(vs, T.v[vi], s, vi)); } } catch (e) {}
  const fce = friend ? tnFriendCe() : null, ap = apLevels(s), o = {key: (friend ? "f:" : "") + s.id, no: a.no, name: s.name, cls: a.c, rel: (TNP.data.rel || {})[d.c], d: d, atk: atk + (gg ? gg.atk || 0 : 0), npLv: clamp(num(s.npLevel) || 1, 1, 5), npV: npV, skV: skV, sk: skLevels(s), ap: [ap[1], ap[2]], friend: !!friend};
  return {key: o.key, no: a.no, cost: d.co || 0, s: s, n: s.name, f: a.f, c: a.c, fce: fce && CE_BY_NO.get(fce.no), who: friend && s.fr ? s.fr.name : "", make: (ce) => tnUnit(Object.assign({}, o, {ce: friend ? fce : ce}), fields)};
}
// a support anyone may lend: max level, NP1, 10/10/10, 1,000 Fou
function tnLent(no, fields) {
  const a = ATLAS_BY_NO.get(no), d = TNP.data.sv[no]; if (!a || !d) return null; const s = atlasToServant(a), fce = tnFriendCe();
  const o = {key: "f:a:" + no, no: no, name: a.n, cls: a.c, rel: (TNP.data.rel || {})[d.c], d: d, atk: (num(s.atk) || 0) + 1000, npLv: 1, sk: [10, 10, 10], ap: [0, 0], friend: true, ce: fce};
  return {key: o.key, no: no, cost: 0, n: a.n, f: a.f, c: a.c, fce: fce && CE_BY_NO.get(fce.no), who: "", make: () => tnUnit(o, fields)};
}
function tnFriendCe() { const c = CE_BY_NO.get(num(TNP.o.fce)), e = c && TNP.data.ce[c.no]; return e ? {no: c.no, fx: e[e.length - 1], atk: c.atk[1]} : null; }
function tnCes() {
  const own = cesAny(), out = [], one = (no, lb, lv, n) => {
    const c = CE_BY_NO.get(Number(no)), e = c && TNP.data.ce[no]; if (!e || ceIsExp(c)) return;
    out.push({no: c.no, c: c, lb: lb, lv: lv, n: n, fx: e[lb >= 4 ? e.length - 1 : 0], atk: ceStatsAt(c, lv).atk, cost: TN_CECOST[c.r] || 0, only: c.b || 0});
  };
  if (own) Object.keys(cesState().c).forEach((no) => cesOf(no).forEach((g) => one(no, g[0], g[1], g[2])));
  else TN_COMMON.forEach((no) => { const c = CE_BY_NO.get(no); if (c) { const lb = c.r >= 5 ? 0 : 4; one(no, lb, ceCap(c, lb), c.r >= 5 ? 1 : 2); } });
  return out;
}
const tnPop = () => { const o = TNP.o, off = new Set(o.off || []); return NPC_POP.filter((n) => ATLAS_BY_NO.has(n)).concat((o.add || []).filter((n) => !NPC_POP.includes(n) && ATLAS_BY_NO.has(n))).map((no) => ({no: no, on: !off.has(no)})); };
const tnSite = () => VIEWING() || S.readOnly ? [] : FSUP.flatMap((f) => f.supports);
function tnPeople(fields) {
  const own = owned().map((s) => tnMine(s, false, fields)).filter(Boolean), fr = [];
  if (!TNP.o.solo) { tnSite().forEach((s) => { const p = tnMine(s, true, fields); if (p) fr.push(p); }); tnPop().forEach((x) => { if (x.on) { const p = tnLent(x.no, fields); if (p) fr.push(p); } }); }
  return {own: own, friends: fr};
}

/* ---------- running it ---------- */
const tnWavesOf = (q) => q.st.filter((w) => w.e.length).length;
// (what was found is only good for the list, the Craft Essences and the Mystic Code levels it was found with)
const tnKeyOf = (q) => [RG.id, q.id, q.ph, JSON.stringify(TNP.o), lsGet(CES_KEY), lsGet(MC_LV_KEY), lsGet(MC_KEY), JSON.stringify(S.servants.map((s) => [s.id, s.wish, s.level, s.npLevel, s.atk, s.fouAtk, s.skills, s.appends, s.atlas, (s.skillInfo || []).map((k) => k.name)]))].join("|");
const tnHalt = () => { TNP.run = null; };
// a turn of the event loop that doesn't wait (setTimeout would, 4 ms every time)
const tnChan = new MessageChannel(), tnWait = []; tnChan.port1.onmessage = () => { const f = tnWait.shift(); if (f) f(); };
const tnBreath = () => new Promise((r) => { tnWait.push(r); tnChan.port2.postMessage(0); });
async function tnFind(more) {
  const b = qstCur(), q = b && b.q; if (!q || TNP.run) return;
  const at = [QST.id, QST.ph], key = tnKeyOf(q), run = {part: 0, tried: 0, w: "Getting ready…"}; TNP.run = run; TNP.err = false; TNP.key = key; if (!more) { TNP.list = TNP.near = null; TNP.seed = 1; TNP.tried = 0; TNP.all = false; } tnPaint();
  try { await tnData(); } catch (e) { if (TNP.run === run) { TNP.run = null; TNP.err = true; tnPaint(); } return; }
  const fields = tnFields(q), waves = tnWaves(Object.assign({}, q, {st: q.st.filter((w) => w.e.length)})), P = tnPeople(fields), ces = tnCes();
  const mcs = MC_LIST.filter((m) => !num(TNP.o.mc) || m.id === num(TNP.o.mc)).map((m) => tnMystic(m, mcLvOf(m)));
  const must = TNP.o.must && P.own.some((p) => p.key === TNP.o.must) ? TNP.o.must : "", all = more && TNP.raw ? TNP.raw : new Map(); TNP.raw = all;
  if (!P.own.length) { TNP.run = null; TNP.list = []; tnPaint(); return; }
  const t0 = performance.now(); let drawn = 0; // (the tests set __tnEffort, to look less long)
  for (let round = more ? 1 : 0; round < 2; round++) {
    const s = tnSearch({own: P.own, friends: P.friends, ces: ces, mcs: mcs, waves: waves, fields: fields, turns: 3, seed: TNP.seed++, effort: (round ? 4 : 1) * (window.__tnEffort || 1), must: must});
    let done = false;
    while (!done) {
      if (TNP.run !== run) break; // (stopped, or another quest)
      if (S.tab !== "quests" || QST.id !== at[0] || QST.ph !== at[1]) { TNP.run = null; return; }
      done = s.step(12); run.part = s.part; run.tried = s.tried + TNP.tried; run.w = round ? "Looking further…" : "Trying teams…";
      const now = performance.now(); if (now - drawn > 150) { drawn = now; tnPaintRun(); }
      await tnBreath();
    }
    TNP.tried += s.tried;
    s.list().slice(0, 60).forEach((x) => { const k = x.x.m.map((m) => m.p.key).sort().join("+"), o = all.get(k); if (!o || x.r.score > o.r.score) all.set(k, x); });
    tnKeep([...all.values()], waves, fields, 3);
    if (TNP.run !== run || TNP.list.length >= 3) break;
    tnPaint();
  }
  TNP.ms = performance.now() - t0; if (TNP.run === run) TNP.run = null; TNP.key = key; TNP.open = 0; TNP.mem.set(key, {list: TNP.list, near: TNP.near, raw: TNP.raw, tried: TNP.tried, seed: TNP.seed}); tnPaint(true);
}
// from everything that was found to what's shown: tidied, each team once, and no more than two with the same damage dealers.
// Comfortable and simple first: more than half as much again isn't better, fewer buttons is.
function tnKeep(rows, waves, fields, turns) {
  const seen = new Map(), near = [];
  rows.forEach((x) => {
    const T = {units: x.x.m.map((m) => m.p.make(m.c)), mc: x.x.mc, waves: waves, fields: fields, turns: turns};
    if (!x.r.ok) { near.push({T: T, P: x.x.P, r: x.r, who: x.x.m}); return; }
    const t = tnTidy(T, x.x.P, x.x.m); if (!t) return;
    const k = t.who.map((m) => m.p.key).sort().join("+"), v = Math.min(t.r.worst, 1.5) - 0.012 * t.P.acts.length - (t.P.sw ? 0.03 : 0) - 0.02 * t.who.length, o = seen.get(k); if (!o || v > o.v) seen.set(k, Object.assign(t, {v: v}));
  });
  const by = new Map(), out = [];
  [...seen.values()].sort((a, b) => b.v - a.v).forEach((t) => { const k = [...new Set(t.P.nps.flat())].map((i) => t.who[i].p.key).sort().join("+"), n = by.get(k) || 0; if (n < 2) { by.set(k, n + 1); out.push(t); } });
  TNP.list = out.slice(0, 12); TNP.near = near.sort((a, b) => b.r.score - a.r.score).slice(0, 1);
}

/* ---------- what it looks like ---------- */
const tnK = (v) => v >= 1e6 ? (v / 1e6).toFixed(2) + "M" : v >= 1e4 ? Math.round(v / 1e3) + "k" : fmt(Math.round(v));
const tnSpare = (w) => w >= 2.995 ? "over 3 times what it takes" : w >= 1.995 ? Math.floor(w * 10) / 10 + " times what it takes" : Math.max(0, Math.floor((w - 1) * 100 + 1e-6)) + "% to spare";
const tnCeName = (c) => c.c.n + (ceFlat(c.c) || c.only ? "" : c.lb >= 4 ? " (max limit break)" : ` (Lv ${c.lv})`);
function tnFaceHTML(m, i, n) {
  const p = m.p, ce = p.fr ? p.fce : m.c && m.c.c, nm = esc(p.n);
  return `<li class="tn-who${i > 2 ? " back" : ""}"><span class="tn-f">${p.s ? iconHTML(p.s, "sm") : `<img src="${esc(aimg(p.f))}" alt="" loading="lazy" decoding="async">`}${ce ? `<img class="tn-ce" src="${esc(ceFace(ce))}" alt="" loading="lazy" decoding="async">` : ""}</span><b>${nm}</b><small>${p.fr ? p.who ? esc(p.who) + "'s" : "Friend" : i > 2 ? "In the back" : ""}</small></li>`;
}
function tnStepsHTML(t, o) {
  const log = [], r = tnPlay(t.T, t.P, TN_LOW, log), U = t.T.units, mc = t.T.mc, nm = (i) => `<b>${esc(U[i].name)}</b>${t.who[i].p.fr && U.some((u, k) => k !== i && u.no === U[i].no) ? " (friend)" : ""}`;
  const line = (l) => {
    if (l.k === "sk") { const k = U[l.u].sk[l.s]; return `<li><i class="tn-n">S${l.s + 1}</i><span>${nm(l.u)}, skill ${l.s + 1}${l.o >= 0 ? " on " + nm(l.o) : ""}${l.alt >= 0 && k.altN && k.altN[l.alt] ? `, choose “${esc(k.altN[l.alt])}”` : ""} <small>${esc(k.n)}</small></span></li>`; }
    if (l.k === "mc") return `<li><i class="tn-n m">M${l.s + 1}</i><span>Master Skill ${l.s + 1}${l.o >= 0 ? " on " + nm(l.o) : ""} <small>${esc(mc.sk[l.s].n)}</small></span></li>`;
    if (l.k === "swap") return `<li><i class="tn-n m">M${mc.swap + 1}</i><span>Order Change: ${nm(l.out)} out, ${nm(l.in)} in</span></li>`;
    if (l.k === "np") { const h = l.hit, lo = h.length ? h.reduce((a, b) => b.d / b.hp < a.d / a.hp ? b : a) : null; return `<li class="np"><i class="tn-n c${l.c}">NP</i><span>${nm(l.u)}'s Noble Phantasm <small>from ${Math.floor(l.from)}%${l.oc > 1 ? ", Overcharge " + l.oc : ""}${lo ? ` · ${tnK(lo.d)} on ${esc(lo.n)} with ${tnK(lo.hp)} HP` : ""}${l.back >= 1 ? ` · ${Math.floor(l.back)}% NP back` : ""}</small></span></li>`; }
    if (l.k === "clear") return `<li class="end"><span>Wave ${l.w + 1} cleared</span></li>`;
    if (l.k === "fail") return `<li class="end no"><span>Wave ${l.w + 1} is still standing: ${l.foes.map((e) => `${esc(e.n)} has ${tnK(Math.max(1, e.hp))} of ${tnK(e.of)} HP left`).join(", ")}</span></li>`;
    return "";
  };
  return `<div class="tn-turns">${[0, 1, 2].map((n) => { const l = log.filter((x) => x.t === n); return l.length ? `<div><h5>Turn ${n + 1}</h5><ol>${l.map(line).join("")}</ol></div>` : ""; }).join("")}</div>`;
}
// x: a team card's own number, words and buttons (98b-team-cards.js)
function tnTeamHTML(t, i, miss, x) {
  const mc = t.T.mc, uses = mc && (t.P.sw || t.P.acts.some((a) => a.u < 0 && a.t < 3)), cost = t.who.reduce((n, m) => n + (m.p.fr ? 0 : m.p.cost + (m.c ? m.c.cost : 0)), 0), ces = t.who.filter((m) => m.c && !m.p.fr);
  return `<details class="tn-team${miss ? " miss" : ""}" data-tn-i="${x ? x.k : miss ? "n" : i}"${(x ? x.open : miss || TNP.open === i) ? " open" : ""}><summary><ol class="tn-row">${t.who.map(tnFaceHTML).join("")}</ol>
      <span class="tn-sum"><b>${miss ? `${Math.floor(Math.min(0.99, t.r.worst) * 100)}% of the way` : tnSpare(t.r.worst)}</b><small>${miss ? "at its hardest wave" : "on the worst roll"}</small></span></summary>
    <div class="tn-in">${tnStepsHTML(t)}
      <dl class="tn-gear">${uses ? `<div><dt>Mystic Code</dt><dd><img src="${esc(mcPic(mcById(mc.id), mcG()))}" alt="" loading="lazy" decoding="async">${esc(mc.name)}, Lv ${mc.lv}</dd></div>` : ""}${ces.length ? `<div><dt>Craft Essences</dt><dd>${ces.map((m) => `<span>${esc(m.p.n)}: ${esc(tnCeName(m.c))}</span>`).join("")}</dd></div>` : ""}<div><dt>Party cost</dt><dd>${cost}</dd></div></dl>${miss && !x ? "" : tcFootHTML(t, x)}</div></details>`;
}
function tnSetHTML() {
  const o = TNP.o, own = owned().filter((s) => !s.custom), m = own.find((s) => s.id === o.must), site = tnSite().length;
  return `<details class="tn-set"${TNP.set ? " open" : ""}><summary>What it may use</summary><div>
      <div class="tn-opts"><div><span>Has to be in it</span><button type="button" class="btn sm" data-tn="must">${m ? esc(m.name) : "Anyone"}</button></div>
        <label><span>Mystic Code</span><select data-tn-f="mc"><option value="">Whichever works</option>${MC_LIST.map((x) => `<option value="${x.id}"${num(o.mc) === x.id ? " selected" : ""}>${esc(x.n)}</option>`).join("")}</select></label>
        <label><span>On a borrowed support</span><select data-tn-f="fce">${TN_FCE.filter((x) => !x[0] || CE_BY_NO.has(num(x[0]))).map((x) => `<option value="${x[0]}"${String(o.fce || "") === x[0] ? " selected" : ""}>${x[0] ? esc(x[1]) : "No Craft Essence"}</option>`).join("")}</select></label></div>
      <fieldset><legend>Supports you can borrow</legend><div class="tn-sups"><button type="button" class="chip" data-tn="solo" aria-pressed="${!!o.solo}">No friend</button>${o.solo ? "" : tnPop().map((x) => { const a = ATLAS_BY_NO.get(x.no); return `<button type="button" class="chip tn-sup" data-tn="sup" data-no="${x.no}" aria-pressed="${x.on}"><img src="${esc(aimg(a.f))}" alt="" loading="lazy" decoding="async">${esc(a.n)}</button>`; }).join("") + `<button type="button" class="chip" data-tn="add">+ Another</button>`}</div>
        ${o.solo ? "" : `<p class="qst-note">Counted at NP1, 10/10/10 and max level.${site ? ` The ${plural(site, "support")} your friends here lend ${site === 1 ? "is" : "are"} in it too, as they are.` : ""}</p>`}</fieldset></div></details>`;
}
function tnRunHTML() {
  const r = TNP.run; return `<div class="tn-run"><div class="tn-bar"><i style="width:${Math.round(r.part * 100)}%"></i></div><span class="tn-rt">${r.w}${r.tried ? " " + fmt(r.tried) + " plans so far." : ""}</span><button type="button" class="btn sm" data-tn="stop">Stop</button></div>`;
}
function tnBodyHTML(q) {
  const yours = S.readOnly || VIEWING() ? "this" : "your", n = tnWavesOf(q);
  if (!owned().length) return `<p class="tr-none">Your list is empty. Add your servants, and this looks for teams among them.</p>`;
  if (n > 3) return `<p class="tr-none">This quest has ${n} waves, so it can't be done in 3 turns.</p>`;
  const key = tnKeyOf(q); if (!TNP.run && TNP.key !== key) { const m = TNP.mem.get(key); TNP.key = key; TNP.list = m ? m.list : null; TNP.near = m ? m.near : null; TNP.raw = m ? m.raw : null; TNP.tried = m ? m.tried : 0; TNP.seed = m ? m.seed : 1; TNP.open = 0; TNP.all = false; }
  const l = TNP.list, show = l ? l.slice(0, TNP.all ? 12 : 5) : [], go = `<button type="button" class="btn ${l ? "" : "primary"}" data-tn="${l ? "more" : "go"}">${l ? "Look longer" : "Find teams"}</button>`;
  const intro = l || TNP.run ? "" : `<p class="tn-lead">Tries thousands of teams from ${yours} servants, ${cesAny() ? "your Craft Essences" : "common Craft Essences"}, the Mystic Codes and a friend's support, and shows who clears ${n === 1 ? "it" : "every wave"} in 3 turns with Noble Phantasms alone, even on the lowest roll.</p>`;
  return `${intro}${tnSetHTML()}${TNP.err ? `<p class="tr-none">${navigator.onLine === false ? "You're offline, and what skills do in numbers isn't saved in this browser yet." : "What skills do in numbers couldn't be loaded. Try again in a moment."}</p>` : ""}
    ${l && l.length ? `<p class="tn-found"><b>${plural(l.length, "team")}</b> ${l.length === 1 ? "clears" : "clear"} it in 3 turns.</p><div class="tn-l">${show.map((t, i) => tnTeamHTML(t, i)).join("")}</div>${l.length > 5 ? `<button type="button" class="btn ghost sm" data-tn="all">${TNP.all ? "Show fewer" : "Show all " + l.length}</button>` : ""}` : ""}
    ${l && !l.length && !TNP.run ? `<p class="tn-found"><b>No team found.</b> That doesn't mean there is none: nobody can try them all.${TNP.near && TNP.near[0] ? " This one came closest." : ""}</p>${TNP.near && TNP.near[0] ? `<div class="tn-l">${tnTeamHTML(TNP.near[0], 0, true)}</div>` : ""}` : ""}
    <div class="tn-go">${TNP.run ? tnRunHTML() : go}</div>
    ${l ? `<p class="qst-note">Only Noble Phantasms count here, no cards and no critical hits, so cards are a bonus. Not counted: Class Score, and what the enemies do (their own skills, a debuff, a servant of yours falling).${q.st.some((w) => w.call) ? " This quest's enemies call others in, and those aren't counted either." : ""}${q.nv > 1 ? " The enemies can change from run to run." : ""}${cesAny() ? "" : ` ${S.readOnly || VIEWING() ? "Craft Essences are" : "You haven't added your Craft Essences yet, so they're"} ones most people have: 5★ without limit breaks, 3★ and 4★ at max.${S.readOnly || VIEWING() ? "" : ` <button type="button" class="tn-link" data-action="tab" data-tab="ces">Add yours</button>`}`}</p>` : ""}`;
}
const tnSectionHTML = (q) => `<section class="d-sec tn" id="qst-teams"><div class="sec-head"><h3>Teams that clear it in 3 turns</h3></div><p class="tn-say vh" role="status"></p><div class="tc-b">${tcQuestHTML(q)}</div><div class="tn-b">${tnBodyHTML(q)}</div></section>`;
function tnPaint(say) {
  const el = document.querySelector("#qst-teams .tn-b"), b = qstCur(); if (!el || !b || !b.q) return;
  const a = document.activeElement, k = a && el.contains(a) ? a.dataset.tn ? `[data-tn="${a.dataset.tn}"]${a.dataset.no ? `[data-no="${a.dataset.no}"]` : ""}` : a.dataset.tnF ? `[data-tn-f="${a.dataset.tnF}"]` : "" : "", was = a && el.contains(a);
  el.innerHTML = tnBodyHTML(b.q);
  if (was) { const f = (k && el.querySelector(k)) || el.querySelector(".tn-go button"); if (f) f.focus({preventScroll: true}); }
  const st = document.querySelector("#qst-teams .tn-say"); if (st) st.textContent = say ? (TNP.list && TNP.list.length ? plural(TNP.list.length, "team") + " found" : "No team found") : "";
}
function tnPaintRun() {
  const el = document.querySelector("#qst-teams .tn-run"), r = TNP.run; if (!el || !r) return;
  el.querySelector(".tn-bar i").style.width = Math.round(r.part * 100) + "%"; el.querySelector(".tn-rt").textContent = `${r.w} ${fmt(r.tried)} plans so far.`;
}
function tnSave() { lsSet(TN_KEY, JSON.stringify(TNP.o)); tnHalt(); tnPaint(); }
document.addEventListener("click", (e) => {
  const b = e.target.closest && e.target.closest("#qst-teams [data-tn]"); if (!b) return; const a = b.dataset.tn, o = TNP.o;
  if (a === "go" || a === "more") { tnFind(a === "more"); return; }
  if (a === "stop") { TNP.run = null; return; } // (tnFind shows what it has)
  if (a === "all") { TNP.all = !TNP.all; tnPaint(); return; }
  if (a === "solo") { o.solo = o.solo ? 0 : 1; tnSave(); return; }
  if (a === "sup") { const no = Number(b.dataset.no); if ((o.add || []).includes(no)) o.add = o.add.filter((x) => x !== no); else o.off = (o.off || []).includes(no) ? o.off.filter((x) => x !== no) : (o.off || []).concat(no); tnSave(); return; }
  if (a === "add") { const have = new Set(tnPop().map((x) => x.no)); openSpk("A support you can borrow", "", (key) => { const no = num(String(key || "").replace("a:", "")); if (no) { o.add = (o.add || []).concat(no).slice(-12); tnSave(); } }, ATLAS_S.filter((x) => !have.has(x.no)).map((x) => ({key: "a:" + x.no, n: x.n, a: x, g: "Everyone"}))); return; }
  if (a === "must") openSpk("Who has to be in the team", o.must || "", (key) => { o.must = key || ""; tnSave(); }, owned().filter((s) => !s.custom && atlasOf(s)).slice().sort((x, y) => x.name.localeCompare(y.name)).map((s) => ({key: s.id, n: s.name, a: calcKitOf(s), s: s, g: "Your servants", m: supStats(s)})), "Anyone");
});
document.addEventListener("change", (e) => { const t = e.target; if (t && t.matches && t.matches("#qst-teams [data-tn-f]")) { TNP.o[t.dataset.tnF] = t.value; tnSave(); } });
document.addEventListener("toggle", (e) => {
  const d = e.target; if (!d || !d.matches) return; if (d.matches("#qst-teams .tn-set")) TNP.set = d.open;
  else if (d.matches("#qst-teams .tn-team") && /^\d+$/.test(d.dataset.tnI)) { const i = Number(d.dataset.tnI); if (d.open) TNP.open = i; else if (TNP.open === i) TNP.open = -1; }
}, true);
// for the tests, and for a look from the console
window.__fgiTurns = {data: tnData, state: TNP, find: tnFind, play: tnPlay, people: tnPeople, ces: tnCes, search: tnSearch, tidy: tnTidy, waves: tnWaves, fields: tnFields, mystic: tnMystic, unit: tnUnit, low: TN_LOW, high: TN_HIGH};
// @end part
