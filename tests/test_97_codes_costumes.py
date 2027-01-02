import os
# Counting your Command Codes (64-command-codes.js) and ticking your costumes (95-costumes.js): both pages, a servant's own
# page, backups, the JP Chaldea's own, two browsers into one, and a phone. Syncing: tests/api/test_hosted_codes.py.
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
at = lambda n: json.loads(re.search(r"^const " + n + r" = (.*?);?$", AD, re.M).group(1))
CC, SV = at("ATLAS_CC"), at("ATLAS_S")
NCOS = sum(len(s.get("cs") or []) for s in SV)
def page(b, w=1440, h=900, **k):
    ctx = b.new_context(viewport={"width": w, "height": h}, accept_downloads=True, **k); ctx.add_init_script(INIT)
    pg = ctx.new_page(); pg.on("pageerror", lambda e: errs.append(str(e)))
    pg.route("https://**", lambda r: r.fulfill(path=f"{sp}/ph_face.png", content_type="image/png") if "static.atlasacademy.io" in r.request.url else r.abort())
    return ctx, pg
cc = lambda pg: pg.evaluate(f"JSON.parse(localStorage.getItem('{KEY}:cc') || '{{}}')")
cos = lambda pg: pg.evaluate(f"(JSON.parse(localStorage.getItem('{KEY}:costumes') || '{{}}').o) || []")
card = lambda no: f'#codes .cc-card[data-cc="{no}"]'
tick = lambda i: f'#costumes [data-cst-tick="{i}"]'
def undo(pg): pg.evaluate("document.querySelector('#toast .toast-btn').click()"); pg.wait_for_timeout(200)

