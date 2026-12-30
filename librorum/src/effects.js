/* Fate/Grand Librorum: the story's effects.
   A script only names an effect ("effect bit_talk_x_slash01 0,-50"); the game's own animations aren't on Atlas Academy, so
   everything here is drawn by us, in code. The names tell what an effect is, its color and often its direction. How long one
   lasts comes from the scripts themselves: what they always stop by hand goes round until then, the rest plays once.
   Every drawing is a pure function of the time since it began, around its own middle point, in the stage's units: the whole
   stage is 1344 wide and 628 high, y goes down. Names that aren't known here are left out rather than guessed. */
(() => {
"use strict";
const W = 1344, H = 628, TAU = Math.PI * 2;
const lim = (x) => Math.max(0, Math.min(1, x)), out = (k) => 1 - Math.pow(1 - lim(k), 3), into = (k) => lim(k) * lim(k), hump = (k) => Math.sin(Math.PI * lim(k));
const frac = (x) => x - Math.floor(x);
// the same number for the same seed, so that a drawing can be made again for any moment
const rand = (seed) => (i) => frac(Math.sin((i + 1) * 127.1 + seed * 311.7) * 43758.5453);
const css = (c, a) => `rgba(${c[0]},${c[1]},${c[2]},${a})`;

const INK = {white: [235, 244, 255], red: [255, 52, 40], blue: [70, 150, 255], gold: [255, 196, 70], orange: [255, 132, 36], purple: [176, 84, 255], green: [96, 240, 130], pink: [255, 130, 190], teal: [80, 240, 225], black: [12, 6, 20], sand: [196, 160, 110], blood: [150, 6, 14], gray: [150, 150, 156], ice: [120, 225, 255], rose: [255, 30, 84], lime: [196, 255, 96], cyan: [40, 220, 255], magenta: [255, 36, 178], sky: [96, 110, 255]};
// (kengekiall, gram_slash and rarrow: measured; kengekiall03 and the others are a guess)
const HUE = [[/barrier02/, "rose"], [/06_b3/, "blue"], [/kengekiall01/, "lime"], [/kengekiall02/, "white"], [/kengekiall04/, "cyan"], [/gram_slash_0[1-4]/, "magenta"], [/gram_slash_05/, "cyan"], [/gram_slash_oko/, "red"], [/_(v|h|x)_slash0\d(_fs)?$/, "ice"], [/rarrow01b[re]/, "sky"], [/arrow01b[rl]|arrow_tl/, "cyan"], [/blk|black|_bk(_|$)|krm|shadow|dark/, "black"], [/violet|ppl|purple|\d+p(_|$)/, "purple"], [/gold|gld|yellow|_gl(_|$)|\d+y(_|$)|_ye$|ye$/, "gold"], [/orange|or$/, "orange"], [/pink|sakura/, "pink"], [/green|\d+g(_|$)|ele\d/, "green"], [/blue|blu(_|$)|_b\d?$|_bl(_|$)|\d+be?(_|$)/, "blue"], [/red|\d+r(_|$)|_r(_|$)|\d+re$/, "red"], [/\d+t(_|$)/, "teal"], [/white|wht|wh$|_w(_|$)|platinum/, "white"], [/sand|haboob/, "sand"]];
const hue = (n, or) => { const h = HUE.find(([r]) => r.test(n)); return h ? h[1] : or; };

/* a soft round light, made once for each color */
const blobs = new Map();
function blob(c0) {
  const c = c0.map((v) => Math.min(255, Math.round(v / 12) * 12)), key = c.join(); if (blobs.has(key)) return blobs.get(key);
  const s = document.createElement("canvas"); s.width = s.height = 128; const g = s.getContext("2d"), r = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  r.addColorStop(0, css(c, 1)); r.addColorStop(.25, css(c, .62)); r.addColorStop(.6, css(c, .16)); r.addColorStop(1, css(c, 0)); g.fillStyle = r; g.fillRect(0, 0, 128, 128); blobs.set(key, s); return s;
}
const dot = (g, x, y, r, c, a, ry) => { if (a <= .004 || r <= 0) return; g.globalAlpha = Math.min(1, a); g.drawImage(blob(c), x - r, y - (ry || r), r * 2, (ry || r) * 2); g.globalAlpha = 1; };
/* a lump of smoke, dust or fire: four ragged shapes of cloud, tinted once for each color */
let lumps = null; const puffs = new Map();
function puff(g, x, y, r, c0, a, i, ry) {
  if (a <= .004 || r <= 0) return; const Z = 144;
  if (!lumps) lumps = [0, 1, 2, 3].map((n) => {
    const q = rand(n * 7 + 3), at = (X, Y, o) => q((X & 15) * 17 + (Y & 15) * 131 + o * 977), sm = (k) => k * k * (3 - 2 * k), noise = (u, v) => { let s = 0, m = .5; for (let o = 0; o < 4; o++) { const f = 2.6 * (1 << o), X = Math.floor(u * f), Y = Math.floor(v * f), p = sm(u * f - X), w = sm(v * f - Y); s += m * ((at(X, Y, o) * (1 - p) + at(X + 1, Y, o) * p) * (1 - w) + (at(X, Y + 1, o) * (1 - p) + at(X + 1, Y + 1, o) * p) * w); m /= 2; } return s; };
    return Float32Array.from({length: Z * Z * 2}, (_, k) => { const j = k >> 1, u = (j % Z + .5) / Z, v = (Math.floor(j / Z) + .5) / Z, d = Math.hypot(u - .5, v - .5) * 2, s = noise(u, v); return k & 1 ? .55 + s * .95 - (v - .5) * .3 : lim((1 - d) * 1.9) * lim((s - .16 - d * .26) * 3.4); });
  });
  const n = i & 3, c = c0.map((v) => Math.min(255, Math.round(v / 14) * 14)), key = n + c.join(); let s = puffs.get(key);
  if (!s) { s = document.createElement("canvas"); s.width = s.height = Z; const q = s.getContext("2d"), im = q.createImageData(Z, Z), L = lumps[n]; for (let j = 0; j < Z * Z; j++) { for (let k = 0; k < 3; k++) im.data[j * 4 + k] = Math.min(255, c[k] * L[j * 2 + 1]); im.data[j * 4 + 3] = L[j * 2] * 255; } q.putImageData(im, 0, 0); puffs.set(key, s); }
  g.globalAlpha = Math.min(1, a); const h = ry || r; if (i & 4) { g.save(); g.translate(x, y); g.scale(-1, 1); g.drawImage(s, -r, -h, r * 2, h * 2); g.restore(); } else g.drawImage(s, x - r, y - h, r * 2, h * 2); g.globalAlpha = 1;
}
// a line that is thick in the middle and sharp at its ends, bent sideways by b
function sliver(g, x0, y0, x1, y1, w, b) {
  const dx = x1 - x0, dy = y1 - y0, l = Math.hypot(dx, dy) || 1, nx = -dy / l, ny = dx / l, mx = (x0 + x1) / 2 + nx * b, my = (y0 + y1) / 2 + ny * b;
  g.beginPath(); g.moveTo(x0, y0); g.quadraticCurveTo(mx + nx * w, my + ny * w, x1, y1); g.quadraticCurveTo(mx - nx * w, my - ny * w, x0, y0); g.fill();
}
function lit(g, x0, y0, x1, y1, w, b, c, a) {
  const dark = c === INK.black, rim = dark ? INK.purple : c;
  g.fillStyle = css(rim, a * .16); sliver(g, x0, y0, x1, y1, w * 5, b); g.fillStyle = css(rim, a * .3); sliver(g, x0, y0, x1, y1, w * 2.6, b); g.fillStyle = css(rim, a * .75); sliver(g, x0, y0, x1, y1, w * 1.5, b);
  if (dark) g.globalCompositeOperation = "source-over"; g.fillStyle = dark ? css(INK.black, a) : `rgba(255,255,255,${a})`; sliver(g, x0, y0, x1, y1, w * .85, b); if (dark) g.globalCompositeOperation = "lighter";
}

/* one cut: it shoots from end to end, hangs for a moment, and thins away from where it began */
function cut(g, t, o) {
  if (t < 0 || t > .5) return; const f = out(t / .1), b = into((t - .13) / .3), a = 1 - into((t - .16) / .3), ca = Math.cos(o.r), sa = Math.sin(o.r), L = o.l, at = (k) => (k * 2 - 1) * L;
  const p = at(b), q = at(f); lit(g, o.x + ca * p, o.y + sa * p, o.x + ca * q, o.y + sa * q, o.w * (1 - b * .7) * (t < .1 ? .6 + f * .4 : 1), o.b * (f - b), o.c, a);
  if (t < .16) dot(g, o.x + ca * q, o.y + sa * q, 90, o.c, .7 * (1 - t / .16));
}
const DEG = Math.PI / 180;
const blade = (list) => Object.assign((g, t, p) => { list.forEach(([deg, delay, x, y, l, w, b]) => cut(g, t - delay, {r: deg * DEG * (p.left ? -1 : 1) + (p.left ? Math.PI : 0), x: x, y: y, l: l * p.big, w: w, b: b, c: p.c})); }, {cuts: list, lands: .08, weight: list.length > 1 ? .34 : .5});

function sparks(g, t, p, n, far, x, y) {
  for (let i = 0; i < n; i++) { const r = p.r(i * 3), a = p.side ? (r - .5) * 1.5 + (p.left ? Math.PI : 0) : r * TAU, k = t / (.28 + p.r(i * 3 + 1) * .4); if (k >= 1) continue; const d = far * (.35 + p.r(i * 3 + 2) * .8), u = out(k) * d, v = out(k - .16) * d, gy = 90 * k * k; g.strokeStyle = css(i % 3 ? p.c : [255, 255, 255], 1 - k); g.lineWidth = 3.2 * (1 - k * .6); g.beginPath(); g.moveTo(x + Math.cos(a) * u, y + Math.sin(a) * u + gy); g.lineTo(x + Math.cos(a) * v, y + Math.sin(a) * v + gy); g.stroke(); }
}
/* a blow landing: a white flash, spikes, a ring, and sparks flying off */
function hit(g, t, p) {
  const k = t / p.sec, s = p.big, a = 1 - into(k * 1.25); dot(g, 0, 0, 230 * s * (.5 + out(k * 2) * .6), p.c, a * .9); dot(g, 0, 0, 120 * s, [255, 255, 255], 1 - k * 3.2);
  for (let i = 0; i < 16; i++) { const r = p.side ? (p.r(i) - .5) * 1.7 + (p.left ? Math.PI : 0) : (i + p.r(i) * .8) / 16 * TAU, d = (130 + p.r(i + 20) * 210) * s, f = out(k * 3.4), b = into(k * 1.9); if (b < 1) { g.fillStyle = css(i % 2 ? [255, 255, 255] : p.c, .85 * a); sliver(g, Math.cos(r) * d * b, Math.sin(r) * d * b, Math.cos(r) * d * f, Math.sin(r) * d * f, 7 * s * (1 - b), 0); } }
  g.strokeStyle = css(p.c, .7 * (1 - lim(k * 1.6))); g.lineWidth = 10 * s * (1 - lim(k * 1.5)); g.beginPath(); g.arc(0, 0, 40 + out(k * 1.4) * 210 * s, 0, TAU); g.stroke(); sparks(g, t, p, 26, 330 * s, 0, 0);
}
/* the lines of a comic: all pointing at the middle, or rushing past */
function focus(g, t, p) {
  const f = Math.floor(t * 14), r = rand(f + p.seed * 9), dark = p.hue === "black"; if (dark) g.globalCompositeOperation = "source-over"; g.fillStyle = css(dark ? INK.black : p.hue === "red" ? INK.red : [255, 255, 255], .62); g.beginPath();
  for (let i = 0; i < 96; i++) { const a = (i + r(i)) / 96 * TAU, w = .004 + r(i + 200) * .016, k = .5 + r(i + 400) * .42, x = 720, y = 400; g.moveTo(Math.cos(a) * x * k, Math.sin(a) * y * k); g.lineTo(Math.cos(a - w) * 1000, Math.sin(a - w) * 1000); g.lineTo(Math.cos(a + w) * 1000, Math.sin(a + w) * 1000); } g.fill();
}
function rush(g, t, p) {
  const n = p.thick ? 60 : 44; for (let i = 0; i < n; i++) { const s = 2600 + p.r(i) * 2600, l = 320 + p.r(i + 100) * 620, x = W / 2 + l - ((t * s + p.r(i + 200) * (W + l * 2)) % (W + l * 2)), y = (p.r(i + 300 + Math.floor((t * s + p.r(i + 200) * (W + l * 2)) / (W + l * 2)) * 7) - .5) * H; g.fillStyle = css(i % 4 ? [255, 255, 255] : p.c, (p.thick ? .5 : .34) + p.r(i + 50) * .2); sliver(g, x, y, x - l, y, .8 + p.r(i + 400) * (p.thick ? 5 : 2.6), 0); }
}
/* a caller's picture from far away: fine lines, a band of light sliding down, and now and then a tear */
function holo(g, t, p) {
  const w = 330, s = p.strong; g.globalCompositeOperation = "source-over"; const f = g.createLinearGradient(-w, 0, w, 0); f.addColorStop(0, css(p.c, 0)); f.addColorStop(.2, css(p.c, .34 * s)); f.addColorStop(.8, css(p.c, .34 * s)); f.addColorStop(1, css(p.c, 0)); g.fillStyle = f; const o = (t * 14) % 6;
  for (let y = -H / 2 + o; y < H / 2; y += 6) g.fillRect(-w, y, w * 2, 2); g.globalCompositeOperation = "lighter"; const b = -H / 2 - 60 + ((t * 150) % (H + 420)); dot(g, 0, b, w, p.c, .6 * s, 60);
  const n = Math.floor(t * 11), r = rand(n + p.seed); if (r(0) < .34 * s || t < .28) for (let i = 0; i < (t < .28 ? 20 : 5); i++) { g.fillStyle = css(i % 3 ? p.c : [255, 255, 255], (.16 + r(i + 5) * .3) * (t < .28 ? 1 : s)); const l = 60 + r(i + 30) * 330; g.fillRect((r(i + 60) - .5) * 460 - l / 2, (r(i + 90) - .5) * H, l, 2 + r(i + 120) * 7); }
}
/* little lights that come loose and float up; as a one-off somebody dissolves into them */
function motes(g, t, p) {
  const n = p.wide ? 130 : 80, w = p.wide ? W : 330, dark = p.hue === "black"; if (dark) g.globalCompositeOperation = "source-over";
  for (let i = 0; i < n; i++) {
    const life = 1.1 + p.r(i) * 1.3, u = t + (p.once ? 0 : 1.2) - p.r(i + 200) * (p.once ? p.sec - life : life), k = p.once ? u / life : frac(u / life); if (k <= 0 || k >= 1 || u < 0) continue; const turn = p.once ? 0 : Math.floor(u / life), x = (p.r(i + 400 + turn * 13) - .5) * w + Math.sin(t * 2 + i) * 14, y = (p.r(i + 600 + turn * 7) - .5) * H * (p.once ? .95 : 1.1) - k * (90 + p.r(i + 800) * 190), s = (p.r(i + 900) * 6 + 3) * (p.star ? .7 + .6 * Math.sin(t * 9 + i * 2) : 1), a = hump(k);
    dot(g, x, y, s * 3.2, p.c, a * .8); if (!dark) dot(g, x, y, s * 1.3, [255, 255, 255], a); if (p.star) { g.fillStyle = `rgba(255,255,255,${a * .9})`; sliver(g, x - s * 5, y, x + s * 5, y, 1.3, 0); sliver(g, x, y - s * 5, x, y + s * 5, 1.3, 0); }
  }
}
/* embers and electric sparks: tiny things that jump and glow */
function ember(g, t, p) { for (let i = 0; i < (p.wide ? 90 : 46); i++) { const life = p.quick ? .35 + p.r(i) * .4 : 1.6 + p.r(i) * 2, u = t / life + p.r(i + 100), n = Math.floor(u), k = frac(u), r = rand(n * 17 + i + p.seed), w = p.wide ? W : 420, x = (r(1) - .5) * w, y = p.quick ? (r(2) - .5) * 420 : H / 2 - k * (H * (.5 + r(2) * .7)), a = hump(k); if (p.quick) { const q = r(3) * TAU, l = 18 + r(4) * 60; g.strokeStyle = css(i % 3 ? p.c : [255, 255, 255], a); g.lineWidth = 2; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(q) * l * .5 + (r(5) - .5) * 26, y + Math.sin(q) * l * .5 + (r(6) - .5) * 26); g.lineTo(x + Math.cos(q) * l, y + Math.sin(q) * l); g.stroke(); dot(g, x, y, 24, p.c, a * .5); } else { const sx = x + Math.sin(t * 1.7 + i) * 34; dot(g, sx, y, 9 + r(5) * 9, p.c, a * .8); dot(g, sx, y, 3.5, [255, 240, 200], a); } } }
/* a glow that licks up around somebody */
function aura(g, t, p) {
  const dark = p.hue === "black"; if (dark) g.globalCompositeOperation = "source-over"; const env = p.once ? Math.min(1, t * 5) * lim((p.sec - t) * 2) : Math.min(1, t * 4), w = p.wide ? 560 : 170;
  for (let i = 0; i < (p.wide ? 84 : 52); i++) { const u = t * (.7 + p.r(i) * .7) + p.r(i + 50), k = frac(u), r = rand(Math.floor(u) * 5 + i + p.seed), x = (r(1) - .5) * 2 * w * (1 - k * .35) + Math.sin(t * 4 + i) * 12, y = H / 2 - k * H * (.7 + r(2) * .35); const s = dark ? 40 + r(3) * 40 : 16 + r(3) * 26; dot(g, x, y, s, dark ? (i % 4 ? [10, 4, 18] : [80, 30, 120]) : p.c, (dark ? .6 : .55) * hump(k) * env, 90 + r(4) * 90); if (!dark && i % 2) dot(g, x, y - 30, s * .35, [255, 255, 255], .5 * hump(k) * env, 46 + r(4) * 40); }
}
/* a flash of lightning that keeps finding a new way down */
function bolt(g, x0, y0, x1, y1, r, w, c, a, fork) {
  const n = 13, m = Math.min(120, Math.hypot(x1 - x0, y1 - y0) * .2), pts = []; for (let i = 0; i <= n; i++) { const k = i / n, j = i && i < n ? (r(i + fork * 31) - .5) * m : 0; pts.push([x0 + (x1 - x0) * k + j, y0 + (y1 - y0) * k]); }
  const line = (lw, col) => { g.strokeStyle = col; g.lineWidth = lw; g.beginPath(); pts.forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y)); g.stroke(); }; g.lineJoin = "round"; line(w * 7, css(c, a * .13)); line(w * 3.4, css(c, a * .32)); line(w, `rgba(255,255,255,${a})`);
  if (fork < 2) for (let j = 0; j < 2; j++) { const i = 3 + Math.floor(r(j + 70 + fork) * 7), [x, y] = pts[i]; bolt(g, x, y, x + (r(j + 80) - .5) * 420, y + 90 + r(j + 90) * 190, r, w * .5, c, a * .8, fork + 1 + j); }
}
function storm(g, t, p) { const n = Math.floor(t * 9), k = frac(t * 9); for (let j = 0; j < (p.wide ? 4 : 2); j++) { const r = rand(n * 5 + j + p.seed * 3); if (r(0) > (p.wide ? .55 : .7)) continue; const x = (r(1) - .5) * (p.wide ? 1200 : 360), up = p.up ? -1 : 1; bolt(g, x, -up * H / 2, x + (r(2) - .5) * 260, up * H / 2, r, 3.4, p.c, 1 - k * .75, 0); } }
function strike(g, t, p) { const n = t < .12 ? 0 : t < .3 ? 1 : 2, r = rand(n + p.seed * 5), a = (n === 2 ? 1 - lim((t - .3) / .45) : 1) * (frac(t * 15) < .75 ? 1 : .45); bolt(g, (r(1) - .5) * 180, -H / 2 - 20, 0, H * .32, r, 8, p.c, a, 0); dot(g, 0, H * .32, 330, p.c, a * .8, 120); dot(g, 0, 0, 900, p.c, .3 * (1 - lim(t / .3))); sparks(g, t, p, 20, 300, 0, H * .3); }
/* drops: blood, or water */
function splash(g, t, p) {
  const k = t / p.sec, wet = p.hue === "blue"; g.globalCompositeOperation = "source-over"; const c = wet ? [150, 205, 245] : INK.blood, hi = wet ? [235, 250, 255] : [205, 24, 26], a = 1 - into((k - .45) / .55);
  for (let i = 0; i < 64; i++) { const q = (p.r(i) - .5) * 2.7 - Math.PI / 2 + (p.left ? -.4 : .4), d = (90 + p.r(i + 100) * 430) * p.big, u = out(k * (1.3 + p.r(i + 300) * .8)), x = Math.cos(q) * d * u, y = Math.sin(q) * d * u * .8 + 420 * k * k * p.r(i + 200), s = (3 + p.r(i + 400) * p.r(i + 500) * 26) * p.big * (1 - k * .5); g.fillStyle = css(i % 5 ? c : hi, a * .92); g.beginPath(); g.ellipse(x, y, s, s * (.55 + p.r(i + 600) * .4), q, 0, TAU); g.fill(); if (i % 3 === 0) sliver(g, x, y, x - Math.cos(q) * s * 5 * (1 - k), y - Math.sin(q) * s * 5 * (1 - k), s * .5, 0); }
  dot(g, 0, 0, 170 * p.big * out(k * 5), c, .8 * (1 - lim(k * 2.4)));
}
// what stays on the screen afterwards
function stain(g, t, p) {
  g.globalCompositeOperation = "source-over"; const a = Math.min(1, t * 9);
  for (let n = 0; n < 7; n++) {
    const q = (n + p.r(n)) / 7 * TAU, x = Math.cos(q) * (380 + p.r(n + 9) * 220), y = Math.sin(q) * (190 + p.r(n + 19) * 90), s = 20 + p.r(n + 29) * 44; g.fillStyle = css(INK.blood, .88 * a);
    // one ragged patch with thin arms, drops thrown away from the middle, and a run or two going down
    g.beginPath(); for (let i = 0; i < 40; i++) { const b = i / 40 * TAU, d = s * (.8 + .16 * Math.sin(b * 3 + n) + .1 * Math.sin(b * 7 + n * 2) + (p.r(i + n * 41) > .86 ? .7 * p.r(i + n * 7) : 0)); g[i ? "lineTo" : "moveTo"](x + Math.cos(b) * d, y + Math.sin(b) * d * .85); } g.fill();
    for (let i = 0; i < 13; i++) { const b = q + (p.r(i + n * 12) - .5) * 1.5, d = s * (1.2 + p.r(i + n * 3) * 2.6), z = s * .16 * p.r(i + n * 5) + 1.2; g.beginPath(); g.ellipse(x + Math.cos(b) * d, y + Math.sin(b) * d, z * 1.9, z, b, 0, TAU); g.fill(); }
    for (let i = 0; i < 2; i++) sliver(g, x + (p.r(i + n * 2) - .5) * s, y, x + (p.r(i + n * 2) - .5) * s, y + s * (1 + p.r(i + n * 4) * 2.4) * Math.min(1, .5 + t * .5), 3, 0);
  }
}
/* flames along the bottom, or fire around somebody */
function flames(g, t, p) {
  const cols = /blk_fire/.test(p.name) ? [[20, 2, 6], [96, 6, 18], [235, 30, 50]] : p.hue === "blue" ? [[30, 70, 220], [90, 170, 255], [220, 240, 255]] : p.hue === "black" ? [[14, 6, 22], [60, 20, 90], [130, 60, 190]] : p.hue === "purple" ? [[90, 20, 160], [180, 90, 255], [245, 220, 255]] : [[205, 42, 12], [255, 128, 28], [255, 226, 130]], w = p.wide ? W : 420, env = Math.min(1, t * 4) * (p.once ? lim((p.sec - t) * 2) : 1); if (p.hue === "black") g.globalCompositeOperation = "source-over";
  for (let l = 0; l < 3; l++) for (let i = 0; i < (p.wide ? 56 : 30); i++) { const u = t * (1.1 + p.r(i + l * 60) * .9) + p.r(i + l * 60 + 30), k = frac(u), r = rand(Math.floor(u) * 7 + i + l * 60 + p.seed), x = (r(1) - .5) * w + Math.sin(t * 5 + i) * 16 * k, y = H / 2 + 40 - k * ((p.wide ? 520 : 460) - l * 120) * (.6 + r(2) * .6), s = (96 - l * 24) * (1 - k * .65); dot(g, x, y, s, cols[l], .42 * (1 - k) * env, s * 1.7); }
}
/* clouds of dust, sand, smoke or fog drifting by */
function fog(g, t, p) { g.globalCompositeOperation = "source-over"; const c = p.hue === "sand" ? INK.sand : p.hue === "black" ? [18, 14, 24] : p.hue === "white" || !p.hue ? [216, 218, 224] : p.c, env = Math.min(1, t * 1.6) * (p.once ? lim((p.sec - t) * 1.6) : 1), v = p.fast ? 420 : 70; for (let i = 0; i < 26; i++) { const s = 170 + p.r(i) * 170, span = W + s * 2, x = W / 2 + s - ((t * v * (.6 + p.r(i + 30) * .8) + p.r(i + 60) * span) % span), y = (p.side ? .1 + p.r(i + 90) * .4 : p.r(i + 90) - .5) * H; dot(g, x, y, s, c, (p.fast ? .3 : .24) * env, s * .55); } }
function poof(g, t, p) { const k = t / p.sec; g.globalCompositeOperation = "source-over"; for (let i = 0; i < 26; i++) { const a = p.r(i) * TAU, d = out(k * 1.6) * (40 + p.r(i + 30) * 150); dot(g, Math.cos(a) * d, Math.sin(a) * d * .8 - k * 40, 60 + out(k * 2) * 60, p.hue === "pink" ? [255, 190, 220] : [240, 240, 245], .7 * (1 - into(k))); } g.globalCompositeOperation = "lighter"; motes(g, t, {...p, once: false, wide: false, star: true, c: p.hue ? p.c : INK.gold}); }
function wind(g, t, p) { const env = p.once ? hump(t / p.sec) : Math.min(1, t * 3); for (let i = 0; i < 26; i++) { const s = 900 + p.r(i) * 900, l = 260 + p.r(i + 30) * 340, span = W + l * 2, x = W / 2 + l - ((t * s + p.r(i + 60) * span) % span), y = (p.r(i + 90) - .5) * H + Math.sin(x / 190 + i) * 18; g.fillStyle = css([255, 255, 255], .3 * env); sliver(g, x, y, x - l, y + Math.sin(i) * 34, 2 + p.r(i + 120) * 4, 34 * Math.sin(i * 3)); } }
function twist(g, t, p) { const env = p.once ? hump(t / p.sec) : Math.min(1, t * 3); for (let i = 0; i < 34; i++) { const y = H / 2 - (i / 34) * H, w = 60 + (i / 34) * 260, a = t * 13 + i * .9 + p.r(i); g.strokeStyle = css(i % 3 ? [214, 220, 228] : [255, 255, 255], .5 * env); g.lineWidth = 3 + p.r(i + 40) * 6; g.beginPath(); g.ellipse(Math.sin(t * 3 + i / 9) * 26, y, w, w * .2, 0, a, a + 2.1); g.stroke(); } }
function fall(g, t, p) {
  const rain = p.rain; for (let i = 0; i < (rain ? 150 : 120); i++) { const v = rain ? 1500 + p.r(i) * 700 : (p.fast ? 520 : 90) + p.r(i) * (p.fast ? 380 : 90), y = ((t * v + p.r(i + 200) * (H + 60)) % (H + 60)) - H / 2 - 30, x0 = (p.r(i + 400) - .5) * (W + 300), x = rain ? x0 - y * .12 : frac((x0 / W + .5) - (p.fast ? t * .9 : 0) + 9) * W - W / 2 + Math.sin(t * 1.4 + i) * 22; if (rain) { g.strokeStyle = css(p.hue === "red" ? [190, 20, 26] : [200, 215, 235], .42); g.lineWidth = 1.6; g.beginPath(); g.moveTo(x, y); g.lineTo(x + 6, y - 46); g.stroke(); } else if (p.leaf) { g.globalCompositeOperation = "source-over"; g.fillStyle = css(i % 3 ? [255, 190, 214] : [255, 222, 234], .95); g.beginPath(); g.ellipse(x, y, 9, 4 + 3 * Math.abs(Math.sin(t * 3 + i)), t * 2 + i, 0, TAU); g.fill(); } else dot(g, x, y, 5 + p.r(i + 600) * 9, [255, 255, 255], .85); }
}
/* light: rays from one point, or rings running outward */
function rays(g, t, p) { const env = p.once ? hump(t / p.sec) : Math.min(1, t * 2.5); for (let i = 0; i < 22; i++) { const a = (i + p.r(i) * .7) / 22 * TAU + t * .12 * (i % 2 ? 1 : -.7), w = .02 + p.r(i + 30) * .05, f = g.createRadialGradient(0, 0, 0, 0, 0, 760); f.addColorStop(0, css(p.c, .34 * env)); f.addColorStop(1, css(p.c, 0)); g.fillStyle = f; g.beginPath(); g.moveTo(0, 0); g.lineTo(Math.cos(a - w) * 760, Math.sin(a - w) * 760); g.lineTo(Math.cos(a + w) * 760, Math.sin(a + w) * 760); g.fill(); } dot(g, 0, 0, 330 * (1 + .05 * Math.sin(t * 5)), p.c, .6 * env); dot(g, 0, 0, 120, [255, 255, 255], .8 * env); }
function rings(g, t, p) { for (let i = 0; i < 4; i++) { const k = p.once ? (t - i * .11) / (p.sec - .33) : frac(t * 1.5 + i / 4); if (k <= 0 || k >= 1) continue; const d = 60 + out(k) * 620; g.strokeStyle = css(p.c, .55 * (1 - k)); g.lineWidth = 26 * (1 - k) + 2; g.beginPath(); g.ellipse(0, 0, d, d * .72, 0, 0, TAU); g.stroke(); g.strokeStyle = `rgba(255,255,255,${.6 * (1 - k)})`; g.lineWidth = 3; g.beginPath(); g.ellipse(0, 0, d, d * .72, 0, 0, TAU); g.stroke(); } }
/* shots, arrows and beams cross the stage and flash where they land */
function shot(g, t, p) { for (let i = 0; i < 3; i++) { const u = t - i * .11; if (u < 0 || u > .22) continue; const k = u / .22, x = (p.r(i) - .5) * 260, y = (p.r(i + 9) - .5) * 160; dot(g, x, y, 190 * (1 - k * .5), INK.orange, 1 - k); dot(g, x, y, 80, [255, 255, 230], 1 - k); for (let j = 0; j < 7; j++) { const a = (j + p.r(j + i * 7)) / 7 * TAU, l = 90 + p.r(j + 30) * 130; g.fillStyle = css([255, 236, 170], 1 - k); sliver(g, x, y, x + Math.cos(a) * l * out(k * 3), y + Math.sin(a) * l * out(k * 3), 8 * (1 - k), 0); } } }
function dart(g, t, p) { const l = p.left ? -1 : 1, n = p.many ? 5 : 1; for (let i = 0; i < n; i++) { const u = (t - i * .05) / .2; if (u < 0) continue; const f = out(u), b = into((u - .5) / .9), y = n > 1 ? (p.r(i) - .5) * 300 : 0; if (b < 1) lit(g, l * (-700 + f * 760), y - 60 + f * 60, l * (-700 + b * 760), y - 60 + b * 60, 5, 0, p.c, 1 - b); if (u > .7) { g.save(); g.translate(l * 60, y); hit(g, (u - .7) * .2, {...p, sec: .4, big: n > 1 ? .4 : .7}); g.restore(); } } }
function beam(g, t, p) { const k = t / p.sec, w = 62 * hump(Math.min(1, k * 1.15)) * (1 + .12 * Math.sin(t * 60)), f = out(k * 5); for (const [m, c, a] of [[3.2, p.c, .18], [1.9, p.c, .4], [1.15, p.c, .8], [.6, [255, 255, 255], 1]]) { const v = w * m, q = g.createLinearGradient(0, -v, 0, v); q.addColorStop(0, css(c, 0)); q.addColorStop(.5, css(c, a)); q.addColorStop(1, css(c, 0)); g.fillStyle = q; g.fillRect(-W / 2, -v, W * f, v * 2); } sparks(g, t, p, 24, 460, 0, 0); }
// a cursed red spear: one hard line from corner to corner, with thorns of light around it
function spear(g, t, p) { const f = out(t / .16), b = into((t - .35) / .4), a = 1 - b; lit(g, 640 - 1280 * b, -300 + 600 * b, 640 - 1280 * f, -300 + 600 * f, 17 * (1 - b * .6), 0, p.c, a); for (let i = 0; i < 18; i++) { const k = p.r(i); if (k > f || k < b) continue; const x = 640 - 1280 * k, y = -300 + 600 * k, q = p.r(i + 20) * TAU, l = 40 + p.r(i + 40) * 170 * out((t - k * .16) / .2); lit(g, x, y, x + Math.cos(q) * l, y + Math.sin(q) * l, 3, 14, p.c, a * .8); } }
/* a circle of magic, drawn stroke by stroke while it turns */
function ringed(g, t, p) {
  const env = p.once ? p.fade : Math.min(1, t * 2), R = 215 * p.big * (p.once ? 1 : .85 + .15 * out(t * 2.5)), grow = p.once ? 1 : out(t * 2.2); g.save(); if (!p.once) dot(g, 0, 0, R * 1.7, p.c, .35 * env); else g.globalCompositeOperation = "source-over"; g.strokeStyle = css(p.c, .95 * env); g.shadowColor = css(p.c, env); g.shadowBlur = 14;
  for (const [r, w] of [[1, 5], [.9, 2], [.6, 3]]) { g.lineWidth = w; g.beginPath(); g.arc(0, 0, R * r, -Math.PI / 2, -Math.PI / 2 + TAU * grow); g.stroke(); }
  const n = p.points; g.rotate(t * .5); g.lineWidth = 3; g.beginPath(); for (let i = 0; i <= n; i++) { const a = i * (n % 2 ? (n - 1) / 2 : 2) / n * TAU - Math.PI / 2; g[i ? "lineTo" : "moveTo"](Math.cos(a) * R * .9, Math.sin(a) * R * .9); } if (n === 6) for (let i = 0; i <= 3; i++) { const a = (i * 2 + 1) / 6 * TAU - Math.PI / 2; g[i ? "lineTo" : "moveTo"](Math.cos(a) * R * .9, Math.sin(a) * R * .9); } g.stroke();
  g.rotate(-t * 1.1); g.lineWidth = 4; for (let i = 0; i < 24; i++) { const a = i / 24 * TAU; g.beginPath(); g.moveTo(Math.cos(a) * R * .92, Math.sin(a) * R * .92); g.lineTo(Math.cos(a) * R * (i % 3 ? .955 : .985), Math.sin(a) * R * (i % 3 ? .955 : .985)); g.stroke(); } g.restore();
}
// a Command Spell being used: three strokes light up, then burn away
function seal(g, t, p) { const env = Math.min(1, t * 6) * (1 - into((t / p.sec - .5) / .5)), s = 1 + out((t - .5) / .5) * .35; dot(g, 0, 0, 420 * s, INK.red, .5 * env); [[-1, 0], [1, 0], [0, 1]].forEach(([l, mid], i) => { const k = out((t - i * .09) * 5); if (k > 0) lit(g, l * 60 * s, 150 * s, l * (mid ? 0 : 120) * s, (150 - 330 * k) * s, mid ? 15 : 12, l * 90, INK.red, env); }); sparks(g, t - .5 < 0 ? 9 : t - .5, {...p, c: INK.red}, 26, 380, 0, 0); }
function shield(g, t, p) { const env = p.once ? Math.min(1, t * 8) * (1 - into((t / p.sec - .4) / .6)) : Math.min(1, t * 4), R = 270; dot(g, 0, 0, R * 1.25, p.c, .28 * env); g.lineWidth = 2; for (let y = -6; y <= 6; y++) for (let x = -5; x <= 5; x++) { const cx = (x + (y & 1) / 2) * 54, cy = y * 47, d = Math.hypot(cx, cy) / R; if (d > 1) continue; const a = env * (.16 + d * .5) * (.75 + .25 * Math.sin(t * 5 - d * 7)); g.strokeStyle = css(p.c, a); g.beginPath(); for (let i = 0; i < 6; i++) { const q = i / 6 * TAU + Math.PI / 6; g[i ? "lineTo" : "moveTo"](cx + Math.cos(q) * 30, cy + Math.sin(q) * 30); } g.closePath(); g.stroke(); } g.lineWidth = 5; g.strokeStyle = css(p.c, .9 * env); g.beginPath(); g.arc(0, 0, R, 0, TAU); g.stroke(); }
function stones(g, t, p) { g.globalCompositeOperation = "source-over"; for (let i = 0; i < 44; i++) { const v = .9 + p.r(i) * .7, u = t * v + p.r(i + 50) - .9, k = frac(u); if (u < 0) continue; const r = rand(Math.floor(u) * 3 + i + p.seed), x = (r(1) - .5) * W, y = -H / 2 - 40 + into(k) * (H + 80) + k * 60, s = 5 + r(2) * r(3) * 44, q = t * (r(4) - .5) * 9; g.fillStyle = css([[70, 64, 60], [96, 88, 82], [50, 46, 46]][i % 3], .96); g.beginPath(); for (let j = 0; j < 6; j++) { const a = j / 6 * TAU + q, d = s * (.7 + r(j + 6) * .5); g[j ? "lineTo" : "moveTo"](x + Math.cos(a) * d, y + Math.sin(a) * d); } g.fill(); } fog(g, t, {...p, hue: "sand", side: true, fast: false}); }
function crack(g, t, p) { const f = out(t * 5); g.lineJoin = "miter"; for (const [w, c] of [[5, "rgba(10,12,20,.6)"], [2, "rgba(255,255,255,.92)"]]) { g.globalCompositeOperation = "source-over"; g.strokeStyle = c; g.lineWidth = w; for (let i = 0; i < 15; i++) { let a = (i + p.r(i) * .7) / 15 * TAU, x = 0, y = 0; g.beginPath(); g.moveTo(0, 0); for (let j = 0; j < 7; j++) { a += (p.r(i * 7 + j) - .5) * .7; const l = (24 + p.r(i * 9 + j) * 100) * f; x += Math.cos(a) * l; y += Math.sin(a) * l; g.lineTo(x, y); } g.stroke(); } } }

