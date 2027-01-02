#!/usr/bin/env python3
"""Every servant's Interludes and Rank Up Quests, for the Interludes page (item 15 of the road to 1.0), NA's and JP's.

    python3 tools/fetch_svt_quests.py                # both regions, from Atlas Academy's exports (about a minute)
    python3 tools/fetch_svt_quests.py --region na    # only one region

Writes data/atlas/svt_quests.json.gz and data/atlas/jp/svt_quests.json.gz; tools/build.py publishes each as a file of its own
next to the page (site/data/svtquests/<region>-<hash>.json), which the page fetches when something needs it. What's in it:
  {"v": 1, "q": [quest, ...]}, a servant's own together and in the order you can do them
  quest: id; s the servant's collection number; k "i" an Interlude, "r" a Rank Up Quest, "o" a Spirit
    Origin Release Quest (it shows a servant's hidden Ascension art); i which one of those it is (1, 2...);
    n an Interlude's name; ap; lv the recommended level; sq the Saint Quartz for clearing it; from when it opened (seconds,
    left out for the ones that were there from the start)
  and what it asks for, each only when it does: asc the ascension, bond the Bond Level, pre quests of this list (this
    servant's or somebody else's) to clear first, w the story chapter to clear first (its war number), and sec when that's
    only up to one of its sections (that section's quest number)
What a quest unlocks isn't here: the skill or Noble Phantasm it gives has the quest's number ("q", tools/gen_atlas.py).
On any failure a region keeps the file it had. Python's standard library only.
"""
import gzip, io, json, os, re, sys
from fetch_quests import ROOT, get, line  # (the same downloads and the same tidying)

V = 1
RELEASE, MISSION = re.compile(r"^(Spirit Origin Release Quest|霊基解放クエスト)"), re.compile(r"^ミッションクエスト")  # (a Mission Quest is neither)
JP_TEXT = re.compile(r"[぀-ヿ㐀-鿿]")


def out_file(r): return os.path.join(ROOT, "data", "atlas", *(["jp"] if r == "JP" else []), "svt_quests.json.gz")


def records(servants, wars, name=lambda q: line(q.get("name"))):
    """The list, from Atlas Academy's servants and wars"""
    quests, war = {}, {}
    for w in wars:
        for sp in w.get("spots") or []:
            for q in sp.get("quests") or []: quests[q["id"]] = q; war[q["id"]] = w
    svts = sorted((s for s in servants if s.get("type") in ("normal", "heroine") and s.get("collectionNo")), key=lambda s: s["collectionNo"])
    own = {i for s in svts for i in s.get("relateQuestIds") or []}
    out = []
    for s in svts:
        mine = []
        for i in dict.fromkeys(s.get("relateQuestIds") or []):
            q = quests.get(i)
            if not q or q.get("type") not in ("friendship", "event") or MISSION.match(q.get("name") or ""): continue
            o = {"id": i, "s": s["collectionNo"], "k": "r" if q["type"] == "event" else "o" if RELEASE.match(q.get("name") or "") else "i", "i": 0, "ap": q.get("consume") or 0, "lv": str(q.get("recommendLv") or "")}
            if o["k"] == "i": o["n"] = name(q)
            sq = sum(g.get("num") or 0 for g in q.get("gifts") or [] if g.get("type") == "item" and g.get("objectId") == 2)
            if sq: o["sq"] = sq
            if (q.get("openedAt") or 0) > 1000000000: o["from"] = q["openedAt"]
            for c in q.get("releaseConditions") or []:
                t, at, v = c.get("type"), c.get("targetId"), c.get("value") or 0
                if t == "svtLimit" and at == s["id"] and v: o["asc"] = v
                elif t == "svtFriendship" and at == s["id"] and v: o["bond"] = v
                elif t in ("questClear", "questClearPhase"):
                    if at in own:
                        if at not in o.setdefault("pre", []): o["pre"].append(at)
                    elif at in war:
                        o["w"] = war[at]["id"]
                        if war[at].get("lastQuestId") != at: o["sec"] = at
                        else: o.pop("sec", None)
            mine.append(o)
        # in order: a quest comes after the ones it asks for, else Interludes before Rank Up Quests, then by when they opened
        done, left = [], sorted(mine, key=lambda o: ("oir".index(o["k"]), o.get("from", 0) if o["k"] == "r" else 0, o["id"]))
        ids = {o["id"] for o in mine}
        while left:
            o = next((x for x in left if all(p in {d["id"] for d in done} or p not in ids for p in x.get("pre", []))), left[0])
            left.remove(o); done.append(o)
        for k in "iro":
            for n, o in enumerate([x for x in done if x["k"] == k]):
                # (a Rank Up Quest has its number in its name, and one of JP's starts at 2)
                m = k == "r" and re.search(r"(\d)\s*$", quests[o["id"]].get("name") or "")
                o["i"] = int(m.group(1)) if m else n + 1
        out += done
    return out


def region(r, na_names):
    servants, wars = get("export/%s/nice_servant.json" % r), get("export/%s/nice_war.json" % r)
    def name(q):
        if r == "NA": na_names[q["id"]] = line(q["name"]); return line(q["name"])
        n = na_names.get(q["id"]) or line(q["name"])
        # (one NA doesn't have yet: in English when Atlas Academy has it)
        if JP_TEXT.search(n): n = line((get("nice/JP/quest/%d?lang=en" % q["id"], missing_ok=True) or q)["name"])
        return n
    q = records(servants, wars, name)
    path = out_file(r)
    try:
        with gzip.open(path) as f: had = len(json.load(f)["q"])
    except (OSError, ValueError, KeyError): had = 0
    if len(q) < max(500, had - 20): raise SystemExit("%s: only %d quests, there were %d: Atlas Academy's export looks incomplete" % (r, len(q), had))
    data, b = json.dumps({"v": V, "q": q}, ensure_ascii=False, separators=(",", ":")).encode(), io.BytesIO()
    with gzip.GzipFile(fileobj=b, mode="wb", mtime=0) as f: f.write(data)
    with open(path, "wb") as f: f.write(b.getvalue())
    print("%s: %d Interludes and %d Rank Up Quests, %d KB (%d KB compressed)" % (r, sum(x["k"] == "i" for x in q), sum(x["k"] == "r" for x in q), len(data) // 1024, len(b.getvalue()) // 1024))


def main():
    only = sys.argv[sys.argv.index("--region") + 1].upper() if "--region" in sys.argv else ""
    na_names, bad = {}, []
    if only == "JP":
        for w in get("export/NA/nice_war.json"):
            for sp in w.get("spots") or []:
                for q in sp.get("quests") or []: na_names[q["id"]] = line(q["name"])
    for r in ("NA", "JP"):
        if only and r != only: continue
        try: region(r, na_names)
        except SystemExit as e: bad.append(str(e))
        except Exception as e: bad.append("%s: %r" % (r, e))
    for b in bad: print(b, file=sys.stderr)
    return 1 if bad else 0


if __name__ == "__main__": sys.exit(main())
