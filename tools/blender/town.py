"""The street with the three houses out of doors, for the races over the rooftops: rooftops (afternoon), airmail (morning), lighthouse (dusk). Solids, holes and places live in src/races/_town.ts; keep positions in step.
  import town
  MATS, AMBIENT, AIR, SUN, SKYART = town.look('dusk')          a race's own materials come on top: MATS = {**MATS, ...}
  def lamps(L): return town.lamps(L, 'dusk') + [...]
  def build(L): town.town(L, near=('beach', 'lighthouse'), time='dusk'); ...
Pages: house (the three of them, town_houses.py), garden (all that stands about), land (ground, sea, hills), sky. A race puts its own things in `garden`, or in one page more. Units here, metres in town_houses.py."""
import math, numpy as np
import geo, town_houses as H
from geo import Geo, lin
from town_houses import FL, IRON, K, LEAF, LEAF2, PI, STEEL, WHITE, at, ball, beam, block, box, bud, bush, card, cos, lathe, leaves, plate, rod, roof, rope, rosearch, sin, spot, window
from mathutils import Vector
from mathutils.geometry import delaunay_2d_cdt

TIMES = {  # light of the open sky, its colour, the sun; lit: how many of the windows have a lamp on
    'afternoon': dict(ambient=.62, air=(.88, .82, .88), sun={'color': [1, .72, .40], 'strength': 8.5}, lit=.6),
    'morning': dict(ambient=.85, air=(.68, .83, 1), sun={'color': [1, .93, .80], 'strength': 6.0}, lit=.1),
    'dusk': dict(ambient=.42, air=(.62, .66, 1), sun={'color': [1, .42, .22], 'strength': 3.0}, lit=.85)}
MATS = {
    'siding': ('siding', 45, .55, 0, .8), 'shingle': ('shingle', 66, .75, 0, 1), 'scales': ('scales', 63, .7, 0, 1), 'brick': ('brick', 58, .88, 0, 1), 'grass': ('grass', 150, .95, 0, .6), 'sand': ('sand', 170, .95, 0, .8), 'asphalt': ('asphalt', 200, .85, 0, .5), 'flags': ('flags', 84, .85, 0, .8),
    'leafage': ('leafage', 74, .8, 0, 1), 'woods': ('leafage', 640, .95, 0, 1), 'sea': ('swell', 210, .10, 0, .55), 'rock': ('rock', 90, .9, 0, 1), 'boards': ('siding', 40, .7, 0, .9), 'louvre': ('siding', 13, .5, 0, 1), 'metalroof': (None, 30, .34, .15, 0), 'canvas': ('linen', 16, .95, 0, .5),
    'pane': ('windows', 0, .07, 0, 0), 'lit': ('windows_lit', 0, .25, 0, 0), 'clear': (None, 30, .05, 0, 0), 'beam': (None, 0, 1, 0, 0), 'bulb': (None, 30, .4, 0, 0),
}
AMBIENT, AIR, SUN = ({k: t[n] for k, t in TIMES.items()} for n in ('ambient', 'air', 'sun'))
def look(time): t = TIMES[time]; return {**MATS}, t['ambient'], t['air'], t['sun'], 'sky_' + time
PLOTS = {'family': (-760, 0), 'grandma': (0, -20), 'beach': (780, 0)}; SEA = -7; ROAD = (225, 305); PAVE = ((178, 225), (305, 346)); EDGE = 1012
COAST = [(-6500, 5600), (-1500, 5200), (-300, 3600), (200, 2600), (520, 1700), (820, 1050), (1010, 620), (1060, 330), (1090, 120), (1075, -80), (1010, -260), (930, -420), (860, -620), (700, -860), (350, -1060), (-150, -1180), (-800, -1250), (-1700, -1400), (-2800, -1900), (-6500, -2600)]
TURF = [(-6500, 5400), (-1600, 5000), (-450, 3500), (20, 2520), (330, 1650), (600, 1000), (735, 600), (700, 430), (650, 346), (650, 305), (598, 225), (590, 178), (566, 110), (560, -60), (585, -230), (650, -390), (745, -570), (630, -780), (320, -960), (-160, -1080), (-800, -1150), (-1700, -1300), (-2800, -1800), (-6500, -2500)]
LIGHTHOUSE = dict(x=1330, z=-240, r=34, gallery=292, rail=34, top=360)
TREES = [(-1155, 60, 215, 78, 'oak'), (-1165, -190, 240, 86, 'oak'), (-1015, -365, 200, 70, 'oak'), (-480, -350, 215, 72, 'oak'), (-365, -315, 285, 34, 'poplar'), (-300, -350, 310, 36, 'poplar'), (60, -350, 225, 78, 'oak'), (330, -270, 200, 68, 'oak'), (480, -130, 170, 56, 'oak'), (-640, -530, 200, 66, 'oak'), (-1290, 170, 220, 76, 'oak'), (-250, 480, 175, 60, 'oak'), (560, 440, 140, 46, 'oak'), (-960, 490, 205, 72, 'oak'), (-1390, -250, 230, 78, 'oak'), (260, -530, 230, 76, 'oak')]
PALMS = [(955, 116, 160), (958, -125, 185), (640, -150, 150), (905, 400, 150)]
LAMPS = [(-1180, 212), (-900, 318), (-470, 212), (-180, 318), (300, 212), (560, 318), (880, 212)]
POLES = dict(z=-440, top=205, wire=196, sag=11, x=(-1430, -1130, -830, -530, -190, 150, 450, 720))
COTTAGES = [(-1210, -565, 250, 180, 120, 190), (-860, -575, 220, 170, 125, 190), (-420, -570, 250, 180, 118, 186), (-1390, 460, 200, 170, 120, 186)]
PIER = dict(x0=985, x1=1265, z=440, w=40, y=27); BOATS = [(1215, 130, 84, 165, -.5), (1395, 190, 96, 190, .7), (1180, -420, 84, 165, .3)]; VAN = (948, 262); HEDGE = (-958, -672, -157, 36, 20)   # x0, x1, z, high, thick


def lamps(L, time='afternoon'):
    """Real lights for the bake. By day only a little in the garage and the garden room, or their insides would be black."""
    p = lambda x, y, z, r, k, c='#ffc27a': dict(type='point', pos=(x, y, z), size=r, dir=(0, -1, 0), color=c, radiance=k); d = time == 'dusk'; out = [p(-624.7, 100, -62, 5, 60 if d else 45, '#ffd9a8')]
    if d: out += [p(x, 126, z, 4, 1000, '#ffb765') for x, z in LAMPS] + [p(140, 84, -64, 5, 160), p(-724, 70, 40, 3, 420), p(37, 64, 22, 3, 420), p(790, 138, 66, 5, 170), p(790, 214, 66, 5, 170), p(800, 48, 60, 4, 260), p(1330, 312, -240, 7, 420, '#ffe2a8'), p(-68, 226, 74, 3, 240), p(-810, 40, 72, 4, 200), p(948, 60, 226, 5, 180), p(1251, 46, 430, 3, 420)]
    return out


