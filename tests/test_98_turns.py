import os
# The turn finder (96-turns-engine.js, 97-turns-search.js, 98-turns.js; item 26): the numbers from tools/team_data.py, a plan
# played against two battles whose damage was worked out or seen before, and the search on a quest's page: every team it
# shows has to clear on every roll, with what you own. The quests are tests/fixtures/quests.json.gz's small file.
import gzip, json, re, sys
from playwright.sync_api import sync_playwright
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sp = sys.argv[1]; URL = os.environ.get("FGI_URL") or "file://" + sp
SEEDED = f"{URL}/_seeded.html"
errs, fails = [], []
def check(label, ok):
    print(("PASS " if ok else "FAIL ") + label)
    if not ok: fails.append(label)
KEY = "spirit-origin-list:v1"
FILE = json.load(gzip.open(os.path.join(ROOT, "tests", "fixtures", "quests.json.gz")))["file"]
BY = {q["id"]: q for q in FILE["q"]}; Q = 93020403  # three waves of Casters
four = json.loads(json.dumps(BY[Q])); four["id"] = 93099999; four["n"] = "Four waves"; four["st"].append(four["st"][0]); FILE["q"].append(four)
SVT = {s["collectionNo"]: s for s in json.load(gzip.open(os.path.join(ROOT, "data", "atlas", "servants.json.gz"))) if s["type"] in ("normal", "heroine")}
def page(b, w=1440, h=900, down=False, init=""):
    ctx = b.new_context(viewport={"width": w, "height": h})
    ctx.add_init_script(f"localStorage.setItem('{KEY}:intro','1');localStorage.setItem('{KEY}:news','9.9.9');window.__qstNow=1798869600;window.__tnEffort=.35;" + init)
    pg = ctx.new_page(); pg.set_default_timeout(60000); pg.on("pageerror", lambda e: errs.append(str(e)))
    pg.route(re.compile("^https://"), lambda r: r.fulfill(path=f"{sp}/ph_face.png", content_type="image/png") if "static.atlasacademy.io" in r.request.url else r.abort())
    pg.route(re.compile("/data/quests"), lambda r: r.fulfill(json=FILE, headers={"Access-Control-Allow-Origin": "*"}))
    if down: pg.route(re.compile("/data/teams"), lambda r: r.abort())
    return ctx, pg
def find(pg, sel="go"): pg.click(f'#qst-teams [data-tn="{sel}"]'); pg.wait_for_function("window.__fgiTurns.state.run"); pg.wait_for_function("!window.__fgiTurns.state.run")
# what's on the list: for each team who's in it, with what, and whether it clears on three rolls
TEAMS = """() => { const T = window.__fgiTurns; return (T.state.list || []).map((t) => ({who: t.who.map((m) => ({k: m.p.key, no: m.p.no, fr: !!m.p.fr, ce: m.c && !m.p.fr ? [m.c.no, m.c.lb] : null, cost: m.p.fr ? 0 : m.p.cost + (m.c ? m.c.cost : 0)})),
  ok: [T.low, 1, T.high].every((r) => T.play(t.T, t.P, r).ok), worst: T.play(t.T, t.P, T.low).worst, mc: t.T.mc && t.T.mc.id, np: [...new Set(t.P.nps.flat())].map((i) => t.who[i].p.key).sort().join("+")})); }"""
# a plan for the two battles below: [who, skill, turn, on whom] and -1 for the Master
PLAY = """async ([who, acts, sw, nps, q, field, mcLv, roll, turns]) => { const T = window.__fgiTurns, D = await T.data();
  const f = new Set(field), U = who.map((w, i) => T.unit({key: "u" + i, no: w.no, name: "u" + i, cls: w.cls, rel: D.rel[D.sv[w.no].c], d: D.sv[w.no], atk: w.atk, npLv: w.np, npV: w.npV, skV: w.skV, sk: w.sk, ap: [0, 0], ce: w.ce ? {fx: w.ce, atk: 0} : null}, f));
  const mc = {id: 20, name: "Combat Uniform", lv: mcLv, swap: 2, sk: [{n: "ATK", i: 0, cd: 9, fx: [{k: "atk", g: "a", v: [20, 21, 22, 23, 24, 25, 26, 27, 28, 30][mcLv - 1], d: 1, n: 0, cards: "", alt: -1, bg: 0}], alts: 0, need: 0, stars: 0}, null, {n: "Order Change", i: 2, swap: true, fx: []}]};
  const log = [], r = T.play({units: U, mc: mc, waves: T.waves(q), fields: f, turns: turns}, {acts: acts.map((a) => ({u: a[0], s: a[1] - 1, t: a[2], o: a[3] || 0, alt: 0})), sw: sw, nps: nps}, roll, log);
  return {r: r, np: log.filter((l) => l.k === "np")}; }"""

