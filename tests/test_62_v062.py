import os
# 0.62.0: two regions (src/boot.js, 72-regions.js). NA | JP under the logo and in Settings; JP opens the JP Chaldea,
# which starts empty, has JP's data (site/data/jp-<hash>.json) and keeps everything under spirit-origin-list:v1:jp…,
# so the NA Chaldea is never touched. How the page looks is the same in both.
import sys, json
from playwright.sync_api import sync_playwright
sp = sys.argv[1]; URL = os.environ.get("FGI_URL") or "file://" + sp
SEEDED = f"{URL}/_seeded.html"
KEY = "spirit-origin-list:v1"
errs, fails = [], []
def check(label, ok):
    print(("PASS " if ok else "FAIL ") + label)
    if not ok: fails.append(label)
INIT = "localStorage.setItem('spirit-origin-list:v1:intro','1');localStorage.setItem('spirit-origin-list:v1:news','9.9.9');"
RG = "window.__fgiRegion"
# (straight from storage: in the JP Chaldea, getItem itself answers with the JP Chaldea's keys)
def raw(pg, k): return pg.evaluate(f"(() => {{ const v = localStorage[{json.dumps(k)}]; return v === undefined ? null : v; }})()")
def keys(pg): return pg.evaluate("(() => { const o = []; for (let i = 0; i < localStorage.length; i++) o.push(localStorage.key(i)); return o.sort(); })()")
def ready(pg, ms=1800): pg.wait_for_timeout(ms); pg.wait_for_function(f"!!{RG}", timeout=15000)
def jp_asked(pg): return pg.evaluate("performance.getEntriesByType('resource').filter((e) => /\\/data\\/jp/.test(e.name)).length")

