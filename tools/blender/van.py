"""The ice cream van from the inside: shell, hatch, street, counters, freezer and cab for the races counter, freezer and cab. Its props are in van_props.py and come along with `import van`.
Measurements live in src/races/_van.ts; keep both in step. x is across (the hatch is at +x), z along (the nose is at -z), y 0 the top of the counters.

  shell(L, part, skip=(), chest='far', sink=True, passenger=True)   part 'shop', 'cab' or 'both': what is seen from close by; the other half is still there, but plain
      skip any of: outside dress awning counter bench worktop chest shelf lights cab doors hood passenger    (what the race builds itself, or needs without)
      chest='near' builds the inside of the freezer finely, with frost; 'shut' only its outside up to the rim, without lids
      sink=False leaves the worktop whole. passenger: True, False (left out) or 'fold' (backrest folded forward, its back at y -33)
  lamps(L, part)     its lights;  MATS, ART, SKY, AMBIENT: take them over in the room (MATS = {**van.MATS, ...}); prints are in src/races/_van_art.ts
"""
import math, numpy as np
import geo
from geo import Geo, box, cushion, lathe, cyl, ball, tube, slab, sheet, join, lin
from room_dining import quad, frame, run, flip, grad, mix
from room_kitchen import soft, rod, rect
from van_props import *
from van_props import _A

PI = math.pi
X, NOSE, BULK, BACK, FLOOR, CEIL, R0, SHOULDER = 115, -255, -120, 200, -90, 122, 32, 90
HATCH, DOORS, SCREEN = (5, 88, -75, 140), (0, 72, -228, -142), ((-6, -252), (84, -205), 104)
COUNTER, BENCH, WORKTOP, SINK = (48, 115, -118, 200), (-115, 48, 158, 200), (-115, -48, -118, -22), (-112, -80, -116, -82)
CHEST, INNER, RIM, DEEP = (-115, -26, -20, 156), (-108, -33, -13, 149), 3, -72
SUN = {'color': [1, .80, .55], 'strength': 19.0}; SKY = {'color': [.84, .91, 1], 'radiance': 4.2}; AMBIENT = 1.15
GROUND = -152


def lamps(L, part='both'):
    out = [dict(type='area', pos=(0, 114, z), size=(16, 74), dir=(0, -1, 0), color='#ffe9c8', radiance=5.5) for z in (0, 110)]
    return out + ([dict(type='point', pos=(0, 88, -160), size=3, dir=(0, -1, 0), color='#ffe2b8', radiance=9)] if part != 'shop' else [])


# ---------------------------------------------------------------- sheet metal
def hoop(i=0., y0=FLOOR, y1=FLOOR, n=6, top=CEIL):
    """The section of the body as (x, y): up the left wall, over the roof, down the right one. i: how far inside the skin."""
    x, r = X - i, R0 - i; c = X - R0; ry = top - i - SHOULDER; p = [] if y0 >= SHOULDER else [(-x, y0)]
    p += [(-c - math.cos(a) * r, SHOULDER + math.sin(a) * ry) for a in np.linspace(0, PI / 2, n + 1)] + [(c + math.sin(a) * r, SHOULDER + math.cos(a) * ry) for a in np.linspace(0, PI / 2, n + 1)]
    return p + ([] if y1 >= SHOULDER else [(x, y1)])
def skin(p, z0, z1):
    """Sheet between two sections, seen from inside."""
    n = len(p); return Geo([(x, y, z) for z in (z0, z1) for x, y in p], [(k, k + 1, n + k + 1, n + k) for k in range(n - 1)])
def rivets(at, out, r=.62):
    """Low domes, six faces each. at: points, out: which way they stand out, one for all or one each."""
    v, f = [], []; out = np.broadcast_to(np.array(out, float), (len(at), 3))
    for p, o in zip(np.array(at, float), out):
        o = o / np.linalg.norm(o); a = np.cross(o, (0, 0, 1) if abs(o[2]) < .8 else (1, 0, 0)); a /= np.linalg.norm(a); b = np.cross(o, a); n = len(v); v += [p + (a * math.cos(k * PI / 3) + b * math.sin(k * PI / 3)) * r for k in range(6)] + [p + o * r * .5]; f += [(n + k, n + (k + 1) % 6, n + 6) for k in range(6)]
    return Geo(v, f)
def rib(R, z, col, y0=FLOOR, y1=FLOOR, w=5., d=2.2, step=8, tone=.6):
    """Pressed roof bow with a riveted flange on both sides."""
    sec = [(-w / 2 - 2.2, 0), (-w / 2 - 2.1, .3), (-w / 2, .35), (-w / 2 + .7, d), (w / 2 - .7, d), (w / 2, .35), (w / 2 + 2.1, .3), (w / 2 + 2.2, 0)]; rows_ = [hoop(i, y0, y1) for _, i in sec]; m = len(rows_[0]); v = [(x, y, z + s) for (s, _), q in zip(sec, rows_) for x, y in q]
    R('satin', Geo(v, [(a * m + k, a * m + k + 1, a * m + m + k + 1, a * m + m + k) for a in range(len(sec) - 1) for k in range(m - 1)]), col, tone); p = np.array(hoop(.35, y0, y1)); t = np.r_[0, np.cumsum(np.linalg.norm(np.diff(p, axis=0), axis=1))]; at, out = [], []
    for s in np.arange(4, t[-1], step):
        k = min(np.searchsorted(t, s) - 1, len(p) - 2); q = p[k] + (p[k + 1] - p[k]) * (s - t[k]) / (t[k + 1] - t[k]); e = p[k + 1] - p[k]
        for o in (-w / 2 - 1.1, w / 2 + 1.1): at.append((*q, z + o)); out.append((e[1], -e[0], 0))
    R('satin', rivets(at, out), col, .3)
MINT, PINK, CREAM, WHITE, DULL, CHROME, DARK = '#9fd3bf', '#e58fb2', '#f3ead6', '#f6f3ea', '#c9cbc4', '#e2e5e7', '#2b2e31'
LEVELS = [(FLOOR, -4, DULL), (-4, 34, MINT), (34, 37.4, PINK), (37.4, SHOULDER, CREAM)]   # paint on the walls, from the floor up
def side(R, s, z0, z1, y0=FLOOR, y1=SHOULDER, w=.7):
    """A piece of side wall at x = s 115, in its three paints."""
    for a, b, c in LEVELS:
        a, b = max(a, y0), min(b, y1)
        if b > a: g = Geo([(s * X, a, z0), (s * X, b, z0), (s * X, b, z1), (s * X, a, z1)], [(0, 1, 2, 3)]); R('paint', g if s < 0 else flip(g), c, w)
def seam(R, s, z, y0, y1, w=.4):
    """Lap joint of two sheets, with rivets."""
    R('paint', box(.7, y1 - y0, 3.4, .25, 1).at(s * X, y0, z), CREAM, w); R('satin', rivets([(s * (X - .33), y, z) for y in np.arange(y0 + 4, y1 - 2, 9)], (-s, 0, 0)), DULL, .2)
def panel(R, g, col, w=.6): R('paint', g, col, w)
def wallz(z, polys, face=1):
    """Flat wall across the van at z from outlines in (x, y), seen from +z if face is 1."""
    v, f = [], []
    for p in polys:
        a = sum(p[i][0] * p[(i + 1) % len(p)][1] - p[(i + 1) % len(p)][0] * p[i][1] for i in range(len(p))); p = p if a * face > 0 else p[::-1]; f.append(tuple(range(len(v), len(v) + len(p)))); v += [(x, y, z) for x, y in p]
    return Geo(v, f)
def rounded(w, h, r, n=5): return [(sx * (w / 2 - r) + math.cos(a) * r, sy * (h / 2 - r) + math.sin(a) * r) for sx, sy, a0 in ((1, 1, 0), (-1, 1, PI / 2), (-1, -1, PI), (1, -1, 1.5 * PI)) for a in np.linspace(a0, a0 + PI / 2, n + 1)]
def surround(pts, w, d):
    """Rubber lip round an opening given as points in (u, y), facing +z."""
    p = np.array(pts, float); n = len(p); t = np.roll(p, -1, 0) - np.roll(p, 1, 0); t /= np.linalg.norm(t, axis=1, keepdims=True); o = np.c_[t[:, 1], -t[:, 0]]; v = [(*(q + e * k), z) for k, z in ((-w * .3, -.2), (-w * .1, d), (w * .7, d), (w, -.2)) for q, e in zip(p, o)]
    return Geo(v, [(a * n + (k + 1) % n, a * n + k, a * n + n + k, a * n + n + (k + 1) % n) for a in range(3) for k in range(n)])


