// @part quests
/* ================= 0.99.11: The turn finder, part 1: playing three turns (item 26 of the road to 1.0, approved by Noyr on 2 Jan 2027) =================
   "Searches your servants, Craft Essences, Mystic Codes and friends' supports for teams that clear in 3 turns, with the
   worst-roll margin shown."
   This file plays a plan: who is there, which skill when and on whom, who uses their Noble Phantasm in which turn. It says
   what's left of every wave. 97-turns-search.js tries a great many plans, 98-turns.js is the page.
   - Unlike Battle (49a) nothing is left to chance or to the computer's taste: Noble Phantasms only, no Command Cards, no
     critical hits, and every roll is the one asked for (0.9 is the lowest). What a plan clears here on the lowest roll, it
     clears in the game.
   - What skills do comes from the game's own numbers (tools/team_data.py, which explains every letter), not from their words.
   - The formulas are Battle's and the damage calculator's: ATK × 0.23 × NP × card × class × attribute × ATK and DEF ×
     (NP Strength + special attack) × super effective, plus Damage Plus; NP comes back hit by hit, half as much again once
     an enemy has no HP left.
   - Not in it: what the enemies do. Nobody of yours falls, and an enemy's own skills aren't known.
   It's made to be quick (tens of thousands of plans a second), so everything about a servant that doesn't change is worked
   out once in tnUnit, and a plan only makes the things that do. */
const TN_CARD = {B: 1.5, A: 1, Q: 0.8}, TN_GAIN = {A: 3, Q: 1, B: 0}, TN_WORD = {cardBuster: "B", cardArts: "A", cardQuick: "Q"};
const TN_LOW = 0.9, TN_HIGH = 1.099;
const tnFloor = (v) => Math.floor(v + 1e-6);

