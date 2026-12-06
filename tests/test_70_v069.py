import os
# 0.69.0: Packs. Noyr (5 Dec 2026): "Can we do something for F/GI like demongacha.com where you can open packs and stuff
# and get servants where I as the owner can customize the drop rates, the rarity system and stuff?"
# The server's rules on their own, in Node (server/gacha.js, the same file the hosted site runs):
# - the default config passes its own check, and the check refuses what it should, with a message that says why;
# - the chances: many packs drawn come out near the tiers' rates; the last card keeps its promise; a Craft Essence pack
#   gives only Craft Essences and a servant pack about its 10%;
# - pity: the 30th pack in a row without a Legendary has one (marked), and a pack with one starts the count again;
#   a Craft Essence pack (no Legendary in it) neither counts nor resets; a Legendary rate of 0 means none, pity too;
# - the timer: one pack every few hours, stopping at the cap; packs past the cap (gifts, the daily) stay;
# - Craft Essences are worth 25% of a servant of the same tier, both ways; a card that isn't in the Packs is worth nothing.
# - banners: a featured card comes its share of the time its tier is drawn, even from a pack that keeps to other
#   classes; the chances shown for it; its dates (not open yet, open, ended); the config's checks on them;
# - rewards: class sets (every servant of a class in a tier) and milestones of different cards, with how far along;
#   the daily streak (days in a row; the bonus on every 7th; a missed day starts again);
# - NP levels: a servant's first 5 copies stay (NP1 to NP5), a Craft Essence's first; daily missions: counted from
#   00:00 UTC, a tier mission counting that tier and better, the next day starting again, the config's checks;
# - score: a card's tier's points, each NP above 1 a quarter more (NP5 twice), a Craft Essence its worth once.
# And the page: the file version (no server) has no Packs tab. The hosted parts are tests/api/test_hosted_packs.py.
import sys, json, shutil, subprocess, tempfile
from playwright.sync_api import sync_playwright
sp = sys.argv[1]; URL = os.environ.get("FGI_URL") or "file://" + sp
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
fails = []
def check(label, ok):
    print(("PASS " if ok else "FAIL ") + label)
    if not ok: fails.append(label)

