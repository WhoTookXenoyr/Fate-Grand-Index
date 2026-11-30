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

// the switch, on the Grand Graph page (under "Count Grand battles")
const ggPageHTML74 = ggPageHTML;
ggPageHTML = function () {
  const h = ggPageHTML74.apply(this, arguments);
  return h.replace('<ul class="gg-slots">', `<label class="csx-on gg-look-on"><input type="checkbox" data-gg-look${ggLookOn() ? " checked" : ""}> Show a Grand Servant's page in blue and gold</label>
      <ul class="gg-slots">`);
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
  // the Grand emblem in the star
  const cid = CF_CLS_ID[s.cls], cls = box.querySelector(":scope > .cf-cls"), img = cls && cls.querySelector("img");
  if (img && cid) {
    img.removeAttribute("data-fb"); cls.classList.add("aa");
    img.dataset.gfb = CF_AA + "class3_" + cid + ".png"; img.dataset.gfb2 = CLASS_LOGO[s.cls] || "";
    img.src = CF_AA + "class3_" + (10000 + cid) + ".png";
  }
}
const cfDossier74 = cfDossier;
cfDossier = function () { const r = cfDossier74.apply(this, arguments); try { ggFrameDecor(); } catch (e) { console.error(e); } return r; };
// a Grand piece that can't be loaded: the card's own frame again; a Grand emblem: the class's gold one, then the badge
document.addEventListener("error", (e) => {
  const t = e.target; if (!t || t.tagName !== "IMG") return;
  const gf = t.parentNode && t.parentNode.classList && t.parentNode.classList.contains("cf-gf") ? t.parentNode : null;
  if (gf) { const box = gf.parentNode; gf.remove(); if (box && box.classList) box.classList.remove("cf-grand"); return; }
  if (t.dataset && t.dataset.gfb) { const n = t.dataset.gfb; delete t.dataset.gfb; t.src = n; return; }
  if (t.dataset && t.dataset.gfb2 != null) {
    const n = t.dataset.gfb2; delete t.dataset.gfb2; const c = t.parentNode;
    if (c && c.classList) c.classList.remove("aa");
    if (n) t.src = n;
  }
}, true);
// crowned or stepped down with the page open: the card follows
const ggLookRefresh74 = ggLookRefresh;
ggLookRefresh = function () { const r = ggLookRefresh74.apply(this, arguments); try { if (typeof cfDossier === "function") cfDossier(); } catch (e) { console.error(e); } return r; };

// for the tests
window.__fgiGrand.look = () => {
  // (the colours as set: the computed ones glide over a moment)
  const st = document.documentElement.style, t = cbTheme();
  return {on: ggLookShown(), p: [1, 2, 3].map((i) => st.getPropertyValue("--p" + i).trim().toLowerCase()), acc: st.getPropertyValue("--acc").trim().toLowerCase(),
    aura: !!document.querySelector(".aura.grand"), bg: t ? {kind: t.kind, cls: t.cls, c: t.opts.color || t.opts.color1 || t.opts.baseColor || "", bg: t.opts.backgroundColor || t.opts.baseColor || ""} : null, setting: ggLookOn()};
};
