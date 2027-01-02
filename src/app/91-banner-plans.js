/* ================= 0.99.6: Plans for the upcoming banners =================
   Number 6 of the road to 1.0: 90-banners.js knows which banners NA should get and when; here they reach the rest.
   - The Saint Quartz planner (66-quartz.js) can save for one: qpTargets asks bpTargets. Each servant of a campaign has their
     own day and their own share of the rate-up, so "who you want" decides both.
   - The calendar file (67-calendar.js) can have them: calUpcoming. They start unticked, since there are about 80. One keeps
     its id when NA announces it, so a newer file moves the estimate to the real day instead of adding it twice.
   - A Guest's page says when their next banners are (bpNextHTML, in the Guest box of renderDossier).
   Once NA's own data lists a rate-up (the same servants within BP_NEAR days of ours), that one counts and ours steps back;
   a plan made for ours goes on with NA's (bpAlias). */
const BP_NEAR = 10 * BN_DAY, BP_ROWS = 3;
const bpKey = (c) => "j:" + c.s + "-" + (c.i || 0);
const bpTied = (nos) => nos.slice().sort((a, b) => a - b).join(",");
// NA's own banners, now and announced
function bpLive() {
  try { return typeof live !== "undefined" && live.data && liveOn() ? hbCampaigns(hbEvents()).filter((b) => b.e > bnNowFn()) : []; } catch (e) { return []; }
}
// the rate-ups of a campaign still to plan for, and NA's banners that are some of its rate-ups
function bpSets(x, L) {
  const now = bnNowFn(), own = [], na = [];
  x.c.b.forEach((b) => {
    const s = x.w.s + b[0] * BN_DAY, e = s + b[1] * BN_DAY, id = bpTied(b[2]);
    const hit = L.find((y) => y.nos === id && Math.abs(y.b.s - s) <= BP_NEAR);
    if (hit) { na.push({b: hit.b, off: b[0]}); return; }
    if (x.w.sure && e <= now) return;
    // at: the day to have the quartz by (the last one, when it's on already); soon: an estimate that has passed
    own.push({nos: b[2], s: s, e: e, at: s > now ? s : x.w.sure ? e : now + 60, on: s <= now && x.w.sure, soon: s <= now && !x.w.sure});
  });
  return {own: own, na: na};
}
const bpLiveSets = () => bpLive().map((b) => ({b: b, nos: bpTied([...new Set((b.ft || []).filter((y) => !y.ce && y.no).map((y) => y.no))])})).filter((y) => y.nos);
// everyone on those rate-ups, each with their first one: who shares it decides the chance
function bpFeatured(sets, guests) {
  const by = new Map();
  sets.forEach((t) => {
    const l = t.nos.map(bnSv).filter((y) => y && y.r >= 3);
    l.forEach((y) => {
      const o = {n: y.n, r: y.r, no: y.no, at: t.at, on: t.on, soon: t.soon, share: l.filter((z) => z.r === y.r).length, guest: guests.has(y.no), nu: !!y.nu}, was = by.get(y.no);
      if (!was || o.at < was.at || (o.at === was.at && o.share < was.share)) by.set(y.no, o);
    });
  });
  return [...by.values()].sort((a, b) => b.guest - a.guest || b.nu - a.nu || b.r - a.r || a.at - b.at);
}
// the planner's list: {k, n, at, est, around, ft}, and which of NA's banners took over from which of ours
function bpTargets() {
  const out = [], alias = new Map(); if (!bnCan()) return {list: out, alias: alias};
  const L = bpLiveSets(), guests = bnGuests();
  bnList().forEach((x) => {
    const k = bpKey(x.c), t = bpSets(x, L), ft = bpFeatured(t.own, guests);
    if (t.na.length) alias.set(k, [...new Set(t.na.map((y) => y.b))]);
    if (ft.length) out.push({k: k, n: x.c.n, at: Math.min(...ft.map((y) => y.at)), est: !x.w.sure, around: true, jp: x.c.k === "jp", ft: ft});
  });
  return {list: out, alias: alias};
}

