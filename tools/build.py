"""Build Fate/Grand Index from src/ into one self-contained HTML file.

    python3 tools/build.py            writes dist/Fate_Grand_Index.html (empty roster, the file people use)
                                      and build/seeded.html (sample roster from tests/fixtures, for tests)
    python3 tools/build.py --check    builds in memory and fails if dist/ or site/ is not what src/ gives

2 Jan 2027: nothing it makes is committed any more (.gitignore). Cloudflare Pages runs it as the site's build command, and
the tests and the data jobs run it themselves.

It also writes server/gacha_pool.js (0.69.0): every servant the Packs can give, for the server.

It also writes site/, the folder Cloudflare Pages serves (0.26.0): the same page as a small index.html and the files it loads,
site/app/ (tools/split.py says how it's cut up), with the app's manifest and icons linked (src/site/head.html), the service worker (src/site/sw.js, named after this build so a new build is
noticed), the manifest, the icons, robots.txt, the 404 page and _headers. The /api/ part comes from functions/ and server/, which Pages deploys
next to it. build/site-seeded/ is the same with the sample roster, for tests.

How src/ fits together:
  src/page.html      the page; @@styles@@ and @@app@@ mark where the style sheets and the script go
  src/styles/*.css   joined in name order
  src/app/*.js       joined in name order (each file is one part of a single script, not a module of its own)
  @@asset:NAME@@     replaced by src/assets/NAME as a data: URL, so the page needs no other files
  @@include:PATH@@   replaced by the text of src/PATH (generated data, e.g. data/atlas_data.js)
  @@seed@@           the roster the page starts with when nothing is saved yet

Python 3 standard library only. Node is used for a syntax check when it is installed.
"""
import base64, functools, gzip, json, os, re, shutil, subprocess, sys, tempfile

import split

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC = os.path.join(ROOT, "src")
DIST = os.path.join(ROOT, "dist", "Fate_Grand_Index.html")
SITE = os.path.join(ROOT, "site")
SITE_SEEDED = os.path.join(ROOT, "build", "site-seeded")
SEEDED = os.path.join(ROOT, "build", "seeded.html")
SAMPLE = os.path.join(ROOT, "tests", "fixtures", "sample-roster.json")
EMPTY = {"servants": [], "parties": [], "guests": []}
JP_DATA = os.path.join(SRC, "data", "atlas_jp.json")
POOL = os.path.join(ROOT, "server", "gacha_pool.js")
LIBRORUM = os.path.join(ROOT, "server", "librorum_data.js")
MIME = {"webp": "image/webp", "png": "image/png", "ico": "image/x-icon", "jpg": "image/jpeg", "gif": "image/gif", "svg": "image/svg+xml"}


def read(*p):
    with open(os.path.join(SRC, *p), encoding="utf-8", newline="") as f: return f.read()


def joined(folder, ext):
    names = sorted(n for n in os.listdir(os.path.join(SRC, folder)) if n.endswith(ext))
    return "".join(read(folder, n) for n in names)


def data_url(name):
    ext = name.rsplit(".", 1)[-1]
    with open(os.path.join(SRC, "assets", name), "rb") as f:
        return "data:%s;base64,%s" % (MIME[ext], base64.b64encode(f.read()).decode("ascii"))


def seed_js(data):
    # same form the page has always used: compact JSON, safe inside <script>
    return json.dumps(data, ensure_ascii=False).replace("</", "<\\/").replace("<!--", "\\u003c!--")


