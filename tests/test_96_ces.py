import os
# 0.99.5: the Craft Essence collection (94-ces.js): the page, copies with limit breaks and levels, their stats, Bond
# Craft Essences, backups, the JP Chaldea's own, and two collections into one. Syncing: tests/api/test_hosted_ces.py.
import json, re, sys
from playwright.sync_api import sync_playwright
sp = sys.argv[1]; URL = os.environ.get("FGI_URL") or "file://" + sp
SEEDED = f"{URL}/_seeded.html"
errs, fails = [], []
def check(label, ok):
    print(("PASS " if ok else "FAIL ") + label)
    if not ok: fails.append(label)
KEY = "spirit-origin-list:v1"
INIT = f"localStorage.setItem('{KEY}:intro','1');localStorage.setItem('{KEY}:news','9.9.9');"
AD = open(f"{sp}/atlas_data.js", encoding="utf-8").read()
CES = json.loads(re.search(r"^const ATLAS_C = (.*?);?$", AD, re.M).group(1))
def page(b, w=1440, h=900, **k):
    ctx = b.new_context(viewport={"width": w, "height": h}, accept_downloads=True, **k); ctx.add_init_script(INIT)
    pg = ctx.new_page(); pg.on("pageerror", lambda e: errs.append(str(e)))
    pg.route("https://**", lambda r: r.fulfill(path=f"{sp}/ph_face.png", content_type="image/png") if "static.atlasacademy.io" in r.request.url else r.abort())
    return ctx, pg
kept = lambda pg: pg.evaluate(f"(JSON.parse(localStorage.getItem('{KEY}:ces') || '{{}}').c) || {{}}")
tile = lambda no: f'#ces [data-ces-no="{no}"]'
def find(pg, q): pg.fill("#ces [data-ces-q]", q); pg.wait_for_timeout(350)
def undo(pg): pg.evaluate("document.querySelector('#toast .toast-btn').click()"); pg.wait_for_timeout(200)

