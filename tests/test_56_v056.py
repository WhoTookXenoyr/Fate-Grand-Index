import os
# 0.56.0-beta: Class Score lights up, and zooms (68-class-score.js). Opening squares sends a beam along each new line,
# from what was open to the sign, in the sign's colour; the sign pops when it arrives. A way of several squares lights
# up in order, a start sign gets its light from the emblem, Open every square fits in under 3 seconds, a redraw midway
# carries on, only transform and opacity move, and nothing runs with reduced motion. Zoom: + and −, Ctrl + wheel,
# pinch, dragging; kept through a redraw, back to 100% on another board. Atlas Academy is stood in for.
import sys, json, re
from playwright.sync_api import sync_playwright
sp = sys.argv[1]; URL = os.environ.get("FGI_URL") or "file://" + sp
SEEDED = f"{URL}/_seeded.html"
errs, fails = [], []
def check(label, ok):
    print(("PASS " if ok else "FAIL ") + label)
    if not ok: fails.append(label)
INIT = "localStorage.setItem('spirit-origin-list:v1:intro','1');localStorage.setItem('spirit-origin-list:v1:news','9.9.9');localStorage.setItem('spirit-origin-list:v1:summon',JSON.stringify({anim:false}));localStorage.setItem('spirit-origin-list:v1:statsync','1')"
KEY = "spirit-origin-list:v1"
CB = json.loads(re.search(r"^const ATLAS_CB = (.*?);?$", open(f"{sp}/atlas_data.js", encoding="utf-8").read(), re.M).group(1))
BOARD = {b["id"]: b for b in CB["boards"]}
SQ = lambda bid: {q[0]: q for q in BOARD[bid]["sq"]}
CS = "window.__fgiClassScore"
CARD = {"B": "var(--buster)", "A": "var(--arts)", "Q": "var(--quick)"}
def colour(q):
    if q[3] == "c": return "var(--csx-cs)"
    if q[3] == "p": return CARD.get(CB["sk"][str(q[4])]["c"], "var(--gold)")
    return "var(--gold)"
MS = lambda v: float(v.strip().replace("ms", "") or 0) if v.strip().endswith("ms") else float(v.strip().replace("s", "") or 0) * 1000
# every animation on the page's Class Score: what it changes
PROPS = """[...document.getAnimations()].filter((a) => a.effect && a.effect.target && a.effect.target.closest && a.effect.target.closest('#classscore, #cs-sky'))
  .map((a) => { let k = []; try { a.effect.getKeyframes().forEach((f) => { k = k.concat(Object.keys(f)); }); } catch (e) {} return k; }).flat()"""
SKIP = {"offset", "computedOffset", "easing", "composite"}

