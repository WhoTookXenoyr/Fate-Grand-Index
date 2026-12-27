/* Fate/Grand Librorum: the shelves, a servant's book, the story, skills and classes.
   Notes come from data.js (our own words). Pictures, profile facts and the story come from Atlas Academy when they're
   needed. Anything that gives the story away is locked to a chapter until you've read it. */
(() => {
"use strict";
const D = window.FGL_DATA, SV = D.servants, CH = D.chapters, ST = "https://static.atlasacademy.io/NA/", API = "https://api.atlasacademy.io/nice/NA/";
const BY = new Map(SV.map((s) => [s.n, s])), CHB = new Map(CH.map((c) => [String(c.id), c])), CL = new Map(D.classes.map((c) => [c.c, c]));
const COLOR = {saber: "#33579c", archer: "#97322b", lancer: "#1f7280", rider: "#7b4390", caster: "#3a6e43", assassin: "#4a4960", berserker: "#7a2646", shielder: "#6a6896", ruler: "#8a6a1c", avenger: "#5b1f1f", moonCancer: "#74619e", alterEgo: "#a54472", foreigner: "#1c6a5e", pretender: "#636b28", beast: "#a3420f"};
const main = document.getElementById("main"), opts = document.getElementById("opts");
const esc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({"&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"}[c]));
const cname = (c) => (CL.get(c) || {nm: c}).nm, cl = (s) => "--cl:" + (COLOR[s.c] || "#4b5673");
const fold = (s) => String(s).normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[ŋ]/g, "n").toLowerCase();

/* what you've read, kept in this browser */
const KEY = "fgl:v1";
let S = {read: {}, done: {}, open: {}, last: null, name: "", female: false, speed: 48, sound: true, text: false, all: false, by: "class"};
try { S = Object.assign(S, JSON.parse(localStorage.getItem(KEY) || "{}")); } catch (e) { /* starts empty */ }
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { /* private window */ } };
const isDone = (id) => !!S.done[id];
const openCh = (id) => S.all || isDone(id);
const locked = (s) => !!s.l && !(S.all || S.open[s.n] || (s.l !== "other" && isDone(s.l)));
const sealed = (s) => !!s.x && locked(s);
const NA = CH.filter((c) => typeof c.id === "number"), nextUp = () => NA.find((c) => !isDone(c.id));
const img = (s, n) => `${ST}CharaGraph/${s.i}/${s.i}${n > 2 ? "b@" + (n - 2) : "a@" + n}.png`;
const lockWhy = (s) => s.l === "other" ? "This note gives away another Fate story or an event." : `This note gives away part of ${(CHB.get(s.l) || {nm: "a later chapter"}).nm}.`;

/* light or dark: the device's choice until you press the button */
const sysDark = matchMedia("(prefers-color-scheme:dark)");
function theme() { const d = S.theme ? S.theme === "dark" : sysDark.matches; document.documentElement.dataset.theme = d ? "dark" : "light"; document.getElementById("theme-btn").textContent = d ? "Light" : "Dark"; document.getElementById("theme-btn").setAttribute("aria-label", d ? "Switch to the light look" : "Switch to the dark look"); }
sysDark.addEventListener("change", theme); theme();

/* ---------- shelves ---------- */
const spine = (s) => sealed(s)
  ? `<a class="book sealed" href="#/servant/${s.n}" style="--h:${128 + s.r * 11}px" title="Sealed until you've read further" aria-label="Sealed book number ${s.n}"><span><i>Sealed</i><em>${s.n}</em></span></a>`
  : `<a class="book" href="#/servant/${s.n}" style="${cl(s)};--h:${128 + s.r * 11}px" title="${esc(s.nm)}, ${esc(cname(s.c))}" aria-label="${esc(s.nm)}, ${esc(cname(s.c))}, ${s.r} stars"><span><i>${esc(s.nm)}</i><em>${s.n}</em></span></a>`;