/* ---------- to the planner ---------- */
function bpPlan(k, no) {
  const st = qpState(); st.t = k; if (no) st.who = String(no); else delete st.who;
  qpSave(); BNU.on = false;
  if (S.tab !== "summon") { S.tab = "summon"; renderChrome(); renderAll(); } else renderSummon();
  const box = document.querySelector("#summoning .qp"); if (!box) return;
  box.scrollIntoView({behavior: "auto", block: "start"});
  const f = box.querySelector('[data-qp="sq"]'); if (f) f.focus({preventScroll: true});
}

/* ---------- a Guest's next banners ---------- */
// their number, also for one NA doesn't have yet (by name and class)
function bpNo(s) {
  const a = atlasOf(s); if (a) return a.no;
  if (s.custom || !bnCan()) return 0;
  const k = nick(s.name), hit = Object.keys(BN.sv).find((no) => nick(BN.sv[no][0]) === k && BN.sv[no][1] === s.cls);
  return hit ? Number(hit) : 0;
}
// [{k, n, s, e, at, on, soon, est, jp}], soonest first
function bpNext(no) {
  const now = bnNowFn(), L = bpLiveSets(), out = [];
  bpLive().forEach((b) => { if ((b.ft || []).some((y) => !y.ce && y.no === no)) out.push({k: qpBanKey(b), n: liveText(b.n), s: b.s, e: b.e, at: b.s > now ? b.s : b.e, on: b.s <= now}); });
  if (bnCan()) bnList().forEach((x) => {
    const t = bpSets(x, L).own.filter((y) => y.nos.includes(no)).sort((a, b) => a.at - b.at)[0];
    if (t) out.push({k: bpKey(x.c), n: x.c.n, s: t.s, e: t.e, at: t.at, on: t.on, soon: t.soon, est: !x.w.sure, jp: x.c.k === "jp"});
  });
  return out.sort((a, b) => !!b.on - !!a.on || a.s - b.s);
}
const bpWhen = (x) => x.on ? `On rate-up now, until ${esc(bnDate(x.e))}` : x.soon ? "Any day now" : `${x.est ? "Around " : ""}${esc(bnDate(x.s, true))} <small>${bnIn(x.s)}</small>`;
// your chance by then, once the planner knows what you have
function bpChance(k, no) {
  const st = qpState(); if (qpHave("sq") == null && qpHave("tix") == null && st.week == null && st.extra == null) return "";
  const T = qpTargets().find((x) => x.k === k), who = T && (T.ft || []).find((y) => y.no === no); if (!who) return "";
  const C = qpCalc(T, who, 1);
  return `<span class="bp-ch"><b>${smPct(C.ch * 100)}</b> with the ${fmt(C.sq)} Saint Quartz you'd have</span>`;
}
function bpNextHTML(s) {
  const a = atlasOf(s), no = bpNo(s); if (!no || (!bnCan() && !liveOn())) return "";
  const L = bpNext(no);
  if (!L.length) {
    // (nothing to say about someone who never has a rate-up: the story, an event or Friend Points bring them)
    if (!bnCan() || (a && (a.h || a.cn === 0 || a.r < 3))) return "";
    return `<div class="bp-next" data-bp="${esc(s.id)}"><p class="bp-t">Next banner</p><p class="bp-none">None that we know of. JP hasn't had one for them in the time NA still has to catch up on.</p></div>`;
  }
  const btn = (act, x, t) => `<button type="button" class="btn ghost sm" data-action="${act}" data-k="${esc(x.k)}" data-no="${no}" aria-label="${esc(t + ": " + x.n)}">${t}</button>`;
  const row = (x, i) => `<li><span class="bp-w"><b>${bpWhen(x)}</b><span>${esc(x.n)}${x.jp ? " · NA may skip this one" : ""}</span>${!S.readOnly && !i ? bpChance(x.k, no) : ""}</span>${S.readOnly ? "" : `<span class="bp-acts">${btn("bp-plan", x, "Plan quartz")}${x.k.startsWith("j:") ? btn("bp-cal", x, "Add to calendar") : ""}</span>`}</li>`;
  return `<div class="bp-next" data-bp="${esc(s.id)}"><p class="bp-t">Next banner${L.length > 1 ? "s" : ""}</p><ul>${L.slice(0, BP_ROWS).map(row).join("")}</ul>${L.length > BP_ROWS ? `<p class="bp-none">And ${L.length - BP_ROWS} more after that.</p>` : ""}</div>`;
}

