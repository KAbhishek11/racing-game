"""The van's cab at the end of the day, for the last race: dashboard, both seats, and what the crew laid out to get cars from the counter to the windscreen. Shell and goods are in van.py; places and heights come from src/races/cab.ts."""
import math, numpy as np
import geo, van
from geo import Geo, box, cushion, lathe, cyl, ball, tube, slab, sheet, join, lin
from road import Road, track, track_props, spills, springs
from room_dining import quad, frame, flip, grad
from room_kitchen import soft, rod, rect, strip, sweep, span, rows, ring

PI = math.pi
PANO = (10, 24, -170)
VIEWS = [((6, 52, -132), (-6, -14, -214), 78), ((60, -6.6, -235.6), (20, -10.6, -234), 64), ((-95, -4, -221), (-74, -5, -168), 66), ((-73.6, 6, -120), (-88, 1, -72), 66), ((-14, 44, -6), (18, 2, -92), 66), ((100, 5, 2), (103, 1, 40), 66), ((106, 5, 56), (96, 1, 100), 70), ((60, 5, 92), (58, 1, 56), 66), ((58, 5, 52), (72, 1, 6), 66), ((30, 46, 10), (90, -2, 66), 62), ((69, 13, -22), (40, 9, -76), 64), ((39, 13.5, -76), (-2, -12, -152), 66), ((-8, -4.6, -210), (40, -8, -208), 66),
         ((100, 5.4, -64), (99, 1, -20), 66), ((96, -4, -205), (40, -8, -236), 66), ((-52, 26, -204), (-52, -8, -158), 66), ((22, -3, -209), (24, -8, -236), 50)]
MATS = {**van.MATS, 'track': ('tin', 36, .32, 0, .16), 'clear': (None, 30, .5, 0, 0)}   # the toy track has been driven on all summer: scratches, rubbed places
ART = {**van.ART, 'art_cab_map': '#dcdcb4', 'art_cab_board': '#36423e', 'art_cab_log': '#a8433a'}
SKY, AMBIENT = van.SKY, van.AMBIENT
SUN = {'color': [1, .80, .55], 'strength': 16.0}   # straight on to pale paint through the biggest window of the van, so weaker than in the other two races
D, C, LID = -12, -5, -12   # tops of the dashboard, the carton on the seat and the cool box; the counters are at 0
TRACK, PAINT = '#6e779c', '#6f9f90'   # blueberry; the mint of the dashboard after years behind glass


def lamps(L):
    """Those of the van, and the sky through the windscreen."""
    return [dict(type='area', pos=(0, 38, -236), size=(196, 92), dir=(0, -.30, 1), color=[.86, .92, 1], radiance=2.6)] + van.lamps(L, 'both')


def T(m, g, t='#ffffff', w=1.4): geo.add('track', m, g, t, w)
def P(m, g, t='#ffffff', w=.8): geo.add('props', m, g, t, w)
def printed(rd, i0, i1, d0, d1, h, step=3):
    """A print lying along the road, read by whoever drives over it."""
    idx = list(range(i0, i1, step)) + [i1]; n = len(idx); v = [rd.P[i] + rd.R[i] * d + rd.U[i] * h for i in idx for d in (d0, d1)]
    return Geo(v, [(2 * k, 2 * k + 1, 2 * k + 3, 2 * k + 2) for k in range(n - 1)], np.array([(u, (k + o) / (n - 1)) for k in range(n - 1) for u, o in ((0, 0), (1, 0), (1, 1), (0, 1))], float))
def lipped(up, out, t, top=0.):
    """Section of a trough: a flat floor with its edges turned up."""
    return lambda hw: [(-hw - out, -t), (-hw - out - .12, -t + .1), (-hw - out - .1, up - .08), (-hw - out + .02, up), (-hw - out + .2, up - .06), (-hw - .02, .04), (-hw + .25, top), (0, top), (hw - .25, top), (hw + .02, .04), (hw + out - .2, up - .06), (hw + out - .02, up), (hw + out + .1, up - .08), (hw + out + .12, -t + .1), (hw + out, -t)]
def along(rd, i, out=0.):
    """Turn that puts a thing's front towards whoever comes along the road at sample i."""
    return math.atan2(-rd.T[i][0], -rd.T[i][2]) + out


