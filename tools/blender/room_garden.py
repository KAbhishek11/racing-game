"""The garden room: iron, glass and far too many plants, modelled around src/races/garden.ts.

The house wall is at x = -X; the other three sides and the roof are glazed. Leaves are cut and folded
one by one: palm fronds have separate leaflets, ferns have real pinnae.
"""
import bpy, math, os, sys, numpy as np
import geo
from geo import *
from room_living import put, grain, book, pillow, lap_views

PI = math.pi
X, Z, H, WALL = 138, 110, 96, 13
STAIR = (-86, -57, 11, 74)
PALMS = [(62, 4, 72, 2.6), (-6, 6, 50, 2.4), (43, -96, 56, 2.2), (15, -71, 47, 2.2), (122, -92, 60, 2.4), (-122, 94, 56, 2.4)]
PANO = (6, 40, 30)
VIEWS = [
    ((-60, 32, 82), (40, 22, 78), 66),        # start: along the glass to the potting bench
    ((106, 36, 70), (108, 30, 20), 66),       # through the vine arch
    ((60, 24, -90), (-30, 18, -60), 66),      # low under the palms to the fountain
    ((-108, 44, -26), (-80, 52, -70), 70),    # round the spiral stair
    ((-60, 72, -20), (40, 66, -30), 66),      # among the hanging baskets
    ((40, 45, 34), (-70, 24, 20), 66),        # down to the trestle table and the wicker chair
    ((128, 84, 100), (-60, 20, -40), 62),     # whole room from the corner
]
SUN = {'color': [1, .87, .62], 'strength': 11.0}
SKY = {'color': [.80, .92, 1], 'radiance': 1.6}
AMBIENT = .78
GLOW = 2.0                                                                 # how bright the painted garden shows: the game uses five times the panorama's mean
MATS = {'tile': (None, 30, .3, 0, 0), 'water': (None, 30, .06, 0, 0), 'clay': ('plaster', 30, .8, 0, .5), 'stone': ('plaster', 40, .85, 0, .6), 'cane': (None, 30, .6, 0, 0)}
ART = {'art_gardenseeds': '#d9a24a', 'art_gardenfinal': '#3f7a4a'}
IRON, WHITE, CLAY, STONE = '#4a7463', '#eef0e6', '#c06a42', '#cfc8b6'
GREEN = ['#4d8a34', '#3d7a2c', '#5f9a3c', '#74a844', '#2f6a30']


def lamps(L): return []


# ---------------------------------------------------------------- leaves
class Foliage:
    """Collects single leaves into one mesh, every leaf with its own green."""
    def __init__(s, seed): s.v, s.f, s.c, s.r = [], [], [], np.random.default_rng(seed)

    def leaf(s, p, d, up, l, w, col, bend=.25, fold=.3, at=.42, full=False):
        """Four-sided leaf folded along its rib: starts at p, grows along d, belly at `at` of its length, drooping by bend."""
        d = d / (np.linalg.norm(d) + 1e-9); q = np.cross(d, up); q /= np.linalg.norm(q) + 1e-9; n = np.cross(q, d); m = p + d * l * at - np.array([0, bend * l * at * at, 0]); t = p + d * l - np.array([0, bend * l, 0]); i = len(s.v); k = s.r.uniform(.82, 1.16)
        if full:   # two points a side, for leaves seen from close by
            P = lambda u, w_: p + d * l * u - np.array([0, bend * l * u * u, 0]) + (q * w_ + n * abs(w_) * fold * 2) * w / 2
            a, b, w1, w2 = (.35, .8, .72, 1) if full == 2 else (.2, .55, .8, .95); s.v += [p, P(a, w1), P(b, w2), t, P(b, -w2), P(a, -w1), P(.45, 0)]; s.f += [(i + a, i + b, i + 6) for a, b in ((0, 1), (1, 2), (2, 3), (3, 4), (4, 5), (5, 0))]; s.c += [col * k * .85, col * k, col * k, col * k * 1.1, col * k, col * k, col * k * .84]; return
        s.v += [p, m + q * w / 2 + n * w * fold, m, m - q * w / 2 + n * w * fold, t]; s.f += [(i, i + 1, i + 2), (i, i + 2, i + 3), (i + 1, i + 4, i + 2), (i + 2, i + 4, i + 3)]; s.c += [col * k * .8, col * k, col * k * .86, col * k, col * k * 1.1]

    def blade(s, pts, widths, up, col, fold=.18):
        """Long ribbon leaf along a curve, creased down the middle."""
        p = np.array(pts, float); t = np.gradient(p, axis=0); t /= np.linalg.norm(t, axis=1, keepdims=True); i = len(s.v); n = len(p); k = s.r.uniform(.84, 1.14)
        for j in range(n):
            q = np.cross(t[j], up); q /= np.linalg.norm(q) + 1e-9; m = np.cross(q, t[j]); w = widths[j] / 2; s.v += [p[j] + q * w + m * w * fold * 2, p[j], p[j] - q * w + m * w * fold * 2]; s.c += [col * k, col * k * .8, col * k]
            if j: a = i + 3 * j; s.f += [(a - 3, a, a + 1, a - 2), (a - 2, a + 1, a + 2, a - 1)]

    def add(s, page, w=.5, **t): add(page, 'leaf', Geo(np.array(s.v), s.f).at(**t), np.clip(np.array(s.c), 0, 1), w, 75)


def curve(p, az, el, l, drop, n):
    """Points of a stem that leaves p at an elevation and sinks under its own weight."""
    out = [np.array(p, float)]; e = el
    for i in range(n): e2 = e - drop * (i + 1) / n; out.append(out[-1] + np.array([math.cos(az) * math.cos(e2), math.sin(e2), math.sin(az) * math.cos(e2)]) * l / n)
    return np.array(out)


def pinnate(F, stems, pts, col, pairs, l, w, vee=.35, lean=.55, stem='#8a9a4e', r=.32, start=.14):
    """Feather leaf: a rib and pairs of leaflets, longest in the middle."""
    n = len(pts); k = np.linspace(0, 1, n); _ = stems.append((tube(pts, np.linspace(r, r * .25, n), 3), stem)) if pairs > 7 else 0; t = np.gradient(pts, axis=0); t /= np.linalg.norm(t, axis=1, keepdims=True)
    for i in range(pairs):
        u = start + (1 - start) * (i + .5) / pairs; p = np.array([np.interp(u, k, pts[:, j]) for j in range(3)]); d = np.array([np.interp(u, k, t[:, j]) for j in range(3)]); q = np.cross(d, (0, 1, 0)); q /= np.linalg.norm(q) + 1e-9; up = np.cross(q, d); L_ = l * math.sin(PI * min(1, .16 + .84 * u)) ** .6 * F.r.uniform(.88, 1.1)
        for s in (-1, 1): F.leaf(p, d * lean + q * s + up * vee + F.r.uniform(-.07, .07, 3), up, L_, w, col, .3, .22, .38)


def palm(x, z, h, r, fronds, l, seed, page, pairs=19):
    F = Foliage(seed); stems = []; rg = F.r; c0 = [lin(c) for c in GREEN]
    for i in range(fronds):
        k = i / (fronds - 1); el = 1.35 - 1.25 * k; az = i * 2.4 + seed; col = c0[int(rg.integers(3))] * (1 - .25 * k) + lin('#a09a3c') * .25 * k ** 2; pts = curve((x + math.cos(az) * .9, h + 1.5 - 2.6 * k, z + math.sin(az) * .9), az, el, l * rg.uniform(.88, 1.08) * (.82 + .18 * math.sin(k * PI)), 1.0 + .75 * k, 6); pinnate(F, stems, pts, col, pairs, l * .36, l * .045)
    F.add(page, .35)
    for g, c in stems: add(page, 'leaf', g, c, .15)
    # Ringed trunk, its fibrous top and cut leaf bases
    n = int((h - 11) / (2.4 if pairs > 16 else 3.4)); prof = [(0, 11)]
    for i in range(n): y = 11 + i * (h - 11) / n; q = r * (1.0 - .12 * i / n) * (1.08 if i < 2 else 1); prof += [(q * .9, y), (q * 1.02, y + (h - 11) / n * .8)]
    g = lathe(prof + [(r * .8, h), (0, h + 1)], 14 if pairs > 16 else 9); k = ((g.v[:, 1:2] - 11) * n / (h - 11) + .02) % 1; add(page, 'matte', g.at(x, 0, z), lin('#6a5540') * (1 - k) + lin('#b09a76') * k, .7)
    for i in range(16): a = i * 2.4; add(page, 'matte', box(1.5, 4.2, .6, 0).at(0, 0, r * .75, rx=.25).at(ry=a).at(x, h - 5.6 + i * .27, z), ['#9a7f58', '#7d6545'][i % 2], .2)
    # Glazed tub and soil
    add(page, 'tile', lathe([(0, 0), (5.6, 0), (5.9, .5), (6.8, 5), (7.5, 10), (8, 10.4), (8, 12), (7.2, 12), (7, 10.8)], 26 if pairs > 16 else 20).at(x, 0, z), ['#2f6f7c', '#d8c9a4', '#3f7a5a', '#b5653f'][seed % 4]); add(page, 'matte', disc(7.1, 18).at(x, 10.9, z), '#3b2a1e', .3)


