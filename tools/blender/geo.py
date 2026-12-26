"""Small modelling kit. Everything is in game coordinates (x, y up, z); 1 unit is about 1 cm."""
import bpy, bmesh, math, os, sys, numpy as np
from mathutils import Matrix, Euler

COLLECT = []          # (page, material, Geo, tint, weight, smooth angle)


def lin(h):
    c = np.array([int(h[i:i + 2], 16) / 255 for i in (1, 3, 5)])
    return np.where(c <= .04045, c / 12.92, ((c + .055) / 1.055) ** 2.4)


class Geo:
    """v: (n,3); f: list of index tuples; uv: per-corner uv in centimetres, or None to box-project."""
    def __init__(self, v, f, uv=None, col=None): self.v = np.asarray(v, float).reshape(-1, 3); self.f = [tuple(int(i) for i in x) for x in f]; self.uv = uv; self.col = col

    def mapped(self, grain=None):
        if self.uv is None:
            size = np.ptp(self.v, axis=0); g = int(np.argmax(size)) if grain is None else grain; uv = []
            for f in self.f:
                p = self.v[list(f)]; n = np.zeros(3)
                for i in range(len(p)): n += np.cross(p[i] - p[0], p[(i + 1) % len(p)] - p[0])
                a = int(np.argmax(np.abs(n))); rest = [i for i in range(3) if i != a]
                if g in rest: rest = [g, [i for i in rest if i != g][0]]
                uv += [(q[rest[0]], q[rest[1]]) for q in p]
            self.uv = np.array(uv)
        return self

    def at(self, x=0, y=0, z=0, rx=0, ry=0, rz=0, s=1):
        self.mapped(); r = np.array(Matrix.Rotation(ry, 3, 'Y') @ Matrix.Rotation(rx, 3, 'X') @ Matrix.Rotation(rz, 3, 'Z'))
        return Geo((self.v * s) @ r.T + (x, y, z), self.f, self.uv * (s if np.isscalar(s) else 1), self.col)


def join(*gs):
    v, f, uv, n = [], [], [], 0
    for g in gs: g.mapped(); v.append(g.v); f += [tuple(i + n for i in x) for x in g.f]; uv.append(g.uv); n += len(g.v)
    return Geo(np.concatenate(v), f, np.concatenate(uv))


def from_bm(bm): 
    bm.verts.ensure_lookup_table(); bm.verts.index_update()
    g = Geo([v.co[:] for v in bm.verts], [[v.index for v in f.verts] for f in bm.faces]); bm.free(); return g


def box(w, h, d, r=.3, seg=2):
    """Rounded box standing on y=0, centred in x and z."""
    bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1)
    for v in bm.verts: v.co = (v.co.x * w, (v.co.y + .5) * h, v.co.z * d)
    if r: bmesh.ops.bevel(bm, geom=bm.edges[:], offset=min(r, w * .45, h * .45, d * .45), segments=seg, profile=.5, affect='EDGES')
    return from_bm(bm)


def cushion(w, h, d, puff=1.5, n=8, r=None):
    """Soft stuffed box: rounded all over with swollen faces and a faint seam line."""
    r = r or min(w, h, d) * .42; a = np.linspace(-1, 1, n + 1); v, f = [], []
    idx = {}
    def vert(p):
        k = tuple(np.round(p, 5))
        if k not in idx: idx[k] = len(v); v.append(p)
        return idx[k]
    for ax in range(3):
        for s in (-1, 1):
            o = [(ax + 1) % 3, (ax + 2) % 3]
            for i in range(n):
                for j in range(n):
                    q = []
                    for (x, y) in ((a[i], a[j]), (a[i + 1], a[j]), (a[i + 1], a[j + 1]), (a[i], a[j + 1])):
                        p = [0, 0, 0]; p[ax] = s; p[o[0]] = x; p[o[1]] = y; q.append(vert(tuple(p)))
                    f.append(q if s > 0 else q[::-1])
    c = np.array(v); half = np.array([w, h, d]) / 2; core = half - r
    # push grid towards the edges so the rounding gets the vertices
    c = np.sign(c) * np.abs(c) ** .7
    p = c * half; inner = np.clip(p, -core, core); dv = p - inner; L = np.linalg.norm(dv, axis=1, keepdims=True); p = inner + np.where(L > 1e-6, dv / np.maximum(L, 1e-6) * r, 0)
    thin = int(np.argmin(half)); o = [i for i in range(3) if i != thin]
    bulge = np.cos(np.clip(p[:, o[0]] / half[o[0]], -1, 1) * math.pi / 2) * np.cos(np.clip(p[:, o[1]] / half[o[1]], -1, 1) * math.pi / 2)
    p[:, thin] += np.sign(p[:, thin]) * bulge * puff
    p[:, 1] += h / 2
    return Geo(p, f)


