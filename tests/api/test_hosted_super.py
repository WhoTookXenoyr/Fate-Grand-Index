"""0.74.0-beta: Super and Ultra cards in the Packs (server/gacha.js SUP), against a local copy of Cloudflare.
Noyr (9 Dec 2026): "a 1 in 100000 or 10000 chance you can pack a Super card, which can increase the value by 10x or
50x"; then "Super 10x plus Ultra 50x".
The server's rules, by API: both start off (no card is ever one); the owner's odds and multipliers (kept in range);
with odds of 1 every card is one, as a card of its own (its id plus 1,000,000; Ultra plus 2,000,000) in the same tier;
Ultra rolls first; score, Fragments and the board count the multiplier; a Super can't be crafted, doesn't raise the
card's NP, keeps its first copy and isn't a featured card; a Super goes through a shop to another player as it is.
Then the page: the stage lifts a face-down Super for its 10 s reveal (0.75.0) and calls its name, the card wears its foil and badge,
the summary says so, the album shows your Supers, and a Super's own view says what it's worth.

    python3 tests/api/test_hosted_super.py [screenshot folder]
"""
import os, shutil, sys, tempfile, time
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import hosted
from test_api import Client, key_of
from test_hosted_ui import browser_ctx, sign_in, errs
from playwright.sync_api import sync_playwright

def till(pg, js, ms=6000):
    for _ in range(ms // 100):
        if pg.evaluate(js): return True
        pg.wait_for_timeout(100)
    return False

fails = []
def check(label, ok):
    print(("PASS " if ok else "FAIL ") + label, flush=True)
    if not ok: fails.append(label)
PW = "correct horse battery"
SHOTS = sys.argv[1] if len(sys.argv) > 1 else None
FIX = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "fixtures")
SUP = 1000000
ACCTS = [("Noyr", "owner@example.test"), ("Alice", "alice@example.test"), ("Bob", "bob@example.test")]
PUB = ("odds", "classes", "ceKinds", "extra", "list", "rarity", "ceRarity", "svClass")
held = lambda cs: {c[0]: c[1] for c in cs}

def setup(base):
    codes = {}
    for name, email in ACCTS:
        c = Client(base); s, r, _ = c.post("/api/auth/signup", {"name": name, "email": email, "key": key_of(email, PW)})
        check(f"{name}'s account ({s})", s == 200); codes[name] = r["user"]["code"]
    return codes

def login(base, email):
    c = Client(base); s, r, _ = c.post("/api/auth/login", {"email": email, "key": key_of(email, PW)}); c.user = r["user"]; return c

def save(O, **over):
    s, h, _ = O.get("/api/gacha")
    cfg = {k: v for k, v in h["cfg"].items() if k not in PUB}
    cfg.update(over)
    return O.call("PUT", "/api/gacha/cfg", {"cfg": cfg, "base": h["cfgAt"]})

