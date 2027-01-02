/* ================= 0.99.1: Upcoming banners (the NA Chaldea) =================
   Number 5 of the road to 1.0: JP's summoning campaigns NA hasn't had yet, each with the date NA should get it. It's the
   second half of the Summoning page: Simulator | Upcoming banners, like Servants | Future Grands (84-future-grands.js).
   - BN is src/data/banners.json, made by tools/fetch_banners.py (its header says what's in it and how the dates are
     worked out). The NA data job makes it again with NA's data.
   - A date is an estimate ("around") until NA has announced the event: then it comes from NA's data (the event has the
     same id as JP's) or from the wiki's upcoming events, when one brings the same new servants (bnWhen).
   - New servants aren't in NA's data, so their face, name and class come with BN.sv, and their face opens Atlas Academy's JP page.
   - Days are whole days (UTC), since the estimates are no finer than that. */
const BN = @@include:data/banners.json@@;
const BN_DAY = 86400;
const BNU = {on: false, q: "", show: "all", open: new Set(), all: new Set()};
const bnCan = () => RG.id === "na" && BN.c.length > 0;
let bnNowFn = () => Date.now() / 1000;
const bnNew = (no) => !ATLAS_BY_NO.has(no) && !!BN.sv[no];
const bnSv = (no) => { const a = ATLAS_BY_NO.get(no), x = BN.sv[no]; return a ? {no: no, n: a.n, c: a.c, r: a.r, f: a.f} : x ? {no: no, n: x[0], c: x[1], r: x[2], f: x[3], nu: true} : null; };
// everyone on a campaign, new servants first, then by rarity
const BN_WHO = new Map();
function bnWho(c) {
  if (!BN_WHO.has(c)) BN_WHO.set(c, [...new Set(c.b.flatMap((b) => b[2]))].map(bnSv).filter(Boolean).sort((a, b) => !!b.nu - !!a.nu || b.r - a.r || b.no - a.no));
  return BN_WHO.get(c);
}

/* ---------- when ---------- */
// {s, e: the first and last day on NA in seconds, sure: NA announced it}
function bnWhen(c) {
  const len = (c.e - c.s) * BN_DAY, est = (c.s + c.g) * BN_DAY, now = bnNowFn();
  let at = c.x ? est : 0;
  const ev = c.ev && typeof live !== "undefined" && live.data && Array.isArray(live.data.ev) ? live.data.ev.find((x) => x.id === c.ev && (x.s <= now || (x.a || x.s) <= now)) : null;
  if (ev) at = ev.s;
  if (!at && c.k === "ev" && typeof HB !== "undefined" && HB.wiki && Array.isArray(HB.wiki.ev)) {
    const nu = new Set(bnWho(c).filter((x) => x.nu).map((x) => nick(x.n) + "|" + x.c));
    const w = nu.size && HB.wiki.ev.find((e) => e.s && Math.abs(e.s - est) < 60 * BN_DAY && (e.pick || []).some((p) => nu.has(nick(p.n) + "|" + p.c)));
    if (w) at = w.s;
  }
  const s = at || est; return {s: s, e: s + len, sure: !!at};
}
// still to come, or on now; an estimate that has passed waits two weeks for NA's date before it goes
function bnList() {
  const now = bnNowFn();
  return BN.c.map((c, i) => ({c: c, i: i, w: bnWhen(c)})).filter((x) => x.w.sure ? x.w.e > now : Math.min(x.w.e, x.w.s + 14 * BN_DAY) > now).sort((a, b) => a.w.s - b.w.s || a.i - b.i);
}
const bnDate = (t, y) => new Date(t * 1000).toLocaleDateString("en-GB", Object.assign({day: "numeric", month: "short", timeZone: "UTC"}, y ? {year: "numeric"} : {}));
const bnMonth = (t) => new Date(t * 1000).toLocaleDateString("en-GB", {month: "long", year: "numeric", timeZone: "UTC"});
function bnIn(t) {
  const d = Math.round((t - bnNowFn()) / BN_DAY);
  if (d <= 0) return "any day now";
  return d < 60 ? "in " + plural(d, "day") : "in about " + Math.round(d / 30.44) + " months";
}

