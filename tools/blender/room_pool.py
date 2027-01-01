"""Games room of a beach house, seen from toy height on a full-size pool table. Course and solids live in src/races/pool.ts; keep positions in step."""
import json, math, os, numpy as np
import geo
from road import Road, basis, track, track_props, spills, springs
from geo import Geo, box, cushion, lathe, cyl, ball, tube, slab, sheet, curtain, join, lin

PI = math.pi
FLOOR, CEIL, RX, RZ, DADO, RAIL, TOP = -80, 160, 245, 190, 6, 4.6, 4.56   # TOP: hardwood, a hair under the road that runs on it
AMBIENT = .1
SUN = {'color': [1, .72, .44], 'strength': 19.0}
SKY = {'color': [1, .90, .80], 'radiance': 6.5}
MATS = {'felt': ('wool', 13, 1, 0, .25), 'cord': ('fabric', 7, .9, 0, 1), 'terry': ('wool', 5, 1, 0, 1), 'boards': ('oak', 90, .62, 0, .5), 'ply': ('oak', 46, .6, 0, .35), 'slate': (None, 30, .7, 0, 0)}
ART = {'art_score': '#2c3335', 'art_tally': '#2c3335', 'art_mats': '#d8c49a', 'art_balls': '#f4efe2', 'art_cards': '#efe9dc', 'art_regatta': '#2f6f8f', 'art_tides': '#e9e0c8', 'art_dart': '#3a3a32', 'art_crisps': '#d8572f', 'art_surf': '#e7dfc9'}
PANO = (0, 20, 0)
FELT, WOOD, WHITE, SEA = '#2a8a55', '#d9b9a2', '#f3efe6', '#3f7480'
BALL = ['#f4efe2', '#efb51c', '#2350a8', '#c92a1e', '#5a3488', '#e8701c', '#1f7a43', '#7d2420', '#17181b']


def lap_views(stops=(0, 72, 100, 140, 200, 300, 345, 425, 520, 640, 690, 750, 790, 825, 850, 890, 930, 965, 1000, 1034, 1109, 1164, 1219, 1279)):
    """Cameras behind a car, evenly spaced round the lap, then a few of the room."""
    f = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '.cache', 'layout', 'pool.json')
    if not os.path.exists(f): return []
    rd = Road(json.load(open(f))); at = lambda s, h: tuple(float(x) for x in rd.at(s % (rd.n * rd.ds), .6, 0) + (0, h, 0))
    return [(at(s - 6, 2.5), at(s + 7, .9), 62) for s in stops]
VIEWS = lap_views() + [((20, 118, 150), (0, -8, -4), 72), ((190, 40, 120), (-60, 0, -30), 70), ((-190, 40, 60), (120, 10, -60), 70), ((0, 40, 60), (0, 30, -190), 80), ((0, 40, -60), (0, 30, 190), 80), ((-40, 30, 0), (245, 20, 0), 80), ((-95, 9, 10), (-140, 2, -20), 60)] + lap_views((22, 47, 251, 406, 925, 985, 1253))   # the last seven look at pads, springs and spills


def lamps(L):
    return [dict(type='point', pos=(x, 55.5, 0), size=4, dir=(0, -1, 0), color='#ffcf96', radiance=190) for x in (-66, 0, 66)] + [dict(type='point', pos=(221, 34, -134), size=4, dir=(0, -1, 0), color='#ffc080', radiance=60)]


# ---------------------------------------------------------------- shapes
def quad(w, h):
    """Bare rectangle facing +z, bottom centre at the origin, mapped in centimetres."""
    return Geo([(-w / 2, 0, 0), (w / 2, 0, 0), (w / 2, h, 0), (-w / 2, h, 0)], [(0, 1, 2, 3)], np.array([(0, 0), (w, 0), (w, h), (0, h)], float))
def flat(w, d): return quad(w, d).at(0, 0, 0, rx=-PI / 2).at(0, 0, d / 2)  # lying face up, centred
def frame(w, h, prof):
    v, f = [], []
    for a, z in prof:
        x, y = w / 2 - a, h / 2 - a; v += [(-x, -y, z), (x, -y, z), (x, y, z), (-x, y, z)]
    for i in range(len(prof) - 1):
        for k in range(4): m = (k + 1) % 4; f.append((i * 4 + k, i * 4 + m, i * 4 + 4 + m, i * 4 + 4 + k))
    return Geo(v, f)
def flip(g):
    g.mapped(); uv, k = [], 0
    for f in g.f: uv += list(g.uv[k:k + len(f)][::-1]); k += len(f)
    return Geo(g.v, [f[::-1] for f in g.f], np.array(uv), g.col)
def grad(g, fn): return np.array([fn(*p) for p in g.v])
def mix(a, b, t): t = min(1, max(0, t)); return lin(a) * (1 - t) + lin(b) * t
def plan(poly, y0, y1, r=.3):
    """Flat shape given in (x, z), standing between two heights."""
    return slab(poly, y1 - y0, r).at(0, 0, 0, rx=PI / 2).at(0, (y0 + y1) / 2, 0)
