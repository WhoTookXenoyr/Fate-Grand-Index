import importlib.util, io, os, re, sys
# Fate/Grand Librorum's stories of our own: the shelf on the Story page, a story's page, and the scripts themselves.
# The game's pictures are answered with an empty one and its sounds with nothing, as no suite needs the internet.
from PIL import Image
from playwright.sync_api import sync_playwright
sp = sys.argv[1]; ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); OWN = os.path.join(ROOT, "librorum", "own")
errs, fails = [], []; FREE = {"access-control-allow-origin": "*"}; pic = io.BytesIO(); Image.new("RGBA", (1024, 1280)).save(pic, "PNG"); BLANK = pic.getvalue()
def check(label, ok):
    print(("PASS " if ok else "FAIL ") + label)
    if not ok: fails.append(label)
spec = importlib.util.spec_from_file_location("librorum_build", os.path.join(ROOT, "librorum", "build.py")); lib = importlib.util.module_from_spec(spec); spec.loader.exec_module(lib)
with open(f"{sp}/librorum_own.html", "w", encoding="utf-8", newline="") as f: f.write(lib.single())
# the scripts, on paper
js, more = (open(os.path.join(ROOT, "librorum", "src", n), encoding="utf-8").read() for n in ("own.js", "own2.js"))  # own2.js: the moments of "August"
for d in sorted(f"{x}/{f}" for x in os.listdir(OWN) if os.path.isdir(os.path.join(OWN, x)) for f in os.listdir(os.path.join(OWN, x)) if f.endswith(".txt")):
    s = open(os.path.join(OWN, d), encoding="utf-8").read(); sets = set(re.findall(r"^\[charaSet (\w+) ", s, re.M))
    used = set(re.findall(r"^\[chara(?:Talk|Face|Fadein|Fadeout|Put|Move) (\w+)", s, re.M)) | set(re.findall(r"^＠(\w)：", s, re.M))
    used -= {"on", "off"}  # [charaTalk on] is about everybody, not somebody
    check(f"{d}: everybody on stage was introduced ({sorted(used - sets)})", used and used <= sets)
    own = set(re.findall(r"^\[(?:se\w*|scene) (own_\w+)", s, re.M)); check(f"{d}: its own sounds and places are listed ({sorted(o for o in own if o + ':' not in js)})", all(o + ":" in js for o in own))
    fx = set(re.findall(r"Effect\w* bit_talk_(own_[a-z]+)", s, re.I)); check(f"{d}: its own moments are drawn ({sorted(fx)})", all(f"/{o}/" in js + more for o in fx))
    marks = set(re.findall(r"^\[label (\w+)\]", s, re.M)); check(f"{d}: every branch has a label", set(re.findall(r"^\[branch (\w+)", s, re.M)) <= marks)
    check(f"{d}: it ends, and has as many questions as closings", s.rstrip().endswith("[end]") and len(re.findall(r"^？1：", s, re.M)) == len(re.findall(r"^？！", s, re.M)))
