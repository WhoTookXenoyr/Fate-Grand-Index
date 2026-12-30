/* The moments of "August" (own.js has the story): a line in a register that you fill in yourself, a letter at a time, her True Name,
   and the last card.

   A True Name goes the way the game shows a Pretender's: first the card of who she says she is, then the one under it, then her
   name. Oberon's dissolves and Hephaistíon's precipitates; hers comes up out of the water. */
(() => {
"use strict";
const {ramp, out, into, soft, hump, mix, over, add, fill, keep, paint, noise, SERIF, TAU} = window.FGL_MOMENTS.tools, {dot, css, rand, lim} = window.FGL_FX.tools;
const P = window.FGL_OWN.pics, pics = {}, pic = (n) => { if (!pics[n]) { pics[n] = new Image(); if (/^http/.test(P[n])) pics[n].crossOrigin = "anonymous"; pics[n].src = P[n]; } return pics[n].complete && pics[n].naturalWidth ? pics[n] : null; };
const W = 1344, H = 640, CW = 296, CH = 512, GOLD = [255, 206, 84], SEA = [96, 176, 214], INK = [3, 9, 18];
const put = (g, n, x, y, w, h, a = 1) => { const i = pic(n); if (i && a > .003) { g.globalAlpha = Math.min(1, a); g.drawImage(i, x, y, w, h); g.globalAlpha = 1; } };
// the room: facets of dark glass at the bottom of the sea, with the day far above
const ROOM = () => keep("tnroom", () => paint(W, H, (g) => {
  g.fillStyle = "#071521"; g.fillRect(0, 0, W, H); const r = rand(41), at = (i, j) => [i * 150 - 40 + 100 * (r(i * 31 + j * 7) - .5), j * 130 - 30 + 90 * (r(i * 13 + j * 57 + 200) - .5)];
  for (let i = -1; i < 11; i++) for (let j = -1; j < 7; j++) for (const q of [[[0, 0], [1, 0], [0, 1]], [[1, 0], [1, 1], [0, 1]]]) { const v = r(i * 77 + j * 19 + q[1][1] * 5 + 400), p = q.map(([a, b]) => at(i + a, j + b)); g.beginPath(); p.forEach((c) => g.lineTo(...c)); g.closePath(); g.fillStyle = css(mix([6, 20, 32], [30, 74, 92], v * v), .85); g.fill(); g.strokeStyle = "rgba(120,190,210,.05)"; g.stroke(); }
  const l = g.createLinearGradient(0, 0, 0, H); l.addColorStop(0, "rgba(250,206,110,.62)"); l.addColorStop(.05, "rgba(190,150,70,.34)"); l.addColorStop(.35, "rgba(40,80,80,.1)"); l.addColorStop(.75, "rgba(0,4,10,.45)"); l.addColorStop(1, "rgba(0,3,8,.8)"); g.fillStyle = l; g.fillRect(0, 0, W, H);
  const v = g.createRadialGradient(W / 2, H * .42, 180, W / 2, H * .42, 760); v.addColorStop(0, "rgba(0,0,0,0)"); v.addColorStop(1, "rgba(0,2,8,.86)"); g.fillStyle = v; g.fillRect(0, 0, W, H);
}));
const rays = (g, t, a) => { add(g); for (let i = 0; i < 7; i++) { const x = -560 + i * 180 + 30 * Math.sin(t * .4 + i * 2), k = .5 + .5 * Math.sin(t * .7 + i * 1.7), q = g.createLinearGradient(0, -H / 2, 0, 200); q.addColorStop(0, css([210, 190, 120], .13 * k * a)); q.addColorStop(1, "rgba(120,190,200,0)"); g.fillStyle = q; g.beginPath(); g.moveTo(x, -H / 2); g.lineTo(x + 60, -H / 2); g.lineTo(x - 30, 260); g.lineTo(x - 190, 260); g.fill(); } over(g); };
// air on its way up
const bubbles = (g, t, n, a, c = [200, 235, 240]) => { const r = rand(9); add(g); for (let i = 0; i < n; i++) { const s = 16 + 46 * r(i), y = 340 - ((t * s + 700 * r(i + 50)) % 700), x = (r(i + 100) - .5) * 1340 + 10 * Math.sin(t * 1.4 + i); dot(g, x, y, 1.6 + 3 * r(i + 150), c, .75 * a * (.4 + .6 * Math.sin(t * 2 + i * 3) ** 2)); } over(g); };
const text = (key, s, size, top, low, glow, gap) => keep("tn" + key, () => { const c = document.createElement("canvas"); c.width = 2600; c.height = 300; const g = c.getContext("2d"); g.scale(2, 2); g.font = `600 ${size}px ${SERIF}`; try { g.letterSpacing = gap + "px"; } catch (e) { /* closer, then */ } g.textAlign = "center"; g.textBaseline = "middle"; const l = g.createLinearGradient(0, 75 - size * .45, 0, 75 + size * .4); l.addColorStop(0, css(top, 1)); l.addColorStop(1, css(low, 1)); g.shadowColor = css(glow, 1); for (const b of [34, 16, 0]) { g.shadowBlur = b; g.fillStyle = l; g.fillText(s, 650 + gap / 2, 75); } return c; });
const word = (g, c, x, y, a, s = 1) => { if (a > .003) { g.globalAlpha = Math.min(1, a); g.drawImage(c, x - 650 * s, y - 75 * s, 1300 * s, 150 * s); g.globalAlpha = 1; } };
/* a card, around its middle: picture, frame, class */
function frame(g, name, gold, a) {
  const x = -CW / 2, y = -CH / 2; g.globalAlpha = a; const c = gold ? ["#fff0b0", "#c9952f", "#7a5312"] : ["#c9b79a", "#6e5a48", "#2e2622"];
  const v = g.createLinearGradient(0, y + CH * .6, 0, y + CH); v.addColorStop(0, "rgba(0,0,0,0)"); v.addColorStop(1, "rgba(0,0,0,.72)"); g.fillStyle = v; g.fillRect(x, y + CH * .6, CW, CH * .4);
  const l = g.createLinearGradient(x, y, -x, -y); l.addColorStop(0, c[0]); l.addColorStop(.35, c[1]); l.addColorStop(.6, c[0]); l.addColorStop(1, c[2]); g.strokeStyle = c[2]; g.lineWidth = 13; g.strokeRect(x + 5, y + 5, CW - 10, CH - 10); g.strokeStyle = l; g.lineWidth = 8; g.strokeRect(x + 5, y + 5, CW - 10, CH - 10); g.lineWidth = 1.6; g.strokeRect(x + 17, y + 17, CW - 34, CH - 34);
  for (const [i, j] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { g.save(); g.translate(i * (CW / 2 - 17), j * (CH / 2 - 17)); g.scale(-i, -j); g.lineWidth = 2.2; g.beginPath(); g.moveTo(0, 46); g.quadraticCurveTo(5, 12, 20, 20); g.quadraticCurveTo(28, 28, 18, 32); g.moveTo(46, 0); g.quadraticCurveTo(12, 5, 20, 20); g.stroke(); g.beginPath(); g.arc(9, 9, 4, 0, TAU); g.fillStyle = c[0]; g.fill(); g.restore(); }
  g.font = `25px ${SERIF}`; g.textAlign = "center"; g.textBaseline = "middle"; g.shadowColor = "#000"; g.shadowBlur = 7; g.fillStyle = "#fbf2dc"; g.fillText(name, 0, CH / 2 - 40); g.fillText(name, 0, CH / 2 - 40); g.shadowBlur = 0; g.globalAlpha = 1;
}
// wet paint: every strip of the picture runs down by its own length
function runny(g, n, k, a) { const i = pic(n); if (!i) return; const m = noise(77), N = 74, w = CW / N, fit = Math.min(i.naturalWidth, i.naturalHeight * CW / CH), x0 = (i.naturalWidth - fit) / 2, sw = fit / N; g.globalAlpha = a; for (let j = 0; j < N; j++) { const q = k * (.15 + 1.25 * m(j / 5, 3, 99, 99) * m(j / 1.7, 8, 99, 99) * 2), y = -CH / 2; g.drawImage(i, x0 + j * sw, 0, sw, i.naturalHeight, -CW / 2 + j * w, y + 34 * q, w + .6, CH * (1 + q * .9)); } g.globalAlpha = 1; }
const LOW = 14; // where the bar's water stands, under the letters
function trueName(g, t, p) {
  over(g); fill(g, [0, 0, 0]); g.textAlign = "center"; const slow = 1 + .035 * ramp(t, 0, 8);
  if (t < 8.5) {
    const on = soft(ramp(t, .1, .8)); g.save(); g.scale(slow, slow); g.globalAlpha = on; g.drawImage(ROOM(), -W / 2, -H / 2, W, H); g.globalAlpha = 1; g.restore(); rays(g, t, on); bubbles(g, t, 46, on * .8);
    // who she says she is, and what the water makes of it
    const rise = soft(ramp(t, 2.7, 4.35)), fall = soft(ramp(t, 4.75, 6.5)), wet = into(ramp(t, 2.2, 4.3)), pop = ramp(t, .55, 1.25), top = fall > 0 ? mix([-CH / 2 - 24], [CH / 2 + 26], fall)[0] : mix([CH / 2 + 26], [-CH / 2 - 24], rise)[0], line = (x) => top + Math.sin(x * .045 + t * 3.1) * 5 + Math.sin(x * .1 - t * 2.3) * 2.6;
    g.save(); g.translate(0, -8 + 3 * Math.sin(t * 1.1)); const s = (1.06 - .06 * out(pop)) * (1 + .012 * t / 8); g.scale(s, s);
    if (pop > 0) {
      add(g); dot(g, 0, 0, 330, mix(GOLD, SEA, ramp(t, 2.6, 4)), .34 * pop * (1 + 1.6 * hump(ramp(t, .55, 1.7)))); over(g);
      g.save(); g.beginPath(); g.rect(-CW / 2, -CH / 2, CW, CH); g.clip(); fill(g, INK, pop);
      if (t < 4.75) { runny(g, "first", wet, pop); frame(g, "Foreigner", 1, pop); }
      else { const i = pic("under"); if (i) g.drawImage(i, -CW / 2, -CH / 2, CW, CH); frame(g, "Pretender", 0, 1); fill(g, [2, 12, 26], .55 * (1 - ramp(t, 5.4, 6.9))); }
      if (t > 2.7 && fall < 1) { // the water inside the card: clear at its skin, black below
        g.beginPath(); g.moveTo(-CW, CH); for (let x = -CW / 2; x <= CW / 2 + 8; x += 8) g.lineTo(x, line(x)); g.lineTo(CW, CH); g.closePath(); const q = g.createLinearGradient(0, top, 0, top + 210); q.addColorStop(0, "rgba(24,82,110,.7)"); q.addColorStop(.25, "rgba(6,32,54,.95)"); q.addColorStop(1, "rgba(1,5,12,1)"); g.fillStyle = q; g.fill();
        g.strokeStyle = "rgba(190,232,240,.85)"; g.lineWidth = 2.4; g.beginPath(); for (let x = -CW / 2; x <= CW / 2 + 8; x += 8) g.lineTo(x, line(x)); g.stroke(); add(g); for (let i = 0; i < 14; i++) { const y = top + 20 + ((i * 61 + 400 - t * 70 % 400) % 400); if (y < CH / 2) dot(g, (rand(3)(i) - .5) * CW * .9, y, 2 + 3 * rand(3)(i + 20), SEA, .6); } over(g);
      }
      if (fall > 0) { const r = rand(21); for (let i = 0; i < 26; i++) { const k = ramp(t, 4.9 + 1.2 * r(i), 6.3 + 1.4 * r(i)); if (k > 0 && k < 1) { const x = (r(i + 40) - .5) * CW * .95, y = -CH / 2 + CH * into(k); if (y < top + 10) { g.strokeStyle = css([150, 205, 222], .5 * hump(k)); g.lineWidth = 1.5 + 2 * r(i + 80); g.lineCap = "round"; g.beginPath(); g.moveTo(x, Math.max(-CH / 2, y - 60 - 60 * r(i + 9))); g.lineTo(x, y); g.stroke(); } } } }
      g.restore(); const white = 1 - ramp(t, .6, 1.35); if (white > 0 && pop > 0) { add(g); g.fillStyle = css([255, 246, 214], .95 * white * Math.min(1, pop * 4)); g.fillRect(-CW / 2, -CH / 2, CW, CH); over(g); }
      // what doesn't fit in the card runs out of it
      const pool = ramp(t, 3, 4.6) * (1 - .55 * ramp(t, 6.2, 7.6)); if (pool > 0) { const r = rand(33); g.fillStyle = "rgba(1,6,13,.97)"; g.beginPath(); g.ellipse(0, CH / 2 + 5, CW * (.5 + .62 * out(pool)), 9 * pool + 2, 0, 0, TAU); g.fill(); g.strokeStyle = css([130, 196, 214], .5 * pool); g.lineWidth = 1.4; g.beginPath(); g.ellipse(0, CH / 2 + 3, CW * (.5 + .6 * out(pool)), 7 * pool + 1, 0, Math.PI, TAU); g.stroke(); g.fillStyle = "rgba(1,6,13,.97)"; for (let i = 0; i < 15; i++) { const k = ramp(t, 2.95 + 1.5 * r(i), 4.5 + 1.8 * r(i)), x = (r(i + 60) - .5) * CW, L = 26 + 70 * r(i + 90); if (k > 0) { const v = 3 + 6 * r(i + 30); g.fillRect(x - v / 2, CH / 2 - 8, v, 8 + 6 * hump(k)); } } }
    } g.restore();
    // the words
    const w = text("emerge", "True Name Emergence", 74, [255, 250, 214], [240, 176, 48], [255, 206, 70], 10), k = ramp(t, 1.45, 1.95), gone = ramp(t, 3.3, 4.3); if (k > 0 && gone < 1) { add(g); dot(g, 0, 0, 560, GOLD, .42 * hump(ramp(t, 1.45, 2.7))); word(g, w, 0, 4 + 26 * into(gone), .55 * hump(ramp(t, 1.45, 2.4)), 1 + .1 * hump(ramp(t, 1.45, 2.4))); over(g); word(g, w, 0, 4 + 26 * into(gone), k * (1 - gone), 1.12 - .12 * out(k)); add(g); for (const s of [-1, 1]) dot(g, s * (500 * out(ramp(t, 1.5, 2.3))), 30, 26, [255, 236, 160], 1.2 * hump(ramp(t, 1.5, 3.2))); over(g); }
    // and then the sea comes in
    const sea = into(ramp(t, 7.2, 8.45)); if (sea > 0) for (let j = 0; j < 4; j++) { const y0 = 400 - 900 * sea + j * 62 * (1 - .5 * sea), f = (x) => y0 + Math.sin(x * .0062 + t * 3.2 + j * 1.9) * 40 + Math.sin(x * .017 - t * 4.4 + j) * 15 + Math.sin(x * .053 + t * 7 + j * 3) * 4; g.beginPath(); g.moveTo(-W, H); for (let x = -W / 2 - 8; x <= W / 2 + 16; x += 8) g.lineTo(x, f(x)); g.lineTo(W, H); g.closePath(); const q = g.createLinearGradient(0, y0 - 50, 0, y0 + 330); q.addColorStop(0, css([[74, 152, 166], [40, 108, 134], [20, 70, 98], [10, 40, 62]][j], .9)); q.addColorStop(.3, css([[22, 82, 106], [12, 56, 82], [6, 34, 56], [3, 18, 32]][j], .97)); q.addColorStop(1, css([2, 7, 14], 1)); g.fillStyle = q; g.fill();
      const n = noise(5 + j); g.lineCap = "round"; for (let i = 0; i < 150; i++) { const r = rand(70 + j), x = (r(i) - .5) * (W + 60), d = 120 * r(i + 200) ** 2.2, L = 8 + 30 * r(i + 400), k = n(x / 60 + t * 2, d / 20 + 4, 99, 99); if (k < .42) continue; g.strokeStyle = css(mix([120, 186, 196], [240, 250, 250], 1 - d / 120), (k - .3) * 1.1 * (1 - d / 140)); g.lineWidth = 1 + 3.4 * r(i + 600) * (1 - d / 150); g.beginPath(); g.moveTo(x - L, f(x - L) + d); g.quadraticCurveTo(x, f(x) + d - 3, x + L, f(x + L) + d); g.stroke(); } }
    return;
  }
  /* the name */
  const u = t - 8.4, on = soft(ramp(u, 0, .9)), sun = soft(ramp(t, 12.35, 14.2)), last = soft(ramp(t, 14.4, 15.5)), z = 1.16 - .08 * ramp(u, 0, 12.6), live = soft(ramp(t, 17.0, 17.5));
  g.save(); g.scale(z, z); put(g, "drowned", -W / 2, -H / 2, W, H, on); g.restore(); fill(g, [2, 7, 16], .62 - .3 * sun + .08 * last); if (sun) { add(g); dot(g, 0, -90, 520, [255, 168, 54], .3 * sun); over(g); }
  bubbles(g, t, 34, on * (1 - .5 * sun), sun > .5 ? [255, 226, 150] : undefined);
  if (last > 0) { // she, and her card
    const x = -330 + 26 * (1 - out(ramp(t, 14.4, 15.6))); g.save(); g.beginPath(); g.rect(-W / 2, -H / 2, W, H); g.clip(); add(g); dot(g, x, -40, 330, GOLD, .26 * live); over(g); const fw = 640, fh = 680; put(g, "empty", x - fw * .53, -H / 2 + 14, fw, fh, last); put(g, "herself", x - fw * .53, -H / 2 + 14, fw, fh, last * live); g.restore();
    const s = .74, q = out(ramp(t, 14.7, 15.6)); g.save(); g.translate(330 + 30 * (1 - q), -112); g.scale(s, s); add(g); dot(g, 0, 0, 330, GOLD, .22 * q + .3 * hump(ramp(t, 15, 16.2))); over(g); put(g, "herCard", -CW / 2, -CH / 2, CW, CH, q); frame(g, "Pretender", 1, q); const sh = ramp(t, 15.6, 16.4); if (sh > 0 && sh < 1) { g.beginPath(); g.rect(-CW / 2, -CH / 2, CW, CH); g.clip(); add(g); const x0 = -CW + 2 * CW * sh, l = g.createLinearGradient(x0 - 60, -20, x0 + 60, 20); l.addColorStop(0, "rgba(255,250,220,0)"); l.addColorStop(.5, "rgba(255,250,220,.6)"); l.addColorStop(1, "rgba(255,250,220,0)"); g.fillStyle = l; g.fillRect(-CW, -CH, 2 * CW, 2 * CH); } g.restore();
  }
  const y = 212 * soft(ramp(t, 14.2, 15.3)), bar = out(ramp(u, .35, 1.1)); if (bar > 0) {
    g.save(); g.translate(0, y); g.beginPath(); g.rect(-W / 2, -90, W, 190); g.clip(); const l = g.createLinearGradient(0, -56, 0, 56); l.addColorStop(0, `rgba(86,98,108,${.9 * bar})`); l.addColorStop(.5, `rgba(30,40,50,${.9 * bar})`); l.addColorStop(1, `rgba(70,80,90,${.9 * bar})`); g.fillStyle = l; g.fillRect(-W / 2, -56 * bar, W, 112 * bar); g.fillStyle = css([226, 238, 240], .9 * bar); g.fillRect(-W / 2, -57 * bar, W, 1.8); g.fillRect(-W / 2, 55 * bar, W, 1.8);
    g.strokeStyle = css([240, 246, 246], .9 * bar); g.lineWidth = 2; for (const s of [-1, 1]) { g.beginPath(); for (let x = -190; x <= 190; x += 5) g.lineTo(x, s * (57 + 8 * Math.abs(Math.sin(x / 190 * Math.PI * 2.5)) * (1 - Math.abs(x) / 210)) * bar); g.stroke(); }
    g.font = `21px ${SERIF}`; g.textBaseline = "middle"; g.shadowColor = "#fff"; g.shadowBlur = 8; g.fillStyle = css([250, 252, 250], bar); g.fillText("True Name", 0, -35); g.shadowBlur = 0; g.fillStyle = css([240, 246, 246], .85 * bar); for (const s of [-1, 1]) { g.beginPath(); g.moveTo(s * 64, -35); g.lineTo(s * 72, -40); g.lineTo(s * 96, -35); g.lineTo(s * 72, -30); g.fill(); }
    // one name runs like wet ink, the other comes up where it went under
    const a = text("gogh", "Van Gogh", 74, [176, 222, 246], [44, 112, 190], [40, 110, 200], 4), b = text("zon", "Zonneke", 82, [255, 248, 206], [255, 178, 30], [255, 176, 40], 6), m = noise(51), N = 260, cw = 1300 / N, S = 10, base = S + 36; const mid = 10;
    g.save(); g.beginPath(); g.rect(-W / 2, -56, W, 56 + base); g.clip();
    if (t < 9.95) word(g, a, 0, mid, ramp(u, .7, 1.35)); else if (t < 11.9) for (let j = 60; j < 200; j++) { const d = .75 * m(j / 7, 1, 99, 99) + .25 * m(j / 2, 5, 99, 99), k = into(ramp(t, 9.95 + .65 * d, 11 + .75 * d)); if (k < 1) { g.globalAlpha = 1 - k * k; g.drawImage(a, j * 2 * cw, 0, 2 * cw, 300, -650 + j * cw + Math.sin(j * .5 + t * 3) * 1.5 * k, mid - 75 + 62 * k, cw + .4, 150 * (1 + 1.1 * k)); } }
    if (t > 10.9) { if (t > 12.6) word(g, b, 0, mid, 1); else for (let j = 50; j < 210; j++) { const d = Math.abs(j - 130) / 80 * .5 + .4 * m(j / 6, 9, 99, 99), k = out(ramp(t, 10.9 + .6 * d, 11.8 + .75 * d)); if (k > 0) { g.globalAlpha = Math.min(1, k * 1.4); g.drawImage(b, j * 2 * cw, 0, 2 * cw, 300, -650 + j * cw + Math.sin(j * .35 + t * 5) * 5 * (1 - k), mid - 75 + 78 * (1 - k) + Math.sin(j * .2 - t * 7) * 6 * (1 - k), cw + .4, 150); } } }
    g.globalAlpha = 1; g.restore();
    const w = hump(ramp(t, 9.9, 12.9)); if (w > 0) { const wide = 290 + 150 * w; g.lineWidth = 2.4; for (let i = 0; i < 3; i++) { g.strokeStyle = css(mix(SEA, GOLD, ramp(t, 10.8, 11.9)), (.95 - i * .3) * w); g.beginPath(); for (let x = -wide; x <= wide; x += 8) g.lineTo(x, base - 3 + i * 4 + Math.sin(x * .05 + t * (5 + i) + i) * (3.4 - i) * (1 - Math.abs(x) / wide)); g.stroke(); } const r = rand(63); add(g); for (let i = 0; i < 40; i++) { const k = ramp(t, 10.6 + 1.1 * r(i), 11.5 + 1.3 * r(i)); if (k > 0 && k < 1) dot(g, (r(i + 50) - .5) * 520, base - 74 * Math.sin(Math.PI * k) * (.4 + r(i + 90)), 3 + 4 * r(i + 130), mix(SEA, GOLD, r(i + 170)), 1.1 * (1 - k * .5)); } over(g); }
    g.restore(); const f = ramp(t, 12.3, 13.9); if (f > 0 && f < 1) { add(g); const k = hump(Math.pow(f, .45)); dot(g, 0, mid + y, 90 + 420 * out(f), [255, 190, 70], 1.1 * k); dot(g, 0, mid + y, 46, [255, 250, 225], 1.6 * k); g.fillStyle = css([255, 236, 170], .55 * k); for (let i = 0; i < 24; i++) { const q = i / 24 * TAU + .05 * t, L = (240 + 260 * rand(5)(i)) * out(f); g.beginPath(); g.moveTo(Math.cos(q - .02) * 30, y + mid + Math.sin(q - .02) * 30); g.lineTo(Math.cos(q) * L, y + mid + Math.sin(q) * L * .75); g.lineTo(Math.cos(q + .02) * 30, y + mid + Math.sin(q + .02) * 30); g.fill(); } over(g); }
  }
  // she looks up, and it's August
  if (live > 0) { const r = rand(88), a = live; for (let i = 0; i < 34; i++) { const s = 34 + 46 * r(i), q = (t - 17) * s + 760 * r(i + 40) - 40, yy = -H / 2 - 40 + q % 760, x = (r(i + 80) - .5) * 1400 + 40 * Math.sin(t * .9 + i); g.save(); g.translate(x, yy); g.rotate(t * (.5 + r(i + 7)) + i); g.scale(1, .35 + .5 * Math.abs(Math.sin(t * 1.3 + i * 2))); g.globalAlpha = a * .95 * ramp(q, 0, 60); g.fillStyle = css(mix([240, 160, 24], [255, 216, 74], r(i + 120)), 1); g.beginPath(); g.moveTo(0, -13); g.quadraticCurveTo(9, 0, 0, 13); g.quadraticCurveTo(-9, 0, 0, -13); g.fill(); g.restore(); } g.globalAlpha = 1; add(g); fill(g, [255, 226, 150], .17 * hump(ramp(t, 16.95, 17.8))); over(g); }
  fill(g, [0, 0, 0], ramp(t, p.sec - 1.3, p.sec - .2));
}

/* the register: the last line on the page, with the first n letters of the name on it. The newest one is being written */
const HAND = { // each letter as the pen goes, x from left to right and y up from the line; a tall one is 1 high
  Z: [.84, [[.04, .93], [.3, .98], [.66, .96], [.4, .5], [.02, .03], [.3, .05], [.7, .02]]],
  o: [.66, [[.32, .58], [.1, .5], [.03, .25], [.14, .03], [.38, .01], [.54, .2], [.5, .46], [.3, .6], [.4, .52], [.6, .5]]],
  n: [.68, [[.05, .56], [.07, .3], [.06, .01]], [[.07, .34], [.2, .55], [.38, .58], [.47, .4], [.48, .14], [.54, .01], [.66, .08]]],
  e: [.62, [[.05, .26], [.3, .32], [.48, .42], [.38, .58], [.16, .54], [.04, .28], [.14, .04], [.36, .01], [.58, .12]]],
  k: [.66, [[.08, .99], [.1, .5], [.06, .01]], [[.5, .56], [.26, .34], [.1, .26], [.3, .22], [.46, .04], [.62, .02]]]
}, NAME = "Zonneke";
const path = (p) => { const l = [], at = (i) => p[Math.max(0, Math.min(p.length - 1, i))]; for (let i = 0; i < p.length - 1; i++) for (let j = 0; j < 14; j++) { const t = j / 14, [a, b, c, d] = [at(i - 1), at(i), at(i + 1), at(i + 2)], f = (k) => .5 * (2 * b[k] + (c[k] - a[k]) * t + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * t * t + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * t * t * t); l.push([f(0), f(1)]); } l.push(at(p.length - 1)); return l; };
const LINES = () => keep("ownhand", () => Object.fromEntries(Object.entries(HAND).map(([k, v]) => [k, {w: v[0], s: v.slice(1).map(path)}])));
function ledger(g, t, p) {
  const n = +/(\d)$/.exec(p.name)[1], L = LINES(), S = 80, y0 = 62; over(g); let x = -478;
  const blot = keep("ownblot", () => paint(640, 220, (c) => { const m = noise(37), i = c.createImageData(640, 220); for (let y = 0; y < 220; y++) for (let q = 0; q < 640; q++) { const e = 1 - Math.hypot((q - 320) / 300, (y - 110) / 92), v = lim(e * 1.6 + .9 * (m(q / 46, y / 34, 99, 99) - .55)), k = (y * 640 + q) * 4; i.data[k] = 104; i.data[k + 1] = 150; i.data[k + 2] = 196; i.data[k + 3] = 255 * (v > .03 ? .15 + .22 * v + (v < .13 ? .2 : 0) : 0) * Math.min(1, v * 14); } c.putImageData(i, 0, 0); }));
  g.globalAlpha = 1 - .6 * n / 7; g.drawImage(blot, x - 30, y0 - 112, 480, 176); g.globalAlpha = 1;
  g.strokeStyle = "rgba(66,72,104,.75)"; g.lineWidth = 2; g.beginPath(); g.moveTo(-492, y0 + 12); g.lineTo(-92, y0 + 11); g.stroke();
  g.font = `italic 24px ${SERIF}`; g.textAlign = "left"; g.textBaseline = "alphabetic"; g.fillStyle = "rgba(58,62,96,.95)"; g.fillText("Missing. A girl who sold fries. Went up on the roof", -70, y0 - 24); g.fillText("of the town hall, and did not come down.", -70, y0 + 8);
  g.lineCap = g.lineJoin = "round";
  for (let i = 0; i < n; i++) {
    const c = L[NAME[i]], all = c.s.reduce((a, s) => a + s.length, 0); let left = i < n - 1 ? all : Math.ceil(all * soft(ramp(t, .05, .85))), nib = null; const wet = i < n - 1 ? 0 : 1 - ramp(t, 1.2, 3.5);
    for (const s of c.s) { const m = Math.min(left, s.length); left -= m; for (let j = 1; j < m; j++) { const [a, b] = s[j - 1], [u, v] = s[j], dy = v - b, dx = u - a, w = 4.2 + 3.4 * lim(-dy * 14) + .8 * Math.sin(j * .4 + i); g.strokeStyle = css(mix([24, 30, 74], [36, 62, 150], wet * .7), 1); g.lineWidth = w; g.beginPath(); g.moveTo(x + a * S, y0 - b * S); g.lineTo(x + u * S, y0 - v * S); g.stroke(); nib = [x + u * S, y0 - v * S]; } }
    if (i === n - 1 && nib && t < .95) { const [a, b] = nib; g.save(); g.translate(a, b); g.rotate(.62); g.fillStyle = "rgba(40,30,20,.18)"; g.fillRect(8, -34, 20, -190); g.fillStyle = "#d8b050"; g.beginPath(); g.moveTo(0, 0); g.lineTo(9, -34); g.lineTo(-9, -34); g.fill(); g.fillStyle = "#17171d"; g.beginPath(); g.roundRect(-11, -238, 22, 206, 9); g.fill(); g.fillStyle = "rgba(255,255,255,.2)"; g.fillRect(-6, -226, 4, 186); g.fillStyle = "#d8b050"; g.fillRect(-11, -112, 22, 6); g.restore(); }
    x += c.w * S;
  }
}
/* the last card, over the field */
function august(g, t, p) {
  const line = (s, y, size, k, style = "", c = [255, 250, 232]) => { if (k <= 0) return; g.save(); g.font = `${style} ${size}px ${SERIF}`; g.textAlign = "center"; g.textBaseline = "middle"; g.shadowColor = `rgba(20,12,0,${.9 * k})`; g.shadowBlur = 16; g.shadowOffsetY = 2; g.fillStyle = css(c, k); for (let i = 0; i < 2; i++) g.fillText(s, 0, y); g.restore(); };
  over(g); const dark = soft(ramp(t, 6.2, 8.2)); fill(g, [14, 12, 20], .2 + .5 * dark);
  const a = soft(ramp(t, 1.2, 2.8)) * (1 - ramp(t, 5.8, 6.8)); line("August", -60, 104, a); line("for whoever comes home late", 24, 28, soft(ramp(t, 2.6, 4)) * (1 - ramp(t, 5.8, 6.8)), "italic");
  const b = 1 - ramp(t, p.sec - 1.9, p.sec - .9); line("On the night of January 31, 1953, the sea took 1,836 people in the Netherlands.", -70, 27, soft(ramp(t, 7.4, 8.8)) * b); line("This village is made up. They weren\u2019t.", -22, 27, soft(ramp(t, 9.2, 10.4)) * b); line("Their names are still read out loud.", 58, 26, soft(ramp(t, 11.2, 12.6)) * b, "italic", [255, 222, 140]);
  fill(g, [0, 0, 0], ramp(t, p.sec - 1.1, p.sec - .1));
}
window.FGL_FX.add([[/own_ledger/, "ownLedger", {loop: 1, best: 2, flat: 1, wide: 1}], [/own_truename/, "ownTrueName", {sec: 21, best: 17.6, flat: 1, wide: 1}], [/own_august/, "ownAugust", {sec: 17, best: 12.8, flat: 1, wide: 1}]]);
const M = window.FGL_MOMENTS; M.add("ownTrueName", trueName, [() => Object.keys(P).forEach(pic), ROOM]); M.add("ownLedger", ledger, []); M.add("ownAugust", august, []);
})();
