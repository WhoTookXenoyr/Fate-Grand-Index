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

const INK = {white: [235, 244, 255], red: [255, 52, 40], blue: [70, 150, 255], gold: [255, 196, 70], orange: [255, 132, 36], purple: [176, 84, 255], green: [96, 240, 130], pink: [255, 130, 190], teal: [80, 240, 225], black: [12, 6, 20], sand: [196, 160, 110], blood: [150, 6, 14], gray: [150, 150, 156]};
const HUE = [[/blk|black|_bk(_|$)|krm|shadow|dark/, "black"], [/violet|ppl|purple|\d+p(_|$)/, "purple"], [/gold|gld|yellow|_gl(_|$)|\d+y(_|$)|_ye$|ye$/, "gold"], [/orange|or$/, "orange"], [/pink|sakura/, "pink"], [/green|\d+g(_|$)|ele\d/, "green"], [/blue|blu(_|$)|_b\d?$|_bl(_|$)|\d+be?(_|$)/, "blue"], [/red|\d+r(_|$)|_r(_|$)|\d+re$|br$/, "red"], [/\d+t(_|$)/, "teal"], [/white|wht|wh$|_w(_|$)|platinum/, "white"], [/sand|haboob/, "sand"]];
const hue = (n, or) => { const h = HUE.find(([r]) => r.test(n)); return h ? h[1] : or; };

/* a soft round light, made once for each color */
const blobs = new Map();
function blob(c) {
  const key = c.join(); if (blobs.has(key)) return blobs.get(key);
  const s = document.createElement("canvas"); s.width = s.height = 128; const g = s.getContext("2d"), r = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  r.addColorStop(0, css(c, 1)); r.addColorStop(.25, css(c, .62)); r.addColorStop(.6, css(c, .16)); r.addColorStop(1, css(c, 0)); g.fillStyle = r; g.fillRect(0, 0, 128, 128); blobs.set(key, s); return s;
}
const dot = (g, x, y, r, c, a, ry) => { if (a <= .004 || r <= 0) return; g.globalAlpha = Math.min(1, a); g.drawImage(blob(c), x - r, y - (ry || r), r * 2, (ry || r) * 2); g.globalAlpha = 1; };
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
const blade = (list) => (g, t, p) => { list.forEach(([deg, delay, x, y, l, w, b]) => cut(g, t - delay, {r: deg * DEG * (p.left ? -1 : 1) + (p.left ? Math.PI : 0), x: x, y: y, l: l * p.big, w: w, b: b, c: p.c})); };

