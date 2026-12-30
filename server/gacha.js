/* 0.69.0: Packs. Noyr (5 Dec 2026): "Can we do something for F/GI like demongacha.com where you can open packs and stuff
   and get servants where I as the owner can customize the drop rates, the rarity system and stuff?"

   A card game of its own, on the server, for signed-in Masters. The roster isn't touched: the cards are in tables of
   their own. Servants and Craft Essences are cards; a Craft Essence's id is CE + its number (100000 + no).
   - Packs come one every few hours and stack up while you're away, up to a cap (the timer stops at the cap), plus a
     daily bonus (from 00:00 UTC) and the owner's gifts. A new player starts with a few.
   - A pack gives `size` cards. Each card is a Craft Essence with the pack's `ce` chance (0: never, 100: always), else a
     servant; its tier is drawn by the tiers' rates (or the pack's own), then a card of that tier at random
     (crypto.getRandomValues). The last card can be promised a tier or better. A pack type can keep to some classes or
     a list of servants or Craft Essences.
   - Pity: when `pity.packs` - 1 packs in a row (of the kinds that can give it) have had no card of `pity.tier` or
     better, the next one's last card is one (30: the 30th has one at the latest). A tier's rate of 0 means none, pity too.
   - Banners (Noyr: "Featured + dates"): a pack type can feature cards; when a featured card's tier is drawn, it's a
     featured card `feat.share`% of the time (all of it if the tier has nothing else). A featured card is in its pack
     whatever the pack keeps to. `from` and `to` are when it can be opened (0: no limit).
   - Rewards (Noyr: class sets, milestones, a daily streak), each taken once (the keys in `got`): every servant of a
     class in a tier ("s:<class>:<tier>", packs and Fragments by tier), so many different cards ("m:<count>"), and every
     `streak.days`th day in a row of taking today's packs brings `streak.packs` more. Daily missions (Noyr: "Three a
     day"): the owner's list (`missions`: open packs, cards of a tier or better, new cards, break, craft, trade), counted
     from 00:00 UTC in `mis`, each taken once a day ("d:<id>").
   - NP levels (Noyr: "NP levels first"): a servant's copies up to `np` (5) are its NP; only the ones past it break.
   - God pack (Noyr: "a 1 in 1000 god pack (I'll make it, just give me the materials)"; off until he sets it): 1 in
     `god.odds` packs of `god.packs` (none listed: every type) is drawn by `god.rates` from `god.only`/`god.onlyCe` (or
     the pack's own cards); `drawPacks` rolls it pack by pack and marks its cards `god`.
   - Score (Noyr: "Tier points, NP adds more"): `points` by tier; each NP above 1 adds a quarter (NP5 counts twice); a
     Craft Essence counts `ce.worth`% once. Kept in `score` when a player's cards change; the board ranks by it.
   - Cards beyond the first of each break into the owner's currency, which crafts the card you pick. Craft Essences are
     worth `ce.worth`% of a servant of the same tier, both ways (Noyr: "Craft Essences are worth much less").
   - Friends trade: one offers cards for cards; it goes through when the other accepts, if both still have them.
   - Friends see each other's showcase (up to three cards), album sizes on a board, and (with activity on) a top-tier
     servant pulled, in the activity feed.
   - The owner (OWNER, auth.isOwner) sets all of it in one config (cfgClean says what's allowed).

   Every change to a player's packs, cards or currency happens in one D1 batch (all or nothing) that first moves the
   player's `ver` from the value it read to a new one; every other statement acts only if that happened. So two
   requests at once can't both spend the same packs, and a trade can't move cards someone has just broken.
   CHECK (n >= 0), (packs >= 0) and (dust >= 0) stop the rest.
   Limits (tests/test_54 wants one on every route that changes something): opening 600 packs an hour, other changes
   (claims, rewards, breaking, crafting, the showcase, answering a trade) 300 an hour, 40 trade offers an hour and 10
   open at once, the owner's config 600 saves an hour (0.70.0: tuning rates takes many; 60 ran out), resetting every
   album 10 an hour. Reads count against READS_PER_HOUR like a roster. New rows check the site's ceiling (space.js room) and are counted in it (kept). */
import {fail, json, now, body, clean, randomId, HttpError} from "./util.js";
import {needUser, throttle, isOwner, reading, readRows} from "./auth.js";
import {room} from "./space.js";
import {ACT_KEEP} from "./sync.js";
import {POOL, CE_POOL, CLASSES} from "./gacha_pool.js";

const HOUR = 3600000, DAY = 86400000;
export const CE = 100000;
export const OPENS_PER_HOUR = 600, CHANGES_PER_HOUR = 300, OFFERS_PER_HOUR = 40, OPEN_TRADES = 10, CFG_SAVES = 600, RESETS = 10, RESET_ROWS = 50000;
const MAX_AT_ONCE = 10, TRADE_LINES = 10, TRADE_DAYS = 7, KEEP_CLOSED_DAYS = 30, SHOWCASE = 3, MAX_PACKS = 100, MAX_FEAT = 12, MAX_MILES = 20, MAX_MISSIONS = 6;
// what a daily mission can ask for: packs opened, cards of a tier or better, new cards, cards broken, crafted, trades done
export const MIS_KINDS = ["open", "tier", "new", "break", "craft", "trade"];
const ROW = 48; // what a card counts for in the site's ceiling (space.js kept)
const SV_BY = new Map(POOL.map((p) => [p[0], p])), CE_BY = new Map(CE_POOL.map((p) => [p[0], p]));
const CE_KINDS = ["N", "E", "R", "B", "V", "C", "X", "M", "U"];
// 0.72.0: bots (built into the server: no accounts). Ids bot01–bot99: never a real id (those are 16 letters and digits).
export const BOT_MAX = 12, BOT_DUST = 300, BOT_TAG_AT = 100, BOT_TURNS = 60;
export const BOT_STYLES = ["collector", "haggler", "spender", "flipper", "generous"];
export const isBot = (id) => typeof id === "string" && /^bot\d\d$/.test(id);
/* 0.74.0: Super and Ultra cards (Noyr, 9 Dec 2026: "a 1 in 100000 or 10000 chance you can pack a Super card, which can
   increase the value by 10x or 50x"; then "Super 10x plus Ultra 50x"). Every card drawn gets its own roll: Ultra
   first (1 in sup[1].odds), else Super (1 in sup[0].odds); 0 is off, as both start. A Super is a card of its own, its
   id the card's plus SUP (Ultra: plus 2 × SUP), so every route that moves cards (trades, shops, the market, breaking)
   moves it as it is, and only the server can make one. It's worth `mult` times the card: score, Fragments when it
   breaks, its market price and what bots think of it. It can't be crafted or bought from the market's stock, and it
   doesn't count towards an album's size, sets, milestones or the card's NP; its first copy stays, like a Craft
   Essence's. */
export const SUP = 1000000, SUP_LEVELS = 2;
export const supOf = (id) => Math.floor(id / SUP);
export const baseOf = (id) => id % SUP;
const isCe = (id) => baseOf(id) >= CE;
const entry = (id) => (!Number.isInteger(id) || id < 0 || supOf(id) > SUP_LEVELS ? undefined : isCe(id) ? CE_BY.get(baseOf(id) - CE) : SV_BY.get(baseOf(id)));
// what a card's worth is multiplied by: 1, or its Super level's `mult`
export const multOf = (cfg, id) => { const l = supOf(id); return l > 0 && cfg.sup && cfg.sup[l - 1] ? cfg.sup[l - 1].mult : 1; };

