"""Downloads Atlas Academy's JP data again when it has changed (0.62.0, the two regions).

    python3 tools/fetch_jp.py            # only when JP's data changed since data/atlas/jp/info.json
    python3 tools/fetch_jp.py --force    # anyway

JP's game data for the JP Chaldea, in English where Atlas Academy has it: the *_lang_en exports translate the names
(servants, skills, Noble Phantasms, Craft Essences, items, buffs); the longer descriptions stay in Japanese, and
tools/gen_atlas.py --region jp takes those from NA's data where NA has the same skill or Craft Essence, and builds
the rest from the effects' English names (the way Coming to NA's pages were made). Writes, in data/atlas/jp/:
- servants.json.gz        the "nice" JP servant export, without the parts tools/gen_atlas.py never reads
- ces.json.gz             the "nice" JP Craft Essence export
- command_codes.json.gz   the "nice" JP Command Code export
- mystic_codes.json.gz    the "nice" JP Mystic Code export
- class_boards.json.gz    the "nice" JP class boards (Class Score and, since 0.63.0, the Grand Score)
- grand_graph.json.gz     the Grand Graph: its slots, which classes each takes, their boards (0.63.0)
- costumes.json.gz        costume names: NA's where NA has the costume, else from the servant's JP lore (lang=en)
- info.json               Atlas Academy's info.json for JP at the time, so the next run knows whether anything changed
and, beside the repo's root, jp_summary.md: what changed, in a few lines, for the commit and the pull request.

Then run tools/gen_atlas.py --region jp and tools/build.py. .github/workflows/na-data.yml runs it with NA's, every
three days. This computer's shell may not reach Atlas Academy; GitHub's can.
Prints "changed=true" or "changed=false" last (and writes jp_changed to $GITHUB_OUTPUT when there is one).
"""
import gzip, json, os, sys, time, urllib.error, urllib.request
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ATLAS = os.path.join(ROOT, "data", "atlas")
JP = os.path.join(ATLAS, "jp")
EXPORT = "https://api.atlasacademy.io/export/JP/"
LORE = "https://api.atlasacademy.io/nice/JP/servant/%d?lore=true&lang=en"
# the same parts tools/fetch_na.py leaves out
DROP = ["limits", "overwrites", "charaScripts", "svtChange", "valentineScript", "relateQuestIds", "trialQuestIds", "cardDetails", "hitsDistribution",
        "battlePoints", "expFeed", "costumeMaterials", "ascensionImage", "traitAdd", "bondGifts", "script", "valentineEquip", "bondEquips"]
_open = lambda p: open(p, encoding="utf-8") if os.path.exists(p) else gzip.open(p + ".gz", "rt", encoding="utf-8")
_has = lambda p: os.path.exists(p) or os.path.exists(p + ".gz")


def get(url):
    for i in range(5):
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers={"User-Agent": "fate-grand-index-tools"}), timeout=300) as r:
                return json.load(r)
        except urllib.error.HTTPError as e:
            if e.code == 404: raise
            if i == 4: raise
            print("retrying", url, e); time.sleep(5 * (i + 1))
        except Exception as e:
            if i == 4: raise
            print("retrying", url, e); time.sleep(5 * (i + 1))


def get_en(name):
    """The export in English where Atlas Academy has one (name_lang_en.json), else as it is."""
    try: return get(EXPORT + name + "_lang_en.json"), True
    except urllib.error.HTTPError as e:
        if e.code != 404: raise
        print(name + "_lang_en.json isn't in the export: taking " + name + ".json")
        return get(EXPORT + name + ".json"), False


def out(changed):
    print("changed=" + ("true" if changed else "false"))
    if os.environ.get("GITHUB_OUTPUT"):
        with open(os.environ["GITHUB_OUTPUT"], "a") as f: f.write("jp_changed=%s\n" % ("true" if changed else "false"))


def save_gz(name, data, **kw):
    # (no time in the gzip header: the same data gives the same bytes, so git sees no change)
    with open(os.path.join(JP, name), "wb") as raw, gzip.GzipFile(fileobj=raw, mode="wb", mtime=0) as z:
        z.write(json.dumps(data, **(kw or {"ensure_ascii": False, "separators": (",", ":")})).encode("utf-8"))


os.makedirs(JP, exist_ok=True)
info_path = os.path.join(JP, "info.json")
info = get(EXPORT + "info.json")
old_info = json.load(open(info_path)) if os.path.exists(info_path) else {}
if "--force" not in sys.argv and old_info.get("hash") == info.get("hash") and old_info.get("timestamp") == info.get("timestamp"):
    print("JP's data hasn't changed since", time.strftime("%d %b %Y %H:%M UTC", time.gmtime(info.get("timestamp") or 0)))
    out(False); sys.exit(0)

old_s = json.load(_open(os.path.join(JP, "servants.json"))) if _has(os.path.join(JP, "servants.json")) else []
old_c = json.load(_open(os.path.join(JP, "ces.json"))) if _has(os.path.join(JP, "ces.json")) else []
old_cos = json.load(_open(os.path.join(JP, "costumes.json"))) if _has(os.path.join(JP, "costumes.json")) else {}

