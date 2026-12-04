import os
# 0.68.0: JP's story in the JP Chaldea. Noyr (4 Dec 2026): "You can also add JP's story now alongside everything we need."
# - The chapters only JP has (W in JP's data, from tools/fetch_jp_story.py: here as Atlas Academy listed them on 4 Dec
#   2026) come after NA's, in the order they opened: Ordeal Call IV in Ordeal Call, the Final Chapter at the end of
#   Part 2, and After Time's two in a part of their own. An older war that isn't a chapter (401) stays out.
# - Their names: Atlas Academy's English, else the page's own, with the Japanese title under the heading; a JP mark on
#   their chips; "Only on JP so far"; a link to Atlas Academy's page for the chapter.
# - Their sections and battles come from Atlas Academy's JP data (nice/JP, lang=en); NA's chapters still come from NA's.
# - "I'm here" on one of them, the chapters before it cleared, and "Cleared it" moving on from Ordeal Call IV to the
#   Final Chapter; its look on the other pages (its colours and the particles, since it has no drawn scene).
# - NA's Chaldea doesn't change: NA's chapters only, from NA's data.
# - The battle simulator's and the bond calculator's chapter lists have JP's chapters, and their events are JP's.
import sys, re, json
from playwright.sync_api import sync_playwright
sp = sys.argv[1]; URL = os.environ.get("FGI_URL") or "file://" + sp
SEEDED = f"{URL}/_seeded.html"
FX = os.path.join(os.path.dirname(os.path.abspath(__file__)), "fixtures", "story")
KEY = "spirit-origin-list:v1"
errs, fails = [], []
def check(label, ok):
    print(("PASS " if ok else "FAIL ") + label)
    if not ok: fails.append(label)
INIT = "localStorage.setItem('spirit-origin-list:v1:intro','1');localStorage.setItem('spirit-origin-list:v1:news','9.9.9');localStorage.setItem('spirit-origin-list:v1:summon',JSON.stringify({anim:false}))"
D = lambda y, m, d: int(__import__("calendar").timegm((y, m, d, 12, 0, 0)))
# (as tools/fetch_jp_story.py listed them on GitHub on 4 Dec 2026; the dates are the middle of each chapter's quests)
W = [{"id": i, "n": n, "ln": n, "jn": "", "b": "", "t": t, "q": 20} for i, n, t in [
    (100, "Singularity F", 0), (101, "First Singularity", 0), (300, "Prologue/Dec 26th, 2017", D(2017, 12, 26)), (311, "Lostbelt No.7", D(2023, 1, 20)),
    (400, "Ordeal Call Prologue", D(2023, 2, 10)), (402, "Ordeal Call I", D(2023, 7, 1)), (403, "Ordeal Call II", D(2024, 4, 1)), (404, "Ordeal Call III", D(2025, 2, 20))]]
W += [
    {"id": 401, "n": "Ordeal Call", "ln": "Ordeal Call", "jn": "オーディール・コール", "b": "", "t": D(2023, 6, 7), "q": 3},
    {"id": 405, "n": "", "ln": "", "jn": "奏章Ⅳ 人類裁決法廷 トリニティ・メタトロニオス", "b": "https://static.atlasacademy.io/JP/Banner/questboard_cap405.png", "t": D(2025, 5, 20), "q": 39},
    {"id": 407, "n": "Final Chapter", "ln": "Final Chapter", "jn": "終章", "b": "https://evil.example/plate.png", "t": D(2025, 12, 22), "q": 32},
    {"id": 500, "n": "アフタータイムのはじまり", "ln": "アフタータイムのはじまり", "jn": "アフタータイムのはじまり", "b": "", "t": D(2026, 1, 7), "q": 1},
    {"id": 501, "n": "？？？編 郷愁永巡刻盤 パスト・カルデア", "ln": "？？？編 郷愁永巡刻盤 パスト・カルデア", "jn": "？？？編 郷愁永巡刻盤 パスト・カルデア", "b": "", "t": D(2026, 6, 10), "q": 15}]
