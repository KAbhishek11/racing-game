"""Parts for cars (on the roof, the bonnet, the boot) and for bikes (on the rider's helmet, behind the seat). See kit.py for how to run it.
What sits on a helmet is drawn on a ball of radius HEAD whose top is the origin; its foot goes a little into it."""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import *
from props import BACK, BRASS, STEEL

FORE = rot("X", -90)     # lays a shape drawn along z forward: its z runs to the nose, its y down
HEAD = .42
HERE = os.path.dirname(os.path.abspath(__file__))
CHROME = Look("#dfe3e6", .1, 1, layers=[tone(.1, 8), grain(30, .0006, .16), scratches("#ffffff", .25, 1, (50, 5, 50), .3), grime("#26221f", .75, .6)], round=.006)
RUBBER = Look("#1a1a1c", .72, layers=[tone(.3, 9), grain(90, .001), scuff("#55524f", .6), spots("#6f675c", .3, 20)], round=.005)
DARK = Look("#0b0b0c", .85, layers=[tone(.4, 9)], round=0, shade=.4)


def on_head(fore=0, side=0, lift=0):
    """Stands a shape on the helmet, so many degrees forward and to the right of its top."""
    return at(0, 0, -HEAD) @ rot("X", -fore) @ rot("Y", side) @ at(0, 0, HEAD + lift)
def rounded(w, d, r, n=3):
    """The points of a rounded rectangle, anticlockwise."""
    return [(x * (w / 2 - r) + math.cos(a) * r, y * (d / 2 - r) + math.sin(a) * r) for q, (x, y) in enumerate(((1, 1), (-1, 1), (-1, -1), (1, -1))) for a in np.radians(q * 90 + np.linspace(0, 90, n))]
def tower(t, rows, look, n=3, **k):
    """A box from stacked rounded rectangles: (z, width, depth, radius[, y])."""
    return t.grid([[(x, y + (r[4] if len(r) > 4 else 0), r[0]) for x, y in rounded(r[1], r[2], r[3], n)] for r in rows], look, closed=True, ends=k.pop("ends", True), **k)
def arch(y, w, h, e=.62, n=13, z=0): return [(math.copysign(abs(math.cos(a)) ** e, math.cos(a)) * w / 2, y, z + abs(math.sin(a)) ** e * h) for a in np.linspace(0, PI, n)]
def bolt(t, m, r=.014, look=STEEL): t.lathe([(r, 0), (r * .92, r * .8), (0, r)], look, 6, m=m, weight=.8)
def stitches(S, a, where, along, color="#e8d9b8", every=95): over(S, S.N.mul(S.N.between(a, where - .0025, where + .0025, .001), S.N.math("GREATER_THAN", S.N.fract(S.N.mul(along, every / 4)), .35)), color, h=.0012)


# ---------------------------------------------------------------- cars, on top
def lamps():
    t = Toy("lamps", 2); t.pipe([(x, 0, .058) for x in (-.5, .5)], .02, CHROME, 10); [t.lathe([(0, 0), (.026, .0), (.026, .024), (.02, .028)], RUBBER, 10, m=at(s * .486, 0, .058) @ rot("Y", 90 * s)) for s in (-1, 1)]
    for s in (-1, 1): t.box(.085, .13, .018, RUBBER, m=at(s * .3, 0, .009)); t.box(.05, .062, .05, CHROME, m=at(s * .3, 0, .043), bev=.008); bolt(t, at(s * .3, .045, .018), .013); bolt(t, at(s * .3, -.045, .018), .013)
    def lens(S):
        N = S.N; over(S, N.inv(N.step(S.r, .02, .098)), "#ffe9a6"); over(S, N.between(S.r, .028, .05, .008), "#ffd673"); over(S, N.inv(N.step(S.r, .012, .02)), "#fffdf0"); over(S, N.step(S.r, .088, .1), "#7d5a22")
        rib = N.sin(N.mul(S.x, 2 * PI / .0135)); S.h = N.add(S.h, N.mul(rib, .0016), N.mul(N.between(S.y, -.0035, .0035, .001), .003)); over(S, N.mul(N.step(rib, .3, 1), .35), "#c98f2f")
    glass = Look("#f6b945", .07, layers=[lens, spots("#6d5b3c", .12, 40, .5)], round=0, shade=.3)
    shell = Look("#1d1e21", .38, .2, layers=[lambda S: setattr(S, "h", S.N.add(S.h, S.N.mul(S.N.sin(S.N.mul(S.r, 2 * PI / .012)), S.N.between(S.r, .034, .064, .002), .002))), tone(.25, 12), grain(90, .0007), scuff("#8a8c90", .7, 26, .4), spots("#6a6258", .2, 30)], round=.004)
    for x in (-.36, -.12, .12, .36):
        m = at(x, .0, .19) @ FORE; t.lathe([(.012, .05), (.014, .085)], CHROME, 8, m=at(x, 0, 0), weight=.6)
        t.lathe([(0, -.062), (.066, -.06), (.08, -.048), (.1, .012), (.106, .026)], shell, 20, m=m, weight=1.1); t.lathe([(.1, .014), (.1155, .02), (.1155, .056), (.1, .056)], CHROME, 20, m=m, weight=1.2); t.lathe([(.101, .054), (.07, .066), (0, .073)], glass, 20, m=m, weight=1.5); t.lathe([(.026, 0), (.024, .01), (0, .014)], CHROME, 6, m=m @ at(0, 0, -.061) @ rot("X", 180))
    cable = Look("#a3201a", .5, layers=[tone(.2, 20)], round=0); t.pipe([(x + d, y, z) for x in (-.36, -.12, .12) for d, y, z in ((0, -.066, .172), (.04, -.07, .11), (.12, -.05, .088), (.2, -.07, .11))] + [(.36, -.066, .172)], .0075, cable, 4, weight=.5); return t


