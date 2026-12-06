"""0.71.0: the owner copies and pastes a whole tier list (Owner → Which card where), on the hosted site against a local
copy of Cloudflare (tests/api/hosted.py). Noyr (6 Dec 2026) wanted help rating every servant, with "Paste box + copy
button" to put a list in at once.
Copy: every card of the kind shown, a line each (number, name, class, ★, tier; CE in front for Craft Essences), and a
box to copy by hand when the browser won't allow it. Paste: a card's number first and a tier's name last (Uncommon
isn't read as Common, "Left out" works, # lines are skipped); lines it can't read are listed; it says what would
change and what's already there; Put them in changes the draft only, and Save for everyone saves it.

    python3 tests/api/test_hosted_tierlist.py [screenshot folder]
"""
import os, shutil, sys, tempfile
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
OWNER = ("Noyr", "owner@example.test")
CE = 100000

def setup(base):
    c = Client(base); s, r, _ = c.post("/api/auth/signup", {"name": OWNER[0], "email": OWNER[1], "key": key_of(OWNER[1], PW)})
    check(f"the owner's account ({s})", s == 200); return r["user"]["code"]

def login(base):
    c = Client(base); s, r, _ = c.post("/api/auth/login", {"email": OWNER[1], "key": key_of(OWNER[1], PW)}); c.user = r["user"]; return c

