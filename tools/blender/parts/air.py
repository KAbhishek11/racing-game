"""Parts for planes and helicopters: five for the spine of a plane, five that hang under a helicopter, three towed behind. See kit.py for how to run it.

What hangs is drawn straight down from the origin, what is towed straight back, both with a ring at least every .08 along everything soft: the game bends it.
From LOAD on (see below) a hanging part is stiff: rope and cable above, bucket, crate or magnet under it.
"""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import *

BACK, FRONT = rot("X", 90), rot("X", -90)     # lay a shape drawn along z behind the vehicle, or pointing ahead
LOAD = {"bucket": -.50, "crate": -.42, "magnet": -.50}      # where rope or cable ends
STEEL = Look("#b4b8bd", .3, 1, layers=[tone(.2, 9), grain(50, .0005, .25), grime("#2b2622", .7, .7)], round=.004)
CHROME = Look("#d5d9dd", .13, 1, layers=[tone(.12, 7), grain(60, .0003, .1), spots("#8d8a84", .2, 30, .4), grime("#2b2622", .7, .6)], round=.004)
BRASS = Look("#c79f45", .3, 1, layers=[tone(.25, 9), grain(40, .0006, .25), spots("#5f4420", .5, 18, .5), grime("#2e2010", .9, .7), scuff("#f0d79a", .7, 20, .18)], round=.004)


def strands(pitch, n=3, deep=.003, dark="#6d5434"):
    """Twisted rope or cable, for a shape drawn along its own z."""
    def f(S): N = S.N; w = N.abs(N.sin(N.mul(N.add(N.mul(S.ang, n), N.mul(S.z, 1 / pitch)), PI))); S.h = N.add(S.h, N.mul(w, deep)); over(S, N.mul(N.inv(N.step(w, .0, .5)), .75), dark)
    return f
ROPE = Look("#c9ab74", .9, layers=[strands(.05), grain(150, .0016, .1, detail=4), tone(.3, 22)], round=0)
CABLE = Look("#a9adb2", .36, 1, layers=[strands(.034, 4, .0018, "#33302c"), tone(.2, 14)], round=0)
CORD = Look("#efe7d2", .85, layers=[strands(.028, 2, .0012, "#8f8266"), tone(.2, 20)], round=0)
def rope(t, a, b, r, look, seg=5, step=.07, **k):
    """Straight from a to b, in short pieces, so that it can bend."""
    L = (Vector(b) - Vector(a)).length; n = max(1, math.ceil(L / step)); return t.pipe([(0, 0, L * i / n) for i in range(n + 1)], r, look, seg, m=towards(a, b), **k)
def rivets(axis, where, every, size=.006, h=.0016, around="ang", dark=None):
    """A row of rivet heads round a turned shape (every: how many) or along `around` (every: how far apart)."""
    def f(S):
        N = S.N; turn = around == "ang"; q = N.mul(getattr(S, around), every if turn else 1 / every); d = N.mul(N.add(N.fract(q), -.5), N.mul(S.r, 2 * PI / every) if turn else every); e = N.add(getattr(S, axis), -where); f_ = N.math("SQRT", N.add(N.mul(d, d), N.mul(e, e)))
        over(S, N.inv(N.step(f_, size * .5, size)), h=h); over(S, N.mul(N.between(f_, size, size * 1.35, size * .2), .5), "#1b1a19")
    return f
def panel(axis, where, width=.003): return band(axis, where - width / 2, where + width / 2, "#2a2a2b", .7, h=-.002, soft=.0006)
def blade(rows, n=16):
    """Rings of a wing standing up: rows of (height, front, back, half its thickness)."""
    out = []
    for z, lead, trail, thick in rows:
        ring = []
        for i in range(n):
            a = 2 * PI * i / n; s = (1 - math.cos(a)) / 2; w = thick * max(2.6 * (.2969 * s ** .5 - .126 * s - .3516 * s ** 2 + .2843 * s ** 3 - .1015 * s ** 4) * 1.92, .0); ring.append((-math.copysign(w if 0 < i < n and i != n / 2 else 0, math.sin(a)), lead + (trail - lead) * s, z))
        out.append(ring)
    return out


def foot(t, wide, front, back, look, n=22):
    """The plate a pylon stands on, with screws."""
    mid, half = (front + back) / 2, (front - back) / 2; t.grid([[(-math.sin(a) * w, mid + math.cos(a) * l, z) for a in 2 * PI * np.arange(n) / n] for w, l, z in ((wide, half, 0), (wide, half, .009), (wide * .92, half * .97, .014))], look, closed=True, ends=True, wound=False)
    for y in (-.62, 0, .62):
        for x in (-1, 1): t.lathe([(.0085, 0), (.007, .004), (0, .005)], STEEL, 6, m=at(x * wide * .72 * (1 - y * y) ** .5, mid + y * half, .012))


# ---------------------------------------------------------------- on the spine of a plane
def fin():
    t = Toy("fin", 2)
    def shark(S):
        N = S.N; over(S, N.mul(N.inv(N.step(S.z, .02, .26)), .45), "#87959e"); over(S, N.mul(N.step(S.z, .18, .46), .6), "#2f3840")
        over(S, N.mul(N.noise(S.p, 1, .56, .68, 4, (8, 8, 26)), .22), "#a9b4ba"); over(S, N.mul(N.noise(S.p, 1, .7, .74, 2, (60, 5, 30)), .55), "#c3cbcf", .7, h=-.001)
    rubber = Look("#4f5c67", .44, 0, .25, layers=[shark, tone(.16, 6), grain(130, .0009, .16), grain(16, .004, .08), seam("x", 0, .0045, .0024), grime("#23282c", .6, .75), scuff("#aeb8bd", .7, 26, .7)], round=.006)
    rows = [(.0, .315, -.265, .062), (.014, .30, -.255, .054), (.05, .262, -.232, .047), (.12, .205, -.208, .044), (.20, .140, -.198, .040), (.28, .064, -.202, .034), (.35, -.016, -.215, .028), (.41, -.098, -.238, .021), (.45, -.170, -.262, .014), (.472, -.226, -.288, .007)]
    t.grid(blade(rows, 20), rubber, closed=True, ends=True, wound=False, angle=70, weight=1.2)
    t.grid([[(math.sin(-a) * w, .025 + math.cos(a) * l, z) for a in 2 * PI * np.arange(26) / 26] for w, l, z in ((.108, .335, 0), (.114, .342, .007), (.108, .335, .018), (.07, .30, .024), (.03, .25, .03))], rubber, closed=True, ends=True, wound=False, angle=60); return t