def scoop():
    t = Toy("scoop", 3); W = .44
    def skin(S):
        N = S.N; lou = N.fract(N.mul(N.add(S.y, .2), 1 / .062)); on = N.mul(N.between(S.y, -.2, -.014, .001), N.between(N.abs(S.x), .02, .13, .004)); slot = N.mul(on, N.between(lou, .3, .62, .06)); S.h = N.add(S.h, N.mul(on, lou, .008)); over(S, slot, "#0c0b0b", .8, 0)
        rivet = N.math("SQRT", N.add(N.math("POWER", N.mul(N.add(N.fract(N.mul(S.y, 12)), -.5), 1 / 12), 2), N.math("POWER", N.add(S.z, -.022), 2))); over(S, N.inv(N.step(rivet, .0055, .0075)), "#c9cdd0", .25, h=.003)
    metal = CHROME.but("#d9dde0", rough=.13); metal.layers.insert(0, skin)
    outer = [(.285, .425, .2), (.29, .438, .207), (.275, .446, .211), (.245, .438, .205), (.12, .43, .2), (0, .415, .182), (-.12, .39, .147), (-.23, .35, .095), (-.31, .3, .036), (-.335, .28, .008)]
    t.grid([arch(y, w, h, z=.008, n=15) for y, w, h in outer], metal, angle=60, weight=1.1)
    throat = Look("#b3151c", .4, layers=[lambda S: over(S, S.N.inv(S.N.step(S.y, .12, .25)), "#050505", .9), tone(.2, 8)], round=0, shade=.5); t.grid([arch(y, w, h, z=.012, n=15)[::-1] for y, w, h in ((.285, .425, .195), (.24, .405, .185), (.1, .38, .16))], throat, angle=70); t.grid([arch(.1, .38, .16, z=.012, n=15)[::-1], [(0, .1, .06)] * 15], DARK, weight=.2); t.add([(-.21, .284, .012), (.21, .284, .012), (.19, .1, .012), (-.19, .1, .012)], [(0, 1, 2, 3)], throat, wound=True, weight=.4)
    mesh = Look("#8d9296", .35, 1, layers=[lambda S: over(S, S.N.max(S.N.math("LESS_THAN", S.N.abs(S.N.sin(S.N.mul(S.N.add(S.x, S.z), 95))), .8), 0) and S.N.mul(S.N.step(S.N.abs(S.N.sin(S.N.mul(S.N.add(S.x, S.z), 95))), .3, .5), S.N.step(S.N.abs(S.N.sin(S.N.mul(S.N.add(S.x, S.N.mul(S.z, -1)), 95))), .3, .5)), "#040404", .95, 0, h=-.004)], round=0, shade=.3); g = arch(.215, .4, .183, z=.012, n=15); t.add([(0, .215, .012)] + g, [(0, i + 1, i + 2)[::-1] for i in range(14)], mesh, wound=True, weight=1.1)
    t.grid([[(x, y * .5 + .5 * y - .02, z) for x, y in rounded(.47, .68, .07, 4)] for z in (0, .014)], RUBBER, closed=True, ends=True, weight=.5); return t


def sign():
    t = Toy("sign", 4); c = .03; art = os.path.join(HERE, "prints", "taxi.png")
    def chequers(S):
        N = S.N; q = N.math("PINGPONG", N.add(N.math("FLOOR", N.mul(N.add(S.x, 9.0), 1 / c)), N.math("FLOOR", N.mul(N.add(S.y, 9.0), 1 / c)), N.math("FLOOR", N.mul(N.add(S.z, -.052), 1 / c))), 1); row = N.between(S.z, .052, .112, .0008); over(S, N.mul(row, N.math("GREATER_THAN", q, .5)), "#17130f"); over(S, N.max(N.between(S.z, .047, .051, .0006), N.between(S.z, .113, .117, .0006)), "#17130f")
    def word(side): return printed(art, lambda S: S.N.add(.5, S.N.mul(S.x, side / .56)), lambda S: S.N.max(S.N.mul(S.N.add(S.z, -.128), 1 / .118), S.N.mul(S.N.math("GREATER_THAN", S.N.mul(S.y, side), 0), 9)), .4)
    box = Look("#f6e6b4", .26, layers=[lambda S: over(S, S.N.mul(S.N.step(S.z, .11, .2), S.N.inv(S.N.step(S.N.abs(S.x), .08, .34)), .7), "#fff7d8"), chequers, word(1), word(-1), tone(.08, 6), seam("z", .04, .003, -.002), spots("#a08a5a", .2, 30, .6), scuff("#fffbe8", .4, 26, .5), grime("#5a4a30", .6)], round=.012, shade=.5)
    tower(t, [(.03, .7, .222, .04), (.05, .7, .22, .04), (.12, .694, .2, .04), (.24, .672, .158, .036), (.262, .65, .136, .034), (.27, .61, .1, .03)], box, 4, weight=1.4)
    tower(t, [(.006, .7, .236, .046), (.016, .724, .25, .05), (.03, .724, .25, .05), (.036, .7, .23, .046)], CHROME, 4, weight=.8); [t.lathe([(0, 0), (.036, 0), (.036, .012)], RUBBER, 12, m=at(x, y, 0), weight=.5, wound=False) for x in (-.27, .27) for y in (-.07, .07)]
    [t.lathe([(.013, .0), (.011, .005), (0, .006)], CHROME, 8, m=at(x, 0, .27)) for x in (-.26, .26)]; return t


