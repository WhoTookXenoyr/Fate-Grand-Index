/* ================= Interludes and Rank Up Quests (item 15 of the road to 1.0, approved by Noyr on 2 Jan 2027) =================
   "A checklist per servant, with what each quest unlocks and who's ready for one now."
   - The quests are in a file of ours (tools/fetch_svt_quests.py says what a record holds), fetched when something needs it.
     What one unlocks is in the servant data: the skill or Noble Phantasm it gives carries its number ("q").
   - A page of its own ("interludes") for your list, and a part on a servant's page after Bond Level; in Past Chaldea and on
     somebody else's list the same part, without ticks.
   - Ready means: everything the game asks for is there. Ascension from the level (ascDone), Bond Level, the quests before it
     from your ticks, and the chapter from your place on the Story page (without a place, chapters aren't held against you).
     With two of the same servant, the one who's furthest counts.
   - Your ticks are quest numbers in IQ_KEY, one list for each Chaldea, synced (EXTRA_KEYS.squests) and in backups
     (settings.squests). Ticking one ticks the same servant's quests it needs, unticking one unticks those that need it.
   - If your page still shows the skill or Noble Phantasm from before the quest, ticking it switches that to the upgraded
     one, so the calculators count it. The other way around nothing is touched. */
const IQ_FILES = @@svtquestfiles@@, IQ_V = 1, IQ_KEY = "spirit-origin-list:v1:squests", IQ_VIEW = "spirit-origin-list:v1:squestview", IQ_STEP = 40;
const IQ_SHOW = [["ready", "Ready now"], ["near", "One step away"], ["todo", "All to do"], ["done", "Done"]];
const IQ_KINDS = [["", "All quests"], ["i", "Interludes"], ["r", "Rank Up Quests"]], IQ_GETS = [["", "Any reward"], ["sk", "A skill"], ["np", "A Noble Phantasm"], ["sq", "Saint Quartz"]];
const IQ_SORT = [["lv", "Highest level"], ["bond", "Highest Bond"], ["new", "Newest quests"], ["r", "Rarest first"], ["n", "Name"]];
const IQ = Object.assign({q: "", show: "ready", k: "", get: "", cls: "", sort: "lv", n: IQ_STEP, data: null, err: false, was: false},
  (() => { let v = {}; try { v = JSON.parse(lsGet(IQ_VIEW) || "{}") || {}; } catch (e) {} const ok = (l, x, d) => l.some((y) => y[0] === x) ? x : d;
    return {show: ok(IQ_SHOW, v.show, "ready"), k: ok(IQ_KINDS, v.k, ""), get: ok(IQ_GETS, v.get, ""), sort: ok(IQ_SORT, v.sort, "lv"), cls: CLASSES.includes(v.cls) ? v.cls : ""}; })());
const iqViewSave = () => lsSet(IQ_VIEW, JSON.stringify({show: IQ.show, k: IQ.k, get: IQ.get, sort: IQ.sort, cls: IQ.cls}));

