#!/usr/bin/env python3
"""Puts Fate/Grand Librorum together.

    python3 librorum/build.py   writes librorum/dist/Fate_Grand_Librorum.html, one file to open on your own computer

tools/build.py calls files() to put the same site in site/librorum/, which functions/librorum/ keeps behind a sign-in.
The notes (notes/*.txt) are our own words. Official NA/JP game text is read from Atlas Academy in the browser;
the one intentional exception is librorum/tl/*.txt (Gemini-translated JP-only chapters, kept behind /librorum/'s
sign-in gate by the owner's request — do not remove)."""
import base64, gzip, json, os, re
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(HERE)
CLASSES = {"loreGrandCaster": "caster", "beastEresh": "beast", "uOlgaMarieFlareCollection": "beast", "uOlgaMarieAquaCollection": "beast"}
RANK = re.compile(r"\s+(?:EX|[A-E])(?:[+\-]*)(?:\s*\([^)]*\))?$|\s+[-?]+$")
CARDS = {"1": "Arts", "2": "Buster", "3": "Quick"}
CARDS.update({"arts": "Arts", "buster": "Buster", "quick": "Quick"})

def text(*p):
    with open(os.path.join(HERE, *p), encoding="utf-8") as f: return f.read()
def rows(name, n):
    out = []
    for i, l in enumerate(text("notes", name).splitlines(), 1):
        if not l.strip(): continue
        r = l.split("|")
        if len(r) != n: raise SystemExit("notes/%s line %d has %d parts, not %d" % (name, i, len(r), n))
        out.append(r)
    return out
def nums(s): return [int(x) for x in s.split(",") if x.strip()]
def base(name): return RANK.sub("", name.replace("\u2212", "-").strip()).strip()

