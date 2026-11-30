/* ================= 0.62.0: the two regions, NA and JP =================
   Noyr (25 Nov 2026): Fate/Grand Index goes from NA only to every region, "with a switch between your NA and JP
   Chaldea", and the JP Chaldea starts empty. src/boot.js opens the region this browser picked (RG); this is the
   switch, in the menu (beside the logo) and in Settings, and what the page says about it.
   - Switching keeps the page you're on and reloads into the other Chaldea. Nothing is copied or changed: the NA
     Chaldea's servants stay exactly as they are, under the keys they always had.
   - The JP Chaldea has JP's data: every servant, Craft Essence, Command Code and Mystic Code JP has, in English where
     Atlas Academy has it. Since 0.63.0 it syncs to the account in collections of its own (42-sync.js), and Home shows
     JP's events, campaigns and banners (24-live-na.js, 33-home-board.js). Coming to NA isn't in it: JP has them all.
   - Start fresh in the JP Chaldea empties only the JP Chaldea. */
const RG_WORD = {na: "NA", jp: "JP"};
const rgRaw = (k) => { try { return RG.raw ? RG.raw.get(k) : localStorage.getItem(k); } catch (e) { return null; } };
// how many servants (not Guests) each Chaldea has, read straight from this browser whichever one is open
function rgCount(r) {
  if (r === RG.id) return S.servants.filter((s) => !s.wish).length;
  try { const d = JSON.parse(rgRaw(r === "jp" ? RG.jp : RG.na) || "null"); return d && Array.isArray(d.servants) ? d.servants.filter((s) => s && !s.wish).length : 0; } catch (e) { return 0; }
}
const rgOpened = (r) => r === "na" || r === RG.id || rgRaw(RG.jp) != null;
function rgWhat(r) {
  const n = rgCount(r);
  return "Your " + RG_WORD[r] + " Chaldea: " + (n ? plural(n, "servant") : r === "jp" && !rgOpened("jp") ? "not opened yet" : "no servants yet");
}

/* ---------- the switch ---------- */
const RG_PILL = () => `<div class="rg-pill" role="group" aria-label="Game region">${["na", "jp"].map((r) => `<button type="button" data-action="rg-set" data-v="${r}" aria-pressed="${r === RG.id}" title="${esc(rgWhat(r))}">${RG_WORD[r]}</button>`).join("")}</div>`;
function rgPlace() {
  // the new look: under the logo in the sidebar, beside it in the bar across the top; Classic: in the header's buttons
  const at = document.querySelector("#side .side-top") || document.querySelector(".masthead .mast-actions");
  let p = document.querySelector(".rg-pill");
  if (!at) return;
  if (!p) { at.insertAdjacentHTML(at.classList.contains("mast-actions") ? "afterbegin" : "beforeend", RG_PILL()); p = document.querySelector(".rg-pill"); }
  else if (p.parentNode !== at) { if (at.classList.contains("mast-actions")) at.insertBefore(p, at.firstChild); else at.appendChild(p); }
  rgSync();
}
function rgSync() {
  document.querySelectorAll('[data-action="rg-set"]').forEach((b) => { b.setAttribute("aria-pressed", String(b.dataset.v === RG.id)); b.title = rgWhat(b.dataset.v); });
  const w = document.querySelector("#view-settings .rg-counts");
  if (w) w.textContent = rgWhat("na") + " · " + rgWhat("jp") + ".";
  // (a phone's bar says which Chaldea is open, since the switch is in the menu)
  const tb = document.querySelector(".masthead .top-bar");
  if (tb) {
    let b = tb.querySelector(".rg-badge");
    if (!b) { tb.insertAdjacentHTML("beforeend", `<span class="rg-badge" aria-hidden="true"></span>`); b = tb.querySelector(".rg-badge"); }
    b.textContent = RGN;
  }
}
function rgSwitch(to) {
  if (to !== "na" && to !== "jp") return;
  if (to === RG.id && !RG.error) return;
  try { if (to === "jp") localStorage.setItem(RG.key, "jp"); else localStorage.removeItem(RG.key); } catch (e) { toast("This browser can't keep the region: its storage is off."); return; }
  const o = document.createElement("div");
  o.className = "rg-going"; o.setAttribute("role", "status");
  o.innerHTML = `<div><b>${RG_WORD[to]}</b><span>Opening your ${RG_WORD[to]} Chaldea…</span></div>`;
  document.body.appendChild(o);
  requestAnimationFrame(() => o.classList.add("on"));
  setTimeout(() => location.reload(), REDUCED() ? 0 : 260);
}
const REDUCED = () => !!(window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches);

