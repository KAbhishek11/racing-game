"""Kit and furniture for the clock tower (room_tower.py). Things on the round wall are modelled facing +z and turned in with inward(),
or swept along it: a = angle as atan2(z, x), r = distance from the middle of the tower."""
import math, numpy as np
from geo import *
from room_living import grain, pillow, leaf

PI = math.pi
R = 90
WOOD, DARK, PALE, IVORY = '#ffffff', '#b7a294', '#fff1e2', '#efe6d2'
BRASS, OLDBRASS, IRON, BRONZE, STEEL = '#ecc272', '#c09654', '#3d3a38', '#a8713a', '#c9c6be'
TIMBER = '#d8c4b2'


def inward(g, a, y=0, r=R, **t):
    """Puts a piece modelled facing +z (x along the wall) at the wall, looking at the middle."""
    return (g.at(**t) if t else g).at(math.cos(a) * r, y, math.sin(a) * r, ry=math.atan2(-math.cos(a), -math.sin(a)))


def sweep(prof, a0, a1, y=0., step=.092, closed=True, caps=True, seams=()):
    """Runs a profile (r, height), anticlockwise, round the tower; y is a height or a function of the angle."""
    n = max(1, math.ceil(abs(a1 - a0) / step - 1e-6)); A = sorted({round(float(q), 5) for q in np.linspace(a0, a1, n + 1)} | {round(float(q), 5) for q in seams if a0 < q < a1}); n = len(A) - 1; m = len(prof); Y = [y(q) if callable(y) else y for q in A]
    L = np.r_[0, np.cumsum([math.dist(prof[i], prof[(i + 1) % m]) for i in range(m)])]; rm = max(p[0] for p in prof); f, uv = [], []
    v = [(math.cos(q) * r, h + e, math.sin(q) * r) for q, e in zip(A, Y) for r, h in prof]; S = np.r_[0, np.cumsum([math.hypot((A[i + 1] - A[i]) * rm, Y[i + 1] - Y[i]) for i in range(n)])]
    for i in range(n):
        for j in range(m if closed else m - 1): k = (j + 1) % m; f.append((i * m + j, i * m + k, (i + 1) * m + k, (i + 1) * m + j)); uv += [(S[i], L[j]), (S[i], L[j + 1]), (S[i + 1], L[j + 1]), (S[i + 1], L[j])]
    if caps: f += [tuple(range(m))[::-1], tuple(n * m + j for j in range(m))]; uv += [prof[j] for j in range(m)][::-1] + list(prof)
    return Geo(v, f, np.array(uv, float))


def rr(r0, r1, y0, y1, e=.3): return [(r0 + e, y0), (r1 - e, y0), (r1, y0 + e), (r1, y1 - e), (r1 - e, y1), (r0 + e, y1), (r0, y1 - e), (r0, y0 + e)] if e else [(r0, y0), (r1, y0), (r1, y1), (r0, y1)]
def shelfprof(r0, y0, y1, e=.3, r1=R): return [(r1, y1), (r0 + e, y1), (r0, y1 - e), (r0, y0 + e), (r0 + e, y0), (r1, y0)]      # open towards the wall


def block(w, h, d, e=.5, r=None):
    """Hand-dressed stone without a back, facing +z."""
    v = np.array([(-w / 2, 0, 0), (w / 2, 0, 0), (w / 2, h, 0), (-w / 2, h, 0), (-w / 2 + e, e, d), (w / 2 - e, e, d), (w / 2 - e, h - e, d), (-w / 2 + e, h - e, d)], float)
    if r is not None: v[4:] += r.uniform(-.22, .22, (4, 3))
    return Geo(v, [(4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)])


def ring(r, y, q, n=48, seg=7): return tube([(math.cos(t) * r, y, math.sin(t) * r) for t in np.linspace(0, 2 * PI, n + 1)[:-1]], q, seg, True)
def rod(a, b, r=.3, seg=8): return tube([a, b], r, seg)
def shade(h, k): c = lin(h) * k; return np.clip(c, 0, 1)
def tone(g, h, r, d=.12): return np.tile(shade(h, r.uniform(1 - d, 1 + d)), (len(g.v), 1))


