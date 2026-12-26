"""Draws and builds House Rush Display, the game's own headline face: sturdy, softly rounded, a little narrow, like moulded toy lettering.
   python3 tools/font/build.py            -> src/fonts/house-rush-display.woff2 (needs fontTools, brotli, numpy, cv2)
Every glyph is put together from bars, bowls and strokes on a fine grid. Outer corners are then rounded all at once, inner ones a little, and the edge is
traced back into curves, so there are no overlaps. Spacing and kerning are measured from the finished shapes. All drawn here; nothing comes from another font."""
import os, sys
import cv2, numpy as np
from fontTools.fontBuilder import FontBuilder
from fontTools.pens.ttGlyphPen import TTGlyphPen
from fontTools.pens.cu2quPen import Cu2QuPen
from fontTools.feaLib.builder import addOpenTypeFeaturesFromString

HERE = os.path.dirname(os.path.abspath(__file__)); OUT = os.path.join(HERE, '../../src/fonts/house-rush-display.woff2')
K, X0, Y0, NX, NY = 2, -120, -330, 1320, 1330                      # grid: dots per unit, corner, size in units
CAP, XH, ASC, DESC, OV = 700, 530, 740, -190, 10                   # heights and round overshoot
V, H, v, h = 172, 142, 160, 130                                   # upright and level thickness: capitals and small letters
SOFT, NOOK = 44, 9                                                # rounding of outer and inner corners

yy, xx = np.mgrid[0:NY * K, 0:NX * K].astype(np.float32); xx = xx / K + X0; yy = yy / K + Y0
none = lambda: np.zeros(xx.shape, bool)
def box(x0, y0, x1, y1): return (xx >= x0) & (xx <= x1) & (yy >= y0) & (yy <= y1)
def poly(*p):
    m = np.zeros(xx.shape, np.uint8); cv2.fillPoly(m, [np.round(np.array([[(x - X0) * K, (y - Y0) * K] for x, y in p]) * 16).astype(np.int32)], 1, shift=4); return m > 0
def round_box(x0, y0, x1, y1, tl, tr=None, br=None, bl=None, n=2.06):
    """Box with a curved corner each (rx, ry); n above 2 makes the curves squarer."""
    m = box(x0, y0, x1, y1); tr = tr or tl; br = br or tr; bl = bl or tl
    for (rx, ry), cx, cy, sx, sy in ((tl, x0, y1, 1, -1), (tr, x1, y1, -1, -1), (br, x1, y0, -1, 1), (bl, x0, y0, 1, 1)):
        if rx < 1: continue
        a, b = (cx + sx * rx - xx) * sx / rx, (cy + sy * ry - yy) * sy / ry; m &= ~((a > 0) & (b > 0) & (np.abs(a) ** n + np.abs(b) ** n > 1))
    return m
def bowl(x0, y0, x1, y1, sv, sh, r=None, n=2.06):
    """A closed ring."""
    w, t = x1 - x0, y1 - y0; rx, ry = r or (w / 2, min(t / 2, w * .56)); return round_box(x0, y0, x1, y1, (rx, ry), n=n) & ~hole(x0, y0, x1, y1, sv, sh, (rx, ry), n)
def hole(x0, y0, x1, y1, sv, sh, r, n=2.06): return round_box(x0 + sv, y0 + sh, x1 - sv, y1 - sh, (max(r[0] - sv, 30), max(r[1] - sh, 30)), n=n + .12)
def stroke(pts, sv, sh, ends=None):
    """A line of constant feel along joined cubics [p0, c, c, p1, c, c, p2 ...]: thinner where it runs level. ends: (angle at start, at end) of the cut, in degrees, or None for square."""
    m = np.zeros(xx.shape, np.uint8); P = []; T = []
    for i in range(0, len(pts) - 1, 3):
        a, b, c, d = map(np.array, pts[i:i + 4]); t = np.linspace(0, 1, 70)[:, None]
        P.append((1 - t) ** 3 * a + 3 * (1 - t) ** 2 * t * b + 3 * (1 - t) * t * t * c + t ** 3 * d); T.append(3 * (1 - t) ** 2 * (b - a) + 6 * (1 - t) * t * (c - b) + 3 * t * t * (d - c))
    P, T = np.concatenate(P), np.concatenate(T); T /= np.maximum(np.linalg.norm(T, axis=1), 1e-6)[:, None]; N = np.stack([-T[:, 1], T[:, 0]], 1)
    w = np.sqrt((sv * T[:, 1]) ** 2 + (sh * T[:, 0]) ** 2) / 2; L, R = P + N * w[:, None], P - N * w[:, None]
    for i in range(len(P) - 1): cv2.fillConvexPoly(m, np.round((np.array([L[i], L[i + 1], R[i + 1], R[i]]) - [X0, Y0]) * K * 16).astype(np.int32), 1, shift=4)
    return m > 0
def bar(x0, y0, x1, y1, w):
    """Slanting bar: from (x0, y0) to (x1, y1), w wide measured level, cut level at both ends."""
    return poly((x0 - w / 2, y0), (x0 + w / 2, y0), (x1 + w / 2, y1), (x1 - w / 2, y1))