/* ---------- the owner's config ---------- */
export const DEFAULT_CFG = {
  tiers: [
    {id: "t1", name: "Common", color: "#9aa4b1", rate: 34},
    {id: "t2", name: "Uncommon", color: "#5fb880", rate: 28},
    {id: "t3", name: "Rare", color: "#4f9cf0", rate: 23},
    {id: "t4", name: "Epic", color: "#b779f2", rate: 11},
    {id: "t5", name: "Legendary", color: "#f2c14e", rate: 4}
  ],
  // FGO's ★ to a tier; then any card on its own (a tier's id, or "x": not in the Packs)
  byRarity: {"0": "t1", "1": "t1", "2": "t2", "3": "t3", "4": "t4", "5": "t5"},
  assign: {},
  // Craft Essences: their own ★ to tier (a step lower than a servant's), which kinds are in, and what they're worth
  ce: {byRarity: {"1": "t1", "2": "t1", "3": "t2", "4": "t3", "5": "t4"}, assign: {}, kinds: ["N", "E"], worth: 25},
  jp: false,
  packs: [
    {id: "std", name: "Servant pack", size: 5, cost: 1, last: "t3", ce: 10, classes: [], only: [], onlyCe: [], rates: null, color: "#3c6fd6", cover: {no: 0, cls: ""}, feat: {cards: [], share: 50}, from: 0, to: 0, on: true},
    {id: "ce", name: "Craft Essence pack", size: 6, cost: 1, last: "t3", ce: 100, classes: [], only: [], onlyCe: [], rates: null, color: "#b07a2c", cover: {no: 0, cls: ""}, feat: {cards: [], share: 50}, from: 0, to: 0, on: true}
  ],
  timer: {hours: 4, cap: 8},
  daily: 2,
  start: 5,
  pity: {packs: 30, tier: "t5"},
  dust: {name: "Spirit Origin Fragments", get: {t1: 1, t2: 2, t3: 5, t4: 20, t5: 80}, cost: {t1: 10, t2: 20, t3: 50, t4: 200, t5: 800}},
  trades: true,
  look: "frame",
  gift: {id: "", packs: 0, note: ""},
  // rewards: every servant of a class in a tier (packs and Fragments by tier), so many different cards, a daily streak
  sets: {packs: {t1: 1, t2: 1, t3: 2, t4: 3, t5: 5}, dust: {}},
  miles: [[25, 2, 0], [50, 3, 0], [100, 5, 0], [200, 8, 0], [300, 10, 0], [500, 15, 0], [750, 20, 0], [1000, 30, 0]],
  streak: {days: 7, packs: 3},
  // three a day (Noyr), from 00:00 UTC
  missions: [{id: "open3", kind: "open", n: 3, tier: "", packs: 1, dust: 0}, {id: "epic", kind: "tier", n: 1, tier: "t4", packs: 1, dust: 0}, {id: "new1", kind: "new", n: 1, tier: "", packs: 1, dust: 0}],
  // a servant's copies up to this raise its NP (NP1 to NP5); only the ones past it break (1: every copy past the first)
  np: 5,
  // score (Noyr: "Tier points, NP adds more"): a card's tier's points; each NP above 1 adds a quarter (NP5: twice); a
  // Craft Essence is worth ce.worth% of them, once
  points: {t1: 1, t2: 2, t3: 5, t4: 15, t5: 40},
  // the god pack (Noyr: "a 1 in 1000 god pack (I'll make it, just give me the materials)"; "Empty until I set it"):
  // 1 in `odds` packs of the listed types (none: all) is drawn by its own rates and cards instead; 0: off
  god: {odds: 0, name: "God pack", rates: {}, only: [], onlyCe: [], ce: 0, packs: []},
  // Super and Ultra cards (0.74.0): 1 in `odds` cards drawn (0: off, until the owner sets it), worth `mult` times
  sup: [{name: "Super", odds: 0, mult: 10}, {name: "Ultra", odds: 0, mult: 50}],
  // fake-outs (Noyr: "Only when something big is inside"): the share of packs with an Epic or better that crack or ignite
  fake: 100,
  // the market (Noyr: "A shop with moving prices"): cards in stock, hours a stock, % of its price it pays, its daily
  // drift (±%), cards it buys from a player a day; the shops (Noyr: "Everyone, with names"): the cut kept from a sale
  // for Fragments (%), cards up a player
  market: {on: true, stock: 8, hours: 6, sell: 40, swing: 15, cap: 20},
  shop: {on: true, fee: 5, max: 10},
  // (Noyr, 7 Dec: "A few with personalities"; no bot tag "for now, add when we hit 100 players": auto)
  bots: {on: true, pace: 30, tag: "auto", list: [
    {id: "bot01", name: "Altria Face Hunter", style: "collector", taste: "Saber", on: true},
    {id: "bot02", name: "GudaGuda Haggler", style: "haggler", taste: "", on: true},
    {id: "bot03", name: "Quartz Whale", style: "spender", taste: "", on: true},
    {id: "bot04", name: "Mad Enhancement", style: "collector", taste: "Berserker", on: true},
    {id: "bot05", name: "Rayshift Reseller", style: "flipper", taste: "", on: true},
    {id: "bot06", name: "Teatime Librarian", style: "generous", taste: "ce", on: true}
  ]}
};
const isId = (s) => typeof s === "string" && /^[a-z0-9_-]{1,12}$/.test(s);
const isColor = (s) => typeof s === "string" && (/^#[0-9a-f]{6}$/i.test(s) || s === "rainbow");
const int = (v, lo, hi, dflt) => { const n = Math.floor(Number(v)); return Number.isFinite(n) ? Math.min(hi, Math.max(lo, n)) : dflt; };
const numIn = (v, lo, hi, dflt) => { const n = Number(v); return Number.isFinite(n) ? Math.min(hi, Math.max(lo, n)) : dflt; };
const bad = (msg) => fail(400, "bad_config", msg);
// what the owner sends, made safe; a mistake says what's wrong rather than being guessed at
// (a list of known card numbers, each once, 600 at most)
const list = (v, by) => (Array.isArray(v) ? Array.from(new Set(v.map(Number).filter((n) => by.has(n)))).slice(0, 600) : []);
export function cfgClean(raw) {
  if (!raw || typeof raw !== "object") bad("That isn't a config.");
  const c = {};
  if (!Array.isArray(raw.tiers) || raw.tiers.length < 1 || raw.tiers.length > 10) bad("Have 1 to 10 tiers.");
  const ids = new Set();
  c.tiers = raw.tiers.map((t, i) => {
    if (!t || !isId(t.id) || ids.has(t.id) || t.id === "x") bad("Tier " + (i + 1) + " needs an id of its own (letters, digits, - or _).");
    ids.add(t.id);
    const name = clean(t.name, 24); if (!name) bad("Tier " + (i + 1) + " needs a name.");
    if (!isColor(t.color)) bad(name + ": a colour is #rrggbb, or rainbow.");
    // (0.73.0, Noyr: "a separate tier chance to apply it on every CE": ceRate, the tier's rate for Craft Essences;
    // none (null) is the same as its rate, as before)
    return {id: t.id, name: name, color: t.color.toLowerCase(), rate: numIn(t.rate, 0, 100000, 0), ceRate: t.ceRate == null || t.ceRate === "" ? null : numIn(t.ceRate, 0, 100000, 0)};
  });
  const tierOk = (v) => v === "x" || ids.has(v), first = c.tiers[0].id;
  const byR = (src, keys, dflt) => Object.fromEntries(keys.map((r) => { const v = src && src[r]; return [r, tierOk(v) ? v : dflt[r] && tierOk(dflt[r]) ? dflt[r] : first]; }));
  const assignOf = (src, by) => {
    const out = {}; if (!src || typeof src !== "object") return out;
    const keys = Object.keys(src); if (keys.length > 4000) bad("Too many cards set one by one.");
    for (const k of keys) { const no = Number(k), v = src[k]; if (by.has(no) && tierOk(v)) out[no] = v; }
    return out;
  };
  c.byRarity = byR(raw.byRarity, ["0", "1", "2", "3", "4", "5"], DEFAULT_CFG.byRarity);
  c.assign = assignOf(raw.assign, SV_BY);
  const ce = raw.ce || {};
  c.ce = {byRarity: byR(ce.byRarity, ["1", "2", "3", "4", "5"], DEFAULT_CFG.ce.byRarity), assign: assignOf(ce.assign, CE_BY),
    kinds: Array.isArray(ce.kinds) ? CE_KINDS.filter((k) => ce.kinds.includes(k)) : DEFAULT_CFG.ce.kinds.slice(), worth: int(ce.worth, 0, 100, 25)};
  c.jp = !!raw.jp;
  if (!Array.isArray(raw.packs) || raw.packs.length < 1 || raw.packs.length > 12) bad("Have 1 to 12 pack types.");
  const pids = new Set();
  c.packs = raw.packs.map((p, i) => {
    if (!p || !isId(p.id) || pids.has(p.id)) bad("Pack " + (i + 1) + " needs an id of its own.");
    pids.add(p.id);
    const name = clean(p.name, 32); if (!name) bad("Pack " + (i + 1) + " needs a name.");
    const classes = Array.isArray(p.classes) ? Array.from(new Set(p.classes.filter((x) => CLASSES.includes(x)))) : [];
    let rates = null;
    if (p.rates && typeof p.rates === "object") { rates = {}; for (const t of c.tiers) if (p.rates[t.id] != null) rates[t.id] = numIn(p.rates[t.id], 0, 100000, 0); if (!Object.keys(rates).length) rates = null; }
    const cv = p.cover || {}, ft = p.feat || {};
    // a banner: featured cards (servants' numbers, CE + a Craft Essence's) and the dates it's open (0: no limit)
    const feat = Array.isArray(ft.cards) ? Array.from(new Set(ft.cards.map(Number).filter((n) => entry(n) && !supOf(n)))) : [];
    if (feat.length > MAX_FEAT) bad(name + ": feature up to " + MAX_FEAT + " cards.");
    const from = int(p.from, 0, 9e15, 0), to = int(p.to, 0, 9e15, 0);
    if (from && to && to <= from) bad(name + ": the banner has to end after it starts.");
    return {id: p.id, name: name, size: int(p.size, 1, 10, 5), cost: int(p.cost, 1, 10, 1), last: ids.has(p.last) ? p.last : "", ce: int(p.ce, 0, 100, 0),
      classes: classes, only: list(p.only, SV_BY), onlyCe: list(p.onlyCe, CE_BY), rates: rates,
      color: isColor(p.color) && p.color !== "rainbow" ? p.color.toLowerCase() : "#3c6fd6",
      cover: {no: SV_BY.has(Number(cv.no)) ? Number(cv.no) : 0, cls: CLASSES.includes(cv.cls) ? cv.cls : ""},
      feat: {cards: feat, share: int(ft.share, 1, 100, 50)}, from: from, to: to, on: p.on !== false};
  });
  if (!c.packs.some((p) => p.on)) bad("Leave at least one pack type on.");
  const t = raw.timer || {};
  c.timer = {hours: numIn(t.hours, 0.25, 168, 4), cap: int(t.cap, 1, MAX_PACKS, 8)};
  c.daily = int(raw.daily, 0, 20, 2);
  c.start = int(raw.start, 0, 50, 5);
  const py = raw.pity || {};
  c.pity = {packs: int(py.packs, 0, 1000, 0), tier: ids.has(py.tier) ? py.tier : c.tiers[c.tiers.length - 1].id};
  const d = raw.dust || {};
  c.dust = {name: clean(d.name, 24) || "Spirit Origin Fragments", get: {}, cost: {}};
  for (const x of c.tiers) { c.dust.get[x.id] = int(d.get && d.get[x.id], 0, 100000, 0); c.dust.cost[x.id] = int(d.cost && d.cost[x.id], 0, 1000000, 0); }
  c.trades = raw.trades !== false;
  c.look = raw.look === "tcg" ? "tcg" : "frame";
  const g = raw.gift || {};
  c.gift = {id: isId(g.id) ? g.id : "", packs: int(g.packs, 0, 50, 0), note: clean(g.note, 120)};
  // rewards (a config from before them gets the defaults)
  const st = raw.sets || DEFAULT_CFG.sets;
  c.sets = {packs: {}, dust: {}};
  for (const x of c.tiers) { c.sets.packs[x.id] = int(st.packs && st.packs[x.id], 0, 50, 0); c.sets.dust[x.id] = int(st.dust && st.dust[x.id], 0, 100000, 0); }
  const ml = Array.isArray(raw.miles) ? raw.miles : DEFAULT_CFG.miles;
  if (ml.length > MAX_MILES) bad("Have up to " + MAX_MILES + " milestones.");
  const at = new Set();
  c.miles = ml.map((m) => [int(m && m[0], 0, 10000, 0), int(m && m[1], 0, 50, 0), int(m && m[2], 0, 100000, 0)])
    .filter((m) => m[0] > 0 && (m[1] > 0 || m[2] > 0) && !at.has(m[0]) && at.add(m[0])).sort((a, b) => a[0] - b[0]);
  const sk = raw.streak || DEFAULT_CFG.streak;
  c.streak = {days: int(sk.days, 0, 30, 0), packs: int(sk.packs, 0, 20, 0)};
  const ms = Array.isArray(raw.missions) ? raw.missions : DEFAULT_CFG.missions, mids = new Set();
  if (ms.length > MAX_MISSIONS) bad("Have up to " + MAX_MISSIONS + " daily missions.");
  c.missions = ms.map((m, i) => {
    if (!m || !isId(m.id) || mids.has(m.id)) bad("Mission " + (i + 1) + " needs an id of its own.");
    if (!MIS_KINDS.includes(m.kind)) bad("Mission " + (i + 1) + ": pick what it asks for.");
    mids.add(m.id);
    return {id: m.id, kind: m.kind, n: int(m.n, 1, 100, 1), tier: m.kind === "tier" ? (ids.has(m.tier) ? m.tier : c.tiers[c.tiers.length - 1].id) : "", packs: int(m.packs, 0, 20, 1), dust: int(m.dust, 0, 100000, 0)};
  });
  c.np = int(raw.np, 1, 5, 5);
  const pt = raw.points || DEFAULT_CFG.points;
  c.points = {}; for (const x of c.tiers) c.points[x.id] = int(pt[x.id], 0, 100000, 0);
  c.fake = int(raw.fake, 0, 100, 100);
  const mk = raw.market || DEFAULT_CFG.market, sh = raw.shop || DEFAULT_CFG.shop;
  c.market = {on: mk.on !== false, stock: int(mk.stock, 0, 128, 8), hours: int(mk.hours, 1, 72, 6), sell: int(mk.sell, 1, 90, 40), swing: int(mk.swing, 0, 50, 15), cap: int(mk.cap, 0, 500, 20)};
  c.shop = {on: sh.on !== false, fee: int(sh.fee, 0, 50, 5), max: int(sh.max, 1, 50, 10)};
  const bt = raw.bots || DEFAULT_CFG.bots, seen = new Set();
  c.bots = {on: bt.on !== false, pace: int(bt.pace, 10, 1440, 30), tag: ["auto", "on", "off"].includes(bt.tag) ? bt.tag : "auto",
    list: (Array.isArray(bt.list) ? bt.list : []).filter((b) => b && isBot(b.id) && !seen.has(b.id) && seen.add(b.id)).slice(0, BOT_MAX)
      .map((b) => ({id: b.id, name: clean(b.name, 24) || "Master " + b.id.slice(3), style: BOT_STYLES.includes(b.style) ? b.style : "collector",
        taste: b.taste === "ce" || CLASSES.includes(b.taste) ? b.taste : "", on: b.on !== false}))};
  const gd = raw.god || {}, gr = {};
  for (const x of c.tiers) { const w = Number(gd.rates && gd.rates[x.id]); if (Number.isFinite(w) && w > 0) gr[x.id] = Math.min(1e6, Math.round(w * 1000) / 1000); }
  c.god = {odds: int(gd.odds, 0, 1e6, 0), name: clean(gd.name, 40) || "God pack", rates: gr, only: list(gd.only, SV_BY), onlyCe: list(gd.onlyCe, CE_BY), ce: int(gd.ce, 0, 100, 0),
    packs: Array.isArray(gd.packs) ? gd.packs.filter((id) => c.packs.some((p) => p.id === id)) : []};
  const sp = Array.isArray(raw.sup) ? raw.sup : DEFAULT_CFG.sup;
  c.sup = DEFAULT_CFG.sup.map((d, i) => { const x = sp[i] || {}; return {name: clean(x.name, 16) || d.name, odds: int(x.odds, 0, 1e7, 0), mult: int(x.mult, 1, 1000, d.mult)}; });
  if (c.god.odds > 0) {
    if (!Object.keys(gr).length) bad("Give the god pack's tiers a rate, or set it to 0 (off).");
    for (const p of c.packs) if (godCan(c, p) && !kinds(c, godOf(c, p)).length) bad("The god pack can't give anything in " + p.name + ": give a tier with cards a rate, or list its cards.");
  }
  // every pack type must be able to give something
  for (const p of c.packs) if (p.on && !kinds(c, p).length) bad(p.name + " can't give anything: its cards are all in tiers with no chance, or left out.");
  return c;
}

let cache = {cfg: null, at: 0};
export async function getCfg(env) {
  if (cache.cfg && now() - cache.at < 30000) return cache.cfg;
  let c = null;
  try { const r = await env.DB.prepare("SELECT v FROM gacha_cfg WHERE k = 'cfg'").first(); if (r) c = cfgClean(JSON.parse(r.v)); } catch (e) { c = null; }
  c = c || cfgClean(DEFAULT_CFG);
  // (GACHA_BOTS=off: no bots, whatever the config says; the hosted tests' default)
  if (env.GACHA_BOTS === "off" && c.bots.on) c = Object.assign({}, c, {bots: Object.assign({}, c.bots, {on: false})});
  cache = {cfg: c, at: now()};
  return cache.cfg;
}

/* ---------- tiers, worth, and drawing cards ---------- */
// a card's tier (or "x": not in the Packs)
export function tierOf(cfg, id) {
  const p = entry(id); if (!p) return "x";
  if (isCe(id)) {
    if (p[3] && !cfg.jp) return "x";
    const a = cfg.ce.assign[p[0]]; if (a !== undefined) return a;
    if (!cfg.ce.kinds.includes(p[2])) return "x";
    return cfg.ce.byRarity[String(Math.min(5, Math.max(1, p[1])))];
  }
  if (p[3] && !cfg.jp) return "x";
  const a = cfg.assign[p[0]]; return a !== undefined ? a : cfg.byRarity[String(Math.min(5, Math.max(0, p[1])))];
}
const worth = (cfg, id, v) => (isCe(id) ? (v > 0 ? Math.max(1, Math.round(v * cfg.ce.worth / 100)) : 0) : v) * multOf(cfg, id);
// the copies of a card that stay: a servant's NP levels, a Craft Essence's first (a Super's first)
export const keepOf = (cfg, id) => (isCe(id) || supOf(id) ? 1 : cfg.np);
export const breakValue = (cfg, id) => worth(cfg, id, cfg.dust.get[tierOf(cfg, id)] || 0);
export const craftCost = (cfg, id) => worth(cfg, id, cfg.dust.cost[tierOf(cfg, id)] || 0);
// a pack type's cards by tier, for servants (ce false) or Craft Essences (ce true)
// (Sets for the lists: an owner's lists can be 600 long, and Workers Free has 10 ms of CPU a request)
function poolOf(cfg, pk, ce) {
  const by = new Map(cfg.tiers.map((t) => [t.id, []])), onlyCe = new Set(pk.onlyCe), only = new Set(pk.only), cls = new Set(pk.classes);
  if (ce) {
    for (const p of CE_POOL) { if (onlyCe.size && !onlyCe.has(p[0])) continue; const t = tierOf(cfg, CE + p[0]); if (by.has(t)) by.get(t).push(CE + p[0]); }
  } else {
    for (const p of POOL) {
      if (cls.size && !cls.has(CLASSES[p[2]])) continue;
      if (only.size && !only.has(p[0])) continue;
      const t = tierOf(cfg, p[0]); if (by.has(t)) by.get(t).push(p[0]);
    }
  }
  // (a featured card is in its pack whatever the pack keeps to)
  for (const id of (pk.feat && pk.feat.cards) || []) { if (isCe(id) !== ce) continue; const t = tierOf(cfg, id); if (by.has(t) && !by.get(t).includes(id)) by.get(t).push(id); }
  return by;
}
// (worked out once for a pack of a config: a config never changes once it's cached, nor its packs)
const MEMO = new WeakMap();
function memo(key, cfg, tag, f) {
  let m = MEMO.get(key); if (!m || m.cfg !== cfg) MEMO.set(key, (m = {cfg: cfg}));
  return tag in m ? m[tag] : (m[tag] = f());
}
// the god pack: whether a pack type can turn into it, and what it is there (the pack, with the god pack's rates and cards;
// listed cards: only those; a list of one kind: only that kind)
export const godCan = (cfg, pk) => cfg.god && cfg.god.odds > 0 && (!cfg.god.packs.length || cfg.god.packs.includes(pk.id));
export function godOf(cfg, pk) { return memo(pk, cfg, "god", () => godMake(cfg, pk)); }
function godMake(cfg, pk) {
  const g = cfg.god, listed = g.only.length || g.onlyCe.length;
  // (a tier the god pack doesn't name is 0 in it, not the tier's own rate as in a pack's rates)
  return Object.assign({}, pk, {rates: Object.fromEntries(cfg.tiers.map((t) => [t.id, g.rates[t.id] || 0])), last: "", feat: {cards: [], share: 50}, classes: listed ? [] : pk.classes, only: listed ? g.only : pk.only, onlyCe: listed ? g.onlyCe : pk.onlyCe,
    ce: listed ? (g.only.length && !g.onlyCe.length ? 0 : g.onlyCe.length && !g.only.length ? 100 : g.ce) : g.ce});
}
// n packs, each its own draw: 1 in god.odds is a god pack (its cards marked god); pity runs through them all
export function drawPacks(cfg, pk, n, dry) {
  const gp = godCan(cfg, pk) ? godOf(cfg, pk) : null, cards = [], gods = [];
  for (let i = 0; i < n; i++) {
    const isGod = gp && rnd() * cfg.god.odds < 1, d = draw(cfg, isGod ? gp : pk, 1, dry);
    if (isGod) { gods.push(i); d.cards.forEach((c) => (c.god = true)); }
    d.cards.forEach((c) => { const l = supRoll(cfg); if (l) { c.no += l * SUP; c.sup = l; } });
    dry = d.dry; cards.push(...d.cards);
  }
  return {cards: cards, dry: dry, gods: gods};
}
// a card's Super roll: 2 (Ultra), 1 (Super) or 0, each on its own odds
export function supRoll(cfg) {
  const s = cfg.sup || [];
  for (let l = s.length; l >= 1; l--) if (s[l - 1].odds > 0 && rnd() * s[l - 1].odds < 1) return l;
  return 0;
}
// a kind's featured cards by tier: {tier: [ids]}
function featOf(pk, k) {
  const m = new Map(), f = new Set((pk.feat && pk.feat.cards) || []);
  if (f.size) for (const [t, list] of k.by) { const x = list.filter((id) => f.has(id)); if (x.length) m.set(t, x); }
  return m;
}
// a tier's own rate for servants (ce false) or Craft Essences (ce true: its ceRate, when it has one)
export const tierRate = (t, ce) => (ce && t.ceRate != null ? t.ceRate : t.rate);
// [tier, weight] for the tiers with cards in them (from: only that tier and better; falls back to every tier); a pack
// type's own rates come before the tiers' (for both kinds of card)
function weights(cfg, pk, by, from, ce) {
  const at = from ? cfg.tiers.findIndex((t) => t.id === from) : 0;
  const w = cfg.tiers.map((t, i) => [t.id, i >= at && by.get(t.id).length ? (pk.rates && pk.rates[t.id] != null ? pk.rates[t.id] : tierRate(t, ce)) : 0]).filter((x) => x[1] > 0);
  return w.length || !from ? w : weights(cfg, pk, by, "", ce);
}
// the kinds of card a pack can give: [{ce, share, by}]
function kinds(cfg, pk) { return memo(pk, cfg, "kinds", () => kindsMake(cfg, pk)); }
function kindsMake(cfg, pk) {
  const out = [];
  if (pk.ce < 100) { const by = poolOf(cfg, pk, false); if (weights(cfg, pk, by, "", false).length) out.push({ce: false, share: 100 - pk.ce, by: by}); }
  if (pk.ce > 0) { const by = poolOf(cfg, pk, true); if (weights(cfg, pk, by, "", true).length) out.push({ce: true, share: pk.ce, by: by}); }
  return out;
}
const rnd = () => crypto.getRandomValues(new Uint32Array(1))[0] / 4294967296;
function pick(w) { const sum = w.reduce((a, x) => a + x[1], 0); let r = rnd() * sum; for (const x of w) { r -= x[1]; if (r < 0) return x[0]; } return w[w.length - 1][0]; }
const ixOf = (cfg, t) => cfg.tiers.findIndex((x) => x.id === t);
const atLeast = (cfg, t, min) => ixOf(cfg, t) >= ixOf(cfg, min);
// a kind of card that has the pity tier or better in it
const hasPity = (cfg, k) => cfg.tiers.some((t) => atLeast(cfg, t.id, cfg.pity.tier) && tierRate(t, k.ce) > 0 && k.by.get(t.id).length);
// n packs: the cards, and the pity count after them
export function draw(cfg, pk, n, dry) {
  const ks = kinds(cfg, pk), out = [], pityK = cfg.pity.packs > 0 ? (ks.find((k) => !k.ce && hasPity(cfg, k)) || ks.find((k) => hasPity(cfg, k))) : null;
  ks.forEach((k) => (k.feat = featOf(pk, k)));
  // a featured card of the tier drawn comes `share`% of the time; the rest are the tier's other cards
  const one = (k, from) => {
    const t = pick(weights(cfg, pk, k.by, from, k.ce)), list = k.by.get(t), fl = k.feat.get(t);
    if (!fl) return {no: list[Math.floor(rnd() * list.length)], t: t};
    const rest = list.filter((id) => !fl.includes(id));
    const no = !rest.length || rnd() * 100 < pk.feat.share ? fl[Math.floor(rnd() * fl.length)] : rest[Math.floor(rnd() * rest.length)];
    return fl.includes(no) ? {no: no, t: t, feat: true} : {no: no, t: t};
  };
  const kindFor = () => { const s = ks.reduce((a, k) => a + k.share, 0); let r = rnd() * s; for (const k of ks) { r -= k.share; if (r < 0) return k; } return ks[ks.length - 1]; };
  for (let p = 0; p < n; p++) {
    const pack = [];
    for (let i = 0; i < pk.size; i++) pack.push(one(kindFor(), i === pk.size - 1 && pk.last ? pk.last : ""));
    // (only packs that can give the pity tier count towards it)
    if (pityK) {
      if (pack.some((c) => atLeast(cfg, c.t, cfg.pity.tier))) dry = 0;
      else if (dry + 1 >= cfg.pity.packs) { pack[pack.length - 1] = Object.assign(one(pityK, cfg.pity.tier), {pity: true}); dry = 0; }
      else dry++;
    }
    out.push(...pack);
  }
  return {cards: out, dry: dry};
}
// each pack type's chances, as the page shows them: % per card and for the last card, for each kind it gives
export function odds(cfg) {
  return cfg.packs.filter((p) => p.on).map((p) => {
    const pc = (w) => { const s = w.reduce((a, x) => a + x[1], 0); return Object.fromEntries(w.map((x) => [x[0], Math.round(x[1] / s * 100000) / 1000])); };
    return {id: p.id, kinds: kinds(cfg, p).map((k) => {
      const card = pc(weights(cfg, p, k.by, "", k.ce)), last = p.last ? pc(weights(cfg, p, k.by, p.last, k.ce)) : null, feat = [];
      // each featured card's own chance: its tier's, times the share (all of it when the tier has nothing else), shared out
      for (const [t, fl] of featOf(p, k)) {
        const part = (k.by.get(t).length > fl.length ? p.feat.share / 100 : 1) / fl.length, r = (x) => Math.round(x * part * 1000) / 1000;
        fl.forEach((id) => feat.push([id, r(card[t] || 0), last ? r(last[t] || 0) : null]));
      }
      // (how many cards each tier has in this pack, for a card's own chance on its page)
      return {ce: k.ce, share: k.share, card: card, last: last, feat: feat, count: Object.fromEntries([...k.by].filter((e) => e[1].length).map((e) => [e[0], e[1].length]))};
    })};
  });
}

/* ---------- a player's packs ---------- */
const today = (t) => Math.floor(t / DAY);
// a pack type's banner dates: "soon" (not open yet), "over", or "" (open)
export const windowOf = (pk, t) => (pk.from && t < pk.from ? "soon" : pk.to && t >= pk.to ? "over" : "");
// the daily streak if today's packs were taken now: days in a row, and the bonus on every `days`th
export function streakAfter(cfg, g, t) {
  const n = g.daily === today(t) - 1 ? (g.streak || 0) + 1 : 1;
  return {streak: n, bonus: cfg.streak.days > 0 && n % cfg.streak.days === 0 ? cfg.streak.packs : 0};
}
// today's mission counts: {d: day, c: {open, new, break, craft, trade, t: {tier: cards}}, got: [missions taken today]}
const ZERO = () => ({open: 0, new: 0, break: 0, craft: 0, trade: 0, t: {}});
function misOf(g, t) {
  const m = parse(g.mis, null);
  return m && m.d === today(t) ? {d: m.d, c: Object.assign(ZERO(), m.c), got: Array.isArray(m.got) ? m.got : []} : {d: today(t), c: ZERO(), got: []};
}
export function misBump(g, t, ev) {
  const m = misOf(g, t);
  for (const k of ["open", "new", "break", "craft", "trade"]) if (ev[k]) m.c[k] += ev[k];
  for (const x of ev.t || []) m.c.t[x] = (m.c.t[x] || 0) + 1;
  return JSON.stringify(m);
}
// today's missions: [key, have, need, packs, Fragments, taken]
export function missionsOf(cfg, g, t) {
  const m = misOf(g, t);
  return cfg.missions.map((x) => {
    const have = x.kind === "tier" ? Object.entries(m.c.t).reduce((a, [tid, n]) => a + (ixOf(cfg, tid) >= 0 && atLeast(cfg, tid, x.tier) ? n : 0), 0) : m.c[x.kind] || 0;
    return ["d:" + x.id, Math.min(have, x.n), x.n, x.packs, x.dust, m.got.includes(x.id)];
  });
}
// the class sets (every servant of a class in a tier), worked out once for a config
const SETS = new WeakMap();
function setsOf(cfg) {
  if (SETS.has(cfg)) return SETS.get(cfg);
  const m = new Map();
  for (const p of POOL) {
    const t = tierOf(cfg, p[0]); if (t === "x" || !(cfg.sets.packs[t] > 0 || cfg.sets.dust[t] > 0)) continue;
    const k = "s:" + CLASSES[p[2]] + ":" + t; if (!m.has(k)) m.set(k, {cls: CLASSES[p[2]], t: t, cards: []}); m.get(k).cards.push(p[0]);
  }
  SETS.set(cfg, m);
  return m;
}
// every reward and how far along it is: [key, have, need, packs, Fragments]
export function rewardsOf(cfg, have) {
  const out = [], owned = (id) => (have.get(id) || 0) > 0;
  for (const [k, x] of setsOf(cfg)) out.push([k, x.cards.filter(owned).length, x.cards.length, cfg.sets.packs[x.t], cfg.sets.dust[x.t]]);
  let n = 0; for (const [id, k] of have) if (k > 0 && !supOf(id) && tierOf(cfg, id) !== "x") n++;
  for (const m of cfg.miles) out.push(["m:" + m[0], Math.min(n, m[0]), m[0], m[1], m[2]]);
  return out;
}
// packs the timer has brought since `tick` (it stops at the cap; packs from gifts and the daily bonus can go past it)
export function settle(cfg, g, t) {
  const per = cfg.timer.hours * HOUR, cap = cfg.timer.cap;
  if (g.packs >= cap) return {packs: g.packs, tick: t, next: null};
  const n = Math.max(0, Math.floor((t - g.tick) / per)), packs = Math.min(cap, g.packs + n);
  const tick = packs >= cap ? t : g.tick + n * per;
  return {packs: packs, tick: tick, next: packs >= cap ? null : tick + per};
}
// the player's row, or how it would start (nothing is written until they do something)
const fresh = (cfg, id, t) => ({id: id, packs: cfg.start, tick: t, daily: 0, gift: "", dust: 0, opened: 0, dry: 0, score: "{}", show: "[]", streak: 0, got: "[]", mis: "{}", mkt: "{}", ver: "", fresh: true});
async function mine(env, cfg, id) { return (await env.DB.prepare("SELECT * FROM gacha_users WHERE id = ?").bind(id).first()) || fresh(cfg, id, now()); }
// one batch: the row moves from the version read to a new one, and every other statement acts only if that happened
const COLS = ["packs", "tick", "daily", "gift", "dust", "opened", "dry", "score", "show", "streak", "got", "mis", "mkt"];
function lock(env, g, sets) {
  const v = randomId(12);
  if (g.fresh) {
    const r = Object.assign({}, g, sets);
    return {v: v, st: env.DB.prepare("INSERT INTO gacha_users (id, " + COLS.join(", ") + ", ver) VALUES (?1, " + COLS.map((c, i) => "?" + (i + 2)).join(", ") + ", ?" + (COLS.length + 2) + ") ON CONFLICT (id) DO NOTHING")
      .bind(g.id, ...COLS.map((c) => r[c]), v)};
  }
  const keys = Object.keys(sets).filter((k) => COLS.includes(k));
  return {v: v, st: env.DB.prepare("UPDATE gacha_users SET " + keys.map((k, i) => k + " = ?" + (i + 3)).join(", ") + (keys.length ? ", " : "") + "ver = ?2 WHERE id = ?1 AND ver = ?" + (keys.length + 3))
    .bind(g.id, v, ...keys.map((k) => sets[k]), g.ver)};
}
// (ids are [a-z0-9]{16} and versions randomId's letters and digits: nothing else can reach this text)
const locked = (id, v) => "EXISTS (SELECT 1 FROM gacha_users WHERE id = '" + String(id).replace(/[^a-z0-9]/g, "") + "' AND ver = '" + String(v).replace(/[^a-z0-9]/g, "") + "')";
const gain = (env, id, v, no, k, t, also) => env.DB.prepare("INSERT INTO gacha_cards (user_id, sid, n, first) SELECT ?1, ?2, ?3, ?4 WHERE " + locked(id, v) + (also ? " AND " + also : "") + " ON CONFLICT (user_id, sid) DO UPDATE SET n = n + excluded.n").bind(id, no, k, t);
const lose = (env, id, v, no, k, also) => env.DB.prepare("UPDATE gacha_cards SET n = n - ?3 WHERE user_id = ?1 AND sid = ?2 AND " + locked(id, v) + (also ? " AND " + also : "")).bind(id, no, k);
async function commit(env, stmts) {
  let res;
  try { res = await env.DB.batch(stmts); } catch (e) {
    if (/CHECK constraint/i.test(String(e && e.message))) fail(409, "changed", "That changed in the meantime. Try again.");
    throw e;
  }
  if (!res[0] || !res[0].meta || res[0].meta.changes !== 1) fail(409, "changed", "Something else changed your packs at the same moment. Try again.");
  return res;
}
const cardsOf = async (env, id) => (await env.DB.prepare("SELECT sid, n, first FROM gacha_cards WHERE user_id = ? AND n > 0 ORDER BY sid LIMIT 4000").bind(id).all()).results || [];
const firstOf = new WeakMap();
// (a player's cards as id → copies; when each was first pulled rides along, for the page's [id, n, first])
// (pay: {ctx, uid}, the one whose read pace the rows count against: the caller, for a friend's album too)
const haveOf = async (env, id, pay) => { const r = await cardsOf(env, id), m = new Map(r.map((c) => [c.sid, c.n])); if (pay) await readRows(pay.ctx, pay.uid, r.length + 1); firstOf.set(m, new Map(r.map((c) => [c.sid, c.first]))); return m; };
const payer = (ctx, u) => ({ctx: ctx, uid: u.id});
// a card's score with n copies: its tier's points, each NP above 1 a quarter more (NP5: twice); a Craft Essence's, once
export function cardScore(cfg, id, n) {
  const t = tierOf(cfg, id), p = (cfg.points && cfg.points[t]) || 0;
  if (!(n > 0) || t === "x" || !p) return 0;
  // (a Super: its points times its level's mult, once)
  if (supOf(id)) return Math.round((isCe(id) ? p * cfg.ce.worth / 100 : p) * multOf(cfg, id) * 100) / 100;
  return Math.round((isCe(id) ? p * cfg.ce.worth / 100 : p * (3 + Math.min(n, cfg.np)) / 4) * 100) / 100;
}
// how much of the album someone has (for friends' board): score, servants, Craft Essences, cards of the top tier
function scoreOf(cfg, have) {
  const top = cfg.tiers[cfg.tiers.length - 1].id; let sv = 0, ce = 0, tp = 0, pts = 0, sup = 0;
  for (const [id, n] of have) { if (!(n > 0)) continue; const t = tierOf(cfg, id); if (t === "x") continue; pts += cardScore(cfg, id, n); if (supOf(id)) { sup++; continue; } if (isCe(id)) ce++; else sv++; if (t === top) tp++; }
  return JSON.stringify(Object.assign({sv: sv, ce: ce, top: tp, pts: Math.round(pts * 100) / 100}, sup ? {sup: sup} : {}));
}
const parse = (s, d) => { try { return JSON.parse(s); } catch (e) { return d; } };
const plus = (have, lines, sign) => { const m = new Map(have); for (const [no, k] of lines) m.set(no, (m.get(no) || 0) + sign * k); const f = firstOf.get(have); if (f) firstOf.set(m, f); return m; };
// [id, copies, first pulled] (a card new in this request: now)
const cardList = (have, t) => { const f = firstOf.get(have); return [...have].filter((c) => c[1] > 0).map((c) => [c[0], c[1], (f && f.get(c[0])) || t]); };
// what the page gets: the config, chances, every card in the Packs with its tier (list), and what only JP has (extra:
// [id, rarity, class or kind, name, face], since the page may have NA's data only)
function publicCfg(cfg) { return memo(cfg, cfg, "pub", () => publicMake(cfg)); }
function publicMake(cfg) {
  const extra = POOL.filter((p) => p[3]).map((p) => [p[0], p[1], CLASSES[p[2]], p[4], p[5]]).concat(CE_POOL.filter((p) => p[3]).map((p) => [CE + p[0], p[1], p[2], p[4], p[5]]));
  const list = POOL.map((p) => [p[0], tierOf(cfg, p[0])]).concat(CE_POOL.map((p) => [CE + p[0], tierOf(cfg, CE + p[0])])).filter((x) => x[1] !== "x");
  return Object.assign({}, cfg, {odds: odds(cfg), classes: CLASSES, ceKinds: CE_KINDS, extra: extra, list: list,
    rarity: Object.fromEntries(POOL.map((p) => [p[0], p[1]])), svClass: Object.fromEntries(POOL.map((p) => [p[0], p[2]])), ceRarity: Object.fromEntries(CE_POOL.map((p) => [p[0], [p[1], p[2], p[3] ? 1 : 0]]))});
}
function stateOf(cfg, g, t, have) {
  const s = settle(cfg, g, t), got = parse(g.got, []);
  // the streak still going: today's packs taken today or yesterday
  const streak = g.daily >= today(t) - 1 ? g.streak || 0 : 0;
  return {now: t, packs: s.packs, next: s.next, cap: cfg.timer.cap, daily: cfg.daily > 0 && g.daily < today(t) ? cfg.daily : 0, dayEnds: (today(t) + 1) * DAY,
    streak: streak, streakBonus: cfg.daily > 0 && g.daily < today(t) ? streakAfter(cfg, g, t).bonus : 0,
    gift: cfg.gift.id && cfg.gift.packs > 0 && g.gift !== cfg.gift.id ? {packs: cfg.gift.packs, note: cfg.gift.note} : null,
    dust: g.dust, opened: g.opened, dry: g.dry || 0, show: parse(g.show, []), got: got,
    rewards: have ? rewardsOf(cfg, have) : undefined, missions: missionsOf(cfg, g, t), cards: have ? cardList(have, t) : undefined};
}

/* ---------- routes ---------- */
// GET /api/gacha: the config (rates, tiers, who's in which), your packs and your album
export async function home(ctx) {
  const env = ctx.env, u = await needUser(ctx);
  await reading(ctx, u.id);
  const cfg = await getCfg(env), g = await mine(env, cfg, u.id), have = await haveOf(env, u.id);
  const tr = await env.DB.prepare("SELECT SUM(b = ?1) AS inbox, SUM(a = ?1) AS outbox FROM gacha_trades WHERE (a = ?1 OR b = ?1) AND state = 'open' AND created > ?2").bind(u.id, now() - TRADE_DAYS * DAY).first();
  await readRows(ctx, u.id, have.size + 3);
  const own = isOwner(env, u);
  // (0.73.0: the owner gets the saved config itself, not this isolate's copy of it, and when it was saved: a save from
  // a page that loaded an older one is refused, rather than putting back what someone else saved since)
  const row = own ? await env.DB.prepare("SELECT v, at FROM gacha_cfg WHERE k = 'cfg'").first() : null;
  const oc = row ? cfgClean(JSON.parse(row.v)) : cfg, pub = publicCfg(own && env.GACHA_BOTS !== "off" ? oc : cfg);
  await botsMaybe(ctx, cfg);
  // (players see who the bots are, not how they play)
  return json({cfg: own ? pub : Object.assign({}, pub, {bots: botsPub(cfg)}), cfgAt: own ? (row ? Number(row.at) || 0 : 0) : undefined, me: Object.assign(stateOf(cfg, g, now(), have), {trades: {inbox: Number(tr && tr.inbox) || 0, outbox: Number(tr && tr.outbox) || 0}}), owner: own, feed: !!u.feed});
}

// what friends hear about from a pull: a servant of the top tier, and any Super or Ultra (those first; three at most)
const newsOf = (cfg, cards, top) => [...new Set(cards.filter((c) => c.sup).sort((a, b) => b.sup - a.sup).map((c) => c.no)
  .concat(cards.filter((c) => !isCe(c.no) && !c.sup && c.t === top).map((c) => c.no)))].slice(0, 3);
// (the feed line: sid is the card itself, with sup its level's name)
const newsData = (cfg, no) => Object.assign({sid: no, tier: (cfg.tiers.find((x) => x.id === tierOf(cfg, no)) || {}).name || ""}, supOf(no) ? {sup: cfg.sup[supOf(no) - 1].name} : {});
// POST /api/gacha/open {pack, n}: open n packs (1–10) of a type
export async function open(ctx) {
  const env = ctx.env, u = await needUser(ctx), b = await body(ctx.request, 2000);
  const n = int(b.n, 1, MAX_AT_ONCE, 1);
  await throttle(env, "gacha-open:" + u.id, OPENS_PER_HOUR, HOUR, n, (m) => "That's a lot of packs for one hour. Try again in " + m + " minutes."); await reading(ctx, u.id);
  const cfg = await getCfg(env), pk = cfg.packs.find((p) => p.on && p.id === b.pack);
  if (!pk) fail(404, "no_pack", "That pack isn't there any more.");
  const t = now(), w = windowOf(pk, t);
  if (w) fail(409, "not_open", w === "soon" ? pk.name + " isn't open yet." : pk.name + " has ended.");
  const g = await mine(env, cfg, u.id), s = settle(cfg, g, t), cost = pk.cost * n;
  if (s.packs < cost) fail(409, "no_packs", s.packs ? "You have " + s.packs + " pack" + (s.packs === 1 ? "" : "s") + ", and that takes " + cost + "." : "No packs yet. The next one comes with the timer.");
  const d = drawPacks(cfg, pk, n, g.dry || 0), have = await haveOf(env, u.id, payer(ctx, u)), count = new Map();
  // new to the album, or (a servant) the copy that raises its NP
  d.cards.forEach((c) => {
    const before = (have.get(c.no) || 0) + (count.get(c.no) || 0);
    c.isNew = before === 0;
    if (!isCe(c.no) && !c.sup && before >= 1 && before < cfg.np) c.np = before + 1;
    count.set(c.no, (count.get(c.no) || 0) + 1);
  });
  await room(env, d.cards.filter((c) => c.isNew).length * ROW + (g.fresh ? 64 : 0));
  const after = plus(have, [...count], 1), sets = {packs: s.packs - cost, tick: s.tick, opened: g.opened + n, dry: d.dry, score: scoreOf(cfg, after),
    mis: misBump(g, t, {open: n, new: d.cards.filter((c) => c.isNew).length, t: d.cards.map((c) => c.t)})};
  const L = lock(env, g, sets), st = [L.st].concat([...count].map(([no, k]) => gain(env, u.id, L.v, no, k, t)));
  // friends hear about a servant from the top tier (with activity on; each servant once a day, three at most a time)
  const top = cfg.tiers[cfg.tiers.length - 1].id, news = newsOf(cfg, d.cards, top);
  if (u.feed && news.length) {
    const told = new Set(((await env.DB.prepare("SELECT data FROM activity WHERE user_id = ? AND kind = 'pulled' AND at > ? LIMIT 50").bind(u.id, t - DAY).all()).results || [])
      .map((r) => { try { return JSON.parse(r.data).sid; } catch (e) { return 0; } }));
    const tell = news.filter((no) => !told.has(no));
    if (tell.length) {
      await room(env, tell.length * 100);
      tell.forEach((no) => st.push(env.DB.prepare("INSERT INTO activity (user_id, at, kind, data) SELECT ?1, ?2, 'pulled', ?3 WHERE " + locked(u.id, L.v)).bind(u.id, t, JSON.stringify(newsData(cfg, no)))));
      st.push(env.DB.prepare("DELETE FROM activity WHERE user_id = ?1 AND id NOT IN (SELECT id FROM activity WHERE user_id = ?1 ORDER BY at DESC, id DESC LIMIT ?2)").bind(u.id, ACT_KEEP));
    }
  }
  await commit(env, st);
  return json({cards: d.cards, gods: d.gods, me: stateOf(cfg, Object.assign({}, g, sets), t, after)});
}

// POST /api/gacha/claim {what: "daily" | "gift"}: today's packs, or the owner's gift
export async function claim(ctx) {
  const env = ctx.env, u = await needUser(ctx), b = await body(ctx.request, 1000);
  await throttle(env, "gacha:" + u.id, CHANGES_PER_HOUR, HOUR); await reading(ctx, u.id);
  const cfg = await getCfg(env), t = now(), g = await mine(env, cfg, u.id), s = settle(cfg, g, t), sets = {tick: s.tick};
  let got = 0, bonus = 0;
  if (b.what === "daily") {
    if (!(cfg.daily > 0) || g.daily >= today(t)) fail(409, "claimed", "Today's packs are already yours. More at 00:00 UTC.");
    const k = streakAfter(cfg, g, t);
    bonus = k.bonus; got = cfg.daily + bonus; sets.daily = today(t); sets.streak = k.streak;
  } else if (b.what === "gift") {
    if (!cfg.gift.id || !(cfg.gift.packs > 0) || g.gift === cfg.gift.id) fail(409, "claimed", "There's no gift waiting.");
    got = cfg.gift.packs; sets.gift = cfg.gift.id;
  } else fail(400, "bad_claim", "Claim the daily packs or a gift.");
  // (MAX_PACKS is as many as anyone keeps: past that, the rest of a claim is lost)
  sets.packs = Math.min(MAX_PACKS, s.packs + got);
  if (g.fresh) await room(env, 64);
  await commit(env, [lock(env, g, sets).st]);
  return json({got: got, bonus: bonus, me: stateOf(cfg, Object.assign({}, g, sets), t, await haveOf(env, u.id, payer(ctx, u)))});
}

// POST /api/gacha/reward {key} or {all: true}: a finished class set or milestone's packs and Fragments, once each
export async function reward(ctx) {
  const env = ctx.env, u = await needUser(ctx), b = await body(ctx.request, 1000);
  await throttle(env, "gacha:" + u.id, CHANGES_PER_HOUR, HOUR); await reading(ctx, u.id);
  const cfg = await getCfg(env), t = now(), g = await mine(env, cfg, u.id), have = await haveOf(env, u.id, payer(ctx, u)), got = parse(g.got, []);
  const done = new Set(got), want = (r) => b.all || r[0] === b.key;
  const kept = rewardsOf(cfg, have).filter((r) => r[1] >= r[2] && !done.has(r[0]) && want(r));
  // (today's missions: taken once a day, kept with the day's counts)
  const day = missionsOf(cfg, g, t).filter((r) => r[1] >= r[2] && !r[5] && want(r)), ready = kept.concat(day);
  if (!ready.length) fail(409, "nothing", b.all ? "Nothing to claim yet." : "That reward isn't finished, or it's already yours.");
  const s = settle(cfg, g, t), packs = ready.reduce((a, r) => a + r[3], 0), dust = ready.reduce((a, r) => a + r[4], 0);
  const keys = got.concat(kept.map((r) => r[0]));
  const sets = {tick: s.tick, packs: Math.min(MAX_PACKS, s.packs + packs), dust: g.dust + dust, got: JSON.stringify(keys)};
  if (day.length) { const m = misOf(g, t); m.got = m.got.concat(day.map((r) => r[0].slice(2))); sets.mis = JSON.stringify(m); }
  await room(env, kept.reduce((a, r) => a + r[0].length + 3, 0) + (g.fresh ? 64 : 0));
  await commit(env, [lock(env, g, sets).st]);
  return json({got: ready.map((r) => r[0]), packs: packs, dust: dust, me: stateOf(cfg, Object.assign({}, g, sets), t, have)});
}

// POST /api/gacha/break {cards: [[id, k]...]} or {extras: true, ce?: bool}: cards past the first of each into the currency
export async function breakCards(ctx) {
  const env = ctx.env, u = await needUser(ctx), b = await body(ctx.request, 40000);
  await throttle(env, "gacha:" + u.id, CHANGES_PER_HOUR, HOUR); await reading(ctx, u.id);
  const cfg = await getCfg(env), g = await mine(env, cfg, u.id), have = await haveOf(env, u.id, payer(ctx, u));
  const ask = b.extras ? [...have].filter(([id]) => b.ce == null || isCe(id) === !!b.ce).map(([id, n]) => [id, n - keepOf(cfg, id)])
    : (Array.isArray(b.cards) ? b.cards : []).slice(0, 4000).map((x) => [Number(x && x[0]), int(x && x[1], 0, 100000, 0)]);
  const go = new Map();
  for (const [id, k] of ask) { const n = have.get(id) || 0, can = Math.min(k, n - keepOf(cfg, id) - (go.get(id) || 0)); if (can > 0 && breakValue(cfg, id) > 0) go.set(id, (go.get(id) || 0) + can); }
  if (!go.size) fail(409, "nothing", "There's nothing to break: " + (cfg.np > 1 ? "a servant's first " + cfg.np + " copies are its NP levels, and a Craft Essence's first copy stays." : "a card's first copy stays in your album."));
  let dust = 0, k = 0; for (const [id, x] of go) { dust += x * breakValue(cfg, id); k += x; }
  const after = plus(have, [...go], -1), sets = {dust: g.dust + dust, score: scoreOf(cfg, after), mis: misBump(g, now(), {break: k})};
  const L = lock(env, g, sets);
  await commit(env, [L.st].concat([...go].map(([id, k]) => lose(env, u.id, L.v, id, k))));
  return json({dust: dust, broke: [...go], me: stateOf(cfg, Object.assign({}, g, sets), now(), after)});
}

// POST /api/gacha/craft {no}: one card (a servant's number, or CE + a Craft Essence's), for the currency
export async function craft(ctx) {
  const env = ctx.env, u = await needUser(ctx), b = await body(ctx.request, 1000);
  await throttle(env, "gacha:" + u.id, CHANGES_PER_HOUR, HOUR); await reading(ctx, u.id);
  const cfg = await getCfg(env), id = Number(b.no), tr = tierOf(cfg, id);
  if (!entry(id) || tr === "x" || !cfg.tiers.some((t) => t.id === tr)) fail(404, "no_card", "That card isn't in the Packs.");
  if (supOf(id)) fail(409, "no_craft", "A " + cfg.sup[supOf(id) - 1].name + " card can't be crafted: it only comes from packs.");
  const cost = craftCost(cfg, id); if (!(cost > 0)) fail(409, "no_craft", "That tier can't be crafted.");
  const g = await mine(env, cfg, u.id);
  if (g.dust < cost) fail(409, "no_dust", "That takes " + cost + " " + cfg.dust.name + ". You have " + g.dust + ".");
  const have = await haveOf(env, u.id, payer(ctx, u)), had = (have.get(id) || 0) > 0, after = plus(have, [[id, 1]], 1);
  await room(env, had ? 0 : ROW);
  const sets = {dust: g.dust - cost, score: scoreOf(cfg, after), mis: misBump(g, now(), {craft: 1})}, L = lock(env, g, sets);
  await commit(env, [L.st, gain(env, u.id, L.v, id, 1, now())]);
  const n = after.get(id) || 0;
  return json({card: Object.assign({no: id, t: tr, isNew: !had}, !isCe(id) && had && n <= cfg.np ? {np: n} : {}), me: stateOf(cfg, Object.assign({}, g, sets), now(), after)});
}

// POST /api/gacha/show {cards: [id...]}: up to three of your cards for friends to see
export async function show(ctx) {
  const env = ctx.env, u = await needUser(ctx), b = await body(ctx.request, 2000);
  await throttle(env, "gacha:" + u.id, CHANGES_PER_HOUR, HOUR); await reading(ctx, u.id);
  const cfg = await getCfg(env), g = await mine(env, cfg, u.id), have = await haveOf(env, u.id, payer(ctx, u));
  const list = Array.from(new Set((Array.isArray(b.cards) ? b.cards : []).map(Number))).filter((id) => (have.get(id) || 0) > 0).slice(0, SHOWCASE);
  const sets = {show: JSON.stringify(list)};
  if (g.fresh) await room(env, 64);
  await commit(env, [lock(env, g, sets).st]);
  return json({me: stateOf(cfg, Object.assign({}, g, sets), now(), have)});
}

/* ---------- friends: the board, an album, trades ---------- */
const pairOf = (x, y) => (x < y ? [x, y] : [y, x]);
async function friends(env, a, b) { const [x, y] = pairOf(a, b); const f = await env.DB.prepare("SELECT state FROM friends WHERE a = ? AND b = ?").bind(x, y).first(); return !!(f && f.state === "accepted"); }

// GET /api/gacha/board: you and your friends who play: album sizes, top-tier cards, packs opened, showcases
export async function board(ctx) {
  const env = ctx.env, u = await needUser(ctx);
  await reading(ctx, u.id);
  const r = (await env.DB.prepare(`SELECT x.id, x.name, x.face, g.score, g.show, g.opened FROM users x JOIN gacha_users g ON g.id = x.id
     WHERE x.id = ?1 OR x.id IN (SELECT CASE WHEN a = ?1 THEN b ELSE a END FROM friends WHERE (a = ?1 OR b = ?1) AND state = 'accepted') LIMIT 300`).bind(u.id).all()).results || [];
  const cfg = await getCfg(env), bots = botsOn(cfg), tag = bots.length && (await botTag(env, cfg, now()));
  const br = bots.length ? (await env.DB.prepare("SELECT id, score, show, opened FROM gacha_users WHERE id IN (SELECT value FROM json_each(?))").bind(JSON.stringify(bots.map((x) => x.id))).all()).results || [] : [];
  await readRows(ctx, u.id, r.length + br.length + 2);
  // (by score, then album size: Noyr, "Rank by score"; the bots with everyone, marked only with the tag on)
  const b = r.concat(br.map((x) => Object.assign({}, x, {name: botOf(cfg, x.id).name, bot: true}))).map((x) => Object.assign({id: x.id, name: x.name, face: x.face || "", me: x.id === u.id, opened: x.opened, show: parse(x.show, [])}, x.bot && tag ? {bot: true} : {}, parse(x.score, {})));
  b.sort((x, y) => (y.pts || 0) - (x.pts || 0) || ((y.sv || 0) + (y.ce || 0)) - ((x.sv || 0) + (x.ce || 0)) || (y.top || 0) - (x.top || 0));
  return json({board: b});
}

// GET /api/gacha/u/<id>: a friend's album (to pick what to ask for) and showcase
export async function album(ctx, id) {
  const env = ctx.env, u = await needUser(ctx);
  await reading(ctx, u.id);
  if (isBot(id) ? !botOf(await getCfg(env), id) : id !== u.id && !(await friends(env, u.id, id))) fail(403, "not_friends", "Only friends see each other's cards.");
  const cards = await cardsOf(env, id), g = await env.DB.prepare("SELECT show FROM gacha_users WHERE id = ?").bind(id).first();
  await readRows(ctx, u.id, cards.length + 2);
  return json({cards: cards.map((c) => [c.sid, c.n]), show: parse(g && g.show, [])});
}

const lines = (v) => {
  const m = new Map();
  for (const x of (Array.isArray(v) ? v : []).slice(0, TRADE_LINES)) { const no = Number(x && x[0]), k = int(x && x[1], 0, 1000, 0); if (entry(no) && k > 0) m.set(no, (m.get(no) || 0) + k); }
  return [...m];
};
const enough = (have, want) => want.every(([no, k]) => (have.get(no) || 0) >= k);
const tradeOut = (r, me) => ({id: r.id, from: r.a, to: r.b, mine: r.a === me, give: parse(r.give, []), want: parse(r.want, []), state: r.state, created: r.created, done: r.done, name: r.name});

// GET /api/gacha/trades: offers to you and from you (open, and closed in the last 30 days)
export async function trades(ctx) {
  const env = ctx.env, u = await needUser(ctx);
  await reading(ctx, u.id);
  const t = now();
  const r = (await env.DB.prepare(`SELECT g.*, (SELECT name FROM users WHERE id = CASE WHEN g.a = ?1 THEN g.b ELSE g.a END) AS name FROM gacha_trades g
     WHERE (g.a = ?1 OR g.b = ?1) AND (g.state = 'open' OR g.done > ?2) ORDER BY g.created DESC LIMIT 60`).bind(u.id, t - KEEP_CLOSED_DAYS * DAY).all()).results || [];
  await readRows(ctx, u.id, r.length + 1);
  const cfg = await getCfg(env), tag = await botTag(env, cfg, t), other = (x) => (x.a === u.id ? x.b : x.a);
  return json({trades: r.map((x) => Object.assign(tradeOut(x, u.id), isBot(other(x)) ? Object.assign({name: (cfg.bots.list.find((b) => b.id === other(x)) || {}).name || "someone"}, tag ? {bot: true} : {}) : {},
    x.state === "open" && x.created < t - TRADE_DAYS * DAY ? {state: "expired"} : {}))});
}

// POST /api/gacha/trades {to, give, want}: offer cards of yours for cards of theirs
export async function offer(ctx) {
  const env = ctx.env, u = await needUser(ctx), b = await body(ctx.request, 8000);
  await throttle(env, "gacha-offer:" + u.id, OFFERS_PER_HOUR, HOUR, 1, (m) => "That's a lot of offers for one hour. Try again in " + m + " minutes."); await reading(ctx, u.id);
  const cfg = await getCfg(env); if (!cfg.trades) fail(403, "no_trades", "Trading is off for now.");
  const to = clean(b.to, 16);
  // (0.72.0: or a bot, anyone's to trade with)
  if (isBot(to) ? !botOf(cfg, to) : !/^[a-z0-9]{16}$/.test(to) || to === u.id || !(await friends(env, u.id, to))) fail(403, "not_friends", "You can trade with friends only.");
  const give = lines(b.give), want = lines(b.want);
  if (!give.length && !want.length) fail(400, "empty", "Put a card on at least one side.");
  const t = now(), open = await env.DB.prepare("SELECT COUNT(*) AS n FROM gacha_trades WHERE a = ? AND state = 'open' AND created > ?").bind(u.id, t - TRADE_DAYS * DAY).first();
  if (Number(open.n) >= OPEN_TRADES) fail(409, "too_many", "You have " + OPEN_TRADES + " offers waiting. Cancel one, or wait for an answer.");
  if (!enough(await haveOf(env, u.id, payer(ctx, u)), give)) fail(409, "not_yours", "You don't have all of those cards.");
  if (!enough(await haveOf(env, to, payer(ctx, u)), want)) fail(409, "not_theirs", "They don't have all of those cards.");
  const gs = JSON.stringify(give), ws = JSON.stringify(want);
  await room(env, 64 + gs.length + ws.length);
  const id = randomId(16);
  await env.DB.prepare("INSERT INTO gacha_trades (id, a, b, give, want, state, created) VALUES (?, ?, ?, ?, ?, 'open', ?)").bind(id, u.id, to, gs, ws, t).run();
  // now and then, offers closed (or left) more than a month ago go
  if (Math.random() < 0.05) await env.DB.prepare("DELETE FROM gacha_trades WHERE (state <> 'open' AND done < ?1) OR (state = 'open' AND created < ?1)").bind(t - KEEP_CLOSED_DAYS * DAY).run();
  return json({id: id});
}

// a trade going through (a player accepting, or a bot's turn): every move needs both sides' new versions
async function tradeDo(env, cfg, r, t, pay) {
  const give = parse(r.give, []), want = parse(r.want, []);
  const ga = await mine(env, cfg, r.a), gb = await mine(env, cfg, r.b), ha = await haveOf(env, r.a, pay), hb = await haveOf(env, r.b, pay);
  if (!enough(ha, give)) fail(409, "not_theirs", "They don't have all of those cards any more.");
  if (!enough(hb, want)) fail(409, "not_yours", "You don't have all of those cards any more.");
  const newRows = give.filter(([no]) => !hb.has(no)).length + want.filter(([no]) => !ha.has(no)).length;
  await room(env, newRows * ROW + (ga.fresh ? 64 : 0) + (gb.fresh ? 64 : 0));
  const aAfter = plus(plus(ha, give, -1), want, 1), bAfter = plus(plus(hb, want, -1), give, 1);
  const sa = {score: scoreOf(cfg, aAfter), mis: misBump(ga, t, {trade: 1})}, sb = {score: scoreOf(cfg, bAfter), mis: misBump(gb, t, {trade: 1})};
  const LA = lock(env, ga, sa), LB = lock(env, gb, sb);
  // (every move needs both sides' new versions: if either changed in the meantime, nothing moves)
  const both = locked(r.a, LA.v) + " AND " + locked(r.b, LB.v);
  const st = [LA.st, LB.st, env.DB.prepare("UPDATE gacha_trades SET state = 'done', done = ?2 WHERE id = ?1 AND state = 'open' AND " + both).bind(r.id, t)];
  give.forEach(([no, k]) => st.push(lose(env, r.a, LA.v, no, k, locked(r.b, LB.v)), gain(env, r.b, LB.v, no, k, t, locked(r.a, LA.v))));
  want.forEach(([no, k]) => st.push(lose(env, r.b, LB.v, no, k, locked(r.a, LA.v)), gain(env, r.a, LA.v, no, k, t, locked(r.b, LB.v))));
  const res = await commit(env, st);
  if (!res[1].meta || res[1].meta.changes !== 1 || !res[2].meta || res[2].meta.changes !== 1) fail(409, "changed", "Something changed at the same moment. Try again.");
  return {gb: gb, sb: sb, bAfter: bAfter};
}
// POST /api/gacha/trades/<id>/<accept | decline | cancel>
export async function answer(ctx, id, act) {
  const env = ctx.env, u = await needUser(ctx);
  await throttle(env, "gacha:" + u.id, CHANGES_PER_HOUR, HOUR); await reading(ctx, u.id);
  const r = await env.DB.prepare("SELECT * FROM gacha_trades WHERE id = ?").bind(id).first();
  if (!r || (r.a !== u.id && r.b !== u.id)) fail(404, "no_trade", "That offer isn't there.");
  const t = now();
  if (r.state !== "open") fail(409, "closed", "That offer is already " + (r.state === "done" ? "done" : r.state) + ".");
  if (act === "cancel" || act === "decline") {
    if ((act === "cancel") !== (r.a === u.id)) fail(403, "not_yours", act === "cancel" ? "Only who made the offer can cancel it." : "Only who got the offer can decline it.");
    await env.DB.prepare("UPDATE gacha_trades SET state = ?, done = ? WHERE id = ? AND state = 'open'").bind(act === "cancel" ? "cancelled" : "declined", t, id).run();
    return json({ok: true});
  }
  if (r.b !== u.id) fail(403, "not_yours", "Only who got the offer can accept it.");
  if (r.created < t - TRADE_DAYS * DAY) fail(409, "expired", "That offer is more than " + TRADE_DAYS + " days old.");
  const cfg = await getCfg(env); if (!cfg.trades) fail(403, "no_trades", "Trading is off for now.");
  // (0.72.0: a bot is anyone's to trade with)
  if (!isBot(r.a) && !isBot(r.b) && !(await friends(env, r.a, r.b))) fail(403, "not_friends", "You aren't friends any more.");
  if ((isBot(r.a) && !botOf(cfg, r.a)) || (isBot(r.b) && !botOf(cfg, r.b))) fail(409, "gone", "They aren't trading any more.");
  const {gb, sb, bAfter} = await tradeDo(env, cfg, r, t, payer(ctx, u));
  return json({ok: true, me: stateOf(cfg, Object.assign({}, gb, sb), t, bAfter)});
}

/* ---------- the market (Noyr: "A simulated player market", "A shop with moving prices") ----------
   It sells `market.stock` cards at a time (a new stock every `market.hours`, the same for everyone; each card once a
   stock for each player) and buys spare cards (past a servant's NP levels, a Craft Essence's first; `market.cap` a
   day). A card's price: its crafting cost × how rare it is among players (1.25 when no one has it, 0.75 when everyone
   does) × its heat (buys less sells, halving every 2 days: 6% a step, 0.6 to 1.8) × a drift for the day (±`swing`%).
   Selling earns `market.sell`% of it, so buying and selling back always loses. The heat is a guide: two sales at the
   same moment can count once (it's written as read). */
const MK_HALF = 2 * DAY;
// a number from a string, 0 to 1, the same every time (the stock and the day's drift)
function seeded(str) { let h = 2166136261; for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); } h ^= h >>> 15; h = Math.imul(h, 2246822507); h ^= h >>> 13; return (h >>> 0) / 4294967296; }
const period = (cfg, t) => Math.floor(t / (cfg.market.hours * HOUR));
// this stock: one tier (any with cards) then one card in it, slot by slot
export function stockOf(cfg, t) {
  const per = period(cfg, t), by = new Map();
  for (const id of ALL_CARDS) { const tr = tierOf(cfg, id); if (tr === "x" || !craftCost(cfg, id)) continue; if (!by.has(tr)) by.set(tr, []); by.get(tr).push(id); }
  const tiers = [...by.keys()], out = [];
  for (let i = 0; out.length < cfg.market.stock && i < cfg.market.stock * 6 && tiers.length; i++) {
    const list = by.get(tiers[Math.floor(seeded("t" + per + ":" + i) * tiers.length)]), id = list[Math.floor(seeded("c" + per + ":" + i) * list.length)];
    if (!out.includes(id)) out.push(id);
  }
  return {per: per, ends: (per + 1) * cfg.market.hours * HOUR, ids: out};
}
const ALL_CARDS = POOL.map((p) => p[0]).concat(CE_POOL.map((p) => CE + p[0]));
// a card's market price from its row (heat, owners) and how many players there are
export function priceOf(cfg, id, row, players, t) {
  const base = craftCost(cfg, id); if (!base) return 0;
  const heat = row ? row.heat * Math.pow(0.5, Math.max(0, t - row.at) / MK_HALF) : 0;
  const share = row && row.owners >= 0 && players > 0 ? Math.min(1, row.owners / players) : 0.5;
  const drift = 1 + (seeded("d" + today(t) + ":" + id) * 2 - 1) * cfg.market.swing / 100;
  return Math.max(1, Math.round(base * (1.25 - 0.5 * share) * Math.min(1.8, Math.max(0.6, 1 + 0.06 * heat)) * drift));
}
// (and never as much as crafting it costs, whatever the owner sets: crafting to sell would pay)
export const sellOf = (cfg, price, id) => { const p = Math.max(1, Math.floor(price * cfg.market.sell / 100)), c = id ? craftCost(cfg, id) : 0; return c > 1 ? Math.min(p, c - 1) : p; };
// the market's rows for these cards; owners counted again for up to 40 that are older than 12 hours (or new)
async function mkRows(env, ids, t) {
  const rows = new Map();
  if (!ids.length) return rows;
  const r = (await env.DB.prepare("SELECT sid, heat, at, owners, owners_at FROM gacha_market WHERE sid IN (SELECT value FROM json_each(?))").bind(JSON.stringify(ids)).all()).results || [];
  for (const x of r) rows.set(x.sid, x);
  const stale = ids.filter((id) => { const x = rows.get(id); return !x || x.owners < 0 || t - x.owners_at > 12 * HOUR; }).slice(0, 40);
  if (stale.length) {
    const c = (await env.DB.prepare("SELECT sid, COUNT(*) AS k FROM gacha_cards WHERE n > 0 AND sid IN (SELECT value FROM json_each(?)) GROUP BY sid").bind(JSON.stringify(stale)).all()).results || [];
    const k = new Map(c.map((x) => [x.sid, x.k]));
    await env.DB.batch(stale.map((id) => env.DB.prepare("INSERT INTO gacha_market (sid, owners, owners_at) VALUES (?, ?, ?) ON CONFLICT(sid) DO UPDATE SET owners = excluded.owners, owners_at = excluded.owners_at").bind(id, k.get(id) || 0, t)));
    for (const id of stale) { const x = rows.get(id) || {sid: id, heat: 0, at: t}; x.owners = k.get(id) || 0; x.owners_at = t; rows.set(id, x); }
  }
  return rows;
}
// how many players there are (counted again every 12 hours, kept with the config)
async function playersOf(env, t) {
  const r = await env.DB.prepare("SELECT v, at FROM gacha_cfg WHERE k = 'players'").first();
  if (r && t - r.at < 12 * HOUR) return Number(r.v) || 1;
  const n = ((await env.DB.prepare("SELECT COUNT(*) AS n FROM gacha_users").first()) || {}).n || 1;
  await env.DB.prepare("INSERT INTO gacha_cfg (k, v, at) VALUES ('players', ?, ?) ON CONFLICT(k) DO UPDATE SET v = excluded.v, at = excluded.at").bind(String(n), t).run();
  return n;
}
// a player's market: {p: this stock, b: [bought from it], d: day, s: sold today}
function mktOf(g, cfg, t) {
  const m = parse(g.mkt, {}) || {}, per = period(cfg, t), day = today(t);
  return {p: per, b: m.p === per && Array.isArray(m.b) ? m.b : [], d: day, s: m.d === day ? m.s || 0 : 0};
}
// the heat after k buys (or -k sells): written as read, a guide
const heatStmt = (env, L, id, row, k, t) => env.DB.prepare("INSERT INTO gacha_market (sid, heat, at, buys, sells) VALUES (?, ?, ?, ?, ?) ON CONFLICT(sid) DO UPDATE SET heat = excluded.heat, at = excluded.at, buys = buys + excluded.buys, sells = sells + excluded.sells " +
  "WHERE EXISTS (SELECT 1 FROM gacha_users WHERE id = ? AND ver = ?)").bind(id, (row ? row.heat * Math.pow(0.5, Math.max(0, t - row.at) / MK_HALF) : 0) + k, t, Math.max(0, k), Math.max(0, -k), L.id, L.v);

