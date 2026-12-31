"""Balcony of a white house above the sea, late in a summer afternoon: a tiled upper terrace under an awning and a sun deck one flight below. Course and solids live in src/races/balcony.ts; keep positions in step."""
import math, os, sys, bpy, numpy as np
import geo
from geo import Geo, box, cushion, lathe, cyl, ball, tube, slab, sheet, curtain, blob, join, lin
from room_living import leaf
from room_pool import quad, flat, frame, flip, grad, mix, plan, cell, surfboard

PI = math.pi
X, Z, UP, EDGE, RAIL = 186, 134, 36, -35, 32
AMBIENT, AIR = .84, (.44, .71, 1)   # blue sky all round: it alone lights the shade
SUN = {'color': [1, .80, .55], 'strength': 6.2}
SKY = {'color': [.80, .90, 1], 'radiance': .02}   # the whole seaward side counts as one window; the open sky does the work
MATS = {'linen': ('linen', 11, 1, 0, .3), 'teak': ('oak', 80, .72, 0, .7), 'canvas': ('linen', 16, .95, 0, .5), 'wicker': ('fabric', 9, .8, 0, 1), 'glass': (None, 30, .08, .35, 0), 'water': ('peel', 60, .05, 0, .12), 'plaster': ('plaster', 70, .92, 0, .55), 'clay': ('plaster', 40, .85, 0, .5), 'terry': ('wool', 6, 1, 0, 1)}
ART = {'art_tiles': '#a9b4b2', 'art_towels': '#d9a06a', 'art_novel': '#1f5a63', 'art_plate': '#efe9db', 'art_mosaic': '#b9a878'}
PANO = (30, 62, 20)
WHITE, CREAM, BLUE, TEAK, IRON, CLAY, CORAL, STEEL = '#f4efe5', '#f3e8d0', '#3d7391', '#c3b9a8', '#33424a', '#c8764e', '#dc6a4c', '#c3c6c6'
LEAVES = ['#5f8a41', '#4f7a3a', '#6d9449', '#42702f']
VIEWS = [((178, 128, 128), (-60, 30, -30), 62), ((-150, 150, 120), (90, 10, -20), 66), ((170, 60, -110), (-180, 70, 30), 70), ((-60, 66, -20), (-180, 84, -20), 72), ((150, 52, 74), (184, 37, 72), 50), ((128, 60, -2), (156, 28, -26), 55), ((66, 62, 84), (30, 20, 56), 50), ((-58, 96, 72), (-86, 68, 98), 62), ((160, 46, 70), (118, 14, 22), 62)]   # four of the whole place, five close to the props