/* ---- measured from the game (Noyr's recording of Götterdämmerung 12-4, 28 Dec 2026): shapes, colors and times ---- */
const WHITE = [255, 255, 255];
// thin spikes shooting out of one point; they leave the middle first
function star(g, u, life, x, y, R, n, c, p, s0, glow = 1, fat = 1) {
  const k = u / life; if (k < 0 || k >= 1) return; dot(g, x, y, R * (.7 + .4 * k) * glow, c, .8 * (1 - k)); dot(g, x, y, R * .42 * glow, WHITE, 1.3 * (1 - k * 1.15));
  for (let i = 0; i < n; i++) { const a = (i + p.r(i + s0) * .9) / n * TAU, l = R * (.5 + .6 * p.r(i + s0 + 90)), o = l * out(k * 3 + .25), b = l * into((k - .12) / .88), w = (3 + 5 * p.r(i + s0 + 180)) * fat * (1 - k * .6), ca = Math.cos(a), sa = Math.sin(a); g.fillStyle = css(c, .4); sliver(g, x + ca * b, y + sa * b, x + ca * o, y + sa * o, w * 2.2, 0); g.fillStyle = css(WHITE, .95); sliver(g, x + ca * b, y + sa * b, x + ca * o, y + sa * o, w, 0); }
}
/* the blow under nearly every fight: a glow, one burst of spikes to the edges of the screen, a haze that clears */
function burst(g, t, p) { const u = t - .1; dot(g, 0, 0, 230 * into(u / .08), p.c, .8 * lim(u / .06) * (1 - lim((u - .1) / .06))); star(g, u - .07, .2, 0, 0, 960 * p.big, 62, p.c, p, 0, .2, 1.15); if (u > .05) dot(g, 0, 0, 900, p.c, .34 * lim((u - .05) / .05) * (1 - lim((u - .12) / .26))); }
// a band of light along a curve, drawn from k0 to k1, w0 wide at its start and w1 at its end
function ribbon(g, a, c, b, k0, k1, w0, w1, col, al) {
  if (k1 <= k0 || al <= 0) return; const n = 26; for (const [m, q, f] of [[2, col, .16], [1.35, col, .55], [1, WHITE, 1]]) { const L = [], R = []; for (let i = 0; i <= n; i++) { const k = k0 + (k1 - k0) * i / n, v = 1 - k, x = v * v * a[0] + 2 * v * k * c[0] + k * k * b[0], y = v * v * a[1] + 2 * v * k * c[1] + k * k * b[1], dx = 2 * v * (c[0] - a[0]) + 2 * k * (b[0] - c[0]), dy = 2 * v * (c[1] - a[1]) + 2 * k * (b[1] - c[1]), l = Math.hypot(dx, dy) || 1, w = (w0 + (w1 - w0) * k) * m / 2 * Math.min(1, (n - i) / 5 + .15); L.push([x - dy / l * w, y + dx / l * w]); R.push([x + dy / l * w, y - dx / l * w]); } g.fillStyle = css(q, f * al); g.beginPath(); L.concat(R.reverse()).forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y)); g.fill(); }
}
/* swords meeting four times: two arcs, two straight cuts, and a burst at every meeting */
function clash(g, t, p) {
  const u = t - .28, c = p.c; if (u < 0) return; const off = (a, b) => 1 - lim((u - a) / (b - a));
  if (u > .05) dot(g, 40, -20, 760, c, .5 * lim((u - .05) / .04) * off(.12, .22)); if (u > .22) dot(g, -90, 0, 700, c, .42 * lim((u - .22) / .04) * off(.34, .5));
  star(g, u, .11, 0, -53, 230, 34, c, p, 0); star(g, u - .07, .12, 280, -34, 290, 34, c, p, 400); star(g, u - .22, .1, -130, -7, 220, 30, c, p, 800); star(g, u - .32, .16, -95, 15, 390, 40, c, p, 1200);
  ribbon(g, [700, -142], [-150, -132], [-510, 390], 0, out(u / .13) * .98 + .02, 34, 18, c, .8 * off(.13, .27)); if (u > .1) ribbon(g, [66, -330], [472, -65], [350, 400], 0, out((u - .1) / .08), 9, 30, c, .8 * off(.2, .34));
  if (u > .17) ribbon(g, [-380, -345], [-60, 5], [300, 400], into((u - .36) / .2), out((u - .17) / .05), 30, 36, c, off(.36, .56)); if (u > .3) ribbon(g, [800, -396], [0, -15], [-800, 366], 0, out((u - .3) / .05), 64, 64, c, off(.37, .48));
}
/* a slash: a wedge of light runs across, swells until everything is white, and the white clears */
const sweep = (list) => Object.assign((g, t, p) => {
  let done = 0; for (const [deg, delay, x, y] of list) { const u = t - .17 - delay, r = deg * DEG; if (u < 0) continue; const k = out(u / .06), w = (14 + 60 * lim(u / .06) + 150 * into((u - .06) / .08)) * p.big; if (u < .3) { const L = 780, a = 1 - lim((u - .2) / .1), ca = Math.cos(r), sa = Math.sin(r), tip = -L + k * 2 * L, nx = -sa, ny = ca, thin = u < .08 ? .06 : lim(u / .14); for (const [m, c, f] of [[2.3, p.c, .22], [1.6, p.c, .5], [1.2, p.c, .8], [1, WHITE, 1]]) { const h = w * m / 2, e = h * thin; g.fillStyle = css(c, f * a); g.beginPath(); g.moveTo(x - ca * L + nx * h, y - sa * L + ny * h); g.lineTo(x + ca * tip + nx * e, y + sa * tip + ny * e); g.lineTo(x + ca * tip - nx * e, y + sa * tip - ny * e); g.lineTo(x - ca * L - nx * h, y - sa * L - ny * h); g.fill(); } } done = u; }
  const last = list.at(-1)[1], u = t - .17 - last; if (u < .11) return; const a = lim((u - .11) / .035), f = 1 - lim((u - .3) / .36); g.fillStyle = css(WHITE, a * f * (.45 + .55 * f)); g.fillRect(-2000, -1000, 4000, 2000); g.fillStyle = css(p.c, .5 * a * f * (1 - f)); g.fillRect(-2000, -1000, 4000, 2000);
}, {cuts: list, lands: .25, weight: .8});
/* an explosion: white, then fire in the shape of a bowl, yellow to orange to dark red, and black smoke that rises and thins */
const FIRE = {blue: [[225, 240, 255], [90, 165, 255], [40, 70, 190], [30, 34, 60]], black: [[200, 150, 255], [80, 30, 120], [34, 12, 52], [12, 6, 18]], purple: [[240, 215, 255], [180, 90, 255], [100, 30, 160], [40, 26, 56]], red: [[255, 220, 170], [250, 70, 40], [150, 20, 18], [44, 24, 26]]};
function boom(g, t, p) {
  const pal = FIRE[p.hue] || [[255, 222, 96], [252, 128, 46], [196, 66, 56], [52, 46, 46]], at = p.three ? [[-250, 30, 0, .7], [230, -50, .22, .7], [0, 10, .44, .8]] : [[0, 0, 0, 1]], mixc = (a, b, k) => a.map((v, i) => v + (b[i] - v) * lim(k));
  at.forEach(([x, y, d, sc], n) => {
    const u = t - d - .16, s = p.big * sc, r = (i) => p.r(i + n * 500); if (u < 0) return; const heat = u < .5 ? mixc(pal[0], pal[1], (u - .12) / .33) : mixc(pal[1], pal[2], (u - .5) / .3), cool = lim((u - .72) / .3), gone = 1 - lim((u - 1.35) / .7);
    g.globalCompositeOperation = "source-over"; const grow = out(u / .34), up = 90 * into((u - .5) / 1.3);
    for (let i = 0; i < 22; i++) { const q = r(i) * 2 - 1, bx = q * 430, by = 230 - 230 * q * q - r(i + 40) * 250; puff(g, x + bx * s * grow, y + (by * grow - up) * s, (210 + r(i + 80) * 120) * s * (.5 + .5 * grow), mixc(pal[3], [84, 80, 80], r(i + 120) * .5), .85 * lim((u - .06) * 5) * gone, i); }
    if (cool < 1) for (let i = 0; i < 34; i++) { const q = (i * 13 % 34 / 33) * 2 - 1, bx = q * 300, by = 195 - 330 * q * q + (r(i + 240) - .5) * 170, h = r(i + 280), c = mixc(heat, h > .5 ? pal[0] : pal[2], Math.abs(h - .5) * 1.1); puff(g, x + bx * s * grow, y + (by * grow - up) * s, (135 + r(i + 320) * 85) * s * (.55 + .45 * grow), c, .92 * lim(u * 12) * (1 - cool), i); }
    if (u > .1 && cool < 1) { g.globalCompositeOperation = "lighter"; for (let i = 0; i < 12; i++) { const q = r(i + 440) * 2 - 1; dot(g, x + q * 270 * s, y + (185 - 280 * q * q - up) * s, 110 * s, heat, .34 * (1 - cool)); } }
    g.globalCompositeOperation = "lighter"; star(g, u, .2, x, y, 430 * s, 48, pal[0], p, n * 500 + 60); dot(g, x, y - 10, 380 * s * out(u / .1), pal[0], 1.2 * lim(u * 20) * (1 - lim((u - .1) / .2))); dot(g, x, y - 10, 300 * s * out(u / .1), WHITE, 1.4 * lim(u * 20) * (1 - lim((u - .1) / .14)));
    if (u < .5) for (let i = 0; i < 26; i++) { const a = r(i + 360) * TAU, k = u / (.25 + r(i + 400) * .25); if (k >= 1) continue; const o = out(k) * 520 * s, b = out(k - .14) * 520 * s; g.fillStyle = css(mixc(WHITE, pal[1], k), 1 - k); sliver(g, x + Math.cos(a) * b, y + Math.sin(a) * b, x + Math.cos(a) * o, y + Math.sin(a) * o, 4, 0); }
  });
}
/* something heavy comes down: a ring runs out over the ground, then dust climbs over everything, with pebbles flying through it */
function land(g, t, p) {
  const u = t - .12; if (u < 0) return; g.globalCompositeOperation = "source-over"; const y0 = 300, R = 90 + 1000 * Math.pow(u / .17, 1.5), ra = 1 - lim((u - .16) / .08);
  if (ra > 0) { const q = g.createRadialGradient(0, y0, R, 0, y0, R * 1.5 + 60); q.addColorStop(0, css([176, 170, 165], .8 * ra)); q.addColorStop(.35, css([176, 170, 165], .5 * ra)); q.addColorStop(1, css([176, 170, 165], 0)); g.fillStyle = q; g.beginPath(); g.arc(0, y0, R * 1.5 + 60, 0, TAU); g.arc(0, y0, R, 0, TAU, true); g.fill(); }
  const f = 1 - lim((u - 1) / 1.15); for (let i = 0; i < 76; i++) { const x = (p.r(i) - .5) * 2, h = Math.pow(p.r(i + 100), 1.3), y = 310 - h * 560, k = lim((u - .13 - h * .3) / .3); if (!k) continue; const w = 1 - .3 * Math.abs(x); puff(g, x * (430 + 90 * out(u)), y - u * 40, (150 + p.r(i + 200) * 120) * (.6 + .4 * k), [[118, 114, 108], [100, 97, 92], [134, 129, 122]][i % 3], .95 * k * w * f * (1 - h * .2), i); }
  if (u > .12) for (let i = 0; i < 70; i++) { const v = u - .12, x = (p.r(i + 300) - .5) * 520 + (p.r(i + 340) - .5) * 1150 * v, y = 260 - (180 + p.r(i + 380) * 760) * v + 380 * v * v, s = 3.5 + p.r(i + 420) * p.r(i + 460) * 13, q = v * (p.r(i + 500) - .5) * 14 + i; if (y > H / 2 + 20 || v > 1.9) continue; g.fillStyle = css([40, 36, 34], .94 * lim((1.9 - v) * 4)); g.beginPath(); for (let j = 0; j < 6; j++) { const a = j / 6 * TAU + q, d = s * (.6 + p.r(i * 6 + j + 600) * .6); g[j ? "lineTo" : "moveTo"](x + Math.cos(a) * d * 1.25, y + Math.sin(a) * d * .85); } g.fill(); }
}
/* a pillar of white fire that comes down from above and slowly falls apart */
function pillar(g, t, p) {
  const u = t - .15; if (u < 0) return; g.globalCompositeOperation = "source-over"; const blue = p.hue === "blue", soft = blue ? [190, 230, 255] : [255, 250, 205], rim = blue ? [60, 120, 230] : [214, 178, 40], head = -340 + 680 * out(u / .75), w = 56 + 120 * out((u - .25) / .9), thin = 1 - .55 * lim((u - 1.1) / 1.2);
  for (let i = 0; i < 20; i++) { const q = u * .9 + p.r(i + 700), k = frac(q), r = rand(Math.floor(q) * 11 + i + p.seed), sd = i % 2 ? 1 : -1, y = -260 + r(1) * 560; if (y > head) continue; puff(g, sd * (w + 10 + r(2) * 110), y - k * 40, 70 + r(3) * 60, i % 3 ? rim : [rim[0] * .55, rim[1] * .5, rim[2] * .5 + 10], .8 * hump(k) * lim(u * 2 - .4), i); }
  for (let i = 0; i < 74; i++) { const q = u * 2.1 + p.r(i), k = frac(q), r = rand(Math.floor(q) * 7 + i + p.seed), y = -340 + r(1) * 680; if (y > head) continue; const d = (r(2) + r(3) - 1) * w * 1.25; puff(g, d, y - k * 26, 90 + r(4) * 80, r(5) > .3 ? [255, 255, 250] : soft, 1.15 * hump(k) * (r(6) < thin ? 1 : .25), i, 100 + r(4) * 90); }
  for (let i = 0; i < 26; i++) { const q = u * 1.5 + p.r(i + 800), k = frac(q), r = rand(Math.floor(q) * 5 + i + p.seed + 9), y = Math.min(head - r(3) * 60, 60 + r(1) * 230) + k * 40; dot(g, (r(2) - .5) * w * 2.4, y, 11 + r(3) * 9, WHITE, 1.2 * hump(k)); }
}
/* power flaring up around somebody: flames of light licking upward over the whole figure, coming in waves */
function blaze(g, t, p) {
  const u = t - .1; if (u < 0) return; const env = lim(u * 4), pale = p.c.map((v) => v + (255 - v) * .5), haze = p.hue === "red" ? [150, 90, 255] : p.c;
  for (let i = 0; i < 6; i++) { const a = u * (1.7 + p.r(i) * 1.6) + p.r(i + 10) * TAU, m = .5 + .5 * Math.sin(a * 1.9 + i); dot(g, Math.sin(a) * 170, Math.cos(a * .7 + i) * 190, 210 + 70 * m, i % 3 ? p.c : haze, .5 * m * env, 260); }
  for (let i = 0; i < 54; i++) { const q = u * (1.05 + p.r(i + 20) * .8) + p.r(i + 80), k = frac(q), r = rand(Math.floor(q) * 9 + i + p.seed), x = (r(1) - .5) * 520 * (1 - k * .3) + Math.sin(u * 5 + i) * 26 * k, y = 330 - k * 640 * (.6 + r(2) * .5); dot(g, x, y, 24 + r(3) * 40, i % 3 ? p.c : pale, .62 * hump(k) * env, 80 + r(4) * 130); }
}
/* the air filling with rising lights, while everything behind them gets brighter */
function glory(g, t, p) {
  const u = t; dot(g, 0, 0, 860, [170, 235, 245], .5 * lim(u * 5) * (1 + .12 * Math.sin(u * 3)), 620); if (p.hue && p.hue !== "white") dot(g, 0, 0, 700, p.c, .3); dot(g, 0, 0, 420, WHITE, 1 - lim(u / .35));
  for (let i = 0; i < 62; i++) { const life = 1.5 + p.r(i) * 1.6, q = u / life + p.r(i + 100), k = frac(q), r = rand(Math.floor(q) * 13 + i + p.seed), a = Math.min(1, hump(k) * 1.6), s = 7 + r(3) * r(4) * 17, x = (r(1) - .5) * 860 + Math.sin(u + i) * 12, y = (r(2) - .4) * H - k * (60 + r(5) * 110); dot(g, x, y, s * 2.4, [225, 255, 214], .8 * a); dot(g, x, y, s * 1.7, WHITE, 1.4 * a); }
}
/* a shot from far away: a glow where it comes from, then it is there; what it leaves is a ring that runs back */
function arrow(g, t, p) {
  const u = t - 1.2; dot(g, 640, -240, 420, p.c, .55 * lim((t - .7) / .45) * (1 - lim((u - .12) / .1))); if (u < 0) return; const f = out(u / .07), b = into((u - .08) / .13), T = [-215, 190], S = [760, -330], at = (k) => [S[0] + (T[0] - S[0]) * k, S[1] + (T[1] - S[1]) * k];
  if (b < 1) { const [x0, y0] = at(b), [x1, y1] = at(f); for (const [m, c, a] of [[2.6, p.c, .3], [1.5, p.c, .6], [1, WHITE, 1]]) { const w = 34 * (1 - b) * m, q = Math.atan2(y1 - y0, x1 - x0), nx = -Math.sin(q) * w, ny = Math.cos(q) * w; g.fillStyle = css(c, a); g.beginPath(); g.moveTo(x0 + nx, y0 + ny); g.lineTo(x1, y1); g.lineTo(x0 - nx, y0 - ny); g.fill(); } for (let i = 0; i < 26; i++) { const q = -DEG * (22 + p.r(i) * 44), l0 = 60 + p.r(i + 30) * 220, l1 = l0 + 420 + p.r(i + 60) * 500; g.fillStyle = css(i % 3 ? p.c : WHITE, .32 * (1 - b)); sliver(g, T[0] + Math.cos(q) * l0, T[1] + Math.sin(q) * l0, T[0] + Math.cos(q) * l1 * f, T[1] + Math.sin(q) * l1 * f, 10, 0); } }
  const v = u - .2; if (v > 0) { const R = 170 + 5200 * v * (v + .12), a = .9 * (1 - lim(v / .28)); g.strokeStyle = css(p.c, a * .5); g.lineWidth = 22; g.beginPath(); g.arc(-487, 300, R, 0, TAU); g.stroke(); g.strokeStyle = css(p.c.map((c) => c + (255 - c) * .5), a); g.lineWidth = 7; g.beginPath(); g.arc(-487, 300, R, 0, TAU); g.stroke(); }
}
// the same shot, coming straight at us
function incoming(g, t, p) { const u = t - 1.2; if (u < 0) return; const f = 1 - lim((u - .36) / .28), k = into(u / .13); dot(g, 200, 90, 260 + 2600 * k, p.c, .7 * lim(u * 10) * f); if (u < .4) { dot(g, 200, 90, 150 + 1900 * k, WHITE, 1.6 * (1 - lim((u - .3) / .1))); if (u > .1) { g.fillStyle = css(WHITE, lim((u - .1) / .04) * (1 - lim((u - .3) / .1))); g.fillRect(-2000, -1000, 4000, 2000); } } g.fillStyle = css(p.c, .34 * lim(u * 8) * f); g.fillRect(-2000, -1000, 4000, 2000); }
/* somebody moves too fast to see: upright lines of light flicker past */
function blink(g, t, p) { const u = t - .1, a = hump(u / .2); if (u < 0 || u > .2) return; for (let i = 0; i < 22; i++) { const x = (p.r(i) - .5) * 700 + (p.r(i + 30) - .5) * 900 * u, w = 2 + p.r(i + 60) * p.r(i + 90) * 26, q = g.createLinearGradient(x - w, 0, x + w, 0); q.addColorStop(0, css(WHITE, 0)); q.addColorStop(.5, css(WHITE, (.1 + .3 * p.r(i + 120)) * a)); q.addColorStop(1, css(WHITE, 0)); g.fillStyle = q; g.fillRect(x - w, -H / 2, w * 2, H); } }
// a spark of light in somebody's eye
function glint(g, t, p) { const k = Math.min(1, t * 4) * (.8 + .2 * Math.sin(t * 7)); dot(g, 0, 0, 26, p.c, .9 * k); dot(g, 0, 0, 9, [255, 170, 200], .9 * k); }
// hair-thin lines rushing at the middle, a few at a time
function streaks(g, t, p) { const dark = p.hue === "black"; if (dark) g.globalCompositeOperation = "source-over"; for (let i = 0; i < 16; i++) { const q = t / (.16 + p.r(i) * .16) + p.r(i + 20), k = frac(q), r = rand(Math.floor(q) * 17 + i + p.seed), a = r(1) * TAU, d = 760 - k * 420 * r(2) - 60, l = 120 + r(3) * 210; g.fillStyle = css(dark ? INK.black : p.hue ? p.c.map((c) => c + (255 - c) * .4) : WHITE, .75 * hump(k)); sliver(g, Math.cos(a) * d, Math.sin(a) * d * .62, Math.cos(a) * (d + l), Math.sin(a) * (d + l) * .62, 2.4, 0); } }

