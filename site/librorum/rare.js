/* Fate/Grand Librorum: animations the story uses once or twice, each for one moment. They aren't on Atlas Academy either; these
   are our own drawings of something like them, timed from playthroughs. Same rules as moments.js. */
(() => {
"use strict";
const M = window.FGL_MOMENTS, {dot, puff, sliver, css, rand, frac, lim} = window.FGL_FX.tools, {ramp, out, into, soft, hump, mix, over, add, fill, keep, paint, noise, pixels, shades, swirl, tunnel, FONT, WHITE, TAU} = M.tools;

/* a splash that stays on the screen: it bursts out of the lower right, hangs there, then glows and burns away */
const drops = (part) => keep("drops" + part, () => paint(1344, 628, (g) => {
  const r = rand(77 + part); let n = 0; const q = () => r(n++); g.translate(672, 314); g.fillStyle = "#fff";
  const blot = (x, y, s, arms) => { g.beginPath(); const a = q() * 9, b = q() * 9; for (let i = 0; i < 44; i++) { const w = i / 44 * TAU, d = s * (.82 + .16 * Math.sin(w * 3 + a) + .12 * Math.sin(w * 7 + b) + (q() > .84 ? arms * q() : 0)); g[i ? "lineTo" : "moveTo"](x + Math.cos(w) * d * 1.1, y + Math.sin(w) * d * .9); } g.fill(); };
  const lump = (x, y, s) => { if (s < 64) { g.beginPath(); g.ellipse(x, y, s * .72, s * (.42 + .22 * q()), .5 + .5 * q(), 0, TAU); g.fill(); } for (let i = 0; i < (s < 64 ? 2 : 9); i++) { const w = q() * TAU, d = s * q() * .9; g.beginPath(); g.ellipse(x + Math.cos(w) * d * 1.3, y + Math.sin(w) * d * .8, s * (.25 + .4 * q()), s * (.2 + .3 * q()), w, 0, TAU); g.fill(); } for (let i = 0; i < 16; i++) { const w = q() * TAU, d = s * (1 + q() * .9), z = s * (.04 + .13 * q() * q()); g.beginPath(); g.ellipse(x + Math.cos(w) * d * 1.3, y + Math.sin(w) * d * .8, z * 1.5, z, w, 0, TAU); g.fill(); } };
  if (part === 0) [[395, 205, 118], [560, 120, 84], [180, 215, 78], [300, 80, 62], [610, 262, 92], [455, 20, 44], [60, 262, 44], [150, 60, 36], [590, -20, 34], [240, 292, 60], [330, -40, 26], [-150, -40, 40], [-380, -180, 44], [-560, -60, 28], [-480, 236, 56], [-250, 130, 38], [30, -190, 38], [-60, -262, 24], [200, -230, 28], [480, -200, 30], [-630, 250, 46]].forEach(([x, y, z]) => lump(x, y, z));
  else [[120, 30, 78], [270, -60, 62], [-60, 150, 60], [430, -120, 62], [-330, 20, 50], [-520, -230, 46], [-200, -200, 52], [330, 250, 70], [-620, 120, 54], [560, -20, 60]].forEach(([x, y, z]) => lump(x, y, z));
  const N = part ? 210 : 120; for (let i = 0; i < N; i++) { const w = Math.PI * (.95 + q() * .95), k = Math.pow(q(), .7), d = part ? 260 + 900 * k : 180 + 420 * k, x = 360 + Math.cos(w) * d, y = 240 + Math.sin(w) * d * .72, s = (part ? 2 + 30 * q() * q() * q() : 2 + 17 * q() * q()); g.beginPath(); g.ellipse(x, y, s * (1 + q() * .9), s * (.55 + q() * .5), w, 0, TAU); g.fill(); if (s > 11) blot(x + 8, y, s * 1.1, .5); }
}));
function splatter(g, t, p) {
  const tint = keep("drops2", () => paint(1344, 628, () => {}));
  const hot = ramp(t, 6.7, 7.4), gone = ramp(t, 8.2, 9.1); over(g); if (gone >= 1) return; const near = mix([252, 22, 6], [255, 40, 240], hot), far = mix([150, 12, 4], [196, 30, 176], hot);
  [[1, far, .12, .5, 1], [0, near, 0, .42, 1]].forEach(([part, c, from, len, a]) => {
    const k = out(ramp(t, from, from + len)); if (k <= 0) return; const q = tint.getContext("2d"); q.globalCompositeOperation = "copy"; q.drawImage(drops(part), 0, 0); q.globalCompositeOperation = "source-in"; q.fillStyle = css(c, 1); q.fillRect(0, 0, 1344, 628); q.globalCompositeOperation = "source-atop";
    if (hot) { const f = q.createRadialGradient(930, 500, 40, 930, 500, 620); f.addColorStop(0, css([255, 170, 255], .75 * hot)); f.addColorStop(1, css([255, 60, 240], 0)); q.fillStyle = f; q.fillRect(0, 0, 1344, 628); }
    g.globalAlpha = a * (1 - gone); const s = .25 + .75 * k + t * .002; g.drawImage(tint, 460 - 1132 * s, 300 - 614 * s, 1344 * s, 628 * s);
  }); g.globalAlpha = 1;
  // on its way: streaks from the corner to the upper left
  const fly = ramp(t, 0, .62); if (fly < 1) for (let i = 0; i < 46; i++) { const w = Math.PI * (1.04 + p.r(i) * .62), d = 1050 * out(fly * (.6 + p.r(i + 50) * .8)) * (.35 + p.r(i + 100) * .65), l = (60 + 190 * p.r(i + 150)) * (1 - fly), x = 480 + Math.cos(w) * d, y = 300 + Math.sin(w) * d * .8; g.fillStyle = css(i % 3 ? [235, 24, 10] : [140, 10, 6], 1 - into(fly)); sliver(g, x, y, x - Math.cos(w) * l, y - Math.sin(w) * l * .8, 3 + 9 * p.r(i + 200), 14 * (p.r(i + 250) - .5)); }
  if (hot) { add(g); for (let i = 0; i < 16; i++) puff(g, 300 * (p.r(i) - .3) * 2.6 + 120, 210 * (p.r(i + 20) - .3) * 2, 150 + 120 * p.r(i + 40), [200, 40, 210], .3 * hot * (1 - gone), i); for (let i = 0; i < 90; i++) { const k = frac(t * (.3 + p.r(i + 60) * .4) + p.r(i + 160)); dot(g, (p.r(i + 260) - .5) * 1344 - 30 * k, (p.r(i + 360) - .3) * 628 - 90 * k, 3 + 3 * p.r(i + 460), [255, 130, 255], hump(k) * hot * (1 - gone)); } over(g); }
}

/* one small star that keeps twinkling, with a spark beside it */
function star(g, t) {
  add(g); const on = ramp(t, 0, .5), a = on * (.78 + .22 * Math.sin(t * 5.1) * Math.sin(t * 2.3 + 1)), x = 0, y = -34; dot(g, x, y, 92, [190, 205, 235], .55 * a); dot(g, x, y, 42, WHITE, .8 * a); dot(g, x, y, 24, WHITE, 1.5 * a);
  for (let i = 0; i < 26; i++) { const w = i / 26 * TAU + .12 * Math.sin(t * .8 + i), l = (34 + 46 * frac(i * .618)) * (.75 + .25 * Math.sin(t * 6.4 + i * 2.1)); g.fillStyle = css(WHITE, .6 * a); sliver(g, x, y, x + Math.cos(w) * l, y + Math.sin(w) * l, 1.5, 0); }
  const k = frac(t * .8), b = hump(k) * on; dot(g, x - 62 - 14 * k, y - 8 - 10 * k, 11, [205, 222, 255], b); dot(g, x - 62 - 14 * k, y - 8 - 10 * k, 4, WHITE, b); over(g);
}

/* air rushing up through water: rings of every size and a fine spray, first right of the middle, then everywhere */
function bubbles(g, t, p) {
  const end = 1 - ramp(t, p.sec - .7, p.sec); add(g); const w = .16 + .84 * ramp(t, .25, 1.3);
  for (let i = 0; i < 420; i++) { const s = p.r(i), v = 520 + 620 * p.r(i + 300), at = 1.95 * Math.pow(p.r(i + 600), .75), u = t - at; if (u < 0) continue; const y = 350 - v * u * (1 + .35 * u); if (y < -380) continue; const x = 150 + (p.r(i + 900) - .55) * 1400 * Math.min(1, .2 + at) * (.4 + .6 * w) + Math.sin(t * 7 + i) * 7, r = 3 + 21 * s * s, a = end * Math.min(1, u * 8);
    if (r < 6) { dot(g, x, y, r * 1.7, [225, 245, 255], .9 * a); continue; } dot(g, x, y, r * 1.12, [150, 215, 245], .3 * a); g.lineWidth = 1.3 + r * .07; g.strokeStyle = css([236, 250, 255], .85 * a); g.beginPath(); g.ellipse(x, y, r, r * (.94 + .06 * Math.sin(t * 9 + i)), 0, 0, TAU); g.stroke(); dot(g, x - r * .36, y - r * .4, r * .3, WHITE, .95 * a); }
  for (let i = 0; i < 46; i++) { const at = 1.5 * p.r(i + 1300), u = t - at; if (u < 0) continue; const k = lim(u / .9); puff(g, 150 + (p.r(i + 1400) - .55) * 1300 * Math.min(1, .2 + at), 340 - 700 * k, 60 + 110 * k, [205, 235, 250], .17 * hump(k) * end, i, 120 + 190 * k); } over(g);
}

/* a ride in a lift: the shaft slides past. The cabin is a picture of the game's own that stands in front of it. Down unless the
   name says up */
const shaft = () => keep("shaft", () => { const n = noise(23), m = noise(41), l = [[16, 20, 32], [40, 48, 68], [82, 95, 120], [142, 156, 182]]; return pixels(140, 256, (x, y) => { const u = x / 140, v = y / 256; return shades(l, .06 + .62 * n(u * 2 + v * 2, v * 6, 2, 6) + .3 * m(u * 3 + v * 3, v * 14, 3, 14) * .8); }); });
function lift(g, t, p) {
  const way = /up/.test(p.name) ? 1 : -1, y = way * t * 330; over(g); g.imageSmoothingQuality = "high"; const s = shaft(), H1 = 1280, f = ((y % H1) + H1) % H1; for (const o of [f - H1, f]) g.drawImage(s, -700, o - 340, 1400, H1 + 1);
  // beams and lamps of the shaft, blurred because they are fast
  for (let i = 0; i < 5; i++) { const q = ((y * 1.25 + i * 300) % 1500 + 1500) % 1500 - 750, l = g.createLinearGradient(0, q - 70, 0, q + 70), c = i % 2 ? "150,164,188" : "10,12,20", a = i % 2 ? .5 : .6; l.addColorStop(0, `rgba(${c},0)`); l.addColorStop(.5, `rgba(${c},${a})`); l.addColorStop(1, `rgba(${c},0)`); g.save(); g.transform(1, (i % 2 ? -.22 : .16), 0, 1, 0, 0); g.fillStyle = l; g.fillRect(-720, q - 70, 1440, 140); g.restore(); }
  add(g); const lamp = ((y * 1.25 + 900) % 1500 + 1500) % 1500 - 750; dot(g, -480, lamp, 420, [150, 175, 215], .34); dot(g, 420, lamp - 200, 330, [150, 175, 215], .22); over(g);
}

/* a wave of blue light that sweeps over the place from the upper left, quick as a blink, and leaves it pale for a moment */
function sweepLight(g, t, p) {
  add(g); const k = t / .25, x = -780 + 1560 * k, left = 1 - soft(ramp(t, .27, .52)), band = (r, w, c, a) => { const q = g.createRadialGradient(x - 2300, 0, Math.max(0, r - w), x - 2300, 0, r + 6); q.addColorStop(0, css(c, 0)); q.addColorStop(.6, css(c, a * .8)); q.addColorStop(.93, css(c, a)); q.addColorStop(1, css(c, 0)); g.fillStyle = q; g.fillRect(x - 1000, -1100, 1100, 2200); };
  if (left > 0) { g.save(); g.rotate(.62); // the place it has already passed glows blue, whitest where the light came from
    const lit = Math.min(1, k * 1.4) * left, q = g.createLinearGradient(-800, 0, x + 60, 0); q.addColorStop(0, css([255, 255, 226], .95 * lit)); q.addColorStop(.3, css([190, 232, 255], .8 * lit)); q.addColorStop(.75, css([40, 130, 235], .72 * lit)); q.addColorStop(1, css([40, 140, 240], .5 * lit)); g.save(); g.beginPath(); g.arc(x - 2300, 0, 2280, 0, TAU); g.clip(); g.fillStyle = q; g.fillRect(-1000, -900, x + 1100, 1800); g.restore();
    if (k < 1.5) { band(2300, 620, [50, 150, 245], .5); band(2270, 330, [120, 215, 255], .55); band(2215, 170, [235, 252, 255], .5);
      for (let i = 0; i < 320; i++) { const v = (p.r(i) - .5) * 1500, o = x - 2300 + Math.sqrt(2300 * 2300 - v * v) - 20 - 330 * p.r(i + 400) * p.r(i + 800), r = 3 + 15 * p.r(i + 1200) * p.r(i + 1600); dot(g, o, v, r * 1.7, [140, 222, 255], .8); dot(g, o, v, r * .8, WHITE, 1); } } g.restore(); }
  over(g); fill(g, [214, 230, 178], .5 * ramp(t, .24, .36) * (1 - soft(ramp(t, .36, .72))));
}

/* spears of light: a flash, and then they keep raining down from the upper left. 02 falls steeper, 03 comes at once */
// one beam, painted once: thin and faint where it comes from, wide and round where it lands, white inside and red at the edge
const beam = () => keep("beam", () => pixels(96, 400, (x, y) => { const v = y / 340, u = Math.abs(x - 47.5) / 47.5, w = (.16 + .84 * lim(v)) * (v > 1 ? Math.sqrt(Math.max(0, 1 - Math.pow((v - 1) / .176, 2))) : 1), d = w ? u / w : 9, a = lim(v * 4) * Math.pow(1 - lim(d), 1.35), k = soft(1 - lim(d * 2.1)); return [...mix([238, 34, 56], [255, 250, 250], Math.max(k, soft(1 - lim(d * 1.25)) * .55)), 255 * lim(a * 1.25 + k * .9)]; }));
const ray = (g, x0, y0, x1, y1, w, a) => { const l = Math.hypot(x1 - x0, y1 - y0); if (l < 4 || a <= .01) return; g.save(); g.translate(x0, y0); g.rotate(Math.atan2(y1 - y0, x1 - x0) - Math.PI / 2); g.globalAlpha = Math.min(1, a); g.drawImage(beam(), -w, 0, w * 2, l * 1.17); g.restore(); };
function spears(g, t, p) {
  const lead = /03/.test(p.name) ? .5 : /02/.test(p.name) ? 1.7 : 2.1, u = t - lead, tip = /02/.test(p.name) ? .2 : 0; add(g); if (u < -.35) return; const flash = u < 0 ? into(1 + u / .35) * .5 : .94 * Math.pow(1 - ramp(u, .1, 1.35), 1.25);
  fill(g, [240, 58, 54], (.3 + .3 * (1 - ramp(u, .4, 1.6))) * ramp(u, 0, .3));
  for (let i = 0; i < 34; i++) { const life = .34 + .3 * p.r(i), v = u / life + p.r(i + 40) * 3, turn = Math.floor(v), k = frac(v), r = rand(turn * 31 + i * 7 + p.seed); if (u < 0 || (r(9) > .72 && u > 1.2)) continue; const big = r(0) < .14, x0 = -560 + 1150 * r(1), x1 = x0 * 1.18 + 190 + 330 * r(2) - tip * 220, y1 = 30 + 300 * r(3), y0 = -470, w = big ? 22 + 16 * r(4) : 3 + 9 * r(4) * r(5), head = out(k * 2.1), tail = ramp(k, .42, 1), a = 1 - into(ramp(k, .55, 1));
    const at = (q) => [x0 + (x1 - x0) * q, y0 + (y1 - y0) * q], [ax, ay] = at(tail * .9), [bx, by] = at(head); ray(g, ax, ay, bx, by, 2 + w * 1.9, a);
    const h = ramp(k, .44, .8); if (h > 0 && h < 1) { dot(g, x1, y1, 26 + w * 2.6 * (1 + h), [255, 90, 90], .8 * (1 - h), 12 + w * (1 + h)); dot(g, x1, y1, 10 + w, WHITE, 1 - h, 5 + w * .5); for (let j = 0; j < 5; j++) { const q = -Math.PI * (.1 + .8 * r(j + 12)), d = 74 * h * (.5 + r(j + 20)); dot(g, x1 + Math.cos(q) * d, y1 + Math.sin(q) * d + 50 * h * h, 4, [255, 190, 170], 1 - h); } } }
  over(g); fill(g, mix([255, 238, 236], [255, 150, 140], ramp(u, .2, 1)), flash);
}

/* words of the game itself on a black screen, in our own phrasing. The countdown shivers into focus, then its number lights up */
const LEFT = {1: 7, 2: 6, 3: 5, 4: 4, 5: 3, 6: 2};
function countdown(g, t, p) {
  const n = LEFT[+(p.name.match(/telop0?(\d)/) || [])[1]] || "", a = ramp(t, .1, .55) * (1 - ramp(t, 4.4, 5)), off = 1 - soft(ramp(t, 1.7, 2.5)); over(g); g.font = `300 44px ${FONT}`; g.textAlign = "left"; g.textBaseline = "middle"; const s = "Days until she comes: ", w = g.measureText(s).width, x = 470 - w, y = 238, j = (i) => (p.r(Math.floor(t * 22) * 3 + i) - .5) * 2;
  const say = (dx, dy, k) => { g.fillStyle = css([226, 228, 234], a * k); g.fillText(s, x + dx, y + dy); }; if (off > .01) for (let i = 0; i < 6; i++) say((i - 2.5) * 5 * off + j(i) * 9 * off, j(i + 9) * 4 * off, .3 * off); say(j(20) * 2.5 * off, 0, .35 + .65 * (1 - off));
  const m = ramp(t, 2.6, 3); if (m) { const c = [214, 22, 24]; add(g); dot(g, x + w + 11, y, 70, c, .5 * hump(ramp(t, 2.6, 3.5)) * a + .1 * a); over(g); g.save(); g.translate(x + w + 11, y); const z = 1 + .7 * (1 - out(m)); g.scale(z, z); g.textAlign = "center"; g.fillStyle = css(c, a * m); g.fillText(n, 0, 0); g.restore(); }
}
function notice(g, t, p) {
  const a = ramp(t, .3, 1.4) * (1 - ramp(t, 4.3, 5)), z = .97 + .012 * t; over(g); if (a <= 0) return; add(g); for (let i = 0; i < 7; i++) puff(g, -230 + 75 * i + 14 * Math.sin(t * .7 + i), 8 * Math.sin(t + i * 2), 120, [16, 74, 48], .22 * a, i, 60); over(g);
  g.save(); g.scale(z, z); g.font = `31px ${FONT}`; g.textAlign = "center"; g.textBaseline = "middle"; g.fillStyle = css([236, 242, 238], a); g.fillText("One of the world's guardians is gone.", 0, -24); g.fillText("Its unforgiving rule grows weaker.", 0, 24); g.restore();
}

/* leaving the world: a white room falls away under you, a sheet of cyan rips open, then a grid in the dark, and last something violet */
const eddy = () => swirl("void", [[6, 4, 20], [26, 18, 74], [70, 50, 170], [70, 130, 225], [150, 205, 240]], .55, 5, .75);
// its end: an eddy in the dark, a star that goes off in the middle of it, and rings around what is left
function deep(g, u) {
  over(g); fill(g, [0, 0, 0]); if (u <= 0) return; const on = ramp(u, .1, .7), after = ramp(u, 1.02, 1.16), x = 40 - 40 * after, y = -60 + 40 * ramp(u, .3, 1) - 60 * after; tunnel(g, eddy(), x, y, u * .55, -u * 1.1, on * (1 - .45 * after)); add(g); dot(g, x, y, 300 - 80 * after, [120, 60, 230], .55 * on); dot(g, x, y, 90, [110, 210, 255], .8 * on);
  for (let i = 0; i < 60; i++) { const w = i / 60 * TAU + frac(i * .37), d = 330 + 130 * frac(i * .61); g.fillStyle = css([140, 150, 255], .3 * on); sliver(g, x + Math.cos(w) * d, y + Math.sin(w) * d, x + Math.cos(w) * (d + 330), y + Math.sin(w) * (d + 330), 1.2, 0); }
  if (after) { g.lineWidth = 1.6; g.strokeStyle = css([215, 240, 235], .7 * after); for (let i = 0; i < 6; i++) { g.setLineDash(i % 2 ? [9, 5] : []); g.beginPath(); g.arc(x, y, 130 + (120 + 26 * u) * i, 0, TAU); g.stroke(); } g.setLineDash([]); for (let i = 0; i < 12; i++) { const w = i * 2.4 + 1, d = 190 + 42 * i, X = x + Math.cos(w) * d, Y = y + Math.sin(w) * d * .8, z = (16 + 15 * frac(i * .7)) * after; dot(g, X, Y, z * 2.6, [255, 216, 150], .8); dot(g, X, Y, z * .8, WHITE, 1); g.fillStyle = "rgba(255,240,215,.8)"; for (let j = 0; j < 4; j++) { const q = j / 4 * TAU + .3 * i; sliver(g, X, Y, X + Math.cos(q) * z * 3, Y + Math.sin(q) * z * 3, 1.6, 0); } } }
  const f = hump(ramp(u, .72, 1.3)); if (f > 0) { dot(g, x, y + 30, 520, [190, 150, 255], f); dot(g, x, y + 30, 330 * f, WHITE, 1.5 * f); dot(g, x, y + 30, 210 * f, WHITE, 1.5 * f); for (let i = 0; i < 10; i++) { const w = i / 10 * TAU - Math.PI / 2, l = (i % 5 ? 330 : 620) * f; g.fillStyle = css([255, 250, 235], .9 * f); sliver(g, x, y + 30, x + Math.cos(w) * l, y + 30 + Math.sin(w) * l, 15 * f, 0); } } over(g);
}
function dive(g, t, p) {
  if (t > 8.9) { deep(g, t - 9.5); fill(g, [1, 7, 10], ramp(t, p.sec - .25, p.sec - .03)); return; } over(g); fill(g, [2, 7, 10]);
  const room = 1 - ramp(t, 2.6, 4.6), grid = ramp(t, 3.4, 5.1), rush = .35 + 1.5 * ramp(t, .9, 2.4); add(g);
  // the floor rushes toward you: everything runs from a point above the middle
  const vx = 0, vy = -400 + 40 * ramp(t, 0, 3);
  if (room > 0) { over(g); const y = 200 - 420 * soft(ramp(t, .7, 3.6)), q = g.createLinearGradient(0, -330, 0, y + 170); q.addColorStop(0, css([206, 212, 216], room)); q.addColorStop(.35, css([240, 244, 245], room)); q.addColorStop(.72, css([176, 186, 192], .8 * room)); q.addColorStop(1, css([20, 32, 40], 0)); g.fillStyle = q; g.fillRect(-700, -330, 1400, y + 500); fill(g, [18, 40, 50], .5 * ramp(t, 1.6, 2.4) * room);
    const post = 1 - ramp(t, .3, .85); for (const s of [-1, 1]) { const x = s * (560 + 260 * into(ramp(t, 0, .9))); g.fillStyle = css([70, 78, 88], .9 * post); g.fillRect(x - 40, -330, 80, 700); g.fillStyle = css([150, 160, 170], .7 * post); g.fillRect(x - s * 40 - 5, -330, 10, 700); }
    for (let i = 0; i < 26; i++) { const k = frac(t * .55 * rush + p.r(i)), b = i % 3; puff(g, (p.r(i + 30) - .5) * 1500 * (.6 + k), y + 60 + 330 * k * k, 130 + 190 * k, b ? [40, 52, 62] : [205, 214, 220], (b ? .55 : .3) * hump(k) * room, i, 70 + 110 * k); } add(g);
    for (let i = 0; i < 190; i++) { const v = t * rush * (.7 + p.r(i + 60)) + p.r(i + 160), k = frac(v), w = Math.PI * (.08 + .84 * frac(p.r(i + 260) + Math.floor(v) * .37)), d = 230 + 900 * into(k), l = 24 + 170 * k * ramp(t, .8, 2); g.fillStyle = css([225, 240, 245], .75 * hump(k) * room * ramp(t, .5, 1.6)); sliver(g, vx + Math.cos(w) * d, vy + Math.sin(w) * d, vx + Math.cos(w) * (d + l), vy + Math.sin(w) * (d + l), 1 + 4 * k * p.r(i + 360), 0); } }
  // the cyan sheet: a bright edge from below that climbs and opens into two flames of light
  const c = t - 2.1; if (c > 0) { const up = out(ramp(c, 0, .55)), y = 330 - 560 * up, a = 1 - ramp(c, 1.6, 4.2), open = ramp(c, .35, 1.4), e = 1 - ramp(c, .2, .8);
    if (e > 0) { const q = g.createLinearGradient(0, y - 20, 0, y + 330); q.addColorStop(0, css([120, 250, 245], .95 * e)); q.addColorStop(.25, css([30, 215, 220], .75 * e)); q.addColorStop(1, "rgba(10,90,120,0)"); g.fillStyle = q; g.beginPath(); g.moveTo(-720, 400); for (let i = 0; i <= 40; i++) g.lineTo(-720 + 36 * i, y + 130 * Math.pow((i - 20) / 20, 2) + (13 * Math.sin(i * .41 + t * 5) + 9 * Math.sin(i * .93 - t * 7) + 5 * Math.sin(i * 1.7 + t * 11))); g.lineTo(720, 400); g.fill(); }
    for (let i = 0; i < 70; i++) { const s = i % 2 ? 1 : -1, v = t * (.5 + .3 * p.r(i + 640)) + p.r(i + 500), k = frac(v), z = frac(p.r(i + 550) + Math.floor(v) * .37), x = s * (60 + 70 * open + 330 * z * (.5 + open)), h = -290 + 110 * p.r(i + 600) * (1 + open); g.save(); g.translate(x + s * 120 * k, h + 110 * k); g.rotate(s * (.35 + .5 * z)); puff(g, 0, 0, 110 + 90 * p.r(i + 650), i % 11 ? [16, 176, 178] : [130, 240, 230], .3 * hump(k) * a * ramp(c, .15, .6), i, 38 + 44 * p.r(i + 700)); g.restore(); } }
  if (grid > 0) { const glow = hump(ramp(t, 5.4, 8)); over(g); const q = g.createLinearGradient(0, -160, 0, 330); q.addColorStop(0, "rgba(4,30,20,0)"); q.addColorStop(.45, css([8, 66, 36], .8 * glow)); q.addColorStop(1, css([6, 44, 26], .75 * glow)); g.fillStyle = q; g.fillRect(-700, -330, 1400, 680); add(g); const fade = grid * (1 - ramp(t, 7.4, 8.1));
    g.lineWidth = 1.7; g.strokeStyle = css([120, 245, 200], .55 * fade); g.beginPath(); for (let i = -13; i <= 14; i++) { g.moveTo(vx + (i - .5) * 52, -330); g.lineTo(vx + (i - .5) * 205, 340); } g.stroke(); for (let i = 0; i < 12; i++) { const k = (i + frac(t * 1.5)) / 12, y = -330 + 680 * Math.pow(k, 1.45); g.lineWidth = .8 + 2 * k; g.strokeStyle = css([110, 235, 195], .42 * fade * Math.min(1, k * 4)); g.beginPath(); g.moveTo(-700, y); g.lineTo(700, y); g.stroke(); }
    for (let i = 0; i < 22; i++) { const v = t * (1 + p.r(i + 800)) + p.r(i + 830), k = frac(v), s = (frac(p.r(i + 860) + Math.floor(v) * .41) - .5) * 2, y0 = -330 + 700 * into(k), l = 40 + 190 * k, f = (y) => s * 300 * (1 + (y + 330) / 670 * 2.9); g.fillStyle = css([70, 240, 240], .95 * hump(k) * fade); sliver(g, f(y0), y0, f(y0 + l), y0 + l, 1.5 + 5 * k, 0); } }
  const v = ramp(t, 6.7, 8); if (v > 0) { const dim = 1 - ramp(t, 8, 8.7); over(g); fill(g, [12, 8, 40], .9 * ramp(t, 7.4, 8)); add(g); dot(g, -30, 420 - 330 * soft(v), 300 + 700 * v, [70, 60, 235], .95 * v * dim, 220 + 420 * v); for (let i = 0; i < 18; i++) puff(g, (p.r(i + 900) - .5) * 1300, 330 - 520 * v * p.r(i + 930) + 40 * Math.sin(t + i), 200 + 160 * p.r(i + 960), i % 3 ? [86, 70, 220] : [150, 80, 225], .42 * v * dim, i, 100 + 60 * p.r(i + 990)); over(g); fill(g, [0, 0, 0], ramp(t, 8.1, 8.8)); }
  over(g);
}

/* Valentine's Day. We haven't seen the game's own, so this one is all ours: a present comes to you, its lid lifts and light and hearts
   pour out (gift, the Master is given something), or it floats away into somebody else's hands (give). Behind it, a warm glow. */
const heart = (g, x, y, s, turn) => { g.save(); g.translate(x, y); g.rotate(turn || 0); g.beginPath(); g.moveTo(0, s * .92); g.bezierCurveTo(-s * 1.5, -s * .15, -s * .72, -s * 1.18, 0, -s * .42); g.bezierCurveTo(s * .72, -s * 1.18, s * 1.5, -s * .15, 0, s * .92); g.fill(); g.restore(); };
const round = (g, x, y, w, h, r) => { g.beginPath(); g.roundRect(x, y, w, h, r); };
const GOLD = [[0, "#8d5f17"], [.18, "#f8dc8f"], [.42, "#d6a23c"], [.6, "#fff0bd"], [.82, "#c58f2c"], [1, "#7c5212"]], RED = [[0, "#6d0a26"], [.2, "#b81a45"], [.52, "#d83259"], [.8, "#a3143b"], [1, "#5a071f"]];
const band = (g, x0, y0, x1, y1, l) => { const q = g.createLinearGradient(x0, y0, x1, y1); l.forEach(([a, c]) => q.addColorStop(a, c)); return q; };
const crate = () => keep("gift-box", () => paint(520, 400, (g) => {
  g.translate(260, 190); g.fillStyle = band(g, -190, 0, 190, 0, RED); round(g, -190, -110, 380, 290, 14); g.fill(); g.save(); g.clip();
  g.fillStyle = "rgba(255,214,222,.2)"; for (let y = 0; y < 6; y++) for (let x = -5; x < 6; x++) heart(g, x * 58 + (y % 2) * 29, -84 + y * 52, 10, .12);
  g.fillStyle = band(g, 0, -110, 0, 180, [[0, "rgba(20,0,8,.62)"], [.2, "rgba(20,0,8,0)"], [.75, "rgba(20,0,8,0)"], [1, "rgba(20,0,8,.5)"]]); g.fillRect(-190, -110, 380, 290); g.fillStyle = band(g, -34, 0, 34, 0, GOLD); g.fillRect(-34, -110, 68, 290); g.fillStyle = "rgba(60,30,0,.28)"; g.fillRect(-34, -110, 68, 22); g.restore();
}));
const lid = () => keep("gift-lid", () => paint(520, 330, (g) => {
  g.translate(260, 250); g.fillStyle = band(g, -208, 0, 208, 0, RED); round(g, -208, -36, 416, 84, 12); g.fill(); g.fillStyle = band(g, 0, -36, 0, 48, [[0, "rgba(255,225,232,.42)"], [.16, "rgba(255,225,232,.06)"], [.7, "rgba(0,0,0,0)"], [1, "rgba(30,0,10,.5)"]]); round(g, -208, -36, 416, 84, 12); g.fill(); g.fillStyle = band(g, -36, 0, 36, 0, GOLD); g.fillRect(-36, -36, 72, 84);
  for (const d of [-1, 1]) { g.save(); g.scale(d, 1); // the bow: a tail, a loop and the fold in it
    g.fillStyle = band(g, 0, -40, 120, 60, GOLD); g.beginPath(); g.moveTo(4, -50); g.bezierCurveTo(50, -40, 78, -8, 112, 34); g.lineTo(78, 30); g.lineTo(66, 58); g.bezierCurveTo(46, 14, 26, -20, 0, -34); g.fill();
    g.fillStyle = band(g, 0, -150, 150, -30, GOLD); g.beginPath(); g.moveTo(0, -56); g.bezierCurveTo(30, -150, 128, -188, 160, -128); g.bezierCurveTo(182, -78, 92, -36, 0, -44); g.fill(); g.fillStyle = "rgba(92,54,6,.72)"; g.beginPath(); g.moveTo(26, -64); g.bezierCurveTo(56, -120, 112, -142, 132, -114); g.bezierCurveTo(140, -86, 84, -62, 26, -58); g.fill(); g.restore(); }
  g.fillStyle = band(g, -30, -76, 30, -30, GOLD); round(g, -29, -80, 58, 50, 17); g.fill();
}));
const PINK = [255, 120, 160], CREAM = [255, 236, 200];
function hearts(g, t, p, n, from, reach) { // they fly up out of the box and turn while they fade
  for (let i = 0; i < n; i++) { const at = from + .55 * p.r(i), life = 1.2 + .9 * p.r(i + 40), k = (t - at) / life; if (k <= 0 || k >= 1) continue; const w = (p.r(i + 80) - .5) * 2.5, d = reach * out(k) * (.45 + .75 * p.r(i + 120)), x = Math.sin(w) * d, y = -10 - Math.cos(w) * d * .72 + 90 * k * k, s = 7 + 17 * p.r(i + 160), a = Math.min(1, k * 9) * (1 - into(k)); dot(g, x, y, s * 2.6, PINK, .4 * a); g.globalAlpha = a; g.fillStyle = i % 4 ? css(mix([255, 84, 128], [255, 176, 196], p.r(i + 200)), 1) : css(CREAM, 1); heart(g, x, y, s * (1 - .25 * k), Math.sin(t * 2.4 + i) * .5); g.globalAlpha = 1; }
}
function gift(g, t, p) {
  const end = p.sec, away = p.away, gone = ramp(t, end - (away ? .75 : .5), end), k = out(ramp(t, 0, away ? 2.4 : 1)), a = ramp(t, 0, .35) * (1 - (away ? ramp(t, 2.3, 2.9) : ramp(t, 2.1, 2.6))), open = away ? 0 : ramp(t, 1.45, 2.1), s = away ? .92 - .52 * k : .34 + .34 * k + .02 * Math.sin(t * 3), y = away ? 250 - 260 * k : -70 + 90 * k + 5 * Math.sin(t * 2.6), rock = away ? .05 * Math.sin(t * 3) : .1 * Math.sin(t * 7) * (1 - k) + .035 * Math.sin((t - 1.05) * 38) * hump(ramp(t, 1.05, 1.5));
  add(g); dot(g, 0, y, 420, [255, 130, 150], .42 * ramp(t, 0, .6) * (1 - gone)); dot(g, 0, y, 230, CREAM, .3 * ramp(t, .1, .8) * (1 - gone));
  if (a > 0) { over(g); g.save(); g.translate(0, y); g.rotate(rock); g.scale(s, s); g.globalAlpha = a;
    g.drawImage(crate(), -260, -100); if (open) { add(g); dot(g, 0, 6, 300 * open, CREAM, 1.2 * open * a, 90 * open); dot(g, 0, 0, 180 * open, WHITE, open * a, 50); over(g); g.globalAlpha = a; } g.save(); g.translate(-60 * into(open), -230 * out(open)); g.rotate(-.5 * open); g.drawImage(lid(), -260, -270); g.restore();
    const w = ramp(t, .75, 1.3); if (w > 0 && w < 1 && !away) { add(g); g.beginPath(); g.roundRect(-208, -56, 416, 84, 12); g.rect(-190, 28, 380, 250); g.clip(); g.fillStyle = css(WHITE, .5 * hump(w)); g.beginPath(); const x = -420 + 840 * w; g.moveTo(x, -60); g.lineTo(x + 70, -60); g.lineTo(x - 60, 290); g.lineTo(x - 130, 290); g.fill(); }
    g.restore(); g.globalAlpha = 1; }
  add(g); const f = away ? hump(ramp(t, 2.2, 3)) : hump(ramp(t, 1.55, 2.9)); if (f > 0) { dot(g, 0, y - 20, 200 + 330 * f, CREAM, .85 * f); dot(g, 0, y - 20, 90 + 120 * f, WHITE, f); for (let i = 0; i < 18; i++) { const w = i / 18 * TAU + t * .22, l = (150 + 230 * p.r(i + 300)) * f; g.fillStyle = css(CREAM, .3 * f); sliver(g, 0, y - 20, Math.cos(w) * l, y - 20 + Math.sin(w) * l, 13, 0); } }
  over(g); hearts(g, t, p, away ? 22 : 46, away ? 2.1 : 1.6, away ? 260 : 440);
}
function fondness(g, t, p) { // behind them: a rosy haze and small lights and hearts drifting up, for as long as the script wants
  const a = Math.min(1, t * 1.4); add(g); dot(g, 0, 130, 760, [255, 96, 140], .3 * a, 420); dot(g, 0, 200, 520, [255, 190, 150], .24 * a, 300);
  for (let i = 0; i < 64; i++) { const v = t * (.16 + .16 * p.r(i)) + p.r(i + 70), k = frac(v), z = Math.floor(v), x = (frac(p.r(i + 140) + z * .37) - .5) * 1380 + 22 * Math.sin(t + i), y = 340 - 700 * k, s = 4 + 11 * p.r(i + 210), b = hump(k) * a; dot(g, x, y, s * 2.6, i % 3 ? PINK : CREAM, .5 * b); if (i % 4) dot(g, x, y, s * .7, WHITE, .8 * b); else { g.globalAlpha = .75 * b; g.fillStyle = css([255, 170, 192], 1); heart(g, x, y, s * 1.1, .3 * Math.sin(t + i)); g.globalAlpha = 1; } } over(g);
}

/* insects (Avalon le Fae; Noyr missed them, 29 Dec 2026). Timed from playthroughs, drawn by us. A cloud is smoke with a black heart;
   the insects themselves are specks that run ahead of it, three drawings of them taking turns so that they crawl. */
const bugs = (n) => keep("bugs" + n, () => paint(300, 300, (g) => {
  const r = rand(910 + n * 31); let k = 0; const q = () => r(k++); g.translate(150, 150);
  for (let i = 0; i < 250; i++) { const a = q() * TAU, d = 142 * Math.pow(q(), .6), s = 1.1 + 2.7 * q() * q(); g.save(); g.translate(Math.cos(a) * d, Math.sin(a) * d); g.rotate(q() * TAU); g.fillStyle = `rgba(12,8,10,${.55 + .45 * q()})`; g.beginPath(); g.ellipse(0, 0, s * 1.6, s * .8, 0, 0, TAU); g.fill();
    if (s > 2.2) { g.fillStyle = "rgba(24,18,20,.45)"; g.beginPath(); g.ellipse(-s * .4, -s, s * 1.5, s * .5, -.6, 0, TAU); g.ellipse(-s * .4, s, s * 1.5, s * .5, .6, 0, TAU); g.fill(); } g.restore(); }
}));
const crawl = (g, x, y, r, a, i, t) => { if (a <= .01) return; g.save(); g.translate(x + 7 * Math.sin(t * 5 + i * 2), y + 7 * Math.cos(t * 4.3 + i)); g.rotate(i * 1.9 + .5 * Math.sin(t * 1.4 + i)); g.scale(r / 150, r / 150); g.globalAlpha = Math.min(1, a); g.drawImage(bugs((i + Math.floor(t * 12)) % 3), -150, -150); g.restore(); };
const SOOT = [14, 14, 14], BILE = [156, 168, 36];
// they climb up over somebody in the middle, from the hem of the cloak to the crown, and then take the whole screen: x, y, size, when
const CLIMB = [[310, 215, 120, .1], [390, 270, 120, .4], [235, 270, 130, .7], [330, 180, 110, 1.1], [-120, 285, 150, .9], [-260, 290, 140, 1.2], [10, 260, 140, 1.1], [120, 290, 150, .9], [-150, 180, 140, 1.6], [-300, 230, 110, 1.7], [-70, 130, 130, 2], [60, 190, 130, 1.8], [-190, 50, 120, 2.3], [-260, 130, 110, 2.4], [-90, 10, 110, 2.7], [-240, -20, 100, 2.9], [-180, -90, 100, 3.3], [90, 70, 120, 3], [190, 110, 120, 3.1], [20, -50, 110, 3.6], [130, -10, 110, 3.7], [-60, -140, 110, 3.9], [220, 10, 110, 4.2],
  [0, -170, 140, 4.1], [70, -260, 140, 4.4], [-110, -260, 140, 4.5], [150, -150, 130, 4.6], [-230, -190, 130, 4.8], [260, -230, 140, 5], [-320, -40, 130, 5], [300, -80, 130, 5.2], [-360, 130, 130, 5.3], [-350, -260, 140, 5.4], [400, 60, 140, 5.5], [430, -160, 150, 5.7], [-470, 20, 160, 5.8], [-480, -200, 160, 5.9], [-480, 230, 160, 5.9], [520, 210, 170, 5.9], [540, -20, 170, 6.1], [560, -250, 180, 6.2], [-620, 100, 190, 6.3], [-630, -130, 190, 6.4], [650, 110, 190, 6.5], [-640, 280, 190, 6.4], [660, -140, 190, 6.6]];
function swarm(g, t, p) {
  over(g); const all = ramp(t, 6.7, 7.7); if (all < 1) {
    for (const [x, y, r, at] of CLIMB) if (t > at - .3 && t < at + 1.5) dot(g, x, y - r * .3, r * 1.7, BILE, .3 * hump(ramp(t - at, -.3, 1.5)));
    CLIMB.forEach(([x, y, r, at], i) => { const u = t - at; if (u < -.8) return; crawl(g, x + (i % 2 ? 20 : -20), y - r * .45, r * 1.35, ramp(u, -.8, -.1) * (1 - ramp(u, 1.6, 2.6)), i, t); if (u <= 0) return; const k = out(u / 1.5), z = r * (.4 + .6 * k), a = Math.min(1, u * 1.8), X = x + 5 * Math.sin(t * 2.1 + i), Y = y + 5 * Math.cos(t * 1.7 + i * 2);
      puff(g, X, Y - z * .1, z * 1.75, SOOT, a, i); if (u < 1.6) puff(g, Y > 0 ? X - 9 : X + 9, Y, z * 1.4, SOOT, a, i + 5); dot(g, X, Y + z * .1, z * 1.35, [0, 0, 0], a); });
  }
  fill(g, [0, 0, 0], all);
}
// or they eat somebody and stay: three clumps at the feet that grow together, never quite closed, for as long as the script wants
const CLUMPS = [[-410, 150, 85, 1], [-400, 60, 85, 2.2], [-425, -30, 85, 3.2], [-390, -120, 80, 4.3], [-440, -190, 75, 5.6], [0, 145, 100, 1.4], [-60, 75, 105, 3], [70, 55, 105, 3.4], [-160, 105, 115, 3.2], [-180, -10, 110, 4.6], [-70, -40, 120, 5], [60, -80, 110, 6.2], [-90, -140, 110, 7.2], [30, -190, 100, 8.4], [235, 135, 105, 1.2], [300, 65, 95, 2.4], [205, 10, 105, 4.2], [265, -40, 95, 5.6], [165, -110, 100, 7], [240, -160, 85, 8.2], [350, 145, 90, 3], [-300, 190, 130, 3], [-310, 80, 105, 4], [-300, -40, 100, 5.4], [-250, -120, 95, 7.6], [120, 200, 140, 3], [410, 210, 100, 4]];
function devour(g, t, p) {
  over(g); CLUMPS.forEach(([x, y, r, at], i) => { const u = t - at; if (u < -1) return; const live = .5 + .5 * Math.sin(t * .9 + i * 1.7), k = out(u / 2), z = r * (.3 + .62 * k + .1 * live), a = lim(u * .9) * (.72 + .28 * live), X = x + 8 * Math.sin(t * 1.3 + i), Y = y + 8 * Math.cos(t * 1.1 + i * 2);
    if (u > 0) { puff(g, X, Y, z * 1.7, [28, 28, 28], a, i); puff(g, X, Y + 8, z * 1.3, SOOT, a * .9, i + 5); } crawl(g, x, y - r * .35, r * 1.3, ramp(u, -1, 0) * (1 - .55 * ramp(u, 2, 4)), i, t); });
}
// or holes are eaten into the picture itself: spots that spread, while it all goes dark from the top down
const HOLES = [[-325, -190, 74, .1], [-285, 254, 74, 1], [204, -68, 46, 1.3], [333, -41, 32, 1.5], [-225, -102, 40, 1.6], [-185, -27, 34, 1.8], [2, -8, 100, 2.1], [-512, 152, 84, 1.7], [160, 196, 32, 2.4], [-268, 74, 26, 2.3], [-512, -78, 60, 2.6], [560, -150, 80, 2], [610, 130, 70, 1.6], [-630, -190, 80, 1.9], [-620, 30, 60, 2.8], [-480, 34, 40, 3.2], [110, 92, 26, 2.9], [272, 169, 24, 3.5], [430, 60, 44, 3.2], [366, 247, 18, 4.3], [60, -190, 40, 3.3], [470, 230, 50, 3.9]];
function eaten(g, t, p) {
  over(g); const all = ramp(t, 4.9, 5.7); if (all < 1) {
    HOLES.forEach(([x, y, r, at], i) => { const u = t - at; if (u <= 0) return; const k = ramp(u, 0, 3.4), z = 2 + r * Math.pow(k, 1.25); dot(g, x, y, z * 4.2, [0, 0, 0], .9 * lim(u * .7)); g.fillStyle = "#000"; g.beginPath(); for (let j = 0; j < 40; j++) { const w = j / 40 * TAU, d = z * (.82 + .1 * Math.sin(w * 2 + i * 2) + .035 * Math.sin(w * 5 + i * 3 + t) + .025 * Math.sin(w * 11 - t * 3 + i)); g.lineTo(x + Math.cos(w) * d * 1.08, y + Math.sin(w) * d); } g.shadowColor = "#000"; g.shadowBlur = 6 + z * .8; g.fill(); g.shadowBlur = 0; });
    const d = ramp(t, 2.9, 5.2); if (d > 0) { const q = g.createLinearGradient(0, -300, 0, 330); q.addColorStop(0, css([0, 0, 0], lim(d * 1.5))); q.addColorStop(.62, css([0, 0, 0], lim(d * 1.2))); q.addColorStop(1, css([0, 0, 0], lim(d * 1.25 - .3))); g.fillStyle = q; g.fillRect(-900, -500, 1800, 1000); }
  }
  fill(g, [0, 0, 0], all);
}

const list = {swarm: [swarm, [() => bugs(0), () => bugs(1), () => bugs(2)]], devour: [devour, [() => bugs(0), () => bugs(1), () => bugs(2)]], eaten: [eaten], splatter: [splatter, [() => drops(0), () => drops(1)]], star: [star], bubbles: [bubbles], lift: [lift, [shaft]], sweepLight: [sweepLight], spears: [spears, [beam]], countdown: [countdown], notice: [notice], spaceDive: [dive, [eddy]], gift: [gift, [crate, lid]], give: [(g, t, p) => gift(g, t, {...p, away: 1}), [crate, lid]], fondness: [fondness]};
for (const [k, [f, l]] of Object.entries(list)) M.add(k, f, l);
})();
