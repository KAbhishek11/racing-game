"""Rooftop Run: the town in late golden light (town.py), and what only this race has: two kites over the gardens, gulls, a sailing dinghy a play tent on the lawn and buoys in the bay. Measurements: src/races/rooftops.ts."""
import math, sys, numpy as np
import geo, town, town_houses as H, room_garage_props as G
from geo import Geo, box, cushion, lathe, cyl, ball, tube, slab, sheet, blob, join, lin
from room_dining import flip, grad, quad, frame

PI = math.pi
MATS, AMBIENT, AIR, SUN, SKYART = town.look('afternoon'); MATS['zinc'] = ('tin', 34, .42, .55, .2)
ART = {'art_garpeg': '#8f6640', 'art_garlabels': '#c4a075', 'art_garcal': '#d9d3bd', 'art_garposter': '#c9803f', 'art_gardial': '#efc878', 'art_garsoil': '#4f6b3a'}   # drawn in src/races/garage_art.ts
RED, CREAM, TEAL, SUNNY, NAVY = '#d8402f', '#f6ecd6', '#1f8a8c', '#f2b632', '#24405f'
PANO = (-60, 150, 150)
VIEWS = [((-628, 41, -81), (-622, 34, 0), 72), ((-606, 40, -52), (-672, 40, -40), 62), ((-642, 40, -50), (-578, 36, -36), 62), ((-617, 34, -44), (-670, 38, -98), 60), ((-625, 36, -118), (-625, 36, 60), 66), ((500, 50, -44), (418, 26, 78), 50), ((-560, 48, -226), (-692, 40, -157), 40), ((-420, 90, 236), (-330, 118, 320), 60), ((292, 196, -20), (322, 166, -14), 60), ((1190, 30, 10), (1290, 60, 50), 64)]


def mix(a, b, t): t = min(1, max(0, t)); a, b = (lin(q) if isinstance(q, str) else q for q in (a, b)); return a * (1 - t) + b * t
def lamps(L): return town.lamps(L, 'afternoon')
def both(p, m, g, t, w=1.):
    """Cloth: seen from both sides, its weave in centimetres."""
    if m == 'canvas' and g.uv is not None and np.ptp(g.uv) < 1.01: g.uv = g.uv * np.ptp(g.v, axis=0)[[2, 1]]
    geo.add(p, m, g, t, w); b = flip(g); n = np.asarray(t) if not isinstance(t, str) else t; geo.add(p, m, b, n, w)
def soften(pts, k=6):
    """A smooth line through points."""
    p = np.array(pts, float); q = np.vstack([2 * p[0] - p[1], p, 2 * p[-1] - p[-2]]); out = []
    for i in range(1, len(q) - 2):
        for t in np.linspace(0, 1, k, endpoint=False): a, b, c, d = q[i - 1:i + 3]; out.append(.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3))
    return np.array(out + [p[-1]])


# ---------------------------------------------------------------- things that move, each round its own origin
def string(id, a, foot):
    """The line goes down to whoever holds it, and sags."""
    a, f = np.array(a, float), np.array(foot, float); pts = [a + (f - a) * t + np.array((0, -14 * math.sin(t * PI), 0)) for t in np.linspace(0, 1, 13)]; geo.add(id, 'matte', tube(pts, .16, 3), '#efe6d2', .1)
def ribbon(id, at, way, n, long, tints):
    """A tail: a cord with bows of cloth that flutter each their own way."""
    p = np.array(at, float); w = np.array(way, float); line = [p + w * long * t + np.array((math.sin(t * 9) * 2.4 * t, 0, math.cos(t * 7) * 2.6 * t)) for t in np.linspace(0, 1, 26)]; geo.add(id, 'matte', tube(line, .2, 4), CREAM, .2)
    for i in range(n):
        q = line[int((i + 1) / n * 25)]; t = tints[i % len(tints)]
        for s in (-1, 1): both(id, 'canvas', Geo([(0, 0, 0), (s * 4.2, 1.7, .6), (s * 4.6, -1.3, -.7), (s * 2.2, .1, .8)], [(0, 1, 3), (0, 3, 2), (3, 1, 2)]).at(*q, ry=i * 1.3, rz=.5 * math.sin(i * 2.1)), t, .3)