# ---------------------------------------------------------------- wheels of the clock
def gear(n, module, w, spokes=6, hub=None, c=BRASS, rim=None, arbor=None, small=False):
    """Clock wheel turning about z, centred on its hub: real teeth with rounded tips, a rim, tapering spokes and a hub. Returns parts."""
    rp = n * module / 2; ro, ri = rp + module * .95, rp - module * 1.15; rim = rim or max(1.6, rp * .13); rr_ = ri - rim; hub = hub or max(1.5, rp * .16); e = min(.28, w * .15)
    p = 2 * PI / n; prof = [(-.5, ri), (-.25, ri), (-.09, ro), (.09, ro), (.25, ri)] if small else [(-.5, ri), (-.29, ri), (-.235, rp), (-.085, ro), (.085, ro), (.235, rp), (.29, ri)]
    th = np.array([(i + q) * p for i in range(n) for q, _ in prof]); rad = np.array([k for _ in range(n) for _, k in prof]); m = len(th); v = []
    rows = ((-w / 2, 0, 1), (-w / 2, 0, 0), (w / 2, 0, 0), (w / 2, 0, 1)) if small else ((-w / 2, e, 1), (-w / 2, e, 0), (-w / 2 + e, 0, 0), (w / 2 - e, 0, 0), (w / 2, e, 0), (w / 2, e, 1)); k = len(rows) + 2
    for z, d, inner in rows:
        q = np.full(m, rr_ + e) if inner else rad - d; v += [(math.cos(a) * u, math.sin(a) * u, z) for a, u in zip(th, q)]
    v += [(math.cos(a) * rr_, math.sin(a) * rr_, z) for z in (w / 2 - e, -w / 2 + e) for a in th]; f = []
    for lo, hi in ((q, (q + 1) % k) for q in range(k)):
        for i in range(m): j = (i + 1) % m; f.append((lo * m + i, lo * m + j, hi * m + j, hi * m + i))
    g = Geo(v, f); g.uv = np.array([(g.v[i][0], g.v[i][1] + g.v[i][2]) for x in g.f for i in x]); out = [('brass', g, c)]
    for i in range(spokes):
        a = i * 2 * PI / spokes; b = max(.9, rp * .09); s = slab([(-b, hub * .6), (b, hub * .6), (b * .62, (hub + rr_) / 2), (b * .95, rr_ + .3), (-b * .95, rr_ + .3), (-b * .62, (hub + rr_) / 2)], w * .62, .15); out.append(('brass', s.at(rz=a), c))
    H = lathe([(0, -w * .95), (hub * .7, -w * .95), (hub, -w * .75), (hub, w * .75), (hub * .7, w * .95), (0, w * .95)], 12 if small else 16).at(rx=PI / 2); out.append(('brass', H, c))
    if arbor: out.append(('metal', cyl(hub * .36, hub * .36, arbor, 12).at(0, -arbor / 2, 0).at(rx=PI / 2), STEEL))
    for i in range(0 if small else spokes): a = (i + .5) * 2 * PI / spokes; out.append(('metal', ball(.32, 8, 5).at(math.cos(a) * hub * .72, math.sin(a) * hub * .72 - .32, w * .82), STEEL))
    return out


def lantern_pinion(n, r, w, c=STEEL):
    out = [('metal', cyl(r + .6, r + .6, .7, 24, .15).at(0, s, 0).at(rx=PI / 2), c) for s in (-w / 2 - .7, w / 2)]
    return out + [('metal', rod((math.cos(a) * r * .82, math.sin(a) * r * .82, -w / 2), (math.cos(a) * r * .82, math.sin(a) * r * .82, w / 2), .5, 8), c) for a in np.linspace(0, 2 * PI, n + 1)[:-1]]


