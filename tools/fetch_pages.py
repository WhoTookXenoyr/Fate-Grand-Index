"""Downloads what a servant's page shows beside their kit (0.90.0): who voices and draws them, their parameters, how often
each card hits, what each Bond level gives, and the summons they were on.

    python3 tools/fetch_pages.py            # NA and JP, each only when its data changed since the last time
    python3 tools/fetch_pages.py --force    # anyway
    python3 tools/fetch_pages.py --from DIR # from files already downloaded: DIR/NA-nice_servant_lore.json and so on

From Atlas Academy's exports nice_servant_lore.json (JP: the one in English) and nice_gacha.json, which are too big to
keep (70 and 100 MB); this writes only the parts the page needs, for tools/gen_atlas.py:
- data/atlas/pages.json.gz and data/atlas/jp/pages.json.gz:
  {"stamp": Atlas Academy's timestamp, "since": the first day the list of summons names everyone on them,
   "titles": [summon names], "svt": {servant id: {
     "cv": voice actor, "il": illustrator, "st": [Strength, Endurance, Agility, Mana, Luck, NP],
     "h": hits per card [Quick, Arts, Buster, Extra], "hd": how each card's damage is shared over them, in %, in the same
       order (0: the usual way, each hit a step stronger than the last; left out when all four are), "bc": Servant Coins from Bond 1, 2, ... ,
     "ga": [[title, first day, last day, kind]], newest first; days since 1970; kind "" / "p" paid / "f" Friend Points}}}

The summons: since "since" (NA: December 2025, JP: August 2024) Atlas Academy lists every servant with a rate-up on a
summon. Before that NA's list only has the summons' names, so a servant is on one when its name says so ("Arctic Summer
World! Lady Avalon Pickup Summon"), and one named after nobody is left out: a gap in the list, never a wrong entry.
A region that can't be downloaded keeps the file it had.
"""
import gzip, json, os, re, sys, time, urllib.request
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ATLAS = os.path.join(ROOT, "data", "atlas")
FROM = sys.argv[sys.argv.index("--from") + 1] if "--from" in sys.argv else ""
API = "https://api.atlasacademy.io/export/%s/%s.json"
FILES = {"NA": ("nice_servant_lore", "nice_gacha"), "JP": ("nice_servant_lore_lang_en", "nice_gacha")}
# 0.97.0: who a servant turns into in battle (Super Aoko, Hyde, Francesca, Flora; FORMS in gen_atlas.py): no number of its own, but its own hits
FORM_IDS = {2501500, 600710, 505700, 1002100}
CLASS_EN = {"moonCancer": "Moon Cancer", "alterEgo": "Alter Ego"}


def get(region, name):
    if FROM and name != "info":
        with open(os.path.join(FROM, "%s-%s.json" % (region, name)), encoding="utf-8") as f: return json.load(f)
    for i in range(4):
        try:
            with urllib.request.urlopen(urllib.request.Request(API % (region, name), headers={"User-Agent": "fate-grand-index-tools"}), timeout=300) as r: return json.load(r)
        except Exception as e:
            if i == 3: raise
            print("retrying", region, name, e); time.sleep(5 * (i + 1))