def line(x0, y0, x1, y1, sv, sh): return stroke([(x0, y0), (x0 + (x1 - x0) / 3, y0 + (y1 - y0) / 3), (x0 + (x1 - x0) * 2 / 3, y0 + (y1 - y0) * 2 / 3), (x1, y1)], sv, sh)
def arc(x0, y0, x1, y1): # quarter turn leaving level, arriving upright
    q = .56; return [(x0 + (x1 - x0) * q, y0), (x1, y1 + (y0 - y1) * q), (x1, y1)]
def arcv(x0, y0, x1, y1): # leaving upright, arriving level
    q = .56; return [(x0, y0 + (y1 - y0) * q), (x1 + (x0 - x1) * q, y1), (x1, y1)]

G = {}
def glyph(name, soft=SOFT, both=None):
    def put(f): G[name] = (f(), soft, both); return f
    return put
def put(name, shape, soft=SOFT, both=None): G[name] = (shape, soft, both)

# ---- capitals
O = -OV; T = CAP + OV
put('H', box(0, 0, V, CAP) | box(380, 0, 380 + V, CAP) | box(40, 285, 500, 285 + H))
put('I', box(0, 0, V, CAP))
put('E', box(0, 0, V, CAP) | box(0, 0, 446, H) | box(0, 284, 414, 284 + H - 4) | box(0, CAP - H, 446, CAP))
put('F', box(0, 0, V, CAP) | box(0, 262, 402, 262 + H - 2) | box(0, CAP - H, 438, CAP))
put('L', box(0, 0, V, CAP) | box(0, 0, 420, H))
put('T', box(172, 0, 172 + V, CAP) | box(0, CAP - H, 516, CAP))
put('O', bowl(0, O, 588, T, V, H + 2)); put('Q', bowl(0, O, 588, T, V, H + 2) | bar(556, -64, 424, 124, 172))
put('U', round_box(0, O, 548, CAP, (0, 0), (0, 0), (270, 290), (270, 290)) & ~round_box(V, H, 548 - V, CAP + 9, (0, 0), (0, 0), (102, 150), (102, 150)))
put('J', round_box(0, O, 446, CAP, (0, 0), (0, 0), (228, 270), (218, 250)) & ~round_box(150, H, 446 - V, CAP + 9, (0, 0), (0, 0), (62, 110), (62, 110)) & ~box(-9, 228, 446 - V, CAP + 9))
put('D', round_box(0, 0, 564, CAP, (0, 0), (300, 340)) & ~round_box(V, H, 564 - V, CAP - H, (0, 0), (134, 206)))
def cee(w=544, a=.72):
    m = bowl(0, O, w + 40, T, V, H + 2); mid = CAP / 2
    return m & ~poly((w * .52, mid), (w * .52 + 400, mid + 400 * a), (w * .52 + 400, mid - 400 * a))
def ends_cut(m, x): return m & (xx < x)
put('C', ends_cut(cee(), 540))
put('G', (cee(526, .66) & ~box(300, 200, 700, 330)) | box(566 - V, 90, 566, 392) & (bowl(0, O, 566, T, 283, 240) | box(300, 330, 566, 392)) | box(322, 392 - H + 6, 566, 392))
P1 = lambda y, w, r=(190, 210): round_box(0, y, w, CAP, (0, 0), r) & ~round_box(V, y + H - 4, w - V + 4, CAP - H + 2, (0, 0), (min(max(r[0] - V, 40) + 44, 96), (CAP - H + 2 - y - H + 4) / 2))
put('P', box(0, 0, V, CAP) | P1(222, 528, (240, 239)))
put('R', box(0, 0, V, CAP) | P1(246, 532, (236, 227)) | poly((222, 270), (392, 300), (566, 0), (372, 0)))
put('B', box(0, 0, V, CAP) | P1(306, 514, (200, 190)) | round_box(0, 0, 546, 432, (0, 0), (216, 212)) & ~round_box(V, H - 2, 546 - V, 432 - H + 14, (0, 0), (84, (432 - 2 * H + 16) / 2)))
def S_(w, top, mid, bot, sv, sh):
    l, r, c, q = sv / 2, w - sv / 2, w / 2, .57; a, b = (top + mid) / 2 + 4, (mid + bot) / 2 - 4; tilt = 20
    return stroke([(r - 6, top - (top - mid) * .54), (r - 26, top - (top - mid) * .16), (c + (r - c) * .56, top), (c + 4, top), (c - (c - l) * q, top), (l, a + (top - a) * q), (l, a),
      (l, a - (a - mid) * .74), (c - 76, mid + tilt), (c, mid), (c + 76, mid - tilt), (r, b + (mid - b) * .74), (r, b), (r, b - (b - bot) * q), (c + (r - c) * q, bot), (c - 4, bot),
      (c - (c - l) * .56, bot), (l + 26, bot + (mid - bot) * .16), (l + 6, bot + (mid - bot) * .54)], sv, sh)
