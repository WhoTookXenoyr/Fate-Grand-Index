/* ================= 0.55.0-beta: Class Score =================
   The game's nine class boards (ATLAS_CB, from Atlas Academy's class boards; tools/gen_atlas.py): Saber to Berserker,
   Extra I (Shielder, Ruler, Avenger, Moon Cancer) and Extra II (Alter Ego, Foreigner, Pretender, Beast). Noyr put it
   first on the way to 1.0 (25 Nov 2026), since NA has it already.

   A board is a star map. Each sign raises one passive by a level (Buster card strength +2% a level, NP strength +5%…) or
   Command Spell Excitation; locks open with Torches; empty squares join the rest. A sign opens once a square next to
   it is open, starting from the two start signs, as in the game. What you've opened is kept under its own key
   (CS_KEY: {b: {board: [square ids]}, sel, on}), synced like the other remembered things (EXTRA_KEYS), and never
   touches the roster.

   What a board adds counts for every servant of its classes on your side: card strength and NP strength in the NP
   calculator (npcAuto), and those plus critical damage, the Extra attack and star drops in the Battle simulator
   (btFromServant → t.cs, read in 49a-battle-engine.js). "Count Class Score" on the page turns that off. */
const CS_KEY = "spirit-origin-list:v1:classscore";
const CSB = typeof ATLAS_CB !== "undefined" && ATLAS_CB && Array.isArray(ATLAS_CB.boards) ? ATLAS_CB : {boards: [], sk: {}, cs: {}, items: {}};
const CSB_BY = new Map(CSB.boards.map((b) => [b.id, b]));
const CSB_OF_CLS = new Map(); CSB.boards.forEach((b) => b.cls.forEach((c) => CSB_OF_CLS.set(c, b)));
// each board's squares by id and who's next to whom
const CSB_G = new Map();
function csGraph(b) {
  const sq = new Map(b.sq.map((q) => [q[0], {id: q[0], x: q[1], y: q[2], k: q[3], ref: q[4], ic: q[5], cost: q[6], start: !!q[7]}]));
  const nb = new Map([...sq.keys()].map((id) => [id, []]));
  b.ln.forEach((l) => { if (nb.has(l[0]) && nb.has(l[1])) { nb.get(l[0]).push(l[1]); nb.get(l[1]).push(l[0]); } });
  const xs = b.sq.map((q) => q[1]), ys = b.sq.map((q) => q[2]), pad = 70;
  CSB_G.set(b.id, {sq: sq, nb: nb, x0: Math.min(...xs) - pad, x1: Math.max(...xs) + pad, y0: Math.min(...ys) - pad, y1: Math.max(...ys) + pad,
    signs: b.sq.filter((q) => q[3] === "p" || q[3] === "c").length, locks: b.sq.filter((q) => q[3] === "l").length});
}
CSB.boards.forEach(csGraph);
const csTakes = (q) => q && q.k !== "b"; // squares you open (and pay for): signs and locks

/* ---------- what's kept ---------- */
let csRaw = null, csObj = {b: {}};
function csState() {
  const r = lsGet(CS_KEY);
  if (r !== csRaw) {
    csRaw = r;
    try { const v = JSON.parse(r || "{}"); csObj = v && typeof v === "object" && !Array.isArray(v) ? v : {}; } catch (e) { csObj = {}; }
    if (!csObj.b || typeof csObj.b !== "object" || Array.isArray(csObj.b)) csObj.b = {};
  }
  return csObj;
}
const csSave = () => { csRaw = JSON.stringify(csObj); lsSet(CS_KEY, csRaw); };
if (typeof EXTRA_KEYS !== "undefined") { EXTRA_KEYS.classscore = CS_KEY; EXTRA_BY_KEY.set(CS_KEY, "classscore"); }
const csOn = () => csState().on !== false;
// the squares opened on a board (only ones that exist and are opened in the game: signs and locks)
function csSet(bid) {
  const g = CSB_G.get(bid), a = csState().b[bid];
  return new Set(g && Array.isArray(a) ? a.map(num).filter((id) => csTakes(g.sq.get(id))) : []);
}
function csPut(bid, set) { csState().b[bid] = [...set].sort((a, b) => a - b); if (!set.size) delete csState().b[bid]; csSave(); }

/* ---------- the game's rules ---------- */
// open squares: the opened ones, and every empty square next to an open one (they cost nothing)
function csOpen(bid, set) {
  const g = CSB_G.get(bid), open = new Set(set), todo = [...set];
  while (todo.length) {
    const id = todo.pop();
    (g.nb.get(id) || []).forEach((n) => { const q = g.sq.get(n); if (q && q.k === "b" && !open.has(n)) { open.add(n); todo.push(n); } });
  }
  return open;
}
// can this square be opened now: a start sign, or next to an open square
function csCan(bid, id, set) {
  const g = CSB_G.get(bid), q = g && g.sq.get(id);
  if (!csTakes(q) || set.has(id)) return false;
  if (q.start) return true;
  const open = csOpen(bid, set);
  return (g.nb.get(id) || []).some((n) => open.has(n));
}
// what's still joined to a start sign through open squares (closing a sign closes what was only reached through it)
function csPrune(bid, set) {
  const g = CSB_G.get(bid), open = csOpen(bid, set), seen = new Set(), todo = [...set].filter((id) => g.sq.get(id).start);
  todo.forEach((id) => seen.add(id));
  while (todo.length) {
    const id = todo.pop();
    (g.nb.get(id) || []).forEach((n) => { if (open.has(n) && !seen.has(n)) { seen.add(n); todo.push(n); } });
  }
  return new Set([...set].filter((id) => seen.has(id)));
}
// the shortest way to a square from what's open (or from a start sign): the squares to open on the way, itself last
function csPath(bid, id, set) {
  const g = CSB_G.get(bid); if (!g || !csTakes(g.sq.get(id))) return [];
  // (from every open square and both start signs, which can always be opened)
  const open = csOpen(bid, set), prev = new Map(), q = [];
  g.sq.forEach((s) => { if (open.has(s.id) || s.start) { prev.set(s.id, null); q.push(s.id); } });
  for (let i = 0; i < q.length && !prev.has(id); i++) (g.nb.get(q[i]) || []).forEach((n) => { if (!prev.has(n)) { prev.set(n, q[i]); q.push(n); } });
  if (!prev.has(id)) return [];
  const out = []; for (let c = id; c != null; c = prev.get(c)) if (!set.has(c) && csTakes(g.sq.get(c))) out.unshift(c);
  return out;
}

/* ---------- what it adds ---------- */
// each passive's level (how many of its signs are open) and Command Spell Excitation's
function csLevels(bid, set) {
  const g = CSB_G.get(bid), lv = {}, max = {}; let cs = 0, csMax = 0, csRef = 0;
  g.sq.forEach((q) => {
    if (q.k === "p") { max[q.ref] = (max[q.ref] || 0) + 1; if (set.has(q.id)) lv[q.ref] = (lv[q.ref] || 0) + 1; }
    if (q.k === "c") { csMax++; csRef = q.ref; if (set.has(q.id)) cs++; }
  });
  return {lv: lv, max: max, cs: cs, csMax: csMax, csRef: csRef};
}
const csVal = (sk, lv) => lv > 0 ? (sk.v[Math.min(lv, sk.v.length) - 1] || 0) : 0;
const CS_CARD = {B: "Buster", A: "Arts", Q: "Quick", E: "Extra"};
// "Buster Card Strength Up" → "Buster card strength"
const csName = (sk) => String(sk.n || "").replace(/\s+Up$/i, "").replace(/\bCards?\b/g, "card").replace(/\bStrength\b/, "strength").replace(/(\w) Critical\b/, "$1 critical")
  .replace(/^Increase /, "").replace(/\bEffectiveness\b/, "effectiveness").replace(/^C\. Star Drop Rate$/, "Star drop rate").replace(/^NP strength$/i, "NP strength");
