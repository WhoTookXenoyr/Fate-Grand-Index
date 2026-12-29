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

/* ---- which place has which weather. Told by eye from the pictures of the 600 places the story uses most; a place that isn't
   here has none. ---- */
const AIR = {
  snow: "60601 60700 55600 54202 55400 54800 61400 54900 54200 60703 60800 56500", blizzard: "54100 54107 54105 54802 54400 54403", glitter: "60900 61000 53800 126500 210500 174200 61900 93000 61100 174701 93008 93006 93003 192100",
  ember: "75007 28400 10710 10720 10700 103200 174500 120702 118601 91803 210501 29121 170302 75402 175002 174502 175000 118501 93901 174900 28420 55401 154501", camp: "20802 120700 11800 168801 21410 21400 210701 169001 20116 107804 154401 21002 21401 21413 117402 61800",
  ash: "20523 20520 150500 36100 20733 74903 29802 122604 46702 102002 169502 189602 169506", wisp: "213500 10909 191500 221630 221610 213600 33810 32400", rain: "85901 173501",
  leaf: "118600", petal: "42400 92000 74900 74901 228400 122000", sand: "28801 173901", dust: "20700 20720 20721 11110 11210 28800 34600 173900 223810 223900 46700 170503 156200 30300 21600",
  mote: "20800 20803 169100 107801 34700 30400 20820 173700 117200 151800 43101 173600 189601", firefly: "20805 20302 169101 107803 107802 50402 112402 213300 37311", fog: "10916 10906 10915 122500 168800 170101", haze: "169200 28700 131400 28600 117100 33900 170200 175600 154800 169300",
};
const WEATHER = new Map(Object.entries(AIR).flatMap(([k, l]) => l.split(" ").map((id) => [id, k])));
/* one kind of weather at a moment. near: the layer in front of everybody, with fewer, bigger and faster pieces */
const drift = (i, r, t, vx, vy, m) => [frac(r(i) + t * vx * (.6 + r(i + 900) * .8) / (W + m)) * (W + m) - (W + m) / 2, frac(r(i + 300) + t * vy * (.6 + r(i + 600) * .8) / (H + m)) * (H + m) - (H + m) / 2];
const many = (n, near, f) => { for (let i = 0; i < Math.round(n * (near ? .36 : 1)); i++) f(i); };
const flake = (g, x, y, a, w, h, c, al) => { g.save(); g.globalAlpha = al; g.translate(x, y); g.rotate(a); g.fillStyle = css(c, 1); g.beginPath(); g.ellipse(0, 0, w, h, 0, 0, TAU); g.fill(); g.restore(); };
const SKY = {
  snow: (g, t, r, z, near) => many(240, near, (i) => { const [x, y] = drift(i, r, t, 26, 62 * z, 60); dot(g, x + Math.sin(t * .9 + i) * 16, y, (3.4 + r(i + 50) * r(i + 51) * 9) * z, WHITE, .62 + r(i + 70) * .38); }),
  blizzard: (g, t, r, z, near) => { many(200, near, (i) => { const [x, y] = drift(i, r, t, 760 * z, 210 * z, 200); g.fillStyle = css(WHITE, .45 + r(i + 70) * .4); sliver(g, x, y, x - 46 * z, y - 13 * z, 2.2 * z, 0); }); if (!near) many(9, 0, (i) => { const [x, y] = drift(i, r, t, 420, 20, 700); puff(g, x, y, 330, [236, 242, 250], .1, i, 130); }); },
  glitter: (g, t, r, z, near) => many(80, near, (i) => { const [x, y] = drift(i, r, t, 7, 13 * z, 40), a = Math.pow(Math.max(0, Math.sin(t * (.8 + r(i + 40)) + i * 2.4)), 5); if (a < .02) return; dot(g, x, y, 9 * z, INK.ice, .7 * a); g.fillStyle = css(WHITE, a); sliver(g, x - 10 * z, y, x + 10 * z, y, 1.3, 0); sliver(g, x, y - 10 * z, x, y + 10 * z, 1.3, 0); }),
  ember: (g, t, r, z, near) => many(120, near, (i) => { const [x, y] = drift(i, r, t, 24, -74 * z, 60), a = .45 + .55 * Math.sin(t * (3 + r(i + 40) * 5) + i), s = (1.8 + r(i + 50) * r(i + 51) * 3.4) * z; dot(g, x + Math.sin(t * 1.3 + i) * 26, y, s * 4.5, HOT, .7 * a); dot(g, x + Math.sin(t * 1.3 + i) * 26, y, s * 1.6, [255, 236, 190], a); }),
  // light falling in through the leaves, slowly coming and going
  beams: (g, t, r, c) => { for (let i = 0; i < 7; i++) { const x = -620 + i * 200 + r(i) * 120, w = 34 + r(i + 9) * 70, a = .17 * (.55 + .45 * Math.sin(t * (.25 + r(i + 20) * .3) + i * 2)), q = g.createLinearGradient(x, -330, x - 150, 260); q.addColorStop(0, css(c, a)); q.addColorStop(1, css(c, 0)); g.fillStyle = q; g.beginPath(); g.moveTo(x, -330); g.lineTo(x + w, -330); g.lineTo(x + w * 1.7 - 190, 300); g.lineTo(x - w * .7 - 190, 300); g.fill(); } },
  camp: (g, t, r, z, near) => { if (!near) SKY.ember(g, t, r, .8, true); },
  ash: (g, t, r, z, near) => many(80, near, (i) => { const [x, y] = drift(i, r, t, 20, 24 * z, 40); flake(g, x + Math.sin(t * .7 + i) * 22, y, t * .8 + i, 3.4 * z, 1.8 * z, i % 3 ? [96, 90, 90] : [190, 184, 180], .7); }),
  wisp: (g, t, r, z, near) => many(40, near, (i) => { const [x, y] = drift(i, r, t, 4, -30 * z, 60), a = .4 + .4 * Math.sin(t * 1.6 + i); dot(g, x + Math.sin(t + i) * 24, y, 13 * z, INK.purple, a); dot(g, x + Math.sin(t + i) * 24, y, 3.4 * z, WHITE, a); }),
  rain: (g, t, r, z, near) => { g.strokeStyle = css([200, 215, 235], near ? .42 : .3); g.lineWidth = 1.3 * z; g.beginPath(); many(210, near, (i) => { const [x, y] = drift(i, r, t, -190 * z, 1350 * z, 90); g.moveTo(x, y); g.lineTo(x + 6 * z, y - 42 * z); }); g.stroke(); },
  leaf: (g, t, r, z, near) => { if (near) SKY.beams(g, t, r, [255, 226, 160]); many(64, near, (i) => { const [x, y] = drift(i, r, t, 44, 46 * z, 60); flake(g, x + Math.sin(t * 1.1 + i) * 34, y, t * (1 + r(i)) + i, 8.5 * z, (1.8 + 2.6 * Math.abs(Math.sin(t * 2 + i))) * z, [[214, 110, 40], [236, 168, 60], [178, 60, 34]][i % 3], .85); }); },
  petal: (g, t, r, z, near) => many(64, near, (i) => { const [x, y] = drift(i, r, t, 50, 34 * z, 60); flake(g, x + Math.sin(t * 1.2 + i) * 30, y, t * (1 + r(i)) + i, 6.4 * z, (1.6 + 2.2 * Math.abs(Math.sin(t * 2.2 + i))) * z, i % 3 ? [255, 196, 216] : [255, 230, 238], .85); }),
  sand: (g, t, r, z, near) => { many(14, near, (i) => { const [x, y] = drift(i, r, t, 330 * z, 0, 800); puff(g, x, y, 360, [224, 184, 124], .26, i, 120); }); SKY.dust(g, t * 3, r, z, near); },
  dust: (g, t, r, z, near) => many(80, near, (i) => { const [x, y] = drift(i, r, t, 74 * z, -4, 60); dot(g, x, y + Math.sin(t + i) * 10, (3 + r(i + 50) * 3.4) * z, [246, 222, 178], .7); }),
  mote: (g, t, r, z, near) => { if (near) SKY.beams(g, t, r, [246, 255, 206]); many(90, near, (i) => { const [x, y] = drift(i, r, t, 9, -8 * z, 40), a = .42 + .42 * Math.sin(t * .9 + i * 1.7); if (a > 0) dot(g, x + Math.sin(t * .5 + i) * 18, y, (4 + r(i + 50) * 5) * z, [246, 255, 196], a); }); },
  firefly: (g, t, r, z, near) => many(30, near, (i) => { const x = (r(i) - .5) * W + Math.sin(t * .37 + i * 2) * 90, y = (r(i + 30) - .3) * H * .8 + Math.cos(t * .29 + i) * 50, a = Math.pow(Math.max(0, Math.sin(t * 1.1 + i * 2.1)), 2); dot(g, x, y, 14 * z, INK.lime, .7 * a); dot(g, x, y, 3.4 * z, [255, 255, 220], a); }),
  fog: (g, t, r, z, near) => many(13, near, (i) => { const [x, y] = drift(i, r, t, 24 * z, 0, 900); puff(g, x, y * .8 + (near ? 200 : 60), 420, [214, 218, 226], near ? .3 : .3, i, 150); }),
  haze: (g, t, r, z, near) => { if (!near) SKY.fog(g, t, r, .7, true); },
};
const FIRE = {ember: .5, camp: .3}; // places where a fire lights everybody, and how much
// the color of the light in places where the picture alone tells it wrong
const TONE = {ember: [255, 200, 164], camp: [255, 204, 164], firefly: [146, 166, 220], glitter: [206, 234, 255], rain: [160, 178, 210], leaf: [255, 228, 196], sand: [255, 218, 170], wisp: [200, 176, 255]};

