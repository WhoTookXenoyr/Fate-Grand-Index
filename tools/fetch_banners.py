"""Downloads JP's summoning campaigns and works out when NA should get each one, for the Upcoming banners on the
Summoning page (src/app/90-banners.js).

    python3 tools/fetch_banners.py            # from Atlas Academy
    python3 tools/fetch_banners.py --from DIR # from files already downloaded: DIR/JP-nice_gacha.json and so on

Writes src/data/banners.json:
  {"at": day of NA's data, "err": [days half / three quarters / nine in ten of the estimates were off by, when tried on the past],
   "sv": {number: [name, class, rarity, face]} for the servants NA doesn't have yet,
   "c": [{"n": English name, "j": Japanese name, "k": kind, "s": JP's first day, "e": JP's last day, "g": days NA is behind JP
          for it, "x": 1 when NA has announced it, "ev": the event's id in the game (JP's and NA's are the same), "gs": paid guaranteed summons, "i": the game's picture of it (JP/SummonBanners/img_summon_<i>.png),
          "b": [[day it starts after "s", days it lasts, [servant numbers]]]}]}
Days count from 1 January 1970 (UTC).

- JP puts every rate-up in the game as a summon of its own (about 1,000 a year, one or two servants each). Those with the
  same campaign in their name are one campaign here; data/banner_names.json has the English names. A campaign that
  comes back after more than three weeks is listed again.
- NA gets what JP had about two years (730 days) later, but not evenly: it runs up to a month ahead from spring to
  autumn and is level again in winter. So a campaign's wait is 730 days plus what NA did with JP's events around the same
  date a year before (two years before, when there were none). "err" is that rule tried on JP's events of the last years.
  An event NA has announced (its data has it, with the same id as JP's) gives its campaign the real date ("x": 1).
- Campaigns NA has had are left out: NA had most of the same rate-ups around the expected time, or its event has started.
"""
import json, math, os, re, sys, time, urllib.request
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, "src", "data", "banners.json")
FROM = sys.argv[sys.argv.index("--from") + 1] if "--from" in sys.argv else ""
API = "https://api.atlasacademy.io/export/%s/%s.json"
FACES = "https://static.atlasacademy.io/"
DAY, YEAR = 86400, 365.25
CLS = {"moonCancer": "Moon Cancer", "alterEgo": "Alter Ego", "unBeastOlgaMarie": "UnBeast"}
CJK = re.compile(r"[\u3040-\u30ff\u3400-\u9fff]")
flat = lambda s: re.sub(r"\s+", " ", (s or "").replace("･", "・")).strip()


def get(region, name):
    if FROM:
        with open(os.path.join(FROM, "%s-%s.json" % (region, name)), encoding="utf-8") as f: return json.load(f)
    for i in range(4):
        try:
            with urllib.request.urlopen(urllib.request.Request(API % (region, name), headers={"User-Agent": "fate-grand-index-tools"}), timeout=180) as r: return json.load(r)
        except Exception as e:
            if i == 3: raise
            print("retrying", region, name, e); time.sleep(5 * (i + 1))


# ---------- how far NA is behind JP ----------
def event_waits(jp, na):
    """[(JP's start, days off 730)] for the events both had: the game gives them the same id"""
    # (not the Recollection Quests: they start on the 1st of a month whatever else NA does)
    skip = {e["id"] for e in jp if "リコレクション" in e["name"]}
    real = lambda e: e["id"] not in skip and e["type"] in ("eventQuest", "warBoard") and 6 * DAY < e["endedAt"] - e["startedAt"] < 60 * DAY
    n = {e["id"]: e for e in na if real(e)}
    w = [(e["startedAt"], (n[e["id"]]["startedAt"] - e["startedAt"]) / DAY - 730) for e in jp if e["id"] in n and real(e)]
    return sorted(x for x in w if abs(x[1]) < 90)  # (an event both had on the same day, or an old one brought back, says nothing)


def off_for(t, waits):
    # the nearer an event was to this date a year before, the more it counts (a bell curve, 10 days wide)
    for back in (1, 2, 3):
        w = [(math.exp(-((x[0] - (t - back * YEAR * DAY)) / DAY / 10) ** 2 / 2), x[1]) for x in waits]
        if sum(a for a, _ in w) > 0.1: return sum(a * b for a, b in w) / sum(a for a, _ in w)
    return 0


