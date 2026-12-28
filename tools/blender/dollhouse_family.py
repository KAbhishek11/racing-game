"""The Family Home with its front open: the yellow house of tools/blender/houses.py, five game rooms inside. In the wide picture the garage stands at its right, in the tall one it lies under the house, on the level of the street.
  OUT=/tmp/claude-502/me/places/family tools/blend.sh tools/blender/dollhouse_family.py [wide,tall] [try width|final] [samples]"""
import math, os, sys
import numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import dollhouse as K
H = K.H; box, cyl, plate, tiles, beam, at = H.box, H.cyl, H.plate, H.tiles, H.beam, H.at
pi, cos, sin = math.pi, math.cos, math.sin
arg = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []; KINDS = (arg[0] if arg else 'wide').split(','); PX = arg[1] if len(arg) > 1 else '640'; SPP = int(arg[2]) if len(arg) > 2 else 24

# The house stands with its open front in y = 0, middle at x = 0.
XW, G0, G1, U0, U1, XE = 4.42, .42, 2.92, 3.12, 5.44, 5.82    # half its width, ground floor, upper floor, top of the walls
DEEP, RISE, LIP = 4.6, 1.45, .38
T = .37; DOOR = -2.2
# The garage's open front (x0, x1, floor, ceiling) and the height of the ground in either picture.
GARAGE = {'wide': (4.72, 7.98, .18, 2.12), 'tall': (-.86, XW - T, -2.38, -.32)}; LOW = {'wide': 0., 'tall': -2.62}


def rooms(kind):
    K.room(K.cell('dining', -XW + T, -.08, G0, G1), 'dining', wall=7, look='-x', clear=40, lamp=1.4, drop=[[100, 245, -60, 140, 85, 205], [100, 245, -93, 60, -70, 70]])
    K.room(K.cell('living', .08, XW - T, U0, U1), 'living', wall=7, look='-z', clear=40, pan=-.75, drop=[[-140, -60, -1, 50, -50, 97], [-60, 60, -1, 60, 60, 97], [56, 90, -1, 26, 76, 97]])
    K.room(K.cell('bedroom', -XW + T, -.08, U0, U1), 'bedroom', wall=7, look='-z', pan=-.1)
    c = K.cell('garage', *GARAGE[kind]); K.label(c, 0, .36); K.room(c, os.environ.get('STAND_IN', 'garage'), wall=7, look='-z', stretch=.15, bake=.78, tint=(1., .8, .58), drop=[[-191, 191, -1, 149, 98, 151], [-100, 0, -1, 149, 84, 151], *([[134, 191, -1, 149, -36, 101]] if kind == 'wide' else [])])   # what stands at the front would hide the bench
    K.room(K.cell('kitchen', .08, XW - T, G0, G1), 'kitchen', wall=7, look='-z', clear=10, cut=77, stretch=.06, drop=[[-262, 150, -93, 152, 135, 246]])


def frame(c):
    """White round a cut opening, a wooden nosing under its floor."""
    x0, x1, z0, z1 = c['x0'], c['x1'], c['z0'], c['z1']
    for x in (x0, x1): box('white', x + (.02 if x == x1 else -.02), -.02, z0, .05, .07, z1 - z0, bev=.008)
    box('white', (x0 + x1) / 2, -.02, z1, x1 - x0 + .09, .07, .05, bev=.008); box('board' if c['name'] != 'garage' else 'kerb', (x0 + x1) / 2, -.045, z0 - .055, x1 - x0 + .09, .13, .055, bev=.012)