def fern(F, stems, n, l, seed, y=0, el=(.25, 1.25), drop=1.5, pairs=11, x=0, z=0):
    for i in range(n): k = (i + .5) / n; az = i * 2.4 + seed; pinnate(F, stems, curve((x + math.cos(az) * .8, y, z + math.sin(az) * .8), az, el[1] - (el[1] - el[0]) * k, l * F.r.uniform(.8, 1.1), drop, 4), lin(GREEN[2 + i % 2]) * .95, pairs, l * .2, l * .06, .1, .3, '#6d8a3a', .14, .06)


def straps(F, n, l, w, seed, x=0, y=0, z=0, col='#3d7a2c', drop=1.3, el=(.6, 1.45)):
    for i in range(n): k = (i + .5) / n; az = i * 2.4 + seed; F.blade(curve((x, y, z), az, el[1] - (el[1] - el[0]) * k, l * F.r.uniform(.75, 1.1), drop, 5), w * np.array([.55, .9, 1, .85, .5, .05]), (0, 1, 0), lin(col))


def broad(F, stems, n, h, l, w, seed, x=0, y=0, z=0, split=True):
    """Banana and bird-of-paradise leaves: stalk, then a big blade torn along its veins."""
    for i in range(n):
        k = (i + .5) / n; az = i * 2.4 + seed; stalk = curve((x + math.cos(az) * .8, y, z + math.sin(az) * .8), az, 1.5 - .55 * k, h * F.r.uniform(.75, 1.05) * (1 - .35 * k), .25, 4); stems.append((tube(stalk, np.linspace(.6, .3, 5), 4), '#7a9a48'))
        d = stalk[-1] - stalk[-2]; e = math.atan2(d[1], math.hypot(d[0], d[2])); m = 7 if split else 5; rib = curve(stalk[-1], az, e, l * F.r.uniform(.85, 1.1), 1.35, m); t = np.gradient(rib, axis=0); t /= np.linalg.norm(t, axis=1, keepdims=True); col = lin(GREEN[i % 4]); 
        for s in (-1, 1):
            for j in range(m):
                q = np.cross(t[j], (0, 1, 0)); q /= np.linalg.norm(q) + 1e-9; up = np.cross(q, t[j]); W = lambda u: w / 2 * math.sin(PI * min(1, .1 + .9 * u)) ** .55; a, b = rib[j], rib[j + 1]; g = .1 if split and F.r.uniform() < .45 else 0; dr = F.r.uniform(-.12, .22) if split else 0; o = len(F.v)
                ca, cb = [p + (q * s + up * (.42 - dr)) * W(u) * .93 + t[j] * (.12 * w) for p, u in ((a, j / m), (b, (j + 1 - g) / m))]; F.v += [a, b, cb, ca]; F.f.append((o, o + 1, o + 2, o + 3) if s < 0 else (o, o + 3, o + 2, o + 1)); v = F.r.uniform(.9, 1.1); F.c += [col * .85, col * .85, col * v * 1.1, col * v * 1.1]


def bloom(F, p, r, col, n=5, up=(0, 1, 0), cup=.5, full=False):
    p, up = np.array(p, float), np.array(up, float); up /= np.linalg.norm(up); a = np.cross(up, (.3, .2, .9)); a /= np.linalg.norm(a); b = np.cross(up, a)
    for i in range(n): t = i * 2 * PI / n + F.r.uniform(-.1, .1); d = a * math.cos(t) + b * math.sin(t) + up * cup; F.leaf(p, d, up, r, r * (1.2 if full else .85), lin(col), .1, .15, .6, 2 if full else False)


def petunia(F, p, r, col, up):
    """Round trumpet flower: deep throat, five shallow lobes, a rolled and slightly uneven edge."""
    p, up = np.array(p, float), np.array(up, float); up /= np.linalg.norm(up); a = np.cross(up, (.3, .2, .9)); a /= np.linalg.norm(a); b = np.cross(up, a); n = 20; o = len(F.v); c = lin(col) * F.r.uniform(.88, 1.1); t0 = F.r.uniform(0, 6); F.v.append(p - up * r * .25); F.c.append(c * .3 + lin('#d8c860') * .25)
    for q, y, m, s in ((.34, .22, 0, .62), (.74, .4, .03, .95), (1, .3, .075, 1.1)):
        for i in range(n): t = i * 2 * PI / n; k = r * q * (1 + m * (abs(math.cos(2.5 * t)) - .5) * 2); F.v.append(p + (a * math.cos(t + t0) + b * math.sin(t + t0)) * k + up * r * (y + m * math.sin(5 * t + 1) * 1.2 - .1)); F.c.append(c * s * (.93 + .1 * abs(math.cos(2.5 * t))))
    F.f += [(o, o + 1 + i, o + 1 + (i + 1) % n) for i in range(n)] + [(o + 1 + j * n + i, o + 1 + (j + 1) * n + i, o + 1 + (j + 1) * n + (i + 1) % n, o + 1 + j * n + (i + 1) % n) for j in (0, 1) for i in range(n)]


def stems_out(page, stems, w=.15, **t):
    for g, c in stems: add(page, 'leaf', g.at(**t), c, w)


def disc(r, n=14): return Geo([(math.cos(a) * r, 0, -math.sin(a) * r) for a in np.linspace(0, 2 * PI, n + 1)[:-1]], [tuple(range(n))])


def pot(r, h, c=CLAY, rim=.14):
    return [('clay', lathe([(r * .68, 0), (r * .9, h * (1 - rim * 1.6)), (r * .93, h * (1 - rim * 1.6)), (r, h * (1 - rim * 1.5)), (r, h - .2), (r * .96, h), (r * .84, h), (r * .82, h * .88)], 24 if r > 4 else 14), c), ('matte', disc(r * .84).at(0, h * .9, 0), '#3b2a1e')]


# ---------------------------------------------------------------- iron, glass, floor
def R(m, g, c='#ffffff', w=1.0): add('room', m, g, c, w)


def bar(a, b, w, d=None, c=IRON, page='room', wt=.35):
    """Square iron bar between two points that share two coordinates."""
    a, b = np.array(a, float), np.array(b, float); s = np.abs(b - a); d = d or w; ax = int(s.argmax()); q = {0: (s[0], w, d), 1: (w, s[1], d), 2: (d, w, s[2])}[ax]; m = (a + b) / 2; add(page, 'satin', box(*q, 0).at(m[0], m[1] - q[1] / 2, m[2]), c, wt)


def frame():
    """Slim glazing between stout ribs, a band of coloured glass bars under the roof, scrolls in the corners."""
    def side(P, half):   # P(u, y, out) -> point; u runs along the wall
        n = int(round(2 * half / 23)); du = 2 * half / n
        for i in range(n + 1):
            u = -half + i * du; bar(P(u, WALL, .8), P(u, H, .8), 2.2, 3);
            if i < n:
                for q in (1, 2): bar(P(u + q * du / 3, WALL + 1, 1), P(u + q * du / 3, H - 7.6, 1), .7, 1)
                a = np.linspace(0, PI, 10); R('satin', tube([P(u + du / 2 - math.cos(t) * (du / 2 - 1), H - 15 + math.sin(t) * 10.5, .8) for t in a], .5, 3), IRON, .3)
                R('satin', tube([P(u + du / 2 + math.cos(t) * 2.3, H - 9 + math.sin(t) * 2.3, .8) for t in np.linspace(0, 2 * PI, 9)[:-1]], .35, 3, True), IRON, .2)
        for y, w in ((WALL + 1, 2.2), (54, 1.6), (H - 15, 1.8), (H - 1.2, 2.6)): bar(P(-half, y, .8), P(half, y, .8), w, 2.4)
    side(lambda u, y, o: (X - 2 + o, y, u), Z - 2); side(lambda u, y, o: (u, y, Z - 2 + o), X - 2); side(lambda u, y, o: (u, y, -Z + 2 - o), X - 2)
    # Roof: seven ribs, purlins and close glazing bars, all just above the flying height
    for i in range(7):
        x = -X + 1.5 + i * (2 * X - 3) / 6; bar((x, H + 2.2, -Z), (x, H + 2.2, Z), 4.4, 3, wt=.7); bar((x, H + 8, -Z), (x, H + 8, Z), 1.4, 2)
        for k in range(5): z = -Z + 26 + k * 42; R('satin', tube([(x, H + 5.4 + math.sin(t) * 2, z + math.cos(t) * 2) for t in np.linspace(0, 2 * PI, 9)[:-1]], .32, 3, True), IRON, .2)
        for s in (-1, 1): R('satin', tube([(x, H - 10, s * (Z - 3)), (x, H - 5, s * (Z - 4)), (x, H - 1.4, s * (Z - 8)), (x, H - .2, s * (Z - 13))], .55, 5), IRON, .3)
    for i in range(5): z = -Z + 2 + i * (2 * Z - 4) / 4; bar((-X, H + 5, z), (X, H + 5, z), 2.6, 2, wt=.6)
    for i in range(1, 30): x = -X + i * 9.2; bar((x, H + 9.4, -Z), (x, H + 9.4, Z), .8, .8, wt=.15)
    for i in range(1, 9): z = -Z + i * 2 * Z / 9; bar((-X, H + 9.6, z), (X, H + 9.6, z), .6, .6, wt=.15)


