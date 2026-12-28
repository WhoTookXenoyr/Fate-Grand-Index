/* Fate/Grand Librorum: home, the servants, a servant's page, the story, skills and classes, in Fate/Grand Index's look.
   Notes come from data.js (our own words). Pictures, profile facts and the story come from Atlas Academy when they're
   needed. Anything that gives the story away is locked to a chapter until you've read it. */
(() => {
"use strict";
const D = window.FGL_DATA, SV = D.servants, CH = D.chapters, ST = "https://static.atlasacademy.io/NA/", API = "https://api.atlasacademy.io/nice/NA/";
const BY = new Map(SV.map((s) => [s.n, s])), CHB = new Map(CH.map((c) => [String(c.id), c])), CL = new Map(D.classes.map((c) => [c.c, c]));
const COLOR = {saber: "#33579c", archer: "#97322b", lancer: "#1f7280", rider: "#7b4390", caster: "#3a6e43", assassin: "#4a4960", berserker: "#7a2646", shielder: "#6a6896", ruler: "#8a6a1c", avenger: "#5b1f1f", moonCancer: "#74619e", alterEgo: "#a54472", foreigner: "#1c6a5e", pretender: "#636b28", beast: "#a3420f"};
const main = document.getElementById("main"), opts = document.getElementById("opts");
const esc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({"&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"}[c]));
const CID = {saber: 1, archer: 2, lancer: 3, rider: 4, caster: 5, assassin: 6, berserker: 7, shielder: 8, ruler: 9, alterEgo: 10, avenger: 11, moonCancer: 23, foreigner: 25, pretender: 28, beast: 33};
const cicon = (c) => CID[c] ? `<img src="${ST}ClassIcons/class3_${CID[c]}.png" alt="" loading="lazy">` : "";
const cname = (c) => (CL.get(c) || {nm: c}).nm, cl = (s) => "--cl:" + (COLOR[s.c] || "#4b5673");
const fold = (s) => String(s).normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[ŋ]/g, "n").toLowerCase();

/* what you've read, kept in this browser */
const KEY = "fgl:v1";
let S = {read: {}, done: {}, open: {}, last: null, name: "", female: false, speed: 48, sound: true, vol: 55, bgm: 100, se: 100, size: 100, lead: 100, glass: 100, calm: false, zoom: 100, small: 75, ways: {}, text: false, all: false, by: "class"};
try { S = Object.assign(S, JSON.parse(localStorage.getItem(KEY) || "{}")); } catch (e) { /* starts empty */ }
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { /* private window */ } };
const isDone = (id) => !!S.done[id];
const openCh = (id) => S.all || isDone(id);
const locked = (s) => !!s.l && !(S.all || S.open[s.n] || (s.l !== "other" && isDone(s.l)));
const sealed = (s) => !!s.x && locked(s);
const NA = CH.filter((c) => typeof c.id === "number"), nextUp = () => NA.find((c) => !isDone(c.id));
const img = (s, n) => `${ST}CharaGraph/${s.i}/${s.i}${n > 2 ? "b@" + (n - 2) : "a@" + n}.png`;
const lockWhy = (s) => s.l === "other" ? "This note gives away another Fate story or an event." : `This note gives away part of ${(CHB.get(s.l) || {nm: "a later chapter"}).nm}.`;

const LOCK = '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="5" y="10.500" width="14" height="9.500" rx="2"/><path d="M8 10.500V7.500a4 4 0 0 1 8 0v3"/></svg>', FIND = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="10.500" cy="10.500" r="6"/><path d="m15 15 5 5"/></svg>';
const title1 = (s) => s.n === 417 ? "Space Ereshkigal" : s.nm;

