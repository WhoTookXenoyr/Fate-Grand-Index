"""0.69.0-beta: the Packs on the hosted site (server/gacha.js), against a local copy of Cloudflare (tests/api/hosted.py).
The server's rules, by API: a new player's packs, opening (and not without packs), the daily bonus, the owner's config
(only the owner; a bad one says what's wrong), a gift for everyone, pity, a pack of one servant (duplicates), breaking
extras into Fragments and crafting, Craft Essences (their own pack, worth less), the showcase, friends' board and
albums, trades (offer, accept, decline, cancel; cards gone in the meantime), two opens at once spending the same packs,
the feed telling friends about a top-tier pull, banners (featured cards, their dates), NP levels from duplicates,
rewards (a class set, milestones, the daily streak, daily missions), the owner's numbers, and deleting an account
taking its cards along.
Then the page: the Packs tab, opening a pack (the stage, turning the cards, the summary), the album and both card
looks, a card's own view (spin, flip, its numbers and chances), tearing a pack by hand, peeking under a card's corner,
the fake-outs and the top tiers' reveals (0.75.0: drawn by 82-pack-fx.js; a top-tier card's takes 10 s), banners on the shelf, the Rewards tab, the sound switch,
the dot, the owner's panel saving a change, and a phone.

    python3 tests/api/test_hosted_packs.py [screenshot folder]
"""
import json, os, re, shutil, sys, tempfile, threading, time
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
CE = 100000
# (the site's CSP has no 'unsafe-eval', so Playwright's wait_for_function can't take a string: poll instead)
def till(pg, js, ms=6000):
    for _ in range(ms // 100):
        if pg.evaluate(js): return True
        pg.wait_for_timeout(100)
    return False
# (a player's cards are [id, copies, first pulled]; a friend's album [id, copies])
held = lambda cs: {c[0]: c[1] for c in cs}
ACCTS = [("Noyr", "owner@example.test"), ("Alice", "alice@example.test"), ("Bob", "bob@example.test")]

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
    s, r, _ = Client(base).get("/api/gacha")
    check(f"signed out: no Packs ({s})", s == 401)
    s, r, _ = A.get("/api/gacha")
    cfg, me = r["cfg"], r["me"]
    check(f"a new player starts with 5 packs, nothing written yet ({me['packs']}, owner {r['owner']})", s == 200 and me["packs"] == 5 and me["cards"] == [] and r["owner"] is False)
    check(f"the default tiers: Common to Legendary ({[t['name'] for t in cfg['tiers']]})", [t["name"] for t in cfg["tiers"]] == ["Common", "Uncommon", "Rare", "Epic", "Legendary"])
    check(f"the default packs: servants (10% Craft Essences) and Craft Essences; pity 30; Spirit Origin Fragments ({[(p['id'], p['ce']) for p in cfg['packs']]})",
          [(p["id"], p["ce"]) for p in cfg["packs"]] == [("std", 10), ("ce", 100)] and cfg["pity"] == {"packs": 30, "tier": "t5"} and cfg["dust"]["name"] == "Spirit Origin Fragments")
    check(f"chances for each pack, as the page shows them ({cfg['odds'][0]['kinds'][0]['card']})", cfg["odds"][0]["kinds"][0]["card"] == {"t1": 34, "t2": 28, "t3": 23, "t4": 11, "t5": 4})
    sv = [l for l in cfg["list"] if l[0] < CE]; ce = [l for l in cfg["list"] if l[0] >= CE]
    check(f"every NA servant in the Packs, and the summonable Craft Essences ({len(sv)} servants, {len(ce)} Craft Essences)", 400 <= len(sv) <= 440 and 500 <= len(ce) <= 700)
    s, r, _ = O.get("/api/gacha")
    check("the owner is told so", r["owner"] is True)

    # ---------- opening ----------
    s, r, _ = A.post("/api/gacha/open", {"pack": "std", "n": 1})
    cards = r.get("cards", [])
    check(f"a pack: 5 cards, 4 packs left ({s}, {len(cards)}, {r.get('me', {}).get('packs')})", s == 200 and len(cards) == 5 and r["me"]["packs"] == 4 and r["me"]["opened"] == 1)
    tiers = {l[0]: l[1] for l in cfg["list"]}
    check("each card is in the Packs, with its tier", all(tiers.get(c["no"]) == c["t"] for c in cards))
    check("the last card is Rare or better", cards[-1]["t"] in ("t3", "t4", "t5"))
    check("the album has them", sorted(set(c["no"] for c in cards)) == sorted(x[0] for x in r["me"]["cards"]))
    check(f"with when each was first pulled ({r['me']['cards'][0]})", all(len(x) == 3 and x[2] > 1.7e12 for x in r["me"]["cards"]))
    s, r, _ = A.post("/api/gacha/open", {"pack": "std", "n": 5})
    check(f"5 packs with 4: no ({s}, {r.get('error')})", s == 409 and r.get("error") == "no_packs")
    s, r, _ = A.post("/api/gacha/open", {"pack": "std", "n": 4})
    check(f"4 packs at once: 20 cards ({s}, {len(r.get('cards', []))})", s == 200 and len(r["cards"]) == 20 and r["me"]["packs"] == 0)
    s, r, _ = A.post("/api/gacha/open", {"pack": "std", "n": 1})
    check(f"no packs left: no ({s})", s == 409)
    s, r, _ = A.post("/api/gacha/open", {"pack": "nope", "n": 1})
    check(f"a pack type that isn't there ({s})", s == 404)
    s, r, _ = A.post("/api/gacha/claim", {"what": "daily"})
    check(f"today's 2 packs, day 1 of a streak ({s}, {r.get('got')}, streak {r.get('me', {}).get('streak')})", s == 200 and r["got"] == 2 and r["bonus"] == 0 and r["me"]["packs"] == 2 and r["me"]["daily"] == 0 and r["me"]["streak"] == 1)
    check(f"the default rewards: a streak of 7 for 3, milestones from 25, class sets by tier ({cfg['streak']}, {cfg['miles'][0]}, {cfg['sets']['packs']})",
          cfg["streak"] == {"days": 7, "packs": 3} and cfg["miles"][0] == [25, 2, 0] and cfg["sets"]["packs"] == {"t1": 1, "t2": 1, "t3": 2, "t4": 3, "t5": 5})
    s, r, _ = A.post("/api/gacha/claim", {"what": "daily"})
    check(f"not twice a day ({s})", s == 409)
    s, r, _ = A.post("/api/gacha/claim", {"what": "gift"})
    check(f"no gift yet ({s})", s == 409)

    # ---------- the owner's config ----------
    good = {k: v for k, v in cfg.items() if k not in ("odds", "classes", "ceKinds", "extra", "list", "rarity", "ceRarity")}
    s, r, _ = A.call("PUT", "/api/gacha/cfg", {"cfg": good})
    check(f"someone else can't change the Packs ({s})", s == 403)
    s, r, _ = O.call("PUT", "/api/gacha/cfg", {"cfg": dict(good, tiers=[])})
    check(f"a config with no tiers says so ({s}: {r.get('message')})", s == 400 and "tier" in r.get("message", "").lower())
    s, r, _ = O.call("PUT", "/api/gacha/cfg", {"cfg": dict(good, tiers=[dict(t, rate=0) for t in good["tiers"]])})
    check(f"a pack that can't give anything says so ({s}: {r.get('message')})", s == 400 and "can't give anything" in r.get("message", ""))
    solo = {"id": "solo", "name": "Altria pack", "size": 5, "cost": 1, "last": "", "ce": 0, "classes": [], "only": [2], "onlyCe": [], "rates": None, "color": "#3355aa", "cover": {"no": 2, "cls": "Saber"}, "on": True}
    # (NP levels off for now, so every copy past the first breaks; they're tested with the banner below)
    new = dict(good, np=1, start=10, daily=3, pity={"packs": 2, "tier": "t5"}, gift={"id": "g1", "packs": 3, "note": "Thanks for testing <b>!</b>"}, packs=good["packs"] + [solo])
    s, r, _ = O.call("PUT", "/api/gacha/cfg", {"cfg": new})
    check(f"the owner saves a config: start 10, daily 3, pity 2, a gift, a pack of one servant ({s})", s == 200 and r["cfg"]["start"] == 10 and [p["id"] for p in r["cfg"]["packs"]] == ["std", "ce", "solo"])
    check("a note is kept as text", r["cfg"]["gift"]["note"] == "Thanks for testing <b>!</b>")
    check("a cover: a servant's art and a class emblem", r["cfg"]["packs"][2]["cover"] == {"no": 2, "cls": "Saber"})
    s, r, _ = A.post("/api/gacha/claim", {"what": "gift"})
    check(f"the gift, once ({s}, {r.get('got')})", s == 200 and r["got"] == 3 and r["me"]["packs"] == 5 and A.post("/api/gacha/claim", {"what": "gift"})[0] == 409)
    # (0.73.0: a save from a page that loaded an older config is refused, instead of putting that config back)
    s, h, _ = O.get("/api/gacha")
    at0 = h.get("cfgAt")
    check(f"the owner gets when the config was saved ({at0}); a player doesn't ({A.get('/api/gacha')[1].get('cfgAt')})", isinstance(at0, int) and at0 > 0 and A.get("/api/gacha")[1].get("cfgAt") is None)
    cur = {k: v for k, v in h["cfg"].items() if k not in ("odds", "classes", "ceKinds", "extra", "list", "rarity", "ceRarity", "svClass")}
    s, r, _ = O.call("PUT", "/api/gacha/cfg", {"cfg": dict(cur, daily=4), "base": at0})
    at1 = r.get("cfgAt")
    check(f"a save from the config just loaded goes through and says when ({s}, {at1})", s == 200 and r["cfg"]["daily"] == 4 and isinstance(at1, int) and at1 >= at0)
    s, r, _ = O.call("PUT", "/api/gacha/cfg", {"cfg": dict(cur, daily=1), "base": at0 - 1})
    check(f"a save from an older page is refused and changes nothing ({s}: {r.get('message')})", s == 409 and r.get("error") == "cfg_changed" and O.get("/api/gacha")[1]["cfg"]["daily"] == 4)
    s, r, _ = O.call("PUT", "/api/gacha/cfg", {"cfg": dict(cur, daily=3), "base": at1})
    check(f"…and one from the newest goes through ({s})", s == 200 and r["cfg"]["daily"] == 3)

    # ---------- pity, duplicates, Fragments, crafting, Craft Essences ----------
    s, r, _ = A.post("/api/gacha/open", {"pack": "std", "n": 2})
    leg = [c for c in r.get("cards", []) if c["t"] == "t5"]
    check(f"pity 2: two packs give a Legendary at least ({len(leg)}, pity {[c.get('pity') for c in leg]})", s == 200 and len(leg) >= 1)
    s, r, _ = A.post("/api/gacha/open", {"pack": "solo", "n": 1})
    check(f"a pack of one servant: five of them ({[c['no'] for c in r.get('cards', [])]})", s == 200 and [c["no"] for c in r["cards"]] == [2] * 5)
    have = held(r["me"]["cards"])
    n2 = have[2]
    s, r, _ = A.post("/api/gacha/break", {"cards": [[2, 999]]})
    check(f"breaking Altria's extras: {n2 - 1} × 80 Fragments, one stays ({s}, {r.get('dust')})", s == 200 and r["dust"] == (n2 - 1) * 80 and held(r["me"]["cards"])[2] == 1)
    dust = r["me"]["dust"]
    s, r, _ = A.post("/api/gacha/break", {"cards": [[2, 1]]})
    check(f"not the last one ({s})", s == 409)
    s, r, _ = A.post("/api/gacha/craft", {"no": 1})
    check(f"crafting Mash (Epic, 200) ({s}, {r.get('me', {}).get('dust')})", s == 200 and r["me"]["dust"] == dust - 200 and held(r["me"]["cards"]).get(1, 0) >= 1)
    s, r, _ = A.post("/api/gacha/craft", {"no": CE + 48})
    check(f"a Craft Essence costs 25% of a servant of its tier (5★ CE: Epic, 50) ({s}, {r.get('me', {}).get('dust')})", s == 200 and r["me"]["dust"] == dust - 250)
    s, r, _ = A.post("/api/gacha/craft", {"no": 2})
    check(f"not enough Fragments: says how many it takes ({s}: {r.get('message')})", s == 409 and "800" in r.get("message", ""))
    s, r, _ = A.post("/api/gacha/open", {"pack": "ce", "n": 1})
    check(f"the Craft Essence pack: 6 Craft Essences ({[c['no'] for c in r.get('cards', [])]})", s == 200 and len(r["cards"]) == 6 and all(c["no"] >= CE for c in r["cards"]))
    s, r, _ = A.post("/api/gacha/show", {"cards": [2, 1, 99999, 2]})
    check(f"a showcase: only cards you have ({r.get('me', {}).get('show')})", s == 200 and r["me"]["show"] == [2, 1])

    # ---------- friends: the board, albums, trades ----------
    s, r, _ = A.post("/api/friends", {"to": codes["Bob"]}); bob_id = B.user["id"]; alice_id = A.user["id"]
    s, r, _ = B.post("/api/friends/%s/accept" % alice_id)
    check(f"Alice and Bob are friends ({s})", s == 200)
    s, r, _ = B.post("/api/gacha/open", {"pack": "std", "n": 2})
    check(f"Bob starts with the new 10 and opens 2 ({s}, {r.get('me', {}).get('packs')})", s == 200 and r["me"]["packs"] == 8)
    bob_cards = held(r["me"]["cards"])
    s, r, _ = A.get("/api/gacha/board")
    bd = {x["name"]: x for x in r.get("board", [])}
    check(f"the board: Alice and Bob, album sizes and showcases ({ {k: (v.get('sv'), v.get('show')) for k, v in bd.items()} })", s == 200 and set(bd) == {"Alice", "Bob"} and bd["Alice"]["show"] == [2, 1] and bd["Alice"]["me"] and bd["Bob"]["sv"] >= 1)
    pts = [x.get("pts", 0) for x in r["board"]]
    check(f"ranked by score ({[(x['name'], x.get('pts')) for x in r['board']]})", all(p > 0 for p in pts) and pts == sorted(pts, reverse=True))
    s, r, _ = A.get("/api/gacha/u/" + bob_id)
    check(f"a friend's album ({s})", s == 200 and held(r["cards"]) == bob_cards)
    s, r, _ = O.get("/api/gacha/u/" + alice_id)
    check(f"not someone else's ({s})", s == 403)
    # (their packs are random, so either may have spare copies of Mash (1) or Altria (2): count, don't assume one)
    want = next(c for c in bob_cards if c not in (1, 2))
    s, ra, _ = A.get("/api/gacha"); alt = held(ra["me"]["cards"])[2]
    s, r, _ = A.post("/api/gacha/trades", {"to": bob_id, "give": [[2, 1]], "want": [[want, 1]]})
    check(f"Alice offers Altria for one of Bob's ({s})", s == 200)
    t1 = r["id"]
    s, r, _ = A.post("/api/gacha/trades", {"to": O.user["id"], "give": [[2, 1]], "want": []})
    check(f"not to someone who isn't a friend ({s})", s == 403)
    s, r, _ = A.post("/api/gacha/trades", {"to": bob_id, "give": [[2, 50]], "want": []})
    check(f"not cards you don't have ({s})", s == 409)
    s, r, _ = B.get("/api/gacha")
    check(f"Bob sees an offer waiting ({r['me']['trades']})", r["me"]["trades"]["inbox"] == 1)
    s, r, _ = A.post("/api/gacha/trades/%s/accept" % t1)
    check(f"only who got it accepts ({s})", s == 403)
    s, r, _ = B.post("/api/gacha/trades/%s/accept" % t1)
    check(f"Bob accepts ({s})", s == 200)
    s, ra, _ = A.get("/api/gacha"); s, rb, _ = B.get("/api/gacha")
    ha, hb = held(ra["me"]["cards"]), held(rb["me"]["cards"])
    check(f"the cards moved: Altria to Bob, Bob's card to Alice ({ha.get(2)}, {hb.get(2)}, {ha.get(want)})", ha.get(2, 0) == alt - 1 and hb.get(2) == bob_cards.get(2, 0) + 1 and ha.get(want, 0) >= 1)
    s, r, _ = B.post("/api/gacha/trades/%s/accept" % t1)
    check(f"not twice ({s})", s == 409)
    # two offers of every Mash Alice has: the second can't go through
    s, r1, _ = A.post("/api/gacha/trades", {"to": bob_id, "give": [[1, ha[1]]], "want": []})
    s, r2, _ = A.post("/api/gacha/trades", {"to": bob_id, "give": [[1, ha[1]]], "want": []})
    ok1 = B.post("/api/gacha/trades/%s/accept" % r1["id"])[0]; s2, rr2, _ = B.post("/api/gacha/trades/%s/accept" % r2["id"])
    check(f"the same card twice: the second offer fails, nothing is lost ({ok1}, {s2}: {rr2.get('message')})", ok1 == 200 and s2 == 409 and "any more" in rr2.get("message", ""))
    s, r3, _ = A.post("/api/gacha/trades", {"to": bob_id, "give": [], "want": [[2, 1]]})
    check("decline", B.post("/api/gacha/trades/%s/decline" % r3["id"])[0] == 200)
    s, r4, _ = A.post("/api/gacha/trades", {"to": bob_id, "give": [], "want": [[2, 1]]})
    check("cancel", A.post("/api/gacha/trades/%s/cancel" % r4["id"])[0] == 200 and B.post("/api/gacha/trades/%s/accept" % r4["id"])[0] == 409)
    s, r, _ = A.get("/api/gacha/trades")
    st = sorted(t["state"] for t in r["trades"])
    check(f"the trades list: done, declined, cancelled, the one that failed still waiting ({st})", st == ["cancelled", "declined", "done", "done", "open"])

    # ---------- two opens at once ----------
    s, r, _ = B.get("/api/gacha"); packs = r["me"]["packs"]; before = sum(c[1] for c in r["me"]["cards"])
    res = []
    def one(): res.append(B.post("/api/gacha/open", {"pack": "std", "n": 3})[0])
    ts = [threading.Thread(target=one) for _ in range(5)]; [t.start() for t in ts]; [t.join() for t in ts]
    s, r, _ = B.get("/api/gacha")
    got = res.count(200)
    check(f"five opens of 3 at once with {packs} packs: no pack spent twice ({res}, {r['me']['packs']} left, {r['me']['opened']} opened)", got * 3 <= packs and r["me"]["packs"] == packs - got * 3)
    check(f"and the album has exactly the cards those opens gave ({got} × 15)", sum(c[1] for c in r["me"]["cards"]) == before + got * 15)

    # ---------- the feed ----------
    s, r, _ = B.get("/api/feed")
    pulled = [x for x in r.get("items", []) if x["kind"] == "pulled"]
    check(f"Bob hears about Alice's Legendary ({len(pulled)})", len(pulled) >= 1 and pulled[0]["user"]["name"] == "Alice" and pulled[0]["data"]["tier"] == "Legendary")

    # ---------- banners ----------
    s, r, _ = O.get("/api/gacha"); cur = {k: v for k, v in r["cfg"].items() if k not in ("odds", "classes", "ceKinds", "extra", "list", "rarity", "ceRarity")}
    now = int(time.time() * 1000)
    ban = dict(solo, id="ban", name="Altria banner", only=[], classes=["Archer"], rates={"t1": 0, "t2": 0, "t3": 0, "t4": 0, "t5": 100}, cover={"no": 0, "cls": ""}, feat={"cards": [2], "share": 50}, **{"from": now + 3600000, "to": 0})
    s, r, _ = O.call("PUT", "/api/gacha/cfg", {"cfg": dict(cur, packs=cur["packs"] + [ban])})
    check(f"a banner that opens in an hour ({s})", s == 200 and r["cfg"]["packs"][-1]["from"] == now + 3600000)
    s, r, _ = O.post("/api/gacha/open", {"pack": "ban", "n": 1})
    check(f"it can't be opened yet ({s}: {r.get('message')})", s == 409 and r.get("error") == "not_open" and "isn't open yet" in r.get("message", ""))
    ban.update({"from": 0, "to": now - 1000})
    O.call("PUT", "/api/gacha/cfg", {"cfg": dict(cur, packs=cur["packs"] + [ban])})
    s, r, _ = O.post("/api/gacha/open", {"pack": "ban", "n": 1})
    check(f"nor once it's ended ({s}: {r.get('message')})", s == 409 and "has ended" in r.get("message", ""))
    s, r, _ = O.call("PUT", "/api/gacha/cfg", {"cfg": dict(cur, packs=cur["packs"] + [ban])})
    s, r, _ = O.call("PUT", "/api/gacha/cfg", {"cfg": dict(cur, packs=cur["packs"] + [dict(ban, to=now - 5000, **{"from": now})])})
    check(f"a banner that ends before it opens is refused ({s}: {r.get('message')})", s == 400 and "end after it starts" in r.get("message", ""))
    # (one open now and for three days, and one that opens in two days, for the page later)
    soon = dict(ban, id="soon", name="Next banner", feat={"cards": [1], "share": 50}, color="#2a8a6a", **{"from": now + 2 * 86400000, "to": 0})
    ban.update({"from": now - 1000, "to": now + 3 * 86400000})
    # (a class set: one alone in its class and tier, from the server's own list; and a milestone at 3 different cards)
    pool = json.loads(re.search(r"POOL = (\[.*?\]);?\n", open(os.path.join(ROOT, "server", "gacha_pool.js"), encoding="utf-8").read(), re.S).group(1))
    classes = json.loads(re.search(r"CLASSES = (\[.*?\])", open(os.path.join(ROOT, "server", "gacha_pool.js"), encoding="utf-8").read()).group(1))
    by = {}
    for x in pool:
        if len(x) > 3 and x[3]: continue
        by.setdefault((classes[x[2]], "t%d" % max(1, min(5, x[1])) if x[1] > 1 else "t1"), []).append(x[0])
    one = next(((k, v[0]) for k, v in sorted(by.items(), key=lambda kv: -int(kv[0][1][1])) if len(v) == 1), None)
    check(f"a class set of one servant to finish ({one})", one is not None)
    setpack = dict(solo, id="set", name="Set pack", only=[one[1]], cover={"no": 0, "cls": ""}, size=1, last="")
    # (and a god pack that's always one, in a pack type of its own: Legendary Altrias)
    gp = dict(solo, id="gp", name="God test", only=[2], cover={"no": 0, "cls": ""}, color="#8a5bd6")
    s, r, _ = O.call("PUT", "/api/gacha/cfg", {"cfg": dict(cur, packs=cur["packs"] + [ban, soon, setpack, gp], god={"odds": 5, "rates": {}})})
    check(f"a god pack with a chance but no rates is refused ({s}: {r.get('message')})", s == 400 and "god pack" in r.get("message", ""))
    s, r, _ = O.call("PUT", "/api/gacha/cfg", {"cfg": dict(cur, packs=cur["packs"] + [ban, soon, setpack, gp], god={"odds": 5, "rates": {"t5": 1}, "only": [1]})})
    check(f"nor one whose rates miss its cards (Mash is Epic) ({s}: {r.get('message')})", s == 400 and "can't give anything" in r.get("message", ""))
    god = {"odds": 1, "name": "Grail pack", "rates": {"t5": 1}, "only": [2], "onlyCe": [], "ce": 0, "packs": ["gp"]}
    s, r, _ = O.call("PUT", "/api/gacha/cfg", {"cfg": dict(cur, packs=cur["packs"] + [ban, soon, setpack, gp], miles=[[3, 2, 2000], [5000, 1, 0]], np=3, god=god)})
    check(f"open for three days, another in two, a pack for the set, milestones at 3 and 5000 ({s}: {r.get('message')})", s == 200 and [p["id"] for p in r["cfg"]["packs"]][-4:] == ["ban", "soon", "set", "gp"])
    check(f"the god pack, only in its own pack type ({r.get('cfg', {}).get('god')})", r["cfg"]["god"] == god)
    fo = next(o for o in r["cfg"]["odds"] if o["id"] == "ban")["kinds"][0]["feat"]
    check(f"the page is told Altria's own chance: 50% a card ({fo})", fo == [[2, 50, None]])
    s, r, _ = O.post("/api/gacha/open", {"pack": "ban", "n": 5})
    cs = r.get("cards", [])
    alt = [c for c in cs if c["no"] == 2]
    check(f"the banner: 25 Legendaries, Altria among them though it keeps to Archers ({s}, {len(alt)} of {len(cs)})", s == 200 and len(cs) == 25 and all(c["t"] == "t5" for c in cs) and 3 <= len(alt) <= 22)
    check("each Altria is marked featured, and nothing else", all(bool(c.get("feat")) == (c["no"] == 2) for c in cs))
    check(f"NP levels (up to NP3 here): her first is new, the next two raise her NP ({[(c.get('isNew'), c.get('np')) for c in alt[:4]]})",
          alt[0]["isNew"] and not alt[0].get("np") and [c.get("np") for c in alt[1:3]] == [2, 3] and not any(c.get("np") for c in alt[3:]))
    s, r, _ = O.post("/api/gacha/break", {"cards": [[2, 999]]})
    left = held(r.get("me", {}).get("cards", []))
    check(f"breaking her: only the copies past NP3 ({s}, {r.get('dust')}, {left.get(2)} left)", (s == 200 and r["dust"] == (len(alt) - 3) * 80 and left.get(2) == 3) if len(alt) > 3 else s == 409)
    s, r, _ = O.post("/api/gacha/open", {"pack": "soon", "n": 1})
    check(f"the next banner waits ({s})", s == 409)
    s, r, _ = O.post("/api/gacha/open", {"pack": "gp", "n": 1})
    check(f"a god pack: every card by its own rates and cards, each marked ({s}, {r.get('gods')}, {[(c['no'], c['t'], c.get('god')) for c in r.get('cards', [])][:2]})",
          s == 200 and r["gods"] == [0] and len(r["cards"]) == 5 and all(c["no"] == 2 and c["t"] == "t5" and c.get("god") for c in r["cards"]))

    # ---------- rewards ----------
    key = "s:%s:%s" % one[0]
    s, r, _ = O.get("/api/gacha"); rw = {x[0]: x for x in r["me"]["rewards"]}
    check(f"the set and the milestones, and how far along ({rw.get(key)}, {rw.get('m:3')})", rw.get(key) and rw[key][2] == 1 and rw.get("m:3") and rw["m:3"][1] == 3 and rw["m:5000"][2] == 5000)
    ms = {x[0]: x for x in r["me"]["missions"]}
    check(f"today's missions: 5 packs opened, an Epic or better, new cards ({list(ms.values())})", ms.get("d:open3") == ["d:open3", 3, 3, 1, 0, False] and ms["d:epic"][1] == 1 and ms["d:new1"][1] == 1)
    if rw.get(key) and rw[key][1] == 0:
        s, r, _ = O.post("/api/gacha/reward", {"key": key})
        check(f"not before it's finished ({s})", s == 409)
    s, r, _ = O.post("/api/gacha/open", {"pack": "set", "n": 1})
    packs0, dust0 = r["me"]["packs"], r["me"]["dust"]
    prize = rw[key][3]
    s, r, _ = O.post("/api/gacha/reward", {"key": key})
    check(f"the finished set: {prize} packs ({s}, {r.get('packs')}, {r.get('me', {}).get('packs')})", s == 200 and r["packs"] == prize and r["me"]["packs"] == packs0 + prize and key in r["me"]["got"])
    s, r, _ = O.post("/api/gacha/reward", {"key": key})
    check(f"once ({s})", s == 409)
    s, r, _ = O.post("/api/gacha/reward", {"all": True})
    check(f"all that's ready: the milestone at 3 (2 packs, 2000 Fragments) and today's three missions (a pack each) ({s}, {r.get('got')})",
          s == 200 and sorted(r["got"]) == ["d:epic", "d:new1", "d:open3", "m:3"] and r["packs"] == 5 and r["dust"] == 2000 and r["me"]["dust"] == dust0 + 2000)
    check("the missions are taken for today, the milestone for good", all(x[5] for x in r["me"]["missions"]) and "m:3" in r["me"]["got"] and not any(k.startswith("d:") for k in r["me"]["got"]))
    s, r, _ = O.post("/api/gacha/reward", {"all": True})
    check(f"then nothing ({s}: {r.get('message')})", s == 409 and "Nothing to claim" in r.get("message", ""))
    s, r, _ = O.post("/api/gacha/open", {"pack": "std", "n": 2})
    check(f"other pack types never turn into the god pack ({s}, {r.get('gods')})", s == 200 and r["gods"] == [] and not any(c.get("god") for c in r["cards"]))

    # ---------- the market ----------
    s, m, _ = O.get("/api/gacha/market")
    check(f"the market: 8 cards in stock with prices, when the stock changes, 20 sells today ({s}, {len(m.get('stock', []))}, {m.get('left')})",
          s == 200 and len(m["stock"]) == 8 and all(x[1] > 0 and x[2] > 0 and x[3] is False for x in m["stock"]) and m["ends"] > time.time() * 1000 and m["left"] == 20)
    cheap = min(m["stock"], key=lambda x: x[1]); d0 = O.get("/api/gacha")[1]["me"]["dust"]
    s, r, _ = O.post("/api/gacha/market/buy", {"id": cheap[0], "price": cheap[1] - 1})
    check(f"a price that moved up since you looked isn't taken ({s}: {r.get('message')})", s == 409 and r.get("error") == "price_moved")
    s, r, _ = O.post("/api/gacha/market/buy", {"id": cheap[0], "price": cheap[1]})
    check(f"buying from the stock: the card, its price in Fragments ({s}, {r.get('price')}, {d0} → {r.get('me', {}).get('dust')})", s == 200 and r["price"] == cheap[1] and r["me"]["dust"] == d0 - cheap[1] and held(r["me"]["cards"]).get(cheap[0], 0) >= 1)
    s, r, _ = O.post("/api/gacha/market/buy", {"id": cheap[0]})
    check(f"once a stock ({s}: {r.get('message')})", s == 409 and r.get("error") == "bought")
    s, m2, _ = O.get("/api/gacha/market")
    p2 = next(x for x in m2["stock"] if x[0] == cheap[0])
    check(f"bought, and its price goes up a little ({cheap[1]} → {p2[1]}), marked bought", p2[1] >= cheap[1] and p2[3] is True)
    s, r, _ = O.post("/api/gacha/market/buy", {"id": 99999})
    check(f"a card not in stock isn't for sale ({s})", s == 409 and r.get("error") == "gone")
    if m2["sell"]:
        sid, sp, _, k = m2["sell"][0]; d1 = O.get("/api/gacha")[1]["me"]["dust"]
        s, r, _ = O.post("/api/gacha/market/sell", {"cards": [[sid, 1]], "prices": {str(sid): sp}})
        check(f"selling a spare to the market ({s}, +{r.get('dust')}, {d1} → {r.get('me', {}).get('dust')})", s == 200 and r["dust"] == sp and r["me"]["dust"] == d1 + sp)
        s, m3, _ = O.get("/api/gacha/market")
        check(f"one fewer sell today ({m3.get('left')})", m3["left"] == 19)
    # (a Craft Essence Alice has at most one of: her packs are random, and a spare copy would rightly sell)
    ha0 = held(A.get("/api/gacha")[1]["me"]["cards"]); none = next(c for c in [CE + 48] + [CE + n for n in range(1, 500)] if ha0.get(c, 0) <= 1)
    s, r, _ = A.post("/api/gacha/market/sell", {"cards": [[none, 999]]})
    check(f"a card you've no spare of isn't sold ({none - CE}: {s}: {r.get('message')})", s == 409 and "spare" in r.get("message", ""))

    # ---------- the shops: everyone's, with names ----------
    for who in (A, B): who.post("/api/gacha/reward", {"all": True})
    ha = held(A.get("/api/gacha")[1]["me"]["cards"]); x1 = sorted(ha)[0]; n1 = ha[x1]
    s, r, _ = A.post("/api/gacha/shop", {"sid": x1, "price": 50})
    lid = r.get("id")
    check(f"Alice puts a card in her shop for 50: it leaves her album while it's up ({s}, {n1} → {held(r.get('me', {}).get('cards', [])).get(x1, 0)})", s == 200 and held(r["me"]["cards"]).get(x1, 0) == n1 - 1)
    s, r, _ = B.get("/api/gacha/shop")
    ls = {x[0]: x for x in r.get("list", [])}
    check(f"Bob sees it, with Alice's name, and not her account id: only whether it's his ({ls.get(lid)})", s == 200 and lid in ls and ls[lid][4] == "Alice" and ls[lid][2] == 50 and ls[lid][1] == x1 and ls[lid][5] is False)
    s, r, _ = B.get("/api/gacha/shop?ids=" + str(x1))
    check(f"and finds it by card ({len(r.get('list', []))})", any(x[0] == lid for x in r["list"]))
    s, r, _ = A.post("/api/gacha/shop/" + lid + "/buy", {})
    check(f"not from your own shop ({s})", s == 409 and r.get("error") == "yours")
    da, do = A.get("/api/gacha")[1]["me"]["dust"], O.get("/api/gacha")[1]["me"]["dust"]
    s, r, _ = O.post("/api/gacha/shop/" + lid + "/buy", {})
    check(f"Noyr buys it: the card for 50 ({s}, {do} → {r.get('me', {}).get('dust')})", s == 200 and r["card"]["no"] == x1 and r["me"]["dust"] == do - 50)
    check(f"Alice gets 48 (5% kept back) ({da} → {A.get('/api/gacha')[1]['me']['dust']})", A.get("/api/gacha")[1]["me"]["dust"] == da + 48)
    s, r, _ = A.get("/api/gacha/shop")
    mine = {x[0]: x for x in r["mine"]}
    check(f"Alice's shop says who bought it ({mine.get(lid)})", mine.get(lid) and mine[lid][4] == "sold" and mine[lid][5] == "Noyr")
    s, r, _ = B.post("/api/gacha/shop/" + lid + "/buy", {})
    check(f"and it's gone ({s})", s == 409 and r.get("error") == "gone")
    # (a swap: Bob's card for one Noyr has)
    hb = held(B.get("/api/gacha")[1]["me"]["cards"]); ho = held(O.get("/api/gacha")[1]["me"]["cards"])
    # (one Alice hasn't got either, so her try fails for the right reason whatever cards came out)
    ha0 = held(A.get("/api/gacha")[1]["me"]["cards"])
    give = sorted(hb)[0]; want = next(c for c in sorted(ho) if c != give and c not in hb and c not in ha0)
    s, r, _ = B.post("/api/gacha/shop", {"sid": give, "want": want}); sw = r.get("id")
    s, r, _ = A.post("/api/gacha/shop/" + sw + "/buy", {})
    check(f"a swap needs the card it's up for ({s}: {r.get('message')})", s == 409 and r.get("error") == "short")
    s, r, _ = O.post("/api/gacha/shop/" + sw + "/buy", {})
    ho2, hb2 = held(r.get("me", {}).get("cards", [])), held(B.get("/api/gacha")[1]["me"]["cards"])
    check(f"Noyr swaps: Bob's card in, the one asked for out, to Bob ({s})", s == 200 and ho2.get(give, 0) == ho.get(give, 0) + 1 and ho2.get(want, 0) == ho[want] - 1 and hb2.get(want, 0) == 1)
    # (taken back: the card comes home)
    ha = held(A.get("/api/gacha")[1]["me"]["cards"]); x2 = sorted(ha)[-1]
    s, r, _ = A.post("/api/gacha/shop", {"sid": x2, "price": 7}); tb = r.get("id")
    s, r, _ = B.post("/api/gacha/shop/" + tb + "/cancel", {})
    check(f"only the seller takes it back ({s})", s == 403)
    s, r, _ = A.post("/api/gacha/shop/" + tb + "/cancel", {})
    check(f"Alice takes it back, and it's in her album again ({s})", s == 200 and held(r["me"]["cards"]).get(x2) == ha[x2])
    # (two buyers at once: one gets it)
    s, r, _ = A.post("/api/gacha/shop", {"sid": x2, "price": 10}); race = r.get("id")
    out = []
    def buy(c): out.append(c.post("/api/gacha/shop/" + race + "/buy", {})[0])
    ts = [threading.Thread(target=buy, args=(c,)) for c in (O, B)]; [t.start() for t in ts]; [t.join() for t in ts]
    hb3, ho3 = held(B.get("/api/gacha")[1]["me"]["cards"]), held(O.get("/api/gacha")[1]["me"]["cards"])
    check(f"two buyers at once: one gets it, the other doesn't, nothing doubled ({sorted(out)})", sorted(out) == [200, 409] and (hb3.get(x2, 0) - hb2.get(x2, 0)) + (ho3.get(x2, 0) - ho2.get(x2, 0)) == 1)
    s, r, _ = A.post("/api/gacha/shop", {"sid": x1, "price": 0})
    check(f"a price of 0 isn't one ({s})", s in (400, 409))
    s, r, _ = A.post("/api/gacha/shop", {"sid": 999999, "price": 5})
    check(f"nor a card that isn't in the Packs ({s})", s == 400)

    # ---------- the owner's numbers, and an account deleted ----------
    s, r, _ = O.get("/api/gacha/stats")
    check(f"the owner's numbers ({r})", s == 200 and r["players"] == 3 and r["opened"] >= 15 and r["trades"] == 5 and r["shopSold"] == 3 and r["marketBuys"] >= 1)
    check("only the owner's", A.get("/api/gacha/stats")[0] == 403)
    s, r, _ = A.post("/api/account/delete", {"confirm": "DELETE", "key": key_of(ACCTS[1][1], PW)})
    s, r, _ = O.get("/api/gacha/stats")
    check(f"deleting Alice takes her cards and trades along ({s}, {r})", r["players"] == 2 and r["trades"] == 0)
    return bob_id

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
FIX = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "fixtures")
def pics(pg):
    # (for screenshots: Atlas Academy's pictures as the tests' stand-ins, faces square and the rest tall)
    if SHOTS: pg.route("https://static.atlasacademy.io/**", lambda r: r.fulfill(path=os.path.join(FIX, "ph_face.png" if "/Faces/" in r.request.url or "/Coins/" in r.request.url else "ph_art.png"), content_type="image/png"))
