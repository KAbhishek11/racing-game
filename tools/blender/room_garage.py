"""Dad's garage late on a sunny afternoon: 1 unit is 1.6 cm here, so a bench, a bicycle and a car tyre fit round the course.
Course and solids live in src/races/garage.ts (PROPS names every one of them); keep positions in step. The things themselves are in room_garage_props.py."""
import json, math, os, numpy as np
import geo, room_garage_props as G
from road import Road, basis, track_props, springs, decal
from geo import Geo, box, cushion, lathe, cyl, ball, tube, slab, sheet, join, lin
from room_dining import quad, frame, run, flip, grad, mix, splat
from room_kitchen import soft, rod, rect, strip, ring

PI, K = math.pi, .625   # K: from centimetres to this room's units
X, Z, TIE, RIDGE, SILL = 190, 150, 150, 214, 78   # walls, underside of the tie beams, top of the roof, top of the brickwork
DZ, DH = 96, 138   # half the width of the big door, and its height
PANO = (0, 24, 20)
MATS = {'concrete': ('concrete', 58, .62, 0, .6), 'blocks': ('blocks', 56.25, .72, 0, .9), 'plank': ('oak', 84, .66, 0, .8), 'clad': ('oak', 96, .8, 0, .7), 'beam': ('oak', 70, .82, 0, .6), 'ply': ('oak', 60, .62, 0, .45), 'zinc': ('tin', 34, .42, .55, .2), 'cotton': ('linen', 26, 1, 0, .8), 'strip': ('oak', 40, .3, 0, .3),
        'chrome': (None, 30, .14, 1, 0), 'jar': (None, 30, .07, 0, 0), 'oil': (None, 30, .04, 0, 0), 'water': (None, 30, .04, 0, 0), 'steel': ('tin', 34, .3, .9, .2)}
ART = {'art_garpeg': '#8f6640', 'art_gardial': '#efc878', 'art_garfort': '#bf9868', 'art_garfort2': '#bf9868', 'art_garlabels': '#c4a075', 'art_garcal': '#d9d3bd', 'art_garposter': '#c9803f', 'art_garramp': '#bd8f60', 'art_garsoil': '#4f6b3a', 'art_garstick': '#c8a24a'}
SUN, SKY = {'color': [1, .74, .46], 'strength': 46.0}, {'color': [.94, .96, 1], 'radiance': 12.0}
AMBIENT = .16
FLOOR_TINT, WALL, BOARD, BEAM = '#c6c6c3', '#e8eae4', '#b9c2cc', '#a6adb6'
SWIN = (18, 78, 56, 104)   # the window in the south wall that only sees sky: x from, to, y from, to


def data():
    f = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '.cache', 'layout', 'garage.json'); return json.load(open(f)) if os.path.exists(f) else None
def lap_views(stops):
    """Cameras where the chase camera would be."""
    L = data()
    if not L: return []
    rd = Road(L); at = lambda s, h: tuple(float(x) for x in rd.at(s % (rd.n * rd.ds), .4, 0) + (0, h, 0)); return [(at(s - 8.5, 4.6), at(s + 8, 1.2), 62) for s in stops]
VIEWS = lap_views((4, 60, 150, 225, 345, 430, 508, 545, 600, 672, 735, 800, 850, 905, 965, 1130, 1210, 1330)) + [((-150, 70, 120), (40, 10, -60), 78), ((150, 80, 110), (-60, 20, -90), 78), ((-20, 60, -80), (60, 30, 150), 80), ((-60, 30, 40), (190, 70, -10), 74), ((40, 40, 20), (-190, 50, -30), 74), ((-40, 60, -60), (-50, 62, -150), 70)]


def lamps(L):
    x0, x1, y0, y1 = SWIN
    return [dict(type='area', pos=((x0 + x1) / 2, (y0 + y1) / 2, Z - 1), size=(x1 - x0, y1 - y0), dir=(0, -.15, -1), color=[.78, .89, 1], radiance=17), dict(type='point', pos=(-60, 116.4, 6), size=3, dir=(0, -1, 0), color='#ffe3c2', radiance=105), dict(type='point', pos=(78, 116.4, 6), size=3, dir=(0, -1, 0), color='#ffe3c2', radiance=105),
            dict(type='area', pos=(-55, 120, -128), size=(66, 5), dir=(0, -1, .1), color='#fff1de', radiance=22), dict(type='point', pos=(-104, 57, -128), size=1.6, dir=(0, -1, 0), color='#ffbf7c', radiance=70)]


T = lambda m, g, t='#ffffff', w=1.4: geo.add('track', m, g, t, w)
P = lambda m, g, t='#ffffff', w=1.0: geo.add('props', m, g, t, w)
R = lambda m, g, t='#ffffff', w=.7: geo.add('room', m, g, t, w)
def put(x, y, z, ry=0., s=K, **k): return lambda g: g.at(0, 0, 0, s=s, **k).at(x, y, z, ry=ry)
def solid(L, x, z): return min(L['solids'], key=lambda c: abs((c['x'] if 'x' in c else (c['min'][0] + c['max'][0]) / 2) - x) + abs((c['z'] if 'z' in c else (c['min'][2] + c['max'][2]) / 2) - z))


# ---------------------------------------------------------------- the floor
STAINS = [  # x, z, radius, colour, how strong, stretch along x, turn
    (-60, 52, 15, '#3a332c', .55, 1.5, .4), (-4, -1, 14, '#2a2521', .75, 1.5, .3), (110, -40, 9, '#4a3d30', .4, 1, 0), (150, 100, 20, '#5a5148', .35, 1.3, .8), (-150, -60, 13, '#4a4238', .4, 1, 0), (40, 116, 11, '#6b5a48', .35, 1.8, 0), (22, 56, 13, '#4f4a45', .42, 1.2, .5), (-100, 14, 9, '#46382a', .45, 1.2, 2), (60, 8, 12, '#4a4038', .30, 2, .1), (142, 12, 10, '#6a5434', .35, 1, 0), (-160, 92, 14, '#5d5449', .3, 1.4, .6), (100, 100, 8, '#3a332c', .5, 1.2, 1)]


def ground(L, rd, rng):
    """One slab, finely meshed only where something has soaked in, so that each stain has a real edge. Joints are sawn grooves filled with bitumen."""
    from mathutils.geometry import delaunay_2d_cdt
    from mathutils import Vector
    pts, cols, n = [], [], 16; ph = rng.uniform(0, 6.3, (6, 2)); k = rng.normal(0, .022, (6, 2)); base = lin(FLOOR_TINT); mid = np.array([p for p in rd.P if p[1] < .3])
    def tone(x, z):
        t = 1 + .035 * sum(math.sin(a * x + b * z + p) for (a, b), (p, _) in zip(k, ph)); edge = max(0, 1 - min(X - abs(x), Z - abs(z)) / 26); t *= 1 - .22 * edge ** 1.5   # dust gathers along the walls
        d = np.min(np.hypot(mid[:, 0] - x, mid[:, 2] - z)); return base * t * (1.05 if d < 7 else 1.05 - .09 * min(1, (d - 7) / 8))   # and the road is the part that gets swept
    done = []
    for x, z, r, c, a, sx, turn in STAINS:
        w = rng.uniform(0, 6.3, 4); ct, st = math.cos(turn), math.sin(turn); dark = lin(c)
        for q, f in ((0, 1), (.4, .97), (.72, .8), (.88, .78), (.95, .8), (1.03, .14), (1.35, 0)):
            for j in range(1 if q == 0 else n * 2):
                b = j / (n * 2) * 2 * PI; e = 1 + .16 * math.sin(2 * b + w[0]) + .11 * math.sin(3 * b + w[1]) + .07 * math.sin(5 * b + w[2]) + .05 * math.sin(9 * b + w[3]); u, v = math.cos(b) * r * q * e * sx, math.sin(b) * r * q * e; px, pz = x + u * ct - v * st, z + u * st + v * ct
                if abs(px) < X and abs(pz) < Z: pts.append((px, pz)); m = a * f * rng.uniform(.93, 1.07); cols.append(tone(px, pz) * (1 - m) + dark * m)
        done.append((x, z, r, sx, ct, st))
    for x in np.linspace(-X, X, 39):
        for z in np.linspace(-Z, Z, 31):
            if all(math.hypot(((x - a) * ct + (z - b) * st) / sx, -(x - a) * st + (z - b) * ct) > r * 1.5 for a, b, r, sx, ct, st in done): j = 0 if abs(x) > X - 1 or abs(z) > Z - 1 else 2; px, pz = x + rng.uniform(-j, j), z + rng.uniform(-j, j); pts.append((px, pz)); cols.append(tone(px, pz))
    v, _, f, orig, *_ = delaunay_2d_cdt([Vector(p) for p in pts], [], [], 0, 1e-4); c = np.array([cols[o[0]] if o else base for o in orig]); V = [(p.x, 0, p.y) for p in v]; F = []
    for t in f: a, b, d = (np.array(V[i]) for i in t); F.append(tuple(t) if np.cross(b - a, d - a)[1] > 0 else tuple(t[::-1]))
    T('concrete', Geo(V, F), c, 1.5)
    for x in (-95, 0, 95): T('matte', rect(x - .32, x + .32, -Z, Z, .012), '#39342f', .4)
    for z in (-50, 50): T('matte', rect(-X, X, z - .32, z + .32, .012), '#39342f', .4)
    # A corner by the door has broken off: branching cracks, thin at the ends
    def crack(p, w0, w1):
        p = np.array(p, float); t = np.gradient(p, axis=0); m = np.c_[-t[:, 1], t[:, 0]] / np.linalg.norm(t, axis=1)[:, None]; w = np.linspace(w0, w1, len(p))[:, None]; v = np.concatenate([p + m * w, p - m * w]); n = len(p); g = Geo([(a, .02, b) for a, b in v], [(i, i + 1, n + i + 1, n + i) for i in range(n - 1)]); q = g.v[list(g.f[0])]
        T('matte', g if np.cross(q[1] - q[0], q[2] - q[0])[1] > 0 else Geo(g.v, [x[::-1] for x in g.f]), '#2f2a26', .4)
    def jag(a, b, n, s): a, b = np.array(a, float), np.array(b, float); d = (b - a) / np.linalg.norm(b - a); o = np.array([-d[1], d[0]]); q = [a + (b - a) * i / n + o * (rng.uniform(-s, s) if 0 < i < n else 0) for i in range(n + 1)]; return q
    main = jag((190, 62), (128, 118), 16, 2.6) + jag((128, 118), (118, 150), 7, 2)[1:]; crack(main, .5, .32); crack(jag(main[6], (140, 60), 9, 1.8), .3, .05); crack(jag(main[11], (172, 128), 10, 1.8), .32, .06); crack(jag(main[13], (96, 122), 8, 1.5), .26, .04); crack(jag((-95, -50), (-140, -20), 11, 2), .24, .04); crack(jag((0, 50), (30, 24), 8, 1.2), .2, .04)
    for x, z, s in ((150, 92, 1.5), (147, 95, 1), (153, 88.5, .8), (163, 87, 1.1)): T('concrete', lathe([(s, 0), (s * .7, .35 * s), (0, .4 * s)], 6).at(x, 0, z, ry=x), '#9a948a', .3)
    # Drips of every colour the shelf has seen, sawdust under the bench
    for _ in range(38):
        x, z = rng.uniform(-176, 176), rng.uniform(-84, 142); r = rng.uniform(.15, .7) ** 1.3; T('satin', splat(r, .02, int(rng.integers(999)), .3, 8).at(x, .005, z), G.pick(rng, ['#e9e4d6', '#3f6f8a', '#b5502f', '#d8b02c', '#5f7f5a', '#e9e4d6', '#7a3a2a']), .15)


