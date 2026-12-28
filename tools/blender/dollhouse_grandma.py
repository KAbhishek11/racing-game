"""Grandma's House opened like a dollhouse: sewing room and stairs hall on the ground floor, the attic under the steep roof, the garden room as a glass house at the side, and the round clock tower: in the wide picture at the left, in the tall one behind the glass house, where it looks over its roof.
  OUT=/tmp/claude-502/me/places/grandma tools/blend.sh tools/blender/dollhouse_grandma.py <wide|tall> [width] [samples] [shell]
x runs along the street, y away from it, z up. The cut lies at y = 0; the walls that are left stand behind it."""
import math, os, sys
import numpy as np
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE); sys.dont_write_bytecode = True


import dollhouse as K, bpy
h = K.H
mat, at, box, beam, cyl, tube, ball, plate, lathe, tiles, clap, bricks, curtain, window, put, leaves, bush, lift = (getattr(h, n) for n in 'mat at box beam cyl tube ball plate lathe tiles clap bricks curtain window put leaves bush lift'.split())
pi, cos, sin = math.pi, math.cos, math.sin
R = np.random.default_rng(11)

T = .16                                                                       # walls and floors, as thick as they show at the cut
# Each layout: the main house from X0 to X1, its floors (name, underside, top), the roof, the glass house from G0 to G1. The tower: middle x and y (it is cut open through its middle), inner radius, floor and height of its room, height of the cone.
WIDE = dict(X0=-5.6, X1=2.2, deep=4.5, F0=.45, cells=dict(stairs=(-5.44, -1.78, .45, 3.24), sewing=(-1.62, 2.04, .45, 3.24), attic=(-5.44, 2.04, 3.46, 6.22)), knee=.42, rise=.98, G0=2.3, G1=6.05, GE=2.32, GR=3.3, tower=(-7.62, 0., 1.4, 1.3, 3.25, 2.5), chimney=.62, lamp=(7.35, -1.2, 2.75), path=(-4.3, -2.9), attic={}, wall=-4.4, walk=-6.3, road=-7.9, near=-13., cat=6.0, cx=-1.5, k=123., at=.78)
TALL = dict(X0=-4.05, X1=-.1, deep=4., F0=.4, cells=dict(stairs=(-3.89, -.26, .4, 2.6), sewing=(-3.89, -.26, 2.78, 4.72), attic=(-3.89, -.26, 4.9, 6.75)), knee=.5, rise=1.22, G0=0., G1=3.75, GE=1.95, GR=2.85, tower=(2.38, 5.4, 1.65, 3.4, 3.5, 2.6), chimney=.75, lamp=None, path=(-2.8, -1.5), wall=-10.4, walk=-12.2, road=-13.8, near=-21., cat=.55, cx=-.05, k=113., at=.602, attic=dict(pan=.1))


def paints():
    mat('siding', '#c9809d', .6, .08, .004, .3, grain=.12); mat('scale', '#b0668a', .65, .16, .008, .3); mat('roof', '#54456d', .75, .3, .014, .35, grain=.35); mat('trim', '#e6d6b8', .55, .06, 0, .36, grain=.1); mat('cut', '#d8c3a0', .8, .06, 0, .15, grain=.3, scale=30)
    mat('lit', '#ff9a3a', .6, 0, dirt=.35, glow=3.2); mat('shut', '#f7ead2', .45, .05); mat('gwhite', '#e6e6da', .4, .05, 0, .25); mat('gravel', '#c2ad8c', .95, .4, .015, grain=.6, scale=26); mat('gravelbed', '#8f7b5f', .95, 0, 0, .4, grain=1., scale=40); mat('leafd', '#5f9143', .6, .4, .03, leaf=.3); mat('board', '#a57c55', .7, .2, .01, .3, grain=.4, scale=22); mat('capstone', '#a99f8f', .9, .18, .01, .3, grain=.7)
    mat('grass', '#76a048', .7, .34, .03, leaf=.35); mat('lawn', '#456b2b', .9, 0, dirt=.4, grain=.6, scale=30); mat('asphalt', '#55525a', .95, .05, 0, .25, grain=.8, scale=60); mat('bulb', '#ffa23e', .5, .05, glow=3.2); mat('dial', '#ffd48a', .5, .03, 0, .1, glow=.9); mat('door', '#6d3f26', .6, .2, .01, .3, grain=.4, scale=16)


WARMER = dict(bake=.64, tint=(1., .77, .52), lamp=1.4, fill=.8)
def slope(c):
    """The inside of the roof: height over x."""
    z0 = c['cells']['attic'][2] + c['knee']; xm = (c['X0'] + c['X1']) / 2; hw = xm - c['X0'] - T; return xm, hw, z0, z0 + hw * c['rise']


def turned(x, y, z0, z1, r=.05): lathe('trim', [(r * 1.5, 0), (r * 1.5, .08), (r, .12), (r * .8, (z1 - z0) * .5), (r, z1 - z0 - .12), (r * 1.5, z1 - z0 - .06), (r * 1.5, z1 - z0)], x, y, z0, 12)