with sync_playwright() as p:
    b = p.chromium.launch()
    ctx, pg = page(b)
    pg.goto(SEEDED + "#ces"); pg.wait_for_timeout(1500)
    tabs = pg.evaluate("[...document.querySelectorAll('.tabs .tab')].map((t) => t.dataset.tab)")
    check(f"Craft Essences is a page of its own, after Servants ({tabs[:3]})", tabs[1:3] == ["servants", "ces"] and pg.locator("#tab-ces").get_attribute("aria-selected") == "true" and pg.locator("#view-ces").is_visible())
    alln = pg.evaluate("window.__fgiCes.all()")
    exp = [c["no"] for c in CES if c["f"] == "X"]
    check(f"every Craft Essence but the EXP cards ({len(alln)} of {len(CES)})", len(alln) > 1900 and exp and not set(alln) & set(exp) and 34 in alln)
    roster = pg.evaluate(f"localStorage.getItem('{KEY}')")

    # ---------- copies ----------
    find(pg, "kaleidoscope")
    for _ in range(3): pg.click(tile(34) + " [data-ces-add]")
    check(f"+ adds a copy each time ({kept(pg)})", kept(pg) == {"34": [[0, 1, 3]]} and pg.locator(tile(34) + " .ces-step b").inner_text() == "3")
    check("the button keeps the focus", pg.evaluate("document.activeElement.dataset.cesAdd") == "34")
    check("the count at the top follows", "You have 1 of" in pg.locator(".ces-lead").inner_text() and "3 copies" in pg.locator(".ces-lead").inner_text())
    pg.click(tile(34) + " [data-ces-sub]")
    check("− takes one away", kept(pg) == {"34": [[0, 1, 2]]})

    # ---------- limit breaks and level, on its window ----------
    pg.click(tile(34) + " .pc-card"); pg.wait_for_timeout(300)
    W = "#pc-dlg .cesw"
    pg.click(W + ' [data-cesw="lb"][data-v="4"]')
    check(f"a limit break changes one of the two copies ({kept(pg)})", kept(pg) == {"34": [[4, 1, 1], [0, 1, 1]]} and pg.locator(W + " li").count() == 2)
    pg.locator(W + ' [data-cesw="max"]').first.click()
    check(f"Max goes to the level cap, and the stats follow ({pg.locator(W + ' .cesw-at').first.inner_text()})", kept(pg)["34"][0] == [4, 100, 1] and "ATK 2,000" in pg.locator(W + " .cesw-at").first.inner_text())
    lv = pg.locator(W + " [data-cesw-lv]").nth(1)
    lv.fill("99"); lv.press("Enter"); pg.wait_for_timeout(100)
    check(f"a level can't pass its cap: 20 without limit breaks ({kept(pg)['34'][1]})", kept(pg)["34"][1] == [0, 20, 1])
    check("Atlas Academy's own numbers: ATK 803 at 21, 1,241 at 50, 1,983 at 99", [pg.evaluate(f"window.__fgiCes.at(34, {n}).atk") for n in (21, 50, 99)] == [803, 1241, 1983])
    check("no limit break that would use up a better copy", pg.locator(W + ' [data-cesw="burn"]').count() == 0)
    pg.locator(W + ' [data-cesw="more"]').nth(1).click(); pg.locator(W + ' [data-cesw="burn"]').click(); pg.wait_for_timeout(100)
    check(f"a limit break with a spare copy uses it up ({kept(pg)})", kept(pg) == {"34": [[4, 100, 1], [1, 20, 1]]})
    undo(pg); check("Undo brings it back", kept(pg) == {"34": [[4, 100, 1], [0, 20, 2]]} and pg.locator(W + " li").count() == 2)
    pg.check(W + " [data-cesw-all]"); pg.locator(W + ' li').nth(1).locator('[data-v="2"]').click()
    check(f"or change all copies in a row together ({kept(pg)})", kept(pg)["34"] == [[4, 100, 1], [2, 20, 2]])
    pg.keyboard.press("Escape"); pg.wait_for_timeout(200)
    check("closing goes back to its tile, which says how good the best one is", pg.evaluate("document.activeElement.dataset.no") == "34" and pg.locator(tile(34) + " .ces-pips .on").count() == 4 and "Lv 100" in pg.locator(tile(34) + " .ces-best").inner_text())
    check(f"what other pages read: the best one ({pg.evaluate('window.__fgiCes.best(34)')})", pg.evaluate("window.__fgiCes.best(34)") == {"lb": 4, "lv": 100, "mlb": True, "hp": 0, "atk": 2000} and pg.evaluate("window.__fgiCes.best(35)") is None)

    # ---------- filters, and filling it in fast ----------
    find(pg, ""); pg.select_option('#ces [data-ces-f="r"]', "1"); pg.click('#ces [data-ces-k="N"]'); pg.wait_for_timeout(200)
    ones = [c["no"] for c in CES if c["r"] == 1 and c["f"] == "N"]
    check(f"one kind and rarity ({pg.locator('#ces .ces-t').count()})", pg.locator("#ces .ces-t").count() == len(ones))
    pg.select_option('#ces [data-ces-f="fresh"]', "max"); pg.click("#ces [data-ces-all]"); pg.wait_for_timeout(200)
    check("I have all of these: one copy each, finished when that's what + adds", all(kept(pg).get(str(n)) == [[4, 50, 1]] for n in ones))
    undo(pg); check("Undo takes just those out", list(kept(pg)) == ["34"])
    pg.select_option('#ces [data-ces-f="r"]', "0"); pg.click('#ces [data-ces-k=""]'); pg.click('#ces [data-ces-show="own"]'); pg.wait_for_timeout(200)
    check("Yours shows only yours", pg.locator("#ces .ces-t").count() == 1)
    pg.click('#ces [data-ces-show=""]'); pg.wait_for_timeout(200)

    # ---------- Bond Craft Essences ----------
    bond = [c for c in CES if c["f"] == "B"]
    check("a Bond Craft Essence counts copies only", pg.evaluate(f"window.__fgiCes.flat({bond[0]['no']})") and not pg.evaluate("window.__fgiCes.flat(34)"))
    pg.evaluate("(k) => { const d = JSON.parse(localStorage.getItem(k)); d.servants.filter((s) => !s.wish).slice(0, 3).forEach((s) => { s.bond = 10; }); localStorage.setItem(k, JSON.stringify(d)); }", KEY); pg.reload(); pg.wait_for_timeout(1300); roster = pg.evaluate(f"localStorage.getItem('{KEY}')")
    n = pg.locator("#ces [data-ces-bond]").count()
    if n: pg.click("#ces [data-ces-bond]"); pg.wait_for_timeout(200)
    check(f"servants at Bond 10 add theirs in one press ({len(kept(pg)) - 1})", n == 1 and len(kept(pg)) > 1 and pg.locator("#ces [data-ces-bond]").count() == 0)
    have = kept(pg)
    pg.reload(); pg.wait_for_timeout(1300)
    check("all of it is there after a reload, and the roster wasn't touched", kept(pg) == have and pg.evaluate(f"JSON.stringify(JSON.parse(localStorage.getItem('{KEY}')).servants)") == json.dumps(json.loads(roster)["servants"], ensure_ascii=False, separators=(",", ":")))

    # ---------- Past Chaldea ----------
    pg.click("#tab-past"); pg.wait_for_timeout(300); pg.click('[data-action="pc-view"][data-v="ces"]'); pg.fill('[data-pc-q="cq"]', "kaleidoscope"); pg.wait_for_timeout(400)
    check("Past Chaldea marks it", pg.locator('#past [data-action="ce-open"][data-no="34"] .pc-tag').inner_text().upper() == "MLB")
    pg.evaluate(f"document.querySelector('#past [data-action=\"ce-open\"]').dataset.no = '{exp[0]}'"); pg.locator('#past [data-action="ce-open"]').first.click(); pg.wait_for_timeout(200)
    check("an EXP card has no copies to fill in", pg.locator("#pc-dlg .pcd-info").count() == 1 and pg.locator(W).count() == 0)
    pg.keyboard.press("Escape")

    # ---------- backup, import, undo ----------
    with pg.expect_download() as d: pg.evaluate("(() => { const b = document.createElement('button'); b.dataset.action = 'export'; document.body.append(b); b.click(); b.remove(); })()")
    f = f"{sp}/ces-backup.json"; d.value.save_as(f); bk = json.load(open(f, encoding="utf-8"))
    check("a backup has the collection", bk["settings"].get("ces") == have)
    pg.evaluate("""(k) => localStorage.setItem(k, JSON.stringify({c: {"34": [[0, 1, 1]], "40": [[0, 5, 1]]}}))""", KEY + ":ces"); now = kept(pg)
    bk["settings"]["ces"]["35"] = [[9, 500, 2], "x", [1, 1, 0]]; bk["settings"]["ces"]["<b>"] = [[1, 1, 1]]; json.dump(bk, open(f, "w", encoding="utf-8"))
    pg.locator('input[type="file"][accept*="json"]').first.set_input_files(f); pg.wait_for_timeout(500)
    pg.evaluate("document.querySelector('#notice .btn.primary, #notice [data-action=\"import-go\"]').click()"); pg.wait_for_timeout(1500)
    got = kept(pg)
    check(f"importing it: the backup's copies win, others stay, nonsense is cut down or left out ({got.get('34')}, {got.get('40')}, {got.get('35')})", got["34"] == have["34"] and got["40"] == [[0, 5, 1]] and got["35"][0][0] == 4 and len(got["35"]) == 1 and "<b>" not in got)
    pg.evaluate("[...document.querySelectorAll('#notice button')].find((b) => /undo/i.test(b.textContent)).click()"); pg.wait_for_timeout(800)
    check("Undo import puts the collection back too", kept(pg) == now)
    m = json.loads(pg.evaluate("""window.__fgiCes.merge('{"c":{"34":[[0,1,1]],"40":[[1,1,1]]}}', '{"c":{"34":[[4,100,2]]}}')"""))
    check("combining two: everything from both, the account's copies where both have one", m == {"c": {"34": [[4, 100, 2]], "40": [[1, 1, 1]]}})

    # ---------- the JP Chaldea ----------
    pg.evaluate(f"localStorage.setItem('{KEY}:region', 'jp')"); pg.goto(SEEDED + "?jp#ces"); pg.wait_for_timeout(3000)
    check("the JP Chaldea starts with a collection of its own, and JP has more of them", pg.evaluate("window.__fgiCes.get()") == {} and len(pg.evaluate("window.__fgiCes.all()")) > len(alln))
    find(pg, "kaleidoscope"); pg.click(tile(34) + " [data-ces-add]")
    raw = pg.evaluate("Object.keys(localStorage).filter((k) => k.endsWith(':ces'))")
    check(f"kept apart from NA's ({raw})", f"{KEY}:jp:ces" in raw and f"{KEY}:ces" in raw)
    ctx.close()

    # ---------- a phone ----------
    ctx, pg = page(b, 390, 844, is_mobile=True, has_touch=True)
    pg.goto(SEEDED + "#ces"); pg.wait_for_timeout(1500)
    wide = lambda: pg.evaluate("document.documentElement.scrollWidth")
    pg.locator("#ces [data-ces-add]").first.tap(); bb = pg.locator("#ces [data-ces-add]").first.bounding_box(); no = list(kept(pg))[0]
    st = pg.locator("#ces .ces-t").first.bounding_box()
    check(f"phone: it fits, and + is big enough to press ({wide()}, {bb['width']:.0f}, {st['width']:.0f})", wide() <= 390 and bb["width"] >= 36 and bb["x"] + bb["width"] <= st["x"] + st["width"] + 1)
    pg.locator(f"{tile(no)} .pc-card").tap(); pg.wait_for_timeout(300)
    bw = pg.locator("#pc-dlg .cesw").bounding_box()
    check("phone: the copies fit their window", bw["x"] >= 0 and bw["x"] + bw["width"] <= 390 and pg.evaluate("(() => { const e = document.querySelector('.cesw'); return e.scrollWidth <= e.clientWidth; })()"))
    b.close()
print("errors", errs)
print("ALL PASSED" if not fails and not errs else f"FAILED {len(fails)}: {fails} errors {errs}")