put('S', S_(534, T - H / 2, 354, O + H / 2, V, H + 2))
A_ = lambda w, c, t, st, b0, b1: (poly((0, 0), (st, 0), (w / 2, c + 210), (w - st, 0), (w, 0), (w / 2 + t / 2, c), (w / 2 - t / 2, c)))
def aa():
    w, st = 624, 186; outer = poly((0, 0), (208, CAP), (416, CAP), (624, 0)); y0, y1 = 142, 268; s = 208 / CAP
    lower = poly((st, 0), (w - st, 0), (w - st - y0 * s, y0), (st + y0 * s, y0)); top = 512; upper = poly((st + y1 * s, y1), (w - st - y1 * s, y1), (w / 2 + 15, top), (w / 2 - 15, top)); return outer & ~lower & ~upper
put('A', aa())
put('V', poly((0, CAP), (184, CAP), (307, 206), (430, CAP), (614, CAP), (400, 0), (214, 0)))
def dub(w, st, c, lo, up, tip): # W: two V shapes sharing a middle peak
    q = w / 4; return poly((0, c), (st, c), (q + 22, lo), (w / 2 - tip / 2, up), (w / 2 + tip / 2, up), (w - q - 22, lo), (w - st, c), (w, c), (w - q + 78, 0), (w - q - 88, 0), (w / 2, up - 250), (q + 88, 0), (q - 78, 0))
put('W', dub(900, 172, CAP, 214, CAP - 40, 136))
put('M', box(0, 0, 166, CAP) | box(560, 0, 726, CAP) | poly((0, CAP), (190, CAP), (363, 392), (536, CAP), (726, CAP), (726, CAP - 60), (430, 150), (296, 150), (0, CAP - 60)))
put('N', box(0, 0, 166, CAP) | box(406, 0, 572, CAP) | poly((0, CAP), (186, CAP), (572, 0), (386, 0)))
put('X', bar(98, 0, 494, CAP, 200) | bar(494, 0, 98, CAP, 200) | bar(296, 200, 296, 500, 190))
put('K', box(0, 0, V, CAP) | poly((120, 246), (372, CAP), (574, CAP), (228, 246)) | poly((224, 412), (386, 454), (590, 0), (384, 0)) | poly((120, 246), (289, 246), (270, 322), (270, 400), (120, 400)))
put('Y', poly((0, CAP), (194, CAP), (298, 452), (402, CAP), (596, CAP), (384, 250), (212, 250)) | box(212, 0, 384, 320))
put('Z', box(6, CAP - H, 494, CAP) | box(0, 0, 500, H) | poly((0, 60), (220, 60), (220, H), (494, CAP - H), (494, CAP - 60), (276, CAP - 60), (276, CAP - H), (0, H)))

# ---- small letters
xo, xt = O + 1, XH + OV; hv = v
r_ = lambda w: (w / 2, min(268, w * .56))
put('o', bowl(0, xo, 498, xt, v, h))
stem = lambda x, y0, y1: box(x, y0, x + v, y1)
BW = 484
RT = box(BW / 2, XH - 90, BW - 60, XH); RB = box(BW / 2, 0, BW - 60, 90); LT = box(60, XH - 90, BW / 2, XH); LB = box(60, 0, BW / 2, 90)
put('a', bowl(0, 0, BW, XH, v, h) | stem(BW - v, 0, XH) | RT | RB); put('d', bowl(0, 0, BW, XH, v, h) | stem(BW - v, 0, ASC) | RT | RB); put('q', bowl(0, 0, BW, XH, v, h) | stem(BW - v, DESC, XH) | RT | RB)
put('b', bowl(0, 0, BW, XH, v, h) | stem(0, 0, ASC) | LT | LB); put('p', bowl(0, 0, BW, XH, v, h) | stem(0, DESC, XH) | LT | LB)
put('g', RT | box(BW / 2, 14, BW - 60, 80) | bowl(0, 14, BW, XH, v, h - 4) | (round_box(-60, DESC - 10, BW, XH, (0, 0), (0, 0), (220, 210), (300, 210)) & ~round_box(-200, DESC - 10 + 122, BW - v, XH + 9, (0, 0), (0, 0), (80, 96), (80, 96)) & (xx > 44) & ((yy < DESC + 112) | (xx > BW - v))))
def ee():
    m = bowl(0, xo, 498, xt, v, h); m |= box(60, 212, 440, 212 + 102); return m & ~(poly((249, 265), (800, 265), (800, -120)) & (yy < 212))
put('e', ee())
put('c', ends_cut(bowl(0, xo, 480, xt, v, h) & ~poly((236, 265), (636, 265 + 300), (636, 265 - 300)), 432))
arch = lambda x, w, sv=v: round_box(x, 0, x + w, XH, (w * .46, 200), (w * .47, 232), (0, 0), (0, 0)) & ~round_box(x + sv, -9, x + w - sv, XH - h, (max(w / 2 - sv, 40), 90), (max(w / 2 - sv, 40), 104), (0, 0), (0, 0))
put('n', stem(0, 0, XH) | arch(0, 476) | box(60, XH - 90, 230, XH)); put('h', stem(0, 0, ASC) | arch(0, 476) | box(60, XH - 90, 230, XH))
put('m', box(0, 0, 152, XH) | arch(0, 428, 152) | arch(276, 428, 152) | box(60, XH - 90, 200, XH))
put('u', G['n'][0][::-1, ::-1])
def flip_u(): # n turned upside down, standing on the line with its own overshoot
    m = round_box(0, 0, 476, XH, (0, 0), (0, 0), (219, 200), (224, 232)) & ~round_box(v, h, 476 - v, XH + 9, (0, 0), (0, 0), (78, 90), (78, 104)); return m | stem(476 - v, 0, XH) | box(240, 0, 420, 90)