def main_house(c):
    X0, X1, D, F0 = c['X0'], c['X1'], c['deep'], c['F0']; xm, hw, zk, za = slope(c); a = c['cells']['attic']; r = c['rise']; low = [q for n, q in c['cells'].items() if n != 'attic']; zf = a[2]; wide = X1 - X0
    # brick foot, outer walls, floors
    bricks('brick', X0 - .04, X1 + .04, -.04, D, 0, F0 - .1); box('capstone', (X0 + X1) / 2, D / 2 - .06, F0 - .1, wide + .16, D + .16, .1, bev=.02)
    for x, s in ((X0, -1), (X1, 1)):
        box('siding', x - s * T / 2, D / 2 + .01, F0, T, D, zk - F0, bev=0); clap('siding', (x, 0 if s > 0 else D, 0), (0, s, 0), (s, 0, 0), lambda z: (0, D), F0, zk, .15)
        w = T + .06; clap('siding', (x + s * .04 - (w if s > 0 else 0), -.012, 0), (1, 0, 0), (0, -1, 0), lambda z: (0, w), F0, zk, .15)      # a strip of the front is left at either side
        for q, m in ((x + s * .05, .055), (x - s * (T + .01), .05)): box('trim', q, -.03, F0, m, .1, zk - F0, bev=.012)
    box('siding', xm, D + .06, F0, wide, .12, zk - F0, bev=0); plate('siding', [(X0, D, zk), (X1, D, zk), (xm, D, za + T * 1.3)], (0, .12, 0), 0)
    levels = sorted({q[2] for q in low if q[2] > F0 + .1} | {zf})
    for z in levels:
        under = max(q[3] for q in low if q[3] < z + .01); box('board', xm, D / 2, under, wide - .06, D, z - under, bev=0); band(X0, X1, under, z)
    for q in low:
        for s in (0, 1):
            if q[s] > X0 + .3 and q[s] < X1 - .3 and s == 1: box('trim', q[1] + T / 2, D / 2 - .01, F0, T, D, q[3] - F0, bev=.02); box('trim', q[1] + T / 2, -.03, F0, T * .55, .05, q[3] - F0, bev=.015)
    # the roof: two slopes with their cut edge to us, sealed with carved boards
    ov, zt = .42, za + T * 1.45; run = hw + T + ov; back = D + .35; V = run * math.hypot(1, r)
    for s in (-1, 1):
        e = np.array((xm + s * run, -.06, zt - run * r)); top = np.array((xm, -.06, zt)); plate('board', [e, (e[0], back, e[2]), (xm, back, zt), top], (0, 0, -.14)); tiles('roof', e + (s * .03, -.1, .03), (0, 1, 0), (-s, 0, r), back + .16, V, .2, .22, shape='scale')
        n = unit2(-s * r, 1); beam('trim', e + (0, -.05, -.1), top + (0, -.05, -.1), .09, .22, .02); beam('trim', e + (0, -.1, .03), top + (0, -.1, .03), .1, .07, .015)
        m = int(V / .15)
        for i in range(m): t = (i + .5) / m; p = e + (top - e) * t; ball('trim', p[0] - s * .13, -.075, p[2] - .2, .04, 1, 10)
        tube('trim', [e + (0, -.05, -.18), e + (s * .1, -.05, -.2), e + (s * .13, -.05, -.1), e + (s * .05, -.05, -.05)], .035, 6)
    # what is left of the front: the tip of the gable with its shingles and the round window
    box('board', xm, 1.1, a[3] - .005, 2 * (za - a[3]) / r, 2.2, .05, bev=0); box('board', xm, 1.93, a[3] - .14, 2 * (za - a[3]) / r + .2, .1, .2, bev=.01); zc = a[3] + .05; half = (za + .02 - zc) / r; plate('board', [(xm - half - .1, 0, zc), (xm + half + .1, 0, zc), (xm, 0, za + .1)], (0, .1, 0), 0); tiles('scale', (xm - half, -.015, zc + .08), (1, 0, 0), (0, 0, 1), 2 * half, za - zc - .1, .13, .15, lambda s: ((s + .1) / r, 2 * half - (s + .1) / r), .022, 'scale')
    beam('trim', (xm - half - .1, -.05, zc + .03), (xm + half + .1, -.05, zc + .03), .12, .15, .02); k = min(.3, half * .27); zo = zc + (za - zc) * .36
    for q, m, t in ((k, 'trim', .05), ): tube(m, [(xm + cos(b) * q, -.075, zo + sin(b) * q) for b in np.linspace(0, 2 * pi, 29)], t, 8)
    plate('lit', [(xm + cos(b) * k, -.07, zo + sin(b) * k) for b in np.linspace(0, 2 * pi, 25)[:-1]], (0, .02, 0), 0); [beam('trim', (xm - cos(b) * k, -.085, zo - sin(b) * k), (xm + cos(b) * k, -.085, zo + sin(b) * k), .028, .03, .004) for b in (0, pi / 2)]
    # iron ridge, finial
    n = round(back / .24)
    for i in range(n): y = -.05 + (i + .5) * back / n; cyl('iron', (xm, y, zt), (xm, y, zt + .3), .013, n=6); ball('iron', xm, y, zt + .32, .032, n=6); (tube('iron', [(xm, y, zt + .06), (xm, y + back / n / 2, zt + .22), (xm, y + back / n, zt + .06)], .011, 5) if i < n - 1 else None)
    beam('iron', (xm, -.1, zt + .06), (xm, back, zt + .06), .045); lathe('trim', [(.085, -.42), (.045, -.15), (.09, .02), (.035, .12), (.065, .22), (0, .52)], xm, -.1, zt + .1, 14)
    # chimney
    x = xm + c['chimney'] * hw * .55; bricks('brick', x - .27, x + .27, 1.7, 2.4, zt - (x - xm) * r - .4, zt + .28); box('capstone', x, 2.05, zt + .28, .7, .86, .09, bev=.02); [lathe('brick', [(.12, 0), (.09, .08), (.09, .3), (.115, .34), (.08, .36)], x, 1.86 + i * .38, zt + .37, 12) for i in (0, 1)]


def unit2(a, b): l = math.hypot(a, b); return np.array((a / l, 0, b / l))


def band(X0, X1, z0, z1):
    """Between two floors the front keeps a carved beam and a narrow skirt of roof tiles over it."""
    xm, w = (X0 + X1) / 2, X1 - X0; box('siding', xm, -.03, z0, w + .06, .1, z1 - z0, bev=0); box('trim', xm, -.045, z0, w + .1, .12, .05, bev=.012); box('trim', xm, -.09, z1 - .05, w + .14, .2, .05, bev=.015); n = round(w / .16)
    for i in range(n): box('trim', X0 + (i + .5) * w / n, -.1, z1 - .115, .07, .09, .06, bev=.008)