# ---------------------------------------------------------------- the road's own household things
def tapes(rd, rng):
    """Edges of the open stretches: torn masking tape on paint and stone, lolly sticks end to end round the melted ice cream."""
    col = {'table': '#f0e4b8', 'stone': '#ecdcae', 'card': '#c8483c'}
    for a, b in rows(rd, lambda i: rd.fr[i]['surf'] in col and rd.fr[i]['base'] is not None and abs(rd.T[i][1]) < .05 and not 1210 <= i <= 1226):
        if b - a < 14: continue
        for sd in (-1, 1):
            s = a * rd.ds + .3
            while s < b * rd.ds - 2:
                e = min(s + rng.uniform(12, 24), b * rd.ds - .2); o, k = rng.uniform(-.12, .12), rng.uniform(-.008, .008); m = (s + e) / 2; d = lambda q, o=o, k=k, m=m: sd * (rd.W[int(q / rd.ds) % rd.n] - .5) + o + k * (q - m)
                T('matte', strip(rd, s, e, lambda q: d(q) - .42, lambda q: d(q) + .42, .02 + .008 * rng.random()), col[rd.fr[a]['surf']]); s = e - rng.uniform(-.7, .5)
    a, b = next((a, b) for a, b in rows(rd, lambda i: rd.fr[i]['surf'] == 'metal') if rd.P[a][1] < 1)
    for sd in (-1, 1):
        s = a * rd.ds + 6.4
        while s < b * rd.ds - 5:
            i = int(s / rd.ds) % rd.n; bend = 1 + sd * float(np.cross(rd.T[i], rd.T[(i + 5) % rd.n])[1]) / (5 * rd.ds) * -rd.W[i]; p = rd.at(s, sd * (rd.W[i] + .1), -.04)
            van.lollystick(*p, rx=PI / 2, ry=math.atan2(rd.T[i][0], rd.T[i][2]) + rng.uniform(-.05, .05), page='track', w=1.2); s += 12.4 / max(.55, bend)


