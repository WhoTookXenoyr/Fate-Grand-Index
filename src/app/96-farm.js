/* ================= 0.99.14: Where to farm (item 16 of the road to 1.0, approved by Noyr on 2 Jan 2027) =================
   "The Planner says what you're short on. This says which free quest to run, how many times and for how much AP."
   - A panel in three places: the Planner for one servant, its "All plans", and the Materials page (for what that page counts).
     Each counts exactly what the "short" numbers beside it do. The quests are fetched only once an open panel needs them.
   - "Least AP" is worked out over every quest at once (farmLP, a dual simplex): one run brings several things you're
     short on, so the best quest for each material by itself, added up, costs more. Its answer is then made whole runs.
     "One by one" is the best quest for each material alone.
   - "Fewer runs" is the same sum with every run counted as FARM_RUN AP more, because 700 runs at 6 AP is cheap and nobody does it.
   - What counts: quests open now that can be done again (qstData, 95-quests.js) at what players got on average, without drop
     bonuses. Left out: first-clear drops, raids (they end when their HP is gone) and averages over fewer than FARM_RUNS runs,
     unless nothing else drops it. An event closes, so it never gets more runs than the AP that refills before then pays for.
     QP comes last: what the runs bring is taken off, and the best QP quest does the rest.
   - Storm Pod quests only when ticked. With a place on the Story page, only the chapters up to there.
   - Settings: evPref.farm {by: "all" | "few" | "one", ev, pod, far}, synced with the other material settings. */
const FARM_RUNS = 100, FARM_DAY = 288, FARM_RUN = 40; // FARM_DAY: the AP that refills in a day, one every 5 minutes
const FARM = {open: {one: true, all: true, mat: false}, all: new Set(), err: false, memo: new Map(), t: 0, view: null};
const farmSet = () => { const f = evPref.farm && typeof evPref.farm === "object" ? evPref.farm : {}, v = Object.assign({by: f.by === "one" || f.by === "few" ? f.by : "all", ev: f.ev !== false, pod: f.pod === true, far: f.far === true}, FARM.view); return v; };

/* ---------- the quests that count ---------- */
// has the story reached this quest's chapter? (Ordeal Call's own quests open after Lostbelt No.7; no place set: everything)
function farmReached(q) {
  const p = stPos(); if (!p) return true;
  const at = chIdx(p.w), w = q.w === 401 ? 311 : q.w, i = chIdx(w);
  return i < 0 || at < 0 || (q.w === 401 ? i < at : i <= at);
}
// [{q, ap, get: {material: a run}}] for these materials
function farmQuests(need, set) {
  const out = [];
  QST.data.q.forEach((q) => {
    if (q.once || q.raid || !q.ap || q.w === 1007 || !qstOpen(q) || (q.to && !set.ev) || (q.pod && !set.pod) || (!set.far && !farmReached(q))) return;
    const get = {}; let any = false;
    (q.d || []).forEach(([id, n, r]) => { const k = matKey(id); if (need.has(k) && n * r > 0) { get[k] = (get[k] || 0) + n * r; any = true; } });
    if (any) out.push({q: q, ap: q.ap, c: q.ap + (set.by === "few" ? FARM_RUN : 0), get: get});
  });
  // averages from a handful of runs are mostly luck
  const sure = new Set(); out.forEach((x) => { if (x.q.runs >= FARM_RUNS) Object.keys(x.get).forEach((k) => sure.add(k)); });
  out.forEach((x) => { if (x.q.runs < FARM_RUNS) Object.keys(x.get).forEach((k) => { if (sure.has(k)) delete x.get[k]; }); });
  return out.filter((x) => Object.keys(x.get).length);
}