def house(kind):
    g = GARAGE[kind]; K.walls(-XW, XW, G0 - .1, XE, m='cut')
    # the cut edges: a white frame round each opening, floors with a wooden nosing, brick base
    for c in K.CELLS: frame(c)
    H.clap('siding', (-XW, .0, 0), (1, 0, 0), (0, -1, 0), lambda z: (T, 2 * XW - T), G1 + .05, U0 - .055, .15); H.clap('siding', (-XW, .0, 0), (1, 0, 0), (0, -1, 0), lambda z: (T, 2 * XW - T), U1 + .05, XE, .15)
    if kind == 'wide': H.bricks('brick', -XW - .04, XW + .04, -.03, DEEP, 0, G0 - .06, l=.24, h=.09)
    else: basement(g)
    for s in (-1, 1):
        H.clap('siding', (s * XW if s < 0 else XW - T + .05, .0, 0), (1, 0, 0), (0, -1, 0), lambda z: (0, T - .05), G0 - .06, XE, .15)
        box('siding', s * (XW + .03), DEEP / 2, G0 - .06, .06, DEEP, XE - G0, bev=0); box('white', s * XW, -.03, G0 - .06, .17, .13, XE - G0 + .06, bev=.012)
    # roof
    ym = DEEP / 2; sl = RISE / ym; e = .42; L = 2 * (XW + e); V = math.hypot(ym + LIP, (ym + LIP) * sl); o = np.array((-XW - e, -LIP, XE - LIP * sl)); v = H.unit((0, 1, sl))
    plate('white', [o, o + (L, 0, 0), (XW + e, ym, XE + RISE), (-XW - e, ym, XE + RISE)], (0, 0, .09)); tiles('roof', o + (0, 0, .1), (1, 0, 0), v, L, V); plate('white', [(-XW - e, 2 * ym + LIP, o[2]), (XW + e, 2 * ym + LIP, o[2]), (XW + e, ym, XE + RISE), (-XW - e, ym, XE + RISE)], (0, 0, .09))
    for s in (-1, 1): p = s * (XW + e + .03); beam('white', (p, -LIP, o[2] + .02), (p, ym, XE + RISE + .02), .07, .24)
    for i in range(30): x = -XW - e + (i + .5) * L / 30; cyl('roof', (x - .155, ym, XE + RISE + .13), (x + .155, ym, XE + RISE + .13), .085, .1, 10)
    box('white', 0, -.06, XE - .1, 2 * XW + .2, .1, .16); box('white', 0, -LIP / 2, o[2] - .0, 2 * XW + .3, LIP, .05); cyl('white', (-XW - e, -LIP - .07, o[2] + .05), (XW + e, -LIP - .07, o[2] + .05), .07, n=12)
    H.tube('white', [(-XW - .1, -LIP - .05, o[2]), (-XW - .1, -.1, o[2] - .32), (-XW - .1, -.1, LOW[kind] + .1)], .045)
    # the steep little gable with white scales, as on the front of the closed house
    gm, gw, gh, gy = -1.95, 1.12, 1.45, .28; gs = gh / gw; gz = XE + .28 * sl; plate('siding', [(gm - gw, gy, gz), (gm + gw, gy, gz), (gm, gy, gz + gh)], (0, 1.9, 0), 0); tiles('white', (gm - gw, gy - .02, gz), (1, 0, 0), (0, 0, 1), 2 * gw, gh, .15, .16, lambda s: (s / gs, 2 * gw - s / gs), .02, 'scale'); box('white', gm, gy - .05, gz - .04, 2 * gw + .1, .12, .13)
    for s in (-1, 1):
        q = np.array((gm + s * (gw + .26), gy - .3, gz - .26 * gs)); w = H.unit((-s, 0, gs)); V2 = math.hypot(gw + .26, (gw + .26) * gs); back = lambda z: (z - XE) / sl; plate('white', [q, (q[0], back(q[2]) + .1, q[2]), (gm, back(gz + gh) + .1, gz + gh), (gm, gy - .3, gz + gh)], (0, 0, .07)); tiles('roof', q + (0, 0, .09), (0, 1, 0), w, .5, V2, trim=lambda t, q=q: (0, max(.3, back(q[2] + t * w[2]) + .16 - q[1]))); beam('white', q + (0, -.03, .02), (gm, gy - .33, gz + gh + .02), .07, .22)
    for i in range(7): cyl('roof', (gm, gy - .28 + i * .27, gz + gh + .11), (gm, gy + .01 + i * .27, gz + gh + .11), .075, .09, 10)
    H.window(gm, gz + .3, .52, .62, True, (2, 2), on=-gy + .03)
    # chimney and aerial
    cx = 2.35; H.bricks('brick', cx - .36, cx + .36, 1.5, 2.1, XE + .6, XE + RISE + .42); box('kerb', cx, 1.8, XE + RISE + .42, .92, .8, .1); [cyl('brick', (cx + i * .17, 1.8, XE + RISE + .5), (cx + i * .17, 1.8, XE + RISE + .74), .1, .085) for i in (-1, 1)]
    z = XE + RISE; x = .55; cyl('steel', (x, ym, z), (x, ym, z + .62), .016); cyl('steel', (x - .45, ym, z + .55), (x + .45, ym, z + .55), .012); [cyl('steel', (x - .4 + i * .16, ym - .28, z + .55), (x - .4 + i * .16, ym + .28, z + .55), .008, n=5) for i in range(6)]