def lathe(profile, seg=32, cap=False):
    """profile: [(radius, y)] from the bottom up on the outside; corners are kept sharp by angle."""
    v, f, uv, n = [], [], [], len(profile); L = [0]
    for i in range(1, n): L.append(L[-1] + math.dist(profile[i], profile[i - 1]))
    rmax = max(p[0] for p in profile)
    for r, y in profile:
        for s in range(seg): a = s / seg * 2 * math.pi; v.append((math.cos(a) * r, y, math.sin(a) * r))
    for i in range(n - 1):
        for s in range(seg):
            t = (s + 1) % seg; a, b, c, d = i * seg + s, (i + 1) * seg + s, (i + 1) * seg + t, i * seg + t; k = 2 * math.pi * rmax / seg
            quad = [(a, s * k, L[i]), (b, s * k, L[i + 1]), (c, (s + 1) * k, L[i + 1]), (d, (s + 1) * k, L[i])]
            if profile[i][0] < 1e-6: quad = [quad[0], quad[1], quad[2]]
            elif profile[i + 1][0] < 1e-6: quad = [quad[0], quad[1], quad[3]]
            f.append([q[0] for q in quad]); uv += [(q[1], q[2]) for q in quad]
    g = Geo(v, f, np.array(uv)); return g


def cyl(r0, r1, h, seg=24, e=.15):
    e = min(e, h * .3, max(r0, r1) * .4)
    return lathe([(0, 0), (max(0, r0 - e), 0), (r0, e), (r1, h - e), (max(0, r1 - e), h), (0, h)], seg)


def ball(r, seg=24, rings=14, sy=1.0): return lathe([(math.sin(i / rings * math.pi) * r if 0 < i < rings else 0, (-math.cos(i / rings * math.pi) * sy + sy) * r) for i in range(rings + 1)], seg)


def tube(pts, r, seg=8, closed=False):
    p = np.array(pts, float); n = len(p); v, f, uv = [], [], []; t = np.gradient(p, axis=0)
    if closed: t = np.roll(p, -1, 0) - np.roll(p, 1, 0)
    t /= np.linalg.norm(t, axis=1, keepdims=True); up = np.array([0, 1, 0.]) if abs(t[0][1]) < .9 else np.array([1, 0, 0.]); L = 0; rs = np.broadcast_to(r, n)
    for i in range(n):
        s = np.cross(t[i], up); s /= np.linalg.norm(s); up = np.cross(s, t[i])
        for k in range(seg): a = k / seg * 2 * math.pi; v.append(p[i] + (s * math.cos(a) + up * math.sin(a)) * rs[i])
    for i in range(n if closed else n - 1):
        j = (i + 1) % n; d = np.linalg.norm(p[j] - p[i])
        for k in range(seg):
            m = (k + 1) % seg; f.append((i * seg + k, j * seg + k, j * seg + m, i * seg + m)); q = 6.28 * rs[i] / seg; uv += [(L, k * q), (L + d, k * q), (L + d, (k + 1) * q), (L, (k + 1) * q)]
        L += d
    if not closed: f += [tuple(range(seg)), tuple((n - 1) * seg + k for k in range(seg))[::-1]]; uv += [(0, 0)] * (2 * seg)
    return Geo(v, f, np.array(uv, float))