// the effects, grouped: [{n, v, lv, max, c}]
function csEffects(bid, set) {
  // (two passives doing the same thing, +2% and +4% Arts card strength, are one line)
  const L = csLevels(bid, set), out = [], by = new Map();
  Object.keys(L.max).forEach((ref) => {
    const sk = CSB.sk[ref]; if (!sk) return;
    const k = sk.x ? "x|" + ref : sk.b + "|" + sk.c, e = by.get(k) || {ref: ref, n: csName(sk), v: 0, top: 0, lv: 0, max: 0, c: sk.c, b: sk.b, x: !!sk.x};
    e.v += csVal(sk, L.lv[ref] || 0); e.top += csVal(sk, L.max[ref]); e.lv += L.lv[ref] || 0; e.max += L.max[ref];
    if (!by.has(k)) { by.set(k, e); out.push(e); }
  });
  const order = {upCommandatk: 0, upNpdamage: 1, upCriticaldamage: 2, upCommandall: 3, upCriticalpoint: 4};
  out.sort((a, b) => (order[a.b] ?? 9) - (order[b.b] ?? 9) || "BAQE".indexOf(a.c) - "BAQE".indexOf(b.c) || a.n.localeCompare(b.n));
  return {fx: out, cs: L.cs, csMax: L.csMax, spell: CSB.cs[L.csRef] || null};
}
// what a servant of this class gets in battle (null when there's nothing, or it's turned off)
function csMods(cls, force) {
  if (!force && !csOn()) return null;
  const b = CSB_OF_CLS.get(cls); if (!b) return null;
  const set = csSet(b.id); if (!set.size) return null;
  const L = csLevels(b.id, set), m = {board: b.n, card: {B: 0, A: 0, Q: 0, E: 0}, crit: {B: 0, A: 0, Q: 0}, critAll: 0, np: 0, star: 0};
  Object.keys(L.lv).forEach((ref) => {
    const sk = CSB.sk[ref]; if (!sk) return; const v = csVal(sk, L.lv[ref]);
    if (sk.b === "upCommandatk" && sk.c) m.card[sk.c] += v;
    else if (sk.b === "upCommandall" && sk.c) m.card[sk.c] += v;
    else if (sk.b === "upCriticaldamage") { if (sk.c) m.crit[sk.c] += v; else m.critAll += v; }
    else if (sk.b === "upNpdamage") m.np += v;
    else if (sk.b === "upCriticalpoint") m.star += v;
  });
  ["B", "A", "Q", "E"].forEach((c) => { m.card[c] = Math.round(m.card[c] * 100) / 100; });
  return m;
}
// what opening squares costs: [[item id, amount]], QP first, then Sand of Starlight, Torches, the rest
function csCost(bid, ids) {
  const g = CSB_G.get(bid), t = new Map();
  ids.forEach((id) => { const q = g.sq.get(id); (q && q.cost || []).forEach((c) => t.set(c[0], (t.get(c[0]) || 0) + c[1])); });
  const rank = (id) => id === 1 ? 0 : id === 50 ? 1 : id >= 51 && id <= 53 ? 2 : 3;
  return [...t.entries()].sort((a, b) => rank(a[0]) - rank(b[0]) || a[0] - b[0]);
}
const csItem = (id) => CSB.items[id] || ["Item " + id, ""];
const csAmt = (id, n) => id === 1 ? (n >= 1e6 ? (Math.round(n / 1e5) / 10).toLocaleString("en-US") + "M" : n.toLocaleString("en-US")) : n.toLocaleString("en-US");

/* ---------- 0.56.0: squares light up as they open ----------
   Noyr (25 Nov 2026): "if I unlock something, the lines move to the other circle in colourful ways". Opening squares
   sends a beam along each new line, from what was open to what's opening: it grows from the colour it starts at to the
   colour of the sign it reaches (Buster red, Arts blue, Quick green, Command Spells pink, the rest gold), with a spark
   at its head. The sign pops when the beam arrives, with rings and sparks in its colour. A way of several squares
   lights up one after another, and a start sign gets its beam from the board's emblem. Only transform and opacity
   move (the page's frame-rate switch steps them like every other animation); nothing runs with reduced motion. */
const CS_COL = {B: "var(--buster)", A: "var(--arts)", Q: "var(--quick)"};
const csColor = (q) => !q ? "var(--gold)" : q.k === "c" ? "var(--csx-cs)" : q.k === "p" ? (CS_COL[(CSB.sk[q.ref] || {}).c] || "var(--gold)") : "var(--gold)";
const csStill = () => typeof RM !== "undefined" && RM.matches;
// the order things light up in: each new square's steps from what was open (or from a start sign), and the lines between
function csAnimOf(bid, before, after) {
  if (csStill()) return null;
  const g = CSB_G.get(bid), b = CSB_BY.get(bid); if (!g || !b) return null;
  const oB = csOpen(bid, before), oA = csOpen(bid, after), fresh = [...oA].filter((id) => !oB.has(id));
  if (!fresh.length) return null;
  const F = new Set(fresh), dep = new Map(), par = new Map(), col = new Map();
  oB.forEach((id) => { dep.set(id, 0); col.set(id, csColor(g.sq.get(id))); });
  const walk = (seed) => {
    for (let i = 0; i < seed.length; i++) (g.nb.get(seed[i]) || []).forEach((n) => {
      if (!F.has(n) || dep.has(n)) return;
      const q = g.sq.get(n); dep.set(n, dep.get(seed[i]) + 1); par.set(n, seed[i]);
      col.set(n, csTakes(q) ? csColor(q) : col.get(seed[i]) || "var(--gold)"); seed.push(n);
    });
  };
  walk([...oB]);
  for (;;) {
    const left = fresh.filter((id) => !dep.has(id)); if (!left.length) break;
    let seed = left.filter((id) => g.sq.get(id).start); if (!seed.length) seed = [left[0]];
    seed.forEach((id) => { dep.set(id, 1); par.set(id, 0); col.set(id, csColor(g.sq.get(id))); });
    walk(seed);
  }
  const deep = Math.max(...fresh.map((id) => dep.get(id)));
  // one square: a quarter of a second along its line; a long way speeds up so the whole board takes under 3 seconds
  const step = Math.round(Math.min(300, Math.max(60, 2600 / deep))), dur = Math.round(step * 0.87);
  const sq = new Map(fresh.map((id) => [id, (dep.get(id) - 1) * step + dur]));
  const ln = new Map();
  b.ln.forEach((l) => {
    const [x, y] = l; if (!oA.has(x) || !oA.has(y) || (oB.has(x) && oB.has(y))) return;
    const dx = dep.get(x), dy = dep.get(y), from = dy < dx ? y : x, to = from === x ? y : x, lo = Math.min(dx, dy);
    ln.set(x + "-" + y, {from: from, to: to, d: dx === dy ? (lo - 1) * step + dur : lo * step});
  });
  const takes = fresh.filter((id) => csTakes(g.sq.get(id))).length;
  return {bid: bid, t0: performance.now(), before: new Set(before), sq: sq, ln: ln, col: col, roots: fresh.filter((id) => par.get(id) === 0),
    dur: dur, last: (deep - 1) * step + dur, end: (deep - 1) * step + dur + 1100, sparks: takes <= 12, rings: takes <= 24 ? 2 : 1};
}
// the animation for this board, if one is still running: delays count from when it started, so a redraw midway carries on
function csAnimNow(bid) {
  const A = CSU.anim; if (!A || A.bid !== bid) return null;
  const e = performance.now() - A.t0; if (e >= A.end) { CSU.anim = null; return null; }
  return {A: A, at: (d) => Math.round(d - e) + "ms"};
}
function csAnimStart(A) {
  CSU.anim = A; if (!A) return;
  setTimeout(() => {
    if (CSU.anim !== A) return;
    CSU.anim = null;
    // what's left: the beams make way for the lines they drew, and the squares keep their open look
    // (0.67.0: the board is in the sky, the bars on the page)
    [document.getElementById("classscore"), skyEl()].forEach((box) => {
      if (!box) return;
      box.querySelectorAll(".csx-anim, .csx-cover").forEach((x) => x.remove());
      box.querySelectorAll(".csx-lines line.wait").forEach((x) => x.classList.remove("wait"));
      box.querySelectorAll(".pop, .flash, .up, .grow").forEach((x) => x.classList.remove("pop", "flash", "up", "grow"));
    });
  }, A.end + 50);
}
function csAnimHTML(g, N, open) {
  const A = N.A, W = g.x1 - g.x0, H = g.y1 - g.y0, out = [];
  const pos = (x, y) => `left:${((x - g.x0) / W * 100).toFixed(3)}%;top:${((g.y1 - y) / H * 100).toFixed(3)}%`;
  const beam = (a, c, d, c0, c1, trail) => {
    const dx = c.x - a.x, dy = -(c.y - a.y);
    return `<i class="csx-beam" style="${pos(a.x, a.y)};width:${(Math.hypot(dx, dy) / W * 100).toFixed(3)}%;--a:${(Math.atan2(dy, dx) * 180 / Math.PI).toFixed(2)}deg;--d:${N.at(d)};--dur:${A.dur}ms;--c0:${c0};--c1:${c1}">`
      + `${trail ? `<i class="cb-t"></i>` : ""}<i class="cb-g"></i><i class="cb-c"></i><i class="cb-h"></i></i>`;
  };
  A.ln.forEach((l) => {
    const a = g.sq.get(l.from), c = g.sq.get(l.to); if (!a || !c || !open.has(a.id) || !open.has(c.id)) return;
    out.push(beam(a, c, l.d, A.col.get(a.id) || "var(--gold)", A.col.get(c.id) || "var(--gold)", true));
  });
  // a start sign's light comes out of the emblem in the middle
  const mid = {x: (g.x0 + g.x1) / 2, y: (g.y0 + g.y1) / 2};
  A.roots.forEach((id) => { const q = g.sq.get(id); if (q && open.has(id)) out.push(beam(mid, q, 0, "var(--gold)", A.col.get(id) || "var(--gold)", false)); });
  A.sq.forEach((d, id) => {
    const q = g.sq.get(id); if (!q || !csTakes(q) || !open.has(id)) return;
    const at = pos(q.x, q.y), c = csColor(q);
    out.push(`<i class="csx-ring" style="${at};--d:${N.at(d)};--c:${c}"></i>`);
    if (A.rings > 1) out.push(`<i class="csx-ring r2" style="${at};--d:${N.at(d + 90)}"></i>`);
    if (A.sparks) for (let k = 0; k < 6; k++) out.push(`<i class="csx-spk" style="${at};--d:${N.at(d + 20)};--c:${c};--r:${k * 60 + (id * 37) % 60}deg"></i>`);
  });
  return `<div class="csx-anim" aria-hidden="true">${out.join("")}</div>`;
}

