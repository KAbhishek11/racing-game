"""Parts of the first round, for several kinds of vehicle: some to stand on top, some for the back. road.py has those made for cars and bikes. See kit.py for how to run it."""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import *

BACK = rot("X", 90)     # lays a shape drawn along z behind the vehicle: its z runs back, its y up
BRASS = Look("#c79f45", .3, 1, layers=[tone(.25, 9), grain(40, .0006, .25), spots("#5f4420", .5, 18, .5), scratches("#f3dfa8", .45, 1, (60, 60, 5), .4), grime("#2e2010", .9, .7), scuff("#f0d79a", .7, 20, .18)], round=.008)
STEEL = Look("#b4b8bd", .3, 1, layers=[tone(.2, 9), grain(50, .0005, .25), grime("#2b2622", .7, .7)], round=.004)
STRING = Look("#d8cbb0", .9, layers=[tone(.3, 30), lambda S: setattr(S, "h", S.N.mul(S.N.sin(S.N.mul(S.N.add(S.pos and S.N.xyz(S.pos)[1], S.N.xyz(S.pos)[2]), 700)), .0008))], round=0)


# ---------------------------------------------------------------- on top
def duck():
    t = Toy("duck", 3); mx = lambda p: np.c_[np.abs(p[:, 0]), p[:, 1:]]
    def head(p): return ball(p, (0, .1, .372), (.112, .118, .112))
    def bill(p):
        q = p.copy(); q[:, 2] -= np.maximum(q[:, 1] - .2, 0) ** 2 * 3.2 - .16 * np.maximum(np.abs(q[:, 0]) - .01, 0) * 1.1; up = ball(q, (0, .2, .357), (.068, .098, .021)); low = ball(q, (0, .192, .331), (.054, .076, .017)); return melt(melt(up, low, .006), ball(p, (0, .185, .355), (.046, .06, .036)), .03)
    def wing(p):
        q = tilted(mx(p), (.146, -.05, .185), "X", -14); q = q @ np.array(rot("Z", -5).to_3x3()); d = ball(q, (0, 0, 0), (.034, .135, .076)); return d + .007 * np.exp(-((np.sin(q[:, 2] * 105 + q[:, 1] * 12) - 1) ** 2) * 6) * np.clip(-q[:, 1] * 14, 0, 1)
    def body(p):
        b = melt(ball(p, (0, -.02, .15), (.172, .232, .15)), ball(p, (0, .09, .16), (.142, .15, .135)), .06); b = melt(b, limb(p, (0, -.17, .2), (0, -.285, .3), .085, .016), .1); b = melt(b, limb(p, (0, .09, .22), (0, .1, .34), .105, .085), .07); return melt(b, head(p), .035)
    def eye(p): return ball(mx(p), (.083, .166, .4), .021)
    def all_(p): return np.maximum(melt(melt(melt(body(p), wing(p), .009), eye(p), .008), bill(p), .012), .004 - p[:, 2])
    paint = lambda S: [over(S, S.N.inv(S.N.step(S.aux[0], -.0015, .0015)), "#e2560d", .34), over(S, S.N.mul(S.N.inv(S.N.step(S.aux[0], -.002, .002)), S.N.step(S.y, .262, .284), S.N.noise(S.p, 70, .46, .54, 5)), "#f3b23a", .55), over(S, S.N.inv(S.N.step(S.aux[1], .0, .002)), "#0d0c0c", .16), over(S, S.N.inv(S.N.step(S.aux[2], .0, .002)), "#f4f1e6", .2)]
    rubber = Look("#fbc40c", .3, layers=[tone(.12, 5), lambda S: over(S, S.N.mul(S.N.inv(S.N.step(S.z, .0, .2)), .35), "#e08a08"), paint, seam("x", 0, .0035, .0016, None), grain(110, .0007, .15), grime("#6b3d08", .55, .6), spots("#a86a10", .3, 30, .6), scuff("#ffe08a", .5, 24, .5)], round=0)
    t.sculpt(all_, (-.22, -.32, -.02), (.22, .32, .52), rubber, 1450, 150, lambda p: np.c_[bill(p) - np.minimum(body(p), .02), eye(p), ball(mx(p), (.097, .18, .41), .0065)]); return t


