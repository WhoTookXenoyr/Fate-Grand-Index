/* ================= 0.99.15: Team cards (item 27 of the road to 1.0, approved by Noyr on 2 Jan 2027) =================
   "Save a team, share it, and copy its FGA command."
   - Every team the turn finder shows (98-turns.js) can be kept. A card holds only numbers: the quest, who's in it at which
     levels, their Craft Essences, the Mystic Code and the plan. What you see is played again from those (tnPlay), so the
     steps and the margin follow the quest's and the skills' data as it is now.
   - Kept in TC_KEY, newest first, synced (EXTRA_KEYS.teams) and in backups (settings.teams). They show on their quest's
     page and as a list on the Quests page; each Chaldea (NA, JP) has its own.
   - A link is ?team=<code>: the same numbers, packed. Nothing goes to the server's database, it works without an account,
     and there's no name of a person in it. Whatever a link or a backup says goes through tcClean first: numbers only, and
     every name on the page comes from our own data.
   - The command is for Fate/Grand Automata (FGA), from the log of the plan, so it's what was played and in that order. The
     letters are FGA's own (AutoSkillCommand in its source): a to i the skills of whoever stands 1st, 2nd and 3rd, j to l the
     Master's, a digit after one on whom, 4 to 6 Noble Phantasms, x with two digits Order Change, t1 to t3 an enemy, "," the
     next turn of the same wave, ",#," the next wave. Skills with a choice: [Ch2A] and the like; 7 and 8 or [Np3A] for which
     Noble Phantasm. (FGA's M, for a skill that transforms someone, isn't needed: the finder doesn't play on with them.) */
const TC_KEY = "spirit-origin-list:v1:teams", TC_MAX = 60, TC_LINK = "fgi-team", TC_SITE = "https://fategrandindex.com/";
const TC = {open: "", shared: null, all: false, mine: new Map()};

/* ---------- a card ----------
   {q: [quest, battle], u: [{n number, f 1 a friend's, a ATK, l NP level, v which NP version or -1, w which skill versions, s skill
   levels, p [append 2, append 3], c [Craft Essence, limit breaks, level] or 0}], m: [Mystic Code, level] or 0,
   p: {a: [[who, skill, turn, on whom, choice]], x: [turn, out, in] or 0, n: [[who, …] per turn]}}
   and, only on one you keep: id, at (when), t (the quest's name), r (the margin then) */
