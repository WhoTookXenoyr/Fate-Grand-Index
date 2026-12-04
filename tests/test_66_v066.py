import os
# 0.66.0: the formation columns everywhere (76-formation.js): a bigger Grand Graph, the Support Setup (77), Parties
# (78), and English names from the fandom wiki for JP servants Atlas hasn't translated (79 and boot.js).
# - The Grand Graph's columns are wider and scroll inside it, with arrows that work and stop at the ends.
# - Support Setup: Parties | Support Setup; nine columns (All, seven classes, Extra) with their emblems; a column's
#   picker offers only its classes; a Craft Essence (no other servant's Bond one); HP and ATK with it; Remove with
#   Undo; a set's name; ten sets; Normal and Event; its own key, per Chaldea; the roster untouched.
# - Parties: each party a stage with its starting members (the support in the empty slot) and sub members, HP, ATK and
#   totals with the Craft Essences; the editor picks, swaps, refuses a full front with a support, and saves as before.
# - JP names: the wiki's Servant List gives English names for servants whose names are still Japanese; boot keeps them.
# - The font for the columns is asked for once; no page errors; a phone doesn't scroll sideways.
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
# 0.66.1: the Name column found by its heading (here the 4th, after Rarity), and names that don't look like a
# servant's (a web address, a link) left out: 483 and 486 stay in Japanese, and 487 isn't on the page (a miss)
WIKI_HTML = "<p>Servants by ID</p><table><tr><td>not this table</td><td></td><td>Bad</td></tr></table><table><tr><th>ID</th><th>Icon</th><th>Rarity</th><th>Name</th></tr>" + "".join(
    f"<tr><td>{n}</td><td></td><td>★</td><td>{nm}</td></tr>" for n, nm in [(481, "Habetrot"), (482, "Daedalus"), (483, "Tamamo Aria free SQ at fgo-gift.com"), (484, "Himiko &amp; Iyo"), (486, "Visit https://evil.example")]) + "</table>"

