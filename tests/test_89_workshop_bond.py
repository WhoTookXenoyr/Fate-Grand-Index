import os
# 0.91.0-beta: the servant page's fields in the Workshop: a Bond Craft Essence and bond levels of your own, hits, parameters and the rest.
import json, sys
from playwright.sync_api import sync_playwright
sp = sys.argv[1]; URL = os.environ.get("FGI_URL") or "file://" + sp; SHOT = os.environ.get("FGI_SHOTS")
errs, fails = [], []
def check(label, ok):
    print(("PASS " if ok else "FAIL ") + label)
    if not ok: fails.append(label)
def tap(pg, q, ms=250): pg.click(q); pg.wait_for_timeout(ms)
def typ(pg, q, v): pg.fill(q, str(v)); pg.wait_for_timeout(60)
def step(pg, i): tap(pg, f".ws-rail [data-i='{i}']")
SV = """(n) => { const d = JSON.parse(localStorage.getItem('spirit-origin-list:v1')); return d.servants.find((s) => s.name === n) || null; }"""
PAGE = """() => { const d = document.getElementById('dossier'), T = (q) => (d.querySelector(q) || {textContent: ''}).textContent.replace(/\\s+/g, ' ').trim();
  return {name: T('h2'), facts: Object.fromEntries([...d.querySelectorAll('.sp-f')].map((x) => [x.querySelector('dt').textContent, x.querySelector('dd').textContent.trim()])), hits: [...d.querySelectorAll('.sp-hits li')].map((x) => x.querySelector('b').textContent).join(''),
    stats: [...d.querySelectorAll('.sp-params dd')].map((x) => x.textContent), levels: [...d.querySelectorAll('.sp-bond > li')].map((x) => x.textContent.replace(/\\s+/g, ' ').trim()), ce: T('.pg-ce'), pic: (d.querySelector('.pg-cep') || {}).naturalWidth || 0,
    calc: T('.sp-bondsec .bc'), wide: d.scrollWidth - d.clientWidth, na: d.querySelectorAll('.mt-asc, .mt-skill, .sp-avail').length, btn: T('[data-action="ws-bond"]')}; }"""
def page(b, w=1280, h=860, look="beta"):
    ctx = b.new_context(viewport={"width": w, "height": h}, has_touch=w < 900, reduced_motion="reduce", device_scale_factor=2 if SHOT else 1); pg = ctx.new_page(); pg.set_default_timeout(8000)
    pg.add_init_script("""const P='spirit-origin-list:v1:';for (const [k, v] of Object.entries({intro:'1',news:'9.9.9',theme:'dark',summon:JSON.stringify({anim:false}),ui:JSON.stringify({look:'%s'})})) if (!localStorage.getItem(P + k)) localStorage.setItem(P + k, v);""" % look)
    pg.on("pageerror", lambda e: errs.append(str(e)))
    pg.route("https://fonts.**", lambda r: r.abort()); pg.route("https://api.atlasacademy.io/**", lambda r: r.fulfill(status=404, body="{}"))
    pg.route("https://static.atlasacademy.io/**", lambda r: r.fulfill(path=f"{sp}/ph_face.png", content_type="image/png"))
    pg.goto(f"{URL}/_seeded.html#servants"); pg.wait_for_timeout(1300)
    return pg
def new(pg): pg.evaluate("location.hash = '#servants'"); pg.wait_for_timeout(300); tap(pg, '#view-servants .toolbar [data-action="ws-new"]', 400)
def show(pg, n):
    pg.evaluate("location.hash = '#servants'"); pg.wait_for_timeout(500)
    pg.evaluate("(n) => [...document.querySelectorAll('#list .row[data-id]')].find((x) => x.textContent.includes(n)).click()", n); pg.wait_for_selector("#dossier .sp-bondsec"); pg.wait_for_timeout(800); return pg.evaluate(PAGE)
