import os
# Your Craft Essences everywhere (95-my-ces.js, item 13 of the plan for 1.0): the picker puts yours first, your copy's
# HP, ATK and effect count in parties, the Support Setup, the servant page and the damage calculator, and suggestions
# name yours first. With an empty collection everything is as it was.
import json, sys
from playwright.sync_api import sync_playwright
sp = sys.argv[1]; URL = os.environ.get("FGI_URL") or "file://" + sp
SEEDED = f"{URL}/_seeded.html"
errs, fails = [], []
def check(label, ok):
    print(("PASS " if ok else "FAIL ") + label)
    if not ok: fails.append(label)
KEY = "spirit-origin-list:v1"
INIT = f"localStorage.setItem('{KEY}:intro','1');localStorage.setItem('{KEY}:news','9.9.9');"
# Kaleidoscope twice without limit breaks, a finished Black Grail at Lv 80, Heaven's Feel once limit broken, and more
OWN = {"34": [[0, 20, 2]], "48": [[4, 80, 1]], "35": [[1, 40, 1]], "31": [[4, 80, 1]], "40": [[4, 100, 1]], "906": [[4, 60, 1]], "57": [[0, 1, 1]], "1": [[4, 50, 1]], "28": [[4, 80, 3]]}
SE = "space-ereshkigal"
def page(b, w=1440, h=1000, **k):
    ctx = b.new_context(viewport={"width": w, "height": h}, **k); ctx.add_init_script(INIT)
    pg = ctx.new_page(); pg.set_default_timeout(8000); pg.on("pageerror", lambda e: errs.append(str(e)))
    pg.route("https://**", lambda r: r.fulfill(path=f"{sp}/ph_face.png", content_type="image/png") if "static.atlasacademy.io" in r.request.url else r.abort())
    return ctx, pg
def own(pg, c): pg.evaluate("([k, c]) => localStorage.setItem(k, JSON.stringify({c: c}))", [KEY + ":ces", c])
def edit(pg, js): pg.evaluate("([k, js]) => { const d = JSON.parse(localStorage.getItem(k)); new Function('d', js)(d); localStorage.setItem(k, JSON.stringify(d)); }", [KEY, js])
num = lambda t: int("".join(x for x in t if x.isdigit()) or 0)
atk = lambda pg: num(pg.locator("#dossier .stat-grid .stat").nth(1).locator(".v").inner_text())
heads = lambda pg: pg.locator(".cep-g h3").all_inner_texts()
mine = lambda pg, no, at=0: pg.evaluate("([n, a]) => window.__fgiCes.mine(n, a)", [no, at])
CALC = "#dossier details.npc"
big = lambda pg: num(pg.locator(CALC + " .npc-big b").inner_text())
def party(pg): return pg.evaluate("[...document.querySelector('.pt-stage .gs-cols').children].map((x) => [(x.querySelector('.gs-nm') || {}).textContent, [...x.querySelectorAll('.gs-st span')].map((y) => y.textContent), (x.querySelector('.gs-mine') || {}).textContent || ''])")

