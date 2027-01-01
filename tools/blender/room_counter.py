"""Sundae Speedway: the counter, the bench and the shut freezer of the ice cream van in the evening sun, on a day when everything has begun to melt.
The van itself comes from van.py. Colliders live in src/races/counter.ts; keep positions in step."""
import math, numpy as np
import geo, van
from van import *
from road import Road, basis, track, track_props, spills, springs, decal, SPILL
from geo import Geo, box, cushion, lathe, cyl, ball, tube, slab, sheet, join, lin
from room_dining import quad, frame, run, flip, leaf, grad, mix, splat
from room_kitchen import strip, sweep, span, rows, ring, rect, soft, mound, rod

PI = math.pi
SUN, SKY, AMBIENT = van.SUN, van.SKY, van.AMBIENT
MATS = {**van.MATS, 'art_coldlid': (None, 0, .13, 0, 0), 'art_tubband': (None, 0, .42, 0, 0), 'glaze': (None, 30, .14, 0, 0), 'syrup': (None, 30, .06, 0, 0), 'track': ('tin', 36, .32, 0, .16)}  # two of my prints with a shine of their own; the toy track is scratched, or it glows in the low sun
ART = {**van.ART}
PANO = (72, 30, 40)
# Where the driver looks from, start to finish; then the whole of it from above, and the sights one by one
VIEWS = [((98, 3.6, 42), (98, 1.5, 62), 64), ((98, 3.6, 84), (97, 2, 104), 64), ((97, 3.6, 134), (84, 1.5, 164), 64), ((62, 3.6, 180), (30, 1, 180), 64), ((60, 3.6, 180), (28, 1, 168), 64), ((24, 3.6, 160), (22, 1, 130), 64), ((14, 3.6, 94), (-14, 1, 108), 70), ((-18, 3.6, 116), (-18, 1, 140), 64), ((92, 44, 170), (0, -4, 118), 60), ((-72, 7, 150), (-72, 3.6, 124), 64), ((-72, 7, 100), (-66, 4, 70), 64), ((-39, 11, 46), (-42, 9.6, 80), 64),
         ((-52, 14.6, 90.5), (-84, 10, 89), 64), ((-95, 7, 24), (-92, 3.4, -6), 64), ((-68, 5.4, -40), (-64, 1, -72), 64), ((-44, 4.6, -100), (0, 5, -100), 64), ((24, 5, -100), (60, 1, -98), 64), ((97, 3.6, -80), (84, 1.5, -50), 64), ((65, 3.6, -40), (68, 1, -6), 64), ((78, 3.6, 2), (98, 1.5, 34), 64),
         ((6, 62, 20), (104, -14, 72), 74), ((20, 60, 60), (-90, -10, 60), 76), ((10, 50, 60), (60, 0, -110), 70), ((50, 24, 60), (84, 10, 110), 58), ((-30, 22, 130), (-96, 14, 184), 56), ((-14, 26, -40), (-92, 14, -60), 58)]
ROAD, TAPE = '#cf558c', '#f48fb4'
RED, STRAW, PIST, VANI, LEMON, CHOC, WAF = '#a80d2b', '#f4aebb', '#bcd596', '#f8e8bb', '#f5df73', '#5a3322', '#ffffff'
SPR = ['#e8476f', '#f7c33b', '#3aa7c9', '#63b456', '#f58a3c', '#fdf6ea', '#9a66c4']


def lamps(L): return van.lamps(L, 'shop')
def P(m, g, t='#ffffff', w=.9): geo.add('props', m, g, t, w)
def T(m, g, t='#ffffff', w=1.4): geo.add('track', m, g, t, w)
def put(x, z, y=0, f=P, **k): return lambda m, g, t='#ffffff', w=.9: f(m, g.at(0, 0, 0, **k).at(x, y, z), t, w)
def lay(rd, s, d, h=0.): i = int(s / rd.ds) % rd.n; return lambda g: basis(g, rd.at(s, d, h), rd.R[i], rd.U[i], -rd.T[i])
def patch(L, say, n=0): return [p for p in L['patches'] if p['say'] == say][n]


# ---------------------------------------------------------------- ice cream
def scoop(r, seed, seg=16, rings=9):
    """One ball from the scoop, middle at the origin: smooth on top with the drag of the spoon in it, a torn skirt round its foot."""
    g = np.random.default_rng(seed); ph = g.uniform(0, 6.3, 8); v = [(0, r * 1.0, 0)]; f = []
    for i in range(1, rings + 1):
        a = i / rings * PI * .80; y, q = math.cos(a), math.sin(a); low = max(0, (a - 1.62) / .9)
        for k in range(seg):
            b = k / seg * 2 * PI; w = 1 + .028 * math.sin(3 * b + ph[0] + a * 2) + .02 * math.sin(7 * y * 2 + 2 * b + ph[1]) + low * (.17 + .12 * math.sin(5 * b + ph[2]) + .09 * math.sin(9 * b + ph[3]) + .05 * math.sin(14 * b + ph[4]))
            v.append((math.cos(b) * q * r * w, y * r * (1 - .06 * low) + (.05 * r * math.sin(8 * b + ph[5]) * low), math.sin(b) * q * r * w))
    f = [(0, 1 + (k + 1) % seg, 1 + k) for k in range(seg)] + [(1 + (i - 1) * seg + k, 1 + (i - 1) * seg + (k + 1) % seg, 1 + i * seg + (k + 1) % seg, 1 + i * seg + k) for i in range(1, rings) for k in range(seg)]
    return Geo(v, f)
