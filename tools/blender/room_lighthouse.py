"""Lighthouse Lift: the street with the three houses at dusk, and what this race has there of its own (src/races/lighthouse.ts): paper lanterns over the gardens, a warm skylight on the
Beach House, a two-master dressed with lights, the hoist on the shore, a fire on the beach, a table laid in the garden under strings of lights, the turning beam and three gulls.
The houses, the ground, the sea and the lighthouse itself come from town.py. y is up, a metre is 33 units."""
import math, numpy as np
from geo import *
import town

PI = math.pi
MATS, AMBIENT, AIR, SUN, SKYART = town.look('dusk')
ART = {'art_neonlantern': '#ff9a4a', 'art_neonflame': '#ff8a2a'}      # painted in src/races/lighthouse.ts, brightest at the foot
MATS = {**MATS, 'stone': ('plaster', 30, .92, 0, .9)}
PANO = (430, 90, 60)
P = 'garden'                                                    # one light page with the rest of what stands about
OAK, TAR, CREAM, IRON, ROPE, SAIL, TEAK = '#a58560', '#3a332d', '#e9e0cc', '#3b4046', '#b09a72', '#d8c9a8', '#8a5f3c'
VIEWS = [
    ((165, 60, 84), (-60, 130, 70), 70),            # the start, up along the clock tower
    ((180, 300, -54), (600, 238, -60), 66),         # over the gardens, lanterns
    ((640, 262, -52), (816, 290, -70), 66),         # the skylight on the Beach House
    ((1090, 130, -100), (1330, 150, -240), 66),     # down to the lighthouse
    ((1340, 230, -60), (1200, 60, 14), 66),         # down to the two-master
    ((1180, 66, 30), (1050, 70, 90), 66),           # hoist and shore
    ((640, 74, 118), (440, 40, 92), 66),            # the garden party
    ((330, 44, 84), (190, 36, 70), 66),             # the arch
]


def rod(p, q, r, seg=6): return tube([p, q], r, seg)
def sag(p, q, dip, n=9): p, q = np.array(p, float), np.array(q, float); return [p + (q - p) * t - np.array((0, dip * 4 * t * (1 - t), 0)) for t in np.linspace(0, 1, n)]
def noise(g, amp, seed):
    """Makes something hewn, washed or weathered of a smooth body."""
    r = np.random.default_rng(seed); a, b = r.uniform(.05, .22, (4, 3)), r.uniform(0, 6, 4); g.mapped(); g.v = g.v + sum(np.sin(g.v @ a[i] + b[i])[:, None] * np.roll([1, .6, .8], i) for i in range(4)) * amp / 4; return g


def whole(g):
    """The picture once over all of it."""
    g.mapped(); g.uv = (g.uv - g.uv.min(0)) / np.ptp(g.uv, axis=0); return g


def bulbs(p, q, dip, n, r=1.15, page=P, cable=True, first=False):
    """A string of lights from p to q: a black cable with warm bulbs hanging below it."""
    c = sag(p, q, dip, n + 2)
    if cable: add(page, 'matte', tube(c, .28, 4), '#26221f', .3)
    for x, y, z in (c if first else c[1:-1]): add(page, 'bulb', ball(r, 6, 4, 1.2).at(x, y - r * 2.6, z), '#ffffff', .2); add(page, 'matte', cyl(.55, .55, 1, 5, 0).at(x, y - .9, z), '#26221f', .2)


