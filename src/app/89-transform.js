/* ================= 0.97.0: a servant who turns into another one (Super Aoko) =================
   Noyr (1 Jan 2027): "Aozaki Aoko needs a special treatment for Past Chaldea and my own. Her skills change as she becomes
   Super Aoko and so does her HP and ATK and how she looks like". In the game's data the other one is a servant of its own
   without a number; tools/gen_atlas.py (FORMS) puts it on the servant it belongs to, as "tf": its name and whatever isn't
   the same. The switch is over the pictures, the skills and the Noble Phantasm, here and in Past Chaldea.
   - Nothing about it is saved: on your list she stays Aozaki Aoko, with her levels, Fou and Bond, which Super Aoko has too.
   - While the other one is on show, the page is drawn from a stand-in (tfView) in her place on the list (tfWith), so every
     section, the calculator included, reads Super Aoko's numbers without knowing about it. What you press still changes the
     servant on your list, which is why the stand-in (`asForm`) shows none of the buttons that edit texts, cards or pictures. */
// - Pictures: the game has no ascension art of her, only the portrait beside her HP in battle (256 pixels; Servants/Status) and
//   her sprite. super-aoko.webp is that portrait under a starry sky, with two of the circles of her own effects behind it. A
//   picture of your own can take its place on your list (`art.tf`).
// - Hyde (0.98.0, Henry Jekyll & Hyde's Dangerous Game): a class of his own, Berserker, and a Noble Phantasm the game doesn't let
//   him use. hyde.webp is the game's own Stage 4 picture of them turned upside down, which puts him on top, as on a playing card.
// - Francesca (JP, François Prélati's first skill) has pictures in the game for every stage and a costume of her own (`tf.im`, `tf.cs`;
//   tfStages), so her page keeps the stages. They're the same pictures as his, with both of them on it, so one of your own for
//   his stage shows on hers too, and there's no separate one to upload.
// - Flora (JP, her upgraded third skill, for five turns): flora-underworld.webp is the game's story figure of her over her own
//   Stage 1 garden, out of focus and turned to night.
const TF_ART = {2501500: "@@asset:super-aoko.webp@@", 600710: "@@asset:hyde.webp@@", 1002100: "@@asset:flora-underworld.webp@@"}, TF_RECS = new Map();
Object.keys(TF_ART).forEach((id) => { S.urlCache["tf:" + id] = TF_ART[id]; });
// the record of NA's data as the other one: the same number, everything else its own (`base` leads back)
function tfRec(a) {
  if (!a || !a.tf) return null;
  if (!TF_RECS.has(a.no)) TF_RECS.set(a.no, Object.assign({}, a, a.tf, {base: a, f: a.tf.f || `Servants/Status/${a.tf.id}/status_servant_1.png`, im: a.tf.im || [TF_ART[a.tf.id]], cs: a.tf.cs || [], csn: a.tf.csn || [], spc: a.tf.spc || []}));
  return TF_RECS.get(a.no);
}
// (the other one has pictures of every stage)
const tfStages = (f) => !!(f && f.base && f.im.length > 1);
const tfCan = (s) => { const a = s && !s.custom ? atlasOf(s) : null; return a && a.tf ? a : null; };
const tfOn = (s) => !!(s && S.tfOn && S.tfOn[s.id] && tfCan(s));
function tfView(s) {
  const a = atlasOf(s), f = tfRec(a), b = atlasToServant(f), lv = num(s.level), v = Object.assign({}, s);
  ["skillSets", "skillBaseName", "lineIcons", "skUpKeep", "npUpKeep", "npUpv", "npTable"].forEach((k) => { delete v[k]; });
  ["cls", "npName", "npCard", "npTarget", "skillInfo", "passives", "deck", "attr", "lawOrder", "moral", "traits", "traitsSet", "npTable"].forEach((k) => { if (b[k] !== undefined) v[k] = b[k]; });
  v.hp = lv ? statAt(f, lv, "hp") : null; v.atk = lv ? statAt(f, lv, "atk") : null;
  // an upgrade quest upgrades the skill of both, so hers follows the version you're on
  v.skillInfo = v.skillInfo.map((k, i) => { const vs = skVersions(f, i), own = skVersions(a, i), j = own ? guessIdx(own, (s.skillInfo || [])[i]) : -1; return vs && own && vs.length === own.length && j >= 0 ? Object.assign(skFromAtlas(vs[j], {}), {upv: j}) : k; });
  // and so does the Noble Phantasm
  const nf = npVersions(f), na = npVersions(a);
  if (nf && na && nf.length === na.length && v.npTable) { const T = npTableOf(s).T, j = npGuess(na, T.v[0], s, 0); if (j >= 0) { v.npTable.v[0] = npFromAtlas(nf[j], v.npTable.v[0]); v.npUpv = {0: j}; } }
  // one look at every stage
  const pic = artOf(s, "tf") || "tf:" + f.id, many = tfStages(f);
  v.art = many ? Object.assign({}, b.art) : {1: pic, 2: pic, 3: pic, 4: pic}; delete v.artNames; delete v.artCos;
  if (many) { ["1", "2", "3", "4"].forEach((k) => { if (artOf(s, k)) v.art[k] = s.art[k]; }); v.artNames = {}; f.cs.forEach((p, i) => { v.artNames[i ? "c" + (i + 1) : "c"] = f.csn[i] || ""; }); }
  if (!/^[1-4]$/.test(v.artStage || "")) v.artStage = "1";
  if (v.iconKind === "fan") delete v.iconKind;
  v.costumeSlots = many ? f.cs.length : 0; v.asForm = f; v.asBase = s;
  return v;
}
// draw with the one on show in its servant's place
let tfBusy = false;
function tfWith(id, fn) {
  const i = tfBusy || S.editing ? -1 : S.servants.findIndex((x) => x.id === id);
  if (i < 0 || !tfOn(S.servants[i])) return fn();
  mineMap(); // (kept from before the swap: it may only ever hold the servants on your list)
  const was = S.servants, list = was.slice(); list[i] = tfView(was[i]);
  tfBusy = true; S.servants = list;
  try { return fn(); } finally { S.servants = was; tfBusy = false; }
}
// (their place in the ranking is the servant's on your list)
const rankOf89 = rankOf;
rankOf = function (id) {
  if (!tfBusy) return rankOf89(id);
  const now = S.servants; S.servants = now.map((x) => x.asForm ? x.asBase : x);
  try { return rankOf89(id); } finally { S.servants = now; }
};
const renderDossier89 = renderDossier;
renderDossier = function () { return tfWith(shownId(), () => renderDossier89.apply(this, arguments)); };
const syncPageTheme89 = syncPageTheme;
syncPageTheme = function () { return tfWith(shownId(), () => syncPageTheme89.apply(this, arguments)); };
const npcPaint89 = npcPaint;
npcPaint = function (box) { return tfWith(box.dataset.npcFor, () => npcPaint89.apply(this, arguments)); };
const ccPaintSec89 = ccPaintSec;
ccPaintSec = function (s, slot) { return tfWith(s && s.id, () => ccPaintSec89(s && S.servants.find((x) => x.id === s.id) || s, slot)); };

