"""The attic: a long boarded roof full of things nobody could throw away, modelled around src/races/attic.ts.

The ridge runs along x. Furniture is about half real size, like the living room.
"""
import math, sys, numpy as np
from geo import *
from room_living import put, uvcm, grain, art, book, leaf, pillow, piping, lap_views

PI = math.pi
X, Z, KNEE, RIDGE = 195, 90, 24, 130
LEAN = math.atan2(Z, RIDGE - KNEE); LONG = math.hypot(Z, RIDGE - KNEE)      # the roof's angle from upright, and its length from eaves to ridge
RUN, RISE = math.sin(LEAN), math.cos(LEAN)
TRUSSES = [-135, -80, -25, 30, 85, 140]
WY, WR = 78, 19                                                            # round window in the end wall
SKYLIGHTS = [(-183.3, -146.7), (-110, -73.3), (-9, 27.6), (100.8, 137.5)]                     # x from and to, on the side away from the sun
ROWS = 15; ROW = LONG / ROWS; SKY_ROWS = (7, 10); HOLE = (-62, -48, 9)       # broken place: x from, x to, row
PANO = (10, 48, 14)
VIEWS = [
    ((-16, 33, 47), (90, 40, 20), 66),        # start: down the attic to the round window
    ((140, 44, -20), (60, 24, -36), 70),      # through the wardrobe
    ((66, 19, -34), (0, 14, -52), 66),        # low over the train
    ((-10, 86, -4), (-120, 78, 4), 66),       # among the king posts, birdcage ahead
    ((-172, 52, -46), (-70, 16, -40), 66),    # down to the ladder and the tea chests
    ((-90, 20, -46), (-20, 26, 20), 66),      # through the gilt frame to the horse
    ((184, 58, 40), (-60, 10, -20), 66),      # whole room from the window end
]
SUN = {'color': [1, .76, .48], 'strength': 26.0}
SKY = {'color': [.74, .87, 1], 'radiance': 7.0}
AMBIENT = .02
MATS = {'gilt': (None, 30, .34, .9, 0), 'plank': ('oak', 74, .82, 0, .8), 'hide': (None, 30, .55, 0, 0)}
ART = {'art_atticportrait': '#7d6546', 'art_atticsea': '#57624f', 'art_attictea': '#b8925f', 'art_atticbox': '#e39a2c', 'art_atticnews': '#c9b78e', 'art_atticlabelA': '#5f8a86', 'art_atticlabelB': '#b05a3c'}
TIMBER, BOARD, LIME, FLOOR = '#b08c70', '#d9c2a6', '#d6ccb9', '#d9cbb8'
BRASS, IRON = '#c89a4e', '#3b3633'


def lamps(L):
    """Daylight from the skylights, bulbs, the dolls' house windows, and a few big faint fills standing in for light the dusty air scatters: corners stay moody but never black."""
    y = KNEE + RISE * ROW * 8.5; z = -(Z - RUN * ROW * 8.5)
    return [dict(type='area', pos=((a + b) / 2, y + 1.5, z - 1.2), size=(b - a - 3, ROW * 3 - 3), dir=(0, -RUN, RISE), color='#d9e7ff', radiance=42) for a, b in SKYLIGHTS] + \
           [dict(type='point', pos=(x, 49, z), size=1.7, dir=(0, -1, 0), color='#ffc07a', radiance=r) for x, z, r in ((-6, 6, 190), (-150, 36, 300))] + \
           [dict(type='point', pos=(x, y, z), size=13, dir=(0, -1, 0), color='#f3e2cc', radiance=r) for x, y, z, r in ((-160, 66, 0, 1.4), (-52, 66, 0, 1.8), (14, 52, -34, 1.5), (62, 62, 14, 2.6), (150, 54, 26, 3.4))] + \
           [dict(type='area', pos=(-166, 11, -68.4), size=(21, 13), dir=(0, -.12, 1), color='#ffb668', radiance=9), dict(type='point', pos=(111, 61, -23), size=2, dir=(0, -1, 0), color='#ffc07a', radiance=120)] + \
           [dict(type='point', pos=(-39, 25, -75), size=1, dir=(0, 1, 0), color='#ffb668', radiance=260), dict(type='point', pos=(180, 51.5, -39), size=.7, dir=(0, 1, 0), color='#ffb668', radiance=330)]


# ---------------------------------------------------------------- shell
def roofquad(s, x0, x1, t0, t1, off, flip=False):
    """Flat piece of the sloping roof between two distances up from the eaves; off is how far it stands into the room."""
    v = []
    for x, t in ((x0, t0), (x1, t0), (x1, t1), (x0, t1)): v.append((x, KNEE + RISE * t - off * RUN, s * (Z - RUN * t - off * RISE)))
    f = (0, 1, 2, 3) if (s < 0) != flip else (0, 3, 2, 1); uv = np.array([(v[i][0], (t0, t0, t1, t1)[i]) for i in f]); return Geo(v, [f], uv)


def onroof(g, s, x, t, off):
    """Places a piece modelled upright (y along the slope, +z into the room) on one side of the roof."""
    g = g if s < 0 else g.at(ry=0); a = -s * LEAN
    if s > 0: g = g.at(ry=PI)
    return g.at(x=x, y=KNEE + RISE * t - off * RUN, z=s * (Z - RUN * t - off * RISE), rx=a)


def wood(m, g, c, w=1.0, k=1.5, page='room'): add(page, m, grain(g, k), c, w)


def shade(c, r, d=.16):
    """The same colour, a bit lighter or darker: no two boards age alike."""
    v = lin(c) * (1 + r.uniform(-d, d)) * (1 + r.uniform(-.04, .04, 3)); s = np.where(v <= .0031308, v * 12.92, 1.055 * np.clip(v, 0, 1) ** (1 / 2.4) - .055)
    return '#' + ''.join('%02x' % int(np.clip(q * 255, 0, 255)) for q in s)


def inplank(uv, r):
    """Slides a board's grain inside one board of the oak picture, so its printed joints do not show."""
    uv = uv - (0, uv[:, 1].min()); return np.c_[uv[:, 0] + r.uniform(0, 70), uv[:, 1] * min(1, 11 / uv[:, 1].max()) + .7 + 12.33 * int(r.integers(6))]


def segments(s, row):
    """Stretches of roof in this row that are really there."""
    holes = [(a, b) for a, b in SKYLIGHTS] if s < 0 and SKY_ROWS[0] <= row < SKY_ROWS[1] else [HOLE[:2]] if s > 0 and row == HOLE[2] else []
    at, out = -X, []
    for a, b in holes: out.append((at, a)); at = b
    return out + [(at, X)]


def roof(r):
    for s in (-1, 1):
        for row in range(ROWS):
            t0, t1 = row * ROW, (row + 1) * ROW
            for a, b in segments(s, row):
                add('room', 'matte', roofquad(s, a, b, t0, t1, -1.2), '#1c1512', .1); add('room', 'matte', roofquad(s, a, b, t0, t1, -1.6, True), '#1c1512', .02)
                x = a
                while x < b - .1:
                    e = min(b, x + r.uniform(46, 92)); e = b if b - e < 18 else e
                    bare = r.uniform() < .13; g = roofquad(s, x + .12, e - .12, t0 + .14, t1 - .14, r.uniform(-.25, .1)); g.uv = inplank(g.uv, r); add('room', 'plank' if bare else 'plaster', g, shade(BOARD if bare else LIME, r, .2), .8); x = e
        # rafters, left out where a skylight is
        for i in range(22):
            x = -X + 3 + i * (2 * X - 6) / 21
            if any(abs(x - q) < 5 for q in TRUSSES): continue
            cut = s < 0 and any(a - 1 < x < b + 1 for a, b in SKYLIGHTS); parts = [(0, SKY_ROWS[0] * ROW - 2), (SKY_ROWS[1] * ROW + 2, LONG)] if cut else [(0, LONG)]
            for a, b in parts: wood('plank', onroof(box(3.2, b - a, 4, .35, 1), s, x, a, 1.8), shade(TIMBER, r))
        for t in (LONG * .5,):   # purlin, let into the rafters
            for q in range(5): a = -X + q * 78; wood('plank', box(77.6, 4.4, 4.6, .4, 1).at(rx=-s * LEAN).at(a + 39, KNEE + RISE * t - 2.4 * RUN - 2, s * (Z - RUN * t - 2.4 * RISE)), shade(TIMBER, r))
    wood('plank', box(2 * X, 6, 3, .3, 1).at(0, RIDGE - 8.5, 0), TIMBER)
    # Slates seen round the hole, slipped on their nails
    a, b, row = HOLE; tm = (row + .5) * ROW
    for i, (dx, dt, rz) in enumerate(((-7.5, -4, .12), (6, -5, -.2), (8, 3, .06), (-8.4, 3, -.05), (0, -6.6, .03))): add('room', 'matte', onroof(box(8.6, 6, .5, .1, 1).at(rz=rz), 1, (a + b) / 2 + dx, tm + dt - 3, -1.3), shade('#56616b', r))
    for x, w, l, rz in ((a + 1.2, 2.2, 5, .06), (b - 1, 2, 6.4, -.08), (a + 4.4, 1.6, 2.6, .2)): wood('plank', onroof(box(w, l, .6, 0).at(rz=rz), 1, x, row * ROW, -.2), shade(BOARD, r))
    # Skylights: lining, iron frame, one bar, stay
    for a, b in SKYLIGHTS:
        t0, t1, m, w, h = SKY_ROWS[0] * ROW, SKY_ROWS[1] * ROW, (a + b) / 2, b - a, ROW * 3; P = lambda g, c='#e9e2d2', k='satin': add('room', k, onroof(g, -1, m, t0, 0), c)
        for q in (-1, 1): P(box(1.4, h + 2, 5, .2, 1).at(q * (w / 2 - .4), -1, -1)); P(box(1, h, 1.4, .2, 1).at(q * (w / 2 - 1.8), 0, -3), IRON, 'metal')
        for y in (-1.4, h): P(box(w + 1, 1.5, 5, .2, 1).at(0, y, -1))
        for y in (.4, h - 1.4): P(box(w - 3, 1, 1.4, .2, 1).at(0, y, -3), IRON, 'metal')
        for q in (-1, 1): P(box(.7, h, 1, .15, 1).at(q * w / 6, 0, -3), IRON, 'metal')
        P(tube([(0, 2, -2), (0, 1, .5), (0, -5, 1.4)], .3, 6), IRON, 'metal')
        g = onroof(sheet(w + 60, h + 130).at(0, -95, 0), -1, m, t0, -16); add('room', 'sky', g, '#ffffff', .02)
    g = onroof(sheet(110, 70).at(0, -35, 0), 1, (HOLE[0] + HOLE[1]) / 2, tm, -14); add('room', 'sky', g, '#ffffff', .02)


