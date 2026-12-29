/* The map of a chapter: the game's own picture (from Atlas Academy, loaded when you open the map), a pin on every place the story
   has taken you to, and the way you went. What lies ahead stays under the mist, so the map never gives anything away. Drag to look
   around; Ctrl and the wheel, two fingers or the buttons zoom. Some pictures aren't on Atlas: those chapters get a plain sheet. */
"use strict";
(() => {
const esc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const svg = (d) => `<svg viewBox="0 0 24 24" aria-hidden="true">${d}</svg>`;
const ICO = {in: svg('<path d="M12 6v12M6 12h12"/>'), out: svg('<path d="M6 12h12"/>'), all: svg('<path d="M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5"/>'), song: svg('<path d="M9 18V6l10-2v12"/><circle cx="6.500" cy="18" r="2.500"/><circle cx="16.500" cy="16" r="2.500"/>')};
// a map no section of the chapter happens on isn't worth a button
const maps = (w) => (w.m || []).filter((m) => w.q.some((q) => w.o[q.o] && w.o[q.o].m === m.id));
const has = (w) => !!w.o && maps(w).length > 0;

/* A picture in a frame that you can move and zoom. size() -> its width and height, o.max: how far in, o.put(scale, x, y): after
   every change. One finger or the mouse drags, two fingers zoom. */
function pane(view, world, size, o) {
  let z = 1, x = 0, y = 0, min = 1, moved = 0, fly = 0; const max = o.max || 4;
  const put = () => { const [w, h] = size(), W = view.clientWidth, H = view.clientHeight, s = min * z; x = Math.min(0, Math.max(W - w * s, x)); y = Math.min(0, Math.max(H - h * s, y)); world.style.transform = `translate(${x}px,${y}px) scale(${s})`; world.style.setProperty("--k", 1 / s); o.put(s, x, y); };
  const fit = () => { const [w, h] = size(); if (!view.clientWidth) return; min = Math.max(view.clientWidth / w, view.clientHeight / h); put(); };
  const zoom = (k, cx = view.clientWidth / 2, cy = view.clientHeight / 2) => { cancelAnimationFrame(fly); const n = Math.min(max, Math.max(1, z * k)), r = n / z; x = cx - (cx - x) * r; y = cy - (cy - y) * r; z = n; put(); };
  const go = (px, py) => { cancelAnimationFrame(fly); x = view.clientWidth / 2 - px * min * z; y = view.clientHeight / 2 - py * min * z; put(); };
  // glides to a place and a zoom; at once for whoever wants less motion
  const glide = (px, py, to) => {
    cancelAnimationFrame(fly); const t0 = performance.now(), z0 = z, s0 = min * z, x0 = (view.clientWidth / 2 - x) / s0, y0 = (view.clientHeight / 2 - y) / s0, z1 = Math.min(max, Math.max(1, to)), ms = matchMedia("(prefers-reduced-motion:reduce)").matches ? 0 : 750;
    const step = (now) => { const k = ms ? Math.min(1, (now - t0) / ms) : 1, e = k < .5 ? 4 * k * k * k : 1 - Math.pow(2 - 2 * k, 3) / 2; z = z0 * Math.pow(z1 / z0, e); x = view.clientWidth / 2 - (x0 + (px - x0) * e) * min * z; y = view.clientHeight / 2 - (y0 + (py - y0) * e) * min * z; put(); if (k < 1 && view.isConnected) fly = requestAnimationFrame(step); };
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
  view.addEventListener("wheel", (e) => { if (!e.ctrlKey && !e.metaKey) return; e.preventDefault(); const r = view.getBoundingClientRect(); zoom(Math.exp(-e.deltaY * .0022), e.clientX - r.left, e.clientY - r.top); }, {passive: false});
  view.onkeydown = (e) => { const s = {ArrowLeft: [70, 0], ArrowRight: [-70, 0], ArrowUp: [0, 70], ArrowDown: [0, -70]}[e.key]; if (s) { e.preventDefault(); x += s[0]; y += s[1]; put(); } else if (e.key === "+" || e.key === "=") zoom(1.4); else if (e.key === "-") zoom(1 / 1.4); };
  // a pin brought into view by the keyboard must not scroll the frame itself
  view.onscroll = () => { view.scrollLeft = view.scrollTop = 0; }; view.onfocus = null;
  new ResizeObserver(() => { if (view.isConnected) fit(); }).observe(view);
  return {fit: fit, zoom: zoom, go: go, glide: glide, all: () => { cancelAnimationFrame(fly); z = 1; put(); }, set: (n) => { z = n; }, z: () => z, max: max, dragged: () => moved > 6, at: (px, py) => [px * min * z + x, py * min * z + y]};
}

/* mount(el, {w: the chapter, shown: the last section you may see, at: the one you're in, open: nothing is hidden,
   num(q) -> what stands on a pin, row(i) -> a section's row, song(id), cl}) */
function mount(el, P) {
  const w = P.w, ms = maps(w), seen = w.q.map((q, i) => i).filter((i) => P.open || i <= P.shown), placed = (i) => { const o = w.o[w.q[i].o]; return o && ms.some((m) => m.id === o.m) ? o : null; };
  const near = seen.filter(placed), start = placed(P.at) ? P.at : near.filter((i) => i <= P.at).pop() ?? near[0]; let mid = start === undefined ? ms[0].id : placed(start).m, spot = start === undefined ? 0 : w.q[start].o;
  const open = ms.filter((m) => near.some((i) => placed(i).m === m.id)); if (!open.length) open.push(ms[0]);
  el.innerHTML = `<div class="map"><div class="mv" tabindex="0" role="group" aria-label="Map. Arrow keys move it, plus and minus zoom."><div class="mw"></div></div><div class="mz"><button type="button" class="icb" data-m="in" aria-label="Zoom in" title="Zoom in">${ICO.in}</button><button type="button" class="icb" data-m="out" aria-label="Zoom out" title="Zoom out">${ICO.out}</button><button type="button" class="icb" data-m="all" aria-label="Show the whole map" title="Show the whole map">${ICO.all}</button><button type="button" class="icb" data-m="song" aria-label="Play this map’s music" title="Play this map’s music">${ICO.song}</button></div>${open.length > 1 ? `<div class="mt" role="group" aria-label="Which map">${open.map((m, i) => `<button type="button" data-mid="${m.id}">Map ${i + 1}</button>`).join("")}</div>` : ""}</div><aside class="mp" aria-live="polite"></aside>`;
  const view = el.querySelector(".mv"), world = el.querySelector(".mw"), panel = el.querySelector(".mp"), map = () => ms.find((m) => m.id === mid);

  const eye = pane(view, world, () => { const m = map(); return [m.w, m.h]; }, {put: () => { el.querySelector('[data-m="out"]').disabled = eye.z() <= 1; el.querySelector('[data-m="in"]').disabled = eye.z() >= eye.max; }}), go = (o) => eye.go(o.x, o.y);

  // the places of this map, in the order the story comes to them
  const places = () => { const l = new Map(); near.forEach((i) => { const o = placed(i); if (o.m === mid) { if (!l.has(w.q[i].o)) l.set(w.q[i].o, {id: w.q[i].o, o: o, in: []}); l.get(w.q[i].o).in.push(i); } }); return [...l.values()]; };
  function draw() {
    const m = map(), ps = places(), way = near.filter((i) => placed(i).m === mid).map((i) => placed(i)), mist = !P.open;
    world.style.width = m.w + "px"; world.style.height = m.h + "px";
    world.classList.toggle("bare", !m.u); world.classList.toggle("deep", !m.u);
    world.innerHTML = `${m.u ? `<img class="mi" src="${esc(m.u)}" alt="" draggable="false" data-map-img>` : ""}<svg class="ml" viewBox="0 0 ${m.w} ${m.h}" aria-hidden="true">${mist ? `<defs><filter id="mb" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="70"/></filter><mask id="mm" maskUnits="userSpaceOnUse" x="0" y="0" width="${m.w}" height="${m.h}"><rect width="${m.w}" height="${m.h}" fill="#fff"/><g fill="none" stroke="#000" stroke-linecap="round" stroke-width="230" filter="url(#mb)">${ps.map((p) => `<circle cx="${p.o.x}" cy="${p.o.y}" r="120" fill="#000"/>`).join("")}<polyline points="${way.map((o) => o.x + "," + o.y).join(" ")}"/></g></mask></defs><rect class="fog" width="${m.w}" height="${m.h}" mask="url(#mm)"/>` : ""}<polyline class="mr" points="${way.map((o) => o.x + "," + o.y).join(" ")}"/></svg>${ps.map((p) => {
      const here = p.in.includes(P.at), nums = [...new Set(p.in.map((i) => P.num(w.q[i])).filter(Boolean))];
      return `<button type="button" class="pin${here ? " here" : ""}" data-pin="${p.id}" aria-pressed="${p.id === spot}" style="left:${p.o.x}px;top:${p.o.y}px" aria-label="${esc(p.o.n)}, ${nums.length ? "section " + nums.join(", ") : "no numbered section"}${here ? ". You are here" : ""}">${p.o.i ? `<img src="${esc(p.o.i)}" alt="" draggable="false" data-pin-img>` : ""}<span>${esc(nums.length > 2 ? `${nums[0]} +${nums.length - 1}` : nums.join(", ") || "\u2022")}</span></button>`;
    }).join("")}`;
    el.querySelectorAll("[data-mid]").forEach((b) => b.setAttribute("aria-pressed", +b.dataset.mid === mid)); el.querySelector('[data-m="song"]').hidden = !m.b; eye.fit();
  }
  function side() {
    const ps = places(), k = ps.findIndex((p) => p.id === spot), p = ps[k], off = seen.filter((i) => !placed(i));
    panel.innerHTML = (p ? `<div class="mh"><button type="button" class="icb" data-pin="${k > 0 ? ps[k - 1].id : ""}" aria-label="Previous place"${k > 0 ? "" : " disabled"}>${svg('<path d="M14.500 5.500L8 12l6.500 6.500"/>')}</button><h3>${esc(p.o.n || "A place without a name")}</h3><button type="button" class="icb" data-pin="${k < ps.length - 1 ? ps[k + 1].id : ""}" aria-label="Next place"${k < ps.length - 1 ? "" : " disabled"}>${svg('<path d="M9.500 5.500L16 12l-6.500 6.500"/>')}</button></div><ol class="secs">${p.in.map(P.row).join("")}</ol>` : "<p>The first place on this map shows up when the story gets there.</p>") + (off.length ? `<h4>Off the map</h4><ol class="secs">${off.map(P.row).join("")}</ol>` : "") + (P.open || P.shown >= w.q.length - 1 ? "" : `<p class="src">${map().u ? "The mist lifts" : "More places show up"} as you read on.</p>`);
    el.querySelectorAll(".pin").forEach((b) => b.setAttribute("aria-pressed", +b.dataset.pin === spot));
  }
  el.onclick = (e) => {
    const b = e.target.closest("[data-m],[data-mid],[data-pin]"); if (!b || b.disabled) return; const d = b.dataset;
    if (d.mid) { mid = +d.mid; eye.set(1); const p = places()[0]; spot = p ? p.id : 0; draw(); side(); }
    else if (d.pin) { if (eye.dragged() && b.matches(".pin")) return; spot = +d.pin; side(); const o = w.o[spot], [sx, sy] = eye.at(o.x, o.y); if (!b.matches(".pin") || sx < 40 || sy < 40 || sx > view.clientWidth - 40 || sy > view.clientHeight - 40) go(o); }
    else if (d.m === "in") eye.zoom(1.5); else if (d.m === "out") eye.zoom(1 / 1.5); else if (d.m === "all") eye.all(); else if (d.m === "song") P.song(map().b);
  };
  // Atlas answers with an empty picture, or none, where the game builds its map out of moving pieces
  const bare = (i) => { i.remove(); world.classList.add("bare"); };
  world.addEventListener("load", (e) => { if (e.target.matches("[data-map-img]")) { if (e.target.naturalWidth < 64) bare(e.target); else world.classList.remove("bare"); } }, true);
  world.addEventListener("error", (e) => { if (e.target.matches("[data-map-img]")) bare(e.target); else e.target.remove(); }, true);
  draw(); if (P.cl) el.style.setProperty("--cl", P.cl); side(); if (spot && eye.z() === 1) { eye.set(1.35); go(w.o[spot]); }
}
window.FGL_MAP = {has: has, mount: mount, pane: pane};
})();
