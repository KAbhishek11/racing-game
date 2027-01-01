"""Deep Freeze: toy bikes in and round the open chest freezer of the ice cream van. Cold blue light down in the ice, warm evening light over the counters.
Course and solids live in src/races/freezer.ts (PROPS names every one of them); the van, its freezer and most of what stands about come from van.py and van_props.py."""
import json, math, os, numpy as np
import geo, van
from road import Road, basis, track_props, spills, springs, decal
from geo import Geo, box, cushion, lathe, cyl, ball, tube, slab, sheet, join, lin
from room_dining import quad, frame, flip
from room_kitchen import soft, rod, rect, strip
from van_props import cut, disc

PI = math.pi
PANO = (-66, -38, 66)
MATS = {**van.MATS, 'stick': ('birch', 24, .62, 0, .5), 'liner': ('plaster', 40, .66, 0, .12), 'board': ('oak', 60, .5, 0, .4), 'snow': ('frost', 26, .6, 0, 1), 'ice': (None, 30, .05, 0, 0), 'wire': (None, 30, .26, .9, 0), 'print': (None, 30, .42, 0, 0)}
ART = {**van.ART, 'art_frzboard': '#c9b48e', 'art_frzbox': '#b9854a'}
SUN, SKY, AMBIENT = van.SUN, van.SKY, van.AMBIENT
SNOW, DECK, RIM = -58, -24, 3
A0, A1, B0, B1 = van.INNER   # inside of the freezer: x from, to, z from, to
STAIN = ['#d8455c', '#e8832a', '#8a3f86', '#5c9a3c', '#3f7fb4', '#c8323c']


def data():
    f = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '.cache', 'layout', 'freezer.json'); return json.load(open(f)) if os.path.exists(f) else None
def lap_views(stops):
    """Cameras where the chase camera would be."""
    L = data()
    if not L: return []
    rd = Road(L); at = lambda s, h: tuple(float(x) for x in rd.at(s % (rd.n * rd.ds), .4, 0) + (0, h, 0)); return [(at(s - 8.5, 4.6), at(s + 8, 1.2), 62) for s in stops]
VIEWS = lap_views((4, 46, 89, 150, 215, 290, 344, 424, 504, 594, 630, 674, 754, 824, 874, 934, 1004, 1074, 1134, 1174, 1234, 1324, 1374, 1444, 1514, 1594, 1676)) + [((96, 44, 100), (0, -8, 16), 66), ((8, -30, -60), (14, -30, 40), 70), ((40, 70, 60), (-90, -30, 70), 60), ((-88, -34, 96), (-60, -54, 20), 78), ((-104, -16, -8), (-60, -44, 110), 78), ((30, 60, -110), (0, 0, 120), 70), ((-30, 50, 175), (-75, -10, 0), 70)]


def lamps(L):
    """The freezer's own two strip lamps under the rim, a small one at each end low down, and the light of the shop."""
    m = (B0 + B1) / 2; cold = [.28, .56, 1]
    return [{**q, 'radiance': q['radiance'] * .45} for q in van.lamps(L, 'shop')] + [dict(type='area', pos=(A1 - 2.2, -3.4, m), size=(150, 2.6), dir=(-.75, -1, 0), color=cold, radiance=28), dict(type='area', pos=(A0 + 2.2, -30, m), size=(150, 2.2), dir=(.8, -1, 0), color=cold, radiance=17),
            dict(type='area', pos=(-70, -39, B1 - 2.4), size=(62, 2.6), dir=(0, -.6, -1), color=[.26, .54, 1], radiance=21), dict(type='area', pos=(-70, -9, B0 + 2.4), size=(62, 2.4), dir=(0, -1, .5), color=cold, radiance=18)]


T = lambda m, g, t='#ffffff', w=1.4: geo.add('track', m, g, t, w)
P = lambda m, g, t='#ffffff', w=1.0: geo.add('props', m, g, t, w)
R = lambda m, g, t='#ffffff', w=.7: geo.add('room', m, g, t, w)


def section(rd, i0, i1, prof, step=2, cap=True):
    """Solid swept along the frames. prof(i) lists (sideways, height above the road) round it, clockwise seen from behind."""
    idx = list(range(i0, i1, step)) + [i1]; m = len(prof(i0)); v = [rd.P[i % rd.n] + rd.R[i % rd.n] * d + rd.U[i % rd.n] * h for i in idx for d, h in prof(i)]; f = []
    for a in range(len(idx) - 1): f += [(a * m + k, a * m + (k + 1) % m, a * m + m + (k + 1) % m, a * m + m + k) for k in range(m)]
    if cap: f += [tuple(range(m))[::-1], tuple((len(idx) - 1) * m + k for k in range(m))]
    return Geo(v, f)