def arc(tx, ty, rx, ry, a0, a1, n): return [(tx + cos(a) * rx, ty + sin(a) * ry) for a in np.linspace(a0, a1, n)]
def courses(tx, ty, r, z0, z1):
    """Round brickwork."""
    lathe('mortar', [(r, z0), (r, z1)], tx, ty, 0, 48); rows = round((z1 - z0) / .09); d = (z1 - z0) / rows; n = round(2 * pi * r / .24); w = 2 * pi * r / n
    for j in range(rows):
        for i in range(n): a = (i + (j % 2) / 2) * 2 * pi / n; box('brick', tx + cos(a) * (r + .01), ty + sin(a) * (r + .01), z0 + j * d + .007, .035 + R.uniform(-.008, .008), w - .014, d - .014, rz=a, bev=.004)
def tower(c):
    """Round and whole up to the floor of its room; there the front half is lifted out, and the cone sits on what is left."""
    tx, ty, tr, zf, H, CH = c['tower']; wide = c is WIDE; f = H / 178 / (tr / 90); w = .13; ro, rb = tr + w, tr * f + w; th = zf + H + .1; foot = zf - .1 if wide else .5
    courses(tx, ty, rb + .04, 0, foot)
    if not wide:
        Q = arc(tx, ty, rb, rb, pi / 12, 2 * pi + pi / 12, 13)
        for a, b in zip(Q, Q[1:]): u = np.array((b[0] - a[0], b[1] - a[1], 0)); L = np.linalg.norm(u); u /= L; clap('siding', (*a, 0), u, (u[1], -u[0], 0), lambda z, L=L: (0, L), foot, zf - .1, .14); cyl('trim', (*a, foot), (*a, zf - .1), .045, n=8)
        plate('siding', [(*q, foot) for q in Q[:-1]], (0, 0, zf - .1 - foot), 0)
    lathe('capstone' if wide else 'trim', [(0, -.1), (rb + .16, -.1), (rb + .18, -.05), (rb + .16, 0), (0, 0)], tx, ty, zf - .008, 48)
    # the half that stays: boards outside, two cut edges, white posts on them
    Q = arc(tx, ty, ro, rb, 0, pi, 9)
    for a, b in zip(Q, Q[1:]): u = np.array((b[0] - a[0], b[1] - a[1], 0)); L = np.linalg.norm(u); u /= L; clap('siding', (*a, 0), u, (u[1], -u[0], 0), lambda z, L=L: (0, L), zf, th, .14); put('siding', [(*a, zf), (*b, zf), (*b, th), (*a, th)], [(0, 1, 2, 3)]); cyl('trim', (*a, zf), (*a, th), .04, n=8)
    for s in (-1, 1): box('trim', tx + s * (tr + w / 2 + .01), ty - .02, zf, w + .04, .1, th - zf, bev=.015); lathe('trim', [(.12, 0), (.12, .1), (.085, .13), (.085, H - .16), (.12, H - .12), (.12, H + .08)], tx + s * (tr + w / 2 + .02), ty - .05, zf, 14)
    A = arc(tx, ty, ro + .02, rb + .02, 0, pi, 25); plate('board', [(*q, th - .06) for q in A], (0, 0, .06), 0); lathe('trim', [(0, 0), (ro + .1, 0), (ro + .1, .16), (0, .16)], tx, ty, th - .02, 48)
    for i in range(28): a = i * 2 * pi / 28; box('trim', tx + cos(a) * (ro + .13), ty + sin(a) * (ro + .13), th - .08, .14, .055, .18, rz=a)
    th += .12; cr = ro + .32; rows = 16; lathe('roof', [(cr - .03, 0), (0, CH - .03)], tx, ty, th + .02, 32); lathe('trim', [(0, 0), (cr, 0), (cr, .08)], tx, ty, th - .03, 48)
    for j in range(rows):
        s0, s1 = j / rows, min(.995, (j + 1.35) / rows); r0, r1 = cr * (1 - s0) + .035, cr * (1 - s1) + .008; n = max(6, round(2 * pi * r0 / .2)); da = 2 * pi / n; z0, z1 = th + .05 + CH * s0, th + .05 + CH * s1
        for i in range(n): a = (i + (j % 2) / 2) * da; g = da * .47; C = lambda b, r, z: (tx + cos(b) * r, ty + sin(b) * r, z); zz = (z1 - z0); put('roof', [C(a - g, r0 - (r0 - r1) * .25, z0 + zz * .25), C(a - g * .6, r0 - (r0 - r1) * .06, z0 + zz * .06), C(a, r0, z0), C(a + g * .6, r0 - (r0 - r1) * .06, z0 + zz * .06), C(a + g, r0 - (r0 - r1) * .25, z0 + zz * .25), C(a + g, r1, z1), C(a - g, r1, z1), C(a, r0 - .04, z0)], [(0, 1, 2, 3, 4, 5, 6), (2, 1, 7), (3, 2, 7)])
    # the clock looks out of the roof
    k, zc = .4, th + .66; y0, y1 = ty - cr * (1 - .1) - .06, ty - .3
    with at(tx, y0, zc):
        box('trim', 0, (y1 - y0) / 2, -.55, .98, y1 - y0, .98, bev=.015); plate('trim', [(-.49, 0, .43), (.49, 0, .43), (0, 0, .86)], (0, y1 - y0, 0), 0)
        for s in (-1, 1): o = np.array((s * .62, -.12, .33)); v = np.array((-s * .62, 0, .6)); plate('board', [o, o + (0, y1 - y0, 0), o + v + (0, y1 - y0, 0), o + v], (0, 0, .05), 0); tiles('roof', o + (0, 0, .06), (0, 1, 0), v, y1 - y0, np.linalg.norm(v), .14, .15, shape='scale'); beam('trim', o + (0, -.03, 0), o + v + (0, -.03, 0), .05, .11)
        disc = lambda q: [(cos(b) * q, 0, sin(b) * q) for b in np.linspace(0, 2 * pi, 41)[:-1]]
        with at(0, -.03, 0): plate('dial', disc(k), (0, .03, 0), 0); tube('brass', [(x, -.02, z) for x, _, z in (*disc(k), disc(k)[0])], .035, 8)
        for i in range(12): b = i * pi / 6; beam('iron', (cos(b) * k * .72, -.045, sin(b) * k * .72), (cos(b) * k * .86, -.045, sin(b) * k * .86), .035 if i % 3 == 0 else .02, .012, 0)
        for b, q, t in ((pi / 2 - 10.15 * pi / 6, .2, .036), (pi / 2 - 9 * pi / 30, .3, .026)): beam('iron', (-cos(b) * .05, -.06, -sin(b) * .05), (cos(b) * q, -.06, sin(b) * q), t, .012, 0)
    lathe('brass', [(.08, 0), (.045, .1), (.09, .19), (.025, .28)], tx, ty, th + CH, 12); cyl('iron', (tx, ty, th + CH + .15), (tx, ty, th + CH + .75), .015)
    with at(tx, ty, th + CH + .68, rz=.2, k=.62): cyl('brass', (-.45, 0, 0), (.4, 0, 0), .014); plate('brass', [(.4, -.01, -.08), (.58, -.01, 0), (.4, -.01, .08)], (0, .02, 0), 0); plate('brass', [(-.22, -.01, .02), (.12, -.01, .02), (.2, -.01, .22), (.1, -.01, .34), (.03, -.01, .2), (-.12, -.01, .16), (-.32, -.01, .36), (-.34, -.01, .14)], (0, .02, 0), 0)
    if wide:                                                                  # the passage to the house, a low arched door in the foot, a rose
        X0 = c['X0']; x = tx + ro - .1; box('siding', (x + X0) / 2, .75, 0, X0 - x + .1, .2, 3.3, bev=0); clap('siding', (x, .64, 0), (1, 0, 0), (0, -1, 0), lambda z: (0, X0 - x), .1, 3.3, .15)
        y = ty - rb - .09; D = [(-.3, 0), (.3, 0), (.3, .62), *[(cos(b) * .3, .62 + sin(b) * .3) for b in np.linspace(0, pi, 13)[1:-1]], (-.3, .62)]
        with at(tx, y, .06): plate('capstone', [(p * 1.3, 0, q * 1.12) for p, q in D], (0, .2, 0), .01); plate('door', [(p, -.03, q) for p, q in D], (0, .1, 0), .006); [box('door', -.2 + i * .1, -.045, .02, .008, .02, .8, bev=0) for i in range(5)]; [beam('iron', (-.28, -.05, q), (.12, -.05, q), .03, .01, 0) for q in (.2, .6)]; ball('iron', .2, -.06, .42, .03, n=8)
        for s, z in ((-1, .0), (1, .0)): box('stone', tx, y - .16, 0, .8, .3, .06, bev=.02)
        climber([(tx + .75, y + .22, .1), (tx + .95, y + .38, .6), (tx + 1.2, y + .7, 1.1), (tx + 1.5, y + 1.25, 1.6), (tx + 1.62, ty - .16, 2.3), (tx + 1.58, ty - .16, 3.0)], .11, 26, ('f_pink', 'f_white'))
        for b in np.linspace(pi * 1.12, pi * 1.88, 9):
            if abs(b - pi * 1.5) > .28: roses(tx + cos(b) * (rb + .32), ty + sin(b) * (rb + .32), .24, R.uniform(.13, .2), (('f_pink', 'f_rose'), ('f_red', 'f_pink'), ('f_white', 'f_rose'))[R.integers(3)], 9)