def aerial():
    t = Toy("aerial", 3); H = .74; lean = lambda z: (lambda q: -.19 * q - .24 * q * q)(max(0, z - .07))     # it bows back in the wind
    base = Look("#26282b", .55, layers=[tone(.3, 9), grain(110, .001), grime("#6b6257", .4), scuff("#8b8f94", .8, 26, .5)], round=.005)
    t.grid([[(math.sin(-a) * w * (1 - .35 * max(0, -math.cos(a))), -.13 + math.cos(a) * l, z) for a in 2 * PI * np.arange(24) / 24] for w, l, z in ((.062, .205, 0), (.064, .208, .012), (.056, .20, .022), (.03, .17, .026))], base, closed=True, ends=True, wound=False)
    t.lathe([(.046, .02), (.048, .03), (.044, .044), (.03, .05), (.028, .062), (.034, .066), (.034, .074), (.0, .076)], CHROME, 18)
    coil = [(math.cos(q * 2 * PI) * .02, math.sin(q * 2 * PI) * .02 + lean(.072 + .062 * q / 5), .072 + .062 * q / 5) for q in np.arange(0, 4.51, 1 / 7)]; t.pipe(coil, .0064, STEEL, 4, weight=.7)
    t.lathe([(.027, .132), (.029, .14), (.027, .152), (.02, .158), (.017, .20), (.012, .206)], Look("#1b1c1e", .5, layers=[tone(.2, 9), ribs("z", .008, .002, .16, .2), scuff("#77797c", .5)], round=.003), 12, m=at(0, lean(.165), .165) @ rot("X", 13) @ at(0, 0, -.165))
    zs = np.linspace(.19, H, 9); whip = Look("#d9dcdf", .2, 1, layers=[tone(.1, 8), lambda S: over(S, S.N.math("GREATER_THAN", S.N.fract(S.N.mul(S.z, 1 / .16)), .5), "#c8151f", .35, 0), scuff("#8a8d90", .4, 40)], round=0)
    t.pipe([(0, lean(z), z) for z in zs], list(np.linspace(.0165, .010, 9)), whip, 6, weight=1.6)
    t.lathe([(0, -.054), (.027, -.048), (.048, -.024), (.054, 0), (.048, .025), (.027, .048), (0, .055)], Look("#d8161e", .22, 0, 1, layers=[tone(.1, 9), seam("z", 0, .003, .0012), scuff("#f0b0a8", .4, 30), spots("#f4d9d0", .15, 40, .5)], round=0), 16, m=at(0, lean(H + .03), H + .03), weight=1.4)
    flag = Look("#ffc81a", .75, layers=[tone(.12, 9), lambda S: over(S, S.N.math("GREATER_THAN", S.x, .13), "#1557b8"), grain(200, .0006), scuff("#fff0b0", .4)], round=0); m = at(0, lean(H - .085), H - .085) @ rot("Z", -58)      # a pennant, blown aside so that it does not stand edge on to whoever follows
    t.leaf([[(.004 + .27 * u, .022 * math.sin(u * 7), q * .058 * (1 - u * .93) - .02 * u * u) for q in (-1, 0, 1)] for u in np.linspace(0, 1, 7)], flag, .004, m=m, weight=1.3)
    # the wire that keeps it from whipping, over two china eggs, to an eye at the back of the foot
    a, b = Vector((0, lean(.6), .6)), Vector((0, -.29, .036)); t.lathe([(.013, -.009), (.016, 0), (.013, .009)], BRASS, 10, m=at(*a), ends=True); P = [a.lerp(b, u) - Vector((0, 0, .035 * math.sin(PI * u))) for u in np.linspace(0, 1, 8)]; t.pipe(P, .0045, BRASS, 4); china = Look("#f3efe4", .15, 0, 1, layers=[tone(.08, 9), grime("#4b4238", .6)], round=0)
    for u in (.2, .82): p = a.lerp(b, u) - Vector((0, 0, .035 * math.sin(PI * u))); t.lathe([(0, -.02), (.013, -.014), (.009, -.004), (.013, .004), (.012, .014), (0, .02)], china, 8, m=towards(p, b))
    t.pipe([(0, -.29 + math.cos(q) * .013, .032 + math.sin(q) * .013) for q in 2 * PI * np.arange(10) / 10], .0045, STEEL, 5, closed=True); return t


def beacon():
    t = Toy("beacon", 4)
    enamel = Look("#e9e6dc", .32, 0, .7, layers=[tone(.1, 7), grain(70, .0006), rivets("z", .04, 14, .006, .002), spots("#8b7f6d", .2, 30, .6), grime("#3b342b", .7), scuff("#9da1a5", .8, 26, .35, 1, 0)], round=.005)
    t.lathe([(.0, 0), (.176, 0), (.178, .012), (.170, .03), (.150, .05), (.138, .057), (0, .06)], enamel, 26, squash=lambda v: v * np.c_[np.ones(len(v)), np.where(v[:, 1] < 0, 1.28, 1.06), np.ones(len(v))])
    t.lathe([(.136, .05), (.144, .055), (.146, .066), (.142, .076), (.148, .082), (.148, .094), (.141, .10), (.128, .102)], CHROME.but(more=[rivets("z", .066, 24, .005, .0015)]), 28, weight=1.2)
    def glass(S):
        N = S.N; a = N.abs(N.add(N.fract(N.add(S.ang, .0)), -.5)); lamp = N.mul(N.between(S.z, .15, .235, .014), N.inv(N.step(N.abs(N.add(N.fract(N.mul(S.ang, 2)), -.5)), .10, .2))); inside = N.inv(N.step(S.z, .1, .15))
        over(S, N.mul(N.inv(N.step(S.z, .1, .30)), .5), "#ff2a1c"); over(S, N.mul(lamp, .8), "#ff7a4a"); over(S, N.mul(N.between(S.z, .172, .212, .008), lamp, .7), "#ffd9a8"); over(S, N.mul(inside, .85), "#4c0304"); ring = N.sin(N.mul(S.z, 2 * PI / .019)); on = N.mul(N.step(S.z, .118, .126), N.inv(N.step(S.z, .262, .275)))
        S.h = N.add(S.h, N.mul(ring, on, .003)); over(S, N.mul(N.inv(N.step(ring, -.9, -.1)), on, .5), "#7d0508"); over(S, N.mul(N.step(ring, .55, 1), on, .3), "#ff8d78")
    t.lathe([(.128, .1), (.129, .12), (.127, .2), (.119, .255), (.099, .295), (.066, .32), (.03, .331), (0, .333)], Look("#c60a12", .08, 0, 1, layers=[glass, tone(.08, 8), spots("#f2a79c", .15, 40, .4), scuff("#ff9c8c", .4, 30, .3)], round=0, shade=.5), 30, weight=1.3)
    t.lathe([(.034, .327), (.036, .334), (.03, .342), (.014, .345), (.012, .353), (0, .355)], CHROME, 14)
    for a in (0, 90, 180, 270): t.pipe([(.146, 0, .09), (.146, 0, .13), (.143, 0, .2), (.133, 0, .262), (.109, 0, .308), (.07, 0, .334), (.026, 0, .344)], .0055, CHROME, 5, m=rot("Z", a + 45))      # a guard, as on ships
    return t


