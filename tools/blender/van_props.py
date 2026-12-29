"""Things in the ice cream van, each standing on y 0 round its own origin with its front to +z. Call them with the place first: tub(x, y, z, ry=0, rx=0, rz=0, s=1, page='props', w=1, ...own words).
Sizes (wide x high x deep) are noted with each, for colliders. Prints on them are in src/races/_van_art.ts. page: the light page; w: how much of that page a thing gets. wide: another width for prints and boxes, whose own width is called w."""
import math, numpy as np
import geo
from geo import Geo, box, cushion, lathe, cyl, ball, tube, slab, sheet, join, lin
from room_dining import quad, frame, flip, grad
from room_kitchen import soft, rod, rect

PI = math.pi
FLAVOURS = {'vanilla': '#f6e7bd', 'strawberry': '#f2a3b4', 'chocolate': '#6f4428', 'mint': '#a9dcc0', 'mango': '#f4b14a', 'blackcurrant': '#8a5a94', 'pistachio': '#b9c98a', 'lemon': '#f7ee9e', 'caramel': '#d79c56', 'milk': '#fbf7ee'}
WAFER, STEEL, WHITE, DARK, CREAM = '#ffffff', '#e2e5e7', '#f4f2ea', '#2a2d30', '#f0e6cf'
SPRINKLE = ['#e8483f', '#f6c445', '#5aa9dd', '#6cc08a', '#f08ab4', '#fbf6ea']


def _A(m, g, t='#ffffff', w=.8): geo.add('props', m, g, t, w)
def prop(fn):
    def put(x=0, y=0, z=0, ry=0, rx=0, rz=0, s=1, page='props', w=1, wide=None, **k):
        if wide: k['w'] = wide
        return fn(lambda m, g, t='#ffffff', q=.8: geo.add(page, m, g.at(x, y, z, rx, ry, rz, s), t, q * w), **k)
    put.__doc__, put.__name__ = fn.__doc__, fn.__name__; return put
def disc(r, seg=24):
    """Round card facing +z, for prints."""
    a = np.linspace(0, 2 * PI, seg + 1)[:-1]; v = [(math.cos(k) * r, math.sin(k) * r, 0) for k in a]; return Geo(v, [tuple(range(seg))], np.array([(.5 + p[0] / r / 2, .5 + p[1] / r / 2) for p in v]))
def cut(g, u0, v0, u1, v1):
    """Uses only this part of a print, as shares of its width and height from the lower left."""
    g.mapped(); g.uv = np.array(g.uv, float) * (u1 - u0, v1 - v0) + (u0, v0); return g
def wrap(r, h, y, a0, a1, seg=14, r1=None):
    """Label round a jar from angle a0 to a1 (0 is the front), uvs 0 to 1."""
    r1 = r if r1 is None else r1; v = [(math.sin(a) * q, t, math.cos(a) * q) for t, q in ((y, r), (y + h, r1)) for a in np.linspace(a0, a1, seg + 1)]
    return Geo(v, [(k, k + 1, seg + 2 + k, seg + 1 + k) for k in range(seg)], np.array([(u / seg, t) for k in range(seg) for u, t in ((k, 0), (k + 1, 0), (k + 1, 1), (k, 1))], float))
def torn(r, seed, seg=22, rings=11, skirt=True):
    """One scoop of ice cream: a ball with a ragged skirt where the scoop let go. Stands on y 0, about r * 1.75 high."""
    rng = np.random.default_rng(seed); ph = rng.uniform(0, 6.28, 6); g = ball(r, seg, rings, .94); a = np.arctan2(g.v[:, 2], g.v[:, 0]); t = g.v[:, 1] / (2 * r); wob = 1 + .025 * np.sin(3 * a + ph[0] + t * 5) + .02 * np.sin(7 * a + ph[1] - t * 9); k = np.exp(-((t - .2) / .11) ** 2) * (.13 + .07 * np.sin(5 * a + ph[2]) + .05 * np.sin(11 * a + ph[3])) if skirt else 0
    g.v[:, 0] *= wob + k; g.v[:, 2] *= wob + k; g.v[:, 1] = np.maximum(g.v[:, 1] - r * .16, 0); return g
LABEL = {'vanilla': 0, 'strawberry': 1, 'chocolate': 2, 'mint': 3, 'mango': 4, 'blackcurrant': 5, 'pistachio': 6, 'lemon': 7}   # rows and columns of art_van_labels: 4 wide, 4 high; 8-11 sauces, 12 cones, 13 flakes, 14 sprinkles, 15 napkins
def label(g, i): c, r = i % 4, i // 4; return cut(g, c / 4 + .004, 1 - (r + 1) / 4 + .004, (c + 1) / 4 - .004, 1 - r / 4 - .004)


