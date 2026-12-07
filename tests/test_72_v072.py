import os
# 0.72.0: bots for the Packs. Noyr (7 Dec 2026): "i got only one player playnig F/GI packs, how do I make or how do we
# make bot accounts, automated bot accounts so we can trade, interact with their shop and etc." His answers: built into
# the server; they run shops, buy from yours, answer and send trades, show up as players; a few with personalities; no
# bot tag "for now, add when we hit 100 players".
# Here, without a server (Node, server/gacha.js's pure parts): the config (six bots by default, what's allowed, at
# most 12), what a bot thinks a card is worth, which offers it takes, which listings it buys, and the wiring the
# hosted test can't see (the route's limit and owner check, GACHA_BOTS=off for the other hosted tests, players not
# seeing how bots play). The rest is tests/api/test_hosted_bots.py.
import sys, json, re, shutil, subprocess, tempfile
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
fails = []
def check(label, ok):
    print(("PASS " if ok else "FAIL ") + label)
    if not ok: fails.append(label)

JS = r"""
import * as g from "./gacha.js";
const T = 1796600000000, D = JSON.parse(JSON.stringify(g.DEFAULT_CFG));
const out = {};
const cfg = g.cfgClean(D);
out.defaults = cfg.bots;
const noBots = JSON.parse(JSON.stringify(D)); delete noBots.bots; out.missing = g.cfgClean(noBots).bots.list.length;
const messy = JSON.parse(JSON.stringify(D));
messy.bots = {on: false, pace: 3, tag: "maybe", list: [{id: "bot01", name: "  <b>Hi</b>  ", style: "sneaky", taste: "Wizard"}, {id: "bot01", name: "Twin"}, {id: "x1", name: "Bad id"},
  {id: "abcdefghabcdefgh", name: "A real id"}].concat(Array.from({length: 20}, (_, i) => ({id: "bot" + String(i + 10).padStart(2, "0"), name: "", style: "flipper", taste: "ce", on: false})))};
out.messy = g.cfgClean(messy).bots;
// values and decisions (swing 0: no daily drift, so the numbers are exact)
const c0 = g.cfgClean(Object.assign(JSON.parse(JSON.stringify(D)), {market: Object.assign({}, D.market, {swing: 0})}));
const bot = (style, taste) => ({id: "bot01", name: "B", style: style, taste: taste || "", on: true});
const altria = 2, mash = 1, ce48 = g.CE + 48;
out.val = {altria: g.botValue(c0, altria, T), mash: g.botValue(c0, mash, T), ce48: g.botValue(c0, ce48, T)};
out.likes = [g.botLikes(bot("collector", "Saber"), altria), g.botLikes(bot("collector", "Saber"), mash), g.botLikes(bot("collector", "ce"), ce48), g.botLikes(bot("collector", "ce"), altria), g.botLikes(bot("collector", ""), altria)];
const have = new Map([[altria, 2], [mash, 3], [ce48, 1]]);
const A = (style, taste, give, want, h) => g.botAccepts(c0, bot(style, taste), give, want, h || have, T);
out.acc = {
  gift: A("haggler", "", [[mash, 1]], []),
  nothing: A("generous", "", [], [[mash, 1]]),
  fairGenerous: A("generous", "", [[altria, 1]], [[altria, 1]]),
  fairHaggler: A("haggler", "", [[altria, 1]], [[altria, 1]]),
  richHaggler: A("haggler", "", [[altria, 2]], [[altria, 1]]),
  notTheirs: A("generous", "", [[altria, 5]], [[ce48, 2]]),
  lastLiked: A("collector", "Saber", [[altria, 1]], [[altria, 2]]),
  lastLikedPaid: A("collector", "Saber", [[altria, 4]], [[altria, 2]]),
  cheapForDear: A("spender", "", [[mash, 1]], [[altria, 1]])
};
const L = (sid, price, want) => ({sid: sid, price: price || 0, want: want || 0});
const B = (style, taste, l, dust, h) => g.botBuyScore(c0, bot(style, taste), l, h || have, dust == null ? 100000 : dust, T);
out.buy = {
  cheap: B("haggler", "", L(altria, 1)), atValueHaggler: B("haggler", "", L(altria, out.val.altria)), atValueSpender: B("spender", "", L(altria, out.val.altria)),
  likedDear: B("collector", "Saber", L(altria, Math.round(out.val.altria * 1.25))), unlikedDear: B("collector", "Mage", L(altria, Math.round(out.val.altria * 1.25))),
  broke: B("spender", "", L(altria, 10), 5), swapSpare: B("generous", "", L(altria, 0, mash), null, new Map([[mash, 7]])),
  swapNoSpare: B("generous", "", L(altria, 0, mash), null, new Map([[mash, 5]])), swapLiked: B("generous", "Shielder", L(altria, 0, mash), null, new Map([[mash, 7]]))
};
out.isBot = [g.isBot("bot01"), g.isBot("bot99"), g.isBot("bot1"), g.isBot("abcdefghabcdefgh"), g.isBot("bot-1")];
out.pub = g.botsPub(cfg);
out.lim = [g.BOT_MAX, g.BOT_TAG_AT, g.BOT_TURNS, g.BOT_DUST];
// CPU: a whole turn against a stand-in D1 (no waiting on a database): a 1,500-card album (NP levels and a few spares,
// as a bot's is after its turns), 40 listings to weigh, an offer to make from a 400-card album. Workers Free has 10 ms
// of CPU a request, and a turn runs in a visitor's. (The first turn in a fresh isolate pays for warming the code up:
// reported, not held to it. Were one cut short, the visitor's answer has gone already and that turn doesn't happen.)
const album = [], theirs = [];
for (const p of (await import("./gacha_pool.js")).POOL.slice(0, 400)) { album.push({sid: p[0], n: 1 + (p[0] % 5) + (p[0] % 40 === 0 ? 3 : 0), first: T}); theirs.push({sid: p[0] + 0, n: 2, first: T}); }
for (const p of (await import("./gacha_pool.js")).CE_POOL.slice(0, 1100)) album.push({sid: g.CE + p[0], n: 1 + (p[0] % 60 === 0 ? 2 : 0), first: T});
const listings = Array.from({length: 40}, (_, i) => ({id: "l" + i, seller: "abcdefghabcdefg" + (i % 9), sid: album[(i * 37) % album.length].sid, price: 50 + i * 20, want: i % 5 ? 0 : album[i].sid, state: "open", created: T}));
const st = (q) => { const o = {q: q, a: [], bind(...a) { o.a = a; return o; },
  async first() { if (/COUNT\(\*\) AS n FROM gacha_shop/.test(q)) return {n: 1}; if (/LENGTH\(id\) = 16 AND opened/.test(q)) return {id: "abcdefghabcdefgh"}; if (/SELECT 1 AS x FROM gacha_trades/.test(q)) return null; if (/SELECT tok/.test(q)) return {tok: "no"}; return null; },
  async all() { if (/FROM gacha_cards WHERE user_id/.test(q)) return {results: o.a[0] === "abcdefghabcdefgh" ? theirs : album}; if (/FROM gacha_shop WHERE state = 'open'/.test(q)) return {results: listings}; return {results: []}; },
  async run() { return {meta: {changes: 1}}; }}; return o; };
const env = {DB: {prepare: st, async batch(s) { return s.map(() => ({meta: {changes: 1}})); }}};
const big = g.cfgClean(Object.assign(JSON.parse(JSON.stringify(D)), {ce: Object.assign({}, D.ce, {kinds: ["N", "E", "R", "B", "V", "C", "X", "M", "U"]})}));
const times = [];
for (const b of big.bots.list) { const t0 = performance.now(); await g.botTurn(env, big, b, T); times.push(performance.now() - t0); }
await g.botTurn(env, big, big.bots.list[0], T); // (warm)
const again = []; for (const b of big.bots.list) { const t0 = performance.now(); await g.botTurn(env, big, b, T); again.push(performance.now() - t0); }
out.cpu = {first: Math.max(...times), warm: Math.max(...again)};
console.log(JSON.stringify(out));
"""
tmp = tempfile.mkdtemp(prefix="fgi-bots-")
try:
    for f in os.listdir(os.path.join(ROOT, "server")):
        if f.endswith(".js"): shutil.copy(os.path.join(ROOT, "server", f), tmp)
    open(os.path.join(tmp, "package.json"), "w").write('{"type": "module"}')
    open(os.path.join(tmp, "t.js"), "w").write(JS)
    r = subprocess.run(["node", "t.js"], cwd=tmp, capture_output=True, text=True, timeout=120)
    if r.returncode: print(r.stderr[-2000:])
    o = json.loads(r.stdout.strip().splitlines()[-1]) if r.returncode == 0 else {}
