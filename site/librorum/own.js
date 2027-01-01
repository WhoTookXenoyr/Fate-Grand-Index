/* Fate/Grand Librorum: stories of our own, next to the game's. A story is a folder in librorum/own/ with its script (story.txt,
   written with the same commands as FGO's), and the pictures and sounds it brings along; everything else it shows is FGO's and
   comes from Atlas Academy. The list at the top says where each file is, so stage.js, reader.js and effects.js look here first.
   Below it are the moments these stories draw themselves.

   "Zero Percent" (30 Dec 2026) is about Van Gogh the Pretender, a servant Noyr made. Its opening is a painted sky with a sunflower
   that has no reflection in the water; in the ending it does. The sounds are made by tools/own_sounds.py. */
(() => {
"use strict";
window.FGL_OWN = {
  stories: [{slug: "zero-percent", nm: "Zero Percent", sub: "The third Van Gogh", cover: "own/zero-percent/cover.webp", pic: "own/zero-percent/stand.webp", script: "own/zero-percent/story.txt",
    pre: "A new fry stand opens in Chaldea. The girl behind the counter says she’s Van Gogh. There are already two of those.",
    by: "Van Gogh (Pretender) is Noyr’s own servant: her design, her pictures and where she comes from. The story was written with Claude.", end: "The fry stand is open every day, except when it isn’t."},
  // a story with a map: `parts` are its sections and where they are, each with its own parts (`s`, the arrows), `waters` is the map after none, one, two... of them
  {slug: "august", nm: "August", sub: "An interlude of Zero Percent", cover: "own/august/cover.webp",
    pre: "The paper with her name on it is wet, and nobody can remember what it said. The way back to it goes through a calendar, to a village that lies under the sea.",
    by: "Read “Zero Percent” first. Van Gogh (Pretender) is Noyr’s own servant, the story was written with Claude, and the village and everybody in it are made up.",
    size: [1920, 1080], waters: ["own/august/map-0.webp", "own/august/map-1.webp", "own/august/map-2.webp", "own/august/map-3.webp", "own/august/map-4.webp", "own/august/map-5.webp", "own/august/map-6.webp", "own/august/map-7.webp", "own/august/map-8.webp", "own/august/map-9.webp", "own/august/map-10.webp", "own/august/map-11.webp", "own/august/map-12.webp"],
    parts: [{nm: "Wet paper", at: [128, 950], place: "A page of the calendar", end: "The page is wet all the way through. You step into it anyway.",
        s: [{nm: "The ink has run", script: "own/august/1-1.txt"}, {nm: "It’s salty", script: "own/august/1-2.txt"}, {nm: "Back on Monday", script: "own/august/1-3.txt"}]},
      {nm: "Is there anyone I haven’t called?", at: [962, 392], place: "The church tower", end: "The sea sinks by the height of a house.",
        s: [{nm: "A boat to bring back", script: "own/august/2-1.txt"}, {nm: "The people in the pews", script: "own/august/2-2.txt"}, {nm: "The last name", script: "own/august/2-3.txt"}]},
      {nm: "Bring it back on Monday", at: [640, 330], place: "The rooftops", end: "Five cups, with the handles all pointing the same way.",
        s: [{nm: "Mind the chimneys", script: "own/august/3-1.txt"}, {nm: "Five cups", script: "own/august/3-2.txt"}, {nm: "The pan with the dent", script: "own/august/3-3.txt"}]},
      {nm: "What you want to be", at: [1240, 640], place: "The school", end: "A fry stand with two coats on a hook.",
        s: [{nm: "One small shoe", script: "own/august/4-1.txt"}, {nm: "Homework", script: "own/august/4-2.txt"}, {nm: "The best sunflower", script: "own/august/4-3.txt"}]},
      {nm: "Two coats", at: [800, 700], place: "The old fry stand", end: "The sun is out. It’s Saturday, and nothing has happened yet.",
        s: [{nm: "The empty nail", script: "own/august/5-1.txt"}, {nm: "Order up", script: "own/august/5-2.txt"}, {nm: "The other coat", script: "own/august/5-3.txt"}]},
      {nm: "Saturday", at: [640, 560], place: "The village", end: "She turned the page.",
        s: [{nm: "Everybody has a name", script: "own/august/6-1.txt"}, {nm: "The mustard thief", script: "own/august/6-2.txt"}, {nm: "Tomorrow three", script: "own/august/6-3.txt"}]},
      {nm: "One place left", at: [180, 600], place: "The dike", end: "You’ve still got her sleeve.",
        s: [{nm: "Sandbags", script: "own/august/7-1.txt"}, {nm: "The sun in the boat", script: "own/august/7-2.txt"}, {nm: "The scarecrow", script: "own/august/7-3.txt"}]},
      {nm: "Empty isn’t nothing", at: [470, 800], place: "Under the water", end: "It’s Sunday. We’re open.",
        s: [{nm: "The bottom", script: "own/august/8-1.txt"}, {nm: "Nobody home", script: "own/august/8-2.txt"}, {nm: "The second best knot", script: "own/august/8-3.txt"}]},
      {nm: "Take a number", at: [1290, 500], place: "The town hall", end: "I said: on Monday.",
        s: [{nm: "Second floor", script: "own/august/9-1.txt"}, {nm: "The next shift", script: "own/august/9-2.txt"}, {nm: "All eight", script: "own/august/9-3.txt"}]},
      {nm: "The empty line", at: [1440, 560], place: "The last page", end: "Present.",
        s: [{nm: "She pressed hard", script: "own/august/10-1.txt"}, {nm: "Two hands", script: "own/august/10-2.txt"}, {nm: "The pen", script: "own/august/10-3.txt"}]},
      {nm: "August", at: [1560, 850], place: "The fields", end: "It’s Monday. She brought it back.",
        s: [{nm: "Seven potatoes", script: "own/august/11-1.txt"}, {nm: "The third line", script: "own/august/11-2.txt"}, {nm: "What it looked like", script: "own/august/11-3.txt"}]},
      {nm: "Coming right up", at: [330, 1000], place: "The fry stand in Chaldea", end: "The fry stand is open every day, except on Mondays. Then it’s open too.",
        s: [{nm: "Twelve meters", script: "own/august/12-1.txt"}, {nm: "The sign", script: "own/august/12-2.txt"}, {nm: "One large with mayo", script: "own/august/12-3.txt"}]}]}],
  // figures: the sheet, and where the face goes on it (as Atlas writes it down for the game's)
  fig: {990530201: "own/zero-percent/sprite.webp", 990530202: "own/august/sprite.webp", 990530203: "own/august/sprite-black.webp"},
  meta: Object.fromEntries([990530201, 990530202, 990530203].map((id) => [id, {id: id, faceX: 384, faceY: 149, offsetX: 0, offsetY: 100, scale: 1, extendData: {}}])),
  back: {own_stand: "own/zero-percent/stand.webp", own_drowned: "own/august/drowned.webp",
    own_flood: "own/august/flood.webp", own_roofs: "own/august/roofs.webp", own_roofs_her: "own/august/roofs-her.webp", own_kitchen: "own/august/kitchen.webp", own_street: "own/august/street.webp", own_coats: "own/august/coats.webp",
    own_inside: "own/august/inside.webp", "own_inside-day": "own/august/inside-day.webp", own_day: "own/august/day.webp", own_dike: "own/august/dike.webp", own_deep: "own/august/deep.webp",
    own_landing: "own/august/landing.webp", own_hall: "own/august/hall.webp", own_book: "own/august/book.webp", own_field: "own/august/field.webp", own_frame: "own/august/frame.webp", own_frame_full: "own/august/frame-full.webp", own_sign: "own/august/sign.webp"},
  // what her True Name is made of (own2.js); the first card is the game's
  pics: {first: "https://static.atlasacademy.io/NA/CharaGraph/2500600/2500600a@1.png", under: "own/august/true-under.webp", drowned: "own/august/drowned.webp", herCard: "own/august/true-card.webp", empty: "own/august/true-water.webp", herself: "own/august/true-happy.webp"},
  snd: {own_theme: "own/zero-percent/theme.mp3", own_dawn: "own/zero-percent/dawn.mp3", own_drip: "own/zero-percent/drip.mp3", own_scan: "own/zero-percent/scan.mp3", own_sea: "own/zero-percent/sea.wav", own_sizzle: "own/zero-percent/sizzle.wav", own_bells: "own/zero-percent/bells.wav",
    own_creak: "own/august/creak.mp3", own_lick: "own/august/lick.mp3", own_key: "own/august/key.mp3", own_scratch: "own/august/scratch.mp3", own_heart: "own/august/heart.mp3", own_name: "own/august/name.mp3"}
};
const {ramp, out, into, soft, hump, mix, over, add, fill, keep, paint, noise, SERIF, FONT, TAU} = window.FGL_MOMENTS.tools;
const {dot, css, rand, lim} = window.FGL_FX.tools, W = 1344, H = 640, Q = 1.5, LINE = 96, FX = -250, FY = -44;


/* ---- paint: short thick strokes, each with a lighter and a darker edge ---- */
const stroke = (g, pts, w, c, a = 1) => { const go = (dx, dy, lw, col, al) => { g.strokeStyle = css(col, al); g.lineWidth = lw; g.beginPath(); pts.forEach(([x, y], i) => g[i ? "lineTo" : "moveTo"](x + dx, y + dy)); g.stroke(); }; g.lineCap = g.lineJoin = "round"; go(.6, .9, w, mix(c, [0, 0, 20], .45), .5 * a); go(0, 0, w, c, a); go(-w * .18, -w * .2, w * .3, mix(c, [255, 255, 240], .35), .55 * a); };
// the night turns around these: x, y, how far they reach, which way, and how warm they glow
const EYES = [[180, -190, 170, 1, .55], [-30, -120, 120, -1, .2], [470, -230, 95, 1, 1], [-520, -215, 90, -1, .9], [-350, -255, 48, 1, .75], [330, -60, 60, 1, .5], [600, -80, 55, -1, .7], [-600, -40, 50, 1, .6], [20, -270, 42, 1, .8]];
function flow(x, y) { let vx = 1, vy = .12 * Math.sin(x / 130), warm = 0; for (const [ex, ey, r, s, k] of EYES) { const dx = x - ex, dy = y - ey, d = Math.hypot(dx, dy) + 1, f = Math.exp(-Math.pow(d / r, 2) * .9); vx += -dy / d * s * f * 5; vy += dx / d * s * f * 5; warm = Math.max(warm, k * Math.exp(-Math.pow(d / (r * .42), 2)) + k * .4 * Math.exp(-Math.pow((d - r * .72) / (r * .13), 2))); } return [vx, vy, warm]; }
const SKY = () => keep("ownsky", () => {
  const r = rand(311), n = noise(23), l = [];
  for (let i = 0; i < 4600; i++) { const x = (r(i) - .5) * 1420, y = -330 + 450 * r(i + 5000); let X = x, Y = y; const pts = [[x, y]], len = 4 + Math.floor(4 * r(i + 10000)); let warm = 0; for (let j = 0; j < len; j++) { const [a, b, w] = flow(X, Y), d = Math.hypot(a, b); if (!j) warm = w; X += a / d * 6.5; Y += b / d * 6.5; pts.push([X, Y]); }
    const v = r(i + 15000), low = lim((y + 60) / 170), base = mix(mix([16, 32, 88], [40, 92, 164], n(x / 90 + 20, y / 60 + 20, 997, 997) * 1.3 - .1), [30, 84, 100], low * .7), c = mix(v > .82 ? mix(base, [130, 190, 215], .55) : v < .16 ? mix(base, [6, 12, 44], .6) : base, v > .4 ? [250, 212, 96] : [236, 232, 170], lim(warm * 1.25));
    l.push({pts, w: 3.4 + 3 * r(i + 20000), c, at: .9 * Math.abs(x - FX) / 950 + .1 * r(i + 25000)}); }
  // far away, a village with its lights on, and a church
  for (let i = 0; i < 70; i++) { const x = -650 + i * 19 + 8 * r(i + 30000), h = 8 + 15 * r(i + 30100); l.push({pts: [[x, LINE], [x + 1, LINE - h]], w: 11, c: mix([14, 24, 52], [30, 44, 76], r(i + 30200)), at: .8 + .1 * r(i + 30300)}); l.push({pts: [[x - 8, LINE - h + 1], [x, LINE - h - 8], [x + 8, LINE - h + 1]], w: 5, c: mix([34, 30, 60], [74, 48, 66], r(i + 30600)), at: .91}); if (r(i + 30400) > .45) l.push({pts: [[x, LINE - h * .55], [x, LINE - h * .55 - 2]], w: 3.4, c: [255, 206, 92], at: .93 + .05 * r(i + 30500)}); }
  l.push({pts: [[455, LINE], [455, LINE - 44]], w: 13, c: [18, 28, 58], at: .85}, {pts: [[455, LINE - 40], [455, LINE - 78]], w: 5, c: [18, 28, 58], at: .87}, {pts: [[455, LINE - 34], [455, LINE - 36]], w: 4, c: [255, 214, 110], at: .97});
  return l.sort((a, b) => a.at - b.at);
});
const BLOOM = () => keep("ownbloom", () => {
  const r = rand(97), l = [], stem = []; for (let i = 0; i <= 12; i++) stem.push([FX + 10 * Math.sin(i / 12 * 2.6), FY + 40 + i / 12 * (LINE - FY - 34)]); l.push({pts: stem, w: 11, c: [62, 104, 44], at: 0}, {pts: stem.map(([x, y]) => [x + 3, y]), w: 3.5, c: [122, 160, 62], at: .02});
  for (const [s, y] of [[-1, 62], [1, 76]]) for (let j = 0; j < 9; j++) { const k = j / 8; l.push({pts: [[FX + s * 6, y], [FX + s * (26 + 12 * k), y - 24 + 18 * k], [FX + s * (58 - 12 * Math.abs(k - .5)), y - 30 + 26 * k]], w: 6, c: mix([44, 92, 46], [130, 164, 70], r(j + 40)), at: .05 + .05 * k}); }
  for (let ring = 0; ring < 2; ring++) { const m = ring ? 17 : 19; for (let i = 0; i < m; i++) { const a = -Math.PI / 2 + (i + ring * .5) / m * TAU + (r(i + 60 * ring) - .5) * .12, R = (ring ? 84 : 104) * (.9 + .2 * r(i + 200 + 40 * ring)), at = .12 + .3 * ring + .3 * i / m, b = .11 * (r(i + 300 + 40 * ring) - .5) * 4, pt = (d, e) => [FX + Math.cos(a + e + b * d / 100) * d, FY + Math.sin(a + e + b * d / 100) * d * .96];
    for (let j = 0; j < 7; j++) { const q = (j - 3) / 3, e = q * .115; l.push({pts: [pt(34, e * .7), pt(34 + (R - 34) * .5, e * 1.15), pt(R - Math.abs(q) * 22, e * .45)], w: 6.4 - Math.abs(q) * 2, c: mix(mix([206, 122, 18], [255, 214, 60], r(j + i * 9 + 400) * .75 + .25 * ring), [255, 240, 150], j === 3 ? .4 : 0), at: at + j * .003}); } } }
  for (let i = 0; i < 230; i++) { const a = i * 2.39996, d = 42 * Math.sqrt(i / 230), x = FX + Math.cos(a) * d, y = FY + Math.sin(a) * d * .96; l.push({pts: [[x, y], [x + Math.cos(a) * 3, y + Math.sin(a) * 3]], w: 5.2, c: mix(d < 17 ? [96, 92, 40] : d < 30 ? [70, 36, 16] : [146, 84, 24], [206, 146, 50], r(i + 900) * .45), at: .78 + .2 * i / 230}); }
  return l.sort((a, b) => a.at - b.at);
});
// a layer is painted stroke by stroke and remembered, so every moment only adds what is new
const layer = (key, list, k) => { const s = keep("own" + key, () => { const c = paint(W * Q, H * Q, () => {}), g = c.getContext("2d"); g.setTransform(Q, 0, 0, Q, W * Q / 2, H * Q / 2); return {c, g, n: 0}; }), l = list(); let n = 0; while (n < l.length && l[n].at <= k) n++; if (n < s.n) { s.g.save(); s.g.setTransform(1, 0, 0, 1, 0, 0); s.g.clearRect(0, 0, W * Q, H * Q); s.g.restore(); s.n = 0; } while (s.n < n) { const q = l[s.n++]; stroke(s.g, q.pts, q.w, q.c); } return s.c; };
const lay = (g, c, a = 1) => { g.globalAlpha = a; g.drawImage(c, -W / 2, -H / 2, W, H); g.globalAlpha = 1; };
/* the water: below the line the picture stands on its head, in strips that sway */
function mirror(g, t, y0, layers, a) {
  g.save(); g.beginPath(); g.rect(-W / 2, y0, W, 420); g.clip(); fill(g, [7, 18, 44], a);
  for (let y = 0; y < H / 2 - y0; y += 2.5) { const d = y / 200, sx = Math.sin(y * .19 - t * 2.1) * (1 + 6 * d) + Math.sin(y * .07 + t * 1.2) * 5 * d, from = LINE - y * 1.02 - 2.5; if (from < -H / 2) break; g.globalAlpha = a * (.78 - .42 * d); for (const c of layers) g.drawImage(c, 0, (from + H / 2) * Q, W * Q, 2.6 * Q, -W / 2 + sx, y0 + y, W, 2.8); }
  g.globalAlpha = 1; const v = g.createLinearGradient(0, y0, 0, H / 2); v.addColorStop(0, css([10, 24, 60], .1 * a)); v.addColorStop(1, css([3, 8, 26], .72 * a)); g.fillStyle = v; g.fillRect(-W / 2, y0, W, 420);
  g.lineCap = "round"; for (let i = 0; i < 34; i++) { const q = rand(7), y = y0 + 4 + 200 * Math.pow(q(i), 1.5), x = (q(i + 50) - .5) * 1300 + 16 * Math.sin(t * .8 + i), l = 14 + 50 * q(i + 90) * (.4 + (y - y0) / 160), k = .5 + .5 * Math.sin(t * 1.7 + i * 2.1); g.strokeStyle = css([150, 200, 226], .34 * k * a); g.lineWidth = 1.3; g.beginPath(); g.moveTo(x - l, y); g.quadraticCurveTo(x, y + 1.6, x + l, y); g.stroke(); }
  g.strokeStyle = css([190, 224, 236], .4 * a); g.lineWidth = 1.4; g.beginPath(); for (let x = -W / 2; x <= W / 2; x += 14) g.lineTo(x, y0 + Math.sin(x * .02 + t * 1.5) * 1.6); g.stroke(); g.restore();
}
const words = (g, text, x, y, size, a, c = [255, 246, 222], style = "", gap = 0) => { if (a <= 0) return; g.save(); g.font = `${style} ${size}px ${SERIF}`; try { g.letterSpacing = gap + "px"; } catch (e) { /* then they stand close */ } g.textAlign = "center"; g.textBaseline = "middle"; g.shadowColor = `rgba(2,6,26,${a})`; g.shadowBlur = 14; g.shadowOffsetY = 2; g.fillStyle = css(c, a); g.fillText(text, x + gap / 2, y); g.fillText(text, x + gap / 2, y); g.restore(); };
const rule = (g, x, y, w, k) => { if (k <= 0) return; g.fillStyle = css([246, 200, 84], .9); g.beginPath(); g.moveTo(x - w * k, y); g.quadraticCurveTo(x, y - 2.6, x + w * k, y); g.quadraticCurveTo(x, y + 2.6, x - w * k, y); g.fill(); };

function opening(g, now, p) {
  const t = now * 1.31; // painted a little faster than it was first written down
  over(g); fill(g, [5, 9, 26]); g.save(); const z = 1.09 - .09 * soft(ramp(t, 0, 12)); g.scale(z, z);
  const sky = layer("skyA", SKY, ramp(t, 1.6, 6.6)), bloom = layer("bloomA", BLOOM, ramp(t, .15, 4.2)); lay(g, sky); lay(g, bloom);
  // the water comes up to the village and stays. Something is missing in it
  const up = soft(ramp(t, 6.2, 9.4)); if (up > 0) mirror(g, t, mix([330], [LINE], up)[0], [sky], 1); g.restore();
  const k = ramp(t, 8.4, 9.7); words(g, "Zero Percent", 215, -58, 74, soft(k), undefined, "", 2 + 10 * (1 - out(k))); rule(g, 215, -8, 200, out(ramp(t, 9.2, 10.4))); words(g, "The third Van Gogh", 215, 24, 25, soft(ramp(t, 9.9, 10.9)), [226, 232, 226], "italic", 1);
  const v = g.createRadialGradient(0, 0, 330, 0, 0, 780); v.addColorStop(0, "rgba(0,0,10,0)"); v.addColorStop(1, "rgba(0,0,10,.72)"); g.fillStyle = v; g.fillRect(-W / 2, -H / 2, W, H); fill(g, [0, 0, 0], ramp(now, p.sec - 1.3, p.sec - .15));
}
function ending(g, t, p) {
  over(g); fill(g, [5, 9, 26]); g.save(); const z = 1 + .05 * soft(ramp(t, 0, p.sec)); g.scale(z, z); const sky = layer("skyB", SKY, 1), bloom = layer("bloomB", BLOOM, 1), seen = soft(ramp(t, 2.2, 5)); lay(g, sky); lay(g, bloom);
  mirror(g, t, LINE, [sky], 1); if (seen) flower(g, t, bloom, seen); g.restore();
  words(g, "Luctor et emergo", 215, -58, 50, soft(ramp(t, 4.6, 5.8)), undefined, "italic", 1); rule(g, 215, -16, 170, out(ramp(t, 5.2, 6.4))); words(g, "I struggle, and I come up again.", 215, 14, 22, soft(ramp(t, 5.8, 6.9)), [226, 232, 226]);
  const v = g.createRadialGradient(0, 0, 330, 0, 0, 780); v.addColorStop(0, "rgba(0,0,10,0)"); v.addColorStop(1, "rgba(0,0,10,.72)"); g.fillStyle = v; g.fillRect(-W / 2, -H / 2, W, H); fill(g, [0, 0, 0], 1 - ramp(t, 0, 1.2)); fill(g, [0, 0, 0], ramp(t, p.sec - 1.5, p.sec - .1));
}
// only the flower, on its head in the water
function flower(g, t, c, a) { for (let y = 0; y < H / 2 - LINE; y += 2.5) { const d = y / 200, sx = Math.sin(y * .19 - t * 2.1) * (1 + 6 * d) + Math.sin(y * .07 + t * 1.2) * 5 * d; g.globalAlpha = a * (.8 - .3 * d); g.drawImage(c, 0, (LINE - y * 1.02 - 2.5 + H / 2) * Q, W * Q, 2.6 * Q, -W / 2 + sx, LINE + y, W, 2.8); } g.globalAlpha = 1; }

/* the water in the story: 1 stands around your ankles, 2 comes up to the shoulders, 3 closes over you */
const LEVEL = {1: [0, .13, 3.5], 2: [0, .56, 4.6], 3: [.3, 1.12, 2.4]};
function water(g, t, p) {
  const [a, b, s] = LEVEL[/(\d)$/.exec(p.name)[1]] || LEVEL[1], h = a + (b - a) * soft(ramp(t, 0, s)), top = 314 - 628 * h; over(g);
  for (const [i, c, o] of [[0, [30, 84, 122], .3], [1, [16, 56, 100], .34], [2, [8, 32, 74], .36]]) { const y = (x) => top + i * 13 + Math.sin(x * .011 + t * (1.1 + i * .3) + i * 2) * (5 + 9 * h) + Math.sin(x * .027 - t * 1.7 + i) * 3; g.beginPath(); g.moveTo(-680, 330); for (let x = -680; x <= 680; x += 17) g.lineTo(x, y(x)); g.lineTo(680, 330); g.closePath(); const q = g.createLinearGradient(0, top, 0, 314); q.addColorStop(0, css(c, o)); q.addColorStop(1, css(mix(c, [2, 8, 28], .6), Math.min(1, o * 1.9))); g.fillStyle = q; g.fill(); if (!i) { g.strokeStyle = "rgba(205,236,246,.6)"; g.lineWidth = 2; g.beginPath(); for (let x = -680; x <= 680; x += 17) g.lineTo(x, y(x)); g.stroke(); } }
  add(g); for (let i = 0; i < 26; i++) { const y = top + 18 + (314 - top) * p.r(i), x = (p.r(i + 40) - .5) * 1340 + 20 * Math.sin(t + i), l = 20 + 60 * p.r(i + 80), k = Math.max(0, Math.sin(t * 1.6 + i * 1.9)); g.strokeStyle = css([120, 190, 215], .22 * k); g.lineWidth = 2; g.beginPath(); g.moveTo(x - l, y); g.quadraticCurveTo(x, y + 3, x + l, y); g.stroke(); } over(g);
}

/* the scan: a counter that starts out sure of itself and goes the wrong way */
const COUNT = [[.9, 97], [1.15, 88], [1.42, 71], [1.7, 54], [2, 41], [2.3, 29], [2.62, 18], [2.95, 11], [3.3, 6], [3.65, 5], [4, 3], [4.35, 0]];
function percent(g, t, p) {
  const on = ramp(t, 0, .4) * (1 - ramp(t, p.sec - .5, p.sec - .05)); over(g); fill(g, [2, 8, 18], .72 * on); if (on <= 0) return; let n = 100; for (const [s, v] of COUNT) if (t >= s) n = v; const zero = t >= 4.35, c = zero ? [255, 92, 84] : [120, 214, 236], u = t - 4.35;
  g.save(); g.globalAlpha = on; g.translate(0, -10); g.lineWidth = 3; g.strokeStyle = css(c, .22); g.beginPath(); g.arc(0, 0, 158, 0, TAU); g.stroke(); g.lineWidth = 9; g.strokeStyle = css(c, .95); g.beginPath(); g.arc(0, 0, 158, -TAU / 4, -TAU / 4 + TAU * n / 100); if (n) g.stroke();
  g.lineWidth = 2; g.strokeStyle = css(c, .4); g.beginPath(); for (let i = 0; i < 72; i++) { const a = i / 72 * TAU + (zero ? 0 : t * .25), r = i % 6 ? 176 : 184; g.moveTo(Math.cos(a) * 171, Math.sin(a) * 171); g.lineTo(Math.cos(a) * r, Math.sin(a) * r); } g.stroke();
  g.textAlign = "center"; g.textBaseline = "middle"; g.fillStyle = css(zero ? [255, 226, 220] : [232, 250, 255], 1); g.font = `112px ${FONT}`; g.fillText(n + "%", 0, 2); g.font = `22px ${FONT}`; g.fillStyle = css(c, .95); g.fillText("Vincent van Gogh", 0, 78); g.fillText(zero ? "No match" : "Comparing\u2026", 0, -76);
  if (zero && u < 1.4) { g.lineWidth = 5 * (1 - u / 1.4); g.strokeStyle = css(c, .7 * (1 - u / 1.4)); g.beginPath(); g.arc(0, 0, 158 + 420 * out(u / 1.4), 0, TAU); g.stroke(); } g.restore();
}
window.FGL_FX.add([[/own_opening/, "ownOpeningCard", {sec: 11, best: 9, flat: 1, wide: 1}], [/own_ending/, "ownEndingCard", {sec: 12, best: 8, flat: 1, wide: 1}], [/own_water/, "ownWater", {loop: 1, best: 6, flat: 1, wide: 1}], [/own_percent/, "ownPercent", {sec: 7.4, best: 5, flat: 1, wide: 1}]]);
const M = window.FGL_MOMENTS, slowly = [() => SKY(), () => BLOOM()];
M.add("ownOpeningCard", opening, slowly); M.add("ownEndingCard", ending, [...slowly, () => layer("bloomB", BLOOM, 1), () => layer("skyB", SKY, 1)]); M.add("ownWater", water, []); M.add("ownPercent", percent, []);
})();
