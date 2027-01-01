"""Family dining room: a real room seen from toy height. Colliders live in src/races/dining.ts; keep positions in step."""
import math, numpy as np
import geo, kitchen_soft, kitchen_paper, dining_extras
from road import Road, basis, track, track_props, spills, springs
from geo import Geo, box, cushion, lathe, cyl, ball, tube, slab, sheet, curtain, blob, join, lin

PI = math.pi
FLOOR, CEIL, RX, RZ, DADO = -92, 138, 230, 180, -14
PANO = (0, 22, 8)
VIEWS = [((-57, 6, 2), (-36, 0, -14), 66), ((-50, 20, -34), (-22, 0, 4), 55), ((-22, 4.5, -24), (0, 0, -6), 66), ((-8, 5, 28), (-28, .5, 28), 60), ((103, 4, 54.5), (117, 1.2, 54), 50), ((0, 10, 36), (-22, 2, 6), 55), ((0, 60, 104), (0, 0, 2), 88), ((-88, 26, 74), (-40, -6, 0), 60), ((62, 10, 58), (66, 2, 24), 70), ((104, 9, 52), (76, 1, 27), 66), ((46, 26, -2), (60, 0, -22), 70), ((70, 5, 17), (50, 3, 28), 60), ((30, 90, 40), (62, 0, 5), 70)]
TX, TZ = 122, 79  # half the table, as TABLE in src/races/dining.ts
ART = {'art_diningmat': '#87968f', 'art_diningbag': '#e6dcc6'}
WALL, WHITE = '#aebfbd', '#ece7dc'
KID = ['#d8432f', '#e9a92a', '#2f78b7', '#3f9a5f', '#e27a34', '#7a5aa6']
BOOK = ['#7b2d26', '#2d4a63', '#c9b48a', '#3f5b45', '#b86b32', '#e4ddcc', '#54415e', '#1f2a35', '#a8443a', '#6f8a93', '#d0a03c', '#8a6a4c']


def lamps(L):
    return [dict(type='point', pos=(0, 61, 0), size=5, dir=(0, -1, 0), color='#ffd6a0', radiance=30),
            dict(type='point', pos=(-8, -12 + 33.4, -158), size=3.6, dir=(0, -1, 0), color='#ffc68a', radiance=26)]  # sideboard lamp


# ---------------------------------------------------------------- extra shapes
def rot(ry): return dict(ry=ry)
def quad(w, h):
    """Bare rectangle facing +z, bottom centre at the origin, mapped in centimetres."""
    return Geo([(-w / 2, 0, 0), (w / 2, 0, 0), (w / 2, h, 0), (-w / 2, h, 0)], [(0, 1, 2, 3)], np.array([(0, 0), (w, 0), (w, h), (0, h)], float))
def frame(w, h, prof):
    """Mitred frame facing +z, centred. prof: (inset from the outer edge, height) from the outside in."""
    v, f = [], []
    for a, z in prof:
        x, y = w / 2 - a, h / 2 - a; v += [(-x, -y, z), (x, -y, z), (x, y, z), (-x, y, z)]
    for i in range(len(prof) - 1):
        for k in range(4): m = (k + 1) % 4; f.append((i * 4 + k, i * 4 + m, i * 4 + 4 + m, i * 4 + 4 + k))
    return Geo(v, f)
def run(length, prof):
    """Moulding along x against a wall facing +z. prof: (out, up) from the bottom to the top."""
    v = [(s * length / 2, y, z) for z, y in prof for s in (-1, 1)]
    return Geo(v, [(2 * i, 2 * i + 1, 2 * i + 3, 2 * i + 2) for i in range(len(prof) - 1)])
def splat(r, h, seed, wob=.16, seg=28):
    g = lathe([(r, 0), (r * .97, h * .55), (r * .8, h), (0, h * 1.02)], seg); rng = np.random.default_rng(seed); ph = rng.uniform(0, 6, 4)
    a = np.arctan2(g.v[:, 2], g.v[:, 0]); k = 1 + wob * (.5 * np.sin(2 * a + ph[0]) + .35 * np.sin(3 * a + ph[1]) + .25 * np.sin(5 * a + ph[2])); g.v[:, 0] *= k; g.v[:, 2] *= k; return g
def leaf(l, w, bend, cup=.25):
    def fn(x, y, z):
        t = y / l; k = math.sin(min(1, t * 1.02) ** .75 * PI) ** .8 * w / 2 + .03; u = x * 2; a = bend * t
        return (u * k, l * (math.sin(a) / bend if bend else t), l * (1 - math.cos(a)) / bend + abs(u) * k * cup)
    g = sheet(1, l, 2, 4, fn); g.uv = g.uv * (w, l); back = Geo(g.v - (0, 0, .04), [x[::-1] for x in g.f], np.array([g.uv[i * 4 + 3 - j] for i in range(len(g.f)) for j in range(4)])); return join(g, back)
def petal(l, w): return join(*(Geo(p, [f], np.array([(0, 0), (w, l / 2), (0, l), (-w, l / 2)], float)) for p in [[(0, 0, 0), (w / 2, l * .6, .5), (0, l, .3), (-w / 2, l * .6, .5)]] for f in ((0, 1, 2, 3), (3, 2, 1, 0))))
def grad(g, fn): return np.array([fn(*p) for p in g.v])
def mix(a, b, t): t = min(1, max(0, t)); return lin(a) * (1 - t) + lin(b) * t


# ---------------------------------------------------------------- table
def table(rng):
    A = lambda m, g, t='#ffffff', w=.8: geo.add('props', m, g, t, w)
    A('oak', box(TX * 2 - 24.4, 4, TZ * 2, .35).at(0, -4), '#ffffff', 2)
    for s in (-1, 1): A('oak', box(12.1, 4, TZ * 2 + .4, .45).at(s * (TX - 6.05), -4), '#f3e6d6', 2)
    for s in (-1, 1): A('oak', box(TX * 2 - 26, 9, 2.4, 0).at(0, -13, s * (TZ - 11)), '#e6d2b8', .3); A('oak', box(2.4, 9, TZ * 2 - 28, 0).at(s * (TX - 13), -13, 0), '#e6d2b8', .3)
    leg = [(2.6, 0), (3.2, 3), (2.6, 5), (4.4, 46), (3.4, 63), (4.8, 66), (3.6, 68), (4.6, 72)]
    for x in (-1, 1):
        for z in (-1, 1): A('oak', lathe(leg, 10).at(x * (TX - 13), FLOOR, z * (TZ - 11)), '#e6d2b8', .3); A('oak', box(9, 16, 9, .3, 1).at(x * (TX - 13), -20, z * (TZ - 11)), '#e6d2b8', .3)


