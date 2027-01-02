/* ================= 0.99.0: the battle sprite, standing as it does in the game =================
   Noyr (2 Jan 2027): "I also wanna add servant sprites into SERVANTPAGES too". On your servant's page (before the skills)
   and in Past Chaldea: the sprite of every stage and costume, moving.
   - In the game a sprite is a puppet: one picture with all its parts, and a skeleton that moves them. The picture comes from
     Atlas Academy when the sprite comes into view; the rest (which parts, which joints, how they move) is in a small file of
     ours, data/sprites/<name>.bin, made by tools/fetch_sprites.py (its comment has the layout). A servant's data says which
     file and which look in it: "sp", "file.look" for stages 1 to 4, and "spc" for the costumes, in the order of "cs".
   - It follows the picture you look at, until you press another look under it. Nothing about it is saved.
   - There's one canvas, moved to whichever page is in front, so the graphics card never holds more than one sprite. It's only
     drawn while it's on screen, at the rate of the other looping animations, and it rests when they do (54-power.js).
   - A servant of your own has none, and effects (the glow of a sword, an attack) aren't part of it. */
const sprAsk = {};
// every look a servant has: {t: its name, k: the picture slots it belongs to, c: which costume, f: "file.look"}
function sprLooks(a) {
  const out = [], sp = (a && a.sp) || [];
  [0, 1, 2, 3].forEach((i) => { const f = sp[Math.min(i, sp.length - 1)], was = out[out.length - 1]; if (!f) return; if (was && was.f === f) was.k.push(i + 1); else out.push({f, k: [i + 1]}); });
  out.forEach((x) => { x.t = out.length === 1 ? "Every stage" : x.k.length === 1 ? "Stage " + x.k[0] : `Stages ${x.k[0]} ${x.k.length > 2 ? "to" : "and"} ${x.k[x.k.length - 1]}`; });
  ((a && a.spc) || []).forEach((f, i) => { if (f) out.push({f, k: [], c: i, t: (a.csn || [])[i] || (a.cs.length > 1 ? "Costume " + (i + 1) : "Costume")}); });
  return out;
}
// where: "sv" your servant's page, "pc" Past Chaldea; at: the picture on show there (1 to 4, or "c0", "c1", … for a costume)
function sprHTML(a, where, at) {
  const L = sprLooks(a); if (!L.length) return "";
  const id = where + (a.tf && a.base ? "tf" : "") + a.no, ask = sprAsk[where];
  if (ask && (ask.id !== id || ask.at !== String(at))) delete sprAsk[where];
  const own = L.findIndex((x) => x.k.includes(Number(at)) || "c" + x.c === at), i = sprAsk[where] && L[sprAsk[where].i] ? sprAsk[where].i : Math.max(0, own), x = L[i];
  return `<section class="d-sec spr-sec" data-spr="${esc(x.f)}"><div class="sec-head"><h3>Battle sprite <small>${esc(x.t)}</small></h3><div class="sec-btns"><button type="button" class="btn ghost sm" data-action="spr-turn">Turn around</button><button type="button" class="btn ghost sm" data-action="spr-play"></button></div></div>
    <div class="spr-stage" role="img" aria-label="${esc(a.n)}'s battle sprite, ${esc(x.t)}"><p class="spr-say" aria-live="polite"></p></div>
    ${L.length > 1 ? `<div class="spr-looks" role="group" aria-label="Looks of the sprite">${L.map((q, j) => `<button type="button" data-action="spr-look" data-where="${where}" data-id="${esc(id)}" data-at="${esc(String(at))}" data-i="${j}" aria-pressed="${j === i}">${esc(q.t)}</button>`).join("")}</div>` : ""}</section>`;
}
function sprSvHTML(s) {
  const a = atlasOf(s); if (!a || !a.sp) return "";
  const k = viewSlot(s), c = /^c\d*$/.test(k) ? cosMap(s, a)[k] : -1;
  return sprHTML(a, "sv", /^[1-4]$/.test(k) ? Number(k) : c >= 0 ? "c" + c : 1);
}
const sprPcHTML = (x) => sprHTML(x, "pc", (x.base && !tfStages(x)) || !pcOpen ? 1 : (pcOpen.k || 0) < x.im.length ? Math.min((pcOpen.k || 0) + 1, 4) : "c" + (pcOpen.k - x.im.length));

