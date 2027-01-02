/* Angel's Bazaar (0.98.3): JP's daily material trades, for the page's Bazaar (src/app/93-bazaar.js).

   Atlas Academy only has the list of materials that can come up. Which six trades a day gets is on the game's official
   site: a page per month (news.fate-go.jp/<year>/<month>/angelic_bazaar/), where every Wednesday adds the next Thursday
   to Wednesday. A week's trades would be half over before a data pull request was merged, so the server reads the page
   itself and keeps what it says in the database (the row "bazaar" of meta).
   - It asks at most once an hour, and only every six hours once it knows tomorrow. One request claims the turn (the row
     "bazaar_try"), so a crowd never becomes a crowd over there.
   - When the official site doesn't answer, or its page changed so much that no trade can be read, what was known stays.
   - A trade is always one for one, each up to 5 times a day; a day runs from 0:00 to 23:59 in Japan.
   The answer: {at: when the official site was last read, days: {"2027-01-02": [[give, get], …]}, src: the page}, where a
   material is its item id, or its Japanese name when BAZAAR_ITEMS doesn't have it yet. */
import {json} from "./util.js";
import {BAZAAR_ITEMS} from "./bazaar_items.js";

const HOUR = 3600e3, MAX = 3e6;
const SITE = "https://news.fate-go.jp";
const plain = (s) => s.normalize("NFKC").replace(/\s+/g, "");
const IDS = new Map(BAZAAR_ITEMS.map((x) => [plain(x[1]), x[0]]));
const pad = (n) => String(n).padStart(2, "0");
// the date in Japan, `plus` days on
export const dayJP = (t, plus = 0) => new Date(t + 9 * HOUR + plus * 24 * HOUR).toISOString().slice(0, 10);
const ENT = {nbsp: " ", amp: "&", lt: "<", gt: ">", quot: '"'};
const textOf = (h) => h.replace(/<!--[\s\S]*?-->/g, "").replace(/<[^>]*>/g, " ")
  .replace(/&(?:#(\d{1,6})|([a-z]+));/gi, (m, n, w) => n ? String.fromCodePoint(Math.min(Number(n), 0x10ffff)) : ENT[w.toLowerCase()] || " ").replace(/\s+/g, " ").trim();

/* The trades in one month's page. Each trade is a table row: perhaps its date, what you give, what you get (pictures and
   an arrow between them have no words). A row without a date belongs to the last date seen. The page's own month tells
   the year: December's page runs into January. */
export function parse(html, year, month) {
  const days = {}; let cur = "";
  const dates = (s) => [...s.normalize("NFKC").matchAll(/(\d{1,2})\s*月\s*(\d{1,2})\s*日/g)].map((m) => [Number(m[1]), Number(m[2])]).filter((d) => d[0] >= 1 && d[0] <= 12 && d[1] >= 1 && d[1] <= 31);
  const set = (d) => { cur = (d[0] < month - 6 ? year + 1 : d[0] > month + 6 ? year - 1 : year) + "-" + pad(d[0]) + "-" + pad(d[1]); };
  for (const part of String(html).split(/(?=<tr[\s>])/i)) {
    const end = part.search(/<\/tr>/i), row = /^<tr[\s>]/i.test(part) ? part.slice(0, end < 0 ? part.length : end) : "", rest = row && end >= 0 ? part.slice(end) : row ? "" : part;
    if (row) {
      const names = [];
      for (const c of row.split(/<t[dh](?=[\s>])/i).slice(1)) {
        const t = textOf("<td" + c), d = dates(t);
        if (d.length) { if (d.length === 1) set(d[0]); continue; }
        const n = plain(t).replace(/[x×]1$/i, "");
        if (/[\p{L}]/u.test(n) && n.length <= 20) names.push(n);
      }
      if (cur && names.length === 2 && names.some((n) => IDS.has(n))) {
        const day = days[cur] = days[cur] || [], p = names.map((n) => IDS.get(n) || n);
        if (day.length < 12 && !day.some((x) => x[0] === p[0] && x[1] === p[1])) day.push(p);
      }
    }
    // (a heading over a day's own table counts; "8月27日～9月2日" over a week's doesn't)
    const d = dates(textOf(rest)); if (d.length === 1) set(d[0]);
  }
  return days;
}

// this month's page, and last month's while its last week can still be running
export function pages(t) {
  const [y, m, d] = dayJP(t).split("-").map(Number), out = [[y, m]];
  if (d <= 7) out.push(m === 1 ? [y - 1, 12] : [y, m - 1]);
  return out;
}
const urlOf = (base, p) => `${base}/${p[0]}/${pad(p[1])}/angelic_bazaar/`;

async function read(base, t) {
  const got = {}; let src = "";
  await Promise.all(pages(t).map(async (p) => {
    try {
      const r = await fetch(urlOf(base, p), {headers: {accept: "text/html", "accept-language": "ja"}, signal: AbortSignal.timeout(8000)});
      if (!r.ok || Number(r.headers.get("content-length") || 0) > MAX) { if (r.body) await r.body.cancel(); return; }
      const days = parse((await r.text()).slice(0, MAX), p[0], p[1]);
      if (!Object.keys(days).length) return;
      Object.assign(got, days); const u = urlOf(SITE, p); if (u > src) src = u;
    } catch (e) { console.error("bazaar", p.join("-"), e && e.message); }
  }));
  return src ? {days: got, src} : null;
}

const META = "INSERT INTO meta (k, v) VALUES (?1, ?2) ON CONFLICT (k) DO UPDATE SET v = excluded.v";
export async function list(ctx) {
  const db = ctx.env.DB, t = Date.now(), base = ctx.env.BAZAAR_MOCK || SITE;
  const row = await db.prepare("SELECT v FROM meta WHERE k = 'bazaar'").first();
  let kept = {at: 0, days: {}, src: ""};
  try { if (row) kept = JSON.parse(row.v); } catch (e) {}
  const wait = kept.days[dayJP(t, 1)] ? 6 * HOUR : HOUR;
  if (t - kept.at >= wait) {
    // one request at a time, and an hour between tries, also when the last one failed
    const mine = await db.prepare(META + " WHERE CAST(meta.v AS INTEGER) <= ?3").bind("bazaar_try", String(t), t - HOUR).run();
    if (mine.meta.changes) {
      const got = await read(base, t);
      if (got) {
        const from = dayJP(t, -1), all = Object.assign({}, kept.days, got.days);
        kept = {at: t, days: Object.fromEntries(Object.keys(all).filter((d) => d >= from).sort().map((d) => [d, all[d]])), src: got.src};
        await db.prepare(META).bind("bazaar", JSON.stringify(kept)).run();
      }
    }
  }
  return json(kept, 200, {"cache-control": "public, max-age=300"});
}
