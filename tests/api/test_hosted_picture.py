"""Profile pictures on the hosted site (0.93.0): picking one in the account window (a servant, then a stage or costume),
where it shows (the menu, a friend's Friends page, after a reload), taking it off, and the letter when it doesn't load.

    python3 tests/api/test_hosted_picture.py
"""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import hosted
from test_api import Client, key_of
from playwright.sync_api import sync_playwright
FACE = os.path.join(hosted.ROOT, "tests", "fixtures", "ph_face.png")
SHOTS = os.path.join(hosted.ROOT, "build", "test-work"); os.makedirs(SHOTS, exist_ok=True)
fails, errs = [], []
def check(label, ok):
    print(("PASS " if ok else "FAIL ") + label, flush=True)
    if not ok: fails.append(label)
def new(b, base, name, faces=True, **kw):
    x = b.new_context(**dict({"viewport": {"width": 1280, "height": 900}, "reduced_motion": "reduce"}, **kw)); g = x.new_page()
    def route(r):
        u = r.request.url
        if u.startswith(base): r.continue_()
        elif faces and "/Faces/f_" in u: r.fulfill(path=FACE)
        else: r.abort()
    x.route("**/*", route); g.on("pageerror", lambda e: errs.append(str(e)))
    g.goto(base + "/"); g.wait_for_selector("#acct-btn", state="attached")
    g.evaluate("([n, k]) => fetch('/api/auth/login', {method: 'POST', headers: {'x-fgi': '1', 'content-type': 'application/json'}, body: JSON.stringify({email: n, key: k})})", [name + "@example.test", key_of(name + "@example.test", "correct horse battery")])
    g.reload(); g.wait_for_selector("#acct-btn.in", state="attached"); g.wait_for_timeout(1500); return g
pic = lambda g, sel: g.evaluate("s => { const i = document.querySelector(s + ' .acct-av img, ' + s + ' .fp-now img'); return i ? i.dataset.face : ''; }", sel)
# (the button is inside the sliding menu on a phone, so it's pressed from the page; the first sync may ask first)
def home(g): g.evaluate("document.getElementById('acct-btn').click()"); g.wait_for_selector(".acct-me", timeout=8000)

def run(base):
    C = {}
    for n in ("ritsuka", "gudako"):
        C[n] = Client(base); s, r, _ = C[n].post("/api/auth/signup", {"name": n.title(), "email": n + "@example.test", "key": key_of(n + "@example.test", "correct horse battery")}); C[n].me = r["user"]
    C["ritsuka"].post("/api/friends", {"to": "Gudako"}); C["gudako"].post("/api/friends", {"to": "Ritsuka"})
    with sync_playwright() as p:
        b = p.chromium.launch(); a = new(b, base, "ritsuka"); home(a)
        check("no picture yet: the name's first letter", a.locator(".acct-me .acct-av").inner_text() == "R" and pic(a, ".acct-me") == "")
        a.click('.acct-id .linkish[data-action="acct-face"]'); a.wait_for_selector(".fp-grid")
        n = a.locator(".fp-grid .fp-b").count()
        check(f"without a list, everyone's there ({n})", n > 300 and a.locator('[data-action="fp-save"]').is_disabled())
        a.fill("#fp-q", "artoria"); a.wait_for_timeout(400); few = a.locator(".fp-grid .fp-b").count()
        check(f"the search finds servants by name, nicknames too ({few})", 0 < few < 60)
        a.fill("#fp-q", "2"); a.wait_for_timeout(400); a.locator('.fp-grid [data-no="2"]').click()
        check("picking a servant offers their stages and costumes", a.locator(".fp-vars .fp-b").count() >= 4 and "Stage 1" in a.locator(".fp-now").inner_text())
        a.locator(".fp-vars .fp-b").nth(2).click(); f = a.evaluate("document.querySelector('.fp-vars [aria-pressed=true]').dataset.f")
        a.screenshot(path=os.path.join(SHOTS, "picture-pick.png"))
        check("nothing is saved before you say so", C["ritsuka"].post("/api/auth/login", {"email": "ritsuka@example.test", "key": key_of("ritsuka@example.test", "correct horse battery")})[1]["user"]["face"] == "")
        a.click('[data-action="fp-save"]'); a.wait_for_selector(".acct-me")
        check(f"saved: in the account window and the menu ({f})", f.endswith("2") and pic(a, ".acct-me") == f and pic(a, "#acct-btn") == f)
        a.reload(); a.wait_for_selector("#acct-btn.in .acct-av img", state="attached"); check("still there after a reload", pic(a, "#acct-btn") == f)
        g = new(b, base, "gudako"); g.click("#tab-friends"); g.wait_for_selector("#friends .fr-card")
        check("a friend sees it on their Friends page", pic(g, "#friends .fr-card") == f)
        off = new(b, base, "ritsuka", faces=False); off.wait_for_timeout(500)
        check("a picture that doesn't load leaves the letter", off.locator("#acct-btn .acct-av img").count() == 0 and off.locator("#acct-btn .acct-av").inner_text() == "R")
        ph = new(b, base, "ritsuka", viewport={"width": 390, "height": 844}, has_touch=True, is_mobile=True); home(ph)
        ph.click(".acct-pic"); ph.wait_for_selector(".fp-grid"); ph.wait_for_timeout(400)
        check("on a phone it fits, and the keyboard stays away", ph.evaluate("document.querySelector('.acct-body').scrollWidth <= document.querySelector('.acct-body').clientWidth && document.activeElement.id !== 'fp-q'"))
        check("the picture you have is the one marked", ph.locator('.fp-vars [aria-pressed="true"]').get_attribute("data-f") == f)
        ph.screenshot(path=os.path.join(SHOTS, "picture-phone.png"))
        home(a); a.click(".acct-pic"); a.click('[data-action="fp-none"]'); a.click('[data-action="fp-save"]'); a.wait_for_selector(".acct-me")
        check("taken off: the letter is back", pic(a, ".acct-me") == "" and pic(a, "#acct-btn") == "" and a.locator(".acct-me .acct-av").inner_text() == "R")
        check(f"no errors ({errs[:2]})", not errs); b.close()

if __name__ == "__main__":
    with hosted.server(seeded=False) as (base, mport): run(base)
    print("ALL PASSED" if not fails else "FAILED %d: %s" % (len(fails), fails))
    sys.exit(1 if fails else 0)
