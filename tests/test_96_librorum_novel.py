import importlib.util, json, os, re, sys
# Fate/Grand Librorum's chapters as a novel: the contents, a chapter, where you left off, and what finishing it does to your progress.
# The book and the scenes here are made up (nobody gets spoiled by a test), and no suite needs the internet.
from playwright.sync_api import sync_playwright
sp = sys.argv[1]; ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); FREE = {"access-control-allow-origin": "*"}; errs, fails = [], []
def check(label, ok):
    print(("PASS " if ok else "FAIL ") + label)
    if not ok: fails.append(label)
spec = importlib.util.spec_from_file_location("librorum_build", os.path.join(ROOT, "librorum", "build.py")); lib = importlib.util.module_from_spec(spec); spec.loader.exec_module(lib)
with open(f"{sp}/librorum_novel.html", "w", encoding="utf-8", newline="") as f: f.write(lib.single())
# the real books, on paper: every line that is pointed at exists,
for n in sorted(os.listdir(os.path.join(ROOT, "librorum", "novel"))):
    s = open(os.path.join(ROOT, "librorum", "novel", n), encoding="utf-8").read(); size, bad = 0, []
    for l in s.split("\n"):
        m = re.match(r"@\d+ (\d+)$", l); size = int(m[1]) if m else size
        if not l.startswith("//"): bad += [x for x in re.findall(r"\{=?(\d+)(?:-(\d+))?", l) if int(x[1] or x[0]) > size or int(x[0]) < 1]
    check(f"{n}: every line it points at is in its scene ({bad})", not bad)
BOOK = "// a test\n\n== | The Door | 10110\n@9999900010 4\n\nIt was a quiet evening, until somebody knocked.\n\n{1} said the baker. {2:2}\n\n" + "I counted the loaves on the shelf again, because there was nothing else to count and nobody else to do it.\n\n" * 30 + "***\n\n{c1.0}\n\n{4}\n\n== 9000001 | The Oven | 10110\n@9999900020 1\n\nThe oven was cold.\n\n{1}\n\n== 9000002 | The Bread | 10110\n@9999900030 1\n\n{1}\n"
T = lambda *l: "＄01-00-00-00-1-0\n[charaSet A 98001000 1 Baker]\n" + "\n".join(l) + "\n[end]\n"
SCENE = {"9999900010": T("＠A：Baker", "Who is there.", "[k]", "＠A：Baker", "Go away. We are closed.", "[k]", "？1：A customer", "＠A：Baker", "Then come in.", "[k]", "？2：Nobody", "＠A：Baker", "Nobody again...", "[k]", "？！"), "9999900020": T("＠A：Baker", "It went out.", "[k]"), "9999900030": T("＠A：Baker", "Done.", "[k]")}
U = "https://static.atlasacademy.io/NA/Script/99999/%s.txt"; quest = lambda i, name, p, *s: {"id": i, "name": name, "type": "main", "priority": p, "chapterSubId": p, "flags": [], "phases": [1], "phaseScripts": [{"phase": 1, "scripts": [{"scriptId": x, "script": U % x} for x in s]}]}
WAR = {"id": 100, "name": "x", "longName": "x", "maps": [], "spots": [{"id": 1, "name": "x", "quests": [quest(9000001, "One", 3, "9999900010", "9999900020"), quest(9000002, "Two", 2, "9999900030")]}]}
down = [False]
def net(r):
    u = r.request.url; m = re.search(r"/(\d+)\.txt", u)
    if u.startswith(("file:", "data:", "about:")): r.continue_()
    elif down[0]: r.abort()
    elif m and m[1] in SCENE: r.fulfill(body=SCENE[m[1]], content_type="text/plain; charset=utf-8", headers=FREE)
    elif u.split("?")[0].endswith("/war/100"): r.fulfill(body=json.dumps(WAR), content_type="application/json", headers=FREE)
    else: r.fulfill(status=404, body="", headers=FREE)
