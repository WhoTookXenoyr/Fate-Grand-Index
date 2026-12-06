import os
# 0.70.0: the owner resets every album. Noyr (6 Dec 2026): "I want to reset the albums for everyone that has an account
# since I changed the drop rates, but I want to give them back the packs they opened". His answers: Fragments go to 0,
# rewards and missions already taken stay taken.
# Here, without a server: the statement that resets every player (gacha.js RESET_USERS) on SQLite (which D1 is), with
# the tables steps 1–6 make, against settle() in Node for the same rows:
# - each player gets the packs they opened on top of what the timer has brought (it stops at the cap; packs past the
#   cap stay), and a timer part-way to its next pack keeps its progress;
# - opened, pity, Fragments, score, showcase and the market's state start again; rewards, missions, streak, the daily
#   bonus and the gift taken stay; every version moves;
# - a second reset gives nothing more;
# - the owner's limits: 600 config saves an hour (60 ran out while tuning rates), the reset 10 an hour, and refused past
#   the row budget. The rest (the route, the page) is tests/api/test_hosted_reset.py.
import sys, json, re, shutil, sqlite3, subprocess, tempfile
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
fails = []
def check(label, ok):
    print(("PASS " if ok else "FAIL ") + label)
    if not ok: fails.append(label)

H = 3600000
T = 1796500000000
# id, packs, tick, opened  (cap 8, one pack every 4 hours)
ROWS = [
    ("full", 12, T - 50 * H, 7),        # past the cap (a gift): the timer adds nothing, the 7 come on top
    ("fills", 2, T - 13 * H, 10),       # 3 packs from the timer (5), then 10: past the cap, the timer stops
    ("part", 2, T - 13 * H, 1),         # 3 from the timer, 1 back: 6, an hour into the next pack still
    ("idle", 0, T - 80 * H, 0),         # never opened: the timer fills to 8, nothing more
    ("fresh", 5, T - 1 * H, 3),         # nothing from the timer yet: 5 + 3, an hour in
]
JS = r"""
import * as g from "./gacha.js";
const cfg = g.cfgClean(JSON.parse(JSON.stringify(g.DEFAULT_CFG)));
const rows = %s, t = %d;
console.log(JSON.stringify({sql: g.RESET_USERS, per: cfg.timer.hours * 3600000, cap: cfg.timer.cap,
  lim: [g.CFG_SAVES, g.RESETS, g.RESET_ROWS],
  want: rows.map(([id, packs, tick, opened]) => { const s = g.settle(cfg, {packs: packs, tick: tick}, t); return [id, s.packs + opened, s]; })}));
""" % (json.dumps(ROWS), T)
tmp = tempfile.mkdtemp(prefix="fgi-reset-")
try:
    for f in os.listdir(os.path.join(ROOT, "server")):
        if f.endswith(".js"): shutil.copy(os.path.join(ROOT, "server", f), tmp)
    open(os.path.join(tmp, "package.json"), "w").write('{"type": "module"}')
    open(os.path.join(tmp, "t.js"), "w").write(JS)
    r = subprocess.run(["node", "t.js"], cwd=tmp, capture_output=True, text=True, timeout=120)
    if r.returncode: print(r.stderr[-2000:])
    o = json.loads(r.stdout.strip().splitlines()[-1]) if r.returncode == 0 else {}
finally:
    shutil.rmtree(tmp, ignore_errors=True)
check("server/gacha.js runs in Node and has the reset statement", bool(o) and o["sql"].startswith("UPDATE gacha_users SET"))
if o:
    check(f"the owner's limits: 600 config saves an hour, 10 resets, a row budget of 50,000 ({o['lim']})", o["lim"] == [600, 10, 50000])
    sch = open(os.path.join(ROOT, "server", "schema.js"), encoding="utf-8").read()
    block = lambda name: re.findall(r"`([^`]*)`", re.search(r"const %s = \[(.*?)\n\];" % name, sch, re.S).group(1))
    db = sqlite3.connect(":memory:")
    for v in ("V1", "V2", "V3", "V4", "V5", "V6"): [db.execute(q) for q in block(v)]
    for (i, p, tk, op) in ROWS:
        db.execute("""INSERT INTO gacha_users (id, packs, tick, daily, gift, dust, opened, dry, score, show, streak, got, mis, mkt, ver)
                      VALUES (?, ?, ?, 20000, 'g1', 345, ?, 17, '{"pts":9}', '[2,3]', 4, '["s:t5:Saber"]', '{"d":20000,"took":["d:open3"]}', '{"b":[1]}', 'old')""", (i, p, tk, op))
    run = lambda: db.execute(o["sql"], (T, o["per"], o["cap"], "newver1"))
    run()
    got = {r[0]: r for r in db.execute("SELECT id, packs, tick, opened, dry, dust, score, show, mkt, ver, daily, gift, streak, got, mis FROM gacha_users")}
    for (i, total, s) in o["want"]:
        g = got[i]
        # the stored tick may sit on the cap's moment (settle() reads it as now); what counts is what settle() gives next
        tick_ok = g[2] == s["tick"] or (g[1] >= o["cap"] and g[2] == T)
        check(f"{i}: {g[1]} packs, as settle() + the packs opened says ({total}); its timer {'keeps its progress' if g[1] < o['cap'] else 'stops at the cap'} ({g[2] - T}, {s['tick'] - T})",
              g[1] == total and tick_ok)
    check(f"the timer's part-way progress stays (part: next pack in 3 h, {(got['part'][2] + o['per'] - T) / H} h)", got["part"][2] + o["per"] - T == 3 * H)
    check("opened, pity, Fragments, score, showcase and the market's state start again",
          all(g[3:9] == (0, 0, 0, "{}", "[]", "{}") for g in got.values()))
    check("rewards and missions taken, the streak, the daily bonus and the gift taken stay",
          all(g[10:] == (20000, "g1", 4, '["s:t5:Saber"]', '{"d":20000,"took":["d:open3"]}') for g in got.values()))
    check("every player's version moves (a pull under way fails its lock)", all(g[9] == "newver1" for g in got.values()))
    before = {r[0]: r[1] for r in db.execute("SELECT id, packs FROM gacha_users")}
    run()
    after = {r[0]: r[1] for r in db.execute("SELECT id, packs FROM gacha_users")}
    check(f"a second reset gives nothing more ({before} → {after})", before == after)

gs = open(os.path.join(ROOT, "server", "gacha.js"), encoding="utf-8").read()
fn = re.search(r"export async function resetAlbums\(ctx\) \{(.*?)\n\}", gs, re.S).group(1)
check("the reset: owner only, a limit of its own, RESET typed, one batch",
      "isOwner(env, u)" in fn and 'throttle(env, "gacha-reset:"' in fn and 'b.confirm !== "RESET"' in fn and fn.count("env.DB.batch(") == 1)
for q in ("DELETE FROM gacha_cards", "DELETE FROM gacha_shop WHERE state = 'open'", "UPDATE gacha_trades SET state = 'cancelled'", "DELETE FROM gacha_market"):
    check(f"…and in that batch: {q}", q in fn)
app = open(os.path.join(ROOT, "server", "app.js"), encoding="utf-8").read()
check("the route: POST /api/gacha/reset", '["POST", /^gacha\\/reset$/, ga.resetAlbums]' in app)

print(f"\n{len(fails)} failed" if fails else "\nall passed")
sys.exit(1 if fails else 0)
