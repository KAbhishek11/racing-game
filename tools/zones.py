"""Says which texels of a vehicle are its body paint and which its trim, so that the player can repaint them.

Run:  python3 tools/zones.py                (all 46)
      python3 tools/zones.py wasp redkite   (some; the colours of the others stay as they are)
Reads public/models/<id>.glb and the paints named in tools/blender; writes public/custom/zones/<id>.webp (red: share of
body paint, green: share of trim) and src/custom/zones.ts (the colour both had).

Nothing is baked again. Each texel goes to the paint it looks most like, whatever the shade, with clearcoat and metalness
telling white paint from chrome and black paint from rubber. ZONES says which paints count, and where colour alone
cannot decide, WHERE looks at the place on the vehicle.
"""
import glob, io, json, os, re, struct, sys
import numpy as np
from PIL import Image

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
OUT, TS = os.path.join(ROOT, "public", "custom", "zones"), os.path.join(ROOT, "src", "custom", "zones.ts")
N = 1024
np.seterr(all="ignore")     # Apple's matmul warns for nothing

# id: (body paints, trim paints), each as named or written in tools/blender. The first of each is the colour the zone goes by.
ZONES = {
    "tigertail": ("#f4b400", "#15151a #17161a"), "plumcrunch": ("#ea5f08 #e0720f", "#6a2598 #7b2fa8"), "gumbrick": ("#dc1f6e", "#0f9a94"), "bluezipper": ("#1263d6", "#f4b400"),
    "mudpup": ("#6cc01e", "#ea5f08"), "tinrocket": ("#d5321c #c42a17", "#eedfbd #f0e2c0"), "noodle": ("#13c9b8 #0e9f92", "#e8dfca #efe3c4"), "nightowl": ("#7a35ea #c3b2ff #2c1a66", "#d6ff3a"), "sundae": ("#f27fb6", "#7fd9bb"), "starhopper": ("#efe7d6", "#f0b43a #d0932a #e0a52e"),
    "mudhopper": ("#69bf14", "#f0b21a #d8a02c #f0c419 #f2c81c"), "doubleshot": ("#f06a10", "#f1e3c4 #f3e6c8"), "milkround": ("#3fb4ef", "#f4eedd"), "pinkbolt": ("#ea1677", "#ffe14a #d8a02c"), "parcelpost": ("#f7bd0c", "#c8231d"), "longweekend": ("#7a2fe4 #8a4cf2 #6d2ad6", "#ffd05a #ff9a3c #ffb15a #ff5f57 #f04a94 #e0408a"), "redseventy": ("#d0220f", "#f2e9d2 #f3ead4"), "starroller": ("#efe9dc #f1ede2", "#e6a92f #d99a2a #d9952a"),
    "wasp": ("#f4b400", "#15151a #17161a"), "longnose": ("#1263d6", "#f4b400"), "twinfang": ("#a9bfd6", "#ea5f08 #d5560a"), "redkite": ("#c4101c", "#ecebe6"), "puddle": ("#d9301c", "#f0ede4"), "biscuit": ("#c98d48", "#ecdcb6 #f1e3c0"), "ringwing": ("#f07a12", "#ecebe6"),
    "kingfisher": ("#0fae8c", "#142f86"), "hotpepper": ("#d8230f", "#19b8a2"), "moonliner": ("#eee5d2", "#16254f"),
    "dart": ("#f4f0e4", ""), "glider": ("#f3e6c6 #f1e3c2", "#2f69b8 #8fb0d6 #5b8fd0"), "looper": ("#ef2b5b #ff5a86 #c3175c #a5123f #ffa1b4 #ff8d8a", "#19b1c9 #0d6f9c #7fdbe2"), "mapwing": ("#efe5cc", "#2f6f8f"), "newsflyer": ("#d9d3c4 #d3cdbe", "#b5302a"), "giftwrap": ("#ee3a2f #b9212a", "#ffc83a"),
    "tuneglider": ("#e6d3a3 #e0cc9a", "#7d3b2c"), "blueprint": ("#1f66c8 #2f76d6 #4b8be0", "#9fc3ee #8db5e8 #7aa6e0"), "swallow": ("#6a4fd8 #5a3fc4 #5f45d0 #8f7bff #4a34ad", "#f0b93c"), "goldfoil": ("#ffc044 #d9962a", "#3b1c10"),
    "bumble": ("#ffbe00", "#1a1a1f #17161a"), "redladder": ("#e2280f #c4301c", "#efece4"), "minnow": ("#1fa6ff", "#0f62cc"), "dragonfly": ("#1cb84a #0d4a2a", "#b9e64a"), "doublewhisk": ("#f26a10 #b34a08", "#f1e7d0"), "gumdrop": ("#f01a7c #ff8fc0", "#f7f1ee #fff4f8"), "nightshift": ("#7d4dff #2a1c5c", "#f4d978"), "clockwork": ("#d6993f", "#f0e4c6"),
}


