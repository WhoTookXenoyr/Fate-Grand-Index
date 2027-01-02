"""What skills, Noble Phantasms and Craft Essences do in numbers, for the turn finder (item 26 of the road to 1.0).

    python3 tools/team_data.py [--region jp] [collection number …]   # shows what it makes of them, and what it leaves out

tools/build.py calls team_data(region) and publishes the answer as a file of its own (site/data/teams/<region>-<hash>.json),
which the page fetches when someone opens the turn finder. It's made from the exports in data/atlas/ (and later_skills.json.gz,
tools/fetch_later_skills.py), so nothing it makes is in the repo. src/app/96-turns-engine.js plays it.

{"v": 1, "sv": {collection number: servant}, "ce": {collection number: [effects without limit breaks, at max limit break]},
 "rel": {class: {enemy's class: multiplier}} where it isn't 1, as the game has it}
  servant: a attribute, t its traits (only the ones an effect somewhere asks for), co its cost,
    sk [skill 1, 2, 3], each its versions, oldest first: {n name, cd [cooldown at Lv 1 … 10], fx, alt [what you can pick], hp, st,
      and for the command of a team card (98b-team-cards.js): tg the game asks for an ally though nothing in fx is for one, ot it can't
      be the one who uses it, td [how many kinds of Noble Phantasm it lets you pick from, which of them is the usual one]}
    np its versions, each {cd card, tg "AoE" "ST" "S", h hits' shares, g NP per hit, t traits of the card, fx, by {card: another one}}
    ps class passives, ap [append 2, append 3] with values at Lv 1 … 10, ev [[event, effects]] the bonus events give it
  effect: k what it is (KINDS below), g who gets it (s itself, a the front three, o one of them, x the others in front, f the
    whole party, y everyone else, z Chen Gong's pick, E every enemy, e one enemy), v its value (a number; for a skill
    [Lv 1 … 10] when it grows; for a Noble Phantasm {"l": [NP1 … 5]} or {"o": [100% … 500%]} or {"m": [by NP level [by OC]]}),
    d turns, n times, and the conditions: c the cards it works with, op the enemy's traits (1 of them; oa: all of them),
    me traits of the one who gets it ([[all of these] or [all of these]], "!" in front: not), q field traits (1 of them),
    w a trait its owner or the field must have, bt what the effect itself counts as, bg effects with the same number don't stack,
    alt only with that choice, fl only while the one it comes from stands in front, lv from that skill level on
Percentages are in %. What isn't certain is left out, so the turn finder can only be too careful: effects with less than 100%
chance, ones that ask for low HP, stars or a number of hits. What hurts your side is always in.
"""
import gzip, json, os, re, sys
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
CARD = {"1": "A", "2": "B", "3": "Q", "arts": "A", "buster": "B", "quick": "Q", 1: "A", 2: "B", 3: "Q"}
TG = {"self": "s", "ptAll": "a", "ptOne": "o", "ptOneOther": "o", "ptOther": "x", "ptFull": "f", "ptOtherFull": "y", "ptSelfAnotherFirst": "z", "enemyAll": "E", "enemy": "e"}
# a buff's type on Atlas Academy -> [what it's called here, what its value is divided by, +1 or -1]
BUFF = {"upAtk": ("atk", 10, 1), "downAtk": ("atk", 10, -1), "upCommandall": ("card", 10, 1), "downCommandall": ("card", 10, -1), "upNpdamage": ("np", 10, 1), "downNpdamage": ("np", 10, -1),
        "buffRate": ("boost", 10, 1), "upDamage": ("pow", 10, 1), "upDamageIndividuality": ("pow", 10, 1), "upDamageIndividualityActiveonly": ("powb", 10, 1), "addDamage": ("dp", 1, 1),
        "upDropnp": ("gain", 10, 1), "downDropnp": ("gain", 10, -1), "upChagetd": ("oc", 1, 1), "regainNp": ("turn", 100, 1), "downDefence": ("def", 10, 1), "downDefencecommandall": ("res", 10, 1),
        "addIndividuality": ("trait", 1, 1), "donotAct": ("sleep", 1, 1), "donotNoble": ("seal", 1, 1), "overwriteClassRelation": ("rel", 1, 1)}