// GET /api/gacha/market: this stock with prices, what you can sell and for how much, sells left today
export async function market(ctx) {
  const env = ctx.env, u = await needUser(ctx), cfg = await getCfg(env), t = now();
  if (!cfg.market.on) fail(409, "closed", "The market is closed.");
  await reading(ctx, u.id);
  const g = await mine(env, cfg, u.id), have = await haveOf(env, u.id), mk = mktOf(g, cfg, t), st = stockOf(cfg, t);
  const spare = [...have].filter(([id, n]) => n > keepOf(cfg, id) && tierOf(cfg, id) !== "x" && craftCost(cfg, id)).slice(0, 400);
  const rows = await mkRows(env, Array.from(new Set(st.ids.concat(spare.map((x) => x[0])))), t), players = await playersOf(env, t);
  await readRows(ctx, u.id, have.size + rows.size + 2);
  return json({per: st.per, ends: st.ends, left: Math.max(0, cfg.market.cap - mk.s),
    stock: st.ids.map((id) => [id, priceOf(cfg, id, rows.get(id), players, t), craftCost(cfg, id), mk.b.includes(id)]),
    sell: spare.map(([id, n]) => { const p = priceOf(cfg, id, rows.get(id), players, t); return [id, sellOf(cfg, p, id), sellOf(cfg, craftCost(cfg, id), id), n - keepOf(cfg, id)]; }).sort((a, b) => b[1] - a[1])});
}
// POST /api/gacha/market/buy {id, price}: a card from this stock, once a stock, at no more than the price you saw
export async function marketBuy(ctx) {
  const env = ctx.env, u = await needUser(ctx), b = await body(ctx.request, 2000);
  await throttle(env, "gacha:" + u.id, CHANGES_PER_HOUR, HOUR); await reading(ctx, u.id);
  const cfg = await getCfg(env), t = now(), id = Number(b.id);
  if (!cfg.market.on) fail(409, "closed", "The market is closed.");
  const st = stockOf(cfg, t); if (!st.ids.includes(id)) fail(409, "gone", "That's not in the market's stock any more.");
  const g = await mine(env, cfg, u.id), mk = mktOf(g, cfg, t);
  if (mk.b.includes(id)) fail(409, "bought", "You've bought that one from this stock already.");
  const rows = await mkRows(env, [id], t), price = priceOf(cfg, id, rows.get(id), await playersOf(env, t), t);
  if (b.price != null && price > Number(b.price)) fail(409, "price_moved", "The price moved to " + price + ". Have another look.");
  if (g.dust < price) fail(409, "short", "That's " + price + " " + cfg.dust.name + "; you have " + g.dust + ".");
  const have = await haveOf(env, u.id, payer(ctx, u)), had = (have.get(id) || 0) > 0, after = plus(have, [[id, 1]], 1);
  const sets = {dust: g.dust - price, score: scoreOf(cfg, after), mkt: JSON.stringify(Object.assign(mk, {b: mk.b.concat(id)}))}, L = lock(env, g, sets);
  await room(env, (had ? 0 : 48) + 48 + (g.fresh ? 64 : 0));
  await commit(env, [L.st, gain(env, u.id, L.v, id, 1, t), heatStmt(env, {id: u.id, v: L.v}, id, rows.get(id), 1, t)]);
  const n = after.get(id) || 0;
  return json({price: price, card: Object.assign({no: id, t: tierOf(cfg, id), isNew: !had}, !isCe(id) && had && n <= cfg.np ? {np: n} : {}), me: stateOf(cfg, Object.assign({}, g, sets), t, after)});
}
// POST /api/gacha/market/sell {cards: [[id, k]], prices: {id: price}}: spare cards, at no less than the price you saw
export async function marketSell(ctx) {
  const env = ctx.env, u = await needUser(ctx), b = await body(ctx.request, 20000);
  await throttle(env, "gacha:" + u.id, CHANGES_PER_HOUR, HOUR); await reading(ctx, u.id);
  const cfg = await getCfg(env), t = now();
  if (!cfg.market.on) fail(409, "closed", "The market is closed.");
  const g = await mine(env, cfg, u.id), have = await haveOf(env, u.id, payer(ctx, u)), mk = mktOf(g, cfg, t);
  let left = cfg.market.cap - mk.s; const go = new Map();
  for (const x of (Array.isArray(b.cards) ? b.cards : []).slice(0, 50)) {
    const id = Number(x && x[0]), k = Math.min(int(x && x[1], 0, 1000, 0), left, (have.get(id) || 0) - keepOf(cfg, id) - (go.get(id) || 0));
    if (k > 0 && tierOf(cfg, id) !== "x" && craftCost(cfg, id)) { go.set(id, (go.get(id) || 0) + k); left -= k; }
  }
  if (!go.size) fail(409, "nothing", left <= 0 ? "That's all the market buys from you today. More after 00:00 UTC." : "There's nothing there to sell: only spare copies (past a servant's NP levels, a Craft Essence's first).");
  const rows = await mkRows(env, [...go.keys()], t), players = await playersOf(env, t), seen = (b.prices && typeof b.prices === "object") ? b.prices : {};
  let dust = 0, k = 0;
  for (const [id, x] of go) {
    const p = sellOf(cfg, priceOf(cfg, id, rows.get(id), players, t), id);
    if (seen[id] != null && p < Number(seen[id])) fail(409, "price_moved", "The market's price moved to " + p + ". Have another look.");
    dust += p * x; k += x;
  }
  const after = plus(have, [...go], -1), sets = {dust: g.dust + dust, score: scoreOf(cfg, after), mkt: JSON.stringify(Object.assign(mk, {s: mk.s + k}))}, L = lock(env, g, sets);
  await commit(env, [L.st].concat([...go].map(([id, x]) => lose(env, u.id, L.v, id, x))).concat([...go].map(([id, x]) => heatStmt(env, {id: u.id, v: L.v}, id, rows.get(id), -x, t))));
  return json({dust: dust, sold: k, me: stateOf(cfg, Object.assign({}, g, sets), t, after)});
}