/* ---- the light of a place, read from its background: which color it is, which side it comes from, how dark it is, how much it
   does (much, 0 to 1: all of it by a fire or in the dark, where one lamp decides what you see, and little in broad daylight; Noyr's
   pick), and what's behind the people standing there (back, a color in OKLab) ---- */
const oklab = (r, g, b) => {
  const [x, y, z] = [r, g, b].map((v) => (v /= 255) <= .04045 ? v / 12.92 : Math.pow((v + .055) / 1.055, 2.4)), l = Math.cbrt(.4122 * x + .5363 * y + .0515 * z), m = Math.cbrt(.2119 * x + .6807 * y + .1074 * z), s = Math.cbrt(.0883 * x + .2817 * y + .63 * z);
  return [.2105 * l + .7936 * m - .0041 * s, 1.978 * l - 2.4286 * m + .4506 * s, .0259 * l + .7828 * m - .8087 * s];
};
const LIGHTS = new Map(), mixed = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k);
function lightOf(id, im) {
  if (LIGHTS.has(id)) return LIGHTS.get(id); const w = 48, h = 22, c = document.createElement("canvas"); c.width = w; c.height = h; const g = c.getContext("2d", {willReadFrequently: true}); g.drawImage(im, 0, 0, w, h); const d = g.getImageData(0, 0, w, h).data, P = [];
  for (let i = 0; i < w * h; i++) { const r = d[i * 4], q = d[i * 4 + 1], b = d[i * 4 + 2]; P.push([r, q, b, (r * .3 + q * .55 + b * .15) / 255, (i % w + .5) / w * 2 - 1, (Math.floor(i / w) + .5) / h * 2 - 1]); }
  const mean = (l) => [0, 1, 2, 3, 4, 5].map((k) => l.reduce((s, p) => s + p[k], 0) / l.length), all = mean(P), top = mean([...P].sort((a, b) => b[3] - a[3]).slice(0, Math.round(w * h * .1))), full = (l) => { const m = Math.max(l[0], l[1], l[2], 1); return [l[0], l[1], l[2]].map((v) => v / m * 255); };
  const kind = WEATHER.get(id) || "", fire = FIRE[kind], own = TONE[kind], dark = lim(1 - all[3] * 2.1), x = Math.max(-1, Math.min(1, top[4] * 2.2)), side = Math.abs(x) < .12 ? (id % 2 ? .35 : -.35) : x, up = fire ? .7 : Math.max(-1, Math.min(.3, top[5] * 1.4 - .25)), l = Math.hypot(side, up) || 1;
  const green = all[1] > all[0] && all[1] > all[2] * .92; // green light looks ill on a face, so its color stays faint, in the dark too
  const much = fire ? 1 : lim((.44 - all[3]) / .16), k = (soft, hard) => soft + (hard - soft) * much;
  const tone = own ? mixed(WHITE, own, k(.6, 1)).map((v) => v * (1 - dark * k(.12, .24))) : mixed(WHITE, full(all), green ? .124 + dark * .05 : k(.2, .42) + dark * k(.08, .16)).map((v) => v * (1 - dark * k(.16, .32))), mid = P.filter((p) => Math.abs(p[4]) < .6 && p[5] > -.85 && p[5] < .4).map((p) => oklab(p[0], p[1], p[2])), back = [0, 1, 2].map((j) => mid.reduce((n, q) => n + q[j], 0) / mid.length);
  const light = {much: much, far: k(.18, .34), edge: k(.42, .72), back: back, tone: tone, rim: mixed(full(top), fire ? HOT : WHITE, fire ? .55 : .2), dx: side / l, dy: up / l, hard: all[3] > .96 || all[3] < .02 ? 0 : lim(.45 + (top[3] - all[3]) * 1.3)};
  LIGHTS.set(id, light); return light;
}
/* how much of that light somebody can take before they disappear in what's behind them: 1 is all of it. Their head and shoulders have
   to stay CLEAR away from the background (the mean distance of their colors, where color counts double), or nearly as far as they are
   without any light if that's less already (Mash in her black armor, in a cave) */
