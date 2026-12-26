"""Household objects the race runs over: a table runner, a tea towel, an upturned baking tin and a chopping board.

Each one is a slab with four corners. The two ends lie along the ends of the toy track, so nothing has to be cut to
fit; the driving strip in the middle is flat, and folds, hems, grooves and rims stay outside it.
"""
import math, numpy as np
import geo
from geo import Geo, lathe, ball, tube, join, lin

PI = math.pi
LOW = .03  # how far the tops sit below the driving height
BLOCK = 24.64  # the end-grain sheet covers this many centimetres


def mix(a, b, t): t = min(1, max(0, t)); a, b = (lin(q) if isinstance(q, str) else np.asarray(q) for q in (a, b)); return a * (1 - t) + b * t
def step(a, b, x): t = min(1, max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t)


class Bed:
    """Ground plan between two pieces of track. at(a, z): a runs 0..1 from the west end to the east end."""
    def __init__(self, L, rd, id):
        s = next(q for q in L['surfaces'] if q['id'] == id); self.y = s['y']; i0, i1, n = s['i0'], s['i1'], rd.n
        def line(i, o):  # the end sits just short of the neighbouring track piece, or a little past the last frame when there is none
            on = rd.fr[o]['surf'] == 'track'; p, t, r = rd.P[o if on else i], rd.T[i], rd.R[o if on else i]; k = 1 if o == (i1 + 1) % n else -1; p = p + t * k * (-.03 if on else .35)
            return lambda z: p[0] + (z - p[2]) * r[0] / r[2]
        e = [line(i0, (i0 - 1) % n), line(i1, (i1 + 1) % n)]; self.w, self.e = sorted(e, key=lambda f: f(0))
        self.len = self.e(0) - self.w(0)
    def at(self, a, z): return self.w(z) * (1 - a) + self.e(z) * a


def weld(v, f, uv):
    """Joins corners that fell on the same spot and drops the faces that vanished."""
    keys, idx, V = {}, [], []
    for p in v:
        k = tuple(np.round(p, 3))
        if k not in keys: keys[k] = len(V); V.append(p)
        idx.append(keys[k])
    F, U = [], []
    for a, q in enumerate(f):
        face, t = [], []
        for b, i in enumerate(q):
            if idx[i] not in face: face.append(idx[i]); t.append(uv[a][b])
        if len(face) > 2: F.append(face); U += t
    return Geo(V, F, np.array(U, float))


def plate(place, A, B, r, prof, nx, nz, arc=4, scale=0):
    """Rounded rectangle, 2A by 2B, built from rings. prof: (inset, height) from the outside in; an inset of B closes the top. scale: map everything from above at this scale."""
    v, m = [], 0
    for t, y in prof:
        hx, hz, c = A - t, B - t, max(0, min(r - t, B - t)); ring = []
        for q, (sx, sz) in enumerate(((1, 1), (-1, 1), (-1, -1), (1, -1))):
            ox, oz = sx * (hx - c), sz * (hz - c); n = nx if q % 2 == 0 else nz
            for k in range(arc + 1): g = (q + k / arc) * PI / 2; ring.append((ox + math.cos(g) * c, oz + math.sin(g) * c))
            sx2, sz2 = ((-1, 1), (-1, -1), (1, -1), (1, 1))[q]; e = (sx2 * (hx - c) + (0 if q % 2 == 0 else math.cos((q + 1) * PI / 2) * c), sz2 * (hz - c) + (math.sin((q + 1) * PI / 2) * c if q % 2 == 0 else 0)); s = ring[-1]
            ring += [(s[0] + (e[0] - s[0]) * k / n, s[1] + (e[1] - s[1]) * k / n) for k in range(1, n)]
        m = len(ring); v += [(x, y, z) for x, z in ring]
    f, uv, run = [], [], 0
    for i in range(len(prof) - 1):
        steep = not scale and abs(prof[i + 1][1] - prof[i][1]) > .8 * abs(prof[i + 1][0] - prof[i][0]); d = math.dist(prof[i], prof[i + 1]); per = 0
        for k in range(m):
            j = (k + 1) % m; q = (i * m + k, i * m + m + k, i * m + m + j, i * m + j); f.append(q); w = math.dist(v[q[0]], v[q[3]])
            uv.append([(per, run), (per, run + d), (per + w, run + d), (per + w, run)] if steep else [(v[c][0] * (scale or 1), v[c][2] * (scale or 1)) for c in q]); per += w
        run += d
    g = weld([place(*p) for p in v], f, uv); return g


