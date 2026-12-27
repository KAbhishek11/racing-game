"""Three more cars: a wind-up tin racer, a hubless motorbike and an ice cream van with a jet."""
from __main__ import *
import __main__

TIN, TINCREAM = paint("#d5321c", .3, .3), paint("#eedfbd", .32, .2)
KEY = ("#c8942f", .24, 1, 0)
VIOLET, LILAC, DUSK, LIME = paint("#7a35ea", .3, .12), paint("#c3b2ff"), paint("#2c1a66"), paint("#d6ff3a", metal=0)
STRAW, MINT, VANILLA, WAFER = paint("#f27fb6", metal=0), paint("#7fd9bb", metal=0), paint("#f7ead0", metal=0), ("#c98a43", .72, 0, 0)
ICECREAM, SAUCE, CHERRY = ("#fbeed2", .5, 0, .5), ("#6b2c17", .22, 0, .8), ("#c20f1e", .12, 0, .85)
SKIN, LEATHER, BLUSH = ("#e2a27c", .5, 0, .5), ("#5b3620", .6, 0, 0), ("#b9281e", .5, 0, .4)


def tube(v, rings, mat, seg=24, sub=3, fat=2.4, x=0, **k):
    """A smooth pressed body. rings: (y, half width, middle z, half height); fat 2 is an oval, 5 almost a box."""
    rs = spline(rings, sub); p = 2 / fat; bend = lambda c: math.copysign(abs(c) ** p, c); verts, faces = [], []
    for y, w, z, h in rs: verts += [(x + bend(math.cos(a)) * w, y, z + bend(math.sin(a)) * h) for a in ((i + .5) / seg * 2 * math.pi for i in range(seg))]
    for r in range(len(rs) - 1): faces += [[r * seg + i, r * seg + (i + 1) % seg, (r + 1) * seg + (i + 1) % seg, (r + 1) * seg + i] for i in range(seg)]
    faces += [list(range(seg))[::-1], [(len(rs) - 1) * seg + i for i in range(seg)]]; v.add(verts, faces, mat, bev=0, **k)
    def at_(y, a, out=0):
        """The point on the skin at y, a degrees up from the side."""
        r = min(spline(rings, 14), key=lambda q: abs(q[0] - y)); a = math.radians(a); return (x + bend(math.cos(a)) * (r[1] + out), y, r[2] + bend(math.sin(a)) * (r[3] + out))
    return at_


def arch(v, x, y, r, z, width, a0, a1, mat, n=14, thick=.03, roll=.04, mirror=True):
    """A pressed mudguard with rounded shoulders."""
    prof = [(-width / 2, 0), (-width / 2 + roll * .3, roll * .75), (-width / 2 + roll * 1.4, roll * 1.1), (0, roll * 1.35), (width / 2 - roll * 1.4, roll * 1.1), (width / 2 - roll * .3, roll * .75), (width / 2, 0)]; prof = prof + [(a * .96, b - thick) for a, b in prof[::-1]]; m = len(prof); verts, faces = [], []
    for i in range(n + 1): a = math.radians(a0 + (a1 - a0) * i / n); verts += [(x + px, y + math.cos(a) * (r + pr), z + math.sin(a) * (r + pr)) for px, pr in prof]
    for i in range(n): faces += [[i * m + j, i * m + (j + 1) % m, (i + 1) * m + (j + 1) % m, (i + 1) * m + j] for j in range(m)]
    faces += [list(range(m))[::-1], [n * m + j for j in range(m)]]; v.add(verts, faces, mat, bev=0, mirror=mirror)


def band(v, x, y, r, z, width, a0, a1, mat, n=12):
    """A painted stripe over the crown of a mudguard."""
    verts, faces = [], []
    for i in range(n + 1): a = math.radians(a0 + (a1 - a0) * i / n); verts += [(x + px, y + math.cos(a) * (r + pr), z + math.sin(a) * (r + pr)) for px, pr in ((-width / 2, -.01), (-width / 2, .006), (width / 2, .006), (width / 2, -.01))]
    for i in range(n): faces += [[i * 4 + j, i * 4 + j + 1, i * 4 + j + 5, i * 4 + j + 4] for j in range(3)]
    v.add(verts, faces, mat, bev=0, mirror=True)


def rivets(v, pts, mat=KEY, r=.018, axis="x"):
    for p in pts: v.lathe(p, axis, [(r, -.006), (r * .8, r * .5), (0, r * .75)], mat, seg=6, mirror=True)


def wheel(v, r, w, rows, hub):
    """One wheel round WHEEL_AT; rows are (profile in shares of radius and half width, material, seg)."""
    v.rr, v.wr, v.hub = r, w, hub
    with v.on("wheel"):
        for prof, mat, seg in rows: v.lathe(tuple(WHEEL_AT), "x", [(a * r, b * w / 2) for a, b in prof], mat, seg=seg, ends=False, wound=prof[0][0] == 0)     # a row that starts at the axle is the inner side