def gable(end, r):
    """End wall of limewashed plaster; the sunny one has a round window."""
    pts = [(-Z, -1), (Z, -1), (Z, KNEE), (0, RIDGE), (-Z, KNEE)]; x = end * X
    side = lambda g, d=0: g.at(x=x - end * d, ry=-end * PI / 2)
    if end < 0: add('room', 'plaster', side(Geo([(a, b, 0) for a, b in pts], [(0, 1, 2, 3, 4)], np.array(pts, float))), '#cfc3ad'); return
    n = 60; v, f, uv = [], [], []
    def edge(a):   # from the window's middle out to the edge of the wall
        d = np.array([math.cos(a), math.sin(a)]); best = 1e9
        for i in range(5):
            p, q = np.array(pts[i], float) - (0, WY), np.array(pts[(i + 1) % 5], float) - (0, WY); m = np.array([d, p - q]).T
            if abs(np.linalg.det(m)) < 1e-9: continue
            k, u = np.linalg.solve(m, p)
            if k > 0 and -1e-6 <= u <= 1 + 1e-6: best = min(best, k)
        return d * best + (0, WY)
    ang = sorted(list(np.linspace(0, 2 * PI, n, False)) + [math.atan2(b - WY, a) % (2 * PI) for a, b in pts]); m = len(ang)
    for a in ang: v += [(math.cos(a) * WR, WY + math.sin(a) * WR, 0), (*edge(a), 0)]
    for i in range(m): j = (i + 1) % m; q = (2 * i, 2 * i + 1, 2 * j + 1, 2 * j); f.append(q); uv += [v[k][:2] for k in q]
    add('room', 'plaster', side(Geo(v, f, np.array(uv))), '#d6cab3')
    # Reveal, wooden ring, spokes, brass catch
    W = lambda g, c='#ece5d6', k='satin': add('room', k, side(g), c)
    ring = lambda ro, ri, z0, z1: [(ro, z0), (ro, z1), (ri, z1), (ri, z0)]
    W(Geo(*(lambda a: ([(math.cos(q) * WR, WY + math.sin(q) * WR, z) for z in (0, -9) for q in a], [(i, (i + 1) % 60, 60 + (i + 1) % 60, 60 + i) for i in range(60)]))(np.linspace(0, 2 * PI, 60, False))), '#e6dfcf', 'plaster')
    W(lathe(ring(WR + 3.4, WR - .2, 0, 1.6) + [(WR + 3.4, 0)], 60).at(rx=PI / 2).at(y=WY)); W(lathe(ring(WR, WR - 2.2, -1, 1), 60).at(rx=PI / 2).at(y=WY, z=-6))
    W(lathe(ring(6.6, 5.4, -.8, .8), 32).at(rx=PI / 2).at(y=WY, z=-6))
    for i in range(8): a = i * PI / 4; W(box(1.1, WR - 7, 1.4, .2, 1).at(0, 6, 0).at(rz=a).at(y=WY, z=-6))
    W(box(2 * WR - 4, 1.6, 8, .4).at(0, WY - WR - 2.6, 2)); wood('plank', side(box(44, 2.4, 6, .3, 1).at(0, WY - WR - 5, 1.4)), TIMBER)
    add('room', 'sky', sheet(420, 260).at(x + 110, -40, 40, ry=-PI / 2), '#ffffff', .02)


def shell(r):
    # Wide floorboards with dark gaps and worn paths
    add('room', 'matte', sheet(2 * X, 2 * Z).at(0, -.25, Z, rx=-PI / 2), '#1b1411', .3); n = 14; w = 2 * Z / n
    for i in range(n):
        x = -X
        while x < X - .1:
            e = min(X, x + r.uniform(60, 120)); e = X if X - e < 24 else e; z = -Z + (i + .5) * w
            g = sheet(e - x - .3, w - .32); g.uv = inplank(g.uv * (e - x, w), r); add('room', 'plank', g.at(0, 0, w / 2, rx=-PI / 2).at((x + e) / 2, r.uniform(-.06, .05), z), shade(FLOOR, r, .2), 1.4)
            for q in (x + 1.6, e - 1.6):
                for k in (-1, 1): add('room', 'matte', Geo([(q + math.cos(a) * .34, .09, z + k * w * .3 - math.sin(a) * .34) for a in np.linspace(0, 2 * PI, 7)[:-1]], [tuple(range(6))]), '#2e2825', .1)
            x = e
    # Boarded knee walls with a rail
    for s in (-1, 1):
        x = -X
        while x < X - .1:
            e = min(X, x + r.uniform(10, 15)); g = sheet(e - x - .2, KNEE); g.uv = inplank(g.uv[:, ::-1] * (KNEE, e - x), r); add('room', 'plank', g.at((x + e) / 2, 0, s * (Z - .02 - r.uniform(0, .25)), ry=0 if s < 0 else PI), shade(BOARD, r, .2), .7); x = e
        add('room', 'matte', sheet(2 * X, KNEE + 1).at(0, 0, s * (Z + .2), ry=0 if s < 0 else PI), '#1b1411', .1)
        wood('plank', box(2 * X, 3, 1.4, .3, 1).at(0, 0, s * (Z - .6)), TIMBER); wood('plank', box(2 * X, 3.4, 3, .3, 1).at(0, KNEE - 2, s * (Z - 1.2)), TIMBER)
    gable(1, r); gable(-1, r)
    for x in TRUSSES: truss(x, r)
    chimney(r)
    # Bulbs on twisted flex, looped over a tie beam's nail (the first one hangs aside there, clear of the planes); clothes line and cobwebs
    for x, z in ((-6, 6), (-150, 36)):
        h = KNEE + (Z - abs(z)) / RUN * RISE - 4; add('room', 'rubber', tube([(x, h, z), (x + (3.5 if z == 6 else .4), (h + 58) / 2, z + (6.3 if z == 6 else 0)), (x, 56, z)], .28, 5), '#3a2c22'); add('room', 'satin', lathe([(0, 0), (1.5, 0), (1.7, .5), (1.4, 3), (.6, 4), (0, 4.2)], 14).at(x, 52, z), '#2b2320')
        add('room', 'glow', lathe([(0, 0), (1.2, .5), (1.75, 1.8), (1.5, 3.2), (.8, 4.4), (.7, 5)], 22).at(x, 47.4, z), '#ffd9a0', .1); add('room', 'satin', lathe([(1.4, 3.6), (7.6, 0), (7.8, .1), (1.6, 4.1)], 40).at(x, 51.8, z), '#3f5a50')
    webs(r)


def truss(x, r):
    c = shade(TIMBER, r, .1); W = lambda g: wood('plank', g.at(x), c)
    W(box(5, 5, 122, .7, 2).at(0, 56, 0)); W(box(5, RIDGE - 61, 5, .7, 2).at(0, 61, 0))
    for s in (-1, 1):
        W(onroof(box(5, LONG - 2, 5, .6, 1), s, 0, 0, 2.2))
        W(slab([(0, 0), (6.5, 0), (3.2, 1.8), (1.2, 5), (0, 9)], 4, .3).at(ry=-s * PI / 2).at(0, 61, s * 2.5))               # short curved brackets at the foot of the post
        for a in (0, 1): add('room', 'metal', box(.5, 9, 2.2, .1, 1).at(x + (a * 2 - 1) * 2.6, 55, s * 4), IRON, .4); add('room', 'metal', cyl(.6, .5, .5, 6).at(x + (a * 2 - 1) * 2.8, 62.5, s * 4, rz=-(a * 2 - 1) * PI / 2), IRON, .3)
    for y in (58.5, 64): wood('oak', cyl(.55, .5, 6.2, 8).at(x - 3.1, y, 0, rz=-PI / 2), '#c9a27a')


def chimney(r):
    """Hand-laid stack: every brick is its own block, set a little in or out of the mortar."""
    cx = 57; add('room', 'plaster', box(23.2, RIDGE, 23.2, 0).at(cx), '#a69a88'); add('room', 'plaster', box(28.2, 13.6, 28.2, 0).at(cx), '#a69a88')
    red = ['#a45a3f', '#94492f', '#b26a48', '#874631', '#a8694f', '#9a5c4a', '#7a4335']
    def course(half, y, odd):
        for k in range(4):
            at, end = -half + (5.4 if odd else 0), half; first = True
            while at < end - 1:
                l = min(10.8, end - at)
                if not (l < 10.6 and end - at < 3): soot = .72 if y > 96 else 1; c = shade(red[int(r.integers(len(red)))], r, .16); d = r.uniform(-.22, .2); add('room', 'plaster', box(l - .7, 3.7, 2, 0).at(at + l / 2, y, half - 1 + d).at(ry=k * PI / 2).at(cx), c, .8)
                at += l
    for i in range(int(RIDGE / 4.4)):
        y = i * 4.4 + .4
        if y + 4 < 14.4: course(14.5, y, i % 2)
        else: course(12, y, i % 2)
    add('room', 'plaster', box(30.4, 1.6, 30.4, .5, 1).at(cx, 13.4), '#b3aa9b')
    add('room', 'metal', box(9, 11, .8, .3, 1).at(cx, 20, 12.2), IRON); add('room', 'metal', box(7.4, 9.4, .6, .2, 1).at(cx, 20.8, 12.7), '#4a4440'); add('room', 'metal', tube([(cx - 1.6, 25.4, 13), (cx - 1.6, 25.4, 14.2), (cx + 1.6, 25.4, 14.2), (cx + 1.6, 25.4, 13)], .3, 6), '#8d8378')
    for i, (y, z) in enumerate(((44, -5), (46, 5))): add('room', 'metal', tube([(cx - 12, y, z), (cx - 13.6, y - .2, z), (cx - 14, y + 1, z)], .28, 6), IRON)
    # horseshoe over the soot door, tongs on a hook
    add('room', 'metal', tube([(cx + math.sin(a) * 3.1 * (1 - .12 * (abs(a) > 2)), 38 - math.cos(a) * 3.6, 12.6) for a in np.linspace(-2.5, 2.5, 15)], .55, 6), '#7a6a5c')


def webs(r):
    """Cobwebs sagging between timbers, thick with dust."""
    T = lambda p, w: add('room', 'matte', tube(p, w, 3), '#cfc8bb', .05)
    for x, s in ((-135, 1), (-80, -1), (-25, 1), (30, -1), (140, 1), (85, -1)):
        o = np.array([x + 2.6, 61, s * 50.]); a, b, k = np.array([0, 13., -s * 11.]), np.array([16., 3, 1.5 * s]), np.array([2., 0, -s * 14]); rays = [a, a * .85 + b * .25, a * .6 + b * .55, a * .2 + b * .85, b, b * .8 + k * .3, b * .45 + k * .7, k]
        for d in rays: T([o + d * q - (0, 1.2 * math.sin(q * PI), 0) for q in np.linspace(0, 1, 6)], .032)
        for q in (.24, .36, .47, .58, .68, .78, .88):
            for i in range(7): p, e = [o + d * q - (0, 1.2 * math.sin(q * PI), 0) for d in rays[i:i + 2]]; m = (p + e) / 2; T([p, m + (o - m) * .06 - (0, .25, 0), e], .02)


# ---------------------------------------------------------------- things the course goes through
def N(m, g, c='#ffffff', w=1.0): add('near', m, grain(g, 1.4) if m in ('oak', 'walnut', 'plank') else g, c, w)


def panel(w, h, c, m='walnut'):
    """Framed and fielded panel facing +z, bottom centre at the origin, 1.6 thick."""
    out = [(m, box(w, h, 1, .12, 1).at(z=0), c)]
    for s in (-1, 1): out.append((m, box(3.2, h, 1.7, .3, 1).at(s * (w / 2 - 1.6), 0, 0), c))
    for y in (0, h * .5 - 1.6, h - 3.4): out.append((m, box(w - 6.2, 3.4, 1.7, .3, 1).at(0, y, 0), c))
    return out