def cases():
    t = Toy("cases", 5); t.quality = 58; wood = Look("#a8733c", .55, layers=[grain(1, .0012, .1, (60, 5, 60)), lambda S: over(S, S.N.mul(S.N.noise(S.p, 1, .45, .7, 4, (4, 70, 70)), .6), "#6d4320"), grime("#3a2414", .6), scuff("#d9b07c", .7)], round=.004)
    for s in (-1, 1): t.pipe([(s * .32, -.5, .072), (s * .32, .5, .072)], .015, CHROME, 8); [(t.box(.05, .06, .012, RUBBER, m=at(s * .32, y, .006)), t.lathe([(.017, .01), (.012, .02), (.012, .06)], CHROME, 8, m=at(s * .32, y, 0))) for y in (-.36, .36)]
    for i in range(6): t.box(.68, .062, .014, wood, m=at(0, -.42 + .168 * i, .092), bev=.003)
    for y in (-.49, .49): t.pipe([(-.32, y, .072), (-.325, y, .13), (-.29, y, .165), (.29, y, .165), (.325, y, .13), (.32, y, .072)], .012, CHROME, 7, 2)
    def case(w, d, h, color, dark, cap, m, seed, label=None):
        def hide(S):
            N = S.N; ax, ay, az = N.abs(S.x), N.abs(S.y), N.abs(S.z); k = .042
            stitches(S, N.add(h / 2, N.mul(az, -1)), .016, N.add(S.x, S.y), "#ead9b0", 300); over(S, N.between(S.z, h * .14 - .003, h * .14 + .003, .001), dark, .8, h=-.004)
            if label: a, b, r, q = label; e = N.math("SQRT", N.add(N.math("POWER", N.add(S.x, -a), 2), N.math("POWER", N.add(S.y, -b), 2))); up = N.math("GREATER_THAN", S.z, h / 2 - .01); over(S, N.mul(up, N.inv(N.step(e, r, r + .002))), "#ecdfbd", .7, h=.001); over(S, N.mul(up, N.between(e, r * .72, r * .86, .001)), q); over(S, N.mul(up, N.inv(N.step(e, r * .42, r * .42 + .002))), q)
            over(S, N.math("GREATER_THAN", N.add(N.math("GREATER_THAN", ax, w / 2 - k), N.math("GREATER_THAN", ay, d / 2 - k), N.math("GREATER_THAN", az, h / 2 - k)), 2.5), cap, .5, h=.004)
        stuff_ = Look(color, .5, layers=[hide, tone(.24, 9), grain(75, .0022, .15), grain(18, .002), spots(dark, .35, 16, .7), scuff("#d8b98a", .75, 24, .8), grime("#23160c", .7)], round=.008); t.box(w, d, h, stuff_, m=m, bev=.018, seg=2, weight=1.2)
        for s in (-1, 1): t.box(.036, .012, .034, BRASS, m=m @ at(s * w * .3, -d / 2 - .004, h * .14), bev=.004)
        t.pipe([(-.055, -d / 2, -.0), (-.05, -d / 2 - .03, -.004), (.05, -d / 2 - .03, -.004), (.055, -d / 2, 0)], .009, Look(dark, .5, layers=[tone(.2, 20)]), 6, 2, m=m)
    def strap(x0, y, w, z0, z1, wide=.034):
        hide = Look("#3a2113", .6, layers=[tone(.3, 14), grain(80, .001), lambda S: (stitches(S, S.y, wide / 2 - .005 + y, S.x, "#c9a36a", 200), stitches(S, S.y, y - wide / 2 + .005, S.x, "#c9a36a", 200)), scuff("#8a6440", .7)], round=.003); a = [(x0 + w / 2, z0), (x0 + w / 2 + .003, z1 - .01), (x0 + w / 2 - .012, z1 + .004), (x0 - w / 2 + .012, z1 + .004), (x0 - w / 2 - .003, z1 - .01), (x0 - w / 2, z0)]; t.grid([[(x, y + q * wide / 2, z) for x, z in a] for q in (1, -1)], hide, angle=80); t.pipe([(p * .024, q * .026, 0) for p, q in ((-1, -1), (1, -1), (1, 1), (-1, 1))], .005, BRASS, 5, closed=True, m=at(x0 + w * .22, y, z1 + .008))
    case(.6, .46, .16, "#9a5a27", "#4d2a12", "#c9a05a", at(0, .235, .181), 1); case(.5, .4, .21, "#1f4a43", "#0e2522", "#b98d4a", at(.03, -.235, .206) @ rot("Z", -3), 2, (-.13, .07, .06, "#c23a24")); case(.42, .3, .13, "#a3231f", "#4a0d0c", "#d9b266", at(-.03, .235, .328) @ rot("Z", 9), 3, (.1, .03, .055, "#1c5a8a"))
    strap(0, .13, .612, .1, .262); strap(0, .345, .612, .1, .262); strap(.03, -.235, .52, .1, .313); t.pipe([(-.3, .235, .1), (-.302, .235, .25), (-.245, .235, .385), (-.2, .235, .398), (.14, .235, .398), (.19, .235, .385), (.3, .235, .26), (.302, .235, .1)], .009, Look("#c9b98f", .9, layers=[ribs("x", .014, .002), tone(.3, 30)], round=0), 5, 1); return t


def blower():
    t = Toy("blower", 6); t.quality = 66; black = Look("#26272a", .5, .6, layers=[tone(.3, 12), grain(70, .003, .2), grime("#120e0a", .7), scuff("#8d9094", .7)], round=.006); alloy = CHROME.but("#cfd3d6", rough=.2, more=[grain(80, .0012, .15)])
    t.grid([[(x, y, z) for x, y in rounded(w, d, .02, 2)] for z, w, d in ((0, .4, .56), (.02, .4, .56), (.024, .37, .53), (.1, .27, .5), (.115, .3, .53), (.13, .3, .53))], black, closed=True, ends=True)
    fins = lambda S: setattr(S, "h", S.N.add(S.h, S.N.mul(S.N.sin(S.N.mul(S.y, 2 * PI / .034)), S.N.between(S.y, -.215, .2, .01), .0065))); case = Look("#d3d7da", .16, 1, layers=[fins, lambda S: over(S, S.N.mul(S.N.inv(S.N.step(S.N.sin(S.N.mul(S.y, 2 * PI / .034)), -1, -.3)), S.N.between(S.y, -.215, .2, .01), .75), "#2b2a2a", .5)] + CHROME.layers, round=.006)
    ring = lambda y, k: [(x * k, y, .215 + z * k) for x, z in rounded(.34, .175, .075, 4)]; t.grid([ring(y, k)[::-1] for y, k in ((-.262, .9), (-.255, .95), (-.24, 1), (.22, 1), (.232, .95), (.24, .9))][::-1], case, closed=True, ends=True, weight=1.3)
    for s in (-1, 1):
        for y in (-.2, -.07, .06, .19): bolt(t, at(s * .172, y, .118), .012)
    for z, r in ((.215, .088), (.045, .06)):
        m = at(0, .245, z) @ FORE; t.lathe([(.03, -.02), (.03, .02), (r + .006, .021), (r + .006, .03), (r - .002, .032), (r - .002, .08), (r + .006, .082), (r + .006, .09), (r - .012, .09), (r - .02, .074), (.03, .074), (.028, .1), (0, .102)], alloy, 16, m=m)
    a = [(.09 * math.cos(q), .215 + .09 * math.sin(q)) for q in np.radians(np.linspace(-10, 190, 11))] + [(.062 * math.cos(q), .045 + .062 * math.sin(q)) for q in np.radians(np.linspace(190, 350, 8))]
    belt = Look("#141415", .75, layers=[lambda S: setattr(S, "h", S.N.mul(S.N.sin(S.N.mul(S.N.math("ARCTAN2", S.N.add(S.z, -.15), S.x), 74)), .002)), tone(.3, 20), scuff("#4a4744", .5)], round=0); t.grid([[(x * k, y, .13 + (z - .13) * k) for x, z in a][::-1] for y, k in ((.28, 1), (.28, 1.05), (.325, 1.05), (.325, 1))], belt, closed=True)
    red = Look("#c4121a", .24, layers=[tone(.12, 6), grain(60, .0004), lambda S: over(S, S.N.between(S.y, .118, .128, .001), "#7c090d", h=-.0025), grime("#3a0505", .6), spots("#e88a80", .15, 34, .5), scuff("#f3b0a5", .5, 26, .5)], round=.01)
    sec = lambda y, w, z0, z1, r: [(x, y, (z0 + z1) / 2 + z) for x, z in rounded(w, z1 - z0, min(r, (z1 - z0) / 2.1), 4)]
    t.grid([sec(.205, .372, .322, .512, .05), sec(.2, .384, .316, .518, .055), sec(.185, .384, .316, .518, .055), sec(.17, .37, .322, .512, .05), sec(.02, .362, .322, .51, .05), sec(-.07, .355, .322, .494, .05), sec(-.14, .34, .322, .458, .048), sec(-.195, .315, .322, .405, .036), sec(-.222, .28, .322, .355, .014), sec(-.226, .12, .33, .34, .004)], red, closed=True, weight=1.2, angle=180)
    t.grid([sec(.205, .372, .322, .512, .05)[::-1], sec(.17, .35, .332, .502, .045)[::-1], sec(.15, .35, .332, .502, .045)[::-1]], red, closed=True); plate = Look("#1a0506", .7, layers=[tone(.3, 9)], round=0); t.grid([sec(.15, .35, .332, .502, .045)[::-1], [(0, .15, .417)] * 16], plate, closed=True, weight=.5)
    for x in (-.108, 0, .108): t.lathe([(.05, 0), (.05, .008), (0, .01)], Look("#d6a63c", .24, 1, layers=[tone(.2, 20), lambda S: over(S, S.N.between(S.y, -.004, .004, .001), "#4a3208", h=-.002)], round=.002), 16, m=at(x, .155, .417) @ FORE @ rot("Y", 0) @ rot("X", -18))
    t.pipe([(-.17, .162, .417), (.17, .162, .417)], .0065, CHROME, 6); t.lathe([(.15, 0), (.15, .03), (.135, .034)], black, 10, m=at(0, 0, .295) @ scale(1.05, 1.35, 1), weight=.5)
    for s in (-1, 1): t.pipe([(s * .15, -.1, .33), (s * .215, -.1, .335), (s * .22, -.03, .3), (s * .19, .06, .25), (s * .172, .1, .23)], .009, Look("#9aa0a6", .4, .9, layers=[ribs("y", .008, .0012), tone(.3, 40)], round=0), 5); t.lathe([(.014, 0), (.014, .02), (.01, .026)], BRASS, 6, m=at(s * .176, -.1, .331) @ rot("Y", 90 * s))
    return t


