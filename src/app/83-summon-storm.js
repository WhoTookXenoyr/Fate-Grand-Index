/* ================= 0.75.0-beta: the summoning, as a Mana Storm =================
   Noyr picked Mana Storm from three drafts (2026-12-09) and asked for it to feel unlike the Packs: a storm gathers over
   the summoning circle; every lightning strike builds the card (its outline, then a band at a time, bottom up) and
   burns a mana circle into the ground. A ★3 takes 3 s. A ★4 (6.5 s) stands built but dark until three bolts power it
   on. A ★5 servant (10 s) storms gold, then the sky goes black, rainbow bolts re-light each circle and a rainbow bolt
   makes the card. Craft Essences and ★3s take the 3 s one (in gold for a ★4+ CE). The card is built face up: no turning
   over, no title slam; its name is written under it, then the panel with Done comes up as before.

   It runs on the reveal engine of the Packs (PKFX, 82-pack-fx.js) with a sound kit of its own (thunder, arcs, rain,
   a hum and synth stabs; no bells or choirs). Sound is off until it's turned on (SM.snd: the Sound button on the
   ceremony or the switch on the Summoning page). The cards dealt after a summon each get a short chime.
   Skip and Escape jump to the end; reduced motion and ★1-2 show it at once. This replaces 55-summon-rite.js's rite. */
