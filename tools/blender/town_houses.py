"""The three houses of houses.py once more, light enough for the game: flat walls and roofs with tiling surfaces, the same proportions. town.py sets them into the street.
Metres of houses.py: x along the street, y away from it, z up; a metre is K units. Solids are in src/races/_town.ts; keep positions in step."""
import math, numpy as np
import geo
from geo import Geo, lin
from mathutils import Matrix

K, PI, cos, sin = 33, math.pi, math.cos, math.sin
WHITE, CREAM, BRICK, STONE, IRON, WOOD, DECK, DKWOOD, STEEL, BRASS, GLASS = '#f3f1ec', '#efe0c2', '#ffffff', '#b9ae9c', '#2a2830', '#a86f42', '#d3ab7c', '#5c3823', '#c9ced6', '#e0a83a', '#dfeef0'
FL = dict(red='#e8283a', pink='#ff4f9a', rose='#ffb0cc', yellow='#ffd21f', white='#fff6ea', violet='#9a62dd', orange='#ff8a2a', blue='#4d86ee')
LEAF, LEAF2 = '#6f9f3f', '#9dbb48'
R = np.random.default_rng(4); LIGHT = dict(lit=.5, dusk=False)


# ---------------------------------------------------------------- shapes
M, ORIGIN, PAGE = [np.eye(4)], [0., 0.], ['house']
class at:
    """Moves everything built inside it."""
    def __init__(s, x=0, y=0, z=0, rz=0, rx=0, ry=0, k=1): s.m = np.array(Matrix.Translation((x, y, z)) @ Matrix.Rotation(rz, 4, 'Z') @ Matrix.Rotation(ry, 4, 'Y') @ Matrix.Rotation(rx, 4, 'X') @ Matrix.Scale(k, 4))
    def __enter__(s): M.append(M[-1] @ s.m)
    def __exit__(s, *_): M.pop()
class spot:
    """Metres round a point of the town, given in units."""
    def __init__(s, x, z, page='garden'): s.v = x, z, page
    def __enter__(s): s.old = (*ORIGIN, PAGE[0]); ORIGIN[:] = s.v[:2]; PAGE[0] = s.v[2]; M.append(np.eye(4))
    def __exit__(s, *_): ORIGIN[:] = s.old[:2]; PAGE[0] = s.old[2]; M.pop()
def flatuv(v, f, turn=False):
    """Level lines stay level: u runs along each face, v up it; on flat ground u is x."""
    out = []
    for q in f:
        p = v[list(q)]; n = sum(np.cross(p[i] - p[0], p[i + 1] - p[0]) for i in range(1, len(p) - 1)); n = n / (np.linalg.norm(n) + 1e-12)
        if abs(n[1]) > .97: a, b = np.array((1., 0, 0)), np.array((0, 0, -1.))
        else: a = np.cross((0, 1., 0), n); a /= np.linalg.norm(a) + 1e-12; b = np.cross(n, a)
        out.append(np.stack([p @ b, p @ a] if turn else [p @ a, p @ b], 1))
    return np.vstack(out)
def put(m, v, f, t='#ffffff', uv=None, w=1., solid=True, turn=False, page=None):
    v = np.asarray(v, float) @ M[-1][:3, :3].T + M[-1][:3, 3]; v = v[:, [0, 2, 1]] * (K, K, -K) + (ORIGIN[0], 0, ORIGIN[1]); f = [tuple(q) for q in f]
    if solid:  # closed shapes always look outwards
        c = v.mean(0); vol = sum(np.dot(v[q[0]] - c, np.cross(v[q[i]] - c, v[q[i + 1]] - c)) for q in f for i in range(1, len(q) - 1))
        if vol < 0: f = [q[::-1] for q in f]
    geo.add(page or PAGE[0], m, Geo(v, f, flatuv(v, f, turn) if uv is None else np.asarray(uv, float)), t, w)
SIDES = dict(b=(0, 3, 2, 1), t=(4, 5, 6, 7), f=(0, 1, 5, 4), r=(1, 2, 6, 5), k=(2, 3, 7, 6), l=(3, 0, 4, 7))
def block(m, x0, x1, y0, y1, z0, z1, t='#ffffff', skip='b', **k):
    """skip: faces nobody sees. b below, t top, f front, k back, l left, r right."""
    put(m, [(x, y, z) for z in (z0, z1) for x, y in ((x0, y0), (x1, y0), (x1, y1), (x0, y1))], [q for s, q in SIDES.items() if s not in skip], t, solid=False, **k)
def box(m, x, y, z, wide, d, h, t='#ffffff', skip='b', rz=0, rx=0, ry=0, **k):
    """x and y are its middle, z its underside."""
    with at(x, y, z, rz, rx, ry): block(m, -wide / 2, wide / 2, -d / 2, d / 2, 0, h, t, skip, **k)
def unit(v): v = np.asarray(v, float); return v / np.linalg.norm(v)
def frame3(d): a = unit(np.cross(d, (0, 0, 1) if abs(d[2]) < .95 else (1, 0, 0))); return a, np.cross(a, d)
def beam(m, p, q, wide, h=None, t='#ffffff', ends=True, **k):
    p, q = np.asarray(p, float), np.asarray(q, float); a, b = frame3(unit(q - p)); h = h or wide; put(m, [c + a * s * wide / 2 + b * e * h / 2 for c in (p, q) for s, e in ((-1, -1), (1, -1), (1, 1), (-1, 1))], [(0, 4, 5, 1), (1, 5, 6, 2), (2, 6, 7, 3), (3, 7, 4, 0)] + ([(0, 1, 2, 3), (7, 6, 5, 4)] if ends else []), t, **k)
def rod(m, p, q, r, r1=None, t='#ffffff', n=6, caps=False, **k):
    p, q = np.asarray(p, float), np.asarray(q, float); d = unit(q - p); a, b = frame3(d); r1 = r if r1 is None else r1; A = np.arange(n + 1) * 2 * PI / n; L = np.linalg.norm(q - p) * K; v = [o + (a * cos(e) - b * sin(e)) * s for o, s in ((p, r), (q, r1)) for e in A]; c = 2 * PI * max(r, r1) * K / n
    f = [(i, i + 1, i + n + 2, i + n + 1) for i in range(n)]; uv = [u for i in range(n) for u in ((i * c, 0), (i * c + c, 0), (i * c + c, L), (i * c, L))]
    if caps: f += [tuple(range(n))[::-1], tuple(range(n + 1, 2 * n + 1))]; uv += [(cos(e) * r * K, sin(e) * r * K) for e in A[:-1]] * 2
    put(m, v, f, t, [u[::-1] for u in uv] if m == 'oak' else uv, **{'solid': caps, **k})   # the grain runs along
def rope(m, pts, r, t, n=4, **k):
    for a, b in zip(pts, pts[1:]): rod(m, a, b, r, t=t, n=n, **k)
def lathe(m, prof, x=0, y=0, z=0, t='#ffffff', n=12, turns=None, tile=1., **k):
    """Profile from the bottom up on the outside. turns: how many whole repeats of `tile` cm go round it."""
    A = np.arange(n + 1) * 2 * PI / n; c = (turns * tile if turns else 2 * PI * max(r for r, _ in prof) * K) / n; S = np.r_[0, np.cumsum([math.dist(a, b) for a, b in zip(prof, prof[1:])])] * K
    v = [(x + r * cos(a), y + r * sin(a), z + h) for r, h in prof for a in A]; f, uv = [], []
    for j in range(len(prof) - 1):
        for i in range(n):
            q = [(j, i), (j, i + 1), (j + 1, i + 1), (j + 1, i)]
            if prof[j][0] < 1e-6: q.pop(1)
            elif prof[j + 1][0] < 1e-6: q.pop(2)
            f.append([a * (n + 1) + b for a, b in q]); uv += [(S[a], b * c) if m == 'oak' else (b * c, S[a]) for a, b in q]
    put(m, v, f, t, uv, solid=False, **k)
def plate(m, pts, off, t='#ffffff', skip=(), **k):
    """A flat outline given thickness. skip: 0 its first face, 1 the one moved by off."""
    p = np.asarray(pts, float); o = np.asarray(off, float); n = len(p); nrm = sum(np.cross(p[i] - p[0], p[i + 1] - p[0]) for i in range(1, n - 1)); f = [tuple(range(n))[::-1], tuple(range(n, 2 * n))] + [(i, (i + 1) % n, (i + 1) % n + n, i + n) for i in range(n)]; f = [q for i, q in enumerate(f) if i not in skip]
    put(m, np.vstack([p, p + o]), f if nrm @ o > 0 else [q[::-1] for q in f], t, solid=False, **k)