with sync_playwright() as p:
    b = p.chromium.launch()
    ctx, pg = page(b)
    pg.goto(SEEDED + "#servants"); pg.wait_for_timeout(1500)
    edit(pg, f"const s = d.servants.find((x) => x.id === '{SE}'); s.favCe = [48, 34]; s.favCeOn = 0; d.parties[0].ce = ['Kaleidoscope', 'The Black Grail', '', 'Kaleidoscope', 'Kaleidoscope', 'Golden Sumo: Boulder Tournament'];")
    pg.reload(); pg.wait_for_timeout(1500)

    # ---------- an empty collection: as it was ----------
    pg.click(f'#list .row[data-id="{SE}"]'); pg.wait_for_timeout(600)
    full = atk(pg); sub = pg.locator("#dossier .stat-grid .stat").nth(1).locator(".ce-add").inner_text()
    check(f"nothing owned: the equipped one counts at its max level ({sub!r})", sub.strip() == "+ CE 2,400")
    pg.locator('#dossier [data-action="fce-add"]').first.click(); pg.wait_for_timeout(300)
    check("nothing owned: one list in the picker, no Only mine", pg.locator(".cep-g, [data-cep-own]").count() == 0 and pg.locator(".cep-grid .pc-card").count() == 96)
    pg.keyboard.press("Escape")
    pg.click("#tab-parties"); pg.wait_for_timeout(500); before = party(pg)
    check("nothing owned: no level or Not yours on a party's Craft Essences", all(not x[2] for x in before))

    # ---------- yours: the servant page follows without a reload ----------
    own(pg, OWN); pg.click("#tab-servants"); pg.wait_for_timeout(600)
    bg = mine(pg, 48)
    check(f"your copy is what counts: Black Grail at Lv 80 ({full} -> {atk(pg)}, {bg['atk']})", bg["atk"] == 2034 and atk(pg) == full - 2400 + 2034 and "(Lv 80)" in pg.locator("#dossier .ce-add").nth(0).inner_text())
    check(f"its effect before max limit break is the smaller one ({mine(pg, 34)['e']})", "80%" in mine(pg, 34)["e"] and "60%" not in bg["e"] and "80%" in bg["e"])
    check("a third one in a party is one you don't have", mine(pg, 34, 1)["mine"] == {"lb": 0, "lv": 20, "mlb": False} and mine(pg, 34, 2)["short"] and mine(pg, 34, 2)["atk"] == 2000)

    # ---------- the picker ----------
    pg.locator('#dossier [data-action="fce-add"]').first.click(); pg.wait_for_timeout(300)
    h = [x.lower() for x in heads(pg)]; first = pg.evaluate("[...document.querySelectorAll('.cep-g')].map((g) => [...g.querySelectorAll('[data-cep]')].map((x) => x.dataset.cep))")
    check(f"yours that suit them first, then the rest of yours, then the others ({h})", len(h) == 3 and h[0].startswith("yours, and they suit space ereshkigal") and h[1].startswith("the rest of yours") and h[2].startswith("not in your collection"))
    check(f"each is in one place only ({first[0]}, {first[1]})", sorted(first[0] + first[1], key=int) == sorted(OWN, key=int) and len(first[0]) == 5 and not set(first[2]) & set(OWN) and first[0][0] == "48")
    card = pg.locator('.cep [data-cep="57"]')
    check(f"a card of yours shows its limit breaks, level and stats, at Lv 1 too ({card.locator('.cep-mine').inner_text()!r})", "Lv 1" in card.locator(".cep-mine").inner_text() and card.locator(".ces-pips b").count() == 4 and card.locator(".pc-m").inner_text() == "ATK 600")
    pg.click("[data-cep-own]"); pg.wait_for_timeout(100)
    check("Only mine leaves the others out", pg.locator(".cep [data-cep]").count() == len(OWN) and pg.locator("[data-cep-own]").get_attribute("aria-pressed") == "true")
    pg.fill(".cep [data-cep-q]", "golden sumo"); pg.wait_for_timeout(300)
    check("and says so when none of yours matches", "None of yours" in pg.locator(".cep-body").inner_text())
    pg.click("[data-cep-own]"); pg.wait_for_timeout(100)
    check("searching finds the others again", pg.locator('.cep [data-cep="261"]').count() == 1)
    pg.fill(".cep [data-cep-q]", ""); pg.wait_for_timeout(300); pg.keyboard.press("Escape")

    # ---------- the damage calculator ----------
    pg.locator(CALC + " summary").click(); pg.wait_for_timeout(300)
    eq = big(pg); best = pg.evaluate(f"[...document.querySelectorAll('{CALC} .npc-cebest button')].map((x) => [x.dataset.npcCe, x.querySelector('strong').textContent])")
    check(f"yours that hit hardest, in order ({best})", len(best) == 4 and best[0][0] == "48" and num(best[0][1]) == eq and [num(x[1]) for x in best] == sorted((num(x[1]) for x in best), reverse=True))
    pg.click(CALC + f' [data-npc-ce="{best[1][0]}"]'); pg.wait_for_timeout(100)
    check(f"pressing one tries it ({big(pg)})", big(pg) == num(best[1][1]) and pg.evaluate("document.activeElement.dataset.npcCe") == best[1][0])
    saved = lambda: pg.evaluate("([k, id]) => { const s = JSON.parse(localStorage.getItem(k)).servants.find((x) => x.id === id); return [s.favCe, s.favCeOn]; }", [KEY, SE])
    check("without changing the equipped one", saved() == [[48, 34], 0] and atk(pg) == full - 2400 + 2034)
    pg.click(CALC + ' [data-npc-ce="none"]'); none = big(pg)
    check(f"× counts without one ({none})", none < num(best[3][1]) and "No Craft Essence" in pg.locator(CALC + " .npc-cerow").inner_text())
    pg.click(CALC + ' [data-npc-ce="back"]')
    check("and back to the equipped one", big(pg) == eq and "equipped" in pg.locator(CALC + " .npc-cerow").inner_text())
    pg.click(CALC + ' [data-npc-ce="pick"]'); pg.fill(".cep [data-cep-q]", "golden sumo"); pg.wait_for_timeout(300); pg.click('.cep [data-cep="261"]'); pg.wait_for_timeout(200)
    check("one you don't have can be tried, at its max level", "Not in your collection" in pg.locator(CALC + " .npc-cerow").inner_text() and big(pg) > none and "Golden Sumo" in pg.locator(CALC + ' [data-npc-o="auto"]').inner_text())
    pg.click(CALC + ' [data-npc-ce="equip"]'); pg.wait_for_timeout(500)
    check(f"Equip it puts it on them ({saved()})", saved() == [[48, 34, 261, None, None], 2])

    # ---------- parties ----------
    pg.click("#tab-parties"); pg.wait_for_timeout(500); now = party(pg)
    diff = [[num(a[1][1]) - num(z[1][1]) if a[1] else 0, z[2]] for a, z in zip(before, now)]
    check(f"a party counts your copies, and two of one are two copies ({diff})", diff[0] == [2000 - mine(pg, 34)["atk"], "Lv 20"] and diff[1] == [2400 - 2034, "Lv 80"] and diff[3][1] == "Lv 20" and diff[4] == [0, "No spare"] and diff[5] == [0, "Not yours"])
    check("it says when it needs more than you have", "This party uses 3 of Kaleidoscope and you have 2." in pg.locator(".pt-stage").first.inner_text())
    pg.locator('[data-action="edit-party"]').first.click(); pg.wait_for_timeout(300)
    pg.click('#party-form [data-action="pe-ce"][data-i="0"]'); pg.wait_for_timeout(300)
    check(f"choosing for a member: yours first ({heads(pg)})", heads(pg)[0].lower().startswith("yours, and they suit"))
    pg.click('.cep [data-cep="40"]'); pg.wait_for_timeout(300)
    check("and it goes on", pg.locator('#party-form [data-action="pe-ce"][data-i="0"] .gs-mine').inner_text() == "Lv 100" and pg.locator("#party-form .sup-note").count() == 0)
    g = pg.locator('#party-form [data-action="pe-ce"][data-i="g"]')
    if g.count():
        g.click(); pg.wait_for_timeout(300)
        check("a support's Craft Essence is a friend's: one list", pg.locator(".cep-g, [data-cep-own]").count() == 0)
        pg.keyboard.press("Escape")
    pg.click('#party-form [data-action="cancel-party"]'); pg.wait_for_timeout(200)

    # ---------- the Support Setup ----------
    pg.click('[data-action="pt-mode"][data-v="support"]'); pg.wait_for_timeout(300)
    pg.click('[data-action="sup-pick"][data-k="all"]'); pg.wait_for_timeout(300); pg.locator(".spk [data-spk^='r:']").first.click(); pg.wait_for_timeout(300)
    bare = pg.evaluate("window.__fgiSupport.cols()[0]")
    pg.click('[data-action="sup-ce"][data-k="all"]'); pg.wait_for_timeout(300)
    check(f"Support Setup: yours first ({heads(pg)})", heads(pg)[0].lower().startswith("yours"))
    pg.click('.cep [data-cep="48"]'); pg.wait_for_timeout(300); col = pg.evaluate("window.__fgiSupport.cols()[0]")
    check(f"and your copy's ATK ({bare['atk']} -> {col['atk']})", col["ce"] == 48 and col["atk"] - bare["atk"] == 2034 and pg.locator('[data-action="sup-ce"][data-k="all"] .gs-mine').inner_text() == "Lv 80")
    pg.click('[data-action="pt-mode"][data-v="parties"]')

    # ---------- suggestions ----------
    pg.click("#tab-past"); pg.wait_for_timeout(400); pg.locator('#view-past [data-action="pc-open"]').first.click(); pg.wait_for_timeout(500)
    sug = pg.evaluate("[...document.querySelectorAll('.ces-sec .ces-list')].map((l) => [...l.querySelectorAll('.ces-ce')].map((x) => x.dataset.no))")
    check(f"Past Chaldea: yours that suit them, then ones you don't have ({sug})", len(sug) == 2 and set(sug[0]) <= set(OWN) and len(sug[1]) >= 3 and not set(sug[1]) & set(OWN) and pg.locator(".ces-h").all_inner_texts() == ["In your collection", "Not in your collection"])
    k = pg.locator('.ces-ce[data-no="34"] small')
    check("with how good yours is", k.count() == 0 or "Lv 20" in k.inner_text() and "NP 80%" in k.inner_text())
    pg.keyboard.press("Escape")
    ctx.close()

    # ---------- a phone ----------
    ctx, pg = page(b, 390, 844, is_mobile=True, has_touch=True)
    pg.goto(SEEDED + "#servants"); pg.wait_for_timeout(1200); own(pg, OWN); pg.reload(); pg.wait_for_timeout(1500)
    pg.locator(f'#list .row[data-id="{SE}"]').tap(); pg.wait_for_timeout(700)
    pg.evaluate(f"document.querySelector('{CALC}').open = true"); pg.wait_for_timeout(400)
    fit = pg.evaluate("(() => { const e = document.querySelector('.npc-ces'), r = e.getBoundingClientRect(); return [document.documentElement.scrollWidth, Math.round(r.right), e.scrollWidth <= e.clientWidth + 1]; })()")
    check(f"phone: the calculator's Craft Essences fit ({fit})", fit[0] <= 390 and fit[1] <= 390 and fit[2])
    pg.locator(CALC + ' [data-npc-ce="pick"]').tap(); pg.wait_for_timeout(400)
    bb = pg.locator("[data-cep-own]").bounding_box()
    check("phone: so does the picker", bb["x"] >= 0 and bb["x"] + bb["width"] <= 390 and pg.evaluate("(() => { const e = document.querySelector('.cep-body'); return e.scrollWidth <= e.clientWidth; })()"))
    pg.screenshot(path=f"{sp}/my-ces-phone.png")
    b.close()
print("errors", errs)
print("ALL PASSED" if not fails and not errs else f"FAILED {len(fails)}: {fails} errors {errs}")
