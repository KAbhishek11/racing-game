"""Builds every car and plane, bakes one PBR texture set each, and exports GLBs to public/models.

Run:  npm run models                        (all vehicles)
      ... -- --only wasp,redkite            (some of them)
      ... -- --preview out.png              (also render the finished GLBs under studio lights)
Axes: Blender +Y is the nose, +Z is up. glTF export turns that into three.js -Z / +Y.

Paper planes (dart, glider, looper, mapwing) are folded from printed sheets further down: one "body" mesh, no
clearcoat, the front of the sheet in one half of the texture and the back in the other.

Output per vehicle: "body" and "wheel_fl/fr/rl/rr" share one baked material (base colour,
clearcoat/roughness/metalness packed in R/G/B, normal), plus "glass" and "glow".
"""
import bpy, bmesh, json, math, os, random, struct, sys
import numpy as np
from mathutils import Matrix, Vector

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
OUT = os.path.join(ROOT, "public", "models")
FONTS = next((p for p in (os.path.join(ROOT, *[".."] * i, "node_modules", "@fontsource") for i in range(5)) if os.path.isdir(p)), "")   # in a git worktree they lie further up, as Node looks for them
TMP = os.path.join(os.environ.get("TMPDIR", "/tmp"), "vehicle-bake")
SIZE, OVER = 1024, 2            # final texture size, and how much larger it is baked
WHEEL_AT = Vector((0, 0, 9))    # the wheel is baked away from the body so it gets clean occlusion
PROP_AT = Vector((0, 0, 18))    # and so is the propeller, drawn round the origin `with v.on("prop")`; v.props lists where it goes: (name, (x, y, z), size)
TURN_AT = 40                    # and so is every other part that moves by itself (rotors, a steering fork): v.turning = [(node name, part, (x, y, z), scale)], drawn round the origin `with v.on(part)`

# Every surface is (hex, roughness, metalness, clearcoat)
def paint(h, rough=.36, metal=.12): return (h, rough, metal, 1)

YELLOW, ORANGE, RED, PINK = paint("#f4b400"), paint("#ea5f08"), paint("#c4101c"), paint("#dc1f6e")
PURPLE, BLUE, NAVY, TEAL = paint("#6a2598"), paint("#1263d6"), paint("#16254f"), paint("#0f9a94")
CREAM, WHITE, ICE, BLACK = paint("#e8dfca", metal=0), paint("#ecebe6", metal=0), paint("#a9bfd6"), paint("#15151a")
STEEL, GUN, CHROME = ("#a9adb4", .30, 1, 0), ("#3d4047", .42, 1, 0), ("#dfe2e6", .10, 1, 0)
BRASS, COPPER = ("#b9822f", .28, 1, 0), ("#b5623a", .30, 1, 0)
PLASTIC, CARBON, RUBBER = ("#1b1c20", .52, 0, 0), ("#202227", .30, 0, .6), ("#141416", .82, 0, 0)
SEAT, HOSE, SOOT = ("#33241d", .7, 0, 0), ("#7a1418", .5, 0, 0), ("#1a1411", .75, .3, 0)


def rgb(h): return tuple(int(h[i:i + 2], 16) / 255 for i in (1, 3, 5))
def linear(h): return tuple(x / 12.92 if x <= .04045 else ((x + .055) / 1.055) ** 2.4 for x in rgb(h)) + (1.0,)
def rot(axis, deg): return Matrix.Rotation(math.radians(deg), 4, axis)
def at(x, y, z): return Matrix.Translation((x, y, z))


def spline(rows, sub):
    """Catmull-Rom through rows of numbers."""
    if sub < 2 or len(rows) < 3: return [tuple(r) for r in rows]
    out = []
    for i in range(len(rows) - 1):
        p0, p1, p2, p3 = rows[max(0, i - 1)], rows[i], rows[i + 1], rows[min(len(rows) - 1, i + 2)]
        for s in range(sub):
            t = s / sub
            out.append(tuple(.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3)
                             for a, b, c, d in zip(p0, p1, p2, p3)))
    return out + [tuple(rows[-1])]


class Part:
    def __init__(self): self.v, self.f, self.s, self.e = [], [], [], []


class Vehicle:
    def __init__(self, name, seed):
        self.name, self.parts, self.target, self.nodes, self.props, self.turning = name, {}, "body", [], [], []
        self.chip = ("#7d7a74", "#b9babd", .9)    # what shows where paint is worn: undercoat, then the bare stuff and how metallic it is
        self.art = {"top": [], "side": []}; self.lines = {"top": [], "side": []}
        self.rnd = random.Random(seed); self.glow = "#ffffff"

    # ------------------------------------------------------------ geometry core
    def add(self, verts, faces, mat, bev=.018, seg=2, mirror=False, m=None, wound=False):
        """wound: keep the side the faces were drawn for. Without it an open bowl or tube always shows its outside, and a throat seen from behind is a hole."""
        if m is not None: verts = [tuple(m @ Vector(v)) for v in verts]
        self._emit(verts, faces, mat, bev, seg, wound)
        if mirror: self._emit([(-x, y, z) for x, y, z in verts], [f[::-1] for f in faces], mat, bev, seg, wound)

    def _emit(self, verts, faces, mat, bev, seg, wound=False):
        me = bpy.data.meshes.new("p"); me.from_pydata(verts, [], faces)
        bm = bmesh.new(); bm.from_mesh(me)
        bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-5)
        if not wound: bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
        bm.to_mesh(me); bm.free()
        ob = bpy.data.objects.new("p", me); bpy.context.scene.collection.objects.link(ob)
        for _ in range(2): me.materials.append(bpy.data.materials.get("x") or bpy.data.materials.new("x"))
        if bev:
            b = ob.modifiers.new("b", "BEVEL")
            if bev < .016: seg = 1
            b.width, b.segments, b.limit_method, b.angle_limit = bev, seg, "ANGLE", math.radians(30)
            b.material, b.use_clamp_overlap, b.profile = 1, True, .5
        ev = ob.evaluated_get(bpy.context.evaluated_depsgraph_get()); em = ev.to_mesh()
        p = self.parts.setdefault(self.target, Part()); base = len(p.v)
        p.v += [tuple(v.co) for v in em.vertices]
        for poly in em.polygons:
            p.f.append([base + i for i in poly.vertices]); p.s.append(mat[poly.index] if isinstance(mat, list) else mat); p.e.append(poly.material_index)   # a list has one for each face, and needs bev=0
        ev.to_mesh_clear(); bpy.data.objects.remove(ob); bpy.data.meshes.remove(me)

    def on(self, key):
        v = self
        class Swap:
            def __enter__(s): s.old = v.target; v.target = key
            def __exit__(s, *a): v.target = s.old
        return Swap()

    # ------------------------------------------------------------ shapes
    @staticmethod
    def section(r, x=0, grow=0):
        y, w, zb, zt, tr, br = r; w += grow; zt += grow; h = zt - zb
        return [(x + a, y, b) for a, b in ((-w * br, zb), (w * br, zb), (w, zb + h * .35), (w, zb + h * .6),
                                           (w * tr, zt), (-w * tr, zt), (-w, zb + h * .6), (-w, zb + h * .35))]

    def loft(self, rings, mat, x=0, sub=3, bev=.03, **k):
        """rings: (y, half_width, z_bottom, z_top, top_ratio, bottom_ratio)"""
        rings = spline(rings, sub); verts = [p for r in rings for p in self.section(r, x)]; faces = []; n = 8
        for r in range(len(rings) - 1):
            faces += [[r * n + i, r * n + (i + 1) % n, (r + 1) * n + (i + 1) % n, (r + 1) * n + i] for i in range(n)]
        faces += [list(range(n))[::-1], [(len(rings) - 1) * n + i for i in range(n)]]
        self.add(verts, faces, mat, bev=bev, **k)

    def arch(self, rings, y, width, mat, grow=.012, thick=.03, x=0, **k):
        """A hoop that hugs a loft: canopy frames and body seams."""
        rs = spline(rings, 12); near = lambda yy: min(rs, key=lambda r: abs(r[0] - yy)); verts, faces = [], []
        for yy in (y - width / 2, y + width / 2):
            r = (yy,) + tuple(near(yy)[1:])
            for g in (grow, grow - thick):
                s = self.section(r, x, g); verts += [s[i] for i in (1, 2, 3, 4, 5, 6, 7, 0)]
        for i in range(7):
            j = i + 1
            faces += [[i, j, 16 + j, 16 + i], [8 + i, 24 + i, 24 + j, 8 + j], [i, 8 + i, 8 + j, j], [16 + i, 16 + j, 24 + j, 24 + i]]
        faces += [[0, 16, 24, 8], [7, 15, 31, 23]]
        self.add(verts, faces, mat, bev=.006, seg=1, **k)

    def slab(self, poly, lo, hi, mat, plane="xy", bev=.016, **k):
        """Extrude a 2D outline. 'xy' = wing (thickness z), 'yz' = fin (thickness x)."""
        n = len(poly); put = (lambda p, t: (p[0], p[1], t)) if plane == "xy" else (lambda p, t: (t, p[0], p[1]))
        verts = [put(p, lo) for p in poly] + [put(p, hi) for p in poly]
        faces = [list(range(n))[::-1], [n + i for i in range(n)]] + [[i, (i + 1) % n, n + (i + 1) % n, n + i] for i in range(n)]
        self.add(verts, faces, mat, bev=min(bev, (hi - lo) * .45), **k)

    def wing(self, poly, z, thick, mat, tilt=0, pivot=0, **k):
        m = at(pivot, 0, z) @ rot("Y", -tilt) @ at(-pivot, 0, 0)
        self.slab(poly, -thick / 2, thick / 2, mat, m=m, mirror=True, **k); return m

    def box(self, c, s, mat, r=None, bev=.012, seg=1, m=None, **k):
        mm = (m or Matrix()) @ at(*c)
        if r: mm = mm @ rot(*r)
        x, y, z = (v / 2 for v in s)
        self.slab([(-x, -y), (x, -y), (x, y), (-x, y)], -z, z, mat, m=mm, bev=min(bev, min(s) * .4), seg=seg, **k)

    AXIS = {"z": Matrix(), "y": rot("X", -90), "-y": rot("X", 90), "x": rot("Y", 90), "-x": rot("Y", -90)}

    def lathe(self, c, axis, prof, mat, seg=20, m=None, ends=True, **k):
        """Revolve [(radius, height)...] about an axis; profiles may fold back inside for hollow parts. With wound=True rows going up show the outside, rows going down the inside."""
        mm = (m or Matrix()) @ at(*c) @ self.AXIS[axis]; verts, faces, rows = [], [], []
        for r, h in prof:
            if r < 1e-5: rows.append([len(verts)] * seg); verts.append((0, 0, h)); continue
            rows.append(list(range(len(verts), len(verts) + seg)))
            verts += [(math.cos(2 * math.pi * i / seg) * r, math.sin(2 * math.pi * i / seg) * r, h) for i in range(seg)]
        for a, b in zip(rows, rows[1:]):
            for i in range(seg):
                f = [a[i], a[(i + 1) % seg], b[(i + 1) % seg], b[i]]; f = [q for j, q in enumerate(f) if q not in f[:j]]
                if len(f) > 2: faces.append(f)
        for row, flip in ((rows[0], True), (rows[-1], False)):
            if ends and row[0] != row[1]: faces.append(row[::-1] if flip else row[:])
        self.add(verts, faces, mat, bev=k.pop("bev", 0), m=mm, **k)

    def rod(self, c, axis, r, length, mat, seg=12, bev=.006, **k):
        b = min(bev, r * .4, length * .4)
        self.lathe(c, axis, [(r - b, -length / 2), (r, -length / 2 + b), (r, length / 2 - b), (r - b, length / 2)], mat, seg=seg, **k)

    def pipe(self, pts, r, mat, seg=8, sub=4, **k):
        pts = [Vector(p) for p in spline(pts, sub if len(pts) > 2 else 1)]; verts, faces = [], []; up = Vector((.13, .21, 1)).normalized()
        for i, p in enumerate(pts):
            t = (pts[min(i + 1, len(pts) - 1)] - pts[max(i - 1, 0)]).normalized(); a = t.cross(up).normalized(); b = a.cross(t)
            verts += [tuple(p + (a * math.cos(q) + b * math.sin(q)) * r) for q in (2 * math.pi * j / seg for j in range(seg))]
        for i in range(len(pts) - 1): faces += [[i * seg + j, i * seg + (j + 1) % seg, (i + 1) * seg + (j + 1) % seg, (i + 1) * seg + j] for j in range(seg)]
        faces += [list(range(seg))[::-1], [(len(pts) - 1) * seg + j for j in range(seg)]]
        self.add(verts, faces, mat, bev=0, **k)

    # ------------------------------------------------------------ fittings
    def nozzle(self, c, r, length, shell=STEEL, mirror=True, heat=True):
        """Exhaust: ribbed shell, dark throat, glowing core. c is the middle, opening faces -y."""
        L = length / 2; deep = -L * .55
        self.lathe(c, "-y", [(r * .7, -L), (r * .86, -L * .85), (r * .86, -L * .3), (r * .96, -L * .2), (r * .96, L * .1), (r * .9, L * .2), (r, L * .95), (r * 1.0, L * 1.25)], shell, seg=18, mirror=mirror, ends=False)
        self.lathe(c, "-y", [(r * 1.0, L * .96), (r * 1.06, L * 1.02), (r * 1.06, L * 1.24), (r * .9, L * 1.28), (r * .88, L * 1.1)], COPPER if heat else GUN, seg=18, mirror=mirror, ends=False)
        self.lathe(c, "-y", [(r * .9, L * 1.2), (r * .82, L * .5), (r * .62, deep), (0, deep)], SOOT, seg=18, mirror=mirror, ends=False, wound=True)
        for i in range(6): self.box((0, r * .8, L * .55), (r * .09, r * .12, L * 1.0), SOOT, m=at(*c) @ self.AXIS["-y"] @ rot("Z", i * 60), bev=0, mirror=mirror)
        self.lathe(c, "-y", [(r * .26, deep), (r * .24, L * .1), (0, L * .75)], GUN, seg=10, mirror=mirror)
        with self.on("glow"): self.lathe(c, "-y", [(r * .6, deep + .012), (r * .27, deep + .02)], STEEL, seg=16, mirror=mirror, ends=False, wound=True)

    def intake(self, c, r, length, shell, mirror=True, axis="y"):
        L = length / 2
        self.lathe(c, axis, [(r * .78, -L), (r * .98, -L * .8), (r, L * .3), (r * .96, L * .9), (r * .9, L), (r * .82, L * .9), (r * .76, L * .4), (r * .76, -L * .1), (r * .2, -L * .1)], shell, seg=20, mirror=mirror)
        self.lathe(c, axis, [(r * .76, -L * .09), (r * .24, -L * .06), (r * .2, L * .2), (0, L * .5)], GUN, seg=14, mirror=mirror)
        for i in range(9): self.box((0, r * .5, L * .12), (r * .17, r * .5, .012), STEEL, m=at(*c) @ self.AXIS[axis] @ rot("Z", i * 40) , r=("Y", 32), bev=0, mirror=mirror)

    def vent(self, c, w, l, n, m=None, mirror=True, rotz=0, frame=PLASTIC):
        """Louvred opening lying in the local xy plane."""
        mm = (m or Matrix()) @ at(*c) @ rot("Z", rotz)
        self.box((0, 0, -.012), (w, l, .03), frame, m=mm, mirror=mirror, bev=.006)
        for i in range(n): self.box((0, (i + .5) / n * l * .88 - l * .44, .012), (w * .84, l / n * .66, .008), ("#767b84", .42, .7, 0), r=("X", -34), m=mm, mirror=mirror, bev=0)

    def bolts(self, pts, r=.017, m=None, mirror=True, axis="z"):
        """Socket-head screws on a washer."""
        for p in pts: self.lathe(p, axis, [(r * 1.5, 0), (r * 1.35, r * .3), (r, r * .35), (r * .9, r), (0, r * .8)], STEEL, seg=6, m=m, mirror=mirror)

    def clamp(self, c, axis, r, mirror=True):
        """Hose clip: a thin band with its tightening screw."""
        self.lathe(c, axis, [(r, -.014), (r * 1.14, -.014), (r * 1.14, .014), (r, .014)], CHROME, seg=12, mirror=mirror, ends=False)
        self.box((c[0], c[1], c[2] + r * 1.2), (.04, .03, .024), STEEL, bev=.004, mirror=mirror)

    def shock(self, a, b, r, color, mirror=True):
        a, b = Vector(a), Vector(b); d = b - a; L = d.length; m = Matrix.Translation(a) @ d.to_track_quat("Z", "Y").to_matrix().to_4x4()
        prof = [(r * .45, 0)]
        for i in range(4): t = .2 + i * .17; prof += [(r * .55, L * (t - .06)), (r, L * t)]
        self.lathe((0, 0, 0), "z", prof + [(r * .5, L * .84), (r * .45, L)], color, seg=7, m=m, mirror=mirror)

    def engine(self, c, s, pipes=RED, stacks=4):
        """Exposed motor: finned block, heads, bolts, exhaust stacks and hoses."""
        x, y, z = c; w, l, h = s
        self.box((x, y, z), (w * .62, l, h * .6), GUN, bev=.02, seg=2)
        for i in range(6): self.box((x, y - l * .4 + i * l * .16, z + h * .06), (w * .74, l * .05, h * .52), STEEL, bev=0)
        for sx in (-1, 1):
            self.box((x + sx * w * .3, y, z + h * .34), (w * .3, l * .94, h * .26), pipes, r=("Y", sx * 28), bev=.018, seg=2)
            for i in range(stacks):
                yy = y - l * .36 + i * l * .72 / max(1, stacks - 1)
                self.pipe([(x + sx * w * .36, yy, z + h * .2), (x + sx * w * .58, yy, z + h * .22), (x + sx * w * .66, yy - l * .1, z - h * .06)], w * .055, CHROME, seg=6, sub=2)
        self.box((x, y, z + h * .46), (w * .3, l * .7, h * .16), BRASS, bev=.014)
        for i in range(3): self.lathe((x, y - l * .22 + i * l * .22, z + h * .52), "z", [(w * .1, 0), (w * .08, h * .1), (w * .13, h * .26), (w * .1, h * .26), (w * .06, h * .1)], CHROME, seg=10)

    def cockpit(self, rings, mat_frame, bars, helmet, driver=.5, size=1):
        """Tinted canopy with a dark tub, dash, seat and a tiny helmeted driver under it."""
        with self.on("glass"): self.loft(rings, PLASTIC, sub=3, bev=.02)
        tub = [(y, w * .9, zb, zb + (zt - zb) * .42, tr + (1 - tr) * .5, br) for y, w, zb, zt, tr, br in rings]
        self.loft(tub, PLASTIC, sub=1, bev=0)
        y0, y1 = rings[-1][0], rings[0][0]; y = y0 + (y1 - y0) * driver; r = min(spline(rings, 8), key=lambda q: abs(q[0] - y)); h = r[3] - r[2]
        hr = min(.115 * size, h * .36, r[1] * .55); z = r[3] - hr * 1.25
        self.lathe((0, y, z), "z", [(hr * .5, -hr), (hr * .92, -hr * .55), (hr, 0), (hr * .84, hr * .56), (hr * .45, hr * .9), (0, hr)], helmet, seg=14)
        self.lathe((0, y + hr * .2, z + hr * .06), "z", [(hr * .84, -hr * .26), (hr * .9, 0), (hr * .82, hr * .26)], BLACK, seg=14)
        self.box((0, y, z - hr * 1.2), (hr * 2.5, hr * 1.3, hr * 1.1), helmet, bev=.03)
        self.box((0, y - hr * 1.7, z - hr * .5), (hr * 2.4, hr * .5, hr * 2.4), SEAT, r=("X", -12), bev=.025)
        self.box((0, y + hr * 3, z - hr * 1.1), (hr * 2.4, hr * .6, hr * .9), GUN, r=("X", 25), bev=.01)
        with self.on("glow"): self.box((0, y + hr * 2.72, z - hr * .8), (hr * 1.5, .008, hr * .5), GUN, r=("X", 25), bev=0)
        for b in bars: self.arch(rings, b, .035, mat_frame)
        ys = [y0 + (y1 - y0) * t for t in (0, .2, .4, .6, .8, 1)]; near = lambda yy: min(spline(rings, 12), key=lambda q: abs(q[0] - yy))
        self.pipe([(near(q)[1] * near(q)[5] * .99 + .008, q, near(q)[2] + (near(q)[3] - near(q)[2]) * .3) for q in ys], .016, mat_frame, seg=6, sub=2, mirror=True)

    # ------------------------------------------------------------ wheels
    def wheels(self, xf, yf, rf, wf, xr, yr, rr, wr, hub, body=.4, spokes=5, spring=RED):
        """One wheel is modelled and baked at rear size; the four nodes reuse it, turned and scaled."""
        self.hub, self.rr, self.wr = hub, rr, wr; r, w = rr, wr; h = w / 2
        with self.on("wheel"):
            c = tuple(WHEEL_AT); q = lambda *p: [(a * r, b * h) for a, b in p]
            self.lathe(c, "x", q((.70, -.86), (.80, -.98), (.93, -.86), (.995, -.5), (.995, .5), (.93, .86), (.80, .98), (.70, .86)), ("tyre",) + RUBBER, seg=30, ends=False)
            self.lathe(c, "x", q((.66, -.6), (.71, -.9), (.71, .84), (.73, .92), (.68, .95), (.64, .82), (.58, .1), (.2, .05)), CHROME if hub is STEEL else hub, seg=24, ends=False)
            self.lathe(c, "x", q((.69, -.61), (0, -.7)), PLASTIC, seg=12)
            self.lathe(c, "x", q((.5, .12), (.5, .2), (.26, .2)), STEEL, seg=16, ends=False)
            for i in range(spokes):
                m = Matrix.Translation(WHEEL_AT) @ rot("X", i * 360 / spokes)
                for s in (-1, 1): self.box((h * .52, s * r * .07, r * .42), (h * .34, r * .075, r * .54), hub, r=("X", s * 9), m=m, bev=0)
                self.lathe((h * .74, 0, r * .13), "x", [(r * .035, 0), (r * .03, .012)], CHROME, seg=6, m=m)
            self.lathe(c, "x", q((.21, .1), (.21, .66), (.09, .8), (.07, .97), (0, 1.0)), GUN, seg=10)
        for key, x, y, R, W in (("fl", -xf, yf, rf, wf), ("fr", xf, yf, rf, wf), ("rl", -xr, yr, rr, wr), ("rr", xr, yr, rr, wr)):
            self.nodes.append((key, (x, y, R), x < 0, (W / wr, R / rr, R / rr)))
        for x, y, R, W in ((xf, yf, rf, wf), (xr, yr, rr, wr)):
            i = x - W / 2 - .035
            self.rod((i, y, R), "x", R * .42, .05, STEEL, seg=14, bev=0, mirror=True); self.box((i - .03, y, R), (.05, .1, R * .7), GUN, bev=0, mirror=True)
            self.box((i, y + R * .33, R), (.07, .08, R * .4), spring, bev=0, mirror=True)
            for s in (-1, 1):
                self.pipe([(i - .02, y, R + R * .3), (body * .8, y + s * .2, R + R * .22)], .02, STEEL, seg=6, mirror=True)
                self.pipe([(i - .02, y, R - R * .3), (body * .8, y + s * .24, R - R * .28)], .023, GUN, seg=6, mirror=True)
            self.shock((i - .05, y + .03, R - R * .2), (body * .72, y - .02, R + R * .36), .045, spring)
            self.rod((x * .5, y, R), "x", .028, x * .9, STEEL, seg=6, bev=0, mirror=True)

    def fender(self, x, y, r, width, a0, a1, mat, thick=.06, n=6):
        """Faceted arch over a wheel; angles in degrees, 90 is straight up, 0 is forward."""
        verts, faces = [], []
        for i in range(n + 1):
            a = math.radians(a0 + (a1 - a0) * i / n)
            for rr, xx in ((r, x - width / 2), (r, x + width / 2), (r + thick * .75, x + width / 2), (r + thick, x + width * .3), (r + thick, x - width / 2)):
                verts.append((xx, y + math.cos(a) * rr, r - .05 + math.sin(a) * rr))
        for i in range(n): faces += [[i * 5 + j, i * 5 + (j + 1) % 5, (i + 1) * 5 + (j + 1) % 5, (i + 1) * 5 + j] for j in range(5)]
        faces += [[4, 3, 2, 1, 0], [n * 5 + j for j in range(5)]]
        self.add(verts, faces, mat, bev=.02, seg=1, mirror=True)

    # ------------------------------------------------------------ livery (projected onto paint)
    def shape(self, view, poly, color, mirror=False):
        self.art[view].append(("poly", poly, color))
        if mirror: self.art[view].append(("poly", [(-x, y) for x, y in poly], color))

    def text(self, view, s, p, size, color, turn=0, font="tektur", mirror=False):
        self.art[view].append(("text", s, p, size, color, turn, font))
        if mirror: self.art[view].append(("text", s, (-p[0], p[1]), size, color, -turn, font))

    def tiger(self, x, y0, y1, n, w, color="#17161a", lean=.1):
        for i in range(n):
            y = y0 + (y1 - y0) * i / max(1, n - 1); ww = w * (.8 + .4 * self.rnd.random()); j = self.rnd.uniform(-.02, .02)
            for s in (-1, 1): self.shape("top", [(x + s * ww, y - lean + j), (x + s * ww, y - lean + .05 + j), (x + s * ww * .45, y + .035), (x + s * .012, y + j), (x + s * ww * .5, y - .035)], color, mirror=x > .05)

    def panels(self, view, x0, x1, y0, y1, small=.24, mirror=True):
        """Splits an area into irregular panels with cut corners, slots and fasteners."""
        rnd, out = self.rnd, self.lines[view]
        def put(kind, pts, w=.0075):
            out.append((kind, pts, w))
            if mirror and view == "top": out.append((kind, [(-a, b) for a, b in pts], w))
        def split(a, b, c, d, deep):
            w, h = b - a, d - c
            if deep > 6 or max(w, h) < small * 1.5 or (deep > 2 and rnd.random() < .14):
                k = rnd.random(); cx, cy = (a + b) / 2, (c + d) / 2
                if k < .3 and min(w, h) > .13:
                    i, q = .035, .03; put("line", [(a + i + q, c + i), (b - i, c + i), (b - i, d - i - q), (b - i - q, d - i), (a + i, d - i), (a + i, c + i + q), (a + i + q, c + i)], .0055)
                elif k < .5:
                    for s in range(3): put("line", [(cx - w * .2, cy + (s - 1) * .035), (cx + w * .2, cy + (s - 1) * .035)], .010)
                for px, py in ((a, c), (b, c), (a, d), (b, d)):
                    if rnd.random() < .55: put("dot", [(px + (.03 if px == a else -.03), py + (.03 if py == c else -.03))], .009)
                return
            if w > h * 1.1 or (rnd.random() < .25 and w > small):
                s = a + w * rnd.uniform(.35, .65); g = rnd.uniform(-.05, .05); q = c + h * rnd.uniform(.3, .7)
                put("line", [(s, c), (s, q), (s + g, q + abs(g)), (s + g, d)] if q + abs(g) < d else [(s, c), (s, d)]); split(a, s, c, d, deep + 1); split(s, b, c, d, deep + 1)
            else:
                s = c + h * rnd.uniform(.35, .65); g = rnd.uniform(-.06, .06); q = a + w * rnd.uniform(.3, .7)
                put("line", [(a, s), (q, s), (q + abs(g), s + g), (b, s + g)] if q + abs(g) < b else [(a, s), (b, s)]); split(a, b, c, s, deep + 1); split(a, b, s, d, deep + 1)
        split(x0, x1, y0, y1, 0)