def facing(g, i, want):
    """Turned over if face i does not look along `want`."""
    q = g.v[list(g.f[i])]; return g if np.cross(q[1] - q[0], q[2] - q[0]) @ np.array(want) > 0 else Geo(g.v, [f[::-1] for f in g.f])


# ---------------------------------------------------------------- roads
def sticks(rd, a, b, rng, rails=True, W=6.1, girder=1.5):
    """A deck of lolly sticks glued side by side across two long girders, some still stained by what was on them, with a rail of more sticks down both sides."""
    ds = rd.ds; s = a * ds; end = b * ds; wood = lin('#e6cfa2')
    while s < end - .5:
        w = min(rng.uniform(1.84, 2.0), end - s); i = int(s / ds) % rd.n; L = W + rng.uniform(-.18, .22); o = rng.uniform(-.16, .16); y = rng.uniform(-.065, -.03); q = rng.uniform(-.05, .05)
        rim = [(-L, .3 * w), (-L + .35, .06 * w), (L - .35, .06 * w), (L, .3 * w), (L, .72 * w), (L - .35, .97 * w), (-L + .35, .97 * w), (-L, .72 * w)]; sink = -.09
        inner = [(d * .5, t) for d, t in ((-L * 2 + 2, .06 * w), (L * 2 - 2, .06 * w), (L * 2 - 2, .97 * w), (-L * 2 + 2, .97 * w))]
        v = [rd.at(s + t + q * d / L, d + o, y) for d, t in rim] + [rd.at(s + t + q * d / L, d + o, y - .26) for d, t in rim]; f = [(0, 1, 6, 7), (1, 2, 5, 6), (2, 3, 4, 5)] + [(k, 8 + k, 8 + (k + 1) % 8, (k + 1) % 8) for k in range(8)]
        g = facing(Geo(v, f), 1, rd.U[i]); g.uv = np.array([(rim[c % 8][0], rim[c % 8][1] + (.26 if c > 7 else 0)) for face in g.f for c in face])   # the grain runs along each stick, round the bends too
        k = rng.uniform(.86, 1.06); col = np.tile(wood * k * np.array([1, rng.uniform(.96, 1.01), rng.uniform(.9, 1)]), (16, 1))
        if rng.random() < .3:
            c = lin(STAIN[int(rng.integers(len(STAIN)))]); e = [0, 1, 6, 7, 8, 9, 14, 15] if rng.random() < .5 else [2, 3, 4, 5, 10, 11, 12, 13]; col[e] = col[e] * .35 + c * .65
        T('stick', g, np.clip(col, 0, 1), 1.); s += w
    T('stick', section(rd, a, b, lambda i: [(-5.4, -.62), (-5.4, -.3), (5.4, -.3), (5.4, -.62)], 4), '#a98a5c', .5)
    for sd in (-1, 1): T('stick', section(rd, a, b, lambda i, sd=sd: [(sd * 4.2 - .5, -.6 - girder), (sd * 4.2 - .5, -.6), (sd * 4.2 + .5, -.6), (sd * 4.2 + .5, -.6 - girder)], 5), '#cdae78', .5)
    if not rails: return
    for sd in (-1, 1):
        k = a; n = 0
        while k < b - 3:
            e = min(b, k + int(rng.integers(10, 13))); off = sd * (5.86 + .17 * (n % 2)); h = .55 + rng.uniform(-.06, .06); c = '#e2c794' if rng.random() < .75 else ['#e79aa8', '#f0b878', '#a9c8dc', '#b9d3a0'][int(rng.integers(4))]
            T('stick', section(rd, k, e, lambda i: [(off - .1, h), (off - .1, h + 1.02), (off + .1, h + 1.02), (off + .1, h)], 4), c, .55)
            j = k + 1; T('stick', section(rd, j, j + 1, lambda i: [(sd * 6.16 - .11, -1.5), (sd * 6.16 - .11, 2.0), (sd * 6.16 + .11, 2.0), (sd * 6.16 + .11, -1.5)], 1), '#d8bb84', .3); k = e - 1; n += 1