def drip(R, r, y, a, l, w, slope=0.):
    """A run of melted ice cream down a wall of radius r at angle a, from y down by l, fat at its end."""
    c = w * .78; ts = [0, .14, .45, 1 - 2 * c / l, 1 - 1.4 * c / l, 1 - .8 * c / l, 1 - .25 * c / l, 1]; v, f = [], []; m = 4
    for u in ts:
        e = (1 - u) * l; thin = w * (.42 + 1.15 * math.exp(-u * 7)); tip = math.sqrt(max(0, c * c - (e - c) ** 2)) if e < 2 * c else 0; wide = max(thin, tip) if e > c else tip; deep = wide * .62
        for k in range(m + 1): b = k / m * PI; q = r + slope * u * l + math.sin(b) * deep - .06; o = -math.cos(b) * wide / r; v.append((math.cos(a + o) * q, y - u * l, math.sin(a + o) * q))
    f = [(i * (m + 1) + k, i * (m + 1) + k + 1, (i + 1) * (m + 1) + k + 1, (i + 1) * (m + 1) + k) for i in range(len(ts) - 1) for k in range(m)]; g = Geo(v, f); p = g.v[list(g.f[2])]; c = np.array([math.cos(a), 0, math.sin(a)]); R('syrup', g if np.cross(p[1] - p[0], p[2] - p[0]) @ c > 0 else flip(g))
def puddle(r, seed, h=.14, wob=.2, seg=36):
    g = np.random.default_rng(seed); ph = g.uniform(0, 6.3, 4); e = lambda a: 1 + wob * (.5 * math.sin(2 * a + ph[0]) + .4 * math.sin(3 * a + ph[1]) + .3 * math.sin(5 * a + ph[2])); v = [(0, h, 0)]
    for q, y in ((.7, h), (.93, h * .7), (1, 0)): v += [(math.cos(k / seg * 2 * PI) * r * q * e(k / seg * 2 * PI), y, math.sin(k / seg * 2 * PI) * r * q * e(k / seg * 2 * PI)) for k in range(seg)]
    return Geo(v, [(0, 1 + (k + 1) % seg, 1 + k) for k in range(seg)] + [(1 + i * seg + k, 1 + i * seg + (k + 1) % seg, 1 + (i + 1) * seg + (k + 1) % seg, 1 + (i + 1) * seg + k) for i in range(2) for k in range(seg)])
def cone(l=12.6, r=4.6, seg=20, sharp=.55, part='all'):
    """Rolled waffle cone, point down at the origin, with its thick folded rim. part 'rim': only what shows of one that sits in another."""
    p = [(0, 0), (sharp, .15), (r * .93, l - 1.3), (r + .12, l - 1.1), (r + .16, l - .2), (r, l), (r - .5, l - .1), (r - .9, l - 2.4)]; p = p if part == 'all' else [(r * .62, l * .66)] + p[2:7]; g = lathe(p, seg); a = np.arctan2(g.v[:, 2], g.v[:, 0]); g.v[:, 1] += .35 * np.maximum(0, np.cos(a * 1 + .4)) ** 6 * (g.v[:, 1] > l * .8); return g
def wafered(g, t='#ffffff', sun=.0): return grad(g, lambda x, y, z: mix(t, '#c58a4c', .25 + .25 * math.sin(x * 1.3 + z * 1.7 + y * .4)))
def lolly(R, col, l=9, w=4.4, bite=False):
    """Ice lolly standing on its head's foot, stick down, face to +z."""
    q = [(-w / 2, 0), (w / 2, 0)] + [(math.cos(a) * w / 2, l - w / 2 + math.sin(a) * w / 2) for a in np.linspace(0, PI, 9)]; R('syrup', slab(q, 1.8, .4), col); R('oak', box(1.1, 5.2, .3, .1, 1).at(0, -5.1), '#f2dcb4', .2)
def sprinkle(place, rng, n, spread):
    """n sugar sprinkles, each a short stick; place() gives where one lies as a function that sets a shape there, or None."""
    for i in range(n):
        q = spread(rng)
        if q is None: continue
        a, l, r = rng.uniform(0, PI), rng.uniform(.5, .85), .13; c, s = math.cos(a), math.sin(a); v = [(c * e * l / 2 - s * o * r, h, s * e * l / 2 + c * o * r) for h, k in ((0, 1.), (r * 1.7, .55)) for e, o in ((-1, -k), (1, -k), (1, k), (-1, k))]
        place('satin', q(Geo(v, [(7, 6, 5, 4)] + [((j + 1) % 4, j, 4 + j, 4 + (j + 1) % 4) for j in range(4)])), SPR[i % 7], .15)