/* ---------- the least AP for everything ---------- */
// the smallest sum of cost[j]·x[j] with every row's sum of a[j]·x[j] at least b, x ≥ 0 (costs above 0); null when it can't be done
function farmLP(cost, rows) {
  const n = cost.length, m = rows.length, N = n + m, T = rows.map((r, i) => { const t = new Float64Array(N + 1); for (let j = 0; j < n; j++) t[j] = -r.a[j]; t[n + i] = 1; t[N] = -r.b; return t; });
  const z = new Float64Array(N + 1); for (let j = 0; j < n; j++) z[j] = cost[j];
  const base = rows.map((r, i) => n + i);
  for (let step = 0; step < 4000; step++) {
    let r = -1, low = -1e-9; for (let i = 0; i < m; i++) if (T[i][N] < low) { low = T[i][N]; r = i; }
    if (r < 0) { const x = new Array(n).fill(0); base.forEach((j, i) => { if (j < n) x[j] = Math.max(0, T[i][N]); }); return x; }
    let c = -1, best = Infinity; for (let j = 0; j < N; j++) if (T[r][j] < -1e-9) { const v = z[j] / -T[r][j]; if (v < best - 1e-12) { best = v; c = j; } }
    if (c < 0) return null;
    const R = T[r], p = R[c]; for (let j = 0; j <= N; j++) R[j] /= p;
    for (let i = 0; i < m; i++) { if (i === r) continue; const f = T[i][c]; if (f) for (let j = 0; j <= N; j++) T[i][j] -= f * R[j]; }
    const f = z[c]; if (f) for (let j = 0; j <= N; j++) z[j] -= f * R[j];
    base[r] = c;
  }
  return null;
}
// how much AP refills before each closing time: [[the quests that close then, AP], …]
function farmCaps(qs) {
  const by = new Map(); qs.forEach((x, j) => { if (x.q.to) { const l = by.get(x.q.to); if (l) l.push(j); else by.set(x.q.to, [j]); } });
  const ends = [...by.keys()].sort((a, b) => a - b); let l = [];
  return ends.map((t) => { l = l.concat(by.get(t)); return [l, Math.max(0, (t - qstNow()) / 86400 * FARM_DAY)]; });
}
// (c: what a run costs: its AP, and FARM_RUN more when it's fewer runs you want)
// whole runs: from rounding up, or from rounding down and adding the run that helps most, whichever costs less; then any run not needed goes
function farmWhole(x, qs, ks, need, caps) {
  const fits = (r) => caps.every(([l, ap]) => l.reduce((n, j) => n + r[j] * qs[j].ap, 0) <= ap + 1e-6), sum = (r, k) => r.reduce((n, v, j) => n + (v ? v * (qs[j].get[k] || 0) : 0), 0);
  const cost = (r) => r.reduce((n, v, j) => n + v * qs[j].c, 0);
  const finish = (r, only) => {
    const left = new Map(ks.map((k) => [k, need.get(k) - sum(r, k)]));
    for (let g = 0; g < 2000 && [...left.values()].some((v) => v > 1e-6); g++) {
      let b = -1, bv = 0;
      qs.forEach((q, j) => { if (only && !only[j]) return; let v = 0; for (const k in q.get) { const l = left.get(k); if (l > 1e-6) v += Math.min(1, q.get[k] / l); } v /= q.c; if (v > bv) { r[j]++; if (fits(r)) { bv = v; b = j; } r[j]--; } });
      if (b < 0) return null;
      r[b]++; for (const k in qs[b].get) left.set(k, left.get(k) - qs[b].get[k]);
    }
    r.map((v, j) => j).filter((j) => r[j]).sort((a, b) => qs[b].c - qs[a].c || r[a] - r[b]).forEach((j) => { while (r[j] > 0 && Object.keys(qs[j].get).every((k) => left.get(k) + qs[j].get[k] <= 1e-6)) { r[j]--; for (const k in qs[j].get) left.set(k, left.get(k) + qs[j].get[k]); } });
    return r;
  };
  let up = x.map((v) => Math.ceil(v - 1e-6)); if (!fits(up)) up = null;
  const l = [up && finish(up), finish(x.map((v) => Math.floor(v + 1e-6)))].filter(Boolean);
  let r = l.sort((a, b) => cost(a) - cost(b))[0] || null; if (!r) return null;
  // a quest for a run or two goes when the others can do its bit for next to nothing (0.3%): a shorter list is easier to follow
  const most = cost(r) * 1.003;
  r.map((v, j) => j).filter((j) => r[j] && r[j] < 4).sort((a, b) => r[a] - r[b]).forEach((j) => { if (!r[j]) return; const t = r.slice(); t[j] = 0; const x = finish(t, t.slice()); if (x && cost(x) <= most) r = x; });
  return r;
}
const farmBest = (k, qs) => qs.reduce((b, x) => x.get[k] && (!b || x.ap / x.get[k] < b.ap / b.get[k]) ? x : b, null);
/* need: Map(material → how many you're short). Gives {runs: [{q, n, ap, get}], ap, one: [{k, need, q, n, ap}], none: what no quest here
   drops, late: what only an event drops that closes too soon, qp: {need, got, q, n, ap}} */
