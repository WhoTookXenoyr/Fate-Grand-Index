import os
# 0.76.0-beta: Noyr's list of 17 Dec 2026. A servant's base stats above the Deck and a Past Chaldea button beside
# Compare; coloured group headers in the Versus picker; the Battle page's enemies inside their card; the Featured
# selects on the Summoning page in the page's colours; each Mystic Code's own level, with "At my levels"; and the two
# extras: the next story battle in Battle (and "Try it in Battle" on the Story page), and NA's current banner loaded by
# itself on the Summoning page. (Collect all in the Packs' Rewards is in tests/api/test_hosted_packs.py.)
import sys, json, re, time
from playwright.sync_api import sync_playwright
sp = sys.argv[1]; URL = os.environ.get("FGI_URL") or "file://" + sp
SEEDED = f"{URL}/_seeded.html"
FX = os.path.join(os.path.dirname(os.path.abspath(__file__)), "fixtures", "story")
errs, fails = [], []
def check(label, ok):
    print(("PASS " if ok else "FAIL ") + label)
    if not ok: fails.append(label)
INIT = "localStorage.setItem('spirit-origin-list:v1:intro','1');localStorage.setItem('spirit-origin-list:v1:news','9.9.9');if(!localStorage.getItem('spirit-origin-list:v1:summon'))localStorage.setItem('spirit-origin-list:v1:summon',JSON.stringify({anim:false}));"
AD = open(f"{sp}/atlas_data.js", encoding="utf-8").read()
ATL = json.loads(re.search(r"const ATLAS_S = (\[.*?\]);\n", AD, re.S).group(1))
CU = next(x for x in ATL if x["n"] == "Cú Chulainn (Alter)")
PAGE = open(f"{sp}/out/Fate_Grand_Index.html", encoding="utf-8").read()
LIVE_DV = int(re.search(r"const LIVE_DV = (\d+);", PAGE).group(1))

def atlas(route):
    u = route.request.url
    m = re.search(r"/nice/NA/war/(\d+)", u); f = f"{FX}/war-{m.group(1)}.json" if m else ""
    if not m:
        m = re.search(r"/nice/NA/quest/(\d+)/(\d+)", u); f = f"{FX}/quest-{m.group(1)}-{m.group(2)}.json" if m else ""
    if f and os.path.exists(f): route.fulfill(path=f, content_type="application/json", headers={"Access-Control-Allow-Origin": "*"})
    else: route.fulfill(status=404, body="{}", headers={"Access-Control-Allow-Origin": "*"})
def page(ctx, init=""):
    pg = ctx.new_page(); pg.add_init_script(INIT + init); pg.on("pageerror", lambda e: errs.append(str(e)))
    pg.route("https://fonts.**", lambda r: r.abort()); pg.route("https://api.atlasacademy.io/**", atlas)
    pg.route("https://static.atlasacademy.io/**", lambda r: r.fulfill(path=f"{sp}/{'ph_art.png' if 'CharaGraph' in r.request.url else 'ph_face.png'}", content_type="image/png"))
    return pg
def tab(pg, t): pg.evaluate("(t) => document.querySelector('#tab-' + t).click()", t); pg.wait_for_timeout(700)
def inside(pg, outer, inner):
    return pg.evaluate("([o, i]) => { const O = document.querySelector(o).getBoundingClientRect(); return [...document.querySelectorAll(i)].every((e) => { const r = e.getBoundingClientRect(); return r.left >= O.left - 0.5 && r.right <= O.right + 0.5; }); }", [outer, inner])