def floor(r):
    """Octagon tiles with small dark insets, a plain border, and a drain by the fountain."""
    R('matte', sheet(2 * X, 2 * Z).at(0, -.12, Z, rx=-PI / 2), '#8f8674', .5); s = 11; nx, nz = 24, 18; c = s * .29; e = s / 2 - .16
    for i in range(nx):
        for j in range(nz):
            x, z = (i - (nx - 1) / 2) * s, (j - (nz - 1) / 2) * s; edge = i in (0, nx - 1) or j in (0, nz - 1); k = r.uniform(.86, 1.1); col = np.clip(lin('#5f8a80' if edge else ['#d98d63', '#cf8259', '#dc9870', '#c67850'][int(r.integers(4))]) * k, 0, 1); y = r.uniform(-.03, .03)
            p = [(-e, -e + c), (-e + c, -e), (e - c, -e), (e, -e + c), (e, e - c), (e - c, e), (-e + c, e), (-e, e - c)]; R('tile', Geo([(x + a, y, z + b) for a, b in p], [tuple(range(8))[::-1]]), np.tile(col, (8, 1)), 1.3)
            if i < nx - 1 and j < nz - 1: d = c - .22; R('tile', Geo([(x + s / 2 + a, 0, z + s / 2 + b) for a, b in ((-d, 0), (0, -d), (d, 0), (0, d))], [(3, 2, 1, 0)]), ['#efe6d0', '#2f4a4a'][(i + j) % 2], .4)
    for s_ in (-1, 1): R('tile', sheet(2 * X, 11).at(0, 0, 0, rx=-PI / 2).at(0, -.02, s_ * (Z - 5.5) + 5.5), '#7a9a90', .6); R('tile', sheet(6, 2 * Z).at(s_ * (X - 3), -.02, Z, rx=-PI / 2), '#7a9a90', .6)


def walls(r):
    # Low brick wall, limewashed long ago, with a tiled ledge
    bricks = ['#d9cfbd', '#cfc3ae', '#e2d9c8', '#c9a88e', '#d6c6b0']
    def run(P, half):
        R('stone', P(box(2 * half, WALL - 1.4, 4.4, 0).at(0, 0, .5)), '#a89f8e', .5); n = int(2 * half / 9.2); l = 2 * half / n
        for row in range(3):
            for i in range(n + row % 2):
                a = max(-half, -half + (i - .5 * (row % 2)) * l); b = min(half, a + l if a > -half or row % 2 == 0 else a + l / 2); R('stone', P(sheet(b - a - .5, 3.3).at((a + b) / 2, .4 + row * 3.75, 2.86 + r.uniform(-.05, .08))), lin(bricks[int(r.integers(5))]) * r.uniform(.85, 1.05) * np.ones((4, 3)), .5)
        m = int(2 * half / 11.5); w = 2 * half / m
        for i in range(m): R('tile', P(box(w - .25, 1.5, 6.6, 0).at(-half + (i + .5) * w, WALL - 1.5, 0)), ['#5f8a80', '#6b958a', '#578078'][int(r.integers(3))], .5)
    run(lambda g: g.at(x=X - 2, ry=-PI / 2), Z); run(lambda g: g.at(z=Z - 2, ry=PI), X - 5); run(lambda g: g.at(z=-Z + 2), X - 5)
    house(r)


def house(r):
    """Outside wall of the old house: pale render, brick quoins, French doors with curtains, wisteria."""
    x = -X; W = lambda m, g, c='#ffffff', w=.7: R(m, g.at(x=x, ry=PI / 2), c, w)   # local x runs towards -z
    W('plaster', sheet(2 * Z, H + 12), '#e6d8ba', 1); W('stone', box(2 * Z, 9, 1.4, .3, 1).at(0, 0, .4), '#b9b09c'); W('stone', box(2 * Z, 2.6, 2.4, .4, 1).at(0, H - 5, .6), '#d8ceb8')
    for y in range(9):
        for s in (-1, 1): W('stone', box(13 if y % 2 else 9, 9, 1.4, 0).at(s * (Z - (6.5 if y % 2 else 4.5)), 9.4 + y * 9.4, .3), ['#c98f6a', '#bf8460', '#d09a78'][y % 3], .4)
    def leafdoor(cx, w, h, y0=0, rows=4):
        W('satin', box(w, 7 if y0 == 0 else 2.6, 1.6, .2, 1).at(cx, y0, 1.4), '#3f6f62')
        for s in (-1, 1): W('satin', box(3, h, 1.7, .2, 1).at(cx + s * (w / 2 - 1.5), y0, 1.4), '#3f6f62')
        W('satin', box(w, 3.4, 1.7, .2, 1).at(cx, y0 + h - 3.4, 1.4), '#3f6f62'); a = y0 + (7 if y0 == 0 else 2.6); g = curtain(w - 5, h - 3.4 - (a - y0), 3, .5, int(cx) % 9); W('linen', g.at(cx, a, .75), '#fbf3e2', .4)
        for i in range(1, rows): W('satin', box(w - 5, .9, 1.2, .1, 1).at(cx, a + i * (h - 3.4 - a + y0) / rows, 1.5), '#3f6f62', .2)
        W('satin', box(.9, h - 3.4 - (a - y0), 1.2, .1, 1).at(cx, a, 1.5), '#3f6f62', .2)
    for s in (-1, 1): leafdoor(-22 + s * 11.6, 23, 78)
    W('stone', box(53, 5, 2.6, .4, 1).at(-22, 79, .8), '#d8ceb8'); [W('stone', box(3.4, 79, 2.4, .3, 1).at(-22 + s * 25, 0, .7), '#d8ceb8') for s in (-1, 1)]; W('stone', box(58, 2, 9, .5, 2).at(-22, 0, 4), '#c9c1ae')
    for s in (-1, 1): W('metal', tube([(-22 + s * 1.6, 36, 2.4), (-22 + s * 1.6, 36, 3.6), (-22 + s * 4.6, 36, 3.6)], .4, 6), '#c89a4e', .2); W('metal', box(1.6, 6, .3, .1, 1).at(-22 + s * 1.6, 33, 2.3), '#c89a4e', .2)
    leafdoor(-80, 28, 46, 30, 3); W('stone', box(34, 2.2, 4, .4, 1).at(-80, 27.6, 1.6), '#d8ceb8')
    W('art_gardenfinal', sheet(44, 11).at(-22, 85, 2.3)); W('oak', box(46, 13, 1, .3, 1).at(-22, 84, 1.7), '#7a5a40')
    # Tools on a rail between the doors and the window
    W('oak', box(26, 2.2, .9, .2, 1).at(22, 52, .8), '#a8794c', .4)
    for i, q in enumerate((12, 17.6, 24, 31)):
        W('metal', cyl(.25, .25, 1.6, 6).at(q, 53, 1.4, rx=PI / 2), '#6a6d68', .1)
        if i == 0: W('oak', cyl(.5, .6, 7, 8).at(q, 44.6, 2), '#c79a68', .2); W('metal', slab([(-1.5, 0), (1.5, 0), (1.5, -4), (0, -7), (-1.5, -4)], .35, .1).at(q, 44.6, 2), '#8f9690', .3)
        if i == 1: W('oak', cyl(.5, .6, 7, 8).at(q, 44.6, 2), '#c79a68', .2); [W('metal', tube([(q + k * .4, 44.4, 2), (q + k * 1.4, 42.6, 2), (q + k * 1.4, 38, 2.5)], .22, 5), '#8f9690', .1) for k in (-1, 0, 1)]
        if i == 2: W('cane', lathe([(3.6, 0), (4.1, 0), (4.1, 1.9), (3.6, 1.9)], 26).at(rx=PI / 2).at(q, 47.4, 1), '#c79a68', .3); [W('metal', tube([(q + k, 47.4 - math.sqrt(13 - k * k), 1.4), (q + k, 47.4 + math.sqrt(13 - k * k), 1.4)], .07, 3), '#8f9690', .05) for k in np.linspace(-3, 3, 7)]
        if i == 3: W('cane', lathe([(3.2, .1), (6.6, 0), (6.4, .2), (3.2, .9), (3, 2.6), (2.4, 3.3), (0, 3.4)], 28).at(rx=PI / 2).at(q, 46.4, .9), '#dcc083', .5); W('fabric', lathe([(3.1, .8), (3.35, .9), (3.15, 2), (2.9, 2)], 28).at(rx=PI / 2).at(q, 46.4, .9), '#a8483c', .2)
    # Wisteria trained along wires, in full flower
    F = Foliage(31); rg = F.r; stem = [(-60, 0, 2), (-59, 18, 2.4), (-61.5, 40, 2), (-58, 60, 2.4), (-52, 74, 2.4), (-30, 77.6, 3.6), (-6, 78.6, 3.6), (20, 76, 2.6), (52, 80, 2.4), (92, 78, 2.4)]; W('matte', tube(stem, np.linspace(1.5, .5, 10), 7), '#7d6a52'); W('matte', tube([(-61, 0, 3.2), (-60.6, 20, 1.6), (-60, 42, 3.2), (-60, 58, 1.8), (-66, 76, 2.4), (-92, 80, 2.2)], np.linspace(1.1, .4, 6), 6), '#6f5d48')
    st = np.array(stem + [(-92, 80, 2.2)]); vio = ['#9a86d0', '#8672c4', '#b7a6e0']
    for i in range(115):
        u = rg.uniform(3.2, 9); j = int(u) if u < 8.99 else 8; p = st[j] + (st[j + 1] - st[j]) * (u - int(u)) if j < 9 else st[9]; p = p + rg.uniform((-4, -2.5, 0), (4, 5, 2.5)); d = rg.normal(0, 1, 3); d[2] = abs(d[2]) * .6 + .2
        for k in range(3): F.leaf(p, d + rg.uniform(-.8, .8, 3), np.array([0, .3, 1.]), 4.4, 1.7, lin(GREEN[int(rg.integers(1, 4))]), .4)
    for i in range(24):
        q = -96 + i * 8 + rg.uniform(-3, 3)
        if abs(q - 57) < 14: continue
        y = 77 + 2 * math.sin(i); n = 15
        for k in range(n): a = k * 2.4; rr = 1.5 * (1 - k / n) + .15; F.leaf(np.array([q, y - k * .72, 3.4]), np.array([math.cos(a), -.35, abs(math.sin(a)) + .15]), np.array([0, 1, 0]), rr + 1.2, 1.8, lin(vio[(i + k) % 3]) * (1.1 - .3 * k / n), .2, .1, .6)
    F.add('room', .3, x=x, ry=PI / 2)


