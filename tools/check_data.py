"""A sanity check for the data jobs (14 Nov 2026): did a download lose anything?

    python3 tools/check_data.py OLD_ATLAS_DATA_JS     # compares with src/data/atlas_data.js; fails if something went

A partial or broken export from Atlas Academy would otherwise turn into a pull request (or a commit on a branch) that
quietly removes servants, Craft Essences or Command Codes from the page. NA doesn't take any of them away, so any that
disappear stop the job instead. (Servants leaving Coming to NA is normal: that's ATLAS_UP, which isn't checked.)
It also stops the job when the bond tables or Command Codes are missing, or when the data points anywhere but
https://static.atlasacademy.io/ (22 Nov 2026).
"""
import json, os, re, sys
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ATLAS = "https://static.atlasacademy.io/"
URL = re.compile(r"(?:https?:)?//[^\s\"'\\)<>]+")


# 0.66.1 (the daily security log, 30 Nov): JP's page data (src/data/atlas_jp.json, which the JP Chaldea loads) gets the
# same two checks: nothing lost against the JP data it replaces, and no address but Atlas Academy's.
#     python3 tools/check_data.py --jp OLD_ATLAS_JP_JSON [NEW]  # (an OLD file that doesn't exist skips the first;
#                                                               NEW is src/data/atlas_jp.json unless given)
# It fails on its own, so the job can keep the JP data it had and still hand in NA's (na-data.yml).
def check_jp(old_path, path=None):
    path = path or os.path.join(ROOT, "src", "data", "atlas_jp.json")
    if not os.path.exists(path): print("JP data check: no JP data"); return
    text = open(path, encoding="utf-8").read(); new = json.loads(text); problems = []
    for k, what in (("S", "servants"), ("C", "Craft Essences"), ("CC", "Command Codes")):
        if not isinstance(new.get(k), list) or not new[k]: problems.append("no %s (%s is missing or empty)" % (what, k))
    if old_path and os.path.exists(old_path):
        old = json.load(open(old_path, encoding="utf-8"))
        for k, what in (("S", "servants"), ("C", "Craft Essences"), ("CC", "Command Codes")):
            have = {x.get("no") for x in new.get(k) or []}
            gone = [x for x in old.get(k) or [] if x.get("no") not in have]
            if gone: problems.append("%d %s gone: %s" % (len(gone), what, ", ".join("%s (No. %s)" % (x.get("n"), x.get("no")) for x in gone[:20])))
    foreign = sorted({u for u in URL.findall(text) if not u.startswith(ATLAS)})
    if foreign: problems.append("%d address%s off %s: %s" % (len(foreign), "" if len(foreign) == 1 else "es", ATLAS, ", ".join(foreign[:10])))
    if problems: raise SystemExit("JP's new page data has problems:\n- " + "\n- ".join(problems))
    print("JP data check: %d servants, %d Craft Essences, %d Command Codes, none lost, only Atlas Academy's addresses" % (len(new["S"]), len(new["C"]), len(new["CC"])))


if len(sys.argv) > 1 and sys.argv[1] == "--jp":
    check_jp(sys.argv[2] if len(sys.argv) > 2 else None, sys.argv[3] if len(sys.argv) > 3 else None); sys.exit(0)


def load(path):
    t = open(path, encoding="utf-8").read(); out = {}
    for k in ("ATLAS_S", "ATLAS_C", "ATLAS_CC"):
        m = re.search(r"^const %s = (.*?);?$" % k, t, re.M)
        if not m and k == "ATLAS_CC": continue  # (0.54.0 on)
        if not m: raise SystemExit("%s has no %s" % (path, k))
        out[k] = json.loads(m.group(1).rstrip(";"))
    return out


old, new = load(sys.argv[1]), load(os.path.join(ROOT, "src", "data", "atlas_data.js"))
text = open(os.path.join(ROOT, "src", "data", "atlas_data.js"), encoding="utf-8").read()
problems = []
for k, one, many in (("ATLAS_S", "servant", "servants"), ("ATLAS_C", "Craft Essence", "Craft Essences"), ("ATLAS_CC", "Command Code", "Command Codes")):
    if k not in old: continue
    have = {x["no"] for x in new.get(k, [])}
    gone = [x for x in old[k] if x["no"] not in have]
    if gone:
        problems.append("%d %s gone: %s" % (len(gone), one + " is" if len(gone) == 1 else many + " are", ", ".join("%s (No. %d)" % (x.get("n"), x["no"]) for x in gone[:20])))
# 0.54.0's data is there: the bond calculator and the Command Codes page are empty without it (22 Nov 2026)
# (0.55.0: and the Class Score boards)
for k, what in (("ATLAS_BOND", "bond tables"), ("ATLAS_CC", "Command Codes"), ("ATLAS_CB", "Class Score boards")):
    m = re.search(r"^const %s = (.*?);?$" % k, text, re.M)
    if not m or not (json.loads(m.group(1).rstrip(";")) if k != "ATLAS_CB" else json.loads(m.group(1).rstrip(";")).get("boards")):
        problems.append("no %s (%s is %s)" % (what, k, "missing" if not m else "empty"))
if problems:
    raise SystemExit("The new data lost things NA still has, so nothing is committed. Is Atlas Academy's export partial? "
                     "Run the job again later.\n- " + "\n- ".join(problems))
# every address in the data must be Atlas Academy's: the data pull requests merge themselves, so a tampered export
# could otherwise make every visitor's browser load pictures from somewhere else (from the daily security log, 22 Nov 2026)
# (0.54.1: the upcoming servants' kits, which only the server has, count too: the owner's page shows them)
UPJS = os.path.join(ROOT, "server", "upcoming_data.js")
scan = text + (open(UPJS, encoding="utf-8").read() if os.path.exists(UPJS) else "")
foreign = sorted({u for u in URL.findall(scan) if not u.startswith(ATLAS)})
if foreign:
    raise SystemExit("The new data points the page at %d address%s off https://static.atlasacademy.io/, so nothing is committed. "
                     "Check Atlas Academy's export before running the job again.\n- %s" % (len(foreign), "" if len(foreign) == 1 else "es", "\n- ".join(foreign[:10])))
print("data check: %d servants (was %d), %d Craft Essences (was %d), %d Command Codes (was %d), none lost"
      % (len(new["ATLAS_S"]), len(old["ATLAS_S"]), len(new["ATLAS_C"]), len(old["ATLAS_C"]), len(new.get("ATLAS_CC", [])), len(old.get("ATLAS_CC", []))))
