import os
# 0.65.0: the Grand Graph as the game shows it (75-grand-stage.js, 50-grand-stage.css), Beasts in the Extra slots, and
# U-Olga Marie's own 2D background.
# - The stage: a column per slot with the slot's emblem; a crowned one shows their formation picture, class, skills, NP,
#   three Craft Essences, level, deck, HP and ATK; an empty one its Grand card. No sideways scroll on the page.
# - Picking a column opens the slot: who's crowned, their three Craft Essences (any but Bond, their own Bond CE, Mana
#   Prism), HP and ATK with them, and who can take it. The Bond slot sets the 50% NP charge in Grand battles.
# - The Extra slots take the Beasts and UnBeast too; U-Olga Marie wears the Grand Beast emblem.
# - U-Olga Marie's 2D background is her own (orrery), not the Beasts' rainbow waves.
# - The roster is never touched; the NA Chaldea has none of it.
import sys, json
from playwright.sync_api import sync_playwright
sp = sys.argv[1]; URL = os.environ.get("FGI_URL") or "file://" + sp
SEEDED = f"{URL}/_seeded.html"
KEY = "spirit-origin-list:v1"
AA = "https://static.atlasacademy.io/JP/CharaGraphOption/"
errs, fails = [], []
def check(label, ok):
    print(("PASS " if ok else "FAIL ") + label)
    if not ok: fails.append(label)
INIT = "localStorage.setItem('spirit-origin-list:v1:intro','1');localStorage.setItem('spirit-origin-list:v1:news','9.9.9');"
def raw(pg, k): return pg.evaluate(f"(() => {{ const v = localStorage[{json.dumps(k)}]; return v === undefined ? null : v; }})()")
def ready(pg, ms=1800): pg.wait_for_timeout(ms); pg.wait_for_function("!!window.__fgiRegion", timeout=15000)