def carton_road(rd, a, b, rng, tint='#dfe5e6', bands=True):
    """A flattened carton bent along the road, its two long flaps folded up, white frost along the folds."""
    fold = lambda i: 1.7 * min(1, max(.02, (i - a) / 5), max(.02, (b - i) / 5) if i > a + 5 else 1)
    T('liner', section(rd, a, b, lambda i: [(-6.5, -.4), (-6.6, fold(i)), (-6.2, fold(i)), (-6.0, .02), (-5.5, -.03), (5.5, -.03), (6.0, .02), (6.2, fold(i)), (6.6, fold(i)), (6.5, -.4)], 3), tint, 1.6)
    if bands:
        for i in range(a + 14, b - 6, 26): T('satin', strip(rd, i * rd.ds, i * rd.ds + 2.3, -5.5, 5.5, .0, 1.2), '#c08c52', .5)   # parcel tape over the joints
    for sd in (-1, 1): T('snow', section(rd, a + 2, b - 2, lambda i, sd=sd: [(sd * 5.95 - .55, -.02), (sd * 5.95 - .1 * sd, .34 + .16 * math.sin(i * .9) + .1 * math.sin(i * .37)), (sd * 5.95 + .3, .5), (sd * 5.95 + .3, -.02)] if sd > 0 else [(-6.25, -.02), (-6.25, .5), (-5.95 + .1, .34 + .16 * math.sin(i * .8) + .1 * math.sin(i * .31)), (-5.4, -.02)], 3), '#f4fafd', .5)


def lolbox(x, y, z, w, h, d, kind=0, ry=0., rx=0., page='props', k=1., top=True):
    """Box of lollies, lying: w x h x d, print on its lid and all round."""
    add = lambda m, g, t='#ffffff', q=.8: geo.add(page, m, g.at(0, 0, 0, rx).at(x, y, z, ry=ry), t, q * k); u = kind / 4; col = ['#2f7fae', '#d8455c', '#e9b43a', '#4fa38b'][kind]
    add('print', box(w, h, d, .16, 1), col, .4); side = lambda W: cut(sheet(W - .3, h - .3), u + .002, .006, u + .248, .222)
    for r, W, o in ((0, w, d), (PI, w, d), (PI / 2, d, w), (-PI / 2, d, w)): add('art_frzbox', side(W).at(0, .15, o / 2 + .02).at(0, 0, 0, ry=r), '#ffffff', .6)
    if top: add('art_frzbox', cut(sheet(w - .3, d - .3).at(0, -(d - .3) / 2, 0), u + .002, .232, u + .248, .998).at(0, 0, 0, rx=-PI / 2).at(0, h + .02, 0), '#ffffff', .8)


def course(L, rd, rng):
    S = {s['id']: (s['i0'], s['i1']) for s in L['surfaces']}; gaps = [i for i in range(rd.n) if rd.fr[i]['gap'] != rd.fr[i - 1]['gap']]; lip1, land1, lip2, land2 = gaps[0] - 1, gaps[1], gaps[2] - 1, gaps[3]
    # The old price board across the aisle: a frame of dark wood round the painted panels, a tapered strip of steel up to each end
    a, b = S['bridge']; mid = [i for i in range(a, b) if rd.P[i][1] > 1.68]; a1, b1 = mid[0], mid[-1]; T('board', section(rd, a1, b1, lambda i: [(-6.7, -1.62), (-6.7, .95), (-6.45, 1.15), (-5.95, 1.15), (-5.7, .9), (-5.7, -.03), (5.7, -.03), (5.7, .9), (5.95, 1.15), (6.45, 1.15), (6.7, .95), (6.7, -1.62)], 5), '#8a6448', 1.2)
    st = list(range(a1 + 1, b1 - 1, 5)) + [b1 - 1]; v = [rd.at(s * rd.ds, d, -.01) for s in st for d in (-5.7, 5.7)]; f = [(2 * k, 2 * k + 1, 2 * k + 3, 2 * k + 2) for k in range(len(st) - 1)]; q = lambda k, d: (d, (st[k] - st[0]) / (st[-1] - st[0])); g = Geo(v, f, np.array([c for k in range(len(st) - 1) for c in (q(k, 0), q(k, 1), q(k + 1, 1), q(k + 1, 0))], float)); T('art_frzboard', g, '#ffffff', 2.2)
    for i in (a1 + 30, a1 + 72): T('board', section(rd, i, i + 4, lambda i: [(-6.3, -2.9), (-6.3, -1.6), (6.3, -1.6), (6.3, -2.9)], 2), '#7a573e', .4)
    for i0, i1 in ((a - 3, a1), (b1, b + 3)): T('steel', section(rd, i0, i1, lambda i: [(-6.2, -(rd.P[i % rd.n][1] - .1) - .06), (-6.2, .0), (6.2, .0), (6.2, -(rd.P[i % rd.n][1] - .1) - .06)], 2), '#dfe3e4', 1)
    # Kicker on the worktop
    sticks(rd, S['kicker'][0] + 1, lip1, rng, girder=.4)
    for z, n in ((-29, 2), (-37, 1)):
        i = min(range(S['kicker'][0], lip1), key=lambda i: abs(rd.P[i][2] - z)); h = rd.P[i][1] - 1.15
        if h > .5: lolbox(-98, 0, z, 11, h, 5.4, 1, page='props')
    # The long landing along the back wall, hung from the rim by bent wire
    e = S['landing'][1]; sticks(rd, land1, e + 2, rng)
    for z in (6, 24, 42, 60, 76):
        i = min(range(land1, e), key=lambda i: abs(rd.P[i][2] - z)); y = rd.P[i][1] - 2.5; T('wire', tube(soft([(-112, 1.4, z), (-112, 3.5, z), (-106.6, 3.6, z), (-105.6, 1.5, z), (-105.4, y + 3, z), (-105, y - .2, z), (-103, y - .5, z), (-91.4, y - .5, z), (-90.6, y + .4, z), (-90.8, y + 2.4, z)], 3), .42, 7), '#d3dade', .5)
    basket(L, rd, rng, S); jump(L, rd, rng, S, lip2, land2); chute(L, rd, rng, S); climb(L, rd, rng, S)


