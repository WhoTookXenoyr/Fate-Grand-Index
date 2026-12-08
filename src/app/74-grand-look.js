/* ================= 0.64.0: a Grand Servant's page in blue and gold =================
   Noyr (30 Nov): "when I make a servant a grand servant, the background turns blue and the servant page turns a blue
   and gold colour too". The game dresses its Grand Servants in light blue and gold, so their page does too:
   - The colours: while a Grand Servant's page is open, the page takes GG_LOOK in place of their picture's colours
     (--p1..3), GG_PAGE for its own light (the gradient --g1..3 and the aura: all blue, so the page is blue), gold for
     --acc, and one gold light in the aura.
   - The class's 3D background (63-class-bg.js) keeps the class's own effect, in blue on navy with gold light.
   - html.gg-look: gold edges and a blue glow on the page's panels, the name and headings in gold. Nothing new moves:
     it's colour only, so it costs nothing on a slow computer.
   - The Grand Graph page has a switch for it (ggState().look === false turns it off; on by default). It's the JP
     Chaldea's, with the rest of the Grand Graph, and the NA Chaldea never shows it (no Grand Graph in NA's data yet).
   - The card frame: the game's Grand frame and Grand emblem, from Atlas Academy (below). The card's back and HD icons
     come from Noyr's own files, so they match his frames. */
const GG_LOOK = ["#5aa8ff", "#163a86", "#f0cd72"]; // light blue, royal blue, gold: their picture's place (--p1..3)
const GG_PAGE = ["#5aa8ff", "#163a86", "#7cc4ff"]; // the page's own light (--g1..3, the aura): all blue; .aura.grand adds the gold
const GG_LOOK_BG = ["#4b9dff", "#061638", "#f3d27c"]; // the class's 3D background: blue on navy, with gold light
const GG_GOLD = "#f0cd72";
const ggLookOn = () => ggOn() && ggState().look !== false;
const ggLookFor = (s) => !!s && !s.wish && ggLookOn() && !!ggSlotOf(s);
const ggLookShown = () => document.documentElement.classList.contains("gg-look");

// the page's colours: the picture's, as before, then the Grand look over them while a Grand Servant's page is open.
// (It goes by the servant open now, not the one asked for: a picture's colours can arrive after you've moved on.)
function ggLookPaint() {
  const root = document.documentElement, s = pageActive() ? S.servants.find((x) => x.id === S.selected) : null, live = ggLookFor(s);
  const was = ggLookShown();
  root.classList.toggle("gg-look", live);
  if (!live) { if (was) bg3dSoon(); return; }
  const r = root.style;
  GG_LOOK.forEach((c, i) => r.setProperty("--p" + (i + 1), c));
  SCENE.pal = GG_LOOK.map(hexToRgb);
  curPal = GG_PAGE; curExtra = null; PAGE.pal = GG_PAGE.map(hexToRgb); paintPage();
  const a = document.querySelector(".aura");
  if (a) { a.classList.remove("beast", "foreigner", "extra"); a.classList.add("grand"); }
  bg3dSoon();
}
const applyTheme74 = applyTheme;
applyTheme = async function (s) {
  const r = await applyTheme74.apply(this, arguments);
  try { const a = document.querySelector(".aura"); if (a) a.classList.remove("grand"); ggLookPaint(); } catch (e) { console.error(e); }
  return r;
};
// gold for the accent (paintPage takes --acc away when the colours have no accent of their own)
const paintPage74 = paintPage;
paintPage = function () {
  const r = paintPage74.apply(this, arguments);
  if (ggLookShown()) document.documentElement.style.setProperty("--acc", GG_GOLD);
  return r;
};
// the class's own background, in the Grand colours
const cbTheme74 = cbTheme;
cbTheme = function () {
  const t = cbTheme74.apply(this, arguments);
  if (!t || !ggLookShown()) return t;
  const base = CB_THEME[t.cls]; if (!base) return t;
  const dark = isDark(), C = cbCols({k: base.k, c: GG_LOOK_BG, sig: 1}, dark);
  return Object.assign({}, t, {opts: cbOpts(t.kind, C, dark)});
};
// crowned, stepped down, undone, or the look switched: the open page takes it at once
function ggLookRefresh() {
  const s = pageActive() ? S.servants.find((x) => x.id === S.selected) : null;
  themeKey9 = ""; applyTheme(s || null);
}
const ggPaintAll74 = ggPaintAll;
ggPaintAll = function () { const r = ggPaintAll74.apply(this, arguments); try { ggLookRefresh(); } catch (e) { console.error(e); } return r; };

