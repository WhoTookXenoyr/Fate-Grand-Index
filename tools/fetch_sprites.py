"""Makes the small files the servant page plays a servant's battle sprite from (0.99.0).

    python3 tools/fetch_sprites.py              # every sprite NA's and JP's data name that isn't in data/sprites/ yet
    python3 tools/fetch_sprites.py 100100 ...   # these, again
    python3 tools/fetch_sprites.py --all        # all of them again (12 GB to download)
    python3 tools/fetch_sprites.py --from DIR   # from files already downloaded: DIR/<id>.bundle

Needs UnityPy and numpy (pip install UnityPy==1.26.3 numpy), which nothing else here does.

In battle a servant is a flat puppet: one picture with all their parts on it (Atlas Academy has it as a PNG), and a Unity
file of about 10 MB that says how the parts are cut out, which joint each hangs from and how the joints move. This takes
only what standing still ("wait") shows: the parts that are ever on show, the joints that move them, 30 times a second.
That's about 20 KB. The page (src/app/90-sprites.js) takes the picture from Atlas Academy and puts the two together.

data/sprites/<id>.bin, gzipped; <id>-<level>.bin where the looks of one file stand in another way. data/sprites/index.json:
{sprite id: [[file, [its levels]], ...]}, [] for one the game has no such movement for. A level is a look: 1, 2 and 3 are
ascensions 1, 2 and 3 on, 11 and up are costumes; [0] when the file has one look for all.

The layout of a file, little-endian: uint32 n, n bytes of JSON (H), then 16-bit numbers, each list as all its low bytes
followed by all its high bytes ("d" = each number is the difference from the one before it in its row):
  corners  d z/y/x rows × H.ps; d u/v rows × H.us + H.uo; 4 rows of weights (one byte each); d 4 rows of bones
  parts    for each of H.parts {lv: levels or 0, v: corners, i: indices, t: which of H.tex, "picture" or "colours|alpha"}: d its indices
  bones, then joints (H.b and H.j of them): what each hangs from (a joint, or -1); 12 rows, the matrix in between (× H.m)
  joints   bits: which of its 13 channels move (bit 13: it turns by angles instead of a quaternion); 13 rows, the first
           value of each channel (quaternion 4, angles 3, place 3, size 3; × H.st); then for each that moves, d the rest
"""
import gzip, json, math, os, re, struct, sys, time, urllib.error, urllib.request, zlib
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, "data", "sprites"); INDEX = os.path.join(OUT, "index.json")
ATLAS = os.path.join(ROOT, "data", "atlas")
URL = "https://static.atlasacademy.io/JP/Servants/%s/%s"  # (JP has all of NA's)
# who a servant turns into in battle (FORMS in gen_atlas.py): Super Aoko, Hyde, Francesca (every stage and her costume), Flora
FORM_IDS = ["2501500", "600710", "505700", "505710", "505720", "505730", "1002100"]
FPS = 30
# the smallest steps worth keeping: turns of 0.02°, places of a quarter of a pixel on a sprite 900 pixels tall
STEP_POS, STEP_ROT, STEP_Q, STEP_S = 1 / 4096, .02, 1 / 8192, 1 / 1024


def sprite_ids():
    """every sprite the servants' data names, in order"""
    ids = set(FORM_IDS)
    for path in (os.path.join(ATLAS, "servants.json.gz"), os.path.join(ATLAS, "jp", "servants.json.gz")):
        if not os.path.exists(path): continue
        with gzip.open(path, "rt", encoding="utf-8") as f: data = json.load(f)
        for x in data:
            if not x.get("collectionNo"): continue
            for d in ((x.get("extraAssets") or {}).get("spriteModel") or {}).values():
                ids |= {m.group(1) for m in (re.search(r"/Servants/(\d+)/manifest\.json$", u) for u in d.values()) if m}
    return sorted(ids, key=int)


def levels(name):
    m = re.search(r"level((?:_\d+)+)$", name)
    return {int(x) for x in m.group(1).split("_") if x} if m else set()


