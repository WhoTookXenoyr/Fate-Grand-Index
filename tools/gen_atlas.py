"""Builds src/data/atlas_data.js (compact NA servant and Craft Essence catalog) from the Atlas Academy NA exports.

    python3 tools/gen_atlas.py

Reads data/atlas/servants.json and data/atlas/ces.json (or the .json.gz copies kept in the repo):
the Atlas Academy "nice" NA exports of servants and Craft Essences, in English. data/atlas/costumes.json has the
costume names, which the export leaves out (they're in the lore): {servant id: [[battleCharaId, limitCount,
costumeCollectionNo, name, shortName], ...]}, from https://api.atlasacademy.io/nice/NA/servant/<id>?lore=true
(profile.costume) for every servant with a costume; fetch it again when NA adds costumes.
data/atlas/command_codes.json has NA's Command Codes (0.54.0), and the servants' bondGrowth their bond tables.
Run python3 tools/build.py afterwards to put the new data into the page.

    python3 tools/gen_atlas.py --region jp

0.62.0 (the two regions): the same from JP's exports in data/atlas/jp/ (tools/fetch_jp.py), into src/data/atlas_jp.json,
the file the page loads for the JP Chaldea (tools/build.py publishes it as site/data/jp-<hash>.json). Its keys are the
names above without "ATLAS_" (S, C, CC, ...), plus MC, JP's Mystic Codes. JP's exports have English names but Japanese
descriptions: where NA has the same skill, Noble Phantasm, Craft Essence or Command Code (the ids are the game's, the
same in both regions), NA's own name and words are used; for the rest, lines are made from the effects' English names.
"""
import gzip, json, os, re, sys
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ATLAS = os.path.join(ROOT, "data", "atlas")
_open = lambda p: open(p, encoding="utf-8") if os.path.exists(p) else gzip.open(p + ".gz", "rt", encoding="utf-8")
_has = lambda p: os.path.exists(p) or os.path.exists(p + ".gz")
JP_TEXT = re.compile(r"[\u3040-\u30ff\u4e00-\u9fff]")
REGION = sys.argv[sys.argv.index("--region") + 1] if "--region" in sys.argv else "na"
if REGION not in ("na", "jp"): sys.exit("--region is na or jp")
JPR = REGION == "jp"
SRC = os.path.join(ATLAS, "jp") if JPR else ATLAS
if JPR and not _has(os.path.join(SRC, "servants.json")): sys.exit("no JP data in data/atlas/jp/: run tools/fetch_jp.py first")
NA_S = json.load(_open(os.path.join(ATLAS, "servants.json")))
S = json.load(_open(os.path.join(SRC, "servants.json"))) if JPR else NA_S
C = json.load(_open(os.path.join(SRC, "ces.json")))
NA_C = json.load(_open(os.path.join(ATLAS, "ces.json"))) if JPR else C
COSTUMES = json.load(_open(os.path.join(SRC, "costumes.json")))
# 0.90.0: what a servant's page shows beside their kit (tools/fetch_pages.py): voice actor, illustrator, parameters, hits per
# card, Servant Coins from Bond levels and the summons they were on. JP_NAME: every servant's name in Japanese.
PAGES = json.load(_open(os.path.join(SRC, "pages.json"))) if _has(os.path.join(SRC, "pages.json")) else {}
# 0.99.0: the battle sprites there are files for (tools/fetch_sprites.py): {sprite id: [[file, [its looks]], ...]}
_spr = os.path.join(ROOT, "data", "sprites", "index.json")
SPRITES = json.load(open(_spr, encoding="utf-8")) if os.path.exists(_spr) else {}


def sprite(model, lv):
    """"file.look" for a sprite at look lv: that one, else the last one before it, else its first; None when there's no file"""
    have = {l: f for f, ls in SPRITES.get(str(model)) or [] for l in ls}
    if not have: return None
    k = max([l for l in have if l <= lv] or [min(have)])
    return "%s.%d" % (have[k], k)


def sprites(x):
    """(stages 1 to 4, costumes) of a servant: the game changes sprites at ascensions 1 and 3; a costume's look is 11 or up"""
    sm = (x.get("extraAssets") or {}).get("spriteModel") or {}; cg = ((x["extraAssets"].get("charaGraph") or {}).get("costume")) or {}
    of = lambda u: (re.search(r"/Servants/(\d+)/manifest", u or "") or [None, None])[1]
    asc, cos = sm.get("ascension") or {}, sm.get("costume") or {}; cmd = ((x["extraAssets"].get("commands") or {}).get("costume")) or {}
    sp = [sprite(of(asc.get(str(lim)) or asc.get("0")), lv) for lim, lv in ((0, 1), (1, 2), (3, 3), (4, 3))]
    # (a stage whose own file shows nothing keeps the one before it)
    for i in range(1, 4): sp[i] = sp[i] or sp[i - 1]
    for i in (2, 1, 0): sp[i] = sp[i] or sp[i + 1]
    num = lambda k: int((re.search(r"card_servant_(\d+)", cmd.get(k) or "") or [0, 11])[1])
    return sp, [sprite(of(cos.get(k)), num(k)) for k in sorted(cg, key=int)]


JP_NAME = {x["id"]: re.sub(r"\s+", " ", x.get("originalName") or "").strip() for x in (S if JPR else json.load(_open(os.path.join(ATLAS, "jp", "servants.json"))) if _has(os.path.join(ATLAS, "jp", "servants.json")) else [])}
BOND_COINS = [5, 5, 5, 5, 5, 5, 20, 20, 20, 40, 50, 60, 60, 60, 60]  # everyone's, except Mash's
# 0.51.0: servants JP has and NA doesn't yet (data/atlas/upcoming.json, fetched by tools/fetch_upcoming.py): ATLAS_UP
# (none in JP's data: JP has them all)
UP_LIST = json.load(open(os.path.join(ATLAS, "upcoming.json"), encoding="utf-8"))["servants"] if os.path.exists(os.path.join(ATLAS, "upcoming.json")) and not JPR else []
_na_nos = {x["collectionNo"] for x in S if x.get("collectionNo")}
UP_LIST = [u for u in UP_LIST if u["no"] not in _na_nos]  # NA has them now: they're ordinary servants
U = [x for x in json.load(_open(os.path.join(ATLAS, "upcoming_servants.json"))) if x["collectionNo"] in {u["no"] for u in UP_LIST}] if UP_LIST else []
# (only for the servants still to come: once NA has one, NA's costume names win over JP's left in the file)
COSTUMES.update({k: v for k, v in json.load(_open(os.path.join(ATLAS, "upcoming_costumes.json"))).items() if k in {str(x["id"]) for x in U}} if U else {})
BASE = "https://static.atlasacademy.io/JP/" if JPR else "https://static.atlasacademy.io/NA/"
# 0.62.0: NA's own names and words, by the game's ids, for JP's data
NA_SK, NA_SKN, NA_NP, NA_NPN, NA_SVN = {}, {}, {}, {}, {}
for _x in NA_S:
    if _x.get("collectionNo"): NA_SVN[_x["id"]] = _x["name"]
    for _k in _x["skills"] + _x.get("classPassive", []) + [a["skill"] for a in _x.get("appendPassive") or []]:
        if _k.get("detail") and _k.get("name", "").strip() not in ("", "???"): NA_SK[_k["id"]] = _k["detail"]; NA_SKN[_k["id"]] = _k["name"]
    for _n in _x.get("noblePhantasms") or []:
        if _n.get("detail") and _n.get("name", "").strip() not in ("", "???"): NA_NP[_n["id"]] = _n["detail"]; NA_NPN[_n["id"]] = (_n["name"], _n.get("ruby") or "")
NA_CE = {c["id"]: c for c in NA_C} if JPR else {}
NA_BUFF, NA_NPT = {}, {}
if JPR:
    def _walk_na(o):
        if isinstance(o, dict):
            for _b in o.get("buffs") or []:
                if isinstance(_b, dict) and _b.get("id") and _b.get("name"): NA_BUFF.setdefault(_b["id"], _b["name"].strip())
            for _v in o.values():
                if isinstance(_v, (dict, list)): _walk_na(_v)
        elif isinstance(o, list):
            for _v in o: _walk_na(_v)
    _walk_na(NA_S); _walk_na(NA_C)
    for _x in NA_S:
        for _n in _x.get("noblePhantasms") or []: NA_NPT[_n["id"]] = _n.get("type") or ""
# a JP-only buff Atlas hasn't named in English yet: its type, in words ("downDefenceCriticaldamage" → "Down defence criticaldamage")
def words(s): return re.sub(r"([a-z])([A-Z])", r"\1 \2", s or "").capitalize()
BUFF_EN = {"downDefenceCriticaldamage": "Critical Damage Resist Down", "upCommandall": "Card Up", "downDefence": "DEF Down", "upDefence": "DEF Up",
           "delayFunction": "Delayed effect", "upDamageIndividuality": "Special Attack", "upDamageIndividualityActiveonly": "Special Attack",
           "downTolerance": "Debuff Resist Down", "upTolerance": "Debuff Resist Up", "functionedFunction": "Triggered effect", "upGrantInstantdeath": "Death Chance Up",
           "upDefenceNpdamage": "NP Damage Taken Down", "downDefenceNpdamage": "NP Damage Taken Up", "multiGutsBeforeFunction": "Effect on Guts",
           "gutsBeforeFunction": "Effect on Guts", "lastSelfturnprogressFunction": "Effect at the end of the turn", "selfturnendFunction": "Effect at the end of the turn",
           "attackAfterFunction": "Effect after attacking", "attackAfterFunctionMainOnly": "Effect after attacking", "attackBeforeFunction": "Effect before attacking",
           "addIndividuality": "Trait added", "treasureDevicePostAfterFunction": "Effect after the NP", "treasureDeviceAfterFunction": "Effect after the NP",
           "treasureDeviceBeforeFunction": "Effect before the NP", "deadFunction": "Effect on defeat", "entryFunction": "Effect on entry", "damageFunction": "Effect on taking damage",
           "upNpdamage": "NP Strength Up", "upCriticaldamage": "Critical Strength Up", "upAtk": "ATK Up", "downAtk": "ATK Down", "upDropnp": "NP Gain Up",
           "upCriticalpoint": "C. Star Drop Rate Up", "upStarweight": "C. Star Gather Rate Up", "upGrantstate": "Buff Success Rate Up", "upChagetd": "Overcharge Up"}
def buff_name(b):
    n = (b.get("name") or "").replace("\n", " ").strip()
    if JPR and (not n or JP_TEXT.search(n)): n = NA_BUFF.get(b.get("id")) or BUFF_EN.get(b.get("type")) or words(b.get("type"))
    return n
# Names Atlas Academy hasn't put into English yet (the newest servants' skills, the Grand Score's signs, new
# materials): looked up among the names it has, Japanese to English ("対魔力 A" → "Magic Resistance A", so a new
# servant's "対魔力 B" reads "Magic Resistance B"), NA's own where NA has the thing, and a few of the game's patterns
# ("…（剣）" → "… (Saber)"). What can't be put into English stays as the game has it.
TM = {}
RANK_RX = re.compile(r"^(.*?\S)(\s+(?:EX|[A-E](?:[+\-]{1,3})?(?:[～~][A-E][+\-]*)?|\?+))$")
def _tm_add(jp, en):
    if not jp or not en or JP_TEXT.search(en) or not JP_TEXT.search(jp): return
    jp, en = jp.replace("\xa0", " ").strip(), en.replace("\xa0", " ").strip()
    TM.setdefault(jp, en)
    a, b = RANK_RX.match(jp), RANK_RX.match(en)
    if a and b and a.group(2).strip() == b.group(2).strip(): TM.setdefault(a.group(1), b.group(1))
if JPR:
    def _tm_walk(o):
        if isinstance(o, dict):
            if isinstance(o.get("originalName"), str) and isinstance(o.get("name"), str):
                # (NA's own name first, where NA has the very thing)
                na = NA_SKN.get(o.get("id")) if "coolDown" in o else NA_NPN.get(o.get("id"), [None])[0] if "npDistribution" in o else NA_BUFF.get(o.get("id")) if "vals" in o or "tvals" in o else None
                _tm_add(o["originalName"], na or o["name"])
            for v in o.values():
                if isinstance(v, (dict, list)): _tm_walk(v)
        elif isinstance(o, list):
            for v in o: _tm_walk(v)
    _tm_walk(S); _tm_walk(C)
KANA_CLS = {"セイバー": "Saber", "アーチャー": "Archer", "ランサー": "Lancer", "ライダー": "Rider", "キャスター": "Caster", "アサシン": "Assassin", "バーサーカー": "Berserker",
            "エクストラⅠ": "Extra I", "エクストラⅡ": "Extra II", "エクストラI": "Extra I", "エクストラII": "Extra II", "エクストラ": "Extra"}
