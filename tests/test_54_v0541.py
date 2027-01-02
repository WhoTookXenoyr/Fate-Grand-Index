import os
# 0.54.1-beta: security fixes from the daily security check (23–25 Nov 2026).
# - Coming to NA: the page has only the upcoming servants' cards; their kits are the server's (server/upcoming_data.js,
#   GET /api/upcoming, owner only). Checked here in the built files; the server's side is tests/api/test_hosted_owner.py.
# - The database's new column (users.docs_bytes, schema step 2) counts a roster the way server/sync.js does, for the
#   rosters already there (run here on SQLite, which D1 is).
# - Every route that changes something on the server has a limit (a throttle, a quota, a password check), or is on a
#   short list of ones that don't need one. A new route without one fails here (the friends and sync findings).
# The limits themselves are tests/api/test_hosted_limits.py.
import sys, json, re, sqlite3
sp = sys.argv[1]
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
fails = []
def check(label, ok):
    print(("PASS " if ok else "FAIL ") + label)
    if not ok: fails.append(label)
read = lambda *p: open(os.path.join(ROOT, *p), encoding="utf-8").read()

# ---------- Coming to NA: cards in the page, kits on the server ----------
data = open(os.path.join(sp, "atlas_data.js"), encoding="utf-8").read()
cards = json.loads(re.search(r"^const ATLAS_UP = (.*?);?$", data, re.M).group(1))
srv = read("server", "upcoming_data.js")
kits = json.loads(re.search(r"^export const UPCOMING = (.*?);?$", srv, re.M).group(1))
# (an empty list is fine: on 26 Dec 2026 NA caught up with JP's servants, so Coming to NA had nobody in it)
check(f"the page's ATLAS_UP has only what a card shows ({sorted({k for c in cards for k in c})})", all(set(c) <= {"no", "id", "n", "c", "r", "f", "im", "up"} and len(c.get("im", [])) <= 1 for c in cards))
check(f"the server has the same servants in full ({[x['no'] for x in kits]})", [x["no"] for x in kits] == [c["no"] for c in cards] and all(x.get("sk") and x.get("np") for x in kits))
words = sorted({s["n"] for x in kits for s in x["sk"]} | {n["n"] for x in kits for n in (x["np"] if isinstance(x["np"], list) else [x["np"]]) if isinstance(n, dict) and n.get("n")})
APP = sorted(n for n in os.listdir(os.path.join(ROOT, "site", "app")) if n.endswith((".js", ".css")))  # the site's page is in pieces
for f in (("site", "index.html"), *(("site", "app", n) for n in APP), ("dist", "Fate_Grand_Index.html"), ("build", "seeded.html")):
    t = read(*f); hits = [w for w in words if w in t]
    check(f"{'/'.join(f)}: none of their skill or NP names ({len(words)} looked for; found {hits[:3]})", not hits)
site = os.listdir(os.path.join(ROOT, "site"))
check(f"and the site's files don't include the server's data ({site})", not any("upcoming" in x for x in site))
check("the data jobs commit the server's kits with the page", all("server/upcoming_data.js" in read(".github", "workflows", w) for w in ("na-data.yml", "upcoming.yml")))
check("the data check looks at the server's kits too (addresses off Atlas Academy)", "upcoming_data.js" in read("tools", "check_data.py"))
# 0.66.1 (the daily security log, 30 Nov): and at JP's page data, which the data job keeps as it was when it fails
import subprocess, tempfile
_jp = os.path.join(ROOT, "src", "data", "atlas_jp.json")
if os.path.exists(_jp):
    _d = json.load(open(_jp, encoding="utf-8")); _tmp = tempfile.mkdtemp()
    _bad = dict(_d, S=_d["S"][:-1]); _bad["C"] = [dict(_d["C"][0], img="https://evil.example/x.png")] + _d["C"][1:]
    json.dump(_bad, open(os.path.join(_tmp, "bad.json"), "w"))
    _ck = lambda *a: subprocess.run([sys.executable, os.path.join(ROOT, "tools", "check_data.py"), "--jp", *a], capture_output=True, text=True)
    ok, bad = _ck(_jp, _jp), _ck(_jp, os.path.join(_tmp, "bad.json"))
    check(f"0.66.1: the data check looks at JP's page data: a servant gone and an address off Atlas Academy stop it ({ok.returncode}, {bad.returncode})", ok.returncode == 0 and bad.returncode != 0
          and "servants gone" in bad.stderr + bad.stdout and "evil.example" in bad.stderr + bad.stdout)
    wf = read(".github", "workflows", "na-data.yml")
    check("0.66.1: the data job runs it, and keeps the JP data it had when it fails", "check_data.py --jp /tmp/atlas_jp_before.json" in wf and "cp /tmp/atlas_jp_before.json src/data/atlas_jp.json" in wf)