function tcClean(c) {
  const int = (v, a, b) => { const n = Number(v); return Number.isFinite(n) ? clamp(Math.round(n), a, b) : a; }, arr = (v, n) => Array.isArray(v) ? v.slice(0, n) : [];
  if (!c || typeof c !== "object" || !Array.isArray(c.q) || !Array.isArray(c.u) || !c.p || typeof c.p !== "object") return null;
  const q = [int(c.q[0], 0, 9999999999), int(c.q[1], 0, 99)]; if (q[0] < 10000) return null;
  const u = []; let fr = 0;
  for (const x of arr(c.u, 6)) {
    const no = x && int(x.n, 0, 99999); if (!no || !ATLAS_BY_NO.has(no)) return null;
    const ce = Array.isArray(x.c) && CE_BY_NO.get(int(x.c[0], 0, 99999)), lb = ce ? int(x.c[1], 0, 4) : 0; if (x.f) fr++;
    u.push({n: no, f: x.f ? 1 : 0, a: int(x.a, 1, 99999), l: int(x.l, 1, 5), v: int(x.v, -1, 9), w: [0, 1, 2].map((i) => int(arr(x.w, 3)[i], -1, 9)), s: [0, 1, 2].map((i) => int(arr(x.s, 3)[i], 0, 10)), p: [0, 1].map((i) => int(arr(x.p, 2)[i], 0, 10)), c: ce ? [ce.no, lb, int(x.c[2], 1, ceCap(ce, lb))] : 0});
  }
  const N = u.length, who = (v) => int(v, 0, N - 1); if (!N || fr > 1) return null;
  const mc = Array.isArray(c.m) && mcById(int(c.m[0], 0, 9999)), x = Array.isArray(c.p.x) && N > 3 ? [int(c.p.x[0], 0, 2), who(c.p.x[1]), who(c.p.x[2])] : 0;
  const o = {q: q, u: u, m: mc ? [mc.id, int(c.m[1], 1, 10)] : 0, p: {a: arr(c.p.a, 40).filter(Array.isArray).map((a) => [int(a[0], -1, N - 1), int(a[1], 0, 2), int(a[2], 0, 2), who(a[3]), int(a[4], 0, 5)]), x: x, n: [0, 1, 2].map((t) => arr(arr(c.p.n, 3)[t], 6).map(who))}};
  return o;
}
// the same team with the same plan is the same card (two 32-bit FNV hashes are plenty for 60 of them)
function tcId(c) {
  const t = JSON.stringify([c.q, c.u, c.m, c.p]), h = (a) => { for (let i = 0; i < t.length; i++) a = Math.imul(a ^ t.charCodeAt(i), 16777619); return (a >>> 0).toString(36); };
  return h(2166136261) + h(84696351);
}
function tcParse(raw) {
  let l = raw; if (typeof raw === "string" || raw == null) try { l = JSON.parse(raw || "[]"); } catch (e) { l = []; }
  const out = [], seen = new Set();
  (Array.isArray(l) ? l : []).forEach((x) => {
    const c = tcClean(x), id = c && tcId(c); if (!c || seen.has(id)) return; seen.add(id);
    out.push(Object.assign(c, {id: id, at: Math.max(0, num(x.at) || 0), t: String(x.t || "").replace(/\s+/g, " ").slice(0, 120), r: clamp(num(x.r) || 0, 0, 99)}));
  });
  return out.sort((a, b) => b.at - a.at).slice(0, TC_MAX);
}
let tcRaw = null, tcList = [];
function tcState() { const r = lsGet(TC_KEY); if (r !== tcRaw) { tcRaw = r; tcList = tcParse(r); } return tcList; }
function tcPut(l) {
  const r = JSON.stringify(tcParse(l));
  try { localStorage.setItem(TC_KEY, r); return true; } catch (e) { toast("This browser couldn't save that: its storage is full or off."); return false; }
}
EXTRA_KEYS.teams = TC_KEY; EXTRA_BY_KEY.set(TC_KEY, "teams");
EXTRA_MERGE.teams = (mine, theirs) => JSON.stringify(tcParse(tcParse(theirs).concat(tcParse(mine))));

