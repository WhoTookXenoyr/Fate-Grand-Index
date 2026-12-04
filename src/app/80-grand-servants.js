/* ================= 0.67.0: the Grand Graph on the Servants page =================
   Noyr (4 Dec 2026): "As for Grand Servant selection, we can move that to the servants page so its not hard to find."
   In the JP Chaldea (the only one with a Grand Graph so far), the Servants page has Servants | Grand Graph at the top.
   Grand Graph swaps the roster for the game's Grand Graph screen (75-grand-stage.js): the eleven slots, the slot you
   pick (who's crowned, their Craft Essences, who else could be), and the two switches that went with it (Grand battles
   in the calculators; a Grand Servant's page in blue and gold). Class Score keeps the Grand Score's boards.
   - The Servants page opens on the roster: the Grand Graph is one press away at the top, and leaving the page puts the
     roster back (so the sidebar's Servants never lands on the Grand Graph by surprise).
   - A Grand Servant's crown on their page opens the Grand Graph here; "Open their page" goes back to the roster.
   - NA has no Grand Graph, so its Servants page is as it was. */
let ggHomeOn = false;
const ggHome = () => ggOn() && ggHomeOn;
function ggHomeSet(on) { ggHomeOn = !!on; }
function ggHomeModeHTML() {
  const on = ggHome(), crowned = GG.filter((g) => ggWho(g)).length;
  return `<div class="seg sv-mode-seg" role="group" aria-label="Servants or the Grand Graph"><button type="button" data-action="gg-home" data-v="0" aria-pressed="${!on}">Servants</button><button type="button" data-action="gg-home" data-v="1" aria-pressed="${on}">${GG_CROWN}<span>Grand Graph</span><small>${crowned}/${GG.length}</small></button></div>`;
}
function ggHomeHTML() {
  const crowned = GG.filter((g) => ggWho(g)).length;
  return `<section class="gg-home-in" aria-label="The Grand Graph">
      <p class="csx-lead">One Grand Servant for each class, and four for the Extra classes. A servant can be crowned at Lv 100 with all three skills at 10. A Grand Servant gets <b>+1,000 ATK and HP</b> in every quest; their slot's Grand Score board counts in Grand battles. <b>${crowned}</b> of ${GG.length} crowned. Pick a slot to choose its Grand Servant and their Craft Essences.</p>
      ${gsStageHTML()}
      ${ggPickHTML()}
      <div class="gg-opts">
        <label class="csx-on"><input type="checkbox" data-gg-battle${ggBattle() ? " checked" : ""}> Count Grand battles in the calculators (the Grand Score's card effectiveness, and a 50% NP charge at the start for a Grand Servant who takes it in place of their Bond Craft Essence's effect)</label>
        <label class="csx-on gg-look-on"><input type="checkbox" data-gg-look${ggLookOn() ? " checked" : ""}> Show a Grand Servant's page in blue and gold</label>
        <p class="gg-where"><span>The Grand Score's boards are on Class Score.</span><button type="button" class="btn ghost sm" data-action="gg-score">Open the Grand Score</button></p>
      </div></section>`;
}
// the switch at the top of the Servants page, and the Grand Graph under it while it's on
(function () {
  const v = document.getElementById("view-servants"), tb = v && v.querySelector(":scope > .toolbar"); if (!v || !tb) return;
  tb.insertAdjacentHTML("beforebegin", `<div id="sv-mode" class="sv-mode" hidden></div><div id="gg-home" class="gg-home" hidden></div>`);
})();
function ggHomeRender() {
  const v = document.getElementById("view-servants"), bar = document.getElementById("sv-mode"), box = document.getElementById("gg-home"); if (!v || !bar || !box) return;
  const show = ggOn() && S.dbState === "ok", on = show && ggHome();
  bar.hidden = !show; v.classList.toggle("gg-on", on); box.hidden = !on;
  if (show) bar.innerHTML = ggHomeModeHTML();
  if (!on) { if (box.childElementCount) box.innerHTML = ""; return; }
  const a = document.activeElement, keep = a && a.closest && a.closest("#gg-home") ? (a.dataset.action ? `[data-action="${a.dataset.action}"]` + (a.dataset.g ? `[data-g="${a.dataset.g}"]` : "") + (a.dataset.k ? `[data-k="${a.dataset.k}"]` : "") + (a.dataset.v ? `[data-v="${a.dataset.v}"]` : "") : null) : null;
  const cols = box.querySelector(".gs-cols"), sl = cols ? cols.scrollLeft : 0;
  box.innerHTML = ggHomeHTML();
  const c2 = box.querySelector(".gs-cols"); if (c2 && sl) c2.scrollLeft = sl;
  if (keep) { const el = box.querySelector(keep); if (el) el.focus({preventScroll: true}); }
  if (typeof fmArrowsSoon === "function") fmArrowsSoon();
}
const ggHomeSoon = () => { try { if (S.tab === "servants") ggHomeRender(); } catch (e) { console.error(e); } };
const renderAll80 = renderAll;
renderAll = function () { if (S.tab !== "servants") ggHomeOn = false; const r = renderAll80.apply(this, arguments); ggHomeSoon(); return r; };
// (a tab switch draws the page's frame, not everything: leaving Servants puts the roster back there too)
const renderChrome80 = renderChrome;
renderChrome = function () { if (S.tab !== "servants") ggHomeOn = false; const r = renderChrome80.apply(this, arguments); ggHomeSoon(); return r; };
// the Grand Graph's own changes (crowning, a slot picked, a Craft Essence) draw Class Score again; this follows them
const csRender80 = csRender;
csRender = function () { const r = csRender80.apply(this, arguments); ggHomeSoon(); return r; };
const ggPaintAll80 = ggPaintAll;
ggPaintAll = function () { const r = ggPaintAll80.apply(this, arguments); ggHomeSoon(); return r; };
gsRender = function () { try { if (S.tab === "classscore") csRender(); else ggHomeSoon(); } catch (e) { console.error(e); } };

