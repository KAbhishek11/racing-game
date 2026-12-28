"""Eight toy motorbikes, each with a little jointed plastic rider: Garage Scramble's own."""
from __main__ import *
from mathutils.bvhtree import BVHTree

PEG = ("#8d9198", .36, 1, 0)
RIM = ("#c9cdd2", .2, 1, 0)
INKY = ("#0a0c11", .06, 0, .85)      # visors and sunglasses
LENS, AMBER, TAIL = ("#f8f1da", .1, 0, .85), ("#ff9a1c", .2, 0, .8), ("#c3121b", .16, 0, .85)
STRAP, HIDE = ("#4a2a17", .62, 0, 0), ("#6b3c20", .55, 0, .25)
TOOTH = ("#f4efe2", .4, 0, .5)
def toy(h, rough=.42): return (h, rough, 0, .55)      # moulded plastic: glossy, but the livery stays off it
def lerp(a, b, t): return tuple(p + (q - p) * t for p, q in zip(a, b))


def along(a, b):
    a, b = Vector(a), Vector(b); d = b - a
    return at(*a) @ d.to_track_quat("Z", "Y").to_matrix().to_4x4(), d.length


def knee(a, b, l1, l2, pole):
    """Where a limb of two bones bends. Too far apart, and the bones grow a little."""
    a, b = Vector(a), Vector(b); d = b - a; L = d.length; k = max(1, L * 1.015 / (l1 + l2)); l1 *= k; l2 *= k
    t = (L * L + l1 * l1 - l2 * l2) / (2 * L); u = d / L; p = Vector(pole); p = (p - u * p.dot(u)).normalized()
    return tuple(a + u * t + p * math.sqrt(max(0, l1 * l1 - t * t)))