FOE = {"def", "res", "trait"}   # the ones that matter on an enemy; on your own side they don't (but trait does)
HURTS = {"loss", "sleep", "seal", "die", "out"}
UNSURE = ("StarHigher", "CheckBattlePointPhaseRange", "TriggeredTargetHpRateRange", "TriggeredFieldCountRange", "CheckOverChargeStageRange", "ParamAddOpIndividuality")
UNSURE_BUFF = ("HP_LOWER", "HP_HIGHER", "HP_VAL_HIGHER", "INDIVIDUALITIE_COUNT_ABOVE", "INDIVIDUALITIE_COUNT_BELOW")


def read(region, name):
    path = os.path.join(ROOT, "data", "atlas", *(["jp"] if region == "jp" else []), name + ".json.gz")
    if not os.path.exists(path): return None
    with gzip.open(path) as f: return json.load(f)


def tname(t):
    """a trait as the page writes it: Atlas Academy's name, or its number where it has none"""
    n = t.get("name") or "unknown"
    return ("!" if t.get("negative") else "") + ("#%d" % t["id"] if n == "unknown" else n)


class Maker:
    def __init__(self, region):
        self.later = read(region, "later_skills") or {}
        self.skipped = []   # (who, what, why), for the command line
        self.who = ""

    def skip(self, f, why): self.skipped.append((self.who, f["funcType"] + (":" + f["buffs"][0]["type"] if f.get("buffs") else ""), why))

    def value(self, f, key, div, sign=1, np=False, default=0):
        """a value that may grow: with the skill's level, or a Noble Phantasm's level and Overcharge"""
        fmt = lambda v: (lambda x: int(x) if x == int(x) else round(x, 4))(sign * v / div)
        if not np:
            l = [fmt(v.get(key, default)) for v in f["svals"]]
            return l[0] if len(set(l)) == 1 else l
        m = [[fmt(v.get(key, default)) for v in (f.get("svals" + (str(oc) if oc > 1 else "")) or f["svals"])] for oc in range(1, 6)]
        m = [list(x) for x in zip(*m)] if len(m[0]) > 1 else [m and [r[0] for r in m]]
        while len(m) < 5: m.append(m[-1])
        if len({json.dumps(r) for r in m}) == 1: return m[0][0] if len(set(m[0])) == 1 else {"o": m[0]}
        if all(len(set(r)) == 1 for r in m): return {"l": [r[0] for r in m]}
        return {"m": m}

    def effects(self, k, np=False, always=False):
        """everything in a skill (or Noble Phantasm, passive, Craft Essence) that changes damage or NP"""
        out, sel = [], bool(k.get("script", {}).get("SelectAddInfo"))
        td = any("tdTypeChange" in b["type"] for f in k["functions"] for b in f["buffs"])
        for f in k["functions"]:
            if f["funcTargetTeam"] == "enemy": continue   # (only when an enemy has this skill)
            g = TG.get(f["funcTargetType"]); sv = f["svals"][-1]; ft = f["funcType"]; b = f["buffs"][0] if f["buffs"] else None
            o = {"g": g}
            # the conditions
            act = sv.get("ActSelectIndex") if sel else None
            if act is None and sv.get("ActSet"):
                if td: act = sv["ActSet"] - 1   # which card the Noble Phantasm becomes: you choose
                else:
                    self.skip(f, "one of several at random"); continue
            if act is not None: o["alt"] = act
            tv = [[tname(t)] for t in f.get("functvals") or []]
            if f.get("overWriteTvalsList"): tv = [[tname(t) for t in l] for l in f["overWriteTvalsList"]]
            # (several "not"s are all asked for, several traits are one of them)
            if len(tv) > 1 and all(len(x) == 1 and x[0][0] == "!" for x in tv): tv = [[x[0] for x in tv]]
            if tv: o["me"] = tv
            q = [tname(t) for t in f.get("funcquestTvals") or []]
            if q: o["q"] = q
            kind = None
            if ft in ("gainNp", "lossNp"): kind, o["v"] = ("gain+" if ft == "gainNp" else "loss"), self.value(f, "Value", 100, np=np)
            elif ft == "gainNpBuffIndividualSum": kind, o["v"], o["by"] = "count", self.value(f, "Value", 100, np=np), [tname(t) for t in f.get("traitVals") or []]
            elif ft == "gainMultiplyNp": kind, o["v"] = "times", self.value(f, "Value", 10, np=np)
            elif ft == "gainNpFromTargets":
                dep = (sv.get("DependFunc") or {})
                if dep.get("funcType") == "lossNp": kind, o["v"], o["from"] = "take", self.value({"svals": [x["DependFuncVals"] for x in f["svals"]]}, "Value", 100), TG.get(dep["funcTargetType"])
            elif ft == "shortenSkill": kind, o["v"] = "cd", self.value(f, "Value", 1, np=np)
            elif ft in ("gainStar", "lossStar"): kind, o["v"] = "star", self.value(f, "Value", 1, 1 if ft == "gainStar" else -1, np=np)
            elif ft in ("forceInstantDeath", "instantDeath") and g in ("s", "z"): kind = "die"
            elif ft == "moveToLastSubmember": kind = "out"
            elif ft == "transformServant": kind = "form"
            elif ft == "subState" and g and g not in "Ee": kind, o["by"] = "off", [tname(t) for t in f.get("traitVals") or []]
            elif ft.startswith("damageNp"):
                kind, o["v"] = "dmg", self.value(f, "Value", 10, np=np)
                if ft in ("damageNpIndividual", "damageNpStateIndividualFix"):
                    o["se"] = self.value(f, "Correction", 1000, np=np); o["on"] = ["#%d" % sv["Target"]]
                    if ft == "damageNpStateIndividualFix": o["buff"] = 1
                elif ft == "damageNpAndOrCheckIndividuality": o["se"] = self.value(f, "Correction", 1000, np=np); o["on"] = ["#%d" % t for t in sv["AndCheckIndividualityList"]]; o["all"] = 1
                elif ft == "damageNpIndividualSum":
                    o["se"] = self.value(f, "Value2", 1000, np=np); o["each"] = self.value(f, "Correction", 1000, np=np); o["on"] = ["#%d" % t for t in sv["TargetList"]]; o["max"] = sv.get("ParamAddMaxCount") or 0
                    if not sv.get("Target"): o["own"] = 1
            elif b and ft in ("addState", "addStateShort"):
                t = b["type"]
                if t in ("selfturnendFunction", "delayFunction", "entryFunction"):
                    sub = self.later.get(str(sv.get("Value")))
                    if sub is None: self.skip(f, "what it does isn't known"); continue
                    fx = self.effects({"functions": sub}, always=True)
                    # (the skill it sets off is at the level in Value2; the values are kept as one number)
                    lv = sv.get("Value2") or 1
                    for x in fx:
                        if isinstance(x.get("v"), list) and x["v"] and x["k"] != "trait": x["v"] = x["v"][min(lv, len(x["v"])) - 1]
                    if not fx: continue
                    kind, o["fx"] = {"selfturnendFunction": "end", "delayFunction": "after", "entryFunction": "entry"}[t], fx
                elif t.startswith("tdTypeChange"):
                    c = CARD.get(t[len("tdTypeChange"):].lower())
                    if c: kind, o["v"] = "npcard", c
                elif t in BUFF:
                    kind, div, sign = BUFF[t]
                    if kind == "rel":
                        at = b["script"].get("relationId", {}).get("atkSide") or {}
                        if not at: continue
                        o["rel"] = {a: {d: [r["damageRate"] / 1000, r["type"]] for d, r in x.items()} for a, x in at.items()}
                    elif kind == "trait": o["v"] = ["#%d" % sv["Value"]] if sv.get("Value") else []
                    elif kind in ("sleep", "seal"): pass
                    else: o["v"] = self.value(f, "Value", div, sign, np=np)
                    if g in ("E", "e") and kind not in FOE: continue
                    if g not in ("E", "e") and kind in ("def", "res"): continue
                    cs, op = [tname(x) for x in b.get("ckSelfIndv") or []], [tname(x) for x in b.get("ckOpIndv") or []]
                    if kind == "res": cs, op = op or cs, []   # (on an enemy the card is the attacker's, so "the other side's")
                    if cs: o["c"] = cs
                    if op: o["oa" if b["script"].get("checkIndvType") == 1 else "op"] = op
                    w = b["script"].get("INDIVIDUALITIE")
                    if w: o["w"] = tname(w)
                    if b.get("buffGroup"): o["bg"] = b["buffGroup"]
                elif g and g not in "Ee" or t == "reduceHp":
                    # anything else only counts as what it is (a curse on Van Gogh, a burn on an enemy)
                    kind = "is"
                if kind and kind not in ("end", "after", "entry"): o["bt"] = [tname(x) for x in b.get("vals") or []]
                elif kind == "end" and sv.get("Count", -1) > 0: o["n"] = sv["Count"]
                if sv.get("Turn", -1) > 0: o["d"] = sv["Turn"]
                if sv.get("Count", -1) > 0: o["n"] = sv["Count"]
                if sv.get("OnField"): o["fl"] = 1
            if not kind or not g: continue
            o["k"] = kind
            # what isn't sure only counts when it hurts
            bad = kind in HURTS or kind == "off" or (not isinstance(o.get("v"), (list, dict, str)) and (o.get("v") or 0) < 0) or (kind in ("end", "after") and any(x["k"] in HURTS for x in o["fx"]))
            why = "less than 100% chance" if abs(sv.get("Rate", 1000)) < 1000 or 0 < sv.get("UseRate", 1000) < 1000 else next((u for u in UNSURE if u in sv), None) or (b and next((u for u in UNSURE_BUFF if u in (b.get("script") or {})), None))
            if why and not bad and kind != "dmg":
                # (a chance that reaches 100% at some level counts from there)
                if why.startswith("less") or abs(f["svals"][0].get("Rate", 1000)) >= 1000 or kind == "is": self.skip(f, why); continue
            if not why and not bad and not np and abs(f["svals"][0].get("Rate", 1000)) < 1000: o["lv"] = next(i + 1 for i, v in enumerate(f["svals"]) if abs(v.get("Rate", 1000)) >= 1000)
            out.append(o)
        return out

    def skill(self, k):
        o = {"n": k["name"], "cd": k["coolDown"], "fx": self.effects(k)}
        s = k.get("script") or {}
        if s.get("SelectAddInfo"): o["alt"] = [b.get("name") or "Option %d" % (i + 1) for i, b in enumerate(s["SelectAddInfo"][0].get("btn") or [])] or ["Option 1", "Option 2", "Option 3"]
        elif any(f["k"] == "npcard" for f in o["fx"]): o["alt"] = [{"A": "Arts NP", "B": "Buster NP", "Q": "Quick NP"}[f["v"]] for f in o["fx"] if f["k"] == "npcard"]
        tg = {f["funcTargetType"] for f in k["functions"] if f["funcTargetTeam"] != "enemy"}
        if tg & {"ptOne", "ptOneOther"}: o["tg"] = 1   # (slim takes it off again where an effect says so)
        if "ptOneOther" in tg and "ptOne" not in tg: o["ot"] = 1
        if "commandTypeSelfTreasureDevice" in tg: o["td"] = []
        if s.get("NP_HIGHER"): o["np"] = s["NP_HIGHER"][-1]
        if s.get("STAR_HIGHER"): o["st"] = s["STAR_HIGHER"][-1]
        if s.get("HP_PER_LOWER") or s.get("battleStartRemainingTurn"): o["no"] = 1   # can't be used (yet)
        return o

    def np(self, n):
        fx = self.effects(n, True); fl = n.get("effectFlags") or []
        g = n["npGain"]["np"]
        return {"n": n["name"], "c": CARD[n["card"]], "tg": "AoE" if "attackEnemyAll" in fl else "ST" if "attackEnemyOne" in fl else "S", "h": n["npDistribution"] if any(x["k"] == "dmg" for x in fx) else [],
                "g": g[0] if len(set(g)) == 1 else g, "t": [tname(t) for t in n["individuality"]], "fx": fx}

    def nps(self, x):
        """the same versions as tools/gen_atlas.py lists, so the page's choice of version fits"""
        nps = [n for n in x["noblePhantasms"] if n.get("functions")]
        if not nps: return []
        main = [n for n in nps if n.get("npNum", 1) in (1, 2)]
        n = max(main or nps, key=lambda n: (n.get("priority", 0), n["id"])); chain = [n]
        same = [v for v in nps if v.get("npNum", 1) == n.get("npNum", 1) and v["name"].strip() != "???"]
        if any(v.get("strengthStatus") in (1, 2, 99) or (v.get("condQuestId") or 0) >= 90000000 for v in same):
            best = {}
            for v in same:
                k = (v["name"], v.get("rank", ""), v.get("strengthStatus") == 99, (v.get("condQuestId") or 0) >= 90000000)
                if k not in best or (v.get("priority", 0), v["id"]) > (best[k].get("priority", 0), best[k]["id"]): best[k] = v
            c = sorted(best.values(), key=lambda v: (v.get("priority", 0), v["id"]))
            if len(c) > 1 and c[-1]["id"] == n["id"]: chain = c
        out, by = [], {v["id"]: v for v in nps}
        for v in chain:
            o = self.np(v); ids = [i for i in v.get("script", {}).get("tdTypeChangeIDs") or [] if i != v["id"] and i in by]
            if ids: o["by"] = {c["c"]: c for c in (self.np(by[i]) for i in ids)}
            # (UDK-Barghest's and BB Dubai's other one has the same card: it's the one you get by choosing)
            out.append(o)
        return out


