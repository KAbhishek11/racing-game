"""Eight helicopters. See build_vehicles.py for the tools and the axes: +y is the nose, +z up. Skids stand near z -.45, the rotor turns near z 1.15 over the origin.

Rotors are nodes of their own with their hub at the origin: rotor_main_<blades>, rotor_main_back_<blades>, rotor_tail_<blades>; gear_<axis>[_back]_<tenths of a radian a second> just turns.
"""
from __main__ import *

SKIN, HAIR, GLOVE = ("#e2a578", .55, 0, .3), ("#4a2c1a", .6, 0, 0), ("#5a3a22", .6, 0, 0)
LINING, FLOOR = ("inside", "#2b2d33", .7, 0, 0), ("#25262b", .7, 0, 0)
RUBBERY, INKY = ("#17181b", .55, 0, .3), paint("#1a1a1f", .34)


def sup(c, p): return math.copysign(abs(c) ** (2 / p), c)


class Hull:
    """A round or squarish skin along the length, nose first: rows of (y, middle height, half width, half height, squareness: 2 an ellipse, 5 a rounded box).
    Places on it are (y, angle): 0 is the right side, 90 the top. So windows, frames, rivets and stripes all lie exactly on it."""
    def __init__(s, v, rows, seg=24, sub=3, x=0, floor=-9, mirror=False):
        s.v, s.seg, s.x, s.floor, s.mirror = v, seg, x, floor, mirror; s.rows = spline([tuple(r) + (2.2,) * (5 - len(r)) for r in rows], sub)

    def row(s, y):
        R = s.rows
        if y >= R[0][0]: return R[0]
        for a, b in zip(R, R[1:]):
            if a[0] >= y >= b[0]: t = (a[0] - y) / max(1e-6, a[0] - b[0]); return tuple(p + (q - p) * t for p, q in zip(a, b))
        return R[-1]

    def _on(s, r, a, k=1):
        q = math.radians(a); return Vector((s.x + sup(math.cos(q), r[4]) * r[2] * k, r[0], max(s.floor, r[1] + sup(math.sin(q), r[4]) * r[3] * k)))

    def normal(s, y, a):
        d = (s._on(s.row(y), a + 2) - s._on(s.row(y), a - 2)).cross(s._on(s.row(y - .02), a) - s._on(s.row(y + .02), a)); return d.normalized() if d.length > 1e-9 else Vector((0, 1, 0))

    def pt(s, y, a, out=0): return s._on(s.row(y), a) + s.normal(y, a) * out

    def frame(s, y, a, out=0):
        """Axes lying on the skin there: z straight out, y towards the nose."""
        n = s.normal(y, a); f = (Vector((0, 1, 0)) - n * n.y).normalized(); x = f.cross(n); m = Matrix((x, f, n)).transposed().to_4x4(); m.translation = s.pt(y, a, out); return m

    def skin(s, mat, lining=None, keep=None, cap=True, chips=()):
        """mat: a material, or a function of (y, angle) that gives one, or "clear" for a window. chips: angles where the paint is worn off as on an edge."""
        R, n, v = s.rows, s.seg, s.v; verts = [tuple(s._on(r, j * 360 / n)) for r in R for j in range(n)]; faces, mats, panes, inner = [], [], [], []
        for i in range(len(R) - 1):
            for j in range(n):
                y, a = (R[i][0] + R[i + 1][0]) / 2, (j + .5) * 360 / n; f = [i * n + j, i * n + (j + 1) % n, (i + 1) * n + (j + 1) % n, (i + 1) * n + j]
                if keep and not keep(y, a, (s._on(R[i], a) + s._on(R[i + 1], a)) / 2): continue
                k = mat(y, a) if callable(mat) else mat
                if k == "clear": panes.append(f)
                elif k: faces.append(f); mats.append(k); inner.append((y, f))
        if cap: faces += [list(range(n))[::-1], [(len(R) - 1) * n + j for j in range(n)]]; mats += [mats[0], mats[-1]]
        v.add(verts, faces, mats, bev=0, wound=True, mirror=s.mirror)
        if panes:
            with v.on("clear"): v.add(verts, panes, PLASTIC, bev=0, wound=True, mirror=s.mirror)
        if lining: v.add([tuple(s._on(r, j * 360 / n, .93)) for r in R for j in range(n)], [f[::-1] for y, f in inner if lining[0] <= y <= lining[1]], LINING, bev=0, wound=True, mirror=s.mirror)

    def line(s, places, r, mat, out=0, seg=6, sub=1, closed=False, mirror=False):
        p = [tuple(s.pt(y, a, out)) for y, a in places]; s.v.pipe(p + p[:1] if closed else p, r, mat, seg=seg, sub=sub, mirror=mirror or s.mirror)

    def hoop(s, y, mat, r=.018, a0=0, a1=360, out=0, n=24, **k): s.line([(y, a0 + (a1 - a0) * i / n) for i in range(n + 1)], r, mat, out, **k)

    def seam(s, a, y0, y1, mat, r=.018, out=0, n=10, **k): s.line([(y0 + (y1 - y0) * i / n, a) for i in range(n + 1)], r, mat, out, **k)

    def band(s, y, width, mat, out=.014, n=None, a0=0, a1=360):
        """A thin strap round the body."""
        n = n or s.seg; verts, faces = [], []
        for i in range(n + 1):
            for yy, o in ((y + width / 2, -.01), (y + width / 2 - .006, out), (y - width / 2 + .006, out), (y - width / 2, -.01)): verts.append(tuple(s.pt(yy, a0 + (a1 - a0) * i / n, o)))
        for i in range(n): faces += [[i * 4 + j, i * 4 + 4 + j, i * 4 + 5 + j, i * 4 + 1 + j] for j in range(3)]
        s.v.add(verts, faces, mat, bev=0, mirror=s.mirror)

    def rivets(s, places, r=.014, mat=STEEL, mirror=False):
        for y, a in places: s.v.lathe((0, 0, 0), "z", [(r, 0), (r * .8, r * .55), (0, r * .8)], mat, seg=5, m=s.frame(y, a), mirror=mirror or s.mirror, ends=False)


def ball(y, z, r, w=1, h=1, angs=(10, 28, 46, 64, 82, 100, 118, 136, 154, 170), p=2): return [(y + math.cos(math.radians(t)) * r, z, math.sin(math.radians(t)) * r * w, math.sin(math.radians(t)) * r * h, p) for t in angs]


def blades(v, R, n, bands, chord=.2, droop=.1, root=.14, thick=.032, pitch=(13, 5), M=None, grip=STEEL, tip=1.0, sweep=0, seg=6):
    """n blades round z, turning anticlockwise seen from above, so each one's thick edge leads. bands: [(share of the length where it ends, material)]."""
    M = M or Matrix(); prof = [(1, 0), (.72, .72), (.15, 1), (-.45, .62), (-1, .06), (-.45, -.2), (.25, -.42), (.8, -.4)]
    cut = sorted({0, .06, *(b for b, _ in bands), *(i / seg for i in range(1, seg)), .965, .99, 1})
    def ring(t):
        r = root + (R - root) * t; c = chord / 2 * min(1, .55 + t * 6) * (1 + (tip - 1) * t) * (1 if t < .96 else .86 if t < .98 else .66 if t < 1 else .36); a = math.radians(pitch[0] + (pitch[1] - pitch[0]) * t)
        o = Vector((r, -sweep * max(0, t - .8) ** 1.5 * 11, -droop * t ** 1.8)); h = thick * (1 - .45 * t)
        return [o + Vector((0, math.cos(a), math.sin(a))) * c * u + Vector((0, -math.sin(a), math.cos(a))) * h * w for u, w in prof]
    for i in range(n):
        m, last = M @ rot("Z", i * 360 / n), 0
        for end, mat in bands:
            ts = [t for t in cut if last - 1e-6 <= t <= end + 1e-6]; rs = [ring(t) for t in ts]; k = len(prof); verts = [tuple(q) for r in rs for q in r]
            faces = [[a * k + j, a * k + (j + 1) % k, a * k + k + (j + 1) % k, a * k + k + j] for a in range(len(rs) - 1) for j in range(k)] + [list(range(k))[::-1], [(len(rs) - 1) * k + j for j in range(k)]]
            v.add(verts, faces, mat, bev=0, m=m); last = end
        if grip:
            v.box((root * .95, 0, 0), (root * .95, chord * .42, thick * 2.6), grip, m=m, bev=.008, r=("X", pitch[0]))
            for q in (.8, 1.2): v.lathe((root * q, 0, thick * 1.2), "z", [(.018, 0), (.016, .014), (0, .016)], CHROME, seg=6, m=m)


def main_rotor(v, R, n, bands, hub=GUN, cap=CHROME, z=1.15, y=0, chord=.2, name="rotor_main", part="rotor", r=.075, links=True, **k):
    v.turning.append((f"{name}_{n}", part, (0, y, z), 1))
    with v.on(part):
        blades(v, R, n, bands, chord, root=k.pop("root", .2), **k)
        v.lathe((0, 0, 0), "z", [(r * .7, -.1), (r * .9, -.07), (r * 1.25, -.05), (r * 1.25, .035), (r * .95, .05), (r * .9, .075)], hub, seg=14)
        if cap: v.lathe((0, 0, .07), "z", [(r * 1.0, -.005), (r * 1.05, .015), (r * .8, .055), (r * .35, .075), (0, .08)], cap, seg=14)
        if links:
            for i in range(n): v.pipe([tuple(rot("Z", i * 360 / n + 24) @ Vector((r * 1.25, 0, -.12))), tuple(rot("Z", i * 360 / n + 14) @ Vector((r * 2.3, 0, -.015)))], .011, CHROME, seg=5)


def tail_rotor(v, at_, R, n, bands, chord=.1, hub=GUN, name="rotor_tail", r=.045, **k):
    v.turning.append((f"{name}_{n}", "tail", at_, 1)); M = Vehicle.AXIS["x"]
    with v.on("tail"):
        blades(v, R, n, bands, chord, root=k.pop("root", .075), thick=k.pop("thick", .016), droop=0, pitch=k.pop("pitch", (24, 12)), M=M, grip=k.pop("grip", None), seg=3, **k)
        v.lathe((0, 0, 0), "x", [(r, -.05), (r * 1.2, -.03), (r * 1.2, .025), (r * .8, .045), (0, .055)], hub, seg=12)


def mast(v, z0, z1, y=0, r=.05, cone=.16, shell=GUN):
    """What carries the rotor: a fairing, the shaft, the tilting ring and its three little rods."""
    v.lathe((0, y, z0), "z", [(cone, -.05), (cone, 0), (cone * .8, .05), (r * 1.5, .1), (r, .11)], shell, seg=16)
    v.rod((0, y, (z0 + z1) / 2), "z", r * .8, z1 - z0, STEEL, seg=10, bev=0); h = z1 - .13
    v.lathe((0, y, h), "z", [(r, -.02), (r * 2, -.02), (r * 2.1, 0), (r * 2, .02), (r, .02)], CHROME, seg=14); v.lathe((0, y, h - .035), "z", [(r, -.012), (r * 1.9, -.012), (r * 1.9, .01), (r, .01)], GUN, seg=14)
    for a in (30, 150, 270): c, s = math.cos(math.radians(a)), math.sin(math.radians(a)); v.pipe([(c * r * 2.6, y + s * r * 2.6, z0), (c * r * 1.8, y + s * r * 1.8, h - .03)], .012, CHROME, seg=5)