def crossing(L, rd, rng):
    """Map, carton and flap over the passenger seat; shelf board over the aisle; loading ramp on wafer boxes; price board, cool box and crates on the way back; log book on the dashboard; the mat at the start."""
    a, b = span(L, 'map'); T('card', sweep(rd, a, b, lambda hw: [(-hw - .7, -1.1), (-hw - .7, -.14), (hw + .7, -.14), (hw + .7, -1.1)]), '#cfa873'); T('satin', sweep(rd, a, b, lipped(1.1, .5, .12, -.03)), '#d6cfb2'); T('art_cab_map', printed(rd, a, b, -rd.hw + .2, rd.hw - .2, 0), '#d9d2c4', 2.)
    a, b = span(L, 'flap'); T('card', sweep(rd, a - 1, b, lipped(1.3, .4, .5)), '#c39d66', 1.6); [T('card', strip(rd, s, s + .5, -rd.hw + .3, rd.hw - .3, .015), '#b98d58', .4) for s in (a * rd.ds + 2.4, b * rd.ds - 3)]
    # The carton of cones: 59 wide on the seat, its back folded down underneath
    x0, x1, z0, z1, y0 = -86, -27, -174, -142, -31.4; w, d, xc, zc = x1 - x0, z1 - z0, (x0 + x1) / 2, (z0 + z1) / 2; h = C - y0
    T('card', box(w, h, d, .35, 2).at(xc, y0, zc), '#dcb988', 1.5); T('satin', rect(x0 + .3, x1 - .3, zc - 1.7, zc + 1.7, C + .015), '#cda25f', .8); T('card', rect(x0 + .2, x1 - .2, zc - .12, zc + .12, C + .02), '#8a6438', .3)
    for s, ry, l, at in ((0, PI, w, (xc, y0, z0 - .05)), (1, PI / 2, d, (x1 + .05, y0, zc))): P('art_van_boxes', van.cut(sheet(l * .82, h * .8), 0, .5, 1, 1).at(0, h * .09, 0, ry=ry).at(*at), '#ffffff', 1.)
    # Shelf board over the aisle, lying on both worktops
    T('oak', sweep(rd, *span(L, 'plank'), lambda hw: [(-hw - .75, -1), (-hw - .85, -.85), (-hw - .85, .75), (-hw - .7, .95), (-hw - .25, .95), (-hw - .05, .75), (-hw + .1, 0), (0, 0), (hw - .1, 0), (hw + .05, .75), (hw + .25, .95), (hw + .7, .95), (hw + .85, .75), (hw + .85, -.85), (hw + .75, -1)]), '#e2c79f', 1.6)
    # Loading ramp of ribbed aluminium on boxes of wafers
    a, b = span(L, 'ramp'); T('steel', sweep(rd, a, b, lipped(1.2, .5, .6, -.04)), '#d9dde0', 1.4); q = printed(rd, a, b, -rd.hw + .3, rd.hw - .3, 0); q.uv = q.uv * (rd.hw * 2, (b - a) * rd.ds) * 2.6; T('tread', q, '#dfe3e6', 1.6)
    for u, col in ((-5.5, '#e98fa6'), (-17.5, '#a9dcc0'), (-29.5, '#f2c14e'), (-41, '#e98fa6')):
        i = min(range(rd.n), key=lambda k: abs(rd.P[k][0] - 47 + .482 * u) + abs(rd.P[k][2] + 62 + .876 * u) + 9 * (rd.P[k][1] > 16)); top = rd.P[i][1] - 1.55; n = max(1, round(top / 4.6)); one = top / n
        for k in range(n): wafers(rd.P[i], k * one, along(rd, i) + rng.uniform(-.05, .05), 12.6, one - .06, 9.4, '#f3ead6' if k % 2 else col)
    # Price board: slate in an oak frame, its foot on the cool box, its middle on the crates, a carton under its head
    a, b = span(L, 'board'); T('oak', sweep(rd, a, b, lipped(1.1, .7, 1.1, -.04)), '#cf9c63', 1.6); T('art_cab_board', printed(rd, a, b, -rd.hw + .15, rd.hw - .15, 0), '#ffffff', 2.)
    for i in (a, b): p, r = rd.P[i], rd.R[i]; T('oak', tube([p + r * d - rd.U[i] * .5 for d in (-rd.hw - .8, 0, rd.hw + .8)], .62, 6), '#cf9c63', .5)
    van.crate(32, -30.8, -88, col='#4f9a8a', s=(31 / 38, 29.4 / 24, 32 / 30)); [wafers((32, 0, -88), -90 + k * 29.6, -.04 + .07 * k, 32, 29.5, 31, c) for k, c in enumerate(('#d9707c', '#f2c14e'))]
    P('card', box(24, .5, 26, .1, 1).at(32, -1.1, -88), '#d9b680', .5); wafers((34.4, 0, -84.4), -.6, .50, 13, 5.6, 7, '#e98fa6')
    # Cool box on the engine cover
    x0, x1, z0, z1 = -23.5, 14, -177, -136; w, d, xc, zc = x1 - x0, z1 - z0, (x0 + x1) / 2, (z0 + z1) / 2; T('satin', box(w - 1.6, 35, d - 1.6, 2.4, 3).at(xc, -56, zc), '#4f8fb5', .8); T('satin', box(w, 8.4, d, 1.6, 3).at(xc, LID - 8.4 - .02, zc), '#cfcbbb', 1.6); T('satin', box(w - 1, .8, d - 1, .3, 1).at(xc, LID - 9.6, zc), '#dcd9cc', .3)
    for s in (-1, 1): T('satin', tube([(xc + s * (w / 2 + .2), LID - 5, zc - 11), (xc + s * (w / 2 + 1.4), LID - 13, zc - 11), (xc + s * (w / 2 + 1.4), LID - 13, zc + 11), (xc + s * (w / 2 + .2), LID - 5, zc + 11)], .8, 7), '#f1efe6', .3)
    # Log book the road runs over: seen from the car its title stands upright
    x0, x1, z0, z1, y = 40.6, 57.4, -220, -202.4, D + 4.9; w, d, xc, zc = x1 - x0, z1 - z0, (x0 + x1) / 2, (z0 + z1) / 2
    T('card', box(w - .9, y - D - .6, d - .9, .05, 1).at(xc, D + .3, zc), '#efe4c8', .8); [T('fabric', box(w, .3, d, .12, 1).at(xc, k, zc), '#a8433a', .9) for k in (D, y - .3)]; T('fabric', box(w, y - D, .5, .2, 2).at(xc, D, z0 + .2), '#8f362e', .6)
    g = rect(x0 + .2, x1 - .2, z0 + .2, z1 - .2, y + .03); g.uv = np.array([(1, 0), (1, 1), (0, 1), (0, 0)], float); T('art_cab_log', g, '#ffffff', 1.6); P('satin', tube(soft([(xc + 5, y + .1, z1 - .3), (xc + 5.3, y - .8, z1 + .5), (xc + 5.6, D + 1, z1 + 1.3), (xc + 7, D + .15, z1 + 3)], 2), .22, 4), '#e8c15a', .2)
    # Anti-slip mat of the dashboard under the start, bound at its edge
    i0, i1 = span(L, 'mat'); s0, s1 = (i0 - rd.n) * rd.ds, i1 * rd.ds; e = rd.hw + .9; g = strip(rd, s0, s1, -e, e, -.02, 3); g.uv = g.mapped().uv * 3.4; T('fabric', g, '#3f6d78', 1.6)
    for sd in (-1, 1): T('fabric', strip(rd, s0, s1, sd * e - .3, sd * e + .3, .03, 3), '#e9dcc0', .4)
    for s in (s0, s1): T('fabric', strip(rd, s - .3, s + .3, -e, e, .03, 3), '#e9dcc0', .4)


