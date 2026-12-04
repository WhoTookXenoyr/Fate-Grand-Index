import os
# 0.67.0: Class Score as a sky, the Grand Graph on the Servants page, the Grand card's frameless icons.
# - Class Score: the boards as pieces of sky on the page; one opens full screen (#cs-sky, a dialog): Back, Esc and ×
#   close it; Tab stays in it; a link out of it (Materials) closes it and goes there; the page under it doesn't scroll.
# - The Grand Score half of Class Score: its nine boards as skies, and the way to the Grand Graph.
# - Servants (JP only): Servants | Grand Graph at the top; the Grand Graph's slots, the slot you pick, its switches;
#   opening a servant's page from it goes back to the roster; a Grand Servant's crown opens it; leaving the page puts
#   the roster back. NA has no switch.
# - No page errors; a phone doesn't scroll sideways.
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
def raw(pg, k): return pg.evaluate(f"(() => {{ const v = localStorage[{json.dumps(k)}]; return v === undefined ? null : v; }})()")
def ready(pg, ms=1800): pg.wait_for_timeout(ms); pg.wait_for_function("!!window.__fgiRegion", timeout=15000)

with sync_playwright() as p:
    b = p.chromium.launch()
    def aa(r):
        u = r.request.url
        r.fulfill(path=f"{sp}/{'ph_art.png' if ('/CharaGraph/' in u or '/NarrowFigure/' in u) else 'ph_face.png'}", content_type="image/png")
    ctx = b.new_context(viewport={"width": 1440, "height": 900})
    ctx.add_init_script(INIT); ctx.route("https://**", lambda r: r.abort()); ctx.route("https://static.atlasacademy.io/**", aa)
    pg = ctx.new_page(); pg.on("pageerror", lambda e: errs.append(str(e)))
    pg.goto(SEEDED + "#classscore"); ready(pg)
    roster = raw(pg, KEY)

    # ---------- the page: the boards as pieces of sky ----------
    cards = pg.locator('#classscore .cso-card[data-action="sky-open"]')
    names = cards.locator(".cso-id b").all_inner_texts()
    check(f"Class Score shows its nine boards, each a piece of sky with its lines and stars ({names})", cards.count() == 9 and names[0] == "Saber" and names[-1] == "Extra II"
          and pg.locator("#classscore .cso-card").first.locator("svg.cso-map line").count() > 50 and pg.locator("#classscore .cso-card").first.locator("svg.cso-map circle").count() == 72)
    pg.evaluate("window.__fgiClassScore.set(1, window.__fgiClassScore.path(1, 40))"); pg.wait_for_timeout(200)
    c1 = pg.locator('#classscore .cso-card[data-b="1"]')
    n = len(pg.evaluate("window.__fgiClassScore.open(1)"))
    check(f"a board's piece of sky lights what's open and says how far along it is and what it adds ({c1.locator('.cso-n').inner_text()!r}, {c1.locator('.cso-fx').inner_text()!r})",
          c1.locator("svg.cso-map circle.on").count() == n and c1.locator("svg.cso-map line.on").count() >= 1 and "/62" in c1.locator(".cso-n").inner_text()
          and "+" in c1.locator(".cso-fx").inner_text() and pg.locator('#classscore .cso-card[data-b="2"] .cso-fx').inner_text() == "Nothing open yet")
    check("NA: no Grand Score half, and no Grand Graph on Servants", pg.locator("#classscore .gg-mode").count() == 0 and pg.evaluate("document.getElementById('sv-mode').hidden"))

    # ---------- the sky ----------
    y0 = pg.evaluate("scrollY")
    c1.click(); pg.wait_for_timeout(800)
    sky = pg.locator("#cs-sky")
    check("pressing it opens its sky over the whole page, a dialog named after the board", sky.is_visible() and sky.get_attribute("role") == "dialog" and sky.get_attribute("aria-modal") == "true"
          and pg.locator("#sky-h").inner_text().startswith("Saber") and pg.evaluate("(() => { const r = document.getElementById('cs-sky').getBoundingClientRect(); return [r.left, r.top, r.width, r.height]; })()") == [0, 0, 1440, 900])
    check("the page under it doesn't scroll, and the focus is in the sky", pg.evaluate("document.documentElement.classList.contains('sky-open') && getComputedStyle(document.documentElement).overflow === 'hidden'")
          and pg.evaluate("document.getElementById('cs-sky').contains(document.activeElement)"))
    st = pg.evaluate("""(() => { const k = document.getElementById('cs-sky'), on = k.querySelector('.csx-sq.on'), cl = k.querySelector('.csx-sq:not(.on):not(.can)');
      const bg = (e, p) => getComputedStyle(e, p).backgroundImage;
      return {on: !!on && bg(on, '::before').includes('radial-gradient') && getComputedStyle(on, '::after').content !== 'none', closed: !!cl && getComputedStyle(cl, '::after').content === 'none',
        lineOn: getComputedStyle(k.querySelector('.csx-lines line.on')).strokeDasharray, lineOff: getComputedStyle(k.querySelector('.csx-lines line:not(.on)')).strokeDasharray,
        layers: k.querySelectorAll('.sky-bg > i').length, bgc: getComputedStyle(k).backgroundImage.includes('radial-gradient')}; })()""")
    check(f"open signs are bright stars with a glint, closed ones faint points; open lines drawn whole, closed ones broken ({st})", st["on"] and st["closed"] and st["lineOn"] == "none"
          and st["lineOff"] not in ("none", "") and st["layers"] == 3 and st["bgc"])
    moving = pg.evaluate("""[...document.getAnimations()].filter((a) => a.effect && a.effect.target && a.effect.target.closest && a.effect.target.closest('#cs-sky'))
      .map((a) => { let k = []; try { a.effect.getKeyframes().forEach((f) => { k = k.concat(Object.keys(f)); }); } catch (e) {} return k; }).flat()
      .filter((k) => !['offset', 'computedOffset', 'easing', 'composite'].includes(k))""")
    check(f"only transform and opacity move in it ({sorted(set(moving))})", set(moving) <= {"transform", "opacity"})
    # Tab stays inside
    for i in range(60): pg.keyboard.press("Tab")
    check("Tab goes round inside the sky", pg.evaluate("document.getElementById('cs-sky').contains(document.activeElement)"))
    # Back closes it (on a phone, Back is how you leave a screen like this)
    pg.go_back(); pg.wait_for_timeout(500)
    check("Back closes the sky and stays on Class Score", sky.is_hidden() and pg.evaluate("location.hash") == "#classscore" and not pg.evaluate("document.documentElement.classList.contains('sky-open')"))
    c1.click(); pg.wait_for_timeout(600)
    pg.click("#cs-sky .sky-x"); pg.wait_for_timeout(400)
    check("× closes it too, and the focus goes back to the board on the page", sky.is_hidden() and pg.evaluate("document.activeElement.dataset.b") == "1" and pg.evaluate("history.state && history.state.sky") is None)
    # a link out of it
    c1.click(); pg.wait_for_timeout(600)
    pg.locator("#cs-sky details.csx-costs > summary").click(); pg.wait_for_timeout(200)
    pg.locator('#cs-sky [data-action="tab"][data-tab="materials"]').click(); pg.wait_for_timeout(700)
    check("its link to Materials closes the sky and opens Materials", sky.is_hidden() and pg.locator("#tab-materials").get_attribute("aria-selected") == "true" and pg.evaluate("location.hash") == "#materials")
    pg.go_back(); pg.wait_for_timeout(600)
    check("and Back from there returns to Class Score, with the sky closed", pg.evaluate("location.hash") == "#classscore" and sky.is_hidden())
    # another tab closes it
    pg.click('#classscore .cso-card[data-b="3"]'); pg.wait_for_timeout(600)
    pg.evaluate("history.back()"); pg.wait_for_timeout(400)
    check("the board you opened is the one kept", json.loads(raw(pg, KEY + ":classscore"))["sel"] == 3)
    check("the roster is untouched", raw(pg, KEY) == roster)
    ctx.close()

    # ---------- the JP Chaldea: the Grand Score, and the Grand Graph on Servants ----------
    ctx = b.new_context(viewport={"width": 1440, "height": 900})
    ctx.add_init_script(INIT); ctx.route("https://**", lambda r: r.abort()); ctx.route("https://static.atlasacademy.io/**", aa)
    pg = ctx.new_page(); pg.on("pageerror", lambda e: errs.append(str(e)))
    pg.goto(SEEDED + "#servants"); ready(pg)
    na = json.loads(raw(pg, KEY))
    jp = {"servants": [dict(s, level=100, skills=[10, 10, 10], bond=10) for s in na["servants"] if s["id"] in ("miyamoto-musashi", "ereshkigal", "space-ereshkigal")], "parties": [], "guests": []}
    pg.evaluate(f"localStorage.setItem('{KEY}:region', 'jp'); localStorage['{KEY}:jp'] = {json.dumps(json.dumps(jp))};")
    pg.reload(); ready(pg, 2500)
    bar = pg.locator("#sv-mode")
    check("JP: Servants has Servants | Grand Graph at the top, on the roster to begin with", bar.is_visible() and bar.locator('[data-v="0"]').get_attribute("aria-pressed") == "true"
          and "0/11" in bar.inner_text() and pg.locator("#list").is_visible() and pg.locator("#gg-home").is_hidden())
    pg.click('#sv-mode [data-action="gg-home"][data-v="1"]'); pg.wait_for_timeout(600)
    check("Grand Graph swaps the roster for the Grand Graph: its eleven slots and its two switches", pg.locator("#gg-home .gg-slot").count() == 11 and pg.locator("#list").is_hidden()
          and pg.locator(".toolbar #q").is_hidden() and pg.locator("#gg-home input[data-gg-battle]").count() == 1 and pg.locator("#gg-home input[data-gg-look]").count() == 1
          and bar.locator('[data-v="1"]').get_attribute("aria-pressed") == "true")
    pg.click('#gg-home [data-action="gg-pick"][data-g="10001"]'); pg.wait_for_timeout(400)
    pg.click('#gg-home .gg-pick [data-action="gg-crown"][data-id="miyamoto-musashi"]'); pg.wait_for_timeout(600)
    check("crowning works there, with its count at the top", json.loads(raw(pg, KEY + ":jp:grand"))["s"]["10001"] == "miyamoto-musashi" and "1/11" in bar.inner_text()
          and pg.locator("#gg-home .gg-slot.on").count() == 1)
    pg.click('#gg-home .gg-pick [data-action="goto"]'); pg.wait_for_timeout(800)
    check("opening their page from it goes back to the roster, with their page open", pg.locator("#gg-home").is_hidden() and pg.locator("#list").is_visible()
          and "Miyamoto Musashi" in pg.locator("#dossier").inner_text()[:300] and bar.locator('[data-v="0"]').get_attribute("aria-pressed") == "true")
    badge = pg.locator("#dossier .gg-badge")
    check("their page's crown leads to the Grand Graph", badge.count() == 1 and badge.get_attribute("data-action") == "gg-home")
    badge.click(); pg.wait_for_timeout(600)
    check("which it opens", pg.locator("#gg-home").is_visible() and pg.locator("#gg-home .gg-slot").count() == 11)
    pg.evaluate("document.querySelector('[data-action=tab][data-tab=home]').click()"); pg.wait_for_timeout(400)
    pg.evaluate("document.querySelector('[data-action=tab][data-tab=servants]').click()"); pg.wait_for_timeout(600)
    check("leaving the page and coming back: the roster again", pg.locator("#list").is_visible() and pg.locator("#gg-home").is_hidden())
    # the Grand Score half of Class Score
    pg.evaluate("document.querySelector('[data-action=tab][data-tab=classscore]').click()"); pg.wait_for_timeout(500)
    pg.click('#classscore [data-action="gg-mode"][data-v="grand"]'); pg.wait_for_timeout(500)
    gs = pg.locator('#classscore .cso-card[data-action="sky-open"]')
    check(f"Class Score's other half is the Grand Score: its nine boards as skies, and the way to the Grand Graph ({gs.count()})", gs.count() == 9 and "Grand Saber" in gs.first.inner_text()
          and "1 of 11" in pg.locator("#classscore .gg-where").inner_text() and pg.locator('#classscore .gg-where [data-action="gg-home"]').count() == 1
          and pg.locator("#classscore .gs").count() == 0)
    gs.first.click(); pg.wait_for_timeout(700)
    check("a Grand Score board's sky, for its Grand Servant, with the Grand Score's boards along the top", "Miyamoto Musashi" in pg.locator("#cs-sky .sky-for").inner_text()
          and pg.locator("#cs-sky .csx-sq").count() == 16 and pg.locator("#cs-sky .gg-bpick .csx-tab").count() == 9)
    pg.keyboard.press("Escape"); pg.wait_for_timeout(300)
    pg.click('#classscore .gg-where [data-action="gg-home"]'); pg.wait_for_timeout(700)
    check("and Open the Grand Graph goes to it on Servants", pg.locator("#tab-servants").get_attribute("aria-selected") == "true" and pg.locator("#gg-home .gg-slot").count() == 11)
    pg.click('#gg-home [data-action="gg-score"]'); pg.wait_for_timeout(600)
    check("whose own button leads back to the Grand Score", pg.locator("#tab-classscore").get_attribute("aria-selected") == "true" and pg.locator('#classscore [data-action="gg-mode"][data-v="grand"]').get_attribute("aria-pressed") == "true")
    ctx.close()

    # ---------- a phone ----------
    ctx = b.new_context(viewport={"width": 390, "height": 844}, is_mobile=True, has_touch=True, color_scheme="dark")
    ctx.add_init_script(INIT); ctx.route("https://**", lambda r: r.abort()); ctx.route("https://static.atlasacademy.io/**", aa)
    pg = ctx.new_page(); pg.on("pageerror", lambda e: errs.append(str(e)))
    pg.goto(SEEDED + "#classscore"); ready(pg)
    w = pg.evaluate("[document.documentElement.scrollWidth, innerWidth]")
    check(f"phone: Class Score doesn't scroll sideways ({w})", w[0] <= w[1] + 1)
    pg.locator('#classscore .cso-card[data-b="1"]').tap(); pg.wait_for_timeout(800)
    t = pg.evaluate("""(() => { const k = document.getElementById('cs-sky'), top = k.querySelector('.sky-top').getBoundingClientRect(), side = k.querySelector('.sky-side').getBoundingClientRect(),
      m = k.querySelector('.csx-map').getBoundingClientRect(); return {top: top.bottom, sideTop: side.top, mTop: m.top, mBottom: m.bottom, mLeft: m.left, mRight: m.right, w: innerWidth}; })()""")
    check(f"phone: the whole board between the top and the folded sheet ({t})", t["mTop"] >= t["top"] - 1 and t["mBottom"] <= t["sideTop"] and t["mLeft"] >= 0 and t["mRight"] <= t["w"])
    pg.screenshot(path=f"{sp}/out/v67-sky-phone.png")
    # a toast (Open it's Undo) shows at the top, off the sheet where Open it is
    pg.locator("#cs-sky .csx-sq.can").first.tap(); pg.wait_for_timeout(500)
    pg.locator('#cs-sky .sky-side [data-action="csx-open"]').first.tap(); pg.wait_for_timeout(500)
    o = pg.evaluate("""(() => { const t = document.getElementById('toast').getBoundingClientRect(), s = document.querySelector('#cs-sky .sky-side').getBoundingClientRect();
      return {shown: document.getElementById('toast').classList.contains('show'), tBottom: t.bottom, sTop: s.top, tTop: t.top}; })()""")
    check(f"phone: a toast in the sky sits at the top, clear of the sheet ({o})", o["shown"] and o["tTop"] >= 0 and o["tBottom"] <= o["sTop"] and o["tTop"] < 120)
    ctx.close()
    b.close()

check(f"no page errors ({errs[:3]})", not errs)
print(f"\n{len(fails)} failed" if fails else "\nall passed"); sys.exit(1 if fails else 0)