@functools.lru_cache(None)  # (asked for several times in one build)
def jp_data():
    """0.62.0: JP's data for the JP Chaldea (src/data/atlas_jp.json from tools/gen_atlas.py --region jp), as
    (published path, bytes), or (None, None) when this build has none (the page then offers only NA). The name has the
    file's hash in it, so a browser or the service worker never mixes one build's page with another's data."""
    import hashlib
    if not os.path.exists(JP_DATA): return None, None
    with open(JP_DATA, "rb") as f: data = f.read()
    try: keys = set(json.loads(data))
    except ValueError: raise SystemExit("src/data/atlas_jp.json isn't JSON: run python3 tools/gen_atlas.py --region jp")
    need = set(re.findall(r"^const ATLAS_(\w+) = ", read("data", "atlas_data.js"), re.M)) | {"MC"}
    if need - keys: raise SystemExit("src/data/atlas_jp.json lacks %s: run python3 tools/gen_atlas.py --region jp" % ", ".join(sorted(need - keys)))
    return "data/jp-%s.json" % hashlib.sha256(data).hexdigest()[:12], data


@functools.lru_cache(None)
def grand_files():
    """0.64.0: the Grand Servants' cards and icons (Noyr's own, src/grand/*.webp): {name: (published path, bytes)}. Too big
    to go inside the page, so they're files next to it, fetched only by the JP Chaldea when it shows one; the hash in
    the name keeps one build's page with its own pictures."""
    import hashlib
    folder, out = os.path.join(SRC, "grand"), {}
    if not os.path.isdir(folder): return out
    for n in sorted(os.listdir(folder)):
        if not n.endswith(".webp"): continue
        with open(os.path.join(folder, n), "rb") as f: data = f.read()
        out[n[:-5]] = ("data/grand/%s-%s.webp" % (n[:-5], hashlib.sha256(data).hexdigest()[:10]), data)
    return out


def sprite_files():
    """0.99.0: the battle sprites of the servant pages (data/sprites/, tools/fetch_sprites.py), each a file of its own that the
    page asks for when its sprite comes into view: {published path: bytes}"""
    folder, out = os.path.join(ROOT, "data", "sprites"), {}
    for n in sorted(os.listdir(folder)) if os.path.isdir(folder) else []:
        if n.endswith(".bin"):
            with open(os.path.join(folder, n), "rb") as f: out["data/sprites/" + n] = f.read()
    return out


@functools.lru_cache(None)
def quest_files():
    """The quests you can farm (tools/fetch_quests.py), for the Quests page: {region: (published path, bytes)}. A file of its own
    for each region, which the page fetches when something needs a quest; the hash keeps one build's page with its own."""
    import hashlib
    out = {}
    for r, folder in (("na", ""), ("jp", "jp")):
        path = os.path.join(ROOT, "data", "atlas", folder, "quests.json.gz")
        if os.path.exists(path):
            with gzip.open(path) as f: data = f.read()
            out[r] = ("data/quests/%s-%s.json" % (r, hashlib.sha256(data).hexdigest()[:12]), data)
    return out


@functools.lru_cache(None)
def svt_quest_files():
    """Every servant's Interludes and Rank Up Quests (tools/fetch_svt_quests.py): {region: (published path, bytes)}, like quest_files()."""
    import hashlib
    out = {}
    for r, folder in (("na", ""), ("jp", "jp")):
        path = os.path.join(ROOT, "data", "atlas", folder, "svt_quests.json.gz")
        if os.path.exists(path):
            with gzip.open(path) as f: data = f.read()
            out[r] = ("data/svtquests/%s-%s.json" % (r, hashlib.sha256(data).hexdigest()[:12]), data)
    return out


@functools.lru_cache(None)
def team_files():
    """What skills, Noble Phantasms and Craft Essences do in numbers (tools/team_data.py), for the turn finder on a quest's
    page: {region: (published path, bytes)}, like quest_files()."""
    import hashlib, team_data
    out = {}
    for r in ("na", "jp"):
        data = team_data.text(r)
        if data: out[r] = ("data/teams/%s-%s.json" % (r, hashlib.sha256(data).hexdigest()[:12]), data)
    return out


