import os
# 0.79.0-beta: a servant made in the Workshop can have other skills at some ascension stages, like U-Olga Marie.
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
SV = "JSON.parse(localStorage.getItem('spirit-origin-list:v1')).servants.find((s) => s.name === 'Two Faces')"
def typ(pg, sel, v):
    pg.evaluate("([s, v]) => { const e = document.querySelector(s); e.value = v; e.dispatchEvent(new Event(e.tagName === 'SELECT' ? 'change' : 'input', {bubbles: true})); }", [sel, v])
    pg.wait_for_timeout(450)
def K(pg): return pg.evaluate(WSK)["k"]
def tap(pg, sel, ms=450): pg.click(sel); pg.wait_for_timeout(ms)
def add_fx(pg, e): tap(pg, '[data-ws="fx-add"][data-w="sk"]', 200); tap(pg, f".ws-pal [data-ws='fx-pick'][data-e='{e}']")
def tabs(pg): return pg.locator('[data-ws="fm"]').all_inner_texts()
def lines(pg): return pg.locator("#dossier .skills .skill .effect").all_inner_texts()
def new_page(b, **kw):
    pg = b.new_context(**kw).new_page(); pg.add_init_script(INIT); pg.on("pageerror", lambda e: errs.append(str(e)))
    pg.route("https://fonts.**", lambda r: r.abort()); pg.route("https://api.atlasacademy.io/**", lambda r: r.fulfill(status=404, body="{}"))
    pg.route("https://static.atlasacademy.io/**", lambda r: r.fulfill(path=f"{sp}/{'ph_art.png' if 'CharaGraph' in r.request.url else 'ph_face.png'}", content_type="image/png"))
    pg.goto(SEEDED + "#servants"); pg.wait_for_timeout(1500); return pg
