import os
# 1.0's item 24: Battle uses every servant's own numbers. All of NA's servants carry the hits, shares and NP rates of Atlas
# Academy's data; a fight's NP and stars, card by card, are worked out here a second time from the formulas (overkill,
# first-card bonus, Mighty Chain, criticals, enemy class); the gauge stops at 100% for NP1; a custom servant brings its
# page's numbers; the Battle page shows them.
import sys, json, gzip, math
from playwright.sync_api import sync_playwright
sp = sys.argv[1]; URL = os.environ.get("FGI_URL") or "file://" + sp
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
RAW = {x["id"]: x for x in json.load(gzip.open(os.path.join(ROOT, "data", "atlas", "servants.json.gz")))}
PAGES = json.load(gzip.open(os.path.join(ROOT, "data", "atlas", "pages.json.gz")))["svt"]
errs, fails = [], []
def check(label, ok):
    print(("PASS " if ok else "FAIL ") + label)
    if not ok: fails.append(label)
INIT = "localStorage.setItem('spirit-origin-list:v1:intro','1');localStorage.setItem('spirit-origin-list:v1:news','9.9.9');localStorage.setItem('spirit-origin-list:v1:statsync','1')"
fl = lambda v: math.floor(v + 1e-6)
NPV = {"A": [3, 4.5, 6], "Q": [1, 1.5, 2], "B": [0, 0, 0], "E": [1, 1, 1]}
STV = {"Q": [.8, 1.3, 1.8], "A": [0, 0, 0], "B": [.1, .15, .2], "E": [1, 1, 1]}

def again(ev, t, td, sr, hp):
    """every card of a fight without skills, worked out from the rules: [(the page's NP, ours, its stars, ours)]"""
    out, first = [], ""
    for e in ev:
        if e["t"] == "plan":
            cs = [t["np"]["card"] if p.get("np") else p["card"] for p in e["pick"]]
            first = "BAQ" if len(cs) == 3 and len(set(cs)) == 3 else cs[0]
        if e["t"] != "card": continue
        c, pos = e["card"], min(e["pos"], 2); sh = t["hits"][c]; crit = e["crit"]
        up = 1 + (t["pm"][{"B": 0, "A": 1, "Q": 2}[c]] if c != "E" else 0) / 100
        g = fl(t["rate"][c] * (NPV[c][pos] * up + ("A" in first)) * td * (2 if crit else 1))
        s = t["sg"] / 100 + STV[c][pos] * up + (.2 if "Q" in first else 0) + sr + (.2 if crit else 0)
        before = hp[0]; did = np = st = 0
        for p in sh:
            did += p; ok = round(e["dmg"] * did / sum(sh)) >= before
            np += fl(g * 1.5) if ok else g; st += min(3, max(0, s + (.3 if ok else 0)))
        hp[0] -= e["dmg"]
        out.append((e["gain"], round(np / 100, 2), e["stars"], round(st, 2), c, first))
    return out

