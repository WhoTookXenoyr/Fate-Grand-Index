import os
# 0.78.0-beta: a skill made in the Workshop gets an icon from its effects, and an effect written by hand isn't taken for
# another one. The sentences are Noyr's own (Ereshkigal (Caster), Camellya, Tenochtitlan (Berserker)) and common wordings.
import sys
from playwright.sync_api import sync_playwright
sp = sys.argv[1]; URL = os.environ.get("FGI_URL") or "file://" + sp
SEEDED = f"{URL}/_seeded.html"
errs, fails = [], []
def check(label, ok):
    print(("PASS " if ok else "FAIL ") + label)
    if not ok: fails.append(label)
INIT = "localStorage.setItem('spirit-origin-list:v1:intro','1');localStorage.setItem('spirit-origin-list:v1:news','9.9.9');localStorage.setItem('spirit-origin-list:v1:summon',JSON.stringify({anim:false}));"
WSK = "JSON.parse(localStorage.getItem('spirit-origin-list:v1:workshop') || 'null')"
def typ(pg, sel, v):
    pg.evaluate("([s, v]) => { const e = document.querySelector(s); e.value = v; e.dispatchEvent(new Event(e.tagName === 'SELECT' ? 'change' : 'input', {bubbles: true})); }", [sel, v])
    pg.wait_for_timeout(450)
def K(pg): return pg.evaluate(WSK)["k"]
def add_fx(pg, e):
    pg.click('[data-ws="fx-add"][data-w="sk"]'); pg.wait_for_timeout(200); pg.click(f".ws-pal [data-ws='fx-pick'][data-e='{e}']"); pg.wait_for_timeout(300)
