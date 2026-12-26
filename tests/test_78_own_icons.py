import os
# 0.80.0-beta: the icon picker takes pictures of your own, for skills made in the Workshop and for effect lines. The
# picture goes along with the servant (share codes, backups), and only a small WebP or PNG is ever taken for one.
import json, shutil, sys
from playwright.sync_api import sync_playwright
sp = sys.argv[1]; URL = os.environ.get("FGI_URL") or "file://" + sp
SEEDED = f"{URL}/_seeded.html"
errs, fails = [], []
def check(label, ok):
    print(("PASS " if ok else "FAIL ") + label)
    if not ok: fails.append(label)
INIT = "localStorage.setItem('spirit-origin-list:v1:intro','1');localStorage.setItem('spirit-origin-list:v1:news','9.9.9');localStorage.setItem('spirit-origin-list:v1:summon',JSON.stringify({anim:false}));"
WSK = "JSON.parse(localStorage.getItem('spirit-origin-list:v1:workshop') || 'null')"
LIST = "JSON.parse(localStorage.getItem('spirit-origin-list:v1:myicons') || '[]')"
ROSTER = "JSON.parse(localStorage.getItem('spirit-origin-list:v1')).servants"
PIC = f"{sp}/sunflower-battlefield.png"; shutil.copy(f"{sp}/ph_own_icon.png", PIC)
def typ(pg, sel, v):
    pg.evaluate("([s, v]) => { const e = document.querySelector(s); e.value = v; e.dispatchEvent(new Event(e.tagName === 'SELECT' ? 'change' : 'input', {bubbles: true})); }", [sel, v]); pg.wait_for_timeout(450)
def src(pg, sel): return pg.evaluate("(s) => { const i = document.querySelector(s); return i ? (i.getAttribute('src') || 'sprite') : ''; }", sel)
def routes(pg):
    pg.route("https://fonts.**", lambda r: r.abort()); pg.route("https://api.atlasacademy.io/**", lambda r: r.fulfill(status=404, body="{}"))
    pg.route("https://static.atlasacademy.io/**", lambda r: r.fulfill(path=f"{sp}/{'ph_art.png' if 'CharaGraph' in r.request.url else 'ph_face.png'}", content_type="image/png"))
def opened(pg):
    pg.add_init_script(INIT); pg.on("pageerror", lambda e: errs.append(str(e))); routes(pg); pg.goto(SEEDED + "#servants"); pg.wait_for_timeout(1500)
def add(pg, files):
    with pg.expect_file_chooser() as fc: pg.click("[data-ic-add]")
    fc.value.set_files(files); pg.wait_for_timeout(700)
