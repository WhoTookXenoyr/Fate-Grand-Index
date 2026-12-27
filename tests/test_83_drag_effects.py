import os
# 0.87.0-beta: a skill's and a Noble Phantasm's effects are dragged to their place in the Workshop; the cards a line talks
# about have their icons; and the icon picker offers every icon the game has.
import sys
from playwright.sync_api import sync_playwright
sp = sys.argv[1]; URL = os.environ.get("FGI_URL") or "file://" + sp
SEEDED = f"{URL}/_seeded.html"
errs, fails = [], []
def check(label, ok):
    print(("PASS " if ok else "FAIL ") + label)
    if not ok: fails.append(label)
INIT = "localStorage.setItem('spirit-origin-list:v1:intro','1');localStorage.setItem('spirit-origin-list:v1:news','9.9.9');localStorage.setItem('spirit-origin-list:v1:summon',JSON.stringify({anim:false}));"
def K(pg): return pg.evaluate("JSON.parse(localStorage.getItem('spirit-origin-list:v1:workshop') || 'null')")["k"]
def tap(pg, sel, ms=400): pg.click(sel); pg.wait_for_timeout(ms)
def add_fx(pg, e, w="sk"): tap(pg, f'[data-ws="fx-add"][data-w="{w}"]', 200); tap(pg, f".ws-pal [data-ws='fx-pick'][data-e='{e}']")
def order(pg, w="sk"): k = K(pg); return [f["e"] for f in (k["sk"][0] if w == "sk" else k["np"])["fx"]]
def mid(pg, sel, i): b = pg.locator(sel).nth(i).bounding_box(); return b["x"] + b["width"] / 2, b["y"] + b["height"] / 2
def focus(pg): return pg.evaluate("document.activeElement.getAttribute('data-fk')")
def drag(pg, i, j, sel=".ws-fx-grip", up=True):
    # as far as takes it to where that one is: down, their lower edges meet
    x, y = mid(pg, sel, i); f, t = (pg.locator(".ws-fx").nth(n).bounding_box() for n in (i, j))
    y2 = y + (t["y"] + t["height"] - f["y"] - f["height"] if j > i else t["y"] - f["y"])
    pg.mouse.move(x, y); pg.mouse.down(); pg.mouse.move(x, y + (12 if j > i else -12)); pg.mouse.move(x + 5, y2, steps=6); pg.wait_for_timeout(250)
    if up: pg.mouse.up(); pg.wait_for_timeout(500)
def new_page(b, **kw):
    pg = b.new_context(**kw).new_page(); pg.add_init_script(INIT); pg.on("pageerror", lambda e: errs.append(str(e)))
    pg.route("https://fonts.**", lambda r: r.abort()); pg.route("https://api.atlasacademy.io/**", lambda r: r.fulfill(status=404, body="{}"))
    pg.route("https://static.atlasacademy.io/**", lambda r: r.fulfill(path=f"{sp}/{'ph_art.png' if 'CharaGraph' in r.request.url else 'ph_face.png'}", content_type="image/png"))
    pg.goto(SEEDED + "#servants"); pg.wait_for_timeout(1500)
    tap(pg, '#view-servants .toolbar [data-action="ws-new"]'); tap(pg, '[data-ws="blank"]'); tap(pg, '[data-ws="blank-go"][data-r="5"]'); return pg