def ui_part(base):
    with sync_playwright() as p:
        b = p.chromium.launch()
        ctx, pg = browser_ctx(b, dark=bool(SHOTS))
        ctx.grant_permissions(["clipboard-read", "clipboard-write"], origin=base)
        pg.goto(base + "/#packs"); pg.wait_for_timeout(1500)
        sign_in(pg, OWNER[1], PW); pg.wait_for_timeout(2500)
        pg.evaluate("document.querySelector('[data-action=tab][data-tab=packs]').click()"); pg.wait_for_timeout(1200)
        pg.click('#packs [data-action="pk-view"][data-v="owner"]'); pg.wait_for_timeout(500)
        pg.click('#packs [data-action="pk-o-view"][data-v="cards"]'); pg.wait_for_timeout(600)
        pg.click('#packs details.pk-o-list > summary'); pg.wait_for_timeout(200)
        nsv = pg.evaluate("Object.keys(window.__fgiPacks.state().cfg.rarity).filter((no) => !window.__fgiPacks.state().cfg.extra.some((e) => e[0] === +no)).length")

        # ---------- copy ----------
        pg.click('#packs [data-action="pk-o-copy"]'); pg.wait_for_timeout(500)
        text = pg.evaluate("navigator.clipboard.readText()")
        lines = [l for l in text.split("\n") if l and not l.startswith("#")]
        check(f"Copy: every servant shown, a line each ({len(lines)} of {nsv})", len(lines) == nsv and 400 <= nsv <= 440)
        check(f"…number, name, class, ★, tier, with tabs between ({lines[1]!r})", lines[1] == "2\tAltria Pendragon\tSaber\t5★\tLegendary")
        check("…with a heading that says what's in it", text.startswith("# Fate/Grand Index Packs: which card where (") and "# Servants: number, name, class, rarity, tier" in text)
        check("the box stays open across redraws", pg.evaluate("document.querySelector('#packs details.pk-o-list').open"))
        # (a browser that won't allow copying: the list in a box to copy by hand)
        pg.evaluate("void (navigator.clipboard.writeText = () => Promise.reject(new Error('no')))")
        pg.click('#packs [data-action="pk-o-kind"][data-v="ce"]'); pg.wait_for_timeout(400)
        pg.click('#packs [data-action="pk-o-copy"]'); pg.wait_for_timeout(500)
        by_hand = pg.evaluate("(() => { const t = document.querySelector('#packs [data-pk-copy]'); return t ? {v: t.value, sel: t.selectionEnd - t.selectionStart, focus: document.activeElement === t} : null })()")
        check(f"copying not allowed: the Craft Essences in a box, selected to copy by hand ({by_hand and by_hand['v'][:60]!r})",
              by_hand is not None and "\nCE 48\t" in by_hand["v"] and by_hand["sel"] == len(by_hand["v"]) and by_hand["focus"])
        pg.click('#packs [data-action="pk-o-kind"][data-v="sv"]'); pg.wait_for_timeout(400)
        check("…and it's gone when you switch back to servants", pg.locator("#packs [data-pk-copy]").count() == 0)

        # ---------- paste ----------
        cur7 = pg.evaluate("window.__fgiPacks.state().cfg.tiers.find((t) => t.id === 't3').name")
        paste = "\n".join([
            "# my list",
            "2\tAltria Pendragon\tSaber\t5★\tCommon",
            "No. 1 Mash Kyrielight: Uncommon",
            "5 Nero Claudius - uncommon.",
            "16 Arash, Left out",
            "CE 48 Kaleidoscope Legendary",
            "7 Cu Chulainn " + cur7,
            "garbage line",
            "99999 Nobody Rare",
            "3 Altria Pendragon (Alter) Uncommonish",
            "",
        ])
        pg.fill('#packs [data-pk-in="opaste"]', paste); pg.wait_for_timeout(100)
        check("Check the list waits for something pasted, then it's on", pg.evaluate("!document.querySelector('#packs [data-action=pk-o-check]').disabled"))
        pg.click('#packs [data-action="pk-o-check"]'); pg.wait_for_timeout(400)
        prev = " ".join(pg.evaluate("document.querySelector('#packs .pk-o-prev').textContent").split())
        check(f"it says what would change, and what's already there ({prev[:120]})", "4 servants and 1 Craft Essence change tier; 1 is already there" in prev)
        bad = pg.evaluate("[...document.querySelectorAll('#packs .pk-o-bad li')].map((l) => l.textContent)")
        check(f"…and which lines it couldn't read: no number, an unknown number, no tier at the end ({bad})",
              len(bad) == 3 and bad[0].startswith("Line 8:") and bad[1].startswith("Line 9:") and bad[2].startswith("Line 10:"))
        check("nothing has changed yet", not pg.evaluate("!document.querySelector('#packs [data-action=pk-o-save]').disabled"))
        if SHOTS: pg.locator("#packs details.pk-o-list").screenshot(path=f"{SHOTS}/packs-tier-list.png")
        pg.click('#packs [data-action="pk-o-apply"]'); pg.wait_for_timeout(400)
        d = pg.evaluate("window.__fgiPacks.state().draft")
        check(f"Put them in: the draft has them ({ {k: d['assign'].get(k) for k in ('2', '1', '5', '16')} }, CE 48 {d['ce']['assign'].get('48')})",
              d["assign"].get("2") == "t1" and d["assign"].get("1") == "t2" and d["assign"].get("5") == "t2" and d["assign"].get("16") == "x" and d["ce"]["assign"].get("48") == "t5")
        check("…a card put back in its ★'s tier needs no setting of its own", "7" not in d["assign"])
        check("…the box is emptied, and Save for everyone lights up", pg.evaluate("document.querySelector('#packs [data-pk-in=opaste]').value") == "" and pg.evaluate("!document.querySelector('#packs [data-action=pk-o-save]').disabled"))
        pg.click('#packs [data-action="pk-o-save"]'); pg.wait_for_timeout(1500)
        O = login(base); lst = dict((x[0], x[1]) for x in O.get("/api/gacha")[1]["cfg"]["list"])
        check(f"saved for everyone ({lst.get(2)}, {lst.get(1)}, {lst.get(5)}, Arash {lst.get(16, 'left out')}, CE 48 {lst.get(CE + 48)})",
              lst.get(2) == "t1" and lst.get(1) == "t2" and lst.get(5) == "t2" and 16 not in lst and lst.get(CE + 48) == "t5")
        pg.click('#packs [data-action="pk-o-copy"]'); pg.wait_for_timeout(500)
        t2 = pg.evaluate("(document.querySelector('#packs [data-pk-copy]') || {}).value || ''")
        check("a fresh copy has the new tiers (Altria: Common; Arash: Left out)", "\n2\tAltria Pendragon\tSaber\t5★\tCommon\n" in t2 and "\n16\tArash\tArcher\t1★\tLeft out\n" in t2)
        ctx.close(); b.close()

def main():
    state = tempfile.mkdtemp(prefix="fgi-tierlist-")
    try:
        with hosted.server(seeded=False, state=state) as (base, mport): code = setup(base)
        with hosted.server(seeded=False, state=state, bindings={"OWNER": code}) as (base, mport):
            ui_part(base)
    finally:
        shutil.rmtree(state, ignore_errors=True)
    check(f"no page errors ({errs[:3]})", not errs)
    if fails: print(hosted.server.log[-3000:])
    print(f"\n{len(fails)} failed" if fails else "\nall passed"); sys.exit(1 if fails else 0)

if __name__ == "__main__":
    main()
