# 0.92.0-beta: Mash's tutorial. An empty list gets the tour on the real pages (a first servant, level and skills, a sure
# ★4 summon, where the list is kept), it goes on after a reload, it can be skipped, and then each page is explained once.
import json, os, sys, tempfile
from playwright.sync_api import sync_playwright
sp = sys.argv[1]; URL = os.environ.get("FGI_URL") or "file://" + sp
EMPTY, SEEDED = f"{URL}/out/Fate_Grand_Index.html", f"{URL}/_seeded.html"
errs, fails = [], []
def check(label, ok):
    print(("PASS " if ok else "FAIL ") + label)
    if not ok: fails.append(label)
def page(b, w=1360, h=900, init=""):
    ctx = b.new_context(viewport={"width": w, "height": h}, reduced_motion="reduce", is_mobile=w < 500, has_touch=w < 500)
    if init: ctx.add_init_script(init)
    pg = ctx.new_page(); pg.on("pageerror", lambda e: errs.append(str(e)))
    pg.route("https://**", lambda r: r.fulfill(path=f"{sp}/ph_graph.png", content_type="image/png") if "static.atlasacademy.io" in r.request.url else r.abort())
    return pg
M = lambda pg: pg.evaluate("__fgiMash.get()")
say = lambda pg: pg.locator(".msh-say").inner_text()
go = lambda pg, v: (pg.click(f'[data-action="msh-go"][data-v="{v}"]'), pg.wait_for_timeout(350))
tab = lambda pg, t: (pg.evaluate("(t) => document.getElementById('tab-' + t).click()", t), pg.wait_for_timeout(350))
own = lambda pg: [s for s in json.loads(pg.evaluate("localStorage.getItem('spirit-origin-list:v1')") or '{"servants": []}')["servants"] if not s.get("wish")]

