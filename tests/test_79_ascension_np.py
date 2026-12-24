import os
# 0.81.0-beta: a servant made in the Workshop can have another Noble Phantasm at some ascension stages.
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
SV = "JSON.parse(localStorage.getItem('spirit-origin-list:v1')).servants.find((s) => s.name === 'Two Seas')"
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
with sync_playwright() as p:
    b = p.chromium.launch(); pg = new_page(b, viewport={"width": 1440, "height": 900})
    # ---------- in the Workshop: a support NP, and one that hits at stages 3 and 4 ----------
    tap(pg, '#view-servants .toolbar [data-action="ws-new"]'); tap(pg, '[data-ws="blank"]'); tap(pg, '[data-ws="blank-go"][data-r="5"]')
    typ(pg, "#ws-name", "Two Seas"); step(pg, 3)
    check("no stages on the Cards step until they're used", pg.locator('.ws-main [data-ws^="fm"]').count() == 0)
    seg(pg, "np.tg", "Support"); step(pg, 4)
    typ(pg, '[data-wk="np.name"]', "Calm Sea"); add_fx(pg, "np", "charge")
    check("nothing about stages in a kit that doesn't use them", "nps" not in K(pg) and not tabs(pg))
    tap(pg, '[data-ws="fm-add"]'); k = K(pg)
    check(f"another one goes to Stages 3 and 4 ({tabs(pg)})", tabs(pg) == ["Stages 1–2", "Stages 3–4"] and k["nps"][0]["slots"] == ["3", "4"] and k["nps"][0]["np"]["fx"] == [])
    typ(pg, '[data-wk="nps.0.np.name"]', "The Night the Sea Came In"); step(pg, 3)
    check(f"the Cards step has the two as well ({on(pg)})", on(pg) == ["Stages 3–4"])
    seg(pg, "nps.0.np.tg", "AoE"); tap(pg, '.ws-npcard.c-buster'); step(pg, 4); add_fx(pg, "np", "defdown"); k = K(pg); n = k["nps"][0]["np"]
    check("card, target, damage and effects are its own", (n["card"], n["tg"], n["dmg"][0]) == ("Buster", "AoE", 300) and [f["e"] for f in n["fx"]] == ["defdown"] and k["np"]["tg"] == "Support" and k["np"]["name"] == "Calm Sea" and [f["e"] for f in k["np"]["fx"]] == ["charge"])
    seg(pg, "nps.0.np.mode", "up"); check("the upgraded damage too", K(pg)["nps"][0]["np"]["dmg"][0] == 400)
    check("its preview shows it", "Night the Sea" in pg.locator(".ws-main").inner_text() and "Calm Sea" not in pg.locator(".ws-main").inner_text())
    pg.screenshot(path=f"{sp}/v081-workshop.png")
    # skills of the same stages come along
    step(pg, 5); tap(pg, '[data-ws="fm-add"]'); add_fx(pg, "sk", "atk")
    check(f"skills for some stages start at the NP's ({tabs(pg)})", K(pg)["sets"][0]["slots"] == ["3", "4"] and on(pg) == ["Stages 3–4"])
    tap(pg, '[data-ws="fm"][data-i="0"]'); step(pg, 4); check("picking the usual skills brings up the usual NP", on(pg) == ["Stages 1–2"] and pg.locator('[data-wk="np.name"]').count() == 1)
    tap(pg, '[data-ws="fm"][data-i="1"]'); step(pg, 5); check("and the other way round", on(pg) == ["Stages 3–4"]); step(pg, 4)
    # removing one
    tap(pg, '[data-ws="fm-del"]'); check("one can be removed", "nps" not in K(pg))
    tap(pg, "#toast .toast-btn"); check("and put back", K(pg)["nps"][0]["np"]["name"] == "The Night the Sea Came In" and on(pg) == ["Stages 3–4"])
    typ(pg, '[data-wk="nps.0.name"]', "Drowned")
    tap(pg, '[data-ws="close"]'); pg.reload(); pg.wait_for_timeout(1300); tap(pg, '#view-servants .toolbar [data-action="ws-new"]'); tap(pg, '[data-ws="draft-go"]')
    check(f"the draft keeps it ({on(pg)})", on(pg) == ["Drowned"])
    step(pg, 7); t = pg.locator(".ws-checks").inner_text()
    check("Summon lists both", "Calm Sea (Stages 1–2)" in t and "The Night the Sea Came In (Drowned)" in t)
    pg.evaluate("void (navigator.clipboard.writeText = () => Promise.reject())"); tap(pg, '[data-ws="share"]'); code = pg.locator(".ws-codeout").input_value()
    # ---------- on their page ----------
    tap(pg, '[data-ws="save"]', 1500); s = pg.evaluate(SV)
    check("saved as forms of their NP", [(g["name"], g["slots"]) for g in s["npTable"]["g"]] == [("", []), ("Drowned", ["3", "4"])] and (s["npName"], s["npTarget"]) == ("Calm Sea", "Support"))
    if not pg.locator('#dossier [data-action="stage"]').count(): pg.get_by_text("Two Seas").first.click(); pg.wait_for_timeout(700)
    stage(pg, 1); one = pg.locator("#dossier").inner_text(); stage(pg, 3); three = pg.locator("#dossier").inner_text()
    check("the Noble Phantasm follows the stage", "Calm Sea" in one and "Night the Sea" not in one and "Night the Sea" in three and "Calm Sea" not in three and "400%" in three)
    pg.evaluate("(() => { const d = document.querySelector('#dossier details.npc'); if (d && !d.open) d.querySelector('summary').click(); })()"); pg.wait_for_timeout(500)
    calc = pg.evaluate("(document.querySelector('#dossier details.npc') || {}).textContent || ''"); check("the damage calculator works at stage 3", "ATK +" in calc)
    pg.locator("#dossier .npt-title").first.scroll_into_view_if_needed(); pg.screenshot(path=f"{sp}/v081-page.png")
    fight = "(() => { const B = window.__fgiBattle, t = B.fromServant(B.servants().find((s) => s.name === 'Two Seas')); return [t.np.n, t.np.tg]; })()"
    t3 = pg.evaluate(fight); stage(pg, 1); t1 = pg.evaluate(fight); check(f"and so does Battle ({t1} / {t3})", t1 == ["Calm Sea", "S"] and t3 == ["The Night the Sea Came In", "AoE"])
    tag = "[...document.querySelectorAll('#dossier .npt-title .tag')].map((x) => x.textContent)"
    a1 = pg.evaluate(tag); stage(pg, 3); a3 = pg.evaluate(tag); check(f"who it hits is right at each stage ({a1} / {a3})", a1 == ["Support"] and a3 == ["AoE"])
    # ---------- changed by hand on the page ----------
    stage(pg, 3); ed = pg.locator('#dossier [data-action="np-edit"]').first
    ed.click(); pg.wait_for_timeout(500); typ(pg, "#np-form", "Black Gogh"); pg.wait_for_timeout(700)
    tap(pg, '#dossier [data-action="np-link"][data-slot="4"]', 900); k = pg.evaluate(SV)["kit"]
    check(f"its name and stages go into the kit ({k['nps'][0]['name']}, {k['nps'][0]['slots']})", k["nps"][0]["name"] == "Black Gogh" and k["nps"][0]["slots"] == ["3"] and [f["e"] for f in k["nps"][0]["np"]["fx"]] == ["defdown"])
    tap(pg, '#dossier [data-action="np-form-add"]', 900); check("a form added there stays the page's", len(pg.evaluate(SV)["kit"]["nps"]) == 1 and len(pg.evaluate(SV)["npTable"]["g"]) == 3)
    def ws_open(): pg.evaluate("document.querySelector('[data-action=\"ws-open\"]').click()"); pg.wait_for_timeout(700)
    # an old draft doesn't drop them, and saving keeps the page's own form
    pg.evaluate("(s) => localStorage.setItem('spirit-origin-list:v1:workshop', JSON.stringify({k: Object.assign({}, s.kit, {nps: undefined}), id: s.id, step: 4, fm: 0}))", pg.evaluate(SV)); ws_open()
    check(f"a draft from before keeps them ({tabs(pg)})", len(tabs(pg)) == 2)
    typ(pg, '[data-wk="np.name"]', "Calmer Sea"); step(pg, 7); tap(pg, '[data-ws="save"]', 1200); s = pg.evaluate(SV)
    check("saving keeps the form added on their page", s["npName"] == "Calmer Sea" and len(s["npTable"]["g"]) == 3 and [g.get("f") for g in s["npTable"]["g"]] == [None, 1, None])
    ws_open(); step(pg, 4); tap(pg, '[data-ws="fm"][data-i="1"]'); tap(pg, '[data-ws="fm-del"]'); step(pg, 7); tap(pg, '[data-ws="save"]', 1200); s = pg.evaluate(SV)
    check("removing it in the Workshop takes it off their page", "nps" not in s["kit"] and len(s["npTable"]["g"]) == 2 and not any("Night the Sea" in v["name"] and v["grp"] == 0 for v in s["npTable"]["v"]))
    # ---------- a friend, on a phone, with the code ----------
    q = new_page(b, viewport={"width": 390, "height": 844}, has_touch=True, is_mobile=True)
    q.evaluate("document.querySelector('#view-servants .toolbar [data-action=\"ws-new\"]').click()"); q.wait_for_timeout(400)
    tap(q, '[data-ws="code"]'); typ(q, "#ws-code", code); tap(q, '[data-ws="code-go"]', 900)
    for i in (3, 4):
        q.evaluate(f"document.querySelector(\".ws-rail [data-i='{i}']\").click()"); q.wait_for_timeout(400); tap(q, '[data-ws="fm"][data-i="1"]')
        check(f"nothing runs off a phone's side (step {i})", q.evaluate("(() => { const m = document.querySelector('.ws-main'); return m.scrollWidth <= m.clientWidth + 1; })()"))
    check(f"a share code carries both ({tabs(q)})", tabs(q) == ["Stages 1–2", "Drowned"] and K(q)["nps"][0]["np"]["name"] == "The Night the Sea Came In")
    q.screenshot(path=f"{sp}/v081-phone.png")
    # the usual one deleted on their page: the other becomes it
    tap(q, ".ws-rail [data-i='7']") if q.locator(".ws-rail [data-i='7']").is_visible() else q.evaluate("document.querySelector(\".ws-rail [data-i='7']\").click()")
    q.wait_for_timeout(300); tap(q, '[data-ws="save"]', 1500)
    if not q.locator('#dossier [data-action="np-edit"]').count(): q.get_by_text("Two Seas").first.click(); q.wait_for_timeout(700)
    def go(sel): q.evaluate("(s) => document.querySelector(s).click()", sel); q.wait_for_timeout(700)
    go('#dossier [data-action="stage"][data-slot="1"]'); go('#dossier [data-action="np-edit"]'); go('#dossier [data-action="np-form-del"]'); go('#dossier [data-action="np-form-del-go"]')
    s = q.evaluate(SV); k = s["kit"]
    check(f"deleting the usual form there makes the other one the usual ({k['np']['name']}, {s['npTarget']})", "nps" not in k and k["np"]["name"] == "The Night the Sea Came In" and s["npTarget"] == "AoE" and [f["e"] for f in k["np"]["fx"]] == ["defdown"])
    b.close()
if errs: print("page errors:", errs[:3])
print(f"FAILED {len(fails)}: {fails} errors {errs[:2]}" if fails or errs else "all passed")
sys.exit(1 if fails or errs else 0)