def tubs(rng):
    """Four open tubs that the road goes round: scoops heaped over the rim, running down the card and out over the steel."""
    kinds = [(70, -73, 11.5, 12, STRAW, '#e0567f', '#fbf1ea'), (89, -24, 12.5, 12, PIST, '#5f9a6d', '#f8f3e4'), (67, 24, 11, 12, VANI, '#5a98b8', '#f8f3e6'), (101.6, -46, 6.5, 9, LEMON, '#e5b432', '#fbf6e6')]
    for i, (x, z, r, h, ice, band, card) in enumerate(kinds):
        R = put(x, z); k = r / 11.5; b = r * .93  # walls lean out a little, a rolled lip on top
        R('card', lathe([(b - .7, .5), (b - .4, 0), (b, .1), (b + (r - b) * .22, h * .22)], 28), card); R('card', lathe([(b + (r - b) * .8, h * .78), (r - .1, h - .8), (r + .35, h - .75), (r + .45, h - .35), (r + .3, h), (r - .2, h), (r - .5, h - .6)], 28), card)
        [R('art_tubband', van.cut(van.wrap(b + (r - b) * .22 + .05, h * .56, h * .22, q, q + PI, 18, b + (r - b) * .78 + .05), 0, .752 - i * .25, 1, .998 - i * .25), '#ffffff', 1.2) for q in (.6, .6 + PI)]
        col = lambda g: grad(g, lambda X, Y, Z: mix(ice, '#ffffff', .16 + .16 * math.sin(X * .9 + Y * 1.3 + i) * math.sin(Z * .8 + 2 * i)))
        base = lathe([(r - .35, h - 1.2), (r * .8, h - .2), (r * .4, h + 1.6), (0, h + 2)], 30); R('cream', base, ice, .8)
        balls = [(0, h + 5.2 * k, 0, 6.4 * k)] if r < 8 else [(-r * .42, h + 3.4, r * .2, 6.3), (r * .44, h + 3.2, r * .1, 6.0), (-.4, h + 3.6, -r * .46, 6.1), (.6, h + 10.2, .4, 6.2)]
        for n, (X, Y, Z, q) in enumerate(balls): g = scoop(q, 31 * i + n).at(X, Y, Z, ry=n * 2.1 + i, rz=.12 * (n % 3 - 1)); R('cream', g, col(g), 1.3)
        wet = grad(Geo([(0, 0, 0)], []), lambda *_: mix(ice, '#ffffff', .1))[0]; hx = '#%02x%02x%02x' % tuple(int(round(255 * (c * 12.92 if c <= .0031308 else 1.055 * c ** (1 / 2.4) - .055))) for c in wet)
        for n in range(9 if r > 8 else 5):
            a = n * 2.399 + i; l = (.45 + .5 * ((n * 7) % 5) / 4) * h; drip(lambda m, g: R(m, g, hx, .5), r + .3, h - .1, a, l, (.75 + .3 * (n % 3)) * (.8 if r < 8 else 1), -(r - b) / h)
        a = [2.7, 3.6, .6, 2.6][i]; R('syrup', puddle(3.2 * k, i + 3).at(math.cos(a) * (r + .6), 0, math.sin(a) * (r + .6)), hx, .7); R('syrup', puddle(.8, i + 9, .1).at(math.cos(a + .35) * (r + 4), 0, math.sin(a + .35) * (r + 4)), hx, .2)
    # What sticks in them: a wafer fan and a flake, the scoop, a cherry on top, two straws
    R = put(70, -73); R('syrup', ball(1.7, 18, 12).at(.6, 23.4, .4), '#c0142e'); R('satin', tube([(.6, 26.4, .4), (1.2, 28.6, .2), (3, 30.6, -.6)], .12, 5), '#6f7a32', .2); sauce_cap(R, .6, 22.35, .4, 6.3)
    R = put(67, 24); [R('wafer', slab([(0, 0), (9, 1.6), (9.4, 6.6), (6.8, 8.6), (3, 9), (0, 8)], .45, .1).at(0, 0, 0, rz=.5 + k * .34, ry=.5).at(-3 + k * .8, 21, -1.8 + k * 1.1), WAF, .5) for k in range(2)]; flake(R, (3, 20, 2), (7.4, 33, 5))
    R = put(89, -24); utensil(R, (3.4, 21, -2.6), (13.6, 38, -9))
    R = put(101.6, -46); [R('satin', tube([(1 + k * .6, 13, k), (2.6 + k * 1.8, 25, 1 + k * 1.4)], .42, 8), c, .3) for k, c in enumerate(('#e8476f', '#fdf6ea'))]
def sauce_cap(R, x, y, z, r, col=RED):
    """Sauce poured over a scoop: a glossy cap with runs down its side."""
    n = 32; v = [(0, r * 1.035, 0)]; m = 6; ph = [0, 1.7, 4.1]
    end = lambda b: .72 + .22 * math.sin(3 * b + ph[1]) + .28 * max(0, math.sin(5 * b + ph[2])) ** 3 + .16 * math.sin(7 * b)
    for i in range(1, m + 1):
        for k in range(n): b = k / n * 2 * PI; a = end(b) * i / m; q = r * (1.05 if i < m else .985); v.append((math.cos(b) * math.sin(a) * q, math.cos(a) * q, math.sin(b) * math.sin(a) * q))
    f = [(0, 1 + (k + 1) % n, 1 + k) for k in range(n)] + [(1 + (i - 1) * n + k, 1 + (i - 1) * n + (k + 1) % n, 1 + i * n + (k + 1) % n, 1 + i * n + k) for i in range(1, m) for k in range(n)]; R('syrup', Geo(v, f).at(x, y - r, z), col, .6)
def flake(R, a, b, r=.95):
    """Crumbly stick of folded chocolate."""
    g = tube(np.linspace(a, b, 9), r, 11); q = np.arange(len(g.v)); g.v += np.random.default_rng(3).normal(0, .1, g.v.shape); R('card', g, CHOC, .4)