# ---------------------------------------------------------------- cars
def tinrocket():
    """A clockwork record car from grandfather's toy box: two pressed halves, printed, tabbed together, with a great brass key."""
    v = Vehicle("tinrocket", 21); v.glow = "#ffb13d"
    skin = tube(v, [(1.70, .10, .42, .08), (1.62, .19, .42, .15), (1.42, .28, .425, .215), (1.0, .37, .44, .28), (.4, .45, .46, .33), (-.2, .46, .47, .345), (-.75, .39, .47, .32), (-1.15, .28, .455, .26), (-1.42, .19, .44, .19)], TIN, seg=28, sub=3, fat=2.3)
    # the fold where the halves meet, with its bent tabs
    ys = [1.62, 1.42, 1.1, .7, .3, -.1, -.5, -.85, -1.15, -1.4]; v.pipe([skin(y, 0, .006) for y in ys], .02, TINCREAM, seg=6, sub=2, mirror=True)
    for y in (1.2, .86, .1, -.34, -1.05):
        x, _, z = skin(y, 0, .012); v.box((x, y, z + .035), (.018, .1, .075), TINCREAM, mirror=True, bev=.006)
    rivets(v, [skin(y, a, .002) for y in (1.02, .52, -.62) for a in (-22, 24)])
    # radiator with a brass surround, starting handle, lamps
    v.lathe((0, 1.665, .42), "y", [(.17, -.05), (.19, -.02), (.185, .03), (.15, .055), (.13, .015)], KEY, seg=22, ends=False); v.lathe((0, 1.66, .42), "y", [(.14, .02), (0, .035)], GUN, seg=16)
    for i in range(-3, 4): v.box((i * .038, 1.695, .42), (.01, .012, 2 * math.sqrt(max(0, .135 ** 2 - (i * .038) ** 2))), CHROME, bev=0)
    v.lathe((.29, 1.42, .55), "y", [(0, -.13), (.05, -.1), (.075, -.02), (.08, .03), (.07, .045), (.062, .03), (0, .015)], KEY, seg=16, mirror=True)
    with v.on("glow"): v.lathe((.29, 1.44, .55), "y", [(.056, .012), (0, .03)], STEEL, seg=12, mirror=True, ends=False)
    v.pipe([(.29, 1.4, .49), (.27, 1.38, .4), (.2, 1.36, .36)], .016, KEY, seg=6, sub=2, mirror=True)
    # driver, sitting to the waist in a padded hole
    v.lathe((0, -.05, .765), "z", [(.225, -.05), (.25, 0), (.24, .045), (.205, .055), (.185, .02), (.18, -.06), (0, -.07)], LEATHER, seg=22, m=at(0, -.05, 0) @ Matrix.Diagonal((1, 1.3, 1, 1)) @ at(0, .05, 0))
    v.lathe((0, -.08, .70), "z", [(.17, 0), (.18, .08), (.14, .16), (.07, .2)], paint("#1c3f7a", metal=.2), seg=16); v.lathe((0, -.08, .885), "z", [(.085, 0), (.1, .025), (.085, .05)], TINCREAM, seg=14)
    v.lathe((0, -.08, 1.03), "z", [(0, -.135), (.075, -.12), (.125, -.05), (.135, .02), (.12, .08), (0, .13)], SKIN, seg=18)
    v.lathe((0, -.095, 1.045), "z", [(.142, -.03), (.148, .03), (.13, .1), (.075, .15), (0, .165)], LEATHER, seg=18); v.box((.135, -.09, .98), (.03, .1, .13), LEATHER, mirror=True, bev=.012)
    v.lathe((.055, .025, 1.04), "y", [(.052, -.02), (.056, .015), (.045, .028), (.038, .015)], KEY, seg=12, mirror=True, ends=False); v.lathe((.055, .035, 1.04), "y", [(.04, 0), (0, .012)], ("#17303c", .06, 0, .85), seg=12, mirror=True)
    v.lathe((0, .05, .99), "y", [(.024, -.03), (.024, .02), (0, .035)], SKIN, seg=8); v.box((0, .035, .945), (.075, .03, .014), BLUSH, bev=.004); v.lathe((.075, .02, .975), "y", [(.024, 0), (0, .014)], BLUSH, seg=8, mirror=True)
    v.pipe([(.06, -.18, .93), (.09, -.34, .96), (.06, -.52, .93), (.1, -.68, .97)], .032, TINCREAM, seg=6, sub=3)      # his scarf
    v.lathe((0, .2, .87), "y", [(.10, -.01), (.115, 0), (.10, .01), (.09, 0)], PLASTIC, seg=16, m=at(0, .2, .87) @ rot("X", 35) @ at(0, -.2, -.87))
    with v.on("glass"): v.slab([(-.21, 0), (.21, 0), (.15, .2), (-.15, .2)], -.008, .008, PLASTIC, m=at(0, .33, .78) @ rot("X", 58), bev=0)
    v.pipe([(-.215, .33, .775), (-.155, .23, .955), (.155, .23, .955), (.215, .33, .775)], .012, KEY, seg=6, sub=1)
    # six exhaust stubs down each flank, into a long pipe
    for i in range(4): v.pipe([(.36, .98 - i * .13, .5), (.43 + i * .008, .95 - i * .13, .47), (.478 + i * .006, .88 - i * .13, .36)], .026, CHROME, seg=8, sub=2, mirror=True)
    v.pipe([(.455, .92, .34), (.50, .5, .325), (.51, 0, .32), (.50, -.28, .33)], .036, CHROME, seg=10, sub=3, mirror=True); v.lathe((.5, -.28, .33), "-y", [(.036, -.02), (.05, 0), (.055, .12), (.044, .12), (.04, .02), (0, .02)], CHROME, seg=12, mirror=True)
    # the key: a stem out of the spine, leaning back, and two great loops facing whoever drives behind
    m = at(0, -.80, .72) @ rot("X", 27) @ Matrix.Scale(1.2, 4)
    v.lathe((0, 0, 0), "z", [(.11, -.06), (.11, .015), (.085, .03), (.06, .03)], CHROME, seg=16, m=m); v.lathe((0, 0, 0), "z", [(.04, 0), (.04, .24), (.06, .25), (.06, .33), (0, .34)], KEY, seg=12, m=m)
    for s in (-1, 1): v.lathe((s * .235, 0, .43), "y", [(.115, -.03), (.12, -.045), (.215, -.045), (.23, -.03), (.23, .03), (.215, .045), (.12, .045), (.115, .03), (.115, -.03)], KEY, seg=28, m=m, ends=False)
    v.box((0, 0, .39), (.16, .085, .2), KEY, m=m, bev=.025, seg=2); v.lathe((0, .045, .39), "y", [(.045, 0), (.04, .015), (0, .02)], CHROME, seg=10, m=m)
    # tail: two printed fins and one small jet
    v.slab([(-1.5, .42), (-.86, .5), (-1.18, .92), (-1.36, 1.0), (-1.52, .98)], -.018, .018, TINCREAM, plane="yz", m=at(.27, 0, .0) @ rot("Y", 14) @ at(-.03, 0, 0), bev=.012, mirror=True)
    v.nozzle((0, -1.47, .43), .155, .26, shell=KEY, mirror=False)
    # axles and mudguards
    v.slab([(-.3, -1.3), (.3, -1.3), (.38, 1.2), (-.38, 1.2)], .15, .2, STEEL)
    for y, x, z in ((.92, .74, .32), (-.80, .78, .39)): v.rod((0, y, z), "x", .035, x * 2 - .1, STEEL, seg=10); v.lathe((x - .2, y, z), "x", [(.07, -.1), (.07, 0), (.045, .02)], KEY, seg=12, mirror=True)
    arch(v, .75, .92, .37, .37, .33, 24, 158, TINCREAM, 11); arch(v, .79, -.80, .45, .44, .40, 14, 170, TINCREAM, 13)
    band(v, .75, .92, .424, .37, .11, 25, 157, TIN, 11); band(v, .79, -.80, .504, .44, .14, 15, 169, TIN, 13)
    for y, z, R, x in ((.92, .37, .385, .75), (-.8, .44, .465, .79)):
        for a in (60, 125): v.pipe([(x - .1, y + math.cos(math.radians(a)) * R, z + math.sin(math.radians(a)) * R), (.4, y + math.cos(math.radians(a)) * .2, z + .16)], .016, KEY, seg=6, mirror=True)
    wheel(v, .39, .34, [([(.70, -.8), (.84, -.98), (.95, -.75), (1, -.35), (1, .35), (.95, .75), (.84, .98), (.70, .8)], ("tyre",) + RUBBER, 32), ([(.72, -.8), (.72, .82), (.66, .9), (.62, .6)], KEY, 28), ([(.62, .6), (.45, .72), (.42, .74)], TINCREAM, 28), ([(.42, .74), (.2, .92), (.17, .94)], TIN, 24), ([(.17, .94), (.15, 1.08), (.06, 1.16), (0, 1.16)], KEY, 14), ([(0, -.55), (.73, -.7)], GUN, 14)], TINCREAM)
    v.nodes += [("fl", (-.75, .92, .32), True, (.8, .82, .82)), ("fr", (.75, .92, .32), False, (.8, .82, .82)), ("rl", (-.79, -.80, .39), True, (1, 1, 1)), ("rr", (.79, -.80, .39), False, (1, 1, 1))]
    # print: a cream nose arrow and spine, flashes along the flanks, number roundels
    C, R, K, B = "#f0e2c0", "#c42a17", "#1d1a1c", "#1c3f7a"
    v.shape("top", [(-.4, 1.8), (.4, 1.8), (.4, 1.44), (.17, 1.18), (.13, .3), (-.13, .3), (-.17, 1.18), (-.4, 1.44)], C); v.shape("top", [(.05, 1.3), (.09, .4), (-.09, .4), (-.05, 1.3)], B)
    v.shape("top", [(-.09, -.42), (.09, -.42), (.12, -1.6), (-.12, -1.6)], C); disc = lambda x, y, r, n=24: [(x + math.cos(i / n * 2 * math.pi) * r, y + math.sin(i / n * 2 * math.pi) * r) for i in range(n)]
    v.shape("top", disc(0, .74, .2), C); v.shape("top", disc(0, .74, .175), R); v.text("top", "5", (0, .74), .23, C)
    v.shape("side", [(1.72, .47), (.9, .55), (.2, .6), (-.5, .66), (-1.6, .5), (-1.6, .4), (-.5, .46), (.3, .42), (1.0, .42), (1.72, .4)], C); v.shape("side", [(1.5, .30), (-.6, .29), (-1.5, .35), (-1.5, .31), (-.6, .25), (1.5, .26)], "#e0a52e")
    v.text("side", "TICK TOCK OIL", (.10, .53), .086, B); v.text("top", "5", (0, -1.12), .2, B)
    v.shape("side", [(-1.6, .62), (-1.0, .6), (-1.0, .7), (-1.6, .74)], R); v.text("side", "5", (-1.33, .84), .17, B)
    return v