def radar():
    t = Toy("radar", 5); t.quality = 66; top = .235
    paint = Look("#e8e6de", .36, 0, .6, layers=[tone(.1, 6), grain(80, .0006), panel("z", .075), panel("z", .19), rivets("z", .060, .034, .005, .0016, "y"), rivets("z", .205, .034, .005, .0016, "y"), band("z", .10, .165, "#d2571a", soft=.001), spots("#8d8270", .2, 30, .6), grime("#3b342b", .7), scuff("#9da1a5", .8, 26, .35, 1, 0)], round=.005)
    foot(t, .078, .172, -.172, paint); t.grid(blade([(.008, .135, -.145, .050), (.045, .118, -.132, .040), (.12, .095, -.105, .036), (.2, .082, -.086, .036), (top - .014, .082, -.084, .038)], 18), paint, closed=True, ends=True, wound=False, angle=60)
    t.lathe([(.058, top - .022), (.066, top - .018), (.066, top - .002), (.05, top)], STEEL, 18, ends=True)
    white = Look("#f1efe8", .3, 0, .7, layers=[tone(.08, 5), grain(60, .0006), spots("#8d8270", .2, 26, .6), grime("#3b342b", .7), scuff("#9da1a5", .7, 26, .35, 1, 0)], round=.004); grey = Look("#4a4f55", .42, 0, .3, layers=[tone(.2, 9), grain(90, .0008), scuff("#a7abaf", .8, 26, .35, 1, 0), grime("#1b1b1b", .6)], round=.004)
    def face(S):
        N = S.N; hole = N.mul(N.math("GREATER_THAN", N.abs(N.add(N.fract(N.mul(S.x, 1 / .030)), -.5)), .20), N.math("GREATER_THAN", N.abs(N.add(N.fract(N.mul(S.y, 1 / .056)), -.5)), .20), N.math("LESS_THAN", S.r, .214)); over(S, hole, "#6d757c", .7, h=-.003); over(S, N.between(S.r, .220, .3, .0012), "#e2540f")
    with t.on("spin_y", (0, 0, top)):
        t.lathe([(.05, 0), (.052, .008), (.05, .05), (.044, .06), (0, .062)], grey, 16, m=at(0, 0, top)); t.box(.05, .085, .075, grey, m=at(0, -.02, top + .085), bev=.01)
        D = at(0, .0, top + .195) @ rot("X", 12) @ FRONT; O = D @ scale(1.16, .66, 1); bowl = lambda r: .085 * (r / .25) ** 2      # a wide oval, or it is taken for a clock; its hollow looks ahead and a little up
        t.lathe([(.25, bowl(.25)), (.2, bowl(.2)), (.14, bowl(.14)), (.07, bowl(.07)), (0, 0)], white.but(more=[face]), 28, m=O, wound=False, weight=1.3); s = t.shapes[-1]
        if s.f and np.dot(np.cross(s.loc[s.f[0][1]] - s.loc[s.f[0][0]], s.loc[s.f[0][2]] - s.loc[s.f[0][0]]), (0, 0, 1)) < 0: s.f = [q[::-1] for q in s.f]
        t.lathe([(0, -.012), (.07, bowl(.07) - .012), (.14, bowl(.14) - .012), (.2, bowl(.2) - .012), (.248, bowl(.25) - .012), (.258, bowl(.25) - .004), (.258, bowl(.25) + .006), (.25, bowl(.25) + .007), (.249, bowl(.25))], white.but(more=[band("r", .222, .3, "#e2540f")]), 28, m=O)
        rib = lambda pts, look_: t.grid([[(x + dx, y + dy, bowl(math.hypot(x, y)) - z) for dx, dy, z in ((-ax, -ay, .010), (0, 0, .010 + deep), (ax, ay, .010))] for x, y, deep, ax, ay in pts], look_, m=O, wound=False, angle=20)
        for x in (-.135, 0, .135): rib([(x, y, .026 * (1 - (y / e) ** 2) + .001, .006, 0) for e in ((.236 ** 2 - x * x) ** .5,) for y in np.linspace(-e, e, 6)], grey)
        rib([(x, 0, .034 * (1 - (x / .236) ** 2) + .001, 0, .012) for x in np.linspace(-.236, .236, 9)], grey)
        t.pipe([(0, .10, .0), (0, .165, .07), (0, .145, .15), (0, .06, .185)], .0095, grey, 6, 3, m=D)
        t.lathe([(0, -.03), (.03, -.028), (.026, .0), (.014, .022), (.012, .034), (0, .036)], Look("#e2540f", .3, 0, .7, layers=[tone(.12, 9), scuff("#e9c0b8", .6)], round=.003), 12, m=D @ at(0, .035, .175))
        t.pipe([(0, -.045, top + .1), (0, -.06, top + .19), (0, -.02, top + .195)], .015, grey, 7, 3)
    return t


