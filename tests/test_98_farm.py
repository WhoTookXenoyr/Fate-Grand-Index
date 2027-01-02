import os
# Where to farm (96-farm.js, item 16): which quests to run for what the Planner and the Materials page say you're short on.
# The sums run on a small quests file made here, so every answer can be worked out by hand.
import itertools, re, sys
from playwright.sync_api import sync_playwright
sp = sys.argv[1]; URL = os.environ.get("FGI_URL") or "file://" + sp
SEEDED = f"{URL}/_seeded.html"
errs, fails = [], []
def check(label, ok):
    print(("PASS " if ok else "FAIL ") + label)
    if not ok: fails.append(label)
KEY = "spirit-origin-list:v1"
NOW = 1798869600  # 2 Jan 2027, 06:00 UTC, a Saturday
A, B, C, D, E, F = 6501, 6502, 6503, 6505, 6506, 6507
foe = {"n": "Shade", "c": "saber", "a": "earth", "hp": 9000, "atk": 900, "lv": 10, "ct": 3, "role": "normal", "sid": 1, "f": "", "tr": []}
def quest(i, name, ap, d, w=105, runs=5000, **k):
    return dict({"id": 93000000 + i, "w": w, "wn": "War", "n": name, "sp": "Place", "ap": ap, "lv": "50", "bond": 100, "exp": 100, "ph": 3, "from": 0, "cls": ["saber"], "fld": [], "nv": 1, "runs": runs, "d": d, "st": [{"e": [foe]}]}, **k)
Q = [quest(1, "Both", 20, [[1, 1000, 1], [A, 1, .5], [B, 1, .5]]), quest(2, "Only A", 15, [[A, 1, .5]]), quest(3, "Only B", 15, [[B, 1, .5]]),
     quest(4, "First clear", 5, [[A, 1, 1]], once=1), quest(5, "Raid", 5, [[A, 1, 1]], raid=1, to=NOW + 9 * 86400), quest(6, "Lucky few", 5, [[A, 1, 1]], runs=12),
     quest(7, "Pod", 10, [[A, 1, 1], [B, 1, 1]], pod=1, w=401), quest(8, "Party", 40, [[C, 1, 1]], to=NOW + 86400, w=8391), quest(9, "Later chapter", 20, [[C, 1, .5]], w=308),
     quest(10, "Ended", 1, [[C, 1, 1]], to=NOW - 60, w=8391), quest(11, "Party too", 40, [[D, 1, 1]], to=NOW + 86400, w=8391), quest(12, "Rare", 30, [[E, 1, .25]], runs=40),
     quest(13, "Vault", 40, [[1, 1000000, 2]], w=1002, day=[1, 2]), quest(14, "Six AP", 6, [[F, 1, .1]]), quest(15, "Forty AP", 40, [[F, 1, .6]])]
FILE = {"v": 1, "items": {"1": ["QP", "", "qp", 0]}, "q": Q}
ID = {q["n"]: q["id"] for q in Q}