def sources():
    """(src/styles joined, src/app joined), with their @@…@@ still in them"""
    styles, app = joined("styles", ".css"), joined("app", ".js")
    # 0.66.0: every file in src/app shares one scope, so a second top-level function or const of the same name quietly
    # replaces the first (77's supStats did that to the Friends card's). Two of a name stop the build.
    names = re.findall(r"^(?:async\s+)?(?:function\*?\s+|const\s+|let\s+|var\s+)([A-Za-z_$][\w$]*)", app, flags=re.M)
    dup = sorted({n for n in names if names.count(n) > 1})
    if dup: raise SystemExit("src/app declares these names twice at the top level: " + ", ".join(dup))
    # 0.88.0: every rounded corner is multiplied by --rk, which the Paper look (60-paper.css) sets to 0 to square them all
    styles = re.sub(r"(border(?:-[a-z]+){0,2}-radius:)([^;{}]+)", lambda m: m.group(1) + (m.group(2) if "(" in m.group(2) else
                    re.sub(r"\b(\d{1,3})px", lambda n: "calc(%spx * var(--rk, 1))" % n.group(1) if int(n.group(1)) > 4 else n.group(0), m.group(2))), styles)
    return styles, app


def pictures(text, url):
    return re.sub(r"@@asset:([\w.-]+)@@", lambda m: url(m.group(1)), text)


def filled(app, seed, parts="null", atlas=None):
    """src/app with its @@…@@ filled in (except @@asset…@@). parts: what PARTS in 00-core.js is; atlas: a function that gives
    what stands for src/data/atlas_data.js"""
    def include(m):
        text = read(*m.group(1).split("/")).rstrip("\n")
        if m.group(1) != "data/atlas_data.js": return text
        if atlas: return atlas(text)
        # 0.62.0: in the JP Chaldea, JP's data stands in for NA's (src/boot.js loads it; RG.data has the same names)
        return re.sub(r"^const ATLAS_(\w+) = ", lambda q: "const ATLAS_%s = RG.data ? RG.data.%s : " % (q.group(1), q.group(1)), text, flags=re.M)
    app = re.sub(r"@@include:([\w./-]+)@@", include, app)
    with open(os.path.join(ROOT, "data", "wiki_pages.txt"), encoding="utf-8") as f: wiki = dict(l.strip().split("|", 1) for l in f if l.strip() and l[0] != "#")
    with gzip.open(os.path.join(ROOT, "data", "atlas", "servants.json.gz")) as f: nos = sorted({s["collectionNo"] for s in json.load(f)} - {0})
    paths = lambda files: json.dumps({k: v[0] for k, v in files.items()}, sort_keys=True)
    for token, text in (
            ("parts", parts), ("grandfiles", paths(grand_files())), ("questfiles", paths(quest_files())), ("svtquestfiles", paths(svt_quest_files())), ("teamfiles", paths(team_files())),
            # 0.88.0: the wiki's page names (data/wiki_pages.txt), as {number: name}
            ("wikipages", json.dumps({int(k): v for k, v in wiki.items()}, ensure_ascii=False, separators=(",", ":")).replace("</", "<\\/")),
            # 0.98.1: the servants who have a page on Fate/Grand Librorum (librorum/build.py gives one to everybody in NA's data)
            ("librorum", json.dumps(nos, separators=(",", ":"))), ("seed", seed_js(seed))):
        if app.count("@@%s@@" % token) != 1: raise SystemExit("src/app must have exactly one @@%s@@" % token)
        app = app.replace("@@%s@@" % token, text)
    return app


def boot(app):
    # 0.62.0: the app runs inside src/boot.js, which picks the region first
    text = read("boot.js")
    if text.count("/*@@app@@*/") != 1 or text.count("@@jpdata@@") != 1: raise SystemExit("src/boot.js must have exactly one /*@@app@@*/ and one @@jpdata@@")
    return text.replace("@@jpdata@@", jp_data()[0] or "").replace("/*@@app@@*/", app)