def ui_part(base):
    with sync_playwright() as p:
        b = p.chromium.launch()
        ctx, pg = browser_ctx(b); pics(pg)
        pg.goto(base + "/#packs"); pg.wait_for_timeout(1500)
        sign_in(pg, ACCTS[0][1], PW); pg.wait_for_timeout(2500)
        pg.evaluate("document.querySelector('[data-action=tab][data-tab=packs]').click()"); pg.wait_for_timeout(1200)
        t = pg.evaluate("[...document.querySelectorAll('#packs .pk-tabs [role=tab]')].map(b => b.firstChild.textContent.trim())")
        check(f"the page: Open, Album, Rewards, Friends, Trades, Market, Owner for the owner ({t})", t == ["Open", "Album", "Rewards", "Friends", "Trades", "Market", "Owner"])
        sh = pg.evaluate("""(() => { const q = (id) => document.querySelector(`#packs .pk-pack:has([data-id="${id}"])`);
          const b = q('ban'), s = q('soon'); return {ban: b && b.querySelector('.pk-when').textContent, feat: b && b.querySelectorAll('.pk-feat-l .pk-th').length,
          soon: s && s.querySelector('.pk-when').textContent, soonOff: s && [...s.querySelectorAll('[data-action=pk-open]')].every((x) => x.disabled)}; })()""")
        check(f"the banner on the shelf: when it ends and who's featured ({sh})", bool(sh["ban"]) and sh["ban"].startswith(("Ends in 2d 23h", "Ends in 3d")) and "0h" not in sh["ban"])
        check(f"its featured card shown ({sh['feat']})", sh["feat"] == 1)
        check(f"the next banner: when it opens, and Open waits ({sh['soon']}, {sh['soonOff']})", bool(sh["soon"]) and sh["soon"].startswith(("Opens in 1d 23h", "Opens in 2d")) and sh["soonOff"])
        # sound: off at first, on with a press, kept in this browser
        snd = pg.evaluate("document.querySelector('#packs .pk-snd').getAttribute('aria-pressed')")
        pg.click("#packs .pk-snd"); pg.wait_for_timeout(300)
        check(f"sound: off at first, on with a press, kept in this browser ({snd})", snd == "false" and pg.evaluate("document.querySelector('#packs .pk-snd').getAttribute('aria-pressed')") == "true"
              and pg.evaluate("localStorage.getItem('spirit-origin-list:v1:packs-sound')") == "1")
        n0 = pg.evaluate("window.__fgiPacks.state().me.packs")
        check(f"the owner's packs ({n0})", n0 >= 2)
        if SHOTS: pg.screenshot(path=f"{SHOTS}/packs-open.png")
        # (the reveals run fast here, but for the top tier's one, timed below)
        pg.evaluate("window.__fgiPacks.fxSpeed(10)")
        pg.click('#packs [data-action="pk-open"][data-id="std"][data-n="1"]'); pg.wait_for_timeout(1200)
        st = pg.evaluate("window.__fgiPacks.state().stage")
        check(f"the stage: the pack first, its cards already drawn ({st and st['phase']}, {st and len(st['cards'])})", st and st["phase"] == "pack" and len(st["cards"]) == 5)
        check("the sound switch is on the stage too", pg.locator("#pk-stage .pk-snd[aria-pressed=true]").count() == 1)
        check("it's a dialog over the page, and the page doesn't scroll", pg.evaluate("document.getElementById('pk-stage').getAttribute('aria-modal') === 'true' && document.documentElement.classList.contains('pk-staged')"))
        if SHOTS: pg.screenshot(path=f"{SHOTS}/packs-sealed.png")
        # tearing by hand: halfway and let go, it settles back; all the way across, it opens
        bx = pg.locator("#pk-stage .pk-sealed").bounding_box(); y = bx["y"] + bx["height"] * 0.07
        pg.mouse.move(bx["x"] + 6, y); pg.mouse.down(); pg.mouse.move(bx["x"] + bx["width"] * 0.5, y, steps=6); pg.wait_for_timeout(120)
        half = pg.evaluate("(() => { const b = document.querySelector('#pk-stage .pk-sealed'); return [b.style.getPropertyValue('--tp'), b.classList.contains('ripping'), [...b.querySelectorAll('.pk-strip i')].filter((i) => getComputedStyle(i).transform !== 'none' && getComputedStyle(i).transform !== 'matrix(1, 0, 0, 1, 0, 0)').length]; })()")
        check(f"dragging across the top tears it piece by piece ({half})", 0.4 < float(half[0] or 0) < 0.6 and half[1] and 4 <= half[2] <= 8)
        if SHOTS: pg.screenshot(path=f"{SHOTS}/packs-tearing.png")
        pg.mouse.up(); pg.wait_for_timeout(450)
        back = pg.evaluate("[window.__fgiPacks.state().stage.phase, document.querySelector('#pk-stage .pk-sealed').style.getPropertyValue('--tp')]")
        check(f"let go halfway: it settles back, still sealed ({back})", back == ["pack", "0"])
        pg.mouse.move(bx["x"] + 6, y); pg.mouse.down(); pg.mouse.move(bx["x"] + bx["width"] - 3, y, steps=10); pg.mouse.up()
        till(pg, "(() => { const s = window.__fgiPacks.state().stage; return !!s && s.phase === 'cards'; })()"); pg.wait_for_timeout(900)
        check("all the way across: it opens, five cards face down", pg.locator("#pk-stage .pk-flip:not(.on)").count() == 5)
        if SHOTS: pg.screenshot(path=f"{SHOTS}/packs-facedown.png")
        # peeking: the corner drags back to show the tier's colour; let go and it falls back, face down
        c1 = pg.locator("#pk-stage .pk-flip[data-k='1'] .pk-peel").bounding_box()
        pg.mouse.move(c1["x"] + c1["width"] - 6, c1["y"] + c1["height"] - 6); pg.mouse.down(); pg.mouse.move(c1["x"] + c1["width"] - 40, c1["y"] + c1["height"] - 40, steps=6); pg.wait_for_timeout(150)
        pk = pg.evaluate("(() => { const b = document.querySelector(\"#pk-stage .pk-flip[data-k='1']\"); return [Number(b.style.getPropertyValue('--s')), b.classList.contains('peeling'), getComputedStyle(b.querySelector('.pk-peel .u')).transform]; })()")
        check(f"dragging a face-down card's corner back peels it ({pk[:2]})", 0.3 < pk[0] < 0.8 and pk[1] and pk[2] != "none")
        if SHOTS: pg.screenshot(path=f"{SHOTS}/packs-peek.png")
        pg.mouse.up(); pg.wait_for_timeout(450)
        st = pg.evaluate("window.__fgiPacks.state().stage")
        check(f"let go: it falls back, and stays face down ({st['flipped']})", 1 not in st["flipped"] and pg.evaluate("document.querySelector(\"#pk-stage .pk-flip[data-k='1']\").style.getPropertyValue('--s')") == "0")
        fo = pg.evaluate("[['t3'], ['t4'], ['t5', 't2'], ['t1']].map((ts) => window.__fgiPacks.fakeOf(ts, false)).concat([window.__fgiPacks.fakeOf(['t1'], true)])")
        check(f"fake-outs only when something big is inside: none for a Rare, the tier below the top's for an Epic, the top's for a Legendary and a god pack ({fo})", fo == [0, 1, 2, 0, 2])
        pg.click("#pk-stage .pk-flip[data-k='0']")
        check("a card turned over", till(pg, "window.__fgiPacks.state().stage.flipped.length >= 1", 8000))
        pg.click('#pk-stage [data-action="pk-flip-all"]'); till(pg, "!!document.querySelector('#pk-stage [data-action=\"pk-done\"]')", 20000)
        check("Turn them all over: every card, then what you got", pg.locator("#pk-stage .pk-flip.on").count() == 5 and pg.locator('#pk-stage [data-action="pk-done"]').count() == 1)
        if SHOTS: pg.screenshot(path=f"{SHOTS}/packs-revealed.png")
        pg.click("#pk-stage .pk-flip.on[data-k='0']"); pg.wait_for_timeout(500)
        no0 = pg.evaluate("window.__fgiPacks.state().stage.cards[0].no")
        check(f"a turned card opens its own view over the stage ({no0})", pg.locator("#pk-cv").count() == 1 and pg.evaluate("window.__fgiPacks.view().id") == no0)
        pg.keyboard.press("Escape"); pg.wait_for_timeout(300)
        check("Esc closes the view, and the stage is still there", pg.locator("#pk-cv").count() == 0 and pg.locator("#pk-stage").count() == 1)
        moved = pg.evaluate("""(() => { const s = [...document.styleSheets].flatMap((x) => { try { return [...x.cssRules]; } catch (e) { return []; } });
          const k = s.filter((r) => r.type === 7 && /^pk/.test(r.name)); return k.flatMap((r) => [...r.cssRules].flatMap((f) => [...f.style].filter((p) => p !== 'transform' && p !== 'opacity'))); })()""")
        check(f"the stage's animations move only transform and opacity ({moved})", not moved)
        pg.keyboard.press("Escape"); pg.wait_for_timeout(500)
        check("Esc closes the stage, back on the page", pg.locator("#pk-stage").count() == 0 and not pg.evaluate("document.documentElement.classList.contains('pk-staged')"))
        # the top tier's moment: the Altria pack gives nothing else
        # (the sealed pack floats on purpose, so a click doesn't wait for it to be still: a busy runner never saw it still)
        pg.evaluate("window.__fgiPacks.fxSpeed(1)")
        pg.click('#packs [data-action="pk-open"][data-id="solo"][data-n="1"]'); pg.wait_for_timeout(1200)
        pg.click("#pk-stage .pk-sealed", force=True); pg.wait_for_timeout(1200)
        check(f"a pack of Legendaries fakes out before it opens, over the stage ({pg.evaluate('window.__fgiPacks.state().stage.fake')})", pg.evaluate("window.__fgiPacks.state().stage.fake") == 2 and pg.locator("#pk-stage .pk-stage-in.fake").count() == 1 and pg.locator(".fx-root canvas").count() == 2)
        if SHOTS: pg.screenshot(path=f"{SHOTS}/packs-fake.png")
        till(pg, "(() => { const s = window.__fgiPacks.state().stage; return !!s && s.phase === 'cards'; })()"); pg.wait_for_timeout(900)
        check("and its overlay is gone once the cards are out", pg.locator(".fx-root").count() == 0)
        t0 = time.time(); pg.click("#pk-stage .pk-flip[data-k='2']"); pg.wait_for_timeout(700)
        st = pg.evaluate("window.__fgiPacks.state().stage")
        check(f"a top-tier card: it lifts out of its row for its reveal ({st and st['hold']})", st and st["hold"] == 2 and 2 not in st["flipped"] and pg.locator(".fx-root .fx-hero .pk-face .pk-card").count() == 1
              and pg.evaluate("document.querySelector(\"#pk-stage .pk-flip[data-k='2']\").style.visibility") == "hidden")
        pg.click("#pk-stage .pk-flip[data-k='3']", force=True); pg.wait_for_timeout(200)
        check("no other card turns while it plays", 3 not in pg.evaluate("window.__fgiPacks.state().stage.flipped"))
        pg.wait_for_timeout(7100)
        if SHOTS: pg.screenshot(path=f"{SHOTS}/packs-moment.png")
        title = pg.evaluate("(document.querySelector('.fx-title b') || {}).textContent")
        check(f"past 5 s it's still playing, and calls the tier ({title})", pg.evaluate("window.__fgiPacks.state().stage.hold") == 2 and title == "LEGENDARY")
        till(pg, "window.__fgiPacks.state().stage.flipped.includes(2)", 8000); took = time.time() - t0
        check(f"the top tier's reveal takes 10 s ({took:.1f})", 9.6 < took < 11.5)
        check("then it settles: turned over in its row, the overlay gone", pg.locator("#pk-stage .pk-flip.on[data-k='2']").count() == 1 and pg.locator(".fx-root").count() == 0)
        pg.evaluate("window.__fgiPacks.fxSpeed(10)")
        pg.keyboard.press("Escape"); pg.wait_for_timeout(400)
        # a banner pack: its featured cards are marked
        pg.click('#packs [data-action="pk-open"][data-id="ban"][data-n="1"]'); pg.wait_for_timeout(1200)
        pg.click("#pk-stage .pk-sealed", force=True); till(pg, "(() => { const s = window.__fgiPacks.state().stage; return !!s && s.phase === 'cards'; })()"); pg.wait_for_timeout(900)
        pg.click('#pk-stage [data-action="pk-flip-all"]'); till(pg, "!!document.querySelector('#pk-stage [data-action=\"pk-done\"]')", 30000)
        nf = pg.evaluate("window.__fgiPacks.state().stage.cards.filter((c) => c.feat).length")
        check(f"a banner's featured cards say so ({nf})", pg.locator("#pk-stage .pk-feat").count() == nf)
        if SHOTS: pg.screenshot(path=f"{SHOTS}/packs-banner-cards.png")
        pg.keyboard.press("Escape"); pg.wait_for_timeout(400)
        # a god pack: it fakes out as the top tier does, shows its name, and says so at the end
        pg.evaluate("window.__fgiPacks.fxSpeed(1)")
        pg.click('#packs [data-action="pk-open"][data-id="gp"][data-n="1"]'); pg.wait_for_timeout(1200)
        pg.click("#pk-stage .pk-sealed", force=True); pg.wait_for_timeout(450)
        g = pg.evaluate("[window.__fgiPacks.state().stage.fake, !!document.querySelector('#pk-stage .fake-god'), (document.querySelector('#pk-stage .pk-godtag') || {}).textContent]")
        check(f"a god pack fakes out and shows its name ({g})", g == [2, True, "Grail pack"])
        pg.evaluate("window.__fgiPacks.fxSpeed(10)")
        if SHOTS: pg.screenshot(path=f"{SHOTS}/packs-god.png")
        till(pg, "(() => { const s = window.__fgiPacks.state().stage; return !!s && s.phase === 'cards'; })()"); pg.wait_for_timeout(900)
        pg.click('#pk-stage [data-action="pk-flip-all"]'); till(pg, "!!document.querySelector('#pk-stage [data-action=\"pk-done\"]')", 60000)
        check("and says so at the end", "Grail pack!" in (pg.evaluate("(document.querySelector('#pk-stage .pk-godline') || {}).textContent") or ""))
        pg.keyboard.press("Escape"); pg.wait_for_timeout(400)
        if SHOTS:
            pg.click('#packs [data-action="pk-odds"][data-id="ban"]'); pg.wait_for_timeout(300)
            pg.locator('#packs .pk-pack:has([data-id="ban"])').scroll_into_view_if_needed(); pg.screenshot(path=f"{SHOTS}/packs-banner.png")
            pg.click('#packs [data-action="pk-odds"][data-id="ban"]'); pg.wait_for_timeout(200)
        # the album, in both looks
        pg.click('#packs [data-action="pk-view"][data-v="album"]'); pg.wait_for_timeout(600)
        have = pg.locator("#packs .pk-c:not(.none)").count()
        check(f"the album: yours in colour ({have})", have >= 1)
        npt = pg.evaluate("(document.querySelector('#packs .pk-c[data-no=\"2\"] b') || {}).textContent")
        check(f"Altria shows her NP, and the copies past it ({npt})", bool(re.match(r"^NP3( \+\d+)?$", npt or "")))
        if SHOTS: pg.screenshot(path=f"{SHOTS}/packs-album.png")
        # a card's own view: Altria
        pg.click('#packs .pk-c[data-no="2"]'); pg.wait_for_timeout(600)
        v = pg.evaluate("""(() => { const d = document.getElementById('pk-cv'); if (!d) return null; const f = {};
          d.querySelectorAll('.pk-cv-facts > div').forEach((x) => { f[x.querySelector('dt').textContent] = x.querySelector('dd').textContent.replace(/\\s+/g, ' ').trim(); });
          return {modal: d.getAttribute('aria-modal'), h: d.querySelector('h2').textContent, card: !!d.querySelector('.pk-cv-face .pk-card.sg'), focus: document.activeElement.className, f: f}; })()""")
        check(f"a card opens its own view: a dialog with the card in F/GI's frame ({v and (v['modal'], v['h'], v['card'], v['focus'])})", v and v["modal"] == "true" and v["h"].strip() == "#2 Altria Pendragon" and v["card"] and v["focus"] == "pk-cv-x")
        f = v["f"] if v else {}
        check(f"its numbers: servant No., class, tier, score value and yours, copies and NP ({ {k: f.get(k) for k in ('Servant No.', 'Class', 'Tier', 'Score value', 'Your score from it', 'You own')} })",
              f.get("Servant No.") == "2" and f.get("Class", "").startswith("Saber · ★★★★★") and f.get("Tier") == "Legendary" and f.get("Score value") == "40 at NP1 · 60 at NP3"
              and f.get("Your score from it", "").startswith("60") and re.match(r"^\d+ copies · NP3 · \d+ to spare$", f.get("You own", "")))
        check(f"its drop chance in each pack it's in ({f.get('Drop chance', '')[:160]})", all(w in f.get("Drop chance", "") for w in ("Servant pack", "Altria pack", "Altria banner", "100% each card", "a pack")) and "Next banner" not in f.get("Drop chance", ""))
        ch = dict(pg.evaluate("window.__fgiPacks.chance(2)"))
        check(f"Altria's chances: every card of her own pack, half of the banner's (her share), 1 in a few thousand in a servant pack ({ {k: (round(x['card'], 5), round(x['pack'], 5)) if x else None for k, x in ch.items()} })",
              abs(ch["solo"]["card"] - 1) < 1e-9 and abs(ch["ban"]["card"] - 0.5) < 1e-9 and abs(ch["ban"]["pack"] - (1 - 0.5 ** 5)) < 1e-9 and 0 < ch["std"]["card"] < 0.001 and ch["soon"] is None)
        tot = pg.evaluate("""(() => { const s = window.__fgiPacks.state(), out = {};
          for (const p of s.cfg.packs) { let c = 0, l = 0; for (const [id] of s.cfg.list) { const x = window.__fgiPacks.chance(id).find((e) => e[0] === p.id)[1]; if (x) { c += x.card; l += x.last; } } out[p.id] = [Math.round(c * 1e6) / 1e6, Math.round(l * 1e6) / 1e6]; }
          return out; })()""")
        check(f"each pack's chances add up to exactly one card, and one last card ({tot})", all(abs(c - 1) < 1e-4 and abs(l - 1) < 1e-4 for c, l in tot.values()))
        box = pg.locator("#pk-cv .pk-cv-stage").bounding_box()
        pg.mouse.move(box["x"] + box["width"] / 2, box["y"] + box["height"] / 2); pg.mouse.down(); pg.mouse.move(box["x"] + box["width"] / 2 + 160, box["y"] + box["height"] / 2 - 40, steps=8); pg.mouse.up(); pg.wait_for_timeout(200)
        sp = pg.evaluate("window.__fgiPacks.view()")
        check(f"drag to spin ({sp and (round(sp['rx']), round(sp['ry']))})", sp and sp["ry"] > 40 and sp["rx"] > 5)
        if SHOTS: pg.screenshot(path=f"{SHOTS}/packs-card-view.png")
        pg.click('#pk-cv [data-action="pk-cv-flip"]'); pg.wait_for_timeout(700)
        check("Flip turns it to its back", pg.locator("#pk-cv .pk-cv-card.flipped").count() == 1)
        if SHOTS: pg.screenshot(path=f"{SHOTS}/packs-card-back.png")
        pg.click('#pk-cv [data-action="pk-cv-reset"]'); pg.wait_for_timeout(700)
        sp = pg.evaluate("window.__fgiPacks.view()")
        check(f"Reset faces it front on ({sp and (sp['rx'], sp['ry'], sp['flip'])})", sp and sp["rx"] == 0 and sp["ry"] == 0 and not sp["flip"] and pg.locator("#pk-cv .pk-cv-card.flipped").count() == 0)
        moved = pg.evaluate("[...document.querySelectorAll('#pk-cv *')].filter((e) => { const t = getComputedStyle(e).transitionProperty; return t && t !== 'all' && t !== 'none' && t.split(',').some((p) => !/^\\s*(transform|opacity|background-color|border-color|color|box-shadow|outline|filter)\\s*$/.test(p)); }).length")
        check(f"turning it moves transform only ({moved})", moved == 0)
        pg.keyboard.press("Escape"); pg.wait_for_timeout(300)
        check("Esc closes it, back on the card in the album", pg.locator("#pk-cv").count() == 0 and pg.evaluate("document.activeElement.dataset.no") == "2")
        pg.click('#packs [data-action="pk-look"][data-v="tcg"]'); pg.wait_for_timeout(400)
        pg.click('#packs .pk-c[data-no="2"]'); pg.wait_for_timeout(500)
        check("the trading-card look, kept in this browser", pg.locator("#pk-cv .pk-cv-face .pk-card.tcg").count() == 1 and pg.evaluate("localStorage.getItem('spirit-origin-list:v1:packs-look')") == "tcg")
        if SHOTS: pg.screenshot(path=f"{SHOTS}/packs-card-view-tcg.png")
        pg.click('#pk-cv [data-action="pk-cv-x"]'); pg.wait_for_timeout(300)
        # Rewards
        pg.click('#packs [data-action="pk-view"][data-v="rewards"]'); pg.wait_for_timeout(500)
        rv = pg.evaluate("({sets: document.querySelectorAll('#packs .pk-set').length, miles: document.querySelectorAll('#packs .pk-miles li').length, got: document.querySelectorAll('#packs .pk-rw-got').length, mis: [...document.querySelectorAll('#packs .pk-mis li')].map((l) => l.className)})")
        check(f"Rewards: today's missions, a card for each class, the milestones, the ones taken ({rv})", rv["sets"] >= 10 and rv["miles"] == 2 and rv["got"] >= 5 and len(rv["mis"]) == 3)
        # (0.76.0: Collect all at the top once one is ready, with how many: as many as the Take buttons)
        ca = pg.evaluate("({all: document.querySelectorAll('#packs .pk-rw-top .pk-rw-all').length, n: (document.querySelector('#packs .pk-rw-all-n') || {}).textContent, take: document.querySelectorAll('#packs [data-action=pk-reward]').length})")
        check(f"Collect all, with the number it takes, when one or more is ready ({ca})", ca["all"] == (1 if ca["take"] else 0) and (not ca["take"] or ca["n"] == str(ca["take"])))
        if SHOTS: pg.screenshot(path=f"{SHOTS}/packs-rewards.png", full_page=False)
        pg.locator("#packs .pk-rw-go").first.click(); pg.wait_for_timeout(500)
        f = pg.evaluate("(() => { const s = window.__fgiPacks.state(); return [s.view, document.querySelector('#packs [data-pk-in=cls]') && document.querySelector('#packs [data-pk-in=cls]').value]; })()")
        check(f"a set takes you to those servants in the album ({f})", f[0] == "album" and bool(f[1]))
        # the market and the shops
        pg.click('#packs [data-action="pk-view"][data-v="market"]'); till(pg, "document.querySelectorAll('#packs .pk-mk-stock > li').length > 0"); pg.wait_for_timeout(300)
        mk = pg.evaluate("({stock: document.querySelectorAll('#packs .pk-mk-stock > li').length, bought: document.querySelectorAll('#packs .pk-mk-stock > li.bought').length, sell: document.querySelectorAll('#packs .pk-mk-sell > li').length, when: (document.querySelector('#packs .pk-mk-top b') || {}).textContent})")
        check(f"the Market tab: the stock (one bought), when it changes, what you can sell ({mk})", mk["stock"] == 8 and mk["bought"] == 1 and mk["when"])
        if SHOTS: pg.screenshot(path=f"{SHOTS}/packs-market.png")
        pg.click('#packs [data-action="pk-mview"][data-v="shops"]'); till(pg, "!!document.querySelector('#packs .pk-shops')"); pg.wait_for_timeout(300)
        sh = pg.evaluate("({list: document.querySelectorAll('#packs .pk-shops > .pk-shop > li').length, mine: document.querySelectorAll('#packs .pk-rw-s .pk-shop > li').length, empty: /empty/.test(document.querySelector('#packs .pk-shops').textContent)})")
        check(f"Shops: everything up has sold or gone back, so they're empty; yours has what you bought and swapped from ({sh})", sh["list"] == 0 and sh["empty"])
        # (putting a card up from its page)
        pg.evaluate("window.__fgiPacks.card(2)"); pg.wait_for_timeout(500)
        pg.click('#pk-cv [data-action="pk-sh-form"]'); pg.wait_for_timeout(300)
        pg.fill('#pk-cv [data-pk-in="shp"]', "777"); pg.click('#pk-cv [data-action="pk-sh-put"]'); pg.wait_for_timeout(900)
        pg.click('#pk-cv [data-action="pk-cv-x"]'); pg.wait_for_timeout(300)
        pg.click('#packs [data-action="pk-view"][data-v="market"]'); pg.wait_for_timeout(300)
        pg.click('#packs [data-action="pk-mview"][data-v="shops"]'); till(pg, "!!document.querySelector('#packs .pk-shops')"); pg.wait_for_timeout(300)
        put = pg.evaluate("[...document.querySelectorAll('#packs .pk-shop-l')].some((l) => /Altria/.test(l.textContent) && /777/.test(l.textContent) && /your shop/.test(l.textContent))")
        check("a card put up from its page is in the shops, as yours", put)
        if SHOTS: pg.screenshot(path=f"{SHOTS}/packs-shops.png")
        pg.click('#packs [data-action="pk-view"][data-v="open"]'); pg.wait_for_timeout(300)
        # the dot on the Packs tab: gone while you look; back for something new (here: today's packs, seen as not yet)
        pg.click('[data-action=tab][data-tab=home]'); pg.wait_for_timeout(400)
        d0 = pg.evaluate("window.__fgiPacks.dot()")
        pg.evaluate("localStorage.setItem('spirit-origin-list:v1:packs-seen', '[]')")
        d1 = pg.evaluate("window.__fgiPacks.dot()"); w = pg.evaluate("window.__fgiPacks.waiting()")
        check(f"the dot: not for what you've seen, back for what's new ({d0}, {d1}, {w})", d0 is False and d1 is True and any(k.startswith("day") for k in w))
        pg.click('[data-action=tab][data-tab=packs]'); pg.wait_for_timeout(800)
        check("and gone when you look again", pg.evaluate("window.__fgiPacks.dot()") is False)
        # the owner's panel: rename a tier and save
        pg.click('#packs [data-action="pk-view"][data-v="owner"]'); pg.wait_for_timeout(500)
        pg.fill('#packs [data-pk-in="tn-4"]', "Mythic"); pg.wait_for_timeout(200)
        check("a change lights up Save", pg.evaluate("!document.querySelector('#packs [data-action=pk-o-save]').disabled"))
        if SHOTS: pg.screenshot(path=f"{SHOTS}/packs-owner.png")
        pg.click('#packs [data-action="pk-o-save"]'); pg.wait_for_timeout(1500)
        check("saved for everyone: the top tier is Mythic now", pg.evaluate("window.__fgiPacks.state().cfg.tiers[4].name") == "Mythic")
        pg.click('#packs [data-action="pk-o-view"][data-v="packs"]'); pg.wait_for_timeout(400)
        if SHOTS: pg.screenshot(path=f"{SHOTS}/packs-owner-packs.png")
        ob = pg.evaluate("(() => { const i = window.__fgiPacks.state().cfg.packs.findIndex((p) => p.id === 'ban'); const e = document.querySelector(`#packs [data-pk-in=pfs-${i}]`); return {i, v: e && e.value, from: !!(document.querySelector(`#packs [data-pk-in=pfa-${i}]`) || {}).value}; })()")
        check(f"the owner's banner settings: featured servants and its dates ({ob})", ob["v"] == "2" and ob["from"])
        if SHOTS:
            pg.locator(f'#packs [data-pk-in="pfs-{ob["i"]}"]').scroll_into_view_if_needed(); pg.screenshot(path=f"{SHOTS}/packs-owner-banner.png")
        pg.click('#packs [data-action="pk-o-view"][data-v="rules"]'); pg.wait_for_timeout(400)
        pg.fill('#packs [data-pk-in="mks"]', "10"); pg.fill('#packs [data-pk-in="shf"]', "8"); pg.wait_for_timeout(100)
        pg.click('#packs [data-action="pk-o-save"]'); pg.wait_for_timeout(1500)
        c3 = pg.evaluate("window.__fgiPacks.state().cfg")
        check(f"the owner's market and shop settings: 10 in stock, 8% kept back ({c3['market']}, {c3['shop']})", c3["market"]["stock"] == 10 and c3["shop"]["fee"] == 8)
        pg.click('#packs [data-action="pk-o-view"][data-v="rewards"]'); pg.wait_for_timeout(400)
        pg.click('#packs [data-action="pk-o-madd"]'); pg.wait_for_timeout(200)
        pg.fill('#packs [data-pk-in="skd"]', "5"); pg.wait_for_timeout(100)
        pg.click('#packs [data-action="pk-o-misadd"]'); pg.wait_for_timeout(200)
        pg.select_option('#packs [data-pk-in="mk-3"]', "trade"); pg.wait_for_timeout(200)
        pg.click('#packs [data-action="pk-o-save"]'); pg.wait_for_timeout(1500)
        c2 = pg.evaluate("window.__fgiPacks.state().cfg")
        check(f"the owner's rewards: a milestone added, a streak of 5, a fourth mission: a trade ({c2['miles']}, {c2['streak']}, {[m['kind'] for m in c2['missions']]})",
              len(c2["miles"]) == 3 and c2["miles"][-1][0] == 10000 and c2["streak"]["days"] == 5 and [m["kind"] for m in c2["missions"]] == ["open", "tier", "new", "trade"])
        if SHOTS: pg.screenshot(path=f"{SHOTS}/packs-owner-rewards.png")
        # (0.73.1, the 8 Dec security check: a draft keeps the config it was made from. Changes open in this tab, a save
        # from somewhere else, then this tab reloads the Packs in the background (back to the tab after a minute): its
        # Save must still be refused, not pass with the newer cfgAt the reload brought and put the older settings back)
        pg.click('#packs [data-action="pk-o-view"][data-v="tiers"]'); pg.wait_for_timeout(400)
        pg.fill('#packs [data-pk-in="tn-3"]', "Stale"); pg.wait_for_timeout(200)
        O2 = login(base, ACCTS[0][1]); s, h, _ = O2.get("/api/gacha")
        cur = {k: v for k, v in h["cfg"].items() if k not in ("odds", "classes", "ceKinds", "extra", "list", "rarity", "ceRarity", "svClass")}
        s, r, _ = O2.call("PUT", "/api/gacha/cfg", {"cfg": dict(cur, daily=2), "base": h["cfgAt"]})
        check(f"meanwhile, a save from another device ({s})", s == 200)
        pg.evaluate("window.__fgiPacks.load()"); pg.wait_for_timeout(500)
        st = pg.evaluate("[window.__fgiPacks.state().cfgAt, window.__fgiPacks.state().draftAt, (document.querySelector('#packs .pk-own-save .pk-err') || {}).textContent || '']")
        check(f"a background reload keeps the draft's own base, and the owner is told before saving ({st[0]}, {st[1]}, {st[2][:60]})", st[0] != st[1] and "saved from somewhere else" in st[2])
        pg.click('#packs [data-action="pk-o-save"]'); pg.wait_for_timeout(1500)
        sv = O2.get("/api/gacha")[1]["cfg"]
        msg = pg.evaluate("(document.querySelector('#packs .pk-own-save .pk-err') || {}).textContent || ''")
        check(f"…and its Save is refused: the newer settings stay ({sv['daily']}, {sv['tiers'][3]['name']}, {msg[:40]})", sv["daily"] == 2 and sv["tiers"][3]["name"] != "Stale" and "Undo changes" in msg)
        pg.click('#packs [data-action="pk-o-undo"]'); pg.wait_for_timeout(300)
        pg.fill('#packs [data-pk-in="tn-3"]', "Fresh"); pg.wait_for_timeout(200)
        pg.click('#packs [data-action="pk-o-save"]'); pg.wait_for_timeout(1500)
        sv = O2.get("/api/gacha")[1]["cfg"]
        check(f"after Undo, a change made on the new settings saves, and keeps the other device's ({sv['daily']}, {sv['tiers'][3]['name']})", sv["daily"] == 2 and sv["tiers"][3]["name"] == "Fresh")
        ctx.close()
        # a phone, as Bob: the Friends page and the Packs page
        ctx, pg = browser_ctx(b, w=390, h=844, mobile=True); pics(pg)
        pg.goto(base + "/"); pg.wait_for_timeout(1500)
        sign_in(pg, ACCTS[2][1], PW); pg.wait_for_timeout(2500)
        check("a dot on the Packs tab for someone who hasn't looked at Packs in this browser (and the page's Packs part isn't fetched for it)", pg.evaluate("(() => { const d = document.querySelector('#tab-packs .pk-tdot'); return !!d && !d.hidden && !window.__fgiPacks; })()"))
        pg.evaluate("location.hash = 'packs'; document.querySelector('[data-action=tab][data-tab=packs]').click()"); pg.wait_for_timeout(1500)
        check("gone once they look", pg.evaluate("window.__fgiPacks.dot()") is False)
        check("on a phone: no sideways scrolling", pg.evaluate("document.documentElement.scrollWidth <= innerWidth + 1"))
        if SHOTS: pg.screenshot(path=f"{SHOTS}/packs-phone.png")
        b.close()

def main():
    state = tempfile.mkdtemp(prefix="fgi-packs-")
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