# ---------------------------------------------------------------- ground and water
def curve(p, n=6):
    """A soft line through points, for the coast and the edge of the grass."""
    p = np.array(p, float); q = np.vstack([p[:1], p, p[-1:]]); out = []
    for a, b, c, d in zip(q, q[1:], q[2:], q[3:]): m = max(1, min(n * 3, int(np.linalg.norm(c - b) / 55))) if np.linalg.norm(b) < 1700 else n // 2; out += [.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3) for t in np.arange(m) / m]
    return np.vstack([out, p[-1:]])
def inside(poly, x, z):
    x, z = np.asarray(x, float), np.asarray(z, float); r = np.zeros(x.shape, bool)
    for (a, b), (c, d) in zip(poly, np.roll(poly, -1, 0)): r ^= ((b > z) != (d > z)) & (x < (c - a) * (z - b) / (d - b + 1e-12) + a)
    return r
def away(line, x, z):
    """Distance to a line of points."""
    p = np.stack([x, z], -1)[..., None, :]; a, b = line[:-1], line[1:]; d = b - a; t = np.clip(((p - a) * d).sum(-1) / (d * d).sum(-1), 0, 1); return np.sqrt((((a + d * t[..., None]) - p) ** 2).sum(-1)).min(-1)
C, T = curve(COAST), curve(TURF); ramp = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((np.asarray(x, float) - a) / (b - a), 0, 1))
def rough(x, z, s): return (np.sin(x / s * 1.7 + z / s * .6 + 1) + np.sin(z / s * 1.9 - x / s * .8 + 2.2) + np.sin((x + z) / s * 1.1 + 4) + .6 * np.sin(x / s * 4.3 + 1.3) * np.sin(z / s * 3.9)) / 3.6
def shore(x, z): d = away(C, x, z); return np.where(inside(C, x, z), d, -d)
def height(x, z):
    """Level where one flies low; a beach down to the water; downs far inland."""
    x, z = np.asarray(x, float), np.asarray(z, float); d = shore(x, z) + rough(x, z, 60) * 5; b = np.where(d > 0, SEA * (1 - ramp(0, 90, d)), SEA + np.maximum(d * .35, -40)); far = np.hypot(np.maximum(0, np.abs(x + 100) - 1700), np.maximum(0, np.abs(z) - 900)); return b + ramp(100, 2600, far) * ramp(60, 900, d) * (260 + 190 * rough(x, z, 620))
def mesh2(lines, pts):
    """Triangles between points that keep to the given lines."""
    v, e = [], []
    for l in lines: k = len(v); v += [tuple(p) for p in l]; e += [(k + i, k + i + 1) for i in range(len(l) - 1)]
    v += [tuple(p) for p in pts]; w, _, f, *_ = delaunay_2d_cdt([Vector(p) for p in v], e, [], 0, 1e-3); return np.array([p[:] for p in w]), np.array(f)
def sheet(m, v, f, y, tint, w=1.):
    """Part of the ground. y and tint are given for every point of it."""
    if not len(f): return
    p = v[f]; f = np.where((((p[:, 1] - p[:, 0])[:, 0] * (p[:, 2] - p[:, 0])[:, 1] - (p[:, 1] - p[:, 0])[:, 1] * (p[:, 2] - p[:, 0])[:, 0]) > 0)[:, None], f[:, ::-1], f); use, f = np.unique(f, return_inverse=True); f = f.reshape(-1, 3); q = v[use]
    geo.add('land', m, Geo(np.c_[q[:, 0], y[use], q[:, 1]], f, np.stack([q[f.ravel(), 0], -q[f.ravel(), 1]], 1)), tint[use], w)
def mixed(a, b, k): k = np.asarray(k)[:, None]; return lin(a) * (1 - k) + lin(b) * k
def box2(x0, x1, z0, z1, step=90):
    out = [np.array(((x0, z0), (x1, z0), (x1, z1), (x0, z1), (x0, z0)), float)]; return [np.vstack([np.linspace(a, b, max(2, int(np.linalg.norm(b - a) / step) + 1))[:-1] for a, b in zip(out[0], out[0][1:])] + [out[0][:1]])]