def slab(poly, h, r=.1):
    """Flat shape in x,y extruded along z, centred on z."""
    bm = bmesh.new(); vs = [bm.verts.new((x, y, -h / 2)) for x, y in poly]; f = bm.faces.new(vs)
    ex = bmesh.ops.extrude_face_region(bm, geom=[f]); 
    for e in ex['geom']:
        if isinstance(e, bmesh.types.BMVert): e.co.z += h
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
    if r: bmesh.ops.bevel(bm, geom=[e for e in bm.edges if len(e.link_faces) == 2 and e.calc_face_angle() > .8], offset=r, segments=1, affect='EDGES')
    bmesh.ops.triangulate(bm, faces=[f for f in bm.faces if len(f.verts) > 4]); return from_bm(bm)


def sheet(w, h, nx=1, ny=1, fn=None):
    """Upright card facing +z, bottom centre at the origin. UVs run 0..1 for printed art."""
    v, f, uv = [], [], []
    for j in range(ny + 1):
        for i in range(nx + 1): v.append((w * (i / nx - .5), h * j / ny, 0))
    v = np.array(v, float)
    if fn: v = np.array([fn(*p) for p in v])
    for j in range(ny):
        for i in range(nx):
            a = j * (nx + 1) + i; f.append((a, a + 1, a + nx + 2, a + nx + 1)); uv += [(i / nx, j / ny), ((i + 1) / nx, j / ny), ((i + 1) / nx, (j + 1) / ny), (i / nx, (j + 1) / ny)]
    return Geo(v, f, np.array(uv))


def curtain(w, h, folds, amp=3.0, seed=0):
    """Hanging cloth facing +z, gathered at the top."""
    rng = np.random.default_rng(seed); ph = rng.uniform(0, 6, 3); nx, ny = folds * 7, 7
    def fn(x, y, z):
        u = x / w + .5; low = 1 - y / h; a = amp * (.55 + .45 * low)
        s = math.sin(u * folds * 2 * math.pi + .5 * math.sin(u * 9 + ph[0])); return (x * (1 + .05 * low) + math.sin(low * 2 + ph[1]) * .8 * low, y, a * s * (.85 + .15 * math.sin(u * 23 + ph[2])))
    g = sheet(w, h, nx, ny, fn); g.uv = g.uv * (w * 1.6, h); return g


def blob(parts, voxel, smooth=8, faces=4000):
    """Melts ellipsoids [(centre, radii, rz)] into one organic shape."""
    bm = bmesh.new()
    for c, r, rz in parts:
        r = (r, r, r) if np.isscalar(r) else r; m = Matrix.Translation(c) @ Matrix.Rotation(rz, 4, 'Z') @ Matrix.Diagonal((*r, 1)); bmesh.ops.create_icosphere(bm, subdivisions=3, radius=1, matrix=m)
    me = bpy.data.meshes.new('blob'); bm.to_mesh(me); bm.free(); o = bpy.data.objects.new('blob', me); bpy.context.scene.collection.objects.link(o)
    m = o.modifiers.new('r', 'REMESH'); m.mode = 'VOXEL'; m.voxel_size = voxel; m = o.modifiers.new('s', 'SMOOTH'); m.factor = .5; m.iterations = smooth
    ev = o.evaluated_get(bpy.context.evaluated_depsgraph_get()); n = len(ev.data.polygons) * 2
    m = o.modifiers.new('d', 'DECIMATE'); m.ratio = min(1, faces / max(1, n)); ev = o.evaluated_get(bpy.context.evaluated_depsgraph_get()); d = ev.data
    g = Geo([v.co[:] for v in d.vertices], [p.vertices[:] for p in d.polygons]); bpy.data.objects.remove(o); return g


def apart(g, gap=.05):
    """Thin things drawn from both sides: moves the back faces a hair behind the front ones, or each would shade the other black."""
    seen = {}; twin = []; _, same = np.unique(np.round(g.v, 3), axis=0, return_inverse=True); same = np.ravel(same)
    for i, x in enumerate(g.f):
        k = tuple(sorted(int(same[j]) for j in x))
        if k in seen: twin.append(i)
        else: seen[k] = i
    if not twin: return g
    n = len(g.v); normal = np.zeros((n, 3))
    for i in twin:
        p = g.v[list(g.f[i])]; q = np.zeros(3)
        for j in range(1, len(p) - 1): q += np.cross(p[j] - p[0], p[j + 1] - p[0])
        for j in g.f[i]: normal[j] += q
    normal /= np.maximum(np.linalg.norm(normal, axis=1, keepdims=True), 1e-9); g.v = np.concatenate([g.v, g.v + normal * gap]); twin = set(twin)
    g.f = [tuple(j + n for j in x) if i in twin else x for i, x in enumerate(g.f)]
    if g.col is not None: g.col = np.concatenate([g.col, g.col])
    return g