with sync_playwright() as p:
    b = p.chromium.launch(); pg = new_page(b, viewport={"width": 1440, "height": 1300})
    tap(pg, ".ws-rail [data-i='5']"); add_fx(pg, "atk")
    check("one effect has nothing to drag", not pg.locator(".ws-fx-grip").first.is_visible())
    for e in ("np", "stars", "crit"): add_fx(pg, e)
    check("four effects, each with its dots", order(pg) == ["atk", "np", "stars", "crit"] and pg.locator(".ws-fx-grip").count() == 4)
    pg.locator(".ws-fxs").scroll_into_view_if_needed()
    drag(pg, 0, 2, up=False)
    st = pg.evaluate("Array.from(document.querySelectorAll('.ws-fx')).map((r) => [r.classList.contains('drag'), r.style.transform])")
    check(f"it follows the mouse and the others make room ({st})", st[0][0] and st[0][1] and "-" in st[1][1] and "-" in st[2][1] and not st[3][1])
    pg.screenshot(path=f"{sp}/v087-drag.png"); pg.mouse.up(); pg.wait_for_timeout(500)
    check(f"dropped in third place ({order(pg)})", order(pg) == ["np", "stars", "atk", "crit"] and focus(pg) == "fx-grip=2")
    check("the preview follows", pg.locator(".ws-skpv").inner_text().index("Star") < pg.locator(".ws-skpv").inner_text().index("ATK"))
    drag(pg, 3, 0); check(f"and up to the first place ({order(pg)})", order(pg) == ["crit", "np", "stars", "atk"])
    drag(pg, 0, 1, ".ws-fx-ic"); check(f"by its icon too ({order(pg)})", order(pg) == ["np", "crit", "stars", "atk"])
    drag(pg, 0, 3, up=False); pg.keyboard.press("Escape"); pg.wait_for_timeout(100); pg.mouse.up(); pg.wait_for_timeout(300)
    check("Escape puts it back, and the Workshop stays open", order(pg) == ["np", "crit", "stars", "atk"] and pg.locator(".ws-fx").count() == 4 and not pg.locator(".ws-fxs.dragging").count())
    pg.locator(".ws-fx-grip").nth(0).focus(); pg.keyboard.press("ArrowDown"); pg.keyboard.press("ArrowDown"); pg.wait_for_timeout(400)
    check(f"the arrow keys move it, and the dots keep the focus ({order(pg)}, {focus(pg)})", order(pg) == ["crit", "stars", "np", "atk"] and focus(pg) == "fx-grip=2")
    for _ in range(3): pg.keyboard.press("ArrowDown")
    pg.wait_for_timeout(400); check("and stop at the end", order(pg) == ["crit", "stars", "atk", "np"])
    tap(pg, '.ws-fx [data-ws="fx-up"][data-i="1"]'); check("the up arrow still works", order(pg) == ["stars", "crit", "atk", "np"])
    # a Noble Phantasm's effects
    tap(pg, ".ws-rail [data-i='4']")
    n0 = len(order(pg, "np"))
    for e in ("defup", "crit"): add_fx(pg, e, "np")
    o = order(pg, "np"); drag(pg, n0 + 1, n0); check(f"a Noble Phantasm's effects too ({order(pg, 'np')})", order(pg, "np") == o[:n0] + [o[n0 + 1], o[n0]])
    # a long list in a small window scrolls while dragging, and stays where it was
    pg.set_viewport_size({"width": 1200, "height": 620}); tap(pg, ".ws-rail [data-i='5']")
    x, y = (pg.locator(".ws-fx-grip").nth(0).scroll_into_view_if_needed(), mid(pg, ".ws-fx-grip", 0))[1]; s0 = pg.evaluate("document.querySelector('.ws-main').scrollTop"); m = pg.locator(".ws-main").bounding_box()
    pg.mouse.move(x, y); pg.mouse.down(); pg.mouse.move(x, y + 20); pg.mouse.move(x, m["y"] + m["height"] - 8, steps=4); pg.wait_for_timeout(1500); pg.mouse.up(); pg.wait_for_timeout(500)
    s1 = pg.evaluate("document.querySelector('.ws-main').scrollTop"); check(f"the list scrolls along, and stays there ({s0:.0f} to {s1:.0f}, {order(pg)})", s1 > s0 + 60 and order(pg)[-1] == "stars")
    # ---------- the cards a line talks about ----------
    said = lambda t, ls=(): pg.evaluate("([t, ls]) => { const d = document.createElement('div'); d.innerHTML = window.__fgiSkillIcon.lines({id: 't'}, t, {effect: t, scales: ls.map((l) => ({label: l, v1: 1, v10: 2}))}); return Array.from(d.querySelectorAll('.ln')).map((l) => Array.from(l.querySelectorAll('.in-ic')).map((x) => x.getAttribute('src') || x.style.backgroundPosition)); }", [t, list(ls)])
    BC = "Applies a state to an ally where performing a Brave Chain increases Arts, Buster and Quick performance for 1 time, 3 turns."
    a = said(BC); check(f"a Brave Chain line has its trigger and all three cards ({a})", len(a[0]) == 4)
    a = said("Increases own NP gauge.\nIncreases party's Arts, Buster and Quick performance for 3 turns.\n" + BC, ["NP+", "Arts+", "Buster+", "Quick+"])
    check(f"also when another line's values are the same cards ({a})", [len(x) for x in a] == [0, 0, 4])
    a = said("Increase critical damage of Buster cards\nWhen using Arts, Buster or Quick cards, gain stars\nDecreases enemy's Buster & Arts resistance"); check(f"cards that are only mentioned have theirs ({a})", [len(x) for x in a] == [2, 4, 2])
    a = said("- Increases party's critical damage of Buster cards for 3 turns", ["Crit Damage+"]); check(f"next to a value that doesn't say which card ({a})", [len(x) for x in a] == [1])
    a = said("Increases one ally's Buster performance for 3 turns.\nIncreases their critical damage of Buster Cards for 3 turns.\nIncreases their critical star absorption of Buster Cards for 3 turns.", ["Buster +", "Buster Crit Damage +", "Buster Star Absorption +"]); check(f"as on the wiki ({a})", [len(x) for x in a] == [0, 1, 1])
    a = pg.evaluate("(l) => { const i = {effect: l, scales: [{label: 'Crit Damage+', v1: 30, v10: 50}]}, d = document.createElement('div'); d.innerHTML = window.__fgiSkillIcon.lines({id: 't', lineIcons: {[l.toLowerCase()]: 'Busterdamageup', [l.slice(2).toLowerCase()]: 'Busterdamageup'}}, l, i); return [d.querySelectorAll('.in-ic').length, window.__fgiSkillIcon.rows({id: 't', lineIcons: {[l.toLowerCase()]: 'Busterdamageup', [l.slice(2).toLowerCase()]: 'Busterdamageup'}}, i)[0].k]; }", "- Increases party's critical damage of Buster cards for 3 turns")
    check(f"also when you picked a Buster icon for its value ({a})", a == [1, "Busterdamageup"])
    a = said("Increase the effectiveness of Buster cards", ["Buster+"]); check(f"but not next to one that does ({a})", [len(x) for x in a] == [0])
    # (Noyr's Hyperfist)
    HF = "Increases own Quick performance for 3 turns.\nIncreases own critical damage when attacking with Quick Cards for 3 turns.\nGrants self Buff-On-Attack buff for 3 turns.\n(When performing a Brave Chain:\nGains critical stars.)"; HV = ["Quick+", "Quick Crit Damage+", "Brave Chain C. Stars+"]
    a = said(HF, HV); check(f"critical damage when attacking shows the card only ({a})", [len(x) for x in a] == [0, 1, 1, 0, 0])
    r = pg.evaluate("([t, ls]) => window.__fgiSkillIcon.rows({id: 't'}, {effect: t, scales: ls.map((l) => ({label: l, v1: 1, v10: 2}))}).map((x) => x.k)", [HF, HV]); check(f"Brave Chain C. Stars+ has the stars' icon ({r})", r[2] == "GainStars" and all(r))
    a = said("Increase your Critical Strength (3 turns) when attacking with your own Quick Cards (3 times, 5 turns)"); check(f"a buff that an attack starts keeps the attack's ({a})", [len(x) for x in a] == [3])
    a = said("Increases own NP strength by 20% [Stackable: Max 3]\nIncreases own ATK by 20% [Max: 5 stacks]\n(The effect is removed if a party member is defeated; or Command Shuffle or Order Change is used.)\n[Growth]: Increases own Max HP", ["NP Charge+"])
    check(f"a stack limit in brackets doesn't hide the icon, and what ends an effect has none ({a})", [len(x) for x in a] == [1, 1, 0, 1])
    # (Claude Magami and Nanasu Valadne, 0.87.4)
    a = said("Grants field City, Burning, Darkness or Forest Battlefield for 5 turns.\nApply Burn on all enemies\nGrants self [Soul Power] status at end of the every turn. [Stackable: Max 10]"); check(f"a Burning battlefield burns nobody, and [Soul Power] isn't ATK ({a})", [len(x) for x in a] == [4, 1, 1] and "353" in a[0][1] and "520" in a[2][0])
    a = said("Increases own Buster performance by 5% for each [Soul Power].\n(Further increases own Buster performance if field has City or Burning Battlefield status for 3 turns.)", ["Buster+"]); check(f"a value belongs to the line without an amount ({a})", [len(x) for x in a] == [1, 2])
    a = said("(Increases own critical damage by 50% when attacking with Buster and Quick Cards for 3 turns.)\nIncreases own critical performance of Arts Cards for 3 turns.", ["Arts Crit Damage+"]); check(f"critical damage with an amount, and critical performance ({a})", [len(x) for x in a] == [3, 1])
    rd = lambda t: pg.evaluate("t => window.__fgiSkillRead(t).map(r => r.k + ':' + r.label)", t)
    a = [rd("Grants field City, Burning, Darkness or Forest Battlefield for 5 turns."), rd("Adds [Burning Battlefield] status to field for 3 turns"), rd("Changes the field to [Void Space] field")]; check(f"read as a battlefield ({a})", a == [["util:a battlefield"]] * 3)
    a = rd("Grants self 2 [Soul Power] when Guts is triggered.") + rd("Inflicts Burn with 500 damage on all enemies") + rd("Increases own ATK on a [Burning] field") + rd("Apply Incoming Damage Cut when on a [Near Water] or [Void Space] field"); check(f"[Soul Power] is a status, Burn is still Burn ({a})", a == ["util:a status of its own", "util:a status on the enemy", "atk:ATK up", "util:Damage Cut"])
    # ---------- every icon in the game ----------
    tap(pg, ".ws-skic", 700); n = pg.locator("#ic-pick .ic-grid .gi").count(); jp = pg.locator('#ic-pick .ic-grid .gi[src*="/JP/"]').count()
    check(f"the picker offers all of the game's icons ({n}, {jp} from JP)", n >= 451 and 0 < jp < n / 2)
    pg.fill(".ic-q", "water mass"); pg.wait_for_timeout(150); check("an enemy's skill is found by its name", pg.locator('#ic-pick [data-ic="K:00516"]').is_visible())
    tap(pg, '#ic-pick [data-ic="K:00516"]'); check("and picked", K(pg)["sk"][0]["ic"] == "K:00516")
    pg.context.close()
    # ---------- on a phone, with a finger ----------
    pg = new_page(b, viewport={"width": 390, "height": 844}, has_touch=True, is_mobile=True)
    tap(pg, ".ws-rail [data-i='5']")
    for e in ("atk", "np", "stars"): add_fx(pg, e)
    pg.locator(".ws-fx").first.scroll_into_view_if_needed(); x, y = mid(pg, ".ws-fx-grip", 0); y2 = y + pg.locator(".ws-fx").nth(1).bounding_box()["height"]
    c = pg.context.new_cdp_session(pg); t = lambda k, *pt: c.send("Input.dispatchTouchEvent", {"type": k, "touchPoints": [{"x": q[0], "y": q[1]} for q in pt]})
    t("touchStart", (x, y))
    for i in range(1, 9): t("touchMove", (x, y + (y2 - y) * i / 8)); pg.wait_for_timeout(30)
    pg.screenshot(path=f"{sp}/v087-drag-phone.png"); t("touchEnd"); pg.wait_for_timeout(500)
    check(f"a finger drags them on a phone ({order(pg)})", order(pg) == ["np", "atk", "stars"])
    check("nothing sticks out on a phone", pg.evaluate("document.documentElement.scrollWidth <= innerWidth && document.querySelector('.ws-main').scrollWidth <= document.querySelector('.ws-main').clientWidth"))
    b.close()
check(f"no errors on the page ({errs[:3]})", not errs)
sys.exit(1 if fails else 0)
