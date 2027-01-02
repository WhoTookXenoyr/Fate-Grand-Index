import os
# 0.88.0-beta: the Paper look (Settings -> Look): its colours, square corners and letters, nothing drawn behind the page,
# kept after a reload, and New is exactly what it was once you go back.
import sys
from playwright.sync_api import sync_playwright
sp = sys.argv[1]; URL = os.environ.get("FGI_URL") or "file://" + sp
SEEDED = f"{URL}/_seeded.html"
errs, fails = [], []
def check(label, ok):
    print(("PASS " if ok else "FAIL ") + label)
    if not ok: fails.append(label)
INIT = """localStorage.setItem('spirit-origin-list:v1:intro','1');localStorage.setItem('spirit-origin-list:v1:news','9.9.9');localStorage.setItem('spirit-origin-list:v1:bg3d','on');
  if (!localStorage.getItem('spirit-origin-list:v1:theme')) localStorage.setItem('spirit-origin-list:v1:theme', 'light');
  new MutationObserver((m, o) => { if (document.body) { window.__first = document.documentElement.getAttribute('data-skin'); o.disconnect(); } }).observe(document, {childList: true, subtree: true});"""
LOOK = """(() => { const cs = (s) => getComputedStyle(document.querySelector(s)), v = (n) => cs('html').getPropertyValue(n).trim(), c = document.querySelector('.set-card');
  return {font: !!document.getElementById('paper-fonts'), skin: document.documentElement.getAttribute('data-skin'), ui: document.documentElement.getAttribute('data-ui'), bg: v('--bg'), panel: v('--panel'), ink: v('--ink'), muted: v('--muted'), gold: v('--gold'), g: ['--g1', '--g2', '--g3'].map((n) => document.documentElement.style.getPropertyValue(n).trim()),
    card: [cs('.set-card').borderTopLeftRadius, cs('.set-card').borderTopWidth, getComputedStyle(c).boxShadow], btn: cs('.set-card .btn').borderTopLeftRadius, head: cs('.top-title').fontFamily.split(',')[0], body: cs('body').fontFamily.split(',')[0],
    on: document.querySelector('[data-action="ui-look"][aria-pressed="true"]').dataset.v, three: [...document.querySelectorAll('[data-action="ui-look"]')].map((b) => b.textContent), rows: ['bg3d', 'bg3dfx', 'bg3dcls', 'bg3dq', 'scenecam'].filter((k) => document.querySelector('.set-' + k).offsetParent)}; })()"""
BACK = "['.idle-bg', '.bg3d', '.aura', '.page-emblem', '.page-class', '.page-fx', '.story-bg'].filter((s) => { const e = document.querySelector(s); return e && getComputedStyle(e).display !== 'none'; })"
def lum(h):
    c = [int(h[i:i + 2], 16) / 255 for i in (1, 3, 5)]; c = [x / 12.92 if x <= 0.03928 else ((x + 0.055) / 1.055) ** 2.4 for x in c]
    return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]