/* ---------- reading a sprite file, and drawing it ---------- */
// what tools/fetch_sprites.py wrote (its comment has the layout), unpacked into numbers
function sprParse(buf) {
  const u8 = new Uint8Array(buf), hl = new DataView(buf).getUint32(0, true), H = JSON.parse(new TextDecoder().decode(u8.subarray(4, 4 + hl)));
  let p = 4 + hl;
  const i16 = (n) => { const o = new Int16Array(n); for (let i = 0; i < n; i++) o[i] = u8[p + i] | u8[p + n + i] << 8; p += n * 2; return o; };
  const sums = (a, n) => { for (let i = 0; i < a.length; i++) if (i % n) a[i] += a[i - 1]; return a; };
  const V = H.parts.reduce((n, x) => n + x.v, 0), nb = H.b, nj = H.j, F = H.f;
  const pos = sums(i16(V * 3), V), uv = sums(i16(V * 2), V), w = u8.subarray(p, p += V * 4), bn = sums(i16(V * 4), V);
  let v0 = 0; const parts = H.parts.map((x) => { const idx = Uint16Array.from(sums(i16(x.i), x.i), (v) => v + v0), r = {lv: x.lv, t: x.t, idx, v0, v: x.v}; v0 += x.v; return r; });
  const par = i16(nb + nj), mx = i16((nb + nj) * 12), bits = i16(nj), rest = i16(nj * 13), M = H.mv, runs = i16(M * (F - 1));
  // the still matrices: a bone on its joint, a joint on the one it hangs from
  const mat = new Float32Array((nb + nj) * 12); for (let i = 0; i < nb + nj; i++) for (let c = 0; c < 12; c++) mat[i * 12 + c] = mx[c * (nb + nj) + i] * H.m[c % 4 === 3 ? 1 : 0];
  const P = new Float32Array(V * 3), T = new Float32Array(V * 2);
  for (let i = 0; i < V; i++) { for (let c = 0; c < 3; c++) P[i * 3 + c] = pos[c * V + i] * H.ps[c]; T[i * 2] = uv[i] * H.us + H.uo[0]; T[i * 2 + 1] = 1 - (uv[V + i] * H.us + H.uo[1]); }
  const step = (c) => H.st[c < 4 ? 0 : c < 7 ? 1 : c < 10 ? 2 : 3], still = new Float32Array(nj * 13), moves = [];
  let m = 0;
  for (let j = 0; j < nj; j++) for (let c = 0; c < 13; c++) {
    const q0 = rest[c * nj + j]; still[j * 13 + c] = q0 * step(c);
    if (!(bits[j] >> c & 1)) continue;
    const a = new Float32Array(F); let q = q0; a[0] = q * step(c);
    for (let f = 1; f < F; f++) { q = q + runs[m * (F - 1) + f - 1] << 16 >> 16; a[f] = q * step(c); }
    moves.push({at: j * 13 + c, c, a}); m++;
  }
  return {H, V, P, T, w, bn, parts, nb, nj, par, mat, bits, still, moves, now: new Float32Array(nj * 13), wm: new Float32Array(nj * 12), bm: new Float32Array(nb * 12), out: new Float32Array(V * 3)};
}
// r = a × b, both three rows of four
function sprMul(r, ro, a, ao, b, bo) {
  for (let i = 0; i < 12; i += 4) {
    const x = a[ao + i], y = a[ao + i + 1], z = a[ao + i + 2];
    for (let c = 0; c < 4; c++) r[ro + i + c] = x * b[bo + c] + y * b[bo + 4 + c] + z * b[bo + 8 + c] + (c === 3 ? a[ao + i + 3] : 0);
  }
}
// where every corner is, t seconds into the movement
function sprPose(D, t) {
  const H = D.H, f = (t % H.len) / H.len * (H.f - 1), a = Math.min(Math.floor(f), H.f - 2), k = f - a, N = D.now, L = new Float32Array(12), Q = new Float32Array(12);
  N.set(D.still);
  // (a part that is swapped for another one, an eye that shuts, goes at once: it doesn't shrink)
  for (const m of D.moves) { const x = m.a[a], y = m.a[a + 1]; N[m.at] = m.c > 9 && Math.abs(y - x) > .3 ? (k < .5 ? x : y) : x + (y - x) * k; }
  for (let j = 0; j < D.nj; j++) {
    const o = j * 13, sx = N[o + 10], sy = N[o + 11], sz = N[o + 12];
    if (D.bits[j] >> 13 & 1) {
      const g = Math.PI / 180, cx = Math.cos(N[o + 4] * g), nx = Math.sin(N[o + 4] * g), cy = Math.cos(N[o + 5] * g), ny = Math.sin(N[o + 5] * g), cz = Math.cos(N[o + 6] * g), nz = Math.sin(N[o + 6] * g);
      L[0] = (cy * cz + ny * nx * nz) * sx; L[1] = (-cy * nz + ny * nx * cz) * sy; L[2] = ny * cx * sz; L[4] = cx * nz * sx; L[5] = cx * cz * sy; L[6] = -nx * sz;
      L[8] = (-ny * cz + cy * nx * nz) * sx; L[9] = (ny * nz + cy * nx * cz) * sy; L[10] = cy * cx * sz;
    } else {
      let x = N[o], y = N[o + 1], z = N[o + 2], w = N[o + 3]; const n = Math.hypot(x, y, z, w) || 1; x /= n; y /= n; z /= n; w /= n;
      L[0] = (1 - 2 * (y * y + z * z)) * sx; L[1] = 2 * (x * y - z * w) * sy; L[2] = 2 * (x * z + y * w) * sz; L[4] = 2 * (x * y + z * w) * sx; L[5] = (1 - 2 * (x * x + z * z)) * sy; L[6] = 2 * (y * z - x * w) * sz;
      L[8] = 2 * (x * z - y * w) * sx; L[9] = 2 * (y * z + x * w) * sy; L[10] = (1 - 2 * (x * x + y * y)) * sz;
    }
    L[3] = N[o + 7]; L[7] = N[o + 8]; L[11] = N[o + 9];
    const up = D.par[D.nb + j];
    if (up < 0) sprMul(D.wm, j * 12, D.mat, (D.nb + j) * 12, L, 0);
    else { sprMul(Q, 0, D.wm, up * 12, D.mat, (D.nb + j) * 12); sprMul(D.wm, j * 12, Q, 0, L, 0); }
  }
  for (let b = 0; b < D.nb; b++) { const j = D.par[b]; if (j < 0) D.bm.set(D.mat.subarray(b * 12, b * 12 + 12), b * 12); else sprMul(D.bm, b * 12, D.wm, j * 12, D.mat, b * 12); }
  const {V, P, w, bn, bm, out} = D;
  for (let i = 0; i < V; i++) {
    const x = P[i * 3], y = P[i * 3 + 1], z = P[i * 3 + 2]; let a0 = 0, a1 = 0, a2 = 0;
    for (let s = 0; s < 4; s++) { const g = w[s * V + i]; if (!g) continue; const o = bn[s * V + i] * 12, q = g / 255;
      a0 += q * (bm[o] * x + bm[o + 1] * y + bm[o + 2] * z + bm[o + 3]); a1 += q * (bm[o + 4] * x + bm[o + 5] * y + bm[o + 6] * z + bm[o + 7]); a2 += q * (bm[o + 8] * x + bm[o + 9] * y + bm[o + 10] * z + bm[o + 11]); }
    out[i * 3] = -a2; out[i * 3 + 1] = a1; out[i * 3 + 2] = -a0; // (the model stands in the plane of z and y, looking left; x is which layer is in front)
  }
  return out;
}
const SPR_VS = "attribute vec3 p;attribute vec2 u;uniform vec4 v;varying vec2 t;void main(){t=u;gl_Position=vec4(p.x*v.x+v.z,p.y*v.y+v.w,-p.z*.1,1.);}";
// two rounds, like the game's own shader: first what's solid, which hides what's behind it, then the soft edges
const SPR_FS = "precision mediump float;varying vec2 t;uniform sampler2D s,a;uniform float e,q;void main(){vec4 c=texture2D(s,t);if(q>.5){c.a=texture2D(a,t).r;c.rgb*=c.a;}if(e<.5?c.a<=.5:(c.a>.5||c.a<.004))discard;gl_FragColor=c;}";
function sprGL(cv) {
  const gl = cv.getContext("webgl", {alpha: true, antialias: true, premultipliedAlpha: true, powerPreference: "low-power"}); if (!gl) return null;
  const sh = (t, src) => { const s = gl.createShader(t); gl.shaderSource(s, src); gl.compileShader(s); return s; };
  const pr = gl.createProgram(); gl.attachShader(pr, sh(gl.VERTEX_SHADER, SPR_VS)); gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, SPR_FS)); gl.linkProgram(pr);
  if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) return null;
  gl.useProgram(pr); const at = (n) => gl.getAttribLocation(pr, n), un = (n) => gl.getUniformLocation(pr, n), bp = gl.createBuffer(), bu = gl.createBuffer(), bi = gl.createBuffer(), uv = un("v"), ue = un("e"), uq = un("q");
  let D = null, tex = [], list = [];
  gl.uniform1i(un("s"), 0); gl.uniform1i(un("a"), 1);
  gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.clearColor(0, 0, 0, 0);
  return {
    gl,
    load(d, pics) {
      D = d; tex.flat().forEach((x) => gl.deleteTexture(x));
      // (a picture that keeps its alpha in a second one comes as the two of them)
      const up = (im, mult) => { gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, mult); const x = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, x); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, im);
        const two = !(im.width & im.width - 1) && !(im.height & im.height - 1); if (two) gl.generateMipmap(gl.TEXTURE_2D);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, two ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); return x; };
      tex = pics.map((l) => l.map((im) => up(im, l.length < 2)));
      gl.bindBuffer(gl.ARRAY_BUFFER, bu); gl.bufferData(gl.ARRAY_BUFFER, D.T, gl.STATIC_DRAW); gl.enableVertexAttribArray(at("u")); gl.vertexAttribPointer(at("u"), 2, gl.FLOAT, false, 0, 0);
    },
    // which of the looks in the file: its parts, one list for each picture they're cut from
    look(lv) {
      const on = D.parts.filter((x) => !x.lv || x.lv.includes(lv)), all = []; list = [];
      tex.forEach((x, t) => { const a = on.filter((q) => q.t === t); if (a.length) { const from = all.length; a.forEach((q) => { for (const i of q.idx) all.push(i); }); list.push([x, from, all.length - from]); } });
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, bi); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(all), gl.STATIC_DRAW);
    },
    draw(t, v) {
      gl.viewport(0, 0, cv.width, cv.height); gl.depthMask(true); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      gl.bindBuffer(gl.ARRAY_BUFFER, bp); gl.bufferData(gl.ARRAY_BUFFER, sprPose(D, t), gl.DYNAMIC_DRAW); gl.enableVertexAttribArray(at("p")); gl.vertexAttribPointer(at("p"), 3, gl.FLOAT, false, 0, 0);
      gl.uniform4f(uv, v[0], v[1], v[2], v[3]);
      for (const e of [0, 1]) { gl.uniform1f(ue, e); gl.depthMask(!e); for (const [x, from, n] of list) { gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, x[1] || null); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, x[0]); gl.uniform1f(uq, x[1] ? 1 : 0); gl.drawElements(gl.TRIANGLES, n, gl.UNSIGNED_SHORT, from * 2); } }
    },
    clear() { gl.depthMask(true); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); },
    free() { const x = gl.getExtension("WEBGL_lose_context"); if (x) x.loseContext(); },
  };
}