put('u', flip_u())
put('r', stem(0, 0, XH) | round_box(0, 0, 620, XH, (190, 200), (300, 300), (0, 0), (0, 0)) & ~round_box(v, -9, 620, XH - h - 4, (120, 120), (20, 20), (0, 0), (0, 0)) & (xx < 342))
dot = lambda x, y, r=93: ((xx - x) ** 2 + (yy - y) ** 2) <= r * r
put('i', stem(6, 0, XH) | dot(86, 676)); put('l', stem(0, 0, ASC))
put('j', dot(192, 676) | (round_box(-60, DESC - 10, 272, XH, (0, 0), (0, 0), (190, 190), (0, 0)) & ~round_box(-200, DESC - 10 + 122, 272 - v, XH + 9, (0, 0), (0, 0), (60, 74), (0, 0)) & (xx > -18)))
put('f', round_box(76, 0, 520, ASC + 6, (190, 210), (0, 0), (0, 0), (0, 0)) & ~round_box(76 + v, -9, 600, ASC + 6 - 128, (56, 80), (0, 0), (0, 0), (0, 0)) & (xx < 366) | box(0, XH - 122, 348, XH))
put('t', round_box(76, xo, 520, 680, (0, 0), (0, 0), (0, 0), (190, 200)) & ~round_box(76 + v, xo + 126, 600, 800, (0, 0), (0, 0), (0, 0), (56, 74)) & (xx < 368) | box(0, XH - 122, 354, XH))
put('s', S_(450, xt - h / 2 + 4, 267, xo + h / 2 - 4, v - 10, h - 10))
put('k', stem(0, 0, ASC) | poly((110, 190), (302, XH), (500, XH), (210, 190)) | poly((206, 318), (354, 360), (514, 0), (320, 0)) | poly((110, 190), (253, 190), (236, 240), (236, 320), (110, 320)))
put('v', poly((0, XH), (178, XH), (262, 212), (346, XH), (524, XH), (352, 0), (172, 0)))
put('y', poly((0, XH), (178, XH), (268, 226), (350, XH), (528, XH), (276, DESC), (92, DESC), (178, 26)))
def ww():
    w, c, lo, up = 780, XH, 206, XH - 24; q = w / 4; return poly((0, c), (166, c), (q + 18, lo), (w / 2 - 66, up), (w / 2 + 66, up), (w - q - 18, lo), (w - 166, c), (w, c), (w - q + 70, 0), (w - q - 78, 0), (w / 2, up - 214), (q + 78, 0), (q - 70, 0))
put('w', ww())
put('x', bar(94, 0, 408, XH, 190) | bar(408, 0, 94, XH, 190) | bar(251, 160, 251, 370, 176))
put('z', box(4, XH - 124, 428, XH) | box(0, 0, 434, 126) | poly((0, 60), (208, 60), (208, 126), (428, XH - 124), (428, XH - 60), (222, XH - 60), (222, XH - 124), (0, 126)))

# ---- figures: all the same width, set in the middle of it
FW = 566
put('zero', bowl(0, O, 540, T, 168, H + 2)); 
put('one', box(142, 0, 142 + V, CAP) | poly((0, 512), (0, 640), (150, CAP), (240, CAP), (240, 520), (150, 570)))
put('two', stroke([(80, 482), (80, 580), (150, T - H / 2), (266, T - H / 2), (368, T - H / 2), (432, 580), (432, 492), (432, 390), (300, 330), (59, 89)], V, H + 2) | box(0, 0, 520, H))
put('three', (bowl(-10, 296, 506, T, V, H - 2, (240, 207)) | bowl(-14, O, 526, 432, V, H - 2, (252, 221))) & ~poly((-60, 250), (-60, 502), (140, 472), (146, 435), (262, 435), (262, 293), (146, 293), (140, 252), (-60, 206)) | box(146, 293, 268, 435))
put('four', box(322, 0, 322 + 164, CAP) | box(0, 128, 566, 128 + 134) | poly((0, 160), (0, 262), (258, CAP), (440, CAP), (184, 240), (184, 160)))
put('five', box(42, CAP - H, 484, CAP) | box(42, 330, 42 + 158, CAP) | box(42, 462 - H, 252, 462) | bowl(-18, O, 522, 462, V, H, (258, 236)) & ~((xx < 252) & poly((252, 226), (-300, 134), (-300, 900), (252, 900))))
def six():
    top = bowl(0, O, 540, T, V, H + 2) & ((yy > 330) | (yy > 222) & (xx < 110)) & ~poly((286, 420), (900, 840), (900, 100), (286, 100)); return bowl(0, O, 534, 456, V, H - 2, (262, 233)) | top
put('six', six())
put('seven', box(0, CAP - H, 504, CAP) | poly((78, 0), (272, 0), (504, CAP - H), (504, CAP - 60), (300, CAP - 60), (300, CAP - H)))
put('eight', bowl(20, 308, 514, T, 160, H - 14, (245, 201)) | bowl(0, O, 534, 430, V, H - 8, (262, 220)))
put('nine', G['six'][0].copy())