def outside(r):
    """The garden beyond the glass is one painted dome, already out of focus (sky_garden in src/races/garden.ts, whose two bends these are). Light passes through it: a plain lawn just underneath gives the room its green glow from below."""
    AZ, EL = ([-180, -130, 130, 180], [0, .06, .94, 1]), ([-26, 0, 45, 90], [0, .3, .86, 1]); az = [-180, -160, -145, *np.linspace(-130, 130, 45), 145, 160, 180]; el = [-26, -21, -16, -12, -9, -7, -5, -2, 2, 6, 12, 20, 30, 45, 60, 75, 90]; n = len(az); v, f, uv, col = [], [], [], []
    # Colours for reflections and the panorama only: the game draws the picture instead
    tone = np.array([lin(c) for c in ('#6f7a44', '#5f6a3c', '#59643c', '#7f8a6c', '#b9c2bc', '#aebfcb', '#98b0c2')]); sun = math.degrees(math.atan2(.35, 1))
    for e in el:
        for a in az:
            q, t = math.radians(a), math.radians(e); d, y = (43 / math.tan(-t), -3) if e < -5 else (490 * math.cos(t), 40 + 490 * math.sin(t)); v.append((d * math.cos(q), y, d * math.sin(q))); glow = math.exp(-((a - sun) / 34) ** 2 - ((e - 37) / 26) ** 2); col.append([np.interp(e, (-26, -9, 4, 20, 30, 50, 90), tone[:, k]) + glow * (.75, .62, .36)[k] for k in range(3)])
    for j in range(len(el) - 1):
        for i in range(n - 1): a = j * n + i; f.append((a, a + 1, a + n + 1, a + n)); uv += [(np.interp(az[i + p], *AZ), np.interp(el[j + q], *EL)) for p, q in ((0, 0), (1, 0), (1, 1), (0, 1))]
    add('room', 'sky', Geo(v, f, np.array(uv)), np.array(col) * .9, .01); add('room', 'matte', sheet(900, 900).at(0, -5, 450, rx=-PI / 2), '#7c8558', .02)
    m = bpy.data.materials['sky'].node_tree; b = m.nodes['Principled BSDF']; b.inputs['Emission Strength'].default_value = GLOW; b.inputs['Specular IOR Level'].default_value = 0; pic = os.path.join(os.environ.get('ART_PNG', '-'), 'sky_garden.png')
    if 'preview' in sys.argv and os.path.exists(pic): t = m.nodes.new('ShaderNodeTexImage'); t.image = bpy.data.images.load(pic)
    else: t = m.nodes.new('ShaderNodeVertexColor'); t.layer_name = 'Col'
    m.links.new(t.outputs['Color'], b.inputs['Emission Color'])


# ---------------------------------------------------------------- things to fly round
def N(m, g, c='#ffffff', w=.8): add('near', m, grain(g, 1.2) if m in ('oak', 'walnut') else g, c, w)


def stair():
    x, z, r, top = STAIR; n = 26; step = top / n; turn = 2 * PI * 1.75 / n
    N('satin', lathe([(0, 0), (3, 0), (3, .8), (1.6, 1.6), (1.3, top), (1.3, top + 13), (2, top + 13.4), (1.6, top + 15), (0, top + 15.6)], 16).at(x, 0, z), WHITE)
    for i in range(n):
        a = i * turn; y = (i + 1) * step; p = [(1.2, -.5), (10.7, -1.75), (10.9, 0), (10.7, 1.75), (1.2, .5)]; g = slab([(q, w_) for q, w_ in p], .7, 0).at(rx=-PI / 2); N('satin', g.at(ry=-a).at(x, y - .4, z), '#dfe4d6', .5);
        c, s = math.cos(a), math.sin(a); N('satin', tube([(x + c * 10.4, y - .4, z + s * 10.4), (x + c * 10.4, y + 10, z + s * 10.4)], .26, 4), WHITE, .2); b = a + turn / 2; N('satin', tube([(x + math.cos(b) * 10.4, y + step / 2 - 1, z + math.sin(b) * 10.4), (x + math.cos(b) * 10.4, y + step / 2 + 10, z + math.sin(b) * 10.4)], .18, 3), WHITE, .1)
    hx = [(x + math.cos(i * turn / 3) * 10.4, (i / 3 + 1) * step + 10.2, z + math.sin(i * turn / 3) * 10.4) for i in range(3 * n - 14)]; N('walnut', tube(hx[::2], .6, 6), '#c08660', .5)
    N('satin', tube([(p[0], p[1] - 10.9, p[2]) for p in hx[::2]], .4, 4), WHITE, .3)
    # Gallery on brackets, with trailing pots on its rails
    gx = -118; N('satin', box(42, 1.6, 22, .3, 1).at(gx, top + .8, z), '#dfe4d6'); [N('satin', box(42.6, 3, .8, .2, 1).at(gx, top - .5, z + s * 11), WHITE, .4) for s in (-1, 1)]; N('satin', box(.8, 3, 22, .2, 1).at(gx + 21, top - .5, z), WHITE, .3)
    for i in range(9): N('satin', box(.7, 1.2, 21, 0).at(-138 + i * 5, top - .3, z), WHITE, .15)
    for s in (-1, 1):
        zz = z + s * 10.5; N('walnut', box(42, 1, 1.4, .35, 2).at(gx, top + 13.4, zz), '#c08660', .5); N('satin', box(42, .7, .7, 0).at(gx, top + 4, zz), WHITE, .2)
        for i in range(15): N('satin', box(.5, 11, .5, 0).at(-138 + i * 2.95, top + 2.6, zz), WHITE, .1)
        for i in range(7): N('satin', tube([(-135.5 + i * 5.9 + math.cos(t) * 1.3, top + 8.6 + math.sin(t) * 1.3, zz) for t in np.linspace(0, 2 * PI, 9)[:-1]], .2, 3, True), WHITE, .1)
        N('satin', tube([(-137.6, top - 20, zz), (-130, top - 17, zz), (-122, top - 9, zz), (-118, top - .6, zz)], .8, 6), WHITE, .4)
        F = Foliage(50 + s)
        for i in range(9):   # ivy hanging through the rail
            q = -134 + i * 4.4 + F.r.uniform(-1, 1); l = F.r.uniform(4, 8)
            for k in range(int(l / 1.1)): F.leaf(np.array([q + math.sin(k * .8 + i) * .7, top + 3 - k * 1.1, zz + s * (.9 + .3 * math.sin(k))]), np.array([math.sin(k * 2.4), -.5, s * (.5 + .3 * math.cos(k))]), np.array([0, .4, s * 1.]), 2.1, 2, lin(GREEN[(k + i) % 3]), .1, .2, .35, True)
        F.add('near', .2)


