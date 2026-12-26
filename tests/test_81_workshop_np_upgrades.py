import os
# 0.84.0-beta: a Noble Phantasm of a servant made in the Workshop can have upgrades, with NA's switch on their page.
import sys
from playwright.sync_api import sync_playwright
sp = sys.argv[1]; URL = os.environ.get("FGI_URL") or "file://" + sp
SEEDED = f"{URL}/_seeded.html"
errs, fails = [], []
def check(label, ok):
    print(("PASS " if ok else "FAIL ") + label)
    if not ok: fails.append(label)
INIT = "localStorage.setItem('spirit-origin-list:v1:intro','1');localStorage.setItem('spirit-origin-list:v1:news','9.9.9');localStorage.setItem('spirit-origin-list:v1:summon',JSON.stringify({anim:false}));"
WSK = "JSON.parse(localStorage.getItem('spirit-origin-list:v1:workshop') || 'null')"
SV = "JSON.parse(localStorage.getItem('spirit-origin-list:v1')).servants.find((s) => s.name === 'Rank Upper')"
def typ(pg, sel, v):
    pg.evaluate("([s, v]) => { const e = document.querySelector(s); e.value = v; e.dispatchEvent(new Event(e.tagName === 'SELECT' ? 'change' : 'input', {bubbles: true})); }", [sel, v])
    pg.wait_for_timeout(450)
def K(pg): return pg.evaluate(WSK)["k"]
def tap(pg, sel, ms=450): pg.click(sel); pg.wait_for_timeout(ms)
def step(pg, t): tap(pg, f'.ws-rail [data-i="{t}"]')
def add_fx(pg, w, e): tap(pg, f'[data-ws="fx-add"][data-w="{w}"]', 200); tap(pg, f".ws-pal [data-ws='fx-pick'][data-e='{e}']")
def tabs(pg): return pg.locator('[data-ws="fm"]').all_inner_texts()
def on(pg): return pg.locator('[data-ws="fm"][aria-pressed="true"]').all_inner_texts()
def seg(pg, p, v): tap(pg, f'[data-p="{p}"][data-v="{v}"]')
def stage(pg, n): tap(pg, f'[data-action="stage"][data-slot="{n}"]')
def new_page(b, **kw):
    pg = b.new_context(**kw).new_page(); pg.add_init_script(INIT); pg.on("pageerror", lambda e: errs.append(str(e)))
    pg.route("https://fonts.**", lambda r: r.abort()); pg.route("https://api.atlasacademy.io/**", lambda r: r.fulfill(status=404, body="{}"))
    pg.route("https://static.atlasacademy.io/**", lambda r: r.fulfill(path=f"{sp}/{'ph_art.png' if 'CharaGraph' in r.request.url else 'ph_face.png'}", content_type="image/png"))
    pg.goto(SEEDED + "#servants"); pg.wait_for_timeout(1500); return pg