def lines(L, rd, rng):
    """The road on the concrete: a line painted by hand down each side, worn through here and there, short kerb blocks in the tight bends, chalk arrows down the middle."""
    n = rd.n; f = rd.fr; bend = np.array([math.acos(min(1, float(rd.T[i] @ rd.T[(i + 6) % n]))) / 6 for i in range(n)]); on = [f[i]['surf'] == 'stone' and not f[i]['gap'] and rd.P[i][1] < .09 for i in range(n)]
    for side in (-1, 1):
        ph = rng.uniform(0, 6, 3); i = 0
        while i < n:
            m = int(rng.integers(16, 44)); r = []
            for k in range(m + 1):
                if i + k <= n and on[(i + k) % n]: r.append(i + k)
                else: break
            if len(r) > 2:
                v = []
                for a, k in enumerate(r): s = k * rd.ds; w = (.33 + .035 * math.sin(s * .37 + ph[0]) + .02 * math.sin(s * .83 + ph[1])) * min(1, .55 + .45 * min(a, len(r) - 1 - a)); o = side * (rd.W[k % n] - .35) + .05 * math.sin(s * .11 + ph[2]); v += [rd.at(s, o - w, .0), rd.at(s, o + w, .0)]
                g = Geo(v, [(2 * a, 2 * a + 1, 2 * a + 3, 2 * a + 2) for a in range(len(r) - 1)]); g.v[:, 1] += np.where(g.v[:, 1] < .06, .035 - g.v[:, 1], .02); T('satin', g, '#f4efe0', 1)
            i += max(1, len(r) - 1) + int(rng.integers(0, 3)) * (len(r) > 2)
    for a0, a1, c, h in ((362, first(L, 'launch') - 2, '#e9dcae', .03), (first(L, 'chest') + 3, first(L, 'cardboard') - 2, '#f0c23a', .05)):   # masking tape on the bench, yellow tape on the chest
        for side in (-1, 1):
            i = a0
            while i < a1 - 4: e = min(a1, i + int(rng.integers(22, 40))); w = rng.uniform(-.1, .1); T('satin', strip(rd, i * rd.ds, e * rd.ds, lambda s: sorted((side * (rd.W[int(s / rd.ds) % n] - .15 + w), side * (rd.W[int(s / rd.ds) % n] - 1.0 + w)))[0], lambda s: sorted((side * (rd.W[int(s / rd.ds) % n] - .15 + w), side * (rd.W[int(s / rd.ds) % n] - 1.0 + w)))[1], h, 2.5), c, .7); i = e + (1 if rng.random() < .4 else 0)
    for i in range(0, n, 3):  # red blocks between the white where the road turns hard
        s = i * rd.ds
        if (i // 3) % 2 and all(on[(i + o) % n] for o in range(4)) and bend[i] > .03:
            for sd in (-1, 1): w = rd.W[i]; a, b = sorted((sd * (w - .02), sd * (w + .62))); g = strip(rd, s, s + 2.9, a, b, 0, 1.5); g.v[:, 1] = .035; T('satin', g, '#c23a24', .8)
    for s in np.arange(12, n * rd.ds - 6, 24):
        if all(on[int(s + o) % n] for o in range(-1, 7)):
            for sg in (1, -1): q = [(0, 3.6), (1.9 * sg, 1.2), (1.9 * sg, .5), (0, 2.9)]; q = q if sg > 0 else q[::-1]; g = Geo([rd.at(s + y, x, 0) for x, y in q], [(3, 2, 1, 0)]); g.v[:, 1] = .035; T('matte', g, '#f0d487', .5)


def section(rd, i0, i1, prof, step=2, cap=True):
    """Solid swept along the frames. prof(i) lists (sideways, height above the road) round it, clockwise seen from behind."""
    idx = list(range(i0, i1, step)) + [i1]; m = len(prof(i0)); v = [rd.P[i % rd.n] + rd.R[i % rd.n] * d + rd.U[i % rd.n] * h for i in idx for d, h in prof(i)]; f = []
    for a in range(len(idx) - 1): f += [(a * m + k, a * m + (k + 1) % m, a * m + m + (k + 1) % m, a * m + m + k) for k in range(m)]
    if cap: f += [tuple(range(m))[::-1], tuple((len(idx) - 1) * m + k for k in range(m))]
    return Geo(v, f)


# ---------------------------------------------------------------- what the bikes ride on besides concrete
def course(L, rd, rng):
    S = {s['id']: (s['i0'], s['i1']) for s in L['surfaces']}; slabp = lambda w, th, r=.12: lambda i: [(-w, -th + r), (-w, -.02 - r), (-w + r, -.02), (w - r, -.02), (w, -.02 - r), (w, -th + r), (w - r, -th), (-w + r, -th)]
    # Scaffold board up to the bench, with battens nailed along its edges and foot rungs under the paint
    a, b = S['plank']; b -= 3; T('plank', section(rd, a - 7, b, slabp(6.5, 1.5), 4), '#dcd8d0', 1.8)   # ends just past the edge of the bench
    for sd in (-1, 1):
        T('plank', section(rd, a - 1, b - 1, lambda i, sd=sd: [(sd * 6.05 - .42, -.05), (sd * 6.05 - .42, .85), (sd * 6.05 - .3, .97), (sd * 6.05 + .3, .97), (sd * 6.05 + .42, .85), (sd * 6.05 + .42, -.05)], 6), '#c9c5bd', .7)
        for i in range(a + 6, b - 4, 22): T('metal', cyl(.22, .2, .06, 8, .01).at(0, 0, 0, rx=.29).at(*rd.at(i * rd.ds, sd * 6.05, .97)), '#8e9094', .1)
        T('steel', section(rd, a - 7, a - 4, lambda i, sd=sd: [(-6.55, -.4), (-6.55, .02), (6.55, .02), (6.55, -.4)], 3), '#d5d5d2', .5) if sd > 0 else None
    for s in range(a + 12, b - 4, 13): T('satin', strip(rd, s * rd.ds, s * rd.ds + 1.0, -5.5, 5.5, .0, 1), '#d8a92e', .4)
    # trestle under the board: two horses made of blocks, off the floor all the way up
    for i in (a + 58, a + 100):
        p = rd.P[i]; h = p[1] - 1.9; P('beam', box(17, 3, 5, .3, 1).at(p[0], h - 2.7, p[2]), '#d2cdc4', .6)
        for sx in (-1, 1):
            for sz in (-1, 1): P('beam', tube([(p[0] + sx * 9.6, 0, p[2] + sz * 6.4), (p[0] + sx * 6.4, h - 1.4, p[2] + sz * 1.6)], 1.25, 4), '#d2cdc4', .5)
            P('beam', box(1.4, 2.4, 9 if h > 20 else 7, .2, 1).at(p[0] + sx * 8.2, h * .4, p[2]), '#c9c5bd', .4)
    # Kicker at the bench's end: a sheet of ply bent over ribs, closed at the sides, battens along its edges. The yellow lip belongs to the game (src/launch.ts)
    lip, land = [i for i in range(rd.n) if rd.fr[i]['gap'] != rd.fr[(i + 1) % rd.n]['gap']][:2]; land += 1; i0, w = S['launch'][0], 6.3
    top = [(rd.P[i][0], rd.P[i][1] - .02) for i in range(i0, lip, 2)] + [(rd.P[lip][0], rd.P[lip][1] - .02)]; v = [(x, y, -122 + s * w) for s in (-1, 1) for x, y in top + [(top[-1][0], 39.99), (top[0][0], 39.99)]]; m = len(top) + 2
    g = Geo(v, [tuple(range(m)), tuple(range(m, 2 * m))[::-1]] + [(k, m + k, m + (k + 1) % m, (k + 1) % m) for k in range(m)]); q = g.v[list(g.f[4])]; g = g if np.cross(q[1] - q[0], q[2] - q[0])[1] > 0 else Geo(v, [x[::-1] for x in g.f]); T('ply', g, '#f0d6ae', 1.4)
    rail = lambda sd: lambda i: [(sd * 6 - .3, -.05), (sd * 6 - .3, .6), (sd * 6 + .3, .6), (sd * 6 + .3, -.05)]
    for sd in (-1, 1): T('plank', section(rd, i0 + 4, lip, rail(sd), 3), '#c9c5bd', .6)
    # Landing: a long scaffold board from the top of the parts cabinet down on to the chest, on timbers cut to its slope
    e = S['slide'][1]; T('plank', section(rd, land, e + 1, slabp(6.5, 1.3), 4), '#dcd8d0', 2)
    for sd in (-1, 1): T('plank', section(rd, land, e - 3, rail(sd), 6), '#c9c5bd', .7); [T('metal', cyl(.2, .18, .06, 8, .01).at(*rd.at(i * rd.ds, sd * 6, .6)), '#8e9094', .1) for i in range(land + 4, e - 4, 14)]
    for i in range(land + 9, e - 4, 13): T('satin', strip(rd, i * rd.ds, i * rd.ds + 1.0, -5.5, 5.5, .0, 1), '#d8a92e', .4)
    near = lambda x: min(range(land, e), key=lambda i: abs(rd.P[i][0] - x))
    for x, foot in ((60, 30), (75.5, 30), (97, 22.05)):
        for d in (-4, 4):
            q = [rd.P[near(x + o)] for o in (-1.8, 1.8)]; h = [p[1] - 1.32 for p in q]; b_ = box(3.6, 1, 4.2, 0).at(x, 0, -122 + d); b_.v[:, 1] = np.where(b_.v[:, 1] < .5, foot, np.where(b_.v[:, 0] < x, h[0], h[1])); P('beam', b_, '#d2cdc4', .5)
    # Cardboard from the chest down: a flattened box, its long sides folded up, arrows drawn by a child
    a, b = S['cardboard']; e = b + 8; T('card', section(rd, a - 5, e, lambda i: [(-6.7, -.35), (-6.75, 1.5 if a < i < b + 2 else .02), (-6.35, 1.5 if a < i < b + 2 else .02), (-6.2, .0), (-5.7, -.02), (5.7, -.02), (6.2, 0), (6.35, 1.5 if a < i < b + 2 else .02), (6.75, 1.5 if a < i < b + 2 else .02), (6.7, -.35)], 3), '#e3cba4', 1.6)
    st = list(range(a + 2, b + 6, 4)) + [b + 7]; v = [rd.at(s * rd.ds, d, -.012) for s in st for d in (-5.5, 5.5)]; uv = lambda k, d: (d, (len(st) - 1 - k) / (len(st) - 1) if False else k / (len(st) - 1)); g = Geo(v, [(2 * k, 2 * k + 1, 2 * k + 3, 2 * k + 2) for k in range(len(st) - 1)], np.array([c for k in range(len(st) - 1) for c in (uv(k, 0), uv(k, 1), uv(k + 1, 1), uv(k + 1, 0))])); T('art_garramp', g, '#ffffff', 1.8)
    T('satin', strip(rd, (a - 6) * rd.ds, (a + 1.5) * rd.ds, -5.9, 5.9, .03, 1.5), '#8f969b', .6); T('satin', strip(rd, (e - 3) * rd.ds, (e + 1.6) * rd.ds, -6.4, 6.4, .03, 1.5), '#8f969b', .6)   # duct tape at both ends
    for z, s in ((-79, 13), (-64, 12), (-49, 12)): h = min(rd.P[i][1] for i in range(a, b) if abs(rd.P[i][2] - z) < 6.6) - .75; P('card', box(s, h, 11, .25, 1).at(144, 0, z, ry=.05), '#c9ad84', .5)
    # Kicker and landing on the floor: scaffold ends on bricks, the landing nearly flat and long
    lip, land = [i for i in range(rd.n) if rd.fr[i]['gap'] != rd.fr[(i + 1) % rd.n]['gap']][2:]; land += 1
    for a, b, piles in ((S['kicker'][0] - 3, lip, (lip - 3,)), (land, S['landing'][1] + 3, (land + 3, land + 17))):
        T('plank', section(rd, a, b, slabp(6.3, .95, .1), 3), '#d6d2ca', 1.7)
        for sd in (-1, 1): T('plank', section(rd, a + (4 if b == lip else 0), b - (0 if b == lip else 4), lambda i, sd=sd: [(sd * 6 - .28, -.05), (sd * 6 - .28, .55), (sd * 6 + .28, .55), (sd * 6 + .28, -.05)], 6), '#bcb8b0', .5)
        for i in piles:
            y = min(rd.P[i + o][1] for o in (-2, 0, 2)) - 1.0; n = max(1, round(y / 1.55))
            for j in range(n):
                for sd in (-1, 1): P('peel', box(5.2, y / n - .04, 9.4, .18, 1).at(rd.P[i][0] + (0 if j % 2 else .3), j * y / n, 32 + sd * 3.3 if j % 2 else 32 + sd * 3.0, ry=rng.uniform(-.05, .05) + sd * .02), ['#a5563c', '#b0654a', '#99503a'][int(rng.integers(3))], .5)
    sheets(L, rd, rng, S['whoops']); halftyre(L, rd, rng, S['tyre'])


def sheets(L, rd, rng, span):
    """Four folded dust sheets, each a hump: cloth over the road's own line, layers showing where the folds end at the sides."""
    a, b = span; W = 7.4; high = max(rd.P[i][1] for i in range(a, b)) - .03; tint = ['#e4dcc8', '#8ea3a6', '#ddd3bb', '#b98a5e']; s_at = lambda x: np.interp(-x, -rd.P[a - 6:b + 6, 0], np.arange(a - 6, b + 6)) * rd.ds
    for k in range(4):
        x0, x1 = 36 - 20 * k, 16 - 20 * k; ph = rng.uniform(0, 6.3, 5); U = np.linspace(.015, .985, 15); D = [-1.10, -1.075, -1.04, -.99, -.9, -.76, -.5, 0, .5, .76, .9, .99, 1.04, 1.075, 1.10]
        for layer, (grow, sink) in enumerate(((0, 0), (.55, .32), (1.0, .62))):
            v, col = [], []; c = lin(tint[k]) * (1 - .10 * layer)
            for u in U:
                x = x0 + (x1 - x0) * u; h = high * (.5 - .5 * math.cos(u * 2 * PI))
                for d in D:
                    q = abs(d); side = max(0, q - .9) / .2; edge = 1 if q < .9 else max(0, 1 - side ** 1.6); sag = .10 * max(0, q - .76) * math.sin(x * .9 + ph[0]) + .05 * math.sin(x * 2.1 + d * 3 + ph[1]) * (q > .76); y = max(0, h * edge + sag * (h > .3)) + .03 - sink * min(1, h); z = 76 + d * W + (np.sign(d) * grow if q > .8 else 0) + (.22 * math.sin(x * .8 + ph[2]) if q > .95 else 0)
                    v.append((x + (.25 * math.sin(d * 5 + ph[3]) if u < .03 or u > .97 else 0), max(.02, y), z)); col.append(c * (1 + .03 * math.sin(d * 9 + ph[4])))
            m = len(D); g = Geo(v, [(i * m + j, i * m + j + 1, i * m + m + j + 1, i * m + m + j) for i in range(len(U) - 1) for j in range(m - 1)]); q = g.v[list(g.f[m * 6 + 6])]
            if np.cross(q[1] - q[0], q[2] - q[0])[1] < 0: g = Geo(v, [f[::-1] for f in g.f])
            if layer: g = Geo(g.v, [f for f in g.f if abs(g.v[list(f), 2].mean() - 76) > W * .8])
            T('cotton', g, np.array(col), 1.3 if not layer else .5)
        for _ in range(7):   # old paint on them
            x, d = rng.uniform(x1 + 3, x0 - 3), rng.uniform(-5, 5); s = float(s_at(x)); T('satin', decal(rd, s, d, [[(0, 0, 0)], [(math.cos(t) * r * (1 + .16 * math.sin(3 * t + d)), math.sin(t) * r * (1 + .12 * math.cos(2 * t + x)), 0) for r in (rng.uniform(.2, .75),) for t in np.linspace(0, 2 * PI, 17)[:-1]]], .06), G.pick(rng, ['#f2efe6', '#3f6f8a', '#b5502f', '#5f7f5a']), .3)


def halftyre(L, rd, rng, span):
    """Half a lorry tyre split round its middle: the hollow is the road, the tread faces out, and the cut ends show how thick it is."""
    a, b = span; a -= 13; b += 15   # out to where the road lies flat again, so that no edge is left to climb
    def prof(i):
        k = max(0, min(1, (i - a) / 20, (b - i) / 20)); k = .02 + .98 * k * k * (3 - 2 * k); y0 = rd.P[i][1]; u = rd.U[i][1]; low = lambda d: -(y0 + rd.R[i][1] * d) / u + .02   # down to the floor from any point across
        return [(-7.5, low(-7.5)), (-7.9, .9 * k), (-7.5, 1.75 * k), (-6.9, 2.0 * k), (-6.35, 1.65 * k), (-5.9, .55 * k), (-5.0, .04), (-2.5, max(-.05, low(-2.5))), (0, max(-.07, low(0))), (2.5, max(-.05, low(2.5))), (5.0, .04), (5.9, .55 * k), (6.35, 1.65 * k), (6.9, 2.0 * k), (7.5, 1.75 * k), (7.9, .9 * k), (7.7, low(7.7))]
    g = section(rd, a, b, prof, 2); m = 17; col = [];
    for i in range(len(g.v)): j = i % m; col.append(lin('#5c5c60') if 5 <= j <= 11 else lin('#4b4b4f') if 3 <= j <= 13 else lin('#333336'))
    T('rubber', g, np.array(col), 1.7); add = lambda gg, t, w=.4: T('rubber', gg, t, w)
    for i in range(a + 14, b - 14, 4):   # lugs down the outside, both sides
        for sd in (-1, 1):
            p = prof(i); q = [0, 1, 2] if sd < 0 else [16, 15, 14]; v = []
            for s in (i * rd.ds, (i + 2.1) * rd.ds):
                for (d, h) in (p[q[0]], p[q[1]], p[q[2]]): v += [rd.at(s, d - sd * .3, h), rd.at(s, d + sd * .42, h - .1)]
            f = [(1, 3, 9, 7), (3, 5, 11, 9), (0, 2, 3, 1), (2, 4, 5, 3), (6, 7, 9, 8), (8, 9, 11, 10), (4, 10, 11, 5)]; g = Geo(v, f); n = g.v[[1, 3, 9]]; out = np.cross(n[1] - n[0], n[2] - n[0]) @ rd.R[i] * sd; add(g if out > 0 else Geo(v, [x[::-1] for x in f]), '#333335')
    for d, t in ((-3.4, .05), (3.4, .05), (0, .03)):   # moulded ribs on the lining, too low to feel
        for s0 in range(a + 14, b - 24, 12): T('rubber', strip(rd, s0 * rd.ds, (s0 + 11.2) * rd.ds, d - .16, d + .16, t - .02, 2), '#6c6c6f', .4)
    for i in range(a + 19, b - 18, 11):   # paint arrows on the outer lip, where the turn has to be read
        for sg in (1, -1): q = [(6.0, 1.6), (6.75, .4)] if False else None
        v = [rd.at((i + o) * rd.ds, d, 0) + rd.U[i] * h for o, (d, h) in ((0, (5.1, .13)), (1.6, (5.1, .13)), (3.6, (6.28, 1.52)), (2.0, (6.28, 1.52)))]; g = Geo(v, [(0, 1, 2, 3)]); n = np.cross(g.v[1] - g.v[0], g.v[2] - g.v[0]); g.v = g.v + (rd.U[i] - rd.R[i]) * .05; T('satin', g if n @ (rd.U[i] - rd.R[i]) > 0 else Geo(g.v, [(3, 2, 1, 0)]), '#f0c23a', .7)


def first(L, id): return next(s['i0'] for s in L['surfaces'] if s['id'] == id)


def spilt(L, rd, rng):
    for p in L['patches']:
        s, d, w, l = p['s'], p['d'], p['w'], p['len']; sup = lambda a: (abs(math.cos(a)) ** 2.4 + abs(math.sin(a)) ** 2.4) ** (-1 / 2.4); ph = rng.uniform(0, 6, 4); n = 48; ang = [k / n * 2 * PI for k in range(n)]
        edge = lambda a: .94 + .09 * math.sin(2 * a + ph[0]) + .07 * math.sin(3 * a + ph[1]) + .05 * math.sin(5 * a + ph[2]) + .04 * math.sin(9 * a + ph[3]); ring_ = lambda q, y: [(math.cos(a) * sup(a) * w * edge(a) * q, math.sin(a) * sup(a) * l / 2 * edge(a) * q, y) for a in ang]
        if p['kind'] == 'crumbs':   # nuts, bolts and washers
            for i in range(54):   # they are ridden over, so nothing stands more than a tenth or so above the road; the bolts lie half in the gaps of the wood
                a = rng.uniform(0, 2 * PI); q = math.sqrt(rng.random()) * .84; o = rd.at(s + math.sin(a) * sup(a) * l / 2 * q, d + math.cos(a) * sup(a) * w * q, -.09); r = rng.uniform(.3, .5); c = G.pick(rng, ['#c9ccd0', '#c9a765', '#9a9da2', '#b0885a']); q = lambda g: g.at(0, 0, 0, ry=rng.uniform(0, 6)).at(*o)
                if i % 3 == 0: P('metal', q(lathe([(r * .5, 0), (r, 0), (r, .2), (r * .5, .2), (r * .5, 0)], 6)), c, .3)
                elif i % 3 == 1: P('metal', q(lathe([(r * .45, 0), (r, 0), (r, .08), (r * .45, .08), (r * .45, 0)], 14)), c, .3)
                else: P('metal', q(join(lathe([(0, 0), (.3, 0), (.3, .24), (0, .24)], 6), lathe([(0, 0), (.15, 0), (.15, r * 3.2), (0, r * 3.3)], 7).at(0, .22)).at(0, 0, 0, rz=-PI / 2).at(0, -.08)), c, .3)
            continue
        paint = p['kind'] == 'milk'; rows = [[(0, 0, .07)], ring_(.5, .07), ring_(.85, .065), ring_(.96, .04), ring_(1, .0)]; g = decal(rd, s, d, rows, .02)
        if paint: P('gloss', g, '#f6f3ea', 1.2)
        else:
            c = [lin('#0d0b0c')] + [lin(x) for x in ('#0d0b0c', '#15110f', '#2a2130', '#1a1614') for _ in ang]; P('oil', g, np.array(c), 1.2); prev = 1.0
            for q, x in ((1.0, '#1f1a18'), (1.06, '#4a2f55'), (1.12, '#2f5560'), (1.18, '#6b5a2c')): pass
            film = [1.0, 1.05, 1.10, 1.15, 1.21]; hue = ['#2a2024', '#5b3a63', '#33636b', '#7d6a35', '#8f877b']; v = [rd.at(s + y, d + x, .028 - .004 * i) for i, f in enumerate(film) for x, y, _ in ring_(f, 0)]; f = [(i * n + k, i * n + (k + 1) % n, i * n + n + (k + 1) % n, i * n + n + k) for i in range(4) for k in range(n)]; g = Geo(v, f); t = g.v[list(f[0])]
            if np.cross(t[1] - t[0], t[2] - t[0])[1] < 0: g = Geo(v, [x[::-1] for x in f])
            P('oil', g, np.array([lin(h) for h in hue for _ in ang]), .8)
        for _ in range(14):
            a, q = rng.uniform(0, 2 * PI), rng.uniform(1.1, 1.5); r = rng.uniform(.1, .42); o = rd.at(s + math.sin(a) * l / 2 * q, d + math.cos(a) * w * q, .015); P('gloss' if paint else 'oil', splat(r, .05, int(rng.integers(99)), .2, 10).at(*o), '#f6f3ea' if paint else '#0d0b0c', .3)
        for q, k in ((-1.5, .03), (.7, .02), (1.9, -.02)):   # tyre prints leading out of it
            for i in range(20):
                o = s + l * .5 + .5 + i * .8; j = min(1, i / 20 + rng.uniform(-.1, .15)); c = '#%02x%02x%02x' % tuple(int(u * (1 - j) + v_ * j) for u, v_ in zip((238, 233, 220) if paint else (52, 46, 42), (176, 170, 160) if paint else (150, 144, 134))); x = d + q + k * i * .8
                for e in (-1, 1): g = Geo([rd.at(o + a, x + e * b, 0) for a, b in ((0, .05), (-.3, .34), (.08, .34), (.38, .05))], [(0, 1, 2, 3)]); n_ = np.cross(g.v[1] - g.v[0], g.v[2] - g.v[0]); g = g if n_[1] > 0 else Geo(g.v, [(3, 2, 1, 0)]); g.v[:, 1] = .03; T('satin', g, c, .2)


# ---------------------------------------------------------------- things that have a collider
def things(L, rd, rng):
    a = -math.atan2(61.8, 20.1); G.bicycle(P, put(57.65, 0, 75, a))
    # Mending: bowl of water with the tube in it, patches, two tyre levers
    q = put(16, 0, 54, 0, 1); P('gloss', q(lathe([(0, 0), (5.4, 0), (5.8, .3), (8.4, 6.2), (9, 7.6), (9, 8), (8.6, 7.9), (8, 6.2), (6.2, 2)], 40)), '#e9ebe6'); P('gloss', q(lathe([(8.7, 7.7), (9.06, 7.9), (8.7, 8.06)], 40)), '#2c4f7c', .4); P('water', q(lathe([(8, 6), (0, 6.02)], 36)), '#7f9ba0', .8)
    P('rubber', tube([(16 + math.cos(t) * (6.6 + 1.2 * math.sin(3 * t)), 6.3 + 1.7 * max(0, math.sin(t * 1.0 - .4)), 54 + math.sin(t) * (6.2 + .8 * math.cos(2 * t))) for t in np.linspace(0, 2 * PI, 41)[:-1]], .62, 8, True), '#2a2b2e', .6)
    toolbox(P, put(-22, 0, 54, 0, 1), rng); bench_things(L, rng)
    # Paint tins the road goes round
    big = [(54, -30, '#3f6f8a'), (-6, -15, '#c8892c'), (104, -18, '#efeae0'), (50, -53, '#5f7f5a'), (64, -58, '#a8402c')]
    for i, (x, z, c) in enumerate(big): G.paint(P, put(x, 0, z, i * 1.3, 1), 6.5, 12.9, c, 4, i != 2, i + 3, .4 + i, None, 36)
    for i, (x, z, c) in enumerate(((66, -36, '#d8b02c'), (10, -19, '#7a3a2a'), (60, -45, '#3c5a78'), (-18, -20, '#8fa58a'))): G.paint(P, put(x, 0, z, i * 2.1, 1), 3.5, 7.9, c, 3, True, i + 20, None, None, 26)
    G.football(P, lambda g: g.at(-50, 0, 7, ry=.6), 6.9)
    q = put(.8, 0, 32, 0, 1); n = 118; t = np.linspace(0, 5.2 * 2 * PI, n); lay = np.minimum(t / (2 * PI) / 5.2 * 2, 1.999); pts = [(math.cos(k) * (4.9 - .95 * (l % 1) * 3 % 2.2 - .15 * math.sin(k * 2.3)), .62 + 1.05 * int(l) * 1.0 + .06 * math.sin(k * 3), math.sin(k) * (4.9 - .95 * (l % 1) * 3 % 2.2)) for k, l in zip(t, lay)]; pts = [tuple(p) for p in np.array([np.convolve(np.pad(c, 2, 'edge'), np.ones(5) / 5, 'valid') for c in np.array(pts).T]).T]
    P('gloss', q(tube(pts, .56, 6)), '#3f7a45', .8); P('chrome', q(tube([pts[-1], tuple(np.array(pts[-1]) + (1.4, .5, 1.2)), tuple(np.array(pts[-1]) + (3, .9, 2.6))], [.75, .7, .4], 9)), '#c9a765', .4)
    # Tyre pile, one leaning
    y = 0
    for i, (dx, dz) in enumerate(((0, 0), (1.1, -.7), (-.8, .9), (.5, .4))): G.tyre(P, put(-156 + dx, y, 40 + dz, i * .9), 31, 19, 19, i == 3); y += 19 * K
    crate(P, -24, -55, rng); fort(rng); mower(P, put(160, 0, 70, 0, 1)); G.wateringcan(P, put(162, 0, -22, 2.5, .68))
    for i in range(4): P('peel', lathe([(0, 0), (4.6, 0), (6.6, 9.4), (7.3, 9.4), (7.5, 11.6), (6.9, 11.8), (6.3, 9.6), (4, 1)], 30).at(154 + .2 * i, i * 2.05, 12 - .15 * i), ['#b5623f', '#a9583a', '#bd6d49', '#b5623f'][i], .8)


def crate(A, x, z, rng):
    """Upturned fruit crate, 36 by 20 by 30, with a folded tartan blanket on it: the cat's place in the sun, her cushion at y 22."""
    q = put(x, 0, z, 0, 1); C = ['#d6d2cc', '#c9c5be', '#dedad2', '#c2bdb4']
    for i in range(3):
        for s in (-1, 1): A('ply', q(box(36, 5.6, .7, .12, 1).at(0, .5 + i * 6.5, s * 14.6)), G.pick(rng, C), .7); A('ply', q(box(.7, 5.6, 28.4, .12, 1).at(s * 17.2, .5 + i * 6.5, 0)), G.pick(rng, C), .6)
    for a in (-1, 1):
        for b in (-1, 1): A('ply', q(box(2.2, 19, 2.2, .1, 1).at(a * 15.7, .3, b * 13.1)), '#b5b0a6', .3); [A('metal', q(cyl(.24, .2, .06, 7).at(0, 0, 0, rx=b * PI / 2).at(a * 15.9 + c, 3.2 + i * 6.5, b * 14.95)), '#8a8d90', .05) for i in range(3) for c in (-.6, .6)]
    for i in range(5): A('ply', q(box(35.8, .8, 5.3, .12, 1).at(0, 19.2 - .0, -12 + i * 6)), G.pick(rng, C), .7)
    for k, (w, d, y, t) in enumerate(((31, 25, 20.0, '#7a2a24'), (30, 24.4, 20.95, '#8a3228'))): A('wool', q(cushion(w, 1.05, d, .5, 5).at(.4 * k, y, .3 * k, ry=.05 + .03 * k)), t, 1.1)
    for i in range(4): A('wool', q(rect(-14.4, 14.4, -9.4 + i * 6, -8.2 + i * 6, 22.02).at(.4, 0, .3, ry=.08)), ('#d8c79a', '#2f4a3e')[i % 2], .5); A('wool', q(rect(-12.4 + i * 7.6, -11.2 + i * 7.6, -11.4, 11.4, 22.03).at(.4, 0, .3, ry=.08)), ('#2f4a3e', '#d8c79a')[i % 2], .5)


def toolbox(A, q, rng):
    """Two-storey cantilever box, open: 32 by 14, handle folded down."""
    B = '#2f5a7a'
    for s in (-1, 1): A('satin', q(box(32, 7, .4, .1, 1).at(0, 0, s * 6.8)), B); A('satin', q(box(.4, 7, 13.6, .1, 1).at(s * 15.8, 0, 0)), B)
    A('satin', q(box(31.6, .4, 13.4, 0)), '#1f3d54', .4)
    for s in (-1, 1):
        z, y = s * 3.6, 9.6; t = lambda m, g, c, w=.7: A(m, q(g.at(0, y, z)), c, w); t('satin', box(30, .3, 6.6, 0), '#264c68'); [t('satin', box(30, 2.6, .3, .08, 1).at(0, 0, d * 3.2), B) for d in (-1, 1)]; [t('satin', box(.3, 2.6, 6.4, .08, 1).at(d * 14.9, 0, 0), B, .4) for d in (-1, 0, 1)]
        for x in (-12, 12): A('metal', q(rod((x, 4.6, s * 6.95), (x - 2.4, 11, s * 6.95), .28, 5)), '#a9adb2', .2)
        for i in range(4): x = -11 + i * 6.4; k = lambda g, x=x, i=i: q(g.at(0, 0, 0, s=.42, rx=-PI / 2, ry=0).at(0, 0, 0, ry=rng.uniform(-.2, .2)).at(x, y + .9, z + 2.6)); (G.spanner(A, k, 13, 1.6) if i % 3 else G.driver(A, k, 15, G.pick(rng, ['#d9571f', '#d8b02c', '#2f5a7a'])))
    for s in (-1, 1):   # latches, a dent-proof rib and what a child has stuck on it
        [A('chrome', q(box(2.4, 3, .5, .15, 1).at(x, 5, s * 7.15)), '#cfd2d4', .3) for x in (-9.5, 9.5)]; A('satin', q(box(31, .7, .35, .12, 1).at(0, 2.2, s * 7.1)), '#3f7097', .4)
        for i, (x, a) in enumerate(((-3.6, .12), (3.2, -.2))): st = sheet(4.6, 3.7); st.uv = (np.asarray(st.uv) + ((i + (s > 0)) % 2, (i * (s > 0)) % 2)) / 2; A('art_garstick', q(st.at(0, 0, 0, rz=a).at(x, 2.9, 0).at(0, 0, 0, ry=0 if s > 0 else PI).at(0, 0, s * 7.24)), '#ffffff', .8)
    G.hammer(A, lambda g: q(g.at(0, 0, 0, s=.6, rx=-PI / 2).at(0, 0, 0, ry=-PI / 2 + .2).at(-9, 4.6, .6)), 30)


def partsbox(rng):
    """Steel cabinet of small drawers between bench and chest, 20 by 30 by 40, its front to the bench: it holds up the head of the landing."""
    B = lambda g: g.at(68, 0, -122); P('satin', B(box(18.6, 29.9, 40, .5, 1).at(.7, .1, 0)), '#56705f', 1.2); P('satin', B(box(1.2, 1.6, 40, .1, 1).at(-9.3, 0, 0)), '#46594d', .3); P('rubber', B(box(17, .12, 38, 0).at(.7, 29.9, 0)), '#4d5358', .5)
    for r in range(5):
        for c in range(5):
            z, y = -15.6 + c * 7.8, 2.1 + r * 5.55; out = 1.6 if (r, c) in ((3, 1), (1, 3)) else 0; P('satin', B(box(1.1 + out, 5.0, 7.2, .14, 1).at(-9.1 - out / 2, y, z)), ['#d9d3c0', '#d2ccb8', '#ddd8c8'][int(rng.integers(3))], .5)
            P('chrome', B(tube([(-9.6 - out, y + 1.9, z - 1.3), (-10.2 - out, y + 1.6, z), (-9.6 - out, y + 1.9, z + 1.3)], .26, 5)), '#c9cccf', .2); P('matte', B(quad(3.6, 1.2).at(0, 0, 0, ry=-PI / 2).at(-9.68 - out, y + 3.6, z)), '#efe9da', .2)
    for s in (-1, 1): P('satin', B(box(14, 24, .3, .1, 1).at(1, 3, s * 20.05)), '#5f7a69', .5)


def bench_things(L, rng):
    y = 40.0; G.vice(P, put(-36, y, -106, 0, .62), '#4f7288', 3.4)
    for i, (x, z, c, lid) in enumerate(((-62, -136, '#8d9196', '#c8a24a'), (-52, -137, '#b08b52', '#b5402c'), (-42, -136, '#a3a6aa', '#e6e0d0'), (-32, -138, '#7f8286', '#c8a24a'))): G.jar(P, put(x, y, z, i, 1), 3.9, 9.8, c, lid, rng)
    G.radio(P, put(2, y, -140, -.16, .84)); q = put(-84, y, -139, .5, .62)
    P('satin', q(box(12, 6, 9, 1.4, 2)), '#23262b'); P('gloss', q(slab([(-4, 5.6), (2.4, 5.6), (3, 15), (9, 17.4), (9.4, 24), (-10, 24), (-10.6, 18), (-4.6, 16)], 6.4, 1.2)), '#d9a02c'); P('rubber', q(slab([(-3.6, 7), (1.6, 7), (2.4, 15), (-3.8, 15)], 7, 1)), '#23262b', .5); P('metal', q(tube([(9, 20.6, 0), (12, 20.6, 0), (13, 20.6, 0), (16, 20.6, 0)], [2.8, 2.8, 2, 1.4], 14)), '#3a3d41', .5); P('metal', q(rod((16, 20.6, 0), (24, 20.6, 0), .4, 6)), '#c9ccd0', .2); P('gloss', q(box(2, 3, 2, .4, 1).at(3.6, 12.4, 0)), '#b3231c', .2)
    G.mug(P, put(-108, y, -141, .8, .8), '#3f6f7c'); [P('gloss', rod((-108 + rng.uniform(-1, 1), y + 1.4, -141 + rng.uniform(-1, 1)), (-108 + math.cos(a) * 3.4, y + rng.uniform(11, 13.4), -141 + math.sin(a) * 3), .26, 6), c, .2) for a, c in ((.3, '#c23a2a'), (1.6, '#e0b02c'), (2.8, '#2f6f5a'), (4.2, '#e0b02c'), (5.2, '#2f4f8c'))]
    q = put(-122, y, -140, 0, 1); G.paint(P, q, 3.9, 8.6, '#8a8f92', 2, False, 41, None, '#c9ccd0', 24)
    for a, l, c in ((.4, 15, '#b5402c'), (1.7, 14, '#c99a62'), (2.9, 16, '#2f5a7a'), (4.4, 13, '#c99a62')): e = np.array([math.cos(a) * 3.8, l, math.sin(a) * 3.2]); b = np.array([math.cos(a) * .8, 5, math.sin(a) * .8]); P('oak', q(tube([b, b + (e - b) * .5, e], [.5, .7, .45], 8)), c, .3)
    q = put(-86, y, -104, 2.4, 1); P('gloss', q(lathe([(0, 0), (3.6, 0), (3.9, .4), (3.8, 4.6), (2.2, 6), (.8, 6.4), (.8, 7), (0, 7)], 28)), '#a8321f'); P('metal', q(tube([(0, 6.6, 0), (.4, 8, 0), (3.4, 10.4, 0), (6.4, 11, 0)], [.5, .4, .28, .16], 7)), '#c9a765', .3); P('metal', q(tube([(-.6, 6.8, 0), (-3.8, 6.4, 0), (-4.6, 3.4, 0)], .3, 6)), '#c9ccd0', .3)
    P('gloss', lathe([(0, 0), (2.5, 0), (2.7, .4), (2.7, 8.4), (2, 10), (1, 10.6), (1, 11.2), (.7, 11.4), (.3, 13.6), (0, 13.7)], 24).at(14, y, -105), '#e8b53a'); P('matte', lathe([(2.74, 2), (2.74, 7)], 24).at(14, y, -105), '#f3ecd8', .5); P('gloss', cyl(1.1, .9, 2, 14, .2).at(14, y + 10.6, -105), '#c23a2a', .3)
    q = put(-64, y, -103, .12, 1); [P('oak', q(box(12, 3.8, .6, .1, 1).at(0, 0, s * 4.1)), '#e0bd8a', .5) for s in (-1, 1)]; [P('oak', q(box(.6, 3.8, 8, .1, 1).at(s * 5.6, 0, 0)), '#e0bd8a', .4) for s in (-1, 0, 1)]; P('oak', q(box(11.6, .4, 8, 0)), '#c9a06a', .3)
    for i in range(70): x = rng.uniform(-5, 5); x += .4 * np.sign(x); a = rng.uniform(0, 6); u = np.array([math.cos(a) * .95, rng.uniform(-.2, .4), math.sin(a) * .95]) * (1 if x > 0 else .7); p = np.array([np.clip(x, -4.4, 4.4), rng.uniform(1.6, 2.7), rng.uniform(-2.9, 2.9)]); P('metal', q(rod(p - u, p + u, .13, 4)), '#a9acb0' if x > 0 else '#c9a765', .1)
    # Flat things too low to hit, and those at the back of the bench
    G.lamp(P, put(-128, y, -132, -.2, .62)); q = lambda g: g.at(0, 0, 0, rx=-PI / 2, s=K); G.hammer(P, lambda g: q(g).at(-26, y + .95, -140, ry=-1.2), 30); G.tapemeasure(P, put(-17, y, -143, .4)); G.spanner(P, lambda g: q(g).at(-20, y + .25, -100, ry=1.3), 24, 2.2); G.driver(P, lambda g: q(g).at(-2, y + .9, -103, ry=1.7), 22); G.mug(P, put(24, y, -143, 2, .8), '#e9e2d2')
    P('fabric', box(9, .5, 7, .2, 2).at(-46, y, -99, ry=.3), '#a8543c', .5); P('peel', box(8, .16, 6, 0).at(25, y, -103, ry=.4), '#8a5a3a', .4)
    for x, z, l, w, r in ((-96, -146, 26, 4, .02), (-94, -142.6, 19, 3.4, -.05)): P('ply', box(l, 1.5, w, .12, 1).at(x, y, z, ry=r), '#f0d6ae', .6)
    for _ in range(120):   # shavings and sawdust round the vice
        a, r = rng.uniform(0, 6.28), abs(rng.normal(0, 7)) + 5; x, z = -36 + math.cos(a) * r * 1.6, -108 + math.sin(a) * r * .7
        if -147 < z < -95.5 and abs(z + 119.5) > 5: P('ply', lathe([(rng.uniform(.1, .34), 0), (0, .05)], 5).at(x, y + .005, z), '#f3dcb4', .1)
    for i in range(10): x, z = rng.uniform(-56, -14), rng.uniform(-113, -96); t0 = rng.uniform(0, 6); P('ply', tube([(x + math.cos(t0 + t) * .5, y + .62 + math.sin(t0 + t) * .5, z + t * .22) for t in np.linspace(0, 8, 11)], [.05 + .1 * math.sin(i_ / 10 * PI) for i_ in range(11)], 3).at(0, 0, 0), '#f0d6a8', .1)


def fort(rng):
    """The great cardboard box: walls drawn on by hand, door cut out, blanket for a roof, a broomstick mast."""
    x0, x1, z0, z1, h = -92, -8, 104, 144, 40; C = '#dfc59c'; door = (-50 - 5.4, -50 + 5.4, 19)
    def wall(p, q, hole=None): pass
    for a, b, y0, y1 in ((x0, door[0], 0, h), (door[1], x1, 0, h), (door[0], door[1], door[2], h)): P('card', box(b - a, y1 - y0, .5, 0).at((a + b) / 2, y0, z0 + .25), C, .7)
    P('card', box(x1 - x0, h, .5, 0).at(-50, 0, z1 - .25), C, .4); [P('card', box(.5, h, z1 - z0 - 1, 0).at(x + s * .25, 0, 124), C, .7) for x, s in ((x0, 1), (x1, -1))]
    def art(g, a, b, u0, u1, v0=0., v1=1.): g.uv = np.asarray(g.uv) * ((u1 - u0), (v1 - v0)) + (u0, v0); return g
    U = lambda x: (x1 - x) / (x1 - x0)   # seen from the road the picture runs from +x to -x
    for a, b, y0, y1 in ((x0 + .3, door[0], .3, h - .3), (door[1], x1 - .3, .3, h - .3), (door[0], door[1], door[2], h - .3)): P('art_garfort', art(sheet(b - a, y1 - y0), 0, 0, U(b), U(a), y0 / h, y1 / h).at(0, 0, 0, ry=PI).at((a + b) / 2, y0, z0 - .04), '#ffffff', 1.6)
    P('art_garfort2', sheet(z1 - z0 - .6, h - .6).at(0, 0, 0, ry=PI / 2).at(x1 + .04, .3, 124), '#ffffff', 1.4)
    P('card', box(10.6, 18.6, .4, 0).at(-5.3, 0, 0).at(0, 0, 0, ry=-2.0).at(door[0], .1, z0 - .1), C, .6) if False else None
    P('fabric', rect(x0 + 1, x1 - 1, z0 + 1, z1 - 1, .1), '#6f4a3a', .3); P('fabric', cushion(17, 5, 12, 1, 6).at(-44, .2, 118, ry=.4), '#c9803f', .5); P('fabric', cushion(15, 5, 12, 1, 6).at(-60, .2, 122, ry=-.3), '#4f7a86', .4)
    # Chequered blanket sagging between the walls
    nx, nz = 24, 12; v, col = [], []; pal = [lin('#a5352a'), lin('#e6dcc4'), lin('#2f4a5e')]
    for j in range(nz + 1):
        for i in range(nx + 1):
            u, w = i / nx, j / nz; x = x0 - 5 + (x1 - x0 + 10) * u; z = z0 - 3.4 + (z1 - z0 + 4) * w; inn = min((x - x0) / 8, (x1 - x) / 8, (z - z0) / 8, 1); y = h + .35 - 3.2 * max(0, inn) ** 1.2 * (.6 + .4 * math.sin(x * .11 + z * .2)); out = max(x0 - x, x - x1, z0 - z, 0); y -= out * 1.5 + (.5 * math.sin((x + z) * .55) * min(1, out)); v.append((min(max(x, x0 - .7 - .1 * out), x1 + .7 + .1 * out), y, max(z, z0 - .7 - .1 * out)))
    f = [(j * (nx + 1) + i, j * (nx + 1) + nx + 1 + i, j * (nx + 1) + nx + 2 + i, j * (nx + 1) + i + 1) for j in range(nz) for i in range(nx)]
    for c in range(3): F = [q for k, q in enumerate(f) if ((k % nx) // 2 % 2 + (k // nx) // 2 % 2) == c]; P('wool', Geo(v, F), ['#e0d5bb', '#a8473a', '#7a2a24'][c], .8)
    P('oak', rod((-86, 0, 107), (-86, 62, 107), .8, 8), '#c99a62', .4); fl = sheet(15, 9, 8, 2, lambda x, y, z: (x + 7.5, y, math.sin(x * .6) * .8)); P('fabric', join(fl, flip(fl)).at(-85.4, 51.5, 107, ry=.5), '#d8a02c', .6)


def mower(A, q):
    """Petrol mower, handle folded over: 34 wide, 54 long along z, 34 high."""
    A('gloss', q(lathe([(0, 4), (13.6, 4), (14.6, 5), (14.4, 9), (12, 11), (6, 12), (0, 12)], 36).at(0, 0, 2)), '#b5321f'); A('gloss', q(box(25, 6, 17, 1.6, 2).at(0, 5, 11)), '#b5321f', .8); A('metal', q(cyl(6.4, 6.4, 8, 24, .6).at(0, 11.6, 2)), '#5b5f64', .6); [A('metal', q(cyl(7, 7, .5, 22, .1).at(0, 12.6 + i * 1.3, 2)), '#8a8f94', .2) for i in range(5)]; A('gloss', q(cyl(5.8, 5, 3.4, 24, .8).at(0, 19.4, 2)), '#23262b', .5); A('gloss', q(box(7, 4.4, 5, .9, 2).at(5.6, 15, 7)), '#23262b', .4); A('gloss', q(cyl(1.5, 1.5, 1.6, 14, .2).at(-4.4, 19.6, 7)), '#23262b', .2)
    for x in (-15.2, 15.2):
        for z, r in ((-14, 5), (17, 6.2)): A('rubber', q(cyl(r, r, 3, 28, .5).at(0, 0, 0, rz=PI / 2).at(x + 1.5, r, z)), '#1f2023', .6); A('gloss', q(cyl(r * .6, r * .5, .4, 18, .1).at(0, 0, 0, rz=-PI / 2 * np.sign(x)).at(x + 1.5 * np.sign(x), r, z)), '#e3dcc8', .4)
        A('metal', q(tube(soft([(x * .84, 10, 17), (x * .84, 24, 23), (x * .84, 32, 16), (x * .84, 32.6, -10), (x * .84, 32.6, -20)], 3), .75, 8)), '#3a3d41', .5)
    A('rubber', q(rod((-12.8, 32.6, -20), (12.8, 32.6, -20), 1.1, 10)), '#23262b', .4); A('fabric', q(cushion(22, 15, 12, 1.4, 7).at(0, 8, 20.4)), '#33453a', .6)


# ---------------------------------------------------------------- bench, chest and the wall over them
def furniture(L, rng):
    x0, x1, z0, z1, y = -142, 32, -150, -94, 40; d = (z1 - z0) / 4
    T('matte', rect(x0 + 1, x1 - 1, z0 + 1, z1 - 1, y - .16), '#2e2519', .3)
    for i in range(4):   # four thick planks, worn along the front
        z = z0 + d * (i + .5); g = box(x1 - x0 + (.5 if i % 2 else -.3), 4.5, d - .05, .14, 1).at(-55, y - 4.5, z); T('plank', g, ['#b3b0ab', '#c3beb6', '#a9a6a2', '#c6c2ba'][i], 2)
        for x in (-128, -18, 20): T('metal', cyl(.62, .6, .05, 10, .01).at(x, y - .03, z + (2 if i % 2 else -2)), '#6f6a62', .1)
    for x, z, r, c in ((-10, -112, 3.4, '#6b4a2e'), (-72, -112, 2.6, '#54402e'), (-104, -108, 4, '#7a5636'), (12, -132, 3, '#8c2f22')): T('satin', G.torus(r, .18, 26, 4).at(x, y - .11, z), c, .1)   # rings left by tins
    for x in (-134, -55, 24):
        for z in (z1 - 7, z0 + 7): R('beam', box(5.6, y - 4.5, 5.6, .35, 1).at(x, 0, z), '#b0b0ae', .7)
        R('beam', box(4, 5, 42, .3, 1).at(x, y - 9.6, -122), '#a4a4a2', .4)
    R('beam', box(160, 5, 2.4, .3, 1).at(-55, y - 9.7, z1 - 4), '#b0b0ae', .7); R('plank', box(166, 1.6, 44, .2, 1).at(-55, 10, -122), '#a8a6a2', .7)
    # Under it: crates, a compressor tank, offcuts, a pile of rags
    for x, w, h, dd, c, o in ((-116, 26, 17, 26, '#dcc296', True), (-84, 24, 13, 24, '#d3b78b', False), (2, 26, 16, 26, '#dcc296', False)): G.carton(R, put(x, 11.6, -118, rng.uniform(-.1, .1), 1), w, h, dd, rng, o)
    label(R, 3, 12, 6.8, 2, 13.4, -104.6, 0); q = put(-46, 11.6, -116, 0, 1); R('gloss', q(tube([(-13, 8, 0), (-12, 8, 0), (-10, 8, 0), (10, 8, 0), (12, 8, 0), (13, 8, 0)], [.5, 4, 6.4, 6.4, 4, .5], 22)), '#3f6f5a', .7); [R('rubber', q(box(2, 2.4, 9, .4, 1).at(s * 8, 0, 0)), '#23262b', .2) for s in (-1, 1)]; R('metal', q(cyl(2.6, 2.6, 4, 16, .3).at(3, 14, 0)), '#8e9196', .3)
    for i in range(7): R('ply', box(rng.uniform(40, 70), rng.uniform(1.4, 3), rng.uniform(3, 6), .1, 1).at(-28 + rng.uniform(-6, 6), .02 + (i // 3) * 3, -110 - (i % 3) * 8, ry=rng.uniform(-.06, .06)), '#e3c598', .3)
    partsbox(rng); G.chest(P, put(124, 0, -123, 0, 1), 76, 50, 22, '#a8231a', (5, 6, 7), None)
    for j, (x, s) in enumerate(((-24, 6), (22, 7))): st = sheet(s, s * .8); st.uv = (np.asarray(st.uv) + ((j * 2) % 2 + (j == 1), 1 - j)) / 2; P('art_garstick', st.at(124 + x, 8.2, -98.02, rz=.06 - .1 * j), '#ffffff', .8)
    for j, (z, w_, h_, a, u) in enumerate(((-105, 9, 7.2, .1, (0, 1)), (-117, 8, 6.4, -.14, (1, 0)))): st = sheet(w_, h_); st.uv = (np.asarray(st.uv) + u) / 2; P('art_garstick', st.at(0, -h_ / 2, 0).at(0, 0, 0, rz=a).at(0, 0, 0, ry=-PI / 2).at(85.95, 13.6, z), '#ffffff', .8)
    # What the wall over the bench carries: pegboard, shelf, strip light, plugs
    N = lambda m, g, t='#ffffff', w=.7: R(m, g, t, w); X0, Y1 = -112, 112; N('art_garpeg', sheet(110, 56).at(X0 + 55, Y1 - 56, -144.0), '#ffffff', 2); N('beam', frame(112.4, 58.4, [(0, 0), (0, 2), (1.6, 2), (1.6, .6)]).at(X0 + 55, Y1 - 28, -145.0), '#c0bcb4', .6); N('ply', box(112, 58, 1, 0).at(X0 + 55, Y1 - 57, -144.6), '#c0bcb4', .1)
    H = lambda px, py, **k: (lambda g: g.at(0, 0, 0, s=K, **k).at(X0 + px / 12, Y1 - py / 12, -143.3)); G.saw(N, H(100, 178)); G.hammer(N, H(625, 330), 30, '#b98248'); [G.spanner(N, H(835 + i * 47, 300), l) for i, l in enumerate((26, 23, 20.5, 18, 15.5, 13)) if i != 2]; G.pliers(N, H(90, 480)); G.pliers(N, H(190, 480), '#2f5a7a'); [G.driver(N, H(290 + i * 45, 560), 22, c) for i, c in enumerate(('#d9571f', '#d9571f', '', '#d8b02c', '#2f5a7a')) if c]
    q = H(620, 600); N('metal', q(slab([(-1.8, 0), (2.4, 0), (2.4, 27.4), (21.6, 27.4), (21.6, 30.6), (-1.8, 30.6)], .5, .1)), '#c3c6ca', .4); q = H(880, 590); N('gloss', q(box(35.6, 6.4, 2, .3, 1).at(14, -1.6, .6)), '#d8b02c', .5); N('glass_' if False else 'jar', q(box(6, 1.8, 2.2, .3, 1).at(14, 1.6, .7)), '#a9d04a', .2)
    N('plank', box(150, 2, 15, .2, 1).at(-60, 120.4, -142), '#bcb8b0', .8); [N('metal', tube([(x, 120, -149), (x, 111 if False else 113, -149), (x, 120, -137)], .6, 4), '#3a3d41', .3) for x in (-130, -60, 10)]
    x = -132; k = 0
    while x < 10:
        r = float(rng.choice([5.3, 5.3, 3.4, 4.2])); G.tin(R, put(x + r, 122.4, -141.6, 0, 1), r, r * 2.1, G.pick(rng, ['#3f6f8a', '#c8892c', '#efeae0', '#5f7f5a', '#a8402c', '#d8b02c', '#6a5a7a', '#8fa58a']), None, 11, rng.uniform(.4, 2.7)); x += 2 * r + rng.uniform(.6, 4); k += 1
    N('satin', box(70, 2.4, 6, .4, 1).at(-55, 119.6 - 2.2 + .0, -128 - 6 if False else -139), '#e9e6dc', .4) if False else None
    N('satin', box(72, 3, 7, .5, 1).at(-55, 121.4 - .0, -128), '#e6e2d6', .4); N('glow', box(68, 1.1, 2.4, .5, 1).at(-55, 120.4, -128), '#ffffff', .2); [N('metal', rod((x, 124, -128), (x, TIE, -128), .16, 4), '#3a3d41', .1) for x in (-84, -26)]
    for x in (14, 20.4): N('satin', box(5.6, 5.6, .9, .3, 1).at(x, 60, -148.6), '#ece8dc', .3); N('satin', box(1.8, 3, .8, .2, 1).at(x, 61.4, -148), '#d8d2c2', .1)
    N('metal', tube([(17, 65.8, -148.8), (17, TIE, -148.8)], .7, 7), '#a9a79f', .3)
    # Over the chest: calendar, poster, hooks with a helmet and leads
    N('art_garcal', sheet(17, 25).at(83, 45, -149.7, rz=.015), '#ffffff', 1.4); N('art_garposter', sheet(33, 47).at(119, 27, -149.7, rz=-.012), '#ffffff', 1.5); N('plank', box(44, 4, 1.6, .2, 1).at(54, 70, -148.2), '#bcb8b0', .5); [N('metal', tube([(x, 72, -147.6), (x, 71, -144.6), (x, 73.6, -143.4)], .4, 6), '#3a3d41', .2) for x in (38, 48, 58, 68)]
    for x, r, c in ((38, 9, '#d9571f'), (48, 7.4, '#2a2c30')): [N('rubber', G.torus(r - i * .8, .7, 22, 4, 1).at(0, 0, 0, rx=PI / 2).at(x, 72 - r + i * .6, -145.6 + i * .7), c, .3) for i in range(3)]
    G.helmet(N, put(64, 56, -143.6, .2, .62)); N('satin', tube(soft([(68, 72.6, -144), (66, 66, -143.4), (62, 58, -141)], 3), .3, 5), '#23262b', .2)


def label(A, i, w, h, x, y, z, ry):
    g = sheet(w, h); g.uv = (np.asarray(g.uv) + (i % 2, 1 - i // 2)) / 2; A('art_garlabels', g.at(0, 0, 0, ry=ry).at(x, y, z), '#ffffff', 1.3)


# ---------------------------------------------------------------- the shell
def grid(us, vs, holes):
    """Flat wall facing +z on shared corners, without the cells that lie in a hole (u0, u1, v0, v1)."""
    us, vs = sorted(set(us) | {h[i] for h in holes for i in (0, 1) if min(us) < h[i] < max(us)}), sorted(set(vs) | {h[i] for h in holes for i in (2, 3) if min(vs) < h[i] < max(vs)}); n = len(us); f = []
    for j in range(len(vs) - 1):
        for i in range(n - 1):
            u, v = (us[i] + us[i + 1]) / 2, (vs[j] + vs[j + 1]) / 2
            if not any(h[0] < u < h[1] and h[2] < v < h[3] for h in holes): a = j * n + i; f.append((a, a + 1, a + n + 1, a + n))
    g = Geo([(u, v, 0) for v in vs for u in us], f); g.uv = np.array([(g.v[i][0], g.v[i][1]) for q in f for i in q]); return g


SIDE = {'n': (0, -Z, 0), 's': (0, Z, PI), 'w': (-X, 0, PI / 2), 'e': (X, 0, -PI / 2)}
def on(sd, g, u=0, y=0, out=0, **k): x, z, r = SIDE[sd]; return g.at(u, y, out, **k).at(x, 0, z, ry=r)


def shell(L, rng):
    side = next(w for w in L['windows'] if w['y0'] < 80); holes = {'n': [], 's': [(-SWIN[1], -SWIN[0], SWIN[2], SWIN[3])], 'w': [(-116, -70, 0, 128)], 'e': [(-DZ, DZ, 0, DH), (side['z0'], side['z1'], side['y0'], side['y1'])]}
    for sd, w in (('n', X), ('s', X), ('w', Z), ('e', Z)):
        us = list(np.linspace(-w, w, 9)); R('blocks', on(sd, grid(us, [0, 20, 48, SILL], holes[sd])), WALL, .8); g = on(sd, grid(us, [SILL, 112, TIE], holes[sd])); R('clad', g, BOARD, .7)
        cuts = [(h[0], h[1]) for h in holes[sd] if h[2] < SILL < h[3]]; a = -w
        for b, c in sorted(cuts) + [(w, w)]:
            if b - a > 1: R('beam', on(sd, box(b - a, 3.2, 5.4, .3, 1), (a + b) / 2, SILL - .4, 2.4), BEAM, .6)
            a = c
        for u in np.arange(-w + 3, w, 38):
            if not any(h[0] - 4 < u < h[1] + 4 and h[3] > SILL for h in holes[sd]): R('beam', on(sd, box(4.4, TIE - SILL - 2, 4.4, .3, 1), u, SILL + 2, 2.2), BEAM, .4)
        R('concrete', on(sd, box(2 * w, 5, 1.4, .3, 1) if sd != 'e' else box(1, 1, 1, 0), 0, 0, .4), '#8f8a80', .4) if sd in 'ns' else None
    # Gables, roof boards, rafters, tie beams, purlins
    for sd in ('w', 'e'): R('clad', on(sd, Geo([(-Z, TIE, 0), (Z, TIE, 0), (0, RIDGE, 0)], [(0, 1, 2)])), BOARD, .4)
    for s in (-1, 1):
        g = Geo([(-X, TIE - .5, s * Z), (X, TIE - .5, s * Z), (X, RIDGE, 0), (-X, RIDGE, 0)], [(0, 1, 2, 3) if s > 0 else (3, 2, 1, 0)]); R('clad', g if np.cross(g.v[g.f[0][1]] - g.v[g.f[0][0]], g.v[g.f[0][2]] - g.v[g.f[0][0]])[1] < 0 else flip(g), '#b4b8bc', .35); L_ = math.hypot(Z, RIDGE - TIE); a = math.atan2(RIDGE - TIE, Z)
        for x in np.arange(-X + 14, X, 40.3): R('beam', box(4, 8, L_, .3, 1).at(0, -8, 0).at(0, 0, 0, rx=s * a).at(x, (TIE + RIDGE) / 2 + .4, s * Z / 2), BEAM, .4)
    for x in np.arange(-X + 14 + 4.2, X, 80.6): R('beam', box(4.6, 9, 2 * Z, .4, 1).at(x, TIE, 0), BEAM, .6); R('beam', box(4, RIDGE - TIE - 10, 5, .3, 1).at(x, TIE + 9, 0), BEAM, .3)
    R('beam', box(2 * X, 9, 3, .3, 1).at(0, RIDGE - 7, 0), BEAM, .3)
    door(L, rng); windows(L, side, rng); hanging(rng); westside(rng); southside(rng)


def door(L, rng):
    """Sectional door of five panels, shut; the fourth has a row of panes. Rails run up and back under the roof."""
    c = '#e4dccb'; at = lambda g, u=0, y=0, out=0, **k: on('e', g, u, y, out, **k); hs = [0, 27, 54, 81, 119, DH]; panes = [(w['z0'], w['z1'], w['y0'], w['y1']) for w in L['windows'] if w['y0'] > 80]
    for a, b in zip(hs, hs[1:]):
        mine = [p for p in panes if a < p[2] < b]; R('satin', at(grid([-DZ, DZ], [a + .25, b - .25], mine), 0, 0, -2), c, 1.5); R('matte', at(quad(2 * DZ, .8), 0, a - .4, -2.6), '#4a463e', .2)
        R('satin', at(box(2 * DZ, .9, .7, .2, 1), 0, a + .2, -1.9), '#d6cdb9', .3); R('satin', at(box(2 * DZ, .9, .7, .2, 1), 0, b - 1.1, -1.9), '#d6cdb9', .3)
        for k in range(4 if not mine else 0): u = (k - 1.5) * 47.4; R('satin', at(frame(41, b - a - 7, [(0, -.05), (.5, .7), (1.6, .75), (2.6, .04)]), u, (a + b) / 2, -2), c, .9)
        for u in (-DZ + 2.4, -24, 24, DZ - 2.4): R('zinc', at(box(3.4, 5, .5, .1, 1), u, b - 2.5, -1.8), '#d8d8d4', .2)
        for s in (-1, 1): R('zinc', at(cyl(1.5, 1.5, 2, 12, .2).at(0, 0, 0, rz=PI / 2), s * (DZ + 1), b - 2, 0), '#d8d8d4', .1)
    for u0, u1, y0, y1 in panes: m = (u0 + u1) / 2, (y0 + y1) / 2; R('satin', at(frame(u1 - u0 + 4, y1 - y0 + 4, [(0, 0), (.4, .9), (2, .9), (2.3, 0), (2.3, -3)]), m[0], m[1], -2), '#d6cdb9', .6); R('satin', at(box(1.1, y1 - y0, 1.2, .2, 1), m[0], y0, -3), '#d6cdb9', .3)
    for s in (-1, 1): R('beam', at(box(7, DH + 7, 4.4, .4, 1), s * (DZ + 3.6), 0, 2), BEAM, .6); R('zinc', at(tube([(s * (DZ + 1.6), 0, 5), (s * (DZ + 1.6), DH - 14, 5)] + [(s * (DZ + 1.6), DH - 14 + math.sin(t) * 18, 5 + 18 - math.cos(t) * 18) for t in np.linspace(.2, PI / 2, 7)] + [(s * (DZ + 1.6), DH + 4, 130)], 1.1, 6), 0, 0, 0), '#d8d8d4', .4); [R('zinc', at(rod((s * (DZ + 1.6), DH + 4, z), (s * (DZ + 1.6), TIE + 4, z), .5, 5)), '#d8d8d4', .1) for z in (50, 92, 128)]
    R('beam', at(box(2 * DZ + 14, 7, 4.4, .4, 1), 0, DH, 2), BEAM, .5); [R('matte', at(box(5, DH + 3, 1, 0), s * (DZ + 1.6), 0, -4.2), '#3a352e', .1) for s in (-1, 1)]; R('matte', at(box(2 * DZ + 8, 5, 1, 0), 0, DH - 1.5, -4.2), '#3a352e', .1); R('zinc', at(rod((-DZ, DH + 6.4, 9), (DZ, DH + 6.4, 9), .9, 8)), '#c9cbc8', .3)
    for s in (-1, 1): R('metal', at(tube([(s * 6 + s * i * 1.1, DH + 6.4 + math.cos(i * 2.1) * 2.2, 9 + math.sin(i * 2.1) * 2.2) for i in range(44)], .5, 4)), '#3a3d41', .2)
    R('rubber', at(box(2 * DZ, 1.4, 1.6, .5, 1), 0, 0, -1.6), '#26272a', .3); R('metal', at(tube([(-5, 0, 0), (-5, 0, 3), (5, 0, 3), (5, 0, 0)], .7, 7), 0, 40, -1.6), '#3a3d41', .3)
    # Opener under the ties, with its red cord
    R('satin', box(22, 9, 14, 1, 2).at(20, TIE - 9, 0), '#e6e2d6', .5); R('zinc', box(166, 1.8, 2.6, .2, 1).at(106, TIE - 4, 0), '#c9cbc8', .3); R('rubber', rod((96, TIE - 4, 0), (96, 112, 0), .22, 5), '#b3231c', .1); R('gloss', ball(1.6, 10, 7).at(96, 109, 0), '#b3231c', .1); R('sky', on('e', sheet(900, 450), 0, -120, -90), '#ffffff', .1)


def windows(L, side, rng):
    for sd, (u0, u1, y0, y1) in (('e', (side['z0'], side['z1'], side['y0'], side['y1'])), ('s', (-SWIN[1], -SWIN[0], SWIN[2], SWIN[3]))):
        w, h, u, m = u1 - u0, y1 - y0, (u0 + u1) / 2, (y0 + y1) / 2; W = lambda mt, g, t='#dfe0d2', k=.7: R(mt, on(sd, g, u), t, k)
        W('blocks' if False else 'satin', frame(w, h, [(0, 0), (0, -8)]).at(0, m)); W('satin', frame(w + 9, h + 9, [(0, 0), (0, 1.6), (.5, 2), (4, 2), (4.5, 1.2), (4.5, 0)]).at(0, m)); W('satin', frame(w, h, [(0, 0), (0, 2), (2.6, 2), (3, 1.4), (3, 0)]).at(0, m, -7)); W('satin', box(1.8, h - 4, 1.6, .2, 1).at(0, y0 + 2, -6.6)); W('satin', box(w - 4, 1.6, 1.4, .2, 1).at(0, m - .8, -6.4)); W('beam', box(w + 12, 1.8, 10, .3, 1).at(0, y0 - 1.8, 3), '#cfcac0')
    R('sky', on('s', sheet(420, 260), -48, -40, -60), '#ffffff', .1)
    for i, (x, r, c) in enumerate(((28, 3.4, '#b5623f'), (40, 2.6, '#8fa09a'), (68, 3, '#b5623f'))):   # seedlings and a jar on the sill
        q = put(x, SWIN[2], Z - 4.6, i, 1); R('peel', q(lathe([(0, 0), (r * .7, 0), (r, r * 1.6), (r * 1.1, r * 1.6), (r * 1.1, r * 2), (r * .95, r * 2), (0, r * 1.7)], 18)), c, .4)
        for k in range(9): a = k * 2.4; R('satin', q(tube([(0, r * 1.7, 0), (math.cos(a) * r * .5, r * 1.7 + 3, math.sin(a) * r * .5), (math.cos(a) * r * 1.3, r * 1.7 + rng.uniform(3, 6), math.sin(a) * r * 1.3)], [.2, .5, .1], 4)), G.pick(rng, ['#5b8a3a', '#4a7a35', '#6d9a48']), .15)
    G.jar(R, put(55, SWIN[2], Z - 4.4, 0, 1), 2.6, 6.4, '#b08b52', '#c8a24a', rng)


def hanging(rng):
    """Under the roof: canoe and ladder on the ties, two enamel lamps, skis, a sledge."""
    G.canoe(R, lambda g: g.at(0, 0, 0, s=K).at(-34, TIE + 9.4, 56, ry=.03)); G.ladder(R, lambda g: g.at(0, 0, 0, s=K).at(10, TIE + 9.2, -46, ry=-.04), 460, 40, 13)
    for i, c in enumerate(('#b5321f', '#2f5a7a')): R('gloss', box(120, .8, 5, .3, 1).at(-70, TIE + 9 + i * .9, -84 + i * 5, ry=.02 * i), c, .4)
    for x in (-60, 78):
        R('rubber', rod((x, 126, 6), (x, RIDGE - 6, 6), .28, 5), '#23262b', .1); s = lathe([(11.4, 0), (11.7, .4), (10.6, 3), (6, 6.4), (2.8, 8), (2.4, 11), (0, 11.4)], 24); R('gloss', s.at(x, 115.4, 6), '#3f5f52', .7); R('gloss', flip(lathe([(11.4, .05), (10.3, 2.8), (5.8, 6), (0, 7)], 24)).at(x, 115.4, 6), '#f6f1e2', .6); R('glow', ball(2.5, 14, 9).at(x, 113.8, 6), '#ffffff', .2)


def westside(rng):
    """Paint shelf, the step and door into the house."""
    # Shelf unit: x -190..-170, z -86..4
    xs, za, zb = (-189, -170.6), -86, 4; ys = (9, 34, 59, 84, 109); q = lambda m, g, t, w=.7: R(m, g, t, w)
    for x in (-171.4, -188):
        for z in (za + 1, -41, zb - 1): q('beam', box(2.6, 118, 2.6, .2, 1).at(x, 0, z), '#bdb8b0', .5)
    for y in ys: q('ply', box(19, 1.4, 90, .15, 1).at(-179.6, y - 1.4, -41), '#e0c49a', .8)
    pal = ['#3f6f8a', '#c8892c', '#efeae0', '#5f7f5a', '#a8402c', '#d8b02c', '#6a5a7a', '#8fa58a', '#7a3a2a']; k = 0
    for i, y in enumerate(ys):
        z = za + 6
        while z < zb - 8:
            kind = 'tin' if i in (1, 3) else G.pick(rng, ['tin', 'tin', 'box', 'jar', 'small', 'gap']) if i else G.pick(rng, ['box', 'tin', 'crate'])
            if kind == 'gap': z += 7
            elif kind in ('box', 'crate'):
                w, h = rng.uniform(16, 24), rng.uniform(12, 18)
                if z + w > zb - 3: break
                qq = put(-179.6, y, z + w / 2, PI / 2, 1); G.carton(R, qq, w, h, 16, rng, kind == 'crate'); (label(R, int(rng.integers(4)), w * .7, w * .7 * .66, -171.5, y + 1.6, z + w / 2, PI / 2) if h > 13 else None); z += w + 2
            elif kind == 'jar': G.jar(R, put(-176, y, z + 3, z, 1), 3, 8, G.pick(rng, ['#8d9196', '#b08b52', '#6f7276']), '#c8a24a', rng, False); z += 7.4
            else: r = 5.3 if kind == 'tin' else 3.4; G.tin(R, put(-176 + rng.uniform(-1.5, .5), y, z + r, 0, 1), r, r * 2.15, G.pick(rng, pal), None, 11, rng.uniform(-1.2, 1.2)); (G.tin(R, put(-176, y + r * 2.15 + .1, z + r, 0, 1), r, r * 2.15, G.pick(rng, pal), None, 11, rng.uniform(-1.2, 1.2)) if rng.random() < .3 and i in (1, 3) and r > 5 else None); z += 2 * r + rng.uniform(.5, 2.4); k += 1
    q('gloss', box(12, 9, 18, 1, 2).at(-179, 118.4 - 8, -70), '#b5321f', .4) if False else None
    # Door into the house, one step up (local u runs along -z)
    D = lambda m, g, u=0, y=0, out=0, t='#ffffff', w=.7, **k: R(m, on('w', g, u, y, out, **k), t, w); u = -93
    D('satin', box(44, 119, 2.6, .3, 1), u, 9, -2, '#7f9a94', .9); [D('satin', frame(16, h, [(0, 0), (.3, .5), (1, .6), (1.8, -.3), (2.8, .1)]), u + d, 9 + yy, .7, '#7f9a94', .4) for d in (-9.6, 9.6) for yy, h in ((32, 42), (84, 50))]
    D('satin', Geo([], []) if False else frame(54, 128, [(0, 0), (0, 2.4), (.5, 3), (4, 3), (5, 1.6), (5, -4)]), u, 9 + 59 + .5, 0, '#e6e2d6', .6); D('chrome', ball(1.8, 16, 9), u - 17, 60, 3.4, '#c9a765', .3); D('chrome', cyl(2.2, 2.2, .3, 16, .05), u - 17, 61.8, 1, '#c9a765', .1, rx=PI / 2)
    D('concrete', box(50, 9, 19, .7, 2), u, 0, 9.4, '#bdb6aa', .9); D('wool', box(34, .7, 11, .2, 1), u, 9, 9.6, '#6b5a42', .6)


def southside(rng):
    """Along the wall opposite the bench, out of the bikes' reach: cartons, sheeted cupboard, garden tools, ladder on hooks, soil, boots."""
    S = lambda m, g, t='#ffffff', w=.7: R(m, g, t, w); G.drape(S, put(52, 0, 137.5, 0, 1), 58, 44, 20, 4, '#cfc8b6', lambda x, z: 5 * math.exp(-((x + 14) ** 2 + z * z * 2) / 60))
    for x, y, z, w, h, d, r, o, l in ((-122, 0, 137, 32, 24, 23, .05, False, 0), (-121, 24.05, 138, 27, 18, 20, -.08, False, 2), (-158, 0, 137, 30, 20, 23, -.04, True, 1), (112, 0, 137, 30, 20, 22, .06, False, 3)):
        G.carton(S, put(x, y, z, r, 1), w, h, d, rng, o); label(S, l, w * .6, w * .4, x - .4, y + 2.4, z - d / 2 - .22 - abs(r) * w * .3, PI + r)
    G.boots(S, put(-136, 0, 130, PI + .3, .62)) if False else None
    for kind, x, l, lean in (('spade', 146, 108, .16), ('rake', 160, 112, .13), ('fork', 172, 104, .17), ('broom', 132, 104, .13)): g_ = lambda g, x=x, lean=lean: g.at(0, 0, 0, s=K).at(0, 0, 0, rx=lean).at(x, .1, 134 if kind != 'rake' else 135); G.garden(S, g_, kind, l)
    S('art_garsoil', sheet(17, 23, 5, 6, lambda x, y, z: (x, y, 2.4 * math.cos(x / 17 * PI) * math.sin(y / 23 * PI) ** .5 + .15)).at(0, 0, 0, ry=PI).at(88, 1.6, 134.2 - 4.4), '#ffffff', 1.0); S('gloss', cushion(20, 26, 9, 2, 8).at(88, 0, 134.6), '#3f6b3a', .7)
    # Aluminium ladder on two hooks, bicycle tube, sledge
    G.ladder(S, lambda g: g.at(0, 0, 0, s=K).at(0, 0, 0, rx=PI / 2).at(-96, 108, Z - 7), 260, 36, 9, 'zinc', '#d8d8d4'); [S('metal', tube([(x, 122, Z - 5), (x, 118, Z - 9), (x, 121, Z - 10)], .6, 6), '#3a3d41', .2) for x in (-150, -42)]
    # North-east corner: broom leaning, garden canes in a bin, rolled carpet. Pump by the bicycle's wall
    N = S; N('zinc', lathe([(0, 0), (8.6, 0), (10.6, 26), (11, 26.4), (10.4, 26.2), (9.4, 10), (0, 8)], 26).at(178, 0, -118), '#c9cbc8', .6); [N('oak', rod((178 + rng.uniform(-4, 4), 9, -118 + rng.uniform(-4, 4)), (178 + rng.uniform(-9, 9), rng.uniform(60, 88), -122 + rng.uniform(-8, 4)), .5, 6), G.pick(rng, ['#c9b27a', '#b99a5a', '#8a6a40']), .2) for _ in range(9)]
    N('wool', tube([(181, 0, -141), (182, 60, -143.6), (182, 74, -144)], 5.6, 16), '#8a4a38', .5); N('wool', tube([(182, 73.9, -144), (182, 74.2, -144)], 3.4, 12), '#5a4638', .1)
    G.reel(S, put(-176, 0, 128, .8, .62)); G.pump(P, put(30, 0, 128, .5, .625))


def robot():
    """Wind-up tin robot, 7.5 high, feet on y 0, facing -z."""
    M = lambda m, g, t='#ffffff': geo.add('robot', m, g, t, 1); B, D, Y = '#6f8f98', '#b3321f', '#e0b02c'
    for s in (-1, 1): M('gloss', box(1.3, .7, 2.2, .2, 2).at(s * .85, 0, -.2), D); M('gloss', box(.95, 1.5, 1.1, .15, 1).at(s * .85, .6, 0), B); M('gloss', cyl(.42, .42, .5, 12, .08).at(0, 0, 0, rz=PI / 2).at(s * 1.72 + .25, 4.1, 0), Y); M('gloss', tube([(s * 1.85, 4.1, 0), (s * 1.95, 3, -.1), (s * 1.9, 2.3, -.7)], .32, 8), B); M('gloss', lathe([(.18, -.35), (.5, -.35), (.5, .35), (.18, .35), (.18, -.35)], 12).at(0, 0, 0, rz=PI / 2).at(s * 1.9, 2.1, -1), D)
    M('gloss', box(3, 2.9, 2.1, .25, 2).at(0, 2, 0), B); M('gloss', box(2.2, 1.5, .2, .08, 1).at(0, 3, -1.08), '#e9e2d2'); [M('gloss', cyl(.24, .24, .14, 10, .03).at(0, 0, 0, rx=-PI / 2).at(-.65 + i * .65, 4.1 - .0, -1.12), (D, Y, '#3f7a45')[i]) for i in range(3)]; M('metal', cyl(.42, .42, .1, 16, .02).at(0, 0, 0, rx=-PI / 2).at(0, 3.45, -1.16), '#c9ccd0')
    M('gloss', cyl(.6, .6, .3, 14, .05).at(0, 4.9, 0), '#c9ccd0'); M('gloss', box(2.1, 1.5, 1.8, .3, 2).at(0, 5.15, 0), B); [M('gloss', ball(.3, 12, 8).at(s * .48, 5.7, -.86), Y) for s in (-1, 1)]; M('gloss', box(1.1, .22, .12, .04, 1).at(0, 5.36, -.9), '#23262b'); M('metal', rod((0, 6.6, 0), (0, 7.2, 0), .09, 6), '#c9ccd0'); M('gloss', ball(.2, 10, 6).at(0, 7.1, 0), D)
    M('chrome', rod((0, 3.5, 1), (0, 3.5, 1.8), .14, 8), '#c9a765'); [M('chrome', lathe([(.2, -.08), (.5, -.08), (.5, .08), (.2, .08), (.2, -.08)], 12).at(0, 0, 0, rz=PI / 2).at(0, 3.5 + s * .5, 2), '#c9a765') for s in (-1, 1)]


def start(rd):
    """The start gantry: two stacks of tins, a yardstick across them, the banner on it."""
    o, r, t = rd.P[2], rd.R[2], rd.T[2]; up = np.array([0, 1, 0.]); B = lambda m, g, c='#ffffff', w=.8: P(m, basis(g, np.array([o[0], 0, o[2]]), r, up, -t), c, w); W = 7.9
    for sd, cs in ((-1, ('#3f6f8a', '#d8b02c', '#a8402c')), (1, ('#d8b02c', '#a8402c', '#5f7f5a'))):
        for i, c in enumerate(cs): G.tin(lambda m, g, t_='#ffffff', w=1.: B(m, g, t_, w), put(sd * W + (.12 if i % 2 else -.1), i * 3.72, 0, i + sd, .27), 6.5, 13.7, c, None, 20, i * 2.1)
    B('oak', box(20, .35, 1.7, .06, 1).at(0, 11.1, 0), '#e8c98a'); [B('matte', rect(-9.6 + i * .6, -9.52 + i * .6, .3 if i % 5 else .0, .85, 11.46), '#3a2a18', .1) for i in range(33)]
    B('ply', box(14, 3.6, .4, .06, 1).at(0, 7.5, 0), '#e0c090'); B('art_start', sheet(13.6, 3.3).at(0, 7.65, .23), '#ffffff', 1.4); B('art_start', sheet(13.6, 3.3).at(0, 7.65, -.23, ry=PI), '#ffffff', 1.4); [B('matte', rod((x, 11, .1), (x, 13.4 - 2.2, .1), .12, 5), '#efe6d2', .1) for x in (-6, 6)]; [B('matte', tube([(x, 7.6, .3), (x, 11.55, .95), (x, 11.55, -.95), (x, 7.6, -.3)], .1, 4), '#efe6d2', .1) for x in (-6.2, 6.2)]


def build(L):
    rng = np.random.default_rng(23); rd = Road(L); ground(L, rd, rng); lines(L, rd, rng); course(L, rd, rng); spilt(L, rd, rng); springs(L, rd); start(rd); robot()
    track_props({**L, 'chevrons': [c for c in L['chevrons'] if not (c['x'] < -58 and abs(c['z']) < 40)], 'supports': [], 'braces': []}, rd, rng, False)
    furniture(L, rng); things(L, rd, rng); shell(L, rng)
