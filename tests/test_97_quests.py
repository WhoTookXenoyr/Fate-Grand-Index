import os
# The quest pages (95-quests.js, item 25): the list with its filters, a quest's waves, drops and who fits, every other battle
# from Atlas Academy, Battle, Back and Forward; and our record of a quest, the page's against the tool's. Everything comes from
# tests/fixtures/quests.json.gz: a few of Atlas Academy's answers ("raw") and a small quests file ("file").
import gzip, json, re, sys
from playwright.sync_api import sync_playwright
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(ROOT, "tools")); sys.dont_write_bytecode = True
import fetch_quests
sp = sys.argv[1]; URL = os.environ.get("FGI_URL") or "file://" + sp
SEEDED = f"{URL}/_seeded.html"
errs, fails = [], []
def check(label, ok):
    print(("PASS " if ok else "FAIL ") + label)
    if not ok: fails.append(label)
KEY = "spirit-origin-list:v1"
SAT = 1798869600  # 2 Jan 2027, 06:00 UTC, a Saturday
FX = json.load(gzip.open(os.path.join(ROOT, "tests", "fixtures", "quests.json.gz")))
RAW, FILE = FX["raw"], FX["file"]
LIVE = next(d for r, d in RAW if r == "JP")  # not in the small file, so the page has to ask for it
LIVE["drops"].append({"type": "item", "objectId": 99999901, "num": 2, "dropCount": 50, "runs": 100, "dropExpected": .5})  # something no page or file knows by name
asked = []
def page(b, w=1440, h=900, now=SAT, down=False, noitems=False, init=""):
    ctx = b.new_context(viewport={"width": w, "height": h})
    ctx.add_init_script(f"localStorage.setItem('{KEY}:intro','1');localStorage.setItem('{KEY}:news','9.9.9');window.__qstNow={now};" + init)
    pg = ctx.new_page(); pg.set_default_timeout(8000); pg.on("pageerror", lambda e: errs.append(str(e)))
    def web(r):
        u = r.request.url.split("?")[0]
        if "static.atlasacademy.io" in u: return r.fulfill(path=f"{sp}/ph_face.png", content_type="image/png")
        if "api.atlasacademy.io" in u and f"/quest/{LIVE['id']}" in u:
            asked.append(u); d = LIVE if u.endswith(f"/{LIVE['phase']}") else {"id": LIVE["id"], "name": LIVE["name"], "phasesWithEnemies": [LIVE["phase"]]}
            return r.fulfill(json=d, headers={"Access-Control-Allow-Origin": "*"})
        if u.endswith("/nice_item.json") and not noitems: return r.fulfill(json=[{"id": x["objectId"], "name": f"Thing {x['objectId']}", "icon": "", "type": "skillLvUp"} for x in LIVE["drops"]], headers={"Access-Control-Allow-Origin": "*"})
        return r.abort()
    pg.route(re.compile("^https://"), web)  # (newer Playwrights don't match "https://**")
    pg.route("**/data/quests*", lambda r: r.abort() if down else r.fulfill(json=FILE, headers={"Access-Control-Allow-Origin": "*"}))
    pg.route("**/data/quests/*", lambda r: r.abort() if down else r.fulfill(json=FILE, headers={"Access-Control-Allow-Origin": "*"}))
    return ctx, pg
def near(a, b):
    if isinstance(a, dict): return isinstance(b, dict) and a.keys() == b.keys() and all(near(a[k], b[k]) for k in a)
    if isinstance(a, list): return isinstance(b, list) and len(a) == len(b) and all(map(near, a, b))
    return abs(a - b) < 2e-4 if isinstance(a, (int, float)) and isinstance(b, (int, float)) else a == b
BY = {q["id"]: q for q in FILE["q"]}
rows = lambda pg: [int(x) for x in pg.evaluate("[...document.querySelectorAll('#qst-results .qst-row')].map((a) => a.dataset.qst)")]
at = lambda pg: pg.evaluate("location.hash")