/* ---------- getting ready: what doesn't change ---------- */
// one effect at a level. lv: a skill's (1 to 10); np: a Noble Phantasm's level, and then v, se and each are lists by Overcharge
function tnFx(f, lv, np) {
  const at = (v) => np ? (typeof v === "object" && v && !Array.isArray(v) ? (v.o || (v.l ? Array(5).fill(v.l[np - 1]) : v.m[np - 1])) : Array(5).fill(v || 0)) : Array.isArray(v) && f.k !== "trait" ? v[Math.min(v.length, lv) - 1] : v;
  const o = {k: f.k, g: f.g, v: f.k === "trait" || f.k === "npcard" ? f.v : at(f.v), d: f.d || 0, n: f.n || 0, cards: "", mine: null, op: f.op || null, oa: f.oa || null, me: f.me || null, w: f.w || "", bt: f.bt || null, bg: f.bg || 0, alt: f.alt == null ? -1 : f.alt, fl: !!f.fl,
    rel: f.rel || null, by: f.by || null, on: f.on || null, from: f.from || "", fx: null};
  if (f.k === "trait") o.bt = (f.bt || []).concat(f.v || []);
  if (f.c) { const cs = f.c.map((c) => TN_WORD[c]).filter(Boolean).join(""), rest = f.c.filter((c) => !TN_WORD[c] && c !== "cardNP"); if (cs) o.cards = cs; else if (!f.c.includes("cardNP")) o.mine = rest; }
  if (f.k === "dmg") { o.se = at(f.se || 1); o.each = f.each ? at(f.each) : null; o.max = f.max || 0; o.all = !!f.all; o.own = !!f.own; o.buff = !!f.buff; }
  if (f.fx) o.fx = f.fx.map((x) => tnFx(x, 1, 0));
  return o;
}
// (an effect that only some quests have, or that a skill only gets at a higher level)
const tnHere = (f, fields, lv) => (!f.q || f.q.some((t) => fields.has(t))) && !(f.lv > lv);
// a fighter: o = {key, name, rel (the class chart's row for them: Atlas Academy's, which knows every kind of Beast), cls (the page's word), d (its record in the team data), atk, npLv, npV and skV: which version,
// sk [levels], ap [append 2, append 3], ce {fx, atk}, friend, ev}
function tnUnit(o, fields) {
  const d = o.d, pick = (l, i) => l[i != null && l[i] ? i : l.length - 1], tr = new Set(d.t);
  const np1 = (n) => ({n: n.n, c: n.c, tg: n.tg, h: n.h, g: Array.isArray(n.g) ? n.g[o.npLv - 1] : n.g, t: new Set(n.t), fx: n.fx.filter((f) => tnHere(f, fields, 10)).map((f) => tnFx(f, 0, o.npLv)), by: null});
  let np = null; const nd = d.np.length ? pick(d.np, o.npV) : null;
  if (nd) { np = np1(nd); if (nd.by) { np.by = {}; Object.keys(nd.by).forEach((c) => { np.by[c] = np1(nd.by[c]); }); } }
  const sk = [0, 1, 2].map((i) => {
    const l = d.sk[i] || [], k = l.length ? pick(l, (o.skV || [])[i]) : null, lv = (o.sk || [])[i] || 0; if (!k || !lv || k.no) return null;
    const fx = k.fx.filter((f) => tnHere(f, fields, lv)).map((f) => tnFx(f, lv, 0));
    return {n: k.n, i: i, cd: k.cd[lv - 1], fx: fx, alts: k.alt ? k.alt.length : 0, altN: k.alt || null, need: k.np ? k.np : 0, stars: k.st || 0, one: fx.some((f) => f.g === "o"), other: !!k.ot, ask: !!k.tg, td: k.td || null};
  });
  // what's always on: class passives, appends, the Craft Essence, an event's bonus
  const always = [], ap = o.ap || [0, 0], add = (l, lv) => (l || []).forEach((f) => { if (tnHere(f, fields, lv)) always.push(tnFx(f, lv, 0)); });
  add(d.ps, 1); add(d.ev, 1); [0, 1].forEach((i) => { if (ap[i]) add(d.ap[i], ap[i]); }); if (o.ce) add(o.ce.fx, 1);
  return {key: o.key, no: o.no, name: o.name, cls: o.cls, raw: d.c, rel: o.rel || null, attr: d.a, tr: tr, atk: o.atk + (o.ce ? o.ce.atk || 0 : 0), npLv: o.npLv, cap: o.npLv >= 5 ? 300 : o.npLv >= 2 ? 200 : 100, np: np, sk: sk, always: always, friend: !!o.friend, ce: o.ce || null, o: o,
    hits: !!np && np.fx.some((f) => f.k === "dmg")};
}
// the Master's Mystic Code as three skills (62-mystic-codes.js keeps its values in the same words)
const TN_MC = {atk: "atk", card: "card", np: "np", gain: "gain", charge: "gain+", oc: "oc", cd: "cd"};
function tnMystic(m, lv) {
  const at = m.sk.findIndex((s) => s.fx.some((f) => f.k === "swap"));
  return {key: "mc:" + m.id, id: m.id, name: m.n, lv: lv, swap: at < 0 ? null : at, sk: m.sk.map((s, i) => {
    const fx = s.fx.filter((f) => TN_MC[f.k]).map((f) => ({k: TN_MC[f.k], g: f.tg === "s" ? "a" : f.tg, v: mcVal(f, lv), d: f.d || 0, n: f.n || 0, cards: f.card ? f.card.charAt(0) : "", mine: null, op: null, oa: null, me: null, w: "", bt: null, bg: 0, alt: -1, fl: false, by: null, on: null, fx: null}));
    const swap = s.fx.some((f) => f.k === "swap");
    return fx.length || swap ? {n: s.n, i: i, cd: 99, fx: fx, alts: 0, swap: swap, need: 0, stars: 0, one: fx.some((f) => f.g === "o")} : null;
  })};
}
// the waves of a quest's record (95-quests.js): only what counts here
function tnWaves(q) {
  const cap = (s) => s ? s.charAt(0).toUpperCase() + s.slice(1) : "";
  return q.st.map((w) => ({fp: w.fp || 3, e: w.e.map((e) => ({n: e.n, cls: liveCls(e.c), raw: e.c, attr: e.a, hp: Math.max(1, e.hp), bars: e.bars || [], td: e.td || 1, tr: new Set((e.tr || []).concat(["class" + cap(e.c), "attribute" + cap(e.a)]))}))}));
}
const tnFields = (q) => new Set((q.fld || []).concat((q.fi || []).map((i) => "#" + i)));
// class, attribute and class ATK of one fighter against one enemy; kept, because it's asked again and again
function tnRate(u, e) {
  const m = u.rates || (u.rates = new Map()), k = e.cls + "|" + e.attr; let v = m.get(k);
  if (v == null) {
    const W = {human: "Man", earth: "Earth", sky: "Sky", star: "Star", beast: "Beast"};
    v = [u.rel ? u.rel[e.raw] || 1 : affBase(u.cls, e.cls), (NPC_CLASS_ATK[u.cls] || 1) * npcAttr(W[u.attr] || "", W[e.attr] || "")]; m.set(k, v);
  }
  return v;
}

