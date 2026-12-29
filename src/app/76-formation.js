/* ================= 0.66.0: formation columns, the way the game lays out a team =================
   0.65.0's Grand Graph columns, made into one kit for the three places that show a team the game's way: the Grand
   Graph (75-grand-stage.js), the Support Setup (77-support-setup.js) and Parties (78-parties.js). Noyr (2 Dec): make
   the Grand Graph bigger, use the same layout for the Support Setup and Parties, and "make the HP and ATK smaller to
   better accommodate the CE's and to enlarge the saint graph images".
   - A column is the game's frame (blue for the Grand Graph, the servant's metal elsewhere: gold for ★4–5, silver for
     ★3, bronze below) around their Saint Graph picture, their class emblem and name in the corner, their stars, their
     name, skills and NP, their Craft Essence strips, then a small line for Lv and deck and one for HP and ATK.
   - The picture is their Saint Graph (the stage or costume their icon follows, their own picture first), cropped to
     the top: it's 512 px wide, so it stays sharp in a wide column. The game's narrow formation figure fills in where
     they have none.
   - The columns are wider than 0.65.0's and share the width when they fit; when they don't, they scroll sideways
     inside the stage (never the page), with arrows at the ends for a mouse.
   - Names, classes, levels, HP and ATK use M PLUS 1p (Google Fonts, loaded once, when a stage is first shown), the
     free font closest to FGO's New Rodin; the page's own font stands in until it's there, or offline.
   Nothing in it moves on its own: a picked column lifts a little, and the arrows scroll when pressed. */