class Bike(Vehicle):
    def __init__(self, name, seed, glow): super().__init__(name, seed); self.glow = glow; self.ends = []

    def add(self, verts, faces, mat, bev=.018, seg=2, **k): super().add(verts, faces, mat, bev=0 if bev < .011 else bev, seg=1 if bev < .024 else seg, **k)

    # ------------------------------------------------------------ shapes
    @staticmethod
    def hull(rows, seg=16, sub=3, fat=2.4, low=1, up=False, x=0, caps=True):
        """A smooth body along a line in the bike's middle plane. rows: (y, z, half width, half height); fat 2 is an oval, 5 almost a box; low: width of the belly against the back; up: sections stand upright, not square to the line."""
        rs = spline(rows, sub); p = 2 / fat; bend = lambda c: math.copysign(abs(c) ** p, c); n = len(rs); ns, verts, faces = [], [], []
        for i in range(n):
            a, b = rs[max(0, i - 1)], rs[min(n - 1, i + 1)]; d = Vector((b[0] - a[0], b[1] - a[1])); d = d.normalized() if d.length > 1e-6 else Vector((0, 1)); ns.append(Vector((0, 1)) if up else Vector((-d.y, d.x)))
        if sum(q.y - q.x * .3 for q in ns) < 0: ns = [-q for q in ns]
        for (y, z, w, h, *_), q in zip(rs, ns):
            for i in range(seg):
                a = (i + .5) / seg * 2 * math.pi; s = math.sin(a); k = 1 - (1 - low) * max(0, -s); verts.append((x + bend(math.cos(a)) * w * k, y + q.x * bend(s) * h, z + q.y * bend(s) * h))
        faces += [[r * seg + i, r * seg + (i + 1) % seg, (r + 1) * seg + (i + 1) % seg, (r + 1) * seg + i] for r in range(n - 1) for i in range(seg)]
        if caps: faces += [list(range(seg))[::-1], [(n - 1) * seg + i for i in range(seg)]]
        return verts, faces

    def sweep(self, rows, mat, mirror=False, m=None, **k): self.add(*self.hull(rows, **k), mat, bev=0, mirror=mirror, m=m)

    def cyl(self, a, b, r, mat, r2=None, seg=10, mirror=True):
        m, L = along(a, b); self.lathe((0, 0, 0), "z", [(r, 0), (r if r2 is None else r2, L)], mat, seg=seg, m=m, mirror=mirror)

    def limb(self, a, b, r0, r1, mat, seg=9, mirror=True):
        m, L = along(a, b); self.lathe((0, 0, 0), "z", [(0, -r0), (r0 * .72, -r0 * .7), (r0, 0), (r1, L), (r1 * .72, L + r1 * .7), (0, L + r1)], mat, seg=seg, m=m, mirror=mirror)

    def ball(self, c, r, mat, seg=10, mirror=False, m=None, tall=1):
        self.lathe(c, "z", [(0, -r * tall), (r * .5, -r * .87 * tall), (r * .87, -r * .5 * tall), (r, 0), (r * .87, r * .5 * tall), (r * .5, r * .87 * tall), (0, r * tall)], mat, seg=seg, mirror=mirror, m=m)

    def patch(self, m, r, az, el, mat, out=.006, n=8, k=4, axis="z", mirror=False, deep=.02, size=(1, 1, 1)):
        """A piece of a sphere's skin in degrees: visors, stripes, helmet shells. 'z': az round from the front, el up; 'x': az over the crown from the front, el to the side."""
        def put(a, e, q):
            a, e = math.radians(a), math.radians(e); d = (math.sin(a) * math.cos(e), math.cos(a) * math.cos(e), math.sin(e)) if axis == "z" else (math.sin(e), math.cos(a) * math.cos(e), math.sin(a) * math.cos(e))
            return tuple(c * s * q for c, s in zip(d, size))
        g = lambda i, j, q: put(az[0] + (az[1] - az[0]) * i / n, el[0] + (el[1] - el[0]) * j / k, q); W = k + 1; verts = [g(i, j, r + out) for i in range(n + 1) for j in range(W)]; faces = [[i * W + j, (i + 1) * W + j, (i + 1) * W + j + 1, i * W + j + 1] for i in range(n) for j in range(k)]
        rim = [(i, 0) for i in range(n)] + [(n, j) for j in range(k)] + [(i, k) for i in range(n, 0, -1)] + [(0, j) for j in range(k, 0, -1)]
        if abs(az[1] - az[0]) < 359: b = len(verts); verts += [g(i, j, r + out - deep) for i, j in rim]; q = len(rim); faces += [[rim[i][0] * W + rim[i][1], b + i, b + (i + 1) % q, rim[(i + 1) % q][0] * W + rim[(i + 1) % q][1]] for i in range(q)]
        self.add(verts, faces, mat, bev=0, m=m, mirror=mirror)

    def lay(self, verts, m, off, reach=.25):
        """Presses flat print on to whatever is under it, looking down z of m. Do it before anything else gets in the way."""
        b = self.parts["body"]; tree = getattr(self, "tree", None)
        if tree is None or self.grown != len(b.v): self.tree = tree = BVHTree.FromPolygons(b.v, b.f); self.grown = len(b.v)
        d = (m.to_3x3() @ Vector((0, 0, -1))).normalized(); out = []
        for q in verts: h = m @ Vector(q); hit = tree.ray_cast(h - d * reach, d, reach * 2)[0] or tree.find_nearest(h)[0]; out.append(tuple(hit - d * off))
        return out

    @staticmethod
    def fine(verts, faces, most=.03):
        """Flat print cut small enough to bend round a back or a tank."""
        bm = bmesh.new(); vs = [bm.verts.new(q) for q in verts]
        for f in faces: bm.faces.new([vs[i] for i in f])
        for _ in range(4):
            bmesh.ops.triangulate(bm, faces=bm.faces); long = [e for e in bm.edges if e.calc_length() > most]
            if not long: break
            bmesh.ops.subdivide_edges(bm, edges=long, cuts=1)
        bmesh.ops.triangulate(bm, faces=bm.faces); bm.verts.index_update(); out = [tuple(q.co) for q in bm.verts], [[q.index for q in f.verts] for f in bm.faces]; bm.free(); return out

    def sticker(self, r, m, mat, sy=1, n=24, rows=4, off=.004):
        """A round sticker."""
        verts = [(0, 0, 0)] + [(math.cos(i / n * 2 * math.pi) * r * k / rows, math.sin(i / n * 2 * math.pi) * r * sy * k / rows, 0) for k in range(1, rows + 1) for i in range(n)]
        faces = [[0, 1 + i, 1 + (i + 1) % n] for i in range(n)] + [[1 + k * n + i, 1 + (k + 1) * n + i, 1 + (k + 1) * n + (i + 1) % n, 1 + k * n + (i + 1) % n] for k in range(rows - 1) for i in range(n)]; verts = self.lay(verts, m, off); self.grown += len(verts); self.add(verts, faces, mat, bev=0, wound=True)

    def letters(self, s, m, size, mat, sx=1, lay=0):
        """Printed letters that lie on any surface: x to the right, y up, z out of it. lay: press them on, this far off it."""
        cu = bpy.data.curves.new("t", "FONT"); cu.body, cu.size, cu.align_x, cu.align_y, cu.resolution_u = s, size * 1.35, "CENTER", "CENTER", 1; cu.font = bpy.data.fonts.load(os.path.join(FONTS, "tektur/files/tektur-latin-900-normal.woff2"), check_existing=True)
        ob = bpy.data.objects.new("t", cu); bpy.context.scene.collection.objects.link(ob); me = ob.evaluated_get(bpy.context.evaluated_depsgraph_get()).to_mesh()
        verts, faces = [tuple(q.co) for q in me.vertices], [list(q.vertices) for q in me.polygons]; bpy.data.objects.remove(ob); m = m @ Matrix.Diagonal((sx, 1, 1, 1))
        if lay: verts, faces = self.fine(verts, faces); verts = self.lay(verts, m, lay); self.grown += len(verts); self.add(verts, faces, mat, bev=0, wound=True)
        else: self.add(verts, faces, mat, bev=0, m=m @ at(0, 0, .004), wound=True)

    def print_(self, poly, m, mat, z=.003, lay=0):
        if sum(a[0] * b[1] - b[0] * a[1] for a, b in zip(poly, poly[1:] + poly[:1])) < 0: poly = poly[::-1]
        if lay: verts, faces = self.fine([(x, y, 0) for x, y in poly], [list(range(len(poly)))]); verts = self.lay(verts, m, lay); self.grown += len(verts); return self.add(verts, faces, mat, bev=0, wound=True)
        self.add([(x, y, z) for x, y in poly], [list(range(len(poly)))], mat, bev=0, m=m, wound=True)

    def cut(self, geo, thick, cutters, mat, drop=0):
        """A pressed shell of even thickness with holes sawn in it."""
        sc = bpy.context.scene.collection; made = []
        def ob(g): me = bpy.data.meshes.new("c"); me.from_pydata(g[0], [], g[1]); bm = bmesh.new(); bm.from_mesh(me); bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bm.to_mesh(me); bm.free(); o = bpy.data.objects.new("c", me); sc.objects.link(o); made.append(o); return o
        o = ob(geo); s = o.modifiers.new("s", "SOLIDIFY"); s.thickness, s.offset = thick, -1
        for c in cutters: b = o.modifiers.new("b", "BOOLEAN"); b.operation, b.solver, b.object = "DIFFERENCE", "EXACT", ob(c)
        me = o.evaluated_get(bpy.context.evaluated_depsgraph_get()).to_mesh(); verts, faces = [tuple(q.co) for q in me.vertices], [list(q.vertices) for q in me.polygons]
        for q in made: bpy.data.objects.remove(q)
        self.add(verts, faces, mat, bev=0)

    def guard(self, y, z, r, w, a0, a1, mat, n=12, thick=.022, lip=.05, crown=.03):
        """A mudguard over a wheel in the middle; 90 is straight up, 0 forward."""
        prof = [(-w / 2, -lip), (-w / 2, 0), (-w * .36, crown * .8), (0, crown), (w * .36, crown * .8), (w / 2, 0), (w / 2, -lip)]; prof += [(x * .93, q - thick) for x, q in prof[::-1]]; k = len(prof); verts, faces = [], []
        for i in range(n + 1): a = math.radians(a0 + (a1 - a0) * i / n); verts += [(x, y + math.cos(a) * (r + q), z + math.sin(a) * (r + q)) for x, q in prof]
        for i in range(n): faces += [[i * k + j, i * k + (j + 1) % k, (i + 1) * k + (j + 1) % k, (i + 1) * k + j] for j in range(k)]
        self.add(verts, faces + [list(range(k))[::-1], [n * k + j for j in range(k)]], mat, bev=0)

    def ribbon(self, y, z, r, x, w, a0, a1, mat, n=12, mirror=False):
        """A painted stripe that runs along a mudguard."""
        verts = [(x + s * w / 2, y + math.cos(a) * r, z + math.sin(a) * r) for a in (math.radians(a0 + (a1 - a0) * i / n) for i in range(n + 1)) for s in (-1, 1)]; self.add(verts, [[i * 2, i * 2 + 1, i * 2 + 3, i * 2 + 2][::-1] for i in range(n)], mat, bev=0, mirror=mirror, wound=True)

    # ------------------------------------------------------------ parts of a motorbike
    def tyre(self, r, w, hub, seg=32, inner=.72, flat=0, crown=0):
        """crown: how round a wide one is, so that its shoulder stays above the ground when the bike lies over."""
        self.rr, self.wr, self.hub = r, w, hub; p = [(inner, .55), (inner + .05, .88), (.86, 1), (.93, .82), (.975, .5 + flat * .3), (1, .2 + flat * .4)]
        if crown: p = [(inner, .6), (inner + .05, .9)] + [(1 - crown * (1 - math.cos(math.radians(a))), math.sin(math.radians(a))) for a in (72, 50, 30, 10)]
        p = [(a, -b) for a, b in p] + p[::-1]
        with self.on("wheel"): self.lathe(tuple(WHEEL_AT), "x", [(a * r, b * w / 2) for a, b in p], ("tyre",) + RUBBER, seg=seg, ends=False)

    def rim(self, r, w, mat, seg=28, a=.74, b=.64):
        with self.on("wheel"): self.lathe(tuple(WHEEL_AT), "x", [(r * q, w / 2 * h) for q, h in ((a, -.6), (a - .015, -.74), (b + .02, -.6), (b, 0), (b + .02, .6), (a - .015, .74), (a, .6), (a, -.6))], mat, seg=seg, ends=False)

    def hubcap(self, r, w, mat, core=.12, wide=.8, disc=.36):
        with self.on("wheel"):
            c = tuple(WHEEL_AT); h = w / 2 * wide; self.lathe(c, "x", [(0, -h), (r * core * .5, -h), (r * core, -h * .8), (r * core * .7, -h * .5), (r * core * .7, h * .5), (r * core, h * .8), (r * core * .5, h), (0, h)], mat, seg=12)
            if disc:
                for s in (-1, 1): self.lathe((WHEEL_AT.x + s * w / 2 * .72, 0, WHEEL_AT.z), "x", [(r * disc * .62, -.006), (r * disc, -.006), (r * disc, .006), (r * disc * .62, .006), (r * disc * .62, -.006)], STEEL, seg=20, ends=False)

    def wires(self, r, w, n=16, mat=CHROME, thick=.0085, core=.11, wide=.6):
        with self.on("wheel"):
            for i in range(n):
                for s in (-1, 1): a = (i + (s > 0) * .5) / n * 2 * math.pi; b = a + (.42 if i % 2 else -.42); self.pipe([(s * w / 2 * wide, math.cos(a) * r * core, WHEEL_AT.z + math.sin(a) * r * core), (s * w / 2 * .18, math.cos(b) * r * .67, WHEEL_AT.z + math.sin(b) * r * .67)], thick, mat, seg=3)

    def cast(self, r, w, n, mat, fork=9, wide=.5, a=.1, b=.67, t=.075):
        """Cast spokes, each split in two."""
        with self.on("wheel"):
            for i in range(n):
                for s in ((-1, 1) if fork else (0,)): m = Matrix.Translation(WHEEL_AT) @ rot("X", i * 360 / n); self.box((0, s * r * .06, r * (a + b) / 2), (w * wide, r * t, r * (b - a)), mat, r=("X", s * fork), m=m, bev=0)

    def knobs(self, r, w, n):
        with self.on("wheel"):
            for i in range(n):
                m = Matrix.Translation(WHEEL_AT) @ rot("X", i * 360 / n); g = m @ rot("X", 180 / n); T = ("tyre",) + RUBBER; self.box((0, 0, r * .985), (w * .34, r * .13, r * .1), T, m=m, bev=0)
                for s in (-1, 1): self.box((s * w * .31, 0, r * .915), (w * .26, r * .14, r * .12), T, m=g, r=("Y", s * 42), bev=0)

    def stand(self, yf, rf, wf, yr, rr, wr):
        """Puts both wheels on the ground, to the hair."""
        pts = self.parts["wheel"].v; low = max(math.hypot(y, z - WHEEL_AT.z) for _, y, z in pts); fat = max(abs(x) for x, _, _ in pts) * 2
        for key, y, r, w in (("f", yf, rf, wf), ("r", yr, rr, wr)): self.nodes.append((key, (0, y, r), False, (w / fat, r / low, r / low)))

    def fork(self, top, axle, x, r, upper, lower, split=.5, clamps=(.02, .2), plate=GUN, cap=True):
        a, b = (x, *top), (x, *axle); c = lerp(a, b, split); m, L = along((0, *top), (0, *axle)); self.cyl(a, c, r, upper); self.cyl(c, b, r * .74 if split < .75 else r * 1.2, lower)
        for t in clamps: self.box((0, 0, L * t), (x * 2 + r * 2.6, .1, .045), plate, m=m, bev=.012)
        self.cyl((-x - r * 1.5, *axle), (x + r * 1.5, *axle), .028, STEEL, mirror=False, seg=8); self.lathe((x + r * 1.5, *axle), "x", [(.045, 0), (.04, .02), (0, .024)], STEEL, seg=6, mirror=True)
        if cap: self.lathe((x, 0, 0), "z", [(r * 1.1, 0), (r * 1.1, -.03), (0, -.035)], CHROME, seg=8, m=at(0, top[0], top[1]) @ m.to_3x3().to_4x4(), mirror=True)

    def caliper(self, y, z, x, mat, turn=0): self.box((x, y, z), (.05, .1, .15), mat, r=("X", turn), mirror=True, bev=.012)

    def bars(self, pts, grip, r=.02, mat=CHROME, rubber=RUBBER, lever=True, tip=None):
        """grip: the two ends of the rubber. Riders hold it in the middle."""
        self.pipe(pts, r, mat, seg=7, sub=3, mirror=True); self.cyl(grip[0], grip[1], r * 1.7, rubber, seg=9); m, L = along(*grip); self.lathe((0, 0, L), "z", [(r * 1.9, -.012), (r * 1.9, .012), (0, .016)], tip or mat, seg=9, m=m, mirror=True)
        if lever: a, b = Vector(grip[0]), Vector(grip[1]); self.pipe([a + Vector((-.03, .02, 0)), a + Vector((.0, .075, -.005)), lerp(a, b, .85)[0:1] + (lerp(a, b, .85)[1] + .07, lerp(a, b, .85)[2] - .01)], .009, STEEL, seg=5, mirror=True)

    def pot(self, y, z, lean, r, h, mat=STEEL, fins=6, x=0, top=CHROME, mirror=False, seg=12):
        """An air-cooled cylinder. lean: degrees forward."""
        m = at(x, y, z) @ rot("X", -lean); prof = [(r * .78, 0)]
        for i in range(fins): q = h * .72 * (i + .3) / fins; prof += [(r * .78, q), (r, q + .004), (r, q + h * .34 / fins), (r * .78, q + h * .36 / fins)]
        self.lathe((0, 0, 0), "z", prof + [(r * .78, h * .74)], mat, seg=seg, m=m, mirror=mirror); self.lathe((0, 0, 0), "z", [(r * .92, h * .73), (r * .95, h * .85), (r * .7, h * .97), (0, h)], top, seg=seg, m=m, mirror=mirror); return m

    def crank(self, y, z, x, r=.13, l=.24, h=.16, mat=GUN, cover=STEEL):
        """Crankcase with a round cover on each side."""
        self.sweep([(y + l, z, x * .7, h * .7), (y + l * .6, z, x * .95, h), (y - l * .5, z + .01, x * .95, h), (y - l, z + .03, x * .6, h * .66)], mat, fat=4, seg=12, sub=2, up=True)
        self.lathe((x * .9, y, z), "x", [(r, 0), (r, .025), (r * .82, .05), (r * .4, .055), (r * .36, .045), (0, .045)], cover, seg=16, mirror=True); self.lathe((x * .85, y - l * .75, z + .02), "x", [(r * .6, 0), (r * .58, .03), (0, .045)], cover, seg=12, mirror=True)
        for i in range(5): a = i / 5 * 2 * math.pi; self.lathe((x * .9 + .024, y + math.cos(a) * r * .9, z + math.sin(a) * r * .9), "x", [(.013, 0), (.011, .016), (0, .018)], CHROME, seg=5, mirror=True)

    def can(self, a, b, r, shell=CHROME, tip=COPPER, head=None, horn=False, seg=14, band=True):
        """An exhaust: pipes `head` lead to a silencer from a to b, open and hot at b. Its end is where the flame stands."""
        if head: self.pipe(head + [a], r * .52, shell if shell[2] else CHROME, seg=8, sub=4, mirror=a[0] > 0)
        mir = a[0] > 0; m, L = along(a, b); go = lambda prof, mat, n=seg, **k: self.lathe((0, 0, 0), "z", prof, mat, seg=n, m=m, mirror=mir, ends=False, **k)
        go([(r * .45, 0), (r * .62, L * .12), (r * .8, L * .5), (r, L * .93)] if horn else [(r * .5, -.01), (r * .9, L * .1), (r, L * .2), (r, L * .8), (r * .92, L * .93)], shell); go([(r * (1 if horn else .92), L * .93), (r * 1.04, L * .95), (r * 1.04, L * .99), (r * .84, L)], tip)
        go([(r * .84, L), (r * .72, L * .72), (0, L * .72)], SOOT, wound=True)
        with self.on("glow"): go([(r * .6, L * .735), (r * .2, L * .74)], STEEL, wound=True)
        if band: go([(r * 1.0, L * .3), (r * 1.09, L * .3), (r * 1.09, L * .36), (r * 1.0, L * .36)], STEEL)
        self.ends.append((b, r))

    def swing(self, pivot, axle, x, mat, t=.05, h=.09, x0=None):
        self.sweep([(pivot[0], pivot[1], t / 2, h * .7), (lerp(pivot, axle, .5)[0], lerp(pivot, axle, .5)[1] + .01, t / 2, h * .55), (axle[0], axle[1], t / 2, h * .5), (axle[0] - .09, axle[1], t / 2 * .9, h * .4)], mat, x=x, fat=4, seg=8, sub=2, mirror=True)
        self.cyl((-x - t * .7, *axle), (x + t * .7, *axle), .028, STEEL, mirror=False, seg=8); self.lathe((x + t * .6, *axle), "x", [(.05, 0), (.045, .02), (.02, .035), (0, .036)], CHROME, seg=8, mirror=True); self.rod((0, *pivot), "x", .045, x * 2 + t * 1.2, GUN, seg=8)

    def chain(self, front, rear, x, r0=.06, r1=.13):
        """Sprockets and chain, on the left like on real ones."""
        self.lathe((x, *rear), "x", [(0, -.008), (r1 * .98, -.008), (r1 * .98, .008), (0, .008)], BRASS, seg=16)
        for s in (-1, 1): self.pipe([(x, front[0], front[1] + s * r0), (x, rear[0], rear[1] + s * r1)], .015, GUN, seg=4)

    def peg(self, y, z, x0, x1, mat=PEG): self.cyl((x0, y, z), (x1, y, z), .022, mat, seg=7); self.box((x1 - .06, y, z + .006), (.12, .055, .035), RUBBER, mirror=True, bev=0)

    def lamp(self, y, z, r, shell=CHROME, x=0, tilt=0, deep=1, grille=False):
        m = at(x, y, z) @ rot("X", tilt); mir = x > 0; self.lathe((0, 0, 0), "y", [(0, -r * 1.05 * deep), (r * .6, -r * .9 * deep), (r * .95, -r * .3 * deep), (r, r * .12), (r * 1.06, r * .16), (r * 1.06, r * .32), (r * .9, r * .36)], shell, seg=18, m=m, mirror=mir)
        with self.on("glow"): self.lathe((0, 0, 0), "y", [(r * .9, r * .3), (r * .5, r * .42), (0, r * .46)], STEEL, seg=16, m=m, mirror=mir, ends=False)

    def mirrors(self, foot, head, shell, r=.055): self.pipe([foot, lerp(foot, head, .5)[:1] + (foot[1] + .02, lerp(foot, head, .6)[2]), head], .009, STEEL, seg=5, sub=2, mirror=True); self.lathe(head, "-y", [(0, -.03), (r * .8, -.02), (r, 0), (r * .9, .006)], shell, seg=12, mirror=True); self.lathe(head, "-y", [(r * .9, .006), (0, .008)], ("#cfdbe6", .05, 1, 0), seg=12, mirror=True, ends=False)

    def handguard(self, hand, mat, r=.115): self.patch(at(*hand), r, (-88, 74), (-34, 30), mat, out=0, n=9, k=3, size=(1.1, 1, .95), deep=.018, mirror=True)

    # ------------------------------------------------------------ the rider
    def rider(self, hip, waist, neck, hand, foot, suit, trim, legs, boot, glove, head=None, pole=(.75, -.35, -.55), kneepole=(.55, .8, .45), toe=0, hipx=.115, pad=None, thin=1):
        """A jointed plastic figure. Points are (y, z) in the middle plane; hand and foot (x, y, z) are where the glove closes and the sole rests."""
        d = Vector((neck[0] - waist[0], neck[1] - waist[1])).normalized(); chest, sho = lerp(waist, neck, .52), (neck[0] - d.x * .075, neck[1] - d.y * .075); joint = ("#24262b", .5, 0, .3); w = thin
        self.sweep([(hip[0] + (hip[0] - waist[0]) * .5, hip[1] + (hip[1] - waist[1]) * .5, .1, .07), (*hip, .165 * w, .125 * w), (*lerp(hip, waist, .6), .16 * w, .118 * w)], legs, seg=14, sub=2, fat=2.7)
        b = lerp(hip, waist, .62); c = lerp(hip, waist, .85); self.sweep([(*b, .168 * w, .126 * w), (*c, .166 * w, .124 * w)], STRAP, seg=14, sub=1, fat=2.7)
        self.sweep([(*lerp(hip, waist, .78), .158 * w, .115 * w), (*waist, .16 * w, .118 * w), (*chest, .2 * w, .135 * w), (*sho, .185, .112), (*lerp(sho, neck, .8), .1, .085)], suit, seg=16, sub=3, fat=2.7); self.sweep([(*lerp(sho, neck, .55), .1, .09), (*lerp(sho, neck, 1.25), .088, .08)], trim, seg=12, sub=1, fat=2.2)
        S = (.222, *sho); self.ball(S, .088, suit, seg=12, mirror=True); E = knee(S, hand, .35, .33, pole); W = lerp(hand, E, .17)
        self.limb(S, E, .075, .062, suit); self.ball(E, .068, joint, seg=9, mirror=True); self.limb(lerp(E, W, .12), W, .062, .048, suit); m, L = along(W, E); self.lathe((0, 0, 0), "z", [(.052, .0), (.064, .012), (.064, .075), (.056, .085)], trim, seg=10, m=m, mirror=True)
        self.lathe(hand, "x", [(0, -.075), (.05, -.066), (.066, -.02), (.064, .03), (.045, .066), (0, .07)], glove, seg=10, mirror=True); self.limb(lerp(hand, W, .3), lerp(hand, W, .95), .045, .048, glove, seg=8)
        H = (hipx, hip[0], hip[1] - .02); t = at(*foot) @ rot("X", toe); A = tuple(t @ Vector((0, -.085, .13))); K = knee(H, A, .44, .42, kneepole)
        self.limb(H, K, .1, .076, legs, seg=10); self.ball(K, .08, joint, seg=10, mirror=True); self.limb(lerp(K, A, .1), lerp(K, A, .72), .074, .062, legs)
        m, L = along(K, A); self.lathe((0, 0, 0), "z", [(.07, L * .52), (.08, L * .54), (.078, L * .6), (.062, L * .92), (.05, L)], boot, seg=10, m=m, mirror=True)
        n = (Vector(K) - (Vector(H) + Vector(A)) / 2).normalized(); q = at(*K) @ n.to_track_quat("Z", "Y").to_matrix().to_4x4(); self.lathe((0, 0, 0), "z", [(.074, .03), (.066, .072), (0, .094)], pad or trim, seg=7, m=q, mirror=True)
        r = self.hull([(-.14, .055, .04, .045), (-.1, .075, .056, .072), (0, .075, .06, .07), (.1, .055, .062, .052), (.165, .04, .045, .034)], seg=10, sub=2, fat=2.8, up=True); self.add(*r, boot, bev=0, m=t, mirror=True); self.slab([(-.05, -.14), (.05, -.14), (.062, .1), (.04, .175), (-.04, .175), (-.062, .1)], -.004, .022, RUBBER, m=t, mirror=True, bev=0)
        up = Vector((0, d.x, d.y)); back = Vector((0, -d.y, d.x)); o = Vector((0, *lerp(waist, neck, .4))) + back * .135 * w
        self.back = Matrix(((1, 0, 0, 0), (0, up.y, back.y, o.y), (0, up.z, back.z, o.z), (0, 0, 0, 1)))       # the middle of its back: x right, y towards the head, z out

    def face(self, m, skin, r=.158, eyes=True, smile=True, low=-6):
        self.ball((0, 0, 0), r, skin, seg=14, m=m, tall=1.08)
        d = lambda a, e, q: tuple(Vector((math.sin(math.radians(a)) * math.cos(math.radians(e)), math.cos(math.radians(a)) * math.cos(math.radians(e)), math.sin(math.radians(e)) * 1.05)) * q)
        if eyes: self.lathe(d(21, low, r * .97), "y", [(.021, -.02), (.021, .006), (0, .011)], INKY, seg=8, m=m, mirror=True)
        self.ball(d(0, low - 14, r * 1.02), .022, skin, seg=7, m=m)
        if smile: self.pipe([d(-20, low - 28, r * 1.0), d(-9, low - 36, r * 1.0), d(9, low - 36, r * 1.0), d(20, low - 28, r * 1.0)], .008, ("#6a1f1c", .5, 0, 0), seg=4, sub=2, m=m)

    def fullface(self, m, main, trim, visor=INKY, r=.2, stripe=True):
        s = (.96, 1.12, 1.04); self.patch(m, r, (0, 360), (-52, 90), main, out=0, n=20, k=9, size=s); self.lathe((0, 0, -r * .8), "z", [(r * .66, -.02), (r * .62, .03), (0, .03)], RUBBER, seg=14, m=m)
        self.patch(m, r, (-66, 66), (-50, -14), trim, out=.03, n=10, k=4, size=(.96, 1.14, 1), deep=.045); self.patch(m, r, (-78, 78), (-12, 27), visor, out=.012, n=12, k=4, size=s); self.lathe((r * .97, .02, .03), "x", [(.032, -.01), (.03, .02), (0, .024)], trim, seg=8, m=m, mirror=True)
        for x in (-.05, 0, .05): self.box((x, r * 1.31, -r * .52), (.02, .012, .05), RUBBER, m=m, bev=0)
        if stripe: self.patch(m, r, (34, 205), (-13, 13), trim, axis="x", n=14, k=3, size=s)

    def jet(self, m, main, trim, r=.2, open_=62, stripe=True, low=-42, brow=20):
        """An open-faced helmet over a head."""
        s = (.98, 1.05, 1.03); self.patch(m, r, (0, 360), (brow, 90), main, out=0, n=20, k=6, size=s); self.patch(m, r, (open_, 360 - open_), (low, brow), main, out=0, n=14, k=5, size=s, deep=.045); self.patch(m, r, (-open_, open_), (brow - 3, brow + 6), trim, out=.005, n=10, k=1, size=s, deep=.05)
        if stripe: self.patch(m, r, (brow + 8, 214), (-14, 14), trim, axis="x", n=14, k=3, size=s)

    def goggles(self, m, strap, frame, r=.2, el=8, lens=INKY, band=True):
        q = at(.062, r * .97, r * math.sin(math.radians(el))) @ rot("Z", -16); self.lathe(tuple(q.translation), "y", [(.058, -.05), (.066, -.01), (.064, .02), (.05, .03)], frame, seg=12, m=m, mirror=True); self.lathe(tuple(q.translation), "y", [(.05, .028), (0, .038)], lens, seg=12, m=m, mirror=True, ends=False); self.box((0, r * 1.0, q.translation.z), (.05, .03, .025), frame, m=m, bev=0)
        if band: self.patch(m, r, (34, 326), (el - 7, el + 7), strap, out=.009, n=18, k=1, size=(.98, 1.05, 1.03))

    # ------------------------------------------------------------ small prints
    def plate(self, m, s, paper, ink, w=.17, h=.14, size=.2, sx=.85, thick=.016):
        o = [(math.cos(a) * w * abs(math.cos(a)) ** -.35 if abs(math.cos(a)) > 1e-3 else 0, math.sin(a) * h * abs(math.sin(a)) ** -.35 if abs(math.sin(a)) > 1e-3 else 0) for a in ((i + .5) / 16 * 2 * math.pi for i in range(16))]
        self.slab(o, -thick, 0, paper, m=m, bev=0); self.letters(s, m, size, ink, sx)


