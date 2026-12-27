import os
# 0.87.4-beta: a Noble Phantasm value you wrote yourself has its unit, and an Overcharge effect says it's before damage.
import sys
from playwright.sync_api import sync_playwright
sp = sys.argv[1]; URL = os.environ.get("FGI_URL") or "file://" + sp
SEEDED = f"{URL}/_seeded.html"
errs, fails = [], []
def check(label, ok):
    print(("PASS " if ok else "FAIL ") + label)
    if not ok: fails.append(label)
INIT = "localStorage.setItem('spirit-origin-list:v1:intro','1');localStorage.setItem('spirit-origin-list:v1:news','9.9.9');localStorage.setItem('spirit-origin-list:v1:summon',JSON.stringify({anim:false}));"
def K(pg): return pg.evaluate("JSON.parse(localStorage.getItem('spirit-origin-list:v1:workshop') || 'null')")["k"]
def tap(pg, sel, ms=400): pg.click(sel); pg.wait_for_timeout(ms)
def add_fx(pg, e, w="sk"): tap(pg, f'[data-ws="fx-add"][data-w="{w}"]', 200); tap(pg, f".ws-pal [data-ws='fx-pick'][data-e='{e}']")
def new_page(b, **kw):
    pg = b.new_context(**kw).new_page(); pg.add_init_script(INIT); pg.on("pageerror", lambda e: errs.append(str(e)))
    pg.route("https://fonts.**", lambda r: r.abort()); pg.route("https://api.atlasacademy.io/**", lambda r: r.fulfill(status=404, body="{}"))
    pg.route("https://static.atlasacademy.io/**", lambda r: r.fulfill(path=f"{sp}/{'ph_art.png' if 'CharaGraph' in r.request.url else 'ph_face.png'}", content_type="image/png"))
    pg.goto(SEEDED + "#servants"); pg.wait_for_timeout(1500)
    tap(pg, '#view-servants .toolbar [data-action="ws-new"]'); tap(pg, '[data-ws="blank"]'); tap(pg, '[data-ws="blank-go"][data-r="5"]'); return pg
def typ(pg, sel, v):
    pg.evaluate("([s, v]) => { const e = document.querySelector(s); e.value = v; e.dispatchEvent(new Event(e.tagName === 'SELECT' ? 'change' : 'input', {bubbles: true})); if (e.tagName === 'SELECT') e.dispatchEvent(new Event('input', {bubbles: true})); }", [sel, v]); pg.wait_for_timeout(400)
def rows(pg): return [[c.strip() for c in r.split("\t")] for t in pg.locator(".ws-ntab tbody").all_inner_texts() for r in t.split("\n") if r.strip()]
with sync_playwright() as p:
    b = p.chromium.launch(); pg = new_page(b, viewport={"width": 1440, "height": 1300}); typ(pg, "#ws-name", "Unit Test"); tap(pg, ".ws-rail [data-i='4']")
    n = len(K(pg)["np"]["fx"]); add_fx(pg, "own", "np"); F = f"np.fx.{n}"
    typ(pg, f'[data-wk="{F}.txt"]', "Increases own Quick performance if NP Command Card type is Quick."); typ(pg, f'[data-wk="{F}.l"]', "Quick+")
    tap(pg, f'[data-p="{F}.by"][data-v="oc"]'); tap(pg, f'[data-p="{F}.when"][data-v="pre"]')
    for i, v in enumerate((10, 15, 20, 25, 30)): typ(pg, f'[data-wk="{F}.vals.{i}"]', str(v))
    t = pg.locator(".ws-nppv").inner_text(); unit = lambda: pg.locator(f'[data-wk="{F}.nu"]').input_value()
    check(f"Quick+ is a percentage by itself ({unit()})", unit() == "%" and "30%" in t.split("500%")[-1] and "nu" not in K(pg)["np"]["fx"][n])
    check("an Overcharge effect before damage says so", "type is Quick (before damage)." in t)
    typ(pg, f'[data-wk="{F}.l"]', "Stun Turns+"); check(f"a number of turns isn't ({unit()!r})", unit() == "" and "30%" not in pg.locator(".ws-ntab.oc").inner_text().split("500%")[-1])
    typ(pg, f'[data-wk="{F}.l"]', "Guts HP+"); typ(pg, f'[data-wk="{F}.vals.4"]', "2000"); check(f"nor is HP ({unit()!r})", unit() == "HP" and "2,000 HP" in pg.locator(".ws-ntab.oc").inner_text())
    typ(pg, f'[data-wk="{F}.nu"]', "stars"); check("the unit you pick stays", unit() == "stars" and "2,000 stars" in pg.locator(".ws-ntab.oc").inner_text() and K(pg)["np"]["fx"][n]["nu"] == "stars")
    typ(pg, f'[data-wk="{F}.l"]', "Quick+"); check("also when the name changes", unit() == "stars")
    pg.locator(f'[data-wk="{F}.nu"]').scroll_into_view_if_needed(); pg.screenshot(path=f"{sp}/v0874-unit.png")
    # saved: with the unit, and a kit from before 0.87.4 gets the one its name says
    tap(pg, ".ws-rail [data-i='7']"); tap(pg, '[data-ws="save"]', 1500)
    s = pg.evaluate("JSON.parse(localStorage.getItem('spirit-origin-list:v1')).servants.find((s) => s.name === 'Unit Test')")
    check(f"saved with the servant ({s['npTable']['v'][0]['ocRows']})", s["npTable"]["v"][0]["ocRows"][-1]["vals"][0] == "10 stars" and s["kit"]["np"]["fx"][n]["nu"] == "stars")
    b.close()
check(f"no errors on the page ({errs[:3]})", not errs)
sys.exit(1 if fails else 0)