finally:
    shutil.rmtree(tmp, ignore_errors=True)
check("server/gacha.js runs in Node", bool(o))
if o:
    d = o["defaults"]
    check(f"six bots by default, on, a turn every 30 minutes, the tag on from 100 players ({[b['name'] for b in d['list']]})",
          d["on"] and d["pace"] == 30 and d["tag"] == "auto" and len(d["list"]) == 6 and all(b["on"] for b in d["list"]))
    check("…each with a style of its own kind and a taste (two collectors, a haggler, a spender, a flipper, a generous one)",
          sorted(b["style"] for b in d["list"]) == ["collector", "collector", "flipper", "generous", "haggler", "spender"] and {b["taste"] for b in d["list"]} == {"Saber", "Berserker", "", "ce"})
    check(f"a config saved before 0.72.0 (no bots in it) gets the six ({o['missing']})", o["missing"] == 6)
    m = o["messy"]
    check(f"what's allowed: off stays off, the pace 10–1440 minutes, the tag auto/on/off ({m['on']}, {m['pace']}, {m['tag']})", m["on"] is False and m["pace"] == 10 and m["tag"] == "auto")
    check(f"…ids bot01–bot99 only, each once; at most 12 ({[b['id'] for b in m['list']][:4]}…, {len(m['list'])})",
          m["list"][0]["id"] == "bot01" and all(re.fullmatch(r"bot\d\d", b["id"]) for b in m["list"]) and len({b["id"] for b in m["list"]}) == len(m["list"]) == 12)
    b0 = m["list"][0]
    check(f"…a name trimmed (the page shows it escaped) or one made up, a style and taste it knows (else collector, anything) ({b0})", b0["style"] == "collector" and b0["taste"] == "" and b0["name"] == "<b>Hi</b>" and m["list"][1]["name"] == "Master 10")
    v = o["val"]
    check(f"a card's worth to a bot: its crafting cost (Altria 800, Mash 200, a 5★ CE a quarter of its tier's) ({v})", v["altria"] == 800 and v["mash"] == 200 and v["ce48"] == 50)
    check(f"tastes: a class's servants, or Craft Essences; no taste likes nothing in particular ({o['likes']})", o["likes"] == [True, False, True, False, False])
    a = o["acc"]
    check(f"offers: a gift is welcome; giving for nothing isn't ({a['gift']}, {a['nothing']})", a["gift"] and not a["nothing"])
    check(f"…a fair swap suits a generous bot, not a haggler; the haggler takes a better one ({a['fairGenerous']}, {a['fairHaggler']}, {a['richHaggler']})", a["fairGenerous"] and not a["fairHaggler"] and a["richHaggler"])
    check(f"…not when it hasn't the cards asked for ({a['notTheirs']})", not a["notTheirs"])
    check(f"…its last copies of a card it likes go only for half again as much ({a['lastLiked']}, {a['lastLikedPaid']})", not a["lastLiked"] and a["lastLikedPaid"])
    check(f"…a cheap card for a dear one: no, even for a spender ({a['cheapForDear']})", not a["cheapForDear"])
    bu = o["buy"]
    check(f"listings: a bargain scores high; at its worth a haggler passes and a spender buys ({bu['cheap']:.0f}, {bu['atValueHaggler']}, {bu['atValueSpender']:.2f})", bu["cheap"] > 100 and bu["atValueHaggler"] == 0 and bu["atValueSpender"] > 1)
    check(f"…a collector pays a quarter more for its taste, not for others ({bu['likedDear']:.2f}, {bu['unlikedDear']})", bu["likedDear"] >= 1 and bu["unlikedDear"] == 0)
    check(f"…not what it can't afford ({bu['broke']})", bu["broke"] == 0)
    check(f"…a swap only with a spare copy of the card asked for, and not one it likes ({bu['swapSpare']:.1f}, {bu['swapNoSpare']}, {bu['swapLiked']})", bu["swapSpare"] > 1 and bu["swapNoSpare"] == 0 and bu["swapLiked"] == 0)
    check(f"bot ids: bot01–bot99, never a real id ({o['isBot']})", o["isBot"] == [True, True, False, False, False])
    check(f"what players get of the bots: a name and an id, nothing about how they play ({o['pub']['list'][0]})", set(o["pub"]["list"][0]) == {"id", "name"} and len(o["pub"]["list"]) == 6)
    check(f"limits: 12 bots, the tag from 100 players, 60 turns an hour for the owner, 300 Fragments to start ({o['lim']})", o["lim"] == [12, 100, 60, 300])
    check(f"CPU: a whole turn (1,500-card album, 40 listings, an offer to make) stays inside Workers Free's 10 ms once warm: {o['cpu']['warm']:.1f} ms (the first in a fresh isolate {o['cpu']['first']:.1f} ms)", o["cpu"]["warm"] < 8)

