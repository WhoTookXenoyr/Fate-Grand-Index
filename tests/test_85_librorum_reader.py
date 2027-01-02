import base64, importlib.util, json, os
# Fate/Grand Librorum's story reader, on a small scene of our own instead of the game's.
import sys
from playwright.sync_api import sync_playwright
sp = sys.argv[1]; ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
errs, fails = [], []
def check(label, ok):
    print(("PASS " if ok else "FAIL ") + label)
    if not ok: fails.append(label)
spec = importlib.util.spec_from_file_location("librorum_build", os.path.join(ROOT, "librorum", "build.py")); lib = importlib.util.module_from_spec(spec); spec.loader.exec_module(lib)
with open(f"{sp}/librorum.html", "w", encoding="utf-8", newline="") as f: f.write(lib.single())
ONE = """[charaSet A 1001000 1 Guide]
[charaSet B 98115000 1 "Effect 2"]
[charaSet C 1001000 1 "Effect Dummy"]
[scene 10000]
[fadein black 0.1]
？something new
[charaPut A 0,0]
[charaPut B 0,0]
[charaPut C 0,0]
[charaTalk A]
[charaFadein A 0.1 1]
[flashin once 0.1 0.1 FFFFFFFA FFFFFF50]
[bgm BGM_TEST_1 0.1]

＠Guide
Welcome[line 3]and mind the step.
[k]

[flag Again false]
[label top]

＠Guide
Do you want to hear it again?
[k]

[shake 0.05 5 5 0]
[se ad1]
[wt 1.2]
[shakeStop]

？1,1000,saveMaterial：Yes, once more, all of it from the very beginning again, please!
[flag Again true]
？2,2000：No.
[flag Again false]
？！

[branch top Again true]

＠Guide
Then we go on.
[k]
[wt 5.0]
[se ad99]
＠Guide
Nobody should hear this.
[k]
[sceneSet D 38300 1]
[end]
"""
TWO = """[charaSet A 1001000 1 Guide]
[scene 10000]
[fadein black 0.1]
[branchRouteSelect said 1000 2000]
[branchNotRouteSelect other 1000 2000]
[label other]
＠Guide
You said yes.
[k]
[branch join]
[label said]
＠Guide
You said no.
[k]
[label join]
[end]
"""
# effects and videos
FX = """[enableFullScreen]
[charaSet A 1001000 1 Guide]
[charaSet Q 98115000 1 "Effect 1"]
[charaSet R 98115000 1 "Effect 2"]
[scene 10000]
[fadein black 0.1]
[charaPut R 2000,2000]
[charaEffect R bit_talk_noise_gr]
[subCameraOn #A]
[charaLayer Q sub #A]
[charaEffect Q bit_sepia01_depth_fs]
[subRenderFadein #A 0 0,0]
[effect bit_talk_nobody_knows_this_one]
＠Guide
One.
[k]
[subRenderFadeout #A 0]
[charaEffectDestroy Q bit_sepia01_depth_fs]
[fowardEffect bit_talk_noise_gr]
＠Guide
Two.
[k]
[fowardEffectStop bit_talk_noise_gr]
[wt 0.3]
[effect bit_talk_x_slash01 0,50]
[wait effect]
＠Guide
Three.
[k]
[criMovie test_mov bgmPlay true]
[criMovie lost_mov bgmPlay true]
[effect bit_sepia01]
[effect bit_talk_14]
＠Guide
Four.
[k]
[criMovie test_mov bgmPlay false]
[wt 8]
[end]
"""
# Enhanced: a snowy place, and an explosion in it
LIGHT = """[charaSet A 1001000 1 Guide]
[charaSet C 1001000 1 "Dr. Cook"]
[charaSet D 1001000 1 "Dr. Cook"]
[scene 10000]
[fadein black 0.1]
[charaTalk A]
[charaFadein A 0.1 2]
＠Guide
One.
[k]
[charaFadein C 0.1 0]
＠Dr. Cook
Two.
[k]
＠Guide
Three.
[k]
[charaTalk C]
＠Guide
Four.
[k]
[charaTalk off]
＠Guide
Five.
[k]
[messageOff]
[movie test_mov]
[scene 10000]
[criMovie test_mov]
[scene 10000]
＠Guide
Six.
[k]
[end]
"""
MORE = """[enableFullScreen]
[charaSet A 1001000 1 Guide]
[scene 60601]
[fadein black 0.1]
[charaFadein A 0.1 1]
＠Guide
Snow.
[k]
[effect bit_talk_explosion]
[wt 0.7]
＠Guide
Bang.
[k]
[scene 20900 0.1]
＠Guide
Indoors.
[k]
[wt 8]
[end]
"""
# a scene that puts its picture up, waits and lets somebody talk before it says "fadein"
# plain black as a wall left and right, and as cinema bars (Avalon le Fae 26-4 had walls that stopped halfway)
BARS = """[enableFullScreen]
[sceneSet I 10000 1]
[charaScale I 1.01]
[sceneSet J 10000 1]
[charaScale J 1.01]
[imageSet V back10000 1 1]
[charaScale V 1.05]
[imageSet W back10000 1 1]
[charaScale W 1.05]
[scene 60601]
[charaFadein I 0.1 1100,0]
[charaFadein J 0.1 -1100,0]
[fadein black 0.1]
＠Guide
Walls.
[k]
[charaPut I 2000,2500]
[charaPut J 0,800]
[charaFadein V 0.1 0,-760]
[charaFadein W 0.1 0,760]
[wt 0.3]
＠Guide
Bars.
[k]
[end]
"""
DARK = """[enableFullScreen]
[scene 60601]
[wt 0.4]
[se ad1]
＠Guide
Dark.
[k]
[fadein black 0.1]
[se ad2]
＠Guide
Light.
[k]
[end]
"""
# a chapter's card in the dark between two scenes, and words that are part of the picture
CARDS = """[enableFullScreen]
[scene 60601]
[fadein black 0.1]
＠Guide
Card.
[k]
[messageOff]
[fadeout black 0.1]
[wait fade]
[fowardEffect bit_chapterstart402]
[wait fowardEffect]
[fadein black 0.1]
[effect bit_talk_mxxo_spacetext01]
[wt 2.5]
[backlogStart]
＠Teller
Far away.
[k]
＠Teller
Long ago.
[k]
[backlogEnd]
[effectDestroy bit_talk_mxxo_spacetext01]
＠Guide
After.
[k]
[end]
"""
# a short video of our own, made by the browser itself
FILM = """() => new Promise((ok) => { const c = document.createElement("canvas"); c.width = 134; c.height = 58; const g = c.getContext("2d"), out = [], m = new MediaRecorder(c.captureStream(20), {mimeType: "video/webm"}); let n = 0; const t = setInterval(() => { g.fillStyle = n++ % 2 ? "#f40" : "#04f"; g.fillRect(0, 0, 134, 58); }, 50);
  m.ondataavailable = (e) => out.push(e.data); m.onstop = () => { clearInterval(t); const f = new FileReader(); f.onload = () => ok(f.result.split(",")[1]); f.readAsDataURL(new Blob(out)); }; m.start(); setTimeout(() => m.stop(), 700); })"""
OPENFX = """(at) => { window.__done = 0; window.__spots = []; window.__h = FGL_READER.open({title: "Test", from: at, scripts: ["https://static.atlasacademy.io/NA/Script/00/0000300010.txt"], opts: {female: false, name: "Tester", speed: 0, sound: true, vol: 50, text: false}, lore: () => null, onOpt() {}, onSpot(s) { window.__spots.push(s); }, onDone() { window.__done = 1; }, next: null, onClose() {}}); }"""
films, asked = {}, []
INIT = """window.__plays = []; window.Audio = function () { const a = document.createElement("audio"); let s = ""; Object.defineProperty(a, "src", {set(v) { s = v; (window.__ready = window.__ready || []).push([v.split("/").pop(), window.__plays.length]); setTimeout(() => { if (a.oncanplaythrough) a.oncanplaythrough(); }, 20); }, get() { return s; }}); a.play = () => { window.__last = a; window.__plays.push(s.split("/").pop()); return Promise.resolve(); }; a.load = a.pause = () => {}; return a; };"""
OPEN = """(o) => { window.__opt = {}; window.__done = 0; window.__h = FGL_READER.open({title: "Test", scripts: ["https://static.atlasacademy.io/NA/Script/00/0000100010.txt", "https://static.atlasacademy.io/NA/Script/00/0000200010.txt"],
  opts: {female: false, name: "Tester", speed: 48, sound: true, vol: 50, text: false, ...o}, lore: () => null, onOpt(k, v) { window.__opt[k] = v; }, onDone() { window.__done = 1; }, next: null, onClose() {}}); }"""
# the same scenes from a spot, writing down where you are
FROM = """(at) => { window.__done = 0; window.__plays.length = 0; window.__spots = []; window.__ended = []; window.__h = FGL_READER.open({title: "Test", names: ["Part 1", "Part 2"], from: at, scripts: ["https://static.atlasacademy.io/NA/Script/00/0000100010.txt", "https://static.atlasacademy.io/NA/Script/00/0000200010.txt"],
  opts: {female: false, name: "Tester", speed: 48, sound: true, vol: 50, text: false}, lore: () => null, onOpt() {}, onSpot(s) { window.__spots.push(s); }, onScene(n) { window.__ended.push(n); }, onDone() { window.__done = 1; }, next: null, onClose() {}}); }"""
# a chapter of our own for the pages: its priorities are half filled in, and one section comes twice, like in the real data
SC = "https://static.atlasacademy.io/NA/Script/00/%s.txt"
def quest(i, name, pr, no, word, *parts, flags=()): return {"id": i, "flags": list(flags), "name": name, "type": "main", "priority": pr, "chapterSubId": no, "chapterSubStr": word, "phaseScripts": [{"phase": n + 1, "scripts": [{"script": SC % s} for s in p]} for n, p in enumerate(parts)]}
# two places on one map, one that's nowhere, and a second way a battle can end
WAR = {"maps": [{"id": 7, "mapImage": "https://static.atlasacademy.io/NA/Terminal/map.png", "mapImageW": 1920, "mapImageH": 1240, "bgm": {"fileName": "BGM_MAP_1", "audioAsset": "x"}}],
       "spots": [{"id": 72, "mapId": 7, "name": "The far shore", "x": 1500, "y": 900, "image": "https://static.atlasacademy.io/NA/Terminal/spot.png", "quests": [quest(4, "Across the water", -2, 2, "", ["0000400010"]), quest(5, "Across the water", -3, 98, "", ["0000300010"], flags=["branch"])]},
                 {"id": 70, "mapId": 7, "x": 999999, "y": 999999, "name": "", "quests": [quest(6, "Fragment (I)", -4, 87, " ", ["0000300010"])]},
                 {"id": 71, "mapId": 7, "name": "The gate", "x": 400, "y": 300, "image": "https://static.atlasacademy.io/NA/Terminal/spot.png", "quests": [quest(2, "A small walk", 900, 1, "", ["0000100010"], ["0000200010"]), quest(3, "A small walk", 899, 1, "", ["0000100010"], ["0000200010"]), quest(1, "Before it all", -1, 0, "Prologue", ["0000200010"])]}]}