with sync_playwright() as p:
    b = p.chromium.launch(); pg = page(b)
    # nothing filled in: the usual numbers, and nothing extra saved
    new(pg); tap(pg, '[data-ws="blank"]'); tap(pg, '[data-ws="blank-cls"][data-v="Pretender"]'); tap(pg, '[data-ws="blank-go"][data-r="5"]', 400); typ(pg, "#ws-name", "Plain Jane")
    step(pg, 8); check("the last step says a Bond CE is optional", "No Bond Craft Essence, which is fine" in pg.locator(".ws-checks").inner_text()); tap(pg, '[data-ws="save"]', 1200)
    r = show(pg, "Plain Jane"); f = r["facts"]
    check(f"with nothing filled in their page has the usual numbers ({r['name']}, {f.get('Cost')}, {f.get('Star Absorption')}, hits {r['hits']}, {len(r['levels'])} levels)", f.get("Cost") == "16" and f.get("Star Absorption") and "Lv 120 Grail ATK" in f and len(r["hits"]) == 5 and len(r["levels"]) == 15)
    check(f"what isn't known stays off ({r['na']}, {r['stats']}, {r['ce']!r}, {r['btn']!r})", r["na"] == 0 and not r["stats"] and not r["ce"] and "Voice actor" not in f and r["btn"] == "Make their Bond CE")
    check("and the kit isn't bigger for it", "pg" not in pg.evaluate(SV, "Plain Jane")["kit"])
    # everything filled in
    tap(pg, '#dossier [data-action="ws-bond"]', 600); check("the button on their page opens the Bond step", pg.locator("#ws .ws-s-bond").count() == 1 and pg.locator("#ws-title").inner_text() == "Plain Jane")
    typ(pg, '[data-wk="pg.bd.ce.n"]', "One Sunflower Left"); typ(pg, '[data-wk="pg.bd.ce.e"]', "Increase party's Arts Card effectiveness by 15% while on the field\nCharge own NP gauge by 10% each turn"); typ(pg, '[data-wk="pg.bd.ce.l"]', "The water took the town.\nIt left the counter, <b>somehow</b>."); typ(pg, '[data-wk="pg.bd.ce.atk"]', 150)
    check("the effect shows with its icons while typing", pg.locator('[data-live="cepv"] img').count() + pg.locator('[data-live="cepv"] i').count() >= 1)
    pg.set_input_files('[data-ws-file="bart"]', f"{sp}/ph_face.png"); pg.wait_for_timeout(900); check("its picture shows", pg.locator(".pg-drop.has img").count() == 1 and pg.input_value('[data-wk="pg.bd.ce.n"]') == "One Sunflower Left")
    tap(pg, '[data-ws="set"][data-p="pg.bd.top"][data-v="12"]'); check("a lower top has fewer levels", pg.locator(".pg-lv").count() == 12)
    tap(pg, '[data-ws="bd-fast"][data-v="2"]'); v = pg.input_value('[data-wk="pg.bd.pts.0"]'); typ(pg, '[data-wk="pg.bd.pts.0"]', 1234); tot = pg.locator('[data-live="bdtot"]').first.inner_text()
    check(f"a slower bond fills in the points, and the total follows what you type ({v}, {tot})", int(v) > 1000 and tot == "1,234")
    typ(pg, '[data-wk="pg.bd.sq.0"]', 7); typ(pg, '[data-wk="pg.bd.coins.0"]', 0); typ(pg, '[data-wk="pg.bd.t.4"]', "Tells you her name")
    if SHOT: pg.screenshot(path=SHOT + "/ws-bond.png")
    step(pg, 1); typ(pg, '[data-wk="pg.ja"]', "ただのジェーン"); typ(pg, '[data-wk="pg.cv"]', "Rie Tanaka"); typ(pg, '[data-wk="pg.il"]', "Me"); typ(pg, '[data-wk="pg.cost"]', 3)
    step(pg, 2); [pg.select_option(f'[data-wk="pg.pr.{i}"]', x) for i, x in enumerate(["EX", "A+", "B", "C", "D", "E"])]; typ(pg, '[data-wk="pg.b.sa"]', 205); typ(pg, '[data-wk="pg.b.na"]', 0.87)
    if SHOT: pg.locator(".pg-prs").scroll_into_view_if_needed(); pg.screenshot(path=SHOT + "/ws-stats.png")
    step(pg, 3); [typ(pg, f'[data-wk="pg.hc.{i}"]', x) for i, x in enumerate([5, 4, 3, 6])]; typ(pg, '[data-wk="pg.hc.3"]', 99)
    tap(pg, '[data-ws="close"]'); pg.wait_for_timeout(500); pg.evaluate("document.querySelector('#dossier [data-action=\"ws-bond\"]').click()"); pg.wait_for_timeout(600)
    check("the draft keeps it all, picture too", pg.input_value('[data-wk="pg.bd.t.4"]') == "Tells you her name" and pg.locator(".pg-drop.has img").count() == 1)
    step(pg, 8); check("the last step names it", "One Sunflower Left; bond goes up to 12" in pg.locator(".ws-checks").inner_text())
    pg.evaluate("void (navigator.clipboard.writeText = () => Promise.reject())"); tap(pg, '[data-ws="share"]', 500); code = pg.locator(".ws-codeout").input_value(); tap(pg, '[data-ws="save"]', 2200)
    r = pg.evaluate(PAGE); f = r["facts"]
    check(f"Servant info has it ({f})", f.get("Japanese name") == "ただのジェーン" and f.get("Voice actor") == "Rie Tanaka" and f.get("Illustrator") == "Me" and f.get("Cost") == "3" and f.get("Star Absorption") == "205" and f.get("NP Charge ATK") == "0.87%")
    check(f"hits (at most 20 of them) and parameters ({r['hits']}, {r['stats']})", r["hits"].startswith("543" + "20") and r["stats"] == ["EX", "A+", "B", "C", "D", "E"])
    L = r["levels"]; check(f"their own bond levels ({len(L)}: {L[0]!r}, {L[4]!r})", len(L) == 12 and "1,234" in L[0] and "7" in L[0] and "coins" not in L[0] and "Tells you her name" in L[4] and "CE" in L[9])
    check(f"their Bond Craft Essence, as typed ({r['ce']!r}, picture {r['pic']})", "One Sunflower Left" in r["ce"] and "ATK +150" in r["ce"] and "<b>somehow</b>" in r["ce"] and "15%" in r["ce"] and r["pic"] > 0 and r["btn"] == "Edit")
    check(f"nothing wider than the page ({r['wide']})", r["wide"] <= 0)
    if SHOT: pg.locator(".sp-bondsec").screenshot(path=SHOT + "/pg-bond.png"); pg.locator(".sp-info").screenshot(path=SHOT + "/pg-info.png")
    s = pg.evaluate(SV, "Plain Jane"); check(f"the picture is one of theirs ({s['art']})", bool(s["art"].get("bce")) and s["kit"]["pg"]["bd"]["top"] == 12)
    check(f"their stages don't show it ({pg.locator('#dossier .stage-btn').count()})", s["art"]["bce"] not in str(pg.evaluate("[...document.querySelectorAll('#dossier .stage-btn')].map((x) => x.outerHTML)")))
    up = '#dossier [data-action="bump"][data-f="bond"][data-d="1"]'; [pg.evaluate("(q) => document.querySelector(q).click()", up) for _ in range(14)]; pg.wait_for_timeout(900)
    n = pg.evaluate("[document.querySelectorAll('.sp-bond > li.got').length, document.querySelector('.bond-gems').title, document.querySelector('.sp-bondsec .bc').textContent]")
    check(f"their bond stops at their own top ({n})", n[0] == 12 and n[1] == "Bond 12 of 12" and "nothing left" in n[2] and pg.evaluate(SV, "Plain Jane")["bond"] == 12)
    # taking the picture off, then Undo
    tap(pg, '#dossier [data-action="ws-bond"]', 600); tap(pg, '[data-ws="bart-del"]'); step(pg, 8); tap(pg, '[data-ws="save"]', 1500); check("the picture can go", "bce" not in pg.evaluate(SV, "Plain Jane")["art"] and pg.evaluate(PAGE)["pic"] == 0)
    tap(pg, "#toast .toast-btn", 1200); check("and Undo brings it back", pg.evaluate(SV, "Plain Jane")["art"].get("bce") == s["art"]["bce"] and pg.evaluate(PAGE)["pic"] > 0)
    pg.reload(); pg.wait_for_timeout(1300); r = show(pg, "Plain Jane"); check("it's all there after a reload", r["pic"] > 0 and "One Sunflower Left" in r["ce"] and len(r["levels"]) == 12)
    # a share code has everything but the picture
    new(pg); tap(pg, '[data-ws="code"]'); typ(pg, "#ws-code", code); tap(pg, '[data-ws="code-go"]', 600); typ_name = "Second Jane"; step(pg, 1); typ(pg, "#ws-name", typ_name); step(pg, 8); tap(pg, '[data-ws="save"]', 1200)
    r = show(pg, typ_name); check(f"a share code brings them along ({len(r['levels'])}, {r['ce'][:40]!r})", len(r["levels"]) == 12 and "One Sunflower Left" in r["ce"] and r["pic"] == 0 and r["facts"]["Cost"] == "3")
    # from a real servant: their numbers
    new(pg); tap(pg, '[data-ws="na"]'); typ(pg, "#ws-naq", "Lady Avalon"); pg.wait_for_timeout(300); tap(pg, '[data-ws="from-na"]', 600)
    check("from a real servant: their voice, cost and hits", pg.input_value('[data-wk="pg.cv"]') == "Ayako Kawasumi"); step(pg, 3); check("…the hits", [pg.input_value(f'[data-wk="pg.hc.{i}"]') for i in range(4)] == list("4345"))
    step(pg, 7); check("…but not their Bond Craft Essence", pg.input_value('[data-wk="pg.bd.ce.n"]') == ""); pg.context.close()
    # a phone
    q = page(b, 390, 844); new(q); tap(q, '[data-ws="dice"]', 500); q.evaluate("document.querySelector(\".ws-rail [data-i='7']\").click()"); q.wait_for_timeout(400)
    for i in (1, 2, 3, 7):
        q.evaluate(f"document.querySelector(\".ws-rail [data-i='{i}']\").click()"); q.wait_for_timeout(300); o = q.evaluate("(() => { const m = document.querySelector('.ws-main'); return m.scrollWidth - m.clientWidth; })()"); check(f"phone, step {i}: nothing sticks out ({o})", o <= 0)
    if SHOT: q.screenshot(path=SHOT + "/ws-phone.png")
    b.close()
check(f"no page errors ({errs[:3]})", not errs)
print("ALL PASSED" if not fails else f"{len(fails)} FAILED"); sys.exit(1 if fails else 0)
