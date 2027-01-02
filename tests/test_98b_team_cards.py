import os
# Team cards (98b-team-cards.js; item 27): the FGA command of a plan that was written out by hand, and of skills with a choice;
# saving, the list, a link opened by somebody else, what a broken or hostile link does, and a backup.
import gzip, json, re, sys
from playwright.sync_api import sync_playwright
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sp = sys.argv[1]; URL = os.environ.get("FGI_URL") or "file://" + sp
SEEDED = f"{URL}/_seeded.html"
errs, fails = [], []
def check(label, ok):
    print(("PASS " if ok else "FAIL ") + label)
    if not ok: fails.append(label)
KEY = "spirit-origin-list:v1"; Q = 93020403  # three waves of Casters
FILE = json.load(gzip.open(os.path.join(ROOT, "tests", "fixtures", "quests.json.gz")))["file"]
SVT = {s["collectionNo"]: s for s in json.load(gzip.open(os.path.join(ROOT, "data", "atlas", "servants.json.gz"))) if s["type"] in ("normal", "heroine")}
ID = {s["id"]: n for n, s in SVT.items()}; L, E = ID[1001600], ID[3300200]
def page(b, w=1440, h=900, init=""):
    ctx = b.new_context(viewport={"width": w, "height": h}); ctx.grant_permissions(["clipboard-read", "clipboard-write"]) if URL.startswith("http") else None
    ctx.add_init_script(f"if (!localStorage.getItem('{KEY}:intro')) {{ localStorage.setItem('{KEY}:intro','1');localStorage.setItem('{KEY}:news','9.9.9'); }} window.__qstNow=1798869600;window.__tnEffort=.35;" + init)
    pg = ctx.new_page(); pg.set_default_timeout(30000); pg.on("pageerror", lambda e: errs.append(str(e)))
    pg.route(re.compile("^https://"), lambda r: r.fulfill(path=f"{sp}/ph_face.png", content_type="image/png") if "static.atlasacademy.io" in r.request.url else r.abort())
    pg.route(re.compile("/data/quests"), lambda r: r.fulfill(json=FILE, headers={"Access-Control-Allow-Origin": "*"}))
    return ctx, pg
def u(no, atk, np=1, sk=(10, 10, 10), ce=0, f=0): return {"n": no, "f": f, "a": atk, "l": np, "v": -1, "w": [-1, -1, -1], "s": list(sk), "p": [0, 0], "c": ce}
# the Salem Courtroom team (Noyr, 1 Jan): Larva with Magical Sion's 50%, Space Ereshkigal, two Oberons, Combat Uniform
CARD = {"q": [Q, 1], "u": [u(L, 13917, ce=[34, 0, 1]), u(E, 15087, 2, ce=[34, 0, 1]), u(316, 13928), u(316, 14928, f=1)], "m": [20, 1],
        "p": {"a": [[2, 0, 0, 0, 0], [1, 0, 0, 0, 0], [1, 1, 0, 0, 0], [3, 0, 1, 0, 0], [0, 1, 1, 0, 0], [0, 0, 2, 0, 0], [0, 2, 2, 0, 0], [2, 1, 2, 0, 0], [3, 1, 2, 0, 0], [2, 2, 2, 0, 0], [-1, 0, 2, 0, 0]], "x": [1, 1, 3], "n": [[1], [0], [0]]}}
# a made-up fight: weak enemies, so that only the writing of the command matters
FGA = """async ([card, waves]) => { const C = window.__fgiTeams; await window.__fgiTurns.data();
  const q = {id: 99999, ph: 1, fld: [], st: waves.map((w) => ({e: w.map((hp) => ({n: "x", c: "saber", a: "earth", hp: hp, tr: []}))}))};
  const t = C.team(C.clean(card), q); return [C.fga(t), t.r.ok]; }"""
def made(us, acts, nps, x=0, m=0): return {"q": [99999, 1], "u": us, "m": m, "p": {"a": acts, "x": x, "n": nps}}
full = [34, 4, 100]