def schooner(S):
    """Two masts, sails furled on their booms, wooden deck, a boat a little too old for show; dressed over all with lights for the evening."""
    ca, sa = math.cos(S['yaw']), math.sin(S['yaw']); l, m, top = S['l'], S['mast'], S['top']
    T = lambda x, y, z: (S['x'] + ca * x + sa * z, y, S['z'] - sa * x + ca * z)                       # x forward, z to starboard
    A = lambda mat, g, c, w=1.0: add(P, mat, g.at(S['x'], 0, S['z'], ry=S['yaw']), c, w)
    n, k = 22, 9; half = lambda u: 12.6 * (max(0, 1 - abs(u) ** 2.6)) ** .72 * (1 if u > 0 else .72 + .28 * (1 - abs(u))) + (2.2 if u < -.9 else 0); sheer = lambda u: 17 + 5.5 * u * u + 2.2 * u
    v, f = [], []
    for i in range(n + 1):
        u = -1 + 2 * i / n; b, y1 = max(.25, half(u)), sheer(u)
        for j in range(k): t = j / (k - 1); s = math.sin(t * PI / 2) ** .8; v.append((u * l / 2 * (.86 + .14 * t), -9 + (y1 + 9) * t, b * s))
        for j in range(k): t = j / (k - 1); s = math.sin(t * PI / 2) ** .8; v.append((u * l / 2 * (.86 + .14 * t), -9 + (y1 + 9) * t, -b * s))
    w = 2 * k
    for i in range(n):
        for j in range(k - 1): a = i * w + j; f += [(a, a + w, a + w + 1, a + 1)]; a += k; f += [(a + 1, a + w + 1, a + w, a)]
    f += [tuple(range(k - 1)) + (k - 1, 2 * k - 1) + tuple(range(2 * k - 2, k, -1))]
    hull = Geo(v, f); y = hull.v[[list(q) for q in hull.f if len(q) == 4]].mean(1)[:, 1]
    col = np.array([lin('#7c3a2e') if q < -1 else lin(CREAM) if q > 13.6 else lin('#23404a') for q in hull.v[:, 1]]); col *= (.86 + .14 * np.sin(hull.v[:, 0] * .7) * np.sin(hull.v[:, 1] * 1.3))[:, None]
    add(P, 'satin', hull.at(S['x'], 0, S['z'], ry=S['yaw']), col, 1)
    d = [(u * l / 2 * .985, half(u) * .97) for u in np.linspace(-.985, .985, 25)]; deck = Geo([(x, sheer(2 * x / l) - 1.6, z) for x, z in d] + [(x, sheer(2 * x / l) - 1.6, -z) for x, z in d], [(i, i + 1, i + 26, i + 25) for i in range(24)]); A('oak', deck, '#b08c62')
    for s in (-1, 1): A('oak', tube([(u * l / 2, sheer(u) + .3, s * half(u)) for u in np.linspace(-.99, .99, 21)], .75, 5), TEAK, .5)
    for x, a, b, h in ((-2, 13, 9, 4.6), (-46, 9, 8, 3.6), (43, 6, 6, 3)): q = sheer(2 * x / l) - 1.6; A('oak', box(a, h, b, .4, 1).at(x, q, 0), TEAK); A('oak', box(a + 1.4, .8, b + 1.4, .3, 1).at(x, q + h, 0), CREAM); [A('bulb', cyl(.95, .95, .3, 8, 0).at(x + i * a / 3.4, q + h * .55, s * (b / 2 + .1), rx=s * PI / 2), '#ffffff', .2) for i in (-1, 1) for s in (-1, 1)]
    for x in (-m, m):
        A('oak', cyl(1.7, 1.0, top - 12, 10, .1).at(x, 12, 0), OAK); A('gloss', ball(1.5, 8, 6).at(x, top - .4, 0), '#c9a24a', .3); A('oak', rod((x - .5, 32, 0), (x - 38 if x < 0 else x - 34, 33.5, 0), 1.1, 7), OAK)
        a = [(x - 3 - i * 3.3, 35.4 + .5 * math.sin(i * 1.9), .3 * math.sin(i * 2.4)) for i in range(10)]; A('linen', tube(a, [1.6, 2.5, 2.9, 2.6, 3, 2.7, 2.7, 2.3, 2, 1.2], 8), SAIL); [A('matte', tube([(q[0], q[1] + 3.1 * math.cos(t), q[2] + 3.1 * math.sin(t)) for t in np.linspace(0, 2 * PI, 9)[:-1]], .22, 4, True), ROPE, .2) for q in a[1::2]]
        A('oak', rod((x - .5, 98, 0), (x - 15, 118, 0), .8, 6), OAK, .5)
        for s in (-1, 1):
            for e in (-5, 2): A('matte', rod((x, top - 34, s * .8), (x + e, sheer(0) - 1, s * 12), .22, 4), '#4a4238', .2)
            for h in range(5): t = (h + 1) / 7; A('matte', rod((x - 5 * (1 - t), 17 + (top - 51) * t, s * (12 - 11.2 * t)), (x + 2 * (1 - t), 17 + (top - 51) * t, s * (12 - 11.2 * t)), .16, 3), ROPE, .1)
    bow, stern = l / 2 + 15, -l / 2 + 2; A('oak', rod((l / 2 - 14, 21, 0), (bow, 30, 0), 1.2, 7), OAK); A('matte', rod((m, top - 34, 0), (bow - 1, 30, 0), .24, 4), '#4a4238', .2); A('matte', rod((m, top - 60, 0), (l / 2 - 1, 24, 0), .22, 4), '#4a4238', .2)
    a = [(m + 6 + i * 3.7, 45 - i * 1.7, 0) for i in range(8)]; A('linen', tube([(l / 2 - 3 + (i - 4) * 2.6, 27.4 + (i - 4) * .7, .4 * math.sin(i * 2)) for i in range(9)], [.8, 1.6, 2, 2.2, 2, 2.1, 1.8, 1.5, .7], 7), SAIL)
    for p, q, dip, c in (((bow, 31, 0), (m, top, 0), 3, 11), ((m, top, 0), (-m, top, 0), 5, 7), ((-m, top, 0), (stern, 24, 0), 3, 12)): bulbs(T(*p), T(*q), dip, c)
    A('matte', tube([(l / 2 - 8, 20, 5), (l / 2 + 8, 6, 9), (l / 2 + 20, -8, 14)], .35, 4), ROPE, .1)
    for x, s in ((-30, 1), (8, -1), (30, 1)): z = s * (half(2 * x / l) + 1.6); A('rubber', ball(2.2, 8, 6, 1.5).at(x, 7, z), '#d8d2c2', .4); A('matte', rod((x, 13, z), (x, 19, z - s), .2, 3), ROPE, .1)
    A('gloss', lathe([(1.1, 0), (3.3, .4), (3.6, 2), (3.3, 3.4), (1.1, 3.8)], 12).at(-52, 21, 4, rx=.4), '#c8452f', .4); A('matte', tube([(-20 + 3 * math.cos(t) * (1 + t / 30), 15.6 + t * .09, 6 + 2.4 * math.sin(t)) for t in np.linspace(0, 18, 50)], .4, 4), ROPE, .3)  # life ring, coil of rope


