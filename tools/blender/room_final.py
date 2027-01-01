"""The big party of the last race: a beach house living and dining room at sunset with its doors open to the sea. Modelled around the colliders in src/races/final.ts, which both legs share."""
import math, numpy as np
import bpy
from geo import *
from road import Road, track, track_props, spills, springs
from kitchen_soft import Bed
from room_living import book, leaf, pillow, COVERS, LABELS
from room_dining import quad, frame, run, flip, petal
from room_games import adder, arc, ring3, screens, lap_views

PI, T = math.pi, 40
X, Z, CEIL, LOW = 200, 135, 140, .03
PANO = (0, 72, 10)
VIEWS = [((-150, 92, 84), (70, 40, -30), 70), ((150, 96, -96), (-60, 40, 30), 70), ((60, 62, 60), (114, 44, 0), 58), ((-60, 60, -58), (-20, 42, 20), 62), ((20, 70, 20), (-190, 60, -10), 66), ((90, 84, -30), (-40, 70, 110), 60), ((-60, 70, 30), (200, 62, 20), 62)]
SUN = {'color': [1, .70, .45], 'strength': 14.0}
SKY = {'color': [1, .80, .66], 'radiance': 3.6}
AMBIENT = .06
MATS = {'cloth': ('linen', 13, .95, 0, .35)}   # the table cloth is lined, so it is not sheer like linen
ART = {'art_runway': '#4b4f59', 'art_wrap1': '#2f7a78', 'art_wrap2': '#e0a080', 'art_wrap3': '#4a588e', 'art_flags': '#b0705a', 'art_album': '#d8c8a8', 'art_tag': '#f2e6ce', 'art_card': '#eaa840', 'art_fizz': '#3a7a7a', 'art_napkin': '#b8cccf', 'art_chart': '#c8d2c0', 'art_print': '#a07868', 'art_surf': '#c0a080'}
SEA, SAND, WHITE, TEAL, CORAL, GOLD, WOOD, DARK = '#bdd3d2', '#e6d8c2', '#f3efe6', '#2b7f86', '#d5503a', '#d0a254', '#dcd3c6', '#24262c'
PARTY = [CORAL, '#f0b03c', TEAL, '#f3e6cf', '#3b4a86', '#d9809c']


def lamps(L):
    out = [dict(type='point', pos=(x, 94, 0), size=3, dir=(0, -1, 0), color='#ffdcb4', radiance=40) for x in (-48, 0, 48)]
    out += [dict(type='point', pos=(8, 42, -118), size=2.6, dir=(0, -1, 0), color='#ffc27c', radiance=70), dict(type='area', pos=(-181, 79, 50), size=(10, 54), dir=(0, -1, 0), color='#ffcf94', radiance=3), dict(type='area', pos=(-181, 79, -58), size=(10, 54), dir=(0, -1, 0), color='#ffcf94', radiance=3)]
    return out + [dict(type='area', pos=(0, 129, 0), size=(340, 220), dir=(0, -1, 0), color='#fff0e2', radiance=.8)]   # the room's many small lights, taken together


# ---------------------------------------------------------------- helpers
SIDES = {'n': (0, -Z, 0), 's': (0, Z, PI), 'w': (-X, 0, PI / 2), 'e': (X, 0, -PI / 2)}   # along the wall u runs: n +x, s -x, w -z, e +z
def on(side, g, u=0, y=0, out=0, **k): x, z, r = SIDES[side]; return g.at(u, y, out, **k).at(x, 0, z, ry=r)
R, P = adder('room'), adder('props')
def tiles(w, h, n, m):
    """Upright sheet of n by m whole prints, so that a print may repeat."""
    g = sheet(w, h, n, m); g.uv = np.tile([(0, 0), (1, 0), (1, 1), (0, 1)], (n * m, 1)).astype(float); return g
def present(A, x, y, z, w, h, d, wrap, rib, ry=0., s=7., bow=True):
    """Wrapped box standing on y, its paper printed every s centimetres, with a ribbon each way."""
    n, m, k = (max(1, round(q / s)) for q in (w, h, d)); B = lambda mt, g, c='#ffffff', q=.7: A(mt, g.at(x, y, z, ry=ry), c, q); e = .04
    for r, a, b, i in ((0, w, d, n), (PI, w, d, n), (PI / 2, d, w, k), (-PI / 2, d, w, k)): B(wrap, tiles(a, h, i, m).at(0, 0, b / 2).at(ry=r)); B('satin', quad(w * .1, h).at(0, 0, b / 2 + e).at(ry=r), rib, .4)
    B(wrap, tiles(w, d, n, k).at(0, h, d / 2, rx=-PI / 2)); B('satin', quad(w * .1, d).at(0, h + e, d / 2, rx=-PI / 2), rib, .4); B('satin', quad(w * .1, w).at(0, h + e, w / 2, rx=-PI / 2).at(ry=PI / 2) if abs(w - d) < 1 else quad(w, w * .1).at(0, h + e, w * .05, rx=-PI / 2), rib, .4)
    if bow: bow_at(lambda mt, g, c, q: B(mt, g.at(0, h, 0), c, q), rib, w * .13)
def bow_at(A, c, s=1.5):
    for k in range(6): A('satin', tube([(0, .1, 0), (s * .8, s * .9, .15 * s), (s * 1.7, s * .75, 0), (s * 1.3, s * .15, -.1 * s), (0, .1, 0)], [s * .1, s * .2, s * .24, s * .2, s * .1], 5).at(ry=k * PI / 3 + .2), c, .3)
    A('satin', ball(s * .3, 8, 6), c, .2)
def books(A, x0, x1, rng, h0, h1, d, **t):
    """Row of books along x, spines towards +z."""
    x = x0
    while x < x1 - 1.6:
        w = rng.uniform(1.6, 3.2)
        for m, g, c in book(w - .12, rng.uniform(h0, h1), d, COVERS[int(rng.integers(14))], LABELS[int(rng.integers(4))]): A(m, g.at(ry=PI / 2).at(x + w / 2, 0, 0).at(**t), c, .4)
        x += w


