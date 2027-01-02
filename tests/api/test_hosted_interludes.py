"""The Interludes and Rank Up Quests you've done on the hosted site, against a local copy of Cloudflare (tests/api/hosted.py):
they sync to another device both ways, and a browser with ticks of its own keeps them when it signs in.

    python3 tests/api/test_hosted_interludes.py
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
I1, R1 = 91100101, 94026514  # Altria Pendragon's first Interlude and first Rank Up Quest
ROSTER = {"servants": [{"id": "artoria", "name": "Altria Pendragon", "cls": "Saber", "rarity": 5, "level": 90, "bond": 5}], "parties": [], "guests": []}
EMPTY = {"servants": [], "parties": [], "guests": []}
done = lambda pg: pg.evaluate("window.__fgiInterludes.done()")
def sync(pg): pg.evaluate("window.__fgiSync.now()"); pg.wait_for_timeout(1200)

with hosted.server(seeded=False) as (base, mock), sync_playwright() as p:
    c = Client(base); s, r, _ = c.post("/api/auth/signup", {"name": "Noyr", "email": EMAIL, "key": key_of(EMAIL, PW)})
    check(f"an account ({s})", s == 200)
    b = p.chromium.launch()
    c1, a = browser_ctx(b, roster=ROSTER); a.goto(base + "/#interludes"); a.wait_for_selector("#interludes [data-iq]")
    sign_in(a, EMAIL, PW); a.wait_for_timeout(3000); a.keyboard.press("Escape")
    a.click(f'#interludes [data-iq="{I1}"]'); sync(a)
    c2, d = browser_ctx(b, roster=EMPTY); d.goto(base + "/#interludes"); d.wait_for_timeout(1500)
    d.evaluate("localStorage.setItem('spirit-origin-list:v1:squests', '[5]')")
    sign_in(d, EMAIL, PW); d.wait_for_timeout(4000)
    check(f"a second device gets the ticks and keeps its own ({done(d)})", done(d) == [5, I1])
    d.keyboard.press("Escape"); d.evaluate("location.hash = '#interludes'"); d.wait_for_selector(f'#interludes [data-iq="{R1}"]')
    d.click(f'#interludes [data-iq="{R1}"]'); sync(d); sync(a); a.wait_for_timeout(500)
    check(f"and what's ticked there comes back, and leaves the list here ({done(a)})", R1 in done(a) and a.locator(f'#interludes [data-iq="{R1}"]').count() == 0)
    b.close()
bad = [e for e in errs if "401" not in e]
print("errors", bad)
print("ALL PASSED" if not fails and not bad else f"FAILED {len(fails)}: {fails}"); sys.exit(1 if fails or bad else 0)