def team_data(region="na", only=None):
    M = Maker(region); sv, ce = {}, {}
    for x in read(region, "servants") or []:
        if x["type"] not in ("normal", "heroine") or not x["collectionNo"] or (only and x["collectionNo"] not in only): continue
        M.who = x["name"]
        sk = []
        for num in (1, 2, 3): sk.append([M.skill(k) for k in sorted((k for k in x["skills"] if k["num"] == num), key=lambda k: k.get("priority", 0))])
        ap = {a["num"]: a["skill"] for a in x.get("appendPassive") or []}
        ev = []
        for k in x.get("extraPassive") or []:
            fx = [f for f in M.effects(k) if f["k"] in ("pow", "atk", "gain+", "np") and f.get("q")]
            if fx: ev += fx
        o = {"a": x["attribute"], "c": x["className"], "t": [tname(t) for t in x["traits"]] + ["#%d" % x["id"]], "ti": [t["id"] for t in x["traits"]], "co": x.get("cost") or 0, "sk": sk, "np": M.nps(x),
             "ps": [f for k in x["classPassive"] for f in M.effects(k)], "ap": [M.effects(ap[i]) if i in ap else [] for i in (101, 102)]}
        if ev: o["ev"] = ev
        for k in (k for v in sk for k in v if "td" in k):
            n = max((n for n in x["noblePhantasms"] if n.get("functions")), key=lambda n: (n.get("priority", 0), n["id"])); ids = (n.get("script") or {}).get("tdTypeChangeIDs") or []
            if n["id"] in ids: k["td"] = [len(ids), ids.index(n["id"])]
            else: del k["td"]
        sv[x["collectionNo"]] = o
    for x in read(region, "ces") or []:
        if not x["collectionNo"] or (only and x["collectionNo"] not in only): continue
        M.who = x["name"]; lb = {0: [], 4: []}
        for num in sorted({k["num"] for k in x["skills"]}):
            ks = sorted((k for k in x["skills"] if k["num"] == num), key=lambda k: (k.get("condLimitCount") or 0, k.get("priority", 0)))
            first, last = M.effects(ks[0]), M.effects(ks[-1])
            lb[0] += first if not (ks[0].get("condLimitCount") or 0) else []; lb[4] += last
        if lb[0] or lb[4]: ce[x["collectionNo"]] = [lb[0]] if lb[0] == lb[4] else [lb[0], lb[4]]
    slim(sv, ce, region)
    # the game's own chart of classes, only what isn't 1x ({attacker: {defender: multiplier}}), for the classes that can attack
    with gzip.open(os.path.join(ROOT, "data", "atlas", "class_relation.json.gz")) as f: rel = json.load(f)
    rel = {c: {k: v / 1000 for k, v in rel.get(c, {}).items() if v != 1000} for c in sorted({s["c"] for s in sv.values()})}
    return {"v": 1, "sv": sv, "ce": ce, "rel": rel}, M