# ---------------------------------------------------------------- shell
def shell(L):
    wins = [(w['z0'], w['z1']) for w in L['windows']]; y0, y1 = L['windows'][0]['y0'], L['windows'][0]['y1']; (a0, a1), (b0, b1) = wins
    for i in range(4): R('floor', quad(100, 2 * Z).at(-150 + 100 * i, 0, Z, rx=-PI / 2), '#d8d2c8', 1)
    def ship(sd, ln, u, lo, hi, c):   # painted boards, one above the other
        n = max(1, round((hi - lo) / 10)); h = (hi - lo) / n
        for i in range(n): R('satin', on(sd, run(ln, [(0, 0), (0, h - .5), (-.35, h - .3), (-.35, h - .05), (.0, h)]), u, lo + i * h), c, .8)
    ship('n', 2 * X, 0, 0, CEIL, SEA); ship('w', 2 * Z, 0, 0, CEIL, SEA); R('plaster', on('s', quad(2 * X, CEIL)), SAND)
    for a, b, lo, hi in ((-Z, a0, 0, CEIL), (a1, b0, 0, CEIL), (b1, Z, 0, CEIL), (a0, a1, y1, CEIL), (b0, b1, y1, CEIL), (a0, a1, 0, y0)): ship('e', b - a, (a + b) / 2, lo, hi, SEA)
    R('satin', quad(2 * X, 2 * Z).at(0, CEIL, -Z, rx=PI / 2), '#f4efe3', .4)
    for x in range(-180, 200, 60): R('oak', box(9, 9, 2 * Z, .7, 1).at(x, CEIL - 9, 0), '#b5aea4', .5)
    for sd, ln in (('n', 2 * X), ('s', 2 * X), ('w', 2 * Z)): R('satin', on(sd, run(ln, [(1.6, 0), (1.6, 8), (.9, 9), (0, 9.2)])), WHITE, .7)
    for a, b in ((-Z, a0 - 7), (b1 + 7, Z)): R('satin', on('e', run(b - a, [(1.6, 0), (1.6, 8), (.9, 9), (0, 9.2)]), (a + b) / 2), WHITE, .7)
    for a in (-1, 1): [R('satin', box(3.4, CEIL, 3.4, .5, 1).at(a * (X - .7), 0, b * (Z - .7)), SEA, .3) for b in (-1, 1)]   # corner posts
    E = lambda m, g, t=WHITE, k=.8: R(m, on('e', g), t, k); H, yc = y1 - y0, (y0 + y1) / 2
    for a, b in wins:
        u = (a + b) / 2; w = b - a; E('satin', frame(w, H, [(0, 0), (0, -10)]).at(u, yc)); o = 4 if (a, b) == wins[0] else 0
        E('satin', frame(w + 8, H + 8, [(0, 0), (0, 1.4), (.6, 2), (3.4, 2), (4, 1.2), (4, 0)]).at(u, yc))
        if o:   # three tall panes on the sofa side
            E('satin', frame(w, H, [(0, 0), (0, 2.6), (3.4, 2.6), (4, 1.8), (4, 0)]).at(u, yc, -9))
            for k in (-1, 1): E('satin', box(4, H - 6, 3, .5, 1).at(u + k * w / 6, y0 + 3, -8))
            E('satin', box(w - 6, 2.2, 2.4, .4, 1).at(u, y0 + 30, -8))
    for s, z in ((1, b0 + 2.4), (1, b0 + 6), (-1, b1 - 2.4), (-1, b1 - 6)):   # folded glass doors, out on the deck
        for g in (box(4, H, 2.6, .4, 1).at(212, y0, z), box(4, H, 2.6, .4, 1).at(242, y0, z), box(30, 5, 2.4, .4, 1).at(227, y0, z), box(30, 4, 2.4, .4, 1).at(227, y1 - 4, z), box(30, 2.4, 2, .4, 1).at(227, y0 + 32, z)): R('satin', g, WHITE, .4)
        R('metal', box(1, 9, 3.6, .3, 1).at(240, 42, z), GOLD, .2)
    # Curtains: tied at the window, lifted by the breeze at the doors
    E('metal', tube([(a0 - 10, 121, 6), (b1 + 10, 121, 6)], .9, 8), GOLD, .3); [E('metal', ball(2, 12, 8).at(q, 119, 6), GOLD, .2) for q in (a0 - 11, b1 + 11)]
    for u, w, lift in ((a0 - 1, 15, 0), (a1 + 4, 13, .1), (b1 - 1, 17, 1)):
        g = curtain(w, 116, 5, 2.0, int(u) % 7); d = 1 - g.v[:, 1] / 116; g.v[:, 2] += lift * 9 * d ** 1.6 * (1 + .25 * np.sin(g.v[:, 0] * .3)); g.v[:, 0] -= lift * 6 * d ** 2; g.v[:, 1] += lift * 5 * d ** 3; E('linen', g.at(u, 4, 7), '#fbf3e4', .5)
    # The deck, its rail of rope, two pots of grass; then sand, sea and sky as one picture, mirrored at both ends
    for i in range(12): R('oak', box(9.2, 2, 330, .3, 1).at(205 + i * 9.6, -2.4, 0), ['#c9b699', '#bda98a', '#d2c0a4'][i % 3], .25)
    for z in range(-150, 151, 50): R('oak', box(4, 31, 4, .6, 1).at(316, 0, z), '#bda98a', .3); R('satin', ball(2.4, 10, 7).at(316, 30, z), WHITE, .2)
    for y in (13, 26): R('card', tube([(316, y - 3 * abs(math.sin(k * PI / 6)) , -150 + k * 300 / 36) for k in range(37)], .8, 5), '#d9c29a', .3)
    for z in (-46, 116):
        R('gloss', lathe([(0, 0), (8, 0), (11, 18), (11.6, 18), (11.6, 20), (10, 20), (9.6, 16), (0, 16)], 20).at(270, 0, z), '#c9694a', .3)
        for k in range(26): a = k * 2.4; R('leaf', leaf(34 + k % 4 * 5, 1.5, .2, .5 + (k % 3) * .3, .8, 3).at(270 + math.cos(a) * 3, 16, z + math.sin(a) * 3, rx=.12 + (k % 5) * .09, ry=PI / 2 - a), ['#7d8a4c', '#a3935a', '#66793f'][k % 3], .1)
    for k in (-1, 0, 1): R('sky', on('e', Geo([(-460, 0, 0), (460, 0, 0), (460, 460, 0), (-460, 460, 0)], [(0, 1, 2, 3)], np.array([(a if k == 0 else 1 - a, b) for a, b in ((0, 0), (1, 0), (1, 1), (0, 1))], float)), 920 * k, -136, -230), '#ffffff', .02)


def overhead():
    for x in (-48, 0, 48):   # rattan pendants over the table
        R('rubber', tube([(x, 105, 0), (x, CEIL - 1, 0)], .35, 5), DARK, .2); R('satin', cyl(3, 2.4, 1.6, 16).at(x, CEIL - 1.6, 0), WHITE, .2); prof = [(9.4, 92), (9.5, 93), (8.8, 97), (6.8, 101.4), (3.6, 104.6), (1.4, 105.8), (0, 106)]
        R('card', lathe(prof, 28).at(x), '#d9a868', .8); R('card', flip(lathe([(r * .96, y - .3) for r, y in prof], 28)).at(x), '#f0cf98', .4); R('glow', ball(2.2, 14, 10).at(x, 92.6, 0), '#ffffff', .1)
        for r, y in ((9.5, 92.6), (8.9, 97), (6.9, 101.4)): R('card', tube([(x + a, y, b) for a, _, b in ring3(r, 0, 28)], .3, 4, True), '#a87a44', .2)
    # Bunting across the north side: six flags that spell it out, and a cord
    pts = [(-134, 106), (-128, 101), (-114, 89), (-100, 83), (-86, 83), (-72, 89), (-58, 101), (-52, 107), (-46, 131)]; R('matte', tube([(-8, y + .8, z) for z, y in pts], .28, 5), '#f3e6cf', .2)
    for i, (z, y) in enumerate(((-128, 100), (-114, 88), (-100, 82), (-86, 82), (-72, 88), (-58, 100))):
        sl = [-.72, -.6, -.2, .2, .6, .72][i]
        for s in (-1, 1):   # readable from both sides, from the sea side left to right
            k = i if s > 0 else 5 - i; k = 5 - k if s > 0 else 5 - k; u = [(k + .02) / 6, (k + .98) / 6, (k + .5) / 6]; g = Geo([(-6.6, 1, 0), (6.6, 1, 0), (0, -13.4, 0)], [(2, 1, 0)], np.array([(u[2], 0), (u[1], 1), (u[0], 1)])); R('art_flags', g.at(rz=-sl * s * .6).at(-8 + s * .12, y + .6, z, ry=s * PI / 2), '#ffffff', .5)
    # Twisted crepe streamers from beam to beam, well above the planes
    for i, (x0, z0, x1, z1, c) in enumerate(((-150, -60, -30, 0, CORAL), (-30, 0, 90, -60, '#f0b03c'), (-150, 60, -30, 0, TEAL), (-30, 0, 90, 60, '#d9809c'))):
        v, f = [], []; n = 44
        for k in range(n + 1): t = k / n; a = k * .55; c0 = np.array([x0 + (x1 - x0) * t, 130 - 14 * math.sin(t * PI), z0 + (z1 - z0) * t]); o = np.array([0, math.cos(a), math.sin(a)]) * 1.7; v += [c0 - o, c0 + o]
        for k in range(n): q = (2 * k, 2 * k + 1, 2 * k + 3, 2 * k + 2); f += [q, q[::-1]]
        R('matte', Geo(v, f), c, .15)


# ---------------------------------------------------------------- furniture
def chairs():
    for i, x in enumerate((-110, -66, -22, 22, 66, 110)):
        for s in (-1, 1):
            c = [WHITE, '#9fbcb6', WHITE, '#d9b98c', '#9fbcb6', WHITE][(i + (s > 0) * 2) % 6]; A = lambda m, g, t=c, w=.5: R(m, g.at(x, 0, s * 63, ry=0 if s < 0 else PI), t, w)   # local back is at -z
            for a in (-1, 1): A('satin', box(2.4, 22, 2.4, .4, 1).at(a * 9.4, 0, 9)); A('satin', box(2.4, 51, 2.6, .5, 1).at(a * 9.6, 0, -9.9)); A('satin', box(1.6, 1.6, 17, .3, 1).at(a * 9.5, 8, -.4))
            A('satin', box(22, 2.2, 22, .7, 1).at(0, 21.4, 0)); A('fabric', cushion(19.6, 2.2, 19, .3, 5, 1).at(0, 23.2, .8), [CORAL, '#e8b04a', TEAL][(i + (s > 0)) % 3], .7); A('satin', box(20, 5, 1.8, .6, 1).at(0, 44.6, -10))
            for k in range(4): A('satin', box(2.6, 20, 1, .2, 1).at(-6.3 + k * 4.2, 25.6, -10))