BACKWARD = Matrix(((1, 0, 0, 0), (0, 0, -1, 0), (0, 1, 0, 0), (0, 0, 0, 1)))       # x right, y up, facing whoever drives behind
FORWARD = Matrix(((-1, 0, 0, 0), (0, 0, 1, 0), (0, 1, 0, 0), (0, 0, 0, 1)))        # the same seen from the front
def ring(x, y, r, n=18, sy=1): return [(x + math.cos(i / n * 2 * math.pi) * r, y + math.sin(i / n * 2 * math.pi) * r * sy) for i in range(n)]
def star(x, y, r, turn=90, inner=.42): return [(x + math.cos(math.radians(turn + i * 36)) * r * (inner if i % 2 else 1), y + math.sin(math.radians(turn + i * 36)) * r * (inner if i % 2 else 1)) for i in range(10)]


def bike(k):
    """Every bike is drawn at one size round its own axles, then moved so that the wheels stand evenly about the middle, and made k times as large."""
    def wrap(fn):
        def build():
            v = fn(); s = -sum(n[1][1] for n in v.nodes) / 2
            for key, p in v.parts.items():
                if key != "wheel": p.v = [(x * k, (y + s) * k, z * k) for x, y, z in p.v]
            v.nodes = [(a, (0, (c[1] + s) * k, c[2] * k), l, tuple(q * k for q in z)) for a, c, l, z in v.nodes]
            for view in ("top", "side"):
                put = (lambda q: (q[0] * k, (q[1] + s) * k)) if view == "top" else (lambda q: ((q[0] + s) * k, q[1] * k))
                v.art[view] = [("poly", [put(q) for q in a[1]], a[2]) if a[0] == "poly" else ("text", a[1], put(a[2]), a[3] * k, *a[4:]) for a in v.art[view]]; v.lines[view] = [(a, [put(q) for q in b], w) for a, b, w in v.lines[view]]
            for (x, y, z), r in v.ends: print(f"FLAME {v.name}: [{x * k:.3f}, {z * k:.3f}, {-(y + s) * k:.3f}] radius {r * k:.3f}")
            return v
        build.__name__ = fn.__name__; build.__doc__ = fn.__doc__; return build
    return wrap


def stripe(v, view, pts, w, color):
    """A painted line of even width."""
    pts = spline(pts, 5); a, b = [], []
    for i, p in enumerate(pts): q, r = pts[max(0, i - 1)], pts[min(len(pts) - 1, i + 1)]; d = Vector((r[0] - q[0], r[1] - q[1])).normalized(); a.append((p[0] - d.y * w / 2, p[1] + d.x * w / 2)); b.append((p[0] + d.y * w / 2, p[1] - d.x * w / 2))
    for i in range(len(a) - 1): v.shape(view, [a[i], a[i + 1], b[i + 1], b[i]], color)


# ----------------------------------------------------------------
@bike(0.89)
def mudhopper():
    """A motocross bike on tiptoe: knobbly tyres, high beak, rider up on the pegs."""
    G, W, K = paint("#69bf14", .34, 0), paint("#efeee6", .36, 0), ("#1a1b1e", .5, 0, .3); v = Bike("mudhopper", 41, "#ffc23a"); F, R = (1.1, .55), (-1.02, .52)
    v.tyre(.5, .24, paint("#f0c419"), seg=28); v.knobs(.5, .24, 18); v.rim(.5, .24, ("#26282d", .3, .6, .4)); v.wires(.5, .24, 14, RIM); v.hubcap(.5, .24, ("#f0b21a", .3, .7, .4)); v.stand(*F, .25, *R, .3)
    v.fork((.53, 1.58), F, .165, .042, ("#d8a02c", .22, 1, 0), CHROME, .56, (.03, .27)); v.slab([(.1, .62), (.16, .62), (.12, 1.0), (-.0, 1.0), (-.03, .8)], -.02, .02, W, plane="yz", m=at(.208, 0, 0) @ at(0, 1.0, .5) @ rot("X", 30) @ at(0, -.08, -.62), mirror=True); v.caliper(1.0, .66, .15, GUN, 30)
    # frame and motor
    v.pipe([(.09, .62, 1.32), (.15, .3, 1.12), (.17, -.1, .92), (.165, -.24, .56)], .036, STEEL, seg=7, mirror=True); v.pipe([(.04, .66, 1.24), (.07, .56, .8), (.1, .36, .42), (.12, 0, .36), (.14, -.24, .5)], .03, STEEL, seg=7, mirror=True); v.pipe([(.09, -.05, 1.0), (.1, -.6, 1.08), (.09, -1.1, 1.2)], .024, STEEL, seg=6, mirror=True)
    v.crank(.1, .54, .17, .13, .27, .15); v.pot(.2, .66, 14, .135, .4, STEEL, 6); v.box((0, .47, .86), (.3, .06, .34), GUN, r=("X", -14), bev=.012)
    for i in range(5): v.box((0, .505 - (i - 2) * .016, .86 + (i - 2) * .06), (.29, .02, .02), STEEL, bev=0)
    v.swing((-.22, .55), R, .2, ("#b9bdc3", .28, 1, 0), .05, .11); v.chain((-.05, .54), R, -.14); v.shock((0, -.3, .62), (0, -.42, 1.08), .085, ("#f2c81c", .35, 0, .6), False); v.peg(-.1, .5, .12, .36)
    # green plastics
    v.sweep([(.64, 1.27, .06, .07), (.42, 1.26, .13, .12), (.12, 1.2, .14, .12), (-.08, 1.14, .1, .08)], G, up=True, low=.8)
    m = at(.16, .55, 1.2) @ rot("Z", -9) @ rot("Y", -8); v.slab([(.14, .12), (-.35, .07), (-.62, -.06), (-.5, -.16), (-.32, -.2), (-.18, -.42), (.0, -.44), (.09, -.16)], -.018, .03, G, plane="yz", m=m, mirror=True, bev=.024); v.slab([(.0, -.08), (-.26, -.1), (-.16, -.3), (-.05, -.34)], .03, .045, K, plane="yz", m=m, mirror=True, bev=0)
    v.sweep([(.3, 1.33, .06, .03), (.1, 1.31, .11, .055), (-.3, 1.24, .13, .06), (-.8, 1.27, .125, .055), (-1.1, 1.34, .08, .03)], K, fat=3)
    for y in (-.05, -.25, -.45, -.65, -.85): v.box((0, y, 1.3 + abs(y + .4) * .07 - .003 + (.02 if y > -.1 else 0)), (.2, .022, .02), ("#3a3d42", .7, 0, 0), bev=0)
    v.sweep([(-.6, 1.17, .09, .05), (-.95, 1.24, .13, .055), (-1.3, 1.36, .13, .035), (-1.66, 1.46, .085, .016)], G, fat=3.4, sub=4); v.slab([(-.36, 1.16), (-.92, 1.2), (-.98, 1.1), (-.8, .82), (-.48, .84)], .15, .19, W, plane="yz", mirror=True, bev=.018)
    v.sweep([(.66, 1.2, .07, .03), (.95, 1.24, .13, .04), (1.32, 1.22, .13, .034), (1.68, 1.08, .055, .014)], G, fat=3, sub=4); v.box((0, .7, 1.24), (.22, .14, .06), K, bev=.012)
    v.plate(at(0, .83, 1.52) @ rot("X", 0) @ FORWARD @ rot("X", -20), "31", W, INKY, .15, .17, .19); v.guard(*R, .575, .2, 118, 170, K, 6, lip=.02)
    # twin silencers, tucked up high
    v.can((.175, -.84, 1.0), (.215, -1.34, 1.12), .075, ("#c8ccd1", .24, 1, 0), K, [(.1, .36, .78), (.17, .46, .62), (.22, .28, .56), (.2, -.06, .8), (.12, -.4, .94)])
    v.bars([(0, .5, 1.62), (.12, .5, 1.63), (.22, .47, 1.7), (.47, .38, 1.69)], ((.33, .43, 1.695), (.5, .37, 1.69)), .02, ("#b9bdc3", .25, 1, 0), RUBBER, tip=G); v.handguard((.425, .4, 1.695), W); v.pipe([(-.2, .475, 1.695), (.2, .475, 1.695)], .016, STEEL, seg=6); v.rod((0, .475, 1.695), "x", .042, .22, toy("#69bf14"), seg=8)
    # rider: off the seat, elbows up
    S, T = toy("#69bf14"), toy("#f0efe8"); v.rider((-.42, 1.44), (-.31, 1.6), (-.01, 1.83), (.425, .4, 1.695), (.27, -.1, .525), S, T, T, toy("#26282d"), toy("#f0c419"), pole=(.75, -.15, -.65), kneepole=(.5, .9, .1), pad=S)
    h = at(0, .1, 1.975) @ rot("X", -4); v.face(h @ at(0, .01, 0), toy("#e8b08c"), .15, False, False); s = (.96, 1.08, 1.04); v.patch(h, .2, (0, 360), (24, 90), S, out=0, n=20, k=6, size=s); v.patch(h, .2, (56, 304), (-46, 24), S, out=0, n=14, k=5, size=s, deep=.05); v.patch(h, .2, (-58, 58), (-48, -16), S, out=.055, n=10, k=3, size=s, deep=.07); v.goggles(h, T, T, .185, 4, ("#ff8a1c", .08, .3, .85)); v.box((0, .19, .0), (.2, .05, .11), T, m=h, bev=.02)
    v.slab([(-.13, .1), (.13, .1), (.12, .36), (.07, .42), (-.07, .42), (-.12, .36)], .125, .147, T, m=h @ rot("X", 9), bev=.01); v.patch(h, .2, (52, 205), (-12, 12), T, axis="x", n=12, k=2, size=s)
    v.letters("31", v.back @ at(0, .04, 0), .19, T, .9, lay=.008); v.letters("HOP", v.back @ at(0, -.085, 0), .07, T, lay=.008)
    for i in range(46):       # it has been out already
        y, z = v.rnd.uniform(-1.0, .75), v.rnd.uniform(.72, 1.04); q = v.rnd.uniform(.006, .03) * (1.5 - z); v.shape("side", [(y + math.cos(a) * q * v.rnd.uniform(.7, 1.3), z + math.sin(a) * q * v.rnd.uniform(.7, 1.6)) for a in (j / 9 * 2 * math.pi for j in range(9))], "#6d4c2c")
    I = "#17181b"; v.text("side", "31", (-.7, 1.01), .2, I); v.text("side", "BOG STANDARD", (.33, 1.13), .062, "#f2f1ea"); v.shape("top", [(-.16, 1.2), (.16, 1.2), (.16, 1.16), (-.16, 1.16)], "#f2f1ea"); v.shape("top", [(-.16, -1.3), (.16, -1.3), (.16, -1.36), (-.16, -1.36)], "#f2f1ea"); v.text("top", "SPLAT", (0, -1.46), .085, I)
    return v