def partyhat():
    t = Toy("partyhat", 5); H, R = .56, .2
    def dots(S):
        N = S.N; u = N.mul(N.add(S.ang, .5), 10); row = N.mul(S.z, 10 / .62); odd = N.mul(N.math("FLOOR", row), .5); a = N.add(N.fract(N.add(u, odd)), -.5); b = N.add(N.fract(row), -.5); wide = N.mul(S.r, 2 * PI / 10 / .062)
        d = N.math("SQRT", N.add(N.mul(a, a, wide, wide), N.mul(b, b))); over(S, N.mul(N.inv(N.step(d, .25, .27)), N.math("LESS_THAN", S.z, .372)), "#f7f0dc", .5)
    card = Look("#0e9aa8", .42, layers=[tone(.12, 5), dots, grain(90, .0006), lambda S: over(S, S.N.between(S.ang, -.253, -.249, .0008), "#06525a", h=-.002), spots("#d6e6e4", .2, 30, .6), scuff("#e9e4d6", .8, 24, .8)], round=.004)
    band_ = Look("#d8a21c", .3, .6, layers=[glitter(["#ffcf3a", "#d8930f", "#fff0b0", "#b87408", "#f7b51e", "#fff8dc"], 120)], round=0)
    ring = lambda r, z, k: [(math.cos(a) * r * k, math.sin(a) * r / k, z) for a in 2 * PI * np.arange(26) / 26]
    t.grid([ring(R + (.012 - R) * z / H, z, 1 + .035 * (1 - z / H)) for z in (0, .19, .38, H)], card, closed=True)
    t.grid([ring((R + (.012 - R) * z / H) * .97, z, 1 + .035 * (1 - z / H)) for z in (.2, 0)], Look("#cfc8b6", .85), closed=True, weight=.3)
    t.grid([ring(R + (.012 - R) * z / H + g, z, 1.035) for z, g in ((-.0, 0), (.004, .009), (.046, .008), (.052, 0))], band_, closed=True, weight=1.4)
    foil = Look("#e7b32a", .3, .35, layers=[lambda S: setattr(S, "col", S.N.mix(S.id, "#ffe27a", "#e09a14")), grain(70, .002, .3)], round=0); r = t.rnd
    for i in range(96):     # a tuft of tinsel
        a, e = r.uniform(0, 360), math.degrees(math.asin(r.uniform(-.5, 1))); L = r.uniform(.05, .085); w = .0065
        rows = [[(-w * k, -.012 * q * q, z), (w * k, -.012 * q * q, z)] for q, z, k in ((0, .004, .7), (1.8, L, .8))]; t.leaf(rows, foil, .001, m=at(0, 0, H + .005) @ rot("Z", a) @ rot("Y", 90 - e), weight=.7)
    return t


def siren():
    t = Toy("siren", 4); rubber = Look("#19191b", .7, layers=[tone(.3, 9), grain(90, .001), scuff("#5c5a57", .7), spots("#6f675c", .35, 20)], round=.006)
    t.lathe([(.19, 0), (.2, .012), (.2, .035), (.178, .05), (.172, .052)], rubber, 28); t.lathe([(0, .001), (.19, .001)], rubber, 14, wound=False, weight=.2)
    chrome = STEEL.but("#d5d9dd", rough=.14); t.lathe([(.172, .05), (.177, .056), (.177, .078), (.171, .084), (.16, .086)], chrome, 28); [t.lathe([(.011, 0), (.01, .004), (0, .004)], STEEL, 8, m=rot("Z", a) @ at(.176, 0, .067) @ rot("Y", 90)) for a in (45, 135, 225, 315)]
    def glass(S):
        N = S.N; rib = N.sin(N.mul(S.ang, 2 * PI * 36)); lamp = N.mul(N.between(S.z, .135, .215, .012), N.inv(N.step(N.abs(N.add(N.fract(N.add(N.mul(S.ang, 3), .5)), -.5)), .13, .2))); over(S, N.mul(N.inv(N.step(S.z, .1, .3)), .75), "#1c6cff"); over(S, N.mul(N.inv(N.step(S.z, .086, .11)), .8), "#041a6a"); over(S, N.mul(lamp, .55), "#58adff")
        S.h = N.add(S.h, N.mul(rib, N.step(S.z, .092, .105), N.inv(N.step(S.z, .235, .275)), .0028)); over(S, N.mul(N.step(rib, .6, 1), N.step(S.z, .092, .105), N.inv(N.step(S.z, .235, .275)), .3), "#4d9bff"); over(S, N.between(S.z, .285, .291, .002), "#0626a0")
    t.lathe([(.158, .085), (.158, .1), (.154, .2), (.146, .262), (.128, .3), (.092, .326), (.045, .338), (0, .341)], Look("#0a3fd6", .1, layers=[glass, tone(.1, 8), spots("#8fb4e8", .2, 40, .4), scuff("#9cc6ff", .4, 30, .3)], round=0), 32, weight=1.2)
    t.lathe([(.024, .334), (.024, .347), (.018, .352), (0, .352)], chrome, 10); return t


