"""Three planes to save up for: a bird, a chilli and a shuttle. See build_vehicles.py for the tools and the axes."""
from __main__ import *

LAGOON, DEEP, FLAME = paint("#0fae8c", .30), paint("#142f86", .32), paint("#f07a12", metal=0)
CHILLI, STALK, LIME = paint("#d8230f", .22, .05), paint("#3f8f1f", .42, 0), paint("#19b8a2", .3)
IVORY, TILE, GOLD = paint("#eee5d2", .34, 0), paint("#1b1d2b", .5, 0), ("#e0a12b", .20, 1, 0)


def tube(v, rows, mat, seg=16, sub=4, **k):
    """A smooth round body along the length: (y, middle height, half width, half height)."""
    rows = spline(rows, sub); pts = [Vector((0, r[0], r[1])) for r in rows]; verts, n = [], len(rows)
    for i, (y, z, a, b) in enumerate(rows):
        t = (pts[min(i + 1, n - 1)] - pts[max(i - 1, 0)]).normalized(); u = Vector((1, 0, 0)).cross(t)
        if u.z < 0: u = -u
        for j in range(seg): q = 2 * math.pi * (j + .5) / seg; verts.append(tuple(pts[i] + Vector((math.cos(q) * a, 0, 0)) + u * math.sin(q) * b))
    faces = [[i * seg + j, i * seg + (j + 1) % seg, (i + 1) * seg + (j + 1) % seg, (i + 1) * seg + j] for i in range(n - 1) for j in range(seg)]
    v.add(verts, faces + [list(range(seg)), [(n - 1) * seg + j for j in range(seg)]], mat, bev=0, **k)


def star(x, y, r, turn=90, inner=.46): return [(x + math.cos(math.radians(turn + i * 36)) * r * (inner if i % 2 else 1), y + math.sin(math.radians(turn + i * 36)) * r * (inner if i % 2 else 1)) for i in range(10)]


