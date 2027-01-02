/* Fate/Grand Librorum: your progress on your account, so your phone and your computer know about each other.

   The page keeps working from this browser (fgl:v1). Every save compares what there is to read off S with a moment ago, in small
   things of their own ("read/100/1000001", "spot/1000002"), and what changed waits in S.sync.p with its time until the server
   has it (server/reading.js, which also decides what's newest). It's all in the same fgl:v1, so a second tab can't pull the two
   apart. While you read a scene nothing comes in, only out: the reader has its own copy of where you are. Settings like the
   volume stay with the device; your name in the story and the hero you picked go along. */
(() => {
"use strict";
const OBJ = ["spot", "novel", "ways", "met", "got"], FLAG = ["done", "open"], LIST = ["read", "parts"], markKey = (m) => ["mark", m.war, m.q, m.s, m.n].join("/"), num = (x) => /^\d+$/.test(x) ? +x : x;
// everything that goes to the account: {key: value}
function flat(S) {
  const o = {};
  for (const g of OBJ) for (const k in S[g] || {}) o[g + "/" + k] = S[g][k];
  for (const g of FLAG) for (const k in S[g] || {}) if (S[g][k]) o[g + "/" + k] = 1;
  for (const g of LIST) for (const k in S[g] || {}) for (const x of S[g][k]) o[`${g}/${k}/${x}`] = 1;
  for (const m of S.marks || []) o[markKey(m)] = m;
  if (S.last) o.last = {...S.last, when: S.when || 0};
  if (S.seen && S.seen.length) o.seen = S.seen;
  for (const k of ["name", "female", "hide"]) if (S[k]) o[k] = S[k];
  return o;
}
// one of them put back into S; null takes it away
function put(S, key, v) {
  const [g, k, x] = key.split("/"), gone = v === null;
  if (OBJ.includes(g) || FLAG.includes(g)) { S[g] = S[g] || {}; if (gone) delete S[g][k]; else S[g][k] = v; }
  else if (LIST.includes(g)) { S[g] = S[g] || {}; const l = (S[g][k] || []).filter((y) => String(y) !== x); if (!gone) l.push(num(x)); if (l.length) S[g][k] = l; else delete S[g][k]; }
  else if (g === "mark") { const i = S.marks.findIndex((m) => markKey(m) === key); if (i >= 0) S.marks.splice(i, 1); if (!gone) S.marks.push(v); }
  else if (g === "last") { if (gone) { S.last = null; S.when = 0; } else { const {when, ...l} = v; S.last = l; S.when = when; } }
  else if (g === "seen") S.seen = gone ? [] : v;
  else if (g === "name") S.name = gone ? "" : v;
  else if (g === "female" || g === "hide") S[g] = !gone;
}
const texts = (o) => { const r = {}; for (const k in o) r[k] = JSON.stringify(o[k]); return r; };

/* S: the page's own state. write(): puts it in the browser. fresh(): something came in, draw the page again. far(): {d, w, p}, or p null when it isn't known. */
function make({S, write, fresh, far}) {
  const on = /^https?:$/.test(location.protocol) && location.pathname.startsWith("/librorum/"), off = {on: false, note() {}, ready: Promise.resolve(), state: () => ""};
  if (!on) return off;
  const reading = () => document.body.classList.contains("reading"), all = (o, t) => Object.fromEntries(Object.keys(o).map((k) => [k, t]));
  let was = texts(flat(S)), timer = 0, due = 0, busy = null, again = false, stale = false, state = "", told = null, name = "", last = 0;
  // the first time: everything this browser has, from when you last read here, so it doesn't beat something newer on the account
  if (!S.sync) S.sync = {u: "", rev: 0, p: all(was, S.when || 1)};
  function note() {
    const is = texts(flat(S)), t = Date.now(); let n = 0, slow = true; const mark = (k) => { S.sync.p[k] = t; n++; if (!/^(spot|novel|last|seen|met)/.test(k)) slow = false; };
    for (const k in is) if (is[k] !== was[k]) mark(k);
    for (const k in was) if (!(k in is)) mark(k);
    was = is; // where you are changes with every line, so that goes three times a minute at most
    if (n) soon(slow || reading() ? 20000 : 2000);
  }
  function soon(ms) { const at = Date.now() + ms; if (timer && due <= at) return; clearTimeout(timer); due = at; timer = setTimeout(() => { timer = 0; run(); }, ms); }
  function take(data) {
    for (const k in data) if (!(k in S.sync.p)) { const v = JSON.stringify(data[k][1]); if (v !== (k in was ? was[k] : "null")) put(S, k, data[k][1]); }
    S.marks.sort((a, b) => (a.at || 0) - (b.at || 0));
    const is = texts(flat(S)), news = Object.keys({...is, ...was}).some((k) => is[k] !== was[k]); was = is;
    // what the server never heard of (its database was put back to an older day)
    for (const k in is) if (!(k in data) && !(k in S.sync.p)) S.sync.p[k] = S.when || 1;
    return news;
  }
  // another account signed in on this browser: the one before keeps its own progress, put away until it's back
  function swap(id) {
    const key = "fgl:of:", mine = flat(S);
    try { if (S.sync.u) localStorage.setItem(key + S.sync.u, JSON.stringify({f: mine, sync: S.sync})); } catch (e) { return false; }
    for (const k in mine) put(S, k, null);
    let old = null; try { old = JSON.parse(localStorage.getItem(key + id) || "null"); localStorage.removeItem(key + id); } catch (e) { /* from the server */ }
    if (old) for (const k in old.f) put(S, k, old.f[k]);
    S.sync = old ? old.sync : {u: id, rev: 0, p: {}}; was = texts(flat(S)); told = null; write(); return true;
  }
  const where = () => { const f = far(), o = told || {}; return {d: f.d, w: f.w, p: f.p === null ? (o.w === f.w && o.d === f.d ? o.p : 0) : f.p}; };
  const same = (f) => S.hide ? told === null : !!told && f.d === told.d && f.w === told.w && f.p === told.p;
  async function ask(opt, q) { const r = await fetch("/api/reading" + (q || ""), {cache: "no-store", ...opt}); if (!r.ok) { const e = new Error(r.status); e.status = r.status; throw e; } return r.json(); }
  async function get() {
    let r = await ask({}, "?rev=" + S.sync.rev), news = false; name = r.name;
    if (S.sync.u && S.sync.u !== r.user) { if (reading() || !swap(r.user)) return; news = true; r = await ask({}, "?rev=" + S.sync.rev); if (r.user !== S.sync.u) return; }
    S.sync.u = r.user; told = r.far;
    if (reading()) { if (r.rev !== S.sync.rev) stale = true; } else { if (r.data) news = take(r.data) || news; S.sync.rev = r.rev; stale = false; }
    write(); if (news) fresh();
  }
  async function send(quiet, keepalive) {
    const p = {...S.sync.p}, now = flat(S), set = {}, f = where(), rev = S.sync.rev, id = S.sync.u; for (const k in p) set[k] = [p[k], k in now ? now[k] : null];
    const r = await ask({method: "POST", keepalive: !!keepalive, headers: {"content-type": "application/json", "x-fgi": "1"}, body: JSON.stringify({user: id, rev: rev, now: Date.now(), set: set, far: f, quiet: quiet})});
    if (S.sync.u !== id) return;
    for (const k in p) if (S.sync.p[k] === p[k]) delete S.sync.p[k];
    told = r.far; let news = false;
    if (r.data && !reading()) { news = take(r.data); S.sync.rev = r.rev; stale = false; } else if (r.lost) { S.sync.rev = -1; stale = true; } else if (r.was === S.sync.rev && !r.data) S.sync.rev = r.rev; else if (r.rev !== S.sync.rev) stale = true;
    write(); if (news) fresh();
  }
  // in and out. What failed waits for the next change, the next visit to this tab, or a minute
  async function round() {
    last = Date.now();
    try {
      if (!S.sync.u || !name || (stale && !reading())) await get();
      const left = () => Object.keys(S.sync.p).length > 0;
      if (left() || !same(where())) await send(reading());
      if (stale && !reading()) await get();
      state = "ok"; if (left() && !reading()) soon(2000);
    } catch (e) {
      // 409: another account since; the next round finds out which
      state = e.status === 401 ? "out" : "wait"; if (e.status === 409) name = ""; if (e.status !== 401) soon(60000);
    }
  }
  function run() { if (busy) { again = true; return busy; } return busy = round().finally(() => { busy = null; if (again) { again = false; run(); } }); }
  addEventListener("pagehide", () => leave()); addEventListener("online", () => run());
  function leave() { if (!S.sync.u || state === "out" || !Object.keys(S.sync.p).length || JSON.stringify(S.sync.p).length > 9000) return; send(true, true).catch(() => {}); }
  document.addEventListener("visibilitychange", () => { if (document.hidden) leave(); else if (Date.now() - last > 5000) { stale = true; run(); } });
  // out of the reader: what other devices did meanwhile may come in now
  let r0 = reading(); new MutationObserver(() => { const r = reading(); if (r0 && !r) setTimeout(run, 50); r0 = r; }).observe(document.body, {attributes: true, attributeFilter: ["class"]});
  const first = run();
  return {on: true, note: note, state: () => state, name: () => name, ready: Promise.race([first, new Promise((r) => setTimeout(r, 1500))])};
}
window.FGL_SYNC = {make: make, flat: flat, put: put};
})();