// @part storm needs fx
const SMFX = (() => {
  const {A, D, util: U} = PKFX, {clamp, lerp, seg, eo, eio, rnd, pick, bell, rgba, TAU} = U;
  const RB = ["#ff5e7a", "#ffb347", "#f7e35b", "#5fe08e", "#6aa8ff", "#c48bff"];
  const PAL = {3: {main: "#bcd4ff", hi: "#ffffff", alt: "#6f8fd8"}, 4: {main: "#ffc94a", hi: "#fff4c8", alt: "#ff9a3c"}, 5: {main: "#ffd35a", hi: "#ffffff", alt: "#c48bff", rainbow: RB}};
  const LEN = {3: 3, 4: 6.5, 5: 10};

  /* ---------- the storm kit: sounds made of air, electricity and synth, none of the Packs' bells or choirs ---------- */
  const K = {
    wind(at, dur, v) { A.noise({at: at, dur: dur, f0: 200, f1: 650, q: 0.8, shape: "swell", vol: v, wet: 0.5}); A.noise({at: at + dur * 0.25, dur: dur * 0.75, f0: 950, f1: 360, q: 1.6, shape: "swell", vol: v * 0.55, wet: 0.5, pan: -0.4}); },
    rain(at, dur, v) { A.noise({at: at, dur: dur, f0: 4500, f1: 6000, ft: "highpass", q: 0.4, shape: "swell", vol: v, wet: 0.15}); },
    hum(at, dur, v, f) { [-7, 7].forEach((dt, i) => A.tone({at: at, dur: dur, f: f || "D2", detune: dt, type: "sawtooth", cut: 260, q: 3, vol: v, a: dur * 0.7, rel: 0.12, wet: 0.2, pan: i ? 0.3 : -0.3})); },
    // a strike: the crack, the arc, a crackle, then thunder rolling away and a sub thump
    thunder(at, v, pan) {
      A.noise({at: at, dur: 0.07, f0: 7000, f1: 2500, ft: "highpass", q: 0.3, vol: v, wet: 0.3, pan: pan});
      A.tone({at: at, f: 1900, glide: 80, gk: 0.5, dur: 0.2, type: "sawtooth", vol: v * 0.22, cut: 4200, wet: 0.3, pan: pan});
      for (let i = 0; i < 6; i++) A.noise({at: at + rnd(0, 0.16), dur: 0.025, f0: rnd(2500, 8000), q: 3, vol: v * 0.45, wet: 0.2, pan: rnd(-0.6, 0.6)});
      for (let i = 0; i < 3; i++) A.noise({at: at + 0.06 + i * rnd(0.18, 0.36), dur: rnd(0.9, 1.7), f0: 320, f1: 55, ft: "lowpass", q: 0.5, vol: v * (0.9 - i * 0.22), wet: 0.65, pan: rnd(-0.5, 0.5)});
      A.tone({at: at + 0.02, f: 62, glide: 28, dur: 1.3, vol: v * 0.9, a: 0.005, rel: 1.2, wet: 0.15});
    },
    // a synth stab: detuned saws through a resonant low-pass
    stab(at, fs, v, cut, dur) { fs.forEach((f) => [-13, 13].forEach((dt) => A.tone({at: at, f: f, detune: dt, type: "sawtooth", dur: dur || 0.7, vol: v, a: 0.006, rel: (dur || 0.7) * 0.9, cut: cut || 2200, q: 2.2, wet: 0.45}))); },
    sq(at, f, v, dur, pan) { A.tone({at: at, f: f, type: "square", dur: dur || 0.22, vol: v, a: 0.003, rel: (dur || 0.22) * 0.9, cut: 3400, wet: 0.4, pan: pan}); },
    arp(at, fs, step, v, dur) { fs.forEach((f, i) => K.sq(at + i * step, f, v, dur || 0.3, i % 2 ? 0.45 : -0.45)); },
    // power on: a saw sweeping up into the hit
    power(at, len, v) { A.tone({at: at, f: 70, glide: 1500, dur: len, type: "sawtooth", vol: v, a: len * 0.9, rel: 0.03, cut: 3200, wet: 0.2}); A.noise({at: at, dur: len, f0: 300, f1: 6000, q: 1.4, shape: "rise", vol: v * 1.4, wet: 0.3}); },
    beat(at, v) { A.tone({at: at, f: 58, glide: 34, dur: 0.4, vol: v, a: 0.004, rel: 0.38, wet: 0.1}); A.noise({at: at, dur: 0.12, f0: 180, f1: 60, ft: "lowpass", q: 0.5, vol: v * 0.5, wet: 0.1}); }
  };
  // what each strike plays, rising as the card is built (D minor, then the chord the card lands on)
  const BUILD = [["D3", "A3"], ["F3", "C4"], ["A3", "E4"], ["C4", "G4"]];

  // the cards dealt after the ceremony: an electric zip, and a note or a stab by rarity
  const chime = (lv) => {
    A.tone({f: 2600, glide: 260, dur: 0.09, type: "sawtooth", vol: 0.025, cut: 5000, wet: 0.2}); A.noise({dur: 0.03, f0: 6000, q: 2, vol: 0.05});
    if (lv >= 5) K.arp(0.04, ["D6", "F#6", "A6", "D7"], 0.055, 0.03, 0.5);
    else if (lv === 4) { K.stab(0.03, ["A4", "D5"], 0.025, 2600, 0.45); K.sq(0.06, "A6", 0.025, 0.4); }
    else if (lv === 3) K.sq(0.03, "D6", 0.025, 0.3);
  };

  /* ---------- drawing ---------- */
  // a lightning bolt with a couple of forks
  const bolt = (x0, y0, x1, y1, jit) => {
    const n = 16, J = jit || 30, main = [[x0, y0]];
    for (let i = 1; i < n; i++) { const k = i / n; main.push([lerp(x0, x1, k) + rnd(-J, J) * (1 - Math.abs(k - 0.5)), lerp(y0, y1, k) + rnd(-6, 6)]); }
    main.push([x1, y1]);
    const forks = [0, 1].map(() => { const j = Math.floor(rnd(3, n - 5)), [fx, fy] = main[j], dir = Math.random() < 0.5 ? -1 : 1, L = Math.hypot(x1 - x0, y1 - y0) * rnd(0.15, 0.28), pts = [[fx, fy]];
      for (let i = 1; i <= 6; i++) pts.push([fx + dir * L * 0.55 * i / 6 + rnd(-10, 10), fy + L * i / 6]); return pts; });
    return {main: main, forks: forks};
  };
  const drawBolt = (g, b, col, a, w) => { if (a <= 0) return; D.line(g, b.main, 1, col, w || 3.2, a); b.forks.forEach((f) => D.line(g, f, 1, col, (w || 3.2) * 0.5, a * 0.8)); };
  // a mana circle: rings, runes between them, a star of lines and small circles at its points; k draws it in
  function circle(g, x, y, R, sy, i, rot, col, a, k) {
    if (a <= 0 || k <= 0) return;
    g.save(); g.translate(x, y); g.scale(1, sy); g.rotate(rot); g.globalCompositeOperation = "lighter"; g.lineCap = "round";
    const st = (w, al) => { g.strokeStyle = rgba(col, clamp(al * a)); g.lineWidth = w; };
    const arc = (r, w) => { st(w * 5, 0.14); g.beginPath(); g.arc(0, 0, r, 0, TAU * k); g.stroke(); st(w, 0.95); g.beginPath(); g.arc(0, 0, r, 0, TAU * k); g.stroke(); };
    arc(R, 2.2); arc(R * 0.88, 1.2); arc(R * 0.5, 1.2);
    const nT = 28 + i * 8; st(1.4, 0.85); g.beginPath();
    for (let j = 0; j < nT * k; j++) { const an = j / nT * TAU, c = Math.cos(an), s = Math.sin(an);
      if (j % 4 === 0) { g.moveTo(c * R * 0.94 + R * 0.022, s * R * 0.94); g.arc(c * R * 0.94, s * R * 0.94, R * 0.022, 0, TAU); }
      else { const r1 = R * (j % 2 ? 0.965 : 0.91); g.moveTo(c * R * 0.9, s * R * 0.9); g.lineTo(c * r1, s * r1); } }
    g.stroke();
    // the star: a triangle, a square in a square, a five-point star, a six-point star
    const sides = [3, 4, 5, 6][i % 4], step = sides === 5 ? 2 : sides === 6 ? 2 : 1, V = (j) => { const an = j / sides * TAU - Math.PI / 2; return [Math.cos(an) * R * 0.86, Math.sin(an) * R * 0.86]; };
    const runs = sides === 6 ? [[0, 3], [1, 3]] : sides === 4 ? [[0, 4]] : [[0, sides]];
    st(1.6, 0.9);
    runs.forEach(([o, m]) => { g.beginPath(); const e = Math.max(0, Math.min(m, m * k)); let j = 0; g.moveTo(...V(o));
      for (; j < Math.floor(e); j++) g.lineTo(...V(o + (j + 1) * step)); if (j < m) { const [ax, ay] = V(o + j * step), [bx, by] = V(o + (j + 1) * step), f = e - j; g.lineTo(ax + (bx - ax) * f, ay + (by - ay) * f); } g.stroke(); });
    if (sides === 4) { g.save(); g.rotate(Math.PI / 4); g.beginPath(); for (let j = 0; j <= 4 * k; j++) { const an = j / 4 * TAU; g[j ? "lineTo" : "moveTo"](Math.cos(an) * R * 0.62, Math.sin(an) * R * 0.62); } g.stroke(); g.restore(); }
    st(1.3, 0.9); for (let j = 0; j < sides; j++) if (j / sides < k) { const [vx, vy] = V(j); g.beginPath(); g.arc(vx, vy, R * 0.05, 0, TAU); g.stroke(); }
    g.restore();
  }

  const storm = {
    id: "storm", name: "Mana Storm", blurb: "Every lightning strike builds the card and burns a mana circle into the ground. A ★4 waits dark until three bolts power it on. A ★5 storms gold, then the sky goes black and rainbow bolts re-light the circles.",
    chime: chime,
    seq(lv) {
      const d = LEN[lv], five = lv === 5, three = lv === 3;
      const hits = three ? [0.55, 1.15, 1.75] : [1.0, 1.8, 2.6, 3.4];           // each builds the card and a circle
      const tf = three ? 1.75 : five ? 7.6 : 4.75;                              // the card is whole and alive
      const relight = five ? [5.0, 5.65, 6.25, 6.8] : [];                       // ★5: rainbow bolts re-light the circles
      const n = hits.length, gy = (S) => S.cy + S.ch * 0.47, R = (S, i) => S.ch * (0.42 + 0.19 * i);
      const black = (t) => (five ? bell(t, 4.1, 4.7, 7.3, 7.6) : 0);
      const built = (t) => { let f = 0; for (let j = 1; j < n; j++) f += eo(seg(t, hits[j], hits[j] + 0.35)); return f / (n - 1); };
      const kick = (t) => hits.concat(relight).reduce((m, h) => Math.max(m, t >= h ? 1 - seg(t, h, h + 0.35) : 0), 0);
      const colAt = (S, t, i) => (five && t > 4.1 ? (t >= relight[i] ? RB[(i * 2 + Math.floor(t * 5)) % 6] : S.pal.main) : S.pal.main);
      return {dur: d, cy: 0.5,
        hero: {lift: [0, 0.001], ret: [999, 1000],
          op: (S, t) => seg(t, hits[1], hits[1] + 0.05),
          clip: (S, t) => built(t),
          bright: (S, t) => { const spike = 0.9 * kick(t), on = t >= tf ? 1.3 * (1 - seg(t, tf, tf + 0.8)) : 0;
            if (three) return (t < tf ? 0.35 : 0) + spike * 0.6 + on;
            return (t < tf ? -0.55 - 0.3 * black(t) : 0) + spike * 0.5 + on; },
          s: (S, t) => 1 + 0.025 * kick(t) + (t >= tf ? 0.05 * (1 - eo(seg(t, tf, tf + 0.6))) : 0),
          shake: (S, t) => 7 * kick(t) + (t > tf - 0.5 && t < tf && !three ? 4 * seg(t, tf - 0.5, tf) : 0),
          aura: (S, t) => bell(t, tf - 0.1, tf + 0.3, d - 1, d)},
        init(S) {
          S.mem.b = {}; S.mem.arcs = [];
          S.mem.cl = Array.from({length: 22}, () => ({x: rnd(-0.1, 1.1) * S.W, y: rnd(-0.18, 0.2) * S.H, r: rnd(0.12, 0.26) * Math.max(S.W, S.H), vx: rnd(4, 14)}));
          S.mem.v = Array.from({length: three ? 120 : 220}, () => ({a: rnd(0, TAU), r: rnd(0.3, 1), s: rnd(0.6, 1.4), c: Math.floor(rnd(0, 6))}));
        },
        cues: (S) => {
          const c = [[0, () => { K.wind(0, d - 0.6, three ? 0.08 : 0.12); K.rain(0.2, d - 0.6, 0.035); if (!three) K.hum(0.4, tf - 0.4, 0.05); }]];
          hits.forEach((h, i) => c.push([h, (S) => {
            const x = S.cx + rnd(-0.25, 0.25) * S.W; S.mem.b[h] = {b: bolt(x, -10, S.cx, gy(S)), x: x}; S.shake = 8 + i * 3;
            K.thunder(0, 0.16 + i * 0.03, (x / S.W - 0.5) * 1.2);
            if (h === tf) return; // the last one is the landing, below
            K.stab(0.03, BUILD[i % 4], 0.03 + i * 0.004, 1400 + i * 500, 0.8);
            for (let j = 0; j < 28; j++) { const a = rnd(0, TAU); S.parts.add({x: S.cx + Math.cos(a) * 20, y: gy(S), vx: Math.cos(a) * rnd(80, 360), vy: Math.sin(a) * rnd(30, 140) - 60, ay: 300, drag: 0.02, life: rnd(0.5, 1), size: rnd(1.2, 2.2), col: pick([S.pal.main, S.pal.hi]), kind: "streak", len: 0.04, layer: "f"}); }
          }]));
          if (!three) c.push([tf - 0.45, () => K.power(0, 0.45, 0.06)]);
          if (lv === 4) c.push([tf, (S) => { S.mem.tri = [-0.3, 0, 0.3].map((o) => bolt(S.cx + o * S.W, -10, S.cx, S.cy, 24)); K.thunder(0, 0.3, 0); }]);
          if (five) {
            c.push([3.95, () => A.suck({dur: 0.4, vol: 0.16})], [4.1, () => { K.hum(0, 3.3, 0.06, "D1"); A.tone({f: 46, dur: 3.3, vol: 0.14, type: "triangle", a: 2.4, rel: 0.1}); }],
              ...[4.6, 5.3, 5.9, 6.4, 6.8, 7.05, 7.25].map((s, i) => [s, () => K.beat(0, 0.18 + i * 0.03)]),
              ...relight.map((s, i) => [s, (S) => { const x = S.cx + rnd(-0.3, 0.3) * S.W; S.mem.b[s] = {b: bolt(x, -10, S.cx, gy(S)), x: x, rb: true}; S.shake = 8; K.thunder(0, 0.12, (x / S.W - 0.5) * 1.2); K.sq(0.02, ["D5", "F#5", "A5", "D6"][i], 0.035, 0.6); }]),
              [6.0, () => A.riser({dur: 1.4, vol: 0.16, p0: 147, p1: 1175})],
              [7.4, (S) => { S.mem.rbb = bolt(S.cx, -10, S.cx, S.cy, 20); K.thunder(0, 0.45, 0); S.shake = 26; }]);
          }
          // the card comes alive: a stab and a run up for ★4, the biggest of both for ★5
          c.push([tf, (S) => {
            if (three) { K.stab(0.02, ["D4", "A4", "D5"], 0.035, 3200, 1.0); K.sq(0.1, "A5", 0.03, 0.5); }
            else if (!five) { K.stab(0.02, ["D3", "A3", "D4", "F#4", "A4"], 0.04, 3600, 1.8); K.arp(0.12, ["D5", "F#5", "A5", "D6", "F#6", "A6"], 0.07, 0.03, 0.4); A.boom({vol: 0.3, f0: 100, f1: 36}); }
            else { K.stab(0.02, ["D3", "A3", "D4", "F#4", "A4", "E5"], 0.045, 5200, 2.8); A.boom({vol: 0.55, f0: 140, f1: 30, dur: 2.4});
              K.arp(0.15, ["D5", "F#5", "A5", "D6", "F#6", "A6", "D7", "A6", "F#6", "D6", "A5", "F#5", "D5", "A5", "D6", "F#6", "A6", "D7"], 0.085, 0.028, 0.35); }
            const cs = five ? RB : [S.pal.main, S.pal.hi];
            for (let j = 0; j < (three ? 70 : five ? 360 : 180); j++) { const a = rnd(0, TAU), v = (three ? 450 : five ? 1200 : 800) * Math.sqrt(Math.random()); S.parts.add({x: S.cx, y: S.cy, vx: Math.cos(a) * v, vy: Math.sin(a) * v, drag: 0.035, life: rnd(0.8, 1.9), size: rnd(1.2, 2.6), col: pick(cs), kind: "streak", len: 0.05, layer: "f"}); }
            S.shake = three ? 10 : five ? 30 : 16;
          }]);
          return c;
        },
        back(S, g, t) {
          const bk = black(t), G = gy(S);
          D.dim(g, S.W, S.H, 0.92 * eo(seg(t, 0, 0.5)), "#05060c");
          // the light of the last strike, and the storm clouds over it
          let lit = 0, lx = S.cx; for (const k in S.mem.b) { const s = Number(k), a = t >= s ? 1 - seg(t, s, s + 0.5) : 0; if (a > lit) { lit = a; lx = S.mem.b[k].x; } }
          if (lit > 0) D.orb(g, lx, S.H * 0.05, S.W * 0.55, S.pal.hi, 0.35 * lit);
          const ca = seg(t, 0, 1) * (1 - 0.4 * bk);
          for (const c of S.mem.cl) { c.x += c.vx * S.dt; if (c.x - c.r > S.W) c.x = -c.r;
            const gr = g.createRadialGradient(c.x, c.y, 0, c.x, c.y, c.r); gr.addColorStop(0, `rgba(22,26,42,${0.85 * ca})`); gr.addColorStop(1, "rgba(22,26,42,0)"); g.fillStyle = gr; g.fillRect(c.x - c.r, c.y - c.r, c.r * 2, c.r * 2); }
          if (lit > 0) D.orb(g, lx, S.H * 0.08, S.W * 0.35, S.pal.main, 0.3 * lit);
          // mist on the ground
          D.orb(g, S.cx, G, S.W * 0.45, S.pal.alt, 0.14 * seg(t, 0.2, 1) * (1 - bk * 0.7));
          // the wind: streaks spiralling in round the circle, faster as it builds
          const sp = (three ? 2 : 2.5 + 5 * seg(t, 0, tf)) + 4 * bk, Rm = S.ch * (three ? 1 : 1.3), va = seg(t, 0.2, 0.8) * (1 - seg(t, tf, tf + 0.4));
          if (va > 0) { g.save(); g.globalCompositeOperation = "lighter"; g.lineCap = "round";
            for (const p of S.mem.v) { p.a += S.dt * sp * p.s / Math.max(0.2, p.r); p.r -= S.dt * 0.12 * p.s; if (p.r < 0.15) p.r = 1;
              const r = p.r * Rm, x = S.cx + Math.cos(p.a) * r, y = G + Math.sin(p.a) * r * 0.3, x2 = S.cx + Math.cos(p.a - 0.25) * r, y2 = G + Math.sin(p.a - 0.25) * r * 0.3;
              g.strokeStyle = rgba(five && t > 4.6 ? RB[p.c] : S.pal.main, 0.45 * va * (1 - p.r * 0.5)); g.lineWidth = 1.4; g.beginPath(); g.moveTo(x2, y2); g.lineTo(x, y); g.stroke(); }
            g.restore(); }
          // the circles: one burnt in by each strike, turning; dark in the ★5's black, re-lit in rainbow
          hits.forEach((h, i) => { const k = eo(seg(t, h, h + 0.5)); if (k <= 0) return;
            const re = five && t >= relight[i] ? seg(t, relight[i], relight[i] + 0.3) : 0, a = Math.max((1 - bk), re) * (0.75 + 0.5 * kick(t)) * (t > d - 0.8 ? 1 - seg(t, d - 0.8, d) : 1);
            const spin = (i % 2 ? -1 : 1) * (t * (0.18 + 0.05 * i) + (t > tf ? 0 : 0.6 * seg(t, tf - 1, tf)));
            circle(g, S.cx, G, R(S, i), 0.3, i, spin, colAt(S, t, i), a, k); });
          // the card's light behind it once it's alive, and a standing circle at its back
          if (t >= tf) { const a = 1 - seg(t, d - 0.9, d), cs = five ? RB : [S.pal.main, S.pal.hi];
            D.rays(g, S.cx, S.cy, five ? 32 : 22, Math.max(S.W, S.H) * 0.7, 0.028, t * 0.12, cs, (five ? 0.6 : 0.45) * a * (three ? 0.6 : 1));
            circle(g, S.cx, S.cy, S.ch * 0.74, 1, three ? 0 : 3, -t * 0.25, five ? RB[Math.floor(t * 4) % 6] : S.pal.main, 0.8 * a, eo(seg(t, tf, tf + 0.7)));
            for (let j = 0; j < (five ? 3 : 1); j++) { const k = seg(t, tf + j * 0.14, tf + 1.2 + j * 0.25); D.ring(g, S.cx, S.cy, eo(k) * Math.max(S.W, S.H) * (five ? 0.9 : 0.6), 6 - j * 2, five ? RB[j * 2] : S.pal.hi, 1 - k); } }
          // ★5: a rainbow gathering behind the dark card
          if (bk > 0) { const k = seg(t, 4.6, 7.4), c = RB[Math.floor(t * 6) % 6]; D.orb(g, S.cx, S.cy, S.ch * (0.4 + 0.7 * k), c, bk * (0.2 + 0.45 * k)); }
          // the bolts land behind the card, on the circle's heart
          for (const k in S.mem.b) { const s = Number(k), o = S.mem.b[k], a = (1 - seg(t, s, s + 0.32)) * (Math.random() < 0.25 ? 0.45 : 1);
            if (t >= s && a > 0) { drawBolt(g, o.b, o.rb ? RB[Math.floor(t * 20) % 6] : S.pal.main, a); D.orb(g, S.cx, G, S.ch * 0.5, o.rb ? RB[0] : S.pal.hi, 0.7 * a); } }
          // rain
          if (t < d - 0.4) for (let j = 0; j < (three ? 2 : 4); j++) S.parts.add({x: rnd(-0.1, 1.15) * S.W, y: rnd(-30, S.H * 0.3), vx: -140, vy: rnd(1000, 1400), life: 1.1, size: 1, col: "#8fa6cc", kind: "drop", len: 0.025, alpha: 0.32, fin: 0.05, layer: "b"});
        },
        front(S, g, t) {
          const cw = S.cw, ch = S.ch, x0 = S.cx - cw / 2, y0 = S.cy - ch / 2, col = t > 4.1 && five ? RB[Math.floor(t * 5) % 6] : S.pal.main;
          // the first strike draws the card's outline; it stays lit till the card is alive
          const oa = (1 - seg(t, tf, tf + 0.5)) * (0.55 + 0.45 * kick(t));
          D.line(g, [[S.cx, y0 + ch], [x0, y0 + ch], [x0, y0], [S.cx, y0]], eo(seg(t, hits[0], hits[0] + 0.45)), col, 2, oa);
          D.line(g, [[S.cx, y0 + ch], [x0 + cw, y0 + ch], [x0 + cw, y0], [S.cx, y0]], eo(seg(t, hits[0], hits[0] + 0.45)), col, 2, oa);
          // the edge where it's being built: a line of light with sparks
          for (let j = 1; j < n; j++) { const h = hits[j], k = seg(t, h, h + 0.35); if (k > 0 && k < 1) { const y = y0 + ch * (1 - built(t));
            D.line(g, [[x0 - 8, y], [x0 + cw + 8, y]], 1, S.pal.hi, 2.4, 1 - k * 0.5);
            if (Math.random() < 0.8) S.parts.add({x: rnd(x0, x0 + cw), y: y, vx: rnd(-60, 60), vy: rnd(-160, -40), ay: 200, life: 0.5, size: 1.6, col: S.pal.hi, kind: "glow", layer: "f"}); } }
          // arcs of power between the circles and the card while it waits
          const charge = three ? 0 : five ? Math.max(seg(t, 3.4, 3.6) * (1 - seg(t, 4, 4.1)), relight.some((s) => t >= s) && t < 7.6 ? 1 : 0) : seg(t, 3.5, 3.7) * (t < tf ? 1 : 0);
          if (charge > 0 && Math.random() < 0.35) { const a = rnd(0, TAU), r = R(S, Math.floor(rnd(0, n))), px = S.cx + Math.cos(a) * r, py = gy(S) + Math.sin(a) * r * 0.3, qx = S.cx + (px < S.cx ? -1 : 1) * cw / 2, qy = rnd(y0 + ch * 0.2, y0 + ch);
            S.mem.arcs.push({t: t, b: bolt(px, py, qx, qy, 14), c: five && t > 4.6 ? pick(RB) : S.pal.main}); }
          for (const o of S.mem.arcs) { const a = 1 - seg(t, o.t, o.t + 0.14); if (a > 0) D.line(g, o.b.main, 1, o.c, 1.4, a); }
          if (S.mem.arcs.length > 40) S.mem.arcs = S.mem.arcs.filter((o) => t - o.t < 0.2);
          // ★4: three bolts power it on
          if (S.mem.tri) { const a = 1 - seg(t, tf, tf + 0.4); S.mem.tri.forEach((b) => drawBolt(g, b, S.pal.main, a, 3.4)); }
          // ★5: the rainbow bolt
          if (S.mem.rbb) { const a = 1 - seg(t, 7.4, 7.95); RB.forEach((c, i) => D.line(g, S.mem.rbb.main.map((p) => [p[0] + (i - 2.5) * 3.2, p[1]]), 1, c, 2.6, a)); }
          // the flashes
          D.flash(g, S.W, S.H, 0.22 * kick(t), S.pal.hi);
          D.flash(g, S.W, S.H, (three ? 0.45 : five ? 1 : 0.75) * (1 - seg(t, tf, tf + 0.8)) * (t >= tf), "#ffffff");
        },
        title: {cls: () => "sm", text: (S) => S.pal.name, sub: (S) => "★".repeat(S.pal.lv), a: (S, t) => seg(t, tf + 0.35, tf + 0.85), s: () => 1, ls: (S, t) => 0.02 + 0.12 * (1 - eo(seg(t, tf + 0.35, tf + 1.4))),
          col: (S) => (five ? "#ffd35a" : S.pal.main)}};
    }
  };
  return {storm: storm, PAL: PAL, LEN: LEN, K: K, chime: chime};
})();

