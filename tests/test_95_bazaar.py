import os
# 0.98.3: Angel's Bazaar in the JP Chaldea (93-bazaar.js).
# - Only the JP Chaldea has the page.
# - Today's six trades in Japan's day, and the days to come; a trade helps when you're short on what you get and have
#   what you give to spare after your own needs; nothing is counted twice over the days.
# - Marking a trade moves both materials, up to 5 and never more than you have; Undo; kept after a reload, for that day.
# - The Materials page says when a trade helps. Without trades it says so. Strange data and names with HTML stay harmless.
# - A phone doesn't scroll sideways.
import sys, json
from playwright.sync_api import sync_playwright
sp = sys.argv[1]; URL = os.environ.get("FGI_URL") or "file://" + sp
SEEDED = f"{URL}/_seeded.html"; KEY = "spirit-origin-list:v1"
errs, fails = [], []
def check(label, ok):
    print(("PASS " if ok else "FAIL ") + label)
    if not ok: fails.append(label)
NOW = 1798857000000  # 2 Jan 2027, 11:30 in Japan (the 2nd there, also the 2nd in UTC)
# the official lineup of 2 and 3 January 2027, by item number, and a made-up 4th
DAYS = {"2027-01-01": [[6542, 6519]],
        "2027-01-02": [[7105, 7101], [6519, 6539], [6537, 6545], [6561, 6547], [6549, 6551], [6554, 6555]],
        "2027-01-03": [[6539, 6520], [6525, 6508], [6107, 6101], [7007, 7001], [6527, 6516], [6516, 6552]],
        "2027-01-04": [[6519, 6539], [6513, "<img src=x onerror=window.bad=1>"[:20]]]}
DATA = {"at": NOW, "days": DAYS, "src": "https://news.fate-go.jp/2026/12/angelic_bazaar/"}
INIT = "localStorage.setItem('spirit-origin-list:v1:intro','1');localStorage.setItem('spirit-origin-list:v1:news','9.9.9');localStorage.setItem('spirit-origin-list:v1:mash',JSON.stringify({step:null,tips:false}));"
def open_(b, region="jp", data=DATA, size=(1440, 1000), hash_="#bazaar", now=NOW, **kw):
    ctx = b.new_context(viewport={"width": size[0], "height": size[1]}, **kw); pg = ctx.new_page(); pg.on("pageerror", lambda e: errs.append(str(e)))
    pg.add_init_script(INIT + f"window.__bzNow={now};")
    pg.route("https://static.atlasacademy.io/**", lambda r: r.fulfill(path=f"{sp}/ph_face.png", content_type="image/png"))
    pg.route("https://api.atlasacademy.io/**", lambda r: r.fulfill(status=404, body="{}")); pg.route("https://fonts.**", lambda r: r.abort())
    pg.goto(f"{URL}/robots.txt")
    pg.evaluate("([k, r, d]) => { localStorage.setItem(k + ':region', r); localStorage.setItem(k + ':jp', JSON.stringify({servants: [], parties: [], guests: []})); if (d) localStorage.setItem(k + ':jp:bazaardata', JSON.stringify(d)); }", [KEY, region, data])
    pg.goto(SEEDED + hash_); ready(pg); return pg