# Paper is one piece all over, so here every ink is named that belongs to neither zone. The rest, black print and pencil too, goes with the sheet.
PAPERS = {
    "dart": None, "glider": None, "looper": None, "giftwrap": None, "newsflyer": "", "tuneglider": "", "blueprint": "", "swallow": "#ff9ec4", "goldfoil": "",
    "mapwing": "#b3cf8e #86ab68 #86c1de #4e93b8 #5ba6cc #f3b33d #d8432f #8d5b4c #2f7d4f #f0c24b #6fb0d0 #5b8a4c #b0563f",
}
# What is drawn on a paint and goes with it: white lines on paper, the grain of wood
LINES = {"blueprint": "#f2f8ff #dbe8f8", "biscuit": "#7a4a22 #6b3c14 #e3ab5e #a36a2c #b06a26 #dfa353 #5a2f10 #7a3f12 #c98238 #8a5426 #cbb58a"}


# ---------------------------------------------------------------- the paints, as the vehicles were built with
lin = lambda h: np.array([x / 12.92 if x <= .04045 else ((x + .055) / 1.055) ** 2.4 for x in (int(h[i:i + 2], 16) / 255 for i in (1, 3, 5))])
to_lin = lambda a: np.where(a <= .04045, a / 12.92, ((a + .055) / 1.055) ** 2.4)
to_srgb = lambda a: np.where(a <= .0031308, a * 12.92, 1.055 * np.maximum(a, 1e-6) ** (1 / 2.4) - .055)


TOYS = set()        # colours that also come as moulded plastic, on riders


def used(text, table):
    """Every (hex, metalness, clearcoat) in a piece of code: written out, or by a name from the table. A bare hex is livery, on clearcoated paint."""
    out = {}
    for h, r, m, c in re.findall(r'"(#[0-9a-f]{6})", ([\d.]+), ([\d.]+), ([\d.]+)\)', text): out[h] = (float(m), float(c))
    for h, more in re.findall(r'paint\("(#[0-9a-f]{6})"([^)]*)\)', text): m = re.search(r"metal=([\d.]+)|, [\d.]+, ([\d.]+)", more); out[h] = (float(m[1] or m[2]) if m else .12, 1)
    for h in re.findall(r'toy\("(#[0-9a-f]{6})"', text): out.setdefault(h, (0, .55)); TOYS.add(h)
    for h in re.findall(r"#[0-9a-f]{6}", text): out.setdefault(h, (None, 1))
    for w in set(re.findall(r"\b[A-Z][A-Z_]+\b", re.sub(r'"[^"]*"', "", text))): out.update(table.get(w, {}))
    return out