with sync_playwright() as p:
    b = p.chromium.launch()
    for w, h in ((1360, 900), (390, 844)):
        n = "computer" if w > 500 else "phone"
        pg = page(b, w, h); pg.goto(EMPTY); pg.wait_for_selector("#mash", state="visible")
        check(f"{n}: Mash greets someone new, and the page isn't blocked", "Mash Kyrielight" in say(pg) and not pg.evaluate("document.querySelector('.shell').inert"))
        go(pg, "pick"); check(f"{n}: six first servants on top of Past Chaldea", pg.locator("#past .msh-sv").count() == 6 and M(pg)["step"] == 1)
        tab(pg, "story"); check(f"{n}: Mash waits while you look elsewhere", "wait right here" in say(pg)); go(pg, "back")
        pg.locator(".msh-sv").nth(2).click(); pg.wait_for_timeout(1900)
        o = own(pg); check(f"{n}: the one you pick joins at Lv 1, with their page open ({[(x['name'], x['level']) for x in o]})", len(o) == 1 and o[0]["level"] == 1 and pg.locator("#dossier h2").first.is_visible())
        box = pg.evaluate("(() => { const a = document.querySelector('.msh-hot'), r = a.getBoundingClientRect(), m = document.querySelector('.msh-box').getBoundingClientRect(); return [a.dataset.action, r.top >= 0, r.bottom <= m.top + 1]; })()")
        check(f"{n}: Max level has the ring, in sight above Mash's box ({box})", box == ["ql-lv", True, True])
        pg.screenshot(path=f"{sp}/tutorial-{n}.png")
        pg.reload(); pg.wait_for_timeout(1500); check(f"{n}: a reload goes on where it was", M(pg)["step"] == 2)
        if "Max level" not in say(pg): go(pg, "back")
        pg.click("#dossier .msh-hot"); pg.wait_for_timeout(400); check(f"{n}: then the skills", pg.locator('#dossier .msh-hot[data-action="ql-sk"]').count() == 1)
        pg.click("#dossier .msh-hot"); pg.wait_for_timeout(700); o = own(pg)[0]; check(f"{n}: and both are set", o["level"] == 70 and o["skills"] == [10, 10, 10])
        go(pg, "summon")
        pg.click('[data-action="msh-roll"]'); pg.click("#summon .sm-done"); pg.wait_for_timeout(700)
        check(f"{n}: the summon is a ★4 servant ({M(pg)['got']}), not on the list yet", M(pg)["got"] in (10, 14, 30, 46) and len(own(pg)) == 1 and say(pg).count("?") == 1)
        go(pg, "keep"); pg.wait_for_timeout(500); o = own(pg); check(f"{n}: added when you say so", len(o) == 2 and o[1]["rarity"] == 4)
        check(f"{n}: a file says the list stays in this browser, with nothing about accounts", "stays in this browser" in say(pg) and "account" not in say(pg))
        go(pg, "end"); check(f"{n}: the tour ends on Home, with Home's line", M(pg)["step"] is None and "This is Home" in say(pg) and pg.evaluate("localStorage.getItem('spirit-origin-list:v1:intro')") == "seen")
        go(pg, "ok"); check(f"{n}: Got it leaves Ask Mash", not pg.locator("#mash").is_visible() and pg.locator(".msh-ask").is_visible())
        tab(pg, "story"); a = say(pg); go(pg, "ok"); tab(pg, "home"); tab(pg, "story")
        check(f"{n}: a page is explained once", "main story" in a and not pg.locator("#mash").is_visible())
        pg.click(".msh-ask"); check(f"{n}: and again when asked", "main story" in say(pg))
        check(f"{n}: nothing is wider than the page", pg.evaluate("document.documentElement.scrollWidth <= innerWidth"))
        go(pg, "quiet"); tab(pg, "versus"); check(f"{n}: No more tips is quiet", not pg.locator("#mash").is_visible() and not pg.locator(".msh-ask").is_visible())
        pg.context.close()
    # every page has a line
    pg = page(b); pg.goto(EMPTY); pg.wait_for_selector("#mash", state="visible")
    miss = pg.evaluate("[...document.querySelectorAll('nav.tabs .tab')].map((t) => t.dataset.tab).filter((t) => !__fgiMash.tips[t])"); check(f"every page in the menu has a line ({miss})", not miss)
    go(pg, "old"); check("someone with a list can bring it in", "bring your servants in" in say(pg) and pg.locator('[data-action="msh-go"][data-v="import"]').is_visible())
    f = os.path.join(tempfile.mkdtemp(), "b.json"); open(f, "w").write(json.dumps({"app": "spirit-origin-list", "servants": [{"id": "x1", "name": "Emiya", "cls": "Archer", "rarity": 4, "level": 80}], "parties": []}))
    pg.set_input_files("#f-import", f); pg.wait_for_timeout(1200); y = pg.locator("#import-dlg button.primary, [data-action='import-go']")
    if y.count() and y.first.is_visible(): y.first.click(); pg.wait_for_timeout(1000)
    check(f"and after an import the tour is over ({len(own(pg))})", len(own(pg)) == 1 and M(pg)["step"] is None)
    pg.context.close()
    # someone who picks from the archive itself
    pg = page(b); pg.goto(EMPTY); pg.wait_for_selector("#mash", state="visible"); go(pg, "pick")
    pg.fill('[data-pc-q="q"]', "Medusa"); pg.wait_for_timeout(500); pg.locator(".pc-card").first.click(); pg.wait_for_timeout(300); pg.click('[data-action="pc-summon"]'); pg.click("#summon .sm-done"); pg.wait_for_timeout(900)
    check("a servant from the archive counts too", M(pg)["step"] == 2 and len(own(pg)) == 1); pg.context.close()
    # who knew the site already
    pg = page(b, init="localStorage.setItem('spirit-origin-list:v1:intro','1');localStorage.setItem('spirit-origin-list:v1:news','9.9.9');"); pg.goto(SEEDED); pg.wait_for_timeout(1300); tab(pg, "story"); k = len(own(pg))
    check("nothing changes for them", not pg.locator("#mash").is_visible() and not pg.locator(".msh-ask").is_visible())
    tab(pg, "settings"); pg.click('#view-settings [data-action="tour"]'); pg.wait_for_timeout(400)
    check("the Guide button offers the tips, not the tour", "explain each page" in say(pg)); go(pg, "tips")
    check("and their list stays as it was", M(pg)["tips"] and len(own(pg)) == k)
    tab(pg, "settings"); pg.click('[data-action="msh-tips"][data-v="0"]'); check("Settings turns them off", not M(pg)["tips"] and pg.locator('[data-action="msh-tips"][data-v="0"]').get_attribute("aria-pressed") == "true")
    b.close()
print("errors", errs)
print("ALL PASSED" if not fails and not errs else f"FAILED {len(fails)}: {fails} errors {errs}")