// (the background is their class's: Hyde's is Berserker's)
const cbTheme89 = cbTheme;
cbTheme = function () { return tfWith(S.selected, cbTheme89); };

/* ---------- the switch ---------- */
const tfFace = (a, k) => aimg(a.base && !tfStages(a) ? a.f : "Faces/f_" + a.id + (k - 1) + ".png");
// over the pictures: both faces, at the stage on show
function tfBarHTML(a, on, k, act) {
  const b = a.base || a, f = tfRec(b), one = (x, v) => `<button type="button" data-action="${act}" data-v="${v}" data-at="bar" aria-pressed="${on === !!v}"><img src="${esc(tfFace(x, k))}" alt="" decoding="async"><span><small>${v ? "After " + esc(b.tf.by || b.np.n) : "As summoned"}</small><b>${esc(x.n)}</b></span></button>`;
  return `<div class="tf-bar" data-tf="${f.id}" role="group" aria-label="${esc(b.n)} or ${esc(f.n)}">${one(b, 0)}<i class="tf-star" aria-hidden="true"></i>${one(f, 1)}</div>`;
}
// over the skills and the Noble Phantasm: their names
function tfTabsHTML(a, on, at, act) {
  const b = a.base || a, one = (n, v) => `<button type="button" role="tab" aria-selected="${on === !!v}" data-action="${act}" data-v="${v}" data-at="${at}">${esc(n)}</button>`;
  return `<div class="${at === "np" ? "npt-tabs npt-forms" : "sk-tabs"} tf-tabs" role="tablist" aria-label="${esc(b.n)} or ${esc(b.tf.n)}">${one(b.n, 0)}${one(b.tf.n, 1)}</div>`;
}
const tfSvTabs = (s, at) => { const a = tfCan(s); return a ? tfTabsHTML(a, !!s.asForm, at, "tf") : ""; };
const artHTML89 = artHTML;
artHTML = function (s) {
  let h = artHTML89(s); const a = tfCan(s), k = viewSlot(s); if (!a) return h;
  if (s.asForm && tfStages(s.asForm)) h = h.replace(/ data-action="art-next" title="[^"]*"/, "").replace(/ data-drop="[^"]*"/, "");
  else if (s.asForm) {
    const own = artOf(s.asBase, "tf"), busy = S.uploading && S.uploading.id === s.id, can = S.assets && !S.readOnly;
    h = h.replace(/<small>click a stage[^<]*<\/small>/, `<small>${esc(a.n)} looks the same at every stage</small>`).replace(/<div class="stage-list"[\s\S]*?<\/div>/, "")
      .replace(' data-action="art-next" title="Click for the next stage"', "").replace(/ data-drop="[^"]*"/, ' data-drop="tf"').replace(/<p class="art-hint">[\s\S]*?<\/p>/, "");
    if (can) h = h.replace(/(<\/div>\s*<\/div>\s*<\/div>\s*<\/section>\s*)$/, `<div class="art-actions tf-pic">${busy ? "<span class=\"muted\">Uploading…</span>" : `<label class="btn sm file-btn">${own ? "Replace picture" : "Use your own picture"}<input type="file" accept="image/png,image/jpeg,image/webp,image/gif" data-art-file="tf"></label>${own ? `<button class="btn danger sm" data-action="tf-pic-x">Remove yours</button>` : ""}`}</div>$1`);
  }
  return h.replace('<div class="scene', (m) => tfBarHTML(a, !!s.asForm, /^[1-4]$/.test(k) ? Number(k) : 1, "tf") + m);
};
// the flash of the transformation, over the picture
function tfFlash(fr, id) {
  if (!fr || RM.matches) return;
  const el = document.createElement("i"); el.className = "tf-flash"; el.dataset.tf = id; el.setAttribute("aria-hidden", "true");
  el.innerHTML = `<b></b>` + [0, 1, 2, 3, 4, 5, 6].map((i) => `<s style="--y:${8 + i * 13}%;--d:${(i * 53) % 190}ms;--w:${38 + (i * 29) % 44}%"></s>`).join("");
  fr.appendChild(el); setTimeout(() => el.remove(), 1100);
}
// what you pressed stays under the pointer, however much longer or shorter the page above it became
function tfKeep(box, sel, draw) {
  const y = (e) => e ? e.getBoundingClientRect().top : null, was = y(box.querySelector(sel)); draw();
  const n = box.querySelector(sel), now = y(n); if (!n) return;
  n.focus({preventScroll: true});
  const d = was == null ? 0 : now - was; if (Math.abs(d) < 1) return;
  let p = n.parentElement; while (p && p !== document.documentElement && !(p.scrollHeight > p.clientHeight + 1 && /auto|scroll/.test(getComputedStyle(p).overflowY))) p = p.parentElement;
  if (p && p !== document.documentElement && p !== document.body) p.scrollTop += d; else window.scrollBy({top: d, behavior: "instant"});
}
const TF_SLOT = {};
document.addEventListener("click", (e) => {
  const b = e.target.closest && e.target.closest('[data-action="tf"], [data-action="pc-tf"], [data-action="tf-pic-x"]'); if (!b) return;
  if (b.dataset.action === "tf-pic-x") { removeArt(shownId(), "tf"); return; }
  const on = b.dataset.v === "1", at = b.dataset.at, sel = (act) => `[data-action="${act}"][data-at="${at}"][data-v="${b.dataset.v}"]`;
  if (b.dataset.action === "pc-tf") {
    if (!pcOpen || pcOpen.ce || !!pcOpen.tf === on) return;
    pcOpen.tf = on; delete pcOpen.skv; delete pcOpen.npv;
    const x = pcRec(); if (x.im.length > 1 && (pcOpen.k || 0) >= x.im.length + x.cs.length) pcOpen.k = 0; // (her costume isn't his)
    tfKeep(pcDlg, sel("pc-tf"), pcRenderDetail); if (on) tfFlash(pcDlg.querySelector(".pcd-frame"), pcRec().id); return;
  }
  const s = S.servants.find((x) => x.id === shownId()); if (!s || tfOn(s) === on) return;
  // her page has no fan art or costume of the servant's: from one of those you go to a stage, and back to it afterwards
  const v = viewSlot(s);
  if (on && !/^[1-4]$/.test(v)) { TF_SLOT[s.id] = v; S.viewStage[s.id] = "1"; } else if (!on && (TF_SLOT[s.id] || !/^[1-4]$/.test(v))) { if (!/^[2-4]$/.test(v)) S.viewStage[s.id] = TF_SLOT[s.id] || "1"; delete TF_SLOT[s.id]; }
  const img = document.querySelector("#dossier .art-frame img[data-art]"); S.artFade = img ? img.currentSrc || img.src : null;
  S.npEdit = S.psEdit = S.icEd = null; S.artConfirm = null;
  (S.tfOn || (S.tfOn = {}))[s.id] = on;
  tfKeep(document.getElementById("dossier"), sel("tf"), () => renderDossier(true));
  if (on) tfFlash(document.querySelector("#dossier .art-frame"), tfCan(s).tf.id);
  bg3dSoon();
});
