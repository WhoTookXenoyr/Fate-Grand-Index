import os
# 0.99.0-beta: the battle sprite on a servant's own page and in Past Chaldea: it's drawn, it follows the picture, it moves and it stops.
import sys
from playwright.sync_api import sync_playwright
sp = sys.argv[1]; URL = os.environ.get("FGI_URL") or "file://" + sp
REAL = os.environ.get("FGI_SHOTS")  # a folder: with the game's own pictures, for a look at it
errs, fails = [], []
def check(label, ok):
    print(("PASS " if ok else "FAIL ") + label)
    if not ok: fails.append(label)
SEE = """(q) => { const d = document.querySelector(q), s = d.querySelector('.spr-sec'); if (!s) return null;
  return {t: s.querySelector('h3 small').textContent, f: s.dataset.spr, looks: [...s.querySelectorAll('.spr-looks button')].map((x) => x.textContent), on: [...s.querySelectorAll('.spr-looks [aria-pressed="true"]')].map((x) => x.textContent).join(),
    state: s.querySelector('.spr-stage').dataset.state, cv: s.querySelectorAll('canvas').length, all: document.querySelectorAll('canvas.spr-cv').length, play: s.querySelector('[data-action="spr-play"]').textContent, over: d.scrollWidth - d.clientWidth}; }"""
# how much of the stage is painted, and the picture itself to compare two moments
INK = """() => { __fgiSprites.draw(); const c = document.createElement('canvas'); c.width = 120; c.height = 90; const g = c.getContext('2d'); g.drawImage(__fgiSprites.s.cv, 0, 0, 120, 90); const d = g.getImageData(0, 0, 120, 90).data; let n = 0, x = 0, h = 0; for (let i = 0; i < d.length; i += 4) { if (d[i + 3] > 40) { n++; x += (i / 4) % 120; } h = (h * 31 + d[i + 3] + d[i]) | 0; } return {n, x: n ? x / n : 0, h}; }"""
def page(b, w=1280, h=900, motion="no-preference", look="beta", layout="modern", bad=False):
    ctx = b.new_context(viewport={"width": w, "height": h}, color_scheme="light", has_touch=w < 900, reduced_motion=motion, device_scale_factor=2 if REAL else 1); pg = ctx.new_page(); pg.asked = []
    pg.add_init_script("""const P='spirit-origin-list:v1:';for (const [k, v] of Object.entries({intro:'1',news:'9.9.9',theme:'light',ui:JSON.stringify({look:'%s'}),layout:'%s'})) localStorage.setItem(P + k, v);""" % (look, layout))
    pg.on("pageerror", lambda e: errs.append(str(e)))
    pg.on("request", lambda r: pg.asked.append(r.url) if "/data/sprites/" in r.url or "/textures/" in r.url else None)
    pg.route("https://fonts.**", lambda r: r.abort()); pg.route("https://api.atlasacademy.io/**", lambda r: r.fulfill(status=404, body="{}"))
    if not REAL: pg.route("https://static.atlasacademy.io/**", lambda r: r.fulfill(path=f"{sp}/ph_face.png", content_type="image/png", headers={"access-control-allow-origin": "*"}))
    if bad: pg.route("**/data/sprites/**", lambda r: r.fulfill(status=404, body=""))
    return pg
def own(pg, name):
    pg.goto(f"{URL}/_seeded.html#servants"); pg.wait_for_timeout(1500)
    pg.evaluate("(n) => [...document.querySelectorAll('#list .row[data-id]')].find((x) => x.textContent.includes(n)).click()", name); pg.wait_for_selector("#dossier.open .spr-sec"); pg.wait_for_timeout(500)
def ready(pg, q):
    pg.evaluate("(q) => document.querySelector(q + ' .spr-sec').scrollIntoView({block: 'center'})", q); pg.wait_for_selector(q + ' .spr-stage[data-state="on"]', timeout=20000)
def shot(pg, n, q):
    if REAL: pg.wait_for_timeout(600); pg.locator(q).first.screenshot(path=f"{REAL}/{n}.png")