def basket(L, rd, rng, S):
    """Wire basket across the far end of the freezer, full of lolly boxes; a flattened carton lies on them as the road round."""
    x0, x1, z0, z1, y0 = A0 + 1.9, A1 - 1.9, 102, 147.4, DECK - 13.2; W = lambda p, r=.3, t='#cfd8dd': P('wire', tube(p, r, 6), t, .25)
    for y, r in ((y0, .42), (y0 + 5, .3), (y0 + 10, .3)): W([(x0, y, z0), (x1, y, z0), (x1, y, z1), (x0, y, z1), (x0, y, z0)], r)
    for z in np.linspace(z0, z1, 12):
        W([(x0, -1.5, z), (x0, y0, z), (x1, y0, z), (x1, -1.5, z)])
    for x in np.linspace(x0, x1, 19)[1:-1]: W([(x, y0 + 10, z0), (x, y0, z0), (x, y0, z1), (x, -9, z1)])
    for x in (x0, x1): W([(x, -1.5, z0), (x, -1.5, z1)], .45); W([(x, -9, z0), (x, -9, z1)])
    W([(x0, -9, z1), (x1, -9, z1)], .4)
    for z in (z0 + 6, z1 - 6):
        for x, o in ((x0, -1), (x1, 1)): W(soft([(x, -1.5, z), (x, 2, z), (x + o * 1.2, 3.7, z), (x + o * 6.4, 3.7, z), (x + o * 7.6, 1.2, z)], 3), .45)
    # two layers of boxes, four across and two deep, one a little out of line
    n = 0
    for lay, yy in enumerate((y0 + .5, y0 + 6.4)):
        for i in range(4):
            for j in range(2): lolbox(x0 + 9 + i * 17.65 + rng.uniform(-.2, .2), yy, z0 + 12 + j * 22.4 + rng.uniform(-.2, .2), 17, 5.7, 21.6, (i + 2 * j + lay * 3) % 4, rng.uniform(-.015, .015), k=.9 if lay else .45, top=lay == 1); n += 1
    a, b = S['terrace']; carton_road(rd, a + 1, b, rng)
    # On top, in the middle of the bend, what carries the last ramp
    lolbox(-69, DECK - .3, 119, 12, 6.2, 15, 2, .05); lolbox(-69.2, DECK + 6.1, 119, 11.6, 6.2, 14.6, 0, -.04); lolbox(-68.8, DECK + 12.5, 119, 11.6, 5.6, 14.6, 1, .03)
    van.scoop(-84, DECK - .4, 112, r=3.2, flavour='strawberry', seed=4); van.lolly(-84, DECK + .3, 133, rx=-PI / 2, ry=-.1, col='#e8483f'); van.lolly(-57.5, DECK + .3, 128, rx=-PI / 2, ry=.05, col='#3f8fc4', tip='#f7f2e4')


def jump(L, rd, rng, S, lip, land):
    """From one stack of tubs to the next."""
    a = S['tub1'][0]; sticks(rd, a, lip, rng, girder=.5); e = S['tub2'][1]; sticks(rd, land, e + 1, rng, girder=.6); tub = lambda y, z, f, s=.88, lid=True, **k: van.tub(-42.6, y, z, ry=-PI / 2, s=s, flavour=f, lid=lid, **k)
    tub(SNOW, 92, 'mint'); tub(SNOW + 13.1, 92, 'vanilla'); lolbox(-42.8, SNOW + 26.2, 92, 15, 5.7, 21, 0)
    tub(SNOW, 53.6, 'chocolate', .8); tub(SNOW + 11.9, 53.6, 'strawberry', .8); lolbox(-42.8, SNOW + 23.8, 59.4, 13.5, 3.3, 7, 3)
    tub(SNOW, 27, 'lemon', .84); lolbox(-42.8, SNOW + 12.5, 27, 15, 5, 19, 1)