def wardrobe():
    x, z0, z1, c = 104, -44, -2, '#ecb88e'; W = lambda g, k='#e6ad84', m='walnut': N(m, g, k)
    for z in (z0 + 1, z1 - 1): W(box(28, 71, 2, .3, 1).at(x, 0, z)); [W(box(1, 50, 1.2, .3, 1).at(x + q * 13.4, 14, z + (1.1 if z > -20 else -1.1)), '#cf9670') for q in (-1, 1)]
    W(box(28, 11, 42, .3, 1).at(x, 0.6, -23)); W(box(29.4, 1.6, 43.4, .5, 2).at(x, 0, -23), '#cf9670')
    W(box(28, 1.2, 41, .2, 1).at(x, 11, -23), '#f6cda4')
    for s in (-1, 1):   # a long drawer each side, front and back alike
        for z in (-33.2, -12.8): W(box(19, 7.4, 1, .35, 2).at(0, 2.4, 0).at(x + s * 14.2, 0, z, ry=PI / 2), '#efc097'); [N('metal', ball(.9, 10, 7).at(x + s * 15.3, 5.2, z + q * 5), BRASS) for q in (-1, 1)]
    W(box(29, 2.2, 43, .3, 1).at(x, 66.8, -23)); W(box(31, 1.4, 45, .6, 2).at(x, 68.8, -23), '#cf9670'); W(box(30, 1.2, 44.2, .5, 2).at(x, 70.4, -23)); 
    crest = [(-17, 0), (17, 0), (16, 1.6), (10, 2.4), (6, 5), (0, 6.6), (-6, 5), (-10, 2.4), (-16, 1.6)]; W(slab(crest, 1.6, .3).at(ry=PI / 2).at(x + 13.8, 71.4, -23))
    for z, s in ((-44, 1), (-2, -1)):   # doors folded right back, the inside faces the course
        put('near', panel(18, 54, '#ecb88e'), x=127.5, y=12, z=z, ry=0 if s > 0 else PI)
        for y in (20, 34, 56): N('metal', cyl(.45, .45, 3, 8).at(118.4, y, z + s * .4), BRASS, .4)
        N('metal', ball(1, 10, 8).at(134.6, 36, z + s * 1.4), BRASS); N('metal', box(1.4, 4.6, .3, .1, 1).at(134.6, 35, z + s * .9), BRASS)
    N('gloss', box(9.6, 19, .5, .1, 1).at(127.5, 41.6, -43.1), '#c9d2cf')                          # spotted mirror inside one door
    for y, h in ((22, 0), (25, 0)): N('metal', tube([(121, y, -2.9), (134, y, -2.9)], .2, 5), BRASS, .3)      # tie rail inside the other
    for i, (dx, c_, l) in enumerate(((0, '#7a2f36', 14), (2.2, '#2f4a63', 13), (4.4, '#8a7a3a', 14.6), (7.4, '#4c6a4f', 12.6))): N('fabric', slab([(-.7, 0), (.7, 0), (1.05, -l + 1.6), (0, -l), (-1.05, -l + 1.6)], .3, .05).at(123 + dx, 25.3, -3.4), c_, .5)
    # A bulb somebody wired in to find things by
    N('metal', lathe([(0, 0), (1, 0), (1.1, 1.4), (1.9, 2), (1.9, 2.6), (0, 2.6)], 16).at(x + 7, 64.2, -23), BRASS, .3); N('glow', ball(1.3, 14, 9).at(x + 7, 61.7, -23), '#ffd9a0', .1)
    # Rail with a few hangers, a fox-brown coat and a moth-eaten blue one pushed to the side
    N('metal', tube([(x, 63.4, -42), (x, 63.4, -4)], .55, 8), BRASS)
    for z, a in ((-30, .1), (-24, -.2), (-14, .3), (-8.4, .05)): N('oak', tube([(-6, 58.6, 0), (-3, 60.4, 0), (0, 61.4, 0), (3, 60.4, 0), (6, 58.6, 0), (-6, 58.6, 0)], .3, 5).at(x, 0, z, ry=a), '#d9b88c', .4); N('metal', tube([(x, 61.4, z), (x, 63, z), (x + .7, 64, z), (x, 64.4, z), (x - .8, 63.8, z)], .13, 4), '#8f8a82', .2)
    for z, c_, h, sd in ((-39.4, '#7b4a2c', 38, 3), (-36.6, '#33475e', 42, 5)):
        g = curtain(18, h, 4, .8, sd).at(x, 60 - h, z); k = np.clip((g.v[:, 1] - 52) / 8, 0, 1); g.v[:, 0] = x + (g.v[:, 0] - x) * (1 - .62 * k ** 2); b = Geo(g.v - (0, 0, .5), [f[::-1] for f in g.f]); N('fabric', g, c_); N('fabric', b, c_)


def dummy():
    """Dressmaker's dummy on a turned stand."""
    x, z = 132, 11; prof = [(0, 0), (4.6, 0), (6.9, .6), (7.6, 3), (7.9, 6), (7.3, 10), (5.4, 14.6), (5.2, 16.4), (6, 20), (7.4, 24), (7.5, 26), (6.7, 28.6), (4.6, 30.3), (2.6, 31.2), (2.2, 32), (2.1, 33.6), (0, 34)]
    q = np.array(prof); t = np.linspace(0, 1, 34); d = np.r_[0, np.cumsum(np.hypot(*np.diff(q, axis=0).T))]; d /= d[-1]; fine = [(np.interp(k, d, q[:, 0]), np.interp(k, d, q[:, 1])) for k in t]; fine[0] = (0, 0); fine[-1] = (0, 34)
    g = lathe(fine, 36); v = g.v; front = np.exp(-((v[:, 1] - 24) / 4.2) ** 2) * np.maximum(0, v[:, 0] / 7.5) ** 1.5 * (1 - .5 * np.exp(-(v[:, 2] / 2) ** 2)); v[:, 2] *= 1.06; v[:, 0] = v[:, 0] * .8 + front * 2.2
    t = dict(x=x, y=29.4, z=z, ry=.7); N('fabric', g.at(**t), '#d9c6a2', 1.2)
    for a in (0, PI / 2, PI, 3 * PI / 2):
        p = [np.array([math.cos(a) * r_ * .815, y, math.sin(a) * r_ * 1.075]) for r_, y in fine[2:-2]]; N('fabric', tube(p, .13, 4).at(**t), '#8f7a58', .2)
    N('oak', lathe([(0, 0), (1.6, 0), (2.2, .5), (1.2, 1.1), (1.7, 2.4), (.9, 4), (0, 4.4)], 16).at(x, 62.6, z), '#8a5a38')
    N('walnut', lathe([(0, 0), (1.5, 0), (1.6, 4), (1.1, 6), (1.6, 8), (1.1, 11), (1, 20), (1.6, 23), (1.2, 25), (2.6, 27), (0, 27.2)], 16).at(x, 3, z), '#b77d58')
    for k in range(3): a = k * 2 * PI / 3 + .4; N('walnut', tube([(x, 6, z), (x + math.cos(a) * 3, 5.2, z + math.sin(a) * 3), (x + math.cos(a) * 6, 2.2, z + math.sin(a) * 6), (x + math.cos(a) * 8, .8, z + math.sin(a) * 8)], (1, .95, .8, .7), 8), '#b77d58')
    def skin(y, a, out=.32):   # point just off the cloth at a height, a radians round from the front
        r_ = np.interp(y, q[:, 1], q[:, 0]); bust = math.exp(-((y - 24) / 4.2) ** 2) * max(0, r_ * math.cos(a) / 7.5) ** 1.5 * (1 - .5 * math.exp(-(r_ * math.sin(a) / 2) ** 2)); return ((r_ + out) * math.cos(a) * .8 + bust * 2.2, y, (r_ + out) * math.sin(a) * 1.06)
    half = [(9.4, .62), (12, .66), (15, .74), (18, .7), (21, .62), (24, .6), (26.4, .66), (28.2, .85), (29.6, 1.25), (30.7, 1.9), (31.2, 2.6)]
    tape = [skin(y, a) for y, a in half] + [skin(31.3, PI)] + [skin(y, -a) for y, a in half[:1:-1]]
    N('satin', tube(tape, .36, 6).at(**t), '#e3bd45', .4)
    sash = [(math.cos(a) * 5.5 * .86, 15.4 + .35 * math.sin(3 * a), math.sin(a) * 5.5 * 1.1) for a in np.linspace(0, 2 * PI, 25)[:-1]]; N('fabric', tube(sash, 1.1, 6, True).at(**t), '#9c3440', .6)
    N('fabric', slab([(-1.2, 0), (1.2, 0), (2, -13), (.2, -12), (-1.6, -14)], .5, .1).at(5.4, 15.4, 0, ry=PI / 2).at(**t), '#9c3440', .5)


def trunk():
    x, z = 78, 62; c, slat = '#5b3d2a', '#a4764a'; H = lambda g, k=c: N('hide', g, k)
    for s in (-1, 1): H(box(34, 13.4, 1.2, .2, 1).at(x, .6, z + s * 9.2)); H(box(1.2, 13.4, 18, .2, 1).at(x + s * 16.2, .6, z)); N('matte', sheet(31, 12.4).at(x, 1.4, z + s * 8.55, ry=0 if s < 0 else PI), '#c9b68c'); N('matte', sheet(17, 12.4).at(x + s * 15.55, 1.4, z, ry=-s * PI / 2), '#c9b68c')
    H(box(33, 1, 19, .2, 1).at(x, .4, z)); N('matte', sheet(31.4, 17.4).at(x, 1.5, z + 8.7, rx=-PI / 2), '#a8946c')
    for q in (-12, 0, 12): N('oak', box(2.6, 13.8, .7, .2, 1).at(x + q, .4, z - 10), slat); N('oak', box(2.6, .8, 19, .2, 1).at(x + q, 0, z), slat)
    for y in (.6, 11.4): N('metal', box(34.6, 1.8, .5, .15, 1).at(x, y, z - 9.9), '#9c7a44')
    for q in (-1, 1):
        for y in (0, 11.2): N('metal', box(3, 3, 3, .5, 2).at(x + q * 16, y, z - 8.8), BRASS)
        N('hide', tube([(x + q * 17, 9.4, z - 3), (x + q * 18.4, 8.4, z - 2), (x + q * 18.4, 8.4, z + 2), (x + q * 17, 9.4, z + 3)], .6, 6), '#3a251a')
    N('metal', box(4, 4, .8, .3, 1).at(x, 9.4, z - 10.2), BRASS); N('metal', cyl(.9, .9, .5, 12).at(x, 11.2, z - 10.5, rx=-PI / 2), '#6a5026')
    # Lid thrown back: shallow box with slats outside and paper inside
    H(box(34, 13, .8, .2, 1).at(x, 14, z + 12.6)); [H(box(34, .9, 2.6, .2, 1).at(x, y, z + 11.4)) for y in (14, 26.1)]; [H(box(.9, 13, 2.6, .2, 1).at(x + q * 16.5, 14, z + 11.4)) for q in (-1, 1)]
    N('matte', sheet(32, 11).at(x, 15, z + 12.1, ry=PI), '#c9b68c'); put('near', [('art_atticlabelA', sheet(8, 6), '#ffffff')], .5, x=x - 7, y=17.4, z=z + 12.02, ry=PI, rz=.12); put('near', [('art_atticlabelB', sheet(6.4, 6.4), '#ffffff')], .5, x=x + 7, y=17, z=z + 12.02, ry=PI, rz=-.1)
    for q in (-1, 1): N('hide', tube([(x + q * 15, 13, z + 6), (x + q * 15.4, 17, z + 9), (x + q * 15.2, 23, z + 11)], .3, 5), '#3a251a', .3)
    # Contents: folded quilts, letters tied with ribbon, a paper bird
    for i, (dx, dz, w, d, h, c_, m) in enumerate(((-8, 0, 13, 15, 4, '#7d8fa3', 'wool'), (-8, .5, 12.4, 14, 3, '#cfa79a', 'fabric'), (7, 2, 14, 12, 5, '#d8cba8', 'fabric'))): N(m, cushion(w, h, d, .5, 6, 1.1).at(x + dx, 1.6 + (4 if i == 1 else 0), z + dz, ry=.04 * i), c_)
    for i in range(6): N('matte', box(7, .35, 4.6, 0).at(x + 7, 6.6 + i * .36, z + 1, ry=.05 * math.sin(i * 3)), '#e9dcbc' if i % 2 else '#dccba2', .3)
    N('satin', box(.7, 2.5, 4.9, .1, 1).at(x + 7, 6.5, z + 1), '#a8372c', .2); N('art_atticnews', sheet(9, 11).at(0, 0, 5.5, rx=-PI / 2).at(x - 7, 8.8, z - 1, ry=.3), '#ffffff', .5)