def utensil(R, a, b):
    """Ice cream scoop stuck in a tub by its bowl: thumb lever and a cream handle."""
    a, b = np.array(a, float), np.array(b, float); d = (b - a) / np.linalg.norm(b - a); R('chrome', ball(3.1, 20, 12).at(*(a - (0, 3.1, 0))), CHROME, .4); R('chrome', rod(a, a + d * 9, .62, 9), CHROME, .3); R('satin', tube([a + d * 8.6, a + d * 9.4, a + d * 13, a + d * 18.4, a + d * 19.6], [.7, 1.15, 1.3, 1.2, .6], 12), '#f0e5cc', .4)
    n = np.cross(d, (1, 0, 0)); n /= np.linalg.norm(n); R('chrome', tube([a + d * 7, a + d * 8 + n * 1.6, a + d * 11 + n * 2.3], [.3, .3, .5], 6), CHROME, .2)


# ---------------------------------------------------------------- the road and what lies on it
def course(L, rd, rng):
    # Paper tape marks the road on steel and glass, torn off by hand; short white dashes down the middle
    for a, b in rows(rd, lambda i: rd.fr[i]['surf'] in ('metal', 'stone')):
        for sd in (-1, 1):
            s = a * rd.ds + .4
            while s < b * rd.ds - 1:
                e = min(s + rng.uniform(12, 24), b * rd.ds - .2); o, k = rng.uniform(-.12, .12), rng.uniform(-.008, .008); m = (s + e) / 2; d = lambda q, o=o, k=k, m=m: sd * (rd.W[int(q / rd.ds) % rd.n] - .5) + o + k * (q - m); h = .03 + .01 * rng.random()
                T('matte', strip(rd, s, e, lambda q: d(q) - .5, lambda q: d(q) + .5, h), TAPE); [T('matte', strip(rd, q, min(q + .9, e - .1), lambda u: d(u) - .5, lambda u: d(u) + .5, h + .012), '#fff4ee', .8) for q in np.arange(s + .5, e - .5, 2.6)]; s = e - rng.uniform(-.6, .4)
        for s in np.arange(a * rd.ds + 5, b * rd.ds - 5, 11): T('matte', strip(rd, s, s + 3.4, -.24 + rng.uniform(-.05, .05), .24, .03), '#fff4ee', .8)
    T('steel', box(1.6, .05, 42, .02, 1).at(48, 0, 179), '#e9edee', .4)  # the strip over the joint between counter and bench
    napkins(L, rd, rng); wafer(L, rd, rng); flaps(); lid(); van.folding(-25.4, 48.9, 81, 158.95, ('x1', 'z1')); patches(L, rd, rng)


def napkins(L, rd, rng):
    """Paper napkins that have slid out of their box, one over the other, straight across the road on the table. They lie flat where the cars go and curl up at the ends."""
    for k, (x, z, r, c) in enumerate(((13, 181, .16, '#fbf3ea'), (20.4, 178.8, -.12, '#f3a9c0'), (27, 180.8, .3, '#fdf6ee'))):
        ca, sa = math.cos(r), math.sin(r)
        def y(X, Z): off = max(0, abs(-sa * X + ca * Z + z - 180) - 6.6); return .05 + k * .045 + .12 * off ** 1.5 * (.55 + .45 * math.sin(X * .8 + k)) * (abs(X) / 9.5) ** 2 + .02 * math.sin(X * 2.2 + k) * math.sin(Z * 1.7)
        def cloth_(us, vs, h, col): n, m = len(us), len(vs); T('cotton', Geo([(X, y(X, Z) + h, Z) for Z in vs for X in us], [(j * n + i, (j + 1) * n + i, (j + 1) * n + i + 1, j * n + i + 1) for j in range(m - 1) for i in range(n - 1)]).at(x, 0, z, ry=r).at(-20, 0, -180).at(0, 0, 0, ry=-PI / 2).at(24, 0, 140), col, 1.)
        u = np.linspace(-9.5, 9.5, 13); cloth_(u, u, 0, c); pr = '#e8618c' if k != 1 else '#fff6ee'; e = np.linspace(-8, 8, 11)
        for q in (-1, 1): cloth_(e, (q * 7.9 - .3, q * 7.9 + .3), .025, pr); cloth_((q * 7.9 - .3, q * 7.9 + .3), e, .027, pr)


def wafer(L, rd, rng):
    """The bridge: one long oblong wafer as they come in the tin, with rolled wafers for rails."""
    a, b = span(L, 'wafer'); sec = lambda hw: [(-hw - 1.5, -1.5), (-hw - 1.6, -1.2), (-hw - 1.6, -.25), (-hw - 1.4, 0), (0, 0), (hw + 1.4, 0), (hw + 1.6, -.25), (hw + 1.6, -1.2), (hw + 1.5, -1.5)]; g = sweep(rd, a - 1, b + 1, sec, 4); T('wafer', g, '#fff3dc', 2)
    g = sweep(rd, a - 1, b + 1, lambda hw: [(-hw - 1.64, -.95), (-hw - 1.64, -.55), (hw + 1.64, -.55), (hw + 1.64, -.95)], 4); T('cream', g, STRAW, .4)  # the filling
    for sd in (-1, 1):
        for k in range(2):
            s0, s1 = a + .5 + k * 12.4, a + 12.3 + k * 12.4 + (.4 if k else 0); c = [rd.at(s, sd * (4.2 + .85) + rng.uniform(-.04, .04), .78) for s in np.linspace(s0, s1, 3)]; T('card', tube(c, .8, 12), '#d9a25c', .7)
            n = 42; w = [rd.at(s0 + (s1 - s0) * i / n, sd * 5.05 + math.cos(i * .5236) * .8, .78 + math.sin(i * .5236) * .8) for i in range(n + 1)]; T('card', tube(w, .07, 3), '#8a4f22', .3)