def body(R, part, skip):
    """Walls, roof, floor, bulkhead and rear doors of the shop."""
    y0, y1, z0, z1 = HATCH; near = part != 'cab'
    side(R, -1, BULK, BACK); side(R, 1, BULK, z0); side(R, 1, z1, BACK); side(R, 1, z0, z1, FLOOR, y0); side(R, 1, z0, z1, y1, SHOULDER)
    R('paint', skin(hoop(0, SHOULDER, SHOULDER, 8), BULK, BACK), WHITE, .6); R('tread', rect(-X, X, NOSE, BACK, FLOOR), '#ffffff', .5)
    for z in (-108, -56, 8, 72, 136, 190): rib(R, z, WHITE, 40 if near else SHOULDER, SHOULDER if z0 - 6 < z < z1 + 6 else 40, step=17 if near else 40)
    if near:
        for z in (-82, 40, 104, 168): seam(R, -1, z, 38, SHOULDER)
        for s in (-1, 1): R('satin', tube([(s * X - s * .6, SHOULDER, BULK), (s * X - s * .6, SHOULDER, BACK)], .7, 6), DULL, .3)
        # a strip of chrome over the pink line, as on the outside
        for a, b, s in ((BULK, BACK, -1), (BULK, z0 - 6, 1), (z1 + 6, BACK, 1)): R('chrome', box(.8, 1, b - a, .3, 1).at(s * (X - .2), 33.4, (a + b) / 2), CHROME, .3)
    # Bulkhead: a wide doorway with rounded corners into the cab
    d = 82; top = 84; arch = [(-d + 12 - 12 * math.cos(a), top - 12 + 12 * math.sin(a)) for a in np.linspace(0, PI / 2, 6)]; arch = arch + [(-x, y) for x, y in arch[::-1]]; roof = hoop(0, SHOULDER, SHOULDER, 8); n = len(arch)
    for z, f in ((BULK, 1), (BULK - 4, -1)):
        for s in (-1, 1):
            for a, b, c in LEVELS: R('paint', wallz(z, [[(s * d, a), (s * X, a), (s * X, min(b, 72)), (s * d, min(b, 72))]] if a < 72 else [], f), c, .6)
        R('paint', wallz(z, [[(-X, 72), (-X, SHOULDER)] + roof[:len(roof) // 2] + arch[:n // 2][::-1], [(X, 72), (X, SHOULDER)] + roof[len(roof) // 2:][::-1] + arch[n // 2:], [arch[n // 2 - 1], roof[len(roof) // 2 - 1], roof[len(roof) // 2], arch[n // 2]]], f), CREAM, .6)
    R('rubber', tube([(-d, FLOOR, -122)] + [(x, y, -122) for x, y in arch] + [(d, FLOOR, -122)], 2.7, 6), '#3a3d3f', .5)
    if near and 'doors' not in skip: rear(R)
    else: R('paint', wallz(BACK, [[(x, y) for x, y in hoop(0, FLOOR, FLOOR, 8)]], -1), CREAM, .5)


def rear(R):
    """Two rear doors with a window each, seen above the bench. The sheets between are cut so that daylight shows."""
    q = lambda g: g.at(0, 0, 0, ry=PI).at(0, 0, BACK); wy0, wy1 = 26, 76; roof = hoop(0, SHOULDER, SHOULDER, 8)
    R('paint', wallz(BACK, [[(-X, a), (X, a), (X, min(b, wy0)), (-X, min(b, wy0))] for a, b, c in LEVELS[:1]], -1), DULL, .4); R('paint', wallz(BACK, [[(-X, -4), (X, -4), (X, wy0), (-X, wy0)]], -1), MINT, .7)
    ho = rounded(66, wy1 - wy0, 9); m = (wy0 + wy1) / 2; W = lambda c: [(x + c, y + m) for x, y in ho]
    for c in (-44, 44):  # sheet round each window: four corner pieces
        L_, R_ = c - 44, c + 44; P = W(c); k = 6
        cor = [(R_, wy1), (L_, wy1), (L_, wy0), (R_, wy0)]
        R('paint', wallz(BACK, [[cor[i]] + P[i * k:i * k + k][::1] for i in range(4)] + [[(R_, wy0), (R_, wy1), P[0], P[-1]], [(L_, wy1), (L_, wy0), P[12], P[11]]], -1), CREAM, .6)
        R('rubber', q(surround([(-x, y) for x, y in P][::-1], 2.6, 1.1)), '#2c2e30', .4)
        R('satin', q(frame(80, 138, [(0, 0), (.2, .5), (1.6, .5), (1.8, 0)]).at(-c, 18, 0)), DULL, .3)
    for s in (-1, 1): R('paint', wallz(BACK, [[(s * 88, wy0), (s * X, wy0), (s * X, wy1), (s * 88, wy1)]], -1), CREAM, .5)
    R('paint', wallz(BACK, [[(-X, wy1), (X, wy1), (X, SHOULDER), (-X, SHOULDER)], roof], -1), CREAM, .6)
    R('rubber', box(1.4, 118, .8, .3, 1).at(0, -4, BACK - .3), '#2c2e30', .3)
    for s in (-1, 1): [R('satin', box(5, 9, 1.4, .4, 1).at(s * 86, y, BACK - .7), DULL, .3) for y in (12, 90)]
    R('chrome', box(3.4, 15, 1.4, .6, 1).at(-5.4, 6, BACK - .8), CHROME, .4); R('chrome', tube([(-5.4, 13, BACK - 1), (-5.4, 13, BACK - 4), (-9, 13, BACK - 4.4), (-17, 12.4, BACK - 4.2)], [1.1, 1.1, 1, .8], 8), CHROME, .4); R('metal', rod((3.6, 20, BACK - 1.4), (3.6, 88, BACK - 1.4), .7, 7), DULL, .3)


def hatch(R, skip):
    """The serving hatch: steel reveal and sill, its flap held up by two gas struts, shelf outside, striped awning."""
    y0, y1, z0, z1 = HATCH; zc, l, h, m = (z0 + z1) / 2, z1 - z0, y1 - y0, (y0 + y1) / 2; E = lambda g: g.at(0, 0, 0, ry=-PI / 2).at(X, 0, zc)
    R('steel', E(frame(l, h, [(-3.2, 0), (-3, .7), (-.6, .8), (0, .3), (0, -9)]).at(0, m, 0)), '#dfe3e4', .9); R('steel', rivets([(X - .8, y, z) for z in np.arange(z0 + 4, z1, 11.9) for y in (y1 + 1.8, y0 - 1.8)] + [(X - .8, y, z) for y in np.arange(y0 + 6, y1, 11) for z in (z0 - 1.8, z1 + 1.8)], (-1, 0, 0), .55), '#cfd3d4', .2)
    R('rubber', E(frame(l, h, [(0, -4), (.9, -4), (.9, -5.4), (0, -5.4)]).at(0, m, 0)), '#2c2e30', .3)
    R('steel', box(24, 1.6, l - 4, .5, 2).at(X + 21, y0 - 2.6, zc), '#e4e7e8', .8); [R('metal', tube([(X + 9, y0 - 14, z), (X + 28, y0 - 2.6, z)], .8, 6), DULL, .2) for z in np.linspace(z0 + 20, z1 - 20, 4)]
    if 'awning' in skip: return
    n = 20; w = l / n + .6; L_ = w * n; x0, x1, ya, yb = X + 9, X + 48, 102, 91
    for i in range(n):  # sagging a little between its three bars, with a scalloped edge
        c = '#f0a3bf' if i % 2 else '#fbf6ea'; za, zb = zc - L_ / 2 + i * w, zc - L_ / 2 + (i + 1) * w; sag = lambda z, t: -1.6 * math.sin(t * PI) - .5 * abs(math.sin((z - zc) / L_ * 3 * PI)); v = [(x0 + (x1 - x0) * t, ya + (yb - ya) * t + sag(z, t), z) for t in (0, .33, .67, 1) for z in (za, zb)]; f = [(2 * k, 2 * k + 1, 2 * k + 3, 2 * k + 2) for k in range(3)]
        k = len(v); e = [(x1 + .3, yb - (5.4 + 2.6 * math.sin(a)), za + (zb - za) * (a / PI)) for a in np.linspace(0, PI, 6)]; v += e; f += [(6, k, k + 1), (6, k + 1, k + 2), (6, k + 2, 7), (7, k + 2, k + 3), (7, k + 3, k + 4), (7, k + 4, k + 5)]; g = Geo(v, f); R('cotton', join(g, flip(g)), c, .5)
    for z in (zc - L_ / 2, zc + L_ / 2): R('metal', tube([(X + 2, 97, z), (x1, yb - .8, z)], .7, 6), DULL, .2)
    R('metal', tube([(x1, yb - .9, zc - L_ / 2), (x1, yb - .9, zc + L_ / 2)], .8, 6), DULL, .3)
    for z in (z0 - 1, z1 + 1): R('chrome', rod((X + 5, 58, z), (X + 22, 84, z), .55, 7), CHROME, .2); R('satin', rod((X + 22, 84, z), (X + 34, 95, z), 1.1, 8), DARK, .2)


def front(R, at, l, h, plan, col, knob=CHROME, y0=FLOOR + 9):
    """Cupboard fronts facing +z of their own run; at() puts them in the van. plan: (width, kind) with d door, 3 drawers, v vented door, o open shelf."""
    R('satin', at(quad(l, 9).at(0, FLOOR, -5)), DARK, .2); u = -l / 2
    for w, kind in plan:
        c = u + w / 2; u += w
        if kind == 'o':  # sides, back and floor of an open bay, 46 deep
            t = 46; a_, b_, y_, z_ = c - w / 2, c + w / 2, y0 + h, -t; R('satin', at(Geo([(a_, y0, 0), (a_, y_, 0), (a_, y_, z_), (a_, y0, z_), (b_, y0, 0), (b_, y_, 0), (b_, y_, z_), (b_, y0, z_)], [(3, 2, 1, 0)[::-1], (4, 5, 6, 7)[::-1], (3, 7, 6, 2), (0, 4, 7, 3), (1, 2, 6, 5)])), '#a9b5ae', .5); [R('satin', at(box(2, h, 2, .3, 1).at(k, y0, .4)), MINT, .2) for k in (a_ + 1, b_ - 1)]; continue
        R('satin', at(quad(w, h + 1).at(c, y0 - .5, -.2)), '#8b938e', .3)
        for a, b in {'3': ((0, .36), (.36, .7), (.7, 1))}.get(kind, ((0, 1),)):
            yy, hh = y0 + h * a, h * (b - a)
            R('paint', at(box(w - 1.2, hh - 1.2, 1.8, .5, 2).at(c, yy + .6, .6)), col, .6); R('chrome', at(tube([(-5, 0, 0), (-4.6, 0, 2.2), (4.6, 0, 2.2), (5, 0, 0)], .55, 6).at(c, yy + hh - 6, 1.4)), knob, .3)
            if kind == 'v': [R('matte', at(box(w - 14, .8, .3, 0).at(c, yy + 10 + 3 * k, 1.5)), '#4d5a55', .1) for k in range(7)]


def worktop(b, hole=None, up=(), t=3.4, page='track', w=1.5, m='steel', col='#ffffff'):
    """Stainless top at y 0 with rolled edges and an upstand against the walls named in `up` (x0, x1, z0, z1). hole: a sink cut out of it."""
    A = lambda m, g, c=col, k=1.: geo.add(page, m, g, c, w * k); x0, x1, z0, z1 = b; e = {k: 0 if k in up else .9 for k in ('x0', 'x1', 'z0', 'z1')}; a, c_, d, f_ = x0 + e['x0'], x1 - e['x1'], z0 + e['z0'], z1 - e['z1']
    xs, zs = ([a, hole[0], hole[1], c_], [d, hole[2], hole[3], f_]) if hole else ([a, c_], [d, f_])
    for i in range(len(xs) - 1):
        for j in range(len(zs) - 1):
            if hole and i == j == 1: continue
            n = max(1, round((zs[j + 1] - zs[j]) / 80)); q = np.linspace(zs[j], zs[j + 1], n + 1); [A(m, rect(xs[i], xs[i + 1], q[k], q[k + 1], 0)) for k in range(n)]
    prof = [(0, 0), (.45, -.12), (.8, -.45), (.9, -.9), (.9, -t), (.2, -t - .3)]
    ring = lambda o: (a - o * (e['x0'] > 0), c_ + o * (e['x1'] > 0), d - o * (e['z0'] > 0), f_ + o * (e['z1'] > 0))
    for (o, y), (p, u) in zip(prof, prof[1:]):
        A0, C0, D0, F0 = ring(o); A1, C1, D1, F1 = ring(p)
        if e['x0']: A(m, Geo([(A0, y, D0), (A0, y, F0), (A1, u, F1), (A1, u, D1)], [(3, 2, 1, 0)]), k=.6)
        if e['x1']: A(m, Geo([(C0, y, D0), (C0, y, F0), (C1, u, F1), (C1, u, D1)], [(0, 1, 2, 3)]), k=.6)
        if e['z0']: A(m, Geo([(A0, y, D0), (C0, y, D0), (C1, u, D1), (A1, u, D1)], [(0, 1, 2, 3)]), k=.6)
        if e['z1']: A(m, Geo([(A0, y, F0), (C0, y, F0), (C1, u, F1), (A1, u, F1)], [(3, 2, 1, 0)]), k=.6)


def folding(x0, x1, z0, z1, on=(), wood='satin'):
    """A folding table in the aisle, on the floor of the van and as high as the counters: a steel top, legs that cross, a shelf of slats between them. `on`: the sides where it is pushed against a counter or bench and lies flat over its edge."""
    T = lambda m, g, t='#ffffff', w=1.4: geo.add('track', m, g, t, w); P = lambda m, g, t='#ffffff', w=1.: geo.add('props', m, g, t, w); C, mx, mz = '#dfe3e4', (x0 + x1) / 2, (z0 + z1) / 2; worktop((x0, x1, z0, z1), None, on, t=2.6)
    for k, g in (('x1', lambda: box(2.4, .07, z1 - z0 - 2, 0).at(x1 - .35, -.02, mz)), ('z1', lambda: box(x1 - x0 - 2, .07, 2.4, 0).at(mx, -.02, z1 - .35))):   # strip over the joint
        if k in on: T('steel', g(), '#c9ced0', .4)
    def under(w, h, d, r=.2): g = box(w, h, d, r, 1); return Geo(g.v, [f for f in g.f if np.cross(g.v[f[1]] - g.v[f[0]], g.v[f[2]] - g.v[f[0]])[1] <= 1e-6])   # open at the top: the only floor here is the table's own top
    P('steel', under(x1 - x0 - 5, 1, z1 - z0 - 4).at(mx - .6, -3.9, mz), '#b9bec0', .4); [P('paint', under(x1 - x0 - 6, 5, 1.6, .3).at(mx - 1, -8.2, z), '#8fc4b0', .5) for z in (z0 + 4, z1 - 4)]; [P('paint', under(1.6, 5, z1 - z0 - 8, .3).at(x, -8.2, mz), '#8fc4b0', .5) for x in (x0 + 4, x1 - 6)]
    for z in (z0 + 7, z1 - 7):
        a, b = x0 + 6, x1 - 11
        for p, q, o in ((a, b, .9), (b, a, -.9)): P('chrome', tube([(p, -6, z + o), (q, FLOOR + 1.2, z + o)], 1.05, 9), C, .5); P('rubber', lathe([(0, 0), (1.7, 0), (1.7, 1.6), (1.1, 2), (0, 2)], 12).at(q, FLOOR, z + o), '#22262a', .1)
        P('chrome', lathe([(1.6, -2.2), (1.8, -2), (1.8, 2), (1.6, 2.2)], 12).at(0, 0, 0, rx=PI / 2).at((a + b) / 2, (FLOOR - 4.8) / 2, z), C, .1)
    [P(wood, box(4.2, 1.2, z1 - z0 - 10, .3, 1).at(mx + x, -60, mz), '#cfb07a', .3) for x in (-13, -7, -1, 5, 11)]; [P('chrome', tube([(mx - 18, -60.6, z), (mx + 16, -60.6, z)], .7, 7), C, .2) for z in (z0 + 7, z1 - 7)]


def counters(R, part, skip, sink):
    near = part != 'cab'; w = 1.5 if near else .5; pg = 'track' if near else 'room'
    if 'counter' not in skip: worktop(COUNTER, None, ('x1', 'z1', 'z0'), page=pg, w=w); front(R, lambda g: g.at(0, 0, 0, ry=-PI / 2).at(50, 0, 21), 278, 76, [(46, 'd'), (46, '3'), (56, 'o'), (48, 'v'), (40, '3'), (42, 'd')], MINT); R('paint', quad(65, 86).at(0, 0, 0, ry=PI).at(82, FLOOR, -117.4), CREAM, .3)
    if 'bench' not in skip: worktop(BENCH, None, ('x0', 'z1', 'x1'), page=pg, w=w); front(R, lambda g: g.at(0, 0, 0, ry=PI).at(-33, 0, 160), 162, 76, [(40, 'd'), (41, 'd'), (40, '3'), (41, 'd')], MINT)
    if 'worktop' not in skip:
        worktop(WORKTOP, SINK if sink else None, ('x0', 'z0'), page=pg, w=w); front(R, lambda g: g.at(0, 0, 0, ry=PI / 2).at(-50, 0, -70), 96, 76, [(48, 'v'), (48, 'd')], MINT)
        if sink:
            a, b, c, d = SINK; zc = (c + d) / 2; T = lambda m, g, t='#ffffff', k=.8: geo.add(pg, m, g, t, k); v = [(x, y, z) for i, y in ((0, 0), (1.4, -1.2), (2, -4), (3.4, -15.6), (7, -17)) for x, z in ((a + i, c + i), (b - i, c + i), (b - i, d - i), (a + i, d - i))]
            T('steel', flip(Geo(v, [(r * 4 + k, r * 4 + 4 + k, r * 4 + 4 + (k + 1) % 4, r * 4 + (k + 1) % 4) for r in range(4) for k in range(4)] + [(16, 17, 18, 19)])), '#dfe3e4', 1.); T('chrome', lathe([(3, 0), (2.6, .3), (1.4, .1), (0, .1)], 18).at((a + b) / 2, -16.95, (c + d) / 2), CHROME, .3)
            T('chrome', tube(soft([(-X, 15, zc), (-111, 16, zc), (-107, 22, zc), (-101, 22.6, zc), (-98, 18, zc), (-97.6, 15, zc)], 3), 1.05, 9), CHROME, .6); T('chrome', lathe([(3, 0), (2.8, .8), (1.4, 1.2)], 18).at(0, 0, 0, rz=-PI / 2).at(-X, 15, zc), CHROME, .2); [T('chrome', tube([(-X, 15, zc + s * 7), (-111, 15, zc + s * 7), (-109.6, 15.4, zc + s * 7), (-109.4, 18.6, zc + s * 8.4)], [1.3, 1.2, .8, .7], 7), CHROME, .2) for s in (-1, 1)]


def chest_freezer(R, near, shut=False):
    """The chest freezer with its glass lids lifted off and leaning on the wall. near: the inside gets lumps of frost."""
    x0, x1, z0, z1 = CHEST; a, b, c, d = INNER; zc, l = (z0 + z1) / 2, z1 - z0; W = '#eef1ef'
    R('paint', Geo([(x1, FLOOR + 7, z1), (x1, FLOOR + 7, z0), (x1, RIM - 2, z0), (x1, RIM - 2, z1)], [(0, 1, 2, 3)]), W, .7); R('matte', Geo([(x1 - 4, FLOOR, z1), (x1 - 4, FLOOR, z0), (x1 - 4, FLOOR + 7, z0), (x1 - 4, FLOOR + 7, z1)], [(0, 1, 2, 3)]), DARK, .2)
    for z, f in ((z0, -1), (z1, 1)): R('paint', wallz(z, [[(x0, FLOOR + 7), (x1, FLOOR + 7), (x1, RIM - 2), (x0, RIM - 2)]], f), W, .3)
    [R('matte', box(.3, .9, 40, 0).at(x1 + .1, FLOOR + 14 + 2.6 * k, z1 - 28), '#5a6165', .1) for k in range(7)]; R('chrome', box(.8, 4, 22, .3, 1).at(x1, -14, zc), CHROME, .3)
    # rim: aluminium frame with a dark gasket on top
    f = lambda pr, m, col, w: R(m, frame(l, x1 - x0, pr).at(0, 0, 0, rx=-PI / 2).at(0, 0, 0, ry=PI / 2).at((x0 + x1) / 2, RIM, zc), col, w)
    f([(-.6, -3.4), (-.8, -3), (-.8, -.4), (-.4, 0), (2.4, 0)], 'steel', '#e3e6e7', .7); f([(2.4, 0), (2.5, .35), (4.3, .35), (4.4, 0)], 'rubber', '#4a4f53', .4); f([(4.4, 0), (6.8, 0), (7, -.3), (7, -2.5)], 'satin', '#e9edee', .7)
    if shut: return
    rng = np.random.default_rng(12); lump = lambda u, y: 0.
    if near:
        ph = rng.uniform(0, 6.28, (5, 2)); k_ = rng.uniform(.03, .16, (5, 2)); lump = lambda u, y: (.7 + .35 * sum(math.sin(k_[i, 0] * u + ph[i, 0]) * math.sin(k_[i, 1] * y * 1.6 + ph[i, 1]) for i in range(5)))
    def inside(pt, nu, nv, w=1.):
        v = [pt(i / nu, j / nv) for j in range(nv + 1) for i in range(nu + 1)]; g = Geo(v, [(j * (nu + 1) + i, j * (nu + 1) + i + 1, j * (nu + 1) + nu + 2 + i, j * (nu + 1) + nu + 1 + i) for j in range(nv) for i in range(nu)]); R('frost', g, '#f2f8fb', w)
    top, k = RIM - 2.5, near; thick = lambda u, t: k * 2.2 * max(0, lump(u, t)) * min(1, (1 - t) * 6)  # nothing at the very top, where hands wipe it
    H = top - DEEP; nu, nv = (26, 8) if near else (1, 1); nw = 12 if near else 1
    inside(lambda u, t: (a + thick(c + u * (d - c), t), DEEP + H * t, d - u * (d - c)), nu, nv); inside(lambda u, t: (b - thick(c + u * (d - c) + 300, t), DEEP + H * t, c + u * (d - c)), nu, nv)
    inside(lambda u, t: (a + u * (b - a), DEEP + H * t, c + thick(a + u * (b - a) + 600, t)), nw, nv); inside(lambda u, t: (b - u * (b - a), DEEP + H * t, d - thick(a + u * (b - a) + 900, t)), nw, nv)
    inside(lambda u, t: (a + u * (b - a), DEEP, d - t * (d - c)), nw, nu, 1.3)


def lids(R, z=68, glass='#a9c4c4'):
    """The two sliding glass lids, leaning on the wall behind the freezer."""
    for i, (dz, t) in enumerate(((0, .10), (17, .16))):
        q = lambda g: g.at(0, 0, 0, rx=-t).at(0, 0, 0, ry=PI / 2).at(-104 + i * 3.4, 3.4, z + dz); R('steel', q(join(frame(82, 58, [(0, -1), (0, 1), (3.4, 1), (3.6, .1)]).at(0, 29), frame(82, 58, [(3.6, -.1), (3.4, -1), (0, -1)]).at(0, 29))), '#dfe3e4', .4); R('glass', q(quad(75, 51).at(0, 3.5, .1)), glass, .5)


def overhead(R):
    """Shelf along the left wall, tube light and the string of coloured bulbs."""
    for z0, z1 in ((-116, -82), (92, 192)):
        l, zc = z1 - z0, (z0 + z1) / 2; R('steel', box(24, 1.2, l, .3, 1).at(-X + 12.4, 56, zc), '#dfe3e4', .7); R('chrome', tube([(-X + 1, 61, z0 + 1), (-X + 23.6, 61, z0 + 1), (-X + 23.6, 61, z1 - 1), (-X + 1, 61, z1 - 1)], .5, 6), CHROME, .3)
        for z in (z0 + 7, z1 - 7): R('satin', slab([(0, 0), (20, 0), (20, -1.4), (1.6, -12), (0, -12)], 1.4, .2).at(-X, 56, z), DULL, .2)
    for z in (0, 110): R('satin', box(17, 3.4, 78, 1, 2).at(0, CEIL - 3.2, z), WHITE, .3); R('glow', box(12, 1, 72, .4, 1).at(0, CEIL - 4, z), '#ffffff', .1)


def bulbs(R, x=100, z0=-112, z1=192, n=13, sag=6., y=100):
    """Coloured bulbs on a cord, hung in bows along the roof."""
    s = 1 if x > 0 else -1; t = np.linspace(z0, z1, n * 3 + 1); f = lambda z: y - sag * abs(math.sin((z - z0) / (z1 - z0) * n / 3 * PI)); R('rubber', tube([(x, f(z), z) for z in t], .32, 4), '#33403a', .2); T = ['#e2574f', '#f2c14e', '#7fc7a6', '#f08fb0', '#7fb6d9']
    for i, z in enumerate(t[1::3]): R('rubber', lathe([(1.1, -2.4), (.9, 0)], 7).at(x, f(z), z), '#2c332f', .1); b = lathe([(0, -6.2), (1.2, -5.8), (1.95, -4.4), (1.7, -3), (.9, -2)], 8).at(x, f(z), z); R('globe', b, T[i % 5], .2)


# ---------------------------------------------------------------- cab
def cab(R, part, skip, passenger=True):
    """Doors with windows, windscreen, dashboard, wheel, seats and the engine box between them."""
    near = part != 'shop'; T = (lambda m, g, t='#ffffff', w=1.4: geo.add('track', m, g, t, w)) if near else R
    (yf, zf), (yh, zh), sx = SCREEN; w0, w1, za, zb = DOORS; cut = (zh - zf) / (yh - yf)
    # Side sheets, cut round the door windows
    for s in (-1, 1):
        def P(pts, c, m='paint', w=.7):
            g = Geo([(s * X, y, z) for z, y in pts], [tuple(range(len(pts)))[::-1]]); R(m, g if s < 0 else flip(g), c, w)
        lean = lambda y: za + y * cut; slope = lambda y: zf - 2 + (y - yf) * cut
        P([(NOSE, FLOOR), (BULK, FLOOR), (BULK, -4), (NOSE, -4)], MINT); P([(NOSE, -4), (BULK, -4), (BULK, 0), (slope(0), 0)], MINT); P([(slope(0), 0), (za, 0), (lean(w1), w1), (slope(w1), w1)], CREAM, w=.5); P([(zb, 0), (BULK, 0), (BULK, w1), (zb, w1)], CREAM, w=.5); P([(slope(w1), w1), (BULK, w1), (BULK, 84), (slope(84), 84)], CREAM, w=.5)
        hole, lip = [(za, 0), (zb, 0), (zb, w1), (lean(w1), w1)], []
        for i in range(4):  # rounded corners, and the sheet that is left behind them
            o, p, q_ = (np.array(hole[k % 4], float) for k in (i, i - 1, i + 1)); p, q_ = (o + (k - o) / np.linalg.norm(k - o) * 9 for k in (p, q_)); arc = [tuple(p * (1 - t) ** 2 + o * 2 * t * (1 - t) + q_ * t * t) for t in (0, .25, .5, .75, 1)]; lip += arc; P([tuple(o)] + arc[::-1], CREAM if i > 1 else MINT, w=.2)
        q = lambda g: g.at(0, 0, 0, ry=-s * PI / 2).at(s * X, 0, 0); R('rubber', q(surround(np.array([(z * s, y) for z, y in (lip if s > 0 else lip[::-1])]), 2.8, 1.2)), '#2c2e30', .4)
        R('rubber', box(1.6, 72, 1.8, .4, 1).at(s * X, 0, lean(36) + 6), '#2c2e30', .2)   # bar of the quarter light
        # Door card with pocket, winder and handle
        D = lambda m, g, t, w=.5: R(m, q(g.at(s * -180, 0, 0)), t, w); D('vinyl', box(78, 62, 1.6, .8, 2).at(0, -72, .4), '#e9dcc4', .6); D('vinyl', box(62, 20, 3.6, 1.6, 2).at(0, -68, 1.4), '#d9c8ab', .5); D('chrome', box(74, 1.2, .8, .3, 1).at(0, -34, 1.6), CHROME, .2)
        D('chrome', join(cyl(2.2, 2, 1.6, 14, .3).at(0, 0, 0, rx=PI / 2).at(-8, -24, 1), tube([(-8, -24, 3), (2, -27, 3.4), (3, -27.2, 6.4)], [.8, .7, 1.2], 7)), CHROME, .3); D('chrome', tube([(18, -20, 1), (18, -20, 3.6), (32, -20, 3.6), (32, -20, 1)], .9, 7), CHROME, .3)
    # Roof of the cab runs down to the head of the screen
    def sec(z, top): return [(x, y, z) for x, y in [(-X + 26 - 26 * math.cos(a), 84 + (top - 84) * math.sin(a)) for a in np.linspace(0, PI / 2, 6)] + [(X - 26 + 26 * math.sin(a), 84 + (top - 84) * math.cos(a)) for a in np.linspace(0, PI / 2, 6)]]
    rows_ = [sec(zh + 1, 87), sec(-190, 100), sec(-170, 107), sec(BULK - 4, 110)]; n = 12; R('vinyl', Geo([p for r in rows_ for p in r], [(a * n + k, a * n + k + 1, a * n + n + k + 1, a * n + n + k) for a in range(3) for k in range(n - 1)]), '#efe6d4', .6)
    # Screen: posts, rubber, header with two sun visors and the mirror
    S = lambda x, t, o=0.: (x, yf + (yh - yf) * t + o * .46, zf + (zh - zf) * t + o * .88)
    for s in (-1, 1): g = Geo([S(s * X, 0), S(s * sx, 0), S(s * sx, 1), S(s * X, 1)], [(0, 1, 2, 3)]); R('paint', g if s < 0 else flip(g), CREAM, .4)
    R('paint', Geo([S(-X, 1), S(X, 1), (X, 87, zh + 1), (-X, 87, zh + 1)], [(0, 1, 2, 3)]), CREAM, .3); lip = [S(x, t, .6) for x, t in ((-sx + 8, 0), (0, 0), (sx - 8, 0), (sx - 2, .03), (sx, .1), (sx, .5), (sx, .9), (sx - 2, .97), (sx - 8, 1), (0, 1), (-sx + 8, 1), (-sx + 2, .97), (-sx, .9), (-sx, .5), (-sx, .1), (-sx + 2, .03))]; R('rubber', tube(lip, 1.7, 6, True), '#2c2e30', .5); R('rubber', rod(S(0, 0, .4), S(0, 1, .4), 1.1, 6), '#2c2e30', .3)
    for x in (-54, 54): R('vinyl', cushion(56, 15, 2.2, .5, 5).at(0, -15, 0).at(0, 0, 0, rx=-.72).at(x, 85, -198), '#e4d6bb', .5)
    R('chrome', tube([(0, 85, -203), (0, 80, -204.6), (0, 73, -205)], .6, 6), CHROME, .2); R('satin', box(27, 7.4, 2.6, 1.2, 2).at(0, 0, 0, rx=.12).at(0, 66.4, -204), DARK, .4); R('chrome', sheet(25, 5.8).at(0, .8, 1.35).at(0, 0, 0, rx=.12).at(0, 66.4, -204), '#f4f7f8', .4)
    # Dashboard: painted steel, rolled front edge, worn where hands rest
    prof = [(-SCREEN[0][1] + 2, -7), (-252, -7.4), (-248, -10.6), (-244, -12)][1:] + [(-222, -12), (-199, -12), (-197.2, -12.5), (-196.2, -13.6), (-196, -15.4), (-197, -30), (-199.6, -41), (-204, -46), (-222, -49), (-252, -49)]; e = 114.6
    n = len(prof); xs = np.linspace(-e, e, 13 if near else 2); g = Geo([(x, y, z) for x in xs for z, y in prof], [(a * n + k, a * n + k + 1, a * n + n + k + 1, a * n + n + k) for a in range(len(xs) - 1) for k in range(n - 1)]); T('paint', g, MINT, 1.2)
    R('matte', Geo([(-X, FLOOR, -206), (X, FLOOR, -206), (X, -47, -206), (-X, -47, -206)], [(0, 1, 2, 3)]), '#3b413f', .3)
    if not near: seats(R, False, passenger); return
    gauges(R, 'hood' not in skip); wheel(R); seats(R, True, passenger)
    # Bonnet outside with wipers, and the vents that keep the screen clear
    v = [(x * k, y, z) for y, z, k in ((-7, -255, 1), (-9, -268, .98), (-15, -284, .93), (-28, -296, .86), (-52, -301, .82)) for x in np.linspace(-108, 108, 9)]; R('paint', Geo(v, [(r * 9 + c + 9, r * 9 + c, r * 9 + c + 1, r * 9 + c + 10) for r in range(4) for c in range(8)]), '#e98fa6', .3)
    for x, a in ((-70, .10), (30, .10)): R('rubber', tube([S(x, .0, -2.4), S(x + 34, .13 + a, -2.2)], .5, 5), '#26282a', .2); R('rubber', rod(S(x + 4, .10 + a, -1.2), S(x + 62, .13 + a, -1.2), .6, 5), '#1d1f20', .2)
    for x in (-60, 0, 60): R('matte', box(34, .3, 3, .1, 1).at(x, -11.2 + .1, -247.4, rx=.42), '#26312d', .2)


def gauges(R, hood=True):
    """Hood with three round instruments behind the wheel; radio, vents, knobs, glove box and ignition key along the face of the dashboard."""
    T = lambda m, g, t='#ffffff', w=1.: geo.add('props', m, g, t, w); arc = np.linspace(PI, 0, 11); sec = [(49 + 11 * np.sign(math.cos(a)) * abs(math.cos(a)) ** .6, -12.2 + 4.2 * abs(math.sin(a)) ** .7) for a in arc]; m = len(sec); zs = ((-218, .75, .1), (-214, .94, .8), (-209, 1, 1), (-199, 1, 1), (-195.6, .96, .8), (-194.6, .92, .2))
    if hood: T('paint', Geo([(49 + (x - 49) * k, -12.2 + (y + 12.2) * h, z) for z, k, h in zs for x, y in sec], [(a * m + k, a * m + m + k, a * m + m + k + 1, a * m + k + 1) for a in range(len(zs) - 1) for k in range(m - 1)]), MINT, 1.1)
    F = lambda m, g, x, y, t='#ffffff', w=.7: T(m, g.at(0, 0, 0, rx=-.07).at(x, y, -196.4), t, w)  # on the face, which leans back a little
    F('satin', box(38, 13, 2, .6, 2), 0, -33, '#2b2f31'); F('art_van_radio', sheet(24, 4.6).at(0, 0, 1.05), 0, -26.4, '#ffffff', 1.); [F('chrome', lathe([(2.3, 0), (2.1, 2.4), (1.5, 2.8), (0, 2.9)], 16).at(0, 0, 0, rx=PI / 2), x, -26.6 + 2.4 - 3, CHROME, .3) for x in (-15.4, 15.4)]; [F('satin', box(3.4, 1.8, 1.4, .3, 1).at(0, 0, 1.2), -7 + 3.6 * k, -31, '#efe6d2', .2) for k in range(5)]
    F('satin', box(56, 18, 1.4, 5, 3), 52, -32.4, '#2b2f31', .5)
    for x, y, r, a in ((52, -23.4, 7.4, 'art_van_speed'), (34, -23.8, 5, 'art_van_fuel'), (70, -23.8, 5, 'art_van_clock')): F(a, disc(r).at(0, 0, .9), x, y, '#ffffff', 1.2); F('chrome', lathe([(r, 0), (r + .2, .8), (r + .7, .9), (r + .9, 0)], 26).at(0, 0, 0, rx=PI / 2).at(0, 0, .7), x, y, CHROME, .4)
    for x in (-98, -30, 98): F('satin', box(13, 8, 1.4, .6, 1), x, -28, '#2b2f31', .4); [F('satin', box(11, .5, 1, .1, 1).at(0, 0, .8), x, -26.6 + 1.5 * k, '#59615e', .1) for k in range(5)]
    F('paint', box(46, 17, 1.2, 1, 2), -64, -35, '#a8dac7', .6); F('chrome', join(cyl(1.8, 1.7, 1.4, 14, .3).at(0, 0, 0, rx=PI / 2), box(3.6, .8, .8, .2, 1).at(0, -.4, 1.6)), -64, -22, CHROME, .3)
    for i, x in enumerate((21, 86, 91, 86, 91)): F('satin', lathe([(.7, 0), (.7, 1.6), (1.7, 2), (1.8, 2.8), (1.3, 3.3), (0, 3.5)], 14).at(0, 0, 0, rx=PI / 2), x, -18 - 7 * (i > 2), ['#efe6d2', '#efe6d2', '#c8483c', '#efe6d2', '#efe6d2'][i], .3)
    F('chrome', cyl(1.7, 1.7, .8, 16, .2).at(0, 0, 0, rx=PI / 2), 84, -36, CHROME, .3); F('metal', join(box(.4, 2.4, 3, .1, 1).at(0, -1.2, 1), lathe([(.5, -.2), (1.6, -.2), (1.6, .2), (.5, .2)], 14).at(0, 0, 0, rz=PI / 2).at(0, 0, 5)), 84, -36, '#d9c27a', .3)
    F('metal', tube([(0, -1.4, 5), (.6, -3, 5.2), (.2, -4.6, 4.6)], .2, 5), 84, -36, CHROME, .1); F('gloss', lathe([(0, -7), (.9, -6.4), (1.5, -3.4), (0, 0)], 12).at(.2, -4.6, 4.6), 84, -36, '#c99652', .3); F('gloss', ball(1.6, 12, 8).at(.2, -5.4, 4.6), 84, -36, '#f3a9c4', .3)
    for x, l in ((44, 1), (57, 1), (72, .6)): R('rubber', box(6, 8 * (1.4 if l < 1 else 1), 1.4, .4, 1).at(x, -80, -200, rx=-.5), '#26282a', .3); R('metal', rod((x, -77, -201), (x, -62, -206), .7, 6), DULL, .2)


def wheel(R):
    """Big thin cream wheel, two spokes and a horn ring, on its column with two stalks."""
    x, y, z, r = 52, 2, -186, 19; t = math.atan2(19, 22); q = lambda g: g.at(0, 0, 0, rx=t).at(x, y, z); T = lambda m, g, c, w=1.: geo.add('props', m, q(g), c, w)
    a = np.linspace(0, 2 * PI, 41)[:-1]; T('gloss', tube([(math.cos(k) * r, 0, math.sin(k) * r) for k in a], [1.25 if i % 2 else 1.15 for i in range(40)], 8, True), '#f0e6cf', 1.4); T('chrome', tube([(math.cos(k) * 10.6, .2, math.sin(k) * 10.6) for k in a[::2]], .34, 6, True), CHROME, .4)
    for s in (-1, 1): T('gloss', tube([(s * 3, -1, .4), (s * 8, -1.2, .2), (s * 13, -.6, 0), (s * 18.6, 0, 0)], [1.7, 1.1, .9, 1.1], 7), '#f0e6cf', .6)
    T('gloss', tube([(0, -1, 3), (0, -1.1, 9), (0, 0, 18.6)], [1.7, 1, 1.1], 7), '#f0e6cf', .5); T('gloss', lathe([(4.4, -3.4), (4.8, -1), (4, .8), (2.6, 1.5), (0, 1.8)], 24), '#f0e6cf', .7); T('art_van_badge', disc(2.7).at(0, 0, 0, rx=-PI / 2).at(0, 1.62, 0), '#ffffff', .8); T('paint', lathe([(3.4, -27), (3.4, -4), (4.2, -3.6)], 18), MINT, .5)
    for s, c in ((-1, 1), (1, 1)): T('satin', tube([(s * 3, -6, 0), (s * 11, -5, -.6), (s * 17, -4, -1.4)], [.6, .5, .95], 7), DARK, .3)


def seat(R, x, near=True, fold=False, c='#cf7f9d'):
    """One seat; x is its middle. fold: backrest laid forward on the cushion."""
    k = 7 if near else 3; R('satin', box(46, 26, 42, 1, 1).at(x, FLOOR, -154), '#59625f', .2); R('vinyl', cushion(52, 17, 50, 2.4, k).at(x, FLOOR + 27, -154), c, .7); b = (lambda g: g.at(0, 0, 0, rx=-PI / 2 + .03).at(x, -38.4, -122)) if fold else lambda g: g.at(0, 0, 0, rx=-.10).at(x, -50, -131)
    R('vinyl', b(cushion(50, 60 if fold else 90, 11, 2.4 if not fold else 1, k)), c, .9)
    if not near or fold: return
    for u in (-12.5, 0, 12.5): R('vinyl', b(box(.5, 62, 1, .2, 1).at(u, 12, 7.4)), '#a95f7c', .2); R('vinyl', box(.5, 1, 36, .2, 1).at(x + u, -44.4, -154), '#a95f7c', .1)
    R('vinyl', b(tube([(math.copysign(abs(math.cos(a)) ** .35, math.cos(a)) * 23.4, 45 + math.copysign(abs(math.sin(a)) ** .35, math.sin(a)) * 43, 4.6) for a in np.linspace(0, 2 * PI, 33)[:-1]], .5, 5, True)), '#f3ead6', .3)
def seats(R, near, passenger=True):
    """Both seats, the box over the engine between them, gear lever and handbrake low in front of it."""
    seat(R, 52, near); passenger and seat(R, -52, near, passenger == 'fold')
    R('rubber', box(44, 34, 64, 4, 3).at(0, FLOOR, -154), '#4a4f4d', .6); R('metal', rod((14, -40, -197), (15, -34, -184), .7, 7), CHROME, .3); R('gloss', ball(2.4, 14, 9).at(15.2, -35.6, -182.6), '#f0e6cf', .3)
    if near: R('chrome', tube([(-26, -78, -196), (-26, -66, -188), (-26, -62, -182)], [1, 1, 1.4], 7), CHROME, .2)


# ---------------------------------------------------------------- outside
def street(R, part='both', seed=3):
    """An evening street: pavement and a green on the hatch's side with a gap where the sun comes through, houses, trees, parked cars; road before and behind. Simple shapes, seen through windows only."""
    rng = np.random.default_rng(seed); G = lambda m, g, t='#ffffff', w=.06: R(m, g, t, w); Y = GROUND
    def flat(x0, x1, z0, z1, y, c, m='matte'): G(m, rect(x0, x1, z0, z1, y), c)
    flat(-1500, 1500, -1500, 1500, Y - 14, '#b7d07c', 'lawn'); flat(-420, 150, -1500, 1500, Y - 11, '#8d8c8c', 'tarmac'); [flat(*b, -1500, 1500, Y, '#cfc6b6', 'flags') for b in ((150, 300), (-570, -420))]
    for x in (150, -420): G('matte', box(12, 12, 3000, 0).at(x + (6 if x > 0 else -6), Y - 11.4, 0), '#cfcabd')
    for i in range(15): flat(-141, -129, -1400 + i * 190, -1300 + i * 190, Y - 10.6, '#e9e6da')
    flat(96, 106, -1300, -200, Y - 10.6, '#c9c4b4')
    def tree(x, z, h, r, c, near=False):
        """Trunk with a fork and a crown of leafy lumps, lit from above and dark underneath."""
        G('matte', tube([(x, Y, z), (x + 2, Y + h * .3, z + 3), (x + 4, Y + h * .55, z)], [r * .15, r * .10, r * .07], 7), '#6b5444'); [G('matte', tube([(x + 3, Y + h * .4, z), (x + s * r * .3, Y + h * .62, z + s * r * .22)], [r * .06, r * .03], 5), '#6b5444') for s in (-1, 1)]; ph = rng.uniform(0, 6.28, 6); base = Y + h * .42; l = lin(c)
        for k in range(5 if near else 3):
            a, q = k * 2.4 + ph[0], (.60 if k > 1 else .80) * r * rng.uniform(.85, 1.05); o = 0 if k == 0 else r * .62; g = ball(q, 13 if near else 11, 8 if near else 7, .9); u = g.v / q; g.v *= (1 + .08 * np.sin(u[:, 0] * 4 + ph[1] + k) * np.sin(u[:, 2] * 4 + ph[2]) + .06 * np.sin(u[:, 1] * 5 + ph[3] + k * 2))[:, None]
            g = g.at(x + math.cos(a) * o, base + r * (.55 if k == 0 else rng.uniform(-.05, .7)), z + math.sin(a) * o); geo.add('room', 'leaves', g, grad(g, lambda px, py, pz, s=rng.uniform(.85, 1.15): l * s * (.45 + .75 * min(1, max(0, (py - base) / r / 1.8)))), .1, 85)
    def house(x, z, w, d, h, wall, roof, door, ry, clad='planks'):
        q = lambda g: g.at(x, Y, z, ry=ry); G(clad, q(box(w, h, d, 0)), wall); G('bricks', q(box(w + 6, 22, d + 6, 0)), '#e8d8cc'); e, t = 24, h + w * .34; sl = (t - h) / (w / 2); G(clad, q(slab([(-w / 2, h), (w / 2, h), (0, t)], d, 0)), wall)
        for s in (-1, 1): G('shingles', q(box(math.hypot(w / 2 + e, (w / 2 + e) * sl), 9, d + 46, 0).at(0, 0, 0, rz=-s * math.atan(sl)).at(s * (w / 4 + e / 2), t - (w / 4 + e / 2) * sl, 0)), roof); G('matte', q(slab([(0, t - 10), (0, t + 6), (s * (w / 2 + e), h - e * sl + 6), (s * (w / 2 + e), h - e * sl - 10)][::s], 5, 0).at(0, 0, d / 2 + 24)), '#f3eee2')
        G('bricks', q(box(36, 96, 36, 0).at(w * .28, t - 74, -d * .1)), '#e9cfc4'); G('matte', q(box(42, 6, 42, 0).at(w * .28, t + 20, -d * .1)), '#b9b0a4')
        for u in (-.29, .29):
            for v in (.16, .62):
                if u > 0 and v < .5: continue
                a, b = w * .13, h * .26; G('matte', q(box(a * 2 + 12, b + 12, 5, 0).at(u * w, h * v - 6, d / 2 + 1)), '#f4f0e4'); G('gloss', q(quad(a * 2, b).at(u * w, h * v, d / 2 + 3.7)), rng.choice(['#3c5162', '#4c6474', '#f0bd6a'])); G('matte', q(box(3, b, 1.4, 0).at(u * w, h * v, d / 2 + 4)), '#f4f0e4'); G('matte', q(box(a * 2, 3, 1.4, 0).at(u * w, h * v + b * .5, d / 2 + 4)), '#f4f0e4'); G('matte', q(box(a * 2 + 20, 5, 12, 0).at(u * w, h * v - 10, d / 2 + 4)), '#e4dfd2')
                if v < .5: G('leaves', q(box(a * 2, 13, 13, 4, 1).at(u * w, h * v - 6, d / 2 + 12)), '#d98fa0')
        G('matte', q(box(w * .19, h * .42, 6, 0).at(.27 * w, 0, d / 2 + 1)), '#f4f0e4'); G('gloss', q(quad(w * .15, h * .39).at(.27 * w, 0, d / 2 + 4.4)), door); G('flags', q(box(w * .3, 14, 46, 0).at(.27 * w, 0, d / 2 + 23)), '#d4cdbf'); G('matte', q(slab([(-w * .17, h * .45), (w * .17, h * .45), (0, h * .56)], 40, 0).at(.27 * w, 0, d / 2 + 20)), roof)
    H = [('#f3cf7c', '#5b7089', '#c0453a'), ('#ecb5c4', '#6d5b80', '#f3ead2'), ('#f4f1e8', '#4d8497', '#2a7f96'), ('#ffffff', '#7a5a4e', '#3f6f5c', 'bricks'), ('#c9d6c4', '#5c6670', '#d9a441'), ('#ead9b8', '#8a5a48', '#31505f')]
    for i, (z, w) in enumerate(((-1240, 330), (-820, 350), (-380, 340), (20, 320), (610, 360), (1040, 340))): p = H[i % 6]; house(900 + (i % 2) * 40, z, w, 300, 290 + 24 * (i % 3), *p[:3], -PI / 2, *p[3:])
    for i, (z, w) in enumerate(((-1300, 340), (-880, 350), (-440, 330), (-20, 350), (420, 340), (900, 340))): p = H[(i + 3) % 6]; house(-930, z, w, 300, 300 + 20 * (i % 3), *p[:3], PI / 2, *p[3:])
    for x, z, h, r, c, n in ((390, -290, 430, 125, '#b6cf6e', 1), (560, -640, 460, 150, '#a3c266', 1), (330, -900, 420, 130, '#c2cf72', 0), (610, 60, 350, 105, '#bccb6c', 1), (560, 660, 470, 150, '#a9c468', 1), (-640, -260, 430, 130, '#b6cf6e', 0), (-650, -760, 460, 140, '#c2cf72', 0), (-640, 260, 420, 130, '#a3c266', 0), (330, -1300, 440, 140, '#a3c266', 0), (-600, -1240, 460, 150, '#b6cf6e', 0), (370, 1080, 440, 140, '#a9c468', 0), (-660, 800, 440, 140, '#bccb6c', 0)):
        if part == 'shop' or (x, z) not in ((390, -290), (330, -900), (-640, -260), (330, -1300)): tree(x, z, h, r, c, n)   # not in the way of who looks out of the windscreen
    if part != 'shop':   # the road ends at a row of houses: what stands ahead of the van
        for x, w, k in ((-560, 330, 3), (-190, 300, 0), (150, 310, 5), (500, 330, 1)): p = H[k]; house(x, -1420, w, 240, 330 + 26 * (k % 3), *p[:3], 0, *p[3:])
        house(560, -560, 340, 300, 300, *H[2][:3], -PI / 2 + .25)
    for z0, z1 in ((-1400, -160), (430, 1200)): G('leaves', box(38, 78, z1 - z0, 12, 2).at(735, Y - 14, (z0 + z1) / 2), '#8fae5c')
    for k in range(26): z = -150 + k * 23; G('matte', slab([(-6, 0), (6, 0), (6, 48), (0, 55), (-6, 48)], 3, 0).at(0, 0, 0, ry=PI / 2).at(735, Y - 12, z), '#f3efe4')
    for y in (10, 32): G('matte', box(2, 5, 600, 0).at(737, Y + y - 10, 137), '#ded8ca')
    # a bench, lamp posts and a bin on the pavement, cars ahead, behind and across the road
    for z in (228,): [G('matte', box(9, 3, 110, 0).at(330 + 11 * k, Y + 40, z), '#a5764e') for k in range(3)]; [G('matte', box(3, 7, 110, 0).at(364, Y + 56 + 11 * k, z), '#a5764e') for k in range(2)]; [G('matte', box(36, 42, 5, 0).at(345, Y, z + s * 44), '#2f3335') for s in (-1, 1)]
    G('satin', lathe([(17, 0), (19, 4), (21, 62), (23, 64), (23, 68), (15, 80), (0, 82)], 14).at(330, Y, -96), '#3f6a58')
    for x, z in ((284, -360), (284, 420), (-556, -560)): s = 1 if x > 0 else -1; G('satin', tube([(x, Y, z), (x, Y + 330, z), (x - s * 20, Y + 360, z), (x - s * 60, Y + 364, z)], [6, 4, 3.4, 3], 7), '#3c4a46'); G('satin', box(40, 9, 16, 2, 1).at(x - s * 74, Y + 356, z), '#3c4a46')
    def car(x, z, c, ry=0.):
        """Small family car, nose to +z of its own; bumpers, lamps, dark glass all round."""
        q = lambda g: g.at(x, Y - 11, z, ry=ry); turn = lambda g: g.at(0, 0, 0, ry=-PI / 2); G('gloss', q(turn(slab([(-200, 30), (-207, 40), (-204, 74), (-192, 84), (-120, 92), (120, 94), (190, 86), (206, 74), (208, 40), (200, 30)], 158, 9))), c); G('gloss', q(turn(slab([(-122, 90), (-74, 136), (-60, 141), (62, 141), (78, 137), (128, 90)], 138, 11))), c); D = '#26343c'
        for s in (-1, 1): G('gloss', q(turn(slab([(-104, 95), (-68, 130), (64, 131), (108, 95)], 1, 0)).at(s * 69.6, 0, 0)), D); [(G('rubber', q(cyl(33, 33, 20, 14, 0).at(0, 0, 0, rz=PI / 2).at(s * 70 + 10, 33, zz)), '#1e2022'), G('satin', q(cyl(19, 17, 1.6, 12, 0).at(0, 0, 0, rz=-s * PI / 2).at(s * 80, 33, zz)), '#c9cdce')) for zz in (-128, 128)]
        for s, y0_, z0_, y1_, z1_ in ((1, 96, 124, 134, 82), (-1, 96, -119, 134, -77)): g = Geo([(-60, y0_, z0_), (60, y0_, z0_), (54, y1_, z1_), (-54, y1_, z1_)], [(0, 1, 2, 3)]).at(0, 1.6, s * 1.6); G('gloss', q(g if s > 0 else flip(g)), D)
        for s, k in ((1, '#f3efe0'), (-1, '#b8322c')): G('satin', q(box(150, 13, 8, 3, 1).at(0, 38, s * 209)), '#cfd3d4'); [G('gloss', q(box(26, 13, 4, 2, 1).at(u, 62, s * 207)), k) for u in (-58, 58)]; G('matte', q(box(44, 11, 2, 0).at(0, 54, s * 208)), '#e9e4d2')
    car(52, -720, '#4a86a6', PI); car(50, 820, '#7d9a78', PI)
    if part != 'shop': car(48, -1210, '#c9604a', PI); car(-318, -330, '#e2d9c0')
    # Painted distance all the way round, from below the horizon to overhead: u 0 is behind the van, a quarter the hatch's side, half the way ahead
    n = 28; rows_ = ((-260, 1560, 0), (760, 1560, .5), (1500, 1250, .82), (1900, 500, 1)); a = [PI * (2 * k / n - .5) for k in range(n + 1)]; v = [(math.cos(k) * r, y, -math.sin(k) * r) for y, r, _ in rows_ for k in a]; m = n + 1
    g = Geo(v, [(j * m + k, j * m + k + 1, j * m + m + k + 1, j * m + m + k) for j in range(3) for k in range(n)]); g.uv = np.array([(u / n, rows_[j + t][2]) for j in range(3) for k in range(n) for u, t in ((k, 0), (k + 1, 0), (k + 1, 1), (k, 1))], float); g = g if inward(g) else flip(g); R('sky', g, '#ffffff', .1)
def inward(g): p = g.v[list(g.f[0])]; return np.cross(p[1] - p[0], p[2] - p[0]) @ p.mean(0) < 0


def dress(R, part, skip):
    """Signs of the person who works here, on walls and shelves and in the gap under the counter, out of every race's way."""
    P = dict(page='room', w=.5); W = PI / 2; hook = lambda x, y, z, ry: R('chrome', tube([(0, 2, 0), (0, 0, 1.6), (0, -1.4, 3), (0, 0, 4)], .4, 6).at(x, y, z, ry=ry), CHROME, .1)
    if part != 'cab':
        # over the freezer: price board for the people at the hatch, rail with tools, a drawing somebody was given
        prices(-112.2, 63, 13, ry=W, wide=44, h=26, **P); notes(-114.4, 66, 56, ry=W, i=3, wide=13, h=13, **P); notes(-114.4, 45, 163, ry=W, i=1, wide=10, h=10, **P)
        R('chrome', rod((-111.5, 88, 72), (-111.5, 88, 90), .5, 7), CHROME, .1); [hook(-112, 87, z, W) for z in (74, 81, 88)]; [R('chrome', join(rod((-109.4, 87, z), (-109.4, 70, z), .5, 7), g.at(-109.4, 66, z)), CHROME, .2) for z, g in ((74, ball(3, 14, 8, .7)), (81, box(1, 7, 5, .3, 1)), (88, ball(2.4, 12, 8, 1.3)))]
        # the shelves
        if 'shelf' not in skip: cups(-104, 57.2, -94, n=2, col='#a9dcc0', **P); cups(-104, 57.2, -106, n=3, **P); radio(-102, 57.2, 112, ry=W, **P); carton_(-102, 57.2, 170, ry=W, wide=32, h=20, d=20, **P); napkinpile(-103, 57.2, 142, ry=.2, **P); mug(-104, 57.2, 131, ry=2.2, **P)
        # by the doorway: clock over it, permit and the shopping list beside the counter; at the back an apron on its hook, stickers on the doors
        R('art_van_clock', disc(8).at(0, 102, BULK + 1.4), '#ffffff', .6); R('chrome', lathe([(7.8, 0), (8, 1.8), (9, 1.8), (9.4, 0)], 26).at(0, 0, 0, rx=W).at(0, 102, BULK + .1), CHROME, .3); permit(100, 46, BULK + .2, wide=15, h=20, **P); notes(94, 28, BULK + .3, i=1, wide=10, h=10, **P); notes(106, 27, BULK + .3, i=2, wide=9, h=9, rz=.05, **P)
        apron(-100, 80, BACK - .6, ry=PI, **P); hook(-100, 80, BACK, PI); [stickers(x, y, BACK - 1.1, ry=PI, rz=a, i=i, r=r, **P) for x, y, i, r, a in ((70, 17, 0, 5, .1), (59, 14, 2, 4, -.2), (22, 84, 1, 4, .15))]
        if 'counter' not in skip:  # in the open bay under the counter: crates and a box
            crate(78, FLOOR + 9.2, 2, ry=-W, **P); carton_(77, FLOOR + 33.4, 4, ry=-W + .08, wide=32, h=18, d=24, lab=0, **P); carton_(76, FLOOR + 51.6, 0, ry=-W - .05, wide=28, h=16, d=22, **P)
        if 'chest' not in skip: [stickers(-25.7, y, z, ry=W, rz=a, i=i, r=r, **P) for z, y, i, r, a in ((-2, -22, 1, 7, .1), (13, -30, 0, 6, -.15), (2, -38, 2, 5, .3))]


def shell(L, part='both', skip=(), chest='far', sink=True, passenger=True):
    R = lambda m, g, t='#ffffff', w=.8: geo.add('room', m, g, t, w); skip = {skip} if isinstance(skip, str) else set(skip)
    body(R, part, skip); hatch(R, skip); counters(R, part, skip, sink)
    if 'chest' not in skip: chest_freezer(R, chest == 'near', chest == 'shut'); chest == 'shut' or lids(R)
    if 'shelf' not in skip and part != 'cab': overhead(R)
    if 'lights' not in skip: [bulbs(R, x, n=12 if part != 'cab' else 6) for x in (-100, 100)]
    if 'cab' not in skip: cab(R, part, skip, passenger and 'passenger' not in skip and passenger)
    if 'dress' not in skip: dress(R, part, skip)
    if 'outside' not in skip: street(R, part)


MATS = {'paint': ('enamel', 90, .3, 0, .5), 'steel': ('steel', 60, .34, .55, .35), 'chrome': (None, 30, .12, 1, 0), 'tread': ('tread', 30, .5, .35, .9), 'frost': ('frost', 34, .38, 0, .8), 'wafer': ('wafer', 7.2, .7, 0, .9), 'cream': ('icecream', 11, .5, 0, .8),
        'cotton': ('linen', 26, 1, 0, .8), 'vinyl': ('peel', 14, .46, 0, .35), 'fuzz': ('wool', 9, 1, 0, .5), 'glass': (None, 30, .05, 0, 0), 'globe': (None, 30, .12, 0, 0), 'sauce': (None, 30, .1, 0, 0),
        'leaves': ('leafage', 120, .9, 0, 1.), 'planks': ('siding', 150, .7, 0, .8), 'shingles': ('shingle', 190, .8, 0, .8), 'bricks': ('brick', 120, .9, 0, .8), 'tarmac': ('asphalt', 260, .95, 0, .6), 'lawn': ('grass', 260, 1, 0, .8), 'flags': ('flags', 190, .9, 0, .8)}   # outside
ART = {'art_van_speed': '#2a2e30', 'art_van_fuel': '#2a2e30', 'art_van_clock': '#e9dfc6', 'art_van_radio': '#d9b878', 'art_van_badge': '#e58fb2', 'art_van_prices': '#e9dcc0', 'art_van_menu': '#2f3a38', 'art_van_stickers': '#e6b7a6', 'art_van_labels': '#e6cfae', 'art_van_notes': '#efe6cf', 'art_van_till': '#8fae8a', 'art_van_boxes': '#dcb98a', 'art_van_permit': '#e8e2d0', 'art_van_napkin': '#f3ede0'}