def chute(L, rd, rng, S):
    """Down round the end wall on another carton, that lies on boxes."""
    a, b = S['chute']; carton_road(rd, a + 1, b + 5, rng, '#d8dfe2')
    for k, (x, y, z, w, h, d, r) in enumerate(((-58, SNOW, -2.5, 19, 5.8, 17, .06), (-57.4, SNOW + 5.8, -3, 18, 5.6, 16.5, -.05), (-45, SNOW, 7, 14, 5.8, 14, .1), (-45, SNOW + 5.8, 7, 13.5, 5.8, 14, 0), (-75, SNOW, 2.5, 13, 5.4, 16, -.12))): lolbox(x, y, z, w, h, d, k % 4, r)
    # tin of wafer rolls that carries the turn above
    q = lambda m, g, t='#ffffff', w=.8: P(m, g.at(-61, SNOW, 13), t, w); q('gloss', lathe([(0, 0), (5.8, 0), (6, .3), (6, 1), (5.8, 1.2), (5.8, 24), (6, 24.2), (6.1, 26.2), (5.9, 26.6), (0, 26.6)], 34), '#c8a04a', 1.2); q('gloss', lathe([(5.86, 3), (5.86, 22)], 34), '#b5333f', 1.); q('gloss', lathe([(5.9, 5), (5.9, 5.7)], 34), '#f3dfae', .3); q('gloss', lathe([(5.9, 19.4), (5.9, 20.1)], 34), '#f3dfae', .3)
    for k in range(3): r = k / 3 * 2 * PI; van.cone(-61 + math.sin(r) * 5.95, SNOW + 9.5, 13 + math.cos(r) * 5.95, s=.42, page='props', w=.3)


def climb(L, rd, rng, S):
    """The two long ramps out, their steps of boxes, the tower under the upper one, and the way over the rim."""
    a, b = S['climb']; e = next(i for i in range(b, 0, -1) if rd.P[i][1] > .35); sticks(rd, a + 1, e, rng)
    for k, z in enumerate((86, 70, 54, 38, 22)):   # steps
        i = min(range(a, a + 110), key=lambda i: abs(rd.P[i][2] - (z + 7.4))); top = rd.P[i][1] - 2.2; n = max(1, round((top - SNOW) / 5.6)); one = (top - SNOW) / n
        for j in range(n): lolbox(-99.6 + rng.uniform(-.3, .3), SNOW + j * one, z, 14, one - .06, 15.2, (k + j * 2) % 4, rng.uniform(-.03, .03), k=.7, top=j == n - 1)
    y = SNOW
    for j, (h, w, d) in enumerate(((7, 11, 17), (7.2, 11, 16.6), (7, 10.8, 17), (7.2, 11, 16.8), (7.1, 10.8, 16.6), (6.6, 11, 17))): lolbox(-71.3 + rng.uniform(-.25, .25), y, 88 + rng.uniform(-.25, .25), w, h - .06, d, (j * 3 + 1) % 4, rng.uniform(-.035, .035), k=.7); y += h
    # beams between the tin, the steps and the tower, and struts down to the snow
    for x in (-72.4, -62.4): P('stick', tube([(x, -30.8, 10), (x, -11.4 - 2.6, 82)], .75, 4), '#cfb07a', .5)
    P('stick', box(33, 1.3, 2.2, .2, 1).at(0, 0, 0, rz=.14).at(-82.4, -36.6, 5), '#cfb07a', .4)
    for x, z, y in ((-74.6, 48, -23.4), (-60.2, 48, -23.4)):
        o = -1 if x < -67 else 1; P('stick', tube([(x + o * 5.4, SNOW, z + (22 if o < 0 else 16)), (x, y, z)], .7, 4), '#d3b57f', .4)


def boards(L, rd):
    """Corner boards of the bends in the air: clamped to the edge of the deck with two sticks, since a pole down to the snow would stand in the road below."""
    for c in (c for c in L['chevrons'] if hung(c)):
        k = min(range(rd.n), key=lambda i: abs(rd.P[i][0] - c['x']) + abs(rd.P[i][2] - c['z']) + 2 * abs(rd.P[i][1] - c['y'])); o = np.array([c['x'], c['y'], c['z']]); side = np.sign((o - rd.P[k]) @ rd.R[k]); Q = lambda m, g, t, w=.7: P(m, g.at(*o, ry=c['yaw']), t, w); back = np.array([math.sin(c['yaw']), 0, math.cos(c['yaw'])]) * -.3
        Q('gloss', box(3.7, 2.6, .3, 0).at(0, 1.0), '#22242b'); Q('art_chevR' if c['dir'] > 0 else 'art_chevL', sheet(3.4, 2.3).at(0, 1.15, .19), '#ffffff'); Q('gloss', lathe([(.2, -1.7), (.2, 1.6)], 6).at(0, 0, -.3), '#8b8f99')
        for y in (-.75, -1.35): P('stick', tube([tuple(o + back + (0, y, 0)), tuple(rd.at(k * rd.ds, side * 5.7, y))], .28, 4), '#d8bb84', .2)