with sync_playwright() as p:
    b = p.chromium.launch(); pg = b.new_context(viewport={"width": 1100, "height": 720}).new_page(); pg.on("pageerror", lambda e: errs.append(str(e))); pg.route("**/*", net)
    pg.add_init_script("Object.defineProperty(window, 'FGL_NOVELS', {get: () => ({100: %s}), set: () => {}})" % json.dumps(BOOK))
    def go(h): pg.goto("about:blank"); pg.goto(f"file://{sp}/librorum_novel.html{h}")
    S = lambda: pg.evaluate("JSON.parse(localStorage.getItem('fgl:v1') || '{}')"); text = lambda: pg.inner_text(".prose")
    go("#/story/fuyuki"); pg.click("a[href='#/novel/fuyuki']"); pg.wait_for_selector(".toc")
    check("a chapter's page leads to its novel, and Story stays lit", pg.locator("[data-nav=story][aria-current=page]").count() == 1)
    check("the contents name no chapter you haven't reached", pg.locator(".toc li").count() == 3 and pg.locator(".toc a").count() == 1 and "The Oven" not in pg.inner_text("#main, main"))
    down[0] = True; pg.evaluate("localStorage.removeItem('x')"); pg.click(".acts .go"); pg.wait_for_selector("[data-retry]"); check("without Atlas Academy it says so", "didn’t load" in pg.inner_text("main"))
    down[0] = False; pg.click("[data-retry]"); pg.wait_for_selector(".prose"); t = text()
    check(f"the lines stand in our own narration ({t[:110]!r})", "“Who is there,” said the baker. “We are closed.”" in t and "Go away" not in t)
    check("your answer is something you say, and only that one is told", "“A customer" in t and "“Nobody”" not in t and "{" not in t and pg.locator(".prose hr").count() == 1)
    w = pg.evaluate("parseFloat(getComputedStyle(document.querySelector('.prose')).fontSize)"); pg.click("[data-type='10']"); check("the letters can be bigger", pg.evaluate("parseFloat(getComputedStyle(document.querySelector('.prose')).fontSize)") > w and S()["type"] == 110)
    pg.evaluate("document.querySelector('.prose').children[14].scrollIntoView()"); pg.wait_for_timeout(500); at = S()["novel"]["100"]; go("#/novel/fuyuki/1"); pg.wait_for_selector(".prose"); pg.wait_for_timeout(400)
    check(f"it opens where you left it ({at})", at["p"] == 14 and pg.evaluate("Math.abs(document.querySelector('.prose').children[14].getBoundingClientRect().top)") < 110 and pg.evaluate("scrollY") > 300)
    go("#/novel/fuyuki/3"); pg.wait_for_selector(".toc"); check("a chapter you haven't reached stays shut", pg.url.endswith("#/novel/fuyuki"))
    pg.click(".acts .go"); pg.click("[data-turn='1']"); pg.wait_for_function("document.querySelector('.novel h1')?.textContent === 'The Oven'"); check("the next chapter starts at its top, and no section is read yet", pg.evaluate("scrollY") == 0 and not S()["read"].get("100"))
    pg.click("[data-turn='2']"); pg.wait_for_function("document.querySelector('.novel h1')?.textContent === 'The Bread'"); s = S(); check(f"finishing a chapter of the book reads its section ({s['read']})", s["read"]["100"] == [9000001] and s["last"]["q"] == 9000002 and s["novel"]["100"]["top"] == 2)
    pg.click("text=Contents"); pg.wait_for_selector(".toc"); check("now the contents know them all", pg.locator(".toc a").count() == 3); pg.click(".acts .go"); pg.click("[data-turn='3']"); pg.wait_for_selector(".secs, .map, [data-read]")
    s = S(); check("finishing the book finishes the chapter", s["done"].get("100") == 1 and pg.url.endswith("#/story/fuyuki") and "100" not in s["novel"])
    # somebody who began in the story reader opens the book where they are
    pg.evaluate("localStorage.setItem('fgl:v1', JSON.stringify({read: {100: [9000001]}}))"); go("#/novel/fuyuki"); pg.wait_for_selector(".toc"); check("who began in the story reader goes on from there", "chapter 3" in pg.inner_text(".acts"))
    pg.click(".acts .go"); pg.wait_for_selector(".prose"); pg.click(".crumb a"); pg.click("[data-over]"); pg.wait_for_timeout(300)
    if pg.locator("dialog[open]").count(): pg.locator("dialog[open] button").last.click()
    pg.wait_for_selector("[data-undo]"); gone = S().get("novel"); pg.click("[data-undo]"); check(f"starting over forgets your place, and Undo brings it back ({gone})", not gone and S()["novel"]["100"]["k"] == 2)
    pg.set_viewport_size({"width": 360, "height": 740}); go("#/novel/fuyuki/1"); pg.wait_for_selector(".prose"); check("it fits a phone", pg.evaluate("document.documentElement.scrollWidth <= innerWidth")); pg.screenshot(path=f"{sp}/librorum_novel.png"); b.close()
check(f"no errors ({errs[:2]})", not errs); print("FAILED: " + "; ".join(fails) if fails else "ALL OK"); sys.exit(bool(fails))
