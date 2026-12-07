"""0.72.0: the Packs' bots, on the hosted site against a local copy of Cloudflare (tests/api/hosted.py), with
GACHA_BOTS=on (the other hosted tests keep them out). Noyr (7 Dec 2026): "i got only one player playnig F/GI packs, how
do I make or how do we make bot accounts, automated bot accounts so we can trade, interact with their shop and etc."
By API: the first visit to the Packs gives a bot its turn (after the answer), and the next visit doesn't (the pace);
players see the bots' names, not how they play; a turn opens packs, breaks spares (one kept to trade), puts a card up;
bots are on the board, in the shops and in the feed with their big pulls; a player buys from a bot, and a bot buys a
player's bargain; offers to bots are answered (a gift taken, a bad one declined); a bot offers a player a fair swap,
and accepting it works; the tag shows only when the owner turns it on; a bot switched off leaves the board and shops
and takes no offers.
Then the page: Owner → Bots (who they are, how they're doing, a turn on demand), bots in the trade picker, the tag.

    python3 tests/api/test_hosted_bots.py [screenshot folder]
"""
import os, shutil, sys, tempfile, time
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
ACCTS = [("Noyr", "owner@example.test"), ("Alice", "alice@example.test")]
ALTRIA, JEANNE = 2, 59
held = lambda cs: {c[0]: c[1] for c in cs}

def login(base, email):
    c = Client(base); s, r, _ = c.post("/api/auth/login", {"email": email, "key": key_of(email, PW)}); c.user = r["user"]; return c

def turn(O, bid=None):
    s, r, _ = O.post("/api/gacha/bots/turn", {"id": bid} if bid else {})
    return s, r

