"""Mash's tutorial on the hosted site (0.91.0): the last step says what an account does and opens the sign-in window; an
account made there gets the list; on another device "I already have a list" brings it in; nothing is sent before signing in.

    python3 tests/api/test_hosted_tutorial.py
"""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import hosted
from playwright.sync_api import sync_playwright
fails, errs = [], []
def check(label, ok):
    print(("PASS " if ok else "FAIL ") + label, flush=True)
    if not ok: fails.append(label)
def new(b, base):
    x = b.new_context(viewport={"width": 1280, "height": 900}, reduced_motion="reduce"); g = x.new_page()
    x.route("**/*", lambda r: r.continue_() if r.request.url.startswith(base) else r.abort())
    g.on("pageerror", lambda e: errs.append(str(e))); g.on("console", lambda m: errs.append(m.text) if "Content Security Policy" in m.text else None)
    g.goto(base + "/"); g.wait_for_selector("#mash", state="visible"); g.wait_for_selector("#acct-btn"); return g
say = lambda g: g.locator(".msh-say").inner_text()
go = lambda g, v: (g.click(f'[data-action="msh-go"][data-v="{v}"]'), g.wait_for_timeout(400))
own = lambda g: g.evaluate("JSON.parse(localStorage.getItem('spirit-origin-list:v1') || '{\"servants\":[]}').servants.length")

def run(base):
    with sync_playwright() as p:
        b = p.chromium.launch(); a = new(b, base); sent = []
        a.on("request", lambda r: sent.append(r.url) if r.method != "GET" else None)
        go(a, "pick"); a.locator(".msh-sv").first.click(); a.wait_for_timeout(800); go(a, "summon")
        a.click('[data-action="msh-roll"]'); a.click("#summon .sm-done"); a.wait_for_timeout(600); go(a, "safe")
        check("the last step says what's true with an account and without one", "With an account it also syncs" in say(a) and "stays in this browser" in say(a))
        check(f"nothing was sent so far ({sent[:2]})", not sent and own(a) == 1)
        go(a, "signin"); a.wait_for_selector(".acct-panel"); a.click(".acct [data-acct-close].cep-x"); a.wait_for_timeout(300)
        check("closing the window without signing in comes back to the question", "One last thing" in say(a))
        go(a, "signin"); a.click('[data-action="acct-view"][data-v="signup"]'); a.fill("#acct-name", "Ritsuka"); a.fill("#acct-email", "ritsuka@example.test"); a.fill("#acct-pw", "correct horse battery")
        a.click('.acct-form button[type="submit"]'); a.wait_for_selector("#acct-code", timeout=20000); a.check("[data-acct-codeok]"); a.click('[data-action="acct-code-done"]'); a.wait_for_timeout(4000)
        a.click(".acct [data-acct-close].cep-x"); a.wait_for_timeout(500)
        check("with an account the tour ends on Home", a.evaluate("__fgiMash.get().step") is None and "This is Home" in say(a))
        d = new(b, base); go(d, "old"); go(d, "signin"); d.fill("#acct-email", "ritsuka@example.test"); d.fill("#acct-pw", "correct horse battery"); d.click('.acct-form button[type="submit"]'); d.wait_for_timeout(6000)
        check(f"on another device signing in brings the list, and the tour is over ({own(d)})", own(d) == 1 and d.evaluate("__fgiMash.get().step") is None)
        check(f"no errors ({errs[:2]})", not errs); b.close()

if __name__ == "__main__":
    with hosted.server(seeded=False) as (base, mport): run(base)
    print("ALL PASSED" if not fails else "FAILED %d: %s" % (len(fails), fails))
    sys.exit(1 if fails else 0)