with sync_playwright() as p:
    b = p.chromium.launch(); pg = new_page(b, viewport={"width": 1440, "height": 900})
    # ---------- in the Workshop ----------
    tap(pg, '#view-servants .toolbar [data-action="ws-new"]'); tap(pg, '[data-ws="blank"]'); tap(pg, '[data-ws="blank-go"][data-r="5"]')
    typ(pg, "#ws-name", "Two Faces"); tap(pg, ".ws-rail [data-i='5']")
    typ(pg, '[data-wk="sk.0.name"]', "Sunflower Smile"); add_fx(pg, "atk")
    check("nothing about stages in a kit that doesn't use them", "sets" not in K(pg) and pg.locator('[data-ws="fm"]').count() == 0)
    tap(pg, '[data-ws="fm-add"]')
    k = K(pg)
    check(f"a second set starts as a copy, at Stages 3 and 4 ({tabs(pg)})", tabs(pg) == ["Stages 1–2", "Stages 3–4"] and k["sets"][0]["slots"] == ["3", "4"] and k["sets"][0]["sk"] == k["sk"])
    tap(pg, '[data-ws="fx-del"][data-w="sk"]'); add_fx(pg, "np"); add_fx(pg, "own"); typ(pg, '[data-wk="sets.0.sk.0.fx.1.txt"]', "Buster up 30%")
    k = K(pg)
    check("changing it leaves the usual skills alone", [f["e"] for f in k["sk"][0]["fx"]] == ["atk"] and [f["e"] for f in k["sets"][0]["sk"][0]["fx"]] == ["np", "own"])
    d = pg.evaluate("(() => { const B = window.__fgiSkillDmg(0).buffs; return [B.atk, B.np, B.card.Buster]; })()")
    check(f"its preview, card, reading and damage are its own ({d})", d[0] == 0 and d[1] > 0 and d[2] == 30 and "NP Strength" in pg.locator(".ws-skpv").inner_text() and "Buster up" in pg.locator('[data-live="srline"]').inner_text() and "Stages 3–4" in pg.locator(".ws-cform").inner_text())
    pg.screenshot(path=f"{sp}/v079-workshop.png")
    tap(pg, ".ws-skic", 250); tap(pg, '.ic-grid [data-ic="K:00303"]')
    check("so is an icon picked for it", K(pg)["sets"][0]["sk"][0].get("ic") == "K:00303" and "ic" not in K(pg)["sk"][0])
    tap(pg, '[data-ws="sk-tab"][data-i="1"]'); tap(pg, '[data-ws="sk-preset"][data-j="0"]'); tap(pg, '[data-ws="fm-slot"][data-v="4"]')
    check(f"a classic goes into it, and a stage can be let go ({tabs(pg)})", K(pg)["sets"][0]["sk"][1]["name"] == "Charisma" and not K(pg)["sk"][1]["fx"] and tabs(pg) == ["Stages 1, 2 and 4", "Stage 3"])
    tap(pg, '[data-ws="fm-add"]'); tap(pg, '[data-ws="fm-slot"][data-v="3"]')
    check(f"a stage is in one set at a time ({tabs(pg)})", [x["slots"] for x in K(pg)["sets"]] == [[], ["3", "4"]])
    tap(pg, '[data-ws="fm-del"]'); check("a set can be removed", len(K(pg)["sets"]) == 1)
    tap(pg, "#toast .toast-btn"); check("and put back", [x["slots"] for x in K(pg)["sets"]] == [[], ["3", "4"]] and pg.locator('[data-ws="fm"][data-i="2"]').get_attribute("aria-pressed") == "true")
    tap(pg, '[data-ws="fm-del"]'); tap(pg, '[data-ws="fm"][data-i="1"]'); tap(pg, '[data-ws="fm-slot"][data-v="3"]'); tap(pg, '[data-ws="fm-slot"][data-v="4"]')
    typ(pg, '[data-wk="sets.0.name"]', "Drowned"); check("its name is on its tab as you type", tabs(pg)[1] == "Drowned")
    # the draft
    tap(pg, '[data-ws="close"]'); pg.reload(); pg.wait_for_timeout(1300); tap(pg, '#view-servants .toolbar [data-action="ws-new"]'); tap(pg, '[data-ws="draft-go"]')
    check("the draft keeps the sets", pg.evaluate("document.querySelector('[data-ws=\"fm\"][data-i=\"1\"]') && document.querySelector('[data-ws=\"fm\"][data-i=\"1\"]').getAttribute('aria-pressed')") == "true")
    # a share code
    tap(pg, ".ws-rail [data-i='7']"); check("Summon lists each set", "(Drowned)" in pg.locator(".ws-checks").inner_text())
    pg.evaluate("void (navigator.clipboard.writeText = () => Promise.reject())"); tap(pg, '[data-ws="share"]'); code = pg.locator(".ws-codeout").input_value()
    # ---------- on their page ----------
    tap(pg, '[data-ws="save"]', 1500); s = pg.evaluate(SV)
    check("saved as skill sets of their page", [(x["name"], x["slots"]) for x in s["skillSets"]] == [("Drowned", ["3", "4"])] and "skillBaseName" not in s)
    if not pg.locator('#dossier [data-action="stage"]').count(): pg.get_by_text("Two Faces").first.click(); pg.wait_for_timeout(700)
    tap(pg, '[data-action="stage"][data-slot="1"]'); one = lines(pg)
    tap(pg, '[data-action="stage"][data-slot="3"]'); three = lines(pg)
    check(f"the skills follow the stage ({one} / {three})", "ATK" in one[0] and "NP Strength" in three[0] and "Buster up 30%" in three[0])
    check("with the icon picked for that stage", pg.locator("#dossier .skill .sk-ic").first.get_attribute("src").endswith("skill_00303.png"))
    pg.locator("#dossier .sk-tabs").scroll_into_view_if_needed(); pg.screenshot(path=f"{sp}/v079-page.png")
    pg.evaluate("document.querySelector('#dossier details.npc summary').click()"); pg.wait_for_timeout(500)
    npc = pg.evaluate("(() => { const e = document.querySelector('.npc-who'); return e ? e.textContent : ''; })()")
    check(f"the damage calculator uses them too ({npc[:90]!r})", "Drowned" in npc and "NP Strength" in npc)
    tap(pg, "#tab-battle", 700); pg.select_option("#bt-p0", "r:" + s["id"]); pg.wait_for_timeout(500)
    meta = pg.locator(".bt-slot").first.locator("small").first.inner_text(); check(f"and so does Battle ({meta})", "Drowned skills" in meta)
    tap(pg, "#tab-servants", 700); pg.evaluate("(() => { const d = document.querySelector('#dossier details.npc'); if (!d.open) d.querySelector('summary').click(); })()"); pg.wait_for_timeout(400)
    tap(pg, '[data-action="stage"][data-slot="1"]'); npc = pg.evaluate("document.querySelector('.npc-who').textContent")
    check("and the usual ones at Stage 1", "ATK +" in npc and "NP Strength" not in npc)
    # changed by hand on the page: the Workshop follows
    tap(pg, '[data-action="sk-mgr"]'); tap(pg, '[data-action="sk-link"][data-k="1"][data-slot="4"]', 900); tap(pg, '[data-action="sk-set-add"]', 900)
    kit = pg.evaluate(SV)["kit"]
    check("stages and sets changed on their page go into the kit, effects untouched", [x["slots"] for x in kit["sets"]] == [["3"], []] and [f["e"] for f in kit["sets"][0]["sk"][0]["fx"]] == ["np", "own"])
    tap(pg, '[data-action="sk-link"][data-k="2"][data-slot="2"]', 900); tap(pg, '[data-action="sk-set-del"][data-k="1"]'); tap(pg, '[data-action="sk-set-del-go"][data-k="1"]', 900)
    kit = pg.evaluate(SV)["kit"]; check("deleting one there leaves the other as it was", [x["slots"] for x in kit["sets"]] == [["2"]] and kit["sets"][0]["sk"][0]["fx"] == [])
    # an old draft doesn't drop them
    pg.evaluate("(s) => localStorage.setItem('spirit-origin-list:v1:workshop', JSON.stringify({k: Object.assign({}, s.kit, {sets: undefined}), id: s.id, step: 5}))", pg.evaluate(SV))
    pg.evaluate("document.querySelector('[data-action=\"ws-open\"]').click()"); pg.wait_for_timeout(600)
    check("a draft from before keeps the page's sets", len(tabs(pg)) == 2)
    tap(pg, '[data-ws="fm"][data-i="1"]'); tap(pg, '[data-ws="fm-del"]'); tap(pg, ".ws-rail [data-i='7']"); tap(pg, '[data-ws="save"]', 1200)
    s = pg.evaluate(SV); check("removing the last set in the Workshop takes it off their page", "skillSets" not in s and "sets" not in s["kit"])
    # ---------- a friend, on a phone, with the code ----------
    q = new_page(b, viewport={"width": 390, "height": 844}, has_touch=True, is_mobile=True)
    q.evaluate("document.querySelector('#view-servants .toolbar [data-action=\"ws-new\"]').click()"); q.wait_for_timeout(400)
    tap(q, '[data-ws="code"]'); typ(q, "#ws-code", code); tap(q, '[data-ws="code-go"]', 900)
    q.evaluate("document.querySelector(\".ws-rail [data-i='5']\").click()"); q.wait_for_timeout(400); tap(q, '[data-ws="fm"][data-i="1"]')
    check(f"a share code carries the sets ({tabs(q)})", tabs(q) == ["Stages 1–2", "Drowned"] and [f["e"] for f in K(q)["sets"][0]["sk"][0]["fx"]] == ["np", "own"])
    check("nothing runs off a phone's side", q.evaluate("(() => { const m = document.querySelector('.ws-main'); return m.scrollWidth <= m.clientWidth + 1; })()"))
    q.screenshot(path=f"{sp}/v079-phone.png")
    b.close()
if errs: print("page errors:", errs[:3])
print(f"FAILED {len(fails)}: {fails} errors {errs[:2]}" if fails or errs else "all passed")
sys.exit(1 if fails or errs else 0)