def api_part(base):
    O, A, B = login(base, ACCTS[0][1]), login(base, ACCTS[1][1]), login(base, ACCTS[2][1])
    s, r, _ = A.get("/api/gacha")
    cfg = r["cfg"]
    check(f"Super and Ultra start off: 1 in 0, worth 10 and 50 ({cfg.get('sup')})", cfg.get("sup") == [{"name": "Super", "odds": 0, "mult": 10}, {"name": "Ultra", "odds": 0, "mult": 50}])
    s, r, _ = O.post("/api/gacha/open", {"pack": "std", "n": 5})
    check(f"off: no card is ever one ({s})", s == 200 and not any(c.get("sup") or c["no"] >= SUP for c in r["cards"]))

    # the owner's settings, kept in range; a featured card can't be a Super
    s, r, _ = save(O, sup=[{"name": "Shiny <b>", "odds": -5, "mult": 0}, {"name": "", "odds": 99999999999, "mult": 5000}])
    check(f"odds and multipliers kept in range, names as text ({s}, {r.get('cfg', {}).get('sup')})", s == 200 and r["cfg"]["sup"] == [{"name": "Shiny <b>", "odds": 0, "mult": 1}, {"name": "Ultra", "odds": 10000000, "mult": 1000}])
    std = dict(r["cfg"]["packs"][0])
    # a pack of one servant (Altria, 2), NP levels at 5
    solo = {"id": "solo", "name": "Altria pack", "size": 5, "cost": 1, "last": "", "ce": 0, "classes": [], "only": [2], "onlyCe": [], "rates": None, "color": "#3355aa", "cover": {"no": 2, "cls": "Saber"},
            "feat": {"cards": [2, 2 + SUP], "share": 50}, "on": True}
    s, r, _ = save(O, np=5, start=40, sup=[{"name": "Super", "odds": 1, "mult": 10}, {"name": "Ultra", "odds": 0, "mult": 50}], packs=[std, solo])
    check(f"Super at 1 in 1: saved ({s})", s == 200 and r["cfg"]["sup"][0]["odds"] == 1)
    check(f"a Super can't be a featured card ({r['cfg']['packs'][1]['feat']})", r["cfg"]["packs"][1]["feat"]["cards"] == [2])
    tier2 = {l[0]: l[1] for l in r["cfg"]["list"]}.get(2)

    s, r, _ = B.post("/api/gacha/open", {"pack": "solo", "n": 1})
    cards = r.get("cards", [])
    check(f"1 in 1: every card a Super, Altria's id plus 1,000,000, in her tier ({[(c['no'], c['t'], c.get('sup')) for c in cards]})",
          s == 200 and len(cards) == 5 and all(c["no"] == 2 + SUP and c.get("sup") == 1 and c["t"] == tier2 for c in cards))
    check(f"a Super doesn't raise an NP ({[c.get('np') for c in cards]})", not any(c.get("np") for c in cards))
    have = held(r["me"]["cards"])
    check(f"the album has 5 Super Altrias and no plain one ({have})", have == {2 + SUP: 5})
    s, h, _ = B.get("/api/gacha")
    pts = h["cfg"]["points"][tier2]
    s, bd, _ = B.get("/api/gacha/board")
    me = [x for x in bd["board"] if x["me"]][0]
    check(f"score: the tier's points × 10, once; it isn't counted as a different card ({me.get('pts')}, {me.get('sv')}, {me.get('sup')}, {pts})", me["pts"] == pts * 10 and me["sv"] == 0 and me["sup"] == 1)

    # craft and break
    s, r, _ = B.post("/api/gacha/craft", {"no": 2 + SUP})
    check(f"a Super can't be crafted ({s}, {r.get('error')})", s == 409 and r.get("error") == "no_craft")
    get = h["cfg"]["dust"]["get"][tier2]
    s, r, _ = B.post("/api/gacha/break", {"cards": [[2 + SUP, 99]]})
    check(f"its first copy stays; the other 4 break for 10 times as much ({s}, {r.get('dust')}, {get})", s == 200 and r["dust"] == 4 * get * 10 and held(r["me"]["cards"]) == {2 + SUP: 1})

    # Ultra rolls first
    s, r, _ = save(O, sup=[{"name": "Super", "odds": 1, "mult": 10}, {"name": "Ultra", "odds": 1, "mult": 50}])
    s, r, _ = A.post("/api/gacha/open", {"pack": "std", "n": 1})
    check(f"Ultra rolls first: with both at 1 in 1, every card an Ultra ({[(c['no'], c.get('sup')) for c in r.get('cards', [])]})",
          s == 200 and all(c.get("sup") == 2 and c["no"] >= 2 * SUP and c["no"] < 3 * SUP for c in r["cards"]))
    s, r, _ = A.post("/api/gacha/craft", {"no": 2 + 3 * SUP})
    check(f"a card past Ultra isn't a card ({s})", s == 404)

    # a Super through a shop, to someone else, as it is
    s, r, _ = save(O, sup=[{"name": "Super", "odds": 0, "mult": 10}, {"name": "Ultra", "odds": 0, "mult": 50}])
    s, r, _ = B.post("/api/gacha/shop", {"sid": 2 + SUP, "price": 1})
    check(f"Bob puts his Super Altria in his shop ({s})", s == 200)
    lid = r.get("id")
    # (Alice's Fragments to pay with: two packs of Altria, past her NP5)
    s, r, _ = A.post("/api/gacha/open", {"pack": "solo", "n": 2})
    s, r, _ = A.post("/api/gacha/break", {"extras": True})
    check(f"Alice has Fragments to pay with ({s}, {r.get('dust')})", s == 200 and r["dust"] > 0)
    s, r, _ = A.post("/api/gacha/shop/" + str(lid) + "/buy", {})
    check(f"Alice buys it: a Super Altria in her album ({s}, {held(r.get('me', {}).get('cards', [])).get(2 + SUP)})", s == 200 and held(r["me"]["cards"]).get(2 + SUP) == 1)
    s, r, _ = B.get("/api/gacha")
    check("and it's gone from Bob's", held(r["me"]["cards"]).get(2 + SUP) is None)