// @part quests
// a team of the turn finder as a card, and a card as a team to play on quest q (null: it isn't a team there any more)
function tcOf(t, q) {
  const P = t.P;
  return tcClean({q: [q.id, q.ph], m: t.T.mc ? [t.T.mc.id, t.T.mc.lv] : 0,
    u: t.T.units.map((u, i) => { const o = u.o, m = t.who[i], ce = o.ce, c = ce && CE_BY_NO.get(ce.no); return {n: o.no, f: o.friend ? 1 : 0, a: o.atk, l: o.npLv, v: o.npV == null ? -1 : o.npV, w: [0, 1, 2].map((k) => { const v = (o.skV || [])[k]; return v == null ? -1 : v; }), s: o.sk, p: o.ap, c: c ? [c.no, m.c ? m.c.lb : 4, m.c ? m.c.lv : ceCap(c, 4)] : 0}; }),
    p: {a: P.acts.map((a) => [a.u, a.s, a.t, a.o, a.alt || 0]), x: P.sw ? [P.sw.t, P.sw.out, P.sw.in] : 0, n: P.nps}});
}
const tcCe = (no, lb, lv) => { const c = CE_BY_NO.get(no), e = c && (TNP.data.ce[no] || [[]]); return c ? {no: no, c: c, lb: lb, lv: lv, fx: e[lb >= 4 ? e.length - 1 : 0], atk: ceStatsAt(c, lv).atk, cost: TN_CECOST[c.r] || 0, only: c.b || 0} : null; };
function tcField(q) { const f = tnFields(q); return {f: f, w: tnWaves(Object.assign({}, q, {st: q.st.filter((w) => w.e.length)}))}; }
function tcTeam(c, q, F) {
  F = F || tcField(q); const D = TNP.data, who = [], units = [];
  for (const x of c.u) {
    const a = ATLAS_BY_NO.get(x.n), d = D.sv[x.n]; if (!a || !d) return null; const ce = x.c ? tcCe(x.c[0], x.c[1], x.c[2]) : null;
    units.push(tnUnit({key: (x.f ? "f:" : "") + x.n, no: x.n, name: a.n, cls: a.c, rel: (D.rel || {})[d.c], d: d, atk: x.a, npLv: x.l, npV: x.v < 0 ? null : x.v, skV: x.w.map((v) => v < 0 ? null : v), sk: x.s, ap: x.p, friend: !!x.f, ce: ce}, F.f));
    who.push({p: {key: units[units.length - 1].key, no: x.n, cost: d.co || 0, n: a.n, f: a.f, c: a.c, fr: !!x.f, fce: x.f && ce ? ce.c : null, who: ""}, c: ce});
  }
  const P = {acts: c.p.a.map((a) => ({u: a[0], s: a[1], t: a[2], o: a[3], alt: a[4]})), sw: c.p.x ? {t: c.p.x[0], out: c.p.x[1], in: c.p.x[2]} : null, nps: c.p.n};
  const m = c.m && mcById(c.m[0]), T = {units: units, mc: m ? tnMystic(m, c.m[1]) : null, waves: F.w, fields: F.f, turns: 3};
  return {T: T, P: P, r: tnPlay(T, P, TN_LOW), who: who, card: c};
}
// the same plan with your own servants, Craft Essences and Mystic Code as they are now: {miss: [names]} or {r, ces: [the
// Craft Essences you don't have]}; null where there's nothing to say (nobody on your list, somebody else's list)
function tcMine(t) {
  if (S.readOnly || VIEWING() || !owned().length) return null;
  const own = new Map(); owned().forEach((s) => { const a = s.custom ? null : atlasOf(s); if (a) { const l = own.get(a.no); if (l) l.push(s); else own.set(a.no, [s]); } });
  const miss = t.who.filter((m) => !m.p.fr && !own.has(m.p.no)).map((m) => m.p.n); if (miss.length) return {miss: miss};
  const ces = [], used = new Map(), units = [];
  for (let i = 0; i < t.who.length; i++) {
    const m = t.who[i]; if (m.p.fr) { units.push(t.T.units[i]); continue; }
    let ce = m.c; if (ce && cesAny()) { const n = used.get(ce.no) || 0, b = ceMine(ce.c, n); used.set(ce.no, n + 1); if (b.mine) ce = tcCe(ce.no, b.mine.lb, b.mine.lv); else ces.push(ce.c.n); }
    const p = own.get(m.p.no).map((s) => tnMine(s, false, t.T.fields)).find(Boolean); if (!p) return null; units.push(p.make(ce));
  }
  return {r: tnPlay(Object.assign({}, t.T, {units: units, mc: t.T.mc && tnMystic(mcById(t.T.mc.id), mcLvOf(mcById(t.T.mc.id)))}), t.P, TN_LOW), ces: ces};
}