/* ---------- the quests ---------- */
let iqAsk = null;
// {by: Map(quest → record), of: Map(collection number → their quests, in order)}
function iqData() {
  if (IQ.data) return Promise.resolve(IQ.data);
  if (!iqAsk) iqAsk = (async () => {
    const r = RG.id === "jp" ? "jp" : "na", site = location.protocol === "file:" ? "https://fategrandindex.com/" : "", newest = "data/svtquests-" + r + ".json";
    let d = null;
    for (const u of site ? [newest] : [IQ_FILES[r], newest]) {
      if (!u || d) continue;
      try { const x = await fetch(site + u); if (x.ok) d = await x.json(); } catch (e) {}
    }
    if (!d || d.v !== IQ_V || !Array.isArray(d.q)) throw new Error("no interludes");
    const of = new Map(); d.q.forEach((q) => { const l = of.get(q.s); if (l) l.push(q); else of.set(q.s, [q]); });
    return (IQ.data = {by: new Map(d.q.map((q) => [q.id, q])), of: of});
  })().finally(() => { iqAsk = null; });
  return iqAsk;
}
function iqLoad() { IQ.err = false; iqData().catch(() => { IQ.err = true; }).then(iqDraw); }
// what a quest gives: [{k: "sk" or "np", i: which skill, v: which version, to: it, from: the one before (none: it's new)}]
let iqGiveMap = null;
function iqGives(id) {
  if (!iqGiveMap) {
    iqGiveMap = new Map();
    const add = (k, i, x) => { if (x) (x.u || []).concat(x).forEach((v, n, l) => { if (v.q) { const o = {k: k, i: i, v: n, to: v, from: l[n - 1] || null}, had = iqGiveMap.get(v.q); if (had) had.push(o); else iqGiveMap.set(v.q, [o]); } }); };
    ATLAS_S.forEach((a) => { (a.sk || []).forEach((k, i) => add("sk", i, k)); add("np", 0, a.np); });
  }
  return iqGiveMap.get(id) || [];
}
const iqTitle = (q) => q.k === "r" ? "Rank Up Quest" + (q.i > 1 ? " " + q.i : "") : q.k === "o" ? "Spirit Origin Release Quest" : q.n || "Interlude " + q.i;

/* ---------- your ticks ---------- */
const iqIds = (l) => new Set((Array.isArray(l) ? l : []).filter((x) => Number.isInteger(x) && x > 0).sort((a, b) => a - b));
function iqParse(raw) { try { return iqIds(JSON.parse(raw || "[]")); } catch (e) { return new Set(); } }
let iqRaw = null, iqSet = new Set();
function iqDone() { const r = lsGet(IQ_KEY); if (r !== iqRaw) { iqRaw = r; iqSet = iqParse(r); } return iqSet; }
const iqState = () => [...iqDone()];
function iqPut(l) { try { localStorage.setItem(IQ_KEY, JSON.stringify([...iqIds([...l])])); return true; } catch (e) { toast("This browser couldn't save that: its storage is full or off."); return false; } }
EXTRA_KEYS.squests = IQ_KEY; EXTRA_BY_KEY.set(IQ_KEY, "squests");
EXTRA_MERGE.squests = (mine, theirs) => JSON.stringify([...iqIds([...iqParse(mine), ...iqParse(theirs)])]);

/* ---------- who's ready ---------- */
// has your story cleared what the quest asks for? (Ordeal Call's own quests are under another number there)
function iqStory(q) {
  const p = stPos(); if (!p || !q.w) return true;
  const i = chIdx(q.w === 401 ? 400 : q.w), at = chIdx(p.w); if (i < 0 || at < 0) return true;
  return at > i || !!q.sec && at === i && p.q > q.sec;
}
// what's still missing for quest q with servant s: [{t: "asc" | "bond" | "story" | "pre", v, have}]
function iqNeeds(q, s, done) {
  const a = atlasOf(s), out = [], asc = ascDone(s, a), bond = Math.floor(num(s.bond) || 0);
  if (q.asc > asc) out.push({t: "asc", v: q.asc, have: asc, lv: ascCaps(a)[q.asc - 1]});
  if (q.bond > bond) out.push({t: "bond", v: q.bond, have: bond});
  if (!iqStory(q)) out.push({t: "story", v: q.w, sec: q.sec});
  (q.pre || []).forEach((id) => { if (!done.has(id)) out.push({t: "pre", v: id}); });
  return out;
}
// of two of the same servant, the one with the least in the way
const iqLeast = (q, l, done) => l.map((s) => iqNeeds(q, s, done)).reduce((b, x) => x.length < b.length ? x : b);
// your servants with quests, each once: [{a, s: the one to show, all, qs}]
function iqMine() {
  const m = new Map();
  owned().forEach((s) => { const a = s.custom ? null : atlasOf(s), qs = a && IQ.data.of.get(a.no); if (!qs) return; const o = m.get(a.no); if (o) o.all.push(s); else m.set(a.no, {a: a, all: [s], qs: qs}); });
  return [...m.values()].map((o) => Object.assign(o, {s: o.all.reduce((b, x) => (num(x.level) || 1) > (num(b.level) || 1) ? x : b)}));
}
// everything that could be done today, one after the other (a Rank Up Quest that waits for another one counts once that one does)
function iqAll(mine) {
  const d = new Set(iqDone()), out = [];
  for (let more = true; more;) { more = false; mine.forEach((m) => m.qs.forEach((q) => { if (!d.has(q.id) && !iqLeast(q, m.all, d).length) { d.add(q.id); out.push(q.id); more = true; } })); }
  return out;
}

