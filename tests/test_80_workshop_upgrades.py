import os
# 0.83.0-beta: a skill of a servant made in the Workshop can have upgrades, with NA's switch on their page.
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
def add_fx(pg, e): tap(pg, '[data-ws="fx-add"][data-w="sk"]', 200); tap(pg, f".ws-pal [data-ws='fx-pick'][data-e='{e}']")
def vers(pg): return [(x.inner_text(), x.get_attribute("aria-pressed") == "true") for x in pg.locator('[data-ws="up"]').all()]
def es(sk): return [f["e"] for f in sk["fx"]]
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
    typ(pg, "#ws-name", "Rank Upper"); tap(pg, ".ws-rail [data-i='5']")
    typ(pg, '[data-wk="sk.0.name"]', "Replica"); typ(pg, '[data-wk="sk.0.rank"]', "B"); add_fx(pg, "atk")
    check("nothing about upgrades in a skill without them", "u" not in K(pg)["sk"][0] and not vers(pg))
    tap(pg, '[data-ws="up-add"]'); sk = K(pg)["sk"][0]
    check(f"an upgrade starts as a copy, and is the one being edited ({vers(pg)})", vers(pg) == [("Before upgrade", False), ("Upgraded", True)] and sk["fx"] == sk["u"][0]["fx"] and sk["name"] == "Replica")
    typ(pg, '[data-wk="sk.0.rank"]', "A+"); add_fx(pg, "np"); tap(pg, ".ws-skic", 250); tap(pg, '.ic-grid [data-ic="K:00303"]')
    sk = K(pg)["sk"][0]; check("changing it leaves the old one alone", es(sk) == ["atk", "np"] and sk["ic"] == "K:00303" and es(sk["u"][0]) == ["atk"] and sk["u"][0]["rank"] == "B" and "ic" not in sk["u"][0])
    pg.locator(".ws-vers").scroll_into_view_if_needed(); pg.screenshot(path=f"{sp}/v083-workshop.png")
    tap(pg, '[data-ws="up"][data-i="0"]')
    d = pg.evaluate("(() => { const B = window.__fgiSkillDmg(0).buffs; return [B.atk, B.np]; })()")
    check(f"the old one can be edited, with its own preview and damage ({d})", pg.locator('[data-wk="sk.0.rank"]').input_value() == "B" and d[0] > 0 and d[1] == 0 and "NP Strength" not in pg.locator(".ws-skpv").inner_text() and "not the one you're editing" in pg.locator(".ws-vers").inner_text())
    typ(pg, '[data-wk="sk.0.fx.0.v.1"]', "17"); tap(pg, '[data-ws="up-add"]')
    check(f"a third version ({vers(pg)})", [v[0] for v in vers(pg)] == ["Original", "Upgrade 1", "Upgraded"] and vers(pg)[2][1])
    tap(pg, '[data-ws="up-del"]'); check("can be removed", len(vers(pg)) == 2 and vers(pg)[1][1])
    tap(pg, "#toast .toast-btn"); check("and put back", len(vers(pg)) == 3 and vers(pg)[2][1])
    tap(pg, '[data-ws="up-del"]')
    # a classic replaces one version only; another skill set takes the upgrades along
    tap(pg, '[data-ws="sk-tab"][data-i="1"]'); add_fx(pg, "stars"); tap(pg, '[data-ws="up-add"]'); tap(pg, ".ws-presets summary", 200); tap(pg, '[data-ws="sk-preset"][data-j="0"]')
    sk = K(pg)["sk"][1]; check("a classic replaces only the version being edited", sk["name"] == "Charisma" and es(sk["u"][0]) == ["stars"])
    tap(pg, '[data-ws="sk-tab"][data-i="0"]'); tap(pg, '[data-ws="fm-add"]'); add_fx(pg, "crit"); tap(pg, '[data-ws="fm"][data-i="0"]')
    k = K(pg); check("skills of other stages have upgrades of their own", es(k["sets"][0]["sk"][0]) == ["atk", "np", "crit"] and es(k["sk"][0]) == ["atk", "np"] and len(k["sets"][0]["sk"][0]["u"]) == 1)
    # the draft, a share code, and saving while the old version is being edited
    tap(pg, '[data-ws="up"][data-i="0"]'); tap(pg, '[data-ws="close"]'); pg.reload(); pg.wait_for_timeout(1300); tap(pg, '#view-servants .toolbar [data-action="ws-new"]'); tap(pg, '[data-ws="draft-go"]')
    check(f"the draft keeps them ({vers(pg)})", vers(pg) == [("Before upgrade", True), ("Upgraded", False)])
    tap(pg, ".ws-rail [data-i='7']"); pg.evaluate("void (navigator.clipboard.writeText = () => Promise.reject())"); tap(pg, '[data-ws="share"]'); code = pg.locator(".ws-codeout").input_value()
    tap(pg, '[data-ws="save"]', 1500); s = pg.evaluate(SV)
    check("saved with the upgraded one in effect, whichever was being edited", s["skillInfo"][0]["rank"] == "A+" and s["kit"]["sk"][0]["at"] == 1 and "on" not in s["kit"]["sk"][0])
    # ---------- on their page ----------
    if not pg.locator('#dossier [data-action="stage"]').count(): pg.get_by_text("Rank Upper").first.click(); pg.wait_for_timeout(700)
    tap(pg, '[data-action="stage"][data-slot="1"]'); sw = '#dossier [data-action="skup"][data-i="0"]'
    check("their page has NA's switch, on the two skills with an upgrade", pg.locator('#dossier [data-action="skup"]').count() == 2 and pg.locator(sw).get_attribute("aria-checked") == "true" and "NP Strength" in lines(pg)[0])
    pg.locator("#dossier .skills").scroll_into_view_if_needed(); pg.screenshot(path=f"{sp}/v083-page.png")
    pg.evaluate("document.querySelector('#dossier details.npc summary').click()"); pg.wait_for_timeout(500)
    who = lambda: pg.evaluate("document.querySelector('.npc-who').textContent"); up = who()
    tap(pg, sw, 900); s = pg.evaluate(SV)
    check(f"pressing it shows the old skill, and keeps that ({lines(pg)[0]!r})", "NP Strength" not in lines(pg)[0] and s["skillInfo"][0]["rank"] == "B" and s["skillInfo"][0]["scales"][0]["v10"] == 17 and s["kit"]["sk"][0]["at"] == 0 and s["skillInfo"][1]["name"] == "Charisma")
    if not pg.locator(".npc-who").count(): pg.evaluate("document.querySelector('#dossier details.npc summary').click()"); pg.wait_for_timeout(500)
    check("the damage calculator uses the version it's on", "NP Strength" in up and "NP Strength" not in who())
    tap(pg, '[data-action="stage"][data-slot="3"]'); check("other stages' skills have their own switch", pg.locator(sw).get_attribute("aria-checked") == "true" and "Critical" in lines(pg)[0])
    tap(pg, sw, 900); s = pg.evaluate(SV); check("which leaves the usual skills alone", s["kit"]["sets"][0]["sk"][0]["at"] == 0 and s["skillSets"][0]["info"][0]["rank"] == "B" and s["kit"]["sk"][0]["at"] == 0)
    tap(pg, sw, 900); tap(pg, '[data-action="stage"][data-slot="1"]')
    # changed in Edit details: it stays with the version it was changed on
    pg.evaluate("document.querySelector('#dossier [data-action=\"edit\"]').click()"); pg.wait_for_timeout(600)
    typ(pg, "#sv-s1-name", "Rough Replica"); pg.evaluate("document.getElementById('servant-form').requestSubmit()"); pg.wait_for_timeout(1200)
    s = pg.evaluate(SV); check("an edit on their page goes to the version on show", s["kit"]["sk"][0]["name"] == "Rough Replica" and s["kit"]["sk"][0]["u"][0]["name"] == "Replica")
    tap(pg, sw, 900); one = pg.evaluate(SV)["skillInfo"][0]; tap(pg, sw, 900); two = pg.evaluate(SV)["skillInfo"][0]
    check(f"and switching keeps both ({one['name']}, {two['name']})", (one["name"], one["rank"], two["name"], two["rank"]) == ("Replica", "A+", "Rough Replica", "B"))
    # back in the Workshop
    pg.evaluate("document.querySelector('[data-action=\"ws-open\"]').click()"); pg.wait_for_timeout(600); tap(pg, ".ws-rail [data-i='5']")
    check(f"the Workshop opens at the version their page shows ({vers(pg)})", vers(pg) == [("Before upgrade", True), ("Upgraded", False)])
    tap(pg, '[data-ws="up"][data-i="1"]'); tap(pg, ".ws-rail [data-i='7']"); tap(pg, '[data-ws="save"]', 1200)
    check("looking at another version there doesn't switch their page", pg.evaluate(SV)["kit"]["sk"][0]["at"] == 0)
    pg.evaluate("document.querySelector('[data-action=\"ws-open\"]').click()"); pg.wait_for_timeout(600); tap(pg, ".ws-rail [data-i='5']")
    tap(pg, '[data-ws="up"][data-i="1"]'); tap(pg, '[data-ws="up-on"]'); tap(pg, '[data-ws="up"][data-i="0"]'); tap(pg, '[data-ws="up-del"]'); tap(pg, ".ws-rail [data-i='7']"); tap(pg, '[data-ws="save"]', 1200)
    s = pg.evaluate(SV); check("removing down to one version takes the switch away", "u" not in s["kit"]["sk"][0] and "at" not in s["kit"]["sk"][0] and s["skillInfo"][0]["rank"] == "A+" and pg.locator('#dossier [data-action="skup"]').count() == 1)
    # ---------- a friend, on a phone, with the code ----------
    q = new_page(b, viewport={"width": 390, "height": 844}, has_touch=True, is_mobile=True)
    q.evaluate("document.querySelector('#view-servants .toolbar [data-action=\"ws-new\"]').click()"); q.wait_for_timeout(400)
    tap(q, '[data-ws="code"]'); typ(q, "#ws-code", code); tap(q, '[data-ws="code-go"]', 900)
    q.evaluate("document.querySelector(\".ws-rail [data-i='5']\").click()"); q.wait_for_timeout(400)
    check(f"a share code carries them ({vers(q)})", vers(q) == [("Before upgrade", False), ("Upgraded", True)] and K(q)["sk"][0]["u"][0]["rank"] == "B")
    check("nothing runs off a phone's side", q.evaluate("(() => { const m = document.querySelector('.ws-main'); return m.scrollWidth <= m.clientWidth + 1; })()"))
    q.locator(".ws-vers").scroll_into_view_if_needed(); q.screenshot(path=f"{sp}/v083-phone.png")
    # an NA servant's own upgrades come along (Mash, whose first skill has four versions)
    q.evaluate("document.querySelector('[data-ws=\"close\"]').click()"); q.wait_for_timeout(300)
    q.evaluate("(() => { const b = document.createElement('button'); b.dataset.action = 'ws-remix'; b.dataset.no = '1'; document.body.append(b); b.click(); b.remove(); })()"); q.wait_for_timeout(700)
    q.evaluate("document.querySelector(\".ws-rail [data-i='5']\").click()"); q.wait_for_timeout(500); sk = K(q)["sk"][0]
    check(f"a remix brings NA's upgrades ({vers(q)}, {[x['name'] for x in sk['u']]})", len(vers(q)) >= 2 and vers(q)[-1][1] and len(sk["u"]) == len(vers(q)) - 1)
    b.close()
if errs: print("page errors:", errs[:3])
print(f"FAILED {len(fails)}: {fails} errors {errs[:2]}" if fails or errs else "all passed")
sys.exit(1 if fails or errs else 0)