def data():
    with gzip.open(os.path.join(ROOT, "data", "atlas", "servants.json.gz")) as f: raw = json.load(f)
    notes = {int(r[0]): r[1:] for i in "1234" for r in rows("servants-%s.txt" % i, 4)}
    place = {n: r[0] for r in rows("places.txt", 2) for n in nums(r[1])}
    locks = {int(r[0]): [r[1], r[2]] for r in rows("locks.txt", 3)}
    sealed = set(nums(text("notes", "sealed.txt")))
    with open(os.path.join(ROOT, "data", "wiki_pages.txt"), encoding="utf-8") as f: wiki = dict(l.strip().split("|", 1) for l in f if l.strip() and l[0] != "#")
    out = []
    for s in raw:
        no = s["collectionNo"]
        if not no: continue
        c = CLASSES.get(s["className"], "beast" if s["className"].startswith("beast") else s["className"])
        skills = []
        for num in (1, 2, 3):
            seen, forms = set(), []
            for k in sorted((k for k in s["skills"] if k.get("num") == num), key=lambda k: (k.get("priority", 0), k["id"])):
                if (k["name"], (k.get("detail") or "")) in seen: continue
                seen.add((k["name"], (k.get("detail") or ""))); forms.append([k["name"], base(k["name"]), (k.get("detail") or ""), k["coolDown"][0], k["coolDown"][-1]])
            if forms: skills.append(forms[::-1])
        nps, seen = [], set()
        for k in sorted(s["noblePhantasms"], key=lambda k: (k.get("priority", 0), k["id"]), reverse=True):
            key = (k["name"], (k.get("detail") or ""))
            if key in seen: continue
            seen.add(key); nps.append([k["name"], k["rank"], k["type"], (k.get("detail") or ""), CARDS.get(str(k["card"]), "")])
        ps, seen = [], set()
        for k in s["classPassive"]:
            if k["name"] in seen: continue
            seen.add(k["name"]); ps.append([k["name"], base(k["name"]), (k.get("detail") or "")])
        n = notes.get(no)
        d = {"n": no, "i": s["id"], "nm": s["name"], "c": c, "r": s["rarity"], "p": place.get(no, ""), "s": skills, "np": nps, "ps": ps}
        if str(no) in wiki: d["k"] = wiki[str(no)]
        if n: d["b"], d["w"], d["y"] = n
        # a servant's long page: N.txt (## headings, a line per paragraph), N.skills.txt (skill|note) and N.sources.txt (name|address, where the real history was checked)
        if os.path.exists(os.path.join(HERE, "notes", "more", "%d.txt" % no)):
            d["m"] = [[b.split("\n", 1)[0].strip(), b.split("\n", 1)[1].strip().split("\n")] for b in text("notes", "more", "%d.txt" % no).split("## ")[1:]]
            d["sn"] = dict(rows("more/%d.skills.txt" % no, 2))
            names = {k[0] for f in skills for k in f} | {k[0] for k in nps} | {k[0] for k in ps}
            if os.path.exists(os.path.join(HERE, "notes", "more", "%d.sources.txt" % no)):
                d["src"] = rows("more/%d.sources.txt" % no, 2)
                if any(not u.startswith("https://") for _, u in d["src"]): raise SystemExit("notes/more/%d.sources.txt: every line is a name|https://address" % no)
            for k in d["sn"]:
                if k not in names: raise SystemExit("notes/more/%d.skills.txt: no skill called %s" % (no, k))
        if no in locks: d["l"] = locks[no][0]; d["safe"] = locks[no][1]
        if no in sealed: d["x"] = 1
        out.append(d)
    out.sort(key=lambda d: d["n"])
    chapters = [{"id": int(r[0].lstrip("J")), **({"jp": 1} if r[0][0] == "J" else {}), "slug": r[1], "part": r[2], "label": r[3], "nm": r[4], "where": r[5], "pre": r[6], "re": r[7], "cast": nums(r[8])} for r in rows("chapters.txt", 9)]
    ids = {str(c["id"]) for c in chapters}
    for n, (l, _) in locks.items():
        if l != "other" and l not in ids: raise SystemExit("notes/locks.txt: no chapter %s (servant %d)" % (l, n))
    return {"servants": out, "chapters": chapters, "names": jpnames(), "tl": tl_names(), "novels": novels(ids), "world": world(out, chapters, set(place.values())), "classes": [dict(zip(("c", "nm", "sub", "w", "y"), r)) for r in rows("classes.txt", 5)],
            "skills": dict(rows("skills.txt", 2)), "words": words(ids), "ces": essences({s["id"]: s["collectionNo"] for s in raw if s["collectionNo"]})}

def tl_names():
    """Translated JP script filenames in librorum/tl/ (written by tools/translate_jp.py)."""
    d = os.path.join(HERE, "tl")
    if not os.path.isdir(d): return []
    return sorted(n for n in os.listdir(d) if n.endswith(".txt") and os.path.isfile(os.path.join(d, n)))

def novels(chapters):
    """The chapters that can be read as a novel (novel/<war>.txt: our own narration; what the characters say is fetched from Atlas Academy by src/novel.js)."""
    out = sorted(int(n[:-4]) for n in os.listdir(os.path.join(HERE, "novel")) if n.endswith(".txt"))
    for n in out:
        if str(n) not in chapters: raise SystemExit("novel/%d.txt: no such chapter" % n)
    return out

def jpnames():
    """Who is speaking, in English, for the chapters that are only in Japanese: every servant's full name, and the short ones in notes/names.txt."""
    with gzip.open(os.path.join(ROOT, "data", "atlas", "jp", "servants.json.gz")) as f: raw = json.load(f)
    return {**{s["originalName"]: s["name"] for s in raw if s["collectionNo"] and s["originalName"] != s["name"]}, **dict(rows("names.txt", 2))}

