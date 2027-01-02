import os
# The menu in groups (98-menu-groups.js): which page is where, folding, icons only, across the top, Classic, a phone.
import json, sys
from playwright.sync_api import sync_playwright
sp = sys.argv[1]; URL = os.environ.get("FGI_URL") or "file://" + sp
SEEDED = f"{URL}/_seeded.html"
errs, fails = [], []
def check(label, ok):
    print(("PASS " if ok else "FAIL ") + label)
    if not ok: fails.append(label)
KEY = "spirit-origin-list:v1"
def page(b, w=1440, h=900, ui=None, region=None, **k):
    ctx = b.new_context(viewport={"width": w, "height": h}, **k)
    ctx.add_init_script(f"localStorage.setItem('{KEY}:intro','1');localStorage.setItem('{KEY}:news','9.9.9');"
                        + (f"localStorage.getItem('{KEY}:ui') || localStorage.setItem('{KEY}:ui', '{json.dumps(ui)}');" if ui else "") + (f"localStorage.setItem('{KEY}:region', '{region}');" if region else ""))
    pg = ctx.new_page(); pg.on("pageerror", lambda e: errs.append(str(e))); pg.route("https://**", lambda r: r.abort())
    return pg
GROUPS = "Object.fromEntries([...document.querySelectorAll('nav.tabs .mg')].map((g) => [g.getAttribute('aria-label'), [...g.querySelectorAll('.tab')].map((t) => t.dataset.tab)]))"
SEEN = "[...document.querySelectorAll('nav.tabs .tab')].filter((t) => t.offsetWidth).map((t) => t.dataset.tab)"
MARK = "Math.abs(document.querySelector('.side-mark').getBoundingClientRect().top - document.querySelector('.tab[aria-selected=\"true\"]').getBoundingClientRect().top)"
H = lambda k: f'.mg-h[data-v="{k}"]'