function sparks(g, t, p, n, far, x, y) {
  for (let i = 0; i < n; i++) { const r = p.r(i * 3), a = p.side ? (r - .5) * 1.5 + (p.left ? Math.PI : 0) : r * TAU, k = t / (.28 + p.r(i * 3 + 1) * .4); if (k >= 1) continue; const d = far * (.35 + p.r(i * 3 + 2) * .8), u = out(k) * d, v = out(k - .16) * d, gy = 90 * k * k; g.strokeStyle = css(i % 3 ? p.c : [255, 255, 255], 1 - k); g.lineWidth = 3.2 * (1 - k * .6); g.beginPath(); g.moveTo(x + Math.cos(a) * u, y + Math.sin(a) * u + gy); g.lineTo(x + Math.cos(a) * v, y + Math.sin(a) * v + gy); g.stroke(); }
}
/* a blow landing: a white flash, spikes, a ring, and sparks flying off */
function hit(g, t, p) {
  const k = t / p.sec, s = p.big, a = 1 - into(k * 1.25); dot(g, 0, 0, 230 * s * (.5 + out(k * 2) * .6), p.c, a * .9); dot(g, 0, 0, 120 * s, [255, 255, 255], 1 - k * 3.2);
  for (let i = 0; i < 16; i++) { const r = p.side ? (p.r(i) - .5) * 1.7 + (p.left ? Math.PI : 0) : (i + p.r(i) * .8) / 16 * TAU, d = (130 + p.r(i + 20) * 210) * s, f = out(k * 3.4), b = into(k * 1.9); if (b < 1) { g.fillStyle = css(i % 2 ? [255, 255, 255] : p.c, .85 * a); sliver(g, Math.cos(r) * d * b, Math.sin(r) * d * b, Math.cos(r) * d * f, Math.sin(r) * d * f, 7 * s * (1 - b), 0); } }
  g.strokeStyle = css(p.c, .7 * (1 - lim(k * 1.6))); g.lineWidth = 10 * s * (1 - lim(k * 1.5)); g.beginPath(); g.arc(0, 0, 40 + out(k * 1.4) * 210 * s, 0, TAU); g.stroke(); sparks(g, t, p, 26, 330 * s, 0, 0);
}
/* something heavy comes down: dust runs out over the ground to both sides */
function land(g, t, p) {
  const k = t / p.sec, y = 170; g.globalCompositeOperation = "source-over";
  for (let i = 0; i < 64; i++) { const l = i % 2 ? 1 : -1, q = lim(k * (1.1 + p.r(i) * .5)), d = out(q) * (120 + p.r(i + 40) * 520), up = p.r(i + 80) * 170 * out(q); dot(g, l * d, y - up * (1 - d / 900), 50 + 110 * q + p.r(i + 9) * 40, i % 3 ? [206, 198, 186] : [150, 142, 132], .8 * (1 - q * q) * lim(t * 14), 44 + 80 * q); }
  g.globalCompositeOperation = "lighter"; dot(g, 0, y, 380 * out(k * 3), [255, 246, 225], .8 * (1 - lim(k * 3)), 70); sparks(g, t, p, 18, 360, 0, y - 10);
}
/* a ball of fire that turns to smoke; a triple one goes off in three places */
function boom(g, t, p) {
  const at = p.three ? [[-230, 60, 0], [210, -40, .16], [0, 20, .32]] : [[0, 0, 0]], fire = p.hue === "blue" ? [[210, 235, 255], [70, 150, 255], [24, 40, 110]] : p.hue === "black" ? [[190, 120, 255], [40, 14, 60], [8, 4, 14]] : p.hue === "purple" ? [[240, 210, 255], [170, 80, 255], [50, 16, 80]] : p.hue === "red" ? [[255, 210, 180], [240, 40, 26], [70, 6, 10]] : [[255, 240, 190], [255, 138, 36], [66, 44, 38]];
  at.forEach(([x, y, d], n) => {
    const u = t - d; if (u < 0) return; const k = lim(u / (p.sec - (p.three ? .32 : 0))), s = p.big * (p.three ? .72 : 1);
    g.globalCompositeOperation = "source-over"; for (let i = 0; i < 22; i++) { const a = p.r(i + n * 50) * TAU, q = out(k * 1.5) * (60 + p.r(i + n * 50 + 25) * 190) * s; dot(g, x + Math.cos(a) * q, y + Math.sin(a) * q * .8 - k * 60, (60 + 110 * out(k * 2)) * s, fire[2], .55 * hump(k * .9 + .1)); }
    g.globalCompositeOperation = p.hue === "black" ? "source-over" : "lighter"; for (let i = 0; i < 20; i++) { const a = p.r(i + n * 70) * TAU, q = out(k * 2.4) * (30 + p.r(i + n * 70 + 25) * 150) * s; dot(g, x + Math.cos(a) * q, y + Math.sin(a) * q * .85 - k * 40, (80 + p.r(i) * 60) * s * (.5 + out(k * 3) * .6), fire[1], .55 * (1 - lim(k * 1.7))); }
    g.globalCompositeOperation = "lighter"; dot(g, x, y, 250 * s * out(u / .09), fire[0], 1 - lim(u / .3)); g.save(); g.translate(x, y); sparks(g, u, {...p, c: fire[1]}, 22, 420 * s, 0, 0); g.restore();
  });
}
/* the lines of a comic: all pointing at the middle, or rushing past */
function focus(g, t, p) {
  const f = Math.floor(t * 14), r = rand(f + p.seed * 9), dark = p.hue === "black"; if (dark) g.globalCompositeOperation = "source-over"; g.fillStyle = css(dark ? INK.black : p.hue === "red" ? INK.red : [255, 255, 255], .62); g.beginPath();
  for (let i = 0; i < 96; i++) { const a = (i + r(i)) / 96 * TAU, w = .004 + r(i + 200) * .016, k = .5 + r(i + 400) * .42, x = 720, y = 400; g.moveTo(Math.cos(a) * x * k, Math.sin(a) * y * k); g.lineTo(Math.cos(a - w) * 1000, Math.sin(a - w) * 1000); g.lineTo(Math.cos(a + w) * 1000, Math.sin(a + w) * 1000); } g.fill();
}
function rush(g, t, p) {
  const n = p.thick ? 60 : 44; for (let i = 0; i < n; i++) { const s = 2600 + p.r(i) * 2600, l = 320 + p.r(i + 100) * 620, x = W / 2 + l - ((t * s + p.r(i + 200) * (W + l * 2)) % (W + l * 2)), y = (p.r(i + 300 + Math.floor((t * s + p.r(i + 200) * (W + l * 2)) / (W + l * 2)) * 7) - .5) * H; g.fillStyle = css(i % 4 ? [255, 255, 255] : p.c, (p.thick ? .5 : .34) + p.r(i + 50) * .2); sliver(g, x, y, x - l, y, .8 + p.r(i + 400) * (p.thick ? 5 : 2.6), 0); }
}
function dash(g, t, p) {
  const k = t / p.sec; for (let i = 0; i < 30; i++) { const d = p.r(i) * .3, u = lim((k - d) / .55), y = (p.r(i + 40) - .5) * 520, l = i % 2 ? 1 : -1, x0 = l * (-620 + out(u) * 1240), x1 = l * (-620 + into(u) * 1240); g.fillStyle = css([255, 255, 255], .8 * hump(u)); sliver(g, x0, y, x1, y, 1.2 + p.r(i + 80) * 4.5, 0); } dot(g, 0, 0, 520, p.c, .32 * hump(k), 300);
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
/* power being gathered: everything is pulled into one point */
function gather(g, t, p) { const env = Math.min(1, t * 3); for (let i = 0; i < 54; i++) { const u = t * (1 + p.r(i) * .8) + p.r(i + 60), k = frac(u), r = rand(Math.floor(u) * 3 + i + p.seed), a = r(1) * TAU + k * .9, d = (150 + r(2) * 300) * (1 - into(k)); g.fillStyle = css(i % 4 ? p.c : [255, 255, 255], .85 * hump(k) * env); sliver(g, Math.cos(a) * d, Math.sin(a) * d, Math.cos(a - .12) * (d + 46), Math.sin(a - .12) * (d + 46), 2.4, 0); } const b = 1 + .12 * Math.sin(t * 21); dot(g, 0, 0, 190 * b * env, p.c, .75 * env); dot(g, 0, 0, 70 * b * env, [255, 255, 255], env); }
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
  const cols = p.hue === "blue" ? [[30, 70, 220], [90, 170, 255], [220, 240, 255]] : p.hue === "black" ? [[14, 6, 22], [60, 20, 90], [130, 60, 190]] : p.hue === "purple" ? [[90, 20, 160], [180, 90, 255], [245, 220, 255]] : [[205, 42, 12], [255, 128, 28], [255, 226, 130]], w = p.wide ? W : 420, env = Math.min(1, t * 4) * (p.once ? lim((p.sec - t) * 2) : 1); if (p.hue === "black") g.globalCompositeOperation = "source-over";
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
function arrow(g, t, p) { const l = p.left ? -1 : 1, n = p.many ? 5 : 1; for (let i = 0; i < n; i++) { const u = (t - i * .05) / .2; if (u < 0) continue; const f = out(u), b = into((u - .5) / .9), y = n > 1 ? (p.r(i) - .5) * 300 : 0; if (b < 1) lit(g, l * (-700 + f * 760), y - 60 + f * 60, l * (-700 + b * 760), y - 60 + b * 60, 5, 0, p.c, 1 - b); if (u > .7) { g.save(); g.translate(l * 60, y); hit(g, (u - .7) * .2, {...p, sec: .4, big: n > 1 ? .4 : .7}); g.restore(); } } }
function beam(g, t, p) { const k = t / p.sec, w = 62 * hump(Math.min(1, k * 1.15)) * (1 + .12 * Math.sin(t * 60)), f = out(k * 5); for (const [m, c, a] of [[3.2, p.c, .18], [1.9, p.c, .4], [1.15, p.c, .8], [.6, [255, 255, 255], 1]]) { const v = w * m, q = g.createLinearGradient(0, -v, 0, v); q.addColorStop(0, css(c, 0)); q.addColorStop(.5, css(c, a)); q.addColorStop(1, css(c, 0)); g.fillStyle = q; g.fillRect(-W / 2, -v, W * f, v * 2); } sparks(g, t, p, 24, 460, 0, 0); }
// a cursed red spear: one hard line from corner to corner, with thorns of light around it
function spear(g, t, p) { const f = out(t / .16), b = into((t - .35) / .4), a = 1 - b; lit(g, 640 - 1280 * b, -300 + 600 * b, 640 - 1280 * f, -300 + 600 * f, 17 * (1 - b * .6), 0, p.c, a); for (let i = 0; i < 18; i++) { const k = p.r(i); if (k > f || k < b) continue; const x = 640 - 1280 * k, y = -300 + 600 * k, q = p.r(i + 20) * TAU, l = 40 + p.r(i + 40) * 170 * out((t - k * .16) / .2); lit(g, x, y, x + Math.cos(q) * l, y + Math.sin(q) * l, 3, 14, p.c, a * .8); } }
/* a circle of magic, drawn stroke by stroke while it turns */
function circle(g, t, p) {
  const k = p.once ? t / p.sec : 0, env = p.once ? Math.min(1, t * 5) * (1 - into((k - .55) / .45)) : Math.min(1, t * 2), R = 215 * p.big * (.85 + .15 * out(t * 2.5)), grow = out(t * 2.2); g.save(); dot(g, 0, 0, R * 1.7, p.c, .35 * env); g.strokeStyle = css(p.c, .95 * env); g.shadowColor = css(p.c, env); g.shadowBlur = 14;
  for (const [r, w] of [[1, 5], [.9, 2], [.6, 3]]) { g.lineWidth = w; g.beginPath(); g.arc(0, 0, R * r, -Math.PI / 2, -Math.PI / 2 + TAU * grow); g.stroke(); }
  const n = p.points; g.rotate(t * .5); g.lineWidth = 3; g.beginPath(); for (let i = 0; i <= n; i++) { const a = i * (n % 2 ? (n - 1) / 2 : 2) / n * TAU - Math.PI / 2; g[i ? "lineTo" : "moveTo"](Math.cos(a) * R * .9, Math.sin(a) * R * .9); } if (n === 6) for (let i = 0; i <= 3; i++) { const a = (i * 2 + 1) / 6 * TAU - Math.PI / 2; g[i ? "lineTo" : "moveTo"](Math.cos(a) * R * .9, Math.sin(a) * R * .9); } g.stroke();
  g.rotate(-t * 1.1); g.lineWidth = 4; for (let i = 0; i < 24; i++) { const a = i / 24 * TAU; g.beginPath(); g.moveTo(Math.cos(a) * R * .92, Math.sin(a) * R * .92); g.lineTo(Math.cos(a) * R * (i % 3 ? .955 : .985), Math.sin(a) * R * (i % 3 ? .955 : .985)); g.stroke(); } g.restore();
}
// a Command Spell being used: three strokes light up, then burn away
function seal(g, t, p) { const env = Math.min(1, t * 6) * (1 - into((t / p.sec - .5) / .5)), s = 1 + out((t - .5) / .5) * .35; dot(g, 0, 0, 420 * s, INK.red, .5 * env); [[-1, 0], [1, 0], [0, 1]].forEach(([l, mid], i) => { const k = out((t - i * .09) * 5); if (k > 0) lit(g, l * 60 * s, 150 * s, l * (mid ? 0 : 120) * s, (150 - 330 * k) * s, mid ? 15 : 12, l * 90, INK.red, env); }); sparks(g, t - .5 < 0 ? 9 : t - .5, {...p, c: INK.red}, 26, 380, 0, 0); }
function shield(g, t, p) { const env = p.once ? Math.min(1, t * 8) * (1 - into((t / p.sec - .4) / .6)) : Math.min(1, t * 4), R = 270; dot(g, 0, 0, R * 1.25, p.c, .28 * env); g.lineWidth = 2; for (let y = -6; y <= 6; y++) for (let x = -5; x <= 5; x++) { const cx = (x + (y & 1) / 2) * 54, cy = y * 47, d = Math.hypot(cx, cy) / R; if (d > 1) continue; const a = env * (.16 + d * .5) * (.75 + .25 * Math.sin(t * 5 - d * 7)); g.strokeStyle = css(p.c, a); g.beginPath(); for (let i = 0; i < 6; i++) { const q = i / 6 * TAU + Math.PI / 6; g[i ? "lineTo" : "moveTo"](cx + Math.cos(q) * 30, cy + Math.sin(q) * 30); } g.closePath(); g.stroke(); } g.lineWidth = 5; g.strokeStyle = css(p.c, .9 * env); g.beginPath(); g.arc(0, 0, R, 0, TAU); g.stroke(); }
function stones(g, t, p) { g.globalCompositeOperation = "source-over"; for (let i = 0; i < 44; i++) { const v = .9 + p.r(i) * .7, u = t * v + p.r(i + 50) - .9, k = frac(u); if (u < 0) continue; const r = rand(Math.floor(u) * 3 + i + p.seed), x = (r(1) - .5) * W, y = -H / 2 - 40 + into(k) * (H + 80) + k * 60, s = 5 + r(2) * r(3) * 44, q = t * (r(4) - .5) * 9; g.fillStyle = css([[70, 64, 60], [96, 88, 82], [50, 46, 46]][i % 3], .96); g.beginPath(); for (let j = 0; j < 6; j++) { const a = j / 6 * TAU + q, d = s * (.7 + r(j + 6) * .5); g[j ? "lineTo" : "moveTo"](x + Math.cos(a) * d, y + Math.sin(a) * d); } g.fill(); } fog(g, t, {...p, hue: "sand", side: true, fast: false}); }
function crack(g, t, p) { const f = out(t * 5); g.lineJoin = "miter"; for (const [w, c] of [[5, "rgba(10,12,20,.6)"], [2, "rgba(255,255,255,.92)"]]) { g.globalCompositeOperation = "source-over"; g.strokeStyle = c; g.lineWidth = w; for (let i = 0; i < 15; i++) { let a = (i + p.r(i) * .7) / 15 * TAU, x = 0, y = 0; g.beginPath(); g.moveTo(0, 0); for (let j = 0; j < 7; j++) { a += (p.r(i * 7 + j) - .5) * .7; const l = (24 + p.r(i * 9 + j) * 100) * f; x += Math.cos(a) * l; y += Math.sin(a) * l; g.lineTo(x, y); } g.stroke(); } } }

/* ---- which name is what: the first line that fits wins ---- */
const X = [[45, 0, 0, 0, 520, 15, 40], [135, .1, 0, 0, 520, 15, -40]], ALL = [...Array(9)].map((_, i) => { const r = rand(i + 3); return [r(1) * 180, i * .055, (r(2) - .5) * 520, (r(3) - .5) * 260, 300 + r(4) * 200, 9, (r(5) - .5) * 120]; });
const RULES = [
  [/noise(?!02_fs)|film/, "static", {loop: 1}], [/sepia/, "sepia", {loop: 1}],
  [/talk_10(_|$)|scan(_|$)|adm_communication/, holo, {loop: 1, c: "blue"}],
  [/quickmove/, dash, {sec: .5}], [/kengeki/, blade(ALL), {sec: 1}],
  [/_v_slash01/, blade([[90, 0, 0, 0, 360, 17, 50]]), {}], [/_v_slash/, blade([[78, 0, 0, 0, 380, 17, -60]]), {}], [/_h_slash01/, blade([[0, 0, 0, 0, 600, 16, 46]]), {}], [/_h_slash/, blade([[180, 0, 0, 0, 620, 16, 60]]), {}],
  [/_x_slash|slash_dual/, blade(X), {sec: .7}], [/ichimon/, blade([[0, 0, 0, 0, 760, 9, 0]]), {}], [/quick_slash/, blade([[-32, 0, 0, 0, 480, 9, 60], [24, .07, 0, 0, 480, 8, -60]]), {sec: .6}],
  [/claw|fang/, blade([[62, 0, -110, 0, 300, 12, 70], [62, .03, 0, 0, 350, 14, 70], [62, .06, 110, 0, 300, 12, 70]]), {}], [/gram_slash|dark_blade|flame_slash|zero_slash2?$|whip/, blade([[-38, 0, 0, 0, 620, 27, 90]]), {}], [/slash/i, blade([[-40, 0, 0, 0, 500, 16, 60]]), {}],
  [/talk_40|talk_41/, focus, {loop: 1}], [/talk_43|rush_red/, rush, {loop: 1, thick: 1}], [/talk_42/, rush, {loop: 1}],
  [/impactlanding|avalon_landing/, land, {sec: 1.5}], [/back_splash/, rays, {loop: 1}], [/blood_(stay|pile)/, stain, {loop: 1}], [/blood_rain/, fall, {sec: 5, rain: 1, c: "red"}], [/blood_spla|neck_blood|explosion_blood/, splash, {sec: 1, c: "red"}], [/water_splash|liquid_attack/, splash, {sec: 1, c: "blue"}],
  [/talk_12_/, hit, {sec: .5, side: 1, c: "red"}], [/talk_(12|14)|attack_splash|_strike_|GuardMagic/, hit, {sec: .55, c: "gold"}], [/talk_13|blow/, hit, {sec: .6, big: 1.35, c: "white"}], [/talk_37/, hit, {sec: .4, big: .6, c: "gold"}],
  [/explosion|bombing|shelling|talk_35|talk_20|talk_29|talk_07(_fs|$)/, boom, {sec: 1.2, big: 1.35}], [/beam_shot|_beam$/, beam, {sec: .9, c: "blue"}], [/shot_|muzzleflash|magicbullet/, shot, {sec: .5}], [/bolg_/, spear, {sec: .85, c: "red"}], [/rarrow|arrow|throwing|kushizashi/, arrow, {sec: .55, c: "orange"}],
  [/thunder/, strike, {sec: .8, c: "blue"}], [/lightning_(03g|eds)/, storm, {sec: 2, c: "blue"}], [/lightning/, storm, {loop: 1, c: "blue"}],
  [/krm_aura/, aura, {sec: 2.6}], [/blk_fire|fire_kma/, flames, {loop: 1, c: "black"}], [/charge_(red|blu|ppl|rust|gld)/, gather, {loop: 1}], [/aura|charge|kien|evil_spirits|suspicious|talk_(17|21|22|36|30|15|11|32|33)/, aura, {loop: 1, c: "blue"}],
  [/atomization/, motes, {sec: 2.4, c: "gold"}], [/cure|powerup|attack_buf|np_buf/, motes, {sec: 1.6, c: "green"}], [/valentine|glitter|diremond|stardust/, motes, {loop: 1, star: 1, wide: 1, c: "white"}], [/sparkle|starshine|brilliant|twinkle/, motes, {sec: 1.8, star: 1, c: "gold"}], [/talk_06|ether_light/, motes, {loop: 1, c: "gold"}],
  [/sparks/, ember, {loop: 1, quick: 1, c: "gold"}], [/embers02/, ember, {sec: 3, wide: 1, c: "orange"}], [/embers/, ember, {loop: 1, wide: 1, c: "orange"}], [/fire_wall|gouka/, flames, {sec: 3.2, wide: 1}], [/fire|surround_flames/, flames, {loop: 1}],
  [/rubble_smoke/, land, {sec: 1.6}], [/rubble|collapse_room/, stones, {loop: 1}], [/crack|mirror_break|ckk_break/, crack, {loop: 1}],
  [/_pon$|gift_break|tamatebako/, poof, {sec: 1.1}], [/sand_dust_fast/, fog, {sec: 2, fast: 1, c: "sand"}], [/haboob|sand_dust|sand_geyser/, fog, {loop: 1, fast: 1, c: "sand"}], [/fog|mist|smoke|incense/, fog, {loop: 1}],
  [/snowstorm|blizzard/, fall, {loop: 1, fast: 1}], [/snow/, fall, {loop: 1}], [/sakura/, fall, {loop: 1, leaf: 1}], [/rain01/, fall, {loop: 1, rain: 1}],
  [/tornado/, twist, {sec: 1.8}], [/gale|aerial_wave/, wind, {sec: 1.2}], [/strongwind|gust|windstorm/, wind, {loop: 1}],
  [/voice02|shock_wave|water_spread/, rings, {sec: 1}], [/voice|pressure/, rings, {loop: 1}],
  [/CommandMantra/, seal, {sec: 1.4}], [/summon_failed/, null], [/summon/, circle, {loop: 1, c: "blue", points: 6}], [/pentagram|spell/, circle, {sec: 1.5, c: "purple", points: 5}], [/taoism/, circle, {sec: 1.5, c: "gold", points: 8}], [/barrier_white_once|barrier_ppl_once/, shield, {sec: 1.2, c: "white"}], [/barrier|shield/, shield, {loop: 1, c: "blue"}],
  [/mgn_light|np_light|release/, rays, {sec: 1.6, c: "white"}], [/radiallight|noble_light|avalon_light|under_light|light_(loop|b|range)|spotlight|divine_light|lens_flare/, rays, {loop: 1, c: "gold"}],
];
const known = new Map();
/* what a name means: {draw, sec, ...} or null when we have nothing for it */
function look(name) {
  if (known.has(name)) return known.get(name); let n = String(name || ""), o = null; const u = /^bit_(talk|shot|bolg|sepia)/.test(n) && RULES.find(([r]) => r.test(n));
  if (u && u[1]) { const d = u[2], h = hue(n.replace(/^bit_/, ""), d.c || ""); o = {name: n, draw: u[1], once: !d.loop, sec: d.sec || (d.loop ? 1e9 : .5), hue: h, c: INK[h] || INK.white, big: (d.big || 1) * (/_fs/.test(n) && !d.loop ? 1.5 : 1), wide: !!d.wide || /_fs/.test(n), full: /_fs|talk_4[0-3]|noise|sepia/.test(n) || !!d.wide, deep: /depth/.test(n), back: /_back|_bk$/.test(n), left: /_L(_|$)|rarrow|_l(_|$)|left/.test(n), side: !!d.side, up: /_U(_|$)/.test(n), three: /triple/.test(n), many: /rarrow/.test(n), star: !!d.star, quick: !!d.quick, fast: !!d.fast, rain: !!d.rain, leaf: !!d.leaf, thick: !!d.thick, points: d.points || 6, strong: /Low/.test(n) ? .7 : /Middle/.test(n) ? .85 : 1}; if (/talk_10_red_ai/.test(n)) { o.once = true; o.sec = 1.2; } if (/talk_10_red$/.test(n)) { o.once = true; o.sec = 1.2; } }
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
function make(f, seed) {
  const el = document.createElement("div"), c = document.createElement("canvas"); el.className = "fx"; el.append(c); el.dataset.fx = f.name; const p = {...f, seed: seed, r: rand(seed)};
  if (f.draw === "static") { c.width = 448; c.height = 313; el.classList.add("static"); return {el: el, rate: 24, at: () => fuzz(c, f)}; }
  c.width = 1008; c.height = 471; const g = c.getContext("2d"); if (f.draw === "sepia") el.classList.add("sepia");
  return {el: el, rate: f.once ? 60 : 30, at(t) { g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.clearRect(0, 0, c.width, c.height); g.setTransform(.75, 0, 0, .75, c.width / 2, c.height / 2); if (p.mx) g.scale(p.mx, p.my); g.globalCompositeOperation = "lighter"; (f.draw === "sepia" ? scratch : f.draw)(g, t, p); }, turn(x, y) { p.mx = x; p.my = y; }};
}
window.FGL_FX = {look: look, make: make};
})();
