/* ================= 0.94.0: profile pictures =================
   Noyr (30 Dec 2026): "Add a customization feature where we can select profile pictures". In the account window, your
   picture (or the line under your friend code) opens this view of it (ACCT.view "face"): every servant's face, the ones on
   your list first; picking one shows their stages and costumes, and "Use this picture" saves it to the account.

   The account keeps only the number in the face's file name (users.face, server/friends.js), and avHTML (41-account.js)
   draws it wherever a Master is shown: the menu, the account window, Friends, the Packs' board. No picture: the letter. */
const FP = {pick: "", q: "", cls: "", mine: true};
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
  const q = nick(FP.q), base = FP.mine ? fpMine() : ATLAS_S;
  return base.filter((a) => a.id && (!FP.cls || a.c === FP.cls) && (!q || nick(a.n).includes(q) || String(a.no) === q));
}
function fpGridHTML() {
  const list = fpList(), cur = fpServant(FP.pick);
  if (!list.length) return `<p class="muted">No servant matches${FP.mine ? ` on your list. <button type="button" class="linkish" data-action="fp-who" data-v="all">Look through everyone</button>` : "."}</p>`;
  return `<ul class="fp-grid">${list.map((a) => `<li><button type="button" class="fp-b" data-action="fp-sv" data-no="${a.no}" aria-pressed="${!!cur && cur.no === a.no}" aria-label="${esc(a.n)}, ${esc(a.c)}" title="${esc(a.n)}"><img src="${faceUrl(a.id + "0")}" alt="" loading="lazy" decoding="async"></button></li>`).join("")}</ul>`;
}
function fpTopHTML() {
  const u = API.user, a = fpServant(FP.pick), faces = a ? fpFaces(a) : [], now = faces.find((x) => x[0] === FP.pick), same = FP.pick === (u.face || "");
  return `<div class="fp-now">${avHTML({name: u.name, face: FP.pick}, "huge")}<div><b>${a ? esc(a.n) : FP.pick ? "Your picture" : "Your name's first letter"}</b><small>${now ? esc(now[1]) : FP.pick ? "" : "Pick a servant below."}</small></div></div>
    ${a ? `<div class="fp-vars" role="group" aria-label="${esc(a.n)}'s stages and costumes">${faces.map(([k, t]) => `<button type="button" class="fp-b" data-action="fp-face" data-f="${k}" aria-pressed="${k === FP.pick}" aria-label="${esc(t)}" title="${esc(t)}"><img src="${faceUrl(k)}" alt="" decoding="async"></button>`).join("")}</div>` : ""}
    <div class="acct-acts"><button type="button" class="btn primary sm" data-action="fp-save"${same || ACCT.busy ? " disabled" : ""}>${ACCT.busy ? "Saving…" : FP.pick || same ? "Use this picture" : "Use the letter"}</button>${FP.pick ? `<button type="button" class="btn ghost sm" data-action="fp-none">No picture</button>` : ""}<button type="button" class="linkish" data-action="fp-back">Back</button></div>`;
}
function fpHTML() {
  const seg = (v, t) => `<button type="button" data-action="fp-who" data-v="${v}" aria-pressed="${FP.mine === (v === "mine")}">${t}</button>`;
  const cl = Array.from(new Set(ATLAS_S.map((a) => a.c)));
  return `<div class="fp-top">${fpTopHTML()}</div>${ACCT.err ? `<p class="acct-err" role="alert">${esc(ACCT.err)}</p>` : ""}
    <div class="fp-tools"><div class="seg" role="group" aria-label="Which servants">${seg("mine", "On your list")}${seg("all", "Everyone")}</div>
      <input type="search" id="fp-q" class="field-input" placeholder="Search a servant" aria-label="Search a servant" autocomplete="off" value="${esc(FP.q)}">
      <select class="field-input" data-fp-cls aria-label="Class"><option value="">Every class</option>${cl.map((c) => `<option${c === FP.cls ? " selected" : ""}>${esc(c)}</option>`).join("")}</select></div>
    <div class="fp-list">${fpGridHTML()}</div>`;
}
const acctBody88 = acctBody;
acctBody = function () { return ACCT.view === "face" && API.user ? fpHTML() : acctBody88.apply(this, arguments); };

function fpOpen() {
  Object.assign(FP, {pick: API.user.face || "", q: "", cls: "", mine: fpMine().length > 0});
  ACCT.view = "face"; ACCT.err = ""; acctRender(true);
  // on a touch screen the search box would bring the keyboard up over the pictures
  if (matchMedia("(pointer: coarse)").matches) { const x = ACCT.root.querySelector(".cep-x"); if (x) x.focus({preventScroll: true}); }
}
function fpBack() {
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
    FP.mine = b.dataset.v === "mine"; fpRelist();
    ACCT.root.querySelectorAll('.fp-tools [data-action="fp-who"]').forEach((x) => x.setAttribute("aria-pressed", String((x.dataset.v === "mine") === FP.mine)));
    return;
  }
  if (a === "fp-save") {
    ACCT.busy = true; ACCT.err = ""; fpPicked(FP.pick);
    try {
      const j = await api("POST", "account", {face: FP.pick});
      ACCT.busy = false; API.user = j.user;
      const st = syncState(); if (st.user) { st.user.face = j.user.face; syncSave(st); }
      if (ACCT.view === "face") fpBack();
      acctPaint(); toast(j.user.face ? "That's your profile picture now." : "Your profile picture is gone; your name's first letter is back.");
    } catch (er) { if (API.user) acctErr(er); else ACCT.busy = false; }
  }
});
let fpT = 0;
ACCT.root.addEventListener("input", (e) => { if (e.target.id !== "fp-q") return; FP.q = e.target.value; clearTimeout(fpT); fpT = setTimeout(fpRelist, 120); });
ACCT.root.addEventListener("change", (e) => { if (!e.target.matches("[data-fp-cls]")) return; FP.cls = e.target.value; fpRelist(); });
// a stage or costume the game has no face for isn't offered
ACCT.root.addEventListener("error", (e) => { const b = e.target.tagName === "IMG" && e.target.closest(".fp-b"); if (b && navigator.onLine) b.hidden = true; }, true);
