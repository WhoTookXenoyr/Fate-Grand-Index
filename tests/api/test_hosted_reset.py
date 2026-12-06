"""0.70.0: the owner resets every album (server/gacha.js resetAlbums), on the hosted site against a local copy of
Cloudflare (tests/api/hosted.py). Noyr (6 Dec 2026): "I want to reset the albums for everyone that has an account since
I changed the drop rates, but I want to give them back the packs they opened". Fragments go to 0; rewards and missions
taken stay taken.
By API: only the owner, and only with RESET typed; every card goes (albums, open shop listings, open trades), and
Fragments, showcases and pity with them; each player gets back the packs they opened on top of what they have; rewards
and missions taken stay taken; a second press gives nothing more; packs open as before afterwards; a pull at the same
moment as the reset comes out whole on one side of it.
Then the page: Owner → How it's going shows what goes and what comes back; the button waits for RESET and for unsaved
settings; pressing it resets, and the numbers start again.

    python3 tests/api/test_hosted_reset.py [screenshot folder]
"""
import os, shutil, sys, tempfile, threading
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import hosted
from test_api import Client, key_of
from test_hosted_ui import browser_ctx, sign_in, errs
from playwright.sync_api import sync_playwright

fails = []
def check(label, ok):
    print(("PASS " if ok else "FAIL ") + label, flush=True)
    if not ok: fails.append(label)
PW = "correct horse battery"
SHOTS = sys.argv[1] if len(sys.argv) > 1 else None
ACCTS = [("Noyr", "owner@example.test"), ("Alice", "alice@example.test"), ("Bob", "bob@example.test")]
held = lambda cs: {c[0]: c[1] for c in cs}
copies = lambda cs: sum(c[1] for c in cs)

def setup(base):
    codes = {}
    for name, email in ACCTS:
        c = Client(base); s, r, _ = c.post("/api/auth/signup", {"name": name, "email": email, "key": key_of(email, PW)})
        check(f"{name}'s account ({s})", s == 200); codes[name] = r["user"]["code"]
    return codes

def login(base, email):
    c = Client(base); s, r, _ = c.post("/api/auth/login", {"email": email, "key": key_of(email, PW)}); c.user = r["user"]; return c