// the engine's one sound switch: the summoning's own setting while it plays, the Packs' the rest of the time
let FX_CTX = "pk";
// @end part
// @after storm: SMFX smSnd
// @after fx: PKFX
const smSoundOn = () => SM.snd === true;
// @part storm: stSummon
PKFX.A.gate = () => (FX_CTX === "sm" ? smSoundOn() : pkSoundOn());
const smSnd = (fn) => { FX_CTX = "sm"; try { fn(); } finally { FX_CTX = "pk"; } };
// which storm: ★5 servants get the rainbow one, ★4 servants the gold one; CEs and ★3s the short one (gold for a ★4+ CE)
const stLevel = (tier, servant) => (!servant || tier === "silver" ? 3 : tier === "rainbow" ? 5 : 4);
const stSndBtn = () => `<button type="button" class="btn ghost sm sm-snd" aria-pressed="${smSoundOn()}">${smSoundOn() ? "Sound on" : "Sound off"}</button>`;

function stSummon(who) {
  return new Promise((resolve) => {
    const ov = document.getElementById("summon"); if (!ov) { resolve(); return; }
    const it = smItemOf(who), r = it.r, tier = smTierOf(it.k, r), servant = it.k !== "c", lv = stLevel(tier, servant);
    const still = RM.matches || tier === "none";
    const hss = servant ? "Heroic Spirit Summoned" : "Craft Essence";
    const letters = hss.split("").map((ch, i) => ch === " " ? `<span class="sp"> </span>` : `<span style="--i:${i}">${esc(ch)}</span>`).join("");
    const front = it.art ? `<img class="s3-art s2-art${servant ? "" : " ce"}" src="${esc(it.art)}" alt="">` : it.mark ? `<img class="s3-art s2-art mark" src="${it.mark}" alt="">` : `<span class="s2-q">?</span>`;
    const inner = `${front}<div class="s2-plate">${it.logo ? `<img src="${it.logo}" alt="">` : ""}<span>${"★".repeat(r)}</span></div>`;
    ov.innerHTML = `<div class="st-bg" aria-hidden="true"></div>
      <div class="sm-stage st-stage">
        <div class="st-slot" aria-hidden="true"><div class="s3-side face st-face s2-front">${inner}</div></div>
        <div class="sm-info" role="status" aria-live="polite"><p class="sm-hss"><span class="vh">${hss}</span><span class="sm-hss-l" aria-hidden="true">${letters}</span></p><h2>${nmHTML(it)}</h2><p class="sm-sub">${esc(it.sub || "")}${r ? " · " + "★".repeat(r) : ""}</p><button type="button" class="btn sm sm-done">Done</button></div>
      </div>
      <div class="st-ctl">${stSndBtn()}<button type="button" class="btn ghost sm sm-skip">Skip</button></div>`;
    ov.dataset.tier = tier === "rainbow" ? "gold5" : tier === "none" ? "bronze" : tier; ov.dataset.look = tier; ov.dataset.k = it.k; ov.dataset.lv = tier === "none" ? "0" : String(lv);
    ov.dataset.speed = tier === "none" ? "none" : tier === "silver" ? "brisk" : tier === "gold" ? "gold" : "full";
    ov.className = "summon st"; ov.hidden = false;
    const shell = document.querySelector(".shell"); if (shell) shell.inert = true;
    const slot = ov.querySelector(".st-slot");
    let done = false, ended = false, playing = false;
    const end = () => {
      if (ended) return; ended = true;
      ov.classList.add("now", "go", "card", "unveil", "lit", "hss", "info", "end");
      const b = ov.querySelector(".sm-done"); if (b) b.focus({preventScroll: true});
    };
    const reveal = () => { if (playing) PKFX.stop(); else end(); };
    const close = () => {
      if (done) return; done = true; if (playing) PKFX.stop(); document.removeEventListener("keydown", onKey, true);
      if (shell) shell.inert = false;
      ov.classList.add("out");
      setTimeout(() => { ov.hidden = true; ov.innerHTML = ""; ov.className = "summon"; delete ov.dataset.look; delete ov.dataset.lv; delete ov.dataset.speed; resolve(); }, 300);
    };
    const onKey = (e) => { if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); if (ended) close(); else reveal(); } };
    document.addEventListener("keydown", onKey, true);
    ov.querySelector(".sm-skip").addEventListener("click", () => { if (ended) close(); else reveal(); });
    ov.querySelector(".sm-done").addEventListener("click", close);
    ov.querySelector(".sm-snd").addEventListener("click", (e) => {
      SM.snd = !smSoundOn(); smSave(); const b = e.currentTarget; b.setAttribute("aria-pressed", SM.snd); b.textContent = SM.snd ? "Sound on" : "Sound off";
      if (SM.snd) smSnd(() => PKFX.A.unlock());
      const sw = document.querySelector("[data-sm-snd]"); if (sw) sw.checked = SM.snd;
    });
    ov.addEventListener("click", (e) => { if (ended && (e.target === ov || e.target.classList.contains("st-bg"))) close(); });
    if (still) { end(); return; }
    ov.querySelector(".sm-skip").focus({preventScroll: true});
    requestAnimationFrame(() => ov.classList.add("go"));
    const pal = Object.assign({}, SMFX.PAL[tier === "rainbow" ? 5 : tier === "gold" ? 4 : 3], {name: it.name || "", lv: r});
    playing = true; FX_CTX = "sm"; smSnd(() => PKFX.A.unlock());
    PKFX.play(SMFX.storm.seq(lv), {from: slot, back: `<div class="st-face s2-front">${inner}</div>`, face: "", pal: pal})
      .then(() => { playing = false; FX_CTX = "pk"; if (!done) end(); });
  });
};
// for the tests: how long each kind of summon takes, in seconds
window.__fgiSummon = {plan: (r, k) => { const tier = smTierOf(k || "s", r), servant = (k || "s") !== "c";
  return {tier: tier, level: tier === "none" ? 0 : stLevel(tier, servant), seconds: tier === "none" ? 0 : SMFX.LEN[stLevel(tier, servant)]}; },
  play: (it) => playSummon(Object.assign({_item: true, k: "s", r: 5, name: "", sub: "", art: "", logo: "", mark: ""}, it)), mark: (c) => CLASS_MARK[c] || "", logo: (c) => CLASS_LOGO[c] || ""};