def no_early_end(app, styles):
    # The script goes into the page as one <script> block, and site_files() puts a hash of every <script> block it finds
    # into the CSP. So text that ends the script early ("</script") would let whatever follows run as allowed script on
    # the site, and "<!--" changes how the browser reads the rest. The game data comes from outside (Atlas Academy, by a
    # job): refuse to build rather than ship that. gen_atlas.py writes them as "<\/" and "\u003c!--", which mean the same.
    bad = re.search(r"</script|<!--", app, re.I) or re.search(r"</style", styles, re.I)
    if bad:
        at = (app if bad.re.pattern.startswith("</script") else styles)[max(0, bad.start() - 60):bad.start() + 40]
        raise SystemExit("refusing to build: %r would end the page's script or style early (near %r). Escape it as <\\/ first." % (bad.group(0), at))


def put(html, **parts):
    for name, text in parts.items():
        token = "@@%s@@" % name
        if html.count(token) != 1: raise SystemExit("src/page.html must have exactly one " + token)
        html = html.replace(token, text)
    return html


def page(seed):
    """the downloaded page: one file with everything in it"""
    styles, app = sources()
    used = set()
    def asset(name): used.add(name); return data_url(name)
    styles, app = pictures(styles, asset), pictures(boot(filled(app, seed)), asset)
    no_early_end(app, styles)
    html = put(pictures(read("page.html"), asset), styles=styles, app=app)
    unused = set(os.listdir(os.path.join(SRC, "assets"))) - used
    if unused: print("note: pictures nobody uses:", ", ".join(sorted(unused)))
    return html, app


def hosted(seed):
    """the site's page, in pieces (tools/split.py): (index.html without the app's head, {path: bytes} for its files)"""
    styles, app = sources()
    files = {}
    def add(name, data):
        path = split.named(name, data); files[path] = data; return "/" + path
    def asset(name):
        with open(os.path.join(SRC, "assets", name), "rb") as f: data = f.read()
        return data_url(name) if len(data) <= split.INLINE else add(name, data)
    css = add("styles.css", pictures(split.slim_css(styles), asset).encode())

    rest, parts = split.parts(app)
    head, tail = '(function () {\n"use strict";\n', "})();"
    if rest.strip()[:len(head)] != head or not rest.rstrip().endswith(tail): raise SystemExit("src/app must begin with %r and end with %r" % (head, tail))
    rest = rest.strip()[len(head):-len(tail)]
    # NA's data is a file of its own: it changes when NA does, the code when we do. As JSON in a string, which browsers
    # read about twice as fast as the same thing written as script.
    data = {}
    def atlas(text):
        for line in text.split("\n"):
            m = re.fullmatch(r"const ATLAS_(\w+) = (.*?);?", line)
            if not m: raise SystemExit("src/data/atlas_data.js: every line must be const ATLAS_… = …: " + line[:80])
            data[m.group(1)] = json.loads(m.group(2))
        return "\n".join("const ATLAS_%s = (RG.data || window.FGI_ATLAS).%s;" % (k, k) for k in data)
    # (the marks @@…@@ can be in a part as well as in the rest, so everything is filled in at once and taken apart again)
    cut = "\n/*@@cut@@*/\n"
    order = sorted(parts)
    whole = cut.join([split.slim(rest)] + [split.slim(parts[k]["js"]) for k in order])
    pieces = pictures(filled(whole, seed, "@@parts@@", atlas), asset).split(cut)
    rest, code = pieces[0], dict(zip(order, pieces[1:]))
    text = json.dumps(data, ensure_ascii=False, separators=(",", ":")).replace("\\", "\\\\").replace("'", "\\'").replace("\u2028", "\\u2028").replace("\u2029", "\\u2029")
    atlas_js = add("atlas.js", ("window.FGI_ATLAS = JSON.parse('%s');\n" % text).encode())
    table = {k: {"f": add("part-%s.js" % k, split.strict(code[k]).encode()), "needs": parts[k]["needs"]} for k in order}
    rest = rest.replace("@@parts@@", json.dumps(table, sort_keys=True))
    core = add("core.js", split.strict(rest + "\n" + split.stand_ins(parts)).encode())

    # the page: src/site/load.js stands where the whole app stands in the downloaded page
    load = boot(read("site", "load.js").replace("@@atlas@@", atlas_js).replace("@@core@@", core))
    no_early_end(load, "")
    html = pictures(read("page.html"), asset)
    if html.count("<style>@@styles@@</style>") != 1: raise SystemExit("src/page.html must have <style>@@styles@@</style>")
    html = put(html.replace("<style>@@styles@@</style>", '<link rel="stylesheet" href="%s">' % css), app=load)
    first = '<link rel="preconnect" href="https://fonts.googleapis.com">'
    if html.count(first) != 1: raise SystemExit("src/page.html must have exactly one " + first)
    early = read("site", "early.js").strip().replace("@@atlas@@", atlas_js)
    return html.replace(first, '<script>%s</script>\n<link rel="preload" as="script" href="%s">\n%s' % (early, core, first)), files