/* light or dark: the device's choice until you press the button */
const sysDark = matchMedia("(prefers-color-scheme:dark)"), tb = document.getElementById("theme-btn");
function theme() { const d = S.theme ? S.theme === "dark" : sysDark.matches; document.documentElement.dataset.theme = d ? "dark" : "light"; tb.innerHTML = d ? '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 3v2M12 19v2M3 12h2M19 12h2M5.600 5.600 7 7M17 17l1.400 1.400M5.600 18.400 7 17M17 7l1.400-1.400"/></svg>' : '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M19.500 14.500A8 8 0 0 1 9.500 4.500a8 8 0 1 0 10 10z"/></svg>'; tb.title = d ? "Light look" : "Dark look"; tb.setAttribute("aria-label", d ? "Switch to the light look" : "Switch to the dark look"); sky(true); }

/* F/GI's gold globe and net behind the page. It turns slowly, and rests while you read a scene or look at another tab. */
const cv = document.getElementById("sky"), calm = matchMedia("(prefers-reduced-motion:reduce)"); let skyT = 0, turn = .4;
const NET = (() => { let a = 7; const rnd = () => (a = (a * 16807) % 2147483647) / 2147483647, p = []; for (let y = 0; y < 5; y++) for (let x = 0; x < 9; x++) p.push([(x + .5 + (rnd() - .5) * .9) / 9, (y + .5 + (rnd() - .5) * .9) / 5, rnd() * 6.3]); return p; })();
function sky(now) {
  const w = innerWidth, h = innerHeight, d = Math.min(1.5, devicePixelRatio || 1), g = cv.getContext("2d"); if (cv.width !== Math.round(w * d) || cv.height !== Math.round(h * d)) { cv.width = Math.round(w * d); cv.height = Math.round(h * d); }
  g.setTransform(d, 0, 0, d, 0, 0); g.clearRect(0, 0, w, h); const c = getComputedStyle(document.documentElement).getPropertyValue("--wire").trim(), dark = document.documentElement.dataset.theme === "dark", ink = (o) => `rgba(${c},${o * (dark ? 1 : .8)})`;
  const pts = NET.map(([x, y, f]) => [x * w * 1.1 - w * .05, y * h * 1.1 - h * .05 + Math.sin(turn * 2 + f) * 9]);
  g.lineWidth = 1; g.strokeStyle = ink(.1); g.beginPath(); for (let i = 0; i < pts.length; i++) { const x = i % 9, y = Math.floor(i / 9); if (x < 8) { g.moveTo(...pts[i]); g.lineTo(...pts[i + 1]); } if (y < 4) { g.moveTo(...pts[i]); g.lineTo(...pts[i + 9]); } } g.stroke();
  g.fillStyle = ink(.34); pts.forEach(([x, y]) => { g.beginPath(); g.arc(x, y, 1.6, 0, 7); g.fill(); });
  const R = Math.min(w * .3, h * .46), X = w * .8, Y = h * .44, at = (la, lo) => { const x = Math.cos(la) * Math.sin(lo), y0 = Math.sin(la), z0 = Math.cos(la) * Math.cos(lo), t = .32; return [X + R * x, Y - R * (y0 * Math.cos(t) - z0 * Math.sin(t)), y0 * Math.sin(t) + z0 * Math.cos(t)]; };
  const line = (f) => { for (const front of [false, true]) { g.strokeStyle = ink(front ? .27 : .09); g.beginPath(); let pen = false; for (let i = 0; i <= 48; i++) { const [x, y, z] = f(i / 48); if ((z >= 0) === front) { if (pen) g.lineTo(x, y); else g.moveTo(x, y); pen = true; } else pen = false; } g.stroke(); } };
  for (let i = 0; i < 18; i++) line((k) => at((k - .5) * Math.PI, turn + i / 18 * 2 * Math.PI)); for (let i = 1; i < 12; i++) line((k) => at((i / 12 - .5) * Math.PI, turn + k * 2 * Math.PI));
  if (now === true) return;
}
const spin = () => { if (calm.matches || document.hidden || document.body.classList.contains("reading")) return; turn += .0035; sky(); };
addEventListener("resize", () => { clearTimeout(skyT); skyT = setTimeout(() => sky(true), 80); });
sysDark.addEventListener("change", theme); theme(); setInterval(spin, 50);