KAN_CLS = {"剣": "Saber", "弓": "Archer", "槍": "Lancer", "騎": "Rider", "術": "Caster", "殺": "Assassin", "狂": "Berserker", "盾": "Shielder"}
TM_X = {"マスタースキルチャージ速度アップ": "Master Skill Charge Speed Up", "星冠の結晶": "Stellar Crown Crystal", "守勢の構え": "Defensive Stance"}
CHAIN_JP = {"クイック": "Quick", "アーツ": "Arts", "バスター": "Buster", "マイティ": "Mighty"}
def en_name(s):
    if not JPR or not isinstance(s, str) or not JP_TEXT.search(s): return s
    s0 = s.replace("\xa0", " ").strip()
    if s0 in TM: return TM[s0]
    if s0 in TM_X: return TM_X[s0]
    m = RANK_RX.match(s0)
    if m and not JP_TEXT.search(en_name(m.group(1))): return en_name(m.group(1)) + m.group(2)
    m = re.match(r"^(.+)（(.)）$", s0)
    if m and m.group(2) in KAN_CLS and not JP_TEXT.search(en_name(m.group(1))): return "%s (%s)" % (en_name(m.group(1)), KAN_CLS[m.group(2)])
    m = re.match(r"^(.+)〔(.+)〕$", s0)
    if m and m.group(2) in KANA_CLS and not JP_TEXT.search(en_name(m.group(1))): return "%s (%s)" % (en_name(m.group(1)), KANA_CLS[m.group(2)])
    m = re.match(r"^(Quick|Arts|Buster|Extra Attack)カード性能アップ$", s0)
    if m: return m.group(1) + " Card Effectiveness Up"
    m = re.match(r"^(クイック|アーツ|バスター|マイティ)チェイン成立時発動効果$", s0)
    if m: return CHAIN_JP[m.group(1)] + " Chain Bonus"
    return s
# NP types (JP's are in Japanese): the common ones, and "対X宝具" as "Anti-X"
NPT_EN = {"対人宝具": "Anti-Unit", "対軍宝具": "Anti-Army", "対城宝具": "Anti-Fortress", "対界宝具": "Anti-World", "結界宝具": "Barrier", "対神宝具": "Anti-Divine",
          "対人理宝具": "Anti-Humanity", "対悪宝具": "Anti-Evil", "対国宝具": "Anti-Country", "対星宝具": "Anti-Planet", "対山宝具": "Anti-Mountain", "対魔宝具": "Anti-Magic",
          "対竜宝具": "Anti-Dragon", "対都市宝具": "Anti-City", "対己宝具": "Anti-Self", "対心宝具": "Anti-Heart", "対獣宝具": "Anti-Beast", "対英霊宝具": "Anti-Heroic Spirit"}
NA_ITEM = {}
if JPR:
    for _x in NA_S:
        for _key in ("ascensionMaterials", "skillMaterials", "appendSkillMaterials"):
            for _lv in (_x.get(_key) or {}).values():
                for _it in (_lv or {}).get("items", []): NA_ITEM[_it["item"]["id"]] = _it["item"]["name"]
def p(url): return url[len(BASE):] if url and url.startswith(BASE) else url

CLS = {"saber": "Saber", "archer": "Archer", "lancer": "Lancer", "rider": "Rider", "caster": "Caster", "assassin": "Assassin", "berserker": "Berserker",
       "shielder": "Shielder", "ruler": "Ruler", "avenger": "Avenger", "moonCancer": "Moon Cancer", "alterEgo": "Alter Ego", "foreigner": "Foreigner",
       "pretender": "Pretender", "beast": "Beast", "beastEresh": "Beast"}
ATTR = {"human": "Man", "earth": "Earth", "sky": "Sky", "star": "Star", "beast": "Beast"}
CARD = {"1": "A", "2": "B", "3": "Q", "arts": "A", "buster": "B", "quick": "Q"}
CARDN = {"A": "Arts", "B": "Buster", "Q": "Quick"}
TRAIT = {"genderMale": "Male", "genderFemale": "Female", "humanoid": "Humanoid", "hominidaeServant": "Hominidae Servant", "divine": "Divine", "divineSpirit": "Divine Spirit",
         "dragon": "Dragon", "king": "King", "riding": "Riding", "arthur": "Arthur", "saberface": "Artoria Face", "knightsOfTheRound": "Round Table Knight", "roman": "Roman",
         "greekMythologyMales": "Greek Mythology Male", "fae": "Fae", "threatToHumanity": "Threat to Humanity", "demonic": "Demonic", "demonicBeastServant": "Demonic Beast Servant",
         "oni": "Oni", "wildbeast": "Wild Beast", "havingAnimalsCharacteristics": "Animal Characteristics Servant", "giant": "Giant", "superGiant": "Super Large",
         "mechanical": "Mechanical", "levitating": "Levitating Servant", "livingHuman": "Living Human", "childServant": "Children Servants",
         "summerModeServant": "Summer Mode Servant", "brynhildsBeloved": "Brynhildr's Beloved", "weakToEnumaElish": "Weak to Enuma Elish",
         "feminineLookingServant": "Feminine Looking", "hasGoddessMetamorphosis": "Goddess Servant", "existenceOutsideTheDomain": "Existence Outside the Domain",
         "genji": "Genji", "associatedToTheArgo": "Argonaut", "lamia": "Lamia", "fairyTaleServant": "Fairy Tale Servant", "valkyrie": "Valkyrie", "shinsengumiServant": "Shinsengumi",
         "groupServant": "Group Servant", "canFlyInSpace": "Can Fly in Space", "illya": "Illya", "nobunaga": "Nobunaga", "sakuraSeries": "Sakura Series", "FSNServant": "FSN Servant",
         "demonBeast": "Demonic Beast", "dragonSlayer": "Dragon Slayer", "moon": "Moon", "bunnyServant": "Bunny", "yuMeiren": "Yu Meiren", "shuten": "Shuten", "ryozanpaku": "Ryozanpaku",
         "genderUnknown": None, "standardClassServant": "Seven Knights Servant"}
ORD = {"alignmentLawful": "Lawful", "alignmentNeutral": "Neutral", "alignmentChaotic": "Chaotic"}
MOR = {"alignmentGood": "Good", "alignmentBalanced": "Balanced", "alignmentEvil": "Evil", "alignmentSummer": "Summer", "alignmentMadness": "Madness", "alignmentBride": "Bride"}
# NA gives a few servants the same name as another one of the same class (or a name the game shows differently)
NAME_FIX = {417: "Space Ereshkigal", 220: "BB (Summer)", 424: "Kishinami Hakuno (Male)", 425: "Kishinami Hakuno (Female)"}
# the game shows Nero (Bride) as Chaotic Bride, but there is no trait for "Bride" in the data
MORAL_FIX = {90: ["Bride"]}
def all_traits(x):
    # traits that change with ascension (Kuonji Alice, Aesc, Hibiki & Chikagi...) only appear per ascension, so all ascensions count
    tr = [t["name"] for t in x["traits"]]
    asc = ((x.get("ascensionAdd") or {}).get("individuality") or {}).get("ascension") or {}
    for k in sorted(asc, key=int):
        if int(k) <= 4:
            for t in asc[k]:
                if t["name"] not in tr: tr.append(t["name"])
    return tr

# (Bond CEs say "[servantName 2800300]" where the game puts the servant's name)
SVT_NAME = {str(x["id"]): x["name"] for x in S}; SVT_NAME.update({str(k): v for k, v in NA_SVN.items()})
def clean(t):
    t = (t or "").replace("\u3000", " ")
    t = re.sub(r"\[servantName (\d+)\]", lambda m: SVT_NAME.get(m.group(1), "this servant"), t)
    t = re.sub(r"\s*▲", "", t)
    t = re.sub(r"\[/?[a-z]\]", "", t)
    t = re.sub(r"\s+\)", ")", t)
    return re.sub(r"\s+", " ", t).strip()
VERB = r"(?:increase|decrease|apply|inflict|gain|restore|remove|deal|grant|reduce|charge|recover|chance|low chance|high chance|normal chance|change|drain|absorb|nullify|seal|lose|activate|cure|prevent|reveal|turn|extend|shorten|cause|transform|summon|convert|sacrifice|greatly|slightly|significantly|considerably|massively|moderately|tremendously|immensely|consume|set|grants?|heal|revive|draw|swap|copy|reset|deplete|spend|place|make|become|tremendous|absorbs?)"
TGT = re.compile(r"\b(?:to|for|on) (?:yourself|your|all|one|a single|a|an|each|every|other|allies|enemies|party)\b", re.I)
def mask(t):
    # & and + inside "quotes", <notes> and [names] belong to that phrase, so they are hidden while splitting
    out, depth, q = [], 0, False
    for ch in t:
        if ch == '"': q = not q
        elif ch in "<[(": depth += 1
        elif ch in ">])": depth = max(0, depth - 1)
        out.append({"&": "\x01", "+": "\x02"}.get(ch, ch) if (q or depth) else ch)
    return "".join(out)
unmask = lambda t: t.replace("\x01", "&").replace("\x02", "+")
class Suf:
    def __init__(self, start, text): self._s, self._t = start, text
    def start(self): return self._s
    def group(self, i): return self._t
def blank(t):
    out, depth, q = [], 0, False
    for ch in t:
        inside = q or depth
        if ch == '"': q = not q
        elif ch in "<[(": depth += 1
        elif ch in ">])": depth = max(0, depth - 1)
        out.append("\x03" if (inside or ch in '"<[(') else ch)
    return "".join(out)
def suffix_at(g):
    # the target phrase at the end ("for yourself", "to all enemies"), never one inside quotes or brackets
    bl, best = blank(g), None
    for m in re.finditer(r"\s(?:for|to|on) (?:yourself|your|all|one|a single|a|an|each|the|every|other|allies|enemies|party)\b", bl, re.I):
        best = m
    if not best: return None
    return Suf(best.start(), g[best.start() + 1:])
# JP's descriptions are in Japanese: an upcoming servant's lines are made from its effects' English names instead
TGT_EN = {"self": "Self", "ptAll": "Party", "ptOne": "One ally", "ptOther": "Allies (not self)", "ptOtherFull": "Allies (not self)", "enemy": "One enemy",
          "enemyAll": "All enemies", "ptselectOneSub": "One ally", "ptFull": "Party", "enemyOther": "Other enemies"}
EVENT_EN = {"eventDropUp": "Event item drops up", "eventDropRateUp": "Event item drop chance up", "eventPointUp": "Event points up",
            "eventPointRateUp": "Event point chance up", "eventFortificationPointUp": "Event fortification points up", "friendPointUp": "Friend Points up",
            "friendPointUpDuplicate": "Friend Points up", "expUp": "Master EXP up", "qpUp": "QP up", "qpDropUp": "QP drops up", "servantFriendshipUp": "Bond points up",
            "userEquipExpUp": "Mystic Code EXP up"}
def lines_en(k, np=False, vals=False):
    out = []
    for f in k.get("functions") or []:
        ft0 = f.get("funcType") or ""
        if vals and ft0 in EVENT_EN:
            # (a Craft Essence's event bonus: "Event item drops up 2" or "+50%")
            # (the extra drops' count for drops; the other bonuses' numbers are read differently by each event, so just the name)
            sv = (f.get("svals") or [{}])[0]; v = sv.get("AddCount") or sv.get("Value") or 0 if ft0 == "eventDropUp" else 0
            line = EVENT_EN[ft0] + (" +%s" % num(v, 1) if v else "")
            if line not in out: out.append(line)
            continue
        if f.get("funcType") in ("none", "subFieldBuff", "displayBuffstring") or (f.get("funcType") or "").startswith("event"): continue
        b = (f.get("buffs") or [{}])[0]
        if b.get("type") in SKIP_BUFF and b.get("type") != "upHate": continue  # (0.86.0: Target Focus is told)
        n = (buff_name(b) if b.get("type") else "") or (f.get("funcPopupText") or "").replace("\n", " ").strip()
        ft = f.get("funcType") or ""
        if ft.startswith("damageNp") and not f.get("buffs"): n = "Deals damage"
        if ft == "hastenNpturn" and not (f.get("funcTargetType") or "").startswith("enemy"): continue
        if ft in ("addState", "addStateShort", "addFieldChangeToField") and not b.get("name"): continue
        if ft in FUNC_EN and not f.get("buffs"): n = FUNC_EN[ft]
        if not n or JP_TEXT.search(n): n = FUNC_EN.get(ft) or re.sub(r"([a-z])([A-Z])", r"\1 \2", ft).capitalize()
        n = {"Up hate": "Target Focus Up", "To field change field": "Field change", "Overwrite svt card type": "Command Card types change", "Selfturnstart function": "Triggers Each Turn"}.get(n, n)
        if n.lower() in ("add state", "add state short", "add field change to field"): continue
        sv = (f.get("svals") or [{}])[0]
        rest = [x for x in (("%d turn%s" % (sv["Turn"], "s" * (sv["Turn"] != 1))) if sv.get("Turn", -1) > 0 else "",
                            ("%d time%s" % (sv["Count"], "s" * (sv["Count"] != 1))) if sv.get("Count", -1) > 0 else "") if x]
        amt = ""
        if vals:
            kind, div, unit = unit_of(f)
            v = sv.get("Rate" if kind == "rate" else "Value") if kind else None
            if v: amt = " %s%s" % (num(v, div), unit if unit == "%" else " " + unit if unit else "")
        line = "%s: %s%s%s" % (TGT_EN.get(f.get("funcTargetType"), "Effect"), n, amt, " (" + ", ".join(rest) + ")" if rest else "")
        if line not in out: out.append(line)
    return (out, []) if np else out