def flaps():
    """The two flaps that shut the aisle, up on their brass struts: maple with a steel nosing, scratched where the cups go over."""
    for s in (-1, 1):
        x0, x1 = 9, 48; c = (x0 + x1) / 2; T('oak', box(x1 - x0 - .4, 2.6, 27.6, .5, 2).at(s * c, -2.62, -100), '#ecd3a6', 1.2); T('steel', box(1.2, 2.9, 27.8, .4, 2).at(s * 9.4, -2.84, -100), '#dfe3e4', .5)
        P('chrome', tube([(s * 48.1, -.36, -113.6), (s * 48.1, -.36, -86.4)], .42, 7), '#d9b25e', .3); [P('metal', box(2.6, .1, 3.2, .04, 1).at(s * (48 + o), .02, z), '#cda24c', .2) for z in (-110, -100 - 5.5, -94.5, -89.6) for o in (-1.7,) if abs(z + 100) > 7]
        for z in (-110, -90): P('metal', tube([(s * 49, -26, z), (s * 26, -3.4, z)], .7, 7), '#cda24c', .2); P('metal', box(4, .8, 2.6, .2, 1).at(s * 26, -3.5, z), '#cda24c', .1)


def lid():
    """Two panes of frosted glass in flat aluminium rails over the shut freezer, with the tubs under them (the picture is ART.coldlid)."""
    y = 3.4; R = lambda m, g, t='#ffffff', w=.7: geo.add('track', m, g, t, w)
    v = lambda a, b: Geo([(-112, y, b), (-29, y, b), (-29, y, a), (-112, y, a)], [(0, 1, 2, 3)], np.array([(0, (154 - b) / 172), (1, (154 - b) / 172), (1, (154 - a) / 172), (0, (154 - a) / 172)], float)); [R('art_coldlid', v(a, b), '#ffffff', 2) for a, b in ((-17, 26), (26, 68), (68, 111), (111, 153))]
    bar = lambda a, b, c, d, h=.05, k=.5: R('steel', box(b - a, .6 + h, d - c, .06, 1).at((a + b) / 2, y - .6, (c + d) / 2), '#e6e9ea', k)
    bar(-115, -111.4, -20, 156, .5); bar(-29.6, -26, -20, 156, .5); bar(-111.4, -29.6, 66.6, 69.4, .04); bar(-111.4, -29.6, 152.6, 156, .02); bar(-111.4, -29.6, -20, -16.6, .02); [R('rubber', box(.7, .5, 169, .1, 1).at(x, y - .3, 68), '#3c4246', .2) for x in (-110.9, -30.1)]
    for z in (75, 61): R('chrome', box(16, .5, 1.1, .2, 1).at(-46, y + 1.6, z), CHROME, .3); [R('chrome', box(1.1, 1.8, 1.1, .3, 1).at(-46 + o, y, z), CHROME, .1) for o in (-7, 7)]
    # frost that has crept in from the corners
    for k, (x, z, r) in enumerate(((-108, 146, 9), (-32, 148, 7), (-109, 70, 6.5), (-32, 70, 5), (-33, -12, 7), (-108, 96, 5))): R('frost', splat(r, .28, 50 + k, .5, 26).at(x, y, z), '#f4fafc', .8)


def patches(L, rd, rng):
    """Raspberry sauce, sugar sprinkles, frost, soft serve and a scoop gone soft, each where the physics has it."""
    keep = dict(SPILL)
    for say, col in (('SAUCE', RED), ('FROST', None), ('SOFT SERVE', '#fdf3dd'), ('MELTED', STRAW)):
        kind = patch(L, say)['kind']; SPILL[kind] = (('syrup', col, .2 if kind == 'honey' else .12) if col else ('frost', '#f3fafd', .10)); spills(dict(L, patches=[p for p in L['patches'] if p['say'] == say]), rd, rng); SPILL.update(keep)
    # The sauce ran from the mouth of the bottle, and one car has already been through it
    p = patch(L, 'SAUCE'); P('syrup', tube([(89.2, 3.6, 113.6), (89.9, 3.2, 113.7), (90.1, 1.6, 113.8), (90.2, 0, 113.9)], [.42, .36, .22, .5], 8), RED, .3); trickle([(89.8, 0, 113.6), (91, 0, 114.8), (92.4, 0, 117.4), (94, 0, 120)], [1.2, 1, 1.3, 1.5], RED); [P('syrup', puddle(r, k + 40, .12).at(x, .02, z), RED, .3) for k, (x, z, r) in enumerate(((90.6, 115, 1.7), (88.6, 118.6, .7), (103.4, 118, .6)))]
    tracks(rd, p, 1.8, '#a80d2b'); q = patch(L, 'MELTED'); tracks(rd, q, 2.2, STRAW)
    # Sprinkles, thick in the middle and thinning out, in a stream from the tipped tub
    p = patch(L, 'SPRINKLES')
    def on(r): a, q = r.uniform(0, 2 * PI), math.sqrt(r.random()) * 1.1; s, d = p['s'] + math.sin(a) * p['len'] / 2 * q, p['d'] + math.cos(a) * p['w'] * q; return lay(rd, s, d, .02 + r.random() * .12) if abs(d) < 5.8 else None
    sprinkle(P, rng, 170, on); sprinkle(P, rng, 45, lambda r: (lambda t: lambda g: g.at(-5.6 - 7 * t, .02 + r.random() * .3 * (1 - t), 134.6 + 2 * t + r.normal(0, .8 + t)))(r.random()))
    # Soft serve: the last turns of a swirl, sunk into its own puddle
    p = patch(L, 'SOFT SERVE'); n = 60; t = np.linspace(0, 1, n); w = [rd.at(p['s'] + math.sin(a * 6.6 * PI) * (.4 + 4.7 * a), p['d'] + math.cos(a * 6.6 * PI) * (.2 + 2.3 * a), .05 + .12 * (1 - a)) for a in t]; g = tube(w, .34 + .16 * (1 - t), 6); g.v[:, 1] *= .42; P('cream', g, '#fff8ea', .8)
