"""Everything that belongs to a car's road, in any room: toy track, boost arrows, gantry, towers, spills and spring pads.

All of it is placed from the layout JSON, so it always matches the physics.
"""
import math, numpy as np
import geo
from geo import Geo, box, lathe, cyl, ball, tube, sheet

PI = math.pi


def basis(g, o, X, Y, Z):
    g.mapped(); m = np.array([X, Y, Z], float).T; return Geo(g.v @ m.T + np.array(o, float), g.f, g.uv, g.col)


class Road:
    def __init__(self, L):
        self.fr = L['frames']; self.n = len(self.fr); self.hw = L['halfWidth']; self.W = np.array([f['hw'] for f in self.fr]); self.base = np.array([f['base'] or 0. for f in self.fr]); self.ds = L['ds']
        self.P, self.R, self.U, self.T = (np.array([f[k] for f in self.fr]) for k in 'prut')
        self.span = [(i, (i + 1) % self.n) for i in range(self.n)]  # the two frames whose facet covers each step; track() widens these to match its mesh
    def at(self, s, d, h):
        i = s / self.ds; a = int(math.floor(i)); k = i - a; a, b = self.span[a % self.n]; k = ((int(math.floor(i)) - a) % self.n + k) / ((b - a) % self.n); m = lambda A: A[a] * (1 - k) + A[b] * k
        return m(self.P) + m(self.R) * d + m(self.U) * h
    def flat(self, pts, h):
        """Polygon in (sideways, along) laid on the road, facing up when listed clockwise from above as (d right, s forward)."""
        g = Geo([self.at(s, d, h) for d, s in pts], [tuple(range(len(pts)))]); return g


def track(L, rd, tint='#ff6614'):
    """The toy track itself, everywhere the surface is 'track'. It follows the road's width."""
    n = rd.n; add = lambda g, t=tint, m='track', w=1: geo.add('track', m, g, t, w)
    want = np.array([1.45 if f['gap'] or f['loop'] or f['p'][1] - (f['base'] or 0) > 1.1 or abs(f['u'][1]) < .985 else .85 for f in rd.fr]); ker = np.hanning(17); ker /= ker.sum()
    H = np.convolve(np.r_[want[-8:], want, want[:8]], ker, 'valid')
    def prof(h, e=0., hw=rd.hw):
        o, i = hw + .72, hw + .02; b = -.42
        half = [(i, 0), (i + .05, min(.14, h * .4)), (i + .10, h - .12), (i + .22, h), (o - .13, h), (o, h - .13), (o, b + .12), (o - .14, b)]
        half[0] = (hw - .32, 0); half.insert(1, (hw - .06, .05))
        p = [(-d, y) for d, y in half[::-1]] + [(-hw * .5, 0), (0, 0), (hw * .5, 0)] + half + [(hw * .82, b), (hw * .78, b + .16), (-hw * .78, b + .16), (-hw * .82, b)]
        if e: p = [(d + e * np.sign(d) * (abs(d) > hw), y + (e if y > -.2 else -e)) for d, y in p]
        return p
    # one or more unbroken runs between gaps
    gap = [f['gap'] or f['surf'] != 'track' for f in rd.fr];  # household objects interrupt the toy track
    start = next((i for i in range(n) if not gap[i] and gap[i - 1]), 0); runs, cur = [], []
    for j in range(n + (0 if any(gap) else 1)):
        i = (start + j) % n
        if gap[i]:
            if cur: runs.append(cur)
            cur = []
        else: cur.append(i)
    if cur: runs.append(cur)
    joints = [int(s / rd.ds) % n for s in np.arange(14, n * rd.ds - 4, 30.4)]; must = {(i + o) % n for i in joints for o in (0, 1)}  # joints lie in a facet of their own
    for r in runs:
        keep = [r[0]]
        for a, i in enumerate(r[1:-1], 1):
            k = keep[-1]; turn = math.acos(min(1, float(rd.T[i] @ rd.T[k]))); lean = math.acos(min(1, float(rd.U[i] @ rd.U[k])))
            if turn > (.075 if rd.fr[i]['loop'] else .092) or lean > .042 or (i - k) % n >= 8 or abs(H[i] - H[k]) > .2 or abs(rd.W[i] - rd.W[k]) > .12 or i in must: keep.append(i)
        if len(r) > 1: keep.append(r[-1])
        for a, b in zip(keep, keep[1:]):
            for o in range((b - a) % n): rd.span[(a + o) % n] = (a, b)
        m = len(prof(1)); v, f, uv, s = [], [], [], 0
        for i in keep: v += [rd.P[i] + rd.R[i] * d + rd.U[i] * y for d, y in prof(H[i], 0, rd.W[i])]
        for a in range(len(keep) - 1):
            ln = np.linalg.norm(rd.P[keep[a + 1]] - rd.P[keep[a]]); q = prof(H[keep[a]], 0, rd.W[keep[a]]); c = 0
            for k in range(m):
                z = (k + 1) % m; w = math.dist(q[k], q[z]); f.append((a * m + k, a * m + z, a * m + m + z, a * m + m + k)); uv += [(s, c), (s, c + w), (s + ln, c + w), (s + ln, c)]; c += w
            s += ln
        for e, flip in ((0, 0), (len(keep) - 1, 1)):
            # end caps as strips joining top to underside, which stay flat for the thin shell
            ring = [e * m + k for k in range(m)]; top, bot = ring[7:14], ring[21:25][::-1]
            left, right = ring[0:8], ring[13:21]
            for poly in (left + [bot[1], bot[0]], [top[0], top[3], top[6], bot[2], bot[1]], right + [bot[3], bot[2]]):
                f.append(tuple(poly) if flip else tuple(poly[::-1])); uv += [((v[p] @ rd.R[keep[e]]), v[p][1]) for p in poly]
        add(Geo(v, f, np.array(uv, float)))
    for i in joints:  # push-fit joints between track pieces
        s = (i + .5) * rd.ds
        if gap[i] or gap[(i + 1) % n] or gap[i - 1]: continue
        p = prof(H[i], .03, rd.W[i])[:21]; v = [rd.at(s + o, d, y) for o in (-.09, .09) for d, y in p]; m = len(p)
        add(Geo(v, [(k, k + 1, k + 1 + m, k + m) for k in range(m - 1)]), '#6b2a0c')
        q = prof(H[i], .11, rd.W[i]); q = q[:8]; 
        for side in (1, -1):  # little clip over each lip
            w = [rd.at(s + o, d * side, y) for o in (-.8, .8) for d, y in q]; m = len(q); add(Geo(w, [((k, k + 1, k + 1 + m, k + m) if side > 0 else (k + m, k + 1 + m, k + 1, k)) for k in range(m - 1)]), '#8c8fa0')
    for s in np.arange(4, n * rd.ds - 5, 7.0):
        if any(gap[int((s + o) / rd.ds) % n] for o in (-1, 0, 1, 2, 3, 4)): continue
        v, f = [], []
        for a in range(4): v += [rd.at(s + a, -.14, .035), rd.at(s + a, .14, .035)]
        add(Geo(v, [(2 * a, 2 * a + 1, 2 * a + 3, 2 * a + 2) for a in range(3)]), '#ffffff', 'dash')