def card(m, p, t='#ffffff', uv=None, **k): put(m, p, [tuple(range(len(p)))], t, uv, solid=False, **k)
def bud(x, y, z, r, t, **k): a = R.uniform(0, 1.5); put('matte', [(x + cos(a + i * PI / 2) * r, y + sin(a + i * PI / 2) * r, z) for i in range(4)] + [(x, y, z + r * .8)], [(0, 1, 4), (1, 2, 4), (2, 3, 4), (3, 0, 4)], t, solid=False, w=.3, **k)
def ball(m, x, y, z, r, t, sz=1., n=8, rings=5, bump=0., lo=.62, **k):
    """lo: how much darker it is underneath, for leaves."""
    A = np.arange(n + 1) * 2 * PI / n; v, f, uv = [], [], []; ph = R.uniform(0, 9, 3)
    for j in range(rings + 1):
        e = -PI / 2 + PI * j / rings
        for a in A: q = 1 + bump * (sin(a * 3 + ph[0] + j) * .5 + sin(a * 5 + ph[1] - j * 2) * .35 + sin(a * 2 + e * 4 + ph[2]) * .4); v.append((x + cos(e) * cos(a) * r * q, y + cos(e) * sin(a) * r * q, z + sin(e) * r * sz * q))
    for j in range(rings):
        for i in range(n):
            q = [(j, i), (j, i + 1), (j + 1, i + 1), (j + 1, i)]; q = q[:1] + q[2:] if j == 0 else q[:3] if j == rings - 1 else q; f.append([a * (n + 1) + b for a, b in q]); uv += [(b * 2 * PI * r * K / n, a * PI * r * sz * K / rings) for a, b in q]
    c = lin(t); s = np.array([lo + (1 - lo) * (sin(-PI / 2 + PI * (i // (n + 1)) / rings) * .5 + .5) for i in range(len(v))]); put(m, v, f, c[None] * s[:, None], uv, solid=False, **k)
def leaves(c, r, n, size, t, w=.25, up=-.5):
    """Folded leaves standing out of a crown, so that its edge is not round. c, r: middle and half sizes."""
    v, f, col = [], [], []; base = lin(t); c, r = np.asarray(c, float), np.asarray(r, float)
    for i in range(n):
        d = unit(R.normal(0, 1, 3)); d[2] = abs(d[2]) if d[2] < up else d[2]; p = c + d * r * R.uniform(.9, 1.08); a = unit(np.cross(d + R.normal(0, .5, 3), R.normal(0, 1, 3))); b = unit(np.cross(d + R.normal(0, .4, 3), a)); s = size * R.uniform(.7, 1.3); k = len(v)
        v += [p - b * s, p + a * s * .5, p + b * s, p - a * s * .5]; f.append((k, k + 1, k + 2, k + 3)); col += [base * R.uniform(.55, 1.0) * (.72 + .28 * d[2])] * 4
    put('leaf', v, f, np.array(col), np.zeros((4 * n, 2)), w=w, solid=False)
def bush(x, y, r, h=None, z=0., t=LEAF, flowers=(), k=8, n=8):
    h = h or r; ball('leafage', x, y, z + h * .75, r, t, h / r, n, 5, .07, w=.6); leaves((x, y, z + h * .75), (r, r, h), int(14 + r * 30), .085, t)
    for i in range(k if flowers else 0): a, e = R.uniform(0, 2 * PI), R.uniform(.1, 1.4); bud(x + cos(a) * cos(e) * r * .98, y + sin(a) * cos(e) * r * .98, z + h * .75 + sin(e) * h * .97, R.uniform(.05, .08), FL[flowers[i % len(flowers)]])


# ---------------------------------------------------------------- building parts
def glow(share=.3): return 'lit' if LIGHT['lit'] > share else 'pane'
def cell(c, r): u, v = c / 4 + .004, r / 2 + .004; return [(u, v), (u + .242, v), (u + .242, v + .492), (u, v + .492)]   # one of the eight rooms painted behind the windows
def roof(m, a, b, c, d, t, thick=.13, edge=WHITE, under=True):
    """One slope: a, b along the eave, c, d along the ridge above b and a."""
    p = [np.asarray(q, float) for q in (a, b, c, d)]; n = np.cross(p[1] - p[0], p[3] - p[0]); p = p if n[2] > 0 else [p[1], p[0], p[3], p[2]]; o = np.array((0, 0, -thick)); card(m, p, t); v = np.vstack([p, [q + o for q in p]]); put('satin', v, [(1, 0, 4, 5), (2, 1, 5, 6), (0, 3, 7, 4)] + ([(7, 6, 5, 4)] if under else []), edge, solid=False, w=.5)
def ridge(p, q, t, r=.1): rod('shingle', p, q, r, t=t, n=6, caps=True, w=.5)
def window(x, z, w, h, grid=(2, 2), trim=WHITE, shutter=None, boxed=None, on=0., head=True, sill=True):
    """In a wall whose outside looks along -y; x is its middle, z its underside. `on` is how far the wall face lies out."""
    lit = R.random() < LIGHT['lit']
    with at(x, -on, z):
        card('lit' if lit else 'pane', [(-w / 2, -.03, 0), (w / 2, -.03, 0), (w / 2, -.03, h), (-w / 2, -.03, h)], uv=cell(R.integers(4), R.integers(2)), w=.6); q = .085
        for s in (-1, 1): block('satin', s * (w / 2 + q / 2) - q / 2, s * (w / 2 + q / 2) + q / 2, -.15, 0, -q, h + q, trim, 'bk')
        block('satin', -w / 2, w / 2, -.15, 0, h, h + q, trim, 'klr')
        for i in range(1, grid[0]): e = -w / 2 + w * i / grid[0]; block('satin', e - .02, e + .02, -.085, -.03, 0, h, trim, 'bkt', w=.5)
        for i in range(1, grid[1]): e = h * i / grid[1]; block('satin', -w / 2, w / 2, -.09, -.03, e - .02, e + .02, trim, 'klr', w=.5)
        if sill: block('satin', -w / 2 - .17, w / 2 + .17, -.26, 0, -q - .07, -q + .01, trim, 'k')
        if head: block('satin', -w / 2 - .19, w / 2 + .19, -.25, 0, h + q, h + q + .13, trim, 'k')
        if shutter:
            for s in (-1, 1): e = w * .46; sx = s * (w / 2 + q + e / 2 + .02); block('satin', sx - e / 2, sx + e / 2, -.09, 0, -.04, h + .04, shutter, 'k'); [card('louvre', [(sx - e / 2 + .05, -.098, a), (sx + e / 2 - .05, -.098, a), (sx + e / 2 - .05, -.098, b), (sx - e / 2 + .05, -.098, b)], shutter, w=.8) for a, b in ((.04, h / 2 - .03), (h / 2 + .03, h - .04))]
        if boxed:
            block('satin', -w / 2 - .05, w / 2 + .05, -.42, -.14, -.36, -.12, shutter or WOOD, 'k'); block('leafage', -w / 2, w / 2, -.4, -.16, -.12, -.02, LEAF, 'bk')
            for i in range(int(w * 14)): bud(R.uniform(-.5, .5) * w, R.uniform(-.42, -.18), R.uniform(-.04, .06), R.uniform(.05, .075), FL[boxed[i % len(boxed)]])
def door(x, z, w, h, t, trim=WHITE, on=0., glazed=False, wreath=False):
    with at(x, -on, z):
        for s in (-1, 1): block('satin', s * (w / 2 + .05) - .05, s * (w / 2 + .05) + .05, -.17, 0, 0, h + .42, trim, 'bk')
        block('satin', -w / 2, w / 2, -.17, 0, h, h + .06, trim, 'klr'); block('satin', -w / 2 - .17, w / 2 + .17, -.21, 0, h + .42, h + .52, trim, 'k'); card(glow(), [(-w / 2, -.03, h + .06), (w / 2, -.03, h + .06), (w / 2, -.03, h + .42), (-w / 2, -.03, h + .42)], uv=[(.05, .85), (.2, .85), (.2, .95), (.05, .95)])
        block('gloss', -w / 2, w / 2, -.08, 0, 0, h, t, 'bk')
        for a, b in ((.12, .36), (.46, .9)):
            for s in (-1, 1):
                e = s * w * .22
                if glazed and a > .4: card(glow(), [(e - w * .15, -.088, h * a), (e + w * .15, -.088, h * a), (e + w * .15, -.088, h * b), (e - w * .15, -.088, h * b)], uv=[(.05, .1), (.2, .1), (.2, .4), (.05, .4)])
                else: block('gloss', e - w * .16, e + w * .16, -.105, -.08, h * a, h * b, t, 'k')
        ball('metal', w * .38, -.14, h * .47, .05, BRASS, n=6, rings=4, lo=1)
        if wreath: [ball('leafage', cos(a) * .17, -.12, h * .72 + sin(a) * .17, .065, LEAF, n=5, rings=3) for a in np.arange(8) * PI / 4]; [bud(cos(a) * .17, -.17, h * .72 + sin(a) * .17, .04, FL['pink']) for a in np.arange(5) * 1.26]
def picket(p, q, h=.85, gap=.17, t=WHITE):
    p, q = np.array(p, float), np.array(q, float); L = np.linalg.norm(q - p)
    with at(*p, 0, rz=math.atan2(q[1] - p[1], q[0] - p[0])):
        for z in (h * .28, h * .68): block('satin', 0, L, .012, .05, z, z + .07, t, 'blr', w=.5)
        n = int(L / gap); g = L / n; v, f = [], []; w = .05
        for i in range(n): x = (i + .5) * g; e = h + R.uniform(-.012, .012); k = len(v); o = [(x - w, .06), (x + w, .06), (x + w, e - .07), (x, e), (x - w, e - .07)]; v += [(a, -.015, z) for a, z in o] + [(a, .012, z) for a, z in o]; f += [(k, k + 1, k + 2, k + 3, k + 4), (k + 9, k + 8, k + 7, k + 6, k + 5), (k + 1, k + 6, k + 7, k + 2), (k + 5, k, k + 4, k + 9), (k + 2, k + 7, k + 8, k + 3), (k + 9, k + 4, k + 3, k + 8)]
        put('satin', v, f, t, solid=False, w=.5)
        for x in (0, L): block('satin', x - .065, x + .065, -.045, .085, 0, h + .12, t); block('satin', x - .095, x + .095, -.075, .115, h + .12, h + .17, t, ''); ball('satin', x, .02, h + .24, .075, t, n=6, rings=4, lo=1)
def rail(p, q, h=.9, t=WHITE, gap=.17, slats=False):
    p, q = np.array(p, float), np.array(q, float); up = np.array((0, 0, 1.)); beam('satin', p + up * h, q + up * h, .1, .07, t); beam('satin', p + up * .12, q + up * .12, .05, .05, t, False, w=.5); n = max(2, int(np.linalg.norm((q - p)[:2]) / gap))
    if slats: [beam('satin', p + up * z, q + up * z, .03, .05, t, False, w=.5) for z in (.32, .52, .72)]
    else: [beam('satin', p + (q - p) * i / n + up * .12, p + (q - p) * i / n + up * h, .042, .042, t, False, w=.4) for i in range(1, n)]
def post(x, y, z0, z1, w=.13, t=WHITE): e = w / 2; block('satin', x - e, x + e, y - e, y + e, z0, z1, t, 'bt'); block('satin', x - e - .04, x + e + .04, y - e - .04, y + e + .04, z0, z0 + .16, t); block('satin', x - e - .045, x + e + .045, y - e - .045, y + e + .045, z1 - .14, z1 - .04, t, '')
def lantern(x, y, z): lathe('satin', [(0, 0), (.09, 0), (.09, .03), (.06, .03)], x, y, z, IRON, 4); lathe('bulb', [(.06, .03), (.06, .18)], x, y, z, n=4); lathe('satin', [(.11, .18), (.02, .28), (0, .32)], x, y, z, IRON, 4)
def lights(p, q, n, dip):
    p, q = np.array(p, float), np.array(q, float); P = [p + (q - p) * i / (n - 1) - np.array((0, 0, dip * 4 * i / (n - 1) * (1 - i / (n - 1)))) for i in range(n)]; rope('rubber', P[::2] + ([P[-1]] if n % 2 == 0 else []), .011, '#1d1b22', 3, w=.1)
    for c in P[1:-1]: lathe('bulb', [(0, -.12), (.055, -.05), (0, .02)], *c, n=4, w=.2)
def bird(x, y, z, t='#f4fbff', rz=0., k=1.):
    with at(x, y, z, rz=rz, k=k): ball('satin', 0, 0, .13, .1, t, .8, 6, 4, lo=1); ball('satin', .1, 0, .24, .06, t, n=6, rings=4, lo=1); rod('satin', (.14, 0, .24), (.25, 0, .22), .02, .003, FL['orange'], 4); [plate('satin', [(-.02, s * .1, .13), (-.28, s * .06, .16), (-.05, s * .08, .22)], (0, .02, 0), '#a9a4a0') for s in (-1, 1)]
def mailbox(x, y, t): block('satin', x - .045, x + .045, y - .045, y + .045, 0, .85, WHITE); block('gloss', x - .1, x + .1, y - .21, y + .21, .85, 1.0, t, ''); rod('gloss', (x, y - .21, 1.0), (x, y + .21, 1.0), .1, t=t, n=10, caps=True); block('gloss', x - .13, x - .11, y + .03, y + .07, .95, 1.17, FL['red'], '')


# ---------------------------------------------------------------- the family's
def family():
    Y, S, T = '#ffc936', '#5f7fa6', '#2f7f8f'; X0, X1, Y0, Y1, H, RZ = -2.6, 2.6, -.3, 4.2, 5.1, 2.1; ym, hy = (Y0 + Y1) / 2, (Y1 - Y0) / 2; sl = RZ / hy
    for m, z0, z1, e, t in (('brick', 0, .34, .03, BRICK), ('siding', .34, H, 0, Y)): block(m, X0 - e, X1 + e, Y0 - e, Y1 + e, z0, z1, t, 'bt')
    plate('siding', [(X0, Y0, H), (X0, Y1, H), (X0, ym, H + RZ)], (X1 - X0, 0, 0), Y)
    for x in (X0, X1):
        for y in (Y0, Y1): block('satin', x - .07, x + .07, y - .07, y + .07, .3, H, WHITE, 'bt')
    e, lip = .45, .35
    for s in (-1, 1): y = ym + s * (hy + lip); z = H - lip * sl; roof('shingle', (X0 - e, y, z + .12), (X1 + e, y, z + .12), (X1 + e, ym, H + RZ + .12), (X0 - e, ym, H + RZ + .12), S); [beam('satin', (x, y, z), (x, ym, H + RZ), .07, .24, WHITE) for x in (X0 - e, X1 + e)]; rod('satin', (X0 - e, y + s * .07, z + .06), (X1 + e, y + s * .07, z + .06), .07, t=WHITE, n=6, caps=True); rope('satin', [(X1 - .1, y + s * .05, H - .3), (X1 - .1, ym + s * (hy + .1), H - .6), (X1 - .1, ym + s * (hy + .1), .1)], .045, WHITE, 6)
    ridge((X0 - e, ym, H + RZ + .13), (X1 + e, ym, H + RZ + .13), S)
    # gable that steps forward, with a bay below it
    gx0, gx1, gy = -2.35, -.05, -.95; gm, gw, gh = (gx0 + gx1) / 2, (gx1 - gx0) / 2, 1.75; gs = gh / gw; block('brick', gx0 - .02, gx1 + .02, gy - .02, Y0, 0, .34, BRICK, 'btk'); block('siding', gx0, gx1, gy, Y0, .34, H, Y, 'btk'); plate('scales', [(gx0, gy, H), (gx1, gy, H), (gm, gy, H + gh)], (0, 2.4, 0), WHITE, skip=(1,)); block('satin', gx0 - .05, gx1 + .05, gy - .1, gy, H - .06, H + .1, WHITE, 'k'); [block('satin', x - .07, x + .07, gy - .07, gy + .07, .3, H, WHITE, 'bt') for x in (gx0, gx1)]
    for s in (-1, 1): x, z = gm + s * (gw + .3), H - .3 * gs + .1; roof('shingle', (x, gy - .32, z), (x, .3, z), (gm, 1.5, H + gh + .1), (gm, gy - .32, H + gh + .1), S); beam('satin', (x, gy - .35, z - .1), (gm, gy - .35, H + gh + .02), .07, .24, WHITE)
    ridge((gm, gy - .34, H + gh + .11), (gm, 1.5, H + gh + .11), S); window(gm, H + .32, .5, .62, on=-gy + .03); window(gm, 3.15, 1.25, 1.3, (3, 2), shutter=T, boxed=('red', 'white', 'pink'), on=-gy + .03)
    by = gy - .55; P = [(gm - .95, gy), (gm - .6, by), (gm + .6, by), (gm + .95, gy)]; up = lambda q, z: [(x, y, z) for x, y in q]; grow = lambda k, o: [(gm + (x - gm) * k, y - o) for x, y in P]
    plate('brick', up(P, 0), (0, 0, .75), BRICK, skip=(0,)); plate('satin', up(grow(1.08, .05), .75), (0, 0, .1), WHITE); plate('satin', up(grow(1.1, .08), 2.2), (0, 0, .14), WHITE)
    for i, (a, b) in enumerate(zip(P, P[1:])):
        card(glow(), [(*a, .85), (*b, .85), (*b, 2.2), (*a, 2.2)], uv=cell(1 + (i == 1), 1)); beam('satin', (*a, 1.75), (*b, 1.75), .05, .05, WHITE, False)
        for u in np.linspace(0, 1, 4 if i == 1 else 2): x, y = a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u; beam('satin', (x, y, .85), (x, y, 2.2), .09, .09, WHITE, False)
    e = [(*q, 2.36) for q in grow(1.18, .12)]; t0, t1 = (gm - .5, gy, 2.95), (gm + .5, gy, 2.95); [card('shingle', c, S) for c in ([e[0], e[1], t0], [e[1], e[2], t1, t0], [e[2], e[3], t1])]
    # front wall, porch, door
    window(1.35, 3.2, 1.35, 1.25, (3, 2), shutter=T, on=-Y0 + .04, boxed=('yellow', 'orange', 'white')); door(1.1, .4, .85, 1.85, '#d8342c', on=-Y0 + .04, wreath=True); window(2.1, 1.05, .5, 1.1, (1, 2), on=-Y0 + .04)
    block('boards', -.05, 2.72, -1.62, Y0, 0, .35, DECK, 'bk'); [block('boards', .45, 1.75, -1.86 - i * .24, -1.62, 0, .24 - i * .11, DECK, 'bk') for i in range(2)]
    for x in (.12, .5, 1.72, 2.6): post(x, -1.5, .35, 2.45)
    rail((1.72, -1.5, .35), (2.6, -1.5, .35), .75); rail((2.62, -1.5, .35), (2.62, -.3, .35), .75); block('satin', -.05, 2.75, -1.58, -1.42, 2.42, 2.62, WHITE, ''); roof('shingle', (-.1, -1.8, 2.7), (2.9, -1.8, 2.7), (2.9, Y0, 3.1), (-.1, Y0, 3.1), S); lantern(1.75, -.5, 1.7); lantern(1.1, -1.2, 2.1)
    with at(2.2, -.95, .35, rz=-.5): block('boards', -.25, .25, -.24, .24, .25, .32, WHITE, ''); block('boards', -.25, .25, .2, .24, .32, .85, WHITE); [block('satin', a * .22 - .025, a * .22 + .025, b * .2 - .025, b * .2 + .025, 0, .5, WHITE) for a in (-1, 1) for b in (-1, 1)]; block('fabric', -.21, .21, -.22, .18, .32, .4, FL['yellow'])
    with at(X0, 0, 0, rz=-PI / 2): [window(y, z, .95, 1.25, shutter=T, on=.04) for y, z in ((-1, 1.05), (-3, 1.05), (-1, 3.2), (-3, 3.2))]; window(-1.95, H + .55, .55, .7, on=.04)
    with at(X1, 0, 0, rz=PI / 2): [window(y, 3.2, .95, 1.25, shutter=T, on=.04) for y in (.9, 2.9)]; window(1.95, H + .55, .55, .7, on=.04)
    with at(0, Y1, 0, rz=PI): [window(x, z, .95, 1.25, shutter=T, on=.04, boxed=b) for x, z, b in ((-1.7, 3.2, None), (1.6, 3.2, ('red', 'white')), (1.7, 1.05, None))]; window(0, 3.35, .6, .9, on=.04); door(-.2, .36, .9, 1.9, T, on=.04, glazed=True); block('flags', -1, .6, -.3, 0, 0, .34, STONE, 'k'); lantern(-.95, -.12, 1.75)
    # chimney, aerial
    block('brick', 1.3, 1.95, 2.35, 2.95, H + 1.2, H + 3.05, BRICK, 'bt'); block('rock', 1.2, 2.05, 2.25, 3.05, H + 3.05, H + 3.17, '#c5beb4', ''); [lathe('brick', [(.1, 0), (.085, .33), (.06, .33), (.05, .1)], 1.47 + i * .3, 2.65, H + 3.15, BRICK, 8) for i in (0, 1)]
    rod('metal', (-1.9, 2, H + RZ), (-1.9, 2, H + RZ + 1.15), .022, t=STEEL, n=4); rod('metal', (-2.4, 2, H + RZ + 1), (-1.4, 2, H + RZ + 1), .016, t=STEEL, n=4); [rod('metal', (-2.35 + i * .18, 1.7, H + RZ + 1), (-2.35 + i * .18, 2.3, H + RZ + 1), .012, t=STEEL, n=3) for i in range(6)]
    garage(Y, S)
    # fence and garden
    y = -3.85; [picket(p, q) for p, q in (((-6, y), (.45, y)), ((-6, 4.6), (-6, y)), ((1.75, y), (2.8, y)), ((5.85, y), (5.85, 4.6)))]; PAGE[0] = 'garden'
    [bush(-5.45 + i * .42, -3.35, .27, .24, flowers=('red', 'yellow', 'pink', 'white')) for i in range(7)]; [bush(x, -1.85, .32, .32, flowers=(f, 'rose')) for x, f in ((-2.35, 'white'), (-.1, 'pink'))]; [bush(x, yy, r, h) for x, yy, r, h in ((-2.95, .3, .32, .5), (-3, 3.7, .35, .55), (.1, 4.75, .34, .4), (2.2, 4.7, .3, .4))]
    for i in range(4): bush(.38, -3.4 + i * .42, .17, .17, t=LEAF2, flowers=('violet', 'blue'), k=6, n=6); bush(1.85, -3.4 + i * .42, .17, .17, t=LEAF2, flowers=('yellow', 'orange'), k=6, n=6)
    apple(-4.75, 3.45, 4.95, 1.5)
    with at(-4.4, -.55, 0):  # swings
        for s in (-1, 1): [beam('gloss', p, q, w, t=FL['red']) for p, q, w in (((s * 1.15, 0, 2.05), (s * 1.3, -.7, 0), .09), ((s * 1.15, 0, 2.05), (s * 1.3, .7, 0), .09), ((s * 1.24, -.4, .85), (s * 1.24, .4, .85), .06))]
        rod('gloss', (-1.3, 0, 2.07), (1.3, 0, 2.07), .06, t=FL['yellow'], n=8, caps=True)
        for x, k, c in ((-.5, .38, 'yellow'), (.5, -.12, 'blue')): [rod('metal', (x + s * .2, 0, 2.05), (x + s * .2, sin(k) * 1.5, 2.05 - cos(k) * 1.5), .014, t=STEEL, n=3) for s in (-1, 1)]; box('gloss', x, sin(k) * 1.5, 2.02 - cos(k) * 1.5, .48, .22, .05, FL[c], '', rx=k)
    lathe('gloss', [(.62, 0), (.68, .12), (.66, .24), (.58, .24), (.56, .18)], -2.55, -2.65, .02, '#2cc4dc', 20); lathe('sea', [(.57, 0), (0, 0)], -2.55, -2.65, .19, '#7fd6e0', 20); ball('gloss', -2.4, -2.6, .28, .1, FL['yellow'], n=8, lo=1); ball('gloss', -3.6, -2.4, .16, .15, FL['red'], n=10, rings=6, lo=1); mailbox(2.3, -4.08, FL['yellow'])
    for i in range(3): bush(5.45, -3.2 + i * 1.1, .3, .34, flowers=('white', 'yellow', 'orange'))
    PAGE[0] = 'house'
def garage_things(I0, I1):
    """What stands along the garage walls, x = I0 and I1. A race that starts in there puts its own in place of this."""
    # along the left wall a bench with tools over it, along the right one shelves
    block('oak', I0, I0 + .24, .5, 2.4, .86, .93, '#d9a566', ''); [block('oak', I0 + .02, I0 + .22, y - .04, y + .04, 0, .86, '#b98550') for y in (.55, 1.45, 2.35)]; block('satin', I0 + .02, I0 + .22, .62, 1.38, .3, .84, '#c9443a', ''); [block('metal', I0 + .22, I0 + .235, .8, 1.2, z, z + .03, STEEL, 'l') for z in (.45, .62, .78)]
    block('card', I0 + .005, I0 + .03, .55, 2.35, 1.12, 1.95, '#c8a06c', 'l'); card('pane', [(I0 + .01, 2.6, 1.15), (I0 + .01, 3.3, 1.15), (I0 + .01, 3.3, 1.85), (I0 + .01, 2.6, 1.85)], uv=cell(0, 0))
    for i, (c, w, l) in enumerate((('red', .05, .5), ('yellow', .07, .42), ('blue', .05, .56), ('orange', .09, .36), ('violet', .05, .46), ('red', .06, .3), ('blue', .1, .24))): y = .68 + i * .25; block('gloss', I0 + .03, I0 + .06, y - w / 2, y + w / 2, 1.85 - l, 1.85 - l * .55, FL[c], 'l'); block('metal', I0 + .03, I0 + .05, y - w * .28, y + w * .28, 1.85 - l * .55, 1.87, STEEL, 'l')
    [lathe('gloss', [(.07, 0), (.075, .16), (.07, .18), (0, .18)], I0 + .12, 1.6 + i * .2, .93, c, 10) for i, c in enumerate((FL['yellow'], '#2cc4dc', WHITE, FL['orange']))]
    for z in (.45, 1.0, 1.55): block('oak', I1 - .24, I1, .45, 3.35, z, z + .04, '#d9a566', '')
    for y in (.5, 1.9, 3.3): block('oak', I1 - .24, I1 - .2, y - .03, y + .03, 0, 1.9, '#b98550')
    q = np.random.default_rng(8); things = [('card', '#c69a63'), ('gloss', FL['blue']), ('gloss', FL['red']), ('card', '#d8b27c'), ('satin', '#2f7f8f'), ('gloss', FL['yellow'])]
    for z in (.02, .49, 1.04, 1.59):
        y = .58
        while y < 3.0: l = q.uniform(.18, .32); m, c = things[q.integers(6)]; block(m, I1 - .22, I1 - .03, y, y + l, z, z + q.uniform(.16, .36), c); y += l + q.uniform(.04, .14)
    [ball('gloss', I1 - .12, y, 2.02, .1, c, n=10, rings=6, lo=1) for y, c in ((1.2, FL['orange']), (2.5, WHITE))]
def garage(Y, S):
    """Hollow, doors up at both ends. Inside there is room 2.3 m wide between what stands along the walls."""
    a0, a1, b0, b1, h = 2.65, 5.55, .1, 3.7, 2.45; am, hw = (a0 + a1) / 2, (a1 - a0) / 2; rs = 1.25 / hw; W = '#efe6d2'; o0, o1, oh = am - 1.15, am + 1.15, 2.15
    block('brick', a1 - .02, a1 + .04, b0 - .02, b1 + .02, 0, .34, BRICK, 'btl'); card('siding', [(a1, b0, .34), (a1, b1, .34), (a1, b1, h), (a1, b0, h)], Y); card('siding', [(a0, b1, 0), (a0, b0, 0), (a0, b0, h), (a0, b1, h)], Y)
    for y, s in ((b0, 1), (b1, -1)):  # end walls round the opening, with the shingled gable over it
        i0, i1 = sorted((y, y + s * .14)); j0, j1 = sorted((y - s * .06, y + s * .16))
        for x0, x1 in ((a0, o0), (o1, a1)): block('siding', x0, x1, i0, i1, 0, h, Y, 'bt')
        block('siding', o0, o1, i0, i1, oh, h, Y, 'tlr'); plate('scales', [(a0, y, h), (a1, y, h), (am, y, h + 1.25)], (0, s * .06, 0), WHITE); block('satin', a0 - .05, a1 + .05, y - .08, y + .08, h - .07, h + .08, WHITE, ''); block('satin', o0, o1, j0, j1, oh - .02, oh + .08, WHITE, 'lr')
        for x in (o0 - .05, o1 + .05): block('satin', x - .06, x + .06, j0, j1, 0, oh + .06, WHITE)
    for s in (-1, 1): x, z = am + s * (hw + .28), h - .28 * rs + .1; roof('shingle', (x, b0 - .3, z), (x, b1 + .2, z), (am, b1 + .2, h + 1.35), (am, b0 - .3, h + 1.35), S, under=False); [beam('satin', (x, y, z - .1), (am, y, h + 1.27), .07, .22, WHITE) for y in (b0 - .33, b1 + .23)]
    ridge((am, b0 - .33, h + 1.36), (am, b1 + .23, h + 1.36), S)
    # inside: boarded walls, open rafters, floor
    I0, I1 = a0 + .06, a1 - .06; card('boards', [(I0, b0, 0), (I0, b1, 0), (I0, b1, h), (I0, b0, h)], W, turn=True, w=1.5); card('boards', [(I1, b1, 0), (I1, b0, 0), (I1, b0, h), (I1, b1, h)], W, turn=True, w=1.5); card('asphalt', [(I0, b0 - .02, .012), (I1, b0 - .02, .012), (I1, b1 + .02, .012), (I0, b1 + .02, .012)], '#b9bab6', w=1.5)
    card('boards', [(a1, b0, h), (a1, b1, h), (am, b1, h + 1.25), (am, b0, h + 1.25)][::-1], '#d9b98c'); card('boards', [(a0, b0, h), (a0, b1, h), (am, b1, h + 1.25), (am, b0, h + 1.25)], '#d9b98c')
    for i, y in enumerate(np.linspace(b0 + .3, b1 - .3, 5)): [beam('boards', (am + s * hw, y, h + .02), (am, y, h + 1.2), .06, .12, '#c79b68', False) for s in (-1, 1)]; beam('boards', (a0, y, h + .03), (a1, y, h + .03), .06, .12, '#c79b68', False) if i % 2 == 0 else None
    block('satin', o0 + .02, o1 - .02, b0 + .25, 1.75, oh + .1, oh + .16, WHITE, ''); [block('metal', x - .02, x + .02, b0, 1.9, oh + .04, oh + .09, STEEL, '') for x in (o0 + .04, o1 - .04)]  # the front door, rolled up under the ceiling
    for x in (o0 - .62, o1 + .62): q = .6; block('boards', x - q, x + q, b1 + .02, b1 + .1, .06, oh, '#2f7f8f', 'f', turn=True); [block('satin', x - q, x + q, b1 + .1, b1 + .13, z, z + .1, WHITE, 'f') for z in (.12, 1.05, oh - .16)]  # the back doors, folded flat against the wall outside
    garage_things(I0, I1)
    with at(am, b0 - .03): block('satin', -.4, .4, -.225, -.175, 2.62, 3.17, WHITE, ''); block('satin', -.18, .18, -.24, -.225, 2.72, 3.0, FL['red'], 'k'); block('satin', -.14, .14, -.25, -.24, 2.75, 2.96, WHITE, 'k'); [rod('gloss', (cos(a) * .17, -.42 + sin(a) * .17, 2.68), (cos(a + PI / 5) * .17, -.42 + sin(a + PI / 5) * .17, 2.68), .017, t=FL['orange'], n=4) for a in np.arange(10) * PI / 5]
    lantern(2.85, -.05, 1.75); lantern(5.4, -.05, 1.75); ball('gloss', 5.45, -2.9, .18, .15, FL['orange'], n=10, rings=6, lo=1)


# ---------------------------------------------------------------- grandma's
def grandma():
    P_, S, C, V = '#f09ab8', '#7a639a', CREAM, '#7a4fc0'; X0, X1, Y0, Y1, H, RZ = -2.0, 2.3, -.5, 3.9, 5.7, 3.7; xm, hw = (X0 + X1) / 2, (X1 - X0) / 2; sl = RZ / hw
    block('brick', X0 - .03, X1 + .03, Y0 - .03, Y1 + .03, 0, .5, BRICK, 'bt'); block('siding', X0, X1, Y0, Y1, .5, H, P_, 'bt'); plate('scales', [(X0, Y0, H), (X1, Y0, H), (xm, Y0, H + RZ)], (0, Y1 - Y0, 0), '#d9789c')
    for z in (3.05, H - .1): block('satin', X0 - .08, X1 + .08, Y0 - .1, Y1 + .1, z, z + .2, C, '')
    for x, y in ((X1, Y0), (X1, Y1), (X0, Y1)): block('satin', x - .08, x + .08, y - .08, y + .08, .5, H, C, 'bt')
    ov = .42
    for s in (-1, 1):
        x, z = xm + s * (hw + .35), H - .35 * sl + .12; roof('scales', (x, Y0 - ov, z), (x, Y1 + .3, z), (xm, Y1 + .3, H + RZ + .12), (xm, Y0 - ov, H + RZ + .12), S, edge=C); rod('satin', (x + s * .06, Y0 - ov, z - .02), (x + s * .06, Y1 + .3, z - .02), .07, t=C, n=6, caps=True)
        for y in (Y0 - ov - .04, Y1 + .34):
            beam('satin', (x, y, z - .12), (xm, y, H + RZ + .02), .08, .3, C)
            for i in range(12): u = (i + .7) / 13; ball('satin', x + (xm - x) * u - s * .02, y + .02, z + (H + RZ - z) * u - .38, .085, C, n=6, rings=3, lo=1, w=.4)
    n = 17; top = H + RZ + .12
    for i in range(n):  # iron crest
        y = Y0 - ov + (i + .5) * (Y1 - Y0 + ov + .3) / n; rod('satin', (xm, y, top), (xm, y, top + .34), .018, t=IRON, n=3, w=.2); lathe('satin', [(0, .3), (.045, .35), (0, .4)], xm, y, top, IRON, 4, w=.2)
        if i < n - 1: rope('satin', [(xm, y + .02, top + .05), (xm, y + .14, top + .22), (xm, y + .27, top + .05)], .013, IRON, 3, w=.2)
    beam('satin', (xm, Y0 - ov, top + .02), (xm, Y1 + .3, top + .02), .07, t=IRON); lathe('satin', [(.09, -.5), (.05, -.2), (.1, 0), (.04, .1), (.07, .22), (0, .6)], xm, Y0 - ov - .05, H + RZ + .15, C, 8)
    y = Y0 - ov - .02; beam('satin', (xm - .72, y, H + 2.35), (xm + .72, y, H + 2.35), .07, .12, C); beam('satin', (xm, y, H + 2.3), (xm, y, H + RZ - .1), .08, t=C); [rope('satin', [(xm + s * .62, y, H + 2.42), (xm + s * .3, y, H + 2.62), (xm, y, H + 3)], .035, C, 5) for s in (-1, 1)]
    for back in (0, 1):  # attic window with an arch, in both gables
        with at(xm if back else xm + .15, Y1 + .04 if back else Y0 - .04, H + .55, rz=PI * back):
            w, h = 1.05, 1.15; A = np.linspace(0, PI, 9); p = [(-w / 2, -.02, 0), (w / 2, -.02, 0)] + [(cos(a) * w / 2, -.02, h + sin(a) * w / 2) for a in A]; card(glow(), p, uv=[(.5 + (q[0] / w + .5) * .25, .5 + q[2] / (h + w / 2) * .5) for q in p]); rope('satin', [(-w / 2, -.08, 0)] + [(cos(a) * w / 2, -.08, h + sin(a) * w / 2) for a in A[::-1]] + [(w / 2, -.08, 0)], .065, C, 5)
            [block('satin', x - .022, x + .022, -.09, -.02, 0, h, C, 'bkt') for x in (-w / 6, w / 6)]; [block('satin', -w / 2, w / 2, -.09, -.02, z - .022, z + .022, C, 'klr') for z in (h * .5, h)]; [beam('satin', (0, -.06, h), (cos(a) * w / 2, -.06, h + sin(a) * w / 2), .035, t=C) for a in (PI / 3, 2 * PI / 3)]; block('satin', -.72, .72, -.28, .02, -.14, -.04, C, 'k'); [bud(R.uniform(-.55, .55), -.2, .02, .06, FL[('pink', 'white', 'rose')[i % 3]]) for i in range(12)]
    for x in (.35, 1.55): window(x, 3.6, .8, 1.5, (2, 2), C, on=-Y0 + .04, boxed=('pink', 'rose', 'red'))
    with at(X0, 0, 0, rz=-PI / 2): [window(y, z, .75, 1.55, (2, 2), C, shutter=V, on=.04) for y, z in ((-1.75, .95), (-3.05, .95), (-1.75, 3.6), (-3.05, 3.6))]
    with at(X1, 0, 0, rz=PI / 2): [window(y, 3.6, .75, 1.55, (2, 2), C, shutter=V, on=.04) for y in (.6, 2.7)]
    with at(0, Y1, 0, rz=PI): [window(x, z, .8, 1.5, (2, 2), C, shutter=V, on=.04, boxed=b) for x, z, b in ((-1.45, 3.6, None), (1.2, 3.6, ('violet', 'white')), (1.2, .95, None))]; door(-1.3, .5, .9, 1.9, V, C, on=.04, glazed=True); block('flags', -1.95, -.65, -.3, 0, 0, .48, STONE, 'k')
    # dormer
    dy = 2.3; dz = H + .75; dx = X0 + .75 / sl; block('siding', dx - .15, dx + 1.3, dy - .52, dy + .52, dz - .4, dz + .95, P_, 'btr'); plate('siding', [(dx - .15, dy - .52, dz + .95), (dx - .15, dy + .52, dz + .95), (dx - .15, dy, dz + 1.6)], (1.5, 0, 0), P_, skip=(1,))
    with at(dx - .15, dy, dz, rz=-PI / 2): window(0, .05, .55, .75, (2, 2), C)
    for s in (-1, 1): roof('scales', (dx - .4, dy + s * .75, dz + .79), (dx + 1.35, dy + s * .75, dz + .79), (dx + 1.35, dy, dz + 1.73), (dx - .4, dy, dz + 1.73), S, .08, C)
    tower(P_, S, C)
    block('brick', 1.15, 1.75, 2.6, 3.4, H + 1.6, H + 4.3, BRICK, 'bt'); block('rock', 1.05, 1.85, 2.5, 3.5, H + 4.3, H + 4.42, '#c5beb4', ''); [lathe('brick', [(.13, 0), (.1, .1), (.1, .4), (.13, .45), (.09, .47), (.08, .2)], 1.45, 2.78 + i * .45, H + 4.4, BRICK, 10) for i in (0, 1)]
    # porch and door
    block('boards', -.2, 2.5, -2, Y0, 0, .5, DECK, 'bk'); [block('flags', .5, 1.74, -2.3 - i * .26, -2, 0, .36 - i * .13, STONE, 'bk') for i in range(3)]; door(1.12, .5, .9, 1.9, '#f0438d', C, on=-Y0 + .04, glazed=True, wreath=True)
    for x in (.05, .5, 1.74, 2.42): lathe('satin', [(.09, 0), (.09, .2), (.055, .3), (.075, .7), (.05, 1.2), (.07, 1.5), (.1, 1.62), (.1, 1.95)], x, -1.9, .5, C, 8)
    block('satin', -.1, 2.5, -1.97, -1.83, 2.42, 2.6, C, ''); [rope('satin', [(x + s * .06, -1.9, 2.0), (x + s * .12, -1.9, 2.25), (x + s * .34, -1.9, 2.42)], .025, C, 4) for x, s in ((.05, 1), (.5, -1), (.5, 1), (1.74, -1), (1.74, 1), (2.42, -1))]; rail((1.74, -1.9, .5), (2.42, -1.9, .5), .75, C, .12); rail((2.45, -1.9, .5), (2.45, -.6, .5), .75, C, .12)
    roof('scales', (-.2, -2.2, 2.7), (2.7, -2.2, 2.7), (2.7, Y0, 3.1), (-.2, Y0, 3.1), S, edge=C); lantern(.6, -.7, 1.8); lantern(1.66, -.7, 1.8)
    with at(2.05, -1.15, .5, rz=-.6): block('boards', -.24, .24, -.23, .23, .3, .35, DKWOOD, ''); block('boards', -.24, .24, .2, .24, .35, 1.0, DKWOOD); [rope('satin', [(s * .23, -.42 + t * .28, .05 + .0125 * (t * 1.67 - 2.5) ** 2) for t in range(4)], .022, DKWOOD, 4) for s in (-1, 1)]; [block('satin', a * .2 - .02, a * .2 + .02, b * .19 - .02, b * .19 + .02, .06, .32, DKWOOD) for a in (-1, 1) for b in (-1, 1)]; block('fabric', -.21, .21, -.22, .18, .35, .43, V)
    glasshouse()
    # rose garden
    y = -3.85; [picket(p, q, .8) for p, q in (((-6, y), (.4, y)), ((1.85, y), (5.95, y)), ((-6, 4.6), (-6, y)), ((5.95, -1.7), (5.95, 4.6)))]; PAGE[0] = 'garden'; rosearch(1.12, y, .82, 1.75, .2)
    for i in range(3): [bush(-5.4 + j * .82, -3.2 + i * .82, .3, .3, flowers=(('pink', 'rose'), ('red', 'pink'), ('white', 'rose'))[(i + j) % 3], k=11) for j in range(5) if (i, j) not in ((1, 2), (2, 2))]
    lathe('rock', [(.26, 0), (.26, .08), (.12, .14), (.09, .6), (.16, .68), (.42, .78), (.44, .86), (.36, .84), (.3, .8)], -3.76, -2.38, 0, '#cfc6b6', 12); lathe('sea', [(.37, 0), (0, 0)], -3.76, -2.38, .845, '#8fd0dc', 12); bird(-3.45, -2.4, .86, FL['blue'], 2.4, .75)
    for q in ((-5.3, -.4), (-5.3, 3.6)): rod('satin', (*q, 0), (*q, 2.1), .045, t=WHITE, n=6); beam('satin', (q[0] - .3, q[1], 2.08), (q[0] + .3, q[1], 2.08), .06, t=WHITE)
    rod('satin', (-5.3, -.4, 2.06), (-5.3, 3.6, 2.06), .012, t=WHITE, n=3); cols = ('pink', 'yellow', 'blue', 'white', 'violet', 'rose', 'orange')
    for i in range(7):  # a patchwork quilt on the line
        for j in range(6): yy = lambda k: .1 + k * .24; zz = lambda k: 2.05 - k * .22; wv = lambda k: .05 * sin(k * 1.7); card('linen', [(-5.32 + wv(i), yy(i), zz(j)), (-5.32 + wv(i) * 1.3, yy(i), zz(j + 1)), (-5.32 + wv(i + 1) * 1.3, yy(i + 1), zz(j + 1)), (-5.32 + wv(i + 1), yy(i + 1), zz(j))], FL[cols[(i * 3 + j * 5 + i * j) % 7]], w=.5)
    [bush(-2.6, 1.6 + s * .75, .3, .4, flowers=('violet', 'blue', 'white'), k=9) for s in range(3)]; apple(-4, 3.1, 4.15, 1.15, LEAF, .16); [bush(x, -2.6, .28, .28, flowers=('rose', 'pink')) for x in (3.3, 5.4)]; [bush(x, 4.35, .3, .4, flowers=('violet', 'rose')) for x in (-1.2, -.3, 2.6)]; mailbox(2.3, -4.05, FL['pink']); PAGE[0] = 'house'
def tower(P_, S, C):
    """Round, with a clock on it towards the street and one towards the family's."""
    tx, ty, tr, th = -2.05, -.6, 1.2, 7.0; n = 12; ang = [i * 2 * PI / n + PI / n for i in range(n)]; Q = [(tx + cos(a) * tr, ty + sin(a) * tr) for a in ang]; lathe('brick', [(tr + .06, 0), (tr + .06, .5), (tr, .5)], tx, ty, 0, BRICK, 24, 4, 58)
    for a, b in zip(Q, Q[1:] + Q[:1]):
        u = np.array((b[0] - a[0], b[1] - a[1], 0)); u /= np.linalg.norm(u); nr = np.array((u[1], -u[0], 0)); m = ((a[0] + b[0]) / 2, (a[1] + b[1]) / 2); clock = nr[1] < -.9 or nr[0] < -.9
        if nr[0] > .6 and nr[1] > .2: continue   # inside the house
        card('siding', [(*a, .5), (*b, .5), (*b, th), (*a, th)], P_); rod('satin', (*a, .5), (*a, th), .055, t=C, n=5)
        if nr[1] < .45 and nr[0] < .75:
            with at(*m, 0, rz=math.atan2(u[1], u[0])): [window(0, z, .42, h, (1, 2), C, on=.03, head=False) for z, h in ((1, 1.45), (3.75, 1.35)) + (() if clock else ((5.95, .7),))]
    for a in (-PI / 2, PI):  # clocks
        with at(tx + cos(a) * tr, ty + sin(a) * tr, 6.28, rz=a + PI / 2):
            q = .46; A = np.arange(20) * PI / 10; plate('satin', [(cos(e) * q, 0, sin(e) * q) for e in A], (0, -.12, 0), C, skip=(0,)); card('lit' if LIGHT['dusk'] else 'satin', [(cos(e) * q * .84, -.125, sin(e) * q * .84) for e in A], '#fff7e2', uv=[(.62, .93)] * 20)
            [beam('satin', (cos(e) * q * .66, -.142, sin(e) * q * .66), (cos(e) * q * .78, -.142, sin(e) * q * .78), .035 if i % 3 else .06, .02, IRON, w=.2) for i, e in enumerate(np.arange(12) * PI / 6)]; [beam('satin', (0, -.15, 0), (cos(e) * l, -.15, sin(e) * l), w, .02, IRON, w=.2) for e, l, w in ((2.2, .2, .05), (PI / 2 - .8, .32, .035))]
    for z, h, k in ((3.05, .2, .1), (5.5, .16, .08), (th - .14, .2, .22)): lathe('satin', [(tr, 0), (tr + k, .02), (tr + k, h), (tr, h)], tx, ty, z, C, 24)
    [box('satin', tx + cos(a) * (tr + .08), ty + sin(a) * (tr + .08), th - .36, .18, .06, .22, C, rz=a, w=.3) for a in np.arange(24) * PI / 12]
    CH, cr = 3.3, tr + .38; lathe('satin', [(tr, 0), (cr, -.02), (cr + .01, .1)], tx, ty, th + .02, C, 28); g = lambda s: (cr * (1 - s) + .02 * s, th + .1 + CH * s)
    for a, b, k, r in ((0, .5, 28, 5), (.5, .76, 20, 2), (.76, 1, 14, 1)): lathe('scales', [g(a), g((a + b) / 2), g(b)], tx, ty, 0, S, k, r, 63)
    z = th + CH + .05; lathe('metal', [(.1, 0), (.05, .12), (.1, .22), (.03, .32), (0, .33)], tx, ty, z, BRASS, 8); rod('satin', (tx, ty, z + .2), (tx, ty, z + 1.15), .02, t=IRON, n=4); [rod('satin', (tx - .28 * a, ty - .28 * b, z + .55), (tx + .28 * a, ty + .28 * b, z + .55), .014, t=IRON, n=3) for a, b in ((1, 0), (0, 1))]
    with at(tx, ty, z + 1, rz=.2): rod('metal', (-.45, 0, 0), (.4, 0, 0), .016, t=BRASS, n=4); [plate('metal', [(x, -.01, y) for x, y in p], (0, .02, 0), BRASS) for p in (((.4, -.08), (.58, 0), (.4, .08)), ((-.22, .02), (.12, .02), (.03, .2), (-.12, .16)), ((.12, .02), (.2, .22), (.1, .34), (.03, .2)), ((-.22, .02), (-.12, .16), (-.32, .36), (-.34, .14)))]
def glasshouse():
    """The garden room, both of its doors folded back."""
    a0, a1, b0, b1, h = 2.75, 5.75, -.3, 3.0, 2.2; rh = .95; mx, my = (a0 + a1) / 2, (b0 + b1) / 2; d0, d1 = mx - 1.02, mx + 1.02; Z = h + .1; zt = Z + rh; r0, r1 = (mx - .5, my), (mx + .5, my)
    card('flags', [(a0, b0, .02), (a1, b0, .02), (a1, b1, .02), (a0, b1, .02)], '#d9c9ae')
    for x, s in ((a0, 1), (a1, -1)): e = sorted((x, x + s * .14)); g = sorted((x - s * .06, x + s * .2)); block('brick', *e, b0, b1, 0, .5, BRICK, 'bt'); block('satin', *g, b0 - .06, b1 + .06, .5, .57, WHITE, '')
    for y, s in ((b0, 1), (b1, -1)):
        for x0, x1 in ((a0, d0), (d1, a1)): block('brick', x0, x1, *sorted((y, y + s * .14)), 0, .5, BRICK); block('satin', x0, x1, y - .08, y + .08, .5, .57, WHITE, ''); card('clear', [(x0, y, .57), (x1, y, .57), (x1, y, h), (x0, y, h)][::s], GLASS, w=.05)
        for x in (a0, d0, d1, a1): beam('satin', (x, y, 0 if x in (d0, d1) else .5), (x, y, h), .1, t=WHITE)
        beam('satin', (a0, y, h), (a1, y, h), .12, t=WHITE)
        for x, q in ((d0, -1), (d1, 1)): e = y - s * .12; [beam('satin', (x + q * a, e, z), (x + q * b, e, z1), .06, t=WHITE) for a, z, b, z1 in ((.06, .05, .06, h - .16), (.5, .05, .5, h - .16), (.03, .08, .53, .08), (.03, h - .16, .53, h - .16), (.03, 1, .53, 1))]  # doors, folded out against the low walls
    for x, s in ((a0, 1), (a1, -1)):
        card('clear', [(x, b1, .57), (x, b0, .57), (x, b0, h), (x, b1, h)][::s], GLASS, w=.05); [beam('satin', (x, b0 + (b1 - b0) * i / 6, .55), (x, b0 + (b1 - b0) * i / 6, h), .05, t=WHITE, ends=False) for i in range(1, 6)]; [beam('satin', (x, b0, z), (x, b1, z), w, t=WHITE) for z, w in ((h, .12), (1.7, .045))]
    C = [(a0, b0), (a1, b0), (a1, b1), (a0, b1)]
    for a, b, c, d in ((C[0], C[1], r1, r0), (C[2], C[3], r0, r1), (C[1], C[2], r1, r1), (C[3], C[0], r0, r0)):
        e, f, g, k = (np.array((*q, z)) for q, z in ((a, Z), (b, Z), (c, zt), (d, zt))); card('clear', [e, f, g, k] if c != d else [e, f, g], GLASS, w=.05); n = round(math.dist(a, b) / .5); beam('satin', (e + k) / 2, (f + g) / 2, .035, .04, WHITE, False, w=.5)
        for i in range(n + 1): u = i / n; beam('satin', e * (1 - u) + f * u, k * (1 - u) + g * u, .04 if 0 < i < n else .07, .05, WHITE, False, w=.5)
    beam('satin', (mx - .55, my, zt + .04), (mx + .55, my, zt + .04), .07, t=WHITE); [rod('satin', (mx - .5 + i * .2, my, zt + .03), (mx - .5 + i * .2, my, zt + .28), .015, t=WHITE, n=3) for i in range(6)]; [lathe('satin', [(.05, 0), (.03, .1), (.06, .2), (0, .5)], x, my, zt + .05, WHITE, 6) for x in (mx - .55, mx + .55)]
    for x, s in ((a0 + .14, 1), (a1 - .14, -1)):  # plants on a shelf along both sides
        block('boards', *sorted((x, x + s * .3)), b0 + .25, b1 - .25, .58, .63, WHITE, '')
        for i in range(6): y = b0 + .5 + i * .46; r = R.uniform(.09, .13); g = (LEAF, LEAF2)[i % 2]; lathe('plaster', [(r * .7, 0), (r, .2), (r * .9, .2)], x + s * .15, y, .63, '#c8764e', 8); ball('leafage', x + s * .15, y, .98, r * 1.3, g, 1.3, 6, 4, .1); leaves((x + s * .15, y, 1.02), (r * 1.35, r * 1.35, r * 2), 10, .11, g); [bud(x + s * .15 + R.normal(0, .06), y + R.normal(0, .06), 1.12 + R.uniform(0, .08), .05, FL[('orange', 'yellow', 'pink', 'violet')[i % 4]]) for _ in range(4)]
def rosearch(x, y, half, foot, deep, rz=0.):
    with at(x, y, 0, rz=rz):
        A = [(cos(a) * half, foot + sin(a) * half) for a in np.linspace(0, PI, 11)]
        for d in (-deep, deep): rope('satin', [(half, d, 0)] + [(p[0], d, p[1]) for p in A] + [(-half, d, 0)], .035, WHITE, 5)
        [beam('satin', (p[0], -deep, p[1]), (p[0], deep, p[1]), .03, t=WHITE, ends=False) for p in A]; [beam('satin', (s * half, -deep, z), (s * half, deep, z), .03, t=WHITE, ends=False) for s in (-1, 1) for z in np.arange(.35, foot, .35)]
        for p in A[1:-1] + [(s * half, z) for s in (-1, 1) for z in np.arange(.15, foot + .05, .28)]:
            ball('leafage', p[0], 0, p[1], .15, LEAF, 1, 6, 4, .15, .5, w=.4); leaves((p[0], 0, p[1]), (.15, deep + .06, .15), 14, .08, LEAF)
            for _ in range(5): a = R.uniform(0, 2 * PI); bud(p[0] + cos(a) * .13, R.uniform(-1.2, 1.1) * deep, p[1] + sin(a) * .11, R.uniform(.055, .085), FL[('pink', 'rose', 'red')[R.integers(3)]])
def apple(x, y, h, r, t=LEAF2, trunk=.16):
    """A little tree with red fruit, its crown between .4 of the height and the top."""
    z0 = h * .4; H = h - z0; rope('oak', [(x, y, 0), (x + .06, y, h * .2), (x - .02, y, h * .55)], trunk * .8, '#8a6547', 7); c = np.array((x, y, z0 + H / 2)); e = np.array((r * .92, r * .92, H * .46))
    for a, q, z in ((0, .42, .42), (2.1, .42, .38), (4.2, .42, .46), (1, .0, .68)): ball('leafage', x + cos(a) * r * q, y + sin(a) * r * q, z0 + H * z, r * .55, t, .85, 9, 6, .08, .5, w=.7)
    leaves(c, e, 130, .13, t); [ball('gloss', *(c + unit(R.normal(0, 1, 3)) * e), .075, FL['red'], n=5, rings=4, lo=1, w=.1) for _ in range(22)]


# ---------------------------------------------------------------- the one by the sea
def beach():
    S, T, SH, PILE = '#fbfaf5', '#1b86a8', '#1fb0cc', '#b8977a'; X0, X1, Y0, Y1, F, H1, H2, RZ = -1.7, 3.9, -.6, 3.7, 1.9, 2.5, 2.4, 1.55; Z2 = F + H1; ZT = Z2 + H2; xm, hw = (X0 + X1) / 2, (X1 - X0) / 2; sl = RZ / hw; DX0, DY0 = -3.0, -2.5
    for x in (-2.85, -1.25, .75, 2.3, 3.8):
        for y in (-2.35, .3, 3.5): lathe('oak', [(.15, -.3), (.135, F - .2)], x, y, 0, PILE, 8)
        beam('oak', (x, DY0 + .05, F - .17), (x, Y1, F - .17), .1, .16, PILE)
    block('satin', DX0, X1, DY0, Y1, F - .2, F - .03, WHITE, 't'); block('boards', DX0 - .05, X1 + .05, DY0 - .05, Y1, F - .05, F + .01, DECK, '')
    block('siding', X0, X1, Y0, Y1, F, ZT, S, 'bt'); plate('siding', [(X0, Y0, ZT), (X1, Y0, ZT), (xm, Y0, ZT + RZ)], (0, Y1 - Y0, 0), S); [block('satin', x - .07, x + .07, y - .07, y + .07, F, ZT, WHITE, 'bt') for x in (X0, X1) for y in (Y0, Y1)]; block('satin', X0 - .1, X1 + .1, Y0 + .1, Y1 + .1, Z2 - .1, Z2 + .06, SH, '')
    ov = .75
    for s in (-1, 1):  # folded metal
        o = np.array((xm + s * (hw + .45), Y0 - ov, ZT - .45 * sl + .13)); t = np.array((xm, Y0 - ov, ZT + RZ + .13)); L = Y1 - Y0 + ov + .3; roof('metalroof', o, o + (0, L, 0), t + (0, L, 0), t, T)
        [beam('metalroof', o + (0, i * L / 12, .03), t + (0, i * L / 12, .03), .035, .09, T, w=.4) for i in range(13)]; [beam('satin', o + (0, y, -.13), t + (0, y, -.13), .08, .24, WHITE) for y in (-.05, L + .04)]
    beam('metalroof', (xm, Y0 - ov - .05, ZT + RZ + .17), (xm, Y1 + .35, ZT + RZ + .17), .22, .08, T); y = Y0 - ov + .02; [beam('satin', p, q, w, h, WHITE) for p, q, w, h in (((X0 + .6, y, ZT + .28), (X1 - .6, y, ZT + .28), .09, .12), ((xm, y, ZT + .28), (xm, y, ZT + RZ - .05), .09, .09))]
    def slider(x, z, w, h, n):
        with at(x, Y0 - .04, z):
            r = R.integers(0, 2)
            for i in range(n): e = -w / 2 + w * i / n; card(glow(), [(e, -.02, 0), (e + w / n, -.02, 0), (e + w / n, -.02, h), (e, -.02, h)], uv=cell(i % 4, r))
            [block('satin', -w / 2 + w * i / n - .035, -w / 2 + w * i / n + .035, -.12, 0, 0, h, WHITE, 'bkt') for i in range(n + 1)]; [block('satin', -w / 2 - .08, w / 2 + .08, -.15, 0, q, q + .09, WHITE, 'k') for q in (-.06, h)]
    f = -Y0 + .04; slider(-.15, F + .08, 2.3, 2, 3); door(1.75, F + .02, .85, 1.8, SH, on=f, glazed=True); window(3.05, F + .7, .8, 1.15, shutter=SH, on=f); slider(.75, Z2 + .12, 2.9, 1.95, 4); window(3.1, Z2 + .75, .75, 1.1, shutter=SH, on=f)
    A = np.arange(16) * PI / 8; y, z = Y0 - .02, ZT + .72; plate('satin', [(xm + cos(a) * .42, y, z + sin(a) * .42) for a in A], (0, -.09, 0), WHITE, skip=(0,)); card(glow(), [(xm + cos(a) * .31, y - .095, z + sin(a) * .31) for a in A], uv=[(.6 + cos(a) * .05, .75 + sin(a) * .1) for a in A]); [beam('satin', (xm - .31 * a, y - .105, z - .31 * b), (xm + .31 * a, y - .105, z + .31 * b), .04, t=WHITE) for a, b in ((1, 0), (0, 1))]
    with at(X0, 0, 0, rz=-PI / 2): [window(y, z, .85, 1.15, shutter=SH, on=.04) for y, z in ((-.6, F + .75), (-2.5, F + .75), (-.6, Z2 + .7), (-2.5, Z2 + .7))]
    with at(X1, 0, 0, rz=PI / 2): [window(y, z, .85, 1.15, shutter=SH, on=.04) for y, z in ((.6, F + .75), (2.5, F + .75), (.6, Z2 + .7), (2.5, Z2 + .7))]
    with at(0, Y1, 0, rz=PI): [window(-x, z, .85, 1.15, shutter=SH, on=.04) for x, z in ((-.5, F + .75), (1.4, F + .75), (3, F + .75), (-.5, Z2 + .7), (3, Z2 + .7))]; window(-1.3, Z2 + .5, 1.4, 1.4, (3, 2), on=.04)
    # balcony and rails
    by = Y0 - 1.35; block('satin', X0 - .05, X1 + .05, by, Y0, Z2 - .12, Z2 + .03, WHITE, 'tk'); block('boards', X0 - .08, X1 + .08, by - .04, Y0, Z2 + .03, Z2 + .07, DECK, 'k')
    for i, x in enumerate(np.linspace(X0 + .1, X1 - .1, 4)): post(x, by + .1, F, Z2 - .1, .12); post(x, by + .1, Z2 + .05, ZT - .1, .1) if i in (0, 3) else block('satin', x - .05, x + .05, by + .05, by + .15, Z2, Z2 + 1.05, WHITE)
    z = Z2 + .05; rail((X0 + .1, by + .08, z), (X1 - .1, by + .08, z), .9, slats=True); [rail((x, by + .1, z), (x, Y0, z), .9, slats=True) for x in (X0 + .06, X1 - .06)]
    e = .06; [block('satin', x - .055, x + .055, y - .055, y + .055, F, F + 1.05, WHITE) for x, y in [(x, DY0 + e) for x in (*np.linspace(DX0 + e, .85, 4), 2.4, X1)] + [(DX0 + e, y) for y in (-.5, 1.5, 3.6)]]
    for p, q in (((DX0 + e, DY0 + e), (.85, DY0 + e)), ((DX0 + e, DY0 + e), (DX0 + e, Y1)), ((2.4, DY0 + e), (X1, DY0 + e)), ((X1, DY0 + e), (X1, Y0))): rail((*p, F), (*q, F))
    for i in range(9): block('boards', .95, 2.29, DY0 - .24 - i * .2, DY0 - i * .2, F - .2 * i - .12, F - .2 * i - .06, DECK, '')
    for s in (.92, 2.32): beam('satin', (s, DY0, F - .14), (s, DY0 - 1.86, .02), .07, .26, WHITE); rail((s, DY0, F - .02), (s, DY0 - 1.78, .14), .85); block('satin', s - .055, s + .055, DY0 - 1.87, DY0 - 1.76, 0, 1.05, WHITE)
    for x, c, d, l in ((-2.7, '#2cc4dc', FL['yellow'], 2.3), (-2.15, FL['orange'], WHITE, 2.5), (-1.6, '#f0438d', '#2cc4dc', 2.15)):  # surfboards against the deck
        with at(x, DY0 - .62, .02, rx=-.24): B = [(cos(a) * .25 * (1 - .25 * max(0, sin(a))), 0, l / 2 + sin(a) * l / 2) for a in np.arange(18) * PI / 9]; plate('gloss', B, (0, .055, 0), c); card('gloss', [(p[0] * .28, -.012, l * .12 + p[2] * .8) for p in B], d); card('gloss', [(-.22, -.01, l * .66), (.22, -.01, l * .66), (.2, -.01, l * .73), (-.2, -.01, l * .73)], d)
    P = np.linspace(X0 + .1, X1 - .1, 4); [lights((a, by + .02, Z2 - .15), (b, by + .02, Z2 - .15), 8, .18) for a, b in zip(P, P[1:])]; lights((X0 + .1, by, ZT - .2), (X1 - .1, by, ZT - .2), 16, .28); rod('satin', (DX0 + e, DY0 + e, F + 1), (DX0 + e, DY0 + e, F + 2.5), .04, t=WHITE); lights((DX0 + e, DY0 + e, F + 2.45), (X0 + .1, by, Z2 - .15), 9, .25)
    with at(-2.25, -.2, F):  # table under a sunshade
        lathe('oak', [(.42, .68), (.42, .73), (0, .73)], t='#d9a566', n=14); rod('satin', (0, 0, 0), (0, 0, 2.2), .03, t=WHITE, n=5); n = 10; p = [(cos(i * 2 * PI / n), sin(i * 2 * PI / n), 1.8) for i in range(n)]
        for i in range(n): a, b = p[i], p[(i + 1) % n]; t = '#2cc4dc' if i % 2 else '#f4fbff'; card('canvas', [(0, 0, 2.25), a, b], t); card('canvas', [a, (a[0], a[1], 1.68), (b[0], b[1], 1.68), b], t); card('canvas', [(0, 0, 2.2), b, a], t, w=.3)
        for a in (.5, 2.4, 4.4): box('satin', cos(a) * .75, sin(a) * .75, .36, .4, .4, .06, SH, '', rz=a); box('satin', cos(a) * .75, sin(a) * .75, 0, .3, .3, .36, WHITE, 'bt', rz=a)
    for x, c, w in ((-.9, FL['yellow'], .55), (2.9, FL['pink'], .6)): block('fabric', x, x + w, by - .045, by + .18, Z2 + .96, Z2 + 1.0, c); block('fabric', x, x + w, by - .045, by - .02, Z2 + .3, Z2 + .98, c, 't'); block('fabric', x, x + w, by - .055, by - .045, Z2 + .4, Z2 + .46, WHITE, 'k')
    c = [(-1.0 + cos(a) * .3, DY0 - .05, F + .5 + sin(a) * .3) for a in np.arange(17) * PI / 8]; [rod('gloss', c[i], c[i + 1], .075, t=FL['red'] if i // 2 % 2 else WHITE, n=6) for i in range(16)]
    with at(3.2, -1.4, Z2 + .08, rz=-.35): block('canvas', -.25, .25, -.45, .45, .25, .35, WHITE, ''); box('canvas', 0, .55, .3, .5, .55, .09, WHITE, '', rx=.8); [block('oak', a * .2 - .025, a * .2 + .025, b * .35 - .025, b * .35 + .025, 0, .26, WOOD) for a in (-1, 1) for b in (-1, 1)]
    for x, y, z in ((-1.3, by + .35, Z2 + .08), (3.55, -2.2, F)): lathe('gloss', [(.15, 0), (.2, .32), (.17, .32)], x, y, z, SH, 10); bush(x, y, .26, .3, z + .25, LEAF2, ('pink', 'yellow'))
    PAGE[0] = 'garden'; ball('gloss', -1.0, -3.95, .2, .2, WHITE, n=12, rings=7, lo=1); box('canvas', -3.6, -3.4, .02, .75, 1.3, .03, '#2cc4dc', rz=.35); [box('canvas', -3.6, -3.4 + (i - 1) * .4, .045, .75, .1, .012, WHITE, rz=.35) for i in range(3)]
    with at(3.4, -3.6, 0):  # sand castle
        block('sand', -.4, .4, -.35, .35, 0, .16, '#e6c78c'); [lathe('sand', [(.13, 0), (.1, .32), (.12, .32), (.12, .4), (0, .4)], a * .28, b * .22, .1, '#e6c78c', 8) for a in (-1, 1) for b in (-1, 1)]; lathe('sand', [(.17, 0), (.13, .5), (0, .5)], 0, 0, .1, '#e6c78c', 8); rod('oak', (0, 0, .55), (0, 0, .95), .012, t=WOOD, n=3); plate('satin', [(0, 0, .95), (.2, 0, .88), (0, 0, .8)], (0, .01, 0), FL['red']); lathe('gloss', [(.1, 0), (.14, .24)], .7, -.1, 0, '#2cc4dc', 10)
    rod('satin', (4.6, -.6, 0), (4.6, -.6, 6), .045, .03, WHITE, 6); fl = lambda a: -.6 - .05 * sin(a * 1.6)
    for i, c in enumerate(('#2cc4dc', WHITE, '#2cc4dc')):
        z = 5.9 - i * .19
        for a in range(4): x, x1 = 4.62 + a * .22, 4.84 + a * .22; plate('canvas', [(x, fl(a), z), (x1, fl(a + 1), z), (x1, fl(a + 1), z - .19), (x, fl(a), z - .19)], (0, .015, 0), c)
    mailbox(4.55, -4.0, '#2cc4dc'); bird(xm, Y0 - .5, ZT + RZ + .22, rz=-2.2, k=1.2); PAGE[0] = 'house'