/* ---------- ticking ---------- */
// the skills and Noble Phantasm on your page go up to what the quests give; gives back how to undo it, and what changed
function iqSwitch(ids) {
  const undo = [], names = [], again = (s, f) => () => { const x = S.servants.find((y) => y.id === s.id); if (x) f(x); }; // (saving makes new objects of them)
  ids.forEach((id) => { const q = IQ.data.by.get(id), g = q && iqGives(id); if (!g || !g.length) return;
    owned().forEach((s) => { const a = s.custom ? null : atlasOf(s); if (!a || a.no !== q.s) return;
      g.forEach((x) => {
        if (x.k === "sk") { const vs = skVersions(a, x.i), at = guessIdx(vs, (skInfos(s, skSetIdx(s)) || [])[x.i]); if (vs && at >= 0 && at < x.v) { switchSkill(s, x.i, x.v); undo.push(again(s, (y) => switchSkill(y, x.i, at))); names.push(x.to.n); } return; }
        const vs = npVersions(a); if (!vs) return;
        const T = npEnsure(s), vi = npVi(s, T), at = npGuess(vs, T.v[vi], s, vi); if (at >= 0 && at < x.v) { switchNp(s, x.v); undo.push(again(s, (y) => switchNp(y, at))); names.push(x.to.n); }
      });
    }); });
  return {undo: () => undo.reverse().forEach((f) => f()), names: names};
}
function iqTick(id, on) {
  if (S.readOnly || !IQ.data) return;
  const d = new Set(iqDone()), by = IQ.data.by, q = by.get(id), was = new Set(d), el = document.activeElement, fid = el && el.dataset && el.dataset.iq === String(id) ? el.id : ""; if (!q) return;
  if (on) { const add = (x) => { if (d.has(x.id)) return; d.add(x.id); (x.pre || []).forEach((i) => { const p = by.get(i); if (p && p.s === q.s) add(p); }); }; add(q); }
  else { const cut = (x) => { d.delete(x.id); IQ.data.of.get(q.s).forEach((y) => { if (d.has(y.id) && (y.pre || []).includes(x.id)) cut(y); }); }; cut(q); }
  if (!iqPut(d)) { iqDraw(); return; }
  const now = [...d].filter((x) => !was.has(x)), more = on ? now.length - 1 : was.size - d.size - 1, sw = on ? iqSwitch(now) : null;
  iqDraw();
  const back = fid && sw && sw.names.length && document.getElementById(fid); if (back) back.focus({preventScroll: true}); // (switching a skill takes the focus to its switch)
  const say = [sw && sw.names.length ? `${sw.names.join(" and ")} ${sw.names.length > 1 ? "are" : "is"} on their page now.` : "", more > 0 ? on ? `The ${more === 1 ? "quest" : more + " quests"} before it ${more === 1 ? "is" : "are"} ticked too.` : `The ${more === 1 ? "quest" : more + " quests"} after it ${more === 1 ? "isn't" : "aren't"} ticked anymore either.` : ""].filter(Boolean).join(" ");
  if (on && (IQ.show !== "done" || say)) toastAction(`${iqTitle(q)} is done. ${say}`.trim(), "Undo", () => { iqPut(was); if (sw) sw.undo(); iqDraw(); });
  else if (say) toast(say);
}
function iqTickAll(ids) {
  if (S.readOnly || !ids.length) return;
  const was = new Set(iqDone()); if (!iqPut([...was, ...ids])) return;
  const sw = iqSwitch(ids); iqDraw();
  toastAction(`${plural(ids.length, "quest")} ticked. Untick the ones you haven't done under Done.`, "Undo", () => { iqPut(was); sw.undo(); iqDraw(); });
}