def cloth(bed, xs, rows, top, tint):
    """Woven cloth. xs: along, 0..1; rows: z values; top(x, z) -> height; tint(i, j) -> colour of a grid point."""
    v, uv, f, col = [], [], [], []; nx, nz = len(xs), len(rows); T = []
    for j, z in enumerate(rows):
        for i, a in enumerate(xs): x = bed.at(a, z); v.append((x, top(x, j, i), z)); T.append((a * bed.len, z)); col.append(tint(i, j))
    for j in range(nz - 1):
        for i in range(nx - 1): a = j * nx + i; q = (a, a + nx, a + nx + 1, a + 1); f.append(q); uv += [T[k] for k in q]
    return Geo(v, f, np.array(uv, float)), np.array(col)


def soft(edges, w):
    """Doubles every stripe edge so that the colour changes within the width of a thread."""
    out = [edges[0]]
    for e in edges[1:-1]: out += [e - w, e + w]
    return out + [edges[-1]]


# ---------------------------------------------------------------- table runner
def runner(L, rd, rng):
    b = Bed(L, rd, 'runner'); y = b.y - LOW; P = lambda g, t, w=1.6: geo.add('props', 'fabric', g, t, w)
    GROUND, GREEN, BRICK, GOLD = '#dccfb2', '#4c6650', '#a34a37', '#d3a146'
    unit = [(7, GROUND), (.5, GREEN), (.45, GROUND), (1.7, BRICK), (.4, GOLD), (1.7, BRICK), (.45, GROUND), (.5, GREEN)]; seq = [(3.5, GROUND)] + unit[1:] + unit * 4 + [(3.5, GROUND)]
    e = np.r_[0, np.cumsum([w for w, _ in seq])]; e /= e[-1]; xs = soft(list(e), .02 / b.len)
    cols = [lin(c) * rng.uniform(.95, 1.03) for _, c in seq]
    z0, z1 = 45.85, 62.4; rows = [z0, z0, z0 + .5, z0 + .56, 47.0, 60.75, 61.5, z1 - .56, z1 - .5, z1, z1]; wave = [0, .10, .10, .10, 0, 0, .13, .12, .12, .12, 0]; base = [.0, .17, .21, .165, y, y, y - .03, .165, .21, .17, 0]
    ph = rng.uniform(0, 6, 3)
    def top(x, j, i):
        s = ph[0 if j < 5 else 1]; w = .5 + .35 * math.sin(x * .42 + s) + .25 * math.sin(x * .93 + s * 2.3); return base[j] + wave[j] * max(0, w)
    g, c = cloth(b, xs, rows, top, lambda i, j: cols[min(len(cols) - 1, i // 2)] * (.62 if j in (3, 7) else .93 if j in (1, 2, 8, 9) else 1))
    g.uv = g.uv * 1.7
    # the long edges wander a little, as cut and hemmed cloth does
    for k, (x, _, z) in enumerate(g.v):
        if z < 46.6 or z > 61.6: g.v[k, 2] += .09 * math.sin(x * .21 + ph[2]) + .05 * math.sin(x * .57)
    P(g, c)
    for side, zs in ((-1, (46.2, 46.75, 61.35, 61.9)), (1, (45.95, 46.6, 61.3, 61.9))):
        for z in zs:  # tassels, only where the toy track does not cover them
            x = b.w(z) if side < 0 else b.e(z); t = lathe([(.17, 0), (.10, .25), (.16, .42), (.25, 1.35), (0, 1.42)], 5); t.v[:, 0] *= .55
            P(t.at(0, 0, 0, rz=-side * PI / 2).at(x - side * .06, .16, z, ry=rng.uniform(-.25, .25)), '#cdbb95', .6)


# ---------------------------------------------------------------- tea towel
def towel(L, rd, rng):
    b = Bed(L, rd, 'towel'); y = b.y - LOW; WHITE, BLUE = lin('#fffcf4'), lin('#35669a')
    n, m = 15, 9; z0, z1 = -6.2, 11.45; h = .62  # a plain hem all round the checks
    ex = np.r_[0, h / b.len, np.linspace(h / b.len, 1 - h / b.len, n + 1)[1:-1], 1 - h / b.len, 1]; ez = np.r_[z0, z0 + h, np.linspace(z0 + h, z1 - h, m + 1)[1:-1], z1 - h, z1]
    xs, zs = soft(list(ex), .02 / b.len), soft(list(ez), .02); rows = [z0] + zs + [z1]; N, M = len(xs), len(rows); k = [rng.uniform(.95, 1.03, n + 2), rng.uniform(.95, 1.03, m + 2)]
    def tint(i, j):
        p, q = min(n + 1, i // 2), min(m + 1, max(0, j - 1) // 2); hem = p in (0, n + 1) or q in (0, m + 1); c = mix(WHITE, BLUE, .5 * ((p % 2) + (q % 2)) * .94) * k[0][p] * k[1][q]
        return c * (.72 if not hem and (i in (2, 3, N - 4, N - 3) and p in (1, n) and i in (2, N - 3) or j in (3, M - 4)) else 1)
    def top(x, j, i):
        if j in (0, M - 1): return 0
        out = max(0, abs(rows[j] - 2.6) - 6.8); hem = .012 if j in (1, 2, M - 3, M - 2) or i in (0, 1, N - 2, N - 1) else 0
        return y + hem + .07 * min(1, out) * max(0, math.sin(x * .5 + rows[j] * .3) + .3 * math.sin(x * 1.3))
    g, c = cloth(b, xs, rows, top, tint); g.uv = g.uv * 1.7; geo.add('props', 'fabric', g, c, 1.6)
    for a, s in ((0, -1), (1, 1)):  # the short ends are turned under, so they show an edge
        p = [(b.at(a, z), z) for z in (z0, z1)]; v = [(x, h2, z) for x, z in p for h2 in (0, y + .012)]; geo.add('props', 'fabric', Geo(v, [(0, 2, 3, 1) if s < 0 else (1, 3, 2, 0)]), '#e9e5da', .6)
    x = b.at(.985, z0 + .3); loop = [(x + math.sin(t) * .45, .13, z0 + .45 - (1 - math.cos(t)) * .8) for t in np.linspace(0, 2 * PI, 11)]; geo.add('props', 'fabric', tube(loop, .07, 4), '#2f5a86', .5)


# ---------------------------------------------------------------- baking tin
def tray(L, rd, rng):
    b = Bed(L, rd, 'tray'); y = b.y - LOW; c, B = 2.5, 7.55; A = b.len / 2
    place = lambda x, h, z: (b.at(.5 + x / (2 * A), z + c), h, z + c)
    prof = [(-1.02, .02), (-1.24, .07), (-1.33, .27), (-1.26, .47), (-1.06, .56), (-.88, .50), (-.80, .62), (-.24, y - .34), (-.12, y - .12), (.06, y - .02), (.3, y), (.5, y), (.62, y - .045), (.8, y - .045), (.95, y - .004), (2.4, y), (4.2, y), (6, y), (B, y)]
    g = plate(place, A, B, 1.7, prof, 8, 3)
    n1, n2 = rng.uniform(0, 6, 4), rng.uniform(.2, .5, 4)
    def tint(p):
        x, h, z = p; edge = max(abs(z - c) / B, abs(x - b.at(.5, z)) / A); burn = step(.80, 1.02, edge) * (.35 + .3 * math.sin(x * .6 + n1[0]) + .25 * math.sin(z * .9 + n1[1])); patch = .5 + .25 * math.sin(x * n2[0] + n1[2]) + .25 * math.sin(z * n2[1] * 2 + x * .17 + n1[3])
        base = mix('#dddcd9', '#cfcecb', patch); base = mix(base, '#8a6238', max(0, burn) * .75)
        if h < y - .1: base = mix(base, '#6d4a28', .15 + .35 * step(1.4, .55, h) * (.6 + .4 * math.sin(x * .8 + z)))
        return base
    geo.add('props', 'tin', g, np.array([tint(p) for p in g.v]), 1.6)


# ---------------------------------------------------------------- chopping board
def board(L, rd, rng):
    b = Bed(L, rd, 'board'); y = b.y - LOW; A, B = b.len / 2, 7.7; tilt = 0
    cx = b.at(.5, 28)
    def mid(x): return 28 + tilt * (x - cx)
    def place(x, h, z): zz = mid(cx + x) + z; return (b.at(.5 + x / (2 * A), zz), h, zz)
    side = [(.14, 0), (0, .14), (0, y - .26), (.08, y - .09), (.26, y)]; top = [(.26, y), (.62, y), (.72, y - .09), (.88, y - .13), (1.04, y - .09), (1.14, y), (2.6, y), (5, y), (B, y)]
    g = plate(place, A, B, 1.3, side, 10, 4); g.uv = g.uv[:, ::-1]; geo.add('props', 'walnut', g, '#d9b08c', .8)  # upright grain down the sides
    g = plate(place, A, B, 1.3, top, 12, 4, scale=1 / BLOCK); g.uv = g.uv + (.5, .5)
    ph = rng.uniform(0, 6, 3)
    def tint(p):
        x, h, z = p; worn = math.exp(-((x - cx) / 11) ** 2 - ((z - mid(x)) / 4.5) ** 2); w = 1 + .05 * math.sin(x * .33 + ph[0]) + .04 * math.sin(z * .7 + ph[1]); return lin('#f3e6d8') * w * (1 + .12 * worn) * (.62 if h < y - .1 else .8 if h < y - .05 else 1)
    geo.add('props', 'endgrain', g, np.array([tint(p) for p in g.v]), 1.6)


# ---------------------------------------------------------------- things lying beside them
def companions(rng):
    from room_dining import leaf  # room_dining imports this module, so fetch it late
    P = lambda m, g, t='#ffffff', w=.8: geo.add('props', m, g, t, w)
    # Wooden spoon between the board and the runner
    s = lambda g: g.at(32.6, 0, 41.6, ry=.045); bowl = lathe([(0, 0), (.9, .1), (1.55, .5), (1.75, .95), (1.62, 1.02), (1.3, .68), (.7, .42), (0, .36)], 14); bowl.v[:, 0] *= 1.42
    P('walnut', s(bowl), np.array([mix('#ffe6cc', '#c79a74', 1 - math.hypot(x / 1.42, z) / 1.5) if h > .3 else lin('#f0cda8') for x, h, z in bowl.v])); P('walnut', s(tube([(2.2, .78, 0), (3.2, .80, 0), (6, .72, 0), (11, .55, 0), (16, .47, 0), (18.6, .45, 0), (18.9, .45, 0)], [.42, .40, .36, .42, .46, .42, .2], 7)), '#ffe2c4')
    # Half a lemon, resting on its side a little, with some basil
    R = 2.45; k = lambda g: g.at(0, 0, 0, rz=.30, rx=.34).at(5.2, 2.58, 41, ry=.4)
    dome = lathe([(0, -R * 1.16), (.35, -R * 1.10), (.75, -R * .97), (1.5, -R * .78), (2.1, -R * .5), (R, -.05), (R * .985, 0)], 18); P('peel', k(dome), '#eebd1e')
    v, f, col = [], [], []
    def fan(pts, c, h):
        o = len(v); v.extend([(x, h, z) for x, z in pts]); f.append(tuple(range(o, o + len(pts)))[::-1]); col.extend(c)
    ring = lambda r, n=18: [(math.cos(a) * r, math.sin(a) * r) for a in np.arange(n) / n * 2 * PI]
    fan(ring(R * .985), [lin('#f6ecc2')] * 18, 0)
    for i in range(9):
        a0, a1 = (i + .06) / 9 * 2 * PI, (i + .94) / 9 * 2 * PI; am = (a0 + a1) / 2; c = rng.uniform(.94, 1.04)
        fan([(math.cos(am) * .34, math.sin(am) * .34)] + [(math.cos(a) * r, math.sin(a) * r) for a, r in ((a0 + .05, 1.75), (a0 + .13, 2.02), (am, 2.1), (a1 - .13, 2.02), (a1 - .05, 1.75))], [lin('#f6d45c') * c] + [lin('#eaa910') * c] * 5, .02)
    P('gloss', k(Geo(v, f)), np.array(col), 1)
    for x, z, r, l, t in ((9.3, 41.9, 1.1, 2.9, '#3f7a2f'), (10.6, 40.2, -.5, 2.5, '#4f8c38'), (9.4, 39.8, 2.6, 2.0, '#48843a')): P('satin', leaf(l, l * .62, .45, .16).at(0, 0, 0, rx=-PI / 2 + .10).at(x, .07, z, ry=r), t)
    # Boiled egg in its cup, and a teaspoon
    P('gloss', lathe([(0, 0), (1.7, 0), (1.75, .15), (1.1, .5), (.62, 1.0), (.66, 1.5), (1.5, 2.1), (2.0, 3.0), (2.12, 3.9), (2.02, 3.95), (1.85, 3.2)], 32).at(-62.2, 0, 15), '#6f9aa8')
    t = np.linspace(0, PI, 12); P('satin', lathe([(math.sin(a) * 1.93 * (1 + .10 * math.cos(a)) if 0 < a < PI - 1e-6 else 0, -math.cos(a) * 2.55 + 2.55) for a in t], 30).at(-62.2, 1.55, 15), '#d9a77c')
    s = lambda g: g.at(-66.6, 0, 15, ry=PI + .06); bowl = lathe([(0, 0), (.7, .1), (1.12, .36), (1.22, .55), (1.14, .55), (.75, .26), (0, .14)], 14); bowl.v[:, 0] *= 1.45
    P('metal', s(bowl), '#dfe1e4'); P('metal', s(tube([(1.6, .5, 0), (2.4, .72, 0), (4.2, .66, 0), (7, .34, 0), (8.6, .2, 0), (9, .2, 0)], [.2, .15, .15, .22, .34, .2], 6)), '#dfe1e4')


def build(L, rd, rng):
    r = np.random.default_rng(29); runner(L, rd, r); towel(L, rd, r); tray(L, rd, r); board(L, rd, r); companions(r)
