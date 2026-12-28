/* Fate/Grand Librorum: "Enhanced" effects, our own extras on top of the ones the game has (Settings, "Effects").
   Off, this file does nothing at all, and the story plays like the game. On, it adds four things:
     light       a blow lights up the figures and the place around it, and the place gets darker just before
     weight      the picture stands still for a moment on impact, then the camera is knocked the way the blow went
     leftovers   embers, sparks, dust, chips and glowing cuts that stay behind and drift down
     weather     snow, sparks, leaves or mist in the places that show them, behind and in front of everybody
   effects.js says when an effect lands and how hard (look().hits, look().glow). stage.js tells us, and we do the rest.
   With less motion, or with shaking and flashes turned off, stage.js never calls us. */
(() => {
"use strict";
const {dot, puff, sliver, css, rand, frac, lim, INK, H, W} = window.FGL_FX.tools, TAU = Math.PI * 2, HOT = [255, 138, 44], WHITE = [255, 255, 255];

/* ---- which place has which weather. Told from the pictures of the 300 places the story uses most; a place that isn't
   here has none. ---- */
const AIR = {
  snow: "60601 60700 55600 54202 55400 54800 61400 54900", blizzard: "54100 54107 54105", glitter: "60900 61000 53800 126500 210500 174200 61900 93000",
  ember: "75007 28400 10710 10720 10700 103200 174500 120702 118601 91803 210501 29121 170302 75402", camp: "20802 120700 11800 168801 21410 21400 210701",
  ash: "20523 20520 150500 36100 20733 74903 29802 122604 46702 102002", wisp: "213500 10909 191500", rain: "85901",
  leaf: "118600", petal: "42400 92000 74900 74901", sand: "28801", dust: "20700 20720 20721 11110 11210 28800 34600 173900",
  mote: "20800 20803 169100 107801 34700 30400 20820 173700 117200 151800", firefly: "20805 20302", fog: "10916 10906 10915 122500 168800", haze: "169200 28700 131400 28600 117100",
};
const WEATHER = new Map(Object.entries(AIR).flatMap(([k, l]) => l.split(" ").map((id) => [id, k])));
/* one kind of weather at a moment. near: the layer in front of everybody, with fewer, bigger and faster pieces */
const drift = (i, r, t, vx, vy, m) => [frac(r(i) + t * vx * (.6 + r(i + 900) * .8) / (W + m)) * (W + m) - (W + m) / 2, frac(r(i + 300) + t * vy * (.6 + r(i + 600) * .8) / (H + m)) * (H + m) - (H + m) / 2];
const many = (n, near, f) => { for (let i = 0; i < Math.round(n * (near ? .36 : 1)); i++) f(i); };
const flake = (g, x, y, a, w, h, c, al) => { g.save(); g.globalAlpha = al; g.translate(x, y); g.rotate(a); g.fillStyle = css(c, 1); g.beginPath(); g.ellipse(0, 0, w, h, 0, 0, TAU); g.fill(); g.restore(); };
const SKY = {
  snow: (g, t, r, z, near) => many(170, near, (i) => { const [x, y] = drift(i, r, t, 26, 62 * z, 60); dot(g, x + Math.sin(t * .9 + i) * 16, y, (3.4 + r(i + 50) * r(i + 51) * 9) * z, WHITE, .62 + r(i + 70) * .38); }),
  blizzard: (g, t, r, z, near) => { many(200, near, (i) => { const [x, y] = drift(i, r, t, 760 * z, 210 * z, 200); g.fillStyle = css(WHITE, .45 + r(i + 70) * .4); sliver(g, x, y, x - 46 * z, y - 13 * z, 2.2 * z, 0); }); if (!near) many(9, 0, (i) => { const [x, y] = drift(i, r, t, 420, 20, 700); puff(g, x, y, 330, [236, 242, 250], .1, i, 130); }); },
  glitter: (g, t, r, z, near) => many(80, near, (i) => { const [x, y] = drift(i, r, t, 7, 13 * z, 40), a = Math.pow(Math.max(0, Math.sin(t * (.8 + r(i + 40)) + i * 2.4)), 5); if (a < .02) return; dot(g, x, y, 9 * z, INK.ice, .7 * a); g.fillStyle = css(WHITE, a); sliver(g, x - 10 * z, y, x + 10 * z, y, 1.3, 0); sliver(g, x, y - 10 * z, x, y + 10 * z, 1.3, 0); }),
  ember: (g, t, r, z, near) => many(76, near, (i) => { const [x, y] = drift(i, r, t, 24, -74 * z, 60), a = .45 + .55 * Math.sin(t * (3 + r(i + 40) * 5) + i), s = (1.8 + r(i + 50) * r(i + 51) * 3.4) * z; dot(g, x + Math.sin(t * 1.3 + i) * 26, y, s * 4.5, HOT, .7 * a); dot(g, x + Math.sin(t * 1.3 + i) * 26, y, s * 1.6, [255, 236, 190], a); }),
  camp: (g, t, r, z, near) => { if (!near) SKY.ember(g, t, r, .8, true); },
  ash: (g, t, r, z, near) => many(80, near, (i) => { const [x, y] = drift(i, r, t, 20, 24 * z, 40); flake(g, x + Math.sin(t * .7 + i) * 22, y, t * .8 + i, 3.4 * z, 1.8 * z, i % 3 ? [96, 90, 90] : [190, 184, 180], .7); }),
  wisp: (g, t, r, z, near) => many(40, near, (i) => { const [x, y] = drift(i, r, t, 4, -30 * z, 60), a = .4 + .4 * Math.sin(t * 1.6 + i); dot(g, x + Math.sin(t + i) * 24, y, 13 * z, INK.purple, a); dot(g, x + Math.sin(t + i) * 24, y, 3.4 * z, WHITE, a); }),
  rain: (g, t, r, z, near) => { g.strokeStyle = css([200, 215, 235], near ? .42 : .3); g.lineWidth = 1.3 * z; g.beginPath(); many(210, near, (i) => { const [x, y] = drift(i, r, t, -190 * z, 1350 * z, 90); g.moveTo(x, y); g.lineTo(x + 6 * z, y - 42 * z); }); g.stroke(); },
  leaf: (g, t, r, z, near) => many(46, near, (i) => { const [x, y] = drift(i, r, t, 44, 46 * z, 60); flake(g, x + Math.sin(t * 1.1 + i) * 34, y, t * (1 + r(i)) + i, 8.5 * z, (1.8 + 2.6 * Math.abs(Math.sin(t * 2 + i))) * z, [[214, 110, 40], [236, 168, 60], [178, 60, 34]][i % 3], .85); }),
  petal: (g, t, r, z, near) => many(46, near, (i) => { const [x, y] = drift(i, r, t, 50, 34 * z, 60); flake(g, x + Math.sin(t * 1.2 + i) * 30, y, t * (1 + r(i)) + i, 6.4 * z, (1.6 + 2.2 * Math.abs(Math.sin(t * 2.2 + i))) * z, i % 3 ? [255, 196, 216] : [255, 230, 238], .85); }),
  sand: (g, t, r, z, near) => { many(14, near, (i) => { const [x, y] = drift(i, r, t, 330 * z, 0, 800); puff(g, x, y, 360, [224, 184, 124], .26, i, 120); }); SKY.dust(g, t * 3, r, z, near); },
  dust: (g, t, r, z, near) => many(80, near, (i) => { const [x, y] = drift(i, r, t, 74 * z, -4, 60); dot(g, x, y + Math.sin(t + i) * 10, (3 + r(i + 50) * 3.4) * z, [246, 222, 178], .7); }),
  mote: (g, t, r, z, near) => many(64, near, (i) => { const [x, y] = drift(i, r, t, 9, -8 * z, 40), a = .42 + .42 * Math.sin(t * .9 + i * 1.7); if (a > 0) dot(g, x + Math.sin(t * .5 + i) * 18, y, (4 + r(i + 50) * 5) * z, [246, 255, 196], a); }),
  firefly: (g, t, r, z, near) => many(30, near, (i) => { const x = (r(i) - .5) * W + Math.sin(t * .37 + i * 2) * 90, y = (r(i + 30) - .3) * H * .8 + Math.cos(t * .29 + i) * 50, a = Math.pow(Math.max(0, Math.sin(t * 1.1 + i * 2.1)), 2); dot(g, x, y, 14 * z, INK.lime, .7 * a); dot(g, x, y, 3.4 * z, [255, 255, 220], a); }),
  fog: (g, t, r, z, near) => many(13, near, (i) => { const [x, y] = drift(i, r, t, 24 * z, 0, 900); puff(g, x, y * .8 + (near ? 200 : 60), 420, [214, 218, 226], near ? .2 : .26, i, 150); }),
  haze: (g, t, r, z, near) => { if (!near) SKY.fog(g, t, r, .7, true); },
};
const FIRE = {ember: .4, camp: .2}; // places where a fire lights everybody, and how much
// and the color the air has there, so that the figures stand in the place instead of in front of it
const TONE = {ember: [255, 206, 172], camp: [255, 208, 170], firefly: [150, 170, 220], snow: [226, 237, 255], blizzard: [208, 218, 236], glitter: [208, 236, 255], ash: [240, 226, 216], wisp: [204, 180, 255], rain: [166, 182, 210], leaf: [255, 230, 200], sand: [255, 220, 172], dust: [255, 242, 222], mote: [230, 252, 222], fog: [212, 217, 226], haze: [238, 246, 252]};

/* S: {cam, world, moved: what a knock moves, before: the layer our leftovers go in front of, place(): the background we're looking at} */
function make(S) {
  const el = (tag, cls, up, next) => { const e = document.createElement(tag); e.className = cls; if (tag === "canvas") { const soft = /air/.test(cls); e.width = soft ? 672 : 1008; e.height = soft ? 314 : 471; } e.hidden = true; up.insertBefore(e, next || null); return e; };
  const dusk = el("div", "e-dusk", S.cam), far = el("canvas", "e-air far", S.cam), near = el("canvas", "e-air near", S.cam), tone = el("div", "e-tone", S.cam), shine = el("div", "e-shine", S.cam), soot = el("canvas", "e-rest", S.world, S.before), rest = el("canvas", "e-rest lit", S.world, S.before);
  const R = rest.getContext("2d"), D = soot.getContext("2d"), G = [far.getContext("2d"), near.getContext("2d")], bits = [], scars = [], marks = [], seed = rand(7);
  let raf = 0, dead = false, last = 0, lamp = null, dark = [], glow = [0, WHITE, 0, 0], air = "", amount = 0, aired = 0, looked = 0, dirty = false, tint = "", n = 0;
  const q = () => seed(++n), wake = () => { if (!raf && !dead) raf = requestAnimationFrame(tick); };

  /* leftovers: x and y from the middle of the stage; the ground is near its bottom */
  const add = (b) => { if (bits.length < 340) bits.push({t: 0, r: q(), ...b}); };
  function scatter(kind, x, y, c, pow, dir, along) {
    const sprays = (k, f) => { for (let i = 0; i < k * pow; i++) f(i); }, spot = () => along == null ? [x, y] : ((d) => [x + Math.cos(along) * d, y + Math.sin(along) * d])((q() - .5) * 1050);
    if (kind === "spark" || kind === "cut") sprays(kind === "cut" ? 54 : 40, () => { const a = dir == null ? q() * TAU : dir + (q() - .5) * 1.7, v = 140 + q() * q() * 1150, [X, Y] = spot(); add({k: "spark", x: X, y: Y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 90, g: 780, d: 1.5, life: .6 + q() * 1.3, s: 2 + q() * 2.8, c: c}); });
    if (kind === "fire") {
      sprays(110, () => { const a = q() * TAU, v = 40 + q() * 980, o = 30 + q() * 190; add({k: "ember", x: x + Math.cos(a) * o, y: y + Math.sin(a) * o * .7, vx: Math.cos(a) * v, vy: Math.sin(a) * v * .8 - 130, g: 46, d: 1.7, life: 1.8 + q() * 3.2, s: 2.2 + q() * 3.4, c: c}); });
      sprays(16, () => { const a = -Math.PI * q(), v = 260 + q() * 560; add({k: "chip", x: x, y: y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, g: 1050, d: .3, life: 2.4, s: 3 + q() * 6, c: [38, 32, 32], hot: 1}); });
      sprays(9, (i) => add({k: "smoke", x: x + (q() - .5) * 560, y: y + 60 + q() * 170, vx: (q() - .5) * 40, vy: -24 - q() * 26, g: 0, d: .2, life: 3.4 + q() * 1.8, wait: 1 + q() * .5, s: 130 + q() * 110, c: [92, 88, 90], n: i}));
    }
    if (kind === "dust") {
      sprays(15, (i) => add({k: "smoke", x: x + (q() - .5) * 1150, y: 300 - q() * 90, vx: (q() - .5) * 70, vy: -8 - q() * 14, g: 0, d: .3, life: 3.4 + q() * 2, wait: .8 + q() * .6, s: 120 + q() * 110, c: [150, 144, 136], n: i}));
      sprays(26, () => { const a = -Math.PI * (.15 + .7 * q()), v = 200 + q() * 560; add({k: "chip", x: x + (q() - .5) * 500, y: 270, vx: Math.cos(a) * v, vy: Math.sin(a) * v, g: 1050, d: .2, life: 2.6, s: 2.5 + q() * 6, c: [62, 57, 53]}); });
    }
    if (kind === "light") sprays(34, () => { const a = q() * TAU, v = 30 + q() * 190; add({k: "mote", x: x + (q() - .5) * 300, y: y + (q() - .5) * 340, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 50, g: -26, d: 1.4, life: 1.3 + q() * 2, s: 2 + q() * 3, c: c}); });
  }
  function draw(b, dt) {
    if (b.wait > 0) { b.wait -= dt; return true; }
    b.t += dt; const k = b.t / b.life; if (k >= 1) return false; const slow = Math.exp(-b.d * dt); b.vx *= slow; b.vy = b.vy * slow + b.g * dt; b.x += b.vx * dt; b.y += b.vy * dt;
    if ((b.k === "spark" || b.k === "chip") && b.y > 288 && b.vy > 0) { b.y = 288; b.vy *= -.34; b.vx *= .55; if (Math.abs(b.vy) < 40) b.vy = b.g = 0; }
    const a = 1 - k * k;
    if (b.k === "spark") { const l = .022; R.fillStyle = css(b.c, .55 * a); sliver(R, b.x, b.y, b.x - b.vx * l * 1.5, b.y - b.vy * l * 1.5, b.s * 2, 0); R.fillStyle = css(WHITE, a); sliver(R, b.x, b.y, b.x - b.vx * l, b.y - b.vy * l, b.s, 0); if (Math.hypot(b.vx, b.vy) < 60) dot(R, b.x, b.y, b.s * 3, b.c, a); }
    else if (b.k === "ember") { const f = a * (.62 + .38 * Math.sin(b.t * 13 + b.r * 40)), x = b.x + Math.sin(b.t * 2.2 + b.r * 9) * 15 * Math.min(1, b.t), hot = b.c.map((v, i) => v + ([255, 236, 190][i] - v) * (1 - k)); dot(R, x, b.y, b.s * 5, b.c, .62 * f); dot(R, x, b.y, b.s * 1.7, hot, f); }
    else if (b.k === "mote") { dot(R, b.x + Math.sin(b.t * 2 + b.r * 9) * 9, b.y, b.s * 4, b.c, .6 * a); dot(R, b.x + Math.sin(b.t * 2 + b.r * 9) * 9, b.y, b.s * 1.5, WHITE, a); }
    else if (b.k === "smoke") puff(D, b.x, b.y, b.s * (1 + k * .7), b.c, .34 * Math.sin(Math.PI * Math.sqrt(k)), b.n, b.s * (.7 + k * .5));
    else { const z = b.s, w = b.t * (6 + b.r * 9) * (b.g ? 1 : 0); D.save(); D.translate(b.x, b.y); D.rotate(w); D.globalAlpha = Math.min(1, (1 - k) * 4); D.fillStyle = css(b.c, 1); D.beginPath(); D.moveTo(-z, -z * .4); D.lineTo(z * .3, -z * .8); D.lineTo(z, z * .2); D.lineTo(-z * .3, z * .7); D.fill(); D.restore(); if (b.hot) { dot(R, b.x, b.y, z * 2.4, HOT, .7 * (1 - lim(k * 2.4))); } }
    return true;
  }
  /* what a cut leaves in the air: a line that glows, cools down and breaks up; and the ring a heavy blow sends out */
  function scar(s, dt) { s.t += dt; const k = s.t / s.life; if (k < 0) return true; if (k >= 1) return false; const ca = Math.cos(s.a), sa = Math.sin(s.a), a = 1 - k, l = s.l * (1 - .25 * k); for (const [w, c, f] of [[13, s.c, .2], [5, s.c, .5], [1.7, WHITE, .9 * a]]) { R.fillStyle = css(c, f * a * a); sliver(R, s.x - ca * l, s.y - sa * l, s.x + ca * l, s.y + sa * l, w * (1 - k * .5), 0); } return true; }
  function mark(m, dt) { m.t += dt; const k = m.t / .5; if (k >= 1) return false; const d = 70 + (1 - Math.pow(1 - k, 3)) * 900 * m.p; for (const [w, f] of [[44, .1], [15, .2], [3, .5]]) { R.strokeStyle = css(m.c, f * (1 - k) * m.p); R.lineWidth = w * (1 - k * .6); R.beginPath(); R.ellipse(m.x, m.y, d, d * (m.flat ? .24 : .8), 0, 0, TAU); R.stroke(); } return true; }

  /* the picture is thrown the way the blow went, swings back past the middle and settles. It grows a little meanwhile, so
     that its edges stay outside. */
  function knock(pow, dir) {
    const a = dir == null ? (q() - .5) * .9 + (q() < .5 ? 0 : Math.PI) : dir, L = 24 * pow, x = Math.cos(a) * L, y = Math.sin(a) * L * .8, z = 1 + L / 560, f = (k, s) => `translate(${(x * k).toFixed(2)}px,${(y * k).toFixed(2)}px) scale(${1 + (z - 1) * s})`;
    S.moved.forEach((e) => e.animate([{transform: f(0, 0)}, {transform: f(1, 1), offset: .09, easing: "ease-out"}, {transform: f(-.42, .8), offset: .34}, {transform: f(.2, .45), offset: .58}, {transform: f(-.07, .2), offset: .8}, {transform: f(0, 0)}], {duration: 340 + 260 * pow, composite: "add"}));
  }

  /* an effect lands: h from look().hits, at a point on the stage. Says how long (ms) the picture should stand still. */
  function hit(h, x, y, c, size) {
    const pow = h.p * size, dir = h.a == null ? null : h.a * Math.PI / 180, X = x + (h.x || 0) * size, Y = y + (h.y || 0) * size, col = h.c || (h.k === "fire" && c === INK.white ? HOT : c); if (!lamp || lamp.v * Math.exp(-lamp.t / lamp.d) < pow) lamp = {t: 0, v: pow, d: h.d || .16, x: X, y: Y, c: col, fire: h.k === "fire"};
    if (h.k) scatter(h.k, X, Y, col, pow, h.k === "cut" ? dir + Math.PI / 2 : dir, h.k === "cut" ? dir : null);
    if (h.cut) scars.push({t: -.12, life: .9 + .5 * pow, a: dir, l: 860 * (h.cut === true ? 1 : h.cut), x: X, y: Y, c: c});
    if (pow >= .5 && h.ring !== 0) marks.push({t: 0, x: X, y: h.k === "dust" ? 290 : Y, p: pow, c: h.k === "fire" || h.k === "dust" ? [255, 226, 190] : c, flat: h.k === "dust"});
    if (pow > .2) knock(pow, dir); wake(); return pow < .3 ? 0 : Math.round(26 + 74 * pow);
  }
  /* what stage.js knows at this moment: how much darker it gets before a blow (0 to 1), and the light of what goes on burning */
  function mood(before, v, c, x, y) { dark = before; if (v > 0 || glow[0] > 0 || before > 0) { glow = [v, c, x, y]; wake(); } }

  let duskNow = 0, shown = "";
  function light(t) {
    let v = 0, c = WHITE, x = 0, y = 0; if (lamp) { v = lamp.v * Math.exp(-lamp.t / lamp.d) * (lamp.fire ? .86 + .14 * Math.sin(t * 31) * Math.sin(t * 17) : 1); c = lamp.c; x = lamp.x; y = lamp.y; if (v < .015) { lamp = null; v = 0; } }
    if (glow[0] > v) [v, c, x, y] = glow; const f = FIRE[air] ? FIRE[air] * amount * (.78 + .16 * Math.sin(t * 7.3) + .1 * Math.sin(t * 19.1)) : 0; if (f > v) { v = f; c = HOT; x = 0; y = 330; }
    const want = Math.max(dark || 0, lamp ? Math.min(.32, v * .4) : 0, glow[0] * .35); duskNow += (want - duskNow) * .34; if (duskNow < .004) duskNow = 0; dusk.hidden = !duskNow; dusk.style.opacity = duskNow.toFixed(3);
    const key = c.join(); if (v && key !== shown) { shown = key; const s = c.map((q1) => Math.round(q1 + (255 - q1) * .22)); shine.style.background = `radial-gradient(closest-side,rgb(${s}),rgba(${c},.62) 28%,rgba(${c},.2) 62%,rgba(${c},0))`; }
    shine.hidden = !v; shine.style.opacity = Math.min(1, v * 1.15).toFixed(3); if (v) shine.style.transform = `translate(${x}px,${y}px) scale(${.75 + v * .6})`; return v > 0 || duskNow > 0;
  }
  function clear(g) { g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.globalCompositeOperation = "source-over"; const {width: w, height: h} = g.canvas; g.clearRect(0, 0, w, h); g.setTransform(w / W, 0, 0, w / W, w / 2, h / 2); }
  function tick(now) {
    raf = 0; if (dead) return; const dt = Math.min(.05, last ? (now - last) / 1000 : .016), t = now / 1000; last = now; if (lamp) lamp.t += dt;
    if (bits.length || scars.length || marks.length || dirty) { clear(R); clear(D); R.globalCompositeOperation = "lighter"; const keep = (l, f) => { let j = 0; for (const b of l) if (f(b, dt)) l[j++] = b; l.length = j; }; keep(bits, draw); keep(scars, scar); keep(marks, mark); dirty = bits.length + scars.length + marks.length > 0; rest.hidden = soot.hidden = !dirty; }
    if (now - looked > 200) { looked = now; const p = S.place(), k = WEATHER.get(p) || ""; if (k !== air) { if (amount <= .02 || !air) { air = k; amount = 0; tone.style.background = TONE[k] ? css(TONE[k], 1) : ""; } else amount = Math.min(amount, .6); } tint = k; }
    amount = lim(amount + (tint === air && air ? dt / 1.2 : -dt / .35)); if (air && now - aired > 30) { aired = now; G.forEach((g, i) => { clear(g); if (amount > 0) SKY[air](g, t, rand(i ? 23 : 5), i ? 1.7 : 1, i === 1); }); far.style.opacity = tone.style.opacity = amount; near.style.opacity = amount * .8; far.hidden = near.hidden = tone.hidden = !amount; if (!amount) air = ""; }
    if (light(t) || air || tint || dirty) wake(); else last = 0;
  }
  function wipe() { bits.length = scars.length = marks.length = 0; lamp = null; glow = [0, WHITE, 0, 0]; dark = 0; dirty = true; S.moved.forEach((e) => e.getAnimations().forEach((a) => a.cancel())); wake(); }
  return {hit: hit, mood: mood, wake: wake, wipe: wipe, look: () => ({bits: bits.length, scars: scars.length, air: air, light: +shine.style.opacity || 0, dusk: +dusk.style.opacity || 0}), close: () => { wipe(); dead = true; cancelAnimationFrame(raf); [dusk, far, near, tone, shine, soot, rest].forEach((e) => e.remove()); }};
}
window.FGL_MORE = {make: make, weather: WEATHER};
})();