def kingfisher():
    """All beak: a teal bird with stacked blue feathers for wings and two tall fins."""
    v = Vehicle("kingfisher", 21); v.glow = "#ff9a2e"
    v.loft([(1.62, .15, -.08, .16, .6, .75), (1.2, .27, -.15, .31, .55, .75), (.5, .35, -.18, .40, .55, .8), (-.4, .37, -.18, .42, .6, .8), (-1.15, .25, -.1, .32, .7, .85)], LAGOON, sub=4)
    # the beak: two halves that do not quite meet
    v.loft([(2.95, .022, .015, .045, .7, .9), (2.4, .075, .015, .10, .6, 1), (1.85, .13, .02, .165, .55, 1), (1.5, .165, .02, .2, .55, 1)], TILE, sub=4, bev=.014)
    v.loft([(2.74, .02, -.05, -.015, 1, .6), (2.3, .065, -.085, -.015, 1, .6), (1.8, .115, -.12, -.015, 1, .6), (1.45, .15, -.13, -.015, 1, .6)], FLAME, sub=4, bev=.014)
    v.lathe((.165, 1.38, .13), "x", [(.05, -.02), (.05, .012), (.034, .02), (0, .02)], CHROME, seg=14, mirror=True)
    with v.on("glow"): v.lathe((.165, 1.38, .13), "x", [(.032, .019), (0, .026)], STEEL, seg=12, mirror=True)
    v.cockpit([(1.12, .1, .24, .34, .7, 1), (.68, .21, .30, .62, .55, 1), (.12, .22, .34, .66, .58, 1)], TILE, (.86, .5, .24), FLAME, .4, 1)
    # crest feathers over the engine cover
    v.loft([(.1, .18, .36, .63, .6, 1), (-.45, .17, .38, .6, .6, 1), (-1.1, .09, .3, .44, .7, 1)], DEEP)
    for i, (y, z) in enumerate(((-.02, .60), (-.28, .575), (-.54, .54))): v.slab([(y, z - .06), (y - .34, z + .16 - i * .02), (y - .46, z + .17 - i * .02), (y - .3, z - .08)], -.03, .03, (FLAME, LAGOON, FLAME)[i], plane="yz", bev=.02)
    # wings: a deep blue sheet of long feathers with a teal one laid over it
    m = v.wing([(.3, .62), (.62, .42), (1.55, -.22), (2.36, -1.12), (2.42, -1.5), (2.2, -1.36), (2.1, -1.72), (1.86, -1.36), (1.72, -1.66), (1.5, -1.24), (1.34, -1.5), (1.12, -1.08), (.95, -1.3), (.3, -1.0)], .0, .075, DEEP, tilt=5, pivot=.3, bev=.03, seg=2)
    v.slab([(.3, .56), (.62, .36), (1.28, -.12), (1.72, -.62), (1.52, -.7), (1.42, -.92), (1.2, -.74), (1.08, -.94), (.88, -.72), (.3, -.7)], .04, .1, LAGOON, m=m, mirror=True, bev=.024)
    v.slab([(.62, .30), (1.0, .03), (1.22, -.2), (1.06, -.3), (.92, -.24), (.82, -.4), (.62, -.32)], .1, .135, IVORY, m=m, mirror=True, bev=.014)
    v.vent((.78, -.04, .14), .14, .24, 4, m=m); v.slab([(2.3, -1.08), (2.44, -1.2), (2.50, -1.62), (2.36, -1.5)], -.045, .065, FLAME, m=m, mirror=True, bev=.02)
    # the wing root runs forward into two blades, as on the racing ship
    v.slab([(.34, .3), (.92, .06), (.86, .9), (.74, 1.56), (.64, 1.6), (.52, 1.1), (.34, .72)], -.055, .035, DEEP, mirror=True, bev=.026); v.slab([(.60, 1.30), (.79, 1.26), (.74, 1.57), (.64, 1.61)], .0, .055, FLAME, mirror=True, bev=.012)
    # engines
    v.loft([(.02, .15, .02, .34, .7, .9), (-.42, .2, -.02, .43, .7, .9), (-1.05, .19, .0, .39, .8, .9)], LAGOON, x=.47, mirror=True)
    v.box((.47, .045, .18), (.21, .035, .22), PLASTIC, mirror=True)
    for i in range(3): v.box((.47, .06, .12 + i * .06), (.19, .02, .014), STEEL, r=("X", 25), mirror=True, bev=0)
    v.vent((.47, -.5, .433), .18, .3, 6); v.nozzle((.47, -1.22, .2), .225, .44); v.pipe([(.3, -.6, .36), (.3, -.78, .47), (.36, -.98, .42)], .024, COPPER, mirror=True); v.pipe([(.24, -.86, .34), (.3, -1.04, .38), (.4, -1.1, .4)], .018, HOSE, mirror=True)
    # tall fins, leaning out
    f = at(.62, 0, .32) @ rot("Y", 14)
    v.slab([(-1.52, .0), (-.62, .0), (-1.0, .52), (-1.34, .98), (-1.66, 1.0)], -.028, .028, DEEP, plane="yz", m=f, mirror=True, bev=.022)
    v.slab([(-1.3, .56), (-1.04, .53), (-1.32, .97), (-1.62, 1.0)], .026, .05, FLAME, plane="yz", m=f, mirror=True, bev=.01); v.slab([(-1.62, .1), (-1.42, .1), (-1.66, .86), (-1.80, .88)], -.014, .014, LAGOON, plane="yz", m=f, mirror=True, bev=.008)
    v.bolts([(.05, -.8, .1), (.05, -1.4, .1), (.05, -1.34, .74)], axis="x", m=f); v.bolts([(.45, .3, .1), (1.3, -.3, .1), (.45, -.6, .1), (1.02, -.6, .1)], m=m); v.bolts([(1.75, -.7, .038), (2.05, -1.0, .038), (1.3, -1.2, .038), (1.75, -1.3, .038)], m=m); v.bolts([(.35, -.2, .4), (.59, -.2, .4), (.35, -.86, .42), (.59, -.86, .42)])
    v.lathe((0, -1.14, .12), "-y", [(.16, 0), (.15, .06), (.1, .08), (.08, .02), (0, .02)], GUN, seg=16)
    # livery
    for y, w in ((1.1, .055), (.98, .035)): v.shape("top", [(-.4, y - .16), (0, y + .04), (.4, y - .16), (.4, y - .16 - w), (0, y + .04 - w), (-.4, y - .16 - w)], "#f07a12")
    v.shape("side", [(1.55, -.2), (1.4, .0), (.8, -.02), (-.2, -.1), (-.4, -.2)], "#f07a12"); v.shape("side", [(1.52, .02), (1.3, .2), (1.05, .16), (1.2, .0)], "#ecebe6")
    v.text("top", "31", (1.0, -.52), .26, "#ecebe6", -4, mirror=True); v.text("side", "SPLASH CO", (.62, .19), .085, "#ecebe6"); v.text("side", "31", (-1.16, .66), .26, "#ecebe6"); v.text("side", "31", (-.6, .24), .17, "#ecebe6")
    v.text("top", "SPLASH CO", (1.66, -1.02), .085, "#ecebe6", -46, mirror=True)
    v.panels("top", 0, 2.4, -1.5, 1.5, .28); v.panels("side", -1.6, 1.5, -.15, 1.2, .24)
    return v


