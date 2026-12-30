/* ================= 0.94.0: profile pictures =================
   Noyr (30 Dec 2026): "Add a customization feature where we can select profile pictures". In the account window, your
   picture (or the line under your friend code) opens this view of it (ACCT.view "face"): every servant's face, the ones on
   your list first; picking one shows their stages and costumes, and "Use this picture" saves it to the account.

   0.95.0 (Noyr: "custom pfps too"): the third tab, Your own: a picture from the computer or phone (also dropped or pasted),
   or one that's on a servant on your list, Workshop servants first. It's framed in the circle (FPC) and goes up as a small
   square (PUT account/face, server/sync.js putFace); the original stays where it was.

   For one of the game's, the account keeps only the number in the face's file name (users.face, server/friends.js), and avHTML (41-account.js)
   draws it wherever a Master is shown: the menu, the account window, Friends, the Packs' board. No picture: the letter. */
const FP = {pick: "", q: "", cls: "", tab: "mine"}; // tab: mine (on your list) | all | own
// a servant's faces: [number, what it is]
function fpFaces(a) {
  const out = [1, 2, 3, 4].map((n) => [String(a.id) + (n - 1), "Stage " + n]);
  (a.cs || []).forEach((p, i) => { const id = cosIdOf(p); if (id) out.push([id + "0", (a.csn || [])[i] || "Costume " + (i + 1)]); });
  return out;
}
let fpIndex = null; // face number -> its servant
function fpServant(f) {
  if (!fpIndex) { fpIndex = new Map(); ATLAS_S.forEach((a) => fpFaces(a).forEach(([k]) => { if (!fpIndex.has(k)) fpIndex.set(k, a); })); }
  return fpIndex.get(f) || null;
}
// the servants on your own list, in its order (not a friend's you're looking at, and not Guests)
function fpMine() {
  const nos = new Set(); store.servants.forEach((s) => { const a = s.wish ? null : atlasOf(s); if (a && a.id) nos.add(a.no); });
  return Array.from(nos).map((no) => ATLAS_BY_NO.get(no)).filter(Boolean);
}
function fpList() {
  const q = nick(FP.q), base = FP.tab === "mine" ? fpMine() : ATLAS_S;
  return base.filter((a) => a.id && (!FP.cls || a.c === FP.cls) && (!q || nick(a.n).includes(q) || String(a.no) === q));
}
function fpGridHTML() {
  if (FP.tab === "own") return fpOwnHTML();
  const list = fpList(), cur = fpServant(FP.pick);
  if (!list.length) return `<p class="muted">No servant matches${FP.tab === "mine" ? ` on your list. <button type="button" class="linkish" data-action="fp-who" data-v="all">Look through everyone</button>` : "."}</p>`;
  return `<ul class="fp-grid">${list.map((a) => `<li><button type="button" class="fp-b" data-action="fp-sv" data-no="${a.no}" aria-pressed="${!!cur && cur.no === a.no}" aria-label="${esc(a.n)}, ${esc(a.c)}" title="${esc(a.n)}"><img src="${faceUrl(a.id + "0")}" alt="" loading="lazy" decoding="async"></button></li>`).join("")}</ul>`;
}
function fpTopHTML() {
  const u = API.user, a = fpServant(FP.pick), faces = a ? fpFaces(a) : [], now = faces.find((x) => x[0] === FP.pick), same = FP.pick === (u.face || "");
  return `<div class="fp-now">${avHTML({id: u.id, name: u.name, face: FP.pick}, "huge")}<div><b>${a ? esc(a.n) : FP.pick ? "A picture of your own" : "Your name's first letter"}</b><small>${now ? esc(now[1]) : FP.pick ? "" : "Pick a picture below."}</small></div></div>
    ${a ? `<div class="fp-vars" role="group" aria-label="${esc(a.n)}'s stages and costumes">${faces.map(([k, t]) => `<button type="button" class="fp-b" data-action="fp-face" data-f="${k}" aria-pressed="${k === FP.pick}" aria-label="${esc(t)}" title="${esc(t)}"><img src="${faceUrl(k)}" alt="" decoding="async"></button>`).join("")}</div>` : ""}
    <div class="acct-acts"><button type="button" class="btn primary sm" data-action="fp-save"${same || ACCT.busy ? " disabled" : ""}>${ACCT.busy ? "Saving…" : FP.pick || same ? "Use this picture" : "Use the letter"}</button>${FP.pick ? `<button type="button" class="btn ghost sm" data-action="fp-none">No picture</button>` : ""}<button type="button" class="linkish" data-action="fp-back">Back</button></div>`;
}
function fpHTML() {
  if (FPC.img) return fpcHTML();
  const seg = (v, t) => `<button type="button" data-action="fp-who" data-v="${v}" aria-pressed="${FP.tab === v}">${t}</button>`;
  const cl = Array.from(new Set(ATLAS_S.map((a) => a.c)));
  return `<div class="fp-top">${fpTopHTML()}</div>${ACCT.err ? `<p class="acct-err" role="alert">${esc(ACCT.err)}</p>` : ""}
    <div class="fp-tools"><div class="seg" role="group" aria-label="Which pictures">${seg("mine", "On your list")}${seg("all", "Everyone")}${seg("own", "Your own")}</div>
      <span class="fp-find"${FP.tab === "own" ? " hidden" : ""}><input type="search" id="fp-q" class="field-input" placeholder="Search a servant" aria-label="Search a servant" autocomplete="off" value="${esc(FP.q)}">
      <select class="field-input" data-fp-cls aria-label="Class"><option value="">Every class</option>${cl.map((c) => `<option${c === FP.cls ? " selected" : ""}>${esc(c)}</option>`).join("")}</select></span></div>
    <div class="fp-list">${fpGridHTML()}</div>`;
}
const acctBody88 = acctBody;
acctBody = function () { return ACCT.view === "face" && API.user ? fpHTML() : acctBody88.apply(this, arguments); };