/* ---------- the calendar ---------- */
// one campaign as a calendar item; an estimate takes whole days
function bpCalItem(x, L, guests) {
  const t = bpSets(x, L), w = x.w, who = bnWho(x.c), near = t.na.length ? Math.min(...t.na.map((y) => y.b.s - y.off * BN_DAY)) : 0;
  const s = w.sure ? w.s : near || w.s, est = !w.sure && !near, mine = who.filter((y) => guests.has(y.no));
  const day = (y) => bnDate(s + Math.min(...x.c.b.filter((b) => b[2].includes(y.no)).map((b) => b[0])) * BN_DAY);
  const nm = (y) => y.n + " (★" + y.r + ")", top = who.slice(0, 12);
  return {key: bpKey(x.c), uid: "fgi-banner-" + bpKey(x.c).slice(2), k: "banner", opt: true, est: est, gone: !t.own.length, mine: mine, t: x.c.n, n: x.c.n + (est ? " (expected)" : ""), s: s, e: s + (w.e - w.s), url: "",
    d: [est ? "NA hasn't announced this yet, so the days are an estimate" + (BN.err && BN.err.length === 3 ? " (nine in ten are within " + BN.err[2] + " days)" : "") + ". A newer file moves it to the real ones." : "", x.c.k === "jp" ? "NA may skip it." : "",
      mine.length ? "Your Guests: " + mine.slice(0, 12).map((y) => y.n + " from " + (est ? "around " : "") + day(y)).join(", ") + "." : "",
      "Rate-up: " + top.map(nm).join(", ") + (who.length > top.length ? " and " + (who.length - top.length) + " more" : "") + ". From Fate/Grand Index."].filter(Boolean).join(" ")};
}
// what NA's own data lists in full is under "Summoning campaigns" already, unless you had ticked ours: then it stays, with NA's days
function calUpcoming() {
  if (!bnCan()) return [];
  const L = bpLiveSets(), guests = bnGuests(), on = new Set(calPrefs().on || []);
  return bnList().map((x) => bpCalItem(x, L, guests)).filter((x) => !x.gone || on.has(x.key));
}

document.addEventListener("click", (e) => {
  const b = e.target.closest && e.target.closest('[data-action="bp-plan"], [data-action="bp-cal"]'); if (!b) return;
  if (b.dataset.action === "bp-plan") { bpPlan(b.dataset.k, b.dataset.no); return; }
  const x = calUpcoming().find((y) => y.key === b.dataset.k); if (!x) return;
  calSet({on: [...new Set((calPrefs().on || []).concat(x.key))].slice(-200)});
  const fn = calSlug(x.t) + ".ics"; calDownload([x], fn);
  toast(x.t + " is in " + fn + ". Open it to add it to your calendar.");
});
// NA's dates arrived: the open Guest and the planner follow (not while you're busy in the planner)
function bpFresh() {
  document.querySelectorAll("#dossier .bp-next").forEach((el) => { const s = S.servants.find((y) => y.id === el.dataset.bp), h = s && !el.contains(document.activeElement) ? bpNextHTML(s) : ""; if (h) el.outerHTML = h; });
  const q = document.querySelector("#summoning .qp"); if (q && !q.contains(document.activeElement)) qpRepaint(true);
}
const hbPaint91 = hbPaint, liveRefresh91 = liveRefresh;
hbPaint = function () { const r = hbPaint91.apply(this, arguments); bpFresh(); return r; };
liveRefresh = function () { const r = liveRefresh91.apply(this, arguments); if (!liveBusy) bpFresh(); return r; };
// for the tests
window.__fgiPlans = {next: (no) => bpNext(no), cal: () => calUpcoming(), plan: bpPlan, key: (i) => bpKey(BN.c[i]), picked: () => calPicked().length,
  guests: () => wished().map((s) => [s.id, bpNo(s), s.name]), live: (b) => { live.data = Object.assign({sv: [], ce: [], ev: []}, live.data || {}, {ba: b}); hbPaint(); },
  open: (id) => { S.tab = "servants"; S.selected = id; renderChrome(); renderAll(); }};
