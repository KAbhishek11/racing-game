"""Planes with something to look at in the middle: a float plane, a wooden biplane and a ring with wings."""
from __main__ import *

VARNISH, PLY, DARKWOOD, CLOTH = paint("#c98d48", .42, 0), ("#d8a662", .5, 0, .5), ("#8a5426", .46, 0, .6), paint("#ecdcb6", .62, 0)
SCARLET, SNOW, TWINE, BAKED = paint("#d9301c"), paint("#f0ede4", metal=0), ("#cbb58a", .9, 0, 0), paint("#c98238", .6, 0)
TANGERINE, IRON, SLATE = paint("#f07a12"), ("#5a5e66", .38, 1, 0), ("#2c3038", .42, .8, 0)


def airscrew(v, R, n, blade, tip, spinner, hub=.13, chord=.17):
    """A propeller round the origin, turning clockwise seen from the pilot's seat, so each blade's leading edge faces its own way down and forward."""
    with v.on("prop"):
        v.lathe((0, 0, 0), "y", [(hub * .9, -.1), (hub * 1.12, -.08), (hub * 1.12, .02), (hub, .1), (hub * .72, .2), (hub * .34, .27), (0, .29)], spinner, seg=16)
        v.lathe((0, 0, 0), "y", [(hub * 1.13, -.045), (hub * 1.18, -.04), (hub * 1.18, -.015), (hub * 1.13, -.01)], CHROME, seg=16, ends=False)
        prof = [(hub * .7, .42, 48), (R * .32, .8, 40), (R * .55, 1, 30), (R * .82, .92, 22), (R * .84, .91, 21.5), (R * .95, .66, 19), (R, .26, 18)]
        for i in range(n):
            m = rot("Y", i * 360 / n)
            for part, mat in ((prof[:4], blade), (prof[3:], tip)):
                verts, faces = [], []
                for r, c, a in part:
                    c *= chord / 2; a = math.radians(a); lead, thick = Vector((0, math.sin(a), -math.cos(a))), Vector((0, math.cos(a), math.sin(a)))
                    for u, t in ((1, 0), (.45, .02), (-.35, .016), (-1, 0), (-.35, -.008), (.45, -.01)): verts.append(tuple(Vector((r, 0, 0)) + lead * c * u + thick * t))
                for k in range(len(part) - 1): faces += [[k * 6 + j, k * 6 + (j + 1) % 6, k * 6 + 6 + (j + 1) % 6, k * 6 + 6 + j] for j in range(6)]
                faces += [list(range(6))[::-1], [(len(part) - 1) * 6 + j for j in range(6)]]; v.add(verts, faces, mat, bev=0, m=m)


def round_tip(x0, x1, front, back, r=.3, n=5):
    """Half a wing seen from above, square at the body and round at the end."""
    pts = [(x0, back), (x0, front)]
    for cy, a0, s in ((front - r, 90, 1), (back + r, 0, 1)): pts += [(x1 - r + math.cos(math.radians(a0 - i * 90 / n)) * r, cy + math.sin(math.radians(a0 - i * 90 / n)) * r) for i in range(n + 1)]
    return pts


def ring_part(v, prof, a0, a1, mat, n, c=(0, 0, 0), bev=.014, **k):
    """A piece of a hoop lying flat: prof is a closed outline of (radius, height), angles in degrees from the right wing towards the nose."""
    q = len(prof); verts = [(c[0] + math.cos(a) * r, c[1] + math.sin(a) * r, c[2] + z) for a in (math.radians(a0 + (a1 - a0) * i / n) for i in range(n + 1)) for r, z in prof]
    faces = [[i * q + j, i * q + (j + 1) % q, (i + 1) * q + (j + 1) % q, (i + 1) * q + j] for i in range(n) for j in range(q)] + [list(range(q))[::-1], [n * q + j for j in range(q)]]
    v.add(verts, faces, mat, bev=bev, seg=1, **k)


