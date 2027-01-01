"""Family kitchen on a sunny morning: dark stone worktops round two walls, a butcher's block island lower down, the floor far below.
Colliders live in src/races/kitchen.ts; keep positions in step."""
import math, numpy as np
import geo
from road import Road, basis, track, track_props, spills, springs
from geo import Geo, box, cushion, lathe, cyl, ball, tube, slab, sheet, curtain, join, lin
from room_dining import quad, frame, run, flip, leaf, grad, mix, splat, books

PI = math.pi
FLOOR, CEIL, WX, EX, NZ, SZ, IY = -92, 152, -262, 206, -160, 232, -15
PANO = (20, 26, -30)
VIEWS = [((-22, 3.2 - 15, 54), (-60, 1 - 15, 54), 64), ((-70, 3.2 - 15, 22), (-20, .5 - 15, 22), 64), ((20, -8, -10), (-40, 1, -11), 64), ((-58, 4.9, -20), (-58, 1, -70), 64), ((-88, 3.2, -101), (-122, .5, -112), 64), ((-92, 3.2, -133), (-30, .5, -124), 64),
         ((-40, 3.4, -126), (20, 1.5, -115), 64), ((44, 3.2, -114.5), (90, .8, -109), 64), ((122, 3.2, -112), (165, .5, -96), 64), ((170, 3.4, -90), (170, 0, -40), 64), ((168, 4, 2), (146, 1.5, 42), 64), ((156, 5.4, 54.6), (90, 0, 54), 64), ((60, -6, 54), (0, -14, 54), 64),
         ((170, 4.2, -56), (171, 0, 0), 64), ((-30, 128, 20), (20, 0, -44), 84), ((205 - 14, 40, 128), (20, -10, -80), 66), ((-60, 30, 40), (170, -4, -50), 60), ((-46, 5 - 15, 22), (-26, -15, 23), 60), ((56, 6, -111), (82, 0, -109), 64), ((112, 14, 118), (94, -14, 54), 60), ((40, -60, 150), (92, -40, 54), 60), ((143, 4, 34), (143, 2, 80), 64), ((190, 6, 92), (180, 3, 52), 66), ((112, 26, 118), (165, 0, 56), 66), ((150, 75, 60.1), (166, 0, 48), 70)]
MATS = {'marble': ('marble', 110, .16, 0, .15), 'water': (None, 30, .05, 0, 0), 'glass': (None, 30, .05, 0, 0), 'tile': (None, 30, .14, 0, 0), 'chrome': (None, 30, .1, 1, 0), 'lino': (None, 30, .32, 0, 0), 'steel': ('tin', 34, .26, .9, .14), 'brushed': (None, 30, .34, 1, 0)}
ART = {'art_flourbag': '#c9a878', 'art_calendar': '#e8dfca', 'art_jam': '#e9dcc0'}
SUN, SKY = {'color': [1, .82, .58], 'strength': 21.0}, {'radiance': 6.0}
NAVY, CREAM, WHITE, WALL, BRASS = '#31505f', '#efe6d2', '#f3efe6', '#e3b98f', '#b98f4e'


def lamps(L): return [dict(type='point', pos=(x, 47, 20), size=4, dir=(0, -1, 0), color='#ffd6a0', radiance=22) for x in (-72, 18)]


# ---------------------------------------------------------------- shapes laid along the road
def up(p, g, m, t='#ffffff', w=1.0): geo.add(p, m, g, t, w)
def strip(rd, s0, s1, d0, d1, h, step=2.2):
    """Flat ribbon lying on the road; d0, d1 and h may be functions of distance."""
    n = max(1, math.ceil((s1 - s0) / step)); f = lambda q, s: q(s) if callable(q) else q; v = []
    for k in range(n + 1): s = s0 + (s1 - s0) * k / n; v += [rd.at(s, f(d0, s), f(h, s)), rd.at(s, f(d1, s), f(h, s))]
    return Geo(v, [(2 * k, 2 * k + 1, 2 * k + 3, 2 * k + 2) for k in range(n)])
def sweep(rd, i0, i1, prof, step=3):
    """Solid bar following the road. prof(half width) lists (sideways, height) round the section, clockwise seen from behind."""
    idx = list(range(i0, i1, step)) + [i1]; m = len(prof(6)); v = [rd.P[i % rd.n] + rd.R[i % rd.n] * d + rd.U[i % rd.n] * h for i in idx for d, h in prof(rd.W[i % rd.n])]; f = []
    for a in range(len(idx) - 1): f += [(a * m + k, a * m + (k + 1) % m, a * m + m + (k + 1) % m, a * m + m + k) for k in range(m)]
    f += [tuple(range(m))[::-1], tuple((len(idx) - 1) * m + k for k in range(m))]; return Geo(v, f)
def span(L, id): s = next(q for q in L['surfaces'] if q['id'] == id); return s['i0'], s['i1']
def rows(rd, on):
    """Unbroken runs of samples for which on(i) holds, as (first, last)."""
    out = []
    for i in range(rd.n):
        if not on(i): continue
        if out and out[-1][1] == i - 1: out[-1][1] = i
        else: out.append([i, i])
    return out
def ring(r0, r1, seg=40, h=0): return lathe([(r1, h), (r0, h)], seg)
def rect(x0, x1, z0, z1, y): return Geo([(x0, y, z1), (x1, y, z1), (x1, y, z0), (x0, y, z0)], [(0, 1, 2, 3)])
def soft(pts, k=3):
    """More points along a smooth line through pts, for profiles and spouts seen close to."""
    p = np.array(pts, float); q = np.vstack([2 * p[0] - p[1], p, 2 * p[-1] - p[-2]]); out = []
    for i in range(1, len(q) - 2):
        for t in np.arange(k) / k: a, b, c, d = q[i - 1:i + 3]; out.append(.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3))
    return [tuple(x) for x in out + [p[-1]]]
def mound(r, h, seed, seg=30, rings=6):
    """Heap of flour: steep in the middle, thinning out to a ragged edge."""
    g = np.random.default_rng(seed); w = [(k, g.uniform(-.13, .13), g.uniform(0, 6.3)) for k in (2, 3, 5, 7)]; v, f = [(0, h, 0)], []
    for i in range(1, rings + 1):
        for k in range(seg): a, t = k / seg * 2 * PI, i / rings; e = 1 + sum(m * math.sin(n * a + o) for n, m, o in w); v.append((math.cos(a) * r * e * t, h * (1 - t) ** 1.5 * (1 + .12 * math.sin(a * 5 + i * 2)) + .012, math.sin(a) * r * e * t))
    f = [(0, 1 + (k + 1) % seg, 1 + k) for k in range(seg)] + [(1 + (i - 1) * seg + k, 1 + (i - 1) * seg + (k + 1) % seg, 1 + i * seg + (k + 1) % seg, 1 + i * seg + k) for i in range(1, rings) for k in range(seg)]; return Geo(v, f)
def rod(a, b, r, seg=8): return tube([a, b], r, seg)


# ---------------------------------------------------------------- worktops, cupboards and island
SINK = (146, 194, -50, -2)


def worktops(rng):
    A = lambda m, g, t='#ffffff', w=1.5: geo.add('track', m, g, t, w); x0, x1, z0, z1 = SINK
    v, f = [], []
    def face(*p): f.append(tuple(range(len(v), len(v) + len(p)))); v.extend(p)
    for a, b, c, d in ((-149.5, 128.5, NZ, -82.5), (128.5, EX, NZ, z0), (128.5, x0, z0, z1), (x1, EX, z0, z1), (128.5, EX, z1, 111.5)): face((a, 0, d), (b, 0, d), (b, 0, c), (a, 0, c))
    chain = lambda o: [(-150 + o, NZ), (-150 + o, -82 - o), (128 + o, -82 - o), (128 + o, 112 - o), (EX, 112 - o)]; prof = [(.5, 0), (.15, -.15), (0, -.5), (0, -3.6), (.4, -4), (4, -4)]
    for (o, y), (q, u) in zip(prof, prof[1:]):
        a, b = chain(o), chain(q)
        for k in range(4): face((*b[k][:1], u, b[k][1]), (b[k + 1][0], u, b[k + 1][1]), (a[k + 1][0], y, a[k + 1][1]), (a[k][0], y, a[k][1]))
    for a, b in (((x0, z0), (x0, z1)), ((x0, z1), (x1, z1)), ((x1, z1), (x1, z0)), ((x1, z0), (x0, z0))): face((a[0], 0, a[1]), (b[0], 0, b[1]), (b[0], -3, b[1]), (a[0], -3, a[1]))
    A('marble', Geo(v, f))
    # The island's top is sawn end blocks; tone wanders a little so that the pattern does not repeat
    X, Z = np.linspace(-113.4, 61.4, 13), np.linspace(-29.4, 67.4, 8); V = [(x, IY, z) for z in Z for x in X]; F = [(j * 13 + i + 13, j * 13 + i + 14, j * 13 + i + 1, j * 13 + i) for j in range(7) for i in range(12)]
    g = Geo(V, F); g.uv = np.array([(V[i][0] / 24.64 + .3, V[i][2] / 24.64) for q in F for i in q]); A('endgrain', g, np.array([lin('#f3dfc4') * rng.uniform(.82, 1.08) for _ in V]), 1.6)
    A('walnut', box(176, 5.4, 98, .5).at(-26, IY - 5.44, 19), '#e0bd98', .5)


