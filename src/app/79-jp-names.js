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
   - Once Atlas has an English name (no Japanese in it), the wiki's isn't used. Nothing on your roster is renamed. */
const WN_KEY = "spirit-origin-list:v1:wikinames";
const WN_CJK = /[぀-ヿ㐀-鿿！-｠]/;
const WN_FRESH = 24 * 3600e3;
let wnBusy = false;
function wnCache() { try { const v = JSON.parse(localStorage.getItem(WN_KEY) || "null"); return v && typeof v === "object" && v.n && typeof v.n === "object" ? v : {t: 0, n: {}}; } catch (e) { return {t: 0, n: {}}; } }
// the wiki's list page as rows: number and English name
function wnParse(html) {
  const out = {};
  try {
    const d = new DOMParser().parseFromString(String(html || ""), "text/html");
    d.querySelectorAll("tr").forEach((tr) => {
      const td = tr.querySelectorAll("td"); if (td.length < 3) return;
      const no = num(td[0].textContent.trim()), n = td[2].textContent.replace(/\s+/g, " ").trim();
      if (no && n && !WN_CJK.test(n) && n.length <= 80) out[no] = n;
    });
  } catch (e) {}
  return out;
}
function wnApply(n) {
  let changed = 0;
  ATLAS_S.forEach((x) => { const e = n[x.no]; if (e && WN_CJK.test(x.n)) { x.jn = x.n; x.n = e; changed++; } });
  return changed;
}
async function wnRefresh(force) {
  if (wnBusy || RGN !== "JP" || !RG.data || navigator.onLine === false) return 0;
  const need = ATLAS_S.filter((x) => WN_CJK.test(x.jn || x.n)); if (!need.length) return 0;
  const c = wnCache();
  if (!force && c.t && Date.now() - c.t < WN_FRESH && need.every((x) => c.n[x.no])) return 0;
  wnBusy = true;
  try {
    const got = {};
    for (const p of [...new Set(need.map((x) => Math.floor((x.no - 1) / 100)))]) {
      const a = p * 100 + 1, r = await wikiJSON({action: "parse", page: `Sub:Servant List by ID/${a}-${a + 99}`, prop: "text"});
      Object.assign(got, wnParse(r && r.parse ? r.parse.text : ""));
    }
    const n = {}; need.forEach((x) => { if (got[x.no]) n[x.no] = got[x.no]; });
    try { localStorage.setItem(WN_KEY, JSON.stringify({t: Date.now(), n: n})); } catch (e) {}
    const k = wnApply(n);
    if (k && S.tab === "past") renderPast();
    return k;
  } catch (e) { return 0; } finally { wnBusy = false; }
}
if (RGN === "JP") setTimeout(() => { wnRefresh(false); }, 4000);

// for the tests
window.__fgiWikiNames = {refresh: (f) => wnRefresh(f), parse: wnParse, need: () => ATLAS_S.filter((x) => WN_CJK.test(x.jn || x.n)).map((x) => ({no: x.no, n: x.n, jn: x.jn || null}))};