/* ---------- 0.67.0: the sky ----------
   Noyr (4 Dec 2026): "If we want to use the class score and the grand class score, a full screen opens where we can
   navigate every single node on the class score as if we're looking at star constellations."
   The page shows each board as a small piece of night sky (csCardHTML); opening one fills the screen with it
   (#cs-sky, a dialog over everything): the board's signs are stars and its lines constellations, on a deep sky with
   two layers of stars that drift a little as you move. Everything you could do on the board before is here: pick a
   star to see what it does and open it (beams and all, 0.56.0), the totals, the materials, Open every square.
   - Moving around: drag (mouse) or swipe (touch); the wheel or a trackpad pinch or two fingers zoom around the
     pointer, up to 400%; + and − and the % (back to the whole board) in the corner. At 100% the whole board fits the
     screen beside the panel. The board grows rather than being scaled as a picture, so the stars stay sharp.
   - The keyboard: the arrow keys go from star to star in that direction, + and − zoom, 0 shows the whole board, Esc
     (or Back on a phone, or ×) closes it. Tab stays inside the sky.
   - "Next you can open" goes round the stars that can be opened now, bringing each into view.
   - The board strip at the top switches boards without leaving the sky.
   Only transform and opacity move: the sky fades in and the board settles from slightly smaller (once, when it opens);
   the stars that can be opened breathe; the two star layers follow the board at a fraction of its movement. */