with sync_playwright() as p:
    b = p.chromium.launch()
    ctx = b.new_context(viewport={"width": 1280, "height": 860})
    ctx.add_init_script(INIT); ctx.route("https://**", lambda r: r.abort())
    pg = ctx.new_page(); pg.on("pageerror", lambda e: errs.append(str(e)))
    pg.goto(SEEDED + "#home"); ready(pg)
    na_roster = raw(pg, KEY); na_n = pg.evaluate(f"{RG}.count('na')")
    check(f"NA as before: the NA Chaldea ({na_n} servants), NA's data, nothing of JP's asked for", pg.evaluate(f"{RG}.id()") == "na" and na_n > 0 and jp_asked(pg) == 0)
    na_all = pg.evaluate(f"{RG}.servants()")
    pill = pg.locator("#side .rg-pill")
    check("the switch is under the logo: NA pressed", pill.count() == 1 and pill.locator('[data-v="na"]').get_attribute("aria-pressed") == "true"
          and pill.locator('[data-v="jp"]').get_attribute("aria-pressed") == "false" and "not opened yet" in pill.locator('[data-v="jp"]').get_attribute("title"))
    pg.evaluate("location.hash = '#settings'"); pg.wait_for_timeout(500)
    card = pg.locator("#view-settings .set-region")
    check(f"Settings starts with Region, with both Chaldeas ({card.locator('.rg-counts').inner_text()!r})", card.count() == 1
          and pg.evaluate("document.querySelector('#view-settings .set-grid').firstElementChild.classList.contains('set-region')")
          and f"NA Chaldea: {na_n} servants" in card.locator(".rg-counts").inner_text() and "JP Chaldea: not opened yet" in card.locator(".rg-counts").inner_text())
    pg.evaluate("localStorage.setItem('spirit-origin-list:v1:theme', 'dark')")
    na_fav = raw(pg, KEY + ":favourite")

    # ---------- to JP ----------
    pg.evaluate("location.hash = '#home'"); pg.wait_for_timeout(300)
    pg.click('#side .rg-pill [data-v="jp"]')
    pg.wait_for_timeout(150)
    check("switching fades to the other Chaldea's name", pg.locator(".rg-going").count() == 1 and "JP Chaldea" in pg.locator(".rg-going").inner_text())
    ready(pg, 2500)
    jp_all = pg.evaluate(f"{RG}.servants()")
    check(f"JP: the JP Chaldea, with JP's data ({jp_all} servants, NA has {na_all})", pg.evaluate(f"{RG}.id()") == "jp" and jp_all > na_all and raw(pg, KEY + ":region") == "jp"
          and "rg-jp" in pg.evaluate("document.documentElement.className") and "rg-wait" not in pg.evaluate("document.documentElement.className"))
    check("it starts empty", pg.evaluate(f"{RG}.count('jp')") == 0 and pg.evaluate("document.querySelectorAll('#list > .row').length") == 0)
    body = lambda s: {k: v for k, v in json.loads(s).items() if k != "savedAt"}
    check("the NA Chaldea is as it was (the NA page saved itself on the way out, as always)", body(raw(pg, KEY)) == body(na_roster) and pg.evaluate(f"{RG}.count('na')") == na_n)
    na_roster = raw(pg, KEY)  # from here on, not a byte of it may change
    x = pg.evaluate(f"{RG}.find(440)")
    check(f"a servant NA doesn't have yet, in English ({x and x['n']}, {x and x['sk']})", x and x["n"] == "Lilith" and x["img"].endswith("/JP/") and all(n and not any("぀" <= ch <= "鿿" for ch in n) for n in x["sk"])
          and all(len(e) > 0 for e in x["e"]))
    ce = pg.evaluate(f"{RG}.ce(1937)")
    check(f"JP's Craft Essences, in NA's words where NA has them ({ce})", ce and ce["e"] and "NP Gain" in ce["e"][0])
    check(f"and JP's Mystic Codes, Command Codes and Class Score boards ({pg.evaluate(f'{RG}.mc()')}, {pg.evaluate(f'{RG}.cc()')}, {pg.evaluate(f'{RG}.boards()')})",
          pg.evaluate(f"{RG}.mc()") > 20 and pg.evaluate(f"{RG}.cc()") > 200 and pg.evaluate(f"{RG}.boards()") == 9)
    check("the switch: JP pressed; the look is shared (dark stays dark)", pg.locator('#side .rg-pill [data-v="jp"]').get_attribute("aria-pressed") == "true"
          and pg.evaluate("document.documentElement.getAttribute('data-theme')") == "dark")
    hello = pg.locator("#view-home .rg-hello")
    check("Home says what the JP Chaldea is", hello.count() == 1 and "starts empty" in hello.inner_text() and "NA Chaldea is untouched" in hello.inner_text())
    check("NA's news isn't shown in it", "JP's events" in pg.locator(".hb-events").inner_text())
    # Past Chaldea: JP's, linking to JP's Atlas Academy pages; summon one
    pg.evaluate("location.hash = '#past'"); pg.wait_for_timeout(900)
    check("Past Chaldea says JP", "on the JP server" in pg.locator(".pc-intro").inner_text())
    pg.fill('input[placeholder="Search names, NPs or traits"]', "Lilith"); pg.wait_for_timeout(600)
    pg.click('.pc-card[data-no="440"]'); pg.wait_for_timeout(700)
    check("its servant pages link to JP's Atlas Academy", pg.locator('a[href="https://apps.atlasacademy.io/db/JP/servant/440"]').count() == 1)
    pg.click('.pcd-panel [data-action="pc-add"]'); pg.wait_for_timeout(900)
    if pg.locator('.pcd-panel [data-action="pc-close"]').count(): pg.click('.pcd-panel [data-action="pc-close"]'); pg.wait_for_timeout(400)
    # and a ★1 (no ceremony) summoned to the roster
    pg.evaluate("location.hash = '#past'"); pg.wait_for_timeout(600)
    pg.fill('input[placeholder="Search names, NPs or traits"]', "Arash"); pg.wait_for_timeout(600)
    pg.click('.pc-card[data-no="16"]'); pg.wait_for_timeout(500)
    pg.click('.pcd-panel [data-action="pc-summon"]')
    pg.wait_for_function("document.getElementById('summon').classList.contains('info')", timeout=30000)
    pg.click(".sm-done"); pg.wait_for_timeout(900)
    jp_store = json.loads(raw(pg, KEY + ":jp") or "{}"); sv = jp_store.get("servants", [])
    check(f"a Guest and a summon, into the JP Chaldea under its own key ({[(s.get('name'), bool(s.get('wish'))) for s in sv]})",
          sorted((s.get("name"), bool(s.get("wish"))) for s in sv) == [("Arash", False), ("Lilith", True)] and raw(pg, KEY) == na_roster)
    jp_store["servants"] = [s for s in sv if not s.get("wish")] + [s for s in sv if s.get("wish")]
    # every page opens in the JP Chaldea without an error
    tabs = pg.evaluate("Array.from(document.querySelectorAll('nav.tabs .tab')).map((t) => t.dataset.tab)")
    n0 = len(errs)
    for tb in tabs + ["settings"]:
        pg.evaluate(f"location.hash = '#{tb}'"); pg.wait_for_timeout(700)
    pg.evaluate("location.hash = '#servants'"); pg.wait_for_timeout(500)
    check(f"every page opens in it without an error ({len(tabs)} pages; {errs[n0:n0 + 2]})", len(tabs) >= 12 and len(errs) == n0)
    # favourite: one per Chaldea
    pg.evaluate("location.hash = '#servants'"); pg.wait_for_timeout(600)
    pg.click("#list > .row >> nth=0"); pg.wait_for_timeout(700)
    pg.click("#dossier .fav-btn"); pg.wait_for_timeout(400)
    check("a favourite in the JP Chaldea is the JP Chaldea's", raw(pg, KEY + ":jp:favourite") == pg.evaluate("document.querySelector('#list > .row').dataset.id") and raw(pg, KEY + ":favourite") == na_fav)
    ks = keys(pg)
    check(f"nothing new under NA's names (only JP's and what both share) ({[k for k in ks if not k.startswith(KEY + ':jp')]})",
          all(k.startswith(KEY + ":jp") or k in (KEY, KEY + ":region", KEY + ":theme", KEY + ":intro", KEY + ":news", KEY + ":fps", KEY + ":live", KEY + ":statsync", KEY + ":ui", KEY + ":past", KEY + ":favourite", KEY + ":scroll") for k in ks))
    # another tab's NA roster never lands in the JP Chaldea; another JP tab's does
    pg.evaluate(f"window.dispatchEvent(new StorageEvent('storage', {{key: '{KEY}', newValue: JSON.stringify({{servants: [], parties: [], guests: []}}), storageArea: localStorage}}))"); pg.wait_for_timeout(300)
    rows = pg.evaluate("document.querySelectorAll('#list > .row').length")
    check(f"an NA tab's change doesn't reach the JP Chaldea ({rows})", rows >= 1 and json.loads(raw(pg, KEY + ":jp"))["servants"] == jp_store["servants"] or len(json.loads(raw(pg, KEY + ":jp"))["servants"]) == 2)
    two = {"servants": jp_store["servants"] + [dict(jp_store["servants"][0], id="x-two", name="Second")], "parties": [], "guests": []}
    pg.evaluate(f"window.dispatchEvent(new StorageEvent('storage', {{key: '{KEY}:jp', newValue: {json.dumps(json.dumps(two))}, storageArea: localStorage}}))"); pg.wait_for_timeout(400)
    check(f"another JP tab's does ({pg.evaluate('document.querySelectorAll(`#list > .row`).length')} rows, were {rows})", pg.evaluate("document.querySelectorAll('#list > .row').length") == rows + 1)
    pg.evaluate(f"window.dispatchEvent(new StorageEvent('storage', {{key: '{KEY}:jp', newValue: {json.dumps(json.dumps(jp_store))}, storageArea: localStorage}}))"); pg.wait_for_timeout(300)
    # a backup says it's the JP Chaldea's
    pg.evaluate("location.hash = '#settings'"); pg.wait_for_timeout(500)
    pg.click("#btn-export"); pg.wait_for_timeout(200)
    with pg.expect_download() as dl: pg.click('#export-menu [data-action="export"]')
    d = dl.value; body = json.loads(open(d.path(), encoding="utf-8").read())
    check(f"a backup from it is named and marked JP ({d.suggested_filename})", d.suggested_filename.startswith("spirit-origin-list-jp-backup-") and body.get("region") == "jp" and len(body["servants"]) == 2)
    check(f"Settings counts both ({pg.locator('.rg-counts').inner_text()!r})", f"NA Chaldea: {na_n} servants" in pg.locator(".rg-counts").inner_text() and "JP Chaldea: 1 servant." in pg.locator(".rg-counts").inner_text())
    pg.screenshot(path=f"{sp}/out/v62-jp-settings.png")

    # ---------- the menu across the top, and a phone ----------
    pg.evaluate("location.hash = '#home'"); pg.wait_for_timeout(300)
    pg.evaluate("localStorage.setItem('spirit-origin-list:v1:ui', JSON.stringify({nav: 'top'}))"); pg.reload(); ready(pg)
    pr, lr = pg.locator("#side .rg-pill").bounding_box(), pg.locator("#side .brand-logo:visible").bounding_box()
    check(f"with the menu on top: beside the logo, inside the bar ({pr})", pr and lr and pr["x"] > lr["x"] + lr["width"] - 1 and pr["y"] >= 0 and pr["y"] + pr["height"] <= 60)
    pg.screenshot(path=f"{sp}/out/v62-top.png", clip={"x": 0, "y": 0, "width": 1280, "height": 120})
    pg.evaluate("localStorage.removeItem('spirit-origin-list:v1:ui')")
    ph = ctx.new_page(); ph.set_viewport_size({"width": 390, "height": 844}); ph.on("pageerror", lambda e: errs.append(str(e)))
    ph.goto(SEEDED + "#home"); ready(ph)
    check("a phone's bar says JP", ph.locator(".top-bar .rg-badge").is_visible() and ph.locator(".top-bar .rg-badge").inner_text() == "JP")
    ph.close()

    # ---------- Start fresh in JP: only the JP Chaldea ----------
    pg.evaluate("location.hash = '#home'"); pg.wait_for_timeout(300)
    pg.click('[data-action="sf-open"] >> nth=0'); pg.wait_for_timeout(400)
    txt = pg.locator(".sf-panel").inner_text()
    check("Start fresh says it empties the JP Chaldea", "JP Chaldea" in txt and "NA Chaldea isn't touched" in txt)
    pg.fill("[data-sf-word]", "START FRESH"); pg.wait_for_timeout(100)
    pg.click('[data-action="sf-go"]'); ready(pg, 2500)
    got = [pg.evaluate(f"{RG}.count('jp')"), raw(pg, KEY) == na_roster, raw(pg, KEY + ":favourite") == na_fav, raw(pg, KEY + ":region"), raw(pg, KEY + ":theme"), raw(pg, KEY + ":jp:favourite"), [k for k in keys(pg) if k.startswith(KEY + ":jp")]]
    # (the favourite stays through Start fresh, as NA's does: it's with the settings)
    check(f"emptied: the JP Chaldea's servants gone, the NA Chaldea and the shared look kept ({got})", got[:5] == [0, True, True, "jp", "dark"] and json.loads(raw(pg, KEY + ":jp"))["servants"] == [])

    # ---------- back to NA, from Settings ----------
    pg.evaluate("location.hash = '#settings'"); pg.wait_for_timeout(500)
    pg.click('#view-settings [data-action="rg-set"][data-v="na"]'); ready(pg, 2500)
    check(f"NA again: the NA Chaldea as it was, NA's data", pg.evaluate(f"{RG}.id()") == "na" and raw(pg, KEY + ":region") is None and raw(pg, KEY) == na_roster
          and pg.evaluate(f"{RG}.servants()") == na_all and "rg-jp" not in pg.evaluate("document.documentElement.className"))
    pg.close()

    # ---------- JP's data can't be had: the NA Chaldea, saying why ----------
    bad = b.new_context(viewport={"width": 1280, "height": 860}); bad.add_init_script(INIT + "if (!sessionStorage.getItem('t62')) { sessionStorage.setItem('t62', '1'); localStorage.setItem('spirit-origin-list:v1:region', 'jp'); }")
    bad.route("https://**", lambda r: r.abort()); bad.route("**/data/jp*.json", lambda r: r.fulfill(status=404, body="no"))
    q = bad.new_page(); q.on("pageerror", lambda e: errs.append(str(e)))
    q.goto(SEEDED + "#home"); ready(q, 2500)
    card = q.locator(".rg-hello.rg-err")
    check("no JP data: the NA Chaldea opens, and says why", q.evaluate(f"{RG}.id()") == "na" and q.evaluate(f"{RG}.want()") == "jp" and card.count() == 1 and "Try JP again" in card.inner_text()
          and q.evaluate(f"{RG}.count('na')") > 0 and q.evaluate(f"{RG}.count('jp')") == 0)
    q.click('.rg-hello [data-v="na"]'); ready(q, 2000)
    check("Stay on NA forgets JP", q.evaluate(f"{RG}.want()") == "na" and q.locator(".rg-hello").count() == 0)
    bad.close()
    check(f"no page errors ({errs[:2]})", not errs)
    b.close()

print("ALL PASSED" if not fails and not errs else f"FAILED {len(fails)}: {fails} errors {errs}")
sys.exit(1 if fails or errs else 0)