def skids(v, x, y0, y1, z, mat, r=.036, cross=((.45, .3, .0), (-.45, .3, .0)), tip=None, strut=None, curl=.24):
    v.pipe([*spline([(x, y1 + curl, z + curl * .8), (x, y1 + curl * .62, z + curl * .26), (x, y1, z)], 4), (x, y0, z)], r, mat, seg=8, sub=1, mirror=True)
    v.lathe((x, y0, z), "-y", [(r * 1.02, -.04), (r * 1.25, -.03), (r * 1.25, .03), (0, .045)], tip or RUBBERY, seg=10, mirror=True)
    for y, bx, bz in cross:
        v.pipe([(x, y, z), (x * .93, y, z + .1), ((x + bx) / 2, y, (z + bz) / 2 + .04), (bx, y, bz)], r * .82, strut or mat, seg=7, sub=2, mirror=True)
        v.lathe((x, y, z), "y", [(r * 1.02, -.05), (r * 1.3, -.045), (r * 1.3, .045), (r * 1.02, .05)], STEEL, seg=9, mirror=True, ends=False)
    for y in (y0 + .12, (y0 + y1) / 2, y1 - .06): v.box((x, y, z - r * .9), (r * 1.5, .12, .022), RUBBERY, mirror=True, bev=.004)


def pilot(v, c, suit, r=.15, scarf=None, hands=.0, seat=SEAT, wide=1.0, belt=True):
    """A round peg person with a painted face, at the stick. c is the middle of the head."""
    x, y, z = c; A = lambda *p: tuple(Vector(c) + Vector(p) * r)
    v.lathe(c, "z", [(r * .35, -r * .96), (r * .74, -r * .72), (r * .97, -r * .22), (r, r * .1), (r * .84, r * .56), (r * .48, r * .89), (0, r)], SKIN, seg=16)
    v.lathe(c, "z", [(r * .5, -r * .8), (r * .95 * wide, -r * 1.15), (r * 1.22 * wide, -r * 1.7), (r * 1.3 * wide, -r * 2.5), (r * 1.2 * wide, -r * 3.4)], suit, seg=14)
    face = lambda a, h, out=1.0: (at(*c) @ rot("Z", a) @ rot("X", h), (0, r * out, 0))
    for s in (-1, 1):
        m, p = face(s * 24, 8); v.lathe(p, "y", [(r * .15, -.01), (r * .13, r * .035), (0, r * .05)], ("#15120f", .2, 0, .8), seg=8, m=m)
        m, p = face(s * 44, -14, .97); v.lathe(p, "y", [(r * .17, -.01), (r * .15, r * .025), (0, r * .03)], ("#d9705a", .6, 0, 0), seg=8, m=m)
    v.pipe([tuple(face(a, h)[0] @ Vector((0, r * .985, 0))) for a, h in ((-20, -17), (-10, -24), (0, -26), (10, -24), (20, -17))], r * .035, ("#5a2016", .5, 0, 0), seg=4, sub=1)
    m, p = face(0, -6); v.lathe(p, "y", [(r * .1, -.01), (r * .09, r * .07), (0, r * .1)], SKIN, seg=8, m=m)
    for s in (-1, 1): v.pipe([A(s * 1.1 * wide, 0, -1.55), A(s * 1.5 * wide, .6, -2.2), A(s * .5, 1.9, -2.05 + hands)], r * .3, suit, seg=6, sub=2); v.lathe(A(s * .42, 2.05, -2.0 + hands), "z", [(r * .2, -r * .28), (r * .32, 0), (r * .2, r * .28), (0, r * .3)], GLOVE, seg=8)
    v.pipe([A(0, 2.05, -1.75 + hands), A(0, 2.1, -3.2), A(0, 1.9, -4)], r * .1, GUN, seg=6, sub=2)
    if scarf: v.lathe(A(0, 0, -.98), "z", [(r * .6, -r * .2), (r * .95, -r * .12), (r * .95, r * .1), (r * .6, r * .2)], scarf, seg=12)
    if belt:
        for s in (-1, 1): v.box(A(s * .5, 1.12, -2.1), (r * .24, r * .1, r * 1.5), RUBBERY, r=("X", -8), bev=0)
    v.box(A(0, -1.45, -1.9), (r * 2.7, r * .55, r * 3.2), seat, r=("X", -8), bev=.03, seg=2); v.box(A(0, -.1, -3.6), (r * 2.7, r * 2.7, r * .6), seat, bev=.03, seg=2)


def dash(v, y, z, w, mat=GUN, dials=3):
    v.box((0, y, z), (w, .1, .12), mat, r=("X", 24), bev=.02, seg=2); v.box((0, y + .03, z - .15), (w * .45, .1, .26), mat, bev=.02)
    for i in range(dials): v.lathe(((i - (dials - 1) / 2) * w / dials, y - .046, z + .012), "-y", [(.036, 0), (.036, .012), (.028, .014)], CHROME, seg=10, m=None, ends=False)
    with v.on("glow"):
        for i in range(dials): v.lathe(((i - (dials - 1) / 2) * w / dials, y - .046, z + .012), "-y", [(.028, .008), (0, .012)], GUN, seg=8)


def stack(v, c, r, length, shell=STEEL, lip=GUN, mirror=True, tilt=0):
    """A plain sooty pipe end. The glowing ones of the jets, side by side on a small round body, look like a pair of eyes."""
    L = length / 2; m = at(*c) @ rot("X", tilt)
    v.lathe((0, 0, 0), "-y", [(r * .72, -L), (r * .92, -L * .7), (r * .92, L * .5), (r * 1.05, L * .6), (r * 1.08, L), (r * .92, L * 1.04)], shell, seg=14, m=m, mirror=mirror, ends=False); v.lathe((0, 0, 0), "-y", [(r * .92, L * 1.04), (r * .84, L * .6), (r * .7, -L * .5), (0, -L * .55)], ("#0c0b0b", .95, 0, 0), seg=14, m=m, mirror=mirror, ends=False, wound=True)
    v.lathe((0, 0, 0), "-y", [(r * .9, -L * .35), (r * 1.08, -L * .28), (r * 1.08, -L * .02), (r * .9, L * .05)], lip, seg=14, m=m, mirror=mirror, ends=False)


def lamp(v, c, r, shell=CHROME, axis="y", mirror=False, deep=.1):
    v.lathe(c, axis, [(r * .35, -deep), (r * .8, -deep * .6), (r, 0), (r * 1.08, .012), (r * 1.08, .03), (r * .9, .03), (r * .86, .008)], shell, seg=16, mirror=mirror, ends=False)
    with v.on("glow"): v.lathe(c, axis, [(r * .88, .01), (r * .5, .026), (0, .032)], GUN, seg=14, mirror=mirror, ends=False)


def goggles(v, c, r, band=RUBBERY, rim=BRASS, up=.1, lens=("#23415a", .08, .2, .8)):
    v.lathe((c[0], c[1], c[2] + r * up), "z", [(r * 1.0, -r * .13), (r * 1.06, -r * .1), (r * 1.06, r * .1), (r * 1.0, r * .13)], band, seg=16, ends=False)
    for s in (-1, 1): m = at(c[0], c[1], c[2] + r * up) @ rot("Z", s * 25); v.lathe((0, r * 1.02, 0), "y", [(r * .3, -.012), (r * .31, r * .12), (r * .24, r * .15), (r * .23, r * .09)], rim, seg=12, m=m, ends=False); v.lathe((0, r * 1.02, 0), "y", [(r * .24, r * .08), (0, r * .13)], lens, seg=10, m=m)


def helmet(v, c, r, mat, low=-.15, back=1.0):
    """A shell over the crown and the back of the head, open at the face."""
    pts, faces, seg, rows = [], [], 18, 5
    for i in range(rows):
        for j in range(seg):
            a = 2 * math.pi * j / seg; front = max(0, math.sin(a)) ** 1.5; lo = low + (.42 - low) * front; t = i / (rows - 1); h = lo + (.995 - lo) * math.sin(t * math.pi / 2); q = math.sqrt(max(.0, 1 - h * h)); k = r * 1.13; pts.append((c[0] + math.cos(a) * q * k, c[1] + math.sin(a) * q * k, c[2] + h * k))
    for i in range(rows - 1): faces += [[i * seg + j, i * seg + (j + 1) % seg, i * seg + seg + (j + 1) % seg, i * seg + seg + j] for j in range(seg)]
    v.add(pts, faces + [[(rows - 1) * seg + j for j in range(seg)]], mat, bev=0); v.pipe(pts[:seg] + pts[:1], r * .07, mat, seg=5, sub=1)


def star(x, y, r, turn=90, inner=.46): return [(x + math.cos(math.radians(turn + i * 36)) * r * (inner if i % 2 else 1), y + math.sin(math.radians(turn + i * 36)) * r * (inner if i % 2 else 1)) for i in range(10)]
def disc(x, y, r, n=20): return [(x + math.cos(i / n * 2 * math.pi) * r, y + math.sin(i / n * 2 * math.pi) * r) for i in range(n)]
def aim(a, b): a, b = Vector(a), Vector(b); d = b - a; return Matrix.Translation(a) @ d.to_track_quat("Z", "Y").to_matrix().to_4x4(), d.length