def kites(L):
    # the diamond: four panels bellied by the wind, on a cross of spars. The wind comes in from the sea, so it leans back with its face to +x and down
    w, up, lo = 15, 13, 21; A = lambda m, g, t, k=1.: (both if m == 'canvas' else geo.add)('kite1', m, g.at(0, 0, 0, rz=.42).at(0, 0, 0, ry=-.35), t, k); n = 8
    for sy, sz, t in ((1, 1, RED), (1, -1, SUNNY), (-1, 1, SUNNY), (-1, -1, RED)):
        v, f = [], []
        for i in range(n + 1):
            for j in range(n + 1 - i): a, b = i / n, j / n; v.append((-3.2 * 4 * a * b, sy * a * (up if sy > 0 else lo), sz * b * w))
        at = lambda i, j: sum(n + 1 - k for k in range(i)) + j
        for i in range(n):
            for j in range(n - i):
                f.append((at(i, j), at(i + 1, j), at(i, j + 1)))
                if j < n - i - 1: f.append((at(i + 1, j), at(i + 1, j + 1), at(i, j + 1)))
        A('canvas', Geo(v, f if sy * sz > 0 else [q[::-1] for q in f]), t)
    A('matte', tube([(.3, up, 0), (.3, -lo, 0)], .32, 6), '#b98d55', .4); A('matte', tube([(.3, 0, -w), (-1.6, 0, 0), (.3, 0, w)], .3, 6), '#b98d55', .4); e = [(0, up, 0), (0, 0, w), (0, -lo, 0), (0, 0, -w)]; [A('matte', tube([a, b], .24, 5), CREAM, .1) for a, b in zip(e, e[1:] + e[:1])]
    for q in ((0, 6, 0), (0, -9, 0)): A('matte', tube([q, (9, -4, 0)], .12, 3), '#efe6d2', .1)
    ribbon('kite1', (-8, -19, 0), (-.55, -.72, .1), 8, 46, (RED, CREAM, SUNNY)); string('kite1', (8, -4, 3), (-5, -163, 123))
    # the delta: a wide swept wing with a keel, in stripes, and two streamers
    B = lambda m, g, t, k=1.: (both if m == 'canvas' else geo.add)('kite2', m, g.at(0, 0, 0, rz=.30).at(0, 0, 0, ry=.5), t, k); S = (TEAL, CREAM, NAVY, CREAM, TEAL)
    for s in (-1, 1):
        for k in range(5):
            v, f = [], []
            for a in np.linspace(k / 5, (k + 1) / 5, 4):
                top, low = 13 - 17 * a, -9 + 3.2 * a + 1.8 * abs(math.sin(a * 5 * PI)) ** .5; low = min(low, top - .05)
                for b in np.linspace(0, 1, 6): v.append((-3.4 * math.sin(a * PI) * math.sin(b * PI * .8 + .3) - 3 * a, top + (low - top) * b, s * a * 24))
            for i in range(3):
                for j in range(5): q = (i * 6 + j, i * 6 + j + 1, i * 6 + j + 7, i * 6 + j + 6); f.append(q if s > 0 else q[::-1])
            B('canvas', Geo(v, f), S[k])
        B('matte', tube([(.3, 13, 0), (-2.7, -4, s * 24)], .32, 6), '#3b4247', .4); B('canvas', Geo([(-3, -8, s * 5), (-3, -8, s * 7)] + [(-3 - 5 * t - 2 * math.sin(t * 8 + s), -8 - 36 * t, s * (5 + z) + 2 * math.sin(t * 6)) for t in np.linspace(.12, 1, 9) for z in (0, 2)], [(2 * i, 2 * i + 1, 2 * i + 3, 2 * i + 2) for i in range(9)]), (RED, SUNNY)[s > 0], .4)
    B('matte', tube([(.3, 13, 0), (.3, -9, 0)], .34, 6), '#3b4247', .4); B('canvas', Geo([(0, 7, 0), (0, -7, 0), (8, -2, 0)], [(0, 1, 2)]), RED, .5); string('kite2', (8, -3, 0), (-60, -126, 96))


def gull():
    """Herring gull on stiff wings, bill to -z: 36 from tip to tip."""
    P = 'gull'; body = blob([((0, 0, 0), (2.3, 2.1, 5.2), 0), ((0, .5, -4.6), (1.75, 1.7, 2.4), 0), ((0, .1, 5.2), (1.5, 1.0, 3.2), 0)], .42, 6, 1100); geo.add(P, 'satin', body, '#f7f4ec')
    geo.add(P, 'satin', lathe([(0, 0), (.62, .1), (.5, 1.5), (.16, 2.7), (0, 2.8)], 8).at(0, .35, -6.7, rx=-PI / 2 - .12), '#eab23a', .3); geo.add(P, 'satin', join(*[ball(.24, 8, 6).at(s * 1.2, .95, -5.9) for s in (-1, 1)]), '#1c1c1c', .1)
    tail = Geo([(-.9, 0, 6.6), (.9, 0, 6.6), (3, .1, 10.6), (1.1, .25, 11.2), (-1.1, .25, 11.2), (-3, .1, 10.6)], [(0, 5, 4, 3, 2, 1)]); both(P, 'satin', tail, '#f7f4ec', .4)
    # a wing: rises to the wrist, falls to the tip, swept back beyond it; thick in front, fine behind
    X = [0, 2, 4.5, 7.5, 10, 12.5, 15, 17, 18.4]; Y = [.7, 1.3, 2.2, 2.9, 3.0, 2.7, 2.1, 1.5, 1.0]; F = [-2.6, -2.9, -3.7, -4.5, -4.3, -3.2, -1.6, .2, 2.0]; B = [3.2, 3.3, 2.9, 2.2, 1.8, 2.0, 2.4, 2.9, 3.1]; th = [.8, .8, .7, .6, .5, .4, .3, .2, .08]; prof = [(0, 0), (.12, .8), (.34, 1), (.66, .5), (1, .05), (.66, 0), (.34, -.12), (.12, -.4)]
    for s in (-1, 1):
        v = [(s * X[i], Y[i] + b * th[i], F[i] + (B[i] - F[i]) * a) for i in range(9) for a, b in prof]; m = len(prof); f = [(i * m + j, i * m + (j + 1) % m, (i + 1) * m + (j + 1) % m, (i + 1) * m + j) for i in range(8) for j in range(m)] + [tuple(range(8 * m, 9 * m))]
        g = Geo(v, f if s < 0 else [q[::-1] for q in f])
        def tint(x, y, z): a = abs(x); i = min(7, int(np.searchsorted(X, a, 'right')) - 1); k = (z - F[i]) / (B[i] - F[i]); return mix(mix('#a9b4bb', '#f7f4ec', (k - .78) / .1), '#20242a', (a - 13.6) / 1.2)
        geo.add(P, 'satin', g, grad(g, tint), 1, 50)