def palettes():
    """What each vehicle is made of, and the colours of the print on it."""
    base, out = {}, {}
    for f in [os.path.join(ROOT, "tools/blender/build_vehicles.py")] + sorted(glob.glob(os.path.join(ROOT, "tools/blender/vehicles/*.py"))):
        text = open(f).read(); table = dict(base)
        for names, values in re.findall(r"^([A-Z][A-Z_, ]*?) = (.*)$", text, re.M):
            v = re.findall(r'paint\([^)]*\)|\([^()]*\)', values)
            for n, x in zip(names.split(", "), v): u = used(x, {}); table[n] = u
        if not base: base = dict(table)
        for d in re.split(r"\n(?=def )", text):
            m = re.match(r"def (\w+)\(\)", d)
            if not m: continue
            d = re.sub(r'v\.(glow|clear|chip) = (\([^)]*\)|"[^"]*")', "", d.split("\n\n\n")[0]); print_ = set(re.findall(r"#[0-9a-f]{6}", re.sub(r'(paint|toy)\("#[^)]*\)|"#[0-9a-f]{6}", [\d.]+, [\d.]+', "", d))) | ({"#17161a"} if re.search(r"\bINK\b|tiger", d) else set()); out[m[1]] = used(d, table), print_
    return out


# In every vehicle, whatever its code says: bare metal, plastic, rubber, chips down to primer and metal
ALWAYS = {"#a9adb4": (1, 0), "#3d4047": (1, 0), "#dfe2e6": (1, 0), "#b5623a": (1, 0), "#1b1c20": (0, 0), "#202227": (0, .6), "#141416": (0, 0), "#33241d": (0, 0), "#7a1418": (0, 0), "#1a1411": (.3, 0), "#7d7a74": (0, 0), "#b9babd": (.9, 0), "#767b84": (.7, 0)}


# ---------------------------------------------------------------- the glb
def load(id):
    b = open(os.path.join(ROOT, "public/models", id + ".glb"), "rb").read(); n = struct.unpack("<I", b[12:16])[0]; j = json.loads(b[20:20 + n]); data = b[28 + n:]
    def view(i, off=0): v = j["bufferViews"][i]; o = v.get("byteOffset", 0); return data[o + off:o + v["byteLength"]], v.get("byteStride")
    def arr(i):
        a = j["accessors"][i]; k = {"SCALAR": 1, "VEC2": 2, "VEC3": 3, "VEC4": 4}[a["type"]]; t = np.dtype({5120: "i1", 5121: "u1", 5122: "<i2", 5123: "<u2", 5125: "<u4", 5126: "<f4"}[a["componentType"]])
        raw, stride = view(a["bufferView"], a.get("byteOffset", 0)); stride = stride or t.itemsize * k
        x = np.ndarray((a["count"], k), t, raw, 0, (stride, t.itemsize)).copy()
        return x / np.iinfo(t).max if a.get("normalized") else x
    def image(t): t = j["textures"][t["index"]]; return np.asarray(Image.open(io.BytesIO(view(j["images"][t.get("source", t.get("extensions", {}).get("EXT_texture_webp", {}).get("source"))]["bufferView"])[0])).convert("RGB"), np.float32) / 255
    parts, done, col, pack = [], set(), None, None
    for node in j["nodes"]:
        if "mesh" not in node: continue
        T, S, Q = (np.array(node.get(k, d), float) for k, d in (("translation", (0, 0, 0)), ("scale", (1, 1, 1)), ("rotation", (0, 0, 0, 1))))
        for p in j["meshes"][node["mesh"]]["primitives"]:
            m = j["materials"][p["material"]]["pbrMetallicRoughness"]; at = p["attributes"]; x = arr(at["POSITION"]) * S; q = Q[:3]; x = x + 2 * np.cross(q, np.cross(q, x) + Q[3] * x) + T
            tex = "baseColorTexture" in m
            if tex and col is None: col, pack = image(m["baseColorTexture"]), image(m["metallicRoughnessTexture"])
            parts.append(dict(name=node["name"], pos=x, uv=arr(at["TEXCOORD_0"]) if tex else None, tri=arr(p["indices"]).reshape(-1, 3).astype(int), flat=None if tex else np.array(m["baseColorFactor"][:3]), first=node["mesh"] not in done))
        done.add(node["mesh"])
    return dict(id=id, col=col, pack=pack, parts=parts)