def porch():
    """At the left side of the house now that the front is open: deck, steps, white posts and its little blue roof."""
    x0, x1, y0, y1 = -XW - 1.75, -XW - .08, .55, 3.2; xm = (x0 + x1) / 2; box('deck', xm, (y0 + y1) / 2, 0, x1 - x0, y1 - y0, .34); [box('deck', xm, y0 + .02 + i * .15, .34, x1 - x0 + .08, .14, .05, bev=.008) for i in range(18)]; [box('deck', xm + .1, y0 - .14 - i * .25, 0, 1.05, .28, .26 - i * .12, bev=.012) for i in range(2)]
    for x, y in ((x0 + .1, y0 + .1), (xm - .48, y0 + .1), (x0 + .1, y1 - .1)): H.post('white', x, y, .39, 2.5)
    H.rail((x0 + .1, y0 + .1, .36), (xm - .48, y0 + .1, .36), .75); H.rail((x0 + .1, y0 + .1, .36), (x0 + .1, y1 - .1, .36), .75)
    box('white', xm, y0 + .1, 2.48, x1 - x0 + .1, .16, .2); box('white', x0 + .1, (y0 + y1) / 2, 2.48, .16, y1 - y0, .2); plate('white', [(x0 - .2, y0 - .2, 2.66), (x0 - .2, y1, 2.66), (x1, y1, 3.3), (x1, y0 - .2, 3.3)], (0, 0, .06)); tiles('roof', (x0 - .2, y0 - .2, 2.74), (0, 1, 0), (x1 - x0 + .2, 0, .64), y1 - y0 + .2, math.hypot(x1 - x0 + .2, .64)); beam('white', (x0 - .22, y0 - .22, 2.68), (x1, y0 - .22, 3.32), .06, .2); plate('siding', [(x0 + .05, y0 + .08, 2.66), (x1, y0 + .08, 2.66), (x1, y0 + .08, 3.22)], (0, .04, 0), 0)
    H.lathe('bulb', [(.0, 0), (.09, .04), (.1, .12), (.03, .2)], xm, y0 + .9, 2.2, 12); K.lamp(xm, y0 + .9, 2.1, 30, .1)
    box('siding', xm, y1 + .05, .3, x1 - x0, .1, 2.4, bev=0); H.bush(x0 - .35, y0 - .1, .33, .34, flowers=('f_white', 'f_rose'))


def basement(g):
    """The brick storey at street level: front door at the left, the garage at the right under a narrow blue roof."""
    x0, x1, z0, z1 = g; z = LOW['tall']; q = dict(l=.24, h=.09); H.bricks('brick', -XW - .04, x0 - .07, -.03, .22, z, G0 - .06, **q); H.bricks('brick', x1 + .07, XW + .04, -.03, .22, z, G0 - .06, **q); H.bricks('brick', x0 - .07, x1 + .07, -.03, .16, z1 + .06, G0 - .06, **q); H.bricks('brick', x0 - .07, x1 + .07, -.03, .1, z, z0 - .06, **q)
    for s in (-1, 1): box('brick', s * (XW - .02), DEEP / 2, z, .1, DEEP, G0 - z - .06, bev=0)
    a, b, y, e = x0 - .3, XW + .16, -.44, z1 + .17; u = .26; plate('white', [(a, y, e), (b, y, e), (b, -.03, e + u), (a, -.03, e + u)], (0, 0, .05)); tiles('roof', (a, y - .03, e + .06), (1, 0, 0), (0, .41, u), b - a, math.hypot(.41, u), .2, .28); box('white', (a + b) / 2, y - .01, e - .09, b - a, .05, .12, bev=.01)
    for x in (a + .12, b - .12): beam('white', (x, -.05, e - .42), (x, y + .08, e - .05), .07); beam('white', (x, -.06, e - .45), (x, -.06, e + .05), .07)
    with at(0, 0, z):
        [box('stone', DOOR, -.2 - i * .24, 0, 1.5 + i * .16, .4 + i * .02, .24 - i * .12, bev=.02) for i in (1, 0)]; H.door(DOOR, .24, .92, 1.86, 'shut', on=.03); H.window(-3.72, .92, .62, .95, True, (2, 2), 'white', on=.03, boxed=('f_red', 'f_white'))
        for x in (DOOR - .74, DOOR + .74): H.lantern(x, -.13, 1.62); H.bush(x, -.28, .2, .22, flowers=('f_red', 'f_white'), k=9)
    [K.lamp(x, -.28, z + 1.72, 9, .05) for x in (DOOR - .74, DOOR + .74)]