# ---- signs
dot_w = 178
DOT = lambda x=0, y=0, r=48: round_box(x, y, x + dot_w, y + 172, (70, 70)); 
put('period', DOT()); put('colon', DOT() | DOT(0, 340)); 
TAIL = poly((14, 60), (dot_w, 60), (dot_w, 20), (84, -138), (-16, -138), (44, 30)); put('comma', DOT() | TAIL); put('semicolon', DOT() | DOT(0, 340) | TAIL)
QT = lambda x: round_box(x, 540, x + 164, 540 + 166, (62, 62)) | poly((x + 12, 600), (x + 164, 600), (x + 164, 562), (x + 82, 400), (x - 14, 400), (x + 40, 566))
QO = lambda x: round_box(x, 420, x + 164, 420 + 166, (62, 62)) | poly((x + 152, 526), (x, 526), (x, 564), (x + 82, 722), (x + 178, 722), (x + 124, 560))
put('quoteright', QT(14), 34); put('quotedblright', QT(14) | QT(230), 34); put('quoteleft', QO(0), 34); put('quotedblleft', QO(0) | QO(216), 34)
put('quotesingle', poly((0, CAP), (152, CAP), (130, 430), (22, 430)), 34); put('quotedbl', poly((0, CAP), (146, CAP), (126, 430), (20, 430)) | poly((206, CAP), (352, CAP), (332, 430), (226, 430)), 34)
put('exclam', DOT(3) | poly((0, CAP), (184, CAP), (160, 240), (24, 240)))
put('question', DOT(156) | stroke([(84, 486), (84, 580), (146, T - H / 2), (240, T - H / 2), (334, T - H / 2), (394, 586), (394, 504), (394, 384), (246, 400), (246, 232)], V, H))
put('hyphen', box(0, 230, 270, 230 + 128)); put('endash', box(0, 230, 440, 230 + 128)); put('emdash', box(0, 230, 700, 230 + 128)); put('underscore', box(0, -130, 500, -10))
M = 350; put('minus', box(0, M - 66, 430, M + 66)); put('plus', box(0, M - 66, 450, M + 66) | box(159, M - 225, 291, M + 225)); put('equal', box(0, 400, 430, 526) | box(0, 174, 430, 300))
put('multiply', stroke([(30, M - 190), (150, M - 70), (290, M + 70), (410, M + 190)], 140, 140) | stroke([(30, M + 190), (150, M + 70), (290, M - 70), (410, M - 190)], 140, 140))
put('periodcentered', round_box(0, 262, 172, 262 + 172, (76, 76))); put('bullet', round_box(0, 230, 240, 470, (118, 118)))
put('ellipsis', DOT() | DOT(236) | DOT(472)); put('slash', bar(70, -60, 330, 760, 150)); put('bar', box(0, -120, 130, 780))
put('parenleft', round_box(0, -150, 600, 790, (270, 420), (0, 0), (0, 0), (270, 420)) & ~round_box(150, -90, 700, 730, (150, 380), (0, 0), (0, 0), (150, 380)) & (xx < 262)); put('parenright', None)
put('degree', bowl(0, 420, 280, T, 88, 88, (140, 145)), 30)
put('percent', bowl(0, 336, 340, T, 108, 98, (168, 186)) | bowl(430, O, 770, 364, 108, 98, (168, 186)) | bar(196, 0, 574, CAP, 130), 36)
amp = stroke([(566, 40), (420, 190), (200, 420), (150, 500), (110, 580), (160, 640), (238, 640), (320, 640), (356, 590), (352, 530), (344, 420), (78, 370), (78, 200), (78, 110), (150, 60), (246, 60), (400, 60), (470, 200), (486, 340)], 132, 114); put('ampersand', amp, 36)
put('numbersign', bar(150, 0, 210, CAP, 128) | bar(370, 0, 430, CAP, 128) | box(0, 150, 556, 272) | box(24, 428, 580, 550), 30)

NAMES = {**{c: ord(c) for c in G if len(c) == 1}, **dict(zip('zero one two three four five six seven eight nine'.split(), range(48, 58))), 'period': 46, 'colon': 58, 'comma': 44, 'semicolon': 59, 'quoteright': 0x2019, 'quotedblright': 0x201d, 'quoteleft': 0x2018, 'quotedblleft': 0x201c,
  'quotesingle': 39, 'quotedbl': 34, 'exclam': 33, 'question': 63, 'hyphen': 45, 'endash': 0x2013, 'emdash': 0x2014, 'underscore': 95, 'minus': 0x2212, 'plus': 43, 'equal': 61, 'multiply': 0xd7, 'periodcentered': 0xb7, 'bullet': 0x2022, 'ellipsis': 0x2026, 'slash': 47, 'bar': 124, 'parenleft': 40, 'parenright': 41, 'degree': 0xb0, 'percent': 37, 'ampersand': 38, 'numbersign': 35}
FIGS = 'zero one two three four five six seven eight nine'.split()

