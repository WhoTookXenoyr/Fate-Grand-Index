// @part quests
/* ================= The turn finder, part 2: looking for teams =================
   There are far more teams than anyone could try (150 servants, 100 Craft Essences, every skill in every turn), so this is a
   guided guess, made over and over: it takes a damage dealer, puts people beside them, and then keeps changing one small thing
   (a skill a turn later, another Craft Essence, someone else in the third place). A change that helps stays; one that hurts
   stays now and then, less and less often, so that it doesn't get stuck on the first idea ("simulated annealing").
   - First a short look at every promising damage dealer, then a longer one at those that came closest.
   - tnPlay (96-turns-engine.js) is the judge, always on the lowest roll.
   - It runs in slices between which the page can draw, on the page itself: a worker would need a file of its own, and the page
     also has to work opened from disk. So tnSearch gives back an object with step(ms), and 98-turns.js calls it.
   - "Nothing found" means just that: not that there is no team. The page says so. */
const TN_COST = 115; // what a party may cost, without the friend (a Master around Lv 150)

// quick random numbers that can be repeated (the tests need the same search twice)
function tnRandom(seed) { let a = seed >>> 0 || 1; return () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
// how hard someone hits each wave alone: their own skills, a full gauge, nobody's help
function tnAlone(u, waves, fields) {
  if (!u.hits) return null;
  const full = Object.assign({}, u, {always: u.always.concat([{k: "gain+", g: "s", v: 100, d: 0, n: 0, alt: -1, bg: 0}])});
  const acts = [0, 1, 2].filter((s) => u.sk[s]).map((s) => ({u: 0, s: s, t: 0, o: 0, alt: 0}));
  return waves.map((w) => tnPlay({units: [full], mc: null, waves: [w], fields: fields, turns: 1}, {acts: acts, sw: null, nps: [[0]]}, TN_LOW).worst);
}
// what someone gives the others: [NP charge, {B, A, Q: how much the damage of such a card grows}]
function tnGives(u) {
  let c = 0; const up = {B: 0, A: 0, Q: 0};
  const see = (f, w) => {
    const v = (Array.isArray(f.v) ? f.v[0] : f.v) * w; if (!"oaxfyEe".includes(f.g) || f.alt > 0) return;
    if (f.k === "gain+") c += v * (f.g === "o" ? 1 : 1.4); else if (f.k === "turn") c += v * 1.5; else if (f.k === "cd") c += v * 12;
    else if (f.k === "oc") ["B", "A", "Q"].forEach((k) => { up[k] += v * 12; });
    else if (["card", "res", "atk", "def", "np", "pow", "gain"].includes(f.k)) (f.cards || "BAQ").split("").forEach((k) => { up[k] += v * (f.k === "gain" ? 0.3 : f.op ? 0.35 : f.k === "card" || f.k === "res" ? 0.75 : f.k === "np" ? 0.55 : 0.65); });
  };
  u.sk.forEach((k) => { if (k) k.fx.forEach((f) => see(f, f.d === 1 ? 0.7 : 1)); }); u.always.forEach((f) => { if (f.g !== "s") see(f, 1); });
  return [c, up];
}
// of all Craft Essences only the ones worth trying: for each card the best for damage at every starting charge, and the best
// few for NP gain and for the others
function tnCePool(list, waves) {
  const foes = waves.flatMap((w) => w.e), share = (ks) => ks ? foes.filter((e) => ks.some((k) => e.tr.has(k))).length / foes.length : 1;
  const rows = list.map((c) => {
    const r = {c: c, g: 0, give: 0, gain: 0, up: {B: 1, A: 1, Q: 1}}, s = {B: [0, 0, 0], A: [0, 0, 0], Q: [0, 0, 0]};
    c.fx.forEach((f) => {
      const v = Array.isArray(f.v) ? f.v[0] : f.v, w = f.me || f.w ? 0.6 : 1;
      if (f.k === "entry") { (f.fx || []).forEach((x) => { if (x.k === "gain+") r.give += x.v; }); return; }
      if (f.k === "gain+") { if (f.g === "s") r.g += v; else r.give += v; return; }
      if (f.g !== "s" && f.g !== "a" && f.g !== "f") return; if (f.k === "turn") r.gain += v * 2; if (f.k === "gain") r.gain += v;
      const i = f.k === "card" ? 0 : f.k === "atk" ? 1 : f.k === "np" || f.k === "pow" ? 2 : f.k === "oc" ? 1 : -1; if (i < 0) return;
      const cs = f.c ? f.c.map((x) => TN_WORD[x]).filter(Boolean) : ["B", "A", "Q"]; (cs.length ? cs : ["B", "A", "Q"]).forEach((k) => { s[k][i] += (f.k === "oc" ? 6 : v) * w * share(f.op) * (f.n && f.n < 3 ? 0.6 : 1); });
    });
    ["B", "A", "Q"].forEach((k) => { r.up[k] = (1.6 + s[k][0] / 100) * (1.5 + s[k][1] / 100) * (1.6 + s[k][2] / 100) * (12000 + c.atk) / 1e4; });
    return r;
  });
  const keep = new Set();
  ["B", "A", "Q"].forEach((k) => {
    const l = rows.slice().sort((a, b) => b.up[k] - a.up[k] || b.g - a.g); let g = -1, n = 0;
    l.forEach((r) => { if (r.g > g) { keep.add(r.c); if (++n >= 2) { g = r.g; n = 0; } } });
  });
  rows.slice().sort((a, b) => b.gain - a.gain).slice(0, 3).forEach((r) => { if (r.gain) keep.add(r.c); });
  rows.slice().sort((a, b) => b.give - a.give).slice(0, 3).forEach((r) => { if (r.give) keep.add(r.c); });
  return [...keep];
}

/* ---------- the search ----------
   o: {own: [{key, no, cost, make(ce) → a unit}], friends: [the same], ces: [{no, lb, fx, atk, n (copies), cost, only (a Bond CE's
   servant)}], mcs: [tnMystic's], waves, fields, turns, seed, must (a key that has to be in it)}.
   Gives {step(ms) → true when done, part (0 to 1), best: [{team, mc, P, r}], tried, seen} */
function tnSearch(o) {
  const rnd = tnRandom(o.seed || 1), pick = (l) => l[rnd() * l.length | 0], early = (l) => l[Math.min(l.length - 1, rnd() * rnd() * l.length | 0)];
  const turns = o.turns || 3, W = o.waves, pool = tnCePool(o.ces.filter((c) => !c.only), W), bond = o.ces.filter((c) => c.only);
  const memo = new Map(), unit = (p, c) => { const k = p.key + "|" + (c ? c.no + "." + c.lb : ""); let u = memo.get(k); if (!u) memo.set(k, u = p.make(c)); return u; };
  const all = o.own.concat(o.friends);
  // who's worth a place
  const hit = [], giver = [];
  all.forEach((p) => {
    const u = unit(p, null); p.fr = o.friends.includes(p); const a = tnAlone(u, W, o.fields), g = tnGives(u); p.card = u.np ? u.np.c : ""; p.give = g;
    if (a) { const l = a.map((x) => Math.log(Math.max(0.01, Math.min(x, 2)))), avg = l.reduce((x, y) => x + y, 0) / l.length, self = u.sk.reduce((s, k) => s + (k ? k.fx.reduce((t, f) => t + (f.k === "gain+" && "saf".includes(f.g) ? (Array.isArray(f.v) ? 0 : f.v) : 0), 0) : 0), 0);
      p.val = Math.max(avg, Math.max(...l) - 1.2) + Math.min(self, 100) * 0.006 + (u.np.tg === "AoE" ? 0.2 : 0); p.ok = true; hit.push(p); }
    giver.push(p);
  });
  hit.sort((a, b) => b.val - a.val);
  const sup = new Set(), take = (l, f, n) => l.slice().sort((a, b) => f(b) - f(a)).slice(0, n).forEach((p) => sup.add(p));
  [o.own, o.friends].forEach((l, i) => { take(l, (p) => p.give[0], i ? 6 : 10); ["B", "A", "Q"].forEach((k) => take(l, (p) => p.give[0] * 0.6 + p.give[1][k], i ? 4 : 7)); });
  const must = o.must ? all.find((p) => p.key === o.must) : null;
  const supO = [...sup].filter((p) => !p.fr), supF = [...sup].filter((p) => p.fr), hitO = hit.filter((p) => !p.fr).slice(0, 24), hitF = hit.filter((p) => p.fr).slice(0, 4);
  const leads = (must && must.ok ? [must] : hit.filter((p, i) => i < 22 || (p.fr && hitF.slice(0, 2).includes(p)))).slice(0, 22);
  const bests = new Map(); let tried = 0;

  // a try: {m: [{p, c}] (the first three in front), mc, P}
  const acts = (i, u) => { const l = []; for (let s = 0; s < 3; s++) if (u.sk[s]) l.push({u: i, s: s, t: rnd() * turns | 0, o: 0, alt: u.sk[s].alts ? rnd() * u.sk[s].alts | 0 : 0}); return l; };
  const mcActs = (mc) => { const l = []; if (mc) mc.sk.forEach((k, s) => { if (k && !k.swap) l.push({u: -1, s: s, t: rnd() * turns | 0, o: 0, alt: 0}); }); return l; };
  const clone = (x) => ({m: x.m.slice(), mc: x.mc, P: {acts: x.P.acts.map((a) => ({u: a.u, s: a.s, t: a.t, o: a.o, alt: a.alt})), sw: x.P.sw && {t: x.P.sw.t, out: x.P.sw.out, in: x.P.sw.in}, nps: x.P.nps.map((l) => l.slice())}});
  const units = (x) => x.m.map((s) => unit(s.p, s.c));
  const legal = (x) => {
    const nos = new Set(), used = new Map(); let fr = 0, cost = 0;
    for (const s of x.m) { if (s.p.fr) { if (++fr > 1) return false; continue; } if (nos.has(s.p.no)) return false; nos.add(s.p.no); cost += s.p.cost; if (s.c) { const k = s.c.no + "." + s.c.lb, n = (used.get(k) || 0) + 1; if (n > s.c.n) return false; used.set(k, n); cost += s.c.cost; } }
    return cost <= (o.cost || TN_COST) && x.m.length - fr <= 5 && (!must || x.m.some((s) => s.p === must));
  };
  const ceFor = (p) => { if (p.fr) return null; const b = bond.filter((c) => c.only === p.no); return b.length && rnd() < 0.1 ? pick(b) : pool.length && rnd() < 0.95 ? pick(pool) : null; };
  const someone = (x, lead) => { const fr = x.m.some((s) => s.p.fr), r = rnd(); if (!fr && supF.length && r < 0.45) return rnd() < 0.85 || !hitF.length ? pick(supF) : pick(hitF); return r < 0.75 || !hitO.length ? (supO.length ? pick(supO) : pick(all)) : early(hitO); };
  const score = (x, log) => { tried++; return tnPlay({units: units(x), mc: x.mc, waves: W, fields: o.fields, turns: turns}, x.P, TN_LOW, log); };
  function fresh(lead) {
    for (let n = 0; n < 60; n++) {
      const x = {m: [{p: lead, c: ceFor(lead)}], mc: o.mcs.length ? pick(o.mcs) : null, P: {acts: [], sw: null, nps: []}}, size = Math.min(all.length, rnd() < 0.55 ? 4 : 3);
      for (let k = 0; k < 20 && x.m.length < size; k++) { const p = must && !x.m.some((s) => s.p === must) ? must : someone(x); x.m.push({p: p, c: ceFor(p)}); if (!legal(x)) x.m.pop(); }
      if (!legal(x)) continue;
      const U = units(x); U.forEach((u, i) => x.P.acts.push(...acts(i, u))); x.P.acts.push(...mcActs(x.mc));
      for (let t = 0; t < turns; t++) x.P.nps.push([0]);
      if (x.m.length > 3 && x.mc && x.mc.swap != null) x.P.sw = {t: rnd() * turns | 0, out: 1 + (rnd() * 2 | 0), in: 3};
      return x;
    }
    return null;
  }
  // one small change
  function change(x, deep) {
    const P = x.P, n = x.m.length, r = rnd(), A = P.acts;
    if (r < 0.3 && A.length) { const a = pick(A); a.t = rnd() * turns | 0; if (rnd() < 0.3) a.o = rnd() * n | 0; return true; }
    if (r < 0.42 && A.length) { const a = pick(A); a.o = rnd() * n | 0; return true; }
    if (r < 0.46 && A.length) { const a = pick(A), u = a.u >= 0 ? unit(x.m[a.u].p, x.m[a.u].c) : null; if (u && u.sk[a.s].alts) a.alt = rnd() * u.sk[a.s].alts | 0; else { const i = A.indexOf(a); A.splice(i, 1); A.splice(rnd() * (A.length + 1) | 0, 0, a); } return true; }
    if (r < 0.5 && A.length > 1) { const t = rnd() * turns | 0, v = rnd() * turns | 0, i = rnd() * n | 0; A.forEach((a) => { if (a.o === i || a.u === i) { if (a.t === t) a.t = v; else if (a.t === v) a.t = t; } }); return t !== v; }
    if (r < 0.62) { // who uses a Noble Phantasm
      const l = pick(P.nps), i = rnd() * n | 0, at = l.indexOf(i);
      if (at >= 0) { if (l.length > 1 && rnd() < 0.4) { l.splice(at, 1); l.unshift(i); } else if (l.length > 1) l.splice(at, 1); else l[0] = rnd() * n | 0; }
      else if (rnd() < 0.5 && l.length) l[rnd() * l.length | 0] = i; else l.splice(rnd() * (l.length + 1) | 0, 0, i);
      return true;
    }
    if (r < 0.7) { // Order Change
      if (!x.mc || x.mc.swap == null || n < 4) { const w = o.mcs.find((m) => m.swap != null); if (!w || n < 4 || rnd() > 0.3) return false; x.mc = w; P.acts = A.filter((a) => a.u >= 0).concat(mcActs(w)); }
      P.sw = rnd() < 0.1 ? null : {t: rnd() * turns | 0, out: rnd() * 3 | 0, in: 3 + (rnd() * (n - 3) | 0)}; return true;
    }
    if (r < 0.82) { const s = pick(x.m), c = ceFor(s.p); if (s.p.fr) return false; if (rnd() < 0.15) { const q = pick(x.m); if (q.p.fr) return false; x.m[x.m.indexOf(s)] = {p: s.p, c: q.c}; x.m[x.m.indexOf(q)] = {p: q.p, c: s.c}; } else x.m[x.m.indexOf(s)] = {p: s.p, c: c}; return legal(x); }
    if (r < 0.86) { if (o.mcs.length < 2) return false; const m = pick(o.mcs); if (m === x.mc) return false; x.mc = m; P.acts = A.filter((a) => a.u >= 0).concat(mcActs(m)); if (m.swap == null) P.sw = null; else if (n > 3) P.sw = {t: rnd() * turns | 0, out: rnd() * 3 | 0, in: 3}; return true; }
    if (r < 0.9 && n > 1) { // two change places
      const i = rnd() * n | 0, j = rnd() * n | 0; if (i === j) return false; const f = (k) => k === i ? j : k === j ? i : k;
      const s = x.m[i]; x.m[i] = x.m[j]; x.m[j] = s; A.forEach((a) => { a.u = f(a.u); a.o = f(a.o); }); P.nps = P.nps.map((l) => l.map(f)); return true;
    }
    if (!deep) return false;
    if (r < 0.915 && n < 5 && n < all.length) { const p = someone(x); x.m.push({p: p, c: ceFor(p)}); A.push(...acts(n, unit(p, x.m[n].c))); return legal(x); }
    const i = rnd() * n | 0; if (i === 0 && x.m[0].p === x.lead) return false; const p = someone({m: x.m.filter((s, k) => k !== i)});
    if (p === x.m[i].p) return false; x.m[i] = {p: p, c: x.m[i].c && !p.fr && !x.m[i].c.only && rnd() < 0.5 ? x.m[i].c : ceFor(p)};
    P.acts = A.filter((a) => a.u !== i).concat(acts(i, unit(p, x.m[i].c))); return legal(x);
  }
  const keyOf = (x) => x.m.map((s) => s.p.key).sort().join("+");
  function keep(x, r) { const k = keyOf(x), b = bests.get(k); if (!b || r.score > b.r.score) bests.set(k, {x: clone(x), r: r}); }
  // one run: n changes, colder and colder
  function* run(x, n, hot, deep, lead) {
    let r = score(x), best = r, bx = x; x.lead = lead;
    for (let i = 0; i < n; i++) {
      const y = clone(x); y.lead = lead; if (!change(y, deep)) continue; if (rnd() < 0.25) change(y, false); if (!legal(y)) continue;
      const q = score(y), T = hot * Math.pow(0.03, i / n);
      if (q.score >= r.score || rnd() < Math.exp((q.score - r.score) / T)) { x = y; r = q; if (r.score > best.score) { best = r; bx = x; if (best.ok) keep(bx, best); } }
      if (i % 50 === 49) yield i / n;
    }
    keep(bx, best); return {x: bx, r: best};
  }
  const S = {part: 0, best: [], get tried() { return tried; }, seen: leads.length, pool: pool.length, done: false};
  function* plan() {
    const eff = o.effort || 1, rows = [], A = Math.round(1500 * eff), B = Math.round(6000 * eff), C = Math.round(1500 * eff);
    for (let i = 0; i < leads.length; i++) for (let k = 0; k < 2; k++) {
      const x = fresh(leads[i]); if (!x) continue; const g = run(x, A, 0.35, true, leads[i]); let q; while (!(q = g.next()).done) { S.part = (i * 2 + k + q.value) / leads.length / 2 * 0.4; yield; }
      rows.push(Object.assign({l: leads[i]}, q.value));
    }
    rows.sort((a, b) => b.r.score - a.r.score);
    const go = rows.slice(0, 10);
    for (let i = 0; i < go.length; i++) { const g = run(clone(go[i].x), B, 0.25, true, go[i].l); let q; while (!(q = g.next()).done) { S.part = 0.4 + (i + q.value) / go.length * 0.45; yield; } }
    const top = [...bests.values()].sort((a, b) => b.r.score - a.r.score).slice(0, 10);
    for (let i = 0; i < top.length; i++) { const g = run(clone(top[i].x), C, 0.08, false, null); let q; while (!(q = g.next()).done) { S.part = 0.85 + (i + q.value) / top.length * 0.15; yield; } }
  }
  const it = plan();
  S.list = () => [...bests.values()].sort((a, b) => b.r.ok - a.r.ok || b.r.score - a.r.score);
  S.step = (ms) => { const end = performance.now() + ms; while (performance.now() < end) if (it.next().done) { S.part = 1; S.done = true; return true; } return false; };
  return S;
}
// a plan without what it doesn't need: skills that change nothing that matters are taken out one by one, and then whoever
// has nothing to do. T.units and who (any list that runs beside it) lose the same places. Gives null if it isn't a clear on
// every roll after all.
function tnTidy(T, P, who) {
  let r = tnPlay(T, P, TN_LOW); if (!r.ok) return {T: T, P: P, r: r, who: who};
  const less = (Q, V) => { const q = tnPlay(V || T, Q, TN_LOW); if (q.ok && (q.worst >= r.worst * 0.985 || q.worst >= 1.5)) { P = Q; if (V) T = V; r = q; return true; } return false; };
  P = {acts: P.acts.filter((a) => a.t < T.turns), sw: P.sw, nps: P.nps};
  if (P.sw) less({acts: P.acts, sw: null, nps: P.nps});
  for (let i = P.acts.length - 1; i >= 0; i--) less({acts: P.acts.filter((a, k) => k !== i), sw: P.sw, nps: P.nps});
  for (let t = 0; t < P.nps.length; t++) for (let i = P.nps[t].length - 1; i >= 0; i--) less({acts: P.acts, sw: P.sw, nps: P.nps.map((m, k) => k === t ? m.filter((x, j) => j !== i) : m)});
  for (let i = T.units.length - 1; i >= 0; i--) {
    if (T.units.length < 2 || P.acts.some((a) => a.u === i) || P.nps.some((l) => l.includes(i)) || (P.sw && (P.sw.in === i || P.sw.out === i))) continue;
    const f = (k) => k > i ? k - 1 : k === i ? 0 : k, V = Object.assign({}, T, {units: T.units.filter((u, k) => k !== i)});
    if (less({acts: P.acts.map((a) => Object.assign({}, a, {u: f(a.u), o: f(a.o)})), sw: P.sw && {t: P.sw.t, out: f(P.sw.out), in: f(P.sw.in)}, nps: P.nps.map((l) => l.map(f))}, V) && who) who = who.filter((w, k) => k !== i);
  }
  return [1, TN_HIGH].every((roll) => tnPlay(T, P, roll).ok) ? {T: T, P: P, r: r, who: who} : null;
}
// @end part
