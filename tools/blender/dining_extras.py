"""The spilled flour and its bag, the bread and ruler bridges, the tea trolley with its china, jars, a tipped beaker and the clockwork chick.

Positions follow the road wherever it matters. Colliders are listed in STANDING in src/races/dining.ts; keep them in step.
"""
import math, numpy as np
import geo
from geo import Geo, box, lathe, cyl, ball, tube, slab, sheet, lin

PI = math.pi
FLOUR, MAT = '#f7f1e4', (-60, 2, -30, 10)  # x0, x1, z0, z1 of the baking mat; its picture is drawn in src/races/dining.ts
P = lambda m, g, t='#ffffff', w=1.0: geo.add('props', m, g, t, w)


def mix(a, b, t): t = min(1, max(0, t)); a, b = (lin(q) if isinstance(q, str) else np.asarray(q) for q in (a, b)); return a * (1 - t) + b * t
def grad(g, fn): return np.array([fn(*p) for p in g.v])
def step(a, b, x): t = min(1, max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t)


def curve(pts, r, n):
    """Smooth line through a few points, with the radius along it."""
    p = np.c_[np.array(pts, float), r]; p = np.r_[[2 * p[0] - p[1]], p, [2 * p[-1] - p[-2]]]; out = []
    for t in np.linspace(0, len(pts) - 1, n): i = min(int(t), len(pts) - 2); u = t - i; a, b, c, d = p[i:i + 4]; out.append(.5 * (2 * b + (c - a) * u + (2 * a - 5 * b + 4 * c - d) * u ** 2 + (3 * b - a - 3 * c + d) * u ** 3))
    q = np.array(out); return q[:, :3], q[:, 3]


class Bumps:
    """Smooth random bumps between about -1 and 1."""
    def __init__(self, seed, size, n=12):
        r = np.random.default_rng(seed); a = r.uniform(0, 2 * PI, n); f = 2 * PI / size * r.uniform(.6, 1.5, n); self.k = np.c_[np.cos(a) * f, np.sin(a) * f]; self.ph = r.uniform(0, 2 * PI, n); self.g = 1.5 / math.sqrt(n)
    def __call__(self, x, z): return float(np.sin(self.k @ (x, z) + self.ph).sum() * self.g)