/* ---------- one quest ---------- */
const iqChapter = (w) => { const c = STORY_BY.get(w === 401 ? 400 : w); return c ? c.n : "a later chapter"; };
function iqPre(id, no) { const q = IQ.data.by.get(id), a = q && q.s !== no ? ATLAS_BY_NO.get(q.s) : null; return q ? (a ? a.n + "'s " : "") + iqTitle(q) : "an earlier quest"; }
function iqAsks(q) {
  return [q.asc ? "Ascension " + q.asc : "", q.bond ? "Bond " + q.bond : "", q.w ? (q.sec ? "partway through " : "") + iqChapter(q.w) : ""].concat((q.pre || []).map((i) => iqPre(i, q.s))).filter(Boolean);
}
const iqNeedText = (x, q) => x.t === "asc" ? `Ascension ${x.v} <small>(past Lv ${x.lv})</small>` : x.t === "bond" ? `Bond ${x.v} <small>(now ${x.have})</small>` : x.t === "story" ? `${x.sec ? "Get further in" : "Clear"} ${esc(iqChapter(x.v))}` : `${esc(iqPre(x.v, q.s))} first`;
function iqGiveHTML(q) {
  const l = iqGives(q.id).map((g) => {
    const np = g.k === "np", nm = (x) => x.n + (np && x.k ? " " + x.k : ""), same = g.from && nm(g.from) === nm(g.to);
    return `<span class="iq-g">${np ? `<i class="iq-np c-${g.to.cd === "A" ? "arts" : g.to.cd === "Q" ? "quick" : "buster"}" aria-hidden="true">NP</i>` : icHTML(g.to.ic, "iq-ic")}<span><small>${np ? "Noble Phantasm" : "Skill " + (g.i + 1)}${g.from ? "" : ", new"}</small><b>${esc(nm(g.to))}</b>${g.from ? `<small>${same ? "stronger than before" : "was " + esc(nm(g.from))}</small>` : ""}</span></span>`;
  });
  if (q.k === "o") l.push(`<span class="iq-g"><span><b>Their hidden Ascension art</b></span></span>`);
  if (q.sq) l.push(`<span class="iq-g sq" title="${q.sq} Saint Quartz"><img src="${esc(SQ_PIC)}" alt="Saint Quartz" loading="lazy" decoding="async"><b>×${q.sq}</b></span>`);
  return l.join("") || `<span class="iq-g"><small>Only the story</small></span>`;
}
// (need: what's missing, null without ticks: then it says everything the quest asks for)
function iqRowHTML(q, need, who) {
  const done = !!need && iqDone().has(q.id), ready = !!need && !done && !need.length, id = (who || "iq") + "-" + q.id, asks = iqAsks(q);
  const kind = q.k === "i" ? "Interlude" + (q.n ? " " + q.i : "") : "", lv = q.lv && q.lv !== "0" ? "Lv " + esc(q.lv) : "";
  const since = q.k === "r" && q.from && Date.now() / 1000 - q.from < 120 * 86400 ? `<em class="iq-new">New</em>` : "";
  return `<li class="iq-q${done ? " done" : ready ? " ready" : ""}">${need ? `<input type="checkbox" id="${id}" data-iq="${q.id}"${done ? " checked" : ""} aria-label="${esc(iqTitle(q))} is done">` : ""}
    <div class="iq-m"><p class="iq-t"><a href="#quest/${q.id}" data-qst="${q.id}"><b${/[\u3040-\u9fff]/.test(q.n || "") ? ' lang="ja"' : ""}>${esc(iqTitle(q))}</b></a>${since}<small>${[kind, q.ap + " AP", lv].filter(Boolean).join(" · ")}</small></p>
      <p class="iq-s">${done ? "Done" : ready ? "Ready now" : need ? "Needs " + need.map((x) => `<span>${iqNeedText(x, q)}</span>`).join(", ") : asks.length ? "Needs " + esc(asks.join(", ")) : "Nothing to clear first"}</p></div>
    <div class="iq-gs">${iqGiveHTML(q)}</div></li>`;
}

