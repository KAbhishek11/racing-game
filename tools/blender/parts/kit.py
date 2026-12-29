"""What the small parts for the workshop are made with (props.py, wheels.py, paper.py): shapes, stuffs, one baked texture set, a light glb.

    import os, sys; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); from kit import *
    def cone():
        t = Toy("cone"); orange = Look("#f2560a", .55, layers=[tone(), grain(60, .001), scuff("#f7b48c")])
        t.lathe([(.2, 0), (.03, .5), (0, .5)], orange); return t
    run([cone, ...])

    OUT=/tmp/claude-502/custom/<you>/bl tools/blend.sh "$PWD/tools/blender/parts/props.py" cone,duck [--draft] [--no-build] [--no-look]

Builds public/custom/parts/<name>.glb and looks at the finished file from three sides ($OUT/look_<name>.png).
Axes as in Blender: +Y is the nose (game -z), +Z is up; a tail trails towards -Y. Units are the game's.
Every shape is drawn in its own axes and put in place with m=at(..) @ rot(..); a Look sees the shape's own axes (S.x, S.y, S.z), so a stripe stays on it wherever it goes.
Things that move by themselves are drawn in place `with t.on("spin_z", pivot)`: they become a mesh of that name with its origin there. Note that names count in game axes: Blender z is the game's y, so a propeller lying flat is "spin_y".
"""
import bpy, bmesh, json, math, os, random, struct, sys
import numpy as np
from mathutils import Matrix, Vector

ROOT = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", ".."))
OUT = os.path.join(ROOT, "public", "custom", "parts")
TMP = os.environ.get("TMPDIR", "/tmp")
PI = math.pi


def rgb(h): return tuple(int(h[i:i + 2], 16) / 255 for i in (1, 3, 5))
def linear(h): return h if not isinstance(h, str) else tuple(x / 12.92 if x <= .04045 else ((x + .055) / 1.055) ** 2.4 for x in rgb(h)) + (1.0,)
def rot(axis, deg): return Matrix.Rotation(math.radians(deg), 4, axis)
def at(x=0, y=0, z=0): return Matrix.Translation((x, y, z))
def scale(x, y=None, z=None): return Matrix.Diagonal((x, x if y is None else y, x if z is None else z, 1))
def towards(a, b):
    """Puts a shape drawn along +z between two points."""
    a, b = Vector(a), Vector(b); return Matrix.Translation(a) @ (b - a).to_track_quat("Z", "Y").to_matrix().to_4x4()


def spline(rows, sub=4, closed=False):
    """Catmull-Rom through rows of numbers."""
    r = np.asarray(rows, float); n = len(r)
    if n < 3 or sub < 2: return r
    get = (lambda i: r[i % n]) if closed else (lambda i: r[min(max(i, 0), n - 1)]); out = []
    for i in range(n if closed else n - 1):
        a, b, c, d = get(i - 1), get(i), get(i + 1), get(i + 2)
        for t in np.arange(sub) / sub: out.append(.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3))
    return np.array(out if closed else out + [r[-1]])


# ---------------------------------------------------------------- stuffs
class Nodes:
    """Small helpers so that a shader reads as arithmetic. Each takes sockets or plain numbers."""
    def __init__(self, tree): self.t = tree; tree.nodes.clear()
    def new(self, kind, **kw):
        n = self.t.nodes.new(kind)
        for k, val in kw.items(): setattr(n, k, val)
        return n
    def wire(self, a, b):
        if isinstance(a, (int, float, tuple)):
            for l in list(b.links): self.t.links.remove(l)
            b.default_value = a
        else: self.t.links.new(a, b)
    def math(self, op, a, b=0, clamp=False):
        n = self.new("ShaderNodeMath", operation=op, use_clamp=clamp); self.wire(a, n.inputs[0]); self.wire(b, n.inputs[1]); return n.outputs[0]
    def mul(self, *a):
        o = a[0]
        for q in a[1:]: o = self.math("MULTIPLY", o, q)
        return o
    def add(self, *a):
        o = a[0]
        for q in a[1:]: o = self.math("ADD", o, q)
        return o
    def inv(self, a): return self.math("SUBTRACT", 1, a, True)
    def max(self, a, b): return self.math("MAXIMUM", a, b)
    def min(self, a, b): return self.math("MINIMUM", a, b)
    def abs(self, a): return self.math("ABSOLUTE", a)
    def sin(self, a): return self.math("SINE", a)
    def fract(self, a): return self.math("FRACT", a)
    def step(self, a, lo, hi):
        """0 below lo, 1 above hi, a slope between."""
        return self.math("DIVIDE", self.math("SUBTRACT", a, lo), hi - lo, True)
    def between(self, a, lo, hi, soft=.002): return self.mul(self.step(a, lo - soft, lo + soft), self.inv(self.step(a, hi - soft, hi + soft)))
    def mix(self, f, a, b):
        n = self.new("ShaderNodeMix", data_type="RGBA"); self.wire(f, n.inputs[0]); self.wire(linear(a), n.inputs[6]); self.wire(linear(b), n.inputs[7]); return n.outputs[2]
    def fmix(self, f, a, b):
        n = self.new("ShaderNodeMix", data_type="FLOAT"); self.wire(f, n.inputs[0]); self.wire(a, n.inputs[2]); self.wire(b, n.inputs[3]); return n.outputs[0]
    def attr(self, name): return self.new("ShaderNodeAttribute", attribute_name=name).outputs["Vector"]
    def xyz(self, v): n = self.new("ShaderNodeSeparateXYZ"); self.wire(v, n.inputs[0]); return n.outputs
    def vec(self, x=0, y=0, z=0):
        n = self.new("ShaderNodeCombineXYZ")
        for i, q in enumerate((x, y, z)): self.wire(q, n.inputs[i])
        return n.outputs[0]
    def noise(self, v, scale, lo=None, hi=None, detail=4, stretch=None):
        if stretch: s = self.new("ShaderNodeMapping"); self.wire(v, s.inputs[0]); s.inputs["Scale"].default_value = stretch; v = s.outputs[0]
        n = self.new("ShaderNodeTexNoise"); self.wire(v, n.inputs["Vector"]); n.inputs["Scale"].default_value = scale; n.inputs["Detail"].default_value = detail; o = n.outputs[0]
        return o if lo is None else self.step(o, lo, hi)
    def cells(self, v, scale, feature="F1", rand=1.0):
        """Voronoi cells: distance to the middle, and a random colour for each."""
        n = self.new("ShaderNodeTexVoronoi", feature=feature); self.wire(v, n.inputs["Vector"]); n.inputs["Scale"].default_value = scale; n.inputs["Randomness"].default_value = rand; return n.outputs[0], n.outputs[1]
    def picture(self, path, u, w, data=False, wrap="CLIP"):
        n = self.new("ShaderNodeTexImage", extension=wrap); n.image = bpy.data.images.load(path, check_existing=True)
        if data: n.image.colorspace_settings.name = "Non-Color"
        self.t.links.new(self.vec(u, w), n.inputs[0]); return n.outputs[0], n.outputs[1]