/* ---------- Settings: a card of its own, first ---------- */
(() => {
  const grid = document.querySelector("#view-settings .set-grid"); if (!grid) return;
  grid.insertAdjacentHTML("afterbegin", `<section class="set-card set-region" aria-labelledby="set-h-region"><h3 id="set-h-region">Region</h3>
    <div class="set-row set-rg"><div class="set-l"><b>Game region</b><small>Each region has its own Chaldea, and each syncs on its own when you're signed in. NA is the one you've always had. JP starts empty and has everything JP has, in English where Atlas Academy has it. Switching never changes either one.</small><small class="rg-counts"></small></div>
      <div class="set-c" data-set="region"><div class="seg set-seg" role="group" aria-label="Game region"><button type="button" data-action="rg-set" data-v="na">NA</button><button type="button" data-action="rg-set" data-v="jp">JP</button></div></div></div></section>`);
})();

document.addEventListener("click", (e) => {
  const b = e.target.closest && e.target.closest('[data-action="rg-set"], [data-action="rg-retry"], [data-action="rg-hello-x"]');
  if (!b) return;
  if (b.dataset.action === "rg-retry") { rgSwitch("jp"); return; }
  if (b.dataset.action === "rg-hello-x") { try { localStorage.setItem(RG_HELLO, "1"); } catch (err) {} const c = b.closest(".rg-hello"); if (c) c.remove(); return; }
  rgSwitch(b.dataset.v);
});

/* ---------- Home: the JP Chaldea says what it is, the first times; a JP that couldn't open says why ---------- */
const RG_HELLO = "spirit-origin-list:v1:rghello"; // (in the JP Chaldea, its own key: spirit-origin-list:v1:jp:rghello)
function rgHelloHTML() {
  if (RG.error) {
    const why = RG.error === "offline" ? "you seem to be offline, and this browser hasn't kept JP's data yet" : RG.error === "nodata" ? "this copy of the page doesn't have JP's data" : "JP's data didn't load";
    return `<section class="rg-hello rg-err" role="status"><b>This is your NA Chaldea</b><p>You picked JP, but ${esc(why)}. Your JP Chaldea is safe; it opens once JP's data is here.</p>
      <div class="rg-hello-act">${RG.error === "nodata" ? "" : `<button type="button" class="btn sm" data-action="rg-retry">Try JP again</button>`}<button type="button" class="btn ghost sm" data-action="rg-set" data-v="na">Stay on NA</button></div></section>`;
  }
  if (RG.id !== "jp" || rgRaw(RG.jp + ":rghello")) return "";
  const n = Array.isArray(ATLAS_S) ? ATLAS_S.length : 0;
  return `<section class="rg-hello" aria-label="Your JP Chaldea"><button type="button" class="rg-hello-x" data-action="rg-hello-x" aria-label="Hide this">×</button>
    <b>Your JP Chaldea</b><p>It starts empty: add servants from <button type="button" class="linkish" data-action="tab" data-tab="past">Past Chaldea</button>, which has all ${n} of JP's servants, or with <b>Add a servant</b>. Your NA Chaldea is untouched; the <b>NA</b> switch by the logo takes you back.</p>
    <p class="rg-hello-small">Signed in, it syncs to your account beside your NA Chaldea, and Home shows JP's events and summoning campaigns with live updates on. A few of JP's newest names are still in Japanese until Atlas Academy translates them.</p></section>`;
}
function rgHelloPaint() {
  const home = document.getElementById("view-home") || document.querySelector('[data-view="home"]');
  const html = rgHelloHTML();
  let c = document.querySelector(".rg-hello");
  if (!html) { if (c) c.remove(); return; }
  if (!home) return;
  if (!c) { home.insertAdjacentHTML("afterbegin", html); return; }
  if (c.outerHTML !== html) c.outerHTML = html;
}