JP_TEXT = re.compile(r"[\u3040-\u30ff\u4e00-\u9fff]")
NA_LINES = {}
for _x in NA_S:
    for _k in _x["skills"] + _x.get("classPassive", []) + [a["skill"] for a in _x.get("appendPassive") or []]:
        if _k.get("name") and _k["name"].strip() != "???" and _k.get("detail") and _k["name"] not in NA_LINES: NA_LINES[_k["name"]] = _k["detail"]
FUNC_EN = {"gainNp": "NP charge", "gainStar": "Gain critical stars", "lossStar": "Lose critical stars", "hastenNpturn": "Charge gauge up", "delayNpturn": "Charge gauge down",
           "subState": "Remove effects", "damageNp": "Deals damage", "damageNpIndividual": "Deals damage", "damageNpPierce": "Deals damage (ignores Defense)",
           "gainHp": "Restore HP", "lossNp": "NP down", "shortenSkill": "Cooldowns down", "cardReset": "Shuffle cards", "gainNpTargetSum": "NP charge", "transformServant": "Transforms"}
def lines_of(k, np=False):
    d = k.get("detail") or ""
    if not JP_TEXT.search(d): return lines(d, np)
    # the same skill as an NA servant's: NA's wording; otherwise lines from its effects' English names
    # (0.62.0: by the game's id first, the very same skill or Noble Phantasm)
    if np and k.get("id") in NA_NP: return lines(NA_NP[k["id"]], True)
    if not np and k.get("id") in NA_SK: return lines(NA_SK[k["id"]])
    if not np and k.get("name") in NA_LINES: return lines(NA_LINES[k["name"]])
    return lines_en(k, np)
def lines(detail, np=False):
    d = mask(clean(detail))
    if not d: return ([], []) if np else []
    out, oc = [], []
    for g in re.split(r"\s\+\s", d):
        g = g.strip()
        if not g: continue
        m = suffix_at(g); suf = ""
        if m and "&" in g[:m.start()]: suf, g = m.group(1).strip(), g[:m.start()].strip()
        parts = re.split(r"\s&\s(?=" + VERB + r"\b)", g, flags=re.I)
        for x in parts:
            x = unmask(x.strip(" &"))
            if not x: continue
            line = x + (" " + unmask(suf) if suf and not TGT.search(re.sub(r'"[^"]*"|<[^>]*>|\[[^\]]*\]', "", x)) else "")
            line = line[0].upper() + line[1:]
            is_oc = re.search(r"<[^>]*overcharge[^>]*>", line, re.I)
            line = re.sub(r"\s*<[^>]*(?:increases|grows) with overcharge[^>]*>", "", line, flags=re.I).strip()
            (oc if np and is_oc else out).append(line)
    return (out, oc) if np else out

# ---------- numbers ----------
RAW_BUFF = {"regainHp", "addMaxhp", "subMaxhp", "reduceHp", "upFuncHpReduce", "downFuncHpReduce", "subSelfdamage", "addDamage", "addSelfdamage", "guts", "regainStar",
            "upChagetd", "multiattack", "changeCommandCardType", "gutsBeforeFunction"}
NP100_BUFF = {"regainNp"}
SKIP_BUFF = {"addIndividuality", "fieldIndividuality", "upHate", "upHateToGrantState", "subIndividuality", "overwriteClassRelation", "tdTypeChange", "tdTypeChangeArts", "tdTypeChangeBuster", "tdTypeChangeQuick"}
NP100_FUNC = {"gainNp", "lossNp", "gainNpBuffIndividualSum", "gainNpIndividualSum", "gainNpFromTargets", "gainMultiplyNp", "lossMultiplyNp"}
RAW_FUNC = {"gainStar", "lossStar", "gainHp", "lossHp", "lossHpSafe", "delayNpturn", "shortenSkill", "extendSkill", "gainHpFromTargets", "absorbNpturn"}
LABEL = {"gainNp": "NP Charge", "lossNp": "NP Drain", "gainStar": "C. Stars", "lossStar": "C. Stars lost", "gainHp": "HP Recovery", "gainHpPer": "HP Recovery", "lossHp": "HP Loss", "lossHpSafe": "HP Loss",
         "hastenNpturn": "Charge", "delayNpturn": "Charge drain", "shortenSkill": "Cooldown", "instantDeath": "Death chance", "gainNpBuffIndividualSum": "NP Charge", "gainNpIndividualSum": "NP Charge"}
BLABEL = {"regainNp": "NP per turn", "regainStar": "C. Stars per turn", "regainHp": "HP per turn", "guts": "Guts HP", "upChagetd": "Overcharge", "multiattack": "Hit count", "reduceHp": None}
def unit_of(f):
    ft, b = f["funcType"], (f["buffs"][0]["type"] if f["buffs"] else "")
    if ft.startswith("damageNp"): return "dmg", 10, "%"
    if b in SKIP_BUFF or b.endswith("Function") or b in ("delayFunction", "damageFunction", "deadFunction", "selfturnendFunction", "attackAfterFunction", "attackBeforeFunction", "commandattackAfterFunction", "commandattackBeforeFunction", "gutsFunction", "entryFunction", "commandattackAfterFunctionMainOnly"):
        return None, 0, ""
    if b:
        if b in RAW_BUFF:
            u = "stars" if b == "regainStar" else ("" if b in ("upChagetd", "multiattack", "changeCommandCardType") else "HP" if b in ("regainHp", "addMaxhp", "subMaxhp", "guts") else "damage")
            return "v", 1, u
        if b in NP100_BUFF: return "v", 100, "%"
        if b == "gutsRatio": return "v", 10, "%"
        return "v", 10, "%"
    if ft in NP100_FUNC: return "v", 100, "%"
    if ft in RAW_FUNC: return "v", 1, ("stars" if "Star" in ft else "HP" if "Hp" in ft else "")
    if ft == "gainHpPer": return "v", 10, "%"
    if ft == "instantDeath": return "rate", 10, "%"
    if ft == "hastenNpturn": return None, 0, ""
    return None, 0, ""
def label_of(f):
    ft, b = f["funcType"], (f["buffs"][0] if f["buffs"] else None)
    if b and BLABEL.get(b["type"]): return BLABEL[b["type"]]
    t = (f.get("funcPopupText") or "").replace("\n", " ").strip()
    if ft in LABEL: return LABEL[ft]
    # (JP's popup words are in Japanese: the buff's English name instead)
    if t and t != "None" and not JP_TEXT.search(t): return re.sub(r"\s+", " ", t)
    if b: return buff_name(b)
    if ft.startswith("damageNp"): return "Damage"
    return words(ft) if JP_TEXT.search(t) else ft
def num(v, div):
    x = v / div
    return int(x) if abs(x - round(x)) < 1e-9 else round(x, 2)
# 0.62.0: what one of JP's own skills does, in NA's wording, made from its effects (a Craft Essence's, a Command Code's or
# a Command Spell's; JP's descriptions are in Japanese), so what reads NA's words ("Increase NP Strength by 10%", "Begin
# the battle with NP Gauge at 50%": the NP calculator, the Battle simulator, the Craft Essence picks) reads these too
EN_STAT = {"upAtk": "ATK", "upNpdamage": "NP Strength", "upCriticaldamage": "Critical Strength", "upDropnp": "NP Gain", "upCriticalpoint": "C. Star Drop Rate",
           "upStarweight": "C. Star Gather Rate", "upDefence": "DEF", "upGrantstate": "Buff Success Rate", "upTolerance": "Debuff Resist",
           "upToleranceSubstate": "Buff Removal Resist", "upGivegainHp": "HP Recovery", "upGainHp": "HP Recovery", "upResistInstantdeath": "Death Resist",
           "upNonresistInstantdeath": "Death Resist", "upDamage": "Special Attack", "upDamageIndividuality": "Special Attack", "upDamageIndividualityActiveonly": "Special Attack"}
EN_WHO = {"self": "", "ptAll": " for all allies", "ptFull": " for all allies", "ptOne": " for one ally", "ptOther": " for all allies (excluding yourself)",
          "ptOtherFull": " for all allies (excluding yourself)", "enemy": " for one enemy", "enemyAll": " for all enemies", "enemyFull": " for all enemies"}
CARD_W = {"cardBuster": "Buster", "cardArts": "Arts", "cardQuick": "Quick"}
def en_trait(name):
    if name in CLS_T: return CLS_T[name]
    if TRAIT.get(name): return TRAIT[name]
    for d in (ATTR, ORD, MOR):
        for k, v in d.items():
            if name in (k, "attribute" + k[:1].upper() + k[1:]): return v
    return re.sub(r"([a-z])([A-Z])", r"\1 \2", name or "").capitalize()
def en_sentence(k):
    parts = []
    for f in k.get("functions") or []:
        ft = f.get("funcType") or ""; bs = f.get("buffs") or []; b = bs[0] if bs else None
        sv = (f.get("svals") or [{}])[0]; who = EN_WHO.get(f.get("funcTargetType"), "")
        rest = [x for x in (("%d turn%s" % (sv["Turn"], "s" * (sv["Turn"] != 1))) if sv.get("Turn", -1) > 0 else "",
                            ("%d time%s" % (sv["Count"], "s" * (sv["Count"] != 1))) if sv.get("Count", -1) > 0 else "") if x]
        tail = " (" + ", ".join(rest) + ")" if rest else ""
        if ft in EVENT_EN: parts.append("[Event Only] " + EVENT_EN[ft]); continue
        if ft.startswith("event") or ft in ("none", "subFieldBuff"): continue
        v = sv.get("Value") or 0
        if not b:
            if ft == "gainNp": parts.append("Begin the battle with NP Gauge at %s%%" % num(v, 100) if not who else "Charge NP Gauge by %s%%%s" % (num(v, 100), who))
            elif ft == "gainStar": parts.append("Gain %s C. Stars" % num(v, 1))
            elif ft == "gainHp": parts.append("Restore %s HP%s" % (num(v, 1), who))
            elif ft in FUNC_EN: parts.append(FUNC_EN[ft] + who)
            continue
        bt = b.get("type") or ""
        if bt in SKIP_BUFF: continue
        cards = [CARD_W[q["name"]] for q in b.get("ckSelfIndv") or [] if q.get("name") in CARD_W]
        cls = [CLS_T[q["name"]] for q in b.get("ckSelfIndv") or [] if q.get("name") in CLS_T]
        own = [en_trait(q["name"]) for q in b.get("ckSelfIndv") or [] if q.get("name") and q["name"] not in CARD_W and q["name"] not in CLS_T]
        opp = [en_trait(q["name"]) for q in b.get("ckOpIndv") or [] if q.get("name") and q["name"] not in CARD_W]
        cond = (" if equipped by [%s] class" % "/".join(cls) if cls else "") + (" only if [%s]" % "/".join(own) if own else "") + (" against [%s] enemies" % "/".join(opp) if opp else "")
        if bt in EN_STAT or bt == "upCommandall":
            stat = "%s Card effectiveness" % " & ".join(cards) if bt == "upCommandall" and cards else "Card effectiveness" if bt == "upCommandall" else EN_STAT[bt]
            parts.append("Increase %s by %s%%%s%s%s" % (stat, num(v, 10), who, cond, tail))
        elif bt == "regainNp": parts.append("Charge NP Gauge by %s%% each turn%s%s" % (num(v, 100), who, cond))
        elif bt == "regainStar": parts.append("Gain %s C. Stars each turn%s" % (num(v, 1), cond))
        elif bt == "regainHp": parts.append("Restore %s HP each turn%s%s%s" % (num(v, 1), who, cond, tail))
        elif bt == "addDamage": parts.append("Damage Plus %s%s%s" % (num(v, 1), cond, tail))
        elif bt == "guts": parts.append("Apply Guts (%s HP)%s%s" % (num(v, 1), who, tail))
        else:
            parts.append("Apply %s%s%s%s" % (buff_name(b) or words(bt), who, cond, tail))
    return " & ".join(dict.fromkeys(parts)) or "No effect"
