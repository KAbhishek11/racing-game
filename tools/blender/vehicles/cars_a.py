"""Mud Pup, Noodle Rod and Star Hopper."""
from __main__ import *

LIME, AQUA, SHELL = paint("#6cc01e", metal=0), paint("#13c9b8"), paint("#efe7d6", rough=.3, metal=0)
GOLD, FOIL = ("#f0b43a", .2, 1, 0), ("#d0932a", .34, 1, 0)
NOODLE = ("#f3cf6a", .4, 0, .3)
MUD, DARKMUD, LENS = ("#7a5632", .93, 0, 0), ("#55391f", .95, 0, 0), ("#f6efd8", .12, 0, .8)
CELL = ("#13264f", .16, .5, .8)


class Car(Vehicle):
    """The same kit with fewer triangles in the small parts, and a body that can sit higher."""
    lift, plain = 0, False

    def add(self, verts, faces, mat, bev=.018, seg=2, m=None, **k):
        if self.lift: m = at(0, 0, self.lift) @ (m or Matrix())
        super().add(verts, faces, mat, bev=0 if self.plain or bev < .013 else bev, seg=1 if bev < .022 else seg, m=m, **k)

    def cockpit(self, *a, **k): self.plain = True; super().cockpit(*a, **k); self.plain = False   # small and behind dark glass: no rounded edges

    def bolts(self, pts, r=.017, m=None, mirror=True, axis="z"):
        for p in pts: self.lathe(p, axis, [(r * 1.4, 0), (r, r * .8), (0, r * .7)], STEEL, seg=6, m=m, mirror=mirror, ends=False)

    def shock(self, a, b, r, color, mirror=True, coils=3):
        a, b = Vector(a), Vector(b); d = b - a; L = d.length; m = Matrix.Translation(a) @ d.to_track_quat("Z", "Y").to_matrix().to_4x4(); prof = [(r * .45, 0)]
        for i in range(coils): t = .16 + (i + .5) * .68 / coils; prof += [(r * .55, L * (t - .34 / coils)), (r, L * t)]
        self.lathe((0, 0, 0), "z", prof + [(r * .5, L * .84), (r * .45, L)], color, seg=6, m=m, mirror=mirror, ends=False)

    def nozzle(self, c, r, length, shell=STEEL, mirror=True, seg=14):
        L = length / 2; deep = -L * .55; go = lambda prof, mat, n=seg, **k: self.lathe(c, "-y", prof, mat, seg=n, mirror=mirror, ends=False, **k)
        go([(r * .7, -L), (r * .87, -L * .82), (r * .9, L * .2), (r, L * .96)], shell); go([(r, L * .96), (r * 1.06, L * 1.02), (r * 1.06, L * 1.24), (r * .9, L * 1.28)], COPPER)
        go([(r * .9, L * 1.28), (r * .62, deep), (0, deep)], SOOT, wound=True); go([(r * .26, deep), (0, L * .75)], GUN, 8)
        with self.on("glow"): go([(r * .6, deep + .012), (r * .27, deep + .02)], STEEL, wound=True)

    def wheels(self, xf, yf, rf, wf, xr, yr, rr, wr, hub, body=.4, spokes=5, spring=RED, front=None, seg=24):
        """front: half width of the body at the front axle, where it differs from the back."""
        self.hub, self.rr, self.wr = hub, rr, wr; r, w = rr, wr; h = w / 2; c = tuple(WHEEL_AT); q = lambda *p: [(a * r, b * h) for a, b in p]
        with self.on("wheel"):
            self.lathe(c, "x", q((.70, -.86), (.80, -.98), (.985, -.62), (.995, 0), (.985, .62), (.80, .98), (.70, .86)), ("tyre",) + RUBBER, seg=seg, ends=False)
            self.lathe(c, "x", q((.66, -.6), (.71, -.9), (.71, .84), (.73, .92), (.68, .95), (.64, .82), (.58, .02)), hub, seg=seg, ends=False)
            self.lathe(c, "x", q((0, -.7), (.70, -.6)), PLASTIC, seg=10, ends=False, wound=True); self.lathe(c, "x", q((.60, .04), (0, .04)), PLASTIC, seg=14, ends=False, wound=True)
            for i in range(spokes):
                for s in (-1, 1): self.box((h * .52, s * r * .07, r * .42), (h * .34, r * .075, r * .54), hub, r=("X", s * 9), m=Matrix.Translation(WHEEL_AT) @ rot("X", i * 360 / spokes), bev=0)
            self.lathe(c, "x", q((.21, .1), (.21, .66), (.09, .8), (.07, .97), (0, 1.0)), GUN, seg=8, ends=False)
        for key, x, y, R, W in (("fl", -xf, yf, rf, wf), ("fr", xf, yf, rf, wf), ("rl", -xr, yr, rr, wr), ("rr", xr, yr, rr, wr)): self.nodes.append((key, (x, y, R), x < 0, (W / wr, R / rr, R / rr)))
        for x, y, R, W, b in ((xf, yf, rf, wf, front or body), (xr, yr, rr, wr, body)): self.axle(x, y, R, W, b, spring)

    def axle(self, x, y, R, W, b, spring):
        i = x - W / 2 - .035; d = min(.2, R * .5)
        self.lathe((i, y, R), "x", [(0, -.025), (R * .42, -.025), (R * .42, .025), (0, .025)], STEEL, seg=11, mirror=True); self.box((i - .03, y, R), (.05, .1, R * .7), GUN, bev=0, mirror=True)
        for s in (-1, 1):
            self.pipe([(i - .02, y, R + R * .3), (b * .8, y + s * d, R + R * .22)], .02, STEEL, seg=5, mirror=True); self.pipe([(i - .02, y, R - R * .3), (b * .8, y + s * d, R - R * .28)], .023, GUN, seg=5, mirror=True)
        if spring: self.shock((i - .05, y + .03, R - R * .2), (b * .72, y - .02, R + R * .36), .045, spring)
        self.pipe([(.0, y, R), (x * .95, y, R)], .028, STEEL, seg=5, mirror=True)