INK = "#17161a"


# ---------------------------------------------------------------- cars
def tigertail():
    """Twin-prong dragster: long yellow pontoons, pod slung between them."""
    v = Vehicle("tigertail", 3); v.glow = "#ff7a1a"
    v.loft([(1.62, .10, .20, .30, .7, .8), (1.2, .165, .15, .43, .7, .8), (.85, .16, .146, .475, .68, .82), (.48, .18, .14, .525, .66, .84), (.1, .25, .14, .565, .65, .85), (-.75, .24, .16, .60, .6, .85), (-1.05, .15, .24, .5, .6, .8)], YELLOW, x=.47, mirror=True)
    v.loft([(.95, .07, .24, .32, .7, .8), (.5, .20, .20, .48, .6, .8), (-.1, .27, .18, .62, .6, .8), (-.8, .24, .18, .58, .7, .8)], BLACK)
    v.cockpit([(.52, .10, .42, .50, .6, 1), (.12, .19, .44, .80, .55, 1), (-.28, .17, .48, .78, .6, 1)], YELLOW, (.02, -.2), RED, .42)
    # jet on the spine
    v.intake((0, -.42, .76), .185, .34, YELLOW, mirror=False); v.rod((0, -.7, .76), "y", .15, .34, STEEL, seg=18)
    for y in (-.62, -.74, -.86): v.rod((0, y, .76), "y", .168, .035, GUN, seg=18)
    v.clamp((0, -.68, .76), "y", .155, False); v.nozzle((0, -.96, .76), .15, .22, mirror=False)
    v.pipe([(.12, -.5, .84), (.24, -.6, .8), (.26, -.74, .62), (.36, -.84, .56)], .026, HOSE, mirror=True)
    v.pipe([(.1, -.62, .9), (.05, -.74, .95), (.12, -.86, .86)], .018, BRASS, mirror=True); v.box((0, -.68, .6), (.3, .4, .1), GUN, bev=.02)
    # rear wing on twin fins
    v.slab([(-.62, -1.28), (.62, -1.28), (.74, -.98), (-.74, -.98)], .945, .985, YELLOW, bev=.014)
    v.slab([(-.58, -1.38), (.58, -1.38), (.62, -1.25), (-.62, -1.25)], .975, 1.01, BLACK)
    v.slab([(-1.42, .84), (-.94, .84), (-.98, 1.08), (-1.36, 1.08)], .70, .735, YELLOW, plane="yz", mirror=True)
    v.slab([(-1.2, .55), (-.98, .55), (-1.02, .95), (-1.16, .95)], .43, .47, CARBON, plane="yz", mirror=True)
    v.bolts([(.45, -1.05, .985), (.45, -1.16, .985)]); v.bolts([(.735, -1.05, .96), (.735, -1.28, .96)], axis="x")
    # nose link, lights, vents, floor
    v.slab([(-.42, .62), (.42, .62), (.38, .8), (-.38, .8)], .19, .28, RED); v.slab([(-.36, .84), (.36, .84), (.34, .92), (-.34, .92)], .2, .23, CARBON)
    v.slab([(.2, 1.7), (.74, 1.62), (.72, 1.44), (.24, 1.5)], .14, .17, CARBON, mirror=True); v.box((.47, 1.63, .25), (.13, .05, .05), CHROME, mirror=True)
    v.vent((.47, -.36, .588), .2, .3, 6); v.vent((.47, .02, .575), .16, .18, 4)
    for i in range(4): v.box((.722, .02 - i * .105, .36), (.02, .05, .14), GUN, r=("X", 24), mirror=True, bev=.004)
    v.slab([(-.62, -1.0), (.62, -1.0), (.56, .55), (-.56, .55)], .10, .135, CARBON)
    v.bolts([(.47, 1.32, .39), (.47, .72, .5), (.47, .26, .562), (.37, -.62, .6), (.57, -.62, .6)])
    v.nozzle((.47, -1.1, .4), .15, .24)
    v.wheels(.86, .82, .29, .24, .90, -.72, .41, .36, YELLOW, body=.5, spokes=6)
    v.tiger(.47, 1.34, .5, 7, .2)
    v.shape("top", [(-.8, -1.3), (-.4, -1.3), (-.55, -.96), (-.95, -.96)], INK, True); v.text("top", "22", (0, -1.13), .27, "#b3121b")
    v.shape("side", [(-.9, .1), (-.55, .1), (-.2, .7), (-.55, .7)], INK); v.text("side", "22", (-1.18, .96), .13, "#b3121b"); v.text("side", "TURBO TEA", (.24, .27), .08, INK)
    v.text("top", "TURBO TEA", (.47, .3), .06, "#b3121b", 90, mirror=True)
    v.panels("top", 0, .78, -1.3, 1.6); v.panels("side", -1.05, 1.6, .14, .62)
    return v


def plumcrunch():
    """Wide graffiti buggy: cream shell, orange hood, purple canopy."""
    v = Vehicle("plumcrunch", 7); v.glow = "#ff3d8f"
    v.loft([(1.22, .53, .16, .32, .9, .9), (.85, .53, .14, .46, .85, .9), (.38, .54, .14, .52, .82, .9), (0, .58, .14, .56, .8, .9), (-.8, .60, .16, .6, .8, .9), (-1.1, .48, .22, .55, .8, .9)], CREAM)
    v.slab([(-.27, 1.27), (.27, 1.27), (.36, .1), (-.36, .1)], .32, .61, ORANGE, m=rot("X", -6), bev=.03)
    v.loft([(.74, .15, .5, .575, .8, 1), (.3, .27, .5, .80, .62, 1), (-.35, .30, .5, .90, .6, 1), (-.95, .22, .5, .84, .7, 1)], PURPLE)
    v.cockpit([(.6, .10, .60, .67, .8, 1), (.28, .215, .64, .92, .62, 1), (-.22, .235, .68, 1.05, .58, 1), (-.42, .2, .72, .99, .6, 1)], PURPLE, (.3, -.12, -.34), ORANGE, .36, 1.1)
    # roof scoop, engine bay
    v.lathe((0, -.6, .87), "z", [(.13, 0), (.14, .07), (.11, .12), (.08, .12), (.075, .05), (0, .05)], ORANGE, seg=16)
    v.engine((0, -1.0, .8), (.42, .34, .36), pipes=PURPLE, stacks=3); v.pipe([(.12, -.8, .9), (.24, -.82, 1.02), (.33, -.95, 1.0)], .024, HOSE, mirror=True)
    v.pipe([(0, -.98, 1.0), (0, -1.0, 1.36)], .012, STEEL)
    # chunky arches
    v.fender(.80, .72, .44, .40, 8, 172, ORANGE, .07); v.fender(.81, -.72, .47, .42, 8, 176, ORANGE, .07)
    v.vent((.80, .72, .875), .2, .2, 4); v.vent((.80, -.72, .905), .2, .2, 4)
    v.bolts([(.94, .72, .875), (.66, .72, .875), (.95, -.72, .905), (.67, -.72, .905)], r=.02)
    # tail towers and blades
    v.loft([(-.55, .13, .55, .72, .8, .9), (-.95, .16, .5, 1.02, .8, .9), (-1.4, .13, .55, .98, .8, .9)], CREAM, x=.43, mirror=True)
    v.box((.43, -1.412, .78), (.18, .03, .26), PLASTIC, mirror=True); v.vent((.43, -1.12, 1.03), .2, .28, 5)
    v.bolts([(.36, -1.428, .89), (.50, -1.428, .89), (.36, -1.428, .67), (.50, -1.428, .67)], axis="-y")
    v.slab([(-1.42, .72), (-1.05, .8), (-1.2, 1.36), (-1.38, 1.36)], .2, .24, ORANGE, plane="yz", mirror=True)
    # bumper, lamps, louvres, skirts
    v.slab([(-.72, 1.14), (.72, 1.14), (.58, 1.4), (-.58, 1.4)], .13, .2, GUN, bev=.025); v.pipe([(.56, 1.2, .2), (.5, 1.36, .3), (0, 1.38, .32)], .022, STEEL, mirror=True)
    v.box((.41, 1.225, .33), (.2, .06, .08), PLASTIC, mirror=True)
    for x in (.36, .46): v.lathe((x, 1.25, .33), "y", [(.036, 0), (.036, .02), (0, .026)], CHROME, seg=12, mirror=True)
    v.vent((.47, .3, .535), .15, .3, 5, rotz=18); v.vent((.45, -.28, .598), .13, .22, 4, rotz=-10); v.slab([(-.38, .1), (.42, .1), (.36, .22), (-.32, .22)], .58, .66, CREAM, plane="yz", mirror=True)
    v.lathe((.44, .72, .49), "z", [(.05, 0), (.05, .014), (.035, .02), (0, .02)], STEEL, seg=14, mirror=True); v.bolts([(.23, 1.16, .475), (.31, .5, .55), (.45, 1.05, .39)])
    v.slab([(-.55, -1.05), (.55, -1.05), (.58, .2), (.52, .42), (.52, 1.0), (-.52, 1.0), (-.52, .42), (-.58, .2)], .10, .14, CARBON)
    v.nozzle((.2, -1.2, .45), .14, .28)
    v.wheels(.83, .72, .35, .32, .85, -.72, .38, .36, STEEL, body=.5, spokes=5, spring=ORANGE)
    v.shape("top", [(.36, .5), (.42, .58), (.40, .74), (.52, .80), (.50, .86), (.36, .80), (.35, .62)], "#7b2fa8"); v.shape("top", [(.40, .12), (.54, .2), (.42, .30), (.56, .38), (.54, .43), (.36, .33), (.48, .21), (.38, .16)], "#7b2fa8")
    v.text("top", "ZIP", (-.47, .66), .17, "#e0720f", 14); v.text("top", "7", (0, .92), .34, "#6a2598"); v.text("top", "BISKIT+", (0, .22), .07, "#ecebe6")
    v.shape("top", [(.36, -1.05), (.5, -1.05), (.5, -.9), (.36, -.9)], "#ea5f08", True); v.text("side", "7", (.05, .36), .26, "#6a2598"); v.text("side", "NAPTIME", (-.32, .33), .08, "#ea5f08"); v.shape("side", [(-1.4, .56), (-1.0, .56), (-1.12, .66), (-1.4, .66)], "#ea5f08")
    v.panels("top", 0, 1.02, -1.2, 1.25, .2); v.panels("side", -1.4, 1.2, .16, 1.0, .2)
    return v