def breakfast(rng):
    P = lambda m, g, t='#ffffff', w=1.0: geo.add('props', m, g, t, w)
    def plate(x, z, s, glaze, rim, mat, k=1.):
        P('fabric', lathe([(0, 0), (11 * k, 0), (11.2 * k, .08), (11 * k, .17), (0, .17)], 40).at(x, 0, z), mat)
        P('gloss', lathe([(0, .18), (4.8, .18), (5.1, .3), (8.4, 1.32), (8.62, 1.42), (8.6, 1.54), (8.35, 1.56), (5.6, .74), (5, .6), (0, .58)], 40).at(x, 0, z, s=s), glaze)
        P('gloss', lathe([(8.02, 1.475), (7.5, 1.315)], 40).at(x, .02, z, s=s), rim)
    # Toast, egg and tomatoes
    plate(-76, -25, 1, '#f4f1ea', '#2f5d8a', '#7d8f84')
    bread = [(-4, -3.8), (4, -3.8), (4.1, 2), (4.7, 3), (4.4, 4.4), (2.8, 5), (0, 4.8), (-2.8, 5), (-4.4, 4.4), (-4.7, 3), (-4.1, 2)]
    for x, z, y, ry, rx in ((-78.6, -26, .62, .5, 0), (-77.4, -23.6, 1.2, .95, .13)):
        g = join(slab(bread, 1.15, .22)).at(0, .575, 0, rx=-PI / 2); f = slab([(a * .9, b * .9) for a, b in bread], .1, 0).at(0, 1.13, 0, rx=-PI / 2)
        P('peel', g.at(x, y, z, ry=ry, rx=rx, s=.72), '#a8683a'); P('peel', f.at(x, y, z, ry=ry, rx=rx, s=.72), '#e9c48c')
    P('gloss', splat(3.2, .42, 4).at(-72.4, .62, -24), '#fbf6ea'); P('gloss', lathe([(1.35, 0), (1.25, .45), (.8, .8), (0, .95)], 20).at(-72.1, .95, -23.7), '#ee9a18')
    for x, z in ((-74.2, -29.6), (-71.9, -29), (-73, -27.9)): P('gloss', ball(1.02, 13, 8).at(x, .6, z), '#c32a1c'); P('matte', slab([(0, .7), (.14, .14), (.7, 0), (.14, -.14), (0, -.7), (-.14, -.14), (-.7, 0), (-.14, .14)], .06, 0).at(x, 2.66, z, rx=-PI / 2), '#4f7a35')
    # Pancakes with butter and syrup
    plate(30, 69.6, .95, '#eef0ee', '#b4532f', '#c7a35c', .8)
    for i in range(3):
        g = splat(4.5 - i * .12, 1, 8 + i, .06); g = lathe([(4.1, 0), (4.6, .3), (4.62, .6), (4.2, .92), (0, 1)], 30)
        P('peel', g.at(30 + rng.uniform(-.4, .4), .58 + i * .98, 69.6 + rng.uniform(-.4, .4)), grad(g, lambda x, y, z: mix('#edc88a', '#b9702f', (y - .55) * 3) if math.hypot(x, z) > 4.3 else mix('#b9702f', '#c98341', math.hypot(x, z) / 5)))
    P('gloss', splat(3, .16, 21, .5, 36).at(30, 3.5, 69.6), '#6d2c0a'); P('gloss', box(1.7, .7, 1.5, .18).at(30.3, 3.62, 69.4, ry=.5, rz=.06), '#f3dc85')
    for a in (.3, 1.0, 2.2, 2.9, 4.1, 5.0): P('gloss', ball(.52, 9, 6).at(30 + math.cos(a) * 5.7, .72, 69.6 + math.sin(a) * 5.7), '#2c3560')
    # Napkin with cutlery
    fork = [(-.45, 0), (.45, 0), (.6, 1.5), (.28, 7), (.3, 11), (.95, 12.4), (1, 17), (.72, 17), (.66, 13.6), (.42, 13.6), (.36, 17), (.1, 17), (.07, 13.6), (-.07, 13.6), (-.1, 17), (-.36, 17), (-.42, 13.6), (-.66, 13.6), (-.72, 17), (-1, 17), (-.95, 12.4), (-.3, 11), (-.28, 7), (-.6, 1.5)]
    knife = [(-.5, 0), (.5, 0), (.6, 1.4), (.45, 8), (.75, 9), (.85, 15), (.4, 18.4), (-.1, 19), (-.45, 18), (-.45, 9)]
    for x, z, r, c in ((-77, -44, PI / 2 + .07, '#e9e2d2'),):
        P('fabric', join(cushion(6.6, .32, 16.5, .02, 4, .15), cushion(6.2, .26, 16, .02, 4, .12).at(.25, .3, .15, ry=.03)).at(x, 0, z, ry=r), c)
        P('metal', slab(fork, .2, .05).at(-1.3, 0, 0, rx=-PI / 2).at(0, .68, 8).at(x, 0, z, ry=r), '#dfe1e4'); P('metal', slab(knife, .2, .05).at(1.5, 0, 0, rx=-PI / 2).at(0, .68, 8.6).at(x, 0, z, ry=r), '#dfe1e4')
    # Mug of cocoa and a spoon
    mug = lathe([(0, 0), (3.9, 0), (4.4, .4), (5, 2), (5.1, 9.6), (5.05, 10.8), (4.85, 11), (4.65, 10.8), (4.6, 9.2)], 48)
    P('gloss', mug.at(-8, 0, -41, ry=.6), grad(mug, lambda x, y, z: lin('#efe7d8') if y > 8.8 or y < .5 else lin('#2f7f86'))); P('gloss', lathe([(4.65, 9.2), (0, 9.25)], 48).at(-8, 0, -41), '#4a2413')
    P('gloss', tube([(4.7, 8.9, 0), (6.6, 9.1, 0), (8.1, 8.1, 0), (8.5, 6, 0), (7.9, 3.9, 0), (6.5, 2.8, 0), (4.7, 2.7, 0)], .72, 14).at(-8, 0, -41, ry=.6), '#2f7f86')
    for dx, dz in ((-1.6, .7), (.9, -1.5), (1.6, 1.4)): P('matte', cushion(1.5, 1.1, 1.5, .1, 3).at(-8 + dx, 8.8, -41 + dz, ry=dx), '#f7efe6')
    sp = lathe([(0, 0), (1.5, .28), (1.85, .62), (1.75, .62), (1.4, .4), (0, .14)], 20); sp.v[:, 0] *= 1.5
    P('metal', sp.at(-17, .08, -36, ry=-.35), '#dfe1e4'); a = math.cos(.35), math.sin(.35); P('metal', tube([(-17 - a[0] * s, y, -36 - a[1] * s) for s, y in ((2.4, .6), (4, 1), (8, .75), (13, .35), (14.5, .3))], [.22, .2, .24, .4, .3], 8), '#dfe1e4')
    # Cereal box, open, with loops spilled in front of it
    c = lambda g: g.at(-46, 0, -40, ry=.18); P('matte', c(box(13, 21.4, 4.6, .12, 1)), '#d9a321'); P('art_cereal', c(sheet(12.8, 21.2).at(0, .1, 2.33)), '#ffffff', 1.6); P('art_cereal', c(sheet(12.8, 21.2).at(0, .1, -2.33, ry=PI)), '#ffffff', .8)
    P('card', c(quad(12.9, 3.4).at(0, 21.3, 2.3, rx=.9)), '#e8dcc4'); P('card', c(quad(12.9, 3.4).at(0, 21.3, -2.3, ry=PI, rx=.75)), '#e8dcc4'); P('card', c(flip(quad(12.9, 3.4)).at(0, 21.3, 2.28, rx=.9)), '#cdbb95'); P('card', c(flip(quad(12.9, 3.4)).at(0, 21.3, -2.28, ry=PI, rx=.75)), '#cdbb95'); P('matte', c(quad(12.4, 4.2).at(0, 21.42, 2.1, rx=-PI / 2)), '#3a2c1c')
    ring = lathe([(.42, .32), (.55, .08), (.85, .08), (1.0, .32), (.85, .58), (.55, .58), (.42, .32)], 10)
    for i in range(10):
        a, r = rng.uniform(-.2, 2.9), 5 + abs(rng.normal(0, 4.5)); x, z = -46 + math.cos(a) * r * 1.2, -36.8 + math.sin(a) * r * .35
        P('peel', ring.at(x, .02, z, ry=a, rx=rng.uniform(-.08, .08)), ['#d9982f', '#c94f35', '#d9982f', '#7f9a3e', '#e0b04f'][i % 5], .6)
    # Milk carton
    m = lambda g: g.at(62, 0, -22.5, ry=-.3); P('satin', m(box(8, 14, 8, .14, 1)), '#f3f3ee')
    P('satin', m(slab([(-4, 0), (4, 0), (.12, 4), (-.12, 4)], 7.9, .08).at(0, 13.95, 0)), '#2f6fb0'); P('satin', m(box(.5, 1.9, 7.9, .08, 1).at(0, 17.8, 0)), '#f3f3ee')
    P('gloss', m(cyl(1.25, 1.2, 1.3, 18, .12).at(0, 0, 0).at(1.95, 15.6, 0, rz=-.8)), '#c8382c')
    for i in range(4): P('art_milk', m(sheet(7.8, 13.8).at(0, .1, 4.02).at(0, 0, 0, ry=i * PI / 2)), '#ffffff', 1.2)
    # Sauce bottles
    def bottle(x, z, body, cap, label, r):
        P('gloss', lathe([(0, 0), (2.7, 0), (3.05, .4), (3.1, 1.2), (2.85, 5), (3.05, 8.6), (2.6, 10.4), (1.5, 11.8), (1.4, 12.4)], 22).at(x, 0, z), body); P('gloss', lathe([(1.85, 0), (1.85, 1.4), (1.6, 1.7), (.7, 2.1), (.32, 3.9), (0, 4)], 14).at(x, 11.3, z), cap)
        P('matte', lathe([(3.1, 0), (2.93, 2.6), (3.09, 5)], 22).at(x, 2.6, z), label)
        P('satin', ball(1.5, 11, 4, .2).at(x + 2.95 * math.sin(r), 4.9, z + 2.95 * math.cos(r), rx=PI / 2 - .02, ry=r), body)
    bottle(-112, 64, '#a81d14', '#f1ede4', '#efe6d0', .9); bottle(-105, 67, '#dba11c', '#c33020', '#f4eddc', .5); bottle(113, -65, '#4d6b2c', '#22301c', '#e9e0c5', -.6)
    # Fruit
    g = ball(4.75, 24, 13, .96); dent = np.exp(-((g.v[:, 0] ** 2 + g.v[:, 2] ** 2) / 1.4)) * (g.v[:, 1] > 5); g.v[:, 1] -= dent * .5; P('peel', g.at(86, 0, 27, rz=.12), '#e8791a'); P('matte', cyl(.42, .3, .3, 8, .05).at(84.9, 8.55, 27), '#59692c')
    ap = lathe([(0, .75), (.8, .45), (1.7, 0), (2.8, .5), (3.9, 2.2), (4.55, 4.5), (4.6, 6), (4.1, 7.6), (3, 8.5), (1.9, 8.55), (.9, 7.9), (0, 7.2)], 24); ang = np.arctan2(ap.v[:, 2], ap.v[:, 0]); k = 1 + .025 * np.cos(ang * 5) * np.clip(1 - ap.v[:, 1] / 9, 0, 1); ap.v[:, 0] *= k; ap.v[:, 2] *= k
    P('gloss', ap.at(100, 0, 69, rz=.08), grad(ap, lambda x, y, z: mix('#a5180f', '#d79a3a', (.5 + .5 * math.sin(math.atan2(z, x) * 2 + .6)) ** 3 * .75 + (.5 if math.hypot(x, z) < 1.4 else 0)))); P('matte', tube([(100, 7.2, 69), (100.1, 8.6, 69.1), (100.6, 10, 69.4)], [.2, .16, .22], 6), '#5a3a1e'); P('satin', leaf(3, 1.5, .8).at(100.2, 8.9, 69.1, rx=1.1, ry=1), '#4f8a34')