# 0.85.0 (the skill table, as the wiki has it): the icon the game shows for a value, at the end of its row. An effect that
# gives no status has no icon in the data, so those get the page's own (ICON_LIST in src/app/11-skill-icons.js)
FUNC_IC = {"gainNp": "NpCharge", "gainNpBuffIndividualSum": "NpCharge", "gainNpIndividualSum": "NpCharge", "gainNpTargetSum": "NpCharge", "gainNpFromTargets": "NpCharge", "gainMultiplyNp": "NpMultiplyUpEffect",
           "lossNp": "NpChargeDrain", "lossMultiplyNp": "NpChargeDrain", "delayNpturn": "NpChargeDrain", "absorbNpturn": "NpChargeDrain", "gainStar": "GainStars", "lossStar": "Losestars",
           "gainHp": "Hpregen", "gainHpPer": "Hpregen", "gainHpFromTargets": "Hpregen", "lossHp": "HpDrainEffect", "lossHpSafe": "HpDrainEffect", "shortenSkill": "Skillreloading", "instantDeath": "Instapowerup"}
def row_icon(f):
    b = f["buffs"][0] if f["buffs"] else {}
    return icon_key(b.get("icon")) or FUNC_IC.get(f["funcType"]) or icon_key(f.get("funcPopupIcon"))
def skill_vals(k):
    rows, seen = [], set()
    for f in k["functions"]:
        sv = f.get("svals") or []
        if len(sv) < 10: continue
        kind, div, unit = unit_of(f)
        if not kind: continue
        key = "Rate" if kind == "rate" else "Value"
        a, b = sv[0].get(key), sv[9].get(key)
        if a is None or b is None or (a == 0 and b == 0): continue
        lab, ic = label_of(f), row_icon(f)
        tail = [ic] if ic else []
        if kind == "v" and sv[0].get("Rate", 1000) < 1000 and sv[0].get("Rate") == sv[9].get("Rate") and sv[0].get("Rate", 0) > 0:
            lab += f" ({num(sv[0]['Rate'], 10)}% chance)"
        if kind == "v" and sv[0].get("Rate") != sv[9].get("Rate") and sv[0].get("Value") == sv[9].get("Value"):
            ra, rb = sv[0].get("Rate"), sv[9].get("Rate")
            if ra and rb: rows.append([lab + " chance", num(ra, 10), num(rb, 10), "%"] + tail)
        sig = (lab, a, b)
        if sig in seen: continue
        seen.add(sig)
        rows.append([lab, num(a, div), num(b, div), unit] + tail)
    return rows[:12]
# 0.24.0: what a skill does to NP damage, for the damage calculator's supports: [kind, target, cards, 10 values, (whose
# traits it needs)]. Kinds: a ATK, c card, n NP Strength, p special attack, d enemy DEF down, r enemy card resistance
# down, f Damage Plus. Targets: s self, o one ally, a all allies, x allies but the user, e the enemy. Cards: "" (all) or
# some of "QAB". The trait it needs: "@Sky" an attribute, "#Saber" a class, "%Female" a gender, "&Evil" an alignment, else the trait's name;
# "+" in front: the attacker needs it (who the skill picks among your allies), "-": the enemy does; "?hp", "?pick",
# "?field", "?stack", "?cond": it only works some of the time (low HP, a choice, some quests, stacking, a condition).
BUFF_K = {"upAtk": "a", "upCommandall": "c", "upNpdamage": "n", "upDamage": "p", "upDamageIndividuality": "p", "downDefence": "d", "downDefencecommandall": "r", "addDamage": "f"}
TGT_K = {"self": "s", "ptOne": "o", "ptAll": "a", "ptFull": "a", "ptOther": "x", "ptOtherFull": "x", "ptOneOther": "x", "enemy": "e", "enemyAll": "e", "enemyFull": "e"}
CARD_T = {"cardQuick": "Q", "cardArts": "A", "cardBuster": "B"}
CLS_T = {"class" + k[:1].upper() + k[1:]: v for k, v in CLS.items()}
def trait_key(name):
    if name.startswith("attribute"): return "@" + ATTR.get(name[9:].lower(), name[9:])
    if name in CLS_T: return "#" + CLS_T[name]
    if name.startswith("gender"): return "%" + name[6:]
    if name in ORD or name in MOR: return "&" + (ORD.get(name) or MOR.get(name))
    return TRAIT.get(name) or re.sub(r"([a-z])([A-Z])", r"\1 \2", name).capitalize()
def skill_buffs(k):
    out = []
    for f in k["functions"]:
        if not f.get("buffs"): continue
        b, g = f["buffs"][0], TGT_K.get(f["funcTargetType"])
        kk = BUFF_K.get(b["type"])
        if not kk or not g: continue
        # DEF down on your own side is a drawback, and buffs only count on your side
        if (kk in "dr") != (g == "e"): continue
        sv = f.get("svals") or []
        if len(sv) < 10: continue
        vals = [num(s.get("Value") or 0, 1 if kk == "f" else 10) for s in sv[:10]]
        if not any(vals): continue
        ind = [t["name"] for t in (b.get("ckSelfIndv") or []) + (b.get("ckOpIndv") or [])]
        cards = "".join(c for c in "QAB" if any(CARD_T.get(t) == c for t in ind))
        if not cards and "cardExtra" in ind: continue  # 0.97.0: Extra Attack up alone does nothing for an NP (it read as "every card")
        row = [kk, g, cards, vals]
        need = [("+" + trait_key(t["name"])) for t in (f.get("functvals") or []) if t.get("name") and t["name"] not in CARD_T]
        need += [("-" + trait_key(t["name"])) for t in (b.get("ckOpIndv") or []) if t.get("name") and t["name"] not in CARD_T]
        # parts that only work some of the time ("?"): with low HP, one of a choice, on some quests, stacking, or a
        # condition on the holder; the calculator doesn't count these on its own
        sc, s0 = b.get("script") or {}, sv[0]
        if "HP_LOWER" in sc or "HP_HIGHER" in sc or any(k.startswith("RatioHP") for k in s0): need = ["?hp"]
        elif "ActSelectIndex" in s0 or "ActSet" in s0: need = ["?pick"]
        elif f.get("funcquestTvals"): need = ["?field"]
        elif any(k.startswith("ParamAdd") for k in s0): need = ["?stack"]
        elif "INDIVIDUALITIE" in sc or "checkIndvType" in sc: need = ["?cond"]
        if need: row.append(need[0])
        out.append(row)
    return out
def pick(items, key="num"):
    best = {}
    for k in items:
        n = k[key]
        if n not in best or k.get("priority", 0) > best[n].get("priority", 0): best[n] = k
    return [best[n] for n in sorted(best)]
# "q": the Interlude or Rank Up Quest that gives this version of a skill or Noble Phantasm, for the Interludes page
# (tools/fetch_svt_quests.py has the quests themselves). A Noble Phantasm whose name the story hides at first ("???") has the
# quest on the hidden one: the one with its name waits for the story.
def own_q(o, v, nps=()):
    q = v.get("condQuestId") or 0
    if q < 90000000 and v.get("strengthStatus") == 99:
        q = next((w["condQuestId"] for w in nps if w["name"].strip() == "???" and w.get("strengthStatus") == 99 and (w.get("condQuestId") or 0) >= 90000000), q)
    if q >= 90000000: o["q"] = q
# (0.85.0) a row: [name, its five values, the game's icon for the effect, when it has one]
def np_table(n):
    fs = n["functions"]
    rows, ocr = [], []
    for f in fs:
        kind, div, unit = unit_of(f)
        ic = "" if kind == "dmg" else row_icon(f)
        tail = [ic] if ic else []
        sv = f.get("svals") or []
        if len(sv) < 5: continue
        ocs = [(f.get("svals" + (str(i) if i > 1 else "")) or [{}])[0] for i in range(1, 6)]
        key = "Rate" if kind == "rate" else "Value"
        if kind:
            lv = [x.get(key) for x in sv[:5]]
            oc = [o.get(key) for o in ocs]
            fmt = (lambda v: f"{num(v, div)}%" if unit == "%" else f"{num(v, div)}" + (f" {unit}" if unit else ""))
            lab = "Damage" if kind == "dmg" else label_of(f)
            lv_ok = all(v is not None for v in lv) and not all(v == 0 for v in lv)
            oc_ok = all(v is not None for v in oc) and len(set(oc)) > 1
            if lv_ok and len(set(lv)) > 1: rows.append([lab, [fmt(v) for v in lv]] + tail)
            elif oc_ok:
                # damage that only Overcharge adds (Arash's Stella) reads as extra damage on top
                if kind == "dmg" and all(v == 0 for v in lv): ocr.append(["Extra damage", ["+" + fmt(v) for v in oc]])
                else: ocr.append([lab, [fmt(v) for v in oc]] + tail)
            elif lv_ok: rows.append([lab, [fmt(v) for v in lv]] + tail)
            # special damage multipliers grow with Overcharge
            if kind == "dmg":
                corr = [o.get("Correction") for o in ocs]
                if all(c is not None for c in corr) and len(set(corr)) > 1: ocr.append(["Special damage", [f"{num(c, 10)}%" for c in corr]])
        # the chance to land a debuff (Stun, Charm, Burn...) can grow with NP level or Overcharge
        if key != "Rate" and f.get("buffs"):
            nm = (f["buffs"][0].get("name") or "").strip()
            if nm and f["funcType"].startswith("addState"):
                rl, ro = [x.get("Rate") for x in sv[:5]], [o.get("Rate") for o in ocs]
                if all(v is not None for v in rl) and len(set(rl)) > 1: rows.append([nm + " chance", [f"{num(v, 10)}%" for v in rl]] + tail)
                elif all(v is not None for v in ro) and len(set(ro)) > 1: ocr.append([nm + " chance", [f"{num(v, 10)}%" for v in ro]] + tail)
                cnt, ur = [o.get("Count") for o in ocs], [o.get("UseRate") for o in ocs]
                if all(v is not None and v > 0 for v in cnt) and len(set(cnt)) > 1: ocr.append([nm + " (times)", [str(v) for v in cnt]] + tail)
                if all(v is not None for v in ur) and len(set(ur)) > 1: ocr.append([nm + " trigger chance", [f"{num(v, 10)}%" for v in ur]] + tail)
        # Charge decrease and similar effects without a buff: only their chance grows with Overcharge
        if not f.get("buffs") and key != "Rate" and kind != "dmg":
            ro = [o.get("Rate") for o in ocs]
            if all(v is not None for v in ro) and len(set(ro)) > 1 and f["funcType"] != "displayBuffstring":
                lab2 = "Charge decrease chance" if f["funcType"] in ("lossNp", "delayNpturn") else label_of(f) + " chance"
                ocr.append([lab2, [f"{num(v, 10)}%" for v in ro]] + tail)
        # damage that grows as your HP drops: Overcharge raises the most it can add
        if f["funcType"] == "damageNpHpratioLow":
            tg = [o.get("Target") for o in ocs]
            if all(v is not None for v in tg) and len(set(tg)) > 1: ocr.append(["Low-HP bonus (max)", [f"+{num(v, 10)}%" for v in tg]])
    dedup = lambda rr: [r for i, r in enumerate(rr) if r[:2] not in [q[:2] for q in rr[:i]]]
    return dedup(rows)[:6], dedup(ocr)[:4]
def target(n):
    fl = n.get("effectFlags") or []
    return "AoE" if "attackEnemyAll" in fl else "Single Target" if "attackEnemyOne" in fl else "Support"

def icon_key(u):
    m = re.search(r"/(BuffIcons/bufficon_|SkillIcons/skill_)(\w+)\.png$", u or "")
    return ("B:" if m.group(1).startswith("Buff") else "K:") + m.group(2) if m else ""
# every skill and buff icon in both files, named after the effect it shows most often
import collections
ICN = collections.defaultdict(collections.Counter)
def walk_icons(k):
    names = []
    for f in k.get("functions", []):
        for b in f.get("buffs", []):
            if b.get("icon"): ICN[icon_key(b["icon"])][buff_name(b)] += 1
            names.append(buff_name(b))
        if f.get("funcPopupIcon"): ICN[icon_key(f["funcPopupIcon"])][(f.get("funcPopupText") or "").replace("\n", " ").strip()] += 1
        if not f.get("buffs"): names.append((f.get("funcPopupText") or "").replace("\n", " ").strip())
    if k.get("icon"):
        for n in names[:1] or [k.get("name", "")]: ICN[icon_key(k["icon"])][n] += 1
for x in S:
    for k in x["skills"] + x.get("classPassive", []) + x.get("extraPassive", []): walk_icons(k)
    for n in x["noblePhantasms"]:
        for f in n.get("functions", []):
            for b in f.get("buffs", []):
                if b.get("icon"): ICN[icon_key(b["icon"])][buff_name(b)] += 1
for c in C:
    for k in c["skills"]: walk_icons(k)