def jetpod():
    t = Toy("jetpod", 6); C = .335; M = at(0, 0, C) @ FRONT; r0 = .17
    def skin(S):
        N = S.N; over(S, N.mul(N.noise(S.p, 1, .4, .7, 4, (60, 60, 3)), .3), "#8e9499"); q = N.math("FLOOR", N.mul(N.add(S.ang, .5), 6)); over(S, N.mul(N.math("COMPARE", N.math("MODULO", q, 2), 1), N.between(S.z, -.17, .19), .22), "#9fa6ad")
        k = N.mul(N.abs(N.add(N.fract(N.mul(S.ang, 6)), -.5)), N.mul(S.r, 2 * PI / 6)); over(S, N.mul(N.inv(N.step(k, .0012, .0022)), N.between(S.z, -.28, .24)), "#26272a", .7, h=-.0018)
        over(S, N.mul(N.inv(N.step(N.add(S.z, N.mul(N.noise(S.p, 1, stretch=(16, 16, 2)), .16)), -.27, -.10)), .8), "#6b5a48", .42); over(S, N.mul(N.inv(N.step(N.add(S.z, N.mul(N.noise(S.p, 12), .05)), -.31, -.25)), .75), "#4a4a72", .36)
    alu = Look("#c3c8cd", .26, 1, layers=[skin, tone(.12, 6), panel("z", .24), panel("z", .19), panel("z", -.17), rivets("z", .215, 40, .0045, .0014), rivets("z", -.155, 40, .0045, .0014), rivets("z", .175, 40, .0045, .0014), band("z", .02, .062, "#c8151f", .35, 0, .8, soft=.001), grain(50, .0005, .12), scratches("#eef1f3", .3, 1, (60, 60, 4), .3), grime("#231f1b", .7, .7)], round=.004)
    t.lathe([(.108, -.30), (.128, -.24), (.150, -.16), (.166, -.05), (r0 + .004, .08), (r0 + .002, .19), (r0 - .004, .25)], alu, 30, m=M, weight=1.2)
    t.lathe([(r0 - .004, .25), (r0 - .008, .285), (r0 - .022, .306), (r0 - .036, .304), (r0 - .044, .285), (r0 - .042, .255)], CHROME, 30, m=M)      # the lip
    t.lathe([(r0 - .042, .255), (r0 - .036, .17)], Look("#5b6167", .4, .8, layers=[tone(.2, 9), panel("z", .225)], round=0, shade=.6), 30, m=M, weight=.6)
    def fan(S):
        N = S.N; k = N.fract(N.add(N.mul(S.ang, 18), N.mul(S.r, 9))); S.h = N.add(S.h, N.mul(k, .008)); S.col = N.mix(N.step(k, .05, .75), "#2c3238", "#d3dae0"); over(S, N.inv(N.step(k, .0, .12)), "#0a0b0c", .8, 0); over(S, N.mul(N.inv(N.step(S.r, .055, .11)), .4), "#0b0c0e")
    t.lathe([(r0 - .036, .17), (.0, .165)], Look("#7d858d", .36, .55, layers=[fan], round=0, shade=.35), 30, m=M)
    def swirl(S): N = S.N; over(S, N.mul(N.between(N.fract(N.add(S.ang, N.mul(S.r, 11))), .40, .62, .03), N.step(S.r, .008, .012)), "#f1eee4", .4)
    t.lathe([(.05, .17), (.047, .195), (.036, .222), (.018, .243), (0, .250)], Look("#1c1e21", .34, 0, .6, layers=[swirl, tone(.1, 9)], round=0), 18, m=M, weight=1.4)
    # behind: a burnt ring of petals, a throat black with soot, and a cone
    def burnt(S):
        N = S.N; n = N.noise(S.p, 14); z = N.add(S.z, N.mul(n, .05)); over(S, N.mul(N.inv(N.step(z, -.38, -.325)), .85), "#7a5a2c"); over(S, N.mul(N.inv(N.step(z, -.41, -.36)), .8), "#4b3f86"); over(S, N.mul(N.inv(N.step(z, -.43, -.39)), .85), "#2a2320", .6)
        k = N.mul(N.abs(N.add(N.fract(N.mul(S.ang, 14)), -.5)), N.mul(S.r, 2 * PI / 14)); over(S, N.mul(N.inv(N.step(k, .0015, .003)), N.inv(N.step(S.z, -.335, -.325))), "#0e0c0b", .8, h=-.004)
    hot = Look("#a08a70", .34, 1, layers=[burnt, tone(.25, 10), grain(50, .0008, .2)], round=.003); soot = Look("#0f0d0c", .9, layers=[tone(.4, 12)], round=0)
    t.lathe([(.084, -.42), (.092, -.42), (.104, -.36), (.112, -.31), (.110, -.295)], hot, 28, m=M, weight=1.2); t.lathe([(0, -.33), (.09, -.33), (.084, -.42)], soot, 28, m=M, weight=.5)
    t.lathe([(0, -.455), (.012, -.445), (.034, -.39), (.046, -.33)], hot, 14, m=M)
    strut = Look("#c3c8cd", .28, 1, layers=[tone(.12, 6), panel("z", .05), rivets("z", .032, .03, .0045, .0014, "y"), rivets("z", .068, .03, .0045, .0014, "y"), scratches("#eef1f3", .3, 1, (60, 60, 4), .3), grime("#231f1b", .7, .7), scuff("#eef1f3", .5)], round=.004)
    foot(t, .072, .225, -.245, strut); t.grid(blade([(.008, .195, -.228, .044), (.05, .175, -.215, .034), (.12, .15, -.205, .032), (.185, .14, -.20, .036)], 18), strut, closed=True, ends=True, wound=False, angle=60)
    return t


# ---------------------------------------------------------------- under a helicopter
def shackle(t, z, r=.026, look=STEEL): t.pipe([(math.cos(a) * r, 0, z + math.sin(a) * r * 1.2) for a in 2 * PI * np.arange(12) / 12], r * .3, look, 6, closed=True)
def plate(t, look=STEEL):
    """Where it is bolted to the belly."""
    t.lathe([(0, -.030), (.026, -.029), (.030, -.02), (.052, -.016), (.056, -.008), (.055, .006)], look.but(more=[rivets("r", .043, 6, .007, .002)]), 18, ends=True)


def searchlight():
    t = Toy("searchlight", 7); C = Vector((0, .0, -.30)); D = at(*C) @ rot("X", -112)      # it looks ahead and down
    black = Look("#24262a", .5, layers=[tone(.25, 9), grain(140, .0016, .15), grime("#6b6257", .3), scuff("#a7abaf", .9, 26, .35, 1)], round=.005)
    plate(t); t.lathe([(.0, -.085), (.036, -.085), (.04, -.078), (.04, -.03), (.034, -.026)], black, 18)
    arm = [(x, 0, z) for x, z in ((-.186, -.30), (-.188, -.22), (-.178, -.145), (-.14, -.105), (-.07, -.088), (0, -.086), (.07, -.088), (.14, -.105), (.178, -.145), (.188, -.22), (.186, -.30))]
    t.grid([[(p[0] + n[0] * a, b, p[2] + n[1] * a) for a, b in ((-.006, -.024), (.006, -.024), (.006, .024), (-.006, .024))] for p, n in ((q, (math.cos(w), math.sin(w))) for q, w in zip(arm, np.linspace(PI, 0, 11)))], black, closed=True, ends=True, wound=False)
    for s in (1, -1): t.lathe([(.03, -.004), (.034, .004), (.034, .018), (.028, .024), (.012, .026), (0, .026)], CHROME.but(more=[ribs("ang", 1 / 24, .002)]), 14, m=at(s * .188, 0, C.z) @ rot("Y", 90 * s))
    white = Look("#ece9e0", .3, 0, .7, layers=[tone(.1, 6), grain(70, .0006), panel("z", .055), rivets("z", .075, 20, .005, .0016), spots("#8d8270", .22, 28, .6), grime("#3b342b", .7), scuff("#9da1a5", .8, 26, .35, 1, 0)], round=.005)
    fins = Look("#2b2e33", .45, .4, layers=[tone(.25, 9), lambda S: setattr(S, "h", S.N.add(S.h, S.N.mul(S.N.sin(S.N.mul(S.z, 2 * PI / .02)), .005))), lambda S: over(S, S.N.mul(S.N.inv(S.N.step(S.N.sin(S.N.mul(S.z, 2 * PI / .02)), -.8, .2)), .8), "#08090a"), scuff("#a7abaf", .7, 26, .35, 1)], round=0)
    t.lathe([(0, -.165), (.05, -.163), (.082, -.148), (.092, -.13), (.105, -.065), (.118, -.03)], fins, 24, m=D); t.lathe([(.122, -.034), (.134, -.02), (.152, .03), (.162, .085), (.164, .10)], white, 28, m=D)
    t.lathe([(.164, .095), (.176, .1), (.178, .112), (.176, .135), (.168, .142), (.156, .14), (.153, .128)], CHROME, 30, m=D)
    def lens(S):
        N = S.N; w = N.sin(N.mul(S.r, 2 * PI / .021)); S.h = N.add(S.h, N.mul(w, N.step(S.r, .03, .036), .0022)); over(S, N.inv(N.step(S.r, .02, .13)), "#fff6d8"); over(S, N.inv(N.step(S.r, .0, .055)), "#ffffff"); over(S, N.mul(N.step(S.r, .128, .154), .6), "#e0a83c"); over(S, N.mul(N.inv(N.step(w, -.9, -.2)), N.step(S.r, .03, .036), .3), "#f0b94a")
    t.lathe([(.154, .128), (.12, .139), (.07, .147), (0, .151)], Look("#ffe08a", .08, 0, 1, layers=[lens], round=0, shade=.2), 30, m=D, weight=1.5)
    for a in (45, 135, 225, 315): t.box(.03, .02, .02, STEEL, m=D @ rot("Z", a) @ at(.176, 0, .118), bev=.004)
    t.pipe([(.03, -.03, -.05), (.05, -.10, -.10), (.045, -.16, -.17), (.02, -.135, -.235)], .009, Look("#17181a", .6, round=0), 6, 3); return t


