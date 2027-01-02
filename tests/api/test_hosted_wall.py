"""The wall of faces (97-wall.js) on the hosted site, against a local copy of Cloudflare (tests/api/hosted.py): servants added
and levelled many at a time sync to another device, Undo takes them off there too, and the rest of the roster stays as it was.

    python3 tests/api/test_hosted_wall.py
"""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import hosted
from test_api import Client, key_of
from test_hosted_ui import browser_ctx, sign_in, errs
from playwright.sync_api import sync_playwright

fails = []
def check(label, ok):
    print(("PASS " if ok else "FAIL ") + label, flush=True)
    if not ok: fails.append(label)
EMAIL, PW = "noyr@example.test", "correct horse battery"
K = "spirit-origin-list:v1"
MINE = {"id": "artoria", "name": "Altria Pendragon", "cls": "Saber", "rarity": 5, "level": 97, "npLevel": 3, "skills": [10, 9, 10], "hp": 14610, "atk": 12130, "bond": 11, "notes": "the first one", "order": 1}
roster = lambda pg: {s["id"]: s for s in pg.evaluate(f"JSON.parse(localStorage.getItem('{K}')).servants")}
def sync(pg): pg.evaluate("window.__fgiSync.now()"); pg.wait_for_timeout(2500)

with hosted.server(seeded=False) as (base, mock), sync_playwright() as p:
    c = Client(base); s, r, _ = c.post("/api/auth/signup", {"name": "Noyr", "email": EMAIL, "key": key_of(EMAIL, PW)})
    b = p.chromium.launch()
    _, a = browser_ctx(b, roster={"servants": [MINE], "parties": [], "guests": []}); a.goto(base + "/#servants"); a.wait_for_timeout(1500)
    sign_in(a, EMAIL, PW); a.wait_for_timeout(3000); a.keyboard.press("Escape"); mine = roster(a)["artoria"]
    _, d = browser_ctx(b, roster={"servants": [], "parties": [], "guests": []}); d.goto(base + "/#servants"); d.wait_for_timeout(1500)
    sign_in(d, EMAIL, PW); d.wait_for_timeout(3000); d.keyboard.press("Escape")
    check("two devices with the same roster", roster(d) == {"artoria": mine})
    a.click('#view-servants .toolbar [data-action="wl-open"]'); a.wait_for_timeout(600)
    for i in range(3): a.locator("#wall [data-wl='group']").nth(i).click()
    a.click('#wall [data-wl="add"]'); a.wait_for_timeout(600); n = len(roster(a)); sync(a); sync(d)
    check(f"all {n} are on the other device, {n - 1} of them new", n > 120 and roster(d) == roster(a) and roster(d)["artoria"] == mine)
    a.locator("#wall [data-wl='group']").first.click(); a.click('#wall [data-wl-v="lv"][data-v="max"]'); a.click('#wall [data-wl="apply"]'); a.wait_for_timeout(400); sync(a); sync(d)
    check("so are their levels", roster(d) == roster(a) and sum(s["level"] > 1 for s in roster(d).values()) > 30)
    a.click('#wall .wl-dock [data-wl="undo"]'); a.wait_for_timeout(300); a.click('#wall .wl-dock [data-wl="undo"]'); a.wait_for_timeout(300); sync(a); sync(d)
    check(f"and Undo ({len(roster(d))} left)", roster(a) == {"artoria": mine} and roster(d) == {"artoria": mine})
    b.close()
print("errors", errs)
print("ALL PASSED" if not fails and not errs else f"FAILED {len(fails)}: {fails} errors {errs}")
sys.exit(1 if fails or errs else 0)