with sync_playwright() as p:
    b = p.chromium.launch(); ctx, pg = page(b); pg.goto(SEEDED + f"#quest/{Q}"); pg.wait_for_selector("#qst-teams [data-tn=go]")
    ph = next(q["ph"] for q in FILE["q"] if q["id"] == Q); CARD["q"][1] = ph

    # ---------- the command ----------
    r = pg.evaluate("""async (c) => { const C = window.__fgiTeams; await window.__fgiTurns.data(); const d = await window.__fgiQuests.data(), t = C.team(C.clean(c), d.by.get(c.q[0])); return [C.fga(t), t.r.ok, t.r.worst]; }""", CARD)
    # Ereshkigal is 2nd, so d and e; the friend's Oberon takes her place (x21) and is 2nd from there
    want = "gde5,#,bx21d4,#,ahi1"; print("   ", r[0] and r[0]["cmd"], r[1], r[2])
    c = r[0]["cmd"]; w = c.split(",#,"); check("three waves, in the order they're played", r[1] and len(w) == 3 and w[0] == "gde5" and w[1] == "bx21d4" and sorted(re.findall(r"[a-l]\d?", w[2][:-1])) == sorted(["a", "c", "h1", "e1", "i1", "j"]) and w[2][-1] == "4")
    K = 373
    name = lambda x: next(n for n, s in SVT.items() if s["name"] == x)
    one = [[1000]]
    r = pg.evaluate(FGA, [made([u(K, 12000, ce=full), u(316, 12000)], [[0, 0, 0, 0, 0], [0, 1, 0, 1, 0]], [[0], [], []]), one]); print("    command:", r)
    check("Kukulcan's choices: [Ch2A], and with an ally's place behind it", r[0] is not None and r[0]["cmd"].startswith("a[Ch2A]") and r[0]["cmd"].endswith("4") and "b" in r[0]["cmd"])
    r = pg.evaluate(FGA, [made([u(name("Kishinami Hakuno"), 12000, ce=full)], [[0, 2, 0, 0, 2]], [[0], [], []]), one]); print("    command:", r); check("three choices: [Ch3C]", r[0]["cmd"] == "c[Ch3C]4")
    r = pg.evaluate(FGA, [made([u(11, 12000, ce=full)], [[0, 2, 0, 0, 0]], [[0], [], []]), one]); print("    command:", r); check("Emiya keeps the Buster one: the right of the two", r[0]["cmd"] == "c84")
    BR = name("Brynhild"); r = pg.evaluate(FGA, [made([u(316, 12000), u(BR, 12000, ce=full)], [[1, 2, 0, 0, 0]], [[1], [], []]), one]); print("    command:", r); check("a skill that asks for somebody gets somebody", re.fullmatch(r"f\d5", r[0]["cmd"]) is not None)
    r = pg.evaluate(FGA, [made([u(BR, 12000, ce=full)], [], [[0], [], []]), [[100, 100, 900]]]); check("no command for what isn't a clear", r == [None, False])
    # Brynhild hits one enemy a turn: the strongest first. The third enemy stands on the left.
    r = pg.evaluate("""async ([card, waves]) => { const T = window.__fgiTurns, C = window.__fgiTeams; const q = {id: 99999, ph: 1, fld: [], st: waves.map((w) => ({e: w.map((hp) => ({n: "x", c: "saber", a: "earth", hp: hp, tr: []}))}))}, t = C.team(C.clean(card), q);
      t.r = {ok: true}; return C.fga(t); }""", [made([u(BR, 12000, ce=full), u(BR, 12000, ce=full), u(BR, 12000, ce=full)], [], [[0], [1], [2]]), [[100, 100, 900]]]); print("    command:", r)
    check("turns in one wave are a comma, and it points at who has to fall", r is not None and r["cmd"] == "t14,t35,6")

    # ---------- keeping one ----------
    pg.click('#qst-teams [data-tn="go"]'); pg.wait_for_function("window.__fgiTurns.state.run"); pg.wait_for_function("!window.__fgiTurns.state.run"); pg.wait_for_selector("#qst-teams .tn-b .tn-team[open] .tc-fga code")
    cmds = pg.evaluate("""() => { const T = window.__fgiTurns, C = window.__fgiTeams; return T.state.list.map((t) => { const f = C.fga(t); return [f && f.cmd, t.P.nps.flat().length, t.P.acts.length + (t.P.sw ? 1 : 0)]; }); }"""); print("    commands:", [x[0] for x in cmds])
    full_re = re.compile(r"^(?:(?:t[123])?(?:[a-i](?:\((?:\[Ch[23][ABC]\]|\[Np3[ABC]\]|[123])+\)|\[(?:Ch[23]|Np3)[ABC]\]|[12378M])?|[jkl][123]?|x[123][123]|[456])|0|,#,|,)+$")
    check(f"every team found has a command that FGA can read ({len(cmds)})", len(cmds) > 0 and all(x[0] and full_re.match(x[0]) and x[0].count(",#,") == 2 for x in cmds))
    first = pg.locator("#qst-teams .tn-b .tn-team").first; cmd = first.locator("code").inner_text()
    if URL.startswith("http"): first.locator('[data-tc="fga"]').click(); pg.wait_for_function("document.getElementById('toast').textContent.includes('copied')"); check("Copy command copies it", pg.evaluate("navigator.clipboard.readText()") == cmd)
    first.locator('[data-tc="save"]').click(); pg.wait_for_selector("#qst-teams .tc-b .tn-team"); st = pg.evaluate("window.__fgiTeams.state()")
    check("saved: on top of its quest's page, once", len(st) == 1 and st[0]["q"] == [Q, ph] and "Your saved team" in pg.locator(".tc-b").inner_text() and first.locator('[data-tc="drop"]').count() == 1)
    check("the button that was pressed keeps the focus", pg.evaluate("document.activeElement.dataset.tc") == "drop")
    pg.reload(); pg.wait_for_selector("#qst-teams .tc-b .tn-team"); pg.click("#qst-teams .tc-b .tn-team summary"); card = pg.locator(".tc-b .tn-team"); check("after a reload it's there, with the same command", card.locator("code").inner_text() == cmd and "skills" in card.inner_text() and "With your own servants" in card.inner_text())
    check("nobody's own words are in it", set(st[0]) == {"q", "u", "m", "p", "id", "at", "t", "r"} and all(set(x) == {"n", "f", "a", "l", "v", "w", "s", "p", "c"} for x in st[0]["u"]))
    link = pg.evaluate("async () => { const u = await window.__fgiTeams.code(window.__fgiTeams.state()[0]); return u; }"); print("    a link's code:", len(link), "characters"); check("a link is short enough to send", len(link) < 900)
    if URL.startswith("http"): card.locator('[data-tc="link"]').click(); pg.wait_for_function("document.getElementById('toast').textContent.includes('Link copied')"); t = pg.evaluate("navigator.clipboard.readText()"); check("Copy link copies the address", "?team=" in t and t.endswith("#quests"))
    pg.click("[data-qst-back]"); pg.wait_for_selector(".tc-list .tc-row"); check("and in a list on Quests", pg.locator(".tc-row").count() == 1 and "Courtroom" in pg.locator(".tc-row").inner_text()); pg.screenshot(path=f"{sp}/out/teams_list.png")
    pg.evaluate("document.querySelector('#tab-parties').click()"); pg.wait_for_selector(".tc-pt"); check("Parties says where they are", "1 farming team" in pg.locator(".tc-pt").inner_text())
    pg.evaluate("document.querySelector('#tab-quests').click()"); pg.click(".tc-row"); pg.wait_for_selector(".tc-b .tn-team[open]"); check("from the list, its card is open", True)
    pg.click('.tc-b [data-tc="drop"]'); pg.wait_for_selector(".tc-b .tn-team", state="detached"); pg.click("#toast .toast-btn"); pg.wait_for_selector(".tc-b .tn-team"); check("removed, and Undo puts it back", pg.evaluate("window.__fgiTeams.state()") == st)
    m = pg.evaluate("([a, b]) => JSON.parse(window.__fgiTeams.merge(JSON.stringify(a), JSON.stringify(b)))", [st, [CARD]]); check("two devices' cards become one list", len(m) == 2); ctx.close()

    # ---------- somebody else opens the link ----------
    ctx, pg = page(b, 390, 844, init=f"if (!localStorage.getItem('{KEY}')) localStorage.setItem('{KEY}', JSON.stringify({{servants: [], parties: [], guests: []}}));"); pg.goto(SEEDED + "?team=" + link + "#quests"); pg.wait_for_selector(".tc-b .tn-team[open] code"); t = pg.locator("#qst-teams").inner_text()
    check("a link opens its quest, with the team on top", "Somebody shared this team" in t and "Your list is empty" in t and pg.locator(".tc-b code").inner_text() == cmd and pg.evaluate("location.hash").startswith(f"#quest/{Q}") and "team=" not in pg.url)
    check("fits a phone", pg.evaluate("document.documentElement.scrollWidth <= innerWidth && [...document.querySelectorAll('#qst-teams *')].every((e) => e.getBoundingClientRect().right <= innerWidth + 1)"))
    pg.reload(); pg.wait_for_selector(".tc-b .tn-team"); check("a reload keeps it", True)
    if not pg.locator(".tc-b .tn-team[open]").count(): pg.click(".tc-b summary")
    pg.click('.tc-b [data-tc="save"]'); pg.wait_for_function("window.__fgiTeams.state().length === 1"); check("and it can be kept", "Your saved team" in pg.locator(".tc-b").inner_text() and "shared this" not in pg.locator(".tc-b").inner_text() and pg.evaluate("window.__fgiTeams.state()[0].id") == st[0]["id"]); ctx.close()
    # JP's teams belong in the JP Chaldea; broken and hostile ones do nothing
    ctx, pg = page(b); pg.goto(SEEDED); pg.wait_for_function("window.__fgiTeams")
    bad = pg.evaluate("""(c) => { const C = window.__fgiTeams, x = (o) => C.clean(Object.assign(JSON.parse(JSON.stringify(c)), o)), evil = "<img src=x onerror=alert(1)>";
      return {none: [null, 1, {}, [], {q: [1]}, {q: c.q, u: [], p: {}}].map((v) => C.clean(v)), who: x({u: [{n: 99999}]}), two: x({u: c.u.map((y) => Object.assign({}, y, {f: 1}))}), text: JSON.stringify(x({t: evil, u: c.u.map((y) => Object.assign({}, y, {name: evil, a: evil, s: [evil, 99, -5]})), p: {a: [[evil, 99, 99, 99, 99], evil], x: evil, n: evil}})), list: C.parse("[{}, 3, null").length + C.parse("{}").length}; }""", CARD)
    check("only numbers get through, and nobody who doesn't exist", bad["none"] == [None] * 6 and bad["who"] is None and bad["two"] is None and "<" not in bad["text"] and bad["list"] == 0)
    jp = pg.evaluate("""async () => { const b = new TextEncoder().encode(JSON.stringify({r: "jp"})); return "1" + btoa(String.fromCharCode(...b)).replace(/=+$/, ""); }"""); check("a code without a team is no code", pg.evaluate("(c) => window.__fgiTeams.decode(c)", jp) is None)
    pg.goto(SEEDED + "?team=2abcdefghijklmnop#quests"); pg.wait_for_function("document.getElementById('toast').textContent.includes(\"isn't complete\")"); check("a broken link says so", "team=" not in pg.url)
    pg.goto(SEEDED + "?team=" + pg.evaluate("""(c) => { const j = JSON.stringify({r: "jp", q: c.q, u: c.u.map((x) => [x.n, x.f, x.a, x.l, x.v, x.w, x.s, x.p, x.c]), m: c.m, p: [c.p.a, c.p.x, c.p.n]}); return "1" + btoa(j).replace(/\\+/g, "-").replace(/\\//g, "_").replace(/=+$/, ""); }""", CARD) + "#quests"); pg.wait_for_selector("#toast .toast-btn"); check("one for JP offers the JP Chaldea", "JP" in pg.locator("#toast").inner_text()); ctx.close()
    # a backup brings the cards along
    ctx, pg = page(b); pg.goto(SEEDED + "#home"); pg.wait_for_function("window.__fgiTeams"); pg.evaluate("(l) => localStorage.setItem('spirit-origin-list:v1:teams', JSON.stringify(l))", st)
    with pg.expect_download() as d: pg.evaluate("document.querySelector('[data-action=\"export\"], #btn-export').click(); const b = document.querySelector('#export-menu [data-action*=\"backup\"], #export-menu button'); if (b) b.click()")
    f = json.load(open(d.value.path())); check("a backup has them", f["settings"]["teams"] == st); ctx.close()
    b.close()
print("errors:", errs)
if errs or fails: print("FAILED:", fails); sys.exit(1)
