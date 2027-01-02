import os
# 0.99.6: Plans for the upcoming banners (91-banner-plans.js): in the Saint Quartz planner, in the calendar file, and a Guest's next
# banners on their page. The clock is set to the day of the data (as in test_93), so new data doesn't change what's checked.
import sys, json, re
from playwright.sync_api import sync_playwright
sp = sys.argv[1]; URL = os.environ.get("FGI_URL") or "file://" + sp
SEEDED = f"{URL}/_seeded.html"; D = 86400
errs, fails = [], []
def check(label, ok):
    print(("PASS " if ok else "FAIL ") + label)
    if not ok: fails.append(label)
INIT = "if(!localStorage.getItem('t94')){localStorage.setItem('t94','1');localStorage.setItem('spirit-origin-list:v1:intro','1');localStorage.setItem('spirit-origin-list:v1:news','9.9.9');localStorage.setItem('spirit-origin-list:v1:statsync','1');LIVE}"
LIVE = "localStorage.setItem('spirit-origin-list:v1:live', JSON.stringify({on: true}))"
Q, B, P, T = "window.__fgiQuartz", "window.__fgiBanners", "window.__fgiPlans", "#summoning .qp"
with sync_playwright() as p:
    b = p.chromium.launch()
    def page(live=False, **kw):
        pg = b.new_context(viewport=kw or {"width": 1280, "height": 900}).new_page(); pg.add_init_script(INIT.replace("LIVE", LIVE if live else ""))
        pg.on("pageerror", lambda e: errs.append(str(e))); pg.route("https://**", lambda r: r.abort()); return pg
    pg = page(); pg.goto(SEEDED + "#summon"); pg.wait_for_timeout(1300)
    data = pg.evaluate(f"{B}.data()"); now = data["at"] * D; C = data["c"]
    pg.evaluate(f"{B}.setNow({now})"); pg.click('#bn-mode [data-v="1"]'); pg.click('#bn-mode [data-v="0"]')
    L = pg.evaluate(f"{B}.list()"); key = lambda i: f"j:{C[i]['s']}-{C[i].get('i', 0)}"

    # ---------- the planner ----------
    labels = pg.evaluate(f"Array.from(document.querySelectorAll('{T} select[data-qp=t] optgroup')).map((g) => [g.label, g.querySelectorAll('option').length])")
    check(f"the planner lists every upcoming banner ({labels}, {len(L)})", ["Upcoming banners", len(L)] in labels)
    check("their ids are all different", len({key(i) for i in range(len(C))}) == len(C))
    # a campaign with a servant who comes days after it starts
    X = next(x for x in L if x["s"] > now + 5 * D and not x["sure"] and any(r[0] >= 3 and len(r[2]) == 1 and sum(r[2][0] in q[2] for q in C[x["i"]]["b"]) == 1 for r in C[x["i"]]["b"]))
    bs = C[X["i"]]["b"]; row = next(r for r in bs if r[0] >= 3 and len(r[2]) == 1 and sum(r[2][0] in q[2] for q in bs) == 1)
    pg.select_option(f'{T} select[data-qp="t"]', key(X["i"])); pg.select_option(f'{T} select[data-qp="who"]', str(row[2][0]))
    for k, v in (("sq", "300"), ("week", "70")): pg.fill(f'{T} input[data-qp="{k}"]', v)
    c = pg.evaluate(f"{Q}.calc()"); days = (X["s"] + row[0] * D - now) / D
    check(f"each servant has their own day ({days} days, {c['days']})", abs(c["days"] - days) < 0.01 and c["sq"] == 300 + int(70 * days / 7))
    txt = pg.inner_text(f"{T} [data-qp-out]")
    check("and it says the day is an estimate", "is expected around" in txt and "NA hasn't announced it" in txt and X["n"] in txt)
    two = None
    for t in pg.evaluate(f"{Q}.targets()"):
        two = two or next(((t["k"], y) for y in t["ft"] if t.get("around") and y["share"] > 1), None)
    pg.select_option(f'{T} select[data-qp="t"]', two[0]); pg.select_option(f'{T} select[data-qp="who"]', str(two[1]["no"])); c = pg.evaluate(f"{Q}.calc()")
    check("servants on the same rate-up share it, without the guarantee", abs(c["p"] - {5: .008, 4: .015, 3: .04}[c["r"]] / two[1]["share"]) < 1e-9 and c["pity"] == 0)
    guests = pg.evaluate(f"{Q}.targets().filter((t) => t.around && t.ft.some((y) => y.guest)).map((t) => [t.k, t.ft[0].guest])")
    check(f"your Guests come first in who you want ({len(guests)})", guests and all(g[1] for g in guests))
    # from the Upcoming banners
    pg.click('#bn-mode [data-v="1"]'); pg.locator(f'.bn-c[data-i="{X["i"]}"] .bn-h').click(); pg.locator(f'.bn-c[data-i="{X["i"]}"] [data-action="bp-plan"]').click()
    check("Plan quartz for this opens the planner on it", pg.locator(T).is_visible() and pg.input_value(f'{T} select[data-qp="t"]') == key(X["i"]))

    # ---------- a Guest's page ----------
    on = {n for x in L for n in x["who"]}
    pg.goto(SEEDED + "#servants"); pg.wait_for_timeout(1000); pg.evaluate(f"{B}.setNow({now})")
    ids = pg.evaluate(f"{P}.guests()")
    g = next((x for x in ids if x[1] in on), None); print("guests:", ids[:6])
    check("a Guest in the test list has a banner coming", bool(g))
    if g:
        pg.evaluate(f"{P}.open", g[0]); pg.wait_for_timeout(300)
        bx = pg.locator("#dossier .bp-next"); nx = pg.evaluate(f"{P}.next({g[1]})")
        want = min(x["s"] + min(r[0] for r in C[x["i"]]["b"] if g[1] in r[2]) * D for x in L if g[1] in x["who"])
        check(f"their page says when the next one is ({bx.inner_text()[:90]!r})", bx.is_visible() and nx[0]["s"] == want and "Around" in bx.inner_text() and bx.locator("li").count() == min(3, len(nx)))
        check("with the chance, since the planner knows what you have", bx.locator(".bp-ch").count() == 1 and "%" in bx.locator(".bp-ch").inner_text())
        ch = bx.locator(".bp-ch b").inner_text()
        with pg.expect_download() as dl: bx.locator('[data-action="bp-cal"]').first.click()
        ics = open(dl.value.path(), encoding="utf-8", newline="").read(); un = ics.replace("\r\n ", "")
        check("Add to calendar gives whole days, without a reminder for an end nobody knows", ics.count("BEGIN:VEVENT") == 1 and re.search(r"DTSTART;VALUE=DATE:\d{8}\r\n", un) and "(expected)" in un and "VALARM" not in un and "Your Guests: " in un)
        bx.locator('[data-action="bp-plan"]').first.click(); pg.wait_for_timeout(200)
        c = pg.evaluate(f"{Q}.calc()")
        check("Plan quartz opens the planner on that banner and that servant", pg.locator(T).is_visible() and c["T"]["k"] == nx[0]["k"] and c["who"]["no"] == g[1])
        check("with the same chance", ch in pg.inner_text(f"{T} .qp-ch"))
        pg.evaluate(f"{P}.open", "cu-chulainn-alter")
        check("a servant you have doesn't get the box", pg.locator("#dossier .bp-next").count() == 0)

    # ---------- NA lists it: its own banner takes over ----------
    lv = page(live=True); lv.goto(SEEDED + "#summon"); lv.wait_for_timeout(1300)
    real = lv.evaluate("Date.now() / 1000"); lv.evaluate(f"{B}.setNow(null)")
    LL = [x for x in lv.evaluate(f"{B}.list()") if x["s"] > real + 12 * D and not x["sure"]]
    X = next((x for x in LL if len(C[x["i"]]["b"]) > 1), None)
    if X:
        r = C[X["i"]]["b"][0]; no = r[2][0]; k = key(X["i"]); uid = f"fgi-banner-{k[2:]}@"
        lv.evaluate(f"{P}.plan('{k}', {no})"); lv.evaluate("(k) => localStorage.setItem('spirit-origin-list:v1:calendar', JSON.stringify({on: [k]}))", k)
        was = lv.evaluate(f"{P}.cal().find((x) => x.key === '{k}')")
        at = X["s"] + r[0] * D + 2 * D
        ft = [{"n": f"s{n}", "r": 5, "no": n} for n in r[2]]
        lv.evaluate(f"{P}.live", [{"id": 999001, "n": "NA's own", "t": "", "s": at, "e": at + 5 * D, "ft": ft, "sub": []}])
        c = lv.evaluate(f"{Q}.calc()")
        check("once NA lists the rate-up, the plan goes on with NA's day", c["T"]["k"].startswith("b:999001") and abs(c["at"] - at) < 1 and str(c["who"]["no"]) == str(no))
        nx = [x for x in lv.evaluate(f"{P}.next({no})")]
        check("and it isn't there twice", sum(abs(x["s"] - at) < 11 * D and x["n"] in ("NA's own", X["n"]) for x in nx) == 1)
        cal = lv.evaluate(f"{P}.cal().find((x) => x.key === '{k}')")
        check("in the calendar it keeps its id and moves to the real day", was["est"] and not cal["est"] and cal["uid"] == was["uid"] and cal["s"] == X["s"] + 2 * D and uid in lv.evaluate(f"window.__fgiCal.ics({P}.cal().filter((x) => x.key === '{k}'))"))
    else: check("a campaign to come is in the data", not LL)

    # ---------- Home's calendar list ----------
    lv.evaluate("localStorage.removeItem('spirit-origin-list:v1:calendar')"); lv.goto(SEEDED + "#home"); lv.wait_for_selector("#home .cal-btn", timeout=20000); lv.locator("#home .cal-btn").click(); lv.wait_for_timeout(300)
    boxes = lv.locator("#home .cal-more input")
    check(f"Add to calendar has the upcoming banners, unticked ({boxes.count()})", boxes.count() > 10 and lv.locator("#home .cal-more input:checked").count() == 0)
    lv.locator("#home .cal-more summary").click(); boxes.nth(0).check()
    lv.locator('#home [data-action="cal-mine"]').click(); lv.wait_for_timeout(200)
    n = lv.locator("#home .cal-more input:checked").count(); mine = lv.evaluate(f"{P}.cal().filter((x) => x.mine.length).length")
    check(f"one button ticks those with your Guests, and the list stays open ({n}, {mine})", mine <= n <= mine + 1 and lv.locator("#home .cal-more").get_attribute("open") is not None)
    check("the button counts them", str(lv.evaluate(f"{P}.picked()")) in lv.inner_text('#home [data-action="cal-get"]'))
    if os.environ.get("SHOT"): lv.locator("#home .cal").screenshot(path=os.environ["SHOT"] + "/cal.png")

    # a phone
    ph = page(width=390, height=844); ph.goto(SEEDED + "#servants"); ph.wait_for_timeout(1000); ph.evaluate(f"{B}.setNow({now})")
    if g:
        ph.evaluate(f"{P}.open", g[0]); ph.wait_for_timeout(300)
        check("no sideways scrolling on a phone", ph.evaluate("document.documentElement.scrollWidth <= innerWidth && document.querySelector('.bp-next').scrollWidth <= document.querySelector('.bp-next').clientWidth + 1"))
        if os.environ.get("SHOT"):
            ph.locator("#dossier .wish-banner").screenshot(path=os.environ["SHOT"] + "/phone.png")
            pg.evaluate(f"{P}.open", g[0]); pg.wait_for_timeout(300); pg.locator("#dossier .bp-next").scroll_into_view_if_needed(); pg.screenshot(path=os.environ["SHOT"] + "/guest.png")
            pg.locator('#dossier [data-action="bp-plan"]').first.click(); pg.wait_for_timeout(300); pg.locator(T).screenshot(path=os.environ["SHOT"] + "/planner.png")
    b.close()
print("errors:", errs)
sys.exit(1 if fails or errs else 0)
