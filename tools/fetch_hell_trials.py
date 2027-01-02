"""Azrael's Mausoleum in the JP Chaldea (0.98.2): the monthly Hell Trials, their missions and the Blue Flame shop.

    python3 tools/fetch_hell_trials.py            # asks Atlas Academy, keeps the trials that are over
    python3 tools/fetch_hell_trials.py --all      # asks again about every trial

JP has the Mausoleum since 2 Aug 2026: one hard quest a month, 15 missions for it, and a shop that takes what the
missions pay. From Atlas Academy's JP data:
- the quests are the ones with a battle in war 1007 (nice/JP/war/1007, then nice/JP/quest/<id>/1 for the enemies, the
  drops and the game's own hints);
- each month's missions are a master mission of their own (nice/JP/mm/<id>, from 400000 up, type "hellishOrdeal");
  they belong to the quest that opens at the same moment;
- the shop is shopType "angelicBazaar" in export/JP/nice_shop.json, a new set every three months. (Angel's Bazaar's
  daily material trades are there as well, as "angelicBazaarDaily"; this doesn't read them.)
Writes data/atlas/jp/hell_trials.json.gz; tools/gen_atlas.py --region jp joins it with our English
(data/hell_trials_en.json, by hand) and puts it in src/data/atlas_jp.json as HT.

A trial it knows is never dropped, and one that's over isn't asked about again. On any failure it keeps the file it had
(na-data.yml runs it with continue-on-error). Prints "trials_changed=true" or "trials_changed=false" last (and writes it
to $GITHUB_OUTPUT when there is one).
"""
import gzip, json, os, sys, time, urllib.error, urllib.request
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, "data", "atlas", "jp", "hell_trials.json.gz")
API = "https://api.atlasacademy.io/"
STATIC = "https://static.atlasacademy.io/"
WAR, MM_FIRST = 1007, 400000


def get(path, missing_ok=False):
    for i in range(4):
        try:
            with urllib.request.urlopen(urllib.request.Request(API + path, headers={"User-Agent": "fate-grand-index-tools"}), timeout=180) as r:
                return json.load(r)
        except urllib.error.HTTPError as e:
            if e.code == 404 and missing_ok: return None
            if e.code == 404 or i == 3: raise
            print("retrying", path, e); time.sleep(5 * (i + 1))
        except Exception as e:
            if i == 3: raise
            print("retrying", path, e); time.sleep(5 * (i + 1))


def done(changed):
    print("trials_changed=" + ("true" if changed else "false"))
    if os.environ.get("GITHUB_OUTPUT"):
        with open(os.environ["GITHUB_OUTPUT"], "a") as f: f.write("trials_changed=%s\n" % ("true" if changed else "false"))


# (only Atlas Academy's pictures, kept without the address in front)
pic = lambda u: u[len(STATIC):] if isinstance(u, str) and u.startswith(STATIC) else ""


def foe(e, later):
    """One enemy: every HP bar it has, top bar first (the ones after a break are entries of their own, in `later`)."""
    after = [later[i] for i in (e.get("enemyScript") or {}).get("shift") or [] if i in later]
    s = e["svt"]
    o = {"n": e["name"], "id": s["id"], "no": s.get("collectionNo") or 0, "sn": s["name"], "c": s["className"], "a": s.get("attribute") or "",
         "lv": e["lv"], "hp": [e["hp"]] + [x["hp"] for x in after], "ct": e.get("chargeTurn") or 0, "f": pic(s.get("face")), "r": e.get("roleType") or ""}
    # (Nobunaga changes class and name with every bar)
    if any(x["svt"]["className"] != s["className"] or x["name"] != e["name"] for x in after):
        o["forms"] = [[x["name"], x["svt"]["className"]] for x in after]
    return o


def trial(q):
    d = get("nice/JP/quest/%d/1?lang=en" % q["id"])
    waves = []
    for st in d.get("stages") or []:
        later = {e["npcId"]: e for e in st["enemies"] if e["deck"] == "shift"}
        waves.append([foe(e, later) for e in sorted((e for e in st["enemies"] if e["deck"] == "enemy"), key=lambda e: e["deckId"])])
    # Drops come once, with the first clear (the quest's flag says so), while Atlas Academy's runs count every clear: what
    # one clear gives is each item against the one seen least.
    drops = [x for x in d.get("drops") or [] if x.get("dropCount")]
    low = min([x["dropCount"] for x in drops] or [1])
    return {"id": q["id"], "n": d["name"], "from": d["openedAt"], "to": d["closedAt"] + 1, "lv": d.get("recommendLv") or "", "ap": d.get("consume") or 0,
            "bond": d.get("bond") or 0, "once": "dropFirstTimeOnly" in (d.get("flags") or []),
            "gift": [[g["objectId"], g["num"]] for g in d.get("gifts") or [] if g.get("type") == "item"],
            "drops": [[x["objectId"], round(x["dropCount"] / low)] for x in sorted(drops, key=lambda x: x["objectId"]) if x.get("type") == "item"],
            "hint": "\n".join(h.get("message") or "" for h in d.get("hints") or []).strip(), "waves": waves}