# ---- rounding and tracing
def away(m): return cv2.distanceTransform(m.astype(np.uint8), cv2.DIST_L2, cv2.DIST_MASK_PRECISE)
def mould(m, soft, nook=NOOK):
    """Rounds outer corners by soft and inner ones by nook. Returns a smooth height map, above 0 inside."""
    core = away(m) > soft * K; m = away(~core) < soft * K; grown = away(~m) < nook * K; f = away(grown) - nook * K; f = np.where(f > 0, f, nook * K - 0 - away(~(away(grown) > nook * K)) - nook * K)
    return cv2.GaussianBlur(f.astype(np.float32), (0, 0), 2.2)
def trace(f):
    cs, tree = cv2.findContours((f > 0).astype(np.uint8), cv2.RETR_CCOMP, cv2.CHAIN_APPROX_NONE); gy, gx = np.gradient(f); out = []
    for c, t in zip(cs, tree[0]):
        if len(c) < 60: continue
        p = c[:, 0, :].astype(np.float32)
        for _ in range(3): # slide every dot on to the true edge
            s = lambda a: cv2.remap(a.astype(np.float32), p[:, 0:1], p[:, 1:2], cv2.INTER_LINEAR)[:, 0]
            a, b, z = s(gx), s(gy), s(f); q = np.maximum(a * a + b * b, .05); p = p - np.stack([a, b], 1) * np.clip(z / q, -1.5, 1.5)[:, None]
        k = 5; w = np.hanning(2 * k + 3)[1:-1]; w /= w.sum(); p = np.stack([np.convolve(np.r_[p[-k:, i], p[:, i], p[:k, i]], w, 'valid') for i in (0, 1)], 1)
        out.append((p / K + [X0, Y0], t[3] >= 0))
    return out
def unit(a): return a / max(np.linalg.norm(a), 1e-9)
def fit(p, t0, t1, tol, out):
    """Least-squares cubic through dots p with given end directions; splits where it strays."""
    d = np.r_[0, np.cumsum(np.linalg.norm(np.diff(p, axis=0), axis=1))]; u = d / d[-1]; best = None
    for it in range(5):
        b1, b2 = 3 * u * (1 - u) ** 2, 3 * u * u * (1 - u); base = np.outer((1 - u) ** 3 + b1, p[0]) + np.outer(u ** 3 + b2, p[-1]); A1, A2 = np.outer(b1, t0), np.outer(b2, t1); r = p - base
        c = np.array([[np.sum(A1 * A1), np.sum(A1 * A2)], [np.sum(A1 * A2), np.sum(A2 * A2)]]); y = np.array([np.sum(A1 * r), np.sum(A2 * r)])
        try: a, b = np.linalg.solve(c, y)
        except np.linalg.LinAlgError: a = b = d[-1] / 3
        if a < d[-1] * .02 or b < d[-1] * .02: a = b = d[-1] / 3
        q = [p[0], p[0] + t0 * a, p[-1] + t1 * b, p[-1]]; z = sum(np.outer(w, x) for w, x in zip([(1 - u) ** 3, b1, b2, u ** 3], q)); e = np.linalg.norm(z - p, axis=1)
        if best is None or e.max() < best[0]: best = (e.max(), q, int(e.argmax()))
        if e.max() < tol: break
        dz = 3 * (np.outer((1 - u) ** 2, q[1] - q[0]) + np.outer(2 * u * (1 - u), q[2] - q[1]) + np.outer(u * u, q[3] - q[2])); u = np.clip(u - np.sum((z - p) * dz, 1) / np.maximum(np.sum(dz * dz, 1), 1e-6), 0, 1); u[0], u[-1] = 0, 1
        if np.any(np.diff(u) < 0): u = np.sort(u)
    if best[0] < tol or len(p) < 14: out.append(best[1]); return
    i = min(max(best[2], 6), len(p) - 7); j = 5; t = unit(p[min(i + j, len(p) - 1)] - p[max(i - j, 0)]); fit(p[:i + 1], t0, -t, tol, out); fit(p[i:], t, t1, tol, out)