def ui_part(base):
    with sync_playwright() as p:
        b = p.chromium.launch()
        ctx, pg = browser_ctx(b)
        if SHOTS: pg.route("https://static.atlasacademy.io/**", lambda r: r.fulfill(path=os.path.join(FIX, "ph_face.png" if "/Faces/" in r.request.url else "ph_art.png"), content_type="image/png"))
        O = login(base, ACCTS[0][1])
        save(O, sup=[{"name": "Super", "odds": 1, "mult": 10}, {"name": "Ultra", "odds": 0, "mult": 50}], gift={"id": "more", "packs": 10, "note": ""})
        O.post("/api/gacha/claim", {"what": "gift"})
        pg.goto(base + "/#packs"); pg.wait_for_timeout(1500)
        sign_in(pg, ACCTS[0][1], PW); pg.wait_for_timeout(2500)
        pg.evaluate("document.querySelector('[data-action=tab][data-tab=packs]').click()"); pg.wait_for_timeout(1200)
        pg.click('#packs [data-action="pk-odds"][data-id="solo"]'); pg.wait_for_timeout(400)
        odds = pg.evaluate("(document.querySelector('#packs .pk-sup-odds') || {}).textContent || ''")
        check(f"each pack's chances say Super's ({odds})", "Super 1 in 1 cards, worth ×10" in odds)
        pg.click('#packs [data-action="pk-open"][data-id="solo"][data-n="1"]'); pg.wait_for_timeout(1500)
        st = pg.evaluate("window.__fgiPacks.state().stage")
        check(f"the pack always fakes out with a Super inside ({st and st.get('fake')})", st and st.get("fake") == 3)
        pg.click("#pk-stage [data-action='pk-tear']", force=True)  # the sealed pack floats, so it is never 'stable'
        till(pg, "(() => { const s = window.__fgiPacks.state().stage; return !!s && s.phase === 'cards'; })()", 8000); pg.wait_for_timeout(900)
        t0 = time.time(); pg.click('#pk-stage .pk-flip[data-k="0"]'); pg.wait_for_timeout(300)
        hold = pg.evaluate("[window.__fgiPacks.state().stage.hold, window.__fgiPacks.state().stage.flipped.length, document.querySelectorAll('.fx-root .fx-hero').length]")
        check(f"a Super lifts out face down for its reveal ({hold})", hold == [0, 0, 1])
        pg.wait_for_timeout(7200)
        call = pg.evaluate("[(document.querySelector('.fx-title b') || {}).textContent, (document.querySelector('.fx-title small') || {}).textContent]")
        check(f"then it turns, and its name is called with its worth ({call})", call == ["SUPER", "×10"])
        till(pg, "window.__fgiPacks.state().stage.flipped.includes(0)", 6000); took = time.time() - t0
        check(f"a Super's reveal takes 10 s ({took:.1f})", 9.6 < took < 11.5)
        card = pg.evaluate("(() => { const c = document.querySelector('#pk-stage .pk-flip[data-k=\"0\"] .pk-card'); return c && [c.classList.contains('sup'), (c.querySelector('.pk-supb') || {}).textContent, !!c.querySelector('.pk-foil')]; })()")
        check(f"the card wears its foil and badge ({card})", card == [True, "Super ×10", True])
        if SHOTS: pg.wait_for_timeout(700); pg.screenshot(path=f"{SHOTS}/super-reveal.png")
        pg.evaluate("window.__fgiPacks.fxSpeed(10)")
        pg.click("#pk-stage [data-action='pk-flip-all']"); till(pg, "!!document.querySelector('#pk-stage [data-action=\"pk-done\"]')", 30000)
        summ = pg.evaluate("(document.querySelector('#pk-stage .pk-sum p') || {}).textContent || ''")
        check(f"the summary says so ({summ})", summ.startswith("5 × Super!"))
        if SHOTS: pg.screenshot(path=f"{SHOTS}/super-summary.png")
        pg.click("#pk-stage [data-action='pk-done']"); pg.wait_for_timeout(500)
        pg.evaluate("window.__fgiPacks.card(2)"); pg.wait_for_timeout(600)
        rare = pg.evaluate("(() => { const d = [...document.querySelectorAll('#pk-cv dt')].find((x) => x.textContent === 'Your rare ones'); return d ? d.nextElementSibling.textContent : ''; })()")
        check(f"the plain card's view links your Supers of it ({rare})", rare == "Super ×5")
        pg.evaluate("window.__fgiPacks.card(%d)" % (2 + SUP)); pg.wait_for_timeout(600)
        v = pg.evaluate("[document.querySelector('#pk-cv h2').textContent, (document.querySelector('#pk-cv .pk-cv-sup') || {}).textContent, [...document.querySelectorAll('#pk-cv [data-action=pk-craft]')].length]")
        check(f"a Super's own view: its name, ×10, and no Craft ({v})", "Super " in v[0] and v[1] == "Super ×10" and v[2] == 0)
        if SHOTS: pg.screenshot(path=f"{SHOTS}/super-view.png")
        pg.click("#pk-cv [data-action='pk-cv-x']"); pg.wait_for_timeout(300)
        pg.click('#packs [data-action="pk-view"][data-v="album"]'); pg.wait_for_timeout(600)
        mark = pg.evaluate("[...document.querySelectorAll('#packs .pk-c .pk-supm')].length")
        check(f"the album marks a card you have a Super of ({mark})", mark == 1)
        pg.select_option('#packs select[data-pk-in="have"]', "sup"); pg.wait_for_timeout(500)
        sup = pg.evaluate("[...document.querySelectorAll('#packs .pk-grid .pk-c')].map((c) => [c.dataset.no, c.classList.contains('sup')])")
        check(f"and shows your Supers on their own ({sup})", sup == [[str(2 + SUP), True]])
        if SHOTS: pg.screenshot(path=f"{SHOTS}/super-album.png")
        # the owner's panel has them
        pg.click('#packs [data-action="pk-view"][data-v="owner"]'); pg.wait_for_timeout(600)
        pg.click('#packs [data-action="pk-o-view"][data-v="packs"]'); pg.wait_for_timeout(600)
        own = pg.evaluate("[...document.querySelectorAll('#packs .pk-o-sup input[data-pk-in]')].map((i) => i.dataset.pkIn + '=' + i.value)")
        check(f"the owner's panel: names, odds and multipliers for both ({own})", own == ["su0n=Super", "su0o=1", "su0m=10", "su1n=Ultra", "su1o=0", "su1m=50"])
        # (Noyr, 9 Dec: "a way to edit the rates in packs using percentages") a tier's chance typed in %
        pg.click('#packs [data-action="pk-o-view"][data-v="tiers"]'); pg.wait_for_timeout(600)
        before = [t["rate"] for t in O.get("/api/gacha")[1]["cfg"]["tiers"]]
        pg.fill('#packs input[data-pk-in="tpc-4"]', "10"); pg.press('#packs input[data-pk-in="tpc-4"]', "Tab"); pg.wait_for_timeout(500)
        shown = pg.evaluate("[0, 1, 2, 3, 4].map((i) => Number(document.querySelector(`#packs input[data-pk-in=tpc-${i}]`).value))")
        check(f"the tiers' chances are boxes in %: Legendary typed as 10, the rest keep their proportions and it adds to 100 ({before} → {shown})",
              shown[4] == 10 and abs(sum(shown) - 100) < 0.01 and abs(shown[0] / shown[1] - before[0] / before[1]) < 0.001)
        pg.click('#packs [data-action="pk-o-save"]'); pg.wait_for_timeout(1500)
        r = O.get("/api/gacha")[1]["cfg"]
        check(f"saved: Legendary is 10% of every servant card ({r['tiers'][4]['rate']}, {r['odds'][0]['kinds'][0]['card']})", r["tiers"][4]["rate"] == 10 and r["odds"][0]["kinds"][0]["card"]["t5"] == 10)
        # a pack type's own rates, and the god pack's, in % too
        pg.click('#packs [data-action="pk-o-view"][data-v="packs"]'); pg.wait_for_timeout(600)
        pg.evaluate("document.querySelectorAll('#packs details').forEach((x) => x.open = true)")
        pg.check('#packs input[data-pk-in="pr-0"]'); pg.wait_for_timeout(600)
        pg.evaluate("document.querySelectorAll('#packs details').forEach((x) => x.open = true)")
        pg.fill('#packs input[data-pk-in="ppc-0-t5"]', "20"); pg.press('#packs input[data-pk-in="ppc-0-t5"]', "Tab"); pg.wait_for_timeout(400)
        pp = pg.evaluate("['t1', 't2', 't3', 't4', 't5'].map((t) => Number(document.querySelector(`#packs input[data-pk-in=ppc-0-${t}]`).value))")
        check(f"a pack type's own rates in %: Legendary 20, the rest in proportion, 100 in all ({pp})", pp[4] == 20 and abs(sum(pp) - 100) < 0.01)
        pg.fill('#packs input[data-pk-in="gpc-t4"]', "30"); pg.press('#packs input[data-pk-in="gpc-t4"]', "Tab"); pg.wait_for_timeout(400)
        gp = pg.evaluate("['t4', 't5'].map((t) => [Number(document.querySelector(`#packs input[data-pk-in=gdr-${t}]`).value), Number(document.querySelector(`#packs input[data-pk-in=gpc-${t}]`).value)])")
        check(f"the god pack's in %: with no rates yet, the one typed is all of it ({gp})", gp == [[100, 100], [0, 0]])
        pg.click('#packs [data-action="pk-o-save"]'); pg.wait_for_timeout(1500)
        r = O.get("/api/gacha")[1]["cfg"]
        check(f"saved ({r['packs'][0]['rates']}, {r['god']['rates']})", r["packs"][0]["rates"]["t5"] == 20 and r["god"]["rates"] == {"t4": 100})
        b.close()

def main():
    state = tempfile.mkdtemp(prefix="fgi-super-")
    try:
        with hosted.server(seeded=False, state=state) as (base, mport): codes = setup(base)
        with hosted.server(seeded=False, state=state, bindings={"OWNER": codes["Noyr"]}) as (base, mport):
            api_part(base)
            ui_part(base)
    finally:
        shutil.rmtree(state, ignore_errors=True)
    check(f"no page errors ({errs[:3]})", not errs)
    if fails: print(hosted.server.log[-3000:])
    print(f"\n{len(fails)} failed" if fails else "\nall passed"); sys.exit(1 if fails else 0)

if __name__ == "__main__":
    main()