def playthings(rng):
    P = lambda m, g, t='#ffffff', w=1.0: geo.add('props', m, g, t, w)
    # Toy dinosaur, one soft-moulded piece, facing +x
    parts = [((0, 12.4, 0), (4.6, 7, 4.2), .32), ((1.6, 9.8, 0), (4.4, 5.2, 4), .1), ((2.2, 18.2, 0), (2.9, 4.4, 2.6), -.28), ((4.4, 23, 0), (3.4, 2.8, 2.7), 0), ((7.6, 22.9, 0), (3.6, 1.75, 2.1), .04), ((7.2, 20.6, 0), (3.1, 1.0, 1.7), -.16)]
    parts += [((-5.2 - i * 2.6, 7.2 - 5.0 * (1 - .72 ** i), 0), (3.3 * .84 ** i, 2.9 * .82 ** i, 2.7 * .82 ** i), .35 - i * .03) for i in range(8)]
    for s in (-1, 1): parts += [((-.6, 7.6, s * 3.5), (3.5, 4.6, 2.4), .25), ((.2, 3.6, s * 3.9), (1.9, 3.4, 1.7), -.12), ((1.7, 1.15, s * 4), (3.2, 1.2, 1.9), 0), ((4.2, 14.8, s * 3.1), (2.1, .95, .9), -.6), ((5.7, 13.4, s * 3.1), (.9, 1.2, .75), .2), ((5.6, 24.7, s * 1.75), (1.0, .8, .75), 0)]
    d = blob(parts, .42, 5, 2700); v = d.v; d.v[:, 1] -= d.v[:, 1].min(); front = lambda x, y, z: (x - (-1.5 + .28 * (y - 9))) / 5
    def skin(x, y, z):
        belly = front(x, y, z) if 5 < y < 20 and abs(z) < 3.1 else (0 if y > 5 else -1); base = lin('#4f8f43') * (1.12 - .35 * min(1, max(0, (-x + y * .2) / 14)))
        if y > 20 and y < 21.7: belly = .5
        st = .5 + .5 * math.sin(x * 1.25 + y * .55 + math.sin(z * .7)); base = base * (1 - .32 * (st > .8) * (x < 1 and abs(z) < 4.5 and y > 5)); return base * (1 - max(0, min(1, belly))) + lin('#d9c98a') * max(0, min(1, belly))
    D = lambda m, g, t, w=1.0: P(m, g.at(22, 0, -28, ry=-.35), t, w); D('gloss', d, grad(d, skin), 1.2)
    for s in (-1, 1):
        D('gloss', ball(.62, 14, 10).at(6.2, 23.95, s * 2.05), '#e8b526', .6); D('gloss', ball(.34, 10, 8).at(6.62, 24.18, s * 2.38), '#0d0d0f', .5); D('gloss', ball(.2, 8, 6).at(10.7, 23.2, s * .8), '#23331f', .4)
        for i in range(5): D('gloss', lathe([(.3, 0), (0, -.95)][::-1], 7).at(10.3 - i * 1.0, 22.0 - i * .05, s * (1.0 + i * .24)), '#f4efdf', .4)
        for t in (-1.1, 0, 1.1): D('gloss', lathe([(.42, 0), (.3, .7), (0, 1.3)], 8).at(4.5, .55, s * 4 + t, rz=-PI / 2 - .2), '#efe6cc', .4)
        for t in (-.3, .35): D('gloss', lathe([(.24, 0), (0, .9)], 7).at(5.9, 12.5, s * 3.1 + t, rz=PI + .3), '#efe6cc', .4)
    for x, y, r, a in ((2.4, 25.4, .7, .2), (.3, 22.6, 1, .8), (-1.9, 19.4, 1.35, 1.0), (-4.2, 15.6, 1.6, 1.05), (-6.2, 11.4, 1.45, .8), (-9, 8, 1.15, .45), (-12.3, 6, .9, .3), (-15.6, 4.6, .65, .2)):
        D('gloss', slab([(-1.0 * r, -.6), (1.0 * r, -.6), (.5 * r, .9 * r), (-.25 * r, 2.0 * r), (-.75 * r, .8 * r)], .55 * r, .12).at(x, y, 0, rz=a), '#c96a2b', .6)
    # Crayons
    for x, z, r, c in ((-43, 12, 1.25, '#c93a6b'), (-67, 62.5, 1.3, '#3f8d4b'), (37, -14, 1.2, '#2f8fc0'), (6, 16, 1.35, '#e6b02a'), (102, 42.5, 1.45, '#c53326'), (-28, -37, 1.35, '#2f8fc0')):
        g = lathe([(0, 0), (.6, 0), (.72, .12), (.72, 7.4), (.55, 7.6), (.2, 9.1), (.1, 9.2), (0, 9.2)], 11); w = lathe([(.76, 0), (.76, 5.2)], 11); T = lambda k: k.at(0, 0, 0, rx=PI / 2).at(x, .75, z, ry=r)
        P('satin', T(g), c); P('matte', T(w.at(0, 1, 0)), '#efe8d8'); P('matte', T(lathe([(.775, 0), (.775, .5)], 11).at(0, 1.5, 0)), c, .5); P('matte', T(lathe([(.775, 0), (.775, .5)], 11).at(0, 5.2, 0)), c, .5)
    # Alphabet blocks at the collider spots
    for j, (x, z, r, h) in enumerate([(-112, -62, .3, 2), (-101, -70, -.2, 1), (113, 31, .2, 2), (73.5, 28.4, .5, 1), (-10, 41, .3, 1), (24, 41, -.3, 1), (-112, 14, .1, 2)]):
        for i in range(h):
            q = lambda g: g.at(x + i * .3, i * 6, z - i * .2, ry=r + i * .42); c = KID[(j * 2 + i * 3) % 6]; P('oak', q(box(6, 6, 6, .3, 1)), '#f6e6cb')
            for k in range(4): P('art_block', q(sheet(5.1, 5.1).at(0, .45, 3.015).at(0, 0, 0, ry=k * PI / 2)), KID[(j * 2 + i * 3 + k) % 6])
            P('art_block', q(sheet(5.1, 5.1).at(0, -2.55, 0).at(0, 6.015, 0, rx=-PI / 2)), c)
    # Drawings lying about
    for m, w, h, x, z, r in (('art_drawing1', 21, 15, 9, -45, .17), ('art_drawing2', 15.6, 11, -45, 68.6, .04), ('art_drawing1', 13, 9.3, 28.5, 16.6, -3.06)):
        g = sheet(w, h, 6, 4, lambda a, b, c: (a, b, .03 + .3 * max(0, (abs(a / w) * 2 + abs(b / h - .5) * 2 - 1.55)) ** 1.6)).at(0, -h / 2, 0).at(x, .02, z, rx=-PI / 2, ry=r); P(m, g, '#ffffff', 1.4)
    # Wooden pull-along ball and marbles in the quiet corner by the milk
    for x, z, r, c in ((60.5, -43, .8, '#2b6c9e'), (62.6, -41.2, .8, '#b23a2c'), (58.4, -40.6, .7, '#d9a42c')): P('gloss', ball(r, 11, 7).at(x, 0, z), c, .6)


