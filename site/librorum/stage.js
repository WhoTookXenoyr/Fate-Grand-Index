/* Fate/Grand Librorum: the stage a story scene plays on.
   It draws what the script asks for in the game's own coordinates: x from the middle (right is plus), y up from rest, on
   a picture 576 high and 1024 wide (1344 in chapters made for wide phones). Everything that changes over time is a tween
   with a channel name, so the script can wait for it and a click can finish it. Nothing is shown before its picture has
   loaded. */
(() => {
"use strict";
// where the pictures come from: the NA game, or the Japanese one for chapters NA doesn't have
let ST = "https://static.atlasacademy.io/NA/", API = "https://api.atlasacademy.io/raw/NA/svtScript";
const region = (r) => { ST = ST.replace(/\/(NA|JP)\/$/, `/${r}/`); API = API.replace(/\/(NA|JP)\//, `/${r}/`); };
const num = (s, d) => { const n = parseFloat(String(s == null ? "" : s).replace(/^(\d+),(\d+)$/, "$1.$2")); return Number.isFinite(n) ? n : d; };
const SPOT = [-256, 0, 256, -438, -512, 438, 512], H = 576, still = matchMedia("(prefers-reduced-motion:reduce)");
// "x,y", one of the game's fixed places (0 to 6), or a bare x
const spot = (s) => { s = String(s); if (s.includes(",")) { const p = s.split(","); return [num(p[0], 0), num(p[1], 0)]; } const n = num(s, 1); return [Number.isInteger(n) && n >= 0 && n < 7 ? SPOT[n] : n, 0]; };
const side = (c) => /FS(Side)?L/.test(c) ? -1 : /FS(Side)?R/.test(c) ? 1 : 0;
const rgba = (s) => { if (s === "white") return [255, 255, 255, 1]; if (!/^[0-9a-f]{6,8}$/i.test(s || "")) return [0, 0, 0, 1]; const h = s.length === 6 ? s + "ff" : s.padEnd(8, "0"); return [0, 2, 4, 6].map((i) => parseInt(h.slice(i, i + 2), 16) / (i === 6 ? 255 : 1)); };

/* ---------- pictures: each loads once, tries again once, then tries its second address ---------- */
const pics = new Map();
const once = (u, cors) => new Promise((ok, no) => { const i = new Image(); if (cors) i.crossOrigin = "anonymous"; i.onload = () => ok(i); i.onerror = no; i.src = u; });
function pic(urls, cors) {
  const key = urls[0] + (cors ? "#" : "");
  if (!pics.has(key)) pics.set(key, (async () => {
    for (const u of urls) for (const t of [0, 700]) { try { if (t) await new Promise((r) => setTimeout(r, t)); return await once(u, cors); } catch (e) { /* the next try */ } }
    pics.delete(key); return null;
  })());
  return pics.get(key);
}
// a figure is asked for in a way that lets Enhanced look at its colors; a browser that won't have that still gets the picture
const figpic = async (id) => (await pic(urls.chara(id), true)) || pic(urls.chara(id));
const OWN = window.FGL_OWN; // what stories of our own bring along (own.js)
const urls = {
  chara: (id) => OWN.fig[id] ? [OWN.fig[id]] : [`${ST}CharaFigure/${id}/${id}_merged.png`, `${ST}CharaFigure/${id}/${id}.png`],
  scene: (id) => OWN.back[id] ? [OWN.back[id]] : [`${ST}Back/back${id}_1344_626.png`, `${ST}Back/back${id}.png`],
  narrow: (id) => [`${ST}Back/back${id}.png`],
  image: (id) => /^\d+$/.test(id) ? [`${ST}Back/back${id}.png`] : [`${ST}Image/${id}/${id}.png`, `${ST}Back/${id}.png`],
  movie: (id) => `${ST}Movie/${id}.mp4`,
  equip: (id) => [`${ST}CharaGraph/${id}/${id}a.png`],
};

/* ---------- where a figure's face goes, and how far it is moved to stand right ---------- */
const meta = {...OWN.meta}, PLAIN = {faceX: 384, faceY: 149, offsetX: 0, offsetY: 0, scale: 1, extendData: {}};
async function metas(ids) {
  const want = [...new Set(ids)].filter((x) => x && !meta[x]);
  for (let k = 0; k < want.length; k += 40) {
    const some = want.slice(k, k + 40);
    try { (await (await fetch(API + "?" + some.map((x) => "charaId=" + x).join("&"))).json()).forEach((m) => { meta[m.id] = m; }); } catch (e) { continue; }
    some.forEach((x) => { if (!meta[x]) meta[x] = PLAIN; });
  }
}
/* A figure's sheet: the body on top, the faces in rows below it. Faces of an unusual size sit on pages 1024 high. Bodies 2048
   wide are as big as the others, with more around them. */
function sheet(im, m, face) {
  const w = im.naturalWidth, h = im.naturalHeight, e = m.extendData || {}, r = e.faceSizeRect;
  const [fw, fh] = Array.isArray(r) ? r : r ? [r.x, r.y] : [e.faceSize || 256, e.faceSize || 256];
  const tall = w >= 2048 && h > 1024 && (m.faceY + fh > 768 || m.offsetY >= 500);
  const odd = fw > 256 || fh > 256, body = Math.min(h, tall ? 2048 : odd ? 1024 : 1024 - fh), col = Math.max(1, Math.floor(1024 / fw)), i = face - 1;
  let sx = 0, sy = -1;
  if (face > 0 && h > body) {
    if (odd) { const rows = Math.max(1, Math.floor(1024 / fh)), n = i % (col * rows); sx = (n % col) * fw; sy = body + Math.floor(i / (col * rows)) * 1024 + Math.floor(n / col) * fh; }
    else { sx = (i % col) * fw; sy = body + Math.floor(i / col) * fh; }
    if (sy >= h || sx + fw > w) sy = -1;
  }
  return {w: w, h: body, fw: fw, fh: fh, sx: sx, sy: sy};
}

/* ---------- wipes: every spot on the screen gets the moment (0 to 1) at which it is covered ---------- */
const VW = 224, VH = 120, maps = new Map();
// (measured from the game, 29 Dec 2026: "wipein leftToRight" is "wipeout leftToRight" played backwards, so the light comes in from the
// right and the dark leaves to the left; and the rectangle strips lie along the way they run, each with a start of its own)
function wipeMap(name) {
  const n = name.toLowerCase(), key = n; if (maps.has(key)) return maps.get(key);
  const lag = (i) => { const r = Math.sin((i % 20 + 1) * 78.233) * 43758.5453, f = r - Math.floor(r); return f * f; }, strip = (t, side, c) => .42 * t + .4 * lag(Math.floor(side * c)), inward = (d) => 1 - d;
  const turn = (u, v) => (Math.atan2(u - .5, .5 - v) / (2 * Math.PI) + 1) % 1;
  const F = {
    lefttoright: (u) => u, righttoleft: (u) => 1 - u, uptodown: (u, v) => v, downtoup: (u, v) => 1 - v,
    leftuptorightdown: (u, v) => (u + v) / 2, rightdowntoleftup: (u, v) => 1 - (u + v) / 2, rightuptoleftdown: (u, v) => (1 - u + v) / 2, leftdowntorightup: (u, v) => (u + 1 - v) / 2,
    rectanglestriplefttoright: (u, v) => strip(u, v, 40), rectanglestriprighttoleft: (u, v) => strip(1 - u, v, 40), rectanglestripuptodown: (u, v) => strip(v, u, 19), rectanglestripdowntoup: (u, v) => strip(1 - v, u, 19),
    circlein: (u, v) => inward(Math.hypot((u - .5) * 2.24, v - .5) / 1.23), circleout: (u, v) => 1 - inward(Math.hypot((u - .5) * 2.24, v - .5) / 1.23),
    openeye: (u, v) => inward(Math.min(1, Math.abs(v - .5) * 2 + (u - .5) * (u - .5) * 1.2)),
    square: (u, v) => inward(Math.max(Math.abs(u - .5), Math.abs(v - .5)) * 2), diaout: (u, v) => inward(Math.abs(u - .5) + Math.abs(v - .5)), squaredia: (u, v) => inward(Math.abs(u - .5) + Math.abs(v - .5)),
    cutver: (u) => inward(Math.abs(u - .5) * 2), cutside: (u, v) => inward(Math.abs(v - .5) * 2), cutacross: (u, v) => inward(Math.abs(v - .5) * 2),
    sideblind: (u, v) => (v * 8) % 1, verblind: (u) => (u * 12) % 1, rollright: turn, rollflashright: turn, windmill: turn, rollleft: (u, v) => 1 - turn(u, v),
    cinema: (u, v) => Math.min(1, Math.min(v, 1 - v) / .25),
  };
  F.loveheartin = F.heartout = F.heartoutbig = F.loveheartout = F.circlein;
  // smoke, noise, fire and the rest: soft clouds
  const cloud = (u, v) => .5 + .22 * Math.sin(u * 13 + Math.sin(v * 9) * 2) + .16 * Math.sin(v * 17 + Math.sin(u * 21)) + .12 * Math.sin(u * 47 + v * 31);
  const f = F[n] || cloud, out = new Float32Array(VW * VH);
  for (let y = 0; y < VH; y++) for (let x = 0; x < VW; x++) out[y * VW + x] = Math.max(0, Math.min(1, f((x + .5) / VW, (y + .5) / VH)));
  maps.set(key, out); return out;
}

const EASE = (n) => {
  const m = /^ease(InOut|In|Out)(\w+)$/i.exec(n || ""); if (!m) return (k) => k;
  const p = {quad: 2, cubic: 3, quart: 4, quint: 5, expo: 6, circ: 3, back: 3, elastic: 4, bounce: 3}[m[2].toLowerCase()] || 0;
  const a = p ? (k) => Math.pow(k, p) : (k) => 1 - Math.cos(k * Math.PI / 2), t = m[1].toLowerCase();
  return t === "in" ? a : t === "out" ? (k) => 1 - a(1 - k) : (k) => k < .5 ? a(k * 2) / 2 : 1 - a(2 - k * 2) / 2;
};

/* make(box, {female, name}) builds a stage inside the box */
function make(box, O) {
  box.innerHTML = '<div class="world"><div class="cam"><div class="bgs"></div><div class="figs"></div></div><div class="reel" hidden></div><div class="lights"></div><div class="figs over"></div><div class="lights top"></div><div class="fr"></div><div class="flash"></div><canvas class="wipe" width="224" height="120"></canvas><div class="veil"></div><div class="veil two"></div><div class="lights cards"></div><div class="fr"></div></div>';
  const q = (s) => box.querySelector(s), world = q(".world"), cam = q(".cam"), bgs = q(".bgs"), figs = q(".cam>.figs"), over = q(".over"), lights = q(".lights"), ltop = q(".lights.top"), cards = q(".cards"), flash = q(".flash"), wipe = q(".wipe"), reel = q(".reel"), veils = box.querySelectorAll(".veil"), frames = box.querySelectorAll(".fr");
  const wc = wipe.getContext("2d"), wd = wc.createImageData(VW, VH);
  let wide = false, view = 1024, dead = false, raf = 0, count = 0;
  let slots = {}, subs = {}, talk, C;
  const tweens = new Map();

  /* ---- time ---- */
  // one tween for each thing that can change; a new one on the same key takes over from where the old one is
  const cut = (key) => { const t = tweens.get(key); if (t) { tweens.delete(key); t.then.forEach((r) => r()); } return !!t; };
  function go(key, sec, chan, slot, step, ease) {
    cut(key);
    if (!(sec > 0) || dead) { step(1); return; }
    tweens.set(key, {t0: performance.now(), ms: sec * 1000, step: step, chan: chan, slot: slot, ease: ease, then: []}); step(0);
    if (!raf) raf = requestAnimationFrame(tick);
  }
  const over1 = (key, t) => { if (tweens.get(key) === t) tweens.delete(key); t.step(1); t.then.forEach((f) => f()); };
  function tick(now) { raf = 0; for (const [key, t] of [...tweens]) { const k = (now - t.t0) / t.ms; if (k >= 1) over1(key, t); else t.step(t.ease ? t.ease(Math.max(0, k)) : Math.max(0, k)); } if (tweens.size && !dead) raf = requestAnimationFrame(tick); }
  const match = (chan, slot) => [...tweens].filter(([, t]) => t.ms < 1e8 && (!chan || t.chan === chan) && (!slot || t.slot === slot));
  const settle = (chan, slot) => match(chan, slot).forEach(([k, t]) => over1(k, t));
  const wait = (chan, slot) => Promise.all(match(chan, slot).map(([, t]) => new Promise((r) => t.then.push(r))));
  // everything that ends by itself within this time, shaking included
  const lull = (ms) => { const now = performance.now(); return Promise.all([...tweens.values()].filter((t) => t.ms - (now - t.t0) <= ms).map((t) => new Promise((r) => t.then.push(r)))); };
  const mix = (a, b, k) => a + (b - a) * k;

  /* ---- figures ---- */
  const shift = () => wide ? Math.max(0, Math.min(160, (view - 1024) / 2)) : 0; // on a wide screen, side figures stand further out
  const host = (f) => f.over ? over : f.sub ? sub(f.sub).in : figs;
  // a figure called "Effect Dummy" only holds the place for an effect and is never seen
  function put(f) {
    if (fx.size) for (const x of fx) if (x.f === f) seat(x);
    if (!f.el) return;
    const lit = !talk.on || !talk.who.size || talk.who.has(f.slot) || f.kind !== "chara", x = f.x + f.fs * shift() + f.sx, y = -f.y + f.sy, m = f.m, s = f.sc * m.k;
    let t = f.kind === "scene" && !m.half ? `translate(${x}px,${H / 2 + y - 200 * f.sc}px) scale(${s}) translate(-50%,-50%)` : f.kind === "chara" ? `translate(${x}px,${y}px) scale(${s}) translate(${m.ox - m.w / 2}px,${-m.oy}px)` : `translate(${x + (m.half ? Math.max(-1, Math.min(1, f.x / 512)) * m.flat * f.sc : 0)}px,${H / 2 + y}px) scale(${s * m.wx},${s}) translate(-50%,-50%)`;
    if (f.rot || f.turn) t = `translate(${x}px,${H / 2 + y}px) rotate(${-f.rot}deg) scaleX(${Math.cos(f.turn * Math.PI / 180)}) translate(${-x}px,${-(H / 2 + y)}px) ` + t;
    f.el.style.transform = t; f.el.style.opacity = f.prop || (m.half && Math.abs(f.y) >= 280 + 512 * f.sc) ? 0 : f.a; f.el.classList.toggle("dim", !lit);
    f.el.style.zIndex = (f.depth + (talk.front && talk.on && f.kind === "chara" && talk.who.has(f.slot) ? 1000 : 0) + 100) * 100 + f.n;
  }
  const all = () => { for (const k in slots) put(slots[k]); };
  function paint(f, im) {
    const m = f.m, c = document.createElement("canvas"); c.width = m.w; c.height = m.h; c.className = "pt"; const g = c.getContext("2d");
    if (f.kind !== "chara") g.drawImage(im, 0, 0);
    else {
      const s = sheet(im, meta[f.id] || PLAIN, f.face); g.drawImage(im, 0, 0, s.w, s.h, 0, 0, s.w, s.h);
      if (s.sy >= 0) { const mt = meta[f.id] || PLAIN, h = Math.min(s.fh, im.naturalHeight - s.sy); g.clearRect(mt.faceX, mt.faceY, s.fw, s.fh); g.drawImage(im, s.sx, s.sy, s.fw, h, mt.faceX, mt.faceY, s.fw, h); }
    }
    if (f.ink) { g.globalCompositeOperation = "source-in"; g.fillStyle = f.ink; g.fillRect(0, 0, m.w, m.h); }
    if (f.com) { g.globalCompositeOperation = "source-atop"; g.fillStyle = "rgba(40,150,255,.3)"; g.fillRect(0, 0, m.w, m.h); g.fillStyle = "rgba(4,20,60,.28)"; for (let y = 0; y < m.h; y += 5) g.fillRect(0, y, m.w, 2); }
    return c;
  }
  /* plain black or white. Other backgrounds are drawn at the top of a square of 1024, so they hang 200 too high and scripts
     put them at 0,-200. These fill their whole square: 1024 high around their own middle, and 1344 wide in a wide scene.
     The scripts' numbers prove it: at 0,800 one is just out of sight, at 0,745 it's a cinema bar, two at 1100,0 and -1100,0
     leave a narrower picture between them, and two halves at 700 and -700 exactly close the screen. We make them wider on the far side only,
     for wide screens (Noyr saw bars of half the height in Avalon 26-4, 29 Dec 2026) */
  const blank = (f) => /^(back)?1000[01]$|^black_fade/.test(f.id);
  const source = (f) => f.kind === "scene" ? (wide || !f.x ? urls.scene(f.id) : urls.narrow(f.id)) : urls[f.kind](f.id);
  /* brings the figure's picture up to date; with a time, the old one melts into the new one */
  async function draw(f, sec, chan) {
    const im = f.kind === "chara" ? await figpic(f.id) : await pic(source(f)); if (dead || slots[f.slot] !== f) return false;
    if (!im) { f.gone = true; return false; }
    if (f.kind === "chara" && !meta[f.id]) await metas([f.id]);
    const w = im.naturalWidth, h = im.naturalHeight, mt = meta[f.id] || PLAIN;
    if (f.kind === "chara") { const s = sheet(im, mt, 0); f.m = {w: s.w, h: s.h, k: mt.scale > 0 ? mt.scale : 1, ox: mt.offsetX || 0, oy: f.com ? 0 : mt.offsetY || 0, wx: 1}; }
    else if (blank(f)) { const own = wide && (f.kind === "scene" || f.full) ? 1344 : 1024, out = Math.max(own, 1434); f.m = {w: w, h: h, k: 1024 / h, wx: out * h / (1024 * w), flat: (out - own) / 2, half: out / 2}; }
    else if (f.kind === "scene") f.m = {w: w, h: h, k: wide && w < 1344 ? 1344 / w : 626 / h, wx: 1};
    else f.m = {w: w, h: h, k: (Math.max(w, h) > 1024 ? 1024 / Math.max(w, h) : 1) * (f.full && wide ? 1.3125 : 1), wx: 1};
    const up = host(f);
    if (!f.el) { f.el = document.createElement("div"); f.el.className = "fig " + f.kind; }
    if (f.el.parentNode !== up) up.append(f.el);
    f.el.style.width = f.m.w + "px"; f.el.style.height = f.m.h + "px";
    const c = paint(f, im), old = [...f.el.querySelectorAll(".pt")]; f.el.append(c); if (plus) plus.watch();
    if (sec > 0 && old.length && f.a > 0) go("mix" + f.slot, sec, chan, f.slot, (k) => { c.style.opacity = k; old.forEach((o) => { o.style.opacity = 1 - k; if (k === 1) o.remove(); }); });
    else { cut("mix" + f.slot); old.forEach((o) => o.remove()); }
    put(f); return true;
  }
  function set(slot, kind, id, base, name, full) {
    drop(slot);
    slots[slot] = {slot: slot, kind: kind, id: id, name: name || "", prop: id === "98115000" || /^effect(\s*dummy|\s*\d|$)/i.test(name || ""), full: !!full, x: spot(base)[0], y: 0, fs: 0, sc: 1, rot: 0, turn: 0, a: 0, depth: 0, face: 0, ink: "", sub: "", over: false, sx: 0, sy: 0, el: null, m: {w: 1024, h: 768, k: 1, ox: 0, oy: 0, wx: 1}, n: ++count};
    return slots[slot];
  }
  function drop(slot) { const f = slots[slot]; if (!f) return; [...tweens].forEach(([k, t]) => { if (t.slot === slot) cut(k); }); if (f.el) f.el.remove(); strip((x) => x.f === f); delete slots[slot]; talk.who.delete(slot); }
  async function show(f, to, sec, chan) {
    f.up = to > 0;
    if (!f.el || !f.el.firstChild) { f.a = 0; await draw(f, 0); }
    const a = f.a; go("a" + f.slot, sec, chan || "charaFade", f.slot, (k) => { f.a = mix(a, to, k); put(f); });
  }
  function hide(f, sec, chan) {
    f.up = false;
    talk.who.delete(f.slot); if (talk.on) all();
    const a = f.a; go("a" + f.slot, a > 0 ? sec : 0, chan || "charaFade", f.slot, (k) => { f.a = mix(a, 0, k); put(f); if (k === 1) { cut("shake" + f.slot); f.sx = f.sy = 0; if (f.el) { f.el.remove(); f.el = null; } } });
  }
  const place = (f, p, fs) => { cut("p" + f.slot); f.x = p[0]; f.y = p[1]; f.fs = fs || 0; put(f); };
  function move(f, p, fs, sec, ease) { const x = f.x + f.fs * shift(), y = f.y; f.fs = 0; const tx = () => p[0] + fs * shift(); go("p" + f.slot, sec, "charaMove", f.slot, (k) => { f.x = mix(x, tx(), k); f.y = mix(y, p[1], k); if (k === 1) { f.x = p[0]; f.fs = fs; } put(f); }, EASE(ease)); }
  function lunge(f, p, fs, sec) { const x = f.x, y = f.y, dx = p[0] + fs * shift() - x - f.fs * shift(), dy = p[1] - y; go("p" + f.slot, sec, "charaMove", f.slot, (k) => { const u = k < .5 ? k * 2 : 2 - k * 2; f.x = x + dx * u; f.y = y + dy * u; put(f); }); }
  function rattle(key, slot, cyc, ax, ay, sec, set1) {
    if (still.matches || O.calm) return; cyc = Math.max(.016, cyc);
    let last = -1; const t0 = performance.now();
    go(key, sec > 0 ? sec : 1e6, "shake", slot, (k) => { if (k === 1) return set1(0, 0); const n = Math.floor((performance.now() - t0) / 1000 / cyc); if (n !== last) { last = n; set1((n % 2 ? 1 : -1) * ax, ((n >> 1) % 2 ? 1 : -1) * ay); } });
  }
  const calm = (key, set1) => { if (cut(key)) set1(0, 0); };

  /* ---- effects (effects.js draws them): on the whole stage, behind everybody, or going along with one figure ---- */
  const fx = new Set(); let fxRaf = 0, fxSeed = 0;
  const FAMILY = {effect: "effect", fowardEffect: "front", backEffect: "back", charaEffect: "chara", charaBackEffect: "charaBack"};
  // where an effect goes: a figure put far outside only gets its effect ready; the card of a chapter shows through the dark between two scenes
  function seat(x) {
    const f = x.f, up = f ? host(f) : /Card$/.test(x.look.draw) ? cards : x.fam === "back" ? figs : x.fam === "front" ? ltop : x.look.full && !x.look.under ? lights : figs, st = x.el.style; if (x.el.parentNode !== up) up.append(x.el);
    const px = x.x + (f ? f.x + f.fs * shift() + f.sx : 0), py = x.y - (f ? f.y - f.sy : 0), off = Math.abs(px) >= 1000 || Math.abs(py - H / 2) >= 700; st.visibility = off ? "hidden" : ""; x.off = off; x.px = px; x.py = py;
    st.transform = x.look.full ? `translateY(${H / 2}px)` : `translate(${px}px,${py}px) scale(${f ? f.sc : 1})`;
    st.zIndex = f && f.prop && plus && x.fam === "chara" ? 150000 + f.depth : f ? (f.depth + (talk.front && talk.on && !x.look.deep && x.fam === "chara" ? 1000 : 0) + 100) * 100 + f.n + (x.fam === "chara" ? 1 : -1) : x.fam === "back" || x.look.under ? 1 : up === figs ? 150000 : "auto";
  }
  const gone = (x) => { fx.delete(x); x.el.remove(); x.then.forEach((r) => r()); };
  const still1 = () => still.matches || O.calm;
  /* "Enhanced" (enhance.js): it hears where every effect lands, and only exists while it's switched on */
  let plus = null, held = 0; const more = () => {
    if (O.fx !== "more" || still1() || !window.FGL_MORE) { if (plus) { plus.close(); plus = null; depth(); } return null; }
    if (!plus) { plus = window.FGL_MORE.make({cam: cam, world: world, before: ltop.nextSibling, moved: [cam, lights, over, ltop], place: place1, picture: (id) => pic(urls.scene(id), true), figures: () => Object.values(slots)}); depth(); } return plus;
  };
  // the place you're looking at: the background, or a picture that covers it
  const aside = (f) => f.m.half && (Math.abs(f.x) > 512 || Math.abs(f.y) > 512); // a black bar at the edge isn't where we are
  const place1 = () => { let id = back ? back.dataset.id : "", top = -1e9; for (const k in slots) { const f = slots[k]; if (f.kind !== "chara" && !f.sub && f.a > .5 && f.el && f.m.w * f.m.k * f.sc >= 1000 && !aside(f) && f.depth * 1000 + f.n > top) { top = f.depth * 1000 + f.n; id = f.kind === "scene" ? f.id : ""; } } for (const x of fx) if (/fall|fog|ember/.test(x.look.draw.name)) return ""; return id; };
  // the point of the stage an effect stands on, from its middle, with the camera taken along
  const spotOf = (x) => { const c = !x.f && x.fam !== "back" && x.look.full ? null : C, px = x.look.full && !x.f ? 0 : x.px, py = x.look.full && !x.f ? 0 : x.py - H / 2; return c && !(x.f && x.f.over) ? [C.x + C.s * px, -C.y + C.s * py] : [px, py]; };
  // with less motion, one still picture of the effect at its best
  const pose = (x) => { x.at(x.look.best || (x.look.once ? x.look.sec * .3 : 1.1)); x.drawn = true; };
  function fxTick(now) {
    fxRaf = 0; const P = more(); let hold = 0, before = 0, glow = null;
    for (const x of [...fx]) {
      const t = Math.max(x.seen, (now - x.t0) / 1000), l = x.look; if (P && !x.off && !x.end) { for (const h of l.hits) if (h.t > x.seen && h.t <= t) hold = Math.max(hold, P.hit(h, ...spotOf(x), l.c, x.f || !l.full ? .75 : 1)); else if (h.t > t && h.p >= .4 && h.t - t < .16) before = Math.max(before, h.p * .46 * (1 - (h.t - t) / .16)); if (l.glow) { const v = l.glow[0] * (1 - l.glow[1] * (.5 + .5 * Math.sin(t * 11 + x.px) * Math.sin(t * 4.7))) * Math.min(1, t * 3); if (!glow || v > glow[0]) glow = [v, l.c, ...spotOf(x)]; } } x.seen = t; if (l.once && t >= l.sec) { gone(x); continue; }
      let a = x.fade ? Math.min(1, t / x.fade) : 1;
      // the game takes static away at once, a tenth of a second after it is told to; everything else thins out
      if (x.end) { const e = (now - x.end) / 1000; if (l.draw === "static" ? e >= .1 : e >= .3) { gone(x); continue; } if (l.draw !== "static") a *= 1 - e / .3; }
      if (still1()) { if (l.once) a *= Math.sin(Math.PI * t / l.sec); if (!x.drawn) pose(x); }
      else if (!x.off && now - x.last >= 1000 / x.rate - 4) { x.last = now; x.at(Math.max(0, t)); }
      x.el.style.opacity = a;
    }
    if (P) { P.mood(before, ...(glow || [0, [255, 255, 255], 0, 0])); if (hold && now - held > 280) { held = now; for (const x of fx) x.t0 += hold; } } // everything stands still for a moment, but not at every blow of a quick row
    if (fx.size && !dead) fxRaf = requestAnimationFrame(fxTick);
  }
  function play(fam, f, name, at, flags) {
    const l = window.FGL_FX && window.FGL_FX.look(name); if (!l) return; more(); const k = fam + "|" + (f ? f.slot : "") + "|" + name; if (!l.once) for (const x of [...fx]) if (x.k === k) gone(x);
    const x = {k: k, fam: fam, f: f, look: l, x: at[0], y: H / 2 - at[1], t0: performance.now(), seen: 0, last: 0, end: 0, then: [], fade: /_fade/.test(name) ? 1 : 0, ...window.FGL_FX.make(l, ++fxSeed % 97, !!f || Math.abs(at[0]) + Math.abs(at[1]) > 8)};
    if (x.turn) x.turn(/H/.test(flags) ? -1 : 1, /V/.test(flags) ? -1 : 1); fx.add(x); seat(x); if (still1()) pose(x); else x.at(0); if (!fxRaf) fxRaf = requestAnimationFrame(fxTick);
  }
  const strip = (test) => { for (const x of [...fx]) if (test(x)) gone(x); };
  /* how long what plays once still takes; without a name, everything of that kind */
  const left = (fam, slot, name) => { const now = performance.now(); return Math.max(0, ...[...fx].filter((x) => x.look.once && x.fam === fam && (!slot || (x.f && x.f.slot === slot)) && (!name || x.look.name === name)).map((x) => x.look.sec * 1000 - (now - x.t0))); };
  function effect(a) {
    const m = /^(effect|fowardEffect|backEffect|charaEffect|charaBackEffect)(Stop|Destroy|ForceStop|)$/.exec(a[0]); if (!m) return false; const on1 = /^chara/.test(m[1]), f = on1 ? slots[a[1]] : null, name = a[on1 ? 2 : 1], more = a.slice(on1 ? 3 : 2), fam = FAMILY[m[1]]; if (on1 && !f) return true;
    if (!m[2]) { const at = more.find((v) => /^-?[\d.]+(,-?[\d.]+)?$/.test(v)); play(fam, f, name, at ? spot(at) : [0, 0], more.filter((v) => /^[A-Z]$/.test(v)).join("")); return true; }
    for (const x of [...fx]) if (x.fam === fam && x.f === f && (!name || x.look.name === name)) { if (m[2] !== "Stop" || (x.look.once && performance.now() - x.t0 < 100)) gone(x); else if (!x.look.once) x.end = x.end || performance.now(); } // a blow that has begun plays out, as in the game
    return true;
  }

  /* ---- videos: Atlas Academy has the game's own. They fill the stage, above the figures and below the text. ---- */
  let film = null;
  function noFilm() { const v = film; film = null; reel.hidden = true; if (v) { v.onended = v.onerror = null; v.pause(); v.removeAttribute("src"); v.load(); v.remove(); v.done(); if (O.onFilm) O.onFilm(null); } }
  async function roll(name, waits) {
    noFilm(); const v = film = document.createElement("video"); let ready; const can = new Promise((r) => { ready = r; }), end = new Promise((r) => { v.done = () => { ready(); r(); }; });
    v.playsInline = true; v.preload = "auto"; v.oncanplaythrough = v.onloadeddata = ready; v.onerror = noFilm; v.held = waits; v.onended = () => { if (waits) v.done(); else noFilm(); }; v.src = urls.movie(name); reel.append(v); if (O.onFilm) O.onFilm(v);
    await Promise.race([can, new Promise((r) => setTimeout(r, 6000))]); if (film !== v) return; if (v.readyState < 2) return noFilm(); // it doesn't come: the story goes on
    await v.play().catch(() => { v.muted = true; return v.play().catch(noFilm); }); if (film !== v) return; reel.hidden = false; if (waits) await end;
  }
  // a video the script waited for keeps its last picture until something covers it
  const cutFilm = () => { if (film && film.held && film.ended) noFilm(); };

  /* ---- panels: a part of the stage with its own cut-out, moved around as one piece ---- */
  const chanOf = (a) => /^#/.test(a[1] || "") ? a[1] : "#A", rest = (a) => /^#/.test(a[1] || "") ? a.slice(2) : a.slice(1);
  function sub(ch) {
    if (subs[ch]) return subs[ch];
    const el = document.createElement("div"); el.className = "sub"; el.innerHTML = '<div class="cut"><div class="in figs"></div></div><img class="edge" alt="" hidden>';
    figs.append(el); const s = subs[ch] = {ch: ch, el: el, cut: el.firstChild, in: el.querySelector(".in"), edge: el.lastChild, x: 0, y: 0, sc: 1, a: 0, depth: 1, cx: 0, cy: 0, cs: 1, roll: 0, sx: 0, sy: 0};
    sput(s); return s;
  }
  function sput(s) {
    const w = wide ? 1344 : 1024; s.el.style.cssText = `width:${w}px;height:${w}px;opacity:${s.a};z-index:${200000 + s.depth * 100};transform:translate(${s.x + s.sx}px,${H / 2 - s.y + s.sy}px) scale(${s.sc}) translate(-50%,-50%)`; s.el.hidden = !(s.a > 0);
    s.in.style.transform = `translate(${w / 2}px,${w / 2 - H / 2}px) translate(${s.cx}px,${H / 2 - s.cy}px) scale(${s.cs}) rotate(${-s.roll}deg) translate(0,${-H / 2}px)`;
  }
  const cuts = new Map();
  // the cut-out picture is white where the panel is; it becomes a see-through mask, with the panel's outline drawn apart
  async function cutout(name, edge, color) {
    const key = [name, edge, color].join(); if (cuts.has(key)) return cuts.get(key);
    const im = await pic(urls.image(name), true); if (!im) return null;
    const n = 1024, c = document.createElement("canvas"); c.width = c.height = n; const g = c.getContext("2d", {willReadFrequently: true}); g.drawImage(im, 0, 0, n, n);
    const d = g.getImageData(0, 0, n, n), p = d.data, on = new Uint8Array(n * n); for (let i = 0; i < on.length; i++) { const v = p[i * 4]; on[i] = v > 127 ? 1 : 0; p[i * 4 + 3] = v; }
    g.putImageData(d, 0, 0); const out = {mask: c.toDataURL(), edge: ""};
    if (edge > 0) {
      const [r, gr, b, al] = String(color || "0,0,0,255").split(",").map(Number), e = Math.round(edge), px = g.createImageData(n, n), q1 = px.data;
      for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const i = y * n + x; if (!on[i]) continue; const l = x < e || !on[i - e], rt = x >= n - e || !on[i + e], u = y < e || !on[i - e * n], dn = y >= n - e || !on[i + e * n]; if (l || rt || u || dn) { q1[i * 4] = r; q1[i * 4 + 1] = gr; q1[i * 4 + 2] = b; q1[i * 4 + 3] = al == null ? 255 : al; } }
      g.putImageData(px, 0, 0); out.edge = c.toDataURL();
    }
    cuts.set(key, out); return out;
  }
  const clearSubs = () => { for (const x of fx) if (x.f && x.f.sub) x.el.remove(); for (const k in subs) { ["sa", "sp", "ss", "sc", "sk", "sr"].forEach((x) => cut(x + k)); subs[k].el.remove(); } subs = {}; for (const k in slots) if (slots[k].sub && slots[k].el) { slots[k].el.remove(); slots[k].el = null; } };

  /* ---- background, camera, curtains ---- */
  let back = null;
  async function scene(id, sec) {
    const im = await pic(urls.scene(id)); if (dead) return; settle("scene");
    const c = document.createElement("img"); if (im) c.src = im.src; c.alt = ""; c.dataset.id = id; c.dataset.narrow = im && im.naturalWidth < 1344 ? 1 : ""; if (!im) c.style.visibility = "hidden"; bgs.append(c); back = c; fitBack();
    // the old place stays whole underneath until the new one covers it
    go("scene", sec, "scene", "", (k) => { c.style.opacity = k; if (k === 1) while (bgs.firstChild !== c) bgs.firstChild.remove(); }); if (more()) plus.wake();
  }
  const fitBack = () => { for (const c of bgs.children) c.style.transform = `translate(-50%,-50%) scale(${c.dataset.narrow ? Math.max(1, view / 1024) : 1})`; };
  const camera = () => { cam.style.transform = `translate(${C.x + C.sx}px,${-C.y + C.sy}px) scale(${C.s}) rotate(${-C.r}deg)`; depth(); };
  // Enhanced: what's far away moves less than what's near
  const depth = () => { const far = plus && C.s >= 1 ? `translate(${(-C.x / C.s * .16).toFixed(1)}px,${(C.y / C.s * .16).toFixed(1)}px) scale(${Math.pow(C.s, -.14).toFixed(4)})` : ""; if (bgs.style.transform !== far) bgs.style.transform = far; };
  function camTo(p, s, sec, ease) { const a = {...C}; go("cam", sec, "camera", "", (k) => { C.x = mix(a.x, p[0], k); C.y = mix(a.y, p[1], k); C.s = mix(a.s, s, k); camera(); }, EASE(ease)); }
  function curtain(i, from, to, color, sec) { const [r, g, b, al] = rgba(color), v = veils[i]; if (to === 1 && film && film.held) { const w = film; setTimeout(() => { if (film === w) cutFilm(); }, sec * 1000 + 30); } v.style.background = `rgb(${r},${g},${b})`; const a = from == null ? +v.style.opacity || 0 : from * al, z = to * al; go("veil" + i, sec, i ? "mask" : "fade", "", (k) => { v.style.opacity = mix(a, z, k); }); }
  function cover(map, t, soft) { const p = wd.data, s = Math.max(.012, soft * .3), e = t * (1 + s); for (let i = 0; i < map.length; i++) { const c = Math.max(0, Math.min(1, (e - map[i]) / s)); p[i * 4 + 3] = 255 * c; } wc.putImageData(wd, 0, 0); }
  function doWipe(name, sec, soft, opening) {
    const map = wipeMap(name || "fade"); if (/^rectangle/i.test(name)) soft *= 1.7; wipe.hidden = false;
    go("wipe", sec, "wipe", "", (k) => { cover(map, opening ? 1 - k : k, soft); if (k === 1 && opening) wipe.hidden = true; });
  }
  const tint = (n) => { cam.style.filter = {gray: "grayscale(1)", grey: "grayscale(1)", sepia: "sepia(.75)", inversion: "invert(1)", invert: "invert(1)", darkred: "grayscale(1) brightness(.45) sepia(1) hue-rotate(-50deg) saturate(6)"}[n] || ""; };
  function blink(a) {
    if (still.matches || O.calm) return; const p = rgba(a[4]), e = rgba(a[5]), i = num(a[2], .1), o = num(a[3], .1), css = (c, k) => { flash.style.background = `rgb(${c[0]},${c[1]},${c[2]})`; flash.style.opacity = c[3] * k; };
    const loop = a[1] === "loop", len = i + o; if (!(len > 0)) { css(e, 1); return; }
    const t0 = performance.now(); go("flash", loop ? 1e6 : len, "flash", "", (k) => { if (k === 1) { flash.style.opacity = 0; return; } const t = loop ? ((performance.now() - t0) / 1000) % len : k * len; if (t < i) css(p, mix(loop ? e[3] / (p[3] || 1) : 0, 1, t / i)); else { const u = (t - i) / (o || 1); flash.style.background = `rgb(${p[0]},${p[1]},${p[2]})`; flash.style.opacity = mix(p[3], e[3], u); } });
  }

  function reset() {
    [...tweens.values()].forEach((t) => t.then.forEach((r) => r())); tweens.clear(); talk = {on: true, who: new Set(), front: true, told: false, kept: ""}; for (const k in slots) if (slots[k].el) slots[k].el.remove();
    strip(() => true); if (plus) plus.wipe(); noFilm(); slots = {}; clearSubs(); C = {x: 0, y: 0, s: 1, r: 0, sx: 0, sy: 0}; camera(); cam.style.filter = bgs.style.filter = ""; bgs.innerHTML = ""; back = null; wide = false; wipe.hidden = true; flash.style.opacity = 0; veils.forEach((v) => { v.style.opacity = 0; }); frames.forEach((f) => { f.style.backgroundImage = ""; }); fitBack();
  }

  /* one line of the script. Says true when it knew the command. */
  async function run(a) {
    const c = a[0], f = slots[a[1]], sd = side(c);
    // a place can be written with a space after the comma
    if (/,$/.test(a[2] || "") && a[3]) a = [a[0], a[1], a[2] + a[3], ...a.slice(4)];
    if (effect(a)) return true;
    switch (c.replace(/FS(Side)?[LR](NotNotch)?$/, "")) {
      case "enableFullScreen": wide = true; all(); return true;
      case "scene": cutFilm(); await scene(a[1], num(a[2], 0)); return true;
      case "masterScene": await scene(O.female ? a[2] : a[1], num(a[3], 0)); return true;
      case "charaSet": set(a[1], "chara", a[2], a[3] || 1, a.slice(4).join(" ")); return true;
      case "masterSet": set(a[1], "chara", O.female ? a[3] : a[2], a[4] || 1, O.name); return true;
      case "imageSet": case "verticalImageSet": case "horizontalImageSet": set(a[1], "image", a[2], 1, "", a[4] === "1"); return true;
      case "masterImageSet": set(a[1], "image", O.female ? a[3] : a[2], 1, "", a[5] === "1"); return true;
      case "sceneSet": set(a[1], "scene", a[2], 1); return true;
      case "equipSet": set(a[1], "equip", a[2], a[3] || 1); return true;
      case "charaChange": case "charaCrossFade": case "imageChange": if (f) { const melt = c === "charaCrossFade"; f.id = a[2]; f.prop = f.id === "98115000"; if (c !== "imageChange") f.face = +a[3] || 0; if (f.kind === "chara") await metas([f.id]); if (f.el) await draw(f, melt || !/^no/.test(a[c === "imageChange" ? 3 : 4] || "") ? num(a[melt || c === "imageChange" ? 4 : 5], 0) : 0, c); } return true;
      case "charaFace": if (f) { f.face = +a[2] || 0; if (f.el) await draw(f, 0); } return true;
      case "charaFaceFade": if (f) { f.face = +a[2] || 0; if (f.el) await draw(f, num(a[3], .2), "charaFace"); } return true;
      case "charaFadein": case "overlayFadein": if (f) {
        if (c === "overlayFadein") f.over = true; else f.over = false;
        const bare = /,/.test(a[2] || "") && a[3] == null, at = bare ? a[2] : a[3]; if (at != null) place(f, spot(at), sd);
        if (f.el && f.a > 0) await draw(f, 0); await show(f, 1, bare ? 0 : num(a[2], 0)); } return true;
      case "charaPut": if (f && a[2] != null) place(f, spot(a[2]), sd); return true;
      case "charaFadeout": case "overlayFadeout": if (f) hide(f, num(a[2], 0)); return true;
      case "charaFadeTime": if (f) { const to = Math.min(1, num(a[3], 1)); if (to > 0) await show(f, to, num(a[2], 0)); else hide(f, num(a[2], 0)); } return true;
      case "charaClear": (f ? [f] : a[1] ? [] : Object.values(slots)).forEach((x) => { hide(x, 0); strip((e) => e.f === x); }); return true;
      case "charaMove": if (f) move(f, spot(a[2]), sd, num(a[3], 0), a[4]); return true;
      case "charaMoveEase": if (f) move(f, spot(a[2]), sd, num(a[3], 0), a[4] || "easeOutQuad"); return true;
      case "charaMoveReturn": case "charaAttack": if (f) lunge(f, spot(a[2]), sd, num(a[3], .3)); return true;
      case "charaReturn": if (f) move(f, [0, 0], 0, num(a[2], 0)); return true;
      case "charaScale": if (f) { cut("s" + a[1]); f.sc = num(a[2], 1); put(f); } return true;
      case "charaMoveScale": case "charaMoveScaleEase": if (f) { const s = f.sc, z = num(a[2], 1); go("s" + a[1], num(a[3], 0), "charaMoveScale", a[1], (k) => { f.sc = mix(s, z, k); put(f); }, EASE(a[4])); } return true;
      case "charaRoll": if (f) { f.rot = num(a[2], 0); put(f); } return true;
      case "charaRollMove": case "charaRollMoveEx": if (f) { const s = f.rot, z = num(a[3], 0); go("r" + a[1], num(a[2], 0), c, a[1], (k) => { f.rot = mix(s, z, k); put(f); }); } return true;
      case "charaRollAxis": if (f && a[2] !== "x") { const p = a[2] === "z" ? "rot" : "turn", s = f[p], z = num(a[3], 0); go("r" + p + a[1], num(a[4], 0), "charaRollAxis", a[1], (k) => { f[p] = mix(s, z, k); put(f); }); } return true;
      case "charaDepth": if (f) { f.depth = num(a[2], 0); put(f); } return true;
      case "charaLayer": if (f) { f.sub = a[2] === "sub" ? a[3] || "#A" : ""; if (f.el) host(f).append(f.el); else if (f.a > 0) await draw(f, 0); put(f); } return true;
      case "charaFilter": if (f) { const [r, g, b] = rgba(a[3]); f.ink = a[2] === "silhouette" ? `rgb(${r},${g},${b})` : ""; if (f.el) await draw(f, 0); } return true;
      case "charaShadow": if (f) { f.ink = /^t/i.test(a[2] || "") ? "#000" : ""; if (f.el) await draw(f, 0); } return true;
      case "charaTalk": { const w = (a[1] || "").toLowerCase(); if (w === "on") talk.on = true; else if (w === "off") { talk.on = false; talk.who.clear(); } else if (w === "depthon") talk.front = true; else if (w === "depthoff") talk.front = false; else { talk.on = true; talk.who = new Set(a.slice(1).join(",").split(",").filter((x) => slots[x])); talk.told = talk.who.size > 0; } all(); return true; }
      case "charaShake": if (f) rattle("shake" + a[1], a[1], num(a[2], .05), num(a[3], 4), num(a[4], 0), num(a[5], 0), (x, y) => { f.sx = x; f.sy = y; put(f); }); return true;
      case "charaShakeStop": if (f) calm("shake" + a[1], (x, y) => { f.sx = x; f.sy = y; put(f); }); return true;
      // sparkles and dissolves: what matters is who stands there afterwards
      case "charaSpecialEffect": if (f) { const w = (a[2] || "").toLowerCase(), s = num(a[4], 1); if (/^appear|timere$/.test(w)) await show(f, 1, s, "charaSpecialEffect"); else if (w !== "flash") hide(f, s, "charaSpecialEffect"); } return true;
      case "charaCutin": if (f) await show(f, 1, num(a[3], .3), "charaCut"); return true;
      case "charaCutout": if (f) hide(f, num(a[2], .3), "charaCut"); return true;
      case "communicationChara": case "communicationCharaLoop": { const old = slots["com"], g = set("com", "chara", a[1], 1); g.com = true; g.depth = 90; g.face = +a[5] || 0; [g.x, g.y] = spot(a[2] || 1); if (old && old.a > 0) g.a = 0; await show(g, .92, c === "communicationChara" ? .3 : 0, "communicationChara"); return true; }
      case "communicationCharaFace": if (slots.com) { slots.com.face = +a[1] || 0; if (slots.com.el) await draw(slots.com, 0); } return true;
      case "communicationCharaClear": case "communicationCharaStop": if (slots.com) hide(slots.com, .2, "communicationChara"); return true;
      case "subCameraOn": clearSubs(); return true;
      case "subCameraOff": clearSubs(); return true;
      case "subCameraFilter": { const s = sub(chanOf(a)), r = rest(a), kind = (r[0] || "").toLowerCase(), m = /mask/.test(kind) && r[1] && r[1][0] !== "#" ? await cutout(r[1], /edge/.test(kind) ? num(r[2], 0) * (wide ? 1024 / 1344 : 1) : 0, r[3]) : null;
        s.cut.style.maskImage = s.cut.style.webkitMaskImage = m ? `url(${m.mask})` : ""; s.edge.hidden = !(m && m.edge); if (m && m.edge) s.edge.src = m.edge; s.cut.classList.toggle("masked", !!m);
        s.cut.style.filter = /gray/.test(kind) ? "grayscale(1)" : /inversion/.test(kind) ? "invert(1)" : ""; return true; }
      case "subRenderFadein": { const s = sub(chanOf(a)), r = rest(a); if (r[1]) { const p = spot(r[1]); s.x = p[0] + sd * shift(); s.y = p[1]; } for (const k in slots) if (slots[k].sub === s.ch && (slots[k].a > 0 || tweens.has("a" + k)) && !slots[k].el) await draw(slots[k], 0); for (const x of fx) if (x.f && x.f.sub === s.ch) seat(x); const z = s.a; go("sa" + s.ch, num(r[0], 0), "subRenderFade", s.ch, (k) => { s.a = mix(z, 1, k); sput(s); }); return true; }
      case "subRenderFadeout": { const s = subs[chanOf(a)]; if (s) { const z = s.a; go("sa" + s.ch, num(rest(a)[0], 0), "subRenderFade", s.ch, (k) => { s.a = mix(z, 0, k); sput(s); }); } return true; }
      case "subRenderMove": case "subRenderMoveEase": { const s = subs[chanOf(a)], r = rest(a); if (s) { const p = spot(r[0]), x = s.x, y = s.y; go("sp" + s.ch, num(r[1], 0), "subRenderMove", s.ch, (k) => { s.x = mix(x, p[0] + sd * shift(), k); s.y = mix(y, p[1], k); sput(s); }, EASE(r[2])); } return true; }
      case "subRenderScale": { const s = sub(chanOf(a)); s.sc = num(rest(a)[0], 1); sput(s); return true; }
      case "subRenderMoveScale": case "subRenderMoveScaleEase": { const s = subs[chanOf(a)], r = rest(a); if (s) { const z = s.sc; go("ss" + s.ch, num(r[1], 0), "subRenderMoveScale", s.ch, (k) => { s.sc = mix(z, num(r[0], 1), k); sput(s); }, EASE(r[2])); } return true; }
      case "subRenderDepth": { const s = sub(chanOf(a)); s.depth = num(rest(a)[0], 1); sput(s); return true; }
      case "subRenderShake": { const s = subs[chanOf(a)], r = rest(a); if (s) rattle("sk" + s.ch, s.ch, num(r[0], .05), num(r[1], 4), num(r[2], 0), num(r[3], 0), (x, y) => { s.sx = x; s.sy = y; sput(s); }); return true; }
      case "subRenderShakeStop": { const s = subs[chanOf(a)]; if (s) calm("sk" + s.ch, (x, y) => { s.sx = x; s.sy = y; sput(s); }); return true; }
      case "subCameraMove": case "subCameraMoveEase": case "subCameraHome": { const s = sub(chanOf(a)), r = rest(a), ez = c === "subCameraMoveEase", home = c === "subCameraHome", p = home ? [0, 0] : spot(ez ? r[0] : r[1]), z = home ? 1 : num(ez ? r[3] : r[2], s.cs), o = {...s}; go("sc" + s.ch, num(ez ? r[1] : r[0], 0), "subCamera", s.ch, (k) => { s.cx = mix(o.cx, p[0], k); s.cy = mix(o.cy, p[1], k); s.cs = mix(o.cs, z, k); sput(s); }, EASE(ez ? r[2] : "")); return true; }
      case "subCameraRoll": { const s = sub(chanOf(a)); s.roll = num(rest(a)[0], 0); sput(s); return true; }
      case "subCameraRollMove": { const s = sub(chanOf(a)), r = rest(a), z = s.roll; go("sr" + s.ch, num(r[0], 0), "subCamera", s.ch, (k) => { s.roll = mix(z, num(r[1], 0), k); sput(s); }); return true; }
      case "shake": rattle("shake", "", num(a[1], .05), num(a[2], 4), num(a[3], 4), num(a[4], 0), (x, y) => { C.sx = x; C.sy = y; camera(); }); return true;
      case "shakeStop": calm("shake", (x, y) => { C.sx = x; C.sy = y; camera(); }); return true;
      case "cameraMove": camTo(spot(a[2] || "0,0"), num(a[3], C.s), num(a[1], 0)); return true;
      case "cameraMoveEase": camTo(spot(a[1]), num(a[4], C.s), num(a[2], 0), a[3]); return true;
      case "cameraHome": camTo([0, 0], 1, num(a[1], 0)); return true;
      case "cameraRoll": C.r = num(a[1], 0); camera(); return true;
      case "cameraRollMove": { const z = C.r; go("roll", num(a[1], 0), "cameraRoll", "", (k) => { C.r = mix(z, num(a[2], 0), k); camera(); }); return true; }
      case "cameraFilter": tint(a[1]); return true;
      case "blur": if (a[1] === "lens") bgs.style.filter = `blur(${num(a[3], 2) * 1.2}px)`; return true;
      case "blurOff": bgs.style.filter = ""; return true;
      // "bgmPlay false" plays beside the story, which has its own waits for it; without it the story waits for the end
      case "criMovie": case "movie": await roll(a[1], a[3] !== "false"); return true;
      case "fadein": curtain(0, 1, 0, a[1], num(a[2], 0)); return true;
      case "fadeout": curtain(0, 0, num(a[3], 1), a[1], num(a[2], 0)); return true;
      case "fadeMove": curtain(0, null, num(a[3], 1), a[1], num(a[2], 0)); return true;
      case "maskin": curtain(1, 1, 0, a[1], num(a[2], 0)); return true;
      case "maskout": curtain(1, 0, 1, a[1], num(a[2], 0)); return true;
      case "wipein": doWipe(a[1], num(a[2], 0), num(a[3], 1), true); return true;
      case "wipeout": doWipe(a[1], num(a[2], 0), num(a[3], 1), false); return true;
      case "wipeOff": cut("wipe"); wipe.hidden = true; return true;
      case "wipeFilter": cut("wipe"); if (num(a[2], 0) > 0) { cover(wipeMap(a[1]), num(a[2], 0), num(a[3], 0)); wipe.hidden = false; } else wipe.hidden = true; return true;
      case "flashin": blink(a); return true;
      case "flashout": { const z = +flash.style.opacity || 0; go("flash", num(a[1], 0), "flash", "", (k) => { flash.style.opacity = mix(z, 0, k); }); return true; }
      case "flashOff": cut("flash"); flash.style.opacity = 0; return true;
      case "pictureFrame": case "pictureFrameTop": { frames.forEach((x) => { x.style.backgroundImage = ""; }); if (a[1]) { const im = await pic(urls.image(a[1])); if (im) frames[c === "pictureFrame" ? 0 : 1].style.backgroundImage = `url("${im.src}")`; } return true; }
    }
    return false;
  }

  /* the visible part of the stage: as wide as 1344 and as high as 626, never less than 1024 by 576 */
  function fit(w, h, tall) {
    const r = w / h; let s, vw, vh;
    if (tall) { vw = 820; s = w / vw; vh = 600; }
    else { vh = r >= 1024 / H ? H : Math.min(626, 1024 / r); vw = Math.min(1344, Math.max(1024, vh * r)); s = Math.min(w / vw, h / vh); if (r > 1344 / H) s = h / H; }
    view = vw; box.style.width = vw * s + "px"; box.style.height = vh * s + "px"; world.style.transform = `translate(${vw * s / 2}px,${(vh - H) / 2 * s}px) scale(${s})`;
    frames.forEach((f) => { f.style.width = Math.max(1024, vw) + "px"; f.style.marginLeft = -Math.max(1024, vw) / 2 + "px"; }); fitBack(); all(); return {s: s, h: vh * s};
  }
  /* who stands in the light during a line. Most lines only say a name, and the game then lights the figure called that
     (seen in Id 6-4, 29 Dec 2026: the light moves without any charaTalk). An order given since the last line goes first. */
  const plainName = (n) => String(n || "").toLowerCase().replace(/[\s"'“”‘’.,·・-]/g, "");
  const speaker = (slot, name) => {
    const told = talk.told, n = plainName(name); talk.told = false; if (!talk.on) return;
    if (told) talk.kept = n; else if (n !== talk.kept) talk.kept = "";
    let l = [];
    if (slot && slots[slot]) { if (slots[slot].kind === "chara") l = [slot]; }
    else if (n && !talk.kept) l = Object.keys(slots).filter((k) => { const f = slots[k]; return f.kind === "chara" && f.up && !f.prop && plainName(f.name) === n; });
    if (l.length && !l.some((k) => talk.who.has(k))) { talk.who = new Set(l); all(); } else if (slot && l.length && !told && talk.who.size > 1) { talk.who = new Set(l); all(); }
  };
  talk = {on: true, who: new Set(), front: true, told: false, kept: ""}; reset();
  return {run: run, fit: fit, wait: wait, settle: (quiet) => { settle(); if (quiet) { strip((x) => x.look.once || x.end); if (plus) plus.wipe(); noFilm(); } }, refresh: () => { const P = more(); if (P) P.wake(); }, left: left, dark: noFilm, rest: lull, reset: reset, speaker: speaker, busy: (c, s) => match(c, s).length > 0,
    look: () => ({fx: [...fx].filter((x) => !x.off).map((x) => ({name: x.look.name, on: x.f ? x.f.slot : x.fam, in: x.el.parentNode === over ? "over" : x.el.parentNode === lights ? "lights" : x.el.parentNode === ltop ? "top" : x.el.closest(".sub") ? "sub" : "cam", ending: !!x.end})), more: plus ? plus.look() : null, film: film ? film.src.split("/").pop() : "", wide: wide, view: view, back: back && back.dataset.id, figs: Object.values(slots).filter((f) => f.a > 0).map((f) => ({slot: f.slot, kind: f.kind, id: f.id, x: f.x, y: f.y, sc: f.sc, a: f.a, sub: f.sub, drawn: !!(f.el && f.el.isConnected && f.el.firstChild), gone: !!f.gone, dim: !!(f.el && f.el.classList.contains("dim"))})), subs: Object.values(subs).filter((s) => s.a > 0).map((s) => s.ch), veil: Math.max(+veils[0].style.opacity || 0, +veils[1].style.opacity || 0, wipe.hidden ? 0 : .5)}),
    close: () => { dead = true; if (plus) plus.close(); cancelAnimationFrame(raf); cancelAnimationFrame(fxRaf); fx.clear(); noFilm(); [...tweens.values()].forEach((t) => t.then.forEach((r) => r())); tweens.clear(); }};
}

/* what a scene needs, in the order it needs it: a list of [addresses, needs reading] */
function needs(a, O) {
  const c = a[0];
  if (c === "scene" || c === "sceneSet") return [urls.scene(c === "scene" ? a[1] : a[2])];
  if (c === "masterScene") return [urls.scene(O.female ? a[2] : a[1])];
  if (/^chara(Set|Change|CrossFade)$/.test(c)) return [urls.chara(a[2]), true];
  if (c === "masterSet") return [urls.chara(O.female ? a[3] : a[2]), true];
  if (/^communicationChara(Loop)?$/.test(c)) return [urls.chara(a[1]), true];
  if (/^(vertical|horizontal)?imageSet$|^imageChange$/i.test(c)) return [urls.image(a[2])];
  if (/^pictureFrame/.test(c) && a[1]) return [urls.image(a[1])];
  if (c === "subCameraFilter") { const m = a.find((x) => /mask\d|_mask/.test(x)); if (m) return [urls.image(m), true]; }
  return null;
}
const figure = (a, O) => /^chara(Set|Change|CrossFade)$/.test(a[0]) ? a[2] : a[0] === "masterSet" ? (O.female ? a[3] : a[2]) : /^communicationChara(Loop)?$/.test(a[0]) ? a[1] : "";
window.FGL_STAGE = {make: make, pic: pic, metas: metas, needs: needs, figure: figure, num: num, region: region, get ST() { return ST; }, forget: () => { pics.clear(); }};
})();