def bell(r, c=BRONZE):
    """Cast bronze bell, mouth at y 0. Returns parts; about 1.9 r tall with its crown."""
    k = [(.90, .02), (1, 0), (1.0, .05), (.93, .16), (.80, .36), (.68, .62), (.60, .92), (.565, 1.14), (.52, 1.27), (.40, 1.36), (.2, 1.40), (0, 1.40)]; o = [('bronze', lathe([(x * r, y * r) for x, y in k], 40), c)]
    o.append(('bronze', lathe([(x * r, y * r) for x, y in [(0, 1.3), (.36, 1.28), (.5, 1.1), (.55, .8), (.66, .5), (.8, .22), (.9, .02)]], 28), '#6b4a2c'))
    for y, q in ((.16, .94), (.22, .905), (.95, .605), (1.02, .595), (1.17, .565)): o.append(('bronze', ring(q * r, y * r, .022 * r, 40, 4), c))
    for i in range(4): a = i * PI / 2; o.append(('bronze', tube([(math.cos(a) * r * .06, r * 1.38, math.sin(a) * r * .06), (math.cos(a) * r * .2, r * 1.5, math.sin(a) * r * .2), (math.cos(a) * r * .16, r * 1.64, math.sin(a) * r * .16), (0, r * 1.7, 0)], .055 * r, 7), c))
    o += [('metal', rod((0, r * 1.3, 0), (0, r * .12, 0), .035 * r, 7), IRON), ('metal', ball(.13 * r, 16, 10).at(0, -.02 * r, 0), IRON)]; return o


# ---------------------------------------------------------------- books and keepsakes
SPINES = ['#7d2f28', '#24465e', '#b98a3a', '#33523f', '#d9cba8', '#5d3350', '#2c2a31', '#a9572f', '#4f7387', '#6f7a44', '#8a6a4a', '#432f55', '#1f5a5c', '#93402f', '#c4a878', '#3b3f58']     # same order as in src/races/tower_art.ts: sixteen across, two rows


