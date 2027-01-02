import os
# 0.97.0-beta: a servant who turns into another one in battle (Super Aoko, Hyde; on JP Francesca, Flora): in Past Chaldea and on your own page.
import sys
from playwright.sync_api import sync_playwright
sp = sys.argv[1]; URL = os.environ.get("FGI_URL") or "file://" + sp
REAL = os.environ.get("FGI_SHOTS")  # a folder: with the game's own pictures, for a look at it
errs, fails = [], []
def check(label, ok):
    print(("PASS " if ok else "FAIL ") + label)
    if not ok: fails.append(label)
SEE = """(q) => { const d = document.querySelector(q), t = (s) => { const e = d.querySelector(s); return e ? e.textContent.replace(/\\s+/g, ' ').trim() : ''; };
  return {h: t('h2'), sk: [...d.querySelectorAll('.skills .sk-nm')].map((x) => x.textContent), np: t('.npt-title b'), ps: d.querySelectorAll('.ps-row').length, pic: (d.querySelector('.art-frame img[data-art], .pcd-frame img') || {}).src || '',
    stats: [...d.querySelectorAll('.stat-grid .v, .pcd-info .has-fou > dd')].map((x) => x.textContent), deck: [...d.querySelectorAll('.deck .cmd, .pcd-cards img')].map((x) => (x.alt || x.getAttribute('aria-label') || '').replace(/^Card \\d: /, '')[0]).join(''),
    on: [...d.querySelectorAll('.tf-bar [aria-pressed="true"], .tf-tabs [aria-selected="true"]')].map((x) => x.dataset.v).join(''), edit: d.querySelectorAll('[data-action="np-edit"], [data-action="ps-edit"], [data-action="sk-icons"], [data-action="edit-traits"], [data-action="art-remove"], .deck button').length, over: d.scrollWidth - d.clientWidth}; }"""
def page(b, w=1280, h=900, look="beta", layout="modern", motion="reduce", no=413, jp=False):
    ctx = b.new_context(viewport={"width": w, "height": h}, color_scheme="light", has_touch=w < 900, reduced_motion=motion, device_scale_factor=2 if REAL else 1); pg = ctx.new_page()
    pg.add_init_script("""const P='spirit-origin-list:v1:';for (const [k, v] of Object.entries({intro:'1',news:'9.9.9',theme:'light',ui:JSON.stringify({look:'%s'}),layout:'%s'})) localStorage.setItem(P + k, v);""" % (look, layout) + ("localStorage.setItem(P + 'region', 'jp');" if jp else ""))
    pg.on("pageerror", lambda e: errs.append(str(e)))
    pg.route("https://fonts.**", lambda r: r.abort()); pg.route("https://api.atlasacademy.io/**", lambda r: r.fulfill(status=404, body="{}"))
    if not REAL: pg.route("https://static.atlasacademy.io/**", lambda r: r.fulfill(path=f"{sp}/ph_face.png", content_type="image/png"))
    pg.goto(f"{URL}/_seeded.html#past/{no}"); pg.wait_for_selector("#pc-dlg .tf-bar"); pg.wait_for_timeout(3000 if REAL else 500)
    return pg
def shot(pg, n, q=None):
    if REAL: pg.wait_for_timeout(2500); (pg.locator(q).first if q else pg).screenshot(path=f"{REAL}/{n}.png")