/* ---------- playing a plan ----------
   T: {units, mc, waves, fields, turns}. A plan: {acts: [{u: who (-1: the Master), s: which skill, t: turn or 9 (not used), o: on whom, alt}] in order,
   sw: {t, out, in}, nps: [[who, …] for each turn]}. The first three units stand in front.
   Gives {score, ok, worst (the smallest damage ÷ HP), waves, log}. */
function tnPlay(T, P, roll, log) {
  const U = T.units, N = U.length, turns = T.turns, R = roll || TN_LOW;
  const st = U.map((u, i) => ({u: u, i: i, g: 0, b: [], cd: [0, 0, 0], out: false, late: null}));
  const front = [0, 1, 2].filter((i) => i < N), back = []; for (let i = 3; i < N; i++) back.push(i);
  let t = 0, stars = 0, mused = 0, late = 0; // late: 1 while the turn is ending, so "1 turn" is the next one
  let wi = 0, foes = [], line = [], W = null, score = 0, worst = 9, ok = true, waste = 0;
  const enter = () => { W = T.waves[wi]; line = W ? W.e.map((e) => ({e: e, hp: e.hp, bar: 0, b: [], all: e.hp + e.bars.reduce((a, b) => a + b, 0), done: 0})) : []; foes = line.splice(0, W ? W.fp : 3); foes.forEach((e, i) => { e.at3 = i; }); };
  // (only for the log: which place the enemy stands in that something for one enemy is for, when there's a choice)
  const aim = (fx) => foes.length > 1 && fx.some((f) => f.g === "e") ? foes.reduce((a, b) => b.hp > a.hp ? b : a).at3 : -1;
  const live = (b) => b.till >= t && (!b.f.fl || front.includes(b.src));
  const hasBt = (bs, k) => { for (const b of bs) if (live(b) && b.f.bt && b.f.bt.includes(k)) return true; return false; };
  const trait = (x, k) => { const not = k.charCodeAt(0) === 33, w = not ? k.slice(1) : k, v = x.u.tr.has(w) || (w === "buffPositiveEffect" ? false : hasBt(x.b, w)); return not ? !v : v; };
  const ofFoe = (f, k) => f.e.tr.has(k) || hasBt(f.b, k);
  const meOk = (f, x) => !f.me || f.me.some((l) => l.every((k) => trait(x, k)));
  const put = (bs, f, v, src) => {
    if (f.bg) for (const b of bs) if (b.f.bg === f.bg && live(b)) return;
    bs.push({f: f, v: v, till: f.d ? t + f.d - 1 + late : 99, n: f.n, src: src});
  };
  const charge = (x, v) => { x.g = Math.min(x.u.cap, x.g + v); if (x.g >= 99 && x.g < 100) x.g = 100; if (x.g < 0) x.g = 0; };
  const asleep = (x) => { for (const b of x.b) if (b.f.k === "sleep" && live(b)) return true; return false; };
  function who(g, x, one) {
    if (g === "s") return [x]; if (g === "o") return one == null ? [] : [st[one]];
    if (g === "a") return front.map((i) => st[i]); if (g === "x") return front.filter((i) => st[i] !== x).map((i) => st[i]);
    if (g === "f") return front.concat(back).map((i) => st[i]); if (g === "y") return front.concat(back).filter((i) => st[i] !== x).map((i) => st[i]);
    if (g === "z") { const o = front.find((i) => st[i] !== x && !st[i].out); return o == null ? [] : [st[o]]; }
    return [];
  }
  // everything but damage; oc: how far the Overcharge is (0 to 4), -1 for a skill
  function apply(f, x, one, oc, alt) {
    if (f.alt >= 0 && f.alt !== alt) return;
    const v = oc >= 0 && Array.isArray(f.v) && f.k !== "trait" ? f.v[oc] : f.v;
    if (f.g === "E" || f.g === "e") {
      const l = f.g === "E" ? foes : foes.length ? [foes.reduce((a, b) => b.hp > a.hp ? b : a)] : [];
      l.forEach((e) => { if (f.me && !f.me.some((y) => y.every((k) => k.charCodeAt(0) === 33 ? !ofFoe(e, k.slice(1)) : ofFoe(e, k)))) return; put(e.b, f, v, x ? x.i : -1); });
      if (f.fx && !l.length) return; if (f.fx) x.b.push({f: f, v: 0, till: t + (f.d || 1) - 1, n: f.n, src: x.i});
      return;
    }
    for (const y of who(f.g, x, one)) {
      if (!meOk(f, y)) continue;
      switch (f.k) {
        case "gain+": charge(y, v); break;
        case "loss": y.g = Math.max(0, y.g - v); break;
        case "times": charge(y, y.g * v / 100); break;
        case "count": { let n = 0; for (const b of y.b) if (live(b) && b.f.bt && f.by.some((k) => b.f.bt.includes(k))) n++; charge(y, n * v); break; }
        case "take": { let n = 0; for (const z of who(f.from, y, null)) n += Math.min(z.g, v); charge(y, n); break; }
        case "cd": for (let i = 0; i < 3; i++) if (!(x === y && i === x.now)) y.cd[i] = Math.max(0, y.cd[i] - v); break;
        case "star": stars = Math.max(0, stars + v); break;
        case "die": case "out": case "form": y.out = f.k; break;
        case "off": y.b = y.b.filter((b) => b.always || !(f.by.includes("buffPositiveEffect") ? !(b.f.bt && b.f.bt.includes("buffNegativeEffect")) && b.f.k !== "end" : b.f.bt && f.by.some((k) => b.f.bt.includes(k)))); break;
        default: if (f.w) { const not = f.w.charCodeAt(0) === 33, k = not ? f.w.slice(1) : f.w; if ((T.fields.has(k) || trait(y, k)) === not) break; } put(y.b, f, v, x ? x.i : -1);
      }
    }
  }
  const sum = (x, k, card, e, np) => {
    let s = 0;
    for (const b of x.b) {
      const f = b.f; if (f.k !== k || !live(b)) continue;
      if (f.cards && !f.cards.includes(card)) continue;
      if (f.mine && !f.mine.some((m) => np.t.has(m) || trait(x, m))) continue;
      if (f.op && !(e && f.op.some((m) => ofFoe(e, m)))) continue;
      if (f.oa && !(e && f.oa.every((m) => ofFoe(e, m)))) continue;
      s += b.v; if (b.n) b.use = true;
    }
    return s;
  };
  const sumFoe = (e, k, card) => { let s = 0; for (const b of e.b) if (b.f.k === k && live(b) && (!b.f.cards || b.f.cards.includes(card))) s += b.v; return s; };
  function strike(x, np, f, e, oc) {
    const u = x.u, card = np.c, r = tnRate(u, e.e); let rel = r[0];
    for (const b of x.b) if (b.f.k === "rel" && live(b)) { const o = (b.f.rel[u.raw] || {})[e.e.raw]; if (o) rel = o[1] === "overwriteMoreThanTarget" ? Math.min(rel, o[0]) : o[1] === "overwriteLessThanTarget" ? Math.max(rel, o[0]) : o[0]; }
    const cu = Math.min(400, sum(x, "card", card, e, np) + sumFoe(e, "res", card)), atk = Math.min(400, sum(x, "atk", card, e, np) + sumFoe(e, "def", card));
    let nps = sum(x, "np", card, e, np); nps *= 1 + sum(x, "boost", card, e, np) / 100;
    const pow = sum(x, "pow", card, e, np) + sum(x, "powb", card, e, np);
    let se = 1;
    if (f.each) {
      let n = 0; f.on.forEach((k) => { if (f.own) { for (const b of x.b) if (live(b) && b.f.bt && b.f.bt.includes(k)) n++; if (x.u.tr.has(k)) n++; } else { for (const b of e.b) if (live(b) && b.f.bt && b.f.bt.includes(k)) n++; if (e.e.tr.has(k)) n++; } });
      se = f.se[oc] + f.each[oc] * (f.max ? Math.min(n, f.max) : n);
    } else if (f.on && (f.all ? f.on.every((k) => ofFoe(e, k)) : f.on.some((k) => f.buff ? hasBt(e.b, k) : ofFoe(e, k)))) se = f.se[oc];
    const d = u.atk * 0.23 * f.v[oc] / 100 * TN_CARD[card] * (1 + cu / 100) * rel * r[1] * Math.max(0, 1 + atk / 100) * Math.max(0.001, 1 + Math.min(1000, pow) / 100 + Math.min(500, nps) / 100) * se * R + Math.max(0, sum(x, "dp", card, e, np));
    // NP back, hit by hit
    const per = TN_GAIN[card] ? tnFloor(np.g * TN_GAIN[card] * (1 + cu / 100) * e.e.td * (1 + Math.max(-100, sum(x, "gain", card, e, np)) / 100)) : 0;
    let done = 0, got = 0; if (per) for (const h of np.h) { done += h; got += done / 100 * d >= e.hp ? Math.floor(per * 1.5) : per; }
    return [Math.floor(d), got / 100];
  }
  function phantasm(x, tgt) {
    const u = x.u; let np = u.np; if (!np) return false;
    if (np.by) for (const b of x.b) if (b.f.k === "npcard" && live(b)) np = b.f.v === u.np.c && !np.by[b.f.v] ? u.np : np.by[b.f.v] || np;
    for (const b of x.b) if (b.f.k === "seal" && live(b)) return false;
    let oc = Math.floor(x.g / 100) + sum(x, "oc", np.c, null, np); oc = Math.max(1, Math.min(5, oc)) - 1;
    const from = x.g; x.g = 0; x.now = -1; let gain = 0; const hit = [], e1 = log ? aim(np.fx) : -1;
    for (const f of np.fx) {
      if (f.k !== "dmg") { apply(f, x, null, oc, -1); continue; }
      const l = f.g === "E" ? foes.slice() : foes.length ? [foes.reduce((a, b) => b.hp > a.hp ? b : a)] : [];
      for (const e of l) {
        const r = strike(x, np, f, e, oc); gain += r[1];
        if (log) hit.push({n: e.e.n, hp: e.hp, d: r[0], left: Math.max(0, e.hp - r[0])});
        e.done += r[0]; e.hp -= r[0];
      }
      for (const e of l) if (e.hp <= 0) {
        const m = e.done / e.need0(); if (m < worst) worst = m;
        if (e.bar < e.e.bars.length) { e.hp = e.e.bars[e.bar++]; e.done = 0; } else e.dead = true;
      }
      foes = foes.filter((e) => !e.dead);
    }
    charge(x, gain);
    for (const b of x.b) if (b.use) { b.use = false; if (--b.n <= 0) b.till = -1; }
    if (log) log.push({t: t, k: "np", u: x.i, from: from, oc: oc + 1, back: x.g, hit: hit, c: np.c, n: np.n, e: e1});
    return true;
  }
  const need = function () { return this.bar ? this.e.bars[this.bar - 1] : this.e.hp; };
  const arm = () => { foes.forEach((e) => { e.need0 = need; }); line.forEach((e) => { e.need0 = need; }); };
  // the battle begins: what's always on
  st.forEach((x) => { for (const f of x.u.always) { if (f.k === "entry") f.fx.forEach((y) => apply(y, x, null, -1, -1)); else if (f.k === "gain+" && f.g === "s") charge(x, f.v); else apply(f.fl && f.g === "a" ? Object.assign({}, f, {g: "f"}) : f, x, null, -1, -1); } x.b.forEach((b) => { b.always = b.till === 99; }); });
  enter(); arm();

  for (t = 0; t < turns; t++) {
    stars = 0;
    const A = P.acts, later = [], sw = P.sw && P.sw.t === t && T.mc && T.mc.swap != null && front.includes(P.sw.out) && back.includes(P.sw.in) && !st[P.sw.out].out ? P.sw : null;
    const use = (a) => {
      if (a.u < 0) { const k = T.mc && T.mc.sk[a.s]; if (!k || k.swap || mused & 1 << a.s) return 0; if (k.one && !front.includes(a.o)) return sw && a.o === sw.in ? 2 : 0; mused |= 1 << a.s; for (const f of k.fx) apply(f, null, a.o, -1, -1); if (log) log.push({t: t, k: "mc", s: a.s, o: k.one ? a.o : -1}); return 1; }
      const x = st[a.u], k = x.u.sk[a.s]; if (!k || x.out || (k.other && a.o === a.u)) return 0;
      if (!front.includes(a.u)) return sw && a.u === sw.in ? 2 : 0;
      if (k.one && !front.includes(a.o)) return sw && a.o === sw.in && a.u !== sw.out ? 2 : 0;
      if (x.cd[a.s] > 0 || (k.need && x.g < k.need) || stars < k.stars || asleep(x)) return 0;
      if (a.alt > 0 && k.fx.some((f) => f.k === "star" && f.v < 0 && f.alt === a.alt && stars < -f.v)) return 0;
      x.cd[a.s] = k.cd; x.now = a.s; const e1 = log ? aim(k.fx) : -1;
      for (const f of k.fx) apply(f, x, a.o, -1, a.alt || 0);
      if (log) log.push({t: t, k: "sk", u: a.u, s: a.s, o: k.one ? a.o : -1, alt: k.alts ? a.alt || 0 : -1, e: e1});
      return 1;
    };
    for (const a of A) if (a.t === t) { const r = use(a); if (r === 2) later.push(a); else if (!r) waste++; }
    if (sw) {
      const i = front.indexOf(sw.out), j = back.indexOf(sw.in); front[i] = sw.in; back[j] = sw.out; if (log) log.push({t: t, k: "swap", out: sw.out, in: sw.in});
      for (const a of later) if (use(a) !== 1) waste++;
    }
    let inv = false;
    for (const i of P.nps[t] || []) {
      const x = st[i]; if (!front.includes(i) || x.out || !x.u.np || asleep(x)) { waste++; continue; }
      if (x.g < 100) { score += 0.03 * x.g / 100; waste++; continue; }
      if (inv && x.u.hits) { waste++; continue; }
      if (!foes.length && x.u.hits) { waste++; continue; }
      phantasm(x);
      if (x.u.no === 316) inv = true; // (Oberon's leaves the enemies Invincible for the rest of the turn)
    }
    // who's left behind them steps up (they can't be hit before the next turn)
    const left = foes.length + line.length, total = W ? W.e.length : 0;
    let part = 1, r = 1; // how much of the wave's HP is gone; and how far the one that's furthest from falling is
    if (W && left) {
      let hp = 0; line.concat(foes).forEach((e) => { let h = Math.max(0, e.hp); for (let i = e.bar; i < e.e.bars.length; i++) h += e.e.bars[i]; hp += h / e.all; e.at = 1 - h / e.all; if (e.at < r) r = e.at; });
      part = 1 - hp / total;
    }
    const turnsLeft = turns - t - 1, wavesLeft = T.waves.length - wi - 1;
    if (W && !left) { score += 1; if (log) log.push({t: t, k: "clear", w: wi}); wi++; enter(); arm(); }
    else if (W && turnsLeft > wavesLeft) { line.splice(0, Math.max(0, W.fp - foes.length)).forEach((e) => { e.at3 = [0, 1, 2, 3, 4, 5].find((i) => !foes.some((y) => y.at3 === i)); foes.push(e); }); if (log) log.push({t: t, k: "stay", w: wi, left: foes.length + line.length}); }
    else if (W) { // it can't be done in time any more: see how the rest goes, so that a near miss counts for more than a far one
      ok = false; score += 0.5 * r + 0.35 * part; if (r < worst) worst = r;
      if (log) log.push({t: t, k: "fail", w: wi, r: r, foes: foes.map((e) => ({n: e.e.n, hp: e.hp, of: e.all}))});
      wi++; enter(); arm();
    }
    // the turn ends
    late = 1;
    for (const i of front.slice()) {
      const x = st[i], due = [];
      for (const b of x.b) {
        if (b.till < t) continue;
        if (b.f.k === "turn" && live(b)) charge(x, b.v);
        else if (b.f.k === "end") { due.push(b.f.fx); if (b.n && --b.n <= 0) b.till = -1; }
        else if (b.f.k === "after" && b.till === t) due.push(b.f.fx);
      }
      due.forEach((l) => l.forEach((f) => apply(f, x, null, -1, -1)));
    }
    late = 0;
    st.forEach((x) => { for (let i = 0; i < 3; i++) if (x.cd[i] > 0) x.cd[i]--; });
    // who fell or left: the next one behind takes the place
    for (let s = 0; s < front.length; s++) { const x = st[front[s]]; if (x.out === "die" || x.out === "out") { const nx = back.find((i) => !st[i].out); if (log) log.push({t: t, k: "gone", u: x.i, in: nx == null ? -1 : nx}); if (nx == null) { front.splice(s, 1); s--; } else { back.splice(back.indexOf(nx), 1); front[s] = nx; } } }
  }
  if (wi < T.waves.length) ok = false;
  const cleared = ok && wi >= T.waves.length;
  return {score: score + (cleared ? 1 : 0) + 0.25 * Math.min(worst, 2) - 0.004 * waste, ok: cleared, worst: worst, waste: waste, wi: wi};
}
// @end part