def track_props(L, rd, rng, gantry=True):
    """Boost arrows, start gantry (unless told not to), block towers under raised track, corner boards and loop frames."""
    A = lambda m, g, t='#ffffff', w=.8: geo.add('props', m, g, t, w); hw = rd.hw
    for p in L['pads']:
        s, d = p['s'], p['d']; v = [rd.at(s + a, d + b, .05) for a in (-3, -1, 1, 3) for b in (-1.75, 1.75)]
        A('gloss', Geo(v, [(2 * a, 2 * a + 1, 2 * a + 3, 2 * a + 2) for a in range(3)]), '#15171c')
        for c in (-2.1, -.3, 1.5):
            for sg in (1, -1):
                q = [(0, c + .95), (1.35 * sg, c - .35), (1.35 * sg, c - 1.05 + .2), (0, c + .35)]; q = q if sg > 0 else q[::-1]
                A('pad', Geo([rd.at(s + y, d + x, .075) for x, y in q], [(3, 2, 1, 0)] ), '#ffffff', .3)
    # chequered start line and gantry
    e = hw - .3; v = [rd.at(o, d, .04) for o in (0, 1.7) for d in (-e, e)]
    A('art_check', Geo(v, [(0, 1, 3, 2)], np.array([(0, 0), (1, 0), (1, 1), (0, 1)], float)))
    if gantry:
        o, r, t = rd.P[2], rd.R[2], rd.T[2]; r = np.array([r[0], 0, r[2]]) / math.hypot(r[0], r[2]); t = np.array([t[0], 0, t[2]]) / math.hypot(t[0], t[2]); up = np.array([0, 1, 0.]); base = np.array([o[0], rd.base[2], o[2]])
        G = lambda m, g, c, w=.8: A(m, basis(g, base, r, up, -t), c, w); W = hw + 2.3
        for sd in (-1, 1):
            G('gloss', box(2.6, .6, 4.4, .2).at(sd * W, 0), '#23252d'); G('gloss', cyl(.55, .5, 11.6, 12).at(sd * W, .5), '#2a63b8'); G('gloss', ball(.75, 12, 7).at(sd * W, 11.9), '#f2b51f')
            G('gloss', cyl(.72, .72, .8, 12, .1).at(sd * W, 7.4), '#f2b51f'); G('gloss', cyl(.72, .72, .8, 12, .1).at(sd * W, 11), '#f2b51f')
        G('gloss', box(W * 2 - .8, 3.9, .7, .18).at(0, 7.6), '#23252d'); G('art_start', sheet(W * 2 - 1.5, 3.4).at(0, 7.85, .37), '#ffffff', 1.4); G('art_start', sheet(W * 2 - 1.5, 3.4).at(0, 7.85, -.37, ry=PI), '#ffffff', 1.4)
    # wooden block towers
    tones = ['#e4c493', '#cf4a35', '#e0b97f', '#e8b13a', '#d8b384', '#3d7fb8', '#e2c08c', '#4c9a66']
    for j, s in enumerate(L['supports']):
        # stay under the lowest edge of a banked or sloping road
        near = [i for i in range(rd.n) if abs(rd.P[i][1] - s['top'] - .5) < 2 and math.hypot(rd.P[i][0] - s['x'], rd.P[i][2] - s['z']) < 3]
        y, h = s['y0'], min(rd.P[i][1] - abs(rd.R[i][1]) * 2.7 for i in near) - .47 - s['y0']
        if h < .35: continue
        k = max(1, round(h / 2.3)); one = h / k
        for i in range(k):
            wood = (i + j) % 2 == 0; A('oak' if wood else 'satin', box(4.5 - rng.random() * .5, one, 3.1, .14, 1).at(s['x'] + rng.uniform(-.15, .15), y, s['z'] + rng.uniform(-.15, .15), ry=s['yaw'] + rng.uniform(-.13, .13)), '#ffffff' if wood else tones[(i * 3 + j) % 8]); y += one
    # corner arrow boards
    for c in L['chevrons']:
        k = min(range(rd.n), key=lambda i: abs(rd.P[i][0] - c['x']) + abs(rd.P[i][2] - c['z']) + abs(rd.P[i][1] - c['y'])); g0 = rd.base[k]; lift = max(0, c['y'] - g0); y = lift + 1.0; Q = lambda m, g, t, w=.9: A(m, g.at(c['x'], g0, c['z'], ry=c['yaw']), t, w)
        Q('gloss', box(3.7, 2.6, .3, 0).at(0, y), '#22242b'); Q('art_chevR' if c['dir'] > 0 else 'art_chevL', sheet(3.4, 2.3).at(0, y + .15, .19), '#ffffff')
        Q('gloss', lathe([(.2, 0), (.2, y + .6)], 6).at(0, 0, -.3), '#8b8f99'); Q('gloss', lathe([(1.1, 0), (1.05, .2), (.8, .3), (0, .34)], 12).at(0, 0, -.3), '#22242b')
    # frame that carries the loop
    for j in range(0, len(L['braces']) - 1, 2):
        b = L['braces'][j:j + 2]; p, q = (np.array([k['x'], k['y0'], k['z']]) for k in b); h = b[0]['h'] + .4
        for k in (p, q):
            A('gloss', cyl(2.5, 2.2, .7, 18).at(*k), '#23252d'); A('gloss', cyl(.95, .85, h, 14).at(*k), '#2a63b8')
            for y in (5, 11, 17): A('gloss', cyl(1.15, 1.15, .7, 12, .1).at(k[0], k[1] + y, k[2]), '#f2b51f')
            A('gloss', ball(1.35, 12, 7).at(k[0], k[1] + h - .9, k[2]), '#f2b51f')
        A('gloss', tube([p + (0, h, 0), q + (0, h, 0)], .7, 8), '#2a63b8')
        mid = (p + q) / 2; li = [i for i, f in enumerate(L['frames']) if f['loop'] and math.hypot(rd.P[i][0] - mid[0], rd.P[i][2] - mid[2]) < 30]; tp = max(li, key=lambda i: rd.P[i][1]); c = rd.P[tp]
        A('gloss', box(3, p[1] + h - c[1] - .35, 5, .15, 1).at(c[0], c[1] + .4, c[2]), '#23252d')


