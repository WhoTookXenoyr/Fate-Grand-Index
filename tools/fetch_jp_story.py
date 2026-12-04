"""JP's main story chapters, for the Story page in the JP Chaldea (0.68.0).

    python3 tools/fetch_jp_story.py            # asks Atlas Academy, keeps what it already knows
    python3 tools/fetch_jp_story.py --all      # asks again about every chapter

Noyr (4 Dec 2026): "You can also add JP's story now alongside everything we need." NA's chapters are listed in the page
(src/app/32-story.js, STORY_CH); the ones only JP has come from here. Every war that's JP's main story (an id from 100
to 999 with main quests): its English name where Atlas Academy has one, its Japanese name, its title plate,
when it opened (the middle of its main quests' dates; the page puts chapters in that order) and how many main quests it has. Writes
data/atlas/jp/story_wars.json.gz; tools/gen_atlas.py --region jp turns it into W in src/data/atlas_jp.json.

- Atlas Academy's export lists the wars (basic_war_lang_en.json and basic_war.json); each chapter's quests come from
  its nice war (nice/JP/war/<id>?lang=en). A chapter it already knows is only asked about again while it's new (its
  quests opened in the last 200 days, when parts are still being added) or with --all.
- If the export has no war list, the usual ranges (100s to 500s) are tried one id at a time instead.
- It never stops the data job: on any failure it keeps the file it had (na-data.yml runs it with continue-on-error).
Prints "story_changed=true" or "story_changed=false" last (and writes it to $GITHUB_OUTPUT when there is one).
This computer's shell may not reach Atlas Academy; GitHub's can.
"""
import gzip, json, os, sys, time, urllib.error, urllib.request
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
JP = os.path.join(ROOT, "data", "atlas", "jp")
OUT = os.path.join(JP, "story_wars.json.gz")
EXPORT = "https://api.atlasacademy.io/export/JP/"
NICE = "https://api.atlasacademy.io/nice/JP/war/%d?lang=en"
STATIC = "https://static.atlasacademy.io/"
NEW_FOR = 200 * 86400


def get(url):
    for i in range(4):
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers={"User-Agent": "fate-grand-index-tools"}), timeout=180) as r:
                return json.load(r)
        except urllib.error.HTTPError as e:
            if e.code == 404 or i == 3: raise
            print("retrying", url, e); time.sleep(5 * (i + 1))
        except Exception as e:
            if i == 3: raise
            print("retrying", url, e); time.sleep(5 * (i + 1))


def out(changed):
    print("story_changed=" + ("true" if changed else "false"))
    if os.environ.get("GITHUB_OUTPUT"):
        with open(os.environ["GITHUB_OUTPUT"], "a") as f: f.write("story_changed=%s\n" % ("true" if changed else "false"))


def text(v, n=160):
    # (Atlas Academy's English list has "-" for a name it hasn't translated yet)
    v = v.strip()[:n] if isinstance(v, str) else ""
    return "" if v in ("-", "—") else v


def chapter(i, en, ja):
    """One war as the page keeps it, or None when it has no main quests (a menu, a folder, an event's)."""
    try: w = get(NICE % i)
    except urllib.error.HTTPError as e:
        if e.code == 404: return None
        raise
    main = [q for sp in w.get("spots") or [] for q in sp.get("quests") or [] if q.get("type") == "main"]
    if not main: return None
    # when it opened: the middle of its main quests' opening dates (a few quests carry a placeholder date, like the
    # Final Chapter's 1 Jan 2020, so the earliest would put it years too soon)
    opened = sorted(q.get("openedAt") or 0 for q in main if (q.get("openedAt") or 0) > 1e9)
    b = w.get("banner") or ""
    return {"id": i, "name": text(en.get("name") or w.get("name")), "longName": text(en.get("longName") or w.get("longName")),
            "jpName": text(ja.get("longName") or ja.get("name")), "banner": b if isinstance(b, str) and b.startswith(STATIC) else "",
            "opened": opened[len(opened) // 2] if opened else 0, "quests": len(main)}


def main():
    old = []
    if os.path.exists(OUT):
        try: old = json.load(gzip.open(OUT, "rt", encoding="utf-8"))
        except Exception as e: print("couldn't read", OUT, e)
    known = {w["id"]: w for w in old if isinstance(w, dict) and isinstance(w.get("id"), int)}
    again = "--all" in sys.argv
    try:
        en_list = get(EXPORT + "basic_war_lang_en.json")
        try: ja_list = get(EXPORT + "basic_war.json")
        except urllib.error.HTTPError: ja_list = []
        ja = {w.get("id"): w for w in ja_list}
        # (a chapter with a raid, like Solomon, Nahui Mictlān and Part 2's Final Chapter, has an event of its own: the
        # main quests are what make it story)
        ids = sorted({w["id"] for w in en_list if isinstance(w.get("id"), int) and 100 <= w["id"] < 1000})
        en = {w["id"]: w for w in en_list if isinstance(w.get("id"), int)}
        probe = False
    except urllib.error.HTTPError as e:
        print("the export has no war list (%s): trying the usual ranges one id at a time" % e)
        ids, en, ja, probe = [], {}, {}, True
    now = time.time(); wars = []
    if probe:
        # (each range until three ids in a row aren't there)
        for start in (100, 200, 300, 400, 500, 600):
            miss = 0; i = start
            while miss < 3 and i < start + 100:
                k = known.get(i)
                c = k if k and not again and now - (k.get("opened") or 0) > NEW_FOR else chapter(i, {}, {})
                if c: wars.append(c); miss = 0
                else: miss += 1
                i += 1
    else:
        for i in ids:
            k = known.get(i)
            if k and not again and now - (k.get("opened") or 0) > NEW_FOR:
                # (its names may have been translated since)
                k = dict(k, name=text(en.get(i, {}).get("name")) or k.get("name"), longName=text(en.get(i, {}).get("longName")) or k.get("longName"))
                wars.append(k); continue
            c = chapter(i, en.get(i, {}), ja.get(i, {}))
            if c: wars.append(c)
    if not wars: print("no main story chapters came back: keeping the file as it was"); out(False); return
    wars.sort(key=lambda w: (w.get("opened") or 0, w["id"]))
    for w in wars:
        print("%4d  %s  %3d quests  %s%s" % (w["id"], time.strftime("%Y-%m-%d", time.gmtime(w["opened"] or 0)), w["quests"], w["longName"] or w["name"],
                                            "  (%s)" % w["jpName"] if w["jpName"] and w["jpName"] != w["longName"] else ""))
    if wars == old: print("JP's main story is as it was:", len(wars), "chapters"); out(False); return
    os.makedirs(JP, exist_ok=True)
    with open(OUT, "wb") as raw, gzip.GzipFile(fileobj=raw, mode="wb", mtime=0) as z:
        z.write(json.dumps(wars, ensure_ascii=False, separators=(",", ":")).encode("utf-8"))
    new = [w for w in wars if w["id"] not in known]
    line = "- **JP's main story:** %d chapters" % len(wars) + ("; new: " + ", ".join(w["longName"] or w["name"] for w in new[-8:]) if new and known else "")
    with open(os.path.join(ROOT, "jp_summary.md"), "a", encoding="utf-8") as f: f.write(line + "\n")
    print(line); out(True)


try: main()
except Exception as e:
    print("JP's main story couldn't be downloaded (%s): the page keeps the chapters it had" % e); out(False)