def nightowl():
    """A motorbike with two enormous hubless wheels and the face, ears and folded wings of an owl."""
    v = Vehicle("nightowl", 27); v.glow = "#d6ff3a"; R, Y, Z = .53, 1.09, .53
    # spine, engine and frame
    v.slab([(.66, .82), (.5, 1.0), (-.4, .92), (-.62, .7), (-.42, .22), (.3, .16), (.56, .4)], -.17, .17, GUN, plane="yz", bev=.04, seg=2)
    for i in range(5): v.box((0, .22 - i * .1, .5), (.56, .045, .4), STEEL, bev=0)      # cooling fins, all that shows of the motor
    v.loft([(.98, .13, .9, 1.02, .7, .9), (.62, .29, .74, 1.18, .55, .8), (.16, .32, .7, 1.14, .5, .75), (-.18, .2, .74, .98, .6, .8)], VIOLET, sub=3, bev=.03)
    v.loft([(.0, .16, .86, 1.0, .75, .9), (-.22, .24, .84, .98, .8, .9), (-.52, .23, .9, 1.04, .8, .9), (-.7, .17, 1.0, 1.15, .7, .9)], SEAT, sub=3, bev=.03)
    for y in (-.2, -.32, -.44): v.box((0, y, .99 + (-.2 - y) * .2), (.3, .02, .02), LILAC, bev=.004)
    v.loft([(-.52, .19, .98, 1.14, .5, .8), (-.85, .26, 1.06, 1.27, .5, .8), (-1.2, .27, 1.05, 1.36, .55, .75), (-1.42, .27, 1.04, 1.38, .6, .7), (-1.5, .22, 1.08, 1.34, .7, .7)], VIOLET, sub=3)
    # a second, smaller owl looks back at whoever is behind: ring lamps, a beak and ear tufts
    b = at(.125, -1.51, 1.23) @ rot("X", 12)
    v.lathe((0, 0, 0), "-y", [(.125, -.05), (.13, .0), (.12, .02), (.105, .015)], LILAC, seg=18, m=b, mirror=True); v.lathe((0, 0, 0), "-y", [(.106, .02), (.055, .03), (.05, .05), (0, .058)], BLACK, seg=16, m=b, mirror=True, ends=False)
    with v.on("glow"): v.lathe((0, 0, 0), "-y", [(.1, .026), (.06, .034)], STEEL, seg=18, m=b, mirror=True, ends=False)
    v.lathe((0, 0, 0), "z", [(.045, .07), (.05, .02), (.03, -.05), (0, -.085)], BRASS, seg=6, m=at(0, -1.54, 1.17) @ rot("X", -14))
    v.slab([(-1.28, 1.3), (-1.46, 1.3), (-1.6, 1.5), (-1.5, 1.5)], .185, .225, VIOLET, plane="yz", mirror=True, bev=.01)
    # hexagonal armour on the flanks, wide enough to be seen from behind
    v.slab([(.62, .62), (.42, .9), (-.02, .9), (-.26, .62), (-.12, .28), (.34, .2)], .30, .43, VIOLET, plane="yz", mirror=True, bev=.03, seg=1)
    v.slab([(.46, .6), (.33, .77), (.05, .77), (-.1, .6), (-.0, .4), (.28, .34)], .43, .46, DUSK, plane="yz", mirror=True, bev=.012)
    with v.on("glow"): v.slab([(.36, .6), (.26, .7), (.23, .67), (.3, .6), (.19, .47), (.22, .44)], .458, .468, STEEL, plane="yz", mirror=True, bev=0)
    v.slab([(.1, .16), (-.62, .3), (-.72, .42), (-.5, .45), (.2, .3)], .22, .4, STEEL, plane="yz", mirror=True, bev=.03, seg=1)
    v.bolts([(.435, .46, .78), (.435, -.1, .76), (.435, .3, .27)], axis="x")
    # arms that hold the wheels by the rim
    for s in (1, -1):
        y0 = .52 * s; v.slab([(y0, .72), (Y * s - .18 * s, .66), (Y * s + .05 * s, .56), (Y * s, .42), (Y * s - .25 * s, .47), (y0, .5)], .325, .385, GUN if s > 0 else STEEL, plane="yz", mirror=True, bev=.018)
        v.lathe((.385, Y * s, Z), "x", [(.105, 0), (.10, .03), (.06, .04), (.05, .02), (0, .02)], CHROME, seg=16, mirror=True)
        v.box((0, Y * s, Z), (.74, .15, .16), GUN, bev=.02); v.rod((0, Y * s, Z + .22), "x", .05, .30, STEEL, seg=12); v.rod((0, Y * s, Z - .22), "x", .05, .30, STEEL, seg=12); v.box((0, Y * s, Z), (.22, .1, .46), PLASTIC, bev=.02)
        v.box((.13, Y * s - .2 * s, Z + .06), (.07, .1, .2), RED, bev=.015, mirror=True)
    v.shock((.27, .6, .74), (.33, .98, .62), .055, LIME); v.shock((.27, -.36, .78), (.33, -.92, .62), .055, LIME)
    arch(v, 0, Y, R + .035, Z, .40, 48, 128, VIOLET, 10, mirror=False); arch(v, 0, -Y, R + .035, Z, .46, 60, 150, DUSK, 10, mirror=False)
    # owl face
    v.loft([(1.5, .12, .98, 1.14, .8, .8), (1.36, .27, .93, 1.27, .75, .7), (1.08, .31, .95, 1.36, .6, .8), (.76, .2, .98, 1.27, .6, .8)], VIOLET, sub=3, bev=.03)
    f = at(.145, 1.435, 1.115) @ rot("Z", -24) @ rot("X", 12)
    v.lathe((0, 0, 0), "y", [(.165, -.06), (.17, 0), (.155, .03), (.14, .025)], LILAC, seg=20, m=f, mirror=True); v.lathe((0, .015, 0), "y", [(.142, 0), (.075, .012)], BLACK, seg=20, m=f, mirror=True, ends=False); v.lathe((0, .02, 0), "y", [(.07, 0), (.05, .035), (0, .045)], ("#0b0b10", .05, 0, .85), seg=14, m=f, mirror=True)
    with v.on("glow"): v.lathe((0, .03, 0), "y", [(.128, 0), (.078, .008)], STEEL, seg=20, m=f, mirror=True, ends=False)
    v.lathe((0, 1.5, 1.05), "y", [(.07, -.06), (.06, .03), (.03, .1), (0, .13)], BRASS, seg=8, m=at(0, 1.5, 1.05) @ rot("X", -40) @ at(0, -1.5, -1.05))
    for t, c, x in ((0, VIOLET, .22), (1, DUSK, .16)): v.slab([(1.24 - t * .06, 1.24), (1.02 - t * .05, 1.24), (.72 - t * .04, 1.56 - t * .07), (.84 - t * .05, 1.52 - t * .07)], x - .03, x + .03, c, plane="yz", m=at(.2, 0, 1.24) @ rot("Y", 20) @ at(-.2, 0, -1.24), mirror=True, bev=.014)
    with v.on("glass"): v.slab([(-.15, 0), (.15, 0), (.1, .24), (-.1, .24)], -.008, .008, PLASTIC, m=at(0, .98, 1.32) @ rot("X", 140), bev=0)
    # bars, dials
    v.pipe([(0, .74, 1.2), (.2, .74, 1.24), (.36, .68, 1.25), (.54, .58, 1.22)], .024, STEEL, seg=8, mirror=True); v.rod((.5, .605, 1.226), "x", .04, .2, RUBBER, seg=12, m=at(.5, .605, 1.226) @ rot("Z", -28) @ at(-.5, -.605, -1.226), mirror=True); v.lathe((0, .7, 1.26), "z", [(.08, -.02), (.08, .01), (.065, .015), (0, .01)], CHROME, seg=16)
    v.pipe([(.4, .7, 1.24), (.52, .8, 1.3)], .012, STEEL, seg=6, mirror=True); v.box((.56, .8, 1.33), (.15, .03, .08), VIOLET, mirror=True, bev=.012)
    # folded wings: three rows of feathers either side of the back wheel
    w = at(.24, -.3, .92) @ rot("Y", -16) @ rot("X", -6)
    for i, (c, z, k) in enumerate(((LILAC, -.03, 1.0), (VIOLET, .015, .82), (DUSK, .058, .62))):
        for j in range(3 - (i == 2)):
            x0 = .02 + j * .17 * k; L = (1.24 - j * .19) * k; W = .19 * k; v.slab([(x0, .02 - j * .06), (x0 + W * .9, -.05 - j * .08), (x0 + W * 1.25 + j * .02, -L * .55), (x0 + W * 1.1 + j * .05, -L * .9), (x0 + W * .75 + j * .06, -L), (x0 + W * .2 + j * .04, -L * .9)], z + j * -.012, z + .03 + j * -.012, c, m=w, mirror=True, bev=.007)
    v.bolts([(.1, -.12, .09), (.24, -.2, .08)], m=w, r=.02)
    # jets
    v.pipe([(.2, -.1, .4), (.4, -.34, .36), (.46, -.7, .4), (.46, -.95, .42)], .06, STEEL, seg=10, sub=4, mirror=True); v.clamp((.46, -.8, .41), "y", .062); v.nozzle((.46, -1.12, .42), .125, .34); v.lathe((.46, -.955, .42), "y", [(.09, 0), (.055, .025)], STEEL, seg=14, mirror=True, ends=False, wound=True)
    v.slab([(-.42, .47), (-1.0, .56), (-1.08, .64), (-.42, .62)], .44, .47, CARBON, plane="yz", mirror=True)
    v.text("top", "HOOT", (0, -1.02), .088, "#d6ff3a")
    wheel(v, R, .46, [([(.72, -.86), (.80, -1), (.90, -.92), (.97, -.62), (1, -.2), (1, .2), (.97, .62), (.90, .92), (.80, 1), (.72, .86)], ("tyre",) + RUBBER, 40), ([(.735, .84), (.70, .92), (.66, .8), (.65, .3), (.65, -.3), (.66, -.8), (.70, -.92), (.735, -.84)], STEEL, 36)], LIME)
    v.nodes += [("f", (0, Y, Z), False, (.86, 1, 1)), ("r", (0, -Y, Z), False, (1, 1, 1))]
    A = "#f1edff"
    v.shape("side", [(.52, .84), (.4, .9), (.06, .52), (.26, .2), (.36, .2), (.2, .52)], A); v.shape("side", [(-.6, 1.02), (-1.5, 1.2), (-1.5, 1.23), (-.6, 1.09)], "#d6ff3a")
    v.shape("top", [(.0, .98), (.22, .62), (.22, .5), (0, .84)], A, True); v.shape("top", [(0, .8), (.24, .44), (.24, .38), (0, .72)], "#d6ff3a", True); v.text("top", "OWL", (0, .3), .15, A)
    for y in (1.3, 1.18, 1.06): v.shape("top", [(0, y), (.12, y + .09), (.12, y + .05), (0, y - .05)], "#c3b2ff", True)
    v.panels("top", 0, .3, -1.4, 1.4, .2); v.panels("side", -1.4, 1.4, .2, 1.3, .2)
    return v


