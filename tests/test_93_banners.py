import os
# 0.99.1: Upcoming banners on the Summoning page (90-banners.js, src/data/banners.json from tools/fetch_banners.py): JP's
# summoning campaigns NA hasn't had, by the month NA should get them. The estimates are in the data; NA's own data or the
# wiki replaces one with the real date. The clock is set to the day of the data, so new data doesn't change what's checked.
import sys, json
from playwright.sync_api import sync_playwright
sp = sys.argv[1]; URL = os.environ.get("FGI_URL") or "file://" + sp
SEEDED = f"{URL}/_seeded.html"
errs, fails = [], []
def check(label, ok):
    print(("PASS " if ok else "FAIL ") + label)
    if not ok: fails.append(label)
INIT = "localStorage.setItem('spirit-origin-list:v1:intro','1');localStorage.setItem('spirit-origin-list:v1:news','9.9.9');localStorage.setItem('spirit-origin-list:v1:statsync','1')"
B = "window.__fgiBanners"
with sync_playwright() as p:
    b = p.chromium.launch()
    pg = b.new_context(viewport={"width": 1280, "height": 900}).new_page(); pg.add_init_script(INIT); pg.on("pageerror", lambda e: errs.append(str(e)))
    pg.route("https://**", lambda r: r.abort())
    pg.goto(SEEDED + "#summon"); pg.wait_for_timeout(1500)
    check("the Summoning page opens on the simulator, with the switch above it", pg.locator("#bn-mode").is_visible() and pg.locator(".smh").is_visible() and pg.locator(".bn").count() == 0)
    pg.click('#bn-mode [data-v="1"]')
    D = pg.evaluate(f"{B}.data()"); now = D["at"] * 86400
    pg.evaluate(f"{B}.setNow({now})"); L = pg.evaluate(f"{B}.list()")
    check("Upcoming banners takes the simulator's place", pg.locator(".bn").is_visible() and pg.locator(".smh").count() == 0)
    check(f"every campaign is there once ({len(L)})", len(L) >= 20 and pg.locator(".bn-c").count() == len(L))
    check("soonest first", [x["s"] for x in L] == sorted(x["s"] for x in L))
    check("every campaign has its servants", all(x["who"] for x in L))
    check("estimates say around", pg.locator(".bn-c:not(.sure) .bn-w i").count() == sum(not x["sure"] for x in L))
    nu = {int(k) for k in D["sv"]} & {n for x in L for n in x["who"]}
    no = next(n for x in L for n in x["who"] if n in nu); name = D["sv"][str(no)][0]
    pg.fill("[data-bn-q]", name); pg.wait_for_timeout(150)
    want = [x for x in L if any(name.lower() in D["sv"][str(n)][0].lower() for n in x["who"] if n in nu)]
    n = pg.locator(".bn-c").count()
    check(f"searching for {name} leaves their campaigns ({n})", len(want) <= n < len(L) and name in pg.locator(".bn-hit").first.inner_text())
    check("the search keeps the focus while typing", pg.evaluate("document.activeElement.dataset.bnQ != null"))
    pg.fill("[data-bn-q]", "zzzz"); check("nobody by that name says so", "No campaign" in pg.locator("#bn-results").inner_text())
    pg.fill("[data-bn-q]", ""); pg.click('[data-action="bn-show"][data-v="new"]')
    check("New servants shows the campaigns with one", pg.locator(".bn-c").count() == sum(bool(nu & set(x["who"])) for x in L) and pg.locator(".bn-c").count() == pg.locator(".bn-tag.nu").count())
    pg.click('[data-action="bn-show"][data-v="guests"]')
    check("Your Guests shows fewer than all, each with a Guest marked", pg.locator(".bn-c").count() < len(L) and pg.locator(".bn-c").count() == pg.locator(".bn-hit").count())
    pg.click('[data-action="bn-show"][data-v="all"]')
    big = max(L, key=lambda x: len(D["c"][x["i"]]["b"])); card = pg.locator(f'.bn-c[data-i="{big["i"]}"]')
    card.locator(".bn-h").click()
    check("opening a campaign shows who's on which days", card.locator(".bn-days").is_visible() and card.locator(".bn-h").get_attribute("aria-expanded") == "true" and card.locator(".bn-set").count() == 12)
    card.locator('[data-action="bn-all"]').click()
    check("Show more shows every rate-up", card.locator(".bn-set").count() == len(D["c"][big["i"]]["b"]))
    card.locator(".bn-h").click(); check("and it closes again", card.locator(".bn-o").count() == 0)
    # NA announces an event: its data has it with JP's id
    ev = next(x for x in L if x["ev"] and not x["sure"] and x["s"] > now + 5 * 86400); at = ev["s"] + 3 * 86400
    pg.evaluate(f"{B}.live([{{id: {ev['ev']}, k: 'event', n: 'x', s: {at}, e: {at + 9e5}, a: {at}, w: []}}])")
    got = lambda: next(x for x in pg.evaluate(f"{B}.list()") if x["i"] == ev["i"])
    check("an event only in NA's data, not announced yet, changes nothing", got()["s"] == ev["s"] and not got()["sure"])
    pg.evaluate(f"{B}.live([{{id: {ev['ev']}, k: 'event', n: 'x', s: {at}, e: {at + 9e5}, a: {now - 60}, w: []}}])")
    check("once NA announces it, its date is NA's", got()["s"] == at and got()["sure"] and "Announced" in pg.locator(f'.bn-c[data-i="{ev["i"]}"]').inner_text())
    pg.evaluate(f"{B}.live([])")
    wk = next(x for x in L if D["c"][x["i"]].get("k") == "ev" and nu & set(x["who"]) and not x["sure"] and x["s"] > now + 5 * 86400)
    s = D["sv"][str(next(n for n in wk["who"] if n in nu))]; at = wk["s"] - 2 * 86400
    pg.evaluate(f"{B}.wiki([{{n: 'x', s: {at}, e: {at + 9e5}, pick: [{{n: {json.dumps(s[0])}, c: {json.dumps(s[1])}, k: 'pickup'}}]}}])")
    check("or the wiki's, when it brings the same new servant", next(x for x in pg.evaluate(f"{B}.list()") if x["i"] == wk["i"])["s"] == at)
    pg.evaluate(f"{B}.wiki([])")
    pg.evaluate(f"{B}.setNow({L[0]['s'] + 15 * 86400})")
    check("an estimate that passed two weeks ago is gone", all(x["i"] != L[0]["i"] for x in pg.evaluate(f"{B}.list()")) or L[0]["sure"])
    pg.evaluate(f"{B}.setNow(null)")
    pg.click('#bn-mode [data-v="0"]'); check("Simulator goes back", pg.locator(".smh").is_visible() and pg.locator(".bn").count() == 0)
    # a phone
    ph = b.new_context(viewport={"width": 390, "height": 844}).new_page(); ph.add_init_script(INIT); ph.on("pageerror", lambda e: errs.append(str(e)))
    ph.route("https://**", lambda r: r.abort()); ph.goto(SEEDED + "#summon"); ph.wait_for_timeout(1200)
    ph.click('#bn-mode [data-v="1"]'); ph.evaluate(f"{B}.setNow({now})"); ph.locator(".bn-h").first.click(); ph.wait_for_timeout(200)
    check("no sideways scrolling on a phone", ph.evaluate("document.documentElement.scrollWidth <= innerWidth"))
    b.close()
print("errors:", errs)
sys.exit(1 if fails or errs else 0)