def bed():
    """Brass bed: tall head against the gable, low foot, ticking mattress, somebody's patchwork."""
    B = lambda p, r=.55, s=8: N('metal', tube(p, r, s), BRASS)
    for x, h, bars in ((-190, 36, 7), (-143, 22, 7)):
        for s in (-1, 1):
            z = -10 + s * 19; N('metal', lathe([(0, 0), (1.3, 0), (1.3, .8), (1, 1.2), (1, h), (1.6, h + .4), (1.6, h + 1), (.8, h + 1.6), (1.1, h + 2.2), (1.9, h + 3.4), (1.7, h + 4.8), (0, h + 5.6)], 16).at(x, 0, z), BRASS)
            for y in (9, h * .72): N('metal', lathe([(1, 0), (1.5, .3), (1.5, .9), (1, 1.2)], 14).at(x, y, z), '#e2bd74', .3)
        top = lambda k: h * .8 + 6 * math.sin(k * PI) ** .8 * (1 if h > 30 else .6); q = np.linspace(0, 1, 17)
        B([(x, top(k), -29 + 38 * k) for k in q], .8, 10); B([(x, 10, -29), (x, 10, 9)], .7); B([(x, h * .62, -29), (x, h * .62, 9)], .6)
        for i in range(1, bars + 1): k = i / (bars + 1); z = -29 + 38 * k; B([(x, 10, z), (x, top(k), z)], .42, 7); N('metal', ball(.95, 10, 7).at(x, h * .62 - .95, z), '#e2bd74', .3)
        if h > 30: N('metal', tube([(x, 31.6 + math.sin(a) * 3.4, -10 + math.cos(a) * 3.4) for a in np.linspace(0, 2 * PI, 25)[:-1]], .4, 6, True), BRASS, .4)
    for s in (-1, 1): N('metal', box(47, 2.4, .9, .2, 1).at(-166.5, 8.4, -10 + s * 18.6), '#5a4a38')
    for i in range(9): N('oak', box(3, .8, 37, .15, 1).at(-187 + i * 5.1, 8.6, -10), '#cfae84', .4)
    m = cushion(43, 6.6, 36, .5, 12, 1.6); st = np.sin(m.v[:, 0] * 2.1) > .55; N('fabric', m.at(-166.5, 9.4, -10), np.where(st[:, None], lin('#4f6a86'), lin('#e8ddc6')))
    for y in (10.6, 15): N('fabric', piping(42.6, 35.6, 1.6, .28).at(-166.5, y, -10), '#c9bb9c', .3)
    N('fabric', pillow(17, 6).at(0, 0, 0, rx=-PI / 2 + .12).at(-181, 18.2, -17, ry=.2), '#e6dac0')
    # Patchwork thrown over the foot corner: 8 x 8 squares over the edge
    r = np.random.default_rng(6); pal = ['#a8483c', '#e3d3ad', '#50738a', '#d9a94c', '#6d8a5c', '#c98a86', '#e9dfc9', '#7a4f6d']; n = 8; sub = 3; w = 3.4
    def drop(u, v):   # over the mattress, then down its side towards the course
        t = v - 13; y = 16.6 + .3 * math.sin(u * .5 + v * .3); z = -14 + v
        if t > 8.6: over = t - 8.6; z = 7.6 + 1.5 * (1 - math.exp(-over * .6)) + .5 * math.sin(u * .9) * min(1, over / 6); y = 16.4 - max(0, over - 1.2) * .96
        return (-172 + u + .15 * v, max(1.2, y), z)
    for i in range(n):
        for j in range(n):
            g = sheet(w, w, sub, sub, lambda x, y, z, i=i, j=j: drop(i * w + x + w / 2, j * w + y)); g.f = [f[::-1] for f in g.f]; g.uv = g.uv.reshape(-1, 4, 2)[:, ::-1].reshape(-1, 2) * w; N('fabric', g, pal[int(r.integers(8))], .8)


def chest(w, h, d, stencil=2):
    """Plywood tea chest with tinned edges. stencil: 0 none, else on both long faces."""
    out = [('plank', grain(box(w - .6, h - .4, d - .6, .1, 1).at(0, .2, 0), 1.4), '#d8b287')]
    for sx in (-1, 1):
        for sz in (-1, 1): out.append(('tin', box(1.7, h, 1.7, .15, 1).at(sx * (w / 2 - .85), 0, sz * (d / 2 - .85)), '#a9a49a'))
        for y in (0, h - 1.6): out.append(('tin', box(1.7, 1.6, d, .15, 1).at(sx * (w / 2 - .85), y, 0), '#a9a49a'))
    for sz in (-1, 1):
        for y in (0, h - 1.6): out.append(('tin', box(w, 1.6, 1.7, .15, 1).at(0, y, sz * (d / 2 - .85)), '#a9a49a'))
        if stencil: q = min(w, h) * .72; out.append(('art_attictea', sheet(q, q).at(0, (h - q) / 2, d / 2 - .26).at(ry=0 if sz > 0 else PI), '#ffffff'))
    for i in range(6): out.append(('metal', cyl(.25, .2, .15, 6, 0).at(-w / 2 + .85, 2 + i * (h - 4) / 5, d / 2, rx=PI / 2), '#6d675e'))
    return out


def ladder():
    for z, w, d, r_ in ((-67, 22, 13, .0), (-29, 20, 14, 0)):
        put('near', chest(w, 19, d), x=-118, z=z); put('near', chest(w - 1.2, 18.9, d - .8), x=-118 + (.4 if z < -40 else -.3), y=19.05, z=z)
    for s in (-1, 1): N('oak', box(1.6, 3, 54, .3, 1).at(-118 + s * 5, 38, -48), '#c7a27c')
    for i in range(9): N('oak', cyl(.75, .75, 9.4, 9).at(-122.7, 39.6, -72 + i * 6, rz=-PI / 2), '#d9b78f', .5)
    # Things left on top: paint tin, brush, a rag over a rung
    N('tin', lathe([(0, 0), (3, 0), (3.1, .2), (3, .5), (3, 5.6), (3.2, 5.9), (3, 6.2), (2.6, 6), (2.6, 5.2), (0, 5.2)], 24).at(-124.8, 38.1, -68), '#b9b2a6'); N('gloss', cyl(2.6, 2.6, .1, 20, 0).at(-124.8, 43.2, -68), '#5d7f86'); N('gloss', box(1.7, 2.6, .12, 0).at(-124.8 + 2.9, 40.4, -68, ry=PI / 2), '#5d7f86', .3)
    g = sheet(8, 1, 6, 12, lambda x, y, z: (x + .3 * math.sin(y * 9), 40.7 - 5.4 * abs(y - .45) ** 1.3 * 2 + .2 * math.sin(x * 1.4 + y * 5), -54 + (1.15 if y > .5 else -1.15) * min(1, abs(y - .5) * 9))); g.uv = g.uv * (8, 14); N('fabric', g.at(-118), '#a8483c', .7); N('fabric', Geo(g.v, [f[::-1] for f in g.f]).at(-118), '#a8483c', .3)


def frame_moulding(w, h, prof, m, c, page='near', **t):
    """Mitred picture frame round an opening w x h, facing +z, centred. prof: (outwards, forwards)."""
    v, f, uv = [], [], []; k = len(prof)
    for sx, sy in ((-1, -1), (1, -1), (1, 1), (-1, 1)): v += [(sx * (w / 2 + a), sy * (h / 2 + a), b) for a, b in prof]
    for i in range(4):
        j = (i + 1) % 4; L_ = 0
        for q in range(k):
            e = (q + 1) % k; f.append((i * k + q, j * k + q, j * k + e, i * k + e)); d = math.dist(prof[q], prof[e]); l = w if i % 2 == 0 else h; uv += [(0, L_), (l, L_), (l, L_ + d), (0, L_ + d)]; L_ += d
    add(page, m, Geo(v, f, np.array(uv, float)).at(**t), c)


def gilt():
    """The big empty frame. Everyone kept it for the carving."""
    x, z, cy = -48.5, -12, 20.5; w, h = 32, 27; at = dict(x=x, y=cy, z=z, ry=PI); P = [(-.1, -1), (-.1, .5), (.5, 1.2), (1.1, .7), (1.8, .5), (2.6, 1.3), (3.4, 1.5), (4.1, 1), (4.5, .2), (4.5, -1)]
    frame_moulding(w, h, P, 'gilt', '#d2a24e', **at)
    G = lambda g, c='#dfb35f', k=.4: add('near', 'gilt', g.at(**at), c, k)
    for s, back in ((1, 1), (-1, 1)):
        for a, l, vert in ((h / 2 + .65, w, 0), (-h / 2 - .65, w, 0), (w / 2 + .65, h, 1), (-w / 2 - .65, h, 1)):
            n = int(l / 1.7)
            if s > 0:
                for i in range(n): q = -l / 2 + (i + .5) * l / n; G(ball(.5, 6, 4).at(a if vert else q, q if vert else a, .7))
    for sx in (-1, 1):
        for sy in (-1, 1):      # acanthus corners
            for a in (-.62, -.2, .2, .62): G(leaf(4.6, 2.6, .5, .9, .7, 4).at(rx=.55).at(rz=-sx * PI / 4 * (1 if sy > 0 else 3) + a).at(sx * (w / 2 + .9), sy * (h / 2 + .9), 1.1), '#e6be6c')
            G(ball(1.15, 12, 8).at(sx * (w / 2 + 2), sy * (h / 2 + 2) - 1.15, 1.6), '#e6be6c')
    for a, b, rz in ((0, h / 2 + 2, 0), (0, -h / 2 - 2, PI)):
        for q in (-1, 0, 1): G(leaf(4.4, 2.6, .5, .8, .7, 4).at(rx=.5).at(rz=rz + q * .8).at(a, b - (.8 if rz == 0 else -.8), 1.2), '#e6be6c')
    N('oak', box(38, 1.6, .5, .1, 1).at(x, cy + 15.4, z + .7), '#8a6a48'); N('oak', box(38, 1.6, .5, .1, 1).at(x, cy - 17, z + .7), '#8a6a48')
    for s in (-1, 1):   # ropes to the roof
        zt = z; top = KNEE + (Z - abs(zt)) / RUN * RISE - 3; N('card', tube([(x + s * 15, cy + 17, z - .6), (x + s * 14.6, (cy + top) / 2, z - .6), (x + s * 14, top, z)], .42, 6), '#b89a6a', .5); N('card', ball(.95, 8, 6).at(x + s * 15, cy + 17.2, z - .6), '#b89a6a', .3)