def walk_any(o):
    # anything else that carries a skill or buff icon (append passives, NP popups and so on)
    if isinstance(o, dict):
        for kk in ("icon", "funcPopupIcon"):
            v = o.get(kk)
            if isinstance(v, str) and ("BuffIcons" in v or "SkillIcons" in v):
                key = icon_key(v); nm = (o.get("funcPopupText") if kk == "funcPopupIcon" else o.get("name")) or ""
                if JP_TEXT.search(str(nm)): nm = ""
                if key and not ICN[key]: ICN[key][str(nm).replace("\n", " ").strip()] += 1
        for v in o.values(): walk_any(v)
    elif isinstance(o, list):
        for v in o: walk_any(v)
walk_any(S); walk_any(C)
icons = []
for key, cnt in ICN.items():
    if not key: continue
    names = [en_name(n) for n, _ in cnt.most_common() if n and n != "None"]
    names = list(dict.fromkeys(n for n in names if not JP_TEXT.search(n)))
    if not names: names = ["Skill icon" if key.startswith("K:") else "Buff icon"]
    icons.append([key, names[0], " ".join(dict.fromkeys(names[1:8]))])
# 0.87.0: and every other icon the game has (enemies' and events' too), from tools/fetch_icons.py's list, for the icon
# picker. One NA doesn't have yet is marked with a 1, so the page asks for JP's picture.
_icl = os.path.join(ROOT, "data", "atlas", "icons.json")
if os.path.exists(_icl):
    _all, _got = json.load(open(_icl, encoding="utf-8")), {r[0] for r in icons}
    for key, (nm, inna) in _all.items():
        if key in _got: continue
        # (a skill's name without its rank; nothing in the data names it: its number)
        nm = re.sub(r"\s+(?:EX|[A-E][+-]*|-)$", "", nm) or ("Skill icon " if key[0] == "K" else "Buff icon ") + key[2:]
        icons.append([key, nm, ""] + ([] if inna or JPR else [1]))
icons.sort(key=lambda r: (r[0][0] != "B", int(re.sub(r"\D", "", r[0]) or 0)))

out = []
# ascension and skill materials (0.22.0, for the event shop calculator): items get a number in ATLAS_MATS, and each
# servant lists, per ascension (4) and per skill level-up (9), the flat pairs [material number, amount, ...]
MATS = {}
APPENDS, APPEND_IX = [], {}
def mats(levels):
    rows = []
    for lv in levels:
        row = []
        for it in (lv or {}).get("items", []):
            i = it["item"]
            # 0.57.0 (the Materials page): its tier, as the game colours it (b, s, g; x for a servant's own ascension item),
            # and the game's order
            tier = "x" if i.get("type") == "eventItem" else {"bronze": "b", "silver": "s", "gold": "g"}.get(i.get("background"), "")
            if i["id"] not in MATS: MATS[i["id"]] = [i["id"], NA_ITEM.get(i["id"], en_name(i["name"])), p(i.get("icon", "")), tier, i.get("priority") or i["id"]]
            row += [i["id"], it["amount"]]
        rows.append(row)
    return rows
ups = []
import collections as _co
_eg = _co.Counter(json.dumps(x.get("expGrowth") or []) for x in S if x["type"] in ("normal", "heroine") and x["collectionNo"])
EXPS = [json.loads(_eg.most_common(1)[0][0])]; EXP_IX = {_eg.most_common(1)[0][0]: 0}
UP_NOS = {x["collectionNo"] for x in U}
# 0.97.0: a servant who turns into another one in battle has that one in the data as a servant of its own, without a number
# (Super Aoko: Unfinished Blue's transformServant). It goes on the servant it belongs to, as "tf": its name and whatever
# isn't the same. {the form's id: (its servant's id, its name, the skill that does it or 0 for the Noble Phantasm)} Not its
# pictures: Atlas Academy lists stage pictures (CharaGraph) for it that don't exist; the game only has a portrait
# (Servants/Status), the page has the rest. Francesca (JP) is the exception: FORM_PICS has stages and a costume of its own
# ({id: the costume names in English}), and FORM_FACE a face of its own.
FORMS = {2501500: (2501400, "Super Aoko", 0), 600710: (600700, "Hyde", 0), 505700: (505600, "Francesca Prelati", 1), 1002100: (1002000, "Flora (Underworld)", 3)}
FORM_PICS, FORM_FACE = {505700: ["Simple Spiritron Dress: Strange Dress"]}, {505700, 1002100}
FORM_KEYS = ("c", "a", "g", "o", "m", "t", "d", "hp", "atk", "sk", "ps", "np", "sa", "sg", "dt", "na", "nd", "gc", "hc", "hd", "nc", "pm", "pr", "sp")
form_recs = {}
BONDS, BOND_IX = [], {}
# (0.62.0: U-Olga Marie's UnBeast, a class of its own on JP, was a Beast here; 0.63.0: it's UnBeast, the page has it)
if JPR: CLS["unBeastOlgaMarie"] = "UnBeast"
for x in S:
    if x.get("className") and x["className"] not in CLS and re.match(r"(?:un)?beast", x["className"], re.I): CLS[x["className"]] = "Beast"
for x in S + U:
    if x["type"] not in ("normal", "heroine") or x["className"] not in CLS or not (x["collectionNo"] or x["id"] in FORMS): continue
    tr = all_traits(x)
    traits = []
    for t in tr:
        v = TRAIT.get(t)
        if v and v not in traits: traits.append(v)
    # the game marks Hominidae Servants; everyone else is Non-Hominidae (Larva/Tiamat as much as Space Ishtar)
    if "hominidaeServant" not in tr: traits.append("Non-Hominidae Servant")
    g = "Male" if "genderMale" in tr else "Female" if "genderFemale" in tr else "Unknown"
    hg, ag = x["hpGrowth"], x["atkGrowth"]
    at = lambda arr, lv: arr[lv - 1] if len(arr) >= lv else None
    sk = []
    one = lambda k: {"n": NA_SKN.get(k["id"], en_name(k["name"])) if JPR else k["name"], "e": lines_of(k), "cd": (k.get("coolDown") or [None])[0], "v": skill_vals(k), "ic": icon_key(k.get("icon"))}
    slots = [k for k in x["skills"] if k["num"] in (1, 2, 3)]
    for k in pick(slots):
        o = one(k); o["up"] = 1 if k.get("strengthStatus") == 99 else 0
        bf = skill_buffs(k)
        if bf: o["b"] = bf
        # skills a Rank Up quest, an interlude or the story upgrades: every version, oldest first ("u" holds the ones before this)
        same = [c for c in slots if c["num"] == k["num"]]
        chain = sorted(same, key=lambda c: c.get("priority", 0)) if any(c.get("strengthStatus") in (1, 2, 99) or c.get("condQuestId") for c in same) else []
        if len(chain) > 1 and chain[-1]["id"] == k["id"]:
            o["u"] = [one(c) for c in chain[:-1]]
            for v, c in zip(o["u"], chain): own_q(v, c)
        own_q(o, k)
        sk.append(o)
    ps = [{"n": NA_SKN.get(c["id"], en_name(c["name"])) if JPR else c["name"], "e": lines_of(c), "ic": icon_key(c.get("icon"))} for c in x["classPassive"] if c.get("name")]
    # (0.98.0: Hyde's own Noble Phantasm does nothing, the game says "Not Usable"; it still has his NP charge and rank)
    nps = [n for n in x["noblePhantasms"] if n.get("functions") or x["id"] in FORMS]
    npo = None
    def np_obj(n):
        e, oc = lines_of(n, True)
        dist = n.get("npDistribution") or []
        if not n.get("functions"): e, dist = ["Can't be used after the transformation"], []
        rows, ocr = np_table(n)
        nn, ru = NA_NPN.get(n["id"], (n["name"], n.get("ruby") or "")) if JPR else (n["name"], n.get("ruby") or "")
        ty = n.get("type", "")
        if JPR:
            nn = en_name(nn)
            if JP_TEXT.search(ru): ru = ""
            ty = NA_NPT.get(n["id"]) or NPT_EN.get(ty) or (re.sub(r"^対(.+)宝具$", lambda q: "Anti-" + q.group(1), ty) if not JP_TEXT.search(re.sub(r"^対|宝具$", "", ty)) else "") or ("" if JP_TEXT.search(ty) else ty)
        return {"n": nn, "k": "" if JPR and n.get("rank") == "なし" else n.get("rank", ""), "ty": ty, "cd": CARD.get(str(n["card"]), ""), "tg": target(n) if n.get("functions") else "", "h": len(dist),
                "ph": ", ".join(f"{v}%" for v in dist), "e": e, "oc": oc, "r": rows, "o": ocr, "ru": ru.strip(), "up": 1 if n.get("strengthStatus") == 99 else 0}
    if nps:
        main = [n for n in nps if n.get("npNum", 1) in (1, 2)]
        n = max(main or nps, key=lambda n: (n.get("priority", 0), n["id"]))
        npo = np_obj(n)
        # an NP that a Rank Up quest, an interlude or the story upgrades: every version, oldest first (hidden "???" names and repeats left out)
        same = [v for v in nps if v.get("npNum", 1) == n.get("npNum", 1) and v["name"].strip() != "???"]
        if any(v.get("strengthStatus") in (1, 2, 99) or (v.get("condQuestId") or 0) >= 90000000 for v in same):
            best = {}
            for v in same:
                k = (v["name"], v.get("rank", ""), v.get("strengthStatus") == 99, (v.get("condQuestId") or 0) >= 90000000)
                if k not in best or (v.get("priority", 0), v["id"]) > (best[k].get("priority", 0), best[k]["id"]): best[k] = v
            chain = sorted(best.values(), key=lambda v: (v.get("priority", 0), v["id"]))
            if len(chain) > 1 and chain[-1]["id"] == n["id"]:
                npo["u"] = [np_obj(v) for v in chain[:-1]]
                for o, v in zip(npo["u"], chain): own_q(o, v, nps)
        own_q(npo, n, [v for v in nps if v.get("npNum", 1) == n.get("npNum", 1)])
    ea = x["extraAssets"]
    cg = ea.get("charaGraph", {}) or {}
    asc = cg.get("ascension", {}) or {}
    cos = cg.get("costume", {}) or {}
    face = ((ea.get("faces", {}) or {}).get("ascension", {}) or {})
    rec = {"no": x["collectionNo"], "id": x["id"], "n": NAME_FIX.get(x["collectionNo"], NA_SVN.get(x["id"], x["name"]) if JPR else x["name"]), "c": CLS[x["className"]], "r": x["rarity"], "a": ATTR.get(x["attribute"], ""), "g": g,
           "o": [v for k, v in ORD.items() if k in tr], "m": MORAL_FIX.get(x["collectionNo"]) or [v for k, v in MOR.items() if k in tr], "t": traits,
           "d": "".join(CARD.get(str(c), "?") for c in x["cards"]), "lv": x["lvMax"],
           "hp": [x["hpBase"], x["hpMax"], at(hg, 100), at(hg, 120)], "atk": [x["atkBase"], x["atkMax"], at(ag, 100), at(ag, 120)],
           "sk": sk, "ps": ps, "np": npo,
           "im": [p(asc[k]) for k in sorted(asc, key=int)], "cs": [p(cos[k]) for k in sorted(cos, key=int)],
           "f": p(face.get("1") or next(iter(face.values()), "")), "sa": x.get("starAbsorb"), "sg": x.get("starGen"), "dt": x.get("instantDeathChance"), "gc": x.get("growthCurve")}
    # 0.76.0: NP charge per hit when attacking ("na") and when hit ("nd"), in hundredths of a percent, from the main NP's
    # npGain (the same at every NP level for every NA servant), shown with the other base stats on the servant's page
    ng = next((v["npGain"] for v in [n] + nps if v.get("npGain")), None) if nps else None
    if ng and (ng.get("arts") or [None])[0] is not None: rec["na"] = ng["arts"][0]
    if ng and (ng.get("defence") or [None])[0] is not None: rec["nd"] = ng["defence"][0]
    # for the battle simulator: the few whose cards don't all charge the same ("nc": Quick, Arts, Buster, Extra) or whose Noble
    # Phantasm charges differently from their cards (np "g")
    if ng and "na" in rec:
        nc = [(ng.get(k) or [rec["na"]])[0] for k in ("quick", "arts", "buster", "extra")]
        if any(v != rec["na"] for v in nc): rec["nc"] = nc
        g = ((n.get("npGain") or ng).get("np") or [rec["na"]])[0]
        if npo and g != rec["na"]: npo["g"] = g
    if x["type"] == "heroine": rec["h"] = 1
    # 0.90.0: Servant info, Stats, Bond Level and Availability on the servant's page ("co" cost, "ja" Japanese name, "cv", "il",
    # "pr" parameters, "hc" hits [Quick, Arts, Buster, Extra], "bc" coins when they aren't everyone's, "ga" summons)
    rec["co"] = x.get("cost") or 0
    if JP_NAME.get(x["id"]): rec["ja"] = JP_NAME[x["id"]]
    pg = (PAGES.get("svt") or {}).get(str(x["id"]))
    if pg:
        for k in ("cv", "il"):
            if pg[k]: rec[k] = pg[k]
        if any(pg["st"]): rec["pr"] = pg["st"]
        if any(pg["h"]): rec["hc"] = pg["h"]
        if pg.get("hd"): rec["hd"] = pg["hd"] # (how the damage is shared over those hits, when it isn't the usual way)
        if pg["bc"] and [n for n in pg["bc"]][:15] != BOND_COINS: rec["bc"] = pg["bc"][:15]
        if pg["ga"]: rec["ga"] = pg["ga"]
    # 0.99.0: the battle sprites (90-sprites.js): "sp" stages 1 to 4, shorter when the last ones are the same; "spc" in the order of "cs"
    sp, spc = sprites(x)
    while len(sp) > 1 and sp[-1] == sp[-2]: sp.pop()
    if sp[0]: rec["sp"] = sp
    if any(spc): rec["spc"] = spc
    # 0.25.0: the costumes' NA names, in the order of "cs" (the servant icons match a costume slot to one by its name)
    if cos:
        lore = {str(c[0]): c for c in COSTUMES.get(str(x["id"]), [])}
        missing = [k for k in cos if k not in lore]
        if missing: print("no costume name for", x["collectionNo"], missing, "- fetch data/atlas/costumes.json again", file=sys.stderr)
        rec["csn"] = [en_name((lore[k][3] if k in lore else "").strip()) for k in sorted(cos, key=int)]
    am, sm = x.get("ascensionMaterials") or {}, x.get("skillMaterials") or {}
    rec["ma"] = mats([am.get(str(k)) for k in range(4)]); rec["ms"] = mats([sm.get(str(k)) for k in range(1, 10)])
    # 0.24.0: QP per ascension and skill level, append skills (the same few for everyone, kept once in ATLAS_APPENDS), their
    # materials and QP, and the servant's coins (how many a summon gives, and the coin's picture)
    pm = x.get("appendSkillMaterials") or {}
    rec["mp"] = mats([pm.get(str(k)) for k in range(1, 10)])
    rec["qa"] = [(am.get(str(k)) or {}).get("qp", 0) for k in range(4)]
    rec["qs"] = [(sm.get(str(k)) or {}).get("qp", 0) for k in range(1, 10)]
    rec["qp"] = [(pm.get(str(k)) or {}).get("qp", 0) for k in range(1, 10)]
    aps = []
    for a in sorted(x.get("appendPassive") or [], key=lambda a: a.get("num", 0)):
        o = one(a["skill"]); o.pop("cd", None)
        same = [i for i, ap in enumerate(APPENDS) if ap["n"] == o["n"]] if x["collectionNo"] in UP_NOS else []
        if same: aps.append(same[0]); continue
        key = json.dumps(o, sort_keys=True, ensure_ascii=False)
        if key not in APPEND_IX: APPEND_IX[key] = len(APPENDS); APPENDS.append(o)
        aps.append(APPEND_IX[key])
    rec["ap"] = aps
    coin = x.get("coin") or {}
    if coin.get("item"): rec["cn"] = coin.get("summonNum", 0); rec["ci"] = p(coin["item"].get("icon", ""))
    # what the class passives add to damage for yourself, always on: Buster, Arts and Quick up (%), NP Strength up (%)
    # and Damage Plus (flat), for the NP damage calculator
    pm = [0, 0, 0, 0, 0]
    for c in x["classPassive"]:
        for fn in c.get("functions") or []:
            if fn.get("funcTargetType") != "self" or not fn.get("buffs") or not fn.get("svals"): continue
            b, v = fn["buffs"][0], fn["svals"][0].get("Value", 0)
            if b.get("ckOpIndv"): continue
            if b["type"] == "upCommandall":
                for tr in b.get("ckSelfIndv") or []:
                    k = {4002: 0, 4001: 1, 4003: 2}.get(tr["id"])
                    if k is not None: pm[k] += v / 10
            elif b["type"] == "upNpdamage" and not b.get("ckSelfIndv"): pm[3] += v / 10
            elif b["type"] == "addDamage" and not b.get("ckSelfIndv"): pm[4] += v
    if any(pm): rec["pm"] = [int(v) if float(v).is_integer() else v for v in pm]
    # EXP to reach each level (nearly everyone shares one table; the few others are kept once in ATLAS_EXP)
    eg = x.get("expGrowth") or []
    if eg:
        key = json.dumps(eg)
        if key not in EXP_IX: EXP_IX[key] = len(EXPS); EXPS.append(eg)
        if EXP_IX[key]: rec["xg"] = EXP_IX[key]
    # 0.54.0: the bond points each Bond level takes (the total to reach Bond 1, 2, ... 15), for the bond calculator;
    # servants share a few dozen tables, kept once in ATLAS_BOND
    bgr = x.get("bondGrowth") or []
    if bgr and x["collectionNo"] not in UP_NOS and x["id"] not in FORMS:
        key = json.dumps(bgr)
        if key not in BOND_IX: BOND_IX[key] = len(BONDS); BONDS.append(bgr)
        rec["bg"] = BOND_IX[key]
    if JPR:
        for i, o in enumerate(rec["sk"]): o["n"] = o["n"] if o["n"].strip() != "???" else "Skill %d" % (i + 1)
    if x["collectionNo"] in UP_NOS:
        u = next(u for u in UP_LIST if u["no"] == x["collectionNo"])
        rec["up"] = {k: u[k] for k in ("at", "eta", "ev") if u.get(k)}
        # "???" is JP hiding a name the story reveals later
        for o in rec["sk"]: o["n"] = o["n"] if o["n"].strip() != "???" else "Skill %d" % (rec["sk"].index(o) + 1)
        ups.append(rec)
    elif x["id"] in FORMS: form_recs[x["id"]] = rec
    else: out.append(rec)