def gumbrick():
    """Slab-sided pink catamaran with fat side intakes: the corner carver."""
    v = Vehicle("gumbrick", 11); v.glow = "#35e6dc"
    v.slab([(1.35, .16), (1.32, .26), (1.05, .55), (.5, .62), (-.35, .74), (-1.2, .5), (-.95, .14)], .42, .55, PINK, plane="yz", mirror=True, bev=.03, seg=2)
    v.slab([(.5, .61), (-.35, .73), (-1.19, .5), (-.945, .15), (.45, .15), (.42, .26), (.42, .38), (.455, .52)], .53, .645, PINK, plane="yz", mirror=True, bev=.04, seg=3)      # the flank stops short of the front wheel, which needs the room to turn
    v.slab([(1.345, .165), (1.315, .26), (1.235, .345), (1.205, .165)], .53, .645, PINK, plane="yz", mirror=True, bev=.02)
    v.loft([(.85, .3, .2, .34, .9, .9), (.3, .42, .18, .54, .8, .9), (-.9, .42, .2, .6, .85, .9)], NAVY)
    v.cockpit([(.62, .16, .36, .44, .8, 1), (.2, .29, .46, .78, .65, 1), (-.4, .27, .5, .80, .7, 1)], PINK, (.16, -.3), TEAL, .42, 1.05)
    v.lathe((0, 1.0, .3), "y", [(.17, -.17), (.17, -.05), (.11, .12), (.06, .17), (0, .17)], CREAM, seg=18); v.rod((0, .8, .3), "y", .18, .1, GUN, seg=18); v.pipe([(.1, .84, .3), (.28, .8, .34), (.44, .7, .36)], .03, HOSE, mirror=True)
    v.intake((.62, .16, .74), .2, .62, PINK); v.lathe((.62, .30, .74), "y", [(.196, -.03), (.21, -.025), (.21, .025), (.196, .03)], WHITE, seg=20, mirror=True, ends=False); v.clamp((.62, -.12, .74), "y", .19)
    v.lathe((.62, -.26, .74), "-y", [(.17, -.1), (.16, .1), (.1, .24), (0, .26)], GUN, seg=16, mirror=True); v.pipe([(.5, -.1, .78), (.36, -.24, .76), (.34, -.46, .64)], .03, STEEL, mirror=True)
    v.engine((0, -.68, .68), (.46, .4, .3), pipes=TEAL, stacks=4)
    v.slab([(-1.32, .6), (-.86, .6), (-1.0, 1.16), (-1.26, 1.16)], .30, .35, CREAM, plane="yz", mirror=True)
    v.slab([(-.46, -1.26), (.46, -1.26), (.46, -.96), (-.46, -.96)], .93, .97, WHITE); v.slab([(-1.32, .84), (-.92, .84), (-.96, 1.02), (-1.3, 1.02)], .45, .475, PINK, plane="yz", mirror=True)
    v.bolts([(.4, -1.02, .97), (.4, -1.2, .97), (.47, -.5, .7), (.61, -.5, .7), (.485, .92, .572), (.485, .52, .62)]); v.bolts([(.35, -1.06, .8), (.35, -1.2, .8)], axis="x")
    v.vent((.535, -.72, .65), .19, .3, 6, m=at(.57, -.72, .65) @ rot("X", 15) @ at(-.57, .72, -.65)); v.vent((.485, .72, .6), .1, .2, 4)
    for i in range(4): v.box((.645, -.5 - i * .12, .44), (.02, .05, .17), PLASTIC, r=("X", 20), mirror=True, bev=.004)
    v.slab([(-.64, 1.2), (-.53, 1.05), (.53, 1.05), (.64, 1.2), (.62, 1.38), (.4, 1.3), (-.4, 1.3), (-.62, 1.38)], .11, .15, CARBON); v.box((.57, 1.33, .27), (.16, .04, .05), CHROME, mirror=True)
    v.slab([(-.6, -1.0), (.6, -1.0), (.6, .36), (.52, .46), (.52, .95), (-.52, .95), (-.52, .46), (-.6, .36)], .10, .15, CARBON)
    v.nozzle((.535, -1.1, .4), .13, .28); v.nozzle((0, -1.0, .38), .16, .28, mirror=False)
    v.wheels(.80, .82, .32, .26, .80, -.62, .34, .28, TEAL, body=.42, spokes=5, spring=YELLOW)
    v.shape("side", [(1.1, .2), (.8, .36), (-.16, .44), (-.06, .2)], "#ecebe6"); v.shape("top", [(.42, .5), (.72, .62), (.72, .76), (.42, .64)], "#ecebe6", True); v.shape("top", [(.42, .4), (.72, .52), (.72, .56), (.42, .44)], "#0f9a94", True)
    v.text("top", "12", (0, -1.11), .24, "#16254f"); v.text("top", "KNEEPAD", (0, .5), .07, "#ecebe6"); v.text("top", "12", (.485, .92), .1, "#ecebe6", mirror=True)
    v.text("side", "12", (.52, .32), .17, "#dc1f6e"); v.text("side", "KNEEPAD", (.14, .29), .08, "#16254f"); v.shape("side", [(-.95, .16), (-.8, .16), (-.5, .7), (-.65, .7)], INK); v.shape("side", [(-.74, .16), (-.68, .16), (-.38, .7), (-.44, .7)], "#ecebe6")
    v.panels("top", 0, .74, -1.2, 1.3, .2); v.panels("side", -1.2, 1.3, .16, .72, .2)
    return v


def bluezipper():
    """Needle-nosed open wheeler: light and quick off the line."""
    v = Vehicle("bluezipper", 5); v.glow = "#ffc21f"
    v.loft([(1.75, .07, .18, .25, .8, .8), (1.1, .14, .17, .36, .7, .8), (.35, .24, .15, .54, .65, .85), (-.4, .26, .15, .66, .6, .85), (-1.15, .14, .2, .52, .7, .8)], BLUE)
    # front wing with stacked elements
    v.slab([(.05, 1.78), (.78, 1.66), (.78, 1.42), (.05, 1.44)], .125, .155, WHITE, mirror=True); v.slab([(.2, 1.50), (.77, 1.52), (.77, 1.40), (.2, 1.37)], .19, .21, BLUE, mirror=True); v.slab([(.3, 1.40), (.77, 1.48), (.77, 1.40), (.3, 1.30)], .24, .255, CARBON, mirror=True)
    v.slab([(1.39, .08), (1.75, .08), (1.68, .3), (1.42, .34)], .775, .80, YELLOW, plane="yz", mirror=True); v.slab([(1.36, .12), (1.62, .12), (1.6, .2), (1.36, .22)], .1, .125, CARBON, plane="yz", mirror=True)
    # sidepods
    v.loft([(.38, .12, .18, .40, .8, .9), (.1, .19, .16, .48, .8, .9), (-.7, .16, .17, .44, .8, .9), (-1.0, .08, .2, .34, .8, .9)], WHITE, x=.38, mirror=True)
    v.box((.38, .385, .29), (.17, .02, .15), PLASTIC, mirror=True, bev=.008); v.box((.38, .392, .29), (.17, .012, .012), STEEL, mirror=True, bev=0); v.vent((.39, -.55, .462), .16, .24, 5, rotz=-6); v.slab([(.36, -.9), (.52, -.8), (.53, -.42), (.6, -.3), (.6, .3), (.36, .36)], .1, .14, CARBON, mirror=True)
    v.cockpit([(.5, .09, .5, .55, .8, 1), (.22, .165, .52, .80, .6, 1), (-.1, .16, .54, .80, .7, 1)], BLUE, (.28, -.06), YELLOW, .35, 1)
    # airbox, engine cover fin, exhaust
    v.intake((0, -.12, .88), .095, .16, BLACK, mirror=False); v.slab([(-.16, .62), (-.95, .5), (-1.12, .62), (-.34, .97), (-.16, .97)], -.06, .06, YELLOW, plane="yz", bev=.03, seg=3)
    v.pipe([(.1, -.5, .62), (.2, -.62, .62), (.22, -.86, .54), (.18, -1.12, .5)], .035, COPPER, mirror=True); v.pipe([(.1, -.66, .58), (.27, -.74, .56), (.27, -.92, .48), (.24, -1.14, .42)], .03, STEEL, mirror=True); v.clamp((.22, -.86, .54), "y", .037)
    # rear wing
    v.slab([(-.62, -1.5), (.62, -1.5), (.62, -1.2), (-.62, -1.2)], .835, .865, WHITE); v.slab([(-.61, -1.6), (.61, -1.6), (.61, -1.48), (-.61, -1.48)], .885, .905, BLUE)
    v.slab([(-1.62, .5), (-1.26, .5), (-1.16, .74), (-1.16, .98), (-1.62, .98)], .61, .64, YELLOW, plane="yz", mirror=True); v.slab([(-1.42, .42), (-1.22, .42), (-1.26, .85), (-1.4, .85)], .1, .13, CARBON, plane="yz", mirror=True)
    v.slab([(-.45, -1.42), (.45, -1.42), (.45, -1.3), (-.45, -1.3)], .42, .44, CARBON); v.bolts([(.115, -1.28, .865), (.115, -1.38, .865)]); v.bolts([(.64, -1.26, .85), (.64, -1.42, .85), (.64, -1.55, .895)], axis="x")
    v.pipe([(.13, .32, .53), (.23, .36, .6), (.29, .3, .58)], .01, STEEL, mirror=True); v.box((.31, .3, .6), (.08, .04, .05), BLUE, mirror=True); v.bolts([(.08, 1.2, .345), (.12, .8, .43), (.35, .1, .485), (.44, -.3, .47)])
    v.nozzle((0, -1.22, .37), .13, .24, mirror=False)
    v.wheels(.72, 1.02, .31, .26, .74, -.86, .37, .36, YELLOW, body=.24, spokes=7, spring=YELLOW)
    v.shape("top", [(-.2, 1.8), (.2, 1.8), (.2, 1.18), (0, 1.02), (-.2, 1.18)], "#f4b400"); v.shape("top", [(.0, .98), (.2, 1.13), (.2, 1.08), (0, .92)], "#ecebe6", True); v.text("top", "38", (0, 1.27), .17, "#1263d6")
    v.shape("top", [(.2, -.02), (.6, -.2), (.6, -.36), (.2, -.18)], "#1263d6", True); v.shape("top", [(.2, -.24), (.6, -.42), (.6, -.48), (.2, -.3)], "#f4b400", True)
    v.text("top", "38", (0, -1.36), .22, "#1263d6"); v.text("top", "LOUD SOCK", (.4, -1.35), .06, INK, mirror=True); v.text("side", "LOUD SOCK", (-.28, .28), .1, "#1263d6"); v.text("side", "38", (-1.38, .74), .22, "#1263d6"); v.text("side", "ZIP", (.9, .28), .12, "#ecebe6")
    v.panels("top", 0, .58, -1.1, 1.3, .2); v.panels("side", -1.1, 1.2, .16, .9, .2)
    return v


# ---------------------------------------------------------------- planes
def wasp():
    """Tiger-striped delta with a tall crooked tail and bare engine."""
    v = Vehicle("wasp", 2); v.glow = "#ff7a1a"
    v.loft([(2.5, .03, .0, .05, .8, .8), (1.7, .16, -.08, .16, .6, .8), (.7, .32, -.16, .34, .6, .8), (-.4, .38, -.18, .36, .6, .8), (-1.1, .26, -.12, .26, .7, .8)], YELLOW, sub=4)
    v.cockpit([(1.1, .1, .2, .3, .7, 1), (.6, .23, .24, .56, .55, 1), (-.1, .25, .28, .60, .55, 1)], YELLOW, (.62, .1), BLACK, .42, 1)
    m = v.wing([(.25, .95), (.55, .62), (.8, .24), (2.25, -1.15), (2.27, -1.3), (2.18, -1.36), (2.16, -1.44), (.9, -1.1), (.25, -1.0)], 0, .1, YELLOW, tilt=5, bev=.04, seg=3)
    v.lathe((.62, .12, .05), "y", [(.09, -.5), (.13, -.3), (.13, .2), (.09, .42), (0, .55)], YELLOW, seg=14, mirror=True)
    v.slab([(.95, -1.05), (2.05, -1.38), (2.04, -1.46), (.95, -1.2)], -.012, .012, BLACK, m=m, mirror=True); v.slab([(.35, -.96), (.85, -1.06), (.85, -1.22), (.35, -1.12)], -.02, .02, YELLOW, m=m, mirror=True)
    for x in (1.2, 1.75): v.box((x, -1.12 - (x - 1.2) * .28, -.07), (.05, .34, .06), GUN, m=m, mirror=True)
    # exposed motor cluster
    v.engine((0, -.62, .46), (.5, .56, .4), pipes=RED, stacks=4)
    for x, y, z, r in ((.17, -.34, .5, .1), (.2, -.93, .42, .11), (.3, -.62, .34, .09)): v.lathe((x, y, z), "z", [(r * .6, -r * .8), (r, 0), (r * .7, r * .7), (0, r)], ("#8f96a1", .32, 1, 0), seg=12, mirror=True)
    v.pipe([(.3, -.24, .3), (.36, -.4, .56), (.34, -.8, .58), (.26, -1.06, .36)], .026, RED, mirror=True); v.pipe([(.24, -.2, .4), (.1, -.26, .66), (-.1, -.5, .72)], .03, HOSE); v.pipe([(.3, -.5, .4), (.42, -.6, .3), (.36, -.86, .2)], .034, PLASTIC, mirror=True)
    # crooked tail
    v.slab([(-1.25, .3), (-.72, .36), (-.95, 1.14), (-1.17, 1.16)], -.045, .045, YELLOW, plane="yz", bev=.035, seg=3)
    v.lathe((0, -1.06, 1.2), "z", [(.05, -.09), (.085, 0), (.05, .08), (0, .09)], YELLOW, seg=12); v.pipe([(0, -1.06, 1.2), (0, -.76, 1.15), (0, -.4, 1.12)], .028, YELLOW); v.pipe([(0, -.42, 1.12), (0, -.26, 1.105)], .02, BLACK)
    v.bolts([(.045, -1.0, .5), (.045, -1.14, .5), (.045, -1.06, 1.05)], axis="x")
    v.nozzle((0, -1.22, .22), .24, .46, mirror=False)
    v.box((.52, .36, -.17), (.18, .62, .13), STEEL, bev=.03, seg=2, mirror=True); v.lathe((.52, .68, -.17), "y", [(.05, 0), (.045, .22), (.03, .24), (.03, 0)], GUN, seg=10, mirror=True); v.box((.5, .3, -.08), (.05, .36, .1), GUN, mirror=True)
    v.pipe([(.3, -.9, -.02), (.42, -1.3, -.02), (.46, -1.62, 0)], .022, YELLOW, mirror=True); v.vent((.5, -.35, .055), .16, .3, 5, m=m); v.bolts([(1.0, -.2, .05), (1.35, -.6, .05), (.4, .4, .05), (.45, -.85, .05), (.85, -.95, .05)], m=m)
    v.tiger(0, 2.3, 1.25, 11, .17); v.shape("top", [(1.0, -.3), (1.2, -.52), (1.62, -.72), (1.5, -.84), (1.72, -1.0), (1.1, -.86), (1.24, -.74), (.92, -.56)], INK, True); v.shape("top", [(1.86, -.86), (2.0, -1.0), (2.0, -1.4), (1.8, -1.3)], INK, True)
    v.text("top", "9", (.66, -.72), .3, INK, mirror=True); v.text("top", "DUSTBUNNY", (1.42, -1.1), .085, "#b3121b", -14, mirror=True)
    v.shape("side", [(-1.3, .84), (-.8, .84), (-.86, .98), (-1.3, 1.0)], INK); v.shape("side", [(-1.3, .6), (-.7, .56), (-.78, .72), (-1.3, .74)], INK); v.text("side", "DUSTBUNNY", (1.38, 0), .085, INK)
    v.panels("top", 0, 2.2, -1.3, 1.2, .3); v.panels("side", -1.2, 1.5, -.15, 1.1, .25)
    return v