def dune(at, fn, us, vs, low):
    """Height field that dives out of sight under whatever it lies on. at(u, v, h) -> point; squares wholly under `low` are left out."""
    H = np.array([[fn(u, v) for v in vs] for u in us]); idx, V, F = {}, [], []
    def vert(i, j):
        if (i, j) not in idx: idx[i, j] = len(V); V.append(at(us[i], vs[j], H[i, j]))
        return idx[i, j]
    for i in range(len(us) - 1):
        for j in range(len(vs) - 1):
            if max(H[i, j], H[i + 1, j], H[i, j + 1], H[i + 1, j + 1]) > low: F.append((vert(i, j), vert(i + 1, j), vert(i + 1, j + 1), vert(i, j + 1)))
    if not F: return None
    g = Geo(V, F); a = g.v[list(g.f[len(F) // 2])]
    return Geo(V, [f[::-1] for f in F]) if np.cross(a[1] - a[0], a[2] - a[0])[1] < 0 else g


# ---------------------------------------------------------------- flour
def flour(L, rd, rng):
    x0, x1, z0, z1 = MAT; W, D = x1 - x0, z1 - z0; top = .07
    g = box(W, top, D, .03, 1).at((x0 + x1) / 2, 0, (z0 + z1) / 2); P('satin', g, '#2c4a48', .3)
    P('art_diningmat', Geo([(x0 + .06, top + .004, z1 - .06), (x1 - .06, top + .004, z1 - .06), (x1 - .06, top + .004, z0 + .06), (x0 + .06, top + .004, z0 + .06)], [(0, 1, 2, 3)], np.array([(0, 0), (1, 0), (1, 1), (0, 1)], float)), '#ffffff', 2)
    # Bag on its side, mouth towards the bend. Along +x from its base, width across z.
    a, b, ln = 6.2, 4.1, 20.; bx, bz, yaw = -13.4, 14.2, math.atan2(-13.6, -15.6)  # base, and the way the mouth points
    n, m = 40, 15; crease = Bumps(3, 5.5); fine = Bumps(5, 2.2); tear = Bumps(9, 7, 9)
    def skin(i, t, inset=0.):
        """Point on the bag: i round the girth, t 0..1 from base to mouth."""
        w = i / n * 2 * PI; q = 5 - 2.4 * step(.5, 1, t); c, s = math.cos(w), math.sin(w); r = (abs(c) ** q + abs(s) ** q) ** (-1 / q)
        slump = 1 - .16 * step(.35, .95, t) + .05 * math.sin(t * 9 + 1); flare = 1 + .05 * step(.55, 1, t)
        z, y = c * r * (a * flare - inset), s * r * (b * slump - inset); arc = w * 6
        crush = (.12 + .5 * step(.25, 1, t)) * (.6 * crease(arc, t * ln) + .3 * fine(arc, t * ln)) * (1 - .9 * (s < -.6)); z += c * crush; y += s * crush
        x = t * ln + (step(.8, 1, t) * (1.0 * tear(arc, 0) + .5 * math.sin(w * 3 + 1) + .22 * (i % 3 - 1)))
        return x, max(.02, y + b * .98), z
    ts = np.r_[0, .012, np.linspace(.05, 1, m)]
    def place(q): x, y, z = q; return bx + math.cos(yaw) * x - math.sin(yaw) * z, y, bz + math.sin(yaw) * x + math.cos(yaw) * z
    def paper(rows, flip, uvs):
        v = [place(p) for r in rows for p in r]; k = n + 1; f, uv = [], []
        for j in range(len(rows) - 1):
            for i in range(n): c = [j * k + i, j * k + i + 1, j * k + k + i + 1, j * k + k + i]; c = c[::-1] if flip else c; f.append(tuple(c)); uv += [uvs[q] for q in c]
        return Geo(v, f, np.array(uv, float))
    rows = [[skin(i, max(0, t), .35 if j == 0 else 0) for i in range(n + 1)] for j, t in enumerate(ts)]; uvs = [(1 - i / n, t) for t in ts for i in range(n + 1)]
    o = paper(rows, False, uvs); mid = np.array(place((ln / 2, b, 0))); fc = o.f[(m // 2) * n + n // 4]; q = o.v[list(fc)]; out = np.cross(q[1] - q[0], q[2] - q[0]) @ (q.mean(0) - mid) > 0
    P('art_diningbag', o if out else paper(rows, True, uvs), '#ffffff', 1.5)
    deep = [t for t in ts if t > .6]; P('matte', paper([[skin(i, t, .09) for i in range(n + 1)] for t in deep], out, [(i * .9, t * 20) for t in deep for i in range(n + 1)]), '#e8dcc2', .6)
    P('matte', paper([[skin(i, 1, 0) for i in range(n + 1)], [skin(i, 1, .09) for i in range(n + 1)]], not out, [(i, j) for j in range(2) for i in range(n + 1)]), '#f3ead6', .3)
    cap = [place(skin(i, 0, .35)) for i in range(n)]; c = Geo(cap, [tuple(range(n))]); nn = np.cross(c.v[1] - c.v[0], c.v[9] - c.v[0]) @ (c.v.mean(0) - mid); P('matte', c if nn > 0 else Geo(cap, [tuple(range(n))[::-1]]), '#ddcfb0', .6)
    fold = [place((-.03, y, z)) for y, z in ((.9, -a + 1.2), (.9, a - 1.2), (b, a * .34), (b, -a * .34))]; c = Geo(fold, [(0, 1, 2, 3)]); nn = np.cross(c.v[1] - c.v[0], c.v[2] - c.v[0]) @ (c.v.mean(0) - mid); P('matte', c if nn > 0 else Geo(fold, [(3, 2, 1, 0)]), '#efe4cb', .4)
    # Heap that slid out of the mouth. u runs out of the bag, v across it.
    lump, grit = Bumps(21, 6), Bumps(22, 2.3)
    def heap(u, v):
        inside = u < ln; h = 5.2 * math.exp(-(max(0, u - ln + 3.5) / 5.6) ** 1.6) if u > ln - 3.5 else 5.2; wide = 4.4 + .52 * max(0, u - ln + 2); q = abs(v) / wide
        h *= math.exp(-(q * 1.05) ** 2.4); h = h * (1 + .13 * lump(u, v) + .045 * grit(u, v)) - .14
        return min(h, 5.6 if not inside else 2 * b * .9 - 1.2) if not inside or abs(v) < a - .9 else -.1
    def lay(u, v, h): x, _, z = place((u, 0, v)); return x, max(h, -.05) + .02, z
    P('matte', dune(lay, heap, np.linspace(ln - 7, ln + 11, 30), np.linspace(-12, 12, 34), 0), FLOUR, 1.3)
    # Clods and puffs that fell further out
    for i in range(28):
        u, v = ln + abs(rng.normal(3, 5)), rng.normal(0, 6.5); x, _, z = place((u, 0, v)); r = rng.uniform(.06, .2) * (1.8 if i % 9 == 0 else 1)
        if x0 + .5 < x < x1 - .5 and z0 + .5 < z < z1 - .5: P('matte', lathe([(r, 0), (r * .8, r * .55), (0, r * .8)], 5).at(x, max(0, heap(u, v)) + .05, z, ry=rng.uniform(0, 6)), FLOUR, .3)
    # Crayon kerbs, broken off where the heap lies
    from kitchen_paper import crayons
    f = next(q for q in L['surfaces'] if q['id'] == 'flour'); ca, sa = math.cos(yaw), math.sin(yaw)
    def free(x, z): u, v = (x - bx) * ca + (z - bz) * sa, -(x - bx) * sa + (z - bz) * ca; return x0 < x < x1 and z0 + .5 < z < z1 - .5 and not (-2 < u < ln + 12 and heap(u, v) > -.12 and (u > ln or abs(v) < a + 1.5))
    crayons(rd, f['i0'], f['i1'], top, free)
    # Biscuit cutter and a lump of dough by the edge of the mat
    P('matte', lathe([(2.0, 0), (2.5, .35), (2.45, 1.0), (1.8, 1.65), (.8, 1.95), (0, 2)], 20).at(-5.5, top, -25), '#ecd6a8', .8)


# ---------------------------------------------------------------- half a baguette as a bridge
def baguette(rd, i0, i1):
    top = rd.P[i0][1] - .03; a, b = rd.P[i0] - rd.T[i0] * .95, rd.P[i1] + rd.T[i1] * .95; ax = b - a; ax[1] = 0; ln = np.linalg.norm(ax); ax /= ln; sd = np.array([-ax[2], 0, ax[0]])
    off = np.mean([(rd.P[i] - a) @ sd for i in range(i0, i1 + 1)])
    big, small = Bumps(61, 7), Bumps(62, 2.0); W = lambda u: 4.75 + .22 * big(u, 0) ; at = lambda u, y, s: a + ax * u + sd * (s + off) + np.array([0, y - a[1], 0])
    us = np.linspace(0, ln, 34); r = np.random.default_rng(8)
    # Crumb: open, uneven and a little hollow between the wheels
    ss = np.linspace(-1, 1, 17); rows, col = [], []
    for u in us:
        row = []
        for s in ss:
            edge = step(.86, 1, abs(s)); hole = max(0, small(u * 1.3, s * 9) - .55); h = top + .55 * edge - .16 * hole * (1 - edge); row.append(at(u, h, s * W(u))); col.append(mix(mix('#f7e6bf', '#e3c78f', .45 * hole + .25 * abs(big(u, s * 5))), '#c98f45', edge ** 2 * .9))
        rows.append(row)
    tops = rows[0], rows[-1]
    k = len(ss); f = [(i * k + j, i * k + j + 1, i * k + k + j + 1, i * k + k + j) for i in range(len(us) - 1) for j in range(k - 1)]; g = Geo([p for q in rows for p in q], f); n = np.cross(g.v[1] - g.v[0], g.v[k + 1] - g.v[0]); g = g if n[1] > 0 else Geo(g.v, [x[::-1] for x in f]); P('peel', g, np.array(col), 1.6)
    # Crust round the underside: golden, darker along the ridges, dusted with flour
    an = np.linspace(0, PI, 17); rows, col = [], []
    for u in us:
        row = []
        for w in an:
            c, s = math.cos(w), math.sin(w); bulge = 1 + .035 * big(u * .8, w * 4) * s; row.append(at(u, top + .55 - s ** .8 * 3.15 * bulge if s > 0 else top + .55, c * W(u) * (1 + .03 * s)))
            ridge = .5 + .5 * math.sin(u * .55 + w * 2.2 + big(u, w)); col.append(mix(mix('#d79a4c', '#9a5a22', ridge * .8 * s + .15), '#f3e3c2', .55 * max(0, small(u, w * 3) - .1) * s))
        rows.append(row)
    k = len(an); f = [(i * k + j, i * k + j + 1, i * k + k + j + 1, i * k + k + j) for i in range(len(us) - 1) for j in range(k - 1)]; g = Geo([p for q in rows for p in q], f); mid = g.f[(len(us) // 2) * (k - 1) + k // 2]; q = g.v[list(mid)]; n = np.cross(q[1] - q[0], q[2] - q[0]); g = g if n[1] < 0 else Geo(g.v, [x[::-1] for x in f]); P('peel', g, np.array(col), 1.1)
    for e, u in ((0, 0), (1, ln)):  # cut ends, level with the crumb: no ledge across the road
        c = [at(u, top + .55 - (1 - x * x) ** .4 * 3.15, x * W(u) * (1 + .03 * math.sqrt(1 - x * x))) for x in ss]; k = len(ss); f = [(j, j + 1, k + j + 1, k + j) for j in range(k - 1)]
        g = Geo([*tops[e], *c], f); q = g.v[list(f[k // 2])]; n = np.cross(q[1] - q[0], q[2] - q[0]) @ ax; P('peel', g if (n > 0) == bool(e) else Geo(g.v, [x[::-1] for x in f]), '#f0dcb0', .7)
    for _ in range(26):  # crumbs that fell on the table below and lie on the crust rim
        u, s = r.uniform(0, ln), r.uniform(-7, 7); p = at(u, 0, s); q = r.uniform(.08, .22)
        if min(np.hypot(rd.P[i][0] - p[0], rd.P[i][2] - p[2]) - rd.W[i] for i in range(rd.n) if rd.P[i][1] < 4) > .9: P('peel', lathe([(q, 0), (q * .8, q * .8), (0, q)], 5).at(p[0], 0, p[2], ry=q * 40), '#d9a860', .3)


def tin(x, z, r, n, rng, band):
    """Stack of small food tins."""
    for i in range(n):
        y = i * 2.5; ox, oz = rng.uniform(-.1, .1, 2); P('metal', lathe([(r - .3, 0), (r, .1), (r, .3), (r - .12, .4)], 28).at(x + ox, y, z + oz), '#d5d2c8', .8)
        P('metal', lathe([(r - .12, 2.1), (r, 2.2), (r, 2.42), (r - .25, 2.5), (r - .45, 2.3)] + ([(0, 2.3)] if i == n - 1 else []), 28).at(x + ox, y, z + oz), '#d5d2c8', .8)
        P('satin', lathe([(r - .1, .45), (r - .1, 2.05)], 28).at(x + ox, y, z + oz), band[i % len(band)], .8)


# ---------------------------------------------------------------- rulers tied together with pencils
def rulers(rd, i0, i1):
    from kitchen_paper import patch, pencil, spot, turned, REG
    top = rd.P[i0][1] - .03; x1, x0 = rd.P[i0][0] + 1.6, rd.P[i1][0] - 1.6; z = np.mean([rd.P[i][2] for i in range(i0, i1 + 1)]); w, t = 3.36, .36
    for j, (o, e) in enumerate(((-w - .04, .5), (0, -.3), (w + .04, .2))):
        c = (x0 + x1) / 2 + e * .5; ln = x1 - x0; P('oak', box(ln, t, w, .05, 1).at(c, top - t, z + o), '#f3d9a4', .7)
        q = [[(c + s * (ln / 2 - .06), top + .004, z + o + v * (w / 2 - .06)) for s in ((-1, 1) if j != 1 else (1, -1))] for v in ((1, -1) if j != 1 else (-1, 1))]; P('art_paperbits', patch(q, [[spot('ruler', u, v) for u in (0, 1)] for v in (0, 1)]), '#ffffff', 1.4)
    for s, cols in ((-1, ('#c8402f', '#2f78b7')), (1, ('#3f7f52', '#d9a21f'))):  # pencils along both sides keep the wheels on
        at = x0 + .5
        for k, c in enumerate(cols):
            ln = (x1 - x0) / 2 - .7; fwd = (k + (s > 0)) % 2; e = at + (0 if fwd else ln)
            for m, g, tint in pencil(ln, .46): P(m, turned(g, e, top, z + s * 4.42, np.array([1 if fwd else -1, 0, 0])), tint or c, 1.0)
            at += ln + .4
    for x, c in ((x0 + 3.2, '#c9563f'), ((x0 + x1) / 2 + .3, '#3f8fa8'), (x1 - 3.4, '#c9563f')):  # rubber bands round the lot
        h, d = top + .95, 5.05; loop = [(-d, top - .3), (-d, top + .5), (-4.42, h), (-3.7, top + .06), (3.7, top + .06), (4.42, h), (d, top + .5), (d, top - .3), (4.7, top - t - .05), (-4.7, top - t - .05)]
        for o in (0,): P('rubber', tube([(x + o + .05 * math.sin(i * 2), y, z + q) for i, (q, y) in enumerate(loop)], .14, 6, True), c, .5)
    # Rolling pin under one end, cork coasters under the other
    y = top - t - .005; r = (y - L_TROLLEY) / 2; pin = lathe([(0, -9.6), (.5, -9.55), (.85, -9.1), (.95, -7.6), (.7, -6.4), (.75, -6.1), (r - .15, -6.05), (r, -5.8), (r, 5.8), (r - .15, 6.05), (.75, 6.1), (.7, 6.4), (.95, 7.6), (.85, 9.1), (.5, 9.55), (0, 9.6)], 22)
    P('oak', pin.at(0, 0, 0, rx=PI / 2).at(136.6, L_TROLLEY + r, z + .4), '#f0d2a0', 1)
    k = max(1, round(y / .45)); h = y / k
    for i in range(k): P('card', cyl(4.7, 4.7, h, 26, .06).at(119.3 + .12 * (i % 2), i * h, z + .15 * (i % 2)), ['#b98a58', '#c49663'][i % 2], .6)


L_TROLLEY = -3


# ---------------------------------------------------------------- tea trolley
def trolley(L, rd, rng, floor):
    g = L['grounds'][1]; x0, x1, z0, z1, y = g['x0'], g['x1'], g['z0'], g['z1'], g['y']; cx, cz, W, D = (x0 + x1) / 2, (z0 + z1) / 2, x1 - x0, z1 - z0; BR = '#c39a55'
    P('walnut', box(W, 1.6, D, .3).at(cx, y - 1.6, cz), '#ffffff', 1.6); P('walnut', box(W - 1, 3, D - 1, .2, 1).at(cx, y - 4.4, cz), '#c9ab92', .3)
    # Gallery rail on the three far sides, posts with little balls
    c, h, e = 3., y + 4.2, .8; arc = lambda px, pz, a0: [(px + math.cos(a0 + k * PI / 10) * c, h, pz + math.sin(a0 + k * PI / 10) * c) for k in range(6)]
    P('metal', tube([(x0 + e, h, z0 + e)] + arc(x1 - e - c, z0 + e + c, -PI / 2) + arc(x1 - e - c, z1 - e - c, 0) + [(x0 + e, h, z1 - e)], .42, 8), BR, .8)
    posts = [(x, z) for z in (z0 + e, z1 - e) for x in np.linspace(x0 + e, x1 - e - c, 4)] + [(x1 - e, z) for z in np.linspace(z0 + e + c, z1 - e - c, 5)]
    for x, z in posts: P('metal', lathe([(.5, 0), (.24, .4), (.22, 1.75), (.44, 2.15), (.22, 2.6), (.22, 4.1)], 10).at(x, y, z), BR, .4)
    for z in (z0 + e, z1 - e): P('metal', ball(.7, 12, 8).at(x0 + e, h - .5, z), BR, .3)
    for x in (x0 + 4, x1 - 4):
        for z in (z0 + 4, z1 - 4):
            P('metal', lathe([(1, floor + 7), (1, y - 4)], 12).at(x, 0, z), BR, .4); P('metal', ball(1.5, 9, 6).at(x, -52, z), BR, .2); P('rubber', cyl(3.4, 3.4, 1.8, 12, .3).at(0, -.9, 0, rx=PI / 2).at(x, floor + 3.4, z), '#26231f', .3)
    P('walnut', box(W - 4, 1.4, D - 4, .3, 1).at(cx, -54, cz), '#ffffff', .5)
    # Sugar cubes set out as kerbs
    s = next(q for q in L['surfaces'] if q['id'] == 'trolley'); k = 0
    for side in (-1, 1):
        d = s['i0'] + 1.2
        while d < s['i1'] - 1:
            p = rd.at(d * rd.ds, side * (rd.hw + 1.0 + rng.uniform(-.15, .15)), 0); t = rd.T[int(d) % rd.n]; gap = 3.3 if side < 0 else 2.9
            honey = side < 0 and any(q['kind'] == 'honey' and abs(q['s'] - d * rd.ds) < q['len'] / 2 + 1 for q in L['patches'])
            if not honey: P('matte', box(1.35, 1.15, 1.35, .14, 1).at(p[0], y, p[2], ry=math.atan2(t[0], t[2]) + rng.uniform(-.35, .35)), ['#f7f3ea', '#f4eee1', '#c99a5e', '#f7f3ea'][k % 4], .5)
            d += gap * rng.uniform(.85, 1.15); k += 1


def china(rng):
    """Teapot, honey, sugar bowl and a cup on the trolley."""
    y, G = L_TROLLEY, '#f1ece0'; BLUE = '#2f5c86'
    def glaze(v): return grad(v, lambda a, b, c: lin(BLUE) if 5.6 < b < 6.5 or b < .7 else mix(G, '#e6dcc6', .5 - .5 * math.cos(b)))
    T = lambda g: g.at(150, y, 31)
    pot = lathe([(0, .3), (3.6, .3), (3.9, 0), (4.3, .1), (4.4, .6), (5.8, 1.9), (7.1, 4.0), (7.45, 5.6), (7.4, 6.5), (6.8, 8.2), (5.2, 9.9), (3.7, 10.7), (3.55, 11.1), (3.7, 11.25)], 44); P('gloss', T(pot), glaze(pot), 1.2)
    P('gloss', T(lathe([(3.75, 11.1), (3.7, 11.4), (2.6, 12.1), (1.1, 12.55), (.6, 12.8), (.55, 13.1), (1.0, 13.5), (1.05, 13.9), (.7, 14.3), (0, 14.4)], 28)), G, .8); P('gloss', T(lathe([(3.0, 11.92), (2.6, 12.12)], 28).at(0, .015)), BLUE, .3)
    P('gloss', T(tube(*curve([(6.2, 3.6, 0), (8.2, 4.4, 0), (9.2, 6.3, 0), (9.7, 8.5, 0), (10.7, 10.3, 0), (11.2, 10.8, 0)], [2.1, 1.7, 1.25, 1.0, .85, .95], 10), 14)), G); P('matte', T(ball(.62, 10, 6, .5).at(11.15, 10.55, 0)), '#3a2413', .2)
    P('gloss', T(tube(*curve([(-6.4, 8.8, 0), (-8.4, 9.9, 0), (-10.4, 9.4, 0), (-11.2, 7.2, 0), (-10.5, 4.9, 0), (-8.8, 3.6, 0), (-6.8, 3.4, 0)], [.7, .75, .8, .8, .75, .7, .7], 16), 11)), BLUE)
    # Honey pot with its dipper leaning in
    H = lambda g: g.at(162.4, y, 38); P('gloss', H(lathe([(0, 0), (2.3, 0), (2.6, .3), (2.85, 1.6), (2.85, 4.9), (2.6, 5.7), (2.35, 5.9), (2.35, 6.6), (2.15, 6.6), (2.15, 5.6)], 28)), '#c77a16'); P('gloss', H(lathe([(2.2, 5.75), (0, 5.85)], 28)), '#a85c08')
    P('matte', H(lathe([(2.875, 1.7), (2.875, 4.6)], 28)), '#f3ead2', .8); P('satin', H(lathe([(2.89, 2.0), (2.89, 2.3)], 28)), '#b8862c', .3); P('satin', H(lathe([(2.89, 4.0), (2.89, 4.3)], 28)), '#b8862c', .3)
    dip = lathe([(0, 0), (.5, .1), (.9, .35), (.62, .5), (1.0, .7), (.66, .9), (1.0, 1.1), (.66, 1.3), (.95, 1.5), (.6, 1.7), (.35, 2.0), (.26, 2.4), (.24, 9), (.34, 9.6), (0, 9.9)], 14); P('oak', H(dip.at(-.7, 3.2, 0, rz=-.33)), '#dcb27a', .6)
    # Sugar bowl
    S = lambda g: g.at(187, y, 58.5); q = lathe([(0, 0), (1.9, 0), (2.0, .3), (2.9, 1.5), (3.35, 3.4), (3.2, 5.2), (3.35, 5.6), (3.1, 5.6), (2.9, 5.0)], 24); P('gloss', S(q), grad(q, lambda a, b, c: lin(BLUE) if 3.0 < b < 3.6 else lin(G))); P('matte', S(lathe([(3.0, 5.0), (0, 5.1)], 24)), '#efe8d8', .4)
    for i in range(6): a = i * 1.1; P('matte', box(1.35, 1.15, 1.35, .14, 1).at(math.cos(a) * 1.5 * (i > 0) + 187, y + 4.9 + (i % 2) * .5 + .3 * (i == 0), 58.5 + math.sin(a) * 1.5 * (i > 0), ry=a, rx=.3 * (i % 3 - 1)), '#f7f3ea', .4)
    # Cup, saucer and spoon
    U = lambda g: g.at(186, y, 4); P('gloss', U(lathe([(0, .1), (2.6, .1), (4.9, .8), (5.0, .95), (4.8, 1.0), (2.6, .5), (0, .45)], 31)), G); q = lathe([(1.4, .5), (1.6, .7), (2.7, 2.0), (3.35, 4.2), (3.5, 5.6), (3.35, 5.6), (3.2, 4.8)], 28); P('gloss', U(q), grad(q, lambda a, b, c: lin(BLUE) if b > 5 else lin(G))); P('gloss', U(lathe([(3.2, 4.8), (0, 4.82)], 28)), '#8a4a1e', .4)
    P('gloss', U(tube([(3.2, 4.7, 0), (4.6, 4.7, 0), (5.0, 3.6, 0), (4.2, 2.6, 0), (2.8, 2.3, 0)], .33, 9).at(0, 0, 0, ry=2.4)), G, .5)


def jar(x, z, body, lid, rng, ry):
    """Preserve jar with a gathered cloth lid."""
    r = 4.4; P('gloss', lathe([(0, 0), (3.9, 0), (4.25, .3), (r, 1), (r, 8.9), (4.1, 9.9), (3.6, 10.5), (3.6, 10.9)], 30).at(x, 0, z), body, 1.2)
    P('matte', lathe([(r + .09, 2.2), (r + .09, 7.2)], 30).at(x, 0, z), '#f4ecd8', .9)
    for y in (2.55, 6.6): P('satin', lathe([(r + .16, y), (r + .16, y + .25)], 30).at(x, 0, z), lid, .3)
    P('gloss', ball(1.5, 14, 6, .95).at(0, 0, 0, s=1).at(x + math.sin(ry) * 3.36, 3.4, z + math.cos(ry) * 3.36), body, .5)
    w = np.linspace(0, 2 * PI, 43)[:-1]; ring = lambda q, y, k: [(math.cos(a) * q * (1 + k * math.sin(a * 14)), y + k * 1.6 * math.sin(a * 14 + 1), math.sin(a) * q * (1 + k * math.sin(a * 14))) for a in w]
    rows = [ring(5.0, 9.2, .07), ring(4.5, 10.1, .045), ring(3.85, 10.75, .015), ring(3.95, 11.4, .012), ring(3.8, 12.2, 0), ring(3.3, 12.5, 0), ring(1.5, 12.65, 0)]; n = len(w); v = [p for q in rows for p in q] + [(0, 12.68, 0)]; f = [(i * n + (k + 1) % n, i * n + k, i * n + n + k, i * n + n + (k + 1) % n) for i in range(len(rows) - 1) for k in range(n)] + [(6 * n + (k + 1) % n, 6 * n + k, 7 * n) for k in range(n)]
    check = np.array([mix(lid, '#f6efe0', .5 * ((math.floor(p[0] / .9) % 2) + (math.floor(p[2] / .9) % 2))) for p in v]); P('fabric', Geo(v, f).at(x, 0, z, ry=.3), check, .9)
    P('rubber', tube([(math.cos(a) * 3.95, 10.8, math.sin(a) * 3.95) for a in w[::3]], .16, 5, True).at(x, 0, z), '#b9452f', .3)


def beaker(rng):
    """Enamel beaker on its side; the milk has run from it on to the road."""
    B = lambda g: g.at(0, 0, 0, rz=PI / 2 + .045).at(65.6, 2.98, -14.4, ry=1.1); P('gloss', B(lathe([(0, 0), (2.5, 0), (2.7, .3), (3.0, 8.6), (3.12, 8.8), (3.0, 9.0), (2.86, 8.7)], 30)), '#d8574a'); P('gloss', B(lathe([(2.86, 8.7), (2.58, .5), (0, .4)], 24)), '#f3efe6', .6)
    # From the lip to the puddle: one flat pool with a rounded edge
    way = [(61.9, -7.0, 2.1), (60.9, -5.9, 2.4), (60.6, -4.9, 1.7), (61.0, -3.6, 1.5), (61.9, -2.2, 2.0)]; q = np.array(way); t = np.linspace(0, 4, 21); c = np.c_[np.interp(t, range(5), q[:, 0]), np.interp(t, range(5), q[:, 1])]; r = np.interp(t, range(5), q[:, 2])
    for _ in range(3): c[1:-1] = (c[:-2] + 2 * c[1:-1] + c[2:]) / 4; r[1:-1] = (r[:-2] + 2 * r[1:-1] + r[2:]) / 4
    d = np.gradient(c, axis=0); d /= np.linalg.norm(d, axis=1, keepdims=True); s = np.c_[-d[:, 1], d[:, 0]]; r = r + .16 * np.sin(np.arange(21) * 1.7); r[0] *= .3; rows = []
    for i in range(21): rows.append([(c[i, 0] + s[i, 0] * r[i] * k, h, c[i, 1] + s[i, 1] * r[i] * k) for k, h in ((-1, .004), (-.93, .05), (-.8, .07), (0, .07), (.8, .07), (.93, .05), (1, .004))])
    from kitchen_paper import patch; P('gloss', patch(rows), '#fdfbf4', 1)


# ---------------------------------------------------------------- clockwork chick (a mover: built round its own origin, facing -z)
def chick():
    C = lambda m, g, t='#ffffff', w=1.0: geo.add('chick', m, g, t, w)
    body = lathe([(0, 0), (.9, .12), (1.6, .6), (1.95, 1.4), (1.98, 2.2), (1.7, 3.1), (1.38, 3.7), (1.36, 4.1), (1.3, 4.7), (.95, 5.25), (.5, 5.5), (0, 5.56)], 32)
    def paint(x, y, z):
        w = math.hypot((z + .1) / 1.15, (y - 2.0) / .75) if abs(x) > .9 else 9; base = mix('#f0b51d', '#f7d04e', (y - .5) / 4)
        if w < 1: base = lin('#e0741f') if math.sin(w * 9) > -.2 else lin('#f7e3a0')
        if 3.5 < y < 3.85: base = lin('#c8402f')
        return mix('#d98a16', base, step(.0, .7, y))
    b = body.at(0, .75, 0); b.v[:, 2] *= 1.08; C('gloss', b, grad(body, paint)); C('metal', lathe([(1.99, 0), (2.02, .06), (1.99, .12)], 32).at(0, 2.45, 0), '#d9a94a', .3)
    C('gloss', lathe([(.52, 0), (.38, .4), (0, 1.05)], 14).at(0, 4.95, -1.2, rx=-PI / 2 - .1), '#e2661c')
    for s in (-1, 1):
        C('gloss', ball(.3, 10, 6, 1).at(s * .72, 5.05, -1.02), '#fbf8ee'); C('gloss', ball(.17, 10, 6).at(s * .76, 5.2, -1.24), '#15131a')
        C('gloss', slab([(-.62, .9), (.62, .9), (.95, -1.0), (.35, -.8), (0, -1.15), (-.35, -.8), (-.95, -1.0)], .28, .06).at(0, .14, 0, rx=-PI / 2).at(s * 1.0, 0, -.35), '#e2661c'); C('metal', cyl(.18, .18, .8, 8, .03).at(s * .95, .2, 0), '#c9cdd2', .3)
    for q in (-.3, 0, .3): C('gloss', lathe([(.17, 0), (.13, .5), (0, .8)], 8).at(q * .5, 6.1, .1, rz=-q * 1.6), '#c8402f', .3)
    C('metal', tube([(0, 2.9, 1.9), (0, 2.9, 3.3)], .16, 8), '#d2d5d9', .3)  # key
    for s in (-1, 1): C('metal', tube([(s * (.62 + .5 * math.cos(a)), 2.9 + .62 * math.sin(a), 3.45) for a in np.linspace(0, 2 * PI, 15)[:-1]], .15, 6, True), '#d2d5d9', .4)


def build(L, rd, rng, floor):
    r = np.random.default_rng(77); flour(L, rd, r); trolley(L, rd, r, floor); china(r); chick(); beaker(r)
    for s in L['surfaces']:
        if s['id'] == 'baguette': baguette(rd, s['i0'], s['i1'])
        if s['id'] == 'rulers': rulers(rd, s['i0'], s['i1'])
    tin(48, -8.8, 3.9, 2, r, ('#3f7f8a', '#c8553a')); tin(48, 13.9, 3.9, 2, r, ('#c8553a', '#d9a02c'))
    jar(-112.4, -22.5, '#8a1428', '#b9452f', r, .9); jar(-93.6, -22.5, '#d0851a', '#3f6f8a', r, -.9)