# ---------------------------------------------------------------- ice cream and what goes with it
@prop
def scoop(A, r=3.4, flavour='vanilla', seed=0, seg=22):
    """A ball of ice cream. 2r wide, 1.75r high."""
    A('cream', torn(r, seed, seg, max(6, seg // 2)), FLAVOURS.get(flavour, flavour), 1.)
@prop
def cone(A, scoops=(), flake=False, sauce=None, h=12.5, r=3.1, seed=0):
    """Waffle cone, point down at the origin. 6 x 12.5 x 6, each scoop adds 4.6. Lay it down with rx or rz, stand it in a coneholder."""
    A('wafer', lathe([(0, 0), (.5, .1), (r * .97, h - .6), (r, h), (r - .35, h + .05)], 22), WAFER, 1.); A('wafer', flip(lathe([(0, .9), (r - .35, h + .05)], 18)), '#d8c3a4', .4); a = np.linspace(0, 1, 7); A('wafer', tube([(math.cos(.4 + q * .7) * (.3 + q * (r - .22)), .3 + q * (h - .4), math.sin(.4 + q * .7) * (.3 + q * (r - .22))) for q in a], .22, 4), '#c9a066', .2)
    y = h - 1.6
    for i, f in enumerate(scoops): R = r * (1.12 - .08 * i); A('cream', torn(R, seed + i, 24, 12).at(.15 * (-1) ** i, y, 0), FLAVOURS.get(f, f), 1.2); y += R * 1.36
    if sauce: drip_over(A, r * 1.1, y - r * 1.55, sauce, seed)
    if flake: _flake(A, lambda g: g.at(0, 0, 0, rz=-.35, rx=.12).at(r * .3, y - 2.2, 0), 7)
def drip_over(A, r, y, col, seed):
    rng = np.random.default_rng(seed + 40); n = 24; low = [(.30 + .16 * math.sin(k * PI / n * 10 + 1) + rng.uniform(-.06, .06)) for k in range(n)]; v = []
    for i in range(5): v += [((r * 1.035) * math.sin(math.acos(1 - (1 - low[k]) * i / 4 * 1.25)) * math.cos(k / n * 2 * PI), y + r * .9 * (1 - (1 - low[k]) * i / 4 * 1.25), (r * 1.035) * math.sin(math.acos(1 - (1 - low[k]) * i / 4 * 1.25)) * math.sin(k / n * 2 * PI)) for k in range(n)]
    A('sauce', flip(Geo(v, [(i * n + k, i * n + (k + 1) % n, i * n + n + (k + 1) % n, i * n + n + k) for i in range(4) for k in range(n)])), col, .8)
@prop
def cones(A, n=9, seed=0, h=12.5):
    """Stack of cones pushed into each other, points up. 6.4 wide, 12.5 + 1.5 for each more."""
    rng = np.random.default_rng(seed)
    for i in range(n):
        q = lambda g: g.at(0, 0, 0, rx=PI).at(0, h + i * 1.5, 0).at(0, 0, 0, ry=i * 2.1).at(rng.uniform(-.08, .08) * i, 0, 0); g = lathe([(0, 0), (.5, .1), (3.07, h - .6), (3.12, h), (2.8, h + .05)], 20); g = g if i == n - 1 else Geo(g.v, [f for f in g.f if g.v[list(f), 1].max() > h * .5], None); A('wafer', q(g), '#ffffff' if i % 3 else '#f1ddbd', .5)
    A('wafer', flip(lathe([(0, h - .9), (2.8, 0)], 18)), '#c9ae88', .2)
@prop
def cups(A, n=12, col='#f2a9bf'):
    """Stack of paper tubs, mouths down. 9 wide, 6 + .9 for each more."""
    for i in range(n): A('satin', lathe([(4.5, 0), (4.6, .3), (4.35, .55)] + ([(3.4, 5.8), (3.1, 6), (0, 5.8)] if i == n - 1 else [(4.2, 1.3)]), 24).at(0, i * .9, 0), col if i % 2 else '#f7f1e2', .4)
@prop
def cup(A, scoops=('strawberry',), spoon=True, col='#f2a9bf', seed=0):
    """Paper tub of ice cream with a wooden spoon. 9 x 10 x 9."""
    A('satin', lathe([(0, 0), (3.1, 0), (3.3, .2), (4.4, 5.6), (4.6, 5.8), (4.4, 6), (4.2, 5.7), (4, 4.6)], 26), col, .8); A('satin', lathe([(3.62, 1.8), (4.04, 3.9)], 26).at(0, 0, 0, s=1.012), '#fbf5e6', .4)
    for i, f in enumerate(scoops): a = i * 2.2; A('cream', torn(3.1, seed + i, 20, 10).at(math.cos(a) * (1.2 if len(scoops) > 1 else 0), 3.6 + i * 1.1, math.sin(a) * 1.2), FLAVOURS.get(f, f), 1.)
    if spoon: A('oak', slab([(-.5, 0), (.5, 0), (.45, 6), (.9, 7.6), (.8, 9), (0, 9.6), (-.8, 9), (-.9, 7.6), (-.45, 6)], .2, .05).at(0, -9.6, 0).at(0, 0, 0, rz=.45, rx=PI).at(1.2, 5, 1.6), '#ecd3a6', .3)
def _flake(A, q, l=9):
    n = 26; a = np.linspace(0, 2 * PI, n + 1)[:-1]; r = .82 * (1 + .2 * np.sin(a * 5) * np.sin(a * 2 + 1)); v = [(math.cos(k) * w, y, math.sin(k) * w) for y in (0, l * .3, l * .62, l) for k, w in zip(a, r)]; A('matte', q(Geo(v, [(j * n + (i + 1) % n, j * n + i, j * n + n + i, j * n + n + (i + 1) % n) for j in range(3) for i in range(n)] + [tuple(range(n)), tuple(3 * n + i for i in range(n))[::-1]])), '#5e3620', .4)
@prop
def flake(A, l=9):
    """Crumbly chocolate stick, standing. 1.8 x l x 1.8. Lay it with rz=pi/2."""
    _flake(A, lambda g: g, l)
@prop
def flakebox(A, n=14):
    """Open carton of chocolate flakes. 17 x 7 (12 with its lid) x 11."""
    carton(A, 17, 6.5, 11, '#7a4a7f', 13); rng = np.random.default_rng(5); [_flake(A, lambda g, i=i: g.at(0, 0, 0, rz=PI / 2 + rng.uniform(-.05, .05), ry=0).at(7 + rng.uniform(-.4, .4), 3.4 + 1.7 * (i // 6), -4.4 + 1.75 * (i % 6)), 14) for i in range(n)]
def carton(A, w, h, d, col, lab=None, lid=True, t=.35):
    """Open cardboard box, lid folded back."""
    A('card', join(box(w, .3, d, 0), *(box(a, h, b, 0).at(x, 0, z) for a, b, x, z in ((w, t, 0, d / 2 - t / 2), (w, t, 0, -d / 2 + t / 2), (t, d - 2 * t, w / 2 - t / 2, 0), (t, d - 2 * t, -w / 2 + t / 2, 0)))), '#e9d2ad', .6); A('satin', quad(w - .1, h - .1).at(0, .05, d / 2 + .02), col, .4)
    if lab is not None: A('art_van_labels', label(sheet(min(w * .8, h * 1.7), min(h * .86, w * .47)), lab).at(0, h * .07, d / 2 + .05), '#ffffff', .8)
    if lid: A('card', box(w, d * .8, t, 0).at(0, 0, 0, rx=-.32).at(0, h, -d / 2), '#dfc49a', .4)
@prop
def conebox(A, rows=(4, 2), seed=1):
    """Carton of waffle cones on their sides in nests, print to the front. 34 x 18 x 24, cones stand 4 over it."""
    carton(A, 34, 17, 24, '#e98fa6', 12); rng = np.random.default_rng(seed)
    for i in range(rows[0]):
        for j in range(rows[1]):
            for k in range(3): A('wafer', lathe([(.5, 0), (3.05, 11.9), (3.1, 12.5), (2.8, 12.5), (.9, 3.2)], 14).at(-12 + i * 8, 5.4 + k * 1.6, -5.6 + j * 11, rx=rng.uniform(-.06, .06), rz=rng.uniform(-.06, .06)), '#ffffff', .35)
@prop
def coneholder(A, n=4):
    """Steel rack with holes for cones; hole i is at x (i - (n-1)/2) * 9, the cone's point at y 1.4. 9n x 9 x 10."""
    w = 9 * n; A('steel', join(box(w, .5, 10, .2, 1).at(0, 8.4, 0), *(box(.5, 8.6, 10, .1, 1).at(s * (w / 2 - .3), 0, 0) for s in (-1, 1))), '#e4e7e8', .7); [A('chrome', lathe([(1.9, 0), (2.2, .35), (2.7, .3), (2.9, 0)], 22).at((i - (n - 1) / 2) * 9, 8.9, 0), STEEL, .4) for i in range(n)]; [A('rubber', lathe([(2.1, 0), (0, 0)], 18).at((i - (n - 1) / 2) * 9, 8.93, 0), '#1b1d1e', .1) for i in range(n)]
@prop
def tub(A, flavour='strawberry', fill=.7, lid=False, seed=0, w=26, d=18, h=14):
    """Plastic tub of ice cream with scooped hollows, or shut with a lid. 26 x 14 x 18."""
    rng = np.random.default_rng(seed); c = FLAVOURS.get(flavour, flavour); m, r = 6, 3.6
    def ring(i, y): return [(sx * (w / 2 - r) + math.cos(a) * (r - i), y, sz * (d / 2 - r) + math.sin(a) * (r - i)) for sx, sz, a0 in ((1, 1, 0), (-1, 1, PI / 2), (-1, -1, PI), (1, -1, 1.5 * PI)) for a in np.linspace(a0, a0 + PI / 2, m)]
    n = 4 * m; rows = [ring(1.6, 0), ring(1.1, .3), ring(.35, h - 1.4), ring(-.35, h - 1.3), ring(-.4, h - .1), ring(0, h), ring(.35, h - .3), ring(1.2, h * fill - 1.2)]; v = [p for q in rows for p in q]; A('satin', Geo(v, [(a * n + (k + 1) % n, a * n + k, a * n + n + k, a * n + n + (k + 1) % n) for a in range(len(rows) - 1) for k in range(n)]), '#f7f4ea', .9)
    if flavour in LABEL: A('art_van_labels', label(sheet(17, 8.5), LABEL[flavour]).at(0, 0, 0, rx=.062).at(0, 2.2, d / 2 - .92), '#ffffff', .9)
    if lid: top = ring(-.7, h - .9), ring(-.75, h + .3), ring(-.3, h + .8), ring(1.4, h + .8), ring(1.7, h + .5); v = [p for q in top for p in q]; A('satin', Geo(v, [(a * n + (k + 1) % n, a * n + k, a * n + n + k, a * n + n + (k + 1) % n) for a in range(4) for k in range(n)] + [tuple(4 * n + k for k in range(n))[::-1]]), c, .8); return
    nx, nz = 14, 10; dig = [(rng.uniform(-.3, .3) * w, rng.uniform(-.28, .28) * d, rng.uniform(3, 4.4), rng.uniform(1.6, 3.4)) for _ in range(3)]; ph = rng.uniform(0, 6, 3); v = []
    for j in range(nz + 1):
        for i in range(nx + 1):
            x, z = (i / nx - .5) * (w - 1.7), (j / nz - .5) * (d - 1.7); k = max(abs(x) / (w / 2 - .85), abs(z) / (d / 2 - .85)); e = max(0, abs(x) - (w / 2 - r - .2)), max(0, abs(z) - (d / 2 - r - .2)); q = math.hypot(*e); f = min(1, (r - .75) / q) if q > r - .75 else 1; x, z = math.copysign(abs(x) - e[0] * (1 - f), x), math.copysign(abs(z) - e[1] * (1 - f), z)
            v.append((x, h * fill + .5 * math.sin(x * .5 + ph[0]) * math.sin(z * .6 + ph[1]) + .8 * k ** 4 - sum(p * max(0, 1 - ((x - a) ** 2 + (z - b) ** 2) / R ** 2) ** .6 for a, b, R, p in dig), z))
    A('cream', Geo(v, [(j * (nx + 1) + i + nx + 1, j * (nx + 1) + i + nx + 2, j * (nx + 1) + i + 1, j * (nx + 1) + i) for j in range(nz) for i in range(nx)]), c, 1.2)
@prop
def scooper(A, col='#e58fb2'):
    """Ice cream scoop with a thumb lever, lying along x, bowl at +x. 21 x 5 x 5.5."""
    A('chrome', join(flip(lathe([(0, 0), (1.5, .3), (2.5, 1.3), (2.75, 2.6)], 22)).at(0, 0, 0, s=.96).at(0, .15, 0), lathe([(0, 0), (1.5, .3), (2.5, 1.3), (2.75, 2.6), (2.62, 2.65)], 22)).at(0, 0, 0, rz=.9).at(8, 1.6, 0), STEEL, .9); A('chrome', tube([(6.4, 2.6, 0), (2, 1.9, 0), (-1, 1.7, 0)], [.5, .55, .7], 8), STEEL, .4)
    A('gloss', tube([(-1, 1.7, 0), (-2, 1.7, 0), (-6, 1.7, 0), (-9.6, 1.6, 0), (-10.4, 1.6, 0)], [.8, 1.15, 1.25, 1.1, .6], 12), col, .6); A('chrome', tube([(4, 2.7, .2), (1.4, 3.5, .3), (-1.4, 3.9, .3)], [.3, .35, .6], 6), STEEL, .2)
@prop
def scoopjar(A):
    """Steel jug of water with two scoops standing in it. 11 x 24 x 11."""
    A('steel', lathe([(0, 0), (5, 0), (5.3, .4), (5.3, 12.6), (5.6, 13), (5.2, 13.1), (5, 12.6), (5, 10)], 28), '#e6e9ea', .8); A('glass', lathe([(5, 10), (0, 10)], 20), '#8fa3a6', .3)
    for a, c in ((.25, '#e58fb2'), (-.3, '#7fc7a6')): A('gloss', tube([(0, 9, 0), (0, 14, 0), (0, 20, 0), (0, 22.4, 0)], [.5, 1.05, 1.2, .7], 10).at(0, 0, 0, rz=a, rx=a * .5), c, .5)
@prop
def sauce(A, col='#a3202b', name=8, h=19, full=True):
    """Squeezy sauce bottle with a run down its side. 6.4 x 19 x 6.4. name: 8 strawberry, 9 chocolate, 10 caramel, 11 mango (label)."""
    A('satin', lathe([(0, 0), (2.8, 0), (3.2, .5), (3.2, 5), (3.0, 7), (3.2, 9), (3.2, 12.6), (2.5, 14), (2.2, 14.4)], 24), col, .9); A('satin', lathe([(2.45, 14), (2.5, 15.4), (1.6, 16), (.9, 16.4), (.42, h), (0, h)], 18), '#f3ead6', .5); A('art_van_labels', label(wrap(3.23, 4.6, 7.4, -1.15, 1.15), name), '#ffffff', .8); A('sauce', tube([(.4, h - .4, .3), (.95, 16.3, .5), (2.1, 15.4, 1.4), (2.45, 14, 2), (2.6, 12.6, 2.1)], [.2, .28, .3, .26, .36], 6), col, .2)
@prop
def bottle(A, col='#c8492f', h=26, cap='#f3ead6', name=8):
    """Glass syrup bottle with a pump. 8 x 33 x 8."""
    A('glass', lathe([(0, 0), (3.6, 0), (4, .5), (4, 15), (3.4, 18.4), (1.5, 21), (1.4, h - 1), (0, h - 1)], 24), col, .8); A('art_van_labels', label(wrap(4.03, 7.4, 4.6, -1.1, 1.1), name), '#ffffff', .8); A('satin', lathe([(1.7, h - 2.4), (1.8, h), (.6, h + .4), (.6, h + 5), (1.5, h + 5.2), (1.5, h + 6.4), (0, h + 6.8)], 16), cap, .4); A('satin', tube([(0, h + 5.8, 0), (0, h + 6, 3), (0, h + 4.6, 5)], [.6, .5, .4], 7), cap, .2)
@prop
def sprinkles(A, h=15, r=4.6, lid=True, kind='sprinkle', seed=0):
    """Glass jar full of sprinkles ('sprinkle'), nuts ('nut') or marshmallows ('mallow'). 9.6 x 17 x 9.6."""
    rng = np.random.default_rng(seed); a, y = rng.uniform(-PI, PI, 210 if kind == 'sprinkle' else 70), None; bed = {'sprinkle': '#e9b7bd', 'nut': '#c99a5e', 'mallow': '#f6dfe2'}[kind]; A('satin', lathe([(0, .5), (r - .35, .5), (r - .3, h * .78), (0, h * .82)], 24), bed, .7)
    for t in a:
        q = rng.uniform(1, h * .77); k = rng.uniform(-1.5, 1.5); g = box(.95, .28, .3, 0) if kind == 'sprinkle' else ball(.55, 6, 4) if kind == 'nut' else cyl(.85, .85, 1.1, 8, .2); A('gloss' if kind == 'sprinkle' else 'satin', g.at(0, 0, 0, rz=k).at(0, q, r - .33).at(0, 0, 0, ry=t), SPRINKLE[rng.integers(6)] if kind == 'sprinkle' else ['#b5793d', '#d9ab6c'][rng.integers(2)] if kind == 'nut' else ['#fbf3ee', '#f5b9c8'][rng.integers(2)], .06)
    A('chrome', lathe([(r - .1, 0), (r, .2), (r, .5), (r - .2, .6)], 24), '#cfdadb', .3); A('chrome', lathe([(r, h - .6), (r + .1, h), (r - .5, h + .2)], 24), '#cfdadb', .3)
    if lid: A('steel', lathe([(r + .25, h - .4), (r + .3, h + 1.2), (r - .3, h + 1.6), (1.2, h + 1.7), (.9, h + 2), (1.2, h + 2.6), (0, h + 2.9)], 26), '#e6e8e8', .6)
    A('art_van_labels', label(wrap(r + .04, 4.4, 4.4, -.75, .75, 10), 14 if kind != 'nut' else 13), '#ffffff', .6)
def spill(page, pts, y, seed=0, n=60, kind='sprinkle', w=.05):
    """Spilt sprinkles round points (x, z, spread)."""
    rng = np.random.default_rng(seed)
    for k in range(n): x, z, r = pts[rng.integers(len(pts))]; a, q = rng.uniform(0, 6.28), abs(rng.normal(0, r)); geo.add(page, 'gloss', box(1., .3, .32, 0).at(x + math.cos(a) * q, y, z + math.sin(a) * q, ry=rng.uniform(0, 3)), SPRINKLE[rng.integers(6)], w)
@prop
def lolly(A, col='#e8483f', stick=True, bite=False, tip='#f6c445'):
    """Ice lolly, standing on its stick's end. 5.4 x 19 x 2."""
    b = lambda y0, y1: slab([(-2.6, y0), (2.6, y0), (2.6, y1 - 1.2), (2.1, y1 - .2), (1.2, y1 + .2), (-1.2, y1 + .2), (-2.1, y1 - .2), (-2.6, y1 - 1.2)] if y1 > 17 else [(-2.6, y0), (2.6, y0), (2.6, y1), (-2.6, y1)], 1.9, .4); A('sauce', b(7, 14), col, .7); A('sauce', b(14, 18.6), tip, .5); [A('sauce', box(.5, 8, .3, .1, 1).at(x, 8, .92), col, .1) for x in (-1.3, 0, 1.3)]
    if stick: A('oak', stickshape(11).at(0, 0, 0), '#e9cf9f', .3)
def stickshape(l=11.4, w=1.05): return slab([(-w / 2, .4), (-w * .3, .05), (w * .3, .05), (w / 2, .4), (w / 2, l - .4), (w * .3, l), (-w * .3, l), (-w / 2, l - .4)], .22, .05)
@prop
def lollystick(A, l=11.4, w=1.05):
    """Wooden stick, standing; lay it with rx=pi/2."""
    A('oak', stickshape(l, w), '#ecd3a6', .4)
@prop
def tray(A, w=30, d=20):
    """Steel tray with a rolled edge. w x 1.8 x d."""
    A('steel', frame(w, d, [(-.3, 1.5), (-.1, 1.8), (.3, 1.7), (1.4, .2), (w * .2, .15)]).at(0, 0, 0, rx=-PI / 2), '#e6e9ea', .8); A('steel', rect(-w * .3 - .1, w * .3 + .1, -d / 2 + w * .2 - .1 if False else -d / 2 + 1.3, d / 2 - 1.3, .17), '#e6e9ea', .8)


# ---------------------------------------------------------------- machines
@prop
def softserve(A, col='#e98fa6'):
    """Soft-serve machine for two flavours and a twist. Body 35 x 76 x 38, x -17.5 to 17.5, z -19 to 19; the head stands out to z 33 between y 27 and 48, the drip tray to z 30 below y 3."""
    P = lambda m, g, t='#ffffff', w=.8: A(m, g, t, w); P('steel', box(35, 72, 38, 1.6, 2).at(0, 3, 0), '#e8ebec', 1.2); [P('rubber', cyl(2, 1.7, 3.2, 14).at(x, 0, z), DARK, .2) for x in (-13, 13) for z in (-14, 14)]
    P('paint', box(35.6, 13, 38.6, 1.6, 2).at(0, 62.4, 0), col, .8); P('art_van_badge', disc(4.6).at(0, 69, 19.45), '#ffffff', 1.); [P('steel', box(14, 3.4, 22, 1.4, 2).at(x, 75.2, -1), '#eceeef', .5) for x in (-8, 8)]; [P('gloss', lathe([(1, 0), (.8, 1), (1.6, 1.6), (0, 2.2)], 14).at(x, 78.6, -1), DARK, .2) for x in (-8, 8)]
    P('steel', box(27, 21, 11, 1.4, 2).at(0, 27.4, 23), '#f0f2f3', .9); P('chrome', box(28.4, 2, 12, .6, 1).at(0, 47.6, 23), STEEL, .4)
    for x in (-8.4, 0, 8.4):
        P('chrome', lathe([(1.7, 23.4), (1.9, 24), (2.4, 27.4)], 18).at(x, 0, 25), STEEL, .4); P('rubber', lathe([(1.7, 23.4), (0, 23.8)], 14).at(x, 0, 25), '#1b1d1e', .1); P('chrome', rod((x, 40, 28), (x, 41.4, 32), .8, 8), STEEL, .2); P('gloss', tube([(x, 41, 31), (x, 43, 33.4), (x, 47.5, 35.6), (x, 49, 36)], [.8, 1.1, 1.5, .9], 10), DARK if x else col, .4); [P('chrome', lathe([(1.5, 0), (1.5, 1), (.9, 1.6), (0, 1.7)], 10).at(0, 0, 0, rx=PI / 2).at(x + 4.2, y, 28.4), STEEL, .1) for y in (30.4, 44) if x < 8]
    P('cream', lathe([(.2, 21.4), (.8, 22), (.9, 23.6), (0, 23.7)], 10).at(-8.4, 0, 25), FLAVOURS['vanilla'], .2)
    P('steel', frame(30, 13, [(0, 0), (0, 2.6), (.5, 2.8), (1, 2.4), (1.2, 1)]).at(0, 0, 0, rx=-PI / 2).at(0, .2, 23.6), '#e6e9ea', .5); P('steel', rect(-14, 14, 18, 29, 1.2), '#aeb4b6', .3); [P('metal', box(27.6, .4, .5, 0).at(0, 2.2, 18.8 + k * 1.2), '#cfd4d6', .06) for k in range(9)]
    P('art_van_menu', cut(sheet(20, 8), 0, 0, 1, .4).at(0, 51.6, 19.06), '#ffffff', .8); [P('gloss', cyl(1, .9, .8, 14, .2).at(0, 0, 0, rx=PI / 2).at(12.8, y, 19), c, .15) for y, c in ((58, '#5cb06c'), (54.6, '#d9483a'))]
    for s in (-1, 1): [P('matte', box(.3, .9, 22, 0).at(s * 17.5, 12 + 2.6 * k, -2), '#5b6265', .08) for k in range(9)]
@prop
def till(A, col='#7fbfa9'):
    """Old mechanical till with round keys and pop-up figures, its drawer a little open. 30 x 32 x 34 (drawer to z 21)."""
    P = lambda m, g, t='#ffffff', w=.8: A(m, g, t, w); P('paint', box(30, 8, 28, .9, 2).at(0, 0, -2), col, .8); P('paint', slab([(-14, 8), (10, 8), (10, 11), (-1, 19), (-3, 24), (-14, 24)], 28, .9).at(0, 0, 0, ry=-PI / 2), col, 1.1)
    P('satin', box(28, 5.6, 30, .5, 1).at(0, 1.2, 1), '#5a4030', .5); P('paint', box(29, 6, 1.4, .5, 2).at(0, 1, 16.6), col, .5); P('chrome', tube([(-3, 4, 17), (-3, 4, 19), (3, 4, 19), (3, 4, 17)], .5, 7), STEEL, .2)
    for r in range(4):
        for c in range(6): t = r / 3; P('gloss', lathe([(1.05, -.6), (1.15, .5), (.9, .8), (0, .75)], 12).at(0, 0, 0, rx=.63).at(-9.5 + c * 3.8, 12 + t * 6.4, 8.8 - t * 8.8), '#c8483c' if c == 5 else '#f2ead8', .12)
    P('paint', box(22, 8, 6, 1, 2).at(0, 23.6, -9), col, .5); P('art_van_till', sheet(18, 5).at(0, 25.2, -5.95), '#ffffff', 1.); P('chrome', frame(19.6, 6.4, [(0, 0), (.1, .5), (.8, .4), (.9, 0)]).at(0, 27.7, -5.97), STEEL, .3); P('chrome', box(24, .8, 7, .3, 1).at(0, 31.4, -9), STEEL, .3)
    P('gloss', join(tube([(15, 12, -2), (17, 12, -2), (17.4, 16, 1), (17.4, 19, 3)], .5, 7), ball(1.4, 12, 8).at(17.4, 18, 3)), '#c8483c', .2); P('satin', box(6, .15, 11, 0).at(-10, 24.2, -6 + 0, rx=-.1), '#fbf8ee', .3)
@prop
def radio(A, col='#e9a13b'):
    """Portable radio with its aerial out. 26 x 16 (aerial to 40) x 8."""
    A('gloss', box(26, 15.4, 7.6, 1.8, 3), col, .9); A('satin', box(24, 13, .6, .8, 1).at(0, 1.2, 3.7), '#f1e7cf', .5); A('matte', disc(5.2, 26).at(-6, 7.4, 4.35), '#4a3d30', .4); [A('chrome', lathe([(5.3 - i * 1.5, 0), (5.1 - i * 1.5, .3), (4.8 - i * 1.5, 0)], 24).at(0, 0, 0, rx=PI / 2).at(-6, 7.4, 4.36), STEEL, .1) for i in range(3)]
    A('art_van_radio', sheet(10.4, 3.4).at(6, 8.8, 4.36), '#ffffff', .8); [A('gloss', lathe([(1.5, 0), (1.3, 1.5), (0, 1.7)], 16).at(0, 0, 0, rx=PI / 2).at(x, 4.6, 4.3), '#7a4a2c', .2) for x in (2.6, 9.4)]; A('chrome', tube(soft([(-11.6, 14, 0), (-11.4, 18, 0), (-9, 19.4, 0), (9, 19.4, 0), (11.4, 18, 0), (11.6, 14, 0)], 2), .6, 7), STEEL, .2); A('chrome', rod((11, 14.6, -2.6), (18, 40, -5), .18, 5), STEEL, .1)
@prop
def scale(A):
    """Kitchen scale with a dial. 18 x 24 x 18."""
    A('paint', slab([(-8, 0), (8, 0), (6, 15), (-6, 15)], 14, 1), '#e98fa6', .8); A('art_van_clock', disc(5).at(0, 8, 7.1), '#ffffff', .8); A('chrome', lathe([(5, 0), (5.3, .5), (5.6, 0)], 24).at(0, 0, 0, rx=PI / 2).at(0, 8, 7), STEEL, .2); A('steel', lathe([(0, 17), (6, 17), (9, 18.4), (9.2, 18.8), (8.8, 18.8), (6, 17.5), (0, 17.4)], 28), '#e8ebec', .6); A('chrome', cyl(1.4, 1.4, 2.6, 10).at(0, 14.8, 0), STEEL, .1)
@prop
def fan(A, col='#7fbfa9'):
    """Little desk fan. 17 x 24 x 12."""
    A('gloss', lathe([(0, 0), (6, 0), (6.2, .6), (5, 1.8), (1.4, 2.6), (1, 9), (0, 9)], 24), col, .6); A('gloss', lathe([(0, -5), (2.6, -4.6), (2.8, 0), (0, .3)], 18).at(0, 0, 0, rx=PI / 2).at(0, 15, 0), col, .4); [A('satin', slab([(-1, .8), (1, .8), (2.6, 5), (1.6, 6.8), (-1.8, 6)], .2, 0).at(0, 0, 0, ry=.4).at(0, 0, 0, rz=k * PI / 2 + .3).at(0, 15, 2.4), '#efe6d2', .2) for k in range(4)]
    for z in (.6, 4): A('chrome', tube([(math.cos(a) * 8.2, 15 + math.sin(a) * 8.2, z) for a in np.linspace(0, 2 * PI, 29)[:-1]], .24, 4, True), STEEL, .1)
    for k in range(16): a = k * PI / 8; A('chrome', tube([(math.cos(a) * 1.6, 15 + math.sin(a) * 1.6, 4.8), (math.cos(a) * 6, 15 + math.sin(a) * 6, 4.8), (math.cos(a) * 8.2, 15 + math.sin(a) * 8.2, 4), (math.cos(a) * 8.2, 15 + math.sin(a) * 8.2, .6)], .13, 3), STEEL, .04)
    A('gloss', lathe([(1.7, 0), (1.5, .4), (0, .6)], 14).at(0, 0, 0, rx=PI / 2).at(0, 15, 4.8), col, .1)


# ---------------------------------------------------------------- signs of a person working here
@prop
def napkins(A, n=1.):
    """Steel box of paper napkins, one pulled up. 12 x 13 x 10."""
    A('steel', box(12, 9.4, 10, .6, 2), '#e6e9ea', .7); A('matte', box(7, .1, 5, 0).at(0, 9.38, 0), '#26292b', .1); A('art_van_napkin', sheet(8, 6, 5, 4, lambda x, y, z: (x * (1 - .35 * (1 - y / 6)), y, math.sin(x * 1.1 + y * .5) * .7 * (y / 6) + .1 * y)).at(0, 8.2, 0), '#ffffff', .6)
@prop
def napkinpile(A, n=16, seed=0):
    """Loose pile of paper napkins. 13 x 4 x 13."""
    rng = np.random.default_rng(seed); [A('satin', box(12.6, .2, 12.6, 0).at(rng.uniform(-.3, .3), i * .22, rng.uniform(-.3, .3), ry=rng.uniform(-.05, .05)), '#f8f2e6' if i % 5 else '#f2c4d0', .12 if i < n - 1 else .6) for i in range(n)]
@prop
def mug(A, col='#5d8fa3', tea='#6a4124'):
    """Tea mug, half drunk. 11 x 9.4 x 8.6."""
    A('gloss', lathe([(0, 0), (3.6, 0), (4.1, .5), (4.3, 9), (4.1, 9.3), (3.9, 9), (3.8, 5.8)], 28), col, .8); A('sauce', lathe([(3.85, 5.8), (0, 5.85)], 22), tea, .3); A('gloss', tube(soft([(4.1, 7.8, 0), (6.6, 7.6, 0), (7, 5, 0), (6, 2.6, 0), (4.1, 2.2, 0)], 2), .6, 7), col, .4)
@prop
def cloth(A, col='#e9e2d0', stripe='#d9707c', w=26, d=19, seed=0):
    """Dish cloth thrown down in soft folds. 26 x 3 x 19."""
    rng = np.random.default_rng(seed); ph = rng.uniform(0, 6, 5); nx, nz = 24, 16; f = lambda x, z: .28 + 1.15 * max(0, math.sin(x * .33 + ph[0] + math.sin(z * .22 + ph[1]) * 1.1)) ** 2 * (.5 + .5 * math.sin(z * .2 + ph[2])) + .7 * max(0, math.sin(z * .4 + ph[3] + x * .12)) ** 3
    v = [((i / nx - .5) * w + math.sin(j * .5 + ph[4]) * .6, f((i / nx - .5) * w, (j / nz - .5) * d), (j / nz - .5) * d + math.sin(i * .4 + ph[1]) * .7) for j in range(nz + 1) for i in range(nx + 1)]; F = [(j * (nx + 1) + i + nx + 1, j * (nx + 1) + i + nx + 2, j * (nx + 1) + i + 1, j * (nx + 1) + i) for j in range(nz) for i in range(nx)]
    c = np.array([lin(stripe if i in (2, 3, nx - 3, nx - 2) or j in (2, nz - 2) else col) for j in range(nz + 1) for i in range(nx + 1)]); A('cotton', Geo(v, F), c, 1.)
@prop
def spray(A, col='#5aa9c9'):
    """Cleaning spray bottle. 10 x 26 x 7."""
    A('glass', lathe([(0, 0), (4, 0), (4.4, .6), (4.4, 12), (3.4, 16), (1.6, 18), (1.5, 20)], 22).at(0, 0, 0, s=(1, 1, .72)) if False else lathe([(0, 0), (3.6, 0), (3.9, .6), (3.9, 12), (3.2, 16), (1.6, 18), (1.5, 20)], 22), col, .7); A('satin', join(cyl(1.9, 1.8, 2.2, 14).at(0, 19.4, 0), box(3, 3.4, 8, .8, 2).at(0, 21.4, 1.4), rod((0, 23.4, 5), (0, 23.4, 7), .8, 8)), WHITE, .4); A('satin', tube([(0, 22, 4), (0, 19.6, 4.4), (0, 17.6, 3.6)], [.7, .6, .5], 7), '#d9483a', .2)
@prop
def tipjar(A):
    """Jam jar for tips with coins and a paper label. 9 x 11 x 9."""
    rng = np.random.default_rng(3); A('chrome', lathe([(4.3, 0), (4.4, .3), (4.2, .6)], 24), '#cfdadb', .2); A('chrome', lathe([(4, 10.4), (4.2, 10.8), (4, 11), (3.8, 10.8)], 24), '#cfdadb', .3)
    for i in range(46): a, r, y = rng.uniform(0, 6.28), 3.2 * rng.uniform(0, 1) ** .5, .2 + 3.4 * rng.uniform(0, 1); A('metal', cyl(1.05, 1.05, .2, 12, .04).at(0, 0, 0, rx=rng.uniform(-.7, .7), rz=rng.uniform(-.7, .7)).at(math.cos(a) * r, y, math.sin(a) * r), ['#c98a4a', '#d8d5c8', '#d9b75c'][i % 3], .08)
    A('art_van_notes', cut(wrap(4.35, 4.6, 4.4, -.9, .9), 0, .5, .5, 1), '#ffffff', .7)
@prop
def coin(A, r=1.15, col='#d9b75c'):
    """2.3 wide, .22 high."""
    A('metal', lathe([(0, 0), (r, 0), (r + .02, .2), (r - .12, .22), (r - .16, .17), (0, .17)], 20), col, .3)
@prop
def notes(A, i=0, w=9, h=9):
    """A handwritten slip with tape, facing +z, for walls and tops (rx=-pi/2). i: 0 tips, 1 shopping, 2 back in five minutes, 3 child's drawing."""
    A('art_van_notes', cut(sheet(w, h, 3, 3, lambda x, y, z: (x, y, .05 + .35 * (1 - y / h) ** 2)), (i % 2) / 2, .5 - (i // 2) / 2, (i % 2) / 2 + .5, 1 - (i // 2) / 2), '#ffffff', .8); A('satin', quad(3, 1.2).at(0, h - .7, .12, rz=.06), '#eadfae', .1)
@prop
def prices(A, w=62, h=40):
    """Painted price board in a frame, facing +z. 66 x 44 x 2."""
    A('art_van_prices', sheet(w, h).at(0, 2, 1), '#ffffff', 1.6); A('oak', frame(w + 4, h + 4, [(0, 0), (.1, 1.8), (.5, 2.1), (1.7, 2), (2.1, 1)]).at(0, h / 2 + 2, 0), '#d9a877', .6)
@prop
def menu(A, w=30, h=42):
    """Chalk board with today's flavours, facing +z. 33 x 45 x 1.6."""
    A('art_van_menu', sheet(w, h).at(0, 1.5, .8), '#ffffff', 1.4); A('oak', frame(w + 3, h + 3, [(0, 0), (.1, 1.4), (.4, 1.6), (1.4, 1.5), (1.6, .8)]).at(0, h / 2 + 1.5, 0), '#c99a62', .5)
@prop
def stickers(A, i=0, r=5.):
    """Round sticker facing +z. i 0-3: sundae cup, cone, sun, wheel."""
    A('art_van_stickers', cut(disc(r, 28), (i % 2) / 2, .5 - (i // 2) / 2, (i % 2) / 2 + .5, 1 - (i // 2) / 2), '#ffffff', .8)
@prop
def permit(A, w=16, h=22):
    """Framed licence, facing +z. 18 x 24 x 1."""
    A('art_van_permit', sheet(w, h).at(0, 1, .5), '#ffffff', 1.); A('satin', frame(w + 2, h + 2, [(0, 0), (.1, 1), (.9, 1), (1, .5)]).at(0, h / 2 + 1, 0), '#2f3a3c', .3)
@prop
def crate(A, col='#4f9a8a', w=38, h=24, d=30):
    """Stackable plastic crate. 38 x 24 x 30."""
    t = 1.2; A('satin', box(w, 1.4, d, .4, 1), col, .5)
    for ry, l, o in ((0, w, d / 2), (PI, w, d / 2), (PI / 2, d, w / 2), (-PI / 2, d, w / 2)):
        q = lambda g: g.at(0, 0, 0, ry=ry); [A('satin', q(box(l, hh, t, .3, 1).at(0, y, o - t / 2)), col, .3) for y, hh in ((0, 4), (9, 3), (h - 4, 4))]; [A('satin', q(box(2.4, h, t, .3, 1).at(x, 0, o - t / 2)), col, .15) for x in np.linspace(-l / 2 + 1.3, l / 2 - 1.3, 5)]
@prop
def carton_(A, w=34, h=22, d=26, lab=12, col='#d9707c'):
    """Shut cardboard box with a print. 34 x 22 x 26."""
    A('card', box(w, h, d, .3, 1), '#e2c79c', 1.); A('satin', box(4, .1, d + .1, 0).at(0, h, 0), '#cfa768', .2); A('art_van_boxes', cut(sheet(w * .9, h * .86), 0, .5 if lab == 12 else 0, 1, 1 if lab == 12 else .5).at(0, h * .07, d / 2 + .06), '#ffffff', .9)
@prop
def noddingdog(A):
    """Dog with a loose head, for the dashboard. 9 x 11.6 x 15, looks to +z."""
    c, d = '#c08a52', '#6d452a'; b = ball(3.6, 20, 12, .8); b.v *= (1, 1, 1.75); A('fuzz', b.at(0, 1, -1.6), c, .8)
    for x in (-2.2, 2.2): A('fuzz', tube([(x, 2.2, 2.6), (x, 1, 4), (x, .75, 6.4)], [1.5, 1.2, 1.], 10), c, .3); A('fuzz', tube([(x * 1.35, 2.4, -5.4), (x * 1.6, 1, -3.4), (x * 1.6, .75, -.6)], [1.9, 1.3, 1.], 10), c, .3)
    A('fuzz', tube([(0, 2.6, -7.4), (0, 3.4, -9), (.6, 5, -9.6)], [.8, .6, .25], 7), d, .1); A('fuzz', cyl(1.9, 1.6, 2.6, 14, .3).at(0, 5.6, 2), d, .2); A('gloss', tube([(math.cos(a) * 2, 7.2, 2.1 + math.sin(a) * 2) for a in np.linspace(0, 2 * PI, 17)[:-1]], .3, 5, True), '#c8483c', .2)
    h = ball(2.9, 20, 12, .92); A('fuzz', h.at(0, 7, 2.8), c, .8); m = ball(1.75, 16, 10, .8); m.v *= (1, 1, 1.35); A('fuzz', m.at(0, 7.3, 5.3), '#e7cfa8', .4); A('gloss', ball(.72, 12, 8, .8).at(0, 9.1, 7.2), '#1d1a18', .1)
    for s in (-1, 1): A('fuzz', tube([(s * 1.9, 11.6, 2.2), (s * 3.2, 10.8, 2.6), (s * 3.7, 8.6, 3), (s * 3.4, 7, 3.2)], [.7, 1., 1.1, .5], 8), d, .3); A('gloss', ball(.5, 10, 7).at(s * 1.25, 9.9, 5.05), '#171514', .1)
@prop
def tree(A, l=9):
    """Cardboard air freshener shaped like a cone with a scoop, hanging from y 0 on its string. 6 x 21 x .2"""
    A('rubber', tube([(0, 0, 0), (0, -l, 0)], .1, 4), '#f0e6cf', .1); A('satin', slab([(-.4, -10.6), (.4, -10.6), (2.3, -4.6), (-2.3, -4.6)], .2, 0).at(0, -l, 0), '#d8a259', .2); A('satin', slab([(math.cos(a) * 2.6, -3.2 + math.sin(a) * 2.6) for a in np.linspace(-.5, PI + .5, 14)], .22, 0).at(0, -l, 0), '#f2a3b4', .3)
@prop
def shades(A, col='#5a3520'):
    """Sunglasses, folded, lying. 14 x 4 x 5."""
    for s in (-1, 1): A('gloss', slab([(s * 3.4 + math.cos(a) * 2.7, 2 + math.sin(a) * 1.95) for a in np.linspace(0, 2 * PI, 19)[:-1]], .4, .1).at(0, 0, 2), col, .3); A('glass', slab([(s * 3.4 + math.cos(a) * 2.2, 2 + math.sin(a) * 1.5) for a in np.linspace(0, 2 * PI, 17)[:-1]], .5, 0).at(0, 0, 2), '#22302e', .2); A('gloss', tube([(s * 6.3, 2.6, 1.8), (s * 6.2, 2.6, 0), (s * -3, 1.4, -1.2 - .5 * s)], .28, 6), col, .1)
    A('gloss', tube([(-1, 2.6, 2), (0, 2.9, 2.1), (1, 2.6, 2)], .3, 6), col, .1)
@prop
def paper(A, w=21, h=15, i=3, fold=1.4):
    """Folded map or paper lying down, print up. w x 1.5 x h."""
    A('art_van_boxes' if i > 3 else 'art_van_notes', cut(sheet(w, h, 8, 2, lambda x, y, z: (x, y - h / 2, abs(((x / w + .5) * 4) % 2 - 1) * fold * .5)), (i % 2) / 2, .5 - (i % 4 // 2) / 2, (i % 2) / 2 + .5, 1 - (i % 4 // 2) / 2).at(0, .1, 0, rx=-PI / 2), '#ffffff', .8)
@prop
def pen(A, col='#2f62a9'):
    """Ballpoint lying along x. 14 x .9 x .9."""
    A('gloss', tube([(-6.6, .45, 0), (-6.2, .45, 0), (4.6, .45, 0), (6.4, .45, 0), (7.2, .4, 0)], [.3, .42, .42, .3, .08], 8), col, .3)
@prop
def gasket(A, r=6, t=.6): A('rubber', tube([(math.cos(a) * r, t, math.sin(a) * r) for a in np.linspace(0, 2 * PI, 25)[:-1]], t, 6, True), '#d9483a', .2)
@prop
def gloves(A, col='#7fb6d9'):
    """Pair of rubber gloves over an edge: hang at y 0, down to -20 on +z."""
    for x, r in ((-3.6, .06), (3.8, -.1)):
        q = lambda g: g.at(0, 0, 0, rz=r).at(x, 0, 1); A('satin', q(tube([(0, .4, -3), (0, .5, -.6), (0, -1.4, .4), (0, -9, .5), (0, -12, .5)], [2.6, 2.5, 2.3, 2.1, 2.5], 9)), col, .4); [A('satin', q(tube([(u, -12, .5), (u * 1.25, -16, .7), (u * 1.3, -18.6 + abs(u) * .7, .8)], [.85, .8, .5], 6)), col, .1) for u in (-1.9, -.65, .65, 1.9)]
@prop
def apron(A, col='#f3ead6', stripe='#d9707c'):
    """Striped apron on a hook, facing +z: hook at y 0, hangs to -78. 34 x 80 x 7."""
    A('chrome', tube([(0, -2, 0), (0, 0, 2), (0, 1.6, 3)], .5, 6), STEEL, .1); A('cotton', tube([(-6, -12, 2), (-1, 0, 2.2), (1, 0, 2.2), (6, -12, 2)], .45, 5), stripe, .1); nx, ny = 28, 7
    v = [((i / nx - .5) * (13 + 19 * min(1, j / 2.4) ** .8) * (1 - .1 * j / ny), -11 - j * 9.4, 2.4 + 2.1 * math.sin(i * .95 + j * .15) * min(1, .25 + j / 4)) for j in range(ny + 1) for i in range(nx + 1)]; c = np.array([lin(stripe if (i // 2) % 3 == 0 else col) for j in range(ny + 1) for i in range(nx + 1)]); A('cotton', Geo(v, [(j * (nx + 1) + i + nx + 1, j * (nx + 1) + i + nx + 2, j * (nx + 1) + i + 1, j * (nx + 1) + i) for j in range(ny) for i in range(nx)]), c, .9)
@prop
def extinguisher(A):
    """Red fire extinguisher. 14 x 40 x 14."""
    A('gloss', lathe([(0, 0), (5.4, 0), (5.8, .6), (5.8, 27), (4.4, 30.6), (1.8, 32), (1.6, 34), (0, 34)], 26), '#c4302a', .9); A('satin', wrap(5.84, 10, 11, -1.2, 1.2), '#f1ead8', .4); A('metal', join(box(2, 2.4, 9, .4, 1).at(0, 34, 2), box(1.8, 1, 9.4, .3, 1).at(0, 37.4, 1.4, rx=-.14)), DARK, .2); A('rubber', tube(soft([(0, 34.6, -2), (0, 33, -7), (0, 22, -8.4), (0, 12, -7.4)], 3), [.7] * 9 + [1.3], 7), '#1f2123', .3)
@prop
def coolbox(A, col='#4f8fb5', w=44, h=36, d=30):
    """Picnic cool box with a white lid and a handle. 46 x 38 x 32."""
    A('satin', box(w, h - 7, d, 2.4, 3), col, 1.); A('satin', box(w + 1.6, 7.4, d + 1.6, 2, 3).at(0, h - 7, 0), WHITE, 1.); A('satin', box(w * .5, 1, d * .5, .5, 1).at(0, h + .2, 0), '#e6e3d8', .4); [A('satin', box(1.6, 8, 5, .5, 1).at(s * (w / 2 + 1), h - 12, 0), WHITE, .2) for s in (-1, 1)]
@prop
def icepack(A, col='#5aa9dd'):
    """Blue freezer pack. 17 x 2.6 x 9."""
    A('gloss', cushion(17, 2.4, 9, .4, 6), col, .6); A('satin', box(8, .1, 3, 0).at(0, 2.75, 0), '#e9f1f4', .2)
@prop
def peas(A, col='#5da05a'):
    """Bag of frozen peas, frosted. 20 x 5 x 14."""
    A('satin', cushion(20, 4.4, 14, 1.4, 8), col, .8); A('satin', box(1.2, .5, 13.6, .2, 1).at(10.2, 2.4, 0), '#e9efe2', .2)
def icicles(page, pts, seed=0, l=(3, 11), w=.2):
    """Icicles hanging from points (x, y, z)."""
    rng = np.random.default_rng(seed)
    for x, y, z in pts: q = rng.uniform(*l); r = q * .11 + .12; k = rng.uniform(-.05, .05, 2); geo.add(page, 'frost', tube([(x, y + .3, z), (x + k[0], y - q * .3, z), (x + k[1] * 2, y - q * .7, z), (x + k[1] * 3, y - q, z)], [r * 1.3, r, r * .55, .05], 7), '#eef7fc', w)
