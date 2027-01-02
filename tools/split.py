"""The hosted page in pieces (item 3 of the road to 1.0), made by tools/build.py for site/.

The downloaded page (dist/) is one file with everything in it. On the site the same page comes as a small index.html that
loads, from app/ (every name carries its contents' hash, so a browser keeps a file until it really changes):

  styles-*.css   src/styles/
  atlas-*.js     NA's data (src/data/atlas_data.js)
  core-*.js      src/app/, without its comments and without the parts below
  part-*.js      the parts: what only some pages need, fetched the first time one of them is used
  *.webp, *.svg  the pictures in src/assets/ over INLINE bytes

A part is marked inside the files of src/app/, and can be made of pieces of several files:

  // @part packs: pkRender pkLoad
  ...functions and constants...
  // @end part

The names after the colon are the part's functions the rest of the page calls. Until the part is here, each is a stand-in
that fetches the part and then calls the real one (00-core.js's withPart()), so it answers with a promise: fine for "draw
this" and "open that", not for a function whose answer is used at once. Names after "needs" are parts to fetch first:
"// @part packs needs fx: pkRender". The build stops when the rest of the page uses anything else of a part, or changes one of
its functions, or draws a button only the part listens to, because that would fail only on the site, and only until somebody
opened the part. Code that only runs once the part is here (it's reached from the part's own buttons, say) can name what it
uses: "// @after packs: PK_MAX".

On the site all of these files share one scope, the page's global one, where each file's top-level names are known to the
others, like in the one big function of the downloaded page.
"""
import functools, hashlib, json, re

INLINE = 1500  # pictures up to this many bytes stay inside the styles and scripts: a request of their own costs more

WORD = re.compile(r"[A-Za-z_$][\w$]*")
# after one of these words (or after most signs) a "/" starts a regular expression instead of dividing
BEFORE_RE = {"return", "typeof", "case", "in", "of", "delete", "void", "throw", "new", "else", "do", "instanceof", "yield", "await"}
TOKEN = re.compile(r"""(?P<space>[ \t\r\n]+)|(?P<line>//[^\n]*)|(?P<block>/\*.*?\*/)|(?P<word>[A-Za-z_$][\w$]*)|(?P<num>\.?\d[\w.]*)
  |(?P<str>"(?:[^"\\\n]|\\.)*"|'(?:[^'\\\n]|\\.)*')|(?P<tick>`)|(?P<other>.)""", re.S | re.X)
REGEX = re.compile(r"/(?:[^/\\\[\n]|\\.|\[(?:[^\]\\\n]|\\.)*\])+/[a-z]*")
TEXT = re.compile(r"(?:[^`\\$]|\\.|\$(?!\{))*", re.S)
KEEP = re.compile(r"copyright|licen[cs]e", re.I)


def tokens(js):
    """(kind, text) for a script: space, line and block (comments), word, num, str, re, text (of a template), other"""
    at, n, last, out = 0, len(js), "", []
    stack = []     # what each open bracket was: "{", "(" with the word before it, "[" or "${"
    closed = None  # the word before the "(" that was just closed: after if (…) a "/" starts a regular expression
    def text(at):
        m = TEXT.match(js, at); out.append(("text", m.group(0))); at = m.end()
        if js.startswith("${", at): out.append(("other", "${")); stack.append("${"); return at + 2, "{"
        if at >= n: raise SystemExit("tools/split.py: a template string never ends")
        out.append(("other", "`")); return at + 1, "`end"
    while at < n:
        m = TOKEN.match(js, at); kind, t = m.lastgroup, m.group(0)
        if kind == "other" and t == "/":
            value = last == "`end" or (last and (last[-1] in ")]}" or last[0] in "\"'" or last[0].isalnum() or last[0] in "_$." and len(last) > 1 or last[0] == "$" or last[0] == "_"))
            if last in BEFORE_RE or (last == ")" and closed in ("if", "while", "for")): value = False
            if last == "}": value = False  # a block's end (the page never divides an object)
            if not value:
                r = REGEX.match(js, at)
                if not r: raise SystemExit("tools/split.py can't read this as a regular expression: " + repr(js[at:at + 60]))
                out.append(("re", r.group(0))); at = r.end(); last = "0"; continue
        at = m.end()
        if kind == "tick":
            out.append(("other", "`")); at, last = text(at); continue
        out.append((kind, t))
        if kind in ("space", "line", "block"): continue
        if kind == "other":
            if t in "{[": stack.append(t)
            elif t == "(": stack.append("(" + last)
            elif t in ")]}":
                if not stack: raise SystemExit("tools/split.py: a %s too many near %r" % (t, js[max(0, at - 60):at]))
                o = stack.pop()
                if t == ")": closed = o[1:]
                if o == "${": at, last = text(at); continue
        last = t
    if stack: raise SystemExit("tools/split.py: a bracket never closes: " + stack[-1])
    return out