/* ---- measured from the game's Id 6-4 (Noyr's recording, 29 Dec 2026) ---- */
const FULL = (g, c, a) => { if (a > 0) { g.fillStyle = css(c, Math.min(1, a)); g.fillRect(-2000, -1000, 4000, 2000); } };
/* a black blade with a glowing edge: it runs across, swells until everything is black, and the black clears */
const swath = (list) => Object.assign((g, t, p) => {
  g.globalCompositeOperation = "source-over"; const c = p.hue === "purple" ? [122, 20, 255] : [150, 4, 14], soft = p.hue === "purple" ? [190, 92, 255] : [110, 0, 8]; let done = 0;
  for (const [deg, delay, x, y] of list) {
    const u = t - .15 - delay; if (u < 0) continue; done = u; if (u > .5) continue; const r = deg * DEG, L = 860, k = out(u / .1), tip = -L + k * 2 * L, w = 10 + 66 * lim(u / .1) + 1500 * into((u - .13) / .16), thin = u < .1 ? .05 : .05 + .6 * lim((u - .1) / .1), ca = Math.cos(r), sa = Math.sin(r), nx = -sa, ny = ca;
    const wedge = (h, col) => { const e = h * thin; g.fillStyle = col; g.beginPath(); g.moveTo(x - ca * L + nx * h, y - sa * L + ny * h); g.lineTo(x + ca * tip + nx * e, y + sa * tip + ny * e); g.lineTo(x + ca * tip - nx * e, y + sa * tip - ny * e); g.lineTo(x - ca * L - nx * h, y - sa * L - ny * h); g.fill(); };
    const rim = 26 + w * (p.hue === "purple" ? .16 : .3); for (let i = 0; i < 7; i++) wedge(w / 2 + rim * (1 - i / 7) * lim(u * 14), css(i < 3 ? soft : c, .3 + i * .05)); wedge(w / 2, css([0, 0, 0], .97)); wedge(w / 2.3, "#000");
    if (p.hue === "purple" && u < .16) for (let i = 0; i < 46; i++) { const q = p.r(i) * k, d = (p.r(i + 60) - .5) * 90; g.fillStyle = css(soft, .5 * p.r(i + 120)); g.fillRect(x + ca * (-L + q * 2 * L) + nx * d, y + sa * (-L + q * 2 * L) + ny * d, 5, 4); }
  }
  const u = t - .15 - list.at(-1)[1]; if (done > .2) FULL(g, [0, 0, 0], lim((u - .2) / .06) * (1 - .5 * lim((u - .31) / .12) - .5 * lim((u - .43) / .27)));
}, {cuts: list, lands: .25, weight: .8});
/* many cuts within half a second: thin lines from edge to edge, a few broad ones, and a flash where they meet */
const FLURRY = [[.22, -520, -314, -740, 20, 9, .17], [.23, -215, -314, -375, 180, 13, .2], [.27, -302, -314, -720, 130, 15, .17], [.27, -224, -314, -76, 330, 15, .17], [.33, -680, -160, 340, 165, 17, .16], [.34, -510, 175, 640, 320, 14, .15], [.38, -505, -314, 170, 270, 34, .09], [.41, 540, -314, -70, 330, 40, .09]];
function flurry(g, t, p) {
  const c = p.hue === "purple" ? [196, 40, 255] : p.hue === "blue" ? [96, 110, 255] : p.c; if (t < .2 || t > .95) return;
  for (const [x, y, d, R] of [[-128, -40, .33, 250], [-262, 113, .41, 220], [418, 72, .41, 240]]) { const u = t - d, a = lim(u / .03 + .4) * (1 - lim(u / .16)); if (u < -.03 || a <= 0) continue; dot(g, x, y, R, c, .9 * a); dot(g, x, y, R * .3, WHITE, 1.3 * a); }
  FLURRY.forEach(([d, x0, y0, x1, y1, w, life], i) => { const u = t - d; if (u < 0 || u > life + .1) return; const f = out(u / .05), a = 1 - lim((u - life) / .1), X = x0 + (x1 - x0) * f, Y = y0 + (y1 - y0) * f; if (w > 20) { for (let j = -1; j < 2; j++) { g.fillStyle = css(c, .5 * a); sliver(g, x0 + j * 34, y0, X + j * 12, Y, w * .5, 0); g.fillStyle = css(WHITE, .35 * a); sliver(g, x0 + j * 22, y0, X + j * 9, Y, w * .22, 0); } return; } g.fillStyle = css(c, .42 * a); sliver(g, x0, y0, X, Y, w * 2.1, 0); g.fillStyle = css(c, .8 * a); sliver(g, x0, y0, X, Y, w * 1.3, 0); g.fillStyle = css(WHITE, a); sliver(g, x0, y0, X, Y, w * .62, 0); });
  const v = t - .58; if (v > 0 && v < .16) { const a = 1 - v / .16; g.fillStyle = css(c, .55 * a); sliver(g, 700, -160, -40, -200, 26, 60); g.fillStyle = css(WHITE, .6 * a); sliver(g, 700, -160, -10, -200, 11, 60); }
}
/* a wall of light in front of everything: it bursts open, and then stands as a honeycomb that bulges toward us */
const comb = (() => { let P = null; return () => { if (P) return P; P = []; const R = 930, S = 122, bulge = (x, y) => { const d = Math.hypot(x, y) || 1, k = R * Math.sin(Math.min(1.5, d / R)) / d; return [47 + x * k, 35 + y * k]; }; for (let r = -3; r <= 3; r++) for (let c = -6; c <= 6; c++) { const cx = (c + (r & 1) / 2) * 226, cy = r * S * 1.47; P.push([0, 1, 2, 3].map((i) => { const a = (i / 6 + 1 / 12) * TAU; return bulge(cx + Math.cos(a) * 130.5, cy + Math.sin(a) * S * .98); })); } return P; }; })();
function wall(g, t, p) {
  const u = t - .06, c = p.hue === "rose" ? [255, 30, 84] : p.c, deep = [c[0] * .86, c[1] * .1, c[2] * .62], up = lim((u - .33) / .16); if (u < 0) return;
  if (u < .62) { const clear = 1 - lim((u - .34) / .26), R = 330 + 1500 * into(u / .3), q = g.createRadialGradient(0, 20, R * .8, 0, 20, R * 1.25 + 60); q.addColorStop(0, css(c, 0)); q.addColorStop(1, css(c, .8 * lim(u / .05) * (1 - lim((u - .1) / .2)))); g.fillStyle = q; g.fillRect(-1000, -500, 2000, 1000); FULL(g, c, .62 * lim((u - .1) / .2) * clear); dot(g, 0, 10, 300 + 620 * out(u / .32), c.map((v) => v + (255 - v) * .35), 1.1 * lim((u - .03) / .2) * clear); dot(g, 0, 10, 70 + 190 * lim(u / .32), WHITE, 1 * lim((u - .05) / .24) * clear); }
  if (!up) return; FULL(g, deep, (.32 + .04 * Math.sin(u * 2.6)) * up); g.lineJoin = g.lineCap = "round";
  g.beginPath(); for (const l of comb()) l.forEach(([x, y], i) => g[i ? "lineTo" : "moveTo"](x, y)); for (const [w, col] of [[20, css(c, .16 * up)], [11, css(c, .4 * up)], [6, css(c.map((v) => v + (255 - v) * .6), .75 * up)], [3.4, css(WHITE, up)]]) { g.lineWidth = w; g.strokeStyle = col; g.stroke(); }
}
/* fire over the whole screen: it runs along the floor, dies down to embers, and comes back as pillars that close into a wall */
function inferno(g, t, p) {
  const u = t - .07, blue = p.hue === "blue", hot = blue ? [60, 150, 255] : [255, 208, 30], red = blue ? [30, 40, 220] : [255, 44, 10], heat = blue ? [190, 225, 255] : [255, 250, 190]; if (u < 0) return;
  if (u < .95) {
    const a = lim(u * 14) * (1 - lim((u - .42) / .42)), R = 60 + 460 * out(u / .22), l = 60 + 980 * lim((u - .06) / .28), low = 1 - .5 * lim((u - .3) / .4); dot(g, 60, 330, 1000, red, 1.1 * lim(u * 5) * (1 - lim((u - .6) / .3)), 430);
    for (let i = 0; i < 64; i++) { const s = p.r(i), x = 170 + (s < .5 ? -l * s * 1.7 : R * (s - .5) * 2), q = u * (2.2 + p.r(i + 80)) + p.r(i + 160), k = frac(q), y = 330 - k * 210 * low * (.5 + p.r(i + 240) * .8); puff(g, x, y, (120 + p.r(i + 320) * 90) * (.6 + .4 * lim(u * 8)), i % 4 ? hot : red, .85 * a * (1 - k * .7), i, 95 + p.r(i + 400) * 60); }
    const b = lim(u * 16) * (1 - lim((u - .2) / .16)); for (let i = 0; i < 9; i++) dot(g, 170 + (i / 8 - .4) * R * 1.5, 270, 190, heat, .8 * b, 130);
  }
  if (u > .36 && u < 1.25) for (let i = 0; i < 90; i++) { const v = u - .36 - p.r(i) * .2, k = v / .65; if (k <= 0 || k >= 1) continue; const x = (p.r(i + 100) - .5) * W + Math.sin(v * 9 + i) * 20, y = 300 - (120 + p.r(i + 200) * 620) * out(k); dot(g, x, y, 9 + p.r(i + 300) * 7, hot, hump(k)); }
  if (u > .84) for (let j = 0; j < 9; j++) {
    const at = .86 + j * .055, v = u - at, off = 2.05 + p.r(j + 900) * .35; if (v < 0 || u > off + .45) continue; const x0 = -650 + j * 163, rise = out(v / .16), gone = lim((u - off) / .45), w = 105 + 45 * lim(v / .4), top = 340 - 760 * rise;
    dot(g, x0, 0, 210, red, .5 * (1 - gone), 620); for (let i = 0; i < 15; i++) { const q = u * (1.5 + p.r(i + j * 20)) + p.r(i + j * 20 + 200), k = frac(q), r = rand(Math.floor(q) * 9 + i + j * 31), y = 340 - k * 760; if (y < top) continue; const a = Math.min(1, (1 - k) * 4) * (1 - gone) * (r(4) < gone * 1.2 ? .2 : 1); puff(g, x0 + (r(1) - .5) * w * .9, y, w * (.8 + r(2) * .4), hot, .95 * a, i, w * 1.25); if (i % 4 === 0) dot(g, x0 + (r(3) - .5) * w * .5, y, w * .55, heat, .6 * a * lim(v * 3), w * 1.2); }
  }
}
/* fire flaring up from one spot until it fills the screen; it leaves upward. Over in half a second */
function flare(g, t, p) {
  const u = t - .19, blk = p.hue === "black", hot = blk ? [180, 90, 255] : p.hue ? p.c : [255, 214, 26], edge = blk ? [70, 10, 130] : p.hue ? p.c.map((v) => v * .55) : [255, 74, 12]; if (u < 0) return; const s = p.big, k = lim((u - .04) / .27), R = (70 + 430 * k * k * (3 - 2 * k)) * s, off = lim((u - .33) / .25), up = 90 * k + 620 * off * off, side = 1 - .62 * off, a = 1 - lim((u - .46) / .14);
  dot(g, 0, 20, 130 + R * .8, hot, .7 * lim(u / .04) * (1 - off));
  for (let i = 0; i < 46; i++) { const q = p.r(i + 300) * TAU, d = Math.sqrt(p.r(i + 340)), rim = d > .74, x = Math.cos(q) * d * R * side, y = Math.sin(q) * d * R * .92 - up * (.6 + p.r(i + 380) * .7) + 30; puff(g, x, y, (.42 + p.r(i + 420) * .3) * R + 30, rim ? edge : hot, (rim ? .7 : .95) * a * (off > p.r(i + 460) * 1.3 ? .25 : 1), i); }
  const w = lim((u - .06) / .12) * (1 - lim((u - .3) / .12)); dot(g, 0, -up * .5, R * .95, WHITE, 1.25 * w);
}
/* a blow that sends a wave out: lines from the middle, then a ring of light that runs off the screen, with chips flying */
function blast(g, t, p) {
  const u = t - .1; if (u < 0) return; const col = p.hue ? p.c : [255, 214, 226]; star(g, u, .2, 0, 0, 1000, 46, WHITE, p, 0, .3, 1.1);
  const v = u - .1; if (v > 0 && v < .4) { const R = 60 + 2600 * v, a = 1 - lim((v - .16) / .2), q = g.createRadialGradient(0, 0, Math.max(0, R - 170), 0, 0, R + 90); q.addColorStop(0, css(col, 0)); q.addColorStop(.52, css(col, .55 * a)); q.addColorStop(.66, css(WHITE, a)); q.addColorStop(1, css(col, 0)); g.fillStyle = q; g.fillRect(-1700, -900, 3400, 1800); for (let i = 0; i < 40; i++) { const b = p.r(i) * TAU, d = R * (.45 + p.r(i + 50) * .5); g.fillStyle = css([210, 205, 205], .22 * a); sliver(g, Math.cos(b) * d * .7, Math.sin(b) * d * .7, Math.cos(b) * d, Math.sin(b) * d, 16, 0); } }
  if (v > 0) for (let i = 0; i < 110; i++) { const b = p.r(i + 200) * TAU, d = (120 + p.r(i + 320) * 760) * out(v / .5), a = 1 - lim((v - .25) / .3); g.fillStyle = css(WHITE, a); const s = 3 + p.r(i + 440) * 5; g.fillRect(Math.cos(b) * d, Math.sin(b) * d * .8, s * 1.7, s * .7); }
}
/* something from the other side: violet smoke that boils up from the floor, and upright threads of light */
function haunt(g, t, p) {
  const env = lim(t * 1.6), c = p.c === INK.blue ? [120, 20, 255] : p.c, warm = [205, 30, 255]; for (let i = 0; i < 34; i++) { const q = t * (.34 + p.r(i) * .3) + p.r(i + 40), k = frac(q), r = rand(Math.floor(q) * 7 + i + p.seed); puff(g, (r(1) + r(2) - 1) * 470, 330 - k * 230 * (.5 + r(3) * .6), 120 + r(4) * 90, r(5) > .45 ? c : warm, .55 * hump(k) * env, i); }
  for (let i = 0; i < 26; i++) { const q = t * (.8 + p.r(i + 100) * .7) + p.r(i + 140), k = frac(q), r = rand(Math.floor(q) * 11 + i + p.seed), x = (r(1) - .5) * 720, y = 300 - k * 620, l = 130 + r(2) * 240, w = 3 + r(3) * r(4) * 26, a = hump(k) * env, f = g.createLinearGradient(0, y - l, 0, y + l); f.addColorStop(0, css(c, 0)); f.addColorStop(.5, css(w > 13 ? c : [232, 150, 255], (w > 13 ? .22 : .85) * a)); f.addColorStop(1, css(c, 0)); g.fillStyle = f; g.fillRect(x - w / 2, y - l, w, l * 2); }
}
// thin upright lines rushing past, for somebody who is falling or rising
function plunge(g, t, p) { const span = H + 1100; for (let i = 0; i < 34; i++) { const s = 2700 + p.r(i) * 1700, l = 230 + p.r(i + 50) * 330, o = t * s + p.r(i + 100) * span, turn = Math.floor(o / span), y = -H / 2 - 560 + o % span, x = (frac(p.r(i + 150) + turn * .379) - .5) * W; g.fillStyle = css([255, 236, 240], .42 + .5 * p.r(i + 200)); sliver(g, x, y, x, y + l, .8 + p.r(i + 250) * 1.9, 0); } }