class Look:
    """A stuff: colour, roughness, metalness, clearcoat and layers that work on them in turn. A layer is any function of S:
    S.col, S.rough, S.metal, S.coat, S.h (height in units, becomes the normals); S.x S.y S.z S.p (place in the shape's own axes), S.pos (in the toy),
    S.up (which way the surface looks: 1 up, -1 down), S.r S.ang (round its z axis; ang -.5 to .5), S.aux (three numbers per vertex, see Toy.sculpt), S.id (random per shape), S.edge (1 on outer edges), S.ao, S.N (arithmetic).
    round: how far edges are rounded in the baked normals, which costs no triangles. shade: how much hollows darken; little for what light goes through."""
    def __init__(self, color, rough=.5, metal=0, coat=0, layers=(), round=.006, shade=1.0): self.shade = shade; self.color, self.rough, self.metal, self.coat, self.layers, self.round = color, rough, metal, coat, list(layers), round
    def but(self, color=None, more=(), **kw):
        o = Look(color or self.color, self.rough, self.metal, self.coat, self.layers + list(more), self.round, self.shade)
        for k, v in kw.items(): setattr(o, k, v)
        return o


def over(S, f, color=None, rough=None, metal=None, coat=None, h=None):
    """Lays another stuff over the one below where f is 1."""
    N = S.N
    if color is not None: S.col = N.mix(f, S.col, color)
    if rough is not None: S.rough = N.fmix(f, S.rough, rough)
    if metal is not None: S.metal = N.fmix(f, S.metal, metal)
    if coat is not None: S.coat = N.fmix(f, S.coat, coat)
    if h is not None: S.h = N.add(S.h, N.mul(f, h))


def tone(amount=.16, scale=7):
    """No real thing has one even colour."""
    def f(S): n = S.N.new("ShaderNodeHueSaturation"); S.N.wire(S.N.add(1 - amount / 2, S.N.mul(S.N.noise(S.pos, scale, .3, .7), amount)), n.inputs["Value"]); S.N.wire(linear(S.col) if isinstance(S.col, str) else S.col, n.inputs["Color"]); S.col = n.outputs[0]
    return f
def grain(scale=60, height=.001, rough=.1, stretch=None, detail=3):
    def f(S): n = S.N.noise(S.p, scale, detail=detail, stretch=stretch); S.h = S.N.add(S.h, S.N.mul(n, height)); S.rough = S.N.add(S.rough, S.N.mul(S.N.add(n, -.5), rough))
    return f
def scuff(color, amount=.8, scale=28, rough=None, metal=None, coat=None, h=-.0006):
    """Worn through on outer edges."""
    def f(S): over(S, S.N.mul(S.edge, S.N.noise(S.pos, scale, .62 - .25 * amount, .68 - .2 * amount, 6), min(1, amount + .15)), color, rough, metal, coat, h)
    return f
def spots(color, amount=.5, scale=40, rough=None, metal=None, coat=None, h=None):
    """Nicks and stains anywhere."""
    def f(S): over(S, S.N.noise(S.pos, scale, .78 - .22 * amount, .81 - .22 * amount, 5), color, rough, metal, coat, h)
    return f
def grime(color="#3a3026", amount=.6, rough=.8):
    """Dirt in the hollows."""
    def f(S): over(S, S.N.mul(S.N.inv(S.N.step(S.ao, .35, .95)), S.N.noise(S.pos, 14, .25, .6), amount), color, rough, None, 0)
    return f
def scratches(color="#ffffff", amount=.3, scale=1.0, long=(70, 3, 70), rough=.6):
    def f(S): over(S, S.N.mul(S.N.noise(S.pos, scale, .68, .72, 2, long), amount), color, rough)
    return f
def band(axis, lo, hi, color=None, rough=None, metal=None, coat=None, h=None, soft=.002, wobble=0):
    """A stripe between two heights along x, y, z, r or ang."""
    def f(S):
        a = getattr(S, axis)
        if wobble: a = S.N.add(a, S.N.mul(S.N.add(S.N.noise(S.p, 18), -.5), wobble))
        over(S, S.N.between(a, lo, hi, soft), color, rough, metal, coat, h)
    return f
def seam(axis="x", where=0, width=.003, height=.0018, color=None):
    """The line where two halves of a mould met."""
    def f(S): over(S, S.N.between(getattr(S, axis), where - width / 2, where + width / 2, width * .4), color, h=height)
    return f
def ribs(axis="z", every=.02, height=.003, lo=-9, hi=9):
    def f(S): S.h = S.N.add(S.h, S.N.mul(S.N.sin(S.N.mul(getattr(S, axis), 2 * PI / every)), S.N.between(getattr(S, axis), lo, hi, every * .2), height))
    return f
