import os
# 0.63.0: the second half of the two regions, and the Grand Graph.
# - What the region allows: Bond up to 16 and Fou up to 3,000 in the JP Chaldea (Raised counts them); NA keeps 15 and 2,000.
# - UnBeast (JP): U-Olga Marie's own class, with its affinities.
# - The Grand Graph (73-grand-graph.js): Class Score | Grand Graph; eleven slots; who can be crowned (Lv 100, skills
#   10/10/10); +1,000 ATK and HP; the Grand Score boards; Grand battles in the calculators; Materials counts the crystals.
import sys, json
from playwright.sync_api import sync_playwright
sp = sys.argv[1]; URL = os.environ.get("FGI_URL") or "file://" + sp
SEEDED = f"{URL}/_seeded.html"
KEY = "spirit-origin-list:v1"
errs, fails = [], []
def check(label, ok):
    print(("PASS " if ok else "FAIL ") + label)
    if not ok: fails.append(label)
INIT = "localStorage.setItem('spirit-origin-list:v1:intro','1');localStorage.setItem('spirit-origin-list:v1:news','9.9.9');"
def raw(pg, k): return pg.evaluate(f"(() => {{ const v = localStorage[{json.dumps(k)}]; return v === undefined ? null : v; }})()")
def ready(pg, ms=1800): pg.wait_for_timeout(ms); pg.wait_for_function("!!window.__fgiRegion", timeout=15000)