def decal(rd, s0, d0, rows, h):
    """Disc-like shape lying on the road. rows: per ring from the middle out, a list of (d, s, height) offsets; the first row is one point."""
    v = [rd.at(s0 + rows[0][0][1], d0 + rows[0][0][0], h + rows[0][0][2])]; f = []; n = len(rows[1])
    for r in rows[1:]: v += [rd.at(s0 + s, d0 + d, h + y) for d, s, y in r]
    for k in range(n):
        a, b = 1 + k, 1 + (k + 1) % n; f.append((0, a, b))
        for r in range(len(rows) - 2): f.append((a + r * n, a + (r + 1) * n, b + (r + 1) * n, b + r * n))
    g = Geo(v, f); p = g.v[list(g.f[0])]
    if np.cross(p[1] - p[0], p[2] - p[0]) @ rd.U[int(s0 / rd.ds) % rd.n] < 0: g = Geo(v, [x[::-1] for x in f])
    return g


SPILL = {'flour': ('matte', '#fbf6ea', .05), 'milk': ('gloss', '#fdfbf4', .07), 'butter': ('satin', '#f6d465', .16), 'ice': ('gloss', '#dfeef4', .10), 'honey': ('gloss', '#c9740f', .22), 'crumbs': ('peel', '#c08a4c', .02)}