def jet(v, c, r, L, shell=STEEL, lip=COPPER, mirror=True):
    """A plain exhaust for the smaller pipes, a third of the triangles of v.nozzle."""
    v.lathe(c, "-y", [(r * .8, -L * .9), (r * .94, -L * .3), (r, L * .2), (r, L)], shell, seg=16, mirror=mirror, ends=False)
    v.lathe(c, "-y", [(r, L * .94), (r * 1.08, L), (r * 1.08, L * 1.18), (r * .88, L * 1.24)], lip, seg=16, mirror=mirror, ends=False)
    v.lathe(c, "-y", [(r * .88, L * 1.24), (r * .7, L * .3), (0, L * .3)], SOOT, seg=16, mirror=mirror, ends=False, wound=True)
    with v.on("glow"): v.lathe(c, "-y", [(r * .66, L * .33), (r * .3, L * .36)], STEEL, seg=14, mirror=mirror, ends=False, wound=True)


def disc(x, y, r, n=18, sy=1): return [(x + math.cos(i / n * 2 * math.pi) * r, y + math.sin(i / n * 2 * math.pi) * r * sy) for i in range(n)]


def puddle():
    """Tubby float plane: red over white, high wing, bare radial motor and two boats for feet."""
    v = Vehicle("puddle", 21); v.glow = "#ffc21f"
    v.loft([(1.42, .33, .24, .84, .8, .75), (1.0, .43, .14, .92, .74, .7), (.3, .47, .1, .96, .7, .7), (-.5, .40, .14, .9, .66, .7), (-1.3, .2, .34, .76, .6, .75), (-2.05, .07, .5, .68, .7, .8)], SCARLET, sub=3)
    # motor: a cowl ring, seven finned pots behind it
    v.lathe((0, 1.5, .54), "y", [(.37, -.16), (.43, -.12), (.45, .04), (.43, .15), (.385, .19), (.35, .15), (.34, -.07)], SNOW, seg=26, ends=False); v.lathe((0, 1.5, .54), "y", [(.44, -.1), (.458, -.09), (.462, -.03), (.452, -.02)], SCARLET, seg=26, ends=False); v.lathe((0, 1.42, .54), "y", [(.36, -.04), (.35, .02), (.2, .1), (.17, .22), (0, .24)], GUN, seg=20)
    for i in range(7):
        m = at(0, 1.55, .54) @ rot("Y", i * 360 / 7 + 13)
        v.lathe((0, 0, .1), "z", [(.05, .03), (.076, .05), (.052, .08), (.076, .11), (.052, .14), (.072, .19), (0, .22)], ("#9aa0a8", .34, 1, 0), seg=8, m=m); v.rod((.055, .07, .15), "z", .012, .17, CHROME, seg=5, bev=0, m=m)
    airscrew(v, .74, 3, SNOW, YELLOW, SCARLET, .14, .2); v.props = [("nose", (0, 1.8, .54), 1)]
    # cabin and the wing on top of it
    v.cockpit([(1.06, .22, .84, .94, .8, 1), (.74, .34, .82, 1.2, .74, 1), (.1, .36, .86, 1.24, .76, 1), (-.42, .27, .86, 1.0, .7, 1)], SCARLET, (.66, .3, -.1), BLUE, .72, 1.25); v.loft([(-.34, .30, .82, 1.13, .7, 1), (-.8, .21, .78, 1.0, .7, 1), (-1.38, .07, .7, .82, .7, 1)], SCARLET, sub=2, seg=1)
    m = v.wing([(0, -.18), (0, .84)] + round_tip(.3, 2.42, .84, -.18, .34)[2:], 1.29, .15, SNOW, tilt=3, bev=.06)
    v.slab([(.95, -.2), (2.05, -.2), (2.0, -.33), (.95, -.33)], -.02, .02, SCARLET, m=m, mirror=True); v.slab([(.3, -.2), (.9, -.2), (.9, -.31), (.3, -.31)], -.02, .02, SNOW, m=m, mirror=True)
    for x in (1.15, 1.8): v.box((x, -.22, -.04), (.05, .2, .06), GUN, m=m, mirror=True)
    v.slab([(-.36, .87), (.36, .87), (.4, .3), (.36, -.21), (-.36, -.21), (-.4, .3)], 1.215, 1.40, SCARLET, bev=.035); v.lathe((0, .28, 1.395), "z", [(.12, 0), (.12, .03), (.09, .045), (0, .045)], CHROME, seg=16)
    v.lathe((2.3, .42, 1.43), "y", [(.035, -.05), (.045, 0), (.03, .07), (0, .09)], ("#c4101c", .1, 0, .8), seg=10, mirror=True)
    v.pipe([(.44, .5, .3), (1.42, .42, 1.3)], .032, STEEL, sub=1, mirror=True); v.pipe([(.44, .1, .3), (1.42, .06, 1.3)], .028, STEEL, sub=1, mirror=True); v.pipe([(.93, .3, .78), (1.0, .25, .86), (1.02, .06, 1.27)], .014, GUN, mirror=True)
    # floats: planing step half way, little rudders, a ladder of struts
    v.loft([(2.1, .05, -.13, -.05, .8, .5), (1.75, .15, -.32, -.03, .8, .35), (1.0, .2, -.42, -.03, .8, .3), (.1, .2, -.42, -.04, .8, .3)], SNOW, sub=2, x=.84, mirror=True); v.loft([(.12, .19, -.35, -.04, .8, .4), (-.8, .16, -.3, -.05, .8, .4), (-1.55, .06, -.16, -.07, .8, .6)], SNOW, sub=2, x=.84, mirror=True)
    v.slab([(.74, 1.7), (.94, 1.7), (.98, .3), (.96, -.9), (.72, -.9), (.7, .3)], -.05, -.015, SCARLET, mirror=True); v.lathe((.84, 2.06, -.09), "y", [(.05, -.03), (.055, .03), (.03, .07), (0, .08)], RUBBER, seg=10, mirror=True)
    v.slab([(-1.72, -.32), (-1.5, -.3), (-1.48, .02), (-1.66, .02)], .825, .855, SCARLET, plane="yz", mirror=True); v.vent((.84, .9, -.008), .14, .22, 5)
    for y, y2 in ((1.05, .85), (-.35, -.2)): v.pipe([(.84, y, -.03), (.36, y2, .26)], .035, STEEL, sub=1, mirror=True); v.rod((0, y, -.12), "x", .026, 1.5, STEEL, seg=8)
    v.pipe([(.84, 1.0, -.02), (.4, -.12, .24)], .014, GUN, sub=1, mirror=True); v.pipe([(.84, -.3, -.02), (.42, .8, .26)], .014, GUN, sub=1, mirror=True); v.lathe((.84, 1.4, -.02), "z", [(.03, 0), (.025, .06), (.05, .075), (.05, .09), (0, .095)], CHROME, seg=8, mirror=True)
    # tail
    v.slab([(-2.14, .64), (-1.25, .72), (-1.42, .98), (-1.62, 1.3), (-1.82, 1.44), (-2.06, 1.4), (-2.18, 1.1)], -.04, .04, SCARLET, plane="yz", bev=.03); v.slab([(-2.3, .62), (-2.1, .62), (-2.12, 1.1), (-2.0, 1.36), (-2.18, 1.38), (-2.29, 1.2)], -.024, .024, SNOW, plane="yz")
    t = v.wing(round_tip(.05, .98, -1.42, -1.98, .2), .66, .07, SNOW, bev=.03); v.slab([(.14, -2.0), (.86, -2.0), (.82, -2.13), (.14, -2.13)], -.018, .018, SCARLET, m=t, mirror=True); v.pipe([(.04, -1.7, 1.2), (.7, -1.72, .7)], .009, STEEL, sub=1, mirror=True)
    # twin pipes for the boost
    v.pipe([(.3, 1.3, .3), (.46, 1.05, .34), (.52, .4, .38), (.51, -.3, .4)], .055, COPPER, mirror=True, sub=3); jet(v, (.5, -.52, .41), .13, .36); v.clamp((.515, -.1, .4), "y", .057)
    v.pipe([(.05, -.35, .95), (.05, -.42, 1.12)], .008, STEEL, sub=1); v.bolts([(.6, .6, .078), (1.42, .42, .078), (1.42, .06, .078)], m=m)
    # paint: red ends and a sash on the wing, a white wave along the side
    for s in (-1, 1):
        v.shape("top", [(s * 2.5, 1), (s * 1.92, 1), (s * 1.78, -.4), (s * 2.5, -.4)], "#d9301c"); v.shape("top", [(s * 1.84, 1), (s * 1.77, 1), (s * 1.63, -.4), (s * 1.70, -.4)], "#d9301c"); v.shape("top", [(s * .55, -1.3), (s * 1.1, -1.3), (s * 1.1, -2), (s * .8, -2)], "#d9301c")
    v.shape("top", [(.48, .9), (.66, .9), (.52, -.3), (.34, -.3)], "#1263d6", True)
    v.text("top", "7", (1.24, .18), .62, "#1263d6", mirror=True); v.text("top", "7", (0, .02), .26, "#f0ede4")
    v.shape("side", [(1.5, .24), (1.5, .5), (1.0, .56), (.4, .46), (-.3, .44), (-1.1, .56), (-1.9, .64), (-1.4, .42), (-.6, .24), (0, .16)], "#f0ede4"); v.text("side", "7", (-1.78, 1.06), .36, "#f0ede4")
    v.text("side", "BATH TOWEL AIR", (.55, -.14), .1, "#1263d6"); v.shape("side", [(2.2, -.1), (1.5, -.1), (1.3, -.3), (2.2, -.3)], "#d9301c"); v.text("side", "DUCK POWER", (-1.27, .53), .075, "#1263d6", -8)
    v.panels("top", 0, 2.4, -2, 1.4, .34); v.panels("side", -2, 1.4, .12, 1.0, .28); v.panels("side", -1.5, 2, -.4, 0, .3)
    return v