/* ---------- who you're looking for ---------- */
const bnGuests = () => new Set(wished().map((s) => (atlasOf(s) || {}).no).filter(Boolean));
// the servants the filters ask for: a function, or null when everyone counts
function bnWant() {
  const q = nname(BNU.q), g = BNU.show === "guests" ? bnGuests() : null;
  if (!q && BNU.show === "all") return null;
  return (x) => (!q || nname(x.n).includes(q)) && (BNU.show !== "new" || !!x.nu) && (!g || g.has(x.no));
}

/* ---------- drawing it ---------- */
function bnFace(x, hit) {
  const label = x.n + ", " + x.c + ", ★" + x.r + (x.nu ? ", new on NA" : "");
  const inner = `<span class="lv-img"><img src="${esc(aimg(x.f))}" alt="" loading="lazy" decoding="async">${x.nu ? `<i class="lv-new">NEW</i>` : ""}</span>`, cls = `lv-face r${clamp(x.r, 1, 5)} sm${hit ? " hit" : ""}`;
  return x.nu ? `<a class="${cls}" href="https://apps.atlasacademy.io/db/JP/servant/${x.no}" target="_blank" rel="noopener" title="${esc(label)} · opens Atlas Academy" aria-label="${esc(label)}, opens Atlas Academy">${inner}</a>`
    : `<button type="button" class="${cls}" data-action="pc-open" data-no="${x.no}" title="${esc(label)}" aria-label="${esc(label)}">${inner}</button>`;
}
const BN_FACES = 9, BN_ROWS = 12;
// who's on rate-up on which days: rate-ups on the same days together
function bnDaysHTML(x, want) {
  const by = new Map(), all = BNU.all.has(x.i);
  x.c.b.forEach((b) => { const k = b[0] + "|" + b[1]; if (!by.has(k)) by.set(k, []); by.get(k).push(b[2].map(bnSv).filter(Boolean)); });
  const rows = [...by.entries()].map(([k, sets]) => { const [o, n] = k.split("|").map(Number); return {s: x.w.s + o * BN_DAY, e: x.w.s + (o + n) * BN_DAY, sets: sets}; })
    .filter((r) => !want || r.sets.some((s) => s.some(want))).sort((a, b) => a.s - b.s || a.e - b.e);
  let left = all ? Infinity : BN_ROWS, cut = 0;
  const html = rows.map((r) => {
    const sets = want ? r.sets.filter((s) => s.some(want)) : r.sets, shown = sets.slice(0, Math.max(0, left)); left -= shown.length; cut += sets.length - shown.length;
    return shown.length ? `<li><b class="bn-d">${esc(bnDate(r.s))} to ${esc(bnDate(r.e))}</b><ul class="bn-sets">${shown.map((s) => `<li class="bn-set">${s.map((y) => bnFace(y, want && want(y))).join("")}<span>${s.map((y) => esc(y.n)).join(", ")}</span></li>`).join("")}</ul></li>` : "";
  }).join("");
  return `<ol class="bn-days">${html}</ol>${cut || (all && rows.reduce((a, r) => a + r.sets.length, 0) > BN_ROWS) ? `<button type="button" class="linkish" data-action="bn-all" data-i="${x.i}">${cut ? "Show " + plural(cut, "more rate-up") : "Show fewer"}</button>` : ""}`;
}
function bnCardHTML(x, want) {
  const c = x.c, w = x.w, now = bnNowFn(), who = bnWho(c), hits = want ? who.filter(want) : [], open = BNU.open.has(x.i);
  const line = want ? hits.concat(who.filter((y) => !want(y))) : who, more = line.length - BN_FACES;
  const when = w.sure ? (w.s <= now ? `On NA now, until ${esc(bnDate(w.e))}` : `${esc(bnDate(w.s, true))} <small>${bnIn(w.s)}</small>`) : `<i>around</i> ${esc(bnDate(w.s, true))} <small>${bnIn(w.s)}</small>`;
  // looking for someone: the first day each of them is on
  const first = (y) => w.s + Math.min(...c.b.filter((b) => b[2].includes(y.no)).map((b) => b[0])) * BN_DAY;
  return `<li class="bn-c${open ? " open" : ""}${w.sure ? " sure" : ""}" data-i="${x.i}">
    <button type="button" class="bn-h" data-action="bn-open" data-i="${x.i}" aria-expanded="${open}">
      <span class="bn-t"><b${/[\u3040-\u30ff\u3400-\u9fff]/.test(c.n) ? ' lang="ja"' : ""}>${esc(c.n)}</b><span class="bn-w">${when}</span></span>
      <span class="bn-tags">${w.sure ? `<span class="bn-tag ok">Announced</span>` : ""}${who.some((y) => y.nu) ? `<span class="bn-tag nu">${plural(who.filter((y) => y.nu).length, "new servant")}</span>` : ""}${c.k === "jp" ? `<span class="bn-tag">May skip NA</span>` : ""}</span></button>
    <div class="bn-f">${line.slice(0, BN_FACES).map((y) => bnFace(y, want && want(y))).join("")}${more > 0 ? `<span class="bn-more">+${more}</span>` : ""}</div>
    ${hits.length ? `<p class="bn-hit">${hits.slice(0, 4).map((y) => `<b>${esc(y.n)}</b> ${w.sure ? "from" : "around"} ${esc(bnDate(first(y)))}`).join(" · ")}${hits.length > 4 ? " · and " + (hits.length - 4) + " more" : ""}</p>` : ""}
    ${open ? `<div class="bn-o">${c.i ? `<img class="bn-pic" src="https://static.atlasacademy.io/JP/SummonBanners/img_summon_${c.i}.png" alt="JP's banner" width="1344" height="576" loading="lazy" decoding="async">` : ""}
      <p class="bn-jp">On JP it ran from ${esc(bnDate(c.s * BN_DAY, true))} to ${esc(bnDate(c.e * BN_DAY, true))}${c.j && c.j !== c.n ? `: <span lang="ja">${esc(c.j)}</span>` : ""}.${c.gs ? ` It also had ${plural(c.gs, "guaranteed summon")} for paid Saint Quartz.` : ""}${c.k === "jp" ? " It went with something in Japan, and NA has skipped most of those." : ""}</p>
      ${S.readOnly ? "" : `<p class="bn-acts"><button type="button" class="btn sm" data-action="bp-plan" data-k="${esc(bpKey(c))}"${hits.length ? ` data-no="${hits[0].no}"` : ""}>Plan quartz for this</button><button type="button" class="btn ghost sm" data-action="bp-cal" data-k="${esc(bpKey(c))}">Add to calendar</button></p>`}
      ${bnDaysHTML(x, want)}</div>` : ""}</li>`;
}
function bnResultsHTML() {
  const want = bnWant(), list = bnList().filter((x) => !want || bnWho(x.c).some(want));
  if (!list.length) return `<p class="tr-none">${BNU.show === "guests" && !bnGuests().size ? "You have no Guests from the game yet. Add the servants you hope to summon as Guests, and their banners show here." : "No campaign NA still has to get has " + (BNU.q ? "“" + esc(BNU.q) + "”" : "them") + " on rate-up. JP may not have brought them back yet."}</p>`;
  let m = "", h = "";
  list.forEach((x) => { const k = bnMonth(Math.max(x.w.s, bnNowFn())); if (k !== m) { h += (m ? "</ul>" : "") + `<h3 class="bn-m">${esc(k)}</h3><ul class="bn-l">`; m = k; } h += bnCardHTML(x, want); });
  return `<p class="bn-n" role="status">${plural(list.length, "campaign")}${want ? " with " + (BNU.q ? "“" + esc(BNU.q) + "”" : BNU.show === "new" ? "new servants" : "your Guests") : ""}</p>` + h + "</ul>";
}
function bnModeHTML() {
  return `<div class="sv-mode" id="bn-mode"><div class="seg sv-mode-seg" role="group" aria-label="Simulator or upcoming banners"><button type="button" data-action="bn-home" data-v="0" aria-pressed="${!BNU.on}">Simulator</button><button type="button" data-action="bn-home" data-v="1" aria-pressed="${BNU.on}">Upcoming banners</button></div></div>`;
}
function bnHTML() {
  const e = BN.err || [], f = (v, t) => `<button type="button" data-action="bn-show" data-v="${v}" aria-pressed="${BNU.show === v}">${t}</button>`;
  return `<section class="bn" aria-label="Upcoming banners">
    <p class="csx-lead">What JP has had and NA hasn't, with the date NA should get it. The dates are estimates until NA announces them${e.length === 3 ? `: on past events, half were within ${plural(e[0], "day")} and nine in ten within ${e[2]}` : ""}. NA can change or skip a banner.</p>
    <div class="bn-bar"><input type="search" class="bn-q" data-bn-q placeholder="Search for a servant" aria-label="Search for a servant" value="${esc(BNU.q)}" autocomplete="off"><div class="seg" role="group" aria-label="Which campaigns">${f("all", "All")}${f("new", "New servants")}${f("guests", "Your Guests")}</div></div>
    <div id="bn-results">${bnResultsHTML()}</div>
    <p class="sms-note">From Atlas Academy's JP data. English names are translations until NA gives its own.${liveOn() ? "" : ` Live updates are off, so announced dates don't show. <button type="button" class="linkish" data-action="live-on">Turn them on</button>`}</p></section>`;
}
const bnRedraw = () => { const r = document.getElementById("bn-results"); if (r) r.innerHTML = bnResultsHTML(); };
const renderSummon90 = renderSummon;
renderSummon = function () {
  const el = document.getElementById("summoning");
  if (!el || !bnCan() || S.tab !== "summon" || S.dbState !== "ok" || !S.loaded.servants || MG.step === 3) return renderSummon90.apply(this, arguments);
  if (!BNU.on) { const r = renderSummon90.apply(this, arguments); el.insertAdjacentHTML("afterbegin", bnModeHTML()); return r; }
  const q = document.activeElement && document.activeElement.dataset && document.activeElement.dataset.bnQ != null;
  el.innerHTML = bnModeHTML() + bnHTML();
  if (q) { const i = el.querySelector("[data-bn-q]"), v = i.value; i.focus({preventScroll: true}); i.value = ""; i.value = v; }
};
const renderChrome90 = renderChrome;
renderChrome = function () { if (S.tab !== "summon") BNU.on = false; return renderChrome90.apply(this, arguments); };
// NA's dates arrive with Home's data
const hbPaint90 = hbPaint, liveRefresh90 = liveRefresh;
hbPaint = function () { const r = hbPaint90.apply(this, arguments); if (BNU.on) bnRedraw(); return r; };
liveRefresh = function () { const r = liveRefresh90.apply(this, arguments); if (BNU.on && !liveBusy) bnRedraw(); return r; };

