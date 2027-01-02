"""Skills inside skills, and which class is strong against which, for the turn finder (item 26 of the road to 1.0), NA's and JP's.

    python3 tools/fetch_later_skills.py          # both regions: asks Atlas Academy only about the ones we don't have

Some effects do something later: at the end of the turn (Oberon's Morning Lark takes 20% NP back, Barghest's Foul Weather
gives everyone 15%), after a few turns, or when the battle begins. The servant export only names the skill that then goes
off by its number; what it does is asked here. Writes data/atlas/later_skills.json.gz and data/atlas/jp/later_skills.json.gz:
{skill number: its functions, as in the export but only the parts tools/team_data.py reads}. A failure keeps the file as it
was: an effect we don't know is left out of the turn finder's sums. data/atlas/class_relation.json.gz is the game's own chart of classes ({attacker: {defender: per mille}}, every kind of
Beast by itself), the same for both regions. Python's standard library only.
"""
import concurrent.futures as cf, gzip, io, json, os, sys, time, urllib.error, urllib.request
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
API = "https://api.atlasacademy.io/"
LATER = {"selfturnendFunction", "delayFunction", "entryFunction"}
folder = lambda r: os.path.join(ROOT, "data", "atlas", *(["jp"] if r == "JP" else []))


def read(path):
    try:
        with gzip.open(path) as f: return json.load(f)
    except (OSError, ValueError): return None


def get(path):
    for i in range(4):
        try:
            with urllib.request.urlopen(urllib.request.Request(API + path, headers={"User-Agent": "fate-grand-index-tools"}), timeout=60) as r: return json.load(r)
        except urllib.error.HTTPError as e:
            if e.code == 404: return None
            if i == 3: raise
        except Exception:
            if i == 3: raise
        time.sleep(3 * (i + 1))


def slim(k):
    """a skill's functions without the texts and pictures, at its first and its last level"""
    names = lambda l: [{x: t[x] for x in ("id", "name", "negative") if x in t} for t in l or []]
    out = []
    for f in k["functions"]:
        b = (f.get("buffs") or [None])[0]
        o = {"funcType": f["funcType"], "funcTargetType": f["funcTargetType"], "funcTargetTeam": f["funcTargetTeam"], "functvals": names(f.get("functvals")), "funcquestTvals": names(f.get("funcquestTvals")),
             "traitVals": names(f.get("traitVals")), "buffs": [], "svals": f["svals"]}
        if b: o["buffs"] = [{"type": b["type"], "buffGroup": b.get("buffGroup") or 0, "vals": names(b.get("vals")), "ckSelfIndv": names(b.get("ckSelfIndv")), "ckOpIndv": names(b.get("ckOpIndv")), "script": {x: v for x, v in (b.get("script") or {}).items() if x != "ProgressSelfTurn"}}]
        out.append(o)
    return out


def wanted(r):
    ids = set()
    for n in ("servants", "ces"):
        for s in read(os.path.join(folder(r), n + ".json.gz")) or []:
            for k in s.get("skills", []) + s.get("noblePhantasms", []) + s.get("classPassive", []):
                for f in k["functions"]:
                    if f["funcTargetTeam"] == "enemy": continue
                    for b in f["buffs"]:
                        if b["type"] in LATER: ids |= {v["Value"] for v in f["svals"] if v.get("Value")}
    return ids


def save(path, d):
    buf = io.BytesIO()
    with gzip.GzipFile(fileobj=buf, mode="wb", mtime=0) as f: f.write(json.dumps(d, separators=(",", ":"), sort_keys=True).encode())
    if d != read(path):
        with open(path, "wb") as f: f.write(buf.getvalue())
    return len(buf.getvalue())


def main():
    bad = 0
    try:
        rel = get("export/JP/NiceClassRelation.json")
        if not rel or rel.get("saber", {}).get("lancer") != 2000: raise ValueError("that isn't the chart")
        print("class chart: %d classes, %s bytes" % (len(rel), format(save(os.path.join(folder("NA"), "class_relation.json.gz"), rel), ",")))
    except Exception as e: print("The class chart: %s" % e); bad = 1
    for r in ("NA", "JP"):
        path = os.path.join(folder(r), "later_skills.json.gz"); had = read(path) or {}; ids = wanted(r)
        try:
            with cf.ThreadPoolExecutor(8) as pool: got = dict(pool.map(lambda i: (str(i), had[str(i)] if str(i) in had else (lambda k: slim(k) if k else None)(get("nice/%s/skill/%d" % (r, i)))), sorted(ids)))
        except Exception as e: print("%s's later skills: %s" % (r, e)); bad = 1; continue
        got = {k: v for k, v in got.items() if v is not None}
        n = save(path, got)
        print("%s: %d later skills (%d new), %s bytes" % (r, len(got), len(set(got) - set(had)), format(n, ",")))
    sys.exit(bad)


if __name__ == "__main__": main()
