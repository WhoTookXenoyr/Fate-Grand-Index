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
   The Grand card frame, its back and the gold class icons come later, from Noyr's own HD files, so they match his frames. */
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

// for the tests
window.__fgiGrand.look = () => {
  // (the colours as set: the computed ones glide over a moment)
  const st = document.documentElement.style, t = cbTheme();
  return {on: ggLookShown(), p: [1, 2, 3].map((i) => st.getPropertyValue("--p" + i).trim().toLowerCase()), acc: st.getPropertyValue("--acc").trim().toLowerCase(),
    aura: !!document.querySelector(".aura.grand"), bg: t ? {kind: t.kind, cls: t.cls, c: t.opts.color || t.opts.color1 || t.opts.baseColor || "", bg: t.opts.backgroundColor || t.opts.baseColor || ""} : null, setting: ggLookOn()};
};