def longnose():
    """Huge flat nose, engine block at the back: fastest in a straight line."""
    v = Vehicle("longnose", 13); v.glow = "#ffc21f"
    v.loft([(2.75, .13, -.06, .06, .9, .9), (1.5, .24, -.12, .2, .7, .85), (.3, .34, -.18, .38, .65, .85), (-.6, .36, -.18, .42, .65, .85), (-1.2, .26, -.1, .34, .7, .85)], BLUE, sub=4)
    v.slab([(-.15, 2.7), (.15, 2.7), (.13, 2.8), (-.13, 2.8)], -.06, .04, GUN, bev=.02); v.pipe([(.13, 2.7, -.05), (.2, 2.2, -.07), (.27, 1.2, -.1)], .02, CHROME, mirror=True)
    v.cockpit([(.98, .12, .27, .35, .7, 1), (.5, .21, .3, .62, .6, 1), (0, .21, .34, .64, .6, 1)], BLUE, (.55, .14), WHITE, .36, 1)
    v.loft([(.02, .2, .36, .62, .6, 1), (-.5, .2, .38, .6, .6, 1), (-1.05, .13, .34, .48, .7, 1)], BLUE); v.vent((0, -.32, .628), .16, .34, 6, mirror=False)
    # side engine blocks
    v.loft([(.12, .15, -.08, .36, .8, .9), (-.3, .22, -.12, .46, .8, .9), (-.95, .2, -.1, .42, .8, .9)], YELLOW, x=.46, mirror=True); v.box((.46, .125, .14), (.22, .03, .28), PLASTIC, mirror=True)
    for i in range(4): v.box((.46, .14, .05 + i * .06), (.2, .02, .014), STEEL, r=("X", 25), mirror=True, bev=0)
    v.vent((.46, -.55, .465), .22, .3, 6); v.box((.67, -.35, .16), (.03, .3, .16), PLASTIC, mirror=True)
    for i in range(3): v.box((.69, -.45 + i * .1, .16), (.02, .05, .12), BRASS, r=("X", 25), mirror=True, bev=.004)
    m = v.wing([(.5, -.2), (.95, -.35), (1.85, -1.25), (1.9, -1.66), (1.8, -1.75), (.5, -1.05)], .05, .1, BLUE, tilt=-14, pivot=.5, bev=.035, seg=3)
    v.slab([(.62, -1.08), (1.74, -1.7), (1.74, -1.78), (.62, -1.2)], -.012, .012, BLACK, m=m, mirror=True); v.slab([(-1.86, -.12), (-1.2, -.1), (-1.38, .22), (-1.82, .28)], 1.86, 1.89, YELLOW, plane="yz", m=m, mirror=True)
    v.slab([(-1.5, .32), (-.75, .4), (-1.15, .92), (-1.5, .92)], .235, .28, YELLOW, plane="yz", mirror=True, bev=.02)
    v.engine((0, -1.12, .4), (.3, .26, .26), pipes=BLUE, stacks=2); v.pipe([(.3, -.9, .42), (.34, -1.08, .4), (.24, -1.2, .3)], .028, STEEL, mirror=True)
    v.nozzle((.2, -1.28, .16), .17, .42); v.lathe((.46, -1.02, .16), "-y", [(.16, -.06), (.15, .08), (.1, .1), (.09, 0), (0, 0)], GUN, seg=16, mirror=True)
    for y in (.9, -.3): v.slab([(y, -.16), (y - .22, -.16), (y - .26, -.3)], .13, .15, CARBON, plane="yz", mirror=True)
    v.box((.17, 1.25, .235), (.03, .28, .04), PLASTIC, mirror=True); v.bolts([(.1, 1.75, .165), (.36, -.8, .44), (.56, -.8, .44), (.36, -.25, .455), (.56, -.25, .455)]); v.bolts([(.8, -.45, .05), (1.5, -1.2, .05), (.8, -1.02, .05)], m=m); v.bolts([(.28, -1.0, .5), (.28, -1.35, .5)], axis="x")
    v.shape("top", [(-.3, 2.85), (.3, 2.85), (.3, 2.5), (-.3, 2.5)], "#ecebe6"); v.shape("top", [(-.4, 1.62), (.4, 2.0), (.4, 1.72), (-.4, 1.34)], "#f4b400"); v.shape("top", [(-.4, 1.28), (.4, 1.66), (.4, 1.6), (-.4, 1.22)], "#ecebe6")
    v.shape("top", [(.72, -.3), (1.02, -.42), (1.66, -1.7), (1.28, -1.5)], "#ecebe6", True); v.shape("top", [(1.1, -.46), (1.18, -.54), (1.8, -1.72), (1.72, -1.72)], "#f4b400", True)
    v.text("top", "4", (0, 2.24), .28, "#ecebe6"); v.text("top", "4", (1.2, -1.08), .24, "#1263d6", mirror=True); v.text("top", "MARBLE CO", (.46, -.14), .055, INK, mirror=True)
    v.text("side", "MARBLE CO", (1.6, -.01), .115, "#ecebe6"); v.shape("side", [(.62, -.2), (.86, -.2), (1.1, .4), (.86, .4)], "#ecebe6"); v.shape("side", [(.9, -.2), (.96, -.2), (1.2, .4), (1.14, .4)], "#f4b400"); v.text("side", "4", (-1.24, .68), .26, "#1263d6")
    v.panels("top", 0, 1.9, -1.7, 2.6, .28); v.panels("side", -1.2, 2.6, -.16, .9, .26)
    return v


def twinfang():
    """Forward-reaching blades either side of a small cabin: precise and stable."""
    v = Vehicle("twinfang", 4); v.glow = "#4fdcff"
    v.loft([(.85, .12, .02, .14, .8, .8), (.4, .27, -.12, .36, .65, .85), (-.5, .36, -.16, .42, .65, .85), (-1.2, .25, -.1, .3, .7, .85)], ICE)
    v.cockpit([(.82, .1, .1, .2, .8, 1), (.45, .21, .2, .50, .6, 1), (.0, .21, .28, .54, .6, 1)], ICE, (.62, .38, .1), ORANGE, .4, 1)
    m = v.wing([(.3, .1), (.75, .25), (1.35, 2.45), (1.5, 2.45), (1.75, .1), (1.62, -.7), (1.4, -1.0), (.3, -1.0)], .06, .12, ICE, tilt=-3, pivot=.3, bev=.045, seg=3)
    v.slab([(1.32, 2.2), (1.4, 2.5), (1.46, 2.5), (1.52, 2.2)], -.03, .03, GUN, m=m, mirror=True, bev=.012)
    v.slab([(.4, -.95), (1.36, -.98), (1.34, -1.12), (.4, -1.1)], -.014, .014, BLACK, m=m, mirror=True); v.slab([(-1.1, -.02), (-.2, .02), (-.42, .3), (-1.12, .36)], 1.58, 1.61, ORANGE, plane="yz", m=m, mirror=True)
    v.vent((1.16, .5, .062), .22, .3, 5, m=m, rotz=-12); v.box((1.38, 1.7, .06), (.09, .26, .02), PLASTIC, r=("Z", -8), m=m, mirror=True); v.box((1.4, 1.95, .06), (.13, .06, .03), BRASS, m=m, mirror=True)
    # nacelles
    v.loft([(.1, .16, .02, .3, .8, .9), (-.35, .22, -.06, .40, .8, .9), (-.9, .2, -.04, .34, .8, .9)], ICE, x=.62, mirror=True)
    v.box((.62, .125, .17), (.24, .04, .2), PLASTIC, mirror=True); v.vent((.62, -.3, .402), .22, .24, 5); v.rod((.62, -.98, .15), "y", .19, .2, GUN, seg=18, mirror=True)
    for i in range(8): v.box((.62 + .2 * math.cos(i * math.pi / 4), -.99, .15 + .2 * math.sin(i * math.pi / 4)), (.05, .16, .05), STEEL, r=("Y", -i * 45), mirror=True, bev=.008)
    v.pipe([(.46, -.7, .34), (.38, -.86, .36), (.44, -1.06, .3)], .028, COPPER, mirror=True); v.pipe([(.76, -.72, .32), (.86, -.88, .28), (.78, -1.08, .24)], .024, HOSE, mirror=True); v.clamp((.38, -.86, .36), "y", .03)
    v.nozzle((.62, -1.24, .14), .235, .5, shell=("#8d8577", .34, 1, 0))
    # spine
    v.loft([(-.02, .17, .34, .54, .6, 1), (-.5, .15, .38, .52, .6, 1), (-1.1, .08, .28, .38, .7, 1)], ICE); v.intake((0, -.02, .52), .08, .14, BLACK, mirror=False); v.vent((0, -.56, .52), .14, .28, 5, mirror=False); v.box((0, -1.22, .1), (.26, .06, .2), PLASTIC)
    v.slab([(-1.55, .1), (-.8, .2), (-1.1, .7), (-1.5, .72)], .985, 1.025, ORANGE, plane="yz", mirror=True, bev=.018)
    v.pipe([(.12, .8, .06), (.12, 1.35, .05)], .012, STEEL, mirror=True); v.pipe([(.1, -.8, .42), (.1, -.86, .7)], .009, STEEL); v.bolts([(1.42, 1.3, .06), (1.5, .3, .06), (.92, -.8, .06), (1.4, -.8, .06), (.95, .3, .06)], m=m); v.bolts([(.54, -.6, .385), (.70, -.6, .385)]); v.bolts([(1.025, -1.05, .3), (1.025, -1.4, .3)], axis="x")
    v.shape("top", [(.3, .12), (1.8, .12), (1.72, -.26), (.3, -.26)], "#d5560a", True); v.shape("top", [(.3, -.32), (1.72, -.32), (1.72, -.37), (.3, -.37)], "#d5560a", True); v.shape("top", [(1.0, 1.18), (1.7, 1.18), (1.7, 1.08), (.95, 1.08)], "#f4b400", True); v.shape("top", [(1.0, 1.02), (1.7, 1.02), (1.7, .92), (.95, .92)], "#f4b400", True)
    v.shape("top", [(1.25, 2.2), (1.6, 2.2), (1.6, 2.08), (1.2, 2.08)], INK, True); v.text("top", "03", (1.22, -.62), .34, "#d5560a", mirror=True); v.text("top", "HALLWAY 03", (1.36, 1.38), .065, "#16254f", 82, mirror=True)
    v.text("side", "03", (-1.22, .44), .24, "#ecebe6"); v.text("side", "HALLWAY", (-.4, .1), .1, "#d5560a")
    v.panels("top", 0, 1.75, -1.1, 2.3, .28); v.panels("side", -1.4, .8, -.12, .7, .22)
    return v


def redkite():
    """Red and white gull-wing with twin back-mounted engines: big boost."""
    v = Vehicle("redkite", 9); v.glow = "#ff2f7a"
    v.loft([(2.35, .08, -.04, .06, .8, .8), (1.4, .2, -.1, .18, .65, .85), (.3, .32, -.16, .36, .6, .85), (-.6, .34, -.16, .38, .65, .85), (-1.1, .22, -.08, .3, .7, .85)], WHITE, sub=4)
    v.loft([(2.44, .06, -.05, .05, .8, .8), (2.1, .125, -.08, .105, .7, .85), (1.84, .165, -.1, .145, .7, .85)], GUN, bev=.02); v.vent((0, 2.0, .118), .1, .16, 3, mirror=False)
    v.cockpit([(1.0, .11, .24, .31, .7, 1), (.5, .21, .28, .58, .55, 1), (0, .21, .32, .60, .6, 1)], BLACK, (.72, .42, .12), RED, .36, 1)
    m = v.wing([(.28, .5), (.9, .05), (2.2, -.55), (2.45, -1.05), (2.36, -1.04), (1.3, -.8), (.28, -.95)], .05, .09, RED, tilt=12, pivot=.28, bev=.035, seg=3)
    v.slab([(.4, .4), (.92, .02), (2.2, -.56), (2.2, -.6), (.92, -.06), (.4, .3)], .03, .052, CHROME, m=m, mirror=True, bev=.008); v.slab([(1.32, -.82), (2.3, -1.04), (2.28, -1.12), (1.32, -.92)], -.012, .012, BLACK, m=m, mirror=True)
    with v.on("glow"): v.slab([(.42, -.66), (1.3, -.64), (2.2, -.9), (2.2, -.93), (1.3, -.69), (.42, -.71)], .044, .054, STEEL, m=m, mirror=True, bev=0)
    v.vent((.72, -.3, .05), .24, .26, 5, m=m); v.box((1.5, -.55, .045), (.22, .1, .02), PLASTIC, r=("Z", -16), m=m, mirror=True)
    # shoulder engines
    v.loft([(.0, .13, .3, .5, .8, .9), (-.4, .18, .28, .62, .8, .9), (-1.1, .16, .3, .6, .8, .9)], RED, x=.36, mirror=True); v.box((.36, .02, .4), (.19, .03, .14), PLASTIC, mirror=True); v.vent((.36, -.62, .622), .18, .32, 6)
    v.box((.54, -.55, .45), (.05, .5, .12), GUN, mirror=True)
    for i in range(4): v.box((.565, -.74 + i * .12, .45), (.02, .06, .1), STEEL, r=("X", 25), mirror=True, bev=.004)
    v.slab([(-1.35, .5), (-.6, .55), (-1.1, 1.12), (-1.35, 1.12)], .445, .482, RED, plane="yz", mirror=True, bev=.018); v.engine((0, -.62, .42), (.28, .44, .26), pipes=GUN, stacks=3)
    v.pipe([(.12, -.3, .42), (.22, -.44, .56), (.24, -.8, .54)], .02, COPPER, mirror=True)
    # wing pods
    v.lathe((1.02, .16, .1), "y", [(.05, -.42), (.075, -.3), (.075, .1), (.05, .16)], GUN, seg=14, mirror=True); v.lathe((1.02, .42, .1), "y", [(.05, -.06), (.055, 0), (.045, .14), (.03, .18), (.03, .02)], CHROME, seg=12, mirror=True)
    with v.on("glow"): v.lathe((1.02, .3, .1), "y", [(.058, -.02), (.066, .01), (.058, .04)], STEEL, seg=14, mirror=True)
    v.slab([(.36, .92), (.72, .7), (.72, .6), (.32, .66)], .02, .045, CARBON, mirror=True); v.nozzle((.36, -1.22, .45), .19, .38)
    for y in (.6, -.4): v.slab([(y, -.14), (y - .24, -.14), (y - .3, -.28)], .12, .14, CARBON, plane="yz", mirror=True)
    v.bolts([(.1, 1.5, .175), (.28, -.92, .61), (.42, -.92, .61), (.28, -.36, .615), (.42, -.36, .615)]); v.bolts([(.6, -.02, .045), (1.75, -.5, .045), (1.2, -.74, .045)], m=m); v.bolts([(.482, -1.0, .66), (.482, -1.26, .66), (.482, -1.26, 1.0)], axis="x")
    v.shape("top", [(-.3, 1.62), (.3, 1.62), (.36, 1.02), (.16, 1.18), (-.16, 1.18), (-.36, 1.02)], "#c4101c"); v.shape("top", [(-.3, 1.74), (.3, 1.74), (.3, 1.69), (-.3, 1.69)], "#c4101c"); v.shape("top", [(.5, .2), (.98, -.1), (2.24, -.68), (2.3, -.8), (.98, -.28), (.5, 0)], "#ecebe6", True); v.shape("top", [(1.86, -.4), (2.02, -.48), (2.24, -1.1), (2.06, -1.1)], INK, True)
    v.text("top", "88", (1.12, -.46), .24, "#ecebe6", -8, mirror=True); v.text("top", "88", (0, 1.42), .16, "#ecebe6"); v.text("side", "GRAVY AIR", (1.12, -.01), .1, "#c4101c"); v.shape("side", [(.3, -.2), (.45, -.2), (.75, .4), (.6, .4)], "#c4101c"); v.text("side", "88", (-1.15, .86), .24, "#ecebe6")
    v.panels("top", 0, 2.3, -1.1, 1.75, .28); v.panels("side", -1.2, 1.8, -.14, 1.0, .24)
    return v


ALL = [tigertail, plumcrunch, gumbrick, bluezipper, wasp, longnose, twinfang, redkite]
SPAN, MID, TALL = 6.0, .5, 1.5    # livery images cover this many units: length, its centre, side height


# ---------------------------------------------------------------- livery images
def use_cycles(sc, samples):
    sc.render.engine = "CYCLES"; sc.cycles.samples = samples; sc.cycles.use_denoising = False
    prefs = bpy.context.preferences.addons["cycles"].preferences
    try:
        prefs.compute_device_type = "METAL"; prefs.get_devices()
        for d in prefs.devices: d.use = d.type == "METAL"
        sc.cycles.device = "GPU"
    except TypeError: sc.cycles.device = "CPU"


def flat_material(color):
    m = bpy.data.materials.new("flat"); m.use_nodes = True; t = m.node_tree; t.nodes.clear()
    e, o = t.nodes.new("ShaderNodeEmission"), t.nodes.new("ShaderNodeOutputMaterial"); e.inputs[0].default_value = linear(color); t.links.new(e.outputs[0], o.inputs[0]); return m


def flat_render(items, path, tall, flip=False, clear=True):
    """Draws flat shapes, text or lines into an image that is later projected onto the model."""
    sc = bpy.data.scenes.new("flat"); use_cycles(sc, 12); mats = {}
    fonts = {"tektur": os.path.join(FONTS, "tektur/files/tektur-latin-900-normal.woff2"), "chakra": os.path.join(FONTS, "chakra-petch/files/chakra-petch-latin-700-italic.woff2")}
    def link(data, c, z, m=None):
        ob = bpy.data.objects.new("f", data); data.materials.append(mats.get(c) or mats.setdefault(c, flat_material(c))); ob.matrix_world = at(0, 0, z) @ (m or Matrix()); sc.collection.objects.link(ob)
    def poly(polys, c, z):
        me = bpy.data.meshes.new("f"); vs, fs = [], []
        for p in polys: fs.append(list(range(len(vs), len(vs) + len(p)))); vs += [(x, y, 0) for x, y in p]
        me.from_pydata(vs, [], fs); link(me, c, z)
    marks = []
    for i, it in enumerate(items):
        if it[0] == "poly": poly([it[1]], it[2], i * .002)
        elif it[0] == "text":
            _, s, p, size, color, turn, font = it; cu = bpy.data.curves.new("t", "FONT"); cu.body, cu.size, cu.align_x, cu.align_y = s, size * 1.35, "CENTER", "CENTER"
            cu.font = bpy.data.fonts.load(fonts[font], check_existing=True); cu.shear = .18
            link(cu, color, i * .002, at(p[0], p[1], 0) @ rot("Z", turn) @ Matrix.Diagonal((-1 if flip else 1, 1, 1, 1)))
        elif it[0] == "line":
            for a, b in zip(it[1], it[1][1:]):
                a, b = Vector(a), Vector(b); d = (b - a).normalized() * it[2] / 2; n = Vector((-d.y, d.x)); marks.append([tuple(q) for q in (a - d + n, a - d - n, b + d - n, b + d + n)])
        else: (x, y), r = it[1][0], it[2]; marks.append([(x + math.cos(a * math.pi / 4) * r, y + math.sin(a * math.pi / 4) * r) for a in range(8)])
    for i, q in enumerate(marks): marks[i] = [(x, y) for x, y in q]
    if marks: poly(marks, "#ffffff", 0)
    cam = bpy.data.objects.new("c", bpy.data.cameras.new("c")); sc.collection.objects.link(cam); sc.camera = cam
    cam.data.type, cam.data.ortho_scale, cam.data.clip_end = "ORTHO", SPAN, 20; cam.location = (0, MID, 5) if tall == SPAN else (MID, .5, 5)
    r = sc.render; r.resolution_x, r.resolution_y, r.film_transparent, r.filepath = 2048, int(2048 * tall / SPAN), clear, path
    r.image_settings.file_format, r.image_settings.color_mode = "PNG", "RGBA" if clear else "RGB"; sc.view_settings.view_transform = "Standard"
    sc.world = bpy.data.worlds.new("w"); sc.world.color = (0, 0, 0)
    bpy.ops.render.render(write_still=True, scene=sc.name); obs = list(sc.objects); bpy.data.scenes.remove(sc)
    for ob in obs: bpy.data.objects.remove(ob)
    return path