with sync_playwright() as p:
    b = p.chromium.launch()
    ctx = b.new_context(viewport={"width": 1360, "height": 900})
    ctx.add_init_script(INIT); ctx.route("https://**", lambda r: r.abort())
    pg = ctx.new_page(); pg.on("pageerror", lambda e: errs.append(str(e)))
    pg.goto(SEEDED + "#classscore"); ready(pg)
    # ---------- NA: as before ----------
    check("NA: no Grand Graph (NA hasn't got it), no UnBeast", pg.locator(".gg-mode").count() == 0 and not pg.evaluate("window.__fgiGrand.on()")
          and pg.evaluate("window.__fgiRegion.find(444)") is None)
    na = json.loads(raw(pg, KEY))
    # the JP Chaldea, made from the same servants: a Saber and a Moon Cancer raised to Lv 100 and 10/10/10, a Rider not yet
    jp = {"servants": [], "parties": [], "guests": []}
    for s in na["servants"]:
        if s["id"] in ("miyamoto-musashi", "mysterious-executor-c-i-e-l"): s = dict(s, level=100, skills=[10, 10, 10])
        if s["id"] in ("miyamoto-musashi", "mysterious-executor-c-i-e-l", "ivan-the-terrible", "larva-tiamat", "space-ereshkigal"): jp["servants"].append(s)
    pg.evaluate(f"localStorage.setItem('{KEY}:region', 'jp'); localStorage['{KEY}:jp'] = {json.dumps(json.dumps(jp))};")
    na_raw = raw(pg, KEY)
    pg.reload(); ready(pg, 2500)
    check("the JP Chaldea opens with its five", pg.evaluate("window.__fgiRegion.id()") == "jp" and pg.evaluate("window.__fgiRegion.count('jp')") == 5)

    # ---------- UnBeast ----------
    x = pg.evaluate("window.__fgiRegion.find(444)")
    check(f"U-Olga Marie is an UnBeast in the JP Chaldea ({x and x['c']})", x and x["c"] == "UnBeast")

    # ---------- the Grand Graph ----------
    mode = pg.locator("#classscore .gg-mode")
    check("Class Score has Class Score | Grand Graph", mode.count() == 1 and mode.locator('[data-v="cs"]').get_attribute("aria-pressed") == "true")
    pg.click('#classscore [data-action="gg-mode"][data-v="grand"]'); pg.wait_for_timeout(500)
    slots = pg.evaluate("window.__fgiGrand.slots()")
    check(f"eleven slots: seven classes and four Extra ({[s['n'] for s in slots]})", len(slots) == 11 and slots[0]["n"] == "Grand Saber" and slots[-1]["n"] == "Grand Extra 4"
          and pg.locator("#classscore .gg-slot").count() == 11 and "Moon Cancer" in slots[7]["cls"] and "Beast" not in slots[7]["cls"])
    check("nine Grand Score boards, 16 signs each", [bd["signs"] for bd in pg.evaluate("window.__fgiGrand.boards()")] == [16] * 9 and pg.locator("#classscore .gg-bpick .csx-tab").count() == 9)
    rd = pg.evaluate("[window.__fgiGrand.ready('miyamoto-musashi'), window.__fgiGrand.ready('ivan-the-terrible')]")
    check(f"who can be crowned: Lv 100 and skills 10/10/10 ({rd})", rd[0]["ok"] and not rd[1]["ok"] and "Lv 90 of 100" in rd[1]["miss"][0])
    # choose the Grand Saber
    pg.click('#classscore [data-action="gg-pick"][data-g="10001"]'); pg.wait_for_timeout(400)
    pick = pg.locator("#classscore .gg-pick")
    check("the picker lists the Sabers, ready ones with Crown", pick.count() == 1 and pick.locator('[data-action="gg-crown"][data-id="miyamoto-musashi"]').count() == 1)
    pg.click('#classscore .gg-pick [data-action="gg-crown"][data-id="miyamoto-musashi"]'); pg.wait_for_timeout(500)
    st = json.loads(raw(pg, KEY + ":jp:grand") or "{}")
    check(f"crowned: kept under the JP Chaldea's own key, with an Undo ({st})", st.get("s", {}).get("10001") == "miyamoto-musashi" and raw(pg, KEY + ":grand") is None
          and "Grand Saber now" in pg.locator("#toast").inner_text() and pg.locator("#classscore .gg-slot.on").count() == 1)
    lv = lambda d: sorted((s["id"], s.get("level"), s.get("skills")) for s in d["servants"])
    check("the roster's servants weren't touched (the NA Chaldea not at all)", raw(pg, KEY) == na_raw and lv(json.loads(raw(pg, KEY + ":jp"))) == lv(jp))
    # an Extra slot: the Moon Cancer
    pg.click('#classscore [data-action="gg-pick"][data-g="10008"]'); pg.wait_for_timeout(300)
    check("an Extra slot takes the Extra classes; a Beast isn't offered", pg.locator('#classscore .gg-pick [data-id="mysterious-executor-c-i-e-l"]').count() == 1
          and pg.locator("#classscore .gg-pick li").count() == 2)  # C.I.E.L and Larva Tiamat (Alter Ego); Space Ereshkigal is a Beast
    pg.click('#classscore .gg-pick [data-action="gg-crown"][data-id="mysterious-executor-c-i-e-l"]'); pg.wait_for_timeout(400)
    # what a Grand Servant gets
    bo = pg.evaluate("window.__fgiGrand.bonus('miyamoto-musashi')")
    np0 = pg.evaluate("window.__fgiGrand.npAtk('miyamoto-musashi')")
    bt = pg.evaluate("window.__fgiGrand.battle('miyamoto-musashi')")
    pg.evaluate("localStorage['spirit-origin-list:v1:jp:grand'] = JSON.stringify({s: {}})")
    np1 = pg.evaluate("window.__fgiGrand.npAtk('miyamoto-musashi')"); bt1 = pg.evaluate("window.__fgiGrand.battle('miyamoto-musashi')")
    pg.evaluate(f"localStorage['spirit-origin-list:v1:jp:grand'] = {json.dumps(json.dumps(st | {'s': {'10001': 'miyamoto-musashi', '10008': 'mysterious-executor-c-i-e-l'}}))}")
    check(f"+1,000 ATK in the NP calculator, +1,000 ATK and HP in Battle ({bo}, {np0} vs {np1}, {bt} vs {bt1})", bo == {"n": "Grand Saber", "atk": 1000, "hp": 1000}
          and np0 - np1 == 1000 and bt["atk"] - bt1["atk"] == 1000 and bt["hp"] - bt1["hp"] == 1000 and bt["grand"] == "Grand Saber" and bt["np"] == bt1["np"])
    # Grand battles: the board counts, and the 50% charge
    pg.evaluate("location.hash = '#classscore'"); pg.wait_for_timeout(400)
    pg.evaluate("window.__fgiClassScore.set(10001, [1])"); pg.wait_for_timeout(200)
    check("not in Grand battles yet: no board in the calculators", pg.evaluate("window.__fgiGrand.mods('miyamoto-musashi')") is None)
    pg.check("#classscore input[data-gg-battle]"); pg.wait_for_timeout(300)
    m = pg.evaluate("window.__fgiGrand.mods('miyamoto-musashi')"); bt2 = pg.evaluate("window.__fgiGrand.battle('miyamoto-musashi')")
    check(f"Grand battles: the Grand Saber's board (Quick +20%) and a 50% charge ({m}, {bt2})", m and m["card"]["Q"] == 20 and bt2["np"] == bt["np"] + 50 and bt2["cs"] and bt2["cs"]["card"]["Q"] >= 20)
    # the board itself, in Class Score's own drawing
    pg.click('#classscore .gg-bpick [data-b="10001"]'); pg.wait_for_timeout(400)
    head = pg.locator("#classscore .csx-board .csx-bh").inner_text()
    check(f"the Grand Saber's board, for Musashi ({head!r})", "Grand Saber" in head and "Miyamoto Musashi" in head and pg.locator("#classscore .csx-sq").count() == 16)
    pg.click('#classscore .csx-sq[data-sq="9"]') if pg.locator('#classscore .csx-sq[data-sq="9"]').count() else None
    fx = pg.locator("#classscore .csx-fx").inner_text()
    check(f"what it adds reads well (no +0% on the effects of their own) ({fx!r})", "Quick" in fx and "+0%" not in fx)
    pg.screenshot(path=f"{sp}/out/v63-grand.png", full_page=True)
    # Class Score again
    pg.click('#classscore [data-action="gg-mode"][data-v="cs"]'); pg.wait_for_timeout(400)
    check("back to Class Score: its own nine boards", pg.locator("#classscore .csx-pick .csx-tab").count() == 9 and "Grand" not in pg.locator("#classscore .csx-board .csx-bh").inner_text())

    # ---------- the servant's page and the roster row ----------
    pg.evaluate("location.hash = '#servants'"); pg.wait_for_timeout(500)
    pg.click('#list [data-id="miyamoto-musashi"]'); pg.wait_for_timeout(600)
    check("the Grand Saber's page: a crown and +1,000", pg.locator("#dossier .gg-badge").inner_text().strip() == "Grand Saber" and "+1,000 ATK and +1,000 HP" in pg.locator("#dossier .gg-plus").inner_text())
    check("their row has a crown", pg.locator('#list .row[data-id="miyamoto-musashi"] .gg-mark').count() == 1 and pg.locator("#list .row .gg-mark").count() == 2)
    pg.screenshot(path=f"{sp}/out/v63-grand-servant.png")
    pg.evaluate("localStorage['spirit-origin-list:v1:jp:grand'] = JSON.stringify({s: {}, battle: true})")
    pg.click('#list [data-id="ivan-the-terrible"]'); pg.wait_for_timeout(300); pg.click('#list [data-id="miyamoto-musashi"]'); pg.wait_for_timeout(600)
    check("a servant who's ready and not crowned: a Crown button", pg.locator('#dossier .gg-can [data-action="gg-me"]').count() == 1)
    pg.click('#dossier .gg-can [data-action="gg-me"]'); pg.wait_for_timeout(500)
    check("which crowns them", json.loads(raw(pg, KEY + ":jp:grand"))["s"].get("10001") == "miyamoto-musashi" and pg.locator("#dossier .gg-badge").count() == 1)

    # ---------- Bond 16 and Fou 3,000 in the JP Chaldea ----------
    pg.evaluate(f"""(() => {{ const d = JSON.parse(localStorage['{KEY}:jp']); const s = d.servants.find((x) => x.id === 'miyamoto-musashi'); s.bond = 15; s.fouHp = 3000; s.fouAtk = 3000; localStorage['{KEY}:jp'] = JSON.stringify(d); }})()""")
    pg.reload(); ready(pg)
    pg.evaluate("location.hash = '#servants'"); pg.wait_for_timeout(400); pg.click('#list [data-id="miyamoto-musashi"]'); pg.wait_for_timeout(600)
    pg.click('#dossier [data-action="bump"][data-f="bond"][data-d="1"]') if pg.locator('#dossier [data-action="bump"][data-f="bond"][data-d="1"]').count() else None
    pg.wait_for_timeout(1500)
    bond = next(s for s in json.loads(raw(pg, KEY + ":jp"))["servants"] if s["id"] == "miyamoto-musashi").get("bond")
    gems = pg.locator("#dossier .bond-gems").first.get_attribute("title") if pg.locator("#dossier .bond-gems").count() else ""
    check(f"Bond goes to 16 in the JP Chaldea ({bond}, {gems!r})", bond == 16 and gems == "Bond 16 of 16")
    pg.close()

    # ---------- NA keeps Bond 15 ----------
    q = ctx.new_page(); q.on("pageerror", lambda e: errs.append(str(e)))
    q.goto(SEEDED + "#servants"); q.wait_for_timeout(300)
    q.evaluate(f"localStorage.removeItem('{KEY}:region')"); q.reload(); ready(q)
    q.click('#list [data-id="space-ishtar"]'); q.wait_for_timeout(500)
    for _ in range(17):
        if q.locator('#dossier [data-action="bump"][data-f="bond"][data-d="1"]').count(): q.click('#dossier [data-action="bump"][data-f="bond"][data-d="1"]'); q.wait_for_timeout(30)
    q.wait_for_timeout(1500)
    s2 = next(s for s in json.loads(raw(q, KEY))["servants"] if s["id"] == "space-ishtar")
    check(f"the NA Chaldea stops at Bond 15 ({s2.get('bond')})", s2.get("bond") == 15)
    q.close()
    check(f"no page errors ({errs[:2]})", not errs)
    b.close()

print("ALL PASSED" if not fails and not errs else f"FAILED {len(fails)}: {fails} errors {errs}")
sys.exit(1 if fails or errs else 0)
