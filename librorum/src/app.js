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

/* what you've read, kept in this browser and, signed in, on your account (sync.js) */
const KEY = "fgl:v1";
let S = {read: {}, done: {}, open: {}, last: null, name: "", female: false, speed: 48, sound: true, vol: 55, bgm: 100, se: 100, vo: 100, size: 100, lead: 100, glass: 100, calm: false, zoom: 100, small: 75, fx: "more", help: true, look: "gold", font: "", show: "map", ways: {}, parts: {}, spot: {}, novel: {}, got: {}, marks: [], met: {}, text: false, all: false, by: "class"};
try { S = Object.assign(S, JSON.parse(localStorage.getItem(KEY) || "{}")); } catch (e) { /* starts empty */ }
const write = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { /* private window */ } };
const save = () => { acct.note(); write(); };
const isDone = (id) => !!S.done[id];
const openCh = (id) => S.all || isDone(id);
const locked = (s) => !!s.l && !(S.all || S.open[s.n] || (s.l !== "other" && isDone(s.l)));
const sealed = (s) => !!s.x && locked(s);
// every chapter in order. c.jp: NA doesn't have it yet, so it plays in Japanese, from Atlas's copy of the Japanese game (JST has all of its pictures and sounds)
const NA = CH, JST = ST.replace("/NA/", "/JP/"), nextUp = () => NA.find((c) => !isDone(c.id));
// what came in from another device shows at once, except under an open window
const acct = window.FGL_SYNC.make({S: S, write: write, far: () => howFar(), fresh: () => { if (document.body.classList.contains("reading") || document.querySelector("dialog[open]") || document.activeElement.matches("input")) return; const y = scrollY; show(true); scrollTo(0, y); }});
const img = (s, n) => `${ST}CharaGraph/${s.i}/${s.i}${n > 2 ? "b@" + (n - 2) : "a@" + n}.png`;
const lockWhy = (s) => s.l === "other" ? "This note gives away another Fate story or an event." : `This note gives away part of ${(CHB.get(s.l) || {nm: "a later chapter"}).nm}.`;

const LOCK = '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="5" y="10.500" width="14" height="9.500" rx="2"/><path d="M8 10.500V7.500a4 4 0 0 1 8 0v3"/></svg>', FIND = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="10.500" cy="10.500" r="6"/><path d="m15 15 5 5"/></svg>';
const title1 = (s) => s.n === 417 ? "Space Ereshkigal" : s.nm;

/* light or dark: the device's choice until you press the button. The look is F/GI's gold one, or paper, Librorum's first design (paper.css). */
const sysDark = matchMedia("(prefers-color-scheme:dark)"), tb = document.getElementById("theme-btn");
// the fonts computers bring themselves; nothing is loaded for them, a device without one shows the next in line
const FONTS = {Arial: "Arimo,Helvetica,sans-serif", "Book Antiqua": "Palatino,serif", Calibri: "Carlito,Candara,sans-serif", Cambria: "Caladea,Georgia,serif", Candara: "Optima,sans-serif", "Century Gothic": "Futura,sans-serif", Consolas: "Menlo,monospace", Constantia: "Georgia,serif", Corbel: "sans-serif", "Courier New": "Cousine,monospace", "Franklin Gothic Medium": "sans-serif", Garamond: "Georgia,serif", Georgia: "Gelasio,serif", Helvetica: "Arimo,Arial,sans-serif", "Palatino Linotype": "Palatino,serif", "Segoe UI": "system-ui,sans-serif", Tahoma: "Verdana,sans-serif", "Times New Roman": "Tinos,Times,serif", "Trebuchet MS": "sans-serif", Verdana: "Geneva,sans-serif"};
const hasFont = (n) => { const g = document.createElement("canvas").getContext("2d"), w = (f) => { g.font = "40px " + f; return g.measureText("mmmwwiilliAQ07&").width; }; return ["monospace", "serif", "sans-serif"].some((b) => w(`"${n}",${b}`) !== w(b)); };
function letters() { const h = document.documentElement, f = Object.hasOwn(FONTS, S.font) ? FONTS[S.font] : ""; h.toggleAttribute("data-font", !!f); if (f) h.style.setProperty("--own", `"${S.font}",${f}`); else h.style.removeProperty("--own"); }
function theme() { letters(); const d = S.theme ? S.theme === "dark" : sysDark.matches; document.documentElement.dataset.theme = d ? "dark" : "light"; if (S.look === "paper") document.documentElement.dataset.look = "paper"; else delete document.documentElement.dataset.look; tb.innerHTML = d ? '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 3v2M12 19v2M3 12h2M19 12h2M5.600 5.600 7 7M17 17l1.400 1.400M5.600 18.400 7 17M17 7l1.400-1.400"/></svg>' : '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M19.500 14.500A8 8 0 0 1 9.500 4.500a8 8 0 1 0 10 10z"/></svg>'; tb.title = d ? "Light look" : "Dark look"; tb.setAttribute("aria-label", d ? "Switch to the light look" : "Switch to the dark look"); sky(true); }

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
const spin = () => { if (S.look === "paper" || calm.matches || document.hidden || document.body.classList.contains("reading")) return; turn += .0035; sky(); };
addEventListener("resize", () => { clearTimeout(skyT); skyT = setTimeout(() => sky(true), 80); });
sysDark.addEventListener("change", theme); theme(); setInterval(spin, 50);