def hoist(C, H):
    """A small quay crane of riveted iron that lifts boats out of the water."""
    x, z, top = C['x'], C['z'], C['top']; hx, hy, hz = C['hook']; paint = '#4f6f63'
    add(P, 'stone', noise(box(28, 17, 28, 1.6, 2), .7, 3).at(x, -3, z), '#9a9284'); add(P, 'satin', cyl(6.5, 5.4, 4, 14, .4).at(x, 14, z), paint)
    add(P, 'satin', cyl(3.4, 2.5, top - 22, 12, .1).at(x, 18, z), paint)
    for y in (18, 60, 104, top - 8): add(P, 'satin', cyl(4.2, 4.2, 2.4, 12, .3).at(x, y, z), '#41594f', .5)
    j = z + 14; add(P, 'satin', box(3.6, 3.6, j - hz + 6, .3, 1).at(hx + (x - hx) * .5, top - 4.5, (j + hz - 6) / 2), paint)
    for s in (-1, 1): add(P, 'satin', rod((x + s * 1.4, top - 44, z - 2), (hx + s * 1.2, top - 5, hz + 12), .9, 6), paint, .6)
    add(P, 'satin', box(9, 11, 8, .5, 1).at(x, top - 13, z + 13), '#41594f'); add(P, 'metal', rod((x, top, z + 13), (hx, top - .5, hz), .3, 4), '#5a5550', .2); add(P, 'metal', cyl(3, 3, 1.6, 14, .2).at(hx + .8, hy - 1.5, hz, rz=PI / 2), '#6b645a', .4)
    add(P, 'metal', tube([(x + 5 + 4 * math.cos(t), 44, z + 4 * math.sin(t)) for t in np.linspace(0, 2 * PI, 15)[:-1]], .4, 5, True), '#6b645a', .3); add(P, 'metal', rod((x, 44, z), (x + 5, 44, z), .9), '#6b645a', .2)
    add(P, 'bulb', ball(2.2, 8, 6).at(hx + 3, top - 12, hz + 10), '#ffffff', .3); add(P, 'metal', lathe([(4.2, 0), (3.6, 1.6), (.8, 3.4), (.6, 6)], 12).at(hx + 3, top - 10.5, hz + 10), '#2f3a36', .4)
    # hanging from its pulley: chain, block, hook and a net of floats
    h = 'hook'
    for i in range(24): add(h, 'metal', tube([(math.sin(t) * .62 * (i % 2), -2 - i * 2.35 + math.cos(t) * 1.5, math.sin(t) * .62 * ((i + 1) % 2)) for t in np.linspace(0, 2 * PI, 9)[:-1]], .24, 4, True), '#6a655e', .3)
    add(h, 'satin', box(4.4, 6.4, 3, .8, 2).at(0, -64, 0), '#c98f2b'); add(h, 'metal', cyl(1.8, 1.8, 3.4, 12, .2).at(-1.7, -60.8, 0, rz=-PI / 2), '#5a5550', .5)
    add(h, 'metal', tube([(0, -64, 0), (0, -66, 0), (1.9, -67.6, 0), (2.4, -69.6, 0), (1, -71.4, 0), (-1.2, -71, 0), (-2, -69.4, 0)], [.7, .8, .9, 1, 1, .8, .3], 7), '#7a746a', .8)