/* ---------- the shops (Noyr: "Card shops where players can buy/sell/trade cards"; "Everyone, with names") ----------
   A player puts a card up for Fragments or for a card; it leaves their album while it's up (held by the shop), and
   comes back if they take it back. Anyone signed in sees every shop with the seller's name. Buying is one batch: it
   claims the listing with a token first, and every other change happens only if that token is the one written, so two
   buyers can't both have it; the seller's version moves too, so a change of theirs at the same moment starts again.
   A sale for Fragments keeps `shop.fee`% back. Up to `shop.max` cards up a player. */
const SHOP_PAGE = 60;
// GET /api/gacha/shop[?ids=1,2,…]: open listings (newest first; for those cards), and yours (up and lately done)
export async function shop(ctx) {
  const env = ctx.env, u = await needUser(ctx), cfg = await getCfg(env), url = new URL(ctx.request.url);
  if (!cfg.shop.on) fail(409, "closed", "The shops are closed.");
  const ids = (url.searchParams.get("ids") || "").split(",").map(Number).filter((n) => entry(n)).slice(0, 300);
  await reading(ctx, u.id);
  const bots = botsOn(cfg), bj = JSON.stringify(bots.map((x) => x.id)), tag = bots.length && (await botTag(env, cfg, now()));
  const q = "SELECT s.id, s.sid, s.price, s.want, s.seller, s.created, u.name FROM gacha_shop s LEFT JOIN users u ON u.id = s.seller WHERE s.state = 'open' AND (u.id IS NOT NULL OR s.seller IN (SELECT value FROM json_each(?)))" + (ids.length ? " AND s.sid IN (SELECT value FROM json_each(?))" : "") + " ORDER BY s.created DESC LIMIT " + SHOP_PAGE;
  const list = ((await (ids.length ? env.DB.prepare(q).bind(bj, JSON.stringify(ids)) : env.DB.prepare(q).bind(bj)).all()).results || []).map((x) => (isBot(x.seller) ? Object.assign(x, {name: botOf(cfg, x.seller).name, bot: !!tag}) : x));
  const mineR = (await env.DB.prepare("SELECT id, sid, price, want, state, buyer_name, created, done FROM gacha_shop WHERE seller = ? AND (state = 'open' OR done > ?) ORDER BY created DESC LIMIT 40").bind(u.id, now() - 30 * DAY).all()).results || [];
  await readRows(ctx, u.id, list.length + mineR.length + 1);
  return json({list: list.map((x) => [x.id, x.sid, x.price, x.want, x.name, x.seller === u.id, x.created].concat(x.bot ? [1] : [])), mine: mineR.map((x) => [x.id, x.sid, x.price, x.want, x.state, x.buyer_name, x.state === "open" ? x.created : x.done])});
}
// POST /api/gacha/shop {sid, price, want}: put a card up (for Fragments, or for a card)
export async function shopPut(ctx) {
  const env = ctx.env, u = await needUser(ctx), b = await body(ctx.request, 2000);
  await throttle(env, "gacha:" + u.id, CHANGES_PER_HOUR, HOUR); await reading(ctx, u.id);
  const cfg = await getCfg(env), t = now(), id = Number(b.sid), want = Number(b.want) || 0, price = want ? 0 : int(b.price, 0, 1e9, 0);
  if (!cfg.shop.on) fail(409, "closed", "The shops are closed.");
  if (tierOf(cfg, id) === "x") fail(400, "bad_card", "That card isn't in the Packs.");
  if (want && (tierOf(cfg, want) === "x" || want === id)) fail(400, "bad_want", "Ask for a card in the Packs, and not the same one.");
  if (!want && price < 1) fail(400, "bad_price", "Give it a price of 1 " + cfg.dust.name + " or more.");
  const open = ((await env.DB.prepare("SELECT COUNT(*) AS n FROM gacha_shop WHERE seller = ? AND state = 'open'").bind(u.id).first()) || {}).n || 0;
  if (open >= cfg.shop.max) fail(409, "shop_full", "Your shop is full (" + cfg.shop.max + "). Take something back first.");
  const g = await mine(env, cfg, u.id), have = await haveOf(env, u.id, payer(ctx, u));
  if (!((have.get(id) || 0) > 0)) fail(409, "not_yours", "You don't have that card.");
  const after = plus(have, [[id, 1]], -1), sets = {score: scoreOf(cfg, after)}, L = lock(env, g, sets), lid = randomId(16);
  await room(env, 96);
  await commit(env, [L.st, lose(env, u.id, L.v, id, 1),
    env.DB.prepare("INSERT INTO gacha_shop (id, seller, sid, price, want, created) SELECT ?, ?, ?, ?, ?, ? WHERE EXISTS (SELECT 1 FROM gacha_users WHERE id = ? AND ver = ?)").bind(lid, u.id, id, price, want, t, u.id, L.v)]);
  return json({id: lid, me: stateOf(cfg, Object.assign({}, g, sets), t, after)});
}
// buying a listing (a player's, or a bot's turn): one batch, the listing claimed with a token first; the buyer's
// version moves, and the seller's too, so a change of theirs at the same moment starts again
async function shopBuy(env, cfg, who, g, have, l, t, pay) {
  const tok = randomId(12), T = "EXISTS (SELECT 1 FROM gacha_shop WHERE id = ? AND tok = ?)";
  if (l.want ? !((have.get(l.want) || 0) > 0) : g.dust < l.price) fail(409, "short", l.want ? "You need the card it's up for." : "That's " + l.price + " " + cfg.dust.name + "; you have " + g.dust + ".");
  const sHave = l.want ? await haveOf(env, l.seller, pay) : null;
  const lines = l.want ? [[l.sid, 1], [l.want, -1]] : [[l.sid, 1]];
  const after = plus(have, lines.map(([a, k]) => [a, k]), 1), had = (have.get(l.sid) || 0) > 0;
  const sets = {score: scoreOf(cfg, after)}, L = lock(env, g, sets), fee = l.want ? 0 : Math.floor(l.price * cfg.shop.fee / 100), sv = randomId(12);
  await room(env, 48 * 2 + (g.fresh ? 64 : 0));
  const st = [L.st,
    env.DB.prepare("UPDATE gacha_shop SET state = 'sold', buyer = ?, buyer_name = ?, tok = ?, done = ? WHERE id = ? AND state = 'open' AND EXISTS (SELECT 1 FROM gacha_users WHERE id = ? AND ver = ?)").bind(who.id, who.name || "", tok, t, l.id, who.id, L.v),
    env.DB.prepare("INSERT INTO gacha_cards (user_id, sid, n, first) SELECT ?, ?, 1, ? WHERE " + T + " ON CONFLICT(user_id, sid) DO UPDATE SET n = n + 1").bind(who.id, l.sid, t, l.id, tok),
    // (the seller's version moves, so a change of theirs at this moment starts again; Fragments or the card arrive)
    env.DB.prepare("UPDATE gacha_users SET dust = dust + ?, ver = ?" + (l.want ? ", score = ?" : "") + " WHERE id = ? AND " + T).bind(...[l.price - fee, sv].concat(l.want ? [scoreOf(cfg, plus(sHave, [[l.want, 1]], 1))] : []).concat([l.seller, l.id, tok]))];
  if (l.price) st.push(env.DB.prepare("UPDATE gacha_users SET dust = dust - ? WHERE id = ? AND " + T).bind(l.price, who.id, l.id, tok));
  if (l.want) {
    st.push(env.DB.prepare("UPDATE gacha_cards SET n = n - 1 WHERE user_id = ? AND sid = ? AND " + T).bind(who.id, l.want, l.id, tok));
    st.push(env.DB.prepare("INSERT INTO gacha_cards (user_id, sid, n, first) SELECT ?, ?, 1, ? WHERE " + T + " ON CONFLICT(user_id, sid) DO UPDATE SET n = n + 1").bind(l.seller, l.want, t, l.id, tok));
  }
  await commit(env, st);
  if (((await env.DB.prepare("SELECT tok FROM gacha_shop WHERE id = ?").bind(l.id).first()) || {}).tok !== tok) fail(409, "gone", "Someone else got it first.");
  return {after: after, sets: Object.assign(sets, {dust: g.dust - l.price}), had: had, ver: L.v};
}
// POST /api/gacha/shop/<id>/buy and /cancel
export async function shopAct(ctx, id, act) {
  const env = ctx.env, u = await needUser(ctx); await body(ctx.request, 100);
  await throttle(env, "gacha:" + u.id, CHANGES_PER_HOUR, HOUR); await reading(ctx, u.id);
  const cfg = await getCfg(env), t = now();
  const l = await env.DB.prepare("SELECT * FROM gacha_shop WHERE id = ?").bind(String(id)).first();
  if (!l || l.state !== "open") fail(409, "gone", "That's gone from the shop.");
  const g = await mine(env, cfg, u.id), have = await haveOf(env, u.id, payer(ctx, u)), tok = randomId(12);
  const T = "EXISTS (SELECT 1 FROM gacha_shop WHERE id = ? AND tok = ?)";
  if (act === "cancel") {
    if (l.seller !== u.id) fail(403, "not_yours", "That's someone else's.");
    const after = plus(have, [[l.sid, 1]], 1), sets = {score: scoreOf(cfg, after)}, L = lock(env, g, sets);
    await commit(env, [L.st,
      env.DB.prepare("UPDATE gacha_shop SET state = 'cancelled', tok = ?, done = ? WHERE id = ? AND state = 'open' AND EXISTS (SELECT 1 FROM gacha_users WHERE id = ? AND ver = ?)").bind(tok, t, l.id, u.id, L.v),
      env.DB.prepare("INSERT INTO gacha_cards (user_id, sid, n, first) SELECT ?, ?, 1, ? WHERE " + T + " ON CONFLICT(user_id, sid) DO UPDATE SET n = n + 1").bind(u.id, l.sid, t, l.id, tok)]);
    if (((await env.DB.prepare("SELECT tok FROM gacha_shop WHERE id = ?").bind(l.id).first()) || {}).tok !== tok) fail(409, "gone", "That's gone from the shop.");
    return json({ok: true, me: stateOf(cfg, Object.assign({}, g, sets), t, after)});
  }
  if (l.seller === u.id) fail(409, "yours", "That's in your own shop.");
  if (isBot(l.seller) && !botOf(cfg, l.seller)) fail(409, "gone", "That's gone from the shop.");
  const me = await env.DB.prepare("SELECT name FROM users WHERE id = ?").bind(u.id).first();
  const {after, sets, had} = await shopBuy(env, cfg, {id: u.id, name: (me && me.name) || ""}, g, have, l, t, payer(ctx, u));
  const n = after.get(l.sid) || 0;
  return json({card: Object.assign({no: l.sid, t: tierOf(cfg, l.sid), isNew: !had}, !isCe(l.sid) && had && n <= cfg.np ? {np: n} : {}), paid: l.price, me: stateOf(cfg, Object.assign({}, g, sets), t, after)});
}