WALKS = [(-740, -707, 58, 176, 'flags', '#d9c9ae'), (-668, -580, -5, 178, 'flags', '#cfc3b0'), (23, 51, 52, 178, 'flags', '#d9c9ae'), (815, 852, 142, 178, 'boards', '#d3ab7c'), (-668, -580, -160, -122, 'flags', '#cfc3b0')]
def ground(rng):
    near = lambda x, z: (x > -1650) & (x < 1300) & (z > -760) & (z < 720); lines = [C, T, np.array(((-5200, ROAD[0]), (-3400, ROAD[0]), *((x, ROAD[0]) for x in range(-1700, EDGE, 150)), (EDGE, ROAD[0])), float), np.array(((-5200, ROAD[1]), (-3400, ROAD[1]), *((x, ROAD[1]) for x in range(-1700, EDGE, 150)), (EDGE, ROAD[1])), float), np.array(((EDGE, ROAD[0]), (EDGE, ROAD[1])), float)]
    for w in WALKS: lines += box2(*w[:4])
    g = [(x, z) for x in np.arange(-1700, 1160, 75) for z in np.arange(-760, 760, 75)] + [(x, z) for x in np.arange(-6200, 1300, 330) for z in np.arange(-2700, 5400, 330) if not near(x, z)]; g = np.array(g, float) + rng.uniform(-14, 14, (len(g), 2)); nm = np.gradient(C, axis=0); nm = np.stack([nm[:, 1], -nm[:, 0]], 1); nm /= np.linalg.norm(nm, axis=1)[:, None]; nm *= np.where(inside(C, *(C + nm * 5).T), 1, -1)[:, None]
    g = np.vstack([g] + [C[2:-2] + nm[2:-2] * o for o in (-60, -25, 22, 48, 75, 105)]); d = shore(*g.T); g = g[(d > -80) & ~((g[:, 1] > ROAD[0] - 9) & (g[:, 1] < ROAD[1] + 9) & (g[:, 0] < EDGE + 9))]; g = np.vstack([g, [(x, 265) for x in np.arange(-1650, EDGE, 150)]]); v, f = mesh2(lines, g)
    c = v[f].mean(1); x, z = c.T; y = height(*v.T); d = shore(*v.T); far = ~near(x, z); road = (z > ROAD[0]) & (z < ROAD[1]) & (x < EDGE); turf = inside(T, x, z); wet = shore(x, z) < -75; walk = np.zeros(len(c), bool)
    for x0, x1, z0, z1, m, t in WALKS: k = (x > x0) & (x < x1) & (z > z0) & (z < z1); walk |= k; sheet(m, v, f[k], y + .0, np.tile(lin(t), (len(v), 1)))
    r = rough(*v.T, 210); r2 = rough(*v.T, 47); green = mixed('#86a852', '#b3b666', r * .5 + .5) * (1 + .15 * r2[:, None]); hill = ramp(1900, 3200, np.hypot(*v.T))[:, None]; green = green * (1 - hill * .25); dry = mixed('#e9cd96', '#dcb982', r * .5 + .5) * (1 + .05 * r2[:, None]); damp = mixed('#8f7350', '#ffffff', ramp(4, 40, d + rough(*v.T, 60) * 5)); sandy = np.where((d < 45)[:, None], dry * np.clip(damp, 0, 1), dry)
    for k, m, t in ((road, 'asphalt', np.tile(lin('#8d8683'), (len(v), 1))), (turf & ~road & ~walk, 'grass', green), (~turf & ~road & ~walk & ~wet, 'sand', sandy)): sheet(m, v, f[k & ~far], y, t); sheet(m, v, f[k & far], y, t, .05)
    for a, b in PAVE:  # pavements stand a little above the road, with a kerb
        s = b == ROAD[0]; xs = np.arange(-1700, 1001, 100)
        for x0, x1 in zip(xs, xs[1:]): geo.add('land', 'flags', Geo([(x0, 2, a), (x0, 2, b), (x1, 2, b), (x1, 2, a)], [(0, 1, 2, 3)], np.array(((x0, 0), (x0, -(b - a)), (x1, -(b - a)), (x1, 0)), float) * 1.0), '#cbbfae')
        for e, q in ((b if s else a, 1 if s else -1), (a if s else b, -1 if s else 1)): geo.add('land', 'rock', Geo([(-1700, -.5, e), (1000, -.5, e), (1000, 2.05, e), (-1700, 2.05, e)], [(0, 1, 2, 3)[::q]], np.array(((-1700, 0), (1000, 0), (1000, 3), (-1700, 3)), float)[::q]), '#a9a4a0', .4); geo.add('land', 'rock', geo.box(2700, .5, 4, 0).at(-350, 1.9, e - q * 2), '#b3aea8', .4) if (e in ROAD) else None
        geo.add('land', 'rock', Geo([(1000, 0, a), (1000, 0, b), (1000, 2.05, b), (1000, 2.05, a)], [(3, 2, 1, 0)]), '#a9a4a0', .3)
    for x in range(-1650, 950, 100): geo.add('land', 'matte', Geo([(x, .22, 263), (x, .22, 267), (x + 46, .22, 267), (x + 46, .22, 263)], [(0, 1, 2, 3)]), '#e9e2d4', .5)   # white dashes
def sea(rng):
    nm = np.gradient(C, axis=0); nm = np.stack([nm[:, 1], -nm[:, 0]], 1); nm /= np.linalg.norm(nm, axis=1)[:, None]; nm *= np.where(inside(C, *(C + nm * 5).T), -1, 1)[:, None]; I = C[2:-2]; J = nm[2:-2]; rows = [I + J * (o + 0 * J[:, :1]) for o in (-28, -4, 5, 12, 22, 34, 60, 120, 230)]; fine = curve(COAST[5:14], 22); fn = np.gradient(fine, axis=0); fn = np.stack([fn[:, 1], -fn[:, 0]], 1); fn /= np.linalg.norm(fn, axis=1)[:, None]; fn *= np.where(inside(C, *(fine + fn * 5).T), -1, 1)[:, None]; rows += [fine + fn * o for o in (-6, 1, 8, 15, 24)]
    g = np.vstack(rows + [np.array([(x, z) for x in np.arange(-6500, 7600, 420) for z in np.arange(-7000, 7400, 420)], float), np.array([(x, z) for x in np.arange(700, 1900, 100) for z in np.arange(-800, 800, 100)], float)]); g = g[shore(*g.T) < 34]; v, f = mesh2([], g); c = v[f].mean(1); e = -shore(*v.T) + rough(*v.T, 34) * 5; keep = (shore(*c.T) < 24); x, z = c.T; close = (x > 700) & (x < 1700) & (np.abs(z) < 800)
    t = mixed('#7fd0c4', '#2f93a4', ramp(0, 130, e)); t = t + (lin('#17566e') - t) * ramp(90, 620, e)[:, None]; foam = np.maximum(ramp(-6, 1, e) * (1 - ramp(5, 12, e)), .55 * ramp(17, 21, e) * (1 - ramp(22, 29, e)) * (rough(*v.T, 26) > -.1)); t = t + (np.array((.92, .96, .95)) - t) * foam[:, None]; y = np.full(len(v), float(SEA))
    sheet('sea', v, f[keep & close], y, t, .35); sheet('sea', v, f[keep & ~close], y, t, .03)
def downs(rng):
    """Wooded hills across the bay, and the village at their foot."""
    n, m = 58, 15; x = np.linspace(-5200, 1500, n); s = np.linspace(0, 1, m); X, S_ = np.meshgrid(x, s, indexing='ij'); Z = -2050 - 420 * ramp(-2500, -5200, X) * 0 - 380 * ramp(200, 1500, X) + 120 * np.sin(X / 610) - S_ * 1900; up = np.sin(np.clip(S_ * 1.15, 0, 1) * PI / 2) ** .9; tall = (330 + 120 * np.sin(X / 900 + 1) + 70 * np.sin(X / 390)) * ramp(1520, 300, X); wood = ramp(.10, .30, S_ + .12 * rough(X, Z, 330)); lump = (np.abs(np.sin(X / 71 + S_ * 9) * np.sin(S_ * 31 + X / 160)) * 46 + rng.uniform(-9, 9, X.shape)) * wood; Y = SEA - 14 + (tall * up + lump) * ramp(0, .05, S_ + .001)
    v = np.stack([X, Y, Z], -1).reshape(-1, 3); q = lambda i, j: i * m + j; f = [(q(i, j), q(i + 1, j), q(i + 1, j + 1), q(i, j + 1)) for i in range(n - 1) for j in range(m - 1)]; w = wood.reshape(-1); t = mixed('#93a865', '#4f7048', w) * (1 + .16 * rough(X, Z, 150).reshape(-1))[:, None]; uv = np.array([(v[k, 0], -v[k, 2] * .6 + v[k, 1]) for a in f for k in a]); geo.add('land', 'woods', Geo(v, f, uv), t, .05)
    for i in range(16): a = rng.uniform(-3300, -900); farhouse(a, -2130 + 120 * sin(a / 610) - rng.uniform(20, 170), rng.uniform(.8, 1.3), rng)