def contrast(a, b): x, y = sorted([lum(a), lum(b)], reverse=True); return (x + 0.05) / (y + 0.05)
def pick(pg, v): pg.locator(f'[data-action="ui-look"][data-v="{v}"]').click(); pg.wait_for_function(f"document.querySelector('[data-action=\"ui-look\"][aria-pressed=\"true\"]').dataset.v === '{v}'"); pg.wait_for_timeout(1800) # (colours ease over 1.6 s)
with sync_playwright() as p:
    b = p.chromium.launch(); ctx = b.new_context(viewport={"width": 1280, "height": 800}, color_scheme="light"); pg = ctx.new_page(); pg.add_init_script(INIT)
    pg.on("pageerror", lambda e: errs.append(str(e)))
    pg.route("https://fonts.**", lambda r: r.abort()); pg.route("https://api.atlasacademy.io/**", lambda r: r.fulfill(status=404, body="{}"))
    pg.route("https://static.atlasacademy.io/**", lambda r: r.fulfill(path=f"{sp}/ph_face.png", content_type="image/png"))
    pg.goto(SEEDED + "#settings"); pg.wait_for_timeout(2200); new = pg.evaluate(LOOK)
    check(f"Settings has three looks, and New is on until you pick another ({new['three']})", new["three"] == ["New", "Paper", "Classic"] and new["on"] == "beta" and new["skin"] is None and not new["font"])
    pick(pg, "paper"); l = pg.evaluate(LOOK)
    check(f"Paper: its own colours and letters ({l['bg']}, {l['g']}, {l['head']}, {l['body']})", l["skin"] == "paper" and l["ui"] == "beta" and l["g"] == ["#f8f9fa"] * 3 and l["head"].strip('"') == "Grenze" and l["body"].strip('"') == "Literata" and l["font"])
    check(f"square, flat panels ({l['card']}, {l['btn']})", l["card"] == ["0px", "0px", "none"] and l["btn"] == "3px" and new["card"][0] != "0px")
    check(f"nothing is behind the page, and Settings doesn't offer it ({pg.evaluate(BACK)}, {l['rows']})", pg.evaluate(BACK) == [] and l["rows"] == [] and len(new["rows"]) == 5)
    pg.locator("#theme-tgl").click(); pg.wait_for_timeout(1800); d = pg.evaluate(LOOK)
    for n, c in (("light", l), ("dark", d)):
        r = [round(contrast(c[a], c[z]), 1) for a, z in (("ink", "bg"), ("ink", "panel"), ("muted", "bg"), ("muted", "panel"), ("gold", "panel"), ("gold", "bg"))]
        check(f"{n}: everything reads ({r})", min(r) >= 4.5 and min(r[:2]) > 11)
    check(f"the dark one is black ({d['bg']}, {d['g']})", d["bg"] == "#000000" and d["g"] == ["#000000"] * 3)
    pg.reload(); pg.wait_for_timeout(1200); l2 = pg.evaluate(LOOK)
    check("it's kept, and there from the page's first moment", l2["skin"] == "paper" and l2["on"] == "paper" and pg.evaluate("window.__first") == "paper")
    pg.evaluate("document.querySelector('[data-action=\"fonts\"]').click()"); pg.wait_for_selector("#font-dlg[open]"); pg.select_option("#font-body", "Calibri"); fnt = pg.evaluate("[document.documentElement.style.getPropertyValue('--f-body'), [...document.querySelectorAll('#font-body optgroup')].map((x) => x.label), document.querySelector('#font-body').textContent.includes('Comic')]")
    pg.click('[data-action="font-reset"]'); gone = pg.evaluate("document.documentElement.style.getPropertyValue('--f-body')"); pg.click('[data-action="font-close"]')
    check(f"the standard fonts are there to pick, and leave again ({fnt}, {gone!r})", fnt[0].startswith('"Calibri", "Carlito"') and "Standard fonts" in fnt[1] and not fnt[2] and gone == "")
    # a servant's page: plain paper too, whatever the colours of their picture
    pg.goto(SEEDED + "#servants"); pg.wait_for_timeout(1000); pg.evaluate("document.querySelector('#list .row[data-id]').click()"); pg.wait_for_timeout(2000)
    s = pg.evaluate("(() => { const c = getComputedStyle(document.getElementById('dossier')); return [c.borderTopWidth, c.borderTopLeftRadius, c.boxShadow, ['--g1', '--g2', '--g3'].map((n) => document.documentElement.style.getPropertyValue(n).trim())]; })()")
    check(f"a servant's page is a plain sheet with one dark line ({s})", s == ["2px", "0px", "none", ["#000000"] * 3] and pg.evaluate(BACK) == [])
    over = []
    for t in ("home", "servants", "ces", "interludes", "story", "quests", "summon", "parties", "ranking", "versus", "battle", "mystic", "codes", "materials", "classscore", "past", "settings"):
        pg.goto(SEEDED + "#" + t); pg.wait_for_timeout(350); w = pg.evaluate("document.documentElement.scrollWidth - innerWidth")
        if w > 0: over.append((t, w))
    check(f"no page is wider than the window ({over})", not over)
    # and back
    pg.locator("#theme-tgl").click(); pick(pg, "beta"); back = pg.evaluate(LOOK); diff = [k for k in new if new[k] != back[k] and k != 'font']
    check(f"New is what it was before ({diff})", not diff)
    b.close()
check(f"no page errors ({errs[:3]})", not errs)
print("ALL PASSED" if not fails else f"{len(fails)} FAILED"); sys.exit(1 if fails else 0)