def propcap():
    t = Toy("propcap", 6); cols = ["#c4161f", "#f0b310", "#1552b5", "#c4161f", "#f0b310", "#1552b5"]; Z = 28
    fuzz = [tone(.2, 16), grain(240, .0012, .1), grain(60, .001)]
    def gores(S):
        N = S.N; g = N.math("FLOOR", N.mul(N.add(S.ang, .5), 6))
        for i, c in enumerate(cols): over(S, N.math("COMPARE", g, i), c)
        f = N.abs(N.add(N.fract(N.mul(N.add(S.ang, .5), 6)), -.5)); d = N.mul(N.add(.5, N.mul(f, -1)), 2 * PI / 6, S.r); over(S, N.inv(N.step(d, .001, .006)), h=-.005); over(S, N.mul(N.between(d, .0095, .0125, .0006), N.math("GREATER_THAN", N.fract(N.mul(S.z, 62)), .35)), "#f3ead6", h=.001)
    felt = Look("#c4161f", .92, layers=[gores] + fuzz + [grime("#2a1512", .6, .95), spots("#f3e6d6", .16, 60)], round=0)
    prof = [(.2, 0), (.206, .03), (.2, .085), (.18, .14), (.145, .182), (.1, .211), (.05, .225), (0, .229)]; puff = lambda v: v * np.c_[(k := 1 + .035 * np.abs(np.cos(3 * np.arctan2(v[:, 1], v[:, 0]) + PI / 2)) * np.minimum(1, (v[:, 2] + .06) * 4)), k * 1.06, np.ones(len(v))]
    t.lathe(prof, felt, Z, squash=puff); t.lathe([(.197, .004), (0, .02)], Look("#3a2a24", .95), 12, wound=False, weight=.2)
    t.lathe([(.204, -.001), (.213, .006), (.213, .028), (.205, .034)], Look("#1552b5", .9, layers=fuzz + [lambda S: over(S, S.N.mul(S.N.between(S.z, .023, .026, .0006), S.N.math("GREATER_THAN", S.N.fract(S.N.mul(S.ang, 70)), .35)), "#f3ead6", h=.001), grime("#0a1838", .6)], round=.004), Z, squash=lambda v: v * (1, 1.06, 1))
    a = np.radians(np.linspace(16, 164, 13)); brim = lambda dz: [[(math.cos(q) * (.2 + k * .11 * math.sin((q - a[0]) / (a[-1] - a[0]) * PI) ** .45), math.sin(q) * (.212 + k * .125 * math.sin((q - a[0]) / (a[-1] - a[0]) * PI) ** .45), .016 + dz - k * k * .022 - .02 * k * math.cos(q) ** 2) for q in a[::-1]] for k in (0, .55, .9, 1)]
    def rows_(S):
        N = S.N; d = N.math("SQRT", N.add(N.mul(S.x, S.x), N.mul(S.y, S.y, .88)))
        for q in (.235, .262, .289): over(S, N.mul(N.between(d, q, q + .003, .0006), N.math("GREATER_THAN", N.fract(N.mul(S.ang, 90)), .35)), "#f3ead6", h=.001)
    peak = Look("#1552b5", .9, layers=fuzz + [rows_, scuff("#8fb0e0", .5)], round=.004); v = np.array(brim(.007)).reshape(-1, 3); w = np.array(brim(-.007)).reshape(-1, 3); c = 13; f = [[i * c + j, i * c + j + 1, (i + 1) * c + j + 1, (i + 1) * c + j] for i in range(3) for j in range(12)]; t.add(np.r_[v, w], f + [[q + 52 for q in x[::-1]] for x in f] + [[18 + j, 19 + j, 46 + j, 45 + j] for j in range(8)], peak)
    t.lathe([(.03, .226), (.032, .232), (.022, .243), (.009, .246), (.009, .29), (.0, .29)], STEEL, 12)
    blade = Look("#ef3b14", .3, layers=[tone(.12, 9), lambda S: over(S, S.N.math("GREATER_THAN", S.N.abs(S.x), .135), "#f4efe2"), grain(70, .0005), scuff("#ffd0b8", .6, 26, .5), seam("y", 0, .003, .001)], round=.005)
    with t.on("spin_y", (0, 0, .285)):
        for s in (0, 180):
            rows = [[(x, y * w * .5, y * w * .5 * math.tan(math.radians(tw)) + .004 * (1 - abs(y))) for y in (-1, 0, 1)] for x, w, tw in ((.012, .022, 40), (.05, .04, 34), (.1, .062, 28), (.16, .066, 22), (.195, .052, 19), (.21, .02, 18))]; t.leaf([r_[::-1] for r_ in rows], blade, .008, m=rot("Z", s) @ at(0, 0, .285), weight=1.4)
        t.lathe([(.018, .27), (.02, .276), (.02, .296), (.014, .305), (0, .308)], BRASS, 12)
    return t