with sync_playwright() as p:
    b = p.chromium.launch()
    pg = b.new_page(viewport={"width": 1440, "height": 900}); pg.add_init_script(INIT); pg.on("pageerror", lambda e: errs.append(str(e)))
    pg.route("https://**", lambda r: r.abort())
    pg.goto(f"{URL}/_seeded.html#battle"); pg.wait_for_timeout(1500)
    A = json.loads(pg.evaluate("() => JSON.stringify(Array.from({length: 460}, (_, i) => i).map((n) => { const t = window.__fgiBattle.fromNA(n); return t && [n, t.name, t.hits, t.rate, t.nd, t.np && [t.np.tg, t.np.hits], t.sg, t.sa]; }).filter(Boolean))"))
    by = {x["collectionNo"]: x for x in RAW.values() if x["collectionNo"]}
    bad = []
    for n, name, hits, rate, nd, np, sg, sa in A:
        x = by.get(n)
        if not x: continue
        h = PAGES[str(x["id"])]["h"]; g = [v["npGain"] for v in x["noblePhantasms"]]; d = [v["npDistribution"] for v in x["noblePhantasms"]]
        ok = [len(hits[c]) for c in "QABE"] == h and any([rate[c] for c in "QABE"] == [q[k][0] for k in ("quick", "arts", "buster", "extra")] and rate["N"] == q["np"][0] and nd == q["defence"][0] for q in g)
        ok = ok and (not np or np[0] == "S" or np[1] in d) and sg * 10 == x["starGen"] and sa == x["starAbsorb"]
        if not ok: bad.append((n, name))
    check(f"every NA servant has their own hits, NP rates and stars ({len(A)}, wrong: {bad[:5]})", len(A) > 420 and not bad)
    t = {a[1]: a for a in A}
    check("the ones who aren't like the rest: Gilgamesh's and Nightingale's NP rates", t["Gilgamesh"][3]["N"] == 16 and t["Gilgamesh"][3]["A"] == 32 and any(a[3]["Q"] == 50 and a[3]["A"] == 77 for a in A))

    # fights without skills, from several servants against several classes
    FIGHT = """([no, cls, hp, seed, np]) => { const B = window.__fgiBattle, t = B.fromNA(no, 1); t.sk = [null, null, null]; if (!np) t.np = null;
      const R = B.run({party: [t], waves: [[B.made({cls: cls, name: 'Pillow', hp: hp, atk: 0})]]}, seed); return JSON.parse(JSON.stringify({ev: R.events, t: t})); }"""
    TD = {"Saber": (1, 0), "Rider": (1.1, .1), "Assassin": (.9, -.1), "Berserker": (.8, 0), "Caster": (1.2, 0), "Lancer": (1, -.05)}
    rows, over = [], 0
    for i, no in enumerate((2, 11, 62, 97, 150, 78, 93)):
        for cls, (td, sr) in TD.items():
            r = pg.evaluate(FIGHT, [no, cls, 90000, 100 + i, False]); hp = [90000]
            rows += again(r["ev"], r["t"], td, sr, hp); over += sum(1 for e in r["ev"] if e["t"] == "card" and e["over"])
    wrong = [x for x in rows if abs(x[0] - x[1]) > .011 or abs(x[2] - x[3]) > .011]
    check(f"NP and stars of {len(rows)} cards, worked out twice ({wrong[:4]})", len(rows) > 300 and not wrong)
    check(f"with overkill ({over}), Mighty Chains and Extra attacks among them", over > 20 and any(x[5] == "BAQ" for x in rows) and any(x[4] == "E" for x in rows))
    # Altria's NP (0.86% a hit, Buster: none) and the gauge
    r = pg.evaluate(FIGHT, [2, "Saber", 5000000, 5, True])
    top = max(u["np"] for e in r["ev"] for u in e["s"]["u"] if u["front"])
    nps = [e for e in r["ev"] if e["t"] == "np"]
    check(f"NP1: the gauge stops at 100% ({top}), and a Buster NP gives none back ({nps[0]['gain'] if nps else None})", top == 100 and nps and all(e["gain"] == 0 for e in nps))
    # being hit: her 3% for each hit
    hurt = pg.evaluate("""() => { const B = window.__fgiBattle, t = B.fromNA(2); t.sk = [null, null, null];
      const foe = (f) => B.run({party: [t], waves: [[f]]}, 3).events.filter((e) => e.t === 'foe-hit').slice(0, 1).map((e) => [e.card, e.s.u[0].np])[0];
      const m = B.made({cls: 'Rider', name: 'x', hp: 9e6, atk: 10}), w = B.asFoe(B.fromNA(11), 99); return {made: m.hits || null, foe: foe(w), hits: w.hits, nd: t.nd}; }""")
    check(f"an enemy servant hits as often as its card does ({hurt['foe'][0]}: {len(hurt['hits'][hurt['foe'][0]])} hits, {hurt['nd']})", hurt["nd"] == 300 and hurt["made"] is None)
    # a custom servant: its page's numbers, or the usual ones
    c = pg.evaluate("""() => { const B = window.__fgiBattle, s = ({id: 'x1', name: 'Own', custom: true, cls: 'Saber', rarity: 5, level: 90, kit: {cls: 'Saber', r: 5, np: {card: 'Arts', tg: 'AoE', hits: 4, dmg: [450, 600, 675, 712, 750]}, sk: [], deck: 'QAABB'}});
      const a = B.fromServant(s); s.kit.pg = {b: {na: 1.23, nd: 5, sg: 20}, hc: [6, 5, 4, 7]}; const z = B.fromServant(s); return JSON.parse(JSON.stringify([a, z])); }""")
    check(f"a custom servant's own ({c[1]['rate']}, {[len(c[1]['hits'][k]) for k in 'QABE']})", c[1]["rate"]["A"] == 123 and c[1]["nd"] == 500 and c[1]["sg"] == 20 and [len(c[1]["hits"][k]) for k in "QABE"] == [6, 5, 4, 7] and c[1]["np"]["hits"] == [10, 20, 30, 40])
    check(f"left empty: a Saber's usual ones ({c[0]['rate']})", 30 < c[0]["rate"]["A"] < 150 and all(len(c[0]["hits"][k]) for k in "QABE"))

    # many fights with all kinds of teams: none breaks, no number goes missing (everyone stunned or the last one standing included)
    many = pg.evaluate("""() => { const B = window.__fgiBattle, nos = Array.from({length: 455}, (_, i) => i).filter((x) => B.fromNA(x)), C = ['Rider', 'Caster', 'Foreigner', 'Beast', 'Lancer'], bad = []; let n = 0;
      for (let k = 0; k < 500; k++) try {
        const R = B.run({party: [0, 1, 2].map((i) => B.fromNA(nos[(k * 3 + i * 7) % nos.length], 1 + k % 5)), waves: [[B.made({cls: C[k % 5], hp: 40000})], [k % 3 ? B.made({cls: C[(k + 1) % 5], hp: 200000}) : B.asFoe(B.fromNA(nos[k % nos.length]), 3)]]}, k + 1); n++;
        if (R.events.some((e) => !Number.isFinite(e.s.stars) || e.s.u.some((u) => !Number.isFinite(u.np) || !Number.isFinite(u.hp)))) bad.push(k);
      } catch (e) { bad.push([k, String(e)]); } return [n, bad.slice(0, 3)]; }""")
    check(f"500 fights with every servant: all finish ({many})", many == [500, []])

    # ================= the page =================
    own = pg.locator("#battle .bt-own").all_inner_texts()
    check(f"the party shows each one's hits and NP per hit ({own[:2]})", len(own) == 6 and all(x.startswith("Hits: Q ") for x in own[::2]) and all(x.startswith("NP per hit: ") and "%" in x for x in own[1::2]))
    pg.screenshot(path=f"{sp}/battle-numbers.png")
    pg.click('#battle [data-bt-act="fight"]'); pg.wait_for_timeout(300); pg.click('#battle [data-bt-act="last"]'); pg.wait_for_timeout(300)
    log = pg.locator("#battle [data-bt-log] li.t-card").all_text_contents()
    check(f"the log says the hits and the NP of a card ({log[:2]})", any("hit" in x and "NP +" in x for x in log))
    check("the old note is gone", "usual ones" not in pg.locator("#battle .bt-sum").inner_text())
    pg.set_viewport_size({"width": 390, "height": 844}); pg.click('#battle [data-bt-act="setup"]'); pg.wait_for_timeout(300)
    w = pg.evaluate("[document.scrollingElement.scrollWidth, innerWidth]"); check(f"a phone: no sideways scroll ({w})", w[0] <= w[1] + 1)
    b.close()
check(f"no errors ({errs[:3]})", not errs)
print(f"{len(fails)} failed"); sys.exit(1 if fails else 0)
