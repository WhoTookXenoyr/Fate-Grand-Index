"""Fate/Grand Librorum on the hosted site: /librorum/ and every file under it open for anyone signed in with an F/GI account
(0.98.1), and for nobody else.

    python3 tests/api/test_hosted_librorum.py
"""
import copy, os, sys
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
WHO = {"Noyr": "owner@example.test", "Stranger": "stranger@example.test"}
FILES = ["/librorum/", "/librorum/data.js", "/librorum/app.js", "/librorum/reader.js", "/librorum/stage.js", "/librorum/effects.js", "/librorum/clock.js", "/librorum/moments.js", "/librorum/cards.js", "/librorum/rare.js", "/librorum/chimes.js", "/librorum/enhance.js", "/librorum/own.js", "/librorum/own/zero-percent/story.txt", "/librorum/novel/100.txt", "/librorum/novel.js", "/librorum/own/zero-percent/sprite.webp", "/librorum/app.css", "/librorum/logo.webp", "/librorum/fonts/LICENSES.txt"]
# other spellings of the same address, which must not walk around the check
# (1 Jan 2027: and the scripts of our own stories, which are read through the check like data.js)
STORY = "/librorum/own/zero-percent/story.txt"
ODD_STORY = ["/librorum//novel/100.txt", "/librorum%2Fnovel/100.txt", "/librorum//own/zero-percent/story.txt", "//librorum/own/zero-percent/story.txt", "/librorum/own//zero-percent/story.txt", "/librorum%2Fown/zero-percent/story.txt",
  "/%6cibrorum/own/zero-percent/story.txt", "/Librorum/own/zero-percent/story.txt", "/librorum/own/zero-percent/story.txt?x=1"]
ODD = ["/librorum/index.html", "/librorum/index", "/librorum//data.js", "/%6cibrorum/data.js", "/librorum%2Fdata.js", "//librorum/data.js", "/x/../librorum/data.js", "/Librorum/data.js", "/librorum/data.js?x=/api/me"]

