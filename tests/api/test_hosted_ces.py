"""0.99.5: the Craft Essence collection on the hosted site, against a local copy of Cloudflare (tests/api/hosted.py): it
syncs to another device, a device that had an older version open when it came in doesn't write over it, and a browser
with a collection but no servants keeps it when it signs in.

    python3 tests/api/test_hosted_ces.py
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
kept = lambda pg: pg.evaluate(f"(JSON.parse(localStorage.getItem('{K}:ces') || '{{}}').c) || {{}}")
def add(pg, q, no, n=1):
    pg.fill("#ces [data-ces-q]", q); pg.wait_for_timeout(350)
    for _ in range(n): pg.click(f'#ces [data-ces-add="{no}"]')
def sync(pg): pg.evaluate("window.__fgiSync.now()"); pg.wait_for_timeout(1200)

with hosted.server(seeded=False) as (base, mock), sync_playwright() as p:
    c = Client(base); s, r, _ = c.post("/api/auth/signup", {"name": "Noyr", "email": EMAIL, "key": key_of(EMAIL, PW)})
    check(f"an account ({s})", s == 200)
    b = p.chromium.launch()
    c1, a = browser_ctx(b, roster=ROSTER); a.goto(base + "/#ces"); a.wait_for_timeout(1500)
    sign_in(a, EMAIL, PW); a.wait_for_timeout(3000); a.keyboard.press("Escape")
    add(a, "kaleidoscope", 34, 2); sync(a)
    c2, d = browser_ctx(b, roster=EMPTY); d.goto(base + "/#ces"); d.wait_for_timeout(1500)
    sign_in(d, EMAIL, PW); d.wait_for_timeout(4000)
    check(f"a second device gets the collection ({kept(d)})", kept(d) == {"34": [[0, 1, 2]]})

    # the second device had the version before this one when more came in: it counted the collection as seen, without keeping it
    add(a, "prisma cosmos", 40); sync(a)
    d.evaluate(f"""() => {{ const P = Object.getPrototypeOf(localStorage), k = '{K}:sync'; window.__fgiSync.now();
      return new Promise((r) => setTimeout(() => {{ const st = JSON.parse(localStorage.getItem(k)); delete st.ex; st.out = {{"extras/ces": 1}}; localStorage.setItem(k, JSON.stringify(st));
        const f = document.createElement('iframe'); document.body.append(f); f.contentWindow.localStorage.setItem('{K}:ces', JSON.stringify({{c: {{"41": [[1, 5, 1]]}}}})); f.remove(); r(); }}, 1200)); }}""")
    d.reload(); d.wait_for_timeout(4000)
    want = {"34": [[0, 1, 2]], "40": [[0, 1, 1]], "41": [[1, 5, 1]]}
    check(f"once updated it asks for what it missed, and keeps what was added there ({kept(d)})", kept(d) == want)
    check("and the page shows it without a reload", "You have 3 of" in d.locator(".ces-lead").inner_text())
    sync(a); check(f"the first device has all three too ({kept(a)})", kept(a) == want)
    n = []; d.on("request", lambda r: n.append(r.url) if "since=0" in r.url else None); d.reload(); d.wait_for_timeout(2500)
    check("it only asks once", not n)

    # a collection filled in before signing in, without any servants
    c3, e = browser_ctx(b, roster=EMPTY); e.goto(base + "/#ces"); e.wait_for_timeout(1500)
    add(e, "formal craft", 31); mine = kept(e)
    sign_in(e, EMAIL, PW); e.wait_for_timeout(5000)
    check(f"signing in with only a collection adds it to the account's ({kept(e)})", mine and kept(e) == dict(want, **mine) and e.evaluate(f"JSON.parse(localStorage.getItem('{K}')).servants.length") == 1)
    sync(a); check("everywhere", kept(a) == dict(want, **mine))
    b.close()
print("errors", errs)
print("ALL PASSED" if not fails and not errs else f"FAILED {len(fails)}: {fails} errors {errs}")
sys.exit(1 if fails or errs else 0)