const SKY_ZMAX = 4;
function csZoomHTML() {
  const z = CSU.z;
  return `<div class="csx-zoom" role="group" aria-label="Zoom the board">
    <button type="button" data-action="csx-zoom" data-z="out" aria-label="Zoom out"${z <= 1 ? " disabled" : ""}>−</button>
    <button type="button" class="csx-zl" data-action="csx-zoom" data-z="fit" aria-label="Zoom: ${Math.round(z * 100)}%. Press for the whole board"${z <= 1 ? " disabled" : ""}>${Math.round(z * 100)}%</button>
    <button type="button" data-action="csx-zoom" data-z="in" aria-label="Zoom in"${z >= SKY_ZMAX ? " disabled" : ""}>+</button></div>`;
}
const skyEl = () => document.getElementById("cs-sky");
const skyView = () => { const k = skyEl(); return k && !k.hidden ? k.querySelector(".sky-view") : null; };
// zoom to nz around a point on screen (the middle of the view if none is given), keeping that point where it is
function csZoom(nz, cx, cy) {
  const k = skyEl(), w = skyView(), m = w && w.querySelector(".csx-map"); if (!m) return;
  const z = CSU.z; nz = Math.min(SKY_ZMAX, Math.max(1, nz)); if (nz < 1.04) nz = 1;
  if (Math.abs(nz - z) < 0.001) return;
  const wr = w.getBoundingClientRect(), r = m.getBoundingClientRect();
  if (cx == null) { cx = wr.left + (w.clientWidth - skySideW()) / 2; cy = wr.top + w.clientHeight / 2; }
  const fx = (cx - r.left) / r.width, fy = (cy - r.top) / r.height;
  m.style.setProperty("--z", String(nz)); CSU.z = nz;
  w.classList.toggle("zoomed", nz > 1); k.classList.toggle("near", nz >= 1.9);
  const r2 = m.getBoundingClientRect();
  w.scrollLeft += r2.left + fx * r2.width - cx; w.scrollTop += r2.top + fy * r2.height - cy;
  const zb = k.querySelector(".csx-zoom");
  if (zb) { const had = zb.contains(document.activeElement) && document.activeElement.dataset.z; zb.outerHTML = csZoomHTML(); if (had) { const el = k.querySelector(`.csx-zoom [data-z="${had}"]`); if (el && !el.disabled) el.focus({preventScroll: true}); else { const o = k.querySelector('.csx-zoom [data-z="in"]'); if (o) o.focus({preventScroll: true}); } } }
  skyDrift();
}
// the panel's width beside the board on a computer (on a phone it's a sheet along the bottom)
const skyWide = () => window.matchMedia("(min-width: 900px)").matches;
const skySideW = () => { const s = skyWide() && skyEl() && skyEl().querySelector(".sky-side"); return s ? s.offsetWidth + 28 : 0; };
// the size the board takes at 100%: the whole of it, under the top, beside the panel and above the tools
function skyFit() {
  const k = skyEl(), w = skyView(), b = csBoard(); if (!w || !b) return;
  const g = CSB_G.get(b.id), ar = (g.x1 - g.x0) / (g.y1 - g.y0), wide = skyWide();
  const top = (k.querySelector(".sky-top") || {}).offsetHeight || 90, side = skySideW(), bottom = wide ? 70 : 112;
  const fw = Math.max(200, w.clientWidth - side - 40), fh = Math.max(140, w.clientHeight - top - bottom - 24);
  k.style.setProperty("--fit", Math.round(Math.min(fw, fh * ar)) + "px");
  k.style.setProperty("--top", top + "px"); k.style.setProperty("--side", side + "px"); k.style.setProperty("--bottom", bottom + "px");
}
// the two layers of stars behind the board follow it at a fraction of its movement
let skyDriftT = 0;
function skyDrift() {
  if (skyDriftT) return;
  skyDriftT = requestAnimationFrame(() => {
    skyDriftT = 0; const k = skyEl(), w = skyView(); if (!w || (typeof RM !== "undefined" && RM.matches)) return;
    const x = -w.scrollLeft, y = -w.scrollTop, z = CSU.z;
    k.style.setProperty("--dx", (x * 0.06).toFixed(1) + "px"); k.style.setProperty("--dy", (y * 0.06).toFixed(1) + "px");
    k.style.setProperty("--dx2", (x * 0.14).toFixed(1) + "px"); k.style.setProperty("--dy2", (y * 0.14).toFixed(1) + "px");
    k.style.setProperty("--dz", (1 + (z - 1) * 0.04).toFixed(3));
  });
}
// a star brought into view: scrolled to the middle of the sky that's free of the top, the panel and the tools, if it
// isn't in that part already
function skyReveal(id) {
  const k = skyEl(), w = skyView(), el = w && w.querySelector(`.csx-sq[data-sq="${id}"]`); if (!el) return;
  const R = (sel) => { const e = k.querySelector(sel); return e ? e.getBoundingClientRect() : null; };
  const wr = w.getBoundingClientRect(), r = el.getBoundingClientRect(), tp = R(".sky-top"), sd = R(".sky-side"), tl = R(".sky-tools"), wide = skyWide();
  const left = wr.left + 24, right = (wide && sd ? sd.left : wr.right) - 24, top = (tp ? tp.bottom : wr.top) + 8;
  const bot = Math.min(wr.bottom, tl ? tl.top : wr.bottom, !wide && sd ? sd.top : wr.bottom) - 12;
  const cx = r.left + r.width / 2, cy = r.top + r.height / 2;
  if (cx > left && cx < right && cy > top && cy < bot) return;
  w.scrollTo({left: w.scrollLeft + cx - (left + right) / 2, top: w.scrollTop + cy - (top + bot) / 2, behavior: typeof RM !== "undefined" && RM.matches ? "auto" : "smooth"});
}
// the arrow keys: the nearest star in that direction (within 60° of it), or the one nearest the middle to start
function skyNav(dx, dy) {
  const b = csBoard(), g = b && CSB_G.get(b.id), w = skyView(); if (!g || !w) return;
  const stars = [...g.sq.values()].filter(csTakes), at = CSU.sel != null && g.sq.get(CSU.sel);
  let best = null, bs = Infinity;
  if (!at) {
    const mx = (g.x0 + g.x1) / 2, my = (g.y0 + g.y1) / 2;
    stars.forEach((q) => { const d = Math.hypot(q.x - mx, q.y - my); if (d < bs) { bs = d; best = q; } });
  } else stars.forEach((q) => {
    if (q.id === at.id) return;
    const vx = q.x - at.x, vy = -(q.y - at.y), d = Math.hypot(vx, vy), cos = (vx * dx + vy * dy) / (d || 1);
    if (cos < 0.5) return;
    const s = d * (1 + 2.2 * (1 - cos)); if (s < bs) { bs = s; best = q; }
  });
  if (!best) return;
  CSU.sel = best.id; csRender();
  const btn = skyEl().querySelector(`.csx-sq[data-sq="${best.id}"]`); if (btn) btn.focus({preventScroll: true});
  skyReveal(best.id);
}
// "Next you can open": round the stars that can be opened now, in the board's order
function skyNext() {
  const b = csBoard(), g = b && CSB_G.get(b.id); if (!g) return;
  const set = csSet(b.id), can = [...g.sq.values()].filter((q) => csCan(b.id, q.id, set)).map((q) => q.id).sort((x, y) => x - y);
  if (!can.length) { toast(set.size >= g.signs + g.locks ? "Every star on " + b.n + " is open." : "Nothing can be opened from here."); return; }
  const next = can.find((id) => CSU.sel == null || id > CSU.sel) ?? can[0];
  CSU.sel = next; csRender();
  const btn = skyEl().querySelector(`.csx-sq[data-sq="${next}"]`); if (btn) btn.focus({preventScroll: true});
  skyReveal(next);
}
function skyOpen(bid, from) {
  const b = CSB_BY.get(bid); if (!b) return;
  csState().sel = bid; csSave(); CSU.sel = null; CSU.z = 1; CSU.anim = null; CSU.sheet = false;
  const was = CSU.sky; CSU.sky = true; CSU.skyFrom = from || null;
  let k = skyEl();
  if (!k) {
    document.body.insertAdjacentHTML("beforeend", `<div id="cs-sky" class="sky csx" role="dialog" aria-modal="true" aria-labelledby="sky-h" hidden>
      <div class="sky-bg" aria-hidden="true"><i class="sky-neb"></i><i class="sky-far"></i><i class="sky-near"></i></div><div class="sky-ui"></div></div>`);
    k = skyEl(); skyWire(k);
  }
  k.hidden = false; document.documentElement.classList.add("sky-open");
  if (!was) {
    k.classList.remove("in"); void k.offsetWidth; k.classList.add("in"); setTimeout(() => k.classList.remove("in"), 900);
    try { history.pushState({sky: bid}, "", location.hash); } catch (e) {}
  }
  csRender();
  const x = k.querySelector(".sky-x"); if (x) x.focus({preventScroll: true});
}
// (fromBack: Back closed it; leaving: for another page, whose step takes the sky's place, so Back doesn't land on it)
function skyClose(fromBack, leaving) {
  if (!CSU.sky) return;
  CSU.sky = false; CSU.sel = null; CSU.z = 1; CSU.anim = null;
  const k = skyEl(); if (k) { k.hidden = true; k.querySelector(".sky-ui").innerHTML = ""; }
  document.documentElement.classList.remove("sky-open");
  if (!fromBack) { try { if (history.state && history.state.sky) { if (leaving) history.replaceState(null, "", location.hash); else history.back(); } } catch (e) {} }
  csRender();
  const b = csState().sel, t = document.querySelector(`#classscore [data-action="sky-open"][data-b="${b}"]`);
  if (t) t.focus({preventScroll: true});
}
window.addEventListener("popstate", (e) => { if (CSU.sky && !(e.state && e.state.sky)) skyClose(true); });
function skyWire(k) {
  const view = (t) => t && t.closest && t.closest(".sky-view");
  // the wheel zooms around the pointer; a trackpad's two-finger scroll moves the board, its pinch zooms
  k.addEventListener("wheel", (e) => {
    const w = view(e.target); if (!w) return;
    e.preventDefault();
    const mouse = e.deltaMode !== 0 || (e.deltaX === 0 && Math.abs(e.deltaY) >= 50 && Number.isInteger(e.deltaY));
    if (e.ctrlKey || e.metaKey || mouse) { const dy = Math.max(-80, Math.min(80, e.deltaMode === 1 ? e.deltaY * 33 : e.deltaY)); csZoom(CSU.z * Math.exp(-dy * 0.005), e.clientX, e.clientY); }
    else { w.scrollLeft += e.deltaX; w.scrollTop += e.deltaY; }
  }, {passive: false});
  // two fingers pinch (one swipes, the browser's own scrolling)
  let pinch = null;
  const two = (e) => { const a = e.touches[0], b = e.touches[1]; return {d: Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY), x: (a.clientX + b.clientX) / 2, y: (a.clientY + b.clientY) / 2}; };
  k.addEventListener("touchstart", (e) => { if (view(e.target) && e.touches.length === 2) pinch = {d: two(e).d, z: CSU.z}; }, {passive: true});
  k.addEventListener("touchmove", (e) => { if (!pinch || e.touches.length !== 2) return; e.preventDefault(); const p = two(e); csZoom(pinch.z * p.d / Math.max(1, pinch.d), p.x, p.y); }, {passive: false});
  k.addEventListener("touchend", (e) => { if (e.touches.length < 2) pinch = null; }, {passive: true});
  // the mouse drags the board (a press that moved is a drag, and doesn't pick the star it started on)
  k.addEventListener("pointerdown", (e) => {
    const w = view(e.target); if (!w || e.pointerType !== "mouse" || e.button !== 0) return;
    e.preventDefault();
    CSU.drag = {id: e.pointerId, x: e.clientX, y: e.clientY, moved: 0};
  });
  window.addEventListener("pointermove", (e) => {
    const d = CSU.drag; if (!d || d.id !== e.pointerId) return;
    const w = skyView(); if (!w) return;
    const dx = e.clientX - d.x, dy = e.clientY - d.y; d.x = e.clientX; d.y = e.clientY; d.moved += Math.abs(dx) + Math.abs(dy);
    if (d.moved > 4) { w.classList.add("drag"); w.scrollLeft -= dx; w.scrollTop -= dy; }
  });
  const end = (e) => { const d = CSU.drag; if (!d || d.id !== e.pointerId) return; const w = skyView(); if (w) w.classList.remove("drag"); CSU.dragged = d.moved > 4; CSU.drag = null; setTimeout(() => { CSU.dragged = false; }, 0); };
  window.addEventListener("pointerup", end); window.addEventListener("pointercancel", end);
  k.addEventListener("scroll", (e) => { if (view(e.target)) skyDrift(); }, true);
  // the keyboard: arrows go star to star, + and − zoom, 0 shows the whole board, Esc closes, Tab stays inside
  // (on the whole page while the sky is open: the focus can be on the toast's Undo, say, and Esc still closes it)
  document.addEventListener("keydown", (e) => {
    if (!CSU.sky || k.hidden) return;
    if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); skyClose(); return; }
    if (!k.contains(document.activeElement) && document.activeElement && document.activeElement.closest && document.activeElement.closest("#toast")) return;
    if (e.key === "Tab") {
      const f = [...k.querySelectorAll('button:not([disabled]), [href], input, summary, [tabindex]:not([tabindex="-1"])')].filter((x) => x.offsetParent !== null || x === document.activeElement);
      if (!f.length) return;
      if (!k.contains(document.activeElement)) { e.preventDefault(); f[0].focus(); return; }
      if (e.shiftKey && document.activeElement === f[0]) { e.preventDefault(); f[f.length - 1].focus(); }
      else if (!e.shiftKey && document.activeElement === f[f.length - 1]) { e.preventDefault(); f[0].focus(); }
      return;
    }
    const t = e.target; if (t && (t.tagName === "INPUT" || t.tagName === "SELECT" || t.tagName === "TEXTAREA")) return;
    if (e.altKey || e.ctrlKey || e.metaKey) return;
    const dir = {ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1]}[e.key];
    if (dir) { e.preventDefault(); skyNav(dir[0], dir[1]); return; }
    if (e.key === "+" || e.key === "=") { e.preventDefault(); csZoom(CSU.z * 1.5); }
    else if (e.key === "-" || e.key === "_") { e.preventDefault(); csZoom(CSU.z / 1.5); }
    else if (e.key === "0") { e.preventDefault(); csZoom(1); }
  }, true);
  window.addEventListener("resize", () => { if (CSU.sky) { skyFit(); skyDrift(); } });
}