def vers(pg): return [(x.inner_text(), x.get_attribute("aria-pressed") == "true") for x in pg.locator('.ws-main [data-ws="up"]').all()]
UP, OLD = [("Before upgrade", False), ("Upgraded", True)], [("Before upgrade", True), ("Upgraded", False)]
SW = '#dossier [data-action="npup"]'
FIGHT = "(() => { const B = window.__fgiBattle, t = B.fromServant(B.servants().find((s) => s.name === 'Rank Upper')); return [t.np.n, t.np.tg, t.np.mult && t.np.mult[0]]; })()"
with sync_playwright() as p:
    b = p.chromium.launch(); pg = new_page(b, viewport={"width": 1440, "height": 900})
    # ---------- in the Workshop ----------
    tap(pg, '#view-servants .toolbar [data-action="ws-new"]'); tap(pg, '[data-ws="blank"]'); tap(pg, '[data-ws="blank-go"][data-r="5"]')
    typ(pg, "#ws-name", "Rank Upper"); step(pg, 3); seg(pg, "np.tg", "AoE"); tap(pg, '.ws-npcard.c-buster')
    check("nothing about versions on the Cards step without upgrades", not vers(pg)); step(pg, 4)
    typ(pg, '[data-wk="np.name"]', "Wonderland"); add_fx(pg, "np", "defdown"); seg(pg, "np.rank", "A")
    check("nor in the kit", "u" not in K(pg)["np"] and not vers(pg))
    tap(pg, '[data-ws="up-add"]'); n = K(pg)["np"]
    check(f"an upgrade starts as a copy with the upgraded damage ({vers(pg)})", vers(pg) == UP and n["name"] == "Wonderland" and n["dmg"][0] == 400 and n["u"][0]["dmg"][0] == 300 and n["fx"] == n["u"][0]["fx"])
    typ(pg, '[data-wk="np.name"]', "Eight-Dimensional Wonderland"); seg(pg, "np.rank", "EX"); add_fx(pg, "np", "charge"); n = K(pg)["np"]
    check("changing it leaves the old one alone", (n["u"][0]["name"], n["u"][0]["rank"], len(n["u"][0]["fx"]), len(n["fx"])) == ("Wonderland", "A", 1, 2))
    pg.screenshot(path=f"{sp}/v084-workshop.png")
    step(pg, 3); check(f"the Cards step can pick the version ({vers(pg)})", vers(pg) == UP); tap(pg, '[data-ws="up"][data-i="0"]'); step(pg, 4)
    check("the old one can be edited, with its own preview", pg.locator('[data-wk="np.name"]').input_value() == "Wonderland" and "Eight" not in pg.locator(".ws-nppv").inner_text() and "not the one you're editing" in pg.locator(".ws-vers").inner_text())
    tap(pg, '[data-ws="up"][data-i="1"]'); tap(pg, '[data-ws="up-del"]'); check("an upgrade can be removed", not vers(pg) and K(pg)["np"]["name"] == "Wonderland")
    tap(pg, "#toast .toast-btn"); check("and put back", vers(pg) == UP and K(pg)["np"]["name"].startswith("Eight"))
    # another NP at stages 3 and 4, with an upgrade of its own that changes the target
    tap(pg, '[data-ws="fm-add"]'); check("one for other stages starts without upgrades", not vers(pg))
    typ(pg, '[data-wk="nps.0.np.name"]', "Limit Break"); tap(pg, '[data-ws="up-add"]'); step(pg, 3); seg(pg, "nps.0.np.tg", "Single Target"); n = K(pg)["nps"][0]["np"]
    check("and gets its own, target and all", (n["tg"], n["u"][0]["tg"], n["dmg"][0]) == ("Single Target", "AoE", 800) and K(pg)["np"]["tg"] == "AoE")
    step(pg, 4); tap(pg, '[data-ws="fm"][data-i="0"]'); tap(pg, '[data-ws="up"][data-i="0"]')
    tap(pg, '[data-ws="close"]'); pg.reload(); pg.wait_for_timeout(1300); tap(pg, '#view-servants .toolbar [data-action="ws-new"]'); tap(pg, '[data-ws="draft-go"]')
    check(f"the draft keeps them ({vers(pg)})", vers(pg) == OLD); step(pg, 7)
    pg.evaluate("void (navigator.clipboard.writeText = () => Promise.reject())"); tap(pg, '[data-ws="share"]'); code = pg.locator(".ws-codeout").input_value()
    tap(pg, '[data-ws="save"]', 1500); s = pg.evaluate(SV)
    check("saved with the upgraded one in effect, whichever was being edited", s["npName"].startswith("Eight") and s["kit"]["np"]["at"] == 1 and "on" not in s["kit"]["np"] and len(s["npTable"]["v"]) == 2)
    # ---------- on their page ----------
    if not pg.locator('#dossier [data-action="stage"]').count(): pg.get_by_text("Rank Upper").first.click(); pg.wait_for_timeout(700)
    stage(pg, 1); check("their page has NA's switch", pg.locator(SW).count() == 1 and pg.locator(SW).get_attribute("aria-checked") == "true")
    pg.locator("#dossier .npt-title").first.scroll_into_view_if_needed(); pg.screenshot(path=f"{sp}/v084-page.png")
    new = pg.evaluate(FIGHT); tap(pg, SW, 900); old = pg.evaluate(FIGHT); s = pg.evaluate(SV); txt = pg.locator("#dossier .np-sec").inner_text()
    check(f"pressing it shows the old NP, in Battle too ({new} / {old})", new == ["Eight-Dimensional Wonderland", "AoE", 400] and old == ["Wonderland", "AoE", 300] and s["npName"] == "Wonderland" and s["kit"]["np"]["at"] == 0 and "300%" in txt and "Eight" not in txt)
    stage(pg, 3); a = pg.evaluate(FIGHT); tap(pg, SW, 900); c = pg.evaluate(FIGHT); s = pg.evaluate(SV)
    check(f"the other stages' NP has its own ({a} / {c})", a == ["Limit Break", "ST", 800] and c == ["Limit Break", "AoE", 300] and s["npName"] == "Wonderland" and s["npTarget"] == "AoE")
    # a table changed by hand stays with its version
    stage(pg, 1); tap(pg, '#dossier [data-action="np-edit"]'); pg.locator('#dossier .np-sec [data-np="f:effect"]').fill("Deal damage to all enemies, politely"); pg.wait_for_timeout(700)
    check("no switch while the table is being edited", pg.locator(SW).count() == 0); tap(pg, '#dossier [data-action="np-edit"]', 700)
    tap(pg, SW, 900); t1 = pg.locator("#dossier .np-sec").inner_text(); tap(pg, SW, 900); t0 = pg.locator("#dossier .np-sec").inner_text()
    check("a table changed by hand stays with its version", "politely" not in t1 and "Eight" in t1 and "politely" in t0)
    # the Workshop opens at the version on show, and removing the other takes the switch away
    pg.evaluate("document.querySelector('[data-action=\"ws-open\"]').click()"); pg.wait_for_timeout(700); step(pg, 4)
    check(f"the Workshop opens at the version their page shows ({vers(pg)})", vers(pg) == OLD)
    tap(pg, '[data-ws="up"][data-i="1"]'); tap(pg, '[data-ws="up-on"]'); tap(pg, '[data-ws="up"][data-i="0"]'); tap(pg, '[data-ws="up-del"]'); step(pg, 7); tap(pg, '[data-ws="save"]', 1200); stage(pg, 1); s = pg.evaluate(SV)
    check("removing down to one takes the switch away", "u" not in s["kit"]["np"] and s["npName"].startswith("Eight") and pg.locator(SW).count() == 0 and len(s["kit"]["nps"][0]["np"]["u"]) == 1)
    # ---------- a friend, on a phone, with the code; an NA servant's own ----------
    q = new_page(b, viewport={"width": 390, "height": 844}, has_touch=True, is_mobile=True)
    q.evaluate("document.querySelector('#view-servants .toolbar [data-action=\"ws-new\"]').click()"); q.wait_for_timeout(400)
    tap(q, '[data-ws="code"]'); typ(q, "#ws-code", code); tap(q, '[data-ws="code-go"]', 900)
    for i in (3, 4):
        q.evaluate(f"document.querySelector(\".ws-rail [data-i='{i}']\").click()"); q.wait_for_timeout(400)
        check(f"nothing runs off a phone's side (step {i})", q.evaluate("(() => { const m = document.querySelector('.ws-main'); return m.scrollWidth <= m.clientWidth + 1; })()"))
    check(f"a share code carries them ({vers(q)})", vers(q) == UP and K(q)["np"]["u"][0]["name"] == "Wonderland")
    q.evaluate("document.querySelector('[data-ws=\"close\"]').click()"); q.wait_for_timeout(300)
    q.evaluate("(() => { const b = document.createElement('button'); b.dataset.action = 'ws-remix'; b.dataset.no = '1'; document.body.append(b); b.click(); b.remove(); })()"); q.wait_for_timeout(700)
    q.evaluate("document.querySelector(\".ws-rail [data-i='4']\").click()"); q.wait_for_timeout(500); n = K(q)["np"]
    check(f"a remix brings NA's upgrades ({n['name']}, {[x['name'] for x in n['u']]})", n["name"] == "Lord Camelot" and n["u"][0]["name"] == "Lord Chaldeas" and vers(q)[-1][1])
    b.close()
if errs: print("page errors:", errs[:3])
print(f"FAILED {len(fails)}: {fails} errors {errs[:2]}" if fails or errs else "all passed")
sys.exit(1 if fails or errs else 0)
