# 0.93.0-beta: the star buttons on the Servants page: one or more rarities at once, with the other filters, for Guests too.
import json, os, sys
from playwright.sync_api import sync_playwright
sp = sys.argv[1]; URL = os.environ.get("FGI_URL") or "file://" + sp
errs, fails = [], []
def check(label, ok):
    print(("PASS " if ok else "FAIL ") + label)
    if not ok: fails.append(label)

with sync_playwright() as p:
    b = p.chromium.launch()
    for w, h in ((1360, 900), (360, 780)):
        n = "computer" if w > 500 else "phone"
        ctx = b.new_context(viewport={"width": w, "height": h}, reduced_motion="reduce", is_mobile=w < 500, has_touch=w < 500)
        pg = ctx.new_page(); pg.on("pageerror", lambda e: errs.append(str(e)))
        pg.route("https://**", lambda r: r.fulfill(path=f"{sp}/ph_graph.png", content_type="image/png") if "static.atlasacademy.io" in r.request.url else r.abort())
        pg.goto(f"{URL}/_seeded.html"); pg.wait_for_timeout(1200)
        # the sample roster is all ★5: a few others and two Guests (one of its own Guests has no rarity, so no star finds it)
        KEY = "spirit-origin-list:v1"
        pg.evaluate("""(K) => { const d = JSON.parse(localStorage.getItem(K)), base = d.servants.find((s) => !s.wish);
          for (const [id, r, wish] of [["t-zero", 0, false], ["t-3", 3, false], ["t-4", 4, false], ["t-1", 1, false], ["t-g5", 5, true], ["t-g3", 3, true]]) d.servants.push(Object.assign({}, base, {id, name: id, rarity: r, wish}));
          localStorage.setItem(K, JSON.stringify(d)); }""", KEY)
        pg.reload(); pg.wait_for_timeout(1200)
        sv = json.loads(pg.evaluate("(K) => localStorage.getItem(K)", KEY))["servants"]
        pg.evaluate("document.getElementById('tab-servants').click()"); pg.wait_for_timeout(400)
        want = lambda rs, wish=False, cls=None: sorted(s["id"] for s in sv if bool(s.get("wish")) == wish and (not rs or s.get("rarity") in rs) and (not cls or s["cls"] == cls))
        rows = lambda: sorted(pg.evaluate("[...document.querySelectorAll('#list .row:not(.wish-pick)')].map((x) => x.dataset.id)"))
        guests = lambda: sorted(pg.evaluate("[...document.querySelectorAll('#list .wish-pick')].map((x) => x.dataset.id)"))
        on = lambda: pg.evaluate("[...document.querySelectorAll('#f-rarity [aria-pressed=true]')].map((x) => x.dataset.r)")
        press = lambda r: (pg.click(f'#f-rarity [data-r="{r}"]'), pg.wait_for_timeout(150))
        check(f"{n}: everyone at first", on() == [""] and rows() == want([]))
        for r in (5, 4, 3, 2, 1, 0):
            press(r); ok = on() == [str(r)] and rows() == want([r]) or (not want([r]) and "No servants match" in pg.inner_text("#list")); press(r)
            check(f"{n}: ★{r} alone ({len(want([r]))}), and pressing it again takes it off", ok and on() == [""] and rows() == want([]))
        press(5); press(3)
        check(f"{n}: two at once", on() == ["5", "3"] and rows() == want([3, 5]) and "t-3" in rows() and 0 < len(rows()) < len(want([])))
        check(f"{n}: Guests follow", guests() == want([3, 5], True) and "t-g5" in guests())
        pg.screenshot(path=f"{sp}/rarity-{n}.png")
        cls = next(s["cls"] for s in sv if not s.get("wish") and s.get("rarity") == 5); pg.select_option("#f-class", cls); pg.wait_for_timeout(150)
        check(f"{n}: together with a class", rows() == want([3, 5], cls=cls))
        press(""); check(f"{n}: All leaves the class alone", on() == [""] and pg.input_value("#f-class") == cls)
        pg.select_option("#f-class", ""); press(0); pg.fill("#q", "zzzz"); pg.wait_for_timeout(300); pg.click('[data-action="clear-filters"]'); pg.wait_for_timeout(300)
        check(f"{n}: Clear filters clears it", on() == [""] and rows() == want([]))
        for r in (5, 4, 3, 2, 1, 0): press(r)
        check(f"{n}: all six is All", on() == [""] and rows() == want([]))
        check(f"{n}: the buttons fit", pg.evaluate("(() => { const r = document.getElementById('f-rarity').getBoundingClientRect(); return r.left >= 0 && r.right <= innerWidth && document.documentElement.scrollWidth <= innerWidth; })()"))
        pg.evaluate("document.documentElement.dataset.skin = 'paper'"); press(4); press(5); pg.screenshot(path=f"{sp}/rarity-{n}-paper.png")
        check(f"{n}: they fit in Paper too", pg.evaluate("(() => { const r = document.getElementById('f-rarity').getBoundingClientRect(); return r.left >= 0 && r.right <= innerWidth && document.documentElement.scrollWidth <= innerWidth; })()"))
        ctx.close()
    b.close()
print("errors", errs)
print("ALL PASSED" if not fails and not errs else f"FAILED {len(fails)}: {fails} errors {errs}")