function fpOpen() {
  Object.assign(FP, {pick: API.user.face || "", q: "", cls: "", tab: /^img_/.test(API.user.face || "") ? "own" : fpMine().length ? "mine" : "all"});
  fpcDrop();
  ACCT.view = "face"; ACCT.err = ""; acctRender(true);
  // on a touch screen the search box would bring the keyboard up over the pictures
  if (matchMedia("(pointer: coarse)").matches) { const x = ACCT.root.querySelector(".cep-x"); if (x) x.focus({preventScroll: true}); }
}
function fpBack() {
  fpcDrop();
  ACCT.view = "home"; ACCT.err = ""; acctRender(true);
  const b = ACCT.root.querySelector(".acct-pic"); if (b) b.focus({preventScroll: true});
}
// only what changed is drawn again, so the pictures below stay as they are
function fpPicked(f, focus) {
  FP.pick = f;
  const top = ACCT.root.querySelector(".fp-top"), a = fpServant(f); if (!top) return;
  top.innerHTML = fpTopHTML();
  ACCT.root.querySelectorAll(".fp-list .fp-b").forEach((b) => b.setAttribute("aria-pressed", String(!!a && Number(b.dataset.no) === a.no)));
  const el = focus && top.querySelector(focus); if (el) el.focus({preventScroll: true});
}
const fpRelist = () => { const el = ACCT.root.querySelector(".fp-list"); if (el) el.innerHTML = fpGridHTML(); };
ACCT.root.addEventListener("click", async (e) => {
  const b = e.target.closest("[data-action]"); if (!b || !API.user) return;
  const a = b.dataset.action;
  if (a === "acct-face") { fpOpen(); return; }
  if (ACCT.view !== "face" || ACCT.busy) return;
  if (a === "fp-back") { fpBack(); return; }
  if (a === "fp-sv") { const sv = ATLAS_BY_NO.get(Number(b.dataset.no)); if (sv && fpServant(FP.pick) !== sv) fpPicked(sv.id + "0"); return; }
  if (a === "fp-face") { fpPicked(b.dataset.f, `[data-f="${b.dataset.f}"]`); return; }
  if (a === "fp-none") { fpPicked("", '[data-action="fp-save"]'); return; }
  if (a === "fp-who") {
    FP.tab = b.dataset.v; fpRelist(); ACCT.err = "";
    ACCT.root.querySelector(".fp-find").hidden = FP.tab === "own";
    ACCT.root.querySelectorAll('.fp-tools [data-action="fp-who"]').forEach((x) => x.setAttribute("aria-pressed", String(x.dataset.v === FP.tab)));
    return;
  }
  if (a === "fp-pic") { const x = fpPics()[Number(b.dataset.i)]; if (x) fpcOpen(x.src); return; }
  if (a === "fpc-no") { fpcDrop(); acctRender(); return; }
  if (a === "fpc-save") { const blob = await fpcBlob(); if (blob) fpSend(() => api("PUT", "account/face", blob)); else acctErr({message: "This picture can't be used. Try another one."}); return; }
  if (a === "fp-save") fpSend(() => api("POST", "account", {face: FP.pick}));
});
async function fpSend(ask) {
  ACCT.busy = true; ACCT.err = ""; acctRender();
  try {
    const j = await ask();
    ACCT.busy = false; API.user = j.user;
    const st = syncState(); if (st.user) { st.user.face = j.user.face; syncSave(st); }
    if (ACCT.view === "face") fpBack();
    acctPaint(); toast(j.user.face ? "That's your profile picture now." : "Your profile picture is gone; your name's first letter is back.");
  } catch (er) { if (API.user) acctErr(er); else ACCT.busy = false; }
}

