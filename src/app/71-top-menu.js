/* ================= 0.61.0: the menu across the top (computers) ================= */
// Noyr (29 Nov 2026): "add for PC the topside menu too so people can switch for having either the sidebar or the top
// menu". Settings → Menu: Sidebar (as before) or Top. Top is the same menu, the logo, the pages, the account and the cog,
// laid out as a bar across the top of the screen (51-ui.js builds it; this only changes where it sits). The pages that
// don't fit go into a More menu at the end of the bar, from the last one back, so the bar never wraps or scrolls.
// Kept with the look in spirit-origin-list:v1:ui ({nav: "top"}). Phones keep their sliding menu either way, and Classic
// keeps its own header.
const uiNavTop = () => uiPrefs().nav === "top";
const uiTopOn = () => uiLook() === "beta" && uiNavTop() && !UI_PHONE.matches;

// Settings: the choice, above the sidebar's own (which is hidden while the menu is on top)
(() => {
  const row = document.querySelector("#view-settings .set-row.set-menu"); if (!row) return;
  row.insertAdjacentHTML("beforebegin", `<div class="set-row set-nav"><div class="set-l"><b>Menu</b><small>A sidebar on the left, or a bar across the top of the page.</small></div>
    <div class="set-c" data-set="nav"><div class="seg set-seg" role="group" aria-label="Menu"><button type="button" data-action="ui-nav" data-v="side">Sidebar</button><button type="button" data-action="ui-nav" data-v="top">Top</button></div></div></div>`);
})();

/* ---------- the More menu ---------- */
const UI_MORE_IC = '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M7 10l5 5 5-5"/></svg>';
function uiTopBuild() {
  const nav = document.querySelector("#side .side-nav"); if (!nav || nav.querySelector(".side-more")) return;
  nav.insertAdjacentHTML("beforeend", `<div class="side-more" hidden><button type="button" class="side-more-btn" data-action="ui-more" aria-haspopup="true" aria-expanded="false" aria-controls="side-more-menu"><span>More</span>${UI_MORE_IC}</button>
    <div class="side-more-menu" id="side-more-menu" role="menu" aria-label="More pages" hidden></div></div>`);
}
function uiMoreOpen(focusFirst) {
  const b = document.querySelector(".side-more-btn"), m = document.getElementById("side-more-menu"); if (!b || !m) return;
  m.hidden = false; b.setAttribute("aria-expanded", "true");
  if (focusFirst) { const f = m.querySelector('[aria-current="page"]') || m.querySelector("button"); if (f) f.focus({preventScroll: true}); }
}
function uiMoreClose(back) {
  const b = document.querySelector(".side-more-btn"), m = document.getElementById("side-more-menu"); if (!b || !m || m.hidden) return;
  m.hidden = true; b.setAttribute("aria-expanded", "false");
  if (back) b.focus({preventScroll: true});
}

/* ---------- fitting the pages into the bar ---------- */
let uiFitRaf = 0;
function uiTopFit() {
  uiFitRaf = 0;
  const root = document.documentElement, nav = document.querySelector("#side .side-nav"), tabs = nav && nav.querySelector("nav.tabs");
  const more = nav && nav.querySelector(".side-more"); if (!tabs || !more) return;
  const all = Array.from(tabs.querySelectorAll(".tab"));
  all.forEach((t) => t.classList.remove("nav-over"));
  if (!root.classList.contains("side-top")) { more.hidden = true; uiMoreClose(); uiMark(); return; }
  const vis = all.filter((t) => !t.hidden && t.offsetWidth > 0), gap = parseFloat(getComputedStyle(tabs).columnGap) || 0;
  const room = nav.clientWidth, need = vis.reduce((a, t) => a + t.offsetWidth + gap, 0);
  const over = [];
  if (need > room) {
    more.hidden = false;
    const left = room - more.offsetWidth - 8;
    let used = 0, full = false;
    vis.forEach((t) => { const w = t.offsetWidth + gap; if (full || used + w > left) { full = true; over.push(t); } else used += w; });
  } else more.hidden = true;
  over.forEach((t) => t.classList.add("nav-over"));
  const m = document.getElementById("side-more-menu"), cur = over.some((t) => t.getAttribute("aria-selected") === "true");
  let grp = ""; // (98-menu-groups.js: each group's name over its pages)
  if (m) m.innerHTML = over.map((t) => {
    const g = t.closest(".mg"), gn = g ? g.getAttribute("aria-label") : "", head = gn && gn !== grp ? `<div class="mg-n" role="presentation">${esc(gn)}</div>` : ""; grp = gn;
    const name = (t.querySelector(".tab-t") || t).textContent.trim(), on = t.getAttribute("aria-selected") === "true";
    return head + `<button type="button" role="menuitem" data-action="tab" data-tab="${esc(t.dataset.tab)}"${on ? ' aria-current="page"' : ""}><i class="tab-ic">${uiIcon(t.dataset.tab)}</i><span>${esc(name)}</span></button>`;
  }).join("");
  const mb = more.querySelector(".side-more-btn"); if (mb) mb.classList.toggle("has-cur", cur);
  if (!over.length) uiMoreClose();
  uiMark();
}
const uiTopFitSoon = () => { if (!uiFitRaf) uiFitRaf = requestAnimationFrame(uiTopFit); };