def crown():
    t = Toy("crown", 7); t.quality = 55; n, per = 8, 6; S_ = n * per; R = .2
    def chase(S):
        N = S.N; f = N.fract(N.add(N.mul(S.ang, n), 1)); d = N.mul(N.min(f, N.inv(f)), 6); h = N.add(.27, N.mul(d, -.0755), N.mul(d, d, .0107)); e = N.add(h, N.mul(S.z, -1)); on = N.math("GREATER_THAN", S.z, .072)     # a beaded line that follows the points
        S.h = N.add(S.h, N.mul(on, N.between(e, .012, .022, .002), .004), N.mul(N.between(S.z, .024, .044, .003), N.abs(N.sin(N.mul(S.ang, PI * 56))), .005)); over(S, N.mul(on, N.math("MAXIMUM", N.between(e, .022, .026, .001), N.between(e, .008, .012, .001)), .7), "#5a330a", .6)
    gold = Look("#e2ae3c", .22, 1, layers=[chase, tone(.2, 6), grain(34, .0016, .3), grime("#4a2a08", .85, .6), spots("#8a5c14", .3, 26, .45), scuff("#ffe9a8", .6, 22, .14)], round=.007); H = [.27, .205, .155, .14, .155, .205]
    ring = lambda r, zf: [((r + .035 * (z / .27) ** 2) * math.cos(a), (r + .035 * (z / .27) ** 2) * math.sin(a), z) for i, a in enumerate(2 * PI * np.arange(S_) / S_) for z in (zf(H[i % per]),)]
    t.grid([ring(R, lambda h: .055), ring(R, lambda h: h)], gold, closed=True, angle=60); t.grid([ring(R - .009, lambda h: h), ring(R - .009, lambda h: .055)], gold, closed=True, angle=60, weight=.6); t.grid([ring(R, lambda h: h), ring(R - .009, lambda h: h)], gold, closed=True, angle=60, weight=.6)
    t.lathe([(.196, 0), (.21, 0), (.214, .006), (.21, .014), (.203, .018), (.203, .05), (.214, .057), (.214, .062), (.2, .07)], gold, 32)
    for i in range(n):
        a = 360 * i / n; t.lathe([(0, -.02), (.015, -.013), (.021, 0), (.015, .014), (0, .02)], Look("#efe8da", .2, layers=[tone(.1, 30)], round=0), 9, m=rot("Z", a) @ at(.235, 0, .287), angle=180)
        t.lathe([(.023, -.004), (.025, .005), (.019, .008)], gold, 10, m=rot("Z", a) @ at(.2065, 0, .135) @ rot("Y", 82) @ scale(1.25, .95, 1)); t.lathe([(.0195, .004), (.015, .014), (0, .0175)], Look(("#b3081c", "#0b4fae")[i % 2], .06, layers=[lambda S: over(S, S.N.mul(S.N.step(S.N.add(S.x, S.y), -.008, -.026), .25), "#ffffff"), tone(.3, 60)], round=.002), 8, m=rot("Z", a) @ at(.2065, 0, .135) @ rot("Y", 82) @ scale(1.25, .95, 1), angle=20, weight=1.5)
    velvet = Look("#8d0f22", .95, layers=[tone(.3, 9), grain(26, .008), lambda S: over(S, S.N.mul(S.N.noise(S.p, 12, .4, .7), .45), "#4a0510")], round=0); fold = lambda v: v * np.c_[(k := 1 + .05 * np.cos(8 * np.arctan2(v[:, 1], v[:, 0])) * (v[:, 2] > .06)), k, np.ones(len(v))]
    t.lathe([(.188, .06), (.186, .12), (.165, .175), (.11, .205), (.04, .205), (0, .195)], velvet, 24, squash=fold, angle=180); return t