/* ---------- the page ---------- */
const CSU = {sel: null, open: null, z: 1, anim: null, drag: null, dragged: false, sky: false, sheet: false};
let csBoard = () => { const st = csState(), b = CSB_BY.get(num(st.sel)); return b || CSB.boards[0] || null; };
const csPct = (v) => (Math.round(v * 100) / 100).toLocaleString("en-US") + "%";
function csFxText(e) {
  const card = e.c && !e.n.startsWith(CS_CARD[e.c]) ? CS_CARD[e.c] + " " : "";
  // (0.63.0: a sign that adds an effect of its own, like the Grand Score's chain bonuses, has no number)
  return e.x ? e.n : card + e.n + " +" + csPct(e.v);
}
function csPickHTML(cur) {
  return `<div class="csx-pick" role="tablist" aria-label="Class boards">${CSB.boards.map((b) => {
    const set = csSet(b.id), g = CSB_G.get(b.id), n = [...set].filter((id) => g.sq.get(id).k !== "l").length, on = cur && cur.id === b.id;
    const logo = CLASS_LOGO[b.cls[0]], N = csAnimNow(b.id), n0 = N ? [...N.A.before].filter((id) => g.sq.get(id).k !== "l").length : n;
    const grow = N && n0 !== n ? ` grow" style="--p:${(n / g.signs).toFixed(3)};--p0:${(n0 / g.signs).toFixed(3)};--d:${N.at(0)};--dur:${N.A.last}ms` : `" style="--p:${(n / g.signs).toFixed(3)}`;
    return `<button type="button" role="tab" class="csx-tab${on ? " on" : ""}${n >= g.signs ? " full" : ""}${grow}" aria-selected="${on}" data-action="csx-board" data-b="${b.id}">
      ${logo ? `<img src="${logo}" alt="">` : ""}<span class="csx-tn">${esc(b.n)}</span><span class="csx-tc">${n}/${g.signs}</span><i class="csx-bar" aria-hidden="true"></i></button>`;
  }).join("")}</div>`;
}
function csMapHTML(b, set) {
  const g = CSB_G.get(b.id), open = csOpen(b.id, set), W = g.x1 - g.x0, H = g.y1 - g.y0, N = csAnimNow(b.id), A = N && N.A;
  const px = (x) => ((x - g.x0) / W * 100).toFixed(3) + "%", py = (y) => ((g.y1 - y) / H * 100).toFixed(3) + "%";
  // (while a line's beam is on its way, the line keeps its closed look: the beam draws it)
  const lines = b.ln.map((l) => {
    const a = g.sq.get(l[0]), c = g.sq.get(l[1]); if (!a || !c) return "";
    const on = open.has(a.id) && open.has(c.id), wait = on && A && A.ln.has(l[0] + "-" + l[1]);
    return `<line x1="${a.x - g.x0}" y1="${g.y1 - a.y}" x2="${c.x - g.x0}" y2="${g.y1 - c.y}"${on ? ` class="on${wait ? " wait" : ""}"` : ""}/>`;
  }).join("");
  const popAt = (q) => A && open.has(q.id) && A.sq.has(q.id) ? ` pop" style="--d:${N.at(A.sq.get(q.id))};` : `" style="`;
  const sqs = [...g.sq.values()].map((q) => {
    if (q.k === "b") return `<i class="csx-dot${open.has(q.id) ? " on" : ""}${popAt(q)}left:${px(q.x)};top:${py(q.y)}" aria-hidden="true"></i>`;
    const on = set.has(q.id), can = !on && csCan(b.id, q.id, set), sk = q.k === "p" ? CSB.sk[q.ref] : null, sp = q.k === "c" ? CSB.cs[q.ref] : null;
    const label = q.k === "l" ? "Lock" : sk ? csName(sk) : sp ? sp.n : "Sign";
    return `<button type="button" class="csx-sq k-${q.k}${on ? " on" : can ? " can" : ""}${CSU.sel === q.id ? " sel" : ""}${q.start ? " start" : ""}${popAt(q)}left:${px(q.x)};top:${py(q.y)}" data-action="csx-sq" data-sq="${q.id}"${sk && sk.c ? ` data-c="${sk.c}"` : ""}
      aria-label="${esc(label)}${on ? ", open" : can ? ", can open" : ", closed"}">${A && on && A.sq.has(q.id) ? `<i class="csx-cover" aria-hidden="true"></i>` : ""}${q.k === "l" ? CSX_LOCK : q.ic ? `<img src="${esc(aimg(q.ic))}" alt="" loading="lazy" decoding="async" draggable="false">` : ""}</button>`;
  }).join("");
  const full = set.size >= g.signs + g.locks, z = CSU.z;
  return `<div class="csx-map${full ? " full" : ""}" style="aspect-ratio:${W} / ${H};--z:${z};--u:${(100 / W).toFixed(5)}cqw">
    <svg class="csx-lines" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" aria-hidden="true">${lines}</svg>
    ${A ? csAnimHTML(g, N, open) : ""}
    ${b.ic ? `<img class="csx-emblem${A && A.roots.length ? ` flash" style="--d:${N.at(0)}` : ""}" src="${esc(aimg(b.ic))}" alt="" decoding="async" draggable="false">` : ""}${sqs}</div>`;
}
const CSX_LOCK = `<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/></svg>`;
// 0.57.0: beside what something costs, what you have (from the Materials page), once you've filled any of it in
const csHaveKey = (id) => id === 1 ? "qp" : String(id);
const csHave = (id) => Math.max(0, num(evPref.have[csHaveKey(id)]) || 0);
const csTracks = () => Object.keys(evPref.have).length > 0;
function csCostHTML(list, have) {
  if (!list.length) return `<p class="csx-none">Nothing.</p>`;
  const hv = have && csTracks();
  return `<ul class="csx-cost${hv ? " hv" : ""}">${list.map((c) => {
    const it = csItem(c[0]), h = csHave(c[0]), short = hv && h < c[1];
    return `<li${short ? ` class="short"` : ""}>${it[1] ? `<img src="${esc(aimg(it[1]))}" alt="" loading="lazy" decoding="async">` : "<i></i>"}<span>${esc(it[0])}</span><b>${csAmt(c[0], c[1])}</b>${hv ? `<small title="${short ? esc(csAmt(c[0], c[1] - h) + " short") : "You have enough"}">have ${csAmt(c[0], h)}</small>` : ""}</li>`;
  }).join("")}</ul>`;
}
// the sign you picked: what it does, what it costs, and the button for it
function csSqHTML(b, set) {
  const g = CSB_G.get(b.id), q = CSU.sel != null && g.sq.get(CSU.sel);
  if (!q || !csTakes(q)) return `<p class="csx-hint">Pick a sign on the map to see what it does and open it. A sign opens once a square next to it is open, starting from the two start signs, as in the game.</p>`;
  const on = set.has(q.id), can = csCan(b.id, q.id, set), path = on || can ? [] : csPath(b.id, q.id, set);
  const sk = q.k === "p" ? CSB.sk[q.ref] : null, sp = q.k === "c" ? CSB.cs[q.ref] : null, L = csLevels(b.id, set);
  let what;
  if (sk && sk.x) what = `<p class="csx-what"><b>${esc(csName(sk))}</b>: an effect of its own, in Grand battles.</p>`;
  else if (sk) { const lv = L.lv[q.ref] || 0, mx = L.max[q.ref]; what = `<p class="csx-what"><b>${esc(csName(sk))} +${csPct(sk.v[0] || 0)}</b> a level. ${lv} of ${mx} open on this board: +${csPct(csVal(sk, lv))}, +${csPct(csVal(sk, mx))} with all.</p>`; }
  else if (sp) what = `<p class="csx-what"><b>${esc(sp.n)}</b>: ATK and DEF +10% a level for a turn, for whoever you use a Command Spell on. ${L.cs} of ${L.csMax} open: +${csPct(sp.atk[L.cs - 1] || 0)}.</p>`;
  else what = `<p class="csx-what"><b>A lock.</b> Torches open it; the signs past it open from there.</p>`;
  const after = on ? set.size - csPrune(b.id, new Set([...set].filter((id) => id !== q.id))).size - 1 : 0;
  const btn = on ? `<button type="button" class="btn ghost sm" data-action="csx-close" data-sq="${q.id}">Close it${after > 0 ? ` (and ${plural(after, "square")} past it)` : ""}</button>`
    : can ? `<button type="button" class="btn sm" data-action="csx-open" data-sq="${q.id}">Open it</button>`
    : path.length ? `<button type="button" class="btn sm" data-action="csx-path" data-sq="${q.id}">Open the way here (${plural(path.length, "square")})</button>` : "";
  return `<div class="csx-picked k-${q.k}">
    <p class="csx-st">${on ? "Open" : can ? "Can open now" : "Closed"}${q.start ? " · a start sign" : ""}</p>
    ${what}
    <p class="csx-k">${on ? "It cost" : path.length ? "The way here costs" : "It costs"}</p>${csCostHTML(csCost(b.id, path.length ? path : [q.id]), !on)}
    <div class="csx-acts">${btn}</div></div>`;
}
// the panel beside the board in the sky: the star you picked, what the board adds, its materials, the board's buttons
// (on a phone it's a sheet along the bottom, folded to one line until you pick a star or unfold it)
function csSideHTML(b) {
  const set = csSet(b.id), g = CSB_G.get(b.id), E = csEffects(b.id, set);
  const signs = [...set].filter((id) => g.sq.get(id).k !== "l").length, locks = [...set].filter((id) => g.sq.get(id).k === "l").length;
  const left = [...g.sq.values()].filter((q) => csTakes(q) && !set.has(q.id)).map((q) => q.id);
  const fx = E.fx.filter((e) => e.lv), all = E.fx, N = csAnimNow(b.id);
  // (0.56.0: what went up with the squares just opened lights up once they're open)
  let upFx = () => "", upCs = "";
  if (N) {
    const E0 = csEffects(b.id, N.A.before), was = new Map(E0.fx.map((e) => [e.b + "|" + e.c, e.lv])), at = N.at(N.A.last);
    upFx = (e) => e.lv > (was.get(e.b + "|" + e.c) || 0) ? ` class="up" style="--d:${at}"` : "";
    if (E.cs > E0.cs) upCs = ` up" style="--d:${at}`;
  }
  const pick = CSU.sel != null && csTakes(CSB_G.get(b.id).sq.get(CSU.sel)), open = !!(pick || CSU.sheet);
  return `<aside class="sky-side${open ? " open" : ""}" aria-label="${esc(b.n)}: the star you picked, and what the board adds">
      <button type="button" class="sky-grip" data-action="sky-sheet" aria-expanded="${open}"><span>${pick ? "The star you picked" : `What ${esc(b.n)} adds, and its materials`}</span><i aria-hidden="true"></i></button>
      <div class="csx-side">
        <div class="csx-sel" aria-live="polite">${csSqHTML(b, set)}</div>
        <section class="csx-sum"><h4>What it adds</h4>
          ${fx.length || E.cs ? `<ul class="csx-fx">${fx.map((e) => `<li data-c="${e.c}"${upFx(e)}><span>${esc(csFxText(e))}</span><small>${e.lv}/${e.max}</small></li>`).join("")}${E.cs && E.spell ? `<li class="cs${upCs}"><span>Command Spell: ATK and DEF +${csPct(E.spell.atk[E.cs - 1] || 0)} for a turn</span><small>${E.cs}/${E.csMax}</small></li>` : ""}</ul>`
            : `<p class="csx-none">Nothing yet. With every sign open: ${esc(all.map((e) => (e.c && !e.n.startsWith(CS_CARD[e.c]) ? CS_CARD[e.c] + " " : "") + e.n + (e.x ? "" : " +" + csPct(e.top))).join(", "))}${E.csMax ? ", and Command Spells giving ATK and DEF +50%" : ""}.</p>`}
        </section>
        <details class="csx-costs"><summary>Materials: what it cost, and what's left</summary>
          <h4>Spent on this board</h4>${csCostHTML(csCost(b.id, [...set]))}
          <h4>To open the rest</h4>${csCostHTML(csCost(b.id, left), true)}
          <p class="csx-mt"><button type="button" class="linkish" data-action="tab" data-tab="materials">Your materials</button> count every board's rest too, if you tick Class Score there.</p></details>
        <label class="csx-spend"><input type="checkbox" data-csx-spend${csState().spend ? " checked" : ""}> Take what I open out of my materials</label>
        <div class="csx-acts">
          <button type="button" class="btn ghost sm" data-action="csx-all"${left.length ? "" : " disabled"}>Open every square</button>
          <button type="button" class="btn ghost sm" data-action="csx-clear"${set.size ? "" : " disabled"}>Close them all</button></div>
        <p class="sky-hint">Drag to move around, the wheel or a pinch zooms, the arrow keys go from star to star, and Esc closes the sky.</p>
      </div>
    </aside>`;
}
// the sky: the board as constellations, full screen (#cs-sky)
function csSkyHTML(b) {
  const set = csSet(b.id), g = CSB_G.get(b.id);
  const signs = [...set].filter((id) => g.sq.get(id).k !== "l").length, locks = [...set].filter((id) => g.sq.get(id).k === "l").length;
  const logo = b.cls.length ? CLASS_LOGO[b.cls[0]] : "";
  return `<header class="sky-top">
      <div class="sky-id">${logo ? `<img src="${logo}" alt="">` : ""}<div><h2 id="sky-h">${esc(b.n)} <small class="sky-for">for ${esc(b.cls.join(", ").replace(/, ([^,]*)$/, " and $1"))}</small></h2>
        <p class="csx-count"><b>${signs}</b> of ${g.signs} signs${g.locks ? ` · <b>${locks}</b> of ${g.locks} locks` : ""}</p></div></div>
      <nav class="sky-boards" aria-label="Boards">${csBoardsHTML(b)}</nav>
      <button type="button" class="sky-x" data-action="sky-close" aria-label="Close the sky"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg></button></header>
    <div class="csx-map-wrap sky-view${CSU.z > 1 ? " zoomed" : ""}" role="group" aria-label="${esc(b.n)}'s stars: drag to move, scroll or pinch to zoom, the arrow keys go from star to star"><div class="sky-pad">${csMapHTML(b, set)}</div></div>
    ${csSideHTML(b)}
    <div class="sky-tools">${csZoomHTML()}<button type="button" class="sky-next" data-action="sky-next">Next you can open</button></div>`;
}
// the boards along the top of the sky (73-grand-graph.js gives a Grand Score board the Grand Score's)
function csBoardsHTML(b) { return csPickHTML(b); }
// a board on the page: a small piece of its sky (the lines and stars, the open ones lit), its emblem, how far along
// it is and the first things it adds; pressing it opens the sky
function csCardHTML(b) {
  const set = csSet(b.id), g = CSB_G.get(b.id), open = csOpen(b.id, set), W = g.x1 - g.x0, H = g.y1 - g.y0;
  const n = [...set].filter((id) => g.sq.get(id).k !== "l").length, E = csEffects(b.id, set), fx = E.fx.filter((e) => e.lv);
  const lines = b.ln.map((l) => { const a = g.sq.get(l[0]), c = g.sq.get(l[1]); if (!a || !c) return "";
    return `<line x1="${a.x - g.x0}" y1="${g.y1 - a.y}" x2="${c.x - g.x0}" y2="${g.y1 - c.y}"${open.has(a.id) && open.has(c.id) ? ` class="on"` : ""}/>`; }).join("");
  const stars = [...g.sq.values()].filter(csTakes).map((q) => `<circle cx="${q.x - g.x0}" cy="${g.y1 - q.y}" r="${q.k === "l" ? 11 : 15}" class="k-${q.k}${set.has(q.id) ? " on" : ""}"/>`).join("");
  const logo = b.cls.length ? CLASS_LOGO[b.cls[0]] : "", full = n >= g.signs;
  const what = fx.length ? fx.slice(0, 3).map(csFxText).join(", ") + (fx.length > 3 ? ` and ${fx.length - 3} more` : "") : "Nothing open yet";
  return `<li><button type="button" class="cso-card${full ? " full" : ""}" data-action="sky-open" data-b="${b.id}">
      <svg class="cso-map" viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMid meet" aria-hidden="true">${lines}${stars}</svg>
      <span class="cso-id">${logo ? `<img src="${logo}" alt="">` : ""}<b>${esc(b.n)}</b><span class="cso-n"><span class="vh">, </span>${n}<small>/${g.signs}<span class="vh"> signs open</span></small></span></span>
      <span class="cso-fx">${esc(what)}</span>
      <i class="cso-bar" style="--p:${(n / g.signs).toFixed(3)}" aria-hidden="true"></i></button></li>`;
}
function csCardsHTML(list, label) { return `<ul class="cso-grid" aria-label="${esc(label)}">${list.map(csCardHTML).join("")}</ul>`; }
function csPageHTML() {
  if (!CSB.boards.length) return `<p class="csx-none">The Class Score boards aren't in this copy's data yet.</p>`;
  return `<section class="d-sec csx-head">
      <p class="csx-lead">The game's nine class boards. Open one to see it as a sky, and open the signs you've opened in the game: what each board adds counts for every servant of its classes in the NP calculator and the Battle simulator.</p>
      <label class="csx-on"><input type="checkbox" data-csx-on${csOn() ? " checked" : ""}> Count Class Score in the calculators</label></section>
    ${csCardsHTML(CSB.boards, "Class boards")}`;
}
function csRender() {
  const box = document.getElementById("classscore"); if (!box) return;
  const a = document.activeElement, keep = a && a.closest && a.closest("#classscore") ? (a.dataset.sq ? "[data-sq=\"" + a.dataset.sq + "\"]" : a.dataset.action ? "[data-action=\"" + a.dataset.action + "\"]" + (a.dataset.b ? "[data-b=\"" + a.dataset.b + "\"]" : "") : null) : null;
  box.innerHTML = csPageHTML();
  if (keep && !CSU.sky) { const el = box.querySelector(keep); if (el) el.focus({preventScroll: true}); }
  skyRender();
}
// the sky drawn again (a star picked, a board switched…): where the board was, and the focus, stay
function skyRender() {
  const k = skyEl(); if (!k || !CSU.sky) return;
  if (S.tab !== "classscore") { skyClose(false, true); return; }
  const ui = k.querySelector(".sky-ui"), b = csBoard(); if (!ui || !b) return;
  const a = document.activeElement, keep = a && a.closest && a.closest("#cs-sky") ? (a.dataset.sq ? `[data-sq="${a.dataset.sq}"]` : a.dataset.action ? `[data-action="${a.dataset.action}"]` + (a.dataset.b ? `[data-b="${a.dataset.b}"]` : a.dataset.z ? `[data-z="${a.dataset.z}"]` : "") : null) : null;
  const w = k.querySelector(".sky-view"), same = w && w.dataset.b === String(b.id), sx = same ? w.scrollLeft : 0, sy = same ? w.scrollTop : 0;
  ui.innerHTML = csSkyHTML(b);
  const w2 = k.querySelector(".sky-view"); w2.dataset.b = b.id;
  k.classList.toggle("near", CSU.z >= 1.9);
  skyFit();
  // (on a phone, an open sheet lets the board scroll up from under it, so the star you picked can be brought above it)
  const sh = !skyWide() && k.querySelector(".sky-side.open");
  if (sh) k.style.setProperty("--pb", sh.offsetHeight + "px"); else k.style.removeProperty("--pb");
  if (same) { w2.scrollLeft = sx; w2.scrollTop = sy; }
  skyDrift();
  if (keep) { const el = k.querySelector(keep); if (el) el.focus({preventScroll: true}); }
}
// changes come with Undo
function csChange(bid, set, words) {
  const was = csSet(bid), added = [...set].filter((id) => !was.has(id));
  csAnimStart(added.length ? csAnimOf(bid, was, set) : null);
  // 0.57.0: "Take what I open out of my materials": what the new squares cost comes out of what you've filled in (only
  // the things you've filled in; nothing goes below 0), and Undo puts it back
  const haveWas = {};
  if (added.length && csState().spend && !S.readOnly) {
    csCost(bid, added).forEach((c) => { const k = csHaveKey(c[0]); if (!(k in evPref.have)) return; haveWas[k] = evPref.have[k]; const v = Math.max(0, csHave(c[0]) - c[1]); if (v) evPref.have[k] = v; else delete evPref.have[k]; });
    if (Object.keys(haveWas).length) { evPrefSave(); words = (words || (added.length === 1 ? "Opened." : "Opened " + plural(added.length, "square") + ".")) + " What it cost is out of your materials."; }
  }
  csPut(bid, set); csRender();
  const back = () => { if (Object.keys(haveWas).length) { Object.keys(haveWas).forEach((k) => { evPref.have[k] = haveWas[k]; }); evPrefSave(); } };
  if (words && typeof toastAction === "function") toastAction(words, "Undo", () => { CSU.anim = null; back(); csPut(bid, was); csRender(); });
  else if (words) toast(words);
}
document.addEventListener("click", (e) => {
  const t = e.target.closest && e.target.closest("#classscore [data-action], #cs-sky [data-action]"); if (!t) return;
  const act = t.dataset.action;
  if (act === "sky-open") { skyOpen(num(t.dataset.b), t); return; }
  if (act === "sky-close") { skyClose(); return; }
  // (a link out of the sky, to Materials: the sky closes first, and the page's tab switch does the rest)
  if (act === "tab" && CSU.sky) { skyClose(false, true); return; }
  const b = csBoard(); if (!b) return;
  const id = num(t.dataset.sq), set = csSet(b.id);
  if (act === "sky-next") { skyNext(); return; }
  if (act === "sky-sheet") { if (CSU.sel != null) { CSU.sel = null; CSU.sheet = false; } else CSU.sheet = !CSU.sheet; csRender(); return; }
  if (act === "csx-zoom") { const k = t.dataset.z; csZoom(k === "in" ? CSU.z * 1.5 : k === "out" ? CSU.z / 1.5 : 1); return; }
  if (act === "csx-board") { csState().sel = num(t.dataset.b); CSU.sel = null; CSU.z = 1; CSU.anim = null; csSave(); csRender(); return; }
  if (act === "csx-sq") { if (CSU.dragged) return; CSU.sel = CSU.sel === id ? null : id; csRender(); if (CSU.sel != null) skyReveal(id); return; }
  if (act === "csx-open") { if (!csCan(b.id, id, set)) return; set.add(id); csChange(b.id, set, null); return; }
  if (act === "csx-path") { const p = csPath(b.id, id, set); if (!p.length) return; p.forEach((x) => set.add(x)); csChange(b.id, set, "Opened " + plural(p.length, "square") + " on the way."); return; }
  if (act === "csx-close") { set.delete(id); const n = csPrune(b.id, set); csChange(b.id, n, set.size + 1 - n.size > 1 ? "Closed " + plural(set.size + 1 - n.size, "square") + "." : null); return; }
  if (act === "csx-all") { const g = CSB_G.get(b.id); csChange(b.id, new Set([...g.sq.values()].filter(csTakes).map((q) => q.id)), "Every square on " + b.n + " is open."); return; }
  if (act === "csx-clear") { csChange(b.id, new Set(), "Closed every square on " + b.n + "."); }
});
document.addEventListener("change", (e) => {
  const t = e.target; if (!t || !t.matches || !t.matches("#classscore input[data-csx-spend], #cs-sky input[data-csx-spend]")) return;
  csState().spend = t.checked ? true : undefined; csSave();
  toast(t.checked ? "Opening squares takes what they cost out of your materials." : "Opening squares leaves your materials as they are.");
});
document.addEventListener("change", (e) => {
  const t = e.target; if (!t || !t.matches || !t.matches("#classscore input[data-csx-on]")) return;
  csState().on = t.checked ? undefined : false; csSave();
  toast(t.checked ? "Class Score counts in the calculators." : "Class Score doesn't count in the calculators now.");
});