def hotpepper():
    """A chilli with a rocket on each side; the stalk is the tail."""
    v = Vehicle("hotpepper", 17); v.glow = "#ffb02e"
    tube(v, [(2.78, .40, .012, .012), (2.66, .27, .045, .045), (2.36, .09, .105, .10), (1.75, -.01, .20, .185), (.95, .02, .315, .285), (.1, .11, .395, .345), (-.6, .19, .405, .355), (-1.1, .23, .34, .31), (-1.32, .25, .2, .19)], CHILLI, 16, 3)
    # calyx and stalk
    tube(v, [(-1.13, .232, .352, .32), (-1.24, .25, .30, .275), (-1.37, .265, .17, .165), (-1.44, .29, .09, .09)], STALK, 16, 2)
    for i in range(7): q = math.radians(90 + i * 360 / 7); c, s = math.cos(q), math.sin(q); mm = Matrix(((s, 0, c * .395, 0), (0, 1, 0, 0), (-c, 0, s * .345, .215), (0, 0, 0, 1))); v.slab([(-.14, -1.2), (.14, -1.2), (.15, -1.05), (.075, -.8), (0, -.52), (-.075, -.8), (-.15, -1.05)], .9, 1.09, STALK, m=mm, bev=.012)
    pts = spline([(-1.38, .28, .095), (-1.52, .46, .078), (-1.56, .78, .068), (-1.70, 1.06, .072), (-1.86, 1.16, .09)], 4)
    for a, b in ((0, len(pts)),):
        rows = pts[a:b]; verts, seg = [], 10
        for i, (y, z, r) in enumerate(rows):
            p, q = rows[max(0, i - 1)], rows[min(len(rows) - 1, i + 1)]; t = Vector((0, q[0] - p[0], q[1] - p[1])).normalized(); u = Vector((1, 0, 0)).cross(t)
            verts += [tuple(Vector((0, y, z)) + (Vector((1, 0, 0)) * math.cos(k * math.pi / 5) + u * math.sin(k * math.pi / 5)) * r) for k in range(seg)]
        v.add(verts, [[i * seg + j, i * seg + (j + 1) % seg, (i + 1) * seg + (j + 1) % seg, (i + 1) * seg + j] for i in range(len(rows) - 1) for j in range(seg)] + [list(range(seg)), [(len(rows) - 1) * seg + j for j in range(seg)]], STALK, bev=.01)
    v.cockpit([(1.12, .11, .24, .36, .7, 1), (.66, .23, .30, .68, .55, 1), (.02, .23, .36, .72, .58, 1)], LIME, (.84, .46, .16), YELLOW, .4, 1.05)
    v.loft([(.02, .19, .38, .67, .6, 1), (-.4, .16, .42, .66, .6, 1), (-.86, .07, .46, .56, .7, 1)], LIME); v.intake((0, .0, .70), .085, .15, GUN, mirror=False); v.vent((0, -.42, .668), .13, .3, 5, mirror=False)
    # boosters
    B = .82
    v.lathe((B, 0, .1), "y", [(0, 1.02), (.05, 1.0), (.16, .84), (.26, .58), (.315, .26), (.33, -.1), (.33, -.78), (.30, -.86)], CHILLI, seg=18, mirror=True)
    v.lathe((B, 0, .1), "y", [(.0, 1.05), (.06, .995), (.168, .838), (.205, .74), (.19, .74)], LIME, seg=18, mirror=True, ends=False)
    for y in (.2, -.62): v.lathe((B, y, .1), "y", [(.32, -.05), (.352, -.045), (.352, .045), (.32, .05)], LIME, seg=18, mirror=True, ends=False)
    v.lathe((B, -.71, .1), "y", [(.325, -.02), (.345, -.02), (.345, .02), (.325, .02)], CHROME, seg=18, mirror=True, ends=False)
    v.nozzle((B, -1.1, .1), .335, .56)
    for i in range(6): a = math.radians(30 + i * 60); v.box((B + .3 * math.cos(a), -.94, .1 + .3 * math.sin(a)), (.045, .24, .06), STEEL, r=("Y", 90 - math.degrees(a)), bev=0, mirror=True)
    v.pipe([(.36, -.1, .34), (.5, -.2, .46), (.66, -.3, .40)], .034, STEEL, mirror=True); v.pipe([(.36, -.4, .36), (.52, -.52, .48), (.68, -.6, .40)], .030, HOSE, mirror=True); v.clamp((.5, -.2, .46), "x", .036); v.pipe([(.34, .1, .1), (.6, .06, .1)], .05, GUN, mirror=True); v.box((.55, -.35, .1), (.34, .7, .12), GUN, bev=.03, mirror=True)
    # wings bent down like a pouncing cat, teal along every edge
    m = v.wing([(1.08, .36), (1.4, .1), (2.4, -.88), (2.42, -1.22), (2.34, -1.3), (1.5, -.86), (1.08, -.72)], .14, .085, CHILLI, tilt=-17, pivot=1.08, bev=.03, seg=3)
    v.slab([(1.12, .42), (1.42, .17), (2.44, -.84), (2.38, -.92), (1.38, .06), (1.12, .29)], .03, .062, LIME, m=m, mirror=True, bev=.01); v.slab([(1.5, -.88), (2.32, -1.3), (2.30, -1.4), (1.5, -1.0)], -.013, .013, TILE, m=m, mirror=True)
    with v.on("glow"): v.slab([(1.2, -.60), (1.52, -.72), (2.28, -1.12), (2.27, -1.16), (1.51, -.77), (1.2, -.65)], .042, .052, STEEL, m=m, mirror=True, bev=0)
    v.slab([(-1.42, -.22), (-.92, -.16), (-1.2, .36), (-1.44, .42)], 2.395, 2.445, LIME, plane="yz", m=m, mirror=True, bev=.014); v.vent((1.42, -.3, .045), .2, .26, 5, m=m)
    v.slab([(.3, 1.02), (.88, .74), (.9, .62), (.36, .7)], -.02, .012, LIME, mirror=True)
    v.slab([(-1.1, .36), (-.5, .4), (-.98, .82), (-1.2, .84)], B - .02, B + .02, CHILLI, plane="yz", mirror=True, bev=.016); v.slab([(-.55, .385), (-.44, .4), (-.94, .87), (-1.2, .88), (-1.2, .83), (-.97, .82)], B - .028, B + .028, LIME, plane="yz", mirror=True, bev=.01)
    v.bolts([(1.2, .1, .045), (1.75, -.42, .045), (1.7, -.88, .045), (2.2, -.98, .045)], m=m); v.bolts([(B, .45, .385), (B, -.1, .432)]); v.bolts([(B + .02, -.7, .5), (B + .02, -1.05, .7)], axis="x")
    # livery: flames licking back from the nose, seeds along the flank
    v.shape("top", [(-.42, 1.5), (-.17, 1.62), (0, 1.7), (.17, 1.62), (.42, 1.5), (.42, .7), (.33, 1.12), (.25, .6), (.17, 1.25), (0, 1.02), (-.17, 1.25), (-.25, .6), (-.33, 1.12), (-.42, .7)], "#f4a21a"); v.shape("top", [(-.3, 1.56), (0, 1.66), (.3, 1.56), (.27, 1.2), (.2, 1.4), (0, 1.22), (-.2, 1.4), (-.27, 1.2)], "#ffd84a")
    v.shape("top", [(1.14, .24), (1.4, .02), (1.6, -.2), (1.36, -.1), (1.5, -.46), (1.24, -.14), (1.2, -.56), (1.14, -.2)], "#f4a21a", True)
    v.text("top", "55", (1.86, -.72), .24, "#ecebe6", -28, mirror=True); v.text("top", "TOO HOT", (B, .06), .095, "#ecebe6", 90, mirror=True); v.text("side", "TOO HOT", (-.2, .1), .15, "#ecebe6"); v.text("side", "55", (.52, .06), .16, "#ffd84a"); v.text("side", "5", (-.98, .64), .22, "#ecebe6")
    v.shape("side", [(1.9, -.2), (1.9, .2), (1.4, .2), (1.6, .08), (1.1, .1), (1.4, -.02), (.98, -.1), (1.4, -.12)], "#f4a21a")
    v.panels("top", B - .3, 2.4, -1.3, .8, .3); v.panels("side", -.9, .7, -.2, .4, .26)
    return v


