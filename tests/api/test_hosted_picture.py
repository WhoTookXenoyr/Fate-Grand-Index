"""Profile pictures on the hosted site (0.94.0): picking one in the account window (a servant, then a stage or costume),
where it shows (the menu, a friend's Friends page, after a reload), taking it off, and the letter when it doesn't load. And
one of your own (0.95.0): a file framed in the circle, pasted, or off a servant from the Workshop.

    python3 tests/api/test_hosted_picture.py
"""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import hosted
from test_api import Client, key_of
from PIL import Image
from playwright.sync_api import sync_playwright
FACE = os.path.join(hosted.ROOT, "tests", "fixtures", "ph_face.png")
ART = FACE.replace("ph_face", "ph_art")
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
        elif faces and ("/Faces/f_" in u or "/CharaGraph/" in u): r.fulfill(path=FACE if "/Faces/" in u else ART, headers={"access-control-allow-origin": "*"})
        else: r.abort()
    x.route("**/*", route); g.on("pageerror", lambda e: errs.append(str(e)))
    g.goto(base + "/"); g.wait_for_selector("#acct-btn", state="attached")
    g.evaluate("([n, k]) => fetch('/api/auth/login', {method: 'POST', headers: {'x-fgi': '1', 'content-type': 'application/json'}, body: JSON.stringify({email: n, key: k})})", [name + "@example.test", key_of(name + "@example.test", "correct horse battery")])
    g.reload(); g.wait_for_selector("#acct-btn.in", state="attached"); g.wait_for_timeout(1500); return g