def star(x, y, r, turn=90, points=5, inner=.45):
    k = lambda i: (math.radians(turn + i * 180 / points), r * (inner if i % 2 else 1))
    return [(x + math.cos(a) * q, y + math.sin(a) * q) for a, q in map(k, range(points * 2))]


def disc(x, y, r, n=14, sy=1): return [(x + math.cos(i / n * 2 * math.pi) * r, y + math.sin(i / n * 2 * math.pi) * r * sy) for i in range(n)]


def stripe(v, view, pts, w, color, mirror=False):
    """A painted line of even width, drawn in short pieces."""
    pts = spline(pts, 5); a, b = [], []
    for i, p in enumerate(pts):
        q, r = pts[max(0, i - 1)], pts[min(len(pts) - 1, i + 1)]; d = Vector((r[0] - q[0], r[1] - q[1])).normalized()
        a.append((p[0] - d.y * w / 2, p[1] + d.x * w / 2)); b.append((p[0] + d.y * w / 2, p[1] - d.x * w / 2))
    for i in range(len(a) - 1): v.shape(view, [a[i], a[i + 1], b[i + 1], b[i]], color, mirror)


def knobs(v, n, r, w, size):
    """Chunky blocks round the tyre, in two staggered rows."""
    with v.on("wheel"):
        for i in range(n):
            for s in (-1, 1):
                m = Matrix.Translation(WHEEL_AT) @ rot("X", (i + (s > 0) * .5) * 360 / n)
                v.box((s * w * .255, 0, r * .98), (w * .46, size, r * .13), ("tyre",) + RUBBER, r=("Z", s * 12), m=m, bev=0)


def lamp(v, c, r, mirror=True):
    v.lathe(c, "y", [(0, -r * .9), (r * .95, -r * .45), (r, r * .3), (r * .86, r * .3)], CHROME, seg=11, mirror=mirror, ends=False)
    v.lathe(c, "y", [(r * .86, r * .3), (0, r * .5)], LENS, seg=11, mirror=mirror, ends=False, wound=True)


