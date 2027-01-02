# The site's page in pieces (tools/split.py): every part loads when it's first used and not before, a part that can't be
# fetched says so, the downloaded page still opens every page with nothing fetched, and the build stops on a part used wrongly.
import os, re, sys, tempfile
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, os.path.join(os.path.dirname(HERE), "tools"))
from playwright.sync_api import sync_playwright
import split
sp = sys.argv[1]; URL = os.environ.get("FGI_URL") or "file://" + sp
errs, fails = [], []
def check(label, ok):
    print(("PASS " if ok else "FAIL ") + label)
    if not ok: fails.append(label)

# ---------- the cutter ----------
def stops(js):
    try: split.parts(js); return ""
    except SystemExit as e: return str(e)
P = "// @part x: f\nfunction f() { return g(); }\nfunction g() {}\n// @end part\n"
check("a part's listed function can be called", not stops("f();\n" + P))
check("anything else of a part stops the build", "uses g" in stops("g();\n" + P))
check("so does changing one of its functions", "changes f" in stops("f = function () {};\n" + P))
check("so does a button only a part listens to", "data-action=\"go\"" in stops("h = '<b data-action=\"go\">';\n" + P.replace("g() {}", "g() { e.closest('[data-action=\"go\"]'); }")))
check("@after allows what only runs once it's here", not stops("// @after x: g\nif (1) g();\n" + P))
check("strings, comments, x.g and {g: 1} don't count", not stops("const a = 'g', b = `g ${1}`; // g\nb.g; ({g: 1});\n" + P))
JS = "const r = /[/\"'`]\\/\\/x/g, t = `a // b ${1 / 2 /* c */} /* d */`; // gone\n/* gone */\n  const u = \"// stays\", v = r / 2; /* Copyright me */\n"
check("slim() takes out comments and indents and nothing else", split.slim(JS) == "const r = /[/\"'`]\\/\\/x/g, t = `a // b ${1 / 2 } /* d */`;\nconst u = \"// stays\", v = r / 2; /* Copyright me */\n")

