import os
# 0.90.0-beta: the servant page's order in every look, what its new parts say, and Paper's top (the picture as wide as in the others).
import sys
from playwright.sync_api import sync_playwright
sp = sys.argv[1]; URL = os.environ.get("FGI_URL") or "file://" + sp
errs, fails = [], []
def check(label, ok):
    print(("PASS " if ok else "FAIL ") + label)
    if not ok: fails.append(label)
WANT = [".sp-info", ".sk-sec", ".ps-sec", ".ap-sec", ".np-sec", ".mt-asc", ".mt-skill", ".pl-sec", ".sp-bondsec", ".iq-sec", ".sp-avail", ".cc-sec", ".tr-sec", ".tm-sec", ".nt-sec"]
LOOKS = """(want) => { const d = document.getElementById('dossier'), all = [...d.querySelectorAll('.d-sec')], q = (s) => d.querySelector(s), box = (s) => q(s).getBoundingClientRect();
  return {order: want.map((s) => all.indexOf(q(s))), art: Math.round(box('.art-frame').width), over: d.scrollWidth - d.clientWidth, left: box('.sp-info').left < box('.art-frame').left, stars: box('.d-head .stars').right > box('.d-head h2').right,
    tabs: box('.stage-list').top < box('.art-frame').top, twice: want.filter((s) => d.querySelectorAll(s).length !== 1), sh: [...d.querySelectorAll('.sp-hits li')].map((x) => x.textContent.replace(/\\s+/g, ' ').trim())}; }"""
def facts(pg): return pg.evaluate("Object.fromEntries([...document.querySelectorAll('#dossier .sp-f')].map((x) => [x.querySelector('dt').textContent, x.querySelector('dd').textContent.trim()]))")
def page(b, look="beta", layout="modern", w=1280, h=800, region="na"):
    ctx = b.new_context(viewport={"width": w, "height": h}, color_scheme="light", has_touch=w < 900, reduced_motion="reduce"); pg = ctx.new_page()
    pg.add_init_script("""const P='spirit-origin-list:v1:';for (const [k, v] of Object.entries({intro:'1',news:'9.9.9',theme:'light',ui:JSON.stringify({look:'%s'}),layout:'%s'})) localStorage.setItem(P + k, v);""" % (look, layout))
    pg.on("pageerror", lambda e: errs.append(str(e)))
    pg.route("https://fonts.**", lambda r: r.abort()); pg.route("https://api.atlasacademy.io/**", lambda r: r.fulfill(status=404, body="{}"))
    pg.route("https://static.atlasacademy.io/**", lambda r: r.fulfill(path=f"{sp}/ph_face.png", content_type="image/png"))
    pg.goto(f"{URL}/_seeded.html#servants"); pg.wait_for_timeout(1500)
    pg.evaluate("[...document.querySelectorAll('#list .row[data-id]')].find((x) => x.textContent.includes('Lady Avalon')).click()"); pg.wait_for_selector("#dossier.open .sp-info"); pg.wait_for_timeout(900)
    return pg