# ---------------------------------------------------------------- room
# The same shapes with fewer sides, for everything beyond the table
FAR = (lambda w, h, d, r=.3, seg=2: box(w, h, d, r if r >= .8 else 0, 1), lambda p, seg=32: lathe(p, max(10, int(seg * .6))), lambda a, b, h, seg=24, e=.15: cyl(a, b, h, max(10, int(seg * .6)), e), lambda r, seg=24, rings=14, sy=1.: ball(r, max(10, int(seg * .6)), max(5, int(rings * .6)), sy),
       lambda p, r, seg=8, closed=False: tube(p, r, max(5, int(seg * .65)), closed), lambda w, h, d, puff=1.5, n=8, r=None: cushion(w, h, d, puff, min(4, n), r))


def shell(L):
    box, lathe, cyl, ball, tube, cushion = FAR
    R = lambda m, g, t='#ffffff', w=1.0: geo.add('room', m, g, t, w)
    SIDES = {'n': (0, 0, -RZ, 0), 's': (0, 0, RZ, PI), 'w': (-RX, 0, 0, PI / 2), 'e': (RX, 0, 0, -PI / 2)}
    def on(side, g, u=0, y=0, out=0, **k): x, _, z, r = SIDES[side]; return g.at(u, y, out, **k).at(x, 0, z, ry=r)
    R('floor', quad(RX * 2, RZ * 2).at(0, 0, 0, rx=-PI / 2).at(0, FLOOR, RZ), '#ffffff', 1); R('plaster', quad(RX * 2, RZ * 2).at(0, 0, 0, rx=PI / 2).at(0, CEIL, -RZ), '#f3f1ec', .35)
    for sd, w in (('n', 460), ('s', 460), ('w', 360)):
        R('plaster', on(sd, quad(w, CEIL - DADO), 0, DADO), WALL); R('satin', on(sd, quad(w, DADO - FLOOR), 0, FLOOR), WHITE)
    # window wall, pieced around the openings (local u is world z here)
    wins = sorted((w['z0'], w['z1']) for w in L['windows']); y0, y1 = L['windows'][0]['y0'], L['windows'][0]['y1']; edges = [-RZ, *[e for w in wins for e in w], RZ]
    R('satin', on('e', quad(RZ * 2, DADO - FLOOR), 0, FLOOR), WHITE); R('plaster', on('e', quad(RZ * 2, y0 - DADO), 0, DADO), WALL); R('plaster', on('e', quad(RZ * 2, CEIL - y1), 0, y1), WALL)
    for a, b in zip(edges[::2], edges[1::2]): R('plaster', on('e', quad(b - a, y1 - y0), (a + b) / 2, y0), WALL)
    for a, b in wins:
        w, h, u = b - a, y1 - y0, (a + b) / 2; W = lambda m, g, t=WHITE, k=1.0: R(m, on('e', g, u, 0), t, k)
        W('satin', frame(w, h, [(0, 0), (0, -14)][::1]).at(0, (y0 + y1) / 2, 0)); W('satin', frame(w + 19, h + 19, [(0, 0), (0, 1.6), (.8, 2.4), (6.6, 2.4), (7.6, 1.5), (9.5, 1.3), (9.5, 0)]).at(0, (y0 + y1) / 2, 0))
        W('satin', frame(w, h, [(0, 0), (0, 3), (5, 3), (5.8, 2.2), (5.8, 0)]).at(0, (y0 + y1) / 2, -11)); W('satin', box(5, h - 10, 3.4, .5, 1).at(0, y0 + 5, -10))
        for k in (1, 2): W('satin', box(w - 10, 2.4, 2.6, .4, 1).at(0, y0 + h * k / 3 - 1.2, -10))
        W('satin', box(w + 24, 3, 19, .9, 1).at(0, y0 - 3, 1.5)); W('satin', box(w + 17, 6, 2, .5, 1).at(0, y0 - 9, 1)); W('metal', box(1.4, 6, 1.6, .4, 1).at(4.4, y0 + 50, -7.4), '#c9a765')
    for k in (-1, 0, 1): R('sky', on('e', Geo([(-240, 0, 0), (240, 0, 0), (240, 380, 0), (-240, 380, 0)], [(0, 1, 2, 3)], np.array([(a if k == 0 else 1 - a, b) for a, b in ((0, 0), (1, 0), (1, 1), (0, 1))], float)), 5 + 480 * k, -130, -150), '#ffffff', .1)  # mirrored at both ends: from the trolley one looks along the wall
    R('metal', on('e', tube([(-118, 0, 0), (128, 0, 0)], 1.3, 10), 0, 124.5, 9), '#8d6b3e')
    for u in (-120, 130): R('metal', on('e', ball(2.8, 14, 10), u, 121.7, 9), '#8d6b3e')
    for u in (-116, 5, 126): R('metal', on('e', box(1.6, 2, 9, .3, 1), u, 122.4, 4.5), '#8d6b3e')
    for i, (u, w, n) in enumerate(((-100, 25, 6), (5, 26, 6), (110, 25, 6))): R('linen', on('e', curtain(w, 212, n, 3.0, i + 2), u, -89, 9), '#f2ece0', .8)
    # wainscot panels, rails, skirting and crown
    for sd, w in (('n', 460), ('s', 460), ('w', 360), ('e', 360)):
        R('satin', on(sd, run(w, [(1.8, 0), (1.8, 10), (1.2, 11), (.8, 12.6), (0, 12.8)]), 0, FLOOR), WHITE); R('satin', on(sd, run(w, [(0, 0), (1, .5), (1.4, 2), (3, 3), (3.4, 4), (3, 5), (0, 5.2)]), 0, DADO - 3), WHITE); R('satin', on(sd, run(w, [(0, -11), (1.2, -10.6), (1.6, -8.6), (3, -7), (6, -3.4), (7.6, -2.6), (8, 0)]), 0, CEIL), '#f3f1ec', .6)
        n = round(w / 62)
        for i in range(n):
            u = (i + .5) * w / n - w / 2
            if sd in 'sw' or sd == 'n' and abs(u + 130) < 62: continue  # the others are hidden by furniture
            R('satin', on(sd, frame(w / n - 12, 48, [(0, 0), (.3, 1), (1.4, 1.2), (2.9, 0)]), u, -47), WHITE)
    return on, R