# ---------------------------------------------------------------- cars, at the back
def spoiler():
    t = Toy("spoiler", 7); satin = Look("#17181a", .42, layers=[tone(.3, 6), grain(120, .0006, .12), spots("#4a4a4c", .2, 30, .6), scratches("#6c6e72", .35, 1, (5, 60, 60), .5), scuff("#7a7b7e", .55, 24, .55), grime("#4a3f33", .35)], round=.005); red = Look("#d3151c", .3, layers=[tone(.1, 8), scuff("#f0a09a", .5)], round=.003)
    foil = [(.15, .0), (.135, .02), (.07, .036), (-.02, .034), (-.12, .018), (-.15, .006), (-.15, -.001), (-.05, .004), (.07, -.006), (.135, -.012)]; tilt = at(0, -.17, .36) @ rot("X", -11); ring = lambda x: [(x, y, z) for y, z in foil][::-1]
    t.grid([ring(x) for x in (-.74, -.37, 0, .37, .74)], satin, closed=True, m=tilt, wound=False, angle=50, weight=1.2); t.box(1.48, .008, .03, red, m=tilt @ at(0, -.153, .014), bev=.002)
    plate = [(.2, -.05), (.2, .035), (.15, .075), (-.14, .095), (-.19, .06), (-.19, -.09), (-.1, -.11), (.1, -.09)]
    for s in (-1, 1): m = tilt @ at(s * .745, 0, 0) @ rot("Z", 90) @ rot("X", 90); t.slab([(x, y) for x, y in plate], .014, satin, m=m, bev=.003); t.pipe([(x, y, 0) for x, y in plate], .0085, red, 5, closed=True, m=m, weight=.8)
    for s in (-1, 1):
        x = s * .33; t.slab([(.065, .012), (-.035, .012), (-.2, .35), (-.12, .372), (-.075, .3)], .022, satin, m=at(x, 0, 0) @ rot("Z", 90) @ rot("X", 90), bev=.004); t.box(.09, .17, .014, satin, m=at(x, .01, .007), bev=.004); [bolt(t, at(x + a * .028, .01 + b * .06, .014), .012) for a in (-1, 1) for b in (-1, 1)]
    return t


def spare():
    t = Toy("spare", 8); R = .375; m = at(0, -.055, 0) @ BACK
    def tread(S):
        N = S.N; k = N.mul(N.add(S.ang, .5), 30); z = N.add(S.z, -.105); side = N.math("GREATER_THAN", z, 0); on = N.step(S.r, .348, .354); a = N.fract(N.add(k, N.mul(N.abs(z), 9), N.mul(side, .5))); groove = N.max(N.inv(N.step(a, .16, .22)), N.between(N.abs(z), .022, .032, .003)); S.h = N.add(S.h, N.mul(on, groove, -.014)); over(S, N.mul(on, groove, .8), "#070708")
        for r, w in ((.262, .004), (.3, .002), (.306, .002), (.338, .003)): S.h = N.add(S.h, N.mul(N.between(S.r, r - w, r + w, .0015), .003))
        over(S, N.mul(on, N.inv(groove), N.noise(S.pos, 20, .4, .7), .5), "#6a6056", .9)
    tyre = Look("#1b1b1d", .74, layers=[tread, tone(.3, 9), grain(80, .0012), spots("#6f6455", .35, 18, .9), grime("#5a4c3c", .4)], round=0); t.lathe([(.25, .0), (.31, .004), (.353, .024), (.373, .055), (R, .105), (.373, .155), (.353, .186), (.31, .206), (.255, .21), (.235, .2)], tyre, 38, m=m, angle=50, weight=1.1)
    def slots(S):
        N = S.N; u = N.mul(N.add(N.fract(N.mul(N.add(S.ang, .5), 10)), -.5), 2 * PI * .163 / 10); d = N.math("SQRT", N.add(N.mul(u, u), N.math("POWER", N.mul(N.add(S.r, -.163), .85), 2))); over(S, N.inv(N.step(d, .023, .026)), "#080807", .9, 0, h=-.012); S.h = N.add(S.h, N.mul(N.between(d, .026, .033, .003), .003))
    rim = Look("#ece7d8", .32, layers=[slots, tone(.1, 6), grain(70, .0005), spots("#6a5138", .3, 26, .8), scuff("#8b8f93", .7, 24, .4, .8), grime("#4a3a2a", .7)], round=.005); t.lathe([(.25, .206), (.244, .216), (.23, .21), (.22, .168), (.205, .158), (.13, .176), (.1, .19), (.09, .176), (0, .176)], rim, 28, m=m, weight=1.3); t.lathe([(0, .03), (.26, .01)], DARK, 12, m=m, weight=.15, wound=False)
    for i in range(5): bolt(t, m @ rot("Z", 72 * i + 18) @ at(.066, 0, .176), .016)
    t.lathe([(.038, .174), (.038, .2), (.03, .212), (.018, .218), (.018, .24), (0, .243)], CHROME, 14, m=m); t.box(.15, .03, .018, CHROME, m=m @ at(0, 0, .234) @ rot("Z", 28), bev=.007); t.lathe([(0, .0), (.012, .0), (.01, .03), (0, .032)], RUBBER, 6, m=m @ at(.214, .02, .168), weight=.5)
    black = Look("#232427", .5, .3, layers=[tone(.2, 9), grain(80, .001), scuff("#8a8d91", .7)], round=.005); t.slab(rounded(.3, .22, .04), .016, black, m=at(0, -.008, 0) @ BACK, weight=.5); t.lathe([(.045, .01), (.045, .1)], black, 10, m=BACK, weight=.4); [bolt(t, at(x, -.016, z) @ BACK, .015) for x in (-.115, .115) for z in (-.075, .075)]; return t