def garage():
    """Beside the house, its front cut open in the same plane; the gable over it is left."""
    x0, x1, z0, z1 = GARAGE['wide']; a0, a1, b1, h = XW + .06, x1 + .22, 4.5, z1 + .14; am = (a0 + a1) / 2; hw = (a1 - a0) / 2; rs = 1.2 / hw; W2 = 2 * hw; box('siding', a1 - .06, b1 / 2, .3, .12, b1, h - .3, bev=0); box('siding', am, b1 - .06, 0, W2, .12, h, bev=0)
    H.bricks('brick', a0, a1 + .02, -.03, .12, 0, z0 - .06, l=.24, h=.09); H.bricks('brick', a1 - .1, a1 + .02, .12, b1, 0, .3, l=.24, h=.09); H.clap('siding', (a0, 0, 0), (1, 0, 0), (0, -1, 0), lambda z: (0, x0 - a0 - .04), z0 - .06, h, .15); H.clap('siding', (a0, 0, 0), (1, 0, 0), (0, -1, 0), lambda z: (x1 - a0 + .04, W2), z0 - .06, h, .15); box('white', a1, -.03, z0 - .06, .13, .13, h - z0 + .06, bev=.012)
    box('cut', am, .04, z1 + .05, W2, .06, h - z1 - .05, bev=0); box('cut', a0 + (x0 - a0) / 2, .05, z0, x0 - a0, .08, h - z0, bev=0); box('cut', (x1 + a1) / 2, .05, z0, a1 - x1, .08, h - z0, bev=0)
    plate('white', [(a0, 0, h), (a1, 0, h), (am, 0, h + 1.2)], (0, b1, 0), 0); tiles('white', (a0, -.02, h), (1, 0, 0), (0, 0, 1), W2, 1.2, .16, .17, lambda s: (s / rs, W2 - s / rs), .02, 'scale'); box('white', am, -.05, h - .09, W2 + .1, .12, .15)
    for s in (-1, 1): o = np.array((am + s * (hw + .28), -.3, h - .28 * rs)); plate('white', [o, (o[0], b1 + .2, o[2]), (am, b1 + .2, h + 1.2), (am, -.3, h + 1.2)], (0, 0, .08)); tiles('roof', o + (0, 0, .1), (0, 1, 0), (-s, 0, rs), b1 + .5, math.hypot(hw + .28, (hw + .28) * rs)); beam('white', o + (0, -.03, .02), (am, -.33, h + 1.22), .07, .22)
    with at(am, -.03, h - 2.42):
        box('white', 0, -.02, 2.62, .8, .05, .55); box('red', 0, -.05, 2.72, .36, .02, .28); box('white', 0, -.055, 2.75, .28, .02, .2); H.tube('orange', [(cos(a) * .17, -.24 + sin(a) * .17, 2.68) for a in np.linspace(0, 2 * pi, 17)], .017, 6)
    H.lantern(a1 - .02, -.16, 1.7); K.lamp(a1 - .02, -.3, 1.8, 10, .05)