def api_part(base):
    O, A = login(base, ACCTS[0][1]), login(base, ACCTS[1][1])
    # ---------- the first visit gives a bot its turn; the next one doesn't ----------
    s, r, _ = A.get("/api/gacha")
    check(f"players see the bots' names, not how they play ({r['cfg']['bots']['list'][:2]})", s == 200 and len(r["cfg"]["bots"]["list"]) == 6 and set(r["cfg"]["bots"]["list"][0]) == {"id", "name"})
    st = None
    for _ in range(20):
        time.sleep(0.5); st = O.get("/api/gacha/stats")[1]
        if st.get("botTurn") and any(b["opened"] for b in st["bots"]): break
    check(f"the first visit to the Packs gave a bot its turn, after the answer ({st and [(b['id'], b['opened']) for b in st['bots']]})", st and st["botTurn"] > 0 and any(b["opened"] > 0 for b in st["bots"]))
    first = st["botTurn"]; A.get("/api/gacha"); time.sleep(1.5)
    check("…and the next visit doesn't (a turn every 30 minutes)", O.get("/api/gacha/stats")[1]["botTurn"] == first)
    own = O.get("/api/gacha")[1]["cfg"]
    check(f"the owner sees how they play ({own['bots']['list'][1]})", own["bots"]["list"][1]["style"] == "haggler" and own["bots"]["pace"] == 30)

    # ---------- a pack of Altria only, NP levels off, no daily drift: what bots do is predictable ----------
    good = {k: v for k, v in own.items() if k not in ("odds", "classes", "ceKinds", "extra", "list", "rarity", "ceRarity", "svClass")}
    solo = {"id": "solo", "name": "Altria pack", "size": 5, "cost": 1, "last": "", "ce": 0, "classes": [], "only": [ALTRIA], "onlyCe": [], "rates": None, "color": "#3355aa", "cover": {"no": 2, "cls": "Saber"}, "on": True}
    s, r, _ = O.call("PUT", "/api/gacha/cfg", {"cfg": dict(good, np=1, packs=[solo], market=dict(good["market"], swing=0))})
    check(f"the owner's config: one pack of Altria, NP levels off, no drift ({s})", s == 200)
    logs = {}
    for b in ("bot02", "bot03", "bot04", "bot05", "bot06"):
        s, r = turn(O, b); logs[b] = r.get("log", [])
    check(f"a turn: packs opened, spares broken, a card put up ({logs['bot03']})", all(any(l.startswith("opened ") for l in logs[b]) for b in logs) and any(l.startswith("put No. 2 up for ") for l in logs["bot03"]) and any(l.startswith("broke ") for l in logs["bot03"]))
    st = O.get("/api/gacha/stats")[1]; sb = {b["id"]: b for b in st["bots"]}
    check(f"…a spender opens one more ({sb['bot03']['opened']} vs {sb['bot02']['opened']}), and Fragments come in ({sb['bot03']['dust']})", sb["bot03"]["opened"] == sb["bot02"]["opened"] + 1 and sb["bot03"]["dust"] > 300)

    # ---------- the board, the shops, the feed ----------
    s, r, _ = A.post("/api/gacha/claim", {"what": "daily"})
    s, r, _ = A.post("/api/gacha/open", {"pack": "solo", "n": 7})
    s, r, _ = A.post("/api/gacha/break", {"cards": [[ALTRIA, 999]]})
    dust0 = r.get("me", {}).get("dust", 0)
    check(f"Alice opens 7 packs and breaks her spares ({dust0} Fragments)", s == 200 and dust0 >= 2000)
    names = {b["id"]: b["name"] for b in own["bots"]["list"]}
    bd = A.get("/api/gacha/board")[1]["board"]
    check(f"the board: Alice and the bots, no bot mark with the tag off ({[x['name'] for x in bd]})", len(bd) == 7 and {x["name"] for x in bd} >= set(names.values()) - {names["bot01"]} | {"Alice"} and not any(x.get("bot") for x in bd))
    sh = A.get("/api/gacha/shop")[1]["list"]
    bl = [x for x in sh if x[4] in names.values()]
    check(f"the shops: the bots' cards with their names, no mark ({[(x[4], x[2]) for x in bl][:3]})", len(bl) >= 4 and all(len(x) == 7 for x in bl))
    fd = A.get("/api/feed")[1]["items"]
    pulls = [x for x in fd if x["kind"] == "pulled" and x["user"]["name"] in names.values()]
    check(f"the feed: the bots' big pulls, for everyone ({[(x['user']['name'], x['data']) for x in pulls][:2]})", len(pulls) >= 4 and pulls[0]["data"]["sid"] == ALTRIA and "bot" not in pulls[0]["user"])
    al = A.get("/api/gacha/u/bot03")
    check(f"a bot's album, to trade with ({al[0]}, {held(al[1].get('cards', [])).get(ALTRIA)} Altria: one kept, one to trade)", al[0] == 200 and held(al[1]["cards"]).get(ALTRIA) == 2)

    # ---------- a player buys from a bot, and a bot buys a player's bargain ----------
    cheapest = min([x for x in bl if x[2] > 0 and x[2] <= dust0], key=lambda x: x[2])
    s, r, _ = A.post("/api/gacha/shop/%s/buy" % cheapest[0], {})
    check(f"Alice buys from {cheapest[4]}'s shop for {cheapest[2]} ({s})", s == 200 and r["me"]["dust"] == dust0 - cheapest[2])
    s, r, _ = A.post("/api/gacha/craft", {"no": JEANNE})
    check(f"Alice crafts Jeanne d'Arc, so she has a card the bots lack ({s})", s == 200)
    s, r, _ = A.post("/api/gacha/shop", {"sid": ALTRIA, "price": 1})
    mine_id = r.get("id"); dust1 = r.get("me", {}).get("dust")
    check(f"Alice puts an Altria up for 1 ({s})", s == 200 and mine_id)
    sold = None
    for b in ("bot03", "bot02", "bot05", "bot06", "bot04", "bot03"):
        turn(O, b)
        m = [x for x in A.get("/api/gacha/shop")[1]["mine"] if x[0] == mine_id]
        if m and m[0][4] == "sold": sold = m[0]; break
    check(f"a bot snaps up the bargain ({sold and sold[5]})", sold is not None and sold[5] in names.values())
    check("…and Alice gets the Fragment", A.get("/api/gacha")[1]["me"]["dust"] == dust1 + 1)

    # ---------- offers to bots ----------
    have = held(A.get("/api/gacha")[1]["me"]["cards"])
    s, r, _ = A.post("/api/gacha/trades", {"to": "bot06", "give": [[ALTRIA, 1]], "want": []}); gift = r.get("id")
    s2, r2, _ = A.post("/api/gacha/trades", {"to": "bot04", "give": [], "want": [[ALTRIA, 1]]}); cheek = r2.get("id")
    check(f"Alice offers a bot a gift, and another a card for nothing ({s}, {s2})", s == 200 and s2 == 200 and have.get(ALTRIA, 0) >= 1)
    s, r, _ = A.post("/api/gacha/trades", {"to": "bot77", "give": [[ALTRIA, 1]], "want": []})
    check(f"…not to a bot that isn't there ({s})", s == 403)
    turn(O, "bot02")
    tr = {t["id"]: t for t in A.get("/api/gacha/trades")[1]["trades"]}
    check(f"the next turn answers them: the gift taken, the cheek declined ({tr[gift]['state']}, {tr[cheek]['state']})", tr[gift]["state"] == "done" and tr[cheek]["state"] == "declined")
    check(f"…with the bots' names ({tr[gift]['name']}, {tr[cheek]['name']}), no mark", tr[gift]["name"] == names["bot06"] and tr[cheek]["name"] == names["bot04"] and "bot" not in tr[gift])

    # ---------- a bot's own offer ----------
    offer = None
    for _ in range(30):
        turn(O, "bot03")
        offer = next((t for t in A.get("/api/gacha/trades")[1]["trades"] if not t["mine"] and t["state"] == "open" and t["name"] == names["bot03"]), None)
        if offer: break
    check(f"{names['bot03']} offers Alice a swap for a card she has and it lacks ({offer and (offer['give'], offer['want'])})", offer is not None and offer["want"] == [[JEANNE, 1]] and offer["give"])
    if offer:
        s, r, _ = A.post("/api/gacha/trades/%s/accept" % offer["id"], {})
        h = held(A.get("/api/gacha")[1]["me"]["cards"])
        check(f"…accepting it works: Jeanne goes, its cards arrive ({s}, Jeanne {h.get(JEANNE, 0)})", s == 200 and h.get(JEANNE, 0) == 0)

    # ---------- the tag, when the owner turns it on ----------
    own = O.get("/api/gacha")[1]["cfg"]; good = {k: v for k, v in own.items() if k not in ("odds", "classes", "ceKinds", "extra", "list", "rarity", "ceRarity", "svClass")}
    s, r, _ = O.call("PUT", "/api/gacha/cfg", {"cfg": dict(good, bots=dict(good["bots"], tag="on"))})
    bd = A.get("/api/gacha/board")[1]["board"]; sh = A.get("/api/gacha/shop")[1]["list"]; trs = A.get("/api/gacha/trades")[1]["trades"]; fd = A.get("/api/feed")[1]["items"]
    check("tag on: the board, the shops, trades and the feed mark the bots (and only them)",
          all(bool(x.get("bot")) == (x["name"] in names.values()) for x in bd) and any(x.get("bot") for x in bd)
          and all((len(x) == 8) == (x[4] in names.values()) for x in sh) and any(t.get("bot") for t in trs) and any(x["user"].get("bot") for x in fd if x["kind"] == "pulled"))
    st = O.get("/api/gacha/stats")[1]
    check(f"…the owner sees it's showing ({st['botTag']}), and 1 player besides the bots, Alice ({st['players']})", st["botTag"] is True and st["players"] == 1)

    # ---------- a bot switched off ----------
    lst = [dict(b, on=(b["id"] != "bot04")) for b in good["bots"]["list"]]
    s, r, _ = O.call("PUT", "/api/gacha/cfg", {"cfg": dict(good, bots=dict(good["bots"], tag="on", list=lst))})
    bd = A.get("/api/gacha/board")[1]["board"]; sh = A.get("/api/gacha/shop")[1]["list"]
    check(f"a bot switched off leaves the board and the shops ({len(bd)} on the board)", not any(x["name"] == names["bot04"] for x in bd) and not any(x[4] == names["bot04"] for x in sh))
    s1 = A.post("/api/gacha/trades", {"to": "bot04", "give": [[ALTRIA, 1]], "want": []})[0]; s2 = A.get("/api/gacha/u/bot04")[0]
    check(f"…and takes no offers, nor shows its album ({s1}, {s2})", s1 == 403 and s2 == 403)
    return names