def glass_house(c):
    """Slim white iron on a brick foot. The front panes and bars are out; posts and roof ribs stay."""
    a0, a1, F0, h_, zt, D = c['G0'], c['G1'], c['F0'], c['GE'], c['GR'], c['deep'] * .9; b0, b1 = 0., D; mx, my = (a0 + a1) / 2, (b0 + b1) / 2; bricks('brick', a0 + .02, a1, b0 - .03, b1, 0, F0 - .1); box('capstone', mx, my, F0 - .1, a1 - a0 + .1, D + .14, .1, bev=.02)
    I = 'gwhite'; C = [(a0, b0), (a1, b0), (a1, b1), (a0, b1)]; e = min(.95, (a1 - a0) * .24); r0, r1 = (mx - e, my), (mx + e, my); Z = h_ + .06
    for x, y in C: box(I, x, y, F0, .11, .11, h_ - F0, bev=.012); lathe(I, [(.09, 0), (.09, .06), (.055, .1), (.055, .14)], x, y, F0, 10)
    for (a, b), front in (((C[0], C[1]), 1), ((C[1], C[2]), 0), ((C[2], C[3]), 0)):
        L = math.dist(a, b); n = round(L / .42); beam(I, (*a, h_), (*b, h_), .11, .12); beam(I, (*a, h_ + .1), (*b, h_ + .1), .17, .05)
        if front:                                                             # a row of iron arches under the eaves, high enough to leave the room open
            for i in range(n): x = a[0] + (i + .5) * L / n; w = L / n / 2; tube(I, [(x + cos(t) * w, b0, h_ - .24 + sin(t) * .17) for t in np.linspace(0, pi, 9)], .012, 5); cyl(I, (x + w, b0, h_ - .25), (x + w, b0, h_), .012, n=5) if i < n - 1 else None
            continue
        for i in range(1, n): p = (a[0] + (b[0] - a[0]) * i / n, a[1] + (b[1] - a[1]) * i / n); box(I, *p, F0, .04, .045, h_ - F0, bev=.006)
        put('glass', [(*a, F0), (*b, F0), (*b, h_), (*a, h_)], [(0, 1, 2, 3)])
    for a, b, p, q in ((C[0], C[1], r1, r0), (C[2], C[3], r0, r1), (C[1], C[2], r1, r1), (C[3], C[0], r0, r0)):
        put('glass', [(*a, Z), (*b, Z), (*p, zt), (*q, zt)] if p != q else [(*a, Z), (*b, Z), (*p, zt)], [(0, 1, 2, 3) if p != q else (0, 1, 2)]); n = round(math.dist(a, b) / .42)
        for i in range(n + 1): t = i / n; u = np.array((*a, Z)) * (1 - t) + np.array((*b, Z)) * t; v = np.array((*q, zt)) * (1 - t) + np.array((*p, zt)) * t; beam(I, u, v, .03 if 0 < i < n else .065, .045, .004)
        for t in (.36, .7): beam(I, np.array((*a, Z)) * (1 - t) + np.array((*q, zt)) * t, np.array((*b, Z)) * (1 - t) + np.array((*p, zt)) * t, .028, .035, .004)
    n = 9; [(cyl(I, (mx - e + i * 2 * e / n, my, zt), (mx - e + i * 2 * e / n, my, zt + .22), .011, n=5), tube(I, [(mx - e + (i + t) * 2 * e / n, my, zt + .05 + .13 * sin(t * pi)) for t in np.linspace(0, 1, 6)], .009, 5)) for i in range(n)]; beam(I, (mx - e - .05, my, zt + .03), (mx + e + .05, my, zt + .03), .07); [lathe(I, [(.05, 0), (.025, .1), (.055, .2), (0, .48)], x, my, zt + .04, 10) for x in (mx - e, mx + e)]


