/* The map of a chapter: the game's own picture (from Atlas Academy, loaded when you open the map), a node on every place the story
   has taken you to, and the way you went. A node opens the bar of its section, with an arrow for every part, and that's where you
   read from; the arrows beside it walk to the next section, with the map gliding along. What lies ahead stays under the mist, so
   the map never gives anything away. Drag to look around; Ctrl and the wheel, two fingers or the buttons zoom. Where Atlas has no
   picture a chapter gets a sheet of our own, and the one map that goes down a well is drawn in well.js. */
"use strict";
(() => {
const esc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const svg = (d) => `<svg viewBox="0 0 24 24" aria-hidden="true">${d}</svg>`;
const ICO = {in: svg('<path d="M12 6v12M6 12h12"/>'), out: svg('<path d="M6 12h12"/>'), all: svg('<path d="M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5"/>'), full: svg('<path d="M14 4h6v6M20 4l-7 7M10 20H4v-6M4 20l7-7"/>'), song: svg('<path d="M9 18V6l10-2v12"/><circle cx="6.500" cy="18" r="2.500"/><circle cx="16.500" cy="16" r="2.500"/>')};
let full = false;
// the maps the sections happen on, and the place of each. A chapter without any gets a sheet with its sections in a row.
function plan(w) {
  const ms = (w.m || []).filter((m) => w.q.some((q) => w.o[q.o] && w.o[q.o].m === m.id)); if (ms.length) return {ms: ms, o: w.o, key: (i) => String(w.q[i].o)};
  const n = w.q.length, per = Math.min(n, 6), rows = Math.ceil(n / per), W = 1920, H = Math.max(1080, 460 + rows * 250), o = {};
  w.q.forEach((q, i) => { const r = Math.floor(i / per), c = r % 2 ? per - 1 - i % per : i % per; o["s" + i] = {n: "", x: Math.round(W / 2 + (c - (per - 1) / 2) * 270), y: Math.round(H / 2 - 40 + (r - (rows - 1) / 2) * 250 + Math.sin(i * 1.7 + 1) * 58), m: 1, i: ""}; });
  return {ms: [{id: 1, u: "", w: W, h: H, b: ""}], o: o, key: (i) => "s" + i};
}

/* A picture in a frame that you can move and zoom. size() -> its width and height, o.max: how far in, o.put(scale, x, y): after
   every change, o.pad(): how much something covers at the bottom, o.whole: it may get smaller
   than the frame, so that all of it is in there. One finger or the mouse drags, two fingers zoom. */
function pane(view, world, size, o) {
  let z = 1, x = 0, y = 0, min = 1, low = 1, moved = 0, fly = 0; const max = o.max || 4, pad = o.pad || (() => 0), mid = () => (view.clientHeight - pad()) / 2;
  const put = () => { const [w, h] = size(), W = view.clientWidth, H = view.clientHeight, s = min * z; x = w * s < W ? (W - w * s) / 2 : Math.min(0, Math.max(W - w * s, x)); y = h * s < H - pad() ? (H - pad() - h * s) / 2 : Math.min(0, Math.max(H - pad() - h * s, y)); world.style.transform = `translate(${x}px,${y}px) scale(${s})`; world.style.setProperty("--k", 1 / s); o.put(s, x, y); };
  const fit = () => { const [w, h] = size(); if (!view.clientWidth) return; min = Math.max(view.clientWidth / w, view.clientHeight / h); if (o.whole) low = Math.min(1, view.clientWidth / w / min, (view.clientHeight - pad()) / h / min); z = Math.max(low, z); put(); };
  const zoom = (k, cx = view.clientWidth / 2, cy = view.clientHeight / 2) => { cancelAnimationFrame(fly); const n = Math.min(max, Math.max(low, z * k)), r = n / z; x = cx - (cx - x) * r; y = cy - (cy - y) * r; z = n; put(); };
  const go = (px, py) => { cancelAnimationFrame(fly); x = view.clientWidth / 2 - px * min * z; y = mid() - py * min * z; put(); };
  // glides to a place and a zoom; at once for whoever wants less motion
  const glide = (px, py, to) => {
    cancelAnimationFrame(fly); const t0 = performance.now(), z0 = z, s0 = min * z, x0 = (view.clientWidth / 2 - x) / s0, y0 = (mid() - y) / s0, z1 = Math.min(max, Math.max(low, to)), ms = matchMedia("(prefers-reduced-motion:reduce)").matches ? 0 : 750;
    const step = (now) => { const k = ms ? Math.min(1, (now - t0) / ms) : 1, e = k < .5 ? 4 * k * k * k : 1 - Math.pow(2 - 2 * k, 3) / 2; z = z0 * Math.pow(z1 / z0, e); x = view.clientWidth / 2 - (x0 + (px - x0) * e) * min * z; y = mid() - (y0 + (py - y0) * e) * min * z; put(); if (k < 1 && view.isConnected) fly = requestAnimationFrame(step); };
    if (ms) fly = requestAnimationFrame(step); else step(t0);
  };
  const on = new Map();
  view.onpointerdown = (e) => { if (e.button) return; cancelAnimationFrame(fly); on.set(e.pointerId, [e.clientX, e.clientY]); if (on.size === 1) moved = 0; };
  view.onpointermove = (e) => {
    const was = on.get(e.pointerId); if (!was) return; if (!e.buttons) return on.delete(e.pointerId); const now = [e.clientX, e.clientY], r = view.getBoundingClientRect();
    if (on.size === 2) { const o = [...on].find(([k]) => k !== e.pointerId)[1], d = (p) => Math.hypot(p[0] - o[0], p[1] - o[1]); zoom(d(now) / Math.max(1, d(was)), (now[0] + o[0]) / 2 - r.left, (now[1] + o[1]) / 2 - r.top); }
    moved += Math.hypot(now[0] - was[0], now[1] - was[1]); if (moved > 6 && !view.hasPointerCapture(e.pointerId)) view.setPointerCapture(e.pointerId); x += now[0] - was[0]; y += now[1] - was[1]; on.set(e.pointerId, now); put();
  };
  view.onpointerup = view.onpointercancel = (e) => { on.delete(e.pointerId); };
  view.onwheel = (e) => { if (!e.ctrlKey && !e.metaKey) return; e.preventDefault(); const r = view.getBoundingClientRect(); zoom(Math.exp(-e.deltaY * .0022), e.clientX - r.left, e.clientY - r.top); };
  view.onkeydown = (e) => { const s = {ArrowLeft: [70, 0], ArrowRight: [-70, 0], ArrowUp: [0, 70], ArrowDown: [0, -70]}[e.key]; if (s) { e.preventDefault(); x += s[0]; y += s[1]; put(); } else if (e.key === "+" || e.key === "=") zoom(1.4); else if (e.key === "-") zoom(1 / 1.4); };
  // a pin brought into view by the keyboard must not scroll the frame itself
  view.onscroll = () => { view.scrollLeft = view.scrollTop = 0; }; view.onfocus = null;
  new ResizeObserver(() => { if (view.isConnected) fit(); }).observe(view);
  return {fit: fit, zoom: zoom, go: go, glide: glide, all: () => { cancelAnimationFrame(fly); fit(); z = low; put(); }, low: () => low, set: (n) => { z = n; }, z: () => z, max: max, dragged: () => moved > 6, at: (px, py) => [px * min * z + x, py * min * z + y]};
}

/* The mist over what you haven't reached: clouds that drift, drawn small because they're soft anyway, with holes where you've been.
   way: the places in order, fresh: how many of them at the end are new, those holes open while you watch. */
let puff = null;
function clouds() { if (puff) return puff; const S = 256, d = window.FGL_WELL.noise(), c = puff = document.createElement("canvas"); c.width = c.height = S; const g = c.getContext("2d"), im = g.createImageData(S, S); for (let i = 0; i < S * S; i++) { im.data[i * 4] = im.data[i * 4 + 1] = im.data[i * 4 + 2] = 255; im.data[i * 4 + 3] = Math.max(0, d[i * 4 + 2] - 96) * 1.6; } g.putImageData(im, 0, 0); return c; }
function mist(cv, m, way, fresh) {
  const K = 5, w = cv.width = Math.round(m.w / K), h = cv.height = Math.round(m.h / K), g = cv.getContext("2d"), still = matchMedia("(prefers-reduced-motion:reduce)").matches, old = way.length - fresh, tile = g.createPattern(clouds(), "repeat"); let t0 = 0, last = 0;
  const cut = document.createElement("canvas"); cut.width = w; cut.height = h; const q = cut.getContext("2d");
  const hole = (c, x, y, r, a = 1) => { const f = c.createRadialGradient(x, y, 0, x, y, r); f.addColorStop(0, `rgba(0,0,0,${a})`); f.addColorStop(.5, `rgba(0,0,0,${a * .86})`); f.addColorStop(1, "transparent"); c.fillStyle = f; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); };
  const leg = (c, a, b, e) => { const n = Math.max(1, Math.round(Math.hypot(b.x - a.x, b.y - a.y) / K / 12)); for (let i = 1; i < n * e; i++) hole(c, (a.x + (b.x - a.x) * i / n) / K, (a.y + (b.y - a.y) * i / n) / K, 34, .55); };
  way.slice(0, old).forEach((p, i, l) => { if (i) leg(q, l[i - 1], p, 1); hole(q, p.x / K, p.y / K, 62); });
  const paint = (now) => {
    const light = document.documentElement.dataset.theme !== "dark", t = still ? 0 : now / 1000, e = still ? 1 : Math.min(1, Math.max(0, (now - t0 - 350) / 1500)), k = 1 - (1 - e) ** 3;
    g.globalCompositeOperation = "source-over"; g.globalAlpha = 1; g.clearRect(0, 0, w, h); g.fillStyle = light ? "#c9d0d8f2" : "#0e131bf0"; g.fillRect(0, 0, w, h);
    for (const [a, s, dx, dy] of [[light ? .8 : .20, 1.5, 3.1, .8], [light ? .6 : .13, .8, -2.2, 1.3]]) { g.save(); g.globalAlpha = a; g.scale(s, s); g.translate((t * dx) % 256, (t * dy) % 256); g.fillStyle = tile; g.fillRect(-256, -256, w / s + 512, h / s + 512); g.restore(); }
    g.globalCompositeOperation = "destination-out"; g.drawImage(cut, 0, 0); if (fresh) way.slice(old).forEach((p, i) => { const b = way[old + i - 1]; if (b) leg(g, b, p, Math.min(1, k * 1.6)); if (k > .3) hole(g, p.x / K, p.y / K, 62 * (k - .3) / .7); });
  };
  const loop = (n) => { if (!cv.isConnected) return; t0 = t0 || n; if (!still) requestAnimationFrame(loop); if (document.hidden || n - last < (fresh && n - t0 < 2200 ? 25 : 80)) return; last = n; paint(n); }; t0 = performance.now(); loop(t0);
  new MutationObserver((l, o) => { if (cv.isConnected) paint(performance.now()); else o.disconnect(); }).observe(document.documentElement, {attributeFilter: ["data-theme"]});
}

/* mount(el, {w: the chapter (a map with `clear` has no mist, one with `old` starts as that picture and fades), hint: what the line below says instead of the mist, id: its number, shown: the last section you may see, at: the one you're in, open: nothing is hidden,
   done: all of it is read, over: that, or you marked the chapter as finished,
   sec(i) -> {no: its number, nm: its name, arrows: its parts as buttons, act: what the button says, ok: read, some: partly read}, songs(map) -> the songs you can hear there, song(those), cl}) */
const LEFT = svg('<path d="M14.500 5.500L8 12l6.500 6.500"/>'), RIGHT = svg('<path d="M9.500 5.500L16 12l-6.500 6.500"/>'), SHUT = svg('<path d="M7 7l10 10M17 7L7 17"/>');
let was = {id: 0, shown: 0}; // what the map showed the last time: anything new since then appears while you watch
function mount(el, P) {
  const w = P.w, {ms, o: spots, key} = plan(w), seen = w.q.map((q, i) => i).filter((i) => P.open || i <= P.shown), placed = (i) => { const o = i === undefined ? null : spots[key(i)]; return o && ms.some((m) => m.id === o.m) ? o : null; };
  const near = seen.filter(placed), had = was.id === P.id && !P.open ? was.shown : 1e9, news = (i) => i > had, fresh = near.some(news); was = {id: P.id, shown: P.shown};
  let cur = seen.includes(P.at) ? P.at : seen[seen.length - 1] || 0, mid = 0, eye = null, well = null, view = null, late = 0;
  const open = ms.filter((m) => near.some((i) => placed(i).m === m.id)); if (!open.length) open.push(ms[0]); const last = (i) => placed(i) || placed(near.filter((k) => k <= i).pop() ?? near[0]); mid = (last(cur) || {m: open[0].id}).m;
  const off = seen.filter((i) => !placed(i)), btn = (m, t, i) => `<button type="button" class="icb" data-m="${m}" aria-label="${t}" title="${t}">${i}</button>`;
  el.innerHTML = `<div class="map qm"><div class="mz">${btn("in", "Closer", ICO.in)}${btn("out", "Further away", ICO.out)}${btn("all", "Show the whole map", ICO.all)}${btn("full", "Fill the window", ICO.full)}${btn("song", "Play this map\u2019s music", ICO.song)}</div>${open.length > 1 ? `<div class="mt" role="group" aria-label="Which map">${open.map((m, i) => `<button type="button" data-mid="${m.id}" aria-label="Map ${i + 1}"><i>Map </i>${i + 1}</button>`).join("")}</div>` : ""}<section class="qb" aria-label="The section you picked"></section></div><div class="moff">${off.length ? `<span>Off the map</span>${off.map((i) => { const s = P.sec(i); return `<button type="button" data-sec="${i}"${s.ok ? ' class="ok"' : ""}>${esc(s.nm)}</button>`; }).join("")}` : ""}${P.open || P.shown >= w.q.length - 1 ? "" : `<p>${P.hint ? esc(P.hint) : (ms.some((m) => m.deep) && window.FGL_WELL ? "The sealed layers open" : "The mist lifts") + " as you read on."}</p>`}</div>`;
  const box = el.querySelector(".map"), bar = el.querySelector(".qb"), map = () => ms.find((m) => m.id === mid), pad = () => bar.hidden ? 0 : bar.offsetHeight + 14, still = () => matchMedia("(prefers-reduced-motion:reduce)").matches;

  // the places of this map, in the order the story comes to them
  const places = () => { const l = new Map(); near.forEach((i) => { const o = placed(i); if (o.m === mid) { if (!l.has(key(i))) l.set(key(i), {id: key(i), o: o, in: []}); l.get(key(i)).in.push(i); } }); return [...l.values()]; };
  const node = (p) => {
    const here = p.in.includes(P.at), nums = [...new Set(p.in.map((i) => w.q[i].s).filter(Boolean))], ok = p.in.every((i) => P.sec(i).ok), one = here && w.q[P.at].s ? w.q[P.at].s : nums[0];
    return `<button type="button" class="pin${here ? " here" : ""}${ok ? " ok" : ""}${p.in.every(news) ? " new" : ""}" data-pin="${esc(p.id)}" style="left:${p.o.x}px;top:${p.o.y}px" aria-label="${esc(p.o.n || (nums.length ? "" : P.sec(p.in[0]).nm))}${nums.length ? `${p.o.n ? ", " : ""}section ${nums.join(", ")}` : p.o.n ? ", no numbered section" : ""}${here ? ". You are here" : ok ? ". Read" : ""}">${p.o.i ? `<img src="${esc(p.o.i)}" alt="" draggable="false" data-pin-img>` : ""}<span>${esc(nums.length === 2 ? nums.join(", ") : one ? one + (nums.length > 1 ? ` +${nums.length - 1}` : "") : "\u25c6")}</span>${here && !P.done ? `<em>${P.sec(P.at).some ? "Here" : "Next"}</em>` : ""}${p.o.n ? `<b>${esc(p.o.n)}</b>` : ""}</button>`;
  };
  function draw() {
    const m = map(), fog = !P.open && !m.clear, ps = places(), way = near.filter((i) => placed(i).m === mid), at = way.map(placed), fr = way.filter(news).length; if (well) { well.end(); well = null; } if (view) view.remove(); clearTimeout(late); box.querySelectorAll(".mf").forEach((x) => x.remove());
    view = document.createElement("div"); view.className = "mv"; view.tabIndex = 0; view.setAttribute("role", "group"); view.setAttribute("aria-label", "Map. Arrow keys move it, plus and minus zoom."); box.prepend(view);
    if (m.deep && window.FGL_WELL) {
      // a well: every place lies in its own layer
      const all = [...new Set(w.q.map((q, i) => i).filter((i) => placed(i) && placed(i).m === mid).map(key))], stop = (id) => { const i = all.indexOf(id), [d, a] = window.FGL_WELL.deep[id] || [1 + i * .8, spots[id].a / 331 * .95 + Math.sin(i * 1.9) * .2]; return {k: id, a: a, d: d}; }, stops = ps.map((p) => stop(p.id)), shut = (f) => window.FGL_WELL.seals.map((id) => P.open || w.q.some((q, i) => q.id === id && f(i)) ? 0 : 1), done = (i) => P.sec(i).ok, night = mid === window.FGL_WELL.night, low = Math.max(...stops.map((p) => window.FGL_WELL.floor(p.d)));
      // a button for every layer you've come to, the deepest on top, just like it lies in the picture
      if (!night) { const l = document.createElement("div"); l.className = "mf"; l.setAttribute("role", "group"); l.setAttribute("aria-label", "Strata"); l.innerHTML = window.FGL_WELL.names.slice(0, low + 1).map((n, i) => `<button type="button" data-floor="${i}" aria-label="Stratum ${i + 1}, ${esc(n)}"><i>${i + 1}</i><b>${esc(n)}</b></button>`).reverse().join(""); box.append(l); }
      let level = -1; const floors = [...box.querySelectorAll(".mf button")];
      view.innerHTML = ps.map(node).join(""); const pins = [...view.children];
      well = window.FGL_WELL.mount(view, {stops: stops, way: (window.FGL_WELL.roads(ps.map((p) => p.id)) || way.slice(1).map((i, k) => [key(way[k]), key(i)]).filter(([a, b]) => a !== b)).map((l) => l.map(stop)), shut: shut((i) => done(i) && i < had), end: Math.max(...stops.map((p) => p.d)), night: night, over: P.over, pad: pad, at: (i) => { if (i !== level) { level = i; floors.forEach((b) => b.setAttribute("aria-current", +b.dataset.floor === i)); } }, lost: () => { m.deep = 0; draw(); look(false); },
        seen: (l) => l.forEach((q, i) => { const e = pins[i]; e.hidden = !q || q.o < .02; if (e.hidden) return; e.style.transform = `translate(${q.x.toFixed(1)}px,${q.y.toFixed(1)}px) scale(${(q.s * .62).toFixed(3)})`; e.style.setProperty("--k", (Math.max(.66, Math.min(1, q.s)) / q.s / .62).toFixed(3)); e.style.opacity = q.o.toFixed(2); e.style.zIndex = q.z; })});
      if (well) { well.stop = stop; well.shut = shut(done); view.classList.add("in"); }
    }
    if (!well) {
      const line = at.map((o) => o.x + "," + o.y), cut = at.length - fr, road = (l, c) => ["mr rim", "mr"].map((k) => `<polyline class="${k}${c}" points="${l.join(" ")}"/>`).join("");
      view.innerHTML = `<div class="mw${m.u ? "" : " bare"}" style="width:${m.w}px;height:${m.h}px">${m.u ? `<img class="mi" src="${esc(m.u)}" alt="" draggable="false" data-map-img>` : ""}${m.old ? `<img class="mi gone" src="${esc(m.old)}" alt="" draggable="false">` : ""}${fog ? '<canvas class="fog"></canvas>' : ""}<svg class="ml" viewBox="0 0 ${m.w} ${m.h}" aria-hidden="true">${road(line.slice(0, fr ? cut : undefined), "")}${fr ? road(line.slice(Math.max(0, cut - 1)), " new") : ""}</svg>${ps.map(node).join("")}<i class="trav" hidden></i></div>`;
      eye = pane(view, view.firstElementChild, () => [m.w, m.h], {pad: pad, whole: true, put: () => { if (well) return; el.querySelector('[data-m="out"]').disabled = eye.z() <= eye.low(); el.querySelector('[data-m="in"]').disabled = eye.z() >= eye.max; }});
      if (fog) mist(view.querySelector(".fog"), m, at, fr); eye.fit(); eye.set(m.u ? 1.35 : 1.15);
    } else el.querySelectorAll('[data-m="in"],[data-m="out"]').forEach((b) => { b.disabled = false; });
    const whole = el.querySelector('[data-m="all"]'); whole.title = well ? "Back up to the top" : "Show the whole map"; whole.setAttribute("aria-label", whole.title);
    el.querySelectorAll("[data-mid]").forEach((b) => b.setAttribute("aria-pressed", +b.dataset.mid === mid)); el.querySelector('[data-m="song"]').hidden = !P.songs(m).length; mark();
  }
  const mark = () => { const o = placed(cur); el.querySelectorAll(".pin").forEach((b) => b.setAttribute("aria-pressed", !bar.hidden && !!o && b.dataset.pin === key(cur))); el.querySelectorAll(".moff [data-sec]").forEach((b) => b.setAttribute("aria-pressed", !bar.hidden && +b.dataset.sec === cur)); };
  // brings the place of the section into view; from: where you walk away from
  function look(smooth, from) {
    const o = last(cur); if (!o || o.m !== mid) return; const id = Object.keys(spots).find((k) => spots[k] === o);
    if (well) { const s = well.stop(id); if (smooth) well.glide(s.a, s.d, undefined, well.shut); else well.go(s.a, s.d); return; }
    if (!smooth) return eye.go(o.x, o.y); eye.glide(o.x, o.y, Math.max(eye.z(), 1.2)); const t = view.querySelector(".trav"), a = from !== undefined && placed(from); if (!a || a === o || a.m !== mid || still()) return;
    t.hidden = false; t.getAnimations().forEach((x) => x.cancel()); t.animate([{left: a.x + "px", top: a.y + "px", opacity: 0}, {opacity: 1, offset: .15}, {opacity: 1, offset: .85}, {left: o.x + "px", top: o.y + "px", opacity: 0}], {duration: 800, easing: "cubic-bezier(.6,0,.4,1)"}).onfinish = () => { t.hidden = true; };
  }
  function show() {
    const s = P.sec(cur), o = placed(cur), same = o ? near.filter((i) => key(i) === key(cur)) : [], k = seen.indexOf(cur), side = (n, t, i) => `<button type="button" class="icb" data-step="${n}" aria-label="${t}" title="${t}"${seen[k + n] === undefined ? " disabled" : ""}>${i}</button>`;
    bar.hidden = false; bar.innerHTML = `${side(-1, "Previous section", LEFT)}<div class="qc"><div class="qh">${s.no ? `<span class="qn"><small>Section</small>${esc(s.no)}</span>` : ""}<div class="qt"><small>${esc(o ? o.n || (map().u ? "A place without a name" : "") : "Off the map")}</small><h3>${esc(s.nm)}</h3></div><button type="button" class="btn go" data-read="${cur}">${esc(s.act)}</button></div>${s.arrows}${same.length > 1 ? `<div class="qs"><span>Also here</span>${same.map((i) => { const x = P.sec(i); return `<button type="button" data-sec="${i}" aria-pressed="${i === cur}"${x.ok ? ' class="ok"' : ""} title="${esc(x.nm)}" aria-label="${esc((x.no ? `Section ${x.no}: ` : "") + x.nm)}">${esc(x.no || "\u25c6")}</button>`; }).join("")}</div>` : ""}</div>${side(1, "Next section", RIGHT)}${btn("shut", "Close", SHUT)}`;
    bar.classList.remove("in"); void bar.offsetWidth; bar.classList.add("in"); mark();
  }
  // goes to a section: its map, its place, its bar
  function pick(i, from) { cur = i; const o = placed(i); if (o && o.m !== mid) { mid = o.m; draw(); show(); look(false); return; } show(); look(true, from); }
  // the map as large as the window. It stays that way when you come back from a section, until you close it
  function fill(on) {
    full = on; box.classList.toggle("big", on); document.documentElement.classList.toggle("bigmap", on); const b = el.querySelector('[data-m="full"]'), t = on ? "Back to the page (Escape)" : "Fill the window"; b.setAttribute("aria-label", t); b.title = t; b.setAttribute("aria-pressed", on);
  }
  fill(full); box.onkeydown = (e) => { if (e.key === "Escape" && full) { e.stopPropagation(); fill(false); } };
  el.onclick = (e) => {
    const b = e.target.closest("[data-m],[data-mid],[data-pin],[data-sec],[data-step],[data-floor]"); if (!b || b.disabled) return; const d = b.dataset, back = (sel) => { const x = el.querySelector(sel); if (x && !x.disabled) x.focus({preventScroll: true}); };
    if (d.mid) { mid = +d.mid; const p = places()[0]; if (p) cur = p.in.includes(P.at) ? P.at : p.in[0]; draw(); show(); look(false); }
    else if (d.floor) { const i = +d.floor, F = window.FGL_WELL, p = places().map((p) => well.stop(p.id)).filter((p) => F.floor(p.d) === i).sort((a, b) => a.d - b.d)[0]; if (p) well.glide(p.a, p.d + .1, 1100); else well.glide(0, F.from(i) + Math.min(.8, (F.to(i) - F.from(i)) * .6), 1100); }
    else if (d.pin) { if ((well || eye).dragged()) return; const l = near.filter((i) => key(i) === d.pin); pick(l.includes(P.at) ? P.at : l.find((i) => !P.sec(i).ok) ?? l[0]); if (!full && bar.getBoundingClientRect().bottom > innerHeight) bar.scrollIntoView({block: "end", behavior: still() ? "auto" : "smooth"}); }
    else if (d.sec) { const i = +d.sec; pick(i); back(`.qs [data-sec="${i}"]`); }
    else if (d.step) { const a = cur, i = seen[seen.indexOf(cur) + +d.step]; if (i !== undefined) { pick(i, a); back(`[data-step="${d.step}"]`); } }
    else if (d.m === "shut") { bar.hidden = true; mark(); if (!well) eye.fit(); else well.fit(); view.focus({preventScroll: true}); }
    else if (d.m === "in") (well || eye).zoom(1.5); else if (d.m === "out") (well || eye).zoom(1 / 1.5); else if (d.m === "all") { bar.hidden = true; mark(); (well || eye).all(); } else if (d.m === "song") P.song(P.songs(map())); else if (d.m === "full") fill(!full);
  };
  // Atlas answers with an empty picture, or none, where the game builds its map out of moving pieces
  const bare = (i) => { i.parentElement.classList.add("bare"); i.remove(); };
  box.addEventListener("load", (e) => { if (e.target.matches("[data-map-img]") && e.target.naturalWidth < 64) bare(e.target); }, true);
  box.addEventListener("error", (e) => { if (e.target.matches("[data-map-img]")) bare(e.target); else if (e.target.matches("[data-pin-img]")) e.target.remove(); }, true);
  if (P.cl) el.style.setProperty("--cl", P.cl);
  // something new: start where you were, and walk there
  const from = fresh && !still() ? near.filter((i) => !news(i)).pop() : undefined, to = cur; if (from !== undefined && placed(from).m === mid) { cur = from; draw(); show(); look(false); late = setTimeout(() => { if (view.isConnected && cur === from) pick(to, from); }, 700); } else { draw(); show(); look(false); }
}
const leave = () => { full = false; document.documentElement.classList.remove("bigmap"); };
window.FGL_MAP = {leave: leave, has: (w) => !!w.o && w.q.length > 0, mount: mount, pane: pane};
})();