# ---------------------------------------------------------------- the one material everything is baked from
class Nodes:
    """Small helpers so the shader below reads as arithmetic."""
    def __init__(self, tree): self.t = tree; tree.nodes.clear()
    def new(self, kind, **kw):
        n = self.t.nodes.new(kind)
        for k, val in kw.items(): setattr(n, k, val)
        return n
    def wire(self, a, b):
        if isinstance(a, (int, float, tuple)): b.default_value = a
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
    def mix(self, f, a, b):
        n = self.new("ShaderNodeMix", data_type="RGBA"); self.wire(f, n.inputs[0]); self.wire(a, n.inputs[6]); self.wire(b, n.inputs[7]); return n.outputs[2]
    def fmix(self, f, a, b):
        n = self.new("ShaderNodeMix", data_type="FLOAT"); self.wire(f, n.inputs[0]); self.wire(a, n.inputs[2]); self.wire(b, n.inputs[3]); return n.outputs[0]
    def attr(self, name): return self.new("ShaderNodeAttribute", attribute_name=name).outputs["Vector"]
    def xyz(self, v): n = self.new("ShaderNodeSeparateXYZ"); self.wire(v, n.inputs[0]); return n.outputs
    def noise(self, v, scale, lo=None, hi=None, detail=4, stretch=None):
        if stretch: s = self.new("ShaderNodeMapping"); self.wire(v, s.inputs[0]); s.inputs["Scale"].default_value = stretch; v = s.outputs[0]
        n = self.new("ShaderNodeTexNoise"); self.wire(v, n.inputs["Vector"]); n.inputs["Scale"].default_value = scale; n.inputs["Detail"].default_value = detail; o = n.outputs[0]
        return o if lo is None else self.math("DIVIDE", self.math("SUBTRACT", o, lo), hi - lo, True)
    def image(self, path, u, w, data=False):
        c = self.new("ShaderNodeCombineXYZ"); self.wire(u, c.inputs[0]); self.wire(w, c.inputs[1]); n = self.new("ShaderNodeTexImage", extension="CLIP"); n.image = bpy.data.images.load(path)
        if data: n.image.colorspace_settings.name = "Non-Color"
        self.t.links.new(c.outputs[0], n.inputs[0]); return n


def surface(v, files):
    """Reads per-face colour and finish, then layers livery, panel lines, chips, scuffs and grime."""
    mat = bpy.data.materials.new("surface"); mat.use_nodes = True; N = Nodes(mat.node_tree); mul, add, inv = N.mul, N.add, N.inv
    geo, pos = N.new("ShaderNodeNewGeometry"), N.new("ShaderNodeTexCoord").outputs["Object"]; p, nrm = N.xyz(pos), N.xyz(geo.outputs["True Normal"])
    col = N.attr("pcol"); fin = N.xyz(N.attr("pfin")); rough, metal, coat = fin[0], fin[1], fin[2]; tag = N.xyz(N.attr("ptag")); edge, tyre = tag[0], tag[1]
    painted = N.math("GREATER_THAN", coat, .9); shell = mul(painted, N.math("LESS_THAN", p[2], 5))
    up = N.math("GREATER_THAN", nrm[2], .42); side = mul(N.math("GREATER_THAN", N.math("ABSOLUTE", nrm[0]), .72), inv(up)); right = N.math("GREATER_THAN", nrm[0], 0)
    along, across, high = N.math("DIVIDE", add(p[1], SPAN / 2 - MID), SPAN), N.math("DIVIDE", add(p[0], SPAN / 2), SPAN), N.math("DIVIDE", add(p[2], TALL / 2 - .5), TALL)
    # Livery, rubbed thin in places, then panel gaps
    worn = N.noise(pos, 2.6, .46, .62, 2); rubbed = inv(mul(N.noise(pos, 34, .60, .66, 6), worn, .8))
    for key, u, w, where in (("top", across, along, up), ("right", along, high, mul(side, right)), ("left", along, high, mul(side, inv(right)))):
        img = N.image(files[key], u, w); col = N.mix(mul(where, img.outputs[1], shell, rubbed), col, img.outputs[0])
    lt, ls = N.image(files["ltop"], across, along, True), N.image(files["lside"], along, high, True)
    line = N.math("MULTIPLY", add(mul(N.xyz(lt.outputs[0])[0], up), mul(N.xyz(ls.outputs[0])[0], side)), shell, True)
    tone = N.new("ShaderNodeHueSaturation"); N.wire(N.fmix(N.noise(pos, 2.2), .86, 1.1), tone.inputs["Value"]); N.wire(col, tone.inputs["Color"]); col = tone.outputs[0]
    # Wear: paint chips to primer then bare metal along edges, fine scratches, polished corners on metal parts
    n1 = add(N.noise(pos, 17, detail=7), mul(add(worn, -.6), .1)); primer = mul(edge, painted, N.math("DIVIDE", N.math("SUBTRACT", n1, .52), .03, True)); bare = mul(edge, painted, N.math("DIVIDE", N.math("SUBTRACT", n1, .555), .03, True))
    pits = mul(painted, worn, N.noise(pos, 48, .74, .76, 3)); scratch = N.math("MAXIMUM", N.noise(pos, 1, .69, .73, 2, (75, 3, 75)), N.noise(pos, 1.2, .71, .75, 2, (9, 60, 60)))
    polish = mul(edge, inv(painted), N.noise(pos, 19, .35, .6))
    col = N.mix(mul(scratch, painted, .28), col, linear("#d6d2ca")); col = N.mix(mul(primer, .85), col, linear(v.chip[0])); col = N.mix(N.math("MAXIMUM", bare, pits), col, linear(v.chip[1])); col = N.mix(mul(polish, .28), col, linear("#d8dadd")); col = N.mix(mul(line, .72), col, linear("#0d0b0a"))
    grime = mul(N.noise(pos, 1.6, .52, .8, 6, (16, 1.3, 10)), .32); smear = N.noise(pos, 5, .42, .72, 5); col = N.mix(grime, col, linear("#2f281f"))
    # Tyres: slanted blocks, two ribs and a coloured band on the sidewall
    ly, lz = p[1], add(p[2], -WHEEL_AT.z); ax = N.math("ABSOLUTE", p[0]); rad = N.math("SQRT", add(mul(ly, ly), mul(lz, lz))); ang = N.math("DIVIDE", N.math("ARCTAN2", ly, lz), 2 * math.pi)
    cut = N.math("LESS_THAN", N.math("FRACT", add(mul(ang, 22), mul(ax, 7))), .2); rib = N.math("LESS_THAN", N.math("ABSOLUTE", add(ax, -v.wr * .16)), .009)
    tread = mul(N.math("MAXIMUM", cut, rib), N.math("GREATER_THAN", rad, v.rr * .95), tyre); band = mul(N.math("LESS_THAN", N.math("ABSOLUTE", add(rad, -v.rr * .845)), v.rr * .022), tyre, N.math("GREATER_THAN", ax, v.wr * .4))
    col = N.mix(mul(tread, .8), col, linear("#050506")); col = N.mix(mul(band, inv(mul(N.noise(pos, 30, .5, .62), .7))), col, linear("#e8dfca" if v.hub is STEEL else v.hub[0])); col = N.mix(mul(tyre, inv(tread), N.noise(pos, 9, .45, .75), .22), col, linear("#8d8172"))
    # Finish: every blemish also breaks up the highlight
    hurt = N.math("MAXIMUM", N.math("MAXIMUM", primer, line), N.math("MAXIMUM", pits, mul(scratch, .55)))
    coat2 = mul(coat, inv(hurt), inv(mul(grime, 1.6)), N.fmix(smear, 1, .72))
    rough2 = add(rough, mul(grime, .7), mul(scratch, .18), mul(smear, .14), mul(add(N.noise(pos, 11), -.5), .2)); rough2 = N.fmix(primer, rough2, .62); rough2 = N.fmix(bare, rough2, .34); rough2 = N.math("MINIMUM", N.fmix(line, rough2, .85), 1)
    metal2 = N.math("MAXIMUM", mul(metal, inv(grime), inv(line)), mul(N.math("MAXIMUM", bare, pits), v.chip[2])); metal2 = mul(metal2, inv(N.math("MAXIMUM", mul(primer, inv(bare)), 0)))
    pack = N.new("ShaderNodeCombineXYZ")
    for i, q in enumerate((coat2, rough2, metal2)): N.wire(q, pack.inputs[i])
    bump = N.new("ShaderNodeBump"); bump.inputs["Distance"].default_value = .012; bump.inputs["Strength"].default_value = .8
    N.wire(inv(N.math("MULTIPLY", add(line, mul(tread, 1.6), mul(primer, .25), mul(scratch, .06), mul(N.noise(pos, 90), .05, inv(painted))), .55)), bump.inputs["Height"])
    bsdf, emit, out = N.new("ShaderNodeBsdfPrincipled"), N.new("ShaderNodeEmission"), N.new("ShaderNodeOutputMaterial"); N.wire(bump.outputs[0], bsdf.inputs["Normal"])
    target = N.new("ShaderNodeTexImage"); mat.node_tree.nodes.active = target
    return mat, N, {"color": col, "pack": pack.outputs[0]}, bsdf, emit, out, target


def bake(v, body, files):
    mat, N, chan, bsdf, emit, out, target = surface(v, files); body.data.materials.clear(); body.data.materials.append(mat)
    sc = bpy.context.scene; sc.world = bpy.data.worlds.new("bake"); sc.world.light_settings.distance = .7
    bpy.ops.object.select_all(action="DESELECT"); body.select_set(True); bpy.context.view_layer.objects.active = body; big, px = SIZE * OVER, {}
    for name, kind, samples in (("color", "EMIT", 4), ("pack", "EMIT", 4), ("normal", "NORMAL", 8), ("ao", "AO", 64)):
        img = bpy.data.images.new(name, big, big, float_buffer=True); img.colorspace_settings.name = "Non-Color"; target.image = img; use_cycles(sc, samples)
        if kind == "EMIT": N.wire(chan[name], emit.inputs[0]); N.wire(emit.outputs[0], out.inputs[0])
        else: N.wire(bsdf.outputs[0], out.inputs[0])
        bpy.ops.object.bake(type=kind, margin=8 * OVER, margin_type="EXTEND", use_clear=True)
        a = np.empty(big * big * 4, np.float32); img.pixels.foreach_get(a); px[name] = a.reshape(SIZE, OVER, SIZE, OVER, 4).mean((1, 3))[..., :3]; target.image = None; bpy.data.images.remove(img)
    # Occlusion darkens the colour, and dust settles where it is deepest
    ao = np.clip(px["ao"][..., :1], 0, 1); dust = np.clip((.66 - ao) / .5, 0, 1) * .3
    color = np.clip(px["color"], 0, 1); color = (color * (1 - dust) + np.array(linear("#8a7a63")[:3]) * dust) * (.28 + .72 * ao ** .85)
    color = np.where(color <= .0031308, color * 12.92, 1.055 * np.power(np.maximum(color, 1e-6), 1 / 2.4) - .055)
    pack = np.clip(px["pack"], 0, 1); pack[..., 1] = np.clip(pack[..., 1] + dust[..., 0] * 1.1, .06, 1); pack[..., 0] *= np.clip(ao[..., 0] * 1.5 - .1, 0, 1); pack[..., 2] *= 1 - dust[..., 0] * 1.5
    done = {}
    for name, data, space in (("color", color, "sRGB"), ("pack", pack, "Non-Color"), ("normal", px["normal"], "Non-Color")):
        img = bpy.data.images.new(f"{v.name}_{name}", SIZE, SIZE); img.colorspace_settings.name = space
        img.pixels.foreach_set(np.concatenate([data, np.ones((SIZE, SIZE, 1))], -1).astype(np.float32).ravel()); img.filepath_raw = os.path.join(TMP, f"{v.name}_{name}.png"); img.file_format = "PNG"; img.save(); done[name] = img
    return done


# ---------------------------------------------------------------- assembly and export
def final_material(images):
    m = bpy.data.materials.new("body"); m.use_nodes = True; N = Nodes(m.node_tree); b, o = N.new("ShaderNodeBsdfPrincipled"), N.new("ShaderNodeOutputMaterial"); N.wire(b.outputs[0], o.inputs[0])
    tex = {k: N.new("ShaderNodeTexImage", image=i) for k, i in images.items()}; sep = N.new("ShaderNodeSeparateColor"); nm = N.new("ShaderNodeNormalMap")
    N.wire(tex["color"].outputs[0], b.inputs["Base Color"]); N.wire(tex["pack"].outputs[0], sep.inputs[0]); N.wire(sep.outputs[1], b.inputs["Roughness"]); N.wire(sep.outputs[2], b.inputs["Metallic"]); N.wire(tex["normal"].outputs[0], nm.inputs["Color"]); N.wire(nm.outputs[0], b.inputs["Normal"])
    # The occlusion slot points at the packed image too, so its red channel (the clearcoat mask) survives the export.
    g = bpy.data.node_groups.new("glTF Material Output", "ShaderNodeTree"); g.interface.new_socket("Occlusion", in_out="INPUT", socket_type="NodeSocketFloat")
    n = N.new("ShaderNodeGroup"); n.node_tree = g; N.wire(sep.outputs[0], n.inputs[0]); return m


def plain(name, color, rough=.05, glow=False):
    m = bpy.data.materials.new(name); m.use_nodes = True; b = m.node_tree.nodes["Principled BSDF"]; b.inputs["Base Color"].default_value = linear(color); b.inputs["Roughness"].default_value = rough
    if glow: b.inputs["Emission Color"].default_value = linear(color); b.inputs["Emission Strength"].default_value = 1
    return m


def mesh_of(v, keys, name):
    me = bpy.data.meshes.new(name); V, F, S, E = [], [], [], []
    for p in (v.parts[k] for k in keys): b = len(V); V += p.v; F += [[b + i for i in f] for f in p.f]; S += p.s; E += p.e
    me.from_pydata(V, [], F); cols, fins, tags = [], [], []
    for s, e in zip(S, E): tyre, inside = s[0] == "tyre", s[0] == "inside"; h, r, mt, ct = s[1:] if tyre or inside else s; cols += linear(h)[:3]; fins += [r, mt, ct]; tags += [e, float(tyre), float(inside)]
    for key, data in (("pcol", cols), ("pfin", fins), ("ptag", tags)): me.attributes.new(key, "FLOAT_VECTOR", "FACE").data.foreach_set("vector", data)
    ob = bpy.data.objects.new(name, me); bpy.context.scene.collection.objects.link(ob); return ob


def activate(ob): bpy.ops.object.select_all(action="DESELECT"); ob.select_set(True); bpy.context.view_layer.objects.active = ob


def smooth(ob):
    me = ob.data; me.polygons.foreach_set("use_smooth", [True] * len(me.polygons)); me.set_sharp_from_angle(angle=math.radians(48))
    mod = ob.modifiers.new("n", "WEIGHTED_NORMAL"); mod.keep_sharp, mod.weight = True, 90; activate(ob); bpy.ops.object.modifier_apply(modifier="n")


def tris(ob): return sum(len(q.vertices) - 2 for q in ob.data.polygons)


def shrink_undersides(ob):
    """Nobody sees the floor pan, so give its texels to the surfaces the camera follows."""
    bm = bmesh.from_edit_mesh(ob.data); uv, tag = bm.loops.layers.uv.verify(), bm.faces.layers.float_vector.get("ptag")
    for face in bm.faces:
        if face.normal.z < -.6 and face.verts[0].co.z < 6 or tag and face[tag].z > .5:   # ("inside",) + material: a cabin lining, seen only through its windows
            for loop in face.loops: loop[uv].uv *= .3
    bmesh.update_edit_mesh(ob.data); bpy.ops.uv.select_all(action="SELECT"); bpy.ops.uv.pack_islands(rotate=True, scale=True, margin_method="FRACTION", margin=.002, shape_method="CONCAVE")


def squeeze(path):
    """Stores normals and UVs as 16-bit integers (KHR_mesh_quantization, which three.js reads natively)."""
    raw = open(path, "rb").read(); n = struct.unpack("<I", raw[12:16])[0]; doc = json.loads(raw[20:20 + n]); blob = raw[28 + n:]; views = doc["bufferViews"]
    data = [blob[b.get("byteOffset", 0):b.get("byteOffset", 0) + b["byteLength"]] for b in views]; seen = set()
    for prim in (q for m in doc["meshes"] for q in m["primitives"]):
        for key, width in (("NORMAL", 3), ("TEXCOORD_0", 2)):
            i = prim["attributes"].get(key)
            if i is None or i in seen: continue
            seen.add(i); acc = doc["accessors"][i]; b = acc["bufferView"]; a = np.frombuffer(data[b], np.float32).reshape(-1, width)
            if width == 3: out = np.zeros((len(a), 4), np.int16); out[:, :3] = np.round(np.clip(a, -1, 1) * 32767); acc["componentType"] = 5122; views[b]["byteStride"] = 8
            else: out = np.round(np.clip(a, 0, 1) * 65535).astype(np.uint16); acc["componentType"] = 5123
            acc["normalized"] = True; acc.pop("min", None); acc.pop("max", None); data[b] = out.tobytes()
    blob = b""
    for b, d in zip(views, data): b["byteOffset"], b["byteLength"] = len(blob), len(d); blob += d + b"\0" * (-len(d) % 4)
    doc["buffers"][0]["byteLength"] = len(blob)
    for k in ("extensionsUsed", "extensionsRequired"): doc[k] = sorted(set(doc.get(k, [])) | {"KHR_mesh_quantization"})
    text = json.dumps(doc, separators=(",", ":")).encode(); text += b" " * (-len(text) % 4)
    open(path, "wb").write(struct.pack("<4sII", b"glTF", 2, 28 + len(text) + len(blob)) + struct.pack("<I4s", len(text), b"JSON") + text + struct.pack("<I4s", len(blob), b"BIN\0") + blob)