def wafers(p, y, ry, w, h, d, col):
    """Small printed carton of wafers, print towards the driver."""
    g = lambda q: q.at(p[0], y, p[2], ry=ry); P('card', g(box(w, h, d, .2, 1)), '#e2c79c', .9); P('satin', g(box(w + .06, h * .56, d + .06, .1, 1).at(0, h * .2, 0)), col, .4); P('art_van_labels', g(van.label(sheet(min(w * .5, h * 1.6), min(h * .8, w * .3)), 12).at(0, h * .1, d / 2 + .07)), '#ffffff', .7)


# ---------------------------------------------------------------- what stands and lies about
def dashboard(rng):
    y = D
    # The nodding dog: its body stays, its head is a page of its own
    n = len(geo.COLLECT); van.noddingdog(28, y, -221.6, s=.85); mine = geo.COLLECT[n:]; del geo.COLLECT[n:]
    for pg, m, g, t, w, a in mine: geo.COLLECT.append(('nodder', m, Geo(g.v - (28, y + 6.1, -220), g.f, g.uv, g.col), t, w, a) if g.v[:, 1].mean() > y + 6.6 else (pg, m, g, t, w, a))
    for a, b, q, r in ((2.2, .75, 6.4, 1.02), (3.5, .75, -.6, 1.02), (2.2, 2.2, 2.6, 1.52), (2.97, 2.4, -5.4, 1.92)): [P('fuzz', ball(r * .85, 12, 8).at(28 + o * a * .85, y + (b - r + .02) * .85, -221.6 + q * .85), '#c08a52', .2) for o in (-1, 1)]   # round paws and shoulders
    P('metal', tube([(28, y + 5, -219.9), (28, y + 6.4, -219.9)], .5, 6), '#c9cbcb', .1)
    van.cup(66, y, -222, s=.8, scoops=('mint', 'strawberry'), ry=.6)
    # Snow globe from the seaside: a hut under the glass
    x, z = -48, -208; P('gloss', lathe([(0, 0), (4.6, 0), (4.8, .4), (4.3, 1.6), (3.8, 2.2), (0, 2.2)], 28).at(x, y, z), '#b8453a', .8); P('glass', lathe([(math.sin(a) * 4, 5.2 - math.cos(a) * 4) for a in np.linspace(.75, PI, 14)], 28).at(x, y, z), '#cfe6ea', .6); P('art_van_labels', van.label(van.wrap(4.62, 1, .5, -.5, .5, 6, 4.4), 14).at(x, y, z), '#ffffff', .4)
    # Tin of mints, roll of parcel tape, lip balm
    P('tin', cyl(3.2, 3.2, 2.2, 28, .3).at(-61, y, -211), '#cfe4dc', .7); P('satin', cyl(2.7, 2.7, .12, 24, .05).at(-61, y + 2.2, -211), '#5fae94', .5); P('satin', cyl(1.6, 1.6, .1, 20, .04).at(-61, y + 2.32, -211), '#f3ead6', .3)
    P('gloss', lathe([(2.9, 0), (4.5, 0), (4.6, .1), (4.6, 4.7), (4.5, 4.8), (2.9, 4.8), (2.9, 0)], 32).at(-99, y, -239), '#c39a5b', .8); P('card', lathe([(2.6, 4.9), (2.6, 0)], 26).at(-99, y, -239), '#d8bd90', .3); P('card', ring(2.6, 2.95, 26, 4.86).at(-99, y, -239), '#d8bd90', .2)
    P('satin', cyl(1, 1, 4.2, 18, .15).at(101, y, -240), '#e6536f', .5); P('gloss', cyl(1.02, .96, 2.6, 18, .3).at(101, y + 4.25, -240), '#f3ead6', .4)
    # Flat things: receipts, coins, sunglasses, a pencil and a parking ticket under the screen
    van.pen(74, y, -222.6, ry=.5, col='#c8322b'); van.notes(-66, y + .06, -241.4, rx=-PI / 2, ry=.2, i=1, s=.9); van.notes(84.6, y + .06, -221.4, rx=-PI / 2, ry=-.5, i=0, s=.82)
    for x, z, c in ((8, -222.6, '#d9b75c'), (10.6, -221.2, '#d8d5c8'), (9.2, -219.4, '#c98a4a'), (-40, -219, '#d9b75c'), (-37.6, -218, '#d8d5c8'), (80, -218.4, '#d9b75c')): van.coin(x, y + .02, z, col=c)