TABS.push("classscore");
UI_IC.classscore = '<circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="7" r="1.4"/><circle cx="7.6" cy="14.4" r="1.4"/><circle cx="16.4" cy="14.4" r="1.4"/><path d="M12 8.4l-3.6 5M12 8.4l3.6 5M9 14.4h6"/>';
(function () {
  const nav = document.querySelector("nav.tabs"), before = document.getElementById("tab-past");
  const b = document.createElement("button");
  b.className = "tab"; b.setAttribute("role", "tab"); b.id = "tab-classscore"; b.dataset.action = "tab"; b.dataset.tab = "classscore"; b.setAttribute("aria-selected", "false");
  b.innerHTML = `<i class="tab-ic">${uiIcon("classscore")}</i><span class="tab-t">Class Score</span>`; b.title = "Class Score";
  if (nav) nav.insertBefore(b, before && before.parentNode === nav ? before : null);
  const sec = document.createElement("section");
  sec.id = "view-classscore"; sec.setAttribute("aria-labelledby", "tab-classscore"); sec.hidden = true; sec.innerHTML = `<div id="classscore" class="csx"></div>`;
  const after = document.getElementById("view-codes") || document.getElementById("view-battle"); if (after) after.after(sec); else document.querySelector(".shell").appendChild(sec);
  if ((location.hash || "").slice(1) === "classscore") S.tab = "classscore";
})();
if (typeof FOOT_TABS !== "undefined") {
  const i = FOOT_TABS.findIndex((x) => x[0] === "past"); FOOT_TABS.splice(i >= 0 ? i : FOOT_TABS.length, 0, ["classscore", "Class Score"]);
  try { if (typeof foot !== "undefined" && foot) { foot.innerHTML = footHTML(); renderFoot(); } } catch (e) {}
}
const renderAll68 = renderAll;
renderAll = function () { const r = renderAll68.apply(this, arguments); try { if (S.tab === "classscore") csRender(); } catch (e) { console.error(e); } return r; };
const renderChrome68 = renderChrome;
renderChrome = function () { const r = renderChrome68.apply(this, arguments); try { if (CSU.sky && S.tab !== "classscore") skyClose(false, true); if (S.tab === "classscore") { const b = document.getElementById("classscore"); if (b && !b.childElementCount) csRender(); } } catch (e) { console.error(e); } return r; };