# (the site's CSP has no 'unsafe-eval', so Playwright's wait_for_function can't poll a string there: it only passes when the
# picture has already loaded. Polled from here instead, as test_hosted_packs does)
def till(pg, js, ms=10000):
    for _ in range(ms // 100):
        if pg.evaluate(js): return True
        pg.wait_for_timeout(100)
    return False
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
        # ---------- 0.95.0: one of your own ----------
        two = os.path.join(SHOTS, "two.png"); im = Image.new("RGB", (800, 400), (255, 0, 0)); im.paste((0, 0, 255), (400, 0, 800, 400)); im.save(two)
        px = lambda g, sel: g.evaluate("""async s => { const i = document.querySelector(s); await (i.decode ? i.decode() : 0); const c = document.createElement('canvas'); c.width = c.height = 3; const x = c.getContext('2d'); x.drawImage(i, 0, 0, 3, 3); const d = x.getImageData(0, 0, 3, 3).data; return [3, 5].map(k => d[k * 4] > d[k * 4 + 2] ? 'red' : 'blue').join('-'); }""", sel)
        a.click(".acct-pic"); a.click('[data-action="fp-who"][data-v="own"]')
        check("Your own: a file button, and no search box", a.locator("[data-fp-file]").count() == 1 and not a.locator("#fp-q").is_visible())
        a.set_input_files("[data-fp-file]", {"name": "x.png", "mimeType": "image/png", "buffer": b"not a picture"}); a.wait_for_selector(".acct-err")
        check("a file that isn't a picture: it says so", "can't be opened" in a.locator(".acct-err").inner_text())
        a.set_input_files("[data-fp-file]", two); a.wait_for_selector(".fpc-c"); mid = px(a, ".fpc-c")
        c = a.locator(".fpc-c").bounding_box(); x, y = c["x"] + c["width"] / 2, c["y"] + c["height"] / 2
        a.mouse.move(x, y); a.mouse.down(); a.mouse.move(x - 400, y, steps=5); a.mouse.up(); right = px(a, ".fpc-c")
        check(f"framed: the middle first, dragged to its end, never past it ({mid}, {right})", mid == "red-blue" and right == "blue-blue" and a.evaluate("document.querySelector('.fpc-c').getContext('2d').getImageData(558, 280, 1, 1).data[3]") == 255)
        a.focus(".fpc-c"); [a.keyboard.press("ArrowLeft") for _ in range(12)]; a.fill("[data-fpc-z]", "2"); a.mouse.move(x, y); a.mouse.wheel(0, -200)
        check("the arrow keys, the slider and the wheel work", px(a, ".fpc-c") != "blue-blue" and float(a.input_value("[data-fpc-z]")) > 2)
        a.screenshot(path=os.path.join(SHOTS, "picture-own.png"))
        a.click('[data-action="fpc-save"]'); a.wait_for_selector(".acct-me"); f = pic(a, ".acct-me")
        sq = till(a, "(document.querySelector('#acct-btn .acct-av img') || {}).naturalWidth === 256")
        check(f"saved as a small square, in the menu too ({f[:12]})", sq and f.startswith("img_pfp") and pic(a, "#acct-btn") == f)
        a.click(".acct [data-acct-close].cep-x"); g.reload(); g.wait_for_selector("#friends .fr-card .acct-av img")
        check("a friend sees it", till(g, "(document.querySelector('#friends .fr-card .acct-av img') || {}).naturalWidth === 256") and pic(g, "#friends .fr-card") == f)
        # a Workshop servant's art, which is on another address
        a.evaluate("""() => { const k = 'spirit-origin-list:v1', v = JSON.parse(localStorage[k] || '{}'); v.servants = (v.servants || []).concat([{id: 'gogh', name: 'Zonnebloem', cls: 'Foreigner', rarity: 5, custom: true, order: 1, art: {1: 'https://static.atlasacademy.io/NA/CharaGraph/2500400/2500400a@1.png'}}]); localStorage[k] = JSON.stringify(v); }""")
        a.reload(); a.wait_for_selector("#acct-btn.in", state="attached"); a.wait_for_timeout(1500); home(a); a.click(".acct-pic"); a.wait_for_selector(".fp-up")
        check("the picture you have is your own, so that tab is open; the Workshop's servant is there", a.locator('[data-action="fp-pic"]').first.get_attribute("title") == "Zonnebloem")
        a.locator('[data-action="fp-pic"]').first.click(); a.wait_for_selector(".fpc-c"); a.click('[data-action="fpc-no"]'); a.wait_for_selector(".fp-up")
        a.locator('[data-action="fp-pic"]').first.click(); a.wait_for_selector(".fpc-c"); a.click('[data-action="fpc-save"]'); a.wait_for_selector(".acct-me"); f2 = pic(a, ".acct-me")
        check("picked, framed and saved", f2.startswith("img_pfp") and f2 != f)
        a.click(".acct-pic"); a.wait_for_selector(".fp-up")
        a.evaluate("""async () => { const c = document.createElement('canvas'); c.width = c.height = 50; const b = await new Promise(r => c.toBlob(r)), d = new DataTransfer(); d.items.add(new File([b], 'p.png', {type: 'image/png'})); document.body.dispatchEvent(new ClipboardEvent('paste', {clipboardData: d, bubbles: true, cancelable: true})); }""")
        a.wait_for_selector(".fpc-c"); check("a pasted picture opens too", True); a.click('[data-action="fpc-no"]')
        ph.reload(); ph.wait_for_selector("#acct-btn.in", state="attached"); ph.wait_for_timeout(1500)
        if ph.locator(".acct .acct-body").count(): ph.locator(".acct-body .btn.primary").first.click(); ph.wait_for_timeout(1500)
        home(ph); ph.click(".acct-pic"); ph.set_input_files("[data-fp-file]", two); ph.wait_for_selector(".fpc-c"); ph.screenshot(path=os.path.join(SHOTS, "picture-own-phone.png"))
        check("framing fits on a phone", ph.evaluate("(() => { const b = document.querySelector('.acct-body'), s = document.querySelector('[data-action=\"fpc-save\"]').getBoundingClientRect(); return b.scrollWidth <= b.clientWidth && s.bottom < innerHeight; })()"))
        check(f"no errors ({errs[:2]})", not errs); b.close()

if __name__ == "__main__":
    with hosted.server(seeded=False) as (base, mport): run(base)
    print("ALL PASSED" if not fails else "FAILED %d: %s" % (len(fails), fails))
    sys.exit(1 if fails else 0)