for fid, (own, name, by) in FORMS.items():
    rec, base = form_recs.get(fid), next((r for r in out if r["id"] == own), None)
    if not base and not rec: continue  # (a servant NA doesn't have yet)
    if not rec or not base: print("no data for the form", fid, name, file=sys.stderr); continue
    base["tf"] = dict({"n": name, "id": fid}, **{k: rec[k] for k in FORM_KEYS if k in rec and rec[k] != base.get(k)},
                      **{k: 0 for k in ("hd", "nc") if k in base and k not in rec})
    if by: base["tf"]["by"] = re.sub(r"\s+(?:EX|[A-E][+-]*)$", "", base["sk"][by - 1]["n"])
    if fid in FORM_FACE: base["tf"]["f"] = rec["f"]
    if fid in FORM_PICS:
        for k in ("im", "cs", "spc"): base["tf"][k] = rec.get(k) or []
        base["tf"]["csn"] = [n or m for n, m in zip(FORM_PICS[fid] + [""] * len(rec["cs"]), rec.get("csn") or [])]
out.sort(key=lambda r: r["no"])
MAT_LIST = sorted(MATS.values(), key=lambda m: m[0]); MAT_IX = {m[0]: k for k, m in enumerate(MAT_LIST)}
for r in out + ups:
    for key in ("ma", "ms", "mp"): r[key] = [[MAT_IX[v] if k % 2 == 0 else v for k, v in enumerate(row)] for row in r[key]]

FLAG = {"normal": "N", "svtEquipEvent": "E", "svtEquipEventReward": "R", "svtEquipFriendShip": "B", "svtEquipChocolate": "V", "svtEquipCampaign": "C", "svtEquipExp": "X", "svtEquipManaExchange": "M", "unknown": "U"}
id2no = {x["id"]: x["collectionNo"] for x in S}
ces = []
for c in C:
    if not c.get("collectionNo"): continue
    sks = sorted(c["skills"], key=lambda k: (k["num"], k.get("priority", 0)))
    base = [k for k in sks if k.get("condLimitCount", 0) == 0]
    mx = [k for k in sks if k.get("condLimitCount", 0) == 4]
    by = lambda arr: [clean(k["detail"]) for k in pick(arr)]
    name = c["name"]
    if JPR and c["id"] in NA_CE:
        nc = NA_CE[c["id"]]; name = nc["name"]
        nsk = sorted(nc["skills"], key=lambda k: (k["num"], k.get("priority", 0)))
        base, mx = [k for k in nsk if k.get("condLimitCount", 0) == 0], [k for k in nsk if k.get("condLimitCount", 0) == 4]
    elif JPR: by = lambda arr: [en_sentence(k) for k in pick(arr)]
    eb, em = by(base), by(mx)
    cg = ((c["extraAssets"].get("charaGraph") or {}).get("equip") or {})
    fc = ((c["extraAssets"].get("faces") or {}).get("equip") or {})
    rec = {"no": c["collectionNo"], "n": en_name(name), "r": c["rarity"], "f": FLAG.get(c["flag"], "U"), "e": eb,
           "hp": [c["hpBase"], c["hpMax"]], "atk": [c["atkBase"], c["atkMax"]], "im": p(next(iter(cg.values()), "")), "fc": p(next(iter(fc.values()), ""))}
    if em and em != eb: rec["x"] = em
    if c.get("bondEquipOwner"): rec["b"] = id2no.get(c["bondEquipOwner"])
    ces.append(rec)
ces.sort(key=lambda r: r["no"])

# 0.54.0: NA's Command Codes (data/atlas/command_codes.json, the "nice" export). Each one: {no, id, n name, r rarity,
# f its icon, im its picture, e what it does (the game's words), il illustrator, x: its effects on the card it's
# engraved on, as [kind, value, cards, needs]:
#   k critical damage up %, p special attack %, g NP gain up %, s star drop up %, w star gather up %, f Damage Plus,
#   h Sure Hit, i Ignore Invincible, d Ignore DEF (no value): always on, from the code's buffs;
#   S stars gained, N NP charge % (for yourself), H HP restored (yourself), A HP restored (all allies): each time the
#   card attacks, read from the game's words (the export only names the skill behind them). A sixth item, for N
#   and H, is the turns before it works again.
# cards: "" (any) or the one card type it needs ("B", "A", "Q"); needs: "" or what it needs, "Human" (the enemy's
# trait; several with "|"), "+Lawful" (yours), "?field" or "?hp" (some quests, or more as your HP drops)
CC_PATH = os.path.join(SRC, "command_codes.json")
CCS = json.load(_open(CC_PATH)) if os.path.exists(CC_PATH) or os.path.exists(CC_PATH + ".gz") else []
# (0.62.0: NA's names and words by id, for JP's)
NA_CC = {c["id"]: c for c in json.load(_open(os.path.join(ATLAS, "command_codes.json")))} if JPR and _has(os.path.join(ATLAS, "command_codes.json")) else {}
CC_BUFF = {"upCriticaldamage": "k", "upDamage": "p", "upDamageIndividuality": "p", "upDamageIndividualityActiveonly": "p", "upDropnp": "g", "upCriticalpoint": "s",
           "upStarweight": "w", "addDamage": "f", "breakAvoidance": "h", "pierceInvincible": "i", "pierceDefence": "d"}
CC_DIV = {"f": 1}
def cc_word(name):
    w = trait_key(name)
    return re.sub(r"^[#@%&]", "", w or "")
def cc_rows(k):
    rows = []
    for f in k.get("functions") or []:
        for b in f.get("buffs") or []:
            kk = CC_BUFF.get(b["type"])
            if not kk: continue
            sv = (f.get("svals") or [{}])[0]
            v = num(sv.get("Value") or 0, CC_DIV.get(kk, 10)) if kk not in "hid" else 0
            if kk not in "hid" and not v: continue
            cards = "".join(CARD_T[t["name"]] for t in b.get("ckSelfIndv") or [] if t.get("name") in CARD_T)
            need = "|".join(cc_word(t["name"]) for t in b.get("ckOpIndv") or [] if t.get("name") and t["name"] not in CARD_T)
            ind = ((b.get("script") or {}).get("INDIVIDUALITIE") or {}).get("name") or ""
            if ind.startswith("field"): need = "?field"
            elif ind: need = "+" + cc_word(ind)
            if any(kx.startswith("RatioHP") for kx in sv): need = "?hp"
            rows.append([kk, v, cards, need])
    # what happens each time the card attacks: from the game's words
    for cl in re.split(r"\s\+\s|\s&\s(?=[a-z]*\s*(?:[A-Z]|increase|recover|restore|remove|gain))", clean(k.get("detail") or "")):
        cards = next((CARD_T[c] for c in CARD_T if re.search(r"only if the engraved Card is an? " + {"cardQuick": "Quick", "cardArts": "Arts", "cardBuster": "Buster"}[c], cl)), "")
        cd = re.search(r"Requires (\d+) turns?", cl); cd = int(cd.group(1)) if cd else 0
        m = re.search(r"\bGain (\d+) C\. Stars?", cl)
        if m and not re.search(r"random", cl): rows.append(["S", int(m.group(1)), cards, ""]); continue
        m = re.search(r"Increase NP Gauge by (\d+)%", cl)
        if m: rows.append(["N", int(m.group(1)), cards, "", cd]); continue
        m = re.search(r"(?:Recover|Restore)(?: your)?(?: HP by)? (\d+)(?: HP)?(?: for (yourself|all allies))?", cl, re.I)
        if m and "enemy" not in cl and "Curse" not in cl and "random" not in cl:
            rows.append(["A" if m.group(2) == "all allies" else "H", int(m.group(1)), cards, "", cd])
    return rows