def cupboards(rng):
    R = lambda m, g, t='#ffffff', w=.8: geo.add('room', m, g, t, w)
    def door(at, u, y, w, h, col, knob=1, drawer=False):
        """Shaker front facing +z at (u, y) of its run; at() places it in the room."""
        R('satin', at(quad(w - .6, h - .6).at(u, y + .3, .6)), col); R('satin', at(frame(w - .6, h - .6, [(0, 0), (0, 1.6), (.25, 1.9), (5, 1.9), (5.3, 1.6), (5.6, .62)]).at(u, y + h / 2, 0)), col)
        if drawer: R('chrome', at(tube([(-6, 0, 0), (-6, 0, 2.4), (6, 0, 2.4), (6, 0, 0)], .5, 6).at(u, y + h / 2, 1.9)), BRASS, .4)
        elif knob: R('chrome', at(lathe([(.6, 0), (.6, 1.2), (1.5, 2), (1.3, 3), (0, 3.2)], 12).at(0, 0, 0, rx=PI / 2).at(u + knob * (w / 2 - 3.4), y + h * (.86 if y < 0 else .14), 1.8)), BRASS, .4)
    def low(at, length, plan):
        R('satin', at(quad(length, 74).at(0, -78, 0)), NAVY); R('satin', at(quad(length, 14).at(0, FLOOR, -6)), '#22323a', .3); u = -length / 2
        for w, kind in plan:
            c = u + w / 2; u += w
            if kind == 'd': door(at, c, -78, w, 56, NAVY, rng.choice([-1, 1])); door(at, c, -21, w, 16, NAVY, 0, True)
            elif kind == '3': [door(at, c, y, w, h, NAVY, 0, True) for y, h in ((-78, 28), (-49, 27), (-21, 16))]
            elif kind == 'oven':
                R('steel', at(box(w - 1, 12, 2, .4, 1).at(c, -17.5, 0)), '#e8e8e6'); R('gloss', at(box(w - 1, 56, 2.4, .6, 1).at(c, -76, 0)), '#15171a'); R('gloss', at(quad(w - 14, 30).at(c, -66, 2.5)), '#2a211b'); R('chrome', at(tube([(-w / 2 + 5, 0, 0), (-w / 2 + 5, 0, 4), (w / 2 - 5, 0, 4), (w / 2 - 5, 0, 0)], .8, 8).at(c, -25, 2)), '#e6e6e6')
                for k in range(5): R('chrome', at(lathe([(1.9, 0), (1.8, 1.8), (1.4, 2.2), (0, 2.3)], 16).at(0, 0, 0, rx=PI / 2).at(c - 20 + k * 10, -11.5, 2)), '#dcdcdc', .4)
            elif kind == 'wash': R('satin', at(box(w - 1, 72, 2, .8, 1).at(c, -77, 0)), WHITE); R('chrome', at(lathe([(17, 0), (17, 2), (14, 3), (13, 1.6)], 32).at(0, 0, 0, rx=PI / 2).at(c, -46, 2)), '#e8e8e8'); R('gloss', at(lathe([(13, 1.6), (9, 3), (0, 3.4)], 28).at(0, 0, 0, rx=PI / 2).at(c, -46, 2)), '#1d2730')
    low(lambda g: g.at(-11, 0, -86), 278, [(50, 'd'), (45, '3'), (52, 'd'), (58, 'oven'), (28, 'd'), (45, 'd')]); low(lambda g: g.at(0, 0, 0, ry=-PI / 2).at(132, 0, 14), 196, [(46, 'd'), (55, 'd'), (55, 'wash'), (40, '3')])
    R('satin', quad(76, 88).at(0, 0, 0, ry=PI * 0).at(168, -92, 109.6), NAVY); R('satin', quad(76, 88).at(0, 0, 0, ry=-PI / 2).at(-147.6, -92, -122), NAVY)
    # Wall cupboards either side of the hood, and the hood
    def wall(x0, x1, n):
        w = (x1 - x0) / n; at = lambda g: g.at((x0 + x1) / 2, 0, -126); R('satin', box(x1 - x0, 66, 33.6, .3, 1).at((x0 + x1) / 2, 54, NZ + 17), CREAM); [door(at, x0 + w * (i + .5) - (x0 + x1) / 2, 54, w, 66, CREAM, 1 if i % 2 == 0 else -1) for i in range(n)]
        R('satin', run(x1 - x0 + 3, [(0, 0), (1.2, .6), (1.6, 3), (4, 6), (4.4, 7.4), (0, 7.4)]).at((x0 + x1) / 2, 120, -126.4), CREAM)
    wall(-150, -34, 3); wall(50, 128, 2)
    R('brushed', box(64, 6, 46, .5, 1).at(6, 50, -137), '#eceae6'); g = lathe([(1, 0), (.42, 1)], 4).at(0, 0, 0, ry=PI / 4, s=1); g.v = g.v * (44, 26, 30) + (6, 56, -144); R('brushed', g, '#e4e2de'); R('brushed', box(27, 72, 20, .4, 1).at(6, 80, -149), '#e4e2de'); R('matte', rect(-20, 32, -154, -120, 49.9).at(0, 0, 0), '#3a3a3a', .2)
    # Island: painted panels, a shelf end full of pans towards the window side, two stools
    B = lambda m, g, t=CREAM, w=.7: R(m, g, t, w); B('satin', box(150, 68, 74, .4, 1).at(-37, FLOOR + 4, 19), '#dcd3bd'); B('satin', box(144, 6, 68, 0).at(-37, FLOOR, 19), '#22323a', .2)
    for s, z in ((0, 56.2), (PI, -18.2)):
        for i in range(3): B('satin', frame(46, 60, [(0, 0), (.3, .8), (4.4, .9), (4.8, .1)]).at(0, 0, 0, ry=s).at(-37 + (i - 1) * 49, -54, z), '#dcd3bd')
    for z in (-14, 52): B('satin', box(4, 70, 4, .3, 1).at(56, FLOOR, z), '#dcd3bd')
    for y in (-84, -58, -36): B('oak', box(20, 2, 70, .2, 1).at(48, y, 19), '#e6cfae')
    for z, y, r, h, c in ((0, -82, 11, 12, '#b5472f'), (26, -82, 13, 8, '#4f7d8c'), (-4, -56, 10, 9, '#d9a441'), (20, -56, 11, 7, '#f0ece2'), (42, -56, 8, 13, '#6f8f5e')): B('gloss', lathe([(0, 0), (r * .9, 0), (r, 1), (r, h), (r + .8, h + .5), (r - .6, h + .3), (r - .8, 1), (0, .8)], 24).at(48, y, z), c)
    for x, r in ((-72, .2), (-14, -.3)):
        q = lambda g: g.at(x, FLOOR, 92, ry=r); B('oak', q(lathe([(0, 0), (15, 0), (16.5, 1.4), (16, 3.4), (12, 2.8), (0, 2.6)], 26).at(0, 58)), '#e3c297')
        for a in range(4): t = PI / 4 + a * PI / 2; B('satin', q(tube([(math.cos(t) * 17, 0, math.sin(t) * 17), (math.cos(t) * 10, 58.4, math.sin(t) * 10)], [1.4, 1.8], 8)), NAVY)
        B('metal', q(tube([(math.cos(t) * 14.6, 20, math.sin(t) * 14.6) for t in np.linspace(0, 2 * PI, 21)[:-1]], .8, 6, True)), BRASS)


# ---------------------------------------------------------------- what the cars drive over
def course(L, rd, rng):
    T = lambda m, g, t='#ffffff', w=1.4: geo.add('track', m, g, t, w)
    # Masking tape marks the road on stone and wood, torn off in lengths by hand
    kinds = lambda *k: lambda i: rd.fr[i]['surf'] in k and not (170 - 8 < rd.P[i][0] and -88 < rd.P[i][2] < 1)
    for a, b in rows(rd, kinds('stone', 'wood')):
        if abs(rd.P[a][1] - 1.5) < .3: continue
        col = '#ecdcae' if rd.P[a][1] > -5 else '#3f7fb5'
        for sd in (-1, 1):
            s = a * rd.ds + .4
            while s < b * rd.ds - 2:
                e = min(s + rng.uniform(13, 27), b * rd.ds - .2); o, k = rng.uniform(-.12, .12), rng.uniform(-.008, .008); m = (s + e) / 2; d = lambda q, o=o, k=k, m=m: sd * (rd.W[int(q / rd.ds) % rd.n] - .55) + o + k * (q - m)
                T('matte', strip(rd, s, e, lambda q: d(q) - .42, lambda q: d(q) + .42, .025 + .008 * rng.random()), col); s = e - rng.uniform(-.7, .5)
        for s in np.arange(a * rd.ds + 5, b * rd.ds - 5, 11): T('matte', strip(rd, s, s + 3.4, -.25 + rng.uniform(-.06, .06), .25, .024), col, .8)
    # Bread board bridge with raised edges, and two food tins that hold up its lower end
    a, b = span(L, 'bridge'); sec = lambda hw: [(-hw - .75, -1.5), (-hw - .85, -1.3), (-hw - .85, .75), (-hw - .7, .95), (-hw - .25, .95), (-hw - .05, .75), (-hw + .1, 0), (0, 0), (hw - .1, 0), (hw + .05, .75), (hw + .25, .95), (hw + .7, .95), (hw + .85, .75), (hw + .85, -1.3), (hw + .75, -1.5)]
    T('walnut', sweep(rd, a, b, sec), '#d9c4a8')
    for s in (a + 14, b - 14):
        for d in (-1, 1): T('matte', lathe([(.5, 0), (0, .06)], 10).at(*rd.at(s, d * (rd.W[int(s)] - .9), 0)), '#5a3a20', .4)
    for x, z, y, c in ((-58, -25.4, IY, '#c0392b'), (-58, -25.4, IY + 7.45, '#3c7a57')):
        T('steel', cyl(4.1, 4.1, 7.4, 30, .2).at(x, y, z), '#dededc', .6); T('gloss', lathe([(4.14, .7), (4.14, 6.7)], 30).at(x, y, z), c, .7); T('matte', lathe([(4.17, 2.2), (4.17, 5.2)], 30).at(x, y, z), '#f1e6cc', .7)
    towel(rd, T, rng); hob(L, rd, T, rng); sink(L, rd, T, rng)