/* ---------- home ---------- */
const hello = () => { const h = new Date().getHours(), m = S.name || "Master"; return h < 5 ? `Still up, ${m}?` : h < 12 ? `Good morning, ${m}.` : h < 18 ? `Good afternoon, ${m}.` : `Good evening, ${m}.`; };
const first1 = () => { const s = BY.get(417); return `<a class="first1" href="#/servant/417" style="${cl(s)}"><img src="${img(s, 1)}" alt=""><div><small>First book on the shelf</small><b>${esc(title1(s))}</b><p>${esc(first(s.w, 2))}</p></div></a>`; };
function hand() {
  // Space Ereshkigal in the middle, with six others who aren't sealed: a new hand every day
  const day = Math.floor(Date.now() / 864e5), l = SV.filter((s) => s.r === 5 && s.n !== 417 && !sealed(s)), six = []; let k = day * 37 + 11; while (six.length < 6 && l.length) { k = (k * 48271) % 2147483647; six.push(l.splice(k % l.length, 1)[0]); }
  return [...six.slice(0, 3), BY.get(417), ...six.slice(3)];
}
const first = (s, n) => String(s || "").split(/(?<=[.!?]) /).slice(0, n).join(" ");
const face = (s) => `<img src="${ST}Servants/Status/${s.i}/status_servant_1.png" alt="" width="256" height="256" loading="lazy" data-art>`;
// one of a list for today, another one tomorrow
const daily = (l, salt, ok) => { let i = (Math.floor((Date.now() - new Date().getTimezoneOffset() * 6e4) / 864e5) * 7919 + salt * 104729) % l.length; for (let k = 0; k < l.length; k++, i = (i + 1) % l.length) if (!ok || ok(l[i])) return l[i]; return null; };
const faces = (l, small) => `<ul class="faces">${l.map((s) => `<li><a href="#/servant/${s.n}" style="${cl(s)}">${face(s)}<span>${esc(title1(s))}</span>${small ? `<small>${esc(small(s))}</small>` : ""}</a></li>`).join("")}</ul>`;
/* Only what you can read already: nobody whose note is still locked, and nobody's part in a chapter you haven't finished. */
function pageHome() {
  const c = S.last && CHB.get(String(S.last.war)), nx = c || nextUp(), done = NA.filter((x) => isDone(x.id)).length, h = hand(), free = SV.filter((s) => !locked(s) && !sealed(s) && s.w);
  const one = daily(SV, 1, (s) => free.includes(s) && !h.includes(s)), sk = daily(Object.keys(D.skills), 2), wd = daily(D.words, 3, (w) => !shutW(w)), ce = daily(CE, 4, (e) => !hidden(e) && e.r > 3), own = free.filter((s) => s.s.some((f) => f.some((k) => k[1] === sk)));
  const met = [...new Set(NA.filter((x) => isDone(x.id)).reverse().flatMap((x) => x.cast))].map((n) => BY.get(n)).filter((s) => s && !sealed(s)), seen = (S.seen || []).map((n) => BY.get(n)).filter((s) => s && !sealed(s));
  const places = new Map(); SV.forEach((s) => { if (s.p && !sealed(s)) places.set(s.p, (places.get(s.p) || 0) + 1); });
  const pct = c && S.spot[S.last.q] ? far(S.spot[S.last.q]) : 0;
  main.innerHTML = `<div class="hero"><div><h1>${esc(hello())}</h1><p>${SV.length} servants to read about, and ${done ? `${done} of ${NA.length} chapters behind you` : `${NA.length} chapters of story, from the very first scene`}.</p>
    <div class="acts">${c ? '<button type="button" class="btn go" data-resume>Continue reading</button>' : nx ? `<a class="btn go" href="#/story/${esc(nx.slug)}">Start the story</a>` : ""}<a class="btn" href="#/servants">All servants</a><a class="btn ghost" href="#/servant/417">Space Ereshkigal</a></div></div>
    ${S.look === "paper" ? first1() : `<div class="fan">${h.map((s, i) => `<a class="gcard" href="#/servant/${s.n}" style="--k:${i - 3};z-index:${9 - Math.abs(i - 3)}" aria-label="${esc(title1(s))}"><img src="${img(s, 1)}" alt=""></a>`).join("")}<div class="cap"><b>Space Ereshkigal</b><span>${esc(cname("beast"))} · first on the shelf</span></div></div>`}</div>
    <section class="hs"><div class="hd"><h2>The story</h2><span>${done} of ${NA.length} chapters read</span><a href="#/collection">Your music and pictures</a><a href="#/story">All chapters</a></div>
      ${nx ? `<a class="on box" href="#/story/${esc(nx.slug)}">${bar(nx)}<span><span class="lab">${c ? "Where you are" : "Up next"}</span><b${c ? " data-last" : ""}>${c ? esc(S.last.title) : esc(nx.nm)}</b><span>${c ? esc(nx.nm) + (pct ? `, ${pct}% in` : "") : esc(nx.pre)}</span></span></a>` : ""}
      <div class="way" tabindex="0" role="group" aria-label="Every chapter in order">${NA.map((x) => `<a href="#/story/${x.slug}" class="${nx && x.id === nx.id ? "at" : isDone(x.id) ? "ok" : ""}" aria-label="${esc(x.nm)}${isDone(x.id) ? ", read" : ""}">${bar(x)}</a>`).join("")}</div></section>
    <section class="hs" id="race" hidden></section>
    <a class="box wbox" href="#/world">${window.FGL_WORLD.picture()}<span><span class="lab">Where and when</span><b>The world, from the first myths to now</b><span>Every chapter you’ve been to and everybody you can summon, at their own place and in their own time.</span></span></a>
    <section class="hs"><div class="hd"><h2>Today in the library</h2><span>Something new every day</span></div><div class="duo">
      ${one ? `<a class="box day" href="#/servant/${one.n}" style="${cl(one)}"><img class="big" src="${img(one, 1)}" alt="" loading="lazy" data-art><span><span class="lab">Somebody to meet</span><b>${esc(title1(one))}</b><span class="k">${cicon(one.c)}${esc(cname(one.c))}${one.p ? ", " + esc(one.p) : ""}</span><span>${esc(first(one.w, 2))}</span>${one.y ? `<span class="why">Why ${/^[AEIOU]/.test(cname(one.c)) ? "an" : "a"} ${esc(cname(one.c))}? ${esc(first(one.y, 2))}</span>` : ""}</span></a>` : ""}
      <div class="box day2"><span class="lab">Skill of the day</span><b>${esc(sk)}</b><p>${esc(D.skills[sk])}</p>${own.length ? `<span class="lab">Who has it</span>${faces(own.slice(0, 6))}` : ""}</div>
      ${ce ? `<a class="box wday eday" href="#/essence/${ce.n}"><img src="${cardArt(ce)}" alt="" loading="lazy" data-art><span><span class="lab">Card of the day</span><b>${esc(ce.nm)}</b><span>${esc(whatIs(ce))}. Turn it over to read what’s on the back.</span></span></a>` : ""}
      <a class="box wday" href="#/words/${slug(wd.w)}"><span class="lab">What even is that</span><b>${esc(wd.w)}</b><span>${esc(wd.s)} ${esc(first(wd.t, 2))}</span></a></div></section>
    ${seen.length ? `<section class="hs"><div class="hd"><h2>Pages you opened</h2></div>${faces(seen.slice(0, 10))}</section>` : ""}
    ${met.length ? `<section class="hs"><div class="hd"><h2>People you've met</h2><span>From the chapters you finished</span></div>${faces(met.slice(0, 20))}</section>` : ""}
    <section class="hs"><div class="hd"><h2>By class</h2><a href="#/classes">What the classes mean</a></div><div class="cg">${D.classes.map((k) => `<a class="box" href="#/servants" data-class="${esc(k.nm)}" style="--cl:${COLOR[k.c] || "#4b5673"}">${cicon(k.c)}<b>${esc(k.nm)}</b><span>${SV.filter((s) => s.c === k.c).length}</span></a>`).join("")}</div></section>
    <section class="hs"><div class="hd"><h2>By where they come from</h2></div><div class="pg">${[...places].sort((a, b) => b[1] - a[1]).slice(0, 18).map(([p, n]) => `<a href="#/servants" data-place="${esc(p)}">${esc(p)} <span>${n}</span></a>`).join("")}</div></section>`;
  const w = main.querySelector(".way"), at = w.querySelector(".at"); if (at) w.scrollLeft = at.offsetLeft - (w.clientWidth - at.clientWidth) / 2;
  ready(); race();
}
/* the race: you and your friends on F/GI, and only how far everyone is. No names of chapters, those could be ahead of you. */
// d: chapters finished, w: the chapter you're in, p: how much of its scenes you've read (null: its sections aren't in this browser)
function howFar() {
  const d = NA.filter((c) => isDone(c.id)).length, l = S.last && CHB.get(String(S.last.war)), c = l && !isDone(l.id) ? l : nextUp(); if (!c) return {d: d, w: 0, p: 0};
  let w = wars[c.id]; if (!w) try { w = JSON.parse(localStorage.getItem(warKey(c.id)) || "null"); } catch (e) { /* not known */ }
  if (!w || !w.q || !w.q[0].p) return {d: d, w: c.id, p: (S.read[c.id] || []).length ? null : 0};
  let n = 0, all = 0; w.q.forEach((q) => { const ok = doneParts(c, q), sp = S.spot[q.id]; all += q.u.length; n += q.p.filter((ph, i) => ok.includes(ph) || (sp && i < sp.s && ph === q.p[sp.s])).length; });
  return {d: d, w: c.id, p: Math.min(99, Math.floor(n / all * 100))};
}
let racers = null, racedAt = 0;
function race() {
  if (!acct.on) return; drawRace(); if (Date.now() - racedAt < 30000) return; racedAt = Date.now();
  fetch("/api/reading/friends", {cache: "no-store"}).then((r) => { if (!r.ok) throw new Error(r.status); return r.json(); }).then((r) => { racers = r; drawRace(); }).catch(() => { racedAt = 0; });
}
function drawRace() {
  const e = document.getElementById("race"); if (!e || !racers) return; const n = NA.length, me = racers.me, l = [{...me, me: true, far: howFar()}, ...racers.friends].map((x) => ({...x, d: Math.min(n, x.far.d), p: x.far.d >= n ? 0 : x.far.p || 0})).sort((a, b) => b.d - a.d || b.p - a.p || a.name.localeCompare(b.name));
  const pic = (x) => x.face ? `<img src="${x.own ? `/api/pics/${esc(x.id)}/${esc(x.face)}` : `${JST}Faces/f_${esc(x.face)}.png`}" alt="" width="44" height="44" data-art>` : "", at = (x) => x.d >= n ? "Every chapter read" : !x.d && !x.p ? "At the start" : `${x.d} of ${n} chapters${x.p ? `, and ${x.p}% of the next` : ""}`;
  e.innerHTML = `<div class="hd"><h2>The race</h2><span>How far you and your friends are, and nothing about what happens there</span></div><ol class="race box">${l.map((x) => `<li${x.me ? ' class="you"' : ""}><span class="rpic"><i aria-hidden="true">${esc([...x.name][0].toUpperCase())}</i>${pic(x)}</span><b>${esc(x.name)}${x.me ? " <small>you</small>" : ""}</b><span class="rway" aria-hidden="true"><i style="--v:${((x.d + x.p / 100) / n * 100).toFixed(2)}%"></i></span><span class="rat">${at(x)}</span></li>`).join("")}</ol>${l.length < 2 ? '<p class="src">Your friends on Fate/Grand Index join in when they open Librorum.</p>' : ""}${S.hide ? '<p class="src">Your friends don’t see you here. You can change that in Settings.</p>' : me.private ? '<p class="src">Your roster on Fate/Grand Index is set to “Only me”, so your friends don’t see you here either.</p>' : ""}`; e.hidden = false;
}

/* ---------- the servants ---------- */
// on paper, a servant is the back of a book: taller with more stars, in the colour of the class
const spine = (s) => `<a class="spine${sealed(s) ? " sealed" : ""}" href="#/servant/${s.n}" style="${sealed(s) ? "" : cl(s) + ";"}--h:${128 + s.r * 11}px" title="${sealed(s) ? "Sealed until you've read further" : esc(title1(s) + ", " + cname(s.c))}" aria-label="${sealed(s) ? "Sealed book number " + s.n : esc(`${title1(s)}, ${cname(s.c)}, ${s.r} stars`)}"><span><i>${sealed(s) ? "Sealed" : esc(title1(s))}</i><em>${s.n}</em></span></a>`;
const tile = (s) => S.look === "paper" ? spine(s) : sealed(s)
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
const wiki = (s) => "https://fategrandorder.fandom.com/wiki/" + encodeURIComponent(s.k || s.nm.replace(/ /g, "_")).replace(/%2F/g, "/");
function pageServant(n) {
  const s = BY.get(n); if (!s) return notFound();
  const i = SV.indexOf(s), prev = SV[i - 1], next = SV[i + 1], shut = locked(s), hide = sealed(s);
  document.title = (hide ? "Sealed" : title1(s)) + " · Fate/Grand Librorum";
  const nav = `<nav class="crumb" aria-label="Servants before and after"><a href="#/servants">All servants</a><span>${prev ? `<a href="#/servant/${prev.n}">No. ${prev.n}</a>` : ""}${prev && next ? " · " : ""}${next ? `<a href="#/servant/${next.n}">No. ${next.n}</a>` : ""}</span></nav>`;
  if (hide) { main.innerHTML = nav + `<article class="sheet"><h1>A sealed page</h1><p class="sub">No. ${s.n}</p><div class="seal"><p>Even the name on this one would spoil the story. It opens by itself when you finish the chapter it belongs to.</p><button type="button" class="btn" data-open="${s.n}">Break the seal anyway</button></div><a class="btn go" href="#/story">Go to the story</a></article>`; return; }
  S.seen = [n, ...(S.seen || []).filter((x) => x !== n)].slice(0, 12); save();
  const title = title1(s);
  const seal = `${s.safe ? `<p class="say first">${esc(s.safe)}</p>` : ""}<div class="seal"><p>${esc(lockWhy(s))} It opens when you’ve read that far.</p><button type="button" class="btn" data-open="${s.n}">Show it anyway</button></div>`;
  const lore = shut ? `<h2>Who they are</h2>${seal}`
    : s.m ? s.m.map(([h, ps], k) => `<h2>${esc(h)}</h2>${ps.map((p, j) => `<p class="say${!k && !j ? " first" : ""}">${esc(p)}</p>`).join("")}`).join("") + `<h2>In short: why ${esc(cname(s.c))}?</h2><p class="say">${esc(s.y)}</p>${srcLine(s)}`
    : s.w ? `<h2>Who they are</h2><p class="say first">${esc(s.w)}</p><h2>Why ${esc(cname(s.c))}?</h2><p class="say">${esc(s.y)}</p>${srcLine(s)}` : '<p class="say">Nobody has written this one yet.</p>';
  const skill = (forms) => { const k = forms[0], nt = shut ? "" : skillNote(s, k[0], k[1]); return `<div class="sk"><h3>${esc(k[0])} <small>Cooldown ${k[3]}${k[4] !== k[3] ? " to " + k[4] : ""}</small></h3>${nt ? `<p>${esc(nt)}</p>` : ""}<p class="fx">${esc(k[2])}</p>${forms.length > 1 ? `<details><summary>${forms.length - 1} other ${forms.length === 2 ? "form" : "forms"}</summary>${forms.slice(1).map((f) => `<p><b>${esc(f[0])}</b><br>${esc(f[2])}</p>`).join("")}</details>` : ""}</div>`; };
  const cast = NA.filter((c) => c.cast.includes(s.n)), seen = cast.filter((c) => openCh(c.id)), near = SV.filter((o) => o !== s && s.p && o.p === s.p && !sealed(o) && root(o) !== root(s)), kn = kin(s), ces = CE.filter((e) => e.o === s);
  main.innerHTML = nav + `<article class="spread" style="${cl(s)}"><section class="pl"><figure class="plate"><img src="${img(s, 1)}" alt="${esc(title)}, first stage" data-plate></figure><div class="stages" role="group" aria-label="Ascension art">${[1, 2, 3, 4].map((k) => `<button type="button" data-stage="${k}" aria-pressed="${k === 1}">${["I", "II", "III", "IV"][k - 1]}</button>`).join("")}</div>
    <dl class="facts" id="facts"><dt>Class</dt><dd><a href="#/classes/${s.c}">${esc(cname(s.c))}</a></dd><dt>Rarity</dt><dd>${s.r} ${s.r === 1 ? "star" : "stars"}</dd>${s.p ? `<dt>From</dt><dd>${esc(s.p)}</dd>` : ""}${s.t !== undefined && !shut ? `<dt>When</dt><dd>${esc(window.FGL_WORLD.when(s))}</dd>` : ""}<dt>Profile</dt><dd id="fl">Loading from Atlas Academy…</dd></dl></section>
    <section><header class="tt"><h1>${esc(title)}</h1><p>${esc(cname(s.c))}, No. ${s.n}</p>
    <nav class="out" aria-label="${esc(title)} elsewhere"><a class="btn go" href="https://fategrandindex.com/#past/${s.n}" target="_blank" rel="noopener">Open in Past Chaldea</a><span>or look them up on <a href="https://apps.atlasacademy.io/db/NA/servant/${s.n}" target="_blank" rel="noopener">Atlas Academy</a> or the <a href="${esc(wiki(s))}" target="_blank" rel="noopener">F/GO wiki</a></span></nav></header>${lore}
    ${cast.length ? `<h2>In the story</h2>${seen.length ? `<ul class="chips">${seen.map((c) => `<li><a href="#/story/${c.slug}">${esc(c.nm)}</a></li>`).join("")}</ul>` : ""}${cast.length > seen.length ? `<p class="src">${seen.length ? "They also turn up" : "They turn up"} in ${seen.length ? "chapters" : "a chapter"} you haven’t finished. We’ll list ${cast.length - seen.length === 1 ? "it" : "them"} once you have.</p>` : ""}` : ""}
    ${ces.length ? `<h2>Their Craft Essences</h2><div class="ces">${ces.map(cardRow).join("")}</div>` : ""}
    <h2>Skills</h2>${s.s.map(skill).join("") || "<p>No skills recorded for this form.</p>"}
    ${s.np.length ? `<h2>Noble Phantasm</h2>${s.np.map((k, j) => { const nt = !shut && s.sn && s.np.findIndex((o) => o[0] === k[0]) === j && s.sn[k[0]]; return `<div class="sk"><h3>${esc(k[0])} <small>${[k[4], k[1] && "Rank " + k[1], k[2]].filter(Boolean).map(esc).join(", ")}</small></h3>${nt ? `<p>${esc(nt)}</p>` : ""}<p class="fx">${esc(k[3])}</p></div>`; }).filter((h, j, a) => a.indexOf(h) === j).slice(0, 4).join("")}` : ""}
    ${s.ps.length ? `<h2>Class skills</h2>${s.ps.map((k) => { const nt = shut && s.sn ? "" : skillNote(s, k[0], k[1]); return `<div class="sk"><h3>${esc(k[0])}</h3>${nt ? `<p>${esc(nt)}</p>` : ""}<p class="fx">${esc(k[2].length > 420 ? k[2].slice(0, k[2].indexOf(".") + 1) : k[2])}</p></div>`; }).join("")}` : ""}
    ${kn.length ? `<h2>Other versions of them</h2>${chips(kn)}` : ""}${near.length ? `<h2>From the same place</h2>${chips(near.slice(0, 14))}` : ""}
    ${s.src && !shut ? `<h2>Where we checked this</h2><p class="say">Who they are in Fate comes from their in-game profile and their lines. The real history and the old stories come from here.</p><ul class="from">${s.src.map(([nm, u]) => `<li><a href="${esc(u)}" target="_blank" rel="noopener">${esc(nm)}</a></li>`).join("")}</ul>` : ""}</section></article>`;
  getFacts(s).then((f) => {
    const at = document.getElementById("fl"); if (!at || route().n !== n) return;
    const st = f.st, row = (a, b) => b ? `<dt>${a}</dt><dd>${esc(b)}</dd>` : "";
    at.previousElementSibling.remove(); at.outerHTML = row("Origin", f.or) + row("Region", f.rg) + row("Alignment", f.al) + row("Height, weight", f.hw) + (st.strength ? `<dt>Parameters</dt><dd>${[["STR", st.strength], ["END", st.endurance], ["AGI", st.agility], ["MAG", st.magic], ["LCK", st.luck], ["NP", st.np]].map(([a, b]) => `${a}&nbsp;${esc(b)}`).join(", ")}</dd>` : "") + row("Voice", f.cv) + row("Artist", (f.il || "").trim());
  }).catch(() => { const at = document.getElementById("fl"); if (at && route().n === n) at.textContent = "Couldn’t reach Atlas Academy. Reload to try again."; });
}

/* ---------- the Craft Essences ---------- */
// every card has a text on its back, and what a servant gives you on Valentine's Day comes with a scene of its own
const CE = D.ces.map(([n, i, nm, r, k, o, v]) => ({n: n, i: i, nm: nm, r: r, k: k, o: BY.get(o) || null, v: v || 0})), CES = new Map(CE.map((e) => [e.n, e]));
const KINDS = [["b", "Bond", "What a servant hands you once they trust you completely. The closest thing they have to a diary."], ["v", "Valentine", "What they gave you on Valentine’s Day. Nearly all of them come with a small scene, and they say every word of it out loud."], ["e", "Events", "Souvenirs from the events, with a story on every one."], ["c", "Celebrations", "Anniversaries, posters and portraits."], ["a", "Everyday", "The ones that have been around since the start."], ["", "All", "Everything there is, in the order it came out."]];
const cardArt = (e) => `${ST}CharaGraph/${e.i}/${e.i}a.png`, cardFace = (e) => `${ST}Faces/f_${e.i}0.png`, hidden = (e) => !!e.o && sealed(e.o);
const whatIs = (e) => e.k === "b" ? `${title1(e.o)}’s bond card` : e.k === "v" ? `A Valentine’s gift from ${title1(e.o)}` : e.k === "e" ? "From an event" : e.k === "c" ? "A celebration card" : "An everyday card";
let kind = "b", eq = "", rest = 240;
const cardTile = (e) => hidden(e) ? `<a class="book sealed" href="#/essence/${e.n}" title="Sealed until you've read further" aria-label="Sealed card number ${e.n}"><span class="art">${LOCK}<i class="no">${e.n}</i></span><b>Sealed</b></a>`
  : `<a class="book ce" href="#/essence/${e.n}"${e.o ? ` style="${cl(e.o)}"` : ""}><span class="art"><img src="${cardFace(e)}" alt="" width="128" height="128" loading="lazy" data-art><i class="st">${"★".repeat(e.r)}</i>${S.got[e.n] ? '<i class="seen" title="You’ve seen this scene"></i>' : ""}<i class="no">${e.n}</i></span><b>${esc(e.nm)}</b>${e.o ? `<small>${esc(title1(e.o))}</small>` : ""}</a>`;
const cardRow = (e) => `<a class="cer" href="#/essence/${e.n}"><img src="${cardFace(e)}" alt="" width="128" height="128" loading="lazy" data-art><span><span class="lab">${e.v ? "Valentine’s gift, with a scene" : e.k === "v" ? "Valentine’s gift" : "Bond card"}</span><b>${esc(e.nm)}</b></span></a>`;
function essences() {
  const q = fold(eq.trim()), l = CE.filter((e) => (!kind || e.k === kind) && (!q || (!hidden(e) && (fold(e.nm).includes(q) || (e.o && fold(title1(e.o)).includes(q)) || String(e.n) === q))));
  return kind === "b" || kind === "v" ? l.sort((a, b) => a.o.n - b.o.n || a.n - b.n) : l;
}
function drawEssences() {
  const x = document.getElementById("el"); if (!x) return; const l = essences(), other = !l.length && kind && eq ? CE.filter((e) => !hidden(e) && fold(e.nm).includes(fold(eq.trim()))).length : 0;
  x.innerHTML = l.length ? `<div class="books">${l.slice(0, rest).map(cardTile).join("")}</div>${l.length > rest ? `<p class="acts"><button type="button" class="btn" data-rest>Show more, ${l.length - rest} to go</button></p>` : ""}` : `<p class="none">No card here matches “${esc(eq)}”. ${other ? `There ${other === 1 ? "is one" : "are " + other} under All.` : "Try a card’s name or a servant."}</p>`;
}
function pageEssences() {
  document.title = "Craft Essences · Fate/Grand Librorum"; const k = KINDS.find((x) => x[0] === kind);
  main.innerHTML = `<div class="lead"><h1>Craft Essences</h1><p>You’ve been slapping these on your servants for the stats. Every single one has a little story on the back.</p></div>
    <div class="tools"><label class="find">${FIND}<input type="search" id="eq" value="${esc(eq)}" placeholder="Card or servant" aria-label="Search the Craft Essences"></label><div class="seg" role="group" aria-label="Which ones">${KINDS.map(([v, t]) => `<button type="button" data-kind="${v}" aria-pressed="${v === kind}">${t}</button>`).join("")}</div><button type="button" class="btn" data-luck>Draw a card</button></div>
    <p class="kd">${k[2]}</p><div id="el"></div>`;
  drawEssences();
}
const backs = new Map();
async function back(e) {
  if (!backs.has(e.n)) { const r = await fetch(`${API}equip/${e.i}?lore=true`); if (!r.ok) throw new Error(r.status); const p = (await r.json()).profile || {}; backs.set(e.n, {t: (p.comments || []).map((c) => c.comment).join("\n\n").trim(), il: (p.illustrator || "").replace(/^[\s-]+$/, "").trim()}); }
  return backs.get(e.n);
}
function pageEssence(n) {
  const e = CES.get(n); if (!e) return notFound();
  const l = CE.filter((x) => x.k === e.k), s = e.o; if (s) l.sort((a, b) => a.o.n - b.o.n || a.n - b.n); const i = l.indexOf(e), prev = l[i - 1], next = l[i + 1], shut = !!s && locked(s);
  document.title = (hidden(e) ? "Sealed" : e.nm) + " · Fate/Grand Librorum";
  const nav = `<nav class="crumb" aria-label="Cards before and after"><a href="#/essences">All Craft Essences</a><span>${prev ? `<a href="#/essence/${prev.n}">Previous</a>` : ""}${prev && next ? " · " : ""}${next ? `<a href="#/essence/${next.n}">Next</a>` : ""}</span></nav>`;
  if (hidden(e)) { main.innerHTML = nav + `<article class="sheet"><h1>A sealed card</h1><p class="sub">No. ${e.n}</p><div class="seal"><p>Whose card this is would spoil the story. It opens by itself when you finish the chapter it belongs to.</p><button type="button" class="btn" data-open="${s.n}">Break the seal anyway</button></div></article>`; return; }
  const mine = s ? CE.filter((x) => x.o === s && x !== e) : [], spot = S.spot["ce" + e.n];
  main.innerHTML = nav + `<article class="spread essence"${s ? ` style="${cl(s)}"` : ""}><section class="pl"><figure class="plate ceart"><img src="${cardArt(e)}" alt="The picture on the card" data-plate></figure><button type="button" class="btn" data-luck>Draw another card</button></section>
    <section><header class="tt"><h1>${esc(e.nm)}</h1><p>${"★".repeat(e.r)} ${esc(whatIs(e))}, No. ${e.n}</p></header>
    ${shut ? `<div class="seal"><p>${esc(lockWhy(s).replace("This note", "This card"))} It opens when you’ve read that far.</p><button type="button" class="btn" data-open="${s.n}">Show it anyway</button></div>` : `${e.v ? `<div class="cscene"><span><span class="lab">The scene that comes with it</span><b>${esc(title1(s))} has something for you</b><span>Voiced from start to finish, so turn your sound on. In Japanese, with the English text.</span></span><button type="button" class="btn go" data-scene="${e.n}">${spot ? "Go on" : S.got[e.n] ? "Play it again" : "Play the scene"}</button></div>` : ""}
    <h2>On the back</h2><div class="verso" id="bk">Loading from Atlas Academy…</div>`}
    ${s ? `<h2>${e.k === "v" ? "Who it’s from" : "Whose it is"}</h2>${faces([s])}` : ""}${mine.length ? `<h2>More of theirs</h2><div class="ces">${mine.map(cardRow).join("")}</div>` : ""}</section></article>`;
  if (!shut) back(e).then((b) => {
    const x = document.getElementById("bk"); if (!x || route().n !== n) return;
    x.innerHTML = b.t.split(/\n\s*\n/).map((p) => `<p>${esc(p.trim())}</p>`).join("") + (b.il ? `<p class="src">Drawn by ${esc(b.il)}</p>` : "");
  }).catch(() => { const x = document.getElementById("bk"); if (x && route().n === n) x.innerHTML = 'Couldn’t reach Atlas Academy. <button type="button" class="linkb" data-retry>Try again</button>'; });
}
/* the chapter a quest of the main story belongs to: scenes ask whether you've been there, and keep quiet about it if you haven't */
const chapterOf = (q) => { const k = Math.floor(q / 100); return {30009: 308, 30010: 308, 30011: 309, 30012: 310, 30013: 311}[k] || Math.floor(k / 100) + k % 100; };
function readScene(e, at, look) {
  if (!e || !e.v) return; const id = "ce" + e.n, t = `${title1(e.o)}, Valentine’s Day`, f = String(e.v); if (!tune.a.paused) tune.a.pause();
  window.FGL_READER.open({
    title: t, scripts: [`${ST}Script/94/${f.slice(0, 4)}/${f}.txt`], from: at || S.spot[id] || {s: 0, n: 0, c: []}, opts: optsNow(), lore: (name) => loreCard(name, {cast: [e.o.n]}), onOpt: (k, v) => { S[k] = v; save(); }, words: hardWords, word: wordCard,
    cleared: (q) => q < 9e7 && openCh(chapterOf(q)), has: (id) => CE.some((x) => x.i === id && S.got[x.n]), ...keeper("ce", e.n), onScene: () => {}, onSpot: (s) => { if (look) return; S.spot[id] = s; save(); },
    onDone: () => { if (look) return; delete S.spot[id]; S.got[e.n] = 1; save(); }, next: null, back: "Back to the card", over: {title: e.nm, text: `From ${title1(e.o)}, for you.`, pic: cardArt(e)},
    onClose: () => { if (route().p === "essence") pageEssence(route().n); else if (route().p === "collection") drawColl(); }
  });
}

/* ---------- the story ---------- */
const PARTS = [["1", "Part 1: Observer on Timeless Temple"], ["1.5", "Part 1.5: Epic of Remnant"], ["2", "Part 2: Cosmos in the Lostbelt"], ["oc", "Ordeal Call"], ["jp", "Only in Japan so far"]];
const wars = {}, warKey = (id) => "fgl:war:" + ((CHB.get(String(id)) || {}).jp ? "jp:" : "") + id;
// the last chapter's prologue is a chapter of its own on the story screen, but its scenes stand at the front of the chapter itself
const SHARED = {406: [407, (q) => q.id < 4000700], 407: [407, (q) => q.id >= 4000700]};
async function war(id) {
  if (wars[id]) return wars[id];
  const jp = !!(CHB.get(String(id)) || {}).jp, [from, mine] = (jp && SHARED[id]) || [id, () => true], k = warKey(id); let old = null; try { old = JSON.parse(localStorage.getItem(k) || "null"); } catch (e) { /* fetched again */ }
  if (old && !old.q[0].p) old = null; // from before sections had parts
  if (old && old.v === 4 && Date.now() - old.t < 7 * 864e5) return wars[id] = old;
  try {
    const r = await fetch(jp ? `${API.replace("/NA/", "/JP/")}war/${from}?lang=en` : API + "war/" + id); if (!r.ok) throw new Error(r.status);
    const w = await r.json(), at = new Map(); w.spots.forEach((s) => s.quests.forEach((q) => at.set(q, s.id))); const told = w.spots.flatMap((s) => s.quests).filter((q) => mine(q) && q.phaseScripts.some((p) => p.scripts.length) && !(q.flags || []).includes("branch")), first = told.filter((q) => q.type === "main"), qs = first.length ? first : told; // an event that became a chapter can have only event quests
    /* in the order of the game: by priority, or by id in the few chapters where some priorities were never filled in (they're below
       zero, and would put the prologue last). A quest that plays the same scenes as an earlier one is another way through a battle. */
    const by = qs.some((q) => q.priority < 0) ? (a, b) => a.id - b.id : (a, b) => b.priority - a.priority || a.id - b.id, seen = new Set(), list = [];
    // (a "branch" is the other way a battle can end: its scene stands in for one of the section's own, it isn't a section)
    for (const q of qs.sort(by)) {
      const l = q.phaseScripts.slice().sort((a, b) => a.phase - b.phase).flatMap((p) => p.scripts.map((s) => [s.script, p.phase])).filter(([u]) => /^https:\/\/static\.atlasacademy\.io\//.test(u)), same = l.map((x) => x[0]).join();
      if (!l.length || seen.has(same)) continue; seen.add(same);
      // s: the number the game gives it, t: or the word it has instead ("Prologue"), p: which part each scene of u belongs to
      const str = (q.chapterSubStr || "").replace("プロローグ", "Prologue").replace("エピローグ", "Epilogue"), bare = jp && (q.flags || []).includes("disableChapterSub"), no = /^Section (\d+)/.exec(str);
      list.push({id: q.id, o: at.get(q), n: q.name.trim(), s: no ? no[1] : !str && !bare && q.chapterSubId > 0 && q.chapterSubId < 90 ? String(q.chapterSubId) : "", t: no ? "" : str.replace(/:/g, "").trim(), u: l.map((x) => x[0]), p: l.map((x) => x[1])});
    }
    if (!list.length) throw new Error("empty");
    // o: the places the story goes to, m: the maps they are on (a picture, its size, its music)
    const o = {}; w.spots.forEach((p) => { if (!p.blankEarth && (p.x || p.y) && p.x < 9e4 && list.some((q) => q.o === p.id)) o[p.id] = {n: (p.name || "").trim(), x: p.x, y: p.y, m: p.mapId, i: p.image || ""}; });
    const m = (w.maps || []).filter((x) => x.mapImageW && Object.values(o).some((p) => p.m === x.id)).map((x) => ({id: x.id, u: x.mapImage, w: x.mapImageW, h: x.mapImageH, b: x.bgm && x.bgm.audioAsset ? x.bgm.fileName || "" : ""}));
    // a map that is a deep landscape in the game has places far outside its picture. It's drawn as a well (well.js), a keeps which side they're on; for a browser that can't, they go on a sheet of our own, winding down in the order of the story
    m.forEach((x) => { const l = [...new Set(list.map((q) => q.o))].map((k) => o[k]).filter((p) => p && p.m === x.id); if (!l.some((p) => p.x < 0 || p.y < 0 || p.x > x.w || p.y > x.h)) return; x.u = ""; x.deep = 1; l.forEach((p) => { p.a = p.x; }); x.h = Math.max(x.h, 260 + l.length * 190); l.forEach((p, i) => { p.x = Math.round(x.w / 2 + Math.sin(i * 1.15 + .5) * x.w * .27); p.y = Math.round(230 + i * (x.h - 460) / Math.max(1, l.length - 1)); }); });
    // events have no numbers of their own, but some have them in their names
    if (!jp && !list.some((q) => q.s)) { const no = (q) => /^Section (\d+): (.+)/.exec(q.n), any = list.some(no); list.forEach((q, i) => { const m = no(q); if (m) { q.s = m[1]; q.n = m[2]; } else if (!q.t && !any) q.s = String(i + 1); }); }
    wars[id] = {v: 4, t: Date.now(), q: list, o: o, m: m}; try { localStorage.setItem(k, JSON.stringify(wars[id])); } catch (e) { /* no room */ }
    return wars[id];
  } catch (e) { if (old) return wars[id] = old; throw e; }
}
/* sections come in parts, like in the game: 10-1, 10-2. What you finished is in S.parts (the parts of each section) and S.read
   (whole sections), where you stopped in S.spot: the scene, the line and your answers on the way there. */
const partsOf = (q) => [...new Set(q.p)], doneParts = (c, q) => (S.read[c.id] || []).includes(q.id) ? partsOf(q) : S.parts[q.id] || [];
const named = (q) => (q.t ? q.t + ": " : "") + q.n;
const place = (q, ph) => partsOf(q).length < 2 ? (q.s ? `Section ${q.s}: ` : "") + named(q) : q.s ? `${q.s}-${ph}: ${q.n}` : `${named(q)}, part ${ph}`;
const short = (q, ph) => partsOf(q).length < 2 ? (q.s ? "section " + q.s : named(q)) : q.s ? `${q.s}-${ph}` : `${named(q)}, part ${ph}`;
// the spot to go on from in a section: where you stopped, else the first part you haven't read, else the start
function spotIn(c, q) {
  const sp = S.spot[q.id]; if (sp && sp.s < q.u.length) return sp;
  const got = doneParts(c, q), i = q.p.findIndex((ph) => !got.includes(ph)); return {s: Math.max(0, i), n: 0, c: []};
}
const far = (sp) => sp.n > 1 && sp.of ? Math.min(99, Math.round(sp.n / sp.of * 100)) : 0;
// which section you're in: the last one you opened, else the first you haven't finished
function hereIn(c, w) {
  const l = S.last && S.last.war === c.id ? w.q.findIndex((q) => q.id === S.last.q) : -1; if (l >= 0) return l;
  const got = S.read[c.id] || [], i = w.q.findIndex((q) => !got.includes(q.id)); return Math.max(0, i);
}
// opens the reader right where you left it
function resume() {
  const c = S.last && CHB.get(String(S.last.war)); if (!c) return; const to = "#/story/" + c.slug; const go = () => war(c.id).then((w) => { if (route().slug !== c.slug || document.body.classList.contains("reading")) return; const i = hereIn(c, w); readSection(c, w, i, spotIn(c, w.q[i])); }).catch(() => {});
  if (location.hash === to) go(); else { addEventListener("hashchange", () => setTimeout(go), {once: true}); location.hash = to; } // the chapter's page first, so it's there behind the reader
}
// fetches the chapter you're in ahead of time, so going on is instant, and names the place the way the chapter's page does
function ready() {
  const c = S.last && S.last.q && CHB.get(String(S.last.war)); if (!c) return;
  war(c.id).then((w) => { const q = w.q.find((x) => x.id === (S.last || {}).q); if (!q) return; const n = place(q, q.p[spotIn(c, q).s]); if (n === S.last.title) return; S.last.title = n; save(); document.querySelectorAll("[data-last]").forEach((e) => { e.textContent = n; }); }).catch(() => {});
}
/* FGO's own bar for each chapter, the one on its map screen, as on F/GI's Story page. Its number is the chapter's own, except
   for these. "j" pictures are Japan's: those chapters aren't on NA yet. Where the picture doesn't load, a drawn bar with the name stands in. */
const BARS = {303: 304, 304: 305, 305: 307, 306: 308, 307: 309, 308: 312, 309: 313, 310: 315, 311: 317, 404: 405, 405: "j406", 406: "j408", 407: "j410", 500: "j500", 501: "j502", 8348: "event_war_80199", 9088: "event_war_80258", 8354: "event_war_80245", 9136: "event_war_108", 9145: "event_war_110", 9171: "event_war_80467"};
function bar(c) {
  const b = String(BARS[c.id] === undefined ? c.id : BARS[c.id]), jp = b[0] === "j", drawn = `<small>${esc(c.label === c.nm ? "" : c.label)}</small><b>${esc(c.nm)}</b>`;
  return `<span class="bar-c">${b ? `<img src="${ST.replace("/NA/", jp ? "/JP/" : "/NA/")}Banner/${b[0] === "e" ? b : "questboard_cap" + b.replace("j", "")}.png" alt="" loading="lazy" decoding="async" width="450" height="134" data-bar>` : ""}<span class="drawn"${b ? " hidden" : ""}>${drawn}</span></span>`;
}
function pageStory() {
  const nx = nextUp(), lc = S.last && CHB.get(String(S.last.war));
  main.innerHTML = `<div class="lead"><h1>The story</h1><p>Read it in order, scene by scene, like in the game. Recaps, casts and lore notes unlock as you finish each chapter, so nothing gets spoiled.</p><p class="acts"><a class="btn" href="#/world">The map and the line of time</a><a class="btn" href="#/collection">Your music and pictures</a>${begun() ? '<button type="button" class="btn" data-over="all">Reset my progress</button>' : ""}</p></div>` + (lc ? `<div class="left">${bar(lc)}<div><span class="lab">Where you left off</span><b data-last>${esc(S.last.title)}</b><span>${esc(lc.nm)}${S.spot[S.last.q] && far(S.spot[S.last.q]) ? `, ${far(S.spot[S.last.q])}% in` : ""}</span></div><button type="button" class="btn go" data-resume>Continue reading</button></div>` : "") + PARTS.map(([p, t]) => `<h2 class="part">${t}</h2><ol class="chs">${CH.filter((c) => c.part === p).map((c) => {
    const d = isDone(c.id), now = nx && nx.id === c.id, got = (S.read[c.id] || []).length, show = d || now || got || S.all || c.jp;
    return `<li class="${now ? "now" : show ? "" : "shut"}"><a class="pic" href="#/story/${c.slug}" tabindex="-1" aria-hidden="true">${bar(c)}</a><div class="${show ? "" : "shut"}"><span class="lb">${esc(c.label)}${show ? `, ${esc(c.where)}` : ""}</span><h3><a href="#/story/${c.slug}">${esc(c.nm)}</a></h3>${show ? `<p>${esc(c.pre)}</p>` : ""}</div><span class="st${d ? " ok" : ""}">${d ? "Read" : got ? got + " read" : now ? "Up next" : c.jp ? "In Japanese" : "Not yet"}</span></li>`;
  }).join("")}</ol>`).join("") + ownShelf();
  ready();
}
/* stories of our own (own.js): a shelf under the game's chapters, and a page for each */
const OWNS = window.FGL_OWN.stories, ownId = (o, i) => "own-" + o.slug + (o.parts && i !== undefined ? "-" + (i + 1) : ""), ownRead = (o) => o.parts ? o.parts.filter((p, i) => isDone(ownId(o, i))).length : +isDone(ownId(o)), ownPart = (o, i) => S.parts[ownId(o, i)] || [], ownBusy = (o) => o.parts ? o.parts.some((p, i) => S.spot[ownId(o, i)] || ownPart(o, i).length) || (ownRead(o) > 0 && ownRead(o) < o.parts.length) : !!S.spot[ownId(o)], ownBar = (o) => `<span class="bar-c own"><img src="${o.cover}" alt="" width="900" height="268"></span>`;
const ownShelf = () => `<h2 class="part">Stories of our own</h2><p class="src">Made by us and our friends. They aren’t part of Fate/Grand Order’s story, so you can read them whenever you like.</p><ol class="chs">${OWNS.map((o) => { const d = ownRead(o) === (o.parts ? o.parts.length : 1), busy = ownBusy(o); return `<li><a class="pic" href="#/own/${o.slug}" tabindex="-1" aria-hidden="true">${ownBar(o)}</a><div><span class="lb">${esc(o.sub)}</span><h3><a href="#/own/${o.slug}">${esc(o.nm)}</a></h3><p>${esc(o.pre)}</p></div><span class="st${d ? " ok" : ""}">${busy ? "Started" : d ? "Read" : "Not yet"}</span></li>`; }).join("")}</ol>`;
function pageOwn(slug) {
  const o = OWNS.find((x) => x.slug === slug); if (!o) return notFound(); const id = ownId(o), spot = S.spot[id];
  document.title = o.nm + " · Fate/Grand Librorum";
  if (o.parts) return ownMap(o);
  main.innerHTML = `<nav class="crumb" aria-label="Where you are"><a href="#/story">All chapters</a></nav><article class="sheet ownp"><figure><img src="${o.pic}" alt="" width="1344" height="626"></figure><h1>${esc(o.nm)}</h1><p class="sub">${esc(o.sub)}</p><p class="say first">${esc(o.pre)}</p><p class="acts"><button type="button" class="btn go" data-own="${o.slug}">${spot ? "Go on" : isDone(id) ? "Read it again" : "Start reading"}</button>${spot ? `<button type="button" class="btn" data-own="${o.slug}" data-anew>From the beginning</button>` : ""}</p><p class="src">${esc(o.by)}</p></article>`;
}
// a story with a map (map.js): its sections show up one after the other, and the picture changes with every one you finish
let water = {slug: "", n: 0};
function ownMap(o) {
  const n = o.parts.length, done = o.parts.map((p, i) => isDone(ownId(o, i))), first = done.indexOf(false), read = first < 0 ? n : first, k = Math.min(read, n - 1), all = read === n, last = o.waters.length - 1, rose = water.slug === o.slug && water.n < read ? o.waters[Math.min(water.n, last)] : ""; water = {slug: o.slug, n: read};
  main.innerHTML = `<nav class="crumb" aria-label="Where you are"><a href="#/story">All chapters</a></nav><div class="top-c lean">${ownBar(o)}<div><h1>${esc(o.nm)}</h1><p class="sub">${esc(o.sub)}</p><p class="say">${esc(o.pre)}</p></div></div><div class="hd two"><div class="acts"><button type="button" class="btn go" data-read="${all ? 0 : k}">${all ? "Read it again" : `${S.spot[ownId(o, k)] || ownPart(o, k).length || k ? "Continue with" : "Start with"} section ${k + 1}`}</button>${read || S.spot[ownId(o, 0)] || ownPart(o, 0).length ? `<button type="button" class="btn" data-own="${o.slug}" data-anew>From the beginning</button>` : ""}</div><h2>${read} of ${n} places read</h2></div><div id="sv"></div><p class="src">${esc(o.by)}</p>`;
  const w = {m: [{id: 1, u: o.waters[Math.min(read, last)], old: rose, clear: 1, w: o.size[0], h: o.size[1], b: ""}], q: o.parts.map((p, i) => ({o: i, s: String(i + 1), id: ownId(o, i)})), o: Object.fromEntries(o.parts.map((p, i) => [i, {n: p.place, x: p.at[0], y: p.at[1], m: 1, i: ""}]))};
  window.FGL_MAP.mount(document.getElementById("sv"), {w: w, id: ownId(o), shown: k, at: k, open: S.all || all, done: all, over: all, hint: "The village changes as you read on.", songs: () => [], song: () => {},
    sec: (i) => { const id = ownId(o, i), p = o.parts[i], at = S.spot[id], ok = isDone(id), dn = ownPart(o, i), go = at ? at.s : ok ? -1 : p.s.findIndex((x, j) => !dn.includes(j)), pct = at ? far(at) : 0;
      // its parts as arrows, like a chapter's: gold once you've read them, filling up where you are
      const arrows = `<div class="pts big" role="group" aria-label="Progress in ${esc(p.nm)}">${p.s.map((x, j) => { const h = j === go, d = ok || dn.includes(j), no = `${i + 1}-${j + 1}`; return `<button type="button" class="${h ? "at" : d ? "ok" : ""}" data-read="${i}" data-part="${j}"${h ? ` data-go style="--v:${Math.max(18, pct)}%"` : ""} data-tip="${no}" title="${esc(x.nm)}" aria-label="${esc(`${no}: ${x.nm}, ${h ? "you are here" : d ? "read" : "not read yet"}`)}"><i></i></button>`; }).join("")}</div>`;
      return {no: i + 1, nm: p.nm, ok: ok && !at, some: !ok && (!!at || dn.length > 0), act: ok && !at ? "Read again" : pct ? `Continue, ${pct}% in` : at || dn.length ? "Continue" : "Read", arrows: arrows}; }});
}
// one more go: everything you've read of it is forgotten, and the water is back
function ownAnew(o) { o.parts.forEach((p, i) => { delete S.done[ownId(o, i)]; delete S.spot[ownId(o, i)]; delete S.parts[ownId(o, i)]; }); save(); water = {slug: "", n: 0}; pageOwn(o.slug); }
// part: which section of a story with a map; from: which of its arrows, or nothing to go on where you were
function readOwn(slug, anew, part, from) {
  const o = OWNS.find((x) => x.slug === slug); if (!o) return; if (o.parts && part === undefined) return ownAnew(o); const p = o.parts && o.parts[part], id = ownId(o, part); if (o.parts && !p) return; if (!tune.a.paused) tune.a.pause();
  const spot = !anew && S.spot[id], next = p ? p.s.findIndex((x, j) => !ownPart(o, part).includes(j)) : 0, at = from !== undefined && !(spot && spot.s === from) ? {s: from, n: 0, c: []} : spot || {s: isDone(id) ? 0 : Math.max(0, next), n: 0, c: []};
  const read = (n) => { if (!p || isDone(id)) return; const l = S.parts[id] = S.parts[id] || []; if (!l.includes(n)) l.push(n); }, whole = () => { delete S.parts[id]; S.done[id] = 1; };
  window.FGL_READER.open({title: p ? `${o.nm}, ${part + 1}: ${p.nm}` : o.nm, names: p ? p.s.map((x, j) => `${o.nm}, ${part + 1}-${j + 1}: ${x.nm}`) : null, scripts: p ? p.s.map((x) => x.script) : [o.script], from: at, opts: optsNow(), lore: () => null, onOpt: (k, v) => { S[k] = v; save(); }, words: hardWords, word: wordCard, onScene: (n) => { read(n); save(); }, onSpot: (s) => { S.spot[id] = s; save(); },
    onDone: (all) => { delete S.spot[id]; if (!p || all || p.s.every((x, j) => ownPart(o, part).includes(j))) whole(); save(); }, next: null, back: p ? "Back to the map" : "Back to the story’s page", over: p ? {title: p.nm, text: p.end} : {title: o.nm, text: o.end, pic: o.pic}, onClose: () => { if (route().p === "own") pageOwn(route().slug); }});
}
/* the map of the world and the line of time (world.js): chapters show up once you got to them, sealed servants never */
let globe = null;
function pageWorld() {
  document.title = "The world · Fate/Grand Librorum"; const nx = nextUp(), lc = S.last && CHB.get(String(S.last.war)), here = lc || nx, on = (c) => isDone(c.id) || S.all || (nx && nx.id === c.id) || c === lc || (S.read[c.id] || []).length > 0, list = NA.map((c, i) => ({c: c, no: i + 1, st: isDone(c.id) ? "ok" : c === here ? "here" : ""})).filter((x) => on(x.c));
  main.innerHTML = `<div class="lead"><h1>Where and when</h1><p>Every chapter you’ve been to, at its own place and in its own year, between everybody who lived then. The big pins are the chapters in order, the small ones count the servants from there.</p></div><div class="tools"><div class="seg" role="group" aria-label="What to show">${[["all", "Everything"], ["story", "The story"], ["people", "Servants"]].map(([k, t]) => `<button type="button" data-layer="${k}" aria-pressed="${window.FGL_WORLD.layer() === k}">${t}</button>`).join("")}</div></div><div id="globe"></div>
    <p class="src"><span>The chapters’ years are the game’s own. The servants’ years come from history books, or are a guess at when their tale is set. The coasts are from <a href="https://www.naturalearthdata.com/" target="_blank" rel="noopener">Natural Earth</a>.</span></p>`;
  globe = window.FGL_WORLD.mount(document.getElementById("globe"), {world: D.world, chapters: list, here: here, shut: NA.length - list.length, people: SV.filter((s) => !sealed(s) && !locked(s)), bar: bar, faces: faces});
}
const fc = (c) => `https://fatecafe.com/leitor/${c.slug}`;
function pageChapter(slug) {
  const c = CH.find((x) => x.slug === slug); if (!c) return notFound();
  document.title = c.nm + " · Fate/Grand Librorum";
  const d = isDone(c.id);
  const nx = nextUp(), ahead = !d && nx && nx.id !== c.id && !(S.read[c.id] || []).length && !S.all, lean = !ahead && S.show !== "list";
  main.innerHTML = `<nav class="crumb" aria-label="Where you are"><a href="#/story">All chapters</a></nav><article class="sheet"><div class="top-c${lean ? " lean" : ""}">${bar(c)}<div><h1>${esc(c.nm)}</h1><p class="sub">${esc(c.label)}${ahead ? "" : ". " + esc(c.where)}</p>${lean ? `<p class="say">${esc(c.pre)}</p>` : ""}</div></div>
    ${ahead ? `<div class="seal"><p>You’re up to ${esc(nx.nm)}. Starting here would spoil what comes before it.</p><a class="btn" href="#/story/${nx.slug}">Go to ${esc(nx.nm)}</a></div>` : lean ? "" : `<p class="say first">${esc(c.pre)}</p>`}
    ${c.jp ? `<p class="src" id="jpnote">This one plays in Japanese, because NA doesn’t have it yet. It turns into English when NA gets it.</p>` : ""}
    <div id="secs"><p>Loading the sections from Atlas Academy…</p></div>
    <div id="recap">${recap(c)}</div>
    <p style="margin-top:30px">${c.jp ? "Rather have it in English? Fate Café’s FGO Reader has a fan translation: " : "Prefer another reader? "}<a href="${fc(c)}" target="_blank" rel="noopener">${esc(c.nm)} on Fate Café’s FGO Reader</a>.</p></article>`;
  war(c.id).then((w) => { if (route().slug === slug) sections(c, w); }).catch(() => { const e = document.getElementById("secs"); if (e && route().slug === slug) e.innerHTML = '<p>Atlas Academy didn’t answer, so the sections can’t load right now.</p><button type="button" class="btn" data-retry>Try again</button>'; });
}
function recap(c) {
  if (!openCh(c.id)) return `<h2>Recap and cast</h2><p class="say">They open when you finish the chapter.</p><button type="button" class="btn" data-mark="${c.id}">I’ve already read this chapter</button>`;
  return `<h2>Recap</h2><p class="say">${esc(c.re)}</p><p class="src">Written from memory by Claude. If something’s off, the chapter is right and we’re wrong.</p>${c.cast.length ? `<h2>Who’s in it</h2>${chips([...new Set(c.cast)].map((n) => BY.get(n)).filter((s) => s && !sealed(s)))}` : ""}${isDone(c.id) ? `<p style="margin-top:24px"><button type="button" class="linkb" data-unmark="${c.id}">Mark as not read</button></p>` : ""}`;
}
/* The game's data gives most Lostbelts' maps the song of the Shadow Border: their real one is put on while you play. So these are the
   chapters' own songs (BGM_MAP_ and the number), in the order they come. A second number is the quest one starts at, as in the scenes
   or the game's data; without it they're spread evenly over the chapter, which is a guess. You only get the ones you got to. */
const TUNES = {106: [[10], [11, 1000606], [12, 1000628]], 107: [[18], [19, 1000717]], 108: [[20], [21, 1000821], [22, 1000822]], 301: [[36]], 302: [[41], [40]], 303: [[44]], 304: [[49], [50], [51], [52]], 305: [[56], [57]], 306: [[58]], 307: [[66], [67]],
  308: [[73], [74, 3000809], [75, 3000901], [76, 3000917], [77, 3001009]], 309: [[87]], 310: [[91], [92]], 311: [[97]], 400: [[100]], 401: [[100]], 402: [[101]], 9136: [[46]], 9145: [[65], [68], [69], [70]], 9171: [[123]]};
function songsOf(c, w, m, at) {
  const l = TUNES[c.id], own = m.b && m.b !== "BGM_CHALDEA_2"; if (!l || (own && c.id > 200)) return m.b ? [m.b] : [];
  const from = l.map(([, q], i) => { const k = q ? w.q.findIndex((x) => x.id === q) : -1; return q ? (k < 0 ? Infinity : k) : Math.floor(i * w.q.length / l.length); });
  return [...new Set(l.filter((x, i) => from[i] <= at).map(([n]) => "BGM_MAP_" + n).reverse())];
}
function sections(c, w) {
  const note = c.jp && document.getElementById("jpnote");
  if (note) { const us = w.q.flatMap((q) => q.u), n = us.filter(tlFile).length; if (n) note.textContent = n === us.length ? "Translated into English with Gemini, because NA doesn’t have it yet. It switches to the official English when NA gets it." : `${n} of ${us.length} scenes are translated into English with Gemini; the rest still play in Japanese until NA gets it.`; }
  const got = new Set(S.read[c.id] || []), at = document.getElementById("secs"), all = w.q.every((q) => got.has(q.id)), k = hereIn(c, w), q0 = w.q[k], sp = spotIn(c, q0), any = got.size || sp.n || sp.s || S.spot[q0.id];
  // the last sections were read on two devices, so neither saw the chapter end
  if (all && !isDone(c.id)) { S.done[c.id] = 1; save(); const e = document.getElementById("recap"); if (e) e.innerHTML = recap(c); }
  // names show up to the furthest section you've been in
  const seen = Math.max(k, ...w.q.map((q, i) => got.has(q.id) || S.spot[q.id] || S.parts[q.id] ? i : 0)), ph0 = q0.p[sp.s], redo = far(sp) || q0.p.indexOf(ph0) < sp.s;
  const maps = S.show !== "list" && window.FGL_MAP.has(w), go = all && !sp.n && !sp.s ? "Read it again" : any || k ? "Continue with " + esc(short(q0, ph0)) + (far(sp) ? `, ${far(sp)}% in` : "") : "Start reading";
  at.innerHTML = `<div class="hd two"><div class="acts"><button type="button" class="btn go" data-read="${k}">${go}</button>${redo ? `<button type="button" class="btn" data-read="${k}" data-part="${ph0}">Start ${esc(short(q0, ph0))} over</button>` : ""}${NOVELS.has(c.id) ? `<a class="btn" href="#/novel/${c.slug}">${S.novel[c.id] && !isDone(c.id) ? "Go on in the novel" : "Read it as a novel"}</a>` : ""}${any || k || isDone(c.id) ? `<button type="button" class="btn" data-over="${c.id}">Reset this chapter</button>` : ""}</div><h2>${esc(tally(w))}</h2>${window.FGL_MAP.has(w) ? `<div class="seg" role="group" aria-label="How to show the sections">${[["map", "Map"], ["list", "List"]].map(([v, t]) => `<button type="button" data-view="${v}" aria-pressed="${maps === (v === "map")}">${t}</button>`).join("")}</div>` : ""}</div><div id="sv"></div>`;
  // a section, for its row in the list and its bar on the map. arrows(always): its parts, on the map also when there's only one
  const sec = (i) => {
    const q = w.q[i], ps = partsOf(q), dn = doneParts(c, q), s1 = S.spot[q.id], hp = s1 && s1.s < q.u.length ? q.p[s1.s] : 0, ok = got.has(q.id), one = ps.length < 2, nm = ok || i <= seen || S.all ? named(q) : q.s ? "Section " + q.s : q.t || (i ? "Interlude" : "Opening");
    const tell = (ph) => { const h = ph === hp; return `${one ? "Read" : q.s ? `${q.s}-${ph}` : `Part ${ph}`}${h ? `, you stopped here${far(s1) ? `, ${far(s1)}% in` : ""}` : dn.includes(ph) ? one ? ", again" : ", read" : ""}`; };
    const arrows = (big) => one && !big ? "" : `<div class="pts${big ? " big" : ""}" role="group" aria-label="${one ? esc(nm) : `Progress in ${esc(nm)}`}">${ps.map((ph) => { const h = ph === hp, d = dn.includes(ph); return `<button type="button" class="${h ? "at" : d ? "ok" : ""}" data-read="${i}" data-part="${ph}"${h ? ` data-go style="--v:${Math.max(18, far(s1))}%"` : ""} data-tip="${esc(one ? q.s || "Read" : q.s ? `${q.s}-${ph}` : ph)}" aria-label="${esc(tell(ph))}"><i></i></button>`; }).join("")}</div>`;
    return {no: q.s, nm: nm, ok: ok && !hp, hp: hp, pct: hp ? far(s1) : 0, some: !!hp || (dn.length > 0 && !ok), arrows: arrows, act: ok && !hp ? "Read again" : hp && far(s1) ? `Continue, ${far(s1)}% in` : hp || dn.length ? "Continue" : "Read"};
  };
  const row = (i) => { const q = w.q[i], x = sec(i); return `<li class="${i === k && !all ? "here" : ""}"><button type="button" class="sec" data-read="${i}"><span>${esc(q.s || "\u25c6")}</span><b>${esc(x.nm)}</b></button>${x.arrows()}<span class="st${x.ok || got.has(q.id) ? " ok" : ""}">${x.ok ? "Read" : x.hp ? (x.pct ? x.pct + "%" : "Here") : ""}</span></li>`; }, sv = document.getElementById("sv");
  if (maps) window.FGL_MAP.mount(sv, {w: w, id: c.id, shown: Math.max(seen, k), at: k, open: isDone(c.id) || S.all, done: all, over: all || isDone(c.id), sec: (i) => { const x = sec(i); return {...x, arrows: x.arrows(true)}; }, songs: (m) => songsOf(c, w, m, Math.max(seen, k)), song: (l) => { songs().then(drawTune); tune.list = l.map((id) => ({id: id, c: c, nm: "Map theme"})); playAt(0); }});
  else sv.innerHTML = `<ol class="secs">${w.q.map((q, i) => row(i)).join("")}</ol>`;
}
/* ---------- a chapter as a novel (novel.js puts our narration and the game's lines together) ----------
   S.novel[chapter] = {k: the chapter of the book you're in, p: its paragraph, top: the furthest one you got to}. Finishing a chapter of
   the book finishes the sections it tells, so the map, the recaps and the locks are the same whichever way you read. */
const NOVELS = new Set(D.novels), lines = new Map(), books = {};
const spotOn = (b) => Math.max(0, [...b.children].findIndex((x) => x.getBoundingClientRect().bottom > (parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop) || 0) + 8));
async function bookOf(id) { if (!books[id]) { let t = (window.FGL_NOVELS || {})[id]; if (!t) { const r = await fetch(`novel/${id}.txt`); if (!r.ok) throw new Error(r.status); t = await r.text(); } books[id] = window.FGL_NOVEL.book(t); } return books[id]; }
async function told1(w, id) { if (!lines.has(id)) { const u = w.q.flatMap((q) => q.u).find((x) => x.endsWith(`/${id}.txt`)); if (!u) throw new Error("no scene " + id); const r = await fetch(u); if (!r.ok) throw new Error(r.status); lines.set(id, await r.text()); } return window.FGL_NOVEL.script(window.FGL_READER.parse(lines.get(id), optsNow()), window.FGL_READER.plain); }
// where the book opens: where you left it, or at the first chapter with a section you haven't read in the story reader
function bookSpot(c, b) { const s = S.novel[c.id]; if (s) return {k: Math.min(s.k, b.length - 1), p: s.p || 0, top: Math.max(s.top || 0, s.k)}; const got = new Set(S.read[c.id] || []); let k = isDone(c.id) ? 0 : Math.max(0, b.findIndex((x) => x.quests.some((q) => !got.has(q)))); while (k > 0 && !isDone(c.id) && !b[k - 1].quests.length) k--; return {k: k, p: 0, top: k}; }
const COUNT = ["", "one chapter", "two chapters", "three chapters", "four chapters", "five chapters", "six chapters", "seven chapters", "eight chapters", "nine chapters", "ten chapters"];
async function pageNovel(slug, k) {
  const c = CH.find((x) => x.slug === slug && NOVELS.has(x.id)); if (!c) return notFound(); const here = location.hash, nx = nextUp();
  document.title = c.nm + ", the novel · Fate/Grand Librorum";
  const crumb = `<nav class="crumb" aria-label="Where you are"><a href="#/story/${c.slug}">${esc(c.nm)}</a>${k ? ` <a href="#/novel/${c.slug}">Contents</a>` : ""}</nav>`;
  if (!isDone(c.id) && !S.all && nx && nx.id !== c.id && !(S.read[c.id] || []).length) { main.innerHTML = `${crumb}<article class="sheet novel"><div class="seal"><p>You’re up to ${esc(nx.nm)}. Starting here would spoil what comes before it.</p><a class="btn" href="#/story/${nx.slug}">Go to ${esc(nx.nm)}</a></div></article>`; return; }
  main.innerHTML = `${crumb}<article class="sheet novel"><p>Opening the book…</p></article>`;
  try {
    const b = await bookOf(c.id), at = bookSpot(c, b), free = isDone(c.id) || S.all, name = (i) => free || i <= at.top ? b[i].title : "";
    if (!k) {
      if (location.hash !== here) return;
      main.innerHTML = `${crumb}<article class="sheet novel"><h1>${esc(c.nm)}</h1><p class="sub">A novel in ${COUNT[b.length] || b.length + " chapters"}</p><p>The same story, told as a book. The characters say what they say in the game. Everything in between is ours, and the hero who tells it is you.</p>
        <div class="acts"><a class="btn go" href="#/novel/${c.slug}/${at.k + 1}">${S.novel[c.id] || at.k ? `Go on with chapter ${at.k + 1}` : "Start reading"}</a></div>
        <ol class="toc">${b.map((x, i) => `<li${i === at.k ? ' aria-current="true"' : ""}>${name(i) ? `<a href="#/novel/${c.slug}/${i + 1}"><span>${i + 1}</span>${esc(name(i))}</a>` : `<span><span>${i + 1}</span>Not there yet</span>`}</li>`).join("")}</ol></article>`; return;
    }
    const i = k - 1, ch = b[i]; if (!ch) return notFound(); if (!name(i)) { location.replace(`#/novel/${c.slug}`); return; }
    const w = await war(c.id), ids = [...new Set(ch.parts.filter((p) => p.scene).map((p) => p.scene))], got = await Promise.all(ids.map((id) => told1(w, id)));
    if (location.hash !== here) return;
    const scenes = Object.fromEntries(ids.map((id, n) => [id, got[n]])), last = i === b.length - 1, back = S.novel[c.id] && S.novel[c.id].k === i ? S.novel[c.id].p || 0 : 0;
    main.innerHTML = `${crumb}<article class="sheet novel"><figure><img src="${ST}Back/back${ch.pic}.png" alt="" data-art></figure><header><p class="nth">Chapter ${k}</p><h1>${esc(ch.title)}</h1></header>
      <div class="type" role="group" aria-label="Size of the letters"><button type="button" class="btn" data-type="-10" aria-label="Smaller letters">A</button><button type="button" class="btn" data-type="10" aria-label="Bigger letters">A</button></div>
      <div class="prose" data-book="${c.id}" data-k="${i}" style="--type:${(S.type || 100) / 100}">${window.FGL_NOVEL.html(ch, scenes)}</div>
      <div class="acts">${i ? `<a class="btn" href="#/novel/${c.slug}/${i}">Previous chapter</a>` : ""}<button type="button" class="btn go" data-turn="${k}">${last ? "Finish the book" : "Next chapter"}</button></div></article>`;
    S.novel[c.id] = {k: i, p: back, top: Math.max(at.top, i)}; save(); const el = main.querySelector(".prose").children[back]; if (back && el) el.scrollIntoView();
  } catch (e) { if (location.hash === here) main.innerHTML = `${crumb}<article class="sheet novel"><p>The book didn’t load. What the characters say comes from Atlas Academy, and it didn’t answer.</p><button type="button" class="btn" data-retry>Try again</button></article>`; }
}
// chapter k is read: on to the next one
async function turnPage(slug, k) {
  const c = CH.find((x) => x.slug === slug), b = await bookOf(c.id), w = await war(c.id), ch = b[k - 1], l = S.read[c.id] = S.read[c.id] || [], top = Math.max((S.novel[c.id] || {}).top || 0, Math.min(k, b.length - 1));
  ch.quests.filter((q) => w.q.some((x) => x.id === q)).forEach((q) => { if (!l.includes(q)) l.push(q); delete S.parts[q]; delete S.spot[q]; });
  if (w.q.every((q) => l.includes(q.id))) S.done[c.id] = 1;
  const n = w.q.find((q) => !l.includes(q.id)), nc = nextUp(); S.when = Date.now(); S.last = n ? {war: c.id, q: n.id, title: place(n, n.p[0])} : nc ? {war: nc.id, q: 0, title: "From the beginning"} : null;
  clearTimeout(bookT); if (k < b.length) S.novel[c.id] = {k: k, p: 0, top: top}; else delete S.novel[c.id]; save();
  location.hash = k < b.length ? `#/novel/${slug}/${k + 1}` : `#/story/${slug}`;
}
// "24 sections, 3 fragments and an opening": the game's own numbers count as sections, everything else by its own name
function tally(w) {
  const n = new Set(w.q.filter((q) => q.s).map((q) => q.s)).size, m = new Map(), was = new Set(); w.q.filter((q) => !q.s).forEach((q) => { const t = q.t || q.n; if (was.has(t)) return; was.add(t); const k = (/fragment|interlude|prologue|epilogue|opening|introduction|prelude|side story|\bact\b/i.exec(t) || [w.q[0] === q ? "opening" : "interlude"])[0].toLowerCase(); m.set(k, (m.get(k) || 0) + 1); });
  const one = (k, x) => x > 1 ? `${x} ${k === "side story" ? "side stories" : k + "s"}` : `${/^[aeiou]/.test(k) ? "an" : "a"} ${k}`, l = [...(n ? [`${n} section${n > 1 ? "s" : ""}`] : []), ...[...m].sort((a, b) => b[1] - a[1]).map(([k, x]) => one(k, x))]; return (l.length > 1 ? l.slice(0, -1).join(", ") + " and " + l[l.length - 1] : l[0]).replace(/^./, (x) => x.toUpperCase());
}
// look: only a look at a line you kept, so nothing about where you are changes
const optsNow = () => ({female: S.female, name: S.name || "Fujimaru", text: S.text, speed: S.speed, sound: S.sound, vol: S.vol, bgm: S.bgm, se: S.se, vo: S.vo, size: S.size, lead: S.lead, glass: S.glass, calm: S.calm, zoom: S.zoom, small: S.small, fx: S.fx, help: S.help, ways: S.ways});
// the star in the log: is this line kept, and keep it or let it go. q is the section, or the number of a card
const keeper = (warId, q) => { const at = (s, n) => S.marks.findIndex((m) => m.q === q && m.war === warId && m.s === s && m.n === n); return {kept: (s, n) => at(s, n) >= 0, keep: (l) => { const k = at(l.s, l.n); if (k < 0) S.marks.push({...l, war: warId, q: q, at: Date.now()}); else S.marks.splice(k, 1); save(); return k < 0; }}; };
const TL = new Set(D.tl || []), tlFile = (u) => { const m = /^https:\/\/static\.atlasacademy\.io\/.*\/([^/?#]+\.txt)$/.exec(u || ""); return m && TL.has(m[1]) ? "tl/" + m[1] : ""; };
function readSection(c, w, i, at, look) {
  const q = w.q[i], from = at || {s: 0, n: 0, c: []}, away = Date.now() - (S.when || Infinity), was = S.last && S.last.title, u = from.s > 0 ? q.u[from.s - 1] : i > 0 ? w.q[i - 1].u.at(-1) : "", last = (n) => { if (!look) S.last = {war: c.id, q: q.id, title: place(q, q.p[n])}; }; last(from.s); save();
  const whole = () => { const l = S.read[c.id] = S.read[c.id] || []; if (!l.includes(q.id)) l.push(q.id); delete S.parts[q.id]; delete S.spot[q.id]; if (w.q.every((x) => l.includes(x.id))) S.done[c.id] = 1; };
  if (!tune.a.paused) tune.a.pause();
  window.FGL_READER.open({
    title: `${c.nm}, ${q.s ? `Section ${q.s}: ` : ""}${named(q)}`, names: q.p.map((ph) => `${c.nm}, ${place(q, ph)}`), card: {part: c.part, era: c.label, war: c.nm, label: q.s ? `Section ${q.s}` : q.t || "", name: q.n}, scripts: q.u, jp: !!c.jp, tl: c.jp ? tlFile : null, alias: (n) => D.names[n] || "", from: from, opts: optsNow(),
    lore: (name) => loreCard(name, c), onOpt: (k, v) => { S[k] = v; save(); }, words: hardWords, word: wordCard,
    away: !look && away > 6 * 36e5 && away < Infinity ? {ms: away, was: was, url: u} : null,
    ...keeper(c.id, q.id),
    onSpot: (s) => { if (look) return; S.when = Date.now(); S.spot[q.id] = s; if (!s.n) last(s.s); save(); },
    onScene: (n) => { if (look || q.p[n + 1] === q.p[n] || (S.read[c.id] || []).includes(q.id)) return; const l = S.parts[q.id] = S.parts[q.id] || []; if (!l.includes(q.p[n])) l.push(q.p[n]); save(); },
    onDone: (all) => {
      if (look) return;
      delete S.spot[q.id]; if (all || partsOf(q).every((ph) => doneParts(c, q).includes(ph))) whole();
      const n = w.q[i + 1]; if (n) S.last = {war: c.id, q: n.id, title: place(n, n.p[0])}; else { const nc = nextUp(); S.last = nc ? {war: nc.id, q: 0, title: "From the beginning"} : null; } save();
    },
    next: w.q[i + 1] && !look ? {title: place(w.q[i + 1], w.q[i + 1].p[spotIn(c, w.q[i + 1]).s]), go: () => readSection(c, w, i + 1, spotIn(c, w.q[i + 1]))} : null, onClose: () => { if (route().slug === c.slug) pageChapter(c.slug); else if (route().p === "collection") drawColl(); }
  });
}
/* the hard words in a line of the story, from the words page. Each is pointed out three times, or until you looked it up. Words that
   also mean something ordinary only count with a capital, and not at the start of a sentence. */
const FORMS = new Map(), PLAIN = new Set(["Master", "Magic", "Mystery", "Authority", "Beast", "Alter"]), LOOSE = /^(magecraft|homuncul|leyline|mana$|spiritron|familiars|rayshift)/i;
D.words.forEach((w) => { const l = w.f.map((x) => x.replace(/^~/, "")); [...(l.includes("-") ? [] : [w.w]), ...l.filter((x) => x !== "-")].forEach((x) => { FORMS.set(x.toLowerCase(), [x, w]); if (/y$/.test(x)) FORMS.set(x.toLowerCase().replace(/y$/, "ies"), [x.replace(/y$/, "ies"), w]); else if (!/s$/.test(x)) FORMS.set(x.toLowerCase() + "s", [x + "s", w]); }); });
const HARD = new RegExp("(?<![\\w-])(?:" + [...FORMS.keys()].sort((a, b) => b.length - a.length).map((x) => x.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("|") + ")(?![\\w-]|['\u2019]s?\\w)", "gi");
function hardWords(text) {
  const out = [], here = new Set();
  for (const m of text.matchAll(HARD)) {
    const [form, w] = FORMS.get(m[0].toLowerCase()), k = slug(w.w); if (here.has(k) || (S.met[k] || 0) >= 3) continue;
    if (!/ /.test(form) && !LOOSE.test(form) && m[0][0] !== form[0]) continue;
    if (/^(foreign god|the throne)/i.test(form) && !/[A-Z]\w+$/.test(m[0])) continue;
    if (w.w === "Magic" && /^ [A-Z]/.test(text.slice(m.index + m[0].length)) || w.w === "Beast" && /(?:Demonic|Magical|Divine|Sacred|Giant|Hundred|King of(?: the)?) $/.test(text.slice(0, m.index))) continue;
    if (PLAIN.has(w.w) && (/^\W*$/.test(text.slice(0, m.index)) || /[.!?\u2026:]["\u201d\u2019)]?\s*["\u201c(]?$/.test(text.slice(0, m.index)))) continue;
    here.add(k); S.met[k] = (S.met[k] || 0) + 1; out.push({at: m.index, n: m[0].length, k: k});
  }
  if (out.length) save(); return out;
}
function wordCard(k) {
  const w = D.words.find((x) => slug(x.w) === k); if (!w) return ""; S.met[k] = 99; save(); const aka = w.f.filter((x) => x[0] !== "~");
  return `<h2>${esc(w.w)}</h2><p>${esc(w.s)}</p>${shutW(w) ? `<p class="src">The rest opens when you’ve read ${esc((CHB.get(String(w.l)) || {nm: "further"}).nm)}.</p>` : `<p>${esc(w.t)}</p>`}${aka.length ? `<p class="src">Elsewhere it’s also called ${esc(aka.join(" or "))}.</p>` : ""}`;
}
// the servant who is speaking: same name, someone from this chapter's cast first
const NAMES = new Map(); SV.forEach((s) => { const k = root(s); if (!NAMES.has(k)) NAMES.set(k, []); NAMES.get(k).push(s); });
const ALSO = {mash: 1, "da vinci": 127, "marie": 29, "mozart": 36, "amadeus": 36, "holmes": 173, "drake": 65, "cu chulainn": 38, "caster cu chulainn": 38, "jeanne": 59, "nero": 5, "gilgamesh": 145, "nightingale": 97, "blackbeard": 25, "musashi": 153, "nemo": 296, "kintoki": 51, "raikou": 114, "mata hari": 45};
function speaker(name, c) {
  const k = fold(name).replace(/^(saber|archer|lancer|rider|caster|assassin|berserker) /, ""), l = NAMES.get(k) || NAMES.get(fold(name)) || [];
  return l.find((s) => c.cast.includes(s.n) && !sealed(s)) || l.find((s) => !sealed(s)) || (ALSO[k] ? BY.get(ALSO[k]) : null);
}
function loreCard(name, c) {
  const s = speaker(D.names[name] || name, c); if (!s) return null; const shut = locked(s);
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
/* ---------- the words: what everybody in the story takes for granted ---------- */
let wq = "";
const slug = (w) => fold(w).replace(/[^a-z0-9]+/g, "-");
const GROUPS = {Heroes: "Servants and Masters", Magic: "Magic and its rules", Chaldea: "Chaldea and its machines", History: "What's wrong with the world", Elsewhere: "From other corners of Fate"};
const shutW = (w) => !!w.l && !openCh(w.l);
function wordsHTML() {
  const q = fold(wq.trim()), l = D.words.filter((w) => !q || fold(w.w + " " + w.f.join(" ") + " " + w.s + (shutW(w) ? "" : " " + w.t)).includes(q));
  if (!l.length) return `<p class="none">“${esc(wq)}” isn’t in here yet.</p>`;
  return Object.keys(GROUPS).map((g) => [g, l.filter((w) => w.g === g)]).filter((x) => x[1].length).map(([g, ws]) => `<section class="shelf"><h2>${esc(GROUPS[g])} <small>${ws.length}</small></h2><dl class="gl wd">${ws.map((w) => `<div id="w-${slug(w.w)}"><dt>${esc(w.w)}</dt><dd>${esc(w.s)}</dd>${shutW(w) ? `<dd class="who">The rest opens when you’ve read ${esc((CHB.get(String(w.l)) || {nm: "further"}).nm)}.</dd>` : `<dd class="more">${esc(w.t)}</dd>${w.f.some((x) => x[0] !== "~") ? `<dd class="who">Elsewhere it’s also called ${esc(w.f.filter((x) => x[0] !== "~").join(" or "))}.</dd>` : ""}${w.a.length ? `<dd class="who">See also ${w.a.map((a) => `<a href="#/words/${slug(a)}">${esc(a)}</a>`).join(", ")}</dd>` : ""}`}</div>`).join("")}</dl></section>`).join("");
}
function pageWords(id) {
  document.title = "Words · Fate/Grand Librorum"; if (id) wq = "";
  main.innerHTML = `<div class="lead"><h1>What even is that?</h1><p>The words everybody in Fate uses and nobody explains, in plain English. Anything that gives the story away waits until you’ve read it.</p></div><div class="tools"><label class="find">${FIND}<input type="search" id="wq" value="${esc(wq)}" placeholder="Search ${D.words.length} words" aria-label="Search the words"></label></div><div id="wl">${wordsHTML()}</div>`;
  if (id) { const w = D.words.find((x) => slug(x.w) === id || x.f.some((n) => slug(n) === id)), e = w && document.getElementById("w-" + slug(w.w)); if (e) { e.classList.add("hit"); e.scrollIntoView({block: "center"}); } }
}
function pageClasses(id) {
  main.innerHTML = `<div class="lead"><h1>The classes</h1><p>A class is a container. A hero’s legend is too big to summon whole, so the Grail picks one side of it.</p></div>` + D.classes.map((c) => {
    const l = SV.filter((s) => s.c === c.c && !sealed(s)), shut = c.c === "beast" && !openCh(108);
    return `<section class="cls" id="c-${c.c}" style="--cl:${COLOR[c.c]}"><h2>${cicon(c.c)}${esc(c.nm)}<small>${esc(shut ? c.sub : c.c === "beast" ? "The evils of humanity" : c.sub)}</small></h2><div>${shut ? "<p>You’ll meet them in the story. This one opens after the Final Singularity.</p>" : `<p>${esc(c.w)}</p><p>${esc(c.y)}</p>`}<p><a href="#/servants" data-class="${esc(c.nm)}">${l.length} ${l.length === 1 ? "servant" : "servants"} of this class</a></p></div></section>`; }).join("");
  if (id) { const e = document.getElementById("c-" + id); if (e) e.scrollIntoView(); }
}
const notFound = () => { main.innerHTML = '<div class="lead"><h1>There’s nothing here</h1><p>That address doesn’t lead to a page.</p></div><a class="btn" href="#/">Back to home</a>'; };

/* ---------- the collection: the music and the pictures of every scene you finished ----------
   Nothing extra is kept while you read. This page walks through what you finished, in the story's order, and looks in those
   scenes' scripts for their songs, drawn pictures and places. What it finds stays in this browser (fgl:kept), so a script is
   fetched once. Take "read" away from a chapter and its things go too. */
const KEPT = "fgl:kept"; let kept = {}; try { kept = JSON.parse(localStorage.getItem(KEPT) || "{}") || {}; } catch (e) { /* found again */ }
const keyOf = (u) => u.split("/").pop().replace(/\.txt$/, "");
const EMPTY = /^(back)?1000[01]$/, PART = /sil|mask|frame|trans|curtain|title/; // black, white, and pieces laid over a scene
function inScript(t) {
  const song = new Set(), art = new Set(), back = new Set(), put = (id) => { if (EMPTY.test(id)) return; if (/^cut\d*_?/.test(id)) { if (!PART.test(id)) art.add(id); } else { const m = /^(?:back|scene)?(\d+)$/.exec(id); if (m) back.add(m[1]); } };
  for (const [, c, a] of t.matchAll(/\[(bgm|scene|masterScene|sceneSet|imageSet|verticalImageSet|horizontalImageSet) ([^\]\n]+)\]/g)) {
    const w = a.trim().split(/\s+/); if (c === "bgm") song.add(w[0]); else if (c === "scene") put(w[0]); else if (c === "masterScene") put(w[S.female ? 1 : 0] || w[0]); else if (w[1]) put(w[1]);
  }
  return [[...song], [...art], [...back]];
}
// every scene you finished, chapter by chapter: whole sections, finished parts, and the scenes before the line you stopped at
async function finished() {
  const out = [];
  for (const c of NA) {
    let has = isDone(c.id) || (S.read[c.id] || []).length; if (!has) { let w = wars[c.id]; if (!w) try { w = JSON.parse(localStorage.getItem(warKey(c.id)) || "null"); } catch (e) { /* none */ } has = w && w.q.some((q) => S.parts[q.id] || S.spot[q.id]); }
    if (!has) continue;
    const w = await war(c.id).catch(() => null); if (!w) { out.missed = true; continue; }
    for (const q of w.q) { const ps = isDone(c.id) ? partsOf(q) : doneParts(c, q), sp = S.spot[q.id]; q.u.forEach((u, i) => { if (ps.includes(q.p[i]) || (sp && i < sp.s && q.p[i] === q.p[sp.s])) out.push({c: c, u: u}); }); }
  }
  return out;
}
function sorted(list) {
  const seen = new Set(), r = [[], [], []];
  for (const x of list) { const k = kept[keyOf(x.u)]; if (k) k.forEach((ids, n) => ids.forEach((id) => { if (seen.has(n + id)) return; seen.add(n + id); r[n].push({id: id, c: x.c}); })); }
  return r;
}
let titles = null, ctab = "music", got = [[], [], []], more = new Set();
const songs = async () => { if (!titles) { try { const r = await fetch(API.replace("nice/NA/", "export/NA/nice_bgm.json")); titles = new Map((await r.json()).map((b) => [b.fileName, String(b.name || "").replace(/\s*\n\s*/g, " ").replace(/^0$/, "").trim()])); } catch (e) { return new Map(); } } return titles; };
const songName = (id) => (titles && titles.get(id)) || "A song without a title";
const home = (x) => x.c && x.c.jp ? JST : ST, shot = (x) => x.n === 2 ? `${home(x)}Back/back${x.id}.png` : `${home(x)}Image/${x.id}/${x.id}.png`;
const pics = () => [...got[1].map((x) => ({...x, n: 1})), ...got[2].map((x) => ({...x, n: 2}))];
/* the lines you kept with the star in the reader's log: who said it, and the way back to that very moment */
function linesHTML() {
  if (!S.marks.length) return '<p class="none">Nothing here yet. In the story, press K to keep the line you’re reading, or tap the star beside it in the log.</p>';
  const by = new Map([...NA, {id: "ce", nm: "Valentine’s Day"}].map((c) => [c, S.marks.filter((m) => m.war === c.id)]).filter((x) => x[1].length));
  return [...by].map(([c, l]) => `<section class="shelf"><h2>${esc(c.nm)} <small>${l.length}</small></h2><ul class="lines">${l.map((m) => `<li><blockquote>${m.who ? `<b>${esc(m.who)}</b>` : ""}<p>${esc(m.t)}</p></blockquote><div class="acts"><button type="button" class="btn" data-goline="${S.marks.indexOf(m)}">Go there</button><button type="button" class="linkb" data-drop="${S.marks.indexOf(m)}">Let go</button></div></li>`).join("")}</ul></section>`).join("");
}
function collHTML() {
  if (ctab === "lines") return linesHTML();
  const l = ctab === "music" ? got[0] : pics().sort((a, b) => NA.indexOf(a.c) - NA.indexOf(b.c)), by = new Map(); l.forEach((x, i) => { if (!by.has(x.c)) by.set(x.c, []); by.get(x.c).push([x, i]); });
  if (!l.length) return `<p class="none">${got.some((x) => x.length) ? "Nothing of this kind yet." : "Nothing here yet. Finish a scene and its music and pictures turn up."}</p>`;
  return [...by].map(([c, xs]) => { const all = ctab === "music" || more.has(c.id) || xs.length <= 13; return `<section class="shelf"><h2>${esc(c.nm)} <small>${xs.length}</small></h2>` + (ctab === "music"
    ? `<ol class="songs">${xs.map(([x, i]) => `<li><button type="button" data-song="${i}" data-id="${esc(x.id)}"${tune.id === x.id ? ' aria-current="true"' : ""}><i aria-hidden="true"></i><span>${esc(songName(x.id))}</span></button></li>`).join("")}</ol>`
    : `<div class="shots">${(all ? xs : xs.slice(0, 12)).map(([x, i]) => `<button type="button" data-shot="${i}" aria-label="Picture ${i + 1}, ${esc(c.nm)}"><img src="${shot(x)}" alt="" loading="lazy" decoding="async" data-shot-img></button>`).join("")}</div>${all ? "" : `<button type="button" class="btn" data-more="${c.id}">Show all ${xs.length}</button>`}`) + "</section>"; }).join("");
}
const tabsHTML = () => [["music", "Music", got[0].length], ["pictures", "Pictures", got[1].length + got[2].length], ["lines", "Lines", S.marks.length]].map(([k, t, n]) => `<button type="button" data-ctab="${k}" aria-pressed="${ctab === k}">${t} <small>${n}</small></button>`).join("");
function drawColl() { const e = document.getElementById("coll"); if (!e) return; e.innerHTML = collHTML(); document.getElementById("ctabs").innerHTML = tabsHTML(); }
let walking = 0;
async function gather(say) {
  const me = ++walking, list = await finished(), todo = [...new Set(list.map((x) => x.u))].filter((u) => !kept[keyOf(u)]); let n = 0, lost = list.missed ? 1 : 0, i = 0;
  const keep = () => { try { localStorage.setItem(KEPT, JSON.stringify(kept)); } catch (e) { /* no room: found again next time */ } };
  got = sorted(list); say(n, todo.length, 0);
  const one = async () => { while (i < todo.length && me === walking) { const u = todo[i++]; try { const r = await fetch(u); if (!r.ok) throw new Error(r.status); kept[keyOf(u)] = inScript(await r.text()); } catch (e) { lost++; } if (++n % 12 === 0) { keep(); if (me === walking) { got = sorted(list); say(n, todo.length, 0); } } } };
  await Promise.all([one(), one(), one(), one()]); if (todo.length) keep(); if (me !== walking) return;
  got = sorted(list); say(n, todo.length, lost);
}
function pageColl() {
  document.title = "Your collection · Fate/Grand Librorum";
  main.innerHTML = `<nav class="crumb" aria-label="Where you are"><a href="#/story">The story</a></nav><div class="lead"><h1>Your collection</h1><p>Every song you’ve heard and every picture you’ve seen in the story. It fills up by itself with each scene you finish, and with the lines you keep.</p></div><div class="tools"><div class="seg" id="ctabs" role="group" aria-label="What to show">${tabsHTML()}</div><p class="walk" id="walk" role="status"></p></div><div id="coll"></div>`;
  songs().then(() => { if (route().p === "collection") drawColl(); });
  gather((n, all, lost) => { if (route().p !== "collection") { walking++; return; } drawColl(); const w = document.getElementById("walk"); w.textContent = n < all ? `Looking through your scenes, ${n} of ${all}…` : lost ? "Atlas Academy didn’t answer for some scenes. Open this page again later for the rest." : ""; }).catch(() => {});
}
/* the player: it stays at the bottom while you look at other pages, and stops for the reader */
const tune = {id: "", at: -1, list: [], loop: false, a: new Audio()}, tbar = document.getElementById("tune"); tune.a.preload = "none";
const PLAY = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5.500v13l10.500-6.500z"/></svg>', PAUSE = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 5.500h3.500v13H7zM13.500 5.500H17v13h-3.500z"/></svg>';
const loud = () => { const c = (v) => Math.pow(v / 100, 1.6); tune.a.volume = Math.min(1, c(S.vol) * .8); }, clock = (s) => isFinite(s) ? `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}` : "0:00";
function playAt(i) { const x = tune.list[i]; if (!x) return; tune.at = i; tune.id = x.id; tune.a.src = `${home(x)}Audio/Bgm/${x.id}/${x.id}.mp3`; loud(); tune.a.play().catch(() => {}); drawTune(); }
function stopTune() { tune.a.pause(); tune.a.removeAttribute("src"); tune.id = ""; tune.at = -1; drawTune(); }
function drawTune() {
  const on = tune.at >= 0; tbar.hidden = !on; document.body.classList.toggle("tuned", on);
  if (on) tbar.innerHTML = `<button type="button" class="icb" data-t="play"></button><button type="button" class="icb" data-t="next" aria-label="Next song" title="Next song"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 5.500v13l9-6.500zM16.500 5.500h2v13h-2z"/></svg></button><div class="tn"><b>${esc((titles && titles.get(tune.id)) || tune.list[tune.at].nm || songName(tune.id))}</b><small>${esc(tune.list[tune.at].c.nm)}</small></div><label class="tp"><span>0:00</span><input type="range" min="0" max="1000" value="0" data-t="seek" aria-label="Where in the song"></label><button type="button" class="icb" data-t="loop" aria-label="Repeat this song" title="Repeat this song" aria-pressed="${tune.loop}"><svg class="ln" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 11V9.500A2.500 2.500 0 0 1 7.500 7H18M15.500 4.500 18 7l-2.500 2.500M19 13v1.500a2.500 2.500 0 0 1-2.500 2.500H6M8.500 19.500 6 17l2.500-2.500"/></svg></button><label class="tv"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9.500v5h3.500L12 18.500v-13L7.500 9.500z"/></svg><input type="range" min="0" max="100" value="${S.vol}" style="--v:${S.vol}%" data-t="vol" aria-label="Volume"></label><button type="button" class="icb" data-t="stop" aria-label="Close the player" title="Close the player"><svg class="ln" viewBox="0 0 24 24" aria-hidden="true"><path d="m7 7 10 10M17 7 7 17"/></svg></button>`;
  document.querySelectorAll("[data-song]").forEach((b) => { if (b.dataset.id === tune.id) b.setAttribute("aria-current", "true"); else b.removeAttribute("aria-current"); }); pressTune();
}
function pressTune() { const b = tbar.querySelector('[data-t="play"]'), p = !tune.a.paused; if (b) { b.innerHTML = p ? PAUSE : PLAY; b.setAttribute("aria-label", p ? "Pause" : "Play"); b.title = p ? "Pause" : "Play"; } document.body.classList.toggle("tuning", p && !!tune.id); }
["play", "pause", "ended"].forEach((e) => tune.a.addEventListener(e, pressTune));
tune.a.addEventListener("ended", () => { if (tune.loop || tune.list.length < 2) { tune.a.currentTime = 0; tune.a.play().catch(() => {}); } else playAt((tune.at + 1) % tune.list.length); });
tune.a.addEventListener("timeupdate", () => { const r = tbar.querySelector('[data-t="seek"]'), t = tune.a, k = t.duration > 0 ? t.currentTime / t.duration : 0; if (!r) return; if (!r.matches(":active")) r.value = k * 1000; r.style.setProperty("--v", k * 100 + "%"); r.previousElementSibling.textContent = clock(t.currentTime); });
tbar.addEventListener("click", (e) => { const b = e.target.closest("button[data-t]"); if (!b) return; const k = b.dataset.t; if (k === "play") { if (tune.a.paused) tune.a.play().catch(() => {}); else tune.a.pause(); } else if (k === "next") playAt((tune.at + 1) % tune.list.length); else if (k === "loop") { tune.loop = !tune.loop; b.setAttribute("aria-pressed", tune.loop); } else stopTune(); });
tbar.addEventListener("input", (e) => { const k = e.target.dataset.t; if (k === "seek" && tune.a.duration > 0) tune.a.currentTime = e.target.value / 1000 * tune.a.duration; else if (k === "vol") { S.vol = +e.target.value; e.target.style.setProperty("--v", S.vol + "%"); save(); loud(); } });
/* one picture, large: the arrows go to the next one */
const look = document.getElementById("look"); let lookAt = 0, lookL = [];
function drawLook() { const x = lookL[lookAt]; if (x) look.innerHTML = `<img src="${shot(x)}" alt="Picture ${lookAt + 1} of ${lookL.length}, ${esc(x.c.nm)}"><div class="lk"><button type="button" class="btn" data-l="-1">Previous</button><span>${esc(x.c.nm)}, ${lookAt + 1} of ${lookL.length}</span><button type="button" class="btn" data-l="1">Next</button><button type="button" class="btn go" data-l="0">Close</button></div>`; }
function stepLook(d) { lookAt = (lookAt + d + lookL.length) % lookL.length; drawLook(); }
look.addEventListener("click", (e) => { const b = e.target.closest("[data-l]"); if (e.target === look || (b && b.dataset.l === "0")) look.close(); else if (b) { const d = b.dataset.l; stepLook(+d); look.querySelector(`[data-l="${d}"]`).focus(); } });
look.addEventListener("keydown", (e) => { if (e.key === "ArrowRight" || e.key === "ArrowLeft") { e.preventDefault(); stepLook(e.key === "ArrowRight" ? 1 : -1); } });
function clickColl(t) {
  const d = t.dataset;
  if (d.ctab) { ctab = d.ctab; drawColl(); document.querySelector(`[data-ctab="${ctab}"]`).focus(); }
  else if (d.song) { if (tune.id === d.id) { if (tune.a.paused) tune.a.play().catch(() => {}); else tune.a.pause(); } else { tune.list = got[0].slice(); playAt(+d.song); } }
  else if (d.drop) { S.marks.splice(+d.drop, 1); save(); drawColl(); const b = document.querySelector("[data-drop]") || document.querySelector('[data-ctab="lines"]'); if (b) b.focus({preventScroll: true}); }
  else if (d.goline) { const m = S.marks[+d.goline], c = m && CHB.get(String(m.war)); if (m && m.war === "ce") readScene(CES.get(m.q), {s: m.s, n: m.n, c: m.c || []}, true); else if (c) war(c.id).then((w) => { const i = w.q.findIndex((q) => q.id === m.q); if (i >= 0) readSection(c, w, i, {s: m.s, n: m.n, c: m.c || []}, true); }).catch(() => {}); }
  else if (d.more) { more.add(+d.more); drawColl(); }
  else { lookL = pics().sort((a, b) => NA.indexOf(a.c) - NA.indexOf(b.c)); lookAt = +d.shot; drawLook(); look.showModal(); }
}

/* ---------- starting over: one chapter, or the whole story. Lines you kept, Valentine scenes and settings stay ---------- */
let undo = null, undoT = 0;
const REST = ["read", "done", "parts", "spot", "novel", "ways", "open", "met", "last", "when", "seen"], begun = () => !!S.last || ["read", "done", "parts", "ways", "open"].some((k) => Object.keys(S[k] || {}).length > 0) || Object.keys(S.spot).some((k) => !/^ce/.test(k));
function startOver(id) {
  undo = JSON.stringify(Object.fromEntries(REST.map((k) => [k, S[k]])));
  if (id === "all") { const ce = Object.entries(S.spot).filter(([k]) => /^ce/.test(k)); Object.assign(S, {read: {}, done: {}, parts: {}, spot: Object.fromEntries(ce), novel: {}, ways: {}, open: {}, met: {}, last: null, when: 0, seen: []}); }
  else {
    const c = CHB.get(String(id)), w = wars[id]; delete S.done[id]; delete S.read[id]; S.novel = {...S.novel}; delete S.novel[id]; if (S.last && S.last.war === c.id) S.last = null;
    // your answers go too, or a later scene would still know them: they're kept by the first eight digits of a scene's number
    if (w) { S.ways = {...S.ways}; w.q.forEach((q) => { delete S.parts[q.id]; delete S.spot[q.id]; q.u.forEach((u) => { const m = /(\d{8})\d*\.txt/.exec(u); if (m) delete S.ways[String(+m[1])]; }); }); }
  }
  save(); show(true); say(id === "all" ? "The whole story starts from the beginning again." : `${CHB.get(String(id)).nm} starts from the beginning again.`);
}
function say(text) {
  let n = document.getElementById("undo"); if (!n) { n = document.createElement("div"); n.id = "undo"; n.setAttribute("role", "status"); document.body.append(n); }
  n.innerHTML = `<span>${esc(text)}</span><button type="button" class="btn" data-undo>Undo</button>`; n.hidden = false; clearTimeout(undoT); undoT = setTimeout(() => { n.hidden = true; undo = null; }, 20000);
}
function takeBack() { if (undo) { REST.forEach((k) => { delete S[k]; }); Object.assign(S, JSON.parse(undo)); save(); } undo = null; clearTimeout(undoT); document.getElementById("undo").hidden = true; show(true); main.focus({preventScroll: true}); }

/* ---------- settings ---------- */
function openOpts() {
  opts.innerHTML = `<form method="dialog"><h2 id="opts-h">Settings</h2>
    <label>Look<select id="o-l"><option value="gold"${S.look === "paper" ? "" : " selected"}>Gold, like Fate/Grand Index</option><option value="paper"${S.look === "paper" ? " selected" : ""}>Paper, the first Librorum</option></select></label>
    <label>Font<select id="o-f"><option value="">The look's own</option>${Object.keys(FONTS).map((n) => `<option value="${n}"${S.font === n ? " selected" : ""}>${n}${hasFont(n) ? "" : " (not on this device)"}</option>`).join("")}</select><small>For the pages. The story's text box keeps the game's letters.</small></label>
    <label>Your name in the story<input type="text" id="o-name" maxlength="20" value="${esc(S.name)}" placeholder="Fujimaru"></label>
    <label>Protagonist<select id="o-g"><option value="m"${S.female ? "" : " selected"}>He</option><option value="f"${S.female ? " selected" : ""}>She</option></select></label>
    <label>Text speed<select id="o-s">${[[28, "Slow"], [48, "Normal"], [95, "Fast"], [0, "All at once"]].map(([v, t]) => `<option value="${v}"${S.speed === v ? " selected" : ""}>${t}</option>`).join("")}</select></label>
    <label>Volume in the story<input type="range" id="o-v" min="0" max="100" value="${S.sound ? S.vol : 0}" style="--v:${S.sound ? S.vol : 0}%"></label>
    <label><input type="checkbox" id="o-t"${S.text ? " checked" : ""}>Open scenes as plain text</label>
    <label><input type="checkbox" id="o-a"${S.all ? " checked" : ""}>Show all spoilers<small>Opens every note, recap and sealed page at once.</small></label>
    ${acct.on ? `<label><input type="checkbox" id="o-r"${S.hide ? "" : " checked"}>Show my friends how far I am<small>Only the number of chapters, in the race on the home page.</small></label><p class="src">${acct.state() === "out" ? "You’re signed out, so your progress is only on this device for now. Sign in on Fate/Grand Index and reload this page." : acct.state() === "ok" ? `Your progress is saved on your account${acct.name() ? ", " + esc(acct.name()) : ""}, so your other devices go on where you stopped.` : "Your progress is on this device and goes to your account when the connection is back."}</p>` : ""}
    ${begun() ? '<button type="button" class="btn" data-over="all">Reset my story progress</button>' : ""}
    <button class="btn go" value="ok">Done</button></form>`;
  opts.showModal();
}
opts.addEventListener("close", () => { const g = (i) => document.getElementById(i); if (!g("o-name")) return; S.name = g("o-name").value.trim().replace(/[[\]]/g, ""); S.female = g("o-g").value === "f"; S.speed = +g("o-s").value; if (+g("o-v").value) { S.vol = +g("o-v").value; S.sound = true; } else S.sound = false; S.look = g("o-l").value; S.font = g("o-f").value; S.text = g("o-t").checked; S.all = g("o-a").checked; if (g("o-r")) S.hide = !g("o-r").checked; save(); theme(); show(true); });

/* ---------- addresses ---------- */
function route() { const p = location.hash.replace(/^#\/?/, "").split("/"); return {p: p[0] || "home", n: +p[1], slug: p[1] || "", k: +p[2] || 0}; }
function show(stay) {
  const r = route(); document.title = "Fate/Grand Librorum";
  document.querySelectorAll("[data-nav]").forEach((a) => { const on = a.dataset.nav === (r.p === "servant" ? "servants" : r.p === "essence" ? "essences" : r.p === "collection" || r.p === "own" || r.p === "novel" ? "story" : r.p); if (on) a.setAttribute("aria-current", "page"); else a.removeAttribute("aria-current"); if (on) { const v = a.parentElement; v.scrollLeft = a.offsetLeft - v.offsetLeft - (v.clientWidth - a.offsetWidth) / 2; } });
  if (r.p === "home") pageHome(); else if (r.p === "servants") pageServants(); else if (r.p === "servant") pageServant(r.n); else if (r.p === "story") r.slug ? pageChapter(r.slug) : pageStory(); else if (r.p === "own") pageOwn(r.slug); else if (r.p === "novel") pageNovel(r.slug, r.k); else if (r.p === "collection") pageColl(); else if (r.p === "world") pageWorld(); else if (r.p === "essences") pageEssences(); else if (r.p === "essence") pageEssence(r.n); else if (r.p === "skills") pageSkills(); else if (r.p === "words") pageWords(stay ? "" : r.slug); else if (r.p === "classes") pageClasses(stay ? "" : r.slug); else notFound();
  if (!stay && !((r.p === "classes" || r.p === "words") && r.slug)) { scrollTo(0, keep[location.hash] || 0); }
}
const keep = {}; let was = location.hash, bookT = 0;
// where you are in the novel: the first paragraph on the screen
addEventListener("scroll", () => { clearTimeout(bookT); bookT = setTimeout(() => { const b = main.querySelector(".prose[data-book]"); if (b) { S.novel[b.dataset.book] = {...S.novel[b.dataset.book], k: +b.dataset.k, p: spotOn(b)}; save(); } }, 250); }, {passive: true});
addEventListener("scroll", () => { if (location.hash === was) keep[was] = scrollY; }, {passive: true});
addEventListener("hashchange", (e) => { window.FGL_MAP.leave(); const go = keep[location.hash]; if (/#\/(servant|essence|story|own|novel)\//.test(location.hash)) keep[location.hash] = 0; else keep[location.hash] = go || 0; show(); was = location.hash; main.focus({preventScroll: true}); });
document.addEventListener("click", (e) => {
  const t = e.target.closest("[data-by],[data-open],[data-stage],[data-read],[data-resume],[data-mark],[data-unmark],[data-retry],[data-view],[data-class],[data-place],[data-ctab],[data-song],[data-shot],[data-more],[data-drop],[data-goline],[data-layer],[data-kind],[data-scene],[data-luck],[data-rest],[data-own],[data-over],[data-undo],[data-turn],[data-type],#opt-btn,#theme-btn"); if (!t) return; const d = t.dataset, r = route();
  if (d.ctab || d.song || d.shot || d.more || d.drop || d.goline) clickColl(t);
  else if (d.layer) { globe.layer(d.layer); document.querySelectorAll("[data-layer]").forEach((b) => b.setAttribute("aria-pressed", b === t)); }
  else if (d.kind !== undefined) { kind = d.kind; rest = 240; pageEssences(); document.querySelector(`[data-kind="${kind}"]`).focus({preventScroll: true}); }
  else if (d.scene) readScene(CES.get(+d.scene));
  else if (d.own) readOwn(d.own, "anew" in d);
  else if ("luck" in d) { const l = CE.filter((e) => !hidden(e) && (r.p === "essence" || !kind || e.k === kind)); location.hash = "#/essence/" + l[Math.floor(Math.random() * l.length)].n; }
  else if ("rest" in d) { rest += 480; drawEssences(); }
  else if (t.id === "opt-btn") openOpts();
  else if (t.id === "theme-btn") { S.theme = document.documentElement.dataset.theme === "dark" ? "light" : "dark"; save(); theme(); }
  else if (d.view) { S.show = d.view; save(); const c = CH.find((x) => x.slug === r.slug), y = scrollY; if (c && wars[c.id]) { pageChapter(c.slug); war(c.id).then(() => { scrollTo(0, y); const b = main.querySelector(`[data-view="${d.view}"]`); if (b) b.focus({preventScroll: true}); }); } }
  else if (d.by) { S.by = d.by; save(); document.querySelectorAll("[data-by]").forEach((b) => b.setAttribute("aria-pressed", b === t)); document.getElementById("sh").innerHTML = shelvesHTML(); }
  else if (d.open) { S.open[d.open] = 1; save(); show(true); main.focus({preventScroll: true}); }
  else if (d.stage) { const s = BY.get(r.n), i = main.querySelector("[data-plate]"); if (i) i.src = img(s, +d.stage); document.querySelectorAll("[data-stage]").forEach((b) => b.setAttribute("aria-pressed", b === t)); }
  else if (d.read && r.p === "own") readOwn(r.slug, false, +d.read, d.part === undefined ? undefined : +d.part);
  else if (d.read) {
    const c = CH.find((x) => x.slug === r.slug), w = c && wars[c.id], q = w && w.q[+d.read]; if (!q) return;
    // a whole section opens where you stopped; a part from its start, unless you stopped in it
    readSection(c, w, +d.read, d.part && !("go" in d) ? {s: Math.max(0, q.p.indexOf(+d.part)), n: 0, c: []} : spotIn(c, q));
  }
  else if ("resume" in d) acct.ready.then(resume);
  else if (d.mark) { S.done[d.mark] = 1; save(); show(true); }
  else if (d.over) { if (opts.open) opts.close(); startOver(d.over); }
  else if (d.turn) turnPage(r.slug, +d.turn);
  else if (d.type) { S.type = Math.max(80, Math.min(150, (S.type || 100) + +d.type)); save(); const b = main.querySelector(".prose"), k = b && spotOn(b); if (b) { b.style.setProperty("--type", S.type / 100); b.children[k].scrollIntoView(); } }
  else if ("undo" in d) takeBack();
  else if (d.unmark) startOver(d.unmark);
  else if (d.class) { query = d.class; S.by = "class"; keep["#/servants"] = 0; }
  else if (d.place) { query = d.place; S.by = "place"; keep["#/servants"] = 0; }
  else if ("retry" in d) show(true);
});
let wait = 0;
document.addEventListener("input", (e) => {
  if (e.target.id === "o-v") e.target.style.setProperty("--v", e.target.value + "%");
  if (e.target.id === "q") { query = e.target.value; clearTimeout(wait); wait = setTimeout(() => { const x = document.getElementById("sh"); if (x) x.innerHTML = shelvesHTML(); }, 90); }
  if (e.target.id === "eq") { eq = e.target.value; rest = 240; clearTimeout(wait); wait = setTimeout(drawEssences, 90); }
  if (e.target.id === "wq") { wq = e.target.value; clearTimeout(wait); wait = setTimeout(() => { const x = document.getElementById("wl"); if (x) x.innerHTML = wordsHTML(); }, 90); }
  if (e.target.id === "sq") { sq = e.target.value; clearTimeout(wait); wait = setTimeout(() => { const x = document.getElementById("sl"); if (x) x.innerHTML = skillsHTML(); }, 90); }
});
document.addEventListener("error", (e) => { const i = e.target; if (i.matches && i.matches("[data-art]")) i.remove(); if (i.matches && i.matches("[data-shot-img]")) { const b = `${/\/JP\//.test(i.src) ? JST : ST}Back/${i.src.split("/").slice(-2)[0]}.png`; if (/\/Image\//.test(i.src)) i.src = b; else i.parentElement.remove(); } if (i.matches && i.matches("[data-bar]")) { i.nextElementSibling.hidden = false; i.remove(); } if (i.matches && i.matches("[data-plate]")) { i.hidden = true; if (!i.nextSibling) i.after("No picture for this stage"); } }, true);
document.addEventListener("load", (e) => { const i = e.target; if (i.matches && i.matches("[data-plate]")) { i.hidden = false; if (i.nextSibling) i.nextSibling.remove(); } }, true);
show();
})();
