"""The Family Home with its front open: the yellow house of tools/blender/houses.py, four game rooms inside.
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
T = .37


def rooms():
    K.room(K.cell('dining', -XW + T, -.08, G0, G1), 'dining', wall=7, look='-x', clear=40, lamp=1.4, drop=[[100, 245, -60, 140, 85, 205], [100, 245, -93, 60, -70, 70]])
    K.room(K.cell('living', .08, XW - T, U0, U1), 'living', wall=7, look='-z', clear=40, pan=-.75, drop=[[-140, -60, -1, 50, -50, 97], [-60, 60, -1, 60, 60, 97], [56, 90, -1, 26, 76, 97]])
    K.room(K.cell('bedroom', -XW + T, -.08, U0, U1), 'bedroom', wall=7, look='-z', pan=-.1)
    K.room(K.cell('kitchen', .08, XW - T, G0, G1), 'kitchen', wall=7, look='-z', clear=10, cut=77, stretch=.06, drop=[[-262, 150, -93, 152, 135, 246]])


def house():
    K.walls(-XW, XW, G0 - .1, XE, m='cut')
    # the cut edges: a white frame round each opening, floors with a wooden nosing, brick base
    for c in K.CELLS:
        x0, x1, z0, z1 = c['x0'], c['x1'], c['z0'], c['z1']
        for x in (x0, x1): box('white', x + (.02 if x == x1 else -.02), -.02, z0, .05, .07, z1 - z0, bev=.008)
        box('white', (x0 + x1) / 2, -.02, z1, x1 - x0 + .09, .07, .05, bev=.008); box('board', (x0 + x1) / 2, -.045, z0 - .055, x1 - x0 + .09, .13, .055, bev=.012)
    H.clap('siding', (-XW, .0, 0), (1, 0, 0), (0, -1, 0), lambda z: (T, 2 * XW - T), G1 + .05, U0 - .055, .15); H.clap('siding', (-XW, .0, 0), (1, 0, 0), (0, -1, 0), lambda z: (T, 2 * XW - T), U1 + .05, XE, .15)
    H.bricks('brick', -XW - .04, XW + .04, -.03, DEEP, 0, G0 - .06, l=.24, h=.09)
    for s in (-1, 1):
        H.clap('siding', (s * XW if s < 0 else XW - T + .05, .0, 0), (1, 0, 0), (0, -1, 0), lambda z: (0, T - .05), G0 - .06, XE, .15)
        box('siding', s * (XW + .03), DEEP / 2, G0 - .06, .06, DEEP, XE - G0, bev=0); box('white', s * XW, -.03, G0 - .06, .17, .13, XE - G0 + .06, bev=.012)
    # roof
    ym = DEEP / 2; sl = RISE / ym; e = .42; L = 2 * (XW + e); V = math.hypot(ym + LIP, (ym + LIP) * sl); o = np.array((-XW - e, -LIP, XE - LIP * sl)); v = H.unit((0, 1, sl))
    plate('white', [o, o + (L, 0, 0), (XW + e, ym, XE + RISE), (-XW - e, ym, XE + RISE)], (0, 0, .09)); tiles('roof', o + (0, 0, .1), (1, 0, 0), v, L, V); plate('white', [(-XW - e, 2 * ym + LIP, o[2]), (XW + e, 2 * ym + LIP, o[2]), (XW + e, ym, XE + RISE), (-XW - e, ym, XE + RISE)], (0, 0, .09))
    for s in (-1, 1): p = s * (XW + e + .03); beam('white', (p, -LIP, o[2] + .02), (p, ym, XE + RISE + .02), .07, .24)
    for i in range(30): x = -XW - e + (i + .5) * L / 30; cyl('roof', (x - .155, ym, XE + RISE + .13), (x + .155, ym, XE + RISE + .13), .085, .1, 10)
    box('white', 0, -.06, XE - .1, 2 * XW + .2, .1, .16); box('white', 0, -LIP / 2, o[2] - .0, 2 * XW + .3, LIP, .05); cyl('white', (-XW - e, -LIP - .07, o[2] + .05), (XW + e, -LIP - .07, o[2] + .05), .07, n=12)
    H.tube('white', [(-XW - .1, -LIP - .05, o[2]), (-XW - .1, -.1, o[2] - .32), (-XW - .1, -.1, .1)], .045)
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


def garage():
    a0, a1, b0, b1, h = XW + .1, XW + 2.95, 1.3, 5.2, 2.45; am = (a0 + a1) / 2; hw = (a1 - a0) / 2; rs = 1.2 / hw; box('siding', am, (b0 + b1) / 2, 0, a1 - a0, b1 - b0, h, bev=0); H.bricks('brick', a0, a1 + .02, b0 - .03, b1, 0, .34); H.clap('siding', (a0, b0, 0), (1, 0, 0), (0, -1, 0), lambda z: (0, 2 * hw), .34, h); plate('white', [(a0, b0, h), (a1, b0, h), (am, b0, h + 1.2)], (0, b1 - b0, 0), 0); tiles('white', (a0, b0 - .02, h), (1, 0, 0), (0, 0, 1), 2 * hw, 1.2, .16, .17, lambda s: (s / rs, 2 * hw - s / rs), .02, 'scale'); box('white', am, b0 - .05, h - .07, 2 * hw + .1, .12, .15)
    for s in (-1, 1): o = np.array((am + s * (hw + .28), b0 - .3, h - .28 * rs)); plate('white', [o, (o[0], b1 + .2, o[2]), (am, b1 + .2, h + 1.2), (am, b0 - .3, h + 1.2)], (0, 0, .08)); tiles('roof', o + (0, 0, .1), (0, 1, 0), (-s, 0, rs), b1 - b0 + .5, math.hypot(hw + .28, (hw + .28) * rs)); beam('white', o + (0, -.03, .02), (am, b0 - .33, h + 1.22), .07, .22)
    with at(am, b0 - .03, 0):
        box('white', 0, -.02, .05, 2.15, .08, 2.05); [box('cream', -.8 + i * .533, -.08, .12 + j * .5, .48, .05, .44, bev=.03) for i in range(4) for j in range(3)]; [box('lit', -.8 + i * .533, -.08, 1.65, .44, .03, .32, bev=0) for i in range(4)]; [box('white', -.8 + i * .533, -.1, 1.65, .03, .03, .32, bev=0) for i in range(4)]
        box('white', 0, -.2, 2.62, .8, .05, .55); box('red', 0, -.23, 2.72, .36, .02, .28); box('white', 0, -.235, 2.75, .28, .02, .2); H.tube('orange', [(cos(a) * .17, -.42 + sin(a) * .17, 2.68) for a in np.linspace(0, 2 * pi, 17)], .017, 6)
    H.lantern(a0 + .22, b0 - .15, 1.75); K.lamp(a0 + .22, b0 - .3, 1.85, 12, .05); H.lantern(a1 - .2, b0 - .15, 1.75); K.lamp(a1 - .2, b0 - .3, 1.85, 12, .05); return am


def garden(am):
    K.ground('lawn'); drive = (am - 1.2, am + 1.2, -5.2, 1.3); walk = (-.65, .65, -5.2, -.5); front = -5.2
    for i in range(3):
        for j in range(9): box('paving', am - .8 + i * .8, 1.0 - j * .72, -.01, .77, .69, .05, bev=.02)
    box('mortar', 0, (front - .35) / 2, -.02, 1.16, -front - .4, .03, bev=0); H.path(-.6, .6, front, -.35, size=.5)
    n = 36; [box('paving', -18 + (i + .5), front - .45, -.02, .97, .85, .07, bev=.012) for i in range(n)]; [box('kerb', -18 + (i + .5), front - 1.0, -.1, .98, .2, .17, bev=.02) for i in range(n)]; H.put('road', [(-60, front - 1.1, -.012), (60, front - 1.1, -.012), (60, front - 9, -.012), (-60, front - 9, -.012)], [(3, 2, 1, 0)]); [box('line', -14 + i * 2.6, front - 4.0, -.011, 1.3, .1, .004, bev=0) for i in range(12)]
    K.lawn((-9.5, 9.5), (front, 5), (drive, walk, (-XW - .1, XW + .1, -.05, 6), (-XW - 1.75, -XW, .4, 6), (am - 1.5, am + 1.6, 1.2, 6)), n=150000, h=.1)
    y = front + .12; H.picket((-9, y), (-.8, y), .72); H.picket((.8, y), (am - 1.35, y), .72); H.picket((am + 1.35, y), (9.5, y), .72)
    # flowers along the open front, low enough to keep the rooms clear
    for s in (-1, 1): [H.bush(s * (1.0 + i * .46), -.38, .2, .15, m='leaf' if i % 2 else 'leaf2', flowers=(('f_red', 'f_white'), ('f_yellow', 'f_orange'), ('f_pink', 'f_rose'))[i % 3], k=9) for i in range(7)]
    H.tree(-8.0, 3.2, 4.6, 1.4, 'leaf2', 'f_red')
    with at(-7.0, -.9, 0, rz=.3, k=.86):
        for s in (-1, 1): beam('red', (s * 1.15, 0, 2.05), (s * 1.3, -.7, 0), .09); beam('red', (s * 1.15, 0, 2.05), (s * 1.3, .7, 0), .09); beam('red', (s * 1.24, -.4, .85), (s * 1.24, .4, .85), .06)
        cyl('yellow', (-1.3, 0, 2.07), (1.3, 0, 2.07), .06)
        for x, k, c in ((-.5, .3, 'yellow'), (.5, -.12, 'cyan')): [cyl('iron', (x + s * .2, 0, 2.05), (x + s * .2, sin(k) * 1.5, 2.05 - cos(k) * 1.5), .014, n=5) for s in (-1, 1)]; box(c, x, sin(k) * 1.5, 2.02 - cos(k) * 1.5, .48, .22, .045, rx=k)
    H.bicycle(am - .3, -1.2, -.2, 'red', .1); H.ball('orange', am + .9, -2.6, .19, .15, n=18); H.mailbox(am - 1.62, -1.6, 'yellow'); H.ball('red', -2.6, -2.7, .15, .14, n=18)
    K.hedge(-16, -5.9, 6.2, 1.7, .8); K.hedge(7.5, 16, 6.2, 1.7, .8); K.woods(-26, 26, 19, 5.6, 17); K.shade(-13, -9.5, 7.5, 2.6); K.shade(-10.5, -13, 6.5, 2.2, 6); K.shade(-20, -9, 8, 3, 7)


def main():
    K.start(); H.mat('siding', '#ffc936', .5, .05); H.mat('roof', '#4a6587', .7, .24, .01, grain=.3); H.mat('shut', '#2f7f8f', .45, .05)
    K.sky(strength=1.25); K.sun(); rooms(); house(); porch(); garden(garage())
    final = PX == 'final'
    for k in KINDS:
        if k == 'wide': K.camera('wide', cx=.0, width=16.5, z=0, at=.877, blur=.2, eye=5.4)
        else: K.camera('tall', cx=0, width=9.92, z=0, at=.605, blur=.16, eye=5.4)
        K.shoot('family', k, look='AgX - Medium High Contrast', exposure=.5, px=0 if final else int(PX) if k == 'wide' else int(PX) // 2, spp=SPP, final=final, web=final)
main()