def books(R, place, x0, x1, y, rng, hmin=15, hmax=24, depth=15, r=0):
    """A run of upright books along local x; the last few lean."""
    box = FAR[0]
    x = x0
    while x < x1 - 3:
        w = rng.uniform(1.6, 4.6); h = rng.uniform(hmin, hmax); d = depth * rng.uniform(.75, 1); R('matte', place(box(w - .12, h, d, r, 1).at(x + w / 2, y, d / 2 - depth / 2 + rng.uniform(0, 1.2))), BOOK[rng.integers(12)], .6)
        if h > 18 and r and rng.random() < .5: R('matte', place(box(w - .1, 1.4, .1, 0).at(x + w / 2, y + h * .7, d - depth / 2 + rng.uniform(0, .02) + .6)), '#d9c48c', .3)
        x += w
    h = hmax * .85; R('matte', place(box(2.6, h, depth * .8, r, 1).at(x + 4.6, y + .3, 0, rz=.2)), BOOK[rng.integers(12)], .6)


def furniture(on, R, rng):
    box, lathe, cyl, ball, tube, cushion = FAR
    def chair(x, z, ry, pad):
        C = lambda m, g, t='#ffffff', w=.8: R(m, g.at(x, 0, z, ry=ry), t, w); T = '#ffffff'
        C('walnut', box(45, 3.2, 41, 1.1).at(0, -46), T); C('fabric', cushion(40, 4, 36, 1.0, 3).at(0, -43.4, -1), pad)
        for s in (-1, 1):
            C('walnut', tube([(s * 19.5, FLOOR, -17.5), (s * 19, -70, -17), (s * 18.5, -45, -16)], [1.4, 1.9, 2.2], 10), T)
            C('walnut', tube([(s * 20, FLOOR, 21.5), (s * 19.5, -66, 19), (s * 19.5, -45, 18), (s * 19.5, -18, 19.5), (s * 19, 13.5, 24)], [1.5, 2, 2.3, 2, 1.5], 10), T)
            C('walnut', tube([(s * 19, -70, -16.5), (s * 19.5, -68, 18.5)], 1.1, 8), T, .4)
        C('walnut', tube([(-19, -69, 1), (19, -69, 1)], 1.1, 8), T, .4)
        rail = box(44, 8.5, 2.6, 1.0); rail.v[:, 2] += 3.2 * (1 - (rail.v[:, 0] / 22) ** 2); C('walnut', rail.at(0, 8, 22.4, rx=.14), T)
        for i in range(5): u = (i - 2) * 6.6; b = 3.0 * (1 - (u / 22) ** 2); C('walnut', tube([(u, -44, 17), (u, -20, 18.6 + b * .7), (u, 9.5, 23.6 + b)], [.8, 1.1, .8], 7), T, .6)
    for x, z, ry, c in ((-60, 112, .05, '#6f8791'), (61, 115, -.09, '#b98a45'), (-58, -111, PI + .04, '#6f8791'), (60, -113, PI - .06, '#6f8791'), (-160, -8, -PI / 2 - .22, '#6f8791')): chair(x, z, ry, c)
    R('wool', box(316, 1.2, 232, .5, 1).at(4, FLOOR, 2, ry=.012), '#96503f', .7)
    for a, c in ((8, '#e2d3b4'), (17, '#2f4a5c'), (21, '#e2d3b4')): R('wool', frame(316 - 2 * a, 232 - 2 * a, [(0, 0), (0, .1 + a * .004), (3.4, .1 + a * .004), (3.4, 0)]).at(0, 0, 0, rx=-PI / 2).at(4, FLOOR + 1.2, 2, ry=.012), c, .7)
    # Pendant over the table
    R('rubber', tube([(0, 76, 0), (0, CEIL, 0)], .35, 6), '#20201f', .3); R('metal', cyl(6.5, 5.5, 3, 24, .6).at(0, CEIL - 3), '#b98f4e', .5)
    R('gloss', lathe([(23, 0), (23.2, .3), (22.9, .9), (22, 4), (20.2, 7.3), (17.4, 10.4), (13.6, 13), (9, 15), (5, 16.2), (3.4, 17.2), (3, 19), (3, 21), (0, 21.4)], 44).at(0, 58), '#2c564b'); R('gloss', flip(lathe([(23, 0), (22.6, .9), (21.7, 4), (19.9, 7), (17.1, 10), (13.2, 12.6), (8, 14.6), (0, 15.6)], 44)).at(0, 58), '#f6eedc')
    R('metal', cyl(3.4, 3.2, 3, 20, .5).at(0, 78.6), '#b98f4e', .4); R('glow', ball(4.6, 20, 14).at(0, 57.4), '#ffffff', .3); R('metal', cyl(2, 2.2, 5, 14).at(0, 66), '#b98f4e', .3)

    # North wall: door, sideboard, art, bunting
    N = lambda m, g, u=0, y=0, out=0, t='#ffffff', w=1.0, **k: R(m, on('n', g, u, y, out, **k), t, w); d = -130
    N('satin', box(88, 206, 3, .3, 1), d, FLOOR, 1.2, '#e9e3d6'); N('satin', frame(106, 215, [(0, 0), (0, 2.2), (1, 3.4), (7, 3.4), (8, 2.4), (9.5, 2.2), (9.5, 0)]), d, FLOOR + 106.5, 1, WHITE)
    for u in (-21, 21):
        for y, h in ((48, 62), (128, 78), (187, 22)): N('satin', frame(33, h, [(0, 0), (.4, .7), (1.6, .8), (2.4, -.4), (4.2, -.2), (4.6, .3), (4.6, .2)]), d + u, FLOOR + y, 2.75, '#e4ddce')
    N('metal', lathe([(0, 0), (3, 0), (3, .5), (1, .9), (1, 3.4), (2.4, 4.2), (3, 5.8), (2.4, 7.4), (0, 8)], 20), d + 37, FLOOR + 98, 2.7, '#b98f4e', .6, rx=PI / 2)
    sb = 52; top = FLOOR + 80
    N('walnut', box(164, 3.4, 46, .5), sb, top - 3.4, 24, '#ffffff', 1.4); N('walnut', box(158, 58, 42, .4, 1), sb, top - 61.4, 22.5)
    for i in range(3):
        N('walnut', box(50.6, 13, 1.8, .4, 1), sb + (i - 1) * 52, top - 18, 44, '#f0e2d2'); N('walnut', box(50.6, 40, 1.8, .4, 1), sb + (i - 1) * 52, top - 59.5, 44, '#f0e2d2'); N('metal', tube([(-5, 0, 0), (-5, 0, 2), (5, 0, 2), (5, 0, 0)], .5, 7), sb + (i - 1) * 52, top - 11.5, 45.2, '#b98f4e', .5); N('metal', ball(1.3, 12, 8), sb + (i - 1) * 52 + (19 if i < 2 else -19), top - 36, 46.2, '#b98f4e', .5)
    for u in (-72, 72):
        for o in (6, 38): N('walnut', cyl(1.6, 2.6, 18.6, 12), sb + u, FLOOR, o, '#ffffff', .5)
    # on the sideboard: lamp, books, bowl of fruit, photo frames, flowers
    N('gloss', lathe([(0, 0), (6, 0), (6.4, 1), (9, 8), (9.4, 13), (6.6, 20), (2.6, 24), (2.4, 27), (0, 27)], 28), sb - 60, top, 22, '#53747c'); N('linen', lathe([(16.5, 0), (11.5, 21)], 32), sb - 60, top + 27, 22, '#f3e6cc'); N('linen', flip(lathe([(16.3, 0), (11.3, 21)], 32)), sb - 60, top + 27, 22, '#f3e6cc', .5); N('glow', ball(3.4, 14, 10), sb - 60, top + 33, 22, '#ffffff', .3)
    y = top
    for i, (w, h, dd) in enumerate(((25, 3.2, 18), (23, 2.4, 17), (21, 3.6, 15), (18, 2, 13))): N('matte', box(w, h, dd, .2, 1), sb - 28 + i * .6, y, 22, BOOK[(i * 5 + 1) % 12], .7, ry=.12 - i * .13); N('matte', box(w - .8, h - .7, dd - .5, 0), sb - 27.4 + i * .6, y + .35, 22, '#efe7d4', .4, ry=.12 - i * .13); y += h
    N('gloss', lathe([(0, 0), (5, 0), (5.2, 1), (10, 4), (15, 9), (15.4, 9.6), (14.7, 9.5), (9.5, 4.8), (0, 2)], 36), sb + 18, top, 24, '#e6ded0')
    for a, r, yy, c, m in ((0, 7, 4.4, '#e07a1c', 'peel'), (1.3, 7.6, 4.6, '#b3231a', 'gloss'), (2.6, 7, 4.4, '#7f9a35', 'gloss'), (3.9, 7.4, 4.6, '#e07a1c', 'peel'), (5.1, 7.2, 4.5, '#d8b02e', 'peel'), (.6, .6, 9.6, '#b3231a', 'gloss')): N(m, ball(4.2, 14, 8, .95), sb + 18 + math.cos(a) * r, top + yy, 24 + math.sin(a) * r, c, .6)
    for u, w, h, r, a in ((38, 13, 17, .25, 1), (54, 17, 13, -.2, 2)): pic = lambda m, g, t, k=1: N(m, g.at(0, h / 2 + .2, 0), sb + u, top, 16, t, k, ry=r, rx=-.16); pic('walnut', frame(w, h, [(0, -.8), (0, .8), (1.6, .8), (1.8, .2)]), '#ffffff'); pic(f'art_drawing{a}', sheet(w - 3.2, h - 3.2).at(0, -(h - 3.2) / 2, .15), '#ffffff')
    flowers(lambda m, g, t='#ffffff', w=.7: N(m, g, sb + 71, top, 24, t, w), rng)
    def framed(side, art, u, y, w, h, c, tilt=0):
        q = lambda m, g, t='#ffffff', k=1.0: R(m, on(side, g, u, y, 0, rz=tilt), t, k); q('oak' if c is None else 'satin', frame(w + 9, h + 9, [(0, 0), (0, 2.6), (.4, 3), (2.2, 3), (2.6, 2.4), (2.6, .9)]), c or '#e8cda3'); q('matte', quad(w + 4.4, h + 4.4).at(0, -(h + 4.4) / 2, .8), '#f5f1e8'); q(art, sheet(w, h).at(0, -h / 2, .95))
    framed('n', 'art_poster1', 28, 52, 44, 62, None, .004); framed('n', 'art_poster3', 84, 50, 40, 56, '#26282c', -.008)
    framed('n', 'art_drawing2', 182, 40, 34, 24, '#e9a92a', .02)
    x = np.linspace(-222, 0, 60); sag = lambda q: 118 - 15 * (1 - ((q + 111) / 111) ** 2); N('matte', tube([(a, sag(a), 0) for a in x[::4]], .25, 5), 0, 0, 4, '#e8dfca', .2)
    for i in range(15): u = -210 + i * 14.4; N('fabric', Geo([(-5.2, 0, 0), (0, -13, .6), (5.2, 0, 0)], [(0, 1, 2)]), u, sag(u), 4.4, KID[i % 6], .8, rz=(u + 111) / 111 * .13)
    # West wall: long shelves with books and toys over a toy bench
    Wst = lambda m, g, u=0, y=0, out=0, t='#ffffff', w=.9, **k: R(m, on('w', g, u, y, out, **k), t, w); place = lambda u, y: (lambda g: on('w', g, u, y, 11.5))
    for y, u in ((18, 8), (58, -14)):
        Wst('oak', box(150, 3, 23, .4, 1), u, y, 11.6, '#e6d2b4')
        for s in (-52, 52): Wst('metal', slab([(0, 0), (0, -13), (1.2, -13), (17, -1), (17, 0)], 1.2, 0), u + s, y, 0, '#33363a', .3, ry=-PI / 2)
    Wq = lambda m, g, t='#ffffff', w=.6: R(m, g, t, w)
    books(Wq, place(8, 21), -72, -28, 0, rng, 16, 27, 17, .15); books(Wq, place(-14, 61), 20, 66, 0, rng, 16, 28, 17, .15); books(Wq, place(8, 21), 44, 66, 0, rng, 14, 20, 15, .15)
    toy_shelf(Wst, rng)
    Wst('satin', box(130, 38, 40, .8), 6, FLOOR, 21, '#dfe3dc'); Wst('fabric', cushion(128, 9, 40, 1.4, 7), 6, FLOOR + 37.5, 21, '#3f6272')
    for i, (u, c, r) in enumerate(((-40, '#d99a3a', .15), (-14, '#c8d3cf', -.12), (52, '#b5533e', -.2))): Wst('fabric', cushion(38, 38, 12, 3.2, 7), u, FLOOR + 45, 13, c, .9, rz=r * .5, rx=-.3)
    for i in (-1, 1): Wst('satin', frame(56, 27, [(0, 0), (.4, .8), (1.6, .9), (2.4, .1)]), 6 + i * 31, FLOOR + 20, 41, '#d5dad2')
    framed('w', 'art_poster2', 118, 50, 48, 68, '#26282c', -.005)
    # South wall: bookcase, posters, plant by the window
    S = lambda m, g, u=0, y=0, out=0, t='#ffffff', w=.9, **k: R(m, on('s', g, u, y, out, **k), t, w); u0 = 158
    for s in (-1, 1): S('walnut', box(2.6, 196, 32, .3, 1), u0 + s * 52, FLOOR, 16.5)
    for i in range(6): S('walnut', box(102, 2.4, 31, .2, 1), u0, FLOOR + 6 + i * 37, 16.5)
    S('walnut', box(108, 3.4, 34, .5, 1), u0, FLOOR + 194, 17); S('walnut', quad(102, 190), u0, FLOOR + 3, 1.2, '#b59a84', .5); S('walnut', box(102, 6, 2, 0), u0, FLOOR, 30)
    for i in range(5):
        pl = (lambda yy: (lambda g: on('s', g, u0, yy, 17)))(FLOOR + 8.4 + i * 37); a, b = [(-48, 10), (-20, 42), (-48, 40), (-48, -4), (4, 42)][i]; books(Wq, pl, a, b, 0, rng, 17, 30, 20)
    for i, u, g, c, m in ((0, 30, cushion(26, 20, 24, 1.5, 5), '#b99a6c', 'wool'), (1, -36, ball(9, 20, 14), '#c8452f', 'gloss'), (3, 24, lathe([(0, 0), (6, 0), (8, 5), (9, 13), (6, 20), (3.4, 23), (4.4, 26), (3.6, 26), (0, 22)], 24), '#cfd6cf', 'gloss'), (4, -28, box(24, 12, 18, .5), '#5b7f8c', 'satin')): S(m, g, u0 + u, FLOOR + 8.4 + i * 37, 17, c)
    framed('s', 'art_poster1', 18, 46, 46, 64, '#e8e2d4', .006); framed('s', 'art_poster2', -52, 40, 40, 56, None, -.007); framed('s', 'art_drawing1', 78, 24, 32, 23, '#3f9a5f', -.03)
    plant(R, 196, 146, rng)
    # beach ball and a few toys left on the floor
    b = ball(13, 26, 15); R('gloss', b.at(-150, FLOOR, 92, rz=.5, rx=.3), grad(b, lambda x, y, z: lin(['#d8432f', '#f1ece0', '#2f78b7', '#f1ece0', '#e9a92a', '#f1ece0'][int((math.atan2(z, x) + PI) / (2 * PI) * 5.999)])))