def bucket():
    t = Toy("bucket", 8); z0, top, low = LOAD["bucket"], -.735, -1.09; R, r_ = .195, .135; plate(t); shackle(t, -.045); rope(t, (0, 0, -.05), (0, 0, z0), .0165, ROPE, 7, .06); whip = ROPE.but(more=[ribs("z", .016, .004)])
    for a in (-.10, z0 + .05): t.lathe([(.017, -.028), (.025, -.024), (.026, .024), (.017, .028)], whip, 9, m=at(0, 0, a))
    t.pipe([(0, math.sin(a) * .022, z0 - .014 + math.cos(a) * .028) for a in 2 * PI * np.arange(10) / 10], .0075, STEEL, 6, closed=True)
    def zinc(S):
        N = S.N; d, c = N.cells(S.pos, 26); q = N.xyz(c); over(S, N.mul(q[0], .55), "#dfe5e8"); over(S, N.mul(q[1], .5), "#7f8a91"); S.rough = N.add(.3, N.mul(q[2], .24)); d2, c2 = N.cells(S.pos, 70); over(S, N.mul(N.xyz(c2)[0], .25), "#eef2f4")
        over(S, N.mul(N.noise(S.pos, 13, .60, .72, 6), .7), "#7d6a52", .75, .2); over(S, N.mul(N.inv(N.step(S.z, low + .01, low + .05)), N.noise(S.pos, 20, .42, .6), .8), "#6a4a30", .8, .2)
    look_ = Look("#aeb7bd", .4, .9, layers=[zinc, band("ang", .247, .253, "#8b9499", h=.003, soft=.001), grain(60, .0006), grime("#2a2622", .8, .8), scuff("#eef2f4", .5, 24, .25)], round=.004); at_ = lambda z: r_ + (R - r_) * (z - low) / (top - low)
    t.lathe([(r_ - .012, low + .018), (r_ - .004, low), (r_ + .003, low), (r_ + .004, low + .022), (at_(low + .1), low + .1), (at_(low + .112) + .005, low + .112), (at_(low + .124), low + .124), (at_(top - .1), top - .1), (at_(top - .088) + .005, top - .088), (at_(top - .076), top - .076), (R, top - .012), (R + .009, top - .008), (R + .010, top + .004), (R + .002, top + .008), (R - .004, top), (at_(top - .06) - .004, top - .06)], look_, 22, weight=1.1)
    t.lathe([(0, low + .018), (r_ - .012, low + .018)], look_, 16, wound=False, weight=.4)
    def wet(S): N = S.N; d = N.add(S.r, N.mul(N.noise(S.p, 9), .05)); S.h = N.add(N.mul(N.sin(N.mul(d, 2 * PI / .045)), .0028), N.mul(N.noise(S.p, 16), .008)); over(S, N.noise(S.p, 7, .4, .65), "#3f93b4"); over(S, N.mul(N.noise(S.p, 1, .62, .7, 3, (22, 34, 1)), .55), "#bfe6f0"); over(S, N.mul(N.step(S.r, .15, .185), .6), "#143a4a")
    t.lathe([(at_(top - .045) - .004, top - .046), (.12, top - .044), (0, top - .043)], Look("#1f6a8c", .04, 0, 1, layers=[wet], round=0, shade=.3), 22, wound=True, weight=1.4)
    for s in (1, -1): t.box(.05, .012, .06, STEEL.but(more=[grime("#3a2a1c", .6)]), m=at(s * (R + .004), 0, top - .028) @ rot("Z", 90), bev=.004); t.lathe([(.012, 0), (.012, .008), (0, .011)], STEEL, 8, m=at(s * (R + .009), 0, top - .022) @ rot("Y", 90 * s))
    peak = z0 - .045; t.pipe([(math.sin(a) * (R + .012), 0, top - .02 + math.cos(a) ** .75 * (peak - top + .02) if math.cos(a) > 1e-6 else top - .02) for a in np.linspace(-PI / 2, PI / 2, 15)], .0068, STEEL, 6)
    return t


def ladder():
    t = Toy("ladder", 9); X, n = .125, 7; wood = Look("#c4935a", .62, layers=[grain(1, .0016, .1, (7, 100, 100)), lambda S: over(S, S.N.mul(S.N.noise(S.p, 1, .45, .7, 4, (5, 80, 80)), .65), "#7d4f26"), tone(.2, 6), grime("#3a2616", .6), spots("#5a3a20", .3, 24), scuff("#ead0a2", .7)], round=.004)
    t.box(.32, .06, .034, STEEL.but(more=[rivets("y", 0, .05, .008, .002, "x")]), m=at(0, 0, -.012), bev=.006); wrap = ROPE.but(more=[ribs("z", .014, .004)])
    for s in (1, -1):
        rope(t, (s * X, 0, -.028), (s * X, 0, -1.2), .0125, ROPE, 5, .0745); t.lathe([(.0125, -.022), (.021, -.018), (.022, .014), (.0125, .018)], wrap, 6, m=at(s * X, 0, -.05)); t.lathe([(0, -.03), (.016, -.036), (.024, -.012), (.02, .006), (.0125, .014)], wrap, 6, m=at(s * X, 0, -1.2))
    for i in range(n):
        z = -.175 - i * .158; t.lathe([(0, -.172), (.0135, -.171), (.0172, -.164), (.0172, .164), (.0135, .171), (0, .172)], wood, 8, m=at(0, 0, z) @ rot("Y", 90) @ rot("Z", i * 77))
        for s in (1, -1): t.lathe([(.0125, -.034), (.0235, -.022), (.0245, .010), (.0125, .032)], wrap, 6, m=at(s * X, 0, z), weight=.8)
    return t