/* ---------- switching, and the marker under the page you're on ---------- */
const uiApply71 = uiApply;
uiApply = function () {
  const root = document.documentElement, top = uiTopOn();
  root.classList.toggle("side-top", top);
  const r = uiApply71.apply(this, arguments);
  if (top) root.classList.remove("side-mini");
  uiTopBuild(); uiTopFit();
  return r;
};
const uiMark71 = uiMark;
uiMark = function () {
  const nav = document.querySelector(".side-nav"), m = nav && nav.querySelector(".side-mark");
  if (!document.documentElement.classList.contains("side-top")) { if (m) m.style.width = ""; return uiMark71(); }
  if (!m) return;
  let t = nav.querySelector('.tab[aria-selected="true"]'), x = t ? t.offsetLeft : 0;
  // (a page in the More menu: the marker sits under More, whose button is placed inside its own box)
  if (t && t.classList.contains("nav-over")) { const w = nav.querySelector(".side-more:not([hidden])"); t = w && w.querySelector(".side-more-btn"); x = t ? w.offsetLeft + t.offsetLeft : 0; }
  if (!t || !t.offsetWidth) { m.style.opacity = "0"; return; }
  m.style.opacity = "1"; m.style.height = ""; m.style.width = t.offsetWidth + "px"; m.style.transform = `translateX(${x}px)`;
};
const uiSync71 = uiSync;
uiSync = function () {
  const r = uiSync71.apply(this, arguments);
  document.querySelectorAll('#view-settings [data-action="ui-nav"]').forEach((b) => b.setAttribute("aria-pressed", String((b.dataset.v === "top") === uiNavTop())));
  // the More button lights up while the page you're on is in it
  const m = document.getElementById("side-more-menu");
  if (m && document.documentElement.classList.contains("side-top")) {
    m.querySelectorAll("button").forEach((b) => { if (b.dataset.tab === S.tab) b.setAttribute("aria-current", "page"); else b.removeAttribute("aria-current"); });
    const mb = document.querySelector(".side-more-btn"); if (mb) mb.classList.toggle("has-cur", !!m.querySelector('[aria-current="page"]'));
  }
  return r;
};

document.addEventListener("click", (e) => {
  const b = e.target.closest && e.target.closest('[data-action="ui-nav"], [data-action="ui-more"]');
  if (b && b.dataset.action === "ui-nav") {
    const v = b.dataset.v === "top"; if (v === uiNavTop()) return;
    const was = uiNavTop(); uiPrefs().nav = v ? "top" : "side"; uiSave(); uiApply(); renderChrome(); uiSync();
    const back = () => { uiPrefs().nav = was ? "top" : "side"; uiSave(); uiApply(); renderChrome(); uiSync(); };
    toastAction(v ? (UI_PHONE.matches ? "The menu goes across the top on a computer. A phone keeps its sliding menu." : "The menu is across the top now.") : "The menu is back at the side.", "Undo", back);
    return;
  }
  if (b) { e.preventDefault(); const m = document.getElementById("side-more-menu"); if (m && m.hidden) uiMoreOpen(e.detail === 0); else uiMoreClose(); return; }
  // a page picked from it, or a click anywhere else, closes it
  if (!e.target.closest || !e.target.closest(".side-more-menu")) uiMoreClose();
  else if (e.target.closest('[data-action="tab"]')) setTimeout(() => uiMoreClose(), 0);
});
document.addEventListener("keydown", (e) => {
  const m = document.getElementById("side-more-menu"); if (!m || m.hidden) return;
  if (e.key === "Escape") { e.stopPropagation(); uiMoreClose(true); return; }
  if (e.key === "ArrowDown" || e.key === "ArrowUp") {
    const items = Array.from(m.querySelectorAll("button")), i = items.indexOf(document.activeElement);
    if (!items.length) return;
    e.preventDefault();
    const n = e.key === "ArrowDown" ? (i + 1) % items.length : (i <= 0 ? items.length - 1 : i - 1);
    items[n].focus({preventScroll: true});
  }
}, true);
// Tab out of the menu closes it
document.addEventListener("focusin", (e) => { const w = document.querySelector(".side-more"); if (w && !w.contains(e.target)) uiMoreClose(); });

// the bar refits when the window changes size, when the fonts arrive, and when a page shows up or goes (Friends with an
// account, say)
window.addEventListener("resize", () => { uiMoreClose(); uiTopFitSoon(); });
if (document.fonts && document.fonts.ready) document.fonts.ready.then(uiTopFitSoon, () => {});
(() => {
  const tabs = document.querySelector("nav.tabs");
  if (tabs && window.MutationObserver) new MutationObserver(uiTopFitSoon).observe(tabs, {childList: true, subtree: true, attributes: true, attributeFilter: ["hidden"]});
  const tools = document.querySelector("#side .side-tools");
  if (tools && window.ResizeObserver) new ResizeObserver(uiTopFitSoon).observe(tools);
})();

// (51-ui.js laid the menu out at the side already; with the menu on top, it's laid out again now, before the first paint)
uiTopBuild();
if (uiTopOn()) uiApply();
uiSync();