const CLEAR = .27;
function bears(src, L) {
  const c = document.createElement("canvas"), w = c.width = 32, h = c.height = 15; let d; const g = c.getContext("2d", {willReadFrequently: true}); g.drawImage(src, 0, 0, src.width, Math.min(src.height, 768) * .6, 0, 0, w, h);
  try { d = g.getImageData(0, 0, w, h).data; } catch (e) { return 1; } const px = []; for (let i = 0; i < d.length; i += 4) if (d[i + 3] > 200) px.push([d[i], d[i + 1], d[i + 2]]); if (!px.length) return 1;
  const apart = (k) => { const t = mixed(WHITE, L.tone.map((v) => v * (1 - .1 * L.hard)), k).map((v) => v / 255); return px.reduce((n, p) => { const q = oklab(p[0] * t[0], p[1] * t[1], p[2] * t[2]); return n + Math.hypot(q[0] - L.back[0], 2 * (q[1] - L.back[1]), 2 * (q[2] - L.back[2])); }, 0) / px.length; };
  const need = Math.min(CLEAR, apart(0) * .88); let k = 1; while (k > 0 && apart(k) < need) k -= .1; return Math.max(0, k);
}
/* a figure in that light: "shade" darkens and tints it, more on the far side; "rim" is the bright edge on the near side */
function dress(src, L) {
  const all = bears(src, L), tone = mixed(WHITE, L.tone, all), far = L.far * L.hard * (.4 + .6 * all);
  const w = src.width, h = src.height, layer = (cls) => { const c = document.createElement("canvas"); c.width = w; c.height = h; c.className = cls; const g = c.getContext("2d"); g.drawImage(src, 0, 0); return [c, g]; }, cx = w / 2, cy = Math.min(h, 768) * .52, R = 330;
  const [shade, s] = layer("e-lit shade"), k = s.createLinearGradient(cx + L.dx * R, cy + L.dy * R, cx - L.dx * R, cy - L.dy * R); k.addColorStop(0, css(mixed(tone, WHITE, .6).map(Math.round), 1)); k.addColorStop(.42, css(tone.map(Math.round), 1)); k.addColorStop(1, css(tone.map((v) => Math.round(v * (1 - far))), 1)); s.globalCompositeOperation = "source-in"; s.fillStyle = k; s.fillRect(0, 0, w, h);
  // the edge: what sticks out when the figure is moved away from the light, first wide and soft, then narrow and bright
  const [rim, r] = layer("e-lit rim"), one = document.createElement("canvas"); one.width = w; one.height = h; const o = one.getContext("2d"); r.clearRect(0, 0, w, h);
  for (const [n, a] of [[15, .2], [10, .26], [5.5, .5], [2.6, .6]]) { o.globalCompositeOperation = "source-over"; o.clearRect(0, 0, w, h); o.drawImage(src, 0, 0); o.globalCompositeOperation = "destination-out"; o.drawImage(src, -L.dx * n, -L.dy * n); r.globalAlpha = a; r.drawImage(one, 0, 0); }
  r.globalAlpha = 1; r.globalCompositeOperation = "source-in"; r.fillStyle = css(L.rim.map(Math.round), 1); r.fillRect(0, 0, w, h); rim.style.opacity = (L.edge + .22 * (1 - all)).toFixed(2); rim.dataset.all = all.toFixed(1); // the less light, the brighter the edge
  return [shade, rim];
}