def farhouse(x, z, k, rng):
    y = float(height(x, z)) if z > -1900 else 26 + rng.uniform(0, 34); w, d, h, t = 200 * k, 130 * k, 96 * k, 160 * k; u = rng.uniform(-.25, .25); g = Geo([(sx * w / 2, yy, sz * d / 2) for yy in (-50, h) for sx, sz in ((-1, 1), (1, 1), (1, -1), (-1, -1))] + [(-w / 2, t, 0), (w / 2, t, 0)], [(0, 1, 5, 4), (1, 2, 6, 9, 5), (2, 3, 7, 6), (3, 0, 4, 8, 7)]).at(x, y, z, ry=u); geo.add('land', 'plaster', g, ('#f3e6d2', '#efd9c0', '#e6dfd6')[rng.integers(3)], .06)
    v, f = [], []   # its windows and door, dark from afar
    for sz in (-1, 1):
        for x0, x1, y0, y1 in ((-.38, -.24, .38, .72), (.24, .38, .38, .72), (-.09, .09, 0, .66)): n = len(v); v += [(x0 * w, y0 * h, sz * (d / 2 + .8)), (x1 * w, y0 * h, sz * (d / 2 + .8)), (x1 * w, y1 * h, sz * (d / 2 + .8)), (x0 * w, y1 * h, sz * (d / 2 + .8))]; f.append((n, n + 1, n + 2, n + 3)[::sz])
    geo.add('land', 'pane' if H.LIGHT['lit'] < .3 else 'lit', Geo(v, f, np.array([(.02, .1), (.24, .1), (.24, .4), (.02, .4)] * len(f))).at(x, y, z, ry=u), '#ffffff', .06)
    o = 12 * k; s = (t - h) / (d / 2); r = Geo([(-w / 2 - o, h - o * s, d / 2 + o), (w / 2 + o, h - o * s, d / 2 + o), (w / 2 + o, t + 2, 0), (-w / 2 - o, t + 2, 0), (w / 2 + o, h - o * s, -d / 2 - o), (-w / 2 - o, h - o * s, -d / 2 - o)], [(0, 1, 2, 3), (4, 5, 3, 2)]).at(x, y, z, ry=u); geo.add('land', 'shingle', r, ('#c0573f', '#b5654c', '#8b6f66')[rng.integers(3)], .06); geo.add('land', 'brick', geo.box(20 * k, 62 * k, 18 * k, 0).at(x + w * .3, y + t - 22 * k, z), '#ffffff', .06)


# ---------------------------------------------------------------- what grows
def oak(x, z, h, r, t=LEAF, fine=1):
    y0 = float(height(x, z)); q = r / K; g = h / K; z0 = y0 / K
    with spot(x, z), at(0, 0, z0):
        rope('oak', [(0, 0, -.2), (.1, .05, g * .2), (-.05, 0, g * .42)], g * .036, '#7d5c43', 8 if fine else 5, w=.5); b = [(i * 1.2566 + .4, .47, (.50, .58, .47, .60, .53)[i], .52) for i in range(5)] + [(1, .12, .80, .56), (3.4, .25, .70, .56)]
        for a, e, c, s in b:
            p = (cos(a) * q * e, sin(a) * q * e, g * c); ball('leafage', *p, q * s, t, .84, 11 if fine else 7, 7 if fine else 5, .10, .42, w=.5)
            if fine: rope('oak', [(0, 0, g * .3), p], g * .016, '#7d5c43', 5, w=.3); leaves(p, (q * s * 1.02, q * s * 1.02, q * s * .88), 58, .15, t, .15)
def poplar(x, z, h, r, t='#5d8a3c'):
    with spot(x, z):
        rod('oak', (0, 0, -.1), (0, 0, h * .16 / K), .22, .18, '#7d5c43', 7); p = [(.0, .10), (.62, .13), (.94, .24), (1, .42), (.86, .62), (.58, .80), (.26, .94), (0, 1)]; n = 11; A = np.arange(n + 1) * 2 * PI / n; q = np.random.default_rng(int(abs(x))); V, f, uv = [], [], []; base = lin(t); col = []
        for j, (a, b) in enumerate(p):
            for i, e in enumerate(A): s = 1 + .16 * sin(i * 2 * PI / n * 3 + j * 1.9); V.append((cos(e) * a * r * s / K, sin(e) * a * r * s / K, b * h / K)); col.append(base * (.45 + .55 * b))
        for j in range(len(p) - 1):
            for i in range(n): c = [(j, i), (j, i + 1), (j + 1, i + 1), (j + 1, i)]; c = [c[0], c[2], c[3]] if j == 0 else c[:3] if j == len(p) - 2 else c; f.append([a * (n + 1) + b for a, b in c]); uv += [(b * 2 * PI * r / n, p[a][1] * h) for a, b in c]
        H.put('leafage', V, f, np.array(col), uv, w=.5, solid=False); [leaves((0, 0, b * h / K), (a * r / K, a * r / K, h * .08 / K), int(8 + 22 * a), .06 + .08 * a, t, .15, -1) for a, b in ((.9, .24), (1, .42), (.9, .58), (.62, .76), (.26, .88))]
def palm(x, z, h, lean=(.5, -.2)):
    y0 = float(height(x, z)) / K; g = h / K
    with spot(x, z), at(0, 0, y0):
        P = [np.array((lean[0] * (u * u - 1), lean[1] * (u * u - 1), g * u - .1)) for u in np.linspace(0, 1, 9)]
        for i, (a, b) in enumerate(zip(P, P[1:])): rod('oak', a, b, .17 - .008 * i, .145 - .008 * i, '#9a7a58', 8, w=.5)
        c = P[-1]; [ball('satin', c[0] + cos(a) * .16, c[1] + sin(a) * .16, c[2] - .12, .12, '#7a4d2c', n=6, rings=4) for a in (0, 2.1, 4.2)]
        for i in range(12):
            a = i * 2.4; l = 1.3 + .25 * sin(i * 3.1); e = .95 - .12 * (i % 6); q = [c + np.array((cos(a) * l * u, sin(a) * l * u, l * (e * u - 1.25 * u * u))) for u in np.linspace(0, 1, 7)]; side = np.array((-sin(a), cos(a), 0)); rope('leaf', q, .022, '#8a9a45', 3, w=.1); V, f = [], []
            for j in range(18):
                u = (j + .8) / 18; k = min(5, int(u * 6)); b = q[k] + (q[k + 1] - q[k]) * (u * 6 - k); d = H.unit(q[k + 1] - q[k]); m = .5 * sin(PI * min(1, u * .9 + .12)) ** .7
                for s in (-1, 1): n = len(V); V += [b - d * .045, b + d * .045, b + side * s * m * .85 + d * m * .45 - np.array((0, 0, m * .42))]; f.append((n, n + 1, n + 2))
            H.put('leaf', V, f, ('#6f9b3a', '#86ad42', '#5c8a35')[i % 3], np.zeros((3 * len(f), 2)), w=.2, solid=False)