KINDS = {"svtEquipFriendShip": "b", "svtEquipChocolate": "v", "svtEquipEvent": "e", "svtEquipEventReward": "e", "svtEquipCampaign": "c"}
def essences(svt):
    """The Craft Essences: [number, id, name, stars, kind, whose it is, the script of its Valentine scene]. What's written on them stays at Atlas."""
    with gzip.open(os.path.join(ROOT, "data", "atlas", "ces.json.gz")) as f: raw = json.load(f)
    out = []
    for c in sorted(raw, key=lambda c: c["collectionNo"]):
        if not c["collectionNo"]: continue
        v = c.get("valentineScript") or []
        d = [c["collectionNo"], c["id"], " ".join(c["name"].split()), c["rarity"], KINDS.get(c["flag"], "a"), svt.get(c.get("bondEquipOwner") or c.get("valentineEquipOwner")) or 0, int(v[0]["scriptId"]) if v else 0]
        while not d[-1]: d.pop()
        out.append(d)
    return out

def world(servants, chapters, places):
    """Where and when (notes/world.txt): {chapter: [year in words, year to sort by, spot, remark]}, {place: spot}, and a year for the servants.
    A spot is [latitude, longitude], or [x, y, 1] next to the globe."""
    story, where, when = {}, {}, {}
    spot = lambda t: [float(x) for x in t[1:].split(",")] + [1] if t[0] == "@" else [float(x) for x in t.split(",")]
    for i, l in enumerate(text("notes", "world.txt").splitlines(), 1):
        if not l.strip() or l[0] == "#": continue
        r = l.split("|"); kind = r[0]
        if kind == "story" and len(r) == 6: story[r[1]] = [r[2], int(r[3]) if r[3] else None, spot(r[4]), r[5]]
        elif kind == "place" and len(r) == 3: where[r[1]] = spot(r[2])
        elif kind == "time" and len(r) == 4 and r[2] in "ht":
            for n in nums(r[3]):
                if n in when: raise SystemExit("notes/world.txt line %d: servant %d has a year already" % (i, n))
                when[n] = [None if r[1] == "myth" else int(r[1]), r[2] == "t"]
        else: raise SystemExit("notes/world.txt line %d can't be read" % i)
    told = {str(c["id"]) for c in chapters }
    if set(story) != told: raise SystemExit("notes/world.txt: chapters without a line, or lines without a chapter: %s" % sorted(set(story) ^ told))
    if places - set(where): raise SystemExit("notes/world.txt: no spot for %s" % sorted(places - set(where)))
    for d in servants:
        if d["n"] in when: d["t"] = "myth" if when[d["n"]][0] is None else when[d["n"]][0]; d.update({"tt": 1} if when[d["n"]][1] else {})
    if set(when) - {d["n"] for d in servants}: raise SystemExit("notes/world.txt: no servant %s" % sorted(set(when) - {d["n"] for d in servants}))
    return {"story": story, "place": where}

def words(chapters):
    """The words page: term, group, the chapter it's locked to (or nothing), a line that's always safe, the rest, related terms, and other
    names for it. With a ~ in front a name is only for finding it in the story; ~- keeps the word itself from being looked for there."""
    out = [{"w": r[0], "g": r[1], "l": int(r[2]) if r[2] else 0, "s": r[3], "t": r[4], "a": [x.strip() for x in r[5].split(",") if x.strip()], "f": [x.strip() for x in r[6].split(",") if x.strip()]} for r in rows("words.txt", 7)]
    names = {d["w"] for d in out}
    for d in out:
        if d["l"] and str(d["l"]) not in chapters: raise SystemExit("notes/words.txt: no chapter %s (%s)" % (d["l"], d["w"]))
        for a in d["a"]:
            if a not in names: raise SystemExit("notes/words.txt: %s points to %s, which isn't there" % (d["w"], a))
    return out

def data_js(): return "window.FGL_DATA=" + json.dumps(data(), ensure_ascii=False, separators=(",", ":")).replace("</", "<\\/") + ";\n"