def shelf():
    """The big open shelf. One of its cells is the way through for the planes, so both faces are dressed."""
    rng = np.random.default_rng(12); A = lambda m, g, t='#ffffff', w=.6: R(m, g.at(-40, 0, 103, ry=PI / 2), t, w)   # local x runs to -z, local z to +x
    for x in (-30, 0, 30): A('oak', box(2, 122, 16, .3, 1).at(x, 0, 0), WOOD)
    for y in (0, 30, 60, 90, 120): A('oak', box(62, 2, 15.8, .3, 1).at(0, y, 0), WOOD)
    # local x = 103 - z, so the cell at z 73..103 lies at x 0..30
    def cell(i, j): return (15 if i == 0 else -15), j * 30 + 2
    def basket(i, j, c):
        x, y = cell(i, j); A('card', box(26, 19, 13.6, 1.6, 2).at(x, y, 0), c, .8); A('card', tube([(x + a * 13, y + 19, b * 6.8) for a, b in ((-1, -1), (1, -1), (1, 1), (-1, 1))], .7, 5, True), '#a87a44', .3)
        for s in (-1, 1): A('card', tube([(x - 4, y + 13, s * 6.9), (x - 3, y + 16, s * 7.5), (x + 3, y + 16, s * 7.5), (x + 4, y + 13, s * 6.9)], .5, 5), '#8a5c30', .2)
    basket(0, 0, '#d9b27c'); basket(1, 0, '#c99c62')
    x, y = cell(1, 0); A('wool', cushion(23, 7, 11, 1, 6, 2).at(x, y + 17, 0), '#c9d8d6', .6); x, y = cell(0, 0); A('wool', cushion(23, 6, 11, 1, 6, 2).at(x, y + 17, 0), '#e0907a', .6)
    for (i, j) in ((0, 1), (1, 2)):   # books back to back, spines out on both sides
        x, y = cell(i, j)
        for s in (0, 1): books(A, -13.4, 13.4, rng, 17, 25, 6.4, x=x, y=y, z=(1 - 2 * s) * 3.5, ry=s * PI)
    x, y = cell(1, 1)   # model yacht
    A('walnut', box(18, 1.4, 6, .4, 1).at(x, y, 0)); hull = lathe([(0, 0), (2.4, 1), (3.4, 3.4), (3.5, 4.4), (0, 4.4)], 20); hull.v[:, 0] *= 3; hull.v[:, 0] += np.where(hull.v[:, 0] > 0, hull.v[:, 1] * .3, 0); A('gloss', hull.at(x, y + 2.2, 0), TEAL); A('oak', cyl(.35, .25, 19, 8).at(x + 1, y + 6, 0), WOOD, .3)
    for a, b, c in ((0.4, -8.5, '#f6efe0'), (1.8, 8.4, CORAL)):
        for q in ((0, 1, 2), (2, 1, 0)): A('matte', Geo([(x + a, y + 8, 0), (x + b, y + 8, 1.2), (x + 1, y + 24 if b < 0 else y + 20, 0)], [q]), c, .3)
    x, y = cell(0, 3)   # pots and a trailing plant
    A('gloss', lathe([(0, 0), (4.6, 0), (6, 6), (5.4, 13), (3, 17), (3.6, 19), (0, 17)], 24).at(x - 6, y, 0), '#d8a24a'); A('gloss', lathe([(0, 0), (4, 0), (5.6, 9), (5.8, 10), (0, 9)], 22).at(x + 6.5, y, 0), WHITE)
    for k in range(22): a = k * 2.4; A('leaf', leaf(9 + k % 4 * 2, 3.4, .2, 1.5, .8, 4).at(x + 6.5 + math.cos(a) * 2, y + 9.4 + (k % 3), math.sin(a) * 2, rx=.5 + (k % 4) * .2, ry=PI / 2 - a), ['#4f7f3c', '#6a9a4c', '#3f6e35'][k % 3], .3)
    x, y = cell(1, 3); q = 0
    for w, h, d, c in ((25, 6, 13, TEAL), (23, 5, 12, '#f0b03c'), (24, 7, 12.6, '#8a5c40'), (20, 4.6, 11, CORAL)): A('satin', box(w, h, d, .3, 1).at(x + rng.uniform(-1, 1), y + q, 0, ry=rng.uniform(-.03, .03)), c, .5); A('satin', box(w * .4, h * .4, d + .1, 0).at(x, y + q + h * .3, 0), WHITE, .2); q += h


def kitchen():
    A = lambda m, g, t='#ffffff', w=.7: R(m, on('w', g, 4), t, w)   # local x runs to -z, z out of the wall; the counter is 28 deep and 170 long
    A('satin', box(170, 4, 24, 0).at(0, 0, 12), '#5a6a6c', .3); A('satin', box(169.6, 38.6, 26, .3, 1).at(0, 4, 13), TEAL); A('oak', box(171, 3.4, 28.4, .6, 2).at(0, 42.6, 14), '#e9cfa6', 1)
    for i in range(7):
        x = -72.6 + i * 24.2; f = lambda m, g, c, w=.6: A(m, g.at(x, 0, 26), c, w)
        if i == 3: f('satin', box(23, 36, 1.4, .3, 1).at(0, 5, .4), '#cfd2d2'); f('gloss', box(18, 17, .4, .2, 1).at(0, 11, 1.3), '#16181c'); f('metal', tube([(-8.6, 31.4, 1.6), (-8.6, 31.4, 3), (8.6, 31.4, 3), (8.6, 31.4, 1.6)], .5, 6), '#d5d8dc', .3); [f('gloss', cyl(1.1, 1, 1, 12).at(-7.5 + k * 5, 36.6, 1, rx=PI / 2), DARK, .2) for k in range(4)]; continue
        for y, h in ((5, 25), (31.2, 10)): f('satin', box(23, h, 1.2, .3, 1).at(0, y, .4), '#3a8d92'); f('satin', frame(19, h - 4, [(0, 0), (.2, -.0), (.4, .3), (1, .3), (1.2, 0)]).at(0, y + h / 2, 1.1), '#2f7f85', .3); f('metal', tube([(-3, y + h - 3, 1), (-3, y + h - 3, 2.6), (3, y + h - 3, 2.6), (3, y + h - 3, 1)], .4, 6), GOLD, .2)
    for i in range(24):   # glazed tiles behind the counter
        for j in range(4): A('gloss', box(6.9, 7.2, .5, 0).at(-81.5 + i * 7.1, 46.4 + j * 7.5, .3), ['#f2ead8', '#e9dfc8', '#f6efe0', '#e4ecdf'][(i * 5 + j * 3) % 4], .15)
    for x in (54, -54):
        A('satin', box(62, 38, 15.4, .4, 1).at(x, 80, 7.7), WHITE)
        for s in (-1, 1): A('satin', box(29.8, 36.4, 1, .3, 1).at(x + s * 15.2, 80.8, 15.4), '#faf5ea'); A('satin', frame(24, 30, [(0, 0), (.4, .3), (1, .3), (1.2, 0)]).at(x + s * 15.2, 99, 15.9), '#ece4d2', .3); A('metal', tube([(x + s * 3, 85, 16), (x + s * 3, 85, 17.4), (x + s * 3, 91, 17.4), (x + s * 3, 91, 16)], .4, 6), GOLD, .2)
    A('satin', slab([(-15, 0), (15, 0), (15, 5), (8, 18), (8, 64), (-8, 64), (-8, 18), (-15, 5)], 19, .3).at(0, 76, 9.6), WHITE); A('metal', box(30.4, 1.6, 20, .3, 1).at(0, 76, 10), GOLD, .4)
    A('gloss', box(24, .5, 20, .1, 1).at(0, 46, 14), '#17191d', .5); [A('metal', tube([(a, .5 + 46.2, b) for a, _, b in ((x + math.cos(t) * 3.6, 0, z + math.sin(t) * 3.6) for t in np.linspace(0, 6.28, 17)[:-1])], .22, 4, True), '#777b82', .1) for x in (-6, 6) for z in (9, 19)]
    A('metal', frame(24, 16, [(0, 0), (0, .3), (1, .3), (1.4, -.2)]).at(-40, 46, 14, rx=-PI / 2), '#cfd3d6', .4); A('metal', quad(21.4, 13.4).at(-40, 45.9 + .15, 20.7, rx=-PI / 2), '#8f9499', .3); A('metal', tube([(-40, 46, 3), (-40, 56, 3), (-40, 59, 6), (-40, 57, 9.6)], .7, 8), GOLD, .3)
    A('gloss', lathe([(0, 0), (4, 0), (4.4, 5), (3.6, 9), (0, 9.4)], 20).at(5.8, 46.8, 9), CORAL); A('satin', tube([(2.4, 55, 9), (3, 58.6, 9), (8.6, 58.6, 9), (9.2, 55, 9)], .45, 6), DARK, .2)
    for k, (x, r, h, c) in enumerate(((68, 3.4, 10, WHITE), (60, 3, 8, WHITE), (53, 2.6, 6.6, WHITE))): A('gloss', lathe([(0, 0), (r, 0), (r, h), (0, h)], 18).at(x, 46, 5), c, .4); A('oak', cyl(r + .2, r + .2, 1, 16).at(x, 46 + h, 5), WOOD, .2)
    A('oak', box(16, 22, 1.4, .8, 2).at(-66, 46, 4, rx=-.14), WOOD, .6)
    for k in range(6): A('peel', ball(2.1, 12, 8).at(30 + math.cos(k * 1.05) * 3.2 * (k < 5), 47.4 + (k == 5) * 2.6, 9 + math.sin(k * 1.26) * 3.2 * (k < 5)), '#f0c22e', .2)
    A('gloss', lathe([(0, 0), (3, 0), (6.8, 3.6), (6.4, 3.8), (2.6, 1), (0, 1)], 24).at(30, 46, 9), '#5a93a8', .4)