def trickle(pts, r, col):
    """A run of something sticky lying on the steel."""
    g = tube(soft(pts, 3), np.interp(np.linspace(0, 1, (len(pts) - 1) * 3 + 1), np.linspace(0, 1, len(r)), r), 8); g.v[:, 1] = .02 + np.maximum(0, g.v[:, 1]) * .16; P('syrup', g, col, .4)
def tracks(rd, p, col_w, col):
    """Wet tyre marks leading out of a puddle."""
    for d in (-1.5, .1):
        for i in range(11): s = p['s'] + p['len'] / 2 + .8 + i * 1.5; w = .24 - i * .014; q = p['d'] + d * .8 - .05 * i; P('syrup', strip(rd, s, s + .95 - i * .05, q - w, q + w, .025), col, .15)


# ---------------------------------------------------------------- the sights of the counter
def stack(rng):
    """Twenty waffle cones in one another, much too many: they lean across the road on to the frame of the hatch."""
    f, t = np.array([78, 7, 98.]), np.array([112, 50, 138.5]); d = t - f; l = np.linalg.norm(d); d /= l; X = np.cross(d, (0, 1, 0)); X /= np.linalg.norm(X); Z = np.cross(X, d); n = 18; step = (l - 11) / (n - 1)
    for k in range(n):
        s = k * step - .5; sway = X * .5 * math.sin(k * .9) + Z * (.9 * math.sin(k / n * PI) + .2 * math.sin(k * 1.7)); c = cone(12.6, 4.6 * (1 + .012 * math.sin(k * 2.2)), 15, part='rim' if 0 < k < n - 1 else 'all').at(0, 0, 0, ry=k * 1.3); P('wafer', basis(c, f + d * s - sway * np.array((1, .6, 1)), X, d, Z), wafered(c), 1.0)
    R = put(78, 98); R('chrome', lathe([(0, 0), (7.2, 0), (7.4, .3), (7.2, .7), (5, 1), (0, 1.1)], 34), CHROME); [R('chrome', tube([(math.cos(a) * 6, .6, math.sin(a) * 6), (math.cos(a) * 6.2, 7, math.sin(a) * 6.2), (math.cos(a) * 5 + 1.4, 12, math.sin(a) * 5 + 1.4)], .36, 7), CHROME, .3) for a in (.3, 1.87, 3.44, 5.01)]
    R('chrome', tube([(math.cos(a) * 5 + 1.4, 12, math.sin(a) * 5 + 1.4) for a in np.linspace(0, 2 * PI, 29)[:-1]], .42, 7, True), CHROME, .4); g = cone().at(0, 0, 0, rz=PI / 2 - .36).at(69.6, 0, 97 - 0); g.v[:, 1] -= g.v[:, 1].min(); P('wafer', g, wafered(g), .6)


def bottle():
    """Squeezed-out bottle of raspberry sauce on its side, dripping towards the road."""
    q = lambda g: g.at(0, 0, 0, rz=-PI / 2, ry=0).at(0, 0, 0, ry=-.03).at(62, 4.2, 112.9); g = lathe([(0, 0), (3.6, 0), (4.1, .5), (4.2, 1.6), (4.05, 5), (3.9, 9), (4.1, 13), (4.2, 16), (3.7, 17.6), (2.5, 18.6)], 32); g.v[:, 0] *= np.where((g.v[:, 1] > 4) & (g.v[:, 1] < 14) & (g.v[:, 0] < 0), .8, 1); P('satin', q(g), '#c41a35', 1.2)
    P('satin', q(lathe([(2.9, 18.2), (2.95, 20.4), (2.3, 21), (1.6, 22), (.75, 27), (.45, 27.2), (.4, 26)], 24)), '#fbf3e6', .5); [P('satin', q(lathe([(2.95, y), (3.08, y + .15), (2.95, y + .3)], 24)), '#fbf3e6', .1) for y in (18.7, 19.3, 19.9)]
    P('paint', q(lathe([(4.1, 5.4), (4.02, 9), (4.16, 12.4)], 32)), '#fbf0e2', .8); [P('syrup', q(ball(.95, 9, 6).at(0, 0, 0).at(math.sin(a) * 3.6, 8.2 + .9 * math.cos(3 * a), math.cos(a) * 3.6)), '#d3405f', .1) for a in np.linspace(.4, 5.9, 9)]


