import os
# 0.89.0-beta: the small Holy Grail beside a servant's stars: plain past their own max level, a star from Lv 100, a ring
# around it at Lv 120, and it follows + Level.
import sys
from playwright.sync_api import sync_playwright
sp = sys.argv[1]; URL = os.environ.get("FGI_URL") or "file://" + sp
SEEDED = f"{URL}/_seeded.html"
errs, fails = [], []
def check(label, ok):
    print(("PASS " if ok else "FAIL ") + label)
    if not ok: fails.append(label)
INIT = "localStorage.setItem('spirit-origin-list:v1:intro','1');localStorage.setItem('spirit-origin-list:v1:news','9.9.9');"
CAP = {0: 65, 1: 60, 2: 65, 3: 70, 4: 80, 5: 90}
def want(r, lv): return 0 if lv <= CAP[r] else 3 if lv >= 120 else 2 if lv >= 100 else 1
with sync_playwright() as p:
    b = p.chromium.launch(); pg = b.new_page(viewport={"width": 1280, "height": 900}); pg.add_init_script(INIT)
    pg.on("pageerror", lambda e: errs.append(str(e)))
    pg.route("https://fonts.**", lambda r: r.abort()); pg.route("https://api.atlasacademy.io/**", lambda r: r.fulfill(status=404, body="{}"))
    pg.route("https://static.atlasacademy.io/**", lambda r: r.fulfill(path=f"{sp}/ph_face.png", content_type="image/png"))
    pg.goto(SEEDED + "#servants"); pg.wait_for_timeout(1500)
    rows = pg.evaluate("""[...document.querySelectorAll('#list .row[data-id]')].filter((r) => r.querySelector('.row-lv')).map((r) => { const g = r.querySelector('.gr-ic');
      return {id: r.dataset.id, r: parseInt(r.querySelector('.stars').getAttribute('aria-label')), lv: parseInt(r.querySelector('.row-lv').textContent.replace('Lv ', '')) || 0, g: g ? +g.dataset.gr : 0, ok: !g || (g.complete && g.naturalWidth > 0 && g.getBoundingClientRect().height > 8)}; })""")
    bad = [x for x in rows if x["g"] != want(x["r"], x["lv"]) or not x["ok"]]
    check(f"every servant in the list has the grail of their level ({len(rows)} rows, grails {sorted({x['g'] for x in rows})}, wrong: {bad[:3]})", len(rows) > 5 and not bad)
    # one servant through every step, with the level field's own buttons and quick set
    five = next(x for x in rows if x["r"] == 5)
    pg.evaluate("(id) => document.querySelector(`#list .row[data-id=\"${id}\"]`).click()", five["id"]); pg.wait_for_timeout(900)
    HEAD = "(() => { const g = document.querySelector('#dossier .d-meta > .gr-ic'); return g ? [+g.dataset.gr, g.alt] : [0, '']; })()"
    got = {}
    for q in ("ql-lv",):
        for lv in (90, 100, 120):
            pg.evaluate("(lv) => [...document.querySelectorAll('#dossier button')].find((b) => b.textContent.includes('Lv ' + lv) || (lv === 90 && b.textContent.includes('Max level'))).click()", lv); pg.wait_for_timeout(500)
            got[lv] = pg.evaluate(HEAD)
    check(f"the servant page follows the level ({got})", [got[k][0] for k in (90, 100, 120)] == [0, 2, 3] and got[120][1] == "Grailed to Lv 120")
    pg.evaluate("(() => { [...document.querySelectorAll('#dossier button')].find((b) => b.textContent.includes('Max level')).click(); })()"); pg.wait_for_timeout(500)
    pg.evaluate("document.querySelector('#dossier [data-action=\"bump\"][data-f=\"level\"][data-d=\"1\"]').click()"); pg.wait_for_timeout(500)
    check(f"one level past the max is the plain grail ({pg.evaluate(HEAD)})", pg.evaluate(HEAD)[0] == 1)
    pg.screenshot(path=f"{sp}/out/87_page.png")
    cut = pg.evaluate("[...document.querySelectorAll('#list .row .gr-ic')].filter((g) => { const a = g.getBoundingClientRect(), r = g.closest('.row').getBoundingClientRect(); let e = g.parentElement, bad = a.width < 8 || a.right > r.right; while (!e.matches('.row')) { const b = e.getBoundingClientRect(); if (getComputedStyle(e).overflowX !== 'visible' && a.right > b.right + 1) bad = true; e = e.parentElement; } return bad; }).length")
    check(f"with a servant page open beside it, the list still shows every grail (cut off: {cut})", cut == 0)
    # a phone's list hides the stars, not the grail
    pg.goto(SEEDED + "#servants"); pg.set_viewport_size({"width": 390, "height": 844}); pg.wait_for_timeout(900)
    seen = pg.evaluate("[...document.querySelectorAll('#list .row .gr-ic')].every((g) => g.getBoundingClientRect().width > 8) && document.documentElement.scrollWidth <= innerWidth")
    check("they show on a phone, and nothing gets wider than it", seen)
    b.close()
check(f"no page errors ({errs[:3]})", not errs)
print("ALL PASSED" if not fails else f"{len(fails)} FAILED"); sys.exit(1 if fails else 0)