function farmPlan(need, set) {
  const want = new Map([...need].filter(([k, n]) => n > 0)), qs = farmQuests(want, set), out = {runs: [], ap: 0, one: [], none: [], late: [], qp: null};
  const mats = [...want.keys()].filter((k) => k !== "qp"), has = (k, l) => l.some((x) => x.get[k]);
  // (by itself: not an event quest that closes before your AP gets there, if something else drops it)
  const inTime = (k) => qs.filter((x) => x.get[k] && (!x.q.to || want.get(k) / x.get[k] * x.ap <= (x.q.to - qstNow()) / 86400 * FARM_DAY));
  mats.forEach((k) => { const b = farmBest(k, inTime(k)) || farmBest(k, qs); if (b) { const n = Math.ceil(want.get(k) / b.get[k] - 1e-9); out.one.push({k: k, need: want.get(k), q: b.q, n: n, ap: n * b.ap}); } else out.none.push(k); });
  let ks = mats.filter((k) => has(k, qs)), use = qs.filter((x) => ks.some((k) => x.get[k]));
  const solve = () => {
    if (!ks.length) return [];
    const caps = farmCaps(use), rows = ks.map((k) => ({a: use.map((x) => (x.get[k] || 0) / want.get(k)), b: 1}));
    caps.forEach(([l, ap]) => { const a = new Array(use.length).fill(0), by = Math.max(ap, 1); l.forEach((j) => { a[j] = -use[j].ap / by; }); rows.push({a: a, b: -ap / by}); });
    const x = farmLP(use.map((v) => v.c), rows); return x && farmWhole(x, use, ks, want, caps);
  };
  let r = solve();
  // only an event drops it, and it closes before your AP gets there: the rest of the plan goes on without it
  if (!r) { const stay = use.filter((x) => !x.q.to); out.late = ks.filter((k) => !has(k, stay)); ks = ks.filter((k) => has(k, stay)); use = use.filter((x) => ks.some((k) => x.get[k])); r = solve() || (use = stay, solve()) || []; }
  r.forEach((n, j) => { if (n) { out.runs.push({q: use[j].q, n: n, ap: n * use[j].ap, get: use[j].get}); out.ap += n * use[j].ap; } });
  out.runs.sort((a, b) => !!b.q.to - !!a.q.to || b.ap - a.ap);
  if (want.has("qp")) {
    const per = (q) => q.d.reduce((n, x) => n + (x[0] === 1 ? x[1] * x[2] : 0), 0), got = out.runs.reduce((n, x) => n + x.n * per(x.q), 0), left = want.get("qp") - got, b = farmBest("qp", qs.filter((x) => !x.q.to)) || farmBest("qp", qs);
    out.qp = {need: want.get("qp"), got: got, left: Math.max(0, left), q: b && b.q, n: 0, ap: 0}; if (b && left > 0) { out.qp.n = Math.ceil(left / b.get.qp); out.qp.ap = out.qp.n * b.ap; }
  }
  return out;
}

/* ---------- what you're short on, in each of the three places ---------- */
function farmNeed(at) {
  const m = new Map(), add = (k, n) => { const s = n - haveOf(k); if (s > 0 && k !== String(GRAIL_ID)) m.set(k, s); };
  if (at === "mat") { if (!MT.need) matNeeds(); MT.need.forEach((n, k) => add(k, n)); return m; }
  const s = S.servants.find((x) => x.id === shownId()), a = s && atlasOf(s), c = at === "all" ? allPlans() : a ? planCost(s, a, planOf(s, a)) : null; if (!c) return m;
  c.items.forEach((n, id) => add(String(id), n)); add("qp", c.qp); return m;
}
function farmOf(at) {
  const need = farmNeed(at), set = farmSet(), p = stPos(), sig = JSON.stringify([RG.id, [...need], set, p && p.w, Math.floor(qstNow() / 3600)]);
  if (!FARM.memo.has(sig)) { if (FARM.memo.size > 8) FARM.memo.clear(); FARM.memo.set(sig, farmPlan(need, set)); }
  return FARM.memo.get(sig);
}