def hedge(x0, x1, z, h, d, t='#6d9440'):
    n = int((x1 - x0) / 26); S = [(-1, 0), (-1.06, .5), (-.86, .94), (0, 1.02), (.86, .94), (1.06, .5), (1, 0)]; q = np.random.default_rng(3); v, f, uv, c = [], [], [], []; b = lin(t)
    for i in range(n + 1):
        for a, e in S: j = q.uniform(-1, 1, 3) * (1.4, 1.2, 1.4) * (e > 0); v.append((x0 + (x1 - x0) * i / n + j[0], h * e + j[1], z + a * d / 2 + j[2])); c.append(b * (.45 + .55 * e))
    m = len(S)
    for i in range(n):
        for j in range(m - 1): f.append((i * m + j, i * m + j + 1, (i + 1) * m + j + 1, (i + 1) * m + j)); uv += [(v[k][0], v[k][1] + v[k][2] - z) for k in f[-1]]
    for i, s in ((0, -1), (n, 1)): g = tuple(i * m + j for j in range(m)); f.append(g if s < 0 else g[::-1]); uv += [(v[k][2], v[k][1]) for k in f[-1]]
    g = Geo(v, f, np.array(uv)); p = g.v[list(f[0])]; up = np.cross(p[1] - p[0], p[2] - p[0])[2]
    if up > 0: g.f = [a[::-1] for a in g.f]; g.uv = np.vstack([g.uv[i * 4:i * 4 + 4][::-1] for i in range(n * (m - 1))] + [g.uv[-2 * m:-m][::-1], g.uv[-m:][::-1]])
    geo.add('garden', 'leafage', g, np.array(c), .6)
    with spot((x0 + x1) / 2, z): leaves((0, 0, h * .55 / K), ((x1 - x0) / 2 / K, d * .56 / K, h * .5 / K), int((x1 - x0) * .7), .12, t, .15)


# ---------------------------------------------------------------- what stands about
def streetlamp(x, z):
    with spot(x, z), at(k=1 / K): lathe('satin', [(0, 0), (6, 0), (6, 3), (4, 6), (3.6, 18), (2.4, 22), (1.8, 60), (1.5, 112), (2.8, 114), (3, 117)], t=IRON, n=8); lathe('bulb', [(3, 117), (4.4, 130)], n=6); [rod('satin', (3 * cos(a), 3 * sin(a), 117), (4.5 * cos(a), 4.5 * sin(a), 130), .35, t=IRON, n=3) for a in np.arange(6) * PI / 3]; lathe('satin', [(4, 130), (6.8, 130), (4.4, 135), (1.6, 138), (1.2, 140), (0, 142)], t=IRON, n=8); rod('satin', (-7, 0, 108), (7, 0, 108), .5, t=IRON, n=4)
def telegraph():
    q = POLES; r = lambda a, b, u: a + (b - a) * u
    for x in q['x']:
        with spot(x, q['z']), at(k=1 / K): lathe('oak', [(4, -3), (3, q['top']), (0, q['top'])], t='#8a6c52', n=7); beam('oak', (0, -17, q['wire'] - 2), (0, 17, q['wire'] - 2), 3, 4, '#8a6c52'); [lathe('gloss', [(1.4, 0), (1.6, 2), (.7, 4), (0, 4)], 0, s * 14, q['wire'], WHITE, 6) for s in (-1, 1)]
    for a, b in zip(q['x'], q['x'][1:]):
        for s in (-14, 14): p = [(r(a, b, u), q['wire'] + 3 - q['sag'] * 4 * u * (1 - u), q['z'] + s) for u in np.linspace(0, 1, 7)]; geo.add('garden', 'rubber', geo.tube(p, .55, 3), '#1d1b22', .1)
def cottage(x, z, w, d, h, top, i):
    P = (('#f6e7cf', '#c0573f', '#4f7f92'), ('#e4eef0', '#7d6a66', '#b8483c'), ('#f3d9b8', '#b5654c', '#3f7a58'), ('#f4efe3', '#6f7f92', '#d08a35'))[i % 4]; e = 1 / K
    with spot(x, z), at(k=1):
        W, D, Q, t = w * e / 2, d * e / 2, h * e, top * e; block('plaster', -W, W, -D, D, 0, Q, P[0], 'bt'); plate('plaster', [(-W, -D, Q), (-W, D, Q), (-W, 0, t - .1)], (2 * W, 0, 0), P[0]); s = (t - Q) / D
        for k in (-1, 1): roof('shingle', (-W - .3, k * (D + .36), Q - .3 * s), (W + .3, k * (D + .36), Q - .3 * s), (W + .3, 0, t), (-W - .3, 0, t), P[1])
        H.ridge((-W - .3, 0, t + .02), (W + .3, 0, t + .02), P[1]); c = W * .6; block('brick', c - .4, c + .4, d * .1 * e - .36, d * .1 * e + .36, t - 1.2, t + 1.0, skip='b'); lathe('brick', [(.13, 0), (.1, .3), (.07, .3), (.06, .1)], c, d * .1 * e, t + 1.0, n=8)
        for a in (0, PI):
            with at(0, -D if a == 0 else D, 0, rz=a): [window(u, 1.3, 1.0, 1.15, on=.02, shutter=P[2]) for u in (-W * .62, W * .62)]; H.door(0, .1, .9, 1.9, P[2], on=.03); [lathe('leafage', [(.3, 0), (.36, .3), (0, .5)], u, -.4, 0, LEAF, 6) for u in (-1, 1)]
        for a in (-1, 1):
            with at(a * W, 0, 0, rz=a * PI / 2): window(0, 1.3, 1.0, 1.15, on=.02, shutter=P[2])