def pipes():
    t = Toy("pipes", 9); t.quality = 68
    def heat(lo, hi):
        def f(S):
            N = S.N; w = N.add(S.pos and N.xyz(S.pos)[1], N.mul(N.add(N.noise(S.pos, 11), -.5), .06))     # chrome that got hot: straw, purple, blue
            for a, b, c in ((-.24, -.36, "#e6cd9a"), (-.38, -.43, "#b08a9c"), (-.44, -.5, "#7f93bd"), (-.52, -.58, "#d5dade")): over(S, N.mul(N.step(N.mul(w, -1), -a, -b), .75), c)
        return f
    tube = CHROME.but(rough=.12); tube.layers.insert(1, heat(0, 1)); soot = Look("#15120f", .9, layers=[tone(.5, 12), lambda S: over(S, S.N.mul(S.N.step(S.z, .12, .2), .6), "#6b625a", .5, .6)], round=0, shade=.5)
    path = [(.45, .04, 0), (.45, -.08, 0), (.452, -.2, .015), (.46, -.31, .075), (.468, -.385, .175), (.473, -.43, .28)]; t.pipe(path, [.062, .064, .066, .068, .072, .076], tube, 14, 2, mirror=True, weight=1.2, angle=60); a, b = np.array(path[-2]), np.array(path[-1]); end = towards(b, b + (b - a))
    t.lathe([(.077, -.012), (.081, .04), (.094, .11), (.116, .172), (.134, .195), (.133, .204), (.123, .199)], tube, 18, m=end, mirror=True, weight=1.2); t.lathe([(.124, .2), (.103, .16), (.076, .08), (0, .04)], soot, 14, m=end, mirror=True)
    t.lathe([(.1, .0), (.104, .004), (.104, .017), (.098, .02), (.06, .02)], STEEL, 16, m=at(.45, .02, 0) @ BACK, mirror=True)
    for k in range(4): bolt(t, at(.45, 0, 0) @ rot("Y", 45 + 90 * k) @ at(.083, 0, 0) @ BACK, .012); bolt(t, scale(-1, 1, 1) @ at(.45, 0, 0) @ rot("Y", 45 + 90 * k) @ at(.083, 0, 0) @ BACK, .012)
    for i in (2, 4):
        p, q = np.array(path[i]), np.array(path[i + 1]); mm = towards(p, q); r = .074 if i == 2 else .078; t.lathe([(r - .01, -.013), (r, -.012), (r, .012), (r - .01, .013)], STEEL, 14, m=mm, mirror=True); t.box(.03, .022, .02, STEEL, m=mm @ at(-r - .006, 0, 0), mirror=True, bev=.003)
    return t


# ---------------------------------------------------------------- bikes, on the helmet
def mohawk():
    t = Toy("mohawk", 10); t.quality = 58; r = t.rnd; strip = Look("#19191b", .6, layers=[tone(.2, 9), grain(90, .001), lambda S: over(S, S.N.math("GREATER_THAN", S.N.abs(S.x), .036), "#8e939a", .3, .9), scuff("#6a6a6c", .5)], round=.003); on = lambda f, x, z: tuple(moved(np.array([[x, 0, z]]), on_head(f))[0])
    prof = [(-.046, -.012), (-.046, .01), (-.036, .018), (.036, .018), (.046, .01), (.046, -.012)]; t.grid([[on(f, x, z) for x, z in prof][::-1] for f in np.linspace(58, -60, 15)], strip, angle=50, weight=.7)
    def hair(S):
        N = S.N; f, up, side = S.aux; hs = N.noise(N.vec(N.mul(f, 4.6), N.mul(side, 2), N.mul(up, .9)), 1, detail=4); lock = N.noise(N.vec(N.mul(f, 1.3), side, N.mul(up, .5)), 1, detail=2); S.h = N.add(N.mul(hs, .012), N.mul(lock, .014))
        over(S, N.inv(N.step(up, .0, .5)), "#5a0509"); over(S, N.mul(N.step(N.add(up, N.mul(N.add(lock, -.5), .5)), .62, 1.05), .8), "#ff5638"); over(S, N.mul(N.inv(N.step(hs, .36, .5)), .75), "#5d0409"); over(S, N.mul(N.step(hs, .55, .7), .4), "#ff8468")
    fur = Look("#cc111a", .6, layers=[hair, tone(.16, 9)], round=0, shade=.7); tall = lambda f: .185 + .075 * math.sin(((56 - f) / 113) ** .8 * PI); F = np.linspace(56, -57, 25)     # degrees; a brush: a full core whose hairs show in the picture, and loose bristles that break its outline
    for s in (-1, 1): K = (0, .35, .75, .97); aux = np.array([(f / 4, k, s) for f in F for k in K]); rows = [[on(f, s * (.022 + .02 * k), .012 + tall(f) * k * (.95 + .05 * math.sin(f * 1.9))) for k in K] for f in F]; t.grid(rows if s < 0 else [q[::-1] for q in rows], fur, aux=aux if s < 0 else aux.reshape(len(F), 4, 3)[:, ::-1].reshape(-1, 3), angle=180)
    aux = np.array([(f / 4, .95, s) for f in F for s in (1, -1)]); t.grid([[on(f, s * .042, .012 + tall(f) * .97 * (.95 + .05 * math.sin(f * 1.9))) for s in (1, -1)] for f in F][::-1], fur, aux=aux[::-1].reshape(len(F), 2, 3)[:, ::-1].reshape(-1, 3), angle=180)
    for i in range(330):
        f = r.uniform(-58, 57); x = r.uniform(-1, 1); low = i % 3 == 0; h = tall(min(56, max(-57, f))); a, b = (r.uniform(.3, .6), r.uniform(.9, 1.1)) if low else (.6, r.uniform(1.05, 1.24)); x = math.copysign(1, x) if low else x; w = r.uniform(.006, .009)
        p, q = on(f, x * (.02 + .02 * a), h * a), on(f + r.uniform(-1.2, 1.2), x * (.032 + .02 * b), h * b); L = (Vector(q) - Vector(p)).length; t.lathe([(w, 0), (0, L)], fur, 3, m=towards(p, q) @ rot("Z", r.uniform(0, 120)), angle=180, weight=.7); sh = t.shapes[-1]; k = np.linalg.norm(sh.v - np.array(p), axis=1) / L; sh.aux = np.c_[np.full(len(k), f / 4 + r.random()), a + (b - a) * k, np.full(len(k), x)]
    return t