def ready(pg): pg.wait_for_function("window.__fgiBazaar && !document.documentElement.classList.contains('rg-wait')", timeout=20000); pg.wait_for_timeout(500)
T = lambda pg, s: pg.evaluate("(s) => { const e = document.querySelector(s); return e ? e.textContent.replace(/\\s+/g, ' ').trim() : null; }", s)
have = lambda pg: pg.evaluate("window.__fgiMaterials.have()")
plan = lambda pg: {f"{d['d'][-1]}:{r['a']}>{r['b']}": r["n"] for d in pg.evaluate("window.__fgiBazaar.plan()") for r in d["list"]}
with sync_playwright() as p:
    b = p.chromium.launch(args=["--no-sandbox"])
    pg = open_(b, region="na"); check("the NA Chaldea has no Bazaar tab", not pg.query_selector("#tab-bazaar") and not pg.evaluate("window.__fgiBazaar.on()")); pg.close()

    pg = open_(b)
    check("JP's menu has Bazaar before Materials, and its address opens it", pg.evaluate("!document.getElementById('view-bazaar').hidden && document.getElementById('tab-bazaar').nextElementSibling.id") == "tab-materials")
    check("today in Japan has six trades", len(pg.query_selector_all(".bz-card")) == 6 and "Saturday 2 January" in T(pg, "#bazaar .sec-head h3 small") and "Reactor Core of Dawn" in T(pg, ".bz-card:nth-child(2)"))
    check("yesterday's are gone, and the next days follow", pg.evaluate("[...document.querySelectorAll('.bz-day h4')].map(x => x.textContent)") == ["Sunday 3 January", "Monday 4 January"])
    check(f"how long until new trades ({T(pg, '.bz-left b')})", T(pg, ".bz-left b") == "12 hours 30 min")
    check("without materials filled in it asks for them, and nothing is pushed", "Fill in how many" in T(pg, ".bz-count") and not pg.query_selector(".bz-card.good") and not pg.query_selector(".bz-step button:not([disabled])"))
    check("a name we don't know stays text", "<img src=x" in T(pg, ".bz-day:last-child") and not pg.evaluate("window.bad"))
    pg.close()

    # a roster with needs: every servant of the sample list, in the JP Chaldea
    pg = open_(b); pg.evaluate("(k) => { const r = JSON.parse(Storage.prototype.getItem.call(localStorage, k) || '{}'); r.servants = [{id: 'merlin', name: 'Merlin', cls: 'Caster', rarity: 5, level: 1, skills: [1, 1, 1]}, {id: 'arash', name: 'Arash', cls: 'Archer', rarity: 1, level: 1, skills: [1, 1, 1]}, {id: 'mordred', name: 'Mordred', cls: 'Saber', rarity: 5, level: 1, skills: [1, 1, 1]}]; localStorage.setItem(k, JSON.stringify(r)); }", KEY)
    pg.reload(); ready(pg)
    need = pg.evaluate("window.__fgiMaterials.needs()")
    k7101 = need.get("7101", 0); check(f"Mordred needs Saber Monuments ({k7101}), Merlin Caster ones ({need.get('7105', 0)})", k7101 > 8 and need.get("7105", 0) > 0)
    put = lambda k, v: pg.evaluate("([k, v]) => window.__fgiMaterials.put(k, v)", [k, v])
    c = need["7105"]
    put("7105", c); check("materials you need yourself are never offered", plan(pg)["2:7105>7101"] == 0)
    put("7105", c + 3); check("only the spare ones are: 3", plan(pg)["2:7105>7101"] == 3)
    put("7105", c + 30); check("at most 5 a day", plan(pg)["2:7105>7101"] == 5)
    put("7101", k7101 - 2); check("and no more than you're short: 2", plan(pg)["2:7105>7101"] == 2)
    put("7101", 0)
    # twice over the days: 7 spare of one, 5 go today and 2 on Monday
    pg.evaluate("window.__fgiBazaar.give(%s)" % json.dumps({"days": {"2027-01-02": [[7105, 7101]], "2027-01-04": [[7105, 7101]], "bad": 1, "2027-01-05": "x", "2027-01-06": [[1], [None, 2], {"a": 1}]}}))
    put("7105", c + 7); q = plan(pg); check(f"a later day counts on what an earlier trade left ({q})", q == {"2:7105>7101": 5, "4:7105>7101": 2})
    pg.evaluate("window.__fgiBazaar.give(%s)" % json.dumps(DATA))
    check("the trade that helps says why", "short on Saber Monument" in T(pg, ".bz-card.good p") and "can spare 7 Caster Monument" in T(pg, ".bz-card.good p"))
    pg.screenshot(path=f"{sp}/bazaar-desktop.png", full_page=True)

    # trading
    pg.click(".bz-card.good .btn"); h = have(pg)
    check("'I traded 5' moves 5 in the materials", h["7105"] == c + 2 and h["7101"] == 5 and "5/5" in T(pg, ".bz-card:nth-child(1) .bz-step"))
    check("and then it's done for today", "all 5 for today" in T(pg, ".bz-card:nth-child(1) p") and pg.is_disabled(".bz-card:nth-child(1) [data-v='1']"))
    pg.click(".toast-btn"); h = have(pg); check("Undo takes it back", h["7105"] == c + 7 and "7101" not in h and "0/5" in T(pg, ".bz-card:nth-child(1) .bz-step"))
    pg.click(".bz-card:nth-child(1) [data-v='1']"); pg.click(".bz-card:nth-child(1) [data-v='1']"); pg.click(".bz-card:nth-child(1) [data-v='-1']"); h = have(pg)
    check("+ and − go one at a time, and keep the focus", h["7105"] == c + 6 and h["7101"] == 1 and pg.evaluate("document.activeElement.dataset.v") == "-1")
    pg.reload(); ready(pg); check("it's remembered after a reload", "1/5" in T(pg, ".bz-card:nth-child(1) .bz-step") and have(pg)["7101"] == 1)
    check("under the JP Chaldea's own key", pg.evaluate("Object.keys(localStorage)").count(KEY + ":jp:bazaar") == 1)
    put("6519", 1); pg.evaluate("window.__fgiBazaar.render()"); pg.click(".bz-card:nth-child(2) [data-v='1']")
    check("you can't trade what you don't have", "6519" not in have(pg) and pg.is_disabled(".bz-card:nth-child(2) [data-v='1']"))
    # Materials
    pg.click("#tab-materials"); pg.wait_for_timeout(200)
    check(f"the Materials page says a trade helps ({T(pg, '.bz-hint')})", "4 Saber Monument for 4 Caster Monument" in T(pg, ".bz-hint"))
    pg.click(".bz-hint .linkish"); pg.wait_for_timeout(200); check("and opens the Bazaar", pg.evaluate("!document.getElementById('view-bazaar').hidden"))
    # past midnight in Japan with the page still open
    pg.evaluate("window.__bzNow += 13 * 3600e3"); pg.click(".bz-card:nth-child(1) [data-v='1']"); h = have(pg)
    check("after midnight in Japan a press trades nothing and shows the new day", h["7101"] == 1 and "Sunday 3 January" in T(pg, "#bazaar .sec-head h3 small") and "0/5" in T(pg, ".bz-card:nth-child(1) .bz-step"))
    pg.close()

    pg = open_(b, data=None); check("as one file, without trades, it says where they come from", "needs the online version" in T(pg, ".bz-none")); pg.close()
    pg = open_(b, data={"at": "x", "days": [1, 2], "src": "javascript:alert(1)"}); check("a broken copy opens, and its link stays the official site", pg.get_attribute(".bz-none a", "href").startswith("https://news.fate-go.jp/")); pg.close()

    pg = open_(b, size=(390, 844), has_touch=True, is_mobile=True, color_scheme="dark"); pg.wait_for_timeout(200)
    check("a phone doesn't scroll sideways", pg.evaluate("document.documentElement.scrollWidth <= innerWidth + 1"))
    check("the + and − are big enough to tap", pg.evaluate("[...document.querySelectorAll('.bz-step button')].every(b => b.offsetWidth >= 44)"))
    pg.screenshot(path=f"{sp}/bazaar-phone.png", full_page=True); pg.close()
    b.close()
print("errors:", errs); print("FAILED:" if fails else "ALL PASS", fails or "")
sys.exit(1 if fails or errs else 0)
