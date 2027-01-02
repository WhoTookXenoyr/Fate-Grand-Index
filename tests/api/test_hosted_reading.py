"""Librorum's reading progress on the account (server/reading.js, librorum/src/sync.js) and the race board: two devices of
one account add up, the newest wins, starting over reaches the other device, another account on the same browser stays
apart, and friends see how far you are and nothing else.

    python3 tests/api/test_hosted_reading.py
"""
import json, os, sys, time
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import hosted
from test_api import Client, key_of
from playwright.sync_api import sync_playwright

fails = []
def check(label, ok):
    print(("PASS " if ok else "FAIL ") + label, flush=True)
    if not ok: fails.append(label)
launch = lambda p: p.chromium.launch(**({"executable_path": os.environ["CHROMIUM"]} if os.environ.get("CHROMIUM") else {}))
OUT = os.path.join(hosted.ROOT, "build", "test-work"); os.makedirs(OUT, exist_ok=True)
PW = "correct horse battery"
ms = lambda: int(time.time() * 1000)

def api(c, ids):
    me = ids["Ann"]; now = ms()
    def push(set, rev=0, user=me, cl=c["Ann"], **k): s, b, _ = cl.post("/api/reading", {"user": user, "rev": rev, "now": ms(), "set": set, **k}); return s, b
    def have(): return c["Ann"].get("/api/reading")[1]
    s, b, _ = c["Ann"].get("/api/reading"); check(f"a new account has nothing yet ({b})", s == 200 and b["rev"] == 0 and "data" not in b and b["user"] == me)
    s, b = push({"read/100/1": [now - 9000, 1], "spot/2": [now - 9000, {"s": 1, "n": 4, "c": []}]}, far={"d": 0, "w": 100, "p": 30}); check(f"progress is saved ({s}, {b})", s == 200 and b["rev"] == 1 and b["was"] == 0 and "data" not in b)
    s, b = push({"read/100/3": [now - 5000, 1], "spot/2": [now - 20000, {"s": 0, "n": 1, "c": []}]}, far={"d": 0, "w": 100, "p": 50})
    check(f"a second device adds its own, and an older place to stop loses ({b.get('data')})", b["data"]["spot/2"][1]["n"] == 4 and {"read/100/1", "read/100/3"} <= set(b["data"]))
    s, b = push({"spot/2": [now - 1000, None]}, rev=2); check("something can be taken back", have()["data"]["spot/2"][1] is None)
    s, b, _ = c["Ann"].get("/api/reading?rev=3"); check("a device that's up to date gets no copy", b["rev"] == 3 and "data" not in b)
    s, b, _ = c["Ann"].post("/api/reading", {"user": me, "rev": 3, "now": now + 9 * 864e5, "set": {"name": [now + 9 * 864e5 - 1000, "A"]}}); t = have()["data"]["name"][0]
    check(f"a clock that's days ahead doesn't win from everybody ({t - ms()} ms)", t <= ms())
    for bad in ({"nope/1": [1, 1]}, {"read/__proto__/1": [1, 1]}, {"read/1/1": 5}, {"name": [1, "x" * 5000]}, {"read/<b>": [1, 1]}): check(f"nonsense is refused ({list(bad)[0][:20]})", push(bad, rev=4)[0] == 400)
    check("another account's progress is refused", push({"read/1/1": [1, 1]}, user=ids["Bob"])[0] == 409 and push({"read/1/1": [1, 1]}, cl=c["Bob"])[0] == 409)
    check("signed out, there's nothing to see", all(c["Out"].get(u)[0] == 401 for u in ("/api/reading", "/api/reading/friends")) and push({}, cl=c["Out"])[0] == 401)
    # the board
    board = lambda n: c[n].get("/api/reading/friends")[1]
    check("a stranger isn't on the board", board("Bob")["friends"] == [])
    c["Ann"].post("/api/friends", {"to": "Bob"}); check("nor somebody who was only asked", board("Bob")["friends"] == [])
    c["Bob"].post(f"/api/friends/{ids['Ann']}/accept", {}); f = board("Bob")["friends"]
    check(f"a friend is, with how far they are and nothing else ({f})", len(f) == 1 and f[0]["far"] == {"d": 0, "w": 100, "p": 50} and set(f[0]) == {"id", "name", "face", "own", "far"})
    c["Ann"].post("/api/account", {"vis": "private"}); check("not with a roster that's only for themselves", board("Bob")["friends"] == [] and board("Ann")["me"]["private"]); c["Ann"].post("/api/account", {"vis": "friends"})
    push({"hide": [ms(), True]}, rev=4, far={"d": 3, "w": 1, "p": 1}); check("nor when they switched it off", board("Bob")["friends"] == [])
    push({"hide": [ms(), None]}, rev=5, far={"d": 999999, "w": 1, "p": "x"}); check(f"back on, and silly numbers are cut ({board('Bob')['friends']})", board("Bob")["friends"][0]["far"] == {"d": 500, "w": 1, "p": 0})
    gone = Client(c["Ann"].base); e = "gone@example.test"; gone.post("/api/auth/signup", {"name": "Gone", "email": e, "key": key_of(e, PW)}); g = gone.get("/api/me")[1]["user"]["id"]
    gone.post("/api/reading", {"user": g, "rev": 0, "now": ms(), "set": {"read/1/1": [1, 1]}}); s, b, _ = gone.post("/api/account/delete", {"confirm": "DELETE", "key": key_of(e, PW)}); check(f"an account with progress can be deleted ({s})", s == 200)

