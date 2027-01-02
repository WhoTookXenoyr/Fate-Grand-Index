/* ================= 0.99.13: the menu in groups =================
   The road to 1.0, item 4 (Noyr said yes to the whole list on 2 Jan 2027): "I'd group them as Chaldea, Archive, Play and
   Librorum." Every page is in the menu by now (each adds its own, in its own file), so this sorts them:
   - Chaldea is what you have, Archive what you look up, Play what you try out. Home stays on its own above them, and
     Librorum, which is another site, sits at the foot over the account (51-ui.js), so it's always in sight.
   - In the sidebar a group folds with a press on its name. Folded, it still shows the page you're on, and a dot when
     something in it has one. Kept with the look ({shut: ["play"]}). Folded to icons, or across the top, all pages show.
   - Across the top, the More menu has the same names (71-top-menu.js). The footer's list has the same order.
   A new page: add its id here. One that isn't in the list goes to the end of Archive (and tests/test_98 says so). */
const MENU_GROUPS = [
  ["chaldea", "Chaldea", ["servants", "ces", "interludes", "parties", "materials", "classscore", "ranking", "versus", "friends"]],
  ["archive", "Archive", ["past", "story", "quests", "mystic", "codes", "mausoleum", "bazaar"]],
  ["play", "Play", ["summon", "packs", "battle"]]
];
const mgShut = () => { const l = uiPrefs().shut; return Array.isArray(l) ? l : []; };
function mgSync() {
  const shut = mgShut();
  document.querySelectorAll("nav.tabs .mg").forEach((g) => {
    const on = shut.includes(g.dataset.mg);
    g.classList.toggle("shut", on); g.querySelector(".mg-h").setAttribute("aria-expanded", String(!on));
  });
  uiMark();
}
(function () {
  const nav = document.querySelector("nav.tabs"); if (!nav) return;
  const known = new Set(MENU_GROUPS.flatMap((g) => g[2]).concat("home"));
  const more = [...nav.querySelectorAll(".tab")].map((t) => t.dataset.tab).filter((t) => !known.has(t));
  const order = ["home"];
  MENU_GROUPS.forEach(([k, name, pages]) => {
    const g = document.createElement("div"), all = k === "archive" ? pages.concat(more) : pages;
    g.className = "mg"; g.dataset.mg = k; g.setAttribute("role", "group"); g.setAttribute("aria-label", name);
    g.innerHTML = `<button type="button" class="mg-h" data-action="mg-fold" data-v="${k}" aria-expanded="true"><span>${name}</span>${UI_MORE_IC}</button>`;
    all.forEach((p) => { const t = document.getElementById("tab-" + p); if (t) g.appendChild(t); });
    nav.appendChild(g); order.push(...all);
  });
  const at = (t) => { const i = order.indexOf(t[0]); return i < 0 ? order.length : i; };
  FOOT_TABS.sort((a, b) => at(a) - at(b));
  try { foot.innerHTML = footHTML(); renderFoot(); } catch (e) {}
  mgSync(); uiTopFit();
})();
// on a short screen the page you're on can be under the menu's foot or past its top: the menu scrolls to it when it changes
let mgTab = null;
const renderChrome98 = renderChrome;
renderChrome = function () {
  const r = renderChrome98.apply(this, arguments);
  if (mgTab !== S.tab) {
    mgTab = S.tab;
    const side = document.getElementById("side"), t = side && side.querySelector('.tab[aria-selected="true"]');
    if (t && !document.documentElement.classList.contains("side-top")) {
      const z = side.getBoundingClientRect().height / side.offsetHeight || 1, b = t.getBoundingClientRect();
      const low = b.bottom - side.querySelector(".side-tools").getBoundingClientRect().top, high = side.getBoundingClientRect().top - b.top;
      if (low > 0) side.scrollTop += low / z + 10; else if (high > 0) side.scrollTop -= high / z + 10;
    }
  }
  return r;
};
document.addEventListener("click", (e) => {
  const b = e.target.closest && e.target.closest('[data-action="mg-fold"]'); if (!b) return;
  const k = b.dataset.v, was = mgShut();
  uiPrefs().shut = was.includes(k) ? was.filter((x) => x !== k) : was.concat(k);
  uiSave(); mgSync();
});
window.__fgiMenu = {groups: MENU_GROUPS}; // for the tests