def towel(rd, T, rng):
    """Striped tea towel under the island's middle lane."""
    z0, z1, x0, x1 = 12.2, 31.6, -46.6, 4.6; X = np.linspace(x0, x1, 27); cut = [0, .5, 1.6, 2.2, 2.8, 3.4, 4.6, 14.8, 16, 16.6, 17.2, 17.8, 18.9, 19.4]; col = ['#f3ecdc', '#f3ecdc', '#b8372c', '#f3ecdc', '#b8372c', '#f3ecdc', '#f7f1e4', '#f3ecdc', '#b8372c', '#f3ecdc', '#b8372c', '#f3ecdc', '#f3ecdc']; ph = rng.uniform(0, 6, 3)
    def y(x, z): out = max(0, abs(z - 22) - 6.4); return IY + .13 + .16 * min(1, out / 2) * max(0, math.sin(x * .5 + z * .7 + ph[0]) + .4 * math.sin(x * 1.1 + ph[1]))
    for k, c in enumerate(col):
        a, b = z0 + cut[k], z0 + cut[k + 1]; w = lambda x, z: z + (.12 * math.sin(x * .3 + ph[2]) if abs(z - 22) > 9 else 0); v = [(x, y(x, z), w(x, z)) for z in (a, b) for x in X]; n = len(X); T('fabric', Geo(v, [(n + i, n + i + 1, i + 1, i) for i in range(n - 1)]), c)
    v = [(x, h, z) for x, z in ((x0, z1), (x1, z1), (x1, z0), (x0, z0)) for h in (IY, IY + .13)]; T('fabric', Geo(v, [(2 * i, 2 * ((i + 1) % 4), 2 * ((i + 1) % 4) + 1, 2 * i + 1) for i in range(4)]), '#e2d9c4', .5)
    T('fabric', tube([(x0 - .2 - math.sin(t) * 1.1, IY + .14, z0 + 1 + (1 - math.cos(t)) * .7) for t in np.linspace(0, PI, 9)], .12, 5), '#b8372c', .3)


def hob(L, rd, T, rng):
    g = box(68, .5, 53, .12, 2).at(7, -.39, -130.5); T('glass', g, '#111316', 1.6); T('steel', frame(69, 54, [(0, 0), (0, .16), (.5, .2), (.9, .12)]).at(0, 0, 0, rx=-PI / 2).at(7, 0, -130.5), '#cfd0d0', .6)
    for x, z, r, hot in ((-8, -115, 9.4, 0), (24, -115, 7.4, 1), (-7, -139, 11.6, 1), (22, -139, 9.4, 1)):
        for q, w in ((r, .22), (r * .62, .14)): T('satin', ring(q - w, q, 48).at(x, .125, z), '#c9cbcb' if not hot else '#c4553a', .5)
        for a in range(4): t = a * PI / 2 + PI / 4; T('satin', Geo([(x + math.cos(t + s) * q, .126, z + math.sin(t + s) * q) for q, s in ((r + .5, -.03), (r + 1.8, -.02), (r + 1.8, .02), (r + .5, .03))], [(3, 2, 1, 0)]), '#b9bbbb', .3)
    for i in range(6): T('satin', ring(.62, .82, 18).at(28 + i * 2.2 - 11, .125, -106.2), '#c9cbcb', .3)


def sink(L, rd, T, rng):
    x0, x1, z0, z1 = SINK; cx, cz = (x0 + x1) / 2, (z0 + z1) / 2; w, d = x1 - x0, z1 - z0
    # Basin: rounded rings from the rim down to the drain
    def loop(o, y, r=5):
        out = []
        for q, (sx, sz) in enumerate(((1, 1), (-1, 1), (-1, -1), (1, -1))):
            for k in range(5): a = (q + k / 4) * PI / 2; out.append((cx + sx * (w / 2 - o - r) + math.cos(a) * r, y, cz + sz * (d / 2 - o - r) + math.sin(a) * r))
        return out
    lv = [(-1.6, .10, 5), (-1.4, .2, 5), (0, .2, 5), (.5, -.3, 5), (.8, -16, 5), (3.5, -19, 4), (12, -19.6, 3), (19, -20, 2)]; v = [p for o, y, r in lv for p in loop(o, y, r)]; m = 20
    T('steel', Geo(v, [(i * m + k, i * m + m + k, i * m + m + (k + 1) % m, i * m + (k + 1) % m) for i in range(len(lv) - 1) for k in range(m)] + [tuple((len(lv) - 1) * m + k for k in range(m))[::-1]]), '#e2e3e3', 1)
    v = loop(.62, -8.5); X = np.array(v); T('water', Geo(v, [tuple(range(20))[::-1]]), '#5f8587', 1)
    for r in (1.2, 2.6, 4.2): T('water', lathe([(r + .25, 0), (r, .09), (r - .25, 0)], 26).at(187, -8.5, -26), '#86a9a8', .3)
    for x, z, r in ((151, -44, 2.4), (154, -46, 1.7), (149.5, -40, 1.8), (157, -47, 1.1), (190, -6, 2.1), (187, -4.6, 1.5), (191, -9.4, 1.3), (152, -7, 1.6), (150, -10, 1.1)):  # suds
        for _ in range(9): a, q = rng.uniform(0, 6.28), rng.uniform(0, r * 1.2); T('glass', ball(rng.uniform(.4, .9), 8, 5).at(x + math.cos(a) * q, -9, z + math.sin(a) * q), '#f4f7f7', .15)
    for x, z, rz, c in ((184, -40, -.95, '#f1eee6'), (187.5, -40.6, -1.02, '#7fa3b0'), (154, -20, .9, '#f1eee6')): T('gloss', lathe([(0, .1), (6, .1), (10.6, 1.6), (10.7, 1.9), (6, .5), (0, .4)], 34).at(0, 0, 0, rz=rz).at(x, -14 + 2, z), c, .6)
    T('gloss', lathe([(0, 0), (3, 0), (4, 1.4), (4.2, 7), (4, 7.1), (3.7, 1.8), (0, .8)], 24).at(0, 0, 0, rz=.5, rx=.3).at(184, -10.6, -13), '#c9573f', .6)
    # Roll-up drying rack across it: rods from edge to edge, a rail each side of the road
    a, b = span(L, 'rack')
    for i, z in enumerate(np.arange(z0 + .2, z1 + 1.4, 1.62)): T('chrome', rod((x0 - 3.4, .0, z), (x1 + 1.4, .0, z), .26, 6), '#e4e6e6', .5)
    for x in (x0 - 3.2, x1 + 1.2): T('rubber', box(1.2, .5, d + 4, .18, 1).at(x, -.02 + .02, cz + .6), '#34383a', .5)
    for sd in (-1, 1):
        pts = [rd.P[i] + rd.R[i] * sd * (rd.W[i] + .45) + (0, .75, 0) for i in range(a, b + 1, 4)]; T('chrome', tube(pts, .34, 8), '#e4e6e6')
        for i in range(a, b, 8): q = rd.P[i] + rd.R[i] * sd * (rd.W[i] + .45); T('chrome', rod(q + (0, -.2, 0), q + (0, .7, 0), .2, 6), '#e4e6e6', .3)
    # Draining board: pressed steel with grooves either side of the road
    T('steel', box(54, .3, 35, .12, 1).at(170, -.17, -68.4), '#e3e4e4', 1.5)
    for x in list(np.arange(145.5, 162.5, 2.4)) + list(np.arange(178, 195, 2.4)): T('steel', tube([(x, .1, -84), (x, .16, -80), (x, .16, -58), (x, .08, -53)], [.2, .34, .34, .2], 6), '#eceded', .5)
    for s, q in ((-1, 170 - 6.6), (1, 170 + 6.6)): T('matte', Geo([(q - .35, .16, -53), (q + .35, .16, -53), (q + .35, .16, -84), (q - .35, .16, -84)], [(0, 1, 2, 3)]), '#ecdcae', .6)
    # Tap
    T('chrome', lathe([(0, 0), (3.2, 0), (3.2, .5), (2, 1), (1.7, 9), (1.3, 10), (0, 10)], 24).at(200.4, 0, -26), '#eef0f0'); T('chrome', tube([(200.4, 9, -26)] + soft([(200.4, 23, -26), (199.4, 28.2, -26), (196.6, 31.2, -26), (193, 31.8, -26), (189.6, 29.8, -26), (187.6, 26, -26), (187, 22.4, -26)], 3), 1.12, 14), '#eef0f0'); T('chrome', cyl(1.4, 1.4, 1.6, 16).at(187, 21.9, -26), '#eef0f0', .4)
    for z in (-35, -17): T('chrome', lathe([(2.4, 0), (2.4, .5), (1.3, 1), (1.2, 5), (0, 5.4)], 18).at(200.4, 0, z), '#eef0f0', .5); [T('chrome', rod((200.4 - math.cos(t) * 3, 5, z - math.sin(t) * 3), (200.4 + math.cos(t) * 3, 5, z + math.sin(t) * 3), .5, 7), '#eef0f0', .4) for t in (.3, .3 + PI / 2)]
    T('water', lathe([(0, 0), (.34, .22), (.36, .5), (.16, .95), (0, 1.3)], 10).at(187, 17.4, -26), '#b9d3d6', .3); T('water', lathe([(0, 0), (.42, .1), (.3, .5), (0, .55)], 10).at(187, 21.9, -26), '#b9d3d6', .3)