def tome(w, h, d, i, r):
    """Cloth-bound book standing on y 0, spine facing +z. Few faces, there are hundreds."""
    c = SPINES[i % 16]; b, q = -d / 2, d / 2; P = [(-w / 2, b), (-w / 2, q - .4), (-w * .3, q), (w * .3, q), (w / 2, q - .4), (w / 2, b)]
    v = [(x, y, z) for y in (0, h) for x, z in P] + [(x, h, z) for x, z in ((-w / 2 + .22, b), (-w / 2 + .22, q - .7), (w / 2 - .22, q - .7), (w / 2 - .22, b))] + [(x, h - .45, z) for x, z in ((-w / 2 + .22, b), (-w / 2 + .22, q - .7), (w / 2 - .22, q - .7), (w / 2 - .22, b))]
    f = [(0, 1, 7, 6), (4, 5, 11, 10), (6, 7, 13, 12), (10, 11, 15, 14), (7, 8, 13), (8, 9, 14, 13), (9, 10, 14), (12, 13, 17, 16), (13, 14, 18, 17), (14, 15, 19, 18)]
    u0, v0, t = (i % 16) / 16, (i // 16 % 2) / 2, 1 / 16; U = lambda x: u0 + t * (.03 + .94 * (x / w + .5)); sf = [(1, 2, 8, 7), (2, 3, 9, 8), (3, 4, 10, 9)]; k = shade('#ffffff', r.uniform(.72, 1)); k = np.tile(k, (20, 1))
    s = Geo(v, sf, np.array([(U(v[j][0]), v0 + .004 + .492 * v[j][1] / h) for x in sf for j in x])); g = Geo(v, f); p = Geo(v[16:], [(0, 1, 2, 3)]); return [('art_towerspines', s, k), ('satin', g, np.tile(lin(c) * k[0], (20, 1))), ('matte', p, '#e6d8b8')]


def globe(rad, c='#8a5a34'):
    """Terrestrial globe on a turned stand, about 3.4 rad tall."""
    n, m = 28, 14; v = [(math.cos(2 * PI * i / n) * math.sin(PI * j / m) * rad, -math.cos(PI * j / m) * rad, math.sin(2 * PI * i / n) * math.sin(PI * j / m) * rad) for j in range(m + 1) for i in range(n + 1)]; f, uv = [], []
    for j in range(m):
        for i in range(n): a = j * (n + 1) + i; q = [(a, i, j), (a + n + 1, i, j + 1), (a + n + 2, i + 1, j + 1), (a + 1, i + 1, j)]; q = q[1:] if j == 0 else q[:1] + q[2:] if j == m - 1 else q; f.append([k[0] for k in q]); uv += [(1 - k[1] / n, k[2] / m) for k in q]
    cy = rad * 2.25; tilt = dict(rz=-.41); o = [('art_towerglobe', Geo(v, f, np.array(uv)).at(**tilt).at(0, cy, 0), '#ffffff')]
    o.append(('brass', tube([(math.sin(t) * rad * 1.12, math.cos(t) * rad * 1.12, 0) for t in np.linspace(0, 2 * PI, 29)[:-1]], rad * .05, 6, True).at(0, cy, 0), BRASS)); o.append(('walnut', lathe([(rad * 1.16, -.05 * rad), (rad * 1.42, -.05 * rad), (rad * 1.42, .06 * rad), (rad * 1.16, .06 * rad)] + [(rad * 1.16, -.05 * rad)], 30).at(0, cy, 0), WOOD))
    for s in (-1, 1): o.append(('brass', ball(rad * .09, 10, 6).at(-s * math.sin(.41) * -rad * 1.1, s * math.cos(.41) * rad * 1.1 - rad * .09 + cy, 0), BRASS))
    for i in range(3): a = i * 2.094 + .5; ca, sa = math.cos(a), math.sin(a); o.append(('walnut', tube([(ca * q * rad, y * rad, sa * q * rad) for q, y in ((1.3, 2.2), (1.22, 1.6), (.8, 1.05), (.2, .75))], rad * .075, 8), WOOD)); o.append(('walnut', tube([(ca * q * rad, y * rad, sa * q * rad) for q, y in ((.1, .5), (.5, .34), (.95, .08))], [rad * .12, rad * .1, rad * .08], 8), WOOD))
    o.append(('walnut', lathe([(q * rad, y * rad) for q, y in ((0, .2), (.14, .22), (.2, .34), (.12, .5), (.22, .66), (.16, .8), (.1, .95), (0, 1))], 18), WOOD)); return o


def telescope(l=34, h=30, up=.5):
    """Brass refractor on a wooden tripod; it looks along +z."""
    T = lambda q: [(m, g.at(0, -0, 0, rx=PI / 2 - up).at(0, h, 0), c) for m, g, c in q]; r = l * .062
    o = T([('hide', lathe([(r, -l * .1), (r, l * .52)], 24), '#5b2f22'), ('brass', lathe([(r * 1.0, l * .5), (r * 1.18, l * .5), (r * 1.18, l * .62), (r * 1.3, l * .63), (r * 1.3, l * .66), (r * 1.1, l * .66), (r * 1.05, l * .6), (0, l * .6)], 24), BRASS), ('brass', lathe([(0, -l * .46), (r * .5, -l * .46), (r * .5, -l * .42), (r * .36, -l * .41), (r * .36, -l * .33), (r * .56, -l * .33), (r * .56, -l * .2), (r * .8, -l * .2), (r * .8, -l * .1), (r * 1.12, -l * .1), (r * 1.12, -l * .05), (r, -l * .05)], 24), BRASS), ('brass', ring(r * 1.05, l * .2, .35, 24, 6), BRASS), ('brass', rod((r * 1.5, -l * .3, 0), (r * 1.5, l * .02, 0), .32, 8), BRASS), ('gloss', lathe([(r * 1.04, l * .603), (0, l * .603)], 20), '#1b2430')])
    o += [('brass', cyl(1.5, 1.3, 3.4, 16).at(0, h - 4.2, 0), BRASS), ('brass', cyl(2.2, 2.2, 1, 18).at(0, h - 5.2, 0), BRASS)]
    for i in range(3):
        a = i * 2.094 + .52; ca, sa = math.cos(a), math.sin(a); f = h * .42
        for s in (-1, 1): o.append(('oak', grain(rod((ca * 1.6 - sa * s * .7, h - 5, sa * 1.6 + ca * s * .7), (ca * f * .62 - sa * s * .35, h * .36, sa * f * .62 + ca * s * .35), .42, 6)), '#c99a6a'))
        o.append(('oak', grain(tube([(ca * f * .52, h * .48, sa * f * .52), (ca * f, .8, sa * f)], .55, 7)), '#c99a6a')); o.append(('brass', cyl(.3, .75, 1.4, 10).at(ca * f, 0, sa * f), BRASS)); o.append(('brass', rod((0, h * .4, 0), (ca * f * .56, h * .4, sa * f * .56), .16, 5), OLDBRASS))
    return o


def armchair(c='#7c3b30', w=30):
    """Deep wing chair with worn arms, facing +z; 30 wide, 28 deep, 36 high."""
    o = []; V = lambda g, k=c, m='velvet': o.append((m, g, k))
    def worn(g, top, k=.45):  # rubbed pale where people sit and lean
        g.mapped(); y = g.v[:, 1]; q = np.clip((y - top) / 1.4, 0, 1)[:, None] * k; return lin(c) * (1 - q) + lin('#c79a78') * q
    base = cushion(w - 4, 8, 25, .4, 4, 1.2).at(0, 5, 0); V(base); s = cushion(w - 11, 5.4, 22, 1.5, 7, 2).at(0, 12, 1.6); V(s, worn(s, 17.6, .35))
    b = cushion(w - 10, 25, 7, 1.6, 7, 2.6).at(0, 0, 0).at(0, 13, -9, rx=-.17); V(b, worn(b, 31, .5))
    for x in (-5, 0, 5):
        for y in (20, 26, 32) if x else (23, 29): V(ball(.55, 6, 4, .6).at(rx=PI / 2).at(x, y - 0, -5.5 - (y - 13) * .175), '#5a2a22')
    for x in (-1, 1):
        a = cushion(5.6, 14, 24, .5, 4, 1.8).at(x * (w / 2 - 2.8), 5.4, 0); V(a); t = tube([(x * (w / 2 - 2.6), 19.2, z) for z in (-10, -9.4, 0, 11.4, 12.6)], [2.4, 3.3, 3.3, 3.3, 2.6], 14); V(t, worn(t, 21, .75)); V(cyl(2.7, 2.7, .7, 18).at(rx=PI / 2).at(x * (w / 2 - 2.6), 19.2, 12.3), '#6c3329')
        g = slab([(-11, 18), (3.6, 20), (1.4, 26), (-1.2, 33), (-4, 36.4), (-12.4, 36.4), (-13.4, 30)], 3.2, .9); V(grain(g).at(ry=-PI / 2).at(x * (w / 2 - 3.2), 0, -1.4, rx=-0))
    for x in (-1, 1): V(lathe([(0, 0), (.9, 0), (1.2, .8), (.8, 1.6), (1.6, 4), (1.7, 5.6), (0, 5.6)], 14).at(x * (w / 2 - 4), 0, 10), WOOD, 'walnut'); V(tube([(x * (w / 2 - 4), 5.4, -9), (x * (w / 2 - 4), 2.6, -10.4), (x * (w / 2 - 4), .2, -12.4)], [1.4, 1.1, .8], 8), WOOD, 'walnut')
    p = pillow(12, 4.6, 7); V(p.at(-4.4, 22.6, -2.6, rx=-.34, rz=.16, ry=.12), '#c9a04e', 'fabric'); return o


def reading_lamp(h=46):
    s = lathe([(8.2, 0), (8.3, .3), (5.4, 8), (5.2, 8.3)], 28); return [('brass', lathe([(0, 0), (5.4, 0), (5.6, .6), (4.6, 1.3), (1.4, 2), (.9, 3.4), (.55, 4.4), (.55, h - 13), (1.1, h - 12.6), (1.1, h - 11), (.4, h - 10), (.4, h - 2)], 14), BRASS), ('glow', s.at(0, h - 9.4, 0), '#ffe0ae'), ('glow', lathe([(0, 5), (7.8, .5)], 20).at(0, h - 9.4, 0), '#fff0cf'), ('brass', ring(8.3, h - 9.3, .2, 28, 4), OLDBRASS), ('brass', ring(5.3, h - 1.1, .2, 20, 4), OLDBRASS), ('brass', rod((1.4, h - 9.6, 0), (1.4, h - 15, 0), .08, 4), BRASS), ('brass', ball(.35, 8, 6).at(1.4, h - 15.6, 0), BRASS)]


def side_table(h=17, r=8):
    o = [('walnut', grain(lathe([(0, h - 1.4), (r - .6, h - 1.4), (r, h - .8), (r, h - .3), (r - .4, h), (0, h)], 28)), WOOD), ('walnut', lathe([(0, 3), (1.4, 3), (1.7, 5), (.9, 7), (1.2, 10), (.8, 13), (1.6, h - 1.4)], 12), WOOD)]
    return o + [('walnut', tube([(math.cos(a) * q, y, math.sin(a) * q) for q, y in ((.9, 5), (3.4, 4), (5.6, 1.2), (6.6, .6))], .8, 8), WOOD) for a in (0, 2.09, 4.19)]


def teacup(c='#dfe6e6'):
    g = lathe([(0, .1), (2.6, .5), (2.7, .7), (1, .5), (1, .8), (1.5, 1.4), (1.9, 2.8), (1.75, 2.8), (1.3, 1.5), (0, 1.2)], 22); return [('china', g, c), ('china', tube([(1.7, 2.4, 0), (2.6, 2.4, 0), (2.6, 1.5, 0), (1.5, 1.4, 0)], .18, 5), c), ('gloss', lathe([(1.72, 2.4), (0, 2.4)], 18), '#5b2f14')]


def stove(pipe, elbow_r):
    """Pot-bellied cast-iron stove, door towards +z. pipe: height at which the flue turns back into the wall; elbow_r: how far behind it the wall is."""
    o = []; I = lambda g, c=IRON, m='iron': o.append((m, g, c))
    I(lathe([(0, 5), (8.4, 5), (9, 5.8), (8.4, 6.8), (8.2, 9), (8.8, 10), (10.2, 14), (10.6, 18), (10, 22), (8.4, 25), (8, 26), (8.8, 26.6), (9.6, 27.2), (9.6, 28), (8.8, 28.4), (0, 28.4)], 24))
    for y, r in ((10, 8.9), (25.4, 8.4)): I(ring(r, y, .35, 24, 4))
    for i in range(4): a = i * PI / 2 + PI / 4; I(tube([(math.cos(a) * q, y, math.sin(a) * q) for q, y in ((7, 6), (9, 4.4), (9.2, 2), (10.6, .5))], [1.2, 1, .8, 1.1], 8))
    I(box(9, 9, 1.4, .8, 2).at(0, 13, 10.2)); I(box(7, 5.4, .5, .5, 2).at(0, 15, 11), '#1b1918')
    for i in range(3): o.append(('glow', box(1.5, 3.8, .4, .3, 1).at((i - 1) * 2.1, 15.8, 11.15), '#ff9a4a'))
    I(tube([(4.8, 16, 11.4), (5.4, 17.6, 12.4), (5.4, 19.4, 12.4)], .3, 6), BRASS, 'brass'); I(box(8, 2.6, 5, .5, 1).at(0, 7, 9.5)); I(ball(.5, 10, 6).at(0, 8, 12.2), BRASS, 'brass')
    y0 = 28; P = [(0, y0, -4.5), (0, pipe - 5, -4.5), (0, pipe - 2, -5.4), (0, pipe - .4, -7.6), (0, pipe, -10), (0, pipe, -elbow_r)]; I(tube(P, 2.3, 14), '#4a4745'); I(lathe([(2.3, 0), (3.6, 0), (3.2, 1.2), (2.3, 1.4)], 20).at(0, y0 + .4, -4.5))
    for y in np.arange(y0 + 14, pipe - 7, 15): I(lathe([(2.3, 0), (2.75, .2), (2.75, 1.3), (2.3, 1.5)], 18).at(0, y, -4.5))
    I(lathe([(2.3, 0), (4.6, 0), (4.6, .5), (2.6, 1)], 16).at(rx=PI / 2).at(0, pipe, -elbow_r)); I(box(.5, 3, .4, .1, 1).at(0, y0 + 8, -1.9), BRASS, 'brass'); I(rod((0, y0 + 9.5, -2), (0, y0 + 9.5, .3), .25, 6), BRASS, 'brass')
    k = dict(x=2.6, y=28.4, z=2.4, ry=.7); E = '#3f6d78'
    for m, g, c in [('gloss', lathe([(0, 0), (3.4, 0), (4, .6), (4.1, 1.6), (3.3, 4), (2, 5), (1.8, 5.2), (0, 5.8)], 20), E), ('gloss', ball(.5, 10, 6).at(0, 5.7, 0), '#1d1b1b'), ('gloss', tube([(3.4, 1.8, 0), (5, 2.6, 0), (5.8, 4.4, 0)], [.8, .55, .4], 10), E), ('metal', tube([(-2.4, 4.6, 0), (-2.2, 7.4, 0), (0, 8.6, 0), (2.2, 7.4, 0), (2.4, 4.6, 0)], .22, 6), STEEL), ('oak', cyl(.5, .5, 2.6, 10).at(rz=PI / 2).at(1.3, 8.6, 0), '#c99a6a')]: o.append((m, g.at(**k), c))
    return o


def log(l, r, rng):
    n = 8; q = [r * rng.uniform(.9, 1.08) for _ in range(n)]; P = [(math.cos(i / n * 2 * PI) * q[i], math.sin(i / n * 2 * PI) * q[i]) for i in range(n)]; v = [(x, y, z) for z in (-l / 2, l / 2) for x, y in P]
    side = Geo(v, [(i, (i + 1) % n, n + (i + 1) % n, n + i) for i in range(n)]); ends = Geo(v, [tuple(range(n))[::-1], tuple(range(n, 2 * n))]); ends.uv = np.array([(v[i][0] * .3 / r + .5, v[i][1] * .3 / r + .5) for x in ends.f for i in x]); return [('walnut', side, '#8d7a68'), ('endgrain', ends, '#e8c79a')]


def basket(r, h, c='#c79a5c'):
    o = [('fabric', lathe([(0, .3), (r * .86, 0), (r, h * .5), (r * 1.06, h), (r * .96, h), (r * .9, h * .5), (r * .8, .8), (0, .8)], 20), c)]
    for i in range(5): o.append(('fabric', ring(r * (.88 + .19 * i / 4), h * (.04 + .24 * i), .42, 20, 4), ('#b98a4e', '#d6ab6c')[i % 2]))
    return o


# small things for the shelves, all standing on y 0 and under 8 wide
def keepsake(k, r):
    if k == 0: return [('walnut', slab([(-3, 0), (3, 0), (3, 4), (2.4, 5.6), (1.2, 6.6), (0, 6.9), (-1.2, 6.6), (-2.4, 5.6), (-3, 4)], 2.6, .25), WOOD), ('china', lathe([(2, .2), (0, .2)], 22).at(rx=PI / 2).at(0, 3.8, 1.35), '#efe6cf'), ('brass', ring(2.05, 0, .18, 24, 5).at(rx=PI / 2).at(0, 3.8, 1.5), BRASS), ('matte', box(.22, 1.6, .1, 0).at(0, 3.8, 1.65), '#1d1713'), ('matte', box(.22, 1.2, .1, 0).at(rz=-1.2).at(0, 3.8, 1.65), '#1d1713')]
    if k == 1: return [('china', lathe([(0, 0), (1.4, 0), (1.5, .4), (2.6, 2.6), (2.7, 4.2), (1.7, 5.8), (.9, 6.8), (1, 7.8), (1.3, 8.2), (1, 8.1), (.7, 7), (0, 6)], 24), ('#3f6d78', '#d9cfb6', '#b0683c')[r.integers(3)])]
    if k == 2: return [('hide', box(6, 3.4, 4, .4, 2), '#6b3f28'), ('brass', box(6.2, .5, 4.2, .15, 1).at(0, 2.2, 0), BRASS), ('brass', box(1, 1.2, .4, .1, 1).at(0, 1.5, 2.05), BRASS)]
    if k == 3: return [('brass', box(5.4, 7, .6, .25, 1).at(0, .1, 0, rx=-.18), BRASS), ('matte', box(4.2, 5.6, .1, 0).at(0, .8, .36, rx=-.18), '#a48b6a'), ('matte', ball(.9, 10, 6, .8).at(0, 3.4, 0).at(0, 0, -.1, rx=-.18), '#e0c4a0')]
    if k == 4: return [('oak', box(5.4, 5.4, 5.4, .5, 2), '#e0b98a'), ('oak', box(4.2, 4.2, 4.2, .4, 2).at(.3, 5.4, 0, ry=.4), '#c9764a')]
    if k == 5: return [('brass', lathe([(0, 0), (2.2, 0), (2.3, .4), (.8, 1), (.5, 2), (.5, 3.4), (1.3, 4), (1.3, 4.6), (0, 4.6)], 20), BRASS), ('satin', cyl(.75, .7, 4.4, 12).at(0, 4.4, 0), '#f1e6cc')]
    if k == 6:  # small ship: hull, masts and sails
        h = Geo([(-3.4, 2.6, 0), (3.8, 2.8, 0), (-2.8, 2.4, 1), (0, 2.1, 1.35), (2.2, 2.3, .9), (-2.8, 2.4, -1), (0, 2.1, -1.35), (2.2, 2.3, -.9), (-2.4, .8, 0), (0, .6, 0), (2.4, .9, 0)], [(2, 0, 8), (3, 2, 8, 9), (4, 3, 9, 10), (1, 4, 10), (0, 5, 8), (5, 6, 9, 8), (6, 7, 10, 9), (7, 1, 10), (0, 2, 3, 6, 5), (3, 4, 1, 7, 6)]); o = [('walnut', h, WOOD), ('walnut', box(4.6, .7, 2, .2, 1), WOOD)]
        for x, t in ((-1.4, 6.8), (1.3, 7.6)): o.append(('oak', rod((x, 2, 0), (x, t, 0), .12, 5), '#c99a6a')); o += [('satin', sheet(3.0 - .5 * i, 1.9, 4, 1, lambda a, b, c: (a, b, .5 - .16 * a * a)).at(x, 2.9 + 2 * i, .1), '#efe4cc') for i in range(2)]
        return o
    if k == 7: return [('china', lathe([(0, 0), (1.8, 0), (2, .4), (2.6, 3.6), (2.7, 4), (2.4, 4), (0, 3.6)], 20), '#b8623c')] + [('leaf', leaf(5, 2, .25, 1.0).at(0, 3.6, 0, rx=.35, ry=i * 1.05), ('#5f8a45', '#4d7a3c')[i % 2]) for i in range(6)]
    if k == 8: return [('gloss', ball(2.3, 20, 12).at(0, .5, 0), '#8fb8bd'), ('walnut', lathe([(0, 0), (1.8, 0), (1.6, .9), (1.2, .9), (0, .5)], 20), WOOD)]
    return [('tin', lathe([(0, 0), (2.4, 0), (2.4, 5), (2.55, 5), (2.55, 6), (2.3, 6.3), (0, 6.3)], 24), ('#b5522f', '#3f6d58', '#c9a04e')[r.integers(3)])]


def fill(put, a0, a1, y, room_, r, r1=R - 1.2, deep=8.5):
    """Books and keepsakes along one curved shelf."""
    a = a0; rs = lambda w: w / (r1 - deep)
    while a < a1 - rs(2.4):
        q = r.random()
        if q < .09 and a1 - a > rs(8): k = int(r.integers(10)); [put(m, inward(g, a + rs(4), y, r1 - deep * .55, ry=r.uniform(-.25, .25)), c, .35) for m, g, c in keepsake(k, r)]; a += rs(8.2); continue
        if q < .15 and a1 - a > rs(10):  # a pile lying down, seen by its spines
            t = 0; n = int(r.integers(2, 5))
            for i in range(n): w = r.uniform(1.5, 2.6); h = r.uniform(7, 8.4); [put(m, inward(g.at(rz=PI / 2).at(h / 2, w / 2 + t, 0), a + rs(4.6), y, r1 - deep / 2), c, .35) for m, g, c in tome(w, h, 6.6, int(r.integers(32)), r)]; t += w + .02
            a += rs(9.4); continue
        n = int(r.integers(4, 10)); set_ = r.random() < .22; i = int(r.integers(32)); h0 = min(room_ - .8, r.uniform(8.6, 11.6)); w0 = r.uniform(1.6, 2.4)
        for j in range(n):
            w = w0 if set_ else r.uniform(1.3, 2.9); h = h0 if set_ else min(room_ - .7, r.uniform(7.4, 12)); d = r.uniform(6, 7.8)
            if a + rs(w) > a1: return
            [put(m, inward(g, a + rs(w / 2), y, r1 - deep + d / 2 + r.uniform(0, .5)), c, .4) for m, g, c in tome(w - .06, h, d, i if set_ else int(r.integers(32)), r)]; a += rs(w)
        if r.random() < .3 and a1 - a > rs(5):  # one leaning in the gap
            h = min(room_ - 1.6, r.uniform(7.6, 9.6)); t = r.uniform(.16, .26); [put(m, inward(g.at(1, 0, 0).at(rz=t).at(-1, 0, 0), a + rs(h * math.sin(t) + 1.1), y, r1 - deep * .55), c, .4) for m, g, c in tome(2, h, 6.8, int(r.integers(32)), r)]; a += rs(h * math.sin(t) + 2.6)