with sync_playwright() as p:
    b = p.chromium.launch()
    down = [False]
    def page(w=1440, h=900, init=""):
        ctx = b.new_context(viewport={"width": w, "height": h})
        ctx.add_init_script(f"localStorage.setItem('{KEY}:intro','1');localStorage.setItem('{KEY}:news','9.9.9');window.__qstNow={NOW};" + init)
        pg = ctx.new_page(); pg.set_default_timeout(8000); pg.on("pageerror", lambda e: errs.append(str(e)))
        pg.route(re.compile("^https://"), lambda r: r.fulfill(path=f"{sp}/ph_face.png", content_type="image/png") if "static.atlasacademy.io" in r.request.url else r.abort())
        pg.route(re.compile("/data/quests"), lambda r: r.abort() if down[0] else r.fulfill(json=FILE, headers={"Access-Control-Allow-Origin": "*"}))
        return pg
    pg = page(); pg.goto(SEEDED + "#materials"); pg.wait_for_selector(".fm-d")
    plan = lambda need, **s: pg.evaluate("([n, s]) => window.__fgiFarm.plan(n, s)", [{str(k): v for k, v in need.items()}, s])
    runs = lambda r: {x["q"]: x["n"] for x in r["runs"]}

    # ---------- the sums ----------
    r = plan({A: 10, B: 10})
    check(f"one quest that drops both beats the best one for each ({runs(r)}, {r['ap']} AP)", runs(r) == {ID["Both"]: 20} and r["ap"] == 400)
    check("by itself each has its own best quest, at 30 AP apiece", [(x["k"], x["q"], x["n"], x["ap"]) for x in r["one"]] == [(str(A), ID["Only A"], 20, 300), (str(B), ID["Only B"], 20, 300)])
    r = plan({A: 20, B: 10})
    check(f"and the rest of one goes where that's cheapest ({runs(r)})", runs(r) == {ID["Both"]: 20, ID["Only A"]: 20} and r["ap"] == 700)
    used = {q for n in ({A: 50}, {A: 3, B: 7}) for q in runs(plan(n))}
    check("never a first clear, a raid or a handful of recorded runs", not used & {ID["First clear"], ID["Raid"], ID["Lucky few"]})
    r = plan({E: 1}); check("a handful is still better than nothing when nothing else drops it", runs(r) == {ID["Rare"]: 4})
    check("Storm Pod quests only when asked for", runs(plan({A: 10, B: 10}, pod=True)) == {ID["Pod"]: 10})
    r = plan({C: 100}); check(f"an event gets no more runs than the AP before it closes, 288 in a day ({runs(r)})", r["runs"][0]["q"] == ID["Party"] and runs(r) in ({ID["Party"]: 7, ID["Later chapter"]: 186}, {ID["Party"]: 6, ID["Later chapter"]: 188}))
    # (both cost 40 AP for one, so which goes first doesn't matter for the AP)
    check("by itself, one that closes too soon isn't the answer", plan({C: 100})["one"][0]["q"] == ID["Later chapter"])
    check("without event quests it isn't there at all, nor one that's over", runs(plan({C: 10}, ev=False)) == {ID["Later chapter"]: 20})
    r = plan({D: 100, A: 1}); check("what only the event drops, and too late for: said, and the rest goes on", r["late"] == [str(D)] and runs(r) == {ID["Only A"]: 2})
    r = plan({6999: 3, A: 1}); check("what no quest drops: said", r["none"] == ["6999"] and runs(r) == {ID["Only A"]: 2})
    r = plan({"qp": 4010000, A: 10, B: 10}); check(f"QP last: what the runs bring is taken off ({r['qp']})", r["qp"]["got"] == 20000 and r["qp"]["q"] == ID["Vault"] and r["qp"]["n"] == 2 and runs(r) == {ID["Both"]: 20})
    check("fewer runs: a bigger quest over ten times as many small ones", runs(plan({F: 6})) == {ID["Six AP"]: 60} and runs(plan({F: 6}, by="few")) == {ID["Forty AP"]: 10})
    # against trying everything
    bad = []
    for i, (na, nb) in enumerate(itertools.product((1, 2, 3, 5), repeat=2)):
        best = min(20 * x + 15 * y + 15 * z for x in range(12) for y in range(12) for z in range(12) if .5 * (x + y) >= na and .5 * (x + z) >= nb)
        got = plan({A: na, B: nb})["ap"]
        if got != best: bad.append((na, nb, got, best))
    check(f"the least AP there is, against trying every combination ({bad})", not bad)
    lp = pg.evaluate("window.__fgiFarm.lp([3, 2, 4], [{a: [1, 1, 2], b: 4}, {a: [2, 0, 1], b: 3}, {a: [-1, 0, 0], b: -1}])")
    check(f"the solver, with a limit in it ({lp})", abs(3 * lp[0] + 2 * lp[1] + 4 * lp[2] - 26 / 3) < 1e-6)
    check("and it says so when it can't be done", pg.evaluate("window.__fgiFarm.lp([1], [{a: [1], b: 4}, {a: [-1], b: -1}])") is None)

    # ---------- the Materials page ----------
    check("closed on the Materials page until you open it", pg.locator('[data-farm="mat"] .fm-d[open]').count() == 0 and pg.locator(".fm-row").count() == 0)
    pg.click('[data-farm="mat"] summary'); pg.wait_for_selector('[data-farm="mat"] .fm-row')
    t = pg.locator('[data-farm="mat"]').inner_text()
    check("then the quests, their runs and the AP in all", "AP" in pg.locator(".fm-sum").inner_text() and "Both" in t and "No quest here drops" in t)

    # ---------- the Planner ----------
    pg = page(); pg.goto(SEEDED + "#servants"); pg.wait_for_timeout(900)
    s = pg.evaluate("window.__fgiMaterials.planSkills10()"); need = pg.evaluate("window.__fgiMaterials.needs()")
    # everything it needs is there, but for 10 of one material, which two of the quests are made to drop
    k = next(x for x in need if x != "qp" and int(x) < 6900 and need[x] >= 10)
    Q[0]["d"] = [[int(k), 1, .5]]; Q[1]["d"] = [[int(k), 1, .25]]
    for x in need: pg.evaluate("([k, v]) => window.__fgiMaterials.put(k, v)", [x, need[x] - (10 if x == k else 0)])
    pg.evaluate("(id) => document.querySelector(`[data-action='select'][data-id='${id}']`).click()", s["id"]); pg.wait_for_timeout(400)
    pg.evaluate("document.querySelector('#dossier details.pl').open = true"); pg.wait_for_selector('#dossier [data-farm="one"] .fm-row')
    one = pg.locator('#dossier [data-farm="one"]'); t = one.inner_text()
    check(f"the Planner: 10 short, so 20 runs for 400 AP ({pg.locator('.fm-x').first.inner_text()!r})", "20×" in t and "400 AP" in t and "Both" in t and one.locator(".fm-row").count() == 1)
    pg.fill(f'#dossier .pl-tb [data-ev-have="{k}"]', str(need[k] - 5)); pg.wait_for_timeout(500)
    check("typing what you have changes it, without losing the field", "10×" in one.inner_text() and pg.evaluate("document.activeElement.matches('[data-ev-have]')"))
    pg.click('#dossier [data-farm-by="one"]'); pg.wait_for_timeout(150)
    check("One by one, kept with your material settings", "by itself" in one.inner_text() and pg.evaluate(f"JSON.parse(localStorage.getItem('{KEY}:event')).farm.by") == "one" and pg.evaluate("document.activeElement.dataset.farmBy") == "one")
    pg.click('#dossier [data-farm-by="all"]'); pg.click('#dossier [data-action="pl-view"][data-v="all"]'); pg.wait_for_selector('#dossier [data-farm="all"] .fm-row')
    check("All plans has it too", "10×" in pg.locator('#dossier [data-farm="all"]').inner_text())
    pg.fill(f'#dossier .pl-tb [data-ev-have="{k}"]', str(need[k])); pg.wait_for_timeout(500)
    check("and it goes when you're short on nothing", pg.locator("#dossier .fm-d").count() == 0)
    pg.fill(f'#dossier .pl-tb [data-ev-have="{k}"]', "0"); pg.wait_for_selector("#dossier .fm-q a"); pg.click("#dossier .fm-q a")
    check("a quest opens its page", pg.evaluate("location.hash") == f"#quest/{ID['Both']}")

    # ---------- your place in the story ----------
    Q[0]["d"] = [[A, 1, .5], [B, 1, .5]]
    pg = page(init=f"localStorage.setItem('{KEY}:story', JSON.stringify({{pos: {{w: 204, q: 0, ph: 0}}}}));")
    pg.goto(SEEDED + "#materials"); pg.click('[data-farm="mat"] summary'); pg.wait_for_selector(".fm-row")
    check("with a place on the Story page, chapters past it are left out", runs(plan({A: 10, B: 10}, far=False)) == {ID["Both"]: 20} and ID["Later chapter"] not in runs(plan({C: 100}, far=False, ev=False)) and not plan({A: 1}, far=False, pod=True)["runs"][0]["q"] == ID["Pod"])
    check("unless you tick them", "Chapters past Salem" in pg.locator(".fm-tools").inner_text() and ID["Later chapter"] in runs(plan({C: 100}, far=True)))

    # ---------- a phone, and no connection ----------
    down[0] = True; pg = page(390, 844); pg.goto(SEEDED + "#materials"); pg.click('[data-farm="mat"] summary'); pg.wait_for_selector("[data-farm-retry]")
    down[0] = False; pg.click("[data-farm-retry]"); pg.wait_for_selector(".fm-row")
    check("without the quests it says so, and Try again works", True)
    w = pg.evaluate("[document.documentElement.scrollWidth, ...[...document.querySelectorAll('.fm-d *')].map((e) => e.getBoundingClientRect().right)]")
    check(f"nothing sticks out on a phone ({max(w):.0f})", max(w) <= 390)
    b.close()
print("errors:", errs)
sys.exit(1 if fails or errs else 0)