# ---------------------------------------------------------------- things standing about
def on_stone(L, rd, rng):
    P = lambda m, g, t='#ffffff', w=1.0: geo.add('props', m, g, t, w); at = lambda x, z, y=0, **k: (lambda g: g.at(0, 0, 0, **k).at(x, y, z)); egg = lambda s=1: lathe([(math.sin(a) * 2.15 * (1 + .1 * math.cos(a)) * s if 0 < a < PI - 1e-6 else 0, (2.8 - math.cos(a) * 2.8) * s) for a in np.linspace(0, PI, 12)], 20)
    # Toaster, bread up
    q = at(-60, -150); P('steel', q(box(33, 17.4, 16, 3, 4).at(0, 1)), '#e9e9e7', 1.3); P('rubber', q(box(33.4, 2.4, 16.4, .8, 1)), '#1f2123')
    for z in (-3.2, 3.2):
        P('matte', q(rect(-13, 13, z - 1.35, z + 1.35, 18.44)), '#0d0c0c', .4)
        for x, h in ((-6.4, 5.2), (6.4, 4.6)): P('peel', q(slab([(-5.2, -4), (5.2, -4), (5.3, 2), (5.8, 3.4), (5, 5), (2.8, 5.6), (0, 5.2), (-2.8, 5.6), (-5, 5), (-5.8, 3.4), (-5.3, 2)], 1.5, .3).at(x, 14.4 + h, z)), '#b9773c')
    P('rubber', q(box(3.4, 1.4, 2, .4, 1).at(17.2, 12, 0)), '#1f2123'); P('chrome', q(lathe([(1.9, 0), (1.8, 1.2), (0, 1.4)], 18).at(0, 0, 0, rz=-PI / 2).at(16.4, 6, 0)), '#dadada')
    P('rubber', tube([(-76, 1.4, -154), (-84, .5, -157), (-92, 4, -159), (-94, 14, -159.4)], .4, 6), '#1f2123', .3)
    # Butter dish, open, and an egg waiting in its cup
    q = at(-98, -117, ry=.3); P('gloss', q(box(12.4, .9, 9, .4, 2)), '#e9eef0'); P('gloss', q(frame(12.4, 9, [(0, 0), (.1, .7), (.5, .8), (.9, .2)]).at(0, 0, 0, rx=-PI / 2).at(0, .8, 0)), '#3b6f94'); P('satin', q(box(7.6, 4, 4.6, .3, 2).at(-.6, .9, 0)), '#f2d469'); P('satin', q(box(1.1, 3.6, 4.4, .2, 1).at(4.4, .9, .2, rz=-.9)), '#f5da78'); P('metal', q(slab([(-.7, 0), (.7, 0), (.6, 6), (.8, 7), (.9, 13), (.3, 15), (-.5, 14), (-.6, 6)], .25, .06).at(0, 0, 0, rx=-PI / 2).at(4.6, 2.2, 7, rz=.12, ry=.4)), '#dfe1e4')
    P('gloss', lathe([(0, 0), (1.9, 0), (1.9, .2), (1.1, .7), (.8, 1.2), (1.8, 2), (2.2, 3.2), (2.15, 3.8), (1.9, 3.2)], 18).at(-85, 0, -117), '#d9a441'); P('satin', egg(.86).at(-85, 1.5, -117), '#d8a67c')
    # Crock of spoons, ice bucket with its tray tipped out
    q = at(-138, -146); P('gloss', q(lathe([(0, 0), (6.6, 0), (7.6, 1), (8.2, 6), (7.9, 13), (7.2, 15), (7.6, 16), (7, 16), (6.6, 14), (0, 13)], 30)), grad(lathe([(0, 0), (6.6, 0), (7.6, 1), (8.2, 6), (7.9, 13), (7.2, 15), (7.6, 16), (7, 16), (6.6, 14), (0, 13)], 30), lambda x, y, z: lin('#d9cdb4') if y > 5.5 else lin('#7d5a3e')))
    for a, l, c, e in ((.2, 27, '#d9ab78', 'spoon'), (1.5, 25, '#b57e4e', 'spat'), (2.7, 28, '#e2bd8c', 'spoon'), (3.9, 24, '#c0392b', 'spat'), (5.2, 26, '#dfe1e4', 'whisk')):
        k = lambda g: q(g.at(0, 0, 0, rz=-.17).at(0, 6, 0, ry=a)); P('metal' if e == 'whisk' else 'oak', k(rod((0, 0, 0), (0, l - 6, 0), .5, 8)), c, .6)
        if e == 'spoon': g = ball(2.4, 14, 8); g.v = (g.v - (0, 2.4, 0)) * (1, 1.4, .35); P('oak', k(g.at(0, l - 4, 0)), c)
        elif e == 'spat': P('oak', k(box(4, 8, .7, .3, 1).at(0, l - 8, 0)), c)
        else: [P('metal', k(tube([(0, l - 7, 0), (2.4 * math.cos(t), l - 2, 2.4 * math.sin(t)), (2 * math.cos(t), l + 1.6, 2 * math.sin(t)), (0, l + 3, 0)], .12, 4)), c, .3) for t in np.arange(0, 2 * PI, PI / 4)]
    ice = lambda g, s=1.0: P('glass', g, ['#d6eaf0', '#e6f2f5', '#c6dfe8'][rng.integers(3)], .5 * s)
    P('steel', lathe([(0, 0), (5, 0), (5.2, .4), (6.2, 12.4), (6.5, 12.8), (6, 12.7), (5.6, 10), (0, 9.6)], 32).at(-139, 0, -96), '#dfe0e0'); [ice(box(2.4, 2.4, 2.4, .5, 2).at(0, 0, 0, rx=rng.uniform(0, 1), rz=rng.uniform(0, 1)).at(-139 + rng.uniform(-3, 3), 9.4 + rng.uniform(0, 2), -96 + rng.uniform(-3, 3), ry=0)) for _ in range(9)]
    q = at(-136, -121, ry=1.3); P('satin', q(box(15, 2.4, 6.4, .5, 1)), '#3e8fc4'); [P('gloss', q(rect(-7 + i * 2.35, -5 + i * 2.35, z, z + 2.4, 2.42)), '#a9cfe2', .4) for i in range(6) for z in (-2.8, .4)]
    for x, z in ((-128, -127), (-126.8, -112), (-129.6, -108), (-127.4, -131.4), (-108.6, -120), (-107, -122.8), (180, -62), (178.6, -70), (181.2, -74.6), (160.4, -58), (184, -66), (159, -75)): ice(box(2.4, 2.2, 2.4, .5, 2).at(x, .02, z, ry=rng.uniform(0, 3)))
    # Pots on the hob
    def pot(x, z, r, h, c, lid):
        q = at(x, z, .12); P('gloss', q(lathe([(0, 0), (r - .5, 0), (r, .6), (r, h - .6), (r + .45, h), (r - .3, h), (r - .4, 1), (0, .8)], 40)), c)
        if lid: P('gloss', q(lathe([(r + .2, h), (r * .8, h + 1.4), (r * .4, h + 2.2), (0, h + 2.4)], 36)), c); P('chrome', q(lathe([(.8, 0), (.7, 1), (1.7, 1.8), (1.6, 2.8), (0, 3)], 16).at(0, h + 2.3)), BRASS)
        else: P('peel', q(lathe([(r - .35, h - 2.4), (0, h - 2.2)], 32)), '#b8401c'); [P('gloss', q(ball(rng.uniform(.4, .8), 8, 5, .5).at(rng.uniform(-4, 4), h - 2.4, rng.uniform(-4, 4))), '#d46a35', .3) for _ in range(10)]
    pot(-7, -139, 11, 12.6, '#b23a2a', True); pot(22, -139, 9, 9, '#e7e2d4', False)
    for s in (-1, 1): P('gloss', tube([(-7 + s * 10.8, 9.4, -141.6), (-7 + s * 13.4, 10, -141), (-7 + s * 13.4, 10, -137), (-7 + s * 10.8, 9.4, -136.4)], .8, 8), '#b23a2a', .5)
    P('oak', tube([(28, 7.4, -146), (32, 8.4, -151), (36, 9, -156)], [.9, 1.1, 1.3], 10), '#a9764a', .6)
    # Salt mill, spice jar, oil and vinegar
    mill = lathe([(0, 0), (3, 0), (3.2, .5), (2.4, 2.4), (2.1, 5), (2.8, 7.4), (2.9, 8.4), (1.4, 9), (2.3, 9.8), (2.4, 11), (1.5, 12), (.6, 12.2), (.7, 13), (0, 13.2)], 24); P('walnut', mill.at(-32, 0, -92), '#d9a87a')
    def jar(x, z, r, h, fill, lid, m='peel', y=0): P(m, lathe([(0, 0), (r - .4, 0), (r, .5), (r, h * .74), (r * .8, h * .82), (r * .8, h * .84)], 26).at(x, y, z), fill); P('gloss', cyl(r * .88, r * .88, h * .17, 26, .2).at(x, y + h * .83, z), lid)
    jar(48, -97, 3.3, 9.5, '#b5471f', '#23282b'); P('matte', lathe([(3.34, 1.8), (3.34, 5.4)], 26).at(48, 0, -97), '#efe5cc')
    for x, z, c, s in ((44, -139, '#8f8f1f', '#2a2a22'), (55, -146, '#5a1c17', '#a8773f')): P('glass', lathe([(0, 0), (3.8, 0), (4.1, .6), (4.1, 11), (3.6, 13.6), (1.5, 16.4), (1.35, 20.4), (1.6, 20.6), (1.6, 21.4), (0, 21.4)], 26).at(x, 0, z), c); P('matte', cyl(1.1, 1, 2, 12).at(x, 21, z), s, .4); P('matte', lathe([(4.14, 3), (4.14, 9)], 26).at(x, 0, z), '#efe5cc')
    # Flour bag, split down its side
    q = at(77, -132, ry=-.25); bag = cushion(13, 22, 9.4, 1.0, 12, 1.6); top = bag.v[:, 1] > 15; bag.v[top, 2] *= 1 - (bag.v[top, 1] - 15) / 9.5; bag.v[:, 0] += np.sin(bag.v[:, 1] * .9 + bag.v[:, 2] * .5) * .2; P('matte', q(bag), '#c9a878', 1.3); fr = bag.v[bag.v[:, 2] > 1.5]; hug = lambda x, y: (lambda d: float((fr[:, 2] / d).sum() / (1 / d).sum()))(((fr[:, 0] - x) ** 2 + (fr[:, 1] - y) ** 2 + .02) ** 3); P('art_flourbag', q(sheet(10, 12.6, 6, 8, lambda x, y, z: (x, y + 2.4, hug(x, y + 2.4) + .3))), '#ffffff', 1.6)
    P('matte', q(box(13.4, 2.4, 1.5, .4, 1).at(0, 21.4, 0, rz=.05)), '#bd9a68'); P('matte', q(slab([(-1.8, 0), (2.2, 0), (2.6, 2.6), (1.1, 5.6), (1.7, 8.2), (.2, 9.8), (-.6, 6.6), (-1.7, 4.2)], .3, 0).at(5.0, .2, 4.95)), '#fbf6ea')
    for x, z, r, h, s in ((79, -124.8, 6.4, 3.6, 3), (84.4, -122.4, 4.4, 1.5, 4), (72.4, -123, 3.8, 1.1, 5), (96, -121.6, 4, .6, 6), (90, -134.4, 4.6, .9, 7), (67, -124, 2.2, .35, 9), (104, -118.6, 2.2, .3, 10)): P('matte', mound(r, h, s).at(x, 0, z), '#fbf6ea')
    for _ in range(170): a, r = rng.uniform(0, 6.28), abs(rng.normal(0, 13)) + 3; x, z = 82 + math.cos(a) * r * 1.5, -122 + math.sin(a) * r * .8; P('matte', lathe([(rng.uniform(.06, .3), 0), (0, .05)], 6).at(x, .01, z), '#f4eee0', .15) if z < -116 and z > -150 else None
    d = np.array([14, 0, 6]) / math.hypot(14, 6); c = np.array([100, 0, -127.]); r = lathe([(0, -13.4), (.8, -13.3), (1.1, -12), (1.2, -10), (.8, -8.2), (.8, -7.8), (2.4, -7.7), (2.55, -7.2), (2.55, 7.2), (2.4, 7.7), (.8, 7.8), (.8, 8.2), (1.2, 10), (1.1, 12), (.8, 13.3), (0, 13.4)], 24).at(0, 0, 0, rz=PI / 2, ry=0).at(0, 0, 0, ry=-math.atan2(6, 14)); P('oak', r.at(c[0], 2.56, c[2]), grad(r, lambda x, y, z: mix('#d9ab78', '#fbf6ea', .75 if y < -.6 or abs(math.sin(x * .9)) > .93 else .12)), 1.3)
    # Batter in a bowl, eggs beside it
    q = at(66, -91); P('gloss', q(lathe([(0, 0), (3.6, 0), (3.8, .6), (6.2, 3), (7.4, 6.4), (7.6, 7), (7.1, 6.9), (5.8, 3.6), (4.8, 2.9)], 40)), '#e8dcc0'); P('gloss', q(lathe([(7.66, 5.2), (7.72, 6)], 40).at(0, .1)), '#3b6f94', .5); P('gloss', q(lathe([(6.2, 4.4), (0, 4.6)], 36)), '#f0d79a'); P('metal', q(tube([(-1, 4.6, 0), (3, 7.6, 1), (8.6, 11.4, 2.4), (11.6, 13.4, 3.2)], [.3, .3, .5, .55], 8)), '#dfe1e4')
    for x, z, r in ((84, -90, .4), (89, -90, -.5)): P('satin', egg().at(0, 0, 0, rz=1.45).at(x + 2.6, 1.78, z, ry=r), '#d8a67c' if r > 0 else '#ecd2b2')
    # Kettle on its base
    q = at(141, -137, ry=2.2); k = lathe([(0, .6), (9.4, .6)] + soft([(10.2, 1.1), (10.6, 2.6), (10.2, 6), (8.8, 11), (6.8, 14.8), (5.6, 16.2)], 2), 40); P('gloss', q(k), '#f0ead9', 1.3); P('gloss', q(lathe([(5.8, 16), (5.5, 17), (3, 18.2), (0, 18.6)], 36)), '#f0ead9'); P('gloss', q(ball(1.3, 14, 8).at(0, 18.4)), '#23282b', .5); P('rubber', q(cyl(10.2, 10.4, .8, 36)), '#23282b', .5); P('chrome', q(lathe([(5.9, 15.7), (6.1, 16.2), (5.7, 16.6)], 36)), '#dcdcdc', .4)
    P('gloss', q(tube([(8.4, 7, 0), (11.4, 9.4, 0), (13, 12.6, 0), (14.6, 14.2, 0)], [2.2, 1.7, 1.3, 1.1], 14)), '#f0ead9'); P('walnut', q(tube([(-7, 14.6, 0), (-7.6, 20, 0), (-4, 23.4, 0), (2, 24, 0), (6.4, 21.6, 0), (6.6, 15.6, 0)], [.6, .9, 1.1, 1.1, .9, .6], 10)), '#c08a5a')
    # Tea tin, coffee and pasta jars, mug, glass, washing-up liquid
    P('gloss', cyl(6, 6, 15, 36, .3).at(168, 0, -138), '#3f6f5c'); P('gloss', lathe([(6.2, 15), (6.2, 17), (5.6, 17.6), (1.2, 17.8), (1.2, 18.4), (0, 18.6)], 36).at(168, 0, -138), '#3f6f5c'); [P('metal', lathe([(6.04, y), (6.08, y + .3), (6.04, y + .6)], 36).at(168, 0, -138), BRASS, .5) for y in (2.4, 12)]
    def tall(x, z, tint): g = lathe([(0, 0), (6.2, 0), (6.5, .6), (6.5, 20), (5.8, 21.6), (5.8, 22)], 40); P('glass', g.at(x, 0, z), grad(g, tint)); P('oak', cyl(6.1, 6.3, 3.4, 30, .4).at(x, 22, z), '#d9ab78')
    tall(186, -128, lambda x, y, z: lin('#e9c67a') * (.72 + .3 * (int((math.atan2(z, x) + PI) * 6.366) % 2)) if y < 19 else lin('#cfd8d6')); tall(184, -146, lambda x, y, z: lin('#3a2115') if y < 16 else lin('#cfd8d6'))
    def mug(x, z, c, r, y=0, s=1): q = lambda g: g.at(x, y, z, ry=r, s=s); P('gloss', q(lathe([(0, 0), (3.6, 0), (4.1, .5), (4.3, 9), (4.1, 9.3), (3.9, 9), (3.8, 7.6)], 32)), c); P('gloss', q(lathe([(3.8, 7.6), (0, 7.7)], 28)), '#4a2a18'); P('gloss', q(tube([(4.1, 7.8, 0), (6.4, 7.6, 0), (7, 5, 0), (6, 2.4, 0), (4.1, 2, 0)], .62, 8)), c, .6)
    mug(196, -110, '#d9a441', 2.4, 0, 1.06)
    P('gloss', lathe([(0, 0), (2.8, 0), (3, .4), (3.5, 10.6), (3.62, 10.8), (3.55, 11.05), (3.35, 10.9), (3, 5), (0, 4.8)], 32).at(140, 0, -88), '#f3efe4'); [P('gloss', lathe([(3 + (y - .4) * .049 + .05, y), (3 + (y - .4) * .049 + .09, y + h)], 32).at(140, 0, -88), '#b8372c', .5) for y, h in ((7.2, 1.5), (9.4, .5))]; P('metal', tube([(140.6, 5.4, -88), (142.8, 11, -89), (143.8, 14.6, -89.6)], [.25, .25, .5], 7), '#dfe1e4', .4); P('gloss', lathe([(0, 0), (2.7, 0), (2.9, .5), (2.9, 9), (2.2, 11), (1.2, 12), (1.2, 13), (.9, 13.2), (.8, 14.8), (0, 15)], 24).at(199, 0, -58), '#7fb53a'); P('fabric', box(7, 2.6, 4.4, .5, 2).at(199, .02, -68, ry=.2), '#e9c838', .5); P('wool', box(7, .8, 4.4, .2, 1).at(199, 2.6, -68, ry=.2), '#3f7a45', .4)
    # Fruit bowl, lemon, herb pot, cake, milk, apple
    q = at(140, 10); P('gloss', q(lathe([(0, 0), (4, 0), (4.2, .8), (7, 3), (8.4, 6), (8.6, 6.4), (8, 6.4), (6.4, 3.6), (0, 2)], 40)), '#4f86a0')
    for a, r, y, c, m in ((0, 4.2, 2.8, '#e8791a', 'peel'), (2.1, 4.2, 2.8, '#c0281c', 'gloss'), (4.2, 4.2, 2.8, '#e8791a', 'peel'), (1, .8, 6.2, '#86a52f', 'gloss')): P(m, q(ball(3.5, 20, 12, .95).at(math.cos(a) * r, y, math.sin(a) * r)), c)
    lem = ball(3.4, 22, 14); lem.v = (lem.v - (0, 3.4, 0)) * (1.3, 1, 1); n = np.abs(lem.v[:, 0]) > 4; lem.v[n, 1:] *= .75; P('peel', lem.at(166, 3.4, 36, ry=.6), '#f0c51c')
    q = at(193, 20); P('peel', q(lathe([(0, 0), (6, 0), (7.6, 10), (8.4, 10), (8.6, 13), (7.8, 13), (7.4, 11.6), (0, 11.4)], 32)), '#b9653f')
    for i in range(46):
        a, r, h = i * 2.4, rng.uniform(1, 6.6), rng.uniform(16, 27); e = (math.cos(a) * r * 1.1, h, math.sin(a) * r * 1.1); P('satin', q(tube([(e[0] * .3, 11, e[2] * .3), e], .16, 4)), '#5b7d3a', .15); [P('satin', q(leaf(rng.uniform(3.4, 5), 3.2, .9, .2).at(0, 0, 0, rx=1.0).at(*e, ry=a + b)), ['#4a8a35', '#5a9a3e', '#3f7a2f'][i % 3], .25) for b in (0, PI)]
    q = at(166, 80); P('gloss', q(lathe([(0, 0), (4.6, 0), (4.6, .5), (1.4, 1.6), (1.2, 4), (2, 4.8), (10, 5), (10.4, 5.6), (10, 5.6), (0, 5.4)], 44)), '#eef0ea'); cake = lathe([(0, 0), (7.4, 0), (7.6, .5), (7.6, 2.1), (7.4, 2.3), (7.7, 2.6), (7.6, 4.4), (7, 5), (0, 5.2)], 44); P('peel', q(cake.at(0, 5.5)), grad(cake, lambda x, y, z: lin('#f3dfe0') if y > 4.2 else lin('#c23a3f') if 2 < y < 2.7 else lin('#d9a05a')))
    for i in range(8): a = i * PI / 4; P('gloss', q(ball(.95, 12, 8).at(math.cos(a) * 5.4, 10.5, math.sin(a) * 5.4)), '#b81f26', .5)
    P('glass', lathe([(0, 0), (4.6, 0), (5, .6), (5, 11), (4.2, 14), (2.4, 17), (2.3, 19.6), (2.7, 20), (2.7, 20.8), (0, 20.9)], 32).at(181, 0, 37), '#f2f1ea'); P('metal', lathe([(2.85, 0), (2.8, 1), (2, 1.3), (0, 1.3)], 20).at(181, 20, 37), '#b7392c')
    ap = lathe([(0, .75), (.8, .45), (1.7, 0), (2.8, .5), (3.7, 2.2), (4, 4.2), (3.9, 5.4), (3.2, 6.6), (1.9, 6.9), (.9, 6.4), (0, 5.8)], 24); P('gloss', ap.at(172, 0, 29), grad(ap, lambda x, y, z: mix('#8fae34', '#c94a2a', .5 + .5 * math.sin(math.atan2(z, x) + 1)))); P('matte', tube([(172, 5.8, 29), (172.3, 7.8, 29.2)], .17, 6), '#5a3a1e', .3)