// @end part
playSummon = (who) => stSummon(who);

// the cards dealt after a summon: each one chimes as it turns over (the deal turns them at 780 ms + 150 ms each)
let smChimeT = [];
const smChimeStop = () => { smChimeT.forEach(clearTimeout); smChimeT = []; };
const smCeremony75 = smCeremony;
smCeremony = async function (run) {
  if (smBusy) return;
  smChimeStop();
  await smCeremony75(run);
  if (!smSoundOn() || RM.matches || SM.batch !== smDealBatch) return;
  await withPart("storm");
  const L = (SM.last || []).slice(0, 40), el = performance.now() - smDealT;
  L.forEach((x, i) => { const at = 780 + i * 150 + 80 - el; if (at > 0) smChimeT.push(setTimeout(() => smSnd(() => SMFX.chime(x.k === "s" ? x.r : Math.min(x.r, 4))), at)); });
};
document.addEventListener("click", (e) => { if (e.target.closest && e.target.closest('[data-action="sm-reveal"]')) smChimeStop(); });
// the Summoning page's sound switch, next to the animation's
const smSetupHTML75 = smSetupHTML;
smSetupHTML = function () {
  return smSetupHTML75().replace(`<p class="sms-note">`, `<label class="sms-anim"><input type="checkbox" data-sm-snd${smSoundOn() ? " checked" : ""}> Play sounds (the storm, and a chime for each card)</label><p class="sms-note">`);
};
document.addEventListener("change", (e) => {
  const t = e.target; if (!t || !t.dataset || t.dataset.smSnd == null) return;
  SM.snd = !!t.checked; smSave(); if (SM.snd) withPart("storm", () => smSnd(() => PKFX.A.unlock()));
});