// going there: the switch, the crown on a Grand Servant's page, Class Score's button; and away: their page
document.addEventListener("click", (e) => {
  const t = e.target.closest && e.target.closest('[data-action="gg-home"], [data-action="gg-score"], #gg-home [data-action="goto"]'); if (!t) return;
  const act = t.dataset.action;
  // (their page opens on the roster: the Grand Graph steps aside, after the page's own handler has drawn it)
  if (act === "goto") { ggHomeSet(false); setTimeout(() => { if (S.tab === "servants") renderAll(); }, 0); return; }
  if (act === "gg-score") { csState().mode = "grand"; csState().sel = null; CSU.sel = null; csSave(); S.tab = "classscore"; renderChrome(); renderAll(); window.scrollTo({top: 0}); return; }
  const on = t.dataset.v === "1";
  ggHomeSet(on);
  if (on) { S.editing = null; if (!isWide()) S.selected = null; }
  if (S.tab !== "servants") { S.tab = "servants"; renderChrome(); renderAll(); window.scrollTo({top: 0}); }
  else { ggHomeRender(); if (!on) { renderList(); renderDossier(); } }
  const p = document.querySelector(`#sv-mode [data-action="gg-home"][data-v="${on ? 1 : 0}"]`); if (p && t.closest("#sv-mode")) p.focus({preventScroll: true});
}, true);
// the switches that went with the Grand Graph
document.addEventListener("change", (e) => {
  const t = e.target; if (!t || !t.matches) return;
  if (t.matches("#gg-home input[data-gg-battle]")) {
    ggState().battle = t.checked ? true : undefined; ggSave();
    toast(t.checked ? "Grand battles count in the calculators: your Grand Servants' Grand Score and a 50% NP charge." : "Grand battles don't count in the calculators now (the +1,000 ATK and HP still do).");
  } else if (t.matches("#gg-home input[data-gg-look]")) {
    ggState().look = t.checked ? undefined : false; ggSave(); ggLookRefresh();
    toast(t.checked ? "A Grand Servant's page is blue and gold now." : "A Grand Servant's page takes their picture's colours again.");
  }
});
// the crown on a Grand Servant's page opens the Grand Graph here (it went to Class Score)
const renderDossier80 = renderDossier;
renderDossier = function () {
  const r = renderDossier80.apply(this, arguments);
  try { const b = document.querySelector("#dossier .gg-badge"); if (b) { b.dataset.action = "gg-home"; b.dataset.v = "1"; delete b.dataset.tab; b.title = "Their slot in the Grand Graph"; } } catch (e) { console.error(e); }
  return r;
};
// for the tests
window.__fgiGrand.home = () => ({on: ggHome(), shown: !(document.getElementById("gg-home") || {}).hidden});