def on_island(L, rd, rng):
    P = lambda m, g, t='#ffffff', w=1.0: geo.add('props', m, g, t, w); at = lambda x, z, **k: (lambda g: g.at(0, 0, 0, **k).at(x, IY, z))
    # Sugar bowl in the first hairpin, two buns, a milk jug on its side
    q = at(-74, 38, ry=.4); P('gloss', q(lathe([(0, 0), (4, 0), (4.4, .6), (6.3, 3), (6.4, 5.4), (5.2, 7.4), (5.4, 7.8), (4.8, 7.7), (4.7, 6.6)], 36)), '#5d8fa3'); P('matte', q(lathe([(4.8, 6.4), (3, 7.8), (0, 8.6)], 24)), '#fbf8f0')
    for s in (0, PI): P('gloss', q(tube([(6, 5.8, 0), (8.4, 6, 0), (8.6, 4, 0), (6.4, 3, 0)], .5, 8).at(0, 0, 0, ry=s)), '#5d8fa3', .5)
    for x, c in ((-46, '#e9a0ae'), (-32, '#f6efdf')): q = at(x, 38); e = lathe([(0, 0), (2.7, 0), (3.9, 3.2), (3.7, 3.2)], 56); e.v[:, [0, 2]] *= 1 + .035 * np.where(np.arange(len(e.v)) % 2, 1, -1)[:, None]; P('matte', q(e), '#c75a3a'); ic = lathe(soft([(3.6, 2.9), (4.25, 3.4), (3.9, 4.05), (3.3, 4.2), (3.4, 4.7), (2.9, 5.15), (2.2, 5.25), (2.2, 5.7), (1.5, 6.1), (.6, 6.35), (0, 6.4)], 3), 28); P('satin', q(ic), c); P('gloss', q(ball(.8, 12, 8).at(0, 6)), '#b81f26', .5)
    g = lathe([(0, 0), (4, 0), (4.4, .6), (5, 4), (4.4, 8), (3.6, 10), (4.3, 12.6), (3.9, 12.6), (3.2, 10), (0, 9.6)], 34); P('gloss', g.at(0, 0, 0, rz=PI / 2 + .1, ry=-(PI / 2 + .29)).at(-12, IY + 4.6, 42.5), '#eef0ea'); P('gloss', splat(4, .16, 8, .5, 34).at(-9.6, IY, 32.6, ry=.4), '#fdfbf4')
    # Jam, cereal bowl, bottle, teapot, onion, pepper mill, candle, tomatoes, egg timer
    q = at(14, 38, ry=.5); P('glass', q(lathe([(0, 0), (4.4, 0), (4.9, .6), (4.9, 7.4), (4.2, 8.6)], 32)), '#7d1420'); P('fabric', q(lathe([(5.6, 7.7), (4.6, 8.6), (4.6, 10), (4.2, 10.4), (0, 10.6)], 28)), '#c8423a'); P('art_jam', q(sheet(6.4, 4.6, 8, 1, lambda x, y, z: (4.94 * math.sin(x / 4.94), y, 4.94 * math.cos(x / 4.94))).at(0, 1.6, 0)), '#ffffff', 1.4)
    q = at(28, 5); P('gloss', q(lathe([(0, 0), (3.2, 0), (3.4, .6), (5.4, 3), (6.2, 6.4), (5.8, 6.4), (5, 3.6)], 38)), '#d9a441'); P('gloss', q(lathe([(5.4, 4.8), (0, 4.9)], 30)), '#fbf8f0'); rg = lathe([(.4, .3), (.55, .05), (.85, .05), (1, .3), (.85, .55), (.55, .55), (.4, .3)], 9)
    for i in range(16): a, r = i * 2.4, math.sqrt(i / 16) * 4.4; P('peel', q(rg.at(math.cos(a) * r, 4.7, math.sin(a) * r, rx=rng.uniform(-.3, .3))), ['#d9982f', '#c94f35', '#e0b04f'][i % 3], .4)
    P('metal', q(tube([(1, 4.8, 1), (4, 7, 3), (8.6, 9.8, 6)], [.5, .25, .4], 7)), '#dfe1e4', .6)
    P('gloss', lathe([(0, 0), (3.6, 0), (4, .6), (4, 13), (3, 16), (1.4, 18), (1.3, 21), (1.7, 21.3), (1.7, 22.6), (0, 22.8)], 26).at(-100, IY, 58), '#a5281b'); P('matte', lathe([(4.05, 4), (4.05, 11)], 26).at(-100, IY, 58), '#f1e6cc')
    q = at(-104, 10, ry=-.5); P('gloss', q(lathe([(0, 0), (4.4, 0), (5, .8), (7.2, 4), (7.3, 6.6), (5.6, 10), (3.6, 11)], 40)), '#a9c0a4'); P('gloss', q(lathe([(3.9, 10.8), (3.4, 11.8), (1, 12.4), (.8, 13), (1.2, 13.8), (0, 14.3)], 28)), '#a9c0a4'); P('gloss', q(tube([(6, 4, 0), (9, 5.4, 0), (10, 8.6, 0), (11.6, 10, 0)], [1.6, 1.2, .9, .8], 12)), '#a9c0a4'); P('gloss', q(tube([(-5.6, 9.4, 0), (-9.6, 9.6, 0), (-10.4, 6, 0), (-6.8, 3.4, 0)], .7, 9)), '#a9c0a4')
    on = ball(5.6, 26, 16, .84); top = on.v[:, 1] > 8.3; on.v[top, 1] += (on.v[top, 1] - 8.3) * 1.7; P('satin', on.at(-90, IY, -8), grad(on, lambda x, y, z: lin('#b5692c') * (.85 + .25 * math.sin(math.atan2(z, x) * 13))))
    P('walnut', lathe([(0, 0), (3.3, 0), (3.5, .5), (2.6, 2.4), (2.2, 5), (2.9, 7.4), (3, 8.4), (1.5, 9), (2.4, 9.8), (2.5, 11), (1.5, 12), (0, 12.2)], 24).at(54, IY, 34), '#6d4630'); P('chrome', ball(.7, 10, 7).at(54, IY + 12, 34), '#dcdcdc', .4)
    P('gloss', lathe([(0, 0), (4.2, 0), (4.4, .5), (4, 1.2), (1.6, 1.6), (1.6, 2.4), (0, 2.4)], 28).at(54, IY, -20), '#3b6f94'); P('satin', cyl(1.3, 1.25, 9, 16, .3).at(54, IY + 2, -20), '#f5ecd2'); P('matte', rod((54, IY + 10.9, -20), (54.1, IY + 11.8, -20), .12, 5), '#22201d', .2)
    for x, z, s in ((-24, 6, 1), (-17.6, 8.6, .72)): P('gloss', ball(4.1 * s, 24, 14, .86).at(x, IY, z), '#c32a1c'); P('matte', slab([(0, 2.2), (.4, .4), (2.2, 0), (.4, -.4), (0, -2.2), (-.4, -.4), (-2.2, 0), (-.4, .4)], .16, 0).at(0, 0, 0, rx=-PI / 2, s=s).at(x, IY + 7.1 * s, z), '#4f7a35', .5)
    P('gloss', lathe([(0, 0), (2.6, 0), (3, .5), (2.9, 1.7), (2.6, 2.1), (1.9, 4.2), (.8, 5), (0, 5.1)], 24).at(4, IY, 5), '#f3c21c'); P('satin', lathe([(3.02, 1.6), (3.02, 1.9)], 24).at(4, IY, 5), '#22242b', .4)