@functools.lru_cache(None)
def slim(js):
    """the script without comments (a licence stays), blank lines and indents"""
    out, fresh = [], True  # fresh: at the start of a line
    for kind, t in tokens(js):
        if kind in ("line", "block") and not KEEP.search(t): kind, t = "space", "\n" if "\n" in t else " "
        if kind == "space":
            if fresh: continue
            if "\n" in t:
                while out and out[-1] == " ": out.pop()
                t, fresh = "\n", True
            else: t = " "
            if out and out[-1] == " " and t == " ": continue
        else: fresh = False
        out.append(t)
    return "".join(out)


@functools.lru_cache(None)
def slim_css(css):
    """the styles without comments and indents (pictures and strings are left alone)"""
    css = re.sub(r"""("(?:[^"\\\n]|\\.)*"|'(?:[^'\\\n]|\\.)*'|url\([^)"']*\))|/\*.*?\*/""", lambda m: m.group(1) or "", css, flags=re.S)
    return re.sub(r"\n\s*", "\n", css)


def declared(js):
    """(every name the script declares at its top level, the ones that are functions)"""
    toks = ["0" if k in ("text", "str", "re") else t for k, t in tokens(js) if k not in ("space", "line", "block")]
    names, funcs, depth, i, n = [], set(), 0, 0, len(toks)
    while i < n:
        t = toks[i]
        if depth == 0 and t in ("function", "class") and i + 1 < n and (i == 0 or toks[i - 1] in (";", "}", "async")):
            name = toks[i + (2 if toks[i + 1] == "*" else 1)]
            if WORD.fullmatch(name):  # (not "async function (…)", which has none)
                names.append(name)
                if t == "function": funcs.add(name)
        elif depth == 0 and t in ("const", "let", "var"):
            want, d = True, 0  # want: the next word at this depth is a name; patterns ({a, b} or [a, b]) give theirs too
            pat = False
            while i + 1 < n:
                i += 1; t = toks[i]
                if d == 0 and t == ";": break
                if t in ("{", "[", "(", "${"):
                    if d == 0 and want: pat = True
                    d += 1
                elif t in (")", "]", "}"):
                    d -= 1
                    if d == 0 and pat: pat = want = False
                elif d == 0 and t == ",": want = True
                elif WORD.fullmatch(t) and (want and d == 0 or pat): names.append(t); want = want and pat
                elif d == 0 and t == "=": want = False
        if t in ("{", "[", "(", "${"): depth += 1
        elif t in (")", "]", "}"): depth -= 1
        i += 1
    return names, funcs


MARK = re.compile(r"^// @(part|end part|after)\b([^\n]*)\n", re.M)