/* ---------- home ---------- */
const hello = () => { const h = new Date().getHours(), m = S.name || "Master"; return h < 5 ? `Still up, ${m}?` : h < 12 ? `Good morning, ${m}.` : h < 18 ? `Good afternoon, ${m}.` : `Good evening, ${m}.`; };
function hand() {
  // Space Ereshkigal in the middle, with six others who aren't sealed: a new hand every day
  const day = Math.floor(Date.now() / 864e5), l = SV.filter((s) => s.r === 5 && s.n !== 417 && !sealed(s)), six = []; let k = day * 37 + 11; while (six.length < 6 && l.length) { k = (k * 48271) % 2147483647; six.push(l.splice(k % l.length, 1)[0]); }
  return [...six.slice(0, 3), BY.get(417), ...six.slice(3)];
}
function pageHome() {
  const c = S.last && CHB.get(String(S.last.war)), nx = c || nextUp(), done = NA.filter((x) => isDone(x.id)).length, h = hand(), one = h[(new Date().getDate()) % 3];
  main.innerHTML = `<div class="hero"><div><h1>${esc(hello())}</h1><p>${SV.length} servants to read about, and ${done ? `${done} of ${NA.length} chapters behind you` : `${NA.length} chapters of story, from the very first scene`}.</p>
    <div class="acts">${nx ? `<a class="btn go" href="#/story/${esc(nx.slug)}">${c ? "Continue reading" : "Start the story"}</a>` : ""}<a class="btn" href="#/servants">All servants</a><a class="btn ghost" href="#/servant/417">Space Ereshkigal</a></div></div>
    <div class="fan">${h.map((s, i) => `<a class="gcard" href="#/servant/${s.n}" style="--k:${i - 3};z-index:${9 - Math.abs(i - 3)}" aria-label="${esc(title1(s))}"><img src="${img(s, 1)}" alt=""></a>`).join("")}<div class="cap"><b>Space Ereshkigal</b><span>${esc(cname("beast"))} · first on the shelf</span></div></div></div>
    <div class="trio">${nx ? `<a class="box" href="#/story/${esc(nx.slug)}"><span class="lab">${c ? "Where you are" : "Up next"}</span><b>${esc(nx.nm)}</b><span>${c ? esc(S.last.title) : "From the very first scene"}</span></a>` : ""}
    <a class="box" href="#/story"><span class="lab">The story</span><b>${done} of ${NA.length} chapters</b><span class="bar" style="--v:${done / NA.length * 100}%"></span></a>
    <a class="box" href="#/servant/${one.n}"><span class="lab">Somebody to meet</span><b>${esc(title1(one))}</b><span>${esc(locked(one) ? one.safe || cname(one.c) : (one.w || "").split(/(?<=[.!?]) /)[0])}</span></a></div>`;
}

/* ---------- the servants ---------- */
const tile = (s) => sealed(s)
  ? `<a class="book sealed" href="#/servant/${s.n}" title="Sealed until you've read further" aria-label="Sealed page number ${s.n}"><span class="art">${LOCK}<i class="no">${s.n}</i></span><b>Sealed</b></a>`
  : `<a class="book" href="#/servant/${s.n}" style="${cl(s)}" aria-label="${esc(title1(s))}, ${esc(cname(s.c))}, ${s.r} stars"><span class="art"><img src="${ST}Servants/Status/${s.i}/status_servant_1.png" alt="" width="256" height="256" loading="lazy" data-art><i class="st">${"★".repeat(s.r)}</i><i class="no">${s.n}</i></span><b>${esc(title1(s))}</b></a>`;
