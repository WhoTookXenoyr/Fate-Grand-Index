/* Fate/Grand Librorum: the clock of ten slices that opens most parts of one chapter.
   The game calls it bit_talk_yuga_clock_01 to 16. That animation isn't on Atlas Academy, so this is our own drawing of one like
   it; places, sizes and times were measured from recordings. The dial and its pointer are drawn once, the first time a scene
   needs them, and after that only moved about. Units are the stage's own (1344 wide), and angles go round from the top. */
(() => {
"use strict";
const TAU = Math.PI * 2, DEG = Math.PI / 180, K = 1.5; // K: pixels for each unit of the drawings that are kept
const lim = (x) => Math.max(0, Math.min(1, x)), ease = (k) => .5 - .5 * Math.cos(Math.PI * lim(k)), ramp = (t, a, b) => lim((t - a) / (b - a));
const T = window.FGL_FX.tools, rand = T.rand, OUT = 383, PIC = 312, HUB = 179;

/* ---- the pieces ---- */
const canvas = (w, h) => { const c = document.createElement("canvas"); c.width = Math.round(w * K); c.height = Math.round(h * K); const g = c.getContext("2d"); g.scale(K, K); g.translate(w / 2, h / 2); g.lineCap = g.lineJoin = "round"; return [c, g]; };
const line = (g, c, w, f) => { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); f(); g.stroke(); };
const area = (g, c, f) => { g.fillStyle = c; g.beginPath(); f(); g.closePath(); g.fill(); };
const disc = (g, x, y, r, c) => area(g, c, () => g.arc(x, y, r, 0, TAU));
const curl = (g, x, y, r, a, d, n) => { for (let i = 0; i <= 22; i++) { const k = i / 22, b = a + d * k * TAU * n, q = r * (1 - k * .86); g[i ? "lineTo" : "moveTo"](x + Math.cos(b) * q, y + Math.sin(b) * q); } };
const shade = (g, y0, y1, ...c) => { const s = g.createLinearGradient(0, y0, 0, y1); c.forEach((v, i) => s.addColorStop(i / (c.length - 1), v)); return s; };
// a cloud the way old scrolls have them: a heap of curls
function cloud(g, x, y, s, c, ink, seed) {
  const r = rand(seed), l = [[-1.25, .18, .62], [1.2, .2, .66], [-.62, -.32, .72], [.6, -.36, .74], [0, -.62, .7], [-.72, .34, .62], [.7, .38, .6], [0, .12, .86]];
  l.forEach(([u, v, q], i) => { const X = x + u * s, Y = y + v * s * .8, R = q * s * (.88 + r(i) * .24), d = r(i + 9) < .5 ? -1 : 1; disc(g, X, Y, R, c); line(g, ink, s * .06, () => { g.arc(X, Y, R, 0, TAU); }); line(g, ink, s * .055, () => curl(g, X, Y, R * .74, r(i + 20) * TAU, d, 1.7)); });
}
function gear(g, x, y, r, teeth, c, dark, spokes) {
  area(g, dark, () => { for (let i = 0; i < teeth * 4; i++) { const b = i / teeth / 4 * TAU, q = (i & 3) < 2 ? r : r * .87; g.lineTo(x + Math.cos(b) * q, y + Math.sin(b) * q); } });
  g.save(); g.beginPath(); g.arc(x, y, r * .85, 0, TAU); g.clip(); disc(g, x, y, r * .85, c); if (spokes) { disc(g, x, y, r * .66, "#0b0907"); for (let i = 0; i < spokes; i++) line(g, c, r * .1, () => { const b = i / spokes * TAU + .3; g.moveTo(x, y); g.lineTo(x + Math.cos(b) * r * .72, y + Math.sin(b) * r * .72); }); disc(g, x, y, r * .2, c); } line(g, dark, r * .05, () => g.arc(x, y, r * .74, 0, TAU)); g.restore();
  line(g, "#ffe7ae40", r * .035, () => g.arc(x, y, r * .83, -2.6, -.9)); disc(g, x, y, r * .09, "#1c150c");
}
// what stands on top: gears between two silver pillars
function works(g) {
  gear(g, -66, -418, 56, 26, "#5d4c30", "#3c301d", 5); gear(g, -31, -462, 25, 16, "#6e5636", "#43341f", 4); gear(g, -106, -382, 34, 20, "#7c5f3a", "#4a3821", 0); gear(g, 182, -338, 44, 20, "#4d412d", "#32291b", 5); gear(g, -199, -330, 21, 18, "#77716a", "#4b4742", 0); gear(g, 82, -380, 14, 12, "#77572f", "#452f16", 0);
  gear(g, 0, -394, 74, 44, "#66563a", "#3f341f", 8); line(g, "#4b3d26", 7, () => g.arc(0, -394, 50, 0, TAU)); gear(g, -22, -412, 27, 26, "#a08a5c", "#6a5834", 4); gear(g, 70, -440, 25, 26, "#a7873f", "#6e5620", 0);
  line(g, "#4a4a46", 5, () => { g.moveTo(-112, -398); g.lineTo(112, -398); }); line(g, "#b9b8b0", 1.6, () => { g.moveTo(-112, -399); g.lineTo(112, -399); });
  for (const s of [-1, 1]) { g.save(); g.scale(s, 1); for (const [x, y, w] of [[158, -350, 9], [140, -346, 7], [122, -352, 7], [104, -352, 6]]) line(g, shade(g, -400, -340, "#a5a5a0", "#5c5c58"), w, () => { g.moveTo(109, -400); g.quadraticCurveTo(109 + (x - 109) * .25, -372, x, y); }); area(g, "#8f8f8a", () => { g.moveTo(86, -436); g.quadraticCurveTo(106, -424, 122, -398); g.lineTo(98, -396); g.quadraticCurveTo(100, -420, 86, -436); }); disc(g, 109, -398, 12, "#7d7d78"); line(g, "#c9c9c2", 1.6, () => g.arc(109, -398, 8, 0, TAU)); disc(g, 109, -398, 3, "#d8d8d0"); g.restore(); }
}
/* the golden ring: pointed arches with flowers and scrolls, and hanging petals where two of them meet */
function ring(g) {
  disc(g, 0, 0, OUT, "#3f2d19"); disc(g, 0, 0, OUT - 2.5, "#b2935a"); disc(g, 0, 0, OUT - 6, "#6f5230"); const n = 20, ink = "#6a4c29", pale = "#ecd9a4", w = Math.PI * 355 / n, gold = shade(g, -30, 26, "#dcc282", "#c4a663", "#b6965a");
  for (let i = 0; i < n; i++) {
    const arch = (k, d) => { g.moveTo(-w * k, 23); g.bezierCurveTo(-w * 1.02 * k, 0, -w * .34 * k, 0 + d, 0, -25 + d); g.bezierCurveTo(w * .34 * k, d, w * 1.02 * k, 0, w * k, 23); };
    // the hanging petal between two arches
    g.save(); g.rotate((i + .5) / n * TAU); g.translate(0, -355); const petal = (k) => { g.moveTo(-w * .8 * k, -21); g.bezierCurveTo(-w * .5 * k, -21, -w * .3 * k, 0, 0, 13 * k); g.bezierCurveTo(w * .3 * k, 0, w * .5 * k, -21, w * .8 * k, -21); }; area(g, gold, () => petal(1)); line(g, pale, 1, () => petal(.9));
    for (const s of [-1, 1]) { line(g, ink, 1.7, () => curl(g, s * 13, -13, 6.5, s > 0 ? Math.PI : 0, -s, 1.4)); line(g, ink, 1.4, () => { g.moveTo(s * 3, 2); g.quadraticCurveTo(s * 6, -10, s * 24, -18); }); line(g, ink, 1.2, () => { g.moveTo(s * 22, -13); g.quadraticCurveTo(s * 28, -18, s * 36, -18); }); } area(g, ink, () => { g.moveTo(0, -18); g.quadraticCurveTo(4.5, -8, 0, 3); g.quadraticCurveTo(-4.5, -8, 0, -18); }); g.restore();
    g.save(); g.rotate(i / n * TAU); g.translate(0, -355); area(g, "#5d4326", () => arch(1.03, -2)); area(g, gold, () => arch(.93, 4)); line(g, pale, 1.2, () => arch(.98, 1)); line(g, ink, 1.6, () => arch(.8, 9));
    if (i % 2) { for (const s of [-1, 1]) { line(g, ink, 2, () => curl(g, s * 17, 10, 8, s > 0 ? 2.6 : .5, s, 1.5)); line(g, ink, 1.8, () => curl(g, s * 34, 15, 5, 0, -s, 1.3)); line(g, ink, 1.6, () => { g.moveTo(s * 2, 3); g.quadraticCurveTo(s * 14, -4, s * 27, 4); g.quadraticCurveTo(s * 36, 9, s * 44, 20); }); line(g, ink, 1.3, () => { g.moveTo(s * 3, 21); g.quadraticCurveTo(s * 14, 21, s * 26, 21); }); } area(g, ink, () => { g.moveTo(0, -11); g.quadraticCurveTo(7, 4, 0, 19); g.quadraticCurveTo(-7, 4, 0, -11); }); area(g, pale, () => { g.moveTo(0, -4); g.quadraticCurveTo(3.4, 5, 0, 13); g.quadraticCurveTo(-3.4, 5, 0, -4); }); }
    else { for (let j = -3; j <= 3; j++) { g.save(); g.translate(0, 20); g.rotate(j * .43); area(g, ink, () => { g.moveTo(0, 0); g.quadraticCurveTo(7, -13, 0, -25 + Math.abs(j) * 2); g.quadraticCurveTo(-7, -13, 0, 0); }); area(g, "#d9bf80", () => { g.moveTo(0, -5); g.quadraticCurveTo(3.2, -13, 0, -20 + Math.abs(j) * 2); g.quadraticCurveTo(-3.2, -13, 0, -5); }); g.restore(); } for (const s of [-1, 1]) line(g, ink, 1.7, () => curl(g, s * 37, 15, 5.5, 0, -s, 1.4)); }
    g.restore();
  }
  // worn: darker towards the edges, a little uneven
  const v = g.createRadialGradient(0, 0, 330, 0, 0, OUT); v.addColorStop(0, "#1c100077"); v.addColorStop(.22, "#1c100000"); v.addColorStop(.75, "#1c100000"); v.addColorStop(1, "#1c100088"); g.fillStyle = v; g.beginPath(); g.arc(0, 0, OUT, 0, TAU); g.fill();
  line(g, "#f3e2ad55", 1.6, () => g.arc(0, 0, OUT - 4, 0, TAU)); line(g, "#4a3319", 5, () => g.arc(0, 0, 331, 0, TAU));
  disc(g, 0, 0, 329, "#33443c"); line(g, "#1f2b26", 3, () => g.arc(0, 0, 327, 0, TAU)); disc(g, 0, 0, 318, "#7e1b0c"); line(g, "#c23a1e", 2, () => g.arc(0, 0, 316, 0, TAU));
}
const wedge = (g, from, to, f) => { g.save(); g.beginPath(); g.moveTo(0, 0); g.arc(0, 0, PIC, (from - 90) * DEG, (to - 90) * DEG); g.closePath(); g.clip(); f(); g.restore(); };
// hills behind hills, each with a dark edge
const hills = (g, y, h, w, c, ink, seed, sharp) => { const r = rand(seed), p = []; for (let x = -340; x <= 360; x += w) p.push([x + r(x + 400) * w * .5, y - h * (.35 + r(x + 900) * .65)]); const path = () => { g.moveTo(-340, y + 60); p.forEach(([x, q], i) => { if (sharp) { g.lineTo(x, q); g.lineTo(x + w * .52, y + 8); } else if (i) { const [a, b] = p[i - 1]; g.quadraticCurveTo((a + x) / 2, Math.max(b, q) + h * .55, x, q); } else g.lineTo(x, q); }); g.lineTo(360, y + 60); }; area(g, c, path); line(g, ink, 1.6, path); return p; };
const water = (g, x, y, w, s) => { area(g, "#35b4ea", () => { g.moveTo(x - w, y); g.quadraticCurveTo(x - w * .4, y - 9 * s, x + w * .2, y - 3 * s); g.quadraticCurveTo(x + w * .7, y + 1, x + w, y - 2); g.quadraticCurveTo(x + w * .5, y + 11 * s, x - w * .2, y + 9 * s); g.quadraticCurveTo(x - w * .7, y + 7, x - w, y); }); for (let i = 0; i < 3; i++) line(g, "#d8f6ff", 1.3, () => { const X = x - w * .5 + i * w * .45; g.arc(X, y + 3 * s, 5 * s, Math.PI, TAU * .98); }); };
const blossom = (g, x, y, s, seed) => { const r = rand(seed); for (let i = 0; i < 16; i++) disc(g, x + (r(i) - .5) * 44 * s, y + (r(i + 20) - .5) * 13 * s, (2.4 + r(i + 40) * 2.8) * s, ["#f39ac0", "#ffc4dc", "#dd6d9f"][i % 3]); };
function spring(g) {
  g.fillStyle = shade(g, -312, -200, "#1f8fe0", "#9fe3fb"); g.fillRect(0, -312, 312, 130);
  for (let i = 0; i < 14; i++) { const y = -198 + i * 38; g.fillStyle = "#fff"; hills(g, y, 44, 96, shade(g, y - 40, y + 26, i % 3 ? "#7fd04a" : "#a4de5c", "#3f9a2c", "#c5ec86"), "#2f7a24", 40 + i); }
  [[196, -108, 48], [262, -70, 40], [276, 8, 42], [206, 96, 44], [232, 172, 52]].forEach(([x, y, w]) => water(g, x, y, w, 1.1));
  [[118, -196], [200, -206], [246, -164], [160, -148], [226, -128], [288, -118], [196, -42], [250, -24], [298, -36], [222, 42], [276, 52], [206, 74], [290, 92], [200, 132], [262, 128], [166, 160], [236, 210]].forEach(([x, y], i) => blossom(g, x, y, 1.05, 70 + i));
  [[34, -282, 25], [84, -290, 22], [30, -228, 27], [70, -214, 19], [132, -256, 23], [168, -238, 15], [222, -92, 24], [262, -84, 21], [204, -46, 20], [196, 78, 23], [240, 74, 17], [172, 142, 24], [214, 150, 18], [178, 212, 26], [226, 202, 17], [262, 28, 12]].forEach(([x, y, s], i) => cloud(g, x, y, s, "#ecdcc8", "#a2836b", i + 3));
}
function city(g) {
  g.fillStyle = shade(g, 70, 200, "#123a92", "#6fb2ee"); g.fillRect(-312, 60, 520, 260);
  // houses with galleries, then the temple of gold
  const house = (x, y, w, h, c, roof) => { g.fillStyle = c; g.fillRect(x, y, w, h); g.fillStyle = roof; g.fillRect(x - 4, y - 7, w + 8, 8); g.fillRect(x - 3, y + h * .46, w + 6, 6); g.strokeStyle = "#6d3d1f"; g.lineWidth = 1.2; g.strokeRect(x, y, w, h); for (let i = 8; i < w - 8; i += 17) { area(g, "#7a4a2a", () => { g.moveTo(x + i, y + h * .4); g.arc(x + i + 5, y + h * .2, 5, Math.PI, 0); g.lineTo(x + i + 10, y + h * .4); }); area(g, "#7a4a2a", () => { g.moveTo(x + i, y + h * .92); g.arc(x + i + 5, y + h * .7, 5, Math.PI, 0); g.lineTo(x + i + 10, y + h * .92); }); } };
  const spire = (x, y, w, h) => { area(g, shade(g, y - h, y, "#fff0a0", "#f2b227", "#c97c10"), () => { g.moveTo(x - w, y); g.lineTo(x - w * .8, y - h * .45); g.lineTo(x - w * .4, y - h * .55); g.lineTo(x - w * .3, y - h * .82); g.lineTo(x, y - h); g.lineTo(x + w * .3, y - h * .82); g.lineTo(x + w * .4, y - h * .55); g.lineTo(x + w * .8, y - h * .45); g.lineTo(x + w, y); }); for (let i = 1; i < 6; i++) line(g, "#a8640d", 1.2, () => { g.moveTo(x - w * (.9 - i * .11), y - h * i * .13); g.lineTo(x + w * (.9 - i * .11), y - h * i * .13); }); };
  spire(-250, 180, 34, 92); spire(-280, 182, 16, 48); spire(-220, 184, 17, 56);
  house(-206, 128, 96, 82, "#f1cf86", "#8d4a63"); house(-128, 118, 40, 130, "#d0512a", "#f3d9a0"); house(-20, 196, 60, 60, "#f1cf86", "#8d4a63"); house(38, 210, 34, 50, "#f6e6c4", "#b23a1c");
  // the court with its fountain
  area(g, shade(g, 170, 250, "#f0d694", "#cfa259"), () => { g.moveTo(-92, 250); g.lineTo(-78, 178); g.lineTo(-22, 178); g.lineTo(0, 250); }); for (let i = 0; i < 7; i++) line(g, "#b98d4c", 1, () => { g.moveTo(-90 + i * 15, 250); g.lineTo(-76 + i * 9, 180); }); for (const [y, w] of [[226, 26], [208, 17], [192, 9]]) { area(g, "#fff2cf", () => g.ellipse(-52, y, w, w * .3, 0, 0, TAU)); line(g, "#a77a3e", 1.4, () => g.ellipse(-52, y, w, w * .3, 0, 0, TAU)); area(g, "#59c3f0", () => g.ellipse(-52, y - 1, w * .7, w * .18, 0, 0, TAU)); } line(g, "#e9fbff", 2, () => { g.moveTo(-52, 206); g.lineTo(-52, 178); });
  [[-6, 206], [6, 244], [66, 252], [-102, 246], [-84, 184], [-176, 224], [84, 238], [-146, 238]].forEach(([x, y], i) => { const r = rand(i + 7); for (let j = 0; j < 9; j++) disc(g, x + (r(j) - .5) * 28, y + (r(j + 10) - .5) * 15, 5 + r(j + 20) * 3, j % 2 ? "#2f7d46" : "#1d5c34"); });
  // the red wall and its gate, and the sea in front
  g.fillStyle = shade(g, 236, 292, "#e2502a", "#a92813"); g.fillRect(-240, 244, 440, 50); g.fillStyle = "#c33a1c"; for (let x = -240; x < 200; x += 12) g.fillRect(x, 238, 7, 8); for (const x of [-120, -66, -8, 54, 116]) { g.fillStyle = "#d1431f"; g.fillRect(x, 230, 16, 64); g.fillStyle = "#f3d9a0"; g.fillRect(x - 2, 228, 20, 4); g.strokeStyle = "#7d1c0b"; g.lineWidth = 1; g.strokeRect(x, 230, 16, 64); }
  area(g, "#f6cf74", () => { g.moveTo(-52, 292); g.lineTo(-52, 264); g.arc(-37, 264, 15, Math.PI, 0); g.lineTo(-22, 292); }); area(g, "#a5561c", () => { g.moveTo(-46, 292); g.lineTo(-46, 266); g.arc(-37, 266, 9, Math.PI, 0); g.lineTo(-28, 292); });
  for (let j = 0; j < 4; j++) for (let x = -250 + (j % 2) * 8; x < 220; x += 16) { const y = 288 + j * 8; disc(g, x, y, 9, ["#1f63b8", "#2b7fd2"][j % 2]); for (const q of [7.5, 4.6, 1.8]) line(g, "#cdeaff", 1.2, () => g.arc(x, y, q, Math.PI, TAU)); }
  [[-288, 132, 17], [-256, 214, 21], [-228, 244, 17], [-150, 252, 22], [-116, 262, 15], [-186, 108, 22], [-148, 104, 18], [-224, 98, 15], [58, 178, 25], [102, 186, 23], [28, 172, 17], [140, 214, 22], [120, 236, 17], [166, 236, 18], [84, 212, 15]].forEach(([x, y, s], i) => cloud(g, x, y, s, "#d3ae66", "#7e5a26", i + 60));
}
function dusk(g) {
  g.fillStyle = shade(g, -250, 120, "#7c2c08", "#c55f16", "#5b2106"); g.fillRect(-312, -260, 330, 380);
  for (let i = 0; i < 9; i++) { const y = -166 + i * 40; for (const [x, q] of hills(g, y, 74, 84, shade(g, y - 54, y + 30, i % 2 ? "#f79a3a" : "#e07c26", "#a34a10", "#5f2607"), "#401704", 110 + i, 1)) for (const s of [-10, 0, 11]) line(g, "#5a210688", 1.2, () => { g.moveTo(x, q + 3); g.quadraticCurveTo(x + s * .4, q + 18, x + s * 1.8, q + 38); }); }
  [[-196, -212, 20], [-164, -236, 17], [-226, -184, 15], [-128, -150, 14], [-284, -74, 20], [-248, -62, 16], [-196, -96, 13], [-284, 66, 23], [-248, 78, 19], [-212, 62, 14], [-296, 18, 12]].forEach(([x, y, s], i) => cloud(g, x, y, s, "#b04a10", "#561d05", i + 90));
}
function last(g) {
  g.fillStyle = shade(g, -312, -170, "#3a0303", "#c40d0d", "#5d0303"); g.fillRect(-200, -312, 210, 200); T.dot(g, -84, -226, 90, [255, 40, 30], .6);
  [[-30, -290, 24], [-70, -296, 18], [-150, -262, 24], [-112, -286, 16], [-24, -232, 21], [-140, -214, 22], [-30, -186, 20], [-98, -168, 19], [-60, -200, 13]].forEach(([x, y, s], i) => cloud(g, x, y, s, "#4a0705", "#170101", i + 130));
  const bolt = (x, y, a, n, w, r, s) => { const p = [[x, y]]; for (let i = 0; i < n; i++) { a += (r(i + s) - .5) * 1.5; const l = 8 + r(i + s + 40) * 13; x += Math.cos(a) * l; y += Math.sin(a) * l; p.push([x, y]); if (w > 1.2 && r(i + s + 80) < .5) bolt(x, y, a + (r(i + s + 120) - .5) * 2.6, 4, w * .5, r, s + i + 7); } for (const [q, c] of [[w * 3.4, "#ff6a8a55"], [w, "#ffe9f1"]]) line(g, c, q, () => p.forEach(([u, v], i) => g[i ? "lineTo" : "moveTo"](u, v))); };
  bolt(-98, -292, 1.4, 9, 2.4, rand(5), 0); bolt(-160, -252, .3, 9, 2.2, rand(8), 3); bolt(-34, -252, 2.6, 8, 2, rand(11), 1); bolt(-132, -196, .1, 5, 1.6, rand(13), 2);
}
/* the middle: rings of petals and loops in cream on brown, with a small resting bull */
function hub(g) {
  disc(g, 0, 0, HUB + 2, "#a3260f"); disc(g, 0, 0, HUB - 1, "#4b4132"); const c = "#cdb98a", p = "#dcbb94";
  const round = (n, r, f, off) => { for (let i = 0; i < n; i++) { g.save(); g.rotate((i + (off || 0)) / n * TAU); g.translate(0, -r); f(i); g.restore(); } };
  round(24, HUB - 3, (i) => { area(g, c, () => { g.moveTo(-23, 0); g.quadraticCurveTo(-3, 6, 0, 30); g.quadraticCurveTo(3, 6, 23, 0); }); line(g, "#4b4132", 1.4, () => { g.moveTo(-14, 4); g.quadraticCurveTo(-2, 9, 0, 22); g.quadraticCurveTo(2, 9, 14, 4); }); }, .5);
  round(24, HUB - 9, () => { disc(g, 0, 0, 2.6, c); line(g, c, 1.1, () => { g.moveTo(0, 6); g.lineTo(0, 13); }); });
  line(g, c, 1.2, () => g.arc(0, 0, 137, 0, TAU)); line(g, c, .8, () => g.arc(0, 0, 132, 0, TAU));
  round(12, 128, (i) => { for (const s of [-1, 1]) { line(g, c, 1.3, () => curl(g, s * 13, 0, 6.5, 0, s, 1.2)); line(g, c, 1, () => { g.moveTo(s * 4, 7); g.quadraticCurveTo(s * 16, 11, s * 28, 4); }); } g.save(); g.rotate(Math.PI / 4); g.strokeStyle = c; g.lineWidth = 1.2; g.strokeRect(-4, -4, 8, 8); g.restore(); disc(g, 0, 0, 1.8, c); });
  round(24, 119, (i) => { for (const s of [-1, 1]) line(g, c, 1.2, () => { g.moveTo(0, -7); g.quadraticCurveTo(s * 8, 0, s * 15, 7); }); disc(g, 0, 2, 1.5, c); });
  round(16, 104, () => { area(g, p, () => { g.moveTo(0, -11); g.quadraticCurveTo(12, 0, 7, 13); g.quadraticCurveTo(0, 6, -7, 13); g.quadraticCurveTo(-12, 0, 0, -11); }); area(g, "#4b4132", () => { g.moveTo(0, -4); g.quadraticCurveTo(5, 2, 0, 7); g.quadraticCurveTo(-5, 2, 0, -4); }); });
  round(16, 92, () => { for (const s of [-1, 1]) line(g, p, 2, () => { g.moveTo(0, 4); g.quadraticCurveTo(s * 9, -2, s * 17, 4); }); disc(g, 0, 8, 2, p); }, .5);
  round(20, 76, () => { for (const r of [8, 5]) line(g, p, 1.3, () => g.ellipse(0, 0, r * .72, r * 1.25, 0, 0, TAU)); });
  round(32, 87, () => disc(g, 0, 0, 1.5, p)); line(g, p, 1.2, () => g.arc(0, 0, 88.5, 0, TAU)); line(g, p, 1.4, () => g.arc(0, 0, 62, 0, TAU)); round(28, 57, () => { area(g, p, () => { g.moveTo(-5, -2); g.quadraticCurveTo(0, 7, 5, -2); }); }); round(14, 50, (i) => { line(g, p, 1.2, () => { g.moveTo(-9, 0); g.quadraticCurveTo(0, i % 2 ? 6 : -4, 9, 0); }); }); line(g, p, 1, () => g.arc(0, 0, 43, 0, TAU));
  // a bull lying down: hump, folded legs, head up to the left with long horns, and its tail in the air
  const k = "#e3bd95"; area(g, k, () => { g.moveTo(-17, -3); g.bezierCurveTo(-10, -13, -3, -13, 1, -5); g.bezierCurveTo(12, -5, 25, -3, 28, 8); g.bezierCurveTo(30, 16, 27, 22, 19, 23); g.lineTo(-13, 23); g.bezierCurveTo(-18, 22, -17, 18, -12, 18); g.bezierCurveTo(-19, 14, -21, 5, -17, -3); });
  area(g, k, () => { g.moveTo(-12, -8); g.bezierCurveTo(-18, -14, -25, -12, -28, -4); g.bezierCurveTo(-32, 3, -35, 8, -31, 10); g.bezierCurveTo(-26, 12, -22, 5, -15, 4); }); line(g, k, 3.2, () => { g.moveTo(-23, -10); g.bezierCurveTo(-31, -15, -31, -23, -26, -29); }); line(g, k, 3.2, () => { g.moveTo(-18, -11); g.bezierCurveTo(-12, -16, -12, -23, -18, -28); });
  line(g, k, 3, () => { g.moveTo(27, 6); g.bezierCurveTo(38, -6, 16, -12, 25, -25); }); disc(g, 25, -27, 4.2, k); line(g, "#4b4132", 1.5, () => { g.moveTo(-8, 17); g.quadraticCurveTo(-1, 10, 6, 17); g.moveTo(12, 17); g.quadraticCurveTo(18, 8, 24, 13); }); disc(g, -25, -2, 1.4, "#4b4132");
}
// the dial and the pointer, made once
let made = null;
function parts() {
  if (made) return made; const [dial, g] = canvas(820, 1000);
  works(g); ring(g); wedge(g, 0, 144, () => spring(g)); wedge(g, 144, 252, () => city(g)); wedge(g, 252, 324, () => dusk(g)); wedge(g, 324, 360, () => last(g));
  for (let i = 0; i < 10; i++) { const a = i * 36 * DEG, s = Math.sin(a), c = -Math.cos(a); for (const [w, k] of [[6.5, "#4a3420"], [4.4, "#b89a72"]]) line(g, k, w, () => { g.moveTo(s * HUB, c * HUB); g.lineTo(s * (PIC + 1), c * (PIC + 1)); }); }
  const v = g.createRadialGradient(0, 0, HUB, 0, 0, PIC); v.addColorStop(0, "#0006"); v.addColorStop(.12, "#0000"); v.addColorStop(.9, "#0000"); v.addColorStop(1, "#0007"); g.fillStyle = v; g.beginPath(); g.arc(0, 0, PIC, 0, TAU); g.fill();
  hub(g); return made = {dial: dial, hand: hand()};
}
/* the pointer: a turquoise lotus in bronze, its needle outwards. Its own middle is 318 from the dial's. */
function hand() {
  const [c, g] = canvas(260, 390); const both = (f) => { for (const s of [-1, 1]) { g.save(); g.scale(s, 1); f(); g.restore(); } };
  const leaf = (f) => { g.beginPath(); f(); g.closePath(); g.lineWidth = 11; g.strokeStyle = "#4b3626"; g.stroke(); g.save(); g.shadowColor = "transparent"; g.lineWidth = 8; g.strokeStyle = "#86674b"; g.stroke(); g.translate(-.8, -1.1); g.lineWidth = 3; g.strokeStyle = "#d3b28d"; g.stroke(); g.restore(); g.fillStyle = shade(g, -120, 55, "#86f0ec", "#5fe0e0", "#3fc3ca"); g.fill(); g.save(); g.shadowColor = "transparent"; g.lineWidth = 1.2; g.strokeStyle = "#2b6e70"; g.stroke(); g.restore(); };
  g.shadowColor = "#000a"; g.shadowBlur = 14; g.shadowOffsetY = 5;
  area(g, "#a98a6b", () => { g.moveTo(-3, -138); g.lineTo(0, -178); g.lineTo(3, -138); });
  // two long leaves to each side, one lying over the other
  both(() => { leaf(() => { g.moveTo(22, -44); g.bezierCurveTo(34, -50, 48, -36, 62, -36); g.bezierCurveTo(80, -36, 92, -24, 112, -23); g.bezierCurveTo(94, -14, 74, -12, 58, -18); g.bezierCurveTo(42, -23, 32, -32, 22, -44); }); leaf(() => { g.moveTo(26, -68); g.bezierCurveTo(40, -58, 56, -62, 70, -54); g.bezierCurveTo(82, -47, 90, -36, 100, -29); g.bezierCurveTo(82, -30, 74, -40, 62, -40); g.bezierCurveTo(48, -40, 38, -52, 26, -68); }); });
  // the big petal, inwards: two horns, a barb on each side, and a long tip
  leaf(() => { g.moveTo(0, 57); for (const d of [1, -1]) { const q = [[5, 40, 18, 34, 15, 14], [22, 14, 27, 8, 27, 1], [34, 3, 42, 0, 46, -8], [38, -8, 32, -14, 28, -22], [23, -32, 23, -40, 17, -52], [15, -38, 14, -24, 0, -17]]; if (d > 0) q.forEach(([a, b, c1, d1, x, y]) => g.bezierCurveTo(a, b, c1, d1, x, y)); else for (let i = 5; i >= 0; i--) { const [a, b, c1, d1] = q[i], [x, y] = i ? q[i - 1].slice(4) : [0, 57]; g.bezierCurveTo(-c1, d1, -a, b, -x, y); } } });
  // the crown, outwards: a shield between two curled wings
  both(() => leaf(() => { g.moveTo(3, -104); g.bezierCurveTo(8, -112, 10, -122, 20, -121); g.bezierCurveTo(36, -119, 36, -98, 53, -91); g.bezierCurveTo(46, -80, 32, -80, 25, -90); g.bezierCurveTo(22, -96, 18, -97, 12, -93); g.bezierCurveTo(8, -92, 4, -96, 3, -104); }));
  leaf(() => { g.moveTo(0, -54); g.bezierCurveTo(7, -62, 15, -64, 19, -71); g.bezierCurveTo(13, -78, 12, -88, 11, -97); g.lineTo(0, -88); g.lineTo(-11, -97); g.bezierCurveTo(-12, -88, -13, -78, -19, -71); g.bezierCurveTo(-15, -64, -7, -62, 0, -54); });
  g.shadowColor = "transparent"; const bud = (x, y, w, h, a) => { area(g, "#4b3626", () => g.ellipse(x, y, w + 1.4, h + 1.4, a, 0, TAU)); area(g, "#a78768", () => g.ellipse(x, y, w, h, a, 0, TAU)); area(g, "#6fe8e4", () => g.ellipse(x, y + 1, w * .5, h * .55, a, 0, TAU)); };
  bud(-13, -131, 4.6, 12, -.28); bud(13, -131, 4.6, 12, .28); bud(0, -136, 5, 15, 0); bud(0, -113, 5.4, 9, 0);
  // the drop in its middle
  line(g, "#4b3626", 7, () => g.ellipse(0, -36, 11, 15, 0, 0, TAU)); line(g, "#b7946f", 3, () => g.ellipse(0, -36, 11, 15, 0, 0, TAU)); area(g, "#8a6b4e", () => g.ellipse(0, -36, 9, 13, 0, 0, TAU)); area(g, "#6fe8e4", () => { g.moveTo(0, -46); g.quadraticCurveTo(8, -36, 0, -26); g.quadraticCurveTo(-8, -36, 0, -46); });
  return c;
}

/* ---- one moment of the clock ---- */
// q: where its middle is, how big (1 = the big view), where the pointer points, how visible, and how much the picture swims
function show(g, q) {
  if (q.a <= 0) return; const {dial, hand: h} = parts(), w = 820 * q.s, d = 1000 * q.s; g.save(); g.globalCompositeOperation = "source-over"; g.imageSmoothingQuality = "high"; g.globalAlpha = Math.min(1, q.a); g.translate(q.x, q.y); if (q.tilt) g.rotate(q.tilt * DEG);
  if (q.swim) { const n = 125, e = dial.height / n; for (let i = 0; i < n; i++) { const v = i / n - .5; g.drawImage(dial, 0, i * e, dial.width, e, -w / 2 + q.swim * Math.sin(v * 38 + q.t * 7) * (.5 + .5 * Math.sin(v * 11 - q.t * 3)), v * d, w, d / n + .6); } } else g.drawImage(dial, -w / 2, -d / 2, w, d);
  g.rotate(q.hand * DEG); g.drawImage(h, -130 * q.s, (-318 - 195) * q.s, 260 * q.s, 390 * q.s); g.restore();
}
const near = (m) => [-250 * Math.sin(m * DEG), 250 * Math.cos(m * DEG)];
// small in the middle first, then close by at the side of the dial that matters (m, an angle)
function views(g, t, from, to, m, hand, more) {
  const k = ramp(t, from, to), [x, y] = near(m); show(g, {x: 0, y: 1.6, s: (178 + 3.2 * Math.min(t, 4)) / OUT, hand: hand, a: ramp(t, 0, .45) * (k < 1 ? 1 - k * k : 0), t: t}); show(g, {x: x, y: y, s: 1 + .017 * Math.min(1, t / 5), hand: hand, a: k, t: t, ...more});
}
const step = (day) => (g, t) => views(g, t, 1, 1.9, day * 36, (day - .5) * 36 + 36 * ease(ramp(t, 2.2, 4.55)));
/* which clock shows what: from the middle of one slice to the next, except around the top, where a round ends and begins */
const KINDS = {
  1: (g, t) => views(g, t, 3.05, 3.9, 324, 306), 2: step(9), 3: (g, t) => views(g, t, 1, 1.9, 0, 342 + 18 * ease(ramp(t, 2.2, 4.55))), 4: (g, t) => views(g, t, 1, 1.9, 0, 18 * ease(ramp(t, 2.2, 4.55))),
  5: step(1), 6: step(2), 7: step(3), 8: step(4), 9: step(5), 10: step(6), 11: step(7), 12: step(8),
};
/* the long one: four steps in a row, each with a picture of the land dimly behind the dial */
const LAND = [77400, 75000, 75200, 74901], held = new Map();
const land = (id) => { if (!held.has(id)) { const v = new Image(); v.decoding = "async"; v.src = `https://static.atlasacademy.io/NA/Back/back${id}_1344_626.png`; held.set(id, v); } return held.get(id); };
KINDS[13] = (g, t) => {
  let m = 36, h = 18; g.save(); g.globalCompositeOperation = "source-over";
  LAND.forEach((id, i) => { const at = 3 * i, a = .72 * ramp(t, 2 + at, 3.3 + at) * (1 - ramp(t, 4.2 + at, 5.1 + at)), v = land(id); if (i) m += 36 * ease(ramp(t, 1.6 + at, 2.2 + at)); h += 36 * ease(ramp(t, 2.2 + at, 4.55 + at)); if (a > 0 && v.naturalWidth) { const z = 1 + .07 * ramp(t, 2.1 + at, 5.1 + at); g.globalAlpha = a; g.drawImage(v, -672 * z, -313 * z, 1344 * z, 626 * z); } });
  g.restore(); views(g, t, 1, 1.9, m, h);
};
/* the last three, in which something goes wrong with it. When it breaks is heard in the sounds the scripts play with them
   (ad758 to ad760), so the cracks fall on those. */
// a crack: from the middle outwards, black, with splinters to its sides
function crack(g, x, y, a, l, w, c, seed, k) {
  if (k <= 0) return; const r = rand(seed), n = Math.ceil(l / 26); let q = a, X = x, Y = y; g.save(); g.globalCompositeOperation = "source-over"; g.strokeStyle = g.fillStyle = c; g.lineJoin = "miter"; const p = [[X, Y]];
  for (let i = 0; i < n * k; i++) { q = a + (r(i) - .5) * 1.25; X += Math.cos(q) * 26; Y += Math.sin(q) * 26; p.push([X, Y]); if (r(i + 60) < .42) { const b = q + (r(i + 90) < .5 ? -1 : 1) * (.5 + r(i + 120) * .7), d = 20 + r(i + 150) * 46; g.lineWidth = w * .3; g.beginPath(); g.moveTo(X, Y); g.lineTo(X + Math.cos(b) * d * .5, Y + Math.sin(b) * d * .5 + 3); g.lineTo(X + Math.cos(b + .4) * d, Y + Math.sin(b + .4) * d); g.stroke(); } }
  g.beginPath(); const e = p.length - 1; for (let s = 1; s >= -1; s -= 2) for (let j = 0; j <= e; j++) { const i = s > 0 ? j : e - j, o = w * .5 * (1 - i / (e + .5)) * (.55 + r(i + 200) * .9) * s; g.lineTo(p[i][0] - Math.sin(a) * o, p[i][1] + Math.cos(a) * o); } g.fill(); g.restore();
}
// red clouds rolling behind everything
function red(g, t, a, r) { if (a <= 0) return; g.save(); g.globalCompositeOperation = "source-over"; for (let i = 0; i < 26; i++) { const x = (T.frac(r(i) + t * (.012 + r(i + 30) * .014)) - .5) * 1900, y = (r(i + 60) - .5) * 760 + Math.sin(t * .5 + i) * 16; T.puff(g, x, y, 230 + r(i + 90) * 170, [150 + r(i + 5) * 60, 14 + r(i + 7) * 24, 14], a * (.34 + r(i + 120) * .3), i); } g.restore(); }
const glow = (g, x, y, a, big) => { if (a <= 0) return; g.save(); g.globalCompositeOperation = "lighter"; T.dot(g, x, y, 520 * big, [255, 24, 60], .75 * a); T.dot(g, x, y, 250 * big, [255, 120, 150], .7 * a); g.restore(); };
const jump = (t, a, b) => { const k = ramp(t, a, b); return k < 1 ? k * k * (3 - 2 * k) : 1 + .035 * Math.sin((t - b) * 16) * Math.exp(-(t - b) * 6); };
KINDS[14] = (g, t, p) => {
  const h = 162 + 108 * jump(t, 9.9, 10.73), v = ease(ramp(t, 11.1, 12.3)), m = 180 + (292 - 180) * v, a = ramp(t, 6.4, 8.2) * (t < 13.7 ? 1 - .12 * (.5 + .5 * Math.sin(t * 13)) : 0), [x, y] = near(m);
  red(g, t, .9 * ramp(t, 5.4, 8), p.r); views(g, t, 1.1, 2.1, m, h, {swim: 9 * a}); glow(g, x, y, a, 1); crack(g, x, y, -.72, 430, 17, "#050101", 4, .3 * ramp(t, 13.35, 13.42) + .7 * ramp(t, 13.72, 13.84));
};
const flaws = (g, x, y, s, k) => { crack(g, x, y, -.72, 430 * s, 17 * s, "#050101", 4, 1); if (k > 0) for (const [a, l, w, q] of [[-2.5, 420, 15, 9], [2.8, 400, 12, 17], [.32, 420, 13, 23], [-1.75, 330, 9, 31]]) crack(g, x, y, a, l * s, w * s, "#050101", q, k); };
KINDS[15] = (g, t, p) => {
  const h = 270 + 72 * jump(t, 7, 7.5) + 8 * Math.sin(Math.PI * ramp(t, 7.4, 8.4)), m = 292 + 68 * ease(ramp(t, 8.4, 9.4)), [x, y] = near(m), a = ramp(t, 4.1, 5.6) * (t < 10 ? 1 - .12 * (.5 + .5 * Math.sin(t * 13)) : 0), k = ramp(t, 1.7, 2.2);
  red(g, t, .9 * ramp(t, 3.6, 6), p.r); views(g, t, 1.7, 2.2, m, h, {swim: 9 * a}); g.save(); g.globalAlpha = 1; if (k < 1) { if (t > .3) flaws(g, 0, 1.6, .46, 0); } else flaws(g, x, y, 1, ramp(t, 9.97, 10.1)); g.restore(); glow(g, x, y, a, 1);
};
KINDS[16] = (g, t, p) => {
  const k = ease(ramp(t, 0, 1.4)), [x0, y0] = near(342), s = 1.5 + (.6 - 1.5) * k, x = x0 * 1.6 * (1 - k), y = y0 * 1.6 * (1 - k), burst = ramp(t, 8.2, 9), wild = ramp(t, 1.2, 2);
  g.save(); g.globalCompositeOperation = "source-over"; if (t < 9) {
    red(g, t * 2.4, ramp(t, 0, .8), p.r); for (let i = 0; i < 4; i++) { const u = T.frac(t * .55 + i / 4); g.strokeStyle = `rgba(255,70,60,${.4 * (1 - u) * wild})`; g.lineWidth = 14 * (1 - u) + 2; g.beginPath(); g.arc(x, y, 200 + u * 620, 0, TAU); g.stroke(); }
    const spin = 342 + wild * (Math.sin(t * 5.2) * 210 + Math.sin(t * 8.7 + 1) * 120); show(g, {x: x, y: y, s: s, hand: spin, tilt: wild * (Math.sin(t * 3.1) * 7 + Math.sin(t * 7.3) * 3), a: ramp(t, 0, .4), t: t, swim: 3 * wild}); flaws(g, x, y, s, 1); glow(g, x, y, .45, s);
    for (const [a, w, at] of [[-.4, 7, 5.82], [2.5, 7, 5.9], [1.2, 6, 6.48], [-2, 8, 7.34], [3.4, 6, 7.38], [.45, 6, 7.44], [-1.2, 6, 7.6], [1.9, 7, 7.8]]) crack(g, x, y, a, 900, w, "#fff", 40 + at * 10, ramp(t, at, at + .16));
  }
  if (burst > 0) { g.globalAlpha = 1; const r = 30 + 1500 * burst * burst, q = g.createRadialGradient(x, y, 0, x, y, r); q.addColorStop(0, "#fff"); q.addColorStop(.7, "#fff"); q.addColorStop(1, "#fff0"); g.fillStyle = burst < 1 ? q : "#fff"; g.fillRect(-T.W / 2 - 4, -T.H / 2 - 4, T.W + 8, T.H + 8); }
  for (let i = 0; i < 22; i++) { const u = t - 8.6 - p.r(i + 300) * .6; if (u < 0 || u > 4) continue; g.globalAlpha = lim(u * 4) * lim(4 - u) * .8; g.fillStyle = ["#f7a8c6", "#ffc9dc", "#ee86b0"][i % 3]; g.beginPath(); g.ellipse((p.r(i + 330) - .5) * 1300 + u * 60, -260 + p.r(i + 360) * 420 + u * 70, 9, 5, u * 2 + i, 0, TAU); g.fill(); }
  g.restore();
};
window.FGL_CLOCK = {draw: (g, t, p) => { const n = +(/(\d+)$/.exec(p.name) || [])[1], f = KINDS[n]; if (f) f(g, t, p); }, warm: (name) => { parts(); if (/13$/.test(name)) LAND.forEach(land); }, kinds: KINDS};
})();