@bike(0.94)
def doubleshot():
    """A café racer: long tank, one humped seat, a round lamp and two swept pipes."""
    O, C, K = paint("#f06a10", .32, .05), paint("#f1e3c4", .34, 0), ("#1b1b1e", .45, 0, .4); v = Bike("doubleshot", 42, "#ffb060"); F, R = (1.1, .52), (-1.06, .52)
    v.tyre(.52, .22, ("#1c1c1e", .8, 0, 0)); v.rim(.52, .22, CHROME); v.wires(.52, .22, 18); v.hubcap(.52, .22, STEEL, .15); v.stand(*F, .21, *R, .27)
    v.fork((.66, 1.24), F, .15, .034, CHROME, STEEL, .5, (.05, .24), CHROME)
    for i in range(5): v.lathe((.15, 0, .22 + i * .034), "z", [(.036, -.017), (.056, 0), (.036, .017)], RUBBER, seg=9, m=along((0, .66, 1.24), (0, *F))[0], mirror=True, ends=False)
    v.guard(*F, .565, .2, 40, 128, O, 9); v.pipe([(.12, 1.1 + .56 * .5, .52 + .5), (.15, 1.16, .56)], .013, CHROME, seg=5, mirror=True); v.guard(*R, .585, .25, 62, 172, O, 10); v.ribbon(*R, .618, 0, .07, 63, 171, C)
    v.pipe([(.05, .62, 1.05), (.1, .3, .95), (.13, -.4, .9), (.13, -1.0, .97)], .028, K, seg=7, mirror=True); v.pipe([(.03, .66, 1.0), (.08, .5, .5), (.13, .26, .32), (.15, -.3, .34), (.15, -.36, .6), (.13, -.36, .9)], .028, K, seg=7, mirror=True)
    # parallel twin
    v.crank(.06, .5, .2, .14, .28, .17, GUN, CHROME)
    for i in range(6): v.box((0, .13 + i * .004, .68 + i * .038), (.42, .27, .02), STEEL, r=("X", -6), bev=0)
    v.box((0, .14, .78), (.34, .2, .26), GUN, r=("X", -6), bev=0); v.box((0, .165, .91), (.36, .2, .07), CHROME, r=("X", -6), bev=.022); v.bolts([(.11, .1, .945), (.11, .23, .945)], r=.018); v.lathe((.13, -.05, .74), "-y", [(.045, 0), (.05, .08), (.075, .1), (.08, .17), (.06, .18), (.05, .12), (0, .12)], BRASS, seg=12, mirror=True)
    v.swing((-.36, .5), R, .19, K, .045, .07); v.chain((-.1, .5), R, -.155); v.shock((.215, -.92, .6), (.18, -.72, 1.0), .05, CHROME)
    # tank and saddle
    v.sweep([(.66, 1.08, .05, .06), (.56, 1.11, .13, .12), (.32, 1.13, .19, .145), (.05, 1.07, .175, .13), (-.16, 1.0, .11, .08)], O, sub=4, seg=20, low=.72, up=True); v.lathe((0, .3, 1.262), "z", [(.055, 0), (.055, .02), (.04, .03), (0, .03)], CHROME, seg=14)
    v.sweep([(-.1, 1.05, .1, .035), (-.32, 1.0, .15, .055), (-.62, 1.01, .16, .06), (-.76, 1.08, .13, .04)], HIDE, fat=2.8, sub=3)
    for y in (-.22, -.32, -.42, -.52, -.62): v.box((0, y, 1.057 + (.012 if y > -.25 else 0)), (.24, .014, .012), STRAP, bev=0)
    v.sweep([(-.7, 1.08, .12, .08), (-.78, 1.15, .155, .13), (-.98, 1.16, .16, .13), (-1.22, 1.09, .11, .09), (-1.4, 1.02, .04, .035)], O, sub=4, seg=20, up=True, low=.8); v.slab([(-.05, .96), (-.55, .93), (-.5, .72), (-.16, .7)], .13, .175, O, plane="yz", mirror=True, bev=.02)
    b = at(0, -1.37, 1.04) @ rot("X", 14); v.lathe((0, 0, 0), "-y", [(.055, -.04), (.06, .02), (.05, .03)], CHROME, seg=14, m=b)
    v.lathe((0, 0, 0), "-y", [(.05, .028), (0, .045)], TAIL, seg=12, m=b, ends=False)
    v.lamp(.93, 1.16, .125); v.box((.12, .82, 1.16), (.02, .16, .04), K, mirror=True, bev=0)
    for x in (-.07, .07): v.lathe((x, .74, 1.27), "z", [(.056, -.05), (.056, .015), (.048, .02)], CHROME, seg=12, m=at(0, .74, 1.27) @ rot("X", 30) @ at(0, -.74, -1.27)); v.lathe((x, .74, 1.27), "z", [(.048, .017), (0, .018)], TOOTH, seg=12, m=at(0, .74, 1.27) @ rot("X", 30) @ at(0, -.74, -1.27), ends=False)
    v.bars([(.15, .67, 1.2), (.26, .64, 1.2), (.52, .5, 1.17)], ((.36, .59, 1.19), (.53, .497, 1.167)), .02, CHROME, STRAP); v.mirrors((.44, .56, 1.18), (.51, .58, 1.31), CHROME, .055); v.peg(-.4, .52, .15, .33)
    v.can((.265, -.3, .4), (.3, -1.34, .5), .075, CHROME, CHROME, [(.1, .28, .74), (.14, .48, .66), (.22, .46, .42), (.25, .2, .37)], horn=True, band=False)
    # rider
    S, T, J = toy("#f06a10"), toy("#f1e3c4"), toy("#4a2f20", .55); v.rider((-.48, 1.18), (-.38, 1.36), (.02, 1.62), (.455, .54, 1.18), (.245, -.4, .545), S, T, J, toy("#2a1c14"), J, pole=(.6, -.2, -.8), kneepole=(.45, .9, .2), pad=J)
    h = at(0, .13, 1.78) @ rot("X", -4); v.face(h @ at(0, .02, 0), toy("#8a5638")); v.jet(h, S, T); v.goggles(h, J, BRASS, .2, 34, ("#3a2412", .06, .2, .85)); v.pipe([(-.075, .165, -.062), (-.03, .178, -.045), (0, .182, -.055), (.03, .178, -.045), (.075, .165, -.062)], .018, toy("#1d1411"), seg=6, sub=2, m=h)
    # a cup of coffee, on his back
    def cup(m, s, a, b):
        v.print_([(x * s, y * s) for x, y in ((-.5, .28), (-.42, -.28), (-.24, -.42), (.24, -.42), (.42, -.28), (.5, .28))], m, a, lay=.009); v.print_([(x * s, y * s) for x, y in ((-.62, -.5), (.62, -.5), (.5, -.62), (-.5, -.62))], m, a, lay=.009); v.print_([(x * s, y * s) for x, y in ((.46, .2), (.74, .16), (.78, -.1), (.42, -.24), (.42, -.12), (.64, -.04), (.62, .06), (.47, .08))], m, a, lay=.009)
        for x in (-.24, 0, .24): v.print_([((x + q) * s, y * s) for q, y in ((-.04, .42), (.04, .42), (.1, .58), (.02, .74), (.08, .9), (0, .9), (-.06, .74), (.02, .58))], m, b, lay=.009)
    cup(v.back @ at(0, -.075, 0), .165, T, T)
    v.sweep([(-.1, 1.6, .065, .03), (-.3, 1.67, .045, .02), (-.48, 1.62, .055, .02), (-.62, 1.66, .04, .014)], T, fat=3, sub=4, m=at(0, -.05, 0) @ rot("Z", 38) @ at(0, .05, 0))
    d = v.shape; A, I = "#f3e6c8", "#2a1a12"; d("side", [(.6, 1.16), (.3, 1.2), (.0, 1.12), (-.16, 1.02), (0, 1.05), (.3, 1.08), (.6, 1.07)], A); v.text("side", "BEAN THERE", (.27, 1.135), .075, I); d("side", ring(-1.0, 1.15, .1), A); v.text("side", "2", (-1.0, 1.15), .13, I); d("side", ring(-.33, .83, .085), A); v.text("side", "2", (-.33, .83), .11, I); v.text("side", "NO SUGAR OIL", (-1.13, 1.0), .034, A)
    d("top", [(-.05, 1.8), (.05, 1.8), (.05, -.12), (-.05, -.12)], A); d("top", [(-.05, -.7), (.05, -.7), (.05, -1.6), (-.05, -1.6)], A); d("top", ring(0, -1.02, .1), A); v.text("top", "2", (0, -1.02), .14, I)
    return v