def slim(sv, ce, region):
    """numbers of traits become their names, and what no effect asks for goes"""
    ids = {}
    def learn(o):
        if isinstance(o, dict):
            if isinstance(o.get("id"), int) and isinstance(o.get("name"), str): ids[o["id"]] = o["name"]
            for v in o.values(): learn(v)
        elif isinstance(o, list):
            for v in o: learn(v)
    for k in (read(region, "later_skills") or {}).values():
        for f in k:
            learn(f["functvals"]); learn(f["traitVals"])
            for b in f["buffs"]: learn([b["vals"], b["ckSelfIndv"], b["ckOpIndv"]])
    for s in read(region, "servants") or []:
        learn(s["traits"])
        for k in s["skills"] + s["noblePhantasms"] + s["classPassive"]:
            learn(k.get("individuality"))
            for f in k["functions"]:
                learn(f.get("functvals")); learn(f.get("traitVals"))
                for b in f["buffs"]: learn([b["vals"], b["ckSelfIndv"], b["ckOpIndv"]])
    fix = lambda t: (lambda n, i: n + (ids[i] if ids.get(i, "unknown") != "unknown" else "#%d" % i))(t[:t.index("#")], int(t[t.index("#") + 1:])) if "#" in t else t
    every = lambda: (f for s in sv.values() for l in [s["ps"]] + s["ap"] + [s.get("ev", [])] + [k["fx"] for v in s["sk"] for k in v] + [n["fx"] for v in s["np"] for n in [v] + list(v.get("by", {}).values())] for f in l)
    def flat(l):
        for f in l:
            yield f
            if "fx" in f: yield from flat(f["fx"])
    allfx = list(flat(every())) + list(flat(f for c in ce.values() for l in c for f in l))
    asked = set()
    for f in allfx:
        for k in ("op", "oa", "on", "by", "c"):
            if k in f: f[k] = [fix(t) for t in f[k]]; asked |= {t.lstrip("!") for t in f[k]}
        if "me" in f: f["me"] = [[fix(t) for t in l] for l in f["me"]]; asked |= {t.lstrip("!") for l in f["me"] for t in l}
        if "w" in f: f["w"] = fix(f["w"]); asked.add(f["w"].lstrip("!"))
        if f["k"] == "trait": f["v"] = [fix(t) for t in f["v"]]
    for f in allfx:
        if "bt" in f:
            # ("a buff" is every effect that isn't "a debuff", so it isn't written down)
            f["bt"] = [t for t in f["bt"] if t in asked and t != "buffPositiveEffect"]
            if not f["bt"]: del f["bt"]
    for s in sv.values():
        s["t"] = sorted({t for t in map(fix, s["t"]) if t in asked}); del s["ti"]
        for n in s["np"]:
            for v in [n] + list(n.get("by", {}).values()): v["t"] = [t for t in v["t"] if t in asked and not t.startswith("card")]
        drop = lambda l: [f for f in l if not (f["g"] in ("E", "e") and f["k"] in ("loss", "gain+", "cd", "star")) and not (f["k"] in ("is", "trait") and not f.get("bt") and not (f["k"] == "trait" and asked & set(f["v"]))) and not (f["k"] == "off" and not f["by"])]
        s["ps"] = drop(s["ps"]); s["ap"] = [drop(l) for l in s["ap"]]
        for k in [k for v in s["sk"] for k in v] + [x for n in s["np"] for x in [n] + list(n.get("by", {}).values())]: 
            k["fx"] = drop(k["fx"])
            if "tg" in k and any(f["g"] == "o" for f in k["fx"]): del k["tg"]