def sailer():
    """A varnished dinghy with cream sails, on its way to -z, water at y 0 (the origin sits at the level of the sea)."""
    P = 'sailer'; n = 15; ring = 11; half = 34; v = []; out = lambda t: 10.5 * max(0, 1 - max(0, t) ** 2.3) ** .75 * (1 - .28 * max(0, -t) ** 2)   # t: -1 stern, 1 bow
    for i in range(n):
        t = -1 + 2 * i / (n - 1); w = max(.15, out(t)); y = 7.4 + 2.6 * max(0, t) ** 2 + .8 * max(0, -t) ** 2
        for j in range(ring): a = -PI / 2 + PI * j / (ring - 1); v.append((w * math.copysign(abs(math.sin(a)) ** .72, math.sin(a)), y - (y + 2.5) * abs(math.cos(a)) ** .8, -t * half - 1.5 * max(0, t) * abs(math.cos(a)) * -2.2))
    f = [(i * ring + j, i * ring + j + 1, (i + 1) * ring + j + 1, (i + 1) * ring + j) for i in range(n - 1) for j in range(ring - 1)]; hull = Geo(v, f + [tuple(range(ring))[::-1]]); inner = flip(Geo(hull.v * (.93, 1, .95) + (0, .9, 0), f)); band = lambda x, y, z: mix('#7c4422', '#f3ead4', (4.9 - y) / .25) if y > 1.2 else mix('#f3ead4', '#233c57', (1.2 - y) / .2)
    geo.add(P, 'satin', hull, grad(hull, band)); geo.add(P, 'satin', inner, '#b07a45')
    for s in (-1, 1): geo.add(P, 'gloss', tube([v[i * ring + (ring - 1 if s > 0 else 0)] for i in range(n)], .55, 6), '#5d3018', .5)
    fore = Geo([(out(t) * .92 * s, 8.2 + 2.6 * t * t, -t * half * .97) for t in np.linspace(.42, 1, 6) for s in (-1, 1)], [(2 * i, 2 * i + 1, 2 * i + 3, 2 * i + 2) for i in range(5)]); both(P, 'satin', fore, '#c08a50', .6)
    for z in (4, 20): geo.add(P, 'satin', box(19, 1, 4.6, .2).at(0, 5.2, z), '#c89458', .5)
    geo.add(P, 'satin', box(.9, 13, 5, .3).at(0, -2, half + 2.6), '#7c4422', .4); geo.add(P, 'gloss', tube([(0, 10, half + 2.6), (1.5, 11.4, half - 9)], .4, 6), '#c89458', .2)
    H = 146; geo.add(P, 'gloss', tube([(0, 0, -8), (0, H * .5, -8), (0, H, -7)], [1.15, 1.05, .6], 8), '#c79a5e'); geo.add(P, 'gloss', tube([(0, 18, -8), (6.6, 17.4, 33)], .7, 7), '#c79a5e', .5)
    belly = lambda u, h: math.sin(min(1, u * 1.15) * PI * .86) * 5.4 * (1 - .4 * h)   # wind from the right side: the cloth bellies to -x... and out over the boom
    def main(x, y, z): u, h = x / 100 + .5, y / 100; L_ = 40 * (1 - h) ** .82 * (1 + .18 * math.sin(h * PI)) + .6; k = u * L_; return (k * .16 * (1 - h * .4) + belly(u, h) * L_ / 40, 20 + h * (H - 27), -7.2 + k)
    def jib(x, y, z): u, h = x / 100 + .5, y / 100; return (belly(u, h) * .8 * (1 - h) + u * 3, 12 + h * 100 + u * 4 * (1 - h), -half + 1 + h * 25 + u * 23.5 * (1 - h))
    m = sheet(100, 100, 9, 24, main)
    for lo, hi, t in ((0, 9, '#f7efdc'), (9, 11, '#c8452f'), (11, 24, '#f7efdc')): both(P, 'canvas', Geo(m.v, m.f[lo * 9:hi * 9], m.uv[lo * 36:hi * 36] * (40, 120)), t); both(P, 'canvas', sheet(100, 100, 6, 12, jib), '#f3e7cd')
    for a, b in (((0, 114, -7.4), (0, 10.5, -half + .6)), ((0, H - 2, -7), (0, 8.4, half)), ((0, 112, -7.4), (10, 8, -6)), ((0, 112, -7.4), (-10, 8, -6))): geo.add(P, 'matte', tube([a, b], .16, 3), '#d8d2c4', .1)
    p = sheet(9, 5, 8, 1, lambda x, y, z: (math.sin(x * .8) * .8, y + H - 5, x + 5 - 7)); both(P, 'canvas', p, RED, .3)


