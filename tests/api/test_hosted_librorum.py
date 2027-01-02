"""Fate/Grand Librorum on the hosted site: /librorum/ and every file under it open for the site's owner and the friends
the owner accepted, and for nobody else.

    python3 tests/api/test_hosted_librorum.py
"""
import os, sys, shutil, tempfile
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import hosted
from test_api import Client, key_of
from playwright.sync_api import sync_playwright

fails = []
def check(label, ok):
    print(("PASS " if ok else "FAIL ") + label, flush=True)
    if not ok: fails.append(label)
launch = lambda p: p.chromium.launch(**({"executable_path": os.environ["CHROMIUM"]} if os.environ.get("CHROMIUM") else {}))
PW = "correct horse battery"
WHO = {"Noyr": "owner@example.test", "Friend": "friend@example.test", "Asked": "asked@example.test", "Stranger": "stranger@example.test", "Second": "second@example.test"}
FILES = ["/librorum/", "/librorum/data.js", "/librorum/app.js", "/librorum/reader.js", "/librorum/stage.js", "/librorum/effects.js", "/librorum/clock.js", "/librorum/moments.js", "/librorum/cards.js", "/librorum/rare.js", "/librorum/chimes.js", "/librorum/enhance.js", "/librorum/own.js", "/librorum/own/zero-percent/story.txt", "/librorum/novel/100.txt", "/librorum/novel.js", "/librorum/own/zero-percent/sprite.webp", "/librorum/app.css", "/librorum/logo.webp", "/librorum/fonts/LICENSES.txt"]
# other spellings of the same address, which must not walk around the check
# (1 Jan 2027: and the scripts of our own stories, which are read through the check like data.js)
STORY = "/librorum/own/zero-percent/story.txt"
ODD_STORY = ["/librorum//novel/100.txt", "/librorum%2Fnovel/100.txt", "/librorum//own/zero-percent/story.txt", "//librorum/own/zero-percent/story.txt", "/librorum/own//zero-percent/story.txt", "/librorum%2Fown/zero-percent/story.txt",
  "/%6cibrorum/own/zero-percent/story.txt", "/Librorum/own/zero-percent/story.txt", "/librorum/own/zero-percent/story.txt?x=1"]
ODD = ["/librorum/index.html", "/librorum/index", "/librorum//data.js", "/%6cibrorum/data.js", "/librorum%2Fdata.js", "//librorum/data.js", "/x/../librorum/data.js", "/Librorum/data.js", "/librorum/data.js?x=/api/me"]

def ident(c): return c.get("/api/me")[1]["user"]["id"]
def setup(base):
    c = {n: Client(base) for n in WHO}
    users = {n: c[n].post("/api/auth/signup", {"name": n, "email": e, "key": key_of(e, PW)})[1]["user"] for n, e in WHO.items()}
    own = users["Noyr"]
    for n in ("Friend", "Asked"): c[n].post("/api/friends", {"to": own["code"]})
    s, _, _ = c["Noyr"].post("/api/friends/%s/accept" % users["Friend"]["id"], {}); check(f"the owner accepts one friend ({s})", s == 200)
    # a friend of a friend isn't a friend
    c["Second"].post("/api/friends", {"to": users["Friend"]["code"]}); s, _, _ = c["Friend"].post("/api/friends/%s/accept" % users["Second"]["id"], {})
    check(f"who has a friend of their own ({s})", s == 200)
    for n in ("Noyr", "Friend"): check(f"no OWNER set yet: {n} stays out", c[n].get("/librorum/")[0] == 403)
    return own["code"]