def glitter(colors, scale=110, where=None):
    """Flakes stuck on: each its own shade and its own tilt."""
    def f(S):
        N = S.N; d, c = N.cells(S.p, scale); q = N.xyz(c); r = N.new("ShaderNodeValToRGB"); r.color_ramp.interpolation = "CONSTANT"; e = r.color_ramp.elements
        while len(e) < len(colors): e.new(.5)
        for i, h in enumerate(colors): e[i].position = i / len(colors); e[i].color = linear(h)
        N.wire(q[0], r.inputs[0]); w = where(S) if where else 1.0; over(S, w, r.outputs[0], N.fmix(q[1], .18, .5), .75, 0, N.mul(N.add(q[2], N.mul(d, -scale * .5)), .0035))
    return f
def printed(path, u, w, rough=None, coat=None):
    """Lays a picture on; u and w are functions of S that give 0 to 1 across it. Its alpha counts."""
    def f(S): c, a = S.N.picture(path, u(S), w(S)); over(S, a, c, rough, None, coat)
    return f


class Shade:
    """The state a Look's layers work on."""
    def __init__(self, N, look):
        self.N = N; self.p, self.pos, self.aux = N.attr("loc"), N.new("ShaderNodeTexCoord").outputs["Object"], N.xyz(N.attr("aux")); self.x, self.y, self.z = N.xyz(self.p)[:3]; self.id = N.xyz(N.attr("sid"))[0]
        self.r = N.math("SQRT", N.add(N.mul(self.x, self.x), N.mul(self.y, self.y))); self.ang = N.math("DIVIDE", N.math("ARCTAN2", self.y, self.x), 2 * PI)
        geo = N.new("ShaderNodeNewGeometry"); self.up = N.xyz(geo.outputs["Normal"])[2]; wide = N.new("ShaderNodeBevel", samples=12); wide.inputs["Radius"].default_value = max(.006, look.round * 1.5); d = N.new("ShaderNodeVectorMath", operation="DOT_PRODUCT"); N.wire(wide.outputs[0], d.inputs[0]); N.wire(geo.outputs["Normal"], d.inputs[1])
        ao = N.new("ShaderNodeAmbientOcclusion", samples=16); ao.inputs["Distance"].default_value = .06; self.ao = ao.outputs["AO"]; self.edge = N.mul(N.step(N.inv(d.outputs["Value"]), .03, .16), N.step(self.ao, .6, .8))
        self.col, self.rough, self.metal, self.coat, self.h = linear(look.color), look.rough, look.metal, look.coat, 0.0


# ---------------------------------------------------------------- shapes
class Shape:
    def __init__(self, v, f, look, loc=None, normals=None, weight=1.0, angle=40, aux=None):
        self.v, self.f, self.look, self.weight, self.angle, self.normals = np.asarray(v, float).reshape(-1, 3), [tuple(int(i) for i in q) for q in f], look, weight, angle, normals
        self.loc = self.v if loc is None else np.asarray(loc, float); self.aux = np.zeros((len(self.v), 3)) if aux is None else aux; self.group, self.sculpt = "body", False


def moved(p, m): m = np.array(m); return p @ m[:3, :3].T + m[:3, 3]
def flips(m): return m is not None and m.to_3x3().determinant() < 0