def fountain():
    x, z = -4, -34; S = lambda g, c=STONE, w=.9: N('stone', g.at(x, 0, z), c, w)
    S(lathe([(0, 0), (19.6, 0), (20, .6), (18.8, 1.6), (18.6, 5.4), (20, 6.8), (21, 7.4), (21, 8.6), (20.4, 9), (18.6, 9), (18, 8.4), (17.6, 2)], 42)); N('water', cyl(18, 18, .1, 48, 0).at(x, 7.2, z), '#3f8a84')
    for r_ in (6, 9.6, 13.4): N('water', lathe([(r_ + .3, 0), (r_, .14), (r_ - .3, 0)], 40).at(x, 7.3, z), '#8fc4bb', .2)
    S(lathe([(4.6, 6), (4.4, 7.6), (3.4, 8.6), (2.6, 11), (2.2, 15), (2.8, 17), (3.6, 17.6), (3.2, 18.6), (2.4, 20), (3, 23), (5.4, 24.6), (9, 26), (10.8, 28), (11, 28.8), (10.4, 29.1), (9.8, 28.4), (8, 27.4), (0, 27)], 30))
    for i in range(12): a = i * PI / 6; S(slab([(-1.1, 0), (1.1, 0), (1.3, 2.4), (0, 4), (-1.3, 2.4)], .8, .15).at(0, 17.4, 3.1, rx=.22).at(ry=a), '#c4bca8', .2)
    N('water', cyl(9.8, 9.8, .1, 32, 0).at(x, 28.3, z), '#4f9a92'); S(lathe([(2.6, 28), (2.4, 29), (1.2, 30), (1.1, 31), (2.2, 31.8), (2.6, 34), (2.2, 36.6), (1, 38.4), (0, 38.6)], 20))
    F = Foliage(3)
    for i in range(7):
        for k in range(8): a = k * PI / 4 + i * .4; rr = 2.5 * (1 - (i / 6.5) ** 2 * .6); F.leaf(np.array([x + math.cos(a) * rr, 31.4 + i * .95, z + math.sin(a) * rr]), np.array([math.cos(a) * .5, 1, math.sin(a) * .5]), np.array([math.cos(a), .3, math.sin(a)]), 1.3, 1.1, lin('#c4bca8'), 0, .1)
    for k in range(9): a = k * 2.4; F.leaf(np.array([x, 38.2, z]), np.array([math.cos(a) * .6, 1, math.sin(a) * .6]), np.array([math.cos(a), .4, math.sin(a)]), 2.4, .8, lin('#b9b19c'), 0)
    for i in range(12):   # water falling from the rim in thin strings
        a = i * PI / 6 + .2; p = [(x + math.cos(a) * (10.8 + 2.4 * k), 28.8 + 1.6 * k - 22.8 * k * k, z + math.sin(a) * (10.8 + 2.4 * k)) for k in np.linspace(0, 1, 8)]; N('water', tube(p, np.linspace(.32, .16, 8), 3), '#d8efee', .1); N('water', lathe([(1.2, 0), (.9, .2), (.6, 0)], 9).at(p[-1][0], 7.3, p[-1][2]), '#d8efee', .05)
    # Lily pads, two flowers, goldfish, coins
    for i, (a, q, s) in enumerate(((.3, 15.2, 2.2), (.75, 14.9, 1.8), (2.6, 15, 2.4), (3.1, 15.3, 1.6), (4.4, 15, 2.3), (4.85, 15.4, 1.7), (5.6, 14.8, 1.6))):
        m = 14; v = [(0, 0, 0)] + [(math.cos(t) * s, .05, math.sin(t) * s) for t in np.linspace(.25, 2 * PI - .25, m)]; N('leaf', Geo(v, [(0, j + 1, j) for j in range(1, m)]).at(x + math.cos(a) * q, 7.42, z + math.sin(a) * q, ry=i), GREEN[i % 3], .2)
        if i in (1, 4): bloom(F, (x + math.cos(a) * q, 7.5, z + math.sin(a) * q), 2, '#f2a6bf', 9, (0, 1, 0), .5); bloom(F, (x + math.cos(a) * q, 7.6, z + math.sin(a) * q), 1.4, '#fbe3ea', 7, (0, 1, 0), 1.2)
    for a, q in ((1.6, 12), (3.8, 11), (5.1, 9)): N('satin', blob([((0, 0, 0), (1.5, .4, .55), 0), ((-1.7, 0, 0), (.7, .12, .7), 0)], .2, 3, 80).at(x + math.cos(a) * q, 7.2, z + math.sin(a) * q, ry=a), '#f07a28', .1)
    F.add('near', .25)


def bench():
    """Potting bench with two shelves of pots."""
    x, z = 62, 77
    for i in (-1, 1):
        for j in (-1, 1): N('oak', box(2, 59, 2, .25, 1).at(x + i * 5, 0, z + j * 22), '#a4b8a6')
        N('oak', box(1, 3, 42, .2, 1).at(x + i * 8.2, 7, z), '#a4b8a6', .4)
    for k in range(4): N('oak', box(4.3, 1.4, 46, .2, 1).at(x - 6.7 + k * 4.47, 8.6, z), ['#d6cfb6', '#cbc5ad', '#dbd4bd', '#d0c9b2'][k])
    for y in (34, 57):
        for k in range(3): N('oak', box(3.7, 1.2, 46, .2, 1).at(x - 4 + k * 4, y + .8, z), ['#d6cfb6', '#cbc5ad', '#dbd4bd'][(k + y) % 3], .6)
        for j in (-1, 1): N('oak', box(11, 1.6, 1.4, .2, 1).at(x, y - .6, z + j * 20), '#a4b8a6', .3)
    F = Foliage(12); st = []; p_ = lambda r, h, px, y, pz, c=CLAY: put('near', pot(r, h, c), .5, x=px, y=y, z=pz)
    # ends of the worktop: stacked empty pots, a full pot
    for k in range(4): p_(3.2, 4.4, x - 1.4, 10 + k * 1.9, z - 14.6, ['#c06a42', '#b5603a', '#c97a52', '#bb6840'][k])
    p_(2.5, 3.6, x + 2.8, 10, z - 18.8); p_(2.5, 3.6, x + 2.8, 11.6, z - 18.8, '#c97a52'); p_(3.6, 5.2, x - .6, 10, z + 15.8); fern(F, st, 11, 6, 2, 14.6, pairs=7, x=x - .6, z=z + 15.8); p_(2, 3, x + 3, 10, z + 19.4, '#c97a52'); bloom(F, (x + 3, 14.6, z + 19.4), 1.6, '#e86f8f', 6); bloom(F, (x + 2.2, 14, z + 18.6), 1.3, '#f2a6bf', 6); straps(F, 8, 3, .8, 3, x + 3, 12.6, z + 19.4)
    for j, seed in ((-1, 4), (1, 9)):
        for q, (r, h) in enumerate(((3.2, 4.8), (2.6, 4))): zz = z + j * (18 - q * 6); p_(r, h, x + (q * 2 - 1) * .8, 36, zz, ['#c97a52', '#b5603a'][q]); (straps if (q + seed) % 2 else fern)(F, *((9, 6, 1.1, seed, x + (q * 2 - 1) * .8, 36 + h - .4, zz, '#74a844') if (q + seed) % 2 else (st, 9, 5.4, seed, 36 + h - .4, (.25, 1.25), 1.5, 6, x + (q * 2 - 1) * .8, zz)))
    for i, (dz, r, h) in enumerate(((-18, 3, 4.6), (-9.4, 3.4, 5), (-1, 2.8, 4.2), (8, 3.4, 5), (17.6, 3, 4.4))):   # out of reach on the top
        p_(r, h, x + (-1) ** i, 59, z + dz, [CLAY, '#c97a52', '#6b958a'][i % 3])
        if i % 2: straps(F, 12, 8, 1.2, i, x + (-1) ** i, 59 + h - .4, z + dz, GREEN[i % 4])
        else: fern(F, st, 12, 8, i, 59 + h - .4, pairs=7, x=x + (-1) ** i, z=z + dz)
    # trailing ivy over the front of the top shelf
    for i in range(10):
        zz = z - 21 + i * 4.6; l = F.r.uniform(4, 10)
        for s in (-1, 1):
            for k in range(int(l / 1.2)): F.leaf(np.array([x + s * (6.2 + .4 * math.sin(k)), 59 - k * 1.2, zz + math.sin(k * .9 + i) * .6]), np.array([s * .6, -.4, math.sin(k * 2.4)]), np.array([s, .4, 0]), 2, 1.9, lin(GREEN[(k + i) % 3]), .1, .2, .35)
    F.add('near', .3); stems_out('near', st)
    # soil, trowel, twine, seed packets, gloves
    s = blob([((0, 0, 0), (4, 1.4, 5), 0), ((1.4, .5, 2), (2, 1.3, 2.2), 0)], .5, 4, 260); N('matte', s.at(x, 10, z - 4), '#3b2a1e', .3); N('metal', slab([(-1.1, 0), (1.1, 0), (1, 3), (0, 4.4), (-1, 3)], .25, .05).at(x + 1, 11, z - 1, rx=PI / 2 - .3), '#a9b0aa', .2); N('oak', cyl(.5, .4, 3.6, 8).at(x + 1, 11.6, z - 4.8, rx=PI / 2 - .3), '#a8483c', .2); N('card', ball(1.4, 14, 9).at(x - 4, 10, z + 6), '#cfa868', .2)
    N('art_gardenseeds', sheet(7, 4.6).at(x + 5.6, 10.3, z + 6, rx=-.16, ry=PI), '#ffffff', .4); N('art_gardenseeds', sheet(7, 4.6).at(0, 0, 0, ry=-PI / 2, rz=0).at(x - 8.9, 8.4, z + 2), '#ffffff', .4)