/* ---------- the page ---------- */
function iqHeadHTML(mine) {
  const d = iqDone(); let n = 0, done = 0, ready = 0, sq = 0, who = 0;
  mine.forEach((m) => { let r = 0; m.qs.forEach((q) => { n++; if (d.has(q.id)) done++; else if (!iqLeast(q, m.all, d).length) { r++; sq += q.sq || 0; } }); ready += r; if (r) who++; });
  const box = (v, t, c) => `<div class="${c || ""}"><b>${v}</b><span>${t}</span></div>`;
  return `<h2>Interludes and Rank Ups</h2><div class="iq-sum">${box(fmt(ready), ready ? `ready now, for ${plural(who, "servant")}` : "ready now", "on")}${box(fmt(sq), "Saint Quartz from those")}${box(`${fmt(done)}<small>/${fmt(n)}</small>`, "done")}</div>
    ${stPos() ? "" : `<p class="iq-note">Chapters aren't checked yet, because the site doesn't know where you are in the story. <button type="button" class="linkish" data-action="tab" data-tab="story">Set it on the Story page</button></p>`}`;
}
const iqFits = (q) => (!IQ.k || (IQ.k === "r" ? q.k === "r" : q.k !== "r")) && (!IQ.get || (IQ.get === "sq" ? !!q.sq : iqGives(q.id).some((g) => g.k === IQ.get)));
// the servants with something to show, each with [quest, what it needs]
function iqFound(mine) {
  const d = iqDone(), w = nname(IQ.q), has = (t) => nname(t).includes(w), out = [];
  mine.forEach((m) => {
    if (IQ.cls && m.a.c !== IQ.cls) return;
    const all = !w || has(m.s.name) || has(m.a.n);
    const l = m.qs.filter((q) => iqFits(q) && (all || has(iqTitle(q)) || iqGives(q.id).some((g) => has(g.to.n)))).map((q) => [q, iqLeast(q, m.all, d)])
      .filter(([q, need]) => IQ.show === "done" ? d.has(q.id) : !d.has(q.id) && (IQ.show === "todo" || (IQ.show === "ready" ? !need.length : need.length === 1)));
    if (l.length) out.push({m: m, l: l});
  });
  const lv = (x) => num(x.m.s.level) || 1, bond = (x) => num(x.m.s.bond) || 0, from = (x) => Math.max(...x.l.map(([q]) => q.from || 0)), nm = (x, y) => x.m.a.n.localeCompare(y.m.a.n);
  return out.sort({lv: (x, y) => lv(y) - lv(x) || y.m.a.r - x.m.a.r || nm(x, y), bond: (x, y) => bond(y) - bond(x) || lv(y) - lv(x) || nm(x, y), new: (x, y) => from(y) - from(x) || nm(x, y), r: (x, y) => y.m.a.r - x.m.a.r || lv(y) - lv(x) || nm(x, y), n: nm}[IQ.sort]);
}
function iqListHTML(mine) {
  const L = iqFound(mine), n = L.reduce((t, x) => t + x.l.length, 0), plain = !IQ.q.trim() && !IQ.k && !IQ.get;
  if (!L.length) return `<p class="iq-none">${IQ.q.trim() || IQ.k || IQ.get || IQ.cls ? "Nothing here matches." : {ready: "Nobody is ready for a new quest right now. One step away shows who's close.", near: "Nobody is one step away.", todo: "Everything is done.", done: "Nothing is ticked yet."}[IQ.show]}</p>`;
  // (for the first time here, when most of these were done long ago)
  const all = IQ.show === "ready" && plain ? iqAll(L.map((x) => x.m)) : [];
  return `<div class="iq-count"><p>${plural(n, "quest")} for ${plural(L.length, "servant")}</p>${all.length > 1 ? `<button type="button" class="btn sm" data-iq-all title="Ticks these, and the quests that open once these are done">Tick everything they can do (${fmt(all.length)})</button>` : ""}</div>
    <div class="iq-list">${L.slice(0, IQ.n).map(({m, l}) => { const s = m.s; return `<section class="iq-sv" data-iq-no="${m.a.no}"><button type="button" class="iq-who" data-action="goto" data-id="${esc(s.id)}">${iconHTML(s, "")}<span><b>${nmHTML(s)}</b><small>${esc(m.a.c)} · Lv ${num(s.level) || 1} · Bond ${Math.floor(num(s.bond) || 0)}</small><small>${m.qs.filter((q) => iqDone().has(q.id)).length} of ${m.qs.length} done</small></span></button><ul>${l.map(([q, need]) => iqRowHTML(q, need)).join("")}</ul></section>`; }).join("")}</div>
    ${L.length > IQ.n ? `<button type="button" class="btn ghost" data-iq-more>Show more (${L.length - IQ.n} servants left)</button>` : ""}`;
}
function iqPageHTML() {
  if (S.readOnly) return `<section class="d-sec"><p class="iq-note">${VIEWING() ? "Finished quests aren't part of a shared roster. Go back to yours to see your own." : "Your list can't be changed right now."}</p></section>`;
  if (!IQ.data) return `<section class="d-sec"><h2>Interludes and Rank Ups</h2>${IQ.err ? `<p class="iq-note">The quests couldn't be loaded.</p><button type="button" class="btn sm" data-iq-retry>Try again</button>` : `<div class="skeleton" style="height:160px"></div>`}</section>`;
  const mine = iqMine(), sel = (k, name, pairs) => `<select data-iq-f="${k}" aria-label="${name}">${pairs.map((x) => `<option value="${esc(x[0])}"${IQ[k] === x[0] ? " selected" : ""}>${esc(x[1])}</option>`).join("")}</select>`;
  if (!mine.length) return `<section class="d-sec"><h2>Interludes and Rank Ups</h2><p class="iq-note">Every servant's Interludes and Rank Up Quests, with what each one unlocks and who's ready. Add your servants first, and they show up here.</p><button type="button" class="btn sm primary" data-action="tab" data-tab="servants">Go to Servants</button></section>`;
  const cls = CLASSES.filter((c) => mine.some((m) => m.a.c === c)); if (IQ.cls && !cls.includes(IQ.cls)) IQ.cls = "";
  return `<section class="d-sec iq-head">${iqHeadHTML(mine)}</section>
    <div class="iq-tools"><div class="seg" role="group" aria-label="Show">${IQ_SHOW.map((x) => `<button type="button" data-iq-show="${x[0]}" aria-pressed="${IQ.show === x[0]}">${x[1]}</button>`).join("")}</div>
      <input type="search" data-iq-q value="${esc(IQ.q)}" placeholder="Search a servant, quest or skill" aria-label="Search Interludes and Rank Ups" autocomplete="off">
      ${sel("k", "Kind", IQ_KINDS)}${sel("get", "Reward", IQ_GETS)}${sel("cls", "Class", [["", "All classes"]].concat(cls.map((c) => [c, c])))}${sel("sort", "Sort", IQ_SORT)}</div>
    <div class="iq-results">${iqListHTML(mine)}</div>`;
}
const iqBox = () => document.getElementById("interludes");
function iqRender() {
  const box = iqBox(); if (!box) return;
  const a = document.activeElement, d = a && box.contains(a) ? a.dataset : null, pos = d && d.iqQ != null ? [a.selectionStart, a.selectionEnd] : null;
  const f = !d ? "" : d.iqQ != null ? "[data-iq-q]" : d.iqShow ? `[data-iq-show="${d.iqShow}"]` : d.iqF ? `[data-iq-f="${d.iqF}"]` : d.iq ? `[data-iq="${d.iq}"]` : "";
  // (a quest that leaves the list when it's ticked: the focus goes to the one in its place)
  const at = d && d.iq ? [...box.querySelectorAll("[data-iq]")].indexOf(a) : -1;
  if (!IQ.data && !IQ.err && !S.readOnly) iqLoad();
  box.innerHTML = iqPageHTML();
  const boxes = box.querySelectorAll("[data-iq]"), el = f && box.querySelector(f) || at >= 0 && boxes[Math.min(at, boxes.length - 1)];
  if (el) { el.focus({preventScroll: true}); if (pos) try { el.setSelectionRange(pos[0], pos[1]); } catch (e) {} }
}

