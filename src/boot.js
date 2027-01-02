/* ================= 0.62.0: the two regions — which Chaldea the page opens =================
   Runs before everything else (tools/build.py puts the whole of src/app inside run() below; on the site, what loads it).
   Each browser picks a region, kept in spirit-origin-list:v1:region ("jp", or nothing for NA):
   - NA: the page as it always was, with NA's data inside it, and your NA Chaldea: the roster and everything kept for
     it under spirit-origin-list:v1 and its suffixes, untouched by anything here.
   - JP: JP's data comes from data/jp-<hash>.json (fetched once per build, then kept offline by the service worker),
     and the JP Chaldea's own keys stand in for NA's: whatever the page keeps for a Chaldea under
     spirit-origin-list:v1… is kept under spirit-origin-list:v1:jp… instead, so nothing done in the JP Chaldea can
     change the NA one. How the page looks (theme, fonts, menu, frame rate…) is the same for both (RG_SHARED).
   If JP's data can't be had (offline the first time, say), the page opens the NA Chaldea and says why (RG.error).
   Switching reloads the page (72-regions.js). */
(function () {
"use strict";
const RG_KEY = "spirit-origin-list:v1:region", RG_FILE = "@@jpdata@@", RG_SITE = "https://fategrandindex.com/";
const RG_NA = "spirit-origin-list:v1", RG_JP = RG_NA + ":jp";
// the keys both Chaldeas share: how this browser shows the page, not what's in a Chaldea
const RG_SHARED = new Set(["theme", "fonts", "fps", "ui", "layout", "bg3d", "bg3d-fx", "bg3d-q", "bg3d-cls", "cardframe", "icauto", "power", "scenecam",
  "intro", "mash", "news", "folds", "scroll", "announce", "palette", "region", "past", "rankView", "rankMode", "affinity"].map((s) => RG_NA + ":" + s));
const RG = {id: "na", want: "na", data: null, error: "", file: RG_FILE, key: RG_KEY, na: RG_NA, jp: RG_JP, shared: RG_SHARED,
  // the key a Chaldea's own key has in the JP Chaldea (the same key for what both share)
  jpKey: (k) => typeof k === "string" && (k === RG_NA || k.startsWith(RG_NA + ":")) && k !== RG_JP && !k.startsWith(RG_JP + ":") && !RG_SHARED.has(k) ? RG_JP + k.slice(RG_NA.length) : k};
let LS = null; try { LS = window.localStorage; RG.want = LS.getItem(RG_KEY) === "jp" ? "jp" : "na"; } catch (e) {}

function run() {
/*@@app@@*/
}

// JP's keys in place of NA's (only ever installed for the JP Chaldea)
function jpStorage() {
  const P = Storage.prototype, get = P.getItem, set = P.setItem, del = P.removeItem;
  P.getItem = function (k) { return get.call(this, this === LS ? RG.jpKey(k) : k); };
  P.setItem = function (k, v) { return set.call(this, this === LS ? RG.jpKey(k) : k, v); };
  P.removeItem = function (k) { return del.call(this, this === LS ? RG.jpKey(k) : k); };
  RG.raw = {get: (k) => get.call(LS, k), set: (k, v) => set.call(LS, k, v), del: (k) => del.call(LS, k)};
  // another tab's changes: an NA tab's never reach this page; another JP tab's arrive under the names this page uses
  window.addEventListener("storage", (e) => {
    if (e.storageArea !== LS || !e.key || e.__rg) return;
    if (e.key === RG_JP || e.key.startsWith(RG_JP + ":")) {
      e.stopImmediatePropagation();
      let ev; try { ev = new StorageEvent("storage", {key: RG_NA + e.key.slice(RG_JP.length), oldValue: e.oldValue, newValue: e.newValue, url: e.url, storageArea: LS}); } catch (err) { return; }
      ev.__rg = 1; window.dispatchEvent(ev);
    } else if (RG.jpKey(e.key) !== e.key) e.stopImmediatePropagation();
  }, true);
}

// The page waited for JP's data, so the window may have finished loading already: what the page asks to do "on load"
// (the service worker, the scroll put back) is done straight after it starts instead of never.
function runLate() {
  if (document.readyState !== "complete") { run(); return; }
  const add = window.addEventListener;
  window.addEventListener = function (type, fn, opts) {
    if (type !== "load") return add.call(this, type, fn, opts);
    setTimeout(() => { const ev = new Event("load"); if (typeof fn === "function") fn.call(window, ev); else if (fn && fn.handleEvent) fn.handleEvent(ev); }, 0);
  };
  // (on the site run() is a promise: the page's pieces are on their way, src/site/load.js)
  const back = () => { window.addEventListener = add; };
  let on; try { on = run(); } finally { if (on && on.then) on.then(back, back); else back(); }
}

// (the page's first script marks a JP page as waiting, so it doesn't show before it's ready: rg-wait in 72-regions.css)
const ready = () => { const h = document.documentElement; h.classList.remove("rg-wait"); h.classList.toggle("rg-jp", RG.id === "jp"); };
// 0.66.0: a JP servant Atlas Academy hasn't put into English yet (a name in Japanese) goes by the fandom wiki's English
// name, kept from the last visit by 79-jp-names.js; the Japanese one stays as jn. Done before the page reads the data,
// so every part of it uses the same name. Once Atlas has an English name, that one is used.
// 0.66.1: only a name that passes the same test as 79-jp-names.js's WN_OK (anyone can edit the wiki).
const RG_CJK = /[\u3040-\u30ff\u3400-\u9fff\uff01-\uff60]/;
const RG_NAME_OK = (n) => typeof n === "string" && /^[A-Za-z\u00c0-\u00d6\u00d8-\u00f6\u00f8-\u017f][A-Za-z\u00c0-\u00d6\u00d8-\u00f6\u00f8-\u017f .,'\u2019&()\-:!?\u00b7]{0,59}$/.test(n)
  && !/:\/\/|www\.|\.(com|net|org|io|gg|me|co|ly|xyz|app|link|site|shop|top|tv)\b|discord|https?\b/i.test(n);
function jpWikiNames(d) {
  try {
    const m = JSON.parse(RG.raw.get(RG.jpKey(RG_NA + ":wikinames")) || "null"); if (!m || !m.n || typeof m.n !== "object") return;
    d.S.forEach((x) => { const e = m.n[x.no]; if (RG_NAME_OK(e) && !RG_CJK.test(e) && RG_CJK.test(x.n)) { x.jn = x.n; x.n = e; } });
  } catch (e) { /* the names Atlas has */ }
}

if (RG.want !== "jp") { ready(); run(); return; }
if (!RG_FILE) { RG.error = "nodata"; ready(); run(); return; }
document.documentElement.classList.add("rg-wait");
// (the downloaded page, opened as a file, gets JP's data from the site)
const urls = location.protocol === "file:" ? [RG_SITE + RG_FILE, RG_SITE + "data/jp.json"] : [RG_FILE, "data/jp.json"];
(async () => {
  for (const u of urls) {
    try {
      const r = await fetch(u, {credentials: "omit"}); if (!r.ok) continue;
      const d = await r.json();
      if (d && Array.isArray(d.S) && d.S.length && Array.isArray(d.C)) { RG.data = d; break; }
    } catch (e) { /* the next one, or NA */ }
  }
  if (RG.data) { RG.id = "jp"; jpStorage(); jpWikiNames(RG.data); }
  else RG.error = navigator.onLine === false ? "offline" : "fetch";
  ready();
  runLate();
})();
})();