def crate():
    t = Toy("crate", 10); t.quality = 66; z0 = LOAD["crate"]; W, H = .40, .34; mid = -.80; hi, lo = mid + H / 2, mid - H / 2; plate(t); shackle(t, -.045); rope(t, (0, 0, -.05), (0, 0, z0), .0165, ROPE, 7, .06); t.pipe([(math.sin(a) * .036, 0, z0 - .022 + math.cos(a) * .036) for a in 2 * PI * np.arange(14) / 14], .009, STEEL, 6, closed=True); whip = ROPE.but(more=[ribs("z", .014, .004)])
    for a in (-.10, z0 + .06): t.lathe([(.017, -.028), (.025, -.024), (.026, .024), (.017, .028)], whip, 9, m=at(0, 0, a))
    def pine(long, gap=None):
        """Boards with grain along x, y or z; gap: (axis across them, how wide each is)."""
        s = tuple(5 if a == long else 95 for a in "xyz")
        def f(S):
            N = S.N; over(S, N.mul(N.noise(S.p, 1, .42, .68, 4, s), .7), "#8f5f2e"); S.h = N.add(S.h, N.mul(N.noise(S.p, 1, stretch=s), .0022)); d, c = N.cells(S.p, 7); over(S, N.mul(N.inv(N.step(d, .06, .12)), .8), "#5a3416")
            if gap: q = N.mul(getattr(S, gap[0]), 1 / gap[1]); e = N.mul(N.add(.5, N.mul(N.abs(N.add(N.fract(q), -.5)), -1)), gap[1]); k = N.math("FLOOR", q); over(S, N.mul(N.fract(N.mul(N.sin(N.mul(k, 12.99)), 43.7)), .35), "#e9c58c"); over(S, N.inv(N.step(e, .003, .006)), "#1e1209", .9, h=-.008)
        return f
    def stencil(S):
        """Two arrows: this way up."""
        N = S.N; side = N.max(N.abs(S.x), N.abs(S.y)); u = N.math("MULTIPLY_ADD", 1, S.x, 0); u = N.fmix(N.math("GREATER_THAN", N.abs(S.x), W / 2 - .02), S.x, S.y)
        for c in (-.055, .055): d = N.abs(N.add(u, -c)); shaft = N.mul(N.math("LESS_THAN", d, .011), N.between(S.z, -.075, .02, .001)); head = N.mul(N.math("LESS_THAN", d, N.mul(N.add(.075, N.mul(S.z, -1)), .62)), N.between(S.z, .02, .08, .001)); over(S, N.mul(N.max(shaft, head), N.noise(S.p, 60, .3, .45), .88, N.math("LESS_THAN", N.abs(S.z), .1)), "#8c1a14", .8)
        over(S, N.mul(N.between(S.z, -.096, -.088, .001), N.math("LESS_THAN", N.abs(u), .085), .85), "#8c1a14", .8)
    base = Look("#c6975b", .74, layers=[pine("x", ("z", .068)), stencil, tone(.2, 5), grime("#2e1d10", .7), scuff("#ecd2a2", .6)], round=0); t.box(W - .03, W - .03, H - .02, base, m=at(0, 0, mid), bev=0, weight=1.1)
    nails = lambda S: over(S, S.N.inv(S.N.step(S.N.math("SQRT", S.N.add(S.N.mul(*(2 * [S.N.add(S.N.abs(S.x), -(W / 2 - .03))])), S.N.mul(S.z, S.z))), .005, .007)), "#3a3835", .5, .8)
    board = lambda ax: Look("#d2a467", .7, layers=[pine(ax), nails, tone(.25, 4), grime("#2e1d10", .7), scuff("#f0dab0", .8, 24)], round=.004); bx, bz = board("x"), board("z"); w, th = .058, .022
    for a in range(4):
        m = rot("Z", 90 * a) @ at(0, W / 2 - th / 2, mid)
        for s in (1, -1): t.box(W, th, w, bx, m=m @ at(0, 0, s * (H / 2 - w / 2)), bev=0); t.box(w, th, H - 2 * w, bz, m=m @ at(s * (W / 2 - w / 2 - .0), .0, 0), bev=0) if s > 0 else None
    for y in (-1, 1): t.box(W - .02, w, th * .9, bx, m=at(0, y * (W / 2 - w / 2), hi - .004), bev=0)
    # the net
    o = W / 2 + .012; q, r = .0085, []
    for c in (-.105, .105):
        for k in (0, 90): t.pipe([(c, -o, lo + .05), (c, -o, hi - .02), (c, -o + .02, hi + .014), (c, 0, hi + .017), (c, o - .02, hi + .014), (c, o, hi - .02), (c, o, lo + .05)], q, ROPE.but(layers=[grain(170, .002, .1, detail=4), tone(.35, 60)]), 5, m=rot("Z", k))
    for z in (mid + .065, lo + .055): t.pipe([(x * o, y * o, z) for x, y in ((1, .92), (.92, 1), (-.92, 1), (-1, .92), (-1, -.92), (-.92, -1), (.92, -1), (1, -.92))], q, ROPE.but(layers=[grain(170, .002, .1, detail=4), tone(.35, 60)]), 5, closed=True)
    knot = Look("#bf9f68", .9, layers=[grain(120, .004), tone(.3, 40)], round=0)
    for a in range(4):
        for c in (-.105, .105):
            for z in (mid + .065, lo + .055): t.lathe([(0, -.02), (.017, -.008), (.017, .008), (0, .02)], knot, 6, m=rot("Z", 90 * a) @ at(c, -o - .004, z), weight=.6)
    for sx, sy in ((1, 1), (1, -1), (-1, 1), (-1, -1)): t.pipe([(0, 0, z0 - .05), (sx * .06, sy * .06, z0 - .115), (sx * (o - .02), sy * (o - .02), hi + .012), (sx * (o + .0), sy * (o + .0), hi - .03), (sx * (o + .0), sy * (o + .0), lo + .055)], .0095, ROPE.but(layers=[grain(170, .002, .1, detail=4), tone(.35, 60)]), 5)
    return t