def turntable():
    """The turning rack of toppings, round its own middle: two trays of little jars on a post, and the long spoon somebody left sticking out of it. Its foot stands still."""
    R = put(66, 148); R('chrome', lathe([(0, 0), (11, 0), (11.4, .4), (10.8, 1), (4, 1.5), (0, 1.5)], 44), CHROME); M = lambda m, g, t='#ffffff', w=1.: geo.add('rack', m, g, t, w)
    for r, y in ((14, 1.6), (9.4, 13.4)): M('paint', lathe([(0, y - .1), (r - .6, y - .1), (r, y + .3), (r + .05, y + 1.5), (r - .4, y + 1.6), (r - .5, y + .8), (0, y + .8)], 30), '#f4b7ca'); M('chrome', lathe([(r + .1, y + .9), (r + .3, y + 1.15), (r + .1, y + 1.4)], 30), CHROME)
    M('chrome', cyl(1, .9, 21, 16).at(0, 1.6), CHROME); M('gloss', ball(1.9, 18, 12).at(0, 21.6), '#e0567f')
    fill = [('syrup', '#a80d2b'), ('card', CHOC), ('syrup', '#d98a22'), ('satin', SPR), ('syrup', '#c0142e'), ('card', '#c99a5c'), ('satin', '#fdf6ea')]
    for k in range(6):
        a = .42 + k * PI / 3; q = lambda g: g.at(math.cos(a) * 9.1, 2.4, math.sin(a) * 9.1); r = 3.9; m, c = fill[k]; M('glaze', q(lathe(soft([(0, 0), (2.4, 0), (3.2, .8), (3.8, 3.4), (3.9, 5.6)], 2) + [(3.6, 5.7), (3.3, 4.8)], 16)), ['#e9f1f0', '#f9f1df'][k % 2])
        if k == 3 or k == 1 or k == 5:
            g = np.random.default_rng(k); M('card', q(lathe([(3.5, 4.8), (2, 6.2), (0, 6.8)], 14)), c if k != 3 else '#f3b8c4')
            for i in range(12): u, w = g.uniform(0, 6.3), math.sqrt(g.random()) * 3; M(m, q(box(1., .5, .6, 0).at(math.cos(u) * w, 6.6 - w * .5, math.sin(u) * w, ry=u * 5, rz=g.uniform(-.4, .4))), SPR[i % 7] if k == 3 else c)
        elif k == 4: [M('syrup', q(ball(1.25, 9, 6).at(math.cos(u) * w, 4.4 + (1.2 if not w else 0), math.sin(u) * w)), c) for u, w in ((0, 0), (0, 2), (1.26, 2), (2.5, 2), (3.77, 2), (5, 2))]
        else: M(m, q(lathe([(3.5, 4.9), (0, 5)], 22)), c)
    for k in range(4):  # small bottles on the upper tray
        a = .2 + k * PI / 2; q = lambda g: g.at(math.cos(a) * 5.6, 14.2, math.sin(a) * 5.6); c = ['#5a3322', '#d98a22', '#5f9a6d', '#a80d2b'][k]; M('syrup', q(lathe(soft([(0, 0), (1.9, 0), (2.1, .5), (2.1, 3.8), (1.3, 5.2), (.8, 5.8), (.8, 6.6)], 2), 13)), c); M('satin', q(cyl(1, .8, 1.5, 14).at(0, 6.4)), '#f9f1df'); M('paint', q(lathe([(2.14, 1.1), (2.14, 3.3)], 18)), '#f9f1df')
    # Long bar spoon out of the sauce, over the rim and down to a finger above the steel
    p = soft([(8.6, 7.2, 3.4), (11.4, 7.9, 2.4), (15.4, 6.6, 1.2), (20, 3.4, .4), (24.4, 1.5, 0), (26.6, 1.1, 0)], 3); M('chrome', tube(p, .46, 8), CHROME); b = lathe([(0, .25), (1.3, .4), (2, .9), (2.15, 1.35), (2, 1.35), (1.2, .75), (0, .6)], 22); b.v[:, 0] *= 1.3; M('chrome', b.at(28.4, .1, 0), CHROME); g = lathe([(1.75, 1.25), (0, 1.4)], 16); g.v[:, 0] *= 1.3; M('syrup', g.at(28.4, .1, 0), RED); M('chrome', ball(.8, 10, 7).at(8.6, 6.6, 3.4), CHROME)


def fallen():
    """Somebody dropped one: a cone on its head in its own scoop, and most of that is on the road by now."""
    R = put(53.4, -20); g = scoop(3.7, 77, 20, 9); g.v[:, 1] *= .62; g = g.at(0, 1.5, 0); R('cream', g, grad(g, lambda x, y, z: mix(STRAW, '#ffffff', .15 + .1 * math.sin(x + z)))); R('syrup', puddle(5, 5, .13).at(1.2, 0, 0), STRAW); c = cone(11.6, 3.5, 20).at(0, 0, 0, rx=PI).at(0, 14.2, 0, rz=.22, rx=.1).at(-1.4, .4, -.2); R('wafer', c, wafered(c)); trickle([(56.4, 0, -20), (58.4, 0, -20.6), (60.6, 0, -22)], [1.8, 1.2, 1.6], STRAW)