/* ---------- on a servant's page ---------- */
function iqSvBody(s, a) {
  if (!IQ.data) return IQ.err ? `<p class="iq-note">The quests couldn't be loaded.</p><button type="button" class="btn sm" data-iq-retry>Try again</button>` : `<div class="skeleton" style="height:70px"></div>`;
  const qs = IQ.data.of.get(a.no) || [], mine = !S.readOnly && !s.pcNo && !s.wish, d = iqDone(), all = mine ? owned().filter((x) => !x.custom && (atlasOf(x) || {}).no === a.no) : [];
  if (!qs.length) return `<p class="iq-note">${esc(a.n)} has no Interludes or Rank Up Quests on ${RGN}${a.h ? ": their upgrades come from the story" : " yet"}.</p>`;
  return `<ul class="iq-one">${qs.map((q) => iqRowHTML(q, mine && all.length ? iqLeast(q, all, d) : null, s.pcNo ? "iqp" : "iqs")).join("")}</ul>`;
}
function iqSvHTML(s) {
  const a = atlasOf(s); if (!a || s.custom || !a.no) return "";
  if (!IQ.data && !IQ.err) iqLoad();
  return `<section class="d-sec iq-sec" data-iq-sv="${a.no}"><h3>Interludes and Rank Ups</h3><div class="iq-b">${iqSvBody(s, a)}</div></section>`;
}
// everything that shows quests, after the file came in or a tick changed
function iqDraw() {
  if (S.tab === "interludes") iqRender();
  const put = (root, s) => { const b = root && root.querySelector(".iq-sec .iq-b"), a = b && s && atlasOf(s); if (!a) return; const x = document.activeElement, id = b.contains(x) && x.id; b.innerHTML = iqSvBody(s, a); const el = id && document.getElementById(id); if (el) el.focus({preventScroll: true}); };
  put(document.getElementById("dossier"), S.servants.find((x) => x.id === shownId()));
  if (!pcDlg.hidden) { const r = pcRec(); if (r) put(pcDlg, pcStand(r)); }
}

