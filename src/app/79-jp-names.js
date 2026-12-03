/* ================= 0.66.0: English names for JP servants Atlas Academy hasn't translated yet =================
   Noyr (2 Dec): "For Past Chaldea, those that have japanese titles instead of english, I want it to use the
   fategrandorder.fandom.com's servant title instead of from Atlas Academy if that's possible. until Atlas Academy
   translates it."
   - In the JP Chaldea, when JP's data has servants whose names are still in Japanese (Atlas's English export gives the
     Japanese name until it's translated), the page asks the fandom wiki's Servant List by ID (its pages of a hundred,
     Sub:Servant List by ID/401-500 and so on, through the wiki's API) for those numbers, and keeps what it finds
     (WN_KEY, the JP Chaldea's own key, {t: when, n: {number: name}}) for a day.
   - boot.js puts the kept names in before the page reads the data, so every part of it (Past Chaldea, the pickers, a
     servant added from there) uses the English name; the Japanese one stays as jn. The first time, the names change
     as soon as the wiki answers, and Past Chaldea is drawn again.
   - Once Atlas has an English name (no Japanese in it), the wiki's isn't used. Nothing on your roster is renamed.
   0.66.1 (the security log, 3 Dec): anyone can edit the wiki, so a name is used only if it looks like a servant's name:
   letters (Latin, with accents), spaces and . , ' ’ & ( ) - : ! ? ·, at most 60, nothing like a link or a web address
   (WN_OK; boot.js has the same test). The Name column is found by its heading, and a servant the wiki has no name
   for is noted too (null), so the wiki is asked at most once a day. */
const WN_KEY = "spirit-origin-list:v1:wikinames";
const WN_CJK = /[぀-ヿ㐀-鿿！-｠]/;
const WN_FRESH = 24 * 3600e3;
const WN_OK = (n) => typeof n === "string" && /^[A-Za-z\u00c0-\u00d6\u00d8-\u00f6\u00f8-\u017f][A-Za-z\u00c0-\u00d6\u00d8-\u00f6\u00f8-\u017f .,'\u2019&()\-:!?\u00b7]{0,59}$/.test(n)
  && !/:\/\/|www\.|\.(com|net|org|io|gg|me|co|ly|xyz|app|link|site|shop|top|tv)\b|discord|https?\b/i.test(n);
let wnBusy = false;
function wnCache() { try { const v = JSON.parse(localStorage.getItem(WN_KEY) || "null"); return v && typeof v === "object" && v.n && typeof v.n === "object" ? v : {t: 0, n: {}}; } catch (e) { return {t: 0, n: {}}; } }
// the wiki's list page as rows: number and English name. The columns are found by their headings (ID, Name) in each
// table, so a table laid out some other way gives nothing.
function wnParse(html) {
  const out = {};
  try {
    const d = new DOMParser().parseFromString(String(html || ""), "text/html");
    d.querySelectorAll("table").forEach((t) => {
      let iNo = -1, iN = -1;
      t.querySelectorAll("tr").forEach((tr) => {
        const c = [...tr.children].filter((e) => e.tagName === "TD" || e.tagName === "TH");
        if (c.length && c.every((e) => e.tagName === "TH")) {
          const h = c.map((e) => e.textContent.replace(/\s+/g, " ").trim().toLowerCase());
          iNo = h.findIndex((x) => x === "id" || x === "#" || x === "no." || x === "no"); iN = h.indexOf("name");
          return;
        }
        if (iNo < 0 || iN < 0 || c.length <= Math.max(iNo, iN)) return;
        const no = num(c[iNo].textContent.trim()), n = c[iN].textContent.replace(/\s+/g, " ").trim();
        if (no > 0 && Number.isInteger(no) && !WN_CJK.test(n) && WN_OK(n)) out[no] = n;
      });
    });
  } catch (e) {}
  return out;
}
function wnApply(n) {
  let changed = 0;
  ATLAS_S.forEach((x) => { const e = n[x.no]; if (WN_OK(e) && WN_CJK.test(x.n)) { x.jn = x.n; x.n = e; changed++; } });
  return changed;
}
async function wnRefresh(force) {
  if (wnBusy || RGN !== "JP" || !RG.data || navigator.onLine === false) return 0;
  const need = ATLAS_S.filter((x) => WN_CJK.test(x.jn || x.n)); if (!need.length) return 0;
  const c = wnCache();
  // fresh for a day, names and misses alike (a miss is null)
  if (!force && c.t && Date.now() - c.t < WN_FRESH && need.every((x) => Object.prototype.hasOwnProperty.call(c.n, x.no))) return 0;
  wnBusy = true;
  try {
    // a page that answered gives its names, and null for the rest of its servants; one that didn't keeps what was kept
    const got = {}, answered = new Set();
    for (const p of [...new Set(need.map((x) => Math.floor((x.no - 1) / 100)))]) {
      const a = p * 100 + 1; let r = null;
      try { r = await wikiJSON({action: "parse", page: `Sub:Servant List by ID/${a}-${a + 99}`, prop: "text"}); } catch (e) {}
      if (r && r.parse && typeof r.parse.text === "string") { answered.add(p); Object.assign(got, wnParse(r.parse.text)); }
    }
    if (!answered.size) return 0;
    const n = {};
    need.forEach((x) => {
      if (answered.has(Math.floor((x.no - 1) / 100))) n[x.no] = got[x.no] || null;
      else if (Object.prototype.hasOwnProperty.call(c.n, x.no) && (c.n[x.no] === null || WN_OK(c.n[x.no]))) n[x.no] = c.n[x.no];
    });
    try { localStorage.setItem(WN_KEY, JSON.stringify({t: Date.now(), n: n})); } catch (e) {}
    const k = wnApply(n);
    if (k && S.tab === "past") renderPast();
    return k;
  } catch (e) { return 0; } finally { wnBusy = false; }
}
if (RGN === "JP") setTimeout(() => { wnRefresh(false); }, 4000);

// for the tests
window.__fgiWikiNames = {refresh: (f) => wnRefresh(f), parse: wnParse, ok: WN_OK, cache: () => wnCache(), need: () => ATLAS_S.filter((x) => WN_CJK.test(x.jn || x.n)).map((x) => ({no: x.no, n: x.n, jn: x.jn || null}))};
