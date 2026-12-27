import os
# 0.85.0-beta: skills laid out as the F/GO wiki has them: icon and name, plain lines, then a table with the icons at its values
import sys
from playwright.sync_api import sync_playwright
sp = sys.argv[1]; URL = os.environ.get("FGI_URL") or "file://" + sp
errs, fails = [], []
def check(label, ok):
    print(("PASS " if ok else "FAIL ") + label)
    if not ok: fails.append(label)
INIT = "localStorage.setItem('spirit-origin-list:v1:intro','1');localStorage.setItem('spirit-origin-list:v1:news','9.9.9');"
OWN = "U:data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg=="
def page(b, w, h):
    pg = b.new_context(viewport={"width": w, "height": h}).new_page(); pg.add_init_script(INIT)
    pg.on("pageerror", lambda e: errs.append(str(e)))
    pg.route("https://fonts.**", lambda r: r.abort()); pg.route("https://api.atlasacademy.io/**", lambda r: r.fulfill(status=404, body="{}"))
    pg.route("https://static.atlasacademy.io/**", lambda r: r.fulfill(path=f"{sp}/{'ph_art.png' if 'CharaGraph' in r.request.url else 'ph_face.png'}", content_type="image/png"))
    pg.goto(f"{URL}/_seeded.html#servants"); pg.wait_for_timeout(1500)
    return pg