/* ---------- the FGA command ---------- */
function tcFga(t) {
  const U = t.T.units, log = [], r = tnPlay(t.T, t.P, TN_LOW, log), notes = []; if (!r.ok) return null;
  const at = [0, 1, 2].map((i) => i < U.length ? i : -1), back = U.map((u, i) => i).slice(3), say = (w) => { if (!notes.includes(w)) notes.push(w); };
  const hits = new Map(); t.P.nps.flat().forEach((i) => { if (U[i].hits) hits.set(i, (hits.get(i) || 0) + 1); });
  const turns = []; let now = null, turn = -1, aimed = -1, wave = 0;
  const aim = (e) => { if (e == null || e < 0 || e === aimed) return ""; aimed = e; if (e > 2) { say("This wave has more than three enemies at once, and the command can't point at the one it needs. Pick it yourself."); return ""; }
    // (the first enemy stands on the right, and FGA counts from the left)
    say("It picks an enemy with t1, t2 or t3, counted from the left. Check that one the first time you run it."); return "t" + (3 - e); };
  for (const l of log) {
    if (l.t !== turn) { turn = l.t; aimed = -1; now = {s: "", np: "", end: ","}; turns.push(now); }
    if (l.k === "sk") {
      const u = U[l.u], k = u.sk[l.s], p = at.indexOf(l.u), to = []; if (p < 0) return null;
      if (k.alts) to.push("[Ch" + (k.alts > 2 ? 3 : 2) + "ABC".charAt(l.alt) + "]");
      if (k.td) { to.push(k.td[0] > 2 ? "[Np3" + "ABC".charAt(k.td[1]) + "]" : String(7 + k.td[1])); if (k.td[0] > 2) say(`${u.name} asks which Noble Phantasm you want there. Check that it picks the ${{A: "Arts", B: "Buster", Q: "Quick"}[u.np.c]} one.`); }
      if (k.one) to.push(String(at.indexOf(l.o) + 1));
      // the game asks for somebody, but what they get doesn't matter here: whoever does the most of the work
      else if (k.ask) { const o = at.filter((i) => i >= 0 && !(k.other && i === l.u)).sort((a, b) => (hits.get(b) || 0) - (hits.get(a) || 0))[0]; if (o != null) to.push(String(at.indexOf(o) + 1)); }
      now.s += aim(l.e) + "abcdefghi".charAt(p * 3 + l.s) + (to.length > 1 ? "(" + to.join("") + ")" : to.join(""));
    } else if (l.k === "mc") {
      const m = mcById(t.T.mc.id), one = m && m.sk[l.s].fx.some((f) => f.tg === "o"), o = l.o >= 0 ? l.o : at.filter((i) => i >= 0).sort((a, b) => (hits.get(b) || 0) - (hits.get(a) || 0))[0];
      now.s += "jkl".charAt(l.s) + (one ? at.indexOf(o) + 1 : "");
    } else if (l.k === "swap") { const i = at.indexOf(l.out), j = back.indexOf(l.in); if (i < 0 || j < 0) return null; now.s += "x" + (i + 1) + (j + 1); at[i] = l.in; back[j] = l.out; }
    else if (l.k === "np") { now.s += aim(l.e); now.np += 4 + at.indexOf(l.u); }
    else if (l.k === "gone") { const i = at.indexOf(l.u); if (i >= 0) { at[i] = l.in; if (l.in >= 0) back.splice(back.indexOf(l.in), 1); } }
    else if (l.k === "clear") { now.end = ",#,"; wave++; if (wave >= t.T.waves.length) break; }
  }
  return {cmd: turns.map((x, i) => (x.s + x.np || "0") + (i < turns.length - 1 ? x.end : "")).join(""), notes: notes};
}

// @end part
/* ---------- links ---------- */
async function tcCode(c) {
  const b = new TextEncoder().encode(JSON.stringify({r: RG.id, q: c.q, u: c.u.map((x) => [x.n, x.f, x.a, x.l, x.v, x.w, x.s, x.p, x.c]), m: c.m, p: [c.p.a, c.p.x, c.p.n]}));
  if (typeof CompressionStream === "function") try { return "2" + b64e(await packBytes(b, "c")); } catch (e) {}
  return "1" + b64e(b);
}
async function tcDecode(s) {
  const m = /^([12])([A-Za-z0-9_-]{10,6000})$/.exec(String(s || "")); if (!m) return null;
  try {
    let b = b64d(m[2]); if (m[1] === "2") b = await packBytes(b, "d"); if (b.length > 20000) return null;
    const j = JSON.parse(new TextDecoder().decode(b)), c = {q: j.q, m: j.m, u: (Array.isArray(j.u) ? j.u : []).map((x) => ({n: x[0], f: x[1], a: x[2], l: x[3], v: x[4], w: x[5], s: x[6], p: x[7], c: x[8]})), p: {a: j.p[0], x: j.p[1], n: j.p[2]}};
    return {r: j.r === "jp" ? "jp" : "na", c: c};
  } catch (e) { return null; }
}
const tcLink = async (c) => (location.protocol === "file:" ? TC_SITE : location.origin + location.pathname) + "?team=" + await tcCode(c) + "#quests";
// a link that was opened: the code waits in this browser tab, so a reload (also the one that changes Chaldea) keeps it
// @after quests: tcPaint
async function tcFromLink() {
  const q = new URLSearchParams(location.search), code = q.get("team"); let open = false, had = null;
  try { had = sessionStorage.getItem(TC_LINK); } catch (e) {}
  if (code) { q.delete("team"); history.replaceState(history.state, "", location.pathname + (q.toString() ? "?" + q : "") + location.hash); had = "1" + code; open = true; }
  else if (had) open = had.charAt(0) === "1";
  if (!had) return;
  const keep = (v) => { try { if (v) sessionStorage.setItem(TC_LINK, v); else sessionStorage.removeItem(TC_LINK); } catch (e) {} };
  const d = await tcDecode(had.slice(1));
  if (!d) { keep(""); if (open) toast("That team link isn't complete. Ask for it again, and copy all of it."); return; }
  if (d.r !== RG.id) { if (!open) return; keep(had); const n = d.r.toUpperCase(); toastAction(`That team is for ${n}.`, `Open your ${n} Chaldea`, () => rgSwitch(d.r)); return; }
  const c = tcClean(d.c); if (!c) { keep(""); if (open) toast("Somebody in that team isn't in this version's data yet. Reload the page and try again."); return; }
  keep("0" + had.slice(1)); c.id = tcId(c); TC.shared = c; if (open) { TC.open = "s"; qstGo(c.q[0], c.q[1]); withPart("quests", () => setTimeout(() => { const el = document.getElementById("qst-teams"); if (el) el.scrollIntoView({block: "start"}); }, 400)); }
  else if (partHere("quests")) tcPaint(); // (not here yet: it's drawn with the page)
}