/* ---- which name is what: the first line that fits wins ---- */
/* a spell's circle: two rings with writing between them, a square and a diamond that sticks out at four points, a smaller set inside */
function sigil(g, p) {
  const R = 215 * p.big, a = p.fade, c = p.c.map((v) => v * (p.c === INK.white ? 1 : .74)); g.save(); g.globalCompositeOperation = "source-over"; g.strokeStyle = g.fillStyle = css(c, .9 * a); g.lineJoin = "miter";
  const ring = (r, w) => { g.lineWidth = w; g.beginPath(); g.arc(0, 0, R * r, 0, TAU); g.stroke(); }, box = (r, w, q) => { g.lineWidth = w; g.beginPath(); for (let i = 0; i < 5; i++) { const b = (i / 4 + (q ? 0 : .125)) * TAU; g[i ? "lineTo" : "moveTo"](Math.cos(b) * R * r, Math.sin(b) * R * r); } g.stroke(); };
  // letters nobody can read: a few short strokes each
  const word = (n, at) => { g.lineWidth = 1.7; g.beginPath(); for (let i = 0; i < n; i++) { if (p.r(i + 30) < .16) continue; for (let j = 0; j < 3; j++) { const [x, y] = at((i + p.r(i * 3 + j + 60) * .8) / n, p.r(i * 5 + j)), [X, Y] = at((i + p.r(i * 4 + j + 200) * .8) / n, p.r(i * 6 + j + 9)); g.moveTo(x, y); g.lineTo(X, Y); } } g.stroke(); };
  ring(1, 3); ring(.965, 1.5); ring(.89, 3); ring(.86, 1.5); word(110, (k, h) => { const b = k * TAU, r = R * (.9 + .055 * h); return [Math.cos(b) * r, Math.sin(b) * r]; });
  box(.9, 2.4); box(.86, 1.3); box(.95, 2.4, 1); box(.9, 1.3, 1); box(.56, 2.4); box(.53, 1.3); box(.63, 2, 1); ring(.35, 3); ring(.31, 1.5); ring(.25, 1.5); box(.25, 2); box(.25, 2, 1); word(46, (k, h) => { const b = k * TAU, r = R * (.255 + .05 * h); return [Math.cos(b) * r, Math.sin(b) * r]; });
  for (let i = 0; i < 4; i++) { g.save(); g.rotate(i * TAU / 4); word(24, (k, h) => [(k - .5) * R * 1.1, -R * (.65 + .055 * h)]); g.beginPath(); g.moveTo(0, -R * 1.06); g.lineTo(R * .05, -R * .93); g.lineTo(R * .022, -R * .8); g.lineTo(0, -R * .74); g.lineTo(-R * .022, -R * .8); g.lineTo(-R * .05, -R * .93); g.fill(); g.restore(); }
  g.restore();
}
// a spell: the circle flashes up twice, the second time bigger
function circle(g, t, p) { if (!p.once) return ringed(g, t, p); for (const [d, R] of [[.18, .73], [1.18, .86]]) { const u = t - d; if (u > 0 && u < .85) (p.sign ? (q) => sigil(g, q) : (q) => ringed(g, u, q))({...p, big: p.big * R * (1 + .5 * into(u / .85)), fade: Math.min(1, u * 14) * (1 - into((u - .22) / .6))}); } }
const RULES = [
  [/yuga_clock/, "clock", {loop: 1, flat: 1, wide: 1, best: 5}], // its own file: clock.js
  // the moments that are nothing but an animation: moments.js
  [/talk_07_(02|negaposi)/, "rayshift", {sec: 5.4, best: 3, flat: 1, wide: 1}], [/zero_sail/, "zeroSail", {sec: 7, best: 4.6, flat: 1, wide: 1}], [/door_open/, "door", {sec: 10, best: 3.4, flat: 1, wide: 1}], [/marblebg/, "marble", {loop: 1, best: 1, flat: 1, wide: 1, under: 1}], [/light_wave(?!02)/, "lightWave", {sec: 6.4, best: .9, flat: 1, wide: 1}],
  [/alter_np02/, "lastBlow2", {sec: 1.8, best: .3, flat: 1, wide: 1}], [/alter_np/, "lastBlow", {sec: 8.4, best: 3, flat: 1, wide: 1}], [/rama_np/, "chakram", {sec: 5.6, best: 1.6, flat: 1, wide: 1}], [/command_light/, "answer", {sec: 6.6, best: 1.6, flat: 1, wide: 1}], [/golden_spark/, "goldSpark", {sec: 4, best: 2, flat: 1, wide: 1}], [/i_know02/, "watched", {loop: 1, best: 2.8, flat: 1, wide: 1}], [/security/, "camera", {loop: 1, best: 1, flat: 1, wide: 1}],
  [/chapterstart/, "chapterCard", {sec: 11.6, best: 9, flat: 1, wide: 1}], [/questcard_part1/, "sectionCard", {sec: 3.9, best: 2.6, flat: 1, wide: 1}], [/questcard_remnant/, "sectionCard", {sec: 5, best: 3.4, flat: 1, wide: 1}], [/questcard_avalon/, "sectionCard", {sec: 6.4, best: 4.4, flat: 1, wide: 1}], [/questcard|queststart/, "sectionCard", {sec: 6, best: 3, flat: 1, wide: 1}], [/chapterclear/, "clearCard", {sec: 7, best: 3.4, flat: 1, wide: 1}], [/spacetext/, "stars", {loop: 1, best: 2, flat: 1, wide: 1}],
  // one for one moment: rare.js
  [/blood_hunt/, "splatter", {sec: 9.2, best: 2, flat: 1, wide: 1}], [/blight_01/, "star", {loop: 1, best: 1, wide: 1}], [/bubble_fs/, "bubbles", {sec: 2.7, best: 1.4, flat: 1, wide: 1}], [/elevator_(up|down)/, "lift", {loop: 1, best: 1, flat: 1, wide: 1, under: 1}], [/light_wave02/, "sweepLight", {sec: .75, best: .14, flat: 1, wide: 1}],
  [/insect_blackout/, "eaten", {loop: 1, best: 3.6, flat: 1, wide: 1}], [/black_insect0[23]/, "swarm", {loop: 1, best: 3.4, flat: 1, wide: 1}], [/black_insect/, "devour", {loop: 1, best: 7, flat: 1, wide: 1}],
  [/valentinegift02/, "give", {sec: 3.6, best: 1.2, flat: 1, wide: 1}], [/valentinegift/, "gift", {sec: 3.6, best: 1.2, flat: 1, wide: 1}], [/valentine_brilliant/, "fondness", {loop: 1, best: 2, wide: 1}],
  [/ereshki0[123]/, "spears", {loop: 1, best: 3.2, flat: 1, wide: 1}], [/telop0[1-6]/, "countdown", {sec: 5.1, best: 3.6, flat: 1, wide: 1}], [/telop_fieldskill/, "notice", {sec: 5.1, best: 3, flat: 1, wide: 1}], [/zero_dive/, "spaceDive", {sec: 11.2, best: 5, flat: 1, wide: 1}],
  [/noise(?!02_fs)|film/, "static", {loop: 1}], [/sepia/, "sepia", {loop: 1}],
  [/talk_10(_|$)|scan(_|$)|adm_communication/, holo, {loop: 1, flat: 1, c: "blue"}],
  [/quickmove/, blink, {sec: .32}], [/kengeki/, clash, {sec: .9, c: "red"}], [/quick_slash/, flurry, {sec: .85, best: .36, c: "blue"}], [/ichimon/, blade([[0, 0, 0, 0, 760, 9, 0]]), {}],
  [/gram_slash_violet_02/, swath([[202.7, 0, 0, 0]]), {sec: .85, best: .27, dark: 1}], [/gram_slash_violet|v_slash02/, swath([[78, 0, -80, 0]]), {sec: .85, best: .27, dark: 1}], [/h_slash02/, swath([[204, 0, 0, -30]]), {sec: .85, best: .27, dark: 1}], [/gram_slash_01_fs/, sweep([[202.7, 0, 0, 0]]), {sec: .85, best: .27}],
  [/_v_slash|gram_slash/, sweep([[80, 0, -100, 0]]), {sec: .85, best: .27}], [/_h_slash/, sweep([[204, 0, 0, -30]]), {sec: .85, best: .27}], [/_x_slash|slash_dual/, sweep([[50, 0, 0, 0], [130, .12, 0, 0]]), {sec: .97, best: .38}],
  [/claw|fang/, blade([[62, 0, -110, 0, 300, 12, 70], [62, .03, 0, 0, 350, 14, 70], [62, .06, 110, 0, 300, 12, 70]]), {}], [/whip/, blade([[-38, 0, 0, 0, 620, 27, 90]]), {}], [/slash|dark_blade/i, sweep([[130, 0, 0, 0]]), {sec: .85, best: .27}],
  [/talk_41/, streaks, {loop: 1}], [/talk_40/, focus, {loop: 1}], [/rush_red/, rush, {loop: 1, thick: 1}], [/talk_43/, plunge, {loop: 1}], [/talk_42/, rush, {loop: 1}],
  [/impactlanding|avalon_landing/, land, {sec: 2.3, best: .75, flat: 1}], [/back_splash/, rays, {loop: 1}], [/blood_(stay|pile)/, stain, {loop: 1, flat: 1}], [/blood_rain/, fall, {sec: 5, rain: 1, c: "red"}], [/blood_spla|neck_blood|explosion_blood/, splash, {sec: 1, flat: 1, c: "red"}], [/water_splash|liquid_attack/, splash, {sec: 1, flat: 1, c: "blue"}],
  [/talk_12_/, hit, {sec: .5, side: 1, c: "red"}], [/talk_14/, burst, {sec: .5, best: .24, c: "white"}], [/talk_12|attack_splash|_strike_|GuardMagic/, hit, {sec: .55, c: "gold"}], [/blow/, blast, {sec: .85, best: .3}], [/talk_13/, hit, {sec: .6, big: 1.35, c: "white"}], [/talk_37/, hit, {sec: .4, big: .6, c: "gold"}],
  [/talk_29/, flare, {sec: .85, best: .42}], [/explosion|bombing|shelling|talk_35|talk_20|talk_07(_fs|$)/, boom, {sec: 2.25, best: .6, flat: 1}], [/beam_shot|_beam$/, beam, {sec: .9, c: "blue"}], [/shot_|muzzleflash|magicbullet/, shot, {sec: .5}], [/bolg_/, spear, {sec: .85, c: "red"}], [/rarrow/, incoming, {sec: 1.85, best: 1.26, c: "orange"}], [/throw|kushizashi|clash_arrow/, dart, {sec: .55, c: "orange"}], [/arrow/, arrow, {sec: 1.75, best: 1.27, c: "orange"}],
  [/thunder/, strike, {sec: .8, c: "blue"}], [/lightning_(03g|eds)/, storm, {sec: 2, c: "blue"}], [/lightning/, storm, {loop: 1, c: "blue"}],
  [/krm_aura/, aura, {sec: 2.6}], [/blk_fire|fire_kma/, flames, {loop: 1, c: "black"}], [/charge_(red|blu|ppl|rust|gld)/, blaze, {loop: 1}], [/talk_17/, pillar, {loop: 1, flat: 1}], [/talk_36/, glory, {loop: 1}], [/ophe_eye/, glint, {loop: 1, c: "red"}], [/aura|charge|kien|evil_spirits|suspicious|talk_(21|22|30|15|11|32|33)/, aura, {loop: 1, c: "blue"}],
  [/atomization/, motes, {sec: 2.4, c: "gold"}], [/cure|powerup|attack_buf|np_buf/, motes, {sec: 1.6, c: "green"}], [/valentine|glitter|diremond|stardust/, motes, {loop: 1, star: 1, wide: 1, c: "white"}], [/sparkle|starshine|brilliant|twinkle/, motes, {sec: 1.8, star: 1, c: "gold"}], [/talk_06_b3/, haunt, {loop: 1}], [/talk_06|ether_light/, motes, {loop: 1, c: "gold"}],
  [/sparks_fs/, ember, {loop: 1, wide: 1, c: "red"}], [/sparks/, ember, {loop: 1, quick: 1, c: "gold"}], [/embers02/, ember, {sec: 3, wide: 1, c: "orange"}], [/embers/, ember, {loop: 1, wide: 1, c: "orange"}], [/fire_wall/, inferno, {sec: 2.95, best: 1.5}], [/gouka/, flames, {sec: 3.2, wide: 1}], [/fire|surround_flames/, flames, {loop: 1}],
  [/rubble_smoke/, land, {sec: 2.3, best: .75, flat: 1}], [/rubble|collapse_room/, stones, {loop: 1, flat: 1}], [/crack|mirror_break|ckk_break/, crack, {loop: 1, flat: 1}],
  [/_pon$|gift_break|tamatebako/, poof, {sec: 1.1, flat: 1}], [/sand_dust_fast/, fog, {sec: 2, flat: 1, fast: 1, c: "sand"}], [/haboob|sand_dust|sand_geyser/, fog, {loop: 1, flat: 1, fast: 1, c: "sand"}], [/fog|mist|smoke|incense/, fog, {loop: 1, flat: 1}],
  [/snowstorm|blizzard/, fall, {loop: 1, fast: 1}], [/snow/, fall, {loop: 1}], [/sakura/, fall, {loop: 1, flat: 1, leaf: 1}], [/rain01/, fall, {loop: 1, rain: 1}],
  [/tornado/, twist, {sec: 1.8}], [/gale|aerial_wave/, wind, {sec: 1.2}], [/strongwind|gust|windstorm/, wind, {loop: 1}],
  [/voice02|shock_wave|water_spread/, rings, {sec: 1}], [/voice|pressure/, rings, {loop: 1}],
  [/CommandMantra/, seal, {sec: 1.4}], [/summon_failed/, null], [/summon/, circle, {loop: 1, c: "blue", points: 6}], [/spell/, circle, {sec: 2.1, best: .35, flat: 1, sign: 1, c: "purple"}], [/pentagram/, circle, {sec: 2.1, best: .35, flat: 1, c: "purple", points: 5}], [/taoism/, circle, {sec: 2.1, best: .35, flat: 1, c: "gold", points: 8}], [/barrier_white_once|barrier_ppl_once/, shield, {sec: 1.2, c: "white"}], [/barrier\d*_fs/, wall, {loop: 1, wide: 1, c: "blue"}], [/barrier|shield/, shield, {loop: 1, c: "blue"}],
  [/mgn_light|np_light|release/, rays, {sec: 1.6, c: "white"}], [/radiallight|noble_light|avalon_light|under_light|light_(loop|b|range)|spotlight|divine_light|lens_flare/, rays, {loop: 1, c: "gold"}],
];
/* ---- for "Enhanced" (enhance.js): when each drawing lands, how hard (p, 0 to 1), which way (a, in degrees), where (x, y from
   its middle), how long its light takes to fade (d), and what stays behind (k: spark, cut, fire, dust, light) ---- */