def magnet():
    t = Toy("magnet", 11); z0 = LOAD["magnet"]; plate(t); shackle(t, -.045); rope(t, (0, 0, -.05), (0, 0, z0), .0125, CABLE, 7, .06); t.lathe([(.012, -.045), (.02, -.042), (.021, .03), (.012, .036)], BRASS, 10, m=at(0, 0, z0 + .05)); t.lathe([(.012, -.036), (.021, -.03), (.02, .03), (.012, .036)], BRASS, 10, m=at(0, 0, -.105))
    t.pipe([(0, math.sin(a) * .028, z0 - .02 + math.cos(a) * .034) for a in 2 * PI * np.arange(12) / 12], .0085, STEEL, 6, closed=True); R, w, d = .165, .052, .066; c = z0 - .085 - R - w; leg = .20; tip = .085      # a horseshoe across the way it flies, so that it is seen as one from behind
    t.lathe([(.045, -.012), (.045, .014), (.022, .026), (.02, .05), (0, .052)], STEEL, 14, m=at(0, 0, c + R + w))
    ring = [(-w, -d + .014), (-w + .014, -d), (w - .014, -d), (w, -d + .014), (w, d - .014), (w - .014, d), (-w + .014, d), (-w, d - .014)]; path = [(R, -leg, 0.)] + [(R * math.cos(a), R * math.sin(a), a) for a in np.linspace(0, PI, 15)] + [(-R, -leg, PI)]
    skin = lambda p: [[(x + math.cos(a) * u, v, c + z + math.sin(a) * u) for u, v in ring] for x, z, a in p]
    red = Look("#c4121a", .42, 0, .25, layers=[tone(.1, 5), grain(60, .0008), grain(9, .004), spots("#4c4a48", .34, 22, .45, .9, 0, -.0014), grime("#2c0a0a", .6), scuff("#8f9296", .85, 24, .35, 1, 0), scratches("#e7a49c", .3)], round=.007)
    t.grid(skin(path), red, closed=True, ends=False, wound=False, angle=50, weight=1.1); bright = Look("#c5cace", .24, 1, layers=[tone(.14, 8), grain(1, .0009, .2, (5, 60, 60)), spots("#6b4a30", .35, 26, .7, .3), grime("#2b2622", .7), scuff("#f1f4f6", .6)], round=.007)
    g = .003; ring = [(u * (1 + g / w), v * (1 + g / d)) for u, v in ring]
    for s in (1, -1): t.grid(skin([(s * R, -leg + .002, 0), (s * R, -leg - tip, 0)]), bright, closed=True, ends=True, wound=False, angle=50)
    nail = STEEL.but("#8d9094"); foot = c - leg - tip
    for x, y, tilt, yaw, l in ((-R + .02, .02, 12, 40, .15), (-R - .025, -.03, -16, 10, .13), (R - .012, .0, 9, 100, .16), (R + .02, -.04, -14, 200, .11)): t.lathe([(0, 0), (.015, 0), (.015, -.006), (.0058, -.009), (.0055, -l + .02), (0, -l)][::-1], nail, 7, m=at(x, y, foot + .001) @ rot("Z", yaw) @ rot("X", tilt), wound=False)
    return t


# ---------------------------------------------------------------- towed behind
def banner():
    t = Toy("banner", 12); L0, L, H = .46, 1.42, .50; n = 20; spar = Look("#c4935a", .55, layers=[tone(.2, 6), grain(1, .001, .1, (90, 90, 6)), scuff("#ead0a2", .6)], round=.003)
    def cloth(S):
        N = S.N; y = N.add(N.mul(S.y, -1), -L0); z = S.z; q = H / 4; ends = N.max(N.math("LESS_THAN", y, 3 * q), N.math("GREATER_THAN", y, L - 3 * q)); far = N.math("GREATER_THAN", y, L / 2)
        v = N.fmix(far, y, N.add(L, N.mul(y, -1))); odd = N.math("MODULO", N.add(N.math("FLOOR", N.mul(v, 1 / q)), N.math("FLOOR", N.mul(N.add(z, H / 2), 1 / q)), 40), 2); chk = N.math("GREATER_THAN", odd, .5)
        cx, cz = N.add(y, -L / 2), z; r = N.math("SQRT", N.add(N.mul(cx, cx), N.mul(cz, cz))); a = N.math("ARCTAN2", cx, cz); f = N.mul(N.abs(N.add(N.fract(N.add(N.mul(a, 5 / (2 * PI)), .5)), -.5)), 2 * PI / 5); R, ri = .215, .092; ix, iy = ri * math.cos(PI / 5), ri * math.sin(PI / 5); nx, ny = iy, R - ix; k = math.hypot(nx, ny)
        dist = N.add(N.mul(r, N.math("COSINE", f), nx / k), N.mul(r, N.sin(f), ny / k), -R * nx / k); star = N.inv(N.step(dist, -.001, .001)); over(S, N.mul(ends, N.fmix(chk, 1, 0)), "#f3ecd8"); over(S, N.mul(ends, chk), "#17181c"); over(S, star, "#ffd23a"); over(S, N.between(dist, -.011, -.0085, .0006), "#a8790c", h=-.001); over(S, N.mul(N.between(dist, .012, .02, .0008)), "#f3ecd8")
        for b in (3 * q, L - 3 * q): over(S, N.between(y, b - .008, b + .008, .001), "#f3ecd8", h=.001)
        e = N.add(H / 2, N.mul(N.abs(z), -1)); over(S, N.between(e, .0165, .0195, .0006), "#6d5f4c", h=-.0012); over(S, N.between(y, L - .021, L - .018, .0006), "#6d5f4c", h=-.0012); S.h = N.add(S.h, N.mul(N.sin(N.mul(S.y, 1100)), N.sin(N.mul(S.z, 1100)), .0005), N.mul(N.noise(S.p, 1, stretch=(1, 3, 9)), .012))
        over(S, N.mul(N.noise(S.p, 5, .5, .75), .22), "#5d4c3a")
    rows = [[(.036 * u ** .7 * math.sin(u * 11 + .6 * v) + .006 * v * u, -(L0 + L * u), v * H / 2) for v in (-1, -.4, .4, 1)] for u in np.linspace(0, 1, n + 1)]; t.leaf(rows, Look("#c8141f", .8, layers=[cloth, tone(.12, 5), scuff("#fff4dc", .3)], round=0), .004, weight=1.35)
    t.pipe([(0, -L0 + .004, -H / 2 - .035), (0, -L0 + .004, 0), (0, -L0 + .004, H / 2 + .035)], .0125, spar, 7)
    for s in (1, -1): t.lathe([(0, -.02), (.018, -.012), (.021, 0), (.016, .013), (0, .02)], Look("#d8a21c", .3, .7, layers=[tone(.15, 9)], round=0), 9, m=at(0, -L0 + .004, s * (H / 2 + .045))); rope(t, (0, -.03, 0), (0, -L0 + .008, s * (H / 2 + .012)), .0058, CORD, 4, .06); t.lathe([(0, -.013), (.013, -.006), (.013, .006), (0, .013)], CORD, 6, m=at(0, -L0 + .008, s * (H / 2 + .012)))
    t.lathe([(0, -.012), (.014, -.008), (.017, .004), (.012, .02), (0, .03)], BRASS, 10, m=BACK); t.pipe([(math.cos(a) * .015, -.036 + math.sin(a) * .015, 0) for a in 2 * PI * np.arange(10) / 10], .0042, STEEL, 5, closed=True); return t


