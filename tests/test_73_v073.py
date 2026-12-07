import os
# 0.73.0: Craft Essences' own chances. Noyr (7 Dec 2026): "Can't we do a separate tier chance to apply it on every CE in
# 'Tiers & chances'?" Each tier has a CE rate (ceRate) beside its rate; Craft Essences are drawn by it in every pack (the
# CE pack and the CE slot of servant packs). Empty (null) is the tier's rate, as before; a pack type's own rates come
# before both. Here in Node (server/gacha.js's pure parts) and the owner page's wiring.
import sys, json, re, shutil, subprocess, tempfile
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
fails = []
def check(label, ok):
    print(("PASS " if ok else "FAIL ") + label)
    if not ok: fails.append(label)

JS = r"""
import * as g from "./gacha.js";
const D = JSON.parse(JSON.stringify(g.DEFAULT_CFG)), out = {};
const std = (c) => g.odds(c).find((p) => p.id === "std"), cep = (c) => g.odds(c).find((p) => p.id === "ce");
const plain = g.cfgClean(D);
out.plainTiers = plain.tiers.map((t) => t.ceRate);
out.plain = {sv: std(plain).kinds.find((k) => !k.ce).card, ce: cep(plain).kinds[0].card};
const R = {t1: 50, t2: 30, t3: 15, t4: 5, t5: 0};
const own = JSON.parse(JSON.stringify(D)); own.tiers.forEach((t) => (t.ceRate = R[t.id])); own.tiers[0].ceRate = ""; own.tiers[1].ceRate = -5;
const c = g.cfgClean(own);
out.ownTiers = c.tiers.map((t) => t.ceRate);
out.own = {sv: std(c).kinds.find((k) => !k.ce).card, svCe: std(c).kinds.find((k) => k.ce).card, ce: cep(c).kinds[0].card, ceLast: cep(c).kinds[0].last};
// a pack type's own rates come first, for Craft Essences too
const pr = JSON.parse(JSON.stringify(own)); pr.packs[1].rates = {t1: 1, t2: 1, t3: 1, t4: 1, t5: 1};
out.packRates = cep(g.cfgClean(pr)).kinds[0].card;
// drawing: 3,000 CE packs, no Legendary CE ever (its CE rate is 0); the pity still comes from servants' tiers
let got = new Set(); for (let i = 0; i < 3000; i++) for (const x of g.draw(c, c.packs[1], 1, 0).cards) got.add(x.t);
out.drawn = [...got].sort();
// (Noyr: the market's stock up to 128 cards, from 24)
const big = g.cfgClean(Object.assign(JSON.parse(JSON.stringify(D)), {market: Object.assign({}, D.market, {stock: 500})}));
out.stockMax = big.market.stock; out.stock128 = g.stockOf(g.cfgClean(Object.assign(JSON.parse(JSON.stringify(D)), {market: Object.assign({}, D.market, {stock: 128})})), 1796600000000).ids.length;
console.log(JSON.stringify(out));
"""
tmp = tempfile.mkdtemp(prefix="fgi-cerate-")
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
    check(f"a config without CE rates keeps none, and Craft Essences are drawn by the tiers' rates as before ({o['plain']})",
          o["plainTiers"] == [None] * 5 and o["plain"]["ce"]["t1"] == 35.417 and o["plain"]["sv"]["t5"] == 4)
    check(f"CE rates are kept; empty is none, below 0 is 0 ({o['ownTiers']})", o["ownTiers"] == [None, 0, 15, 5, 0])
    check(f"servants keep the tiers' rates ({o['own']['sv']})", o["own"]["sv"] == o["plain"]["sv"])
    # t1 has no CE rate (34, its rate), t2 0, t3 15, t4 5, t5 0: 34/54, 15/54, 5/54
    want = {"t1": 62.963, "t3": 27.778, "t4": 9.259}
    check(f"the CE pack draws by the CE rates ({o['own']['ce']})", o["own"]["ce"] == want)
    check(f"…and so does the CE slot of a servant pack ({o['own']['svCe']})", o["own"]["svCe"] == want)
    check(f"…and its last card (Rare or better) ({o['own']['ceLast']})", o["own"]["ceLast"] == {"t3": 75, "t4": 25})
    check(f"a pack type's own rates come before the CE rates ({o['packRates']})", o["packRates"] == {"t1": 25, "t2": 25, "t3": 25, "t4": 25})
    check(f"drawing 3,000 CE packs: only the tiers with a CE rate ({o['drawn']})", o["drawn"] == ["t1", "t3", "t4"])

    check(f"the market holds up to 128 cards ({o['stockMax']}), and a stock of 128 fills ({o['stock128']})", o["stockMax"] == 128 and o["stock128"] == 128)

pk = open(os.path.join(ROOT, "src", "app", "81-packs.js"), encoding="utf-8").read()
check("Owner → Tiers and chances: a CE rate and CE chance column", "<th>CE rate</th><th>CE chance</th>" in pk and 'data-pk-in="tcr-${i}"' in pk)
check("Owner → the market: up to 128 cards in stock", 'max="128" data-pk-in="mks"' in pk)
check("Owner: an untouched draft is dropped when the Packs load again, and a save sends what it started from",
      "if (PK.draft && !pkDirty()) PK.draft = null; PK.cfg = j.cfg; PK.cfgAt = j.cfgAt;" in pk and "{cfg: d, base: PK.cfgAt}" in pk)
gs = open(os.path.join(ROOT, "server", "gacha.js"), encoding="utf-8").read()
check("server: a save with an older base is refused (409 cfg_changed), checked in the write itself", "WHERE gacha_cfg.at = ?3" in gs and '"cfg_changed"' in gs)
check("an empty CE rate is saved as none (the same as servants)", 'd.tiers[m[2]].ceRate = v.trim() === "" ? null' in pk)

print(f"\n{len(fails)} failed" if fails else "\nall passed")
sys.exit(1 if fails else 0)