def syntax_check(app):
    node = shutil.which("node")
    if not node: print("note: node not found, skipped the syntax check"); return
    with tempfile.NamedTemporaryFile("w", suffix=".js", delete=False, encoding="utf-8") as f: f.write(app)
    try:
        r = subprocess.run([node, "--check", f.name], capture_output=True, text=True)
        if r.returncode: raise SystemExit("syntax error in src/app:\n" + r.stderr)
    finally: os.unlink(f.name)


def gacha_pool():
    """0.69.0: the servants the Packs can give (server/gacha.js), from the page's data: NA's, then the ones only JP has
    (with their name and face, since the page has NA's data only). Rebuilt with the data, so a new servant joins the
    Packs with the data pull request that brings them."""
    na = json.loads(re.search(r"^const ATLAS_S = (\[.*?\]);$", read("data", "atlas_data.js"), re.M | re.S).group(1))
    jp = json.loads(open(JP_DATA, encoding="utf-8").read())["S"] if os.path.exists(JP_DATA) else []
    seen = {x["no"] for x in na}
    only = sorted((x for x in jp if x["no"] not in seen), key=lambda x: x["no"])
    classes = sorted({x["c"] for x in na} | {x["c"] for x in only})
    rows = [[x["no"], x["r"], classes.index(x["c"])] for x in sorted(na, key=lambda x: x["no"])]
    rows += [[x["no"], x["r"], classes.index(x["c"]), 1, x["n"][:60], x.get("f") or ""] for x in only]
    # Craft Essences the same way, with their kind (gen_atlas.py FLAG: N normal, E event summon, R event reward, B Bond,
    # V Valentine, C campaign, X EXP, M Mana Prism shop) in place of a class
    na_c = json.loads(re.search(r"^const ATLAS_C = (\[.*?\]);$", read("data", "atlas_data.js"), re.M | re.S).group(1))
    jp_c = json.loads(open(JP_DATA, encoding="utf-8").read())["C"] if os.path.exists(JP_DATA) else []
    seen_c = {x["no"] for x in na_c}
    ces = [[x["no"], x["r"], x.get("f") or "U"] for x in sorted(na_c, key=lambda x: x["no"])]
    ces += [[x["no"], x["r"], x.get("f") or "U", 1, x["n"][:60], x.get("fc") or ""] for x in sorted((x for x in jp_c if x["no"] not in seen_c), key=lambda x: x["no"])]
    return ("// Made by tools/build.py from src/data (0.69.0): every servant the Packs can give, as [number, rarity, class],\n"
            "// and for one only JP has, [number, rarity, class, 1, name, face]; every Craft Essence as [number, rarity, kind]\n"
            "// (or [number, rarity, kind, 1, name, face]). Don't edit by hand.\n"
            "export const CLASSES = %s;\nexport const POOL = %s;\nexport const CE_POOL = %s;\n" % (json.dumps(classes), json.dumps(rows, ensure_ascii=False, separators=(",", ":")),
                                                                                              json.dumps(ces, ensure_ascii=False, separators=(",", ":"))))