with sync_playwright() as p:
    b = p.chromium.launch()
    ctx = b.new_context(viewport={"width": 1440, "height": 900}); pg = page(ctx)

    # ---------- a servant's base stats, and Past Chaldea beside Compare ----------
    pg.goto(SEEDED + "#servants"); pg.wait_for_timeout(1500)
    pg.click('[data-action="select"][data-id="cu-chulainn-alter"]'); pg.wait_for_timeout(600)
    st = pg.evaluate("[...document.querySelectorAll('#dossier .sp-f[class*=\"bs-\"]')].map((d) => [d.querySelector('dt').textContent, d.querySelector('dd').textContent])")
    want = [["Star Absorption", str(CU["sa"])], ["Star Generation", f"{CU['sg'] / 10:g}%"], ["NP Charge ATK", f"{CU['na'] / 100:g}%"], ["NP Charge DEF", f"{CU['nd'] / 100:g}%"], ["Death Rate", f"{CU['dt'] / 10:g}%"]]
    check(f"the five base stats from NA's data ({st})", st == want and st[2][1] == "0.69%" and st[3][1] == "5%")
    order = pg.evaluate("[...document.querySelectorAll('#dossier > section.d-sec')].map((s) => s.classList.contains('sp-info') ? 'base' : s.classList.contains('deck-sec') ? 'deck' : '').filter(Boolean)")
    check(f"right above the Deck ({order})", order[:2] == ["base", "deck"])
    pc = pg.locator("#dossier .d-head-actions .pc-link")
    check("a Past Chaldea button beside Compare", pc.count() == 1 and pg.evaluate("document.querySelector('#dossier .d-head-actions .pc-link').previousElementSibling.dataset.action") == "vs-add")
    pc.click(); pg.wait_for_timeout(600)
    check("it opens the same servant in Past Chaldea", pg.locator("#pc-dlg .pcd-name, .pcd-name").first.is_visible() and CU["n"] in pg.locator(".pcd-name").first.inner_text())
    check("Past Chaldea's facts list NP Charge too", "NP Charge ATK 0.69%" in pg.locator(".pcd-facts").first.inner_text())
    pg.keyboard.press("Escape"); pg.wait_for_timeout(300)

    # ---------- Versus: a colour for each group ----------
    tab(pg, "versus")
    og = pg.evaluate("[...document.querySelector('.vs-sel').querySelectorAll('optgroup')].map((g) => [g.label, g.className, getComputedStyle(g).getPropertyValue('--og-bg').trim()])")
    check(f"Your servants and Guests have their own classes and colours ({[x[:2] for x in og]})", [x[:2] for x in og] == [["Your servants", "og og-own"], ["Guests", "og og-guest"]] and og[0][2] and og[1][2] and og[0][2] != og[1][2])
    pg.click('[data-action="vs-na"]'); pg.wait_for_timeout(500); pg.locator(".spk-body [data-spk]").first.click(); pg.wait_for_timeout(600)
    og = pg.evaluate("[...document.querySelectorAll('.vs-sel optgroup')].map((g) => g.className)")
    check(f"an NA servant's group too, and no empty group is left ({sorted(set(og))})", "og og-na" in og and pg.evaluate("[...document.querySelectorAll('.vs-sel optgroup')].every((g) => g.children.length)"))

    # ---------- Battle: the enemies inside their card ----------
    tab(pg, "battle")
    check("with the Mystic Code card there, the enemies take the whole width", pg.evaluate("(() => { const c = [...document.querySelectorAll('.bt-setup > .bt-card')].find((x) => x.querySelector('.bt-src')); return getComputedStyle(c).gridColumnStart === '1' && getComputedStyle(c).gridColumnEnd === '-1'; })()"))
    check("every enemy box is inside the card", inside(pg, ".bt-card:has(.bt-src)", ".bt-erow > *"))
    pg.set_viewport_size({"width": 1180, "height": 900}); pg.wait_for_timeout(400)
    pg.evaluate("document.querySelector('.bt-card:has(.bt-src)').style.width = '520px'"); pg.wait_for_timeout(300)
    check("narrow, an enemy's row is two lines and still inside", inside(pg, ".bt-card:has(.bt-src)", ".bt-erow > *") and pg.evaluate("getComputedStyle(document.querySelector('.bt-erow')).gridTemplateColumns.split(' ').length") == 5)
    check("… each row with its labels", pg.evaluate("[...document.querySelectorAll('.bt-erow + .bt-erow label > span')].every((s) => s.getBoundingClientRect().width > 4)"))
    pg.set_viewport_size({"width": 1440, "height": 900}); pg.evaluate("document.querySelector('.bt-card:has(.bt-src)').style.width = ''")

    # ---------- Summoning: the Featured selects ----------
    tab(pg, "summon")
    bg = pg.evaluate("[...document.querySelectorAll('[data-sm-feat]')].map((s) => [getComputedStyle(s).backgroundColor, getComputedStyle(s).borderLeftColor])")
    panel = pg.evaluate("getComputedStyle(document.querySelector('[data-sm-calc]')).backgroundColor")
    check(f"the Featured boxes in the page's colour ({bg[0][0]} vs {panel}), not the browser's grey", bg[0][0] == panel and bg[0][0] != "rgb(239, 239, 239)")
    check(f"with gold, silver and bronze edges ({[x[1] for x in bg]})", len({x[1] for x in bg}) == 3)

    # ---------- Mystic Codes: their own levels ----------
    tab(pg, "mystic")
    LV = "JSON.parse(localStorage.getItem('spirit-origin-list:v1:mc-levels') || '{}')"
    check("each card has a level counter starting at Lv 1", pg.locator(".mc-card .mc-lvt").count() == 23 and "Lv 1" in pg.locator('.mc-card[data-mc="1"] .mc-lvt-v').inner_text())
    for _ in range(2): pg.click('.mc-card[data-mc="1"] [data-mc-lvu]'); pg.wait_for_timeout(150)
    check(f"+1 Level counts up and is kept ({pg.evaluate(LV)})", pg.evaluate(LV) == {"1": 3} and "Lv 3" in pg.locator('.mc-card[data-mc="1"] .mc-lvt-v').inner_text())
    pg.click('.mc-card[data-mc="1"] [data-mc-lvd]'); pg.wait_for_timeout(150)
    check("− takes one back", pg.evaluate(LV) == {"1": 2})
    check("not ticked: every card at the level picked at the top (Lv 10)", "ATK +50%" in pg.locator('.mc-card[data-mc="1"] .mc-skv').nth(1).inner_text())
    pg.click("[data-mc-own]"); pg.wait_for_timeout(300)
    t = pg.locator('.mc-card[data-mc="1"] .mc-skv').nth(1).inner_text()
    check(f"At my levels: Chaldea at its own Lv 2 ({t}), the level box off", t.startswith("ATK +32%") and pg.locator("[data-mc-lv]").is_disabled() and "ATK +20%" in pg.locator('.mc-card[data-mc="20"] .mc-skv').first.inner_text())
    pg.click('.mc-card[data-mc="1"] [data-mc-eq]'); pg.wait_for_timeout(300)
    check("the equipped one is used at its own level", "Lv 2" in pg.locator(".mc-eq").inner_text())
    for _ in range(9): pg.click('.mc-card[data-mc="1"] [data-mc-lvu]', force=True); pg.wait_for_timeout(80)
    check("it stops at Lv 10", pg.evaluate(LV) == {"1": 10} and pg.locator('.mc-card[data-mc="1"] [data-mc-lvu]').is_disabled() and "Max level" in pg.locator('.mc-card[data-mc="1"] [data-mc-lvu]').inner_text())
    pg.click("[data-mc-own]"); pg.wait_for_timeout(300)
    check("unticked again: the top's level", not pg.locator("[data-mc-lv]").is_disabled() and pg.evaluate("JSON.parse(localStorage.getItem('spirit-origin-list:v1:mc')).own") is None)
    ctx.close()

    # ---------- the next story battle in Battle ----------
    ctx = b.new_context(viewport={"width": 1440, "height": 900})
    pg = page(ctx, "if(!localStorage.getItem('spirit-origin-list:v1:story'))localStorage.setItem('spirit-origin-list:v1:story',JSON.stringify({pos:{w:100,q:1000010,ph:2}}));")
    pg.goto(SEEDED + "#battle"); pg.wait_for_timeout(1500)
    pg.click('[data-bt-src="quest"]'); pg.wait_for_timeout(2500)
    q = pg.evaluate("JSON.parse(localStorage.getItem('spirit-origin-list:v1:battle') || '{}').quest")
    check(f"An NA quest with nothing picked loads your next story battle by itself ({q})", q and q.get("q") == 1000010 and q.get("ph") == 2 and pg.locator(".bt-qwaves").count() == 1)
    check("and says which it is", "Section 10, battle 2" in pg.locator(".bt-story").inner_text() and pg.locator('.bt-story [data-bt-act="story-next"]').is_disabled())
    ctx.close()
    # (a page that's left saves where you are in the story, so this one starts afresh on battle 3)
    ctx = b.new_context(viewport={"width": 1440, "height": 900})
    pg = page(ctx, "if(!localStorage.getItem('spirit-origin-list:v1:story'))localStorage.setItem('spirit-origin-list:v1:story',JSON.stringify({pos:{w:100,q:1000010,ph:3}}));")
    pg.goto(SEEDED + "#story"); pg.wait_for_timeout(2500)
    btn = pg.locator('#story .st-next [data-action="st-battle"]')
    check("the Story page's next fight has Try it in Battle", btn.count() == 1)
    btn.click(); pg.wait_for_timeout(2500)
    q = pg.evaluate("JSON.parse(localStorage.getItem('spirit-origin-list:v1:battle') || '{}').quest")
    check(f"it opens Battle with that fight's enemies ({q})", pg.locator("#view-battle").is_visible() and q and q.get("q") == 1000010 and q.get("ph") == 3 and pg.locator(".bt-qwaves").count() == 1)
    ctx.close()

    # ---------- NA's current banner, by itself ----------
    now = int(time.time()); D = 86400
    a5 = next(x for x in ATL if x["r"] == 5 and x["n"] == "Gilgamesh"); a4 = next(x for x in ATL if x["r"] == 4)
    ft = lambda x: {"no": x["no"], "n": x["n"], "c": x["c"], "r": x["r"], "f": x["f"]}
    ba = [{"id": 70001, "n": "Friend Point Summon", "t": "Friend Points", "s": now - D, "e": now + 9 * D, "ft": [ft(a4)], "sub": []},
          {"id": 70002, "n": "Test Later Pickup", "t": "", "s": now - D, "e": now + 9 * D, "ft": [ft(a4)], "sub": []},
          {"id": 70003, "n": "Test Gilgamesh Pickup", "t": "", "s": now - 2 * D, "e": now + 3 * D, "ft": [ft(a5)], "sub": []},
          {"id": 70004, "n": "Test Coming Pickup", "t": "", "s": now + 2 * D, "e": now + 12 * D, "ft": [ft(a5)], "sub": []}]
    live = {"on": True, "checkedAt": now * 1000, "ver": "x@1", "dv": LIVE_DV, "data": {"sv": [], "ce": [], "ev": [], "ba": ba}}
    ctx = b.new_context(viewport={"width": 1440, "height": 900})
    pg = page(ctx, "if(!sessionStorage.getItem('t74')){sessionStorage.setItem('t74','1');localStorage.setItem('spirit-origin-list:v1:live'," + json.dumps(json.dumps(live)) + ");}")
    SMK = "JSON.parse(localStorage.getItem('spirit-origin-list:v1:summon') || '{}')"
    pg.goto(SEEDED + "#summon"); pg.wait_for_timeout(2000)
    sm = pg.evaluate(SMK)
    check(f"the Summoning page starts on NA's first current banner ({(sm.get('ban') or {}).get('n')})", (sm.get("ban") or {}).get("id") == 70003 and sm["ban"].get("auto") == 1 and "Test Gilgamesh Pickup" in pg.locator(".sm-ban").inner_text())
    pg.click('[data-action="sm-ban-off"]'); pg.wait_for_timeout(500)
    tab(pg, "home"); tab(pg, "summon")
    sm = pg.evaluate(SMK)
    check("Back to your own banner stays: it isn't loaded again", "ban" not in sm and sm.get("banOwn") and pg.locator(".sm-ban").count() == 0)
    pg.evaluate("(v) => { const s = JSON.parse(localStorage.getItem('spirit-origin-list:v1:summon')); s.banOwn = v; localStorage.setItem('spirit-origin-list:v1:summon', JSON.stringify(s)); }", now - 3 * D)
    pg.reload(); pg.wait_for_timeout(1500)
    pg.click('[data-action="sm-roll"][data-n="1"]'); pg.wait_for_timeout(600)
    n = pg.evaluate(SMK).get("n")
    tab(pg, "home"); tab(pg, "summon")
    check(f"a banner with summons counted isn't swapped ({n} summons)", n == 1 and pg.evaluate(SMK)["ban"]["id"] == 70003)
    ctx.close()
    b.close()

print("errors:", errs) if errs else None
if fails or errs: sys.exit(1)