const HITS = new Map([
  [burst, [{t: .18, p: .5, k: "spark"}]], [hit, [{t: .02, p: .5, k: "spark"}]], [flare, [{t: .3, p: .8, k: "fire", d: .3}]], [blast, [{t: .16, p: .8, k: "spark", d: .26}]], [flurry, [{t: .33, p: .34, k: "spark", x: -128, y: -40}, {t: .42, p: .4, k: "spark", x: 418, y: 72}]], [inferno, [{t: .12, p: .45, k: "fire", y: 240, x: 170, d: .4}, {t: 1.1, p: .7, k: "fire", d: .9}]], [strike, [{t: .02, p: .8, k: "spark", a: 90, y: 200, d: .22}]],
  [clash, [{t: .29, p: .28, k: "spark", y: -53}, {t: .36, p: .32, k: "spark", x: 280, y: -34}, {t: .51, p: .34, k: "spark", x: -130}, {t: .61, p: .72, k: "cut", a: 155, x: -95, y: 15, cut: 1}]],
  [boom, [{t: .19, p: 1, k: "fire", d: .62}]], [land, [{t: .15, p: .9, k: "dust", a: 90, c: [205, 196, 184]}]], [pillar, [{t: .62, p: .7, k: "light", a: 90}]],
  [arrow, [{t: 1.23, p: .75, k: "spark", a: 149, x: -215, y: 190, cut: .7}]], [incoming, [{t: 1.29, p: 1, k: "spark", x: 200, y: 90, d: .3}]], [beam, [{t: .09, p: .6, k: "spark", a: 0, d: .4}]], [spear, [{t: .13, p: .7, k: "cut", a: 155, cut: 1}]],
  [shot, [0, .11, .22].map((t) => ({t: t + .01, p: .26, k: "spark"}))], [dart, [{t: .14, p: .45, k: "spark", a: 5}]], [splash, [{t: .03, p: .3}]], [seal, [{t: .5, p: .55, k: "light"}]], [rings, [{t: .05, p: .45}]], [circle, [{t: .2, p: .16, k: "light", ring: 0}, {t: 1.2, p: .22, k: "light", ring: 0}]],
]);
// what goes on burning lights up its surroundings: how much, and how restless
const GLOWS = new Map([[wall, [.3, .06]], [haunt, [.2, .12]], [blaze, [.34, .3]], [glory, [.26, .1]], [flames, [.34, .35]], [aura, [.2, .2]], [pillar, [.44, .2]], [storm, [.4, 1]], [rays, [.24, .1]], [ember, [.12, .3]], [ringed, [.2, .1]], [circle, [.2, .1]]]);
const landing = (o) => {
  const f = o.draw, l = f === boom && o.three ? [[-250, 30, 0], [230, -50, .22], [0, 10, .44]].map(([x, y, d]) => ({t: .19 + d, p: .75, k: "fire", d: .5, x: x, y: y})) : f.cuts ? f.cuts.map(([deg, d, x, y]) => ({t: f.lands + d, p: f.weight, k: "cut", a: deg, x: x, y: y, cut: 1})) : HITS.get(f) || [];
  return o.once ? l.map((h) => o.left && h.a != null && !f.cuts ? {...h, a: 180 - h.a} : h) : f === pillar ? l : [];
};
const known = new Map();
/* what a name means: {draw, sec, ...} or null when we have nothing for it */
function look(name) {
  if (known.has(name)) return known.get(name); let n = String(name || ""), o = null; const u = /^bit_(talk|shot|bolg|sepia|chapter|quest)/.test(n) && RULES.find(([r]) => r.test(n));
  if (u && u[1]) { const d = u[2], h = hue(n.replace(/^bit_/, ""), d.c || ""); o = {name: n, draw: u[1], once: !d.loop, sec: d.sec || (d.loop ? 1e9 : .5), best: d.best || 0, flat: !!d.flat || !!d.dark || h === "black", hue: h, c: INK[h] || INK.white, big: (d.big || 1) * (/_fs/.test(n) && !d.loop ? 1.5 : 1), wide: !!d.wide || /_fs/.test(n), full: /_fs|talk_4[0-3]|noise|sepia/.test(n) || !!d.wide, under: !!d.under, deep: /depth/.test(n), back: /_back|_bk$/.test(n), left: /_L(_|$)|rarrow|_l(_|$)|left/.test(n), side: !!d.side, up: /_U(_|$)/.test(n), three: /triple/.test(n), many: /rarrow/.test(n), star: !!d.star, quick: !!d.quick, fast: !!d.fast, rain: !!d.rain, leaf: !!d.leaf, thick: !!d.thick, points: d.points || 6, sign: !!d.sign, strong: /Low/.test(n) ? .7 : /Middle/.test(n) ? .85 : 1}; if (/talk_10_red_ai/.test(n)) { o.once = true; o.sec = 1.2; } if (/talk_10_red$/.test(n)) { o.once = true; o.sec = 1.2; } o.hits = landing(o); o.glow = o.once ? null : GLOWS.get(o.draw) || null; }
  if (o && /07_02_Long/.test(n)) o.sec = 11.4;
  known.set(name, o); return o;
}