def lighthouse(time):
    q = LIGHTHOUSE; g, r0, t = q['gallery'], q['r'], q['top']; rng = np.random.default_rng(11)
    for i in range(26):  # rocks
        a = i * 2.4; e = 92 * math.sqrt((i + .5) / 26); r = rng.uniform(15, 27) * (1.15 - e / 190); y = SEA - 6 + 26 * (1 - e / 96); s = geo.ball(r, 7, 5, rng.uniform(.55, .85)); s.v += rng.normal(0, r * .09, s.v.shape); s.v[-7:] = s.v[-7:].mean(0); s.v[:7] = s.v[:7].mean(0); geo.add('garden', 'rock', s.at(q['x'] + cos(a) * e, y - r * .6, q['z'] + sin(a) * e, ry=rng.uniform(0, 6)), ('#a39a8f', '#8f887f', '#b5aa9b')[i % 3], .5)
    with spot(q['x'], q['z']), at(k=1 / K):
        lathe('rock', [(46, 8), (46, 27), (42, 30), (0, 30)], t='#c9bfae', n=20); n = 6; R_ = lambda u: r0 + (24 - r0) * u ** .8
        for i in range(n): a, b = i / n, (i + 1) / n; lathe('siding', [(R_(a), 30 + (g - 34) * a), (R_((a + b) / 2), 30 + (g - 34) * (a + b) / 2), (R_(b), 30 + (g - 34) * b)], t=('#d8362e', WHITE)[i % 2], n=24)
        lathe('satin', [(24, g - 10), (30, g - 5), (34, g - 4), (34, g), (0, g)], t=IRON, n=24)
        for z in (g + 8, g + 16): p = [(33 * cos(a), 33 * sin(a), z) for a in np.arange(17) * PI / 8]; rope('satin', p, .7, IRON, 4, w=.2)
        [rod('satin', (33 * cos(a), 33 * sin(a), g), (33 * cos(a), 33 * sin(a), g + 16), .6, t=IRON, n=4, w=.2) for a in np.arange(16) * PI / 8]
        lathe('satin', [(17, g), (17, g + 7), (15, g + 7)], t='#d8362e', n=12); lathe('clear', [(15, g + 7), (15, g + 34)], t='#ffffff', n=12, w=.05); [rod('satin', (15 * cos(a), 15 * sin(a), g + 7), (15 * cos(a), 15 * sin(a), g + 34), .7, t=IRON, n=4, w=.3) for a in np.arange(12) * PI / 6]; lathe('bulb', [(0, g + 9), (5, g + 11), (7, g + 20), (5, g + 29), (0, g + 31)], n=10)
        lathe('satin', [(15, g + 34), (21, g + 35), (19, g + 40), (9, g + 53), (2, g + 60), (1.5, g + 66), (0, g + 68)], t='#c22f28', n=16)
        with at(0, 0, 0, rz=.5):  # door, steps and windows on the side of the land
            for z, h in ((95, 20), (165, 18), (232, 16)): f = R_((z - 30) / (g - 34)); block('satin', -7, 7, -f - 1.5, -f + 5, z - 2, z + h + 2, WHITE, 'k'); card(H.glow(), [(-5, -f - 1.8, z), (5, -f - 1.8, z), (5, -f - 1.8, z + h), (-5, -f - 1.8, z + h)], uv=H.cell(0, 1))
            block('satin', -12, 12, -r0 - 4, -r0 + 6, 30, 66, WHITE, 'k'); block('gloss', -8.5, 8.5, -r0 - 5, -r0 + 6, 30, 62, '#2f7f8f', 'k')
def pier(time):
    q = PIER; y, z = q['y'], q['z']; w = q['w']; geo.add('garden', 'boards', geo.box(q['x1'] - q['x0'], 2, w, 0).at((q['x0'] + q['x1']) / 2, y - 2, z), '#c9a27a'); [geo.add('garden', 'oak', geo.box(q['x1'] - q['x0'], 4, 3, 0).at((q['x0'] + q['x1']) / 2, y - 6, z + s * (w / 2 - 4)), '#8d6f55', .4) for s in (-1, 1)]
    with spot(0, 0), at(k=1 / K):
        xs = np.linspace(q['x0'] + 10, q['x1'] - 8, 6)
        for x in xs:
            for s in (-1, 1): lathe('oak', [(3.6, -34), (3.2, y + 15), (0, y + 16)], x, -(z + s * (w / 2 - 1)), 0, '#a08064', 7, w=.5)
        for s in (-1, 1):
            for a, b in zip(xs, xs[1:]): rope('canvas', [(a, -(z + s * (w / 2 - 1)), y + 13), ((a + b) / 2, -(z + s * (w / 2 - 1)), y + 8), (b, -(z + s * (w / 2 - 1)), y + 13)], .8, '#e9dcc0', 4, w=.2)
        block('boards', q['x0'] - 34, q['x0'] + 2, -z - w / 2, -z + w / 2, -4, y - 8, '#c9a27a', 'b'); block('boards', q['x0'] - 60, q['x0'] - 34, -z - w / 2, -z + w / 2, -4, y - 18, '#c9a27a', 'b')
    with spot(q['x1'] - 14, z - 10), at(0, 0, y / K): lathe('oak', [(.25, 0), (.3, .25), (.25, .5), (0, .5)], t='#a86f42', n=9); H.lantern(0, 0, .52); box('gloss', -.8, -.4, 0, .5, .35, .3, FL['blue']); H.bird(-2.1, .5, .0, rz=.4, k=1.4)
def hull(l, w, h, t, rim=WHITE, n=8):
    """A boat in units, bow to +x, keel at 0."""
    V, f = [], []; S = [(-1, 1), (-.86, .42), (0, 0), (.86, .42), (1, 1)]
    for i in range(n + 1): u = i / n; b = sin(PI * min(1, .28 + u * .74) ** 1.3) ** .75 if i < n else .02; x = l * (u - .5) ; V += [(x + (l * .05 * e if i == n else 0), s * b * w / 2, h * (.12 * u * u + e * (.88 + .22 * (2 * u - 1) ** 2)) if True else 0) for s, e in S]
    f = [(i * 5 + j, i * 5 + j + 1, (i + 1) * 5 + j + 1, (i + 1) * 5 + j) for i in range(n) for j in range(4)] + [(0, 1, 2, 3, 4)]; H.put('gloss', V, f + [tuple(i * 5 for i in range(n + 1)) + tuple(i * 5 + 4 for i in range(n, -1, -1))], t); [rope('satin', [np.array(V[i * 5 + j]) + (0, 0, h * .03) for i in range(n + 1)], h * .055, rim, 4, w=.3) for j in (0, 4)]