with sync_playwright() as p:
    b = p.chromium.launch()
    ctx, pg = page(b)
    pg.goto(SEEDED + "#quests"); pg.wait_for_selector("#quests .qst-g")

    # ---------- the same record from the tool and from the page ----------
    for r, d in RAW:
        a, c = fetch_quests.small(d), pg.evaluate("(d) => window.__fgiQuests.small(d)", d)
        check(f"{r} {d['id']}: the page reads Atlas Academy's answer as tools/fetch_quests.py does", near(a, c) and len(a["st"]) > 0)
    call = [e for r, d in RAW for w in fetch_quests.small(d)["st"] for e in w.get("call", [])]
    bars = [e for r, d in RAW for w in fetch_quests.small(d)["st"] for e in w["e"] if "bars" in e]
    check(f"with HP bars after a break and enemies called in ({len(bars)}, {len(call)})", bars and call)

    # ---------- the list ----------
    check("a page of its own, after Story", pg.locator("#tab-quests").get_attribute("aria-selected") == "true" and pg.evaluate("document.getElementById('tab-quests').previousElementSibling.id") == "tab-story")
    heads = pg.locator("#qst-results summary b").all_inner_texts()
    check(f"the event that's on first, then Ordeal Call and the dailies, Advanced Quests, chapters newest first ({heads})", "Christmas" in heads[0] and heads[1:] == ["Ordeal Call", "Daily Quests", "Advanced Quests", "Salem", "Fuyuki", "Memorial battles"])
    check("only the first is open, and closed groups have no rows in the page yet", rows(pg) == [94139007, 94139009])
    pg.locator("#qst-results summary").nth(2).click(); pg.wait_for_timeout(150)
    day = pg.locator('.qst-g[data-g="1002"]')
    check("a daily quest says it's open today (a Saturday)", day.locator(".qst-row").count() == 2 and day.locator(".qst-tag.on").count() == 2)
    pg.fill("#quests .qst-q", "shantak"); pg.wait_for_timeout(350)
    check(f"finds a quest by an enemy in it ({rows(pg)})", rows(pg) == [93020403])
    check("typing keeps the cursor in the field", pg.evaluate("document.activeElement.matches('.qst-q')"))
    pg.fill("#quests .qst-q", "zzzz"); pg.wait_for_timeout(350)
    check("and says so when nothing matches", "No quest" in pg.locator("#qst-results").inner_text())
    pg.click("#quests [data-qst-clear]"); pg.select_option('#quests [data-qst-f="cls"]', "Lancer"); pg.wait_for_timeout(150)
    check(f"by enemy class ({rows(pg)})", set(rows(pg)) == {i for i, q in BY.items() if "lancer" in q["cls"]})
    pg.click("#quests [data-qst-clear]")
    # the gems two quests drop: the cheapest one comes first
    drop = lambda q, i: sum(n * x for k, n, x in q["d"] if k == i)
    shared = next(i for i in {x[0] for q in BY.values() for x in q["d"]} if i > 1 and FILE["items"][str(i)][2] not in ("exp", "ce") and sum(1 for q in BY.values() if drop(q, i) and not q.get("once")) > 1)
    pg.select_option('#quests [data-qst-f="drop"]', str(shared)); pg.wait_for_timeout(150)
    want = sorted((i for i, q in BY.items() if drop(q, shared) and not q.get("once")), key=lambda i: BY[i]["ap"] / drop(BY[i], shared))
    check(f"by what drops, the least AP for one first ({rows(pg)})", rows(pg) == want and "AP each" in pg.locator(".qst-pick").first.inner_text())
    pg.click("#quests [data-qst-clear]")

    # ---------- one quest ----------
    pg.evaluate("document.querySelector('#qst-results .qst-g:first-child').open = true"); pg.wait_for_timeout(150)
    pg.click('#quests [data-qst="94139007"]'); pg.wait_for_selector(".qst-waves")
    q = BY[94139007]; t = pg.locator("#quests").inner_text(); hp = sum(e["hp"] for w in q["st"] for e in w["e"])
    check(f"its address, name, AP and the HP of all its enemies ({hp:,})", at(pg) == "#quest/94139007" and q["n"] in t and "40 AP" in t and f"{hp:,}" in t)
    check("every wave with every enemy's HP", pg.locator(".qst-waves .st-en").count() == 9 and all(f"{e['hp']:,}" in t for w in q["st"] for e in w["e"]))
    check("who's strong here: nothing that Lancers resist", "Saber" in pg.locator(".qst-good").inner_text() and "Archer" not in pg.locator(".qst-good").inner_text())
    d1 = pg.evaluate("window.__fgiQuests.drops(94139007)")
    check(f"drops with averages ({len(d1)})", pg.locator(".qst-drops li").count() == len(d1) and all(abs(x["avg"] - sum(n * r for k, n, r in q["d"] if str(k) == x["k"])) < 1e-6 for x in d1 if x["k"].isdigit()))
    f = pg.evaluate("window.__fgiQuests.fit(94139007)")
    check(f"who fits: whole-wave NPs and the toughest enemy apart ({len(f['farm'])}, {len(f['boss'])}, {f['big']})", f["farm"] and f["boss"] and f["big"] == max((e for w in q["st"] for e in w["e"]), key=lambda e: e["hp"])["n"] and not {x["n"] for x in f["farm"]} & {x["n"] for x in f["boss"]})
    check("best first, a number for every wave", all(len(x["w"]) == 3 for x in f["farm"]) and [x["need"] for x in f["boss"]] == sorted(x["need"] for x in f["boss"]) and pg.locator(".qst-sv").count() == min(6, len(f["farm"])) + min(6, len(f["boss"])))
    sid = pg.locator(".qst-fits > div").last.locator(".qst-sv").first.get_attribute("data-id")
    r = [pg.evaluate("([id, on]) => window.__fgiQuests.worn(94139007, id, on)", [sid, on]) for on in (False, True)]
    check(f"another Craft Essence counts at once ({r})", r[1] > r[0] > 0)
    pg.click("#quests [data-qst-battle]"); pg.wait_for_timeout(400)
    check("Try it in Battle takes its enemies there", at(pg) == "#battle" and q["n"] in pg.locator("#view-battle").inner_text())
    pg.go_back(); pg.wait_for_selector(".qst-waves"); ok = at(pg) == "#quest/94139007"
    pg.go_back(); pg.wait_for_selector("#qst-results"); ok = ok and at(pg) == "#quests"
    pg.go_forward(); pg.wait_for_selector(".qst-waves")
    check("Back and Forward go through them", ok and at(pg) == "#quest/94139007")
    pg.click("#quests [data-qst-back]"); check("All quests goes back to the list", at(pg) == "#quests" and pg.locator("#qst-results").count() == 1)
    ctx.close()

    # ---------- opened by address, and the ones that aren't in the file ----------
    ctx, pg = page(b, now=SAT + 2 * 86400)
    pg.goto(SEEDED + "#quest/94006801"); pg.wait_for_selector(".qst-waves"); t = pg.locator("#quests").inner_text()
    check("a daily says which days it's open, and not today on a Monday", "Open on Thursday and the weekend" in t and "That's today" not in t)
    check("and that its enemies change", "change from run to run" in t)
    pg.evaluate("location.hash = '#quest/94070802'"); pg.wait_for_function("document.querySelector('#quests h2')?.innerText.includes('CRUSH')"); t = pg.locator("#quests").inner_text()
    check("what drops once has no averages", "with the first clear" in t and pg.locator(".qst-avg").count() == 0)
    check("HP bars: the NP is measured against the first one", "in the first bar" in t and "one HP bar" in t)
    check("nothing was asked of Atlas Academy so far", not asked)
    pg.evaluate(f"location.hash = '#quest/{LIVE['id']}'"); pg.wait_for_selector(".qst-waves .st-en"); t = pg.locator("#quests").inner_text()
    check(f"a battle that isn't in the file comes from Atlas Academy ({len(asked)} asked)", len(asked) == 2 and f"{LIVE['stages'][0]['enemies'][0]['hp']:,}" in t)
    pg.reload(); pg.wait_for_selector(".qst-waves .st-en")
    check("once: after that it's kept", len(asked) == 2)
    check("with the names of what it drops", "Thing 99999901" in t and "Item " not in t)
    pg.evaluate("location.hash = '#quest/99999999'"); pg.wait_for_selector("#quests [data-qst-retry]")
    check("one that can't be had says so", "couldn't be loaded" in pg.locator("#quests").inner_text())
    ctx.close()

    # ---------- after the event, no file, phone and the looks ----------
    ctx, pg = page(b, now=1799035199 + 60); pg.goto(SEEDED + "#quests"); pg.wait_for_selector("#quests .qst-g")
    check("an event that's over leaves the list", "Christmas" not in pg.locator("#qst-results").inner_text()); ctx.close()
    ctx, pg = page(b, down=True); pg.goto(SEEDED + "#quests"); pg.wait_for_selector("#quests [data-qst-retry]")
    check("no quests file: a word and Try again", "couldn't be loaded" in pg.locator("#quests").inner_text()); ctx.close()
    ctx, pg = page(b, noitems=True); pg.goto(SEEDED + f"#quest/{LIVE['id']}"); pg.wait_for_selector(".qst-waves .st-en")
    check("names that can't be had don't hold up the waves", "Item 99999901" in pg.locator("#quests").inner_text()); ctx.close()
    for h in ("#quests", "#quest/94139009"):
        ctx, pg = page(b, 360, 780); pg.goto(SEEDED + h); pg.wait_for_selector("#quests .qst-g, #quests .qst-waves"); pg.evaluate("document.querySelectorAll('.qst-g').forEach((d) => { d.open = true; })"); pg.wait_for_timeout(300)
        check(f"fits a phone ({h})", pg.evaluate("document.documentElement.scrollWidth <= innerWidth && [...document.querySelectorAll('#quests *')].every((e) => e.getBoundingClientRect().right <= innerWidth + 1)")); ctx.close()
    b.close()
print("errors:", errs)
if errs or fails: print("FAILED:", fails); sys.exit(1)
