"""Sets the game's name in its own headline face and saves it as one small drawing: flat white, slanted like every other heading, with a yellow roof and a lit window on the O.
   python3 tools/font/logo.py            -> src/ui/wordmark.svg (needs fontTools, brotli; run build.py first if the face has changed)"""
import math, os, sys
from fontTools.ttLib import TTFont
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.transformPen import TransformPen
from fontTools.pens.boundsPen import BoundsPen

HERE = os.path.dirname(os.path.abspath(__file__)); OUT = sys.argv[1] if len(sys.argv) > 1 else os.path.join(HERE, '../../src/ui/wordmark.svg')
font = TTFont(os.path.join(HERE, '../../src/fonts/house-rush-display.woff2')); glyphs, names = font.getGlyphSet(), font.getBestCmap()
SLANT = math.tan(math.radians(7)); TIGHT = 12; CAP = 700; GAP = 92          # slant of .word in kit.css, space between letters, height of capitals, space between the lines
ROOF, OVER, RISE, DROP = 108, 44, 232, 74                                     # roof: thickness, how far it reaches past the O, height of its peak and depth of its eaves from the top of the capitals

def bounds(g): p = BoundsPen(glyphs); glyphs[g].draw(p); return p.bounds
def line(text, size, base):
    """Letters side by side, evenly spaced. Returns [(glyph, transform)], and the width."""
    x = 0; out = []
    for i, c in enumerate(text):
        g = names[ord(c)]; b = bounds(g); air = 30 if text == 'HOUSE' and i == 1 else 0; x += air; out.append((g, x - b[0] * size, base, size, b)); x += (b[2] - b[0]) * size + TIGHT + 34 * size + air # room for the eaves
    return out, x - TIGHT - 34 * size
def draw(items, skip=()):
    d = []
    for i, (g, x, y, s, _) in enumerate(items):
        if i in skip: continue
        p = SVGPathPen(glyphs, ntos=lambda v: f'{v:.0f}'); glyphs[g].draw(TransformPen(p, (s, 0, s * SLANT, -s, x - y * SLANT, y))); d.append(p.getCommands())
    return ''.join(d)
def shape(points, r):
    """A closed outline with rounded corners, slanted with the rest. points: x, y up from the baseline."""
    n = len(points); d = ''
    for i, p in enumerate(points):
        a, b = points[i - 1], points[(i + 1) % n]; q = r[i] if isinstance(r, (list, tuple)) else r
        def to(o): l = math.dist(p, o); k = min(q / l, .5); return (p[0] + (o[0] - p[0]) * k, p[1] + (o[1] - p[1]) * k)
        s, e = to(a), to(b); f = lambda v: f'{v[0] + (v[1] - LOW) * SLANT:.0f} {LOWY - v[1]:.0f}'; d += f"{'L' if i else 'M'}{f(s)}Q{f(p)} {f(e)}"
    return d + 'Z'

top, wide = line('HOUSE', 1, 0); low, w2 = line('RUSH', 1, 0); size = wide / w2; low, _ = line('RUSH', size, 0); drop = GAP + CAP * size
low = [(g, x, drop, s, b) for g, x, _, s, b in low]; LOW, LOWY = 0, 0
_, ox, _, _, b = top[1]; x0, x1 = ox + b[0], ox + b[2]; m = (x0 + x1) / 2                 # the O of HOUSE is drawn anew as a house
half = (x1 - x0) / 2 + OVER; slope = (RISE + DROP) / half; t = ROOF * math.hypot(1, slope)  # thickness measured upright
peak, eave = CAP + RISE, CAP - DROP
roof = shape([(m, peak), (m + half, eave), (m + half - ROOF * slope / math.hypot(1, slope), eave - ROOF / math.hypot(1, slope)), (m, peak - t), (m - half + ROOF * slope / math.hypot(1, slope), eave - ROOF / math.hypot(1, slope)), (m - half, eave)], [40, 30, 30, 10, 30, 30])
under = lambda x, gap: peak - t - gap - abs(x - m) * slope                              # line below the roof
wall = shape([(x0, 0), (x1, 0), (x1, under(x1, 34)), (m, under(m, 34)), (x0, under(x0, 34))], [150, 150, 26, 20, 26])
wx, wy0, wy1 = 88, 138, 440; window = [(m - wx, wy0), (m - wx, wy1), (m + wx, wy1), (m + wx, wy0)]
W0 = min(0, -drop * SLANT) - 10; W1 = wide + CAP * SLANT + 14; H0 = -peak - 6; H1 = drop + 14
svg = f'<svg xmlns="http://www.w3.org/2000/svg" aria-hidden="true" viewBox="{W0:.0f} {H0:.0f} {W1 - W0:.0f} {H1 - H0:.0f}"><path fill="#fffdf5" d="{draw(top, (1,))}{wall}{draw(low)}"/><path fill="#ffd21f" d="{roof}{shape(window, 34)}"/></svg>\n'
open(OUT, 'w').write(svg); print(f'{OUT}: {len(svg)} bytes, {W1 - W0:.0f} x {H1 - H0:.0f}, RUSH at {size:.2f}')