/* ---------- Start fresh in the JP Chaldea: only the JP Chaldea ---------- */
const startFresh62 = startFresh;
startFresh = async function (prefs) {
  if (RG.id !== "jp" || !RG.raw) return startFresh62.apply(this, arguments);
  // (0.63.0: signed in, the account's JP Chaldea is emptied first, or the next sync would bring it all back)
  if (typeof syncEmpty === "function" && !(await syncEmpty())) return;
  S.readOnly = true;
  const pics = (list) => { const o = new Set(); (list || []).forEach((s) => Object.values((s && s.art) || {}).forEach((v) => { if (typeof v === "string" && /^img_/.test(v)) o.add(v); })); return o; };
  let naPics = new Set(); try { const d = JSON.parse(RG.raw.get(RG.na) || "null"); naPics = pics(d && d.servants); } catch (e) {}
  const jpPics = pics(S.servants);
  try {
    const rm = [];
    // (JP's ranking pins and favourite are kept like NA's are, unless the settings go too)
    const keep = ["rankBase", "rankCustom", "favourite"].map((k) => RG.jp + ":" + k);
    for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (k && (k === RG.jp || k.startsWith(RG.jp + ":")) && (prefs || !keep.includes(k))) rm.push(k); }
    rm.forEach((k) => RG.raw.del(k));
    if (prefs) PREF_KEYS.filter((k) => RG.shared.has(k)).forEach((k) => RG.raw.del(k));
    RG.raw.set(RG.jp, JSON.stringify({servants: [], parties: [], guests: [], savedAt: new Date().toISOString()}));
  } catch (e) {}
  try { if (typeof store !== "undefined") { store.servants = []; store.parties = []; store.guests = []; } } catch (e) {}
  // the pictures only the JP Chaldea used (the NA Chaldea's stay)
  for (const id of jpPics) { if (!naPics.has(id)) { try { await imgStore.del(id); } catch (e) {} } }
  location.reload();
};
// (the Start fresh window says which Chaldea it empties)
const freshHTML62 = freshHTML;
freshHTML = function () {
  const h = freshHTML62.apply(this, arguments);
  if (RG.id !== "jp") return h;
  return h.replace("This empties your Spirit Origin List <b>in this browser</b>", "This empties your <b>JP Chaldea</b> in this browser")
    .replace("This empties your Spirit Origin List <b>in this browser and in your account</b>", "This empties your <b>JP Chaldea</b> in this browser and in your account")
    .replace("<p class=\"sf-safe\">", "<p class=\"sf-safe\">Your NA Chaldea isn't touched. ");
};

/* ---------- keeping it all in place ---------- */
const uiApply72 = uiApply;
uiApply = function () { const r = uiApply72.apply(this, arguments); rgPlace(); return r; };
const renderAll72 = renderAll;
renderAll = function () { const r = renderAll72.apply(this, arguments); rgSync(); rgHelloPaint(); return r; };
document.documentElement.classList.toggle("rg-jp", RG.id === "jp");
rgPlace(); rgHelloPaint();
if (RG.error) toast(RG.error === "nodata" ? "This copy of the page has no JP data, so it opened your NA Chaldea." : "JP's data couldn't load, so this is your NA Chaldea for now.");
// for the tests
window.__fgiRegion = {id: () => RG.id, want: () => RG.want, error: () => RG.error, jpKey: (k) => RG.jpKey(k), count: (r) => rgCount(r), servants: () => ATLAS_S.length,
  find: (no) => { const x = ATLAS_S.find((s) => s.no === no); return x ? {no: x.no, n: x.n, c: x.c, r: x.r, sk: x.sk.map((k) => k.n), e: x.sk.map((k) => k.e), np: x.np && x.np.n, img: ATLAS_IMG} : null; },
  ce: (no) => { const c = ATLAS_C.find((x) => x.no === no); return c ? {n: c.n, e: c.e} : null; }, mc: () => MC_LIST.length, cc: () => ATLAS_CC.length, boards: () => ATLAS_CB.boards.length};