def landing(rng):
    """What the ramp after the jump stands on, PROP in kitchen.ts: a stool like the other two, a stock pot upside down on it, two cookery books on top."""
    x, z, seat = 93, 54, FLOOR + 61.4; P = lambda m, g, t='#ffffff', w=.9, r=0: geo.add('props', m, g.at(0, 0, 0, ry=r).at(x, 0, z), t, w)
    P('oak', lathe([(0, 0), (15, 0), (16.5, 1.4), (16, 3.4), (12, 2.8), (0, 2.6)], 40).at(0, FLOOR + 58), '#e3c297')
    for a in range(4): t = PI / 4 + a * PI / 2; P('satin', tube([(math.cos(t) * 17, FLOOR, math.sin(t) * 17), (math.cos(t) * 10, FLOOR + 58.4, math.sin(t) * 10)], [1.4, 1.8], 10), NAVY, .6)
    P('metal', tube([(math.cos(t) * 14.6, FLOOR + 20, math.sin(t) * 14.6) for t in np.linspace(0, 2 * PI, 33)[:-1]], .8, 7, True), BRASS, .4)
    # Enamel pot: the rim below, the scorched bottom on top
    pot = lathe([(12, .3), (12.5, 0), (13.1, .2), (13.1, .7), (12.5, 1)] + [(12.5, 1.2), (12.5, 16)] + soft([(12.4, 16.9), (11.8, 17.7), (11, 18)], 2) + [(10.2, 18), (10, 17.8), (0, 17.8)], 48)
    P('gloss', pot.at(0, seat), grad(pot, lambda a, y, b: lin('#23303a') if y < 1.05 else lin('#8d8577') if y > 17.6 and math.hypot(a, b) < 11.5 else lin('#c9573f')), 1.1)
    for s in (0, PI): P('gloss', tube(soft([(12.3, 5.2, -4.4), (14.4, 5, -4), (15.6, 4.8, -2), (15.6, 4.8, 2), (14.4, 5, 4), (12.3, 5.2, 4.4)], 2), .75, 8).at(0, seat), '#23303a', .4, s - .9)
    y = seat + 18
    for w, h, d, r, c in ((24.4, 2.5, 17.4, .05, '#3f6f5c'), (23.4, 1.9, 16.8, -.07, '#e6d3a4')):
        P('card', box(w - .9, h - .5, d - .9, .05, 1).at(-.2, y + .25), '#f3ead6', .8, r)
        for k in (0, h - .3): P('fabric', box(w, .3, d, .1, 1).at(0, y + k), c, .9, r)
        P('fabric', box(w, h, .5, .22, 2).at(0, y, d / 2 - .1), c, .8, r); P('satin', box(w * .5, h * .4, .06, 0).at(0, y + h * .3, d / 2 + .17), '#f1e6cc' if c[1] == '3' else '#8c2f22', .5, r); y += h