/* ---------- bots (0.72.0) ----------
   Noyr (7 Dec 2026): "i got only one player playnig F/GI packs, how do I make or how do we make bot accounts, automated
   bot accounts so we can trade, interact with their shop and etc." His answers: built into the server; they run shops,
   buy from yours, answer and send trades, and show up as players (the board, the feed, showcases); a few with
   personalities; no bot tag "for now, add when we hit 100 players" (tag "auto": on from BOT_TAG_AT real players; the
   owner can set it on or off).
   A bot is a row in gacha_users (id bot01–bot99) with an album, Fragments and listings like anyone's, and no account:
   nobody can sign in as one. Its name, style and taste are in the config. Bots take turns: when someone opens the
   Packs and the last turn is `pace` minutes old, the next bot plays (one request claims the turn; the work runs after
   the answer, with waitUntil). A turn: its packs (the timer and today's packs, like a player's; a spender gets one
   more) opened in one go; spare copies broken, a couple kept to sell and one each of its best three to trade; its showcase and score; a listing or two; at
   most one buy from someone's shop (the better the deal, the likelier); now and then an offer of its own to a player
   who plays; and offers waiting for any bot answered by that bot. A bot values a card at its crafting cost with the
   day's drift (botValue), a card of its taste a quarter more; its style sets how much it pays, asks and needs from a
   trade (BOT_STYLE). Bots' writes skip the players' limits (the server's own, a few statements a turn); their rows
   count in the site's ceiling like anyone's. GACHA_BOTS=off (the hosted tests' default) keeps them out. */