def api_part(base, codes):
    O, A, B = login(base, ACCTS[0][1]), login(base, ACCTS[1][1]), login(base, ACCTS[2][1])
    cfg = O.get("/api/gacha")[1]["cfg"]
    good = {k: v for k, v in cfg.items() if k not in ("odds", "classes", "ceKinds", "extra", "list", "rarity", "ceRarity")}
    solo = {"id": "solo", "name": "Altria pack", "size": 5, "cost": 1, "last": "", "ce": 0, "classes": [], "only": [2], "onlyCe": [], "rates": None, "color": "#3355aa", "cover": {"no": 2, "cls": "Saber"}, "on": True}
    # (NP levels off, so Altria's copies past the first break into Fragments; 12 packs to start)
    s, r, _ = O.call("PUT", "/api/gacha/cfg", {"cfg": dict(good, np=1, start=12, packs=good["packs"] + [solo])})
    check(f"the owner's config: a pack of one servant, 12 packs to start ({s})", s == 200)

    # ---------- Alice and Bob play a while ----------
    s, r, _ = A.post("/api/gacha/open", {"pack": "solo", "n": 2})
    s, r, _ = A.post("/api/gacha/break", {"cards": [[2, 999]]})
    check(f"Alice breaks 9 Altrias: 720 Fragments ({s}, {r.get('me', {}).get('dust')})", s == 200 and r["me"]["dust"] == 720)
    s, r, _ = A.post("/api/gacha/open", {"pack": "std", "n": 3})
    s, r, _ = A.post("/api/gacha/claim", {"what": "daily"})
    s, r, _ = A.post("/api/gacha/reward", {"all": True})
    s, r, _ = A.post("/api/gacha/show", {"cards": [2]})
    check(f"…takes today's packs and her rewards, and shows Altria ({s}, {r.get('me', {}).get('show')})", s == 200 and r["me"]["show"] == [2])
    me = A.get("/api/gacha")[1]["me"]
    spare = next(c for c in sorted(held(me["cards"])) if c != 2)
    s, r, _ = A.post("/api/gacha/shop", {"sid": spare, "price": 40}); listing = r.get("id")
    check(f"…puts a card in her shop ({s})", s == 200 and listing)
    s, r, _ = A.post("/api/friends", {"to": codes["Bob"]}); B.post("/api/friends/%s/accept" % A.user["id"])
    s, r, _ = A.post("/api/gacha/trades", {"to": B.user["id"], "give": [[2, 1]], "want": []}); offer = r.get("id")
    check(f"…and offers Altria to Bob ({s})", s == 200 and offer)
    s, r, _ = B.post("/api/gacha/open", {"pack": "std", "n": 2})
    check(f"Bob opens 2 packs ({s})", s == 200)
    a0, b0 = A.get("/api/gacha")[1]["me"], B.get("/api/gacha")[1]["me"]
    took = [m[0] for m in a0["missions"] if m[5]]
    check(f"Alice: 5 packs opened, packs left, Fragments, rewards and missions taken ({a0['opened']}, {a0['packs']}, {a0['dust']}, {a0['got']}, {took})",
          a0["opened"] == 5 and a0["dust"] == 720 and "d:open3" in took)
    s, st, _ = O.get("/api/gacha/stats")
    check(f"the owner's numbers before: 2 players, 7 packs opened ({st})", st["players"] == 2 and st["opened"] == 7 and st["cards"] > 0 and st["shopOpen"] == 1)

    # ---------- only the owner, only with RESET typed ----------
    s, r, _ = A.post("/api/gacha/reset", {"confirm": "RESET"})
    check(f"someone else can't reset ({s})", s == 403)
    for c in ({}, {"confirm": "reset"}, {"confirm": "yes"}):
        s, r, _ = O.post("/api/gacha/reset", c)
        check(f"not without RESET typed ({c}: {s}, {r.get('message')})", s == 400 and "RESET" in r.get("message", ""))
    check("nothing changed", copies(A.get("/api/gacha")[1]["me"]["cards"]) == copies(a0["cards"]))

    # ---------- the reset ----------
    s, r, _ = O.post("/api/gacha/reset", {"confirm": "RESET"})
    check(f"the owner resets: says how many cards went and packs came back to how many players ({s}, {r})",
          s == 200 and r == {"players": 2, "cards": st["cards"], "packs": 7})
    a1, b1 = A.get("/api/gacha")[1]["me"], B.get("/api/gacha")[1]["me"]
    check(f"Alice: no cards, no Fragments, no showcase, pity and packs opened start again ({len(a1['cards'])}, {a1['dust']}, {a1['show']}, {a1['dry']}, {a1['opened']})",
          a1["cards"] == [] and a1["dust"] == 0 and a1["show"] == [] and a1["dry"] == 0 and a1["opened"] == 0)
    check(f"Alice gets her 5 packs back on top of the {a0['packs']} she had ({a1['packs']})", a1["packs"] == a0["packs"] + 5)
    check(f"Bob gets his 2 back on top of {b0['packs']} ({b1['packs']}), his cards gone", b1["packs"] == b0["packs"] + 2 and b1["cards"] == [])
    took1 = [m[0] for m in a1["missions"] if m[5]]
    check(f"rewards and missions taken stay taken ({a1['got']}, {took1})", a1["got"] == a0["got"] and took1 == took)
    s, r, _ = B.get("/api/gacha/shop")
    check(f"Alice's listing is gone from the shops ({s}, {[x[0] for x in r.get('list', [])]})", s == 200 and not any(x[0] == listing for x in r.get("list", [])))
    s, r, _ = A.post("/api/gacha/shop/" + listing + "/cancel", {})
    check(f"…and can't be taken back into her album ({s})", s in (404, 409) and A.get("/api/gacha")[1]["me"]["cards"] == [])
    s, r, _ = B.get("/api/gacha/trades")
    t = next((x for x in r.get("trades", []) if x.get("id") == offer), None)
    check(f"her offer to Bob is cancelled ({t and t.get('state')})", t is not None and t.get("state") == "cancelled")
    s, r, _ = B.post("/api/gacha/trades/" + offer + "/accept", {})
    check(f"…and can't be accepted ({s})", s in (404, 409))
    s, r, _ = A.get("/api/gacha/market")
    check(f"the market still works ({s}, {len(r.get('stock', []))} in stock)", s == 200)
    s, st2, _ = O.get("/api/gacha/stats")
    check(f"the owner's numbers start again ({st2})", st2["players"] == 2 and st2["opened"] == 0 and st2["cards"] == 0 and st2["shopOpen"] == 0)

    # ---------- a second press gives nothing more ----------
    s, r, _ = O.post("/api/gacha/reset", {"confirm": "RESET"})
    a2 = A.get("/api/gacha")[1]["me"]
    check(f"a second reset: nothing more back ({s}, {r}, packs {a1['packs']} → {a2['packs']})", s == 200 and r["packs"] == 0 and r["cards"] == 0 and a2["packs"] == a1["packs"])

    # ---------- packs open as before afterwards ----------
    s, r, _ = A.post("/api/gacha/open", {"pack": "std", "n": 1})
    check(f"Alice opens a pack after the reset: 5 cards in her album ({s}, {copies(r.get('me', {}).get('cards', []))})", s == 200 and copies(r["me"]["cards"]) == 5 and r["me"]["opened"] == 1)

    # ---------- a pull at the same moment as the reset ----------
    # (whichever lands first, Alice ends up whole: her copies are 5 a pack opened since, and her packs add up)
    before = A.get("/api/gacha")[1]["me"]
    out = {}
    def pull(): out["open"] = A.post("/api/gacha/open", {"pack": "std", "n": 2})[0]
    def reset(): out["reset"] = O.post("/api/gacha/reset", {"confirm": "RESET"})[0]
    th = [threading.Thread(target=pull), threading.Thread(target=reset)]
    [x.start() for x in th]; [x.join() for x in th]
    after = A.get("/api/gacha")[1]["me"]
    check(f"a pull and a reset at once: both answered ({out})", out.get("reset") == 200 and out.get("open") in (200, 409))
    check(f"…her copies are 5 for each pack opened since ({copies(after['cards'])}, opened {after['opened']})", copies(after["cards"]) == 5 * after["opened"])
    # (the pull before the reset: its 2 packs come back with the rest; after it: 2 spent; caught in between: refused)
    check(f"…and her packs add up: {before['packs']} + {before['opened']} back − {after['opened']} opened since = {after['packs']}",
          after["opened"] in (0, 2) and after["packs"] == before["packs"] + before["opened"] - after["opened"])
    O.post("/api/gacha/reset", {"confirm": "RESET"})