# ---------- the server's rules, in Node ----------
JS = r"""
import * as g from "./gacha.js";
const out = {};
const C = (o) => JSON.parse(JSON.stringify(o));
const cfg = g.cfgClean(C(g.DEFAULT_CFG));
out.tiers = cfg.tiers.map((t) => [t.id, t.name, t.rate]);
const refuse = (f) => { try { g.cfgClean(f(C(g.DEFAULT_CFG))); return ""; } catch (e) { return String(e && (e.body ? JSON.stringify(e.body) : e.message || e)); } };
out.noTiers = refuse((c) => { c.tiers = []; return c; });
out.clamp = (() => { const c = C(g.DEFAULT_CFG); Object.assign(c.packs[0], {size: 0, cost: 99, ce: 150}); const p = g.cfgClean(c).packs[0]; return [p.size, p.cost, p.ce]; })();
out.allZero = refuse((c) => { c.tiers.forEach((t) => (t.rate = 0)); return c; });
const std = cfg.packs.find((p) => p.id === "std"), ce = cfg.packs.find((p) => p.id === "ce");
// many servant packs
const N = 6000, d = g.draw(cfg, std, N, 0), byT = {}, last = {}; let ces = 0, pity = 0, lastLow = 0;
d.cards.forEach((c, i) => { byT[c.t] = (byT[c.t] || 0) + 1; if (c.no >= g.CE) ces++; if (c.pity) pity++;
  if (i % std.size === std.size - 1) { last[c.t] = (last[c.t] || 0) + 1; if (!["t3", "t4", "t5"].includes(c.t)) lastLow++; } });
out.std = {cards: d.cards.length, byT, last, ces, pity, lastLow};
// Craft Essence packs
const e = g.draw(cfg, ce, 1500, 7);
out.ce = {cards: e.cards.length, sv: e.cards.filter((c) => c.no < g.CE).length, dry: e.dry};
// pity: 29 dry packs, then one more with no chance of a Legendary except pity
const zero = C(cfg); zero.tiers.find((t) => t.id === "t5").rate = 0; const zt = g.cfgClean(zero);
out.zero = g.draw(zt, zt.packs.find((p) => p.id === "std"), 60, 0).cards.filter((c) => c.t === "t5").length;
// (a Legendary rate so small none comes by chance: one in about a million cards)
const noTop = C(cfg); noTop.tiers.find((t) => t.id === "t5").rate = 0.0001; const nt = g.cfgClean(noTop);
const p29 = g.draw(nt, nt.packs.find((p) => p.id === "std"), 1, 29);
out.p29 = {top: p29.cards.filter((c) => c.t === "t5").length, pity: p29.cards.filter((c) => c.pity).length, dry: p29.dry, lastPity: !!p29.cards[p29.cards.length - 1].pity};
const p28 = g.draw(nt, nt.packs.find((p) => p.id === "std"), 1, 28);
out.p28 = {top: p28.cards.filter((c) => c.t === "t5").length, dry: p28.dry};
const many = g.draw(nt, nt.packs.find((p) => p.id === "std"), 90, 0);
out.many = {top: many.cards.filter((c) => c.t === "t5").length, dry: many.dry, at: many.cards.map((c, i) => c.pity ? Math.floor(i / 5) + 1 : 0).filter(Boolean)};
// a pack with a Legendary resets the count
const allTop = C(cfg); allTop.tiers.forEach((t) => (t.rate = t.id === "t5" ? 100 : 0));
// (a Craft Essence pack would have nothing left to give, and the check says so)
out.ceEmpty = refuse(() => C(allTop));
allTop.packs = allTop.packs.filter((p) => p.id === "std"); const at = g.cfgClean(allTop);
out.reset = g.draw(at, at.packs.find((p) => p.id === "std"), 1, 20).dry;
// the timer
const H = 3600000, t0 = 1e12;
out.t1 = g.settle(cfg, {packs: 0, tick: t0}, t0 + 4 * H + 5);
out.t2 = g.settle(cfg, {packs: 2, tick: t0}, t0 + 100 * H);
out.t3 = g.settle(cfg, {packs: 12, tick: t0}, t0 + 100 * H);
out.t4 = g.settle(cfg, {packs: 3, tick: t0}, t0 + 3 * H);
// worth
const sv5 = Object.keys(cfg.byRarity).find((r) => cfg.byRarity[r] === "t5");
out.worth = {get: cfg.dust.get, cost: cfg.dust.cost, ceWorth: cfg.ce.worth};
out.altria = [g.tierOf(cfg, 2), g.breakValue(cfg, 2), g.craftCost(cfg, 2)];
out.nope = [g.tierOf(cfg, 999999), g.breakValue(cfg, 999999)];
// a 5★ Craft Essence (Kaleidoscope is 34, a 5★ "N" one)
out.kaleido = [g.tierOf(cfg, g.CE + 34), g.breakValue(cfg, g.CE + 34), g.craftCost(cfg, g.CE + 34)];
out.odds = g.odds(cfg).map((o) => [o.id, o.kinds.map((k) => [k.ce, k.share, Object.values(k.card).reduce((a, b) => a + b, 0)])]);
// a banner: Altria (2) featured at 50% in a pack of Archers only, every card Legendary
const B = C(g.DEFAULT_CFG);
B.packs.push({id: "ban", name: "Banner", size: 5, cost: 1, last: "", ce: 0, classes: ["Archer"], only: [], onlyCe: [], rates: {t1: 0, t2: 0, t3: 0, t4: 0, t5: 100}, color: "#aa3355", cover: {no: 0, cls: ""}, feat: {cards: [2], share: 50}, from: 0, to: 0, on: true});
const bc = g.cfgClean(B), bp = bc.packs.find((p) => p.id === "ban"), bd = g.draw(bc, bp, 400, 0).cards;
out.ban = {n: bd.length, alt: bd.filter((c) => c.no === 2).length, feat: bd.filter((c) => c.feat).length, featOk: bd.every((c) => !!c.feat === (c.no === 2)), top: bd.every((c) => c.t === "t5"),
  odds: g.odds(bc).find((o) => o.id === "ban").kinds[0].feat};
// share 100: only Altria
const B2 = C(B); B2.packs[2].feat.share = 100; const bc2 = g.cfgClean(B2);
out.ban100 = new Set(g.draw(bc2, bc2.packs[2], 40, 0).cards.map((c) => c.no)).size;
// featured in a normal pack: the Legendary share
const B3 = C(g.DEFAULT_CFG); B3.packs[0].feat = {cards: [2, 1], share: 60}; const bc3 = g.cfgClean(B3);
out.featOdds = g.odds(bc3).find((o) => o.id === "std").kinds[0].feat;
// dates
const t9 = 2e12;
out.win = [g.windowOf({from: t9 + 1, to: 0}, t9), g.windowOf({from: t9 - 1, to: t9 + 1}, t9), g.windowOf({from: 0, to: t9}, t9), g.windowOf({from: 0, to: 0}, t9)];
const B4 = C(B); B4.packs[2].from = 5000; B4.packs[2].to = 4000; out.badDates = refuse(() => B4);
const B5 = C(B); B5.packs[2].feat.cards = Array.from({length: 13}, (_, i) => i + 1); out.tooMany = refuse(() => B5);
// rewards
const have = new Map([[2, 3], [1, 1], [g.CE + 48, 1]]);
const rw = g.rewardsOf(cfg, have);
out.rw = {sets: rw.filter((r) => r[0].startsWith("s:")).length, saber5: rw.find((r) => r[0] === "s:Saber:t5"), m25: rw.find((r) => r[0] === "m:25"), shield: rw.filter((r) => r[0].startsWith("s:Shielder:"))};
const M = C(g.DEFAULT_CFG); M.miles = [[50, 1, 0], [10, 2, 0], [10, 3, 0], [0, 5, 0], [20, 0, 0], [30, 0, 9]]; out.miles = g.cfgClean(M).miles;
const S0 = C(g.DEFAULT_CFG); S0.sets = {packs: {t5: 4}, dust: {t4: 100}}; const s0 = g.cfgClean(S0);
out.setTiers = [...new Set(g.rewardsOf(s0, new Map()).filter((r) => r[0].startsWith("s:")).map((r) => r[0].split(":")[2]))].sort();
// the streak (00:00 UTC days)
const D = 86400000, day = 20000;
out.sk = [g.streakAfter(cfg, {daily: day - 1, streak: 3}, day * D + 5), g.streakAfter(cfg, {daily: day - 1, streak: 6}, day * D + 5), g.streakAfter(cfg, {daily: day - 2, streak: 6}, day * D + 5),
  g.streakAfter(cfg, {daily: 0, streak: 0}, day * D + 5), g.streakAfter(cfg, {daily: day - 1, streak: 13}, day * D + 5)];
// the god pack: always one here (1 in 1), Legendaries only, in the servant pack only
const G = C(g.DEFAULT_CFG); G.god = {odds: 1, rates: {t5: 1}, packs: ["std"]}; const gc = g.cfgClean(G);
const gd = g.drawPacks(gc, gc.packs[0], 3, 0), gce = g.drawPacks(gc, gc.packs[1], 2, 0);
out.god = {gods: gd.gods, top: gd.cards.every((c) => c.t === "t5" && c.god), n: gd.cards.length, ce: gce.gods, off: g.cfgClean(C(g.DEFAULT_CFG)).god.odds};
const G2 = C(g.DEFAULT_CFG); G2.god = {odds: 4, rates: {t5: 1}}; const gc2 = g.cfgClean(G2);
out.godRate = g.drawPacks(gc2, gc2.packs[0], 4000, 0).gods.length;
const G3 = C(g.DEFAULT_CFG); G3.god = {odds: 3, rates: {}}; out.godBad = refuse(() => G3);
const G4 = C(g.DEFAULT_CFG); G4.god = {odds: 3, rates: {t5: 1}, only: [1]}; out.godBad2 = refuse(() => G4);
// the market: a stock the same for everyone in a period, new the next; prices from the crafting cost
const T0 = 1.9e12, st1 = g.stockOf(cfg, T0), st2 = g.stockOf(cfg, T0 + 1000), st3 = g.stockOf(cfg, T0 + 6 * 3600000);
out.stock = {n: st1.ids.length, same: JSON.stringify(st1.ids) === JSON.stringify(st2.ids), next: JSON.stringify(st1.ids) !== JSON.stringify(st3.ids), ends: st1.ends > T0 && st1.ends - T0 <= 6 * 3600000, uniq: new Set(st1.ids).size};
const A2 = 2; // Altria: crafting 800
const P = (row, players, t) => g.priceOf(cfg, A2, row, players, t);
out.price = {none: P(null, 10, T0), nobody: P({heat: 0, at: T0, owners: 0}, 10, T0), all: P({heat: 0, at: T0, owners: 10}, 10, T0), hot: P({heat: 10, at: T0, owners: 5}, 10, T0),
  cooled: P({heat: 10, at: T0 - 2 * 86400000, owners: 5}, 10, T0), cold: P({heat: -50, at: T0, owners: 5}, 10, T0), sell: g.sellOf(cfg, 800), cfg: cfg.market, shop: cfg.shop};
// CPU (Workers Free: 10 ms a request): an owner's longest lists, 12 pack types, a god pack
const W = C(g.DEFAULT_CFG), allSv = Array.from({length: 600}, (_, i) => i + 1), allCe = Array.from({length: 600}, (_, i) => i + 1);
W.packs = Array.from({length: 12}, (_, i) => Object.assign(C(g.DEFAULT_CFG.packs[0]), {id: "p" + i, name: "Pack " + i, only: allSv, onlyCe: allCe, ce: 30, feat: {cards: [2, 8, 11, 12, 37, 60, 70, 76, 84, 85, 91, g.CE + 48], share: 50}}));
W.god = {odds: 1000, rates: {t4: 1, t5: 1}, only: allSv, onlyCe: allCe};
const ms = (f) => { const t = []; for (let i = 0; i < 7; i++) { const a = process.hrtime.bigint(); f(); t.push(Number(process.hrtime.bigint() - a) / 1e6); } t.sort((a, b) => a - b); return Math.round(t[3] * 100) / 100; };
const wc = g.cfgClean(C(W));
out.cpu = {clean: ms(() => g.cfgClean(C(W))), draw10: ms(() => g.drawPacks(wc, wc.packs[5], 10, 0)), odds: ms(() => g.odds(wc))};
// score
out.pts = [g.cardScore(cfg, 2, 1), g.cardScore(cfg, 2, 3), g.cardScore(cfg, 2, 5), g.cardScore(cfg, 2, 9), g.cardScore(cfg, g.CE + 34, 4), g.cardScore(cfg, 2, 0), cfg.points];
// NP levels
out.keep = [g.keepOf(cfg, 2), g.keepOf(cfg, g.CE + 48), g.cfgClean(Object.assign(C(g.DEFAULT_CFG), {np: 9})).np, g.cfgClean(Object.assign(C(g.DEFAULT_CFG), {np: 0})).np];
// missions
out.misDefault = cfg.missions.map((m) => [m.id, m.kind, m.n, m.tier]);
let row = {mis: "{}"};
row.mis = g.misBump(row, day * D + 5, {open: 2, new: 1, t: ["t1", "t3", "t5"]});
row.mis = g.misBump(row, day * D + 9, {open: 1, t: ["t4"]});
out.mis = g.missionsOf(cfg, row, day * D + 10);
out.misNext = g.missionsOf(cfg, row, (day + 1) * D + 1);
out.misBad = [refuse((c) => { c.missions = [{id: "a", kind: "dance", n: 1}]; return c; }), refuse((c) => { c.missions = [{id: "a", kind: "open"}, {id: "a", kind: "new"}]; return c; }),
  refuse((c) => { c.missions = Array.from({length: 7}, (_, i) => ({id: "m" + i, kind: "open"})); return c; })];
const tm = C(g.DEFAULT_CFG); tm.missions = [{id: "x", kind: "tier", n: 2, tier: "nope", packs: 99}]; out.misClean = g.cfgClean(tm).missions;
console.log(JSON.stringify(out));
"""
tmp = tempfile.mkdtemp(prefix="fgi-gacha-")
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
check("server/gacha.js runs in Node with its default config", bool(o))
if o:
    check(f"five tiers, Common to Legendary, 34/28/23/11/4 ({o['tiers']})", [t[1] for t in o["tiers"]] == ["Common", "Uncommon", "Rare", "Epic", "Legendary"] and [t[2] for t in o["tiers"]] == [34, 28, 23, 11, 4])
    for k, why in (("noTiers", "no tiers"), ("allZero", "every rate 0"), ("ceEmpty", "a Craft Essence pack that can't give anything")):
        check(f"the owner's config is refused with {why}, saying why ({o[k][:100]})", len(o[k]) > 10)
    check(f"a pack of 0 cards becomes 1, a cost of 99 becomes 10, 150% Craft Essences 100% ({o['clamp']})", o["clamp"] == [1, 10, 100])
    s = o["std"]; n = s["cards"]
    check(f"6000 servant packs: 30000 cards ({n})", n == 30000)
    check(f"the last card of every servant pack is Rare or better ({s['lastLow']} weren't)", s["lastLow"] == 0)
    # the first four cards follow the rates; the last one is from Rare up; about 10% are Craft Essences
    first4 = n * 4 // 5
    check(f"about 10% Craft Essences in servant packs ({s['ces']} of {n})", 0.085 * n < s["ces"] < 0.115 * n)
    leg = s["byT"].get("t5", 0)
    # (expected: 4% of the first four, 4/38 of the last, plus pity; well inside these bounds)
    check(f"Legendaries near their 4% (plus the last card's share): {leg} of {n}", 0.045 * n < leg < 0.075 * n)
    com = s["byT"].get("t1", 0)
    check(f"Commons near 34% of the first four cards: {com} of {first4}", 0.30 * first4 < com < 0.38 * first4)
    c = o["ce"]
    check(f"a Craft Essence pack gives only Craft Essences ({c['sv']} servants in {c['cards']} cards)", c["cards"] == 9000 and c["sv"] == 0)
    check(f"Craft Essence packs neither count towards pity nor reset it (7 stays {c['dry']})", c["dry"] == 7)
    check(f"the 30th dry pack has a pity Legendary as its last card ({o['p29']})", o["p29"]["top"] == 1 and o["p29"]["pity"] == 1 and o["p29"]["lastPity"] and o["p29"]["dry"] == 0)
    check(f"the 29th doesn't ({o['p28']})", o["p28"]["top"] == 0 and o["p28"]["dry"] == 29)
    check(f"90 packs with no Legendary rate: pity on the 30th, 60th and 90th ({o['many']['at']})", o["many"]["at"] == [30, 60, 90] and o["many"]["dry"] == 0)
    check(f"with the Legendary rate at 0, pity gives none either: 0 means never ({o['zero']} in 60 packs)", o["zero"] == 0)
    check(f"a pack with a Legendary starts the count again ({o['reset']})", o["reset"] == 0)
    check(f"4 hours bring one pack, and the next is 4 hours after that ({o['t1']})", o["t1"]["packs"] == 1 and o["t1"]["next"] - o["t1"]["tick"] == 4 * 3600000)
    check(f"the timer stops at the cap of 8 ({o['t2']})", o["t2"]["packs"] == 8 and o["t2"]["next"] is None)
    check(f"packs past the cap stay (12 stays 12) ({o['t3']})", o["t3"]["packs"] == 12 and o["t3"]["next"] is None)
    check(f"3 hours bring nothing yet ({o['t4']})", o["t4"]["packs"] == 3)
    check(f"Altria (5★) is Legendary: breaks for 80, crafts for 800 ({o['altria']})", o["altria"] == ["t5", 80, 800])
    check(f"a 5★ Craft Essence is Epic and worth 25% of an Epic servant: 5 and 50 ({o['kaleido']})", o["kaleido"] == ["t4", 5, 50])
    check(f"a card that isn't in the Packs is worth nothing ({o['nope']})", o["nope"] == ["x", 0])
    check(f"the chances shown add up to 100% for each kind of card ({o['odds']})", all(abs(k[2] - 100) < 0.01 for p in o["odds"] for k in p[1]))
    b = o["ban"]
    check(f"a banner: featured Altria comes from a pack of Archers only ({b['alt']} of {b['n']})", b["alt"] > 0)
    check(f"at about her 50% share of Legendaries ({b['alt']} of 2000)", 850 < b["alt"] < 1150)
    check("every featured card is marked, and only those", b["featOk"] and b["feat"] == b["alt"] and b["top"])
    check(f"her chance as the page shows it: 50% a card ({b['odds']})", b["odds"] == [[2, 50, None]])
    check(f"a share of 100: Altria and nothing else ({o['ban100']} different)", o["ban100"] == 1)
    fo = {x[0]: x for x in o["featOdds"]}
    check(f"Altria and Mash featured at 60% in a servant pack: 60% of their tier's chance each, Legendary 4% and Epic 11% ({o['featOdds']})",
          fo.get(2) and abs(fo[2][1] - 2.4) < 0.01 and abs(fo[2][2] - 6.316) < 0.01 and fo.get(1) and abs(fo[1][1] - 6.6) < 0.01 and abs(fo[1][2] - 17.368) < 0.01)
    check(f"a banner's dates: not open yet, open, ended at its end, no dates ({o['win']})", o["win"] == ["soon", "", "over", ""])
    check(f"a banner that ends before it starts is refused ({o['badDates'][:80]})", "end after it starts" in o["badDates"])
    check(f"13 featured cards are refused ({o['tooMany'][:80]})", "up to 12" in o["tooMany"])
    w = o["rw"]
    check(f"class sets for every class and tier with servants ({w['sets']})", 50 <= w["sets"] <= 90)
    check(f"Legendary Sabers: Altria owned, 5 packs ({w['saber5']})", w["saber5"] and w["saber5"][1] == 1 and w["saber5"][2] > 5 and w["saber5"][3] == 5)
    sh = {r[0]: r for r in w["shield"]}
    check(f"Mash finishes Epic Shielders by herself if she's the only one ({w['shield']})", "s:Shielder:t4" in sh and sh["s:Shielder:t4"][1] == 1)
    check(f"milestones: 3 different cards of 25, 2 packs ({w['m25']})", w["m25"] == ["m:25", 3, 25, 2, 0])
    check(f"milestones are cleaned: sorted, one per count, none for nothing ({o['miles']})", o["miles"] == [[10, 2, 0], [30, 0, 9], [50, 1, 0]])
    check(f"a tier with neither packs nor Fragments has no sets ({o['setTiers']})", o["setTiers"] == ["t4", "t5"])
    sk = o["sk"]
    check(f"the streak: yesterday's then today's is 4 in a row, no bonus ({sk[0]})", sk[0] == {"streak": 4, "bonus": 0})
    check(f"the 7th day in a row brings 3 more ({sk[1]})", sk[1] == {"streak": 7, "bonus": 3})
    check(f"a missed day starts again at 1 ({sk[2]}, {sk[3]})", sk[2] == {"streak": 1, "bonus": 0} and sk[3] == {"streak": 1, "bonus": 0})
    check(f"and the 14th brings them again ({sk[4]})", sk[4] == {"streak": 14, "bonus": 3})
    gd = o["god"]
    check(f"the god pack is off until it's set ({gd['off']})", gd["off"] == 0)
    check(f"1 in 1: every servant pack a god pack, its cards by its own rates, marked ({gd})", gd["gods"] == [0, 1, 2] and gd["top"] and gd["n"] == 15)
    check(f"only in the pack types it's for ({gd['ce']})", gd["ce"] == [])
    check(f"1 in 4: about a quarter of packs ({o['godRate']} of 4000)", 850 < o["godRate"] < 1150)
    check(f"on with no rates, or with rates that miss its cards, is refused ({o['godBad'][:60]}; {o['godBad2'][:60]})", "god pack" in o["godBad"] and "can't give anything" in o["godBad2"])
    k = o["stock"]
    check(f"the market's stock: 8 different cards, the same all period, new the next ({k})", k["n"] == 8 and k["uniq"] == 8 and k["same"] and k["next"] and k["ends"])
    pr = o["price"]; base = 800; d = pr["none"] / base
    check(f"a price: the crafting cost, give or take the day's drift (±15%) ({pr['none']})", 0.85 * base - 1 <= pr["none"] <= 1.15 * base + 1)
    check(f"rarer among players costs more: no one has it ×1.25, everyone ×0.75 ({pr['nobody']}, {pr['all']})", abs(pr["nobody"] - round(base * 1.25 * d)) <= 2 and abs(pr["all"] - round(base * 0.75 * d)) <= 2)
    check(f"bought a lot lately costs more (heat 10: ×1.6), fading by half in 2 days (×1.3) ({pr['hot']}, {pr['cooled']})", abs(pr["hot"] - round(base * 1.6 * d)) <= 2 and abs(pr["cooled"] - round(base * 1.3 * d)) <= 2)
    check(f"and sold a lot, less, down to ×0.6 ({pr['cold']})", abs(pr["cold"] - round(base * 0.6 * d)) <= 2)
    check(f"the market pays 40% of its price, so selling back always loses ({pr['sell']})", pr["sell"] == 320)
    check(f"the market's and shops' settings ({pr['cfg']}, {pr['shop']})", pr["cfg"] == {"on": True, "stock": 8, "hours": 6, "sell": 40, "swing": 15, "cap": 20} and pr["shop"] == {"on": True, "fee": 5, "max": 10})
    cpu = o["cpu"]
    check(f"CPU with an owner's longest lists (12 pack types, 600-card lists, a god pack): checking it, 10 packs, the chances, well inside Workers' 10 ms once cached ({cpu} ms, median of 7)", cpu["draw10"] < 8 and cpu["odds"] < 8 and cpu["clean"] < 60)
    check(f"score: Altria 40 at NP1, 60 at NP3, 80 at NP5 and past it; a 5★ Craft Essence (Epic, 15) 3.75; none for none ({o['pts']})",
          o["pts"][:6] == [40, 60, 80, 80, 3.75, 0] and o["pts"][6] == {"t1": 1, "t2": 2, "t3": 5, "t4": 15, "t5": 40})
    check(f"NP levels: a servant's first 5 copies stay, a Craft Essence's first; NP is 1 to 5 ({o['keep']})", o["keep"] == [5, 1, 5, 1])
    check(f"three daily missions: open 3 packs, an Epic or better, a new card ({o['misDefault']})", o["misDefault"] == [["open3", "open", 3, ""], ["epic", "tier", 1, "t4"], ["new1", "new", 1, ""]])
    check(f"today's counts: 3 packs opened, Epic or better twice (a Legendary and an Epic), 1 new; none taken ({o['mis']})",
          o["mis"] == [["d:open3", 3, 3, 1, 0, False], ["d:epic", 1, 1, 1, 0, False], ["d:new1", 1, 1, 1, 0, False]])
    check(f"the next day starts again ({o['misNext']})", all(r[1] == 0 and not r[5] for r in o["misNext"]))
    check(f"a mission that asks for nothing known, two with one id, or seven, are refused ({[x[:40] for x in o['misBad']]})", all(len(x) > 10 for x in o["misBad"]))
    check(f"a tier mission with an unknown tier asks for the top one; prizes are capped ({o['misClean']})", o["misClean"] == [{"id": "x", "kind": "tier", "n": 2, "tier": "t5", "packs": 20, "dust": 0}])