with sync_playwright() as p:
    b = p.chromium.launch(); art = {}
    for look, layout, w in [("beta", "modern", 1280), ("paper", "modern", 1280), ("classic", "modern", 1280), ("beta", "compact", 1280), ("paper", "compact", 1280), ("classic", "compact", 1280), ("paper", "modern", 390), ("beta", "compact", 390)]:
        pg = page(b, look, layout, w); r = pg.evaluate(LOOKS, WANT); art[look, layout, w] = r["art"]
        check(f"{look}, {layout}, {w}px: Noyr's order, nothing twice, nothing wider than the page ({r['order']}, {r['twice']}, {r['over']})", r["order"] == sorted(r["order"]) and min(r["order"]) >= 0 and not r["twice"] and r["over"] <= 0)
        if look == "paper" and w > 900: check(f"Paper, {layout}: facts left, picture right, stars right, stages above the picture", r["left"] and r["stars"] and r["tabs"])
        if (look, layout, w) == ("beta", "modern", 1280):
            f = facts(pg)
            check(f"Servant info has the game's numbers ({f})", f.get("ID") == "353" and f.get("ATK") == "1,786/11,556" and f.get("Lv 100 Grail ATK") == "12,650" and f.get("Lv 120 Grail HP") == "17,796" and f.get("Voice actor") == "Ayako Kawasumi" and f.get("Growth curve") == "Semi S" and "Humanoid" in f.get("Basic traits", ""))
            # hovering ATK or HP, the Grail rows too, fades in what it is with Fou
            fou = "[...document.querySelectorAll('#dossier .has-fou')].map((x) => [x.querySelector('dt').textContent, [...x.querySelectorAll('.sp-fou > *')].map((y) => y.textContent).join(' ')])"
            shown = "[...document.querySelectorAll('#dossier .sp-fou')].map((x) => getComputedStyle(x).visibility === 'visible')"
            r1 = pg.evaluate(fou); pg.mouse.move(2, 2); pg.wait_for_timeout(300); off = pg.evaluate(shown); pg.locator("#dossier .has-fou").nth(2).hover(); pg.wait_for_timeout(400); on = pg.evaluate(shown)
            check(f"ATK and HP with 1,000 and 2,000 Fou, one row at a time on hover ({r1}, {on})", len(r1) == 6 and r1[0] == ["ATK", "Lv 90 with Fou +1,00012,556 +2,00013,556"] and r1[2] == ["Lv 100 Grail ATK", "Lv 100 with Fou +1,00013,650 +2,00014,650"] and not any(off) and on == [False, False, True, False, False, False])
            lib = pg.evaluate("[document.querySelector('#dossier .sp-lib a').href, document.querySelector('.side-sis').href, [...document.querySelectorAll('.site-foot a')].filter((a) => /librorum/.test(a.href)).length]")
            check(f"the way to Fate/Grand Librorum: their page there, and the site in the menu and the footer ({lib})", lib == ["https://fategrandindex.com/librorum/#/servant/353", "https://fategrandindex.com/librorum/", 1])
            check(f"the hits of every card ({r['sh']})", [x[-1] for x in r["sh"]] == list("4345"))
            st = pg.evaluate("[...document.querySelectorAll('.sp-params > div')].map((x) => [x.querySelector('dt').textContent, x.querySelector('dd').textContent, x.querySelectorAll('.on').length])")
            check(f"Stats: a bar for each rank ({st})", st[0] == ["Strength", "E", 1] and st[2] == ["Agility", "C", 3] and st[3] == ["Mana", "A++", 5] and len(st) == 6)
            m = pg.evaluate("[document.querySelectorAll('.mt-asc li').length, document.querySelectorAll('.mt-skill > .sp-ml-list li').length, document.querySelectorAll('.mt-asc li.done').length, document.querySelectorAll('.sp-ap li').length]")
            check(f"materials for 4 ascensions, 9 skill levels and 9 append levels, the past ones done ({m})", m == [4, 9, 4, 9])
            bond = pg.evaluate("[document.querySelectorAll('.sp-bond > li').length, document.querySelector('.sp-bond > li:nth-child(6)').textContent.replace(/\\s+/g, ' '), document.querySelector('.sp-bce').textContent, !!document.querySelector('.sp-bondsec .bc')]")
            check(f"Bond Level: 15 levels with points and rewards, the Bond CE in words, the calculator inside ({bond})", bond[0] == 15 and "150,000" in bond[1] and "200,000" in bond[1] and "The Color White I Saw That Summer" in bond[2] and "Lady Avalon (Pretender)" in bond[2] and bond[3])
            was = pg.evaluate("document.querySelectorAll('.sp-bond > li.got').length"); pg.evaluate("document.querySelector('#dossier [data-action=\"bump\"][data-f=\"bond\"][data-d=\"1\"]').click()"); pg.wait_for_timeout(500)
            check("a bond level more lights one more", pg.evaluate("document.querySelectorAll('.sp-bond > li.got').length") == was + 1)
            av = pg.evaluate("[...document.querySelectorAll('.sp-av li')].map((x) => x.textContent)")
            check(f"Availability lists their summons ({len(av)})", any("Arctic Summer World!" in x for x in av))
            pg.click('[data-sp-go=".sp-avail"]'); pg.wait_for_timeout(500)
            check("a link in the strip goes to its part", pg.evaluate("(() => { const r = document.querySelector('.sp-avail').getBoundingClientRect(); return r.top < innerHeight && r.bottom > 0; })()"))
            # a servant the game doesn't have: their page has what's known and leaves out the rest
            pg.evaluate("location.hash = '#servants'"); pg.wait_for_timeout(500); pg.click('#view-servants .toolbar [data-action="ws-new"]'); pg.wait_for_timeout(400); pg.click('[data-ws="dice"]'); pg.wait_for_timeout(500)
            pg.click(".ws-rail [data-i='1']"); pg.wait_for_timeout(250); pg.fill("#ws-name", "Nobody Anyone Knows"); pg.wait_for_timeout(300); pg.click(".ws-rail [data-i='8']"); pg.wait_for_timeout(250); pg.click('[data-ws="save"]'); pg.wait_for_timeout(1200)
            pg.evaluate("location.hash = '#servants'"); pg.wait_for_timeout(500); pg.evaluate("[...document.querySelectorAll('#list .row[data-id]')].find((x) => x.textContent.includes('Nobody Anyone')).click()"); pg.wait_for_timeout(900)
            n = pg.evaluate("""(() => { const d = document.getElementById('dossier'); return [d.querySelector('h2').textContent, d.querySelectorAll('.sp-info').length, d.querySelectorAll('.mt-asc, .sp-avail, .sp-stats').length, /undefined|NaN/.test(d.textContent)]; })()""")
            check(f"a servant of your own: the usual numbers, and no materials or summons ({n})", n[0].startswith("Nobody Anyone Knows") and n[1] == 1 and n[2] == 0 and not n[3] and not pg.locator("#dossier .sp-lib").count())
        pg.context.close()
    # 0.96.0: what you have of each material, under what a step takes
    for w in (1280, 390):
        pg = page(b, w=w, h=844)
        for i in range(40):
            pg.evaluate("(i) => document.querySelectorAll('#list .row[data-id]')[i].click()", i); pg.wait_for_timeout(250)
            if pg.evaluate("document.querySelectorAll('#dossier .mt-asc [data-sp-k]').length") > 5: break
        HV = """() => { const d = document.getElementById('dossier'), l = [...d.querySelectorAll('.mt-asc [data-sp-k]')];
          return {n: l.length, hv: d.querySelectorAll('.sp-item.hv').length, done: d.querySelectorAll('li.done [data-sp-k]').length, k: l[0].dataset.spK, need: +l[0].dataset.spN, qp: +l.find((x) => x.dataset.spK === 'qp').dataset.spN,
            t: l[0].querySelector('b').textContent, ok: l[0].classList.contains('ok'), tip: l[0].title, q: l.find((x) => x.dataset.spK === 'qp').querySelector('b').textContent, over: d.scrollWidth - d.clientWidth,
            pl: [...d.querySelectorAll('.pl-sec input[data-ev-have="qp"]')].map((x) => x.value)}; }"""
        r = pg.evaluate(HV); check(f"{w}px: with nothing filled in, only the cost ({r})", r["n"] > 5 and r["hv"] == 0 and r["done"] == 0 and "/" not in r["t"])
        def typed(k, v):
            pg.evaluate("location.hash = '#materials'"); pg.wait_for_timeout(500); x = pg.locator(f'#materials input[data-mat="{k}"]').first; x.focus(); x.fill(str(v)); pg.wait_for_timeout(150)
            pg.evaluate("location.hash = '#servants'"); pg.wait_for_timeout(500)
            if w < 900: pg.evaluate("(i) => document.querySelectorAll('#list .row[data-id]')[i].click()", i); pg.wait_for_timeout(300)  # (a phone goes back to the list; wide, the servant stays open)
            return pg.evaluate(HV)
        r = typed(r["k"], r["need"] - 1); check(f"{w}px: one short, typed on the Materials page ({r['t']}, {r['tip']})", r["t"] == f"{r['need'] - 1}/{r['need']}" and not r["ok"] and "1 short" in r["tip"] and r["hv"] > 5)
        r = typed(r["k"], r["need"]); check(f"{w}px: enough gets its tick ({r['t']})", r["t"] == f"{r['need']}/{r['need']} enough" and r["ok"])
        # 0.97.0: the skill materials for all three skills: once for every skill that isn't past the step, and kept after a reload
        SK = """() => { const d = document.getElementById('dossier'); return {li: [...d.querySelectorAll('.mt-skill > .sp-ml-list > li')].map((l) => ({n: [...l.querySelectorAll('.sp-item')].map((x) => +x.title.replace(/^.*: (you have .* of )?([\\d,]+).*$/, '$2').replace(/,/g, '')), done: l.classList.contains('done'), t: l.querySelector('small').textContent})),
          on: d.querySelector('.sp-all3 [aria-pressed="true"]').textContent, h: d.querySelector('.mt-skill h3 small').textContent, over: d.scrollWidth - d.clientWidth, y: d.querySelector('.mt-skill').getBoundingClientRect().top}; }"""
        pg.evaluate("document.querySelector('#dossier .mt-skill').scrollIntoView()"); pg.wait_for_timeout(300)
        one = pg.evaluate(SK); pg.click('#dossier [data-action="sp-all3"][data-v="1"]'); pg.wait_for_timeout(400); all3 = pg.evaluate(SK); times = [3 if x["done"] else 3 - int((x["t"] or "0")[0]) for x in one["li"]]
        check(f"{w}px: the skill materials for all three, less the skills already past a step ({times}, {all3['li'][:2]}, {all3['h']})", one["on"] == "One skill" and all3["on"] == "All 3 skills" and len(times) == 9 and any(not x["done"] for x in one["li"]) and all(b["n"] == [v * t for v in a["n"]] for a, b, t in zip(one["li"], all3["li"], times)))
        check(f"{w}px: the page stays where it was, and nothing is wider ({one['y']}, {all3['y']}, {all3['over']})", abs(one["y"] - all3["y"]) < 40 and all3["over"] <= 0)
        pg.screenshot(path=f"{sp}/all3_{w}.png")
        r = typed("qp", r["qp"] - 1); check(f"{w}px: QP one short isn't rounded up to enough ({r['q']})", "enough" not in r["q"] and r["q"].split("/")[0] != r["q"].split("/")[1])
        r = typed("qp", 2123456789); check(f"{w}px: plenty of QP, in short, and nothing wider than the page ({r['q']}, {r['over']}, {r['pl']})", r["q"].startswith("2.12B/") and r["over"] <= 0 and all(x == "2123456789" for x in r["pl"]))
        pg.evaluate("document.querySelector('#dossier .mt-asc').scrollIntoView()"); pg.wait_for_timeout(300); pg.screenshot(path=f"{sp}/have_{w}.png"); pg.context.close()
    # Past Chaldea's page says the same: every fact of hers, the hits and the parameters as on your own page
    for look, w in (("beta", 1280), ("paper", 390)):
        pg = page(b, look, "modern", w); OWN = """(q) => { const d = document.querySelector(q), t = (s) => [...d.querySelectorAll(s)].map((x) => x.textContent.replace(/\\s+/g, ' ').trim()); return {f: t('.sp-f:not(.tags)'), tr: t('.sp-f.tags .tr-tag').sort(), h: t('.sp-hits li'), p: t('.sp-params > div'), over: d.scrollWidth - d.clientWidth}; }"""
        own = pg.evaluate(OWN, "#dossier"); pg.evaluate("location.hash = '#past/353'"); pg.wait_for_selector("#pc-dlg .sp-info"); pg.wait_for_timeout(500); pc = pg.evaluate(OWN, "#pc-dlg .pcd-panel")
        check(f"{look}, {w}px: Past Chaldea has the same Servant info, hits and Stats, not wider than the page ({len(pc['f'])}, {[x for x in zip(own['f'], pc['f']) if x[0] != x[1]]}, {pc['over']})", len(pc["f"]) > 15 and pc["f"] == own["f"] and len(pc["tr"]) == 5 and pc["tr"] == own["tr"] and pc["h"] == own["h"] and len(pc["p"]) == 6 and pc["p"] == own["p"] and pc["over"] <= 0)
        # and the materials, Bond Level and Availability: all of it still to come, though she's on your list at Lv 90
        m = pg.evaluate("(() => { const d = document.getElementById('pc-dlg'), n = (s) => d.querySelectorAll(s).length; return [n('.mt-asc li'), n('.mt-skill > .sp-ml-list li'), n('.sp-ap li'), n('.sp-mats li.done'), n('.sp-bond > li'), n('.sp-bond > .got'), n('.sp-av li'), /undefined|NaN/.test(d.textContent)]; })()")
        check(f"{look}, {w}px: what she costs from the start, her bond levels and summons ({m})", m[:6] == [4, 9, 9, 0, 15, 0] and m[6] > 0 and not m[7])
        q = "(() => { const d = document.querySelector('#pc-dlg .mt-skill'); return [+d.querySelector('.sp-item b').textContent, d.getBoundingClientRect().top]; })()"
        pg.evaluate("document.querySelector('#pc-dlg .mt-skill').scrollIntoView()"); a = pg.evaluate(q); pg.click('#pc-dlg [data-action="sp-all3"][data-v="1"]'); pg.wait_for_timeout(300); c = pg.evaluate(q)
        check(f"{look}, {w}px: All 3 skills works there and the page stays put ({a}, {c})", c[0] == 3 * a[0] and abs(a[1] - c[1]) < 40)
        pg.screenshot(path=f"{sp}/pcmats_{w}.png"); pg.evaluate("document.querySelector('#pc-dlg .sp-bondsec').scrollIntoView()"); pg.wait_for_timeout(200); pg.screenshot(path=f"{sp}/pcbond_{w}.png")
        pg.click("#pc-dlg .sp-bce-p"); pg.wait_for_timeout(300); ce = pg.locator("#pcd-title").inner_text(); pg.click("#pc-dlg .pcd-back button"); pg.wait_for_timeout(300)
        check(f"{look}, {w}px: her Bond CE opens and leads back to her ({ce})", "The Color White" in ce and pg.locator("#pcd-title").inner_text() == "Lady Avalon")
        pg.click('#pc-dlg .sp-f.tags [data-v="Round Table Knight"]'); pg.wait_for_timeout(400)
        check(f"{look}, {w}px: a trait there lists everyone with it", pg.locator("#pc-dlg").is_hidden() and pg.locator('[data-pc-f="tr"]').input_value() == "Round Table Knight"); pg.context.close()
    check(f"Paper's picture is at least as big as the others' ({art})", art["paper", "modern", 1280] >= art["beta", "modern", 1280] and art["paper", "compact", 1280] >= art["beta", "compact", 1280])
    b.close()
check(f"no page errors ({errs[:3]})", not errs)
print("ALL PASSED" if not fails else f"{len(fails)} FAILED"); sys.exit(1 if fails else 0)
