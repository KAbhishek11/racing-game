"""Airmail: the street of the three houses on a clear fresh morning, out of doors. The street itself comes from town.py; here is only what this race adds: washing between the gardens, cherry trees in blossom, a hedge,
the letter box, Grandma's back kitchen with its smoking flue. Course and solids live in src/races/airmail.ts; keep positions in step."""
import math, numpy as np
import geo, town
from geo import Geo, box, lathe, cyl, ball, tube, slab, sheet, blob, join, lin
from room_balcony import rod, post, leaves, adder
from room_pool import flat, flip, grad, mix, cell

PI = math.pi
MATS, AMBIENT, AIR, SUN, SKYART = town.look('morning')
MATS = {**MATS, 'cloth': (None, 10, .95, 0, 0), 'timber': ('oak', 70, .75, 0, .7)}
ART = {'art_sheets': '#e8e6df', 'art_letter': '#f3ecdc', 'art_blossom': '#e8bcc8'}
PANO = (-190, 120, 90)
# As in airmail.ts
LINE, SW, SL, SHEETS, POSTS = 88, 34, 42, [(-492, 14), (-492, 88), (-418, 12), (-418, 86)], (-14, 116)
BOX, HEDGE, KITCHEN, FLUE = (90, 212, 12, 58), (-548, -120, 108, 20, 44), (-29, -178, 84, 56, 86), (-58, -203, 116)
CHERRIES = [(x, z, (31, 34, 32, 35)[i % 4], (112, 122, 116, 126)[i % 4]) for i, (x, z) in enumerate([(-566, 205), (-650, 204), (-734, 206), (-818, 204), (-606, 327), (-692, 326), (-776, 328), (-856, 326)])]
WHITE, CREAM, BLUE, RED, LEAD, BARK = '#f2efe6', '#efe3c8', '#4f7f9c', '#b8433a', '#8d949a', '#5b4538'
VIEWS = [((-812, 150, 150), (-560, 80, 40), 62), ((-590, 92, 66), (-420, 58, 48), 66), ((-160, 62, 110), (60, 40, 40), 62), ((60, 70, 330), (90, 40, 200), 50), ((150, 90, -330), (-20, 80, -170), 60), ((-520, 100, 252), (-760, 84, 262), 66)]


