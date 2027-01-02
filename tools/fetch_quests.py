"""The quests you can farm, for the quest pages (item 25 of the road to 1.0), NA's and JP's.

    python3 tools/fetch_quests.py                # both regions: asks Atlas Academy about what's new or may have changed
    python3 tools/fetch_quests.py --all          # asks again about every quest (about six minutes)
    python3 tools/fetch_quests.py --region na    # only one region
    python3 tools/fetch_quests.py --changed      # asks nothing: exit code 0 when other quests are open than in the last commit
                                                 # (the data job: only newer drop numbers aren't worth a pull request)

Which quests: the ones open now that can be done again: free quests, daily quests, Advanced Quests, the repeatable quests of
an event that's on, memorial battles. Every other battle in the game (story, Interludes, old events) isn't here: the page
asks Atlas Academy for it when you open it (qstSmall in src/app/95-quests.js makes the same record from the same answer, and
tests/test_97_quests.py holds the two against each other).

Writes data/atlas/quests.json.gz and data/atlas/jp/quests.json.gz; tools/build.py publishes each as a file of its own next to
the page (site/data/quests-<region>-<hash>.json), which the page fetches when something needs a quest. What's in it:
  {"v": 1, "items": {id: [name, picture, kind, number]}, "q": [quest, …]}
  kind: the item's type on Atlas Academy, "ce" (number: its collection number) or "exp" (number: its stars)
  quest: id; w, wn its war and the war's name; ev the event; n its name; sp the place; ap; pod Storm Pods; lv the
    recommended level; bond; exp; ph the phase this is (the last one, which repeats); from, to (seconds; to only when it
    closes soon enough to matter); day the weekdays it's open (0 Sunday); once 1 when only the first clear drops; raid 1 for a raid (over when its HP is gone); cls classes;
    fld field traits, and fi the numbers of those Atlas Academy has no name for (an event's own: its bonuses ask for them); nv how many line-ups of enemies were seen (more than 1: this is one of them); hint the game's own;
    runs how many runs the drops are from, and d the drops: [item id, how many at a time, times a run on average];
    st the waves, each {"e": the enemies on the field and behind them, "call": ones an enemy calls in, "fp": how many can
    stand on the field at once, when it isn't the usual three}
  enemy: n name; c class and a attribute (Atlas Academy's words); hp, and bars with the HP of each bar after a break; atk; lv;
    ct charge turns; td what it does to the NP you gain (1 is normal); role; sid servant id; f picture; tr traits
On any failure a quest keeps the record it had, and a region the file it had. Python's standard library only.
"""
import concurrent.futures as cf, gzip, io, json, os, re, sys, time, urllib.error, urllib.request
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
API, STATIC = "https://api.atlasacademy.io/", "https://static.atlasacademy.io/"
V, NEW, OLD, FAR = 1, 60 * 86400, 30 * 86400, 400 * 86400  # NEW: younger quests are asked about every time; OLD: the others, once their record is this old
TRAITS_OUT = re.compile(r"^(unknown|canBeInBattle|(notB|b)asedOnServant|class[A-Z]\w*|attribute[A-Z]\w*)$")


def out_file(r): return os.path.join(ROOT, "data", "atlas", *(["jp"] if r == "JP" else []), "quests.json.gz")


def get(path, missing_ok=False):
    for i in range(4):
        try:
            with urllib.request.urlopen(urllib.request.Request(API + path, headers={"User-Agent": "fate-grand-index-tools"}), timeout=120) as r:
                return json.load(r)
        except urllib.error.HTTPError as e:
            if e.code == 404 and missing_ok: return None
            if e.code == 404 or i == 3: raise
        except Exception:
            if i == 3: raise
        time.sleep(3 * (i + 1))


pic = lambda u: u[len(STATIC):] if isinstance(u, str) and u.startswith(STATIC) else ""
line = lambda s: re.sub(r"\s+", " ", str(s or "")).strip()
names = lambda l: [t["name"] for t in l or [] if t.get("name") and not TRAITS_OUT.match(t["name"])]


