import os
# 0.98.2: Azrael's Mausoleum in the JP Chaldea (90-mausoleum.js, tools/fetch_hell_trials.py).
# - Only the JP Chaldea has the page; NA has no tab for it.
# - The data: every month has 15 missions paying 70 Blue Flames, a shop costs 210, and the months we know are in English.
# - The month that's open now is the one shown; its enemies with a number for every HP bar, its rules, first-clear drops.
# - Ticking missions adds up Flames and ticks "every other mission" by itself; typing how many Flames you have, buying,
#   and ticking on from there all agree; tick all and Undo; kept after a reload, under the JP Chaldea's key, and synced.
# - Who fits: only servants with the trait, class or effect the mission asks for.
# - A month this page doesn't have yet is said; a month without our English shows in Japanese and says so.
# - A phone doesn't scroll sideways; names with HTML in them stay text.
import sys, json, re
from playwright.sync_api import sync_playwright
sp = sys.argv[1]; URL = os.environ.get("FGI_URL") or "file://" + sp
SEEDED = f"{URL}/_seeded.html"; KEY = "spirit-origin-list:v1"; HK = KEY + ":jp:mausoleum"
REAL = os.environ.get("FGI_REAL_PICS")  # a folder of Atlas Academy's pictures, for screenshots by hand
errs, fails = [], []
def check(label, ok):
    print(("PASS " if ok else "FAIL ") + label)
    if not ok: fails.append(label)
JAN = 1798900000  # 2 Jan 2027
INIT = "localStorage.setItem('spirit-origin-list:v1:intro','1');localStorage.setItem('spirit-origin-list:v1:news','9.9.9');localStorage.setItem('spirit-origin-list:v1:mash',JSON.stringify({step:null,tips:false}));"
def sv(id, name, cls, r, lv=90): return {"id": id, "name": name, "cls": cls, "rarity": r, "level": lv, "np": 1, "bond": 5, "skills": [10, 10, 10]}
ROSTER = {"servants": [sv("artoria-alter", "Altria Pendragon (Alter)", "Lancer", 4, 80), sv("merlin", "Merlin", "Caster", 5), sv("bunyan", "Paul Bunyan", "Berserker", 1, 60), sv("arash", "Arash", "Archer", 1, 60)], "parties": [], "guests": []}
def open_(b, now=JAN, size=(1440, 1000), edit=None, hash_="#mausoleum", region="jp", state=None, **kw):
    ctx = b.new_context(viewport={"width": size[0], "height": size[1]}, **kw); pg = ctx.new_page(); pg.on("pageerror", lambda e: errs.append(str(e)))
    pg.add_init_script(INIT + f"window.__htNow={now};")
    def pic(r):
        f = os.path.join(REAL, re.sub(r"[^\w.@-]", "_", r.request.url.split("academy.io/")[1])) if REAL else ""
        r.fulfill(path=f if f and os.path.exists(f) else f"{sp}/ph_face.png", content_type="image/png")
    pg.route("https://static.atlasacademy.io/**", pic)
    pg.route("https://api.atlasacademy.io/**", lambda r: r.fulfill(status=404, body="{}")); pg.route("https://fonts.**", lambda r: r.abort())
    if edit:
        def data(route):
            d = json.load(open(os.path.join(sp, re.sub(r"^.*?/data/", "data/", route.request.url.split("?")[0])), encoding="utf-8")); edit(d["HT"]); route.fulfill(body=json.dumps(d), content_type="application/json")
        pg.route("**/data/jp*.json", data)
    pg.goto(f"{URL}/robots.txt")
    pg.evaluate(f"localStorage.setItem('{KEY}:region','{region}');localStorage['{KEY}:jp']={json.dumps(json.dumps(ROSTER))};" + (f"localStorage['{HK}']={json.dumps(json.dumps(state))};" if state else ""))
    pg.goto(SEEDED + hash_); ready(pg); return pg