let query = "";
function shelvesHTML() {
  const q = fold(query.trim()), list = SV.filter((s) => !q || (!sealed(s) && (fold(s.nm).includes(q) || fold(cname(s.c)).includes(q) || fold(s.p).includes(q) || String(s.n) === q || s.s.some((f) => f.some((k) => fold(k[0]).includes(q))) || s.np.some((k) => fold(k[0]).includes(q)))));
  if (!list.length) return `<p class="none">No book matches “${esc(query)}”. Try a name, a class, a country or a skill.</p>`;
  const groups = new Map(), put = (k, s) => { if (!groups.has(k)) groups.set(k, []); groups.get(k).push(s); };
  if (S.by === "place") { list.forEach((s) => put(sealed(s) || !s.p ? "Not on any map" : s.p, s)); }
  else if (S.by === "number") { list.forEach((s) => { const a = Math.floor((s.n - 1) / 100) * 100 + 1; put(`No. ${a} to ${Math.min(a + 99, SV[SV.length - 1].n)}`, s); }); }
  else D.classes.forEach((c) => list.forEach((s) => { if (s.c === c.c) put(c.nm, s); }));
  let g = [...groups]; if (S.by === "place") g.sort((a, b) => (a[0] === "Not on any map") - (b[0] === "Not on any map") || b[1].length - a[1].length);
  return g.map(([k, l]) => `<section class="shelf"><h2>${esc(k)} <small>${l.length} ${l.length === 1 ? "book" : "books"}</small></h2><div class="books">${l.map(spine).join("")}</div></section>`).join("");
}
function pageShelves() {
  const c = S.last && CHB.get(String(S.last.war)), nx = c || nextUp(), fav = BY.get(417);
  main.innerHTML = `<div class="lead"><div><h1>Every Servant is a book here</h1><p>Pull one out to read who they are, where they come from, why they got that class and what their skills mean.</p></div>
    ${nx ? `<a class="cont" href="#/story/${esc(nx.slug)}"><span>${c ? "Continue reading" : "Start the story"}</span><b>${esc(nx.nm)}</b><span>${c ? esc(S.last.title) : "From the very first scene"}</span></a>` : ""}</div>
    <a class="first1" href="#/servant/417" style="${cl(fav)}"><img src="${img(fav, 1)}" alt="" loading="lazy"><div><small>First book on the shelf</small><b>Space Ereshkigal</b><p>${esc(fav.w)}</p></div></a>
    <div class="tools"><input type="search" id="q" value="${esc(query)}" placeholder="Name, class, country or skill" aria-label="Search the shelves"><div class="seg" role="group" aria-label="Sort the shelves by">${[["class", "By class"], ["place", "By place"], ["number", "By number"]].map(([k, t]) => `<button type="button" data-by="${k}" aria-pressed="${S.by === k}">${t}</button>`).join("")}</div></div>
    <div id="sh">${shelvesHTML()}</div>`;
}