def files():
    """{relative path: bytes}: the site as separate files, so its Content-Security-Policy can refuse inline scripts"""
    names = re.findall(r"@keyframes ([\w-]+)", text("src", "app.css") + text("src", "paper.css"))
    if twice := sorted({n for n in names if names.count(n) > 1}): raise SystemExit("two animations share a name in the CSS, and the last one wins everywhere: " + ", ".join(twice))
    out = {"index.html": text("src", "index.html").encode(), "app.css": (text("src", "app.css") + text("src", "paper.css")).encode(), "data.js": data_js().encode()}
    for n in ("app.js", "sync.js", "well.js", "map.js", "earth.js", "world.js", "reader.js", "novel.js", "stage.js", "effects.js", "clock.js", "moments.js", "cards.js", "rare.js", "chimes.js", "enhance.js", "own.js", "own2.js"): out[n] = text("src", n).encode()
    for n in ("logo.webp", "logo-dark.webp"):
        with open(os.path.join(HERE, "src", n), "rb") as f: out[n] = f.read()
    for n in sorted(os.listdir(os.path.join(HERE, "fonts"))):
        with open(os.path.join(HERE, "fonts", n), "rb") as f: out["fonts/" + n] = f.read()
    # stories of our own (own.js says what is what): each folder in own/ with its script, pictures and sounds
    for d in sorted(os.listdir(os.path.join(HERE, "own"))):
        if not os.path.isdir(os.path.join(HERE, "own", d)): continue
        for n in sorted(os.listdir(os.path.join(HERE, "own", d))):
            with open(os.path.join(HERE, "own", d, n), "rb") as f: out["own/%s/%s" % (d, n)] = f.read()
    told = set(re.findall(r'"(own/[\w./-]+)"', text("src", "own.js"))); there = {n for n in out if n.startswith("own/")}
    if told != there: raise SystemExit("src/own.js and own/ don't agree about: " + ", ".join(sorted(told ^ there)))
    # translated JP scripts (written by tools/translate_jp.py), served behind /librorum/'s sign-in gate
    tl_dir = os.path.join(HERE, "tl")
    for n in tl_names():
        with open(os.path.join(tl_dir, n), "rb") as f: out["tl/" + n] = f.read()
    for n in sorted(os.listdir(os.path.join(HERE, "novel"))): out["novel/" + n] = text("novel", n).encode()
    return out

MIME = {"webp": "image/webp", "mp3": "audio/mpeg", "wav": "audio/wav", "txt": "text/plain;charset=utf-8"}
def single():
    f = files(); html = f["index.html"].decode()
    f["own.js"] = re.sub(r'"(own/[\w./-]+)"', lambda m: '"data:%s;base64,%s"' % (MIME[m.group(1).rsplit(".", 1)[1]], base64.b64encode(f[m.group(1)]).decode()), f["own.js"].decode()).encode()
    css = re.sub(r"url\((fonts/[\w.-]+)\)", lambda m: "url(data:font/woff2;base64,%s)" % base64.b64encode(f[m.group(1)]).decode(), f["app.css"].decode())
    # a page opened from your own computer can't fetch the file beside it
    f["data.js"] += ("window.FGL_NOVELS=" + json.dumps({n[6:-4]: f[n].decode() for n in f if n.startswith("novel/")}, ensure_ascii=False).replace("</", "<\\/") + ";\n").encode()
    html = html.replace('<link rel="icon" href="logo.webp" type="image/webp">\n', "")
    html = html.replace('<link rel="stylesheet" href="app.css">', "<style>" + css + "</style>")
    for n in ("logo.webp", "logo-dark.webp"): html = html.replace('src="%s"' % n, 'src="data:image/webp;base64,%s"' % base64.b64encode(f[n]).decode())
    for n in ("data.js", "effects.js", "clock.js", "moments.js", "cards.js", "rare.js", "chimes.js", "enhance.js", "own.js", "own2.js", "stage.js", "reader.js", "novel.js", "well.js", "map.js", "earth.js", "world.js", "sync.js", "app.js"): html = html.replace('<script src="%s"></script>' % n, "<script>" + f[n].decode() + "</script>")
    return html

if __name__ == "__main__":
    p = os.path.join(HERE, "dist", "Fate_Grand_Librorum.html"); os.makedirs(os.path.dirname(p), exist_ok=True)
    with open(p, "w", encoding="utf-8", newline="") as f: f.write(single())
    print("wrote %s (%d KB)" % (os.path.relpath(p, ROOT), os.path.getsize(p) // 1024))
