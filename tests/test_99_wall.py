import os
# The wall of faces (97-wall.js): tap everyone you own and add them at once, set levels for many, Undo, and above all that
# a roster that's already there keeps every servant and every value.
import json, re, sys, time
from playwright.sync_api import sync_playwright
sp = sys.argv[1]; URL = os.environ.get("FGI_URL") or "file://" + sp
SEEDED, EMPTY = f"{URL}/_seeded.html", f"{URL}/out/Fate_Grand_Index.html"
errs, fails = [], []
def check(label, ok):
    print(("PASS " if ok else "FAIL ") + label)
    if not ok: fails.append(label)
KEY = "spirit-origin-list:v1"
INIT = f"if (!localStorage.getItem('{KEY}:intro')) {{ localStorage.setItem('{KEY}:intro','1');localStorage.setItem('{KEY}:news','9.9.9'); }}"
AD = open(f"{sp}/atlas_data.js", encoding="utf-8").read()
NA = json.loads(re.search(r"^const ATLAS_S = (.*?);?$", AD, re.M).group(1)); BY = {x["no"]: x for x in NA}
def page(b, w=1440, h=900, **k):
    ctx = b.new_context(viewport={"width": w, "height": h}, **k); ctx.add_init_script(INIT); ctx.set_default_timeout(8000)
    pg = ctx.new_page(); pg.on("pageerror", lambda e: errs.append(str(e)))
    pg.route("https://**", lambda r: r.fulfill(path=f"{sp}/ph_face.png", content_type="image/png") if "static.atlasacademy.io" in r.request.url else r.abort())
    return ctx, pg
def roster(pg): return json.loads(pg.evaluate(f"localStorage.getItem('{KEY}')") or '{"servants": []}')["servants"]
def by_id(l): return {s["id"]: s for s in l}
def opens(pg): pg.click("#view-servants .toolbar [data-action='wl-open']"); pg.wait_for_timeout(300)
go = lambda pg, a: (pg.click(f'#wall .wl-dock [data-wl="{a}"]'), pg.wait_for_timeout(400))
count = lambda pg: pg.inner_text("#wall .wl-count")
free = "#wall .wl-t:not(.have)"
st = lambda pg: pg.evaluate("window.__fgiWall.state()")