const BOT_STYLE = {
  collector: {buy: 0.95, like: 1.3, ask: [1.0, 1.15], accept: 0.9},
  haggler: {buy: 0.8, like: 0.95, ask: [1.15, 1.35], accept: 1.15},
  spender: {buy: 1.15, like: 1.35, ask: [0.85, 1.0], accept: 0.85},
  flipper: {buy: 0.85, like: 1.0, ask: [1.1, 1.3], accept: 1.05},
  generous: {buy: 1.0, like: 1.2, ask: [0.8, 0.95], accept: 0.75}
};
export const botsOn = (cfg) => (cfg.bots && cfg.bots.on ? cfg.bots.list.filter((b) => b.on) : []);
export const botOf = (cfg, id) => (isBot(id) && botsOn(cfg).find((b) => b.id === id)) || null;
// what players get: who the bots are (a name, nothing about how they play)
export const botsPub = (cfg) => ({list: botsOn(cfg).map((b) => ({id: b.id, name: b.name}))});
// real players (bots' ids are 5 long), counted every 10 minutes in this isolate
let realN = {n: 0, at: 0};
export async function realPlayers(env, t) {
  if (t - realN.at < 10 * 60000) return realN.n;
  const r = await env.DB.prepare("SELECT COUNT(*) AS n FROM gacha_users WHERE LENGTH(id) = 16").first();
  realN = {n: Number(r && r.n) || 0, at: t};
  return realN.n;
}
// whether players see that a bot is one
export async function botTag(env, cfg, t) { const m = cfg.bots.tag; return m === "on" || (m === "auto" && (await realPlayers(env, t)) >= BOT_TAG_AT); }
// what a bot thinks a card is worth: its crafting cost (none: by its tier's place) with the day's drift
export function botValue(cfg, id, t) {
  const c = craftCost(cfg, id), ix = cfg.tiers.findIndex((x) => x.id === tierOf(cfg, id));
  const base = c || 20 * Math.pow(2 + Math.max(0, ix), 2);
  return Math.max(1, Math.round(base * (1 + (seeded("d" + today(t) + ":" + id) * 2 - 1) * cfg.market.swing / 100)));
}
export const botLikes = (bot, id) => !!bot.taste && (bot.taste === "ce" ? isCe(id) : !isCe(id) && CLASSES[(SV_BY.get(baseOf(id)) || [])[2]] === bot.taste);
export const botWorth = (cfg, bot, lines, t) => lines.reduce((a, [id, k]) => a + botValue(cfg, id, t) * (botLikes(bot, id) ? 1.25 : 1) * k, 0);
// an offer to a bot (give: what comes to it; want: what it gives): yes when it gets enough back for its style; a gift
// is always welcome; its last copy of a card it likes goes only for half again as much
export function botAccepts(cfg, bot, give, want, have, t) {
  if (!enough(have, want) || !give.every(([id]) => tierOf(cfg, id) !== "x")) return false;
  const inV = botWorth(cfg, bot, give, t), outV = botWorth(cfg, bot, want, t);
  if (!outV) return inV > 0;
  const last = want.some(([id, k]) => botLikes(bot, id) && (have.get(id) || 0) <= k);
  return inV >= outV * (BOT_STYLE[bot.style] || BOT_STYLE.collector).accept * (last ? 1.5 : 1);
}
// a listing to a bot: above 1, how good a deal (what it's worth to the bot over what it costs); 0, no
export function botBuyScore(cfg, bot, l, have, dust, t) {
  if (tierOf(cfg, l.sid) === "x") return 0;
  const S = BOT_STYLE[bot.style] || BOT_STYLE.collector, v = botValue(cfg, l.sid, t) * (botLikes(bot, l.sid) ? S.like : S.buy);
  if (l.want) { if ((have.get(l.want) || 0) - keepOf(cfg, l.want) < 1 || botLikes(bot, l.want)) return 0; const w = botValue(cfg, l.want, t); return v >= w ? v / w : 0; }
  return l.price > 0 && l.price <= dust && l.price <= v ? v / l.price : 0;
}
// the cards of a taste (every card, without one)
const tasteIds = new Map();
const tasteOf = (taste) => { if (!tasteIds.has(taste)) tasteIds.set(taste, !taste ? ALL_CARDS : taste === "ce" ? CE_POOL.map((p) => CE + p[0]) : POOL.filter((p) => CLASSES[p[2]] === taste).map((p) => p[0])); return tasteIds.get(taste); };
// a card a bot would take in a swap: one of its taste (any, without one) it lacks, worth 0.6–1.4 of v (up to 80 tries)
function botWantFor(cfg, bot, v, have, t) {
  const ids = tasteOf(bot.taste);
  for (let i = 0; i < 80 && ids.length; i++) {
    const id = ids[Math.floor(rnd() * ids.length)];
    if (have.get(id) > 0 || tierOf(cfg, id) === "x" || !craftCost(cfg, id)) continue;
    const w = botValue(cfg, id, t); if (w >= v * 0.6 && w <= v * 1.4) return id;
  }
  return 0;
}
const userName = async (env, id) => ((await env.DB.prepare("SELECT name FROM users WHERE id = ?").bind(id).first()) || {}).name || "someone";
const cardName = (id) => { const p = entry(id), b = baseOf(id); return p ? ["", "Super ", "Ultra "][supOf(id)] + (isCe(id) ? "CE " + (b - CE) : "No. " + b) : String(id); };
// one bot's turn; what it did, for the owner
export async function botTurn(env, cfg, bot, t) {
  const S = BOT_STYLE[bot.style] || BOT_STYLE.collector, log = [], vm = new Map(), V = (id) => { if (!vm.has(id)) vm.set(id, botValue(cfg, id, t)); return vm.get(id); };
  let g = await mine(env, cfg, bot.id), have = await haveOf(env, bot.id);
  if (g.fresh) g = Object.assign({}, g, {dust: BOT_DUST});
  // its packs: the timer, today's (and a spender's one more), opened in one go: a pack type of its taste if there is one
  const s = settle(cfg, g, t); let packs = s.packs; const sets = {tick: s.tick};
  if (cfg.daily > 0 && g.daily < today(t)) { packs += cfg.daily; sets.daily = today(t); }
  if (bot.style === "spender") packs += 1;
  const can = cfg.packs.filter((p) => p.on && !windowOf(p, t) && p.cost <= packs), ce = bot.taste === "ce";
  const pk = can.find((p) => (ce ? p.ce >= 100 : bot.taste && p.classes.includes(bot.taste))) || can.find((p) => (p.ce >= 100) === ce) || can[0];
  const n = pk ? Math.min(MAX_AT_ONCE, Math.floor(packs / pk.cost)) : 0, gained = new Map(), st = [];
  let news = [];
  sets.packs = packs;
  if (n > 0) {
    const d = drawPacks(cfg, pk, n, g.dry || 0), top = cfg.tiers[cfg.tiers.length - 1].id;
    d.cards.forEach((c) => gained.set(c.no, (gained.get(c.no) || 0) + 1));
    Object.assign(sets, {packs: packs - n * pk.cost, opened: g.opened + n, dry: d.dry});
    news = newsOf(cfg, d.cards, top);
    log.push("opened " + n + " × " + pk.name);
  }
  const newRows = [...gained.keys()].filter((id) => !(have.get(id) > 0)).length;
  have = plus(have, [...gained], 1);
  // spare copies: the best couple kept to sell (a flipper sells any card it doesn't love), the rest broken
  const open = cfg.shop.on ? Number(((await env.DB.prepare("SELECT COUNT(*) AS n FROM gacha_shop WHERE seller = ? AND state = 'open'").bind(bot.id).first()) || {}).n) || 0 : 0;
  const slots = cfg.shop.on ? Math.max(0, Math.min(2, Math.min(cfg.shop.max, 4) - open)) : 0;
  const spares = [...have].map(([id, k]) => [id, k - keepOf(cfg, id)]).filter(([id, k]) => k > 0 && tierOf(cfg, id) !== "x").sort((a, b) => V(b[0]) - V(a[0]));
  // (one spare each of its three best kept back to trade with: only what's past that goes up or breaks)
  const stock = spares.filter(([id]) => !botLikes(bot, id)).slice(0, 3).map((x) => x[0]);
  const toList = spares.filter(([id, k]) => !botLikes(bot, id) && craftCost(cfg, id) && k - (stock.includes(id) ? 1 : 0) >= 1).slice(0, slots).map((x) => x[0]);
  if (bot.style === "flipper" && toList.length < slots) for (const [id, k] of [...have].filter(([id, k]) => k > 0 && !botLikes(bot, id) && !toList.includes(id) && tierOf(cfg, id) !== "x" && craftCost(cfg, id)).sort((a, b) => V(b[0]) - V(a[0]))) { if (toList.length >= slots) break; toList.push(id); }
  // (200 kinds at most a turn: the rest next time, so a batch stays small)
  const brk = spares.filter(([id]) => !botLikes(bot, id)).map(([id, k]) => [id, k - (toList.includes(id) ? 1 : 0) - (stock.includes(id) ? 1 : 0)]).filter(([, k]) => k > 0).slice(0, 200);
  const got = brk.reduce((a, [id, k]) => a + breakValue(cfg, id) * k, 0);
  if (brk.length) log.push("broke " + brk.reduce((a, x) => a + x[1], 0) + " spare cards for " + got + " " + cfg.dust.name);
  // (have is this turn's own copy, from plus above: changed in place)
  for (const [id, k] of brk) have.set(id, have.get(id) - k);
  for (const id of toList) have.set(id, have.get(id) - 1);
  // its showcase: its three best
  const show = [...have].filter(([, k]) => k > 0).map(([id, k]) => [id, cardScore(cfg, id, k)]).sort((a, b) => b[1] - a[1]).slice(0, SHOWCASE).map((x) => x[0]);
  Object.assign(sets, {dust: g.dust + got, score: scoreOf(cfg, have), show: JSON.stringify(show)});
  const L = lock(env, g, sets);
  st.push(L.st);
  gained.forEach((k, no) => st.push(gain(env, bot.id, L.v, no, k, t)));
  brk.forEach(([no, k]) => st.push(lose(env, bot.id, L.v, no, k)));
  for (const id of toList) {
    const v = V(id), want = rnd() < 0.25 ? botWantFor(cfg, bot, v, have, t) : 0;
    const price = want ? 0 : Math.max(1, Math.round(v * (S.ask[0] + rnd() * (S.ask[1] - S.ask[0]))));
    st.push(lose(env, bot.id, L.v, id, 1), env.DB.prepare("INSERT INTO gacha_shop (id, seller, sid, price, want, created) SELECT ?, ?, ?, ?, ?, ? WHERE " + locked(bot.id, L.v)).bind(randomId(16), bot.id, id, price, want, t));
    log.push("put " + cardName(id) + " up for " + (want ? cardName(want) : price + " " + cfg.dust.name));
  }
  // the feed hears about a top-tier servant (each once a day)
  if (news.length) {
    const told = new Set(((await env.DB.prepare("SELECT data FROM activity WHERE user_id = ? AND kind = 'pulled' AND at > ? LIMIT 50").bind(bot.id, t - DAY).all()).results || []).map((r) => (parse(r.data, {}) || {}).sid));
    news = news.filter((no) => !told.has(no));
    news.forEach((no) => st.push(env.DB.prepare("INSERT INTO activity (user_id, at, kind, data) SELECT ?1, ?2, 'pulled', ?3 WHERE " + locked(bot.id, L.v)).bind(bot.id, t, JSON.stringify(newsData(cfg, no)))));
    if (news.length) st.push(env.DB.prepare("DELETE FROM activity WHERE user_id = ?1 AND id NOT IN (SELECT id FROM activity WHERE user_id = ?1 ORDER BY at DESC, id DESC LIMIT ?2)").bind(bot.id, ACT_KEEP));
  }
  await room(env, newRows * ROW + toList.length * 96 + news.length * 100 + (g.fresh ? 64 : 0));
  await commit(env, st);
  g = Object.assign({}, g, sets, {ver: L.v, fresh: false});
  // one buy from someone's shop: players' listings (another bot's, now and then)
  if (cfg.shop.on) {
    const ls = (await env.DB.prepare("SELECT * FROM gacha_shop WHERE state = 'open' AND seller <> ? ORDER BY created DESC LIMIT 40").bind(bot.id).all()).results || [];
    let best = null, bs = 0;
    for (const x of ls) { if (isBot(x.seller) && (!botOf(cfg, x.seller) || rnd() > 0.15)) continue; const sc = botBuyScore(cfg, bot, x, have, g.dust, t); if (sc > bs) { bs = sc; best = x; } }
    if (best && rnd() < Math.min(0.95, 0.3 + (bs - 1) * 2)) {
      try {
        const r = await shopBuy(env, cfg, {id: bot.id, name: bot.name}, g, have, best, t, null);
        have = r.after; g = Object.assign({}, g, r.sets, {ver: r.ver});
        log.push("bought " + cardName(best.sid) + " from " + (isBot(best.seller) ? (botOf(cfg, best.seller) || {}).name : await userName(env, best.seller)) + "'s shop for " + (best.want ? cardName(best.want) : best.price + " " + cfg.dust.name));
      } catch (e) { if (!(e instanceof HttpError)) throw e; }
    }
  }
  // now and then, an offer of its own to someone who plays: a card of theirs it likes and lacks, for spares worth about as much
  if (cfg.trades && rnd() < 0.25) {
    const p = await env.DB.prepare("SELECT id FROM gacha_users WHERE LENGTH(id) = 16 AND opened > 0 ORDER BY RANDOM() LIMIT 1").first();
    if (p && !(await env.DB.prepare("SELECT 1 AS x FROM gacha_trades WHERE a = ? AND b = ? AND state = 'open' AND created > ? LIMIT 1").bind(bot.id, p.id, t - TRADE_DAYS * DAY).first())) {
      const theirs = await cardsOf(env, p.id), cand = [];
      for (let i = 0; i < 200 && theirs.length; i++) { const c = theirs[Math.floor(rnd() * theirs.length)]; if (c.n > 0 && !(have.get(c.sid) > 0) && tierOf(cfg, c.sid) !== "x" && craftCost(cfg, c.sid) && (!bot.taste || botLikes(bot, c.sid))) { cand.push(c.sid); if (cand.length >= 8) break; } }
      if (cand.length) {
        // (its spares, each worth no more than 1.3 times the card it wants; together 0.9–1.3 times it)
        const target = cand[Math.floor(rnd() * cand.length)], need = V(target) * (0.95 + rnd() * 0.25), give = []; let sum = 0;
        for (const [id, k] of [...have].map(([id, k]) => [id, k - keepOf(cfg, id)]).filter(([id, k]) => k > 0 && !botLikes(bot, id) && tierOf(cfg, id) !== "x" && V(id) <= need * 1.3).sort((a, b) => V(b[0]) - V(a[0]))) {
          if (sum >= need || give.length >= TRADE_LINES) break;
          const v = V(id), take = Math.max(1, Math.min(k, Math.ceil((need - sum) / v), Math.floor((need * 1.3 - sum) / v)));
          if (sum + v * take > need * 1.3) continue;
          give.push([id, take]); sum += v * take;
        }
        if (give.length && sum >= need * 0.9 && sum <= need * 1.3) {
          await room(env, 160);
          await env.DB.prepare("INSERT INTO gacha_trades (id, a, b, give, want, state, created) VALUES (?, ?, ?, ?, ?, 'open', ?)").bind(randomId(16), bot.id, p.id, JSON.stringify(give), JSON.stringify([[target, 1]]), t).run();
          log.push("offered " + give.map(([id, k]) => (k > 1 ? k + " × " : "") + cardName(id)).join(", ") + " to " + (await userName(env, p.id)) + " for " + cardName(target));
        }
      }
    }
  }
  // offers waiting for bots (any bot's, oldest first), answered by the bot they're for
  if (cfg.trades) {
    const ids = botsOn(cfg).map((b) => b.id);
    const offs = (await env.DB.prepare("SELECT * FROM gacha_trades WHERE state = 'open' AND created > ? AND b IN (SELECT value FROM json_each(?)) ORDER BY created LIMIT 3").bind(t - TRADE_DAYS * DAY, JSON.stringify(ids)).all()).results || [];
    for (const r of offs) {
      const b = botOf(cfg, r.b), bh = r.b === bot.id ? have : await haveOf(env, r.b), who = await userName(env, r.a);
      if (b && botAccepts(cfg, b, parse(r.give, []), parse(r.want, []), bh, t)) {
        try { const x = await tradeDo(env, cfg, r, t, null); if (r.b === bot.id) { have = x.bAfter; g = await mine(env, cfg, bot.id); } log.push(b.name + " accepted " + who + "'s offer"); continue; }
        catch (e) { if (!(e instanceof HttpError)) throw e; }
      }
      await env.DB.prepare("UPDATE gacha_trades SET state = 'declined', done = ? WHERE id = ? AND state = 'open'").bind(t, r.id).run();
      log.push((b ? b.name : r.b) + " declined " + who + "'s offer");
    }
  }
  return log;
}
// when the next bot's turn is due (pace minutes since the last), one request claims it and the bot plays after the answer
let botSeen = 0;
export async function botsMaybe(ctx, cfg) {
  const on = botsOn(cfg), t = now(), pace = cfg.bots.pace * 60000;
  if (!on.length || t - botSeen < pace) return;
  const env = ctx.env, r = await env.DB.prepare("SELECT v, at FROM gacha_cfg WHERE k = 'bots'").first();
  if (r && t - r.at < pace) { botSeen = r.at; return; }
  const i = r ? Number(r.v) || 0 : 0;
  const won = r ? await env.DB.prepare("UPDATE gacha_cfg SET v = ?, at = ? WHERE k = 'bots' AND at = ?").bind(String(i + 1), t, r.at).run()
    : await env.DB.prepare("INSERT INTO gacha_cfg (k, v, at) VALUES ('bots', '1', ?) ON CONFLICT(k) DO NOTHING").bind(t).run();
  botSeen = t;
  if (!won.meta || won.meta.changes !== 1) return;
  const job = botTurn(env, cfg, on[i % on.length], t).catch((e) => console.error("bot turn:", e && (e.message || e)));
  if (ctx.waitUntil) ctx.waitUntil(job); else await job;
}
// POST /api/gacha/bots/turn {id?}: the owner lets a bot play now (that one, or the next), and sees what it did
export async function botsTurn(ctx) {
  const env = ctx.env, u = await needUser(ctx), b = await body(ctx.request, 200);
  if (!isOwner(env, u)) fail(403, "not_owner", "Only the site's owner runs the bots.");
  await throttle(env, "gacha-bots:" + u.id, BOT_TURNS, HOUR, 1, (m) => "That's a lot of bot turns for one hour. Try again in " + m + " minutes.");
  const cfg = await getCfg(env), on = botsOn(cfg);
  if (!on.length) fail(409, "no_bots", cfg.bots.on ? "Every bot is switched off." : "Bots are switched off.");
  const r = await env.DB.prepare("SELECT v FROM gacha_cfg WHERE k = 'bots'").first(), i = r ? Number(r.v) || 0 : 0;
  const bot = (b.id && on.find((x) => x.id === b.id)) || on[i % on.length];
  return json({bot: bot.name, log: await botTurn(env, cfg, bot, now())});
}

