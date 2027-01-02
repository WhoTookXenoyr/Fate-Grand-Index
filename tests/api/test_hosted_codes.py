"""Command Codes you have and costumes you ticked, on the hosted site against a local copy of Cloudflare (tests/api/hosted.py):
they sync to another device, and a browser with some of its own adds them to the account's when it signs in.

    python3 tests/api/test_hosted_codes.py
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
ROSTER = {"servants": [{"id": "artoria", "name": "Altria Pendragon", "cls": "Saber", "rarity": 5, "level": 90}], "parties": [], "guests": []}
EMPTY = {"servants": [], "parties": [], "guests": []}
codes = lambda pg: pg.evaluate(f"(JSON.parse(localStorage.getItem('{K}:cc') || '{{}}').o) || {{}}")
cos = lambda pg: pg.evaluate("__fgiCostumes.have()")
def sync(pg): pg.evaluate("window.__fgiSync.now()"); pg.wait_for_timeout(1200)
def go(pg, h): pg.evaluate(f"location.hash = '#{h}'"); pg.wait_for_timeout(600)

with hosted.server(seeded=False) as (base, mock), sync_playwright() as p:
    c = Client(base); s, r, _ = c.post("/api/auth/signup", {"name": "Noyr", "email": EMAIL, "key": key_of(EMAIL, PW)})
    check(f"an account ({s})", s == 200)
    b = p.chromium.launch()
    c1, a = browser_ctx(b, roster=ROSTER); a.goto(base + "/#codes"); a.wait_for_timeout(1500)
    sign_in(a, EMAIL, PW); a.wait_for_timeout(3000); a.keyboard.press("Escape")
    a.click('#codes [data-ccp-add="1"]'); a.click('#codes [data-ccp-add="1"]'); go(a, "costumes"); a.click('#costumes [data-cst-tick="800130"]'); sync(a)
    c2, d = browser_ctx(b, roster=EMPTY); d.goto(base + "/#codes"); d.wait_for_timeout(1500)
    d.click('#codes [data-ccp-add="3"]'); go(d, "costumes"); d.click('#costumes [data-cst-tick="800140"]')
    sign_in(d, EMAIL, PW); d.wait_for_timeout(4500)
    check(f"a browser with its own adds them to the account's ({codes(d)}, {cos(d)})", codes(d) == {"1": 2, "3": 1} and cos(d) == [800130, 800140])
    sync(d); sync(a)
    check(f"the first device gets them, and its page shows it without a reload ({codes(a)}, {cos(a)})", codes(a) == {"1": 2, "3": 1} and cos(a) == [800130, 800140] and "You have 2 of" in a.locator("#costumes .ces-lead").inner_text())
    a.click('#costumes [data-cst-tick="800130"]'); sync(a); sync(d)
    check(f"a tick taken back is gone there too ({cos(d)})", cos(d) == [800140])
    b.close()
print("errors", errs)
print("ALL PASSED" if not fails and not errs else f"FAILED {len(fails)}: {fails} errors {errs}")
sys.exit(1 if fails or errs else 0)
