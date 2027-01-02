import os
# Interludes and Rank Up Quests (97-interludes.js, item 15): the record tools/fetch_svt_quests.py makes, who's ready and what's
# missing, ticking with the quests before and after it, the skill or Noble Phantasm that goes with it, everything at once with
# Undo, the part on a servant's page and in Past Chaldea, backups, two lists into one, and a phone.
import gzip, json, re, sys
from playwright.sync_api import sync_playwright
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(ROOT, "tools")); sys.dont_write_bytecode = True
import fetch_svt_quests as tool
sp = sys.argv[1]; URL = os.environ.get("FGI_URL") or "file://" + sp
SEEDED = f"{URL}/_seeded.html"
errs, fails = [], []
def check(label, ok):
    print(("PASS " if ok else "FAIL ") + label)
    if not ok: fails.append(label)
KEY = "spirit-origin-list:v1"

# ---------- the tool ----------
cond = lambda t, at, v=0: {"type": t, "targetId": at, "value": v}
SV = [{"id": 900, "type": "normal", "collectionNo": 7, "relateQuestIds": [3, 1, 2, 4, 5]}, {"id": 901, "type": "enemy", "collectionNo": 0, "relateQuestIds": [9]}]
quest = lambda i, t, n, c, **k: dict({"id": i, "type": t, "name": n, "consume": 10, "recommendLv": "40", "openedAt": 946684800, "releaseConditions": c, "gifts": []}, **k)
WARS = [{"id": 100, "lastQuestId": 50, "spots": [{"quests": [{"id": 50, "type": "main"}, {"id": 49, "type": "main"}]}]}, {"id": 1001, "lastQuestId": 0, "spots": [{"quests": [
    quest(1, "friendship", "One", [cond("questClear", 50), cond("svtLimit", 900, 1), cond("svtGet", 900), cond("svtFriendship", 900, 3)], gifts=[{"type": "item", "objectId": 2, "num": 2}]),
    quest(2, "friendship", "Two", [cond("questClear", 49), cond("questClear", 1), cond("svtFriendship", 900, 5)]),
    quest(3, "event", "Rank Up Quest: Somebody 2", [cond("questClear", 4)], openedAt=1700000000), quest(4, "event", "Rank Up Quest: Somebody", [cond("svtLimit", 900, 4)], openedAt=1600000000),
    quest(5, "friendship", "Spirit Origin Release Quest: Somebody", [cond("svtLimit", 900, 3)])]}]}]
got = tool.records(SV, WARS)
check(f"the tool puts a servant's quests in the order you can do them ({[(x['k'], x['i']) for x in got]})", [(x["id"], x["k"], x["i"]) for x in got] == [(5, "o", 1), (1, "i", 1), (2, "i", 2), (4, "r", 1), (3, "r", 2)])
check("with what each asks for and gives", got[1] == {"id": 1, "s": 7, "k": "i", "i": 1, "ap": 10, "lv": "40", "n": "One", "sq": 2, "w": 100, "asc": 1, "bond": 3} and got[2]["pre"] == [1] and got[2]["sec"] == 49 and got[4] == {"id": 3, "s": 7, "k": "r", "i": 2, "ap": 10, "lv": "40", "from": 1700000000, "pre": [4]})