def biscuit():
    """Varnished wood, doped cloth and string, with a whole baked biscuit for a rudder and two fireworks tied on."""
    v = Vehicle("biscuit", 23); v.glow = "#ffb02a"; v.chip = ("#e2bd84", "#f0d9ae", 0)
    v.loft([(1.55, .2, .1, .56, .8, .8), (1.05, .28, .04, .64, .82, .8), (.2, .29, .02, .66, .84, .8), (-.7, .22, .1, .62, .84, .8), (-1.5, .12, .24, .54, .85, .85), (-2.05, .05, .32, .48, .9, .9)], VARNISH, sub=2, bev=.02)
    for y, w, zb, zt in ((1.3, .262, .06, .615), (-.62, .24, .08, .64), (-1.25, .165, .19, .57)): v.box((0, y, (zb + zt) / 2), (w * 2, .06, zt - zb), DARKWOOD, bev=.012)
    # turned nose block, motor on top
    v.lathe((0, 1.62, .33), "y", [(.24, -.12), (.27, -.08), (.27, .03), (.23, .1), (.13, .14), (0, .14)], DARKWOOD, seg=20); v.lathe((0, 1.6, .33), "y", [(.273, -.02), (.28, -.015), (.28, .015), (.273, .02)], BRASS, seg=20, ends=False)
    v.engine((0, 1.2, .67), (.34, .5, .3), pipes=BRASS, stacks=3); airscrew(v, .86, 2, DARKWOOD, BRASS, BRASS, .1, .23); v.props = [("nose", (0, 1.85, .33), 1)]
    # two cloth wings, ribs showing through, on wooden edges
    def cloth(x0, x1, front, back, z, tilt, piv, ribs):
        m = v.wing(round_tip(x0, x1, front, back, .26), z, .075, CLOTH, tilt=tilt, pivot=piv, bev=.03); n = round((x1 - x0 - .3) / .27)
        for i in range(n + 1): x = x0 + .06 + i * (x1 - x0 - .36) / n; v.box((x, (front + back) / 2 - .02, .038), (.022, front - back - .12, .018), CLOTH, m=m, mirror=True, bev=0)
        L = x1 - x0 - .22; v.rod((x0 + L / 2, front - .01, 0), "x", .046, L, DARKWOOD, seg=8, m=m, mirror=True); v.box((x1 - .012, (front + back) / 2, 0), (.05, front - back - .46, .09), DARKWOOD, m=m, mirror=True, bev=.018)
        v.slab([(x0 + .9, back - .01), (x1 - .3, back - .01), (x1 - .34, back - .14), (x0 + .9, back - .14)], -.016, .016, VARNISH, m=m, mirror=True); return m
    up = cloth(.3, 2.35, 1.12, .24, 1.22, 2, 0, 7); low = cloth(.26, 2.0, .78, -.06, .12, 4, .26, 6)
    v.slab([(-.32, 1.1), (.32, 1.1), (.32, .42), (-.32, .42)], 1.19, 1.26, VARNISH, bev=.02); v.box((0, .8, 1.29), (.3, .34, .08), BRASS, bev=.03, seg=2); v.lathe((0, .8, 1.32), "z", [(.05, 0), (.05, .03), (.035, .04), (0, .04)], CHROME, seg=12)
    zu, zl = lambda x: 1.22 + math.tan(math.radians(2)) * x, lambda x: .12 + math.tan(math.radians(4)) * (x - .26)
    posts = {}
    for x in (1.0, 1.8):
        for f, (yl, yu) in enumerate(((.62, .98), (.06, .4))): a, b = Vector((x, yl, zl(x) + .03)), Vector((x + .04, yu, zu(x) - .03)); posts[x, f] = (a, b); d = b - a; v.box((0, 0, d.length / 2), (.035, .075, d.length), DARKWOOD, m=Matrix.Translation(a) @ d.to_track_quat("Z", "Y").to_matrix().to_4x4(), mirror=True, bev=.012)
        for f in (0, 1): v.lathe(tuple(posts[x, f][1] + Vector((0, 0, .072))), "z", [(.03, 0), (.026, .015), (0, .018)], BRASS, seg=8, mirror=True)
    for f, y in ((0, .0), (1, .0)):
        foot, head = Vector((.27, (.62, .06)[f], .22)), Vector((.3, (.98, .4)[f], 1.19)); v.pipe([tuple(Vector((.24, (.75, .25)[f], .62))), tuple(head)], .024, DARKWOOD, mirror=True)
        for a, b in ((foot, posts[1.0, f][1]), (head, posts[1.0, f][0]), (posts[1.0, f][0], posts[1.8, f][1]), (posts[1.0, f][1], posts[1.8, f][0])): v.pipe([tuple(a), tuple(b)], .010, TWINE, seg=4, sub=1, mirror=True)
    # open cockpit with somebody in it
    v.lathe((0, -.1, .655), "z", [(.2, 0), (.215, .03), (.19, .05), (.165, .03), (.16, -.02)], SEAT, seg=20, ends=False); v.lathe((0, -.1, .64), "z", [(.165, .01), (0, .012)], SOOT, seg=16, ends=False, wound=True)
    v.lathe((0, -.12, .87), "z", [(.05, -.2), (.13, -.13), (.105, -.1), (.125, -.03), (.128, .02), (.1, .09), (.05, .125), (0, .13)], ("#7a4a22", .6, 0, .2), seg=16); v.lathe((.05, 0, .89), "y", [(.045, -.02), (.05, .01), (.035, .018), (0, .018)], CHROME, seg=12, mirror=True); v.lathe((0, -.12, .89), "z", [(.127, -.018), (.133, -.01), (.133, .01), (.127, .018)], RUBBER, seg=16, ends=False)
    v.pipe([(.1, -.2, .74), (0, -.26, .73), (-.06, -.42, .8), (-.03, -.62, .77), (-.1, -.8, .82)], .035, RED, seg=6, sub=2)
    with v.on("glass"): v.slab([(-.17, 0), (.17, 0), (.12, .17), (-.12, .17)], -.008, .008, PLASTIC, m=at(0, .14, .66) @ rot("X", 62))
    # wheels on a wire axle
    for x in (.62,): v.lathe((x, .72, -.2), "x", [(.0, -.045), (.13, -.045), (.15, -.06), (.2, -.05), (.215, 0), (.2, .05), (.15, .06), (.13, .045), (.05, .05), (.04, .075), (0, .075)], RUBBER, seg=18, mirror=True); v.lathe((x, .72, -.2), "x", [(.145, .056), (.14, .066), (.05, .07), (0, .07)], VARNISH, seg=16, mirror=True)
    v.rod((0, .72, -.2), "x", .022, 1.3, STEEL, seg=8); v.pipe([(.5, .72, -.2), (.2, .95, .1)], .026, DARKWOOD, sub=1, mirror=True); v.pipe([(.5, .72, -.2), (.2, .45, .08)], .026, DARKWOOD, sub=1, mirror=True); v.pipe([(0, -1.75, .36), (0, -1.95, .12), (0, -2.1, .06)], .022, STEEL)
    # the biscuit: crimped edge, pricked with a fork, iced on both sides
    c, R = (-1.92, .92), .43; v.slab([(c[0] + math.cos(i / 40 * 2 * math.pi) * R * (1 + .04 * math.cos(i * math.pi / 2)), c[1] + math.sin(i / 40 * 2 * math.pi) * R * (1 + .04 * math.cos(i * math.pi / 2))) for i in range(40)], -.055, .055, BAKED, plane="yz", bev=.03)
    v.lathe((.048, c[0], c[1]), "x", [(.335, 0), (.33, .012), (.31, .018), (0, .02)], paint("#e3ab5e", .62, 0), seg=20, mirror=True); v.slab([(-2.1, .42), (-1.3, .5), (-1.62, .66), (-2.02, .62)], -.035, .035, VARNISH, plane="yz")
    for i in range(10): a = i / 10 * 2 * math.pi; v.lathe((.066, c[0] + math.cos(a) * .25, c[1] + math.sin(a) * .25), "x", [(.024, .004), (0, .005)], ("#6b3c14", .8, 0, 0), seg=8, mirror=True, ends=False, wound=True)
    t = v.wing(round_tip(.05, .92, -1.45, -1.95, .2), .5, .06, CLOTH, bev=.025); v.slab([(.1, -1.97), (.8, -1.97), (.76, -2.12), (.1, -2.12)], -.016, .016, VARNISH, m=t, mirror=True); v.rod((.43, -1.45, .5), "x", .036, .74, DARKWOOD, seg=8, mirror=True);
    # fireworks tied to the sides
    v.lathe((.42, -.55, .36), "y", [(.115, -.5), (.12, -.49), (.12, .38), (.135, .39), (.075, .56), (0, .7)], RED, seg=18, mirror=True)
    for y in (-.98, -.66, -.48, -.12, .06): v.lathe((.42, y, .36), "y", [(.1235, -.04), (.1235, .04)], CREAM, seg=18, mirror=True, ends=False)
    jet(v, (.42, -1.06, .36), .1, .2, SOOT)
    for y in (-.84, -.3):
        v.lathe((.42, y, .36), "y", [(.122, -.03), (.139, -.016), (.128, 0), (.139, .016), (.122, .03)], TWINE, seg=14, mirror=True, ends=False)
        v.pipe([(.42, y, .5), (.3, y + .02, .58), (.1, y, .66), (0, y, .67)], .014, TWINE, seg=5, sub=2, mirror=True)
    # grain, a name in poker work, and a biscuit on each wing for a badge
    r = random.Random(5)
    for i in range(46): x, y, L = r.uniform(-.27, .27), r.uniform(-1.9, 1.5), r.uniform(.2, .7); v.shape("top", [(x, y), (x + .004, y + L * .5), (x, y + L), (x + .009, y + L * .5)], "#a36a2c")
    for i in range(70): y, z, L = r.uniform(-2, 1.4), r.uniform(.05, .62), r.uniform(.2, .8); v.shape("side", [(y, z), (y + L * .5, z + .004), (y + L, z), (y + L * .5, z + .009)], "#a36a2c")
    for s in (-1, 1):
        x, y = s * 1.5, .7; v.shape("top", [(x + math.cos(i / 40 * 2 * math.pi) * .33 * (1 + .04 * math.cos(i * math.pi / 2)), y + math.sin(i / 40 * 2 * math.pi) * .33 * (1 + .04 * math.cos(i * math.pi / 2))) for i in range(40)], "#b06a26"); v.shape("top", disc(x, y, .265, 28), "#dfa353")
        for k in range(8): v.shape("top", disc(x + math.cos(k * math.pi / 4) * .19, y + math.sin(k * math.pi / 4) * .19, .024, 10), "#6b3c14")
        v.shape("top", disc(x, y, .024, 10), "#6b3c14"); v.shape("top", [(s * 2.4, 1.2), (s * 2.12, 1.2), (s * 2.12, .1), (s * 2.4, .1)], "#c4452a"); v.shape("top", [(s * 2.05, 1.2), (s * 1.99, 1.2), (s * 1.99, .1), (s * 2.05, .1)], "#c4452a"); v.shape("top", [(s * .95, -1.4), (s * .7, -1.4), (s * .7, -2), (s * .95, -2)], "#c4452a")
    v.text("side", "DUNK & SONS", (.74, .33), .12, "#5a2f10"); v.text("side", "2 SUGARS", (-.2, .14), .06, "#5a2f10"); v.text("side", "TEA TIME", (c[0], c[1]), .072, "#7a3f12"); v.text("top", "No 5", (.72, .66), .17, "#5a2f10", mirror=True)
    return v