# ----------------------------------------------------------------
def mudpup():
    """Stubby monster truck: a lime puppy on four fat tyres."""
    v = Car("mudpup", 21); v.glow = "#ffb52e"; up = v.lift = .11
    # ladder frame and the muddy skirt
    for y in (.95, -1.0): v.box((0, y, .54), (.7, .09, .08), GUN, bev=0)
    v.box((.3, 0, .55), (.09, 2.45, .1), PLASTIC, bev=0, mirror=True)
    v.loft([(1.2, .37, .62, .76, .97, .92), (.75, .38, .61, .77, .97, .92), (.3, .41, .60, .78, .97, .92), (.1, .5, .60, .78, .97, .92), (-.5, .5, .60, .78, .97, .92), (-1.24, .42, .64, .78, .97, .92)], MUD, sub=1, bev=.02)
    v.box((0, .62, .5), (.3, .34, .22), GUN); v.lathe((0, -.6, .46), "z", [(0, -.16), (.15, -.1), (.15, .1), (0, .16)], GUN, seg=10)
    # hood with a snub nose, cab, open bed
    v.loft([(1.34, .36, .80, 1.0, .8, .95), (1.18, .46, .75, 1.09, .8, .86), (.72, .5, .75, 1.14, .82, .8), (.3, .5, .75, 1.17, .85, .84)], LIME, sub=1)
    v.loft([(.36, .5, .75, 1.13, .9, .95), (-.36, .52, .75, 1.13, .9, .95)], LIME, sub=1)
    v.cockpit([(.5, .33, 1.08, 1.17, .85, 1), (.22, .41, 1.08, 1.48, .74, 1), (-.24, .41, 1.08, 1.52, .76, 1), (-.4, .40, 1.08, 1.46, .8, 1)], LIME, (.4, .2, -.36), ORANGE, .42, 1.2)
    v.slab([(-.33, -.4), (.33, -.4), (.32, .22), (-.32, .22)], 1.5, 1.57, SHELL, bev=.03)
    v.slab([(-1.3, .76), (-.38, .76), (-.38, 1.15), (-1.22, 1.13), (-1.32, 1.08)], .40, .52, LIME, plane="yz", mirror=True, bev=.021); v.slab([(-.42, -1.32), (.42, -1.32), (.42, -1.22), (-.42, -1.22)], .76, 1.11, LIME, bev=.021)
    v.box((0, -.82, .8), (.84, .84, .05), PLASTIC, bev=0); v.box((0, -.82, .9), (.5, .52, .12), DARKMUD)
    # muzzle, nose and red tow hook: it has a face, but every part of it is a truck part
    v.loft([(1.52, .2, .76, .93, .8, .9), (1.42, .29, .70, 1.0, .8, .9), (1.24, .34, .68, 1.03, .85, .9)], SHELL, sub=1, bev=.035); v.lathe((0, 1.5, .95), "y", [(.10, -.06), (.105, 0), (.07, .05), (0, .06)], BLACK, seg=14, ends=False)
    v.pipe([(.30, 1.32, .58), (.44, 1.5, .62), (.44, 1.52, .86)], .035, CHROME, mirror=True, seg=6, sub=2); v.pipe([(-.46, 1.5, .62), (-.3, 1.58, .6), (.3, 1.58, .6), (.46, 1.5, .62)], .04, CHROME, seg=6, sub=2); v.box((0, 1.6, .6), (.12, .1, .12), RED)
    lamp(v, (.4, 1.32, .92), .085)
    # floppy ears of black rubber, on hinges at the roof edge: they show from behind too
    m = at(.31, -.02, 1.55) @ rot("Z", -6) @ rot("Y", 30)
    v.slab([(-.02, .13), (.2, .21), (.47, .18), (.56, 0), (.42, -.17), (-.02, -.11)], -.03, .03, ("#17171a", .9, 0, 0), m=m, mirror=True, bev=.026)
    v.box((.02, 0, .035), (.06, .26, .03), GUN, m=m, mirror=True, bev=0)
    # roll cage, lamps on the hoop, spare tyre in the bed
    v.pipe([(-.46, -.52, .85), (-.45, -.52, 1.42), (-.34, -.52, 1.6), (.34, -.52, 1.6), (.45, -.52, 1.42), (.46, -.52, .85)], .036, CHROME, sub=2, seg=7)
    v.pipe([(.4, -.52, 1.52), (.42, -.9, 1.36), (.44, -1.22, 1.08)], .03, CHROME, mirror=True, seg=6, sub=2); v.pipe([(-.42, -.88, 1.37), (.42, -.88, 1.37)], .027, CHROME, seg=6)
    for x in (.11, .30): v.lathe((x, -.49, 1.69), "y", [(0, -.08), (.075, -.045), (.088, .04), (.075, .04), (0, .055)], BLACK, seg=11, mirror=True, ends=False); v.lathe((x, -.49, 1.69), "y", [(.072, .045), (0, .06)], LENS, seg=11, mirror=True, ends=False, wound=True)
    m = at(0, -1.0, 1.02) @ rot("X", 24); v.lathe((0, 0, 0), "z", [(.16, -.08), (.29, -.09), (.31, 0), (.28, .09), (.16, .08)], RUBBER, seg=18, m=m, ends=False); v.lathe((0, 0, 0), "z", [(.17, .06), (.08, .03), (.06, .08), (0, .08)], SHELL, seg=12, m=m, ends=False)
    # stacks, exhausts, and a tail with a white tip
    v.pipe([(.4, -.44, .80), (.55, -.45, .95), (.55, -.45, 1.22), (.58, -.52, 1.33)], .042, CHROME, mirror=True, sub=2, seg=7)
    v.nozzle((.2, -1.32, .64), .09, .28, seg=11); v.pipe([(0, -1.26, 1.08), (0, -1.45, 1.13), (.01, -1.57, 1.28), (.04, -1.56, 1.45)], .04, BLACK, seg=7, sub=2); v.lathe((.045, -1.545, 1.50), "z", [(.038, -.06), (.055, 0), (.04, .07), (0, .12)], SHELL, seg=9)
    # tailgate: lamps, a bone, and mud that flew up
    back = lambda poly, y, t, mat, **k: v.slab(poly, -t, t, mat, m=at(0, y, 0) @ rot("X", 90), **k)
    v.box((.335, -1.33, 1.02), (.1, .03, .1), RED, mirror=True, bev=0)
    bone = [(.13, .028)] + [(.165 + .045 * math.cos(a), .036 + .04 * math.sin(a)) for a in (2.4, 1.4, .4, -.6)]; bone += [(x, -z) for x, z in bone[::-1]]
    back([(x, 1.02 + z) for x, z in bone] + [(-x, 1.02 + z) for x, z in bone[::-1]], -1.33, .014, SHELL, bev=0)
    back([(-.42, .755), (.42, .755)] + [(x, .80 + v.rnd.random() ** 2 * .15) for x in np.linspace(.415, -.415, 17)], -1.325, .008, MUD, bev=0)
    v.box((0, -1.40, .5), (.62, .06, .1), PLASTIC)
    # short arches, high over the tyres
    for y in (.8, -.8): v.fender(.73, y, .56, .38, 34, 146, LIME, .055, 4); v.pipe([(.45, y, .92), (.62, y, 1.05)], .03, GUN, mirror=True, seg=5)
    # steps, scoop, bolts
    v.pipe([(.5, .22, .66), (.6, .2, .54), (.6, -.2, .54), (.5, -.22, .66)], .028, CHROME, mirror=True, seg=5, sub=2); v.box((0, .72, 1.18), (.34, .32, .1), BLACK, bev=.03); v.vent((0, .72, 1.232), .24, .22, 4, mirror=False)
    v.bolts([(.38, 1.05, 1.09), (.4, .42, 1.15), (.46, -.62, 1.145), (.46, -1.1, 1.13)], r=.022)
    v.lift = 0; v.wheels(.75, .80, .50, .42, .75, -.80, .50, .42, ORANGE, body=.42, spokes=6, spring=None, seg=22); knobs(v, 15, .5, .42, .11)
    for y in (.8, -.8):   # long springs, standing proud on both sides of each axle
        for s in (-.17, .17): v.shock((.50, y + s, .44), (.40, y + s * .8, .98), .062, YELLOW)
    # paint: a paw on the hood and doors, mud thrown up from below
    def paw(view, x, y, r, c):
        v.shape(view, disc(x, y, r, sy=.82), c)
        for a, b in ((-1.15, .75), (-.42, 1.3), (.42, 1.3), (1.15, .75)): v.shape(view, disc(x + a * r, y + b * r, r * .42), c)
    paw("top", 0, .98, .085, "#efe7d6"); paw("side", 0, 1.05, .07, "#17161a")
    v.shape("top", [(-.5, .44), (.5, .44), (.5, .36), (-.5, .36)], INK); v.text("top", "PUP", (0, -.09), .25, "#3f8f10"); v.text("side", "WET DOG", (-.84, 1.12), .12, "#efe7d6")
    for i in range(60): v.shape("side", disc(v.rnd.uniform(-1.35, 1.4), .84 + v.rnd.random() ** 2 * .3, v.rnd.uniform(.008, .04), 8, v.rnd.uniform(.7, 1.5)), "#7a5632")
    v.shape("side", [(-1.4, .8)] + [(x, .86 + v.rnd.uniform(.015, .12)) for x in np.linspace(-1.4, 1.4, 34)] + [(1.4, .8)], "#6e4c2b")
    for i in range(34): y = v.rnd.choice((.8, -.8)) + v.rnd.uniform(-.42, .42); v.shape("top", disc(v.rnd.uniform(.58, .92), y, v.rnd.uniform(.008, .035), 8), "#7a5632", True)
    v.panels("top", 0, .52, -1.2, 1.25, .24); v.panels("side", -1.3, 1.3, .9, 1.24, .24)
    return v