/* ---------- the calculators ---------- */
// the NP calculator: card strength and NP strength, with where they came from
const npcAuto68 = npcAuto;
npcAuto = function (s) {
  const o = npcAuto68.apply(this, arguments), m = s && csMods(s.cls); if (!m) return o;
  [["B", "Buster"], ["A", "Arts"], ["Q", "Quick"]].forEach((c) => { if (m.card[c[0]]) { o.card[c[1]] += m.card[c[0]]; o.from.push("Class Score " + c[1] + " +" + csPct(m.card[c[0]])); } });
  if (m.np) { o.np += m.np; o.from.push("Class Score NP strength +" + csPct(m.np)); }
  return o;
};
// the Battle simulator: your servants (and Guests) fight with their class's board (t.cs; 49a-battle-engine.js)
// @part battle
const btFromServant68 = btFromServant;
btFromServant = function (s) {
  const t = btFromServant68.apply(this, arguments), m = t && csMods(t.cls);
  if (m) t.cs = m;
  return t;
};
// @end part
// for the tests
window.__fgiClassScore = {boards: () => CSB.boards.map((b) => ({id: b.id, n: b.n, cls: b.cls, signs: CSB_G.get(b.id).signs, locks: CSB_G.get(b.id).locks, open: csSet(b.id).size})),
  can: (b, id) => csCan(b, id, csSet(b)), path: (b, id) => csPath(b, id, csSet(b)), set: (b, ids) => { csPut(b, new Set(ids)); csRender(); }, open: (b) => [...csSet(b)],
  mods: (cls) => csMods(cls, true), effects: (b) => csEffects(b, csSet(b)), cost: (b, ids) => csCost(b, ids), squares: (b) => [...CSB_G.get(b).sq.values()].map((q) => ({id: q.id, k: q.k, start: q.start, ref: q.ref})),
  npcAuto: (id) => { const s = S.servants.find((v) => v.id === id); return s ? npcAuto(s) : null; }, battle: (id) => { const s = S.servants.find((v) => v.id === id); return s ? btFromServant(s) : null; }};