let query = "";
function shelvesHTML() {
  const q = fold(query.trim()), list = SV.filter((s) => !q || (!sealed(s) && (fold(title1(s)).includes(q) || fold(s.nm).includes(q) || fold(cname(s.c)).includes(q) || fold(s.p).includes(q) || String(s.n) === q || s.s.some((f) => f.some((k) => fold(k[0]).includes(q))) || s.np.some((k) => fold(k[0]).includes(q)))));
  if (!list.length) return `<p class="none">Nobody matches “${esc(query)}”. Try a name, a class, a country or a skill.</p>`;
  const groups = new Map(), put = (k, s) => { if (!groups.has(k)) groups.set(k, []); groups.get(k).push(s); };
  if (S.by === "place") { list.forEach((s) => put(sealed(s) || !s.p ? "Not on any map" : s.p, s)); }
  else if (S.by === "number") { list.forEach((s) => { const a = Math.floor((s.n - 1) / 100) * 100 + 1; put(`No. ${a} to ${Math.min(a + 99, SV[SV.length - 1].n)}`, s); }); }
  else D.classes.forEach((c) => list.forEach((s) => { if (s.c === c.c) put(c.nm, s); }));
  let g = [...groups]; if (S.by === "place") g.sort((a, b) => (a[0] === "Not on any map") - (b[0] === "Not on any map") || b[1].length - a[1].length);
  return g.map(([k, l]) => `<section class="shelf"><h2>${S.by === "class" ? cicon(l[0].c) : ""}${esc(k)} <small>${l.length}</small></h2><div class="books">${l.map(tile).join("")}</div></section>`).join("");
}
function pageServants() {
  document.title = "Servants · Fate/Grand Librorum";
  main.innerHTML = `<div class="lead"><h1>Servants</h1><p>Open one to read who they are, where they come from, why they got that class and what their skills mean.</p></div>
    <div class="tools"><label class="find">${FIND}<input type="search" id="q" value="${esc(query)}" placeholder="Name, class, country or skill" aria-label="Search the servants"></label><div class="seg" role="group" aria-label="Sort by">${[["class", "By class"], ["place", "By place"], ["number", "By number"]].map(([k, t]) => `<button type="button" data-by="${k}" aria-pressed="${S.by === k}">${t}</button>`).join("")}</div></div>
    <div id="sh">${shelvesHTML()}</div>`;
}