// (their page is drawn again when it's saved: the focus stays on the tick)
const renderDossier97 = renderDossier;
renderDossier = function () {
  const a = document.activeElement, id = a && a.dataset && a.dataset.iq && a.closest("#dossier") ? a.id : "", r = renderDossier97.apply(this, arguments);
  const el = id && document.activeElement !== a && document.getElementById(id); if (el) el.focus({preventScroll: true});
  return r;
};

/* ---------- the buttons ---------- */
let iqT = 0;
document.addEventListener("input", (e) => { const t = e.target; if (!t || !t.matches || !t.matches("[data-iq-q]")) return; IQ.q = t.value; IQ.n = IQ_STEP; clearTimeout(iqT); iqT = setTimeout(() => { const r = document.querySelector("#interludes .iq-results"); if (r && IQ.data) r.innerHTML = iqListHTML(iqMine()); }, 160); });
document.addEventListener("change", (e) => {
  const t = e.target; if (!t || !t.matches) return;
  if (t.matches("[data-iq]")) iqTick(Number(t.dataset.iq), t.checked);
  else if (t.matches("[data-iq-f]")) { IQ[t.dataset.iqF] = t.value; IQ.n = IQ_STEP; iqViewSave(); iqRender(); }
});
document.addEventListener("click", (e) => {
  const b = e.target.closest && e.target.closest("[data-iq-show], [data-iq-more], [data-iq-all], [data-iq-retry]"); if (!b) return; const d = b.dataset;
  if (d.iqShow) { IQ.show = d.iqShow; IQ.n = IQ_STEP; iqViewSave(); iqRender(); }
  else if (d.iqMore != null) { const n = IQ.n; IQ.n += IQ_STEP; iqRender(); const el = document.querySelectorAll("#interludes .iq-who")[n]; if (el) el.focus({preventScroll: true}); }
  else if (d.iqAll != null) iqTickAll(iqAll(iqFound(iqMine()).map((x) => x.m)));
  else { iqLoad(); iqDraw(); }
});