with sync_playwright() as p:
    b = p.chromium.launch()
    # ---------- a roster that's already there ----------
    ctx, pg = page(b)
    pg.goto(SEEDED + "#servants"); pg.wait_for_timeout(1500)
    was = roster(pg); mine = [s for s in was if not s.get("wish")]; guests = [s for s in was if s.get("wish")]
    opens(pg)
    check(f"the wall has every servant ({pg.locator('#wall .wl-t').count()} of {len(NA)})", pg.locator("#wall .wl-t").count() == len(NA))
    have = pg.locator("#wall .wl-t.have").count()
    check(f"who you have is marked ({have} of {len(mine)})", 0 < have <= len(mine))
    pg.locator("#wall .wl-t.have").first.click(force=True)
    check("and can't be tapped", st(pg)["picks"] == [] and "already on your roster" in pg.inner_text("#wall .wl-msg"))
    for i in range(pg.locator("#wall [data-wl='group']").count()): pg.locator("#wall [data-wl='group']").nth(i).click()
    n = len(st(pg)["picks"])
    check(f"a press per class taps everyone else ({n})", n == len(NA) - have and f"Add {n} servants" in pg.inner_text("#wall .wl-dock"))
    check("nothing is saved until you add them", roster(pg) == was)
    pg.reload(); pg.wait_for_timeout(1500); opens(pg)
    check("what you tapped is still there after a reload", len(st(pg)["picks"]) == n and "last time" in pg.inner_text("#wall .wl-msg"))
    t = pg.evaluate("(() => { const t = performance.now(); document.querySelector('#wall [data-wl=\"add\"]').click(); return performance.now() - t; })()"); pg.wait_for_timeout(900)
    now = roster(pg); N, W = by_id(now), by_id(was)
    check(f"all {n} are added in one go ({t:.0f} ms)", t < 5000 and len([s for s in now if not s.get("wish")]) == len(mine) + n)
    check("everyone who was on the roster is exactly as they were", all(N.get(s["id"]) == s for s in mine))
    check("their own numbers: no two alike, and nobody twice", len(N) == len(now) and len({s["order"] for s in now if s["id"] not in W}) == len([s for s in now if s["id"] not in W]))
    fresh = [s for s in now if s["id"] not in W]
    check("the new ones start at Lv 1, NP1, with the first skill", all((s["level"], s["npLevel"], s["skills"], s["hp"]) == (1, 1, [1, "Locked", "Locked"], BY[s["atlas"]]["hp"][0]) for s in fresh))
    matched = [s for s in guests if not N[s["id"]].get("wish")]
    check(f"a Guest who was tapped keeps their picture and notes, and what was filled in as a goal ({len(matched)} of {len(guests)})", all(N[s["id"]].get("art") == s.get("art") and N[s["id"]].get("notes") == s.get("notes") and N[s["id"]]["level"] == 1 for s in matched))
    check("the progress log isn't flooded", "\"k\":\"new\"" not in (pg.evaluate(f"localStorage.getItem('{KEY}:log')") or ""))
    check("next are the levels, with just the new ones in view", st(pg)["step"] == "lv" and pg.locator("#wall .wl-t").count() == n)
    go(pg, "undo")
    check("Undo takes them off again and brings the Guests back", by_id(roster(pg)) == W)

    # ---------- levels for many ----------
    pg.click('#wall .wl-steps [data-wl="lv"]'); pg.wait_for_timeout(200)
    check(f"levels: your roster ({pg.locator('#wall .wl-t').count()})", pg.locator("#wall .wl-t").count() == len(mine))
    ids = pg.evaluate("[...document.querySelectorAll('#wall .wl-t')].map((t) => t.dataset.wlK)")
    tile = lambda i: pg.locator(f'#wall [data-wl-k="{ids[i]}"]')
    tile(0).click(); tile(5).click(modifiers=["Shift"]); tile(2).click()
    sel = st(pg)["sel"]; check(f"Shift and a tap takes the whole row between ({len(sel)})", sorted(sel) == sorted([ids[0], ids[1]] + ids[3:6]))
    check("the button waits for a choice", pg.locator('#wall [data-wl="apply"]').is_disabled())
    pg.click('#wall [data-wl-v="lv"][data-v="max"]'); pg.click('#wall [data-wl-v="np"][data-v="2"]'); pg.click('#wall [data-wl-v="sk"][data-v="9"]')
    pg.select_option('#wall [data-wl-s="sk2"]', "10"); pg.click("#wall .wl-more summary"); pg.select_option('#wall [data-wl-s="ap1"]', "10")
    pg.fill('#wall [data-wl-n="bond"]', "10"); pg.fill('#wall [data-wl-n="fouHp"]', "1000")
    check("still nothing saved", by_id(roster(pg)) == W)
    go(pg, "apply"); now = by_id(roster(pg)); up = lambda a, c: max(a if isinstance(a, (int, float)) else 0, c)
    bad = []
    for i in sel:
        o, s = W[i], now[i]; cap = {1: 60, 2: 65, 3: 70, 4: 80, 5: 90}[o["rarity"]]; sk = (o.get("skills") or [1, 1, 1])
        want = {"level": up(o.get("level"), cap), "npLevel": up(o.get("npLevel"), 2), "skills": [up(sk[0], 9), up(sk[1], 9), up(sk[2], 10)], "bond": up(o.get("bond"), 10), "fouHp": up(o.get("fouHp"), 1000)}
        if any(s.get(k) != v for k, v in want.items()) or s["appends"][1] != 10: bad.append((i, {k: (s.get(k), v) for k, v in want.items() if s.get(k) != v}))
    check(f"they're raised, never lowered ({bad})", not bad)
    check("nobody else changed", all(now[i] == W[i] for i in W if i not in sel))
    KEYS = {"level", "npLevel", "skills", "bond", "fouHp", "appends", "hp", "atk"}
    check("and nothing else about them", all({k: v for k, v in now[i].items() if k not in KEYS} == {k: v for k, v in W[i].items() if k not in KEYS} for i in sel))
    a = next((now[i] for i in sel if now[i].get("atlas") in BY and now[i]["level"] == BY[now[i]["atlas"]]["lv"]), None)
    if a: check("HP and ATK follow the level", [a["hp"], a["atk"]] == [BY[a["atlas"]]["hp"][1], BY[a["atlas"]]["atk"][1]])
    go(pg, "undo"); check("Undo puts every value back", by_id(roster(pg)) == W)

    # lowering, when asked; and Undo leaves what was changed since
    tile(0).click(); tile(1).click()
    pg.click('#wall [data-wl-v="lv"][data-v="max"]'); pg.fill('#wall [data-wl-n="lv"]', "1")
    for k in ("bond", "fouHp"): pg.fill(f'#wall [data-wl-n="{k}"]', "")
    for k in ("sk0", "sk1", "sk2", "ap1"): pg.select_option(f'#wall [data-wl-s="{k}"]', "")
    pg.click('#wall [data-wl-v="np"][data-v="2"]')
    check(f"with Only raise, a lower level changes nobody ({count(pg)})", pg.locator('#wall [data-wl="apply"]').is_disabled() and "None of them change" in count(pg))
    pg.uncheck("#wall [data-wl-up]"); go(pg, "apply"); now = by_id(roster(pg))
    check("without it, it does", now[ids[0]]["level"] == 1 and now[ids[1]]["level"] == 1)
    pg.keyboard.press("Escape"); pg.wait_for_timeout(300)
    check("Escape closes it, back on the button", pg.locator("#wall").is_hidden() and pg.evaluate("document.activeElement.dataset.action") == "wl-open")
    pg.click(f'#list [data-id="{ids[0]}"]'); pg.wait_for_timeout(300); pg.locator('#dossier [data-action="bump"][data-f="level"][data-d="1"]').first.click(); pg.wait_for_timeout(900)
    opens(pg); go(pg, "undo"); now = by_id(roster(pg))
    check(f"Undo leaves who you changed since ({now[ids[0]]['level']}) and puts the other back", now[ids[0]]["level"] == 2 and now[ids[1]] == W[ids[1]] and "changed since" in pg.inner_text("#wall .wl-msg"))
    pg.go_back(); pg.wait_for_timeout(300)
    check("Back closes it and stays on the page", pg.locator("#wall").is_hidden() and pg.locator("#view-servants").is_visible())

    # a full browser: nothing is added, and nothing of what was there is lost
    before = roster(pg); opens(pg); pg.click("#wall [data-wl='group'] >> nth=0")
    pg.evaluate("() => { const set = Storage.prototype.setItem; window.__back = () => { Storage.prototype.setItem = set; }; Storage.prototype.setItem = function (k, v) { if (k === 'spirit-origin-list:v1' && v.length > window.__len) throw new DOMException('full', 'QuotaExceededError'); return set.call(this, k, v); }; window.__len = localStorage.getItem('spirit-origin-list:v1').length + 50; }")
    picks = len(st(pg)["picks"]); go(pg, "add")
    check("no room: nobody is added, and what you tapped stays", roster(pg) == before and len(st(pg)["picks"]) == picks and "no room" in pg.inner_text("#wall .wl-msg"))
    pg.evaluate("window.__back()"); ctx.close()

    # ---------- an empty Chaldea, on a phone ----------
    ctx, pg = page(b, 390, 844, has_touch=True, is_mobile=True)
    pg.goto(EMPTY + "#servants"); pg.wait_for_timeout(1500)
    pg.evaluate(f"localStorage.setItem('{KEY}', JSON.stringify({{servants: [], parties: [], guests: []}}))"); pg.reload(); pg.wait_for_timeout(1500)
    pg.tap('#list [data-action="wl-open"]'); pg.wait_for_timeout(300)
    wide = lambda: pg.evaluate("[document.documentElement.scrollWidth, ...[...document.querySelectorAll('#wall, #wall .wl-top, #wall .wl-main, #wall .wl-dock')].map((e) => e.scrollWidth - e.clientWidth)]")
    check(f"an empty roster starts here, and it fits a phone ({wide()})", wide()[0] <= 390 and max(wide()[1:]) <= 0)
    pg.select_option('#wall [data-wl-f="r"]', "3"); pg.wait_for_timeout(200)
    for i in range(3): pg.locator(free).nth(i).tap()
    pg.fill("#wall [data-wl-q]", "artoria"); pg.select_option('#wall [data-wl-f="r"]', ""); pg.wait_for_timeout(300); pg.locator(free).first.tap()
    check("taps stay while you search", count(pg).startswith("4"))
    go(pg, "add"); check("four servants on a new roster", len(roster(pg)) == 4)
    pg.click("#wall [data-wl='group'] >> nth=0"); pg.click('#wall [data-wl-v="lv"][data-v="max"]'); pg.wait_for_timeout(200)
    h = pg.evaluate("[document.querySelector('#wall .wl-main').clientHeight, innerHeight]")
    check(f"setting levels leaves room for the faces, and fits ({h}, {wide()})", h[0] > 180 and wide()[0] <= 390 and max(wide()[1:]) <= 0)
    ctx.close()

    # ---------- from Mash, and the JP Chaldea, which keeps its own ----------
    ctx, pg = page(b); ctx.add_init_script(f"if (!sessionStorage.x) {{ sessionStorage.x = 1; localStorage.clear(); localStorage.setItem('{KEY}:news', '9.9.9'); localStorage.setItem('{KEY}', JSON.stringify({{servants: [], parties: [], guests: []}})); }}")
    pg.goto(EMPTY); pg.wait_for_selector("#mash", state="visible"); pg.click('[data-action="msh-go"][data-v="old"]'); pg.click('[data-action="msh-go"][data-v="wall"]'); pg.wait_for_timeout(300)
    pg.locator(free).nth(1).click(); go(pg, "add"); pg.keyboard.press("Escape"); pg.wait_for_timeout(300)
    check("Mash opens it for someone who has a list, and the tour ends with it", len(roster(pg)) == 1 and pg.evaluate("window.__fgiMash.get().step") is None)
    na = pg.evaluate(f"localStorage.getItem('{KEY}')")
    pg.evaluate(f"localStorage.setItem('{KEY}:region', 'jp')"); pg.goto(SEEDED + "?jp#servants"); pg.wait_for_timeout(3000)
    pg.click('#list [data-action="wl-open"]'); pg.wait_for_timeout(300); n = pg.locator("#wall .wl-t").count()
    pg.click("#wall [data-wl='group'] >> nth=-1"); go(pg, "add")
    jp = json.loads(pg.evaluate("document.querySelector('#wall .wl-steps small').textContent"))
    check(f"JP has its own wall ({n}) and roster ({jp})", n > len(NA) and jp >= 1)
    pg.evaluate("(() => { const f = document.createElement('iframe'); document.body.append(f); window.__na = f.contentWindow.localStorage.getItem('spirit-origin-list:v1'); f.remove(); })()")
    check("and the NA one isn't touched", pg.evaluate("window.__na") == na)
    ctx.close(); b.close()
check(f"no page errors {errs[:3]}", not errs)
sys.exit(1 if fails else 0)