def usual_hits(n):
    """how the game shares a card's damage over n hits for nearly everyone: 1, 2, 3 ... parts, the rest on the last"""
    d = [100 * i // (n * (n + 1) // 2) for i in range(1, n + 1)]
    return d[:-1] + [100 - sum(d[:-1])] if d else []


def hit_shares(cards):
    d = [(cards.get(k) or {}).get("hitsDistribution") or [] for k in ("3", "1", "2", "4")]
    d = [0 if v == usual_hits(len(v)) else v for v in d]
    return {"hd": d} if any(d) else {}


flat = lambda s: re.sub(r"\s+", " ", (s or "").replace("･", "・")).strip()


def names_of(P, region):
    """every way a summon's name may name a servant: [(name, servant id or None when two share it)], longest first"""
    seen = {}
    for x in P:
        cls = CLASS_EN.get(x["className"], x["className"][:1].upper() + x["className"][1:])
        n = flat(x["originalName"] if region == "JP" else x["name"])
        for k in {n, "%s (%s)" % (n, cls), "(%s)" % n}: seen.setdefault(k, set()).add(x["id"])
    return sorted(((k, next(iter(v)) if len(v) == 1 else None) for k, v in seen.items()), key=lambda t: -len(t[0]))


def title_of(name, names, region):
    """(the summon's name without the servant's, the servant it names)"""
    name = re.sub(r"(?:Revival: )?\[[^\]]* Only\]", "", name or "")
    if name.startswith("【週替り】"): return "【週替り】ピックアップ召喚", None  # ("this week's": one servant each)
    first = flat(name.split("\n")[0]); t = flat(name)
    if region == "JP":
        t = re.sub(r"ピックアップ(?:フレンドポイント)?召喚.*$", "", t).strip()
        q = re.match(r"(「[^」]+」\S*)", t)
        if "\n" in name.strip() and first: return re.sub(r"ピックアップ召喚$", "", first).strip(), None
        if q: return q.group(1), None
        t = re.sub(r"\([^()]*\)$", "", t).strip()
        for n, _ in names:
            if t.endswith(n) and not n.startswith("("): return t[:-len(n)].strip() or "ピックアップ召喚", None
        return t or "ピックアップ召喚", None
    t = re.sub(r"\s*Pickup (?:\d+ )?(?:Friend Point )?Summon.*$", "", t).strip()
    who = None; rest = t
    for n, i in names:
        if t == n or t.endswith(" " + n) or (n.startswith("(") and t.endswith(n)): who, rest = i, t[:-len(n)].strip(); break
    q = re.match(r'"([^"]+)"', t)
    if q: rest = q.group(1).strip()
    return rest.strip(" :-") or "Pickup Summon", who


def region_pages(region, stamp):
    lore, gacha = (get(region, n) for n in FILES[region])
    P = [x for x in lore if x.get("collectionNo") and x.get("type") in ("normal", "heroine")]
    names = names_of(P, region); ids = {x["id"] for x in P}
    listed = [g for g in gacha if g.get("featuredSvtIds")]
    # the first month from which nearly every summon says who's on it
    by_m = {}
    for g in gacha:
        k = time.strftime("%Y-%m", time.gmtime(g["openedAt"])); a = by_m.setdefault(k, [0, 0]); a[0] += 1; a[1] += bool(g.get("featuredSvtIds"))
    since = None
    for k in sorted(by_m, reverse=True):
        if by_m[k][1] < by_m[k][0] * 0.5: break
        since = k
    titles, tix, on = [], {}, {}
    for g in gacha:
        if g["closedAt"] - g["openedAt"] > 400 * 86400: continue  # (the starter summons that never close)
        t, who = title_of(g["name"], names, region)
        f = [i for i in g.get("featuredSvtIds") or [] if i in ids] or ([who] if who and g["type"] == "stone" else [])
        if not f: continue
        if t not in tix: tix[t] = len(titles); titles.append(t)
        kind = {"chargeStone": "p", "friendPoint": "f"}.get(g["type"], "")
        for i in f: on.setdefault(i, []).append([tix[t], g["openedAt"] // 86400, g["closedAt"] // 86400, kind])
    svt = {}
    for x in P + [x for x in lore if x["id"] in FORM_IDS]:
        pr, st, cd, gf = x.get("profile") or {}, (x.get("profile") or {}).get("stats") or {}, x.get("cardDetails") or {}, x.get("bondGifts") or {}
        # days of one summon, given in pieces, are one entry
        runs = []
        for r in sorted(on.get(x["id"], []), key=lambda r: (r[0], r[3], r[1])):
            if runs and runs[-1][0] == r[0] and runs[-1][3] == r[3] and r[1] - runs[-1][2] <= 14: runs[-1][2] = max(runs[-1][2], r[2])
            else: runs.append(list(r))
        rec = {"cv": flat(pr.get("cv")), "il": flat(pr.get("illustrator")),
               "st": [st.get(k) or "" for k in ("strength", "endurance", "agility", "magic", "luck", "np")],
               "h": [len((cd.get(k) or {}).get("hitsDistribution") or []) for k in ("3", "1", "2", "4")],
               "bc": [sum(y["num"] for y in gf.get(str(i)) or [] if y["type"] == "item") for i in range(1, len(x.get("bondGrowth") or []) + 1)],
               "ga": sorted(runs, key=lambda r: (-r[1], r[0]))}
        rec.update(hit_shares(cd))
        svt[str(x["id"])] = rec
    return {"stamp": stamp, "since": since, "titles": titles, "svt": svt}


bad = 0
for region in ("NA", "JP"):
    path = os.path.join(ATLAS, "jp" if region == "JP" else "", "pages.json.gz")
    try:
        old = json.load(gzip.open(path, "rt", encoding="utf-8")) if os.path.exists(path) else {}
        stamp = get(region, "info").get("timestamp")
        if "--force" not in sys.argv and old.get("stamp") == stamp: print(region, "pages: nothing new"); continue
        d = region_pages(region, stamp)
        if len(d["svt"]) < len(old.get("svt") or {}): raise ValueError("fewer servants than before (%d, had %d)" % (len(d["svt"]), len(old["svt"])))
        with open(path, "wb") as raw, gzip.GzipFile(filename="", fileobj=raw, mode="wb", mtime=0) as z: z.write(json.dumps(d, ensure_ascii=False, separators=(",", ":")).encode("utf-8"))
        print(region, "pages: servants", len(d["svt"]), "summons", len(d["titles"]), "listed since", d["since"], os.path.getsize(path), "bytes")
    except Exception as e: bad += 1; print("%s pages: kept as they were (%s)" % (region, e), file=sys.stderr)
sys.exit(1 if bad == 2 else 0)