def party(C):
    """Supper in the garden: a long table with a cloth, chairs pushed back, posts with lights to and fro across the way."""
    X, Z, w, top, t = C['x'], C['z'], C['half'], C['top'], C['table']; rng = np.random.default_rng(8)
    for x, z in zip(X, Z):
        for s in (-1, 1): add(P, 'oak', cyl(1.5, 1.1, top, 8, .1).at(x, 0, z + s * w), '#8d7355'); add(P, 'stone', cyl(5, 4.4, 5, 10, .6).at(x, 0, z + s * w), '#a89d8c', .5)
        bulbs((x, top - 1, z - w), (x, top - 1, z + w), 9, 8)
    for i in range(len(X) - 1):
        for s in (-1, 1): bulbs((X[i], top - 1, Z[i] + s * w), (X[i + 1], top - 1, Z[i + 1] + s * w), 6, 9)
    A = lambda m, g, c, wt=1.0: add(P, m, g.at(t['x'], 0, t['z'], ry=-.045), c, wt); L, W, H = t['l'], t['w'], t['h'] - 3
    for x in (-L * .44, -L * .15, L * .15, L * .44): [A('oak', box(1.8, H - 1, 1.8, .15, 1).at(x, 0, s * W * .36), '#8d7355', .4) for s in (-1, 1)]
    def cloth(x, y, z): e = max(0, abs(y) - W / 2); return (x, H + .5 - e * .96, math.copysign(min(abs(y), W / 2) + .5 + e * .1 + .35 * e * math.sin(x * .55) * .3, y))
    g = sheet(L, 2, 60, 12); g.v[:, 1] = (g.v[:, 1] - 1) * (W / 2 + 5); g.v = np.array([cloth(*p) for p in g.v]); g.uv = g.uv * (L, W); g.f = [q[::-1] for q in g.f]; g.uv = g.uv.reshape(-1, 4, 2)[:, ::-1].reshape(-1, 2); A('linen', g, '#efe6d6')
    for i, x in enumerate(np.linspace(-L * .43, L * .43, 9)):
        for s in (-1, 1):
            A('gloss', lathe([(1.2, 0), (2.7, .35), (2.8, .5), (0, .3)], 14).at(x + rng.normal(0, .6), H + .5, s * 6.4), ['#f3efe6', '#dfe7ea', '#e8d6c4'][i % 3], .5); A('gloss', lathe([(.8, 0), (.15, .2), (.15, 1.7), (.95, 2.4), (.8, 3.8)], 8).at(x + 3.4, H + .5, s * 5.1), '#9fb0a8', .3)
            if rng.random() < .86:
                out, turn = W / 2 + 5 + rng.uniform(0, 5), rng.normal(0, .25); c = ['#8a5f3c', '#6f7f78', '#a34c39', '#c9b48a'][int(rng.integers(4))]; q = join(box(6.4, .7, 6, .2, 1).at(0, 7.4, 0), box(6.2, 1.6, .5, .2, 1).at(0, 14.4, 3), box(6.2, 1.2, .5, .2, 1).at(0, 11.4, 2.9), *[box(.7, 7.4, .7, .1, 1).at(a * 2.8, 0, b * 2.6) for a in (-1, 1) for b in (-1, 1)], *[box(.7, 8.4, .6, .1, 1).at(a * 2.8, 7.7, 2.9) for a in (-1, 1)])
                A('oak', q.at(x, 0, s * out, ry=turn + (0 if s > 0 else PI)), c, .7)
        if i % 2 == 0: A('gloss', cyl(1.5, 1.7, 3.6, 10, .2).at(x + 4.6, H + .5, 0), '#c9b9a0', .3); A('bulb', ball(.8, 6, 5, 1.8).at(x + 4.6, H + 3.6, 0), '#ffffff', .2)
        elif i % 4 == 1: A('satin', lathe([(1.3, 0), (2.2, 1.6), (1.4, 4), (1.7, 4.6)], 12).at(x + 4, H + .5, .6), '#5f7f8f', .5); [A('leaf', ball(1.1, 6, 5).at(x + 4 + 1.8 * math.cos(a), H + 5.4 + .8 * math.sin(a * 3), .6 + 1.8 * math.sin(a)), ['#e7a9a0', '#f0e3c8', '#c9606a'][b % 3], .3) for b, a in enumerate(np.linspace(0, 6, 7))]
        else: A('oak', lathe([(3.2, 0), (4.2, 1.8), (3.8, 1.8), (0, .5)], 14).at(x + 4, H + .5, 0), '#a9794c', .5); [A('gloss', ball(1.15, 8, 6).at(x + 4 + 1.6 * math.cos(a), H + 1.4, 1.6 * math.sin(a)), ['#b8392c', '#d9a02c', '#8aa03c'][b % 3], .3) for b, a in enumerate(np.linspace(0, 5, 5))]
    add(P, 'fabric', cushion(30, 1.2, 22, .5, 6).at(300, .1, 122, ry=.3), '#b0584a'); add(P, 'fabric', cushion(8, 3, 8, 1, 5).at(293, 1.2, 126, ry=.8), '#e2d2ac'); add(P, 'fabric', cushion(8, 3, 8, 1, 5).at(306, 1.2, 119, ry=.2, rx=.2), '#5f7f8f')   # a rug on the grass


