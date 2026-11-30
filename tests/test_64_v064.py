import os
# 0.64.0: a Grand Servant's page in blue and gold (74-grand-look.js, 49-grand-look.css).
# - Crowned, their page takes the Grand colours (blue, royal blue, gold) in place of their picture's, with gold for the
#   accent, a gold light in the aura, and the class's 3D background in blue and gold.
# - Stepping down, Undo, another servant's page, or the switch on the Grand Graph page: back to the picture's colours.
# - The NA Chaldea never shows it; the roster is never touched.
import sys, json
from playwright.sync_api import sync_playwright
sp = sys.argv[1]; URL = os.environ.get("FGI_URL") or "file://" + sp
SEEDED = f"{URL}/_seeded.html"
KEY = "spirit-origin-list:v1"
GGP = ["#5aa8ff", "#163a86", "#f0cd72"]
errs, fails = [], []
def check(label, ok):
    print(("PASS " if ok else "FAIL ") + label)
    if not ok: fails.append(label)
INIT = "localStorage.setItem('spirit-origin-list:v1:intro','1');localStorage.setItem('spirit-origin-list:v1:news','9.9.9');"
def raw(pg, k): return pg.evaluate(f"(() => {{ const v = localStorage[{json.dumps(k)}]; return v === undefined ? null : v; }})()")
def ready(pg, ms=1800): pg.wait_for_timeout(ms); pg.wait_for_function("!!window.__fgiRegion", timeout=15000)
def rgb(h): h = h.lstrip("#"); return [int(h[i:i + 2], 16) for i in (0, 2, 4)]
def bluish(h): r, g, b = rgb(h); return b > r + 20 and b >= g