# ---------------------------------------------------------------- the garden
def rose(x, y, z, r, m):
    """An old, full rose: petals in rings round a closed heart."""
    ball(m, x, y, z, r * .5, 1, 7); s = R.uniform(0, 6); t = np.array((x, y, z))
    for ring_, (n, q, up, w) in enumerate(((3, .45, .32, .5), (5, .75, .12, .55), (6, 1., -.12, .55))):
        for i in range(n):
            a = s + ring_ * .7 + i * 2 * pi / n; o = np.array((cos(a), sin(a), 0)); l = np.array((-sin(a), cos(a), 0)); put(m, [t + r * (o * q * .3 - l * w * .4 + (0, 0, up - .35)), t + r * (o * q * .3 + l * w * .4 + (0, 0, up - .35)), t + r * (o * q + l * w * .55 + (0, 0, up + .1)), t + r * (o * q * 1.12 + (0, 0, up + .2)), t + r * (o * q - l * w * .55 + (0, 0, up + .1))], [(0, 1, 2, 3, 4)])
def roses(x, y, r, hh, ms, k=14, z=0., leaf='leafd'):
    ball('dark', x, y, z + hh * .8, r * .8, hh / r * .9, 10); leaves(leaf, (x, y, z + hh * .85), (r, r, hh * .9), int(1000 * r * (r + hh)), .055, -.6)
    for i in range(k): a, e = R.uniform(pi, 2 * pi) if i % 3 else R.uniform(0, 2 * pi), R.uniform(.0, 1.4); rose(x + cos(a) * cos(e) * r * 1.02, y + sin(a) * cos(e) * r * 1.02, z + hh * .85 + sin(e) * hh * .93, R.uniform(.045, .075), ms[i % len(ms)])
def climber(pts, w, n, ms, every=5):
    """A rose that has grown along something."""
    P = [np.array(p, float) for p in pts]; tube('bark', P, .022, 6)
    for p, q in zip(P, P[1:]):
        for t in np.arange(0, 1, .16 / max(np.linalg.norm(q - p), .01)):
            o = p + (q - p) * t; leaves('leafd' if R.random() < .5 else 'leaf', o, (w, w * .7, w), n, .05)
            if R.random() < .8: a = R.uniform(0, 2 * pi); rose(o[0] + cos(a) * w * .8, o[1] - w * .7, o[2] + sin(a) * w * .8, R.uniform(.045, .07), ms[R.integers(len(ms))])
def grass(n, x, y, ok, hh=.1, m='grass'): h.lawn(ok, n, hh, m, x, y)
def lamp(x, y, H=2.7, on=None):
    if on is not None: lathe('iron', [(.13, 0), (.13, .04), (.05, .08), (.04, .2), (.08, .26)], x, y, on, 14); H = on + .26
    else: lathe('iron', [(.2, 0), (.2, .1), (.13, .16), (.12, .42), (.075, .5), (.06, .6), (.045, 1.0), (.04, H - .25), (.07, H - .2), (.04, H - .1), (.11, H)], x, y, 0, 14); cyl('iron', (x - .3, y, H - .32), (x + .3, y, H - .32), .016, n=6) if on is None else None; [ball('iron', x + s * .3, y, H - .32, .03, n=6) for s in (-1, 1) if on is None]
    b, t = .1, .165
    for a in range(4): q = pi / 4 + a * pi / 2; p = (cos(q), sin(q)); w = (cos(q + pi / 2), sin(q + pi / 2)); beam('iron', (x + p[0] * b, y + p[1] * b, H), (x + p[0] * t, y + p[1] * t, H + .4), .018); put('glass', [(x + p[0] * b, y + p[1] * b, H), (x + w[0] * b, y + w[1] * b, H), (x + w[0] * t, y + w[1] * t, H + .4), (x + p[0] * t, y + p[1] * t, H + .4)], [(0, 1, 2, 3)])
    ball('bulb', x, y, H + .2, .05, 1.5, 10); lathe('iron', [(.24, .4), (.2, .45), (.1, .56), (.06, .6), (.06, .66), (.02, .7), (0, .8)], x, y, H, 4); return (x, y, H + .2)


