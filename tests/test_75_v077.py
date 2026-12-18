import os
# 0.77.0-beta: Future Grands (Noyr, 17 Dec 2026). The NA Chaldea's Servants page has Servants | Future Grands: JP's
# Grand slots, a servant picked for each, and what they still need for JP's bar (Lv 100, skills 10/10/10), with
# nothing Grand happening to them (no crown, frame or bonus).
import sys, json, re
from playwright.sync_api import sync_playwright
sp = sys.argv[1]; URL = os.environ.get("FGI_URL") or "file://" + sp
SEEDED = f"{URL}/_seeded.html"
errs, fails = [], []
def check(label, ok):
    print(("PASS " if ok else "FAIL ") + label)
    if not ok: fails.append(label)
INIT = "localStorage.setItem('spirit-origin-list:v1:intro','1');localStorage.setItem('spirit-origin-list:v1:news','9.9.9');"

with sync_playwright() as p:
    b = p.chromium.launch()
    ctx = b.new_context(viewport={"width": 1440, "height": 900}); pg = ctx.new_page(); pg.add_init_script(INIT)
    pg.on("pageerror", lambda e: errs.append(str(e)))
    pg.route("https://fonts.**", lambda r: r.abort())
    pg.route("https://static.atlasacademy.io/**", lambda r: r.fulfill(path=f"{sp}/ph_face.png", content_type="image/png"))
    pg.goto(SEEDED + "#servants"); pg.wait_for_timeout(1500)

    check("on in the NA Chaldea", pg.evaluate("window.__fgiFuture.on()"))
    slots = pg.evaluate("window.__fgiFuture.slots()")
    check(f"JP's eleven slots, seven classes and four Extra ({[s['n'] for s in slots]})", len(slots) == 11 and slots[0]["n"] == "Future Grand Saber" and slots[10]["n"] == "Future Grand Extra 4" and "Pretender" in slots[7]["cls"])
    seg = pg.locator('#sv-mode [data-action="fg-home"]')
    check("the Servants page has Servants | Future Grands", not pg.locator("#sv-mode").is_hidden() and seg.count() == 2)
    seg.nth(1).click(); pg.wait_for_timeout(400)
    check("Future Grands takes the roster's place", pg.evaluate("window.__fgiFuture.home()") == {"on": True, "shown": True} and pg.locator("#view-servants > .workspace").is_hidden())
    check("eleven cards, all empty", pg.locator(".fg-card").count() == 11 and pg.locator(".fg-card.empty").count() == 11)

    # pick Musashi as the Future Grand Saber
    pg.click('.fg-card[data-g="1"]'); pg.wait_for_timeout(300)
    check("the slot's sheet lists the Sabers", pg.locator('.fg-sheet [data-action="fg-set"][data-id="miyamoto-musashi"]').count() == 1 and pg.locator('.fg-sheet [data-action="fg-set"][data-id="artoria"]').count() == 1)
    order = pg.evaluate("[...document.querySelectorAll('.fg-sheet .fg-list [data-action=\"fg-set\"]')].map((b) => b.dataset.id)")
    check(f"closest first ({order})", order[0] == "miyamoto-musashi")
    pg.click('.fg-sheet [data-action="fg-set"][data-id="miyamoto-musashi"]'); pg.wait_for_timeout(300)
    n = pg.evaluate("window.__fgiFuture.need('miyamoto-musashi')")
    check(f"what she needs: 8 levels with Grails, 7+9+9 skill levels ({n})", n["lvLeft"] == 8 and n["skLeft"] == [7, 9, 9] and n["grails"] and n["grails"] > 0 and n["qp"] > 0 and n["items"] > 0 and not n["ok"])
    card = pg.locator('.fg-card[data-g="1"]').inner_text()
    check(f"her card says so ({card!r})", "Musashi" in card and "Lv 92 → 100" in card and "skill 1 3 → 10" in card)
    check("the sheet has the cost and the Planner button", pg.locator(".fg-sheet .pl-tiles").count() == 1 and pg.locator(".fg-sheet .fg-tb tbody tr").count() > 0 and pg.locator('.fg-sheet [data-action="fg-plan"]').count() == 1)
    check("and the total underneath", pg.locator(".fg-tot").count() == 1)
    saved = pg.evaluate("JSON.parse(localStorage.getItem('spirit-origin-list:v1:futuregrand'))")
    check(f"kept under its own key ({saved})", saved == {"s": {"1": "miyamoto-musashi"}})

    # add it to her plan
    pg.click('.fg-sheet [data-action="fg-plan"]'); pg.wait_for_timeout(400)
    plan = pg.evaluate("window.__fgiFuture.plan('miyamoto-musashi')")
    check(f"her plan is Lv 100 and 10/10/10 now ({plan})", plan and plan["lv"] >= 100 and plan["sk"] == [10, 10, 10])
    check("the button says it's planned", pg.locator('.fg-sheet [data-action="fg-plan"]').count() == 0 and "in Miyamoto Musashi's plan" in pg.locator(".fg-sheet").inner_text())

    # an Extra servant: Space Ishtar to an Extra slot, then moved to another
    pg.click('.fg-card[data-g="8"]'); pg.wait_for_timeout(300)
    check("an Extra slot lists Avengers, Pretenders, Beasts and the rest", pg.locator('.fg-sheet [data-id="space-ishtar"]').count() == 1 and pg.locator('.fg-sheet [data-id="oberon"]').count() == 1 and pg.locator('.fg-sheet [data-id="space-ereshkigal"]').count() == 1 and pg.locator('.fg-sheet [data-id="artoria"]').count() == 0)
    pg.click('.fg-sheet [data-action="fg-set"][data-id="space-ishtar"]'); pg.wait_for_timeout(300)
    pg.click('.fg-card[data-g="9"]'); pg.wait_for_timeout(300)
    pg.click('.fg-sheet [data-action="fg-set"][data-id="space-ishtar"]'); pg.wait_for_timeout(300)
    who = {s["id"]: s["who"] for s in pg.evaluate("window.__fgiFuture.slots()")}
    check(f"a servant holds one slot: moving her empties the first ({who[8]}, {who[9]})", who[8] is None and who[9] == "space-ishtar")
    pg.click('#toast .toast-btn'); pg.wait_for_timeout(300)
    who = {s["id"]: s["who"] for s in pg.evaluate("window.__fgiFuture.slots()")}
    check("Undo puts her back", who[8] == "space-ishtar" and who[9] is None)

    # who meets the bar: Lv 100 at 10/10/10 (appends don't count), and nothing less
    check("Lv 100 at 10/10/10 meets the bar, Lv 99 or a 9 doesn't", pg.evaluate("[window.__fgiFuture.ok(100, [10, 10, 10]), window.__fgiFuture.ok(120, [10, 10, 10]), window.__fgiFuture.ok(99, [10, 10, 10]), window.__fgiFuture.ok(100, [10, 9, 10]), window.__fgiFuture.ok(100, [10, 10, 'Locked'])]") == [True, True, False, False, False])
    check("a card counts as ready only when it meets the bar", "0/11" in pg.locator('#sv-mode [data-v="1"]').inner_text())

    # their page: a tag and what's left, nothing Grand
    pg.click('.fg-card[data-g="1"]'); pg.wait_for_timeout(300)
    pg.screenshot(path=f"{sp}/fg-home.png", full_page=True)
    pg.click('.fg-sheet [data-action="goto"]'); pg.wait_for_timeout(700)
    check("Open their page goes back to the roster", pg.evaluate("window.__fgiFuture.home().on") is False and not pg.locator("#view-servants > .workspace").is_hidden())
    pg.click('[data-action="select"][data-id="miyamoto-musashi"]'); pg.wait_for_timeout(500)
    check("her page has the Future Grand tag", "Future Grand Saber" in pg.locator("#dossier .fg-tag").inner_text())
    line = pg.locator("#dossier .fg-line").inner_text()
    check(f"and what's left ({line!r})", "still needs" in line and "Lv 92 → 100" in line)
    check("nothing Grand: no crown, no Grand page", pg.locator("#dossier .gg-badge, #dossier .gg-plus, #list .gg-mark").count() == 0 and not pg.evaluate("document.documentElement.classList.contains('gg-look')"))
    check("the calculators don't add anything", pg.evaluate("window.__fgiGrand.bonus('miyamoto-musashi')") is None)
    # every other servant's page: Make Future Grand <their slot>
    pg.click('[data-action="select"][data-id="artoria"]'); pg.wait_for_timeout(500)
    mk = pg.locator('#dossier [data-action="fg-me"]')
    check(f"Artoria's page offers the slot beside Compare, naming who has it ({mk.get_attribute('title')!r})", mk.count() == 1 and "Make Future Grand Saber" in mk.inner_text() and "Miyamoto Musashi" in mk.get_attribute("title") and pg.locator("#dossier .d-head-actions .fg-make").count() == 1)
    mk.click(); pg.wait_for_timeout(400)
    who = {s["id"]: s["who"] for s in pg.evaluate("window.__fgiFuture.slots()")}
    check("pressing it makes her the Future Grand Saber, and her page says so", who[1] == "artoria" and pg.locator("#dossier .fg-tag").count() == 1 and pg.locator('#dossier [data-action="fg-me"]').count() == 0)
    pg.click('#toast .toast-btn'); pg.wait_for_timeout(400)
    who = {s["id"]: s["who"] for s in pg.evaluate("window.__fgiFuture.slots()")}
    check("Undo gives Musashi her slot back", who[1] == "miyamoto-musashi")
    pg.click('[data-action="select"][data-id="oberon"]'); pg.wait_for_timeout(500)
    check("an Extra servant gets an empty Extra slot", "Make Future Grand Extra 2" in pg.locator('#dossier [data-action="fg-me"]').inner_text())
    pg.click('[data-action="select"][data-id="miyamoto-musashi"]'); pg.wait_for_timeout(500)
    pg.click('#dossier .fg-tag'); pg.wait_for_timeout(400)
    check("the tag opens Future Grands", pg.evaluate("window.__fgiFuture.home().on"))

    # leaving the page puts the roster back
    pg.evaluate("document.querySelector('#tab-materials').click()"); pg.wait_for_timeout(500)
    pg.evaluate("document.querySelector('#tab-servants').click()"); pg.wait_for_timeout(500)
    check("back on Servants, it's the roster", pg.evaluate("window.__fgiFuture.home().on") is False)

    # the JP Chaldea keeps its real Grand Graph and has no Future Grands
    ctx2 = b.new_context(viewport={"width": 1440, "height": 900}); pj = ctx2.new_page()
    pj.add_init_script(INIT + "localStorage.setItem('spirit-origin-list:v1:region','jp');")
    pj.on("pageerror", lambda e: errs.append(str(e))); pj.route("https://fonts.**", lambda r: r.abort())
    pj.goto(SEEDED + "#servants"); pj.wait_for_timeout(2500)
    if pj.evaluate("!!(window.__fgiGrand && window.__fgiGrand.on())"):
        check("JP: no Future Grands, the Grand Graph switch instead", not pj.evaluate("window.__fgiFuture.on()") and pj.locator('#sv-mode [data-action="fg-home"]').count() == 0 and pj.locator('#sv-mode [data-action="gg-home"]').count() == 2)
    else: print("SKIP JP check (JP's data didn't load)")
    b.close()

check(f"no page errors ({errs[:3]})", not errs)
if fails: print(f"{len(fails)} FAILED"); sys.exit(1)
print("ALL PASS")
