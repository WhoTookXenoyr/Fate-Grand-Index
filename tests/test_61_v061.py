import os
# 0.61.0: the menu across the top on a computer (71-top-menu.js, 46-top-menu.css). Settings → Menu: Sidebar or Top. Top
# lays the same menu out as a bar across the top; the pages that don't fit go into a More menu. Phones keep their
# sliding menu, Classic keeps its header.
import sys, json
from playwright.sync_api import sync_playwright
sp = sys.argv[1]; URL = os.environ.get("FGI_URL") or "file://" + sp
SEEDED = f"{URL}/_seeded.html"
KEY = "spirit-origin-list:v1"
errs, fails = [], []
def check(label, ok):
    print(("PASS " if ok else "FAIL ") + label)
    if not ok: fails.append(label)
INIT = "localStorage.setItem('spirit-origin-list:v1:intro','1');localStorage.setItem('spirit-origin-list:v1:news','9.9.9');"
def page(b, w, h, extra=""):
    pg = b.new_page(viewport={"width": w, "height": h}); pg.on("pageerror", lambda e: errs.append(str(e)))
    pg.add_init_script(INIT + extra); pg.route("https://**", lambda r: r.abort())
    return pg
def bar(pg): return pg.evaluate("""(() => { const s = document.getElementById('side').getBoundingClientRect(), m = document.querySelector('.side-mark');
  return {cls: document.documentElement.className, x: s.x, y: s.y, w: s.width, h: s.height, pad: getComputedStyle(document.body).paddingTop, padL: getComputedStyle(document.body).paddingLeft,
    over: Array.from(document.querySelectorAll('nav.tabs .tab.nav-over')).map((t) => t.dataset.tab), more: !document.querySelector('.side-more').hidden,
    mark: m && [Math.round(m.getBoundingClientRect().x), Math.round(m.getBoundingClientRect().width), m.style.opacity]}; })()""")
def box(pg, sel): return pg.evaluate(f"(() => {{ const r = document.querySelector('{sel}').getBoundingClientRect(); return [Math.round(r.x), Math.round(r.width)]; }})()")