with sync_playwright() as p:
    b = p.chromium.launch()
    ctx = b.new_context(viewport={"width": 1360, "height": 900})
    ctx.add_init_script(INIT); ctx.route("https://**", lambda r: r.abort())
    pg = ctx.new_page(); pg.on("pageerror", lambda e: errs.append(str(e)))
    pg.goto(SEEDED + "#servants"); ready(pg)
    look = lambda: pg.evaluate("window.__fgiGrand.look()")
    open_ = lambda sid, ms=700: (pg.click(f'#list [data-id="{sid}"]'), pg.wait_for_timeout(ms))
    # ---------- NA: no Grand Graph, so no Grand look ----------
    open_("miyamoto-musashi")
    lk = look()
    check(f"NA: a servant's page in their own colours ({lk['p']})", not lk["on"] and lk["p"] != GGP and not lk["setting"])
    na = json.loads(raw(pg, KEY))
    jp = {"servants": [], "parties": [], "guests": []}
    for s in na["servants"]:
        if s["id"] in ("miyamoto-musashi", "mysterious-executor-c-i-e-l"): s = dict(s, level=100, skills=[10, 10, 10])
        if s["id"] in ("miyamoto-musashi", "mysterious-executor-c-i-e-l", "ivan-the-terrible"): jp["servants"].append(s)
    pg.evaluate(f"localStorage.setItem('{KEY}:region', 'jp'); localStorage['{KEY}:jp'] = {json.dumps(json.dumps(jp))};")
    na_raw = raw(pg, KEY)
    pg.reload(); ready(pg, 2500)

    # ---------- JP: crowned, blue and gold ----------
    open_("miyamoto-musashi")
    before = look()
    check(f"not crowned yet: their picture's colours ({before['p']})", not before["on"] and before["p"] != GGP and before["setting"])
    pg.click('#dossier .gg-can [data-action="gg-me"]'); pg.wait_for_timeout(700)
    lk = look()
    check(f"crowned: the page turns blue and gold at once ({lk['p']}, {lk['acc']})", lk["on"] and lk["p"] == GGP and lk["acc"] == "#f0cd72" and lk["aura"]
          and pg.evaluate("document.documentElement.classList.contains('gg-look')"))
    check(f"the class's own 3D background, in blue ({lk['bg']} vs {before['bg']})", lk["bg"] and before["bg"] and lk["bg"]["kind"] == before["bg"]["kind"] == "blades"
          and bluish(lk["bg"]["c"]) and lk["bg"] != before["bg"])
    gold = pg.evaluate("getComputedStyle(document.querySelector('#dossier .d-head h2')).color")
    check(f"the name in gold ({gold})", gold in ("rgb(125, 90, 16)", "rgb(240, 205, 114)"))
    pg.evaluate("document.getElementById('dossier').scrollTop = 0; window.scrollTo(0, 0)"); pg.wait_for_timeout(1500); pg.screenshot(path=f"{sp}/out/v64-grand-light.png")
    pg.emulate_media(color_scheme="dark"); pg.reload(); ready(pg, 2500); open_("miyamoto-musashi", 1500)
    lk2 = look()
    check(f"dark too ({lk2['bg']})", lk2["on"] and lk2["p"] == GGP and bluish(lk2["bg"]["c"]) and pg.evaluate("getComputedStyle(document.querySelector('#dossier .d-head h2')).color") == "rgb(240, 205, 114)")
    pg.screenshot(path=f"{sp}/out/v64-grand-dark.png")
    pg.emulate_media(color_scheme="light"); pg.reload(); ready(pg, 2500); open_("miyamoto-musashi")
    # Undo puts their colours back
    pg.evaluate("localStorage['spirit-origin-list:v1:jp:grand'] = JSON.stringify({s: {}})"); open_("ivan-the-terrible", 300); open_("miyamoto-musashi")
    pg.click('#dossier .gg-can [data-action="gg-me"]'); pg.wait_for_timeout(700)
    check("crowned again from their page", look()["on"])
    pg.click("#toast .toast-btn"); pg.wait_for_timeout(700)
    lk = look()
    check(f"Undo: their own colours again ({lk['p']})", not lk["on"] and lk["p"] == before["p"] and not lk["aura"])
    pg.click('#dossier .gg-can [data-action="gg-me"]'); pg.wait_for_timeout(700)
    # another servant's page isn't Grand; back on the Grand Servant's it is
    open_("ivan-the-terrible")
    check("another servant's page: their own colours", not look()["on"] and look()["p"] != GGP)
    open_("miyamoto-musashi")
    check("back on the Grand Saber's: blue and gold", look()["on"] and look()["p"] == GGP)
    # other tabs: the page's own colours
    pg.evaluate("location.hash = '#home'"); pg.wait_for_timeout(600)
    check("another tab: not Grand", not look()["on"])

    # ---------- the switch on the Grand Graph page ----------
    pg.evaluate("location.hash = '#classscore'"); pg.wait_for_timeout(500)
    if pg.locator('#classscore [data-action="gg-mode"][data-v="grand"][aria-pressed="false"]').count(): pg.click('#classscore [data-action="gg-mode"][data-v="grand"]'); pg.wait_for_timeout(400)
    sw = pg.locator("#classscore input[data-gg-look]")
    check("Grand Graph has the switch, on", sw.count() == 1 and sw.is_checked())
    sw.uncheck(); pg.wait_for_timeout(400)
    check("off: kept with the Grand Graph", json.loads(raw(pg, KEY + ":jp:grand")).get("look") is False)
    pg.evaluate("location.hash = '#servants'"); pg.wait_for_timeout(500); open_("miyamoto-musashi")
    lk = look()
    check(f"switched off: the Grand Saber's page in their picture's colours ({lk['p']})", not lk["on"] and lk["p"] == before["p"] and pg.locator("#dossier .gg-badge").count() == 1)
    pg.evaluate("location.hash = '#classscore'"); pg.wait_for_timeout(400); pg.locator("#classscore input[data-gg-look]").check(); pg.wait_for_timeout(300)
    pg.evaluate("location.hash = '#servants'"); pg.wait_for_timeout(500); open_("miyamoto-musashi")
    check("on again", look()["on"] and "look" not in json.loads(raw(pg, KEY + ":jp:grand")))
    lv = lambda d: sorted((s["id"], s.get("level"), s.get("skills")) for s in d["servants"])
    check("the roster's servants weren't touched (the NA Chaldea not at all)", raw(pg, KEY) == na_raw and lv(json.loads(raw(pg, KEY + ":jp"))) == lv(jp))
    check(f"no page errors ({errs[:2]})", not errs)
    b.close()
print(("FAILED: " + str(len(fails))) if fails else "ALL PASSED")
sys.exit(1 if fails else 0)