class Toy:
    """weight: how many texels a shape gets for its size (1 is usual, .3 for undersides). angle: edges sharper than this stay sharp."""
    size, quality, over = 512, 74, 2
    def __init__(self, name, seed=1): self.name, self.shapes, self.high, self.pivots, self.group, self.rnd = name, [], [], {"body": (0, 0, 0)}, "body", random.Random(seed)

    def on(self, name, pivot=(0, 0, 0)):
        t = self; t.pivots[name] = pivot
        class Swap:
            def __enter__(s): s.old = t.group; t.group = name
            def __exit__(s, *a): t.group = s.old
        return Swap()

    def add(self, v, f, look, m=None, bev=0, seg=1, wound=False, mirror=False, warp=None, **k):
        """Any mesh. bev: really rounded edges. wound: keep the sides as the faces were drawn (needed for open shapes). warp: a last bend of all points, given and giving an (n, 3) array in the toy's axes."""
        me = bpy.data.meshes.new("p"); me.from_pydata([tuple(p) for p in v], [], [tuple(int(i) for i in q) for q in f]); bm = bmesh.new(); bm.from_mesh(me); bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-6)
        if not wound: bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
        if bev: bmesh.ops.bevel(bm, geom=[e for e in bm.edges if len(e.link_faces) == 2 and e.calc_face_angle(0) > .5], offset=bev, segments=seg, profile=.5, affect="EDGES", clamp_overlap=True)
        bm.verts.index_update(); loc = np.array([q.co[:] for q in bm.verts]); fs = [[q.index for q in x.verts] for x in bm.faces]; bm.free(); bpy.data.meshes.remove(me)
        for mm in (m or Matrix(),) + ((scale(-1, 1, 1) @ (m or Matrix()),) if mirror else ()):
            p = moved(loc, mm); p = warp(p) if warp else p; s = Shape(p, [q[::-1] for q in fs] if flips(mm) else fs, look, loc, **k); s.group = self.group; self.shapes.append(s)
        return self.shapes[-1]

    def lathe(self, prof, look, seg=20, m=None, ends=False, squash=None, **k):
        """Turns [(radius, height)...] about z, from the bottom up on the outside and down again on the inside. ends: close it if it does not end on the axis. squash(points): to bend it out of round."""
        v, f, rows = [], [], []; wound = k.pop("wound", True)
        for r, h in prof:
            if r < 1e-5: rows.append([len(v)] * seg); v.append((0, 0, h)); continue
            rows.append(list(range(len(v), len(v) + seg))); v += [(math.cos(2 * PI * i / seg) * r, math.sin(2 * PI * i / seg) * r, h) for i in range(seg)]
        for a, b in zip(rows, rows[1:]):
            for i in range(seg):
                q = [a[i], a[(i + 1) % seg], b[(i + 1) % seg], b[i]]; q = [x for j, x in enumerate(q) if x not in q[:j]]
                if len(q) > 2: f.append(q)
        if ends:
            for row, flip in ((rows[0], True), (rows[-1], False)):
                if row[0] != row[1]: f.append(row[::-1] if flip else row[:])
        if squash: v = squash(np.array(v))
        return self.add(v, f, look, m=m, wound=wound, **k)

    def grid(self, rows, look, closed=False, **k):
        """A skin over rows of points, each row equally long. closed: each row is a ring. Seen from outside the rings run anticlockwise about the way they are stacked."""
        R = np.asarray(rows, float); n, c = R.shape[:2]; f = [[i * c + j, i * c + (j + 1) % c, (i + 1) * c + (j + 1) % c, (i + 1) * c + j] for i in range(n - 1) for j in range(c if closed else c - 1)]
        if k.pop("ends", False): f += [list(range(c))[::-1], [(n - 1) * c + j for j in range(c)]]
        return self.add(R.reshape(-1, 3), f, look, wound=k.pop("wound", True), **k)

    def pipe(self, pts, r, look, seg=8, sub=1, closed=False, flat=1.0, **k):
        """A tube along points. r may be a list, one for each point given; flat squeezes its section."""
        P = np.asarray(pts, float); R = np.broadcast_to(np.asarray(r, float), (len(P),)); q = spline(np.c_[P, R], sub, closed); P, R = q[:, :3], q[:, 3]; n = len(P); rows = []
        t = np.gradient(P, axis=0) if not closed else np.roll(P, -1, 0) - np.roll(P, 1, 0); t /= np.linalg.norm(t, axis=1, keepdims=True); up = np.array([.13, .21, 1.]) if abs(t[0][2]) < .9 else np.array([1., .1, 0])
        for i in range(n): a = np.cross(t[i], up); a /= np.linalg.norm(a); up = np.cross(a, t[i]); rows.append([P[i] + (a * math.cos(w) + up * math.sin(w) * flat) * R[i] for w in 2 * PI * np.arange(seg) / seg])
        if closed: rows.append(rows[0])
        return self.grid(rows, look, closed=True, ends=not closed, wound=False, **k)

    def box(self, x, y, z, look, m=None, bev=.006, seg=1, **k):
        """Middle at the origin."""
        v = [(a * x / 2, b * y / 2, c * z / 2) for c in (-1, 1) for a, b in ((-1, -1), (1, -1), (1, 1), (-1, 1))]
        return self.add(v, [(3, 2, 1, 0), (4, 5, 6, 7)] + [(i, (i + 1) % 4, 4 + (i + 1) % 4, 4 + i) for i in range(4)], look, m=m, bev=min(bev, min(x, y, z) * .4), seg=seg, **k)

    def slab(self, poly, thick, look, **k):
        """An outline in x, y, drawn anticlockwise, with its middle at z = 0."""
        n = len(poly); v = [(x, y, z) for z in (-thick / 2, thick / 2) for x, y in poly]
        return self.add(v, [list(range(n))[::-1], [n + i for i in range(n)]] + [[i, (i + 1) % n, n + (i + 1) % n, n + i] for i in range(n)], look, **k)

    def leaf(self, rows, look, thick=.004, **k):
        """A thin sheet seen from both sides: rows of points, once for each side, a little apart."""
        R = np.asarray(rows, float); a = np.gradient(R, axis=0); b = np.gradient(R, axis=1); n = np.cross(b, a); n /= np.maximum(np.linalg.norm(n, axis=2, keepdims=True), 1e-9)
        self.grid(R + n * thick / 2, look, **k); return self.grid((R - n * thick / 2)[:, ::-1], look, **k)

    def sculpt(self, sdf, lo, hi, look, tris=1200, res=110, aux=None, m=None, weight=1.0, zones=None, smooth=True):
        """An organic form from a signed distance function of an (n, 3) array. The fine surface is baked onto one of about `tris` triangles.
        aux(points) -> (n, 3): numbers a Look reads as S.aux, for example the difference of two distances to change colour exactly where they meet."""
        v, f = nets(sdf, lo, hi, res); g = slope(sdf, v); me = bpy.data.meshes.new("s"); me.from_pydata(v.tolist(), [], f.tolist()); ob = bpy.data.objects.new("s", me); bpy.context.scene.collection.objects.link(ob)
        d = ob.modifiers.new("d", "DECIMATE"); d.ratio = min(1, tris / (2 * len(f))); ev = ob.evaluated_get(bpy.context.evaluated_depsgraph_get()).data; lv = np.array([q.co[:] for q in ev.vertices]); lf = [tuple(p.vertices) for p in ev.polygons]; bpy.data.objects.remove(ob)
        lv -= slope(sdf, lv) * np.clip(sdf(lv), -.01, .01)[:, None]; mm = m or Matrix(); r3 = np.array(mm.to_3x3()); turn = np.linalg.inv(r3).T
        for vv, ff, gg, store in ((v, f, g, self.high), (lv, lf, slope(sdf, lv, 1.5), self.shapes)):
            nn = gg @ turn.T; nn /= np.linalg.norm(nn, axis=1, keepdims=True); s = Shape(moved(vv, mm), [q[::-1] for q in ff] if flips(mm) else ff, look, vv, nn if smooth else None, weight, 180, None if aux is None else np.asarray(aux(vv), float).reshape(-1, 3)); s.group, s.sculpt = self.group, True; store.append(s)
        return self.shapes[-1]


# signed distances, for sculpt: p is an (n, 3) array
def ball(p, c, r):
    """r may be three radii."""
    q = p - np.asarray(c, float); r = np.broadcast_to(np.asarray(r, float), (3,)); k0 = np.linalg.norm(q / r, axis=1); k1 = np.linalg.norm(q / r ** 2, axis=1); return np.where(k1 < 1e-9, -r.min(), k0 * (k0 - 1) / np.maximum(k1, 1e-9))
def limb(p, a, b, ra, rb):
    """A stick with round ends, thicker at one."""
    a, b = np.asarray(a, float), np.asarray(b, float); d = b - a; t = np.clip((p - a) @ d / (d @ d), 0, 1); return np.linalg.norm(p - a - t[:, None] * d, axis=1) - (ra + (rb - ra) * t)
