"""Finds every skill, buff and status icon the game has, for the icon picker (0.87.0-beta).

    python3 tools/fetch_icons.py

The servants', Craft Essences' and other exports only name the icons those use. Atlas Academy has no list of all of them,
so this asks its picture host which numbers exist (HEAD requests only, nothing is downloaded), in the ranges the game
numbers them in, and its API what the buffs that use them are called.

Writes data/atlas/icons.json: {"B:300": ["ATK Up", 1], ...}: the name ("" when nothing names it) and whether NA has the
picture too (0: only JP). tools/gen_atlas.py adds them to the page's list.
This computer's shell may not reach Atlas Academy; GitHub's can (.github/workflows/game-icons.yml).
"""
import collections, concurrent.futures as cf, json, os, re, time, urllib.error, urllib.parse, urllib.request
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, "data", "atlas", "icons.json")
STATIC, API = "https://static.atlasacademy.io/", "https://api.atlasacademy.io/"
UA = {"User-Agent": "fate-grand-index-tools"}
BUFFS, SKILLS = list(range(1, 1300)), list(range(1, 1500))


def ask(url, method="GET"):
    """The answer's body, or None when there's no such thing (404) or the API won't say (403, too many results)."""
    for i in range(5):
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers=UA, method=method), timeout=60) as r: return r.read()
        except urllib.error.HTTPError as e:
            if e.code in (400, 403, 404, 422): return None
            err = e
        except Exception as e: err = e
        time.sleep(2 * (i + 1))
    raise SystemExit("Atlas Academy didn't answer for %s: %s" % (url, err))


def path(k): return ("BuffIcons/bufficon_%s.png" if k[0] == "B" else "SkillIcons/skill_%s.png") % k[2:]


def there(keys, region):
    with cf.ThreadPoolExecutor(8) as ex: got = list(ex.map(lambda k: ask(STATIC + region + "/" + path(k), "HEAD") is not None, keys))
    return [k for k, ok in zip(keys, got) if ok]


def names(region):
    """What the things that use each icon are called, most often first."""
    by = collections.defaultdict(collections.Counter); lang = "&lang=en" if region == "JP" else ""
    enums = json.loads(ask(API + "export/%s/nice_enums.json" % region) or b"{}")
    kinds = sorted({v for v in (enums.get("NiceBuffType") or {}).values() if isinstance(v, str)})
    asks = ["basic/%s/buff/search?type=%s%s" % (region, urllib.parse.quote(t), lang) for t in kinds]
    asks += ["basic/%s/skill/search?type=%s&numFunctions=%d%s" % (region, t, n, lang) for t in ("active", "passive") for n in range(1, 16)]
    # (an instant effect, like charging the NP gauge, isn't a buff: its icon is the one that pops up)
    asks += ["basic/%s/function/search?type=%s%s" % (region, urllib.parse.quote(t), lang) for t in sorted({v for v in (enums.get("NiceFuncType") or {}).values() if isinstance(v, str)})]
    print(region, "buff kinds:", len(kinds)); big = 0
    with cf.ThreadPoolExecutor(4) as ex:
        for raw in ex.map(lambda a: ask(API + a), asks):
            if raw is None: big += 1; continue
            for x in json.loads(raw):
                m = re.search(r"/(BuffIcons/bufficon_|SkillIcons/skill_)(\w+)\.png$", x.get("icon") or x.get("funcPopupIcon") or ""); n = re.sub(r"\s+", " ", x.get("name") or x.get("funcPopupText") or "").strip()
                if m and n: by[("B:" if m.group(1)[0] == "B" else "K:") + m.group(2)][n[:60]] += 1
    print(region, "searches without an answer:", big, "of", len(asks), "| icons named:", len(by))
    return by


if __name__ == "__main__":
    na, jp = names("NA"), names("JP")
    keys = sorted({"B:%d" % n for n in BUFFS} | {"K:%05d" % n for n in SKILLS} | set(na) | set(jp))
    have = there(keys, "JP"); inna = set(there(have, "NA"))
    if len(have) < 250: raise SystemExit("Only %d icons found: is Atlas Academy's picture host down? Nothing is written." % len(have))
    def name(k):
        for c in (na.get(k), jp.get(k)):
            for n, _ in (c.most_common() if c else []):
                if re.search(r"[A-Za-z]{2}", n) and not re.search(r"[\u3040-\u30ff\u4e00-\u9fff]", n): return n
        return ""
    out = {k: [name(k), int(k in inna)] for k in have}
    with open(OUT, "w", encoding="utf-8") as f: f.write("{\n" + ",\n".join("%s: %s" % (json.dumps(k), json.dumps(v, ensure_ascii=False)) for k, v in out.items()) + "\n}\n")
    print("without a name:", " ".join(k for k in out if not out[k][0]))
    print("%d icons (%d buff, %d skill), %d not in NA yet, %d without a name" % (len(out), sum(k[0] == "B" for k in out), sum(k[0] == "K" for k in out), sum(not v[1] for v in out.values()), sum(not v[0] for v in out.values())))