def lap_views(L, n=20):
    """What the player sees, evenly spaced round the lap, after the fixed views."""
    fr = L['frames']; out = []
    for i in range(n): f = fr[i * len(fr) // n]; p, t = np.array(f['p']), np.array(f['t']); out.append((tuple(p - t * 8 + (0, 2.1, 0)), tuple(p + t * 9 + (0, .95, 0)), 66))
    return out


def lamps(L): return town.lamps(L, 'morning')
def P(m, g, t='#ffffff', w=1.0): geo.add('garden', m, g, t, w)


def tiled(g, size=62, edge=.1):
    """Uvs for a seamless print whose picture runs `edge` over on every side: art does not repeat by itself, so every face takes the tile its middle lies in."""
    g.uv = None; g.mapped(); uv = np.asarray(g.uv) / size; n = 0
    for f in g.f: m = slice(n, n + len(f)); uv[m] -= np.floor(uv[m].mean(axis=0)); n += len(f)
    g.uv = np.clip((uv + edge) / (1 + 2 * edge), 0, 1); return g


def coursed(g):
    """Bricks lie flat on every wall: along the wall first, then up."""
    uv = []
    for f in g.f: p = g.v[list(f)]; k = np.ptp(p, axis=0); uv += [((q[2], q[1]) if k[0] < k[2] and k[0] < k[1] else (q[0], q[1] if k[1] > .5 else q[2])) for q in p]
    g.uv = np.array(uv); return g


def cherry(rng, x, z, r, h):
    """Trunk that forks low, and heads of blossom melted into a broad crown, darker inside and below; single sprays break up its outline."""
    A = adder(P, .5, x=x, z=z); lean = rng.uniform(-3, 3, 2); fork = h * .34
    A('timber', tube([(0, -1, 0), (lean[0] * .4, fork * .5, lean[1] * .4), (lean[0], fork, lean[1])], [3.6, 2.9, 2.7], 9), BARK)
    heads = []
    for k in range(6):
        a = k * PI / 3 + rng.uniform(-.3, .3); d = r * rng.uniform(.42, .62); top = h * rng.uniform(.6, .76); end = (math.cos(a) * d, top, math.sin(a) * d)
        A('timber', tube([(lean[0], fork - 3, lean[1]), (end[0] * .45, fork + (top - fork) * .5, end[2] * .45), end], [2.0, 1.4, .7], 6), BARK, .5); q = r * rng.uniform(.40, .5); heads.append((end, (q, q * .8, q), 0))
    heads += [((0, h * .8, 0), (r * .56, h * .17, r * .56), 0), ((0, h * .62, 0), (r * .62, h * .15, r * .62), 0)]
    g = blob(heads, r * .07, 2, 2200); mid = np.array([0, h * .66, 0]); out = (g.v - mid) / (np.linalg.norm(g.v - mid, axis=1, keepdims=True) + 1e-6); bump = sum(np.sin(g.v[:, a] * k + p + x) * np.sin(g.v[:, b] * k * 1.1 + z) for a, b, k, p in ((0, 1, .5, 0), (2, 1, .56, 1), (0, 2, .95, 2))) / 2; g.v = g.v + out * bump[:, None] * 2.4
    low, high = h * .40, h * .97; up = np.clip((g.v[:, 1] - low) / (high - low) * 1.2, 0, 1)[:, None]; tint = (lin('#d79aac') * (1 - up) + lin('#ffffff') * up) * (1 + .3 * np.minimum(bump, .3)[:, None]); A('art_blossom', tiled(g), np.clip(tint, 0, 1), .6)
    pts = g.v[rng.integers(0, len(g.v), 420)]; leaves(rng, 420, lambda i: (pts[i] + (x, 0, z) + (pts[i] - mid) * rng.uniform(-.01, .06), pts[i] - mid), 2.3, ['#ffdce4', '#fdeaee', '#f6c0ce', '#ffe3ea', '#f3b4c5', '#fdeaee'], 'garden', .06, .7, .9)
    for i in range(90):   # fallen petals below
        a, d = rng.uniform(0, 2 * PI), r * 1.25 * math.sqrt(rng.uniform(.02, 1)); s = rng.uniform(.7, 1.3); P('leaf', flat(s * 1.5, s).at(x + math.cos(a) * d, .75 + rng.uniform(0, .3), z + math.sin(a) * d, ry=rng.uniform(0, 6)), ['#ffd3de', '#ffe9ee', '#f3b7c7'][i % 3], .02)


def hedge(rng):
    """Clipped box with a rounded top, two balls at its ends, and a few shoots that got away since the last cut."""
    x, z0, z1, w, h = HEDGE; l = z1 - z0; n = 40; prof = [(-w / 2, 0), (-w / 2 + .3, h * .5), (-w / 2, h - 4), (-w / 2 + 3, h - .6), (0, h), (w / 2 - 3, h - .6), (w / 2, h - 4), (w / 2 - .3, h * .5), (w / 2, 0)]; v, f = [], []
    for i in range(n + 1): v += [(a + (rng.normal(0, .45) if 0 < b else 0), b + (rng.normal(0, .35) if b > h * .6 else 0), z0 + l * i / n) for a, b in prof]
    m = len(prof)
    for i in range(n): f += [(i * m + k, i * m + k + 1, (i + 1) * m + k + 1, (i + 1) * m + k) for k in range(m - 1)]
    f += [tuple(range(m)), tuple(n * m + k for k in range(m))[::-1]]; g = Geo(v, [q[::-1] for q in f]); P('leafage', g.at(x, 0, 0), np.clip(grad(g, lambda a, b, c: mix('#3d5c2c', '#8fb050', b / h)) * 1.4, 0, 1), .7)
    leaves(rng, 420, lambda i: ((x + rng.uniform(-1, 1) * w * .5, h + rng.uniform(-3, .8), rng.uniform(z0, z1)), (0, 1, 0)), 3.6, ['#7f9f4c', '#93b255', '#6a8a40'], 'garden', .04, .8, .5)


def washing(rng):
    """Two lines between timber posts, a tea towel at each end, the basket below. The sheets themselves are movers."""
    for x in sorted({s[0] for s in SHEETS}):
        for z in POSTS: P('timber', post(1.8, 1.5, LINE + 5).at(x, 0, z), '#aeb2aa', .5); P('timber', box(15, 2, 2.2, .3, 1).at(x, LINE - 1, z), '#aeb2aa', .2); P('metal', cyl(3.6, 3.6, .8, 12).at(x, .3, z), '#9aa0a4', .05)
        for dx in (-6, 0, 6): P('cloth', tube([(x + dx, LINE + .9 - (1.4 * math.sin(PI * t) if dx else 0), POSTS[0] + (POSTS[1] - POSTS[0]) * t) for t in np.linspace(0, 1, 11)], .24, 5), '#f4efe4', .05)
        for sx, z in SHEETS:
            if sx == x: [P('timber', box(1, 3.6, 1.2, .2, 1).at(x, LINE - 1.4, z + q), ['#d9b27a', RED, BLUE][k % 3], .05) for k, q in enumerate((-15, -5, 5, 15))]
        for k, (z, h, c) in enumerate([(-8.6, 14, ('#c9574b', '#5f8fae')[x > -450]), (110.4, 15, ('#e7c069', '#f3f0e8')[x > -450])]):   # a tea towel at each end, clear of the sheets
            g = sheet(8.4, h, 6, 6, lambda a, b, d: (a, b, .7 * math.sin(a * .5 + k) * (1 - b / h) + .3 * math.sin(b * .5))); y = LINE - h + .5; P('cloth', g.at(x + .1, y, z, ry=PI / 2), c, .2); P('cloth', flip(g).at(x, y, z, ry=PI / 2), c, .1); [P('timber', box(1, 3.6, 1.2, .2, 1).at(x, LINE - 1.4, z + q), '#d9b27a', .05) for q in (-3, 3)]
    B = adder(P, .5, x=-455, z=-2); B('canvas', lathe([(8, 0), (9, 1), (10.8, 11), (11.4, 11.4), (11, 12.2), (10, 11.6), (8.2, 2), (0, 2)], 26), '#c69a62'); B('cloth', ball(8.6, 16, 9, .55).at(0, 5, 0), '#f3f0e8', .5); 


def movers():
    """Bed sheets, hung over the line at the origin; the wind has them a little to one side."""
    for i, n in enumerate('abcd'):
        def cloth(x, y, z): d = y - SL; low = -d / SL; return (x * (1 - .05 * low * math.sin(d * .12 + i)), d - .8 * math.cos(x / SW * 2 * PI * 1.5) * .5, 2.2 * low ** .8 * math.sin(x * .3 + i * 1.7 + d * .04) + 1.2 * low * math.sin(d * .11 + i))
        f = cell(sheet(SW, SL, 16, 12, cloth), i, 4, 1); geo.add('sheet_' + n, 'art_sheets', f.at(.14, .4, 0, ry=PI / 2)); geo.add('sheet_' + n, 'art_sheets', flip(cell(sheet(SW, SL, 16, 12, cloth), i, 4, 1)).at(0, .4, 0, ry=PI / 2))
        t = cell(sheet(SW, 9, 16, 1, lambda x, y, z: (x, y - 9 + (.4 if y > 8 else 0), -1)), i, 4, 1); geo.add('sheet_' + n, 'art_sheets', flip(t).at(0, .4, 0, ry=PI / 2))


def letterbox(rng):
    """A little wooden house on a stout post, its flap ajar, the flag up: there is a letter in it."""
    x, z, r, h = BOX; A = adder(P, 1, x=x, z=z); A('timber', box(5.4, 33, 5.4, .5, 2), '#8c6d4e'); A('timber', box(15, 2.4, 11, .4, 2).at(0, 32, 0), '#8c6d4e'); [A('timber', rod((s * 6, 32.5, 0), (s * 1.6, 23, 0), .9, 6), '#8c6d4e', .3) for s in (-1, 1)]
    A('satin', box(19, 13, 13, .5, 2).at(0, 34.4, 0), BLUE); gable = slab([(-9.5, 0), (9.5, 0), (0, 8.5)], 13, .1); A('satin', gable.at(0, 47.3, 0), BLUE)
    for s in (-1, 1): A('satin', box(13.6, 1.1, 16.5, .3, 1).at(0, -.55, 0).at(s * 5.2, 52.6, 0, rz=-s * .73), RED)
    for s in (-1, 1):   # both faces: a brass flap and a round plate with a letter on it
        A('metal', box(11, 3.6, .7, .2, 2).at(0, 42, s * 6.8, rx=-s * .12), '#c9a253', .5); A('rubber', box(10, 1.4, .3, .05, 1).at(0, 41.4, s * 6.6), '#1d1b1a', .1); A('art_letter', sheet(7.4, 5).at(0, 35.6, 6.72) if s > 0 else flip(sheet(7.4, 5)).at(0, 35.6, -6.72), '#ffffff', .3)
    A('metal', cyl(1.1, 1.1, 1.2, 12).at(0, 0, 0, rz=PI / 2).at(10.6, 42, 0), '#c9a253', .1); A('timber', box(1, 15, 1.8, .2, 1).at(10.4, 42, 0), '#efe3c8', .2); A('satin', box(.9, 5.6, 8, .2, 1).at(10.4, 52, 3.4), RED, .3)
    for i in range(150): a, d = rng.uniform(0, 2 * PI), rng.uniform(3.4, 9); s = rng.uniform(3, 8); lx, lz = math.cos(a) * d, math.sin(a) * d; A('leaf', Geo([(lx - .4, .4, lz), (lx + .4, .4, lz), (lx + rng.normal(0, 1.4), .4 + s, lz + rng.normal(0, 1.4))], [(0, 1, 2)], np.zeros((3, 2))), ['#6f8f3e', '#88a64c'][i % 2], .02)
    leaves(rng, 60, lambda i: ((x + rng.normal(0, 5), rng.uniform(4, 9), z + rng.normal(0, 5)), (0, 1, 0)), 2.4, ['#f6d24c', '#ffffff', '#e98fa8'], 'garden', .04, .5, .9)


def kitchen(rng):
    """Low back kitchen of brick with a flat lead roof, a window with the light on, a door, and the stove's flue. The cat sleeps up there by the warmth."""
    x, z, w, d, h = KITCHEN; A = adder(P, 1, x=x, z=z); A('brick', coursed(box(w, h - 3, d, .3, 1)), '#e9d9c6'); A('satin', box(w + 5, 3.4, d + 3, .5, 2).at(0, h - 3.6, -1), WHITE); A('matte', flat(w + 1, d - 1).at(0, h + .02, -1), LEAD, .8)
    for q in np.linspace(-w / 2 + 14, w / 2 - 14, 5): A('matte', rod((q, h + .2, -d / 2), (q, h + .2, d / 2 - 2), .8, 6), '#9ba2a7', .2)   # rolled seams
    zb = -d / 2 - .1; A('glow', flat(24, 18).at(0, 0, 0, rx=-PI / 2).at(-14, 31, zb - .3), '#a87c48', .2)
    for a, b, c, e in ((-26.6, 31, 2, 20), (-1.4, 31, 2, 20), (-14, 31, 1.2, 20)): A('satin', box(c, e, 2.4, .3, 1).at(a, 21, zb - .5), WHITE, .3)
    for y in (20.6, 30, 39.6): A('satin', box(27, 2 if y != 30 else 1.2, 2.4, .3, 1).at(-14, y, zb - .5), WHITE, .3)
    A('satin', box(31, 1.6, 5.4, .3, 1).at(-14, 18.6, zb - 1.8), WHITE, .3); A('satin', box(24, 48, 2, .4, 2).at(21, 1, zb - .4), '#3f6f62', .6); A('satin', box(28, 52, 1.4, .3, 1).at(21, 0, zb), WHITE, .3); A('metal', ball(1.2, 10, 7).at(29.6, 23, zb - 2.4), '#c9a253', .05); A('flags', box(34, 2.4, 14, .4, 2).at(21, 0, zb - 7), '#c9c0b2', .5)
    for k, c in enumerate(('#c8764e', '#b9694a', '#c8764e')): A('matte', lathe([(0, 0), (2.4, 0), (3.2, 5), (3.6, 5.2), (3.5, 6.2), (2.9, 6), (0, 5.4)], 14).at(-23 + k * 9, 20.2, zb - 3.4), c, .2); leaves(rng, 34, lambda i: ((x - 23 + k * 9 + rng.normal(0, 1.8), 28 + rng.uniform(0, 4), z + zb - 3.4 + rng.normal(0, 1.6)), (0, 1, -.4)), 2.6, ['#6f8f3e', '#88a64c', ['#e0584a', '#f6d24c', '#e98fa8'][k]], 'garden', .05, .6, .7)
    fx, fz, top = FLUE; F = adder(P, .8, x=fx, z=fz); F('metal', cyl(3.2, 3.2, top - h - 3, 16).at(0, h, 0), '#a9adb0'); F('matte', lathe([(6, 0), (3.6, 4.6), (3.4, 4.8)], 16).at(0, h, 0), LEAD, .4); [F('metal', cyl(3.5, 3.5, 1, 16).at(0, h + q, 0), '#8f9396', .1) for q in (9, 19)]
    F('matte', lathe([(5.4, 0), (5.6, .5), (.4, 3.4), (0, 3.4)], 16).at(0, top - 1.4, 0), '#5c6064', .3); [F('metal', rod((math.cos(a) * 2.8, top - 4, math.sin(a) * 2.8), (math.cos(a) * 4, top - .6, math.sin(a) * 4), .3, 4), '#5c6064', .05) for a in (.5, 2.6, 4.7)]
    A('wool', lathe([(0, 0), (12.5, 0), (13.4, 1.4), (12.6, 3), (9, 3.3), (0, 2.6)], 26).at(14, h + .1, 4), '#a8574a', .7)   # her cushion


def build(L):
    rng = np.random.default_rng(12); VIEWS[6:] = lap_views(L); town.town(L, near=('family', 'grandma'), time='morning')
    for t in CHERRIES: cherry(rng, *t)
    hedge(rng); washing(rng); letterbox(rng); kitchen(rng); movers()