const FM_FONT_URL = "https://fonts.googleapis.com/css2?family=M+PLUS+1p:wght@500;700;800&display=swap";
let fmFontAsked = false;
function fmFont() {
  if (fmFontAsked) return; fmFontAsked = true;
  try { const l = document.createElement("link"); l.rel = "stylesheet"; l.href = FM_FONT_URL; l.dataset.fm = "1"; document.head.appendChild(l); } catch (e) {}
}
const FM_ARROW = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg>`;
const fmMetal = (s) => { const r = clamp(num(s && s.rarity) || 0, 0, 5); return r >= 4 ? "gold" : r === 3 ? "silver" : "bronze"; };
// their Saint Graph, else the game's formation figure
function fmArt(s) {
  if (!s) return {src: "", fb: "", k: ""};
  const k = iconSlot(s), art = k ? artSrc(artOf(s, k)) : "";
  const a = atlasOf(s), st = a && a.id ? iconStage(s, a) : null, fig = st ? aimg(atlasIcon(a, "formation", st)) : "";
  return art ? {src: art, fb: fig, k: "sg"} : fig ? {src: fig, fb: "", k: "fig"} : {src: "", fb: "", k: ""};
}
function fmDeck(s) {
  let d = deckOf(s).filter(Boolean);
  if (d.length < 5) { const a = atlasOf(s); if (a && typeof a.d === "string" && a.d.length === 5) d = a.d.split("").map((c) => CARD_OF[c]).filter(Boolean); }
  return d.length === 5 ? d : [];
}
const fmSk = (s) => [0, 1, 2].map((i) => { const v = (s.skills || [])[i]; return typeof v === "number" ? v : "–"; }).join("/");
const fmLogo = (cls, cl) => CLASS_LOGO[cls] ? `<img class="${cl}" src="${CLASS_LOGO[cls]}" alt="" draggable="false">` : `<i class="${cl} gg-ex">${GG_CROWN}</i>`;

/* One column.
   o.s       the servant, or nothing for an empty slot
   o.metal   "grand", "gold", "silver" or "bronze" (by default their rarity's)
   o.top     what sits over the column (an emblem, a position)
   o.main    the main button's attributes (data-action and the rest) and o.label its accessible name
   o.pressed true or false for a column that can be picked (aria-pressed), o.picking to lift it
   o.emb     their class emblem (by default the class's gold one), o.pos a ribbon ({t, k})
   o.ces     the Craft Essence strips (HTML), o.hp / o.atk the numbers (null shows a dash)
   o.empty   {ghost: a picture behind, emb, t: title, sub} for an empty slot
   o.li      more classes for the column; o.after more HTML at its foot */
function fmColHTML(o) {
  const s = o.s, pr = o.pressed == null ? "" : ` aria-pressed="${!!o.pressed}"`, li = (o.li || "") + (o.picking ? " picking" : "");
  if (!s) {
    const e = o.empty || {};
    return `<li class="gs-col gs-empty ${li}">
      <span class="gs-top" aria-hidden="true">${o.top || ""}</span>
      <div class="gs-card m-${o.metal || "grand"}"><button type="button" class="gs-main" ${o.main || ""}${pr} aria-label="${esc(o.label || "")}"${o.disabled ? " disabled" : ""}>
        ${e.ghost ? `<img class="gs-ghost" src="${esc(e.ghost)}" alt="" loading="lazy" draggable="false">` : ""}
        ${o.pos ? `<span class="gs-pos ${o.pos.k || ""}">${esc(o.pos.t)}</span>` : ""}
        <span class="gs-void">${e.emb || ""}${e.t ? `<b>${e.t}</b>` : ""}${e.sub ? `<small>${esc(e.sub)}</small>` : ""}</span></button>${o.after || ""}</div></li>`;
  }
  const f = fmArt(s), deck = fmDeck(s), np = num(s.npLevel), lv = num(s.level), r = clamp(num(s.rarity) || 0, 0, 5);
  return `<li class="gs-col on ${li}">
    <span class="gs-top" aria-hidden="true">${o.top || ""}</span>
    <div class="gs-card m-${o.metal || fmMetal(s)}">
      <button type="button" class="gs-main" ${o.main || ""}${pr} aria-label="${esc(o.label || s.name)}"${o.disabled ? " disabled" : ""}>
        <span class="gs-figbox">${f.src ? `<img class="gs-fig ${f.k}" src="${esc(f.src)}"${f.fb ? ` data-fb="${esc(f.fb)}"` : ""} alt="" loading="lazy" draggable="false">` : ""}<span class="gs-logo" aria-hidden="true">${CLASS_LOGO[s.cls] ? `<img src="${CLASS_LOGO[s.cls]}" alt="">` : ""}</span></span>
        <span class="gs-badge">${o.emb || fmLogo(s.cls, "gs-bemb")}<b>${esc(String(s.cls || "").toUpperCase())}</b></span>
        ${r || grailTier(s) ? `<span class="gs-stars" aria-hidden="true">${"★".repeat(r)}${grailIc(s)}</span>` : ""}
        ${o.pos ? `<span class="gs-pos ${o.pos.k || ""}">${esc(o.pos.t)}</span>` : ""}
        <span class="gs-nm">${nmHTML(s)}</span>
        <span class="gs-sk"><span title="Skills">${esc(fmSk(s))}</span>${np ? `<span title="Noble Phantasm level">NP${np}</span>` : ""}</span>
      </button>
      ${o.ces ? `<div class="gs-ces">${o.ces}</div>` : ""}
      <p class="gs-lv"><span>Lv <b>${esc(String(lv || "?"))}</b></span>${deck.length ? `<span class="gs-deck" title="${esc(deck.join(", "))}">${deck.map((c) => `<i class="${c[0].toLowerCase()}"></i>`).join("")}</span>` : ""}</p>
      <p class="gs-st"><span><i>HP</i>${o.hp == null ? "–" : fmt(o.hp)}</span><span><i>ATK</i>${o.atk == null ? "–" : fmt(o.atk)}</span></p>${o.after || ""}
    </div></li>`;
}
// one Craft Essence strip: a button when it can be changed, a plain strip otherwise
function fmCeHTML(c, o) {
  o = o || {};
  const inner = c ? `<img src="${esc(ceFace(c))}" alt="" loading="lazy" decoding="async" draggable="false">${o.note || ""}` : `<span>${esc(o.empty || "Craft Essence")}</span>`;
  const t = c ? c.n + (c.hp || c.atk ? " · " + ceStatsText(c) : "") : o.empty || "";
  if (!o.act) return `<span class="gs-ce${c ? "" : " none"}" title="${esc(t)}">${inner}</span>`;
  return `<button type="button" class="gs-ce${c ? "" : " none"}" ${o.act}${o.disabled ? " disabled" : ""} aria-label="${esc(o.label || t)}" title="${esc(t)}">${inner}</button>`;
}
// the stage: o.cls (gs-grand, gs-sup, gs-party), o.label, o.head (HTML in the head), o.cols (columns' HTML), o.below
function fmStageHTML(o) {
  fmFont();
  return `<div class="gs ${o.cls || ""}" role="group" aria-label="${esc(o.label || "")}">
    ${o.head ? `<div class="gs-head">${o.head}</div>` : ""}
    <div class="gs-panel"><div class="gs-rail">
      <button type="button" class="gs-arrow prev" data-gs-scroll="-1" aria-label="Scroll back" hidden>${FM_ARROW}</button>
      <ul class="gs-cols">${o.cols.join("")}</ul>
      <button type="button" class="gs-arrow next" data-gs-scroll="1" aria-label="Scroll on" hidden>${FM_ARROW}</button>
    </div>${o.below || ""}</div></div>`;
}
// the arrows show when the columns don't fit, and each is off at its end
function fmArrows(root) {
  (root || document).querySelectorAll(".gs-cols").forEach((ul) => {
    const rail = ul.parentElement, over = ul.scrollWidth > ul.clientWidth + 2;
    rail.classList.toggle("over", over);
    rail.querySelectorAll(".gs-arrow").forEach((b) => {
      b.hidden = !over;
      if (over) b.disabled = b.classList.contains("prev") ? ul.scrollLeft <= 2 : ul.scrollLeft + ul.clientWidth >= ul.scrollWidth - 2;
    });
  });
}
let fmArrowT = 0;
const fmArrowsSoon = () => { cancelAnimationFrame(fmArrowT); fmArrowT = requestAnimationFrame(() => fmArrows()); };
window.addEventListener("resize", fmArrowsSoon);
document.addEventListener("scroll", (e) => { if (e.target && e.target.classList && e.target.classList.contains("gs-cols")) fmArrows(e.target.parentElement.parentElement); }, true);
document.addEventListener("click", (e) => {
  const b = e.target.closest && e.target.closest("[data-gs-scroll]"); if (!b) return;
  const ul = b.parentElement.querySelector(".gs-cols"); if (!ul) return;
  const col = ul.querySelector(".gs-col"), step = col ? col.getBoundingClientRect().width + 8 : 160;
  ul.scrollBy({left: (num(b.dataset.gsScroll) || 1) * step * Math.max(1, Math.floor(ul.clientWidth / step) - 1), behavior: RM.matches ? "auto" : "smooth"});
});
// a picture that can't be loaded: the formation figure, then the class's emblem
document.addEventListener("error", (e) => {
  const t = e.target; if (!t || t.tagName !== "IMG" || !t.classList.contains("gs-fig")) return;
  const fb = t.dataset.fb; delete t.dataset.fb;
  if (fb) { t.src = fb; t.classList.remove("sg"); t.classList.add("fig"); return; }
  t.remove();
}, true);
// the stages are drawn by these; their arrows are set after each
["csRender", "renderParties"].forEach((n) => {
  try {
    const f = n === "csRender" ? csRender : renderParties;
    const w = function () { const r = f.apply(this, arguments); fmArrowsSoon(); return r; };
    if (n === "csRender") csRender = w; else renderParties = w;
  } catch (e) {}
});