def flip(g):
    g.mapped(); uv, k = [], 0
    for f in g.f: uv += list(g.uv[k:k + len(f)][::-1]); k += len(f)
    return Geo(g.v, [f[::-1] for f in g.f], np.array(uv), g.col)


def flowers(P, rng):
    box, lathe, cyl, ball, tube, cushion = FAR
    P('gloss', lathe([(0, 0), (4, 0), (5.6, 4), (5.4, 10), (3, 16), (2.8, 18), (3.6, 20), (3.2, 20), (0, 15)], 24), '#c9d6d8')
    for i in range(6):
        a = i * 2.4 + rng.uniform(-.3, .3); r = rng.uniform(4, 11); h = rng.uniform(32, 46); e = (math.cos(a) * r, h, math.sin(a) * r); P('satin', tube([(0, 14, 0), (e[0] * .35, 24, e[2] * .35), e], .32, 5), '#5a7a3a', .3); c = ['#f0e6d6', '#e3a33a', '#d9705a'][i % 3]
        for k in range(7): b = k / 7 * 6.283; P('satin', petal(3.6, 2.3).at(e[0], h, e[2], rx=1.05, ry=b), c, .4)
        P('matte', lathe([(1.1, 0), (.8, .8), (0, 1.1)], 7).at(e[0], h - .1, e[2]), '#8a5a22', .3)
        P('satin', leaf(9, 3, 1.1).at(e[0] * .4, 23, e[2] * .4, rx=.7, ry=a + 1), '#54773a', .4)