INSIDE = {}  # where a solid seems to have been built inside out, by line of source


def check(g):
    """Notes closed or nearly closed shapes whose faces point inwards."""
    c = g.v.mean(0); out = tot = 0.
    for x in g.f:
        p = g.v[list(x)]
        for j in range(1, len(p) - 1): q = np.cross(p[j] - p[0], p[j + 1] - p[0]); d = p.mean(0) - c; out += float(q @ d); tot += float(np.linalg.norm(q) * np.linalg.norm(d))
    if tot and out / tot < -.35:
        s = sys._getframe(2); where = []
        while s and len(where) < 3:
            n = os.path.basename(s.f_code.co_filename)
            if n not in ('geo.py', 'build_rooms.py'): where.append(f'{n}:{s.f_lineno}')
            s = s.f_back
        INSIDE[' < '.join(where)] = INSIDE.get(' < '.join(where), 0) + 1


def add(page, mat, geo, tint='#ffffff', weight=1.0, angle=38):
    check(geo); had = len(geo.v); apart(geo.mapped())
    if not isinstance(tint, str) and len(geo.v) > had: tint = np.concatenate([tint, tint])
    COLLECT.append((page, mat, geo.mapped(), tint, weight, angle)); return geo


def to_objects(tiles):
    """Joins everything collected into one mesh per page. tiles: material -> centimetres per texture repeat (0 keeps 0..1 uvs)."""
    out = {}
    for page in dict.fromkeys(c[0] for c in COLLECT):
        items = [c for c in COLLECT if c[0] == page]; v, f, uv, col, wt, mi, sharp, n = [], [], [], [], [], [], [], 0; mats = list(dict.fromkeys(c[1] for c in items))
        rng = np.random.default_rng(5)
        for _, mat, g, tint, w, ang in items:
            v.append(g.v * (1, 1, -1)); f += [tuple(i + n for i in x) for x in g.f]; n += len(g.v); t = tiles.get(mat, 0)
            uv.append(g.uv / t + rng.random(2) if t else g.uv); k = len(g.uv)
            c = lin(tint) if isinstance(tint, str) else None
            col.append(np.tile(c, (k, 1)) if c is not None else np.asarray(tint)[[i for x in g.f for i in x]])
            wt += [w] * len(g.f); mi += [mats.index(mat)] * len(g.f); sharp += [ang] * len(g.f)
        p = np.concatenate(v)[:, [0, 2, 1]]; me = bpy.data.meshes.new(page); me.from_pydata(p.tolist(), [], f); 
        me.uv_layers.new(name='UVMap').data.foreach_set('uv', np.concatenate(uv).astype(np.float32).ravel()); me.uv_layers.new(name='Light')
        a = me.color_attributes.new('Col', 'FLOAT_COLOR', 'CORNER'); c = np.concatenate(col); a.data.foreach_set('color', np.c_[c, np.ones(len(c))].astype(np.float32).ravel())
        a = me.attributes.new('weight', 'FLOAT', 'FACE'); a.data.foreach_set('value', np.array(wt, np.float32))
        me.polygons.foreach_set('material_index', np.array(mi, np.int32)); me.polygons.foreach_set('use_smooth', np.ones(len(f), bool))
        for m in mats: me.materials.append(bpy.data.materials[m])
        me.update(); me.set_sharp_from_angle(angle=math.radians(38)); o = bpy.data.objects.new(page, me); bpy.context.scene.collection.objects.link(o)
        m = o.modifiers.new('wn', 'WEIGHTED_NORMAL'); m.keep_sharp = True; m.weight = 60; out[page] = o
    COLLECT.clear(); return out
