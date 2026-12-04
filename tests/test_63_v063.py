import os
# 0.63.0: the second half of the two regions, and the Grand Graph.
# - What the region allows: Bond up to 16 and Fou up to 3,000 in the JP Chaldea (Raised counts them); NA keeps 15 and 2,000.
# - UnBeast (JP): U-Olga Marie's own class, with its affinities.
# - The Grand Graph (73-grand-graph.js): Class Score | Grand Graph; eleven slots; who can be crowned (Lv 100, skills
#   10/10/10); +1,000 ATK and HP; the Grand Score boards; Grand battles in the calculators; Materials counts the crystals.
# - JP's events, campaigns and banners in the JP Chaldea (live updates): JP's English lists, Event pages from nice/JP,
#   a cache of its own; the NA Chaldea's untouched.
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
    check("Class Score has Class Score | Grand Score (0.67.0: the Grand Graph itself is on Servants)", mode.count() == 1 and mode.locator('[data-v="cs"]').get_attribute("aria-pressed") == "true" and "Grand Score" in mode.inner_text())
    pg.click('#classscore [data-action="gg-mode"][data-v="grand"]'); pg.wait_for_timeout(500)
    check("nine Grand Score boards, 16 signs each", [bd["signs"] for bd in pg.evaluate("window.__fgiGrand.boards()")] == [16] * 9 and pg.locator('#classscore [data-action="sky-open"]').count() == 9)
    pg.click('#classscore [data-action="gg-home"][data-v="1"]'); pg.wait_for_timeout(600)
    slots = pg.evaluate("window.__fgiGrand.slots()")
    check(f"eleven slots: seven classes and four Extra, on Servants ({[s['n'] for s in slots]})", len(slots) == 11 and slots[0]["n"] == "Grand Saber" and slots[-1]["n"] == "Grand Extra 4"
          and pg.locator("#gg-home .gg-slot").count() == 11 and "Moon Cancer" in slots[7]["cls"] and "Beast" in slots[7]["cls"] and "UnBeast" in slots[7]["cls"])  # (0.65.0: Beasts too, as in the game)
    rd = pg.evaluate("[window.__fgiGrand.ready('miyamoto-musashi'), window.__fgiGrand.ready('ivan-the-terrible')]")
    check(f"who can be crowned: Lv 100 and skills 10/10/10 ({rd})", rd[0]["ok"] and not rd[1]["ok"] and "Lv 90 of 100" in rd[1]["miss"][0])
    # choose the Grand Saber
    pg.click('#gg-home [data-action="gg-pick"][data-g="10001"]'); pg.wait_for_timeout(400)
    pick = pg.locator("#gg-home .gg-pick")
    check("the picker lists the Sabers, ready ones with Crown", pick.count() == 1 and pick.locator('[data-action="gg-crown"][data-id="miyamoto-musashi"]').count() == 1)
    pg.click('#gg-home .gg-pick [data-action="gg-crown"][data-id="miyamoto-musashi"]'); pg.wait_for_timeout(500)
    st = json.loads(raw(pg, KEY + ":jp:grand") or "{}")
    check(f"crowned: kept under the JP Chaldea's own key, with an Undo ({st})", st.get("s", {}).get("10001") == "miyamoto-musashi" and raw(pg, KEY + ":grand") is None
          and "Grand Saber now" in pg.locator("#toast").inner_text() and pg.locator("#gg-home .gg-slot.on").count() == 1)
    lv = lambda d: sorted((s["id"], s.get("level"), s.get("skills")) for s in d["servants"])
    check("the roster's servants weren't touched (the NA Chaldea not at all)", raw(pg, KEY) == na_raw and lv(json.loads(raw(pg, KEY + ":jp"))) == lv(jp))
    # an Extra slot: the Moon Cancer
    pg.click('#gg-home [data-action="gg-pick"][data-g="10008"]'); pg.wait_for_timeout(300)
    check("an Extra slot takes the Extra classes and, since 0.65.0, the Beasts", pg.locator('#gg-home .gg-pick [data-id="mysterious-executor-c-i-e-l"]').count() == 1
          and pg.locator("#gg-home .gg-pick li").count() == 3)  # C.I.E.L and Larva Tiamat (Alter Ego), and Space Ereshkigal (a Beast)
    pg.click('#gg-home .gg-pick [data-action="gg-crown"][data-id="mysterious-executor-c-i-e-l"]'); pg.wait_for_timeout(400)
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
    pg.evaluate("window.__fgiClassScore.set(10001, [1])"); pg.wait_for_timeout(200)
    check("not in Grand battles yet: no board in the calculators", pg.evaluate("window.__fgiGrand.mods('miyamoto-musashi')") is None)
    pg.check("#gg-home input[data-gg-battle]"); pg.wait_for_timeout(300)
    m = pg.evaluate("window.__fgiGrand.mods('miyamoto-musashi')"); bt2 = pg.evaluate("window.__fgiGrand.battle('miyamoto-musashi')")
    check(f"Grand battles: the Grand Saber's board (Quick +20%) and a 50% charge ({m}, {bt2})", m and m["card"]["Q"] == 20 and bt2["np"] == bt["np"] + 50 and bt2["cs"] and bt2["cs"]["card"]["Q"] >= 20)
    # the board itself, in Class Score's own drawing
    pg.click('#gg-home [data-action="gg-score"]'); pg.wait_for_timeout(500)
    pg.click('#classscore [data-action="sky-open"][data-b="10001"]'); pg.wait_for_timeout(700)
    head = pg.locator("#cs-sky .sky-id").inner_text()
    check(f"the Grand Saber's board in its sky, for Musashi, with the Grand Score's boards along the top ({head!r})", "Grand Saber" in head and "Miyamoto Musashi" in head and pg.locator("#cs-sky .csx-sq").count() == 16
          and pg.locator("#cs-sky .gg-bpick .csx-tab").count() == 9)
    pg.click('#cs-sky .csx-sq[data-sq="9"]') if pg.locator('#cs-sky .csx-sq[data-sq="9"]').count() else None
    fx = pg.locator("#cs-sky .csx-fx").inner_text()
    check(f"what it adds reads well (no +0% on the effects of their own) ({fx!r})", "Quick" in fx and "+0%" not in fx)
    pg.screenshot(path=f"{sp}/out/v63-grand.png", full_page=True)
    # Class Score again
    pg.keyboard.press("Escape"); pg.wait_for_timeout(300)
    pg.click('#classscore [data-action="gg-mode"][data-v="cs"]'); pg.wait_for_timeout(400)
    check("back to Class Score: its own nine boards", pg.locator('#classscore [data-action="sky-open"]').count() == 9 and "Grand" not in pg.locator("#classscore .cso-grid").inner_text())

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

    # ---------- JP's events, campaigns and banners (live updates in the JP Chaldea), from a stand-in Atlas Academy ----------
    import time
    NOW = int(time.time()); D = 86400
    IMG = "https://static.atlasacademy.io/JP/"
    svts = [{"id": 100100, "collectionNo": 2, "name": "Altria Pendragon", "type": "normal", "flag": "normal", "className": "saber", "rarity": 5, "atkMax": 11221, "hpMax": 15150, "face": IMG + "Faces/f_1001000.png"},
            {"id": 9990100, "collectionNo": 9001, "name": "Test JP Arrival", "type": "normal", "flag": "normal", "className": "caster", "rarity": 5, "atkMax": 11000, "hpMax": 15000, "face": IMG + "Faces/f_9990100.png"}]
    ev = lambda i, t, n, s0, e0, a0=None: {"id": i, "type": t, "name": n, "noticeAt": a0 if a0 is not None else s0, "startedAt": s0, "endedAt": e0, "finishedAt": e0, "materialOpenedAt": e0, "warIds": []}
    FILES = {"basic_servant_lang_en.json": svts, "basic_equip_lang_en.json": [], "nice_item_lang_en.json": [],
             "basic_event_lang_en.json": [ev(80900, "eventQuest", "Test JP Festival", NOW - 2 * D, NOW + 5 * D, NOW - 3 * D), ev(80901, "eventQuest", "Test JP Coming Event", NOW + 3 * D, NOW + 10 * D, NOW - 3600),
                                          ev(80902, "questCampaign", "AP Cost 1/2", NOW - D, NOW + 4 * D)],
             "nice_gacha_lang_en.json": [{"id": 501, "name": "Test JP Pickup Summon", "type": "payGacha", "openedAt": NOW - D, "closedAt": NOW + 6 * D, "gachaSubs": [], "featuredSvtIds": [9990100]}]}
    NICE = {"80900": {"id": 80900, "type": "eventQuest", "name": "Test JP Festival", "detail": "", "startedAt": NOW - 2 * D, "endedAt": NOW + 5 * D, "banner": IMG + "Banner/event_war_80900.png",
                      "warIds": [], "shop": [], "missions": [], "rewards": [], "pointGroups": [], "lotteries": [], "svts": []}}
    hits, wiki = [], []
    def atlas(r):
        u = r.request.url; hits.append(u); name = u.split("?")[0].rsplit("/", 1)[-1]
        cors = {"Access-Control-Allow-Origin": "*", "Content-Type": "application/json"}
        if "/export/JP/" in u:
            body = {"hash": "jp1", "timestamp": NOW - 3600} if name == "info.json" else FILES.get(name)
        elif "/nice/JP/event/" in u and "lang=en" in u: body = NICE.get(name)
        else: body = None
        if body is None: return r.fulfill(status=404, body="{}", headers=cors)
        r.fulfill(status=200, body=json.dumps(body), headers=cors)
    def pic(r):
        if "event_war_80901" in r.request.url: return r.fulfill(status=404, body="")
        r.fulfill(path=f"{sp}/ph_face.png", content_type="image/png")
    c2 = b.new_context(viewport={"width": 1360, "height": 900})
    c2.add_init_script(INIT)
    c2.route("https://**", lambda r: r.abort())
    c2.route("https://api.atlasacademy.io/**", atlas); c2.route("https://static.atlasacademy.io/**", pic)
    # (0.66.0: the wiki's Servant List is asked for English names of untranslated JP servants; that's not the NA wiki's events)
    c2.route("https://fategrandorder.fandom.com/**", lambda r: (None if "Servant+List+by+ID" in r.request.url or "Servant%20List%20by%20ID" in r.request.url else wiki.append(r.request.url), r.abort()))
    h = c2.new_page(); h.on("pageerror", lambda e: errs.append(str(e)))
    h.goto(SEEDED + "#home"); h.wait_for_timeout(400)
    h.evaluate(f"localStorage.setItem('{KEY}:region', 'jp'); localStorage['{KEY}:jp'] = {json.dumps(json.dumps(jp))}; localStorage['{KEY}:jp:live'] = JSON.stringify({{on: true}});")
    h.reload(); ready(h, 3500)
    board = h.locator("#home .hb-events").inner_text()
    check(f"Home's board: JP's events from JP's data ({board[:120]!r})", h.locator("#home .hb-events .hb-h small").first.text_content() == "JP" and "Test JP Festival" in board and "Test JP Coming Event" in board)
    arts = h.evaluate("[...document.querySelectorAll('#home .hb-ev')].map((c) => [c.querySelector('.hb-n').textContent, (c.querySelector('.hb-art img') || {}).src || '', !!c.querySelector('.hb-ph')])")
    check(f"a JP event's card tries the game's banner; a missing one shows the name ({arts})", any(a0[0] == "Test JP Festival" and a0[1].endswith("event_war_80900.png") for a0 in arts)
          and any(a0[0] == "Test JP Coming Event" and a0[2] for a0 in arts))
    camps = h.locator("#home .hb-camps").inner_text()
    check(f"and JP's summoning campaigns ({camps[:90]!r})", "Test JP Pickup Summon" in camps)
    lv = h.locator("#home .hm-b-live").inner_text()
    check(f"On JP now: campaigns and the newest servants, the new one marked ({lv[:100]!r})", "On JP now" in lv and "AP Cost 1/2" in lv and h.locator("#home .hm-b-live .lv-new").count() >= 1)
    check("the calendar works for JP's too", h.locator("#home .hb-events .cal-btn").count() == 1)
    got = [u for u in hits if "/export/" in u]
    check(f"from JP's English lists, never NA's ({sorted(set(u.rsplit('/', 1)[-1] for u in got))})", got and all("/export/JP/" in u for u in got)
          and all(u.endswith("_lang_en.json") or u.endswith("info.json") for u in got))
    # its Event page
    h.click('#home .hb-ev [data-ev="80900"]'); h.wait_for_timeout(1500)
    check(f"the Event page: JP's, from nice/JP with lang=en ({h.locator('#event .ev-kick').text_content() if h.locator('#event .ev-kick').count() else ''})",
          h.locator("#event .ev-kick").text_content() == "JP event" and h.locator('#event a[href="https://apps.atlasacademy.io/db/JP/event/80900"]').count() == 1
          and any("/nice/JP/event/80900?lang=en" in u for u in hits))
    check(f"no NA wiki for JP's events ({len(wiki)})", not wiki)
    keys = h.evaluate("""new Promise((res) => { const r = indexedDB.open("fate-grand-index-cache", 1); r.onsuccess = () => { const t = r.result.transaction("kv", "readonly").objectStore("kv").getAllKeys(); t.onsuccess = () => res(t.result.map(String)); }; r.onerror = () => res([]); })""")
    check(f"JP's cache keys of its own ({sorted(keys)[:6]})", "jp:names" in keys and "jp:ev:80900" in keys and "names" not in keys and "ev:80900" not in keys)
    check("the NA Chaldea's live updates weren't touched", raw(h, KEY + ":live") is None and "jp1" in (raw(h, KEY + ":jp:live") or ""))
    h.evaluate("location.hash = '#home'"); h.wait_for_timeout(600)
    h.screenshot(path=f"{sp}/out/v63-jp-home.png")
    h.close()
    check(f"no page errors ({errs[:2]})", not errs)
    b.close()

print("ALL PASSED" if not fails and not errs else f"FAILED {len(fails)}: {fails} errors {errs}")
sys.exit(1 if fails or errs else 0)
