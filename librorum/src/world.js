/* The world, on one map and one line of time: every chapter you got to, at its own place and in its own year, and where and when
   the servants lived. The map is our own drawing, made from real coasts (earth.js). Whatever happens outside of our world floats
   next to the globe. Chapters you haven't reached aren't on it, so it never gives anything away. */
"use strict";
(() => {
const W = 2040, H = 1060, CX = W / 2, CY = H / 2, R = 344, RAD = Math.PI / 180;
const esc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const svg = (d) => `<svg viewBox="0 0 24 24" aria-hidden="true">${d}</svg>`;
const ICO = {in: svg('<path d="M12 6v12M6 12h12"/>'), out: svg('<path d="M6 12h12"/>'), all: svg('<path d="M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5"/>'), play: svg('<path class="solid" d="M8 5.500v13l10.500-6.500z"/>'), stop: svg('<path class="solid" d="M7 7h10v10H7z"/>')};
// the "Natural Earth" way of flattening a globe (Tom Patterson's): round sides, and nothing far off its real shape
const spot = (lat, lon) => { const p = lat * RAD, q = p * p, r = q * q; return [CX + R * lon * RAD * (.8707 - .131979 * q + r * (-.013791 + r * (.003971 * q - .001529 * r))), CY - R * p * (1.007226 + q * (.015085 + r * (-.044475 + .028874 * q - .005916 * r)))]; };
const at = (s) => s[2] ? [s[0], s[1]] : spot(s[0], s[1]), f1 = (p) => p[0].toFixed(1) + " " + p[1].toFixed(1);
const line = (l) => "M" + l.map(f1).join("L"), row = (a, b, f) => { const l = [], n = Math.ceil(Math.abs(b - a) / 2); for (let i = 0; i <= n; i++) l.push(f(a + (b - a) * i / n)); return l; };
let drawn = "";
// the picture under the pins: sea, a net of degrees, the land, and lines along the coast like on an old chart
function chart() {
  if (drawn) return drawn;
  let land = "", coast = "";
  for (const r of window.FGL_EARTH.split("|")) {
    const n = r.match(/-?\d+/g).map(Number), p = []; let x = 0, y = 0; for (let i = 0; i < n.length; i += 2) { x += n[i]; y += n[i + 1]; p.push([x / 10, y / 10]); }
    land += line(p.map(([a, b]) => spot(b, a))) + "Z"; let pen = false; // land that runs over the edge of the map has no coast there
    p.forEach(([a, b], i) => { const q = p[i - 1], cut = q && ((Math.abs(a) > 179.8 && Math.abs(q[0]) > 179.8) || (b < -84 && q[1] < -84)); coast += (pen && !cut ? "L" : "M") + f1(spot(b, a)); pen = true; });
  }
  const edge = line([...row(-90, 90, (v) => spot(v, -180)), ...row(90, -90, (v) => spot(v, 180))]) + "Z", net = [-60, -30, 0, 30, 60].map((v) => line([spot(v, -180), spot(v, 180)])).join("") + [-150, -120, -90, -60, -30, 0, 30, 60, 90, 120, 150].map((v) => line(row(-90, 90, (b) => spot(b, v)))).join("");
  let a = 5, sky = ""; const rnd = () => (a = (a * 16807) % 2147483647) / 2147483647; for (let i = 0; i < 230; i++) { const x = rnd() * W, y = rnd() * H, k = rnd(), lat = (CY - y) / R / RAD * .93, side = Math.abs(lat) < 90 ? spot(Math.max(-90, Math.min(90, lat)), 180)[0] : 0; if (Math.abs(x - CX) > side - CX + 16) sky += `<circle cx="${x.toFixed(0)}" cy="${y.toFixed(0)}" r="${(.8 + k * k * 2).toFixed(1)}" opacity="${(.3 + k * .6).toFixed(2)}"/>`; }
  const [rx, ry] = spot(-33, -128), rose = [0, 1, 2, 3, 4, 5, 6, 7].map((i) => { const b = i * 45, l = i % 2 ? 26 : 46, w = i % 2 ? 6 : 8.500; return `<g transform="rotate(${b})"><path d="M0 0L${w} ${-w}L0 ${-l}Z"/><path class="sunny" d="M0 0L${-w} ${-w}L0 ${-l}Z"/></g>`; }).join("");
  return drawn = `<g class="stars">${sky}</g><path class="sea" d="${edge}"/><path class="net" d="${net}"/><g clip-path="url(#w-edge)"><path class="c3" d="${coast}"/><path class="c2" d="${coast}"/><path class="c1" d="${coast}"/><path class="land" d="${land}"/><path class="net on" d="${net}" clip-path="url(#w-land)"/><path class="coast" d="${coast}"/></g><g class="rose" transform="translate(${rx.toFixed(0)} ${ry.toFixed(0)})"><circle r="30"/><circle r="33.500"/>${rose}<text y="-53">N</text></g><path class="rim" d="${edge}"/><path class="rim out" d="${edge}" transform="translate(${CX} ${CY}) scale(1.012 1.02) translate(${-CX} ${-CY})"/><clipPath id="w-edge"><path d="${edge}"/></clipPath><clipPath id="w-land"><path d="${land}"/></clipPath>`;
}
const picture = () => `<svg class="wc" viewBox="0 0 ${W} ${H}" aria-hidden="true">${chart()}</svg>`;

/* the line of time, in steps that hold about as much each. From: the first year of a step. */
const STEPS = [[-1e5, "12000 BC", "before anything we know of"], [-4000, "2700 BC", "the first cities"], [-2400, "1300 BC", "pharaohs and the heroes of Greece"], [-1100, "1000 BC", "kings, prophets, one very big war"], [-600, "300 BC", "Alexander, then one China"], [-150, "Year 1", "Rome grows, Ulster fights"], [120, "200s", "the Three Kingdoms"], [400, "500s", "round tables and dragon slayers"], [700, "800s", "Charlemagne and his knights"], [900, "1000s", "Kyoto's golden age"], [1080, "1200s", "crusaders and samurai"], [1400, "1400s", "Jeanne d'Arc's century"], [1500, "1500s", "explorers and warlords"], [1600, "1600s", "duels, plays and witches"], [1700, "1700s", "pirates and revolutions"], [1800, "1800s", "steam, novels and nurses"], [1860, "1860s", "detectives and swordsmen"], [1900, "1900s", "almost now"], [2000, "Now", "and a little later"]];
const year = (t) => t === undefined ? "No year" : t === "myth" ? "A myth" : t < 0 ? `${-t} BC` : t < 1000 ? `AD ${t}` : String(t);
const when = (s) => s.t === undefined ? "" : s.t === "myth" ? "A myth, before any calendar" : `Around ${year(s.t)}${s.tt ? ", when their tale is set" : ""}`;
const step = (t) => t === "myth" ? "myth" : t === undefined || t === null ? "none" : STEPS.findLastIndex((s) => t >= s[0]);
let last = {layer: "all", era: "", pick: ""}; // where you were on the page, until you close the tab

/* mount(el, {world: places and years, chapters: [{c, no, st}] in the story's order, only the ones you got to, here: the one you're in,
   shut: how many aren't there yet, people: servants who may be shown, bar(c), faces(list, small(s)), name(s)}) */
function mount(el, P) {
  const tale = P.chapters.map((x) => { const w = P.world.story[x.c.id]; return {...x, kind: "c", id: "c" + x.c.id, year: w[0], t: w[1], at: at(w[2]), re: w[3], era: step(w[1])}; });
  const homes = Object.entries(P.world.place).map(([nm, s]) => ({kind: "p", id: "p" + nm, nm: nm, at: at(s), all: P.people.filter((x) => x.p === nm)})).filter((x) => x.all.length);
  const eras = [["myth", "Myths", "before any calendar"], ...STEPS.map((s, i) => [i, s[1], s[2]]), ["none", "No year", "not in our history"]].map(([k, nm, sub]) => ({k: String(k), nm: nm, sub: sub, tale: tale.filter((x) => String(x.era) === String(k)), who: P.people.filter((s) => String(step(s.t)) === String(k))})).filter((e) => e.tale.length || e.who.length);
  let layer = last.layer, era = eras.some((e) => e.k === last.era) ? last.era : "", pick = last.pick, playing = 0, more = false;
  const most = Math.max(...eras.map((e) => e.who.length)), any = (id) => tale.find((x) => x.id === id) || homes.find((x) => x.id === id); if (!any(pick)) pick = "";
  el.innerHTML = `<div class="wm map"><div class="mv" tabindex="0" role="group" aria-label="Map of the world. Arrow keys move it, plus and minus zoom."><div class="mw">${picture()}<svg class="wr" viewBox="0 0 ${W} ${H}" aria-hidden="true"></svg></div><div class="wo"></div></div><div class="mz"><button type="button" class="icb" data-m="in" aria-label="Zoom in" title="Zoom in">${ICO.in}</button><button type="button" class="icb" data-m="out" aria-label="Zoom out" title="Zoom out">${ICO.out}</button><button type="button" class="icb" data-m="all" aria-label="Show the whole world" title="Show the whole world">${ICO.all}</button></div></div>
    <section class="wt" aria-label="The line of time"><div class="wh"><button type="button" class="btn" data-m="play"></button><p role="status"></p><button type="button" class="linkb" data-m="reset">All of time</button></div><ol class="we" tabindex="-1">${eras.map((e) => `<li><button type="button" data-era="${e.k}" aria-label="${esc(`${e.nm}, ${e.sub}. ${e.tale.length ? e.tale.length + (e.tale.length > 1 ? " chapters, " : " chapter, ") : ""}${e.who.length} servants`)}"><span class="wf">${(e.tale.length > 6 ? e.tale.slice(0, 5) : e.tale).map((x) => `<i class="${x.st}">${x.no}</i>`).join("")}${e.tale.length > 6 ? `<i>+${e.tale.length - 5}</i>` : ""}</span><span class="wb" style="--h:${Math.round(6 + 58 * Math.sqrt(e.who.length / most))}px"></span><b>${esc(e.nm)}</b><small>${e.who.length || ""}</small></button></li>`).join("")}</ol></section>
    <div class="wp" aria-live="polite"></div>`;
  const view = el.querySelector(".mv"), world = el.querySelector(".mw"), over = el.querySelector(".wo"), panel = el.querySelector(".wp"), strip = el.querySelector(".we");
  const here = tale.find((x) => x.c === P.here), ofEra = (l) => era ? l.filter((s) => String(step(s.t)) === era) : l;

  // pins that would lie on each other are pushed apart, and keep a thin line to their real place
  let pins = [], scale = 0; const named = () => eye.z() > 3.2;
  function spread(s) {
    if (s === scale) return; scale = s; const l = pins.map((p) => ({p: p, ax: p.at[0] * s, ay: p.at[1] * s, x: p.at[0] * s, y: p.at[1] * s, r: (p.kind === "c" ? 16.500 : 14) + (named() ? 9 : 0)}));
    l.forEach((a, i) => { a.x += Math.cos(i * 2.4) * .5; a.y += Math.sin(i * 2.4) * .5; });
    for (let k = 0; k < 90; k++) {
      for (const a of l) { a.x += (a.ax - a.x) * .06; a.y += (a.ay - a.y) * .06; }
      for (let i = 0; i < l.length; i++) for (let j = i + 1; j < l.length; j++) { const a = l[i], b = l[j], dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy) || .01, n = a.r + b.r - d; if (n > 0) { const q = n / 2 / d; a.x -= dx * q; a.y -= dy * q; b.x += dx * q; b.y += dy * q; } }
    }
    for (const a of l) { const e = a.p.e, dx = a.x - a.ax, dy = a.y - a.ay, d = Math.hypot(dx, dy); e.style.left = a.ax.toFixed(1) + "px"; e.style.top = a.ay.toFixed(1) + "px"; e.style.setProperty("--dx", dx.toFixed(1) + "px"); e.style.setProperty("--dy", dy.toFixed(1) + "px"); e.style.setProperty("--d", (d > 5 ? d : 0).toFixed(1) + "px"); e.style.setProperty("--a", Math.atan2(dy, dx).toFixed(3) + "rad"); }
  }
  const eye = window.FGL_MAP.pane(view, world, () => [W, H], {max: 9, put: (s, x, y) => { over.style.transform = `translate(${x}px,${y}px)`; spread(s); over.classList.toggle("names", named()); el.querySelector('[data-m="out"]').disabled = eye.z() <= 1; el.querySelector('[data-m="in"]').disabled = eye.z() >= eye.max; }});

  function draw() {
    const cs = layer === "people" ? [] : tale.filter((x) => !era || String(x.era) === era), ps = layer === "story" ? [] : homes.map((h) => ({...h, n: ofEra(h.all).length})).filter((h) => h.n);
    over.innerHTML = [...ps.map((p) => `<button type="button" class="wq place" data-pick="${esc(p.id)}" aria-label="${esc(p.nm)}, ${p.n} ${p.n > 1 ? "servants" : "servant"}"><i></i><span>${p.n}</span><em>${esc(p.nm)}</em></button>`), ...cs.map((x) => `<button type="button" class="wq ${x.st}" data-pick="${x.id}" aria-label="${esc(`${x.c.nm}, ${x.year}, chapter ${x.no}`)}"><i></i><span>${x.no}</span><em>${esc(x.c.nm)}</em></button>`)].join("");
    pins = [...ps, ...cs]; [...over.children].forEach((e, i) => { pins[i].e = e; }); scale = 0;
    // the way you went, from chapter to chapter
    const way = layer === "people" || era ? [] : tale.slice(1).map((b, i) => { const a = tale[i], [x, y] = a.at, [u, v] = b.at, d = Math.hypot(u - x, v - y); return `<path d="M${f1(a.at)}Q${((x + u) / 2 + (v - y) * .12).toFixed(1)} ${((y + v) / 2 - d * .2).toFixed(1)} ${f1(b.at)}"${b === here ? ' class="new"' : ` opacity="${(.22 + .5 * ((i + 1) / tale.length) ** 2).toFixed(2)}"`}/>`; });
    el.querySelector(".wr").innerHTML = way.join(""); el.querySelectorAll("[data-era]").forEach((b) => b.setAttribute("aria-pressed", b.dataset.era === era));
    const e = eras.find((x) => x.k === era); el.querySelector(".wh p").innerHTML = e ? `<b>${esc(e.nm)}</b> ${esc(e.sub)}` : `<b>All of time</b> pick a moment, or let it play`; el.querySelector('[data-m="reset"]').hidden = !era; const b = el.querySelector('[data-m="play"]'); b.innerHTML = playing ? ICO.stop + "Stop" : ICO.play + "Play through time";
    eye.fit(); mark();
  }
  const mark = () => el.querySelectorAll("[data-pick]").forEach((b) => b.setAttribute("aria-pressed", b.dataset.pick === pick));
  const small = (s) => year(s.t), sort = (l) => l.slice().sort((a, b) => (a.t === "myth" ? -1e6 : a.t ?? 1e6) - (b.t === "myth" ? -1e6 : b.t ?? 1e6) || a.n - b.n);
  const crowd = (l) => { const s = sort(l), n = 24; return P.faces(more ? s : s.slice(0, n), small) + (!more && s.length > n ? `<button type="button" class="btn" data-m="more">Show all ${s.length}</button>` : ""); };
  const card = (x) => `<a class="box wk" href="#/story/${x.c.slug}">${P.bar(x.c)}<span><span class="lab">${esc(/\d/.test(x.c.where) ? x.c.where : x.year + ", " + x.c.where)}</span><b>${esc(x.c.nm)}</b><span>${esc(x.re)}</span></span></a>`;
  function side() {
    const p = any(pick), e = eras.find((x) => x.k === era); let h = "";
    if (p && p.kind === "c") h = `<div class="hd"><h2>${esc(p.c.nm)}</h2><span>Chapter ${p.no} of ${tale.length + P.shut}${p.st === "ok" ? ", read" : p === here ? ", you are here" : ""}</span></div>${card(p)}${near(p)}`;
    else if (p) { const l = ofEra(p.all); h = l.length ? `<div class="hd"><h2>${esc(p.nm)}</h2><span>${l.length} ${l.length > 1 ? "servants" : "servant"}${e ? ", " + esc(e.nm.replace(/^./, (c) => c.toLowerCase())) : ""}</span></div>${crowd(l)}` : ""; }
    if (!h && e) h = `<div class="hd"><h2>${esc(e.nm)}</h2><span>${esc(e.sub)}</span></div>${layer === "people" ? "" : e.tale.length ? `<div class="wks">${e.tale.map(card).join("")}</div>` : ""}${layer !== "story" && e.who.length ? crowd(e.who) : ""}`;
    if (!h) h = here ? `<div class="hd"><h2>${esc(here.c.nm)}</h2><span>You are here</span></div>${card(here)}${near(here)}` : "";
    panel.innerHTML = h + (P.shut && layer !== "people" ? `<p class="src">${P.shut} ${P.shut > 1 ? "chapters aren’t" : "chapter isn’t"} on the map yet. ${P.shut > 1 ? "They turn" : "It turns"} up when you get there.</p>` : ""); panel.querySelectorAll("[data-art]").forEach((i) => { i.loading = "lazy"; }); mark();
  }
  // who else was around in the year of a chapter
  const near = (x) => { if (typeof x.t !== "number" || layer === "story") return ""; const l = P.people.filter((s) => typeof s.t === "number" && Math.abs(s.t - x.t) <= (x.t < 500 ? 90 : 25)).sort((a, b) => Math.abs(a.t - x.t) - Math.abs(b.t - x.t)).slice(0, 12); return l.length ? `<h3>Who lived around then</h3>${P.faces(l, small)}` : ""; };
  // shows a moment: only what belongs to it stays on the map, and the map moves to it
  function setEra(k, still) {
    era = k; pick = ""; more = false; draw(); side(); const b = strip.querySelector(`[data-era="${k}"]`); if (b) strip.scrollTo({left: b.offsetLeft - (strip.clientWidth - b.clientWidth) / 2, behavior: still ? "auto" : "smooth"});
    if (still) return; if (!k || !pins.length) return eye.glide(CX, CY, 1);
    const xs = pins.map((p) => p.at[0]), ys = pins.map((p) => p.at[1]), x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys); eye.glide((x0 + x1) / 2, (y0 + y1) / 2, Math.min(4, W / (x1 - x0 + 420), H / (y1 - y0 + 300)));
  }
  const halt = () => { clearTimeout(playing); playing = 0; };
  const next = () => { if (!el.isConnected || !el.contains(strip)) return halt(); const i = eras.findIndex((e) => e.k === era) + 1; if (i >= eras.length) { halt(); return setEra(""); } playing = setTimeout(next, 3000); setEra(eras[i].k); };
  el.onclick = (e) => {
    const b = e.target.closest("[data-m],[data-era],[data-pick]"); if (!b || b.disabled) return; const d = b.dataset, was = playing; if (d.m !== "more") halt();
    if (d.m === "play") { if (was) draw(); else { era = ""; next(); } }
    else if (d.m === "reset") { setEra(""); strip.querySelector("button").focus({preventScroll: true}); } else if (d.m === "more") { more = true; side(); }
    else if (d.m === "in") eye.zoom(1.6); else if (d.m === "out") eye.zoom(1 / 1.6); else if (d.m === "all") eye.glide(CX, CY, 1);
    else if (d.era !== undefined) setEra(d.era === era ? "" : d.era);
    else if (d.pick) { if (eye.dragged() && e.detail) return; pick = pick === d.pick ? "" : d.pick; more = false; if (was) draw(); side(); }
    last = {...last, layer: layer, era: era, pick: pick};
  };
  // starts where you are: on a small screen the map is wider than its frame, and the line of time longer
  draw(); side(); if (era) setEra(era, true); const to = any(pick) || here; if (to) { const b = strip.querySelector(`[data-era="${era || to.era || step(P.people[0].t)}"]`); eye.go(...to.at); if (b) strip.scrollLeft = b.offsetLeft - (strip.clientWidth - b.clientWidth) / 2; }
  return {layer: (l) => { halt(); layer = l; last.layer = l; if (any(pick) && ((l === "people") === (any(pick).kind === "c"))) pick = ""; draw(); side(); }, now: () => layer};
}
window.FGL_WORLD = {mount: mount, picture: picture, year: year, when: when, layer: () => last.layer};
})();