def convert(bundle, id):
    """{file name: (levels, bytes)} of one sprite; {} when it has no standing movement"""
    import numpy as np, UnityPy
    vals = lambda d: tuple(d.values())

    def matrix(q):
        x, y, z, w = q.T
        return np.stack([np.stack([1 - 2 * (y * y + z * z), 2 * (x * y - z * w), 2 * (x * z + y * w)], 1), np.stack([2 * (x * y + z * w), 1 - 2 * (x * x + z * z), 2 * (y * z - x * w)], 1), np.stack([2 * (x * z - y * w), 2 * (y * z + x * w), 1 - 2 * (x * x + y * y)], 1)], 1)

    def turn(e):  # Unity's order: z, x, y
        r = np.radians(e); cx, cy, cz = np.cos(r).T; sx, sy, sz = np.sin(r).T; R = np.empty((len(e), 3, 3))
        R[:, 0] = np.stack([cy * cz + sy * sx * sz, -cy * sz + sy * sx * cz, sy * cx], 1); R[:, 1] = np.stack([cx * sz, cx * cz, -sx], 1); R[:, 2] = np.stack([-sy * cz + cy * sx * sz, sy * sz + cy * sx * cz, cy * cx], 1)
        return R

    def angles(R):
        return [math.degrees(math.asin(max(-1, min(1, -R[1, 2])))), math.degrees(math.atan2(R[0, 2], R[2, 2])), math.degrees(math.atan2(R[1, 0], R[1, 1]))]

    def clip(d):
        """(its length, frames, {path hash: {1 place, 2 quaternion, 3 size, 4 angles: one row for each frame}})"""
        m = d["m_MuscleClip"]; c = m["m_Clip"]["data"]; t0 = m["m_StartTime"]; length = m["m_StopTime"] - t0
        n = max(2, round(length * FPS) + 1); T = t0 + np.arange(n) * length / (n - 1)
        raw = np.array(c["m_StreamedClip"]["data"], dtype=np.uint32).tobytes(); sn = c["m_StreamedClip"]["curveCount"]; keys = [[] for _ in range(sn)]; p = 0
        while p < len(raw):
            t, k = struct.unpack_from("<fi", raw, p); p += 8
            for _ in range(k): i, *v = struct.unpack_from("<iffff", raw, p); p += 20; keys[i].append((t, *v))
        D = c["m_DenseClip"]; dn = D["m_CurveCount"]; cn = np.array(c["m_ConstantClip"]["data"]); V = np.zeros((n, sn + dn + len(cn)))
        for i, k in enumerate(keys):
            if not k: continue
            k = np.array(k); at = np.maximum(np.searchsorted(k[:, 0], T + 1e-5, side="right") - 1, 0); s = k[at]; far = ~np.isfinite(s[:, 0]) | (s[:, 0] < -1e30); u = np.where(far, 0, T - np.where(far, 0, s[:, 0]))
            V[:, i] = ((s[:, 1] * u + s[:, 2]) * u + s[:, 3]) * u + s[:, 4]
        if dn:
            A = np.array(D["m_SampleArray"]).reshape(-1, dn); f = np.clip((T - D["m_BeginTime"]) * D["m_SampleRate"], 0, len(A) - 1); j = f.astype(int)
            V[:, sn:sn + dn] = A[j] + (A[np.minimum(j + 1, len(A) - 1)] - A[j]) * (f - j)[:, None]
        V[:, sn + dn:] = cn; out = {}; i = 0
        for g in d["m_ClipBindingConstant"]["genericBindings"]:
            k = (4 if g["attribute"] == 2 else 3) if g["typeID"] == 4 else 1
            if g["typeID"] == 4: out.setdefault(g["path"], {})[g["attribute"]] = V[:, i:i + k]
            i += k
        if i != V.shape[1]: raise ValueError("a movement with curves this doesn't know")
        return length, n, out

    SIZE = {0: ("f4", 4), 1: ("f2", 2), 2: ("u1", 1), 3: ("i1", 1), 4: ("u2", 2), 5: ("i2", 2), 6: ("u1", 1), 7: ("i1", 1), 8: ("u2", 2), 9: ("i2", 2), 10: ("u4", 4), 11: ("i4", 4)}

    def mesh(d):
        v = d["m_VertexData"]; n = v["m_VertexCount"]; raw = bytes(v["m_DataSize"]); ch = v["m_Channels"]; width = {}; base = {}; off = 0
        for c in ch:
            if c["dimension"] & 15: width[c["stream"]] = max(width.get(c["stream"], 0), c["offset"] + SIZE[c["format"]][1] * (c["dimension"] & 15))
        for s in range(max(width) + 1): width[s] = (width.get(s, 0) + 3) // 4 * 4; base[s] = off; off = (off + width[s] * n + 15) // 16 * 16

        def get(i):
            c = ch[i]; k = c["dimension"] & 15
            if not k: return None
            t, sz = SIZE[c["format"]]; a = np.ndarray((n, k), dtype="<" + t, buffer=raw, offset=base[c["stream"]] + c["offset"], strides=(width[c["stream"]], sz)).astype(float)
            return a / {2: 255, 4: 65535}.get(c["format"], 1)
        ib = np.frombuffer(bytes(d["m_IndexBuffer"]), dtype="<u4" if d.get("m_IndexFormat") else "<u2").astype(int)
        tris = [(ib[s["firstByte"] // (4 if d.get("m_IndexFormat") else 2):][:s["indexCount"]] + s["baseVertex"]).reshape(-1, 3) for s in d["m_SubMeshes"]]
        w, b = get(12), get(13)
        if b is None: w, b = np.ones((n, 1)), np.zeros((n, 1))
        if w is None: w = np.ones_like(b)
        bind = np.array([[m["e%d%d" % (r, c)] for c in range(4)] for m in d["m_BindPose"] for r in range(4)]).reshape(-1, 4, 4) if d["m_BindPose"] else np.eye(4)[None]
        return {"n": n, "pos": get(0), "uv": get(4), "w": w, "b": b.astype(int), "tris": tris, "bind": bind}

    env = UnityPy.load(bundle); O = {o.path_id: o for o in env.objects}; seen = {}

    def tree(i):
        if i not in seen: seen[i] = O[i].read_typetree()
        return seen[i]
    tf = {i: tree(i) for i, o in O.items() if o.type.name in ("Transform", "RectTransform")}; go = {x["m_GameObject"]["m_PathID"]: i for i, x in tf.items()}
    name = {i: tree(x["m_GameObject"]["m_PathID"])["m_Name"] for i, x in tf.items()}; up = {i: x["m_Father"]["m_PathID"] for i, x in tf.items()}
    root = next((i for i in tf if not up[i] and name[i] == "chr"), None)  # ("model" is the same puppet without its picture)
    if root is None: return {}
    path = {}

    def walk(i, p):
        path[i] = p
        for k in tf[i]["m_Children"]: k = k["m_PathID"]; walk(k, (p + "/" if p else "") + name[k])
    walk(root, ""); order = list(path); ix = {i: k for k, i in enumerate(order)}; h = [zlib.crc32(path[i].encode()) for i in order]; par = [-1 if i == root else ix[up[i]] for i in order]; K = len(order)

    draw = []
    for i, o in O.items():
        if o.type.name != "SkinnedMeshRenderer": continue
        r = tree(i); g = go.get(r["m_GameObject"]["m_PathID"])
        if g not in ix or not r["m_Enabled"] or r["m_Mesh"]["m_PathID"] not in O: continue
        # (one picture for each piece of the mesh; Atlas Academy's files have their names in small letters)
        for n, m in enumerate(r["m_Materials"]):
            mat = tree(m["m_PathID"]) if m["m_PathID"] in O else None; env_ = dict(mat["m_SavedProperties"]["m_TexEnvs"]) if mat else {}
            tx, sub = (O[v["m_Texture"]["m_PathID"]].peek_name().lower() if (v := env_.get(k)) and v["m_Texture"]["m_PathID"] in O else "" for k in ("_MainTex", "_SubTex"))
            # a few keep what's see-through in a second picture: "colours|alpha" (effects use the second one for something else)
            sh = mat and mat["m_Shader"]["m_PathID"]
            if sub and not (sh in O and tree(sh)["m_ParsedForm"]["m_Name"].startswith("FGO_CH/AlphaBlendSingle")): sub = ""
            if tx: draw.append((name[g], tx + "|" + sub if sub else tx, r, g, n))
    draw.sort(key=lambda d: (d[0], d[4]))

    # how each look stands: "wait_level_2" goes before "wait"; of two with one name, the one that moves this puppet's joints
    waits = {}
    for i, o in O.items():
        if o.type.name == "AnimationClip" and re.fullmatch(r"wait(_level(_\d+)+)?", o.peek_name()): waits.setdefault(o.peek_name(), []).append(i)
    if not waits or not draw: return {}
    hs = set(h); best = {n: max(l, key=lambda i: len({g["path"] for g in tree(i)["m_ClipBindingConstant"]["genericBindings"]} & hs)) for n, l in waits.items()}
    lvs = sorted(set().union(*(levels(d[0]) for d in draw))) or [0]; groups = {}
    for lv in lvs: groups.setdefault(next((n for n in sorted(best) if lv in levels(n)), "wait" if "wait" in best else sorted(best)[0]), []).append(lv)

    dl = lambda a: np.diff(a, axis=-1, prepend=0)
    q = lambda a, s: np.clip(np.round(np.asarray(a) / s), -32767, 32767).astype(np.int64)
    fit = lambda a, s: max(float(np.abs(a).max()) / 32767, s) if np.size(a) else s

    def planes(a):
        b = (np.asarray(a).astype(np.int64) & 0xffff).astype("<u2").reshape(-1).view(np.uint8).reshape(-1, 2); return b[:, 0].tobytes() + b[:, 1].tobytes()

    def room(parts):
        """how much room a look takes: left, bottom, right, top (facing left, as in the game); None when next to nothing shows.
        What's under the ground, or the last two hundredths off to a side (petals, a prop waiting for its turn), doesn't count."""
        if not parts: return None
        V = np.concatenate([p[6] for p in parts], 1).reshape(-1, 3, 3)[..., 1:]; mid = V.mean(1)
        w = np.abs((V[:, 1, 0] - V[:, 0, 0]) * (V[:, 2, 1] - V[:, 0, 1]) - (V[:, 1, 1] - V[:, 0, 1]) * (V[:, 2, 0] - V[:, 0, 0])); on = (mid[:, 0] > -.35) & (w > 1e-6)
        if not on.any(): return None
        for i in (0, 1):
            o = np.argsort(mid[on, i]); c = np.cumsum(w[on][o]); m = mid[on, i][o]; lo, hi = m[np.searchsorted(c, c[-1] * .01)], m[np.searchsorted(c, c[-1] * .99)]; on &= (mid[:, i] >= lo) & (mid[:, i] <= hi)
        V = V[on].reshape(-1, 2); l, b, r, t = (float(v) for v in (-V[:, 1].max(), V[:, 0].min(), -V[:, 1].min(), V[:, 0].max()))
        return [round(v, 3) for v in (l, b, r, t)] if t - b > .3 and r - l > .1 else None

    def one(cname, lvs):
        length, N, C = clip(tree(best[cname]))
        T, S, E, Q, eu = np.zeros((N, K, 3)), np.zeros((N, K, 3)), np.zeros((N, K, 3)), np.zeros((N, K, 4)), np.zeros(K, bool)
        L = np.zeros((N, K, 4, 4)); L[..., 3, 3] = 1; W = np.empty_like(L)
        for k, i in enumerate(order):
            x = tf[i]; c = C.get(h[k], {}); T[:, k] = c.get(1, vals(x["m_LocalPosition"])); S[:, k] = c.get(3, vals(x["m_LocalScale"])); eu[k] = 4 in c and 2 not in c
            if eu[k]: E[:, k] = c[4]; R = turn(E[:, k])
            else:
                z = np.array(np.broadcast_to(c.get(2, vals(x["m_LocalRotation"])), (N, 4))); z /= np.maximum(np.linalg.norm(z, axis=1, keepdims=True), 1e-9)
                for f in range(1, N):
                    if z[f] @ z[f - 1] < 0: z[f] = -z[f]
                Q[:, k] = z; R = matrix(z)
            L[:, k, :3, :3] = R * S[:, k, None, :]; L[:, k, :3, 3] = T[:, k]
            if i == root: L[:, k] = np.eye(4)  # (the game puts the puppet where it goes; Sigurd's was saved edge-on)
            W[:, k] = L[:, k] if par[k] < 0 else W[:, par[k]] @ L[:, k]
        span = lambda a: a.max(0) - a.min(0)
        mv = np.concatenate([span(Q) > 2e-4, span(E) > .02, span(T) > 2e-4, span(S) > 1e-3], 1); moving = mv.any(1)
        parts = []
        for nm, tex, r, g, n in draw:
            lv = levels(nm)
            if lv and not lv & set(lvs): continue
            me = mesh(tree(r["m_Mesh"]["m_PathID"]))
            if n >= len(me["tris"]) or not len(me["tris"][n]): continue
            tri = me["tris"][n]; bones = np.array([ix.get(b["m_PathID"], 0) for b in r["m_Bones"]] if r["m_Bones"] else [ix[g]]); nb = min(len(bones), len(me["bind"])); b = np.minimum(me["b"], nb - 1)
            Sk = W[:, bones[:nb]] @ me["bind"][None, :nb]; P = np.concatenate([me["pos"], np.ones((me["n"], 1))], 1); X = np.zeros((N, me["n"], 3))
            for j in range(b.shape[1]): X += np.einsum("fvij,vj->fvi", Sk[:, b[:, j]][:, :, :3], P) * me["w"][:, j][None, :, None]
            # what never shows (the other arms, the weapons of an attack) is there at size 0
            a = X[:, tri]; area = np.abs((a[:, :, 1, 1] - a[:, :, 0, 1]) * (a[:, :, 2, 2] - a[:, :, 0, 2]) - (a[:, :, 1, 2] - a[:, :, 0, 2]) * (a[:, :, 2, 1] - a[:, :, 0, 1])); mid = a.mean(2)
            # … or parked far under the ground or off to a side
            on = ((area > 1e-6) & (mid[..., 1] > -.6) & (mid[..., 1] < 7) & (np.abs(mid[..., 2]) < 7)).any(0); tri = tri[on]
            if len(tri): parts.append((sorted(lv), tex, me, b, bones, tri, a[:, on], nm.startswith("body")))
        # (a look only an attack has is empty here)
        lvs = [lv for lv in lvs if room([p for p in parts if not p[0] or lv in p[0]])]
        parts = [p for p in parts if not p[0] or set(p[0]) & set(lvs)]
        # a look has a body: a shield that goes with looks 1 to 3 isn't three looks when the body has one
        body = {lv for p in parts if p[7] for lv in p[0]}
        if body: lvs = [lv for lv in lvs if lv in body]; parts = [p for p in parts if not p[0] or set(p[0]) & set(lvs)]
        if not lvs: return None
        tex = sorted({p[1] for p in parts}, key=lambda t: (t != str(id), t))

        # a bone hangs from the nearest joint that moves; what stays still in between is one matrix
        def rest(k):
            A = np.eye(4)
            while k >= 0 and not moving[k]: A = L[0, k] @ A; k = par[k]
            return k, A
        need, bone, key = [], [], {}

        def want(k):
            if k < 0 or k in need: return
            if par[k] >= 0: want(rest(par[k])[0])
            need.append(k)
        ms, heads = [], []
        for lv, t, me, b, bones, tri, _, _ in parts:
            k, inv = np.unique(tri, return_inverse=True); inv = inv.reshape(-1); o = np.argsort(-me["w"][k], 1, kind="stable")[:, :4]; w = np.take_along_axis(me["w"][k], o, 1); b = np.take_along_axis(b[k], o, 1); w = w / np.maximum(w.sum(1, keepdims=True), 1e-9)
            if w.shape[1] < 4: z = np.zeros((len(k), 4 - w.shape[1])); w = np.concatenate([w, z], 1); b = np.concatenate([b, z.astype(int)], 1)
            w = np.round(w * 51).astype(int) * 5; w[:, 0] += 255 - w.sum(1); b = np.where(w == 0, b[:, :1], b); to = {}
            for j in np.unique(b):
                j = int(j); kk, A = rest(int(bones[j])); A = A @ me["bind"][j]; kid = (kk, np.round(A, 4).tobytes())
                if kid not in key: want(kk); key[kid] = len(bone); bone.append((kk, A))
                to[j] = key[kid]
            ms.append((me["pos"][k], me["uv"][k], w, np.vectorize(to.get)(b), inv)); heads.append({"lv": lv or 0, "v": len(k), "i": len(inv), "t": tex.index(t)})
        at = {k: i for i, k in enumerate(need)}; hang = [rest(par[k]) if par[k] >= 0 else (-1, np.eye(4)) for k in need]; out = []
        cat = lambda i: np.concatenate([m[i] for m in ms])
        pos, uv = cat(0), cat(1); ps = [fit(pos[:, i], 1 / (16384 if i == 0 else 2048)) for i in range(3)]; uo = np.floor(uv.min(0)).tolist() if uv.min() < -.001 or uv.max() > 1.001 else [0, 0]; us = max(1., float((uv - uo).max())) / 8192
        out += [planes(dl(np.stack([q(pos[:, i], ps[i]) for i in range(3)]))), planes(dl(np.clip(q(uv - uo, us), 0, 8192).T)), cat(2).astype(np.uint8).T.tobytes(), planes(dl(cat(3).T))] + [planes(dl(m[4])) for m in ms]
        M = np.stack([A[:3] for _, A in bone + hang]); mm = [fit(M[:, :, :3], 1 / 8192), fit(M[:, :, 3], 1 / 8192)]
        out += [planes([at.get(k, -1) for k, _ in bone + hang]), planes(np.concatenate([q(M[:, :, :3], mm[0]), q(M[:, :, 3:], mm[1])], 2).transpose(1, 2, 0))]
        CH = np.concatenate([Q, E, T, S], 2)[:, need].transpose(1, 2, 0); mask = mv[need]; st = [STEP_Q, fit(CH[:, 4:7], STEP_ROT), fit(CH[:, 7:10], STEP_POS), fit(CH[:, 10:], STEP_S)]
        qq = np.stack([q(CH[:, c], st[0 if c < 4 else 1 if c < 7 else 2 if c < 10 else 3]) for c in range(13)], 1)
        out += [planes([sum(1 << c for c in range(13) if mask[i, c]) | (1 << 13 if eu[k] else 0) for i, k in enumerate(need)]), planes(qq[:, :, 0].T), planes(np.diff(qq[mask], axis=-1))]
        H_BOX = {lv: room([p for p in parts if not p[0] or lv in p[0]]) for lv in lvs}
        H = {"v": 1, "id": str(id), "tex": tex, "f": N, "len": round(length, 4), "parts": heads, "j": len(need), "b": len(bone), "mv": int(mask.sum()), "ps": ps, "uo": uo, "us": us, "m": mm, "st": st, "box": H_BOX}
        head = json.dumps(H, separators=(",", ":")).encode(); head += b" " * (-len(head) % 4)
        return lvs, gzip.compress(struct.pack("<I", len(head)) + head + b"".join(out), 9, mtime=0)

    res = {}
    for cname, l in groups.items():
        got = one(cname, l)
        if got: res["%s%s" % (id, "-%d" % got[0][0] if res else "")] = got
    return res


def fetch(id):
    folder = sys.argv[sys.argv.index("--from") + 1] if "--from" in sys.argv else ""
    if folder:
        p = os.path.join(folder, id + ".bundle")
        if not os.path.exists(p): return None
        with open(p, "rb") as f: return f.read()
    for i in range(4):
        try:
            with urllib.request.urlopen(urllib.request.Request(URL % (id, id), headers={"User-Agent": "fate-grand-index-tools"}), timeout=120) as r: return r.read()
        except urllib.error.HTTPError as e:
            if e.code == 404: return None
            if i == 3: raise
        except Exception:
            if i == 3: raise
        time.sleep(3 * (i + 1))


def work(id):
    try:
        raw = fetch(id)
        return id, None if raw is None else convert(raw, id), ""
    except Exception as e: return id, None, "%s: %s" % (type(e).__name__, e)


def main():
    import multiprocessing
    os.makedirs(OUT, exist_ok=True); index = {}
    if os.path.exists(INDEX):
        with open(INDEX, encoding="utf-8") as f: index = json.load(f)
    some = [a for a in sys.argv[1:] if a.isdigit()]; ids = some or [i for i in sprite_ids() if "--all" in sys.argv or i not in index]
    if not ids: print("no new sprites"); return
    bad = []
    with multiprocessing.Pool(min(4, os.cpu_count() or 1)) as pool:
        for id, res, err in pool.imap_unordered(work, ids):
            if res is None: bad.append("%s (%s)" % (id, err or "not there")); continue  # (asked for again the next time)
            for f, _ in index.get(id, []):
                if os.path.exists(os.path.join(OUT, f + ".bin")): os.remove(os.path.join(OUT, f + ".bin"))
            index[id] = [[f, l] for f, (l, _) in res.items()]
            for f, (_, data) in res.items():
                with open(os.path.join(OUT, f + ".bin"), "wb") as o: o.write(data)
    with open(INDEX, "w", encoding="utf-8", newline="") as f: f.write("{\n" + ",\n".join("%s:%s" % (json.dumps(k), json.dumps(index[k], separators=(",", ":"))) for k in sorted(index, key=int)) + "\n}\n")
    print("%d sprites, %d without a movement, %d not made%s" % (len(ids) - len(bad), sum(1 for i in ids if index.get(i) == []), len(bad), ": " + ", ".join(bad[:20]) if bad else ""))


if __name__ == "__main__": main()