def read(pg, t): return pg.evaluate("(t) => window.__fgiSkillRead(t).map((x) => [x.k, x.card || '', x.k === 'util' || x.k === 'none' ? 0 : x.v])", t)
def src(pg, sel): return pg.evaluate("(s) => { const i = document.querySelector(s); return i ? (i.getAttribute('src') || 'sprite') : ''; }", sel)
with sync_playwright() as p:
    b = p.chromium.launch()
    ctx = b.new_context(viewport={"width": 1440, "height": 900}); pg = ctx.new_page(); pg.add_init_script(INIT)
    pg.on("pageerror", lambda e: errs.append(str(e)))
    pg.route("https://fonts.**", lambda r: r.abort()); pg.route("https://api.atlasacademy.io/**", lambda r: r.fulfill(status=404, body="{}"))
    pg.route("https://static.atlasacademy.io/**", lambda r: r.fulfill(path=f"{sp}/{'ph_art.png' if 'CharaGraph' in r.request.url else 'ph_face.png'}", content_type="image/png"))
    pg.goto(SEEDED + "#servants"); pg.wait_for_timeout(1500)

    # ---------- effects that used to be taken for another one ----------
    U = "util"
    nothing = ["500% Chance to Sacrifice all allies whose NP type is a Quick card [Demerit])", "(NP Damage Up Boost: Temporarily multiplies the value of NP Damage Up, Unstackable)",
               "Grant all allies whose NP type is a Quick card NP Damage Up Boost (1 turn)", "500% Chance to grant all allies whose NP type is a Quick card delayed debuff for 1 time (Treated as buff) [Demerit]",
               "500% Chance to inflict Curse with 100 damage to yourself. (10 turns)", "Apply Burn to all enemies: 500 damage for 5 turns", "Decrease NP damage taken by 20%", "NP +20%", "Extra attack damage up 50%", "Reduce own DEF by 20% [Demerit]"]
    bad = [(t, read(pg, t)) for t in nothing if any(x[0] not in (U, "none") for x in read(pg, t))]
    check(f"none of these count as a buff they only mention ({bad})", not bad)
    want = [("Increase own ATK by 20% when HP is below 50%", [["atk", "", 20]]), ("Quick performance up 30% when NP gauge is above 50%", [["card", "Quick", 30]]), ("Increase ATK, DEF and NP damage by 20%", [["atk", "", 20], ["np", "", 20]]),
            ("Decrease ATK (3 turns) & DEF (3 turns) for one enemy", [["def", "", 20]]), ("Special ATK Up+ [Divine] 40%", [["pow", "", 40]]), ("Increase power by 30% against enemies with Curse", [["pow", "", 30]]),
            ("Increase your own Buster performance based on the number of [Waterside Battlefield] units except for self on field.", [["card", "Buster", 50]]), ("Increase attack by 20% but reduce own defense by 10%", [["atk", "", 20]])]
    bad = [(t, r) for t, w in want for r in [[x for x in read(pg, t) if x[0] not in (U, "none")]] if r != w]
    check(f"and these are read as what they say, with their own number ({bad})", not bad)
    check("“for everyone except yourself” isn't this servant's", pg.evaluate("window.__fgiSkillRead(\"Increase party's NP damage except for yourself for 3 turns.\")[0].others"))
    li = {"500% Chance to Sacrifice all allies whose NP type is a Quick card [Demerit])": "Instapowerdown", "Grant all allies whose NP type is a Quick card NP Damage Up Boost (1 turn)": "Npdamageupboost", "Increase your attack strength against [Divine] (3 turns)": "Specialpowerup",
          "Increase NP by 30%": "NpCharge", "Ignore enemy defense for 3 turns": "Ignoredefense", "Gain C. Stars each turn (3 turns)": "Stargainturn", "Increase Buster Card's C. Star Gather Rate (1 turn)": "Starrateresup", "Deal heavy damage to all enemies": "NPIconMini"}
    got = {t: pg.evaluate("(t) => window.__fgiSkillIcon.line(t)", t) for t in li}
    check(f"their lines' icons too ({[(t, g, li[t]) for t, g in got.items() if g != li[t]]})", got == li)

    rm = ["Chance to remove 1 Guts from all enemies per Curse stack", "Remove Invincible for one enemy"]
    check("a buff taken off isn't that buff: icon, reading and battle", all(pg.evaluate("(t) => window.__fgiSkillIcon.line(t)", t) == "BuffRemoval" and pg.evaluate("(t) => window.__fgiSkillRead(t).map((x) => x.label)", t) == ["buffs taken off"] and pg.evaluate("(t) => window.__fgiBattle.read(t).length", t) == 0 for t in rm))
    check("lines that introduce others aren't warned about", all(read(pg, t)[0][0] == U for t in ["Selects one of the options below:", "When field is [Sunflower Battlefield]:", "Option 2: Grants party [Zonnebloem] status (3 turns)"]) and read(pg, "Become very cool")[0][0] == "none")

    dem = {"Grants party On-NP-Activate debuff (3 turns) [Demerit]": "DelayedDebuff", "By using Noble Phantasm, that ally gets inflicted Lethargy status": "Sleep", "Lethargy: 500% Chance to inflict Sleep status for 5 turns [Demerit]": "Sleep"}
    check("Patatje Met's demerits are debuffs, not an NP effect", all(pg.evaluate("(t) => window.__fgiSkillIcon.line(t)", t) == k and [x[0] for x in read(pg, t)] == [U] for t, k in dem.items()))

    check("a buff removed by its own name", pg.evaluate("window.__fgiSkillIcon.line('Removes their Protagonist Correction buffs [Demerit]')") == "BuffRemoval" and pg.evaluate("window.__fgiSkillRead('Remove [Protagonist Correction] state')[0].label") == "a status taken off")
    notes = lambda s: pg.evaluate("(t) => window.__fgiSkillRead(t)[0].notes", s)
    n1, n2 = notes("Increases party's special attack when field is [Waterside Battlefield] (3 turns)"), notes("Increase special attack against [Evil] (3 turns)")
    check(f"a field is a condition, not an enemy ({n1}, {n2})", n1 == ["counted as if its condition is met"] and n2 == ["only against Evil"])

    # ---------- the skill's icon ----------
    ok, n = pg.evaluate("window.__fgiSkillIcon.na()")
    check(f"NA's own skills: {ok} of {n} get the icon the game gives them (at least 93%)", n > 1000 and ok / n >= 0.93)
    ic = lambda *l: pg.evaluate("(l) => window.__fgiSkillIcon.of(l, '')", list(l))
    check("two or three cards at once, and ATK with DEF, have their own", [ic("Buster up 30%", "Quick up 30%"), ic("Increase Arts and Buster performance"), ic("Increase party's Arts, Quick and Buster performance by 10%"), ic("Increase ATK & DEF")] == ["K:00316", "K:00315", "K:00317", "K:00328"])
    check("a demerit doesn't name the skill; an effect without a skill icon shows its own", ic("Reduce own DEF [Demerit]", "Charge own NP by 30%") == "K:00601" and ic("Inflict Burn on all enemies") == "Burn")

    pg.click('#view-servants .toolbar [data-action="ws-new"]'); pg.wait_for_timeout(400)
    pg.click('[data-ws="blank"]'); pg.wait_for_timeout(200)
    pg.click('[data-ws="blank-cls"][data-v="Caster"]'); pg.click('[data-ws="blank-go"][data-r="5"]'); pg.wait_for_timeout(400)
    typ(pg, "#ws-name", "Orielle of the Last Light")
    pg.click(".ws-rail [data-i='5']"); pg.wait_for_timeout(300)
    check("an empty skill has no icon yet", src(pg, ".ws-skic .ic") == "" and pg.locator(".ws-skic .ic-add").count() == 1)
    typ(pg, '[data-wk="sk.0.name"]', "Charisma")
    check(f"called what NA calls a skill, it has that skill's ({src(pg, '.ws-skic .ic')})", src(pg, ".ws-skic .ic").endswith("skill_00300.png"))
    add_fx(pg, "own"); typ(pg, '[data-wk="sk.0.fx.0.txt"]', "Charge own NP by 30%")
    check("typing an effect changes the icon as you type", src(pg, ".ws-skic .ic").endswith("skill_00601.png"))
    typ(pg, '[data-wk="sk.0.fx.0.txt"]', "Grant yourself Evade for 1 turn")
    check("again, on the tab, the card and the preview too", all(src(pg, s).endswith("skill_00402.png") for s in [".ws-skic .ic", ".ws-tabic .ic", ".ws-csk .ic", ".ws-skpv .sk-ic"]))
    check("nothing about it is kept in the kit", "ic" not in K(pg)["sk"][0])
    pg.screenshot(path=f"{sp}/v078-workshop.png")
    # picking one by hand
    pg.click(".ws-skic"); pg.wait_for_timeout(250)
    check("pressing it opens the icon picker for the skill", pg.locator("#ic-pick").is_visible() and pg.locator("#ic-pick .ic-head b").inner_text() == "Icon for this skill" and not pg.locator('#ic-pick [data-ic="none"]').is_visible() and "Evade" in pg.locator('#ic-pick [data-ic="auto"]').inner_text())
    pg.screenshot(path=f"{sp}/v078-picker.png")
    pg.click(".ws-skic"); pg.wait_for_timeout(200); check("pressing it again closes it", not pg.locator("#ic-pick").is_visible())
    pg.click(".ws-skic"); pg.wait_for_timeout(200); pg.keyboard.press("Escape"); pg.wait_for_timeout(200)
    check("Escape closes the picker, not the Workshop", not pg.locator("#ic-pick").is_visible() and pg.locator(".ws-skic").count() == 1)
    pg.click(".ws-skic"); pg.wait_for_timeout(200); pg.click('.ic-grid [data-ic="K:00303"]'); pg.wait_for_timeout(500)
    check("your pick is kept", src(pg, ".ws-skic .ic").endswith("skill_00303.png") and K(pg)["sk"][0].get("ic") == "K:00303" and "Your pick" in pg.locator(".ws-skicf").inner_text())
    typ(pg, '[data-wk="sk.0.fx.0.txt"]', "Buster up 30%"); check("and stays while the effects change", src(pg, ".ws-skic .ic").endswith("skill_00303.png"))
    pg.click('.ws-sktabs [data-i="1"]'); pg.wait_for_timeout(200); add_fx(pg, "heal")
    check("the next skill has its own", src(pg, ".ws-skic .ic").endswith("skill_00600.png"))
    # 0.80.1: more than 10 effects, and more than 8 passives, are all kept
    pg.click('.ws-sktabs [data-i="2"]'); pg.wait_for_timeout(200)
    for i in range(13): add_fx(pg, "own"); pg.evaluate("([s, v]) => { const e = document.querySelector(s); e.value = v; e.dispatchEvent(new Event('input', {bubbles: true})); }", [f'[data-wk="sk.2.fx.{i}.txt"]', f"Effect number {i + 1} [Demerit]"])
    # on their page
    pg.click(".ws-rail [data-i='7']"); pg.wait_for_timeout(300); pg.click('[data-ws="save"]'); pg.wait_for_timeout(1500)
    pg.keyboard.press("Escape"); pg.wait_for_timeout(300)
    if not pg.locator("#dossier .skill .sk-ic").count():
        pg.get_by_text("Orielle of the Last Light").first.click(); pg.wait_for_timeout(900)
    srcs = pg.evaluate("Array.from(document.querySelectorAll('#dossier .skill .sk-ic')).map((i) => i.getAttribute('src').slice(-9))")
    check(f"their page shows them: your pick, then the automatic one ({srcs})", srcs[:2] == ["00303.png", "00600.png"])
    pg.screenshot(path=f"{sp}/v078-page.png")
    n = pg.evaluate("Array.from(document.querySelectorAll('#dossier .skill .effect .ln')).filter((l) => /Effect number/.test(l.textContent)).length")
    check(f"all 13 effects of the third skill are on their page ({n})", n == 13)
    pg.evaluate("document.querySelector('#dossier [data-action=\"ws-edit\"], #dossier [data-action^=\"ws-\"]').click()"); pg.wait_for_timeout(700)
    pg.click(".ws-rail [data-i='5']"); pg.wait_for_timeout(300); pg.click('.ws-sktabs [data-i="2"]'); pg.wait_for_timeout(300)
    check("and still there when the Workshop opens them again", pg.locator(".ws-fx").count() == 13 and pg.locator('[data-wk="sk.2.fx.12.txt"]').input_value() == "Effect number 13 [Demerit]")
    # back to automatic, on a phone
    ph = b.new_context(viewport={"width": 390, "height": 844}, has_touch=True, is_mobile=True); q = ph.new_page(); q.add_init_script(INIT); q.on("pageerror", lambda e: errs.append(str(e)))
    q.route("https://fonts.**", lambda r: r.abort()); q.route("https://api.atlasacademy.io/**", lambda r: r.fulfill(status=404, body="{}")); q.route("https://static.atlasacademy.io/**", lambda r: r.fulfill(path=f"{sp}/ph_face.png", content_type="image/png"))
    q.goto(SEEDED + "#servants"); q.wait_for_timeout(1200)
    q.evaluate("(k) => { k.sk[1].ic = 'constructor'; localStorage.setItem('spirit-origin-list:v1:workshop', JSON.stringify({k: k, step: 5})); }", pg.evaluate("(() => { const L = (o) => { if (!o || typeof o !== 'object') return null; if (o.kit && o.name === 'Orielle of the Last Light') return o.kit; for (const v of Object.values(o)) { const r = L(v); if (r) return r; } return null; }; for (const k of Object.keys(localStorage)) { try { const r = L(JSON.parse(localStorage.getItem(k))); if (r) return r; } catch (e) {} } return null; })()") or {"sk": [{"name": "A", "ic": "K:00303", "fx": [{"e": "own", "txt": "Buster up 30%"}]}, {"name": "B", "fx": [{"e": "heal", "tg": "a", "v": [1000, 3000]}]}, {}]})
    q.reload(); q.wait_for_timeout(1200)
    q.evaluate("document.querySelector('#view-servants .toolbar [data-action=\"ws-new\"]').click()"); q.wait_for_timeout(400)
    if q.locator('[data-ws="draft-go"]').count(): q.evaluate("document.querySelector('[data-ws=\"draft-go\"]').click()"); q.wait_for_timeout(400)
    q.evaluate("(document.querySelector(\".ws-rail [data-i='5']\") || {click() {}}).click()"); q.wait_for_timeout(400)
    q.screenshot(path=f"{sp}/v078-phone.png")
    check("on a phone: the pick, and nothing runs off the side", src(q, ".ws-skic .ic").endswith("skill_00303.png") and q.evaluate("document.querySelector('.ws-skhead').scrollWidth <= document.querySelector('.ws-skhead').clientWidth + 1"))
    q.evaluate("document.querySelector('.ws-skic').click()"); q.wait_for_timeout(300); q.evaluate("document.querySelector('#ic-pick [data-ic=\"auto\"]').click()"); q.wait_for_timeout(500)
    check("Automatic goes back to the effects' icon", src(q, ".ws-skic .ic").endswith("skill_00306.png") and "ic" not in K(q)["sk"][0])
    check("an icon it doesn't know is dropped", "ic" not in K(q)["sk"][1] and src(q, '.ws-tabic[data-n="1"] .ic').endswith("skill_00600.png"))
    b.close()
if errs: print("page errors:", errs[:3])
print(f"FAILED {len(fails)}: {fails} errors {errs[:2]}" if fails or errs else "all passed")
sys.exit(1 if fails or errs else 0)