def jar(rng):
    """The tub of sprinkles, on its side with its mouth to the road. The sprinkles against the glass are flat: nobody comes near enough to tell."""
    h, r = 15, 4.6; R = lambda m, g, t='#ffffff', w=.9: P(m, g.at(0, 0, 0, rx=PI / 2, s=.8).at(0, 0, 0, ry=-PI / 2).at(3.4, 3.7, 135), t, w); R('satin', lathe([(0, .5), (r - .35, .5), (r - .3, h * .78), (0, h * .82)], 24), '#e9b7bd', .7)
    for i in range(170): R('gloss', sheet(1.05, .34).at(0, 0, 0, rz=rng.uniform(-1.5, 1.5)).at(0, rng.uniform(1, h * .77), r - .27).at(0, 0, 0, ry=rng.uniform(-PI, PI)), SPR[i % 7], .06)
    for p in ([(r - .1, 0), (r, .2), (r, .5), (r - .2, .6)], [(r, h - .6), (r + .1, h), (r - .5, h + .2)]): R('chrome', lathe(p, 26), CHROME, .3)


def things(rng):
    """What stands about, most of it from van_props.py."""
    Y = 3.4; van.till(72, 0, 73, ry=-PI / 2 + .04, col='#5f9886'); van.napkins(110.4, 0, 74, ry=-PI / 2, s=.85); [van.coin(x, y, z) for x, y, z in ((107.4, 0, 81), (109.4, 0, 83), (109.2, .22, 83.4), (108.6, 0, 95.2))]; van.cup(110, 0, 26, scoops=('chocolate', 'vanilla'), ry=-1.2); van.sauce(110.2, 0, 116, col='#4a2a1c', name=9, ry=-1.4)
    van.coneholder(109.6, 0, 0, ry=PI / 2, n=3); [van.cone(109.6, 1.4, z, ry=k * 2.1, scoops=f, seed=k + 3, sauce=u) for k, (z, f, u) in enumerate(((-9, ('strawberry',), None), (0, (), None), (9, ('pistachio', 'vanilla'), '#a3202b')))]
    van.carton_(53.4, 0, -46, wide=23, h=10, d=13, ry=PI / 2, col='#8fcdb6'); van.cups(52.8, 0, -29.6, n=7); van.scoopjar(53.6, 0, -4, s=.85); van.flakebox(106, 0, -109, ry=-.12, n=5); van.radio(102, 0, 190, ry=PI + .2)
    van.bottle(30, 0, 193, ry=2.8, col='#7a4a22', name=9); van.bottle(20, 0, 194, ry=3.4, col='#c8872a', name=10); van.bottle(10, 0, 193, ry=3.0, col='#b02a3c'); van.mug(44, 0, 164, ry=2.2); jar(rng); van.scale(3, 0, 111, ry=.35); van.carton_(-96, 0, 181, ry=.62 + .9)
    van.peas(-55.5, Y, 49.5, ry=PI / 2 + .1, s=.95); van.cup(-55.5, Y, 71, scoops=('pistachio',), ry=.6); van.spray(-84, Y, 104, ry=1.2); van.cloth(-43, Y, 101, ry=1.5, seed=2); van.crate(-99, Y, 130, ry=PI / 2); van.softserve(-98.5, 0, -59, ry=PI / 2, s=.87)
    for k in range(16): a, r = k * 2.4, math.sqrt(k / 16) * 13; x, z = math.cos(a) * r * .78, math.sin(a) * r * 1.1; g = ball(3.5, 9, 6, .94); g.v[:, 0] *= 1.16; P('vinyl', g.at(-99 + x, Y + 15.4 + 2.2 * math.sin(k * 1.9), 130 + z, ry=k, rz=.5 * math.sin(k)), ['#f2cc3d', '#f0c330', '#e9d254'][k % 3], .5)
    # Carton of lollies on the freezer, its lid torn off
    R = put(-44, 127, Y); W = '#f4e7cf'; [R('satin', g, c, .7) for g, c in ((box(12, .4, 26, 0).at(0, 0), W), (box(.4, 10, 26, 0).at(-6, 0), '#7cc4dc'), (box(.4, 10, 26, 0).at(6, 0), '#6fb7cf'), (box(12, 10, .4, 0).at(0, 0, 13), '#6fb7cf'), (box(12, 10, .4, 0).at(0, 0, -13), '#6fb7cf'))]
    for k in range(7): lolly(lambda m, g, t='#ffffff', w=.5: R(m, g.at(0, 0, 0, rx=PI + .1 * math.sin(k * 2), rz=.12 * math.sin(k * 3)).at((-2.4, 2.4)[k % 2], 9.6, -10 + k * 3.3), t, w), ['#e8483f', '#f59a2f', '#f7d64a', '#6cbf5f', '#e96a9c'][k % 5], 9, 4.6)


def build(L):
    rng = np.random.default_rng(23); rd = Road(L)
    van.shell(L, 'shop', chest='shut'); geo.COLLECT[:] = [(pg, m, g, '#a08468' if m == 'chrome' and t == '#f4f7f8' else t, w, an) for pg, m, g, t, w, an in geo.COLLECT]   # the driver's mirror shows the evening, not a blue square behind the cat
    track(L, rd, ROAD); track_props(L, rd, rng); springs(L, rd); course(L, rd, rng); tubs(rng); stack(rng); bottle(); turntable(); fallen(); things(rng)