with sync_playwright() as p:
    b = p.chromium.launch()
    pg = page(b); pg.goto(SEEDED + "#home"); pg.wait_for_timeout(1500)
    g = pg.evaluate(GROUPS)
    check(f"three groups, in order ({list(g)})", list(g) == ["Chaldea", "Archive", "Play"])
    check(f"what you have, look up and try out ({g})", g["Chaldea"][:2] == ["servants", "ces"] and g["Archive"][:2] == ["past", "story"] and g["Play"][0] == "summon" and g["Play"][-1] == "battle")
    check("Home on its own above them", pg.evaluate("document.querySelector('nav.tabs').firstElementChild.id === 'tab-home' && document.querySelectorAll('nav.tabs > .tab').length === 1"))
    lost = pg.evaluate("(() => { const k = window.__fgiMenu.groups.flatMap((g) => g[2]).concat('home'); return [...document.querySelectorAll('nav.tabs .tab')].map((t) => t.dataset.tab).filter((t) => !k.includes(t)); })()")
    check(f"every page is put in a group by name; a new one goes in MENU_GROUPS ({lost})", not lost)
    check("Librorum is at the foot, over the cog", pg.evaluate("(() => { const a = document.querySelector('.side-tools .side-sis').getBoundingClientRect(), c = document.querySelector('.side-cog').getBoundingClientRect(); return a.height > 20 && a.bottom <= c.top && c.bottom <= innerHeight; })()"))
    tabs = pg.evaluate("[...document.querySelectorAll('nav.tabs .tab')].map((t) => t.dataset.tab)")
    check("the footer's list has the same order", pg.evaluate("[...document.querySelectorAll('.site-foot nav [data-tab]')].map((t) => t.dataset.tab)") == tabs)

    # ---------- folding ----------
    pg.click(H("archive")); pg.wait_for_timeout(200); s = pg.evaluate(SEEN)
    check(f"a press on its name folds a group ({s})", pg.get_attribute(H("archive"), "aria-expanded") == "false" and not set(s) & set(g["Archive"]) and set(g["Play"]) <= set(s))
    pg.evaluate("location.hash = '#story'"); pg.wait_for_timeout(900); s = pg.evaluate(SEEN)
    check(f"folded, it shows the page you're on, with the marker beside it ({pg.evaluate(MARK)})", "story" in s and "past" not in s and pg.evaluate(MARK) <= 1)
    pg.click("#tab-battle"); pg.wait_for_timeout(900)
    check("and not after you leave it; the marker follows", "story" not in pg.evaluate(SEEN) and pg.evaluate(MARK) <= 1)
    pg.evaluate("document.getElementById('tab-mystic').classList.add('has-req')")
    check("a dot inside shows on the name", pg.evaluate("getComputedStyle(document.querySelector('.mg.shut .mg-h span'), '::after').content") == '""')
    pg.reload(); pg.wait_for_timeout(1500)
    check("remembered", "past" not in pg.evaluate(SEEN))
    pg.focus(H("archive")); pg.keyboard.press("Enter"); pg.wait_for_timeout(500)
    check("the keyboard opens it again", "past" in pg.evaluate(SEEN) and pg.get_attribute(H("archive"), "aria-expanded") == "true" and pg.evaluate(MARK) <= 1)
    # a low window: the page you're on is in sight, and so is the foot
    pg.set_viewport_size({"width": 1280, "height": 600}); pg.evaluate("location.hash = '#home'"); pg.wait_for_timeout(500); pg.evaluate("location.hash = '#battle'"); pg.wait_for_timeout(500)
    r = pg.evaluate("[document.querySelector('#tab-battle').getBoundingClientRect().bottom, document.querySelector('.side-tools').getBoundingClientRect().top, document.querySelector('.side-tools').getBoundingClientRect().bottom]")
    check(f"a low window: the menu scrolls to the page, over the foot ({r})", r[0] <= r[1] and abs(r[2] - 600) <= 1)
    pg.evaluate("location.hash = '#home'"); pg.wait_for_timeout(500)
    check("and back up", pg.evaluate("document.querySelector('#tab-home').getBoundingClientRect().top") >= 0)
    pg.context.close()

    # ---------- only icons, across the top, Classic ----------
    pg = page(b, ui={"mini": True, "shut": ["archive", "play"]}); pg.goto(SEEDED + "#home"); pg.wait_for_timeout(1400)
    check("only icons: every page, no names to fold", len(pg.evaluate(SEEN)) == len(tabs) and pg.locator(H("play")).is_hidden()); pg.context.close()
    pg = page(b, 1280, 560, ui={"nav": "top", "shut": ["play"]}); pg.goto(SEEDED + "#home"); pg.wait_for_timeout(1400); pg.click(".side-more-btn"); pg.wait_for_timeout(300)
    n = pg.evaluate("[...document.querySelectorAll('#side-more-menu .mg-n')].map((x) => x.textContent)"); m = pg.evaluate("document.getElementById('side-more-menu').getBoundingClientRect().bottom")
    check(f"across the top: More has the groups' names ({n}) and stays on the screen ({m})", n == ["Chaldea", "Archive", "Play"] and m <= 560 and pg.locator('#side-more-menu [data-tab="battle"]').count() == 1); pg.context.close()
    pg = page(b, ui={"look": "classic", "shut": ["play"]}); pg.goto(SEEDED + "#home"); pg.wait_for_timeout(1400)
    check("Classic: all pages in its header, without the names", len(pg.evaluate(SEEN)) == len(tabs) and pg.locator(H("play")).is_hidden()); pg.context.close()

    # ---------- a phone, and JP ----------
    pg = page(b, 390, 844, is_mobile=True, has_touch=True); pg.goto(SEEDED + "#home"); pg.wait_for_timeout(1500)
    pg.tap(".side-btn"); pg.wait_for_timeout(500); pg.tap(H("chaldea")); pg.wait_for_timeout(300)
    check("a phone: folding keeps the menu open", pg.evaluate("document.documentElement.classList.contains('side-open')") and "servants" not in pg.evaluate(SEEN))
    pg.tap("#tab-past"); pg.wait_for_timeout(700)
    check("a page closes it", not pg.evaluate("document.documentElement.classList.contains('side-open')") and pg.evaluate("location.hash") == "#past"); pg.context.close()
    pg = page(b, region="jp"); pg.goto(SEEDED + "#home"); pg.wait_for_function("window.__fgiMenu && !document.documentElement.classList.contains('rg-wait')", timeout=20000); g = pg.evaluate(GROUPS)
    check(f"JP: Mausoleum and Bazaar end Archive ({g['Archive']})", g["Archive"][-2:] == ["mausoleum", "bazaar"]); pg.context.close()
    b.close()
print("ALL PASSED" if not fails and not errs else f"FAILED {len(fails)}: {fails} errors {errs}")
sys.exit(1 if fails or errs else 0)