def horse():
    """Dapple-grey rocking horse facing +x, on bow rockers."""
    t = dict(x=20, y=0, z=8); P = [((-1, 19, 0), (10.6, 5, 4.2), .03), ((-9, 19.6, 0), (4.6, 5, 4), 0), ((7.6, 20, 0), (4.4, 5.4, 3.8), .4), ((11, 25, 0), (3.6, 6.2, 2.6), -.55), ((13.8, 30, 0), (2.9, 4.6, 2.2), -.5), ((15.6, 33.4, 0), (3.2, 2.9, 2), 0), ((18.4, 31.4, 0), (3.4, 1.9, 1.6), -.55), ((20, 30, 0), (1.5, 1.4, 1.4), 0)]
    for s in (-1, 1): P += [((14.4, 36.6, s * 1.1), (.75, 1.7, .5), -.2)]
    for s in (-1, 1):   # galloping legs reach out to the rockers
        P += [((9.6 + k * 5.4, 15.4 - k * 7.4, s * (2.4 + k * 2.2)), (1.8 - k * .7, 2.6, 1.6 - k * .5), .62) for k in (0, .33, .66, 1)] + [((-11 - k * 4.6, 15.6 - k * 7.6, s * (2.4 + k * 2.2)), (2.3 - k * 1.1, 2.7, 1.8 - k * .6), -.55) for k in (0, .33, .66, 1)]
    b = blob(P, .42, 6, 4300); v = b.v; r = np.random.default_rng(2); spots = r.uniform((-14, 13, -5), (14, 27, 5), (90, 3)); d = np.min(np.linalg.norm(v[:, None] - spots[None], axis=2), axis=1); dap = np.clip((1.55 - d) / .5, 0, 1)[:, None] * (v[:, 1] > 13)[:, None] * (v[:, 0] < 12)[:, None]
    base = lin('#8f9296') * (1 - dap) + lin('#d9d8d2') * dap; low = np.clip((11.5 - v[:, 1]) / 3, 0, 1)[:, None]; base = base * (1 - low) + lin('#2e2a29') * low; muz = np.clip((v[:, 0] - 18.6) / 1.4, 0, 1)[:, None]; base = base * (1 - muz) + lin('#57504d') * muz
    H = lambda m, g, c, w=.8: N(m, g.at(**t), c, w); H('satin', b, base, 1.4)
    for s in (-1, 1):
        H('gloss', ball(.62, 9, 7).at(16.4, 33.6, s * 1.75), '#1a1310', .2); H('satin', tube([(20.6, 30.4, s * 1.1), (20.8, 30, s * 1.2)], .35, 6), '#2e2320', .2)
        bow = [(q, 1.2 + (q / 19) ** 2 * 5.4, s * 5) for q in np.linspace(-19, 19, 17)]; H('oak', tube(bow, 1.15, 8), '#a8402f'); H('oak', box(1.6, 1.4, 1.6, .3, 1).at(15.2, 6, s * 4.8), '#a8402f')
    for x_, y_ in ((-15.4, 5.4), (15, 5.4), (0, 1.8)): H('oak', cyl(.8, .8, 11, 10).at(x_, y_, -5.5, rx=PI / 2), '#a8402f')
    # Saddle, girth, bridle, stirrups
    sd = sheet(1, 1, 8, 12, lambda x, y, z: (-2 + x * 11 * (1 - .18 * abs(y - .5)), 24.7 + .9 * (abs(x) * 2) ** 2 - 8.4 * (abs(y - .5) * 2) ** 2.2, -5.2 * math.sin((y - .5) * PI))); H('hide', sd, '#8a3626'); H('hide', tube([(-7.4, 26.4, z) for z in np.linspace(-2.6, 2.6, 5)], .7, 6), '#6d281c', .3)
    for s in (-1, 1): H('hide', tube([(-1, 17, s * 5), (-.6, 12, s * 5.4)], .28, 5), '#4a2318', .2); H('metal', tube([(-.6 + math.cos(a) * 1.3, 10.6 + math.sin(a) * 1.5, s * 5.4) for a in np.linspace(0, 2 * PI, 13)[:-1]], .24, 5, True), BRASS, .2)
    H('hide', tube([(-3, 13.9, -2), (-3, 13.6, 0), (-3, 13.9, 2)], .6, 5), '#4a2318', .2)
    for cx, cy, ra, rb, rz in ((18.7, 31.2, 1.95, 1.75, .95), (15.2, 33.2, 3.05, 2.12, .5)): H('hide', tube([np.array([math.cos(a) * ra * math.cos(rz) + cx, math.cos(a) * ra * math.sin(rz) + cy, math.sin(a) * rb]) for a in np.linspace(0, 2 * PI, 17)[:-1]], .28, 5, True), '#8a3626', .3)
    for s in (-1, 1): H('hide', tube([(19, 30.4, s * 1.8), (14, 28, s * 3.2), (7, 26.4, s * 2.6), (3.6, 26.6, 0)], .24, 5), '#8a3626', .3)
    # Mane, forelock and tail of real horsehair
    H('matte', tube([(6.4, 25.2, 0), (8.8, 28.2, 0), (10.6, 32, 0), (12.4, 35, 0), (14.6, 36.6, 0), (16.2, 35.6, 0)], (1, 1.6, 1.75, 1.7, 1.4, .5), 9), '#d9ccb0', .3)
    for i in range(64):
        k = min(1, max(0, i / 63 + r.uniform(-.02, .02))); x_, y_ = np.interp(k, [0, .3, .65, 1], [7.4, 9.6, 11.4, 14.4]), np.interp(k, [0, .3, .65, 1], [25.2, 28.6, 33, 36]); s = 1 if i % 3 else -1; l = 5.4 + r.uniform(-1.6, 1.8); w = r.uniform(-.7, .5)
        H('matte', tube([(x_, y_, 0), (x_ - 1.1, y_ + .1, s * 1.6), (x_ - 1.5 + w * .5, y_ - l * .5, s * (2.7 + r.uniform(-.3, .3))), (x_ - .8 + w, y_ - l, s * (2.6 + r.uniform(-.5, .5)))], (.36, .44, .36, .06), 4), ['#efe6d2', '#d9ccb0', '#c9b998', '#e3d8c0'][int(r.integers(4))], .15)
    for i in range(26): a = i * 2.4 + r.uniform(-.4, .4); q = .25 + .5 * (i % 5) / 5; k = np.linspace(0, 1, 8); X_, Y_, W_ = -12.6 - 5 * np.sin(np.minimum(k * 2.2, 1.57)) + np.cos(a) * q * 2 * k, 22 + 1.6 * np.sin(k * 5) * (k < .5) - (13.5 + r.uniform(-2, 1)) * np.maximum(0, k - .14) ** 1.3, np.sin(a) * q * (.6 + 2 * k); H('matte', tube(list(zip(X_, Y_, W_)), (.5, .55, .55, .5, .45, .36, .24, .05), 5), ['#efe6d2', '#d9ccb0', '#c9b998'][i % 3], .15)


def train_set(r):
    cx, cz, R = 22, -47, 24
    for q in (-1.5, 1.5): N('metal', lathe([(R + q + .28, 0), (R + q + .28, .95), (R + q - .28, .95), (R + q - .28, 0)], 72).at(cx, .5, cz), '#a7a29a')
    N('tin', lathe([(R + 3, 0), (R + 2.6, .5), (R - 2.6, .5), (R - 3, 0)], 72).at(cx, 0, cz), '#6f7d74')
    for i in range(48): a = i * PI / 24; N('satin', box(5.4, .5, 1, .1, 1).at(R, .42, 0).at(ry=a).at(cx, 0, cz), '#6b4a34', .3)
    # Tin station: platform, building, canopy, clock, two benches
    S = lambda m, g, c, w=.7: N(m, g.at(cx, 0, cz), c, w)
    S('satin', box(15, 1.2, 8, .25, 1), '#b9b3a6'); S('satin', box(9, 3.6, 3.6, .15, 1).at(-1, 1.2, 1.6), '#d8b25c')
    roof_ = slab([(-2.6, 0), (2.6, 0), (0, 1.5)], 10.4, .1).at(ry=PI / 2).at(-1, 4.6, 1.6); S('satin', roof_, '#9c3a2c'); S('satin', box(10, .3, 3, .1, 1).at(-1, 4.3, -1.4, rx=.1), '#3f6b5a')
    for x_ in (-5, -1, 3): S('metal', cyl(.18, .18, 3.1, 6).at(x_, 1.2, -2.6), '#e8e0cc', .2)
    for x_ in (-4, 2): S('gloss', box(1.3, 1.5, .2, 0).at(x_, 2.3, -.25), '#39464d', .2)
    S('satin', box(1.5, 2.6, .2, 0).at(-1, 1.2, -.25), '#3f6b5a', .2); S('matte', cyl(.7, .7, .3, 14).at(-1, 4.9, -.7, rx=-PI / 2), '#f4eedc', .2)
    for x_ in (4.6, 6.4): S('satin', cyl(.45, .5, 1.1, 8).at(x_, 1.2, 1), ['#4d6d8a', '#a8483c'][int(x_ > 5)], .2)
    # Tunnel: papier-mache hill over the far side of the ring
    w, h, d = 15, 12, 13; arch = [(math.cos(a) * 4.3, 1 + math.sin(a) * 8.2 if math.sin(a) > 0 else 0) for a in np.linspace(0, PI, 13)]; outer = [(math.cos(a) * 6.5, math.sin(a) ** .7 * 11.7 if 0 < a < PI else 0) for a in np.linspace(0, PI, 13)]
    v, f = [], []; nx = 8; rr = np.random.default_rng(8)
    for i in range(nx + 1):
        k = 1 - .16 * abs(i / nx * 2 - 1) ** 3
        for a, b in outer: v.append(((i / nx - .5) * w, max(0, b * k + rr.uniform(-.35, .35) * (0 < b)), a * k + rr.uniform(-.25, .25)))
        for a, b in arch: v.append(((i / nx - .5) * w, b, a))
    for i in range(nx):
        for q in range(12): a, b = i * 26 + q, (i + 1) * 26 + q; f += [(a, a + 1, b + 1, b), (a + 13, b + 13, b + 14, a + 14)]
    for i, fl in ((0, 0), (nx, 1)):
        for q in range(12): a = i * 26 + q; k = (a, a + 13, a + 14, a + 1); f.append(k[::-1] if fl else k)
    g = Geo(v, [k[::-1] for k in f]); hue = np.clip(rr.uniform(0, 1, len(g.v)) * .5 + g.v[:, 1] / 22, 0, 1)[:, None]; dark = ((np.hypot(g.v[:, 2] / 4.4, (g.v[:, 1] - 1) / 8.3) < 1.03) & (np.abs(g.v[:, 0]) < 7))[:, None]
    N('matte', g.at(cx, 0, -71), np.where(dark, lin('#33302a'), lin('#7f9a58') * (1 - hue) + lin('#a9a07c') * hue))
    for s in (-1, 1): N('satin', tube([(cx + s * 7.5, y, -71 + z_) for z_, y in arch], .55, 5), '#8f8778', .4)
    # Signal, trees of dyed sponge, a tin key
    N('metal', cyl(.25, .3, 7, 6).at(cx + 12, 0, -32), '#e8e0cc', .3); N('satin', box(3, .9, .2, 0).at(cx + 13.2, 6, -32, rz=.4), '#b23b2c', .3)
    for x_, z_, s in ((cx - 9, -36, 1), (cx + 9, -58, 1.15), (cx - 5, -60, .85), (cx + 6, -36, .75)): N('oak', cyl(.35, .5, 2.4, 6).at(x_, 0, z_), '#6b4a34', .2); g = ball(2.1 * s, 16, 11, 1.2); g.v += np.random.default_rng(int(x_ * 3) % 97).uniform(-.16, .16, g.v.shape); N('matte', g.at(x_, 1.8, z_), '#5f7f42', .3)
    N('hide', box(7, 5, 5, .3).at(cx + 34, 0, -66, ry=.5), '#4f6a86', .5)