def chain(p, pts, rs, k=.02, sub=4):
    """Limbs through points, for necks and tails."""
    q = spline(np.c_[np.asarray(pts, float), rs], sub); d = np.full(len(p), 9.)
    for a, b in zip(q, q[1:]): d = np.minimum(d, limb(p, a[:3], b[:3], a[3], b[3]))
    return d
def melt(a, b, k=.03): h = np.maximum(k - np.abs(a - b), 0) / k; return np.minimum(a, b) - h * h * k * .25
def carve(a, b, k=.01): return -melt(-a, b, k)
def tilted(p, c, axis, deg): return (p - np.asarray(c, float)) @ np.array(rot(axis, deg).to_3x3())
def slope(sdf, p, e=.5):
    e *= .002; g = np.stack([sdf(p + d) - sdf(p - d) for d in np.eye(3) * e], 1); return g / np.maximum(np.linalg.norm(g, axis=1, keepdims=True), 1e-12)


def nets(sdf, lo, hi, res):
    """Surface nets: one vertex in every cell the surface crosses, then pulled onto it."""
    lo, hi = np.array(lo, float), np.array(hi, float); h = (hi - lo).max() / res; n = np.ceil((hi - lo) / h).astype(int) + 1; ax = [lo[i] + np.arange(n[i]) * h for i in range(3)]; G = np.stack(np.meshgrid(*ax, indexing="ij"), -1)
    F = np.concatenate([sdf(q) for q in np.array_split(G.reshape(-1, 3), 24)]).reshape(n); cells = n - 1; total = np.zeros(tuple(cells) + (3,)); count = np.zeros(tuple(cells)); O = [(0, 0, 0), (1, 0, 0), (0, 1, 0), (1, 1, 0), (0, 0, 1), (1, 0, 1), (0, 1, 1), (1, 1, 1)]
    cut = lambda o: tuple(slice(o[i], o[i] + cells[i]) for i in range(3))
    for a in range(8):
        for i in range(3):
            if O[a][i]: continue
            b = tuple(O[a][j] + (j == i) for j in range(3)); fa, fb = F[cut(O[a])], F[cut(b)]; x = (fa < 0) != (fb < 0); t = np.where(x, fa / np.where(x, fa - fb, 1), 0); q = np.stack([O[a][j] + (t if j == i else 0 * t) for j in range(3)], -1); total += q * x[..., None]; count += x
    on = count > 0; idx = np.full(tuple(cells), -1); idx[on] = np.arange(on.sum()); v = lo + (np.argwhere(on) + total[on] / count[on][:, None]) * h; faces = []
    for i in range(3):
        j, k = (i + 1) % 3, (i + 2) % 3; s = [slice(None)] * 3; e = [slice(None)] * 3; s[i], e[i] = slice(0, -1), slice(1, None); a, b = F[tuple(s)], F[tuple(e)]; w = np.argwhere((a < 0) != (b < 0)); w = w[(w[:, j] > 0) & (w[:, k] > 0) & (w[:, j] < cells[j]) & (w[:, k] < cells[k])]; inside = a[tuple(w.T)] < 0; dj, dk = np.eye(3, dtype=int)[j], np.eye(3, dtype=int)[k]
        q = np.stack([idx[tuple((w - o).T)] for o in (dj + dk, dk, 0 * dj, dj)], 1); q[~inside] = q[~inside][:, ::-1]; faces.append(q)
    for _ in range(3): v -= slope(sdf, v) * np.clip(sdf(v), -h, h)[:, None]
    return v, np.concatenate(faces)


# ---------------------------------------------------------------- baking
def use_cycles(sc, samples):
    sc.render.engine = "CYCLES"; sc.cycles.samples = samples; sc.cycles.use_denoising = False; prefs = bpy.context.preferences.addons["cycles"].preferences
    try:
        prefs.compute_device_type = "METAL"; prefs.get_devices()
        for d in prefs.devices: d.use = d.type == "METAL"
        sc.cycles.device = "GPU"
    except TypeError: sc.cycles.device = "CPU"


def stuff(look):
    """The shader a Look is baked from. Returns the material and what is needed to switch between passes."""
    m = bpy.data.materials.new("stuff"); m.use_nodes = True; N = Nodes(m.node_tree); S = Shade(N, look)
    for l in look.layers: l(S)
    soft = N.new("ShaderNodeBevel", samples=16); soft.inputs["Radius"].default_value = look.round; bump = N.new("ShaderNodeBump"); bump.inputs["Distance"].default_value = 1; bump.inputs["Strength"].default_value = 1
    if look.round: N.wire(soft.outputs[0], bump.inputs["Normal"])
    if not isinstance(S.h, float): N.wire(S.h, bump.inputs["Height"])
    bsdf, emit, out = N.new("ShaderNodeBsdfPrincipled"), N.new("ShaderNodeEmission"), N.new("ShaderNodeOutputMaterial"); N.wire(bump.outputs[0], bsdf.inputs["Normal"]); target = N.new("ShaderNodeTexImage"); m.node_tree.nodes.active = target
    return m, N, {"color": S.col if not isinstance(S.col, str) else linear(S.col), "pack": N.vec(S.coat, S.rough, S.metal), "mask": N.vec(1.0, float(look.shade), 0.0)}, bsdf, emit, out, target


def gather(shapes, looks):
    """All shapes in one mesh, with what the shaders read."""
    V, F, L, A, I, sid, n = [], [], [], [], [], [], 0
    for i, s in enumerate(shapes): V.append(s.v); F += [tuple(a + n for a in q) for q in s.f]; L.append(s.loc); A.append(s.aux); I += [looks.index(s.look)] * len(s.f); sid.append(np.tile(random.Random(i * 7 + 1).random(), (len(s.v), 3))); n += len(s.v)
    return np.concatenate(V), F, np.concatenate(L), np.concatenate(A), np.concatenate(sid), np.array(I, np.int32)