hung = lambda c: SNOW + 3 < c['y'] < -1


# ---------------------------------------------------------------- snow, ice and what is spilt
def snow(L, rd, rng):
    """Snow over the bottom of the freezer, ridden flat along the road and banked up at its sides and against the walls."""
    low = np.array([p for p in rd.P if p[1] < SNOW + 1.2]); under = np.array([p for p in rd.P if p[1] < SNOW + 9]); wide = 5.5; nx, nz = 34, 70; xs, zs = np.linspace(A0 - .5, A1 + .5, nx), np.linspace(B0 - .5, B1 + .5, nz); ph = rng.uniform(0, 6.3, 8); v, col = [], []
    for z in zs:
        for x in xs:
            d = float(np.min(np.hypot(low[:, 0] - x, low[:, 2] - z))); t = max(0, min(1, (d - wide) / 3.2)); t = t * t * (3 - 2 * t); n = math.sin(x * .31 + ph[0]) * math.sin(z * .23 + ph[1]) + .6 * math.sin(x * .71 + z * .4 + ph[2]) + .5 * math.sin(z * .87 - x * .3 + ph[3]); fine = .3 * math.sin(x * 1.9 + ph[4]) * math.sin(z * 1.7 + ph[5])
            near = under[np.hypot(under[:, 0] - x, under[:, 2] - z) < 7.6][:, 1] - SNOW - .1; top = float(np.min(near - np.minimum(.8, near * .8))) + .03 if len(near) else 9; wall = max(0, 1 - min(x - A0, A1 - x, z - B0, B1 - z) / 7) ** 2; ridge = math.exp(-((d - 7.6) / 1.5) ** 2); y = .02 + .03 * fine + t * (.75 + .5 * n + .35 * fine + 3.8 * wall) + .75 * ridge * (1 + .4 * n + fine); v.append((x, SNOW + max(.0, min(y, top)), z))   # never up through a road that comes down to it
            c = lin('#f3f9fd') * (1 - .10 * (1 - t)) * np.array([1 - .06 * (1 - t), 1 - .02 * (1 - t), 1]); col.append(np.clip(c * (1 + .04 * n * t), 0, 1))
    g = Geo(v, [(j * nx + i + nx, j * nx + i + nx + 1, j * nx + i + 1, j * nx + i) for j in range(nz - 1) for i in range(nx - 1)]); T('snow', g, np.array(col), 1.6)
    def crystals(x, y, z, s, n, page='props'):
        for _ in range(n): a, q = rng.uniform(0, 2 * PI), rng.uniform(.1, .8); l = s * rng.uniform(.6, 1.5); geo.add(page, 'ice' if rng.random() < .5 else 'snow', lathe([(.0, 0), (.12 * l, .1 * l), (.1 * l, .78 * l), (0, l)], 5).at(0, 0, 0, rx=q * math.cos(a), rz=q * math.sin(a)).at(x + rng.uniform(-.7, .7) * s, y, z + rng.uniform(-.7, .7) * s), '#e3f2fa', .2)
    done = 0
    while done < 34:
        x, z = rng.uniform(A0 + 2, A1 - 2), rng.uniform(B0 + 2, B1 - 2)
        if np.min(np.hypot(under[:, 0] - x, under[:, 2] - z)) > 8.6: crystals(x, SNOW + .6, z, rng.uniform(1, 2.6), int(rng.integers(3, 5))); done += 1
    van.icicles('props', [(A1 - 1.2, .2, z) for z in np.arange(B0 + 6, B1 - 4, 5.3)] + [(A0 + 1.6, .2, z) for z in np.arange(B0 + 9, B1 - 50, 9.7)], 3, (2, 8)); van.icicles('props', [(-103 + 10 * (k % 2), rd.P[i][1] - 2.4, rd.P[i][2]) for k, i in enumerate(range(rd.n)) if rd.fr[i]['surf'] == 'wood' and rd.P[i][0] < -96 and -20 < rd.P[i][1] < -5 and i % 7 == 0], 5, (1.5, 5))