def ears():
    t = Toy("ears", 11); t.quality = 62; r = t.rnd; felt = Look("#1c1a1b", .92, layers=[tone(.3, 9), grain(150, .0016), lambda S: stitches(S, S.N.abs(S.y), .02, S.x, "#5a5350", 180)], round=.004)
    prof = [(.03, -.012), (.03, .01), (.02, .018), (-.02, .018), (-.03, .01), (-.03, -.012)]; t.grid([[tuple(moved(np.array([[0, y, z]]), on_head(0, s))[0]) for y, z in prof][::-1] for s in np.linspace(-72, 72, 21)], felt, angle=50, weight=.6)
    def coat(patch):
        def f(S):
            N = S.N; hair = N.noise(S.p, 1, detail=5, stretch=(120, 120, 16)); x = N.xyz(S.pos); w = N.add(N.noise(S.pos, 6, detail=2), N.mul(N.add(hair, -.5), .3), N.mul(N.add(N.abs(x[0]), -.27), patch[2]), N.mul(x[2], patch[3])); over(S, N.step(w, patch[1], patch[1] + .035), patch[0]); S.h = N.add(S.h, N.mul(hair, .01)); over(S, N.mul(N.inv(N.step(hair, .34, .5)), .5), "#2a1408"); over(S, N.mul(N.step(hair, .56, .72), .4), "#fff0d8")
        return Look("#d9772a", .9, layers=[f, tone(.12, 12)], round=0)
    pink = Look("#e8a59a", .75, layers=[lambda S: over(S, S.N.inv(S.N.step(S.z, .02, .16)), "#a85a55"), tone(.2, 10), lambda S: over(S, S.N.mul(S.N.noise(S.p, 1, .55, .75, 3, (30, 30, 6)), .5), "#c97a72"), grain(60, .001)], round=0, shade=.6)
    H = .3
    def shape(a, v, out): w = .15 * (1 - v ** 1.6) ** .8 + .004; c = (1 - a * a); return (a * w + .018 * v, -.075 * c * (1 - v * .75) * (1.25 if out else .85) + .035 * v * v + (0 if out else .004), v * H - .01 - .036 * (1 - v) * a * a)
    for s, patch in ((-1, ("#1d1a1a", .5, 2.4, 0)), (1, ("#f3ead9", .5, -.8, -1.6))):
        m = on_head(2, s * 33) @ rot("Z", -s * 12) @ (scale(-1, 1, 1) if s < 0 else Matrix()); fur = coat(patch); A = np.linspace(-1, 1, 9); V = (0, .2, .42, .64, .82, .94, 1)
        t.grid([[shape(a, v, True) for a in A] for v in V], fur, m=m, angle=180, weight=1.3); t.grid([[shape(a * .9, v * .95 + .0, False) for a in A[::-1]] for v in V], pink, m=m, angle=180); t.grid([[shape(a, v, True) for v in V] + [shape(a, v, True) for a in ()] for a in (-1,)] + [[shape(-.9, v * .95, False) for v in V]], fur, m=m, angle=180, weight=.4); t.grid([[shape(.9, v * .95, False) for v in V], [shape(1, v, True) for v in V]], fur, m=m, angle=180, weight=.4)
        white = Look("#f4e6d2", .9, layers=[tone(.2, 20), lambda S: setattr(S, "h", S.N.mul(S.N.noise(S.p, 1, detail=3, stretch=(200, 200, 8)), .004))], round=0, shade=.5)
        for i in range(74):     # hair in the ear, and short hair along its rim, all combed towards the tip
            inside = i < 16; q = r.uniform(-.9, .9) if inside else (-1 if i % 2 else 1) * r.uniform(.93, 1); v = r.uniform(.0, .16) if inside else (i - 15) / 59 * .95; p = shape(q, v, not inside); d = np.subtract(shape(q, v + .02, True), shape(q, v, True)); l = r.uniform(.08, .15) if inside else r.uniform(.035, .055); lean = q * 16 if inside else math.degrees(math.atan2(d[0], d[2])) + math.copysign(r.uniform(8, 24), q); w = .008 if inside else .009
            rows = [[(-w, 0, 0), (w, 0, 0)], [(-w * .75, .004, l * .55), (w * .75, .004, l * .55)], [(-.001, .006, l), (.001, .006, l)]]; k = m @ at(*p) @ rot("Y", lean) @ rot("X", r.uniform(-14, 4) if inside else r.uniform(-4, 14)); look_ = white if inside else fur; t.grid([row[::-1] for row in rows], look_, m=k, angle=90, weight=.6)
            if inside: continue
            t.grid([rows[0], rows[2]], look_, m=k @ at(0, -.001, 0), angle=90, weight=.4)
    return t


def spikes():
    t = Toy("spikes", 12); S_ = [(52, .17, .058), (32, .26, .07), (10, .34, .08), (-13, .345, .08), (-35, .27, .07), (-54, .18, .056)]     # degrees forward of the top, height, half its length
    def flat(p): q = p + (0, 0, HEAD); return np.c_[p[:, 0], np.arctan2(q[:, 1], q[:, 2]) * HEAD, np.linalg.norm(q, axis=1) - HEAD]
    def one(q, f, h, l): y = math.radians(f) * HEAD; k = np.clip(q[:, 2] / h, 0, 1.2); c = y - h * .2 * k ** 1.8; w = np.maximum(1 - k, .0) ** .8; a = np.hypot(q[:, 0] / (.056 * w + .005), (q[:, 1] - c) / (l * w + .005)); return np.maximum((a - 1) * (.05 * w + .005) * .8, q[:, 2] - h)
    def form(p):
        q = flat(p); d = np.maximum(np.hypot(q[:, 0] * .55, np.maximum(q[:, 2], 0) + 0) - .021, np.abs(q[:, 1] - math.radians(1) * HEAD) - math.radians(62) * HEAD)
        for s in S_: d = melt(d, one(q, *s), .024)
        return np.maximum(d, -.014 - q[:, 2]) * .8
    def skin(S):
        N = S.N; h = S.aux[0]; g = N.sin(N.add(N.mul(S.aux[1], 210), N.mul(N.noise(S.p, 9), 6))); S.h = N.add(S.h, N.mul(g, N.step(h, .02, .05), .0011)); over(S, N.mul(N.step(N.add(h, N.mul(N.add(N.noise(S.p, 14), -.5), .06)), .07, .15), .95), "#e9c94a"); over(S, N.inv(N.step(h, .008, .03)), "#23472a"); over(S, N.mul(N.between(S.x, -.0012, .0012, .0008), 1), h=.0015)
    green = Look("#4b8436", .5, layers=[skin, tone(.18, 8), grain(80, .0012, .12), spots("#1f4a1c", .3, 24, .6), grime("#10280f", .7), scuff("#f3e9b0", .6, 24, .6)], round=0); t.sculpt(form, (-.09, -.58, -.32), (.09, .47, .38), green, 1500, 190, lambda p: np.c_[flat(p)[:, 2], flat(p)[:, 1], p[:, 0] * 0]); return t