def make(name, V, F, attrs=(), mats=(), which=None, uv=None, normals=None, keep=None):
    """A mesh object from arrays; keep: which faces."""
    corners = np.concatenate([[0], np.cumsum([len(q) for q in F])]); pick = range(len(F)) if keep is None else np.flatnonzero(keep); used = sorted({a for i in pick for a in F[i]}); back = {a: i for i, a in enumerate(used)}; loops = np.concatenate([np.arange(corners[i], corners[i + 1]) for i in pick]).astype(int)
    me = bpy.data.meshes.new(name); me.from_pydata(V[used].tolist(), [], [[back[a] for a in F[i]] for i in pick])
    for k, d in attrs: me.attributes.new(k, "FLOAT_VECTOR", "POINT").data.foreach_set("vector", d[used].astype(np.float32).ravel())
    for m in mats: me.materials.append(m)
    if which is not None: me.polygons.foreach_set("material_index", which[list(pick)])
    me.polygons.foreach_set("use_smooth", np.ones(len(me.polygons), bool))
    if uv is not None: me.uv_layers.new(name="UVMap").data.foreach_set("uv", uv[loops].astype(np.float32).ravel())
    if normals is not None: me.normals_split_custom_set(normals[loops].tolist())
    ob = bpy.data.objects.new(name, me); bpy.context.scene.collection.objects.link(ob); return ob


def activate(ob): bpy.ops.object.select_all(action="DESELECT"); ob.select_set(True); bpy.context.view_layer.objects.active = ob


def prepare(t):
    """Unwraps the light mesh and finds its normals."""
    looks = list(dict.fromkeys(s.look for s in t.shapes)); V, F, L, A, sid, which = gather(t.shapes, looks); ob = make("low", V, F); me = ob.data; owner = np.concatenate([[i] * len(s.f) for i, s in enumerate(t.shapes)]); at_v = np.concatenate([[i] * len(s.v) for i, s in enumerate(t.shapes)])
    e = np.array([x.vertices[:] for x in me.edges]); limit = np.radians([s.angle for s in t.shapes])[at_v[e[:, 0]]]; bm = bmesh.new(); bm.from_mesh(me); bm.edges.ensure_lookup_table(); sharp = np.array([len(x.link_faces) != 2 or x.calc_face_angle(0) > limit[i] for i, x in enumerate(bm.edges)]); bm.free(); (me.attributes.get("sharp_edge") or me.attributes.new("sharp_edge", "BOOLEAN", "EDGE")).data.foreach_set("value", sharp)
    w = ob.modifiers.new("n", "WEIGHTED_NORMAL"); w.keep_sharp, w.weight = True, 80; activate(ob); bpy.ops.object.modifier_apply(modifier="n"); N = np.empty(len(me.loops) * 3, np.float32); me.corner_normals.foreach_get("vector", N); N = N.reshape(-1, 3).astype(float); lv = np.array([a for q in F for a in q]); start = 0
    for s in t.shapes:
        if s.normals is not None: k = (lv >= start) & (lv < start + len(s.v)); N[k] = s.normals[lv[k] - start]
        start += len(s.v)
    bpy.ops.object.mode_set(mode="EDIT"); bpy.ops.mesh.select_all(action="SELECT"); bpy.ops.uv.smart_project(angle_limit=math.radians(64), island_margin=.004, area_weight=.2, margin_method="FRACTION"); bm = bmesh.from_edit_mesh(me); uv = bm.loops.layers.uv.verify()
    for face in bm.faces:
        k = t.shapes[owner[face.index]].weight
        for l in face.loops: l[uv].uv *= k
    bmesh.update_edit_mesh(me); bpy.ops.uv.select_all(action="SELECT"); bpy.ops.uv.pack_islands(rotate=True, scale=True, margin_method="FRACTION", margin=.005, shape_method="CONCAVE"); bpy.ops.object.mode_set(mode="OBJECT")
    U = np.empty(len(me.loops) * 2, np.float32); me.uv_layers.active.data.foreach_get("uv", U); bpy.data.objects.remove(ob); return looks, V, F, (("loc", L), ("aux", A), ("sid", sid)), which, U.reshape(-1, 2), N, owner


def spread(a, known, steps):
    """Fills the gaps between islands from their borders, so that smaller mip levels do not bleed."""
    a, known = a.copy(), known.copy()
    for _ in range(steps):
        total, n = np.zeros_like(a), np.zeros(known.shape)
        for ax, d in ((0, 1), (0, -1), (1, 1), (1, -1)): k = np.roll(known, d, ax); total += np.roll(a, d, ax) * k[..., None]; n += k
        new = ~known & (n > 0); a[new] = total[new] / n[new][:, None]; known |= new
    a[~known] = a[known].mean(0); return a