# ----------------------------------------------------------------
def noodle():
    """Long thin nose, tiny front wheels, huge back ones, and an engine too big for any of it."""
    v = Car("noodle", 22); v.glow = "#ffc21f"
    v.loft([(1.98, .07, .25, .36, .8, .85), (1.5, .13, .23, .46, .75, .85), (.95, .19, .22, .56, .75, .88), (.66, .22, .22, .60, .78, .9)], AQUA, sub=2)
    v.box((0, 1.98, .305), (.1, .05, .08), GUN, bev=.02); v.box((0, .3, .27), (.42, .95, .12), GUN, bev=.02); v.box((.19, .22, .33), (.05, 1.1, .1), AQUA, mirror=True, bev=.015)
    # radiator shell behind the nose
    v.slab([(-.22, .22), (.22, .22), (.25, .62), (.15, .74), (-.15, .74), (-.25, .62)], -.045, .045, CHROME, m=at(0, .68, 0) @ rot("X", 90), bev=.03, seg=2)
    # the engine: copper block, fins, blower and scoop, four pipes a side
    v.box((0, .22, .52), (.38, .72, .36), COPPER, bev=.03, seg=2)
    for i in range(8): v.box((0, -.1 + i * .092, .55), (.46, .03, .3), ("#c8713f", .26, 1, 0), bev=0)
    for s in (-1, 1): v.box((s * .19, .22, .74), (.2, .74, .15), CREAM, r=("Y", s * 30), bev=.03, seg=2)
    v.box((0, .22, .86), (.26, .6, .16), STEEL, bev=.03, seg=2)
    for i in range(6): v.box((0, -.02 + i * .096, .87), (.3, .03, .14), GUN, bev=0)
    v.rod((0, .58, .84), "y", .11, .05, GUN, seg=14, bev=0); v.rod((0, .60, .42), "y", .13, .05, GUN, seg=14, bev=0); v.pipe([(.105, .6, .84), (.13, .6, .42)], .022, PLASTIC, mirror=True)
    v.loft([(.5, .15, 1.0, 1.2, .8, .95), (.42, .17, .96, 1.2, .8, .95), (-.04, .14, .94, 1.06, .8, .95)], AQUA, bev=.025); v.box((0, .505, 1.105), (.24, .02, .13), PLASTIC); v.box((0, .512, 1.105), (.24, .012, .02), CHROME, bev=0)
    for i in range(4):
        y = .47 - i * .165; v.pipe([(.2, y, .66), (.36, y - .02, .68), (.47, y - .12, .78), (.53, y - .3, 1.02)], .047, COPPER, seg=7, sub=2, mirror=True)
        v.lathe((.533, y - .31, 1.03), "z", [(.05, -.03), (.058, .012), (.04, .014), (0, -.05)], CHROME, seg=8, mirror=True, ends=False)
    v.pipe([(.12, .5, .8), (.24, .56, .62), (.22, .62, .42)], .018, NOODLE, mirror=True, seg=5, sub=2)
    for i in range(3): v.pipe([(.09, .36 - i * .165, .93), (.2, .35 - i * .165, .99), (.27, .33 - i * .165, .80)], .015, NOODLE, mirror=True, seg=4, sub=2)   # spark leads, or lunch
    v.lathe((-.2, .52, .46), "z", [(.05, -.07), (.055, .06), (0, .08)], STEEL, seg=8); v.lathe((.2, .52, .46), "z", [(.05, -.07), (.055, .06), (.03, .08), (0, .08)], RED, seg=10)
    # tiny chopped cabin
    v.loft([(-.24, .30, .26, .72, .9, .9), (-.7, .33, .26, .74, .88, .9), (-1.2, .27, .3, .66, .75, .85), (-1.38, .17, .36, .54, .75, .85)], AQUA, sub=2)
    v.cockpit([(-.22, .24, .70, .77, .88, 1), (-.36, .27, .70, 1.02, .8, 1), (-.78, .26, .70, 1.04, .8, 1), (-1.0, .22, .68, .82, .85, 1)], AQUA, (-.35, -.8), CREAM, .5, 1.05)
    v.slab([(-.215, -.8), (.215, -.8), (.215, -.36), (-.215, -.36)], 1.025, 1.075, CREAM, bev=.022, seg=2)
    # little round tank, drag wing, wheelie bar
    v.rod((0, -1.28, .72), "x", .115, .46, CREAM, seg=16, bev=.03); v.clamp((.13, -1.28, .72), "x", .117); v.lathe((0, -1.28, .83), "z", [(.04, 0), (.04, .03), (0, .035)], CHROME, seg=10)
    v.slab([(-1.62, 1.05), (-1.3, 1.02), (-1.26, 1.2), (-1.62, 1.26)], .40, .43, AQUA, plane="yz", mirror=True); v.slab([(-.41, -1.62), (.41, -1.62), (.41, -1.32), (-.41, -1.32)], 1.12, 1.155, CREAM); v.pipe([(.2, -1.24, .6), (.24, -1.42, .9), (.24, -1.46, 1.13)], .02, CHROME, mirror=True, seg=6, sub=2)
    v.pipe([(.09, -1.2, .3), (.12, -1.74, .16)], .024, ("#d9b27a", .5, 0, .2), mirror=True, seg=6); v.pipe([(.114, -1.63, .188), (.121, -1.75, .157)], .027, RED, mirror=True, seg=6); v.rod((0, -1.7, .1), "x", .075, .26, RUBBER, seg=14)
    v.nozzle((0, -1.42, .42), .13, .28, mirror=False)
    # front axle beam, lamps on stalks
    v.pipe([(-.52, 1.5, .25), (-.2, 1.52, .19), (.2, 1.52, .19), (.52, 1.5, .25)], .028, CHROME, seg=6, sub=2); lamp(v, (.25, 1.02, .56), .075); v.pipe([(.15, .96, .42), (.25, .99, .5)], .016, CHROME, mirror=True)
    v.pipe([(.17, .7, .36), (.34, 1.2, .3), (.46, 1.44, .26)], .02, CREAM, mirror=True, seg=6, sub=2)
    v.vent((.08, 1.0, .575), .07, .26, 6); v.bolts([(.1, 1.36, .485), (.13, .78, .6), (.24, -.7, .75)], r=.016); v.lathe((0, 1.78, .415), "y", [(0, -.06), (.018, -.04), (.018, .03), (0, .07)], CHROME, seg=8)
    v.fender(.56, 1.5, .32, .2, 24, 156, AQUA, .04, 5); v.pipe([(.42, 1.5, .3), (.475, 1.5, .61)], .014, CHROME, mirror=True)
    v.wheels(.57, 1.5, .245, .17, .755, -.84, .585, .47, CREAM, body=.3, spokes=8, spring=ORANGE, front=.16, seg=27)
    # paint: noodles, of course
    for x, ph in ((.05, 0), (.10, 1.6), (0, 3.1)): stripe(v, "top", [(x * (1 if i % 2 else .7) + .035 * math.sin(i * 1.9 + ph), 1.86 - i * .1) for i in range(13)], .022, "#efe3c4", True)
    for z, ph in ((.33, 0), (.38, 1.4), (.43, 2.8)): stripe(v, "side", [(1.75 - i * .12, z + .022 * math.sin(i * 1.5 + ph) + i * .004) for i in range(10)], .02, "#efe3c4")
    v.shape("side", [(-1.2, .56), (-.26, .60), (-.26, .64), (-1.2, .60)], "#efe3c4"); v.text("side", "SLURP", (-.47, .44), .115, "#efe3c4"); v.text("top", "5", (0, -.58), .27, "#0e9f92"); v.text("top", "SLURP & SONS", (0, -1.47), .085, "#0e9f92")
    v.text("top", "HOT", (0, .17), .11, "#efe3c4"); v.text("side", "5", (-1.46, 1.12), .13, "#efe3c4")
    v.panels("top", 0, .3, -1.3, 1.8, .22); v.panels("side", -1.3, 1.9, .24, .7, .24)
    return v