# ---------- the page, with the real quests of Altria Pendragon (No. 2): Interludes 1 and 2 (an NP), Rank Ups 1 (skill 3) and 2 (skill 2) ----------
I1, I2, R1, R2 = 91100101, 91100102, 94026514, 94052299
DATA = {r: json.load(gzip.open(os.path.join(ROOT, "data", "atlas", d, "svt_quests.json.gz")))["q"] for r, d in (("na", ""), ("jp", "jp"))}
AD = open(f"{sp}/atlas_data.js", encoding="utf-8").read()
SVT = json.loads(re.search(r"^const ATLAS_S = (.*?);?$", AD, re.M).group(1)); ALT = next(x for x in SVT if x["no"] == 2)
def page(b, w=1440, h=1000, sv=None, story=None, down=False, **k):
    ctx = b.new_context(viewport={"width": w, "height": h}, accept_downloads=True, **k)
    init = f"localStorage.setItem('{KEY}:intro','1');localStorage.setItem('{KEY}:news','9.9.9');"
    if story: init += f"localStorage.setItem('{KEY}:story', JSON.stringify({{pos: {json.dumps(story)}}}));"
    ctx.add_init_script(init); pg = ctx.new_page(); pg.set_default_timeout(8000); pg.on("pageerror", lambda e: errs.append(str(e)))
    pg.route(re.compile("^https://"), lambda r: r.fulfill(path=f"{sp}/ph_face.png", content_type="image/png") if "static.atlasacademy.io" in r.request.url else r.abort())
    pg.route(re.compile("/data/svtquests"), lambda r: r.abort() if off[0] else r.continue_()); off = [down]; pg.off_ = off
    if sv is not None:
        pg.goto(SEEDED + "#home"); pg.wait_for_timeout(900)
        pg.evaluate("([k, l]) => { const d = JSON.parse(localStorage.getItem(k)); d.servants = l; d.guests = []; d.parties = []; localStorage.setItem(k, JSON.stringify(d)); }", [KEY, sv])
    pg.goto(SEEDED + "#interludes"); pg.reload(); pg.wait_for_selector("#interludes .iq-head, #interludes [data-iq-retry], #interludes .iq-note"); pg.wait_for_timeout(500)
    return pg
alt = lambda **k: dict({"id": "altria", "name": "Altria Pendragon", "cls": "Saber", "rarity": 5, "level": 90, "npLevel": 1, "bond": 5, "skills": [10, 10, 10], "order": 1}, **k)
done = lambda pg: json.loads(pg.evaluate(f"localStorage.getItem('{KEY}:squests') || '[]'"))
ids = lambda pg: [int(x) for x in pg.evaluate("[...document.querySelectorAll('#interludes [data-iq]')].map((x) => x.dataset.iq)")]
text = lambda pg, i, root="#interludes": " ".join(pg.locator(f'{root} li:has([data-iq="{i}"]) .iq-s').inner_text().split())
show = lambda pg, v: (pg.click(f'[data-iq-show="{v}"]'), pg.wait_for_timeout(150))
undo = lambda pg: (pg.evaluate("(() => { const b = document.querySelector('#toast .toast-btn'), t = b.parentNode.textContent; b.click(); return t; })()"), pg.wait_for_timeout(250))[0]