/* ---------- one servant ---------- */
const chips = (l) => `<ul class="chips">${l.map((s) => `<li><a href="#/servant/${s.n}" >${esc(title1(s))}${s.sub ? ` <small>${esc(s.sub)}</small>` : ""}</a></li>`).join("")}</ul>`;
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
  document.title = (hide ? "Sealed" : title1(s)) + " · Fate/Grand Librorum";
  const nav = `<nav class="crumb" aria-label="Servants before and after"><a href="#/servants">All servants</a><span>${prev ? `<a href="#/servant/${prev.n}">No. ${prev.n}</a>` : ""}${prev && next ? " · " : ""}${next ? `<a href="#/servant/${next.n}">No. ${next.n}</a>` : ""}</span></nav>`;
  if (hide) { main.innerHTML = nav + `<article class="sheet"><h1>A sealed page</h1><p class="sub">No. ${s.n}</p><div class="seal"><p>Even the name on this one would spoil the story. It opens by itself when you finish the chapter it belongs to.</p><button type="button" class="btn" data-open="${s.n}">Break the seal anyway</button></div><a class="btn go" href="#/story">Go to the story</a></article>`; return; }
  const title = title1(s);
  const seal = `${s.safe ? `<p class="say first">${esc(s.safe)}</p>` : ""}<div class="seal"><p>${esc(lockWhy(s))} It opens when you’ve read that far.</p><button type="button" class="btn" data-open="${s.n}">Show it anyway</button></div>`;
  const lore = shut ? `<h2>Who they are</h2>${seal}`
    : s.m ? s.m.map(([h, ps], k) => `<h2>${esc(h)}</h2>${ps.map((p, j) => `<p class="say${!k && !j ? " first" : ""}">${esc(p)}</p>`).join("")}`).join("") + `<h2>In short: why ${esc(cname(s.c))}?</h2><p class="say">${esc(s.y)}</p>${srcLine(s)}`
    : s.w ? `<h2>Who they are</h2><p class="say first">${esc(s.w)}</p><h2>Why ${esc(cname(s.c))}?</h2><p class="say">${esc(s.y)}</p>${srcLine(s)}` : '<p class="say">Nobody has written this one yet.</p>';
  const skill = (forms) => { const k = forms[0], nt = shut ? "" : skillNote(s, k[0], k[1]); return `<div class="sk"><h3>${esc(k[0])} <small>Cooldown ${k[3]}${k[4] !== k[3] ? " to " + k[4] : ""}</small></h3>${nt ? `<p>${esc(nt)}</p>` : ""}<p class="fx">${esc(k[2])}</p>${forms.length > 1 ? `<details><summary>${forms.length - 1} other ${forms.length === 2 ? "form" : "forms"}</summary>${forms.slice(1).map((f) => `<p><b>${esc(f[0])}</b><br>${esc(f[2])}</p>`).join("")}</details>` : ""}</div>`; };
  const cast = NA.filter((c) => c.cast.includes(s.n)), seen = cast.filter((c) => openCh(c.id)), near = SV.filter((o) => o !== s && s.p && o.p === s.p && !sealed(o) && root(o) !== root(s)), kn = kin(s);
  main.innerHTML = nav + `<article class="spread" style="${cl(s)}"><section class="pl"><figure class="plate"><img src="${img(s, 1)}" alt="${esc(title)}, first stage" data-plate></figure><div class="stages" role="group" aria-label="Ascension art">${[1, 2, 3, 4].map((k) => `<button type="button" data-stage="${k}" aria-pressed="${k === 1}">${["I", "II", "III", "IV"][k - 1]}</button>`).join("")}</div>
    <dl class="facts" id="facts"><dt>Class</dt><dd><a href="#/classes/${s.c}">${esc(cname(s.c))}</a></dd><dt>Rarity</dt><dd>${s.r} ${s.r === 1 ? "star" : "stars"}</dd>${s.p ? `<dt>From</dt><dd>${esc(s.p)}</dd>` : ""}<dt>Profile</dt><dd id="fl">Loading from Atlas Academy…</dd></dl></section>
    <section><header class="tt"><h1>${esc(title)}</h1><p>${esc(cname(s.c))}, No. ${s.n}</p></header>${lore}
    ${cast.length ? `<h2>In the story</h2>${seen.length ? `<ul class="chips">${seen.map((c) => `<li><a href="#/story/${c.slug}">${esc(c.nm)}</a></li>`).join("")}</ul>` : ""}${cast.length > seen.length ? `<p class="src">${seen.length ? "They also turn up" : "They turn up"} in ${seen.length ? "chapters" : "a chapter"} you haven’t finished. We’ll list ${cast.length - seen.length === 1 ? "it" : "them"} once you have.</p>` : ""}` : ""}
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
  main.innerHTML = `<div class="lead"><h1>The story</h1><p>Read it in order, scene by scene, like in the game. Recaps, casts and lore notes unlock as you finish each chapter, so nothing gets spoiled.</p></div>` + PARTS.map(([p, t]) => `<h2 class="part">${t}</h2><ol class="chs">${CH.filter((c) => c.part === p).map((c) => {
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
  main.innerHTML = `<nav class="crumb" aria-label="Where you are"><a href="#/story">All chapters</a></nav><article class="sheet"><h1>${esc(c.nm)}</h1><p class="sub">${esc(c.label)}${ahead ? "" : ". " + esc(c.where)}</p>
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
    title: `${c.nm}, ${i + 1}. ${q.n}`, scripts: q.u, opts: {female: S.female, name: S.name || "Fujimaru", text: S.text, speed: S.speed, sound: S.sound, vol: S.vol, bgm: S.bgm, se: S.se, size: S.size, lead: S.lead, glass: S.glass, calm: S.calm, zoom: S.zoom, small: S.small, ways: S.ways},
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
  return {cl: COLOR[s.c], html: `<h2>${esc(title1(s))}</h2>${shut ? `<p>${esc(s.safe || "")}</p><p class="src">${esc(lockWhy(s))} It opens when you’ve read that far.</p>` : `<p>${esc(s.w)}</p><h3>Why ${esc(cname(s.c))}?</h3><p>${esc(s.y)}</p>`}${s.p ? `<p class="src">From: ${esc(s.p)}</p>` : ""}<p><a href="#/servant/${s.n}" target="_blank" rel="noopener">Open their page in a new tab</a></p>`};
}

/* ---------- skills, classes ---------- */
let sq = "";
const USERS = (() => { const m = new Map(); SV.forEach((s) => { const seen = new Set(); [...s.s.flat(), ...s.ps].forEach((k) => { if (!seen.has(k[1])) { seen.add(k[1]); if (!m.has(k[1])) m.set(k[1], []); m.get(k[1]).push(s); } }); }); return m; })();
function skillsHTML() {
  const q = fold(sq.trim()), noted = Object.keys(D.skills), names = q ? [...USERS.keys()].filter((k) => fold(k).includes(q) && USERS.get(k).some((s) => !sealed(s))) : noted.filter((k) => USERS.has(k));
  names.sort((a, b) => (!!D.skills[b] - !!D.skills[a]) || USERS.get(b).length - USERS.get(a).length);
  if (!names.length) return `<p class="none">No skill called “${esc(sq)}”.</p>`;
  return `<dl class="gl">${names.slice(0, 120).map((k) => { const l = USERS.get(k).filter((s) => !sealed(s)), own = l.find((s) => !locked(s) && s.sn && Object.keys(s.sn).some((x) => x.startsWith(k))), nt = D.skills[k] || (own && own.sn[Object.keys(own.sn).find((x) => x.startsWith(k))]) || "", one = l[0] && [...l[0].s.flat(), ...l[0].ps].find((x) => x[1] === k);
    return `<div><dt>${esc(k)}</dt><dd>${esc(nt || (one ? one[2] : ""))}</dd><dd class="who">${l.slice(0, 5).map((s) => `<a href="#/servant/${s.n}">${esc(title1(s))}</a>`).join(", ")}${l.length > 5 ? ` and ${l.length - 5} more` : ""}</dd></div>`; }).join("")}</dl>`;
}
function pageSkills() {
  main.innerHTML = `<div class="lead"><h1>What the skills mean</h1><p>The ideas behind the skills you see most. Search to find any skill in the game and who has it.</p></div><div class="tools"><label class="find">${FIND}<input type="search" id="sq" value="${esc(sq)}" placeholder="Search all ${USERS.size} skills" aria-label="Search skills"></label></div><div id="sl">${skillsHTML()}</div>`;
}
function pageClasses(id) {
  main.innerHTML = `<div class="lead"><h1>The classes</h1><p>A class is a container. A hero’s legend is too big to summon whole, so the Grail picks one side of it.</p></div>` + D.classes.map((c) => {
    const l = SV.filter((s) => s.c === c.c && !sealed(s)), shut = c.c === "beast" && !openCh(108);
    return `<section class="cls" id="c-${c.c}" style="--cl:${COLOR[c.c]}"><h2>${cicon(c.c)}${esc(c.nm)}<small>${esc(shut ? c.sub : c.c === "beast" ? "The evils of humanity" : c.sub)}</small></h2><div>${shut ? "<p>You’ll meet them in the story. This one opens after the Final Singularity.</p>" : `<p>${esc(c.w)}</p><p>${esc(c.y)}</p>`}<p><a href="#/servants" data-class="${esc(c.nm)}">${l.length} ${l.length === 1 ? "servant" : "servants"} of this class</a></p></div></section>`; }).join("");
  if (id) { const e = document.getElementById("c-" + id); if (e) e.scrollIntoView(); }
}
const notFound = () => { main.innerHTML = '<div class="lead"><h1>There’s nothing here</h1><p>That address doesn’t lead to a page.</p></div><a class="btn" href="#/">Back to home</a>'; };

/* ---------- settings ---------- */
function openOpts() {
  opts.innerHTML = `<form method="dialog"><h2 id="opts-h">Settings</h2>
    <label>Your name in the story<input type="text" id="o-name" maxlength="20" value="${esc(S.name)}" placeholder="Fujimaru"></label>
    <label>Protagonist<select id="o-g"><option value="m"${S.female ? "" : " selected"}>He</option><option value="f"${S.female ? " selected" : ""}>She</option></select></label>
    <label>Text speed<select id="o-s">${[[28, "Slow"], [48, "Normal"], [95, "Fast"], [0, "All at once"]].map(([v, t]) => `<option value="${v}"${S.speed === v ? " selected" : ""}>${t}</option>`).join("")}</select></label>
    <label>Volume in the story<input type="range" id="o-v" min="0" max="100" value="${S.sound ? S.vol : 0}" style="--v:${S.sound ? S.vol : 0}%"></label>
    <label><input type="checkbox" id="o-t"${S.text ? " checked" : ""}>Open scenes as plain text</label>
    <label><input type="checkbox" id="o-a"${S.all ? " checked" : ""}>Show all spoilers<small>Opens every note, recap and sealed page at once.</small></label>
    <button class="btn go" value="ok">Done</button></form>`;
  opts.showModal();
}
opts.addEventListener("close", () => { const g = (i) => document.getElementById(i); if (!g("o-name")) return; S.name = g("o-name").value.trim().replace(/[[\]]/g, ""); S.female = g("o-g").value === "f"; S.speed = +g("o-s").value; if (+g("o-v").value) { S.vol = +g("o-v").value; S.sound = true; } else S.sound = false; S.text = g("o-t").checked; S.all = g("o-a").checked; save(); show(true); });

/* ---------- addresses ---------- */
function route() { const p = location.hash.replace(/^#\/?/, "").split("/"); return {p: p[0] || "home", n: +p[1], slug: p[1] || ""}; }
function show(stay) {
  const r = route(); document.title = "Fate/Grand Librorum";
  document.querySelectorAll("[data-nav]").forEach((a) => { const on = a.dataset.nav === (r.p === "servant" ? "servants" : r.p); if (on) a.setAttribute("aria-current", "page"); else a.removeAttribute("aria-current"); });
  if (r.p === "home") pageHome(); else if (r.p === "servants") pageServants(); else if (r.p === "servant") pageServant(r.n); else if (r.p === "story") r.slug ? pageChapter(r.slug) : pageStory(); else if (r.p === "skills") pageSkills(); else if (r.p === "classes") pageClasses(stay ? "" : r.slug); else notFound();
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
  else if (d.class) { query = d.class; S.by = "class"; keep["#/servants"] = 0; }
  else if ("retry" in d) show(true);
});
let wait = 0;
document.addEventListener("input", (e) => {
  if (e.target.id === "o-v") e.target.style.setProperty("--v", e.target.value + "%");
  if (e.target.id === "q") { query = e.target.value; clearTimeout(wait); wait = setTimeout(() => { const x = document.getElementById("sh"); if (x) x.innerHTML = shelvesHTML(); }, 90); }
  if (e.target.id === "sq") { sq = e.target.value; clearTimeout(wait); wait = setTimeout(() => { const x = document.getElementById("sl"); if (x) x.innerHTML = skillsHTML(); }, 90); }
});
document.addEventListener("error", (e) => { const i = e.target; if (i.matches && i.matches("[data-art]")) i.remove(); if (i.matches && i.matches("[data-plate]")) { i.hidden = true; if (!i.nextSibling) i.after("No picture for this stage"); } }, true);
document.addEventListener("load", (e) => { const i = e.target; if (i.matches && i.matches("[data-plate]")) { i.hidden = false; if (i.nextSibling) i.nextSibling.remove(); } }, true);
show();
})();