def write(path, text):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    with open(path, "w", encoding="utf-8", newline="") as f: f.write(text)


@functools.lru_cache(None)
def librorum_files():
    import importlib.util
    spec = importlib.util.spec_from_file_location("librorum_build", os.path.join(ROOT, "librorum", "build.py"))
    mod = importlib.util.module_from_spec(spec); spec.loader.exec_module(mod)
    return mod.files()


def librorum_data():
    import hashlib
    f = librorum_files(); js = f["data.js"].decode()
    texts = {p: f[p].decode() for p in sorted(f) if p != "data.js" and librorum_text(p)}
    return ("// Made by tools/build.py from librorum/notes, librorum/own, librorum/tl, librorum/novel and data/atlas: Fate/Grand Librorum's data.js\n"
            "// and the scripts of its stories (TEXTS), which server/librorum.js gives to signed-in accounts only. Don't edit by hand.\n"
            "export const TAG = %s;\nexport const DATA = %s;\nexport const TEXTS = %s;\n" % (json.dumps(hashlib.sha256(js.encode()).hexdigest()[:16]), json.dumps(js, ensure_ascii=False), json.dumps(texts, ensure_ascii=False, indent=0)))


# 1 Jan 2027: the scripts of our own stories (own/) and the translated JP chapters (tl/) are read like data.js, through the
# sign-in check only. As static files under site/librorum/ they could be read without it, by another spelling of their address.
# (Their pictures and sounds stay static files.)
librorum_text = lambda p: p == "data.js" or (p.startswith(("own/", "tl/", "novel/")) and p.endswith(".txt"))


def site_files(seed):
    """{relative path: bytes} for the hosted site that starts with one roster"""
    import hashlib
    html, app_files = hosted(seed)
    head = read("site", "head.html")
    if html.count("</head>") != 1: raise SystemExit("src/page.html must have exactly one </head>")
    index = html.replace("</head>", head + "</head>")
    version = hashlib.sha256(index.encode()).hexdigest()[:12]
    sw = read("site", "sw.js")
    if sw.count("@@version@@") != 1 or sw.count("@@jpdata@@") != 1 or sw.count("@@files@@") != 1: raise SystemExit("src/site/sw.js must have exactly one @@version@@, one @@jpdata@@ and one @@files@@")
    jp_path, jp_bytes = jp_data()
    out = {"index.html": index.encode(), "sw.js": sw.replace("@@version@@", version).replace("@@jpdata@@", jp_path or "").replace("@@files@@", json.dumps(sorted(app_files))).encode()}
    out.update(app_files)
    # JP's data (0.62.0): under its hashed name for this build's page, and as data/jp.json for the downloaded page
    # (dist/), which asks the site for it and may be older than the site
    if jp_path: out[jp_path] = jp_bytes; out["data/jp.json"] = jp_bytes
    for path, data in grand_files().values(): out[path] = data
    out.update(sprite_files())
    # (also under a name that stays the same, for the downloaded page, like data/jp.json)
    for r, (path, data) in quest_files().items(): out[path] = data; out["data/quests-%s.json" % r] = data
    for r, (path, data) in svt_quest_files().items(): out[path] = data; out["data/svtquests-%s.json" % r] = data
    for r, (path, data) in team_files().items(): out[path] = data; out["data/teams-%s.json" % r] = data
    for name in ("manifest.webmanifest", "icon.svg", "robots.txt", "404.html", "terms.html"): out[name] = read("site", name).encode()
    # the page's own scripts are allowed by their hashes and its files by 'self' (this site's own files; nosniff in _headers
    # and server/ keeps anything that isn't a script from running as one), and nothing else runs: a name or note from someone
    # else's roster can't carry a script (friends' rosters and shared links show other people's data on this page)
    hashes = " ".join("'sha256-%s'" % base64.b64encode(hashlib.sha256(s.encode()).digest()).decode()
                      for s in re.findall(r"<script>(.*?)</script>", index, re.S))
    csp = ("default-src 'self'; script-src 'self' %s; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; "
           "font-src 'self' data: https://fonts.gstatic.com; img-src 'self' data: blob: https:; media-src 'self' data: blob: https:; "
           "connect-src 'self' https:; worker-src 'self'; manifest-src 'self'; frame-src 'none'; object-src 'none'; "
           "base-uri 'none'; form-action 'self'; frame-ancestors 'none'") % hashes
    headers = read("site", "_headers").rstrip("\n") + "\n"
    for path in ("/", "/index.html"): headers += "%s\n  Content-Security-Policy: %s\n" % (path, csp)
    # 0.89.1: the terms of use, a plain page without scripts (Cloudflare serves terms.html as /terms)
    for path in ("/terms", "/terms.html"): headers += "%s\n  Content-Security-Policy: default-src 'none'; style-src 'unsafe-inline'; img-src 'self'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'\n" % path
    out["_headers"] = headers.encode()
    for name in sorted(os.listdir(os.path.join(SRC, "site", "icons"))):
        with open(os.path.join(SRC, "site", "icons", name), "rb") as f: out["icons/" + name] = f.read()
    # Fate/Grand Librorum, the sister site (librorum/build.py): its look and scripts. What there is to read (data.js and the
    # stories' scripts, librorum_text) isn't here but in server/librorum_data.js: Cloudflare serves a static file under other spellings of its address too
    # (/librorum//data.js), which go around functions/librorum/ and its sign-in check
    for path, data in librorum_files().items():
        if not librorum_text(path): out["librorum/" + path] = data
    return out