def fire(x, z):
    """Driftwood burning on the beach, with logs to sit on."""
    r = np.random.default_rng(4)
    for i in range(9): a = i / 9 * 2 * PI + r.normal(0, .1); add(P, 'stone', noise(ball(3.2 + r.uniform(0, 1.3), 8, 6, .7), .5, i).at(x + 12 * math.cos(a), -.8, z + 12 * math.sin(a), ry=a), '#8d8579', .5)
    for i in range(7): a = i / 7 * 2 * PI; add(P, 'oak', rod((x + 8 * math.cos(a), .6, z + 8 * math.sin(a)), (x - 1.5 * math.cos(a), 13 + r.uniform(-2, 3), z - 1.5 * math.sin(a)), 1.1, 6), '#4a3a2d', .4)
    for i in range(7): a = i * 2.4; h = 9 + r.uniform(0, 9); add(P, 'art_neonflame', whole(lathe([(0, 0), (2.4, h * .22), (1.5, h * .6), (0, h)], 6)).at(x + 2.8 * math.cos(a), 1 + r.uniform(0, 3), z + 2.8 * math.sin(a), rz=r.normal(0, .12), rx=r.normal(0, .12)), '#ffffff', .2)
    for a, l in ((.6, 34), (2.6, 30), (4.4, 28)): c, s = math.cos(a), math.sin(a); add(P, 'oak', noise(rod((x + 27 * c - s * l / 2, 2.8, z + 27 * s + c * l / 2), (x + 27 * c + s * l / 2, 2.8, z + 27 * s - c * l / 2), 3.4, 10), .8, l), '#a8957c')