def lap_views(L, n=18):
    """What the player sees, evenly spaced round the lap, after the fixed views."""
    fr = L['frames']; out = []
    for i in range(n): f = fr[i * len(fr) // n]; p, t = np.array(f['p']), np.array(f['t']); out.append((tuple(p - t * 8 + (0, 2.1, 0)), tuple(p + t * 9 + (0, .95, 0)), 66))
    return out


def lamps(L):
    return [dict(type='point', pos=(152, 38, -23), size=3, dir=(0, 1, 0), color='#ff7a30', radiance=9), dict(type='point', pos=(-212, 96, -14), size=4, dir=(0, -1, 0), color='#ffd9ae', radiance=9)]


# ---------------------------------------------------------------- helpers
def R(m, g, t='#ffffff', w=1.0): geo.add('room', m, g, t, w)
def P(m, g, t='#ffffff', w=1.0): geo.add('props', m, g, t, w)
def F(m, g, t='#ffffff', w=.3): geo.add('far', m, g, t, w)
def wall(m, g, z=0, y=0, out=0, t='#ffffff', w=1.0, **k): R(m, g.at(0, 0, 0, **k).at(-X + out, y, z, ry=PI / 2), t, w)   # against the house, facing the sea
def adder(put, wt=1.0, **p): return lambda m, g, t='#ffffff', w=1.0: put(m, g.at(**p), t, w * wt)
def post(r0, r1, h, seg=12): g = cyl(r0, r1, h, seg); g.uv = g.uv[:, ::-1]; return g   # round timber with the grain running up it
def rod(a, b, r=.5, seg=8): return tube([a, b], r, seg)
def bar(a, b, w, h, r=.2, seg=1):
    """Squared timber from a to b, level or sloping in a plane that stands up."""
    a, b = np.array(a, float), np.array(b, float); d = b - a; l = float(np.linalg.norm(d)); ry = math.atan2(-d[2], d[0]); rz = math.asin(d[1] / l); return box(l, h, w, r, seg).at(0, -h / 2, 0).at(0, 0, 0, rz=rz).at(0, 0, 0, ry=ry).at(*((a + b) / 2))
def leaves(rng, n, place, size, cols, page='props', w=.35, flat_=.5, wide=.5):
    """Many small folded leaves as one mesh. place(i) gives a point and the way the leaf looks."""
    v, f, c = [], [], []
    for i in range(n):
        p, out = place(i); out = np.array(out, float) + rng.normal(0, flat_, 3); out /= np.linalg.norm(out) + 1e-9; side = np.cross(out, rng.normal(0, 1, 3)); side /= np.linalg.norm(side) + 1e-9; up = np.cross(out, side); s = size * rng.uniform(.7, 1.25); k = len(v)
        v += [np.array(p) - up * s * .5, np.array(p) + side * s * wide * .5 + out * s * .1, np.array(p) + up * s * .5, np.array(p) - side * s * wide * .5 + out * s * .1]; f += [(k, k + 1, k + 2, k + 3)]; q = lin(cols[int(rng.integers(len(cols)))]) * rng.uniform(.8, 1.15); c += [q] * 4
    g = Geo(np.array(v), f, np.zeros((4 * n, 2))); geo.add(page, 'leaf', g, np.array(c), w)
def heap(rng, x, y, z, a, b, c): return lambda i: (lambda d, k: ((x + d[0] * a * k, y + d[1] * b * k, z + d[2] * c * k), d))((lambda q: q / np.linalg.norm(q))(rng.normal(0, 1, 3) + (0, .25, 0)), rng.uniform(.62, 1))
def pot(put, x, y, z, r, h, c, w=.8):
    """Thrown clay pot with a rolled rim, filled with soil."""
    A = adder(put, w, x=x, y=y, z=z); A('clay', lathe([(0, 0), (r * .66, 0), (r * .7, .4), (r * .93, h * .82), (r, h * .84), (r, h - .5), (r * .95, h), (r * .84, h), (r * .82, h - 2)], 30), c); A('matte', lathe([(r * .84, h - 1.8), (0, h - 1.2)], 20), '#4a372a', .4)


def pictures():
    """The painted sky stands in for the plain blue one when ART_PNG names a folder of rendered prints; either way it is as bright as open air, not as a view through a window."""
    d = os.environ.get('ART_PNG', '') if 'preview' in sys.argv else ''; sky = bpy.data.materials['sky'].node_tree.nodes['Principled BSDF']; sky.inputs['Emission Strength'].default_value = 1
    for n in ['sky_balcony', *ART]:
        f = os.path.join(d, n.replace('art_', '') + '.png')
        if not d or not os.path.exists(f): continue
        t = bpy.data.materials['sky' if n == 'sky_balcony' else n].node_tree; i = t.nodes.new('ShaderNodeTexImage'); i.image = bpy.data.images.load(f); b = t.nodes['Principled BSDF']; t.links.new(i.outputs['Color'], b.inputs['Emission Color' if n == 'sky_balcony' else 'Base Color'])
        if n == 'sky_balcony': b.inputs['Emission Strength'].default_value = 4.6


# ---------------------------------------------------------------- sky, coast and neighbours
def dome():
    AZ, EL = ([-180, -130, 130, 180], [0, .04, .96, 1]), ([-40, 0, 36, 90], [0, .36, .86, 1]); az = [-180, -165, -147, *np.linspace(-130, 130, 53), 147, 165, 180]; el = [-40, -30, -20, -12, -6, -2, 0, 2, 5, 9, 14, 20, 28, 36, 48, 62, 76, 90]; n = len(az); v, f, uv = [], [], []
    for e in el:
        for a in az: q, t = math.radians(a), math.radians(e); v.append((640 * math.cos(t) * math.cos(q), 62 + 640 * math.sin(t), 640 * math.cos(t) * math.sin(q)))
    m = lambda i, j: (np.interp(az[i], *AZ), np.interp(el[j], *EL))
    for j in range(len(el) - 1):
        for i in range(n - 1): a = j * n + i; f.append((a, a + 1, a + n + 1, a + n)); uv += [m(i, j), m(i + 1, j), m(i + 1, j + 1), m(i, j + 1)]
    geo.add('room', 'sky', Geo(v, f, np.array(uv)), '#ffffff', .01)


def coast(rng):
    """Terraced slope below the rails with scrub, cypresses and a few white houses either side."""
    def ground(x, z): d = max(0, x - 150); return -52 - .62 * d - .0016 * d * d - 7 * math.sin(z * .021 + 1) * min(1, d / 60) + (0 if abs(z) < 150 else min(26, (abs(z) - 150) * .2)) * (1 if x < 200 else .5)
    v, f, c = [], [], []; xs, zs = np.linspace(-260, 470, 24), np.linspace(-520, 520, 34)
    for x in xs:
        for z in zs: v.append((x, ground(x, z), z)); c.append(mix('#8b8a5c', '#b7a478', .5 + .5 * math.sin(x * .11 + z * .07)) * rng.uniform(.8, 1.1))
    n = len(zs)
    for i in range(len(xs) - 1):
        for j in range(n - 1): a = i * n + j; f.append((a, a + 1, a + n + 1, a + n))
    geo.add('far', 'matte', Geo(v, f), np.array(c), .1)
    def bush(x, z, r, c, h=.8):
        g = ball(1, 10, 6); g.v[:, 1] -= .4; k = 1 + .09 * np.sin(g.v[:, 0] * 3 + x) * np.cos(g.v[:, 2] * 3 + z); g.v = g.v * k[:, None] * (r, r * h, r) + (x, ground(x, z) - r * .5, z); F('matte', g, grad(g, lambda a, b, d: lin(c) * (.55 + .6 * min(1, max(0, (b - ground(x, z)) / (r * 1.3))))), .12)
    for i in range(92):
        z = rng.uniform(-330, 330) if i < 48 else (-1) ** i * rng.uniform(150, 236); x = rng.uniform(205, 330) if abs(z) < 150 else rng.uniform(-150, 300); bush(x, z, rng.uniform(9, 21), ['#5d7546', '#6f8450', '#4c6640', '#8a8f5a', '#7d6f8e'][int(rng.integers(5))])
    for x, z, h in ((214, -158, 104), (232, -176, 92), (150, -190, 118), (90, -205, 126), (205, 172, 96), (176, 196, 122), (226, 208, 88), (60, 214, 116), (-20, -230, 128), (262, -60, 62), (270, 52, 58)):
        y = ground(x, z); g = lathe([(1.4, 0), (1.4, h * .08), (h * .085, h * .13), (h * .1, h * .3), (h * .085, h * .55), (h * .05, h * .82), (0, h)], 14); g.v[:, [0, 2]] *= (1 + .06 * np.sin(g.v[:, 1] * .8 + np.arctan2(g.v[:, 2], g.v[:, 0]) * 5))[:, None]; g = g.at(x, y, z); F('matte', g, grad(g, lambda a, b, c: mix('#2f4a32', '#5c7a45', .35 + .5 * math.sin(b * 1.3 + a))), .2)
    def house(x, z, w, d, h, ry, roof=True):
        y = ground(x, z) - 14; A = lambda m, g, t, k=.3: F(m, g.at(x, y, z, ry=ry), t, k); A('plaster', box(w, h, d, .4, 1), '#f3ebdd', .35)
        if roof: A('clay', Geo([(-w / 2 - 4, h, -d / 2 - 4), (w / 2 + 4, h, -d / 2 - 4), (w / 2 + 4, h, d / 2 + 4), (-w / 2 - 4, h, d / 2 + 4), (-w / 4, h + 15, 0), (w / 4, h + 15, 0)], [(1, 0, 4, 5), (3, 2, 5, 4), (0, 3, 4), (2, 1, 5), (0, 1, 2, 3)]), '#c9805a')
        else: A('plaster', frame(w, d, [(0, 0), (0, 5), (3, 5), (3, 0)]).at(0, h, 0, rx=-PI / 2), '#f3ebdd')
        for s in (-1, 1):
            for k in range(2):
                for q in (-1, 1): A('satin', box(9, 15, .8, 0).at(q * w * .24, h - 26 - k * 32, s * d / 2), '#33505f', .1); [A('satin', box(4.6, 16, 1.2, 0).at(q * w * .24 + e * 7, h - 26.5 - k * 32, s * d / 2), '#5b8ea3', .1) for e in (-1, 1)]
    house(0, -268, 104, 74, 92, .16); house(-128, -330, 110, 90, 138, -.1, False); house(150, -330, 90, 74, 84, .3); house(6, 282, 110, 76, 88, -.12, False); house(-130, 330, 120, 90, 132, .1); house(150, 322, 96, 74, 84, -.35); house(60, -430, 100, 80, 110, .1); house(40, 440, 100, 80, 104, -.2)


# ---------------------------------------------------------------- the house
def shutter(z, y, w, h, side, out=1.2, ang=0.):
    """Louvred shutter hinged at z."""
    A = lambda m, q, t, k=.8: wall(m, q.at(side * w / 2, 0, 0).at(0, 0, 0, ry=-side * ang), z, y, out, t, k)
    A('satin', frame(w, h, [(0, -.8), (0, .8), (2.2, .8), (2.2, -.2)]).at(0, h / 2, 0), BLUE); n = int(h / 3.4)
    for i in range(n): A('satin', quad(w - 4, 3.6).at(0, 0, 0, rx=.42).at(0, 2 + i * (h - 4) / n, -.7), '#477f9e' if i % 2 else BLUE, .5)
    A('satin', box(w, 3, 1.4, .2, 1).at(0, h * .5, 0), BLUE)


def window(z, y, w, h):
    wall('satin', frame(w, h, [(0, .4), (0, -5)]), z, y + h / 2, 0, WHITE, .6); wall('glass', quad(w, h), z, y, -4.4, '#5d7a86', .5); wall('satin', frame(w, h, [(0, -4.4), (0, -2.6), (2.4, -2.6), (2.4, -4.4)]), z, y + h / 2, 0, WHITE, .6)
    for g in (box(1.4, h, 1.6, 0), box(w, 1.3, 1.6, 0).at(0, h * .36, 0), box(w, 1.3, 1.6, 0).at(0, h * .68, 0)): wall('satin', g, z, y, -3.8, WHITE, .5)
    wall('clay', box(w + 9, 2.4, 6, .5, 1), z, y - 2.4, 1.5, CLAY, .6)
    for s in (-1, 1): shutter(z - s * w / 2, y, w / 2 + 1, h, s, 1.4, .16)


def house(rng):
    D0, D1, DH, H = -44, 12, 74, 262   # doorway along z, its height above the terrace, top of the wall
    def face(z0, z1, y0, y1, n=6):
        """Hand-trowelled wall, very slightly uneven, a little grey and stained near the ground and under the eaves."""
        m = max(1, round((z1 - z0) / 16)); k = max(1, round((y1 - y0) / 16)); g = sheet(z1 - z0, y1 - y0, m, k, lambda x, y, z: (x, y, 0)); g.uv = g.uv * (z1 - z0, y1 - y0); q = g.at(-X, y0, (z0 + z1) / 2, ry=PI / 2)
        geo.add('room', 'plaster', q, grad(q, lambda a, b, c: mix(WHITE, '#cdbfa6', max(0, .45 - (b - UP) * .035) + .10 * (.5 + .5 * math.sin(c * .13 + b * .05)) + max(0, (b - 236) * .012))), (.05 if y1 <= UP and abs(z0 + z1) < 2 * Z else 1.0 if abs(z0) < 200 and y0 < 150 else .5))   # behind the terrace nobody sees it
    holes = [(D0, D1, UP, UP + DH), (80, 114, 78, 126), (-72, -40, 160, 214), (4, 36, 160, 214), (80, 112, 160, 214), (-176, -146, 70, 122), (-176, -146, 160, 214), (176, 206, 160, 214)]
    zs = sorted({-300, -Z, Z, 300, *[q for h in holes for q in h[:2]]})
    for a, b in zip(zs, zs[1:]):
        y = -110
        if abs(a + b) < 2 * Z: face(a, b, y, UP); y = UP
        for h in sorted([h for h in holes if h[0] <= a and h[1] >= b], key=lambda h: h[2]):
            if h[2] > y: face(a, b, y, h[2])
            y = h[3]
        face(a, b, y, H)
    for h in holes[1:]: window((h[0] + h[1]) / 2, h[2], h[1] - h[0], h[3] - h[2])
    # Eaves: rafters and the ends of clay tiles
    for z in np.arange(-296, 300, 22): wall('teak', box(4, 5, 26, .3, 1), z, H - 8, 12, '#7f7468', .2)
    wall('teak', box(600, 1.4, 28, 0), 0, H - 3, 13, '#8d8378', .3)
    g = []
    for i in range(50):
        z = -294 + i * 12; g.append(tube([(-X + 28, H - .5, z), (-X - 60, H + 40, z)], 3.6, 8).at())
    R('clay', join(*g), '#c67a54', .35); wall('clay', quad(600, 100).at(0, 0, 0, rx=-1.13), 0, H - 2.5, 27, '#a85f3f', .2)
    # Doorway: frame, leaves folded back, a warm room behind a blowing curtain
    zc, w = (D0 + D1) / 2, D1 - D0; wall('satin', frame(w, DH, [(0, .6), (0, -12)]), zc, UP + DH / 2, 0, WHITE); wall('satin', frame(w + 11, DH + 11, [(0, 0), (0, 1.4), (5, 1.8), (5.6, .6), (5.6, 0)]), zc, UP + DH / 2, 0, WHITE, .8)
    wall('floor', flat(w + 40, 52), zc, UP + .1, -38, '#e0bd96', .6); q = '#e2d0b8'
    wall('plaster', quad(w + 40, 90), zc, UP, -64, q, .5); wall('plaster', flat(w + 40, 52).at(0, 0, 0, rx=PI), zc, UP + 82, -38, '#eadcc6', .2)
    for s in (-1, 1): wall('plaster', quad(52, 90).at(0, 0, 0, ry=s * PI / 2), zc + s * (w / 2 + 20), UP, -38, q, .3); wall('plaster', quad(20, 90).at(0, 0, 0, ry=PI), zc + s * (w / 2 + 10), UP, -12, q, .2)
    wall('plaster', quad(w, 10).at(0, 0, 0, ry=PI), zc, UP + DH, -12, q, .2)
    B = lambda m, g, t='#ffffff', k=.4: wall(m, g, zc - 4, UP, -58, t, k); B('walnut', box(44, 24, 11, .5, 1).at(0, 3, 0), '#e8c4a4'); [B('satin', box(20, 19, .5, .2, 1).at(s * 10.6, 5.5, 5.6), '#7b5236') for s in (-1, 1)]; B('gloss', lathe([(0, 0), (3, 0), (4, 3), (3, 7), (1.2, 9), (1.6, 10)], 18).at(-14, 27, 0), '#2f6f8e'); B('metal', cyl(3, .8, 9, 12).at(12, 27, 0), '#b98f4e'); B('glow', lathe([(6, 0), (4, 8)], 18).at(12, 36, 0), '#ffffff'); B('satin', frame(30, 22, [(0, 0), (0, 1.4), (2, 1.4), (2, .4)]).at(-4, 54, -5.4), '#f1e6d2'); B('matte', quad(26, 18).at(-4, 45, -5.2), '#4f8fa3'); B('matte', quad(26, 7).at(-4, 45, -5), '#e2c58e')
    for s, a in ((-1, 2.86), (1, 2.98)):   # glazed doors stand open against the wall
        C = lambda m, g, t, k=.7: wall(m, g.at(-s * w / 4, 0, 0).at(0, 0, 0, ry=s * a), zc - s * w / 2, UP + .6, 2.6, t, k)
        C('satin', frame(w / 2, DH - 1, [(0, -1), (0, 1), (5, 1), (5.4, .4), (5.4, -.4), (5, -1), (0, -1)]).at(0, DH / 2 - .5, 0), BLUE); C('satin', box(w / 2 - 8, 13, 1.6, .3, 1).at(0, 4, 0), BLUE)
        for y in (30, 48): C('satin', box(w / 2 - 9, 1.6, 1.6, .2, 1).at(0, y, 0), BLUE)
        for f in (0, PI): C('glass', quad(w / 2 - 10, DH - 24).at(0, 0, .1, ry=f).at(0, 18, 0), '#6f8b95', .4)
        C('metal', tube([(-s * (w / 4 - 2.6), 34, -1), (-s * (w / 4 - 2.6), 34, -3), (-s * (w / 4 - 8), 34, -3)], .5, 7), '#b98f4e', .3)
    g = curtain(30, DH - 3, 5, 2.4, 3); y = g.v[:, 1] / (DH - 3); g.v[:, 2] += 9 * (1 - y) ** 1.6; wall('linen', g, zc + 17, UP + 1, -5, '#f7f0e2', .8); wall('metal', rod((-w / 2, 0, 0), (w / 2, 0, 0), .6), zc, UP + DH - 3, -5, '#b98f4e', .2)
    # Lamp by the door, name plate, down-pipe
    for z in (-80, 53): A = lambda m, g, t, k=.4: wall(m, g, z, 106, 0, t, k); A('metal', cyl(2.6, 2.6, 1.2, 14).at(0, 0, 0, rx=PI / 2), IRON); A('metal', tube([(0, 0, 1), (0, 2, 5), (0, -1, 7)], .5, 7), IRON); A('metal', cyl(3.6, 1, 2.6, 6).at(0, -4, 7), IRON); A('glow', cyl(1.6, 1.9, 5, 8).at(0, -9.4, 7), '#ffffff'); A('metal', cyl(2.2, 2.4, .8, 6).at(0, -10.2, 7), IRON)
    wall('art_plate', sheet(14, 8.75), 53, 78, .7); wall('clay', frame(15.6, 10.3, [(0, 0), (0, 1), (1, 1), (1, .4)]), 53, 82.4, 0, BLUE, .5)
    R('satin', rod((-X + 3, UP, 131), (-X + 3, H - 8, 131), 2, 12), '#e9e2d4', .3)
    for y in (60, 110, 160): R('satin', cyl(2.5, 2.5, 1.6, 12).at(-X + 3, y, 131), '#d9d0be', .2)


def terrace(rng):
    """Upper level: glazed tiles, white wall down to the deck, steps, turned railing."""
    n, m = 5, 9; w, d = (X + EDGE - 3) / n, 2 * Z / m
    for i in range(n):
        for j in range(m): R('art_tiles', sheet(w, d).at(0, -d / 2, 0).at(-X + (i + .5) * w, UP, -Z + (j + .5) * d, rx=-PI / 2), '#ffffff', 1.9)
    R('clay', box(4.4, 2, 2 * Z, .5, 1).at(EDGE - 1.6, UP - 1.9, 0), CLAY, .9)
    g = sheet(2 * Z, UP - 2, 18, 3); g.uv = g.uv * (2 * Z, UP - 2); q = g.at(EDGE, 0, 0, ry=PI / 2); geo.add('room', 'plaster', q, grad(q, lambda a, b, c: mix('#f1eadc', '#bfae90', max(0, .5 - b * .05) + .12 * (.5 + .5 * math.sin(c * .2)))), 1.6)
    for z in (-Z, Z): R('plaster', quad(X + EDGE, UP + 110).at((EDGE - X) / 2, -110, z, ry=0 if z > 0 else PI), WHITE, .3)
    # Cupboard doors under the terrace and a band of tiles
    for z in (30, 58, 86): R('satin', box(1.2, 27, 26, .3, 1).at(EDGE + .4, 1, z), BLUE, .8); [R('satin', box(.5, 26, .5, 0).at(EDGE + 1.1, 1.5, z + k * 5.2), '#2f5c76', .3) for k in (-2, -1, 0, 1, 2)]; R('metal', ball(.9, 10, 6).at(EDGE + 1.6, 14, z + 9), '#b98f4e', .2)
    for j in range(24): R('art_tiles', sheet(11, 5.4).at(EDGE + .25, UP - 8.2, -100 + j * 10.0, ry=PI / 2), '#ffffff', .5)
    # Steps
    for i in range(4):
        x, y = EDGE + 5 + i * 9, UP - 7.2 * (i + 1); R('plaster', box(9.4, y - 1.4, 27, 0).at(x, 0, -Z + 14), '#eee5d4', .8); R('clay', box(10.2, 1.5, 27.6, .5, 2).at(x + .4, y - 1.5, -Z + 14), CLAY, 1)
        for k in range(4): R('art_tiles', sheet(6.8, 5.6).at(x + 4.76, y - 7.1, -Z + 14 + (k - 1.5) * 6.8, ry=PI / 2), '#ffffff', .5)
    # Railing: turned white balusters under a teak hand rail
    z0, z1, x = -105, 133, EDGE - 1.5; R('teak', bar((x, UP + RAIL - 1.2, z0), (x, UP + RAIL - 1.2, z1), 4.6, 2.4, .8, 2), TEAK, 1); R('satin', box(2, 1.8, z1 - z0, .3, 1).at(x, UP + 3, (z0 + z1) / 2), WHITE, .6); R('satin', box(2, 1.6, z1 - z0, .3, 1).at(x, UP + RAIL - 4.4, (z0 + z1) / 2), WHITE, .6)
    for i in range(7): z = z0 + 1.6 + i * (z1 - z0 - 3.2) / 6; R('satin', box(3.6, RAIL - 2.4, 3.6, .4, 1).at(x, UP, z), WHITE, .7)
    for i in range(6):
        for k in range(1, 6): z = z0 + 1.6 + (i + k / 6) * (z1 - z0 - 3.2) / 6; R('satin', lathe([(.8, 0), (.8, 3), (.5, 3.6), (1.35, 8), (1.1, 12), (.55, 17), (.9, 18), (.55, 19), (.8, 23.4)], 9).at(x, UP + 4.6, z), WHITE, .35)
    for z in (-Z + 1, Z - 1.2):
        R('teak', bar((-X, UP + RAIL - 1.2, z), (EDGE, UP + RAIL - 1.2, z), 4, 2.2, .7, 1), TEAK, .6); R('satin', box(X + EDGE, 1.8, 2, .3, 1).at((EDGE - X) / 2, UP + 3, z), WHITE, .4)
        for i in range(19): R('satin', box(1.3, RAIL - 6, 1.3, 0).at(-X + 4 + i * 8, UP + 4, z), WHITE, .25)


def deck(rng):
    """Sun deck of silvered teak, and a sea rail of steel wires on teak posts."""
    R('matte', flat(X - EDGE + 4, 2 * Z + 4).at((X + EDGE) / 2, -2, 0), '#241d18', .3); n = 30; w = 2 * Z / n; tone = ['#ccd6da', '#dbe2e1', '#bbc8cf', '#e3e5dd', '#b6c1c7', '#d2d7d2']
    for i in range(n):
        a = EDGE
        for b in sorted(rng.choice(np.arange(EDGE + 30, X - 24, 22), 2, False)) + [X]:
            R('teak', box(b - a - .5, 1.6, w - .7, .25, 1).at((a + b) / 2, -1.6, -Z + (i + .5) * w), tone[int(rng.integers(6))], 1.5); [R('matte', flat(.8, .8).at(q, .02, -Z + (i + .5) * w + s * 2.4), '#5d554b', .02) for q in (a + 2, b - 2) for s in (-1, 1)]; a = b
    R('teak', box(3, 12, 2 * Z + 6, .3, 1).at(X + 1, -13, 0), '#8f8b84', .3); x = X - 1.5
    def run(a, b, nposts):
        a, b = np.array(a, float), np.array(b, float); R('teak', bar(a + (0, 28.6, 0), b + (0, 28.6, 0), 5.4, 2.8, .9, 2), TEAK, 1)
        for i in range(nposts): p = a + (b - a) * i / (nposts - 1); R('teak', box(3, 27.6, 3, .4, 1).at(*p), '#b9b0a2', .5); R('metal', cyl(2.6, 2.6, .5, 10).at(*p), STEEL, .05)
        for k in range(5): R('metal', rod(a + (0, 4 + k * 5, 0), b + (0, 4 + k * 5, 0), .28, 6), STEEL, .2)
    run((x, 0, -Z + 1.5), (x, 0, Z - 1.5), 8); run((EDGE + 1, 0, Z - 1.5), (x, 0, Z - 1.5), 7); run((EDGE + 42, 0, -Z + 1.2), (x, 0, -Z + 1.2), 6)


# ---------------------------------------------------------------- upstairs
def awning():
    z0, z1, n = -81, 53, 10; w = (z1 - z0) / n; at = lambda t: (-X + 1.5 + 71 * t, 131 - 18.6 * t - 2.6 * math.sin(PI * t))
    for i in range(n):
        z = z0 + (i + .5) * w; c = CREAM if i % 2 else CORAL
        g = Geo([(*at(j / 8), z + s * w / 2) for j in range(9) for s in (1, -1)], [(2 * j, 2 * j + 1, 2 * j + 3, 2 * j + 2)[::-1] for j in range(8)]); P('linen', flip(g), c, .8)
        v = [(at(1)[0] + .6 * math.sin(k * 1.3 + i), 112.4 - (0 if r == 0 else 6.2 + 2.2 * math.sin(PI * k / 6)), z + (k / 6 - .5) * w) for r in (0, 1) for k in range(7)]; P('linen', Geo(v, [(k + 7, k + 8, k + 1, k)[::-1] for k in range(6)]), c, .4)
    P('satin', box(5, 7, z1 - z0 + 4, 1.4, 2).at(-X + 3, 128, (z0 + z1) / 2), WHITE, .6); P('satin', rod((*at(1), z0 - .5), (*at(1), z1 + .5), 1.2, 10), WHITE, .5)
    for z in (z0 + 14, z1 - 14): s = 1 if z < -14 else -1; e = (-150, 113, z + s * 17); P('metal', rod((-X + 3, 124, z), e, 1, 8), '#e7e2d8', .3); P('metal', rod(e, (*at(1), z), .9, 8), '#e7e2d8', .3); P('metal', ball(1.7, 10, 7).at(e[0], e[1] - 1.7, e[2]), '#e7e2d8', .1)


def parasol(x, z):
    A = adder(P, 1, x=x, z=z); A('teak', post(1.4, 1.4, 94).at(0, UP, 0), '#cdb497', .5); A('clay', lathe([(0, 0), (9, 0), (9.4, .6), (9, 3), (3, 4.4), (2, 7), (0, 7)], 26).at(0, UP, 0), '#b9b2a4', .6)
    H = lambda r: 131.4 - 14.6 * (r / 41) ** 1.35; n = 8
    for i in range(n):
        a0, a1 = i * 2 * PI / n, (i + 1) * 2 * PI / n; v, f = [], []
        for j in range(8):
            r = 2 + 39 * j / 7; p, q = np.array([math.cos(a0) * r, H(r), math.sin(a0) * r]), np.array([math.cos(a1) * r, H(r), math.sin(a1) * r])
            for k in range(7): t = k / 6; o = p + (q - p) * t; o[1] -= 1.5 * math.sin(PI * t) * (j / 7); v.append(tuple(o))
        for j in range(7):
            for k in range(6): a = j * 7 + k; f.append((a, a + 1, a + 8, a + 7))
        c = '#f3e6c8' if i % 2 else '#3f8596'; A('linen', Geo(v, f), c, .8); m = len(v) - 7; u = v[m:]; A('linen', Geo(u + [(o[0] * 1.01, o[1] - 4 - 1.8 * abs(math.sin(PI * k / 3)), o[2] * 1.01) for k, o in enumerate(u)], [(k, k + 1, k + 8, k + 7) for k in range(6)]), c, .3)
        A('teak', rod((math.cos(a0) * 2, H(2) - 1, math.sin(a0) * 2), (math.cos(a0) * 40.6, H(40.6) - .9, math.sin(a0) * 40.6), .45, 5), '#cdb497', .1); A('teak', rod((math.cos(a0) * 1.6, 108, math.sin(a0) * 1.6), (math.cos(a0) * 22, H(22) - 1.2, math.sin(a0) * 22), .4, 5), '#cdb497', .1)
    A('teak', lathe([(0, 0), (1.9, 0), (2, 1.6), (1, 3), (1.3, 4), (0, 5)], 14).at(0, 131, 0), '#cdb497', .2); A('teak', cyl(2.2, 2.2, 3, 14).at(0, 106, 0), '#cdb497', .2)


def dining_out(rng):
    x, z = -84, 97; A = adder(P, 1, x=x, z=z, y=UP); A('art_mosaic', plate(20.2).at(0, 34.05, 0), '#ffffff', 1.6); A('metal', lathe([(19.6, 31.6), (21, 31.6), (21.2, 33), (21, 34.2), (20.2, 34.1)], 44), IRON, .5); A('metal', flat(29, 29).at(0, 31.8, 0, rx=PI), IRON, .1)
    for i in range(3): a = i * 2 * PI / 3 + .5; e = (math.cos(a), math.sin(a)); A('metal', tube([(e[0] * 3, 31, e[1] * 3), (e[0] * 3.4, 18, e[1] * 3.4), (e[0] * 6, 8, e[1] * 6), (e[0] * 15, 1.2, e[1] * 15), (e[0] * 17, 1.6, e[1] * 17)], 1, 8), IRON, .4)
    A('metal', cyl(3, 3, 5, 14).at(0, 26, 0), IRON, .2)
    # Jug of lemonade, two glasses, plate with the crusts of a sandwich, half a lemon
    J = adder(A, .6, x=-9, y=34.1, z=6); J('glass', lathe([(0, 0), (3, 0), (3.4, 1), (3.2, 7), (2.4, 10), (2.8, 12.6), (2.5, 12.6)], 22), '#eee9c0'); J('gloss', lathe([(3.24, .5), (3.44, 1.2), (3.24, 7), (2.7, 9.2), (0, 9.2)], 22), '#f0dc84'); J('glass', tube([(3, 10.6, 0), (5.4, 10.4, 0), (5.7, 6, 0), (3.3, 4, 0)], .45, 8), '#eee9c0'); J('gloss', ball(1.5, 14, 8, .3).at(.6, 9.1, .3), '#f6c936')
    for gx, gz in ((8, 9), (1, -13)): G = adder(A, .4, x=gx, y=34.1, z=gz); G('glass', lathe([(0, 0), (1.7, 0), (2.1, 6.4), (1.95, 6.4)], 16), '#dfe7d2'); G('gloss', lathe([(1.74, .3), (2.0, 4.4), (0, 4.4)], 16), '#f0dc84'); G('satin', rod((-.6, 1, 0), (2.4, 9.4, .4), .2, 5), CORAL)
    A('gloss', lathe([(0, 0), (3.6, 0), (6, 1.1), (5.8, 1.2), (3.4, .4), (0, .4)], 26).at(11, 34.1, -3), '#f3efe4', .6); A('peel', cushion(4, 1.6, 4, .3, 4).at(10.6, 34.5, -3.4, ry=.5), '#c98f4a', .4); A('gloss', lathe([(0, 0), (1.5, .5), (1.7, 1.4), (0, 1.4)], 14).at(13.6, 34.6, -1.4), '#f6d24a', .3)
    chair(-122, 106, 1); chair(-50, 112, -1)


def plate(r, n=48):
    """Round picture lying face up, a 0..1 square print cut to a disc."""
    v = [(0, 0, 0)] + [(math.cos(i / n * 2 * PI) * r, 0, math.sin(i / n * 2 * PI) * r) for i in range(n)]; f = [(0, (i + 1) % n + 1, i + 1) for i in range(n)]; return Geo(v, f, np.array([((v[i][0] / r + 1) / 2, (1 - v[i][2] / r) / 2) for q in f for i in q]))


def chair(x, z, s):
    """Wicker armchair with a cushion; its back is on the side -s."""
    A = adder(P, .8, x=x, y=UP, z=z, ry=0 if s > 0 else PI); q = '#d2a56e'; A('wicker', box(19.4, 9, 19.6, 2.4, 2).at(0, 6.6, 0), q); A('wicker', box(3.4, 33.6, 21, 1.6, 2).at(-9, 6.4, 0), q)
    for k in (-1, 1): A('wicker', box(17, 3.2, 3.2, 1.4, 2).at(.6, 16.8, k * 8.8), q, .6); A('teak', box(2, 7, 2, .4, 1).at(8, 0, k * 8), '#9a7048', .3); A('teak', box(2, 7, 2, .4, 1).at(-8.4, 0, k * 8), '#9a7048', .3); A('wicker', box(2.6, 3.4, 2.6, .8, 2).at(7.6, 14.4, k * 8.8), q, .3)
    A('canvas', cushion(16, 4.6, 14.6, .8, 7).at(.6, 14.8, 0), '#3f8596' if s > 0 else CORAL); A('canvas', cushion(4.4, 13, 14, .9, 6).at(-5, 19.4, 0, rz=.16), CREAM, .8)


def bicycle(x, z):
    """Child's bicycle on its stand, along x."""
    A = adder(P, .6, x=x, y=UP, z=z); c = '#d9493a'; W = ((-20, 10.8), (20, 10.8)); ringp = lambda cx, r, n=30: [(cx + math.cos(i / n * 2 * PI) * r, 10.8 + math.sin(i / n * 2 * PI) * r, 0) for i in range(n)]
    for cx, _ in W:
        A('rubber', tube(ringp(cx, 9.7), 1.05, 8, True), '#26262a'); A('metal', tube(ringp(cx, 8.7), .4, 6, True), STEEL, .3); A('metal', cyl(1, 1, 3.4, 10).at(cx, 10.8, -1.7, rx=PI / 2), STEEL, .3)
        for k in range(12): a = k * PI / 6 + .1; A('metal', rod((cx, 10.8, (-1) ** k * .9), (cx + math.cos(a) * 8.6, 10.8 + math.sin(a) * 8.6, 0), .09, 3), STEEL, .05)
    A('gloss', join(rod((-20, 10.8, 0), (-7, 9, 0), .7), rod((-20, 10.8, 0), (-10, 24, 0), .7), rod((-7, 9, 0), (-11, 28, 0), .95), rod((-7, 9, 0), (12.6, 24, 0), 1), rod((-10, 24, 0), (12.2, 26.4, 0), 1), rod((11.4, 29.6, 0), (14.4, 21, 0), 1.2), tube([(14.4, 21, 0), (17, 15, 0), (20, 10.8, 0)], .8, 8)), c, .7)
    A('metal', tube([(11.4, 29, 0), (10.8, 32.6, 0)], .7, 8), STEEL); A('metal', tube([(7, 34.6, -4), (10.6, 34.2, -3), (11.2, 32.8, 0), (10.6, 34.2, 3), (7, 34.6, 4)], .55, 7), STEEL); [A('rubber', rod((3.6, 34.4, s * 4.1), (7.2, 34.6, s * 4), .85, 9), '#f0e6d0', .3) for s in (-1, 1)]
    A('satin', blob([((-12, 29.6, 0), (4.6, 1.5, 2.7), .08), ((-8, 29.4, 0), (3.4, 1.1, 1.2), 0)], .4, 4, 420), '#7a4a2c', .5); A('metal', tube([(-7 + math.cos(i / 16 * 6.283) * 3.4, 9 + math.sin(i / 16 * 6.283) * 3.4, 1.6) for i in range(16)], .5, 6, True), STEEL); A('metal', rod((-7, 9, 1.6), (-3, 5, 2), .45, 6), STEEL); A('rubber', box(3.4, 1, 2.6, .3, 1).at(-2.6, 4, 3), '#26262a'); A('metal', rod((-7, 9, 1.4), (-20, 10.8, 1.2), .3, 5), '#6a6a6a')
    A('wicker', lathe([(0, 0), (3.6, 0), (4.4, 7), (4, 7), (3.3, .6), (0, .6)], 18).at(18.6, 25.6, 0), '#d2a56e'); A('metal', rod((-14, 10, 1.4), (-17, .4, 4), .4, 6), STEEL)
    for i in range(7): A('leaf', leaf(5, 2.2).at(18.6 + math.cos(i) * 1.6, 32, math.sin(i) * 1.6, rx=.5, ry=i * .9), LEAVES[i % 4], .1)


def upstairs(rng):
    awning(); parasol(-84, 97); dining_out(rng); bicycle(-120, -126)
    # Lemon tree and geranium
    pot(P, -170, UP, 74, 9, 18, CLAY); P('teak', tube([(-170, UP + 16, 74), (-169.4, UP + 26, 74.4), (-170.4, UP + 36, 73.8)], [1.3, 1, .8], 8), '#8c7052', .3)
    for a in range(5): q = a * 1.26; P('teak', tube([(-170, UP + 30 + a, 74), (-170 + math.cos(q) * 7, UP + 40 + a, 74 + math.sin(q) * 7)], [.7, .35], 5), '#8c7052', .1)
    leaves(rng, 620, heap(rng, -170, UP + 40, 74, 15, 19, 15), 6, LEAVES)
    for i in range(13): p, d = heap(rng, -169, UP + 38, 74, 15.4, 17, 15.4)(i); g = ball(1.75, 12, 8, 1.2); P('peel', g.at(p[0] + 1.4, p[1] - 3, p[2]), '#f2c51f', .3)
    pot(P, -52, UP, -46, 7, 14, '#d5cbb8'); leaves(rng, 230, heap(rng, -52, UP + 19, -46, 9.4, 7, 9.4), 4.2, LEAVES, wide=.9); leaves(rng, 190, heap(rng, -52, UP + 23, -46, 8.8, 7, 8.8), 2.2, ['#d8322c', '#e8503c', '#c22630'], wide=1)
    # Bougainvillea over the south end of the house
    def vine(i): t = rng.random(); y = 150 * t ** .8; w = 10 + 26 * t; return (-X + 2 + rng.uniform(0, 8), UP + 14 + y, 124 - w * .42 + rng.normal(0, w * .30)), (1, .2, 0)
    P('teak', tube([(-X + 4, UP, 126), (-X + 3, UP + 40, 124), (-X + 4, UP + 90, 116), (-X + 3, UP + 140, 108)], [1.5, 1.2, 1, .6], 7), '#8c7052', .2); leaves(rng, 800, vine, 5.4, LEAVES); leaves(rng, 1150, vine, 3.6, ['#c22a72', '#d8408a', '#b0205f', '#e0609c'], wide=.9)
    # Two surfboards leaning on the wall
    for dz, c, l in ((-7.4, ('#f2ead8', CORAL, .56, .7), 84), (7.6, ('#3f8596', '#f2ead8', .22, .36), 78)): g, col = surfboard(l, 14.4, c); geo.add('props', 'gloss', g.at(0, 0, 0, rx=-.05).at(-X + 7, UP, -108 + dz, ry=PI / 2), col, .8)
    # Door mat, flip-flops, watering can
    P('wool', box(16, .9, 40, .4, 1).at(-X + 13, UP, -14), '#b08a58', .7)
    for i, (x, z, a) in enumerate(((-X + 30, 8, .3), (-X + 31, 13.4, .1))): B = adder(P, .4, x=x, y=UP, z=z, ry=a); B('rubber', plan([(math.cos(q) * (4.6 + .5 * math.cos(q)), math.sin(q) * (1.7 - .3 * math.cos(q))) for q in np.linspace(0, 2 * PI, 17)[:-1]], 0, .7, .15), '#e9b13e'); B('rubber', tube([(-.6, .6, -1.5), (1, 1.9, -.6), (2.6, .7, 0), (1, 1.9, .6), (-.6, .6, 1.5)], .25, 6), '#2f6f8e')


# ---------------------------------------------------------------- the sun deck
def tub(rng, x, z):
    A = adder(P, 1, x=x, z=z); n = 30
    for i in range(n): a = i * 2 * PI / n; A('teak', box(2.2, 25.6, 2 * PI * 19 / n - .12, .4, 1).at(18.6, 0, 0).at(0, 0, 0, ry=a), ['#c4ab90', '#b49c84', '#cdb59a', '#bba389'][i % 4], .5)
    for y in (4, 20.4): A('metal', lathe([(19.6, y), (20.0, y + .1), (20.0, y + 1.5), (19.6, y + 1.6)], 40), '#8f8a80', .3)
    A('teak', lathe([(16.2, 25), (20, 25), (20.2, 25.8), (19.8, 27), (16.6, 27), (16.2, 26)], 40), '#d2bda4', .8)
    g = lathe([(16.8, 23.4), (12, 23.4), (7, 23.4), (3, 23.4), (0, 23.4)], 34); r = np.hypot(g.v[:, 0], g.v[:, 2]); g.v[:, 1] += .35 * np.sin(g.v[:, 0] * .9) * np.cos(g.v[:, 2] * .7); A('water', g, np.array([mix('#5fb8bc', '#bfe6e2', q / 17) for q in r]), .8)
    D = adder(A, .4, x=5, y=23, z=6, ry=.7); y = '#f3c224'; D('gloss', blob([((0, 1.6, 0), (3, 1.8, 2.2), 0), ((-2.6, 2.9, 0), (1.2, .7, .9), -.6), ((1.7, 4.4, 0), (1.55, 1.5, 1.45), 0)], .3, 4, 700), y); D('gloss', ball(.75, 10, 6, .45).at(3.3, 4, 0, s=np.array([1.3, 1, 1])), '#e8702a'); [D('gloss', ball(.26, 8, 6).at(2.7, 4.7, s * .85), '#1b1b1d', .1) for s in (-1, 1)]
    A('teak', box(9, 1.6, 17, .4, 1).at(-24.6, 4, 0), '#d2bda4', .5)
    for s in (-1, 1): A('teak', box(8, 4, 1.6, .3, 1).at(-24.6, 0, s * 6.6), '#b3a48f', .2)


def grill(rng, x, z):
    A = adder(P, 1, x=x, z=z); red = '#a8332a'
    A('gloss', lathe([(0, 14), (5, 14.6), (10, 18), (12.7, 24), (13, 29.4), (13.4, 30), (12.6, 30), (12.2, 26), (8, 19), (0, 16.6)], 40), red, .9); A('metal', lathe([(12.6, 30.2), (13.1, 30.8), (12.6, 31.3)], 40), STEEL, .3)
    for i in range(3): a = i * 2.094 + .4; A('metal', rod((math.cos(a) * 9, 18, math.sin(a) * 9), (math.cos(a) * 12.6, 0, math.sin(a) * 12.6), .65, 8), STEEL, .3)
    A('metal', lathe([(0, 5), (7, 5), (7.6, 6), (7.2, 6), (0, 5.4)], 26), STEEL, .3)
    for i in range(34): a, q = rng.uniform(0, 6.28), 10.4 * math.sqrt(rng.random()); g = cushion(2.6, 2, 2.4, .1, 2).at(0, 0, 0, ry=a, rx=rng.uniform(-.4, .4)); A('glow' if i % 3 == 0 else 'matte', g.at(math.cos(a) * q, 23.6 + rng.uniform(0, 1.6), math.sin(a) * q), '#ff7a30' if i % 3 == 0 else '#3b322e', .1)
    for i in range(15): d = -11.2 + i * 1.6; l = math.sqrt(max(1, 12.4 ** 2 - d * d)); A('metal', rod((-l, 30.4, d), (l, 30.4, d), .2, 5), '#8f8a80', .06)
    # Skewers, corn cobs, two fish
    for k, zz in enumerate((-7.4, -3.6)):
        A('metal', rod((-12, 31.7, zz), (15, 31.7, zz), .16, 5), STEEL, .1); [A('peel', cushion(2.2, 2.2, 2.4, .3, 3).at(-7.4 + i * 2.5, 30.7, zz, rx=i), ['#8a4a26', '#c33a2a', '#8a4a26', '#e0a83a', '#6f8f3c'][(i + k) % 5], .2) for i in range(7)]
    for zz in (1.6, 5): g = lathe([(0, -5), (.9, -4.6), (1.5, -2), (1.5, 2.4), (.8, 4.8), (0, 5.2)], 12); A('peel', g.at(0, 0, 0, rz=PI / 2).at(-3, 32, zz), '#eebd3c', .3); A('leaf', leaf(5, 2).at(2, 32, zz, rx=1.3, ry=PI / 2), '#b9b46a', .1)
    A('metal', tube([(-13, 28, -4), (-16, 28.6, -4), (-16, 28.6, 4), (-13, 28, 4)], .5, 7), STEEL, .1); A('teak', rod((-16, 28.6, -3), (-16, 28.6, 3), .9, 9), '#8a5a36', .1)


def palm(rng, x, z):
    pot(P, x, 0, z, 11, 17, '#3f7f98'); y1 = 82; pts = [(x + 1.2 * math.sin(t * 2.6), 15 + (y1 - 15) * t, z + .8 * math.sin(t * 4)) for t in np.linspace(0, 1, 9)]; P('teak', tube(pts, np.linspace(2.4, 1.7, 9), 12), '#9b7c5a', .7)
    for i in range(20): t = i / 20; p = [np.interp(t, np.linspace(0, 1, 9), [q[k] for q in pts]) for k in range(3)]; r = 2.45 - .7 * t; P('teak', lathe([(r * .98, 0), (r * 1.18, 2.2), (r * .96, 2.8)], 10).at(p[0], p[1], p[2], ry=i), '#7f6347' if i % 2 else '#8d7052', .15)
    top = np.array(pts[-1]); v, f, c = [], [], []
    for i in range(13):   # arching fronds, leaflets hanging in a V from each rib
        a = i * 2.4 + .3; e = np.array([math.cos(a), 0, math.sin(a)]); sd = np.array([-e[2], 0, e[0]]); up0 = 1.15 - .75 * (i / 12); l = rng.uniform(29, 36) * (.8 + .2 * i / 12); P_ = []; p = top.copy(); an = up0
        for k in range(15): P_.append(p.copy()); p = p + (e * math.cos(an) + np.array([0, 1, 0]) * math.sin(an)) * l / 14; an -= .115 + .03 * (i / 12)
        P('matte', tube(P_, np.linspace(.55, .12, 15), 5), '#8d9a4e', .12); q = lin(LEAVES[i % 4]) * 1.05
        for k in range(1, 15):
            for half in (0, .5):
                b = P_[k] if not half else (P_[k] + P_[max(0, k - 1)]) / 2; t = (k - half) / 14; ln = 13 * math.sin(PI * min(1, .18 + t * .8)) ** .7 + 1; d = P_[k] - P_[k - 1]; d /= np.linalg.norm(d)
                for s in (-1, 1): o = sd * s * .82 + d * .55 + np.array([0, -.30 - .25 * t, 0]); o /= np.linalg.norm(o); m = len(v); w = d * .85; v += [b - w * .5, b + o * ln * .5 + w * .5 + (0, .5, 0), b + o * ln - (0, ln * .12, 0), b + o * ln * .5 - w * .55 + (0, .2, 0)]; f.append((m, m + 1, m + 2, m + 3)); c += [q * rng.uniform(.8, 1.15)] * 4
    geo.add('props', 'leaf', Geo(np.array(v), f, np.zeros((len(f) * 4, 2))), np.array(c), .3)


def lounger(x, z, c, rng, extra):
    A = adder(P, .9, x=x, z=z)
    for s in (-1, 1): A('teak', box(60, 2.4, 2.2, .4, 1).at(0, 8.6, s * 9.4), '#c9b8a0', .4); [A('teak', box(2.2, 9.6, 2.2, .4, 1).at(q, 0, s * 9.4), '#c9b8a0', .2) for q in (-26, 26)]; A('teak', rod((-23, 9, s * 9), (-30.4, 25, s * 8.6), .7, 7), '#c9b8a0', .1)
    for i in range(9): A('teak', box(4, 1, 18, .2, 1).at(-26 + i * 6.6, 9.6, 0), '#b3a48f', .15)
    for i in range(3): A('canvas', cushion(18.6, 4.4, 18.6, .5, 7).at(-19 + i * 18.7, 10.4, 0), c, .8)
    B = adder(A, 1, x=-24.6, y=12, z=0, rz=.10); [B('teak', box(1.8, 17, 2.2, .4, 1).at(-3.4, 0, s * 9), '#c9b8a0', .3) for s in (-1, 1)]; B('canvas', cushion(4.6, 16.4, 18.6, .6, 7).at(-.4, 0, 0), c)
    extra(A)


def sunbathing(rng):
    def one(A):   # towel thrown over the foot, book left open side down
        g = sheet(17, 26, 6, 10, lambda x, y, z: (x, y, .16 * math.sin(x * .9 + y * .4))); g.v = np.array([(11 + b if b < 18.6 else 29.8 + .3 * math.sin(a), (15.5 + c) if b < 18.6 else 15.3 - (b - 18.6) * 1.3, a) for a, b, c in g.v]); g = cell(g, 2, 4, 1); P('art_towels', g.at(122, 0, 40), '#ffffff', .6); P('art_towels', flip(g).at(121.9, -.12, 40), '#ffffff', .1)
        A('art_novel', sheet(7.4, 10.6).at(0, -5.3, 0).at(-6, 16.75, 2, rx=-PI / 2, ry=.5), '#ffffff', .7); A('card', box(7.3, 1.2, 10.5, .1, 1).at(-6, 15.5, 2, ry=.5), '#f0e6cf', .4)
    def two(A):   # straw hat
        A('wicker', lathe([(10.4, .3), (10.6, .7), (6, 1.1), (4.9, 1.6), (4.7, 5), (3.4, 6.4), (0, 6.8)], 30).at(8, 15, 1, rz=.06), '#ecd09a', .7); A('fabric', lathe([(5.05, 1.6), (4.92, 3.6)], 30).at(8, 15.05, 1, rz=.06), CORAL, .3)
    lounger(122, 40, '#f0e4cb', rng, one); lounger(116, 6, '#4d8fa0', rng, two)
    T = adder(P, .6, x=160, z=23); T('teak', cyl(6, 6, 1.6, 28, .4).at(0, 11.4, 0), TEAK); [T('teak', rod((math.cos(a) * 2, 11.4, math.sin(a) * 2), (math.cos(a) * 5, 0, math.sin(a) * 5), .7, 7), '#b3a48f', .3) for a in (.3, 2.4, 4.5)]
    T('glass', lathe([(0, 0), (1.5, 0), (1.8, 5.4), (1.65, 5.4)], 16).at(0, 13, 0), '#f3d9c4', .4); T('gloss', lathe([(1.53, .3), (1.72, 4.4), (0, 4.4)], 16).at(0, 13, 0), '#ea8a4a', .3); T('satin', rod((-.4, 14, 0), (1.6, 20.4, .6), .17, 5), WHITE, .1)
    # Bucket, spade and a ball by the tub
    for sx, c in ((-12, '#2f7f93'), (137, CLAY)):   # plant boxes: lavender, then succulents and thrift
        P('satin' if sx < 0 else 'clay', box(44, 13, 12, .7, 2).at(sx, 0, 126), c, .7); P('matte', flat(41, 9.6).at(sx, 13.05, 126), '#4a372a', .2); P('satin' if sx < 0 else 'clay', frame(44, 12, [(0, 0), (0, 1.2), (1.4, 1.2), (1.4, 0)]).at(0, 0, 0, rx=-PI / 2).at(sx, 12.2, 126), c, .3)
        if sx < 0:
            for i in range(92): x, z = sx + rng.uniform(-20, 13), 126 + rng.uniform(-4.4, 4.4); h = rng.uniform(9, 15); dx, dz = rng.normal(0, 2, 2); P('leaf', Geo([(x - .2, 13, z), (x + .2, 13, z), (x + dx, 13 + h, z + dz)], [(0, 1, 2)], np.zeros((3, 2))), '#7f9468', .05); P('matte', lathe([(0, 0), (.62, .8), (.5, 3), (0, 4)], 5).at(x + dx, 12 + h, z + dz), ['#7b62a8', '#8f78bd', '#6a5296'][i % 3], .05)
            leaves(rng, 240, lambda i: ((sx + rng.uniform(-21, 14), 13 + rng.uniform(0, 7), 126 + rng.uniform(-5, 5)), (0, 1, .4)), 5, ['#8da077', '#7a8f66', '#9db085'], wide=.24)
        else:
            for i in range(9):
                x, z, r = sx - 19 + i * 4.8, 126 + (-1) ** i * 2, 3 + (i * 7 % 3) * .7
                for ring in range(3):
                    for k in range(9 - ring * 2): a = k * 2 * PI / (9 - ring * 2) + ring * .4; P('leaf', leaf(r * (1 - ring * .24), r * .55, .3, .4, .8, 3).at(x + math.cos(a) * .3, 13 + ring * .7, z + math.sin(a) * .3, rx=1.15 - ring * .36, ry=PI / 2 - a), ['#7fa48c', '#93b59a', '#a8a07e'][i % 3], .06)
            leaves(rng, 200, heap(rng, sx, 14, 126, 20, 6, 5), 2.4, ['#e889a8', '#f0a8bc', '#7f9468'], wide=.9)


def line(rng):
    """Washing lines, posts and pegs. The towels themselves are movers."""
    for x, ts in ((42, (-114, -66)), (102, (-96, -39))):
        for z in (-131, -28): P('teak', post(1.4, 1.4, 86).at(x, 0, z), '#b9b0a2', .5); P('teak', box(13, 2, 2, .3, 1).at(x, 80.4, z), '#b9b0a2', .2); P('metal', cyl(3, 3, .6, 12).at(x, 0, z), STEEL, .1); P('teak', ball(1.9, 12, 8).at(x, 85, z), '#b9b0a2', .1)
        for dx in (-5.4, 0, 5.4): P('canvas', tube([(x + dx, 82.2 - (0 if not dx else .9 * math.sin(PI * t)), -131 + 103 * t) for t in np.linspace(0, 1, 9)], .2, 5), '#efe9dc', .1)
        for z in [q + s for q in ts for s in (-7, 7)] + [ts[0] + 22, ts[0] + 27]: P('satin', box(.9, 3.4, 1.1, .2, 1).at(x, 80.9, z), ['#d9a45c', CORAL, '#4d8fa0'][int(abs(z)) % 3], .1)
        for z, c in ((ts[0] + 22, CORAL), (ts[0] + 27, CORAL)):   # a pair of small socks
            g = sheet(3.2, 8, 3, 6, lambda a, b, d: (a + (1.8 * max(0, 1 - b / 2.6) if a > -9 else 0), b, .4 * math.sin(b))); P('canvas', g.at(x + .1, 74, z, ry=PI / 2), c, .2); P('canvas', flip(g).at(x, 74, z, ry=PI / 2), c, .2)


def lanterns(rng):
    """Paper lanterns on a cord from the house, round the sea rail."""
    pts = [(-X + 1, 150, 131), (EDGE - 1.5, 117, Z - 2), (X - 1.5, 117, Z - 2), (X - 1.5, 117, 2 - Z)]; cols = ['#f4e4bc', '#ef8f5a', '#f4e4bc', '#7fb7ba', '#f2c65a', '#e27a74']
    for p, b in ((pts[1], UP + RAIL), (pts[2], 30), (pts[3], 30)): P('teak', post(1.3, 1.1, 118 - b, 10).at(p[0], b, p[2]), '#b9b0a2', .3); P('teak', ball(1.6, 10, 7).at(p[0], 117, p[2]), '#b9b0a2', .05)
    k = 0
    for a, b in zip(pts, pts[1:]):
        a, b = np.array(a, float), np.array(b, float); l = np.linalg.norm(b - a); sag = l * .07; at = lambda t: a + (b - a) * t - np.array([0, sag * 4 * t * (1 - t), 0]); P('rubber', tube([at(t) for t in np.linspace(0, 1, 17)], .25, 5), '#3a3733', .1); n = int(l // 27)
        for i in range(n):
            p = at((i + .5) / n); r = 4.6 + (k % 3) * .5; m = 8; prof = [(math.sin((.12 + .76 * j / (m - 1)) * PI) * r * 1, -math.cos((.12 + .76 * j / (m - 1)) * PI) * r * .88) for j in range(m)]
            P('linen', lathe(prof, 12).at(p[0], p[1] - r - 1.6, p[2]), cols[k % 6], .25); [P('teak', lathe([(r * .37, -.25), (r * .37, .25), (0, .25)] if s > 0 else [(0, -.25), (r * .37, -.25), (r * .37, .25)], 10).at(p[0], p[1] - r - 1.6 + s * r * .82, p[2]), '#4a3a2c', .03) for s in (-1, 1)]; P('rubber', rod((p[0], p[1], p[2]), (p[0], p[1] - 2, p[2]), .12, 4), '#3a3733', .01); k += 1


def gull(x, y, z):
    """Herring gull asleep on the hand rail, bill tucked into its back."""
    A = adder(P, .7, x=x, y=y, z=z, ry=PI / 2 + .3); body = blob([((0, 5.2, 0), (8.4, 4.6, 4.5), .06), ((5, 6.6, 0), (4, 4, 3.7), .2), ((5.4, 10.4, .3), (2.5, 3.2, 2.4), .3), ((3.8, 13, .8), (3.1, 2.6, 2.5), 0), ((-8, 5.6, 0), (4.6, 1.5, 2.3), .05)], .42, 5, 1900); A('satin', body, '#f6f3ec')
    for s in (-1, 1): w = blob([((-1.4, 6.8, s * 3.1), (7, 3.1, 1.5), .10), ((-7.6, 6.6, s * 1.7), (4.6, 1.5, 1), .02)], .4, 5, 620); A('satin', w, grad(w, lambda a, b, c: mix('#97a1a8', '#23262a', (-8.6 - a) / 1.2)))
    A('satin', lathe([(0, 0), (.75, .2), (.62, 2.4), (.2, 4.1), (0, 4.2)], 9).at(0, 0, 0, rz=PI / 2 + .25).at(1.6, 12.6, 1.9, ry=.25), '#e8b13a', .2); A('satin', tube([(4.3, 13.9, 3.02), (3.7, 13.6, 3.22), (3.1, 13.7, 3.16)], .14, 5), '#2a2a2a', .05)


# ---------------------------------------------------------------- things that move
def movers():
    for i, n in enumerate('abcd'):
        def cloth(x, y, z): d = y - 29; return (x * (1 - .03 * math.sin(d * .2)), d - .7 * math.cos(x / 8 * PI) * .5 - (.3 if abs(x) < 6 else 0), .9 * math.sin(x * .55 + i) * (-d / 29) + .5 * math.sin(d * .22 + i))
        g = cell(sheet(16, 29.5, 12, 14, cloth), i, 4, 1); q = g.at(0, 0, .12, ry=PI / 2); geo.add('towel_' + n, 'art_towels', q, '#ffffff'); geo.add('towel_' + n, 'art_towels', flip(cell(sheet(16, 29.5, 12, 14, cloth), i, 4, 1)).at(0, 0, 0, ry=PI / 2), '#ffffff')
        c = cell(sheet(16, 5, 12, 1, lambda x, y, z: (x, y - 5, -.9)), i, 4, 1); geo.add('towel_' + n, 'art_towels', flip(c).at(0, .2, 0, ry=PI / 2), '#ffffff')
    C = lambda m, g, t: geo.add('chime', m, g, t); C('teak', cyl(2.4, 2.4, .8, 20).at(0, -5, 0), '#b3a48f'); C('canvas', join(*[rod((0, 0, 0), (math.cos(a) * 2, -4.4, math.sin(a) * 2), .1, 4) for a in (0, 2.1, 4.2)], rod((0, -4, 0), (0, -17, 0), .08, 4)), '#efe9dc')
    for i in range(6): a, l = i * PI / 3, 8 + i * .8; C('metal', cyl(.5, .5, l, 10, .05).at(math.cos(a) * 1.9, -6 - l, math.sin(a) * 1.9), '#cfd3d2'); C('canvas', rod((math.cos(a) * 1.9, -5, math.sin(a) * 1.9), (math.cos(a) * 1.9, -6.2, math.sin(a) * 1.9), .06, 3), '#efe9dc')
    C('teak', cyl(1.1, 1.1, .8, 14).at(0, -11, 0), '#8a5a36'); C('satin', slab([(0, 1.9), (1.5, 0), (0, -2.4), (-1.5, 0)], .3, .08).at(0, -18, 0), CORAL)
    S = lambda m, g, t: geo.add('spinner', m, g, t); S('teak', cyl(.4, .4, 17, 8).at(0, 0, 0), '#b9b0a2'); S('satin', ball(.8, 12, 8).at(0, 16.6, 0), '#f2c65a')   # garden whirligig: four scoops on a stick
    for k in range(4):
        a = k * PI / 2; c = [CORAL, '#f2c65a', '#4d8fa0', '#f4e4bc'][k]; S('metal', rod((0, 16.8, 0), (math.cos(a) * 4, 16.8, math.sin(a) * 4), .18, 5), STEEL); h = ball(2, 14, 10); h = Geo(h.v, [q for q in h.f if all(h.v[j][2] < .05 for j in q)]); h = join(h, flip(Geo(h.v * .96 + (0, .08, 0), h.f))); S('satin', h.at(0, -2, 0).at(5.4, 16.8, 0).at(0, 0, 0, ry=-a), c)


def build(L):
    VIEWS[9:] = lap_views(L); rng = np.random.default_rng(8); pictures(); dome(); coast(rng); house(rng); terrace(rng); deck(rng)
    upstairs(rng); tub(rng, 32, 58); grill(rng, 152, -23); palm(rng, 42, 6); sunbathing(rng); line(rng); lanterns(rng); gull(X - 2, 30, 72); movers()