# (run.py's copy fetches every part at the start, for the other suites; here they load when they're used)
bare = lambda r: r.fulfill(body=r.fetch().text().replace("\nif (PARTS) Object.keys(PARTS).forEach((k) => partLoad(k));\n", "\n"), content_type="text/javascript")
ASK = "Object.fromEntries(Object.keys(PARTS).map((k) => [k, partHere(k)]))"
with sync_playwright() as p:
    br = p.chromium.launch()
    def page(path, lazy=True):
        ctx = br.new_context(viewport={"width": 1360, "height": 900}); pg = ctx.new_page(); pg.on("pageerror", lambda e: errs.append(str(e)[:200]))
        pg.route("https://**", lambda r: r.abort()); asked = []; pg.on("request", lambda r: asked.append(r.url.split("/app/")[-1]) if "/app/" in r.url else None)
        if lazy:
            pg.route("**/app/core-*.js", bare)
        pg.goto(path); pg.wait_for_timeout(1500); return ctx, pg, asked
    tab = lambda pg, t: (pg.evaluate("(t) => document.getElementById('tab-' + t).click()", t), pg.wait_for_timeout(700))
    pieces = os.path.getsize(os.path.join(sp, "_seeded.html")) < 1e6
    if pieces:
        ctx, pg, asked = page(f"{URL}/_seeded.html")
        check(f"Home needs no part ({[a for a in asked if a.startswith('part-')]})", not any(a.startswith("part-") for a in asked) and pg.locator(".hm-hello").count() == 1)
        check("the page, its styles and its data are files of their own", all(any(a.startswith(n) for a in asked) for n in ("core-", "atlas-", "styles-")) and len(pg.content()) < 3e6)
        here = lambda k: pg.evaluate(ASK)[k]
        def opens(k, label, do, ok):
            was = here(k); do(); pg.wait_for_timeout(1200); now = here(k); good = pg.evaluate(ok); check(f"{label}: its part loads then ({was}, {now}, {good})", not was and now and good)
        opens("battle", "Battle", lambda: tab(pg, "battle"), "document.querySelectorAll('#battle .bt-card').length > 2")
        opens("quests", "Quests", lambda: tab(pg, "quests"), "!!document.querySelector('#quests').childElementCount")
        tab(pg, "servants")
        opens("workshop", "the Workshop", lambda: pg.click(".ws-newbtn"), "!document.getElementById('ws').hidden && document.querySelectorAll('#ws button').length > 5")
        pg.keyboard.press("Escape"); pg.wait_for_timeout(400)
        check("and it closes again", pg.evaluate("document.getElementById('ws').hidden"))
        opens("wall", "the wall of faces", lambda: pg.click('#view-servants [data-action="wl-open"]'), "document.querySelectorAll('#wall .wl-t').length > 300")
        pg.keyboard.press("Escape"); pg.wait_for_timeout(400)
        opens("news", "What's new", lambda: pg.evaluate("document.querySelector('[data-action=\"news\"]').click()"), "document.querySelectorAll('.news-panel .cl-v').length > 50")
        pg.keyboard.press("Escape"); pg.wait_for_timeout(300)
        opens("storm", "a summon", lambda: pg.evaluate("void playSummon({_item: true, k: 's', r: 5, name: 'X', sub: '', art: '', logo: '', mark: ''})"), "!document.getElementById('summon').hidden")
        check("with the Packs' reveals, which it needs", here("fx"))
        pg.evaluate("void withPart('3d')"); pg.wait_for_timeout(1500)
        check("the 3D libraries start", pg.evaluate("bg3dLoad() && !!window.VANTA.FOG && !!window.THREE"))
        pg.evaluate("void withPart('packs', pkRender)"); pg.evaluate("void withPart('graph')"); pg.wait_for_timeout(1000)
        check(f"Packs and the Saint Graph maker load too, so that's all of them ({pg.evaluate(ASK)})", all(pg.evaluate(ASK).values()))
        check(f"each part was fetched once", len([a for a in asked if a.startswith("part-")]) == len(pg.evaluate(ASK)))
        ctx.close()
        # a button elsewhere that leads into a part: the Story page's (its data is from Atlas, so the button is put here by hand)
        ctx, pg, asked = page(f"{URL}/_seeded.html")
        pg.evaluate("document.querySelector('.hm-hello').insertAdjacentHTML('beforeend', '<button data-action=\"st-battle\">Try it in Battle</button>')")
        pg.click('[data-action="st-battle"]'); pg.wait_for_timeout(1200)
        src = pg.evaluate("JSON.parse(localStorage.getItem('spirit-origin-list:v1:battle') || '{}').src")
        check(f"Story's Try it in Battle opens Battle on the quest's enemies, also the first time ({src})", pg.locator("#view-battle").is_visible() and src == "quest"); ctx.close()
        # an address that starts in a part, and a part that can't be fetched
        ctx, pg, asked = page(f"{URL}/_seeded.html#battle")
        check("#battle opens Battle straight away", pg.locator("#battle .bt-card").count() > 2); ctx.close()
        ctx, pg, asked = page(f"{URL}/_seeded.html")
        pg.route("**/app/part-battle-*", lambda r: r.abort()); tab(pg, "battle")
        check(f"a part that can't be fetched says so ({pg.locator('#toast').inner_text()[:60]!r})", "couldn't be loaded" in pg.locator("#toast").inner_text())
        pg.unroute("**/app/part-battle-*"); tab(pg, "home"); tab(pg, "battle")
        check("and the next try fetches it again", pg.locator("#battle .bt-card").count() > 2); ctx.close()
    # ---------- the downloaded page ----------
    ctx, pg, asked = page(f"{URL}/one/_seeded.html", lazy=False)
    tabs = pg.evaluate("[...document.querySelectorAll('nav.tabs .tab')].filter((b) => !b.hidden).map((b) => b.dataset.tab)")
    empty = []
    for t in tabs:
        tab(pg, t)
        if not pg.evaluate("(t) => { const v = document.getElementById('view-' + t); return v && !v.hidden && v.textContent.trim().length > 20; }", t): empty.append(t)
    check(f"the downloaded page opens all {len(tabs)} pages (empty: {empty}) and asks for no piece ({asked})", len(tabs) > 12 and not empty and not asked)
    pg.evaluate("document.querySelector('[data-action=\"news\"]').click()"); pg.wait_for_timeout(300)
    check("and has every update in What's new", pg.locator(".news-panel .cl-v").count() > 50)
    ctx.close(); br.close()
print("errors:", errs)
sys.exit(1 if fails or errs else 0)