window.__fgiTeams = {state: tcState, parse: tcParse, clean: tcClean, decode: tcDecode, code: tcCode, shared: () => TC.shared, merge: (a, b) => EXTRA_MERGE.teams(a, b)};
// @part quests
/* ---------- what it looks like ---------- */
// under every team: the command and the buttons. x: {k, c, open} for a card, nothing for one the finder just found
function tcFootHTML(t, x) {
  const b = qstCur(), c = x ? x.c : b && b.q ? tcOf(t, b.q) : null; if (!c) return "";
  const id = c.id || tcId(c), kept = tcState().some((y) => y.id === id), f = t.r.ok ? tcFga(t) : null, mine = x ? tcMine(t) : null, k = x ? x.k : "f" + id;
  if (!x) TC.mine.set(k, c);
  const lv = x ? `<div class="tc-lv"><b>Counted with</b> ${t.who.map((m, i) => { const u = c.u[i]; return `<span>${esc(m.p.n)}${m.p.fr ? " (friend)" : ""}: NP${u.l}, skills ${u.s.join("/")}${m.p.fr && m.c ? ", " + esc(tnCeName(m.c)) : ""}</span>`; }).join("")}</div>` : "";
  const me = !mine ? "" : mine.miss ? `<p class="tc-me">You don't have ${qstList(mine.miss.map(esc))}.</p>` : `<p class="tc-me">With your own servants as they are now it ${mine.r.ok ? `clears, with ${tnSpare(mine.r.worst).replace(/^(.*) what it takes$/, "$1 the damage it takes")}` : `doesn't clear yet: the hardest wave gets ${Math.floor(Math.min(.99, mine.r.worst) * 100)}% of the way`}.${mine.ces.length ? ` That's with ${qstList(mine.ces.map(esc))}, which you don't have.` : ""}</p>`;
  return `${lv}${me}${f ? `<div class="tc-fga"><span class="tc-l" id="tc-l-${esc(k)}">FGA command</span><code tabindex="0" aria-labelledby="tc-l-${esc(k)}">${esc(f.cmd)}</code><button type="button" class="btn sm" data-tc="fga" data-v="${esc(f.cmd)}">Copy command</button>
      <p class="qst-note">For Fate/Grand Automata's Skill Command. Put the party in the order above${t.who.some((m) => m.p.fr) ? `, with the friend's support ${["1st", "2nd", "3rd", "4th", "5th", "6th"][t.who.findIndex((m) => m.p.fr)]}` : ""}.${f.notes.length ? " " + f.notes.map(esc).join(" ") : ""}</p></div>` : ""}
    <div class="tc-acts">${S.readOnly || VIEWING() ? "" : kept ? `<button type="button" class="btn sm" data-tc="drop" data-k="${esc(k)}" data-id="${esc(id)}">Remove from saved</button>` : `<button type="button" class="btn sm primary" data-tc="save" data-k="${esc(k)}">Save team</button>`}<button type="button" class="btn sm" data-tc="link" data-k="${esc(k)}">Copy link</button>${x && x.k === "s" ? `<button type="button" class="btn sm ghost" data-tc="shut">Close</button>` : ""}</div>`;
}
function tcCardHTML(c, k, q, F) {
  const t = tcTeam(c, q, F); if (!t) return `<p class="tr-none">Somebody in this team isn't in the data any more.</p>`;
  return tnTeamHTML(t, 0, !t.r.ok, {k: k, c: c, open: TC.open === k});
}
const tcHere = (q) => S.readOnly || VIEWING() ? [] : tcState().filter((c) => c.q[0] === q.id && c.q[1] === q.ph);
let tcAsked = false;
function tcQuestHTML(q) {
  const l = tcHere(q), s = TC.shared && TC.shared.q[0] === q.id && (TC.shared.q[1] === q.ph || !TC.shared.q[1]) ? TC.shared : null; if (!l.length && !s) return "";
  if (!TNP.data) {
    if (TNP.err) return `<p class="tr-none">The team${l.length + (s ? 1 : 0) > 1 ? "s" : ""} saved here couldn't be loaded. ${navigator.onLine === false ? "You're offline." : "Try again in a moment."}</p>`;
    if (!tcAsked) { tcAsked = true; tnData().then(() => { TNP.err = false; }, () => { TNP.err = true; }).then(() => { tcAsked = false; tcPaint(); }); }
    return `<div class="skeleton" style="height:84px"></div>`;
  }
  const F = tcField(q);
  return `${s ? `<h4 class="tc-h">Somebody shared this team with you</h4><div class="tn-l">${tcCardHTML(s, "s", q, F)}</div>` : ""}${l.length ? `<h4 class="tc-h">${l.length > 1 ? "Your saved teams" : "Your saved team"}</h4><div class="tn-l">${l.map((c) => tcCardHTML(c, "k" + c.id, q, F)).join("")}</div>` : ""}`;
}
// on the Quests page: everything you kept, by quest
function tcListHTML() {
  const l = S.readOnly || VIEWING() ? [] : tcState(); if (!l.length) return "";
  const row = (c) => { const q = QST.data && QST.data.by.get(c.q[0]), over = q && q.to && !qstOpen(q); return `<li><a class="qst-row tc-row" href="#quest/${c.q[0]}/${c.q[1]}" data-qst="${c.q[0]}" data-ph="${c.q[1]}" data-tc-k="k${esc(c.id)}"><span class="qst-n"><b>${esc((q && q.ph === c.q[1] && q.n) || c.t || "A quest")}</b><small>${[c.r ? tnSpare(c.r) : "", over ? "This quest is over" : ""].filter(Boolean).join(" · ")}</small></span>
    <span class="tc-f">${c.u.map((x) => { const a = ATLAS_BY_NO.get(x.n); return `<img src="${esc(aimg(a.f))}" alt="${esc(a.n)}${x.f ? " (friend)" : ""}" title="${esc(a.n)}${x.f ? " (friend)" : ""}" loading="lazy" decoding="async">`; }).join("")}</span></a></li>`; };
  return `<section class="d-sec tc-list"><div class="sec-head"><h3>Your saved teams</h3></div><ul class="qst-l">${(TC.all ? l : l.slice(0, 5)).map(row).join("")}</ul>${l.length > 5 ? `<button type="button" class="btn ghost sm" data-tc="all">${TC.all ? "Show fewer" : "Show all " + l.length}</button>` : ""}</section>`;
}
const qstListHTMLTc = qstListHTML;
qstListHTML = function () { const h = qstListHTMLTc.apply(this, arguments); return QST.data ? h.replace('<div id="qst-results">', () => tcListHTML() + '<div id="qst-results">') : h; };
function tcPaint() {
  const el = document.querySelector("#qst-teams .tc-b"), b = qstCur(); if (!el || !b || !b.q) return; el.innerHTML = tcQuestHTML(b.q);
}
// after saving or removing: the cards, and the buttons of what the finder shows, with the one that was pressed still in focus
function tcAgain(sel) {
  if (QST.id) { tcPaint(); tnPaint(); } else qstRender();
  const f = sel && [...document.querySelectorAll(sel)].find((x) => x.checkVisibility ? x.checkVisibility() : x.offsetParent); if (f) f.focus({preventScroll: true});
}
async function tcCopy(text, ok, hand) { try { await navigator.clipboard.writeText(text); toast(ok); } catch (e) { hand(); } }
document.addEventListener("click", async (e) => {
  const r = e.target.closest && e.target.closest(".tc-row"); if (r) TC.open = r.dataset.tcK;
  const b = e.target.closest && e.target.closest("[data-tc]"); if (!b) return; const a = b.dataset.tc, k = b.dataset.k;
  if (a === "all") { TC.all = !TC.all; qstRender(); return; }
  if (a === "shut") { TC.shared = null; try { sessionStorage.removeItem(TC_LINK); } catch (er) {} tcPaint(); return; }
  if (a === "fga") { const c = b.parentNode.querySelector("code"); tcCopy(b.dataset.v, "Command copied. Paste it in FGA as the Skill Command.", () => { getSelection().selectAllChildren(c); toast("It's selected. Copy it by hand."); }); return; }
  const c = k === "s" ? TC.shared : k && k.charAt(0) === "k" ? tcState().find((x) => "k" + x.id === k) : TC.mine.get(k); if (!c) return;
  if (a === "link") {
    const u = await tcLink(c); tcCopy(u, "Link copied. Whoever opens it sees this team.", () => { const p = b.closest(".tc-acts"); let i = p.querySelector("input"); if (!i) { i = document.createElement("input"); i.readOnly = true; i.className = "tc-url"; i.setAttribute("aria-label", "The link"); p.appendChild(i); } i.value = u; i.select(); toast("It's selected. Copy it by hand."); });
    return;
  }
  if (S.readOnly || VIEWING()) return;
  if (a === "save") {
    const q = qstCur(), l = tcState(), t = q && q.q && tcTeam(c, q.q); if (!t) return;
    if (l.length >= TC_MAX) { toast(`You have ${TC_MAX} saved teams, and that's the most this keeps. Remove one first.`); return; }
    if (!tcPut([Object.assign({}, c, {at: Date.now(), t: q.q.n, r: Math.round(t.r.worst * 1000) / 1000})].concat(l))) return;
    if (k === "s") { TC.shared = null; try { sessionStorage.removeItem(TC_LINK); } catch (er) {} TC.open = "k" + c.id; }
    toast("Team saved. It's on this quest's page, and in a list on Quests."); tcAgain(`[data-tc="drop"][data-id="${c.id || k.slice(1)}"]`); return;
  }
  if (a === "drop") {
    const was = tcState().find((x) => x.id === b.dataset.id); if (!was || !tcPut(tcState().filter((x) => x !== was))) return; tcAgain(k.charAt(0) === "f" ? `[data-tc="save"][data-k="${k}"]` : "");
    toastAction("Team removed.", "Undo", () => { tcPut(tcState().concat(was)); tcAgain(""); });
  }
});
document.addEventListener("toggle", (e) => {
  const d = e.target; if (!d || !d.matches || !d.matches("#qst-teams .tc-b .tn-team")) return; const k = d.dataset.tnI; if (d.open) TC.open = k; else if (TC.open === k) TC.open = "";
}, true);
Object.assign(window.__fgiTeams, {of: tcOf, team: tcTeam, fga: tcFga, mine: tcMine});
// @end part
// people look for teams on Parties too
function tcPartiesNote() {
  const el = document.getElementById("parties"), n = S.readOnly || VIEWING() ? 0 : tcState().length;
  if (el && el.childElementCount && n && S.tab === "parties" && !S.partyEdit && !el.querySelector(".tc-pt")) el.insertAdjacentHTML("afterbegin", `<p class="tc-pt">${plural(n, "farming team")} from the turn finder ${n === 1 ? "is" : "are"} saved on <button type="button" class="linkish" data-action="tab" data-tab="quests">Quests</button>.</p>`);
}
// (28-speed.js draws a page that waited by its own copy of the function, so both get it)
const renderPartiesTc = renderParties, lazyPartiesTc = lazyReal.renderParties;
renderParties = function () { const r = renderPartiesTc.apply(this, arguments); tcPartiesNote(); return r; };
lazyReal.renderParties = function () { const r = lazyPartiesTc.apply(this, arguments); tcPartiesNote(); return r; };
setTimeout(tcFromLink, 0); // (once the page is up, 99-start.js)