def yacht(x, z, l, mast, yaw, t, sail):
    with spot(x, z), at(k=1 / K), at(0, 0, SEA - 3, rz=yaw):
        hull(l, l * .30, l * .18, t); d = l * .18 + .5; block('boards', -l * .30, l * .2, -l * .09, l * .09, d - 1, d + l * .055, WHITE, 'b'); block('pane', -l * .27, l * .17, -l * .092, l * .092, d + l * .015, d + l * .042, skip='btlr', uv=[(0, .1), (.24, .1), (.24, .2), (0, .2)] * 2); rod('oak', (l * .06, 0, d), (l * .06, 0, mast - SEA + 3), 1.4, .8, '#d9b98c', 6); rod('oak', (l * .06, 0, d + 13), (-l * .44, 0, d + 11), 1, t='#d9b98c', n=5)
        m = mast - SEA; n = 6
        for sgn, x0, x1, y0, y1 in ((-1, l * .045, -l * .42, d + 14, m - 4), (1, l * .09, l * .46, d + 6, m * .84)):  # two sails, each with a little belly
            V, f = [], []
            for i in range(n + 1):
                u = i / n; e = x0 + (x1 - x0) * (1 - u) ** (.86 if sgn < 0 else 1); V += [(x0 + (e - x0) * a, sin(PI * a) * (1 - u) * l * .07, y0 + (y1 - y0) * u) for a in (0, .5, 1)]
            f = [(i * 3 + j, i * 3 + j + 1, i * 3 + j + 4, i * 3 + j + 3) for i in range(n) for j in range(2)]; H.put('linen', V, f, sail if sgn < 0 else WHITE, w=.5, solid=False)
        [rod('rubber', (l * .06, 0, m), (e, 0, d), .25, t='#4a4a50', n=3, w=.1) for e in (l * .5, -l * .46)]; plate('canvas', [(l * .06, 0, m + 3), (l * .06 - 13, 1, m), (l * .06, 0, m - 4)], (0, .3, 0), FL['red'])
def rowing(x, z, yaw, t):
    with spot(x, z), at(k=1 / K), at(0, 0, float(height(x, z)) - 1, rz=yaw, rx=.12): hull(66, 27, 13, t, '#efe0c2', 7); [block('oak', a, a + 6, -11, 11, 10, 11.5, '#c79b68', '') for a in (-18, 2)]; [rod('oak', (-20, s * 5, 14), (22, s * 13, 15), .7, t='#c79b68', n=4) for s in (-1, 1)]
def van(time):
    """Pink and mint, its nose to -x, a cornet on the roof; the counter's side looks at the beach."""
    P_, G_ = '#f59ab8', '#8fd8c2'
    with spot(*VAN), at(k=1 / K):
        def body(pr, y0, y1, m, t): n = len(pr); H.put(m, [(x, y, z) for y in (y0, y1) for x, z in pr], [tuple(range(n)), tuple(range(2 * n - 1, n - 1, -1))] + [(i, i + n, (i + 1) % n + n, (i + 1) % n) for i in range(n)], t)
        body([(-64, 11), (66, 11), (66, 34), (-62, 34), (-66, 27), (-66, 15)], -28, 28, 'gloss', P_); body([(-62, 34), (66, 34), (66, 60), (62, 65), (-24, 65), (-32, 62)], -26.5, 26.5, 'gloss', G_); body([(-28, 65), (64, 65), (60, 68), (-24, 68)], -25, 25, 'gloss', WHITE); body([(-65, 32.5), (66.5, 32.5), (66.5, 35), (-65, 35)], -28.6, 28.6, 'satin', WHITE)
        card('pane', [(-59.5, 24, 37), (-59.5, -24, 37), (-35, -23, 60), (-35, 23, 60)], uv=H.cell(0, 0))
        for s in (-1, 1):
            y = s * 27; card('pane', [(-50, y, 37), (-20, y, 37), (-20, y, 60), (-30, y, 60)][::-s], uv=[(.02, .1), (.24, .1), (.24, .4), (.1, .4)][::-s])
            for x in (-40, 42): rod('rubber', (x, s * 21, 11.5), (x, s * 29.5, 11.5), 11.5, t='#26242a', n=16, caps=True); rod('gloss', (x, s * 29, 11.5), (x, s * 30.3, 11.5), 7, t=WHITE, n=12, caps=True); rod('gloss', (x, s * 30, 11.5), (x, s * 31, 11.5), 2.6, t=P_, n=8, caps=True)
            card('lit' if time != 'morning' else 'pane', [(-8, y, 39), (52, y, 39), (52, y, 59), (-8, y, 59)][::-s], uv=H.cell(1, 0)[::-s]); block('oak', -10, 54, *sorted((y, s * 33)), 36.5, 38.5, '#e9c9a0', '')
            for i in range(8): x = -10 + i * 8; card('canvas', [(x, y, 62), (x + 8, y, 62), (x + 8, s * 40, 55), (x, s * 40, 55)][::-s], (P_, WHITE)[i % 2]); card('canvas', [(x, s * 40, 55), (x + 8, s * 40, 55), (x + 4, s * 40, 50.5)][::-s], (P_, WHITE)[i % 2]); card('canvas', [(x, y, 61.5), (x + 8, y, 61.5), (x + 8, s * 40, 54.5), (x, s * 40, 54.5)][::s], (P_, WHITE)[i % 2])
            ball('bulb', -65.5, s * 18, 23, 4.4, '#ffffff', n=8, lo=1)
        block('satin', -69, -65, -26, 26, 11, 16, WHITE, ''); lathe('oak', [(2, 0), (10.5, 19), (0, 19)], 22, 0, 68, '#e0a45c', 12); ball('satin', 22, 0, 89, 11, '#fff1dc', .85, 12, 7, .05, .85); ball('satin', 22, 0, 97, 7.5, P_, .8, 10, 6, .06, .85); ball('gloss', 22, 0, 104, 2.9, FL['red'], n=8, lo=1)
def bench(x, z, ry):
    with spot(x, z), at(rz=ry): [block('boards', -.75, .75, y, y + .13, .44, .49, '#c4864e', '') for y in (-.24, -.08, .08)]; [box('boards', 0, .24, h, 1.5, .04, .13, '#c4864e', '', rx=-.18) for h in (.62, .82)]; [block('satin', s * .6 - .04, s * .6 + .04, -.24, .3, 0, .45, IRON) for s in (-1, 1)]; [box('satin', s * .6, .27, .42, .07, .05, .55, IRON, '', rx=-.18) for s in (-1, 1)]