def text(region): return json.dumps(team_data(region)[0], ensure_ascii=False, separators=(",", ":")).encode()


if __name__ == "__main__":
    a = sys.argv[1:]; region = "jp" if "--region" in a and a[a.index("--region") + 1] == "jp" else "na"; only = {int(x) for x in a if x.isdigit()}
    d, M = team_data(region, only or None)
    if only:
        for no, s in d["sv"].items():
            print("##", no, {k: v for k, v in s.items() if k not in ("sk", "np", "ps", "ap", "ev")})
            for i, v in enumerate(s["sk"]):
                for k in v: print("  S%d" % (i + 1), k["n"], "cd", k["cd"][-1], k.get("alt", "")); [print("      ", f) for f in k["fx"]]
            for n in s["np"]: print("  NP", {k: v for k, v in n.items() if k != "fx"}); [print("      ", f) for f in n["fx"]]
            print("  passives", s["ps"], "\n  appends", s["ap"], "\n  events", len(s.get("ev", [])))
        for no, c in d["ce"].items(): print("CE", no, c)
        for x in M.skipped: print("left out:", *x)
    else:
        import collections
        t = json.dumps(d, ensure_ascii=False, separators=(",", ":")).encode()
        print(region, len(d["sv"]), "servants,", len(d["ce"]), "Craft Essences,", len(t), "bytes,", len(gzip.compress(t)), "compressed")
        for k, n in collections.Counter((b, c) for a, b, c in M.skipped).most_common(40): print("  left out", n, *k)