with sync_playwright() as p:
    b = p.chromium.launch()
    ctx = b.new_context(viewport={"width": 1440, "height": 900}, accept_downloads=True); pg = ctx.new_page(); opened(pg)

    # ---------- a skill in the Workshop ----------
    pg.click('#view-servants .toolbar [data-action="ws-new"]'); pg.wait_for_timeout(400)
    pg.click('[data-ws="blank"]'); pg.wait_for_timeout(200)
    pg.click('[data-ws="blank-cls"][data-v="Foreigner"]'); pg.click('[data-ws="blank-go"][data-r="5"]'); pg.wait_for_timeout(400)
    typ(pg, "#ws-name", "Orielle of the Sunflowers")
    pg.click(".ws-rail [data-i='5']"); pg.wait_for_timeout(300)
    pg.click(".ws-skic"); pg.wait_for_timeout(250)
    check("the picker has a place for your own icons, empty at first", pg.locator("[data-ic-add]").is_visible() and pg.locator(".ig-mine [data-ic]").count() == 0 and pg.locator("[data-ic-edit]").count() == 0)
    add(pg, [PIC])
    lst = pg.evaluate(LIST); key = lst[0]["k"] if lst else ""
    check(f"a picture is made small and kept, named after its file ({len(key)} characters)", len(lst) == 1 and key.startswith("U:data:image/webp;base64,") and len(key) <= 12000 and lst[0]["n"] == "Sunflower battlefield")
    check("it's picked for the skill straight away, and the picker closes", not pg.locator("#ic-pick").is_visible() and src(pg, ".ws-skic .ic") == key[2:] and pg.evaluate(WSK)["k"]["sk"][0].get("ic") == key)
    check("it's drawn 80 px square", pg.evaluate("(() => { const i = document.querySelector('.ws-skic .ic'); return [i.naturalWidth, i.naturalHeight]; })()") == [80, 80])
    # the next skill: suggested by name
    pg.click('.ws-sktabs [data-i="1"]'); pg.wait_for_timeout(200)
    typ(pg, '[data-wk="sk.1.name"]', "Sunflower Battlefield"); pg.click(".ws-skic"); pg.wait_for_timeout(250)
    check("a skill that mentions its name gets it suggested first", pg.locator(".ic-sugg [data-ic]").first.get_attribute("data-ic") == key)
    pg.screenshot(path=f"{sp}/v080-picker.png")
    pg.fill(".ic-q", "sunflower b"); pg.wait_for_timeout(150)
    check("the search finds it by name", pg.locator(".ig-mine [data-ic]:visible").count() == 1)
    pg.fill(".ic-q", "heal"); pg.wait_for_timeout(150)
    check("and hides it when it doesn't match", pg.locator(".ig-mine").is_hidden() and pg.locator(".ic-rest [data-ic]:visible").count() > 0)
    pg.fill(".ic-q", ""); pg.wait_for_timeout(150)
    pg.click("[data-ic-edit]"); pg.wait_for_timeout(150)
    check("Edit keeps the picker open and shows the names", pg.locator("#ic-pick").is_visible() and pg.locator("[data-ic-name]").count() == 1)
    pg.fill('[data-ic-name="0"]', "<b>Zonnebloemen</b>"); pg.keyboard.press("Tab"); pg.wait_for_timeout(150)
    pg.screenshot(path=f"{sp}/v080-edit.png")
    pg.click("[data-ic-edit]"); pg.wait_for_timeout(150)
    check("a new name is kept, as text", pg.evaluate(LIST)[0]["n"] == "<b>Zonnebloemen</b>" and pg.locator(".ig-mine .ic-grid [data-ic]").get_attribute("title") == "<b>Zonnebloemen</b>")
    add(pg, [PIC, f"{sp}/ph_face.png"])
    check("several at once join the list, without picking one or adding the same picture twice", pg.locator("#ic-pick").is_visible() and len(pg.evaluate(LIST)) == 2 and "ic" not in pg.evaluate(WSK)["k"]["sk"][1])
    open(f"{sp}/not-a-picture.png", "w").write("hello"); add(pg, [f"{sp}/not-a-picture.png"])
    check("a file that isn't a picture is refused", len(pg.evaluate(LIST)) == 2 and pg.locator("#ic-pick").is_visible())
    pg.keyboard.press("Escape"); pg.wait_for_timeout(200)

    # ---------- share codes: the picture goes along, and nothing else gets in ----------
    code = lambda k: "FGI1." + __import__("base64").urlsafe_b64encode(json.dumps({"fgi": 1, "k": k}).encode()).decode().rstrip("=")
    kit = pg.evaluate(WSK)["k"]; kit["name"] = "From a friend"
    evil = ['U:data:image/svg+xml;base64,PHN2Zz48L3N2Zz48L3N2Zz4=', 'U:data:image/webp;base64,AAAAAAAAAAAAAAAAAAAA"onerror="x', "U:https://example.com/a.webp", "U:data:image/webp;base64," + "A" * 12001]
    def opened_with(k):
        q = b.new_context(viewport={"width": 1440, "height": 900}).new_page(); opened(q)
        q.click('#view-servants .toolbar [data-action="ws-new"]'); q.wait_for_timeout(300); q.click('[data-ws="code"]'); q.wait_for_timeout(200)
        q.fill("#ws-code", code(k)); q.click('[data-ws="code-go"]'); q.wait_for_timeout(500); d = q.evaluate(WSK); q.context.close(); return d["k"]
    got = opened_with(kit); check("a share code carries the picture", got["name"] == "From a friend" and got["sk"][0].get("ic") == key)
    bad = []
    for e in evil:
        kit["sk"][0]["ic"] = e
        if "ic" in opened_with(kit)["sk"][0]: bad.append(e[:60])
    check(f"anything but a small WebP or PNG is dropped ({bad})", not bad)

    # ---------- a passive ----------
    pg.click(".ws-rail [data-i='6']"); pg.wait_for_timeout(300)
    pg.evaluate("document.querySelector('.ws-own').open = true"); pg.fill("#ws-psn", "Patatbakker"); pg.fill("#ws-psr", "EX"); pg.fill("#ws-pse", "No effect"); pg.click('[data-ws="ps-own"]'); pg.wait_for_timeout(300)
    row = pg.locator(".ws-psicb").count() - 1
    check("a passive of your own starts without an icon", pg.locator(".ws-psicb").nth(row).locator(".ic-add").count() == 1)
    pg.locator(".ws-psicb").nth(row).click(); pg.wait_for_timeout(250)
    check("pressing it opens the picker for a passive", pg.locator("#ic-pick .ic-head b").inner_text() == "Icon for this passive")
    pg.click(f'.ig-mine [data-ic="{key}"]'); pg.wait_for_timeout(500)
    check("your icon is kept for it", pg.evaluate(WSK)["k"]["ps"][row].get("ic") == key and pg.locator(".ws-psicb").nth(row).locator("img").get_attribute("src") == key[2:])
    pg.screenshot(path=f"{sp}/v082-passives.png")
    k3 = pg.evaluate(WSK)["k"]; check("a share code carries it", opened_with(k3)["ps"][row]["ic"] == key)
    k3["ps"][row]["ic"] = evil[1]; check("and drops what isn't a picture", opened_with(k3)["ps"][row]["ic"] == "")
    pg.locator(".ws-psicb").first.click(); pg.wait_for_timeout(200); was = pg.evaluate(WSK)["k"]["ps"][0]["ic"]
    pg.click('.ic-rest [data-ic="Curse"]'); pg.wait_for_timeout(400); now = pg.evaluate(WSK)["k"]["ps"][0]["ic"]
    pg.locator(".ws-psicb").first.click(); pg.wait_for_timeout(200); pg.click('#ic-pick [data-ic="auto"]'); pg.wait_for_timeout(400)
    check(f"Automatic goes back to the game's own ({was} → {now})", now == "Curse" and pg.evaluate(WSK)["k"]["ps"][0]["ic"] == was)

    # ---------- on their page, and on an effect line ----------
    pg.click(".ws-rail [data-i='7']"); pg.wait_for_timeout(300); pg.click('[data-ws="save"]'); pg.wait_for_timeout(1500)
    pg.keyboard.press("Escape"); pg.wait_for_timeout(300)
    if not pg.locator("#dossier .skill .sk-ic").count(): pg.get_by_text("Orielle of the Sunflowers").first.click(); pg.wait_for_timeout(900)
    check("their page shows it", src(pg, "#dossier .skill .sk-ic") == key[2:])
    check("on the passive too", pg.locator(f'#dossier .ps-row .ps-ic[src="{key[2:]}"]').count() == 1)
    b0 = pg.locator('#dossier [data-action="ps-icon"]').first; b0.click(); pg.wait_for_timeout(300)
    check("pressing one there opens the picker", pg.locator("#ic-pick .ic-head b").inner_text() == "Icon for this passive")
    pg.click('.ic-rest [data-ic="Curse"]'); pg.wait_for_timeout(1000)
    check("and the pick is saved with them", [s["kit"]["ps"][0]["ic"] for s in pg.evaluate(ROSTER) if s["name"] == "Orielle of the Sunflowers"] == ["Curse"] and pg.locator('#dossier [data-action="ps-icon"]').first.get_attribute("title").startswith("Icon: Curse"))
    pg.locator("#dossier .ps-sec").screenshot(path=f"{sp}/v082-page.png")
    pg.locator('#dossier [data-action="ps-edit"]').click(); pg.wait_for_timeout(300)
    pg.evaluate("(() => { const c = Array.from(document.querySelectorAll('#dossier .ps-row .ce')).find((e) => e.textContent.startsWith('Patatbakker')); c.focus(); c.textContent = 'Frietbakker EX'; c.dispatchEvent(new InputEvent('input', {bubbles: true})); c.blur(); })()"); pg.wait_for_timeout(900)
    pg.locator('#dossier [data-action="ps-edit"]').click(); pg.wait_for_timeout(600)
    ps = [p for s in pg.evaluate(ROSTER) if s["name"] == "Orielle of the Sunflowers" for p in s["kit"]["ps"]]
    check(f"renamed on their page, it keeps the icon ({[p['name'] for p in ps]})", any(p["name"] == "Frietbakker" and p["ic"] == key for p in ps))
    pg.screenshot(path=f"{sp}/v080-page.png")
    pg.evaluate("document.querySelector('#list [data-id=\"oberon\"]').click()"); pg.wait_for_timeout(700)
    pg.click('[data-action="sk-icons"][data-sec="sk"]'); pg.wait_for_timeout(300)
    pg.locator("#dossier .skill .ln-ic").first.click(); pg.wait_for_timeout(250); pg.click(f'.ig-mine [data-ic="{key}"]'); pg.wait_for_timeout(900)
    held = pg.evaluate("(k) => " + ROSTER + ".filter((s) => Object.values(s.lineIcons || {}).includes(k)).length", key)
    check(f"an effect line takes it too ({held})", held == 1 and src(pg, ".ln-ic .ic.my") == key[2:])
    pg.locator("#dossier .skill .ln-ic").first.click(); pg.wait_for_timeout(250); pg.click("[data-ic-edit]"); pg.wait_for_timeout(100)
    while pg.locator("[data-ic-del]").count(): pg.locator("[data-ic-del]").first.click(); pg.wait_for_timeout(150)
    pg.keyboard.press("Escape"); pg.wait_for_timeout(200)
    check("taken off the list, the servants keep it", pg.evaluate(LIST) == [] and src(pg, ".ln-ic .ic.my") == key[2:])

    # ---------- backups ----------
    pg.evaluate("(k) => localStorage.setItem('spirit-origin-list:v1:myicons', JSON.stringify([{k: k, n: 'Zonnebloemen'}]))", key)
    with pg.expect_download() as dl: pg.evaluate("(() => { const b = document.createElement('button'); b.dataset.action = 'export'; document.body.appendChild(b); b.click(); b.remove(); })()")
    dl.value.save_as(f"{sp}/v080-backup.json"); d = json.load(open(f"{sp}/v080-backup.json", encoding="utf-8"))
    check("a backup has your list and the servants' icons", d["settings"]["icons"] == [{"k": key, "n": "Zonnebloemen"}] and key in json.dumps(d["servants"]))
    d["settings"]["icons"].append({"k": evil[0], "n": "bad"}); json.dump(d, open(f"{sp}/v080-backup.json", "w", encoding="utf-8"))
    q = b.new_context(viewport={"width": 1440, "height": 900}).new_page(); opened(q)
    inp = q.locator('input[type=file][accept*="json"]').first; inp.set_input_files(f"{sp}/v080-backup.json"); q.wait_for_timeout(600)
    q.evaluate("document.querySelector('[data-action=\"import-go\"]').click()"); q.wait_for_timeout(1500)
    check("importing it brings the list back, without what isn't a picture", q.evaluate(LIST) == [{"k": key, "n": "Zonnebloemen"}])
    q.evaluate("document.querySelector('[data-action=\"import-undo\"]').click()"); q.wait_for_timeout(800)
    check("Undo import takes it out again", q.evaluate(LIST) == [])

    # ---------- your other devices ----------
    q.evaluate("localStorage.setItem('spirit-origin-list:v1:sync', JSON.stringify({uid: 'u1', rev: 0, out: {}, ready: true}))")
    q.evaluate("(k) => localStorage.setItem('spirit-origin-list:v1:myicons', JSON.stringify([{k: k, n: 'Zonnebloemen'}]))", key)
    check("a change to the list is noted for syncing", "extras/myicons" in q.evaluate("JSON.parse(localStorage.getItem('spirit-origin-list:v1:sync')).out"))

    # ---------- on a phone ----------
    ph = b.new_context(viewport={"width": 390, "height": 844}, has_touch=True, is_mobile=True).new_page(); ph.add_init_script(INIT + "localStorage.setItem('spirit-origin-list:v1:myicons', " + json.dumps(json.dumps([{"k": key, "n": "Sunflower Battlefield"}])) + ");")
    ph.on("pageerror", lambda e: errs.append(str(e))); routes(ph); ph.goto(SEEDED + "#servants"); ph.wait_for_timeout(1300)
    ph.evaluate("document.querySelector('#view-servants .toolbar [data-action=\"ws-new\"]').click()"); ph.wait_for_timeout(300)
    ph.evaluate("document.querySelector('[data-ws=\"blank\"]').click()"); ph.wait_for_timeout(200)
    ph.evaluate("document.querySelector('[data-ws=\"blank-go\"][data-r=\"5\"]').click()"); ph.wait_for_timeout(400)
    ph.evaluate("(document.querySelector(\".ws-rail [data-i='5']\")).click()"); ph.wait_for_timeout(400)
    ph.evaluate("document.querySelector('.ws-skic').click()"); ph.wait_for_timeout(300); ph.evaluate("document.querySelector('[data-ic-edit]').click()"); ph.wait_for_timeout(200)
    ph.screenshot(path=f"{sp}/v080-phone.png")
    check("on a phone the rows fit", ph.evaluate("(() => { const g = document.querySelector('.ic-groups'); return g.scrollWidth <= g.clientWidth + 1; })()"))
    b.close()
if errs: print("page errors:", errs[:3])
print(f"FAILED {len(fails)}: {fails} errors {errs[:2]}" if fails or errs else "all passed")
sys.exit(1 if fails or errs else 0)