def arch(seed=8):
    """Iron arch smothered in bougainvillea."""
    F = Foliage(seed); r = F.r; x, z = 107, 38
    for s in (-1, 1):
        for a in (-1, 1):
            for b in (-1, 1): N('satin', cyl(.5, .5, 50, 6).at(x + s * 19 + a * 1.5, 0, z + b * 3.8), IRON, .3)
        for i in range(8): y = 4 + i * 6; [N('satin', tube([(x + s * 19 + a * 1.5, y, z - 3.8), (x + s * 19 + a * 1.5, y + 6, z + 3.8)][::(1 if i % 2 else -1)], .25, 4), IRON, .1) for a in (-1, 1)]
        put('near', [('stone', box(5, 4, 10, .4, 1), STONE)], x=x + s * 19, z=z)
    for b in (-1, 1): N('satin', tube([(x - 20.5, 49.5, z + b * 3.8), (x + 20.5, 49.5, z + b * 3.8)], .5, 6), IRON); N('satin', tube([(x - 20.5, 53, z + b * 3.8), (x + 20.5, 53, z + b * 3.8)], .4, 6), IRON)
    for s in (-1, 1): N('matte', tube([(x + s * 19 + math.sin(k * 1.1) * 1.6, k * 4.6, z + math.cos(k * 1.3) * 3.4) for k in range(12)], np.linspace(.9, .45, 12), 6), '#7d6a52', .3)
    mag = ['#d8367e', '#e2559a', '#c22a86', '#f08ab0']
    for i in range(480):
        u = r.uniform(0, 3); q = [r.uniform(-2, 2), 0, r.uniform(-4.4, 4.4)]
        if u < 1.1: s = 1 if i % 2 else -1; p = np.array([x + s * 19 + q[0] * 1.1, 6 + 44 * r.uniform() ** .8, z + q[2]]); out = np.array([q[0] * .5, .1, q[2] * .3])
        else: p = np.array([x + r.uniform(-20.5, 20.5), r.uniform(48.6, 54.4), z + q[2] * 1.05]); out = np.array([0, p[1] - 50, q[2] * .5])
        d = out + r.normal(0, .5, 3); (bloom(F, p, 1.7, mag[int(r.integers(4))], 3, d, .8, True) if i % 3 == 0 and p[1] > 18 else F.leaf(p, d, r.normal(0, 1, 3) + out, 3.4, 2.3, lin(GREEN[int(r.integers(4))]), .25, full=True))
    for i in range(13):   # sprays hanging into the opening, soft enough to brush through
        p = np.array([x - 16 + i * 2.7, 48.6, z + r.uniform(-4, 4)])
        for k in range(int(r.integers(3, 7))): q = p - (math.sin(k) * .4, k * 1.05, 0); (bloom(F, q, 1.5, mag[(i + k) % 4], 3, r.normal(0, 1, 3) - (0, .6, 0), .8) if k % 2 else F.leaf(q, r.normal(0, 1, 3) - (0, .5, 0), r.normal(0, 1, 3), 2.6, 1.9, lin(GREEN[k % 4])))
    F.add('near', .25)


def table():
    """Tall trestle with three pots, tall enough to fly under."""
    x, z = -54, 27
    for k in range(6): N('oak', box(5.5, 2.2, 44, .25, 1).at(x - 14.1 + k * 5.65, 34.2, z), ['#c4c0ae', '#d2cdb8', '#b8b4a2'][k % 3])
    for i in (-1, 1):
        for j in (-1, 1): N('oak', box(2.4, 34, 2.4, .3, 1).at(x + i * 14, 0, z + j * 19.5), '#a9a898')
        N('oak', box(1.4, 3, 37, .2, 1).at(x + i * 14, 31, z), '#a9a898', .4)
    for j in (-1, 1): N('oak', box(26, 3, 1.4, .2, 1).at(x, 31, z + j * 19.5), '#a9a898', .4)
    F = Foliage(21); st = []
    put('near', pot(5, 8, '#6b958a'), .6, x=-48, y=36.4, z=13); broad(F, st, 6, 5, 9, 6.4, 1, -48, 43.4, 13, False)
    put('near', pot(6, 9), .6, x=-59, y=36.4, z=27); fern(F, st, 14, 11, 5, 44.6, pairs=8, x=-59, z=27)
    put('near', pot(4.5, 7, '#d8c9a4'), .6, x=-50, y=36.4, z=42); straps(F, 12, 8, 1.3, 3, -50, 42.8, 42)
    for i in range(5): a = i * 1.3; p = np.array([-50 + math.cos(a) * 1.6, 50.5 + i * .5, 42 + math.sin(a) * 1.6]); st.append((tube([(-50, 42.8, 42), p], .16, 4), '#6d8a3a')); [bloom(F, p + (0, k * .3, 0), 1.8, '#f08a2c', 5, (math.cos(a + k * 2), 1, math.sin(a + k * 2)), .7) for k in range(3)]
    F.add('near', .3); stems_out('near', st)
    put('near', [('metal', lathe([(0, 0), (2, 0), (2.1, 3), (1.9, 3), (1.8, .4)], 18), '#a9b0aa')], .3, x=-62, y=36.4, z=39); N('matte', box(6, .5, 8, .1, 1).at(-63, 36.4, 14, ry=.3), '#8a4a3a', .3); N('matte', box(5.6, .4, 7.6, 0).at(-63, 36.9, 14, ry=.3), '#efe6d0', .2)


def wicker():
    """Woven chair with a deep cushion, and a tea table."""
    x, z = -76, -6; w = ['#c9a56a', '#b98f55', '#d6b680']
    def ring(y, k, i):   # one woven band: front edge open above the seat
        a = 12.4; pts = [(-a, 10), (-a, 0), (-a, -9), (-a + 3, -11.6), (0, -12), (a - 3, -11.6), (a, -9), (a, 0), (a, 10)]; pts = pts if y < 11 else pts[2:7]; lean = max(0, y - 11) * .1; N('cane', tube([(x + p * (1 + k), y + .22 * math.sin(i * PI + j * PI), z + q - lean) for j, (p, q) in enumerate(pts)], .55, 5), w[i % 3], .25)
    for i in range(30): y = 1.4 + i * 1.18; k = .02 * math.sin(y * .3); ring(y, k - max(0, y - 30) ** 2 * .0032, i)
    for i in range(9): y = 1.4 + i * 1.18; N('cane', tube([(x - 12.4, y, z + 11), (x, y, z + 11.8), (x + 12.4, y, z + 11)], .55, 5), w[(i + 1) % 3], .25)
    for i in range(13): p = -12 + i * 2; N('cane', tube([(x + p * .98, 1, z - 11.8 + (abs(p) > 9) * 2), (x + p, 14, z - 12 + (abs(p) > 9) * 2), (x + p * .9, 38 - (p / 12) ** 2 * 9, z - 14.4 + (abs(p) > 9) * 2)], .34, 4), '#a87f4a', .15)
    N('cane', tube([(x - 12.6, 14, z + 10.6), (x - 12.8, 14.4, z), (x - 12.6, 17, z - 8), (x - 11.6, 29, z - 11.6), (x - 6, 35.6, z - 13.8), (x, 37.4, z - 14.4), (x + 6, 35.6, z - 13.8), (x + 11.6, 29, z - 11.6), (x + 12.6, 17, z - 8), (x + 12.8, 14.4, z), (x + 12.6, 14, z + 10.6)], .95, 7), '#d6b680', .5)
    cols = [(-12.2, 10), (-12.2, -9), (-9.2, -11.4), (0, -11.8), (9.2, -11.4), (12.2, -9), (12.2, 10)]
    for y0, y1, q in ((1, 11, cols), (11, 29, cols[1:6]), (29, 35, cols[1:6])):
        f = lambda p, y: (x + p[0] * (1 - max(0, y - 30) ** 2 * .0032), y, z + p[1] - max(0, y - 11) * .1); v = [f(p, y) for y in (y0, y1) for p in q]; m = len(q); N('leaf', Geo(v, [(i, i + 1, m + i + 1, m + i) for i in range(m - 1)]), '#8a6636', .3)
    c = cushion(22.6, 5, 20, .9, 6, 1.4); s = np.sin(c.v[:, 0] * 1.4) > .3; N('fabric', c.at(x, 9.6, z), np.where(s[:, None], lin('#5f9a86'), lin('#f0e8d2'))); N('fabric', pillow(13, 5).at(x + 2, 14.4, z - 8, rx=-.24, rz=.1), '#e8a23c', .5)
    for a in (-1, 1): [N('cane', cyl(.9, .7, 2.4, 8).at(x + a * 11.4, 0, z + b * 10.4), '#a87f4a', .1) for b in (-1, 1)]
    # Pedestal table laid for tea
    x, z = 24, 4; N('satin', lathe([(0, 24.2), (12.6, 24.2), (13.8, 24.6), (14, 25.2), (13.8, 25.8), (13, 26), (0, 26)], 36).at(x, 0, z), WHITE); N('satin', lathe([(3, 0), (2.4, 1), (1.4, 3), (1.2, 12), (1.9, 14), (1.2, 16), (1.4, 22), (3, 24.4)], 16).at(x, 0, z), WHITE)
    for k in range(3): a = k * 2 * PI / 3; N('satin', tube([(x, 6, z), (x + math.cos(a) * 2, 5.6, z + math.sin(a) * 2), (x + math.cos(a) * 2.9, 2, z + math.sin(a) * 2.9), (x + math.cos(a) * 3, .5, z + math.sin(a) * 3)], .5, 6), WHITE, .2)
    G = lambda g, c='#f4efe4', w=.4: N('gloss', g.at(x, 26, z), c, w); pr = [(0, 0), (2, 0), (2.4, .5), (3.6, 2.6), (3.5, 4.4), (2.2, 5.8), (1.9, 6), (1.8, 6.4), (.5, 7), (.4, 7.4), (.7, 7.8), (0, 8.2)]; G(lathe(pr, 28)); G(tube([(3.2, 2.4, 0), (4.8, 3, 0), (5.4, 4.8, 0), (6.4, 5.8, 0)], (.8, .65, .45, .4), 8)); G(tube([(-3.2, 4.8, 0), (-5.2, 5, 0), (-5.6, 3.2, 0), (-3.4, 1.8, 0)], .35, 7)); G(lathe([(3.62, 2.6), (3.66, 3.1), (3.6, 3.6)], 28), '#4d7fa6', .1)
    for a in (.8, 2.7, 4.6): p = (math.cos(a) * 9.4, 0, math.sin(a) * 9.4); G(lathe([(0, 0), (1.6, 0), (2.8, .5), (2.7, .6), (0, .3)], 16).at(*p)); G(lathe([(0, .4), (.8, .4), (1.7, 1.6), (1.8, 2.3), (1.65, 2.3), (1.5, 1.6)], 14).at(*p)); G(disc(1.5).at(p[0], 1.9, p[2]), '#8a4f24', .1)