with sync_playwright() as p:
    b = p.chromium.launch()
    ctx, pg = page(b)
    pg.goto(SEEDED + "#codes"); pg.wait_for_timeout(1500)
    roster = pg.evaluate(f"JSON.stringify(JSON.parse(localStorage.getItem('{KEY}')).servants)")

    # ---------- Command Codes ----------
    check("with nothing counted, no code is greyed out", pg.locator("#codes .cc-grid.counted").count() == 0 and pg.locator("#codes .cc-card").count() == len(CC))
    pg.click(card(1) + " [data-ccp-add]"); pg.click(card(1) + " [data-ccp-add]"); pg.click(card(3) + " [data-ccp-add]")
    lead = pg.locator("#codes .cc-lead").inner_text()
    check(f"+ adds a copy, and the count on top follows ({cc(pg).get('o')}, {lead[:60]})", cc(pg)["o"] == {"1": 2, "3": 1} and f"You have 2 of NA's {len(CC)} Command Codes: 3 copies" in lead)
    check("the button keeps the focus", pg.evaluate("document.activeElement.dataset.ccpAdd") == "3")
    pg.click(card(1) + " [data-ccp-sub]")
    check("− takes one away", cc(pg)["o"] == {"1": 1, "3": 1})
    ones = [c["no"] for c in CC if c["r"] == 1]
    pg.click('#codes [data-ccp-r="1"]'); pg.wait_for_timeout(200)
    check(f"a press on ★1 shows only those ({pg.locator('#codes .cc-card').count()})", pg.locator("#codes .cc-card").count() == len(ones) and pg.evaluate("document.activeElement.dataset.ccpR") == "1")
    pg.click('#codes [data-ccp-show="miss"]'); pg.wait_for_timeout(200)
    own1 = len({1, 3} & set(ones))
    check("Missing leaves out the ones you have", pg.locator("#codes .cc-card").count() == len(ones) - own1 and pg.locator(card(1)).count() == 0)
    pg.click("#codes [data-ccp-all]"); pg.wait_for_timeout(200)
    check("I have all of these", all(cc(pg)["o"].get(str(n)) for n in ones) and "No Command Code matches" in pg.locator("#codes .cc-none").inner_text())
    undo(pg); check("Undo takes just those out", cc(pg)["o"] == {"1": 1, "3": 1})
    pg.click('#codes [data-ccp-r="0"]'); pg.click('#codes [data-ccp-show="own"]'); pg.wait_for_timeout(200)
    check("Yours shows only yours", pg.locator("#codes .cc-card").count() == 2); pg.click('#codes [data-ccp-show=""]')

    # engraving counts by itself
    sid = pg.evaluate("window.__fgiBondIds ? '' : JSON.parse(localStorage.getItem('%s')).servants.find((s) => !s.wish && /Chulainn/.test(s.name)).id" % KEY)
    pg.evaluate("(id) => { __fgiCc.put(id, 0, 15); __fgiCc.put(id, 1, 15); }", sid); pg.wait_for_timeout(200)
    check(f"an engraved code is one you have ({cc(pg)['o']})", pg.evaluate("__fgiCc.have(15)") == 2 and "all engraved" in pg.locator(card(15) + " .cc-mine").inner_text() and pg.locator(card(15) + " [data-ccp-sub]").is_disabled())
    pg.evaluate("(id) => { __fgiCc.put(id, 0, 0); __fgiCc.put(id, 1, 0); }", sid); pg.wait_for_timeout(200)
    check("taken off the card, it's still yours, and can be taken away", pg.evaluate("__fgiCc.have(15)") == 2 and pg.locator(card(15) + " [data-ccp-sub]").is_enabled())
    pg.evaluate("location.hash = '#servants'"); pg.wait_for_timeout(500)
    pg.evaluate("(id) => { const b = document.createElement('button'); b.dataset.action = 'goto'; b.dataset.id = id; document.body.append(b); b.click(); b.remove(); }", sid); pg.wait_for_timeout(700)
    pg.click('#dossier [data-cc-slot="0"]'); pg.wait_for_timeout(300)
    got = pg.evaluate("[...document.querySelectorAll('#dossier .cc-opt')].slice(0, 4).map((o) => [Number(o.dataset.ccPut), (o.querySelector('.cc-yours') || {}).textContent || ''])")
    check(f"on a servant's card, the ones you have come first ({got})", {x[0] for x in got[:3]} == {1, 3, 15} and dict(got)[15] == "yours, 2 free" and dict(got)[1] == "yours" and got[3][1] == "")
    pg.click('#dossier [data-cc-put="40"]'); pg.wait_for_timeout(300); check("engraving one you hadn't counted adds it", cc(pg)["o"].get("40") == 1)
    undo(pg); check("and Undo takes it out again", "40" not in cc(pg)["o"] and not cc(pg)["s"].get(sid))

    # ---------- costumes ----------
    pg.evaluate("location.hash = '#costumes'"); pg.wait_for_timeout(900)
    allc = pg.evaluate("__fgiCostumes.all()"); mash = [c[0] for c in allc if c[1] == 1]
    check(f"every costume has a tile, each with its own id ({len(allc)})", len(allc) == NCOS == len({c[0] for c in allc}) == pg.locator("#costumes .cst-t").count() and len(mash) == 5)
    check("nothing is ticked by itself, or greyed out", cos(pg) == [] and pg.locator("#costumes .cst-grid.counted, #costumes .cst-t.own").count() == 0)
    pg.click(tick(mash[0])); pg.click(tick(mash[1])); pg.click(tick(mash[1]))
    check(f"a press ticks one, another takes it back ({cos(pg)})", cos(pg) == [mash[0]] and pg.get_attribute(tick(mash[0]), "aria-pressed") == "true" and f"You have 1 of NA's {NCOS} costumes" in pg.locator("#costumes .ces-lead").inner_text())
    pg.fill("#costumes [data-cst-q]", "mash"); pg.wait_for_timeout(300); pg.click('#costumes [data-cst-show="miss"]'); pg.wait_for_timeout(200)
    check("search and Missing together", pg.locator("#costumes .cst-t").count() == 4)
    pg.click("#costumes [data-cst-all]"); pg.wait_for_timeout(200); check("I have all of these", cos(pg) == sorted(mash))
    undo(pg); check("Undo", cos(pg) == [mash[0]])
    pg.fill("#costumes [data-cst-q]", ""); pg.click('#costumes [data-cst-show=""]'); pg.click('#costumes [data-cst-who="mine"]'); pg.wait_for_timeout(300)
    n, of = map(int, re.findall(r"\d+", pg.locator('#costumes [data-cst-who="mine"] span').inner_text()))
    check(f"only the servants you have ({n} of {of})", 0 < of < NCOS and pg.locator("#costumes .cst-t").count() == of)
    first = pg.locator("#costumes [data-cst-open]").first; cid = first.get_attribute("data-cst-open"); first.click(); pg.wait_for_timeout(300)
    check("its name opens it in Past Chaldea, on that picture", cid in pg.get_attribute("#pc-dlg .pcd-frame img", "src") and pg.locator('#pc-dlg .pcd-stages [aria-pressed="true"]').inner_text().startswith("Costume"))
    pg.keyboard.press("Escape"); pg.wait_for_timeout(200); check("closing goes back to it", pg.evaluate("document.activeElement.dataset.cstOpen") == cid)
    names = {s["n"]: [c[0] for c in allc if c[1] == s["no"]] for s in SV if s.get("cs")}
    own = pg.evaluate("(n) => JSON.parse(localStorage.getItem('%s')).servants.find((s) => !s.wish && n.includes(s.name))" % KEY, list(names))
    pg.evaluate("location.hash = '#servants'"); pg.wait_for_timeout(300)
    pg.evaluate("(id) => { const b = document.createElement('button'); b.dataset.action = 'goto'; b.dataset.id = id; document.body.append(b); b.click(); b.remove(); }", own["id"]); pg.wait_for_timeout(700)
    was, mine = cos(pg), names[own["name"]]; pg.click(f'#dossier [data-cst-tick="{mine[0]}"]'); h = pg.locator("#dossier .cst-sec h3").inner_text()
    check(f"the same ticks on {own['name']}'s own page ({h})", set(cos(pg)) ^ set(was) == {mine[0]} and f"1 of {len(mine)} yours" in h and pg.evaluate("document.querySelector('#dossier .cc-sec').nextElementSibling.classList.contains('cst-sec')"))
    check("the roster wasn't touched", pg.evaluate(f"JSON.stringify(JSON.parse(localStorage.getItem('{KEY}')).servants)") == roster)
    have_c, have_o = cos(pg), cc(pg)["o"]; pg.reload(); pg.wait_for_timeout(1300)
    check("all of it is there after a reload", cos(pg) == have_c and cc(pg)["o"] == have_o)

    # ---------- backup, import, undo; two into one ----------
    pg.evaluate("(id) => __fgiCc.put(id, 2, 3)", sid)
    with pg.expect_download() as d: pg.evaluate("(() => { const b = document.createElement('button'); b.dataset.action = 'export'; document.body.append(b); b.click(); b.remove(); })()")
    f = f"{sp}/codes-backup.json"; d.value.save_as(f); bk = json.load(open(f, encoding="utf-8"))
    check("a backup has both, engraved codes too", bk["settings"]["costumes"] == have_c and bk["settings"]["codes"] == {"s": {sid: [0, 0, 3, 0, 0]}, "o": have_o})
    pg.evaluate(f"localStorage.setItem('{KEY}:cc', JSON.stringify({{s: {{}}, o: {{\"1\": 5, \"7\": 1}}, f: {{}}}})); localStorage.setItem('{KEY}:costumes', '{{\"o\":[{mash[2]}]}}')")
    bk["settings"]["codes"]["o"].update({"<b>": 3, "8": 1e9, "9": -4}); bk["settings"]["costumes"] += ["x", -3, None]; json.dump(bk, open(f, "w", encoding="utf-8"))
    pg.locator('input[type="file"][accept*="json"]').first.set_input_files(f); pg.wait_for_timeout(500)
    pg.evaluate("document.querySelector('#notice .btn.primary, #notice [data-action=\"import-go\"]').click()"); pg.wait_for_timeout(1500)
    g = cc(pg); check(f"importing it: the backup's counts win, the rest stays, nonsense is left out ({g['o']})", g["o"] == dict(have_o, **{"7": 1, "8": 99}) and g["s"] == {sid: [0, 0, 3, 0, 0]} and cos(pg) == sorted(set(have_c) | {mash[2]}))
    pg.evaluate("[...document.querySelectorAll('#notice button')].find((b) => /undo/i.test(b.textContent)).click()"); pg.wait_for_timeout(800)
    check("Undo import puts both back", cc(pg)["o"] == {"1": 5, "7": 1} and not cc(pg)["s"] and cos(pg) == [mash[2]])
    m = json.loads(pg.evaluate("""__fgiCc.merge('{"s":{"a":[1,0,0,0,0],"b":[2,0,0,0,0]},"o":{"1":1,"4":2}}', '{"s":{"a":[3,0,0,0,0]},"o":{"1":3},"f":{"k":"np"}}')"""))
    check("two browsers' codes into one: everything, the account's where both have it", m == {"s": {"a": [3, 0, 0, 0, 0], "b": [2, 0, 0, 0, 0]}, "o": {"1": 3, "4": 2}, "f": {"k": "np"}})
    check("and their costumes", json.loads(pg.evaluate("""__fgiCostumes.merge('{"o":[5,3]}', '{"o":[3,9]}')""")) == {"o": [3, 5, 9]})

    # ---------- the JP Chaldea ----------
    pg.evaluate(f"localStorage.setItem('{KEY}:region', 'jp')"); pg.goto(SEEDED + "?jp#costumes"); pg.wait_for_timeout(3000)
    check("the JP Chaldea starts with none, and JP has more of them", pg.evaluate("__fgiCostumes.have()") == [] and pg.locator("#costumes .cst-t").count() > NCOS)
    pg.click(tick(mash[0])); raw = pg.evaluate("Object.keys(localStorage).filter((k) => k.endsWith(':costumes'))")
    check(f"kept apart from NA's ({raw})", sorted(raw) == [f"{KEY}:costumes", f"{KEY}:jp:costumes"])
    ctx.close()

    # ---------- a phone ----------
    ctx, pg = page(b, 360, 780, is_mobile=True, has_touch=True)
    wide = "document.documentElement.scrollWidth"
    pg.goto(SEEDED + "#costumes"); pg.wait_for_timeout(1500)
    pg.locator("#costumes .cst-pic").first.tap(); check(f"phone: the costumes fit, and a tap ticks ({pg.evaluate(wide)})", pg.evaluate(wide) <= 360 and len(cos(pg)) == 1)
    pg.evaluate("location.hash = '#codes'"); pg.wait_for_timeout(700); add = pg.locator("#codes [data-ccp-add]").first; add.tap(); bb = add.bounding_box()
    check(f"phone: the codes fit, and + is big enough to press ({pg.evaluate(wide)}, {bb['width']:.0f})", pg.evaluate(wide) <= 360 and bb["width"] >= 36 and bb["x"] + bb["width"] <= 360)
    b.close()
print("errors", errs)
print("ALL PASSED" if not fails and not errs else f"FAILED {len(fails)}: {fails} errors {errs}")