# ---------------------------------------------------------------- at the back
def flag():
    t = Toy("flag", 2); r0 = .022; coil = [(math.cos(q * 2 * PI) * r0, math.sin(q * 2 * PI) * r0, .02 + .1 * q / 5) for q in np.arange(0, 5.01, 1 / 8)]
    t.lathe([(.034, 0), (.034, .012), (.026, .018), (.026, .024), (0, .024)], STEEL, 12); t.pipe(coil, .0062, STEEL, 5, weight=.7); t.lathe([(.02, .118), (.02, .134), (.009, .142)], Look("#1b1b1d", .7), 10)
    H = 1.02; t.pipe([(0, 0, z) for z in np.linspace(.03, H, 14)], .009, Look("#e6e4dc", .35, layers=[tone(.15, 8), grain(60, .0004), spots("#6a6258", .3, 20)], round=0), 6); t.lathe([(0, H - .012), (.016, H - .006), (.02, H + .008), (.014, H + .022), (0, H + .027)], Look("#c4161f", .3, layers=[tone()], round=0), 10)
    L, W = .6, .4; top = H - .02; nx = 10
    def cloth(S):
        N = S.N; y = N.mul(S.y, -1); mid = N.abs(N.add(S.z, -(top - W / 2))); half = N.mul(N.add(1, N.mul(y, -1 / L)), W / 2); edge = N.add(half, N.mul(mid, -1)); over(S, N.math("LESS_THAN", edge, .036), "#c8141f"); over(S, N.between(edge, .036, .041, .001), "#8a0d12", h=-.0008)
        S.h = N.add(S.h, N.mul(N.sin(N.mul(S.y, 900)), N.sin(N.mul(S.z, 900)), .0004)); over(S, N.mul(N.between(edge, .009, .012, .0006), N.math("GREATER_THAN", N.fract(N.mul(y, 60)), .4)), "#f4ead0", h=.0008); over(S, N.between(y, .021, .024, .001), "#7a5a08", h=-.001)
    rows = []
    for i in range(nx + 1):
        u = i / nx; y = -.0 - L * u; h = W * (1 - u * .97) / 2; wave = .085 * u ** .7 * math.sin(u * 8.2); rows.append([(wave + .012 * u * q * math.cos(u * 8), y, top - W / 2 + q * h - .03 * u * u) for q in (-1, -.33, .33, 1)])
    t.leaf(rows, Look("#f4b90f", .8, layers=[cloth, tone(.14, 6), grain(9, .012), scuff("#fff0b8", .4)], round=0), .005, weight=1.3); t.pipe([(0, 0, top - W + .004), (0, 0, top - .004)], .0135, Look("#c8141f", .8, layers=[tone(), grain(60, .001)], round=0), 7); return t