def shop(rng):
    """Goods beside the road on worktop and counter."""
    van.tub(-60, 0, -96, ry=PI / 2 + .1, s=.82, flavour='pistachio', fill=.72, seed=4); van.scoopjar(-82, 0, -48, s=1.22, ry=.6); van.cones(-109, 0, -90, n=8); van.cones(-108, 0, -106, n=6, seed=3); van.cloth(-58, .02, -28.6, s=.5, ry=.1, seed=2)
    van.sauce(87, 0, -20, ry=PI / 2, col='#a3202b', name=8); van.sauce(87, 0, -31, ry=PI / 2 + .2, col='#5a3218', name=9); van.coneholder(87, 0, -43, n=1, ry=PI / 2); van.cone(87, 1.4, -43, scoops=('strawberry', 'vanilla'), flake=True)
    van.sprinkles(58, 0, -14, h=12); van.flakebox(57, 0, -92, n=8); van.tub(101, 0, -100, ry=PI, s=.72, flavour='mango', lid=True); van.spill('props', [(63, -9, 2.4), (59, -5, 1.6)], .02, n=50)
    van.napkins(85, 0, 27, ry=PI); van.till(82, 0, 66, ry=PI); van.softserve(-20, 0, 180, ry=PI)
    # What can be seen of the van's own dressing from this road
    K = dict(page='room', w=.5); van.apron(-100, 80, 199, ry=PI, **K); van.permit(100, 46, -119.8, wide=15, h=20, **K); van.prices(-114.6, 63, 14, ry=PI / 2, wide=44, h=26, **K); van.notes(-114.4, 66, 58, ry=PI / 2, i=3, wide=13, h=13, **K); van.radio(-102, 57.2, 112, ry=PI / 2, **K)
    geo.add('room', 'art_van_clock', van.disc(8).at(0, 102, -118.6), '#ffffff', .6); geo.add('room', 'chrome', lathe([(7.8, 0), (8, 1.8), (9, 1.8), (9.4, 0)], 26).at(0, 0, 0, rx=PI / 2).at(0, 102, -119.9), '#e2e5e7', .3)


def movers():
    """The charm on its cord from the mirror, a little cone on beads; the dog's head was put aside in dashboard()."""
    n = len(geo.COLLECT); M = lambda m, g, t='#ffffff', w=1: geo.add('charm', m, g, t, w); M('rubber', tube([(0, .5, 0), (0, -30, 0), (0, -66, 0)], .16, 5), '#e9dcc0')
    for y, r, c in ((-52, .9, '#7fc7a6'), (-54.4, 1.2, '#f2c14e'), (-57.2, 1.4, '#e2574f'), (-60, 1.2, '#7fb6d9'), (-62.4, .9, '#f08fb0')): M('gloss', ball(r, 14, 9).at(0, y - r, 0), c)
    van.cone(0, -75.4, 0, s=.62, page='charm', scoops=('strawberry',), flake=False)


def glass():
    """Dust on the windscreen, above and beside the two arcs that the wipers keep clean."""
    (y0, z0), (y1, z1), sx = van.SCREEN; hi = math.hypot(y1 - y0, z1 - z0); X = np.linspace(-sx, sx, 61); S = lambda x, t: (x, y0 + (y1 - y0) * t, z0 + (z1 - z0) * t + .5)
    top = [min(.94, max([0.] + [(math.sqrt(66 ** 2 - (x - c) ** 2) - 3) / hi for c in (-58, 36) if abs(x - c) < 66])) for x in X]
    geo.add('room', 'clear', Geo([S(x, t) for x, u in zip(X, top) for t in (u, 1)], [(2 * i, 2 * i + 2, 2 * i + 3, 2 * i + 1) for i in range(60)]), '#cdbf9f', .1)


def build(L):
    rng = np.random.default_rng(23); rd = Road(L); track(L, rd, TRACK); track_props(L, rd, rng); spills(L, rd, rng); springs(L, rd)
    tapes(rd, rng); crossing(L, rd, rng); dashboard(rng); shop(rng); movers(); van.shell(L, 'both', skip=('hood', 'dress'), sink=False, passenger='fold', chest='shut')
    geo.COLLECT[:] = [(pg, m, g, (PAINT if pg == 'track' else '#86b3a3') if m == 'paint' and t == van.MINT else t, w, a) for pg, m, g, t, w, a in geo.COLLECT]; glass()