# a Valentine scene: it's outside the story, so it asks how far you are, and a line that names your Master is there twice
GIFT = """＄94-03-35-08-2-0
[soundStopAll]
[bScene 38300：3000303,10400]
[fadein black 0.1]
[wait fade]
[branchQuestClear lblYes 3000303]
＠Mash
[tVoiceUser ValVoice_1 0_V010 ValVoice_1 0_V020]
Not yet.[wait tVoice]
[k]
[branch lblEnd]
[label lblYes]
＠Mash
You were there.
[k]
[label lblEnd]
[messageOff]
[end]
"""
JPT = """＄04-00-07-01-1-0
[scene 10400]
[fadein black 0.1]
[seContinue se9 0 1.0 3]
＠マシュ
先輩。
[k]
[end]
"""
def jpq(i, name, no, word, f): return {**quest(i, name, 5000000 - i, no, word), "phaseScripts": [{"phase": 1, "scripts": [{"script": "https://static.atlasacademy.io/JP/Script/04/%s.txt" % f}]}]}
# the last chapter of Japan: its first quests are the prologue, which has a place of its own on the story screen
JPW = {"maps": [], "spots": [{"id": 9, "mapId": 1, "name": "", "x": 99999, "y": 99999, "quests": [jpq(4000691, "Before", 91, "プロローグ", "0400069110"), jpq(4000701, "One", 1, "", "0400070110"), jpq(4000702, "Zero", 0, "プロローグ", "0400070210")]}]}
def route(r):
    u = r.request.url
    if u.endswith("/war/308"): return r.fulfill(body=json.dumps({"maps": [{**WAR["maps"][0], "bgm": {"fileName": "BGM_CHALDEA_2", "audioAsset": "x"}}], "spots": [{**WAR["spots"][2], "quests": [quest(3000801, "One", 9, 1, "", ["0000100010"]), quest(3000809, "Two", 8, 2, "", ["0000200010"]), quest(3000901, "Three", 7, 3, "", ["0000300010"])]}]}), content_type="application/json", headers={"access-control-allow-origin": "*"})
    if "/nice/JP/war/407" in u: return r.fulfill(body=json.dumps(JPW), content_type="application/json", headers={"access-control-allow-origin": "*"})
    if "/JP/Script/" in u: return r.fulfill(body=JPT, content_type="text/plain; charset=utf-8", headers={"access-control-allow-origin": "*"})
    if u.endswith("/war/100"): return r.fulfill(body=json.dumps(WAR), content_type="application/json", headers={"access-control-allow-origin": "*"})
    if u.endswith("0000100010.txt"): r.fulfill(body=ONE, content_type="text/plain; charset=utf-8", headers={"access-control-allow-origin": "*"})
    elif u.endswith(("0000200010.txt", "0000400010.txt")): r.fulfill(body=TWO, content_type="text/plain; charset=utf-8", headers={"access-control-allow-origin": "*"})
    elif u.endswith("0000500010.txt"): r.fulfill(body=LIGHT, content_type="text/plain; charset=utf-8", headers={"access-control-allow-origin": "*"})
    elif u.endswith("0000900010.txt"): r.fulfill(body=MORE, content_type="text/plain; charset=utf-8", headers={"access-control-allow-origin": "*"})
    elif u.endswith("0000990010.txt"): r.fulfill(body=BARS, content_type="text/plain; charset=utf-8", headers={"access-control-allow-origin": "*"})
    elif u.endswith("0000700010.txt"): r.fulfill(body=DARK, content_type="text/plain; charset=utf-8", headers={"access-control-allow-origin": "*"})
    elif u.endswith("0000800010.txt"): r.fulfill(body=CARDS, content_type="text/plain; charset=utf-8", headers={"access-control-allow-origin": "*"})
    elif u.endswith("9403350820.txt"): r.fulfill(body=GIFT, content_type="text/plain; charset=utf-8", headers={"access-control-allow-origin": "*"})
    elif "/equip/" in u: r.fulfill(body=json.dumps({"profile": {"illustrator": "Somebody ", "comments": [{"comment": "The first <b>part</b>.\n\nAnd the\nsecond."}]}}), content_type="application/json", headers={"access-control-allow-origin": "*"})
    elif u.endswith("0000300010.txt"): r.fulfill(body=FX, content_type="text/plain; charset=utf-8", headers={"access-control-allow-origin": "*"})
    elif "/Movie/" in u:
        asked.append(u.split("/")[-1]); r.fulfill(body=films["test"], content_type="video/webm") if u.endswith("test_mov.mp4") else r.fulfill(status=404, body="")
    elif "static.atlasacademy.io" in u and u.endswith(".png"): r.fulfill(path=f"{sp}/ph_art.png", content_type="image/png", headers={"access-control-allow-origin": "*"})
    else: r.fulfill(body="[]", content_type="application/json", headers={"access-control-allow-origin": "*"})