gs = open(os.path.join(ROOT, "server", "gacha.js"), encoding="utf-8").read()
fn = re.search(r"export async function botsTurn\(ctx\) \{(.*?)\n\}", gs, re.S).group(1)
check("the owner's turn route: owner only, with a limit of its own", "isOwner(env, u)" in fn and 'throttle(env, "gacha-bots:"' in fn)
app = open(os.path.join(ROOT, "server", "app.js"), encoding="utf-8").read()
check("routes: POST /api/gacha/bots/turn; a bot's album at /api/gacha/u/botNN", '["POST", /^gacha\\/bots\\/turn$/, ga.botsTurn]' in app and "([a-z0-9]{16}|bot\\d\\d)" in app)
check("a turn runs after the answer (waitUntil), claimed by one request", "ctx.waitUntil(job)" in gs and "WHERE k = 'bots' AND at = ?" in gs)
check("home: players get botsPub, the owner the full config", "own ? pub : Object.assign({}, pub, {bots: botsPub(cfg)})" in gs)
check("GACHA_BOTS=off keeps bots out, and the hosted tests set it unless a test asks", 'env.GACHA_BOTS === "off"' in gs and '"GACHA_BOTS": "off"' in open(os.path.join(ROOT, "tests", "api", "hosted.py")).read())
fr = open(os.path.join(ROOT, "server", "friends.js"), encoding="utf-8").read()
check("the friends' feed has the bots' big pulls, for everyone", "UNION ALL SELECT a.id AS aid" in fr and "botsOn(cfg)" in fr)

print(f"\n{len(fails)} failed" if fails else "\nall passed")
sys.exit(1 if fails else 0)