/* ---------- drawing ---------- */
const farmDays = (ap) => { const d = ap / FARM_DAY; return d < 1 ? "less than a day" : `about ${plural(Math.round(d), "day")}`; };
const farmName = (k) => (MAT_INFO.get(k) || {n: "Item " + k}).n, farmIc = (k) => matIc(MAT_INFO.get(k) || {});
function farmRow(q, n, ap, gets) {
  const day = q.day ? q.day.includes(qstToday()) ? "open today" : "on " + qstList(q.day.filter((d) => d % 6).map((d) => QST_DAYS[d].slice(0, 3)).concat("the weekend")) : q.to ? "until " + qstWhen(q.to) : "";
  const sub = [q.w === 1002 || !q.sp || q.sp === "-" ? "" : esc(q.sp), esc(qstWar(q)), qstCost(q)].filter(Boolean).join(" · ");
  return `<li class="fm-row"><span class="fm-x"><b>${fmt(n)}×</b><small>${fmt(ap)} AP</small></span><span class="fm-q"><a href="#quest/${q.id}" data-qst="${q.id}">${esc(q.n)}</a><small>${sub}${day ? ` · <i>${esc(day)}</i>` : ""}</small></span><span class="fm-get">${gets}</span></li>`;
}
const farmGet = (k, n) => `<span title="${esc(farmName(k))}">${farmIc(k)}<b>${n >= 10 ? fmt(Math.round(n)) : n.toFixed(1)}</b><span class="sr"> ${esc(farmName(k))}</span></span>`;
function farmBody(at) {
  const need = farmNeed(at), set = farmSet();
  if (!QST.data) return FARM.err ? `<p class="fm-note">The quests couldn't be loaded.</p><button type="button" class="btn sm" data-farm-retry>Try again</button>` : `<div class="skeleton" style="height:120px"></div>`;
  const P = farmOf(at), one = set.by === "one", list = one ? P.one : P.runs, full = FARM.all.has(at), cut = full || list.length <= 10 ? list : list.slice(0, 8);
  const names = (l) => l.map((k) => esc(farmName(k))).join(", "), seg = (v, t) => `<button type="button" data-farm-by="${v}" aria-pressed="${set.by === v}">${t}</button>`;
  const ev = QST.data.q.some((q) => q.to && qstOpen(q) && !q.raid && !q.once), pod = QST.data.q.some((q) => q.pod), pos = stPos(), tick = (k, on, t) => `<label><input type="checkbox" data-farm-set="${k}"${on ? " checked" : ""}> ${t}</label>`;
  const rows = one ? cut.map((x) => farmRow(x.q, x.n, x.ap, farmGet(x.k, x.need))).join("") : cut.map((x) => farmRow(x.q, x.n, x.ap, Object.keys(x.get).filter((k) => k !== "qp").map((k) => [k, x.n * x.get[k]]).sort((a, b) => b[1] / need.get(b[0]) - a[1] / need.get(a[0])).filter((v, i) => !i || v[1] >= .5).map(([k, n]) => farmGet(k, n)).join(""))).join("");
  const qp = P.qp, qpHTML = !qp ? "" : !one && !qp.left && P.runs.length ? `<p class="fm-note">These runs bring the QP you're short too.</p>`
    : qp.q ? (() => { const n = one ? Math.ceil(qp.need / qstDrops(qp.q).find((x) => x.k === "qp").avg) : qp.n, l = one ? qp.need : qp.left; return `<p class="fm-h">${one || !P.runs.length ? "For the QP" : `For the QP still missing <small>the runs above bring ${qpShort(Math.round(qp.got))}</small>`}</p><ul class="fm-l">${farmRow(qp.q, n, n * qp.q.ap, `<span title="QP">${farmIc("qp")}<b>${qpShort(Math.ceil(l))}</b></span>`)}</ul>`; })() : `<p class="fm-note">No quest here drops QP.</p>`;
  return `<div class="fm-tools"><div class="seg" role="group" aria-label="Plan for">${seg("all", "Least AP")}${seg("few", "Fewer runs")}${seg("one", "One by one")}</div>${ev ? tick("ev", set.ev, "Event quests") : ""}${pod ? tick("pod", set.pod, "Storm Pod quests") : ""}${pos ? tick("far", set.far, `Chapters past ${esc(STORY_BY.get(pos.w).n)}`) : ""}</div>
    ${list.length ? `<p class="fm-sum" role="status">${one ? `The best quest for each material by itself. Most runs bring other things you need too, so together it's less.` : `<b>${fmt(P.ap)} AP</b> in ${plural(P.runs.reduce((n, x) => n + x.n, 0), "run").replace(/^\d+/, (v) => fmt(Number(v)))} of ${plural(P.runs.length, "quest")}. That's ${farmDays(P.ap)} of AP refilling by itself.`}</p><ul class="fm-l">${rows}</ul>${list.length > cut.length ? `<button type="button" class="btn ghost sm" data-farm-all="${at}">Show all ${list.length}</button>` : ""}` : ""}
    ${qpHTML}
    ${P.late.length && !one ? `<p class="fm-note">Only the event drops ${names(P.late)}, and it closes before your AP gets there.</p>` : ""}
    ${P.none.length ? `<p class="fm-note">No quest here drops ${names(P.none)}.</p>` : ""}
    <p class="fm-note">Averages from players' recorded runs, without drop bonuses, so luck can make it more or less.${ev && set.ev ? " Raids aren't counted." : ""}</p>`;
}
function farmHTML(at) {
  const n = farmNeed(at).size; if (!n) return "";
  return `<details class="fm-d" data-farm-d="${at}"${FARM.open[at] ? " open" : ""}><summary><b>Where to farm</b><small>which quests to run for what you're short on</small></summary><div class="fm-b">${FARM.open[at] ? farmBody(at) : ""}</div></details>`;
}
// fills the panels on the page; the quests are asked for only when an open one is really in view of somebody
function farmPaint() {
  document.querySelectorAll("[data-farm]").forEach((el) => {
    const at = el.dataset.farm, a = document.activeElement, d = a && el.contains(a) ? a.dataset : null; let wait = false;
    try { const h = farmHTML(at); if (el.__h !== h || !el.firstChild === !!h) { el.innerHTML = h; el.__h = h; } wait = !!h; } catch (e) { console.error(e); el.innerHTML = ""; }
    if (d) { const f = el.querySelector(d.farmBy ? `[data-farm-by="${d.farmBy}"]` : d.farmSet ? `[data-farm-set="${d.farmSet}"]` : d.farmAll ? ".fm-l a" : "summary"); if (f) f.focus({preventScroll: true}); }
    const outer = el.closest("details.pl");
    if (wait && !QST.data && !FARM.err && FARM.open[at] && (!outer || outer.open) && el.offsetParent) qstData().then(farmPaint, () => { FARM.err = true; farmPaint(); });
  });
}
const farmSoon = () => { clearTimeout(FARM.t); FARM.t = setTimeout(farmPaint, 250); };
const renderDossierFm = renderDossier;
renderDossier = function () { const r = renderDossierFm.apply(this, arguments); farmPaint(); return r; };
const matRenderFm = matRender;
matRender = function () { const r = matRenderFm.apply(this, arguments); farmPaint(); return r; };
// a count changed, wherever that was typed
const evPrefSaveFm = evPrefSave;
evPrefSave = function () { evPrefSaveFm(); farmSoon(); };
document.addEventListener("toggle", (e) => {
  const d = e.target; if (!d || !d.matches) return;
  if (d.matches("details.pl")) { if (d.open) farmPaint(); return; }
  if (!d.matches(".fm-d") || FARM.open[d.dataset.farmD] === d.open) return;
  FARM.open[d.dataset.farmD] = d.open; farmPaint();
}, true);
function farmPut(k, v) {
  if (S.readOnly) FARM.view = Object.assign({}, FARM.view, {[k]: v}); // (someone else's list: nothing of yours is saved)
  else { evPrefFresh(); FARM.view = null; evPref.farm = Object.assign({}, farmSet(), {[k]: v}); evPrefSave(); }
  farmPaint();
}
document.addEventListener("change", (e) => { const t = e.target; if (t && t.matches && t.matches("[data-farm-set]")) farmPut(t.dataset.farmSet, t.checked); });
document.addEventListener("click", (e) => {
  const b = e.target.closest && e.target.closest("[data-farm] button"); if (!b) return; const d = b.dataset;
  if (d.farmBy) farmPut("by", d.farmBy);
  else if (d.farmAll) { FARM.all.add(d.farmAll); farmPaint(); }
  else if (d.farmRetry != null) { FARM.err = false; farmPaint(); }
});
// for the tests
window.__fgiFarm = {plan: (need, set) => qstData().then(() => { const p = farmPlan(new Map(Object.entries(need)), Object.assign({ev: true, pod: false, far: true}, set)); const o = (x) => x && Object.assign({}, x, {q: x.q && x.q.id}); return Object.assign({}, p, {runs: p.runs.map(o), one: p.one.map(o), qp: o(p.qp)}); }), lp: farmLP, of: farmOf};