def ringwing():
    """A hoop with wings: orange plates on an iron ring, the pilot out in front and three jets behind."""
    v = Vehicle("ringwing", 29); v.glow = "#ffd34a"; O, Z = (0, .05), .2
    ring = lambda prof, a0, a1, mat, n, **k: ring_part(v, prof, a0, a1, mat, n, (0, O[1], Z), **k)
    for a in range(0, 360, 90): ring([(.70, -.13), (1.0, -.13), (1.05, -.04), (1.05, .06), (1.0, .11), (.72, .11), (.66, .04), (.66, -.06)], a, a + 90.01, IRON, 10, bev=0)
    for a0, a1 in ((8, 58), (122, 172), (188, 226), (314, 352)): ring([(.80, -.17), (1.04, -.17), (1.12, -.05), (1.12, .07), (1.03, .165), (.80, .165)], a0, a1, TANGERINE, 8)
    for a in (64, 90, 116, 234, 252, 288, 306):   # clamps where the plates stop
        ring([(.64, -.16), (1.08, -.16), (1.11, 0), (1.08, .15), (.64, .15)], a - 2.6, a + 2.6, SLATE, 1, bev=.012)
    for i in range(30):
        a = i * 12 + 6; m = at(0, O[1], Z) @ rot("Z", a); v.box((.665, 0, 0), (.03, .05, .15), STEEL if i % 2 else GUN, m=m, bev=0)
    with v.on("glow"): v.lathe((0, O[1], Z), "z", [(.648, -.022), (.64, 0), (.648, .022)], STEEL, seg=48, ends=False); v.lathe((0, O[1], Z), "z", [(.748, .114), (.772, .114)], STEEL, seg=48, ends=False)
    v.pipe([(math.cos(math.radians(a)) * .9, O[1] + math.sin(math.radians(a)) * .9, Z + .135) for a in range(60, 121, 6)], .022, COPPER, seg=6, sub=1); v.pipe([(math.cos(math.radians(a)) * .97, O[1] + math.sin(math.radians(a)) * .97, Z + .13) for a in range(232, 309, 7)], .02, HOSE, seg=6, sub=1)
    # cabin on the front of the ring
    v.loft([(2.35, .06, .12, .2, .8, .8), (1.95, .17, .02, .28, .7, .8), (1.4, .28, -.05, .4, .66, .8), (.98, .3, -.04, .4, .7, .8), (.76, .22, .02, .34, .8, .85)], TANGERINE, sub=2)
    v.cockpit([(1.98, .1, .22, .3, .7, 1), (1.6, .19, .28, .56, .6, 1), (1.2, .19, .32, .58, .6, 1), (.9, .14, .32, .44, .7, 1)], TANGERINE, (1.66, 1.3), CREAM, .55, 1); v.loft([(1.0, .165, .28, .5, .65, 1), (.72, .11, .22, .34, .7, 1)], TANGERINE, sub=1, seg=1); v.lathe((0, 2.33, .16), "y", [(.06, -.04), (.055, .05), (.025, .08), (.018, .32), (0, .33)], STEEL, seg=10)
    v.slab([(.2, 1.72), (.62, 1.36), (.62, 1.26), (.26, 1.3)], .1, .13, SLATE, mirror=True); v.box((.235, 1.35, .14), (.05, .3, .13), PLASTIC, mirror=True)
    for i in range(3): v.box((.262, 1.27 + i * .08, .14), (.02, .04, .1), BRASS, r=("X", 25), mirror=True, bev=0)
    # long thin wings, a post at each end
    m = v.wing([(.88, .62), (1.25, .36), (2.62, -.62), (2.62, -.86), (1.2, -.5), (.88, -.5)], .2, .12, TANGERINE, tilt=5, pivot=.88, bev=.045)
    v.slab([(1.0, .52), (1.25, .34), (2.6, -.63), (2.6, -.69), (1.25, .24), (1.0, .4)], .045, .072, SLATE, m=m, mirror=True, bev=.01); v.slab([(1.3, -.55), (2.45, -.84), (2.45, -.93), (1.3, -.68)], -.016, .016, SLATE, m=m, mirror=True)
    for x in (1.5, 2.15): v.box((x, -.6 - (x - 1.3) * .24, -.06), (.05, .26, .06), GUN, m=m, mirror=True)
    v.lathe((2.62, -.74, 0), "z", [(.05, -.42), (.035, -.4), (.05, -.1), (.075, -.06), (.075, .08), (.05, .12), (.028, .5), (.012, .55), (0, .55)], IRON, seg=12, m=m, mirror=True)
    with v.on("glow"): v.lathe((2.62, -.74, .12), "z", [(.056, 0), (.058, .03), (.05, .05)], STEEL, seg=12, m=m, mirror=True)
    v.vent((1.42, -.12, .064), .26, .28, 5, m=m, rotz=-14); v.bolts([(1.06, .2, .062), (1.8, -.28, .062)], m=m); v.box((1.0, .05, .2), (.2, .5, .34), SLATE, bev=.04, mirror=True, seg=2)
    # three jets: a big one in the middle on a yoke
    v.loft([(-.72, .16, .06, .4, .8, .85), (-1.05, .22, 0, .5, .75, .85), (-1.45, .19, .04, .44, .8, .85)], TANGERINE, sub=2); v.vent((0, -1.1, .5), .2, .32, 5, mirror=False); v.nozzle((0, -1.62, .24), .21, .46, mirror=False)
    v.intake((.52, -.72, .4), .17, .4, SLATE); v.loft([(-.84, .15, .24, .56, .8, .85), (-1.2, .14, .26, .54, .8, .85)], TANGERINE, sub=2, x=.52, mirror=True); jet(v, (.52, -1.36, .4), .15, .36); v.pipe([(.2, -1.2, .3), (.3, -1.16, .42), (.4, -1.1, .42)], .035, COPPER, sub=3, mirror=True); v.pipe([(.2, -.9, .42), (.3, -.95, .54), (.42, -.92, .54)], .022, HOSE, seg=6, sub=2, mirror=True)
    v.slab([(-1.42, .5), (-.8, .54), (-1.12, 1.02), (-1.4, 1.02)], .5, .54, TANGERINE, plane="yz", mirror=True, bev=.018); v.bolts([(.54, -1.28, .72), (.54, -1.0, .66)], axis="x")
    for a in (14, 50, 130, 166, 207, 333): a = math.radians(a); v.bolts([(math.cos(a) * .98, O[1] + math.sin(a) * .98, Z + .165)], mirror=False)
    # paint
    for s in (-1, 1):
        for x0, x1, c in ((1.98, 2.36, "#ecebe6"), (2.42, 2.52, "#ecebe6")): v.shape("top", [(s * x0, .4), (s * x1, .4), (s * x1, -1), (s * x0, -1)], c)
        for k in range(4): v.shape("top", [(s * (1.02 + k * .1), .75), (s * (1.07 + k * .1), .75), (s * (.99 + k * .1), .3), (s * (.94 + k * .1), .3)], INK)
    v.text("top", "360", (1.72, -.3), .19, INK, -32, mirror=True); v.text("top", "HOOP DREAMS", (0, 1.06), .055, "#ecebe6"); v.shape("top", [(-.08, 2.4), (.08, 2.4), (.2, 1.9), (-.2, 1.9)], "#ecebe6"); v.text("top", "O", (0, 2.04), .14, INK); v.text("top", "LOST SOCK LAB", (.0, -.86), .05, INK)
    v.text("side", "LOST SOCK", (1.3, .27), .075, INK); v.shape("side", [(1.9, 0), (1.72, 0), (1.86, .4), (2.04, .4)], "#ecebe6"); v.text("side", "360", (-1.22, .8), .2, "#ecebe6"); v.shape("side", [(-1.5, .5), (-.7, .5), (-.84, .58), (-1.5, .58)], INK)
    v.panels("top", 0, 2.6, -1.4, 2.2, .28); v.panels("side", -1.4, 2.2, -.05, 1.0, .24)
    return v


VEHICLES = [puddle, biscuit, ringwing]
FLYERS = {"puddle", "biscuit", "ringwing"}