// the switch, on the Grand Graph page (with "Count Grand battles", under the Grand Graph)
const ggPageHTML74 = ggPageHTML;
ggPageHTML = function () {
  const h = ggPageHTML74.apply(this, arguments);
  return h.replace(/(<div class="gg-opts">[\s\S]*?)(<\/div>)/, (m, a, z) => `${a}<label class="csx-on gg-look-on"><input type="checkbox" data-gg-look${ggLookOn() ? " checked" : ""}> Show a Grand Servant's page in blue and gold</label>${z}`);
};
document.addEventListener("change", (e) => {
  const t = e.target; if (!t || !t.matches || !t.matches("#classscore input[data-gg-look]")) return;
  ggState().look = t.checked ? undefined : false; ggSave(); ggLookRefresh();
  toast(t.checked ? "A Grand Servant's page is blue and gold now." : "A Grand Servant's page takes their picture's colours again.");
});

/* ---------- the Grand card frame ----------
   Noyr (30 Nov): "The front card frame I don't have but you can get from the JP atlas academy assets". The game draws a
   Grand Servant's Saint Graph in a frame of its own (UICharaGraphRender's BaseGrandFrameList, by the frame the card would
   have had): frame10000 for bronze, silver and gold, frame10001 for the gold-and-red frame grails give past Lv 100,
   frame10002 for a ★0, frame10003 for a grailed ★0. Each comes in four pieces in Atlas Academy's JP CharaGraphOption,
   on the same 512 × 875 card as the page's own frames: a top (512 × 100), a bottom (512 × 196, the star that holds the
   class), and the two sides (10 × 875). The class in the star is the Grand emblem (class3_100xx; one the game hasn't
   got gives way to the class's gold emblem, then the badge). The star row stays the game's own.
   Like 0.58.0's stars, they come from static.atlasacademy.io; while they load, the card shows the Grand pieces over a
   hidden frame, and if one can't be loaded (offline, say) the card goes back to the frame it had. */
function ggFrameId(fr) {
  const k = fr && fr.stars ? fr.stars.k : 5;
  if (k === 0) return fr.stars.n >= 2 ? "frame10003" : "frame10002";
  return fr.red ? "frame10001" : "frame10000";
}
function ggFrameDecor() {
  const d = document.getElementById("dossier"); if (!d || S.editing) return;
  const box = d.querySelector(".art-frame"); if (!box) return;
  box.querySelectorAll(":scope > .cf-gf").forEach((e) => e.remove()); box.classList.remove("cf-grand");
  const s = S.servants.find((x) => x.id === shownId());
  if (!s || !box.classList.contains("cf-f") || !ggLookFor(s)) return;
  const fr = cfFrame(s.rarity, s.level), id = ggFrameId(fr), under = box.querySelector(":scope > .cf-img"); if (!under) return;
  box.classList.add("cf-grand");
  under.insertAdjacentHTML("afterend", `<span class="cf-gf" data-f="${id}" aria-hidden="true">${["T", "B", "L", "R"].map((p) => `<img class="cf-gf-${p.toLowerCase()}" src="${CF_AA}${id}${p}.png" alt="" draggable="false">`).join("")}</span>`);
  // the game's Grand frame has no rainbow: the Lv 100 and Lv 120 colours are for the usual frames
  box.querySelectorAll(":scope > .cf-rb, :scope > .cf-rs, :scope > .cf-cls .cf-cls-rb").forEach((e) => e.remove());
  // the class in the frame's own star. 0.67.0 (Noyr, 4 Dec): "The grand cards have its own class icon frame where you
  // only need to add the frame less class icons I sent you … The colours look better on the original card frame
  // anyways since the high definition colours are washed out a bit." So the frame's star stays as the game draws it,
  // with Noyr's class icon without a frame in it (ggMark); his HD star emblems are only on the Grand Graph now. A class
  // he has no icon for keeps the game's Grand emblem, then the class's gold emblem, then the badge.
  const cid = ggGid(s.cls), cls = box.querySelector(":scope > .cf-cls"), img = cls && cls.querySelector("img"), mk = ggMark(s.cls);
  if (img && (cid || mk)) {
    img.removeAttribute("data-fb"); cls.classList.add("aa"); cls.classList.remove("gg-hd"); cls.classList.toggle("gg-mk", !!mk);
    cls.dataset.gg = mk ? GG_ICON[s.cls] : ""; // which icon, for the one drawn off its square's centre (49-grand-look.css)
    // what to try next if a picture can't be loaded; the badge after them all
    const next = [];
    if (mk && cid) next.push(CF_AA + "class3_" + (10000 + cid) + ".png");
    if (cid) next.push(CF_AA + "class3_" + cid + ".png");
    img.dataset.gsteps = JSON.stringify(next); img.dataset.gfb2 = CLASS_LOGO[s.cls] || "";
    img.src = mk || CF_AA + "class3_" + (10000 + cid) + ".png";
  }
  ggBackDecor(box, s);
}
const cfDossier74 = cfDossier;
cfDossier = function () { const r = cfDossier74.apply(this, arguments); try { ggFrameDecor(); } catch (e) { console.error(e); } return r; };
// a Grand piece that can't be loaded: the card's own frame again; a Grand emblem: the class's gold one, then the badge
document.addEventListener("error", (e) => {
  const t = e.target; if (!t || t.tagName !== "IMG") return;
  const gf = t.parentNode && t.parentNode.classList && t.parentNode.classList.contains("cf-gf") ? t.parentNode : null;
  if (gf) { const box = gf.parentNode; gf.remove(); if (box && box.classList) box.classList.remove("cf-grand"); return; }
  // Noyr's pictures that can't be loaded (offline, say): the card doesn't turn over, the badge has the crown again
  const back = t.closest && t.closest(".gg-back");
  if (back) { const box = back.parentNode; back.remove(); if (box) { box.classList.remove("gg-flipped"); const b = box.querySelector(":scope > .gg-turn"); if (b) b.remove(); } return; }
  if (t.classList.contains("gg-bi")) { t.outerHTML = GG_CROWN; return; }
  if (t.dataset && t.dataset.gsteps) {
    let next = []; try { next = JSON.parse(t.dataset.gsteps); } catch (err) {}
    const c = t.parentNode; if (c && c.classList) c.classList.remove("gg-hd", "gg-mk");
    if (next.length) { const n = next.shift(); t.dataset.gsteps = JSON.stringify(next); t.src = n; return; }
    delete t.dataset.gsteps;
  }
  if (t.dataset && t.dataset.gfb2 != null) {
    const n = t.dataset.gfb2; delete t.dataset.gfb2; const c = t.parentNode;
    if (c && c.classList) c.classList.remove("aa");
    if (n) t.src = n;
  }
}, true);
// crowned or stepped down with the page open: the card follows
const ggLookRefresh74 = ggLookRefresh;
ggLookRefresh = function () { const r = ggLookRefresh74.apply(this, arguments); try { if (typeof cfDossier === "function") cfDossier(); } catch (e) { console.error(e); } return r; };