def sundae():
    """An ice cream van that somebody lowered, widened and fitted with a jet."""
    v = Vehicle("sundae", 33); v.glow = "#ff6fb5"
    hull = tube(v, [(1.52, .34, .36, .10), (1.44, .48, .37, .17), (1.2, .53, .39, .225), (.86, .53, .395, .235), (.45, .56, .40, .245), (.1, .61, .405, .248), (-.4, .62, .41, .25), (-1.1, .6, .42, .24), (-1.28, .52, .42, .19)], STRAW, seg=24, sub=2, fat=3.6)
    # cab, then the shop behind it
    v.cockpit([(1.30, .42, .50, .58, .9, 1), (1.0, .50, .54, .98, .82, 1), (.22, .52, .56, 1.06, .82, 1)], VANILLA, (.98, .24), MINT, .3, 1.25)
    tube(v, [(.28, .50, .78, .28), (.2, .555, .78, .31), (-.4, .57, .78, .32), (-1.02, .555, .78, .31), (-1.14, .49, .78, .26)], MINT, seg=24, sub=2, fat=5)
    tube(v, [(1.12, .38, 1.02, .03), (1.03, .49, 1.04, .05), (.3, .575, 1.07, .065), (-.5, .60, 1.08, .068), (-1.1, .575, 1.075, .065), (-1.21, .47, 1.06, .04)], VANILLA, seg=24, sub=2, fat=3)
    # strawberry sauce running down from the roof
    drip = [(.26, 1.08)]
    for i, (w, d) in enumerate(((.13, .10), (.11, .2), (.14, .07), (.1, .15), (.14, .24), (.12, .09), (.13, .18), (.12, .06), (.1, .13), (.13, .1))): y = drip[-1][0]; drip += [(y - .012, 1.03 - d * .8), (y - w * .3, 1.03 - d), (y - w * .7, 1.03 - d), (y - w + .012, 1.03 - d * .8), (y - w, 1.03)]
    v.slab(drip[:-1] + [(drip[-1][0], 1.08)], .565, .598, STRAW, plane="yz", mirror=True, bev=0)
    # hatches with a counter, striped awnings
    v.box((.572, -.04, .69), (.03, .46, .26), PLASTIC, mirror=True, bev=.01); v.box((.60, -.035, .565), (.13, .5, .03), CHROME, mirror=True, bev=.01)
    for i, c in enumerate((STRAW, VANILLA, MINT)): v.lathe((.615, .11 - i * .145, .58), "z", [(.022, 0), (.04, .075), (0, .075)], WAFER, seg=6, mirror=True); v.lathe((.615, .11 - i * .145, .665), "z", [(.042, -.01), (.042, .005), (.03, .035), (0, .045)], c, seg=8, mirror=True, ends=False)
    m = at(.585, 0, .87) @ rot("Y", 24)
    for i in range(4):      # between the mudguards
        y = -.235 + i * .13; c = VANILLA if i % 2 else STRAW; v.box((.15, y, 0), (.32, .13, .022), c, m=m, mirror=True, bev=0); v.lathe((.31, y, -.012), "x", [(.064, -.008), (.064, .008)], c, seg=8, m=m, mirror=True)
    # the giant cone
    c = at(0, -.42, 1.09) @ rot("X", 12) @ Matrix.Scale(.9, 4)
    v.lathe((0, 0, 0), "z", [(.21, .0), (.215, .05), (.17, .08), (.15, .05)], CHROME, seg=20, m=c); v.lathe((0, 0, 0), "z", [(.13, .02), (.225, .27), (.25, .27), (.255, .34), (.23, .35)], WAFER, seg=20, m=c)
    for i in range(10):
        for s in (-1, 1): a = i / 10 * 2 * math.pi; v.pipe([(math.cos(a + s * t * .62) * (.133 + t * .095), math.sin(a + s * t * .62) * (.133 + t * .095), .03 + t * .235) for t in (0, .5, 1)], .011, ("#a86a2c", .7, 0, 0), seg=3, sub=1, m=c)
    prof = [(.25, .33), (.30, .37), (.315, .43), (.29, .49), (.24, .51), (.25, .55), (.235, .61), (.18, .64), (.185, .675), (.165, .72), (.10, .745), (0, .76)]; v.lathe((0, 0, 0), "z", prof, ICECREAM, seg=20, m=c)
    v.lathe((0, 0, 0), "z", [(.21, .625), (.255, .60), (.255, .615), (.20, .66), (.205, .69), (.18, .735), (.11, .762), (0, .775)], SAUCE, seg=18, m=c)
    for i in range(7): q = i / 7 * 2 * math.pi + .3; L = (.08, .15, .05, .12, .17, .07, .11)[i]; v.pipe([(math.cos(q) * .245, math.sin(q) * .245, .615), (math.cos(q) * .268, math.sin(q) * .268, .575), (math.cos(q) * .275, math.sin(q) * .275, .575 - L * .5), (math.cos(q) * .318, math.sin(q) * .318, .545 - L)], .024, SAUCE, seg=5, sub=2, m=c)
    v.lathe((0, 0, .835), "z", [(0, -.085), (.06, -.065), (.092, 0), (.07, .06), (.025, .078), (0, .066)], CHERRY, seg=14, m=c); v.pipe([(0, 0, .9), (.02, -.02, .98), (.08, -.05, 1.04)], .01, ("#4c5a22", .6, 0, 0), seg=6, sub=3, m=c)
    v.box((.14, -.1, .74), (.09, .035, .34), WAFER, r=("Y", 24), m=c, bev=.01); v.pipe([(-.12, -.06, .68), (-.2, -.1, .98)], .03, STRAW, seg=8, m=c)
    # hundreds and thousands stuck to the roof
    for i in range(36):
        x, y = v.rnd.uniform(-.42, .42), v.rnd.uniform(-.8, .95)
        if math.hypot(x, y + .42) > .27: v.box((x, y, 1.146 - abs(x) ** 3 * .16 - max(0, y - .2) * .06), (.026, .085, .02), (STRAW, MINT, YELLOW, RED, BLUE)[i % 5], r=("Z", v.rnd.uniform(0, 180)), bev=0)
    # nose: round lamps, a grin of chrome, bumper
    v.lathe((.34, 1.45, .49), "y", [(.10, -.14), (.145, -.02), (.15, .05), (.135, .07), (.115, .065), (.11, .04)], CHROME, seg=18, mirror=True, ends=False)
    with v.on("glow"): v.lathe((.34, 1.45, .49), "y", [(.114, .045), (.07, .07), (0, .08)], STEEL, seg=16, mirror=True, ends=False)
    v.pipe([(.60, 1.24, .24), (.5, 1.52, .22), (.2, 1.62, .21), (0, 1.63, .21)], .036, CHROME, seg=8, sub=3, mirror=True)
    for z in (.31, .36, .41): v.box((0, 1.525, z), (.28 + (z - .31), .03, .02), CHROME, bev=.006)
    v.box((.61, .92, .93), (.05, .04, .1), STRAW, mirror=True, bev=.015); v.pipe([(.44, .88, .84), (.59, .9, .91)], .012, STEEL, seg=6, mirror=True)
    # back: jet, lollipop lamps, chrome strip, boost bottles
    v.nozzle((0, -1.36, .43), .2, .34, mirror=False); v.lathe((.40, -1.26, .38), "-y", [(.07, 0), (.075, .1), (.1, .12), (.1, .17), (.082, .17), (.07, .05), (0, .05)], COPPER, seg=14, mirror=True)
    v.lathe((.36, -1.12, .77), "-y", [(.12, 0), (.125, .04), (.105, .06), (.095, .05)], VANILLA, seg=18, mirror=True, ends=False)
    with v.on("glow"): v.lathe((.36, -1.12, .77), "-y", [(.096, .05), (.05, .068), (0, .075)], STEEL, seg=16, mirror=True, ends=False)
    v.box((0, -1.17, .75), (.34, .03, .2), CHROME, bev=.012); v.box((0, -1.187, .75), (.3, .012, .165), SAUCE, bev=.004)
    for i, k in enumerate((STRAW, VANILLA, MINT)): v.lathe(((i - 1) * .09, -1.19, .77), "-y", [(.036, 0), (.03, .014), (0, .02)], k, seg=12); v.slab([((i - 1) * .09 - .03, -.755), ((i - 1) * .09 + .03, -.755), ((i - 1) * .09, -.69)], 1.19, 1.202, WAFER, m=rot("X", 90) @ Matrix.Diagonal((1, -1, 1, 1)), bev=0)
    arch(v, .765, .86, .415, .35, .39, 14, 160, MINT, 11); arch(v, .80, -.78, .45, .395, .38, 12, 170, MINT, 12); band(v, .765, .86, .469, .35, .09, 15, 159, VANILLA, 11); band(v, .80, -.78, .504, .395, .1, 13, 169, VANILLA, 12)
    v.slab([(-.58, -1.1), (.58, -1.1), (.6, .2), (.52, .48), (.52, 1.4), (-.52, 1.4), (-.52, .48), (-.6, .2)], .10, .15, CARBON); v.pipe([hull(y, -8, .008) for y in (1.36, 1.1, .6, .1, -.4, -.9, -1.2)], .016, CHROME, seg=6, sub=2, mirror=True)
    with v.on("unseen"): v.wheels(.81, .86, .33, .30, .83, -.78, .37, .34, STRAW, body=.5, spokes=5, spring=MINT)      # its springs would hide behind the mudguards, so only the wheels are kept
    for y, z in ((.86, .33), (-.78, .37)):
        v.rod((0, y, z), "x", .04, 1.36, STEEL, seg=8, bev=0); v.lathe((.63, y, z), "x", [(.15, 0), (.15, .04), (.08, .05)], GUN, seg=12, mirror=True)
        for q in (-.16, .16): v.pipe([(.64, y, z + .06), (.42, y + q, z + .02)], .022, STEEL, seg=5, mirror=True)
    P, G, B = "#f27fb6", "#7fd9bb", "#6b2c17"
    v.shape("side", [(1.6, .3), (-1.4, .3), (-1.4, .22), (1.6, .22)], "#f7ead0"); v.text("side", "DRIP HAPPENS", (.12, .43), .084, "#f7ead0")
    v.shape("top", [(-.14, 1.7), (.14, 1.7), (.16, .9), (-.16, .9)], "#f7ead0"); v.text("top", "88", (0, 1.38), .17, B); v.text("top", "88", (0, .45), .36, P); v.text("top", "DRIP HAPPENS", (0, -.98), .095, "#c2447f")
    v.panels("side", -1.25, 1.4, .16, .62, .3); v.panels("top", .1, .55, 1.3, 1.5, .3)
    return v