# JP's names Atlas Academy has put into English for some classes and not (yet) for the others
JP_CLS = {"セイバー": "Saber", "アーチャー": "Archer", "ランサー": "Lancer", "ライダー": "Rider", "キャスター": "Caster", "アサシン": "Assassin", "バーサーカー": "Berserker", "エクストラⅠ": "Extra I", "エクストラⅡ": "Extra II"}
JP_EN = [(r"^冠位戴冠戦 (\S+)$", "Grand Duel {0}"), (r"^冠位研鑽戦〔(.+?)〕 ([火地]?)(.+)$", "Grand Duel Training ({0}) {1}{2}"), (r"^星冠の結晶〔(.+?)〕$", "Stellar Crown Crystal ({0})"), (r"^獣の足跡〔(.+?)〕$", "Beast's Footprint ({0})")]


def english(s):
    for pat, to in JP_EN:
        m = re.match(pat, s or "")
        if m and m.group(1) in JP_CLS: return to.format(JP_CLS[m.group(1)], *({"火": "Fire ", "地": "Earth "}.get(x, x) for x in m.groups()[1:]))
    return s


def foe(e, later):
    s = e.get("svt") or {}
    o = {"n": line(e.get("name") or s.get("name")), "c": s.get("className") or "", "a": s.get("attribute") or "", "hp": e.get("hp") or 0, "atk": e.get("atk") or 0,
         "lv": e.get("lv") or 0, "ct": e.get("chargeTurn") or 0, "role": e.get("roleType") or "", "sid": s.get("id") or 0, "f": pic(s.get("face")), "tr": names(e.get("traits"))}
    bars = [later[i]["hp"] for i in (e.get("enemyScript") or {}).get("shift") or [] if i in later]
    if bars: o["bars"] = bars
    td = ((e.get("serverMod") or {}).get("tdRate") or 1000) / 1000
    if td != 1: o["td"] = round(td, 3)
    return o


def small(d):
    """Atlas Academy's answer for one phase of a quest, as our record (the same as qstSmall in src/app/95-quests.js)"""
    waves = []
    for st in d.get("stages") or []:
        es = st.get("enemies") or []
        later = {e["npcId"]: e for e in es if e.get("deck") == "shift"}
        on = lambda deck: [foe(e, later) for e in sorted((e for e in es if e.get("deck") == deck), key=lambda e: e.get("deckId") or 0)]
        w = {"e": on("enemy")}
        if on("call"): w["call"] = on("call")
        if st.get("enemyFieldPosCount"): w["fp"] = st["enemyFieldPosCount"]
        if w["e"] or "call" in w: waves.append(w)
    drops = sorted((x for x in d.get("drops") or [] if x.get("dropCount") and x.get("runs")), key=lambda x: (x["objectId"], x["num"]))
    # (an event marks its battles on the phase, not on the quest)
    field = list({t["id"]: t for t in (d.get("individuality") or []) + (d.get("phaseIndividuality") or [])}.values())
    o = {"id": d["id"], "w": d.get("warId") or 0, "wn": line(d.get("warLongName")), "n": line(d.get("name")), "sp": line(d.get("spotName")), "ap": d.get("consume") or 0,
         "lv": str(d.get("recommendLv") or ""), "bond": d.get("bond") or 0, "exp": d.get("exp") or 0, "ph": d.get("phase") or 1, "from": d.get("openedAt") or 0,
         "cls": d.get("className") or [], "fld": names(field), "nv": max(1, len(d.get("availableEnemyHashes") or [])),
         "runs": max([x["runs"] for x in drops] or [0]), "d": [[x["objectId"], x["num"], round(x["dropCount"] / x["runs"], 4)] for x in drops], "st": waves}
    pod = sum(x.get("amount") or 0 for x in d.get("consumeItem") or [] if (x.get("item") or {}).get("id") == 49)
    if pod: o["pod"] = pod
    if "dropFirstTimeOnly" in (d.get("flags") or []): o["once"] = 1
    if "raid" in (d.get("flags") or []): o["raid"] = 1
    day = [c["targetId"] for c in d.get("releaseConditions") or [] if c.get("type") == "weekdays"]
    if day: o["day"] = [i for i in range(7) if day[0] >> (i + 1) & 1]
    fi = [t["id"] for t in field if t.get("name") == "unknown"]
    if fi: o["fi"] = fi
    hint = "\n".join((h.get("message") or "").strip() for h in d.get("hints") or []).strip()
    if hint: o["hint"] = hint
    return o


def wanted(war, now):
    """(quest, phase) for every quest of a war that's open and can be done again"""
    for sp in war.get("spots") or []:
        for q in sp.get("quests") or []:
            if q.get("type") in ("free", "event") and q.get("afterClear") in ("repeatLast", "resetInterval") and q["openedAt"] <= now < q["closedAt"] and line(q.get("name")):
                ph = q["phases"][-1] if q.get("phases") else 0
                if ph and ph in (q.get("phasesWithEnemies") or []): yield q, ph