def run(base):
    out = Client(base); c = {}
    for n, e in WHO.items(): c[n] = Client(base); c[n].post("/api/auth/login", {"email": e, "key": key_of(e, PW)})
    for n, cl, want in [("signed out", out, 401), ("a stranger", c["Stranger"], 403), ("someone who only asked", c["Asked"], 403), ("a friend's friend", c["Second"], 403)]:
        got = [cl.get(f) for f in FILES]
        check(f"{n}: every file is shut ({[g[0] for g in got]})", all(g[0] == want and b"FGL_DATA" not in g[1] and "no-store" in g[2]["cache-control"] for g in got))
        odd = [cl.get(f) for f in ODD]
        check(f"{n}: other spellings don't get in ({[g[0] for g in odd]})", not any(b"FGL_DATA=" in (g[1] if isinstance(g[1], bytes) else b"") for g in odd))
        st = [cl.get(f) for f in [STORY] + ODD_STORY]
        check(f"{n}: a story's script stays shut, however its address is spelled ({[g[0] for g in st]})", not any(w in (g[1] if isinstance(g[1], bytes) else b"") for g in st for w in (b"[charaSet", b"{1}")))
    for n in ("Noyr", "Friend"):
        got = [c[n].get(f) for f in FILES]
        check(f"{n}: every file opens ({[g[0] for g in got]})", all(g[0] == 200 for g in got) and b"FGL_DATA=" in got[1][1])
        check(f"{n}: nothing on the way may keep it, and search engines stay out", all("private" in g[2]["cache-control"] and "noindex" in g[2]["x-robots-tag"] for g in got))
        check(f"{n}: a missing file is just missing", c[n].get("/librorum/nope.js")[0] == 404)
        s, b, h = c[n].get(STORY); check(f"{n}: a story's script opens, as text ({s})", s == 200 and b"[charaSet" in b and h["content-type"].startswith("text/plain"))
        check(f"{n}: a script that isn't there is just missing", c[n].get("/librorum/own/zero-percent/nope.txt")[0] == 404)
    s, _, h = c["Noyr"].call("GET", "/librorum", follow=False); check(f"/librorum goes to /librorum/ ({s})", s in (301, 302, 307, 308) and h["location"].endswith("/librorum/"))
    check("only reading is allowed", c["Noyr"].post("/librorum/", {})[0] == 405)
    # out of the friends list, out of the library
    c["Noyr"].post("/api/friends/%s/remove" % ident(c["Friend"]), {})
    check("a friend who's removed is out at once", c["Friend"].get("/librorum/data.js")[0] == 403)
    # the real page in a browser: its own files load under its Content-Security-Policy, and F/GI's service worker leaves it alone
    with sync_playwright() as p:
        b = launch(p); x = b.new_context(); g = x.new_page(); errs = []
        g.route("**/*", lambda r: r.continue_() if r.request.url.startswith(base) else r.abort())
        g.on("pageerror", lambda e: errs.append(str(e))); g.on("console", lambda m: errs.append(m.text) if m.type == "error" and "ERR_FAILED" not in m.text else None)
        g.goto(base + "/"); g.evaluate("navigator.serviceWorker.ready.then(() => 1)"); g.wait_for_timeout(1500)
        g.goto(base + "/librorum/"); check("with F/GI's service worker running, a visitor gets the door, not F/GI", "This library is private" in g.inner_text("body"))
        x.add_cookies([{"name": k.name, "value": k.value, "url": base} for k in c["Noyr"].jar]); errs.clear(); g.goto("about:blank")
        g.goto(base + "/librorum/#/servant/417"); g.wait_for_selector("h1"); g.wait_for_timeout(600)
        check(f"the owner sees a servant's book ({g.inner_text('h1')!r})", "Space Ereshkigal" in g.inner_text("main"))
        g.goto(base + "/librorum/#/story"); g.wait_for_timeout(400); check("and the story", "Fuyuki" in g.inner_text("main"))
        # a story of our own: its script, pictures and sounds come from this site, and the Content-Security-Policy lets them
        got = []; g.on("response", lambda r: got.append((r.url.split("/librorum/")[1], r.status)) if "/librorum/own/" in r.url else None)
        g.goto(base + "/librorum/#/own/zero-percent"); g.wait_for_selector("[data-own]"); g.click("[data-own]"); g.get_by_text("do you smell that").first.wait_for(timeout=20000)
        kinds = {u.rsplit(".", 1)[1] for u, s in got if s in (200, 206, 304)}; check(f"a story of our own plays from here ({sorted(got)})", {"txt", "webp"} <= kinds and all(s in (200, 206, 304) for _, s in got))
        check("its sounds may play", g.evaluate("new Promise((r) => { const a = new Audio('own/zero-percent/drip.mp3'); a.oncanplaythrough = () => r(true); a.onerror = () => r(false); })"))
        check(f"no errors ({errs[:3]})", not errs)
        b.close()

if __name__ == "__main__":
    state = tempfile.mkdtemp(prefix="fgi-librorum-")
    try:
        with hosted.server(seeded=False, state=state) as (base, mport): code = setup(base)
        with hosted.server(seeded=False, state=state, bindings={"OWNER": code}) as (base, mport): run(base)
    finally:
        shutil.rmtree(state, ignore_errors=True)
    if fails: print(hosted.server.log[-2500:])
    print("ALL PASSED" if not fails else "FAILED %d: %s" % (len(fails), fails))
    sys.exit(1 if fails else 0)
