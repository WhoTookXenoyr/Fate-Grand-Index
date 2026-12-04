import os
# 0.66.2: the bughunt (Noyr, 4 Dec: "extensively bughunt the website today… nitpick and fix it").
# - Story's background: the shooting stars stay out of sight until they fly (they sat still as lines for 3 s and 9 s).
# - "Draft saved" in the Workshop fades in and stays (it dimmed to 70% and jumped back).
# - The theme switch's sun rays and stars hold still with reduced motion; nothing else moves then either.
# - The note about empty parts counts Guests as Guests.
# - The New look doesn't title Story and Past Chaldea twice.
# - The stage art's crossfade: no blur filter, and the old picture holds until the new one is ready.
import sys, json
from playwright.sync_api import sync_playwright
sp = sys.argv[1]; URL = os.environ.get("FGI_URL") or "file://" + sp
SEEDED = f"{URL}/_seeded.html"
errs, fails = [], []
def check(label, ok):
    print(("PASS " if ok else "FAIL ") + label)
    if not ok: fails.append(label)
INIT = "localStorage.setItem('spirit-origin-list:v1:intro','1');localStorage.setItem('spirit-origin-list:v1:news','9.9.9');"
def ready(pg, ms=1800): pg.wait_for_timeout(ms); pg.wait_for_function("!!window.__fgiRegion", timeout=15000)
KF = """(n) => { for (const sh of document.styleSheets) { let rs; try { rs = sh.cssRules; } catch (e) { continue; }
  for (const r of rs) if (r.type === 7 && r.name === n) return [...r.cssRules].map((k) => k.keyText + '{' + k.style.cssText + '}').join(' '); } return null; }"""

with sync_playwright() as p:
    b = p.chromium.launch()
    def aa(r):
        u = r.request.url
        r.fulfill(path=f"{sp}/{'ph_art.png' if ('/CharaGraph/' in u or '/NarrowFigure/' in u) else 'ph_face.png'}", content_type="image/png")
    ctx = b.new_context(viewport={"width": 1440, "height": 900})
    ctx.add_init_script(INIT); ctx.route("https://**", lambda r: r.abort()); ctx.route("https://static.atlasacademy.io/**", aa)
    pg = ctx.new_page(); pg.on("pageerror", lambda e: errs.append(str(e)))
    pg.goto(SEEDED + "#story"); ready(pg, 2200)

    # ---------- Story's shooting stars ----------
    # (a chapter's backdrop as storyPaint draws it for a starry chapter; the stars wait 3 s and 9 s before their first run)
    sh = pg.evaluate("""() => { const d = document.createElement('div'); d.className = 'story-bg on'; d.dataset.m = 'stars'; d.innerHTML = '<b class="sb-shoot"></b><b class="sb-shoot s2"></b>';
      document.body.append(d); const r = [...d.querySelectorAll('.sb-shoot')].map((e) => [getComputedStyle(e).opacity, Math.round(e.getAnimations()[0].currentTime || 0)]); d.remove(); return r; }""")
    check(f"Story's shooting stars are out of sight until they fly ({sh})", len(sh) == 2 and all(x[0] == "0" and x[1] < 3000 for x in sh))
    heads = pg.evaluate("[getComputedStyle(document.querySelector('#view-story .st-head h2')).display, document.querySelector('#view-story .st-head .st-pos') ? getComputedStyle(document.querySelector('#view-story .st-head .st-pos')).display : 'none']")
    check(f"the New look names Story once, in the bar; the line about where you are stays ({heads})", heads[0] == "none" and heads[1] != "none")
    pg.evaluate("document.querySelector('[data-action=tab][data-tab=past]').click()"); pg.wait_for_timeout(900)
    check("and Past Chaldea once", pg.evaluate("getComputedStyle(document.querySelector('#view-past .pc-intro > h2')).display") == "none")

    # ---------- the Workshop's "Draft saved" and the art's crossfade ----------
    ws = pg.evaluate(KF, "wsflash")
    check(f"\"Draft saved\" fades in and stays ({ws})", ws and ws.rstrip().endswith("opacity: 1;}") and "0.7" not in ws)
    art = [pg.evaluate(KF, "artIn"), pg.evaluate(KF, "artOut")]
    check(f"the stage art's crossfade moves only transform and opacity ({art})", all(a and "filter" not in a for a in art))

    # ---------- the note about empty parts ----------
    note = pg.locator("#fill-note").inner_text()
    check(f"the note counts servants and Guests apart ({note[:70]!r})", note.startswith("22 servants and 5 Guests have empty parts") or note.startswith("22 servants and 5 Guests"))

    # ---------- the crossfade holds the old picture until the new one is ready ----------
    pg.evaluate("document.querySelector('[data-action=tab][data-tab=servants]').click()"); pg.wait_for_timeout(900)
    ok = pg.evaluate("""() => new Promise((res) => {
      const fr = document.querySelector('#dossier .art-frame'); if (!fr) return res('no frame');
      res('frame');
    })""")
    css = pg.evaluate("""() => { const i = document.createElement('img'); i.className = 'art-wait'; const g = document.createElement('img'); g.className = 'art-ghost art-hold';
      const fr = document.querySelector('#dossier .art-frame'); fr.append(i, g); const r = [getComputedStyle(i).opacity, getComputedStyle(g).animationName]; i.remove(); g.remove(); return r; }""")
    check(f"a new picture waits unseen while the old one holds still ({css})", ok == "frame" and css == ["0", "none"])
    ctx.close()

    # ---------- reduced motion: nothing moves, the theme switch included ----------
    ctx = b.new_context(viewport={"width": 1440, "height": 900}, reduced_motion="reduce")
    ctx.add_init_script(INIT); ctx.route("https://**", lambda r: r.abort()); ctx.route("https://static.atlasacademy.io/**", aa)
    pg = ctx.new_page(); pg.on("pageerror", lambda e: errs.append(str(e)))
    moving = {}
    pg.goto(SEEDED + "#home"); ready(pg)
    for t in ["home", "servants", "story", "classscore", "settings"]:
        pg.evaluate(f"document.querySelector('[data-action=tab][data-tab=\"{t}\"]').click()"); pg.wait_for_timeout(900)
        n = pg.evaluate("document.getAnimations().filter((a) => a.playState === 'running').map((a) => a.animationName || a.transitionProperty)")
        if n: moving[t] = n
    check(f"with reduced motion nothing keeps moving on Home, Servants, Story, Class Score or Settings ({moving})", not moving)
    ctx.close()
    b.close()

check(f"no page errors ({errs[:3]})", not errs)
print(f"\n{len(fails)} failed" if fails else "\nall passed"); sys.exit(1 if fails else 0)