def locomotive():
    """Tinplate engine, 9 long, heading -z (the way a mover faces)."""
    A = lambda m, g, c: add('loco', m, g, c, .5); red, bl = '#a8332a', '#22262b'
    A('satin', box(4.4, 1, 9.6, .2, 1).at(0, 1.4, 0), bl); A('gloss', cyl(1.75, 1.75, 6.2, 18).at(0, 4.1, 1.4, rx=-PI / 2), red); A('metal', cyl(1.85, 1.85, .7, 18).at(0, 4.1, -4.3, rx=-PI / 2), '#8d8378')
    for z in (-3.4, -1.4, .6): A('metal', lathe([(1.78, 0), (1.86, .12), (1.78, .24)], 18).at(0, 4.1, z, rx=-PI / 2), BRASS)
    A('gloss', box(4.4, 4.4, 3, .25, 1).at(0, 2.2, 3), red); A('satin', box(5, .5, 3.9, .2, 1).at(0, 6.6, 3), bl)
    for s in (-1, 1): A('satin', box(.1, 1.5, 1.6, 0).at(s * 2.22, 4.5, 3), '#f0d58a'); [A('metal', cyl(1.15, 1.15, .5, 14).at(s * 2, 1.65, z, rz=-s * PI / 2), '#3a3d42') for z in (-2.6, 0, 2.6)]; A('metal', box(.25, .4, 6, 0).at(s * 2.6, 1.5, 0), '#b9b2a6')
    A('satin', lathe([(.6, 0), (.55, 1.4), (.95, 2), (.9, 2.1), (0, 2)], 12).at(0, 5.6, -3.4), bl); A('metal', ball(.75, 10, 7).at(0, 5.5, -.6), BRASS); A('satin', slab([(-2.1, 0), (2.1, 0), (0, 1.6)], .8, .1).at(0, .7, -5.1), red); A('gloss', ball(.45, 8, 6).at(0, 5.7, -4.6), '#fbe7ac')


def coach():
    A = lambda m, g, c: add('coach', m, g, c, .5)
    A('satin', box(4.2, .8, 9.4, .2, 1).at(0, 1.5, 0), '#22262b'); A('gloss', box(4.4, 3.8, 9, .3, 1).at(0, 2.2, 0), '#2f6a56'); A('satin', box(4.8, .7, 9.6, .3, 1).at(0, 5.9, 0), '#d9cdb0'); A('gloss', box(4.5, .35, 9.1, 0).at(0, 3.4, 0), '#e2bd74')
    for s in (-1, 1): [A('gloss', box(.1, 1.3, 1.4, 0).at(s * 2.22, 4.1, z), '#f0dca4') for z in (-3.2, -1.1, 1.1, 3.2)]; [A('metal', cyl(1, 1, .5, 12).at(s * 1.9, 1.4, z, rz=-s * PI / 2), '#3a3d42') for z in (-3, 3)]
    A('metal', tube([(0, 1.8, -4.7), (0, 1.7, -5.6), (0, 2.4, -5.9)], .2, 5), '#8d8378')


def cage():
    """Domed brass birdcage hung from its origin, 46 below."""
    A = lambda m, g, c, w=.5: add('cage', m, g, c, w); y0, R = -46, 7.6
    A('card', tube([(0, 0, 0), (0, -23.6, 0)], .3, 6), '#b89a6a'); A('metal', tube([(math.cos(a) * 1.3, -24.8 + math.sin(a) * 1.3, 0) for a in np.linspace(0, 2 * PI, 15)[:-1]], .22, 5, True), BRASS)
    A('walnut', lathe([(0, 0), (R - .6, 0), (R + .4, .6), (R + .4, 1.6), (R - .2, 2), (0, 2)], 32).at(0, y0, 0), '#c08660'); 
    dome = lambda k: (R * math.cos(k * PI / 2) ** .8 if k < 1 else 0, y0 + 13 + 7 * math.sin(k * PI / 2))
    for i in range(22): a = i * PI / 11; p = [(R, y0 + 2), (R, y0 + 13)] + [dome(k) for k in (.2, .4, .6, .8, .97)]; A('metal', tube([(math.cos(a) * q, y, math.sin(a) * q) for q, y in p], .17, 4), BRASS, .2)
    for y in (4.4, 9, 13): A('metal', lathe([(R - .24, -.16), (R + .24, -.16), (R + .24, .16), (R - .24, .16)], 32).at(0, y0 + y, 0), BRASS, .2)
    A('metal', lathe([(0, 0), (1.2, 0), (1.4, .5), (.6, 1.3), (0, 1.5)], 14).at(0, y0 + 19.6, 0), BRASS); A('metal', tube([(-2.4, y0 + 17, 0), (-2.4, y0 + 9.4, 0)], .1, 4), BRASS); A('metal', tube([(2.4, y0 + 17, 0), (2.4, y0 + 9.4, 0)], .1, 4), BRASS); A('oak', cyl(.32, .32, 5.4, 8).at(-2.7, y0 + 9.4, 0, rz=-PI / 2), '#d9b78f')
    # a wind-up tin canary still sits on the swing
    bird = blob([((0, 0, 0), (1.5, 1.35, 1.15), .35), ((1.3, 1.5, 0), (.95, .9, .85), 0), ((-2, -.5, 0), (1.4, .45, .6), .3)], .2, 4, 500); A('gloss', bird.at(0, y0 + 11.2, 0), '#e9bf3a'); A('satin', cyl(.05, .3, .8, 6, 0).at(2.9, y0 + 12.6, 0, rz=PI / 2), '#d9772c'); [A('gloss', ball(.16, 6, 5).at(1.8, y0 + 12.8, s * .72), '#191411') for s in (-1, 1)]
    A('gloss', lathe([(0, 0), (1.3, 0), (1.5, 1.4), (1.3, 1.4), (0, .8)], 14).at(-4, y0 + 2, 2.4), '#7d9aa6')


# ---------------------------------------------------------------- along the eaves
def E(m, g, c='#ffffff', w=.7): add('far', m, grain(g, 1.4) if m in ('oak', 'walnut', 'plank') else g, c, w)


def suitcase(w, h, d, c, trim='#d6b98a', label=None):
    """Lying flat: w wide, h thick, d deep; handle on the -z edge."""
    out = [('hide', box(w, h, d, .9, 3), c), ('hide', box(w + .16, .5, d + .16, .1, 1).at(0, h * .55, 0), trim)]
    for s in (-1, 1): out += [('hide', box(1.8, h + .24, d + .24, .5, 1).at(s * w * .3, -.12, 0), trim), ('metal', box(1.6, 1.6, .5, .2, 1).at(s * w * .3, h * .42, -d / 2 - .2), BRASS)] + [('hide', box(2.6, h * .96, 2.6, .8, 2).at(s * (w / 2 - 1.1), h * .02, q * (d / 2 - 1.1)), trim) for q in (-1, 1)]
    out.append(('hide', tube([(-2.6, h / 2, -d / 2), (-2.4, h / 2, -d / 2 - 1.3), (2.4, h / 2, -d / 2 - 1.3), (2.6, h / 2, -d / 2)], .42, 6), '#3a251a'))
    if label: out.append((label, sheet(6.4, 5).at(0, 0, 0, rx=-PI / 2).at(w * .02, h + .06, d * .2), '#ffffff'))
    return out


def carton(w, h, d, c='#ffffff', open_=False):
    out = [('card', box(w, h, d, .25, 1), c), ('gloss', box(w + .1, .1, 2.4, 0).at(0, h, 0), '#b98d54')]
    for s in (-1, 1): out.append(('gloss', box(.1, 4, 2.4, 0).at(s * (w / 2 + .02), h - 4, 0), '#b98d54'))
    return out