def skylight(S):
    """A glazed lantern on the roof, warm from the room below, with a flat leaded top that a cat finds before anybody else."""
    x, z, w, d, y0, y1 = (S[k] for k in ('x', 'z', 'w', 'd', 'y0', 'y1')); h = y1 - y0
    add(P, 'satin', box(w, h - 12, d, .4, 1).at(x, y0, z), CREAM); add(P, 'metal', box(w + 3, 1.6, d + 3, .5, 2).at(x, y1 - 1.6, z), '#8b8f8d')
    for a in (-1, 1):
        for b in (-1, 1): add(P, 'satin', box(1.8, 11, 1.8, .2, 1).at(x + a * (w / 2 - .9), y1 - 12.4, z + b * (d / 2 - .9)), CREAM, .5)
        for i in (-1, 1): add(P, 'satin', box(1.1, 11, 1.1, .1, 1).at(x + a * (w / 2 - .6), y1 - 12.4, z + i * d * .17), CREAM, .3); add(P, 'satin', box(1.1, 11, 1.1, .1, 1).at(x + i * w * .17, y1 - 12.4, z + a * (d / 2 - .6)), CREAM, .3)
    for i in range(4): add(P, 'art_neonlantern', sheet(w - 2.4, 10.6).at(x + math.sin(i * PI / 2) * (w / 2 - 1.2), y1 - 12.3, z + math.cos(i * PI / 2) * (d / 2 - 1.2), ry=i * PI / 2), '#ffffff', .3)


def lanterns(n):
    """Paper sky lanterns: a bag of thin paper over a hoop, alight from below."""
    for i in range(n):
        o = f'lantern{i}'; g = lathe([(7.6, 0), (9.4, 5), (11, 13), (11.2, 20), (9.6, 26), (5.6, 30), (0, 31.4)], 16); g.mapped(); a = np.arctan2(g.v[:, 2], g.v[:, 0]); g.v = g.v * np.c_[1 + .025 * np.cos(a * 8), np.ones(len(a)), 1 + .025 * np.cos(a * 8)]
        add(o, 'art_neonlantern', whole(g)); add(o, 'metal', tube([(7.6 * math.cos(t), 0, 7.6 * math.sin(t)) for t in np.linspace(0, 2 * PI, 17)[:-1]], .3, 4, True), '#5a4a3a', .3)
        for t in (0, PI / 2): add(o, 'metal', rod((-7.6 * math.cos(t), .1, -7.6 * math.sin(t)), (7.6 * math.cos(t), .1, 7.6 * math.sin(t)), .16, 3), '#5a4a3a', .1)
        add(o, 'bulb', ball(1.7, 7, 6, 1.5).at(0, .4, 0), '#ffffff', .3)


def gulls(n):
    for i in range(n):
        o = f'gull{i}'; lift = (3.2, 1.2, 4.4)[i % 3]
        add(o, 'matte', tube([(0, 0, 7), (0, .1, 4.6), (0, .3, 1), (0, .4, -3), (0, .7, -5.4), (0, .6, -6.8)], [.5, 1.1, 1.8, 1.6, 1.1, .4], 8), '#eceae4'); add(o, 'satin', rod((0, .55, -6.6), (0, .3, -8.6), .28, 5), '#d99a2b', .3)
        for s in (-1, 1):
            v = [(s * 1.2, .9, -2.4), (s * 1.2, .9, 2.2), (s * 7.5, lift, -3.6), (s * 7.5, lift, .6), (s * 15.5, lift * .55, -.4), (s * 15.2, lift * .5, .9)]; top = [(0, 2, 3, 1), (2, 4, 5, 3)]; top = top if s < 0 else [q[::-1] for q in top]
            w = Geo(v + [(a, b - .35, c) for a, b, c in v], top + [tuple(j + 6 for j in q[::-1]) for q in top]); add(o, 'matte', w, np.array([lin('#8f979c')] * 4 + [lin('#2c2c2e')] * 2 + [lin('#dcdad4')] * 6), 1)
        add(o, 'matte', Geo([(-1, .1, 6), (1, .1, 6), (2.4, 0, 10), (-2.4, 0, 10), (-1, -.2, 6), (1, -.2, 6), (2.4, -.3, 10), (-2.4, -.3, 10)], [(0, 3, 2, 1), (4, 5, 6, 7)]), '#eceae4', .5)