document.addEventListener("click", (e) => {
  const t = e.target.closest && e.target.closest('[data-action^="bn-"]'); if (!t || !bnCan()) return;
  const a = t.dataset.action, i = Number(t.dataset.i);
  if (a === "bn-home") {
    BNU.on = t.dataset.v === "1";
    if (S.tab !== "summon") { S.tab = "summon"; renderChrome(); renderAll(); window.scrollTo({top: 0}); } else renderSummon();
    if (BNU.on) { liveCheck(false); hbLoad(false); }
    const p = document.querySelector(`#bn-mode [data-v="${BNU.on ? 1 : 0}"]`); if (p) p.focus({preventScroll: true});
    return;
  }
  if (a === "bn-show") { BNU.show = t.dataset.v; document.querySelectorAll('[data-action="bn-show"]').forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.v === BNU.show))); bnRedraw(); return; }
  const set = a === "bn-open" ? BNU.open : a === "bn-all" ? BNU.all : null; if (!set) return;
  if (set.has(i)) set.delete(i); else set.add(i);
  bnRedraw();
  const b = document.querySelector(`#bn-results [data-action="${a}"][data-i="${i}"]`); if (b) b.focus({preventScroll: true});
});
document.addEventListener("input", (e) => { const t = e.target; if (t && t.dataset && t.dataset.bnQ != null) { BNU.q = t.value.slice(0, 60); bnRedraw(); } });
// (a banner picture that can't be loaded goes away)
document.addEventListener("error", (e) => { const t = e.target; if (t && t.classList && t.classList.contains("bn-pic")) t.remove(); }, true);

// for the tests: the campaigns with their dates, and a stand-in clock
window.__fgiBanners = {list: () => bnList().map((x) => ({i: x.i, n: x.c.n, s: x.w.s, e: x.w.e, sure: x.w.sure, ev: x.c.ev || 0, who: bnWho(x.c).map((y) => y.no)})), data: () => BN,
  setNow: (s) => { bnNowFn = s == null ? () => Date.now() / 1000 : () => s; bnRedraw(); }, wiki: (ev) => { HB.wiki = Object.assign({}, HB.wiki || {}, {ev: ev}); bnRedraw(); }, live: (ev) => { live.data = Object.assign({sv: [], ce: [], ba: []}, live.data || {}, {ev: ev}); bnRedraw(); }};