def eaves(r):
    F = lambda parts, w=.7, **t: put('far', parts, w, **t)
    # Suitcases by the start, on the sunny side
    F(suitcase(30, 9, 18, '#7a4a2c', '#c99a62'), x=-2, z=72, ry=.03); F(suitcase(26, 8.4, 16, '#3f5f58', '#b98d5a', 'art_atticlabelB'), x=-3, y=9.2, z=72, ry=-.06); F(suitcase(22, 7, 14, '#93382c', '#d8b47e', 'art_atticlabelA'), x=-.6, y=17.7, z=72.5, ry=.12)
    F(chest(20, 19, 20), x=34, z=74, ry=.02); bears(34, 19, 74)
    # Cartons and the balsa plane's box
    F(carton(24, 20, 22, '#f2e2cc'), x=122, z=70, ry=.02); F(carton(20, 15, 18, '#e2cdb0'), x=148, z=74, ry=-.05); F(carton(17, 9, 16, '#ead8bd'), x=124, y=20, z=70, ry=.1); F([('satin', box(15.4, 3.4, 9.8, .15, 1), '#e2a23a'), ('art_atticbox', sheet(15, 9.4).at(0, 0, 4.7, rx=-PI / 2).at(0, 3.44, 0), '#ffffff'), ('art_atticbox', sheet(15, 3).at(0, .2, 4.93), '#ffffff')], x=124, y=29.4, z=69, ry=PI + .2)
    ink = '#4b3626'
    for i, w_ in enumerate((9, 11, 6)): E('matte', box(w_, .8, .06, 0).at(122 - (11 - w_) / 2, 13 - i * 1.8, 58.94), ink, .2)
    # Pictures leaning against the knee wall
    for i, (n, w_, h_, f_, dx, lean) in enumerate((('art_atticsea', 20, 14, '#8a6434', 2, .15), ('art_atticportrait', 15, 20, '#3a2a1f', -4, .24), ('art_atticsea', 13, 9.4, '#b48a48', 6.6, .3))): F(art(n, w_, h_, f_, 1.2, 'gilt' if i != 1 else 'walnut'), .9, x=-40 + dx, y=.1, z=81.6 - i * 2.6, rx=lean, ry=PI)
    # Steamer trunk, sheeted armchair, stack of cartons in the corner
    F(steamer(34, 24, 24), x=-84, z=60); ghost(-120, 56)
    F(carton(32, 11, 26, '#e6d2b6'), x=-164, z=58, ry=.02); F(carton(25, 8.8, 20, '#f2e2cc'), x=-165, y=11.1, z=58, ry=-.08); 
    F([m for k, (t_, h_, d_, c_) in enumerate(((2.4, 15, 10, '#6d2f2a'), (2, 14, 10, '#2f4a45'), (2.6, 13, 9, '#a8803c'))) for m in [(a, g.at(0, -h_ / 2, 0).at(rx=PI / 2).at(0, 1.2 + k * 2.4, 0, ry=.1 * k), q) for a, g, q in book(t_, h_, d_, c_, '#d9bb78')]], .5, x=-148.5, y=0, z=66)
    # Dark side: suitcases, hatboxes, rolled rugs, gramophone, crate, chest of drawers
    F(suitcase(34, 10, 18, '#6b5236', '#b98d5a'), x=-32, z=-76, ry=PI + .03); F(suitcase(27, 9.6, 16, '#8d8168', '#5b3d2a', 'art_atticlabelA'), x=-31, y=10.2, z=-75.6, ry=PI - .07)
    for i, (rr, y, h_, c_, c2) in enumerate(((8.9, 0, 8.2, '#c98a86', '#efe4cc'), (7.8, 8.4, 7, '#7f9aa0', '#efe4cc'), (6.4, 15.6, 5.4, '#e3cf9c', '#8a3626'))):
        g = lathe([(0, 0), (rr - .5, 0), (rr - .3, h_ - 2.4), (rr, h_ - 2.4), (rr, h_ - .2), (rr - .3, h_), (0, h_)], 36); a = np.arctan2(g.v[:, 2], g.v[:, 0]); st = (np.floor((a + PI) / (2 * PI) * 36 + .01).astype(int) % 6 < 2) & (g.v[:, 1] < h_ - 2.5); E('satin', g.at(-62, y, -76), np.where(st[:, None], lin(c2), lin(c_)))
    for i, (z, y, rr, c_) in enumerate(((-79.6, 0, 3.2, '#8a3f36'), (-72.6, 0, 3, '#3f5a66'), (-76.2, 5.4, 2.7, '#a88a4c'))): rug(78, y, z, rr, c_, 38 - 3 * i)
    gramophone(152, -64); F(chest(24, 23, 24), x=176, z=62, ry=.02); drawers(180, -46)
    E('fabric', cushion(12, 4, 12, .8, 6).at(176, 23, 61, ry=.4), '#a07c4c'); 
    # Small things on the floor between the heaps: newspaper, marbles, a ball, skittles, mousetrap
    for x, z, a in ((60, 74, .3), (-14, 56, 1.2), (110, -74, -.4)): E('art_atticnews', sheet(12, 15).at(0, 0, 7.5, rx=-PI / 2).at(x, .1, z, ry=a), '#ffffff', .5)
    for i, (x, z) in enumerate(((2, -20), (5, -24), (-1, -26), (8, -18), (62, -58))): E('gloss', ball(.7, 10, 7).at(x, 0, z), ['#3f7fa6', '#6aa45c', '#c9742c', '#a8372c', '#d9d0b8'][i], .2)
    for i, (x, z, rz) in enumerate(((-90, 38, 0), (-94, 34, 0), (-86, 34, 1.45))): F([('satin', lathe([(0, 0), (1.4, 0), (1.8, 2.4), (1.3, 5), (.7, 6.4), (1.1, 7.8), (.8, 8.8), (0, 9.1)], 14), '#e9dcbc'), ('satin', lathe([(1.0, 5.6), (1.02, 6), (.86, 6.4)], 14), '#a8372c')], .3, x=x, y=1.6 if rz else 0, z=z, rz=rz, ry=.6 * i)
    # Hats on nails, tennis racket, a paper lantern squashed on a truss
    for x, c_ in ((-103, '#4a3b30'), (12, '#8a7a55')): E('fabric', lathe([(3.6, 1), (4, .1), (7.6, 0), (7.4, .4), (4, 1.2), (3.8, 4), (3, 4.9), (0, 5)], 26).at(x, 15, -Z + 1.4, rx=PI / 2 - .2), c_, .4); E('metal', cyl(.2, .2, 2, 5).at(x, 17, -Z, rx=PI / 2), IRON, .1)
    racket(-5, -Z + 1.6); lantern(-39, 19.9, -75); dolls_house(-166, -76); west()


def lantern(x, y, z):
    """Hurricane lamp somebody has just lit."""
    E('metal', lathe([(0, 0), (2.6, 0), (2.7, .5), (2.3, 1.8), (1.1, 2.4), (1.1, 3), (0, 3)], 24).at(x, y, z), '#8c4a34'); E('glow', lathe([(0, 0), (.5, .6), (.42, 1.4), (0, 2.6)], 10).at(x, y + 3, z), '#ffd9a0', .1); E('metal', lathe([(1.7, 0), (1.8, .5), (1.1, 1.3), (.9, 2), (0, 2.1)], 20).at(x, y + 7, z), '#8c4a34')
    for s in (-1, 1): E('metal', tube([(x + s * 2.3, y + 1.4, z), (x + s * 2.5, y + 4.6, z), (x + s * 1.5, y + 7.6, z)], .24, 6), '#8c4a34', .2)
    for k in range(6): a = k * PI / 3; E('metal', tube([(x + math.cos(a) * q, y + h, z + math.sin(a) * q) for q, h in ((1.2, 2.9), (1.7, 4.4), (1.5, 6.2), (1.2, 7))], .07, 3), '#c9bda4', .05)


def dolls_house(x, z):
    """Forgotten in the dark corner, with its lamps still on."""
    P = lambda m, g, c='#ffffff', w=.6: E(m, g.at(x, 0, z), c, w); P('oak', box(28, 1.4, 17, .3, 1), '#8a6a50'); P('satin', box(24, 18, 13, .15, 1).at(0, 1.4, -.6), '#8fa9a4'); P('satin', box(24.8, .8, 13.8, .2, 1).at(0, 10, -.6), '#efe6d2')
    for y in range(12): P('satin', box(24.1, .14, .2, 0).at(0, 2.8 + y * 1.45, 5.9), '#7b9691', .2)
    P('satin', slab([(-8.2, 0), (8.2, 0), (0, 10)], 26, .2).at(ry=PI / 2).at(0, 19.4, -.6), '#7a3f34')
    for i in range(1, 6): P('satin', box(26.2, .35, .35, 0).at(0, 19.4 + i * 1.62, 7.7 - i * 1.32), '#5f2f28', .2)
    P('satin', box(3, 8, 3, .2, 1).at(8, 22, -1), '#a45a3f'); P('satin', box(3.6, .8, 3.6, .2, 1).at(8, 29.2, -1), '#d8cdb8')
    for dx in (-8, 0, 8):
        for y in (4, 12.6):
            if dx or y > 5:
                P('glow', sheet(3.6, 4.6).at(dx, y, 5.96), '#ffd9a0', .1); [P('satin', box(*q, 0).at(dx + a, y + b, 6), '#f4eddc', .2) for q, a, b in (((.6, 5.4, .5), -2, -.4), ((.6, 5.4, .5), 2, -.4), ((4.6, .7, .7), 0, -.6), ((4.6, .6, .5), 0, 4.5), ((.3, 4.6, .4), 0, 0), ((3.6, .3, .4), 0, 2.2))]
                for s in (-1, 1): P('satin', box(1.2, 5, .35, .1, 1).at(dx + s * 2.95, y - .1, 6.1), '#3f5a50', .2)
    P('gloss', box(3.4, 6.4, .5, .15, 1).at(0, 1.6, 6), '#a8332a', .3); P('metal', ball(.28, 8, 6).at(1.1, 4.4, 6.4), BRASS, .1); P('satin', box(5.4, .8, 2.4, .15, 1).at(0, 1.2, 7), '#d8cdb8', .3); P('satin', slab([(-3.1, 0), (3.1, 0), (0, 1.6)], 1.6, .1).at(0, 8.4, 6.6), '#efe6d2', .3)


def west():
    """Things hung on the blank end wall, faced for a moment in the long diving turn."""
    x = -X; W = lambda m, g, c, w=.6: E(m, g.at(x=x, ry=PI / 2), c, w)
    for q, (n, w, h, z, y, t) in enumerate((('art_atticsea', 32, 22, 22, 47, .05), ('art_atticportrait', 11, 14, 52, 26, -.06))): put('far', art(n, w, h, '#c79a4c', 1.6, 'gilt'), .8, x=x + .8, y=y, z=z, ry=PI / 2, rz=t)
    # Sledge on two pegs, high up, and a pair of old skis crossed beside it
    for s in (-1, 1): W('oak', tube([(s * 4.4, 0, 1.4), (s * 4.4, 20, 1.4), (s * 4.4, 24, 1.9), (s * 4.4, 26, 3.4)], .7, 7).at(-1, 82, 0), '#a8402f'); W('metal', cyl(.4, .4, 3.4, 8).at(s * 3 - 1, 105, 0, rx=PI / 2), IRON, .2)
    for i in range(4): W('oak', box(2, 17, .6, .15, 1).at(-1 + (i - 1.5) * 2.3, 84, 2.4), '#dcb88c')
    for y in (86, 98): W('oak', box(9.6, 1.4, .9, .2, 1).at(-1, y, 1.6), '#a8402f')
    for s in (-1, 1): g = box(2.1, 44, .5, .15, 1); k = np.clip((g.v[:, 1] - 38) / 6, 0, 1); g.v[:, 2] += k ** 2 * 2.4; W('oak', g.at(0, -22, 1 + .3 * s).at(rz=s * .3).at(28, 66, 0), '#c98f58'); W('hide', box(2.8, 2.4, 1, .3, 1).at(0, -1, 1.2 + .3 * s).at(rz=s * .3).at(28, 66, 0), '#3a251a', .3)


def racket(x, z):
    t = dict(x=x, y=2, z=z + 2.4, rx=-.16, rz=.12); E('oak', tube([(math.cos(a) * 4.2, 14.6 + math.sin(a) * 5.4, 0) for a in np.linspace(0, 2 * PI, 25)[:-1]], .42, 6, True).at(**t), '#d3a876', .4); E('oak', tube([(0, 0, 0), (0, 9.3, 0)], .6, 7).at(**t), '#a8794c', .4); E('hide', tube([(0, -.2, 0), (0, 4.6, 0)], .75, 7).at(**t), '#4a2f22', .3)
    for i in range(-4, 5): k = i * .82; h = 5.4 * math.sqrt(1 - (k / 4.2) ** 2); w = 4.2 * math.sqrt(max(0, 1 - (i * 1.05 / 5.4) ** 2)); E('matte', tube([(k, 14.6 - h, 0), (k, 14.6 + h, 0)], .07, 3).at(**t), '#d9cba6', .05); E('matte', tube([(-w, 14.6 + i * 1.05, .05), (w, 14.6 + i * 1.05, .05)], .07, 3).at(**t), '#d9cba6', .05)


def bears(x, y, z):
    """A one-eyed bear and a rag ball in the open top of the chest."""
    b = blob([((0, 4.4, 0), (3.7, 4.2, 3.1), 0), ((0, 10, .3), (3.2, 2.9, 2.8), 0), ((0, 9.4, 2.6), (1.4, 1.1, 1), 0)] + [p for s in (-1, 1) for p in (((s * 2.6, 12.4, 0), (1.15, 1.15, .6), 0), ((s * 3.8, 5.4, 1.4), (1.2, 2.7, 1.2), s * .5), ((s * 2.4, 1.4, 3.6), (1.45, 1.4, 3), 0))], .4, 6, 1900); t = dict(x=x - 3, y=y, z=z + 2, ry=PI + .3)
    E('wool', b.at(**t), '#9c7446', .8); E('gloss', ball(.4, 8, 6).at(1.1, 10.2, 2.7).at(**t), '#14100d', .1); E('gloss', ball(.45, 8, 6, .8).at(0, 9.6, 3.4).at(**t), '#14100d', .1); E('fabric', tube([(math.cos(a) * 2.7, 7.4, math.sin(a) * 2.6) for a in np.linspace(0, 2 * PI, 17)[:-1]], .6, 5, True).at(**t), '#4d6d8a', .2)
    g = ball(3.3, 24, 14); a = np.floor((np.arctan2(g.v[:, 2], g.v[:, 0]) + PI) / (2 * PI) * 6 + 1e-3).astype(int) % 6; E('fabric', g.at(x + 5.4, y - .2, z - 1, rz=.4), np.array([lin(c) for c in ('#a8483c', '#e3d3ad', '#50738a', '#d9a94c', '#6d8a5c', '#e3d3ad')])[a], .5)