def bake(t, low, draft):
    """Bakes colour, finish and normals; organic forms are read off their fine surface."""
    looks, V, F, attrs, which, U, NN, owner = low; stuffs = [stuff(l) for l in looks]; mats = [s[0] for s in stuffs]; sculpted = np.array([t.shapes[i].sculpt for i in owner]); every = make("every", V, F, attrs, mats, which, U, NN); fine = part = rest = None
    if t.high:
        hV, hF, hL, hA, hs, hw = gather(t.high, looks); hs = np.concatenate([attrs[2][1][np.concatenate([[i] * len(s.v) for i, s in enumerate(t.shapes)]) == j][:1].repeat(len(s.v), 0) for j, s in zip([i for i, s in enumerate(t.shapes) if s.sculpt], t.high)])
        fine = make("fine", hV, hF, (("loc", hL), ("aux", hA), ("sid", hs)), mats, hw); part = make("part", V, F, attrs, mats, which, U, NN, sculpted)
        if not sculpted.all(): rest = make("rest", V, F, attrs, mats, which, U, NN, ~sculpted)
    sc = bpy.context.scene; sc.world = bpy.data.worlds.new("bake"); sc.world.light_settings.distance = .25; size, ov = (256, 1) if draft else (t.size, t.over); big, px = size * ov, {}
    seen = {}   # where a pass over the light mesh, or over the fine one, put anything at all
    for name, kind, samples in (("mask", "EMIT", 4), ("color", "EMIT", 6), ("pack", "EMIT", 6), ("normal", "NORMAL", 16), ("ao", "AO", 64)):
        use_cycles(sc, max(4, samples // 4) if draft else samples); done = None
        for high in (False, True) if t.high else (False,):
            if not high and sculpted.all(): continue
            img = bpy.data.images.new(name, big, big, alpha=True, float_buffer=True); img.colorspace_settings.name = "Non-Color"
            for m, N, chan, bsdf, emit, out, target in stuffs:
                target.image = img
                if kind == "EMIT": N.wire(chan[name], emit.inputs[0]); N.wire(emit.outputs[0], out.inputs[0])
                else: N.wire(bsdf.outputs[0], out.inputs[0])
            for o in (every, fine, part, rest):
                if o: o.hide_render = o.hide_viewport = (o is every) == high
            activate(part if high else every)
            if high: fine.select_set(True)
            bpy.ops.object.bake(type=kind, margin=0, use_clear=True, use_selected_to_active=high, cage_extrusion=.02 if high else 0, max_ray_distance=.05 if high else 0); a = np.empty(big * big * 4, np.float32); img.pixels.foreach_get(a); a = a.reshape(big, big, 4); hit = seen.setdefault(high, a[..., 0] > .99)
            if done is None: done, known = a[..., :3].copy(), hit
            else: done[hit] = a[..., :3][hit]; known = known | hit
            for s in stuffs: s[6].image = None
            bpy.data.images.remove(img)
        px[name] = spread(done, known, 8 * ov).reshape(size, ov, size, ov, 3).mean((1, 3))
    ao = np.clip(px["ao"][..., :1], 0, 1); color = np.clip(px["color"], 0, 1) * (1 - px["mask"][..., 1:2] * .65 * (1 - ao ** .85)); color = np.where(color <= .0031308, color * 12.92, 1.055 * np.power(np.maximum(color, 1e-6), 1 / 2.4) - .055); pack = np.clip(px["pack"], 0, 1); pack[..., 1] = np.clip(pack[..., 1], .06, 1); pack[..., 0] *= np.clip(ao[..., 0] * 1.5 - .1, 0, 1); images = {}
    for name, data, space in (("color", color, "sRGB"), ("pack", pack, "Non-Color"), ("normal", px["normal"], "Non-Color")):
        img = bpy.data.images.new(f"{t.name}_{name}", size, size); img.colorspace_settings.name = space; img.pixels.foreach_set(np.concatenate([data, np.ones((size, size, 1))], -1).astype(np.float32).ravel()); img.filepath_raw = os.path.join(TMP, f"{t.name}_{name}.png"); img.file_format = "PNG"; img.save(); images[name] = img
    for o in (every, fine, part, rest):
        if o: bpy.data.objects.remove(o)
    return images


def final_material(images):
    m = bpy.data.materials.new("body"); m.use_nodes = True; N = Nodes(m.node_tree); b, o = N.new("ShaderNodeBsdfPrincipled"), N.new("ShaderNodeOutputMaterial"); N.wire(b.outputs[0], o.inputs[0])
    tex = {k: N.new("ShaderNodeTexImage", image=i) for k, i in images.items()}; sep = N.new("ShaderNodeSeparateColor"); nm = N.new("ShaderNodeNormalMap")
    N.wire(tex["color"].outputs[0], b.inputs["Base Color"]); N.wire(tex["pack"].outputs[0], sep.inputs[0]); N.wire(sep.outputs[1], b.inputs["Roughness"]); N.wire(sep.outputs[2], b.inputs["Metallic"]); N.wire(tex["normal"].outputs[0], nm.inputs["Color"]); N.wire(nm.outputs[0], b.inputs["Normal"])
    # The occlusion slot points at the packed image too, so its red channel (the clearcoat mask) survives the export.
    g = bpy.data.node_groups.new("glTF Material Output", "ShaderNodeTree"); g.interface.new_socket("Occlusion", in_out="INPUT", socket_type="NodeSocketFloat"); n = N.new("ShaderNodeGroup"); n.node_tree = g; N.wire(sep.outputs[0], n.inputs[0]); return m


def squeeze(path):
    """Stores normals and UVs as 16-bit integers (KHR_mesh_quantization, which three.js reads natively)."""
    raw = open(path, "rb").read(); n = struct.unpack("<I", raw[12:16])[0]; doc = json.loads(raw[20:20 + n]); blob = raw[28 + n:]; views = doc["bufferViews"]; data = [blob[b.get("byteOffset", 0):b.get("byteOffset", 0) + b["byteLength"]] for b in views]; seen = set()
    for prim in (q for m in doc["meshes"] for q in m["primitives"]):
        for key, width in (("NORMAL", 3), ("TEXCOORD_0", 2)):
            i = prim["attributes"].get(key)
            if i is None or i in seen: continue
            seen.add(i); acc = doc["accessors"][i]; b = acc["bufferView"]; a = np.frombuffer(data[b], np.float32).reshape(-1, width)
            if width == 3: out = np.zeros((len(a), 4), np.int8); out[:, :3] = np.round(np.clip(a, -1, 1) * 127); acc["componentType"] = 5120; views[b]["byteStride"] = 4
            else: out = np.round(np.clip(a, 0, 1) * 65535).astype(np.uint16); acc["componentType"] = 5123
            acc["normalized"] = True; acc.pop("min", None); acc.pop("max", None); data[b] = out.tobytes()
    blob = b""
    for b, d in zip(views, data): b["byteOffset"], b["byteLength"] = len(blob), len(d); blob += d + b"\0" * (-len(d) % 4)
    doc["buffers"][0]["byteLength"] = len(blob)
    for k in ("extensionsUsed", "extensionsRequired"): doc[k] = sorted(set(doc.get(k, [])) | {"KHR_mesh_quantization"})
    text = json.dumps(doc, separators=(",", ":")).encode(); text += b" " * (-len(text) % 4); open(path, "wb").write(struct.pack("<4sII", b"glTF", 2, 28 + len(text) + len(blob)) + struct.pack("<I4s", len(text), b"JSON") + text + struct.pack("<I4s", len(blob), b"BIN\0") + blob)


def finish(t, draft=False):
    low = prepare(t); looks, V, F, attrs, which, U, NN, owner = low; mat = final_material(bake(t, low, draft)); root = bpy.data.objects.new(t.name, None); bpy.context.scene.collection.objects.link(root); tris = 0
    for g, pivot in t.pivots.items():
        keep = np.array([t.shapes[i].group == g for i in owner])
        if not keep.any(): continue
        o = make(g, V - np.array(pivot), F, (), [mat], None, U, NN, keep); o.location = pivot; o.parent = root; tris += sum(len(F[i]) - 2 for i in np.flatnonzero(keep))
    os.makedirs(OUT, exist_ok=True); path = os.path.join(OUT, t.name + ".glb"); bpy.ops.object.select_all(action="DESELECT"); root.select_set(True)
    for o in root.children_recursive: o.select_set(True)
    bpy.ops.export_scene.gltf(filepath=path, export_format="GLB", use_selection=True, export_yup=True, export_vertex_color="NONE", export_animations=False, export_skins=False, export_morph=False, export_image_format="WEBP", export_image_quality=t.quality); squeeze(path)
    lo, hi = V.min(0), V.max(0); print(f"BUILT {t.name}: {tris} triangles, {os.path.getsize(path) / 1024:.0f} KB, {'draft, ' if draft else ''}x {lo[0]:.2f} to {hi[0]:.2f}, y {lo[1]:.2f} to {hi[1]:.2f}, z {lo[2]:.2f} to {hi[2]:.2f}")


# ---------------------------------------------------------------- a look at the finished file
def look(name, size=460, samples=48):
    """The exported file under studio lights, from in front, the side and behind; what the game loads, not what was meant."""
    bpy.ops.wm.read_factory_settings(use_empty=True); sc = bpy.context.scene; use_cycles(sc, samples); sc.cycles.use_denoising = True; bpy.ops.import_scene.gltf(filepath=os.path.join(OUT, name + ".glb")); obs = [o for o in sc.objects if o.type == "MESH"]; bpy.context.view_layer.update(); P = np.concatenate([moved(np.array([q.co[:] for q in o.data.vertices]), o.matrix_world) for o in obs]); mid, reach = (P.min(0) + P.max(0)) / 2, np.linalg.norm(P - (P.min(0) + P.max(0)) / 2, axis=1).max()
    for o in obs:
        for s in o.material_slots:
            b = s.material.node_tree.nodes.get("Principled BSDF"); b.inputs["Coat Roughness"].default_value = .08; s.material.use_backface_culling = True
            if b.inputs["Roughness"].links and not b.inputs["Coat Weight"].links: s.material.node_tree.links.new(b.inputs["Roughness"].links[0].from_node.outputs[0], b.inputs["Coat Weight"])
    me = bpy.data.meshes.new("g"); z = P[:, 2].min(); me.from_pydata([(-60, -60, z), (60, -60, z), (60, 60, z), (-60, 60, z)], [], [[0, 1, 2, 3]]); g = bpy.data.objects.new("g", me); m = bpy.data.materials.new("floor"); m.use_nodes = True; b = m.node_tree.nodes["Principled BSDF"]; b.inputs["Base Color"].default_value = linear("#a9a59d"); b.inputs["Roughness"].default_value = .55; me.materials.append(m); sc.collection.objects.link(g)
    w = bpy.data.worlds.new("w"); sc.world = w; w.use_nodes = True; bg = w.node_tree.nodes["Background"]; bg.inputs[0].default_value, bg.inputs[1].default_value = (.55, .6, .7, 1), .45; sc.view_settings.view_transform = "AgX"; sc.view_settings.look = "AgX - Medium High Contrast"
    for loc, s, power in (((-4, 3, 6), 3, 750), ((5, -2, 4), 2, 260), ((0, -6, 5), 4, 260)): d = bpy.data.lights.new("l", "AREA"); d.size, d.energy = s * reach, power * reach ** 2; o = bpy.data.objects.new("l", d); o.location = Vector(mid) + Vector(loc) * reach; o.rotation_euler = (-Vector(loc)).to_track_quat("-Z", "Y").to_euler(); sc.collection.objects.link(o)
    cam = bpy.data.objects.new("c", bpy.data.cameras.new("c")); cam.data.lens = 60; cam.data.clip_start = .01; sc.collection.objects.link(cam); sc.camera = cam; r = sc.render; r.resolution_x = r.resolution_y = size; r.image_settings.file_format = "PNG"; shots = []
    for i, eye in enumerate(((.62, .9, .42), (1, -.08, .2), (-.5, -.95, .55))):
        e = Vector(eye).normalized() * reach * 4.3; cam.location = Vector(mid) + e; cam.rotation_euler = (-e).to_track_quat("-Z", "Y").to_euler(); r.filepath = os.path.join(TMP, f"shot_{name}_{i}.png"); bpy.ops.render.render(write_still=True); im = bpy.data.images.load(r.filepath); a = np.empty(size * size * 4, np.float32); im.pixels.foreach_get(a); shots.append(a.reshape(size, size, 4))
    s = np.concatenate(shots, 1); im = bpy.data.images.new("sheet", size * 3, size); im.pixels.foreach_set(s.ravel()); im.filepath_raw, im.file_format = os.path.join(TMP, f"look_{name}.png"), "PNG"; im.save()


def run(toys):
    """names (comma apart, or all) --draft (quick and coarse) --no-build --no-look"""
    argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []; names = [n for a in argv if not a.startswith("--") for n in a.split(",")]
    for fn in toys:
        if names and fn.__name__ not in names: continue
        try:
            if "--no-build" not in argv: bpy.ops.wm.read_factory_settings(use_empty=True); finish(fn(), "--draft" in argv)
            if "--no-look" not in argv: look(fn.__name__, samples=16 if "--draft" in argv else 48)
        except Exception: import traceback; print(f"FAILED {fn.__name__}"); traceback.print_exc(file=sys.stdout)