LOOK = "(() => { const l = window.__h.look(); return {w: l.waiting || l.typing, c: l.choice, o: l.over, f: l.figs.map((x) => x.id), fx: l.fx.map((x) => x.name), who: l.who}; })()"
with sync_playwright() as p:
    b = p.chromium.launch(); x = b.new_context(viewport={"width": 1280, "height": 720}); pg = x.new_page()
    pg.on("pageerror", lambda e: errs.append(str(e)))
    pg.route("**/*", lambda r: r.continue_() if r.request.url.startswith(("file:", "data:")) else r.fulfill(body=BLANK, content_type="image/png", headers=FREE) if r.request.url.endswith(".png") else r.fulfill(status=404, body="", headers=FREE))
    pg.add_init_script("let F; Object.defineProperty(window, 'FGL_READER', {get: () => F, set: (v) => { const o = v.open; v.open = (a) => (window.__a = a, window.__h = o(a)); F = v; }})")
    pg.goto(f"file://{sp}/librorum_own.html#/story"); pg.wait_for_selector(".chs .own img")
    check("the shelf stands under the game's chapters", pg.evaluate("[...document.querySelectorAll('h2.part')].pop().textContent") == "Stories of our own" and pg.evaluate("document.querySelector('.own img').decode().then(() => 1)") == 1)
    pg.click(".chs h3 a[href='#/own/zero-percent']"); pg.wait_for_selector("[data-own]")
    check("a story has its page, and Story stays lit in the menu", pg.inner_text("h1") == "Zero Percent" and pg.locator("[data-nav=story][aria-current=page]").count() == 1 and "Start reading" in pg.inner_text(".acts"))
    def line():
        for _ in range(200):
            l = pg.evaluate(LOOK)
            if pg.evaluate("window.__h.look().waiting") or l["c"] or l["o"]: return l
            pg.keyboard.press("Space"); pg.wait_for_timeout(60)
        return pg.evaluate(LOOK)
    pg.click("[data-own]"); pg.wait_for_function("window.__h"); line(); pg.keyboard.press("Space"); pg.wait_for_selector("#reader [data-p]", timeout=15000); pg.wait_for_timeout(800); pg.locator("#reader [data-p]").nth(1).click(); pg.wait_for_timeout(500); l = line()
    check(f"it plays, and the answer counts ({l})", "somebody wrote" in pg.inner_text("#reader"))
    pg.locator("#reader").get_by_role("button", name="Close").click(); pg.wait_for_selector("[data-anew]")
    check("it remembers where you stopped", "Go on" in pg.inner_text(".acts")); pg.goto("about:blank"); pg.goto(f"file://{sp}/librorum_own.html#/own/zero-percent"); pg.click("[data-own]"); pg.wait_for_function("window.__h"); l = line()
    check("also after a reload", l["w"] and "somebody wrote" in pg.inner_text("#reader"))
    # most of the way there at once, or this takes two minutes; the reader goes through every line before that one itself
    pg.locator("#reader").get_by_role("button", name="Close").click(); pg.evaluate("(() => { const s = JSON.parse(localStorage.getItem('fgl:v1')); s.spot['own-zero-percent'] = {...s.spot['own-zero-percent'], n: 55}; localStorage.setItem('fgl:v1', JSON.stringify(s)); })()")
    pg.goto("about:blank"); pg.goto(f"file://{sp}/librorum_own.html#/own/zero-percent"); pg.click("[data-own]"); pg.wait_for_function("window.__h"); seen, figs = set(), set()
    for _ in range(140):
        l = pg.wait_for_function(f"(() => {{ const l = {LOOK}; return l.w || l.c || l.o ? l : null; }})()", timeout=30000).json_value(); seen.update(l["fx"]); figs.update(l["f"])
        if l["o"]: break
        if l["c"]: pg.wait_for_timeout(350); pg.locator("#reader [data-p]").first.click(); pg.wait_for_timeout(250)
        else: pg.locator("#reader").get_by_role("button", name="Next").first.click(force=True); pg.wait_for_timeout(60)
    check(f"with Next you get through to the end ({l['o']}, {len(seen)} moments)", l["o"] and "990530201" in figs and any("own_water" in n for n in seen))
    pg.screenshot(path=f"{sp}/librorum_own_end.png"); pg.locator("#reader .end button").first.click(); pg.wait_for_timeout(400)
    check(f"and then it's read ({pg.inner_text('.acts')!r})", "Read it again" in pg.inner_text(".acts"))
    # what it draws itself: something is there, and the flower has its reflection only in the ending
    px = pg.evaluate("""() => { const c = document.createElement("canvas"); c.width = 1344; c.height = 628; const g = c.getContext("2d"); const at = (k, t, sec) => { g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, 1344, 628); g.setTransform(1, 0, 0, 1, 672, 314); FGL_MOMENTS.draw[k](g, t, {sec: sec, r: () => .5, name: "bit_talk_own_water2"}); let up = 0, low = 0; const d = g.getImageData(250, 0, 340, 628).data; for (let i = 0; i < d.length; i += 4) if (d[i] > 120 && d[i] > d[i + 2] * 1.8) (Math.floor(i / 4 / 340) < 410 ? up++ : low++); g.setTransform(1, 0, 0, 1, 0, 0); return [up, low, g.getImageData(672, 600, 1, 1).data[3]]; }; return [at("ownOpeningCard", 9, 11), at("ownEndingCard", 8, 12), at("ownWater", 6, 1e9), at("ownPercent", 5, 7.4)]; }""")
    check(f"the sunflower has no reflection in the opening, and has one in the ending ({px})", px[0][0] > 3000 and px[0][1] < 500 and px[1][1] > 5000 and px[2][2] > 60 and px[3][2] > 60)
    # August: a story with a map. A section that is read brings the next place, and other water
    pg.evaluate("location.hash = '#/own/august'"); pg.wait_for_selector(".map .pin span"); MAP = "[document.querySelectorAll('.pin').length, document.querySelector('.mi').src.length, document.querySelectorAll('.mi.gone').length, document.querySelectorAll('.fog').length]"; m0 = pg.evaluate(MAP)
    pg.click(".hd [data-read]"); pg.wait_for_function("window.__h.look().waiting || window.__h.look().typing", timeout=30000); pg.locator("#reader").get_by_role("button", name="Close").click(); pg.wait_for_selector(".hd [data-read]"); check("a section you're in can be continued", "Continue with section 1" in pg.inner_text(".acts"))
    pg.click(".hd [data-read]"); pg.wait_for_selector("#reader"); pg.evaluate("window.__a.onScene(0)"); pg.locator("#reader").get_by_role("button", name="Close").click(); pg.wait_for_selector(".hd [data-read]")
    if not pg.locator(".qb .pts button").count(): pg.locator(".map .pin").first.evaluate("(b) => (b.matches('button') ? b : b.querySelector('button') || b).click()")
    pg.wait_for_selector(".qb .pts button", state="attached"); check(f"every section has its arrows, the first is gold once you've read it ({pg.evaluate('[...document.querySelectorAll(`.qb .pts button`)].map((b) => b.className)')})", pg.locator(".qb .pts button").count() == 3 and pg.locator(".qb .pts .ok, .qb .pts .at").count() >= 1)
    pg.click(".hd [data-read]"); pg.wait_for_selector("#reader"); pg.evaluate("window.__a.onDone(true)"); pg.locator("#reader").get_by_role("button", name="Close").click(); pg.wait_for_timeout(400); m1 = pg.evaluate(MAP)
    check(f"the first section read: a second place, and the water of before fades ({m0} {m1})", m0[0] == 1 and m1[0] == 2 and m0[1] != m1[1] and m0[2:] == [0, 0] and m1[2:] == [1, 0] and "section 2" in pg.inner_text(".acts"))
    pg.click("[data-anew]"); pg.wait_for_timeout(200); check("from the beginning: the water is back", pg.evaluate(MAP)[:2] == m0[:2] and "Start with section 1" in pg.inner_text(".acts"))
    for w in (390, 768):
        pg.set_viewport_size({"width": w, "height": 844})
        for h in ("#/story", "#/own/zero-percent", "#/own/august"): pg.evaluate("(h) => { location.hash = h; }", h); pg.wait_for_timeout(250); check(f"{h} fits {w} pixels", pg.evaluate("document.documentElement.scrollWidth <= innerWidth"))
    pg.evaluate("location.hash = '#/own/nothing'"); pg.wait_for_timeout(200); check("an address that isn't a story says so", pg.locator("[data-own]").count() == 0 and pg.locator("main h1").count() == 1)
    b.close()
check(f"no errors on the page ({errs[:3]})", not errs)
sys.exit(1 if fails else 0)