/* television static, measured from the game: gray grain in uneven rows that hides a bit more than half of the picture */
let grain = null;
function fuzz(c, f) {
  const w = c.width, h = c.height, g = c.getContext("2d"), im = g.createImageData(w, h), d = new Uint32Array(im.data.buffer), t = f.c === INK.white || f.hue === "green" ? [1, 1, 1] : f.c.map((v) => .35 + v / 255 * .9);
  if (!grain) { grain = new Int8Array(65536 + 8192); for (let i = 0; i < grain.length; i++) grain[i] = Math.max(-120, Math.min(120, (Math.random() + Math.random() + Math.random() - 1.5) * 58)); }
  let r1 = 0, r2 = 0; for (let y = 0; y < h; y++) { const at = Math.random() * 65536 | 0, r0 = Math.random() + Math.random() - 1, row = 93 + (r0 + r1 * .8 + r2 * .4) * 30; r2 = r1; r1 = r0; for (let x = 0; x < w; x++) { const v = Math.max(0, Math.min(255, row + grain[at + (x & 8191)])); d[y * w + x] = 0x91000000 | (Math.min(255, v * t[2]) << 16) | (Math.min(255, v * t[1]) << 8) | Math.min(255, v * t[0]); } }
  g.putImageData(im, 0, 0);
}
/* an old photo: a brown wash, darker edges, thin scratches that wander, a speck of dust now and then */
function scratch(g, t, p) {
  g.globalCompositeOperation = "source-over"; for (let i = 0; i < 2; i++) { const x = (frac(p.r(i) + t * .021 * (i ? -1 : 1)) - .5) * W; g.fillStyle = "rgba(40,20,0,.2)"; g.fillRect(x, -H / 2, 1.8, H); }
  const n = Math.floor(t * 9), r = rand(n + p.seed); if (r(0) < .3) { g.strokeStyle = "rgba(40,20,4,.5)"; g.lineWidth = 1.6; const x = (r(1) - .5) * W, y = (r(2) - .5) * H; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + r(3) * 16, y - r(4) * 16, x + r(5) * 22, y + r(6) * 10); g.stroke(); }
}