with sync_playwright() as p:
    b = p.chromium.launch()
    fail, asked = set(), []
    def aa(r):
        u = r.request.url; asked.append(u)
        if any(f in u for f in fail): return r.fulfill(status=404, body="")
        r.fulfill(path=f"{sp}/{'ph_art.png' if ('/CharaGraph/' in u or '/NarrowFigure/' in u) else 'ph_face.png'}", content_type="image/png")
    ctx = b.new_context(viewport={"width": 1440, "height": 950})
    ctx.add_init_script(INIT); ctx.route("https://**", lambda r: r.abort()); ctx.route("https://static.atlasacademy.io/**", aa)
    pg = ctx.new_page(); pg.on("pageerror", lambda e: errs.append(str(e)))
    pg.goto(SEEDED + "#classscore"); ready(pg)
    check("NA: no Grand Graph, so no stage", pg.locator("#classscore .gs").count() == 0 and pg.locator("#gg-home .gs").count() == 0)
    # (0.67.0: the Grand Graph is on the Servants page, one press away at its top)
    def GG(page): page.evaluate("location.hash = '#servants'"); page.wait_for_timeout(500); page.evaluate("document.querySelector('#sv-mode [data-action=\"gg-home\"][data-v=\"1\"]').click()"); page.wait_for_timeout(600)
    na = json.loads(raw(pg, KEY))
    jp = {"servants": [], "parties": [], "guests": []}
    for s in na["servants"]:
        if s["id"] in ("miyamoto-musashi", "space-ereshkigal", "ereshkigal"): jp["servants"].append(dict(s, level=100, skills=[10, 10, 10], bond=10 if s["id"] == "miyamoto-musashi" else 7))
    jp["servants"].append({"id": "u-olga", "name": "U-Olga Marie", "cls": "UnBeast", "rarity": 5, "level": 100, "atlas": 444, "skills": [10, 10, 10], "hp": 15000, "atk": 13000})
    pg.evaluate(f"localStorage.setItem('{KEY}:region', 'jp'); localStorage['{KEY}:jp'] = {json.dumps(json.dumps(jp))}; localStorage['{KEY}:jp:classscore'] = JSON.stringify({{mode: 'grand'}});")
    na_raw = raw(pg, KEY)
    pg.reload(); ready(pg, 2500); GG(pg)

    # ---------- the stage ----------
    cols = pg.locator("#gg-home .gs .gs-cols > .gg-slot")
    check(f"the Grand Graph as the game lays it out: eleven columns under the sky ({cols.count()})", pg.locator("#gg-home .gs").count() == 1 and cols.count() == 11
          and pg.locator("#gg-home .gs-count").inner_text().replace(" ", "") == "0/11" and pg.locator("#gg-home .gs-cols .gs-empty").count() == 11)
    files = pg.evaluate("window.__fgiGrand.files()")
    tops = pg.evaluate("[...document.querySelectorAll('#gg-home .gs-top img')].map((i) => i.getAttribute('src'))")
    check(f"over each column, its emblem: Noyr's for the classes, the cross for the Extra slots ({len(tops)})", len(tops) == 11 and tops[0] == files["icon-saber"]
          and tops[6] == files["icon-berserker"] and all(x == files["icon-extra"] for x in tops[7:]) and "icon-star" in files and files["icon-star"] not in tops)
    ghosts = pg.evaluate("[...document.querySelectorAll('#gg-home .gs-ghost')].map((i) => i.getAttribute('src'))")
    check("an empty column shows its Grand card (Extra I's and II's by board)", len(ghosts) == 11 and ghosts[0] == files["card-saber"] and ghosts[7] == files["card-extra1"] and ghosts[8] == files["card-extra2"]
          and ghosts[9] == files["card-extra1"] and ghosts[10] == files["card-extra2"])
    wide = pg.evaluate("[document.documentElement.scrollWidth, document.documentElement.clientWidth, (() => { const c = document.querySelector('.gs-cols'); return [c.scrollWidth, c.clientWidth]; })()]")
    # (0.66.0: the columns are bigger, so at 1440 px they scroll inside the Grand Graph, with arrows; the page doesn't)
    arrows = pg.evaluate("[...document.querySelectorAll('#gg-home .gs-arrow')].map((b) => [b.hidden, b.disabled])")
    check(f"at 1440 px the eleven scroll inside the Grand Graph, with arrows; the page doesn't scroll sideways ({wide}, {arrows})", wide[0] <= wide[1] and wide[2][0] > wide[2][1]
          and arrows == [[False, True], [False, False]])

    # ---------- crowning from a column ----------
    pg.click('#gg-home .gs-col [data-action="gg-pick"][data-g="10001"]'); pg.wait_for_timeout(500)
    sheet = pg.locator("#gg-home .gs-sheet")
    check("picking a column opens its slot under the Grand Graph", sheet.count() == 1 and "Grand Saber" in sheet.locator("h4").inner_text()
          and pg.locator('#gg-home .gg-slot.picking [data-g="10001"][aria-pressed="true"]').count() == 1)
    pg.click('#gg-home .gs-sheet [data-action="gg-crown"][data-id="miyamoto-musashi"]'); pg.wait_for_timeout(700)
    col = pg.locator("#gg-home .gs-cols > .gg-slot").nth(0)
    fig = col.locator("img.gs-fig").get_attribute("src") if col.locator("img.gs-fig").count() else ""
    check(f"crowned: the column shows their formation picture, class, skills and level ({fig})", "on" in (col.get_attribute("class") or "") and "/NarrowFigure/" in fig
          and col.locator(".gs-badge b").inner_text() == "SABER" and "10/10/10" in col.locator(".gs-sk").inner_text() and "Lv 100" in col.locator(".gs-lv").inner_text().replace("\n", " ")
          and col.locator(".gs-deck i").count() == 5 and col.locator(".gs-ce").count() == 3)
    check("the slot stays open, with who's crowned and their three Craft Essences", sheet.locator(".gs-who").count() == 1 and sheet.locator(".gs-cer").count() == 3
          and pg.locator("#gg-home .gs-count").inner_text().replace(" ", "") == "1/11")
    st0 = pg.evaluate("window.__fgiGrand.stage()[0]")
    # (their HP and ATK as the page has them: it brings them up to Lv 100 when it loads)
    base = next(s for s in json.loads(raw(pg, KEY + ":jp"))["servants"] if s["id"] == "miyamoto-musashi")
    bhp, batk = base["hp"] + (base.get("fouHp") or 0), base["atk"] + (base.get("fouAtk") or 0)
    check(f"their Bond Craft Essence is in its slot (Bond 10), for the 50% NP charge ({st0})", st0["bond"] and st0["bondOn"] and st0["np"]
          and st0["hp"] == bhp + 1000 + 100 and st0["atk"] == batk + 1000 + 100)

    # ---------- the Craft Essences ----------
    pg.click('#gg-home .gs-col [data-action="gs-ce"][data-g="10001"][data-k="a"]'); pg.wait_for_timeout(400)
    q = pg.locator(".cep [data-cep-q]")
    q.fill("Crown of the Star"); pg.wait_for_timeout(400)
    check("the first slot's picker has no Bond Craft Essences", pg.locator(".cep:not([hidden])").count() == 1 and pg.locator(".cep [data-cep]").count() == 0)
    q.fill("The Black Grail"); pg.wait_for_timeout(400)
    pg.click('.cep [data-cep="48"]'); pg.wait_for_timeout(500)
    pg.click('#gg-home .gs-col [data-action="gs-ce"][data-g="10001"][data-k="c"]'); pg.wait_for_timeout(400)
    pg.locator(".cep [data-cep-q]").fill("The Black Grail"); pg.wait_for_timeout(400)
    none = pg.locator(".cep [data-cep]").count()
    pg.locator(".cep [data-cep-q]").fill("Chaldea Teatime"); pg.wait_for_timeout(400)
    check(f"the third slot's picker: Mana Prism Craft Essences only ({none})", none == 0 and pg.locator('.cep [data-cep="910"]').count() == 1)
    pg.click('.cep [data-cep="910"]'); pg.wait_for_timeout(500)
    st1 = pg.evaluate("window.__fgiGrand.stage()[0]"); g = json.loads(raw(pg, KEY + ":jp:grand"))
    check(f"kept with the Grand Graph, and HP and ATK count them at their max level ({st1}, {g})", g.get("ce", {}).get("10001") == {"a": 48, "c": 910} and st1["a"] == 48 and st1["c"] == 910
          and st1["atk"] == batk + 1000 + 100 + 2400 and st1["hp"] == bhp + 1000 + 100 + 3000
          and pg.locator("#gg-home .gs-col").nth(0).locator(".gs-ce img").count() == 3)
    # the Bond slot and the 50% NP charge in Grand battles
    pg.evaluate("(() => { const s = JSON.parse(localStorage['spirit-origin-list:v1:jp:grand']); s.battle = true; localStorage['spirit-origin-list:v1:jp:grand'] = JSON.stringify(s); })()")
    np_on = pg.evaluate("window.__fgiGrand.battle('miyamoto-musashi').np")
    pg.click('#gg-home .gs-sheet [data-action="gs-bond"][data-v="fx"]'); pg.wait_for_timeout(400)
    np_fx = pg.evaluate("window.__fgiGrand.battle('miyamoto-musashi').np"); st2 = pg.evaluate("window.__fgiGrand.stage()[0]")
    pg.click('#gg-home .gs-sheet [data-action="gs-bond"][data-v="off"]'); pg.wait_for_timeout(400)
    st3 = pg.evaluate("window.__fgiGrand.stage()[0]")
    check(f"the Bond slot: the NP charge, its effect (no charge), or nothing ({np_on} vs {np_fx}; {st2['hp']} → {st3['hp']})", np_on - np_fx == 50 and not st2["np"] and st2["bondOn"]
          and not st3["bondOn"] and st3["hp"] == st2["hp"] - 100 and pg.locator('#gg-home .gs-sheet [data-action="gs-bond"][data-v="off"][aria-pressed="true"]').count() == 1)
    pg.click('#gg-home .gs-sheet [data-action="gs-bond"][data-v="np"]'); pg.wait_for_timeout(300)
    check("back to the NP charge: nothing kept for it (the default)", "b" not in json.loads(raw(pg, KEY + ":jp:grand"))["ce"]["10001"])
    pg.click('#gg-home .gs-sheet [data-action="gs-ce-x"][data-k="a"]'); pg.wait_for_timeout(400)
    gone = pg.evaluate("window.__fgiGrand.stage()[0].a")
    pg.click("#toast .toast-btn"); pg.wait_for_timeout(400)
    check(f"Remove, with an Undo ({gone})", gone is None and pg.evaluate("window.__fgiGrand.stage()[0].a") == 48)
    pg.screenshot(path=f"{sp}/out/v65-grand-stage.png", full_page=True)

    # ---------- the Beasts in the Extra slots ----------
    sl = pg.evaluate("window.__fgiGrand.slots()")
    check("the Extra slots take the Beasts and UnBeast too", all("Beast" in s["cls"] and "UnBeast" in s["cls"] for s in sl[7:]) and all("Beast" not in s["cls"] for s in sl[:7]))
    pg.click('#gg-home .gs-col [data-action="gg-pick"][data-g="10008"]'); pg.wait_for_timeout(400)
    check("Space Ereshkigal and U-Olga Marie can take one, and the slot says what the game asks of them", sheet.locator('[data-action="gg-crown"][data-id="u-olga"]').count() == 1
          and sheet.locator('[data-action="gg-crown"][data-id="space-ereshkigal"]').count() == 1 and "Ordeal Call" in sheet.locator(".gg-note").inner_text())
    pg.click('#gg-home .gs-sheet [data-action="gg-crown"][data-id="u-olga"]'); pg.wait_for_timeout(700)
    emb = pg.evaluate("(() => { const i = document.querySelectorAll('#gg-home .gs-cols > .gg-slot')[7].querySelector('.gs-badge img'); return i ? [i.getAttribute('src'), i.dataset.gsteps] : null; })()")
    check(f"U-Olga Marie in Extra 1, with the Grand Beast emblem, as in the game ({emb})", emb and emb[0] == AA + "class3_10033.png" and pg.evaluate("window.__fgiGrand.slots()[7].who") == "u-olga"
          and pg.locator("#gg-home .gs-cols > .gg-slot").nth(7).locator(".gs-badge b").inner_text() == "UNBEAST")
    # a formation picture the game hasn't got: their stage picture or nothing, never a broken one
    fail.add("/NarrowFigure/"); pg.reload(); ready(pg, 2500); GG(pg)
    broken = pg.evaluate("[...document.querySelectorAll('#gg-home .gs-fig')].filter((i) => i.complete && !i.naturalWidth).length")
    check(f"no formation picture: no broken picture in the column ({broken})", broken == 0)
    fail.clear()

    # ---------- the roster ----------
    lv = lambda d: sorted((s["id"], s.get("level"), s.get("skills"), s.get("bond")) for s in d["servants"])
    check("the roster's servants weren't touched (the NA Chaldea not at all)", raw(pg, KEY) == na_raw and lv(json.loads(raw(pg, KEY + ":jp"))) == lv(jp))

    # ---------- U-Olga Marie's own 2D background ----------
    pg.evaluate("document.querySelector('#sv-mode [data-action=\"gg-home\"][data-v=\"0\"]').click()"); pg.wait_for_timeout(600)
    pg.click('#list [data-id="u-olga"]'); pg.wait_for_timeout(1500)
    k = pg.evaluate("(document.querySelector('.pc-word') || {dataset: {}}).dataset.k")
    check(f"U-Olga Marie's 2D background and class name: her own orrery, not the Beasts' rainbow ({k})", k == "orrery")
    pg.click('#list [data-id="space-ereshkigal"]'); pg.wait_for_timeout(1200)
    check("Space Ereshkigal keeps the rainbow waves", pg.evaluate("document.querySelector('.pc-word').dataset.k") == "rainbow")
    ctx.close()

    # ---------- a phone, dark ----------
    c2 = b.new_context(viewport={"width": 390, "height": 844}, color_scheme="dark", is_mobile=True, has_touch=True, device_scale_factor=2)
    c2.add_init_script(INIT); c2.route("https://**", lambda r: r.abort()); c2.route("https://static.atlasacademy.io/**", aa)
    m = c2.new_page(); m.on("pageerror", lambda e: errs.append(str(e)))
    m.goto(SEEDED + "#classscore"); ready(m)
    m.evaluate(f"localStorage.setItem('{KEY}:region', 'jp'); localStorage['{KEY}:jp'] = {json.dumps(json.dumps(jp))}; localStorage['{KEY}:jp:classscore'] = JSON.stringify({{mode: 'grand'}}); localStorage['{KEY}:jp:grand'] = JSON.stringify({{s: {{'10001': 'miyamoto-musashi', '10008': 'u-olga'}}, ce: {{'10001': {{a: 48, c: 910}}}}}});")
    m.reload(); ready(m, 2500); GG(m)
    w = m.evaluate("[document.documentElement.scrollWidth, document.documentElement.clientWidth, (() => { const c = document.querySelector('.gs-cols'); return c ? [c.scrollWidth, c.clientWidth, c.firstElementChild.getBoundingClientRect().width] : null; })()]")
    check(f"on a phone: the columns scroll inside the Grand Graph, the page doesn't ({w})", w[0] <= w[1] and w[2] and w[2][0] > w[2][1] and 110 <= w[2][2] <= 130)
    m.locator("#gg-home .gs").scroll_into_view_if_needed(); m.wait_for_timeout(500)
    m.screenshot(path=f"{sp}/out/v65-grand-phone-dark.png")
    c2.close()
    check(f"no page errors ({errs[:2]})", not errs)
    b.close()
print(("FAILED: " + str(len(fails))) if fails else "ALL PASSED")
sys.exit(1 if fails else 0)