def tubs():
    """Orange tree, watering can, trough of lavender, two big leafy pots, pots along the ledge."""
    F = Foliage(40); r = F.r; st = []
    x, z = 116, 88
    for k in range(4): put('near', [('oak', grain(box(13, 11, .8, .1, 1), 1.2), '#dfe3d4'), ('oak', grain(box(13, 1.4, 1.1, .2, 1).at(0, 10, .1), 1.2), '#c9d0bd')], .4, x=x + math.sin(k * PI / 2) * 6.2, y=1.6, z=z + math.cos(k * PI / 2) * 6.2, ry=k * PI / 2)
    for a in (-1, 1):
        for b in (-1, 1): N('oak', box(1.8, 13, 1.8, .2, 1).at(x + a * 6.4, 0, z + b * 6.4), '#c9d0bd', .3); N('metal', ball(1.1, 10, 7).at(x + a * 6.4, 12.8, z + b * 6.4), '#c89a4e', .1)
    N('matte', box(12, .4, 12, 0).at(x, 11.4, z), '#3b2a1e', .2); N('matte', tube([(x, 11, z), (x + .4, 18, z), (x, 26, z), (x, 33, z)], (1.2, 1, .9, .5), 8), '#8b7355', .4)
    for i in range(300):
        d = r.normal(0, 1, 3); d /= np.linalg.norm(d); p = np.array([x, 35, z]) + d * 8.2 * r.uniform(.7, 1.02)
        if i % 26 == 0: N('peel', ball(1.35, 10, 7).at(*(p + d * .6 - (0, 1.3, 0))), '#f08a1c', .15)
        F.leaf(p, d + r.normal(0, .5, 3), d, 3.4, 1.8, lin(GREEN[int(r.integers(5))]) * (.75 + .35 * (d[1] * .5 + .5)), .15)
    # Galvanised watering can and seed trays
    x, z = 22, 52; T = lambda g, c='#b9bfb8', w=.5: N('tin', g.at(x, 0, z), c, w); T(lathe([(0, 0), (4, 0), (4.2, .3), (4.1, 3), (4.3, 3.2), (4.1, 3.4), (3.9, 9), (4.1, 9.3), (3.8, 9.5), (3.6, 9), (0, 8.8)], 22)); T(tube([(-3.8, 2.4, 0), (-5.4, 5, 0), (-6.8, 9, 0), (-7, 10.4, 0)], (.9, .7, .6, .6), 10)); T(lathe([(.6, 0), (1.7, 1.2), (0, 1.4)], 16).at(rz=.35).at(-7.1, 10.2, 0)); T(tube([(3.8, 3, 0), (6.6, 5.4, 0), (6.4, 9.4, 0), (3, 12.4, 0), (-1.4, 12.4, 0), (-3.4, 9.4, 0)], .45, 7))
    # Trough of lavender
    x, z = 62, -50
    for s in (-1, 1): N('stone', box(20, 11, 1.8, .4, 2).at(x, 0, z + s * 5.1), STONE); N('stone', box(1.8, 11, 11, .4, 2).at(x + s * 9.1, 0, z), STONE, .6)
    N('stone', box(19, 1.4, 11, .4, 1).at(x, 0, z), STONE, .3); N('matte', box(17, .4, 9, 0).at(x, 9, z), '#3b2a1e', .2)
    for i in range(84):
        p = np.array([x + r.uniform(-8, 8), 9.2, z + r.uniform(-4, 4)]); d = np.array([(p[0] - x) * .05 + r.normal(0, .12), 1, (p[2] - z) * .09 + r.normal(0, .12)]); l = r.uniform(5, 9); F.leaf(p, d, r.normal(0, 1, 3), l, .8, lin('#7f9a72'), 0); q = p + d / np.linalg.norm(d) * l * .95
        for k in range(2): F.leaf(q + (0, k * 1.1, 0), d, np.array([math.cos(i + k * 1.6), 0, math.sin(i + k * 1.6)]), 2, 1, lin(['#7a5fc0', '#8f76d0'][k]), 0)
    # Big leafy pots
    for x, z, rr, h, c, seed in ((80, -34, 8, 19, '#2f6f7c', 2), (-122, -4, 7, 22, CLAY, 5)):
        N('tile' if seed == 2 else 'clay', lathe([(0, 0), (rr * .6, 0), (rr * .64, .6), (rr * .95, h * .55), (rr, h * .72), (rr * .86, h * .9), (rr * .94, h * .94), (rr * .94, h), (rr * .8, h), (rr * .76, h * .92)], 28).at(x, 0, z), c); N('matte', disc(rr * .8).at(x, h * .95, z), '#3b2a1e', .2); broad(F, st, 9, 16, 17, 8.4, seed, x, h * .94, z)
    # Along the ledge and in the corners
    for i, (x, z) in enumerate(((134, -30), (134, -8), (134, 14), (134, 62), (-60, 106), (-32, 106), (0, 106), (30, 106), (-60, -106), (-28, -106))):
        h = 6 + i % 3; put('near', pot(3 + .3 * (i % 2), h, [CLAY, '#c97a52', '#d8c9a4', '#6b958a'][i % 4]), .4, x=x, y=WALL, z=z); y = WALL + h * .86
        if i % 3 == 0: fern(F, st, 10, 11, i, y, pairs=8, x=x, z=z)
        elif i % 3 == 1:
            straps(F, 12, 9, 1.4, i, x, y, z, GREEN[i % 4])
            for k in range(4): a = k * 1.6; p = np.array([x + math.cos(a) * 1.8, y + 8 + k * .6, z + math.sin(a) * 1.8]); st.append((tube([(x, y, z), p], .18, 4), '#6d8a3a')); [bloom(F, p + (0, .3 * j, 0), 2, ['#e2553c', '#f4c542', '#e86f8f'][i % 3], 5, (math.cos(a + j * 2), 1, math.sin(a + j * 2)), .7) for j in range(2)]
        else: broad(F, st, 7, 6, 9, 5, i, x, y, z, False)
    F.add('near', .3); stems_out('near', st)