/* ---------- the owner ---------- */
// PUT /api/gacha/cfg: the owner's settings (cfgClean); a gift with a new id is for everyone once
export async function saveCfg(ctx) {
  const env = ctx.env, u = await needUser(ctx);
  if (!isOwner(env, u)) fail(403, "not_owner", "Only the site's owner changes the Packs.");
  await throttle(env, "gacha-cfg:" + u.id, CFG_SAVES, HOUR, 1, (m) => "That's a lot of saves for one hour. Try again in " + m + " minutes.");
  const b = await body(ctx.request, 300000), c = cfgClean(b.cfg), v = JSON.stringify(c), t = now();
  await room(env, v.length);
  // (0.73.0: base, when the page sends it, is when the config it started from was saved; one saved since is kept, and
  // the page is told to reload, instead of being overwritten by an older copy. The write checks it too.)
  const base = b.base == null ? null : Number(b.base) || 0;
  const r = await env.DB.prepare("INSERT INTO gacha_cfg (k, v, at) VALUES ('cfg', ?1, ?2) ON CONFLICT (k) DO UPDATE SET v = excluded.v, at = excluded.at" + (base == null ? "" : " WHERE gacha_cfg.at = ?3")).bind(...[v, t].concat(base == null ? [] : [base])).run();
  if (base != null && !(r && r.meta && r.meta.changes)) fail(409, "cfg_changed", "The Packs' settings were saved from somewhere else since this page loaded them, so this didn't save. Reload the page to get them, then make your change again.");
  cache = {cfg: c, at: now()};
  return json({cfg: publicCfg(c), cfgAt: t});
}
// every player at once (?1 now, ?2 the timer's ms a pack, ?3 its cap, ?4 the new version): the timer first, as settle()
// does (it stops at the cap; packs past it stay), then the packs opened on top. tests/test_71 runs it against settle().
const PER = "MAX(0, CAST((?1 - tick) / ?2 AS INTEGER))";
export const RESET_USERS = `UPDATE gacha_users SET packs = (CASE WHEN packs >= ?3 THEN packs ELSE MIN(?3, packs + ${PER}) END) + opened,
  tick = CASE WHEN packs >= ?3 OR packs + ${PER} >= ?3 THEN ?1 ELSE tick + ${PER} * ?2 END,
  opened = 0, dry = 0, dust = 0, score = '{}', show = '[]', mkt = '{}', ver = ?4`;