def windsock():
    t = Toy("windsock", 13); t.quality = 66; L0, L, R0, R1 = .30, .92, .165, .088; n = 14; rows = []
    for i in range(n + 1): u = i / n; rows.append((R0 + (R1 - R0) * u, L0 + L * u))
    def stripes(S):
        N = S.N; u = N.mul(N.add(S.z, -L0), 5 / L); over(S, N.math("GREATER_THAN", N.fract(N.mul(u, .5)), .5), "#f4efe2"); f = N.fract(u); e = N.mul(N.min(f, N.inv(f)), L / 5); over(S, N.inv(N.step(e, .0012, .003)), "#7a3410", h=-.002); over(S, N.mul(N.between(e, .007, .0095, .0006), N.math("GREATER_THAN", N.fract(N.mul(S.ang, 90)), .35)), "#fff6e4", h=.0008)
        S.h = N.add(S.h, N.mul(N.noise(S.p, 1, stretch=(14, 14, 5)), .014), N.mul(N.sin(N.mul(S.ang, 2 * PI * 150)), N.sin(N.mul(S.z, 1100)), .0004)); over(S, N.between(S.ang, .2485, .2515, .0006), "#7a3410", h=.002); over(S, N.mul(N.noise(S.p, 6, .52, .75), .25), "#6b5138")
    wave = lambda v: v * np.c_[(k := 1 + .035 * np.sin(np.arctan2(v[:, 1], v[:, 0]) * 3 + v[:, 2] * 14) * np.clip((v[:, 2] - L0) * 2, 0, 1)), k, np.ones(len(v))]; cloth = Look("#ee5a10", .8, layers=[stripes, tone(.12, 6), scuff("#ffe3c4", .3)], round=0)
    t.lathe(rows[::-1], cloth, 16, m=BACK, squash=wave, wound=True, weight=1.2); s = t.shapes[-1]; t.lathe([(r - .004, z) for r, z in rows], cloth.but(more=[lambda S: over(S, .45, "#5a2408")]), 16, m=BACK, squash=wave, wound=True, weight=.45)
    # outside looks out, inside looks in, whichever way the rows ran
    for q, out in ((t.shapes[-2], 1), (t.shapes[-1], -1)):
        a, b, c = (q.loc[i] for i in q.f[0][:3]); mid = (a + b + c) / 3
        if np.dot(np.cross(b - a, c - a), (mid[0], mid[1], 0)) * out < 0: q.f = [f[::-1] for f in q.f]
    t.pipe([(math.cos(a) * R0, math.sin(a) * R0, L0) for a in 2 * PI * np.arange(20) / 20], .0095, STEEL, 6, closed=True, m=BACK); t.pipe([(math.cos(a) * R1, math.sin(a) * R1, L0 + L) for a in 2 * PI * np.arange(14) / 14], .005, Look("#d9480a", .8, layers=[tone(.2, 9)], round=0), 5, closed=True, m=BACK)
    for a in (90, 210, 330): p = (math.cos(math.radians(a)) * R0, -L0, math.sin(math.radians(a)) * R0); rope(t, (0, -.03, 0), p, .0052, CORD, 4, .06); t.lathe([(0, -.014), (.0135, -.006), (.0135, .006), (0, .014)], CORD, 6, m=at(*p))
    t.lathe([(0, -.012), (.014, -.008), (.017, .004), (.012, .02), (0, .03)], BRASS, 10, m=BACK); return t


def kitetail():
    t = Toy("kitetail", 14); r = t.rnd; L = 1.55; line = lambda y: (.006 * math.sin(y * 9), -y, .006 * math.cos(y * 7) - .006); ys = np.linspace(0, L, 23); t.pipe([line(y) for y in ys], .0115, CORD.but(layers=[grain(150, .002), tone(.3, 60)]), 5)
    t.lathe([(0, -.012), (.014, -.008), (.017, .004), (.012, .02), (0, .03)], BRASS, 10, m=BACK); cols = [("#d0121c", "#ffd23a"), ("#ffc414", "#c8141f"), ("#1450c4", "#fff3d8"), ("#0f8f44", "#ffd23a"), ("#d4146c", "#fff3d8")]
    def cotton(a, b):
        def f(S):
            N = S.N; far = N.abs(S.x); over(S, N.between(far, .134, .149, .0008), b); S.h = N.add(S.h, N.mul(N.sin(N.mul(S.x, 1400)), N.sin(N.mul(S.y, 1400)), .0004), N.mul(N.sin(N.mul(N.math("DIVIDE", S.y, N.add(far, .04)), 10)), N.inv(N.step(far, .03, .13)), .008)); over(S, N.mul(N.inv(N.step(far, .015, .055)), .5), "#2a1712")
        return Look(a, .78, layers=[f, tone(.16, 9), scuff("#fff6e6", .25)], round=0)
    for i, (a, b) in enumerate(cols):      # plump bows in plain strong colours: patterns turn to grey a few metres off. Tipped back, or whoever follows sees only their edges
        y = .24 + i * .29; look_ = cotton(a, b); size = 1.5 - .06 * i; turn = [18, -42, 30, -20, 48][i]; m = at(*line(y)) @ rot("Y", turn) @ rot("X", 58) @ rot("Z", r.uniform(-8, 8)) @ scale(size, size * .92, size)
        for s in (1, -1):
            for face in (1, -1): t.grid([[(s * x, w * q, face * puff * (1 - q ** 4 * .85) + .010 * math.sin(x * 26 + q)) for q in ((-1, -.4, .4, 1) if s * face > 0 else (1, .4, -.4, -1))] for x, w, puff in ((.008, .024, .016), (.045, .042, .030), (.10, .066, .034), (.142, .080, .020), (.158, .084, .002))], look_, m=m, angle=70)
        t.lathe([(0, -.030), (.024, -.024), (.032, 0), (.024, .024), (0, .030)], look_, 8, m=m @ BACK)
    return t


AIR = [fin, aerial, beacon, radar, jetpod, searchlight, bucket, ladder, crate, magnet, banner, windsock, kitetail]
if __name__ == "__main__": run(AIR)