def ui_part(base, names):
    with sync_playwright() as p:
        b = p.chromium.launch()
        ctx, pg = browser_ctx(b, dark=bool(SHOTS))
        pg.goto(base + "/#packs"); pg.wait_for_timeout(1500)
        sign_in(pg, ACCTS[0][1], PW); pg.wait_for_timeout(2500)
        pg.evaluate("document.querySelector('[data-action=tab][data-tab=packs]').click()"); pg.wait_for_timeout(1200)
        pg.click('#packs [data-action="pk-view"][data-v="owner"]'); pg.wait_for_timeout(500)
        pg.click('#packs [data-action="pk-o-view"][data-v="bots"]'); pg.wait_for_timeout(1500)
        rows = pg.evaluate("[...document.querySelectorAll('#packs .pk-o-bt tbody tr')].map((r) => [r.querySelector('input').value, r.querySelector('.pk-o-bst').textContent.trim()])")
        check(f"Owner → Bots: each bot, how it plays and how it's doing ({rows[2] if len(rows) > 2 else rows})", len(rows) == 6 and rows[2][0] == names["bot03"] and "packs" in rows[2][1])
        tag = pg.evaluate("document.querySelector('#packs [data-pk-in=btag]').value")
        check(f"…the tag setting ({tag})", tag == "on")
        pg.fill('#packs [data-pk-in="bn-1"]', "Bargain Bin"); pg.evaluate("document.activeElement.blur()"); pg.wait_for_timeout(200)
        check("…a change waits for Save (Let one play now says so)", pg.evaluate("document.querySelector('#packs [data-action=pk-o-bturn]').disabled"))
        pg.click('#packs [data-action="pk-o-save"]'); pg.wait_for_timeout(1500)
        pg.click('#packs [data-action="pk-o-view"][data-v="bots"]'); pg.wait_for_timeout(1200)
        pg.click('#packs [data-action="pk-o-bturn"]'); pg.wait_for_timeout(2500)
        log = pg.evaluate("(document.querySelector('#packs .pk-o-bots .pk-o-prev') || {}).textContent || ''")
        check(f"Let one play now: who played, and what it did ({' '.join(log.split())[:90]})", ("played:" in log or "nothing to do" in log) and any(n in log for n in list(names.values()) + ["Bargain Bin"]))
        if SHOTS:
            pg.locator("#packs .pk-o-bots").screenshot(path=f"{SHOTS}/packs-bots.png")
        ctx.close()
        # a player: bots in the trade picker, the tag in the shops
        ctx, pg = browser_ctx(b)
        pg.route("https://static.atlasacademy.io/**", lambda r: r.fulfill(status=204, body=b""))
        pg.goto(base + "/#packs"); pg.wait_for_timeout(1500)
        sign_in(pg, ACCTS[1][1], PW); pg.wait_for_timeout(2500)
        pg.evaluate("document.querySelector('[data-action=tab][data-tab=packs]').click()"); pg.wait_for_timeout(1200)
        pg.click('#packs [data-action="pk-view"][data-v="trades"]'); pg.wait_for_timeout(1200)
        pg.click('#packs [data-action="pk-t-new"]'); pg.wait_for_timeout(500)
        opts = pg.evaluate("[...document.querySelectorAll('#packs [data-pk-in=t-to] optgroup')].map((g) => [g.label, [...g.querySelectorAll('option')].map((o) => o.textContent)])")
        check(f"the trade picker: bots under Other players ({opts})", any(g[0] == "Other players" and "Bargain Bin" in g[1] and names["bot04"] not in g[1] and len(g[1]) == 5 for g in opts))
        pg.click('#packs [data-action="pk-view"][data-v="market"]'); pg.wait_for_timeout(800)
        pg.click('#packs [data-action="pk-mview"][data-v="shops"]'); pg.wait_for_timeout(1500)
        chips = pg.evaluate("document.querySelectorAll('#packs .pk-shop-l .pk-bot').length")
        check(f"the tag (on): a bot chip by the bots' names in the shops ({chips})", chips >= 1)
        if SHOTS: pg.screenshot(path=f"{SHOTS}/packs-bot-shops.png")
        ctx.close(); b.close()

def main():
    state = tempfile.mkdtemp(prefix="fgi-bots-")
    try:
        codes = {}
        with hosted.server(seeded=False, state=state) as (base, mport):
            for name, email in ACCTS:
                c = Client(base); s, r, _ = c.post("/api/auth/signup", {"name": name, "email": email, "key": key_of(email, PW)})
                check(f"{name}'s account ({s})", s == 200); codes[name] = r["user"]["code"]
        with hosted.server(seeded=False, state=state, bindings={"OWNER": codes["Noyr"], "GACHA_BOTS": "on"}) as (base, mport):
            names = api_part(base)
            ui_part(base, names)
    finally:
        shutil.rmtree(state, ignore_errors=True)
    check(f"no page errors ({errs[:3]})", not errs)
    if fails: print(hosted.server.log[-4000:])
    print(f"\n{len(fails)} failed" if fails else "\nall passed"); sys.exit(1 if fails else 0)

if __name__ == "__main__":
    main()
