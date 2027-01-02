/* ================= 0.98.3: Angel's Bazaar, in the JP Chaldea =================
   Item 8 of the road to 1.0 (Noyr approved the plan on 2 Jan 2027: "the daily material exchange, tied to your Materials
   page: trade these, you're short on those"). JP opened the Bazaar on 2 Aug 2026 with Azrael's Mausoleum: six trades a
   day, one material for another of the same rarity, one for one, each up to 5 times, new at 0:00 in Japan.
   - The trades come from our server (GET /api/bazaar, server/bazaar.js reads the game's official site, which gives a week
     at a time). The last answer is kept in BZ_DATA, so the page also works offline. The one-file version has no server and says so.
   - What helps is counted from the Materials page (matNeeds, evPref.have): give only what's spare after your own needs,
     take only what you're short on. The days are gone through in order, so a later day never counts what an earlier
     trade already used (bzPlan).
   - Marking a trade as made moves it in your materials and is remembered in BZ_KEY ({day: {"give>get": times}}, synced). */
const BZ_ON = RG.id === "jp", BZ_KEY = "spirit-origin-list:v1:bazaar", BZ_DATA = "spirit-origin-list:v1:bazaardata", BZ_MAX = 5;
const BZ_SITE = "https://news.fate-go.jp/info/azrael_mausoleum/";
if (BZ_ON && typeof EXTRA_KEYS !== "undefined") { EXTRA_KEYS.bazaar = BZ_KEY; EXTRA_BY_KEY.set(BZ_KEY, "bazaar"); }
const BZ = {was: false, busy: false, tried: 0, err: "", timer: 0, day: ""};
const bzNow = () => window.__bzNow || Date.now(); // (the tests set the clock)
const bzDay = (plus) => new Date(bzNow() + 9 * 3600e3 + (plus || 0) * 86400e3).toISOString().slice(0, 10);
const bzEnds = () => Date.parse(bzDay(1) + "T00:00:00+09:00");