def spread(g):
    """For each texel: where on the vehicle it is, on which node (an index into parts) and on which piece. A piece is what was built in one go and of one material: triangles that hang together."""
    pos, node, piece, base = np.full((N * N, 3), np.nan, np.float32), np.full(N * N, -1, np.int16), np.full(N * N, -1, np.int32), 0
    for k, p in enumerate(g["parts"]):
        if p["uv"] is None or not p["first"]: continue
        _, same = np.unique(np.round(p["pos"] * 4000).astype(int), axis=0, return_inverse=True); t = same.reshape(-1)[p["tri"]]; label = np.arange(t.max() + 1)
        while True:
            m = label[t].min(1); new = label.copy()
            for c in range(3): np.minimum.at(new, t[:, c], m)
            new = new[new]
            if (new == label).all(): break
            label = new
        own = label[t[:, 0]] + base; base += len(label); uv = p["uv"] * N - .5; A, B, C = (uv[p["tri"][:, c]] for c in range(3)); lo = np.floor(np.minimum(np.minimum(A, B), C)).astype(int); size = (np.ceil(np.maximum(np.maximum(A, B), C)).astype(int) - lo).max(1) + 1
        d = (B - A)[:, 0] * (C - A)[:, 1] - (B - A)[:, 1] * (C - A)[:, 0]; step = 4
        while step <= 2 * N:      # triangles of about one size at a time
            for i in np.array_split(np.flatnonzero((size <= step) & (size > (step // 2 if step > 4 else 0)) & (abs(d) > 1e-9)), max(1, len(size) * step * step // 4000000)):
                if not len(i): continue
                o = np.stack(np.meshgrid(np.arange(step), np.arange(step)), -1).reshape(1, -1, 2) + lo[i][:, None]; q = o - A[i][:, None]; b, c = (B - A)[i][:, None], (C - A)[i][:, None]
                v, w = (q[..., 0] * c[..., 1] - q[..., 1] * c[..., 0]) / d[i][:, None], (b[..., 0] * q[..., 1] - b[..., 1] * q[..., 0]) / d[i][:, None]; ok = (v > -.02) & (w > -.02) & (v + w < 1.02) & (o >= 0).all(-1) & (o < N).all(-1); r, _ = np.nonzero(ok)
                x = p["pos"][p["tri"][i[r]]]; at = o[ok][:, 1] * N + o[ok][:, 0]; pos[at] = x[:, 0] + v[ok][:, None] * (x[:, 1] - x[:, 0]) + w[ok][:, None] * (x[:, 2] - x[:, 0]); node[at] = k; piece[at] = own[i[r]]
            step *= 2
    pos, node, piece = pos.reshape(N, N, 3), node.reshape(N, N), piece.reshape(N, N)
    for _ in range(8):          # the paint runs on a little past the edge of each piece, and so must the zones
        for ax, by in ((0, 1), (0, -1), (1, 1), (1, -1)): e = (piece < 0) & (np.roll(piece, by, ax) >= 0); pos[e], node[e], piece[e] = np.roll(pos, by, ax)[e], np.roll(node, by, ax)[e], np.roll(piece, by, ax)[e]
    return pos, node, piece


# ---------------------------------------------------------------- which paint is it
def box(a, r):
    """Mean over a square of 2r+1 texels."""
    for ax in (0, 1):
        pad = [(0, 0)] * a.ndim; pad[ax] = (r + 1, r); c = np.cumsum(np.pad(a, pad, mode="edge"), ax, dtype=np.float64); n = a.shape[ax]
        a = (np.take(c, range(2 * r + 1, n + 2 * r + 1), ax) - np.take(c, range(0, n), ax)) / (2 * r + 1)
    return a


GRIME = lin("#8a7a63")


def dusty(T, h):
    """How unlike a dark paint each texel is when there may be dust on it, which on black outshines the paint."""
    P = lin(h); a, b, c = P @ P, P @ GRIME, GRIME @ GRIME; u, v = T @ P, T @ GRIME; t = np.clip((a * v - b * u) / (a * c - b * b), 0, .3); s = np.clip((u - t * b) / a, .15, 1.3)
    return np.linalg.norm(T - s[..., None] * P - t[..., None] * GRIME, axis=-1) / (np.linalg.norm(T, axis=-1) + .012)


def looks(T, pack, h, finish):
    """How unlike a paint each texel is, whatever its shade."""
    P = lin(h); s = np.clip((T @ P) / (P @ P), .06, 1.3); s0 = np.clip(s, .22, 1.12); d = np.linalg.norm(T - s0[..., None] * P, axis=-1) / (np.linalg.norm(T, axis=-1) + .012)
    metal, coat = finish
    if metal is not None: d = d + .45 * np.abs(pack[..., 2] - metal)
    return d + .5 * np.maximum(pack[..., 0] - coat - .08, 0) + .12 * np.maximum(coat - pack[..., 0], 0)


def alike(h, q):
    """Two paints that cannot be told apart in light and shade."""
    a, b = lin(h), lin(q); return np.linalg.norm(a) < 2 * np.linalg.norm(b) and np.linalg.norm(b) < 2 * np.linalg.norm(a) and a @ b > .985 * np.linalg.norm(a) * np.linalg.norm(b)


def share(T, hard):
    """Softens the edge of a zone: each texel on it is a mix of the paint inside and whatever is outside, so how much of each?"""
    m = hard.astype(np.float32); near = box(m, 1); inside, outside = near > .999, near < .001; edge = ~(inside | outside); a = m.copy()
    fi, fo = box(inside.astype(np.float32), 3), box(outside.astype(np.float32), 3); P = box(T * inside[..., None], 3) / np.maximum(fi, 1e-6)[..., None]; Q = box(T * outside[..., None], 3) / np.maximum(fo, 1e-6)[..., None]
    d = P - Q; n = (d * d).sum(-1); ok = edge & (fi > .02) & (fo > .02) & (n > 1e-4); a[ok] = np.clip(((T - Q) * d).sum(-1)[ok] / n[ok], 0, 1); return a


def fill(best, holes, own):
    """Chips and scratches count as the paint round them on the same piece: what is worn off stays worn off in the shader."""
    best = np.where(holes, -1, best)
    for _ in range(40):
        if not (best < 0).any(): break
        new = best.copy()
        for ax, by in ((0, 1), (1, 1), (0, -1), (1, -1)): q = np.roll(best, by, ax); e = (new < 0) & (q >= 0) & (np.roll(own, by, ax) == own); new[e] = q[e]
        best = new
    return best


CHIPS = ("#7d7a74", "#b9babd")
# The sunset on the chopper runs from yellow to violet. Called grey, it takes a new paint by lightness alone and no hue of it is left behind.
GREY = {"longweekend": {2: "#c2a8a4"}}


def split(id, g, pal):
    T = to_lin(g["col"]); body, trim = (z.split() for z in ZONES[id]); inks, print_ = pal[id]; inks = inks if id in PAPERS else {**{h: (None, 1) for h in print_}, **ALWAYS, **inks}; keys = list(dict.fromkeys(body + trim + list(inks)))
    D = np.stack([looks(T, g["pack"], h, inks.get(h, (None, 1))) for h in keys]).astype(np.float32); pos, node, piece = spread(g)
    for k, h in enumerate(keys):
        if h in TOYS: D[k] = np.minimum(D[k], looks(T, g["pack"], h, (0, .55)))
        D[k] += (h not in body + trim) * .04      # in doubt it is one of the two
    best = D.argmin(0)
    if id not in PAPERS:        # first what each piece is made of, by its better lit texels, then its texels among only that, the print on it and its chips
        solid = np.array([h in inks and inks[h][0] is not None and h not in CHIPS for h in keys]); _, own = np.unique(piece, return_inverse=True); own = own.reshape(N, N); n = own.max() + 1; light = T.max(-1); sums = lambda x: np.bincount(own.ravel(), x.ravel(), n)
        first = np.searchsorted(np.sort(own.ravel()), np.arange(n)) + np.bincount(own.ravel(), minlength=n) // 2; mid = lambda x: x.ravel()[np.lexsort((x.ravel(), own.ravel()))][first]
        lit = mid(light)[own]; w = (np.sqrt(np.minimum(light, lit)) + .02) * (light > lit * .7); all_ = sums(w) + 1e-9; pack = g["pack"]
        coat, metal = (np.array([inks.get(h, (0, 1))[i] or 0 for h in keys]) for i in (1, 0)); shine = sums(np.minimum(pack[..., 0], 1) * w) / all_; iron = mid(pack[..., 2])
        dark = {k: dusty(T, h) for k, h in enumerate(keys) if solid[k] and lin(h).sum() < .15 and metal[k] < .4}
        cost = np.full((len(keys), n), 9.)
        for k in np.flatnonzero(solid):       # dirt dulls both, but nothing makes plastic shine or gives cream paint its flakes of metal
            d = sums(np.minimum(dark.get(k, D[k]), .35) * w) / all_ + (keys[k] not in body + trim) * .03
            for m, c in [(metal[k], coat[k])] + [(0, .55)] * (keys[k] in TOYS): cost[k] = np.minimum(cost[k], d + .2 * ((iron < .3 * m) | (iron > 1.2 * m + .03)) + .35 * np.maximum(c * .4 - shine, 0) + .5 * np.maximum(shine - c - .05, 0))
        made = cost.argmin(0); may = np.zeros((len(keys), n), bool); may[made, np.arange(n)] = True; rubber = np.zeros(n, bool); wheel = np.array([p["name"].startswith("wheel") for p in g["parts"]] + [False])[node]; rubber[np.unique(own[wheel])] = True; rubber &= np.isin(made, [k for k in dark if coat[k] == 0])
        for k in dark: D[k] = np.where(made[own] == k, np.minimum(D[k], dark[k]), D[k])
        for k, h in enumerate(keys):
            kin = [j for j, q in enumerate(keys) if any(q in z and h in z for z in (body, trim))] if lin(h).sum() > .15 else []; own_ = sums(w * (best == k)) / all_; mixed = cost.min(0) > .3; won = np.where(mixed & bool(kin), sums(w * np.isin(best, kin)) / all_, own_)       # on a piece of many paints the bright ones of one zone vote together
            good, twin = sums(D[k] * w * (best == k)) / all_, np.array([alike(h, q) for q in keys])[made] & (made != k)       # what looks like the paint of the piece is the paint of the piece
            may[k] |= (solid[k] | mixed & bool(kin)) & ~twin & (won > np.where(mixed | (lin(h).sum() > .15) & (good < .08 * won), .04, .12)) & (good < .2 * own_ + 1e-9)     # blades and the like have bands of several paints
            if h in print_: may[k] |= coat[made] == 1
            if h in body + trim and lin(h).sum() > .15: may[k] |= rubber; D[k] = np.where(rubber[own], np.where((D[k] < .35) & (T.sum(-1) > .17 * lin(h).sum()), D[k] - .2, 9), D[k])     # the coloured ring on a tyre
        if id in LINES: may[:len(body)] &= made < len(body)        # biscuits printed on the wings are food, and bare spars are wood
        for k, h in enumerate(keys):        # nor does a third colour share a piece with a zone it looks like, or the paint falls into specks of both
            if h not in body + trim: may[k] &= (made == k) | ~may[[j for j, q in enumerate(keys) if q in body + trim and alike(h, q)]].any(0)
        chips = [keys.index(h) for h in CHIPS]; painted = (may & (coat == 1)[:, None]).any(0) & (coat[made] == 1); may[chips] |= painted; may[:, own[piece < 0][0] if (piece < 0).any() else 0] = True
        best = np.where(may[:, own], D, 9).argmin(0); best = fill(best, np.isin(best, chips) & painted[own], own)
        black = np.isin(best, [k for k, h in enumerate(keys) if lin(h).sum() < .08 and h not in body + trim]) & painted[own]; core = box(black.astype(np.float32), 3) > .999; best = fill(best, black & (box(core.astype(np.float32), 4) < 1e-6), own)      # panel gaps and small letters: black stays black under any paint
    if id in LINES: lines = np.isin(best, [keys.index(h) for h in LINES[id].split()]); best = fill(best, lines if id in PAPERS else lines & np.isin(made, [keys.index(h) for h in body])[own], piece)
    rest = PAPERS.get(id); zone = np.array([1 if h in body else 2 if h in trim else int(rest is not None and h not in rest) for h in keys])[best]
    if id in WHERE: zone = WHERE[id](zone, pos, np.array([p["name"] for p in g["parts"]] + [""])[node], T)
    sure = (zone == 0) & (D.min(0) < .1) & (np.ptp(T, -1) > .4 * T.max(-1))        # printed or painted in a colour of its own
    return zone, np.where(sure, -9, piece), [(best == keys.index(z[0])) & (D[keys.index(z[0])] < .15) if z else zone == k + 1 for k, z in enumerate((body, trim))]


def dart(zone, pos, node, T):
    """A sheet of white paper has no second colour: its tail is dipped in paint."""
    return np.where((zone == 1) & (pos[..., 2] > 1.45), 2, zone)


def rounds(*at):
    """The white rounds behind black racing numbers stay as they are, or a black trim would swallow the number. Each is (z, y, radius) on a side, or (z, None, radius) on top."""
    def out(zone, pos, node, T):
        zone = zone.copy(); x, y, z = np.moveaxis(pos, -1, 0)
        for c, h, r in at: zone[(zone != 1) & (np.hypot(z - c, y - h if h else x) < r * 1.06) & ((abs(x) > .06) if h else (y > .9))] = 0
        return zone
    return out


def keep(test, *zones):
    """What only happens to have the colour of a zone: test(x, y, z) says where."""
    return lambda zone, pos, node, T: np.where(np.isin(zone, zones) & test(*np.moveaxis(pos, -1, 0)), 0, zone)


def broad(zone, pos, node, T):
    """Small print in the ink of the trim goes with the sheet: trim is only what hangs together with something broad."""
    ink = zone == 2; core = box(ink.astype(np.float32), 2) > .999
    for _ in range(200): core = ink & (box(core.astype(np.float32), 1) > 1e-6)
    return np.where(ink & ~core, 1, zone)


def milkround(zone, pos, node, T):
    """Milk is as white as the trim, and the word on the crate as blue as the paint."""
    x, y, z = np.moveaxis(pos, -1, 0); return np.where((zone == 2) & (abs(x) < .295) & (y > 1.0) & (z > .99) & (z < 1.55) | (zone == 1) & (abs(x) < .135) & (y > 1.06) & (y < 1.16) & (z > 1.574), 0, zone)


def moonliner(zone, pos, node, T):
    """The names on the ivory are too thin and dusty to tell from soot, so the places they are printed on say so."""
    x, y, z = np.moveaxis(pos, -1, 0); on = (((abs(x) > .1) & (z > -1.62) & (z < -.76) & (y > .15) & (y < .25)) | ((z > 1.03) & (z < 1.6) & (y > .663) & (y < .722)))
    return np.where(on & (zone >= 0) & (T.sum(-1) < .9), 2, zone)


def dragonfly(zone, pos, node, T):
    """The lime belly is so small a part of the shell that its vote is lost."""
    x, y, z = np.moveaxis(pos, -1, 0); r, g, b = np.moveaxis(T, -1, 0)
    return np.where((zone >= 0) & (node == "body") & (abs(x) < .44) & (z > -.45) & (z < .8) & (y < np.where(z > .45, .45, np.where(z > .2, .24, .16))) & (g > .1) & (r > .4 * g) & (b < .5 * g), 2, zone)


WHERE = dict(dart=dart, dragonfly=dragonfly, moonliner=moonliner, tuneglider=broad, newsflyer=broad, milkround=milkround, biscuit=keep(lambda x, y, z: (abs(x) < .1) & (z > 1.47) & (y > .47), 1, 2), redseventy=rounds((-.3, .84, .22), (1.05, 1.16, .15)), doubleshot=rounds((1, 1.15, .1), (.33, .83, .085), (1.02, None, .1)))


def clean(zone):
    """Single stray texels take the zone of those round them."""
    out = zone.copy()
    for z in (0, 1, 2): out[box((zone == z).astype(np.float32), 1) > .84] = z
    return out


def grow(T, zone, piece, paints):
    """Letters, chips and tyres leave a rim of texels where a bright paint is mixed with what lies on it. The rim goes wholly to the zone, as the game takes the mix apart and black and white stay as they are; half of it would leave a halo of the old colour."""
    for _ in range(2):
        most, to = np.full(zone.shape, .12), zone.copy()
        for z, P in enumerate(paints, 1):
            oo, su = P @ P, P.sum(); det = 3 * oo - su * su
            if det / (3 * oo) < .1: continue        # white and black have no rim that tells
            a = (3 * (T @ P) - su * T.sum(-1)) / det * np.sqrt(oo) / (np.linalg.norm(T, axis=-1) + .004); near = np.zeros(zone.shape, bool)
            for ax, by in ((0, 1), (0, -1), (1, 1), (1, -1)): near |= (np.roll(zone, by, ax) == z) & (np.roll(piece, by, ax) == piece)
            e = near & (zone == 0) & (a > most); to[e] = z; most[e] = a[e]
        zone = to
    return zone


def middle(T, near):
    """The paint where it is clean and lit."""
    q = T[near]; l = q.sum(-1); q = q[(l >= np.quantile(l, .65)) & (l <= np.quantile(l, .88))]; return np.median(q, 0) if len(q) else np.zeros(3)


def make(id, pal):
    g = load(id); T = to_lin(g["col"]); zone, piece, first = split(id, g, pal); zone = clean(zone); named = [(z.split() or [None])[0] if id in PAPERS else None for z in ZONES[id]]     # print on paper has one shade all over
    colours = [GREY.get(id, {}).get(z) or h or hexof(middle(T, f if f.mean() > .002 else zone == z)) for z, f, h in zip((1, 2), first, named)]; paints = [lin(h) for h in colours]
    grown = grow(T, zone, piece, paints); a, b = share(T, grown == 1), share(T, grown == 2); lone = lambda z: (grown == z) & (box((grown == 3 - z).astype(np.float32), 2) < 1e-6)
    for z, m, P in ((1, a, paints[0]), (2, b, paints[1])):
        if 1 - P.sum() ** 2 / (3 * (P @ P)) >= .1: m[lone(z)] = 1; m[(grown == 0) & (box((grown == 3 - z).astype(np.float32), 2) < 1e-6)] = 0
    s = np.maximum(a + b, 1); return a / s, b / s, colours, grown


def save(id, a, b):
    im = np.zeros((N, N, 3), np.uint8)
    for k, m in ((0, a), (1, b)): im[..., k] = np.round(np.clip(m * 1.1 - .05, 0, 1) * 5) * 51
    os.makedirs(OUT, exist_ok=True); Image.fromarray(im).save(os.path.join(OUT, id + ".webp"), lossless=True, quality=100, method=6)


def hexof(c): return "#" + "".join(f"{int(round(float(x) * 255)):02x}" for x in np.clip(to_srgb(c), 0, 1))


if __name__ == "__main__":
    pal = palettes(); old = dict(re.findall(r"^  (\w+): (\{.*\}),$", open(TS).read(), re.M)) if os.path.exists(TS) else {}
    for id in sys.argv[1:] or ZONES:
        a, b, (p, q), zone = make(id, pal); save(id, a, b); old[id] = f"{{ body: '{p}', trim: '{q}' }}"
        print(f"{id}: body {(zone == 1).mean():.0%} {p}, trim {(zone == 2).mean():.0%} {q}, {os.path.getsize(os.path.join(OUT, id + '.webp')) / 1024:.0f} KB")
    open(TS, "w").write("/** The clean, well-lit colour of each zone of each vehicle, as it is in its picture. Written by tools/zones.py. */\nexport const ZONES: Record<string, { body: string; trim: string }> = {\n" + "".join(f"  {k}: {old[k]},\n" for k in ZONES if k in old) + "};\n")