def arc(cx, cz, r, a0, a1, n=10): return [(cx + r * math.cos(math.radians(a0 + (a1 - a0) * i / n)), cz + r * math.sin(math.radians(a0 + (a1 - a0) * i / n))) for i in range(n + 1)]
def cell(g, i, nx, ny):
    """Points a 0..1 mapped picture at one cell of a sheet of pictures, counted from the top left."""
    g.uv = (np.asarray(g.uv) + (i % nx, ny - 1 - i // nx)) / (nx, ny); return g


# ---------------------------------------------------------------- the road
def board(rd, s0, s1, mat, tint, e=0., low=None, thick=.4, d=None, lift=0., page='track', w=1.6, step=2., art=False):
    """Solid strip that follows the road from s0 to s1. d: (left, right) offsets, otherwise the road's width plus e. low: height of a level underside."""
    n = max(1, round((s1 - s0) / step)); v, f, uv = [], [], []; S = [s0 + (s1 - s0) * i / n for i in range(n + 1)]
    for s in S:
        W = rd.W[int(s / rd.ds) % rd.n]; a, b = d or (-W - e, W + e); p, q = (rd.at(s % (rd.n * rd.ds), x, 0) + (0, lift, 0) for x in (a, b))
        for t in (p, q): v += [t, (t[0], min(t[1] - .02, low if low is not None else t[1] - thick), t[2])]
    wide = (d[1] - d[0]) if d else 2 * rd.W[int(s0 / rd.ds) % rd.n] + 2 * e
    def face(q, m): f.append(q); uv.extend(m)
    for i in range(n):
        a, b = i * 4, i * 4 + 4; u0, u1 = S[i], S[i + 1]; t0, t1 = i / n, (i + 1) / n
        face((a, a + 2, b + 2, b), [(t0, 1), (t0, 0), (t1, 0), (t1, 1)] if art else [(u0, 0), (u0, wide), (u1, wide), (u1, 0)])
        if not art:
            face((a + 1, a, b, b + 1), [(u0, .5), (u0, 0), (u1, 0), (u1, .5)]); face((a + 2, a + 3, b + 3, b + 2), [(u0, 0), (u0, .5), (u1, .5), (u1, 0)])
            if low is None: face((a + 3, a + 1, b + 1, b + 3), [(u0, 0), (u0, wide), (u1, wide), (u1, 0)])
    if not art: face((0, 1, 3, 2), [(0, 0), (0, .5), (wide, .5), (wide, 0)]); m = n * 4; face((m + 2, m + 3, m + 1, m), [(0, 0), (0, .5), (wide, .5), (wide, 0)])
    geo.add(page, mat, Geo(v, f, np.array(uv, float)), tint, w)


def rope(rd, s0, s1, side, e=.62, r=.52):
    """Braided cord along the edge of the raised road, bound with cream thread every hand's width. Few rings on the straights, more in the bends."""
    S = [s0]
    while S[-1] < s1: i = int(S[-1] / rd.ds) % rd.n; turn = math.acos(min(1, float(rd.T[i] @ rd.T[(i + 2) % rd.n]))); S.append(S[-1] + (1.3 if turn > .05 else 2.6))
    at = lambda s: rd.at(s % (rd.n * rd.ds), side * (rd.W[int(s / rd.ds) % rd.n] + e), r * .92); g = tube([at(s) for s in S], r, 9); geo.add('track', 'cord', g, '#3d6d93', .8)
    for s in np.arange(s0 + 4, s1 - 2, 9.6): geo.add('track', 'cord', tube([at(s), at(s + .7), at(s + 1.4)], r + .045, 9), '#f1e8d4', .5)


def course(L, rd, rng):
    T = lambda m, g, t='#ffffff', w=1.0: geo.add('track', m, g, t, w); fr = L['frames']; n = rd.n
    # Chalk lines on the cloth: worn, broken, drawn by hand
    laid = ((86, 193), (743, 781), (1033.2, 1084.7), (1162.7, 1211.8))  # boards, mats and towel
    on = [f['surf'] == 'felt' and not f['wall'] and f['p'][1] < .5 and not any(a < i * rd.ds < b for a, b in laid) for i, f in enumerate(fr)]
    for side in (-1, 1):
        ph = rng.uniform(0, 6, 3); i = 0
        while i < n:
            m = int(rng.integers(7, 19)); run = []
            for k in range(m + 1):
                if i + k < n and on[i + k]: run.append(i + k)
                else: break
            if len(run) > 2:
                v = []
                for a, k in enumerate(run):
                    s = k * rd.ds; w = .19 + .05 * math.sin(s * .9 + ph[0]) + .03 * math.sin(s * 2.7 + ph[1]); w *= min(1, .35 + min(a, len(run) - 1 - a)); o = side * (rd.W[k] - .1) + .10 * math.sin(s * .13 + ph[2]); v += [rd.at(s, o - w, .035), rd.at(s, o + w, .035)]
                T('matte', Geo(v, [(2 * a, 2 * a + 1, 2 * a + 3, 2 * a + 2) for a in range(len(run) - 1)]), '#e9efe6', .7)
            i += m + (1 if rng.random() < .8 else 2)
    for s in np.arange(10, n * rd.ds - 6, 8.5):
        if all(on[int(s + o) % n] for o in range(5)): T('matte', Geo([rd.at(s + a, o, .035) for a in (0, 1.6, 3.4) for o in (-.13, .13)], [(0, 1, 3, 2), (2, 3, 5, 4)]), '#e9efe6', .6)
        elif fr[int(s + 1) % n]['wall'] and fr[int(s + 1) % n]['surf'] == 'wood' and rd.W[int(s + 1) % n] > 4: T('matte', Geo([rd.at(s + a, o, .03) for a in (0, 1.6, 3.4) for o in (-.12, .12)], [(0, 1, 3, 2), (2, 3, 5, 4)]), '#efe6d2', .6)
    # School slate with two shims
    board(rd, 87, 96.3, 'ply', '#f3e2c4', .3, 0, step=1.5); board(rd, 126.7, 136.5, 'ply', '#f3e2c4', .3, 0, step=1.5)
    board(rd, 98, 125, 'slate', '#33393b', 0, .1, w=1.2); board(rd, 98, 125, 'art_tally', '#ffffff', 0, lift=.03, art=True, w=1.6, step=6)
    for a, b, d in ((96.3, 126.7, (5.6, 7.2)), (96.3, 126.7, (-7.2, -5.6)), (96.3, 98, (-5.6, 5.6)), (125, 126.7, (-5.6, 5.6))): board(rd, a, b, 'oak', '#e3b98c', 0, 0, d=d, step=30 if d[0] * d[1] > 0 else 2)
    # Plywood ramp up to the rail, on blocks
    board(rd, 145, 192, 'ply', '#f6e3c6', .5 + .7, thick=.5, step=2)
    for s in np.arange(147, 192, 11): board(rd, s, s + 1.1, 'satin', '#e8b13a', .4, lift=.03, thick=.03, step=2, w=.5)
    # Plywood kicker before the side pocket and the long wedge to come down on behind it. The lip itself is drawn by src/launch.ts
    j0, j1 = (next(i for i in range(n) if fr[i]['gap'] and not fr[i - 1]['gap']) - .4, next(i for i in range(n) if fr[i - 1]['gap'] and not fr[i]['gap'])); j0, j1 = j0 * rd.ds, j1 * rd.ds
    board(rd, j0 - 16.4, j0, 'ply', '#efd6b2', 0, TOP - .6, step=1.2); board(rd, j1, j1 + 44, 'ply', '#efd6b2', 0, TOP - .6, step=2.2)
    for k in range(4): s = j1 + 7 + k * 9; board(rd, s, s + .9, 'satin', '#e8b13a', 0, lift=.03, thick=.03, step=1, w=.5)
    # (no rope beside the launcher, whose own edges are drawn there)
    # Ramp from the rail to the cue bridge, and the one down from it
    board(rd, 652, 675.6, 'ply', '#f6e3c6', .7, thick=.5, step=2); board(rd, 744, 780, 'ply', '#f6e3c6', .7, thick=.45, step=2)
    for s in np.arange(748, 779, 6.2): board(rd, s, s + .9, 'satin', '#e8b13a', .3, lift=.03, thick=.03, step=1, w=.5)
    for sd in (-1, 1): rope(rd, 163, j0 - 19.4, sd); rope(rd, j1 + .6, 674, sd); rope(rd, 745, 765, sd)
    # Beer mats: two fanned stacks with one leaning at each end
    board(rd, 1033.3, 1048.5, 'card', '#e9d3ad', -.1, thick=.14, step=1.5); board(rd, 1069.5, 1084.7, 'card', '#e9d3ad', -.1, thick=.14, step=1.5)
    for j, s in enumerate((1053.9, 1064.7)):
        for i in range(5):
            o = rd.at(s, 0, 0); q = lambda g: g.at(o[0] + (0 if i == 4 else rng.uniform(-.5, .5)), i * .3, o[2] + (0 if i == 4 else rng.uniform(-.5, .5)), ry=0 if i == 4 else rng.uniform(-.09, .09))
            T('card', q(box(10.9, .28, 11.6, .1, 1)), '#efe0c2', .7)
            if i == 4: T('art_mats', q(cell(sheet(10.6, 11.3), j, 2, 1).at(0, -5.65, 0).at(0, 0, 0, rx=-PI / 2, ry=0).at(0, .295, 0)), '#ffffff', 1.4)
    # Beach towel
    stripe = ['#f2ead8', '#d9573d', '#f2ead8', '#2f7f93', '#f2ead8', '#e9b13e']
    e = [1164.3 + i * 2.35 for i in range(20)]
    for i in range(19): board(rd, e[i], e[i + 1], 'terry', stripe[i % 6], 2.6, 0, step=2.4, w=1.1)
    for end, sg in ((e[0], -1), (e[-1], 1)):
        for k in range(24): d = -8 + k * .7; T('terry', tube([rd.at(end, d, .12), rd.at(end + sg * 1.3, d + rng.uniform(-.25, .25), .07)], .1, 4), '#f2ead8', .3)


def cues(L, rd, rng):
    """Halves of two-piece cues, butts and tips by turns, level along the top: three carry the road and two make its kerbs."""
    P = lambda m, g, t='#ffffff', w=1.0: geo.add('track', m, g, t, w); x0, x1 = 37.6, 106.6; l = x1 - x0
    def half(z, y, turn, r0, r1, col, wrap, w=1.0):
        def lay(a, b, ra, rb, m, c, k=0.):
            g = lathe([(ra, a), (rb, b)], 16); r = np.hypot(g.v[:, 0], g.v[:, 2]); drop = r0 + (r1 - r0) * g.v[:, 1] / l; q = g.v.copy(); u = q[:, 1] if turn > 0 else l - q[:, 1]
            g.v = np.c_[x0 + u, y - drop + q[:, 0], z + q[:, 2] * turn]; g.f = [x[::-1] for x in g.f]; P(m, g, c, w)  # the axes are swapped, which turns it inside out
        R = lambda t: r0 + (r1 - r0) * t
        lay(0, .8, R(0) * .9, R(0), 'rubber', '#1b1b1d'); lay(.8, l * .30, R(0), R(.30), 'gloss', col); lay(l * .30, l * .31, R(.3) * 1.02, R(.31) * 1.02, 'gloss', '#efe6d0'); lay(l * .31, l * .72, R(.31), R(.72), 'fabric', wrap); lay(l * .72, l * .73, R(.72) * 1.02, R(.73) * 1.02, 'gloss', '#efe6d0'); lay(l * .73, l * .985, R(.73), R(1), 'gloss', '#d9ab6c'); lay(l * .985, l, R(1), R(1) * .97, 'metal', '#c9a765')
        for u, r in ((0, R(0) * .9), (l, R(1) * .97)): s = 1 if (u > 0) == (turn > 0) else -1; g = lathe([(0, 0), (r, 0)][::-1], 16); X = x0 + (u if turn > 0 else l - u); d = R(u / l); P('satin', Geo(np.c_[np.full(len(g.v), X), y - d + g.v[:, 0], z - s * g.v[:, 2]], g.f), '#2a2a2c', .4)
    for i, (c, w) in enumerate((('#7d2a20', '#33373b'), ('#1d2f45', '#d8cdb4'), ('#5b2c1b', '#33373b'))): half(-13 + (i - 1) * 2.42, 6.6, 1 if i % 2 else -1, 1.36, 1.12, c, w)
    for s in (-1, 1): half(-13 + s * 4.42, 7.5, s, .98, .8, '#26476a' if s > 0 else '#3b2a22', '#8f2f27', .8)
    # Trestles: wooden blocks with a chalk cube at each end, below the bridge and its ramps
    for f, x in zip((5.15, 6.6, 6.6, 5.75), (118, 88, 58, 30)):
        y = 0; h = f - (2.8 if f > 6 else .55)
        if f > 6: h = 3.75
        for i in range(2): P('oak', box(3.1, h / 2 - .02, 8.6 - i * .5, .16, 1).at(x, y, -13 + rng.uniform(-.15, .15), ry=rng.uniform(-.05, .05)), '#f0d9b5' if i else '#e2b88a', .6); y += h / 2
    for x, z, h in ((-109, 45.5, 3.55), (-117, 45.3, 4.0)): P('oak', box(3.1, h, 8.6, .16, 1).at(x, 0, z), '#e2b88a', .5)


# ---------------------------------------------------------------- the table
def table(rng):
    A = lambda m, g, t='#ffffff', w=1.0: geo.add('track', m, g, t, w)
    # Bed: rectangle with round bites where the pockets are
    q = [*arc(-126.5, -66.5, 6.2, 90 - 14, 14, 6), *arc(0, -70, 7.2, 180 - 44, 44, 8), *arc(126.5, -66.5, 6.2, 166, 104, 6), *arc(126.5, 66.5, 6.2, -104, -166, 6), *arc(0, 70, 7.2, -44, -136, 8), *arc(-126.5, 66.5, 6.2, -14, -76, 6)]
    q = [(x, z) for x, z in q]; A('felt', plan(q, -1.2, 0, 0), FELT, 2.4)
    W = '#e8c4ae'
    for sx in (-1, 1):
        for sz in (-1, 1):
            m = lambda p: [(x * sx, z * sz) for x, z in p]
            A('walnut', plan(m([*arc(0, 70, 7, 0, 90, 8), (0, 88), (126.4, 88), *arc(126.5, 66.5, 6, 90, 144.5, 5)]), -2, TOP, .35), W, 1.7)
            A('walnut', plan(m([*arc(126.5, 66.5, 6, 0, 90, 8), (126.6, 88), *arc(140, 80, 8, 90, 0, 6), (148, 66.6)]), -2, TOP, .35), '#c49a86', 1.5)
    for sx in (-1, 1): A('walnut', plan([(x * sx, z) for x, z in [*arc(126.5, 66.5, 6, -54.5, 0, 5), (148, 66.4), (148, -66.4), *arc(126.5, -66.5, 6, 0, 54.5, 5)]], -2, TOP, .35), W, 1.7)
    # Cushions, cut back at the pockets
    prof = [(.7, 0), (0, 2.5), (.1, 3.35), (.8, 3.95), (2.2, 4.3), (5.02, TOP - .01)]; k = len(prof)
    def bar(a0, a1, k0, k1, put):
        v = [put(a0 - o * k0 if e == 0 else a1 + o * k1, o, y) for e in (0, 1) for o, y in prof]; f = [(i, i + 1, k + i + 1, k + i) for i in range(k - 1)] + [tuple(range(k))[::-1], tuple(range(k, 2 * k))]
        g = Geo(v, f); m = g.v[list(g.f[2])]
        if np.cross(m[1] - m[0], m[2] - m[0])[1] < 0: g = Geo(v, [x[::-1] for x in f])
        A('felt', g, '#2f945c', 1.5)
    for s in (-1, 1):
        for a, b, p, r in ((9.4, 116.5, .35, 1.02), (-116.5, -9.4, 1.02, .35)): bar(a, b, p, r, lambda u, o, y, s=s: (u, y, s * (65 + o)))
        bar(-56.5, 56.5, 1.02, 1.02, lambda u, o, y, s=s: (s * (125 + o), y, u))
    # Leather pockets
    def pocket(cx, cz, r, a0, a1):
        A('matte', flip(lathe([(r * .86, -13), (r, -6), (r, -.05)], 28)).at(cx, 0, cz), '#2c1a12', .5); A('matte', lathe([(r * .86, -13), (0, -13.3)], 28).at(cx, 0, cz), '#120b08', .2)
        p, q = arc(cx, cz, r, a0, a1, 16), arc(cx, cz, r, a0, a1, 16); v = [(x, y, z) for x, z in p for y in (-.1, TOP)]; g = [(2 * i, 2 * i + 1, 2 * i + 3, 2 * i + 2) for i in range(16)]; n = np.cross(np.subtract(v[1], v[0]), np.subtract(v[3], v[0])); A('matte', Geo(v, g if n @ (cx - v[0][0], 0, cz - v[0][2]) > 0 else [x[::-1] for x in g]), '#4a2c1c', .7)
        A('satin', tube([(x, TOP + .06, z) for x, z in arc(cx, cz, r + .35, a0, a1, 18)], .62, 8), '#3b2115', 1.0)
        for i in range(3): a = math.radians(a0 + (a1 - a0) * (i + .5) / 3); A('metal', ball(.42, 10, 6, .5).at(cx + math.cos(a) * (r + 1.8), TOP - .1, cz + math.sin(a) * (r + 1.8)), '#c9a765', .4)
    for sx in (-1, 1):
        for sz in (-1, 1): a, b = -54.5, 144.5; pocket(126.5 * sx, 66.5 * sz, 6, *((a, b) if sx > 0 and sz > 0 else (180 - b, 180 - a) if sz > 0 else (-b, -a) if sx > 0 else (180 + a, 180 + b)))
    pocket(0, 70, 7, 0, 180); pocket(0, -70, 7, 180, 360)
    # Sights, head line, spots
    dia = lambda x, z: A('gloss', plan([(-.95, 0), (0, -.5), (.95, 0), (0, .5)] if abs(z) > 80 else [(-.5, 0), (0, -.95), (.5, 0), (0, .95)], 0, .05, 0).at(x, TOP - .015, z), '#efe6cf', .4)
    for s in (-1, 1):
        for i in (1, 2, 3, 5, 6, 7): dia(-125 + i * 31.25, s * 85.6)
        for i in (1, 2, 3): dia(s * 145.6, -65 + i * 32.5)
    A('matte', flat(.35, 129).at(-62.5, .012, 0), '#cfe0d0', .3)
    for x in (-62.5, 62.5): A('matte', cyl(.8, .8, .02, 14, 0).at(x, .01, 0), '#dfe5dc', .3)
    # Skirt, frame and legs
    for s in (-1, 1): A('walnut', box(288, 13, 3.4, .6, 1).at(0, -15, s * 84), '#a87a66', .7); A('walnut', box(3.4, 13, 170, .6, 1).at(s * 142, -15, 0), '#a87a66', .7); A('metal', box(24, 2.2, .3, .08, 1).at(0, -9, s * 85.8), '#c9a765', .4)
    leg = [(0, 0), (6, 0), (7, 1), (7, 4), (5.4, 6), (5, 9), (6.2, 15), (8.4, 24), (9.4, 34), (8.6, 44), (6.6, 49), (6.4, 51), (8.4, 53), (8.8, 56), (8.8, 66), (0, 66)]
    for x in (-1, 1):
        for z in (-1, 1): A('walnut', lathe(leg, 24).at(x * 116, FLOOR, z * 58), '#b98a76', .4)


def ballgeo(n, seg=26, rings=15):
    """A pool ball standing on y=0. Stripes come from close pairs of rings, so the edge is crisp."""
    a = sorted([i / rings * PI for i in range(1, rings) if abs(i / rings - .5) < .13 or abs(abs(i / rings - .5) - .19) > .025] + ([k for c in (.31, .69) for k in (c * PI - .006, c * PI + .006)] if n > 8 else []))
    g = lathe([(0, 0), *((math.sin(t) * 2.86, (1 - math.cos(t)) * 2.86) for t in a), (0, 5.72)], seg); col = lin(BALL[(n - 1) % 8 + 1] if n else BALL[0]); w = lin('#f4efe2')
    c = grad(g, lambda x, y, z: col if n < 9 or .31 * PI < math.acos(max(-1, min(1, 1 - y / 2.86))) < .69 * PI else w); return g, c


def balls(L, rng):
    A = lambda m, g, t, w=.8: geo.add('props', m, g, t, w)
    from_ts = [s for s in L['solids'] if 'r' in s and abs(s['r'] - 2.86) < .01]; order = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 13, 14, 15, 1, 10, 6, 11, 2, 3]
    for i, s in enumerate(from_ts):
        n = order[i % len(order)]; g, c = ballgeo(n); rx, ry, rz = rng.uniform(-.9, .9), rng.uniform(0, 6), rng.uniform(-.5, .5); put = lambda q: q.at(0, -2.86, 0).at(0, 2.86, 0, rx=rx, ry=ry, rz=rz).at(s['x'], 0, s['z'])
        A('gloss', put(g), c, 1.0)
        for k in (1, -1):  # numbered spot on two sides
            r, m = 2.872, 14; v, f, uv = [(0, 0, r)], [], []
            for q in (.6, 1.0): v += [(r * math.sin(q * .36) * math.cos(j / m * 2 * PI), r * math.sin(q * .36) * math.sin(j / m * 2 * PI), r * math.cos(q * .36)) for j in range(m)]
            for j in range(m): h = (j + 1) % m; f += [(0, 1 + j, 1 + h), (1 + j, 1 + m + j, 1 + m + h, 1 + h)]
            for q in f: uv += [(v[p][0] / 2.05 + .5, v[p][1] / 2.05 + .5) for p in q]
            A('art_balls', put(cell(Geo(v, f, np.array(uv)), n - 1, 4, 4).at(0, 0, 0, ry=0 if k > 0 else PI).at(0, 2.86, 0)), '#ffffff', .8)
    for id, n in (('cue_ball', 0), ('red_ball', 3), ('blue_ball', 2)): g, c = ballgeo(n, 32, 20); geo.add(id, 'gloss', g, c, 1)


# ---------------------------------------------------------------- things left on the table
def beaker(P, body, rim, tip=None, fill='#e9b04a'):
    """Striped melamine beach beaker, 9 tall, 3.2 across."""
    g = lathe([(0, 0), (2.4, 0), (2.6, .25), (3.2, 8.6), (3.22, 8.95), (3.05, 9), (2.9, 8.7), (2.72, 6.6)], 30); band = lambda x, y, z: lin(rim) if y > 8.2 or 2 < y < 2.8 or 3.4 < y < 3.8 else lin(body)
    g2 = lathe([(0, 0), (2.4, 0), (2.6, .25), (2.78, 1.95), (2.785, 2.05), (2.86, 2.75), (2.865, 2.85), (2.91, 3.35), (2.915, 3.45), (2.95, 3.75), (2.955, 3.85), (3.15, 8.15), (3.155, 8.25), (3.2, 8.6), (3.22, 8.95), (3.05, 9), (2.9, 8.7), (2.72, 6.6), (2.4, .7), (0, .6)], 30); P('gloss', g2, grad(g2, band))
    if tip is None: P('gloss', lathe([(2.75, 7), (0, 7.02)], 30), fill, .5)


def ice(P, x, y, z, s, ry, rx=0): P('gloss', box(1.7, 1.6, 1.7, .32, 2).at(x, y, z, ry=ry, rx=rx, s=s), '#e6f3f6', .5)


def litter(L, rd, rng):
    P = lambda m, g, t='#ffffff', w=1.0: geo.add('props', m, g, t, w); at = lambda x, z, ry=0, y=0, **k: (lambda m, g, t='#ffffff', w=1.0: P(m, g.at(0, 0, 0, **k).at(x, y, z, ry=ry), t, w))
    # The rack, stood on edge over the beer mats, wedged with four balls
    a = 28.6; tri = [(-a / 2, 0), (a / 2, 0), (0, a * .866)]; c = np.array([0, a * .2887])
    def ring(k, r):  # rounded triangle
        out = []
        for i in range(3):
            p = c + (np.array(tri[i]) - c) * k; b = [210, 330, 90][i]; out += [(p[0] + r * math.cos(math.radians(b + t)), p[1] + r * math.sin(math.radians(b + t))) for t in (-55, -33, -11, 11, 33, 55)]
        return out
    o, i = ring(.93, 2.2), ring(.86, 1.3); m = len(o); prof = [(o, -1.5), (o, 1.5), (i, 1.5), (i, -1.5)]; v = [(x, y + .95, z) for q, z in prof for x, y in q]; f = [(j * m + k, j * m + (k + 1) % m, ((j + 1) % 4) * m + (k + 1) % m, ((j + 1) % 4) * m + k) for j in range(4) for k in range(m)]
    g = Geo(v, f); t = g.v[list(f[0])]
    if np.cross(t[1] - t[0], t[2] - t[0])[1] > 0: g = Geo(v, [x[::-1] for x in f])
    P('walnut', g.at(-11, 0, 15.4, ry=PI / 2), '#ffd9b8', 1.5)
    for z in (-1, 1): at(-11 + z * 1.56, 15.4, PI / 2 * z)('metal', cyl(.9, .9, .1, 16, .02).at(0, 0, 0, rx=PI / 2).at(0, 24.4, 0), '#c9a765', .4)
    # Beakers: one full, one tipped with its ice across the towel
    q = at(54, 59); beaker(q, '#f3ede0', '#d9573d'); q('satin', tube([(1.2, 2, 0), (-1, 9.5, .3), (-2.2, 12.6, .5), (-4.2, 13.6, .6)], .26, 7), '#2f7f93', .4); q('peel', cyl(1.7, 1.7, .4, 20, .08).at(0, 0, 0, rx=PI / 2).at(2.6, 8.9, .8), '#f0c22e', .5); ice(q, -.6, 6.2, 1, .9, .5); ice(q, .8, 6.1, -1.1, .85, 1.1, .3)
    q = lambda m, g, t='#ffffff', w=1.0: P(m, g.at(0, 0, 0, rz=-PI / 2 - .034).at(63, 3.1, -57, ry=.0), t, w); beaker(q, '#2f7f93', '#f3ede0', 1)
    for x, z, s, r in ((74.6, -55.8, 1, .3), (76.2, -58.2, .9, 1.2), (73.6, -53.6, .8, 2)): ice(P, x, .02, z, s, r)
    P('gloss', lathe([(3.6, 0), (3.3, .06), (0, .08)], 26).at(75, .01, -56.6), '#dfeef0', .5)
    # Rubber doorstops, toe first: rolling balls go up them and come back
    for x, z, r in ((-30, 36, PI / 2), (33, 0, PI), (51, 0, 0), (92, 11, PI)): at(x, z, r)('rubber', slab([(0, 0), (12, 0), (12, 3), (0, .02)], 5, 0), '#e2703a', .8)
    # A small tin of ice on the rail and the cubes that jumped out
    q = at(76, -86, .3, TOP); q('tin', lathe([(0, 0), (1.7, 0), (1.75, .1), (1.9, 4.4), (2, 4.5), (1.8, 4.5), (1.6, 3.6), (0, 3.6)], 24), '#ffffff'); ice(q, .3, 3.4, .2, .9, .4, .3); ice(q, -.6, 3.5, -.5, .8, 1)
    for x, z, s, r in ((80.4, -85.6, .9, .4), (84.6, -86.2, 1, 1.3), (88, -85.5, .75, .2)): ice(P, x, TOP, z, s, r)
    # Bag of crisps, open, with crisps strewn on the way to the road
    q = at(72, 11, .5); g = cushion(9.6, 4.2, 12.4, .7, 8, 1.2); y = g.v[:, 1].copy(); e = np.clip((np.abs(g.v[:, 2]) - 4.6) / 1.6, 0, 1); g.v[:, 1] = (y - 2.1) * (1 - .86 * e) + 2.1 * (1 - .55 * e) + .16 * np.sin(g.v[:, 0] * 2.3 + g.v[:, 2]) * (y > 2); g.v[:, 1] -= g.v[:, 1].min(); g.v[:, 0] *= 1 + .05 * e; q('gloss', g, '#d8572f', 1.3)
    top = sheet(8, 8.4, 6, 6, lambda x, y, z: (x, y, 4.32 + .55 * math.cos(x / 4.6 * PI / 2) * math.cos((y - 4.2) / 5.6 * PI / 2) - 1.5 * max(0, abs(y - 4.2) - 3) ** 1.2 / 1.6)).at(0, -4.2, 0); q('art_crisps', top.at(0, 0, 0, rx=-PI / 2), '#ffffff', 1.4)
    def crisp(x, z, s=1., y=0): g = lathe([(1.5, .02), (1.0, .08), (0, .1)], 12); g = join(g, flip(g)); g.v[:, 1] += .10 * g.v[:, 0] ** 2 - .05 * g.v[:, 2] ** 2 + .13; P('peel', g.at(x, y, z, ry=rng.uniform(0, 6), s=s), ['#e8b354', '#dda544', '#efc268'][int(rng.integers(3))], .5)
    for x, z in ((78.6, 15.2), (77.4, 20.8), (79.3, 18.4), (82.4, 16.8), (84.8, 19.4), (90.6, 25.6), (93.6, 21.4), (77.6, 5), (109.6, 27), (110.5, 21)): crisp(x, z, rng.uniform(.75, 1.05))
    for x, z in ((-145.4, -20), (-145.8, -31), (-145.3, -35)): crisp(x, z, .9, TOP)
    # Chalk cubes, one in a brass cup
    for x, z, r in ((16, 31, .3), (-64, -14, .8), (86, 24, 1.1), (-96, 59.5, .5), (-22, 86, .2), (130, 82, .7)):
        y = TOP if abs(z) > 70 else 0; q = at(x, z, r, y); q('satin', box(2.35, 2.15, 2.35, .1, 1), '#24507e', .7); q('matte', box(2.1, .12, 2.1, .05, 1).at(0, 2.14, 0), '#5aa0cf', .5); q('matte', lathe([(.8, 0), (0, .02)], 12).at(0, 2.265, 0), '#3d7fae', .3); q('matte', lathe([(2.6, 0), (1.4, .012), (0, .014)], 16).at(0, .012, 0), '#4f8f9c', .3)
    # Playing cards lying where they were dealt
    for i, (x, z, r) in enumerate(((-72, 4, .3), (-66.5, .5, -.25), (-69, -4, 1.2), (-78, -3, 2.0), (-16, 56, .1), (12, -47, .5), (17.5, -44, 1.4), (118, 34, .9))): q = at(x, z, r); q('satin', box(6.3, .05, 8.8, 0), '#f6f1e6', .5); q('art_cards', cell(sheet(6.2, 8.7), i % 8, 4, 2).at(0, -4.35, 0).at(0, .06, 0, rx=-PI / 2), '#ffffff', 1.2)
    # A dart that missed
    q = at(-24, -31, .7); q('metal', tube([(0, .45, 0), (3.4, .12, 0)], [.14, .03], 6), '#b9bec4', .3); q('metal', tube([(-5, .5, 0), (0, .45, 0)], [.34, .38], 10), '#c9a765', .5); q('satin', tube([(-9, .56, 0), (-5, .5, 0)], .16, 6), '#c8432f', .3)
    for t in (.5, 2.1, 3.6, 5.2): f = [(0, 0), (-1, 1.15), (-3, 1.15), (-3.3, 0)]; q('satin', slab(f, .05, 0).at(-8, .56, 0, rx=t), '#c8432f', .3)
    # South rail, which the road does not use: shells, sunglasses, coasters, a paperback, a lamp of beach glass
    y = TOP; q = at(-60, 79, .2, y)
    for s in (-1, 1): q('gloss', lathe([(2.5, 0), (2.7, .25), (2.5, .5), (2.2, .4), (0, .36)], 20).at(0, 0, 0, rx=PI / 2 - .2).at(s * 3.2, 2.6, 0), '#201a17', .6); q('gloss', tube([(s * 5.9, 3.4, 0), (s * 6, 3.2, -6), (s * 5.6, .4, -11.5)], .22, 6), '#7a3f22', .4)
    q('gloss', tube([(-.8, 3.4, .1), (0, 3.7, .2), (.8, 3.4, .1)], .25, 6), '#7a3f22', .3)
    q = at(40, 79, .12, y); q('matte', box(11, 1.7, 14, .1, 1), '#e9e0c8', .6); q('satin', box(11.4, .12, 14.4, .05, 1).at(0, 1.7, 0), '#2f6f8f'); q('art_surf', sheet(11, 14).at(0, -7, 0).at(0, 1.83, 0, rx=-PI / 2), '#ffffff', 1.2)
    def shell(x, z, s, r, c):
        n = 9; v, f = [(0, .3, 0)], []
        for ri in (.35, .7, 1.0): v += [(math.cos(-.95 + 1.9 * k / 18) * 4 * ri, (.95 - .75 * ri ** 2 + (.16 * ri if k % 2 else 0)) * 1.4, math.sin(-.95 + 1.9 * k / 18) * 4 * ri) for k in range(19)]
        for k in range(18): f.append((0, 2 + k, 1 + k)); [f.append((1 + j * 19 + k, 2 + j * 19 + k, 21 + j * 19 + k, 20 + j * 19 + k)) for j in range(2)]
        g = Geo(v, f); P('satin', g.at(x, y, z, ry=r, s=s), grad(g, lambda a, b, d: mix(c, '#f6ead8', .5 + .5 * math.sin(math.hypot(a, d) * 3.2))), .6)
    for x, z, s, r, c in ((141, -82, 1.1, .5, '#d99a78'), (134.5, -84.6, .7, 2, '#c98a94'), (143.6, -75.5, .6, 4, '#e0b48a'), (90, 80, 1, 1, '#d99a78'), (97, 77, .7, 3, '#c98a94')): shell(x, z, s, r, c)
    st = [(math.cos(k * PI / 5 + .3) * (5 if k % 2 == 0 else 1.9), math.sin(k * PI / 5 + .3) * (5 if k % 2 == 0 else 1.9)) for k in range(10)]; v = [(0, 1.3, 0)] + [(x, .12, z) for x, z in st]; g = Geo(v, [(0, 1 + (k + 1) % 10, 1 + k) for k in range(10)]); geo.add('props', 'peel', g.at(-140.6, y, -80.6), '#d9734a', .8, 80)
    # Sand that came in with somebody's feet
    for _ in range(70): x, z = rng.normal(2, 9), 35.5 - abs(rng.normal(0, 2.6)); P('matte', lathe([(.16, 0), (0, .12)], 5).at(x, 0, z, s=rng.uniform(.5, 1.2)), '#dcc08e', .2)


# ---------------------------------------------------------------- the room
def shell_room(L, rng):
    R = lambda m, g, t='#ffffff', w=1.0: geo.add('room', m, g, t, w)
    SIDES = {'n': (0, 0, -RZ, 0), 's': (0, 0, RZ, PI), 'w': (-RX, 0, 0, PI / 2), 'e': (RX, 0, 0, -PI / 2)}
    def on(side, g, u=0, y=0, out=0, **k): x, _, z, r = SIDES[side]; return g.at(u, y, out, **k).at(x, 0, z, ry=r)
    R('floor', flat(RX * 2, RZ * 2).at(0, FLOOR, 0), '#f1dcc4', 1.2)
    # striped rug under the table
    cols = ['#e9e1d0', '#5f8f9b', '#e9e1d0', '#e9e1d0', '#c8674a', '#e9e1d0', '#5f8f9b', '#e9e1d0']; w = 384 / 32
    for i in range(32): R('fabric', box(w + .02, 1, 268, 0).at(-192 + (i + .5) * w, FLOOR, 0), cols[i % 8], .5)
    # Boarded walls: wide white boards above a sea-green dado of upright ones
    wins = sorted((q['z0'], q['z1']) for q in L['windows']); y0, y1 = L['windows'][0]['y0'], L['windows'][0]['y1']
    def boards(side, u0, u1, a, b):
        """Horizontal boards with a shadow gap, as one stepped profile."""
        if b - a < .5: return
        n = max(1, round((b - a) / 14.2)); h = (b - a) / n; pr = []
        for i in range(n): pr += [(0, a + i * h), (.9, a + i * h + .45), (.9, a + (i + 1) * h - .1)]
        pr.append((0, b)); v = [(u, y, o) for o, y in pr for u in (u0, u1)]; g = Geo(v, [(2 * i, 2 * i + 1, 2 * i + 3, 2 * i + 2) for i in range(len(pr) - 1)]); R('plaster', on(side, g), WHITE, 1)
    def upright(side, u0, u1, a, b):
        n = max(1, round((u1 - u0) / 11)); h = (u1 - u0) / n; v, f = [], []
        for i in range(n + 1): u = u0 + i * h; v += [(u - .35, a, .8), (u, a, 0), (u + .35, a, .8), (u - .35, b, .8), (u, b, 0), (u + .35, b, .8)]
        m = lambda i, k: i * 6 + k
        for i in range(n + 1):
            f += [(m(i, 0), m(i, 1), m(i, 4), m(i, 3)), (m(i, 1), m(i, 2), m(i, 5), m(i, 4))]
            if i < n: f.append((m(i, 2), m(i + 1, 0), m(i + 1, 3), m(i, 5)))
        R('satin', on(side, Geo(v, f)), SEA, .8)
    for sd, l in (('n', RX), ('s', RX), ('e', RZ)):
        boards(sd, -l, l, DADO, CEIL); upright(sd, -l, l, FLOOR, DADO)
    flipz = lambda a, b: (-b, -a)  # the west wall's own u runs against z
    edges = [-RZ, *[e for q in wins for e in q], RZ]
    for a, b in zip(edges[::2], edges[1::2]): u0, u1 = flipz(a, b); boards('w', u0, u1, DADO, y1); upright('w', u0, u1, FLOOR, DADO)
    boards('w', -RZ, RZ, y1, CEIL)
    for a, b in wins: R('satin', on('w', quad(b - a, y0 - FLOOR), -(a + b) / 2, FLOOR), SEA, .6)
    for sd, l in (('n', RX), ('s', RX), ('e', RZ)):
        R('satin', on(sd, box(l * 2, 5, 3, .8, 1), 0, DADO - 1, 1.5), WHITE, .8); R('satin', on(sd, box(l * 2, 13, 2, .5, 1), 0, FLOOR, 1.4), WHITE, .7); R('satin', on(sd, box(l * 2, 9, 2.4, .5, 1), 0, CEIL - 9, 1.4), WHITE, .4)
    # Ceiling boards and beams
    R('plaster', flat(RX * 2, RZ * 2).at(0, 0, 0, rx=PI).at(0, CEIL, 0), '#f1ebdd', .4)
    for x in (-196, -98, 0, 98, 196): R('oak', box(13, 14, RZ * 2, .8, 1).at(x, CEIL - 14, 0), '#e9cfae', .5)
    # Glass doors open on the deck, sheer curtains, sea
    for a, b in wins:
        w, h, u = b - a, y1 - y0, -(a + b) / 2; W = lambda m, g, uu=0, y=0, o=0, t=WHITE, k=.8, **q: R(m, on('w', g, u + uu, y, o, **q), t, k)
        W('satin', frame(w, h, [(0, 1.2), (0, -14)]), 0, (y0 + y1) / 2); W('satin', frame(w + 17, h + 17, [(0, 0), (0, 2.2), (.8, 2.8), (7, 2.8), (8.5, 1.6), (8.5, 0)]), 0, (y0 + y1) / 2)
        for s in (-1, 1): W('satin', frame(w / 2, h, [(0, 0), (0, 3), (5.6, 3), (6.2, 2.4), (6.2, 0)]), s * w / 4, (y0 + y1) / 2, -11); W('satin', box(w / 2 - 10, 2.2, 2, .3, 1), s * w / 4, y0 + 58, -10); W('satin', box(w / 2 - 10, 2.2, 2, .3, 1), s * w / 4, y0 + 116, -10); W('metal', box(1.2, 14, 1.4, .3, 1), s * 3.4, y0 + 62, -7.6, '#b98f4e', .3)
    R('sky', on('w', sheet(1000, 500), 0, -190, -290), '#ffffff', .05)
    R('metal', on('w', tube([(-138, 0, 0), (150, 0, 0)], 1.1, 8), 0, 117, 8), '#8d6b3e', .4)
    for i, (u, w, n) in enumerate(((-126, 20, 5), (6, 24, 5), (140, 20, 5))): R('linen', on('w', curtain(w, 194, n, 2.6, i + 4), u, -78, 8), '#f6eee0', .7)
    R('boards', flat(120, 420).at(-RX - 74, FLOOR - 2, 0), '#d8c2a6', .5)
    for z in range(-200, 201, 50): R('satin', box(5, 62, 5, .4, 1).at(-RX - 128, FLOOR - 2, z), WHITE, .2)
    for y in (-24, -44, -62): R('satin', box(3, 3.4, 420, .4, 1).at(-RX - 128, y, 0), WHITE, .2)
    return on, R


def framed(on, R, side, art, u, y, w, h, c, tilt=0., mount=True):
    q = lambda m, g, t='#ffffff', k=1.0: R(m, on(side, g, u, y, .9, rz=tilt), t, k); e = 9 if mount else 5; q('oak' if c is None else 'satin', frame(w + e, h + e, [(0, 0), (0, 2.6), (.4, 3), (2.0, 3), (2.4, 2.4), (2.4, .9)]), c or '#e9cfae'); q(art, sheet(w, h).at(0, -h / 2, 1), '#ffffff', 1.2)
    if mount: q('matte', quad(w + 4.6, h + 4.6).at(0, -(h + 4.6) / 2, .85), '#f5f1e8')


def stool(R, x, z, c):
    A = lambda m, g, t='#ffffff', w=.6: R(m, g.at(x, FLOOR, z), t, w); A('oak', cyl(17, 17, 3.4, 28, .8).at(0, 66), '#e3bf95'); A('fabric', lathe([(16, 0), (16.6, 1.4), (15, 3.4), (8, 4.2), (0, 4.3)], 28).at(0, 69.2), c)
    for i in range(4): a = i * PI / 2 + .6; e = math.cos(a), math.sin(a); A('oak', tube([(e[0] * 11, 67, e[1] * 11), (e[0] * 18, 0, e[1] * 18)], [1.7, 1.4], 8), '#e3bf95')
    A('metal', tube([(math.cos(i / 20 * 2 * PI) * 15.4, 24, math.sin(i / 20 * 2 * PI) * 15.4) for i in range(20)], .8, 7, True), '#b98f4e', .4)


def surfboard(l, w, cols):
    """Upright board, deck facing +z, tail on the ground, with a wooden stringer and bands of colour."""
    n, m = 30, 10; v, f, c = [], [], []
    for i in range(n + 1):
        t = i / n; k = math.sin(PI * min(1, .06 + t * .94) ** .82) ** .62 * w / 2; k = max(k, .4); rock = 9 * max(0, t - .55) ** 2 * 3 + 3 * max(0, .2 - t) * 4
        for j in range(m + 1): a = PI * j / m; v.append((-math.cos(a) * k, t * l, math.sin(a) ** .8 * 2.8 + rock)); c.append(lin('#a9713f') if j == m // 2 else lin(cols[0] if t < cols[2] else cols[1] if t < cols[3] else cols[0]))
    for i in range(n):
        for j in range(m): a = i * (m + 1) + j; f.append((a, a + 1, a + m + 2, a + m + 1))
    back = [tuple(i * (m + 1) + j for j in (0, m)) + tuple((i + 1) * (m + 1) + j for j in (m, 0)) for i in range(n)]; return Geo(v, f + [x[::-1] for x in back]), np.array(c)


def furniture(L, on, R, rng):
    # Three-shade lamp low over the table
    y = 58; R('metal', tube([(-92, y + 21, 0), (92, y + 21, 0)], 1.5, 12), '#b98f4e', .8)
    for s in (-1, 1): R('metal', ball(2.6, 14, 10).at(s * 93, y + 18.4, 0), '#b98f4e', .4); R('metal', tube([(s * 52, y + 21, 0), (s * 52, CEIL - 14, 0)], .7, 8), '#b98f4e', .4)
    for x in (-66, 0, 66):
        out = [(20.5, 0), (20.8, .5), (20.4, 1), (17.5, 6), (12, 11.6), (6.4, 14.8), (4.6, 16), (4.4, 18.4), (2.4, 19), (0, 19)]; R('gloss', lathe(out, 40).at(x, y, 0), '#1f5c46', 1.2); R('gloss', flip(lathe([(20.5, 0), (17.1, 5.6), (11.6, 11.1), (6, 14.2), (0, 14.6)], 40)).at(x, y, 0), '#f6eedc'); R('glow', ball(4, 18, 12).at(x, y + 2.5, 0), '#ffffff', .3); R('metal', cyl(2.2, 2.2, 5, 14).at(x, y + 9.5, 0), '#b98f4e', .3); R('metal', cyl(1, 1, 3, 10).at(x, y + 18.6, 0), '#b98f4e', .3)
    N = lambda m, g, u=0, y=0, out=0, t='#ffffff', w=.9, **k: R(m, on('n', g, u, y, out, **k), t, w)
    # North wall: score slate, cue rack, tide table, a long bench
    N('oak', frame(112, 70, [(0, .8), (0, 3.4), (.6, 3.8), (4.6, 3.8), (5.2, 2.6), (5.2, 1)]), 8, 60, 0, '#e3b98c', 1.2); N('art_score', sheet(102, 60), 8, 30, 1.6, '#ffffff', 1.6); N('oak', box(104, 1.6, 5, .3, 1), 8, 23.2, 3, '#e3b98c')
    for u, l, c in ((-20, 6, '#f3efe4'), (-8, 4, '#f3efe4'), (20, 5, '#e9b13e')): N('matte', cyl(.8, .8, l, 9, .1).at(0, 0, 0, rz=PI / 2), u, 25.6, 4, c, .3)
    N('walnut', box(74, 6, 7, .6, 1), -118, 78, 3.6, WOOD); N('walnut', box(74, 6, 9, .6, 1), -118, -18, 4.6, WOOD)
    for i in range(7):
        if i == 4: continue  # that one is in pieces on the table
        u = -148 + i * 10; c = ['#7d2a20', '#1d2f45', '#26282c', '#5b2c1b', '', '#1d2f45', '#7d2a20'][i]; N('gloss', cyl(1.5, 1.2, 46, 12), u, -12, 5.6, c, .6); N('fabric', cyl(1.24, 1.12, 16, 12, 0), u, 34, 5.6, '#33373b', .4); N('gloss', cyl(1.12, .62, 72, 10), u, 50, 5.6, '#e0b478', .5); N('gloss', cyl(.62, .62, 1.6, 8), u, 122, 5.6, '#f3efe4', .3)
    framed(on, R, 'n', 'art_tides', 112, 66, 44, 60, None, .006); framed(on, R, 'n', 'art_regatta', 176, 62, 48, 68, '#26475c', -.008)
    N('oak', box(214, 4, 42, .8, 1), 30, FLOOR + 40, 23, '#e9cfae')
    for u in (-68, -4, 64, 128): N('oak', box(4, 40, 38, .5, 1), u, FLOOR, 22, '#e9cfae', .5)
    for i, (u, w, c) in enumerate(((-36, 62, '#e6ddca'), (30, 62, '#e6ddca'), (98, 62, '#e6ddca'))): N('fabric', cushion(w, 8, 38, 1.4, 6), u, FLOOR + 43.6, 23, c)
    for u, c, r in ((-56, '#c8674a', .12), (-30, '#5f8f9b', -.1), (52, '#e0a53a', .15), (112, '#5f8f9b', -.16)): N('fabric', cushion(36, 36, 11, 3.2, 7), u, FLOOR + 51, 12, c, .8, rz=r, rx=-.26)
    # South wall: surfboards, darts in a cabinet, driftwood shelf
    S = lambda m, g, u=0, y=0, out=0, t='#ffffff', w=.9, **k: R(m, on('s', g, u, y, out, **k), t, w)
    for u, l, w, cols, r in ((168, 196, 50, ('#f3ede0', '#d9573d', .3, .42), .05), (108, 182, 47, ('#e0a53a', '#f3ede0', .52, .62), -.04), (52, 206, 46, ('#2f7f93', '#f3ede0', .2, .28), .03)): g, c = surfboard(l, w, cols); S('gloss', g, u, FLOOR, 21, c, 1.0, rx=-.09, rz=r)
    u = -46
    for s in (-1, 1): S('walnut', box(26, 54, 3, .4, 1).at(s * 13, 0, 0, ry=0), u + s * 39, 24, 4, WOOD)
    S('walnut', box(54, 54, 3, .4, 1), u, 24, 1.6, WOOD); S('matte', cyl(23.6, 23.6, 3, 48, .4).at(0, 0, 0, rx=PI / 2), u, 51, 3, '#1d1d1c'); S('art_dart', sheet(47, 47), u, 27.5, 6.1, '#ffffff', 1.4)
    for x, y, c in ((4, 9, '#c8432f'), (-6, -3, '#c8432f'), (9, -12, '#2f7f93')): S('metal', tube([(0, 0, 0), (0, -.4, 7)], [.12, .42], 8), u + x, 51 + y, 6, '#c9a765', .4); S('satin', tube([(0, -.4, 7), (0, -.7, 14)], .3, 6), u + x, 51 + y, 6, c, .3)
    S('oak', box(118, 4, 20, 1.4), -166, 44, 10.8, '#c9ac8a')
    for s in (-44, 44): S('oak', box(3, 14, 15, .4, 1), -166 + s, 30, 8.5, '#c9ac8a', .4)
    for x, r, c in ((-206, 8, '#c8674a'), (-188, 6.4, '#e9e1d0')): S('gloss', ball(r, 20, 14), x, 48, 11, c, .7)  # fishing floats
    q = lambda m, g, t='#ffffff', w=.7: S(m, g, -156, 48, 11, t, w)  # storm lantern
    q('tin', cyl(6.4, 6, 4, 24, .5), SEA); q('glow', ball(1.8, 12, 8, 1.6).at(0, 7), '#ffffff', .2)
    for i in range(6): a = i * PI / 3; q('metal', tube([(math.cos(a) * 5.4, 3.6, math.sin(a) * 5.4), (math.cos(a) * 6.6, 11, math.sin(a) * 6.6), (math.cos(a) * 4.4, 18.6, math.sin(a) * 4.4)], .28, 5), '#3a5f68', .3)
    q('tin', lathe([(5.4, 0), (5.6, 1), (3, 4), (3, 6), (0, 6.4)], 24).at(0, 18), SEA); q('metal', tube([(math.cos(t) * 7.4, 18 + math.sin(t) * 13, 0) for t in np.linspace(0, PI, 12)], .3, 5), '#3a5f68', .3)
    for i in range(7): w = [3, 2.4, 3.6, 2.8, 2, 3.4, 2.6][i]; S('matte', box(w - .1, [22, 19, 24, 20, 17, 23, 21][i], 15, .15, 1), -138 + sum([3, 2.4, 3.6, 2.8, 2, 3.4, 2.6][:i]), 48, 10, ['#2f6f8f', '#e9e1d0', '#c8674a', '#e0a53a', '#3f5b45', '#e9e1d0', '#1d2f45'][i], .6)
    # chest under it, with folded towels
    S('oak', box(108, 46, 42, 1, 1), -166, FLOOR, 23, '#d8bd98'); S('oak', box(112, 4, 45, 1, 1), -166, FLOOR + 46, 23, '#e3c8a4')
    for i, c in enumerate(('#d9573d', '#f2ead8', '#2f7f93', '#f2ead8')): S('terry', cushion(42 - i, 6.4, 28 - i * .6, .7, 6, 2.6), -192, FLOOR + 50 + i * 6.2, 24, c, .8, ry=.05 * (i % 3 - 1))
    S('gloss', lathe([(0, 0), (9, 0), (12, 18), (12.4, 19), (11.6, 19), (8.6, 1.4), (0, 1.2)], 28), -142, FLOOR + 50, 24, '#d9573d'); S('metal', tube([(math.cos(t) * 12, 18 - math.sin(t) * 4, 2 + math.sin(t) * 12) for t in np.linspace(0, PI, 14)], .4, 6), -142, FLOOR + 50, 24, '#c9ced2', .4)
    # East wall: sideboard bar, round mirror, paddles, doorway
    E = lambda m, g, u=0, y=0, out=0, t='#ffffff', w=.9, **k: R(m, on('e', g, u, y, out, **k), t, w); d = 104
    E('satin', frame(108, 216, [(0, 0), (0, 3), (.8, 3.6), (8, 3.6), (9, 2.4), (9, .5)]), d, FLOOR + 106, .6, WHITE); E('satin', box(90, 206, 3, .3, 1), d, FLOOR, 1, '#dbe3df')
    for uu in (-22, 22):
        for y, h in ((52, 74), (142, 86)): E('satin', frame(34, h, [(0, .2), (.4, .9), (1.6, 1), (2.4, -.3), (4.4, 0)]), d + uu, FLOOR + y, 2.7, '#cfd9d5')
    E('metal', lathe([(0, 0), (3, 0), (3, .5), (1, .9), (1, 3.4), (2.4, 4.2), (3, 5.8), (2.4, 7.4), (0, 8)], 18), d - 37, FLOOR + 98, 2.6, '#b98f4e', .5, rx=PI / 2)
    sb, top = -52, FLOOR + 88; E('oak', box(196, 5, 50, .8, 1), sb, top - 5, 26, '#e9cfae', 1.2); E('satin', box(188, 76, 44, .5, 1), sb, FLOOR + 7, 23, SEA)
    for i in range(4): E('satin', frame(42, 62, [(0, 0), (0, 1), (4.6, 1), (5.2, 0)]), sb - 69 + i * 46, FLOOR + 45, 45.2, '#4c828d'); E('gloss', ball(1.7, 12, 8), sb - 69 + i * 46 + (15 if i % 2 == 0 else -15), FLOOR + 62, 46.6, '#f3ede0', .4)
    # on it: lamp, jug, beakers, bowl of lemons, radio
    z = sb - 82; E('gloss', lathe([(0, 0), (8, 0), (8.4, 1), (10.6, 9), (9, 17), (4, 22), (2.4, 23), (2.4, 27), (0, 27)], 28), z, top, 24, '#7fb0ad'); E('linen', lathe([(18, 0), (12.5, 22)], 32), z, top + 26, 24, '#f6ead0'); E('linen', flip(lathe([(17.8, 0), (12.3, 22)], 32)), z, top + 26, 24, '#f6ead0', .4); E('glow', ball(3.4, 12, 8), z, top + 33, 24, '#ffffff', .3)
    E('gloss', lathe([(0, 0), (7, 0), (8.6, 3), (9, 10), (7.4, 18), (6.6, 23), (7.4, 27), (6.8, 27), (6, 23), (0, 21)], 30), sb - 36, top, 24, '#f3ede0'); E('gloss', tube([(0, 24, 7), (0, 25, 12), (0, 18, 14.6), (0, 9, 9)], 1.1, 8), sb - 36, top, 24, '#2f7f93', .5, ry=.8)
    for i, c in enumerate(('#d9573d', '#e0a53a', '#2f7f93')): beaker(lambda m, g, t='#ffffff', w=.6: E(m, g, sb - 18 + i * 9.4, top, 30 - i % 2 * 8, t, w), c, '#f3ede0')
    E('gloss', lathe([(0, 0), (6, 0), (6.4, 1), (12, 4.6), (16, 10), (16.4, 10.4), (15.6, 10.4), (11, 5.4), (0, 2.6)], 34), sb + 26, top, 25, '#5f8f9b')
    for a, r, yy in ((0, 7.4, 5), (1.3, 7.6, 5), (2.6, 7.2, 5), (3.9, 7.4, 5), (5.1, 7.4, 5), (.7, 2, 10.6)): g = ball(4, 14, 10, .86); g.v[:, 0] *= 1.25; E('peel', g, sb + 26 + math.cos(a) * r, top + yy, 25 + math.sin(a) * r, '#ecc12f', .5, ry=a * 2)
    E('walnut', box(38, 22, 12, 2.4), sb + 70, top, 22, WOOD); E('fabric', box(20, 15, 1, .3, 1), sb + 62, top + 3.4, 28, '#cdbf9f', .6); E('gloss', cyl(4, 3.8, 1.6, 20, .3).at(0, 0, 0, rx=PI / 2), sb + 80, top + 13, 28, '#f3ede0', .5); E('metal', tube([(14, 22, 0), (24, 58, -2)], .22, 5), sb + 70, top, 20, '#c9ced2', .3)
    E('oak', lathe([(29, 0), (29.4, 1.4), (28, 2.6), (25, 2.6), (24, 1.2), (24, .6)], 48).at(0, 0, 0, rx=PI / 2), sb + 6, 74, .8, '#c9ac8a'); E('metal', lathe([(24.4, .8), (0, .8)], 48).at(0, 0, 0, rx=PI / 2), sb + 6, 74, .9, '#dfe6e6', .5)
    for s in (-1, 1):  # crossed paddles
        q = lambda m, g, t, w=.7: E(m, g.at(0, -52, 0, rz=0).at(0, 0, 0, rz=s * .62), sb - 78, 82, 3.4 + s * 1.2, t, w); q('oak', cyl(1.3, 1.3, 84, 10, .3).at(0, 20, 0), '#e3bf95'); q('gloss', slab([(-2, 0), (2, 0), (6.4, -8), (6.8, -22), (4, -28), (-4, -28), (-6.8, -22), (-6.4, -8)], 1.6, .5).at(0, 23, 0), '#d9573d' if s > 0 else '#2f7f93'); q('oak', box(9, 2.4, 2.4, .8).at(0, 103, 0), '#e3bf95')
    for x, z, c in ((186, 96, '#c8674a'), (190, -10, '#5f8f9b'), (-188, 150, '#c8674a')): stool(R, x, z, c)
    # Palm in a basket, beach ball
    A = lambda m, g, t='#ffffff', w=.6: R(m, g.at(206, FLOOR, 152), t, w); A('fabric', lathe([(0, 0), (17, 0), (20, 4), (21, 20), (18, 34), (18.6, 36), (17, 36), (15, 32), (0, 32)], 28), '#d8b98a')
    for i in range(15):
        a = i * 2.4; b = 1.0 + .04 * i; l = 74 - i * 1.6; st = [(math.cos(a) * l * .62 * t ** 1.3, 32 + (150 - i * 2 - 32) * math.sin(t * b * 1.25) * (.5 + .03 * (14 - i)), math.sin(a) * l * .62 * t ** 1.3) for t in np.linspace(.02, 1, 9)]; A('leaf', tube(st, [.8, .7, .6, .55, .5, .4, .35, .3, .2], 4), '#6f8f3f', .2)
        for k in range(2, 9):
            for s in (-1, 1):
                p = np.array(st[k]); t = p - np.array(st[k - 1]); t /= np.linalg.norm(t); side = np.cross(t, (0, 1, 0)); side /= np.linalg.norm(side); q = p + (side * s * .8 + t * .6 - (0, .35, 0)) * (15 - abs(k - 4) * 1.7); m = (p + q) / 2 + t * 1.6; A('leaf', Geo([p, m, q, (p + q) / 2 - t * 1.4], [(0, 1, 2, 3)]), ['#4f8440', '#5d9448', '#447539'][(i + k) % 3], .2)
    b = ball(15, 30, 18); R('gloss', b.at(-196, FLOOR, 98, rz=.5, rx=.3), grad(b, lambda x, y, z: lin(['#d9573d', '#f3ede0', '#2f7f93', '#f3ede0', '#e0a53a', '#f3ede0'][int((math.atan2(z, x) + PI) / (2 * PI) * 5.999)])), .7)


def build(L):
    rng = np.random.default_rng(11); rd = Road(L)
    track(L, rd); course(L, rd, rng); cues(L, rd, rng); track_props(L, rd, rng); spills(L, rd, rng); springs(L, rd)
    table(rng); balls(L, rng); litter(L, rd, rng)
    on, R = shell_room(L, rng); furniture(L, on, R, rng)