servants, en_s = get_en("nice_servant")
for x in servants:
    for k in DROP: x.pop(k, None)
    if x.get("ascensionAdd"): x["ascensionAdd"] = {"individuality": x["ascensionAdd"].get("individuality") or {}}
ces, en_c = get_en("nice_equip")
ccs, _ = get_en("nice_command_code")
mcs, _ = get_en("nice_mystic_code")
# (a job that can't get them still updates the rest; the page then keeps the boards it had)
try: boards, _ = get_en("nice_class_board")
except Exception as e: boards = None; print("no class boards in the export:", e)
# 0.63.0: the Grand Graph (its slots, their classes and boards; small)
try: grand = get(EXPORT + "nice_grand_graph.json")
except Exception as e: grand = None; print("no Grand Graph in the export:", e)
if not en_s or not en_c: sys.exit("JP's servants or Craft Essences came without English names: stopping, so the page doesn't get Japanese names")
print("servants", len(servants), "Craft Essences", len(ces), "Command Codes", len(ccs), "Mystic Codes", len(mcs), "class boards", len(boards or []))

# costume names: NA's official ones where NA has the costume, JP's (Atlas Academy's English) for the rest; a servant's
# lore is only asked for when it has a costume neither list has yet
na_cos = json.load(_open(os.path.join(ATLAS, "costumes.json"))) if _has(os.path.join(ATLAS, "costumes.json")) else {}
costumes, new_cos = {}, []
for x in servants:
    ids = set(((x.get("extraAssets") or {}).get("charaGraph") or {}).get("costume") or {})
    if not ids: continue
    sid = str(x["id"])
    na = {str(c[0]): c for c in na_cos.get(sid, [])}
    jp = {str(c[0]): c for c in old_cos.get(sid, [])}
    if not ids <= (set(na) | set(jp)):
        lore = (get(LORE % x["id"]).get("profile") or {}).get("costume") or {}
        jp = {k: [int(k), v.get("id"), v.get("costumeCollectionNo"), v.get("name"), v.get("shortName")] for k, v in lore.items()}
        had = {str(r[0]) for r in old_cos.get(sid, [])}
        new_cos += ["%s (%s)" % (v.get("name"), x["name"]) for k, v in lore.items() if k not in na and k not in had]
    costumes[sid] = [na.get(k) or jp.get(k) for k in sorted(ids, key=int) if na.get(k) or jp.get(k)]

# what changed, in a few lines
sig = lambda x: json.dumps([x.get("skills"), x.get("noblePhantasms"), x.get("classPassive"), x.get("appendPassive"), x.get("ascensionMaterials"),
                            x.get("skillMaterials"), x.get("appendSkillMaterials"), x.get("atkMax"), x.get("hpMax"), x.get("traits")], sort_keys=True)
o_no = {x.get("collectionNo"): x for x in old_s if x.get("collectionNo")}
playable = lambda x: x.get("collectionNo") and x.get("type") in ("normal", "heroine")
new_svt = [x for x in servants if playable(x) and x["collectionNo"] not in o_no] if old_s else []
changed_svt = [x for x in servants if x.get("collectionNo") in o_no and sig(x) != sig(o_no[x["collectionNo"]])]
o_ce = {x.get("collectionNo") for x in old_c if x.get("collectionNo")}
new_ce = [x for x in ces if x.get("collectionNo") and x["collectionNo"] not in o_ce] if old_c else []

save_gz("servants.json.gz", servants)
save_gz("ces.json.gz", ces)
save_gz("command_codes.json.gz", ccs)
save_gz("mystic_codes.json.gz", mcs)
if boards: save_gz("class_boards.json.gz", boards)
if grand: save_gz("grand_graph.json.gz", grand)
save_gz("costumes.json.gz", costumes, ensure_ascii=False)
with open(info_path, "w") as f: json.dump(info, f, indent=2); f.write("\n")

when = time.strftime("%d %b %Y %H:%M UTC", time.gmtime(info.get("timestamp") or 0))
lines = ["JP's game data as Atlas Academy had it on %s." % when, ""]
if not old_s: lines.append("- **First download:** %d servants, %d Craft Essences, %d Command Codes, %d Mystic Codes" % (sum(1 for x in servants if playable(x)), sum(1 for x in ces if x.get("collectionNo")), len(ccs), len(mcs)))
if new_svt: lines.append("- **New servants:** " + ", ".join("%s (No. %d)" % (x["name"], x["collectionNo"]) for x in new_svt))
if changed_svt: lines.append("- **Servants whose skills, NP, stats or materials changed:** " + ", ".join(x["name"] for x in changed_svt[:30]) + (" and %d more" % (len(changed_svt) - 30) if len(changed_svt) > 30 else ""))
if new_ce: lines.append("- **New Craft Essences:** %d (%s)" % (len(new_ce), ", ".join(x["name"] for x in new_ce[:12]) + (", …" if len(new_ce) > 12 else "")))
if new_cos and old_cos: lines.append("- **New costumes:** " + ", ".join(new_cos[:20]))
if len(lines) == 2: lines.append("- Nothing the page shows changed.")
open(os.path.join(ROOT, "jp_summary.md"), "w", encoding="utf-8").write("\n".join(lines) + "\n")
print("\n".join(lines))
out(True)