/* ---------- a servant's book ---------- */
const chips = (l) => `<ul class="chips">${l.map((s) => `<li><a href="#/servant/${s.n}" style="${cl(s)}">${esc(s.nm)}${s.sub ? ` <small>${esc(s.sub)}</small>` : ""}</a></li>`).join("")}</ul>`;
const skillNote = (s, name, base) => (s.sn && s.sn[name]) || D.skills[base] || D.skills[base.replace(/\s*\([^)]*\)$/, "")] || "";
const srcLine = (s) => s.b === "G" ? '<p class="src g">Based on the reason their in-game profile gives.</p>' : s.b === "U" ? '<p class="src">The game doesn’t explain this one.</p>' : '<p class="src">Our reading of the legend. The profile doesn’t say it outright.</p>';
// other versions of the same person: the name without what stands in brackets
const root = (s) => fold(s.nm).replace(/\s*\(.*\)$/, "").replace(/^(santa|mysterious) /, "");
const kin = (s) => SV.filter((o) => o !== s && !sealed(o) && root(o) === root(s)).map((o) => ({n: o.n, nm: o.nm, c: o.c, sub: cname(o.c)}));
const facts = new Map();
async function getFacts(s) {
  if (facts.has(s.n)) return facts.get(s.n);
  const r = await fetch(`${API}servant/${s.n}?lore=true`); if (!r.ok) throw new Error(r.status);
  const p = (await r.json()).profile || {}, all = (p.comments || []).map((c) => c.comment).join("\n"), get = (k) => (new RegExp("(?:^|\\n)(?:" + k + ")\\s*[:：]\\s*([^\\n]+)").exec(all) || [])[1] || "";
  const f = {al: get("Alignment"), hw: get("Height/Weight"), or: get("Origin|Source"), rg: get("Region"), cv: p.cv, il: p.illustrator, st: p.stats || {}};
  facts.set(s.n, f); return f;
}
function pageServant(n) {
  const s = BY.get(n); if (!s) return notFound();
  const i = SV.indexOf(s), prev = SV[i - 1], next = SV[i + 1], shut = locked(s), hide = sealed(s);
  document.title = (hide ? "Sealed book" : s.n === 417 ? "Space Ereshkigal" : s.nm) + " · Fate/Grand Librorum";
  const nav = `<nav class="crumb" aria-label="Neighbouring books"><a href="#/">All shelves</a><span>${prev ? `<a href="#/servant/${prev.n}">No. ${prev.n}</a>` : ""}${prev && next ? " · " : ""}${next ? `<a href="#/servant/${next.n}">No. ${next.n}</a>` : ""}</span></nav>`;
  if (hide) { main.innerHTML = nav + `<article class="sheet paper"><h1>A sealed book</h1><p class="sub">No. ${s.n}</p><div class="seal"><p>Even the name on this one would spoil the story. It opens by itself when you finish the chapter it belongs to.</p><button type="button" class="btn" data-open="${s.n}">Break the seal anyway</button></div><a class="btn go" href="#/story">Go to the story</a></article>`; return; }
  const title = s.n === 417 ? "Space Ereshkigal" : s.nm;
  const seal = `${s.safe ? `<p class="say first">${esc(s.safe)}</p>` : ""}<div class="seal"><p>${esc(lockWhy(s))} It opens when you’ve read that far.</p><button type="button" class="btn" data-open="${s.n}">Show it anyway</button></div>`;
  const lore = shut ? `<h2>Who they are</h2>${seal}`
    : s.m ? s.m.map(([h, ps], k) => `<h2>${esc(h)}</h2>${ps.map((p, j) => `<p class="say${!k && !j ? " first" : ""}">${esc(p)}</p>`).join("")}`).join("") + `<h2>In short: why ${esc(cname(s.c))}?</h2><p class="say">${esc(s.y)}</p>${srcLine(s)}`
    : s.w ? `<h2>Who they are</h2><p class="say first">${esc(s.w)}</p><h2>Why ${esc(cname(s.c))}?</h2><p class="say">${esc(s.y)}</p>${srcLine(s)}` : '<p class="say">Nobody has written this one yet.</p>';
  const skill = (forms) => { const k = forms[0], nt = shut ? "" : skillNote(s, k[0], k[1]); return `<div class="sk"><h3>${esc(k[0])} <small>Cooldown ${k[3]}${k[4] !== k[3] ? " to " + k[4] : ""}</small></h3>${nt ? `<p>${esc(nt)}</p>` : ""}<p class="fx">${esc(k[2])}</p>${forms.length > 1 ? `<details><summary>${forms.length - 1} other ${forms.length === 2 ? "form" : "forms"}</summary>${forms.slice(1).map((f) => `<p><b>${esc(f[0])}</b><br>${esc(f[2])}</p>`).join("")}</details>` : ""}</div>`; };
  const cast = NA.filter((c) => c.cast.includes(s.n)), seen = cast.filter((c) => openCh(c.id)), near = SV.filter((o) => o !== s && s.p && o.p === s.p && !sealed(o) && root(o) !== root(s)), kn = kin(s);
  main.innerHTML = nav + `<article class="spread paper" style="${cl(s)}"><section class="pl"><figure class="plate"><img src="${img(s, 1)}" alt="${esc(title)}, first stage" data-plate></figure><div class="stages" role="group" aria-label="Ascension art">${[1, 2, 3, 4].map((k) => `<button type="button" data-stage="${k}" aria-pressed="${k === 1}">${["I", "II", "III", "IV"][k - 1]}</button>`).join("")}</div>
    <dl class="facts" id="facts"><dt>Class</dt><dd><a href="#/classes/${s.c}">${esc(cname(s.c))}</a></dd><dt>Rarity</dt><dd>${s.r} ${s.r === 1 ? "star" : "stars"}</dd>${s.p ? `<dt>Shelved under</dt><dd>${esc(s.p)}</dd>` : ""}<dt>Profile</dt><dd id="fl">Loading from Atlas Academy…</dd></dl></section>
    <section><header class="tt"><h1>${esc(title)}</h1><p>${esc(cname(s.c))}, No. ${s.n}</p></header>${lore}
    ${cast.length ? `<h2>In the story</h2>${seen.length ? `<ul class="chips">${seen.map((c) => `<li><a href="#/story/${c.slug}" style="--cl:var(--red)">${esc(c.nm)}</a></li>`).join("")}</ul>` : ""}${cast.length > seen.length ? `<p class="src">${seen.length ? "They also turn up" : "They turn up"} in ${seen.length ? "chapters" : "a chapter"} you haven’t finished. We’ll list ${cast.length - seen.length === 1 ? "it" : "them"} once you have.</p>` : ""}` : ""}
    <h2>Skills</h2>${s.s.map(skill).join("") || "<p>No skills recorded for this form.</p>"}
    ${s.np.length ? `<h2>Noble Phantasm</h2>${s.np.map((k) => { const nt = !shut && s.sn && s.sn[k[0]]; return `<div class="sk"><h3>${esc(k[0])} <small>${[k[4], k[1] && "Rank " + k[1], k[2]].filter(Boolean).map(esc).join(", ")}</small></h3>${nt ? `<p>${esc(nt)}</p>` : ""}<p class="fx">${esc(k[3])}</p></div>`; }).filter((h, j, a) => a.indexOf(h) === j).slice(0, 4).join("")}` : ""}
    ${s.ps.length ? `<h2>Class skills</h2>${s.ps.map((k) => { const nt = shut && s.sn ? "" : skillNote(s, k[0], k[1]); return `<div class="sk"><h3>${esc(k[0])}</h3>${nt ? `<p>${esc(nt)}</p>` : ""}<p class="fx">${esc(k[2].length > 420 ? k[2].slice(0, k[2].indexOf(".") + 1) : k[2])}</p></div>`; }).join("")}` : ""}
    ${kn.length ? `<h2>Other versions of them</h2>${chips(kn)}` : ""}${near.length ? `<h2>From the same place</h2>${chips(near.slice(0, 14))}` : ""}
    <p style="margin-top:34px"><a href="https://apps.atlasacademy.io/db/NA/servant/${s.n}" target="_blank" rel="noopener">Their official profile on Atlas Academy</a></p></section></article>`;
  getFacts(s).then((f) => {
    const at = document.getElementById("fl"); if (!at || route().n !== n) return;
    const st = f.st, row = (a, b) => b ? `<dt>${a}</dt><dd>${esc(b)}</dd>` : "";
    at.previousElementSibling.remove(); at.outerHTML = row("Origin", f.or) + row("Region", f.rg) + row("Alignment", f.al) + row("Height, weight", f.hw) + (st.strength ? `<dt>Parameters</dt><dd>${[["STR", st.strength], ["END", st.endurance], ["AGI", st.agility], ["MAG", st.magic], ["LCK", st.luck], ["NP", st.np]].map(([a, b]) => `${a}&nbsp;${esc(b)}`).join(", ")}</dd>` : "") + row("Voice", f.cv) + row("Artist", (f.il || "").trim());
  }).catch(() => { const at = document.getElementById("fl"); if (at && route().n === n) at.textContent = "Couldn’t reach Atlas Academy. Reload to try again."; });
}