def streamers():
    t = Toy("streamers", 11); t.quality = 58; r = t.rnd; L = 1.05; plug = Look("#f1ece0", .5, layers=[tone(.15, 9), ribs("z", .016, .002, .0, .05), grime("#4a4038", .6), scuff("#ffffff", .4)], round=.004)
    t.lathe([(0, -.012), (.03, -.01), (.036, 0), (.036, .05), (.03, .06), (.016, .062), (0, .05)], plug, 14, m=BACK); cols = ["#e3186c", "#f5c518", "#1d74d8", "#d9dee6", "#1fa36b", "#e3186c", "#8a35c0", "#d9dee6", "#f5c518", "#1d74d8", "#e3186c", "#d9dee6"]; n = 16
    looks = {c: Look(c, .26, .75, layers=[lambda S: setattr(S, "h", S.N.add(S.h, S.N.mul(S.N.sin(S.N.add(S.N.mul(S.y, 260), S.N.mul(S.N.noise(S.p, 24), 14))), .0035))), grain(40, .006, .3), tone(.35, 20)], round=0) for c in set(cols)}
    for i, c in enumerate(cols):
        a = 2 * PI * i / len(cols) + r.uniform(-.2, .2); spread_ = r.uniform(.07, .19) * (.55 if i % 3 == 0 else 1); len_ = L * r.uniform(.8, 1); p1, p2, tw = r.uniform(0, 6), r.uniform(0, 6), r.uniform(-1.6, 1.6); rows = []
        for j in range(n + 1):
            u = j / n; e = u ** 1.1; c0 = np.array([math.cos(a) * (.014 + spread_ * e) + .022 * u * math.sin(u * 11 + p1), -.045 - len_ * u, math.sin(a) * (.014 + spread_ * e) + .022 * u * math.sin(u * 9 + p2)]); q = a + PI / 2 + tw * u * 1.5 + .3 * math.sin(u * 14 + p1); w = .0185 * (.7 + .5 * u); d = np.array([math.cos(q), 0, math.sin(q)]) * w; rows.append([c0 - d, c0 + d])
        t.leaf(rows, looks[c], .0025)
    return t


def cans():
    t = Toy("cans", 13); t.quality = 58; r = t.rnd
    def tin(label):
        def f(S):
            N = S.N; S.h = N.add(S.h, N.mul(N.sin(N.mul(S.z, 2 * PI / .019)), N.between(S.z, .065, .175, .006), .0028))
            if label: k = N.add(N.mul(N.noise(S.p, 9), .5), N.mul(N.noise(S.p, 50), .1)); w = N.mul(N.between(S.z, .022, .226, .001), N.step(N.add(k, N.mul(N.abs(S.ang), -.55)), label[2], label[2] + .008)); over(S, w, label[0], .75, 0, h=.0012); over(S, N.mul(w, N.math("GREATER_THAN", N.fract(N.add(N.mul(S.z, 12), -.15)), .62)), label[1])
            over(S, N.mul(N.noise(S.p, 17, .59, .68, 6), .8), "#7a4422", .85, .1); over(S, N.mul(N.inv(N.step(S.z, .012, .03)), N.noise(S.p, 30, .4, .6)), "#6a3a1c", .8, .1)
        return Look("#b9bcbf", .3, 1, layers=[f, tone(.2, 8), grain(26, .003, .25), grime("#241a12", .7, .8), scuff("#e8eaec", .6, 24, .2)], round=.004)
    dark = Look("#8e8a80", .5, .9, layers=[tone(.4, 12), lambda S: over(S, S.N.mul(S.N.noise(S.p, 14, .45, .65), .8), "#5a3218", .85, .1)], round=0); knots = Look("#cbbd9f", .9, layers=[grain(120, .003)], round=0)
    t.lathe([(0, -.02), (.016, -.012), (.02, 0), (.014, .014), (0, .02)], knots, 8, m=BACK)
    for (x, z, y, sc, rx, rz, label) in ((-.128, .01, .15, 1, 5, -5, ("#b7221d", "#efe3c4", .13)), (.128, -.02, .33, .92, -5, 6, None), (-.075, .02, .58, 1.05, 4, -7, ("#1f6a46", "#f0d58a", .1)), (.115, 0, .84, .8, -8, 9, ("#d99a1c", "#7a1c14", .16))):
        R, H = .098, .25; m = at(x, -y, z) @ rot("Z", rz) @ rot("X", rx) @ BACK @ scale(sc) @ rot("Z", r.uniform(0, 360))
        t.lathe([(0, .008), (.088, .008), (.092, 0), (.1, .001), (R, .014), (R, H - .012), (.102, H - .006), (.1, H), (.094, H - .01)], tin(label), 16, m=m); t.lathe([(.094, H - .01), (.09, .012), (0, .012)], dark, 16, m=m, weight=.5)
        n = max(6, int(y / .06)); g = np.linspace(0, 1, n); wob = r.uniform(0, 6); bend = 1.4 if y < .5 else 3.4; t.pipe([(x * u ** bend + .005 * math.sin(u * 9 + wob) * math.sin(u * PI), -y * u + .0 - .004 * (u == 1), z * u ** bend + .005 * math.sin(u * 8 + wob * 2) * math.sin(u * PI)) for u in g], .0066, STRING, 3); t.lathe([(0, -.022), (.014, -.014), (.015, -.004), (0, .004)], knots, 6, m=at(x, -y, z) @ BACK)
    return t