ccs = []
for c in CCS:
    if not c.get("collectionNo"): continue
    sks = sorted(c.get("skills") or [], key=lambda k: (k.get("num", 0), k.get("priority", 0)))
    if not sks: continue
    k = sks[-1]
    nk, nm = k, (c.get("name") or "").strip()
    if JPR and c["id"] in NA_CC and NA_CC[c["id"]].get("skills"):
        nk = sorted(NA_CC[c["id"]]["skills"], key=lambda q: (q.get("num", 0), q.get("priority", 0)))[-1]; nm = (NA_CC[c["id"]].get("name") or nm).strip()
    elif JPR and JP_TEXT.search(k.get("detail") or ""): nk = dict(k, detail=en_sentence(k))
    ea = c.get("extraAssets") or {}
    face = next(iter(((ea.get("faces") or {}).get("cc") or {}).values()), "")
    pic = next(iter(((ea.get("charaGraph") or {}).get("cc") or {}).values()), "")
    rec = {"no": c["collectionNo"], "id": c["id"], "n": en_name(nm), "r": c.get("rarity", 0), "f": p(face), "im": p(pic), "e": clean(nk.get("detail") or ""), "x": cc_rows(dict(k, detail=nk.get("detail")))}
    if c.get("illustrator"): rec["il"] = c["illustrator"].strip()
    ccs.append(rec)
ccs.sort(key=lambda r: r["no"])
# 0.55.0: Class Score, the game's nine class boards (data/atlas/class_boards.json from tools/fetch_na.py). Each square:
# [id, x, y, kind, ref, icon, cost, start]. kind "p" a sign that raises a passive (ref: its skill) by one level, "c" one
# that raises a Command Spell's effect (ref: the spell), "l" a lock that opens with Torches, "b" an empty square on the way.
# Lines join squares; a sign opens once a square next to it is open (the two start signs first), as in the game. The
# skills' values are per level, in % (the game's are tenths of a percent).
CB_PATH = os.path.join(SRC, "class_boards.json")
CB_RAW = json.load(_open(CB_PATH)) if os.path.exists(CB_PATH) or os.path.exists(CB_PATH + ".gz") else []
# (0.62.0: NA's names and words by id, for JP's)
NA_CBX = {"b": {}, "sk": {}, "cs": {}, "it": {}}
if JPR and _has(os.path.join(ATLAS, "class_boards.json")):
    for _b in json.load(_open(os.path.join(ATLAS, "class_boards.json"))):
        NA_CBX["b"][_b["id"]] = _b.get("name") or ""
        for _q in _b.get("squares") or []:
            if _q.get("targetSkill"): NA_CBX["sk"][_q["targetSkill"]["id"]] = _q["targetSkill"].get("name") or ""
            if _q.get("targetCommandSpell"): NA_CBX["cs"][_q["targetCommandSpell"]["id"]] = _q["targetCommandSpell"]
            for _it in (_q.get("items") or []) + ((_q.get("lock") or {}).get("items") or []): NA_CBX["it"][_it["item"]["id"]] = _it["item"].get("name") or ""
CB_CARD = {"cardBuster": "B", "cardArts": "A", "cardQuick": "Q", "cardExtra": "E"}
cb = {"boards": [], "sk": {}, "cs": {}, "items": {}}
if JPR: cb["grand"] = []
def cb_items(lst):
    out = []
    for it in lst or []:
        i = it["item"]; cb["items"].setdefault(str(i["id"]), [NA_CBX["it"].get(i["id"]) or en_name(i.get("name")) or "", p(i.get("icon") or "")]); out.append([i["id"], it["amount"]])
    return out
for x in sorted(CB_RAW, key=lambda r: r["id"]):
    sq = []
    for q in x.get("squares") or []:
        ts, tc = q.get("targetSkill"), q.get("targetCommandSpell")
        if ts:
            kind, ref = "p", ts["id"]
            if str(ref) not in cb["sk"]:
                f = (ts.get("functions") or [{}])[0]; bf = (f.get("buffs") or [{}])[0]
                card = next((CB_CARD[t["name"]] for t in bf.get("tvals") or [] if t.get("name") in CB_CARD), "")
                bt = bf.get("type") or ""
                # (0.63.0, the Grand Score's signs: NP each turn is in hundredths of a percent; the chain bonuses, Mana
                # Burst and the like add an effect of their own (x: shown by name, no number), and so does the Master
                # Skill charge)
                dv = 100 if bt == "regainNp" else 10
                rec_sk = {"n": NA_CBX["sk"].get(ref) or en_name(ts.get("name")) or "", "b": bt, "c": card, "v": [round((v.get("Value") or 0) / dv, 2) for v in f.get("svals") or []]}
                if bt in ("confirmCommandFunction", "treasureDeviceAfterFunctionMainOnly", "shortenUserEquipSkill") or bt.endswith("Function"): rec_sk["v"] = []; rec_sk["x"] = 1
                cb["sk"][str(ref)] = rec_sk
        elif tc:
            kind, ref = "c", tc["id"]
            if str(ref) not in cb["cs"]:
                if ref in NA_CBX["cs"]: tc = dict(tc, name=NA_CBX["cs"][ref].get("name") or tc.get("name"), detail=NA_CBX["cs"][ref].get("detail") or tc.get("detail"))
                elif JPR and JP_TEXT.search(tc.get("detail") or ""): tc = dict(tc, detail=en_sentence(tc))
                fs = tc.get("functions") or []
                vals = lambda t: next(([round((v.get("Value") or 0) / 10, 2) for v in f.get("svals") or []] for f in fs if (f.get("buffs") or [{}])[0].get("type") == t), [])
                cb["cs"][str(ref)] = {"n": tc.get("name") or "", "d": clean(tc.get("detail") or ""), "atk": vals("upAtk"), "def": vals("upDefence")}
        elif q.get("lock"): kind, ref = "l", 0
        else: kind, ref = "b", 0
        cost = cb_items(q.get("items")) + (cb_items((q.get("lock") or {}).get("items")) if q.get("lock") else [])
        sq.append([q["id"], q["posX"], q["posY"], kind, ref, p(q.get("icon") or ""), cost, 1 if "start" in (q.get("flags") or []) else 0])
    cls = []
    for c in x.get("classes") or []:
        n = CLS.get(c.get("className"), c.get("className") or "")
        if n and n not in cls: cls.append(n)
    # (0.62.0: JP's Grand Score boards, 10001 on, wait in "grand" for the Grand Graph update; the Class Score page shows "boards")
    cb["grand" if x["id"] >= 10000 else "boards"].append({"id": x["id"], "n": NA_CBX["b"].get(x["id"]) or x.get("name") or "", "cls": cls, "ic": p(x.get("icon") or ""), "sq": sq, "ln": [[l["prevSquareId"], l["nextSquareId"]] for l in x.get("lines") or []]})
# HP and ATK at any level follow one of a few shared curves: stat = base + floor((max - base) * curve[lv] / 1000)
CURVES = {}
for x in S:
    if not x["collectionNo"] or x["type"] not in ("normal", "heroine"): continue
    c, a = x.get("growthCurve"), x["atkGrowth"]
    if c in CURVES and len(CURVES[c]) >= len(a): continue
    if x["atkMax"] == x["atkBase"]: continue
    CURVES[c] = [round((v - x["atkBase"]) * 1000 / (x["atkMax"] - x["atkBase"])) for v in a]
for x in S:
    if not x["collectionNo"] or x["type"] not in ("normal", "heroine"): continue
    k = CURVES[x["growthCurve"]]
    for arr, b, m in ((x["atkGrowth"], x["atkBase"], x["atkMax"]), (x["hpGrowth"], x["hpBase"], x["hpMax"])):
        for i, v in enumerate(arr):
            assert b + (m - b) * k[i] // 1000 == v, (x["name"], i)
js = "const ATLAS_CURVES = %s;\n" % json.dumps({str(k): v for k, v in CURVES.items()}, separators=(",", ":"))
js += "const ATLAS_IMG = %s;\nconst ATLAS_S = %s;\nconst ATLAS_C = %s;\nconst ATLAS_ICONS = %s;\n" % (json.dumps(BASE), json.dumps(out, ensure_ascii=False, separators=(",", ":")), json.dumps(ces, ensure_ascii=False, separators=(",", ":")), json.dumps(icons, ensure_ascii=False, separators=(",", ":")))
# 0.54.1 (Noyr: "Make it really owner-only"): the page gets only what a locked card shows (name, class, stars, picture,
# when); their kits go to the server (server/upcoming_data.js), which gives them to the site's owner alone (GET
# /api/upcoming), and to everyone once upcoming.json's "at" has passed
UP_CARD = ("no", "id", "n", "c", "r", "f", "up")
ups = sorted(ups, key=lambda r: r["no"])
up_cards = [dict({k: r[k] for k in UP_CARD if k in r}, im=(r.get("im") or [])[:1]) for r in ups]
js += "const ATLAS_UP = %s;\n" % json.dumps(up_cards, ensure_ascii=False, separators=(",", ":"))
if not JPR:
  with open(os.path.join(ROOT, "server", "upcoming_data.js"), "w", encoding="utf-8") as fh:
    fh.write("// Made by tools/gen_atlas.py from data/atlas/upcoming.json and JP's data: the servants JP has and NA doesn't yet,\n"
             "// in full. Only the server has them (server/upcoming.js); the page has just their cards. Don't edit by hand.\n"
             "export const ATLAS_IMG = %s;\nexport const UPCOMING = %s;\n" % (json.dumps(BASE), json.dumps(ups, ensure_ascii=False, separators=(",", ":"))))
js += "const ATLAS_MATS = %s;\n" % json.dumps(MAT_LIST, ensure_ascii=False, separators=(",", ":"))
js += "const ATLAS_APPENDS = %s;\n" % json.dumps(APPENDS, ensure_ascii=False, separators=(",", ":"))
js += "const ATLAS_EXP = %s;\n" % json.dumps(EXPS, separators=(",", ":"))
js += "const ATLAS_BOND = %s;\n" % json.dumps(BONDS, separators=(",", ":"))
js += "const ATLAS_GT = %s;\n" % json.dumps({"t": PAGES.get("titles") or [], "s": PAGES.get("since") or ""}, ensure_ascii=False, separators=(",", ":")).replace("</", "<\\/").replace("<!--", "\\u003c!--")
js += "const ATLAS_CC = %s;\n" % json.dumps(ccs, ensure_ascii=False, separators=(",", ":"))
js += "const ATLAS_CB = %s;\n" % json.dumps(cb, ensure_ascii=False, separators=(",", ":"))
# QP per grail by rarity, and how far each grail raises the level cap ([qp, addLvMax] for grail 1, 2, ...), from Atlas
# Academy's NiceSvtGrailCost (NA, Oct 2026); each grail past Lv 100 also costs 30 of the servant's coins
GRAIL = {
  0: [(600000, 5), (800000, 10), (1000000, 15), (2000000, 20), (3000000, 25)] + [(q, 25 + 2 * i) for i, q in enumerate([4000000, 5000000, 6000000, 7000000, 8000000] + [9000000] * 10, 1)],
  1: [(400000, 10), (600000, 15), (800000, 20), (1000000, 25), (2000000, 30)] + [(q, 30 + 2 * i) for i, q in enumerate([3000000, 4000000, 5000000, 6000000, 7000000] + [8000000] * 10, 1)],
  2: [(600000, 5), (800000, 10), (1000000, 15), (2000000, 20), (3000000, 25)] + [(q, 25 + 2 * i) for i, q in enumerate([4000000, 5000000, 6000000, 7000000, 8000000] + [9000000] * 10, 1)],
  3: [(1000000, 5), (2000000, 10), (3000000, 15), (4000000, 20)] + [(q, 20 + 2 * i) for i, q in enumerate([5000000, 6000000, 7000000, 8000000, 9000000] + [10000000] * 10, 1)],
  4: [(4000000, 5), (5000000, 10)] + [(q, 10 + 2 * i) for i, q in enumerate([6000000, 7000000, 8000000, 9000000, 10000000] + [12000000] * 10, 1)],
  5: [(q, 2 * i) for i, q in enumerate([9000000, 10000000, 11000000, 12000000, 13000000] + [15000000] * 10, 1)]}