def lawn(rng):
    """Across the road, as on the map: picnic, daisies, a bench, a rowing boat on the sand."""
    with spot(-420, 420), at(rz=.2, k=1.2):
        [card('linen', [(i * .3 - 1.05, j * .3 - .75, .03), (i * .3 - .75, j * .3 - .75, .03), (i * .3 - .75, j * .3 - .45, .03), (i * .3 - 1.05, j * .3 - .45, .03)], (FL['red'], '#ffe9e4', FL['rose'])[(i + j) % 2 if (i * j) % 3 else 2 * ((i + j) % 2)], w=.4) for i in range(7) for j in range(5)]; lathe('fabric', [(.24, 0), (.3, .3), (.27, .3), (.22, .05)], .5, .3, .04, '#b57b45', 12); rope('fabric', [(cos(a) * .28 + .5, .3, .32 + sin(a) * .3) for a in np.linspace(0, PI, 7)], .025, '#b57b45', 4); [ball('gloss', .42 + i * .13, .3, .36, .09, FL[c], n=6, rings=4, lo=1) for i, c in enumerate(('red', 'yellow'))]; [lathe('gloss', [(.0, 0), (.16, .02), (.17, .03)], x, y, .04, WHITE, 10) for x, y in ((-.5, .1), (-.2, -.4), (.35, -.35))]
    with spot(-505, 408): ball('gloss', 0, 0, .3, .3, FL['red'], n=12, rings=7, lo=1)
    bench(600, 388, -.5); bush_at(655, 402, .75, .6, LEAF2, ('blue', 'violet')); rowing(850, 548, -.9, '#d8362e')
    with spot(0, 0, 'land'):
        for i in range(520):
            x, z = rng.uniform(-1250, 620), rng.uniform(356, 660) if i % 3 else rng.uniform(-430, 160)
            if z < 200 and (any(abs(x - a) < 215 and abs(z - b) < 170 for a, b in PLOTS.values()) or x > 500): continue
            for _ in range(rng.integers(1, 5)): bud((x + rng.normal(0, 13)) / K, -(z + rng.normal(0, 13)) / K, .02 + rng.uniform(0, .04), rng.uniform(.03, .05), (WHITE, WHITE, FL['yellow'], '#ffe6ef')[rng.integers(4)])
    for x, z, s in ((1052, 700, 24), (1018, 575, 17), (985, 640, 12), (1040, 300, 14), (1062, 40, 18), (1040, -60, 13), (1070, 75, 10), (930, -330, 20), (985, -250, 14), (890, -500, 24), (840, 505, 15)): g = geo.ball(s, 9, 6, .62); g.v += rng.normal(0, s * .05, g.v.shape); g.v[-9:] = g.v[-9:].mean(0); g.v[:9] = g.v[:9].mean(0); geo.add('garden', 'rock', g.at(x, float(height(x, z)) - s * .3, z, ry=s), '#c0b5a5', .5)
    for _ in range(80):  # marram grass where the lawn ends
        i = rng.integers(8, len(T) - 9); p = T[i] + (T[i + 1] - T[i]) * rng.random() + rng.normal(0, 16, 2)
        if (abs(p[1] - 265) < 95) or not (-700 < p[1] < 720): continue
        tuft(p[0], p[1], rng, 9 if p[1] > 0 else 7)
    for x, z in ((612, -40), (598, 60), (650, 150), (995, 60), (980, -20), (600, -110), (700, 165), (985, 175), (930, 178), (1000, 500), (900, 470), (880, -200)): tuft(x, z, rng, 11)
def bush_at(x, z, r, h, t, fl=()):
    with spot(x, z): bush(0, 0, r, h, t=t, flowers=fl, k=14, n=10)
def tuft(x, z, rng, n):
    v, f, y0 = [], [], float(height(x, z))
    for i in range(n): a = rng.uniform(0, 6.3); l = rng.uniform(9, 20); o = rng.normal(0, 3.4, 2); e = rng.uniform(.25, .7); s = np.array((-sin(a), 0, cos(a))) * .7; b = np.array((x + o[0], y0 - .5, z + o[1])); d = np.array((cos(a) * e, 1, sin(a) * e)); k = len(v); v += [b - s, b + s, b + d * l * .6 + s * .7, b + d * l + (0, -l * .12, 0), b + d * l * .6 - s * .7]; f.append((k, k + 1, k + 2, k + 3, k + 4))
    geo.add('garden', 'leaf', Geo(v, f, np.zeros((5 * n, 2))), ('#c9b670', '#a9b066', '#d6c48a')[rng.integers(3)], .15)
def sky(time):
    """A dome round everything, painted by town_surfaces.py: u goes round from +x by way of +z, v = sqrt((height in degrees + 8) / 98)."""
    n, E = 48, [-8, -4, -2, -1, 0, 1, 2, 3.5, 5, 7, 10, 14, 19, 26, 35, 47, 62, 78, 90]; r = 7400; v = [(cos(i * 2 * PI / n) * cos(math.radians(e)) * r, sin(math.radians(e)) * r, sin(i * 2 * PI / n) * cos(math.radians(e)) * r) for e in E for i in range(n + 1)]; f, uv = [], []
    for j in range(len(E) - 1):
        for i in range(n): q = [(j, i), (j, i + 1), (j + 1, i + 1), (j + 1, i)]; q = q[:3] if j == len(E) - 2 else q; f.append([a * (n + 1) + b for a, b in q]); uv += [(b / n, math.sqrt((E[a] + 8) / 98)) for a, b in q]
    geo.add('sky', 'sky', Geo(v, f, np.array(uv)), '#ffffff', .01)


def town(L, near=('family', 'grandma', 'beach', 'lighthouse'), time='afternoon'):
    """Everything. `near`: which of the places one flies close to; the others get less of the light page."""
    rng = np.random.default_rng(21); H.R = np.random.default_rng(4); H.LIGHT.update(lit=TIMES[time]['lit'], dusk=time == 'dusk'); start = len(geo.COLLECT)
    for n, build in (('family', H.family), ('grandma', H.grandma), ('beach', H.beach)):
        k = len(geo.COLLECT)
        with spot(*PLOTS[n], 'house'): build()
        if n not in near: geo.COLLECT[k:] = [(*c[:4], c[4] * .6, c[5]) for c in geo.COLLECT[k:]]
    with spot(205, 71): rosearch(0, 0, .95, 1.6, .2, PI / 2)
    ground(rng); sea(rng); downs(rng); lighthouse(time); pier(time); telegraph(); hedge(*HEDGE); van(time); lawn(rng); sky(time)
    for x, z, h, r, k in TREES: (oak(x, z, h, r, (LEAF, '#7ea045', '#5f8f3a')[int(abs(x)) % 3]) if k == 'oak' else poplar(x, z, h, r))
    for i, p in enumerate(PALMS): palm(*p, ((.5, -.2), (.4, .3), (-.5, .2), (.6, .1))[i])
    for p in LAMPS: streetlamp(*p)
    for i, c in enumerate(COTTAGES): cottage(*c, i)
    for b, t, s in zip(BOATS, ('#2f62c9', WHITE, '#d8362e'), ('#fff3df', '#fbe3c2', '#ffe9e4')): yacht(*b, t, s)
    for i in range(44):  # trees and houses further off
        a = rng.uniform(1.75, 5.1); r = rng.uniform(1750, 3300); x, z = cos(a) * r, sin(a) * r * .8 + 300
        if shore(x, z) > 90 and abs(z - 265) > 120: oak(x, z, rng.uniform(180, 260), rng.uniform(75, 120), (LEAF, '#6b9440', '#5f8f3a')[i % 3], 0)
    for x, z in ((-1750, -560), (-2050, -300), (-1850, 30), (-2300, 120), (-1950, 480), (-1500, 900), (-900, 980), (-300, 1050), (-2500, -700), (-1650, -900)): farhouse(x, z, rng.uniform(.95, 1.15), rng)
    return geo.COLLECT[start:]