/* ---------- a picture of your own ---------- */
// the pictures on your servants: every one of a Workshop servant's, and the ones you uploaded for the others
function fpPics() {
  const out = [], seen = new Set(), list = store.servants;
  list.filter((s) => s.custom).concat(list.filter((s) => !s.custom)).forEach((s) => Object.values(s.art || {}).forEach((v) => {
    if (typeof v !== "string" || seen.has(v) || !S.urlCache[v] || (!s.custom && !/^img_/.test(v))) return;
    seen.add(v); out.push({src: S.urlCache[v], name: s.name});
  }));
  return out;
}
function fpOwnHTML() {
  const pics = fpPics();
  return `<div class="fp-up"><label class="btn primary sm">Choose a picture<input type="file" data-fp-file accept="image/png,image/jpeg,image/webp,image/gif,image/avif"></label><p class="acct-note">Or drop or paste one here. Only your friends see it, and anyone you gave your roster's link.</p></div>
    ${pics.length ? `<h4 class="fp-h">From your servants</h4><ul class="fp-grid">${pics.map((x, i) => `<li><button type="button" class="fp-b is-art" data-action="fp-pic" data-i="${i}" aria-label="${esc(x.name)}, picture ${i + 1}" title="${esc(x.name)}"><img src="${esc(x.src)}" alt="" loading="lazy" decoding="async"></button></li>`).join("")}</ul>` : ""}`;
}
// framing: z is how far it's zoomed in (1: the short side fills the circle), x and y the middle of the circle in the picture
const FPC = {img: null, url: "", z: 1, x: 0, y: 0}, FPC_OUT = 256, FPC_MAX = 6;
function fpcDrop() { if (FPC.url) URL.revokeObjectURL(FPC.url); FPC.img = null; FPC.url = ""; }
async function fpcOpen(from) {
  const own = from instanceof Blob, url = own ? URL.createObjectURL(from) : from, im = new Image();
  if (/^https?:/.test(url)) im.crossOrigin = "anonymous";
  const ok = await new Promise((res) => { im.onload = () => res(im.naturalWidth > 0); im.onerror = () => res(false); im.src = url; });
  if (ACCT.view !== "face" || ACCT.root.hidden || !ok) {
    if (own) URL.revokeObjectURL(url);
    if (!ok && ACCT.view === "face") acctErr({message: "That picture can't be opened. Use a PNG, JPG, WebP or GIF."});
    return;
  }
  fpcDrop();
  // a tall picture (a servant's art, say) starts zoomed in a little on its upper part, where the face usually is
  const w = im.naturalWidth, h = im.naturalHeight, tall = h > w * 1.2;
  Object.assign(FPC, {img: im, url: own ? url : "", z: tall ? 1.8 : 1, x: w / 2, y: tall ? h * 0.22 : h / 2});
  ACCT.err = ""; acctRender();
  const c = ACCT.root.querySelector(".fpc-c"); if (c) c.focus({preventScroll: true});
}
function fpcHTML() {
  return `<div class="fpc"><canvas class="fpc-c" width="560" height="560" tabindex="0" role="img" aria-label="Your picture in the circle. Drag it, or use the arrow keys, to move it."></canvas>
    <label class="fpc-z"><span>Zoom</span><input type="range" data-fpc-z min="1" max="${FPC_MAX}" step="0.01" value="${FPC.z}"></label>
    <p class="acct-note">Drag the picture to move it.</p>${ACCT.err ? `<p class="acct-err" role="alert">${esc(ACCT.err)}</p>` : ""}
    <div class="acct-acts"><button type="button" class="btn primary sm" data-action="fpc-save"${ACCT.busy ? " disabled" : ""}>${ACCT.busy ? "Saving…" : "Use this picture"}</button><button type="button" class="btn ghost sm" data-action="fpc-no"${ACCT.busy ? " disabled" : ""}>Pick another</button></div></div>`;
}
const fpcSide = () => Math.min(FPC.img.naturalWidth, FPC.img.naturalHeight) / FPC.z; // how much of the picture the circle holds
function fpcDraw(cv) {
  const im = FPC.img, r = fpcSide() / 2, w = im.naturalWidth, h = im.naturalHeight, g = cv.getContext("2d");
  FPC.x = clamp(FPC.x, r, w - r); FPC.y = clamp(FPC.y, r, h - r);
  g.clearRect(0, 0, cv.width, cv.height); g.imageSmoothingQuality = "high";
  g.drawImage(im, FPC.x - r, FPC.y - r, r * 2, r * 2, 0, 0, cv.width, cv.height);
}
function fpcPaint() { const c = ACCT.root.querySelector(".fpc-c"); if (c && FPC.img) fpcDraw(c); }
function fpcZoom(z) { FPC.z = clamp(z, 1, FPC_MAX); const i = ACCT.root.querySelector("[data-fpc-z]"); if (i) i.value = FPC.z; fpcPaint(); }
function fpcMove(dx, dy) { FPC.x += dx; FPC.y += dy; fpcPaint(); }
async function fpcBlob() {
  if (!FPC.img) return null;
  const cv = document.createElement("canvas"); cv.width = cv.height = FPC_OUT;
  // (WebP where the browser can make it; Safari makes a PNG of it instead)
  try { fpcDraw(cv); return await new Promise((res) => cv.toBlob((b) => res(b && b.size ? b : null), "image/webp", 0.9)); } catch (e) { return null; }
}
const acctRender88 = acctRender;
acctRender = function () { const r = acctRender88.apply(this, arguments); if (ACCT.view === "face") fpcPaint(); return r; };
const acctClose88 = acctClose;
acctClose = function () { const r = acctClose88.apply(this, arguments); if (ACCT.root.hidden) fpcDrop(); return r; };