# ---------------------------------------------------------------- the garage one starts from
def garage_things(I0, I1):
    """Along the left wall a workbench under a board of tools, along the right one shelves; no deeper than the solids in _town.ts, 8 units. The things are those of Dad's garage (room_garage_props.py), built in centimetres."""
    C = H.K / 100; x0, x1 = I0 * H.K - 760, I1 * H.K - 760; rng = np.random.default_rng(12); SAME = {'chrome': 'metal', 'jar': 'gloss', 'cotton': 'canvas', 'plank': 'oak', 'beam': 'oak', 'ply': 'oak'}
    A = lambda m, g, t='#ffffff', w=1.: geo.add('house', SAME.get(m, m), g, np.tile(t, (len(g.v), 1)) if np.ndim(t) == 1 else t, w * 2.2); [H.R.uniform(0, 9, 3) for _ in 'ab']   # the numbers the plain garage draws, so that all after it stays as it is
    def at(side, z, y, out=4., turn=0., s=C, **k): x, r = (x0 + out, PI / 2) if side == 'l' else (x1 - out, -PI / 2); return lambda g: g.at(0, 0, 0, s=s, **k).at(x, y, z, ry=r + turn)   # with its front into the room
    def label(q, i, w, h, y, d): g = sheet(w, h); g.uv = (np.asarray(g.uv) + (i % 2, 1 - i // 2)) / 2; A('art_garlabels', q(g.at(0, y, d / 2 + .12)), '#ffffff', 1.3)
    def carton(side, z, y, w, h, d=22, i=None, open_=False, turn=0., tint='#e9d9c0', out=4., flap=(.9, .5, 1.3, .7)):
        q = at(side, z, y, out, turn); G.carton(A, q, w, h, d, rng, open_, tint, True, flap)
        if i is not None: k = min(w * .62, h * .8 / .66 * .8); label(q, i, k, k * .66, h * .16, d)
    def pots(side, z, y, n, r=7.5, tint='#c2683f', out=4.):
        """Clay pots one in the other, rims showing."""
        q = at(side, z, y, out)
        for i in range(n): b = i * 3.1; A('matte', q(lathe([(0, .2), (r * .66, 0), (r * .7, .3), (r * .93, 9.6), (r * 1.06, 9.7), (r * 1.08, 12.6), (r * .98, 12.8), (r * .9, 10), (0, 9.4)][3 if i else 0:9 if i == n - 1 else 7], 16).at(0, b, 0)), mix(tint, '#e6c3a2', rng.uniform(0, .3)), .6)
    def coil(q, r, n, t, thick=1.05):
        """A garden hose wound up, each turn lying a little differently, its brass end sticking out."""
        a = np.linspace(0, n * 2 * PI, n * 12); A('rubber', q(tube([((r + .9 * math.sin(e * .37) + (i % 2) * 1.2) * math.cos(e), 1 + e / (2 * PI) * 1.25 + .4 * math.sin(e * 1.7), (r + .9 * math.sin(e * .37)) * math.sin(e)) for i, e in enumerate(a)], thick, 6)), t, .8); e = n * 1.25 + 1
        A('rubber', q(tube(soften([(r, e, 0), (r + 1, e + .4, 4), (r - 2, e + 1, 9), (r - 6, e + .6, 12)], 3), thick, 6)), t, .3); A('metal', q(tube([(r - 6, e + .6, 12), (r - 8, e + .5, 13), (r - 11, e + .2, 14.4)], [1.5, 1.3, .7], 8)), '#c9a24e', .3)
    full = G._lathe, G._tube, G.ball; G.ball = lambda r, seg=24, rings=14, sy=1.: ball(r, max(8, round(seg * .6)), max(5, round(rings * .6)), sy); G._lathe, G._tube = lambda p, seg=32, cap=False: lathe(p, max(11, round(seg * .62)) if seg > 11 else seg, cap), lambda p, r, seg=8, closed=False: tube(p, r, max(4, seg - 2) if seg > 4 else seg, closed)   # seen from a plane, a third of a metre is a finger long: fewer sides do
    red, blue, cream, green, mustard = '#a8402c', '#3f6f8a', '#efeae0', '#5f7f5a', '#d8a02c'

    # the bench: a worn top on four legs
    top, z0, z1 = 30.7, -16.6, -79.2; zm, l = (z0 + z1) / 2, z0 - z1; B = lambda g, t='#ecd2a2', w=1.: A('oak', g, t, w)
    B(box(l, 2.4, 8.3, .3, 1).at(x0 + 4.1, top - 2.4, zm, ry=PI / 2), '#f0dab0'); B(box(l - 2, 2.6, .9, .1, 1).at(x0 + 7.1, top - 5, zm, ry=PI / 2), '#d9b888', .7)
    for z in (z0 - 1.6, -44.6, z1 + 1.6): [B(box(2.2, top - 2.4, 2.2, .2, 1).at(x0 + e, 0, z), '#d9b888', .6) for e in (1.3, 6.4)]
    G.chest(A, at('l', -31.4, 0, 3.9), 66, 23, 80, '#a8261d', (8, 8, 11, 13, 17), (1, 5))
    carton('l', -53, 0, 37, 33, 22, 3, turn=.04); carton('l', -52.4, 33 * C + .05, 27, 22, 19, None, True, -.1, '#dcc296', flap=(1.1, .6, 1.5, .9))
    G.paint(A, at('l', -64.2, 0, 4.2), 10, 23, red, 3, True, 5, .4, None, 18); G.tin(A, at('l', -64, 23 * C, 3.7), 8.5, 19, cream, None, 16, .5); G.paint(A, at('l', -70.6, 0, 3.6, 1.), 8.5, 19, blue, 3, True, 9, .2, None, 18)
    # on it
    G.vice(A, at('l', -25.4, top, 4.6, 0, C * .82), '#4f7288', 4)
    for i, (z, c, lid) in enumerate(((-34.4, '#8d9196', '#c8a24a'), (-37.6, '#b08b52', '#b5402c'), (-41, '#a3a6aa', '#e6e0d0'))): G.jar(A, at('l', z, top, 2 + i % 2 * .7, i), 3.9, 10, c, lid, rng)
    G.radio(A, at('l', -51.4, top, 2.6, .14, C * .9)); q = at('l', -59.4, top, 3.); G.mug(A, q, '#3f6f7c'); [A('gloss', q(tube([(0, 1.6, 0), (math.cos(a) * 3.6, 14 + a, math.sin(a) * 3.2)], .36, 5)), c, .3) for a, c in ((.3, '#c23a2a'), (1.7, '#e0b02c'), (3, '#2f6f5a'), (4.4, '#e0b02c'))]
    G.paint(A, at('l', -65, top, 4.4, .6), 6.4, 12, green, 3, False, 14, None, '#c9ccd0', 18); G.lamp(A, at('l', -73.4, top, 2.8, -.3, C * .86), '#2f6f62')
    flat = lambda z, out, r, y=0.: (lambda g: g.at(0, 0, 0, rx=-PI / 2, s=C).at(x0 + out, top + y, z, ry=PI / 2 + r)); G.hammer(A, flat(-33, 6.4, 1.3, .5), 30); G.tapemeasure(A, at('l', -45.6, top, 6)); G.driver(A, flat(-47.4, 6.8, -1.4, .5), 22); G.spanner(A, flat(-59, 6.7, -1.2, .12), 22, 2.2)
    for x, z, a, w, h, d in ((2.2, -20.2, .04, 26, 3, 7), (2.4, -20, -.08, 21, 2.4, 9)): B(box(w, h, d, .1, 1).at(0, 0, 0, s=C).at(x0 + x, top + (1. if h < 3 else 0), z, ry=PI / 2 + a), '#f0d6ae', .5)
    for _ in range(46):   # shavings round the vice
        a, r = rng.uniform(0, 6.28), rng.uniform(1.5, 5.5); x, z = x0 + min(7.6, max(.6, 4.6 + math.cos(a) * r)), -25.4 + math.sin(a) * r * 1.2; A('oak', tube([(x + math.cos(t) * .2, top + .2 + math.sin(t) * .2, z + t * .1) for t in np.linspace(a, a + 5, 6)], .06, 3), '#f3dcb4', .1)
    # the board over it, 176 by 90 cm, with the outline of each tool painted where it hangs
    k = C / .625; P = lambda g: g.at(112, -56, 144.6).at(0, 0, 0, s=k).at(x0 + .4, 35.6, z0 - 1.6, ry=PI / 2); W = lambda px, py: (lambda g: P(g.at(0, 0, 0, s=.625).at(-112 + px / 12, 112 - py / 12, -143.1)))
    A('art_garpeg', P(sheet(110, 56).at(-57, 56, -144.)), '#ffffff', 1.6); B(P(frame(112.8, 58.8, [(0, -.6), (0, 2), (1.6, 2), (1.6, .4)]).at(-57, 84, -144.6)), '#d9b888', .6)
    G.saw(A, W(100, 178)); G.hammer(A, W(625, 330), 30, '#b98248'); G.hammer(A, W(725, 330), 28, '#8a4a30', '#6f7378'); [G.spanner(A, W(835 + i * 47, 300), l) for i, l in enumerate((26, 23, 20.5, 18, 15.5, 13)) if i != 2]; G.pliers(A, W(90, 480)); G.pliers(A, W(190, 480), '#2f5a7a')
    [G.driver(A, W(290 + i * 45, 560), 22, c) for i, c in enumerate(('#d9571f', '#d9571f', '', '#d8b02c', '#2f5a7a')) if c]; A('metal', W(620, 600)(slab([(-1.8, 0), (2.4, 0), (2.4, 27.4), (21.6, 27.4), (21.6, 30.6), (-1.8, 30.6)], .5, .1)), '#c3c6ca', .4); q = W(880, 590); A('gloss', q(box(35.6, 6.4, 2, .3, 1).at(14, -1.6, .6)), '#d8b02c', .5); A('gloss', q(box(6, 1.8, 2.2, .3, 1).at(14, 1.6, .7)), '#a9d04a', .2)
    for px, py in ((100, 60), (150, 60), (608, 98), (642, 98), (708, 98), (742, 98), *((835 + i * 47, 300 - 7.5 * (l - 2)) for i, l in enumerate((26, 23, 20.5, 18, 15.5, 13))), (90, 455), (190, 455)): A('metal', W(px, py)(tube([(0, 0, -.8), (0, 0, 1.6), (0, .9, 2)], .24, 4)), '#c9ccd0', .1)
    # a narrow shelf with tins over the board
    B(box(l, 1.1, 5.4, .12, 1).at(x0 + 2.7, 67.4, zm, ry=PI / 2), '#ecd2a2', .7); [A('metal', tube([(x0 + .2, 64.2, z), (x0 + 4.4, 67.3, z)], .28, 4), '#3a3d41', .2) for z in (-22, -48, -74)]; z = z0 - 2
    while z > z1 + 6: r = float(rng.choice([5.6, 5.6, 7, 4.4])); G.tin(A, at('l', z - r * C, 68.5, 2.9), r, r * 2.1, G.pick(rng, [blue, '#c8892c', cream, green, red, mustard, '#6a5a7a', '#8fa58a']), None, 12, rng.uniform(.3, 2.8)); z -= 2 * r * C + rng.uniform(.3, 2.6)
    # behind the bench: the window, under it what the garden needs
    H.card('pane', [(I0 + .012, 2.6, 1.15), (I0 + .012, 3.3, 1.15), (I0 + .012, 3.3, 1.85), (I0 + .012, 2.6, 1.85)], uv=H.cell(0, 0)); zw, yw = -97.35, 49.5; Q = lambda g: g.at(x0 + .3, yw, zw, ry=PI / 2)
    A('satin', Q(frame(26, 26, [(0, -.3), (0, 1), (.3, 1.2), (1.5, 1.2), (1.7, .9), (1.7, -.2)])), cream, .6); [A('satin', Q(box(*b, .8, .1, 1).at(0, y, .3)), cream, .3) for b, y in (((.9, 23.4), -11.7), ((23.4, .9), -.45))]; A('satin', box(28, .9, 4.2, .2, 1).at(x0 + 2.1, 36, zw, ry=PI / 2), cream, .4); q = at('l', -92.6, 36.9, 2.6); pots('l', -92.6, 36.9, 1, 6, out=2.6)
    for i in range(11): a = i * 2.4; r = 2 + i % 3 * 2.4; A('leafage', q(blob([((0, 0, 0), (3.2, 2.2, 3), 0)], 1.4, 1, 60).at(math.cos(a) * r, 11 + (i * 7 % 5) * 1.6, math.sin(a) * r * .8)), H.LEAF if i % 2 else H.LEAF2, .3); (A('matte', q(ball(1.7, 7, 5).at(math.cos(a) * r * 1.2, 16 + (i * 7 % 5) * 1.5, math.sin(a) * r)), '#d8402f', .2) if i % 2 else None)
    for kind, z, long, turn in (('rake', -86.6, 112, .05), ('broom', -108, 104, -.06), ('spade', -12.2, 108, 0)): G.garden(A, (lambda g, z=z, turn=turn: g.at(0, 0, 0, s=C).at(0, 0, 0, rx=-.15).at(x0 + 6.4, .1, z, ry=PI / 2 + turn)), kind, long)
    G.wateringcan(A, at('l', -97.6, 0, 4.4, .1), '#8fa09a'); A('gloss', at('l', -116.4, 0, 4)(cushion(24, 38, 11, 2, 7)), '#3f6b3a', .8); A('art_garsoil', at('l', -116.4, 0, 4)(sheet(18, 26, 4, 5, lambda x, y, z: (x, y, 1.6 * math.cos(x / 18 * PI) * math.sin(y / 26 * PI) ** .5)).at(0, 6, 5.7)), '#ffffff', 1.)
    coil(lambda g: g.at(0, 0, 0, rx=PI / 2, s=C).at(x0 + .6, 47, -12.2, ry=PI / 2), 12, 5, '#4a7d4c'); A('metal', tube([(x0, 51, -12.2), (x0 + 3.2, 50.6, -12.2), (x0 + 3.4, 52, -12.2)], .3, 5), '#3a3d41', .2)

    # shelves: rough boards on posts, from the floor to over one's head
    ys, za, zb = (14.6, 33., 51.4), -15, -110.4; zm, l = (za + zb) / 2, za - zb
    for y in ys: B(box(l, 1.2, 7.8, .14, 1).at(x1 - 3.95, y, zm, ry=PI / 2), '#ecd2a2'); B(box(l, 1.7, .5, .08, 1).at(x1 - 7.6, y - .9, zm, ry=PI / 2), '#d9b888', .5)
    for z in (za - 1, -47, -79, zb + 1): [B(box(1.7, 62, 1.7, .15, 1).at(x1 - e, 0, z), '#d6b483', .6) for e in (1, 7)]
    f, a, b, c = 0, *(y + 1.25 for y in ys)
    # the first bay is the one everybody sees at the start
    carton('r', -24.6, f, 42, 33, 22, 0, turn=.03); G.paint(A, at('r', -35.6, f, 4.6), 10, 23, mustard, 3, True, 21, .3, None, 18); G.football(A, at('r', -42.4, f, 4.4))
    G.wateringcan(A, at('r', -25.2, a, 4, .1, C * .92), '#6f8f94'); pots('r', -34, a, 4); pots('r', -39.2, a, 2, 6.4, '#b5583a'); coil(at('r', -43.4, a, 5, 0, C * .5), 11, 4, '#d9772f')
    carton('r', -21.8, b, 32, 26, 21, None, True, -.06, flap=(1.2, .45, .9, 1.6)); A('fabric', at('r', -21.8, b + 3, 4)(cushion(24, 22, 15, 3, 5)), '#a8543c', .5)
    G.paint(A, at('r', -30.6, b, 4.4, .4), 8.5, 19, red, 3, True, 31, .6, None, 18); G.paint(A, at('r', -36.4, b, 3.8, 2.), 8.5, 19, blue, 2, True, 34, None, None, 18); G.paint(A, at('r', -33.6, b + 19 * C, 3.9, 1.), 7.5, 15, cream, 3, True, 37, None, None, 18); [G.jar(A, at('r', z, b, o, z), 3.7, 10, c_, t, rng) for z, o, c_, t in ((-40.6, 5.6, '#8d9196', '#c8a24a'), (-43.4, 5, '#b08b52', '#b5402c'))]
    carton('r', -23.4, c, 38, 27, 22, 1, turn=-.05, tint='#dcc296'); G.helmet(A, at('r', -34, c, 4, .4), '#c23a2a'); G.flask(A, at('r', -39.4, c, 4), '#2f6f5a'); G.tin(A, at('r', -43.4, c, 4), 5.6, 12, green, None, 14, .5)
    # further in
    pots('r', -53, f, 4, 9, '#b5583a'); carton('r', -67.6, f, 50, 36, 22, 2, turn=-.02); carton('r', -90, f, 40, 30, 22, None, True, .05, '#dcc296'); G.tin(A, at('r', -102.6, f, 4.2), 10, 23, '#6a5a7a', None, 16, 1.)
    carton('r', -56, a, 40, 28, 22, 3); carton('r', -71, a, 30, 34, 21, None, turn=.06, tint='#dcc296'); [G.tin(A, at('r', z, a, 4), r, r * 2.2, t, None, 16, z) for z, r, t in ((-84, 8.5, green), (-90.4, 8.5, '#c8892c'), (-96.4, 7, red), (-102, 8.5, blue))]
    pots('r', -52, b, 3, 7, '#c2683f'); carton('r', -63, b, 36, 28, 22, 0, tint='#dcc296'); G.boots(A, at('r', -74.4, b, 4.4, -.1, C * .74), '#a8402c'); carton('r', -89, b, 44, 30, 22, 1); [G.tin(A, at('r', z, b, 4.6), 5.6, 12, t, None, 12, .4) for z, t in ((-101, mustard), (-105, blue))]
    carton('r', -57, c, 48, 26, 22, 2); A('fabric', at('r', -72, c, 4)(cushion(30, 13, 22, 1.5, 5)), '#5a7a94', .5); A('fabric', at('r', -72, c + 12 * C, 4, .06)(cushion(28, 11, 20, 1.5, 5)), '#c9a45a', .5); carton('r', -90, c, 40, 30, 22, 3); A('satin', at('r', -102, c, 4)(ball(12, 16, 10)), '#d9772f', .7)
    # over them the ladder on its hooks; the corner by the door, and the narrow walls beside it
    G.ladder(A, lambda g: g.at(0, 0, 0, rx=PI / 2, s=C).at(x1 - 1.5, 73.4, -62, ry=PI / 2), 270, 36, 9, 'zinc', '#d8d8d4'); [A('metal', tube([(x1, 69.4, z), (x1 - 3.2, 66.4, z), (x1 - 3.6, 68.4, z)], .3, 5), '#3a3d41', .2) for z in (-34, -90)]
    G.garden(A, lambda g: g.at(0, 0, 0, s=C).at(0, 0, 0, rx=-.15).at(x1 - 6.2, .1, -11.4, ry=-PI / 2), 'fork', 104); w = lambda g, x, y: g.at(0, 0, 0, s=C, ry=PI).at(x, y, -7.95)
    A('art_garcal', w(sheet(20, 29.5), x1 - 4.1, 40), '#ffffff', 1.5); A('art_garposter', w(sheet(21, 30), x0 + 4.1, 56), '#ffffff', 1.5); [A('satin', w(box(8, 8, 1.2, .5, 1).at(0, 0, -.3), x0 + 4.4, 44), '#ece8dc', .3), A('satin', w(box(2.6, 4, 1.4, .3, 1).at(0, 2, .5), x0 + 4.4, 44), '#d8d2c2', .1)]
    G._lathe, G._tube, G.ball = full
H.garage_things = garage_things


# ---------------------------------------------------------------- things that stay
def tent(x=418, z=78, r=26, h=54):
    """A play tent on the lawn: four panels over crossed poles, its door tied back towards the way home, a pennant on top."""
    A = lambda m, g, t, w=1.: geo.add('garden', m, g.at(x, 0, z, ry=.35), t, w); C = [(-r, r), (r, r), (r, -r), (-r, -r)]; tip = np.array((0, h, 0)); n = 6
    for k in range(4):
        a, b = (np.array((q[0], 0, q[1]), float) for q in (C[k], C[(k + 1) % 4])); out = (a + b) / 2 / r
        def at(u, t): p = a + (b - a) * u; q = p + (tip - p) * t * .93; return q - out * 2.6 * math.sin(t * PI) * math.sin(u * PI)
        for i in range(n):
            if k == 1 and i in (2, 3): lo = .52   # the door, above it the cloth goes on
            else: lo = 0
            v = [at((i + e) / n, lo + (1 - lo) * t) for t in np.linspace(0, 1, 7) for e in (0, 1)]; f = [(2 * j, 2 * j + 1, 2 * j + 3, 2 * j + 2) for j in range(6)]; t = (CREAM, RED)[i % 2] if k % 2 else (CREAM, TEAL)[i % 2]
            for g, w in ((Geo(v, f), 1), (Geo(v, [q[::-1] for q in f]), .4)): A('canvas', g, t, w)
        top = tip + (tip - a) * .16; A('matte', tube([a, top], .75, 6), '#b98d55', .4)
    A('canvas', cushion(30, 2.4, 30, .6, 5).at(0, .1, 0), '#d9b45a', .5); both('garden', 'canvas', Geo([(x, h + 9, z), (x, h + 2, z), (x + 3, h + 5, z + 13)], [(0, 1, 2)]), SUNNY, .3); A('gloss', ball(5, 18, 12).at(38, 0, 10), '#f4f1e8'); A('gloss', lathe([(4.96, -1.5), (5.12, 0), (4.96, 1.5)], 18).at(38, 5, 10, rx=.9), RED, .3)
def buoys():
    """Round the turn over the bay: red and white, leaning a little in the swell."""
    for x, z, t, a in ((1222, 58, RED, .12), (1236, -92, SUNNY, -.1), (1168, -190, RED, .08)):
        A = lambda m, g, c, w=1.: geo.add('garden', m, g.at(0, 0, 0, rz=a).at(x, -8, z), c, w); A('gloss', lathe([(0, -3), (6, -2), (8.4, 1.5), (8.4, 4), (6, 7.4), (2, 8.6), (0, 8.6)], 20), t); A('gloss', lathe([(8.46, 1.6), (8.5, 2.6), (8.46, 3.8)], 20), CREAM, .5); A('satin', cyl(.7, .5, 17, 8).at(0, 8, 0), '#3b4247', .5); A('gloss', lathe([(0, 25), (3.6, 25), (0, 31)], 18), t, .5)


def lap_views(L):
    """What the player sees, each few seconds."""
    fr, n = L['frames'], len(L['frames']); at = lambda s: fr[int(s / L['ds']) % n]; return [(tuple(np.array(at(s)['p']) + (0, 3.4, 0)), tuple(at(s + 42)['p']), 66) for s in range(60, int(L['length']), 190)]
def rings(L):
    """Only in previews: where the game will draw its hoops."""
    for g in L['gates']: d = np.array(g['d']); s = np.cross(d, (0, 1, 0)); s /= np.linalg.norm(s); u = np.cross(s, d); geo.add('hoops', 'gloss', tube([np.array(g['p']) + (s * math.cos(a) + u * math.sin(a)) * g['r'] for a in np.linspace(0, 2 * PI, 33)[:-1]], .4, 6, True), '#f0b52c' if g['gold'] else '#38c8e8')


def build(L):
    town.town(L, near=('family', 'grandma', 'beach'), time='afternoon'); buoys(); tent(); kites(L); gull(); sailer()
    if 'preview' in sys.argv: rings(L); VIEWS.extend(lap_views(L))