@bike(0.94)
def milkround():
    """A step-through moped on two small wheels, delivering."""
    B, C, K = paint("#3fb4ef", .33, 0), paint("#f4eedd", .34, 0), ("#23252a", .5, 0, .3); v = Bike("milkround", 43, "#ffe9a8"); F, R = (1.1, .39), (-.92, .39)
    v.tyre(.39, .22, TOOTH, inner=.68, flat=.3); v.rim(.39, .22, B, a=.7, b=.54)
    with v.on("wheel"):
        for s in (-1, 1): v.lathe(tuple(WHEEL_AT), "x", [(.39 * a, s * .11 * b) for a, b in ((.72, .92), (.75, .97), (.84, 1.05), (.89, .99))], TOOTH, seg=28, ends=False); v.lathe(tuple(WHEEL_AT), "x", [(.39 * a, s * .11 * b) for a, b in ((.57, .45), (.42, .5), (.3, .78), (.14, .86), (0, .88))], CHROME, seg=20, ends=False)
    v.stand(*F, .21, *R, .24)
    # front: fork cover, deep mudguard, leg shield
    v.fork((.86, .92), F, .15, .034, C, CHROME, .5, (.1,), B); v.guard(*F, .43, .25, 28, 158, B, 12, lip=.13, crown=.045); v.ribbon(*F, .479, 0, .06, 29, 157, C); v.sweep([(.95, .8, .06, .06), (.84, 1.0, .09, .085), (.74, 1.2, .1, .1), (.69, 1.33, .085, .08)], B, seg=14)
    v.sweep([(.42, .4, .17, .02), (.56, .5, .29, .022), (.67, .75, .335, .022), (.71, 1.0, .29, .022), (.7, 1.14, .16, .02)], C, fat=2.6, seg=20, sub=4); v.sweep([(.8, .62, .11, .02), (.79, .85, .16, .03), (.765, 1.05, .12, .02)], B, fat=2.5, seg=14)
    v.sweep([(-.2, .43, .2, .045), (.2, .4, .19, .035), (.46, .41, .17, .03)], B, fat=4, seg=12); v.box((.09, .16, .443), (.1, .42, .016), RUBBER, mirror=True, bev=0)
    for i in range(6): v.box((.09, .32 - i * .062, .453), (.09, .016, .008), PEG, mirror=True, bev=0)
    # round body, saddle
    v.sweep([(-.12, .55, .12, .12), (-.24, .64, .21, .22), (-.55, .7, .27, .27), (-.95, .72, .265, .25), (-1.28, .75, .17, .16), (-1.42, .77, .06, .05)], B, up=True, seg=22, sub=4, fat=2.5, low=.85); v.sweep([(-.2, .87, .1, .03), (-.3, .95, .16, .05), (-.55, .98, .17, .055), (-.76, .98, .13, .045), (-.84, .97, .06, .02)], HIDE, fat=2.8)
    v.sweep([(-.18, .885, .11, .015), (-.5, .925, .175, .02), (-.82, .925, .1, .015)], C, fat=3); v.crank(-.42, .42, .13, .1, .2, .12); v.pipe([(.13, -.45, .38), (.17, -.92, .39)], .03, GUN, seg=6, mirror=True)
    v.vent((0, 0, 0), .3, .1, 3, m=at(.258, -.62, .605) @ rot("Y", 97) @ rot("Z", 90), mirror=True, frame=C)
    v.can((.2, -.6, .36), (.24, -1.3, .4), .055, CHROME, CHROME, [(.12, -.3, .4), (.17, -.42, .35)])
    # headset
    v.sweep([(.86, 1.38, .05, .05), (.8, 1.4, .11, .1), (.66, 1.4, .12, .1), (.54, 1.37, .07, .06)], B, up=True, seg=16); v.lamp(.84, 1.4, .1, CHROME, deep=.6); v.lathe((0, .62, 1.49), "z", [(.06, -.02), (.06, .012), (.05, .016), (0, .016)], CHROME, seg=14, m=at(0, .62, 1.49) @ rot("X", 24) @ at(0, -.62, -1.49))
    v.bars([(.08, .66, 1.4), (.24, .62, 1.42), (.4, .5, 1.42), (.56, .36, 1.4)], ((.42, .48, 1.415), (.58, .34, 1.4)), .019, CHROME, toy("#f4eedd")); v.mirrors((.4, .5, 1.43), (.5, .58, 1.64), CHROME, .068)
    v.lathe((.27, .72, .98), "y", [(.0, -.03), (.03, -.02), (.032, .02), (0, .035)], AMBER, seg=9, mirror=True)
    # rack and crate, six pints
    v.pipe([(.16, -.8, .96), (.2, -1.0, 1.0), (.2, -1.52, 1.0)], .017, CHROME, seg=6, sub=2, mirror=True); v.pipe([(.2, -1.42, 1.0), (.16, -1.3, .84)], .015, CHROME, seg=5, mirror=True); v.pipe([(-.2, -1.52, 1.0), (.2, -1.52, 1.0)], .017, CHROME, seg=6)
    P = toy("#3fb4ef"); y0, y1, hx, z0 = -.98, -1.56, .31, 1.02; v.box((0, (y0 + y1) / 2, z0 + .012), (hx * 2, y0 - y1, .024), P, bev=0)
    for z, h in ((z0 + .055, .07), (z0 + .27, .075)):
        for y in (y0, y1): v.box((0, y, z), (hx * 2, .028, h), P, bev=.011)
        v.box((hx - .014, (y0 + y1) / 2, z), (.028, y0 - y1, h), P, mirror=True, bev=.011)
    for x in (.0, .15, .296):
        for y in (y0, y1): v.box((x, y, z0 + .16), (.04, .024, .18), P, mirror=x > 0, bev=0)
    for y in (y0, -1.27, y1): v.box((hx - .012, y, z0 + .16), (.024, .04, .18), P, mirror=True, bev=0)
    v.box((0, y1 - .016, z0 + .16), (.42, .012, .13), C, bev=0); v.letters("MILK", at(0, y1 - .022, z0 + .16) @ BACKWARD, .1, toy("#1f5f9a"))
    for i in range(6): x, y = (-.19, 0, .19)[i % 3], (-1.13, -1.41)[i // 3]; v.lathe((x, y, z0 + .02), "z", [(.078, 0), (.082, .02), (.082, .23), (.068, .28), (.04, .34), (.036, .39), (.044, .4), (.044, .415)], ("#fbf8ee", .12, 0, .8), seg=12); v.lathe((x, y, z0 + .435), "z", [(.047, -.03), (.05, .0), (.04, .012), (0, .014)], (("#d9262e", .25, .8, .3), ("#c9ccd2", .2, 1, 0), ("#e8b52a", .22, 1, 0))[(i + i // 3) % 3], seg=10)
    b = at(0, -1.4, .78); v.lathe((0, 0, 0), "-y", [(.055, -.06), (.062, .02), (.05, .028)], CHROME, seg=12, m=b); v.slab([(-.11, -.07), (.11, -.07), (.11, .07), (-.11, .07)], 0, .012, C, m=at(0, -1.36, .6) @ rot("X", -10) @ BACKWARD, bev=0); v.letters("PINTA 1", at(0, -1.372, .6) @ rot("X", -10) @ BACKWARD @ at(0, 0, .002), .044, toy("#17324d"))
    v.lathe((0, 0, 0), "-y", [(.05, .027), (0, .04)], TAIL, seg=12, m=b, ends=False)
    # the milkman
    S, T = toy("#3fb4ef"), toy("#f4eedd"); v.rider((-.42, 1.1), (-.42, 1.3), (-.34, 1.62), (.5, .41, 1.41), (.13, .16, .455), S, T, T, toy("#23252a"), T, pole=(.7, -.1, -.8), kneepole=(.35, .9, .6), pad=T)
    h = at(0, -.29, 1.8) @ rot("Z", -14); v.face(h @ at(0, .02, 0), toy("#f0bd98")); v.jet(h, S, T, brow=24); v.slab([(-.14, .1), (.14, .1), (.12, .27), (.06, .31), (-.06, .31), (-.12, .27)], .07, .088, T, m=h @ rot("X", -6), bev=0); v.lathe((.0, 0, .2), "z", [(.03, 0), (.025, .02), (0, .024)], T, seg=8, m=h)
    q = at(0, -.225, 1.62) @ rot("X", -10); v.slab([(0, .012), (.075, .045), (.075, -.045), (0, -.012)], 0, .025, toy("#d9262e"), m=q @ FORWARD, bev=0); v.slab([(0, .012), (0, -.012), (-.075, -.045), (-.075, .045)], 0, .025, toy("#d9262e"), m=q @ FORWARD, bev=0)
    v.letters("DAILY", v.back @ at(0, .08, 0), .08, T, lay=.008); v.letters("MOO", v.back @ at(0, -.025, 0), .1, T, lay=.008)
    d = v.shape; A, I = "#f4eedd", "#1f4f7f"; d("side", [(-.1, .62), (-.5, .7), (-1.42, .74), (-1.42, .8), (-.5, .79), (-.1, .72)], A); v.text("side", "PASTEUR FASTER", (-.82, .755), .062, I); v.text("top", "7", (0, .7), .1, A)
    return v


@bike(0.95)
def pinkbolt():
    """A modern sport bike: everything ends in a point, the rider lies on it."""
    P, K, W = paint("#ea1677", .28, .1), ("#17171c", .34, 0, .75), paint("#f4f2f4", .3, 0); v = Bike("pinkbolt", 44, "#fff2a0"); F, R = (1.1, .51), (-1.04, .52)
    v.tyre(.52, .3, paint("#ea1677"), inner=.7, crown=.3); v.rim(.52, .3, ("#1c1c21", .3, .5, .5), b=.62); v.cast(.52, .3, 5, ("#1c1c21", .3, .5, .5), 10, .3, t=.06); v.hubcap(.52, .3, GUN, .13, .7, .42); v.stand(*F, .24, *R, .34)
    v.fork((.72, 1.16), F, .165, .04, ("#d8a02c", .2, 1, 0), CHROME, .62, (.05, .3)); v.caliper(.97, .58, .165, ("#d8a02c", .25, 1, 0), 30); v.sweep([(.82, .98, .05, .02), (.95, 1.06, .13, .03), (1.15, 1.09, .13, .03), (1.42, .99, .09, .02), (1.56, .86, .03, .01)], P, fat=3.4); v.slab([(1.02, 1.05), (1.24, 1.05), (1.18, .86), (1.08, .62)], .125, .145, P, plane="yz", mirror=True)
    # fairing: a beak, two flanks with a slot, a belly pan
    v.loft([(1.6, .025, 1.05, 1.09, .6, .6), (1.42, .12, 1.0, 1.17, .6, .5), (1.18, .22, .97, 1.29, .55, .6), (.86, .27, .98, 1.38, .5, .75), (.62, .27, 1.0, 1.36, .5, .8)], P, sub=2, bev=.02)
    m = at(.0, .0, 0); v.slab([(1.2, 1.16), (.7, 1.24), (.34, 1.12), (.2, .86), (.55, .8), (.86, .94)], .25, .3, P, plane="yz", mirror=True, bev=.024); v.slab([(.92, .9), (.52, .78), (.14, .85), (-.06, .74), (-.2, .5), (-.5, .33), (.24, .29), (.56, .37), (.74, .6)], .235, .285, P, plane="yz", m=at(.26, 0, .7) @ rot("Y", 11) @ at(-.26, 0, -.7), mirror=True, bev=.024); v.slab([(.8, .98), (.3, .98), (.0, .7), (.2, .42), (.6, .5)], .2, .24, K, plane="yz", mirror=True)
    v.loft([(.66, .06, .42, .56, .8, .6), (.4, .15, .29, .5, .9, .6), (-.1, .16, .28, .5, .9, .6), (-.4, .14, .32, .5, .9, .6)], K, sub=2, bev=.02); v.slab([(1.0, .92), (.72, .94), (.74, .9), (.98, .885)], .29, .43, P, plane="yz", mirror=True, bev=0)
    with v.on("glow"): v.slab([(1.46, 1.13), (1.16, 1.215), (1.12, 1.18), (1.4, 1.105)], .0, .012, STEEL, plane="yz", m=at(.128, 1.42, 1.1) @ rot("Z", 19) @ rot("Y", 8) @ at(0, -1.42, -1.1), mirror=True, bev=0)
    v.box((0, 1.33, 1.02), (.12, .1, .05), K, bev=0)
    with v.on("glass"): v.loft([(1.2, .1, 1.24, 1.29, .6, 1), (1.02, .19, 1.27, 1.43, .55, 1), (.82, .22, 1.3, 1.54, .5, 1), (.72, .22, 1.32, 1.56, .5, 1)], PLASTIC, sub=2, bev=0)
    # tank, seat, tail
    v.loft([(.62, .15, 1.0, 1.24, .6, .9), (.4, .22, .98, 1.36, .55, .8), (.12, .22, .95, 1.33, .55, .7), (-.12, .13, .95, 1.17, .6, .8)], P, sub=3, bev=.024); v.lathe((0, .36, 1.345), "z", [(.06, 0), (.055, .022), (0, .025)], K, seg=12)
    v.loft([(-.02, .11, 1.0, 1.13, .8, .8), (-.3, .16, 1.02, 1.13, .85, .8), (-.6, .15, 1.08, 1.2, .8, .8), (-.7, .12, 1.12, 1.27, .8, .8)], ("#1e1e22", .7, 0, 0), sub=2, bev=.02)
    v.loft([(-.5, .16, 1.0, 1.12, .8, .7), (-.75, .17, 1.08, 1.3, .55, .7), (-1.1, .13, 1.2, 1.41, .5, .6), (-1.5, .04, 1.36, 1.45, .6, .6)], P, sub=2, bev=.02); v.slab([(-.8, 1.2), (-1.28, 1.36), (-1.64, 1.52), (-1.3, 1.29)], .13, .15, P, plane="yz", m=at(.13, -.8, 1.2) @ rot("Z", 7) @ at(-.13, .8, -1.2), mirror=True, bev=0)
    with v.on("glow"): v.slab([(-.07, 0), (.07, 0), (.045, .03), (-.045, .03)], 0, .01, STEEL, m=at(0, -1.512, 1.385) @ BACKWARD, bev=0)
    v.pipe([(0, -1.15, 1.27), (0, -1.34, 1.2), (0, -1.45, 1.07)], .022, K, seg=6, sub=2); v.plate(at(0, -1.475, 1.07) @ rot("X", 18) @ BACKWARD, "ZIP", W, INKY, .095, .055, .07, .9, .01)
    # frame, motor, swingarm
    v.pipe([(.12, .66, 1.1), (.2, .3, .92), (.19, -.2, .66)], .045, ("#33353b", .35, 1, 0), seg=7, mirror=True); v.crank(-.08, .52, .2, .13, .26, .18); v.swing((-.26, .56), R, .225, ("#33353b", .35, 1, 0), .055, .12); v.chain((-.1, .56), R, -.185); v.shock((0, -.34, .62), (0, -.4, 1.02), .07, ("#ea1677", .35, 0, .6), False); v.guard(*R, .565, .28, 70, 128, K, 6, lip=.02)
    v.can((.24, -.34, .47), (.29, -.72, .54), .088, ("#33353b", .3, 1, 0), COPPER, [(.12, .2, .34), (.2, .0, .35)]); v.peg(-.46, .64, .14, .32); v.slab([(-.36, .7), (-.5, .72), (-.5, .54), (-.4, .52)], .165, .185, GUN, plane="yz", mirror=True, bev=0)
    v.bars([(.16, .72, 1.12), (.25, .7, 1.12), (.46, .56, 1.1)], ((.32, .645, 1.115), (.48, .54, 1.1)), .02, GUN)
    S, D, T = toy("#ea1677"), toy("#1d1d22"), toy("#f4f2f4"); v.rider((-.52, 1.33), (-.34, 1.48), (.14, 1.56), (.4, .59, 1.11), (.24, -.46, .665), S, T, D, D, D, pole=(.75, -.3, -.6), kneepole=(.5, .85, .25), pad=S, toe=-18)
    h = at(0, .3, 1.62) @ rot("X", 14); v.fullface(h, S, T)
    bolt = [(-.02, .5), (.2, .5), (.06, .1), (.24, .1), (-.16, -.6), (-.03, -.08), (-.2, -.08)]; Y = "#ffe14a"
    for a, b in ((0, 3), (3, 7)): v.print_([(bolt[i][0] * .38 + .005, bolt[i][1] * .38 - .05) for i in ((0, 1, 2, 6) if a == 0 else (6, 2, 3, 4, 5))], v.back, toy("#ffe14a"), lay=.009)
    v.sweep([(-.1, 1.63, .045, .015), (.0, 1.67, .075, .04), (.08, 1.67, .07, .04), (.14, 1.66, .03, .02)], D, fat=3)
    d = v.shape; A = "#f7f3f6"; z = [(1.3, 1.2), (.62, 1.08), (.74, .98), (.2, .8), (.36, .68), (-.4, .4), (.1, .62), (-.02, .72), (.52, .92), (.42, 1.02), (1.0, 1.16)]; d("side", z, Y); v.text("side", "9", (.02, .5), .2, A); v.text("side", "FZZT", (.62, 1.17), .085, A); v.text("side", "GONE", (-.98, 1.25), .075, A)
    d("top", [(0, 1.62), (.09, 1.34), (.03, 1.35), (.1, 1.12), (-.02, 1.3), (.03, 1.29)], Y); d("top", [(-.02, .5), (.06, .5), (.02, .32), (.08, .32), (-.06, .04), (-.01, .24), (-.07, .24)], Y); d("top", [(-.03, -.8), (.03, -.8), (.01, -1.6), (-.01, -1.6)], Y); v.text("top", "9", (0, 1.0), .16, A)
    v.panels("side", -.4, 1.3, .3, 1.3, .3); return v


@bike(0.92)
def parcelpost():
    """The post on two wheels: a yellow workhorse with a trunk, two cases and far too many parcels."""
    Y, D, K = paint("#f7bd0c", .34, 0), paint("#c8231d", .34, 0), ("#202227", .5, 0, .3); v = Bike("parcelpost", 45, "#fff0b8"); F, R = (1.12, .47), (-.9, .47)
    v.tyre(.47, .24, Y, flat=.2); v.rim(.47, .24, K); v.cast(.47, .24, 3, K, 12, .42, t=.1); v.hubcap(.47, .24, GUN, .15); v.stand(*F, .22, *R, .26)
    v.fork((.7, 1.3), F, .155, .04, K, STEEL, .5, (.05, .26)); v.guard(*F, .515, .23, 30, 135, Y, 10); v.ribbon(*F, .548, 0, .07, 31, 134, D); v.caliper(.98, .54, .15, K, 26)
    v.pipe([(.06, .64, 1.1), (.15, .3, .92), (.16, -.3, .82), (.15, -.95, .98)], .032, K, seg=7, mirror=True); v.pipe([(.05, .66, 1.0), (.1, .5, .46), (.15, .2, .33), (.15, -.32, .4), (.15, -.32, .84)], .032, K, seg=7, mirror=True); v.crank(.02, .5, .18, .13, .27, .16); v.pot(.18, .62, 24, .135, .38, STEEL, 5)
    v.pipe([(.16, .5, .92), (.31, .42, .8), (.33, .36, .55), (.16, .3, .36)], .022, CHROME, seg=6, sub=3, mirror=True); v.swing((-.3, .5), R, .19, K, .05, .08); v.chain((-.1, .5), R, -.15); v.shock((.2, -.78, .56), (.17, -.6, .95), .05, D); v.guard(*R, .52, .24, 88, 178, Y, 8)
    # tank, seat, nose
    v.sweep([(.64, 1.08, .09, .08), (.5, 1.12, .19, .15), (.2, 1.1, .2, .15), (-.02, 1.02, .13, .09)], Y, up=True, low=.8, seg=18, fat=2.9); v.sweep([(.04, 1.08, .1, .035), (-.2, 1.04, .16, .055), (-.55, 1.06, .17, .055), (-.68, 1.08, .14, .04)], ("#26272b", .7, 0, 0), fat=3)
    v.loft([(1.02, .12, 1.08, 1.26, .7, .7), (.9, .2, 1.02, 1.4, .7, .7), (.72, .22, 1.04, 1.44, .7, .75), (.62, .2, 1.08, 1.4, .7, .8)], Y, sub=2, bev=.024); v.lamp(1.02, 1.2, .1, K, deep=.6)
    with v.on("glass"): v.slab([(-.2, 0), (.2, 0), (.23, .2), (.17, .4), (-.17, .4), (-.23, .2)], -.008, .008, PLASTIC, m=at(0, .83, 1.38) @ rot("X", 112), bev=0)
    v.bars([(.05, .62, 1.36), (.2, .6, 1.42), (.38, .5, 1.44), (.56, .41, 1.42)], ((.4, .49, 1.44), (.58, .4, 1.42)), .02, STEEL); v.mirrors((.4, .5, 1.45), (.52, .56, 1.66), K, .06); v.handguard((.49, .44, 1.432), Y)
    v.slab([(-.05, .98), (-.5, .98), (-.46, .74), (-.12, .72)], .15, .19, Y, plane="yz", mirror=True, bev=.02); v.peg(.06, .5, .14, .34)
    # trunk and cases, with lids, corners and catches
    v.pipe([(.14, -.6, 1.0), (.18, -.8, 1.14), (.18, -1.4, 1.14)], .022, K, seg=6, sub=2, mirror=True)
    def case(c, s, mat, mirror=False, lid=.3):
        x, y, z = c; w, l, h = s; v.box((x, y, z - h * lid / 2), (w, l, h * (1 - lid) - .012), mat, bev=.035, seg=2, mirror=mirror); v.box((x, y, z + h * (1 - lid) / 2), (w * 1.03, l * 1.02, h * lid), mat, bev=.035, seg=2, mirror=mirror); v.box((x, y, z + h * (.5 - lid)), (w * .97, l * .97, .03), K, bev=0, mirror=mirror)
    case((0, -1.06, 1.44), (.82, .64, .56), Y); case((.42, -.93, .86), (.24, .66, .44), Y, True, .24)
    for x in (.24,): v.box((x, -1.388, 1.52), (.07, .03, .13), CHROME, mirror=True, bev=.011)
    v.box((.548, -.74, .95), (.02, .06, .1), CHROME, mirror=True, bev=0); v.box((.548, -1.12, .95), (.02, .06, .1), CHROME, mirror=True, bev=0)
    e = at(0, -1.385, 1.38) @ BACKWARD; v.slab([(-.13, -.085), (.13, -.085), (.13, .085), (-.13, .085)], 0, .008, TOOTH, m=e, bev=0); v.pipe([(-.12, .075, .012), (0, -.012, .012), (.12, .075, .012)], .007, ("#c8231d", .4, 0, .5), seg=4, sub=1, m=e); v.letters("PARCEL POST", at(0, -1.392, 1.63) @ BACKWARD, .066, ("#c8231d", .4, 0, .5))
    for x in (.42,): v.box((x, -1.268, .82), (.14, .012, .08), TAIL, mirror=True, bev=0)
    v.box((0, -1.25, 1.06), (.22, .03, .05), TAIL, bev=0)
    v.box((0, -1.23, 1.06), (.26, .04, .08), K, bev=0); v.plate(at(0, -1.3, .92) @ BACKWARD, "24/7", TOOTH, INKY, .12, .065, .075, .85, .01)
    # brown paper and string
    B, S = ("#b98a57", .82, 0, 0), ("#efe2c2", .8, 0, 0)
    def parcel(c, s, turn=0, mat=B, tag=True):
        m = at(*c) @ rot("Z", turn); w, l, h = s; v.box((0, 0, h / 2), s, mat, m=m, bev=.014)
        for sx, sy in ((.022, l + .012), (w + .012, .022)): v.box((0, 0, h / 2), (sx, sy, h + .012), S, m=m, bev=0)
        for q in (-1, 1): v.pipe([(0, 0, h + .008), (q * .045, .03, h + .045), (q * .08, .0, h + .03), (q * .03, -.01, h + .01)], .009, S, seg=4, sub=2, m=m)
        if tag: v.box((w * .28, l * .28, h + .004), (.09, .06, .006), TOOTH, m=m, bev=0)
    parcel((-.1, -1.05, 1.722), (.46, .42, .2), 7); parcel((.24, -1.12, 1.722), (.2, .3, .15), -9, ("#d8c7a4", .8, 0, 0)); parcel((-.13, -1.03, 1.925), (.27, .24, .13), -14, ("#a87848", .85, 0, 0)); parcel((0, .31, 1.248), (.26, .24, .1), 6)
    v.can((.235, -.4, .42), (.27, -1.2, .47), .062, STEEL, K, [(.1, .34, .72), (.16, .46, .58), (.21, .3, .38)])
    J, T, L = toy("#f7bd0c"), toy("#c8231d"), toy("#2b3344"); v.rider((-.33, 1.2), (-.32, 1.39), (-.2, 1.71), (.5, .44, 1.432), (.24, .06, .525), J, T, L, toy("#26272b"), toy("#26272b"), pole=(.75, -.2, -.7), pad=L)
    h = at(0, -.13, 1.88); v.face(h @ at(0, .02, 0), toy("#c98d62")); v.jet(h, J, T, brow=22)
    with v.on("glass"): v.patch(h, .2, (-60, 60), (-22, 22), PLASTIC, out=.02, n=8, k=3, size=(.98, 1.05, 1.03), deep=.004)
    d = v.shape; A, I = "#fff4d6", "#c8231d"; d("side", [(-.6, .845), (-1.3, .845), (-1.3, .79), (-.6, .79)], I); v.text("side", "SORRY WE MISSED YOU", (-.93, .905), .044, "#1d1d20"); v.text("side", "24", (-.93, .72), .11, I); v.text("side", "24", (.27, 1.12), .2, I); d("side", [(.62, 1.0), (.0, .97), (.0, .94), (.62, .96)], I); v.text("side", "24", (-.3, .86), .15, I)
    v.letters("LATE?", v.back @ at(0, .08, 0), .085, T, lay=.008); v.letters("NEVER", v.back @ at(0, -.01, 0), .085, T, lay=.008)
    v.letters("POST", at(0, .955, 1.345) @ rot("X", 42) @ FORWARD, .075, ("#a81712", .75, 0, 0), lay=.01)
    return v


@bike(0.9)
def longweekend():
    """A chopper: the front wheel arrives first, the rider some time later."""
    P, C, K = paint("#7a2fe4", .24, .2), CHROME, ("#1a181d", .55, 0, .3); v = Bike("longweekend", 46, "#ff9d4a"); F, R = (1.34, .5), (-1.0, .53)
    v.tyre(.53, .42, ("#1b1b1d", .8, 0, 0), inner=.66, crown=.33); v.rim(.53, .42, C, a=.7, b=.6); v.wires(.53, .42, 18, thick=.01); v.hubcap(.53, .42, C, .17, .7, .34); v.stand(*F, .19, *R, .4)
    v.fork((.24, 1.36), F, .135, .034, C, C, .62, (.03, .16), C); v.guard(*F, .54, .19, 78, 150, P, 7, lip=.03); v.pipe([(.09, F[0] + math.cos(math.radians(100)) * .54, F[1] + .53), (.135, F[0] - .06, F[1] + .06)], .012, C, seg=5, mirror=True); v.pipe([(.09, F[0] + math.cos(math.radians(138)) * .54, F[1] + .36), (.135, F[0] - .06, F[1] + .06)], .012, C, seg=5, mirror=True)
    # hardtail frame, painted
    v.pipe([(0, .36, 1.24), (.0, .1, 1.08), (.06, -.36, .84), (.17, -.55, .74), (.27, -1.0, .55)], .034, P, seg=8, mirror=True); v.pipe([(.0, .42, 1.17), (.05, .5, .74), (.12, .42, .38), (.17, .1, .31), (.19, -.42, .33), (.27, -1.0, .5)], .034, P, seg=8, mirror=True); v.lathe((0, 0, .12), "z", [(.06, -.12), (.065, -.1), (.065, .1), (.06, .12)], P, seg=12, m=along((0, .3, 1.31), (0, .5, 1.13))[0])
    v.cyl((-.3, *R), (.3, *R), .03, STEEL, mirror=False); v.lathe((.3, *R), "x", [(.055, 0), (.05, .025), (0, .035)], C, seg=8, mirror=True)
    # the big V
    v.crank(.04, .47, .19, .16, .3, .15, STEEL, C); v.pot(.12, .52, 24, .135, .5, STEEL, 7, top=C); v.pot(-.06, .52, -24, .135, .5, STEEL, 7, top=C); v.lathe((.12, .03, .78), "x", [(.06, 0), (.12, .06), (.13, .1), (.12, .13), (.06, .14), (0, .15)], C, seg=16, mirror=True); v.lathe((.12, .03, .78), "x", [(.055, .146), (0, .162)], P, seg=12, mirror=True, ends=False)
    for y in (.28, -.22): v.pipe([(.12, y * .8, .56), (.13, y * 1.08 + .0, .92)], .012, C, seg=5, mirror=True)
    v.can((.28, -.5, .43), (.315, -1.44, .5), .062, C, C, [(.12, .3, .8), (.24, .4, .72), (.28, .32, .48), (.28, .0, .42)], horn=True); v.pipe([(.1, -.2, .8), (.24, -.18, .74), (.28, -.3, .57), (.285, -.6, .545), (.31, -1.2, .6)], .034, C, seg=8, sub=3, mirror=True)
    # tank, saddle, fat mudguard
    v.sweep([(.44, 1.2, .035, .04), (.32, 1.2, .13, .1), (.12, 1.13, .19, .135), (-.12, 1.02, .16, .115), (-.4, .87, .04, .035)], P, sub=4, seg=20, low=.6); v.lathe((.06, .16, 1.262), "z", [(.04, 0), (.04, .02), (0, .03)], C, seg=10, mirror=True)
    v.sweep([(-.34, .9, .07, .025), (-.5, .88, .18, .04), (-.72, .93, .19, .045), (-.84, 1.03, .15, .035), (-.88, 1.1, .08, .02)], ("#241a22", .6, 0, .15), fat=2.8, sub=3); v.guard(*R, .585, .46, 28, 160, P, 13, lip=.09, crown=.05)
    for x in (-.1, .1): v.lathe((x, -.66, .8), "z", [(.03, 0), (.045, .02), (.03, .04), (.045, .06), (.03, .08), (.045, .1)], C, seg=8)
    # sissy bar with a pad and a bedroll
    v.pipe([(.25, -1.0, .6), (.25, -1.12, 1.06), (.2, -1.17, 1.24), (.09, -1.19, 1.335), (0, -1.195, 1.35)], .02, C, seg=7, sub=3, mirror=True)
    U = toy("#8a4cf2", .7); v.lathe((0, -1.29, 1.2), "x", [(0, -.33), (.06, -.33), (.062, -.325), (.1, -.325), (.125, -.3), (.13, 0), (.125, .3), (.1, .325), (.062, .325), (.06, .33), (0, .33)], U, seg=14)
    for s in (-.325, .325): v.lathe((s, -1.29, 1.2), "x", [(.085, -.012), (.085, .012)], toy("#ffb15a"), seg=12); v.lathe((s * 1.02, -1.29, 1.2), "x", [(.05, -.012), (.05, .012)], toy("#e0408a"), seg=10)
    for x in (.17,): v.lathe((x, -1.29, 1.2), "x", [(.137, -.02), (.137, .02)], HIDE, seg=14, mirror=True); v.box((x, -1.43, 1.2), (.05, .012, .05), BRASS, mirror=True, bev=0)
    b = at(0, -1.585, .8) @ rot("X", -4); v.lathe((0, 0, 0), "-y", [(.07, -.07), (.075, .01), (.06, .02)], C, seg=14, m=b)
    v.lathe((0, 0, 0), "-y", [(.06, .018), (0, .035)], TAIL, seg=12, m=b, ends=False)
    v.lamp(.56, 1.27, .1); v.pipe([(0, .5, 1.2), (0, .38, 1.2)], .02, C, seg=6)
    # handlebar up at shoulder height
    v.bars([(.04, .22, 1.38), (.13, .2, 1.42), (.33, .12, 1.72), (.39, .06, 1.84), (.55, -.08, 1.84)], ((.4, .045, 1.845), (.57, -.1, 1.84)), .021, C, K); v.peg(.44, .52, .1, .4)
    for x in (.4, .48, .55): v.pipe([(x, .03 - (x - .42), 1.8), (x + .01, -.04 - (x - .42), 1.7), (x - .01, -.1 - (x - .42), 1.6)], .007, toy("#ffb15a" if x == .48 else "#e0408a"), seg=4, sub=2, mirror=True)
    S, V_, J = toy("#e3a07c"), toy("#6d2ad6"), toy("#2b3a5e", .6); v.rider((-.6, 1.05), (-.64, 1.24), (-.66, 1.57), (.485, -.03, 1.842), (.3, .4, .545), V_, V_, J, toy("#2a1a16"), toy("#2a1a16"), pole=(.6, -.3, -.75), kneepole=(.7, .1, 1), toe=16, thin=1.1, pad=J)
    h = at(0, -.6, 1.75) @ rot("X", 8); v.face(h, S, .165, smile=False); v.patch(h, .19, (0, 360), (18, 90), V_, out=0, n=20, k=6, size=(1, 1.05, 1.02)); v.patch(h, .19, (0, 359.5), (13, 22), K, out=.008, n=20, k=1, size=(1, 1.05, 1.02)); v.patch(h, .19, (24, 180), (-13, 13), toy("#ffb15a"), axis="x", n=12, k=2, size=(1, 1.05, 1.02)); v.box((.062, .162, .02), (.1, .025, .06), INKY, m=h, mirror=True, bev=.012); v.box((0, .165, .035), (.06, .015, .015), INKY, m=h, bev=0)
    H = toy("#8a4a24", .7); v.sweep([(.135, -.06, .1, .035), (.15, -.12, .13, .055), (.14, -.24, .09, .05), (.13, -.36, .02, .015)], H, m=h, fat=2.4, seg=12); v.pipe([(-.1, .15, -.075), (-.04, .185, -.05), (0, .19, -.062), (.04, .185, -.05), (.1, .15, -.075)], .022, H, seg=6, sub=2, m=h); v.pipe([(0, -.17, -.05), (0, -.2, -.1), (0, -.2, -.15)], .035, H, seg=7, sub=2, m=h)
    # a sunset on the vest, sunset pinstripes on the paint
    q = v.back @ at(0, .055, 0); R0 = .11
    for i, c in enumerate(("#ffd05a", "#ff9a3c", "#ff5f57", "#e0408a")):
        hi = R0 - i * .044; lo = hi - .036 if i else hi - .05; hi = hi if i else R0 * .999; ys = [hi - (hi - lo) * k / 4 for k in range(5)]; xs = [math.sqrt(max(1e-6, R0 * R0 - y * y)) for y in ys]
        for k in range(4): v.print_([(-xs[k], ys[k]), (-xs[k + 1], ys[k + 1]), (xs[k + 1], ys[k + 1]), (xs[k], ys[k])], q, toy(c), lay=.008)
    v.letters("LONG WEEKEND", q @ at(0, -.128, 0), .04, toy("#ffd05a"), lay=.008)
    for i, c in enumerate(("#ffd05a", "#ff9a3c", "#ff5f57", "#f04a94")): z = i * .021; stripe(v, "side", [(.42, 1.2 - z), (.2, 1.165 - z), (-.05, 1.07 - z), (-.34, .9 - z * .6)], .012, c); stripe(v, "top", [(.2 - i * .022, -.5), (.2 - i * .022, -1.7)], .012, c); stripe(v, "top", [(-.2 + i * .022, -.5), (-.2 + i * .022, -1.7)], .012, c)
    v.shape("top", ring(0, -.98, .08), "#ffd05a"); v.shape("top", ring(0, .1, .06), "#ffb15a"); v.text("side", "MONDAY NEVER", (-1.0, 1.12), .05, "#ffd05a")
    return v


@bike(0.94)
def redseventy():
    """An old works racer behind a dustbin fairing, number 70."""
    P, C, K = paint("#d0220f", .3, .15), paint("#f2e9d2", .36, 0), ("#1b1a1b", .5, 0, .3); v = Bike("redseventy", 47, "#ffd88a"); F, R = (1.06, .52), (-1.06, .52)
    v.tyre(.52, .22, ("#1b1b1d", .8, 0, 0)); v.rim(.52, .22, ("#d6b777", .24, 1, 0)); v.wires(.52, .22, 20, CHROME); v.hubcap(.52, .22, ("#c9ccd1", .3, 1, 0), .26, .85, 0); v.stand(*F, .19, *R, .23)
    # the dustbin: one hammered shell, sawn open for the wheel
    g = Bike.hull([(1.67, .8, .035, .05), (1.62, .8, .14, .17), (1.44, .8, .255, .33), (1.05, .81, .345, .44), (.6, .83, .365, .47), (.25, .81, .345, .44), (.0, .78, .31, .39)], seg=28, sub=4, fat=2.3, up=True); g = (g[0], g[1][:-1])
    n = 26; disc = [(F[0] + math.cos(i / n * 2 * math.pi) * .4, F[1] + math.sin(i / n * 2 * math.pi) * .4) for i in range(n)]; tube = ([(s, y, z) for s in (-.6, .6) for y, z in disc], [list(range(n))[::-1], list(range(n, 2 * n))] + [[i, (i + 1) % n, n + (i + 1) % n, n + i] for i in range(n)])
    box = lambda x, y0, y1, z0, z1: ([(sx * x, y, z) for z in (z0, z1) for y in (y0, y1) for sx in (-1, 1)], [[0, 1, 3, 2], [4, 6, 7, 5], [0, 4, 5, 1], [2, 3, 7, 6], [0, 2, 6, 4], [1, 5, 7, 3]]); v.cut(g, .022, [tube, box(.17, .45, 1.62, .0, .62), box(.6, -.3, .72, .0, .5)], P)
    with v.on("glass"): v.sweep([(.7, 1.27, .15, .02), (.5, 1.34, .2, .09), (.3, 1.4, .19, .1), (.2, 1.42, .17, .1)], PLASTIC, seg=16, up=True)
    v.fork((.7, 1.16), F, .14, .034, K, CHROME, .5, (.05, .25), GUN)
    # nose: air slot, number roundel, two bolted straps
    m = at(0, 1.5, 1.09) @ rot("X", 46) @ FORWARD; v.sticker(.13, m, TOOTH, .95, off=.007); v.letters("70", m, .14, INKY, .85, lay=.016)
    for i in range(4): v.box((0, 1.655 - abs(i - 1.5) * .01, .7 + i * .035), (.16 - i * .01, .03, .014), K, bev=0)
    v.pipe([(.0, .62, 1.12), (.12, .2, .98), (.14, -.4, .88), (.12, -1.1, 1.0)], .03, K, seg=7, mirror=True); v.pipe([(.1, .5, .42), (.15, .1, .32), (.15, -.36, .36), (.14, -.4, .88)], .028, K, seg=7, mirror=True); v.crank(.0, .5, .19, .15, .28, .17, STEEL, ("#c9ccd1", .28, 1, 0)); v.pot(.08, .62, 6, .15, .42, STEEL, 8, top=("#c9ccd1", .28, 1, 0)); v.swing((-.36, .48), R, .18, K, .045, .075); v.chain((-.1, .5), R, -.145); v.shock((.2, -.94, .6), (.16, -.8, 1.0), .046, CHROME)
    # tank with a hammered knee hollow, leather saddle and pad, round tail
    v.sweep([(.5, 1.14, .1, .08), (.34, 1.19, .18, .13), (.1, 1.16, .17, .13), (-.1, 1.08, .12, .1), (-.24, 1.03, .08, .06)], P, up=True, low=.8, sub=4, seg=18); v.lathe((0, .3, 1.315), "z", [(.05, -.01), (.05, .015), (.035, .025), (0, .025)], ("#d6b777", .24, 1, 0), seg=12)
    v.sweep([(-.18, 1.1, .09, .03), (-.36, 1.06, .15, .05), (-.62, 1.08, .165, .055), (-.76, 1.14, .13, .035)], ("#8a4a22", .5, 0, .3), fat=2.7, sub=3); v.sweep([(-.74, 1.16, .1, .06), (-.82, 1.2, .145, .1), (-1.05, 1.19, .165, .13), (-1.32, 1.1, .12, .11), (-1.55, 1.0, .04, .045)], P, up=True, sub=4, seg=20, low=.85); v.guard(*R, .565, .24, 50, 176, P, 11, lip=.05)
    b = at(0, -1.3, 1.215) @ rot("X", -62) @ BACKWARD; v.sticker(.105, b, TOOTH, 1.05, off=.007); v.letters("70", b, .125, INKY, .85, lay=.012)
    a = math.radians(148); b = at(0, R[0] + math.cos(a) * .59, R[1] + math.sin(a) * .59) @ rot("X", -32); v.lathe((0, 0, 0), "-y", [(.05, -.03), (.052, .02), (.044, .03)], CHROME, seg=12, m=b); v.lathe((0, 0, 0), "-y", [(.043, .028), (0, .045)], TAIL, seg=12, m=b, ends=False)
    v.bars([(.14, .7, 1.1), (.22, .66, 1.1), (.4, .5, 1.08)], ((.27, .62, 1.095), (.42, .48, 1.08)), .019, CHROME, HIDE, lever=False); v.peg(-.42, .55, .14, .33)
    v.can((.255, -.24, .45), (.305, -1.4, .59), .09, ("#b9bcc1", .3, 1, 0), K, [(.11, .24, .72), (.2, .34, .58), (.25, .16, .46)], horn=True); v.bolts([(.367, .55, .98), (.367, .2, .98), (.36, .55, .62)], axis="x", r=.014)
    S, T, J = toy("#d0220f"), toy("#f2e9d2"), toy("#33241d", .6); v.rider((-.5, 1.24), (-.34, 1.42), (.08, 1.56), (.345, .55, 1.09), (.24, -.42, .575), S, T, J, toy("#241814"), J, pole=(.8, -.2, -.65), kneepole=(.5, .85, .2), toe=-14, pad=J)
    h = at(0, .23, 1.66) @ rot("X", 6); v.face(h @ at(0, .02, 0), toy("#f0bd98")); s = (.97, 1.06, 1.05); v.patch(h, .19, (0, 360), (20, 90), S, out=0, n=20, k=6, size=s); v.patch(h, .19, (0, 359.5), (14, 23), T, out=.007, n=20, k=1, size=s); v.patch(h, .185, (68, 292), (-40, 16), J, out=0, n=12, k=4, size=s, deep=.045); v.goggles(h, J, ("#d6b777", .24, 1, 0), .175, -4, ("#2b3a34", .05, .3, .85)); v.letters("70", h @ at(0, -.17, .12) @ rot("X", -36) @ BACKWARD, .09, T, lay=.009)
    v.letters("70", v.back @ at(0, -.05, 0), .18, T, .9, lay=.008); v.sweep([(-.02, 1.6, .06, .03), (-.22, 1.69, .045, .02), (-.4, 1.64, .055, .02), (-.54, 1.69, .04, .014)], T, fat=3, sub=4, m=rot("Z", -40))
    d = v.shape; A, I = "#f3ead4", "#1b1716"; d("side", ring(.3, .84, .2, 26), A); v.text("side", "70", (.3, .84), .25, I); stripe(v, "side", [(1.7, .98), (1.1, 1.12), (.55, 1.17), (.0, 1.1)], .035, A); d("side", ring(-1.1, 1.16, .1), A); v.text("side", "70", (-1.1, 1.16), .11, I); v.text("side", "GRANDAD OIL", (.33, .56), .062, A); d("top", [(-.05, .5), (.05, .5), (.05, -.2), (-.05, -.2)], A)
    d("top", [(-.03, 1.5), (.03, 1.5), (.03, .3), (-.03, .3)], A); return v


@bike(0.9)
def starroller():
    """What the astronauts went out for bread on: mesh wheels, a dish, a solar sail and a small rocket."""
    W, G, N = paint("#efe9dc", .34, 0), ("#e6a92f", .2, 1, 0), paint("#1f2f63", .34, .1); FOIL = ("#d99a2a", .32, 1, 0); v = Bike("starroller", 48, "#8fd0ff"); F, R = (1.08, .52), (-.98, .52)
    # wheels: gold hoops with a woven steel tread
    r, w = .5, .32; v.rr, v.wr, v.hub = r, w, G; c = tuple(WHEEL_AT)
    with v.on("wheel"):
        for s in (-1, 1): v.lathe((s * w * .46, 0, WHEEL_AT.z), "x", [(r * .84, -.016), (r * .87, -.014), (r * .87, .014), (r * .84, .016), (r * .84, -.016)], G, seg=32, ends=False); v.lathe((s * w * .3, 0, WHEEL_AT.z), "x", [(r * .2, 0), (r * .24, s * .02), (r * .13, s * .055), (0, s * .06)], W, seg=14, ends=False)
        v.lathe(c, "x", [(r * .5, -w * .06), (r * .53, 0), (r * .5, w * .06)], G, seg=24, ends=False); v.lathe(c, "x", [(r * .2, -w * .3), (r * .2, w * .3)], GUN, seg=14)
        for i in range(34):
            a = i / 34 * 2 * math.pi
            for s in (-1, 1): v.pipe([(-w * .46, math.cos(a) * r * .85, c[2] + math.sin(a) * r * .85), (0, math.cos(a + s * .16) * r * .975, c[2] + math.sin(a + s * .16) * r * .975), (w * .46, math.cos(a + s * .32) * r * .85, c[2] + math.sin(a + s * .32) * r * .85)], .0075, STEEL, seg=3, sub=2)
        for i in range(16):
            m = Matrix.Translation(WHEEL_AT) @ rot("X", i * 22.5)
            for s in (-1, 1): v.box((0, 0, 0), (w * .4, .04, r * .06), ("#8f949c", .34, 1, 0), m=m @ at(s * w * .2, 0, r * .94) @ rot("Y", s * 20) @ rot("Z", s * 24), bev=0)
        for s in (-1, 1): v.lathe((s * w * .4, 0, WHEEL_AT.z), "x", [(r * .85, 0), (r * .79, -s * .02), (r * .775, -s * .02)], STEEL, seg=28, ends=False)
        for i in range(6):
            a = i / 6 * 2 * math.pi
            for s in (-1, 1): v.pipe([(s * w * .3, math.cos(a) * r * .2, c[2] + math.sin(a) * r * .2), (s * w * .46, math.cos(a + .3) * r * .83, c[2] + math.sin(a + .3) * r * .83)], .02, G, seg=4)
    v.stand(*F, .29, *R, .32)
    for y in (F[0], R[0]): v.guard(y, .52, .565, .38, 38, 142, W, 9, lip=.03, thick=.018); v.pipe([(.17, y + .3, .52 + .46), (.21, y + .02, .56)], .013, G, seg=5, mirror=True); v.pipe([(.17, y - .3, .52 + .46), (.21, y - .02, .56)], .013, G, seg=5, mirror=True)
    # girder fork, gold trusses
    v.pipe([(.12, .66, 1.36), (.21, .78, 1.1), (.23, 1.08, .52)], .034, W, seg=8, sub=3, mirror=True); v.pipe([(.12, .8, 1.36), (.2, .95, 1.1), (.23, 1.12, .56)], .018, G, seg=6, sub=3, mirror=True); v.cyl((-.26, *F), (.26, *F), .03, STEEL, mirror=False); v.lathe((.25, *F), "x", [(.06, 0), (.055, .02), (0, .03)], G, seg=8, mirror=True); v.box((0, .74, 1.3), (.3, .16, .05), G, bev=.012); v.shock((0, .72, 1.12), (0, .74, 1.3), .05, G, False)
    for a, b in (((.13, .6, 1.2), (.2, .1, .48)), ((.2, .1, .48), (.2, -.4, .5)), ((.2, -.4, .5), (.14, -.55, 1.05)), ((.13, .6, 1.2), (.14, -.55, 1.05)), ((.2, .1, .48), (.14, -.1, 1.12)), ((.2, -.4, .5), (.14, -.1, 1.12)), ((.2, -.4, .5), (.225, *R)), ((.14, -.6, 1.05), (.225, *R))): v.cyl(a, b, .02, G, seg=6); v.ball(a, .032, G, seg=7, mirror=True)
    v.cyl((-.25, *R), (.25, *R), .03, STEEL, mirror=False)
    # tanks wrapped in foil, a white capsule on top
    v.ball((0, .12, .68), .19, FOIL, seg=10); v.ball((0, -.26, .66), .17, FOIL, seg=10); v.lathe((0, .12, .68), "z", [(.195, -.012), (.195, .012)], STEEL, seg=16, ends=False); v.lathe((.12, .32, .52), "z", [(0, -.06), (.055, -.05), (.06, .05), (0, .07)], W, seg=10, mirror=True); v.box((0, -.08, .42), (.24, .36, .06), GUN, bev=.012)
    v.sweep([(.68, 1.17, .1, .08), (.52, 1.17, .18, .13), (.2, 1.13, .2, .14), (-.06, 1.06, .16, .1), (-.2, 1.02, .1, .06)], W, up=True, seg=18, low=.8, fat=2.8); v.sweep([(-.06, 1.1, .1, .03), (-.3, 1.07, .16, .05), (-.56, 1.1, .16, .05), (-.64, 1.13, .12, .03)], ("#3a3f49", .6, 0, 0), fat=3)
    v.sweep([(.96, 1.22, .1, .06), (.88, 1.24, .19, .12), (.74, 1.27, .2, .13), (.62, 1.27, .12, .08)], W, up=True, seg=16, fat=3); v.lamp(.93, 1.23, .075, G, x=.095, deep=.5)
    v.bars([(.05, .7, 1.38), (.2, .66, 1.42), (.34, .56, 1.44), (.52, .45, 1.42)], ((.36, .545, 1.44), (.54, .44, 1.42)), .02, G, ("#3a3f49", .6, 0, 0), lever=False); v.peg(.0, .5, .18, .36, G); v.box((0, .62, 1.42), (.16, .02, .1), GUN, r=("X", -30), bev=0)
    with v.on("glow"): v.box((0, .608, 1.424), (.13, .012, .07), GUN, r=("X", -30), bev=0)
    # the rocket under the tail, pointed fins
    v.lathe((0, -1.0, 1.12), "-y", [(.02, -.42), (.09, -.36), (.15, -.2), (.17, 0), (.17, .26), (.15, .36), (.11, .4)], W, seg=20); v.lathe((0, -1.0, 1.12), "-y", [(.172, .06), (.178, .065), (.178, .115), (.172, .12)], G, seg=20, ends=False); v.lathe((0, -1.0, 1.12), "-y", [(.153, -.19), (.16, -.185), (.17, -.1), (.165, -.09)], N, seg=20, ends=False)
    v.lathe((0, -1.4, 1.12), "-y", [(.08, 0), (.075, .03), (.12, .13), (.145, .2), (.15, .2), (.15, .22), (.13, .22)], G, seg=18, ends=False); v.lathe((0, -1.4, 1.12), "-y", [(.13, .22), (.07, .05), (0, .05)], SOOT, seg=16, ends=False, wound=True); v.ends.append(((0, -1.62, 1.12), .13))
    with v.on("glow"): v.lathe((0, -1.4, 1.12), "-y", [(.075, .065), (.02, .07)], STEEL, seg=14, ends=False, wound=True)
    for a in (35, 145): v.slab([(-.1, .15), (-.38, .15), (-.46, .3), (-.3, .29)], -.012, .012, N, plane="yz", m=at(0, -1.0, 1.12) @ rot("Y", 90 - a), bev=0)
    v.pipe([(.12, -.62, 1.06), (.12, -.8, 1.12)], .02, G, seg=6, mirror=True)
    # solar sail: two wings behind the rider, dish on a mast
    cell = ("#142a66", .16, .5, .8)
    for s in (-1, 1):
        m = at(s * .1, -1.02, 1.5) @ rot("Y", -s * 14) @ rot("X", 30); v.box((s * .255, 0, 0), (.47, .46, .022), G, m=m, bev=0)
        for i in range(3):
            for j in range(3): v.box((s * (.105 + i * .149), .143 - j * .143, .014), (.134, .128, .012), cell, m=m, bev=0)
        v.box((s * .255, 0, -.014), (.42, .4, .01), W, m=m, bev=0)
    v.pipe([(0, -.95, 1.28), (0, -1.02, 1.5)], .024, G, seg=7); v.box((0, -1.02, 1.5), (.26, .12, .05), W, bev=.012); v.pipe([(-.16, -.72, 1.14), (-.3, -.74, 1.4), (-.33, -.78, 1.86)], .014, G, seg=6, sub=3)
    q = at(-.33, -.82, 1.93) @ rot("Z", -26) @ rot("X", 126); v.lathe((0, 0, 0), "z", [(.03, -.03), (.12, .0), (.19, .06), (.2, .068), (.19, .07)], W, seg=20, m=q, ends=False); v.lathe((0, 0, 0), "z", [(.19, .07), (.12, .012), (0, -.012)], W, seg=20, m=q, ends=False, wound=True); v.pipe([(0, 0, -.01), (0, 0, .15)], .009, G, seg=5, m=q); v.ball((0, 0, .16), .022, toy("#d9262e"), seg=7, m=q)
    for a in (0, 120, 240): v.pipe([(math.cos(math.radians(a)) * .14, math.sin(math.radians(a)) * .14, .03), (0, 0, .15)], .006, G, seg=3, m=q)
    v.pipe([(.2, .72, 1.34), (.24, .7, 1.66), (.27, .68, 1.96)], .007, STEEL, seg=5, sub=2); v.ball((.272, .678, 1.97), .022, toy("#d9262e"), seg=7)
    S, T = toy("#f1ede2", .5), toy("#e6a92f", .3); v.rider((-.32, 1.2), (-.29, 1.39), (-.12, 1.7), (.46, .49, 1.432), (.25, .02, .525), S, T, S, toy("#8b9099"), toy("#e6a92f", .3), pole=(.8, -.2, -.5), thin=1.12, pad=toy("#8b9099"))
    m = v.back; v.box((0, .03, .05), (.27, .32, .13), S, m=m, bev=.03, seg=2); v.box((0, .06, .118), (.2, .1, .012), G, m=m, bev=0); v.lathe((.07, -.09, .11), "z", [(.024, 0), (.024, .02), (0, .024)], toy("#d9262e"), seg=8, m=m); v.lathe((-.01, -.09, .11), "z", [(.024, 0), (.024, .02), (0, .024)], toy("#1f2f63"), seg=8, m=m); v.letters("ROLL", m @ at(0, .06, .124), .055, toy("#1f2f63")); v.pipe([(.12, -.08, .06), (.21, -.05, .0), (.2, .02, -.18)], .018, T, seg=6, sub=3, m=m, mirror=True)
    h = at(0, -.05, 1.9); s = (1, 1.03, 1); v.patch(h, .222, (0, 360), (-56, 90), S, out=0, n=22, k=9, size=s); v.lathe((0, 0, -.19), "z", [(.15, -.03), (.165, -.01), (.165, .02), (.14, .035)], T, seg=18, m=h); v.patch(h, .222, (-72, 72), (-28, 36), S, out=.012, n=12, k=5, size=s); v.patch(h, .222, (-64, 64), (-22, 30), ("#f0a51e", .05, .9, .85), out=.022, n=12, k=5, size=s); v.lathe((.222, 0, .02), "x", [(.05, -.01), (.045, .025), (0, .03)], T, seg=10, m=h, mirror=True)
    d = v.shape; I, A = "#1f2f63", "#d9952a"; v.text("side", "STAR ROLLER", (.27, 1.15), .066, I); d("side", star(.56, 1.2, .05), A); d("side", star(-1.07, 1.12, .07), A); v.text("top", "8", (0, 1.24), .17, I); d("top", star(.09, .8, .05), A); d("top", star(-.09, .8, .05), A); d("top", [(-.03, .62), (.03, .62), (.03, -.1), (-.03, -.1)], I); v.text("top", "8", (0, -.98), .15, I)
    return v


VEHICLES = [mudhopper, doubleshot, milkround, pinkbolt, parcelpost, longweekend, redseventy, starroller]