// POST /api/gacha/reset {confirm: "RESET"}: the owner starts every album over (after changing the rates, say). Every
// card goes (albums, open shop listings and trades, the market's memory of them), and so do Fragments, scores,
// showcases and pity; each player gets back the packs they opened, on top of what their timer has brought by now.
// Rewards and missions already taken stay taken: the packs they gave were opened, so they come back with the rest.
// A second press gives nothing more, since `opened` starts again at 0. Every player's version moves, so a pull already
// under way fails its lock and is tried again. It's one batch: all of it happens, or none.
export async function resetAlbums(ctx) {
  const env = ctx.env, u = await needUser(ctx);
  if (!isOwner(env, u)) fail(403, "not_owner", "Only the site's owner resets the albums.");
  // (RESET first: a typo doesn't use up a reset)
  const b = await body(ctx.request, 200);
  if (b.confirm !== "RESET") fail(400, "confirm", "Type RESET to confirm.");
  await throttle(env, "gacha-reset:" + u.id, RESETS, HOUR, 1, (m) => "That's a lot of resets for one hour. Try again in " + m + " minutes.");
  const cfg = await getCfg(env), t = now(), per = Math.max(1, Math.round(cfg.timer.hours * HOUR)), cap = cfg.timer.cap;
  const p = await env.DB.prepare("SELECT COUNT(*) AS players, COALESCE(SUM(opened), 0) AS opened FROM gacha_users").first();
  const c = await env.DB.prepare("SELECT COUNT(*) AS rows, COALESCE(SUM(n), 0) AS cards FROM gacha_cards").first();
  // D1's free plan writes 100,000 rows a day, and a card row counts twice (its index): one reset stays under half of that
  if (Number(c.rows) * 2 + Number(p.players) > RESET_ROWS) fail(507, "too_big", "The albums hold " + Number(c.rows) + " different cards between them: resetting them all at once would use most of the database's writes for today. It needs doing in steps.");
  await env.DB.batch([
    env.DB.prepare(RESET_USERS).bind(t, per, cap, randomId(12)),
    env.DB.prepare("DELETE FROM gacha_cards"),
    env.DB.prepare("DELETE FROM gacha_shop WHERE state = 'open'"),
    env.DB.prepare("UPDATE gacha_trades SET state = 'cancelled', done = ? WHERE state = 'open'").bind(t),
    env.DB.prepare("DELETE FROM gacha_market")
  ]);
  return json({players: Number(p.players), cards: Number(c.cards), packs: Number(p.opened)});
}
// GET /api/gacha/stats: for the owner, how the Packs are going
export async function stats(ctx) {
  const env = ctx.env, u = await needUser(ctx);
  if (!isOwner(env, u)) fail(403, "not_owner", "Only the site's owner sees this.");
  const p = await env.DB.prepare("SELECT SUM(LENGTH(id) = 16) AS players, COALESCE(SUM(opened), 0) AS opened FROM gacha_users").first();
  const cfg = await getCfg(env), bl = cfg.bots.list.map((x) => x.id);
  const br = bl.length ? (await env.DB.prepare("SELECT g.id, g.opened, g.dust, g.score, (SELECT COUNT(*) FROM gacha_shop s WHERE s.seller = g.id AND s.state = 'open') AS up FROM gacha_users g WHERE g.id IN (SELECT value FROM json_each(?))").bind(JSON.stringify(bl)).all()).results || [] : [];
  const turn = await env.DB.prepare("SELECT at FROM gacha_cfg WHERE k = 'bots'").first();
  const c = await env.DB.prepare("SELECT COUNT(*) AS rows, COALESCE(SUM(n), 0) AS cards FROM gacha_cards").first();
  const tr = await env.DB.prepare("SELECT COUNT(*) AS n, SUM(state = 'done') AS done FROM gacha_trades").first();
  const sh = await env.DB.prepare("SELECT SUM(state = 'open') AS open, SUM(state = 'sold') AS sold FROM gacha_shop").first();
  const mk = await env.DB.prepare("SELECT COALESCE(SUM(buys), 0) AS buys, COALESCE(SUM(sells), 0) AS sells FROM gacha_market").first();
  return json({players: Number(p.players) || 0, bots: br.map((x) => ({id: x.id, opened: x.opened, dust: x.dust, up: Number(x.up) || 0, pts: (parse(x.score, {}) || {}).pts || 0})), botTurn: turn ? turn.at : 0, botTag: await botTag(env, cfg, now()), opened: Number(p.opened), cards: Number(c.cards), kinds: Number(c.rows), trades: Number(tr.n) || 0, tradesDone: Number(tr.done) || 0,
    shopOpen: Number(sh.open) || 0, shopSold: Number(sh.sold) || 0, marketBuys: Number(mk.buys) || 0, marketSells: Number(mk.sells) || 0});
}