# ---------------------------------------------------------------- the eight
def bumble():
    """A bee: glass ball in front, striped barrel behind it, and a tail made of nothing but tubes."""
    v = Vehicle("bumble", 41); v.glow = "#fff0b8"; Y = paint("#ffbe00", .3, 0)
    b = Hull(v, ball(.66, .3, .62, 1, 1.02, (9, 24, 40, 56, 72, 90, 108, 124), 2.1), 24, 2)
    b.skin(lambda y, a: Y if 197 < a < 343 or (a > 343 or a < 197) and y < .45 else "clear", lining=(.2, 1.4))
    for y in (.66,): b.hoop(y, INKY, .022, -17, 197, .004)
    b.hoop(.44, INKY, .026, 0, 360, .004, n=28); b.seam(90, 1.24, .45, INKY, .018, .004); b.seam(-17, 1.25, .45, INKY, .022, .004); b.seam(197, 1.25, .45, INKY, .022, .004); v.lathe((0, 1.262, .3), "y", [(.118, -.03), (.125, .012), (.105, .03)], INKY, seg=20, ends=False); lamp(v, (0, 1.275, .3), .1, deep=.06)
    b.rivets([(.44, a) for a in range(0, 360, 24)], .013)
    pilot(v, (0, .56, .5), paint("#efe9da", .7, 0), .165, INKY); helmet(v, (0, .56, .5), .165, Y); goggles(v, (0, .56, .5), .165, up=.42)
    for s in (-1, 1): v.pipe([(s * .06, .56, .67), (s * .1, .6, .76), (s * .15, .68, .79)], .010, INKY, seg=5); v.lathe((s * .15, .69, .79), "z", [(.0, -.026), (.026, 0), (0, .026)], INKY, seg=8)
    dash(v, .98, .16, .4)
    # striped barrel
    h = Hull(v, [(.42, .34, .56, .56), (.22, .36, .57, .57), (.02, .38, .56, .56), (-.16, .39, .53, .53), (-.36, .4, .47, .47), (-.54, .41, .40, .40), (-.72, .42, .30, .31), (-.86, .43, .20, .21), (-.95, .43, .1, .1)], 24, 2)
    h.skin(lambda y, a: INKY if -.16 < y < .02 or -.54 < y < -.36 or y < -.86 else Y)
    for y in (.22, -.36, -.72): h.hoop(y, INKY if y < .2 else STEEL, .008, out=.002)
    h.rivets([(y, a) for y in (.25, -.33) for a in range(6, 360, 22)], .012)
    v.vent((.0, -.0, 0), .2, .2, 5, m=h.frame(-.26, 34, .02) @ rot("Z", 90)); v.lathe((0, 0, 0), "z", [(.07, 0), (.07, .02), (.05, .03), (0, .03)], CHROME, seg=12, m=h.frame(-.26, 150, 0)); v.bolts([(0, .045, .02)], .01, m=h.frame(-.26, 150, 0), mirror=False)
    # two honey tanks beside the mast
    for y0, y1, m in ((.30, .20, Y), (.20, .06, INKY), (.06, -.08, Y), (-.08, -.22, INKY), (-.22, -.32, Y)):
        rr = lambda y: .175 * math.sqrt(max(0, 1 - (abs(y + .01) / .36) ** 3.2)); v.lathe((.33, 0, .9), "y", [(rr(y1), y1), (rr((y0 + y1) / 2), (y0 + y1) / 2), (rr(y0), y0)], m, seg=18, mirror=True)
    for y in (.13, -.15): v.pipe([(.12, y, .84), (.33, y, 1.085), (.5, y, .92), (.44, y, .74)], .013, STEEL, seg=5, sub=3, mirror=True)
    v.lathe((.33, .02, 1.07), "z", [(.04, 0), (.04, .03), (.03, .035), (0, .035)], CHROME, seg=10, mirror=True); v.pipe([(.33, -.3, .85), (.25, -.4, .8), (.12, -.38, .8)], .016, HOSE, mirror=True)
    # motor behind the mast
    v.box((0, -.36, .87), (.24, .34, .12), GUN, bev=.02, seg=2)
    for i in range(5): v.box((0, -.5 + i * .07, .93), (.3, .026, .13), STEEL, bev=0)
    v.pipe([(.13, -.3, .93), (.24, -.36, .95), (.25, -.52, .84), (.25, -.72, .78)], .036, GUN, seg=8, sub=2, mirror=True); stack(v, (.25, -.80, .78), .06, .15)
    mast(v, .9, 1.13, r=.05, cone=.15); main_rotor(v, 1.52, 2, [(.62, INKY), (.74, Y), (.86, INKY), (1, Y)], cap=BRASS, chord=.24, droop=.11, tip=.92)
    # the tail: three long tubes, a ladder of short ones
    top = lambda t: Vector((0, -.66 - t * 1.42, .70 - t * .04)); low = lambda t, s: Vector((s * (.24 - t * .17), -.62 - t * 1.46, .22 + t * .24)); N = 6
    v.pipe([tuple(top(0)), tuple(top(1))], .032, Y, seg=8); v.pipe([tuple(low(0, 1)), tuple(low(1, 1))], .032, Y, seg=8, mirror=True)
    for i in range(N + 1):
        t = i / N; a, l, r = top(t), low(t, -1), low(t, 1)
        for p, q in ((a, l), (a, r), (l, r)): v.pipe([tuple(p), tuple(q)], .019, INKY if i % 2 else Y, seg=5)
        if i < N:
            u = (i + 1) / N
            for s in (-1, 1): p, q = (top(t), low(u, s)) if i % 2 else (low(t, s), top(u)); v.pipe([tuple(p), tuple(q)], .014, STEEL, seg=4)
            v.pipe([tuple(low(t, -1 if i % 2 else 1)), tuple(low(u, 1 if i % 2 else -1))], .012, STEEL, seg=4)
        for q in (a, l, r): v.lathe(tuple(q), "y", [(.034, -.03), (.046, -.012), (.046, .012), (.034, .03)], INKY, seg=8, ends=False)
    v.pipe([(.05, -.7, .74), (.05, -1.4, .72), (.04, -2.0, .68)], .010, HOSE, seg=5, sub=2)
    v.box((0, -2.08, .60), (.12, .16, .2), GUN, bev=.025, seg=2); v.rod((.1, -2.08, .62), "x", .03, .14, STEEL)
    tail_rotor(v, (.19, -2.08, .62), .36, 2, [(.55, INKY), (.8, Y), (1, INKY)], .11)
    v.pipe([(0, -1.9, .4), (0, -2.1, .16), (0, -2.36, .12), (0, -2.5, .3), (0, -2.46, .52)], .02, STEEL, seg=7, sub=4)
    v.slab([(-1.62, .69), (-1.4, .69), (-1.72, 1.02), (-1.98, 1.04), (-1.98, .68)], -.022, .022, Y, plane="yz", bev=.014); v.slab([(-1.86, .9), (-1.6, .9), (-1.72, 1.02), (-1.98, 1.04)], -.026, .026, INKY, plane="yz", bev=.008)
    v.slab([(.0, -1.3), (.42, -1.36), (.5, -1.42), (.5, -1.58), (.44, -1.62), (0, -1.6)], .50, .54, Y, mirror=True, bev=.014); v.slab([(.36, -1.34), (.45, -1.37), (.45, -1.62), (.36, -1.625)], .497, .545, INKY, mirror=True, bev=.008)
    skids(v, .5, -.62, .78, -.42, INKY, cross=((.5, .34, -.12), (-.3, .3, .02)), tip=Y); v.box((.5, .12, -.33), (.09, .2, .02), STEEL, mirror=True, bev=.004)
    lamp(v, (0, 1.06, -.2), .075); v.pipe([(0, .98, -.2), (0, .85, -.2)], .02, GUN)
    v.text("top", "8", (0, .3), .2, "#17161a"); v.text("side", "BUZZ", (.21, .42), .115, "#17161a"); v.text("side", "& BEANS", (.205, .31), .068, "#17161a"); v.text("side", "8", (-1.86, .82), .2, "#17161a"); v.text("side", "HONEY", (-.26, .36), .1, "#17161a", 90)
    v.panels("side", -.9, -.54, -.1, .8, .22)
    return v