def finish(v):
    sc = bpy.context.scene; f = lambda k: os.path.join(TMP, f"{v.name}_{k}.png")
    files = {"top": flat_render(v.art["top"], f("l_top"), SPAN), "right": flat_render(v.art["side"], f("l_right"), TALL), "left": flat_render(v.art["side"], f("l_left"), TALL, flip=True),
             "ltop": flat_render(v.lines["top"], f("n_top"), SPAN, clear=False), "lside": flat_render(v.lines["side"], f("n_side"), TALL, clear=False)}
    v.rr, v.wr, v.hub = getattr(v, "rr", 1), getattr(v, "wr", 1), getattr(v, "hub", STEEL)
    if v.props: v.parts["prop"].v = [tuple(PROP_AT + Vector(q)) for q in v.parts["prop"].v]
    turns = list(dict.fromkeys(t[1] for t in v.turning))
    for i, k in enumerate(turns): v.parts[k].v = [(x, y, z + TURN_AT + i * 10) for x, y, z in v.parts[k].v]
    body = mesh_of(v, [k for k in ["body", "wheel", "prop"] + turns if k in v.parts], "body"); smooth(body)
    bpy.ops.object.mode_set(mode="EDIT"); bpy.ops.mesh.select_all(action="SELECT"); bpy.ops.uv.smart_project(angle_limit=math.radians(62), island_margin=.0022, area_weight=.2, margin_method="FRACTION"); shrink_undersides(body); bpy.ops.object.mode_set(mode="OBJECT")
    mat = final_material(bake(v, body, files)); body.data.materials.clear(); body.data.materials.append(mat)
    root = bpy.data.objects.new(v.name, None); sc.collection.objects.link(root); drawn = 0
    def cut(z):
        """Takes everything above z out of the body and gives it back as an object of its own."""
        activate(body); bpy.ops.object.mode_set(mode="EDIT"); bpy.ops.mesh.select_mode(type="FACE"); bpy.ops.mesh.select_all(action="DESELECT"); bm = bmesh.from_edit_mesh(body.data)
        for face in bm.faces:
            if face.verts[0].co.z > z: face.select_set(True)
        bmesh.update_edit_mesh(body.data); bpy.ops.mesh.separate(type="SELECTED"); bpy.ops.object.mode_set(mode="OBJECT")
        return next(o for o in sc.objects if o.type == "MESH" and o is not body and o.name.startswith("body"))
    for i, k in reversed(list(enumerate(turns))):
        proto = cut(TURN_AT + i * 10 - 5); proto.data.transform(at(0, 0, -TURN_AT - i * 10))
        for key, part, loc, size in v.turning:
            if part == k: o = bpy.data.objects.new(key, proto.data); o.location, o.scale, o.parent = loc, size if isinstance(size, tuple) else (size,) * 3, root; sc.collection.objects.link(o); drawn += tris(o)
        bpy.data.objects.remove(proto)
    if v.props:
        proto = cut(13); proto.data.transform(Matrix.Translation(-PROP_AT))
        for key, loc, size in v.props: o = bpy.data.objects.new("prop_" + key, proto.data); o.location, o.scale, o.parent = loc, (size,) * 3, root; sc.collection.objects.link(o); drawn += tris(o)
        bpy.data.objects.remove(proto)
    if v.nodes:
        proto = cut(6); proto.data.transform(Matrix.Translation(-WHEEL_AT)); left = proto.data.copy(); left.transform(rot("Z", 180))
        for key, loc, is_left, scale in v.nodes:
            o = bpy.data.objects.new("wheel_" + key, left if is_left else proto.data); o.location, o.scale, o.parent = loc, scale, root; sc.collection.objects.link(o); drawn += tris(o)
        bpy.data.objects.remove(proto)
    body.parent = root; drawn += tris(body)
    for key, m in (("glass", plain("glass", "#0c1a22")), ("clear", plain("clear", getattr(v, "clear", "#cfe6ee"))), ("glow", plain("glow", v.glow, glow=True))):   # clear: perspex, to see who sits behind it
        if key in v.parts: o = mesh_of(v, [key], key); smooth(o); o.data.materials.append(m); o.parent = root; drawn += tris(o)
    for o in root.children_recursive:
        for a in ("pcol", "pfin", "ptag"):
            if a in o.data.attributes: o.data.attributes.remove(o.data.attributes[a])
    save(v.name, root, drawn)


def save(name, root, drawn):
    bpy.ops.object.select_all(action="DESELECT"); root.select_set(True)
    for o in root.children_recursive: o.select_set(True)
    path = os.path.join(OUT, name + ".glb")
    bpy.ops.export_scene.gltf(filepath=path, export_format="GLB", use_selection=True, export_yup=True, export_vertex_color="NONE", export_animations=False, export_skins=False, export_morph=False, export_image_format="WEBP", export_image_quality=72)
    squeeze(path); print(f"BUILT {name}: {drawn} triangles, {len(root.children_recursive)} meshes, {os.path.getsize(path) // 1024} KB")


# ---------------------------------------------------------------- paper planes
# A paper plane is really folded: a sheet in centimetres is cut along every crease into facets that remember
# where they came from, so the print, the layers and the creases all land where they would on real paper.
# x runs out from the centre crease, y towards the nose. One half is folded and the other mirrors it.
THICK, GAP = .006, .0085         # thicker than life, so that edges and layers can be read from the chase camera


class Page:
    """One side of a sheet, drawn with flat shapes. Centimetres, origin at the bottom left."""
    def __init__(self, w, h, color): self.w, self.h, self.items = w, h, []; self.rect(-1, -1, w + 2, h + 2, color)
    def polys(self, ps, c): self.items.append(("polys", ps, c))
    def poly(self, p, c): self.polys([p], c)
    def rect(self, x, y, w, h, c): self.poly([(x, y), (x + w, y), (x + w, y + h), (x, y + h)], c)
    def disc(self, x, y, r, c, n=28, sy=1): self.poly([(x + math.cos(i / n * 2 * math.pi) * r, y + math.sin(i / n * 2 * math.pi) * r * sy) for i in range(n)], c)
    def line(self, pts, w, c, closed=False):
        out = []; pts = list(pts) + ([pts[0]] if closed else [])
        for a, b in zip(pts, pts[1:]):
            a, b = Vector(a), Vector(b)
            if (b - a).length > 1e-6: n = (b - a).normalized() * w / 2; n = Vector((-n.y, n.x)); out.append([tuple(q) for q in (a + n, a - n, b - n, b + n)])
        if w > .035: out += [[(p[0] + math.cos(i * math.pi / 5) * w / 2, p[1] + math.sin(i * math.pi / 5) * w / 2) for i in range(10)] for p in pts]
        self.polys(out, c)
    def dots(self, x0, y0, w, h, step, size, c):
        """Halftone: size(u, v), with u and v in 0..1 across the rectangle, gives each dot's share of the step."""
        out = []
        for j in range(int(h / step)):
            for i in range(int(w / step)):
                x, y = x0 + (i + .25 + .5 * (j % 2)) * step, y0 + (j + .5) * step; r = size((x - x0) / w, (y - y0) / h) * step * .62
                if r > .012: out.append([(x + math.cos(k * math.pi / 4) * r, y + math.sin(k * math.pi / 4) * r) for k in range(8)])
        if out: self.polys(out, c)
    def text(self, s, x, y, size, c, turn=0, font="chakra-petch-latin-600-normal", shear=0): self.items.append(("text", s, c, x, y, size, turn, font, shear))
    def write(self, s, x, y, size, c, rnd, w=.05):
        """Handwriting: wobbly strokes on a 4 by 6 grid."""
        for ch in s:
            for st in STROKES.get(ch, ()):
                p = spline([(int(st[i]) + rnd.uniform(-.22, .22), int(st[i + 1]) + rnd.uniform(-.22, .22)) for i in range(0, len(st), 2)], 4)
                self.line([(x + (a + b * .12) * size / 6, y + b * size / 6) for a, b in p], w, c)
            x += size * (.86 if ch != " " else .5) * rnd.uniform(.94, 1.06)
        return x

    def draw(self, path, px):
        """Renders the page to a numpy image of px = (width, height): stored colours, bottom row first."""
        sc = bpy.data.scenes.new("page"); use_cycles(sc, 16); mats = {}; made = []
        for i, it in enumerate(self.items):
            m = mats.get(it[2]) or mats.setdefault(it[2], flat_material(it[2]))
            if it[0] == "polys":
                me = bpy.data.meshes.new("f"); vs, fs = [], []
                for p in it[1]: fs.append(list(range(len(vs), len(vs) + len(p)))); vs += [(x, y, 0) for x, y in p]
                me.from_pydata(vs, [], fs); ob = bpy.data.objects.new("f", me); ob.location.z = i * .01
            else:
                _, s, _, x, y, size, turn, font, shear = it; me = bpy.data.curves.new("t", "FONT"); me.body, me.size, me.align_x, me.align_y, me.shear = s, size * 1.35, "CENTER", "CENTER", shear
                me.font = bpy.data.fonts.load(os.path.join(FONTS, font.split("-latin")[0], "files", font + ".woff2"), check_existing=True); ob = bpy.data.objects.new("t", me); ob.matrix_world = at(x, y, i * .01) @ rot("Z", turn)
            me.materials.append(m); sc.collection.objects.link(ob); made.append(ob)
        cam = bpy.data.objects.new("c", bpy.data.cameras.new("c")); made.append(cam); sc.collection.objects.link(cam); sc.camera = cam; cam.location = (self.w / 2, self.h / 2, 50); cam.data.type, cam.data.clip_end, cam.data.ortho_scale = "ORTHO", 200, max(self.w, self.h)
        r = sc.render; r.resolution_x, r.resolution_y = px[0] * 2, px[1] * 2; k = (self.w / px[0]) / (self.h / px[1]); r.pixel_aspect_x, r.pixel_aspect_y = (k, 1) if k >= 1 else (1, 1 / k)
        r.filepath, r.image_settings.file_format, r.image_settings.color_mode = path, "PNG", "RGB"; sc.view_settings.view_transform = "Standard"; bpy.ops.render.render(write_still=True, scene=sc.name); bpy.data.scenes.remove(sc)
        for ob in made: bpy.data.objects.remove(ob)
        im = bpy.data.images.load(path); im.colorspace_settings.name = "Non-Color"; a = np.empty(px[0] * px[1] * 16, np.float32); im.pixels.foreach_get(a); return a.reshape(px[1], 2, px[0], 2, 4).mean((1, 3))[..., :3]


STROKES = {"0": ["20020426444220"], "1": ["152620"], "2": ["052645430040"], "3": ["064623422001"], "4": ["360242", "3430"], "5": ["46060333422000"], "6": ["36030120413302"], "7": ["064610"], "8": ["230526452301204123"], "9": ["43140526454330"],
           "+": ["2521", "0343"], "-": ["0343"], "=": ["0444", "0242"], "x": ["0541", "4501"], "/": ["4600"], "A": ["002640", "1232"], "E": ["46060040", "0333"], "H": ["0600", "4640", "0343"], "M": ["0006234640"], "P": ["000626442303"], "S": ["452605412001"], "T": ["0646", "2620"]}


def blur(a, sx, sy=None):
    """Gaussian blur with wrapped edges."""
    sy = sx if sy is None else sy; h, w = a.shape; k = np.exp(-2 * math.pi ** 2 * ((np.fft.fftfreq(h)[:, None] * sy) ** 2 + (np.fft.rfftfreq(w)[None] * sx) ** 2)); return np.fft.irfft2(np.fft.rfft2(a) * k, a.shape)