# ---------- the database: steps 3, 4 and 5 on SQLite (which D1 is) ----------
import re, sqlite3
sch = open(os.path.join(ROOT, "server", "schema.js"), encoding="utf-8").read()
block = lambda name: re.findall(r"`([^`]*)`", re.search(r"const %s = \[(.*?)\n\];" % name, sch, re.S).group(1))
db = sqlite3.connect(":memory:")
for v in ("V1", "V2", "V3"): [db.execute(q) for q in block(v)]
db.execute("INSERT INTO gacha_users (id, packs, tick, ver) VALUES ('a', 5, 0, 'x')")
for v in ("V4", "V5", "V6"): [db.execute(q) for q in block(v)]
row = db.execute("SELECT streak, got, mis FROM gacha_users WHERE id = 'a'").fetchone()
check(f"steps 4 and 5 add the streak, the rewards taken and today's missions to players step 3 already had ({row})", row == (0, "[]", "{}"))
gs = open(os.path.join(ROOT, "server", "gacha.js"), encoding="utf-8").read()
cols = json.loads(re.search(r"const COLS = (\[.*?\]);", gs).group(1))
db.execute("INSERT INTO gacha_users (id, %s, ver) VALUES ('b', %s, 'v')" % (", ".join(cols), ", ".join("?" * len(cols))), [1, 0, 0, "", 0, 0, 0, "{}", "[]", 0, "[]", "{}", "{}"])
check(f"a new player's row has every column the server writes ({cols})", db.execute("SELECT COUNT(*) FROM gacha_users").fetchone()[0] == 2)
try: db.execute("UPDATE gacha_users SET packs = -1 WHERE id = 'a'"); neg = False
except sqlite3.IntegrityError: neg = True
check("packs can't go below 0 (the CHECK behind every spend)", neg)

# ---------- the file version: no Packs ----------
with sync_playwright() as pw:
    b = pw.chromium.launch(); pg = b.new_page()
    pg.add_init_script("localStorage.setItem('spirit-origin-list:v1:intro','1');localStorage.setItem('spirit-origin-list:v1:news','9.9.9')")
    pg.goto(URL + "/_seeded.html#home")
    pg.wait_for_function("document.querySelector('nav.tabs')", timeout=30000)
    tab = pg.evaluate("(() => { const b = document.getElementById('tab-packs'); return b ? {hidden: b.hidden, shown: !!b.offsetParent} : null })()")
    check(f"the file version (no server) has no Packs tab to see ({tab})", tab is None or (tab["hidden"] and not tab["shown"]))
    b.close()

print(f"\n{len(fails)} failed" if fails else "\nall passed")
sys.exit(1 if fails else 0)