def plant(R, x, z, rng, s=1.0):
    box, lathe, cyl, ball, tube, cushion = FAR
    A = lambda m, g, t='#ffffff', w=.8: R(m, g.at(x, FLOOR, z, s=s), t, w)
    A('gloss', lathe([(0, 0), (13, 0), (14, 1), (18.5, 30), (19.5, 31), (19.5, 34), (18.3, 34), (17.6, 31), (0, 30.5)], 32), '#d8cfc0'); A('matte', cyl(17.3, 17.3, 1.6, 20).at(0, 29.8), '#3a2a1f', .4)
    for i in range(15):
        a = i * 2.4 + rng.uniform(-.2, .2); h = 58 + i * 5.6 + rng.uniform(-6, 6); r = 36 - i * 1.05 + rng.uniform(-4, 4); cx, cz = math.cos(a), math.sin(a)
        e = (cx * r * .55, h, cz * r * .55); A('satin', tube([(cx * 3, 30, cz * 3), (cx * r * .22, 30 + (h - 30) * .6, cz * r * .22), e], [.8, .6, .4], 5), '#55702f', .3)
        l = rng.uniform(30, 40) * (1 - i * .012); A('satin', leaf(l, l * .52, 1.25, .18).at(*e, ry=PI / 2 - a, rx=.75 + rng.uniform(-.2, .25)), ['#3f6a35', '#4a7a3c', '#365e33', '#5a8844'][i % 4])