def saved(pg): return pg.evaluate("""() => { for (let i = 0; i < localStorage.length; i++) { const v = localStorage.getItem(localStorage.key(i)); if (v && v.includes('Aozaki Aoko') && v.includes('npLevel')) return v; } return ''; }""")
with sync_playwright() as p:
    b = p.chromium.launch()
    pg = page(b)
    a = pg.evaluate(SEE, "#pc-dlg"); shot(pg, "past-aoko")
    check(f"Past Chaldea opens on Aoko ({a['h']}, {a['sk']}, {a['np']}, {a['stats'][:4]}, {a['deck']})", a["h"] == "Aozaki Aoko" and a["sk"][0] == "Load Magic Bullet" and a["np"] == "Unfinished Blue" and a["stats"][1] == "2,090/14,250" and a["deck"] == "QAABB" and a["on"] == "000")
    pg.click('#pc-dlg .tf-bar [data-v="1"]'); pg.wait_for_timeout(300); c = pg.evaluate(SEE, "#pc-dlg"); shot(pg, "past-super")
    check(f"and turns into Super Aoko ({c['h']}, {c['sk']}, {c['np']}, {c['stats']}, {c['deck']}, {c['ps']})", c["h"] == "Super Aoko" and c["sk"] == ["Find the Milky Way", "Magic Circuit (Orbit)", "First Star"] and c["np"] == "Earthlight Starbow" and c["stats"] == ["1,944/12,584", "1,940/13,230", "13,775", "14,494", "16,169", "17,034"] and c["deck"] == "QAAAB" and c["ps"] == 6 and any(k in c["pic"] for k in ("data:image/", "/app/")) and c["on"] == "111")
    check("one look, so no stages to press", pg.evaluate("document.querySelectorAll('#pc-dlg [data-action=\"pc-pic\"]').length") == 0)
    y = pg.evaluate("""() => { const q = () => document.querySelector('#pc-dlg .tf-tabs[class*=npt] [data-v="0"]'); q().scrollIntoView({block: 'center'}); const y = q().getBoundingClientRect().top; q().click(); return [y, q().getBoundingClientRect().top]; }""")
    check(f"the tab over the NP turns her back and stays where it was ({y})", abs(y[0] - y[1]) < 2 and pg.evaluate(SEE, "#pc-dlg")["h"] == "Aozaki Aoko")
    # (the search knows her other name)
    pg.click('#pc-dlg [data-action="pc-add"]'); pg.wait_for_timeout(900); pg.evaluate("document.querySelector('#pc-dlg [data-action=\"pc-close\"]').click()")
    pg.check("[data-pc-mine]"); pg.fill('[data-pc-q="q"]', "super aoko"); pg.wait_for_timeout(400)
    check("Past Chaldea's search finds her as Super Aoko", pg.evaluate("[...document.querySelectorAll('.pc-card .pc-n')].map((x) => x.textContent).join()") == "Aozaki Aoko")
    # on your own page
    pg.evaluate("document.querySelector('.pc-card').click()"); pg.click('#pc-dlg [data-action="pc-go"]'); pg.wait_for_selector("#dossier .tf-bar"); pg.wait_for_timeout(700)
    D = "#dossier"
    m = pg.evaluate(SEE, D); n0 = saved(pg); shot(pg, "own-aoko")
    check(f"on your own page she's Aoko first ({m['h']}, {m['stats']}, {m['on']}, {m['edit']} edit buttons)", m["h"] == "Aozaki Aoko" and m["stats"] == ["14,250", "11,319"] and m["on"] == "000" and m["edit"] > 5)
    pg.click('#dossier .tf-bar [data-v="1"]'); pg.wait_for_timeout(700); n = pg.evaluate(SEE, D); shot(pg, "own-super")
    check(f"Super Aoko: skills, NP, HP, ATK, cards, picture, passives ({n})", n["h"] == "Super Aoko" and n["sk"] == c["sk"] and n["np"] == c["np"] and n["stats"] == ["13,230", "12,584"] and n["deck"] == "QAAAB" and any(k in n["pic"] for k in ("data:image/", "/app/")) and n["ps"] == 6 and n["on"] == "111" and n["edit"] == 0)
    f = pg.evaluate("Object.fromEntries([...document.querySelectorAll('#dossier .sp-f')].map((x) => [x.querySelector('dt').textContent, x.querySelector('dd').textContent.trim()]))")
    st = pg.evaluate("[...document.querySelectorAll('#dossier .sp-params dd')].map((x) => x.textContent)")
    check(f"her own attribute and parameters ({f.get('Attribute')}, {st})", "Star" in f.get("Attribute", "") and st == ["B", "D", "EX", "EX", "D", "A+"])
    check("turning her changes nothing that's saved", saved(pg) == n0)
    # levels are hers and Aoko's alike: what you press changes the servant on your list
    pg.evaluate("document.querySelector('#dossier [data-action=\"bump\"][data-f=\"level\"][data-d=\"1\"]').click()"); pg.wait_for_timeout(1200)
    n2 = pg.evaluate(SEE, D); sv = saved(pg)
    check(f"a level more counts for her too, and only Aoko is saved ({n2['stats']})", n2["h"] == "Super Aoko" and int(n2["stats"][0].replace(",", "")) > 13230 and "Earthlight Starbow" not in sv and "2501500" not in sv and "asForm" not in sv and "asBase" not in sv)
    pg.evaluate("document.querySelector('#dossier .npc summary').click()"); pg.wait_for_timeout(500)
    cal = pg.evaluate("[document.querySelector('#dossier .npc-big b').textContent, document.querySelector('#dossier .npc-team').textContent.replace(/\\s+/g, ' ')]")
    pg.select_option('#dossier [data-npc="ecls"]', "Berserker"); pg.wait_for_timeout(300); cal2 = pg.evaluate("document.querySelector('#dossier .npc-big b').textContent")
    check(f"the calculator works with her NP, and only what helps it counts ({cal[0]}, {cal2}, {cal[1][:160]})", cal[0] != cal2 and "Arts +30%" in cal[1] and "Cards +" not in cal[1])
    # a picture of your own for her: it's hers alone, and gone again with one press
    pg.set_input_files('#dossier [data-art-file="tf"]', f"{sp}/ph_face.png"); pg.wait_for_selector('#dossier [data-action="tf-pic-x"]'); pg.wait_for_timeout(500); o1 = pg.evaluate(SEE, D)["pic"]
    pg.click('#dossier .tf-bar [data-v="0"]'); pg.wait_for_timeout(400); o2 = pg.evaluate(SEE, D)["pic"]; pg.click('#dossier .tf-bar [data-v="1"]'); pg.wait_for_timeout(400)
    pg.click('#dossier [data-action="tf-pic-x"]'); pg.wait_for_timeout(500); o3 = pg.evaluate(SEE, D)["pic"]
    check(f"a picture of your own for her, Aoko keeps hers ({o1[:30]}, {o2[-22:]})", o1 != n["pic"] and o1 and "2501400a@1" in o2 and o3 == n["pic"])
    pg.evaluate("""document.querySelector('#dossier .tf-tabs.sk-tabs [data-v="0"]').click()"""); pg.wait_for_timeout(500); z = pg.evaluate(SEE, D)
    check(f"and back to Aoko ({z['h']}, {z['sk']})", z["h"] == "Aozaki Aoko" and z["sk"] == m["sk"] and z["np"] == m["np"] and z["edit"] == m["edit"])
    pg.click('#dossier .tf-bar [data-v="1"]'); pg.click('#dossier [data-action="edit"]'); pg.wait_for_selector("#servant-form"); 
    check("Edit details edits Aoko", pg.evaluate("[...document.querySelectorAll('#servant-form input')].some((x) => x.value === 'Unfinished Blue') && ![...document.querySelectorAll('#servant-form input')].some((x) => x.value.includes('Earthlight'))"))
    pg.context.close()
    # 0.98.0: Hyde, who is a Berserker and can't use his Noble Phantasm again
    INFO = "(q) => { const d = document.querySelector(q); return {cls: (d.querySelector('.cls-badge b, .pcd-kick') || {}).textContent, np: d.querySelector('.np-sec').textContent.replace(/\\s+/g, ' '), ps: [...d.querySelectorAll('.ps-row')].map((x) => x.textContent.trim()).join()}; }"
    pg = page(b, no=81); a = pg.evaluate(SEE, "#pc-dlg")
    check(f"Past Chaldea opens on Jekyll ({a['h']}, {a['stats'][:2]}, {a['on']})", a["h"] == "Henry Jekyll & Hyde" and a["stats"][1].endswith("/9,675") and a["on"] == "000")
    pg.click('#pc-dlg .tf-bar [data-v="1"]'); pg.wait_for_timeout(300); c = pg.evaluate(SEE, "#pc-dlg"); i = pg.evaluate(INFO, "#pc-dlg"); shot(pg, "past-hyde")
    check(f"and turns into Hyde, a Berserker ({c['h']}, {c['stats']}, {i})", c["h"] == "Hyde" and c["stats"] == ["1,402/7,551", "1,546/8,592", "10,219", "11,649", "12,002", "13,693"] and "Berserker" in i["cls"] and "Madness Enhancement" in i["ps"] and "Presence" not in i["ps"] and "Can't be used" in i["np"] and any(k in c["pic"] for k in ("data:image/", "/app/")) and c["on"] == "111")
    pg.click('#pc-dlg [data-action="pc-add"]'); pg.wait_for_timeout(900); pg.click('#pc-dlg [data-action="pc-go"]'); pg.wait_for_selector("#dossier .tf-bar"); pg.wait_for_timeout(700)
    j = pg.evaluate(SEE, D); ji = pg.evaluate(INFO, D); shot(pg, "own-jekyll"); pg.click('#dossier .tf-bar [data-v="1"]'); pg.wait_for_timeout(700); n = pg.evaluate(SEE, D); i = pg.evaluate(INFO, D); shot(pg, "own-hyde")
    check(f"on your own page: {j['stats']} {ji['cls']}, then {n['stats']} {i['cls']}", j["stats"] == ["9,675", "6,320"] and ji["cls"] == "Assassin" and n["h"] == "Hyde" and n["stats"] == ["8,592", "7,551"] and i["cls"] == "Berserker" and "Can't be used" in i["np"] and n["edit"] == 0 and any(k in n["pic"] for k in ("data:image/", "/app/")))
    # the Noble Phantasm's version is the one you're on: pressed on Hyde's page, it's Jekyll's that changes
    rk = "document.querySelector('#dossier .npt tr:nth-child(2) td').textContent.trim()"; r1 = pg.evaluate(rk)
    pg.evaluate("document.querySelector('#dossier [data-action=\"npup\"][data-v=\"0\"]').click()"); pg.wait_for_timeout(1200); r2 = pg.evaluate(rk); h2 = pg.evaluate(SEE, D)["h"]
    sv = pg.evaluate("Object.values(localStorage).find((v) => v.includes('Jekyll') && v.includes('npLevel')) || ''")
    pg.click('#dossier .tf-bar [data-v="0"]'); pg.wait_for_timeout(500); k = pg.evaluate(SEE, D); ki = pg.evaluate(INFO, D)
    check(f"his NP's version is Jekyll's ({r1} to {r2}), and nothing of Hyde is saved", r1 == "C+" and r2 == "C" and h2 == "Hyde" and pg.evaluate(rk) == "C" and "Max HP" in ki["np"] and "Can't be used" not in ki["np"] and sv and "Can't be used" not in sv and "asForm" not in sv and "Berserker" not in sv.split("Jekyll")[1].split("npLevel")[0])
    check(f"and back to Jekyll, an Assassin ({k['h']}, {ki['cls']})", k["h"] == "Henry Jekyll & Hyde" and ki["cls"] == "Assassin" and k["edit"] == j["edit"])
    pg.context.close()
    # Francesca (JP): pictures of every stage and a costume of her own, so her page keeps the stages
    BAR = "(q) => [...document.querySelectorAll(q + ' .tf-bar button')].map((x) => x.textContent.trim())"
    ST = "(q) => [...document.querySelectorAll(q)].map((x) => x.textContent.replace(/\\s+/g, ' ').trim())"
    SPR = "(q) => document.querySelector(q + ' .spr-sec').dataset.spr"
    FI = "Object.fromEntries([...document.querySelectorAll('#dossier .sp-f')].map((x) => [x.querySelector('dt').textContent, x.querySelector('dd').textContent.trim()]))"
    pg = page(b, no=467, jp=True); a = pg.evaluate(SEE, "#pc-dlg"); q = "#pc-dlg .pcd-stages button"
    check(f"JP: François Prélati ({a['h']}, {a['np']}, {pg.evaluate(BAR, '#pc-dlg')})", a["h"] == "François Prélati" and a["np"] == "Grand Illusion" and pg.evaluate(BAR, "#pc-dlg") == ["As summonedFrançois Prélati", "After Illusion (Fantastical)Francesca Prelati"] and len(pg.evaluate(ST, q)) == 4)
    pg.click(q + ':nth-child(3)'); pg.click('#pc-dlg .tf-bar [data-v="1"]'); pg.wait_for_timeout(300); c = pg.evaluate(SEE, "#pc-dlg"); shot(pg, "past-francesca")
    check(f"turns into Francesca at the same stage ({c['h']}, {c['np']}, {c['pic'][-30:]}, {pg.evaluate(ST, q)}, {pg.evaluate(SPR, '#pc-dlg')})", c["h"] == "Francesca Prelati" and c["np"] == "Chóros Tis Theás Tis Trélas" and "505700b@1" in c["pic"] and pg.evaluate(ST, q) == ["Stage 1", "Stage 2", "Stage 3", "Stage 4", "Costume"] and pg.evaluate(SPR, "#pc-dlg") == "505720.3" and c["on"] == "111")
    pg.click(q + ':nth-child(5)'); pg.wait_for_timeout(200); c2 = pg.evaluate(SEE, "#pc-dlg")["pic"]; s2 = pg.evaluate(SPR, "#pc-dlg"); pg.click('#pc-dlg .tf-bar [data-v="0"]'); pg.wait_for_timeout(200); c3 = pg.evaluate(SEE, "#pc-dlg")["pic"]
    check(f"her costume is hers, and he's back at Stage 1 ({c2[-16:]}, {s2}, {c3[-16:]})", "505730a" in c2 and s2 == "505730.1" and "505600a@1" in c3)
    pg.click('#pc-dlg [data-action="pc-add"]'); pg.wait_for_timeout(900); pg.click('#pc-dlg [data-action="pc-go"]'); pg.wait_for_selector("#dossier .tf-bar"); pg.wait_for_timeout(700)
    m = pg.evaluate(SEE, D); g0 = pg.evaluate(FI).get("Gender"); pg.click('#dossier .stage-btn[data-slot="2"]'); pg.wait_for_timeout(900)
    all_ = "JSON.stringify(Object.keys(localStorage).filter((k) => /servants|:jp/.test(k)).map((k) => localStorage[k]))"; n0 = pg.evaluate(all_)
    pg.click('#dossier .tf-bar [data-v="1"]'); pg.wait_for_timeout(700); n = pg.evaluate(SEE, D); g1 = pg.evaluate(FI).get("Gender"); t = pg.evaluate("[...document.querySelectorAll('#dossier .stage-btn')].map((x) => x.dataset.slot || '+')"); shot(pg, "own-francesca")
    check(f"on your own page: Stage 2 stays, and the stages with it ({n['h']}, {n['pic'][-18:]}, {t}, {g0} to {g1})", n["h"] == "Francesca Prelati" and "@2" in n["pic"] and t == ["1", "2", "3", "4", "c"] and n["edit"] == 0 and n["on"] == "111" and n["np"] == c["np"] and g0 != g1 and pg.evaluate("!document.querySelector('#dossier [data-art-file]')") and pg.evaluate(SPR, D) == "505710.2")
    pg.click('#dossier .stage-btn[data-slot="c"]'); pg.wait_for_timeout(700); o = pg.evaluate(SEE, D); s2 = pg.evaluate(SPR, D); nm = pg.evaluate("document.querySelector('#dossier .stage-btn[data-slot=\"c\"] b').textContent"); shot(pg, "own-francesca-costume")
    pg.click('#dossier .tf-bar [data-v="0"]'); pg.wait_for_timeout(900); z = pg.evaluate(SEE, D)
    check(f"her costume on your page, and back to him at a stage of his, nothing saved ({nm}, {s2}, {z['pic'][-18:]})", "505730a" in o["pic"] and s2 == "505730.1" and nm.endswith("Strange Dress") and z["h"] == "François Prélati" and "505600a@1" in z["pic"] and z["edit"] == m["edit"] and pg.evaluate(all_) == n0 and "505730" not in n0)
    pg.context.close()
    # Flora (JP): by an upgraded skill, with a picture made for her
    pg = page(b, no=464, jp=True); pg.click('#pc-dlg .tf-bar [data-v="1"]'); pg.wait_for_timeout(300); c = pg.evaluate(SEE, "#pc-dlg"); shot(pg, "past-flora"); br = pg.evaluate(BAR, "#pc-dlg")
    check(f"JP: Flora in the underworld ({c['h']}, {c['np']}, {br})", c["h"] == "Flora (Underworld)" and c["np"] == "Underworld Flower Garden" and any(k in c["pic"] for k in ("data:image/", "/app/")) and br[1].startswith("After Proserpina in Bloom") and pg.evaluate(SPR, "#pc-dlg") == "1002100.2" and len(pg.evaluate(ST, q)) == 0 and "buffstring" not in pg.evaluate("document.querySelector('#pc-dlg').textContent"))
    pg.click('#pc-dlg [data-action="pc-add"]'); pg.wait_for_timeout(900); pg.click('#pc-dlg [data-action="pc-go"]'); pg.wait_for_selector("#dossier .tf-bar"); pg.wait_for_timeout(700); m = pg.evaluate(SEE, D)
    pg.click('#dossier .tf-bar [data-v="1"]'); pg.wait_for_timeout(700); n = pg.evaluate(SEE, D); shot(pg, "own-flora")
    check(f"on your own page too ({m['np']}, then {n['h']}, {n['np']}, {n['stats']})", m["np"] == "World's End Flower Garden" and n["h"] == "Flora (Underworld)" and n["np"] == c["np"] and n["stats"] == m["stats"] and any(k in n["pic"] for k in ("data:image/", "/app/")) and n["edit"] == 0 and n["on"] == "111")
    pg.context.close()
    for no, w in ((467, 390), (464, 390), (467, 320)):
        pg = page(b, w, 844, "paper", no=no, jp=True); pg.click('#pc-dlg .tf-bar [data-v="1"]'); pg.wait_for_timeout(300); o = pg.evaluate(SEE, "#pc-dlg"); shot(pg, f"past-{no}-{w}")
        check(f"{o['h']} fits at {w}px ({o['over']})", o["over"] <= 0 and pg.evaluate("[...document.querySelectorAll('#pc-dlg .tf-bar b')].every((x) => x.scrollWidth <= x.clientWidth + 1)")); pg.context.close()
    # every look and a phone; the flash only when motion is welcome
    for look, layout, w in [("paper", "modern", 1280), ("classic", "compact", 1280), ("beta", "modern", 390), ("paper", "modern", 390)]:
        pg = page(b, w, 844, look, layout, "no-preference"); pg.click('#pc-dlg .tf-bar [data-v="1"]'); fl = pg.evaluate("!!document.querySelector('#pc-dlg .tf-flash')"); o = pg.evaluate(SEE, "#pc-dlg"); shot(pg, f"past-{look}-{w}")
        pg.click('#pc-dlg [data-action="pc-add"]'); pg.wait_for_timeout(900); pg.click('#pc-dlg [data-action="pc-go"]'); pg.wait_for_selector("#dossier .tf-bar"); pg.wait_for_timeout(700)
        pg.click('#dossier .tf-bar [data-v="1"]'); fo = pg.evaluate("!!document.querySelector('#dossier .tf-flash')"); pg.wait_for_timeout(1300); q = pg.evaluate(SEE, D); shot(pg, f"own-{look}-{w}")
        check(f"{look}, {layout}, {w}px: both pages turn with a flash that goes away, nothing too wide ({o['over']}, {q['over']})", fl and fo and o["h"] == q["h"] == "Super Aoko" and o["over"] <= 0 and q["over"] <= 0 and pg.evaluate("!document.querySelector('.tf-flash')"))
        pg.context.close()
    b.close()
print("errors:", errs)
print("FAILED" if fails else "all passed", fails)
if fails or errs: sys.exit(1)