# ----------------------------------------------------------------
def starhopper():
    """Six gold wheels, a dark glass bubble and a rocket: the moon car worth saving up for."""
    v = Car("starhopper", 23); v.glow = "#5ad7ff"
    hull = [(1.78, .16, .30, .38, .8, .8), (1.5, .32, .24, .47, .78, .82), (.8, .46, .22, .60, .8, .85), (0, .48, .22, .66, .8, .85), (-.85, .46, .24, .66, .8, .85), (-1.25, .36, .30, .60, .8, .85)]
    v.loft(hull, SHELL, sub=2); v.loft([(1.6, .3, .2, .27, 1, .9), (.8, .47, .18, .27, 1, .9), (-.9, .47, .18, .28, 1, .9), (-1.2, .38, .22, .3, 1, .9)], FOIL, sub=1, bev=.012)
    for y in (1.08, -.42): v.arch(hull, y, .07, GOLD, grow=.014)
    # bubble: the usual cabin inside, a dome of dark glass over it
    v.cockpit([(.74, .2, .60, .84, .7, 1), (.38, .31, .60, 1.02, .7, 1), (-.02, .28, .62, .96, .7, 1)], SHELL, (), GOLD, .42, 1.25); v.parts.pop("glass")
    m = at(0, .34, .62) @ Matrix.Diagonal((.385, .50, .50, 1))
    with v.on("glass"): v.lathe((0, 0, 0), "z", [(math.cos(a), math.sin(a)) for a in np.linspace(0, math.pi / 2 - .05, 7)] + [(0, 1)], PLASTIC, seg=20, m=m, ends=False)
    v.lathe((0, 0, 0), "z", [(.96, -.10), (1.10, -.10), (1.12, 0), (1.07, .07), (.985, .08), (.96, 0)], GOLD, seg=22, m=m, ends=False)
    v.pipe([(0, .34 + .5 * math.cos(a), .62 + .5 * math.sin(a)) for a in np.linspace(math.pi * .5, math.pi * .97, 6)], .02, GOLD, seg=6, sub=2)
    # the rocket on its cradle
    v.lathe((0, -.86, .90), "y", [(.16, -.52), (.225, -.42), (.25, -.15), (.245, .15), (.20, .38), (.11, .56), (.03, .64), (0, .65)], SHELL, seg=22)
    v.lathe((0, -.86, .90), "y", [(.205, .37), (.215, .37), (.12, .57), (.035, .665), (0, .67)], GOLD, seg=20, ends=False)
    for y in (-1.2, -.52): v.lathe((0, y, .90), "y", [(.238, -.03), (.262, -.026), (.262, .026), (.24, .03)], GOLD, seg=20, ends=False)
    v.nozzle((0, -1.44, .90), .21, .32, shell=GOLD, mirror=False, seg=22)
    for a in (0, 108, -108): v.slab([(-1.02, .22), (-1.30, .22), (-1.58, .44), (-1.60, .56), (-1.42, .56), (-1.22, .42)], -.022, .022, GOLD, plane="yz", m=at(0, 0, .90) @ rot("Y", a), bev=.012)
    for y in (-.6, -1.08): v.slab([(-.26, .56), (.26, .56), (.19, .76), (-.19, .76)], -.04, .04, GUN, m=at(0, y, 0) @ rot("X", 90), bev=.015)
    v.pipe([(.24, -.5, .66), (.33, -.72, .74), (.24, -.98, .84)], .026, GOLD, mirror=True)
    # long guards over the wheels, dipping at both ends, with sun panels let into them
    v.lift = .04      # clear of the tyres when a wheel rides up
    v.slab([(-1.52, .60), (-1.36, .765), (-1.2, .80), (1.26, .80), (1.42, .765), (1.6, .58), (1.6, .55), (1.40, .72), (1.24, .755), (-1.2, .755), (-1.34, .72), (-1.52, .57)], .62, .96, SHELL, plane="yz", mirror=True, bev=.014)
    v.slab([(-1.53, .60), (-1.36, .775), (-1.2, .812), (1.26, .812), (1.42, .775), (1.61, .58), (1.61, .54), (1.40, .70), (1.24, .73), (-1.2, .73), (-1.34, .70), (-1.53, .56)], .955, .985, GOLD, plane="yz", mirror=True, bev=0)
    for y0, y1 in ((1.10, .42), (.34, -.34), (-.42, -1.10)):
        v.box((.785, (y0 + y1) / 2, .806), (.28, y0 - y1, .016), GOLD, bev=0, mirror=True); v.box((.785, (y0 + y1) / 2, .8125), (.24, y0 - y1 - .04, .012), CELL, bev=0, mirror=True)
        for k in range(1, 4): v.box((.785, y0 + (y1 - y0) * k / 4, .819), (.24, .008, .003), STEEL, bev=0, mirror=True)
        v.box((.785, (y0 + y1) / 2, .819), (.008, y0 - y1 - .04, .003), STEEL, bev=0, mirror=True)
    for y in (1.3, .62, -.56, -1.28): v.pipe([(.4, y, .5), (.54, y, .72), (.66, y, .765)], .026, GOLD, mirror=True, seg=5, sub=2)
    v.lift = 0
    # nose: lamps, sample scoop; mast and dish
    for x in (.12, .23): lamp(v, (x, 1.66 - x * .35, .47), .052)
    v.slab([(-.5, 1.5), (.5, 1.5), (.36, 1.9), (-.36, 1.9)], .13, .17, GOLD, bev=.014); v.pipe([(.3, 1.6, .16), (.28, 1.5, .28)], .024, STEEL, mirror=True)
    v.pipe([(.34, -.1, .62), (.36, -.14, 1.1), (.37, -.18, 1.42)], .012, STEEL); v.lathe((.372, -.185, 1.45), "z", [(0, -.045), (.042, 0), (0, .045)], RED, seg=12)
    m = at(-.35, -.14, .84) @ rot("Z", 28) @ rot("X", -48); v.pipe([(-.35, -.14, .62), (-.35, -.14, .84)], .02, STEEL)
    v.lathe((0, 0, 0), "z", [(0, 0), (.09, .02), (.16, .075), (.155, .085), (.08, .035), (0, .02)], GOLD, seg=18, m=m); v.rod((0, 0, .07), "z", .008, .14, STEEL, seg=6, m=m); v.lathe((0, 0, .145), "z", [(0, -.018), (.018, 0), (0, .018)], RED, seg=8, m=m)
    v.vent((.3, -.75, .645), .14, .34, 6); v.bolts([(.24, 1.3, .52), (.33, .92, .60)], r=.018); v.bolts([(.68, -1.17, .80), (.89, -1.17, .80)], r=.017)
    v.box((0, -1.27, .43), (.56, .03, .17), PLASTIC); v.box((.2, -1.285, .43), (.11, .02, .06), RED, mirror=True, bev=0); v.slab(star(0, .43, .085), -.012, .012, GOLD, m=at(0, -1.29, 0) @ rot("X", 90), bev=0)
    # six wheels: the middle pair hangs on arms of its own, and does not steer
    v.wheels(.80, 1.16, .345, .30, .80, -1.12, .345, .30, GOLD, body=.46, spokes=6, spring=GOLD, seg=21); y = .02
    for key, x in (("rl2", -.80), ("rr2", .80)): v.nodes.append((key, (x, y, .345), x < 0, (1, 1, 1)))
    v.axle(.80, y, .345, .30, .46, None)
    # paint: gold stars and a night blue stripe
    v.shape("top", [(-.1, 1.75), (.1, 1.75), (.13, .9), (-.13, .9)], "#1a2c5e")
    for y, r in ((1.22, .105), (1.5, .05), (.98, .05)): v.shape("top", star(0, y, r), "#e0a52e")
    v.shape("side", [(-1.2, .44), (1.55, .37), (1.55, .41), (-1.2, .52)], "#1a2c5e"); v.text("side", "MOON", (-.86, .985), .13, "#1a2c5e"); v.text("side", "CHEESE", (-.86, .885), .09, "#1a2c5e"); v.shape("side", star(.62, .49, .085), "#e0a52e"); v.shape("side", star(.38, .5, .05), "#e0a52e")
    v.text("top", "130", (.79, 1.33), .115, "#1a2c5e", mirror=True); v.shape("top", star(.79, -1.30, .075), "#1a2c5e", True)
    v.panels("top", 0, .5, -1.2, 1.6, .26); v.panels("side", -1.2, 1.6, .26, .64, .24)
    return v


VEHICLES = [mudpup, noodle, starhopper]