with sync_playwright() as p:
    b = p.chromium.launch()
    pg = page(b, sv=[alt()])
    check("every quest's reward is known: no Rank Up Quest without a skill or Noble Phantasm", pg.evaluate("(l) => l.filter((i) => !window.__fgiInterludes.gives(i).length)", [q["id"] for q in DATA["na"] if q["k"] == "r"]) == [])
    check(f"Interludes is a page of its own, after Craft Essences", pg.evaluate("document.getElementById('tab-interludes').previousElementSibling.id") == "tab-ces" and pg.locator("#tab-interludes").get_attribute("aria-selected") == "true")
    check(f"Lv 90, Bond 5 and nothing ticked: the first Interlude and the first Rank Up are ready ({ids(pg)})", ids(pg) == [I1, R1])
    g = " ".join(pg.locator(f'#interludes li:has([data-iq="{R1}"]) .iq-gs').inner_text().split())
    check(f"a Rank Up says which skill it makes better ({g})", "Skill 3" in g and ALT["sk"][2]["n"] in g and "was " + ALT["sk"][2]["u"][0]["n"] in g)
    show(pg, "near"); check(f"one step away: the ones that wait for those ({text(pg, R2)}; {text(pg, I2)})", ids(pg) == [I2, R2] and text(pg, R2) == "Needs Rank Up Quest first")
    check("without a place in the story it says chapters aren't checked", "Chapters aren't checked" in pg.locator(".iq-head").inner_text())

    # ---------- ticking ----------
    show(pg, "todo"); pg.click(f'#interludes [data-iq="{R2}"]'); pg.wait_for_timeout(250)
    check(f"ticking the second Rank Up ticks the first too ({done(pg)})", done(pg) == [R1, R2] and ids(pg) == [I1, I2])
    undo(pg); check("Undo", done(pg) == [] and len(ids(pg)) == 4)
    pg.click(f'#interludes [data-iq="{R2}"]'); pg.wait_for_timeout(200); show(pg, "done")
    pg.click(f'#interludes [data-iq="{R1}"]'); pg.wait_for_timeout(200); check(f"unticking the first unticks the second ({done(pg)})", done(pg) == [])
    show(pg, "ready"); n = pg.locator("[data-iq-all]").inner_text(); pg.click("[data-iq-all]"); pg.wait_for_timeout(250)
    check(f"everything at once counts the ones that come after as well ({n})", "(4)" in n and done(pg) == [I1, I2, R1, R2] and "Nobody is ready" in pg.locator(".iq-results").inner_text())
    undo(pg); check("and Undo puts them all back", done(pg) == [])

    # ---------- what you search and pick ----------
    show(pg, "todo"); pg.fill("[data-iq-q]", "excalibur"); pg.wait_for_timeout(300); check("finds a quest by what it unlocks", ids(pg) == [I2])
    pg.fill("[data-iq-q]", ""); pg.wait_for_timeout(300); pg.select_option('[data-iq-f="get"]', "sk"); check("only quests that give a skill", ids(pg) == [R1, R2])
    pg.select_option('[data-iq-f="get"]', ""); pg.select_option('[data-iq-f="k"]', "i"); check("only Interludes", ids(pg) == [I1, I2]); pg.select_option('[data-iq-f="k"]', "")

    # ---------- backup, import, undo; two lists into one ----------
    pg.click(f'#interludes [data-iq="{I1}"]'); pg.wait_for_timeout(200)
    with pg.expect_download() as d: pg.evaluate("(() => { const b = document.createElement('button'); b.dataset.action = 'export'; document.body.append(b); b.click(); b.remove(); })()")
    f = f"{sp}/iq-backup.json"; d.value.save_as(f); bk = json.load(open(f, encoding="utf-8")); check("a backup has the ticks", bk["settings"].get("squests") == [I1])
    pg.evaluate(f"localStorage.setItem('{KEY}:squests', '[{R1}]')"); bk["settings"]["squests"] += ["x", -4, 1.5]; json.dump(bk, open(f, "w", encoding="utf-8"))
    pg.locator('input[type="file"][accept*="json"]').first.set_input_files(f); pg.wait_for_timeout(500)
    pg.evaluate("document.querySelector('#notice .btn.primary, #notice [data-action=\"import-go\"]').click()"); pg.wait_for_timeout(1500)
    check(f"importing adds the backup's to yours, without nonsense ({done(pg)})", done(pg) == [I1, R1])
    pg.evaluate("[...document.querySelectorAll('#notice button')].find((b) => /undo/i.test(b.textContent)).click()"); pg.wait_for_timeout(800); check("Undo import puts the ticks back too", done(pg) == [R1])
    check("two lists into one: everything from both", json.loads(pg.evaluate("window.__fgiInterludes.merge('[3,1]', '[2,3]')")) == [1, 2, 3]); pg.context.close()

    # ---------- what's missing ----------
    pg = page(b, sv=[alt(level=80, bond=2)], story={"w": 101, "q": 1000108, "ph": 0}); show(pg, "todo")
    check(f"Lv 80 isn't past the last ascension; Bond 2 is too low ({text(pg, R1)}; {text(pg, I1)})", text(pg, R1) == "Needs Ascension 4 (past Lv 80)" and text(pg, I1) == "Needs Bond 3 (now 2)")
    check(f"in Orleans, Septem isn't cleared ({text(pg, I2)})", "Clear Septem" in text(pg, I2) and "aren't checked" not in pg.locator(".iq-head").inner_text()); pg.context.close()
    pg = page(b, sv=[alt(level=1, bond=9), alt(id="altria-2", level=90, bond=0, order=2), {"id": "mash", "name": "Mash Kyrielight", "cls": "Shielder", "rarity": 4, "level": 80, "order": 3}, alt(id="guest", name="Medusa", cls="Rider", wish=True, order=4)])
    check(f"two of the same servant are one entry, and the one who's furthest counts; no Guests ({ids(pg)})", pg.locator("#interludes .iq-sv").count() == 1 and R1 in ids(pg)); pg.context.close()

    # ---------- a servant's page: the skill and the Noble Phantasm go with the tick ----------
    old = lambda k: (k.get("u") or [k])[0]
    pg = page(b, sv=[alt(skillInfo=[{"name": old(k)["n"], "effect": "\n".join(old(k)["e"])} for k in ALT["sk"]], npName=old(ALT["np"])["n"], npTable={"v": [{"name": old(ALT["np"])["n"], "rank": old(ALT["np"])["k"], "card": "Buster"}], "g": [{"name": "", "slots": []}]})]); pg.click("#interludes .iq-who"); pg.wait_for_selector("#dossier .iq-sec .iq-q")
    check("their page has the same four, after Bond Level", pg.locator("#dossier .iq-sec .iq-q").count() == 4 and pg.evaluate("document.querySelector('#dossier .sp-bondsec').nextElementSibling.matches('.iq-sec')"))
    sk = lambda: " ".join(pg.locator("#dossier .skills > article.skill").nth(2).locator("h4").inner_text().split())
    sw = pg.locator('#dossier [data-action="skup"][data-i="2"]'); check("(skill 3 has its switch)", sw.count() == 1)
    if sw.get_attribute("aria-checked") == "true": sw.click(); pg.wait_for_timeout(300)
    was = sk(); pg.click(f'#dossier [data-iq="{R1}"]'); pg.wait_for_timeout(1000); now = sk()
    check(f"ticking the Rank Up switches the skill to the upgraded one ({was[:30]} → {now[:30]}), and the toast says so", "Shining Path" in now and "Shining Path" not in was and ALT["sk"][2]["n"] in pg.locator("#toast").inner_text())
    check("the focus stays on the tick", pg.evaluate("document.activeElement.dataset.iq") == str(R1))
    said = undo(pg); check(f"Undo takes the skill back as well ({said!r}, {sk()!r}, {was!r}, {done(pg)})", sk() == was and done(pg) == [])
    np = pg.locator('#dossier [data-action="npup"]'); nps = lambda: np.get_attribute("aria-checked")
    if nps() == "true": np.click(); pg.wait_for_timeout(300)
    pg.click(f'#dossier [data-iq="{I2}"]'); pg.wait_for_timeout(400); check(f"and an Interlude does it for the Noble Phantasm ({done(pg)})", nps() == "true" and done(pg) == [I1, I2])
    pg.click("#tab-past"); pg.wait_for_timeout(400); pg.locator('#past [data-action="pc-open"][data-no="23"]').first.click(); pg.wait_for_selector("#pc-dlg .iq-sec .iq-q")
    check("Past Chaldea has the list without ticks, with what they ask for", pg.locator("#pc-dlg .iq-sec input").count() == 0 and "Bond 4" in pg.locator("#pc-dlg .iq-sec").inner_text()); pg.context.close()

    # ---------- no connection, then one; a phone ----------
    pg = page(b, sv=[alt()], down=True); pg.wait_for_selector("#interludes [data-iq-retry]"); pg.off_[0] = False; pg.click("#interludes [data-iq-retry]"); pg.wait_for_selector("#interludes .iq-sv")
    check("when the file doesn't come, Try again gets it", ids(pg) == [I1, R1]); pg.context.close()
    pg = page(b, 390, 844, is_mobile=True, has_touch=True); show(pg, "todo"); bb = pg.locator("#interludes [data-iq]").first.bounding_box()
    check(f"phone: the sample list fits, and a tick is big enough ({pg.evaluate('document.documentElement.scrollWidth')}, {bb['width']:.0f})", pg.evaluate("document.documentElement.scrollWidth") <= 390 and bb["width"] >= 24 and pg.evaluate("[...document.querySelectorAll('.iq-q')].every((e) => e.scrollWidth <= e.clientWidth + 1)"))
    b.close()
# ---------- both regions' files ----------
for r, l in DATA.items():
    seen = {q["id"] for q in l}
    check(f"{r.upper()}: {len(l)} quests, each once, none waiting for one that isn't there", len(l) == len(seen) > 600 and all(i in seen for q in l for i in q.get("pre", [])) and all(q.get("n") for q in l if q["k"] == "i"))
print("errors", errs)
print("ALL PASSED" if not fails and not errs else f"FAILED {len(fails)}: {fails} errors {errs}")