def load(path):
    try:
        with gzip.open(path) as f: d = json.load(f)
        return d if d.get("v") == V else None
    except (OSError, ValueError): return None


def item_names(r, lang, ids, had):
    """{id: [name, picture, kind, number]} for everything that drops"""
    suf = "_lang_en" if r == "JP" else ""
    items = {x["id"]: x for x in get("export/%s/nice_item%s.json" % (r, suf))}
    ces = {x["id"]: x for x in get("export/%s/basic_equip%s.json" % (r, suf))}
    out = {}
    for i in sorted(ids):
        if i in items: out[i] = [english(line(items[i]["name"])), pic(items[i]["icon"]), items[i]["type"], 0]
        elif i in ces: out[i] = [line(ces[i]["name"]), pic(ces[i]["face"]), "ce", ces[i]["collectionNo"]]
        elif had.get(str(i)): out[i] = had[str(i)]
        else:
            s = get("basic/%s/svt/%d%s" % (r, i, lang), missing_ok=True)
            out[i] = [line(s["name"]), pic(s.get("face")), "exp", s.get("rarity") or 0] if s else ["Item %d" % i, "", "", 0]
    return {str(k): v for k, v in out.items()}


def region(r, everything):
    now, path, lang = int(time.time()), out_file(r), "?lang=en" if r == "JP" else ""
    was = load(path) or {"items": {}, "q": []}
    had = {q["id"]: q for q in was["q"]}
    want = [(w, q, ph) for w in get("export/%s/nice_war.json" % r) for q, ph in wanted(w, now)]
    ask = [x for x in want if everything or x[1]["id"] not in had or had[x[1]["id"]]["ph"] != x[2] or now - x[1]["openedAt"] < NEW or now - had[x[1]["id"]]["at"] > OLD]

    def one(x):
        w, q, ph = x
        try:
            o = small(get("nice/%s/quest/%d/%d%s" % (r, q["id"], ph, lang)))
            if not o["st"]: return None
            o["at"] = now; o["n"], o["wn"] = english(o["n"]), english(o["wn"])
            if w.get("eventId"): o["ev"] = w["eventId"]
            if q["closedAt"] - now < FAR: o["to"] = q["closedAt"]
            return o
        except Exception as e:
            print("couldn't get", r, q["id"], e); return had.get(q["id"])
    with cf.ThreadPoolExecutor(8) as pool: got = {o["id"]: o for o in pool.map(one, ask) if o}
    quests = [got.get(q["id"]) or had.get(q["id"]) for w, q, ph in want]
    quests = [q for q in quests if q]
    if len(quests) < .9 * len(want): raise SystemExit("only %d of %d quests came: keeping the file as it is" % (len(quests), len(want)))
    data = {"v": V, "items": item_names(r, lang, {x[0] for q in quests for x in q["d"]}, was["items"]), "q": quests}
    buf = io.BytesIO()
    with gzip.GzipFile(fileobj=buf, mode="wb", mtime=0) as f: f.write(json.dumps(data, ensure_ascii=False, separators=(",", ":")).encode())
    with open(path, "wb") as f: f.write(buf.getvalue())
    print("%s: %d quests (asked about %d), %d things that drop, %s bytes" % (r, len(quests), len(ask), len(data["items"]), format(len(buf.getvalue()), ",")))


def changed():
    import subprocess
    key = lambda d: sorted((q["id"], q["ph"], q.get("to") or 0) for q in d["q"])
    for r in ("NA", "JP"):
        now = load(out_file(r)); old = subprocess.run(["git", "show", "HEAD:" + os.path.relpath(out_file(r), ROOT)], cwd=ROOT, capture_output=True).stdout
        if now and (not old or key(now) != key(json.loads(gzip.decompress(old)))): return True
    return False


def main():
    a = sys.argv[1:]
    if "--changed" in a: sys.exit(0 if changed() else 1)
    only = a[a.index("--region") + 1].upper() if "--region" in a else ""
    bad = 0
    for r in ("NA", "JP"):
        if only and r != only: continue
        try: region(r, "--all" in a)
        except (Exception, SystemExit) as e: print("%s's quests: %s" % (r, e)); bad = 1
    sys.exit(bad)


if __name__ == "__main__": main()