def garden(c, tall):
    X0, X1, G0, G1 = c['X0'], c['X1'], c['G0'], c['G1']; p0, p1 = c['path']; far, near, wall, walk, road = 15., c['near'], c['wall'], c['walk'], c['road']; pink, red, pale = ('f_pink', 'f_rose'), ('f_red', 'f_pink'), ('f_white', 'f_rose'); pm, pw = (p0 + p1) / 2, (p1 - p0) / 2; bend = .9 if tall else .35; w = pi / (-wall) * (2 if tall else 1)
    px = lambda y: bend * np.sin((np.minimum(y, -.6) + .6) * w) * np.clip((-y - .6) / 1.5, 0, 1); put('lawn', [(-70, walk, 0), (70, walk, 0), (70, 90, 0), (-70, 90, 0)], [(0, 1, 2, 3)])
    # gravel path: a bed, and stones lying in it
    Y = np.linspace(walk, -.35, 60); plate_strip('gravelbed', [(p0 + px(y), y) for y in Y], [(p1 + px(y), y) for y in Y], .012); n = 26000 if tall else 16000; y = walk + (R.uniform(0, 1, n)) * (-.4 - walk); x = p0 + R.uniform(0, 1, n) * (p1 - p0); stones('gravel', x + px(y), y, R.uniform(.012, .03, n))
    for s, q in ((-1, p0), (1, p1)): [box('capstone', q + float(px(y_)) + s * .05, y_, -.02, .09, .2, .1 + R.uniform(-.015, .015), rz=R.uniform(-.1, .1) - math.atan(float(px(y_ + .1) - px(y_ - .1)) / .2), bev=.025) for y_ in np.arange(walk, -.7, .23)]
    out = lambda x, y: (np.abs(x - pm - px(y)) > pw + .09) & ~((x > X0) & (x < G1) & (y > -.05) & (y < c['deep'])) & (np.hypot(x - c['tower'][0], y - c['tower'][1]) > c['tower'][2] + .3)
    grass(230000 if tall else 150000, (-7.5, 7.5) if tall else (-12.5, 10.), (walk, 1.), out, .085); grass(60000, (-14, 14), (1., far), out, .16)
    # pavement, kerb and road
    put('mortar', [(-40, road, .01), (40, road, .01), (40, walk, .01), (-40, walk, .01)], [(0, 1, 2, 3)]); m = 3; d = (walk - road - .2) / m
    for j in range(m): x = -14. + (j % 2) * .35; [box('paving', x + (i + .5) * .7, road + .2 + (j + .5) * d, -.03, .685, d - .015, .075 + R.uniform(-.005, .005), rz=R.uniform(-.004, .004), bev=.012) for i in range(40)]
    [box('kerb', -14 + (i + .5) * .9, road + .1, -.15, .885, .2, .19, bev=.03) for i in range(32)]; put('asphalt', [(-60, -60, -.1), (60, -60, -.1), (60, road, -.1), (-60, road, -.1)], [(0, 1, 2, 3)])
    # steps up to the hall
    for i, (d, z) in enumerate(((.95, .13), (.65, .26), (.35, .36))): box('stone', pm, -d / 2 - .02, 0, p1 - p0 - .1 + .25 * (2 - i) * .4, d, z, bev=.025)
    for s, q in ((-1, p0 - .1), (1, p1 + .1)): lathe('brick', [(0, 0), (.09, 0), (.13, .16), (.145, .16), (.145, .2), (.11, .2), (0, .18)], q + s * .12, -.6, 0, 18); roses(q + s * .12, -.6, .18, .12, pale if s < 0 else red, 9, .16)
    # roses along the brick foot, low enough to stay out of the rooms
    x = X0 + .1
    while x < G1:
        if not (p0 - .45 < x < p1 + .45): roses(x, -.42 + R.uniform(-.08, .08), .24, R.uniform(.11, .17), (pink, red, pale)[R.integers(3)], 9)
        x += R.uniform(.34, .5)
    # low garden wall of old brick with a stone cap. The cat on it comes from cat_pictures.py; no roses grow at c['cat']
    g = float(px(wall)); H_ = .46; PH = .66 if tall else .54
    for a, b in ((-13., p0 + g - .3), (p1 + g + .3, 13.)):
        bricks('brick', a, b, wall - .13, wall + .13, 0, H_, .075, .22); n = round((b - a) / .5); [box('capstone', a + (i + .5) * (b - a) / n, wall, H_, (b - a) / n - .012, .36, .06, rz=R.uniform(-.01, .01), bev=.02) for i in range(n)]
    lamps = []
    for q in (p0 + g - .17, p1 + g + .17):
        bricks('brick', q - .17, q + .17, wall - .17, wall + .17, 0, PH, .075, .17); box('capstone', q, wall, PH, .46, .46, .07, bev=.025)
        if tall:
            with at(q, wall, .73, k=.62): e = lamp(0, 0, 0, 0)
            lamps.append((q, wall, .73 + e[2] * .62))
        else: ball('capstone', q, wall, PH + .15, .1, 1, 16)
    for i in range(22 if tall else 26):
        q = R.uniform(-9, 9); y = wall + .5 + R.uniform(-.05, .3)
        if p0 + g - .6 < q < p1 + g + .6 or abs(q - c['cat']) < .5: continue
        roses(q, y, R.uniform(.22, .32), R.uniform(.2, .3), (pink, red, pale)[i % 3], 14)
    if tall:                                                                  # the deep front garden: beds either side of the path, a bird bath
        for x, y, r in ((.6, -4.2, .42), (1.3, -4.6, .46), (2.1, -4.3, .4), (2.9, -4.7, .46), (3.6, -4.3, .42), (1.7, -5.4, .42), (2.6, -5.6, .44), (-3.9, -3.2, .34), (-4.3, -4.6, .4), (-3.9, -7.6, .4), (-4.4, -8.4, .42), (3.4, -8.3, .36), (2.6, -8.9, .34)): roses(x, y, r, r * .72, (pink, red, pale)[R.integers(3)], 26)
        lathe('stone', [(.26, 0), (.26, .08), (.12, .14), (.09, .5), (.16, .58), (.38, .66), (.4, .74), (.33, .72), (0, .69)], 1.35, -7.4, 0, 24); lathe('water', [(0, .725), (.33, .725)], 1.35, -7.4, 0, 24); h.bird(1.52, -7.4, .74, 'blue', 2.4, .6)
    for x0, x1 in ((-13, X0 - .6), (G1 + .1, 13)): h.picket((x0, 3.2), (x1, 3.2), .85)
    # trees and hedges behind, darker, so that the lettering can stand before them
    for x, y, H, r, m in ((-9.6, 7, 5.4, 1.9, 'leafd'), (-12.6, 9.5, 7.2, 2.6, 'leafd'), (-7.4, 12, 5.0, 1.7, 'leafd'), (9.6, 8, 5.0, 1.9, 'leafd'), (12.6, 10, 7.4, 2.7, 'leafd'), (17, 14, 8, 3, 'leafd'), (-17, 14, 8, 3, 'leafd')): big_tree(x, y, H, r, m, R.uniform(-.4, .4))
    for x in np.arange(-20, 20.1, 1.05): bush(x, 13 + R.uniform(-.3, .3), .85, 1.3, m='leafd', n=1100, size=.12)
    for i, x in enumerate(np.linspace(-24, 24, 13)): big_tree(x + R.uniform(-1, 1), 22 + R.uniform(-2, 2), R.uniform(4.6, 7.4) * (1 if abs(x) > 6 else .8), R.uniform(1.9, 2.8), 'leafd', R.uniform(-.5, .5))
    if c['lamp']: lamps.append(lamp(*c['lamp']))
    for x, y, z in lamps: l = K.lamp(x, y - .02, z, 14, .06); K.LAMPS.remove(l)   # the street stays the same when the rooms go dark