def ui_part(base):
    # something to reset: Bob opens two packs
    B = login(base, ACCTS[2][1]); B.post("/api/gacha/open", {"pack": "std", "n": 2})
    with sync_playwright() as p:
        b = p.chromium.launch()
        ctx, pg = browser_ctx(b)
        pg.route("https://static.atlasacademy.io/**", lambda r: r.fulfill(status=204, body=b""))
        pg.goto(base + "/#packs"); pg.wait_for_timeout(1500)
        sign_in(pg, ACCTS[0][1], PW); pg.wait_for_timeout(2500)
        pg.evaluate("document.querySelector('[data-action=tab][data-tab=packs]').click()"); pg.wait_for_timeout(1200)
        pg.click('#packs [data-action="pk-view"][data-v="owner"]'); pg.wait_for_timeout(500)
        pg.click('#packs [data-action="pk-o-view"][data-v="stats"]'); pg.wait_for_timeout(1500)
        txt = pg.evaluate("(document.querySelector('#packs .pk-o-reset') || {}).textContent || ''")
        check(f"Owner → How it's going: what goes and what comes back ({' '.join(txt.split())[:160]}…)",
              "Start every album over" in txt and "10 cards go" in txt and "2 packs come back" in txt and "across 2 players" in txt and "Spirit Origin Fragments" in txt)
        btn = lambda: pg.evaluate("document.querySelector('#packs [data-action=pk-o-reset]').disabled")
        check("the button waits for RESET", btn() is True)
        pg.fill('#packs [data-pk-in="rst"]', "reset"); pg.wait_for_timeout(100)
        check("…typed in capitals", btn() is True)
        pg.fill('#packs [data-pk-in="rst"]', "RESET"); pg.wait_for_timeout(100)
        check("RESET typed: it's on", btn() is False)
        # an unsaved setting holds it back
        pg.click('#packs [data-action="pk-o-view"][data-v="rules"]'); pg.wait_for_timeout(400)
        pg.fill('#packs [data-pk-in="mks"]', "9"); pg.evaluate("document.activeElement.blur()"); pg.wait_for_timeout(300)
        pg.click('#packs [data-action="pk-o-view"][data-v="stats"]'); pg.wait_for_timeout(1200)
        held_back = pg.evaluate("(document.querySelector('#packs .pk-o-reset .pk-err') || {}).textContent || ''")
        check(f"unsaved settings hold it back, and say so ({held_back})", btn() is True and "Save your changes first" in held_back)
        pg.click('#packs [data-action="pk-o-undo"]'); pg.wait_for_timeout(300)
        check("RESET is kept while you look around; undone, it's on again", btn() is False)
        if SHOTS:
            pg.emulate_media(color_scheme="dark"); pg.wait_for_timeout(400)
            pg.locator("#packs .pk-o-reset").scroll_into_view_if_needed(); pg.evaluate("scrollBy(0, 160)"); pg.wait_for_timeout(300)
            pg.screenshot(path=f"{SHOTS}/packs-reset.png"); pg.emulate_media(color_scheme="light")
        pg.click('#packs [data-action="pk-o-reset"]'); pg.wait_for_timeout(1500)
        toast = pg.evaluate("document.getElementById('toast').textContent")
        check(f"pressed: it says what happened ({toast})", "Every album starts over" in toast and "10 cards gone and 2 packs given back, across 2 players" in toast)
        pg.wait_for_timeout(1200)
        txt = pg.evaluate("(document.querySelector('#packs .pk-o-reset') || {}).textContent || ''")
        check(f"the numbers start again, and RESET is cleared ({' '.join(txt.split())[60:160]})", "0 packs come back" in txt and pg.evaluate("document.querySelector('#packs [data-pk-in=rst]').value") == "" and btn() is True)
        check("Bob's cards are gone", B.get("/api/gacha")[1]["me"]["cards"] == [])
        ctx.close(); b.close()

def main():
    state = tempfile.mkdtemp(prefix="fgi-reset-")
    try:
        with hosted.server(seeded=False, state=state) as (base, mport): codes = setup(base)
        with hosted.server(seeded=False, state=state, bindings={"OWNER": codes["Noyr"]}) as (base, mport):
            api_part(base, codes)
            ui_part(base)
    finally:
        shutil.rmtree(state, ignore_errors=True)
    check(f"no page errors ({errs[:3]})", not errs)
    if fails: print(hosted.server.log[-3000:])
    print(f"\n{len(fails)} failed" if fails else "\nall passed"); sys.exit(1 if fails else 0)

if __name__ == "__main__":
    main()