# ---------------------------------------------------------------- the room
def shell(L, rng):
    R = lambda m, g, t='#ffffff', w=.8: geo.add('room', m, g, t, w); S = {'n': (0, 0, NZ, 0), 's': (0, 0, SZ, PI), 'w': (WX, 0, 0, PI / 2), 'e': (EX, 0, 0, -PI / 2)}
    def on(sd, g, u=0, y=0, out=0, **k): x, _, z, r = S[sd]; return g.at(u, y, out, **k).at(x, 0, z, ry=r)
    # Checked floor, one quad a tile on a darker bed
    R('matte', rect(WX, EX, NZ, SZ, FLOOR - .1), '#6b675c', .3); q, cols = 31.2, ('#e8dec4', '#7f9a86')
    for c in (0, 1):
        v, f, k = [], [], []
        for i in range(15):
            for j in range(13):
                if (i + j) % 2 != c: continue
                x, z = WX + i * q, NZ + j * q; n = len(v); v += [(x + .2, FLOOR, z + q - .2), (x + q - .2, FLOOR, z + q - .2), (x + q - .2, FLOOR, z + .2), (x + .2, FLOOR, z + .2)]; f.append((n, n + 1, n + 2, n + 3)); k += [lin(cols[c]) * rng.uniform(.92, 1.05)] * 4
        R('lino', Geo(v, f), np.array(k))
    R('plaster', quad(EX - WX, SZ - NZ).at(0, 0, 0, rx=PI / 2).at((EX + WX) / 2, CEIL, NZ), '#f6f1e6', .3); mid = (EX + WX) / 2
    R('plaster', on('n', quad(EX - WX, CEIL - FLOOR), mid, FLOOR), WALL, .5); R('plaster', on('s', quad(EX - WX, CEIL - FLOOR), -mid, FLOOR), WALL, .6); R('plaster', on('w', quad(SZ - NZ, CEIL - FLOOR), -(SZ + NZ) / 2, FLOOR), WALL, .6)
    # Window wall pieced round its openings; local u is world z
    wins = sorted((w['z0'], w['z1'], w['y0'], w['y1']) for w in L['windows']); edge = [NZ] + [e for w in wins for e in w[:2]] + [SZ]
    for a, b in zip(edges := edge[::2], edge[1::2]): R('plaster', on('e', quad(b - a, CEIL - FLOOR), (a + b) / 2, FLOOR), WALL, .6)
    for a, b, y0, y1 in wins:
        u, w, h, m = (a + b) / 2, b - a, y1 - y0, (y0 + y1) / 2; W = lambda mt, g, t=WHITE, k=.8: R(mt, on('e', g, u), t, k); W('plaster', quad(w, y0 - FLOOR).at(0, FLOOR), WALL); W('plaster', quad(w, CEIL - y1).at(0, y1), WALL)
        W('satin', frame(w, h, [(0, 0), (0, -14)]).at(0, m)); W('satin', frame(w + 15, h + 15, [(0, 0), (0, 1.6), (.7, 2.2), (6, 2.2), (7.5, 1.2), (7.5, 0)]).at(0, m)); W('satin', frame(w, h, [(0, 0), (0, 3), (4.4, 3), (5, 2.2), (5, 0)]).at(0, m, -11)); n = 3 if w > 100 else 1
        for k in range(1, n): W('satin', box(5.4, h - 8, 3.4, .4, 1).at(-w / 2 + w * k / n, y0 + 4, -10))
        for k in range(1, 3 if h < 120 else 5): W('satin', box(w - 8, 2, 2.4, .3, 1).at(0, y0 + h * k / (3 if h < 120 else 5) - 1, -9.6))
        if h < 120: W('tile', box(w + 14, 2.4, 15, .5, 1).at(0, y0 - 2.4, 1), WHITE)
        else: W('satin', box(w - 8, 44, 3, .4, 1).at(0, y0 + 4, -10)); W('chrome', tube([(-26, 92, -8), (-26, 92, -4), (-18, 92, -4)], .8, 8).at(0, FLOOR + 8), BRASS)
    R('sky', on('e', sheet(860, 430), 90, -170, -62), '#ffffff', .1)
    # Handmade white tiles behind the worktops
    def tiles(sd, u0, u1, y0, y1, a=13.2, b=6.6):
        v, f, c = [], [], []
        for j in range(math.ceil((y1 - y0) / b)):
            u = u0 - (a / 2 if j % 2 else 0)
            while u < u1:
                p, r, t = max(u, u0) + .12, min(u + a, u1) - .12, min(y0 + (j + 1) * b, y1) - .12
                if r > p + .3 and t > y0 + j * b + .3: n = len(v); e = rng.uniform(-.03, .03, 4); v += [(p, y0 + j * b + .12, .5 + e[0]), (r, y0 + j * b + .12, .5 + e[1]), (r, t, .5 + e[2]), (p, t, .5 + e[3])]; f.append((n, n + 1, n + 2, n + 3)); c += [lin('#f2eee2') * rng.uniform(.88, 1.03)] * 4
                u += a
        R('matte', on(sd, quad(u1 - u0, y1 - y0), (u0 + u1) / 2, y0, .3), '#b7b0a0', .3); R('tile', on(sd, Geo(v, f)), np.array(c), .9)
    tiles('n', -150, EX, 0, 54); tiles('e', NZ, 112, 0, 19.4); tiles('n', -30, 46, 54, 80); [tiles('e', a, b, 19.4, 54) for a, b in ((NZ, -112), (38, 42.4))]
    # Shelf by the window with plates and cups, a rail with a cloth, sockets
    N = lambda m, g, u=0, y=0, out=0, t='#ffffff', w=.7, **k: R(m, on('n', g, u, y, out, **k), t, w)
    for y in (62, 90): N('oak', box(66, 2.6, 22, .3, 1), 168, y, 11.4, '#d9ab78')
    for i, c in enumerate(('#f1eee6', '#5d8fa3', '#d9a441')): N('gloss', lathe([(0, 0), (6, 0), (10.6, 1.5), (10.8, 1.9), (6, .5), (0, .4)], 30), 147 + i * 22, 103.4, 5, c, .6, rx=PI / 2 - .18)
    for i, c in enumerate(('#c9573f', '#f1eee6', '#3f6f5c', '#d9a441', '#5d8fa3')): N('gloss', lathe([(0, 0), (3.6, 0), (4.2, .8), (4.3, 8), (3.9, 8), (3.6, 1.4), (0, 1)], 22), 142 + i * 11.6, 64.6, 12, c, .5); N('gloss', tube([(4, 6.6, 0), (6, 6.4, 0), (6, 2.8, 0), (4, 2.4, 0)], .5, 6), 142 + i * 11.6, 64.6, 12, c, .3, ry=-PI / 2 + .4)
    for u in (-108, 120): N('satin', box(15, 8.6, .8, .3, 1), u, 17, .9, WHITE, .4); [N('matte', box(1, 2.2, .3, 0), u + d, 20, 1.6, '#3a3a3a', .1) for d in (-5, -3, 3, 5)]
    N('chrome', tube([(-23, 0, 0), (-23, 0, 3), (35, 0, 3), (35, 0, 0)], .6, 8), 0, 47.4, 45, '#dcdcdc')
    for u, l, c, k in ((-14, 24, '#dfe1e4', 0), (-6, 21, '#dfe1e4', 1), (22, 23, '#c0392b', 1), (30, 20, '#d9ab78', 0)):  # utensils hanging still
        N('metal' if c != '#d9ab78' else 'oak', tube([(0, 0, 1.2), (0, .8, 0), (0, -1, 0), (0, -l + 5, 0)], .36, 7), u, 47.2, 48, c, .5); N('metal' if c[1] == 'd' and not k else 'satin', box(5, 7.4, .5, .2, 1) if k else lathe([(0, 0), (2.4, .5), (3.2, 2), (3, 2), (2, .8), (0, .4)], 20).at(0, 0, 0, rx=-1.2), u, 47.2 - l - 1.6, 48, c, .6)
    # Curtain, blind and pot plants at the window
    R('linen', on('e', sheet(138, 17, 40, 2, lambda x, y, z: (x, y, math.sin(x * .55) * 1.1 * (1.2 - y / 17))), -37, 101, 4), '#f4e6c8', .7); R('chrome', on('e', tube([(-72, 0, 0), (72, 0, 0)], .7, 8), -37, 117, 4), BRASS, .4)
    for u, c, s in ((-92, '#c9573f', 1), (-78, '#f1eee6', .8), (20, '#4f86a0', .9)):
        q = lambda g: on('e', g.at(0, 0, 0, s=s), u, 22, 1.5); R('gloss', q(lathe([(0, 0), (4, 0), (5.2, 8), (5.8, 8), (5.8, 9.6), (5, 9.6), (0, 8.8)], 26)), c)
        for i in range(16): a = i * 2.4; R('satin', q(leaf(rng.uniform(8, 13), 2.8, 1.4, .2).at(0, 0, 0, rx=.35 + .03 * i).at(0, 8.8, 0, ry=a)), ['#4f8a3c', '#6aa04a', '#3f7434'][i % 3], .3)
    # Fridge with drawings, door to the hall, calendar, clock, pendants, rag rug, a cat's dish
    F = lambda m, g, t='#ffffff', w=.8: R(m, g.at(-204, FLOOR, -126), t, w); F('gloss', box(70, 186, 66, 3, 3), '#d9e2dd', .9); F('matte', box(70.4, .8, 66.4, 0).at(0, 62), '#4a524f', .3); [F('chrome', tube([(28, y, 33), (28, y, 38), (28, y + 30, 38), (28, y + 30, 33)], 1.1, 9), '#e6e6e6', .5) for y in (26, 74)]
    for m, x, y, w, h, r in (('art_drawing1', -14, 112, 27, 20, .05), ('art_drawing2', 8, 142, 25, 18, -.08), ('art_calendar', -14, 142, 16, 22, .03)): F(m, sheet(w, h).at(x, y, 33.2, rz=r), '#ffffff', 1); F('gloss', cyl(1.2, 1.2, .7, 12).at(0, 0, 0, rx=PI / 2).at(x, y + h - 2, 33.2), '#c0392b', .2)
    O = lambda m, g, u=0, y=0, out=0, t='#ffffff', w=.7, **k: R(m, on('w', g, u, y, out, **k), t, w); d = -80
    O('satin', box(90, 208, 3, .3, 1), d, FLOOR, 1, '#e9e0cc'); O('satin', frame(108, 217, [(0, 0), (0, 2.2), (1, 3.2), (7, 3.2), (8.4, 2), (8.4, 0)]), d, FLOOR + 108, .8, WHITE); [O('satin', frame(34, h, [(0, 0), (.4, .7), (1.6, .8), (2.6, -.2), (4.4, .1)]), d + u, FLOOR + y, 2.6, '#e4dac4') for u in (-21, 21) for y, h in ((52, 74), (145, 92))]
    O('chrome', ball(3, 18, 10), d + 38, FLOOR + 96, 5, BRASS, .4)
    O('gloss', lathe([(16, 0), (16.4, 1), (16, 2.8), (14.4, 3.2), (14.2, 1.8)], 40), 40, 70, 0, '#c0392b', .8, rx=PI / 2); O('matte', lathe([(14.3, 1.8), (0, 1.8)], 36), 40, 70, 0, '#f6f1e4', .8, rx=PI / 2); [O('matte', box(.8, l, .3, 0), 40, 70, 2 + .1 * i, '#22242b', .3, rz=r) for i, (l, r) in enumerate(((8.4, -1.1), (12, 2.4)))]; [O('matte', box(.6, 1.8, .2, 0).at(0, 11.4, 0), 40, 70, 1.9, '#22242b', .1, rz=k * PI / 6) for k in range(12)]
    # South side: dresser with plates, low on detail
    Q = lambda m, g, u=0, y=0, out=0, t='#ffffff', w=.6, **k: R(m, on('s', g, u, y, out, **k), t, w); u0 = 70
    Q('oak', box(150, 4, 48, .5, 1), u0, FLOOR + 82, 25, '#d9b286'); Q('satin', box(146, 82, 45, .4, 1), u0, FLOOR, 23.5, '#8fa79a'); [Q('satin', frame(44, 66, [(0, 0), (.3, 1), (4.6, 1), (5, .1)]), u0 + (i - 1) * 48, FLOOR + 44, 46, '#8fa79a') for i in range(3)]
    for y in (112, 144, 176): Q('oak', box(146, 2.4, 20, .3, 1), u0, FLOOR + y, 11, '#d9b286')
    for i in range(18): k = i % 6; Q('gloss', lathe([(0, 0), (6, 0), (10.4, 1.5), (10.6, 1.9), (6, .6), (0, .5)], 22), u0 - 60 + k * 24, FLOOR + 125 + (i // 6) * 32, 6, ['#f1eee6', '#5d8fa3', '#e6c98a', '#c9573f'][(i * 3 + i // 6) % 4], .5, rx=PI / 2 - .16)
    for u, c, r, h in ((u0 - 48, '#d9a441', 12, 14), (u0 + 8, '#f1eee6', 14, 20), (u0 + 52, '#7a4a30', 13, 12)): Q('gloss', lathe([(0, 0), (r * .6, 0)] + soft([(r * .62, h * .06), (r * .92, h * .35), (r, h * .7), (r * .97, h)], 2) + [(r * .9, h), (r * .7, h * .3), (0, h * .2)], 26), u, FLOOR + 86, 26, c)
    Q('art_poster2', sheet(46, 62), -120, -6, 1.2, '#ffffff', 1); Q('oak', frame(54, 70, [(0, 0), (0, 2.6), (3, 2.6), (3.6, 1)]), -120, 25, 0, '#e8cda3')
    for x in (-72, 18):
        R('rubber', rod((x, 62, 20), (x, CEIL, 20), .3, 6), '#20201f', .2); R('metal', cyl(5, 4.4, 2.6, 20, .4).at(x, CEIL - 2.6, 20), BRASS, .3); s = lathe([(16, 0), (16.2, .4), (15.4, 5), (12.6, 10), (8, 14), (3.4, 16), (2.8, 19), (0, 19.4)], 40); R('gloss', s.at(x, 44, 20), '#c9573f', .8); R('gloss', flip(lathe([(16, 0), (15.2, 5), (12.2, 9.8), (7.6, 13.6), (0, 15.4)], 40)).at(x, 44, 20), '#f8ecd2', .7); R('glow', ball(3.6, 18, 12).at(x, 44.6, 20), '#ffffff', .2)
    for i in range(9): R('wool', box(70, .9, 4.6, .3, 1).at(94, FLOOR, -58 + i * 4.7, ry=rng.uniform(-.008, .008)), ['#b5533e', '#e3d3b0', '#3f6f7c', '#e3d3b0', '#d9a441'][i % 5], .5)
    R('gloss', lathe([(0, 0), (8, 0), (9, 1), (7.6, 4.4), (7, 4.4), (6.4, 1.4), (0, 1)], 28).at(86, FLOOR, 96), '#3b6f94', .6); R('peel', lathe([(6.6, 2.4), (0, 3)], 22).at(86, FLOOR, 96), '#7a4a2a', .3)
    for sd, w, c in (('n', EX - WX, mid), ('s', EX - WX, -mid), ('w', SZ - NZ, -36), ('e', SZ - NZ, 36)): R('satin', on(sd, run(w, [(0, -8), (1.4, -7.6), (2, -5.4), (5, -2.2), (6, 0)]), c, CEIL), '#f6f1e6', .4)
    R('satin', on('s', run(EX - WX, [(1.8, 0), (1.8, 10), (1, 12), (0, 12.4)]), -mid, FLOOR), WHITE, .4)


def movers():
    M = lambda m, g, t='#ffffff': geo.add('ladle', m, g, t, 1)
    M('chrome', tube([(0, -.6, .9), (0, .5, .7), (0, .7, 0), (0, .1, -.6), (0, -1.4, -.2), (0, -6, 0)], [.34] * 6, 8), '#e4e6e6'); M('satin', tube([(0, -5, 0), (0, -7, 0), (0, -15, 0), (0, -16.4, 0)], [.7, 1.05, .9, .5], 12), '#c0392b')
    M('chrome', tube([(0, -16, 0), (0, -30, 0), (0, -35, .5), (0, -37.4, 1.8)], [.42, .42, .5, .6], 9), '#e4e6e6'); b = lathe([(0, 0), (1.5, .2), (2.6, 1.1), (3.2, 2.6), (3.3, 3.8), (3.1, 3.8), (2.9, 2.6), (2.3, 1.3), (1.3, .5), (0, .35)], 34); M('chrome', b.at(0, 0, 0, rx=.12).at(0, -40.4, -.8), '#e8eaea')
    V = lambda m, g, t='#ffffff': geo.add('vacuum', m, g, t, 1)
    V('gloss', lathe([(0, .8), (15.4, .8), (16.4, 1.6), (16.6, 6.4), (15.6, 8), (14.8, 8.3), (0, 8.4)], 48), '#e9ebea'); V('rubber', lathe([(16.7, 2), (17, 2.6), (17, 5), (16.7, 5.6)], 48), '#2a2d30'); V('gloss', lathe([(4.4, 0), (4.4, 1.7), (3.8, 2.1), (0, 2.2)], 30).at(0, 8.3, 3), '#23282b'); V('pad', ring(5, 5.5, 32).at(0, 8.45, 3)); V('gloss', box(5, .5, 2.4, .2, 1).at(0, 8.3, -9), '#23282b')
    for s in (-1, 1): V('rubber', cyl(3.2, 3.2, 2, 16).at(0, 0, 0, rz=PI / 2).at(s * 11 + 1, 3.2, 0), '#1d1f21')


def tyres(L, rd):
    """Floury prints leading out of the spill, so it reads as something other cars have already hit."""
    p = next(q for q in L['patches'] if q['kind'] == 'flour')
    for d, k in ((-2.6, .02), (-1.1, .02), (1.6, -.05), (3.1, -.05)):
        for i in range(9): s = p['s'] + p['len'] * .5 + 1.4 + i * 1.9; geo.add('props', 'matte', strip(rd, s, s + 1.1 - i * .08, p['d'] + d + k * (s - p['s']) - .2 + i * .012, p['d'] + d + k * (s - p['s']) + .2 - i * .012, .02), '#cfcabc', .2)


def build(L):
    rng = np.random.default_rng(41); rd = Road(L)
    track(L, rd, '#2b95dc'); track_props(L, rd, rng); spills(L, rd, rng); springs(L, rd); tyres(L, rd); worktops(rng); course(L, rd, rng); on_stone(L, rd, rng); on_island(L, rd, rng); landing(rng); cupboards(rng); shell(L, rng); movers()