def moonliner():
    """The big prize: a round little shuttle in ivory and gold."""
    v = Vehicle("moonliner", 33); v.glow = "#ffd98a"
    tube(v, [(2.3, .02, .10, .09), (2.2, .03, .19, .17), (1.9, .07, .30, .27), (1.45, .13, .395, .355), (.9, .18, .44, .42), (.0, .2, .45, .45), (-.8, .2, .45, .45), (-1.22, .2, .42, .42)], IVORY, 20, 2)
    tube(v, [(2.42, .015, .02, .02), (2.38, .017, .08, .075), (2.26, .025, .165, .15), (2.10, .042, .235, .212)], GOLD, 20, 2)
    ring = lambda y, z, a, b, w=.05: tube(v, [(y - w / 2, z, a - .02, b - .02), (y - w / 2 + .008, z, a + .016, b + .016), (y + w / 2 - .008, z, a + .016, b + .016), (y + w / 2, z, a - .02, b - .02)], GOLD, 20, 1)
    ring(.70, .186, .446, .43); ring(-1.14, .2, .43, .43, .08)
    # wrap-round flight deck: five dark panes in a gold frame
    v.cockpit([(1.80, .15, .22, .36, .75, 1), (1.45, .28, .28, .60, .62, 1), (1.02, .30, .36, .72, .62, 1)], GOLD, (1.66, 1.38, 1.1), ORANGE, .42, 1); v.loft([(1.78, .13, .2, .40, .8, 1), (1.45, .262, .28, .515, .66, 1), (1.04, .282, .36, .60, .66, 1)], PLASTIC, sub=2, bev=0)
    v.loft([(1.05, .26, .4, .705, .62, 1), (.72, .27, .4, .68, .6, 1), (.40, .2, .5, .645, .6, 1)], IVORY)
    # portholes, along the shoulder where the chase camera sees them, and lower on the flanks
    for y in (.42, .06, -.30, -.66):
        for deg, a, b in ((38, .45, .45), (4, .45, .45)):
            q = math.radians(deg); mm = at(math.cos(q) * a, y, .2 + math.sin(q) * b) @ rot("Y", 90 - deg)
            v.lathe((0, 0, 0), "z", [(.12, -.02), (.118, .018), (.10, .034), (.078, .0)], GOLD, seg=12, m=mm, mirror=True, ends=False)
            v.lathe((0, 0, 0), "z", [(.082, .006), (0, .02)], ("#0d1f3a", .06, .2, .6), seg=12, m=mm, mirror=True)
    # cargo doors down the spine, with a gold hinge line
    v.slab([(-.012, -.82), (.012, -.82), (.012, .36), (-.012, .36)], .645, .665, GOLD, bev=.004); v.vent((0, -.96, .655), .16, .16, 3, mirror=False)
    # delta wings
    m = v.wing([(.34, 1.02), (.52, .82), (.86, .1), (2.05, -.96), (2.08, -1.42), (2.0, -1.5), (.34, -1.28)], -.06, .11, IVORY, tilt=6, pivot=.34, bev=.04, seg=3)
    v.slab([(.36, 1.08), (.56, .86), (.90, .13), (2.10, -.93), (2.04, -1.02), (.83, .03), (.48, .76), (.36, .9)], -.03, .068, GOLD, m=m, mirror=True, bev=.02)
    v.slab([(.62, -1.36), (1.94, -1.52), (1.92, -1.64), (.62, -1.5)], -.018, .018, NAVY, m=m, mirror=True); v.slab([(1.24, -1.42), (1.30, -1.43), (1.30, -1.60), (1.24, -1.59)], -.03, .03, GOLD, m=m, mirror=True, bev=.008)
    v.slab([(-1.62, -.12), (-.98, -.08), (-1.3, .38), (-1.62, .44)], 2.06, 2.115, NAVY, plane="yz", m=m, mirror=True, bev=.016); v.slab([(-1.02, -.06), (-.93, -.04), (-1.28, .44), (-1.62, .49), (-1.62, .43), (-1.31, .37)], 2.055, 2.12, GOLD, plane="yz", m=m, mirror=True, bev=.008)
    v.slab([star(1.3, -.74, .27)[i] for i in range(10)], .05, .085, GOLD, m=m, mirror=True, bev=.01)
    # tail
    v.slab([(-1.5, .5), (-.55, .56), (-1.22, 1.36), (-1.62, 1.38)], -.045, .045, IVORY, plane="yz", bev=.034, seg=3); v.slab([(-.58, .56), (-.44, .57), (-1.17, 1.43), (-1.62, 1.44), (-1.62, 1.37), (-1.21, 1.35)], -.055, .055, GOLD, plane="yz", bev=.014); v.slab([(-1.72, .62), (-1.56, .62), (-1.68, 1.32), (-1.80, 1.32)], -.02, .02, NAVY, plane="yz")
    v.slab(star(-1.24, .93, .17), .044, .066, GOLD, plane="yz", mirror=True, bev=0)
    # tail pods and three bells
    v.loft([(-.72, .10, .34, .5, .7, .9), (-.95, .16, .28, .60, .7, .9), (-1.35, .15, .3, .58, .8, .9)], NAVY, x=.33, mirror=True)
    v.lathe((0, -1.18, .2), "-y", [(.40, -.04), (.40, .12), (.34, .17), (0, .17)], GUN, seg=20)
    v.nozzle((.25, -1.52, .06), .235, .46, shell=GOLD); v.nozzle((0, -1.52, .43), .235, .46, shell=GOLD, mirror=False)
    v.pipe([(.12, -1.3, .22), (.2, -1.42, .28), (.24, -1.46, .24)], .022, COPPER, mirror=True)
    v.lathe((.33, -1.35, .46), "-y", [(.06, 0), (.08, .1), (.065, .1), (.04, .03), (0, .03)], CHROME, seg=9, mirror=True)
    v.bolts([(.6, .2, .057), (.95, -.3, .057), (.6, -1.1, .057), (1.8, -1.3, .057)], m=m); v.bolts([(.05, -.95, .62), (.05, -1.4, .62), (.05, -1.5, 1.2)], axis="x"); v.bolts([(.26, -1.12, .60), (.40, -1.12, .60)])
    # livery: night-blue panels full of stars, tiles below
    v.shape("top", [(.98, -.12), (1.9, -.96), (1.98, -1.34), (.62, -1.22), (.62, -.5), (.78, -.3)], "#16254f", True)
    for x, y, r in ((.78, -.62, .07), (.86, -1.04, .1), (1.02, -.36, .06), (1.62, -.98, .09), (1.78, -1.22, .06), (1.2, -1.14, .05), (1.52, -1.2, .045), (.72, -.86, .045), (1.05, -.92, .035), (1.6, -.76, .04)): v.shape("top", star(x, y, r), "#f3c24a", True)
    v.shape("side", [(2.4, -.3), (2.2, -.02), (1.5, .0), (1.0, -.06), (-1.3, -.06), (-1.3, -.3)], "#1b1d2b"); v.shape("side", [(1.5, .0), (1.0, -.06), (-1.3, -.06), (-1.3, -.03), (1.0, -.03), (1.5, .03)], "#d9a32e")
    v.text("side", "MOONLINER", (1.18, .2), .085, "#16254f"); v.text("top", "1", (0, .52), .2, "#16254f"); v.text("side", "CHEESE LINES", (-1.2, .69), .06, "#16254f")
    v.panels("top", 0, 1.9, -1.3, 1.0, .3); v.panels("side", -1.2, 1.9, -.2, 1.3, .26)
    return v


VEHICLES = [kingfisher, hotpepper, moonliner]
FLYERS = {"kingfisher", "hotpepper", "moonliner"}