def big_tree(x, y, H, r, m='leafd', lean=.3):
    """An old garden tree: a forked trunk and a loose crown of many uneven heaps with gaps of sky between them."""
    top = np.array((x + lean, y, H * .55)); tube('bark', [(x, y, -.1), (x + lean * .2, y, H * .2), (x + lean * .7, y + .05, H * .4), top], H * .032, 10); lathe('bark', [(H * .07, 0), (H * .045, .15), (H * .034, .5)], x, y, 0, 12); mid = np.array((x + lean, y, H * .7))
    for i in range(24):
        a = i * 2.4; q = math.sqrt((i + .5) / 24); up = R.uniform(-.75, 1) * math.sqrt(max(0, 1.05 - q * q)); o = mid + np.array((cos(a) * q * r, sin(a) * q * r * .8, up * H * .33)); k = r * R.uniform(.26, .42) * (1.15 - .4 * q)
        tube('bark', [top + (0, 0, -H * .12), (top + o) / 2 + (0, 0, -.1), o], .035, 6); ball('dark', *o, k * .6, .8, 8); leaves(m, o, (k, k, k * .78), int(2600 * k * k) + 260, .075); leaves(m, o, (k * 1.3, k * 1.3, k), int(700 * k * k) + 90, .07)


def plate_strip(m, a, b, z): v = [(*p, z) for p in a] + [(*p, z) for p in b]; n = len(a); put(m, v, [(i, i + n, i + n + 1, i + 1) for i in range(n - 1)])
def stones(m, x, y, r):
    """Many small pebbles in one go."""
    n = len(x); O = np.array([(1, 0, 0), (0, 1, 0), (-1, 0, 0), (0, -1, 0), (0, 0, .7), (0, 0, -.7)], float); F = np.array([(0, 1, 4), (1, 2, 4), (2, 3, 4), (3, 0, 4), (1, 0, 5), (2, 1, 5), (3, 2, 5), (0, 3, 5)]); a = R.uniform(0, 6.3, n); s = R.uniform(.7, 1.3, (n, 1, 3)); v = O[None] * s * r[:, None, None]; c_, s_ = np.cos(a)[:, None], np.sin(a)[:, None]
    v = np.stack([v[..., 0] * c_ - v[..., 1] * s_ + x[:, None], v[..., 0] * s_ + v[..., 1] * c_ + y[:, None], v[..., 2] + .015], -1).reshape(-1, 3); put(m, v, (F[None] + np.arange(n)[:, None, None] * 6).reshape(-1, 3).tolist(), 0, True)


# ---------------------------------------------------------------- the rooms in their places
def under(fs):
    """While a room is read, also cuts it along slanting planes: f(points) <= 0 stays."""
    plain = K.clip
    def cut(T, axis, sign, v):
        T = plain(T, axis, sign, v)
        for q in fs: T = plain(np.concatenate([T, q(T)[..., None]], -1), T.shape[-1], 1, 0.)[..., :-1]
        return T
    return plain, cut


def clock_room(c):
    """Half of the round room, looked into through the middle; dusk stands round its wall behind the windows."""
    tx, ty, tr, z, H, _ = c['tower']; race = os.environ.get('STAND_IN', 'tower'); more = dict(cut=90 * 1.6 - 2.5, clear=0) if race == 'tower' else {}
    read = K._read
    def whole(q):                                                             # the pendulum hangs right in the cut: a little further back it stays whole
        P = read(q)
        for (page, _), T in P.items(): T[..., 2] -= 9 * (page == 'pendulum')
        return P
    K._read = whole
    try: K.room(K.cell('tower', tx - tr, tx + tr, z, z + H, y=ty), race, look='-z', wall=8, stretch=.2, **WARMER, **more)
    finally: K._read = read
    for o in [o for o in bpy.data.objects if o.name.startswith(f'{race}/sky')]: K.ROOMMATS[:] = [q for q in K.ROOMMATS if not q['m'].name.startswith(f'{race}/sky')]; bpy.data.objects.remove(o); Q = arc(tx, ty, tr + .1, 90 * H / 178 + .1, 0, pi, 17); K._sheets(race, 'sky', [[(*a, z), (*b, z), (*b, z + H), (*a, z + H)] for a, b in zip(Q, Q[1:])])