with sync_playwright() as p:
    b = p.chromium.launch()
    pg = page(b, 1280, 800)
    pg.goto(SEEDED + "#settings"); pg.wait_for_timeout(1500)
    side = pg.locator('[data-action="ui-nav"][data-v="side"]'); top = pg.locator('[data-action="ui-nav"][data-v="top"]')
    check("Settings has a Menu choice, on Sidebar", side.count() == 1 and side.get_attribute("aria-pressed") == "true" and top.get_attribute("aria-pressed") == "false"
          and "across the top" in pg.locator(".set-row.set-nav").inner_text())
    r = bar(pg)
    check(f"the sidebar as before ({r['w']} x {r['h']}, padding-left {r['padL']})", "side-top" not in r["cls"] and r["h"] == 800 and r["padL"] != "0px")
    top.click(); pg.wait_for_timeout(700)
    r = bar(pg)
    check(f"Top: a bar across the top of the screen ({r})", "side-top" in r["cls"] and r["x"] == 0 and r["y"] == 0 and r["w"] == 1280 and r["h"] == 60 and r["pad"] == "60px" and r["padL"] == "0px")
    check("kept with the look, with an Undo", json.loads(pg.evaluate(f"localStorage.getItem('{KEY}:ui')")).get("nav") == "top" and "across the top" in pg.locator("#toast").inner_text())
    check("the sidebar's own choice (names or icons) waits", pg.locator(".set-row.set-menu").is_hidden())
    check(f"at 1280 px the pages that don't fit are in More ({r['over']})", r["more"] and len(r["over"]) >= 3 and r["over"][-1] == "battle" and "past" in r["over"])
    # nothing sticks out of the bar: the last page in it ends before More, More before the account and cog
    last = pg.evaluate("(() => { const v = Array.from(document.querySelectorAll('nav.tabs .tab')).filter((t) => t.offsetWidth); return Math.round(v[v.length - 1].getBoundingClientRect().right); })()")
    mo, tools = box(pg, ".side-more-btn"), box(pg, "#side .side-tools")
    check(f"in one row, without overlapping ({last} < {mo[0]}, {mo[0] + mo[1]} < {tools[0]})", last <= mo[0] and mo[0] + mo[1] <= tools[0])
    # the More menu
    pg.click(".side-more-btn"); pg.wait_for_timeout(300)
    items = pg.evaluate("Array.from(document.querySelectorAll('#side-more-menu button')).map((b) => b.dataset.tab)")
    check(f"More lists them ({items})", items == r["over"] and pg.get_attribute(".side-more-btn", "aria-expanded") == "true")
    pg.click('#side-more-menu button[data-tab="past"]'); pg.wait_for_timeout(700)
    r2 = bar(pg); mo = box(pg, ".side-more-btn")
    check(f"picking one goes there and closes the menu; More lights up, the marker under it ({r2['mark']}, {mo})", pg.evaluate("location.hash") == "#past"
          and pg.evaluate("document.getElementById('side-more-menu').hidden") and pg.evaluate("document.querySelector('.side-more-btn').classList.contains('has-cur')")
          and abs(r2["mark"][0] - mo[0]) <= 1 and abs(r2["mark"][1] - mo[1]) <= 1)
    pg.click('nav.tabs .tab[data-tab="home"]'); pg.wait_for_timeout(600)
    r3 = bar(pg); hm = box(pg, 'nav.tabs .tab[data-tab="home"]')
    check(f"a page in the bar: the marker glides under it ({r3['mark']}, {hm})", abs(r3["mark"][0] - hm[0]) <= 1 and not pg.evaluate("document.querySelector('.side-more-btn').classList.contains('has-cur')"))
    # keyboard
    pg.focus(".side-more-btn"); pg.keyboard.press("Enter"); pg.wait_for_timeout(250)
    f1 = pg.evaluate("document.activeElement.dataset.tab"); pg.keyboard.press("ArrowDown"); f2 = pg.evaluate("document.activeElement.dataset.tab")
    pg.keyboard.press("Escape"); pg.wait_for_timeout(200)
    check(f"keyboard: Enter opens it on its first page, arrows move, Escape closes it back on More ({f1}, {f2})", f1 == items[0] and f2 == items[1]
          and pg.evaluate("document.getElementById('side-more-menu').hidden") and pg.evaluate("document.activeElement.classList.contains('side-more-btn')"))
    pg.click(".side-more-btn"); pg.wait_for_timeout(200); pg.mouse.click(640, 500); pg.wait_for_timeout(200)
    check("a click elsewhere closes it", pg.evaluate("document.getElementById('side-more-menu').hidden"))
    # what sticks to the top sticks below the bar
    pg.click('nav.tabs .tab[data-tab="servants"]'); pg.wait_for_timeout(600)
    pg.click("#list > .row >> nth=0"); pg.wait_for_timeout(600)
    # (0.77.0: the NA Servants page has the Servants | Future Grands switch above the toolbar, 48 px, so it scrolls
    # 520 px to be past the point where the panel starts to stick, as 420 px was before)
    pg.evaluate("window.scrollTo(0, 520)"); pg.wait_for_timeout(500)
    dy = pg.evaluate("document.getElementById('dossier').getBoundingClientRect().top")
    check(f"the servant's panel sticks below the bar, 16 px under it ({dy})", abs(dy - 76) <= 1)
    pg.evaluate("window.scrollTo(0, 0)"); pg.wait_for_timeout(300)
    # a wider window: more pages in the bar
    pg.set_viewport_size({"width": 1920, "height": 1000}); pg.wait_for_timeout(600)
    r4 = bar(pg)
    check(f"a wider window fits more of them ({len(r4['over'])} in More, was {len(r['over'])})", len(r4["over"]) < len(r["over"]))
    pg.reload(); pg.wait_for_timeout(1500)
    check("kept after a reload", "side-top" in bar(pg)["cls"])
    pg.screenshot(path=f"{sp}/out/v61-top-menu.png")
    # back to the side
    pg.evaluate("location.hash = '#settings'"); pg.wait_for_timeout(600)
    pg.click('[data-action="ui-nav"][data-v="side"]'); pg.wait_for_timeout(600)
    r5 = bar(pg)
    check(f"Sidebar again: the bar is the sidebar ({r5['w']} x {r5['h']})", "side-top" not in r5["cls"] and r5["h"] == 1000 and r5["padL"] != "0px" and r5["pad"] == "0px" and not r5["more"])
    pg.click('[data-action="ui-nav"][data-v="top"]'); pg.wait_for_timeout(400)
    pg.click('[data-action="ui-look"][data-v="classic"]'); pg.wait_for_timeout(600)
    check("Classic keeps its own header", "side-top" not in pg.evaluate("document.documentElement.className"))
    pg.close()

    # ---------- a phone keeps its sliding menu ----------
    ph = page(b, 390, 844, f"localStorage.setItem('{KEY}:ui', JSON.stringify({{nav: 'top'}}));")
    ph.goto(SEEDED + "#home"); ph.wait_for_timeout(1500)
    check("phone: the sliding menu, not the bar", "side-top" not in ph.evaluate("document.documentElement.className") and ph.locator(".side-btn").is_visible() and ph.locator(".side-more").is_hidden())
    ph.evaluate("location.hash = '#settings'"); ph.wait_for_timeout(500)
    check("phone: the Menu choice isn't offered", ph.locator(".set-row.set-nav").is_hidden())
    ph.close()
    check(f"no page errors ({errs[:2]})", not errs)
    b.close()

print("ALL PASSED" if not fails and not errs else f"FAILED {len(fails)}: {fails} errors {errs}")
sys.exit(1 if fails or errs else 0)