/* ---------- the one on show ---------- */
const SPR_PIC = "https://static.atlasacademy.io/JP/Servants/", SPR_TALL = 2.1;  // (most stand about 1.6 high)
const SPR = {cv: null, g: null, D: null, f: "", lv: 0, t: 0, last: 0, raf: 0, seen: false, turned: false, paused: RM.matches, n: 0, state: ""};
const sprBox = () => { const pc = !pcDlg.hidden && pcDlg.querySelector(".spr-stage"); return pcDlg.hidden ? document.querySelector("#dossier .spr-stage") : pc || null; };
const sprSee = typeof IntersectionObserver === "function" ? new IntersectionObserver((l) => { SPR.seen = l[l.length - 1].isIntersecting; if (SPR.seen) { sprLoad(); sprRun(); } }, {rootMargin: "120px"}) : null;
const sprSize = typeof ResizeObserver === "function" ? new ResizeObserver(() => sprDraw()) : null;
function sprSay(t, state) { SPR.state = state || ""; const b = SPR.cv && SPR.cv.parentElement; if (!b) return; b.dataset.state = SPR.state; const p = b.querySelector(".spr-say"); if (p) p.textContent = t || ""; }
function sprLabels(b) {
  const sec = b.closest(".spr-sec"), p = sec.querySelector('[data-action="spr-play"]'); p.textContent = SPR.paused ? "Play" : "Pause";
}
// puts the canvas on the page in front; the sprite itself only changes when it's another one
function sprMount() {
  const b = sprBox(), want = b ? b.closest(".spr-sec").dataset.spr : "";
  if (!b) { if (SPR.cv && SPR.cv.isConnected) SPR.cv.remove(); if (sprSee) sprSee.disconnect(); SPR.seen = false; if (!document.querySelector(".spr-stage")) sprFree(); return; }
  if (!SPR.cv) { SPR.cv = document.createElement("canvas"); SPR.cv.className = "spr-cv"; SPR.cv.setAttribute("aria-hidden", "true"); SPR.cv.addEventListener("webglcontextlost", (e) => { if (e.target !== SPR.cv) return; SPR.g = null; SPR.D = null; SPR.f = ""; SPR.state = ""; }); }
  if (SPR.cv.parentElement !== b) { b.prepend(SPR.cv); if (sprSee) { sprSee.disconnect(); sprSee.observe(b); } else SPR.seen = true; if (sprSize) { sprSize.disconnect(); sprSize.observe(b); } sprSay(SPR.state === "bad" ? "The sprite couldn't be loaded." : "", SPR.state); }
  sprLabels(b);
  const dot = want.lastIndexOf("."), f = want.slice(0, dot), lv = Number(want.slice(dot + 1));
  if (SPR.f !== f || SPR.lv !== lv) {
    const same = SPR.f === f && SPR.D; SPR.f = f; SPR.lv = lv;
    if (same) { SPR.g.look(lv); sprDraw(); } else { SPR.D = null; SPR.n++; SPR.state = ""; if (SPR.g) SPR.g.clear(); sprSay(""); if (SPR.seen) sprLoad(); }
  } else sprDraw();
  sprRun();
}
function sprFree() { if (SPR.g) SPR.g.free(); SPR.n++; SPR.g = SPR.D = SPR.cv = null; SPR.f = ""; SPR.state = ""; cancelAnimationFrame(SPR.raf); SPR.raf = 0; }
async function sprLoad() {
  if (SPR.D || !SPR.f || SPR.state) return;
  const n = ++SPR.n, f = SPR.f; sprSay("Loading the sprite…", "load");
  try {
    if (typeof DecompressionStream !== "function") throw new Error("old browser");
    const r = await fetch((location.protocol === "file:" ? "https://fategrandindex.com/" : "") + "data/sprites/" + f + ".bin"); if (!r.ok) throw new Error("no file");
    const D = sprParse(await new Response(r.body.pipeThrough(new DecompressionStream("gzip"))).arrayBuffer());
    const pics = await Promise.all(D.H.tex.map((l) => Promise.all(l.split("|").map(async (t) => { const im = new Image(); im.crossOrigin = "anonymous"; im.src = SPR_PIC + D.H.id + "/textures/" + t + ".png"; await im.decode(); return im; }))));
    if (n !== SPR.n) return;
    if (!SPR.g) SPR.g = sprGL(SPR.cv); if (!SPR.g) throw new Error("no WebGL");
    SPR.g.load(D, pics); SPR.g.look(SPR.lv); SPR.D = D; SPR.t = 0; sprSay("", "on"); sprDraw(); sprRun();
  } catch (e) { if (n === SPR.n) sprSay("The sprite couldn't be loaded.", "bad"); }
}
function sprDraw() {
  const {cv, D, g} = SPR; if (!D || !g || !cv.isConnected) return;
  const w = cv.clientWidth, h = cv.clientHeight, k = Math.min(2, window.devicePixelRatio || 1); if (!w || !h) return;
  if (cv.width !== Math.round(w * k) || cv.height !== Math.round(h * k)) { cv.width = Math.round(w * k); cv.height = Math.round(h * k); }
  // everyone at the same scale, so a child is small and a giant isn't; only who doesn't fit gets smaller
  const [l, b, r, t] = D.H.box[SPR.lv] || Object.values(D.H.box)[0], low = Math.min(0, b), px = Math.min(h / SPR_TALL, h * .94 / (t - low), w * .96 / (r - l)), side = SPR.turned ? -1 : 1;
  g.draw(SPR.t, [side * 2 * px / w, 2 * px / h, -side * (l + r) * px / w, -1 + 2 * (h * .035 - low * px) / h]);
  cv.parentElement.style.setProperty("--spr-w", Math.round(Math.min(r - l, 1.5) * px) + "px"); cv.parentElement.style.setProperty("--spr-x", Math.round(-side * (l + r) / 2 * px) + "px"); cv.parentElement.style.setProperty("--spr-y", Math.round(h * .035 - low * px) + "px");
}
const sprMoves = () => !!(SPR.D && SPR.seen && !SPR.paused && !document.hidden && !resting && !idleRest && SPR.cv && SPR.cv.isConnected);
function sprRun() { if (!SPR.raf && sprMoves()) { SPR.last = 0; SPR.raf = requestAnimationFrame(sprTick); } }
function sprTick(now) {
  SPR.raf = 0; if (!sprMoves()) return;
  if (!SPR.last) SPR.last = now;
  // (a little early counts, or a 60 Hz screen would skip every other step)
  if (now - SPR.last >= ambMs() - 2) { SPR.t += Math.min(now - SPR.last, 200) / 1000; SPR.last = now; sprDraw(); }
  SPR.raf = requestAnimationFrame(sprTick);
}
const setIdleRest90 = setIdleRest;
setIdleRest = function () { const r = setIdleRest90.apply(this, arguments); sprRun(); return r; };
const setResting90 = setResting;
setResting = function () { const r = setResting90.apply(this, arguments); sprRun(); return r; };
document.addEventListener("visibilitychange", sprRun);
document.addEventListener("click", (e) => {
  const b = e.target.closest && e.target.closest('[data-action^="spr-"]'); if (!b) return;
  const act = b.dataset.action;
  if (act === "spr-turn") { SPR.turned = !SPR.turned; sprDraw(); return; }
  if (act === "spr-play") { SPR.paused = !SPR.paused; sprLabels(b.closest(".spr-sec").querySelector(".spr-stage")); sprRun(); return; }
  if (act !== "spr-look") return;
  const w = b.dataset.where, i = Number(b.dataset.i); sprAsk[w] = {id: b.dataset.id, at: b.dataset.at, i};
  const sel = `.spr-looks [data-i="${i}"]`;
  if (w === "pc") tfKeep(pcDlg, sel, pcRenderDetail); else tfKeep(document.getElementById("dossier"), sel, () => renderDossier(true));
});
const renderDossier90 = renderDossier;
renderDossier = function () { const r = renderDossier90.apply(this, arguments); sprMount(); return r; };
const pcRenderDetail90 = pcRenderDetail;
pcRenderDetail = function () { const r = pcRenderDetail90.apply(this, arguments); sprMount(); return r; };
const pcShow90 = pcShow;
pcShow = function () { const r = pcShow90.apply(this, arguments); sprMount(); return r; };
const pcClose90 = pcClose;
// (closing lets go of its pictures; your servant's page, if one is behind it, loads its own when it's in view)
pcClose = function () { const was = !pcDlg.hidden, r = pcClose90.apply(this, arguments); if (was && SPR.cv) { if (SPR.cv.isConnected) SPR.cv.remove(); sprFree(); } sprMount(); return r; };
window.__fgiSprites = {get s() { return SPR; }, draw: sprDraw};