with sync_playwright() as p:
    b = p.chromium.launch(args=["--enable-unsafe-swiftshader"]); pg = page(b)  # (WebGL without a graphics card)
    # Past Chaldea: Altria, three looks in one file and a costume of its own
    pg.goto(f"{URL}/_seeded.html#past/2"); pg.wait_for_selector("#pc-dlg .spr-sec"); D = "#pc-dlg"
    check(f"nothing is loaded before the sprite is in view ({pg.asked})", not pg.asked or pg.evaluate("__fgiSprites.s.seen"))
    ready(pg, D); a = pg.evaluate(SEE, D); shot(pg, "past-altria", D + " .spr-sec")
    check(f"Past Chaldea shows the first stage's sprite, with the other looks under it ({a})", a["t"] == "Stage 1" and a["f"] == "100100.1" and a["looks"][:3] == ["Stage 1", "Stage 2", "Stages 3 and 4"] and len(a["looks"]) == 4 and a["cv"] == 1)
    i = pg.evaluate(INK); check(f"and it's painted ({i})", i["n"] > 300)
    n = len(pg.asked); pg.click(D + ' .spr-looks [data-i="2"]'); pg.wait_for_timeout(300); c = pg.evaluate(SEE, D); j = pg.evaluate(INK)
    check(f"another look in the same file needs no download ({c['f']}, {i['n']} → {j['n']})", c["f"] == "100100.3" and c["on"] == "Stages 3 and 4" and len(pg.asked) == n and j["n"] != i["n"])
    pg.evaluate("document.querySelector('#pc-dlg [data-action=\"pc-pic\"][data-k=\"1\"]').click()"); pg.wait_for_timeout(200); c = pg.evaluate(SEE, D)
    check(f"another picture takes the sprite with it ({c['t']})", c["f"] == "100100.2")
    pg.evaluate("document.querySelector('#pc-dlg [data-action=\"pc-pic\"][data-k=\"4\"]').click()"); ready(pg, D); c = pg.evaluate(SEE, D); shot(pg, "past-costume", D + " .spr-sec")
    check(f"a costume has its own ({c['t']}, {c['f']})", c["f"].startswith("100130.") and c["on"] == c["looks"][3])
    # it moves, and stops
    m = pg.evaluate("() => new Promise((r) => { const t = __fgiSprites.s.t; setTimeout(() => r(__fgiSprites.s.t - t), 700); })"); pg.click(D + ' [data-action="spr-play"]'); m2 = pg.evaluate("() => new Promise((r) => { const t = __fgiSprites.s.t; setTimeout(() => r(__fgiSprites.s.t - t), 400); })")
    check(f"it moves, and Pause stops it ({m:.2f} s, {m2:.2f} s)", m > .3 and m2 == 0 and pg.evaluate(SEE, D)["play"] == "Play")
    x = pg.evaluate(INK)["x"]; pg.click(D + ' [data-action="spr-turn"]'); x2 = pg.evaluate(INK)["x"]; check(f"Turn around mirrors it ({x:.1f}, {x2:.1f})", abs(x + x2 - 119) < 3)
    pg.click(D + ' [data-action="spr-play"]'); pg.evaluate("document.querySelector('#pc-dlg .pcd-panel').scrollTop = 0"); pg.wait_for_timeout(300)
    far = pg.evaluate("() => { const r = document.querySelector('#pc-dlg .spr-stage').getBoundingClientRect(); return r.top > innerHeight + 130; }")
    if far: check("out of sight it isn't drawn", pg.evaluate("!__fgiSprites.s.seen && !__fgiSprites.s.raf"))
    pg.evaluate("document.querySelector('#pc-dlg [data-action=\"pc-close\"]').click()"); check("closing it frees the graphics card", pg.evaluate("!__fgiSprites.s.g && !__fgiSprites.s.D"))
    pg.context.close()
    # your own page, in the looks and on a phone
    for look, layout, w in (("beta", "modern", 1280), ("paper", "compact", 1280), ("classic", "modern", 390)):
        pg = page(b, w=w, look=look, layout=layout, motion="reduce" if w < 900 else "no-preference"); own(pg, "Lady Avalon"); D = "#dossier"; ready(pg, D); a = pg.evaluate(SEE, D); i = pg.evaluate(INK); shot(pg, f"own-{look}-{w}", D + " .spr-sec")
        at = pg.evaluate("(() => { const l = [...document.querySelectorAll('#dossier .d-sec')]; return [l.findIndex((x) => x.matches('.sp-info')), l.findIndex((x) => x.matches('.spr-sec')), l.findIndex((x) => x.matches('.sk-sec'))]; })()")
        check(f"{look}, {layout}, {w}px: on your own page, between Servant info and Skills ({at}, {a['f']}, {i['n']}, {a['over']})", at[0] < at[1] < at[2] and a["cv"] == a["all"] == 1 and i["n"] > 300 and a["over"] <= 0)
        check(f"{look}: {'paused with reduced motion' if w < 900 else 'moving'}", a["play"] == ("Play" if w < 900 else "Pause"))
        if look == "beta":
            n = len(pg.asked); pg.evaluate("document.querySelector('#dossier [data-action=\"bump\"][data-f=\"level\"]').click()"); pg.wait_for_timeout(900)
            check("a redraw of the page keeps the sprite, without asking for it again", pg.evaluate(SEE, D)["state"] == "on" and len(pg.asked) == n)
            pg.evaluate("document.querySelector('#dossier .stage-list [data-slot=\"3\"], #dossier .stage-list button:nth-child(3)').click()"); pg.wait_for_timeout(500); ready(pg, D)
            check(f"stage 3's picture brings stage 3's sprite ({pg.evaluate(SEE, D)['t']})", "3" in pg.evaluate(SEE, D)["t"])
        pg.context.close()
    pg = page(b, bad=True); own(pg, "Lady Avalon"); pg.evaluate("document.querySelector('#dossier .spr-sec').scrollIntoView({block: 'center'})"); pg.wait_for_selector('#dossier .spr-stage[data-state="bad"]')
    check("a sprite that can't be loaded says so", "couldn't be loaded" in pg.evaluate("document.querySelector('#dossier .spr-say').textContent")); pg.context.close()
    b.close()
print("page errors:", errs)
print("FAILED:", fails) if fails else print("all passed")
sys.exit(1 if fails or errs else 0)