def horns():
    t = Toy("horns", 13); a = math.radians(60); base = np.array([HEAD * math.sin(a), 0, HEAD * math.cos(a) - HEAD]); o = np.array([math.sin(a), 0, math.cos(a)])
    pts = [base - o * .03, base + o * .06, base + o * .13 + (.0, .004, .012), base + o * .19 + (-.008, .014, .06), base + o * .2 + (-.02, .034, .14), base + o * .165 + (-.03, .062, .22), base + o * .11 + (-.035, .09, .285), base + o * .075 + (-.04, .106, .315)]; q = spline(np.c_[pts, [.082, .08, .075, .066, .053, .036, .016, .003]], 2)
    def bone(S):
        N = S.N; u = S.aux[0]; n = N.noise(S.pos, 9); over(S, N.step(N.add(u, N.mul(n, .16)), .74, .96), "#33241a", .25); over(S, N.mul(N.inv(N.step(u, .12, .4)), .65), "#b98f58"); rings = N.sin(N.add(N.mul(u, 120), N.mul(n, 14))); S.h = N.add(S.h, N.mul(rings, N.inv(N.step(u, .25, .55)), .0022)); over(S, N.mul(N.noise(S.aux and N.vec(N.mul(u, 6), S.aux[1], S.aux[2]), 5, .52, .72, 5), .55), "#c9a878")
    ivory = Look("#f1e6cb", .28, layers=[bone, tone(.12, 12), spots("#8a6a40", .2, 40), grime("#4a3018", .6)], round=0); n = len(q); T = np.gradient(q[:, :3], axis=0); T /= np.linalg.norm(T, axis=1, keepdims=True); up = np.array([0, 1., 0]); rows, aux = [], []
    for i in range(n):
        x = np.cross(up, T[i]); x /= np.linalg.norm(x); y = np.cross(T[i], x); w = 2 * PI * np.arange(14) / 14; rows.append([q[i, :3] + (x * math.cos(b) + y * math.sin(b)) * q[i, 3] for b in w]); aux += [(i / (n - 1), math.cos(b), math.sin(b)) for b in w]
    t.grid(rows, ivory, closed=True, mirror=True, aux=np.array(aux), angle=180, weight=1.4); m = on_head(0, 60)
    t.lathe([(.128, -.034), (.131, -.01), (.122, .005), (.1, .015), (.094, .026), (.094, .05), (.1, .058), (.094, .07), (.078, .072)], BRASS, 20, m=m, mirror=True, weight=1.2)
    for k in range(6): t.lathe([(.012, -.004), (.009, .006), (0, .01)], BRASS, 6, m=m @ rot("Z", 60 * k) @ at(.113, 0, .008) @ rot("Y", 25), mirror=True, weight=.7)
    return t


# ---------------------------------------------------------------- bikes, at the back
def saddlebags():
    t = Toy("saddlebags", 14); t.quality = 64; X0, W, D = .19, .18, .44
    def leather(color="#7a431c", *more): return Look(color, .5, layers=list(more) + [tone(.26, 7), grain(70, .0022, .14), grain(16, .003), spots("#3a1c0a", .4, 13, .65), scuff("#c08a55", .8, 22, .7), grime("#1f0f06", .75)], round=.007)
    edge = lambda S: stitches(S, S.N.add(D / 2, S.N.mul(S.N.abs(S.y), -1)), .02, S.z, "#e0c48e", 200); hide = leather("#673816", edge); lid = leather("#8a4d20", lambda S: (stitches(S, S.N.add(D / 2 + .008, S.N.mul(S.N.abs(S.y), -1)), .018, S.N.add(S.z, S.x), "#e0c48e", 200), stitches(S, S.aux[0], .93, S.y, "#e0c48e", 200)))
    c = X0 + W / 2; tower(t, [(-.455, W * .5, D * .82, .03), (-.44, W * .82, D * .95, .045), (-.4, W * 1.0, D, .05), (-.27, W * 1.1, D * 1.01, .055), (-.12, W * 1.0, D, .05), (-.045, W * .84, D * .97, .045), (-.03, W * .6, D * .9, .03)], hide, 3, m=at(c, 0, 0), mirror=True)
    prof = [(X0 - .008, -.1), (X0 - .002, -.035), (X0 + .03, -.013), (c, -.008), (X0 + W - .03, -.016), (X0 + W + .006, -.05), (X0 + W + .018, -.13), (X0 + W + .026, -.21), (X0 + W + .024, -.275)]; n = len(prof); ys = np.linspace(-1, 1, 9)
    def flap(off): return [[(x + off * min(1, i / 4), q * (D / 2 + .008) * (1 if i < n - 2 else 1 - .05 * (i - n + 3)), z + off * (i < 6) - (0 if i < n - 1 else .03 * (1 - q * q))) for q in ys] for i, (x, z) in enumerate(prof)]
    u = np.repeat(np.linspace(0, 1, n), 9)[:, None] * [1, 0, 0]; t.grid(flap(.005), lid, mirror=True, aux=u, angle=60, weight=1.2); t.grid([row[::-1] for row in flap(-.004)], lid, mirror=True, aux=u[::1], angle=60, weight=.3)
    yoke = [(x, .012 + .004 * math.cos(x * 9) if abs(x) < .16 else -.004 - (abs(x) - .16) * .35) for x in np.linspace(-.23, .23, 11)]
    for y in (-.115, .115): t.grid([[(x, y + q * .045, z + .004 * (1 - q * q)) for x, z in yoke] for q in (-1, 0, 1)], leather("#6a3a18", lambda S, y=y: (stitches(S, S.N.abs(S.N.add(S.y, -y)), .036, S.x, "#e0c48e", 200))), angle=80); t.grid([[(x, y + q * .045, z - .006) for x, z in yoke] for q in (1, -1)], leather("#6a3a18"), weight=.2)
    strap = leather("#4a2610", lambda S: stitches(S, S.N.abs(S.N.add(S.N.abs(S.y), -.115)), .013, S.z, "#c9a36a", 200))
    for y in (-.115, .115):
        run_ = [(c, .002), (X0 + W - .02, -.004), (X0 + W + .016, -.045), (X0 + W + .029, -.13), (X0 + W + .037, -.21), (X0 + W + .036, -.29), (X0 + W + .02, -.345)]; t.grid([[(x, y + q * .018, z) for q in (-1, 1)] for x, z in run_], strap, mirror=True, angle=70); m = at(X0 + W + .043, y, -.235) @ rot("Y", 90) @ rot("Z", 90)
        t.pipe([(p * .027, q * .024, 0) for p, q in ((-1, -1), (1, -1), (1, 1), (-1, 1))], .0062, BRASS, 6, closed=True, m=m, mirror=True); t.pipe([(0, -.022, .002), (0, .026, .007)], .0036, BRASS, 5, m=m, mirror=True); t.lathe([(.009, 0), (.007, .004), (0, .005)], BRASS, 7, m=at(X0 + W + .036, y, -.3) @ rot("Y", 90), mirror=True)
    return t