# JP's data as the page loads it, with W
def jp_data(route):
    path = re.sub(r"^.*?/data/", "data/", route.request.url.split("?")[0])
    d = json.load(open(os.path.join(sp, path), encoding="utf-8")); d["W"] = W
    route.fulfill(body=json.dumps(d), content_type="application/json")
# Atlas Academy: NA's chapters from the story fixtures; JP's from small ones made here
def jp_war(i, name):
    q = lambda k, sub, n, pe: {"id": 4000000 + i * 100 + k, "name": n, "type": "main", "chapterId": 1, "chapterSubId": sub, "chapterSubStr": "", "consume": 40,
                               "phases": [1, 2], "phasesWithEnemies": pe, "priority": 100 - k, "recommendLv": "90", "spotName": ""}
    return {"id": i, "name": name, "longName": name, "banner": f"https://static.atlasacademy.io/JP/Banner/questboard_cap{i}.png",
            "spots": [{"name": "法廷", "quests": [q(1, 1, "開廷", [1, 2]), q(2, 2, "審問", [1])]}]}
asked = []
def atlas(route):
    u = route.request.url; asked.append(u)
    H = {"Access-Control-Allow-Origin": "*"}
    m = re.search(r"/nice/JP/war/(\d+)\?lang=en$", u)
    if m: return route.fulfill(body=json.dumps(jp_war(int(m.group(1)), "-")), content_type="application/json", headers=H)
    if re.search(r"/nice/JP/quest/\d+/\d+\?lang=en$", u): return route.fulfill(path=f"{FX}/quest-1000000-1.json", content_type="application/json", headers=H)
    m = re.search(r"/nice/NA/war/(\d+)$", u); f = f"{FX}/war-{m.group(1)}.json" if m else ""
    if not m: m = re.search(r"/nice/NA/quest/(\d+)/(\d+)$", u); f = f"{FX}/quest-{m.group(1)}-{m.group(2)}.json" if m else ""
    if f and os.path.exists(f): return route.fulfill(path=f, content_type="application/json", headers=H)
    route.fulfill(status=404, body="{}", headers=H)
def page(ctx):
    pg = ctx.new_page(); pg.add_init_script(INIT); pg.on("pageerror", lambda e: errs.append(str(e)))
    pg.route("**/data/jp*.json", jp_data)
    pg.route("https://api.atlasacademy.io/**", atlas)
    pg.route("https://static.atlasacademy.io/**", lambda r: r.fulfill(path=f"{sp}/ph_face.png", content_type="image/png"))
    pg.route("https://fonts.**", lambda r: r.abort())
    return pg
def ready(pg, t=1800):
    pg.wait_for_function("document.querySelector('.card, .roster-empty, #view-servants')", timeout=15000); pg.wait_for_timeout(t)
def tab(pg, t):
    pg.evaluate(f"document.querySelector('[data-action=tab][data-tab={t}]').click()"); pg.wait_for_timeout(700)
CHIPS = "[...document.querySelectorAll('#story .st-ch')].map(b => ({w: +b.dataset.w, n: b.querySelector(':scope > b').childNodes[b.querySelector('.st-ok') ? 1 : 0].textContent, jp: !!b.querySelector('.st-jpk'), done: b.classList.contains('done')}))"
def part(pg, k):
    pg.click(f'#story [data-action="st-part"][data-k="{k}"]'); pg.wait_for_timeout(300); return pg.evaluate(CHIPS)