def missions(mm):
    return [{"id": m["id"], "k": m["dispNo"], "n": m["name"], "g": [[g["objectId"], g["num"]] for g in m.get("gifts") or []]}
            for m in sorted(mm["missions"], key=lambda m: m["dispNo"])]


def main():
    old = {}
    if os.path.exists(OUT):
        try: old = json.load(gzip.open(OUT, "rt", encoding="utf-8"))
        except Exception as e: print("couldn't read", OUT, e)
    again, now = "--all" in sys.argv, time.time()
    have = {t["id"]: t for t in old.get("trials", [])}
    over = lambda t: t["to"] < now and len(t.get("ms") or []) > 0
    war = get("nice/JP/war/%d?lang=en" % WAR)
    quests = [q for sp in war.get("spots") or [] for q in sp.get("quests") or [] if "noBattle" not in (q.get("flags") or [])]
    for q in quests:
        if again or q["id"] not in have or not over(have[q["id"]]):
            t = trial(q); t["ms"] = (have.get(q["id"]) or {}).get("ms") or []
            have[q["id"]] = t
    # the missions: from the first month's on, or from the last one it has
    at = {t["from"]: t for t in have.values()}
    seen = [t["mm"] for t in have.values() if t.get("mm")]
    i = MM_FIRST if again or not seen else max(seen)
    while True:
        mm = get("nice/JP/mm/%d?lang=en" % i, missing_ok=True)
        if not mm: break
        t = at.get(mm["startedAt"])
        if t: t["mm"] = i; t["ms"] = missions(mm)
        else: print("master mission", i, "belongs to no trial this knows")
        i += 1
    trials = sorted(have.values(), key=lambda t: t["from"])
    # the Blue Flame shop: a set for every three months (a set it knows stays)
    sets = {s["from"]: s for s in old.get("shop", [])}
    fresh = {}
    for s in get("export/JP/nice_shop.json"):
        if s.get("shopType") != "angelicBazaar": continue
        b = fresh.setdefault(s["openedAt"], {"from": s["openedAt"], "to": s["closedAt"] + 1, "pay": s["cost"]["item"]["id"], "list": []})
        b["list"].append({"id": s["id"], "p": s.get("priority") or 0, "n": s["name"], "t": s["purchaseType"], "to": s["targetIds"][0], "q": s["setNum"], "c": s["cost"]["amount"], "max": s["limitNum"]})
    for b in fresh.values(): b["list"].sort(key=lambda x: x["id"])
    sets.update(fresh)
    shop = sorted(sets.values(), key=lambda s: s["from"])
    # what each item is called and its picture (the Fou are "servants" in the game's data)
    want = {("item", g[0]) for t in trials for g in t["gift"] + t["drops"] + [x for m in t["ms"] for x in m["g"]]}
    want |= {("item", s["pay"]) for s in shop} | {(x["t"], x["to"]) for s in shop for x in s["list"]}
    items = {} if again else dict(old.get("items", {}))
    for kind, n in sorted(want):
        # (a name still in Japanese is asked about again: it may have been translated since)
        if str(n) in items and items[str(n)][0].isascii(): continue
        d = get("nice/JP/%s/%d?lang=en" % ("svt" if kind == "servant" else "item", n))
        face = ((d.get("extraAssets") or {}).get("faces") or {}).get("ascension") or {} if kind == "servant" else {}
        items[str(n)] = [d["name"], pic(next(iter(face.values()), "") if kind == "servant" else d.get("icon"))]
    new = {"trials": trials, "shop": shop, "items": dict(sorted(items.items(), key=lambda x: int(x[0])))}
    for t in trials: print(t["id"], time.strftime("%Y-%m-%d", time.gmtime(t["from"])), t["n"], "|", sum(map(len, t["waves"])), "enemies,", len(t["ms"]), "missions")
    for s in shop: print("shop", time.strftime("%Y-%m-%d", time.gmtime(s["from"])), len(s["list"]), "things,", sum(x["c"] * x["max"] for x in s["list"]), "flames")
    if not trials: print("no trials came back: keeping the file as it was"); done(False); return
    if new == old: done(False); return
    os.makedirs(os.path.dirname(OUT), exist_ok=True)
    with open(OUT, "wb") as raw, gzip.GzipFile(fileobj=raw, mode="wb", mtime=0) as z:
        z.write(json.dumps(new, ensure_ascii=False, separators=(",", ":")).encode("utf-8"))
    done(True)


if __name__ == "__main__": main()