def windkey():
    t = Toy("windkey", 5); y0 = -.33     # drawn lying in x, y: the shaft runs back, the two rings stand to its sides
    def ring(p, c, R, a): q = p - np.array(c); return np.hypot((np.hypot(q[:, 0], q[:, 1]) - R) * .82, q[:, 2] * 1.25) - a
    def form(p):
        q = np.c_[np.abs(p[:, 0]), p[:, 1:]]; d = ring(q, (.163, y0 - .1, 0), .112, .036); d = melt(d, limb(q, (0, y0 + .05, 0), (0, y0 - .1, 0), .045, .036), .04); d = melt(d, limb(q, (0, y0 - .03, 0), (.075, y0 - .04, 0), .034, .03), .05); d = melt(d, ball(p, (0, y0 - .16, 0), (.034, .04, .03)), .03); d = np.maximum(d, np.abs(p[:, 2]) - .027); return melt(d, limb(p, (0, y0 + .05, 0), (0, -.03, 0), .031, .031), .012)
    with t.on("spin_z"):
        t.sculpt(form, (-.34, y0 - .28, -.06), (.34, .02, .06), BRASS, 1050, 150); t.lathe([(.031, 0), (.05, .004), (.052, .012), (.052, .026), (.045, .032), (.045, .04), (.05, .046), (.05, .058), (.03, .066)], BRASS, 20, m=at(0, -.05, 0) @ BACK)
        t.lathe([(.026, -.03), (.034, -.03), (.036, -.022), (.036, .05)], BRASS, 16, m=BACK); t.lathe([(.052, .0), (.056, .004), (.056, .014), (.05, .018), (.03, .018)], STEEL, 18, m=BACK)
    return t


def foxtail():
    t = Toy("foxtail", 17); t.quality = 55; r = t.rnd; L = 1.05; prof = [(.022, .05), (.05, .1), (.078, .18), (.102, .28), (.122, .4), (.135, .52), (.138, .64), (.126, .76), (.1, .87), (.064, .96), (.026, 1.03), (0, 1.06)]
    def fur(S):
        N = S.N; w = N.xyz(S.pos); y = N.mul(w[1], -1); hair = N.noise(S.pos, 1, detail=5, stretch=(95, 9, 95)); clump = N.noise(S.pos, 1, detail=3, stretch=(26, 5, 26)); S.h = N.add(N.mul(hair, .012), N.mul(clump, .016))
        e = N.add(y, N.mul(N.add(clump, -.5), .34)); over(S, N.mul(N.step(w[2], .02, .12), .6), "#8f3a0c"); over(S, N.mul(N.step(e, .6, .74), .8), "#4a1d0a"); over(S, N.step(e, .77, .83), "#f1e8d8"); over(S, N.mul(N.inv(N.step(hair, .36, .52)), .55), "#5a2408"); over(S, N.mul(N.step(hair, .55, .7), .4), "#ffd9a0")
    coat = Look("#d0641a", .85, layers=[fur, tone(.15, 9)], round=0); t.lathe(prof, coat, 14, m=BACK, squash=lambda v: v * (1.05, .95, 1) + np.c_[np.sin(v[:, 2] * 23 + v[:, 0] * 30) * .006, np.cos(v[:, 2] * 19) * .006, 0 * v[:, 0]])
    P = np.array(prof)
    for i in range(125):     # locks that break the outline
        u = r.uniform(.17, 1.0); R = np.interp(u, P[:, 1], P[:, 0]); go = math.degrees(math.atan((np.interp(u + .05, P[:, 1], P[:, 0]) - np.interp(u - .05, P[:, 1], P[:, 0])) / .1)); a = r.uniform(0, 360); l = r.uniform(.09, .15); w = r.uniform(.011, .019); lift = go + r.uniform(7, 17); rows = [[(-w, 0, 0), (0, .006, 0), (w, 0, 0)], [(-w * .8, .004, l * .5), (0, .01, l * .5), (w * .8, .004, l * .5)], [(-.001, .0, l), (0, .001, l), (.001, 0, l)]]
        t.grid([q[::-1] for q in rows], coat, m=BACK @ rot("Z", a) @ at(0, R * .93, u) @ rot("X", -lift), angle=80, weight=.8)
    t.lathe([(0, -.0), (.02, .0), (.027, .008), (.027, .05), (.031, .054), (.031, .07), (.024, .074)], BRASS, 14, m=BACK); t.pipe([(math.cos(a) * .022, math.sin(a) * .022 * 1, 0) for a in 2 * PI * np.arange(12) / 12], .0055, STEEL, 5, closed=True, m=at(0, .018, 0) @ rot("Y", 90)); return t