with sync_playwright() as p:
    b = p.chromium.launch()
    ctx = b.new_context(viewport={"width": 1360, "height": 900}); pg = page(ctx)
    pg.goto(SEEDED + "#home"); ready(pg)
    na = json.loads(pg.evaluate(f"localStorage['{KEY}']"))
    jp = {"servants": [dict(s, level=90) for s in na["servants"][:6]], "parties": [], "guests": []}
    pg.evaluate(f"localStorage.setItem('{KEY}:region', 'jp'); localStorage['{KEY}:jp'] = {json.dumps(json.dumps(jp))};")
    pg.reload(); ready(pg, 2200)
    check("the JP Chaldea is open", pg.evaluate("window.__fgiRegion.id()") == "jp")
    foot = pg.evaluate("(document.querySelector('.sf-brand p') || {}).textContent || ''")
    check(f"the footer says JP in the JP Chaldea ({foot[:60]})", "every JP servant" in foot)

    # ---------- the chapters ----------
    ch = {c["id"]: c for c in pg.evaluate("window.__fgiStory.chapters()")}
    check(f"JP's own chapters join NA's: Ordeal Call IV, the Final Chapter, After Time's two ({[i for i in ch if ch[i]['jp']]})", [i for i in ch if ch[i]["jp"]] == [405, 407, 500, 501])
    check("an older war that isn't a chapter (401, Ordeal Call's menu) stays out", 401 not in ch)
    check(f"the parts: Part 1, Part 1.5, Part 2, Ordeal Call, After Time ({pg.evaluate('window.__fgiStory.parts()')})", pg.evaluate("window.__fgiStory.parts()") == ["1", "1.5", "2", "oc", "at"])
    check(f"each in its part ({[(i, ch[i]['part']) for i in (405, 407, 500, 501)]})", ch[405]["part"] == "oc" and ch[407]["part"] == "2" and ch[500]["part"] == "at" and ch[501]["part"] == "at")
    check(f"names: Atlas's English where it has it, else the page's own ({[(ch[i]['n'], ch[i]['ln']) for i in (405, 407, 500, 501)]})",
          ch[405]["n"] == "Trinity Metatronios" and ch[405]["ln"] == "Ordeal Call IV: Trinity Metatronios" and ch[407]["n"] == "Final Chapter"
          and ch[500]["n"] == "After Time" and ch[501]["n"] == "Past Chaldea" and ch[405]["jn"].startswith("奏章Ⅳ"))
    check(f"a look picked from the name ({[(i, ch[i]['m']) for i in (405, 407, 500, 501)]})", (ch[405]["m"], ch[407]["m"], ch[500]["m"], ch[501]["m"]) == ("beams", "rings", "snow", "embers"))
    check("NA's chapters still come from NA's data, JP's from JP's (in English where Atlas has it)",
          pg.evaluate("window.__fgiStory.nice(404, 'war/404')") == "https://api.atlasacademy.io/nice/NA/war/404"
          and pg.evaluate("window.__fgiStory.nice(405, 'war/405')") == "https://api.atlasacademy.io/nice/JP/war/405?lang=en"
          and pg.evaluate("window.__fgiStory.nice(80442, 'war/80442')") == "https://api.atlasacademy.io/nice/JP/war/80442?lang=en")

    tab(pg, "story")
    oc = part(pg, "oc")
    check(f"Ordeal Call ends with Trinity Metatronios, marked JP ({[(c['w'], c['n'], c['jp']) for c in oc]})", [c["w"] for c in oc] == [400, 402, 403, 404, 405] and oc[-1]["jp"] and not oc[-2]["jp"] and oc[-1]["n"] == "Trinity Metatronios")
    p2 = part(pg, "2")
    check(f"Part 2 ends with the Final Chapter, after Nahui Mictlan ({[c['w'] for c in p2][-3:]})", [c["w"] for c in p2][-2:] == [311, 407] and p2[-1]["jp"])
    at = part(pg, "at")
    check(f"After Time: the beginning, then Past Chaldea ({[(c['w'], c['n']) for c in at]})", [c["w"] for c in at] == [500, 501])
    plates = pg.evaluate("Object.fromEntries([...document.querySelectorAll('#story .st-ch')].map(b => [b.dataset.w, (b.querySelector('img.st-cap') || {}).src || '']))")
    part(pg, "oc")
    p405 = pg.evaluate("(document.querySelector('#story .st-ch[data-w=\"405\"] img.st-cap') || {}).src || ''")
    check(f"plates: JP's own, from Atlas Academy only ({p405})", p405.startswith("https://static.atlasacademy.io/JP/Banner/questboard_cap405"))
    part(pg, "2")
    p407 = pg.evaluate("(document.querySelector('#story .st-ch[data-w=\"407\"] img.st-cap') || {}).src || ''")
    check(f"(a plate from anywhere else isn't used: {p407 or 'the drawn one'})", "evil" not in p407)

    # ---------- a chapter of JP's own ----------
    part(pg, "oc"); asked.clear()
    pg.click('#story .st-ch[data-w="405"]'); pg.wait_for_timeout(1200)
    check(f"its sections come from JP's data ({[u for u in asked if 'nice' in u][:3]})", any(u.endswith("/nice/JP/war/405?lang=en") for u in asked) and not any("/nice/NA/war/405" in u for u in asked))
    t = pg.evaluate("(() => { const c = document.querySelector('#story .st-chapter'); return {h: c.querySelector('h3').textContent, jn: (c.querySelector('.st-jn') || {}).textContent, lang: (c.querySelector('.st-jn') || {lang: ''}).lang, only: !!c.querySelector('.st-only'), at: [...c.querySelectorAll('.st-guides a')].map(a => a.href), rows: c.querySelectorAll('.st-row').length}; })()")
    check(f"the heading: its English name, the Japanese one under it, 'Only on JP so far' ({t})", t["h"] == "Ordeal Call IV: Trinity Metatronios" and t["jn"].startswith("奏章Ⅳ") and t["lang"] == "ja" and t["only"])
    check(f"a link to Atlas Academy's page for the chapter ({t['at']})", t["at"] == ["https://apps.atlasacademy.io/db/JP/war/405"])
    check(f"its sections ({t['rows']})", t["rows"] == 2)
    pg.wait_for_timeout(600)
    check(f"its battles from JP's data too ({[u for u in asked if '/quest/' in u][:2]})", any(re.search(r"/nice/JP/quest/40405\d+/1\?lang=en$", u) for u in asked))
    en = pg.evaluate("document.querySelectorAll('#story .st-fight .st-en').length")
    check(f"each battle's enemies ({en})", en > 0)

    # ---------- you're there ----------
    pg.click('#story [data-action="st-here"]'); pg.wait_for_timeout(500)
    pos = pg.evaluate("JSON.parse(localStorage.getItem('spirit-origin-list:v1:story') || '{}').pos")
    check(f"'I'm here' on Ordeal Call IV, kept in the JP Chaldea ({pos})", pos and pos["w"] == 405)
    raw = pg.evaluate("[localStorage.getItem.call(localStorage, 'x'), window.__fgiRegion.jpKey('spirit-origin-list:v1:story')]")
    check("(under the JP Chaldea's key: NA's story place doesn't move)", raw[1] == "spirit-origin-list:v1:jp:story")
    pg.reload(); ready(pg, 1500); tab(pg, "story"); pg.wait_for_timeout(900)
    line = pg.inner_text("#story .st-pos")
    check(f"after a reload: still there, and every chapter before it cleared ({line})", "Trinity Metatronios" in line and "29 chapters cleared" in line)
    oc = part(pg, "oc")
    check("Ordeal Call's other chapters are cleared", all(c["done"] for c in oc if c["w"] != 405))
    sb = pg.evaluate("(() => { const bg = document.getElementById('story-bg'); return bg ? {on: bg.classList.contains('on'), m: bg.dataset.m, parts: bg.querySelectorAll('.sb-parts i').length, sc: bg.querySelectorAll('.sc').length} : null; })()")
    tab(pg, "home"); pg.wait_for_timeout(600)
    sb = pg.evaluate("(() => { const bg = document.getElementById('story-bg'); return bg ? {on: bg.classList.contains('on'), m: bg.dataset.m, parts: bg.querySelectorAll('.sb-parts i').length, sc: bg.querySelectorAll('.sc').length} : null; })()")
    check(f"its look on the other pages: its colours and particles, no drawn scene ({sb})", sb and sb["on"] and sb["m"] == "beams" and sb["parts"] >= 4 and sb["sc"] == 0)
    tab(pg, "story")
    # the last fight of Ordeal Call IV, then Cleared it: on to the Final Chapter
    pg.click('#story .st-ch[data-w="405"]'); pg.wait_for_timeout(900)
    pg.click('#story .st-row[data-q="4040502"] [data-action="st-q"]'); pg.wait_for_timeout(700)
    pg.click('#story [data-action="st-here"]'); pg.wait_for_timeout(400)
    pg.click('#story [data-action="st-next"]'); pg.wait_for_timeout(1200)
    pos = pg.evaluate("JSON.parse(localStorage.getItem('spirit-origin-list:v1:story') || '{}')")
    toast = pg.evaluate("document.getElementById('toast').textContent")
    check(f"'Cleared it' at the end of Ordeal Call IV: on to the Final Chapter, in Part 2 ({pos.get('pos')}, {pos.get('part')}, {toast})", pos["pos"]["w"] == 407 and pos["part"] == "2" and "Final Chapter" in toast)
    pg.screenshot(path=f"{sp}/out/v68-jp-story.png")

    # ---------- the battle simulator: JP's chapters, from JP's data ----------
    tab(pg, "battle"); pg.click('#battle [data-bt-src="quest"]'); pg.wait_for_timeout(500)
    o = pg.evaluate("(() => { const s = document.querySelector('#battle select[data-bt-war]'); return s ? {opt: (s.querySelector('option[value=\"405\"]') || {}).textContent, groups: [...s.querySelectorAll('optgroup')].map(g => g.label)} : null; })()")
    check(f"the battle simulator lists JP's chapters ({o})", o and o["opt"] == "Ordeal Call IV: Trinity Metatronios" and "Events on NA" not in o["groups"])
    asked.clear(); pg.select_option('#battle select[data-bt-war]', "405"); pg.wait_for_timeout(900)
    f = pg.evaluate("[...document.querySelectorAll('#battle select[data-bt-fight] option')].map(o => o.value).filter(Boolean)")
    if f: pg.select_option('#battle select[data-bt-fight]', f[0]); pg.wait_for_timeout(900)
    # (the chapter itself was kept from the Story page)
    check(f"and takes its battles from JP's data ({[u for u in asked if 'nice' in u][:3]})", any(re.search(r"/nice/JP/quest/\d+/\d+\?lang=en$", u) for u in asked) and not any("/nice/NA/" in u for u in asked))
    ctx.close()

    # ---------- NA's Chaldea doesn't change ----------
    ctx = b.new_context(viewport={"width": 1360, "height": 900}); pg = page(ctx)
    pg.goto(SEEDED + "#story"); ready(pg); asked.clear()
    ch = pg.evaluate("window.__fgiStory.chapters()")
    check(f"NA: NA's chapters only ({len(ch)}), no After Time", len(ch) == 29 and not any(c["jp"] for c in ch) and "at" not in pg.evaluate("window.__fgiStory.parts()"))
    pg.click('#story [data-action="st-part"][data-k="2"]'); pg.wait_for_timeout(300); pg.click('#story .st-ch[data-w="311"]'); pg.wait_for_timeout(900)
    check("NA: from NA's data", any(u.endswith("/nice/NA/war/311") for u in asked) and not any("/nice/JP/" in u for u in asked))
    check("NA: JP's words aren't used for NA's events either", pg.evaluate("window.__fgiStory.nice(80442, 'war/80442')") == "https://api.atlasacademy.io/nice/NA/war/80442")
    ctx.close()
    b.close()

check(f"no page errors ({errs[:3]})", not errs)
print(f"\n{len(fails)} failed" if fails else "\nall passed"); sys.exit(1 if fails else 0)