def used(js):
    """(every name the script uses, every name it gives a new value at some point): no comments, strings or x.name"""
    toks = [(k, t) for k, t in tokens(js) if k not in ("space", "line", "block")]
    names, sets = set(), set()
    for i, (k, t) in enumerate(toks):
        if k != "word": continue
        prev, nxt = toks[i - 1][1] if i else "", toks[i + 1][1] if i + 1 < len(toks) else ""
        if prev == "." and (i < 3 or toks[i - 2][1] != "." or toks[i - 3][1] != "."): continue  # x.name, not ...name
        if nxt == ":" and prev in ("{", ","): continue  # {name: …}
        names.add(t)
        if nxt == "=" and toks[i + 2][1] not in ("=", ">") and prev not in ("const", "let", "var"): sets.add(t)
    return names, sets


def handled(js): return set(re.findall(r'\[data-action="([a-z][\w-]*)"\]', js)) | set(re.findall(r'(?:===?|case) "([a-z][\w-]*)"', js))


@functools.lru_cache(None)
def parts(js):
    """(the rest of the page, {part: {"js", "needs", "calls"}}) for src/app/, by its marks"""
    rest, out, after, at, inside = [], {}, {}, 0, None
    for m in MARK.finditer(js):
        piece, at0 = js[at:m.start()], m.start(); at = m.end()
        what, arg = m.group(1), m.group(2).strip()
        if inside: out[inside]["js"] += piece
        else: rest.append(piece)
        if what == "end part":
            if not inside: raise SystemExit("src/app: @end part without a @part")
            inside = None; continue
        if inside: raise SystemExit("src/app: @%s %s inside part %s" % (what, arg, inside))
        head, _, names = arg.partition(":"); head = head.split()
        if what == "after": after.setdefault(head[0], set()).update(names.split()); continue
        p = out.setdefault(head[0], {"js": "", "needs": [], "calls": []})
        if head[1:2] == ["needs"]: p["needs"] += [x for x in head[2:] if x not in p["needs"]]
        elif head[1:]: raise SystemExit("src/app: can't read @part " + arg)
        p["calls"] += names.split(); inside = head[0]
    if inside: raise SystemExit("src/app: @part %s never ends" % inside)
    rest.append(js[at:]); rest = "".join(rest)
    wrong = []
    uses = {"": used(rest)}; uses.update({k: used(p["js"]) for k, p in out.items()})
    def needs(k): return {k}.union(*(needs(x) for x in out[k]["needs"]))
    for k, p in out.items():
        names, funcs = declared(p["js"]); names = set(names)
        for c in set(p["calls"]) - funcs: wrong.append("part %s has no function %s" % (k, c))
        for who, (have, sets) in uses.items():
            if who and k in needs(who): continue
            ok = set(p["calls"]) | after.get(k, set())
            label = "part " + who if who else "the page"
            for n in sorted(have & names - ok): wrong.append("%s uses %s, which is in part %s" % (label, n, k))
            for n in sorted(sets & names): wrong.append("%s changes %s, which is in part %s" % (label, n, k))
    # a button the page draws and only a part listens to would do nothing until something else brought that part
    for k, p in out.items():
        drawn = set(re.findall(r'(?<!\[)data-action="([a-z][\w-]*)"', rest))
        for n in sorted(drawn & (handled(p["js"]) - handled(rest))): wrong.append('the page has a data-action="%s" button that only part %s listens to' % (n, k))
    for k in after:
        if k not in out: wrong.append("@after %s: no such part" % k)
    if wrong: raise SystemExit("src/app's parts (tools/split.py says how they work):\n  " + "\n  ".join(wrong))
    return rest, out


def named(name, data):
    """app/name-hash.ext, for these contents"""
    base, ext = name.rsplit(".", 1)
    return "app/%s-%s.%s" % (base, hashlib.sha256(data).hexdigest()[:12], ext)


def strict(js): return '"use strict";\n' + js


def stand_ins(ps):
    return "".join("function %s(...a) { return partCall(%s, %s, () => %s.apply(this, a), a); }\n" % (c, json.dumps(k), json.dumps(c), c)
                   for k, p in sorted(ps.items()) for c in p["calls"])