with sync_playwright() as p:
    b = p.chromium.launch(); pg = page(b, 1440, 900)
    lines = lambda s, t, info=None: pg.evaluate("([s, t, i]) => window.__fgiSkillIcon.lines(s, t, i)", [s, t, info])
    rows = lambda s, info: [r["k"] for r in pg.evaluate("([s, i]) => window.__fgiSkillIcon.rows(s, i)", [s, info])]

    # ---------- every NA skill ----------
    r = pg.evaluate("window.__fgiSkillIcon.naRows()")
    check(f"every NA skill gets the game's icons, for itself and each value ({r['n']} skills, {r['bad'][:5]})", r["n"] > 1000 and not r["bad"])

    # ---------- a servant's page ----------
    sk = pg.locator("#dossier .skill")
    check("three tables, open, each with its skill icon", sk.count() == 3 and pg.locator("#dossier .skill .lv-table").count() == 3 and pg.locator("#dossier .skill .sk-icell .sk-ic").count() == 3)
    # Cu Chulainn Alter's Protection from Arrows: Evade has no value, so its icon stays; DEF's is in the table
    got = pg.evaluate("Array.from(document.querySelectorAll('#dossier .skill .effect .ln')).map((l) => Array.from(l.childNodes).map((n) => n.nodeType === 3 ? n.textContent : '*').join(''))")
    check(f"only an effect without a value has its icon in the text ({got})", got == ["All enemies ATK down + *crit chance down (3t)", "*Self Evade (2 hits) + DEF up (3t)", "Self Guts (1 time, 5t)"])
    you = pg.evaluate("Array.from(document.querySelectorAll('#dossier .skill')).map((a) => { const l = a.querySelector('.lvl').textContent.replace(/\\D/g, ''), y = a.querySelector('th.you'); return l && y ? l === y.textContent : !l && !y; })")
    check(f"your level's column is marked ({you})", all(you))
    check("each table lines up with the icon above it", pg.evaluate("Array.from(document.querySelectorAll('#dossier .skill')).every((a) => Math.abs(a.querySelector('.sk-icell').getBoundingClientRect().right - a.querySelector('th.lab').getBoundingClientRect().right) < 2)"))
    pg.locator("#dossier .sk-sec").screenshot(path=f"{sp}/v085-page.png")

    # ---------- which icon goes where ----------
    info = {"name": "Test", "effect": "Increase own ATK for 3 turns.\nApply [Zonnebloem] status to party.\nIncrease NP Gauge.", "scales": [{"label": "NP +", "v1": 20, "v10": 30, "unit": "%"}, {"label": "ATK +", "v1": 10, "v10": 20, "unit": "%"}]}
    k = lambda t: t.lower().rstrip(".")
    a, z, n = info["effect"].split("\n")
    check(f"values find their own icons ({rows({'id': 't'}, info)})", rows({"id": "t"}, info)[0] == "NpCharge" and rows({"id": "t"}, info)[1])
    short = {"NP +": "NpCharge", "Stars +": "GainStars", "HP +": "Hpregen", "Buster +": "B:314", "Attack \u2212": "Attackdown", "vs. Dragon Damage +": "Specialpowerup", "NP Damage +": "Nppowerup"}
    got = {l: rows({"id": "t"}, {"scales": [{"label": l, "v1": 1, "v10": 2}]})[0] for l in short}
    check(f"the wiki's short names too ({[(l, x) for l, x in got.items() if x != short[l]]})", got == short)
    s = {"id": "t", "lineIcons": {k(a): "Curse", k(z): OWN}}
    check("a line's pick goes to its value, not beside the text", rows(s, info)[1] == "Curse" and "in-ic" not in lines(s, a, info))
    check("no icon there takes it off the value", rows({"id": "t", "lineIcons": {k(a): "none"}}, info)[1] == "")
    h = lines(s, z + "\nIf party has [Zonnebloem], charge NP.", info)
    check("a status with a picture of your own keeps it by its name, in every line", h.count(OWN[2:]) == 2 and h.count('">[Zonnebloem]') + h.count('async>[Zonnebloem]') + h.count('decoding="async">[Zonnebloem]') >= 2)
    h = lines(None, "Increases own attack on Forest, City, or Darkness Battlefield for 3 turns.\nCity girl increases ATK\nIncrease ATK when on a [Sunlight] field")
    check("battlefields have theirs in the sentence, other words don't", [x in h for x in ("bufficon_355", "bufficon_407", "bufficon_412", "bufficon_352")] == [True] * 4 and h.count("<img") == 4)
    check("text is still escaped", "<b>" not in lines(None, "On [Forest] <b>field</b>"))
    lab = lambda t: pg.evaluate("(t) => window.__fgiSkillIcon.label(t)", t)
    got = [lab(x) for x in ("Buster Up", "STR Up vs. Dragon", "Critical Up", "DEF Down", "Buster +", "ATK Up (60% chance)", "Damage Cut", "Cooldown")]
    check(f"values are named as on the wiki ({got})", got == ["Buster +", "vs. Dragon Damage +", "Critical Damage +", "DEF \u2212", "Buster +", "ATK + (60% chance)", "Damage Cut", "Skill Cooldown \u2212"])

    # ---------- the wiki's own examples, from Noyr: what stays in the text ----------
    left = lambda t, r: [[x[1] for x in l] for l in pg.evaluate("(i) => window.__fgiSkillIcon.left(i)", {"effect": t, "scales": [{"label": x, "v1": 1, "v10": 2} for x in r]})]
    got = left("Grants self Infinite Growth Regeneration buff for 10 turns. (Unstackable)\n(Infinite Growth:\nGrants self Growth buff every turn for 10 turns.\n<Growth: Increases own Max HP permanently, Max: 10 stacks.>\nGrants self NP Damage Resistance Up - Growth buff every turn for 10 turns.\n<NP Damage Resistance Up - Growth: Increases own NP damage resistance by 8% permanently, Max: 10 stacks.>)\nIncreases own buff removal resistance for 1 time, 10 turns.\nCharges own NP gauge.", ["Max HP +", "Buff Removal Resistance +", "NP +"])
    check(f"Kingprotea ({got})", got == [["B:343"], [], [], [], [], ["Npdamageresup"], [], []])
    ciel = "Increases own Arts performance for 3 turns.\nIncreases own Buster performance for 3 turns.\nGrants self Debuff-On-Attack buff for 3 turns.\n(When attacking with Arts Cards:\nInflicts Healing Received Down by 20% for 3 turns to one enemy.\n30% Chance to reduce their NP gauge by 1.\nRemoves their Guts status.)\nGrants self Buff-On-Attack buff for 3 turns.\n(Charges own NP gauge by 10% when attacking with Buster Cards.)\nGrants self Critical Damage Up which activates if own HP is 50% or higher for 3 turns."
    got = left(ciel, ["Arts +", "Buster +", "Critical Damage +"])
    check(f"Ciel ({got})", got == [[], [], ["Debuffatk"], [], ["B:527"], ["NpChargeDrain"], ["BuffRemoval"], ["B:333"], ["NpCharge"], []])
    n = lambda t: lines({"id": "t"}, t).count("in-ic")
    check("the card and the buff taken off are shown in the sentence", n("(When attacking with Arts Cards:") == 1 and n("Removes their Guts status.)") == 2)
    got = left("Increases one ally's Buster performance for 1 turn.\nGrants them NP Damage Up Boost for 1 turn.\n(NP Damage Up Boost: Temporarily multiplies the value of NP Damage Up, Unstackable.)\n500% Chance to grant them delayed debuff for 1 time. (Treated as buff, Ignores Debuff Resistance and Immunity, Unstackable.) [Demerit]\n(At the end of turn, grants them the effects below:\n1000% Chance to remove their Protagonist Correction buffs.\n500% Chance to grant them Eternal-Sleep debuff.\n<Eternal-Sleep: Similar to Stun, unlike Stun this status will ignore Debuff Resistance and Immunity, and affected target would be unable to be selected as Sacrifice.>\n500% Chance to draw attention of all enemies to them by 300% for 3 turns.\n500% Chance to seal their Order Change.)", ["Buster +", "NP Damage Up Boost +"])
    check(f"Oberon ({got})", got == [[], [], [], ["DelayedDebuff"], [], ["BuffRemoval"], ["Eternalsleep"], [], ["Enemyfocus"], ["Orderchangeseal"]])
    check("and what his lines only mention", n("Treated as buff, Ignores Debuff Resistance and Immunity") >= 2 and n("<Eternal-Sleep: Similar to Stun, this status will ignore Debuff Resistance and Immunity, and be unable to be selected as Sacrifice.>") == 3)

    got = left('Apply a state that "removes Buffs & apply [Eternal Slumber] <nullify Resistance, unable to select Sacrifice, unable to Order Change> & apply Target Focus (3 turns) (1 time)" for a single ally <nullify Resistance> [Demerit]\nApply a state that "increase NP Gauge when attacking with Buster Card for yourself" (3 times, 3 turns)', ["Buster Up"])
    check(f"the same in the game's own words, several to a line ({got})", got == [["BuffRemoval", "Eternalsleep", "Enemyfocus"], ["B:333", "NpCharge"]])

    # Noyr's Van Gogh, Natsuha and Tenochtitlan: a value's name can start with what it counts
    curse = "500% Chance to inflict Curse with 500 damage to yourself for 5 turns [Demerit]"
    got = left("Increase all allies' ATK (3 turns)\n" + "\n".join([curse] * 3) + "\nChance to remove 1 Guts from all enemies per Curse stack", ["ATK Up", "1 Curse Guts Removal Chance+"])
    check(f"a value that only mentions Curse doesn't take the Curses' icons ({got})", got == [[], ["Curse"], ["Curse"], ["Curse"], []])
    short = {"1 Curse Guts Removal Chance+": "BuffRemoval", "1 Attack DEF+": "Defenseup", "1 Attack Max HP+": "Maxhpup", "1 Waterside NP Strength+": "Nppowerup", "Forest or City Attack+": "Powerup", "Curse Buster Crit+": "Critdmgup", "Curse Damage-": "Curse", "Crit Res-": "Critdmgresdown", "Absorption+": "Starrateresup", "NP Regen+": "Npgainturn"}
    got = {l: rows({"id": "t"}, {"scales": [{"label": l, "v1": 1, "v10": 2}]})[0] for l in short}
    check(f"and it gets the icon of what it raises ({[(l, x) for l, x in got.items() if x != short[l]]})", got == short)
    got = left("Charge all allies' NP gauge\nCharge your NP gauge by 10%.\nIncrease Buff Removal Resist (3 turns)", ["NP Charge", "Buff Removal Resist Up"])
    check(f"a fixed amount of its own isn't in the table ({got})", got == [[], ["NpCharge"], []])

    # ---------- (0.86.0) every servant, held against the game's own icons ----------
    WANT = {
        "Apply [Fear] Immune & [Charm] Immune for yourself": ["Debuffimmune"],
        "Apply Poison, Curse Immune to yourself": ["Debuffimmune"],
        "Apply Nullify Death (3 turns) for all allies with [Blessing of Kur]": ["Instakillimmunity"],
        "Greatly increase Charm Resistance for yourself": ["Removalresistup"],
        "Increase incoming Critical Resistance (3 turns) for all allies": ["Critchanceresup"],
        "Increase Buster Card C. Star Drop Rate for yourself": ["Stargainup"],
        "Negate DEF disadvantage due to Class Affinity for all allies (3 turns)": ["ClassOverwriteAdvantageSaber"],
        "Apply [Evil] to all allies excluding yourself (3 turns)": ["B:520"],
        "Apply [Roman] trait to all enemies (5 turns)": ["B:360"],
        "Inflict Pigify <Special Stun> (certain special enemies are immune) (1 turn) to a single enemy": ["Pig"],
        'Inflict [Confusion] (low chance of Skill Seal each turn) (3 turns) to all enemies': ["B:525"],
        "Decrease Charge and gain NP corresponding to the amount decreased for all enemies": ["NpChargeDrain", "NpCharge"],
        'Apply "a state that increases NP Gauge for yourself when damaged" (5 times, 3 turns) for yourself': ["B:331", "NpCharge"],
        'Apply a state that "increases ATK (3 turns) for all allies when Guts is activated" (3 turns) for yourself': ["B:365", "Powerup"],
        'Apply "gain C. Stars when defeated" (3 turns) state for yourself': ["B:350", "GainStars"],
        'Apply a state that "decreases ATK (1 turn) & decreases Critical Rate (1 turn) for all enemies each turn" (3 turns) for yourself': ["B:343", "Attackdown", "Critchndown"],
        'Apply "a state that inflicts Curse (5 turns) to a single enemy during Quick attacks" (3 turns) for yourself': ["Debuffatk", "Curse"],
        "Inflict Stun after 1 turn [Demerit] to yourself": ["B:525", "Stunstatus"],
        "Increase the amount of NP you gain when damaged": ["NPGainUpDmg"],
        "[Usable only when your NP Gauge is 30% or higher] Apply Special Attack [Super Giant] (3 turns) for yourself": ["Specialpowerup"],
        "At the end of 3rd turn, inflicts Death to self  (Ignores Guts) [Treated as buff]": ["B:525", "Instapowerup"],
        "Self: Pre-Damage Bonus Effect with Attack (3 turns)": ["B:333"],
    }
    got = {t: left(t, [])[0] for t in WANT}
    check(f"what an effect does, and what sets it off ({[(t, x) for t, x in got.items() if x != WANT[t]]})", got == WANT)
    kits = pg.evaluate("window.__fgiSkillIcon.all()"); bare = [k[1:4] for k in kits if k[2] != "ps" and k[4] and not any(r[1] for r in k[5]) and "in-ic" not in k[6]]
    check(f"no skill or Noble Phantasm of an NA servant is without icons ({len(kits)}, {bare[:12]})", len(kits) > 3000 and not bare)

    # ---------- (0.86.1) statuses of your own, and what a line only counts or needs ----------
    OWN2 = OWN.replace("DUlEQVR4", "DUlEQVR5").replace("NkM9QD", "NkM9QE")
    mark = lambda h: h.replace(f'src="{OWN[2:]}"', "@1").replace(f'src="{OWN2[2:]}"', "@2")
    let = "500% Chance to grant [Lethargy] status to an ally when using Noble Phantasm for 3 turns [Demerit]"
    s = {"id": "t", "lineIcons": {k(let): OWN, "removes own [zonnebloem] status": OWN2, "option 2: grants party [zonnebloem] status for 3 turns": OWN, "grant yourself daybreak (1 time, 5 turns), grants the following effects below": OWN}}
    h = mark(lines(s, "- " + let + "\n(When activated, 500% Chance to inflict Sleep for 3 turns [Demerit]"))
    check("a status of your own has its picture and not Sleep's, also with a dash in front", h.count("in-ic") == 2 and h.count("@1") == 1 and h.index("@1") < h.index("[Lethargy]") < h.index("When activated"))
    h = mark(lines(s, "Option 2: Grants party [Zonnebloem] status for 3 turns)\nWhen party has [Zonnebloem] status:")); g = mark(lines(s, "When self has [Zonnebloem] status, charges NP\nRemoves own [Zonnebloem] status"))
    check("each skill set keeps its own picture for the same name", (h.count("@1"), h.count("@2"), g.count("@1"), g.count("@2")) == (2, 0, 0, 2))
    h = mark(lines(s, "Grant yourself Daybreak (1 time, 5 turns), grants the following effects below:\nIncrease NP Gauge when you have Daybreak\nATK up at daybreak"))
    check("a name without brackets too, where it's written as one", h.count("@1") == 2)
    ics = lambda t: pg.evaluate("(h) => { const d = document.createElement('div'); d.innerHTML = h; return Array.from(d.querySelectorAll('.in-ic')).map((i) => (i.nextSibling ? i.nextSibling.textContent : '').trim().split(/[ \\])]/)[0]); }", lines({"id": "t"}, t, {"scales": [{"label": "NP Strength Up", "v1": 1, "v10": 2}, {"label": "ATK Up", "v1": 1, "v10": 2}]}))
    WANT = {"Increase all allies' NP strength based on the number of Curse stacks on enemy [Unstackable above 5 stacks]": ["Curse"], "Increase ATK (3 turns) for all allies with [Guts]": ["[Guts"],
            "Increases own ATK against [Cursed] enemies": ["Increases", "[Cursed"], "Remove Evade or Invincible from one enemy": ["Remove", "Evade", "Invincible"], "Cannot remove Evade or Invincible": ["Cannot", "Evade", "Invincible"],
            "Grant yourself Evade (stackable with Guts states)": ["Grant"]}
    got = {t: ics(t) for t in WANT}
    check(f"what a line counts, needs or takes off ({[(t, x) for t, x in got.items() if x != WANT[t]]})", got == WANT)
    WANT = {"Party's Command Cards will not appear except for an ally for 3 turns.": ["B:555"], "Party's Command Cards will not appear except self for 1 time, 1 turn.": ["B:555"], "Randomly deals 5 new Command Cards.": ["B:366"], "Redistribute Command Cards": ["B:366"],
            "(This will reset the deck so it becomes the first turn of a new command card cycle.)": [], "Locks the set of dealt Command Cards for 3 turns. [Same cards throughout the skill duration.]": ["B:1022"],
            "Changes all own Command Cards' type to Buster for 1 turn.": ["B:366"], "Selects own NP Command Card's type between Arts or Buster for 1 turn.": ["Npcardtypechange"],
            "Selects and changes own NP Command Card's type between Quick, Arts or Buster for 3 turns.": ["Npcardtypechange"]}
    got = {t: left(t, ["Buster+", "NP Damage+"])[0] for t in WANT}
    check(f"what's done to the Command Cards themselves ({[(t, x) for t, x in got.items() if x != WANT[t]]})", got == WANT)
    check("Quick resistance down and Buster resistance up have their own icons", [left(t, [])[0] for t in ("Decreases all enemies' Quick resistance by 20% for 3 turns.", "Slightly increase Buster ATK Resist for yourself")] == [["B:539"], ["B:347"]])
    check("being attacked isn't attacking", left("Increases own defense when taking attack for 3 turns.", [])[0] == ["B:331", "Defenseup"])
    pg.click('[data-action="sk-icons"][data-sec="sk"]'); pg.wait_for_timeout(300); sid = pg.locator("#dossier .ln-ic").first.get_attribute("data-sid"); pg.click('[data-action="sk-icons"][data-sec="sk"]')
    pg.evaluate("(k) => localStorage.setItem('spirit-origin-list:v1:myicons', JSON.stringify([{k: k, n: 'twisted-logic'}]))", OWN)
    t = "Grants self [Twisted Logic] status for 3 turns"
    check("a picture in your list goes with the status it's named after, on your own servants", lines({"id": sid}, t).count(OWN[2:]) == 1 and lines({"id": "t"}, t).count(OWN[2:]) == 0)
    pg.evaluate("localStorage.removeItem('spirit-origin-list:v1:myicons')")

    # ---------- Noble Phantasms and passives, by the same rules ----------
    r = pg.evaluate("window.__fgiSkillIcon.naNps()")
    check(f"every NA Noble Phantasm's values get the game's icons ({r['n']}, {r['bad'][:5]}, none: {r['none'][:5]})", r["n"] > 400 and not r["bad"] and not r["none"])
    r = pg.evaluate("window.__fgiSkillIcon.naPs()")
    check(f"every NA passive has the game's icon ({r['n']}, {r['bad'][:5]})", r["n"] > 900 and not r["bad"])
    row = lambda l, *v: {"label": l, "vals": list(v)}
    V = {"effect": "Deal heavy damage to all enemies.\nInflict Sleep (1 turn) to all enemies.\nIncrease own DEF.", "oc": "High chance to Stun (1 turn).", "rows": [row("Damage +", "300%", "400%", "450%", "475%", "500%"), row("DEF +", "20%", "20%", "20%", "20%", "20%")], "ocRows": [row("Stun chance", "50%", "60%", "70%", "80%", "90%")]}
    r = pg.evaluate("(V) => window.__fgiSkillIcon.np({id: 't'}, V)", V); ln = r["effect"].split('<span class="ln">')[1:]
    check(f"an effect with a row on screen has its icon there, the others in the text ({r})", all(r["r"]) and r["o"][0] and ["in-ic" in x for x in ln] == [False, True, False] and "in-ic" not in r["oc"])
    r = pg.evaluate("(V) => window.__fgiSkillIcon.np({id: 't', lineIcons: {'high chance to stun (1 turn)': 'Pig'}}, V)", V)
    check(f"a pick on a line shows at its value ({r['o']})", r["o"] == ["Pig"])
    g = lambda t: pg.evaluate("(t) => window.__fgiSkillIcon.line(t)", t)
    check("a lower Buff Success Rate isn't shown as a higher one", g("Decrease Buff Success Rate for all enemies") == "B:506" and g("Increase your Debuff Success Rate") == g("Increase Buff Success Rate") == "Statusup")
    check("the page's NP table: icons at the values, no buttons", pg.locator("#dossier .npt .ln-ic").count() == 0 and pg.locator("#dossier .npt th.lab .ic").count() >= 1)
    pg.click('#dossier [data-action="sk-icons"][data-sec="np"]'); pg.wait_for_timeout(300)
    check("Change icons there is for the Noble Phantasm alone", pg.locator("#dossier .npt .ln-ic").count() >= 1 and pg.locator("#dossier .skill .ln-ic").count() == 0)
    pg.click('#dossier [data-action="sk-icons"][data-sec="np"]'); pg.wait_for_timeout(300)
    # Noyr: "if something's just valued the same throughout all levels, just make it one column"
    pg.click('#dossier [data-action="np-edit"]'); pg.wait_for_timeout(300)
    pg.click('#dossier [data-action="np-row-add"][data-kind="r"]'); pg.wait_for_timeout(300)
    tr = pg.locator('#dossier .npt tr:has([data-np^="r:"])').last; ce = tr.locator(".ce")
    for n, v in enumerate(["Charge drain"] + ["1"] * 5): ce.nth(n).fill(v)
    boxes = tr.locator("td").count()
    pg.click('#dossier [data-action="np-edit"]'); pg.wait_for_timeout(400)
    tr = pg.locator("#dossier .npt tr", has_text="Charge drain"); td = tr.locator("td")
    check("an NP value that never changes: five boxes to edit, one wide cell to read", boxes == 5 and td.count() == 1 and td.get_attribute("colspan") == "5" and td.inner_text() == "1" and tr.locator(".ic").count() == 1)
    check("the ones that change keep their five", pg.locator("#dossier .npt tr", has_text="Damage").locator("td:not([colspan])").count() >= 5)
    pg.click('#dossier [data-action="ps-add"]'); pg.wait_for_timeout(300)
    c = pg.locator("#dossier .ps-row.editing .ce"); c.nth(0).fill("Riding B"); c.nth(2).fill("Increase Quick Card effectiveness\nApply Evade"); pg.click('#dossier [data-action="ps-edit"]'); pg.wait_for_timeout(500)
    check("a roster servant's passive gets its icon by itself, and keeps its lines' icons", pg.locator("#dossier .ps-row .ps-n .ps-ic").count() == 1 and pg.locator("#dossier .ps-row .effect .in-ic").count() == 2)

    # ---------- changing one ----------
    pg.evaluate("document.querySelector('#list [data-id=\"oberon\"]').click()"); pg.wait_for_timeout(900)
    pg.click('[data-action="sk-icons"][data-sec="sk"]'); pg.wait_for_timeout(300)
    check("Change icons brings the buttons back", pg.locator("#dossier .skill .effect .ln-ic").count() == pg.locator("#dossier .skill .effect .ln").count() > 0)
    was = pg.locator("#dossier .skill .lv-table").all_inner_texts()
    pg.locator("#dossier .skill .effect .ln-ic").first.click(); pg.wait_for_timeout(300); pg.click('.ic-grid button[data-ic="Pig"]'); pg.wait_for_timeout(500)
    check("a pick shows", pg.locator("#dossier .skill .effect .ln-ic.mine").count() == 1)
    pg.click('[data-action="sk-icons"][data-sec="sk"]'); pg.wait_for_timeout(300)
    check("done: plain text again, the numbers as they were", pg.locator("#dossier .skill .ln-ic").count() == 0 and pg.locator("#dossier .skill .lv-table").all_inner_texts() == was)

    # ---------- a phone ----------
    m = page(b, 390, 844); m.evaluate("document.querySelector('#list [data-id=\"oberon\"]').click()"); m.wait_for_timeout(1200)
    check("a phone's page doesn't scroll sideways, the table does", m.evaluate("document.documentElement.scrollWidth") <= 390 and m.evaluate("(() => { const s = document.querySelector('#dossier .skill .lv-scroll'); return s.scrollWidth > s.clientWidth; })()"))
    vis = m.evaluate("Array.from(document.querySelectorAll('#dossier .skill .lv-scroll')).every((s) => { const y = s.querySelector('th.you'); if (!y) return true; const r = y.getBoundingClientRect(), b = s.getBoundingClientRect(), l = s.querySelector('th.lab').getBoundingClientRect(); return r.left >= l.right - 1 && r.right <= b.right + 1; })")
    check("and it opens at your level, with the names in view", vis)
    m.locator("#dossier .sk-sec").screenshot(path=f"{sp}/v085-phone.png")
    b.close()
print("errors:", errs)
print("FAILED:" if fails else "ALL PASS", fails or "")
sys.exit(1 if fails or errs else 0)