/* a drawing for the stage: an element, and a way to bring it to a moment */
// far: an effect that stands to one side gets a canvas of twice the size, so that its edges stay off the screen
function make(f, seed, far) {
  const el = document.createElement("div"), c = document.createElement("canvas"); el.className = "fx"; el.append(c); el.dataset.fx = f.name; const p = {...f, seed: seed, r: rand(seed)}, own = f.draw === "clock", moment = typeof f.draw === "string" && window.FGL_MOMENTS ? window.FGL_MOMENTS.draw[f.draw] : null;
  if (f.draw === "static") { c.width = 448; c.height = 313; el.classList.add("static"); return {el: el, rate: 24, at: () => fuzz(c, f)}; }
  const big = far && f.once, z = own || (/Card$/.test(f.draw) && innerWidth * devicePixelRatio > 1300) ? 1.5 : big ? .625 : .75; c.width = 1344 * z; c.height = Math.round(628 * z); const g = c.getContext("2d"); if (f.draw === "sepia") el.classList.add("sepia"); else if (!f.flat) el.classList.add("add"); if (big) el.classList.add("far");
  return {el: el, rate: f.once || own ? 60 : 30, at(t) { g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.clearRect(0, 0, c.width, c.height); g.setTransform(z, 0, 0, z, c.width / 2, c.height / 2); if (p.mx) g.scale(p.mx, p.my); g.globalCompositeOperation = "lighter"; (f.draw === "sepia" ? scratch : own ? window.FGL_CLOCK.draw : moment || f.draw)(g, t, p); }, turn(x, y) { p.mx = x; p.my = y; }};
}
/* fire, smoke and dust are made of tinted clouds, and tinting the first ones takes a tenth of a second. A scene that is going to
   need them gets them ready beforehand, a little at a time. */
const warmed = new Set();
function warm(names) {
  const jobs = []; names.forEach((n) => { const l = look(n); if (l && l.draw === "clock") return window.FGL_CLOCK.warm(n); if (l && typeof l.draw === "string" && window.FGL_MOMENTS && !warmed.has(l.draw)) { warmed.add(l.draw); jobs.push(...window.FGL_MOMENTS.slow(l.draw)); } if (!l || warmed.has(n) || ![boom, flare, land, pillar, inferno, haunt].includes(l.draw)) return; warmed.add(n); const x = make(l, 1, true); for (let t = .16; t < (l.once ? l.sec : 1); t += .05) jobs.push(() => x.at(t)); });
  const next = () => { const j = jobs.shift(); if (j) { j(); setTimeout(next, 24); } }; next();
}
window.FGL_FX = {look: look, add: (l) => { RULES.unshift(...l); known.clear(); }, make: make, warm: warm, tools: {dot: dot, puff: puff, sliver: sliver, css: css, rand: rand, frac: frac, lim: lim, INK: INK, H: H, W: W}};
})();