// dragging with one finger or the mouse, two fingers to zoom
const fpcPt = new Map();
const fpcGap = () => { const [a, b] = Array.from(fpcPt.values()); return b ? Math.hypot(a.x - b.x, a.y - b.y) : 0; };
ACCT.root.addEventListener("pointerdown", (e) => {
  if (!e.target.matches(".fpc-c") || ACCT.busy) return;
  if (e.isPrimary) fpcPt.clear();
  e.target.setPointerCapture(e.pointerId); fpcPt.set(e.pointerId, {x: e.clientX, y: e.clientY});
});
ACCT.root.addEventListener("pointermove", (e) => {
  const p = fpcPt.get(e.pointerId); if (!p || !FPC.img || !e.target.matches(".fpc-c")) return;
  const gap = fpcGap(), k = fpcSide() / e.target.getBoundingClientRect().width / fpcPt.size, dx = p.x - e.clientX, dy = p.y - e.clientY;
  fpcPt.set(e.pointerId, {x: e.clientX, y: e.clientY});
  if (gap) fpcZoom(FPC.z * fpcGap() / gap);
  fpcMove(dx * k, dy * k);
});
["pointerup", "pointercancel"].forEach((t) => ACCT.root.addEventListener(t, (e) => fpcPt.delete(e.pointerId)));
ACCT.root.addEventListener("wheel", (e) => { if (!e.target.matches(".fpc-c") || ACCT.busy) return; e.preventDefault(); fpcZoom(FPC.z * Math.exp(-e.deltaY / 500)); }, {passive: false});
ACCT.root.addEventListener("keydown", (e) => {
  if (!e.target.matches(".fpc-c") || ACCT.busy) return;
  const s = fpcSide() / 20, d = {ArrowLeft: [-s, 0], ArrowRight: [s, 0], ArrowUp: [0, -s], ArrowDown: [0, s]}[e.key];
  if (d) fpcMove(d[0], d[1]); else if (e.key === "+" || e.key === "=") fpcZoom(FPC.z * 1.1); else if (e.key === "-") fpcZoom(FPC.z / 1.1); else return;
  e.preventDefault();
});
// a file dropped on the window, or pasted
const fpFile = (dt) => ACCT.view === "face" && !ACCT.root.hidden && !ACCT.busy && API.user ? Array.from((dt && dt.files) || []).find((f) => /^image\//.test(f.type)) : null;
ACCT.root.addEventListener("dragover", (e) => { if (ACCT.view === "face") e.preventDefault(); });
ACCT.root.addEventListener("drop", (e) => { if (ACCT.view !== "face") return; e.preventDefault(); const f = fpFile(e.dataTransfer); if (f) fpcOpen(f); });
document.addEventListener("paste", (e) => { const f = fpFile(e.clipboardData); if (f) { e.preventDefault(); e.stopPropagation(); fpcOpen(f); } }, true);

let fpT = 0;
ACCT.root.addEventListener("input", (e) => { if (e.target.matches("[data-fpc-z]")) { fpcZoom(Number(e.target.value)); return; } if (e.target.id !== "fp-q") return; FP.q = e.target.value; clearTimeout(fpT); fpT = setTimeout(fpRelist, 120); });
ACCT.root.addEventListener("change", (e) => { if (e.target.matches("[data-fp-file]")) { const f = e.target.files[0]; if (f) fpcOpen(f); return; } if (!e.target.matches("[data-fp-cls]")) return; FP.cls = e.target.value; fpRelist(); });
// a stage or costume the game has no face for isn't offered
ACCT.root.addEventListener("error", (e) => { const b = e.target.tagName === "IMG" && e.target.closest(".fp-b"); if (b && navigator.onLine) b.hidden = true; }, true);