def tried(waits, since):
    """the rule on events whose NA date is known, each with only what was known 200 days before"""
    e = sorted(abs(off_for(t, [y for y in waits if y[0] < t - 200 * DAY]) - d) for t, d in waits if t > since)
    return [round(e[int(len(e) * q)]) for q in (0.5, 0.75, 0.9)] if len(e) >= 10 else []


# ---------- campaigns ----------
def campaign(name):
    # a summon's name without its servant's, which comes last: バレンタイン2025 小野小町ピックアップ召喚 is バレンタイン2025
    n = re.sub(r"ピックアップ.*$", "", name).strip()
    return (n.rsplit(" ", 1)[0] if " " in n else n) or name


def main():
    jg, ng = get("JP", "nice_gacha"), get("NA", "nice_gacha")
    je, ne = get("JP", "basic_event"), get("NA", "basic_event")
    js, ns = get("JP", "basic_servant_lang_en"), get("NA", "basic_servant")
    now = get("NA", "info")["timestamp"]
    with open(os.path.join(ROOT, "data", "banner_names.json"), encoding="utf-8") as f: names = json.load(f)
    rules = [(re.compile(a), b, k) for a, b, k in names["names"]]
    with open(os.path.join(ROOT, "data", "wiki_pages.txt"), encoding="utf-8") as f: wiki = dict(l.strip().split("|", 1) for l in f if l.strip() and l[0] != "#")
    waits = event_waits(je, ne); err = tried(waits, now - 1500 * DAY)
    ok = lambda x: x.get("collectionNo") and x["type"] in ("normal", "heroine")
    SV, NA_NOS = {x["id"]: x for x in js if ok(x)}, {x["collectionNo"] for x in ns if ok(x)}

    NE = {e["id"]: e for e in ne}
    runs, unnamed = {}, {}
    for g in sorted(jg, key=lambda g: (g["openedAt"], g["id"])):
        if g["type"] == "friendPoint" or g["closedAt"] - g["openedAt"] > 120 * DAY or g["openedAt"] < now - 900 * DAY: continue
        nos = [SV[i]["collectionNo"] for i in g.get("featuredSvtIds") or [] if i in SV]
        if not nos: continue
        name = flat(g["name"])
        for rx, en, kind in rules:
            m = rx.search(name)
            if m: key = en.replace("{1}", m.group(1).title() if m.groups() else ""); break
        else:
            # not named yet: what comes before the last word, which is the servant's name
            key, kind = campaign(name), ""; unnamed[key] = unnamed.get(key, 0) + 1
        r = runs.setdefault(key, [])
        if not r or g["openedAt"] - r[-1]["e"] > 21 * DAY: r.append({"key": key, "k": kind, "j": "", "s": g["openedAt"], "e": g["closedAt"], "b": [], "gs": 0, "i": 0})
        c = r[-1]; c["e"] = max(c["e"], g["closedAt"])
        if g["type"] == "chargeStone": c["gs"] += 1; continue
        c["j"] = c["j"] or name; c["i"] = c["i"] or g["imageId"]
        c["b"].append((g["openedAt"], g["closedAt"], tuple(sorted(nos))))

    had = {}
    for g in ng:
        if g["type"] != "stone" or g["closedAt"] - g["openedAt"] > 120 * DAY: continue
        nos = tuple(sorted(SV[i]["collectionNo"] for i in g.get("featuredSvtIds") or [] if i in SV))
        if nos: had.setdefault(nos, []).append(g["openedAt"])
    evs = [e for e in je if e["type"] in ("eventQuest", "warBoard") and 6 * DAY < e["endedAt"] - e["startedAt"] < 60 * DAY]
    day = lambda t: int(t // DAY)
    out, done, every = [], [], sorted((c for r in runs.values() for c in r), key=lambda c: (c["s"], c["key"]))
    for c in every:
        if not c["b"]: continue
        # (a "Pre-Release" campaign goes with the event it leads up to, so the two never swap places)
        lead = c["key"].endswith(" Pre-Release") and next((x for x in every if x is not c and x["key"].startswith(c["key"][:-12]) and 0 < x["s"] - c["s"] < 40 * DAY), None)
        wait = round(730 + off_for((lead or c)["s"], waits))
        # NA had it: most of its rate-ups came by around then (the weekly ones came all at once, up to five months early)
        early = 150 if c["key"] == "Weekly Class Pickups" else 45
        # (or on the same day as JP: a campaign the whole world had at once)
        hit = sum(any(-early * DAY <= t - (s + wait * DAY) <= 45 * DAY or abs(t - s) < 5 * DAY for t in had.get(nos, [])) for s, e, nos in c["b"])
        if hit * 2 > len(c["b"]): done.append(c["key"]); continue
        if c["e"] + wait * DAY < now - 45 * DAY: continue
        ev = next((e["id"] for e in sorted(evs, key=lambda e: abs(e["startedAt"] - c["s"])) if c["k"] == "ev" and e["id"] >= 80000 and abs(e["startedAt"] - c["s"]) < 2 * DAY and abs(e["endedAt"] - c["e"]) < 15 * DAY), 0)
        n, sure = NE.get(ev), False
        if n and n["startedAt"] <= now: done.append(c["key"]); continue
        if n and 0 < n.get("noticeAt", 0) <= now: wait, sure = round((n["startedAt"] - c["s"]) / DAY), True
        o = {"n": c["key"].replace("{Y}", time.strftime("%Y", time.gmtime(c["s"] + (wait + 2) * DAY))), "j": campaign(c["j"])[:80], "s": day(c["s"]), "e": day(c["e"]), "g": wait}
        if c["i"]: o["i"] = c["i"]
        if c["k"]: o["k"] = c["k"]
        if ev: o["ev"] = ev
        if sure: o["x"] = 1
        if c["gs"]: o["gs"] = c["gs"]
        # the same servants again the day after is one rate-up, going on
        b = []
        for s, e, nos in sorted(set(c["b"])):
            p = next((x for x in b if x[2] == list(nos) and s - x[1] <= DAY), None)
            if p: p[1] = max(p[1], e)
            else: b.append([s, e, list(nos)])
        o["b"] = [[day(s) - o["s"], max(1, round((e - s) / DAY)), nos] for s, e, nos in b]
        out.append(o)
    sv = {}
    for x in SV.values():
        no = x["collectionNo"]
        if no in NA_NOS or not any(no in b[2] for c in out for b in c["b"]): continue
        n = x["name"]
        if CJK.search(n) and str(no) in wiki: n = re.sub(r" \((?:Rider|Saber|Archer|Lancer|Caster|Assassin|Berserker)\)$", "", wiki[str(no)].replace("_", " "))
        n = names["servants"].get(str(no), n) if CJK.search(n) else n
        c = CLS.get(x["className"], x["className"][:1].upper() + x["className"][1:])
        if not x["face"].startswith(FACES): raise SystemExit("a picture that isn't Atlas Academy's: " + x["face"])
        sv[no] = [n, "UnBeast" if c.lower().startswith("unbeast") else c, x["rarity"], x["face"]]
    if len(out) < 20: raise SystemExit("only %d campaigns: is the export whole? Nothing written." % len(out))
    text = json.dumps({"at": day(now), "err": err, "sv": dict(sorted(sv.items())), "c": out}, ensure_ascii=False, separators=(",", ":")).replace("</", "<\\/").replace("<!--", "\\u003c!--")
    # only "at" moved on: the file stays as it was, so the NA data job doesn't open a pull request for it
    rest = lambda t: re.sub(r'^\{"at":\d+,', "{", t.strip())
    old = ""
    if os.path.exists(OUT):
        with open(OUT, encoding="utf-8") as f: old = f.read()
    if rest(old) != rest(text):
        with open(OUT, "w", encoding="utf-8") as f: f.write(text + "\n")
    print("campaigns still to come:", len(out), "· rate-ups:", sum(len(c["b"]) for c in out), "· new servants:", len(sv), "· off by (half, 3/4, 9/10):", err, "·", len(text.encode()), "bytes")
    print("NA had:", ", ".join(done))
    left = [k for k in unnamed if any(o["n"] == k for o in out)]
    if left: print("::warning::Campaigns without an English name (add them to data/banner_names.json): " + "; ".join(left))


if __name__ == "__main__": main()