VEHICLES = [tinrocket, nightowl, sundae]

# The bike's wheels carry a ring of light on each side. The shared build knows only paint on wheels, so the rings are added just before saving.
_save = __main__.save


def save_lit(name, root, drawn):
    if name == "nightowl":
        glow = next(o for o in root.children if o.name.startswith("glow")).data.materials[0]; r, h, n = .53 * .70, .23, 40; verts, faces = [], []
        for x, s in ((h * .97, 1), (-h * .97, -1)):
            b = len(verts); verts += [(x + (q - .5) * .012 * s, math.cos(i / n * 2 * math.pi) * r * k, math.sin(i / n * 2 * math.pi) * r * k) for q, k in ((0, .955), (1, 1.0), (0, 1.045)) for i in range(n)]
            faces += [[b + j * n + i, b + j * n + (i + 1) % n, b + (j + 1) * n + (i + 1) % n, b + (j + 1) * n + i][::s] for j in range(2) for i in range(n)]
        for o in [o for o in root.children if o.name.startswith("wheel_")]:
            me = bpy.data.meshes.new("glow_ring"); me.from_pydata(verts, [], faces); me.materials.append(glow); g = bpy.data.objects.new("glow_" + o.name, me); g.parent = o; bpy.context.scene.collection.objects.link(g); drawn += tris(g)
    _save(name, root, drawn)


__main__.save = save_lit