# ---------- the database's new column ----------
sch = read("server", "schema.js")
block = lambda name: re.findall(r"`([^`]*)`", re.search(r"const %s = \[(.*?)\n\];" % name, sch, re.S).group(1))
db = sqlite3.connect(":memory:")
for q in block("V1"): db.execute(q)
docs = [("u1", "servants", "s1", '{"name":"Mash","notes":"先輩 ✦ 🛡"}'), ("u1", "extras", "log", '{"v":"' + "x" * 900 + '"}'),
        ("u1", "servants", "gone", None), ("u2", "parties", "p1", '{"name":"Farm"}')]
for u in ("u1", "u2", "u3"):
    db.execute("INSERT INTO users (id, name, name_key, code, created) VALUES (?, ?, ?, ?, 0)", (u, u, u, u + "000"))
for i, d in enumerate(docs): db.execute("INSERT INTO docs (user_id, col, id, rev, data) VALUES (?, ?, ?, ?, ?)", d[:3] + (i + 1, d[3]))
for q in block("V2"): db.execute(q)
got = dict(db.execute("SELECT id, docs_bytes FROM users"))
want = {u: sum(64 + len(d[2]) + (len(d[3]) if d[3] else 0) for d in docs if d[0] == u) for u in ("u1", "u2", "u3")}
check(f"step 2 counts the rosters already there like sync.js does: 64 + id + text, a deleted one 64 + id ({got} vs {want})", got == want)
_sv = re.search(r"SCHEMA_VERSION = (\d+)", sch); _sv = int(_sv.group(1)) if _sv else 0
check(f"SCHEMA_VERSION is 2 or later (0.69.0 has 6, for Packs), with one step each ({_sv})", _sv >= 2 and "const STEPS = [%s]" % ", ".join("V%d" % i for i in range(1, _sv + 1)) in sch)
sync = read("server", "sync.js")
check("sync.js counts characters the way SQLite's LENGTH does (an emoji is one)", "SURROGATES" in sync and "LENGTH(id) + COALESCE(LENGTH(data), 0)" in sync)

# ---------- every route that changes something has a limit ----------
app = read("server", "app.js")
mods = dict(re.findall(r'import \* as (\w+) from "\./(\w+)\.js"', app))
routes = re.findall(r'\["(POST|PUT|DELETE)", /\^(.*?)\$/, (.*?)\],?\n', app)
# these change only the account's own row or a link, and can't fill or guess anything: no limit needed
NONE_NEEDED = {"auth.logout", "auth.signOutOthers", "auth.unlink", "fr.accept", "fr.remove", "sync.delPic"}
LIMIT = re.compile(r"\bthrottle\(|\bconfirmed\(|\bquota\(|\bdocQuota\(")
def body_of(mod, fn):
    src = read("server", mods[mod] + ".js")
    m = re.search(r"export async function %s\(.*?\n}\n" % fn, src, re.S)
    return m.group(0) if m else ""
seen, bare = [], []
for method, path, h in routes:
    m = re.search(r"\b(\w+)\.(\w+)\b", h); name = m.group(0) if m else h
    seen.append(name)
    if name in NONE_NEEDED: continue
    if not LIMIT.search(body_of(m.group(1), m.group(2))): bare.append(method + " /api/" + path.replace("\\", "") + " (" + name + ")")
check(f"every route that changes something has a limit, or is on the short list ({len(routes)} routes; without one: {bare})", len(routes) >= 15 and not bare)
check("POST /api/friends and POST /api/sync are throttled", "fr.request" in seen and "sync.push" in seen and "throttle(" in body_of("fr", "request") and "throttle(" in body_of("sync", "push"))
check("the short list names only routes that exist", NONE_NEEDED <= set(seen))

# ---------- 0.66.1 (the daily security log): reading has a pace; what friends are told has limits ----------
fr_src, sync_src, auth_src = read("server", "friends.js"), read("server", "sync.js"), read("server", "auth.js")
check("0.66.1: account changes are throttled (a new name counts as three)", "throttle(" in body_of("fr", "saveAccount") and "b.name != null ? 3 : 1" in body_of("fr", "saveAccount"))
rd = {f: "reading(" in body_of(m, f) and "readRows(" in body_of(m, f) for m, f in (("sync", "pull"), ("fr", "roster"), ("fr", "feed"), ("fr", "friendSupports"))}
check(f"0.66.1: pulls, a roster, the feed and friends' supports count what they read ({rd})", all(rd.values()) and "READS_PER_HOUR" in auth_src)
check("0.66.1: a roster is read in at most ROSTER_MAX rows", "ROSTER_MAX = 5000" in fr_src and "LIMIT ?\").bind(owner, ROSTER_MAX)" in fr_src)
check("0.66.1: the same news once a day, the newest ACT_KEEP kept, and activity counted in the site's ceiling", "ACT_KEEP = 200" in sync_src and "NOT IN (SELECT id FROM activity WHERE user_id = ?1 ORDER BY at DESC, id DESC LIMIT ?2)" in sync_src
      and "now() - 86400000" in sync_src and "FROM activity) AS a" in read("server", "space.js"))

print("ALL PASS" if not fails else f"{len(fails)} FAILED")
sys.exit(1 if fails else 0)