/* S: {cam, world, moved: what a knock moves, before: the layer our leftovers go in front of, place(): the background we're looking at} */
function make(S) {
  const el = (tag, cls, up, next) => { const e = document.createElement(tag); e.className = cls; if (tag === "canvas") { const soft = /air/.test(cls); e.width = soft ? 672 : 1008; e.height = soft ? 314 : 471; } e.hidden = true; up.insertBefore(e, next || null); return e; };
  const dusk = el("div", "e-dusk", S.cam), far = el("canvas", "e-air far", S.cam), near = el("canvas", "e-air near", S.cam), shine = el("div", "e-shine", S.cam), soot = el("canvas", "e-rest", S.world, S.before), rest = el("canvas", "e-rest lit", S.world, S.before);
  const R = rest.getContext("2d"), D = soot.getContext("2d"), G = [far.getContext("2d"), near.getContext("2d")], bits = [], scars = [], marks = [], seed = rand(7);
  let raf = 0, dead = false, last = 0, lamp = null, dark = [], glow = [0, WHITE, 0, 0], air = "", amount = 0, aired = 0, looked = 0, dirty = false, tint = "", n = 0;
  const q = () => seed(++n), wake = () => { if (!raf && !dead) raf = requestAnimationFrame(tick); };

  /* leftovers: x and y from the middle of the stage; the ground is near its bottom */
  const add = (b) => { if (bits.length < 460) bits.push({t: 0, r: q(), ...b}); };
  function scatter(kind, x, y, c, pow, dir, along) {
    const sprays = (k, f) => { for (let i = 0; i < k * pow; i++) f(i); }, spot = () => along == null ? [x, y] : ((d) => [x + Math.cos(along) * d, y + Math.sin(along) * d])((q() - .5) * 1050);
    if (kind === "spark" || kind === "cut") sprays(kind === "cut" ? 84 : 60, () => { const a = dir == null ? q() * TAU : dir + (q() - .5) * 1.7, v = 140 + q() * q() * 1150, [X, Y] = spot(); add({k: "spark", x: X, y: Y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 90, g: 780, d: 1.5, life: .6 + q() * 1.3, s: 2 + q() * 2.8, c: c}); });
    if (kind === "fire") {
      sprays(150, () => { const a = q() * TAU, v = 40 + q() * 980, o = 30 + q() * 190; add({k: "ember", x: x + Math.cos(a) * o, y: y + Math.sin(a) * o * .7, vx: Math.cos(a) * v, vy: Math.sin(a) * v * .8 - 130, g: 46, d: 1.7, life: 1.8 + q() * 3.2, s: 2.2 + q() * 3.4, c: c}); });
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
    const a = dir == null ? (q() - .5) * .9 + (q() < .5 ? 0 : Math.PI) : dir, L = 34 * pow, x = Math.cos(a) * L, y = Math.sin(a) * L * .8, z = 1 + L / 560, f = (k, s) => `translate(${(x * k).toFixed(2)}px,${(y * k).toFixed(2)}px) scale(${1 + (z - 1) * s})`;
    S.moved.forEach((e) => e.animate([{transform: f(0, 0)}, {transform: f(1, 1), offset: .09, easing: "ease-out"}, {transform: f(-.42, .8), offset: .34}, {transform: f(.2, .45), offset: .58}, {transform: f(-.07, .2), offset: .8}, {transform: f(0, 0)}], {duration: 340 + 260 * pow, composite: "add"}));
  }

  /* an effect lands: h from look().hits, at a point on the stage. Says how long (ms) the picture should stand still. */
  function hit(h, x, y, c, size) {
    const pow = h.p * size, dir = h.a == null ? null : h.a * Math.PI / 180, X = x + (h.x || 0) * size, Y = y + (h.y || 0) * size, col = h.c || (h.k === "fire" && c === INK.white ? HOT : c); if (!lamp || lamp.v * Math.exp(-lamp.t / lamp.d) < pow) lamp = {t: 0, v: pow, d: h.d || .16, x: X, y: Y, c: col, fire: h.k === "fire"};
    if (h.k) scatter(h.k, X, Y, col, pow, h.k === "cut" ? dir + Math.PI / 2 : dir, h.k === "cut" ? dir : null);
    if (h.cut) scars.push({t: -.12, life: .9 + .5 * pow, a: dir, l: 860 * (h.cut === true ? 1 : h.cut), x: X, y: Y, c: c});
    if (pow >= .5 && h.ring !== 0) marks.push({t: 0, x: X, y: h.k === "dust" ? 290 : Y, p: pow, c: h.k === "fire" || h.k === "dust" ? [255, 226, 190] : c, flat: h.k === "dust"});
    if (pow > .2) { knock(pow, dir); rims((e) => e.animate([{opacity: .95, filter: "brightness(1.4)"}, {}], {duration: 200 + 300 * pow, easing: "ease-in"})); } wake(); return pow < .3 ? 0 : Math.round(30 + 90 * pow);
  }
  /* what stage.js knows at this moment: how much darker it gets before a blow (0 to 1), and the light of what goes on burning */
  function mood(before, v, c, x, y) { dark = before; if (v > 0 || glow[0] > 0 || before > 0) { glow = [v, c, x, y]; wake(); } }

  /* everybody gets the light of the place they stand in; asked again whenever somebody changes, and a few times a second */
  let spot = "", L = null, seen = 0;
  function watch() {
    if (dead) return; const id = S.place(); if (id !== spot) { spot = id; L = null; const n = ++seen; if (/^\d+$/.test(id)) S.picture(id).then((im) => { if (dead || n !== seen || !im) return; try { L = lightOf(id, im); } catch (e) { L = null; } watch(); }); }
    for (const f of S.figures()) {
      if (!f.el || f.kind !== "chara" || f.prop) continue; const src = [...f.el.querySelectorAll(".pt")].at(-1), on = f.el.querySelectorAll(".e-lit"), key = L && L.hard && src && !f.ink && !f.com ? [spot, f.id, src.width, src.height].join() : ""; if (!on.length && !key) continue;
      if (on.length && on[0].dataset.k === key) { if (f.el.lastChild !== on[1]) f.el.append(...on); continue; } on.forEach((e) => e.remove()); if (key) { const two = dress(src, L); two.forEach((e) => { e.dataset.k = key; }); f.el.append(...two); }
    }
  }
  const watcher = setInterval(watch, 160), rims = (f) => S.cam.querySelectorAll(".rim").forEach(f); watch();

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
    if (now - looked > 200) { looked = now; const p = S.place(), k = WEATHER.get(p) || ""; if (k !== air) { if (amount <= .02 || !air) { air = k; amount = 0; } else amount = Math.min(amount, .6); } tint = k; }
    amount = lim(amount + (tint === air && air ? dt / 1.2 : -dt / .35)); if (air && now - aired > 30) { aired = now; G.forEach((g, i) => { clear(g); if (amount > 0) SKY[air](g, t, rand(i ? 23 : 5), i ? 1.7 : 1, i === 1); }); far.style.opacity = amount; near.style.opacity = amount * .8; far.hidden = near.hidden = !amount; if (!amount) air = ""; }
    if (light(t) || air || tint || dirty) wake(); else last = 0;
  }
  function wipe() { bits.length = scars.length = marks.length = 0; lamp = null; glow = [0, WHITE, 0, 0]; dark = 0; dirty = true; S.moved.forEach((e) => e.getAnimations().forEach((a) => a.cancel())); wake(); }
  return {hit: hit, mood: mood, wake: wake, wipe: wipe, look: () => ({bits: bits.length, scars: scars.length, air: air, light: +shine.style.opacity || 0, dusk: +dusk.style.opacity || 0}), watch: watch, close: () => { wipe(); dead = true; clearInterval(watcher); S.world.querySelectorAll(".e-lit").forEach((e) => e.remove()); cancelAnimationFrame(raf); [dusk, far, near, shine, soot, rest].forEach((e) => e.remove()); }};
}
window.FGL_MORE = {make: make, weather: WEATHER, bears: bears};
})();