def steamer(w, h, d):
    out = [('hide', box(w, h * .62, d, .5, 2), '#33443f'), ('hide', cushion(w, h * .4, d, 1.0, 8, 1.4).at(0, h * .6, 0), '#33443f')]
    for x in (-.36, 0, .36): out += [('oak', box(2.6, h * .62, .8, .2, 1).at(x * w, .2, -d / 2), '#a4764a'), ('oak', box(2.6, .8, d - 2, .2, 1).at(x * w, h * 1.0 + .3, 0), '#a4764a')]
    for y in (.4, h * .52): out.append(('metal', box(w + .3, 1.6, d + .3, .2, 1).at(0, y, 0), '#9c7a44'))
    for s in (-1, 1): out += [('metal', box(3, 3, 3, .5, 2).at(s * (w / 2 - 1.2), 0, q * (d / 2 - 1.2)), BRASS) for q in (-1, 1)] + [('hide', tube([(s * w / 2, h * .42, -3), (s * (w / 2 + 1.2), h * .36, -2), (s * (w / 2 + 1.2), h * .36, 2), (s * w / 2, h * .42, 3)], .6, 6), '#231713')]
    out += [('metal', box(4, 4.6, .8, .3, 1).at(0, h * .44, -d / 2 - .3), BRASS), ('art_atticlabelB', sheet(6, 6).at(-7, 3.6, 0).at(0, 0, -d / 2 - .06, ry=PI), '#ffffff'), ('art_atticlabelA', sheet(7, 5.2).at(6.4, 4.4, 0).at(0, 0, -d / 2 - .06, ry=PI, rz=0), '#ffffff')]
    return out


def ghost(x, z):
    """Wing chair under a dust sheet. The shape is a height field with folds that hang to the floor."""
    n, m = 30, 30; v, f = [], []; sm = lambda a, b, t: (lambda k: k * k * (3 - 2 * k))(np.clip((t - a) / (b - a), 0, 1))
    def top(u, w):   # u across, w from the front (-1) to the back (1)
        back = 39 * sm(.36, .62, w) * (1 - .12 * u * u); arm = 23.5 * sm(.52, .72, abs(u)); seat = 16.5; return max(seat, arm, back) - 1.1 * math.exp(-((w - .1) / .5) ** 2) * (abs(u) < .5)
    for j in range(m + 1):
        for i in range(n + 1):
            u, w = (i / n * 2 - 1) * 1.25, (j / m * 2 - 1) * 1.25; q = max(abs(u), abs(w)); a = math.atan2(w, u)
            if q <= 1: p = (u * 10.6, top(u, w), w * 10.6)
            else:
                k = 1 / q; h = top(u * k, w * k); d = (q - 1) / .25; fold = math.sin(a * 13 + 1.3 * math.sin(a * 3)); p = (u * k * 10.6 + math.cos(a) * (1 + .8 * fold) * d ** .8 * .9, max(.15, h * (1 - d ** .9)), w * k * 10.6 + math.sin(a) * (1 + .8 * fold) * d ** .8 * .9)
            v.append((p[0] + .18 * math.sin(p[1] * .7 + i), p[1] + .16 * math.sin(i * 1.1) * math.sin(j * .9), p[2]))
    for j in range(m):
        for i in range(n): a = j * (n + 1) + i; f.append((a, a + n + 1, a + n + 2, a + 1))
    E('fabric', Geo(v, f).at(x, 0, z), '#e6ddcb', 1.1)
    for s in (-1, 1): E('walnut', lathe([(0, 0), (.7, 0), (1.2, 1), (.9, 2)], 10).at(x + s * 9.4, 0, z - 9.4), '#a87150', .2)


def rug(x, y, z, r, c, l):
    """Rolled carpet lying along x, its layers showing at the end."""
    E('wool', cyl(r, r, l, 22, .4).at(x - l / 2, y + r, z, rz=-PI / 2), c, .9); a = np.linspace(0, 5 * PI, 46); s = .5 + (r - .8) * a / (5 * PI)
    for e in (-1, 1): E('card', tube([(x + e * (l / 2 + .02), y + r + math.sin(t) * q, z + math.cos(t) * q) for t, q in zip(a, s)], .2, 4), '#d8c39a', .2)
    for q in (-l * .28, l * .28): E('card', lathe([(r, 0), (r + .35, .3), (r + .35, .7), (r, 1)], 20).at(x + q, y + r, z, rz=-PI / 2), '#c9ab74', .2)


def gramophone(x, z):
    for y, h, w in ((0, 26, 21),): E('walnut', box(w, 1.4, 25, .4, 2).at(x, y + h - 1.4, z), '#b77d58'); E('walnut', box(w - 1.4, h - 3.4, 23.4, .3, 1).at(x, 2, z), '#a87150'); E('walnut', box(w, 2, 25, .4, 1).at(x, 0, z), '#8f5c40')
    for s in (-1, 1): put('far', panel(10.4, 20, '#b77d58'), x=x - 10.2, y=3, z=z + s * 5.8, ry=-PI / 2); E('metal', ball(.7, 8, 6).at(x - 11.4, 13, z + s * 1.4), BRASS, .2)
    c = (x + 1, 26, z - 1); E('walnut', box(15, 5, 15, .5, 2).at(*c), '#c08660'); E('gloss', cyl(6.2, 6.2, .5, 40, .1).at(c[0], 31.4, c[2]), '#191614'); E('satin', cyl(1.9, 1.9, .1, 20, 0).at(c[0], 31.9, c[2]), '#a8372c'); E('metal', tube([(c[0], 28.6, c[2] - 7.5), (c[0], 28.6, c[2] - 10), (c[0], 26.6, c[2] - 10.2)], .35, 6), '#8d8378')
    # Fluted brass horn, turned towards the room
    n = 24; P = []; 
    for i in range(15): k = i / 14; P.append((.7 + 9.6 * k ** 2.6, k * 17))
    g = lathe(P, n * 2); a = np.arctan2(g.v[:, 2], g.v[:, 0]); k = (g.v[:, 1] / 17) ** 2; q = 1 + .07 * k * np.cos(a * 8); g.v[:, 0] *= q; g.v[:, 2] *= q; b = Geo(g.v * .985, [f[::-1] for f in g.f])
    for h, c_ in ((g, '#c08a45'), (b, '#d9a85c')): E('gilt', h.at(rx=-.5).at(rz=.95).at(c[0] + 5, 34.4, c[2] + 5.4), c_, 1)
    E('metal', tube([(c[0] + 6, 31, c[2] + 6), (c[0] + 7, 33.4, c[2] + 6.6), (c[0] + 5.4, 34.6, c[2] + 5.6)], .6, 8), BRASS); E('metal', tube([(c[0] + 5.4, 34, c[2] + 5.2), (c[0] + 4, 33.8, c[2] + 3), (c[0] + 2.6, 32.6, c[2] + 1.6)], .4, 7), BRASS)


def drawers(x, z):
    E('walnut', box(17, 34, 21, .3, 1).at(x + .4, 2.4, z), '#9a6848'); E('walnut', box(18, 1.6, 22, .5, 2).at(x, 36.4, z), '#b77d58')
    for i, (y, h) in enumerate(((4, 10), (14.6, 9.4), (24.6, 5), (30.2, 5))): 
        out = 2.6 if i == 2 else 0; E('walnut', box(1.2, h, 19, .3, 2).at(x - 8.5 - out, y, z), '#c08660')
        if out: E('oak', box(3, h - 1, .5, 0).at(x - 9, y, z - 8.8), '#d3b189'); E('oak', box(3, h - 1, .5, 0).at(x - 9, y, z + 8.8), '#d3b189'); E('fabric', cushion(3, 2, 7, .4, 5).at(x - 9.4, y + h - 1, z + 2, ry=.2), '#c98a86', .4)
        for s in (-1, 1): E('metal', tube([(x - 9.2 - out, y + h / 2 + .6, z + s * 5 - 1.4), (x - 10 - out, y + h / 2 - .4, z + s * 5 - 1), (x - 10 - out, y + h / 2 - .4, z + s * 5 + 1), (x - 9.2 - out, y + h / 2 + .6, z + s * 5 + 1.4)], .22, 5), BRASS, .2)
    for a in (-1, 1): [E('walnut', lathe([(0, 0), (.9, 0), (1.3, 1), (1, 2.6)], 10).at(x + b * 7.4, 0, z + a * 9), '#8f5c40', .2) for b in (-1, 1)]
    # Mantel clock stopped at ten to four, candlestick
    E('walnut', slab([(-7, 0), (7, 0), (6.6, 1.6), (4.4, 2.6), (3.4, 7), (0, 9.4), (-3.4, 7), (-4.4, 2.6), (-6.6, 1.6)], 5, .4).at(ry=-PI / 2).at(x, 38, z - 2), '#a87150'); E('matte', cyl(2.7, 2.7, .3, 24, 0).at(x - 2.5, 43, z - 2, rz=PI / 2), '#efe6cf', .4); E('metal', lathe([(2.6, 0), (3.1, .3), (2.6, .6)], 24).at(x - 2.5, 43, z - 2, rz=PI / 2), BRASS, .3)
    for l, a in ((1.7, 2.1), (2.3, -.4)): E('satin', box(.1, l, .3, 0).at(rx=a).at(x - 2.9, 43, z - 2), '#1b1614', .1)
    E('metal', lathe([(0, 0), (2.2, 0), (2.3, .5), (.6, 1.4), (.5, 5), (1, 5.6), (1, 6.6), (0, 6.6)], 14).at(x, 38, z + 7), BRASS, .3); E('matte', cyl(.6, .55, 4, 10).at(x, 44.4, z + 7), '#efe4c6', .2); E('glow', lathe([(0, 0), (.36, .5), (.28, 1.2), (0, 2.3)], 8).at(x, 48.8, z + 7), '#ffd9a0', .1)


def hoops(L):
    """Only in previews: where the game will draw its hoops."""
    for g in L['gates']:
        d = np.array(g['d']); s = np.cross(d, (0, 1, 0)); s /= np.linalg.norm(s); u = np.cross(s, d); add('hoops', 'gloss', tube([np.array(g['p']) + (s * math.cos(a) + u * math.sin(a)) * g['r'] for a in np.linspace(0, 2 * PI, 33)[:-1]], .4, 6, True), '#f0b52c' if g['gold'] else '#38c8e8')


def build(L):
    r = np.random.default_rng(4)
    roof(r); shell(r); wardrobe(); dummy(); trunk(); bed(); ladder(); gilt(); horse(); train_set(r); locomotive(); coach(); cage(); eaves(r)
    if 'preview' in sys.argv: hoops(L); VIEWS.extend(lap_views(L))