def heap(rd, p, rng, A):
    """Loose flour: low soft drifts that sink into the road along a ragged edge, then clods and dust that thin out over the next few centimetres."""
    k, ph = rng.normal(0, 1, (10, 2)) * np.r_[[1.5] * 5, [3.4] * 5][:, None], rng.uniform(0, 6.3, 10); lump = lambda s, d: float((np.sin(k @ (s, d) + ph) * np.r_[[.3] * 5, [.13] * 5]).sum())
    def high(s, d):
        q = max(0, min(1, (math.hypot(s / (p['len'] / 2), d / p['w']) - .4) / .7)); return (1 - q * q * (3 - 2 * q)) * (.19 + .13 * lump(s, d)) - .05
    us, vs = np.linspace(-.56, .56, max(12, int(p['len'] * 1.5))) * p['len'], np.linspace(-1.1, 1.1, max(9, int(p['w'] * 4))) * p['w']; H = np.array([[high(u, v) for v in vs] for u in us]); H = np.where(H < 0, np.maximum(H * 5, -.3), H); idx, V, F = {}, [], []
    def vert(i, j):
        if (i, j) not in idx: idx[i, j] = len(V); V.append(rd.at(p['s'] + us[i], p['d'] + vs[j], H[i, j] + .005))
        return idx[i, j]
    for i in range(len(us) - 1):
        for j in range(len(vs) - 1):
            if H[i:i + 2, j:j + 2].max() > .0: F.append((vert(i, j), vert(i, j + 1), vert(i + 1, j + 1), vert(i + 1, j)))
    g = Geo(V, F); a = g.v[list(g.f[len(F) // 2])]; A(g if np.cross(a[1] - a[0], a[2] - a[0]) @ rd.U[int(p['s'] / rd.ds) % rd.n] > 0 else Geo(V, [f[::-1] for f in F]), 1)
    for i in range(60):
        a, q = rng.uniform(0, 2 * PI), .8 + abs(rng.normal(0, .3)); s, d = math.sin(a) * p['len'] / 2 * q, math.cos(a) * p['w'] * q; r = rng.uniform(.03, .1) * (2 if i % 12 == 0 else 1)
        if abs(p['d'] + d) < rd.W[int((p['s'] + s) / rd.ds) % rd.n] - .2: A(lathe([(r, 0), (0, r * .7)], 5).at(*rd.at(p['s'] + s, p['d'] + d, .012), ry=a * 9), .2)


def spills(L, rd, rng, page='props'):
    """Whatever has been dropped on the road, one ragged patch each with drops or grains round it. Position and size match the physics."""
    A = lambda m, g, t, w=.9: geo.add(page, m, g, t, w)
    for p in L['patches']:
        mat, col, thick = SPILL[p['kind']]; ph = rng.uniform(0, 6, 6); n = 40; wob = .10 if p['kind'] in ('honey', 'butter', 'milk') else .2
        def edge(a): return 1 + wob * (.5 * math.sin(2 * a + ph[0]) + .4 * math.sin(3 * a + ph[1]) + .35 * math.sin(5 * a + ph[2]) + .3 * math.sin(9 * a + ph[3])) - wob * .6
        ang = [k / n * 2 * PI for k in range(n)]; super_ = lambda a: (abs(math.cos(a)) ** 2.4 + abs(math.sin(a)) ** 2.4) ** (-1 / 2.4)
        ring = lambda q, y: [(math.cos(a) * super_(a) * p['w'] * edge(a) * q, math.sin(a) * super_(a) * p['len'] / 2 * edge(a) * q, y) for a in ang]
        if p['kind'] == 'flour': heap(rd, p, rng, lambda g, w: A(mat, g, col, w)); continue
        if p['kind'] != 'crumbs': A(mat, decal(rd, p['s'], p['d'], [[(0, 0, thick)], ring(.45, thick), ring(.8, thick * .9), ring(.96, thick * .55), ring(1, 0)], .02), col)
        count = {'crumbs': 60, 'milk': 12, 'honey': 6, 'butter': 5, 'ice': 5}[p['kind']]
        for _ in range(count):
            a = rng.uniform(0, 2 * PI); q = rng.uniform(.95, 1.35) if p['kind'] != 'crumbs' else math.sqrt(rng.random()); d, s = math.cos(a) * super_(a) * p['w'] * q, math.sin(a) * super_(a) * p['len'] / 2 * q
            if abs(p['d'] + d) > rd.W[int((p['s'] + s) / rd.ds) % rd.n] - .2: continue
            r = {'crumbs': rng.uniform(.12, .34), 'milk': rng.uniform(.1, .5), 'honey': rng.uniform(.15, .5), 'butter': rng.uniform(.12, .3), 'ice': rng.uniform(.1, .3)}[p['kind']]
            c = rd.at(p['s'] + s, p['d'] + d, .02); A(mat, lathe([(r, 0), (r * .8, r * (.9 if p['kind'] == 'crumbs' else .35)), (0, r * (1.1 if p['kind'] == 'crumbs' else .42))], 5 if p['kind'] == 'crumbs' else 10).at(*c, ry=rng.uniform(0, 6)), col, .3)


def springs(L, rd, page='props'):
    """Spring pads: a sprung toy ramp with glowing arrows. Position and size match the physics."""
    A = lambda m, g, t, w=.9: geo.add(page, m, g, t, w); GREEN, DARK = '#1d8f5a', '#23252d'
    for h in L['hops']:
        s, d, w = h['s'], h['d'], h['w']; top = lambda a: .16 + (a + 2.6) / 5.2 * .85; X, Y, Z = (np.array(v) for v in (rd.R[int(s / rd.ds) % rd.n], rd.U[int(s / rd.ds) % rd.n], rd.T[int(s / rd.ds) % rd.n]))
        p0, p1 = rd.at(s - 2.6, d, 0), rd.at(s + 2.6, d, 0); at = lambda a, b, y: p0 + (p1 - p0) * (a + 2.6) / 5.2 + X * b + Y * y  # flat, however the road bends below
        def plate(e, lo, hi, c, m='gloss'):
            """Slab over the whole pad, e in from its edge; lo and hi give the height at each distance along it."""
            q = [[at(a, b, f(a)) for a, b in ((-2.6 + e, -w + e), (2.6 - e, -w + e), (2.6 - e, w - e), (-2.6 + e, w - e))] for f in (lo, hi)]; g = Geo(q[0] + q[1], [(4, 5, 6, 7)] + [(i, (i + 1) % 4, 4 + (i + 1) % 4, 4 + i) for i in range(4)]); p = g.v[[4, 5, 6]]
            A(m, g if np.cross(p[1] - p[0], p[2] - p[0]) @ Y > 0 else Geo(g.v, [f[::-1] for f in g.f]), c)
        plate(0, lambda a: 0, lambda a: .07, DARK); plate(0, lambda a: top(a) - .13, top, GREEN); plate(.3, top, lambda a: top(a) + .03, DARK)
        for b in (-w + .5, w - .5):  # the coils that throw the car, under the high end
            o, hi = at(2.0, b, .07), top(2.0) - .2; A('metal', tube([o + X * .33 * math.cos(t) + Z * .33 * math.sin(t) + Y * (hi * t / 22) for t in np.linspace(0, 22, 26)], .07, 4), '#d5d8dd', .4)
        for c in (-1.5, 0, 1.5):
            for sg in (1, -1):
                q = [(0, c + .8), (w * .55 * sg, c - .2), (w * .55 * sg, c - .75), (0, c + .25)]; q = q if sg > 0 else q[::-1]
                A('pad', Geo([at(y, x, top(y) + .06) for x, y in q], [(3, 2, 1, 0)]), '#ffffff', .3)