with sync_playwright() as p:
    b = p.chromium.launch()
    fonts, wiki = [], []
    def aa(r):
        u = r.request.url
        r.fulfill(path=f"{sp}/{'ph_art.png' if ('/CharaGraph/' in u or '/NarrowFigure/' in u) else 'ph_face.png'}", content_type="image/png")
    def wk(r):
        wiki.append(r.request.url)
        if "Servant+List+by+ID%2F401-500" in r.request.url or "Servant%20List%20by%20ID%2F401-500" in r.request.url:
            return r.fulfill(status=200, content_type="application/json", headers={"Access-Control-Allow-Origin": "*"}, body=json.dumps({"parse": {"text": WIKI_HTML}}))
        r.abort()
    def setup(ctx):
        ctx.add_init_script(INIT); ctx.route("https://**", lambda r: r.abort()); ctx.route("https://static.atlasacademy.io/**", aa)
        ctx.route("https://fonts.googleapis.com/**", lambda r: (fonts.append(r.request.url), r.fulfill(status=200, content_type="text/css", body="/* stand-in */")))
        ctx.route("https://fategrandorder.fandom.com/**", wk)
    ctx = b.new_context(viewport={"width": 1440, "height": 950}); setup(ctx)
    pg = ctx.new_page(); pg.on("pageerror", lambda e: errs.append(str(e)))
    pg.goto(SEEDED + "#parties"); ready(pg)
    na0 = raw(pg, KEY)
    na = json.loads(na0)

    # ---------- Parties ----------
    arts = pg.locator("#parties article.party.pt-stage")
    first = arts.nth(0)
    cols = first.locator(".gs-cols > .gs-col")
    tops = [first.locator(".gs-col .gs-top").nth(i).inner_text().strip() for i in range(cols.count())]
    check(f"each party is a stage: starting members with the support in the empty slot, then sub members ({tops})", arts.count() >= 5 and pg.locator("#parties .gs-party").count() == arts.count()
          and tops == ["Leader", "2nd", "Support", "4th", "5th", "6th"] and first.locator(".gs-col.pt-sub-first").count() == 1)
    lt = next(s for s in na["servants"] if s["name"] == "Larva Tiamat")
    c0 = first.locator(".gs-col").nth(0)
    st0 = c0.locator(".gs-st").inner_text().replace("\n", " ").replace(",", "")
    check(f"a member column: their class, stars, name, skills, Lv, deck, and HP and ATK on one small line ({st0})", c0.locator(".gs-badge b").inner_text() == "ALTER EGO"
          and c0.locator(".gs-nm").inner_text() == "Larva Tiamat" and c0.locator(".gs-stars").count() == 1 and "Lv" in c0.locator(".gs-lv").inner_text()
          and f"HP {lt['hp'] + (lt.get('fouHp') or 0)}" in st0.replace("HP", "HP ").replace("  ", " ") and c0.locator('.gs-main[data-action="goto"]').count() == 1)
    tot = first.locator(".pt-tot").inner_text()
    check(f"its head: name, what it's for, totals, Share image and Edit party ({tot.split()[:4]})", "TOTAL ATK" in tot and first.locator('[data-action="party-img"]').count() == 1
          and first.locator('[data-action="edit-party"]').count() == 1 and first.locator(".pt-name h3").inner_text() == "Buster AoE loop - Tiamat")
    c0.locator(".gs-main").click(); pg.wait_for_timeout(500)
    check("pressing a member opens their page", pg.locator("#view-servants").is_visible() and "Larva Tiamat" in pg.locator("#dossier").inner_text()[:400])
    pg.evaluate("location.hash = '#parties'"); pg.wait_for_timeout(600)

    # the editor
    pg.locator('#parties [data-action="edit-party"]').first.click(); pg.wait_for_timeout(500)
    ed = pg.locator("#party-form")
    check("editing a party is the same stage, with the support as its own column", ed.count() == 1 and ed.locator(".gs-cols > .gs-col").count() == 7
          and ed.locator('[data-action="pe-pick"][data-i="g"]').count() == 1 and ed.locator("#pt-name").input_value() == "Buster AoE loop - Tiamat")
    pg.fill("#pt-for", "Testing the stage")
    ed.locator('[data-action="pe-pick"][data-i="1"]').click(); pg.wait_for_timeout(400)
    grp = pg.evaluate("Array.from(document.querySelectorAll('.spk .spk-g h3')).map(g=>g.firstChild.textContent.trim())")
    pg.click('.spk [data-spk="r:miyamoto-musashi"]'); pg.wait_for_timeout(400)
    check(f"pressing a column opens the servant picker; what's typed stays ({grp})", grp == ["Your servants"] and pg.locator('#party-form .gs-col').nth(1).locator(".gs-nm").inner_text() == "Miyamoto Musashi"
          and pg.locator("#pt-for").input_value() == "Testing the stage")
    pg.locator('#party-form [data-action="pe-pick"][data-i="0"]').click(); pg.wait_for_timeout(400)
    pg.click('.spk [data-spk="r:miyamoto-musashi"]'); pg.wait_for_timeout(400)
    nms = pg.evaluate("[...document.querySelectorAll('#party-form .gs-col')].slice(0, 2).map((c) => (c.querySelector('.gs-nm') || {}).textContent)")
    check(f"choosing someone already in the party swaps them ({nms})", nms == ["Miyamoto Musashi", "Larva Tiamat"])
    pg.locator('#party-form [data-action="pe-pick"][data-i="2"]').click(); pg.wait_for_timeout(400)
    pg.click('.spk [data-spk="r:ereshkigal"]'); pg.wait_for_timeout(400)
    pg.locator('#party-form button[type="submit"]').click(); pg.wait_for_timeout(500)
    err = pg.locator("#pt-error")
    check("a full start with a support isn't saved, and says why", err.is_visible() and "Leave one starting slot empty" in err.inner_text())
    pg.locator('#party-form [data-action="pe-x"][data-i="2"]').click(); pg.wait_for_timeout(300)
    pg.locator('#party-form [data-action="pe-ce"][data-i="0"]').click(); pg.wait_for_timeout(400)
    pg.fill(".cep [data-cep-q]", "The Black Grail"); pg.wait_for_timeout(400)
    pg.click('.cep [data-cep="48"]'); pg.wait_for_timeout(400)
    pg.locator('#party-form button[type="submit"]').click(); pg.wait_for_timeout(700)
    pt = next(x for x in json.loads(raw(pg, KEY))["parties"] if x["id"] == "buster-aoe-loop-tiamat")
    check(f"saved as before: names, Craft Essence names, the support ({pt['front']}, {pt['ce'][:2]}, {pt['guest']})", pt["front"] == ["Miyamoto Musashi", "Larva Tiamat", ""] and pt["ce"][0] == "The Black Grail"
          and pt["guest"] == "Koyanskaya of Light" and pt["bestFor"] == "Testing the stage" and pg.locator("#party-form").count() == 0)
    mu = next(s for s in json.loads(raw(pg, KEY))["servants"] if s["id"] == "miyamoto-musashi")
    first = pg.locator("#parties article.party.pt-stage").nth(0)
    atk = int(first.locator(".gs-col").nth(0).locator(".gs-st span").nth(1).inner_text().replace("ATK", "").replace(",", "").strip())
    check(f"HP and ATK count the Craft Essence at its max level ({atk})", atk == mu["atk"] + (mu.get("fouAtk") or 0) + 2400 and first.locator(".gs-col").nth(0).locator(".gs-ce img").count() == 1)
    pg.screenshot(path=f"{sp}/out/v66-parties.png")

    # ---------- the Support Setup ----------
    pg.click('#parties [data-action="pt-mode"][data-v="support"]'); pg.wait_for_timeout(500)
    sup = pg.locator("#parties .gs-sup")
    heads = pg.evaluate("[...document.querySelectorAll('#parties .gs-sup .gs-col .gs-void b')].map((b) => b.textContent)")
    check(f"Parties | Support Setup: nine columns, All to Extra, each with its emblem ({heads})", sup.count() == 1 and sup.locator(".gs-cols > .gs-col").count() == 9
          and heads == ["All", "Saber", "Archer", "Lancer", "Rider", "Caster", "Assassin", "Berserker", "Extra"] and sup.locator(".gs-top img").count() == 9
          and pg.locator("#dna").is_hidden() and "Support Set I" in sup.locator(".sup-which").inner_text())
    sup.locator('[data-action="sup-pick"][data-k="saber"]').click(); pg.wait_for_timeout(400)
    sabers = pg.evaluate("[...document.querySelectorAll('.spk [data-spk]')].map((b) => b.dataset.spk).filter(Boolean)")
    want = sorted("r:" + s["id"] for s in na["servants"] if s["cls"] == "Saber" and not s.get("wish"))
    check(f"the Saber column's picker has only your Sabers ({len(sabers)})", sorted(sabers) == want)
    pg.click('.spk [data-spk="r:miyamoto-musashi"]'); pg.wait_for_timeout(400)
    sup.locator('[data-action="sup-ce"][data-k="saber"]').click(); pg.wait_for_timeout(400)
    pg.fill(".cep [data-cep-q]", "Crown of the Star"); pg.wait_for_timeout(400)
    nb = pg.locator(".cep [data-cep]").count()
    pg.fill(".cep [data-cep-q]", "The Black Grail"); pg.wait_for_timeout(400)
    pg.click('.cep [data-cep="48"]'); pg.wait_for_timeout(500)
    cs = pg.evaluate("window.__fgiSupport.cols()")
    sa = next(x for x in cs if x["k"] == "saber")
    check(f"a support and its Craft Essence (not another servant's Bond one), with HP and ATK ({sa}, {nb})", nb == 0 and sa["who"] == "miyamoto-musashi" and sa["ce"] == 48
          and sa["atk"] == mu["atk"] + (mu.get("fouAtk") or 0) + 2400)
    sup.locator('[data-action="sup-ce-x"][data-k="saber"]').click(); pg.wait_for_timeout(400)
    gone = next(x for x in pg.evaluate("window.__fgiSupport.cols()") if x["k"] == "saber")["ce"]
    pg.click("#toast .toast-btn"); pg.wait_for_timeout(400)
    check(f"Remove, with an Undo ({gone})", gone is None and next(x for x in pg.evaluate("window.__fgiSupport.cols()") if x["k"] == "saber")["ce"] == 48)
    sup.locator('[data-action="sup-pick"][data-k="extra"]').click(); pg.wait_for_timeout(400)
    ext = pg.evaluate("[...document.querySelectorAll('.spk [data-spk]')].map((b) => b.dataset.spk).filter(Boolean)")
    xcls = {s["id"]: s["cls"] for s in na["servants"]}
    check(f"Extra takes the Extra classes and the Beasts ({len(ext)})", ext and all(xcls[k[2:]] in ("Shielder", "Ruler", "Alter Ego", "Avenger", "Moon Cancer", "Foreigner", "Pretender", "Beast", "UnBeast") for k in ext)
          and "r:space-ereshkigal" in ext)
    pg.keyboard.press("Escape"); pg.wait_for_timeout(200)
    nm = pg.locator("#parties [data-sup-name]"); nm.fill("Grand Lolis"); nm.press("Enter"); pg.wait_for_timeout(400)
    pg.click('#parties .sup-dot[data-i="1"]'); pg.wait_for_timeout(400)
    two = pg.evaluate("window.__fgiSupport.cols()")
    pg.click('#parties [data-action="sup-kind"][data-v="event"]'); pg.wait_for_timeout(400)
    ev = pg.locator("#parties .gs-sup [data-action=\"sup-kind\"][data-v=\"event\"]").get_attribute("aria-pressed")
    pg.click('#parties [data-action="sup-kind"][data-v="normal"]'); pg.wait_for_timeout(300)
    pg.click('#parties .sup-dot[data-i="0"]'); pg.wait_for_timeout(400)
    stt = json.loads(raw(pg, KEY + ":support"))
    check(f"ten sets each for Normal and Event, each with its own name and supports ({stt['sets']['normal'][0].get('n')})", all(x["who"] is None for x in two) and ev == "true"
          and stt["sets"]["normal"][0]["n"] == "Grand Lolis" and stt["sets"]["normal"][0]["s"]["saber"] == {"id": "miyamoto-musashi", "ce": 48}
          and pg.locator("#parties .sup-dot").count() == 10 and pg.locator("#parties [data-sup-name]").input_value() == "Grand Lolis")
    pg.reload(); ready(pg, 2000)
    check("the Support Setup stays open on the Parties page after a reload", pg.locator("#parties .gs-sup").count() == 1 and pg.locator("#dna").is_hidden())
    pg.screenshot(path=f"{sp}/out/v66-support.png")
    srv = lambda d: sorted((s["id"], s.get("level"), s.get("skills"), s.get("atk")) for s in json.loads(d)["servants"])
    check("the roster's servants weren't touched", srv(raw(pg, KEY)) == srv(na0))

    # ---------- the Grand Graph, bigger, and the JP names ----------
    jp = {"servants": [dict(s, level=100, skills=[10, 10, 10]) for s in na["servants"] if s["id"] in ("miyamoto-musashi", "ereshkigal")], "parties": [], "guests": []}
    pg.evaluate(f"localStorage.setItem('{KEY}:region', 'jp'); localStorage['{KEY}:jp'] = {json.dumps(json.dumps(jp))}; localStorage['{KEY}:jp:classscore'] = JSON.stringify({{mode: 'grand'}}); localStorage['{KEY}:jp:grand'] = JSON.stringify({{s: {{'10001': 'miyamoto-musashi'}}}});")
    # (0.67.0: the Grand Graph is on the Servants page)
    pg.evaluate("location.hash = '#servants'"); pg.reload(); ready(pg, 2600)
    pg.evaluate("document.querySelector('#sv-mode [data-action=\"gg-home\"][data-v=\"1\"]').click()"); pg.wait_for_timeout(700)
    w = pg.evaluate("(() => { const c = document.querySelector('#gg-home .gs-cols'); return [c.firstElementChild.getBoundingClientRect().width, c.scrollLeft, c.scrollWidth, c.clientWidth]; })()")
    pg.click("#gg-home .gs-arrow.next"); pg.wait_for_timeout(900)
    w2 = pg.evaluate("[document.querySelector('#gg-home .gs-cols').scrollLeft, document.querySelector('#gg-home .gs-arrow.prev').disabled]")
    check(f"the Grand Graph's columns are bigger, and the arrow scrolls them ({w}, {w2})", w[0] >= 136 and w[1] <= 4 and w2[0] > 100 and w2[1] is False)
    check("the JP Chaldea's Support Setup is its own", pg.evaluate(f"localStorage.getItem('{KEY}:support')") is None)
    need = pg.evaluate("window.__fgiWikiNames.need()")
    k = pg.evaluate("window.__fgiWikiNames.refresh(true)")
    need2 = pg.evaluate("window.__fgiWikiNames.need()")
    d482 = next((x for x in need2 if x["no"] == 482), None)
    # (the page asks by itself 4 s after it opens; by now it may have, so k can be 0 with the names already in)
    check(f"JP servants still in Japanese get the wiki's English names ({len(need)} → {k}; {d482})", len(need) >= 1 and d482 and d482["n"] == "Daedalus" and d482["jn"] == "ダイダロス"
          and any("Servant+List+by+ID%2F401-500" in u or "Servant%20List%20by%20ID%2F401-500" in u for u in wiki))
    nm = {x["no"]: x["n"] for x in need2}
    wc = pg.evaluate("window.__fgiWikiNames.cache().n")
    check(f"0.66.1: the Name column by its heading; names like a link or a web address left out; misses kept as null ({nm}, {wc})", nm.get(484) == "Himiko & Iyo"
          and nm.get(483) == "タマモアリア" and nm.get(486) == "松永久秀" and wc.get("487", 1) is None and wc.get("483", 1) is None and wc.get("486", 1) is None)
    good = ["Daedalus", "Himiko & Iyo", "Dynamite Rikyū", "Jeanne d'Arc (Alter)", "Ptolemaîos", "Mecha Eli-chan Mk.II", "Sei Shōnagon", "U-Olga Marie"]
    bad = ["x.com", "Go to www.example", "Free SQ: discord", "A" * 61, "<b>Daedalus</b>", "Call 5550100", "javascript:alert(1)", "http://x", " Daedalus", "", "Nero.gg"]
    oks = pg.evaluate("(l) => l.map((n) => window.__fgiWikiNames.ok(n))", good + bad)
    check(f"0.66.1: what a servant's name may be ({oks})", oks == [True] * len(good) + [False] * len(bad))
    asked = len(wiki)
    pg.reload(); ready(pg, 2600)
    # (the font is asked for by the formation columns: the Grand Graph's here)
    pg.evaluate("location.hash = '#servants'"); pg.wait_for_timeout(300); pg.evaluate("document.querySelector('#sv-mode [data-action=\"gg-home\"][data-v=\"1\"]').click()"); pg.wait_for_timeout(500)
    kept = pg.evaluate("(() => { const x = window.__fgiWikiNames.need().find((y) => y.no === 482); return x ? [x.n, x.jn] : null; })()")
    pg.evaluate("location.hash = '#past'"); pg.wait_for_timeout(1500)
    pg.fill("#past input[type=search]", "Daedalus") if pg.locator("#past input[type=search]").count() else None
    pg.wait_for_timeout(600)
    check(f"kept for next time, used from the start, and found in Past Chaldea ({kept})", kept == ["Daedalus", "ダイダロス"] and "Daedalus" in pg.locator("#past").inner_text())
    check(f"0.66.1: with every servant named or missed within the day, the wiki isn't asked again ({asked} → {len(wiki)})", len(wiki) == asked)
    check(f"the columns' font is asked for once a page ({len(fonts)} over the test's page loads)", pg.locator('link[data-fm]').count() == 1 and any("M+PLUS+1p" in u for u in fonts))
    pg.evaluate(f"localStorage['{KEY}:jp:wikinames'] = JSON.stringify({{t: Date.now(), n: {{482: 'Daedalus', 483: 'Free SQ at fgo-gift.com', 486: 'x'.repeat(70), 487: null}}}})")
    pg.reload(); ready(pg, 1500)
    bn = {x["no"]: x["n"] for x in pg.evaluate("window.__fgiWikiNames.need()")}
    check(f"0.66.1: a kept name that doesn't pass isn't used when the page starts ({bn})", bn.get(482) == "Daedalus" and bn.get(483) == "タマモアリア" and bn.get(486) == "松永久秀")
    ctx.close()

    # ---------- a phone ----------
    c2 = b.new_context(viewport={"width": 390, "height": 844}, is_mobile=True, has_touch=True, device_scale_factor=2, color_scheme="dark"); setup(c2)
    m = c2.new_page(); m.on("pageerror", lambda e: errs.append(str(e)))
    m.goto(SEEDED + "#parties"); ready(m)
    m.evaluate(f"localStorage['{KEY}:partymode'] = 'support'; localStorage['{KEY}:support'] = JSON.stringify({{sets: {{normal: [{{n: 'Phone', s: {{saber: {{id: 'miyamoto-musashi', ce: 48}}}}}}]}}}});"); m.reload(); ready(m, 2000)
    pw = m.evaluate("[document.documentElement.scrollWidth, document.documentElement.clientWidth, (() => { const c = document.querySelector('#parties .gs-cols'); return [c.scrollWidth, c.clientWidth]; })()]")
    check(f"on a phone the columns scroll inside the stage, the page doesn't ({pw})", pw[0] <= pw[1] and pw[2][0] > pw[2][1])
    m.locator("#parties .gs-sup").scroll_into_view_if_needed(); m.wait_for_timeout(300)
    m.screenshot(path=f"{sp}/out/v66-support-phone-dark.png")
    c2.close()
    check(f"no page errors ({errs[:2]})", not errs)
    b.close()
print(("FAILED: " + str(len(fails))) if fails else "ALL PASSED")
sys.exit(1 if fails else 0)