def puddle(rd, p, rng, m, col, h=.05, drops=12):
    """What has melted on the road, with the outline the physics knows. Kept thin: it is ridden through."""
    s, d, w, l = p['s'], p['d'], p['w'], p['len']; sup = lambda a: (abs(math.cos(a)) ** 2.4 + abs(math.sin(a)) ** 2.4) ** (-1 / 2.4); ph = rng.uniform(0, 6, 4); ang = [k / 48 * 2 * PI for k in range(48)]; edge = lambda a: .94 + .09 * math.sin(2 * a + ph[0]) + .07 * math.sin(3 * a + ph[1]) + .05 * math.sin(5 * a + ph[2]) + .04 * math.sin(9 * a + ph[3])
    ring_ = lambda q, y: [(math.cos(a) * sup(a) * w * edge(a) * q, math.sin(a) * sup(a) * l / 2 * edge(a) * q, y) for a in ang]; T(m, decal(rd, s, d, [[(0, 0, h)], ring_(.5, h), ring_(.85, h * .9), ring_(.96, h * .55), ring_(1, 0)], .03), col, 1.1)
    for _ in range(drops):
        a, q, r = rng.uniform(0, 2 * PI), rng.uniform(1.1, 1.5), rng.uniform(.12, .45)
        if abs(d + math.cos(a) * w * q) < 5.1: T(m, decal(rd, s + math.sin(a) * l / 2 * q, d + math.cos(a) * w * q, [[(0, 0, .05)], [(math.cos(t) * r, math.sin(t) * r, 0) for t in np.linspace(0, 2 * PI, 11)[:-1]]], .025), col, .2)


def spilt(L, rd, rng):
    for p in L['patches']:
        if p['kind'] == 'flour': spills({'patches': [p]}, rd, rng)
        elif p['kind'] == 'ice': puddle(rd, p, rng, 'ice', '#a9d3e8', .05, 6); [T('satin', strip(rd, p['s'] + a, p['s'] + a + l, b, b + .09, .085, 1.2), '#f2fafe', .2) for a, l, b in ((-9, 7, -1.2), (-4, 9, .9), (2, 8, -2.6), (-11, 6, 2.2), (5, 6, 1.7), (-2, 5, -.2))]
        elif p['kind'] == 'milk': puddle(rd, p, rng, 'ice' if rd.P[int(p['s'] / rd.ds)][1] < -1 else 'gloss', '#c3dfec' if rd.P[int(p['s'] / rd.ds)][1] < -1 else '#f3b2bf')
        else:
            for _ in range(110):   # sprinkles: little sugar sticks
                a, q = rng.uniform(0, 2 * PI), math.sqrt(rng.random()) * 1.05; o = rd.at(p['s'] + math.sin(a) * p['len'] / 2 * q, p['d'] + math.cos(a) * p['w'] * q, .1); P('gloss', tube([(-.42, 0, 0), (.42, 0, 0)], .13, 5).at(*o, ry=rng.uniform(0, 6)), van.SPRINKLE[int(rng.integers(6))], .1)


# ---------------------------------------------------------------- what stands about
def penguin():
    """Wind-up tin penguin, 7 high, feet on y 0, facing -z."""
    M = lambda m, g, t='#ffffff': geo.add('penguin', m, g, t, 1); B, W, O = '#23303a', '#f4f1e6', '#e88a24'
    body = lathe([(0, .5), (1.2, .55), (1.75, 1.3), (1.95, 2.6), (1.75, 3.9), (1.25, 4.9), (1.2, 5.3), (1.32, 5.9), (1.1, 6.6), (.6, 6.98), (0, 7.08)], 26); a = np.arctan2(body.v[:, 0], -body.v[:, 2]); y = body.v[:, 1]; belly = (np.abs(a) < 1.0 - .16 * np.maximum(0, y - 3.6)) & (y > .8) & (y < 5.0); face = (np.abs(np.abs(a) - .5) < .42) & (y > 5.2) & (y < 6.4); M('gloss', body, np.where((belly | face)[:, None], lin(W), lin(B)))
    M('gloss', lathe([(.42, 0), (.34, .3), (0, 1.0)], 10).at(0, 0, 0, rx=-PI / 2).at(0, 5.72, -1.16), O); [M('gloss', ball(.2, 10, 7).at(s * .52, 5.85, -1.14), '#101418') for s in (-1, 1)]
    for s in (-1, 1): M('gloss', box(1.35, .5, 2.2, .2, 2).at(s * .8, 0, -.45), O); M('gloss', slab([(-.2, 0), (.5, .2), (.75, 1.6), (.35, 2.7), (-.15, 2.6)], .28, .1).at(0, 0, 0, ry=PI / 2).at(0, 0, 0, rz=s * .3).at(s * 1.95, 1.75, .2), B)
    M('gloss', lathe([(1.26, 0), (1.5, .1), (1.5, .55), (1.24, .65)], 22).at(0, 4.75, 0), '#c8323c'); M('gloss', box(.62, 1.7, .3, .1, 1).at(.55, 3.3, -1.55, rx=-.14), '#c8323c')
    M('chrome', rod((0, 2.8, 1.8), (0, 2.8, 2.7), .14, 8), '#c9a765'); [M('chrome', lathe([(.22, -.08), (.52, -.08), (.52, .08), (.22, .08), (.22, -.08)], 12).at(0, 0, 0, rz=PI / 2).at(0, 2.8 + s * .52, 2.9), '#c9a765') for s in (-1, 1)]