js += "const ATLAS_GRAIL = %s;\n" % json.dumps({str(k): [list(t) for t in v] for k, v in GRAIL.items()}, separators=(",", ":"))
# This file goes inside the page's <script> as it is, and its text comes from outside (Atlas Academy, now by a job with
# no one reading it): a "</script" in a name would end the script there and start the page's HTML, and "<!--" changes
# how the browser reads what follows. Both only occur inside JSON strings here, where "<\/" and "\u003c" mean the same.
# (tools/build.py refuses to build if either gets through.)
js = js.replace("</", "<\\/").replace("<!--", "\\u003c!--")
if JPR:
    # 0.62.0: JP's Mystic Codes, in the page's compact form (62-mystic-codes.js: mcFromNice), with NA's names and words
    # where NA has the code (NA's list is the one in the page, MC_NA)
    _mt = open(os.path.join(ROOT, "src", "app", "62-mystic-codes.js"), encoding="utf-8").read()
    _m = re.search(r"^const MC_NA = (\[.*\]);$", _mt, re.M)
    NA_MC = {m[0]: m for m in json.loads(_m.group(1))} if _m else {}
    MC_SVALS = {"gainNp": 100}
    MC_BUFF = {"upAtk": "atk", "upCommandall": "card", "upNpdamage": "np", "upCriticaldamage": "crit", "upDropnp": "gain", "upStarweight": "gather", "upCriticalpoint": "drop",
               "avoidance": "evade", "invincible": "invinc", "guts": "guts", "breakAvoidance": "surehit", "pierceInvincible": "pierce", "donotAct": "stun", "avoidState": "immune",
               "upToleranceSubstate": "bufres", "addMaxhp": "maxhp", "regainHp": "regen", "upNonresistInstantdeath": "deathdown", "upChagetd": "oc"}
    MC_FUNC = {"gainHp": "heal", "gainNp": "charge", "gainStar": "stars", "subState": "cleanse", "shortenSkill": "cd", "replaceMember": "swap", "cardReset": "shuffle", "delayNpturn": "chargedown"}
    MC_TGT = {"ptOne": "o", "ptAll": "a", "self": "s", "enemy": "e", "ptselectOneSub": "w"}
    def _jn(v): return int(v) if float(v).is_integer() else v
    mcs = []
    for m in sorted(json.load(_open(os.path.join(SRC, "mystic_codes.json"))) if _has(os.path.join(SRC, "mystic_codes.json")) else [], key=lambda m: m["id"]):
        na = NA_MC.get(m["id"])
        sks = []
        for i, s in enumerate(m.get("skills") or []):
            fx = []
            for f in s.get("functions") or []:
                bb = (f.get("buffs") or [None])[0]; code = MC_BUFF.get(bb["type"]) if bb else MC_FUNC.get(f.get("funcType"))
                if not code: continue
                sc = (1 if code in ("guts", "maxhp", "regen", "oc") else 10) if bb else MC_SVALS.get(f.get("funcType"), 1)
                v = f.get("svals") or []; a0, z0 = (v[0] if v else {}), (v[-1] if v else {})
                r = [code, MC_TGT.get(f.get("funcTargetType"), f.get("funcTargetType")), _jn((a0.get("Value") or 0) / sc), _jn((z0.get("Value") or 0) / sc), a0["Turn"] if a0.get("Turn", 0) > 0 else 0, a0["Count"] if a0.get("Count", 0) > 0 else 0]
                ex = ",".join(q["name"] for q in ((bb.get("ckSelfIndv") or []) + (bb.get("ckOpIndv") or []))) if bb else ""
                if ex: r.append(ex)
                fx.append(r)
            nas = na[2][i] if na and i < len(na[2]) else None
            det = nas[1] if nas else (s.get("detail") or "").strip()
            if JP_TEXT.search(det): det = en_sentence(s)
            icon = int((re.search(r"skill_0*(\d+)", s.get("icon") or "") or [0, 0])[1] or 0)
            cd = s.get("coolDown") or [0]
            sks.append([nas[0] if nas else en_name(s.get("name") or ""), det, icon, cd[0], cd[-1], fx])
        mcs.append([m["id"], na[1] if na else en_name(re.sub(r"^Mystic Code: ", "", m.get("name") or "")), sks])
    # the page's data, as one JSON file (the names in it are the ones above without ATLAS_)
    data = {}
    for mm in re.finditer(r"^const ATLAS_(\w+) = (.*?);?$", js, re.M): data[mm.group(1)] = json.loads(mm.group(2).rstrip(";").replace("<\\/", "</").replace("\\u003c!--", "<!--"))
    data["MC"] = mcs
    # 0.63.0: the Grand Graph (nice_grand_graph.json): one slot per class and four Extra slots, which classes each takes,
    # its Grand Score board, and what a Grand Servant needs and gets. (The game's own when the download has it; the same
    # as Atlas Academy had it on 30 Nov 2026 otherwise.)
    # 0.65.0: the Beasts (Draco, Space Ereshkigal) and U-Olga Marie's UnBeast can take an Extra slot too, once the player
    # has cleared Olga Marie's fourth quest in Ordeal Call: their line in the data has a condition of its own (and the
    # "can't be crowned" message the game shows until then). "lc" lists the classes that need it.
    GG_CLS = {"saber": "Saber", "archer": "Archer", "lancer": "Lancer", "rider": "Rider", "caster": "Caster", "assassin": "Assassin", "berserker": "Berserker",
              "shielder": "Shielder", "ruler": "Ruler", "alterEgo": "Alter Ego", "avenger": "Avenger", "moonCancer": "Moon Cancer", "foreigner": "Foreigner", "pretender": "Pretender",
              "beast": "Beast", "beastEresh": "Beast", "unBeastOlgaMarie": "UnBeast"}
    gg_raw = json.load(_open(os.path.join(SRC, "grand_graph.json"))) if _has(os.path.join(SRC, "grand_graph.json")) else None
    gg = []
    if gg_raw:
        for x in sorted(gg_raw, key=lambda x: x["id"]):
            det = [d for d in x.get("details") or [] if d.get("baseClass") in GG_CLS]
            cls, late = [], []
            for d in det:
                c = GG_CLS[d["baseClass"]]
                if c not in cls: cls.append(c)
                if d.get("condTargetId") != x.get("condTargetId") and c not in late: late.append(c)
            rec = {"id": x["id"], "n": x.get("nameShortEnglish") or "", "b": x.get("classBoardBaseId"), "cls": cls,
                   "lv": x.get("condSvtLv") or 100, "sk": x.get("condSkillLv") or 10, "hp": max([d.get("adjustHp") or 0 for d in det] or [1000]), "atk": max([d.get("adjustAtk") or 0 for d in det] or [1000])}
            if late: rec["lc"] = late
            gg.append(rec)
    else:
        ext = ["Shielder", "Ruler", "Alter Ego", "Avenger", "Moon Cancer", "Foreigner", "Pretender", "Beast", "UnBeast"]
        gg = [{"id": 10000 + i, "n": c, "b": 10000 + i, "cls": [c], "lv": 100, "sk": 10, "hp": 1000, "atk": 1000} for i, c in enumerate(["Saber", "Archer", "Lancer", "Rider", "Caster", "Assassin", "Berserker"], 1)]
        gg += [{"id": 10008 + i, "n": "Extra", "b": 10008 + i % 2, "cls": ext, "lc": ["Beast", "UnBeast"], "lv": 100, "sk": 10, "hp": 1000, "atk": 1000} for i in range(4)]
    # (the four Extra slots are all "Extra" in the game; here they're Extra 1 to 4)
    k = 0
    for s in gg:
        if s["n"] == "Extra" or len(s["cls"]) > 1: k += 1; s["n"] = "Extra %d" % k
    data["GG"] = gg
    # 0.68.0: JP's main story (tools/fetch_jp_story.py), for the Story page in the JP Chaldea: each chapter's id, its
    # name in English where Atlas Academy has one (n, ln), in Japanese (jn), its title plate (b, only Atlas Academy's),
    # when it opened (t: the middle of its main quests' dates, which puts the chapters in order) and how many main quests it has (q).
    # The page takes the ones NA doesn't have yet. (Without the download: none, and the page shows NA's chapters.)
    _sp = os.path.join(SRC, "story_wars.json")
    _txt = lambda v, n: v.strip()[:n] if isinstance(v, str) else ""
    data["W"] = [{"id": w["id"], "n": _txt(w.get("name"), 80), "ln": _txt(w.get("longName"), 160), "jn": _txt(w.get("jpName"), 160),
                  "b": w["banner"] if isinstance(w.get("banner"), str) and w["banner"].startswith("https://static.atlasacademy.io/") else "",
                  "t": int(w.get("opened") or 0), "q": int(w.get("quests") or 0)}
                 for w in (json.load(_open(_sp)) if _has(_sp) else []) if isinstance(w, dict) and isinstance(w.get("id"), int) and 100 <= w["id"] < 1000]
    data["W"].sort(key=lambda w: (w["t"], w["id"]))
    # 0.98.2: Azrael's Mausoleum (tools/fetch_hell_trials.py): the Hell Trials with their foes and missions, the Blue
    # Flame shop, and the items' names and pictures, in our own English (data/hell_trials_en.json). A month we haven't
    # written yet keeps Atlas Academy's text, mostly Japanese, with the game's hints, and the page says so.
    _hp, _he = os.path.join(SRC, "hell_trials.json"), os.path.join(ROOT, "data", "hell_trials_en.json")
    data["HT"] = None
    if _has(_hp):
        ht, en = json.load(_open(_hp)), json.load(open(_he, encoding="utf-8")) if os.path.exists(_he) else {}
        ht_cls = lambda c: CLS.get(c) or next((v for k, v in CLS.items() if c.startswith(k)), "")
        for t in ht["trials"]:
            e = en.get("trials", {}).get(str(t["id"]))
            t["jn"] = re.sub(r"^【.*?】", "", t.pop("n")).strip()
            if e: t.pop("hint"); t.update(t=e["t"], src=e["src"], rules=e["rules"], acts=e["acts"])
            foes = (e or {}).get("foes", {})
            # (several of one kind are lettered: 野良犬 A)
            name = lambda n: re.sub(r"^(.*?)( [A-Z])?$", lambda m: foes.get(m.group(1), m.group(1)) + (m.group(2) or ""), n)
            for w in t["waves"]:
                for f in w:
                    f["n"] = name(f["n"]); f["c"] = ht_cls(f["c"]); f["a"] = ATTR.get(f["a"], "")
                    if f.get("forms"): f["forms"] = [[name(n), ht_cls(c)] for n, c in f["forms"]]
            for m in t["ms"]:
                if e and len(e["m"]) == len(t["ms"]):
                    m["n"] = e["m"][m["k"] - 1]
                    if str(m["k"]) in e.get("who", {}): m["w"] = e["who"][str(m["k"])]
                else: m["n"] = re.sub(r"^【.*?】", "", m["n"]).strip()
        for k, n in en.get("items", {}).items():
            if k in ht["items"]: ht["items"][k][0] = n
        data["HT"] = ht
    out_path = os.path.join(ROOT, "src", "data", "atlas_jp.json")
    # (like tools/check_data.py for NA: a partial export from Atlas Academy mustn't take servants, Craft Essences or
    # Command Codes away from the JP Chaldea; the job then keeps the JP data the page had)
    if os.path.exists(out_path) and "--allow-loss" not in sys.argv:
        old = json.load(open(out_path, encoding="utf-8"))
        for k, what in (("S", "servants"), ("C", "Craft Essences"), ("CC", "Command Codes")):
            gone = sorted({x["no"] for x in old.get(k, [])} - {x["no"] for x in data[k]})
            if gone: sys.exit("JP's new data lost %d %s (No. %s): not written. Run with --allow-loss if that's right." % (len(gone), what, ", ".join(map(str, gone[:20]))))
    with open(out_path, "w", encoding="utf-8") as f: json.dump(data, f, ensure_ascii=False, separators=(",", ":")); f.write("\n")
    skipped = sorted({x["className"] for x in S if x.get("collectionNo") and x.get("type") in ("normal", "heroine") and x["className"] not in CLS})
    if skipped: print("classes left out (not in CLS):", ", ".join(skipped), file=sys.stderr)
    print("JP: servants", len(out), "ces", len(ces), "command codes", len(ccs), "mystic codes", len(mcs), "class boards", len(cb["boards"]), "bytes", os.path.getsize(out_path))
    sys.exit(0)
with open(os.path.join(ROOT, "src", "data", "atlas_data.js"), "w", encoding="utf-8") as f: f.write(js.strip() + "\n")
print("class boards", len(cb["boards"]))
print("servants", len(out), "upcoming", len(ups), "ces", len(ces), "command codes", len(ccs), "bond tables", len(BONDS), "icons", len(icons), "bytes", len(js.encode()))