def ready(pg): pg.wait_for_function("window.__fgiMausoleum && !document.documentElement.classList.contains('rg-wait')", timeout=20000); pg.wait_for_timeout(500)
T = lambda pg, s: pg.evaluate("(s) => { const e = document.querySelector(s); return e ? e.textContent.replace(/\\s+/g, ' ').trim() : null; }", s)
have = lambda pg: pg.evaluate("window.__fgiMausoleum.have()")
MS = ".ht-m input[data-ht-m]"
with sync_playwright() as p:
    b = p.chromium.launch(args=["--no-sandbox"])
    pg = open_(b, region="na"); check("the NA Chaldea has no Mausoleum tab", not pg.query_selector("#tab-mausoleum") and not pg.evaluate("window.__fgiMausoleum.on()")); pg.close()

    pg = open_(b)
    d = pg.evaluate("window.__fgiMausoleum.data()")
    check("every month has 15 missions paying 70 Blue Flames", len(d["trials"]) >= 6 and all(t["ms"] == 15 and t["pays"] == 70 for t in d["trials"]))
    check("a shop set costs 210 Flames", d["shop"][:2] == [210, 210])
    check("JP's menu has Mausoleum, and its address opens it", pg.evaluate("!document.getElementById('view-mausoleum').hidden") and T(pg, "#tab-mausoleum .tab-t") == "Mausoleum")
    check("January 2027 is the month shown, open now", "Hell's Kitchen" in T(pg, ".ht-th h3") and "Open now" in T(pg, ".ht-dates") and "29 days left" in T(pg, ".ht-dates"))
    check("its three battles, and a number for each HP bar", len(pg.query_selector_all(".ht-wave")) == 3 and pg.evaluate("[...document.querySelectorAll('.ht-wave:last-child .ht-hp span')].map(x => x.textContent)") == ["544,440", "703,584"])
    check("the first clear's drops, Crystallized Lore first", pg.evaluate("[...document.querySelectorAll('.ht-drops img')].map(x => x.alt)")[0] == "Crystallized Lore" and len(pg.query_selector_all(".ht-drops .ht-it")) == 13)
    check("no Japanese in what we wrote", not re.search(r"[\u3040-\u30ff\u3400-\u9fff]", pg.evaluate("[...document.querySelectorAll('#mausoleum .ht-rules, #mausoleum .ht-list, #mausoleum .ht-foes, #mausoleum .ht-goods, #mausoleum .ht-months')].map(x => x.textContent).join(' ')")))
    pg.screenshot(path=f"{sp}/mausoleum-desktop.png", full_page=True)

    # ticking
    pg.click(MS + ">> nth=1"); check("a ticked mission pays its Flames", have(pg) == 5 and T(pg, ".ht-ms h3 small").startswith("1 of 15"))
    for i in range(2, 15): pg.click(f"{MS} >> nth={i}")
    check("the last one ticks 'every other mission' by itself: 70 Flames, 15 of 15", have(pg) == 70 and T(pg, ".ht-ms h3 small").startswith("15 of 15") and pg.is_checked(MS + ">> nth=0") and pg.is_disabled(MS + ">> nth=0"))
    pg.click("[data-action=ht-all]"); z = have(pg); pg.click(".toast-btn"); check("Untick all, and Undo brings them back", z == 0 and have(pg) == 70)
    # the shop
    buy = lambda i: pg.click(f".ht-goods li:nth-child({i}) [data-v='1']")
    buy(1); check("buying the 50-Flame lantern leaves 20", have(pg) == 20 and "1/1" in T(pg, ".ht-goods li:nth-child(1) .ht-step") and pg.is_disabled(".ht-goods li:nth-child(1) [data-v='1']"))
    check("the shop says what's left and if it still fits", "Everything left costs 160" in T(pg, ".ht-shop .ht-note") and "140 short" in T(pg, ".ht-shop .ht-note"))
    pg.fill("#ht-have", "165"); pg.keyboard.press("Tab"); pg.wait_for_timeout(100)
    check("typing how many you have holds", have(pg) == 165 and "enough for all of it" in T(pg, ".ht-shop .ht-note"))
    pg.click("[data-action=ht-t][data-i='4']"); check("December opens", "Achromatic" in T(pg, ".ht-th h3") and "Was open" in T(pg, ".ht-dates"))
    pg.click(MS + ">> nth=1"); check("and a mission ticked there adds to it", have(pg) == 169)
    st = pg.evaluate(f"JSON.parse(Storage.prototype.getItem.call(localStorage, '{KEY}:mausoleum'))")
    pg.reload(); ready(pg); check("it's all there after a reload, under the JP Chaldea's own key", have(pg) == 169 and st and HK in pg.evaluate("Object.keys(localStorage)"))
    check("it's one of the things that sync", "mausoleum" in open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "src", "app", "90-mausoleum.js"), encoding="utf-8").read().split("EXTRA_KEYS.")[1][:20])
    # who fits
    fits = lambda w: pg.evaluate("(w) => window.__fgiMausoleum.fits(w)", w)
    k = fits({"t": "King"}); check("who has the King trait", "Altria Pendragon" in k and "Merlin" not in k)
    k = fits({"np": ["", "Support"]}); check("whose Noble Phantasm supports", "Merlin" in k and "Arash" not in k)
    k = fits({"any": [{"n": "Jeanne"}, {"a": "Star"}]}); check("a Jeanne or the Star attribute", "Jeanne d'Arc" in k and "Arash" not in k and "Mash Kyrielight" not in k)
    k = fits({"fx": "C\\. Star Drop Rate", "on": "ally"}); check("who raises the star drop rate, but not who only lowers the enemy's", 20 < len(k) < 250)
    k = fits({"fx": "Remove (?!(your |all )?[Dd]ebuff)", "on": "foe"}); check("who removes an enemy's buffs", "Medea" in k and "Merlin" not in k)
    pg.click("[data-action=ht-t][data-i='0']"); pg.click(".ht-who >> nth=0 >> summary")
    who = pg.evaluate("[...document.querySelectorAll('.ht-who')].map(d => [...d.querySelectorAll('button')].map(b => b.title))")
    check("August's King mission lists Altria (Lancer Alter) from your roster, and nobody else", who and who[0] == ["Altria Pendragon (Alter)"])
    pg.click(".ht-who >> nth=0 >> button"); pg.wait_for_timeout(500); check("pressing her opens her page", pg.evaluate("!document.getElementById('view-servants').hidden") and "Altria" in (T(pg, "#dossier") or ""))
    pg.click("#tab-mausoleum"); pg.wait_for_timeout(200)
    for i, n in ((1, 1), (3, 1)):
        pg.click(f"[data-action=ht-t][data-i='{i}']")
    check("Nobunaga's four HP bars and three other forms", len(pg.query_selector_all(".ht-hp i")) == 4 and "Heretic Form" in T(pg, ".ht-forms"))
    pg.click("[data-action=ht-t][data-i='1']"); check("September's small enemies are one line per kind", "Stray Dog ×4" in T(pg, ".ht-small") and len(pg.query_selector_all(".ht-foe")) == 5)
    pg.close()

    # a month that's missing, and one without English
    pg = open_(b, now=1801500000); check("a month this page doesn't have yet is said", "February 2027's trial isn't on this page yet" in T(pg, ".ht > .ht-ja") and "Was open" in T(pg, ".ht-dates")); pg.close()
    def raw(h):
        t = h["trials"][-1]; [t.pop(k) for k in ("t", "src", "rules", "acts")]; t["jn"] = "<img src=x onerror=window.bad=1>開講"; t["hint"] = "■出典：\n<b>クリスマス</b>"
        for m in t["ms"]: m["n"] = "総コスト80以下<i>"; m.pop("w", None)
    pg = open_(b, edit=raw); check("a month without our English shows in Japanese and says so, as text", "isn't in English yet" in T(pg, ".ht-trial .ht-ja") and "<b>クリスマス</b>" in T(pg, ".ht-hint") and "総コスト80以下<i>" in T(pg, ".ht-list") and not pg.evaluate("window.bad")); pg.close()
    pg = open_(b, edit=lambda h: h.update(trials=[])); check("without trials there's no tab, and the page still opens", not pg.query_selector("#tab-mausoleum")); pg.close()
    pg = open_(b, state={"m": [1], "b": {"16000008": 99}, "adj": "x"}); check("a broken save opens and is capped at what the shop sells", have(pg) == 0 and "1/1" in T(pg, ".ht-goods li:nth-child(1) .ht-step")); pg.close()

    # a phone, and dark
    pg = open_(b, size=(390, 844), has_touch=True, is_mobile=True, color_scheme="dark"); pg.wait_for_timeout(300)
    check("a phone doesn't scroll sideways", pg.evaluate("document.documentElement.scrollWidth <= innerWidth + 1"))
    check("the + and - are big enough to tap", pg.evaluate("[...document.querySelectorAll('.ht-step button')].every(b => b.offsetWidth >= 44)"))
    pg.screenshot(path=f"{sp}/mausoleum-phone.png", full_page=True); pg.close()
    b.close()
print("errors:", errs); print("FAILED:" if fails else "ALL PASS", fails or "")
sys.exit(1 if fails or errs else 0)