class Paper:
    def __init__(self, name, seed, w, h, scale, front, back, tone):
        self.name, self.w, self.h, self.s, self.pages, self.tone = name, w, h, scale, (front, back), tone; self.rnd = random.Random(seed); self.np = np.random.default_rng(seed); self.ops, self.old = [], []
        self.keel, self.dihedral, self.camber, self.winglet = (1.5, 2.8), 8, 0, None; self.lift, self.worn, self.rows = 0, 1, 11; self.droop = lambda x, y: 0

    # ------------------------------------------------------------ folding
    def fold(self, p, q, move, open=0, only=None, side=0):
        """Folds everything on move's side of the line p-q up and over. open: how far its free edge springs back. side: 1 or -1 for one half only."""
        self.ops.append((np.array(p, float), np.array(q, float), np.array(move, float), open, only, side))

    @staticmethod
    def cut(poly, p, n):
        """Splits a convex outline by a line through p: (the part n points to, the rest)."""
        d = (poly - p) @ n; a, b = [], []; m = len(poly)
        for i in range(m):
            j = (i + 1) % m
            if d[i] >= -1e-7: a.append(poly[i])
            if d[i] <= 1e-7: b.append(poly[i])
            if d[i] * d[j] < 0 and min(abs(d[i]), abs(d[j])) > 1e-7: x = poly[i] + (poly[j] - poly[i]) * d[i] / (d[i] - d[j]); a.append(x); b.append(x)
        big = lambda q: len(q) > 2 and abs(sum(q[i][0] * q[(i + 1) % len(q)][1] - q[(i + 1) % len(q)][0] * q[i][1] for i in range(len(q)))) > 1e-5
        return np.array(a) if big(a) else None, np.array(b) if big(b) else None

    def folded(self, side):
        """Facets of one half: outline, the move from sheet to folded position, layer, which side is up, and spring."""
        W, H = self.w / 2, self.h; fs = [dict(p=np.array([(0, 0), (W, 0), (W, H), (0, H)], float), A=np.eye(2), b=np.zeros(2), z=0, up=1, spring=[], moves=())]
        for k, (p, q, move, spring, only, one) in enumerate(self.ops):
            if one and one != side: continue
            n = np.array([-(q - p)[1], (q - p)[0]]); n /= np.linalg.norm(n); n = n if (move - p) @ n > 0 else -n; stay, go = [], []
            for f in fs:
                a, b = (None, f["p"]) if only and not only(f) else self.cut(f["p"], p, n)
                if b is not None: stay.append({**f, "p": b})
                if a is not None: go.append({**f, "p": a})
            if not go: continue
            top, high = max(f["z"] for f in stay), max(f["z"] for f in go); R = np.eye(2) - 2 * np.outer(n, n); c = 2 * (p @ n) * n
            for f in go: f.update(p=(f["p"] @ R.T + c)[::-1], A=R @ f["A"], b=R @ f["b"] + c, z=top + 1 + high - f["z"], up=-f["up"], spring=[(p, n, spring)] if spring else [], moves=f["moves"] + (k,))
            fs = stay + go
        return fs

    def keel_at(self, y): return self.keel[0] + (self.keel[1] - self.keel[0]) * (1 - y / self.top)

    def place(self, x, y, h):
        """From the folded sheet (cm, and height above it) to the finished plane: round the keel, up it, round the wing crease and out."""
        s, k, wing = self.s, self.keel_at(y), math.radians(self.dihedral); a0, a1 = self.bend; t = np.linspace(0, x, 90)
        th = np.interp(t, [0, a0, k - a1 / 2, k + a1 / 2], [0, UPRIGHT, UPRIGHT, wing]) + math.radians(self.camber) * np.maximum(t - k, 0) / (self.w / 2)
        if self.winglet: th = th + np.interp(t, [self.winglet[0] - .3, self.winglet[0] + .3], [0, math.radians(self.winglet[1])])
        n = np.array([-math.sin(th[-1]), 0, math.cos(th[-1])]); return np.array([np.trapezoid(np.cos(th), t) * s, (y - self.top / 2) * s, np.trapezoid(np.sin(th), t) * s]) + n * h, n

    def build(self):
        self.top = max(f["p"][:, 1].max() for f in self.folded(1)); s = self.s; a0, a1 = self.bend = .055 / s * UPRIGHT, .022 / s * (UPRIGHT - math.radians(self.dihedral)); self.creases, self.cover = [], []; V, F, UV, seen = [], [], [], {}
        slope = -(self.keel[1] - self.keel[0]) / self.top; kn = np.array([1, -slope]) / math.hypot(1, slope); foot = lambda c: np.array([self.keel_at(0) + c, 0.]); X = np.array([1., 0]); reach = self.w / 2 - self.keel_at(0)
        lines = [(np.array([x, 0.]), X) for x in (a0 * .33, a0 * .67, a0)] + [(foot(c), kn) for c in [a1 * q for q in (-.5, -.2, .2, .5)] + [reach * q for q in (.18, .36, .54, .72, .88)]] + [(np.array([0, self.top * i / self.rows]), np.array([0, 1.])) for i in range(1, self.rows)]
        if self.winglet: lines += [(np.array([self.winglet[0] + c, 0.]), X) for c in (-.3, -.1, .1, .3)]
        def vert(key, p):
            if key not in seen: seen[key] = len(V); V.append(tuple(p))
            return seen[key]
        def face(idx, uv, way):
            a = np.array([V[i] for i in idx]); n = sum(np.cross(a[i] - a[0], a[(i + 1) % len(a)] - a[0]) for i in range(len(a)))
            if n @ way < 0: idx, uv = idx[::-1], uv[::-1]
            keep = [i for i in range(len(idx)) if idx[i] != idx[i - 1]]
            if len(keep) > 2: F.append([idx[i] for i in keep]); UV.extend(self.uv(*uv[i]) for i in keep)
        for side in (1, -1):
            fs = self.folded(side); edges = {}; M = np.array([side, 1, 1.]); self.cover.append((side, fs))
            for fi, f in enumerate(fs):
                inv, cells, o = np.linalg.inv(f["A"]), [f["p"]], f["p"]
                for p, n in lines: cells = [c for q in cells for c in self.cut(q, p, n) if c is not None]
                d = (o - foot(0)) @ kn; hit = [inv @ (o[i - 1] + (o[i] - o[i - 1]) * d[i - 1] / (d[i - 1] - d[i]) - f["b"]) for i in range(len(o)) if d[i - 1] * d[i] < 0]
                if len(hit) == 2: self.creases.append(((hit[0][0] * side, hit[0][1]), (hit[1][0] * side, hit[1][1]), 1.0))   # where the wing crease runs over this piece
                def corner(q):
                    """Top and bottom vertex with the way up, and the place on the sheet."""
                    sh = inv @ (q - f["b"]); ease = min(1, max(0, (q[0] - self.keel_at(q[1])) / 1.6)); h = f["z"] * GAP + sum(amt * (abs((q - p) @ n) / 8) ** 1.5 * ease for p, n, amt in f["spring"]); out = []
                    for lv in (1, -1):
                        pos, n = self.place(q[0], q[1], h + lv * THICK / 2); pos = pos * M; pos[2] += self.droop(pos[0], q[1] / self.top)
                        out.append((vert(((side, fi, lv) if abs(q[0]) > 1e-4 or f["z"] else (0, 0, lv)) + (round(q[0], 4), round(q[1], 4)), pos), n * M))
                    return out, (sh[0] * side, sh[1])
                rim = {}
                for c in cells:
                    cs = [corner(q) for q in c]; way = np.mean([q[0][0][1] for q in cs], 0)
                    if len(cs) == 4 and math.dist(c[0], c[2]) > math.dist(c[1], c[3]): cs = cs[1:] + cs[:1]; c = np.roll(c, -1, 0)
                    for j in range(1, len(cs) - 1):   # both sides are split along the same diagonals: a bent piece as thin as this would otherwise cut through itself
                        tri = (cs[0], cs[j], cs[j + 1])
                        for li, lv in ((0, 1), (1, -1)): face([q[0][li][0] for q in tri], [(*q[1], f["up"] * lv) for q in tri], way * lv)
                    for i in range(len(cs)): k = tuple(sorted(tuple(np.round(q[1], 3)) for q in (cs[i - 1], cs[i]))); rim[k] = None if k in rim else (cs[i - 1], cs[i], c.mean(0))
                for k, e in rim.items():
                    if e and not (f["z"] == 0 and all(abs(q[0]) < 2e-3 for q in k)): edges.setdefault(k, []).append((f, e))
            for es in edges.values():   # one facet owns a cut edge, two share a crease
                es.sort(key=lambda q: q[0]["z"]); f, (a, b, mid) = es[0]; at_ = lambda q, lv: np.array(V[q[0][lv][0]])
                axis = at_(b, 0) - at_(a, 0); axis /= np.linalg.norm(axis) + 1e-9; way = (at_(a, 0) + at_(b, 0)) / 2 - self.place(mid[0], mid[1], f["z"] * GAP)[0] * M; way -= axis * (way @ axis); way /= np.linalg.norm(way) + 1e-9
                if len(es) == 1: face([a[0][0][0], a[0][1][0], b[0][1][0], b[0][0][0]], [(*a[1], 1), (*a[1], 1), (*b[1], 1), (*b[1], 1)], way); continue
                g, (c, d, _) = es[1]; c, d = (c, d) if math.dist(c[1], a[1]) < math.dist(d[1], a[1]) else (d, c); self.creases.append((a[1], b[1], 1.6)); up = a[0][0][1]; r = (g["z"] - f["z"]) * GAP / 2 + THICK / 2; out, inn = -f["up"], f["up"]; ring = [(a[0][1][0], b[0][1][0])]
                for ang in (-50, 0, 50): u, w = math.cos(math.radians(ang)) * r * .8, math.sin(math.radians(ang)) * r; ring.append(tuple(vert((side, f["z"], ang) + tuple(np.round(x[1], 3)), (at_(x, 1) + at_(y, 0)) / 2 + way * u + up * w) for x, y in ((a, c), (b, d))))
                ring.append((c[0][0][0], d[0][0][0])); core = (at_(a, 1) + at_(b, 1) + at_(c, 0) + at_(d, 0)) / 4 - way * r * .3
                for u, w in zip(ring, ring[1:]): face([*u, w[1], w[0]], [(*a[1], out), (*b[1], out), (*b[1], out), (*a[1], out)], sum(np.array(V[i]) for i in u + w) / 4 - core)
                face([a[0][0][0], b[0][0][0], d[0][1][0], c[0][1][0]], [(*a[1], inn), (*b[1], inn), (*b[1], inn), (*a[1], inn)], way)
        me = bpy.data.meshes.new("body"); me.from_pydata([(x, y, z + self.lift) for x, y, z in V], [], F); me.uv_layers.new(name="UVMap").data.foreach_set("uv", np.array(UV, np.float32).ravel()); me.update()
        ob = bpy.data.objects.new("body", me); bpy.context.scene.collection.objects.link(ob); smooth(ob); return ob

    # ------------------------------------------------------------ print, creases and wear
    def uv(self, x, y, face):
        """The front takes one half of the texture and the back the other: side by side, or stacked for a wide sheet."""
        u, v = min(.998, max(.002, .5 + x / self.w * face)), min(.998, max(.002, y / self.h)); q = 0 if face > 0 else .5
        return (u * .5 + q, v) if self.h > self.w else (u, v * .5 + q)

    def textures(self, ob):
        tall = self.h > self.w; px = (SIZE // 2, SIZE) if tall else (SIZE, SIZE // 2); art = [p.draw(os.path.join(TMP, f"{self.name}_page{i}.png"), px) for i, p in enumerate(self.pages)]; cx, cy = px[0] / self.w, px[1] / self.h
        x, y = np.meshgrid((np.arange(px[0]) + .5) / cx - self.w / 2, (np.arange(px[1]) + .5) / cy); soft = lambda a, cm: blur(a, cm * cx, cm * cy)
        def noise(cm): a = soft(self.np.standard_normal(x.shape), cm); return a / a.std()
        def near(a, b): a, d = np.array(a, float), np.array(b, float) - a; t = np.clip(((x - a[0]) * d[0] + (y - a[1]) * d[1]) / (d @ d + 1e-9), 0, 1); return np.hypot(x - a[0] - t * d[0], y - a[1] - t * d[1])
        def over(P, g): c = [(P[0] - a[0]) * (b - a)[1] - (P[1] - a[1]) * (b - a)[0] for a, b in zip(g["p"], np.roll(g["p"], -1, 0))]; return np.all([q <= 1e-6 for q in c], 0) | np.all([q >= -1e-6 for q in c], 0)
        # How many layers lie over each spot: single paper lets the light and the print behind it through
        layers = np.zeros(x.shape)
        for side, fs in self.cover:
            for f in fs: A, b = f["A"], f["b"]; P = (A[0, 0] * x * side + A[0, 1] * y + b[0], A[1, 0] * x * side + A[1, 1] * y + b[1]); layers += ((x * side > 0) & over(P, f)) * sum(over(P, g).astype(float) for g in fs)
        single = soft(np.clip(2 - layers, 0, 1), .09); fold, ridge, dents, bare = (np.zeros(x.shape) for _ in range(4))
        for a, b, k in self.creases + self.old: d = near(a, b); fold = np.maximum(fold, k * np.exp(-(d / .07) ** 2)); ridge = np.maximum(ridge, k * np.exp(-(d / .13) ** 2)); bare = np.maximum(bare, (k == 1.6) * np.exp(-(d / .16) ** 2))
        for _ in range(int(26 * self.worn)):   # soft dents from being carried about
            a = (self.rnd.uniform(-self.w / 2, self.w / 2), self.rnd.uniform(0, self.h)); t, l = self.rnd.uniform(0, 6.3), self.rnd.uniform(1.5, 6); dents += self.rnd.choice((-1, 1)) * self.rnd.uniform(.3, 1) * np.exp(-near(a, (a[0] + math.cos(t) * l, a[1] + math.sin(t) * l)) / .22)
        edge = np.minimum(np.minimum(x + self.w / 2, self.w / 2 - x), np.minimum(y, self.h - y)); fibre, cloud, spots = noise(.035) * .6 + noise(.1) * .4, noise(1.6), noise(.3); height = dents * .010 + noise(.5) * .0035 + fibre * .0016; col, nrm, tone = [], [], np.array(rgb(self.tone)); luma = np.array((.3, .5, .2))
        rub = np.clip(fold * (.62 + .28 * noise(.12)), 0, .85); wear = np.clip(1.15 - edge / (.16 + .05 * np.clip(cloud, -2, 2)), 0, 1) * np.clip(.75 + .4 * spots, 0, 1) * .5; dirt = np.clip(cloud * .5 + spots * .3 - .9, 0, 1) * .16 * self.worn
        for i, lv in enumerate((1, -1)):
            m = lambda a: a[:, ::lv]; c = art[i] * (1 - .16 * np.clip(1 - soft((art[1 - i][:, ::-1] @ luma) / (tone @ luma), .05), 0, 1) * m(single))[..., None]
            c = c * ((.955 + .06 * m(single)) * (1 + .012 * m(fibre) + .014 * m(cloud)))[..., None]
            for amt, to in ((rub, np.minimum(1, tone * 1.05)), (wear, np.array(rgb("#cdbb98"))), (dirt, np.array(rgb("#8d7a5c")))): q = m(amt)[..., None]; c = c * (1 - q) + to * q   # ink cracks off along creases, edges yellow, fingers leave marks
            h = m(height * lv + ridge * .012); n = np.stack([-np.gradient(h, 1 / cx, axis=1) * 1.6, -np.gradient(h, 1 / cy, axis=0) * 1.6, np.ones_like(h)], -1); col.append(np.clip(c, 0, 1)); nrm.append(n / np.linalg.norm(n, axis=-1, keepdims=True) * .5 + .5)
        ax = 1 if tall else 0; color, normal, grain = np.concatenate(col, ax), np.concatenate(nrm, ax), np.concatenate([fibre, fibre[:, ::-1]], ax)
        # Occlusion between the layers, baked straight into the page layout. Thin paper keeps glowing in its own shade.
        mat = bpy.data.materials.new("ao"); mat.use_nodes = True; ob.data.materials.append(mat); im = bpy.data.images.new("ao", SIZE, SIZE, float_buffer=True); im.colorspace_settings.name = "Non-Color"; t = mat.node_tree.nodes.new("ShaderNodeTexImage"); t.image = im; mat.node_tree.nodes.active = t
        sc = bpy.context.scene; sc.world = bpy.data.worlds.new("bake"); sc.world.light_settings.distance = .5; use_cycles(sc, 128); activate(ob); bpy.ops.object.bake(type="AO", margin=6, margin_type="EXTEND", use_clear=True); a = np.empty(SIZE * SIZE * 4, np.float32); im.pixels.foreach_get(a)
        a = np.clip(blur(a.reshape(SIZE, SIZE, 4)[..., 0], 1.2), 0, 1)
        a = np.maximum(a, .85 * np.concatenate([bare, bare[:, ::-1]], ax))   # the rounded edge of a fold takes its colour from the crease, and is out in the light even where the layers beside it are not
        color = color * (1 - (1 - a[..., None]) * np.array([.42, .48, .56])); pack = np.stack([np.zeros_like(a), np.clip(.84 + .05 * grain - .1 * (1 - color.mean(-1)), 0, 1), np.zeros_like(a)], -1); done = {}
        for name, data, space in (("color", color, "sRGB"), ("pack", pack, "Non-Color"), ("normal", normal, "Non-Color")):
            img = bpy.data.images.new(f"{self.name}_{name}", SIZE, SIZE); img.colorspace_settings.name = space; img.pixels.foreach_set(np.concatenate([data, np.ones((SIZE, SIZE, 1))], -1).astype(np.float32).ravel()); img.filepath_raw = os.path.join(TMP, f"{self.name}_{name}.png"); img.file_format = "PNG"; img.save(); done[name] = img
        return done

    def finish(self):
        body = self.build(); mat = final_material(self.textures(body)); body.data.materials.clear(); body.data.materials.append(mat); root = bpy.data.objects.new(self.name, None); bpy.context.scene.collection.objects.link(root); body.parent = root
        co = np.array([v.co for v in body.data.vertices]); print("size", self.name, np.round(co.min(0), 2), np.round(co.max(0), 2)); save(self.name, root, tris(body))


UPRIGHT = math.radians(85)


def dart():
    """Homework: squared paper, sums in ink, a teacher's red ticks. The long thin dart everybody folds first."""
    W, H = 21, 29.7; r = random.Random(4); ink, red = "#26397d", "#c8322b"; f, b = Page(W, H, "#f4f0e4"), Page(W, H, "#f4f0e4")
    for p, title in ((f, "MATHS"), (b, "SHAPES")):
        p.polys([[(x - .014, 0), (x + .014, 0), (x + .014, H), (x - .014, H)] for x in np.arange(.5, W, .5)] + [[(0, y - .014), (0, y + .014), (W, y + .014), (W, y - .014)] for y in np.arange(.35, H, .5)], "#a9c4dc")
        p.line([(2.5, 0), (2.5, H)], .05, "#d98a84"); p.write(title, 4, 27.6, 1.1, ink, r, .07); p.line([(3.9, 27.3), (4.4 + len(title) * .95, 27.35)], .06, ink)
    for i in range(11):
        for x in (3, 12):
            m, n = sorted((r.randint(12, 89), r.randint(11, 79)))[::-1]; op = "+-x"[(i + (x > 5)) % 3]; y = 24.6 - i * 2.3; bad = (i, x) in ((4, 12), (8, 3)); e = .25 + f.write(f"{m} {op} {n} = {[m + n, m - n, m * n]['+-x'.index(op)] + bad * 10}", x, y, .78, ink, r, .065)
            if bad: f.line([(e, y), (e + .7, y + .9)], .09, red); f.line([(e, y + .9), (e + .7, y)], .09, red)
            else: f.line(spline([(e, y + .4), (e + .25, y), (e + .9, y + 1.2)], 3), .09, red)
    f.write("9/10", 15.4, 27, 1.5, red, r, .1); f.line([(17.1 + math.cos(t) * 2.2 + t * .04, 27.6 + math.sin(t) * 1.2) for t in np.linspace(.3, 7, 30)], .08, red)
    for k, (x, y, s) in enumerate(((5, 21, 3), (13, 19.6, 3.6), (4.4, 12, 3.4), (13.6, 10.6, 3), (5, 3.4, 3.2), (13.4, 2.4, 3.4))):   # drawn with a ruler, measured and shaded
        q = [(x + u * s, y + v * s) for u, v in [[(0, 0), (1.5, 0), (0, 1.2)], [(0, 0), (1.2, 0), (1.2, 1), (0, 1)], [(.3, 0), (1.2, 0), (1.5, .8), (.75, 1.4), (0, .8)]][k % 3]]; b.poly(q, ("#8fb4e6", "#f7cf4a", "#a5d68b")[k % 3]); b.line(q, .07, ink, True)
        b.write(str(r.randint(3, 9)), x + s * .5, y - 1.2, .8, ink, r); b.write(str(r.randint(3, 9)), x - .9, y + s * .4, .8, ink, r)
    v = Paper("dart", 5, W, H, .128, f, b, "#f4f0e4"); v.fold((.15, H), (10.65, 19.2), (10, 29)); v.fold((.14, H), (12.44, 0), (10.5, 12), open=.10); v.fold((9.5, 0), (10.5, 1.2), (10.5, 0), open=.12, side=-1)
    v.keel, v.dihedral, v.camber, v.lift = (1.45, 3.2), 7, -5, -.24; v.droop = lambda x, y: .10 * max(0, .16 - y) / .16 * min(1, abs(x) / .5) * (1.25 if x < 0 else .8) + .015 * math.sin(y * 7 + x * 2); return v


def glider():
    """Broad wings from a sheet of thick cream paper turned sideways, with one stripe of blue pencil."""
    W, H = 29.7, 21; r = random.Random(8); f, b = Page(W, H, "#f3e6c6"), Page(W, H, "#f1e3c2")
    for y0, y1, n in ((3.4, 6.0, 460), (2.2, 2.7, 160)):   # hatched by hand, so the paper shows between the strokes
        f.rect(0, y0, W, y1 - y0, "#8fb0d6")
        for i in range(n): x = i / n * (W + 2) - 1; f.line([(x, y0 + r.uniform(-.07, .1)), (x + r.uniform(.5, .9), y1 + r.uniform(-.1, .07))], r.uniform(.05, .11), "#2f69b8" if r.random() < .75 else "#5b8fd0")
    v = Paper("glider", 9, W, H, .163, f, b, "#f3e6c6"); v.fold((4, H), (14.95, 11.2), (14.5, 20)); v.fold((0, 17.4), (15, 17.4), (2, 20)); v.fold((0, 15.3), (15, 15.3), (2, 17), open=.05)
    v.keel, v.dihedral, v.camber, v.winglet, v.lift, v.worn = (2.1, 2.5), 6, 9, (12.9, 62), -.22, .7; v.droop = lambda x, y: -.07 * max(0, abs(x) - .5) ** 1.5 * (1 - y) + .05 * max(0, .15 - y) / .15 * min(1, abs(x) / .4) + .012 * math.sin(x * 3.1 + y * 4); return v


BLACK_INK, SPEECH, SHOUT = "#1b1a22", "chakra-petch-latin-700-normal", "tektur-latin-900-normal"


class Comic(Page):
    """A made-up comic: flat colour, halftone, rockets, robots and noise."""
    def frame(self, x, y, w, h, bg, dot, fade, rays=None, n=13):
        self.rect(x, y, w, h, bg); self.dots(x, y, w, h, .34, fade, dot); cx, cy = x + w / 2, y + h / 2
        if rays:
            hit = lambda a: (lambda k: (cx + math.cos(a) * k, cy + math.sin(a) * k))(min(w / 2 / (abs(math.cos(a)) + 1e-6), h / 2 / (abs(math.sin(a)) + 1e-6)))
            self.polys([[(cx, cy), hit(i * 2 * math.pi / n), hit((i + .4) * 2 * math.pi / n)] for i in range(n)], rays)
    def border(self, x, y, w, h): self.line([(x, y), (x + w, y), (x + w, y + h), (x, y + h)], .13, BLACK_INK, True)
    def shape(self, pts, c, w=.1): self.poly(pts, c); self.line(pts, w, BLACK_INK, True)
    def say(self, x, y, w, lines, tail):
        self.poly([(x - .35, y), (x + .55, y), tail], BLACK_INK); self.disc(x, y, w + .09, BLACK_INK, 36, .54); self.disc(x, y, w, "#fffdf4", 36, .54); self.poly([(x - .22, y), (x + .42, y), (tail[0] * .86 + x * .14, tail[1] * .86 + y * .14)], "#fffdf4")
        for i, t in enumerate(lines): self.text(t, x, y + (len(lines) / 2 - .5 - i) * .6, .4, BLACK_INK, font=SPEECH)
    def rocket(self, x, y, s, turn, body="#f2ead6"):
        c, z = math.cos(turn) * s, math.sin(turn) * s; q = lambda pts: [(x + u * c - v * z, y + u * z + v * c) for u, v in pts]
        for pts, k in (([(-.5, -1.4), (0, -2.9), (.5, -1.4)], "#ffb52e"), ([(-.25, -1.4), (0, -2.2), (.25, -1.4)], "#fff3b0"), ([(-.55, -.4), (-1.25, -1.6), (-.4, -1.3)], "#d8263a"), ([(.55, -.4), (1.25, -1.6), (.4, -1.3)], "#d8263a"),
                       ([(-.4, -1.4), (-.66, -.3), (-.6, .7), (-.33, 1.4), (0, 2), (.33, 1.4), (.6, .7), (.66, -.3), (.4, -1.4)], body), ([(-.47, 1.1), (-.33, 1.4), (0, 2), (.33, 1.4), (.47, 1.1)], "#d8263a")): self.shape(q(pts), k)
        p = q([(0, .2)])[0]; self.disc(*p, .36 * s, BLACK_INK); self.disc(*p, .26 * s, "#69c8e6")
    def robot(self, x, y, s, c):
        for u, v, w, h, k in ((-.7, -1.5, .5, .9, "#8b93a3"), (.2, -1.5, .5, .9, "#8b93a3"), (-1.6, -.4, .5, 1.3, "#8b93a3"), (1.1, -.1, .5, 1.6, "#8b93a3"), (-1, -.7, 2, 1.7, c), (-.75, 1.1, 1.5, 1.15, "#e9e2cf")): self.shape([(x + u * s, y + v * s), (x + (u + w) * s, y + v * s), (x + (u + w) * s, y + (v + h) * s), (x + u * s, y + (v + h) * s)], k)
        for u in (-.33, .33): self.disc(x + u * s, y + 1.72 * s, .24 * s, BLACK_INK); self.disc(x + u * s, y + 1.72 * s, .15 * s, "#ffdf4a")
        self.line([(x, y + 2.25 * s), (x, y + 2.7 * s)], .1, BLACK_INK); self.disc(x, y + 2.75 * s, .16 * s, "#e2314a"); self.line([(x - .4 * s, y + 1.32 * s), (x + .4 * s, y + 1.32 * s)], .1, BLACK_INK)
    def shout(self, s, x, y, size, c, turn, r, star="#fff27a"):
        k = [r.uniform(.85, 1.12) for _ in range(28)]; wide = max(1, len(s) * .36); pts = lambda g: [(x + math.cos(i * math.pi / 14) * (size * (1.35 if i % 2 else 1.95 * k[i]) + g) * wide, y + math.sin(i * math.pi / 14) * (size * (.95 if i % 2 else 1.55 * k[i]) + g)) for i in range(28)]
        self.poly(pts(.12), BLACK_INK); self.poly(pts(0), star)
        for d, q in ((.16, BLACK_INK), (.08, BLACK_INK), (0, c)): self.text(s, x + d, y - d, size, q, turn, SHOUT, .1)


def looper():
    """A page of a comic nobody has printed, in the blunt locked fold that loops."""
    W, H = 21, 29.7; r = random.Random(21); f, b = Comic(W, H, "#f2ead6"), Comic(W, H, "#f2ead6"); down, up = (lambda u, v: 1 - v), (lambda u, v: v)
    # Front, from the tail up: this is what the wings show
    q = (.8, .8, 9.3, 8.2); f.frame(*q, "#19b1c9", "#0d6f9c", down, "#7fdbe2"); f.rocket(3.4, 5, 1.35, -.45); f.say(7.4, 7.4, 1.9, ["HOLD ON TO", "YOUR HATS!"], (5.4, 5.9)); f.border(*q)
    q = (10.7, .8, 9.5, 8.2); f.frame(*q, "#ff5a86", "#c3175c", up, "#ffa1b4"); f.robot(18, 2.8, 1, "#3fae6a"); f.shout("KRONK!", 14.6, 6.6, .95, "#f7472c", 10, r); f.border(*q)
    q = (.8, 9.6, 12.2, 7.6); f.frame(*q, "#ffcf33", "#f08a1d", down); f.poly([(.8, 9.6)] + [(.8 + i * 1.22, 10.2 + 2 * ((i * 7) % 5) / 4) for i in range(11)] + [(13, 9.6)], "#5b3a8e"); f.shout("ZOOM!", 6.6, 14, 1.4, "#ef2b5b", 9, r, "#fffdf4"); f.border(*q)
    q = (13.6, 9.6, 6.6, 7.6); f.frame(*q, "#6b4bb0", "#3c2478", up); f.disc(18.4, 13.2, 1.1, "#ffe9a8"); f.robot(15.8, 11.5, .9, "#ff9d2e"); f.say(16.8, 16, 1.7, ["MIND THE", "TEAPOT"], (16.2, 14.3)); f.border(*q)
    f.frame(.8, 17.8, 19.4, 11, "#ef2b5b", "#a5123f", down); f.border(.8, 17.8, 19.4, 11); f.text("PATROL", 10.5, 21.6, 2.2, "#fffdf4", 0, SHOUT)
    for d, c in ((.2, BLACK_INK), (0, "#ffdf4a")): f.text("ORBIT", 10.5 + d, 25.6 - d, 3, c, 0, SHOUT)
    # Back: the flaps and the nose
    q = (.8, .8, 19.4, 9); b.frame(*q, "#2bb673", "#0d7a55", down, "#8fe0a4"); b.shout("BOING!", 6.6, 5.2, 1.3, "#ef2b5b", 8, r); b.rocket(15.6, 5.6, 1.4, .7, "#ffdf4a"); b.border(*q)
    q = (.8, 10.4, 9.3, 9); b.frame(*q, "#ffdf4a", "#ff9d2e", up); b.robot(3.8, 13.4, 1.3, "#19b1c9"); b.say(7.4, 17.6, 2, ["WHO FOLDED", "THE MOON?"], (4.9, 16.4)); b.border(*q)
    q = (10.7, 10.4, 9.5, 9); b.frame(*q, "#ef2b5b", "#a5123f", down, "#ff8d8a"); b.shout("WHIZZ!", 15.4, 15, 1.1, "#2a6fdb", -8, r, "#fffdf4"); b.border(*q)
    q = (.8, 20, 9.3, 8.9); b.frame(*q, "#2a6fdb", "#173f9b", up, "#69a3f0"); b.rocket(5.4, 24.6, 1.5, .2); b.border(*q)
    q = (10.7, 20, 9.5, 8.9); b.frame(*q, "#19b1c9", "#0d6f9c", up, "#7fdbe2"); b.robot(15.4, 23.8, 1.6, "#ffb52e"); b.border(*q)
    v = Paper("looper", 23, W, H, .198, f, b, "#f2ead6"); v.fold((.2, H), (10.7, 19.2), (10, 29)); v.fold((0, 17.4), (12, 17.4), (1, 20)); v.fold((1.25, 17.4), (10.65, 8), (10, 16), open=.09); v.fold((0, 7.9), (12, 7.9), (.5, 6), open=.03, only=lambda q: 1 in q["moves"] and 2 not in q["moves"])
    v.rows = 7; v.keel, v.dihedral, v.camber, v.lift = (1.5, 2.5), 9, -6, -.24; v.droop = lambda x, y: .13 * (max(0, .2 - y) / .2) ** 1.5 * min(1, abs(x) / .5) + .018 * math.sin(x * 2.6 - y * 5); return v


def mapwing():
    """An old road map of places that do not exist, swept back, its fold lines worn white."""
    W, H = 24, 28; r = random.Random(33); f, b = Page(W, H, "#eae3c2"), Page(W, H, "#efe5cc"); sign, ink, cream = "chakra-petch-latin-600-normal", "#3a3630", "#fbf7e6"
    def patch(x, y, a, n=14, sy=1.0): return spline([(x + math.cos(i / n * 2 * math.pi) * a * k, y + math.sin(i / n * 2 * math.pi) * a * k * sy) for i, k in enumerate(r.uniform(.72, 1.2) for _ in range(n))], 3)
    def roads(sets, *layers):
        for w, c in layers:
            for pts in sets: f.line(spline(pts, 9), w, c)
    for x, y, a in ((4, 24, 3.4), (19, 21, 3.8), (6, 12.6, 3), (20.5, 9, 3.2), (10, 3, 3.4), (2.4, 4, 2.4), (13, 17.6, 2.2)): p = patch(x, y, a); f.poly(p, "#b3cf8e"); f.line(p, .05, "#86ab68", True)
    for x, y in ((7, 20.6), (17.4, 14.4), (12.8, 8)):   # hills as contour rings
        for k in range(5): f.line([(x + math.cos(t) * (2.7 - k * .52) * (1 + .13 * math.sin(3 * t + x)), y + math.sin(t) * (2 - k * .38) * (1 + .1 * math.cos(2 * t + y))) for t in np.linspace(0, 2 * math.pi, 40)[:-1]], .05, "#c3915a", True)
    for x, y, a in ((15.6, 24.6, 2.1), (3.6, 8.6, 1.7), (20.8, 3.2, 1.5)): p = patch(x, y, a, 12, .75); f.poly(p, "#86c1de"); f.line(p, .07, "#4e93b8", True)
    roads([[(14.4, 23.6), (12.6, 21), (13.6, 18.6), (11, 15.6), (9.6, 12.4), (6.6, 10.4), (4.6, 9)], [(11, 15.6), (15, 12.6), (17, 9.4), (19.4, 6), (20.4, 4)]], (.17, "#5ba6cc"))
    rail = spline([(0, 17.6), (5, 17), (10, 18.8), (16, 16.8), (20, 18), (24, 17)], 8); f.line(rail, .14, ink); f.line(rail, .08, "#f1ecd8")
    for a, c in zip(rail[::2], rail[1::2]): f.line([a, c], .14, ink)
    roads([[(2, 28), (3.4, 21), (8, 17.4), (9.4, 13)], [(8.6, 0), (7.4, 4.6), (9.4, 8.6), (15, 10)], [(15, 10), (15.4, 5), (18.6, 0)], [(24, 12), (19.6, 11.6), (15, 10)], [(18.4, 21), (21, 24.6), (20.6, 28)], [(3.4, 21), (9.6, 23.6), (11.4, 28)], [(0, 6), (7.4, 4.6)], [(15.4, 5), (20.6, 6), (24, 5)]], (.2, ink), (.12, cream))
    roads([[(0, 22), (6, 21), (12, 22.4), (18.4, 21), (24, 22.8)], [(9.4, 13), (15, 10), (19.6, 11.6), (18.4, 21)], [(0, 1.6), (7.4, 4.6), (15.4, 5), (19.6, 11.6)]], (.34, ink), (.24, "#f3b33d"))
    roads([[(0, 13.6), (4.4, 14.6), (9.4, 13), (13.4, 13.6), (18.6, 15.6), (24, 14.8)], [(12.4, 28), (12, 22.4), (9.4, 13), (7.4, 4.6), (4.4, 0)]], (.52, ink), (.42, "#d8432f"), (.07, "#fbe9c8"))
    for x, y, s, k in ((9.4, 13, "GREAT DAPPLE", 1), (18.4, 21, "Fernmouth", .75), (15, 10, "Old Biscuit", .75), (7.4, 4.6, "Nether Puddle", .75), (12, 22.4, "Wickering", .65), (19.6, 11.6, "Tumbledown", .7), (15.4, 5, "Little Wobble", .7), (3.4, 21, "Moss End", .6), (3.2, 14.4, "Sock Hill", .65), (18.6, 15.6, "Upper Crumb", .65)):
        for _ in range(int(9 * k)): f.rect(x + r.uniform(-.8, .5) * k, y + r.uniform(-.7, .5) * k, r.uniform(.2, .42), r.uniform(.2, .42), "#8d5b4c")
        f.disc(x, y, .26 * k + .05, ink); f.disc(x, y, .2 * k + .02, cream); f.text(s, x + .2, y + .95 * k + .15, .66 * k + .08, ink, font=sign)
    for t, x, y in (("A7", 4.6, 14.6), ("A7", 21.6, 15.4), ("B12", 5.4, 21.3), ("B9", 17.4, 10.8), ("A31", 10.9, 18), ("A31", 6, 2)): f.rect(x - .55, y - .32, 1.1, .64, "#2f7d4f" if t[0] == "A" else cream); f.text(t, x, y, .4, cream if t[0] == "A" else ink, font=sign)
    for i in range(1, 7): f.line([(i * 4, 0), (i * 4, H)], .03, "#7f97a8"); f.line([(0, i * 4), (W, i * 4)], .03, "#7f97a8")
    f.line([(.35, .35), (W - .35, .35), (W - .35, H - .35), (.35, H - .35)], .1, ink, True)
    # Back: cover panel, key and index
    b.rect(0, 14, 12, 14, "#2f6f8f"); b.rect(0, 20.6, 12, 3.8, "#f0c24b"); b.text("DAPPLE", 6, 23.3, 1.4, ink, 0, SHOUT); b.text("VALE", 6, 21.6, 1.2, ink, 0, SHOUT); b.text("ROAD MAP  SHEET 12", 6, 26, .75, "#f5eeda", font=sign); b.rect(12, 14, 12, 14, "#d9e2c0")
    for w, c in ((.6, ink), (.5, "#d8432f"), (.08, "#fbe9c8")): b.line(spline([(0, 15), (4, 17.4), (7, 16), (12, 19)], 9), w, c)
    for i, c in enumerate(("#d8432f", "#f3b33d", "#8a8576", "#6fb0d0", "#5b8a4c", ink, "#c39a5e")): b.line([(13, 26.4 - i * 1.6), (15.6, 26.4 - i * 1.6)], .3, c); b.line([(16.4, 26.4 - i * 1.6), (16.4 + r.uniform(3.5, 6.4), 26.4 - i * 1.6)], .16, "#6d675a")
    for c in range(4):
        for i in range(26): b.line([(1 + c * 5.8, 13 - i * .47), (1 + c * 5.8 + r.uniform(1.8, 3.8), 13 - i * .47)], .13, "#7c7566"); b.line([(5.2 + c * 5.8, 13 - i * .47), (5.8 + c * 5.8, 13 - i * .47)], .13, "#b0563f")
    v = Paper("mapwing", 35, W, H, .142, f, b, "#efe7cc"); v.fold((.2, H), (14.2, 14), (11, 27)); v.fold((0, 25.4), (12, 25.4), (.5, 27)); v.fold((1.7, 25.4), (16.4, 0), (12, 14), open=.10); v.fold((10.6, 0), (12, 1.7), (12, 0), open=.10, side=1)
    v.old = [((x, 0), (x, H), 1.1) for x in (-6, 0, 6)] + [((-12, y), (12, y), 1.1) for y in (7, 14, 21)]; v.keel, v.dihedral, v.camber, v.winglet, v.lift, v.worn, v.rows = (1.5, 2.9), 5, 4, (10.5, 55), -.25, 1.6, 9
    v.droop = lambda x, y: .06 * max(0, .16 - y) / .16 * min(1, abs(x) / .5) - .05 * max(0, abs(x) - .4) * (1 - y) + .016 * math.sin(x * 3 + y * 6); return v


PAPERS = [dart, glider, looper, mapwing]
MORE = []                                         # from tools/blender/vehicles
FLYERS = {"wasp", "longnose", "twinfang", "redkite", "dart", "glider", "looper", "mapwing"}   # shown in the air


def reset(): bpy.ops.wm.read_factory_settings(use_empty=True)


def preview(path, names):
    """Lights the exported files like a product shot, so the check covers exactly what the game loads."""
    W, H = 860, 620
    for view, eye in (("front", (3.4, 4.9, 2.5)), ("chase", (0, -5.6, 2.7)), ("side", (7.2, -2.4, 1.1))):
        reset(); sc = bpy.context.scene; use_cycles(sc, 64); sc.cycles.use_denoising = True; shots = []
        me = bpy.data.meshes.new("g"); me.from_pydata([(-60, -60, 0), (60, -60, 0), (60, 60, 0), (-60, 60, 0)], [], [[0, 1, 2, 3]]); g = bpy.data.objects.new("g", me); me.materials.append(plain("floor", "#a9a59d", .55)); sc.collection.objects.link(g)
        w = bpy.data.worlds.new("w"); sc.world = w; w.use_nodes = True; bg = w.node_tree.nodes["Background"]; bg.inputs[0].default_value, bg.inputs[1].default_value = (.55, .6, .7, 1), .45
        sc.view_settings.view_transform = "AgX"; sc.view_settings.look = "AgX - Medium High Contrast"; r = sc.render; r.resolution_x, r.resolution_y = W, H; r.image_settings.file_format = "PNG"
        cam = bpy.data.objects.new("c", bpy.data.cameras.new("c")); cam.data.lens = 50; sc.collection.objects.link(cam); sc.camera = cam
        cam.location = eye; cam.rotation_euler = (Vector((0, .35, .35)) - cam.location).to_track_quat("-Z", "Y").to_euler()
        for loc, size, power in (((-4, 3, 6), 3, 750), ((5, -2, 4), 2, 260), ((0, -6, 5), 4, 260)):
            d = bpy.data.lights.new("l", "AREA"); d.size, d.energy = size, power; o = bpy.data.objects.new("l", d); o.location = loc; o.rotation_euler = (-Vector(loc)).to_track_quat("-Z", "Y").to_euler(); sc.collection.objects.link(o)
        for n in names:
            old = set(bpy.data.objects); bpy.ops.import_scene.gltf(filepath=os.path.join(OUT, n + ".glb")); new = [o for o in bpy.data.objects if o not in old]
            for o in new:
                if o.parent is None and n in FLYERS: o.location.z += .5
                for s in o.material_slots:
                    b = s.material.node_tree.nodes.get("Principled BSDF"); kind = s.material.name.split(".")[0]
                    if kind == "body": b.inputs["Coat Roughness"].default_value = .08; s.material.node_tree.links.new(b.inputs["Roughness"].links[0].from_node.outputs[0], b.inputs["Coat Weight"])
                    if kind == "clear": b.inputs["Alpha"].default_value = .25
                    if kind == "glass": b.inputs["Alpha"].default_value = .6
                    if kind == "glow": b.inputs["Emission Strength"].default_value = 5
            r.filepath = os.path.join(TMP, f"shot_{view}_{n}.png"); bpy.ops.render.render(write_still=True)
            im = bpy.data.images.load(r.filepath); a = np.empty(W * H * 4, np.float32); im.pixels.foreach_get(a); shots.append(a.reshape(H, W, 4))
            for o in new: bpy.data.objects.remove(o)
            for m in [m for m in bpy.data.materials if not m.name.startswith("floor")]: bpy.data.materials.remove(m)
        if len(shots) % 2: shots.append(np.zeros_like(shots[0]))
        sheet = np.concatenate([np.concatenate(shots[i:i + 2], 1) for i in range(0, len(shots), 2)][::-1], 0)
        im = bpy.data.images.new("sheet", sheet.shape[1], sheet.shape[0]); im.pixels.foreach_set(sheet.ravel()); im.filepath_raw, im.file_format = f"{os.path.splitext(path)[0]}_{view}.png", "PNG"; im.save()


def main():
    argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []; opt = lambda k: argv[argv.index(k) + 1] if k in argv else None
    os.makedirs(OUT, exist_ok=True); os.makedirs(TMP, exist_ok=True); names = (opt("--only") or ",".join(f.__name__ for f in ALL + PAPERS + MORE)).split(",")
    if "--no-build" not in argv:
        for fn in ALL + PAPERS + MORE:
            if fn.__name__ in names: reset(); v = fn(); v.finish() if isinstance(v, Paper) else finish(v)
    if opt("--preview"): preview(opt("--preview"), names)


def extra():
    """More vehicles, one file per family in tools/blender/vehicles. Each does `from __main__ import *` and lists its own in VEHICLES."""
    import glob, importlib.util
    for path in sorted(glob.glob(os.path.join(ROOT, "tools", "blender", "vehicles", "*.py"))):
        sp = importlib.util.spec_from_file_location("vehicles_" + os.path.basename(path)[:-3], path); m = importlib.util.module_from_spec(sp)
        try: sp.loader.exec_module(m)
        except Exception as e: print(f"SKIPPED {path}: {e!r}"); continue
        for fn in m.VEHICLES: MORE.append(fn)
        FLYERS.update(getattr(m, "FLYERS", ()))


extra(); main()