def fan():
    x, y, z = 63, 88, -28; N('metal', cyl(1.2, 1.2, H - y + 2, 12).at(x, y, z), '#c89a4e', .2); N('metal', lathe([(0, 84), (2, 84.2), (4.2, 85.2), (5, 86.6), (4.8, 88), (3.4, 89), (1.2, 89.6), (0, 89.6)], 28).at(x, 0, z), '#c89a4e', .4)
    A = lambda m, g, c: add('fan', m, g, c, .4)
    for k in range(5):
        a = k * 2 * PI / 5; A('metal', box(6, .5, 1.8, .15, 1).at(6.6, -.1, 0).at(ry=a), '#c89a4e'); n = 18; p = [(8.6, -1.6), (11, -3.4), (18, -4.4), (25, -4), (28, -2.4), (28.8, 0), (28, 2.4), (25, 4), (18, 4.4), (11, 3.4), (8.6, 1.6)]
        A('cane', slab(p, .5, .1).at(rx=-PI / 2 + .18).at(ry=a), '#c9a56a'); A('walnut', tube([(q, .2 - w * .18, w) for q, w in p], .4, 5, True).at(ry=a), '#9a6848')
        for q in range(4): A('cane', box(18, .2, .35, 0).at(18, .25, -2.7 + q * 1.8).at(rx=.18).at(ry=a), '#a87f4a')


def basket(name, l, seed, flower):
    """Wire basket lined with moss, bottom l below the hook."""
    A = lambda m, g, c, w=.4: add(name, m, g, c, w); y = -l; rr = 6.6
    A('matte', lathe([(0, .3), (2.6, .7), (5, 2.4), (6.2, 4.6), (6.4, 6.6), (5.6, 6.9), (0, 7.2)], 18).at(0, y, 0), '#6f7a3c')
    for i in range(12): a = i * PI / 6; A('metal', tube([(math.cos(a) * q, y + h, math.sin(a) * q) for q, h in ((.4, 0), (2.8, .5), (5.3, 2.3), (6.5, 4.6), (6.7, 6.8))], .13, 3), '#3b4a42', .1)
    for q, h in ((2.8, .5), (5.3, 2.3), (6.5, 4.6), (6.7, 6.8)): A('metal', tube([(math.cos(a) * q, y + h, math.sin(a) * q) for a in np.linspace(0, 2 * PI, 19)[:-1]], .16, 3, True), '#3b4a42', .1)
    for k in range(3): a = k * 2 * PI / 3; A('metal', tube([(math.cos(a) * 6.7, y + 6.8, math.sin(a) * 6.7), (math.cos(a) * .4, -3, math.sin(a) * .4)], .14, 4), '#8d938a', .1)
    A('metal', tube([(0, -3.2, 0), (0, 2, 0)], .3, 6), '#8d938a', .1)
    F = Foliage(seed); st = []; fern(F, st, 15, 10.5, seed, y + 7, (-.05, 1.2), 1.5, 8); r = F.r
    for i in range(16):   # trailers spilling over the rim
        a = i * 2 * PI / 16 + r.uniform(-.1, .1); n = int(r.integers(5, 10))
        for k in range(n): q = 6.6 + .9 * math.sin(k * .5 + .4); p = np.array([math.cos(a) * q, y + 7 - k * 1.05, math.sin(a) * q]); (petunia(F, p, 1.75, flower[(i + k) % len(flower)], (math.cos(a) + r.normal(0, .2), .5, math.sin(a) + r.normal(0, .2))) if (i + k) % 3 == 0 else F.leaf(p, np.array([math.cos(a + k), -.4, math.sin(a + k)]), np.array([math.cos(a), .5, math.sin(a)]), 2.4, 1.8, lin(GREEN[(i + k) % 4]), full=True))
    F.add(name, .3); stems_out(name, st)


def swing_seat():
    A = lambda m, g, c, w=.6: add('seat', m, g, c, w)
    for k in range(3): A('oak', grain(box(16, 1.2, 3.4, .3, 1).at(0, -69.6, (k - 1) * 3.6), 1.2), ['#c99b70', '#d6ab80', '#c08f64'][k])
    for s in (-1, 1):
        A('oak', grain(box(1.6, 1.4, 11, .3, 1).at(s * 6, -70.9, 0), 1.2), '#a9a898')
        for b in (-1, 1): A('card', tube([(s * 6.8, -69, b * 4.4), (s * 6.8, -60, b * .6)], .32, 6), '#d6bf94')
        A('card', tube([(s * 6.8, -60.4, 0), (s * 6.8, 1, 0)], .42, 6), '#d6bf94'); A('card', ball(.9, 9, 6).at(s * 6.8, -61, 0), '#c9ac78')
        F = Foliage(60 + s)
        for i in range(24): a = i * 2.2; F.leaf(np.array([s * 6.8 + math.cos(a) * .5, -58 + i * 2.1, math.sin(a) * .5]), np.array([math.cos(a), .3, math.sin(a)]), np.array([0, 1, 0]), 2.4, 1.7, lin(GREEN[i % 4]))
        F.add('seat', .2)
    c = cushion(13, 2.4, 9, .6, 7, .8); A('fabric', c.at(0, -68.4, 0), '#e8a23c'); put('seat', [(m, g.at(0, 0, 0, rx=PI / 2), q) for m, g, q in book(1, 6, 4.4, '#3f6f8a', '#e8dcc0')], .3, x=2, y=-65.4, z=-3, ry=.4)


def butterfly(name, c1, c2):
    F = Foliage(5); A = lambda m, g, c: add(name, m, g, c, .3)
    for s in (-1, 1):
        for tier, (pts, col) in enumerate((([(0, .5), (1.6, -1.6), (3.2, -2.2), (3.6, -1.2), (3, .4), (1.4, .8)], c1), ([(0, .4), (1.4, .6), (2.6, 1.2), (2.4, 2.6), (1.3, 3), (.4, 1.8)], c2))):
            for k, cc, up in ((1, '#241a16', 0), (.8, col, .04)): m = np.array(pts).mean(0); q = (np.array(pts) - m) * k + m; v = [(s * a * .86, .5 * a + up, b) for a, b in q]; f = tuple(range(len(v))); A('leaf', Geo(v, [f if s > 0 else f[::-1]]), cc); A('leaf', Geo([(a, b - 2 * up, c) for a, b, c in v], [f if s < 0 else f[::-1]]), cc)
        A('matte', tube([(s * .1, .2, -1.4), (s * .7, .9, -2.8)], .05, 3), '#241a16')
    A('matte', tube([(0, 0, -1.5), (0, .1, -.6), (0, 0, .6), (0, -.2, 2.2)], (.22, .34, .28, .1), 7), '#3a2a20')


def bunting():
    """Flags for the last race of the house, strung just under the ribs."""
    col = ['#e2553c', '#f4c542', '#3f8ab0', '#f4efe2', '#5f9a3c']; n = 0
    for (x0, z0), (x1, z1) in (((-136, 60), (-46, 107)), ((-46, 107), (46, 107)), ((46, 107), (135, 60)), ((-136, -30), (-46, -107)), ((-46, -107), (46, -107)), ((46, -107), (135, -40))):
        l = math.hypot(x1 - x0, z1 - z0); m = int(l / 7); P = lambda u: np.array([x0 + (x1 - x0) * u, 94 - 7 * math.sin(u * PI), z0 + (z1 - z0) * u]); add('room', 'card', tube([P(u) for u in np.linspace(0, 1, 9)], .2, 3), '#e8dcc0', .1); t = np.array([x1 - x0, 0, z1 - z0]) / l
        for i in range(m): p = P((i + .5) / m); q = np.cross(t, (0, 1, 0)) * .7 * math.sin(i * 1.7); n += 1; v = [p - t * 2.3, p + t * 2.3, p - (0, 5.6, 0) + q]; add('room', 'linen', Geo(v, [(0, 2, 1)], np.array([(0, 0), (2, 5), (4, 0)], float)), col[n % 5], .15)


def hoops(L):
    """Only in previews: where the game will draw its hoops."""
    for g in L['gates']:
        d = np.array(g['d']); s = np.cross(d, (0, 1, 0)); s /= np.linalg.norm(s); u = np.cross(s, d); add('hoops', 'gloss', tube([np.array(g['p']) + (s * math.cos(a) + u * math.sin(a)) * g['r'] for a in np.linspace(0, 2 * PI, 33)[:-1]], .4, 6, True), '#f0b52c' if g['gold'] else '#38c8e8')


def build(L):
    r = np.random.default_rng(4)
    frame(); floor(r); walls(r); outside(r); bunting()
    for i, (x, z, h, q) in enumerate(PALMS): palm(x, z, h, q, 14 if i in (0, 1) else 11, (26, 23, 24, 21, 24, 24)[i], i, 'near' if i in (0, 1, 3) else 'room', 18 if i in (0, 1) else 14 if i < 4 else 12)
    stair(); fountain(); bench(); table(); wicker(); fan(); k = len(geo.COLLECT); arch(); tubs(); geo.COLLECT[k:] = [('plants', *c[1:]) if c[0] == 'near' else c for c in geo.COLLECT[k:]]   # a light map of their own
    basket('basketA', 30, 7, ['#e86f8f', '#f2a6bf', '#f4efe2']); basket('basketB', 32, 8, ['#8f6fd0', '#b7a6e0', '#f4c542']); swing_seat(); butterfly('butterflyA', '#f08a2c', '#f4b04a'); butterfly('butterflyB', '#4d8fd0', '#8fc4ea')
    if 'preview' in sys.argv: hoops(L); VIEWS.extend(lap_views(L))