def browser(base, c, ids):
    with sync_playwright() as p:
        b = launch(p); errs = []
        def device(who, old=None, **k):
            x = b.new_context(viewport={"width": 1280, "height": 900}, **k); x.route("**/*", lambda r: r.continue_() if r.request.url.startswith(base) else r.abort()); sign(x, who)
            if old is not None: x.add_init_script("if (location.protocol !== 'about:' && !localStorage.getItem('fgl:v1')) localStorage.setItem('fgl:v1', %s)" % json.dumps(json.dumps(old)))
            g = x.new_page(); g.on("pageerror", lambda e: errs.append(str(e))); return g
        def sign(x, who): x.clear_cookies(); x.add_cookies([{"name": k.name, "value": k.value, "url": base} for k in c[who].jar])
        S = lambda g: g.evaluate("JSON.parse(localStorage.getItem('fgl:v1'))")
        # (asked again and again from here: the page's Content-Security-Policy doesn't let wait_for_function build code)
        def wait(g, js):
            for _ in range(80):
                if g.evaluate("(() => { const S = JSON.parse(localStorage.getItem('fgl:v1') || '{}'); return !!(" + js + "); })()"): return True
                g.wait_for_timeout(100)
            return False
        idle = "S.sync && S.sync.u && !Object.keys(S.sync.p).length"
        def open(g, h="#/"): g.goto("about:blank"); g.goto(base + "/librorum/" + h); return wait(g, idle)
        def look(g): # as if you came back to this tab
            g.wait_for_timeout(5200); g.evaluate("document.dispatchEvent(new Event('visibilitychange'))")
        t = ms()
        pc = device("Cleo", {"read": {"100": [1000001, 1000002]}, "done": {"100": 1}, "last": {"war": 101, "q": 1000101, "title": "Here"}, "when": t - 50000, "spot": {"1000101": {"s": 0, "n": 7, "of": 20, "c": []}}, "marks": [{"war": 100, "q": 1000001, "s": 0, "n": 3, "t": "A line", "who": "Me", "at": 5}], "name": "Cleo", "vol": 20})
        check("what was in the browser goes to the account", open(pc))
        d = c["Cleo"].get("/api/reading")[1]; check(f"all of it, but not the volume ({sorted(d['data'])})", set(d["data"]) == {"read/100/1000001", "read/100/1000002", "done/100", "last", "spot/1000101", "mark/100/1000001/0/3", "name"} and d["far"]["d"] == 1)
        ph = device("Cleo", {"read": {"100": [1000003]}, "last": {"war": 100, "q": 1000003, "title": "Older"}, "when": t - 90000, "vol": 80}); open(ph); s = S(ph)
        check("a second device gets it, adds its own, and keeps its volume", sorted(s["read"]["100"]) == [1000001, 1000002, 1000003] and s["done"] == {"100": 1} and s["last"]["title"] == "Here" and s["spot"]["1000101"]["n"] == 7 and s["name"] == "Cleo" and s["vol"] == 80 and len(s["marks"]) == 1)
        check("and shows it at once", "1 of" in ph.inner_text(".hero") and ph.locator("[data-resume]").count() == 1)
        # our own story, in the reader: stop on one device, go on with the other
        ph.goto(base + "/librorum/#/own/zero-percent"); ph.click("[data-own]"); ph.get_by_text("do you smell that").first.wait_for(timeout=20000)
        for _ in range(6): ph.keyboard.press("Space"); ph.wait_for_timeout(150)
        ph.evaluate("window.dispatchEvent(new Event('pagehide'))"); ph.wait_for_timeout(600); far = S(ph)["spot"]["own-zero-percent"]
        look(pc); ok = wait(pc, "S.spot['own-zero-percent']"); check(f"where you stopped in a scene is on the other device, even if the tab was just closed ({far})", ok)
        pc.goto(base + "/librorum/#/own/zero-percent"); check("which offers to go on", pc.locator("[data-own]").first.inner_text() == "Go on")
        # two tabs of one browser: an old one doesn't take away what the new one got
        tab = ph.context.new_page(); tab.goto(base + "/librorum/#/story/orleans"); wait(tab, idle)
        pc.goto(base + "/librorum/#/story/fuyuki"); pc.click("[data-unmark]"); ok = wait(pc, "!S.done['100'] && " + idle); check("starting a chapter over is saved", ok)
        look(tab); check("and reaches the other device", wait(tab, "!S.done['100'] && !S.read['100']"))
        ph.keyboard.press("Escape"); ph.goto(base + "/librorum/#/servant/417"); ph.evaluate("document.querySelector('#theme-btn').click()"); ph.wait_for_timeout(2600); open(ph, "#/")
        d = c["Cleo"].get("/api/reading")[1]["data"]; check("a tab that was behind brings nothing back", d["done/100"][1] is None and d["read/100/1000001"][1] is None and "100" not in S(ph)["done"])
        pc.click("[data-undo]"); wait(pc, idle); check("Undo reaches the account too", c["Cleo"].get("/api/reading")[1]["data"]["done/100"][1] == 1)
        # somebody else on the same computer
        sign(pc.context, "Bob"); open(pc); s = S(pc); check("another account on this browser starts with its own", not s["done"] and not s["read"] and s["name"] == "" and s["vol"] == 20 and c["Bob"].get("/api/reading")[1].get("data", {}).get("done/100") is None)
        sign(pc.context, "Cleo"); open(pc); s = S(pc); check("and the first one finds everything back", s["done"].get("100") == 1 and s["name"] == "Cleo")
        # no connection: it's kept, and goes later
        pc.route("**/api/reading**", lambda r: r.abort()); pc.goto(base + "/librorum/#/story/orleans"); pc.click("[data-mark]"); pc.wait_for_timeout(2600); check("without a connection it waits in the browser", "done/101" in S(pc)["sync"]["p"])
        pc.unroute("**/api/reading**"); pc.evaluate("window.dispatchEvent(new Event('online'))"); check("and goes when the connection is back", wait(pc, idle) and c["Cleo"].get("/api/reading")[1]["far"]["d"] == 2)
        # the board
        c["Cleo"].post("/api/friends", {"to": "Ann"}); c["Ann"].post(f"/api/friends/{ids['Cleo']}/accept", {})
        u = ids["Ann"]; r = c["Ann"].get("/api/reading")[1]["rev"]; c["Ann"].post("/api/reading", {"user": u, "rev": r, "now": ms(), "set": {}, "far": {"d": 5, "w": 106, "p": 40}})
        open(pc); pc.wait_for_selector(".race li"); l = pc.locator(".race li").all_inner_texts(); check(f"the race: who's furthest is on top ({l})", len(l) == 2 and "Ann" in l[0] and "5 of" in l[0] and "40%" in l[0] and "you" in l[1] and "2 of" in l[1])
        pc.locator("#race").screenshot(path=os.path.join(OUT, "race.png"))
        pc.evaluate("document.querySelector('#opt-btn').click()"); check("settings say it's on your account", "saved on your account, Cleo" in pc.inner_text("#opts")); pc.uncheck("#o-r"); pc.click("#opts .go"); wait(pc, "S.hide && " + idle)
        check("switched off, friends don't see you", all(f["name"] != "Cleo" for f in c["Ann"].get("/api/reading/friends")[1]["friends"]) and "don’t see you here" in pc.inner_text("#race"))
        pc.set_viewport_size({"width": 360, "height": 780}); pc.locator("#race").scroll_into_view_if_needed(); wide = pc.evaluate("[...document.querySelectorAll('#race *')].filter((e) => e.getBoundingClientRect().right > innerWidth + 1).map((e) => e.className || e.tagName)"); check(f"it fits a phone ({wide}, page {pc.evaluate('[document.documentElement.scrollWidth, innerWidth]')})", not wide); pc.locator("#race").screenshot(path=os.path.join(OUT, "race-phone.png"))
        check(f"no errors ({errs[:3]})", not errs); b.close()

if __name__ == "__main__":
    with hosted.server(seeded=False) as (base, mport):
        c = {n: Client(base) for n in ("Ann", "Bob", "Cleo", "Out")}; ids = {}
        for n in ("Ann", "Bob", "Cleo"): e = n.lower() + "@example.test"; c[n].post("/api/auth/signup", {"name": n, "email": e, "key": key_of(e, PW)}); ids[n] = c[n].get("/api/me")[1]["user"]["id"]
        api(c, ids); browser(base, c, ids)
    if fails: print(hosted.server.log[-2500:])
    print("ALL PASSED" if not fails else "FAILED %d: %s" % (len(fails), fails))
    sys.exit(1 if fails else 0)