def toy_shelf(W, rng):
    box, lathe, cyl, ball, tube, cushion = FAR
    y1, y2, d = 21, 61, 11.5
    # robot, stacking rings, wooden train, globe, ball, tin
    W('gloss', box(9, 9, 6, .8), 0, y1 + 6, d, '#c5cbd0'); W('gloss', box(7, 6, 5.4, .8), 0, y1 + 16, d, '#c8452f'); 
    for s in (-1, 1): W('gloss', box(3, 6, 4.6, .5, 1), s * 2.6, y1, d, '#3b4148'); W('gloss', cyl(1, 1, 8, 12).at(0, 0, 0, rz=s * .3), s * 5.4, y1 + 6.4, d, '#e9a92a'); W('gloss', ball(.9, 12, 8), s * 1.7, y1 + 18.4, d + 2.8, '#f3e9c8', .5)
    W('metal', tube([(0, 0, 0), (0, 4, 0)], .25, 6), 0, y1 + 22, d, '#b9bec4', .3); W('gloss', ball(.7, 10, 6), 0, y1 + 25.6, d, '#e9a92a', .3)
    W('oak', cyl(5, 5, 1.4, 20), 22, y1, d); W('oak', cyl(.7, .7, 14, 10), 22, y1 + 1, d)
    for i in range(5): r = 4.8 - i * .62; W('gloss', lathe([(1, .1), (r, .1), (r + .7, 1.25), (r, 2.4), (1, 2.4)], 24), 22 + rng.uniform(-.2, .2), y1 + 1.4 + i * 2.4, d, KID[i])
    for i in range(3):
        u = -66 + i * 15; W('satin', box(12, 4, 7, .5, 1), u, y2 + 2.4, d, KID[(i + 2) % 6])
        for a in (-3.6, 3.6): W('satin', lathe([(2.1, 0), (2.1, 8.4), (0, 8.4)], 14).at(0, 0, -4.2, rx=PI / 2), u + a, y2 + 2.1, d, '#e2c493', .5)
        if i == 0: W('satin', box(5.5, 7, 6.4, .5, 1), u - 2.8, y2 + 6.2, d, '#d8432f'); W('satin', cyl(1.1, 1.5, 4.4, 12), u + 3, y2 + 6.3, d, '#2b2e33')
        else: 
            for a in (-2.4, 2.4): W('oak', cyl(1.8, 1.8, 11.4, 12).at(0, 0, 0, rz=PI / 2), u + 5.7, y2 + 8, d + a)
    W('walnut', cyl(6, 4.6, 2, 24), -8, y2, d); W('metal', tube([(0, 0, 0), (0, 3.4, 0)], .6, 8), -8, y2 + 2, d, '#b98f4e'); g = ball(8.4, 28, 18)
    f = lambda x, y, z: lin('#6d9a5a') if math.sin(x * .55 + 1.7 * math.sin(y * .33)) + math.sin(z * .5 + y * .4) + .5 * math.sin(x * 1.3 + z) > .55 else lin('#3a78a4'); W('gloss', g, -8, y2 + 4.6, d, grad(g, f), .9, rz=.4)
    W('metal', tube([(math.cos(a) * 9.4, math.sin(a) * 9.4, 0) for a in np.linspace(-1.2, 1.95, 12)], .35, 6), -8, y2 + 13, d, '#b98f4e', .4)


def build(L):
    rng = np.random.default_rng(7); rd = Road(L)
    track(L, rd)
    # What faces down gets little room in the light map, but the dashes at the top of the loop are in full view: without this they fall between two pixels and turn black.
    up = lambda g: float(np.cross(g.v[1] - g.v[0], g.v[2] - g.v[0])[1]); most = np.sign(np.median([up(c[2]) for c in geo.COLLECT if c[1] == 'dash']))
    geo.COLLECT[:] = [(*c[:4], 4, c[5]) if c[1] == 'dash' and up(c[2]) * most < 0 else c for c in geo.COLLECT]
    track_props(L, rd, rng); spills(L, rd, rng); springs(L, rd); kitchen_soft.build(L, rd, rng); kitchen_paper.build(L, rd, rng); dining_extras.build(L, rd, rng, FLOOR); table(rng); breakfast(rng); playthings(rng)
    on, R = shell(L); furniture(on, R, rng)