def garden(kind):
    """Height 0 is the ground here; main() lowers it all for the tall picture."""
    wide = kind == 'wide'; x0, x1 = GARAGE[kind][:2]; am = (x0 + x1) / 2; dw = (x1 - x0) / 2 - .12; top = GARAGE[kind][2] - LOW[kind]; wm = 0 if wide else DOOR; w0, w1 = wm - .6, wm + .6; front = -5.2; R = H.R
    K.ground('lawn'); drive = (am - dw, am + dw, front, .0); walk = (w0 - .05, w1 + .05, front, -.4)
    n = round(2 * dw / .8); s = 2 * dw / n
    for i in range(n):
        for j in range(5 if wide else 6): box('paving', am - dw + (i + .5) * s, -1.72 - j * .72, -.01, s - .03, .69, .05, bev=.02)
        plate('paving', [(am - dw + i * s + .015, -.06, top - .07), (am - dw + (i + 1) * s - .015, -.06, top - .07), (am - dw + (i + 1) * s - .015, -1.36, -.02), (am - dw + i * s + .015, -1.36, -.02)], (0, 0, .06), .015)   # a short ramp up to the floor
    for q in (-1, 1): plate('kerb', [(am + q * dw, -.05, 0), (am + q * dw, -1.4, 0), (am + q * dw, -1.4, .05), (am + q * dw, -.05, top)], (q * .09, 0, 0), .01)
    box('mortar', wm, (front - .35) / 2, -.02, 1.16, -front - .4, .03, bev=0); H.path(w0, w1, front, -.35 if wide else -.7, size=.5)
    n = 42; [box('paving', -18 + (i + .5), front - .45, -.02, .97, .85, .07, bev=.012) for i in range(n)]; [box('kerb', -18 + (i + .5), front - 1.0, -.1, .98, .2, .17, bev=.02) for i in range(n)]; H.put('road', [(-60, front - 1.1, -.012), (60, front - 1.1, -.012), (60, front - 14, -.012), (-60, front - 14, -.012)], [(3, 2, 1, 0)]); [box('line', -14 + i * 2.6, front - 4.0, -.011, 1.3, .1, .004, bev=0) for i in range(14)]
    K.lawn((-9.5, 12.5), (front, 5), (drive, walk, (-XW - .1, XW + .1, -.05, 6), *(((-XW - 1.75, -XW, .4, 6), (XW, x1 + .3, -.05, 6)) if wide else ())), n=175000, h=.1)
    y = front + .12; posts = [(-9, w0 - .2), (w1 + .2, am - dw - .15), (am + dw + .15, 12.5)]; [H.picket((a, y), (b, y), .72) for a, b in posts]
    # flowers along the open front, low enough to keep the rooms clear
    pair = (('f_red', 'f_white'), ('f_yellow', 'f_orange'), ('f_pink', 'f_rose'))
    if wide: [H.bush(s * (1.0 + i * .46), -.38, .2, .15, m='leaf' if i % 2 else 'leaf2', flowers=pair[i % 3], k=9) for s in (-1, 1) for i in range(7)]
    H.tree(-8.0, 3.2, 4.6, 1.4, 'leaf2', 'f_red')
    if wide:
        with at(-7.0, -.9, 0, rz=.3, k=.86):
            for s in (-1, 1): beam('red', (s * 1.15, 0, 2.05), (s * 1.3, -.7, 0), .09); beam('red', (s * 1.15, 0, 2.05), (s * 1.3, .7, 0), .09); beam('red', (s * 1.24, -.4, .85), (s * 1.24, .4, .85), .06)
            cyl('yellow', (-1.3, 0, 2.07), (1.3, 0, 2.07), .06)
            for x, k, c in ((-.5, .3, 'yellow'), (.5, -.12, 'cyan')): [cyl('iron', (x + s * .2, 0, 2.05), (x + s * .2, sin(k) * 1.5, 2.05 - cos(k) * 1.5), .014, n=5) for s in (-1, 1)]; box(c, x, sin(k) * 1.5, 2.02 - cos(k) * 1.5, .48, .22, .045, rx=k)
        H.bicycle(9.35, .5, -.12, 'red', .1); H.tree(10.6, 3.4, 4.0, 1.25, 'leaf2'); H.mailbox(am + dw + .5, -3.4, 'yellow'); H.ball('orange', am + 1.0, -2.9, .19, .15, n=18); H.ball('red', -2.6, -2.7, .15, .14, n=18)
        [H.bush(x1 + .62 + i * .5, -.1 + .1 * (i % 2), .22, .2, m='leaf' if i % 2 else 'leaf2', flowers=pair[i % 3], k=9) for i in range(2)]
    else: H.mailbox(am - dw - .42, -4.2, 'yellow'); H.ball('orange', am - .9, -3.3, .19, .15, n=18); [H.bush(-1.42 - .4 * (i % 2), -1.1 - .8 * i, .24, .2, m='leaf' if i % 2 else 'leaf2', flowers=pair[i % 3], k=9) for i in range(4)]; H.bush(-4.3, -.4, .3, .3, flowers=pair[2], k=10)
    K.hedge(-16, -5.9, 6.2, 1.7, .8); K.hedge(8.9 if wide else 5.4, 18, 6.2, 1.7, .8); K.woods(-26, 28, 19, 5.6, 18); K.shade(-13, -9.5, 7.5, 2.6); K.shade(-10.5, -13, 6.5, 2.2, 6); K.shade(-20, -9, 8, 3, 7)


def main():
    final = PX == 'final'
    for k in KINDS:
        K.start(); H.mat('siding', '#ffc936', .5, .05); H.mat('roof', '#4a6587', .7, .24, .01, grain=.3); H.mat('shut', '#2f7f8f', .45, .05); K.sky(strength=1.25); K.sun(); rooms(k); house(k)
        if k == 'wide': porch(); garage()
        with at(0, 0, LOW[k]): garden(k)
        if k == 'wide': K.camera('wide', cx=1.7, width=18.5, z=0, at=.78, blur=.2, eye=5.4)
        else: K.camera('tall', cx=0, width=10.6, z=LOW[k], at=.672, blur=.16, eye=5.)
        K.shoot('family', k, look='AgX - Medium High Contrast', exposure=.5, px=0 if final else int(PX) if k == 'wide' else int(PX) // 2, spp=SPP, final=final, web=final)
main()