def curves(p, tol=.55):
    """Cuts a loop where straight runs meet bends, keeps the runs dead straight, and fits curves to the rest."""
    n = len(p); g = 14; a = np.roll(p, -g, 0) - p; b = p - np.roll(p, g, 0); turn = np.abs(np.arctan2(a[:, 0] * b[:, 1] - a[:, 1] * b[:, 0], np.sum(a * b, 1))); flat = turn < .034
    runs = []; start = int(np.argmin(flat)) if not flat.all() else 0; i = 0
    while i < n:
        if flat[(start + i) % n]:
            j = i
            while j < n and flat[(start + j) % n]: j += 1
            a_, m_ = start + i, j - i # keep only what is dead straight
            while m_ > 90:
                q = p[np.arange(a_, a_ + m_ + 1) % n]; d = unit(q[-1] - q[0]); off = np.abs((q - q[0]) @ np.array([-d[1], d[0]]))
                if off.max() < (.3 if m_ < 240 else .7): break
                a_ += 3; m_ -= 6
            if m_ > 90: runs.append((a_ % n, m_))
            i = j
        else: i += 1
    at = lambda s, m: p[np.arange(s, s + m + 1) % n]; segs = []
    if not runs: runs_ = [int(p[:, 0].argmin()), int(p[:, 1].argmin()), int(p[:, 0].argmax()), int(p[:, 1].argmax())]; cuts = sorted(set(runs_)); D = {}
    else:
        cuts = []; D = {}
        for s, m in runs:
            q = at(s, m); d = unit(q[-4] - q[3]); d = unit(np.where(np.abs(d) < .012, 0, d)); e = (s + m) % n; mid = q.mean(0)
            for c in (s, e): p[c] = mid + d * np.dot(p[c] - mid, d); D[c] = d
            cuts += [s, e]
    # Also cut where a bend passes level or upright, so curves have their ends at their widest points.
    e = np.roll(p, -12, 0) - np.roll(p, 12, 0)
    for ax in (0, 1):
        for c in np.nonzero(e[:, ax] * np.roll(e[:, ax], -1) <= 0)[0]:
            c = int(c)
            if c not in D and all(min((c - k) % n, (k - c) % n) > 40 for k in cuts) and not any((c - s_) % n < m_ for s_, m_ in runs): cuts.append(c); D[c] = unit(np.where(np.arange(2) == ax, 0, np.sign(e[c])))
    for c in cuts:
        if c not in D: d = unit(e[c]); D[c] = unit(np.where(np.abs(d) < .12, 0, d))
    order = sorted(set(cuts)); straight = {s for s, m in runs}
    for i, c in enumerate(order):
        e = order[(i + 1) % len(order)]; m = (e - c) % n or n
        if c in straight and any(s == c and (s + mm) % n == e for s, mm in runs): segs.append([p[c], p[e]]); continue
        q = at(c, m); ang = [k for k in range(8, m - 8) if (q[k + 1][0] - q[k][0]) * (q[k][0] - q[k - 1][0]) < 0 and m > 160]
        fit(q, D[c], -D[e], tol, segs)
    return segs
def draw(m, soft):
    out = []
    for p, inner in trace(mould(m, soft)): out.append((curves(p), inner, p))
    return out

G['u'] = (flip_u(), SOFT, None); m6 = G['six'][0]
def turned(m, w, t): # half turn about the middle of a w by t box
    ys, xs = np.nonzero(m); o = none(); o[np.clip(np.round((t - (ys / K + Y0) - Y0) * K).astype(int), 0, NY * K - 1), np.clip(np.round((w - (xs / K + X0) - X0) * K).astype(int), 0, NX * K - 1)] = True; return cv2.morphologyEx(o.astype(np.uint8), cv2.MORPH_CLOSE, np.ones((3, 3), np.uint8)) > 0
G['nine'] = (turned(m6, 534, CAP), SOFT, None); G['parenright'] = (turned(G['parenleft'][0], 262, 640), SOFT, None)