/* ---------- the trades ---------- */
// only what has the right shape is used: days of [give, get], each an item number or a name we don't know yet
function bzClean(v) {
  const days = {}, ok = (x) => Number.isInteger(x) && x > 0 || typeof x === "string" && x.length > 0 && x.length <= 20;
  if (v && v.days && typeof v.days === "object") Object.keys(v.days).sort().forEach((d) => {
    if (!/^\d{4}-\d\d-\d\d$/.test(d) || !Array.isArray(v.days[d])) return;
    const l = v.days[d].filter((p) => Array.isArray(p) && p.length === 2 && p.every(ok)).slice(0, 12); if (l.length) days[d] = l;
  });
  return {at: num(v && v.at) || 0, days: days, src: v && /^https:\/\/news\.fate-go\.jp\//.test(v.src || "") ? v.src : BZ_SITE};
}
let bzData = (() => { try { return bzClean(JSON.parse(lsGet(BZ_DATA) || "{}")); } catch (e) { return bzClean(null); } })();
async function bzLoad(force) {
  if (!BZ_ON || !HOSTED || BZ.busy || !force && Date.now() - BZ.tried < (bzData.days[bzDay(1)] ? 3600e3 : 600e3)) return;
  BZ.busy = true; BZ.tried = Date.now(); BZ.err = "";
  try {
    const d = bzClean(await api("GET", "bazaar"));
    if (Object.keys(d.days).length) { bzData = d; lsSet(BZ_DATA, JSON.stringify(d)); }
    else BZ.err = "The official site couldn't be read just now.";
  } catch (e) { BZ.err = e && e.status === 0 ? "You're offline right now." : "The trades couldn't be loaded just now."; }
  BZ.busy = false;
  if (S.tab === "bazaar") bzRender(); else if (S.tab === "materials" && !(document.activeElement && document.activeElement.matches("#materials input"))) matRender();
}

/* ---------- what you traded ---------- */
let bzRaw = null, bzObj = {};
function bzState() {
  const r = lsGet(BZ_KEY);
  if (r !== bzRaw) { bzRaw = r; let v = null; try { v = JSON.parse(r || "{}"); } catch (e) {} bzObj = v && typeof v === "object" && !Array.isArray(v) ? v : {}; }
  return bzObj;
}
const bzId = (p) => p[0] + ">" + p[1];
const bzDone = (day, p) => { const d = bzState()[day]; return Math.min(BZ_MAX, Math.max(0, Math.round(num(d && typeof d === "object" && d[bzId(p)])) || 0)); };
// n more (or fewer) of today's trade: the materials move with it. Never more than you have.
function bzTrade(p, n) {
  evPrefFresh();
  const day = bzDay(), was = bzDone(day, p), [a, b] = p.map(String), have = (k) => matHave(k), put = (k, v) => { if (v > 0) evPref.have[k] = v; else delete evPref.have[k]; };
  n = Math.max(-was, Math.min(n, BZ_MAX - was, have(a))); if (!n) return 0;
  put(a, have(a) - n); put(b, Math.max(0, have(b) + n)); evPrefSave();
  const o = bzState(), from = bzDay(-7), d = Object.assign({}, o[day]);
  if (was + n) d[bzId(p)] = was + n; else delete d[bzId(p)];
  Object.keys(o).forEach((k) => { if (k < from) delete o[k]; });
  o[day] = d; bzRaw = JSON.stringify(o); lsSet(BZ_KEY, bzRaw);
  return n;
}

/* ---------- what's worth trading ---------- */
// every day from today on, each trade with how many help (n) and the numbers behind it, as they'd be by then
function bzPlan() {
  evPrefFresh(); matNeeds();
  const today = bzDay(), have = new Map(), h = (k) => have.has(k) ? have.get(k) : matHave(k);
  return Object.keys(bzData.days).filter((d) => d >= today).map((d) => ({d: d, list: bzData.days[d].map((p) => {
    const [a, b] = p.map(String), done = d === today ? bzDone(d, p) : 0, known = MAT_INFO.has(a) && MAT_INFO.has(b);
    const spare = Math.max(0, h(a) - matNeed(a)), short = Math.max(0, matNeed(b) - h(b)), n = known ? Math.min(BZ_MAX - done, spare, short) : 0;
    const r = {p: p, a: a, b: b, done: done, known: known, has: h(a), spare: spare, short: short, needs: matNeed(b), n: n};
    if (n) { have.set(a, h(a) - n); have.set(b, h(b) + n); }
    return r;
  })}));
}

/* ---------- the page ---------- */
const bzName = (k) => (MAT_INFO.get(k) || {n: k}).n.trim();
const bzIc = (k) => { const x = MAT_INFO.get(k); return x && x.ic ? `<img src="${esc(aimg(x.ic))}" alt="" loading="lazy" decoding="async">` : `<i class="bz-q" aria-hidden="true">?</i>`; };
const bzTier = (k) => { const t = (MAT_INFO.get(k) || {}).t; return t === "b" || t === "s" || t === "g" ? t : ""; };
const bzNm = (k) => MAT_INFO.has(k) ? esc(bzName(k)) : `<span lang="ja">${esc(k)}</span>`;
const bzDate = (d) => new Date(d + "T00:00:00Z").toLocaleDateString("en-GB", {weekday: "long", day: "numeric", month: "long", timeZone: "UTC"});
function bzLeft() { const m = Math.max(1, Math.round((bzEnds() - bzNow()) / 60e3)), h = Math.floor(m / 60); return h ? plural(h, "hour") + (m % 60 ? " " + (m % 60) + " min" : "") : m + " min"; }
function bzWhy(r) {
  const A = bzNm(r.a), B = bzNm(r.b);
  if (!r.known) return "This material is new, so the site can't count it yet.";
  if (r.n) return `You're ${fmt(r.short)} short on ${B} and can spare ${fmt(r.spare)} ${A}.`;
  if (r.done >= BZ_MAX) return "That's all 5 for today.";
  if (!r.needs) return matTo() === "none" && !MAT_SET.cs ? "" : `Nothing you're counting needs ${B}.`;
  if (!r.short) return `You have enough ${B}.`;
  return r.has ? `You're ${fmt(r.short)} short on ${B}, but you need your ${A} too.` : `You're ${fmt(r.short)} short on ${B}, but you have no ${A}.`;
}
function bzCard(r) {
  const side = (k, w) => `<div class="bz-s"><span class="bz-ic ${bzTier(k) ? "t-" + bzTier(k) : ""}">${bzIc(k)}</span><span><small>${w}</small><b>${bzNm(k)}</b>${MAT_INFO.has(k) ? `<small>you have ${fmt(matHave(k))}</small>` : ""}</span></div>`;
  const nm = esc(bzName(r.a)) + " for " + esc(bzName(r.b)), id = esc(bzId(r.p)), can = r.done < BZ_MAX && matHave(r.a) > 0;
  const why = bzWhy(r);
  return `<li class="bz-card${r.n ? " good" : ""}" data-bz="${id}">
    <div class="bz-pair">${side(r.a, "Give")}<i class="bz-ar" aria-hidden="true"></i>${side(r.b, "Get")}</div>
    ${why ? `<p>${why}</p>` : ""}
    ${S.readOnly || !r.known ? "" : `<div class="bz-do"><span class="bz-step" role="group" aria-label="${nm}: traded today"><button type="button" data-action="bz-n" data-id="${id}" data-v="-1" aria-label="One fewer: ${nm}"${r.done ? "" : " disabled"}>−</button><b>${r.done}/${BZ_MAX}</b><button type="button" data-action="bz-n" data-id="${id}" data-v="1" aria-label="Traded one: ${nm}"${can ? "" : " disabled"}>+</button></span>
      ${r.n ? `<button type="button" class="btn sm primary" data-action="bz-n" data-id="${id}" data-v="${r.n}" aria-label="I traded ${r.n}: ${nm}">I traded ${r.n}</button>` : ""}</div>`}</li>`;
}
const bzRow = (r) => `<li${r.n ? ` class="good"` : ""}><span class="bz-mini">${bzIc(r.a)}<i class="bz-ar" aria-hidden="true"></i>${bzIc(r.b)}</span><span><b>${bzNm(r.b)}</b><small>for ${bzNm(r.a)}</small></span>${r.n ? `<em title="${esc(bzWhy(r).replace(/<[^>]*>/g, ""))}">Trade ${r.n}</em>` : ""}</li>`;
function bzPageHTML() {
  const plan = bzPlan(), today = bzDay(), t = plan.find((x) => x.d === today), next = plan.filter((x) => x.d > today);
  const good = (x) => x.list.filter((r) => r.n).length, to = matTo(), filled = Object.keys(evPref.have).some((k) => MAT_INFO.has(k) && matHave(k) > 0);
  const counts = to === "plan" ? "your plans" : to === "none" ? (MAT_SET.cs ? "" : "nothing") : `every servant you have, with skills at ${to}/${to}/${to}`;
  const what = [counts, MAT_SET.cs ? "the rest of Class Score" : ""].filter(Boolean).join(" and ");
  const link = (s) => `<button type="button" class="linkish" data-action="tab" data-tab="materials">${s}</button>`;
  const empty = BZ.busy || HOSTED && !BZ.tried ? "Loading today's trades…" : !HOSTED ? "The trades come from the website, so this page needs the online version of Fate/Grand Index." : (BZ.err || "Today's trades aren't known yet.");
  const note = `<div class="bz-none" role="status"><p>${empty}</p>${BZ.busy || !HOSTED ? "" : `<button type="button" class="btn sm" data-action="bz-again">Try again</button>`}<a href="${esc(bzData.src)}" target="_blank" rel="noopener">See them on the official site (Japanese)</a></div>`;
  return `<section class="bz-hero"><h2>Angel's Bazaar</h2>
      <p>Six trades a day in Azrael's Mausoleum: one material for another, one for one, up to 5 times each. It opens once you've cleared The Beginning of After Time.</p>
      <p class="bz-left">New trades in <b>${bzLeft()}</b>, at ${new Date(bzEnds()).toLocaleTimeString("en-GB", {hour: "2-digit", minute: "2-digit"})} your time</p></section>
    <p class="bz-count">${filled ? `Counted for ${what}. ${link("Change it in Materials")}` : `Fill in how many materials you have, and this page says which trades help you. ${link("Open Materials")}`}</p>
    <section class="d-sec"><div class="sec-head"><h3>Today <small>${esc(bzDate(today))} in Japan${t ? " · " + (good(t) ? `${good(t)} of ${t.list.length} help you` : filled ? "nothing you need" : plural(t.list.length, "trade")) : ""}</small></h3></div>
      ${t ? `<ul class="bz-list">${t.list.map(bzCard).join("")}</ul>` : note}</section>
    ${next.length ? `<section class="d-sec"><div class="sec-head"><h3>Coming up <small>${next.some(good) ? "counted as if you make the earlier trades" : "the official site adds a week every Wednesday"}</small></h3></div>
      <div class="bz-days">${next.map((x) => `<section class="bz-day"><h4>${esc(bzDate(x.d))}</h4><ul>${x.list.map(bzRow).join("")}</ul></section>`).join("")}</div></section>` : t ? `<p class="bz-count">The next days aren't announced yet. The official site adds a week every Wednesday.</p>` : ""}
    <p class="bz-foot">The trades come from <a href="${esc(bzData.src)}" target="_blank" rel="noopener">the game's official site</a>, which can still change them. Marking a trade moves it in your Materials. The Bazaar is only on JP.</p>`;
}
function bzRender() {
  const box = document.getElementById("bazaar"); if (!box || !BZ_ON) return;
  const a = document.activeElement, k = a && box.contains(a) && a.dataset.id ? [a.dataset.id, a.dataset.v] : null;
  BZ.day = bzDay(); box.innerHTML = bzPageHTML();
  if (k) { const l = [...box.querySelectorAll("[data-action=bz-n]")].filter((x) => x.dataset.id === k[0] && !x.disabled), el = l.find((x) => x.dataset.v === k[1]) || l[0]; if (el) el.focus({preventScroll: true}); }
  // the minutes left, and a new day at midnight in Japan
  clearInterval(BZ.timer);
  BZ.timer = setInterval(() => {
    if (S.tab !== "bazaar") { clearInterval(BZ.timer); return; }
    if (document.hidden) return;
    if (bzDay() !== BZ.day) { bzRender(); bzLoad(); return; }
    const b = box.querySelector(".bz-left b"); if (b) b.textContent = bzLeft();
  }, 30e3);
}
document.addEventListener("click", (e) => {
  const b = e.target.closest && e.target.closest("#bazaar [data-action]"); if (!b || !BZ_ON) return;
  if (b.dataset.action === "bz-again") { bzLoad(true); bzRender(); return; }
  if (b.dataset.action !== "bz-n" || S.readOnly) return;
  // (a page left open past midnight: these were yesterday's)
  if (bzDay() !== BZ.day) { bzRender(); toast("It's a new day in Japan, so the trades changed."); return; }
  const p = (bzData.days[BZ.day] || []).find((x) => bzId(x) === b.dataset.id); if (!p) return;
  const n = bzTrade(p, Number(b.dataset.v)); bzRender();
  if (n > 1) toastAction(`Traded ${n} ${bzName(String(p[0]))} for ${n} ${bzName(String(p[1]))}.`, "Undo", () => { if (bzDay() === BZ.day) { bzTrade(p, -n); bzRender(); } });
});

/* ---------- in the menu, before Materials; only in the JP Chaldea ---------- */
if (BZ_ON) {
  TABS.push("bazaar");
  UI_IC.bazaar = '<path d="M4 9.5l1.6-5h12.8l1.6 5M5 11.5v9h14v-9"/><path d="M4 9.5c0 2.6 4 2.6 4 0 0 2.6 4 2.6 4 0 0 2.6 4 2.6 4 0 0 2.6 4 2.6 4 0z"/><path d="M9 16h6M13.2 14.2L15 16l-1.8 1.8"/>';
  const nav = document.querySelector("nav.tabs"), before = document.getElementById("tab-materials"), b = document.createElement("button");
  b.className = "tab"; b.setAttribute("role", "tab"); b.id = "tab-bazaar"; b.dataset.action = "tab"; b.dataset.tab = "bazaar"; b.setAttribute("aria-selected", "false");
  b.innerHTML = `<i class="tab-ic">${uiIcon("bazaar")}</i><span class="tab-t">Bazaar</span>`; b.title = "Angel's Bazaar";
  const navIn = before ? before.parentNode : nav; if (navIn) navIn.insertBefore(b, before || null);
  const sec = document.createElement("section");
  sec.id = "view-bazaar"; sec.setAttribute("aria-labelledby", "tab-bazaar"); sec.hidden = true; sec.innerHTML = `<div id="bazaar" class="bz"></div>`;
  const at = document.getElementById("view-materials"); if (at) at.before(sec); else document.querySelector(".shell").appendChild(sec);
  if ((location.hash || "").slice(1) === "bazaar") S.tab = "bazaar";
  if (typeof FOOT_TABS !== "undefined") {
    const i = FOOT_TABS.findIndex((x) => x[0] === "materials"); FOOT_TABS.splice(i >= 0 ? i : FOOT_TABS.length, 0, ["bazaar", "Bazaar"]);
    try { if (typeof foot !== "undefined" && foot) { foot.innerHTML = footHTML(); renderFoot(); } } catch (e) {}
  }
  if (typeof MT_TIPS !== "undefined") MT_TIPS.bazaar = "You can swap spare materials here, six trades a day. I'll point out the ones that help you, Senpai, if your Materials are filled in.";
  const renderAll93 = renderAll;
  renderAll = function () { const r = renderAll93.apply(this, arguments); try { if (S.tab === "bazaar") bzRender(); } catch (e) { console.error(e); } return r; };
  const renderChrome93 = renderChrome;
  renderChrome = function () {
    const r = renderChrome93.apply(this, arguments);
    try { const on = S.tab === "bazaar"; if (on && !BZ.was) { bzLoad(); bzRender(); } else if (S.tab === "materials") bzLoad(); BZ.was = on; } catch (e) { console.error(e); }
    return r;
  };
  // the Materials page says when one of today's trades helps
  const matPageHTML93 = matPageHTML;
  matPageHTML = function () {
    const h = matPageHTML93.apply(this, arguments);
    try {
      const t = bzPlan().find((x) => x.d === bzDay()), l = t ? t.list.filter((r) => r.n) : []; if (!l.length) return h;
      return `<p class="bz-hint">${bzIc(l[0].b)}<span><b>Angel's Bazaar</b> can help today: ${l.slice(0, 2).map((r) => `${r.n} ${bzNm(r.b)} for ${r.n} ${bzNm(r.a)}`).join(", and ")}${l.length > 2 ? `, and ${l.length - 2} more` : ""}.</span> <button type="button" class="linkish" data-action="tab" data-tab="bazaar">See today's trades</button></p>` + h;
    } catch (e) { console.error(e); return h; }
  };
  // (materials or trades changed on another device: shown when they arrive)
  if (typeof syncApply === "function") {
    const syncApply93 = syncApply;
    syncApply = function (d) { const r = syncApply93.apply(this, arguments); if (r === "extras" && d && (d.id === "bazaar" || d.id === "event") && S.tab === "bazaar") setTimeout(bzRender, 0); return r; };
  }
}
// for the tests
window.__fgiBazaar = {on: () => BZ_ON, plan: () => bzPlan(), state: () => JSON.parse(JSON.stringify(bzState())), give: (v) => { bzData = bzClean(v); bzRender(); }, render: () => bzRender()};