with sync_playwright() as p:
    b = p.chromium.launch()
    ctx, pg = page(b); pg.goto(SEEDED + f"#quest/{Q}"); pg.wait_for_selector("#qst-teams [data-tn=go]")
    D = pg.evaluate("window.__fgiTurns.data()")
    check(f"the numbers cover every servant ({len(D['sv'])} of {len(SVT)}) and {len(D['ce'])} Craft Essences", len(D["sv"]) >= len(SVT) - 2 and len(D["ce"]) > 1000)
    k = D["ce"]["34"]; check("Kaleidoscope: 80% NP, 100% at max limit break", [[(f["k"], f["v"]) for f in l] for l in k] == [[("gain+", 80)], [("gain+", 100)]])
    rel = D["rel"]; check("the class chart is the game's: Berserkers hit for 1.5x and are hit for 2x", rel["berserker"]["saber"] == 1.5 and rel["saber"]["berserker"] == 2 and rel["saber"]["lancer"] == 2 and "saber" not in rel["saber"])
    bare = [(no, n["n"]) for no, s in D["sv"].items() for n in s["np"] if n["tg"] in ("AoE", "ST") and not any(f["k"] == "dmg" for f in n["fx"])]
    check(f"every attacking Noble Phantasm does damage {bare[:4]}", len(bare) < 4)

    # ---------- a plan, against the formula and against battles that are known ----------
    alone = {"id": 1, "fld": [], "st": [{"e": [{"n": "x", "c": "saber", "a": "earth", "hp": 10 ** 7, "tr": []}]}]}; bad = []
    for no, s in list(SVT.items())[1::7]:
        d = D["sv"].get(str(no)); np = d and d["np"] and d["np"][0]
        if not np or [f["k"] for f in np["fx"] if f["g"] in ("s", "a", "f", "E", "e")][:1] != ["dmg"]: continue  # (only ones with nothing before the damage)
        f = np["fx"][[x["k"] for x in np["fx"]].index("dmg")]; v = f["v"]; v = v["l"][0] if isinstance(v, dict) and "l" in v else v["o"][0] if isinstance(v, dict) and "o" in v else v if isinstance(v, (int, float)) else None
        if v is None or d["ps"] and any(x["k"] in ("card", "np", "atk", "dp", "pow", "rel", "boost") for x in d["ps"]) or f.get("each"): continue
        got = pg.evaluate(PLAY, [[{"no": no, "cls": re.sub(r"(?<=[a-z])(?=[A-Z])", " ", s["className"][0].upper() + s["className"][1:]), "atk": 10000, "np": 1, "npV": 0, "sk": [0, 0, 0], "ce": [{"k": "gain+", "g": "s", "v": 100}]}], [], None, [[0]], alone, [], 1, 1, 1])["np"]
        cls = {"lancer": 1.05, "archer": .95, "caster": .9, "assassin": .9, "berserker": 1.1, "ruler": 1.1, "avenger": 1.1}.get(s["className"], 1)
        att = {"sky": 1.1, "human": .9}.get(s["attribute"], 1)
        want = 10000 * .23 * v / 100 * {"B": 1.5, "A": 1, "Q": .8}[np["c"]] * cls * att * rel.get(s["className"], {}).get("saber", 1)
        if abs(got[0]["hit"][0]["d"] - want) > 2: bad.append((s["name"], got[0]["hit"][0]["d"], round(want)))
        else: bad.append(None)
    check(f"an NP without buffs hits as hard as the formula says ({len(bad)} servants) {[x for x in bad if x]}", len(bad) >= 5 and not any(bad))
    # Neco 108 (2 Jan raid): Cu Chulainn Alter with Van Gogh and two Oberons. In the game that Noble Phantasm did 1.4 million.
    SION = [{"k": "np", "g": "s", "v": 5}, {"k": "gain+", "g": "s", "v": 50}, {"k": "pow", "g": "s", "v": 200}]
    G = next(n for n, s in SVT.items() if s["name"] == "Van Gogh"); ten = [10, 10, 10]
    neco = {"id": 2, "fld": [], "st": [{"e": [{"n": "Neco 108", "c": "alterEgo", "a": "earth", "hp": 1690160, "tr": ["wildbeast", "king"]}]}]}
    who = [{"no": 98, "cls": "Berserker", "atk": 15267, "np": 1, "npV": 1, "sk": [6, 4, 4], "skV": [0, 0, 0], "ce": SION}, {"no": G, "cls": "Foreigner", "atk": 14000, "np": 1, "sk": ten, "ce": [{"k": "gain+", "g": "s", "v": 50}]}, {"no": 316, "cls": "Pretender", "atk": 13928, "np": 1, "sk": ten, "skV": [0, 0, 0]}, {"no": 316, "cls": "Pretender", "atk": 14000, "np": 1, "sk": ten, "skV": [0, 0, 0]}]
    acts = [[1, 2, 0], [1, 1, 0], [1, 3, 0, 0], [2, 1, 0], [2, 2, 0, 0], [2, 3, 0, 0], [-1, 1, 0], [3, 1, 0], [3, 2, 0, 0], [3, 3, 0, 0]]
    r = pg.evaluate(PLAY, [who, acts, {"t": 0, "out": 2, "in": 3}, [[1, 0]], neco, [], 5, 1, 1]); dmg = [h["d"] for x in r["np"] for h in x["hit"]]
    check(f"Neco 108: the damage seen in the game ({dmg})", len(dmg) == 1 and 1.38e6 < dmg[0] < 1.47e6)
    # the quest here, with a team worked out by a separate simulator before this was written: margin 1.35, 13.6% NP back
    L, E = (next(n for n, s in SVT.items() if s["id"] == i) for i in (1001600, 3300200)); ch = lambda v: [{"k": "gain+", "g": "s", "v": v}]
    who = [{"no": L, "cls": "Pretender", "atk": 13917, "np": 1, "sk": ten, "ce": ch(50)}, {"no": E, "cls": "Beast", "atk": 15087, "np": 2, "sk": ten, "ce": ch(30)}, {"no": 316, "cls": "Pretender", "atk": 13928, "np": 1, "sk": ten}, {"no": 316, "cls": "Pretender", "atk": 14928, "np": 1, "sk": ten}]
    acts = [[2, 1, 0], [1, 1, 0], [1, 2, 0], [3, 1, 1], [0, 2, 1], [0, 1, 2], [0, 3, 2], [2, 2, 2, 0], [3, 2, 2, 0], [2, 3, 2, 0], [-1, 1, 2]]
    r = pg.evaluate(PLAY, [who, acts, {"t": 1, "out": 1, "in": 3}, [[1], [0], [0]], BY[Q], [], 1, .9, 3]); back = r["np"][0]["back"] if r["np"] else 0
    check(f"a three turn team: as the other simulator had it (margin {r['r']['worst']:.2f}, {back}% back)", r["r"]["ok"] and abs(r["r"]["worst"] - 1.35) < .01 and abs(back - 13.6) < .2 and len(r["np"]) == 3)
    r = pg.evaluate(PLAY, [who, acts, None, [[1], [0], [0]], BY[Q], [], 1, .9, 3]); check("without the Order Change it isn't a clear", not r["r"]["ok"])

    # ---------- the search ----------
    off = pg.evaluate("window.__fgiTurns.people(new Set()).own.map((x) => [x.n, x.make(null).atk - (x.s.atk || 0) - (x.s.fouAtk || 0)]).filter((x) => x[1] && x[1] !== 1000)")
    check(f"everyone fights with their own ATK and Fou, once {off[:3]}", not off)  # (1,000 more for a Grand Servant)
    t = pg.locator("#qst-teams").inner_text(); check("before: what it does, and a button", "3 turns" in t and "common Craft Essences" in t and pg.locator("#qst-teams .tn-team").count() == 0)
    find(pg); L1 = pg.evaluate(TEAMS); own = set(pg.evaluate("window.__fgiTurns.people(new Set()).own.map((x) => x.key)")); t = pg.locator("#qst-teams").inner_text()
    check(f"teams are found ({len(L1)})", len(L1) >= 3 and f"{len(L1)} teams" in t and pg.locator("#qst-teams .tn-team").count() == min(5, len(L1)))
    check("all of them clear on the lowest, the middle and the highest roll", all(x["ok"] and x["worst"] >= 1 for x in L1))
    check("your own servants, each once, and one friend at most", all(sum(m["fr"] for m in x["who"]) <= 1 and all(m["fr"] or m["k"] in own for m in x["who"]) and len({m["k"] for m in x["who"]}) == len(x["who"]) <= 6 for x in L1))
    check("no more than two teams with the same damage dealers, and never one team twice", all([y["np"] for y in L1].count(x["np"]) <= 2 for x in L1) and len({tuple(sorted(m["k"] for m in x["who"])) for x in L1}) == len(L1))
    check("a party that fits the cost", all(sum(m["cost"] for m in x["who"]) <= 115 for x in L1))
    one = pg.locator("#qst-teams .tn-team").first; s = one.inner_text(); check("a team says what to do each turn, and how much is to spare", "Turn 1" in s and "Turn 3" in s and "Noble Phantasm" in s and "Wave 3 cleared" in s and re.search(r"to spare|what it takes", s) is not None and "Party cost" in s)
    check("without a collection, it says which Craft Essences it took", "haven't added your Craft Essences" in t)
    pg.evaluate("location.hash = '#quest/93020401'"); pg.wait_for_function("document.querySelector('#quests h2').innerText !== 'Courtroom'"); pg.wait_for_selector("#qst-teams [data-tn=go]")
    pg.evaluate(f"location.hash = '#quest/{Q}'"); pg.wait_for_selector("#qst-teams .tn-team"); check("the teams are still there when you come back", pg.evaluate(TEAMS) == L1)
    # choices
    pg.click("#qst-teams .tn-set > summary"); pg.click('#qst-teams [data-tn="solo"]'); pg.wait_for_selector("#qst-teams [data-tn=go]"); find(pg); L2 = pg.evaluate(TEAMS)
    check(f"without a friend there's none in them ({len(L2)})", not any(m["fr"] for x in L2 for m in x["who"]))
    pg.click('#qst-teams [data-tn="solo"]'); lead = L1[0]["who"][0]["k"] if not L1[0]["who"][0]["fr"] else L1[0]["who"][1]["k"]
    pg.click('#qst-teams [data-tn="must"]'); pg.click(f'[data-spk="{lead}"]'); pg.wait_for_selector("#qst-teams [data-tn=go]"); pg.select_option('#qst-teams [data-tn-f="mc"]', "20"); find(pg); L3 = pg.evaluate(TEAMS)
    check(f"who has to be in it is, with the Mystic Code you chose ({len(L3)})", len(L3) > 0 and all(any(m["k"] == lead for m in x["who"]) and x["mc"] == 20 for x in L3))
    pg.reload(); pg.wait_for_selector("#qst-teams .tn-set"); check("the choices are remembered", pg.evaluate("[window.__fgiTurns.state.o.must, window.__fgiTurns.state.o.mc]") == [lead, "20"])
    ctx.close()

    # ---------- your own Craft Essences; stopping ----------
    ctx, pg = page(b, init=f"localStorage.setItem('{KEY}:ces', JSON.stringify({{c: {{34: [[0, 20, 1]], 28: [[4, 60, 1]], 48: [[4, 100, 1]]}}}}));")
    pg.goto(SEEDED + f"#quest/{Q}"); pg.wait_for_selector("#qst-teams [data-tn=go]"); check("with a collection it's yours", "your Craft Essences" in pg.locator("#qst-teams").inner_text()); find(pg); L4 = pg.evaluate(TEAMS)
    used = [[tuple(m["ce"]) for m in x["who"] if m["ce"]] for x in L4]; check(f"only the copies you have ({len(L4)})", all(len(set(u)) == len(u) and set(u) <= {(34, 0), (28, 4), (48, 4)} for u in used) and "haven't added" not in pg.locator("#qst-teams").inner_text())
    pg.evaluate("window.__tnEffort = 30"); pg.click('#qst-teams [data-tn="more"]'); pg.wait_for_selector("#qst-teams .tn-run"); pg.wait_for_timeout(300); pg.click('#qst-teams [data-tn="stop"]'); pg.wait_for_selector('#qst-teams [data-tn="more"]')
    check("Stop stops, and keeps what was found", not pg.evaluate("window.__fgiTurns.state.run") and len(pg.evaluate(TEAMS)) >= len(L4)); ctx.close()

    # ---------- where it can't ----------
    ctx, pg = page(b); pg.goto(SEEDED + "#quest/93099999"); pg.wait_for_selector("#qst-teams"); check("four waves: it says why not", "4 waves" in pg.locator("#qst-teams").inner_text() and pg.locator("#qst-teams [data-tn=go]").count() == 0); ctx.close()
    ctx, pg = page(b, down=True); pg.goto(SEEDED + f"#quest/{Q}"); pg.click("#qst-teams [data-tn=go]"); pg.wait_for_selector("#qst-teams .tr-none"); check("no numbers: a word, and the button is still there", "couldn't be loaded" in pg.locator("#qst-teams").inner_text() and pg.locator("#qst-teams [data-tn=go]").count() == 1); ctx.close()
    ctx, pg = page(b, 360, 780); pg.goto(SEEDED + f"#quest/{Q}"); pg.click("#qst-teams .tn-set > summary"); find(pg); pg.evaluate("document.querySelectorAll('.tn-team').forEach((d) => { d.open = true; })"); pg.wait_for_timeout(200)
    check("fits a phone", pg.evaluate("document.documentElement.scrollWidth <= innerWidth && [...document.querySelectorAll('#qst-teams *')].every((e) => e.getBoundingClientRect().right <= innerWidth + 1)")); ctx.close()
    b.close()
print("errors:", errs)
if errs or fails: print("FAILED:", fails); sys.exit(1)