/* ---------- Noyr's Grand cards and icons (30 Nov) ----------
   His own HD files (src/grand/): a card for each Grand class (the seven, Extra I and Extra II), with the crowned figure
   of the class under the star, and the Grand emblem of each class drawn whole (the star with the class in it). Too big
   for the page itself, they're files beside it (data/grand/<name>-<hash>.webp, tools/build.py), fetched by the JP
   Chaldea when it shows one, and kept by the service worker once seen. The page opened as a file asks the site.
   - The emblem on a Grand Servant's card is his, laid over the frame's own star (21.5% wide, centred at 92.5%: the two
     stars meet). A class he hasn't drawn yet keeps the game's.
   - The card's back: a Grand Servant's card turns over (the button in its corner, or the back itself to turn it again)
     to the card of their Grand class (by their slot's board, so the Extra slots show Extra I's or Extra II's). The turn
     is the card scaling through its edge, a transform only; with reduced motion it simply changes.
   - The gold badge on a Grand Servant's page carries the emblem too. (0.64.0 also put the top of each card over the
     Grand Graph's slots; since 0.65.0 the slots are the game's own layout, 75-grand-stage.js.)
   - 0.65.0: the game's own Grand Graph screen showed which emblem is which: the cross with four squares is the Extra
     slots' (0.64.0 had it as Beast's), and the Grand Beast emblem is the ring of blue gems, which U-Olga Marie's UnBeast
     wears too (the game has no class3_10040). The eight-rayed burst (icon-star) waits for Noyr to say whose it is. */
const GG_FILES = @@grandfiles@@;
const ggFile = (n) => GG_FILES[n] ? (location.protocol === "file:" ? "https://fategrandindex.com/" + GG_FILES[n] : GG_FILES[n]) : "";
const GG_ICON = {Saber: "saber", Archer: "archer", Lancer: "lancer", Rider: "rider", Caster: "caster", Assassin: "assassin", Berserker: "berserker", Shielder: "shielder", Ruler: "ruler", "Alter Ego": "alterego",
  Avenger: "avenger", "Moon Cancer": "mooncancer", Foreigner: "foreigner", Pretender: "pretender"};