def run(base):
    out = Client(base); c = {n: Client(base) for n in WHO}
    for n, e in WHO.items(): c[n].post("/api/auth/signup", {"name": n, "email": e, "key": key_of(e, PW)})
    gone = Client(base); gone.post("/api/auth/signup", {"name": "Gone", "email": "gone@example.test", "key": key_of("gone@example.test", PW)})
    check("a new account reads at once", gone.get("/librorum/data.js")[0] == 200)
    s, _, _ = gone.post("/api/auth/logout", {}); check(f"and signs out ({s})", s == 200)
    fake = Client(base)
    for k in c["Stranger"].jar:
        k2 = copy.copy(k); k2.value = k.value[:-4] + ("AAAA" if k.value[-4:] != "AAAA" else "BBBB"); fake.jar.set_cookie(k2)
    for n, cl, want in [("signed out", out, 401), ("someone who signed out again", gone, 401), ("a made-up sign-in cookie", fake, 401)]:
        got = [cl.get(f) for f in FILES]
        check(f"{n}: every file is shut ({[g[0] for g in got]})", all(g[0] == want and b"FGL_DATA" not in g[1] and "no-store" in g[2]["cache-control"] for g in got))
        odd = [cl.get(f) for f in ODD]
        check(f"{n}: other spellings don't get in ({[g[0] for g in odd]})", not any(b"FGL_DATA=" in (g[1] if isinstance(g[1], bytes) else b"") for g in odd))
        st = [cl.get(f) for f in [STORY] + ODD_STORY]
        check(f"{n}: a story's script stays shut, however its address is spelled ({[g[0] for g in st]})", not any(w in (g[1] if isinstance(g[1], bytes) else b"") for g in st for w in (b"[charaSet", b"{1}")))
    for n in WHO: # the owner, and somebody who is nobody's friend
        got = [c[n].get(f) for f in FILES]
        check(f"{n}: every file opens ({[g[0] for g in got]})", all(g[0] == 200 for g in got) and b"FGL_DATA=" in got[1][1])
        check(f"{n}: nothing on the way may keep it, and search engines stay out", all("private" in g[2]["cache-control"] and "noindex" in g[2]["x-robots-tag"] for g in got))
        check(f"{n}: a missing file is just missing", c[n].get("/librorum/nope.js")[0] == 404)
        s, b, h = c[n].get(STORY); check(f"{n}: a story's script opens, as text ({s})", s == 200 and b"[charaSet" in b and h["content-type"].startswith("text/plain"))
        check(f"{n}: a script that isn't there is just missing", c[n].get("/librorum/own/zero-percent/nope.txt")[0] == 404)
    s, _, h = c["Noyr"].call("GET", "/librorum", follow=False); check(f"/librorum goes to /librorum/ ({s})", s in (301, 302, 307, 308) and h["location"].endswith("/librorum/"))
    check("only reading is allowed", c["Noyr"].post("/librorum/", {})[0] == 405)
    # the real page in a browser: its own files load under its Content-Security-Policy, and F/GI's service worker leaves it alone
    with sync_playwright() as p:
        b = launch(p); x = b.new_context(); g = x.new_page(); errs = []
        g.route("**/*", lambda r: r.continue_() if r.request.url.startswith(base) else r.abort())
        g.on("pageerror", lambda e: errs.append(str(e))); g.on("console", lambda m: errs.append(m.text) if m.type == "error" and "ERR_FAILED" not in m.text else None)
        g.goto(base + "/"); g.evaluate("navigator.serviceWorker.ready.then(() => 1)"); g.wait_for_timeout(1500)
        g.goto(base + "/librorum/"); check("with F/GI's service worker running, a visitor gets the door, not F/GI", "Sign in to read" in g.inner_text("body"))
        x.add_cookies([{"name": k.name, "value": k.value, "url": base} for k in c["Stranger"].jar]); errs.clear(); g.goto("about:blank")
        g.goto(base + "/librorum/#/servant/417"); g.wait_for_selector("h1"); g.wait_for_timeout(600)
        check(f"anyone with an account sees a servant's book ({g.inner_text('h1')!r})", "Space Ereshkigal" in g.inner_text("main"))
        back = g.locator("#fgi"); check("with a way back to F/GI", back.is_visible() and back.get_attribute("href") == "https://fategrandindex.com/")
        g.goto(base + "/"); g.locator(".side-sis").click(); g.wait_for_url("**/librorum/"); g.wait_for_selector(".hero, .lead, h1")
        check("F/GI's menu goes there, on this site's own address", g.url.startswith(base) and g.title().endswith("Librorum"))
        g.goto(base + "/librorum/#/story"); g.wait_for_timeout(400); check("and the story", "Fuyuki" in g.inner_text("main"))
        # a story of our own: its script, pictures and sounds come from this site, and the Content-Security-Policy lets them
        got = []; g.on("response", lambda r: got.append((r.url.split("/librorum/")[1], r.status)) if "/librorum/own/" in r.url else None)
        g.goto(base + "/librorum/#/own/zero-percent"); g.wait_for_selector("[data-own]"); g.click("[data-own]"); g.get_by_text("do you smell that").first.wait_for(timeout=20000)
        kinds = {u.rsplit(".", 1)[1] for u, s in got if s in (200, 206, 304)}; check(f"a story of our own plays from here ({sorted(got)})", {"txt", "webp"} <= kinds and all(s in (200, 206, 304) for _, s in got))
        check("its sounds may play", g.evaluate("new Promise((r) => { const a = new Audio('own/zero-percent/drip.mp3'); a.oncanplaythrough = () => r(true); a.onerror = () => r(false); })"))
        check(f"no errors ({errs[:3]})", not errs)
        b.close()

if __name__ == "__main__":
    with hosted.server(seeded=False) as (base, mport): run(base)
    if fails: print(hosted.server.log[-2500:])
    print("ALL PASSED" if not fails else "FAILED %d: %s" % (len(fails), fails))
    sys.exit(1 if fails else 0)