def write_site(folder, files):
    if os.path.isdir(folder): shutil.rmtree(folder)
    for rel, data in files.items():
        path = os.path.join(folder, *rel.split("/")); os.makedirs(os.path.dirname(path), exist_ok=True)
        with open(path, "wb") as f: f.write(data)


def main():
    check = "--check" in sys.argv[1:]
    html, app = page(EMPTY)
    syntax_check(app)
    if check:
        with open(DIST, encoding="utf-8", newline="") as f:
            if f.read() != html: raise SystemExit("dist/Fate_Grand_Index.html is out of date: run python3 tools/build.py")
        for rel, data in site_files(EMPTY).items():
            path = os.path.join(SITE, *rel.split("/"))
            if not os.path.exists(path) or open(path, "rb").read() != data: raise SystemExit("site/%s is out of date: run python3 tools/build.py" % rel)
        if not os.path.exists(POOL) or open(POOL, encoding="utf-8").read() != gacha_pool(): raise SystemExit("server/gacha_pool.js is out of date: run python3 tools/build.py")
        if not os.path.exists(LIBRORUM) or open(LIBRORUM, encoding="utf-8").read() != librorum_data(): raise SystemExit("server/librorum_data.js is out of date: run python3 tools/build.py")
        print("dist/Fate_Grand_Index.html, site/, server/gacha_pool.js and server/librorum_data.js match src/")
        return
    write(DIST, html)
    site = site_files(EMPTY); write_site(SITE, site)
    write(POOL, gacha_pool())
    write(LIBRORUM, librorum_data())
    with open(SAMPLE, encoding="utf-8") as f: sample = json.load(f)
    seeded = page(sample)[0]
    write(SEEDED, seeded)
    write_site(SITE_SEEDED, site_files(sample))
    print("built dist/Fate_Grand_Index.html (%s bytes), site/, build/seeded.html and build/site-seeded/" % format(len(html.encode()), ","))


if __name__ == "__main__":
    main()
