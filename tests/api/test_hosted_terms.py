"""The terms of use on the hosted site (0.89.1): /terms opens for everyone, signed in or not, also with F/GI's service
worker running, fits a phone, and is linked from F/GI's footer, the sign-up window and Librorum's footer.

    python3 tests/api/test_hosted_terms.py
"""
import os, re, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import hosted
from playwright.sync_api import sync_playwright

fails = []
def check(label, ok):
    print(("PASS " if ok else "FAIL ") + label, flush=True)
    if not ok: fails.append(label)
launch = lambda p: p.chromium.launch(**({"executable_path": os.environ["CHROMIUM"]} if os.environ.get("CHROMIUM") else {}))
OUT = os.path.join(hosted.ROOT, "build", "test-work"); os.makedirs(OUT, exist_ok=True)

def run(base):
    with sync_playwright() as p:
        b = launch(p); x = b.new_context(viewport={"width": 1280, "height": 900}); g = x.new_page(); errs = []
        x.route("**/*", lambda r: r.continue_() if r.request.url.startswith(base) else r.abort())
        # (the welcome window of a first visit would lie over the buttons)
        x.add_init_script("localStorage.setItem('spirit-origin-list:v1:intro','1');localStorage.setItem('spirit-origin-list:v1:news','9.9.9');")
        g.on("pageerror", lambda e: errs.append(str(e))); g.on("console", lambda m: errs.append(m.text) if m.type == "error" and "ERR_FAILED" not in m.text else None)
        res = g.goto(base + "/terms"); csp = res.headers.get("content-security-policy", "")
        check(f"/terms opens without an account ({res.status}, {g.inner_text('h1')!r})", res.status == 200 and g.inner_text("h1") == "Terms of Use and Privacy Policy")
        check(f"with a policy of its own ({csp[:60]!r})", csp.startswith("default-src 'none'"))
        check(f"and no errors ({errs[:2]})", not errs)
        dead = g.evaluate("[...document.querySelectorAll('a[href^=\"#\"]')].map((a) => a.getAttribute('href').slice(1)).filter((i) => !document.getElementById(i))")
        check(f"its links to its own parts work ({dead})", not dead and g.locator("#privacy").count() == 1)
        g.screenshot(path=os.path.join(OUT, "terms.png"), full_page=True)
        g.emulate_media(color_scheme="dark"); g.set_viewport_size({"width": 360, "height": 780}); g.screenshot(path=os.path.join(OUT, "terms-phone.png"))
        check("nothing is wider than a phone", g.evaluate("document.documentElement.scrollWidth <= innerWidth")); g.set_viewport_size({"width": 1280, "height": 900})
        # F/GI: the footer, and the window where an account is made
        g.goto(base + "/"); g.evaluate("navigator.serviceWorker.ready.then(() => 1)"); g.wait_for_selector("#acct-btn"); g.wait_for_timeout(1200)
        a = g.locator(".site-foot a[href$='/terms']"); check(f"F/GI's footer links to it ({a.count()})", a.count() == 1 and a.get_attribute("href") == "https://fategrandindex.com/terms")
        g.click("#acct-btn"); g.wait_for_selector(".acct-panel")
        for v in ("signin", "signup"):
            g.click(f'.acct-seg [data-v="{v}"]'); a = g.locator(".acct-panel p a[href='/terms']")
            check(f"the {v} window says you agree to it", a.count() == 1 and a.is_visible())
        g.screenshot(path=os.path.join(OUT, "terms-signup.png"))
        check("the service worker is running", g.evaluate("!!navigator.serviceWorker.controller"))
        for path in ("/terms", "/terms#privacy", "/terms.html"):
            g.goto("about:blank"); g.goto(base + path); check(f"with it, {path} is still the terms ({g.title()[:28]!r})", g.locator("h1").inner_text() == "Terms of Use and Privacy Policy")
        b.close()
    with open(os.path.join(hosted.ROOT, "site", "librorum", "index.html"), encoding="utf-8") as f: foot = re.search(r"<footer.*?</footer>", f.read(), re.S).group(0)
    check("Librorum's footer says it's unofficial and links to it", "unofficial" in foot and 'href="https://fategrandindex.com/terms"' in foot)

if __name__ == "__main__":
    with hosted.server(seeded=False) as (base, mport): run(base)
    if fails: print(hosted.server.log[-2500:])
    print("ALL PASSED" if not fails else "FAILED %d: %s" % (len(fails), fails))
    sys.exit(1 if fails else 0)