def start(rd):
    """The start gantry: two stacks of waffle cones and a tray's edge with the banner between them."""
    o, r, t = rd.P[2], rd.R[2], rd.T[2]; W = 8.4; B = lambda m, g, c='#ffffff', w=.8: P(m, basis(g, np.array([o[0], 0, o[2]]), r, np.array([0, 1, 0.]), -t), c, w)
    for sd in (-1, 1): q = np.array([o[0], 0, o[2]]) + r * sd * W; van.cones(*q, s=.62, n=5, seed=sd + 3)
    B('stick', box(19.4, .5, 1.2, .1, 1).at(0, 11.2, 0), '#e6cfa2'); B('stick', box(14, 3.7, .4, .06, 1).at(0, 7.3, 0), '#dfc494'); B('art_start', sheet(13.6, 3.3).at(0, 7.5, .23), '#ffffff', 1.4); B('art_start', sheet(13.6, 3.3).at(0, 7.5, -.23, ry=PI), '#ffffff', 1.4); [B('matte', rod((x, 10.9, 0), (x, 11.3, 0), .14, 5), '#efe6d2', .1) for x in (-6, 6)]


def things(L, rd, rng):
    # Worktop
    van.softserve(-70, 0, -45, ry=PI / 2); van.cloth(-62, 0, -78, ry=.4)
    # Counter
    van.cones(58, 0, 74, n=7, seed=2, s=1.1); van.cones(65.5, 0, 79, n=4, seed=5); van.sauce(109, 0, 45, name=8); van.sauce(103, 0, 39, name=9, col='#4a2a18'); van.sprinkles(94, 0, 41, h=9, r=3.4); van.tub(103, 0, -12, ry=PI / 2 - .05, flavour='strawberry', fill=.7, seed=2); van.scoopjar(64, 0, -52); van.napkins(107, 0, -58, ry=-PI / 2); van.bottle(105, 0, -31); van.bottle(107, 0, -37, h=22, col='#e2b23c', name=9)
    [P(m, g.at(62, 0, -29, ry=math.radians(-35)), c, .6) for m, g, c in (('card', box(29, 5.2, 19, .3, 1), '#e2c79c'), ('satin', box(3.4, .1, 19.1, 0).at(0, 5.2, 0), '#cfa768'))]   # a flat carton of wafers: the cat's place behind the first page
    van.tub(98, 0, 13, ry=PI / 2 + .06, flavour='mint', fill=.6, seed=5); van.till(62, 0, 112, ry=-PI / 2 + .1)
    van.coneholder(37, 0, 29, n=3); [van.cone(37 + (i - 1) * 9, 1.4, 29, scoops=s, flake=i == 1, seed=i) for i, s in enumerate((('vanilla',), ('strawberry', 'vanilla'), ('pistachio',)))]; van.cloth(2, 0, 21, ry=.5)
    # Bench
    van.cups(24, 0, 167, n=7); van.cups(14, 0, 167, n=4, col='#a9d4c4'); van.carton_(-8, 0, 193, ry=PI, w=28, h=17, d=10, lab=1); van.sauce(34, 0, 194, name=10, col='#b9742a', ry=PI); van.mug(24, 0, 192, ry=.8); van.crate(-96, 0, 181, ry=PI / 2); van.cloth(-96, 24.1, 181, ry=PI / 2 + .06)
    # Down in the cold
    van.icepack(-86, SNOW + .8, 84, ry=.35, rx=.06); van.peas(-84.5, SNOW + .6, 60, ry=1.45); van.lolly(-45, SNOW + 1.1, 81, rx=-PI / 2, ry=.05, s=.85, col='#8fc93f', tip='#e9f3a8'); van.lolly(-84, SNOW + 1.4, 98, rx=-PI / 2 + .1, ry=-.5);


def build(L):
    rng = np.random.default_rng(29); rd = Road(L); course(L, rd, rng); snow(L, rd, rng); spilt(L, rd, rng); springs(L, rd); start(rd); penguin()
    boards(L, rd); van.folding(-25.4, 48.95, -21, 65, ('x1',), 'stick'); track_props({**L, 'supports': [], 'braces': [], 'chevrons': [c for c in L['chevrons'] if not hung(c)]}, rd, rng, False); things(L, rd, rng); van.shell(L, 'shop', chest='near', sink=False)
