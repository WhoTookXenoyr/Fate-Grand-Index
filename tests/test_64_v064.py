import os
# 0.64.0: a Grand Servant's page in blue and gold (74-grand-look.js, 49-grand-look.css).
# - Crowned, their page takes the Grand colours (blue, royal blue, gold) in place of their picture's, with gold for the
#   accent, a gold light in the aura, and the class's 3D background in blue and gold.
# - Stepping down, Undo, another servant's page, or the switch on the Grand Graph page: back to the picture's colours.
# - The NA Chaldea never shows it; the roster is never touched.
# - The Grand card frame (the game's, in four pieces from Atlas Academy) and the Grand emblem, with their fallbacks.
import sys, json
from playwright.sync_api import sync_playwright
sp = sys.argv[1]; URL = os.environ.get("FGI_URL") or "file://" + sp
SEEDED = f"{URL}/_seeded.html"
KEY = "spirit-origin-list:v1"
GGP = ["#5aa8ff", "#163a86", "#f0cd72"]
errs, fails = [], []
def check(label, ok):
    print(("PASS " if ok else "FAIL ") + label)
    if not ok: fails.append(label)
INIT = "localStorage.setItem('spirit-origin-list:v1:intro','1');localStorage.setItem('spirit-origin-list:v1:news','9.9.9');"
def raw(pg, k): return pg.evaluate(f"(() => {{ const v = localStorage[{json.dumps(k)}]; return v === undefined ? null : v; }})()")
def ready(pg, ms=1800): pg.wait_for_timeout(ms); pg.wait_for_function("!!window.__fgiRegion", timeout=15000)
def rgb(h): h = h.lstrip("#"); return [int(h[i:i + 2], 16) for i in (0, 2, 4)]
def bluish(h): r, g, b = rgb(h); return b > r + 20 and b >= g