def buoy():
    o = 'buoy'; add(o, 'satin', lathe([(0, -8), (6, -6), (10, 0), (10, 5), (7, 7.5), (0, 8)], 16), '#b8402f'); add(o, 'metal', lathe([(10.1, 1.6), (10.5, 2), (10.5, 3.4), (10.1, 3.8)], 16), '#5a4a42', .3)
    for a in range(4): t = a * PI / 2 + .4; add(o, 'satin', rod((6 * math.cos(t), 7, 6 * math.sin(t)), (2 * math.cos(t), 27, 2 * math.sin(t)), .55, 5), '#b8402f', .4)
    add(o, 'metal', lathe([(3.1, 0), (2.4, 1.2), (1.8, 4), (.8, 5.4), (0, 5.6)], 12).at(0, 15, 0), '#a5803c', .5); add(o, 'satin', cyl(2.8, 2.8, 1, 12, .2).at(0, 26.6, 0), '#8f3226', .4); add(o, 'bulb', ball(1.9, 8, 6, 1.3).at(0, 27.6, 0), '#ffffff', .4)


def ray(B):
    """The beam itself: three crossed fans of light, brightest at the lamp."""
    n, long = 12, B['long']; name = 'beam'
    for k in range(3):
        a = k * PI / 3; v, f, uv = [], [], []
        for i in range(n + 1): t = i / n; w = 3.5 + 17 * t; v += [(-w * math.cos(a), -t * 26 - w * math.sin(a), -16 - long * t), (w * math.cos(a), -t * 26 + w * math.sin(a), -16 - long * t)]
        for i in range(n): f.append((2 * i, 2 * i + 1, 2 * i + 3, 2 * i + 2)); uv += [(0, 1 - i / n), (1, 1 - i / n), (1, 1 - (i + 1) / n), (0, 1 - (i + 1) / n)]   # the export turns v round: in the game it runs from 0 at the lamp to 1
        add('beam', name, Geo(v, f, np.array(uv)), '#fff0d0', .2)


def lamps(L):
    warm = '#ffb872'; o = list(town.lamps(L, 'dusk'))
    o += [dict(type='point', pos=(x, 58, z), size=9, dir=(0, -1, 0), color=warm, radiance=34) for x, z in ((512, 98), (447, 94), (382, 89))]                                   # the party
    o += [dict(type='point', pos=(1010, 16, 150), size=5, dir=(0, -1, 0), color='#ff8a3c', radiance=130), dict(type='point', pos=(1200, 48, 11), size=8, dir=(0, -1, 0), color=warm, radiance=30), dict(type='point', pos=(1061, 132, 92), size=3, dir=(0, -1, 0), color=warm, radiance=70)]
    return o


SCHOONER = dict(x=1200, z=11, yaw=1.92, l=132, mast=25, top=150); CRANE = dict(x=1062, z=134, top=152, hook=(1058, 146, 82)); FIRE = (1010, 150)
PARTY = dict(x=[545, 480, 415, 350], z=[99, 96, 92, 86], half=27, top=78, table=dict(x=447, z=94, l=150, w=20, h=16)); SKYLIGHT = dict(x=790, z=-96, w=26, d=26, y0=258, y1=287); BEAM = dict(long=330)   # as in src/races/lighthouse.ts


def build(L):
    town.town(L, near=('grandma', 'beach', 'lighthouse'), time='dusk')
    schooner(SCHOONER); hoist(CRANE, None); party(PARTY); fire(*FIRE); skylight(SKYLIGHT); lanterns(4); gulls(3); buoy(); ray(BEAM)