def teddy():
    t = Toy("teddy", 15); t.quality = 60; mx = lambda p: np.c_[np.abs(p[:, 0]), p[:, 1:]]     # looks back, towards -y; its left ear hangs a little
    H = np.array((0, -.012, .392))
    def nod(p): return tilted(p, H, "Y", 7) + H
    def head(p): q = nod(p); return ball(q, H, (.128, .115, .115))
    def muzzle(p): q = nod(p); return ball(q, (0, -.108, .362), (.058, .05, .046))
    def ears_(p): q = mx(nod(p)); return np.maximum(ball(q, (.098, .004, .487), (.05, .028, .05)), -ball(q, (.098, -.034, .487), (.032, .02, .032)))
    def pads(p): q = mx(p); return melt(ball(q, (.128, -.288, .072), (.05, .02, .058)), ball(q, (.128, -.27, .072), (.044, .02, .05)), .01)
    def body(p):
        q = mx(p); d = melt(ball(p, (0, 0, .155), (.126, .115, .15)), ball(p, (0, -.018, .13), (.118, .112, .112)), .05); d = melt(d, limb(q, (.07, -.03, .07), (.128, -.235, .062), .062, .056), .03); d = melt(d, ball(q, (.128, -.255, .072), (.056, .042, .066)), .02); d = melt(d, limb(q, (.105, -.01, .24), (.162, -.1, .13), .046, .042), .022); return melt(d, ball(q, (.164, -.108, .125), (.044, .044, .044)), .015)
    def eye(p): return ball(mx(nod(p)), (.049, -.113, .412), .0165)
    def nose(p): return ball(nod(p), (0, -.152, .381), (.022, .013, .0145))
    def all_(p): d = melt(melt(head(p), ears_(p), .015), muzzle(p), .016); d = melt(d, body(p), .02); d = melt(d, pads(p), .006); return np.maximum(melt(melt(d, eye(p), .003), nose(p), .004), .002 - p[:, 2])
    def zones(p): q = nod(p); return np.c_[np.minimum(np.minimum(eye(p), nose(p)), 1), np.minimum(np.minimum(muzzle(p), pads(p) + .001), ball(mx(q), (.098, -.03, .487), (.034, .03, .034))), np.where(p[:, 2] > .28, np.maximum(np.abs(q[:, 0]) - .0018, np.maximum(np.abs(q[:, 2] - .355) - .013, q[:, 1] + .13)), 1)]
    def plush(S):
        N = S.N; curl = N.noise(S.p, 62, detail=3); hair = N.noise(S.p, 130, detail=3); S.h = N.add(N.mul(curl, .009), N.mul(hair, .004)); over(S, N.mul(N.inv(N.step(curl, .34, .56)), .5), "#7a4519"); over(S, N.mul(N.step(curl, .5, .7), .4), "#eabb78"); pale = N.inv(N.step(S.aux[1], .001, .005)); over(S, N.mul(pale, .92), "#e9cfa2", .9); over(S, N.mul(N.noise(S.p, 7, .6, .72, 3), .3), "#d9ae78", .95, h=-.003)
        over(S, N.inv(N.step(S.aux[2], 0, .0015)), "#2a160c", h=.001); over(S, N.mul(N.between(S.x, -.0014, .0014, .0007), N.inv(N.step(S.z, .26, .27)), N.math("LESS_THAN", S.y, 0)), "#5a3214", h=-.003)
        k = N.inv(N.step(S.aux[0], .0006, .002)); S.h = N.mul(S.h, N.inv(k)); over(S, k, "#0c0908", .12)
        a, b = N.add(S.x, .06), N.add(S.z, -.165); patch = N.mul(N.between(a, -.03, .03, .001), N.between(b, -.028, .028, .001), N.math("LESS_THAN", S.y, -.05)); over(S, patch, "#3d5f86", .9, h=.002); over(S, N.mul(patch, N.max(N.between(N.abs(a), .023, .026, .0006), N.between(N.abs(b), .021, .024, .0006)), N.math("GREATER_THAN", N.fract(N.mul(N.add(a, b), 70)), .4)), "#f0e2c0", h=.001)
    fur = Look("#bd7f40", .92, layers=[plush, tone(.16, 6)], round=0, shade=.7); t.sculpt(all_, (-.24, -.34, -.02), (.24, .16, .57), fur, 1750, 190, zones)
    belt = Look("#3a2113", .55, layers=[tone(.3, 14), grain(80, .001), lambda S: (stitches(S, S.N.abs(S.aux[0]), .75, S.x, "#c9a36a", 160)), scuff("#8a6440", .7)], round=.003); z0 = .2; pts = []     # taut round the bear and its arms: the hull of its outline at that height
    for q in np.linspace(0, 2 * PI, 180, endpoint=False): R = np.linspace(.0, .3, 600); g = np.c_[math.sin(q) * R, -.02 - math.cos(q) * R, np.full(600, z0)]; k = R[np.flatnonzero(all_(g) < .004)[-1]]; pts.append((math.sin(q) * k, -.02 - math.cos(q) * k))
    P = np.array(pts); A = np.linspace(0, 2 * PI, 25); hull = []
    for a in A: d = np.array((math.sin(a), -math.cos(a))); hull.append(P[np.argmax(P @ d)] + d * .003)
    aux = np.array([(q, 0, 0) for q in (-1, 1) for _ in hull]); t.grid([[(x, y, z0 + q * .018) for x, y in hull] for q in (-1, 1)], belt, aux=aux, angle=180); y0 = min(y for _, y in hull); t.pipe([(p * .026, q * .025, 0) for p, q in ((-1, -1), (1, -1), (1, 1), (-1, 1))], .0055, BRASS, 6, closed=True, m=at(.015, y0 - .004, z0) @ BACK); t.pipe([(-.026, 0, .003), (.024, 0, .006)], .0035, BRASS, 5, m=at(.015, y0 - .004, z0) @ BACK); return t


run([lamps, scoop, sign, cases, blower, spoiler, spare, pipes, mohawk, ears, spikes, horns, saddlebags, teddy])