with sync_playwright() as p:
    b = p.chromium.launch(**({"executable_path": os.environ["CHROMIUM"]} if os.environ.get("CHROMIUM") else {})); pg = b.new_context(viewport={"width": 1280, "height": 640}).new_page(); pg.add_init_script(INIT); pg.on("pageerror", lambda e: errs.append(str(e)))
    pg.route("https://*.atlasacademy.io/**", route); pg.goto("file://" + os.path.abspath(f"{sp}/librorum.html"))
    look = lambda: pg.evaluate("window.__h.look()"); said = lambda: " ".join(pg.locator(".tx").inner_text().split())
    def until(js, ms=15000): pg.wait_for_function(js, timeout=ms)
    def line(t):
        for _ in range(60):
            if t in said() and look()["waiting"]: return True
            if look()["waiting"] or look()["typing"]: pg.keyboard.press("Space")
            pg.wait_for_timeout(60)
        return False
    pg.evaluate(OPEN, {"speed": 28})
    # the long dash is typed like the letters around it, so it doesn't give away how a line goes on
    until("window.__h.look().typing"); early = pg.evaluate("[...document.querySelectorAll('.tx .line')].map((n) => getComputedStyle(n).clipPath)"); until("!window.__h.look().typing && window.__h.look().waiting")
    late = pg.evaluate("[...document.querySelectorAll('.tx .line')].map((n) => getComputedStyle(n).clipPath)"); check(f"a long dash stays hidden until it's typed ({early}, {late})", len(early) == 1 and "100%" in early[0] and late == ["none"])
    pg.wait_for_timeout(300); figs = pg.evaluate("[...document.querySelectorAll('.fig.chara')].filter((n) => +getComputedStyle(n).opacity > 0).length"); check(f"stand-ins for effects are never drawn ({figs})", figs == 1)
    haze = pg.evaluate("+getComputedStyle(document.querySelector('.flash')).opacity"); check(f"a flash leaves nothing behind ({haze})", haze == 0)
    # the choice waits for the shaking, however fast you click
    line("again?"); n = pg.evaluate("performance.now()"); pg.keyboard.press("Space")
    for _ in range(6): pg.keyboard.press("Space"); pg.wait_for_timeout(60)
    early = pg.locator(".pick").count(); pg.wait_for_selector(".pick"); t = pg.evaluate("performance.now()") - n; check(f"clicking doesn't bring a choice up during the action ({early}, {t:.0f} ms)", early == 0 and t > 1200)
    pg.wait_for_timeout(500); sx = pg.evaluate("[...document.querySelectorAll('.pick span')].map((s) => [s.style.transform, s.getBoundingClientRect().height < 60 && s.getBoundingClientRect().right < s.parentElement.getBoundingClientRect().right])"); check(f"a long answer is narrowed to one line ({sx})", "scaleX" in sx[0][0] and sx[0][1] and not sx[1][0])
    pg.screenshot(path=f"{sp}/librorum-choice.png")
    mv = pg.evaluate("(() => { const b = document.querySelector('.pick button'), at = () => { const r = b.firstElementChild.getBoundingClientRect(), q = b.getBoundingClientRect(); return [r.left, r.top, r.width, q.left, q.top, q.width, q.height]; }, a = at(); b.click(); return at().map((x, i) => Math.abs(x - a[i])); })()"); check(f"an answer stays where it is when it's picked ({mv})", max(mv) < .6)
    check("yes goes back", line("again?")); pg.keyboard.press("Space"); pg.wait_for_selector(".pick"); pg.wait_for_timeout(500); pg.keyboard.press("ArrowDown"); pg.keyboard.press("Enter"); check("no goes on, with the keyboard", line("Then we go on."))
    ways = pg.evaluate("window.__opt.ways"); check(f"the last answer is kept ({ways})", ways == {"1000": [2000]})
    # skipping: quiet, and only this scene
    n = pg.evaluate("window.__plays.length"); pg.click('[data-r="skip"]'); ok = line("You said"); rest = pg.evaluate("(n) => window.__plays.slice(n)", n)
    check(f"skipping plays nothing of what it passes ({rest})", rest == []); check(f"and stops at the next scene, which knows your answer ({said()})", ok and said() == "You said no." and not pg.evaluate("window.__done"))
    # a smaller picture, with black around it
    size = lambda: pg.evaluate("(() => { const r = document.querySelector('.screen').getBoundingClientRect(); return [r.left, r.top, r.width, r.height].map(Math.round); })()")
    full = size(); pg.keyboard.press("t"); small = size(); pg.screenshot(path=f"{sp}/librorum-theater.png"); pg.keyboard.press("t"); check(f"T makes the picture smaller and back ({full}, {small})", full == size() == [0, 0, 1280, 640] and small[1:] == [80, 853, 480] and abs(small[0] - 213.5) < 1 and pg.evaluate("window.__opt.small || 75") == 75)
    pg.click('[data-r="skip"]'); until("window.__done"); check("the last skip ends the section", pg.locator("#reader .end").count() == 1)
    # coming back: every line says where you are, and that spot brings you back to the same line, with your answers and the same picture
    pg.evaluate("window.__h.close(true)"); pg.evaluate(FROM, None); see = lambda: pg.evaluate("(() => { const l = window.__h.look(); return JSON.stringify([l.back, l.figs, l.veil, document.querySelector('.tx').textContent, document.querySelector('.nm span').textContent, document.querySelector('.rbar b').textContent]); })()")
    line("again?"); pg.keyboard.press("Space"); pg.wait_for_selector(".pick"); pg.wait_for_timeout(500); pg.click(".pick button >> nth=0"); line("again?"); pg.keyboard.press("Space"); pg.wait_for_selector(".pick"); pg.wait_for_timeout(500); pg.click(".pick button >> nth=1"); line("Then we go on."); pg.wait_for_timeout(300)
    spot, a = pg.evaluate("window.__spots.at(-1)"), see(); first = pg.evaluate("window.__spots[0]"); check(f"a scene starts at line 0, and every line counts ({first}, {spot})", first["s"] == first["n"] == 0 and spot["s"] == 0 and spot["n"] > 2 and spot["c"] == [0, 1])
    pg.evaluate("window.__h.close(true)"); pg.evaluate(FROM, spot); until("window.__spots.length && window.__h.look().waiting && !window.__h.look().typing"); pg.wait_for_timeout(300)
    check(f"and that spot is the same line and picture again ({said()})", see() == a and pg.evaluate("window.__spots") == [spot]); heard = pg.evaluate("window.__plays"); check(f"with the music that was on, and none of the sounds on the way ({heard})", heard == ["BGM_TEST_1.mp3"])
    pg.click('[data-r="skip"]'); ok = line("You said"); check(f"a scene that ends says so, and the title follows ({pg.locator('.rbar b').inner_text()})", ok and pg.evaluate("window.__ended") == [0] and pg.locator(".rbar b").inner_text() == "Part 2")
    pg.evaluate("window.__h.close(true)"); pg.evaluate(FROM, {"s": 1, "n": 0, "c": []}); check("the second part opens by itself", line("You said") and pg.evaluate("window.__spots[0].s") == 1)
    # one text back and forward: Prev goes back over answers and into the scene before, Next never answers for you
    at = lambda: pg.evaluate("(() => { const s = window.__spots.at(-1); return [s.s, s.n]; })()"); still = lambda t: until("window.__h.look().waiting && !window.__h.look().typing && document.querySelector('.tx .ink').textContent.includes(%s)" % json.dumps(t))
    pg.keyboard.press("ArrowLeft"); still("Nobody should"); a = at(); pg.click('[data-r="prev"]'); still("Then we go on."); b1 = at(); pg.click('[data-r="prev"]'); still("again?"); c = at(); check(f"Prev goes back a text at a time, into the scene before too ({a}, {b1}, {c})", a[0] == b1[0] == c[0] == 0 and a[1] == b1[1] + 1 == c[1] + 2)
    n = pg.evaluate("performance.now()"); pg.keyboard.press("ArrowRight"); pg.wait_for_selector(".pick"); off = pg.locator('[data-r="ahead"]').is_disabled(); pg.wait_for_timeout(500); check("Next stops at a choice", off and at() == c); pg.click('[data-r="prev"]'); still("again?"); check("and Prev leaves it unanswered", at() == c and pg.locator(".pick").count() == 0)
    pg.click('[data-r="ahead"]'); pg.wait_for_selector(".pick"); pg.wait_for_timeout(500); pg.click(".pick button >> nth=1"); still("Then we go on."); n = pg.evaluate("performance.now()"); pg.keyboard.press("ArrowRight"); still("Nobody should"); t = pg.evaluate("performance.now()") - n
    pg.click('[data-r="log"]'); old = pg.locator(".back dd").count(); pg.keyboard.press("Escape"); check(f"Next doesn't wait out what happens in between, and the log has every line once ({t:.0f} ms, {old})", t < 3500 and old == 7)
    # effects: each where the script wants it, for as long as it says, and nothing for a name we don't know
    films["test"] = base64.b64decode(pg.evaluate(FILM)); pg.evaluate("window.__h.close(true)"); pg.evaluate(OPENFX, None); to = lambda t: pg.wait_for_function("(t) => window.__h.look().waiting && document.querySelector('.tx').textContent.trim() === t", arg=t, timeout=20000) is not None; fx = lambda: sorted((x["name"], x["in"]) for x in look()["fx"])
    ok = to("One."); check(f"a tint stays inside its panel, and an effect parked outside doesn't show ({fx()})", ok and fx() == [("bit_sepia01_depth_fs", "sub")])
    pg.keyboard.press("Space"); ok = to("Two."); shot = "(() => { const c = document.querySelector('.fx.static:not([style*=hidden]) canvas'); return c && c.getContext('2d').getImageData(0, 0, c.width, 4).data.join(); })()"; a = pg.evaluate(shot); pg.wait_for_timeout(200); check(f"static covers the stage and keeps moving ({fx()})", ok and fx() == [("bit_talk_noise_gr", "top")] and a and a != pg.evaluate(shot))
    pg.keyboard.press("Space"); pg.wait_for_function("window.__h.look().fx.some((x) => x.name === 'bit_talk_x_slash01')"); n = pg.evaluate("performance.now()"); ink = pg.evaluate("new Promise((r) => setTimeout(() => { const c = document.querySelector('[data-fx=bit_talk_x_slash01] canvas'), d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let k = 0; for (let i = 3; i < d.length; i += 4) if (d[i] > 200) k++; r(k); }, 300))")
    ok = to("Three."); t = pg.evaluate("performance.now()") - n; pg.wait_for_function("!window.__h.look().fx.length", timeout=1000); check(f"a slash is drawn, and the script waits for it ({ink} px, {t:.0f} ms)", ok and ink > 1500 and 400 < t < 4000 and fx() == [])
    # videos: the story waits when the script says so, and goes on when one doesn't come
    pg.keyboard.press("Space"); pg.wait_for_function("window.__h.look().film === 'test_mov.mp4' && !document.querySelector('.reel').hidden"); box = pg.evaluate("(() => { const a = document.querySelector('.reel video').getBoundingClientRect(), b = document.querySelector('.stage').getBoundingClientRect(); return a.left <= b.left && a.right >= b.right && a.top <= b.top && a.bottom >= b.bottom; })()"); loud = pg.evaluate("document.querySelector('.reel video').volume")
    ok = to("Four."); check(f"a video fills the stage with its sound at the reader's volume, and a missing one is passed over ({box}, {loud:.2f}, {asked})", ok and box and 0 < loud < 1 and asked[:2] == ["test_mov.mp4", "lost_mov.mp4"] and look()["film"] == "")
    spot = pg.evaluate("window.__spots.at(-1)"); pg.evaluate("window.__h.close(true)"); asked.clear(); pg.evaluate(OPENFX, spot); pg.wait_for_function("window.__h.look().waiting"); check(f"coming back to that line brings the tint back, but no old hits and no videos ({fx()}, {asked})", said() == "Four." and [x[0] for x in fx()] == ["bit_sepia01"] and asked == [])
    pg.keyboard.press("Space"); pg.wait_for_function("window.__h.look().film"); pg.click('[data-r="skip"]'); until("window.__done"); check("skipping stops the video", look()["film"] == "" and pg.locator(".reel video").count() == 0)
    # Enhanced is on from the start: there's weather, and a blow leaves its mark. One click (or E) gives the game's own look and back; without shaking it's gone too
    # whoever talks stands in the light, also when the script only gives a name; an order in the script goes first
    pg.evaluate("window.__h.close(true)"); pg.evaluate(OPENFX.replace("0000300010", "0000500010"), None); lit = []
    for t, n in (("One.", 1), ("Two.", 2), ("Three.", 2), ("Four.", 2), ("Five.", 2)): to(t); until(f"window.__h.look().figs.length === {n}"); lit.append("".join(f["slot"] for f in look()["figs"] if not f["dim"])); pg.keyboard.press("Space")
    check(f"whoever talks stands in the light ({lit})", lit == ["A", "C", "A", "C", "AC"])
    n = pg.evaluate("performance.now()"); before = len(asked); to("Six."); t = pg.evaluate("performance.now()") - n; check(f"the story waits for a video that isn't told to play beside it, by either of its two names ({t:.0f} ms, {asked[before:]})", t > 1000 and asked[before:].count("test_mov.mp4") >= 2 and look()["film"] == "")
    pg.evaluate("window.__h.close(true)"); pg.evaluate(OPENFX.replace("0000300010", "0000900010").replace("onOpt() {}", "onOpt(k, v) { (window.__opt = window.__opt || {})[k] = v; }"), None); to("Snow."); plus = lambda: pg.evaluate("window.__h.look().more"); extra = lambda: pg.locator("[class^=e-]").count(); snows = lambda: pg.wait_for_function("(window.__h.look().more || {}).air === 'snow'"); snows(); btn = lambda: (pg.locator('[data-r="fx"]').get_attribute("aria-pressed"), pg.locator(".said").inner_text(), window_fx()); window_fx = lambda: pg.evaluate("(window.__opt || {}).fx")
    pg.click('[data-r="fx"]'); off = (plus(), extra(), btn()); pg.keyboard.press("e"); on = btn(); check(f"one click gives effects like FGO, and E brings Enhanced back ({off}, {on})", off == (None, 0, ("false", "Effects like FGO", "game")) and on == ("true", "Enhanced effects", "more") and said() == "Snow.")
    pg.click('[data-r="set"]'); pg.wait_for_function("(window.__h.look().more || {}).air === 'snow'"); pg.wait_for_timeout(500); snow = pg.evaluate("[...document.querySelectorAll('.e-air')].map((c) => c.getContext('2d').getImageData(0, 0, c.width, c.height).data.filter((v, i) => i % 4 === 3 && v > 60).length)"); kept = pg.locator('[data-seg="fx"] [aria-pressed="true"]').get_attribute("value")
    check(f"the settings agree, and it snows where it's snowy, behind and in front ({kept}, {snow} px)", kept == "more" and min(snow) > 60)
    BEARS = "(c) => { const p = document.createElement('canvas'); p.width = p.height = 64; const g = p.getContext('2d'); g.fillStyle = c; g.fillRect(0, 0, 64, 64); return window.FGL_MORE.bears(p, {tone: [90, 130, 255], hard: 1, back: [.25, 0, -.08]}); }"
    dim, white = pg.evaluate(BEARS, "#8a7f96"), pg.evaluate(BEARS, "#ffffff"); check(f"somebody who'd disappear in a blue night takes less of its light than somebody in white ({dim}, {white})", 0 <= dim < white <= 1)
    pg.wait_for_function("document.querySelectorAll('.fig.chara .e-lit').length === 2", timeout=5000); check("somebody in that place stands in its light, with one shade and one bright edge", True)
    pg.click('[data-r="shut"]'); pg.evaluate("(() => { window.__most = 0; window.__kick = 0; const f = () => { const m = window.__h.look().more; if (m) window.__most = Math.max(window.__most, m.bits); window.__kick = Math.max(window.__kick, document.querySelector('.cam').getAnimations().length); if (window.__most < 1e4) requestAnimationFrame(f); }; f(); })()"); pg.keyboard.press("Space"); to("Bang."); m = plus(); bang = pg.evaluate("[window.__most, window.__kick]"); pg.evaluate("window.__most = 1e5")
    check(f"an explosion knocks the camera, lights the place up and leaves embers behind ({bang}, {m})", bang[0] > 40 and bang[1] == 1 and m["bits"] > 10)
    pg.keyboard.press("Space"); to("Indoors."); pg.wait_for_function("!window.__h.look().more.air", timeout=5000); check("indoors it doesn't snow", True)
    pg.click('[data-r="set"]'); pg.click('[data-seg="calm"] [value="true"]'); quiet = extra() + (not pg.locator('[data-r="fx"]').is_disabled()); pg.click('[data-seg="calm"] [value="false"]'); again = extra(); pg.click('[data-seg="fx"] [value="game"]'); check(f"without shaking there's nothing of it, and Like FGO takes it away ({quiet}, {again}, {extra()})", quiet == 0 and again > 0 and extra() == 0)
    pg.evaluate("window.__h.close(true)"); pg.emulate_media(reduced_motion="reduce"); pg.evaluate(OPENFX, None); to("One."); pg.keyboard.press("Space"); to("Two."); a = pg.evaluate(shot); pg.wait_for_timeout(200); check("with less motion the static stands still", a and a == pg.evaluate(shot)); pg.emulate_media(reduced_motion="no-preference")
    # the pages: every chapter has its bar, sections come in the game's order with their parts, and a part opens by itself
    pg.evaluate("window.__h.close(true)"); pg.evaluate("location.hash = '#/story'"); pg.wait_for_selector(".chs"); n = pg.evaluate("[document.querySelectorAll('.chs li:not(:has(.own))').length, document.querySelectorAll('.chs [data-bar]').length]"); check(f"every chapter on the story page has its bar ({n})", n[0] > 30 and n[0] == n[1])
    pg.evaluate("location.hash = '#/story/fuyuki'"); pg.wait_for_selector(".qb h3"); first = pg.locator(".pin").count(); pg.click('[data-view="list"]'); pg.wait_for_selector(".secs"); check(f"a chapter opens on its map ({first})", first == 1); rows = pg.evaluate("[...document.querySelectorAll('.secs li')].map((l) => [l.querySelector('.sec').innerText.replace(/\\s+/g, ' '), [...l.querySelectorAll('.pts button')].map((b) => b.dataset.tip)])")
    check(f"sections are in the game's order, once each, with their parts ({rows})", len(rows) == 4 and rows[0][0].endswith("Prologue: Before it all") and rows[0][1] == [] and rows[1][1] == ["1-1", "1-2"])
    head = pg.locator(".hd.two h2").inner_text(); check(f"fragments and other endings don't count as sections ({head})", head in ("2 sections, a prologue and a fragment", "2 sections, a fragment and a prologue"))
    # the map: only where you've been, a node opens the bar of its section with an arrow for every part, and the bar walks from section to section
    PINS = "[...document.querySelectorAll('.pin')].map((x) => [x.querySelector('span').textContent, x.matches('.here')])"
    BAR = "(() => { const b = document.querySelector('.qb'); return b.hidden ? null : [b.querySelector('h3').textContent, [...b.querySelectorAll('.pts button')].map((x) => x.dataset.tip), [...b.querySelectorAll('.qs button')].map((x) => x.textContent), b.querySelector('.go').textContent]; })()"
    keepS = lambda js: (pg.evaluate("(() => { const S = JSON.parse(localStorage.getItem('fgl:v1')); " + js + "; localStorage.setItem('fgl:v1', JSON.stringify(S)); })()"), pg.reload(), pg.wait_for_selector(".pin span"))
    pg.click('[data-view="map"]'); pg.wait_for_selector(".pin span"); pins = pg.evaluate(PINS); mist = pg.locator(".fog").count(); inner = pg.locator("#sv").inner_text(); check(f"the map shows the places you've been to and nothing of what's ahead ({pins})", pins == [["\u25c6", True]] and mist == 1 and "far shore" not in inner and "The gate" in inner)
    bar = pg.evaluate(BAR); check(f"and the bar of the section you're in ({bar})", bar and bar[0] == "Prologue: Before it all" and len(bar[1]) == 1 and bar[3] == "Read" and pg.locator('.qb [data-step="1"]').is_disabled())
    a = pg.evaluate("document.querySelector('.mw').style.transform"); pg.click('[data-m="in"]'); box = pg.locator(".mv").bounding_box(); pg.mouse.move(box["x"] + 200, box["y"] + 200); pg.mouse.down(); pg.mouse.move(box["x"] + 120, box["y"] + 150, steps=4); pg.mouse.up(); z = pg.evaluate("document.querySelector('.mw').style.transform"); check(f"it zooms and moves ({a}, {z})", a != z and z.split("scale")[0] != a.split("scale")[0])
    keepS("S.all = true"); pins = pg.evaluate(PINS); check(f"with nothing hidden every place is there ({pins})", [x[0] for x in pins] == ["1", "2"] and pg.locator(".fog").count() == 0 and "Fragment (I)" in pg.locator(".moff").inner_text())
    pg.click('.qb [data-step="1"]'); one = pg.evaluate(BAR); pg.click('.qb [data-step="1"]'); two = pg.evaluate(BAR); pg.click('.qb [data-step="1"]'); off = pg.evaluate(BAR); pg.wait_for_timeout(900)
    check(f"the bar walks through the sections, with an arrow for every part ({one}, {two}, {off})", one[1] == ["1-1", "1-2"] and one[2] == ["\u25c6", "1"] and two[0] == "Across the water" and two[1] == ["2"] and "Fragment (I)" in off[0] and pg.locator('.qb [data-step="1"]').is_disabled())
    low = pg.evaluate("(() => { const b = document.querySelector('.qb').getBoundingClientRect(), p = [...document.querySelectorAll('.pin span')].pop().getBoundingClientRect(); return b.top - p.bottom; })()"); check(f"the bar doesn't lie over the place it's about ({low:.0f}px)", low > 0)
    pg.click('[data-m="shut"]'); gone = pg.evaluate(BAR); pg.click('[data-m="all"]'); pg.wait_for_timeout(200); fits = pg.evaluate("(() => { const v = document.querySelector('.mv').getBoundingClientRect(), m = document.querySelector('.mw').getBoundingClientRect(); return m.top >= v.top - 1 && m.bottom <= v.bottom + 1 && m.left >= v.left - 1; })()"); pg.click(".pin span"); again = pg.evaluate(BAR); pg.click('.qs [data-sec="1"]'); pg.click(".qb .pts button >> nth=1"); until("document.querySelector('#reader .tx.done')"); ok = "You said" in said(); check(f"a node opens its bar, and an arrow the reader ({gone}, {again and again[0]})", gone is None and fits and again and again[0] == "Prologue: Before it all" and ok and "1-2: A small walk" in pg.locator(".rbar b").inner_text()); pg.click('[data-r="close"]')
    # what you finish opens the next place while you watch
    pg.evaluate("(() => { const S = JSON.parse(localStorage.getItem('fgl:v1')); S.all = false; S.last = null; S.spot = {}; S.parts = {}; S.read = {100: [1]}; localStorage.setItem('fgl:v1', JSON.stringify(S)); })()"); pg.reload(); pg.wait_for_selector(".pin span"); before = pg.evaluate("document.querySelector('.qb h3').textContent"); pg.click(".qb .go"); until("document.querySelector('#reader .tx.done')"); pg.evaluate("document.querySelector('#reader [data-r=\"skip\"]') && 0")
    for _ in range(60):
        if pg.locator("#reader .end .panel").count(): break
        pg.click('[data-r="skip"]'); pg.wait_for_timeout(150)
    pg.click('#reader .end [data-r="close"]'); pg.wait_for_selector(".pin.new", state="attached"); until("document.querySelector('.qb h3').textContent === 'Across the water'"); check(f"finishing a section makes the next place appear ({before})", before == "A small walk" and pg.evaluate(PINS)[-1] == ["2", True])
    # the map that goes down: drawn as a well where the browser can, on a sheet of our own where it can't
    WELL = """([soft, ids]) => { window.FGL_SOFT = soft; const el = document.createElement('div'), w = {q: ids.map((n, i) => ({id: n, o: n, n: 'S' + (i + 1), s: String(i + 1), t: '', u: [], p: [1]})), m: [{id: 5, u: '', w: 2048, h: 1440, b: '', deep: 1}], o: {[ids[0]]: {n: 'A', x: 1000, y: 300, a: -100, m: 5, i: ''}, [ids[1]]: {n: 'B', x: 900, y: 500, a: 5, m: 5, i: ''}, [ids[2]]: {n: 'C', x: 1100, y: 700, a: 200, m: 5, i: ''}}};
      el.id = 'wt'; el.style.width = '900px'; document.querySelector('#sv').replaceWith(el); FGL_MAP.mount(el, {w: w, id: 1, shown: 1, at: 1, open: false, sec: (i) => ({no: String(i + 1), nm: 'S' + (i + 1), arrows: '', act: 'Read', ok: i < 1}), songs: () => [], song() {}}); return [el.querySelectorAll('.wl').length, el.querySelectorAll('.pin').length, el.querySelectorAll('.mw').length]; }"""
    got = pg.evaluate(WELL, [.25, [1, 2, 3]]); deep = got[0] == 2; pg.click('#wt [data-step="-1"]'); on = pg.locator("#wt .qb h3").inner_text(); until("!document.querySelector('#wt .pin').hidden") if deep else None; at = pg.evaluate("[...document.querySelectorAll('#wt .pin')].map((x) => x.hidden ? '' : x.style.transform)"); over = pg.evaluate("(() => { const b = document.querySelector('#wt .qb').getBoundingClientRect(), v = document.querySelector('#wt .mv').getBoundingClientRect(), p = document.querySelector('#wt .pin'); if (!v.width) return true; p.style.cssText += `;z-index:990;transform:translate(${b.left - v.left + b.width / 2}px,${b.top - v.top + 12}px)`; scrollTo(0, scrollY + b.top - 200); const n = document.querySelector('#wt .qb').getBoundingClientRect(); return !!document.elementFromPoint(n.left + n.width / 2, n.top + 12).closest('.qb'); })()"); check("the places stay under the bar", over)
    # a button for every layer you've come to, the deepest on top; and the game's roads, never further than you are
    if deep:
        pg.evaluate("document.querySelector('#wt').id = 'sv'"); pg.evaluate(WELL, [.25, [31105, 31112, 31126]]); names = pg.evaluate("[...document.querySelectorAll('#wt .mf button')].map((b) => b.textContent)"); here = pg.evaluate("document.querySelector('#wt .mf [aria-current=true]')?.dataset.floor"); pg.click('#wt [data-floor="0"]'); until("document.querySelector('#wt [data-floor=\"0\"]').getAttribute('aria-current') === 'true'")
        until("document.querySelector('#wt .wl.on')"); check("the well's drawing appears once it's ready", pg.evaluate("getComputedStyle(document.querySelector('#wt .wl:not(.way)')).transitionProperty") == "opacity")
        check(f"a button for every stratum you've reached takes you there ({names}, {here})", len(names) == 4 and names[0].startswith("4") and here == "3")
    roads = pg.evaluate("[FGL_WELL.roads(['31105', '31112']), FGL_WELL.roads(['31112', '31118']), FGL_WELL.roads(['31112', '31116', '31118']), FGL_WELL.roads(['1'])]"); far = [max([max(l) for l in x]) for x in roads[:2]]
    check(f"the roads are the game's, up to where you are ({far})", far == [31112, 31118] and [31112, 31117] in roads[1] and [31116, 31117] in roads[2] and [31112, 31117] not in roads[2] and roads[3] is None)
    plain = pg.evaluate("() => { HTMLCanvasElement.prototype.getContext = ((f) => function (k, ...a) { return k === 'webgl2' ? null : f.call(this, k, ...a); })(HTMLCanvasElement.prototype.getContext); document.querySelector('#wt').id = 'sv'; }"); sheet = pg.evaluate(WELL, [.25, [1, 2, 3]])
    check(f"a map that goes down is a well, and a sheet where that can't be drawn ({got}, {on}, {at}, {sheet})", on == "S1" and sheet == [0, 2, 1] and (got == [2, 2, 0] and at[0] if deep else got == sheet))
    keepS("S.read = {}; S.done = {}; S.last = null; S.spot = {}; S.parts = {}"); pg.click('[data-view="list"]')
    sub = pg.evaluate("(() => { const a = document.querySelector('.top-c h1').getBoundingClientRect(), b = document.querySelector('.top-c .sub').getBoundingClientRect(); return b.top - a.bottom; })()"); check(f"the line under a chapter's name is under it ({sub:.0f}px)", 0 <= sub < 30)
    pg.click(".pts button >> nth=1"); until("document.querySelector('#reader .tx.done')"); ok = "You said" in said(); check(f"a part opens by itself ({pg.locator('.rbar b').inner_text()})", ok and "1-2: A small walk" in pg.locator(".rbar b").inner_text()); pg.click('[data-r="close"]')
    act = pg.locator("#secs .acts").inner_text(); pg.evaluate("location.hash = '#/story'"); pg.wait_for_selector(".left"); left = pg.locator(".left [data-last]").inner_text(); check(f"and the pages know where you were ({act!r}, {left!r})", "Continue with 1-2" in act and left == "1-2: A small walk")
    pg.click("[data-resume]"); until("document.querySelector('#reader .tx.done')"); ok = "You said" in said(); check("the story page goes straight back to it", ok and pg.evaluate("location.hash") == "#/story/fuyuki")
    # home: where you were, nothing that's still locked, and a class or a place opens its own shelf
    pg.click('[data-r="close"]'); pg.evaluate("location.hash = '#/servant/62'"); pg.wait_for_selector(".spread"); pg.evaluate("location.hash = '#/'"); pg.wait_for_selector(".way"); h = pg.evaluate("[document.querySelector('.on [data-last]').innerText, document.querySelectorAll('.way a').length, document.querySelectorAll('.cg a').length, document.querySelector('.hs .faces a[href=\"#/servant/62\"]') !== null]"); check(f"home knows where you were and which page you opened ({h})", h[0] == "1-2: A small walk" and h[1] > 30 and h[2] == 15 and h[3])
    shut = pg.evaluate("(() => { const l = new Map(window.FGL_DATA.servants.map((s) => [s.n, s])); return [...document.querySelectorAll('.duo a[href^=\"#/servant/\"]')].map((a) => l.get(+a.hash.split('/')[2])).filter((s) => s.l || s.x).map((s) => s.n); })()"); check(f"nobody in today's part is still locked ({shut})", shut == [] or pg.evaluate("[...document.querySelectorAll('.duo > a[href^=\"#/servant/\"]')].every((a) => !window.FGL_DATA.servants.find((s) => s.n === +a.hash.split('/')[2]).l)"))
    pg.click("[data-place='India']"); pg.wait_for_selector(".shelf"); at = pg.evaluate("[...document.querySelectorAll('.shelf h2')].map((x) => x.firstChild.textContent.trim())"); check(f"a place opens its shelf ({at})", at == ["India"])
    # every servant leads on: F/GI's Past Chaldea first, then Atlas Academy and the wiki's own page for them
    pg.evaluate("location.hash = '#/servant/9'"); pg.wait_for_selector(".out"); out = pg.evaluate("[...document.querySelectorAll('.out a')].map((a) => a.getAttribute('href'))")
    check(f"a servant's page leads to Past Chaldea, Atlas Academy and the wiki ({out})", out == ["https://fategrandindex.com/#past/9", "https://apps.atlasacademy.io/db/NA/servant/9", "https://fategrandorder.fandom.com/wiki/Gilles_de_Rais_(Saber)"])
    lost = "[...document.querySelectorAll('.sk .fx')].filter((x) => x.getBoundingClientRect().left < x.parentElement.getBoundingClientRect().left - 1 || getComputedStyle(x).position !== 'static').length"; n = pg.evaluate("document.querySelectorAll('.sk .fx').length"); check(f"what a skill does stands under its name ({n}, {pg.evaluate(lost)})", n > 3 and pg.evaluate(lost) == 0)
    # the words page: what gives the story away stays shut, a word opens on its own card, and the search finds words by their explanation
    still = "[...document.querySelectorAll('.wd > div')].filter((x) => !x.querySelector('.more')).map((x) => x.id)"
    pg.evaluate("location.hash = '#/words/saint-graph'"); pg.wait_for_selector(".wd .hit"); hit = pg.inner_text(".hit dt"); lk = pg.evaluate(still); pg.fill("#wq", "vampire"); pg.wait_for_function("document.querySelectorAll('.wd dt').length < 5"); got = pg.locator(".wd dt").all_inner_texts()
    pg.fill("#wq", "nail holds a map"); pg.wait_for_selector("#wl .none"); none = pg.locator(".wd dt").count()
    check(f"the words page opens on a word, finds one by what it says, and keeps spoilers shut, for the search too ({hit}, {got}, {len(lk)} shut, {none})", hit == "Spirit Origin" and got == ["Dead Apostle"] and "w-lostbelt" in lk and "w-servant" not in lk and none == 0)
    # the world: only the chapters you got to, a moment shows what belongs to it, and it plays through time and back
    pg.evaluate("(() => { const S = JSON.parse(localStorage.getItem('fgl:v1') || '{}'); S.done = {100: 1, 101: 1}; S.last = null; localStorage.setItem('fgl:v1', JSON.stringify(S)); })()"); pg.evaluate("location.hash = '#/world'"); pg.reload(); pg.wait_for_selector(".wq.here span"); PIN = "[...document.querySelectorAll('.wq:not(.place)')].map((x) => x.querySelector('em').textContent)"
    pins = pg.evaluate(PIN); left = pg.locator(".wp .src").inner_text(); body = pg.locator("#globe").inner_text(); check(f"the world has the chapters you got to and not the others ({pins}, {left})", pins == ["Fuyuki", "Orleans", "Septem"] and "38 chapters" in left and "Okeanos" not in body and "Babylonia" not in body)
    sealed = pg.evaluate("(() => { const l = window.FGL_DATA.servants.filter((s) => s.x).map((s) => '#/servant/' + s.n), was = document.querySelectorAll('.we button').length; let n = 0, seen = 0; for (let i = 0; i < was; i++) { document.querySelectorAll('.we button')[i].click(); const m = document.querySelector('[data-m=more]'); if (m) m.click(); document.querySelectorAll('.wp .faces a').forEach((a) => { seen++; n += l.includes(a.getAttribute('href')); }); document.querySelectorAll('.we button')[i].click(); } return [seen, n]; })()"); check(f"nobody with a sealed page is in it, in any time ({sealed})", sealed[0] > 250 and sealed[1] == 0)
    pg.click("[data-era]:has(b:text-is('1400s'))"); pins = pg.evaluate(PIN); who = pg.locator(".wp").inner_text(); check(f"a moment keeps its own chapters and people ({pins})", pins == ["Orleans"] and "Jeanne d'Arc" in who and "Constant" in who.replace("K\u014dnstant\u00ednos", "Constant").replace("K\u014dnstant\u00eenos", "Constant") and "Gilgamesh" not in who)
    pg.click("[data-m=reset]"); pg.click("[data-layer=story]"); n = pg.locator(".wq.place").count(); pg.click("[data-layer=people]"); m = pg.evaluate(PIN); pg.click("[data-layer=all]"); check(f"the story and the servants can stand alone ({n}, {m})", n == 0 and m == [])
    pg.click("[data-m=play]"); a = pg.locator(".we [aria-pressed=true]").inner_text(); pg.wait_for_function("(a) => { const b = document.querySelector('.we [aria-pressed=true]'); return b && b.innerText !== a; }", arg=a, timeout=8000); pg.click("[data-m=play]"); b2 = pg.locator(".we [aria-pressed=true]").inner_text(); pg.wait_for_timeout(300); check(f"time plays, and stops when you say so ({a!r}, {b2!r})", a.startswith("Myths") and b2 != a and "Play" in pg.locator("[data-m=play]").inner_text())
    clash = pg.evaluate("(() => { const l = [...document.querySelectorAll('.wq span')].map((x) => x.getBoundingClientRect()); let n = 0; l.forEach((a, i) => l.slice(i + 1).forEach((b) => { if (Math.hypot(a.x + a.width / 2 - b.x - b.width / 2, a.y + a.height / 2 - b.y - b.height / 2) < 20) n++; })); return n; })()"); pg.click("[data-m=reset]"); check(f"no pin lies on another ({clash})", clash == 0)
    # the reader's own helpers: the last lines after a while away, a hard word explained, and a line kept and found back without moving where you are
    pg.evaluate("(() => { const S = JSON.parse(localStorage.getItem('fgl:v1')); S.done = {}; S.read = {}; S.met = {}; S.marks = []; S.when = Date.now() - 3 * 864e5; S.spot = {2: {s: 1, n: 0, c: []}}; S.last = {war: 100, q: 2, title: '1-2: A small walk'}; localStorage.setItem('fgl:v1', JSON.stringify(S)); })()"); pg.evaluate("location.hash = '#/story'"); pg.reload(); pg.click("[data-resume]"); pg.wait_for_selector(".tip.last"); tip = " ".join(pg.locator(".tip").inner_text().split())
    check(f"after days away the last lines come first ({tip})", "3 days ago" in tip and "Then we go on." in tip and "You said" not in tip); pg.keyboard.press("Space"); check("and one key later you go on", pg.locator(".tip").count() == 0 and "You said" in said())
    pg.keyboard.press("k"); kept = pg.evaluate("JSON.parse(localStorage.getItem('fgl:v1')).marks.map((m) => [m.war, m.q, m.s, m.n, m.t])"); pg.click('[data-r="log"]'); star = pg.locator(".kp[aria-pressed=true]").count(); pg.keyboard.press("Escape"); pg.click('[data-r="close"]'); check(f"K keeps a line, and the log has its star ({kept}, {star})", len(kept) == 1 and kept[0][:3] == [100, 2, 1] and kept[0][4].startswith("You said") and star == 1)
    was = pg.evaluate("(() => { const S = JSON.parse(localStorage.getItem('fgl:v1')); return JSON.stringify([S.last, S.spot, S.parts, S.read]); })()"); pg.evaluate("location.hash = '#/collection'"); pg.click("[data-ctab=lines]"); pg.click("[data-goline]"); until("document.querySelector('#reader .tx.done')"); ok = "You said" in said() and pg.locator(".tip").count() == 0; pg.click('[data-r="close"]'); check("a kept line opens at its own moment, and where you are stays the same", ok and was == pg.evaluate("(() => { const S = JSON.parse(localStorage.getItem('fgl:v1')); return JSON.stringify([S.last, S.spot, S.parts, S.read]); })()"))
    pg.click("[data-drop]"); check("and can be let go", pg.locator("[data-goline]").count() == 0)
    hard = lambda t: pg.evaluate("(t) => { const D = window.__words(t); return D.map((m) => t.slice(m.at, m.at + m.n)); }", t); pg.evaluate("(() => { const f = window.FGL_READER.open; window.FGL_READER.open = (R) => { window.__words = R.words; window.__word = R.word; return f(R); }; })()"); pg.evaluate("location.hash = '#/story'"); pg.click("[data-resume]"); until("document.querySelector('#reader .tx.done')")
    got = [hard("Master! A Noble Phantasm, in this Singularity?"), hard("It is a mystery to me, an old familiar face."), hard("Two Singularities, Master."), hard("Trees of Emptiness and the Foreign God."), hard("My Noble Phantasms!"), hard("One more Noble Phantasm."), hard("And a fourth Noble Phantasm.")]
    check(f"hard words are found, ordinary ones left alone, and each three times at most ({got})", got == [["Noble Phantasm", "Singularity"], [], ["Singularities", "Master"], ["Trees of Emptiness", "Foreign God"], ["Noble Phantasms"], ["Noble Phantasm"], []])
    shut1 = pg.evaluate("window.__word('foreign-god')"); check("a word from further on says only what's safe", "The rest opens when" in shut1 and "bleaching" not in shut1); pg.click('[data-r="close"]')
    # the Craft Essences: every card, nothing of a sealed servant, the text from Atlas, and the scene a Valentine's gift comes with
    pg.evaluate("(() => { const S = JSON.parse(localStorage.getItem('fgl:v1') || '{}'); S.done = {}; S.open = {}; S.all = false; S.female = true; S.spot = {}; S.got = {}; S.marks = []; localStorage.setItem('fgl:v1', JSON.stringify(S)); })()"); pg.evaluate("location.hash = '#/essences'"); pg.reload(); pg.wait_for_selector(".book.ce")
    many = pg.evaluate("[window.FGL_DATA.ces.length, new Set(window.FGL_DATA.ces.map((x) => x[0])).size, document.querySelectorAll('#el .book').length]"); pg.fill("#eq", "crown of the"); until("document.querySelectorAll('#el .book').length < 9"); one = pg.locator("#el .book b").all_inner_texts(); check(f"the Craft Essences are all there, and the search finds one ({many}, {one})", many[0] == many[1] > 2100 and many[2] > 200 and "Crown of the Star" in one)
    pg.evaluate("Object.assign(window.FGL_DATA.servants.find((x) => x.n === 14), {x: 1, l: 'other'})"); pg.fill("#eq", ""); pg.click("[data-kind='']"); more = 0 # nobody who is sealed has a card so far, so seal somebody
    while pg.locator("[data-rest]").count(): pg.click("[data-rest]"); more += 1
    tile = pg.evaluate("(() => { const a = document.querySelector(`#el a[href='#/essence/233']`); return [a.className, a.querySelectorAll('img').length, a.querySelector('b').textContent, a.outerHTML.includes('Apple')]; })()"); check(f"a sealed servant's card says nothing ({tile})", tile == ["book sealed", 0, "Sealed", False] and more > 2 and pg.locator("#el .book").count() == many[0])
    pg.fill("#eq", "golden apple"); until("document.querySelectorAll('#el .book').length < 9"); found = pg.locator("#el").inner_text(); pg.evaluate("location.hash = '#/essence/233'"); pg.wait_for_selector(".sheet .seal"); check(f"the search and its own page don't either ({found!r})", "233" not in found and pg.locator("#main img").count() == 0 and pg.inner_text("#main h1") == "A sealed card" and "Apple" not in pg.title())
    pg.evaluate("location.hash = '#/essence/114'"); pg.wait_for_selector(".verso p"); back = pg.locator(".verso p").all_inner_texts(); check(f"a card has its text ({back})", back[:2] == ["The first <b>part</b>.", "And the\nsecond."] and "Drawn by Somebody" in back[2])
    pg.evaluate("window.__plays.length = 0"); pg.click("[data-scene]"); until("document.querySelector('#reader .tx.done')"); first = said(); bg = pg.evaluate("document.querySelector('.bgs img').src.split('/').pop()"); heard = pg.evaluate("window.__plays"); check(f"its scene plays, with the voice for your Master, and keeps quiet about chapters you haven't read ({first}, {bg}, {heard})", "Not yet." in first and bg.startswith("back10400_") and heard[-1:] == ["0_V020.mp3"])
    pg.keyboard.press("k"); pg.keyboard.press("Space"); until("document.querySelector('#reader .end .panel')"); end = " ".join(pg.inner_text("#reader .end .panel").split()); pic = pg.locator("#reader .end img").count(); pg.click('[data-r="close"]'); S1 = pg.evaluate("(() => { const S = JSON.parse(localStorage.getItem('fgl:v1')); return [S.got, S.spot, S.last && S.last.war, S.marks.map((m) => [m.war, m.q])]; })()")
    check(f"at the end you get the card, and only the scene counts as seen ({end}, {S1})", "Crown Saber" in end and "Back to the card" in end and pic == 1 and S1[0] == {"114": 1} and S1[1] == {} and S1[3] == [["ce", 114]] and "again" in pg.inner_text("[data-scene]"))
    pg.click("[data-scene]"); until("document.querySelector('#reader .tx.done')"); pg.click('[data-r="auto"]'); pg.wait_for_timeout(2300); stays = pg.locator("#reader .end").count(); pg.evaluate("window.__last.onended()"); pg.wait_for_selector("#reader .end .panel", timeout=4000); pg.click('[data-r="close"]'); check(f"on Auto a line stays until it's been said ({stays})", stays == 0)
    pg.evaluate("location.hash = '#/collection'"); pg.click("[data-ctab=lines]"); pg.click("[data-goline]"); until("document.querySelector('#reader .tx.done')"); ok = "Not yet." in said(); pg.click('[data-r="close"]'); pg.click("[data-drop]"); check("a line you kept in it opens again", ok)
    pg.evaluate("(() => { const S = JSON.parse(localStorage.getItem('fgl:v1')); S.done = {303: 1}; localStorage.setItem('fgl:v1', JSON.stringify(S)); })()"); pg.evaluate("location.hash = '#/essence/114'"); pg.reload(); pg.click("[data-scene]"); until("document.querySelector('#reader .tx.done')"); check(f"once you've read the chapter, it speaks freely ({said()})", "You were there." in said() and pg.evaluate("document.querySelector('.bgs img').src.split('/').pop()").startswith("back38300_")); pg.click('[data-r="close"]')
    pg.evaluate("location.hash = '#/servant/97'"); pg.wait_for_selector(".from"); src = pg.evaluate("[...document.querySelectorAll('.from a')].map((a) => a.href)"); check(f"a long page says where its history was checked ({len(src)})", len(src) == len(pg.evaluate("window.FGL_DATA.servants.find((s) => s.n === 97).src")) and all(u.startswith("https://") for u in src))
    pg.evaluate("location.hash = '#/servant/2'"); pg.wait_for_selector(".cer"); mine = pg.locator(".cer").all_inner_texts(); check(f"a servant's page has their cards ({len(mine)})", any("Crown of the Star" in x for x in mine) and any("with a scene" in x.lower() and "Crown Saber" in x for x in mine))
    # the paper look: books on shelves, and back again; the reader has its own colours in both
    pg.evaluate("location.hash = '#/servants'"); pg.wait_for_selector(".book")
    pg.click("#opt-btn"); pg.select_option("#o-l", "paper"); pg.click("#opts .go"); pg.wait_for_selector(".spine"); lk = lambda: pg.evaluate("[document.documentElement.dataset.look || '', document.querySelectorAll('.spine').length, document.querySelectorAll('.book').length, getComputedStyle(document.querySelector('.lead h1')).fontFamily.split(',')[0], getComputedStyle(document.querySelector('#reader')).fontFamily.split(',')[0]]"); on = lk()
    pg.reload(); pg.wait_for_selector(".spine"); pg.click("#opt-btn"); pg.select_option("#o-l", "gold"); pg.click("#opts .go"); pg.wait_for_selector(".book"); off = lk(); check(f"Settings switches to the paper look and back ({on}, {off})", on[0] == "paper" and on[1] > 0 and on[2] == 0 and on[3] == "Grenze" and on[4] == "Outfit" and off[0] == "" and off[1] == 0 and off[3] == "Outfit")
    fam = "[getComputedStyle(document.querySelector('main h1, main h2')).fontFamily, getComputedStyle(document.querySelector('#reader')).fontFamily, document.documentElement.scrollWidth - innerWidth]"
    # the browser tells the page a moment after the click that Settings has closed, so wait for the letters to change
    pg.click("#opt-btn"); names = pg.evaluate("[...document.querySelectorAll('#o-f option')].map((x) => x.value)"); pg.select_option("#o-f", "Calibri"); pg.click("#opts .go"); pg.wait_for_selector("html[data-font]"); mine = pg.evaluate(fam); pg.reload(); pg.wait_for_selector(".book"); kept = pg.evaluate(fam)
    pg.click("#opt-btn"); pg.select_option("#o-f", ""); pg.click("#opts .go"); pg.wait_for_selector("html:not([data-font])"); back = pg.evaluate(fam)
    check(f"a standard font for the pages, kept, and back again; the reader keeps its own ({mine[0]}, {back[0]})", mine[0].startswith("Calibri") and kept == mine and back[0].startswith("Outfit") and "Calibri" not in mine[1] and "Arial" in names and not any("Comic" in n for n in names) and mine[2] <= 0)
    # what was measured in the game's 6-4: black blades, a honeycomb wall, fire that covers the screen; and each of them really draws something
    M = pg.evaluate("""() => ['bit_talk_barrier02_fs', 'bit_talk_gram_slash_violet_02', 'bit_talk_v_slash02', 'bit_talk_quick_slash_ppl', 'bit_talk_fire_wall', 'bit_talk_29', 'bit_talk_blow02', 'bit_talk_06_b3', 'bit_talk_43h_fs'].map((n) => {
      const l = FGL_FX.look(n), m = FGL_FX.make(l, 1, false), c = m.el.querySelector('canvas'); m.at(l.best || 1.2); const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let on = 0, sum = 0; for (let i = 0; i < d.length; i += 40) if (d[i + 3] > 40) { on++; sum += (d[i] + d[i + 1] + d[i + 2]) / 3; } return [n.slice(9), l.once, l.flat, Math.round(on / (d.length / 40) * 100), Math.round(sum / Math.max(1, on))]; })""")
    check(f"the effects measured in 6-4 draw what they should ({M})", all(m[3] > 0 for m in M) and M[0][3] > 90 and not M[0][1] and all(m[2] and m[4] < 90 for m in M[1:3]) and M[4][3] > 90)
    # drawings of what the game shows on a black screen: the sixteen clocks and the moments, all of them there and moving
    K = pg.evaluate("""(names) => names.map((n) => { const l = FGL_FX.look(n); if (!l) return [n, "unknown"]; FGL_MOMENTS.slow(l.draw).forEach((f) => f()); const m = FGL_FX.make(l, 1, false), c = m.el.querySelector('canvas'), at = (t) => { m.at(t); return c.getContext('2d').getImageData(0, 0, c.width, c.height).data; }, a = at(l.best || 1.2), b = /clock|Card|countdown/.test(l.draw) ? at(1) : at((l.best || 1.2) + .4); let on = 0, moved = 0; for (let i = 0; i < a.length; i += 40) { if (a[i + 3] > 40) on++; if (Math.abs(a[i] - b[i]) + Math.abs(a[i + 1] - b[i + 1]) + Math.abs(a[i + 2] - b[i + 2]) + Math.abs(a[i + 3] - b[i + 3]) > 6) moved++; } return [n, on, moved, l.draw]; })""",
      [f"bit_talk_yuga_clock_{i:02}" for i in range(1, 17)] + ["bit_talk_07_02", "bit_talk_07_negaposi_inversion", "bit_talk_zero_sail2", "bit_talk_door_open", "bit_talk_marblebg", "bit_talk_light_wave", "bit_talk_arjuna_alter_np", "bit_talk_arjuna_alter_np2", "bit_talk_rama_np", "bit_talk_command_light", "bit_talk_golden_spark", "bit_talk_i_know02", "bit_talk_security", "bit_chapterstart402", "bit_queststart401", "bit_chapterclear402"] + ["bit_talk_" + n for n in ("blood_hunt", "blight_01", "bubble_fs", "elevator_up01", "elevator_down", "light_wave02", "ereshki01", "ereshki02", "ereshki03", "telop01", "telop_fieldskill", "zero_dive1", "black_insect", "black_insect02", "insect_blackout")])
    dead = [k for k in K if len(k) < 4 or k[1] < (200 if k[-1] != "star" else 60) or k[2] < 8]; check(f"the clocks and the moments are drawn, and they move ({len(K)}, {dead})", len(K) == 47 and not dead)
    pg.evaluate("window.__h && window.__h.close(true)"); pg.evaluate(OPENFX.replace("0000300010", "0000800010").replace('title: "Test",', 'title: "Test", card: {era: "Our era", war: "Our chapter", label: "Section 1", name: "Our title"},'), None); to("Card."); pg.keyboard.press("Space"); pg.wait_for_selector(".cards canvas"); pg.wait_for_timeout(4500)
    over = pg.evaluate("(() => { const c = document.querySelector('.cards'), v = [...document.querySelectorAll('.stage .veil')]; return [v.every((x) => !!(x.compareDocumentPosition(c) & 4)), window.FGL_CARD.war, +c.firstChild.style.opacity]; })()"); check(f"a chapter's card shows through the dark, with its name ({over})", over == [True, "Our chapter", 1])
    pg.wait_for_selector(".leaf", timeout=12000); leaf = pg.locator(".leaf").inner_text().split("\n"); boxed = pg.evaluate("document.querySelector('.dlg').classList.contains('gone')"); to("After."); pg.click('[data-r="log"]'); logged = pg.locator(".back").inner_text(); pg.click('[data-r="shut"]')
    check(f"words that belong to the picture fly by there, and end up in the log ({leaf}, {boxed})", "Far away." in leaf and "Long ago." in leaf and boxed and pg.locator(".leaf").count() == 0 and "Far away." in logged and "Long ago." in logged)
    # every section opens with its title; not when the game brings a card itself, not halfway. In FGO's own look only where we know the game's card
    def opens(id, spot=None, fx="more", era="", label="Section 1", part="oc"):
        pg.evaluate("window.__h.close(true)"); pg.evaluate(OPENFX.replace("0000300010", id).replace('title: "Test",', 'title: "Test", card: {part: "%s", era: "%s", war: "W", label: "%s", name: "N"},' % (part, era, label)).replace("opts: {", 'opts: {fx: "%s", ' % fx), spot)
        pg.wait_for_function("document.querySelector('.cards canvas') || window.__h.look().waiting"); return pg.locator(".cards canvas").count()
    o = [opens("0000900010"), opens("0000800010"), opens("0000900010", {"s": 0, "n": 2, "c": []}), opens("0000900010", None, "game", "", "Prologue")]; check(f"every section opens with its title, once ({o})", o == [1, 0, 0, 0])
    o = [opens("0000900010", None, "game", e, part=p) for p, e in (("1", "First Singularity"), ("2", "Lostbelt No.9"))]; check(f"FGO's own look opens numbered sections with a title too ({o})", o == [1, 1])
    rang = pg.evaluate("window.__h.look().sounds.map((x) => x[0]).filter((x) => /^card/.test(x))"); check(f"a title has its sound ({rang})", rang == ["card lostbelt"])
    five = pg.evaluate("""() => [["1", "First Singularity", "W"], ["1.5", "Pseudo-Singularity I", "W"], ["2", "Lostbelt No.9", "W"], ["2", "Lostbelt No.6", "Avalon le Fae"], ["oc", "Ordeal Call IX", "W"], ["2", "Realm of W", "W"]].map(([part, era, war]) => { window.FGL_CARD = {part, era, war, label: "Section 1", name: "N", more: true}; const x = window.FGL_FX.make(window.FGL_FX.look(window.FGL_CARDS.name()), 1); const c = x.el.firstChild, at = (t) => { x.at(t); return c.getContext("2d").getImageData(0, 0, c.width, c.height).data; }, d = at(3); let r = 0, b = 0; for (let i = 0; i < d.length; i += 4000) { r += d[i]; b += d[i + 2]; } const n = d.length / 4000; return [window.FGL_CARDS.kind(), Math.round(r / n), Math.round(b / n)]; })"""); k = {x[0]: x for x in five}
    check(f"each part of the story has a title card of its own ({five})", [x[0] for x in five] == ["part1", "remnant", "lostbelt", "avalon", "ordeal", "lostbelt"] and k["part1"][2] > k["part1"][1] and k["remnant"][1] < 60 and k["avalon"][1] > k["avalon"][2] + 15 and k["lostbelt"][2] > 220 and 150 < k["ordeal"][1] < 235)
    notes = pg.evaluate("""async () => { const o = {}; for (const k of window.FGL_CHIME.kinds) { const c = new OfflineAudioContext(1, 22050 * 6, 22050); window.FGL_CHIME.play(c, c.destination, k, 0, 1); const d = (await c.startRendering()).getChannelData(0); let m = 0, z = 0; d.forEach((v, i) => { m = Math.max(m, Math.abs(v)); if (Math.abs(v) > .002) z = i; }); o[k] = [+m.toFixed(2), +(z / 22050).toFixed(1)]; } return o; }"""); check(f"titles and buttons sound, not too loud, and it ends ({notes})", len(notes) == 7 and all(.1 < m < 1 for m, z in notes.values()) and notes["tap"][1] < 1.2)
    opens("0000900010"); pg.wait_for_timeout(900); n = pg.evaluate("performance.now()"); pg.keyboard.press("Space"); to("Snow."); t = pg.evaluate("performance.now()") - n; check(f"a tap puts the title away ({t:.0f} ms)", t < 3000 and pg.locator(".cards canvas").count() == 0)
    # plain black fills its whole square: walls run from top to bottom, cinema bars are as thin as the script wants, and one at 0,800 is gone
    pg.evaluate("window.__h.close(true)"); pg.evaluate(OPENFX.replace("0000300010", "0000990010"), None); rects = lambda: pg.evaluate("[...document.querySelectorAll('.fig.scene, .fig.image')].filter((n) => +n.style.opacity > 0).map((n) => { const r = n.getBoundingClientRect(); return [r.left, r.top, r.right, r.bottom].map(Math.round); }).sort((a, b) => a[0] - b[0] || a[1] - b[1])")
    two = lambda t: (to(t), pg.wait_for_timeout(180)); two("Walls."); wall = rects(); pg.keyboard.press("Space"); two("Bars."); bar = rects()  # they fade in for a tenth of a second
    check(f"black walls left and right run from top to bottom, and stand where the script puts them ({wall})", len(wall) == 2 and all(r[1] <= 0 and r[3] >= 640 for r in wall) and wall[0][0] <= 0 and wall[1][2] >= 1280 and abs((wall[1][0] - wall[0][2]) / 640 - 1.46) < .05)
    check(f"cinema bars are thin, reach both sides, and one that's just out of sight isn't there ({bar})", len(bar) == 2 and all(r[0] <= 0 and r[2] >= 1280 for r in bar) and 60 < bar[0][3] < 86 and 60 < 640 - bar[1][1] < 86)
    pg.evaluate("window.__h.close(true)"); pg.evaluate("window.__ready = []; window.__plays.length = 0; window.__peek = 0; window.__look = setInterval(() => { const v = document.querySelector('.stage .veil'), b = document.querySelector('.bgs').firstChild; if (b && +v.style.opacity < 1) window.__peek++; }, 15)"); pg.evaluate(OPENFX.replace("0000300010", "0000700010"), None); to("Dark."); peek = pg.evaluate("[window.__peek, document.querySelector('.stage .veil').style.opacity]"); pg.keyboard.press("Space"); to("Light."); pg.wait_for_timeout(200)
    light = pg.evaluate("(() => { clearInterval(window.__look); return document.querySelector('.stage .veil').style.opacity; })()"); check(f"a scene stays dark until the script lets the light in ({peek}, {light})", peek == [0, "1"] and light == "0")
    got = pg.evaluate("[window.__ready.filter((x) => /^ad/.test(x[0])), window.__plays]"); check(f"its sounds are fetched before they're needed, each once ({got})", got == [[["ad1.mp3", 0], ["ad2.mp3", 0]], ["ad1.mp3", "ad2.mp3"]])
    # a Lostbelt's map plays its own song, not the Shadow Border's, and only the ones you got to
    pg.evaluate("(s) => localStorage.setItem('fgl:v1', JSON.stringify(Object.assign(JSON.parse(localStorage.getItem('fgl:v1')), s)))", {"last": {"war": 308, "q": 3000809, "title": "x"}, "all": False, "show": "map"}); pg.evaluate("window.__h.close(true)"); pg.evaluate("location.hash = '#/story/lb6-avalon-le-fae'"); pg.reload(); pg.wait_for_selector('[data-m="song"]')
    pg.click('[data-m="song"]'); until("window.__plays.length > 0"); pg.click('#tune [data-t="next"]'); pg.click('#tune [data-t="next"]'); got = pg.evaluate("window.__plays"); pg.click('#tune [data-t="stop"]')
    big = "(() => { const r = document.querySelector('.map.qm').getBoundingClientRect(); return [r.width, r.height, innerWidth, innerHeight]; })()"; page = pg.evaluate(big); pg.click('[data-m="full"]'); full = pg.evaluate(big); pg.keyboard.press("Escape"); after = pg.evaluate(big)
    check(f"the map is wide, fills the window and goes back ({page}, {full}, {after})", page[0] > .8 * page[2] and full[:2] == full[2:] and after == page and not pg.evaluate("document.documentElement.classList.contains('bigmap')"))
    check(f"a Lostbelt's map plays its own song ({got})", got == ["BGM_MAP_74.mp3", "BGM_MAP_73.mp3", "BGM_MAP_74.mp3"]); pg.evaluate("window.__h = {close() {}}")
    # starting over: one chapter or everything, what isn't progress stays, and undo brings it all back
    pg.evaluate("window.__h.close(true)"); before = pg.evaluate("localStorage.getItem('fgl:v1')"); full = {"read": {"100": [1], "101": [5]}, "done": {"101": 1}, "parts": {"2": [1]}, "spot": {"4": {"s": 0, "n": 2, "c": []}, "ce9": {"s": 0, "n": 1, "c": []}}, "ways": {"1000": [5], "77": [1]}, "marks": [{"q": 1, "war": 100, "s": 0, "n": 1, "t": "x"}], "last": {"war": 100, "q": 4, "title": "x"}, "open": {}, "met": {}, "when": 5, "seen": [], "speed": 95, "all": False}
    pg.evaluate("(s) => localStorage.setItem('fgl:v1', JSON.stringify(Object.assign(JSON.parse(localStorage.getItem('fgl:v1')), s)))", full); pg.evaluate("location.hash = '#/story/fuyuki'"); pg.reload(); pg.wait_for_selector("#secs [data-over]")
    NOW = "(() => { const s = JSON.parse(localStorage.getItem('fgl:v1')); return [s.read, s.done, s.parts, s.spot, s.ways, s.last, s.marks.length, s.speed]; })()"; was = pg.evaluate(NOW)
    pg.click("#secs [data-over]"); one = pg.evaluate(NOW); pg.click("[data-undo]"); back = pg.evaluate(NOW)
    check(f"a chapter starts over without touching the others, and undo brings it back ({one})", one == [{"101": [5]}, {"101": 1}, {}, {"ce9": {"s": 0, "n": 1, "c": []}}, {"77": [1]}, None, 1, 95] and back == was and pg.locator("#undo").is_hidden())
    pg.click("#opt-btn"); pg.click("#opts [data-over]"); every = pg.evaluate(NOW); pg.evaluate("location.hash = '#/story'"); pg.wait_for_selector(".chs"); gone = pg.locator("main [data-over]").count(); pg.click("[data-undo]"); pg.click(".lead [data-over]"); again = pg.evaluate(NOW)
    check(f"the whole story starts over, from the settings and the story page ({every}, {gone})", every == again == [{}, {}, {}, {"ce9": {"s": 0, "n": 1, "c": []}}, {}, None, 1, 95] and gone == 0)
    pg.evaluate("(s) => localStorage.setItem('fgl:v1', s)", before); pg.reload()
    # a chapter that's only in Japan: from the Japanese game in all things, with English names, split from its prologue, and what's in English stays that way
    seen = []; pg.on("request", lambda r: seen.append(r.url)); pg.evaluate("location.hash = '#/story/final-chapter-prologue'"); pg.wait_for_selector("#secs [data-read]"); pro = pg.evaluate("document.querySelector('#secs h2').textContent")
    pg.evaluate("location.hash = '#/story/final-chapter'"); until("/^1 section/.test((document.querySelector('#secs h2') || {}).textContent)"); fin = pg.evaluate("document.querySelector('#secs h2').textContent"); pg.evaluate("window.__plays.length = 0"); pg.click("#secs [data-read]"); until("document.querySelector('#reader .tx.done')")
    jp = pg.evaluate("[document.getElementById('reader').lang, document.querySelector('.nm span').firstChild.data, document.querySelector('.nm small').textContent, document.querySelector('.ink').textContent, [...window.__plays]]"); src = [u for u in seen if "/NA/" in u and ("/Back/" in u or "/Script/" in u or "/war/" in u)]
    check(f"a chapter that's only in Japan plays in Japanese ({pro}, {fin}, {jp}, {src})", pro == "A prologue" and fin == "1 section and a prologue" and jp == ["ja", "マシュ", "Mash", "先輩。", ["se9.mp3"]] and not src and any("/JP/Back/back10400" in u for u in seen))
    pg.click('[data-r="close"]'); pg.evaluate(OPENFX, None); until("!!document.querySelector('.bgs img')"); check("and the next English scene is English again", pg.evaluate("document.getElementById('reader').lang === '' && FGL_STAGE.ST.endsWith('/NA/')")); pg.evaluate("window.__h.close(true)")
    # the collection: what's in the scenes you finished and nothing else, black isn't a picture, and a song plays on while you look around
    COL = "[[...document.querySelectorAll('#ctabs small')].map((x) => +x.textContent), document.querySelector('#walk').textContent, Object.keys(JSON.parse(localStorage.getItem('fgl:kept') || '{}'))]"
    def coll(state):
        pg.evaluate("(s) => { const S = Object.assign(JSON.parse(localStorage.getItem('fgl:v1')), {read: {}, done: {}, parts: {}, spot: {}}, s); localStorage.setItem('fgl:v1', JSON.stringify(S)); localStorage.removeItem('fgl:kept'); location.hash = '#/collection'; }", state)
        pg.reload(); pg.wait_for_selector("#coll > *"); pg.wait_for_timeout(600); return pg.evaluate(COL)
    none = coll({}); two = coll({"read": {"100": [1]}}); one = coll({"parts": {"2": [1]}})
    check(f"the collection has the scenes you finished ({none}, {two}, {one})", none == [[0, 0, 0], "", []] and two == [[0, 0, 0], "", ["0000200010"]] and one[0] == [1, 1, 0] and one[2] == ["0000100010"])
    pg.evaluate("window.__plays.length = 0"); pg.click("[data-song]"); pg.evaluate("location.hash = '#/skills'"); pg.wait_for_selector(".gl"); on = pg.evaluate("[window.__plays, document.getElementById('tune').hidden]")
    pg.click('#tune [data-t="stop"]'); check(f"a song plays on while you look around, until you close it ({on})", len(on[0]) == 1 and on[0][0].endswith(".mp3") and not on[1] and pg.evaluate("document.getElementById('tune').hidden"))
    pg.evaluate("location.hash = '#/collection'"); pg.wait_for_selector("[data-ctab=pictures]"); pg.wait_for_timeout(300); pg.click("[data-ctab=pictures]"); pg.click("[data-shot]"); big = pg.locator("#look img").get_attribute("src"); pg.keyboard.press("Escape")
    check(f"a picture opens large and closes again ({big})", "/NA/Back/back" in big and not pg.evaluate("document.getElementById('look').open"))
    b.close()
check(f"no errors on the page ({errs[:3]})", not errs)
sys.exit(1 if fails else 0)