with sync_playwright() as p:
    b = p.chromium.launch()
    ctx = b.new_context(viewport={"width": 1360, "height": 900})
    ctx.add_init_script(INIT); ctx.route("https://**", lambda r: r.abort())
    pg = ctx.new_page(); pg.on("pageerror", lambda e: errs.append(str(e)))
    pg.goto(SEEDED + "#servants"); ready(pg)
    look = lambda: pg.evaluate("window.__fgiGrand.look()")
    open_ = lambda sid, ms=700: (pg.click(f'#list [data-id="{sid}"]'), pg.wait_for_timeout(ms))
    # ---------- NA: no Grand Graph, so no Grand look ----------
    open_("miyamoto-musashi")
    lk = look()
    check(f"NA: a servant's page in their own colours ({lk['p']})", not lk["on"] and lk["p"] != GGP and not lk["setting"])
    na = json.loads(raw(pg, KEY))
    jp = {"servants": [], "parties": [], "guests": []}
    for s in na["servants"]:
        if s["id"] in ("miyamoto-musashi", "mysterious-executor-c-i-e-l"): s = dict(s, level=100, skills=[10, 10, 10])
        if s["id"] in ("miyamoto-musashi", "mysterious-executor-c-i-e-l", "ivan-the-terrible"): jp["servants"].append(s)
    pg.evaluate(f"localStorage.setItem('{KEY}:region', 'jp'); localStorage['{KEY}:jp'] = {json.dumps(json.dumps(jp))};")
    na_raw = raw(pg, KEY)
    pg.reload(); ready(pg, 2500)

    # ---------- JP: crowned, blue and gold ----------
    open_("miyamoto-musashi")
    before = look()
    check(f"not crowned yet: their picture's colours ({before['p']})", not before["on"] and before["p"] != GGP and before["setting"])
    pg.click('#dossier .gg-can [data-action="gg-me"]'); pg.wait_for_timeout(700)
    lk = look()
    check(f"crowned: the page turns blue and gold at once ({lk['p']}, {lk['acc']})", lk["on"] and lk["p"] == GGP and lk["acc"] == "#f0cd72" and lk["aura"]
          and pg.evaluate("document.documentElement.classList.contains('gg-look')"))
    check(f"the class's own 3D background, in blue ({lk['bg']} vs {before['bg']})", lk["bg"] and before["bg"] and lk["bg"]["kind"] == before["bg"]["kind"] == "blades"
          and bluish(lk["bg"]["c"]) and lk["bg"] != before["bg"])
    gold = pg.evaluate("getComputedStyle(document.querySelector('#dossier .d-head h2')).color")
    check(f"the name in gold ({gold})", gold in ("rgb(125, 90, 16)", "rgb(240, 205, 114)"))
    pg.evaluate("document.getElementById('dossier').scrollTop = 0; window.scrollTo(0, 0)"); pg.wait_for_timeout(1500); pg.screenshot(path=f"{sp}/out/v64-grand-light.png")
    pg.emulate_media(color_scheme="dark"); pg.reload(); ready(pg, 2500); open_("miyamoto-musashi", 1500)
    lk2 = look()
    check(f"dark too ({lk2['bg']})", lk2["on"] and lk2["p"] == GGP and bluish(lk2["bg"]["c"]) and pg.evaluate("getComputedStyle(document.querySelector('#dossier .d-head h2')).color") == "rgb(240, 205, 114)")
    pg.screenshot(path=f"{sp}/out/v64-grand-dark.png")
    pg.emulate_media(color_scheme="light"); pg.reload(); ready(pg, 2500); open_("miyamoto-musashi")
    # Undo puts their colours back
    pg.evaluate("localStorage['spirit-origin-list:v1:jp:grand'] = JSON.stringify({s: {}})"); open_("ivan-the-terrible", 300); open_("miyamoto-musashi")
    pg.click('#dossier .gg-can [data-action="gg-me"]'); pg.wait_for_timeout(700)
    check("crowned again from their page", look()["on"])
    pg.click("#toast .toast-btn"); pg.wait_for_timeout(700)
    lk = look()
    check(f"Undo: their own colours again ({lk['p']})", not lk["on"] and lk["p"] == before["p"] and not lk["aura"])
    pg.click('#dossier .gg-can [data-action="gg-me"]'); pg.wait_for_timeout(700)
    # another servant's page isn't Grand; back on the Grand Servant's it is
    open_("ivan-the-terrible")
    check("another servant's page: their own colours", not look()["on"] and look()["p"] != GGP)
    open_("miyamoto-musashi")
    check("back on the Grand Saber's: blue and gold", look()["on"] and look()["p"] == GGP)
    # other tabs: the page's own colours
    pg.evaluate("location.hash = '#home'"); pg.wait_for_timeout(600)
    check("another tab: not Grand", not look()["on"])

    # ---------- the switch on the Grand Graph page ----------
    # (0.67.0: the Grand Graph, and its switches, are on the Servants page)
    GGHOME = "document.querySelector('#sv-mode [data-action=\"gg-home\"][data-v=\"1\"]').click()"
    pg.evaluate("location.hash = '#servants'"); pg.wait_for_timeout(500); pg.evaluate(GGHOME); pg.wait_for_timeout(400)
    sw = pg.locator("#gg-home input[data-gg-look]")
    check("Grand Graph has the switch, on", sw.count() == 1 and sw.is_checked())
    sw.uncheck(); pg.wait_for_timeout(400)
    check("off: kept with the Grand Graph", json.loads(raw(pg, KEY + ":jp:grand")).get("look") is False)
    pg.evaluate("document.querySelector('#sv-mode [data-action=\"gg-home\"][data-v=\"0\"]').click()"); pg.wait_for_timeout(500); open_("miyamoto-musashi")
    lk = look()
    check(f"switched off: the Grand Saber's page in their picture's colours ({lk['p']})", not lk["on"] and lk["p"] == before["p"] and pg.locator("#dossier .gg-badge").count() == 1)
    pg.evaluate(GGHOME); pg.wait_for_timeout(400); pg.locator("#gg-home input[data-gg-look]").check(); pg.wait_for_timeout(300)
    pg.evaluate("document.querySelector('#sv-mode [data-action=\"gg-home\"][data-v=\"0\"]').click()"); pg.wait_for_timeout(500); open_("miyamoto-musashi")
    check("on again", look()["on"] and "look" not in json.loads(raw(pg, KEY + ":jp:grand")))
    lv = lambda d: sorted((s["id"], s.get("level"), s.get("skills")) for s in d["servants"])
    check("the roster's servants weren't touched (the NA Chaldea not at all)", raw(pg, KEY) == na_raw and lv(json.loads(raw(pg, KEY + ":jp"))) == lv(jp))

    # ---------- the Grand card frame: the game's own, from Atlas Academy's JP CharaGraphOption (a stand-in here) ----------
    AA = "https://static.atlasacademy.io/JP/CharaGraphOption/"
    ART = "https://static.atlasacademy.io/NA/CharaGraph/1/1a.png"
    fail, asked = set(), []
    def aa(r):
        u = r.request.url; asked.append(u)
        if any(u.endswith(f) for f in fail): return r.fulfill(status=404, body="")
        r.fulfill(path=f"{sp}/{'ph_art.png' if '/CharaGraph/' in u else 'ph_face.png'}", content_type="image/png")
    c2 = b.new_context(viewport={"width": 1360, "height": 900})
    c2.add_init_script(INIT + "localStorage.setItem('spirit-origin-list:v1:cardframe', JSON.stringify({mine: true}));")
    c2.route("https://**", lambda r: r.abort()); c2.route("https://static.atlasacademy.io/**", aa)
    # (Noyr's pictures are files beside the page; one can be made to fail)
    lfail = set()
    c2.route("**/data/grand/**", lambda r: r.fulfill(status=404, body="") if any(f in r.request.url for f in lfail) else r.continue_())
    q = c2.new_page(); q.on("pageerror", lambda e: errs.append(str(e)))
    jp2 = {"servants": [dict(x, art={"1": "gg-art"}, artStage="1") if x["id"] in ("miyamoto-musashi", "ivan-the-terrible") else x for x in jp["servants"]], "parties": [], "guests": []}
    q.goto(SEEDED + "#servants"); ready(q)
    # (a picture in the pictures' store: a stage picture that's a link)
    q.evaluate("""(u) => new Promise((res) => { const r = indexedDB.open('spirit-origin-list-images', 1); r.onupgradeneeded = () => r.result.createObjectStore('img');
      r.onsuccess = () => { const t = r.result.transaction('img', 'readwrite'); t.objectStore('img').put(u, 'gg-art'); t.oncomplete = () => res(true); }; r.onerror = () => res(false); })""", ART)
    q.evaluate(f"localStorage.setItem('{KEY}:region', 'jp'); localStorage['{KEY}:jp'] = {json.dumps(json.dumps(jp2))}; localStorage['{KEY}:jp:grand'] = JSON.stringify({{s: {{'10001': 'miyamoto-musashi'}}}});")
    q.reload(); ready(q, 2500)
    CARD = """() => { const b = document.querySelector('#dossier .art-frame'); if (!b) return null; const c = b.querySelector(':scope > .cf-cls img'), f = b.querySelector(':scope > .cf-img');
      return {grand: b.classList.contains('cf-grand'), f: (b.querySelector(':scope > .cf-gf') || {dataset: {}}).dataset.f || null, parts: [...b.querySelectorAll(':scope > .cf-gf img')].map((i) => i.getAttribute('src')),
        emb: c && c.getAttribute('src'), under: f ? getComputedStyle(f).visibility : null, rb: b.querySelectorAll(':scope > .cf-rb, :scope > .cf-rs').length, cf: b.classList.contains('cf-f')}; }"""
    q.click('#list [data-id="miyamoto-musashi"]'); q.wait_for_timeout(900)
    cd = q.evaluate(CARD)
    check(f"a Grand Servant's card: the game's Grand frame, in four pieces ({cd})", cd and cd["cf"] and cd["grand"] and cd["f"] == "frame10000"
          and cd["parts"] == [AA + "frame10000" + x + ".png" for x in "TBLR"] and cd["under"] == "hidden")
    files = q.evaluate("window.__fgiGrand.files()")
    check(f"Noyr's cards and icons, as files beside the page ({len(files)})", len(files) == 39 and all(v.startswith("data/grand/" + k + "-") and v.endswith(".webp") for k, v in files.items())
          and {"card-saber", "card-extra1", "card-extra2", "icon-saber", "icon-extra", "mark-saber", "mark-pretender"} <= set(files))
    # (0.67.0, Noyr: "The grand cards have its own class icon frame where you only need to add the frame less class icons I sent you")
    check(f"Noyr's Saber icon without a frame, in the frame's own star, and no rainbow at Lv 100 ({cd['emb']}, {cd['rb']})", cd["emb"] == files["mark-saber"] and cd["rb"] == 0
          and q.evaluate("(() => { const c = document.querySelector('#dossier .art-frame > .cf-cls'); return c.classList.contains('gg-mk') && !c.classList.contains('gg-hd') && c.querySelector('img').naturalWidth > 0; })()"))
    q.screenshot(path=f"{sp}/out/v64-grand-card.png")
    # the card's back: the Grand Saber's card
    BACK = "() => { const b = document.querySelector('#dossier .art-frame'), k = b.querySelector(':scope > .gg-back'), t = b.querySelector(':scope > .gg-turn'); return {flipped: b.classList.contains('gg-flipped'), src: k ? k.querySelector('img').getAttribute('src') : null, shown: k ? getComputedStyle(k).display : null, pressed: t ? t.getAttribute('aria-pressed') : null}; }"
    bk = q.evaluate(BACK)
    check(f"the card can be turned over ({bk})", bk["src"] == files["card-saber"] and not bk["flipped"] and bk["shown"] == "none" and bk["pressed"] == "false")
    q.click("#dossier .art-frame > .gg-turn"); q.wait_for_timeout(700); bk = q.evaluate(BACK)
    check(f"turned: the Grand Saber's card ({bk})", bk["flipped"] and bk["shown"] == "block" and bk["pressed"] == "true"
          and q.evaluate("document.querySelector('#dossier .art-frame > .gg-back img').naturalWidth") == 512)
    q.screenshot(path=f"{sp}/out/v64-grand-back.png")
    q.click("#dossier .art-frame > .gg-back"); q.wait_for_timeout(700); bk = q.evaluate(BACK)
    check(f"and back to their picture ({bk})", not bk["flipped"] and bk["shown"] == "none" and bk["pressed"] == "false")
    check("the gold badge carries the class icon (Noyr's HD emblems are only on the Grand Graph now)", q.evaluate(f"(document.querySelector('#dossier .gg-badge .gg-bi') || {{}}).getAttribute && document.querySelector('#dossier .gg-badge .gg-bi').getAttribute('src') === {json.dumps(files['mark-saber'])}"))
    open_q = lambda sid: (q.click(f'#list [data-id="{sid}"]'), q.wait_for_timeout(800))
    open_q("ivan-the-terrible"); cd = q.evaluate(CARD)
    check(f"another servant's card: their usual frame ({cd})", cd and cd["cf"] and not cd["grand"] and not cd["parts"] and cd["under"] == "visible")
    # grailed past Lv 100: the gold-and-red frame's Grand one
    q.evaluate(f"(() => {{ const d = JSON.parse(localStorage['{KEY}:jp']); d.servants.find((x) => x.id === 'miyamoto-musashi').level = 102; localStorage['{KEY}:jp'] = JSON.stringify(d); }})()")
    q.reload(); ready(q, 2500); open_q("miyamoto-musashi"); cd = q.evaluate(CARD)
    check(f"grailed past Lv 100: frame10001 ({cd['f']})", cd["grand"] and cd["f"] == "frame10001")
    # a piece that can't be loaded: the card's own frame again; a missing Grand emblem: the class's gold one
    lfail.add("mark-saber"); q.reload(); ready(q, 2500); open_q("miyamoto-musashi"); q.wait_for_timeout(600); cd = q.evaluate(CARD)
    check(f"Noyr's icon can't be loaded: the game's Grand emblem ({cd['emb']})", cd["grand"] and cd["emb"] == AA + "class3_10001.png")
    fail.update({"frame10001B.png", "class3_10001.png"}); lfail.add("card-saber"); q.reload(); ready(q, 2500); open_q("miyamoto-musashi"); q.wait_for_timeout(600); cd = q.evaluate(CARD)
    check(f"offline pieces: back to the usual frame, the class's gold emblem ({cd})", cd and not cd["grand"] and not cd["parts"] and cd["under"] == "visible" and cd["emb"] == AA + "class3_1.png")
    check("and a card that can't be loaded doesn't turn over", q.evaluate("!document.querySelector('#dossier .art-frame > .gg-turn') && !document.querySelector('#dossier .art-frame > .gg-back')"))
    fail.clear(); lfail.clear()
    # stepping down: the card follows at once
    q.reload(); ready(q, 2500); open_q("miyamoto-musashi")
    q.evaluate("document.querySelector('#sv-mode [data-action=\"gg-home\"][data-v=\"1\"]').click()"); q.wait_for_timeout(500)
    # (0.65.0: the slots are the game's layout: Noyr's emblem over each column, his card behind each empty one)
    sl = q.evaluate("[...document.querySelectorAll('#gg-home .gg-slot')].map((li) => [!!li.querySelector('.gs-ghost'), (li.querySelector('.gs-top img') || {}).src || '', li.classList.contains('on')])")
    check(f"the Grand Graph's slots: Noyr's emblems over them, his cards behind the empty ones ({sum(1 for x in sl if x[0])} cards, {sum(1 for x in sl if x[1])} emblems)",
          len(sl) == 11 and sum(1 for x in sl if x[0]) == 10 and not sl[0][0] and sum(1 for x in sl if x[1]) == 11 and sl[0][1].endswith(files["icon-saber"]) and sl[7][1].endswith(files["icon-extra"]) and sl[0][2])
    q.screenshot(path=f"{sp}/out/v64-grand-slots.png", full_page=False)
    q.click('#gg-home [data-action="gg-pick"][data-g="10001"]'); q.wait_for_timeout(300)
    q.click('#gg-home .gg-pick [data-action="gg-off"][data-g="10001"]'); q.wait_for_timeout(300)
    q.evaluate("document.querySelector('#sv-mode [data-action=\"gg-home\"][data-v=\"0\"]').click()"); q.wait_for_timeout(600); open_q("miyamoto-musashi"); cd = q.evaluate(CARD)
    check(f"stepped down: their usual frame ({cd['f']})", cd and not cd["grand"])
    q.close()
    check(f"no page errors ({errs[:2]})", not errs)
    b.close()
print(("FAILED: " + str(len(fails))) if fails else "ALL PASSED")
sys.exit(1 if fails else 0)