/* ---------- in the menu, after Craft Essences ---------- */
TABS.push("interludes");
UI_IC.interludes = '<path d="M6 3.5h9.5L19 7v13.5H6z"/><path d="M15 3.5V7.5h4"/><path d="M9 12.2l1.3 1.3 2.2-2.4M9 17l1.3 1.3 2.2-2.4M14.5 12.6h2M14.5 17.4h2"/>';
(function () {
  const ce = document.getElementById("tab-ces"), b = document.createElement("button");
  b.className = "tab"; b.setAttribute("role", "tab"); b.id = "tab-interludes"; b.dataset.action = "tab"; b.dataset.tab = "interludes"; b.setAttribute("aria-selected", "false");
  b.innerHTML = `<i class="tab-ic">${uiIcon("interludes")}</i><span class="tab-t">Interludes</span>`; b.title = "Interludes and Rank Up Quests";
  ce.after(b);
  const sec = document.createElement("section");
  sec.id = "view-interludes"; sec.setAttribute("aria-labelledby", "tab-interludes"); sec.hidden = true; sec.innerHTML = `<div id="interludes" class="iq"></div>`;
  document.getElementById("view-ces").after(sec);
  if ((location.hash || "").slice(1) === "interludes") S.tab = "interludes";
  FOOT_TABS.splice(FOOT_TABS.findIndex((x) => x[0] === "ces") + 1, 0, ["interludes", "Interludes"]);
  try { foot.innerHTML = footHTML(); renderFoot(); } catch (e) {}
})();
MT_TIPS.interludes = "These are your servants' own quests, Senpai. Tick what you've done, and I'll keep an eye on who's ready for the next one.";
const renderAll97 = renderAll;
renderAll = function () { const r = renderAll97.apply(this, arguments); if (S.tab === "interludes") iqRender(); return r; };
const renderChrome97 = renderChrome;
renderChrome = function () {
  const r = renderChrome97.apply(this, arguments), on = S.tab === "interludes", b = iqBox();
  if (b && on && (!IQ.was || !b.childElementCount)) iqRender(); else if (b && !on && IQ.was) b.innerHTML = "";
  IQ.was = on; return r;
};
const syncApply97 = syncApply;
syncApply = function (d) { const r = syncApply97.apply(this, arguments); if (r === "extras" && d.id === "squests") setTimeout(iqDraw, 0); return r; };
// for the tests
window.__fgiInterludes = {data: iqData, done: iqState, gives: (id) => iqGives(id).map((g) => [g.k, g.i, g.v, g.to.n, g.from && g.from.n]), merge: (a, b) => EXTRA_MERGE.squests(a, b),
  needs: (no, id) => iqLeast(IQ.data.by.get(id), iqMine().find((m) => m.a.no === no).all, iqDone())};