// the game's Grand emblem (class3_100xx) for a class: UnBeast wears the Grand Beast's
const GG_GID = {UnBeast: 33};
const ggGid = (cls) => GG_GID[cls] || CF_CLS_ID[cls] || 0;
const GG_CARD = {10001: "saber", 10002: "archer", 10003: "lancer", 10004: "rider", 10005: "caster", 10006: "assassin", 10007: "berserker", 10008: "extra1", 10009: "extra2"};
function ggIcon(cls) { return GG_ICON[cls] ? ggFile("icon-" + GG_ICON[cls]) : ""; }
// 0.67.0: Noyr's class icons without a frame (src/grand/mark-*.webp), for the Grand card's star and the gold badge
function ggMark(cls) { return GG_ICON[cls] ? ggFile("mark-" + GG_ICON[cls]) : ""; }
function ggSlotIcon(g) { return g.cls.length === 1 ? ggIcon(g.cls[0]) : ggFile("icon-extra"); }
function ggCard(g) { return g && GG_CARD[g.b] ? ggFile("card-" + GG_CARD[g.b]) : ""; }
const GG_TURN = '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M4 9a8 8 0 0 1 14-3l2 2"/><path d="M20 3v5h-5"/><path d="M20 15a8 8 0 0 1-14 3l-2-2"/><path d="M4 21v-5h5"/></svg>';
const ggTurned = new Set();
function ggBackDecor(box, s) {
  box.querySelectorAll(":scope > .gg-back, :scope > .gg-turn").forEach((e) => e.remove());
  box.classList.remove("gg-flipped", "gg-turning");
  const g = s && ggSlotOf(s), src = ggCard(g); if (!src) return;
  const on = ggTurned.has(s.id);
  box.insertAdjacentHTML("beforeend", `<button type="button" class="gg-back" data-action="gg-turn" tabindex="-1" aria-hidden="${!on}" title="Turn back to ${esc(s.name)}"><img src="${esc(src)}" alt="The card of the ${esc(ggName(g))}" draggable="false"></button>
    <button type="button" class="gg-turn" data-action="gg-turn" aria-pressed="${on}" aria-label="${on ? "Turn back to " + esc(s.name) : "Turn the card over: the " + esc(ggName(g)) + "'s card"}" title="${on ? "Turn back" : "Turn the card over"}">${GG_TURN}</button>`);
  box.classList.toggle("gg-flipped", on);
}
function ggTurn(box) {
  const id = shownId(), s = S.servants.find((x) => x.id === id); if (!box || !s) return;
  const on = !ggTurned.has(id); if (on) ggTurned.add(id); else ggTurned.delete(id);
  const set = () => {
    box.classList.toggle("gg-flipped", on);
    const b = box.querySelector(":scope > .gg-turn"), back = box.querySelector(":scope > .gg-back"), g = ggSlotOf(s);
    if (b) { b.setAttribute("aria-pressed", String(on)); b.title = on ? "Turn back" : "Turn the card over"; b.setAttribute("aria-label", on ? "Turn back to " + s.name : "Turn the card over: the " + ggName(g) + "'s card"); }
    if (back) back.setAttribute("aria-hidden", String(!on));
  };
  if (RM.matches) { set(); return; }
  box.classList.remove("gg-turning"); void box.offsetWidth; box.classList.add("gg-turning");
  setTimeout(set, 210); setTimeout(() => box.classList.remove("gg-turning"), 440);
}
document.addEventListener("click", (e) => {
  const t = e.target.closest && e.target.closest('[data-action="gg-turn"]'); if (!t) return;
  e.preventDefault(); e.stopPropagation(); ggTurn(t.closest(".art-frame"));
}, true);
// a Grand Servant's page without the card frame still turns over (the card is the picture's box then)
const ggDecor74 = ggDecor;
ggDecor = function () {
  const r = ggDecor74.apply(this, arguments);
  try {
    const d = document.getElementById("dossier"), s = d && S.servants.find((x) => x.id === shownId()), g = s && ggSlotOf(s);
    const badge = d && d.querySelector(".gg-badge"), ic = g && ggMark(s.cls);
    if (badge && ic) { const sv = badge.querySelector("svg"); if (sv) sv.outerHTML = `<img class="gg-bi" src="${esc(ic)}" alt="" draggable="false">`; }
    const box = d && d.querySelector(".art-frame");
    if (box && s && !box.classList.contains("cf-f") && box.querySelector("img[data-art]")) { if (ggLookFor(s)) ggBackDecor(box, s); else box.querySelectorAll(":scope > .gg-back, :scope > .gg-turn").forEach((x) => x.remove()); }
  } catch (e) { console.error(e); }
  return r;
};
// for the tests
window.__fgiGrand.files = () => Object.assign({}, GG_FILES);
window.__fgiGrand.look = () => {
  // (the colours as set: the computed ones glide over a moment)
  const st = document.documentElement.style, t = cbTheme();
  return {on: ggLookShown(), p: [1, 2, 3].map((i) => st.getPropertyValue("--p" + i).trim().toLowerCase()), acc: st.getPropertyValue("--acc").trim().toLowerCase(),
    aura: !!document.querySelector(".aura.grand"), bg: t ? {kind: t.kind, cls: t.cls, c: t.opts.color || t.opts.color1 || t.opts.baseColor || "", bg: t.opts.backgroundColor || t.opts.baseColor || ""} : null, setting: ggLookOn()};
};