def bottlerocket():
    t = Toy("bottlerocket", 3); R = .078; art = os.path.join(os.path.dirname(os.path.abspath(__file__)), "prints", "rocket.png")
    paper = Look("#c81e1e", .5, layers=[printed(art, lambda S: S.N.fract(S.N.add(.5, S.N.mul(S.ang, -1))), lambda S: S.N.inv(S.N.math("DIVIDE", S.N.add(S.z, .16), .52))), tone(.1, 7), grain(70, .0006), lambda S: over(S, S.N.between(S.ang, -.2525, -.2495, .0008), "#5a1010", h=-.002), lambda S: over(S, S.N.max(S.N.math("GREATER_THAN", S.z, .3575), S.N.math("LESS_THAN", S.r, .072)), "#b99b6c", .85), spots("#efe2c8", .22, 34, .8), scuff("#e9dcc0", .9, 22, .85), grime("#3a2416", .6)], round=.004)
    Rm = at(0, 0, .055) @ BACK; t.lathe([(R - .012, -.16), (R, -.158), (R, .1), (R, .357), (R - .003, .36), (R - .016, .36), (R - .018, .33)], paper, 22, m=Rm, weight=1.3)
    clay = Look("#8f7f6c", .95, layers=[tone(.3, 14), grain(60, .004), lambda S: over(S, S.N.mul(S.N.inv(S.N.step(S.r, .0, .05)), .8), "#1c1613")], round=0); t.lathe([(R - .018, .335), (.028, .342), (.02, .32), (0, .318)], clay, 14, m=Rm); nose = Look("#1b4fa8", .45, layers=[tone(.12, 6), lambda S: over(S, S.N.between(S.z, -.215, -.2, .001), "#f2c21c"), lambda S: over(S, S.N.between(S.ang, .0, .0035, .0008), "#0b2350", h=-.002), grain(80, .0006), scuff("#d8dbe0", .8, 24, .8)], round=.004)
    t.lathe([(0, -.345), (.012, -.334), (.098, -.165), (.099, -.16), (.092, -.158), (R - .01, -.17)], nose, 22, m=Rm)
    t.pipe([(0, .32, 0), (.004, .4, .004), (-.012, .47, -.01), (.0, .54, -.04)], .0065, Look("#3f8a4a", .85, layers=[tone(.3, 40), grain(120, .002)], round=0), 5, 3, m=at(0, 0, .055) @ scale(1, -1, 1)); wood = Look("#c99a5e", .75, layers=[grain(1, .0012, .1, (90, 90, 5)), lambda S: over(S, S.N.mul(S.N.noise(S.p, 1, .45, .7, 4, (80, 80, 4)), .6), "#8a5a2a"), grime("#4a3018", .5), scuff("#e6c796", .6)], round=.003)
    t.box(.026, .022, 1.28, wood, m=at(0, -.5, -.036) @ BACK, bev=0); tape = Look("#e6dcc0", .6, layers=[tone(.12, 12), grain(26, .003), lambda S: S.__setattr__("h", S.N.add(S.h, S.N.mul(S.N.sin(S.N.add(S.N.mul(S.z, 400), S.N.mul(S.N.noise(S.p, 20), 8))), .0006))), scuff("#b9a988", .5)], round=.003); loop = lambda k: [(math.cos(a) * (R + k), math.sin(a) * (R + k)) for a in np.radians(np.linspace(-58, 238, 16))] + [(-.02, -.106 - k), (.02, -.106 - k)]
    for z0, z1 in ((-.075, -.03), (.235, .28)): t.grid([[(x, y, z) for x, y in loop(k)] for z, k in ((z0, .0005), (z0, .004), (z1, .004), (z1, .0005))], tape, closed=True, m=Rm)
    return t


if __name__ == "__main__": run([duck, partyhat, siren, propcap, crown, flag, streamers, cans, windkey, foxtail, bottlerocket])