with sync_playwright() as p:
    b = p.chromium.launch()
    ctx = b.new_context(viewport={"width": 1440, "height": 900}, color_scheme="dark")
    pg = ctx.new_page(); pg.add_init_script(INIT); pg.on("pageerror", lambda e: errs.append(str(e)))
    pg.route("https://**", lambda r: r.abort())
    pg.goto(SEEDED + "#classscore"); pg.wait_for_timeout(1800)
    roster = json.dumps(pg.evaluate(f"JSON.parse(localStorage.getItem('{KEY}')).servants"), sort_keys=True)
    s1 = SQ(1)
    # (0.67.0: the board is in its sky)
    pg.click('#classscore [data-action="sky-open"][data-b="1"]'); pg.wait_for_timeout(900)

    # ---------- a start sign: its light comes from the emblem ----------
    start = [q[0] for q in BOARD[1]["sq"] if q[7]][0]
    pg.evaluate(f"document.querySelector('.csx-sq[data-sq=\"{start}\"]').click()"); pg.wait_for_timeout(100)
    pg.evaluate("document.querySelector('[data-action=\"csx-open\"]').click()"); pg.wait_for_timeout(60)
    st = pg.evaluate(f"""(() => {{ const q = document.querySelector('.csx-sq[data-sq="{start}"]'), bm = document.querySelectorAll('.csx-anim .csx-beam');
      return {{beams: bm.length, trail: document.querySelectorAll('.csx-anim .cb-t').length, c1: bm[0] && bm[0].style.getPropertyValue('--c1'), pop: q.classList.contains('pop'),
        cover: !!q.querySelector('.csx-cover'), on: q.classList.contains('on'), emb: document.querySelector('.csx-emblem').classList.contains('flash'), rings: document.querySelectorAll('.csx-ring').length,
        sparks: document.querySelectorAll('.csx-spk').length}}; }})()""")
    check(f"a start sign: one beam, out of the emblem, in the sign's colour, leaving no line behind ({st})",
          st["beams"] == 1 and st["trail"] == 0 and st["c1"] == colour(s1[start]) and st["emb"])
    check("it's open at once (the page and what's kept), and pops when the beam arrives, with rings and sparks", st["on"] and st["pop"] and st["cover"] and st["rings"] == 2 and st["sparks"] == 6
          and start in pg.evaluate(f"{CS}.open(1)"))
    props = set(pg.evaluate(PROPS)) - SKIP
    check(f"only transform and opacity move ({sorted(props)})", props and props <= {"transform", "opacity"})
    pg.wait_for_timeout(1500)
    st = pg.evaluate("[document.querySelectorAll('.csx-anim').length, document.querySelectorAll('.csx-cover').length, document.querySelectorAll('#cs-sky .pop').length, document.querySelectorAll('line.wait').length]")
    check(f"when it's over, nothing of it is left ({st})", st == [0, 0, 0, 0])

    # ---------- a way of several squares: one after another ----------
    far = [q[0] for q in BOARD[1]["sq"] if q[3] == "p"][-1]
    pg.evaluate(f"document.querySelector('.csx-sq[data-sq=\"{far}\"]').click()"); pg.wait_for_timeout(100)
    path = pg.evaluate(f"{CS}.path(1, {far})")
    before = set(pg.evaluate(f"{CS}.open(1)"))
    pg.evaluate("document.querySelector('[data-action=\"csx-path\"]').click()"); pg.wait_for_timeout(60)
    st = pg.evaluate("""(() => ({
      pops: [...document.querySelectorAll('.csx-sq.pop')].map((q) => [Number(q.dataset.sq), q.style.getPropertyValue('--d')]),
      beams: [...document.querySelectorAll('.csx-anim .csx-beam')].map((x) => [x.style.getPropertyValue('--c1'), x.style.getPropertyValue('--d'), !!x.querySelector('.cb-t')]),
      wait: document.querySelectorAll('.csx-lines line.on.wait').length, on: document.querySelectorAll('.csx-lines line.on').length,
      up: document.querySelectorAll('.csx-fx li.up').length, grow: document.querySelectorAll('.csx-tab.grow').length }))()""")
    d = {i: MS(v) for i, v in st["pops"]}
    order = [d.get(i) for i in path]
    check(f"Open the way here: every square on the way pops ({len(d)} of {len(path)})", set(d) == set(path))
    check(f"one after another, nearest first ({[round(x) for x in order]})", all(order[i] <= order[i + 1] for i in range(len(order) - 1)) and order[-1] > order[0])
    newl = [l for l in BOARD[1]["ln"] if not (l[0] in before and l[1] in before)]
    trail = [x for x in st["beams"] if x[2]]
    check(f"a beam for each new line ({len(trail)} of {len(st['beams'])}; a start sign's comes from the emblem and leaves none), each line drawn closed until its beam has passed ({st['wait']})",
          len(st["beams"]) >= len(path) and len(st["beams"]) - len(trail) <= 1 and st["wait"] == len(trail) and st["on"] >= st["wait"])
    cols = {x[0] for x in st["beams"]}
    want = {colour(s1[i]) for i in path}
    check(f"colourful: the beams take their signs' colours ({sorted(cols)})", want <= cols | {"var(--gold)"} and len(cols) >= 2)
    check(f"what went up lights up in What it adds ({st['up']}), and the board's bar grows ({st['grow']})", st["up"] >= 1 and st["grow"] == 1)
    # a redraw midway carries on instead of starting again
    pg.wait_for_timeout(250)
    pg.evaluate(f"document.querySelector('.csx-sq[data-sq=\"{path[0]}\"]').click()"); pg.wait_for_timeout(30)
    neg = pg.evaluate("[...document.querySelectorAll('.csx-anim .csx-beam')].map((x) => x.style.getPropertyValue('--d'))")
    check(f"a redraw midway (picking a sign) carries on where it was: the first beams are past their start ({neg[:3]})", any(MS(v) < 0 for v in neg))
    pg.wait_for_timeout(4200)
    check("and ends with the lines open", pg.locator(".csx-lines line.wait").count() == 0 and pg.locator(".csx-anim").count() == 0 and far in pg.evaluate(f"{CS}.open(1)"))

    # ---------- Undo and closing don't light anything ----------
    pg.evaluate(f"document.querySelector('.csx-sq[data-sq=\"{far}\"]').click()"); pg.wait_for_timeout(80)
    pg.evaluate("document.querySelector('[data-action=\"csx-close\"]').click()"); pg.wait_for_timeout(60)
    check("closing a sign draws nothing", pg.locator(".csx-anim").count() == 0 and pg.locator("#cs-sky .pop").count() == 0)

    # ---------- every square: under 3 seconds, lighter ----------
    pg.evaluate("document.querySelector('.csx-tab[data-b=\"8\"]').click()"); pg.wait_for_timeout(200)
    pg.evaluate("document.querySelector('[data-action=\"csx-all\"]').click()"); pg.wait_for_timeout(80)
    st = pg.evaluate("""(() => ({pops: [...document.querySelectorAll('.csx-sq.pop')].map((q) => q.style.getPropertyValue('--d')), sparks: document.querySelectorAll('.csx-spk').length,
      rings: document.querySelectorAll('.csx-ring').length, beams: document.querySelectorAll('.csx-beam').length}))()""")
    last = max(MS(v) for v in st["pops"])
    check(f"Open every square: all 72 light up, the last within 3 s ({last:.0f} ms)", len(st["pops"]) == 72 and last <= 2700)
    check(f"with one ring each and no sparks, to stay light ({st['rings']} rings, {st['sparks']} sparks, {st['beams']} beams)", st["rings"] == 72 and st["sparks"] == 0 and st["beams"] >= 72)
    pg.wait_for_timeout(4200)
    check("a full board's emblem stays lit", pg.locator(".csx-map.full").count() == 1 and pg.locator(".csx-anim").count() == 0)
    pg.screenshot(path=f"{sp}/../t56-full.png")

    # ---------- moving around the sky (0.67.0) ----------
    pg.evaluate("document.querySelector('.csx-tab[data-b=\"1\"]').click()"); pg.wait_for_timeout(200)
    GEO = """(() => { const k = document.getElementById('cs-sky'), w = k.querySelector('.sky-view'), m = w.querySelector('.csx-map'), q = w.querySelector('.csx-sq').getBoundingClientRect(),
      side = k.querySelector('.sky-side').getBoundingClientRect(), top = k.querySelector('.sky-top').getBoundingClientRect(), mr = m.getBoundingClientRect();
      return {ww: w.clientWidth, wh: w.clientHeight, mw: m.offsetWidth, mh: m.offsetHeight, sq: q.width, sl: w.scrollLeft, st: w.scrollTop, fit: parseFloat(getComputedStyle(k).getPropertyValue('--fit')),
        right: mr.right, sideLeft: side.left, mtop: mr.top, topBottom: top.bottom, mbottom: mr.bottom, vh: innerHeight}; })()"""
    z0 = pg.evaluate(GEO)
    check(f"at 100% the whole board fits the sky, beside the panel and under the top ({z0})", abs(z0["mw"] - z0["fit"]) <= 2 and z0["right"] <= z0["sideLeft"] and z0["mtop"] >= z0["topBottom"] - 2
          and z0["mbottom"] <= z0["vh"] and z0["sl"] == 0 and pg.locator('#cs-sky .csx-zoom [data-z="out"]').is_disabled() and pg.locator("#cs-sky .csx-zl").inner_text() == "100%")
    pg.click('#cs-sky .csx-zoom [data-z="in"]'); pg.wait_for_timeout(150)
    z1 = pg.evaluate(GEO)
    check(f"+ zooms to 150%: the board grows (the sky spreads out), its stars a little ({z1['mw']} vs {z0['mw']}, stars {z1['sq']:.1f} vs {z0['sq']:.1f})",
          pg.locator("#cs-sky .csx-zl").inner_text() == "150%" and abs(z1["mw"] - 1.5 * z0["mw"]) <= 3 and z0["sq"] < z1["sq"] < 1.3 * z0["sq"])
    check(f"and it can be moved around ({z1['sl']:.0f}, {z1['st']:.0f})", z1["sl"] > 0 and z1["st"] > 0)
    start1 = [q[0] for q in BOARD[1]["sq"] if q[7]][0]
    pg.evaluate(f"document.querySelector('.csx-sq[data-sq=\"{start1}\"]').click()"); pg.wait_for_timeout(500)
    z2 = pg.evaluate(GEO)
    check(f"picking a sign keeps the zoom ({pg.locator('#cs-sky .csx-zl').inner_text()})", pg.locator("#cs-sky .csx-zl").inner_text() == "150%" and abs(z2["mw"] - z1["mw"]) <= 2)
    # the wheel zooms around the pointer
    q = pg.locator(f'#cs-sky .csx-sq[data-sq="{start1}"]').bounding_box(); cx, cy = q["x"] + q["width"] / 2, q["y"] + q["height"] / 2
    pg.mouse.move(cx, cy); pg.mouse.wheel(0, -100); pg.wait_for_timeout(200)
    q2 = pg.locator(f'#cs-sky .csx-sq[data-sq="{start1}"]').bounding_box()
    zl = int(pg.locator("#cs-sky .csx-zl").inner_text().rstrip("%"))
    check(f"the wheel zooms in ({zl}%), keeping the sign under the pointer where it was ({q2['x'] + q2['width'] / 2 - cx:.1f}, {q2['y'] + q2['height'] / 2 - cy:.1f})",
          zl > 150 and abs(q2["x"] + q2["width"] / 2 - cx) <= 3 and abs(q2["y"] + q2["height"] / 2 - cy) <= 3)
    # a trackpad's two-finger scroll moves it
    s0 = pg.evaluate("[document.querySelector('#cs-sky .sky-view').scrollLeft, document.querySelector('#cs-sky .sky-view').scrollTop]")
    pg.mouse.wheel(37, 23); pg.wait_for_timeout(150)
    s0b = pg.evaluate("[document.querySelector('#cs-sky .sky-view').scrollLeft, document.querySelector('#cs-sky .sky-view').scrollTop]")
    check(f"a trackpad's scroll moves it without zooming ({s0} → {s0b})", int(pg.locator("#cs-sky .csx-zl").inner_text().rstrip("%")) == zl and s0b[0] > s0[0] and s0b[1] > s0[1])
    # dragging moves the board and doesn't pick a star
    sel0 = pg.evaluate("[...document.querySelectorAll('.csx-sq.sel')].map((q) => q.dataset.sq)")
    s0 = pg.evaluate("[document.querySelector('#cs-sky .sky-view').scrollLeft, document.querySelector('#cs-sky .sky-view').scrollTop]")
    q = pg.evaluate("""(() => { const s = document.querySelector('#cs-sky .sky-side').getBoundingClientRect(), mx = s.left / 2, my = innerHeight / 2;
      let best = null; document.querySelectorAll('#cs-sky .csx-sq').forEach((q) => { const r = q.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2, d = Math.hypot(x - mx, y - my);
        if (!best || d < best.d) best = {d: d, x: x, y: y}; }); return best; })()""")
    pg.mouse.move(q["x"], q["y"]); pg.mouse.down(); pg.mouse.move(q["x"] + 80, q["y"] + 50, steps=10); pg.mouse.up(); pg.wait_for_timeout(150)
    s1_ = pg.evaluate("[document.querySelector('#cs-sky .sky-view').scrollLeft, document.querySelector('#cs-sky .sky-view').scrollTop]")
    check(f"dragging with the mouse moves the board ({s0} → {s1_}) and doesn't pick the star it started on",
          s1_[0] < s0[0] - 40 and s1_[1] < s0[1] - 20 and pg.evaluate("[...document.querySelectorAll('.csx-sq.sel')].map((q) => q.dataset.sq)") == sel0)
    far2 = pg.evaluate("(() => { const s = getComputedStyle(document.getElementById('cs-sky')); return [s.getPropertyValue('--dx'), s.getPropertyValue('--dx2')]; })()")
    check(f"the stars behind follow at a fraction of the board's movement ({far2})", far2[0].strip() not in ("", "0px") and abs(float(far2[1].strip()[:-2])) > abs(float(far2[0].strip()[:-2])))
    pg.screenshot(path=f"{sp}/../t56-zoom.png")
    pg.click('#cs-sky .csx-zoom .csx-zl'); pg.wait_for_timeout(150)
    z3 = pg.evaluate(GEO)
    check(f"the % goes back to the whole board ({z3['mw']}, {z3['sl']}, {z3['st']})", pg.locator("#cs-sky .csx-zl").inner_text() == "100%" and abs(z3["mw"] - z3["fit"]) <= 2 and z3["sl"] == 0 and z3["st"] == 0
          and pg.locator("#cs-sky .sky-view.zoomed").count() == 0)
    for i in range(4): pg.click('#cs-sky .csx-zoom [data-z="in"]'); pg.wait_for_timeout(60)
    check("it stops at 400%", pg.locator("#cs-sky .csx-zl").inner_text() == "400%" and pg.locator('#cs-sky .csx-zoom [data-z="in"]').is_disabled())
    pg.evaluate("document.querySelector('.csx-tab[data-b=\"2\"]').click()"); pg.wait_for_timeout(200)
    check("another board starts at 100%", pg.locator("#cs-sky .csx-zl").inner_text() == "100%" and pg.locator("#cs-sky .sky-view.zoomed").count() == 0 and "Archer" in pg.locator("#sky-h").inner_text())
    # the keyboard: the arrows go from star to star; Esc closes the sky and the focus goes back to the board on the page
    pg.keyboard.press("ArrowRight"); pg.wait_for_timeout(250)
    a = pg.evaluate("[document.querySelector('#cs-sky .csx-sq.sel') && document.querySelector('#cs-sky .csx-sq.sel').dataset.sq, document.activeElement && document.activeElement.dataset.sq]")
    pg.keyboard.press("ArrowRight"); pg.wait_for_timeout(250)
    a2 = pg.evaluate("[document.querySelector('#cs-sky .csx-sq.sel') && document.querySelector('#cs-sky .csx-sq.sel').dataset.sq, document.activeElement && document.activeElement.dataset.sq]")
    def xy(i): q = [q for q in BOARD[2]["sq"] if q[0] == int(i)][0]; return q[1], q[2]
    check(f"the arrow keys go from star to star, to the right ({a} → {a2})", a[0] and a[0] == a[1] and a2[0] and a2[0] == a2[1] and a2[0] != a[0] and xy(a2[0])[0] > xy(a[0])[0])
    pg.click('#cs-sky [data-action="sky-next"]'); pg.wait_for_timeout(250)
    nx = pg.evaluate("document.querySelector('#cs-sky .csx-sq.sel').dataset.sq")
    check(f"Next you can open picks a star that can be opened ({nx})", pg.evaluate(f"{CS}.can(2, {nx})") is True)
    pg.keyboard.press("Escape"); pg.wait_for_timeout(300)
    check("Esc closes the sky, and the focus goes back to its board on the page", pg.locator("#cs-sky").is_hidden() and pg.evaluate("document.activeElement.dataset.action === 'sky-open' && document.activeElement.dataset.b === '2'")
          and not pg.evaluate("document.documentElement.classList.contains('sky-open')"))
    check("the roster is untouched", json.dumps(pg.evaluate(f"JSON.parse(localStorage.getItem('{KEY}')).servants"), sort_keys=True) == roster)
    ctx.close()

    # ---------- reduced motion: signs just open ----------
    ctx = b.new_context(viewport={"width": 1280, "height": 900}, reduced_motion="reduce")
    pg = ctx.new_page(); pg.add_init_script(INIT); pg.on("pageerror", lambda e: errs.append(str(e))); pg.route("https://**", lambda r: r.abort())
    pg.goto(SEEDED + "#classscore"); pg.wait_for_timeout(1500)
    pg.click('#classscore [data-action="sky-open"][data-b="1"]'); pg.wait_for_timeout(300)
    check("with reduced motion, the sky simply appears", pg.evaluate("document.getAnimations().filter((a) => a.playState === 'running' && a.effect && a.effect.target && a.effect.target.closest('#cs-sky')).length") == 0)
    pg.evaluate(f"document.querySelector('.csx-sq[data-sq=\"{far}\"]').click()"); pg.wait_for_timeout(80)
    pg.evaluate("document.querySelector('[data-action=\"csx-path\"]').click()"); pg.wait_for_timeout(60)
    check("with reduced motion, the way opens with nothing drawn", pg.locator(".csx-anim").count() == 0 and pg.locator("#cs-sky .pop").count() == 0
          and pg.locator(".csx-lines line.wait").count() == 0 and far in pg.evaluate(f"{CS}.open(1)"))
    ctx.close()

    # ---------- a phone: a pinch zooms ----------
    ctx = b.new_context(viewport={"width": 390, "height": 844}, is_mobile=True, has_touch=True, color_scheme="dark")
    pg = ctx.new_page(); pg.add_init_script(INIT); pg.on("pageerror", lambda e: errs.append(str(e))); pg.route("https://**", lambda r: r.abort())
    pg.goto(SEEDED + "#classscore"); pg.wait_for_timeout(1800)
    w = pg.evaluate("[document.scrollingElement.scrollWidth, innerWidth]")
    pg.click('#classscore [data-action="sky-open"][data-b="1"]'); pg.wait_for_timeout(800)
    zb = pg.locator("#cs-sky .csx-zoom").bounding_box(); gb = pg.locator("#cs-sky .sky-grip").bounding_box()
    check(f"phone: no sideways scrolling ({w}); the zoom buttons sit above the folded sheet, big enough to tap ({zb['height']:.0f}px)",
          w[0] <= w[1] + 1 and zb["y"] + zb["height"] <= gb["y"] and zb["x"] >= 0 and zb["height"] >= 40)
    pinch = """(() => { const w = document.querySelector('#cs-sky .sky-view'), r = w.getBoundingClientRect(), t = w.querySelector('.csx-sq');
      const mk = (id, x, y) => new Touch({identifier: id, target: t, clientX: x, clientY: y});
      const ev = (type, a, b) => t.dispatchEvent(new TouchEvent(type, {touches: [a, b], targetTouches: [a, b], changedTouches: [a, b], bubbles: true, cancelable: true}));
      const cx = r.left + r.width / 2, cy = r.top + r.height / 2;
      ev('touchstart', mk(1, cx - 40, cy), mk(2, cx + 40, cy));
      const ok = !ev('touchmove', mk(1, cx - 80, cy), mk(2, cx + 80, cy));
      t.dispatchEvent(new TouchEvent('touchend', {touches: [], changedTouches: [mk(1, cx - 80, cy)], bubbles: true}));
      return ok; })()"""
    stopped = pg.evaluate(pinch); pg.wait_for_timeout(120)
    check(f"pinching out zooms the board (to {pg.locator('#cs-sky .csx-zl').inner_text()}) and not the page ({stopped})", pg.locator("#cs-sky .csx-zl").inner_text() == "200%" and stopped)
    pg.locator("#cs-sky .csx-sq").first.tap(); pg.wait_for_timeout(500)
    sh = pg.evaluate("(() => { const s = document.querySelector('#cs-sky .sky-side'), r = s.getBoundingClientRect(); return [s.classList.contains('open'), Math.round(r.top), innerHeight, !!s.querySelector('.csx-picked')]; })()")
    check(f"picking a star unfolds the sheet with it ({sh})", sh[0] and sh[3] and sh[1] < sh[2] - 200)
    pg.click("#cs-sky .sky-grip"); pg.wait_for_timeout(400)
    check("the sheet's top folds it again", pg.evaluate("!document.querySelector('#cs-sky .sky-side').classList.contains('open')"))
    pg.screenshot(path=f"{sp}/../t56-phone.png")
    ctx.close()
    b.close()
if errs: check("no page errors: " + "; ".join(errs[:3]), False)
print("ALL PASS" if not fails else f"{len(fails)} FAILED")
sys.exit(1 if fails else 0)