def redladder():
    """The big one: a rescue bus with a sliding door, a winch, a ladder on its side and a lamp under its chin."""
    v = Vehicle("redladder", 42); v.glow = "#fff2cf"; R, W, U = paint("#e2280f", .3, 0), paint("#efece4", metal=0), ("#1c5fe0", .12, 0, .9)
    h = Hull(v, [(1.5, .14, .05, .04, 2.4), (1.47, .14, .15, .13, 2.8), (1.38, .15, .28, .24, 3.4), (1.2, .2, .39, .35, 4), (.98, .29, .45, .46, 4.4), (.72, .36, .48, .54, 4.8), (.4, .37, .49, .555, 5), (-.1, .37, .49, .555, 5), (-.55, .39, .47, .53, 5), (-.85, .47, .39, .43, 4.2), (-1.12, .57, .28, .30, 3.4), (-1.3, .62, .2, .22, 3)], 28, 2)
    win = lambda y, a: (.72 < y < 1.2 and 12 < a < 168 or .46 < y < .72 and (12 < a < 38 or 142 < a < 168))
    h.skin(lambda y, a: "clear" if win(y, a) else W if 203 < a < 337 and y > -.95 else R, lining=(.3, 1.4))
    for a in (12.86, 167.14): h.seam(a, 1.2, .43, RUBBERY, .017, .003, 8)
    h.hoop(1.2, RUBBERY, .02, 12.86, 167.14, .002); h.hoop(.72, R, .03, 12.86, 167.14, .004); h.hoop(.43, RUBBERY, .017, 12.86, 38.6, .003, 4); h.hoop(.43, RUBBERY, .017, 141.4, 167.14, .003, 4)
    for a in (38.57, 141.43): h.seam(a, .72, .43, RUBBERY, .017, .003, 5)
    for a in (38.57, 90, 141.43): h.seam(a, 1.2, .72, R, .024, .004, 6)
    for s in (-1, 1): v.pipe([tuple(h.pt(1.16, 90 - s * 24, .03)), tuple(h.pt(.98, 90 - s * 8, .035))], .011, RUBBERY, seg=5); v.box((0, 0, 0), (.02, .2, .012), RUBBERY, m=h.frame(1.0, 90 - s * 10, .03), bev=0)
    pilot(v, (.0, .74, .56), paint("#1f3f8f", .6, 0), .14, W, wide=1.1); helmet(v, (0, .74, .56), .14, W); v.box((0, .74, .72), (.03, .28, .05), R, bev=.01); goggles(v, (0, .74, .56), .14, up=.5)
    dash(v, 1.06, .24, .5)
    # doors that slide, with rails above and below
    v.slab([(-.44, -.02), (.30, -.02), (.34, .02), (.34, .72), (.28, .78), (-.40, .78), (-.46, .72), (-.46, .02)], .482, .515, R, plane="yz", mirror=True, bev=.014); v.slab([(-.36, .40), (.24, .40), (.26, .43), (.26, .67), (.23, .70), (-.35, .70), (-.38, .67), (-.38, .43)], .508, .524, ("#48606c", .1, .3, 1), plane="yz", mirror=True, bev=.006)
    with v.on("glass"): v.slab([(-.35, .42), (.23, .42), (.24, .44), (.24, .66), (.22, .685), (-.34, .685), (-.36, .66), (-.36, .44)], .52, .53, PLASTIC, plane="yz", mirror=True, bev=.004)
    for z in (.83, -.06): v.box((.505, -.2, z), (.03, 1.1, .035), STEEL, mirror=True, bev=.006)
    v.box((.53, .24, .3), (.03, .05, .12), CHROME, mirror=True, bev=.008); v.bolts([(.515, .28, .1), (.515, -.4, .1), (.515, .28, .3), (.515, -.4, .3)], .013, axis="x")
    # winch over the right door: arm, drum, rope, hook and ring
    v.box((.56, .12, .96), (.3, .12, .1), W, bev=.02, seg=2); v.pipe([(.4, -.2, .9), (.55, .05, .94)], .022, STEEL, seg=6); v.lathe((.68, .12, .97), "y", [(.085, -.085), (.085, -.065), (.055, -.06), (.055, .06), (.085, .065), (.085, .085)], GUN, seg=16); v.lathe((.68, .12, .97), "y", [(.066, -.058), (.066, .058)], ("#c9a24a", .7, .2, 0), seg=16, ends=False); h.seam(-22.5, 1.38, -.95, RUBBERY, .011, .002, 12); h.seam(202.5, 1.38, -.95, RUBBERY, .011, .002, 12)
    v.pipe([(.75, .12, .97), (.75, .12, .36)], .010, ("#c9a24a", .7, .2, 0), seg=5); v.lathe((.75, .12, .36), "z", [(.02, -.03), (.03, 0), (.02, .03)], R, seg=8); v.pipe([(.75, .12, .34), (.75, .12, .28), (.75, .16, .25), (.75, .16, .30)], .011, CHROME, seg=5)
    for i in range(12): a0, a1 = i * 30, i * 30 + 30.5; ring_bit(v, (.75, .12, .11), .115, .038, a0, a1, R if i // 3 % 2 else W, "x")
    # ladder along the left side
    for z in (.06, .27): v.box((-.60, -.33, z), (.035, 1.5, .045), ("#d9b23c", .35, .8, .3), bev=.008)
    for i in range(9): v.rod((-.60, -.97 + i * .16, .165), "z", .017, .2, STEEL, seg=8, bev=0)
    for y in (.3, -.2, -.72): v.box((-.55, y, .165), (.12, .05, .33), GUN, bev=.01); v.box((-.63, y, .165), (.02, .06, .3), RUBBERY, bev=.004)
    # engines on the roof
    v.loft([(.36, .12, .86, 1.04, .6, 1), (.24, .165, .84, 1.09, .6, 1), (-.4, .165, .84, 1.08, .6, 1), (-.62, .12, .86, 1.03, .7, 1)], R, x=.2, mirror=True, sub=2)
    v.box((.2, .372, .955), (.19, .03, .13), PLASTIC, mirror=True, bev=.02)
    for i in range(3): v.box((.2, .385, .915 + i * .04), (.17, .012, .01), STEEL, mirror=True, bev=0)
    stack(v, (.24, -.70, .95), .085, .2); v.vent((.2, -.2, 1.085), .16, .3, 5); v.slab([(-.36, .3), (.36, .3), (.36, -.5), (-.36, -.5)], .8, .87, R, bev=.02)
    mast(v, 1.03, 1.22, r=.055, cone=.14); main_rotor(v, 1.55, 4, [(.7, W), (.8, R), (.9, W), (1, R)], z=1.24, cap=R, chord=.19, droop=.12, r=.085)
    # tail
    t = Hull(v, [(-1.05, .6, .24, .25, 3), (-1.3, .63, .17, .185, 2.8), (-1.65, .68, .12, .135, 2.6), (-2.0, .73, .095, .11, 2.6), (-2.1, .75, .06, .08, 2.6)], 16, 2); t.skin(lambda y, a: W if -1.65 < y < -1.42 else R); t.hoop(-1.42, STEEL, .01); t.hoop(-1.65, STEEL, .01); t.rivets([(-1.3, a) for a in range(0, 360, 36)], .012)
    v.slab([(-2.3, 1.24), (-2.12, 1.28), (-1.98, 1.22), (-1.72, .78), (-2.08, .70), (-2.16, .78)], -.036, .036, R, plane="yz", bev=.026, seg=2); v.slab([(-2.3, 1.24), (-2.12, 1.28), (-1.98, 1.22), (-1.92, 1.12), (-2.26, 1.1)], -.042, .042, W, plane="yz", bev=.012); v.slab([(-2.16, .72), (-1.8, .68), (-2.0, .46), (-2.2, .46)], -.026, .026, R, plane="yz", bev=.018)
    v.rod((.08, -2.13, 1.0), "x", .05, .13, GUN, seg=12); tail_rotor(v, (.17, -2.13, 1.0), .37, 4, [(.7, W), (.86, R), (1, W)], .1)
    v.slab([(.05, -1.68), (.56, -1.74), (.56, -1.95), (.05, -1.95)], .70, .74, R, mirror=True, bev=.014); v.slab([(-2.0, .56), (-1.72, .6), (-1.78, .88), (-2.0, .9)], .55, .585, W, plane="yz", mirror=True, bev=.014)
    # wheels, lamps, beacons
    v.loft([(.02, .1, -.1, .1, .8, .8), (-.2, .13, -.14, .12, .8, .8), (-.62, .12, -.12, .1, .8, .8), (-.8, .06, -.06, .06, .8, .8)], R, x=.52, mirror=True, sub=2)
    for x, y, r in ((.6, -.3, .15), (.13, .98, .115)):
        v.lathe((x, y, -.45 + r), "x", [(r * .5, -.05), (r * .86, -.055), (r, -.03), (r, .03), (r * .86, .055), (r * .5, .05)], RUBBERY, seg=16, mirror=True); v.lathe((x, y, -.45 + r), "x", [(r * .56, -.05), (r * .5, .058), (r * .2, .062), (0, .07)], W, seg=14, mirror=True)
    v.pipe([(.6, -.3, -.3), (.5, -.3, -.1)], .035, STEEL, mirror=True); v.pipe([(0, .98, -.32), (0, .98, -.1)], .04, STEEL); v.rod((0, .98, -.335), "x", .022, .24, STEEL, bev=0)
    v.pipe([(0, 1.18, -.12), (0, 1.22, -.2)], .035, GUN); lamp(v, (0, 1.28, -.24), .105, deep=.14); lamp(v, (.27, 1.30, .11), .05, axis="y", mirror=True, deep=.04)
    for c in ((0, .5, .92), (0, -1.75, .81)): v.lathe(c, "z", [(.07, 0), (.075, .02), (.06, .025)], CHROME, seg=12); v.lathe(c, "z", [(.055, .02), (.05, .075), (.025, .1), (0, .105)], U, seg=12)
    v.pipe([(-.1, 1.0, .74), (-.1, .96, .92)], .008, RUBBERY, seg=5)
    v.box((0, -1.02, .30), (.3, .03, .02), STEEL, bev=0)
    v.text("side", "WET SOCK", (-.75, .62), .088, "#efece4"); v.text("side", "RESCUE", (-.75, .49), .118, "#efece4"); v.text("side", "44", (.74, .2), .25, "#efece4"); v.text("top", "44", (0, -.72), .26, "#efece4"); v.text("top", "RESCUE", (0, .62), .1, "#efece4"); v.text("side", "44", (-2.08, 1.17), .1, "#c4301c")
    v.shape("top", [(-.1, -1.0), (.1, -1.0), (.1, -1.06), (-.1, -1.06)], "#efece4"); v.panels("top", 0, .5, -1.2, .7, .22); v.panels("side", -1.3, 1.4, -.15, .9, .24)
    return v


def ring_bit(v, c, R, r, a0, a1, mat, axis, seg=8, n=3, flat=1.0, M=None):
    """A piece of a tube ring round an axis, for ringed stripes."""
    verts = []
    for i in range(n + 1):
        a = math.radians(a0 + (a1 - a0) * i / n)
        for j in range(seg): q = 2 * math.pi * (j + .5) / seg; k = R + math.cos(q) * r; verts.append((math.cos(a) * k, math.sin(a) * k, math.sin(q) * r * flat))
    faces = [[i * seg + j, i * seg + (j + 1) % seg, i * seg + seg + (j + 1) % seg, i * seg + seg + j] for i in range(n) for j in range(seg)]
    v.add(verts, faces, mat, bev=0, m=(M or at(*c)) @ v.AXIS[axis])


def minnow():
    """One seat and a tail: a small blue fish that is nearly all window."""
    v = Vehicle("minnow", 43); v.glow = "#fff6d0"; B, D, S = paint("#1fa6ff", .28, 0), paint("#0f62cc", .32, 0), paint("#eef2ee", metal=0)
    h = Hull(v, [(1.24, .27, .1, .08), (1.19, .275, .2, .17), (1.04, .30, .33, .31), (.8, .335, .42, .42), (.45, .36, .46, .47), (.05, .37, .44, .46), (-.2, .365, .39, .42), (-.55, .36, .29, .335), (-.95, .365, .175, .24), (-1.3, .385, .095, .165), (-1.55, .40, .05, .12)], 24, 2)
    h.skin(lambda y, a: "clear" if -.2 < y < 1.04 and 15 < a < 165 else S if 207 < a < 333 and y > -1.2 else D if y > 1.19 else B, lining=(-.5, 1.2))
    for a in (15, 165): h.seam(a, 1.04, -.2, S, .022, .004)
    h.hoop(1.04, S, .022, 15, 165, .003); h.hoop(-.2, S, .026, 15, 165, .003); h.hoop(.42, S, .02, 15, 165, .003); h.band(-.24, .05, D, .012, None, 0, 360)
    for y in (-.62, -.95): h.hoop(y, D, .008)
    h.rivets([(-.28, a) for a in range(10, 171, 20)], .012); h.rivets([(-.93, a) for a in range(0, 360, 40)], .011)
    # lips, eyes, gills
    for i in range(12): ring_bit(v, (0, 1.235, .27), .1, .035, i * 30, i * 30 + 30.5, paint("#f58a5a", .4, 0), "y", 8, 2)
    v.lathe((0, 1.2, .27), "y", [(.09, 0), (0, -.01)], SOOT, seg=12, ends=False)
    for s in (0,):
        m = h.frame(.98, 1, -.015); v.lathe((0, 0, 0), "z", [(.125, -.03), (.125, .03), (.11, .045)], CHROME, seg=18, m=m, mirror=True, ends=False); v.lathe((0, 0, 0), "z", [(.113, .03), (.1, .065), (.06, .088), (0, .096)], S, seg=18, m=m, mirror=True); v.lathe((.012, .012, .046), "z", [(.056, .03), (.045, .046), (0, .054)], ("#101216", .08, 0, 1), seg=14, m=m, mirror=True); v.lathe((.03, .035, .08), "z", [(.016, .012), (0, .018)], S, seg=8, m=m, mirror=True)
    for i in range(3): h.line([(-.3 - i * .1, a) for a in (-24, -10, 4, 18)], .013, D, .004, sub=2, mirror=True)
    pilot(v, (0, .42, .53), paint("#f0642a", .55, 0), .165, None); H = (0, .42, .53)
    helmet(v, H, .165, D, .0)      # bathing cap, diving mask and a snorkel
    m = at(*H); v.lathe((0, .16, .02), "y", [(.118, -.06), (.125, .02), (.11, .045), (.105, .03)], ("#f2c21c", .4, 0, .5), seg=16, m=m, ends=False)
    with v.on("clear"): v.lathe((0, .16, .02), "y", [(.108, .034), (0, .04)], PLASTIC, seg=14, m=m)
    v.pipe([(.05, .59, .42), (.15, .6, .42), (.185, .52, .5), (.185, .44, .72)], .017, ("#f2c21c", .4, 0, .5), seg=7, sub=4); v.lathe((.185, .435, .73), "z", [(.02, -.03), (.022, .02), (.016, .02)], RED, seg=8)
    dash(v, .86, .2, .4, D, 2)
    # fins: a spiny one behind the mast, one each side, and the great tail
    spine = [(-.3, .74), (-.42, 1.02), (-.52, .93), (-.62, .97), (-.70, .86), (-.80, .87), (-.88, .74), (-1.0, .70), (-1.04, .56), (-.3, .66)]
    v.slab(spine, -.02, .02, D, plane="yz", bev=.012)
    for a, b in (((-.36, .74), (-.43, 1.03)), ((-.54, .68), (-.63, .98)), ((-.72, .64), (-.81, .88)), ((-.9, .60), (-1.01, .71))): v.pipe([(0, *a), (0, *b)], .024, B, seg=6)
    f = at(.36, 0, .16) @ rot("Y", 24); v.slab([(0, .18), (.18, .16), (.46, -.12), (.50, -.3), (.36, -.24), (.30, -.36), (.18, -.24), (.10, -.3), (0, -.16)], -.018, .018, D, m=f, mirror=True, bev=.012)
    for a, b in (((.02, .08), (.46, -.26)), ((.02, .0), (.3, -.32)), ((.02, -.08), (.12, -.27))): v.pipe([(a[0], a[1], .012), (b[0], b[1], .012)], .014, B, seg=6, m=f, mirror=True)
    tail = spline([(-1.4, .52), (-1.62, .80), (-1.9, 1.08), (-2.1, 1.16), (-2.02, .82), (-1.92, .56), (-1.90, .4), (-1.92, .24), (-2.02, -.02), (-2.1, -.28), (-1.9, -.22), (-1.62, .02), (-1.4, .28)], 3)
    v.slab(tail, -.022, .022, B, plane="yz", bev=.014)
    for b in ((-2.05, 1.1), (-1.98, .82), (-1.93, .6), (-1.93, .2), (-1.98, 0), (-2.05, -.22)): v.pipe([(0, -1.5, .4 + (b[1] - .4) * .16), (0, (b[0] - 1.5) / 2, .4 + (b[1] - .4) * .62), (0, *b)], .026, D, seg=6, sub=3)
    v.rod((.06, -1.66, .4), "x", .045, .12, STEEL, seg=12); tail_rotor(v, (.14, -1.66, .4), .29, 3, [(.75, S), (1, paint("#f58a5a", .4, 0))], .1, tip=1.2)
    v.box((0, -.02, .86), (.3, .5, .07), B, bev=.03, seg=2); v.pipe([(.12, -.2, .82), (.16, -.34, .8), (.15, -.44, .76)], .034, GUN, seg=8, mirror=True); stack(v, (.15, -.51, .75), .055, .13)
    mast(v, .9, 1.05, r=.045, cone=.13); main_rotor(v, 1.4, 3, [(.66, D), (.82, S), (1, D)], z=1.07, cap=paint("#f58a5a", .4, 0), chord=.22, droop=.1, tip=1.15, root=.17)
    skids(v, .4, -.42, .5, -.4, S, .034, cross=((.36, .3, -.02), (-.3, .26, .0)), tip=paint("#f58a5a", .4, 0), strut=STEEL, curl=.2)
    lamp(v, (0, .98, -.06), .055, deep=.05)
    # scales, as rows of little half moons
    for i in range(9):
        for j in range(5):
            y, z = -.44 - i * .095, .19 + j * .085 + (i % 2) * .0425; arc = [(y - math.sin(q) * .05, z + math.cos(q) * .043) for q in (k * math.pi / 8 for k in range(9))]; v.shape("side", arc + [(p + .017, w * 1) for p, w in arc[::-1]], "#0f62cc" if (i + j) % 3 else "#bfe6fb")
    v.text("side", "GLUG & SON", (.36, .375), .088, "#f4f7f4"); v.text("top", "3", (0, -.3), .14, "#eef2ee"); v.text("side", "3", (-1.72, .72), .15, "#eef2ee")
    v.panels("side", -.5, 1.1, -.1, .28, .26)
    return v


def dragonfly():
    """Two eyes to sit behind, four wings of film, and a tail in nine joints."""
    v = Vehicle("dragonfly", 44); v.glow = "#eaffb0"; v.clear = "#c9f5d6"; G, D, L = paint("#1cb84a", .26, .08), paint("#0d4a2a", .34, .3), paint("#b9e64a", .32, .1)
    # eyes: domes of wire and film, six-sided panes
    e = Hull(v, ball(.74, .40, .43, .95, 1.0, (8, 26, 44, 62, 80, 98, 116, 134), 2), 24, 2, x=.25, mirror=True)
    e.skin(lambda y, a: "clear" if y > .56 and not 238 < a < 302 else G, keep=lambda y, a, p: p.x > .015, cap=False)
    n = Vector((.62, .7, .36)).normalized(); u = n.cross(Vector((0, 0, 1))).normalized(); w = u.cross(n); q = .26   # a honeycomb laid over the dome from its middle outwards
    def lay(x, y): k = math.hypot(x, y); t = 2 * math.asin(min(1, k / 2)); d = n * math.cos(t) + (u * x + w * y) * (math.sin(t) / max(k, 1e-9)); return Vector((.25 + d.x * .412, .74 + d.y * .432, .40 + d.z * .432)), d
    for i in range(-6, 7):
        for j in range(-6, 7):
            c = Vector(((i + j / 2) * math.sqrt(3) * q, j * 1.5 * q))
            for k in range(3):
                (a, da), (b, db) = (lay(c.x + math.sin(math.radians(60 * z)) * q, c.y + math.cos(math.radians(60 * z)) * q) for z in (k, k + 1))
                if all(p.x > .02 and p.y > .56 and not (d.z < -.5 and abs(d.x) < .6) for p, d in ((a, da), (b, db))) and c.length < 1.75: v.pipe([tuple(a), tuple(b)], .0095, D, seg=4, mirror=True)
    e.hoop(.56, D, .022, -90, 90, .002);
    # brow, jaw and lamp between the eyes
    v.loft([(1.12, .05, .0, .14, .8, .7), (.98, .13, -.08, .18, .8, .7), (.6, .26, -.12, .1, .8, .7), (.2, .3, -.1, .2, .8, .7)], G, sub=2, bev=.02); v.pipe([(0, 1.14, .16), (0, 1.13, .42), (0, .98, .66), (0, .72, .80), (0, .5, .78)], .035, G, seg=8, sub=4)
    lamp(v, (0, 1.13, .06), .05, deep=.05); v.pipe([(.05, 1.1, .02), (.11, 1.24, -.02), (.05, 1.32, -.06)], .022, D, seg=6, sub=3, mirror=True)
    v.pipe([(.1, 1.0, .74), (.16, 1.16, .88), (.24, 1.3, .92)], .010, D, seg=5, sub=3, mirror=True)
    H = (0, .60, .52); pilot(v, H, paint("#6b3fa0", .55, 0), .15, L); helmet(v, H, .15, L); goggles(v, H, .15, rim=CHROME, lens=("#1d5a2c", .08, .3, 1), up=.2); dash(v, .93, .2, .34, D, 2)
    # thorax: humped plates
    t = Hull(v, [(.62, .36, .40, .42), (.45, .39, .44, .46), (.2, .42, .42, .47), (-.1, .43, .36, .43), (-.4, .42, .27, .33), (-.62, .41, .17, .2), (-.74, .41, .09, .1)], 20, 3); t.skin(lambda y, a: "clear" if y > .45 and 0 < a < 180 else L if 225 < a < 315 else G, lining=(.3, .7))
    for y in (.44, .12, -.18, -.46): t.band(y, .045, D, .014)
    t.rivets([(y, a) for y in (.38, .06, -.24) for a in range(10, 171, 32)], .012)
    v.vent((0, 0, 0), .16, .16, 4, m=t.frame(.28, 38, .015)); v.vent((0, 0, 0), .12, .14, 3, m=t.frame(-.32, 48, .015))
    # nine joints, curling up at the end
    pts = [Vector((0, -.66 - i * .185, .41 + .0035 * i ** 2.05)) for i in range(10)]
    for i, (a, b) in enumerate(zip(pts, pts[1:])):
        m, n = aim(a, b); r = .105 - i * .0058; c = G if i % 3 else L if i else G
        v.lathe((0, 0, 0), "z", [(r * .7, .0), (r * .95, .02), (r * .84, n * .45), (r * 1.0, n - .035), (r * .8, n - .012)], c, seg=12, m=m, ends=False); v.lathe((0, 0, n), "z", [(r * .8, -.02), (r * .66, 0), (r * .8, .024)], D, seg=10, m=m, ends=False)
    q = pts[-1]; v.box(tuple(q + Vector((0, -.04, .0))), (.09, .13, .13), D, bev=.02, seg=2); v.rod((.08, q.y - .04, q.z), "x", .028, .13, STEEL); tail_rotor(v, (.16, q.y - .04, q.z), .3, 3, [(.7, D), (1, L)], .09)
    v.slab([(-2.40, q.z - .02), (-2.32, q.z + .04), (-2.44, q.z + .30), (-2.62, q.z + .40), (-2.6, q.z + .2)], -.016, .016, G, plane="yz", bev=.01, m=at(0, 0, 0)); v.slab([(-2.36, q.z - .06), (-2.42, q.z + .0), (-2.62, q.z - .12), (-2.6, q.z - .24)], -.016, .016, L, plane="yz", bev=.01)
    v.slab([(.03, -1.92), (.34, -2.02), (.42, -2.14), (.34, -2.2), (.03, -2.1)], .575, .605, G, mirror=True, bev=.01)
    # wings: film in a frame, with veins
    for x0, y0, sw, L_, wd, up in ((.27, .26, -14, .98, .34, 13), (.24, -.12, -34, .92, .32, 8)):
        m = at(x0, y0, .72 if y0 > 0 else .66) @ rot("Y", -up) @ rot("Z", sw); o = spline([(0, .05), (.3, wd * .42), (.7, wd * .5), (.96, wd * .3), (1, 0), (.9, -wd * .34), (.6, -wd * .54), (.25, -wd * .36), (0, -.06)], 3); o = [(a * L_, b) for a, b in o]
        with v.on("clear"): v.slab(o, -.005, .005, PLASTIC, m=m, mirror=True, bev=0)
        v.pipe([(a, b, 0) for a, b in o + o[:1]], .014, G, seg=5, sub=1, m=m, mirror=True)
        for ps in ([(0, 0), (.4, .07), (.97, .04)], [(.12, 0), (.45, -.07), (.8, -.1)], [(.3, .05), (.34, .15)], [(.5, .07), (.58, .165)], [(.7, .06), (.8, .14)], [(.4, -.05), (.44, -.17)], [(.6, -.08), (.68, -.165)], [(.55, .07), (.6, -.08)], [(.75, .06), (.76, -.09)]): v.pipe([(a * L_, b, 0) for a, b in ps], .008, D, seg=3, sub=1, m=m, mirror=True)
        v.slab([(.80 * L_, wd * .47), (.93 * L_, wd * .36), (.9 * L_, wd * .22), (.79 * L_, wd * .3)], -.009, .009, L, m=m, mirror=True, bev=0); v.lathe((0, 0, 0), "x", [(.05, -.05), (.055, .02), (.03, .07)], STEEL, seg=10, m=m, mirror=True)
    # legs
    for y, dy in ((.42, .22), (.06, .0), (-.28, -.2)):
        v.pipe([(.22, y, .12), (.46, y + dy * .4, .16), (.52, y + dy * .8, -.12), (.46, y + dy, -.39)], .022, D, seg=6, sub=2, mirror=True); v.lathe((.50, y + dy * .42, .13), "y", [(.0, -.04), (.036, 0), (0, .04)], L, seg=8, mirror=True); v.lathe((.46, y + dy, -.4), "z", [(.05, -.03), (.06, -.02), (.05, .015), (.02, .03)], RUBBERY, seg=10, mirror=True)
    v.pipe([(.16, -.1, .84), (.2, -.24, .82), (.18, -.36, .76)], .034, GUN, seg=8, mirror=True); stack(v, (.18, -.44, .74), .055, .14)
    mast(v, .88, 1.1, r=.045, cone=.14, shell=D); main_rotor(v, 1.5, 4, [(.78, D), (.9, L), (1, D)], z=1.12, cap=L, chord=.13, droop=.12, tip=.9)
    v.text("side", "21", (.28, .3), .2, "#eef2dc"); v.text("side", "POND", (-.03, .43), .095, "#d9f08a"); v.text("side", "LIFE", (-.03, .32), .095, "#d9f08a"); v.text("top", "21", (0, -.32), .15, "#eef2dc")
    v.panels("side", -.6, -.2, .0, .9, .2); v.panels("top", 0, .4, -.6, .5, .2)
    return v


def doublewhisk():
    """A flying kitchen: enamel body, a whisk on each end and spatulas for blades."""
    v = Vehicle("doublewhisk", 45); v.glow = "#ffe7b0"; O, C, K = paint("#f26a10", .26, .05), paint("#f1e7d0", metal=0), ("#9a6232", .5, 0, .6)
    h = Hull(v, [(1.56, .22, .12, .1, 2.6), (1.5, .23, .24, .2, 2.7), (1.34, .28, .36, .33, 3), (1.1, .32, .42, .41, 3.2), (.84, .34, .44, .44, 3.4), (.3, .35, .44, .44, 3.4), (-.4, .36, .44, .43, 3.4), (-.9, .39, .42, .41, 3.2), (-1.25, .43, .36, .35, 3), (-1.5, .46, .26, .25, 2.7), (-1.58, .47, .16, .14, 2.6)], 28, 2)
    win = lambda y, a: .84 < y < 1.34 and 12 < a < 168
    h.skin(lambda y, a: "clear" if win(y, a) else C if 193 < a < 347 else O, lining=(.6, 1.5))
    for a in (12.86, 167.14): h.seam(a, 1.34, .84, STEEL, .02, .003, 8)
    for y in (1.34, .84): h.hoop(y, STEEL, .02, 12.86, 167.14, .003)
    for a in (51.4, 128.6): h.seam(a, 1.34, .84, O, .022, .004, 8)
    h.seam(-12.86, 1.5, -1.5, STEEL, .014, .002, 16); h.seam(192.86, 1.5, -1.5, STEEL, .014, .002, 16)
    for y in (.55, -.62, -1.2): h.hoop(y, STEEL, .007, 0, 360, .001)
    h.rivets([(y, a) for y in (.52, -.65) for a in range(0, 181, 18)], .012)
    H = (0, .98, .47); pilot(v, H, paint("#f3efe6", .7, 0), .145, RED); v.lathe((0, .965, .60), "z", [(.125, -.03), (.13, .05), (.17, .085), (.18, .13), (.15, .17), (.08, .185), (0, .18)], ("#f6f3ea", .8, 0, 0), seg=14)
    v.pipe([(-.07, 1.13, .44), (-.03, 1.145, .43), (0, 1.14, .445), (.03, 1.145, .43), (.07, 1.13, .44)], .014, HAIR, seg=5, sub=2); dash(v, 1.24, .22, .42, GUN)
    # portholes like oven doors
    for y in (.32, -.08, -.48):
        m = h.frame(y, 12, -.004); v.lathe((0, 0, 0), "z", [(.135, -.02), (.135, .022), (.12, .036), (.098, .03), (.095, .008)], CHROME, seg=18, m=m, mirror=True, ends=False); v.lathe((0, 0, 0), "z", [(.098, .008), (0, .012)], ("#ffb14a", .3, 0, .8), seg=14, m=m, mirror=True)
        for a in (45, 135, 225, 315): v.lathe((math.cos(math.radians(a)) * .115, math.sin(math.radians(a)) * .115, .03), "z", [(.012, 0), (0, .01)], GUN, seg=5, m=m, mirror=True)
    # a fried egg on the nose
    v.lathe((0, 1.565, .23), "y", [(.115, -.03), (.125, .0), (.11, .016), (.0, .022)], ("#fbf8ee", .3, 0, .8), seg=18); v.lathe((.012, 1.58, .238), "y", [(.056, -.01), (.05, .022), (.03, .042), (0, .048)], ("#ffb21a", .16, 0, 1), seg=14)
    # pylons
    v.loft([(1.12, .10, .66, .80, .7, 1), (.95, .17, .66, .92, .6, 1), (.6, .15, .7, .90, .6, 1), (.3, .06, .74, .80, .6, 1)], O, sub=2)
    v.loft([(-.45, .08, .72, .9, .6, 1), (-.7, .18, .7, 1.12, .55, 1), (-1.05, .22, .7, 1.22, .55, 1), (-1.42, .16, .6, 1.12, .55, 1), (-1.62, .06, .58, .86, .6, 1)], O, sub=2); v.box((0, -.545, .96), (.2, .05, .13), PLASTIC, bev=.02, r=("X", -30))
    v.slab([(-1.3, 1.02), (-1.52, 1.0), (-1.78, 1.32), (-1.62, 1.34)], -.022, .022, C, plane="yz", bev=.014)
    v.pipe([(.2, -1.2, .86), (.3, -1.32, .84), (.31, -1.46, .82)], .05, GUN, seg=8, sub=3, mirror=True); stack(v, (.31, -1.55, .82), .075, .18)
    # whisks
    R_ = 1.06; bands = [(.36, K), (.86, O), (1, C)]
    def whisk(part, name, y, z):
        main_rotor(v, R_, 3, bands, name=name, part=part, y=y, z=z, cap=None, chord=.2, droop=.07, tip=1.35, root=.2, r=.07)
    whisk("rotor", "rotor_main", 1.0, 1.05)
    with v.on("rotor"):
        v.lathe((0, 0, .06), "z", [(.07, 0), (.075, .03), (.05, .06), (.06, .1), (.05, .13)], K, seg=12); v.lathe((0, 0, .18), "z", [(.055, -.02), (.055, .03), (.04, .04), (0, .04)], CHROME, seg=12)
        for i in range(4): m = rot("Z", i * 45); v.pipe([(.03, 0, .2), (.075, 0, .28), (.135, 0, .39), (.105, 0, .48), (0, 0, .515), (-.105, 0, .48), (-.135, 0, .39), (-.075, 0, .28), (-.03, 0, .2)], .014, CHROME, seg=5, sub=2, m=m)
    v.turning.append(("rotor_main_back_3", "rotor", (0, -1.02, 1.33), (-1, 1, 1)))
    mast(v, .92, 1.0, 1.0, .05, .12); mast(v, 1.2, 1.3, -1.02, .05, .13)
    # wheels, lamps, a ladle for a boarding step
    for y in (.72, -.78):
        v.lathe((.44, y, -.31), "x", [(.07, -.055), (.12, -.06), (.14, -.03), (.14, .03), (.12, .06), (.07, .055)], RUBBERY, seg=18, mirror=True); v.lathe((.44, y, -.31), "x", [(.08, -.05), (.075, .062), (.03, .066), (0, .075)], C, seg=12, mirror=True); v.pipe([(.36, y, -.31), (.34, y + .02, -.12), (.32, y + .04, .02)], .032, STEEL, seg=8, mirror=True)
    v.pipe([(.485, .72, -.02), (.5, .3, -.06), (.5, -.55, -.06)], .016, K, seg=7, sub=2, mirror=True); v.lathe((.5, .78, -.04), "z", [(.0, -.05), (.05, -.035), (.075, .0), (.066, .0), (.04, -.025), (0, -.03)], CHROME, seg=12, mirror=True)
    lamp(v, (0, 1.5, .02), .085, deep=.08); lamp(v, (.3, -1.46, .42), .04, axis="-y", mirror=True, deep=.03)
    for y in (.1, -.24): v.box((0, y, .80), (.36, .035, .03), STEEL, bev=.008)
    for i in range(3): v.lathe(((i - 1) * .15, -.07, .795), "z", [(.055, 0), (.06, .02), (.06, .085), (.045, .1), (0, .105)], (RED, C, ("#4c9a3f", .4, 0, .8))[i], seg=12)
    v.shape("side", [(1.6, .30), (.8, .30), (.5, .25), (-1.6, .25), (-1.6, .19), (.5, .19), (.8, .24), (1.6, .24)], "#f1e7d0")
    v.text("side", "BATTER UP", (.1, .07), .115, "#b34a08"); v.text("top", "15", (0, -.36), .2, "#f1e7d0"); v.text("side", "15", (-.96, .5), .22, "#f1e7d0"); v.text("side", "15", (.69, .52), .17, "#f1e7d0")
    v.shape("top", [(-.5, .52), (.5, .52), (.5, .44), (-.5, .44)], "#f1e7d0"); v.shape("top", [(-.5, .4), (.5, .4), (.5, .37), (-.5, .37)], "#f1e7d0")
    v.panels("side", -1.5, 1.4, -.1, 1.1, .26); v.panels("top", 0, .44, -1.5, .8, .24)
    return v


def gumdrop():
    """A sweet with a door: round, lacquered, rolled in sugar, on candy canes."""
    v = Vehicle("gumdrop", 46); v.glow = "#fff0f6"; M, W, P = paint("#f01a7c", .18, .06), paint("#f7f1ee", .3, 0), paint("#ff8fc0", .25, .05); r = random.Random(4)
    h = Hull(v, [(.94, .30, .14, .12), (.86, .31, .30, .27), (.68, .33, .48, .45), (.42, .35, .62, .57), (.1, .36, .69, .62), (-.22, .36, .67, .61), (-.52, .36, .56, .52), (-.76, .38, .39, .38), (-.96, .41, .22, .24)], 28, 3, floor=-.12)
    h.skin(lambda y, a: "clear" if .1 < y < .86 and 13 < a < 167 else M, lining=(-.2, .9))
    for a in (12.86, 167.14): h.seam(a, .86, .1, W, .026, .004)
    h.hoop(.1, W, .032, 12.86, 167.14, .004); h.hoop(.86, W, .026, 12.86, 167.14, .003); h.seam(90, .86, .1, W, .022, .004)
    H = (0, .32, .52); pilot(v, H, paint("#38b8a8", .5, 0), .175, W); helmet(v, H, .175, W); goggles(v, H, .175, rim=P, up=.45); v.lathe((0, .32, .72), "z", [(.05, -.02), (.06, .02), (.03, .06), (0, .065)], M, seg=10); dash(v, .68, .2, .4, W, 2)
    # a peppermint on the nose
    for i in range(12): a0 = i * 30; v.add([(0, 0, .035)] + [(math.cos(math.radians(a0 + d + k * 12)) * k * .045, math.sin(math.radians(a0 + d + k * 12)) * k * .045, z) for k, z in ((1, .034), (2, .026), (3, 0)) for d in (0, 30)], [[0, 1, 2], [1, 3, 4, 2], [3, 5, 6, 4]], W if i % 2 else RED, bev=0, wound=True, m=at(0, .945, .3) @ v.AXIS["y"])
    v.lathe((0, .945, .3), "y", [(.13, -.04), (.146, -.02), (.146, .004), (.13, .008)], W, seg=20, ends=False)
    # sugar
    for _ in range(200):
        y, a = r.uniform(-.9, .84), r.uniform(-20, 200)
        if .06 < y < .9 and 9 < a < 171: continue
        m = h.frame(y, a, r.uniform(-.004, .004)) @ rot("Z", r.uniform(0, 90)); s = r.uniform(.009, .019); v.add([(s, 0, 0), (0, s, 0), (-s, 0, 0), (0, -s, 0), (0, 0, s), (0, 0, -s)], [[0, 1, 4], [1, 2, 4], [2, 3, 4], [3, 0, 4]], ("#fffafc", .12, 0, .8), bev=0, m=m)
    for _ in range(520): v.shape("top", disc(r.uniform(-.7, .7), r.uniform(-1.5, .2), r.uniform(.003, .008), 6), "#ffd3e6")
    for _ in range(420): v.shape("side", disc(r.uniform(-1.5, .9), r.uniform(-.1, .95), r.uniform(.003, .008), 6), "#ffd3e6")
    # sugar-paste skirt
    h.band(-.62, .06, W, .02)
    for i in range(16): a = math.radians(i * 22.5 + 11); v.lathe((math.cos(a) * .62, -.0 + math.sin(a) * .76, -.10), "z", [(.05, -.05), (.10, -.02), (.10, .03), (.05, .06), (0, .065)], W if i % 2 else P, seg=10)
    # tail and its ringed fan
    t = Hull(v, [(-.86, .41, .28, .28), (-1.05, .44, .17, .18), (-1.3, .48, .11, .125), (-1.52, .5, .085, .1)], 16, 2); t.skin(M)
    for i in range(5): t.band(-.98 - i * .11, .05, W if i % 2 == 0 else P, .008)
    c, R = (0, -1.86, .52), .40
    for i in range(16):
        a0, a1 = math.radians(i * 22.5), math.radians(i * 22.5 + 22.7); prof = [(.86, -.12), (1.02, -.125), (1.10, -.06), (1.10, .06), (1.02, .125), (.86, .12), (.82, 0)]; verts = [(math.cos(a) * k * R, math.sin(a) * k * R, z + .0 * i) for a in (a0, (a0 + a1) / 2, a1) for k, z in prof]; k = len(prof)
        v.add(verts, [[q * k + j, q * k + (j + 1) % k, q * k + k + (j + 1) % k, q * k + k + j] for q in range(2) for j in range(k)], M if i % 2 else W, bev=0, m=at(*c) @ v.AXIS["x"])
    for a in (0, 120, 240): v.box((0, 0, 0), (.02, .05, R * .84), STEEL, m=at(c[0] - .075, c[1], c[2]) @ rot("X", a) @ at(0, 0, R * .43), bev=.006)
    v.rod((-.05, c[1], c[2]), "x", .07, .1, W, seg=14); tail_rotor(v, (.02, c[1], c[2]), .325, 7, [(1, P)], .11, hub=W, tip=1.5, r=.06, root=.05)
    v.slab([(-2.16, .88), (-1.86, .92), (-2.1, 1.2), (-2.28, 1.18)], -.026, .026, M, plane="yz", bev=.018); v.slab([(.04, -1.5), (.40, -1.62), (.46, -1.72), (.40, -1.80), (.04, -1.72)], .48, .52, M, mirror=True, bev=.014)
    # candy cane skids
    path = spline([(.5, -.55, -.42), (.5, .5, -.42), (.5, .72, -.36), (.5, .84, -.22), (.5, .80, -.08), (.5, .68, -.06)], 5); dense = []
    for a, b in zip(path, path[1:]): k = max(1, round((Vector(b) - Vector(a)).length / .05)); dense += [tuple(Vector(a).lerp(Vector(b), i / k)) for i in range(k)]
    for i in range(0, len(dense) - 1, 2): v.pipe(dense[i:i + 3], .042, W if i // 2 % 2 else RED, seg=7, sub=1, mirror=True)
    for y in (.36, -.36): v.pipe([(.5, y, -.42), (.47, y, -.28), (.40, y, -.14)], .03, STEEL, seg=7, mirror=True); v.lathe((.5, y, -.42), "y", [(.044, -.04), (.056, -.03), (.056, .03), (.044, .04)], CHROME, seg=10, mirror=True, ends=False)
    v.pipe([(0, -.5, .84), (0, -.62, .94), (0, -.76, .92), (0, -.86, .88)], .055, CHROME, seg=9, sub=3); stack(v, (0, -.93, .855), .08, .18, CHROME, mirror=False, tilt=14)
    v.lathe((0, -.02, .955), "z", [(.24, -.04), (.25, .0), (.2, .04), (.1, .07)], W, seg=20); mast(v, 1.0, 1.15, r=.05, cone=.1)
    main_rotor(v, 1.5, 3, [(.3, W), (.42, M), (.54, W), (.66, M), (.78, W), (1, M)], z=1.17, cap=None, chord=.25, droop=.11, tip=1.1)
    with v.on("rotor"):   # a lollipop for a hub cap
        for i in range(12):
            a0 = i * 30; pts = [(0, 0, .115)]
            for k in range(1, 5): pts += [(math.cos(math.radians(a0 + k * 16 + d)) * .04 * k, math.sin(math.radians(a0 + k * 16 + d)) * .04 * k, .115 - .0022 * k ** 2.2) for d in (0, 30)]
            pts += [(math.cos(math.radians(a0 + 64 + d)) * .16, math.sin(math.radians(a0 + 64 + d)) * .16, .05) for d in (0, 30)]; v.add(pts, [[0, 1, 2]] + [[k * 2 - 1, k * 2 + 1, k * 2 + 2, k * 2] for k in range(1, 5)], (W, M, P)[i % 3] if i % 3 != 2 else W, bev=0)
        v.lathe((0, 0, 0), "z", [(.155, .05), (.155, .035), (.1, .03)], W, seg=24, ends=False)
    lamp(v, (.24, .86, .08), .055, mirror=True, deep=.06); v.text("top", "5P", (0, -.42), .28, "#fff4f8"); v.text("side", "STICKY & CO", (-.24, .46), .094, "#fff4f8"); v.text("side", "EST. TUESDAY", (-.24, .345), .05, "#fff4f8"); v.text("side", "5", (-2.1, 1.05), .16, "#fff4f8")
    v.shape("side", [(-.0, .16), (-.62, .16), (-.62, .135), (-.0, .135)], "#fff4f8")
    return v


def canopy(v, rings, frame, bars, tub=.42):
    """Like Vehicle.cockpit, but with clear panes."""
    with v.on("clear"): v.loft(rings, PLASTIC, sub=3, bev=.02)
    v.loft([(y, w * .92, zb - .02, zb + (zt - zb) * tub * .5, .9, br) for y, w, zb, zt, tr, br in rings], FLOOR, sub=1, bev=0)
    for b in bars: v.arch(rings, b, .035, frame)
    y0, y1 = rings[-1][0], rings[0][0]; R = spline(rings, 12); near = lambda yy: min(R, key=lambda q: abs(q[0] - yy))
    v.pipe([(near(q)[1] * near(q)[5] * .99 + .006, q, near(q)[2] + .02) for q in (y0 + (y1 - y0) * t for t in (0, .15, .3, .5, .7, .85, 1))], .018, frame, seg=6, sub=2, mirror=True)


def nightshift():
    """Quiet and sharp: a night bird with the moon on its tail."""
    v = Vehicle("nightshift", 47); v.glow = "#fff0b0"; v.chip = ("#4a3a86", "#a99ad6", .6); N, V_, MOON = paint("#2a1c5c", .3, .25), paint("#7d4dff", .26, .04), paint("#f4d978", .35, .2)
    v.loft([(1.62, .04, .12, .2, .7, .7), (1.32, .17, .02, .33, .55, .6), (.85, .31, -.08, .50, .5, .6), (.2, .43, -.12, .76, .42, .6), (-.4, .43, -.1, .80, .42, .6), (-.9, .3, .06, .74, .45, .6), (-1.35, .15, .3, .66, .5, .6), (-1.95, .07, .44, .60, .6, .7)], N, sub=2, bev=.02)
    rings = [(1.2, .1, .27, .37, .6, 1), (.95, .19, .32, .60, .5, 1), (.6, .24, .42, .84, .5, 1), (.25, .22, .54, .90, .52, 1), (-.02, .14, .64, .86, .6, 1)]
    v.loft([(1.22, .13, .2, .33, .8, 1), (.95, .225, .26, .44, .85, 1), (.6, .285, .36, .55, .85, 1), (.2, .27, .5, .68, .85, 1)], V_, sub=2, bev=.014); canopy(v, rings, V_, (.86, .30)); v.loft([(.32, .23, .5, .9, .52, 1), (.0, .2, .6, .95, .5, 1), (-.5, .16, .66, .93, .5, 1), (-1.0, .07, .62, .8, .6, 1)], V_, sub=2)
    H = (0, .56, .66); pilot(v, H, paint("#4d7fd0", .6, 0), .115, MOON, belt=False)
    # nightcap with a bobble
    v.lathe(H, "z", [(.113, .02), (.124, .035), (.124, .06), (.112, .075)], ("#f3efe6", .9, 0, 0), seg=14, ends=False); pts = [(0, .56, .72, .108), (0, .545, .765, .085), (.02, .50, .79, .055), (.05, .45, .78, .034), (.07, .42, .74, .02)]
    for i, (a, b) in enumerate(zip(pts, pts[1:])): m, n = aim(a[:3], b[:3]); v.lathe((0, 0, 0), "z", [(a[3], -.004), (b[3], n + .004)], RED if i % 2 else ("#f3efe6", .9, 0, 0), seg=12, m=m)
    v.lathe((.075, .41, .72), "z", [(.0, -.03), (.03, 0), (0, .03)], ("#f3efe6", .9, 0, 0), seg=8); dash(v, .88, .42, .26, GUN, 2)
    # bright shoulders, stub wings with pods
    v.loft([(.42, .07, .34, .5, .6, .9), (.2, .15, .3, .64, .55, .9), (-.5, .16, .28, .68, .55, .9), (-.85, .1, .34, .6, .7, .9)], V_, x=.36, mirror=True, sub=2)
    v.box((.36, .435, .43), (.12, .04, .12), PLASTIC, mirror=True, bev=.02)
    for i in range(3): v.box((.36, .455, .395 + i * .035), (.1, .012, .009), STEEL, mirror=True, bev=0)
    v.vent((.37, -.3, .682), .15, .34, 6); stack(v, (.36, -.93, .47), .1, .22)
    m = v.wing([(.4, .2), (.56, .14), (1.02, -.28), (1.02, -.5), (.4, -.42)], .3, .06, V_, tilt=-10, pivot=.4, bev=.024, seg=2); v.slab([(.98, -.24), (1.06, -.28), (1.06, -.56), (.98, -.52)], -.04, .05, N, m=m, mirror=True)
    v.lathe((.80, -.26, .13), "y", [(0, .36), (.03, .33), (.06, .2), (.065, 0), (.062, -.2), (.04, -.26), (0, -.27)], N, seg=14, mirror=True)
    with v.on("glow"): v.lathe((.80, -.26, .13), "y", [(.0305, .33), (.018, .352), (0, .364)], GUN, seg=10, mirror=True); v.slab([(.6, .02), (.98, -.33), (.98, -.355), (.6, -.01)], .031, .036, GUN, m=m, mirror=True, bev=0)
    # wheels tucked away behind half-open doors
    for x, y in ((.24, -.3), (0, .92)):
        v.box((x, y, -.09), (.17, .36, .05), SOOT, mirror=x > 0, bev=.01); v.lathe((x, y, -.075), "x", [(.05, -.045), (.10, -.05), (.115, -.025), (.115, .025), (.10, .05), (.05, .045)], RUBBERY, seg=16, mirror=x > 0); v.lathe((x, y, -.075), "x", [(.055, -.04), (.055, .048), (0, .055)], MOON, seg=10, mirror=x > 0)
        for s in (-1, 1): v.box((x + s * .115, y, -.13), (.016, .34, .1), V_, r=("Y", -s * 24), mirror=x > 0, bev=.005)
    # searchlight on a ball
    v.lathe((0, 1.2, -.05), "z", [(.05, .07), (.075, .03), (.075, .0)], GUN, seg=12); v.lathe((0, 1.2, -.1), "x", [(0, -.085), (.06, -.06), (.088, 0), (.06, .06), (0, .085)], N, seg=16); lamp(v, (0, 1.27, -.115), .08, deep=.09)
    # two leaning fins and a tail rotor between
    f = at(.05, 0, .54) @ rot("Y", 32); v.slab([(-1.55, .0), (-1.84, .0), (-2.22, .62), (-2.24, .72), (-2.04, .70)], -.026, .026, V_, plane="yz", m=f, mirror=True, bev=.02, seg=2); v.slab([(-1.95, .24), (-1.84, .0), (-1.92, .0), (-2.3, .62), (-2.24, .72)], -.032, .032, N, plane="yz", m=f, mirror=True, bev=.012)
    cres = lambda R, a0=50, a1=310, n=12: [(math.cos(math.radians(a0 + (a1 - a0) * i / n)) * R, math.sin(math.radians(a0 + (a1 - a0) * i / n)) * R) for i in range(n + 1)] + [(math.cos(math.radians(a1 + (a0 - a1) * i / n)) * R * .82 + R * .36, math.sin(math.radians(a1 + (a0 - a1) * i / n)) * R * .80) for i in range(1, n)]
    v.slab([(-1.92 + a, .40 + b) for a, b in cres(.105)], .024, .036, MOON, plane="yz", m=f, mirror=True, bev=0); v.slab([(-1.92 + a, .40 + b) for a, b in cres(.105)], -.036, -.024, MOON, plane="yz", m=f, mirror=True, bev=0)
    v.rod((-.07, -1.88, .52), "x", .045, .1, GUN); tail_rotor(v, (-.14, -1.88, .52), .33, 4, [(.8, N), (1, MOON)], .09); v.slab([(-1.95, .47), (-1.7, .44), (-1.95, .2), (-2.1, .22)], -.02, .02, V_, plane="yz", bev=.014)
    mast(v, .93, 1.08, -.05, .05, .15, V_); main_rotor(v, 1.55, 4, [(.8, V_), (.9, N), (1, MOON)], y=-.05, z=1.1, cap=MOON, chord=.17, droop=.1, sweep=.12)
    # moon and stars
    for x, y, q in ((.37, .0, .055), (.33, -.55, .045), (.42, -.62, .03), (.40, .16, .03), (.72, -.12, .06), (.9, -.36, .045), (.62, -.3, .04)): v.shape("top", star(x, y, q), "#f4d978", True)
    v.shape("top", [(a + .0, b + 1.38) for a, b in cres(.055)], "#f4d978"); v.shape("side", [(1.62, .02), (1.62, .18), (.8, .16), (.3, .24), (-.4, .22), (-1.2, .40), (-1.95, .55), (-1.95, .5), (-1.2, .33), (-.4, .14), (.3, .16), (.8, .08)], "#7d4dff")
    for y, z, q in ((1.12, .23, .04), (-1.1, .56, .05), (-1.32, .52, .035), (-1.5, .54, .028)): v.shape("side", star(y, z, q), "#f4d978")
    v.text("side", "OWL & DAUGHTERS", (-.16, .46), .08, "#f4d978"); v.text("top", "3AM", (0, -.42), .13, "#f4d978"); v.text("side", "3AM", (.42, .06), .13, "#f4d978")
    v.panels("top", 0, .9, -1.2, 1.4, .24); v.panels("side", -1.8, 1.5, -.1, .9, .24)
    return v


def gear(v, R, n, w, mat, hub=STEEL, holes=5, M=None):
    M = M or Matrix(); pts = []
    for i in range(n):
        a = 360 / n
        for t, k in ((0, .84), (.22, .86), (.34, 1), (.62, 1), (.74, .86)): q = math.radians((i + t) * a); pts.append((math.cos(q) * R * k, math.sin(q) * R * k))
    inner = [(math.cos(2 * math.pi * i / len(pts)) * R * .66, math.sin(2 * math.pi * i / len(pts)) * R * .66) for i in range(len(pts))]; k = len(pts)
    verts = [(x, y, z) for z in (-w / 2, w / 2) for ps in (pts, inner) for x, y in ps]; faces = []
    for i in range(k): j = (i + 1) % k; faces += [[2 * k + i, 2 * k + j, 3 * k + j, 3 * k + i], [i, k + i, k + j, j], [i, j, 2 * k + j, 2 * k + i], [k + i, 3 * k + i, 3 * k + j, k + j]]
    v.add(verts, faces, mat, bev=0, m=M)
    for i in range(holes): v.box((R * .4, 0, 0), (R * .6, R * .13, w * .7), mat, m=M @ rot("Z", i * 360 / holes), bev=.004)
    v.lathe((0, 0, 0), "z", [(R * .22, -w * .8), (R * .22, w * .8), (R * .12, w * .9), (0, w * .9)], hub, seg=10, m=M)


def clockwork():
    """Tin and brass from a grandfather's shelf, still wound up."""
    v = Vehicle("clockwork", 48); v.glow = "#ffd890"; v.chip = ("#8d8f92", "#c9ccd0", 1)
    B, C, R, DB = paint("#d6993f", .24, .72), paint("#f0e4c6", .3, 0), paint("#b8341f", .3, .1), ("#8a5a22", .32, 1, 0)
    h = Hull(v, [(1.18, .34, .08, .08), (1.12, .345, .2, .2), (.98, .35, .34, .34), (.76, .36, .455, .455), (.5, .37, .51, .51), (.2, .375, .525, .525), (-.16, .375, .525, .525), (-.5, .375, .49, .49), (-.76, .375, .38, .38), (-.92, .375, .24, .24), (-.99, .375, .12, .12)], 28, 2)
    h.skin(lambda y, a: "clear" if .2 < y < .98 and 13 < a < 167 else C if (-.5 < y < .2 and (a < 51 or 129 < a < 231 or a > 309)) else R if y > 1.03 or -.7 < y < -.6 else B, lining=(-.1, 1.1))
    for a in (12.86, 167.14): h.seam(a, .98, .2, DB, .022, .004)
    for y in (.98, .2): h.hoop(y, DB, .024, 12.86, 167.14, .004)
    for a in (51.4, 128.6): h.seam(a, .98, .2, B, .02, .004)
    h.hoop(.62, B, .018, 12.86, 167.14, .004)
    for y in (.2, -.5): h.band(y, .06, DB, .012); h.rivets([(y, a) for a in range(0, 360, 15)], .013, BRASS)
    for a in (51.4, 128.6, 231.4, 308.6): h.seam(a, .18, -.48, DB, .012, .003); h.rivets([(.1 - i * .1, a + (5 if a in (51.4, 231.4) else -5)) for i in range(6)], .010, BRASS)
    h.rivets([(-.74, a) for a in range(0, 360, 24)], .011, BRASS); h.rivets([(1.02, a) for a in range(0, 360, 30)], .011, BRASS)
    v.lathe((0, 1.16, .34), "y", [(.09, -.03), (.095, .02), (.06, .05), (.03, .07), (.035, .1), (0, .12)], BRASS, seg=14)
    H = (0, .5, .56); pilot(v, H, paint("#23406b", .5, .1), .165, R); LE = ("#6b3f1f", .55, 0, .3); helmet(v, H, .165, LE); goggles(v, H, .165, LE, BRASS, .42)
    v.pipe([(-.07, .665, .505), (-.03, .68, .515), (0, .675, .50), (.03, .68, .515), (.07, .665, .505)], .014, HAIR, seg=5, sub=2); dash(v, .84, .2, .42, DB)
    # the key turns as the spring runs down
    v.lathe((0, -.96, .375), "-y", [(.15, -.03), (.15, .02), (.09, .05), (.06, .06)], BRASS, seg=16); K = (0, -1.28, .375); v.turning.append(("gear_z_9", "key", K, 1))
    with v.on("key"):
        v.rod((0, .12, 0), "y", .04, .36, STEEL, seg=12); v.box((0, -.03, 0), (.22, .07, .13), B, bev=.02, seg=2)
        for s in (-1, 1):
            for i in range(12): a = math.radians(i * 30); verts = []; ring_bit(v, (0, 0, 0), .165, .055, i * 30, i * 30 + 30.5, B, "y", 8, 1, .62, at(s * .27, -.03, 0) @ Matrix.Diagonal((1.0, 1, 1.14, 1)))
        v.lathe((0, -.08, 0), "-y", [(.04, -.02), (.035, .02), (0, .03)], R, seg=10)
    # swan-necked tail beneath it
    path = spline([(0, -.45, -.06, .085), (0, -.9, -.13, .078), (0, -1.35, -.12, .07), (0, -1.7, .06, .062), (0, -1.9, .36, .056), (0, -2.06, .66, .05)], 4); verts, seg = [], 12
    for i, p in enumerate(path): a, b = path[max(0, i - 1)], path[min(len(path) - 1, i + 1)]; d = (Vector(b[:3]) - Vector(a[:3])).normalized(); u = Vector((1, 0, 0)); w = u.cross(d); verts += [tuple(Vector(p[:3]) + (u * math.cos(q) + w * math.sin(q)) * p[3]) for q in (2 * math.pi * j / seg for j in range(seg))]
    v.add(verts, [[i * seg + j, i * seg + (j + 1) % seg, i * seg + seg + (j + 1) % seg, i * seg + seg + j] for i in range(len(path) - 1) for j in range(seg)], B, bev=0)
    for i in (4, 8, 12, 16):
        m, _ = aim(path[i - 1][:3], path[i + 1 if i + 1 < len(path) else i][:3]); r = path[i][3]; v.lathe((0, 0, (Vector(path[i][:3]) - Vector(path[i - 1][:3])).length), "z", [(r * .98, -.03), (r * 1.2, -.025), (r * 1.2, .025), (r * .98, .03)], C if i % 8 else DB, seg=14, m=m, ends=False)
    v.slab(spline([(-1.9, .5), (-1.84, .78), (-1.94, 1.04), (-2.14, 1.12), (-2.32, 1.02), (-2.34, .78), (-2.2, .58)], 3), -.024, .024, C, plane="yz", bev=.014); v.slab(disc(-2.09, .82, .135, 20), -.03, .03, B, plane="yz", bev=.006)
    v.slab([(.05, -1.72), (.36, -1.78), (.46, -1.88), (.36, -1.98), (.05, -1.94)], .28, .315, C, mirror=True, bev=.012); v.slab([(.34, -1.775), (.47, -1.88), (.34, -1.985)], .276, .32, R, mirror=True, bev=.008)
    v.rod((.08, -2.09, .82), "x", .05, .12, DB, seg=12); tail_rotor(v, (.16, -2.09, .82), .33, 4, [(.72, C), (1, R)], .1, hub=BRASS)
    # works on show behind the mast
    X = v.AXIS["x"]
    for name, part, c, q, n, mat in (("gear_x_20", "g1", (.02, -.34, .99), .235, 16, B), ("gear_x_back_34", "g2", (.02, -.02, .945), .135, 9, STEEL)):
        v.turning.append((name, part, c, 1))
        with v.on(part): gear(v, q, n, .06, mat, DB, M=X)
    v.turning.append(("gear_x_back_20", "g1", (-.16, -.44, .93), .74)); v.box((0, -.28, .86), (.44, .62, .08), DB, bev=.02, seg=2)
    for x in (-.075, .11): v.slab([(-.56, .86), (.06, .86), (.02, .96), (-.30, 1.03), (-.40, 1.03)], x - .012, x + .012, BRASS, plane="yz", bev=.004)
    for y, z in ((-.34, .99), (-.02, .945)): v.rod((.0, y, z), "x", .022, .3, STEEL, seg=8)
    v.lathe((0, .13, 1.0), "z", [(.12, -.12), (.12, -.05), (.07, .0), (.05, .02)], B, seg=16)   # the mast stands a little ahead of the works
    mast(v, .95, 1.14, .13, .05, .12, B); main_rotor(v, 1.52, 4, [(.12, DB), (.72, C), (.84, R), (1, C)], y=.13, z=1.17, hub=B, cap=None, chord=.19, droop=.11, tip=1.12)
    with v.on("rotor"): v.lathe((0, 0, .07), "z", [(.09, 0), (.095, .02), (.05, .05), (.03, .07), (.05, .1), (.055, .125), (.035, .16), (0, .175)], BRASS, seg=14)
    skids(v, .46, -.5, .62, -.42, B, .034, cross=((.42, .34, -.04), (-.32, .34, -.04)), tip=R, strut=DB, curl=.26)
    v.pipe([(.40, -.36, .66), (.47, -.5, .66), (.42, -.72, .62), (.36, -.84, .6)], .032, COPPER, seg=8, sub=2, mirror=True); stack(v, (.36, -.91, .6), .058, .14, shell=BRASS)
    lamp(v, (.36, .98, .06), .075, BRASS, mirror=True); v.pipe([(.36, .92, .06), (.3, .82, .08)], .02, DB, mirror=True)
    # printed tin
    v.text("side", "WIND & SONS", (-.15, .52), .076, "#8f2413"); v.text("side", "40", (-.15, .30), .24, "#8f2413"); v.text("side", "TIN AIR", (-.15, .13), .06, "#23406b")
    for z in (.64, .055): v.shape("side", [(.16, z), (-.46, z), (-.46, z - .012), (.16, z - .012)], "#8f2413")
    v.panels("side", -.46, .16, -.1, .0, .3)
    return v


VEHICLES = [bumble, redladder, minnow, dragonfly, doublewhisk, gumdrop, nightshift, clockwork]
FLYERS = {f.__name__ for f in VEHICLES}