/* ---------- the story ---------- */
const PARTS = [["1", "Part 1: Observer on Timeless Temple"], ["1.5", "Part 1.5: Epic of Remnant"], ["2", "Part 2: Cosmos in the Lostbelt"], ["oc", "Ordeal Call"], ["jp", "Only in Japan so far"]];
const wars = {};
async function war(id) {
  if (wars[id]) return wars[id];
  const k = "fgl:war:" + id; let old = null; try { old = JSON.parse(localStorage.getItem(k) || "null"); } catch (e) { /* fetched again */ }
  if (old && Date.now() - old.t < 7 * 864e5) return wars[id] = old;
  try {
    const r = await fetch(API + "war/" + id); if (!r.ok) throw new Error(r.status);
    const w = await r.json(), qs = w.spots.flatMap((s) => s.quests).filter((q) => q.type === "main" && q.phaseScripts.some((p) => p.scripts.length));
    const seen = new Set(), list = qs.filter((q) => !seen.has(q.id) && seen.add(q.id)).sort((a, b) => b.priority - a.priority || a.id - b.id).map((q) => ({id: q.id, n: q.name, u: q.phaseScripts.slice().sort((a, b) => a.phase - b.phase).flatMap((p) => p.scripts.map((s) => s.script)).filter((u) => /^https:\/\/static\.atlasacademy\.io\//.test(u))}));
    if (!list.length) throw new Error("empty");
    wars[id] = {t: Date.now(), q: list}; try { localStorage.setItem(k, JSON.stringify(wars[id])); } catch (e) { /* no room */ }
    return wars[id];
  } catch (e) { if (old) return wars[id] = old; throw e; }
}
function pageStory() {
  const nx = nextUp();
  main.innerHTML = `<div class="lead"><div><h1>The story</h1><p>Read it in order, scene by scene, like in the game. Recaps, casts and lore notes unlock as you finish each chapter, so nothing gets spoiled.</p></div></div>` + PARTS.map(([p, t]) => `<h2 class="part">${t}</h2><ol class="chs">${CH.filter((c) => c.part === p).map((c) => {
    const jp = typeof c.id !== "number", d = isDone(c.id), now = nx && nx.id === c.id, got = (S.read[c.id] || []).length, show = d || now || got || S.all || jp;
    return `<li class="${now ? "now" : show ? "" : "shut"}"><span class="lb">${esc(c.label)}${show ? `<br>${esc(c.where)}` : ""}</span><div class="${show ? "" : "shut"}"><h3><a href="#/story/${c.slug}">${esc(c.nm)}</a></h3>${show ? `<p>${esc(c.pre)}</p>` : ""}</div><span class="st${d ? " ok" : ""}">${jp ? "Elsewhere" : d ? "Read" : got ? got + " read" : now ? "Up next" : "Not yet"}</span></li>`;
  }).join("")}</ol>`).join("");
}
const fc = (c) => `https://fatecafe.com/leitor/${c.slug}`;
function pageChapter(slug) {
  const c = CH.find((x) => x.slug === slug); if (!c) return notFound();
  document.title = c.nm + " · Fate/Grand Librorum";
  const jp = typeof c.id !== "number", d = isDone(c.id);
  const nx = nextUp(), ahead = !jp && !d && nx && nx.id !== c.id && !(S.read[c.id] || []).length && !S.all;
  main.innerHTML = `<nav class="crumb" aria-label="Where you are"><a href="#/story">All chapters</a></nav><article class="sheet paper"><h1>${esc(c.nm)}</h1><p class="sub">${esc(c.label)}${ahead ? "" : ". " + esc(c.where)}</p>
    ${ahead ? `<div class="seal"><p>You’re up to ${esc(nx.nm)}. Starting here would spoil what comes before it.</p><a class="btn" href="#/story/${nx.slug}">Go to ${esc(nx.nm)}</a></div>` : `<p class="say first">${esc(c.pre)}</p>`}
    <div id="secs">${jp ? "" : "<p>Loading the sections from Atlas Academy…</p>"}</div>
    ${!jp ? `<div id="recap">${recap(c)}</div>` : ""}
    <p style="margin-top:30px">${jp ? "Fate Café’s FGO Reader has it, with a fan translation: " : "Prefer another reader? "}<a href="${fc(c)}" target="_blank" rel="noopener">${esc(c.nm)} on Fate Café’s FGO Reader</a>.</p></article>`;
  if (!jp) war(c.id).then((w) => { if (route().slug === slug) sections(c, w); }).catch(() => { const e = document.getElementById("secs"); if (e && route().slug === slug) e.innerHTML = '<p>Atlas Academy didn’t answer, so the sections can’t load right now.</p><button type="button" class="btn" data-retry>Try again</button>'; });
}
function recap(c) {
  if (!openCh(c.id)) return `<h2>Recap and cast</h2><p class="say">They open when you finish the chapter.</p><button type="button" class="btn" data-mark="${c.id}">I’ve already read this chapter</button>`;
  return `<h2>Recap</h2><p class="say">${esc(c.re)}</p><p class="src">Written from memory by Claude. If something’s off, the chapter is right and we’re wrong.</p>${c.cast.length ? `<h2>Who’s in it</h2>${chips([...new Set(c.cast)].map((n) => BY.get(n)).filter((s) => s && !sealed(s)))}` : ""}${isDone(c.id) ? `<p style="margin-top:24px"><button type="button" class="linkb" data-unmark="${c.id}">Mark as not read</button></p>` : ""}`;
}
function sections(c, w) {
  const got = new Set(S.read[c.id] || []), at = document.getElementById("secs"), first = w.q.findIndex((q) => !got.has(q.id)), k = first < 0 ? 0 : first;
  at.innerHTML = `<div class="acts"><button type="button" class="btn go" data-read="${k}">${first < 0 ? "Read it again" : got.size ? "Continue with section " + (k + 1) : "Start reading"}</button></div><h2>Sections</h2><ol class="secs">${w.q.map((q, i) => `<li><button type="button" data-read="${i}"><span>${i + 1}</span><b>${esc(got.has(q.id) || i <= k || S.all ? q.n : "Section " + (i + 1))}</b><span class="${got.has(q.id) ? "ok" : ""}">${got.has(q.id) ? "Read" : ""}</span></button></li>`).join("")}</ol>`;
}
function readSection(c, w, i) {
  const q = w.q[i]; S.last = {war: c.id, q: q.id, title: `Section ${i + 1}: ${q.n}`}; save();
  window.FGL_READER.open({
    title: `${c.nm}, ${i + 1}. ${q.n}`, scripts: q.u, opts: {female: S.female, name: S.name || "Fujimaru", speed: S.speed, sound: S.sound, text: S.text},
    lore: (name) => loreCard(name, c), onOpt: (k, v) => { S[k] = v; save(); },
    onDone: () => { const l = S.read[c.id] = S.read[c.id] || []; if (!l.includes(q.id)) l.push(q.id); if (w.q.every((x) => l.includes(x.id))) S.done[c.id] = 1; const n = w.q[i + 1]; if (n) S.last = {war: c.id, q: n.id, title: `Section ${i + 2}: ${n.n}`}; else { const nc = nextUp(); S.last = nc ? {war: nc.id, q: 0, title: "From the beginning"} : null; } save(); },
    next: w.q[i + 1] ? {title: w.q[i + 1].n, go: () => readSection(c, w, i + 1)} : null, onClose: () => { if (route().slug === c.slug) pageChapter(c.slug); }
  });
}
// the servant who is speaking: same name, someone from this chapter's cast first
const NAMES = new Map(); SV.forEach((s) => { const k = root(s); if (!NAMES.has(k)) NAMES.set(k, []); NAMES.get(k).push(s); });
const ALSO = {mash: 1, "da vinci": 127, "marie": 29, "mozart": 36, "amadeus": 36, "holmes": 173, "drake": 65, "cu chulainn": 38, "caster cu chulainn": 38, "jeanne": 59, "nero": 5, "gilgamesh": 145, "nightingale": 97, "blackbeard": 25, "musashi": 153, "nemo": 296, "kintoki": 51, "raikou": 114, "mata hari": 45};
function speaker(name, c) {
  const k = fold(name).replace(/^(saber|archer|lancer|rider|caster|assassin|berserker) /, ""), l = NAMES.get(k) || NAMES.get(fold(name)) || [];
  return l.find((s) => c.cast.includes(s.n) && !sealed(s)) || l.find((s) => !sealed(s)) || (ALSO[k] ? BY.get(ALSO[k]) : null);
}
function loreCard(name, c) {
  const s = speaker(name, c); if (!s) return null; const shut = locked(s);
  return {cl: COLOR[s.c], html: `<h2>${esc(s.nm)}</h2>${shut ? `<p>${esc(s.safe || "")}</p><p class="src">${esc(lockWhy(s))} It opens when you’ve read that far.</p>` : `<p>${esc(s.w)}</p><h3>Why ${esc(cname(s.c))}?</h3><p>${esc(s.y)}</p>`}${s.p ? `<p class="src">From: ${esc(s.p)}</p>` : ""}<p><a href="#/servant/${s.n}" target="_blank" rel="noopener">Open their book in a new tab</a></p>`};
}

/* ---------- skills, classes ---------- */
let sq = "";
const USERS = (() => { const m = new Map(); SV.forEach((s) => { const seen = new Set(); [...s.s.flat(), ...s.ps].forEach((k) => { if (!seen.has(k[1])) { seen.add(k[1]); if (!m.has(k[1])) m.set(k[1], []); m.get(k[1]).push(s); } }); }); return m; })();
function skillsHTML() {
  const q = fold(sq.trim()), noted = Object.keys(D.skills), names = q ? [...USERS.keys()].filter((k) => fold(k).includes(q) && USERS.get(k).some((s) => !sealed(s))) : noted.filter((k) => USERS.has(k));
  names.sort((a, b) => (!!D.skills[b] - !!D.skills[a]) || USERS.get(b).length - USERS.get(a).length);
  if (!names.length) return `<p class="none">No skill called “${esc(sq)}”.</p>`;
  return `<dl class="gl">${names.slice(0, 120).map((k) => { const l = USERS.get(k).filter((s) => !sealed(s)), own = l.find((s) => !locked(s) && s.sn && Object.keys(s.sn).some((x) => x.startsWith(k))), nt = D.skills[k] || (own && own.sn[Object.keys(own.sn).find((x) => x.startsWith(k))]) || "", one = l[0] && [...l[0].s.flat(), ...l[0].ps].find((x) => x[1] === k);
    return `<div><dt>${esc(k)}</dt><dd>${esc(nt || (one ? one[2] : ""))}</dd><dd class="who">${l.slice(0, 5).map((s) => `<a href="#/servant/${s.n}">${esc(s.nm)}</a>`).join(", ")}${l.length > 5 ? ` and ${l.length - 5} more` : ""}</dd></div>`; }).join("")}</dl>`;
}
function pageSkills() {
  main.innerHTML = `<div class="lead"><div><h1>What the skills mean</h1><p>The ideas behind the skills you see most. Search to find any skill in the game and who has it.</p></div></div><div class="tools"><input type="search" id="sq" value="${esc(sq)}" placeholder="Search all ${USERS.size} skills" aria-label="Search skills"></div><div id="sl">${skillsHTML()}</div>`;
}
function pageClasses(id) {
  main.innerHTML = `<div class="lead"><div><h1>The classes</h1><p>A class is a container. A hero’s legend is too big to summon whole, so the Grail picks one side of it.</p></div></div>` + D.classes.map((c) => {
    const l = SV.filter((s) => s.c === c.c && !sealed(s)), shut = c.c === "beast" && !openCh(108);
    return `<section class="cls" id="c-${c.c}" style="--cl:${COLOR[c.c]}"><h2>${esc(c.nm)}<small>${esc(shut ? c.sub : c.c === "beast" ? "The evils of humanity" : c.sub)}</small></h2><div>${shut ? "<p>You’ll meet them in the story. This one opens after the Final Singularity.</p>" : `<p>${esc(c.w)}</p><p>${esc(c.y)}</p>`}<p><a href="#/" data-class="${esc(c.nm)}">${l.length} ${l.length === 1 ? "book" : "books"} on this shelf</a></p></div></section>`; }).join("");
  if (id) { const e = document.getElementById("c-" + id); if (e) e.scrollIntoView(); }
}
const notFound = () => { main.innerHTML = '<div class="lead"><div><h1>There’s no book here</h1><p>That address doesn’t lead to a page.</p></div></div><a class="btn" href="#/">Back to the shelves</a>'; };

/* ---------- settings ---------- */
function openOpts() {
  opts.innerHTML = `<form method="dialog"><h2 id="opts-h">Settings</h2>
    <label>Your name in the story<input type="text" id="o-name" maxlength="20" value="${esc(S.name)}" placeholder="Fujimaru"></label>
    <label>Protagonist<select id="o-g"><option value="m"${S.female ? "" : " selected"}>He</option><option value="f"${S.female ? " selected" : ""}>She</option></select></label>
    <label>Text speed<select id="o-s">${[[28, "Slow"], [48, "Normal"], [95, "Fast"], [0, "All at once"]].map(([v, t]) => `<option value="${v}"${S.speed === v ? " selected" : ""}>${t}</option>`).join("")}</select></label>
    <label><input type="checkbox" id="o-t"${S.text ? " checked" : ""}>Open scenes as plain text</label>
    <label><input type="checkbox" id="o-a"${S.all ? " checked" : ""}>Show all spoilers<small>Opens every note, recap and sealed book at once.</small></label>
    <button class="btn go" value="ok">Done</button></form>`;
  opts.showModal();
}
opts.addEventListener("close", () => { const g = (i) => document.getElementById(i); if (!g("o-name")) return; S.name = g("o-name").value.trim().replace(/[[\]]/g, ""); S.female = g("o-g").value === "f"; S.speed = +g("o-s").value; S.text = g("o-t").checked; S.all = g("o-a").checked; save(); show(true); });

/* ---------- addresses ---------- */
function route() { const p = location.hash.replace(/^#\/?/, "").split("/"); return {p: p[0] || "shelves", n: +p[1], slug: p[1] || ""}; }
function show(stay) {
  const r = route(); document.title = "Fate/Grand Librorum";
  document.querySelectorAll("[data-nav]").forEach((a) => { const on = a.dataset.nav === (r.p === "servant" ? "shelves" : r.p); if (on) a.setAttribute("aria-current", "page"); else a.removeAttribute("aria-current"); });
  if (r.p === "shelves") pageShelves(); else if (r.p === "servant") pageServant(r.n); else if (r.p === "story") r.slug ? pageChapter(r.slug) : pageStory(); else if (r.p === "skills") pageSkills(); else if (r.p === "classes") pageClasses(stay ? "" : r.slug); else notFound();
  if (!stay && !(r.p === "classes" && r.slug)) { scrollTo(0, keep[location.hash] || 0); }
}
const keep = {}; let was = location.hash;
addEventListener("scroll", () => { if (location.hash === was) keep[was] = scrollY; }, {passive: true});
addEventListener("hashchange", (e) => { const go = keep[location.hash]; if (/#\/(servant|story\/)/.test(location.hash)) keep[location.hash] = 0; else keep[location.hash] = go || 0; show(); was = location.hash; main.focus({preventScroll: true}); });
document.addEventListener("click", (e) => {
  const t = e.target.closest("[data-by],[data-open],[data-stage],[data-read],[data-mark],[data-unmark],[data-retry],[data-class],#opt-btn,#theme-btn"); if (!t) return; const d = t.dataset, r = route();
  if (t.id === "opt-btn") openOpts();
  else if (t.id === "theme-btn") { S.theme = document.documentElement.dataset.theme === "dark" ? "light" : "dark"; save(); theme(); }
  else if (d.by) { S.by = d.by; save(); document.querySelectorAll("[data-by]").forEach((b) => b.setAttribute("aria-pressed", b === t)); document.getElementById("sh").innerHTML = shelvesHTML(); }
  else if (d.open) { S.open[d.open] = 1; save(); show(true); main.focus({preventScroll: true}); }
  else if (d.stage) { const s = BY.get(r.n), i = main.querySelector("[data-plate]"); if (i) i.src = img(s, +d.stage); document.querySelectorAll("[data-stage]").forEach((b) => b.setAttribute("aria-pressed", b === t)); }
  else if (d.read) { const c = CH.find((x) => x.slug === r.slug); if (c && wars[c.id]) readSection(c, wars[c.id], +d.read); }
  else if (d.mark) { S.done[d.mark] = 1; save(); show(true); }
  else if (d.unmark) { delete S.done[d.unmark]; delete S.read[d.unmark]; save(); show(true); }
  else if (d.class) { query = d.class; keep["#/"] = 0; }
  else if ("retry" in d) show(true);
});
let wait = 0;
document.addEventListener("input", (e) => {
  if (e.target.id === "q") { query = e.target.value; clearTimeout(wait); wait = setTimeout(() => { const x = document.getElementById("sh"); if (x) x.innerHTML = shelvesHTML(); }, 90); }
  if (e.target.id === "sq") { sq = e.target.value; clearTimeout(wait); wait = setTimeout(() => { const x = document.getElementById("sl"); if (x) x.innerHTML = skillsHTML(); }, 90); }
});
document.addEventListener("error", (e) => { const i = e.target; if (i.matches && i.matches("[data-plate]")) { i.hidden = true; if (!i.nextSibling) i.after("No picture for this stage"); } }, true);
document.addEventListener("load", (e) => { const i = e.target; if (i.matches && i.matches("[data-plate]")) { i.hidden = false; if (i.nextSibling) i.nextSibling.remove(); } }, true);
show();
})();