def lounge():
    c = '#5f8f98'; S = lambda m, g, t=c, w=.9: R(m, g.at(-62, 0, -116), t, w)   # sofa
    S('fabric', box(104, 11, 33, 1.6, 2).at(0, 4, 0)); [S('oak', cyl(1.2, 1.7, 4, 10).at(a * 48, 0, b * 13), WOOD, .2) for a in (-1, 1) for b in (-1, 1)]
    for a in (-1, 1): S('fabric', cushion(43, 7, 32, .6, 8, 2).at(a * 21.6, 14, .6)); S('fabric', cushion(43, 22, 10, .8, 8, 2.6).at(a * 21.6, 19, -11, rx=-.06)); S('fabric', cushion(9.4, 17, 33.6, .4, 8, 2.4).at(a * 47.6, 13.4, 0))
    S('fabric', box(100, 30, 5, 1.6, 2).at(0, 9, -14))
    for x, t, r in ((-34, '#e8b04a', .2), (-22, '#f3ead8', -.15), (33, CORAL, -.2)): S('fabric', pillow(14, 5.6, 8).at(x, 28, -3, rx=-.22, rz=r), t, .6)
    S('wool', cushion(15, 1.6, 30, .2, 6, .7).at(24, 21, 1.6), '#f0e2c6', .7)
    A = lambda m, g, t='#e2b04c', w=.9: R(m, g.at(140, 0, -104), t, w)   # armchair, its back to the north-east corner
    A('fabric', box(33, 12, 32, 1.6, 2).at(0, 4, 0)); A('fabric', cushion(24, 6, 27, .6, 7, 2).at(0, 14.6, 2)); A('fabric', cushion(33, 24, 11.4, .8, 8, 2.8).at(8.6, 17.6, -9.4)); [A('oak', cyl(1.2, 1.7, 4, 10).at(a * 14, 0, b * 13), WOOD, .2) for a in (-1, 1) for b in (-1, 1)]
    F = lambda m, g, t='#ffffff', w=.7: R(m, g.at(8, 0, -118), t, w)     # round side table with its lamp
    F('oak', cyl(9, 9, 1.6, 30, .3).at(0, 22.4, 0), WOOD); F('oak', cyl(1.4, 1.2, 21, 12).at(0, 1.4, 0), WOOD); F('oak', cyl(6, 5, 1.6, 24, .3), WOOD); F('gloss', lathe([(0, 0), (3, 0), (4, 3), (3, 7), (1, 9), (.8, 12), (0, 12)], 22).at(0, 24, 0), TEAL); F('linen', lathe([(9, 34), (6.4, 50)], 30), '#ffe6bc', .5); F('linen', flip(lathe([(8.8, 34), (6.2, 50)], 30)), '#ffe6bc', .3); F('glow', ball(2, 12, 8).at(0, 38, 0), '#ffffff', .1)
    for rug in (((-62, -78), 118, 46), ):
        (x, z), w, d = rug; R('wool', box(w, .7, d, .3, 1).at(x, 0, z), '#ecdcc0', 1.2)
        for k in range(5): R('wool', box(w - 4, .1, 2.4, 0).at(x, .7, z - 18 + k * 9), [CORAL, '#3a8d92'][k % 2], .5)
        for s in (-1, 1): [R('wool', box(4, .3, .5, 0).at(x + s * (w / 2 + 1.6), .1, z - d / 2 + 1.4 + k * 2.4), '#ecdcc0', .1) for k in range(19)]
    D = lambda m, g, t='#ffffff', w=.7: R(m, g.at(52, 0, 122, ry=PI), t, w)   # sideboard, facing the table
    D('walnut', box(96, 36, 23.6, .6, 1).at(0, 6, 0)); [D('walnut', cyl(1.1, 1.8, 6.2, 10).at(a * 42, 0, b * 8), '#ffffff', .2) for a in (-1, 1) for b in (-1, 1)]
    for k in range(4): D('oak', box(22.6, 30, .8, .3, 1).at(-34.8 + k * 23.2, 9, 11.9), WOOD); D('gloss', ball(.9, 10, 7).at(-34.8 + k * 23.2 + (8.4 if k % 2 == 0 else -8.4), 24, 13.2), GOLD, .2)
    for a in (-30, 24): present(D, a, 42, -4, 15, 9, 11, ['art_wrap3', 'art_wrap1'][a > 0], [CORAL, '#f3e6cf'][a > 0], .1 * (1 if a > 0 else -1), 7.5)
    present(D, -30.4, 51, -4, 10, 5, 8, 'art_wrap2', TEAL, .3, 6); D('art_card', sheet(9, 12).at(-6, 42, -1, rx=-.16)); D('matte', quad(9, 12).at(-6, 42, -1.1, rx=-.16, ry=PI), '#f6efe0', .3)
    for k in range(5): D('gloss', lathe([(0, 0), (4.6, 0), (5, .5), (4.6, .5), (0, .3)], 20).at(44 - 5, 42 + k * .5, 0), WHITE, .2)
    D('gloss', cyl(2.7, 2.2, .5, 16).at(8, 42, 2), CORAL, .3); [D('satin', lathe([(0, 0), (1.6, 0), (2.2, 6), (2.3, 6), (2.3, 6.3), (2, 6.2), (1.6, .8), (0, .8)], 14).at(8 + (k % 2) * 5, 42 + (k // 2) * 1.0, -4), [CORAL, TEAL][k % 2], .2) for k in range(6)]
    # Surfboard against the south wall
    n = 22; prof = [(min(1, (t * 5) ** .5, ((1 - t) * 2.2) ** .62) * 10.6, t * 108) for t in np.linspace(0, 1, n)]; v = [(s * w, y, 131.2 + q) for w, y in prof for s, q in ((-1, 0), (-.7, -1.5), (.7, -1.5), (1, 0), (.7, 1.3), (-.7, 1.3))]; f, uv = [], []
    for i in range(n - 1):
        for k in range(6): a, b = i * 6 + k, i * 6 + (k + 1) % 6; f.append((a, a + 6, b + 6, b)); uv += [(.5 - v[q][0] / 22, v[q][1] / 108) for q in f[-1]]
    R('art_surf', Geo(v, f, np.array(uv)).at(-104, .1, 0), '#ffffff', .8)
    for (x, z), pot, r0, y0, y1, r1, c in (((178, 114), 9, 8, 22, 74, 17, '#d8cdb8'), ((182, -118), 8, 7, 20, 60, 14, '#c9694a')):
        R('gloss', lathe([(0, 0), (r0 - 1, 0), (pot, y0 - 3), (pot, y0), (pot - 1, y0), (pot - 1.4, y0 - 3), (0, y0 - 3)], 28).at(x, 0, z), c, .6); R('matte', cyl(pot - 1.3, pot - 1.3, .5, 18, 0).at(x, y0 - 3, z), '#43302a', .2)
        for k in range(15):
            a = k * 2.4; h = y0 + 10 + (y1 - y0 - 16) * (k + 1) / 15; e = np.array([math.cos(a) * r1 * .4, h, math.sin(a) * r1 * .4]); R('leaf', tube([(x, y0 - 3, z), (x + e[0] * .3, y0 + (h - y0) * .6, z + e[2] * .3), (x + e[0], h, z + e[2])], [.5, .4, .25], 5), '#6d8a45', .2)
            R('leaf', leaf(r1 * 1.05, r1 * .55, .2, .9, .7, 5).at(x + e[0], h, z + e[2], rx=.7, ry=PI / 2 - a), ['#3f6e35', '#4f7f3c', '#5f9145'][k % 3], .5)
    # Pictures: the chart of the bay over the sofa, two prints; hooks with a sun hat and a towel by the kitchen
    def pic(sd, name, u, y, w, h, wood=True):
        Q = lambda m, g, t='#ffffff', k=.6: R(m, on(sd, g, u, y), t, k); Q('oak' if wood else 'satin', frame(w + 7, h + 7, [(0, 0), (0, 1.7), (.3, 2), (1.6, 2), (1.9, 1.2), (1.9, .5)]), WOOD if wood else DARK); Q('matte', quad(w + 3.4, h + 3.4).at(0, -(h + 3.4) / 2, .5), '#f7f1e4'); Q(name, sheet(w, h).at(0, -h / 2, .65), '#ffffff', 1)
    pic('n', 'art_chart', -62, 76, 63, 42); pic('n', 'art_print', 66, 66, 32, 44, False); pic('s', 'art_poster3', -152 + 4, 70, 26, 38); pic('s', 'art_poster2', 142, 70, 30, 41); pic('n', 'art_poster1', 104, 70, 24, 36)
    R('oak', on('n', box(44, 5, 1.6, .4, 1), -152, 74), WOOD, .4)
    for k in range(4): R('metal', on('n', tube([(0, 0, 1.4), (0, 0, 4), (0, 1.8, 4.4)], .45, 6), -168 + k * 11, 75.6), GOLD, .2)
    R('card', on('n', lathe([(12, 0), (12.2, .5), (6, 1.4), (5.6, 5.6), (4, 6.8), (0, 7)], 30).at(rx=PI / 2 + .1), -168, 67, 2), '#e8cf9a', .5); g = curtain(13, 44, 3, 1.1, 3); R('fabric', on('n', g, -146, 32, 3.2), CORAL, .6)


# ---------------------------------------------------------------- the table
def table(L, rng):
    W, D = 158, 50; g = quad(2 * W, 2 * D).at(0, T, D, rx=-PI / 2)
    for i in range(4): P('cloth', quad(W / 2, 2 * D).at(-W * .75 + i * W / 2, T - .02, D, rx=-PI / 2), '#fbf4e6', .9)
    # skirt of the cloth: soft folds that open downwards, deeper at the corners
    per = [(x, D, 0, 1) for x in np.linspace(-W, W, 96)] + [(W, z, 1, 0) for z in np.linspace(D, -D, 34)[1:]] + [(x, -D, 0, -1) for x in np.linspace(W, -W, 96)[1:]] + [(-W, z, -1, 0) for z in np.linspace(-D, D, 34)[1:-1]]; n = len(per); rows = 5; v, f, uv = [], [], []
    for j in range(rows + 1):
        t = j / rows
        for i, (x, z, a, b) in enumerate(per): o = .5 * min(1, j) + t * (1.1 + .9 * math.sin(i * .9 + math.sin(i * .23) * 2)); v.append((x + a * o, T - .02 - (0 if j == 0 else .3 + 10 * t), z + b * o))
    for j in range(rows):
        for i in range(n): k = (i + 1) % n; q = (j * n + i, (j + 1) * n + i, (j + 1) * n + k, j * n + k); f += [q]; uv += [(i * 3.1, -j * 2), (i * 3.1, -j * 2 - 2), (i * 3.1 + 3.1, -j * 2 - 2), (i * 3.1 + 3.1, -j * 2)]
    R('cloth', Geo(v, f, np.array(uv, float)), '#fbf4e6', .5)
    for e, w, c in ((3, .7, TEAL), (4.6, .25, CORAL)):   # woven border
        for s in (-1, 1): P('cloth', quad(2 * (W - e), w).at(0, T + .012, s * (D - e) + w / 2, rx=-PI / 2), c, .3); P('cloth', quad(w, 2 * (D - e)).at(s * (W - e), T + .012, D - e, rx=-PI / 2), c, .3)
    R('oak', box(310, 3, 94, .4, 1).at(0, 36, 0), WOOD, .4); R('oak', box(282, 5, 3, .3, 1).at(0, 30.6, 38), WOOD, .2); R('oak', box(282, 5, 3, .3, 1).at(0, 30.6, -38), WOOD, .2)
    for a in (-1, 1):
        for b in (-1, 1): R('oak', box(6, 36, 6, .8, 2).at(a * 146, 0, b * 40), WOOD, .5)


def slabtop(B, z0, z1, y0, y1, e=.25):
    """Block between two ends of track, its long sides at z0 and z1, with a small bevel. Its top is left open for whatever is printed there."""
    ring = lambda i, y: [(B.at(a, z)[0] if False else B.at(a, z) + (i if a == 0 else -i) * .3, y, z + (i if z == z0 else -i)) for a, z in ((0, z0), (0, z1), (1, z1), (1, z0))]; v = ring(0, y0) + ring(0, y1 - e) + ring(e, y1)
    return Geo(v, [(j * 4 + i, j * 4 + (i + 1) % 4, j * 4 + 4 + (i + 1) % 4, j * 4 + 4 + i) for j in (0, 1) for i in range(4)]), ring(e, y1)
def lid(c, n=1, m=1, y=0., cm=False):
    """Top face over the four corners from slabtop, printed n by m times; it reads from the south side."""
    a, b, d, e = (np.array(q) + (0, y, 0) for q in c); v, f, uv = [], [], []
    for j in range(m + 1):
        for i in range(n + 1): s, t = i / n, j / m; v.append((b * (1 - s) + d * s) * (1 - t) + (a * (1 - s) + e * s) * t)
    for j in range(m):
        for i in range(n): k = j * (n + 1) + i; f.append((k, k + 1, k + n + 2, k + n + 1)); uv += [(v[q][0], -v[q][2]) for q in f[-1]] if cm else [(0, 0), (1, 0), (1, 1), (0, 1)]
    return Geo(v, f, np.array(uv, float))


def household(L, rd, rng):
    """The things the road runs over."""
    B = {s['id']: Bed(L, rd, s['id']) for s in L['surfaces'] if s['id'] != 'rulers'}
    for id, wrap, rib, z0, z1, n, m in (('gift1', 'art_wrap1', '#f3e6cf', 28.5, 43.5, 2, 3), ('gift2', 'art_wrap2', TEAL, 28.2, 43.8, 2, 3)):
        b = B[id]; y = b.y - LOW; _, c = slabtop(b, z0, z1, T, y, .05); P(wrap, lid(c, n, m), '#ffffff', 1); k = max(1, round((y - T) / 4.4)); x0, x1 = b.at(0, z1), b.at(1, z1); w = x1 - x0; xm = (x0 + x1) / 2
        for z, r in ((z1, 0), (z0, PI)):
            P(wrap, tiles(w, y - T, n, k).at(ry=r).at(xm, T, z)); P('satin', quad(2, y - T).at(0, 0, .04).at(ry=r).at(xm, T, z), rib, .4)
        for x, r in ((x0, -PI / 2), (x1, PI / 2)): P(wrap, tiles(z1 - z0, y - T, m, k).at(ry=r).at(x, T, (z0 + z1) / 2))
        P('satin', quad(2, z1 - z0).at(xm, y + .012, z1, rx=-PI / 2), rib, .6); bow_at(lambda m_, g, c_, q: P(m_, g.at(rx=PI / 2).at(xm, T + (y - T) * .55, z1), c_, q), rib, .95 if id == 'gift1' else 1.3)
        P('art_tag', sheet(5, 2.5).at(xm + 2.9, T + .3 + (y - T) * .1, z1 + .12, rz=.12)); P('satin', tube([(xm + 1, T + (y - T) * .5, z1 + .3), (xm + 3.4, T + 1.8, z1 + .25)], .06, 4), rib, .1)
    b = B['runway']; y = b.y - LOW; g, c = slabtop(b, 29, 43, T + 9.4, y); P('oak', g, WOOD); P('art_runway', lid(c), '#ffffff', 1.5); lo = slabtop(b, 29, 43, T + 9.4, y, 0)[0].v[:4]; P('oak', Geo(lo, [(0, 3, 2, 1)]), WOOD, .3)   # painted board
    for x, w, h, d, wr, rb in ((-29, 9.6, 9.3, 12, 'art_wrap3', '#f0b03c'), (-17, 11, 9.3, 12.4, 'art_wrap2', '#3b4a86'), (6.8, 9.2, 9.3, 12, 'art_wrap1', CORAL)): present(P, x, T, 36, w, h, d, wr, rb, .04, 5.2, False)
    yy = T
    for k, h in enumerate((2.6, 2.2, 2.4, 2.1)):   # and a pile of books
        for m, q, t in book(h, 11.6 - k * .3, 14 - k * .5, COVERS[(k * 5 + 2) % 14], LABELS[k % 3]): P(m, q.at(0, -5.8, 0, rz=0).at(rx=-PI / 2).at(-4.6, yy + h / 2, 36, ry=PI / 2 + .05 * (-1) ** k), t, .5)
        yy += h
    b = B['cheese']; y = b.y - LOW; g, c = slabtop(b, -43, -29.6, T, y, .35); P('walnut', g, '#ffffff'); P('walnut', lid(c, cm=True), '#ffffff', 1.4); xe = b.at(1, -36)
    b = B['platter']; y = b.y - LOW; g, c = slabtop(b, -40.6, -24.6 + .4, T + .9, y, .5); P('metal', g, '#dcdde0'); P('metal', lid(c, cm=True), '#d3d5d9', 1.3); _, u = slabtop(b, -39, -25.8, T, T + .9, .1); xx = [q[0] for q in u]
    P('metal', box(max(xx) - min(xx) - 2, .9, 12, .2, 1).at((max(xx) + min(xx)) / 2, T, -32.4), '#a9abb0', .3)
    for s, z in ((1, -24.4), (-1, -40.4)): P('metal', tube([(b.at(0, z) + 1, y - .1, z), (b.at(1, z) - 1, y - .1, z)], .3, 6), '#eceded', .3)
    b = B['album']; y = b.y - LOW; z0, z1 = -43, -29; g, c = slabtop(b, z0, z1, T + .3, y, .12); P('matte', g, '#eadcba', .6); P('art_album', lid(c), '#ffffff', 1.5); x0, x1 = b.at(0, z1), b.at(1, z1); P('satin', box(x1 - x0 - .1, .3, z1 - z0 + 1.2, .1, 1).at((x0 + x1) / 2, T, (z0 + z1) / 2), '#8a3a2c', .5)
    for k in range(1, 5):
        for z, r in ((z1, 0), (z0, PI)): P('matte', quad(x1 - x0 - .2, .06).at(0, 0, .01).at(ry=r).at((x0 + x1) / 2, T + .3 + k * .4, z), '#c9b68e', .1)
    b = B['napkin']; y = b.y - LOW; g, c = slabtop(b, -20.6, -5.2, T, y, .05); P('art_napkin', lid(c, 5, 2), '#ffffff', 1.2); P('matte', g, '#dfe6e2', .2)
    # Two wooden rulers side by side carry the bridge
    s = next(q for q in L['surfaces'] if q['id'] == 'rulers'); a, e = rd.P[s['i0']] - rd.T[s['i0']] * .6, rd.P[s['i1']] + rd.T[s['i1']] * .6; ln = np.linalg.norm(e - a); mid = (a + e) / 2; ry = math.atan2(-(e - a)[2], (e - a)[0]); Q = lambda m, g, t='#ffffff', w=.8: P(m, g.at(mid[0], s['y'] - LOW, mid[2], ry=ry), t, w)
    for k in (-1, 1):
        Q('oak', box(ln, .55, 3.96, .1, 1).at(0, -.55, k * 2.0), ['#f1cf8c', '#ecc27a'][k > 0], 1.2)
        for q in range(int(ln)): l = 1.1 if q % 10 == 0 else .8 if q % 5 == 0 else .5; Q('matte', quad(.1, l).at(-ln / 2 + .5 + q, .008, k * 3.8 + (l if k < 0 else 0), rx=-PI / 2), '#3a2c22', .1)
        for q in (-1, 1): Q('matte', cyl(.42, .42, .02, 12, 0).at(q * (ln / 2 - 1.2), -.002, k * 2), '#6a4c30', .1)
    # Crumbs of a good party: confetti, curled streamers, crackers lying about
    fr = rd.P[:, [0, 2]]; free = lambda x, z, r: np.min(np.hypot(fr[:, 0] - x, fr[:, 1] - z)) > r; k = 0
    while k < 300:
        x, z = rng.uniform(-155, 155), rng.uniform(-48, 48)
        if not free(x, z, 6.4) or math.hypot(x - 114, z) < 14: continue
        q = rng.uniform(.25, .5); P('satin', Geo([(-q, 0, -q * .6), (-q, 0, q * .6), (q, 0, q * .6), (q, 0, -q * .6)], [(0, 1, 2, 3)]).at(x, T + .03, z, ry=rng.uniform(0, 6)), PARTY[k % 6], .05); k += 1
    for x, z, c, a in ((-20, 1.5 + 20, CORAL, .4), (44, 47, '#f0b03c', 0), (-70, 47, TEAL, .1), (96, -47, '#d9809c', .2), (-34, -47, '#f0b03c', -.1), (124, 46.5, TEAL, 0), (40, -4.6, CORAL, -.5), (-44, 1.5, '#3b4a86', .5)):
        n = 40; v, f = [], []
        for i in range(n + 1): t = i / n * 4.4 * PI; o = np.array([-7 + 14 * i / n + math.cos(t) * .9, T + .12 + .5 * (1 + math.sin(t)), math.sin(i * .12) * .7]); v += [o - (0, 0, .5), o + (0, 0, .5)]
        for i in range(n): q = (2 * i, 2 * i + 1, 2 * i + 3, 2 * i + 2); f += [q, q[::-1]]
        P('matte', Geo(np.array(v) - (0, T, 0), f).at(x, T, z, ry=a), c, .15)
    for x, z, a, c, d in ((20, 46.6, .1, CORAL, GOLD), (-98, -46.8, -.08, TEAL, GOLD), (84, 46.4, .05, '#3b4a86', '#f3e6cf'), (-24, -46.6, .1, '#d9809c', GOLD)):   # crackers
        P('satin', lathe([(0, -5.4), (1.3, -5.4), (.9, -3.6), (.34, -3), (1, -2.6), (1.05, 2.6), (.34, 3), (.9, 3.6), (1.3, 5.4), (0, 5.4)], 14).at(rz=PI / 2).at(x, T + 1.05, z, ry=a), c, .4); P('satin', lathe([(1.08, -1), (1.08, 1)], 14).at(rz=PI / 2).at(x, T + 1.05, z, ry=a), d, .2)


def cake():
    A = adder('props', x=114, y=T, z=0); ice, pink, rng = '#fbf1e2', '#efa58e', np.random.default_rng(5)
    A('gloss', lathe([(0, 0), (12.4, 0), (13, .7), (12.6, 1), (0, .9)], 56), '#7fa9a8'); A('matte', lathe([(11.6, 1), (11.8, 1.6), (11.8, 11.4), (11.2, 12.4), (8, 12.6)], 60), ice, 1.6); A('matte', lathe([(7.4, 12.5), (7.6, 13), (7.6, 19.8), (7, 20.6), (0, 20.8)], 48), pink, 1.4)
    for r, y, n, s, c in ((11.9, 1.2, 44, .8, pink), (11.2, 12.3, 40, .85, ice), (7.7, 12.8, 30, .75, ice), (6.8, 20.5, 26, .7, ice)):   # piped swirls
        for k in range(n): a = k / n * 2 * PI; A('matte', lathe([(s, 0), (s * .9, s * .5), (s * .35, s * 1.1), (0, s * 1.4)], 7).at(math.cos(a) * r, y - .2, math.sin(a) * r), c, .15)
    for y0, d, c in ((6.4, 2.2, CORAL),):   # iced garland with buttons
        for k in range(12): A('matte', tube([(math.cos(a) * 11.95, y0 + 2.6 - d * math.sin((a - k * PI / 6) / (PI / 6) * PI), math.sin(a) * 11.95) for a in np.linspace(k * PI / 6, (k + 1) * PI / 6, 7)], .32, 5), c, .2); a = k * PI / 6; A('gloss', ball(.75, 10, 7).at(math.cos(a) * 12, y0 + 1.9, math.sin(a) * 12), '#f0b03c', .2)
    for k in range(9): a = k / 9 * 2 * PI + .2; A('peel', lathe([(0, 0), (.6, .35), (1.05, 1.3), (1.0, 1.8), (0, 2)], 10).at(rx=PI).at(0, 2, 0).at(math.cos(a) * 9.6, 12.7, math.sin(a) * 9.6), '#cf2f2a', .3); A('leaf', cyl(.8, .2, .3, 6).at(math.cos(a) * 9.6, 14.5, math.sin(a) * 9.6), '#5a8a3c', .1)
    for k in range(70): a, q = rng.uniform(0, 6.28), rng.uniform(13.6, 19.4); A('satin', box(.7, .2, .2, 0).at(rz=rng.uniform(0, 3)).at(0, 0, 7.66).at(0, q, 0, ry=a), PARTY[k % 6], .05)
    for k in range(8): a = k / 8 * 2 * PI; x, z = math.cos(a) * 4.8, math.sin(a) * 4.8; A('satin', cyl(.3, .3, 3, 8, 0).at(x, 20.7, z), PARTY[k % 5], .2); A('glow', ball(.34, 8, 6, 1.7).at(x, 23.8, z), '#ffffff', .1)


def goods(rng):
    """Everything standing on the cloth, one piece per cylinder in ON_TABLE."""
    at = lambda x, z: adder('props', x=x, y=T, z=z)
    def bottle(x, z, r=4, h=14, c='#2f5a3c'): A = at(x, z); r = 3.0; A('gloss', lathe([(0, 0), (r, 0), (r, .4), (r, 7.6), (r * .8, 9.2), (.95, 10.6), (.85, 12.4), (1.05, 12.5), (1.05, 13.2), (0, 13.3)], 26), c); A('metal', cyl(1.12, 1.12, .8, 14, .1).at(0, 12.9, 0), GOLD, .2); g = lathe([(r + .03, 2), (r + .03, 6.4)], 26); g.uv = np.array([(1 - ((math.atan2(g.v[i][2], g.v[i][0]) / 2 / PI) % 1), (g.v[i][1] - 2) / 4.4) for f in g.f for i in f]); u = g.uv.reshape(-1, 4, 2); w = np.ptp(u[:, :, 0], axis=1) > .5; u[w, :, 0] = np.where(u[w, :, 0] < .5, u[w, :, 0] + 1, u[w, :, 0]); g.uv = np.minimum(u.reshape(-1, 2), 1); A('art_fizz', g, '#ffffff', .6)
    def cup(x, z, k, r=2.4):
        A = at(x, z); c, d = PARTY[k % 6], WHITE; r0, r1 = r * .68, r * .92; n = 16; v, f, col = [], [], []
        for j, (q, y) in enumerate(((r0, 0), (r1, 7))): v += [(math.cos(i / n * 2 * PI) * q, y, math.sin(i / n * 2 * PI) * q) for i in range(n)]
        for i in range(n): m = (i + 1) % n; g = Geo([v[i], v[n + i], v[n + m], v[m]], [(0, 1, 2, 3)]); A('satin', g, c if i % 4 < 2 else d, .25)
        A('satin', tube([(a, 7, b) for a, _, b in ring3(r1, 0, 16)], .14, 4, True), WHITE, .1); A('satin', flip(lathe([(r1 * .84, 5.6), (r1 * .97, 7)], 16)), WHITE, .2); A('gloss', cyl(r1 * .86, r1 * .86, .1, 16, 0).at(0, 5.6, 0), ['#e8962a', '#c9443a', '#f0cf5a'][k % 3], .3); A('satin', tube([(-.6, 1, .3), (.7, 7.6, -.3), (r * .8, 8.9, -.5)], .17, 5), [WHITE, CORAL][k % 2], .1)
    def plate(x, z, r, k):
        A = at(x, z); A('gloss', lathe([(0, 0), (r * .6, 0), (r * .96, .62), (r, .72), (r * .95, .82), (r * .62, .32), (0, .28)], 36), [WHITE, '#7fa9a8', '#f3e0c0'][k % 3], .9); A('gloss', lathe([(r * .9, .74), (r * .84, .64)], 36).at(0, .02, 0), [CORAL, '#f0b03c', TEAL][k % 3], .1)
        if k % 3 != 1:   # a slice of cake with its layers
            for y, h, c in ((.3, .5, '#d9a25a'), (.8, .15, ice := '#fbf1e2'), (.95, .5, '#d9a25a'), (1.45, .22, pink := '#efa58e')): A('matte', slab([(-2.2, -1.1), (2.4, 0), (-2.2, 1.1)], h, 0).at(rx=-PI / 2).at(-.2, y + h / 2, 0, ry=k * 1.1), c, .3)
        else:
            for q in range(5): A('card', cyl(.95, .95, .25, 12, .06).at(math.cos(q * 1.3) * 1.5, .35 + (q % 2) * .26, math.sin(q * 1.3) * 1.5), '#e0b070', .15)
            for q in range(3): A('peel', ball(.55, 9, 6).at(-1.6 + q * .9, .5, 2.2 - q * .3), '#7a2f4a', .1)
        A('metal', box(.35, .1, 4, .04, 1).at(r * .5, .78, .2, ry=.5 + k, rx=0), '#d8d9dc', .1); A('metal', box(.9, .1, 1.4, .1, 1).at(r * .5 - 1.3 * math.sin(.5 + k) * -1, .74, .2 + 2.4 * math.cos(.5 + k), ry=.5 + k), '#d8d9dc', .1)
    def cupcake(x, z, h, k): A = at(x, z); s = h / 5; A('card', lathe([(0, 0), (1.5, 0), (2.1, 2.2), (0, 2.2)], 18).at(s=max(s, .7)), ['#3b4a86', CORAL][k], .4); s = max(s, .7); [A('matte', lathe([(q, 0), (q * .98, .5), (q * .7, .8), (0, .9)], 16).at(0, (2 + j * .68) * s, 0, s=s), '#fbe7d8' if k else '#bfe0dc', .3) for j, q in enumerate((2.3, 1.7, 1.0))]; A('gloss', ball(.45, 9, 6).at(0, 4.4 * s, 0), '#cf2f2a', .1)
    def candle(x, z, r, h): A = at(x, z); A('metal', lathe([(0, 0), (r, 0), (r, .5), (r * .4, .9), (.7, 1.6), (.7, 3), (1.4, 3.6), (1.4, 4.2), (0, 4.2)], 24), GOLD, .6); A('matte', cyl(1, .95, h - 5.6, 14).at(0, 4, 0), '#f6ead2', .4); A('glow', ball(.42, 8, 6, 1.8).at(0, h - 1.5, 0), '#ffffff', .1)
    cake(); bottle(152, 43); bottle(152, -43, c='#8a5a1e'); candle(-152.5, 44.5, 3.6, 13); candle(-153, -45, 3.4, 14); candle(-153, 0, 3, 8.4)
    for k, (x, z, r) in enumerate(((27, -46.5, 2), (-118, -24.8, 2.4), (-46, -25.6, 2), (-10, -20.5, 2.4), (71, .5, 2.2), (-82, 24.4, 2.4), (-6, 24.6, 2.4), (46, 24.6, 2.2))): cup(x, z, k, r)
    for k, (x, z, r) in enumerate(((-60, -24.6, 5.6), (-28, -23, 5.4), (62, -25, 5.6), (-58, 24.6, 5.6), (-28, 25, 5.6), (30, 24, 5.6), (62, 24.3, 5.4))): plate(x, z, r, k)
    cupcake(80, -3.5, 3.4, 0); cupcake(88, 4, 5, 1)
    A = at(32, -22.1); A('metal', lathe([(0, 0), (3.6, 0), (4, .4), (4.8, 8.4), (5.1, 8.6), (5.1, 9), (4.6, 9), (3.9, 1), (0, 1)], 36), '#d9dbdf', 1.2)   # ice bucket
    for s in (-1, 1): A('metal', tube([(s * 4.6, 7.2, -1.5), (s * 5.3, 7.3, -1.4), (s * 5.7, 7.3, -.8), (s * 5.8, 7.3, 0), (s * 5.7, 7.3, .8), (s * 5.3, 7.3, 1.4), (s * 4.6, 7.2, 1.5)], .28, 6), GOLD, .1)
    for k in range(16): a = k * 2.4; q = .9 * math.sqrt(k + .4); A('gloss', box(1.7, 1.7, 1.7, .25, 1).at(math.cos(a) * q, 7.4 + (k % 3) * .4, math.sin(a) * q, rx=k, rz=k * .7), ['#e3f0f4', '#cfe4ec', '#f2f8fa'][k % 3], .2)
    A('gloss', lathe([(1.6, 0), (1.6, 4), (.8, 6), (.7, 8), (.9, 8.1), (.9, 9), (0, 9)], 16).at(.8, 5, .4, rz=-.22), '#2f5a3c', .5)
    A = at(72, -46.6); A('peel', slab([(-2.5, -1.7), (2.6, 0), (-2.5, 1.7)], 3, .15).at(rx=-PI / 2).at(0, 1.5, 0, ry=.2), '#f2bd4a', .6); A('peel', slab([(-2.56, -1.75), (-2.4, -1.75), (-2.4, 1.75), (-2.56, 1.75)], 3.06, 0).at(rx=-PI / 2).at(0, 1.53, 0, ry=.2), '#c9502e', .2)   # cheese and its knife
    for x, y, q in ((-1, 1.9, .4), (.4, 1.1, .3), (-1.7, .9, .32)): A('peel', cyl(q, q, .05, 10, 0).at(rx=PI / 2).at(x, y, (2.6 - x) / 3 + .03, ry=.32).at(ry=.2), '#c88a28', .1)
    A('metal', slab([(0, 0), (4.4, 0), (4, .7), (0, .8)], .1, 0).at(rx=-PI / 2).at(4.4, .07, .6), '#d8d9dc', .2); A('walnut', box(3, .5, .7, .2, 1).at(3, .02, .2), '#ffffff', .2)
    A = at(-94, -24.6); A('gloss', lathe([(0, 0), (2.6, 0), (4.6, 2.6), (5, 4.4), (4.7, 4.5), (4.2, 3), (0, 3)], 30), CORAL)   # popcorn
    for k in range(75): a, q = rng.uniform(0, 6.28), math.sqrt(rng.random()); A('peel', ball(rng.uniform(.42, .68), 5, 4, .8).at(math.cos(a) * q * 4.1, 3.5 + 1.7 * (1 - q * q), math.sin(a) * q * 4.1, rx=a), ['#fff3cf', '#fbe3a6', '#fff8e4'][k % 3], .06)
    A = at(-108, 24.4); A('tin', cyl(4.4, 4.4, 5.6, 32, .2), '#7fb0b2'); A('metal', lathe([(4.6, 5.2), (4.6, 5.8), (4.2, 5.8), (4.1, 4.6), (0, 4.6)], 32), GOLD, .3)   # tin of sweets
    for k in range(36): a = k * 2.4; q = .62 * math.sqrt(k); A('gloss', ball(.75, 8, 6).at(math.cos(a) * q, 4.9 + 1.5 * (1 - q / 3.9), math.sin(a) * q), PARTY[k % 6], .1)
    for s, c in ((-1, '#d9a24a'), (1, '#8fb0a4')):   # tins that carry the bridge
        A = at(s * 23, -s * 8.3); A('tin', cyl(2.5, 2.5, 6.1, 28, .15), c)
        for y in (.3, 5.7): A('metal', tube(ring3(2.55, y, 24), .12, 4, True), '#d5d8dc', .1)
        A('satin', lathe([(2.53, 1.6), (2.53, 4.6)], 28), '#f3e6cf', .3)
    for i in range(11):   # balloon arch over the start line
        a = i / 10 * PI; z, y = 36 + math.cos(a) * 12, T + 3 + math.sin(a) * 26
        for k in range(3): b = a + k * 2.094 + i; P('gloss', lathe([(math.sin(q) * 1.72 * (1 - .12 * math.cos(q)), -math.cos(q) * 1.95) for q in np.linspace(0, PI, 8)], 11).at(rx=b, rz=k).at(-12 + [1.1, -1.1, 0][k], y + math.sin(b) * 1.05, z + math.cos(b) * 1.05), PARTY[(i + k * 2) % 6], .4)
    for s in (-1, 1): P('satin', cyl(1.5, 1.2, 1.1, 16).at(-12, T, 36 + s * 12), GOLD, .3)


def movers():
    M = adder('mouse')   # wind-up mouse, nose towards -z
    b = lathe([(0, 0), (.9, .3), (1.6, 1.6), (1.75, 3), (1.3, 4.6), (.45, 6), (0, 6.2)], 22); b.v[:, 2] *= .92; M('tin', b.at(0, 1.7, 3, rx=-PI / 2), '#a9b4c2')
    for s in (-1, 1): M('satin', cyl(.95, .95, .2, 16, .05).at(rx=PI / 2).at(s * 1.05, 3.4, -.9), '#e59a92', .4); M('gloss', ball(.2, 8, 6).at(s * .6, 2.1, -2.3), DARK); M('rubber', cyl(.75, .75, .4, 14).at(rz=PI / 2).at(s * 1.35 + .2, .75, .6), DARK)
    M('gloss', ball(.28, 8, 6).at(0, 1.5, -3.3), '#c94a42'); M('rubber', tube([(0, 1.7, 2.72), (.22, 2.3, 2.96), (.24, 2.95, 2.9), (-.05, 3.5, 2.62)], .12, 5), '#5a4038'); M('metal', cyl(.14, .14, 1, 6, 0).at(0, 3.1, .9), GOLD); [M('metal', tube([(q[0] * .5 + s * .5, q[1] * .5 + 4.0 - .15, .9) for q in arc(1, 0, 2 * PI, 11)[:-1]], .11, 4, True), GOLD) for s in (-1, 1)]
    for id, c, d in (('balloonR', CORAL, '#a83a28'), ('balloonY', '#f0b03c', '#c48a24'), ('balloonB', TEAL, '#1f6066')):
        B = adder(id); B('gloss', lathe([(0, -6.8), (.5, -6.6), (1.3, -5.6), (3.3, -3), (5.2, -.4), (5.9, 2), (5.4, 4.4), (3.7, 6.1), (1.7, 6.9), (0, 7)], 32), c); B('gloss', lathe([(1, -7.4), (.4, -6.7), (.45, -6.2)], 10), d); B('matte', tube([(math.sin(k * .9) * .8, -7 - k * 1.7, math.cos(k * 1.1) * .6) for k in range(12)], .1, 4), '#f3ead8')


def build(L):
    rng = np.random.default_rng(9); rd = Road(L); fr = L['frames']; car = []
    for i in range(16): f = fr[i * len(fr) // 16]; p, t = np.array(f['p']), np.array(f['t']); car.append((tuple(p - t * 6.1 + (0, 2.15, 0)), tuple(p + t * 9 + (0, .4, 0)), 66))
    VIEWS[7:] = car + lap_views(L['next']); screens(ART, 'sky_final')
    track(L, rd); track_props(L, rd, rng, gantry=False); spills(L, rd, rng); springs(L, rd)
    shell(L); overhead(); chairs(); shelf(); kitchen(); lounge(); table(L, rng); household(L, rd, rng); goods(rng); movers()