def rooms(c, tall):
    xm, hw, zk, za = slope(c); q = c['cells']; r = c['rise']; a = q['attic']; f = lambda z: min(hw, (za - z) / r)
    K.room(K.cell('sewing', *q['sewing']), 'sewing', look='-z', wall=8, **WARMER, **c.get('sewing', {}))
    near = [[-104, 166, -1, 50, 42, 91]]; A = K.cell('attic', *a, outline=[(xm - f(a[3]), a[3]), (xm + f(a[3]), a[3]), (a[1], zk), (a[1], a[2]), (a[0], a[2]), (a[0], zk)]); k = (a[3] - a[2]) / 130; kx = (a[1] - a[0]) / 390
    plain, K.clip = under([lambda T: T[..., 1] + 1.178 * T[..., 2] - 122] + [lambda T, s=s: T[..., 1] * k + a[2] + r * kx * s * T[..., 0] - za + .01 for s in (-1, 1)])
    try: K.room(A, 'attic', look='-z', clear=0, wall=8, fill=0, drop=near, **c.get('attic', {}))
    finally: K.clip = plain
    o = bpy.data.objects.get('attic/sky')
    if o: K.ROOMMATS[:] = [q for q in K.ROOMMATS if not q['m'].name.startswith(('attic/sky', 'attic/side'))]; [bpy.data.objects.remove(p) for p in list(bpy.data.objects) if p.name.startswith('attic/side')]; y = max(v.co.y for v in o.data.vertices); bpy.data.objects.remove(o); K._sheets('attic', 'sky', [[(xm - hw, y, a[2]), (xm + hw, y, a[2]), (xm + hw, y, zk), (xm - hw, y, zk)], [(xm - hw, y, zk), (xm + hw, y, zk), (xm + .1, y, za - .1), (xm - .1, y, za - .1)]])
    K.room(K.cell('stairs', *q['stairs']), 'stairs', look='-z', wall=8, **WARMER, **c.get('stairs', {}))
    clock_room(c)
    G = K.cell('garden', c['G0'] + .06, c['G1'] - .06, c['F0'], c['GE'], outline=None); K.room(G, 'garden', look='-z', wall=4, tint=(1., .76, .48), fill=1.6, **c.get('garden', {})); m, e = (c['G0'] + c['G1']) / 2, min(.95, (c['G1'] - c['G0']) * .24)
    G['outline'] = [(m - e, c['GR'] - .04), (m + e, c['GR'] - .04), (c['G1'], c['GE'] + .06), (c['G1'], c['F0']), (c['G0'], c['F0']), (c['G0'], c['GE'] + .06)]
    side = [o for o in bpy.data.objects if o.name.startswith('garden/side')]
    if side:                                                                   # the right wall is glass as well: panes to the dusk between slim ribs
        K.ROOMMATS[:] = [q for q in K.ROOMMATS if not q['m'].name.startswith('garden/side')]; [bpy.data.objects.remove(o) for o in side]; x, D = c['G1'] - .1, G['depth']; mat('rib', '#7fa08a', .45, .05)
        for i in range(9): box('rib', x, .12 + i * (D - .15) / 8, c['F0'], .035, .05, c['GE'] - c['F0'], bev=.006)
        for z in (.42, 1.45): beam('rib', (x, 0, c['F0'] + z), (x, D, c['F0'] + z), .035, .045, .004)
        box('rib', x, D / 2, c['F0'], .03, D, .42, bev=0)
    for q in K.ROOMMATS:
        if q['m'].name.startswith('garden/sky'): q['own'], q['off'] = .33, .16                 # dusk behind the panes, so that the lamps inside win
    for i in range(7): t = (i + .5) / 7; bush(c['G0'] + .3 + t * (c['G1'] - c['G0'] - .6), G['depth'] - .45 - .25 * (i % 2), .2, R.uniform(.22, .4), c['F0'], 'leaf2' if i % 2 else 'leaf', (('f_orange', 'f_yellow'), ('f_violet', 'f_white'), ('f_pink', 'f_red'))[i % 3], size=.075, k=10)
    K.lamp(xm - hw * .35, 1.6, a[2] + (a[3] - a[2]) * .72, 60, .12); K.lamp(xm + hw * .4, 1.3, a[2] + (a[3] - a[2]) * .6, 50, .12)


def fairy(P, r=.028):
    """Little bulbs on a wire. They go out with the rooms."""
    tube('iron', P, .006, 4)
    if 'fairy' not in K.STATE['made']:
        m = bpy.data.materials.new('fairy'); m.use_nodes = True; p = m.node_tree.nodes['Principled BSDF']; p.inputs['Base Color'].default_value = (.2, .15, .1, 1); p.inputs['Emission Color'].default_value = (1, .4, .08, 1); m.cycles.emission_sampling = 'NONE'; K.ROOMMATS.append(dict(m=m, bake=None, own=2.4, off=.05, p=p)); K.STATE['made']['fairy'] = m
    for x, y, z in P[1:-1:2]: ball('fairy', x, y, z - .035, r, 1.25, 8)
def evening(c):
    """The glass house is lit for a feast: strings of bulbs under the ribs."""
    a, b, z, zt = c['G0'] + .1, c['G1'] - .1, c['GE'], c['GR']; m = (a + b) / 2
    for y, d in ((.55, .2), (1.7, .26), (2.8, .2)):
        fairy([(a + (b - a) * t, y, z + .02 + (zt - z) * .32 * (1 - abs(2 * t - 1)) - d * 1.2 * abs(sin(t * 3 * pi))) for t in np.linspace(0, 1, 43)])
        [K.lamp(x, y, z - .25, 42, .14) for x in (a + (b - a) * .25, a + (b - a) * .75)]
    [K.lamp(m + k * (b - a) * .2, 1.7, z + .4, 14, .1) for k in (-1, 1)]


def main():
    a = sys.argv[sys.argv.index('--') + 1:]; kinds = a[0].split(','); px = int(a[1]) if len(a) > 1 else 640; spp = int(a[2]) if len(a) > 2 else 24; more = a[3:]
    for kind in kinds:
        tall = kind == 'tall'; c = TALL if tall else WIDE; global R; R = np.random.default_rng(11); K.start(); paints(); K.sky(strength=1.25); K.sun(); main_house(c); tower(c); glass_house(c); garden(c, tall); rooms(c, tall); evening(c)
        K.camera(kind, cx=c['cx'], width=(1080 if tall else 2560) / c['k'], z=0, at=c['at'], down=6, lens=60, blur=.0); K.shoot('grandma', kind, px, spp, exposure=.42, look='AgX - Medium High Contrast', final='final' in more, web='final' in more or 'web' in more, off='lit' not in more)
if __name__ == '__main__': main()