def main():
    shapes = {n: draw(m, s) for n, (m, s, _) in G.items()}
    # Edges of every shape, row by row, for spacing.
    rows = np.arange(-180, 760, 10); side = {}
    for n, cs in shapes.items():
        m = np.zeros(xx.shape, np.uint8)
        for _, inner, p in sorted(cs, key=lambda c: c[1]): cv2.fillPoly(m, [np.round((p - [X0, Y0]) * K).astype(np.int32)], 0 if inner else 1)
        L, R = [], []
        for y in rows: q = np.nonzero(m[int((y - Y0) * K)])[0]; L.append(q[0] / K + X0 if len(q) else np.nan); R.append(q[-1] / K + X0 if len(q) else np.nan)
        side[n] = np.array(L), np.array(R), np.nanmin(L), np.nanmax(R)
    band = lambda n: (0, XH) if n in 'acegmnopqrsuvwxyz' else (0, CAP)
    DEEP, AIR = 118, 78 # how far into an open side counts, and the space two upright stems keep
    def soft_mean(d): return np.mean(np.minimum(d, DEEP) ** 1.0)
    def hollow(n, right): # average depth of one side
        L, R, a, b = side[n]; lo, hi = band(n); k = (rows >= lo + 20) & (rows <= hi - 20); d = (b - R if right else L - a)[k]; return float(np.mean(np.minimum(np.nan_to_num(d, nan=DEEP), DEEP)))
    LSB, ADV = {}, {}
    for n in shapes:
        a, b = side[n][2:]; l, r = (max(8, AIR / 2 + 3 - .52 * (hollow(n, s) - 4)) for s in (False, True)); w = b - a
        if n in FIGS: ADV[n] = FW + 26; LSB[n] = (ADV[n] - w) / 2 - (8 if n == 'one' else 0); continue
        if n in ('period', 'comma', 'colon', 'semicolon', 'ellipsis', 'periodcentered', 'exclam', 'quoteright', 'quoteleft', 'quotedblleft', 'quotedblright', 'quotesingle'): l = r = 30
        if n == 'j': l = -78
        if n in ('plus', 'minus', 'multiply', 'equal'): l = r = (FW + 26 - w) / 2 if w < 480 else 40
        LSB[n] = l; ADV[n] = l + w + r
    ORDER = ['.notdef', 'space', *G]; glyphs = {}
    for n in ORDER:
        pen = TTGlyphPen(None)
        if n in shapes:
            q = Cu2QuPen(pen, .5, reverse_direction=False); dx = LSB[n] - side[n][2]
            for segs, inner, p in shapes[n]:
                area = np.sum(p[:, 0] * np.roll(p[:, 1], -1) - np.roll(p[:, 0], -1) * p[:, 1]); segs = segs if (area < 0) != inner else [s[::-1] for s in segs[::-1]] # outside clockwise, holes the other way
                R = lambda a: (float(a[0] + dx), float(a[1])); q.moveTo(R(segs[0][0]))
                for s in segs: q.lineTo(R(s[1])) if len(s) == 2 else q.curveTo(R(s[1]), R(s[2]), R(s[3]))
                q.closePath()
        elif n == '.notdef':
            pen.moveTo((40, 0)); pen.lineTo((40, 700)); pen.lineTo((400, 700)); pen.lineTo((400, 0)); pen.closePath()
        glyphs[n] = pen.glyph()
    ADV['.notdef'], ADV['space'] = 440, 232; LSB['.notdef'], LSB['space'] = 40, 0
    # A closer-set 1 for big lone numbers: font-variant-numeric: proportional-nums.
    ORDER.append('one.p'); LSB['one.p'] = 20; ADV['one.p'] = side['one'][3] - side['one'][2] + 58; pen = TTGlyphPen({'one': glyphs['one']}); pen.addComponent('one', (1, 0, 0, 1, round(20 - LSB['one']), 0)); glyphs['one.p'] = pen.glyph()
    # Kerning: bring every pair to the same average gap.
    letters = [n for n in G if len(n) == 1]; marks = ['period', 'comma', 'quoteright', 'quotesingle', 'exclam', 'question', 'hyphen', 'colon']; cap = [c for c in letters if c.isupper()]; low = [c for c in letters if c.islower()]
    def gap(a, b):
        la, lb = band(a), band(b); lo, hi = max(la[0], lb[0]), min(la[1], lb[1])
        if b in ('period', 'comma'): lo, hi = -10, 200
        if b in ('quoteright', 'quotesingle'): lo, hi = 400, 700
        k = (rows >= lo + 10) & (rows <= hi - 10); r = ADV[a] - LSB[a] - (side[a][1] - side[a][2]); l = LSB[b] + side[b][0] - side[b][2]; g = np.nan_to_num(r, nan=300)[k] + np.nan_to_num(l, nan=300)[k]
        allr = np.nan_to_num(r, nan=900) + np.nan_to_num(l, nan=900); near = min(np.min(allr[i:i + 7].min() if i + 7 <= len(allr) else 900) for i in range(len(allr))); return float(np.mean(np.minimum(g, 62 + DEEP))), near
    want = gap('H', 'H')[0] + 6; pairs = []
    for a in letters + ['quoteright', 'four', 'seven', 'one']:
        for b in letters + (marks if a in letters else []):
            if a in low and b in cap: continue
            g, near = gap(a, b); k = -(g - want) * .72
            k = max(k, 34 - near) if k < 0 else min(k, 14); k = int(round(max(-104, k) / 8) * 8)
            if abs(k) >= 8: pairs.append((a, b, k))
    by = {}
    for a, b, k in pairs: by.setdefault((a, k), []).append(b)
    grouped = {}
    for (a, k), bs in by.items(): grouped.setdefault((tuple(bs), k), []).append(a)
    fea = 'languagesystem DFLT dflt; languagesystem latn dflt;\nfeature kern {\n' + ''.join(f'  enum pos [{" ".join(a)}] [{" ".join(b)}] {k};\n' for (b, k), a in grouped.items()) + '} kern;\nfeature pnum { sub one by one.p; } pnum;'
    fb = FontBuilder(1000, isTTF=True); fb.setupGlyphOrder(ORDER); cmap = {u: n for n, u in NAMES.items()}; cmap[32] = cmap[0xa0] = 'space'; fb.setupCharacterMap(cmap); fb.setupGlyf(glyphs)
    fb.setupHorizontalMetrics({n: (round(ADV[n]), glyphs[n].xMin if n != 'one.p' and glyphs[n].numberOfContours else round(LSB[n])) for n in ORDER}); fb.setupHorizontalHeader(ascent=900, descent=-240)
    fb.setupNameTable({'familyName': 'House Rush Display', 'styleName': 'Black', 'uniqueFontIdentifier': 'HouseRushDisplay-Black-1', 'fullName': 'House Rush Display Black', 'psName': 'HouseRushDisplay-Black', 'version': 'Version 1.000'})
    fb.setupOS2(sTypoAscender=900, sTypoDescender=-240, sTypoLineGap=0, usWinAscent=900, usWinDescent=240, sxHeight=XH, sCapHeight=CAP, usWeightClass=900, fsSelection=0x40); fb.setupPost(keepGlyphNames=False); addOpenTypeFeaturesFromString(fb.font, fea)
    os.makedirs(os.path.dirname(OUT), exist_ok=True); fb.font.flavor = 'woff2'; fb.font.save(OUT); fb.font.flavor = None
    if len(sys.argv) > 1: fb.font.save(sys.argv[1])
    print(len(G), 'glyphs', len(pairs), 'pairs', sum(len(g.coordinates) if g.numberOfContours else 0 for g in glyphs.values()), 'points', os.path.getsize(OUT), 'bytes')
main()
