"""Books, cereal box and small table things the race runs over. Everything is laid out from the road itself, so it follows the lap.
Printed faces use the canvases cookbooks, cerealflat, storybook and paperbits in src/art.ts; REG lists the parts of the last one."""
import math, numpy as np
import geo
from geo import Geo, lathe, ball, slab, tube, join, lin, box

PI = math.pi
# Parts of art_paperbits in pixels of its 1024 x 1024 canvas: x, y, w, h. Keep in step with src/art.ts.
REG = {'pages': (0, 0, 1024, 160), 'ruler': (0, 160, 1024, 96), 'spineA': (0, 256, 1024, 110), 'spineB': (0, 366, 1024, 110), 'spineC': (0, 476, 1024, 110), 'spineD': (0, 586, 1024, 110),
       'straw1': (0, 696, 1024, 32), 'straw2': (0, 728, 1024, 32), 'wrap': (0, 760, 512, 170), 'end': (512, 760, 512, 170), 'pencil': (0, 930, 1024, 94)}
P = lambda m, g, t='#ffffff', w=1.0: geo.add('props', m, g, t, w)


# ---------------------------------------------------------------- helpers
def spot(name, u, v):
    """0..1 inside one part of the bits picture (u to the right, v upwards) to 0..1 over the whole picture."""
    x, y, w, h = REG[name]; e = 1.5; return ((x + e + u * (w - 2 * e)) / 1024, 1 - (y + h - e - v * (h - 2 * e)) / 1024)
def patch(rows, uv=None, out=(0, 1, 0)):
    """Quads over a grid of points, facing roughly towards out."""
    p = np.array(rows, float); m, n = p.shape[:2]; f = [(i * n + j, i * n + j + 1, i * n + n + j + 1, i * n + n + j) for i in range(m - 1) for j in range(n - 1)]; v = p.reshape(-1, 3)
    nor = sum(np.cross(v[a[1]] - v[a[0]], v[a[2]] - v[a[0]]) + np.cross(v[a[2]] - v[a[0]], v[a[3]] - v[a[0]]) for a in f)
    if nor @ np.array(out, float) < 0: f = [a[::-1] for a in f]
    if uv is None: return Geo(v, f)
    q = np.array(uv, float).reshape(-1, 2); return Geo(v, f, q[[i for a in f for i in a]])
def outwards(g, c, ax):
    """Turns the faces of a printed sleeve away from the line through c along ax."""
    c, ax = np.array(c, float), np.array(ax, float); t = 0
    for f in g.f: p = g.v[list(f)]; m = p.mean(0) - c; t += np.cross(p[1] - p[0], p[2] - p[0]) @ (m - ax * (m @ ax))
    if t > 0: return g
    g.mapped(); return Geo(g.v, [f[::-1] for f in g.f], np.concatenate([g.uv[i * 4:i * 4 + 4][::-1] for i in range(len(g.f))]))
def turned(g, x, y, z, ax):
    """Places a model whose length runs along +x so that it points along ax (level)."""
    g.mapped(); ax = np.array([ax[0], 0, ax[2]], float); ax /= np.linalg.norm(ax); up = np.array([0, 1, 0.]); m = np.array([ax, up, np.cross(ax, up)]).T
    return Geo(g.v @ m.T + (x, y, z), g.f, g.uv, g.col)
def along(g):
    """Lathe standing on y to one lying along +x."""
    g.mapped(); return Geo(g.v[:, [1, 0, 2]] * (1, 1, -1), g.f, g.uv, g.col)
def fine(g, k): g.mapped(); g.uv = np.asarray(g.uv) * k; return g
def edge(rd, i, d): p = rd.P[i] + rd.R[i] * d; return np.array([p[0], 0, p[2]])
def rail(rd, a, b, side, inner):
    """Straight line beside the road from frame a to b, whose points all stay at least inner from the centre line."""
    p, q = edge(rd, a, side * inner), edge(rd, b, side * inner); t = (q - p) / np.linalg.norm(q - p); out = np.array([-t[2], 0, t[0]]); out *= np.sign(out @ rd.R[a]) * side
    push = max((edge(rd, i, side * inner) - p) @ out for i in range(a, b + 1)); return p + out * max(0, push), q + out * max(0, push), t, out


# ---------------------------------------------------------------- books
def hardback(place, w, d, t, cloth, spine, cover=None, wear='#ffffff', skin='fabric'):
    """Closed book lying flat, spine on -x. cover: (material, v0, v1) printed over the whole front."""
    b, hx, r = .24, -w / 2 + 1.15, .3; A = lambda m, g, c='#ffffff', k=1.0: P(m, place(g), c, k)
    def outline(e):
        x1, z1 = w / 2 - e, d / 2 - e; q = [(hx + e, z1), (hx + e, -z1)]; rr = r
        for cx, cz, a0 in ((x1 - rr, -z1 + rr, -PI / 2), (x1 - rr, z1 - rr, 0)): q += [(cx + math.cos(a0 + k * PI / 6) * rr, cz + math.sin(a0 + k * PI / 6) * rr) for k in range(4)]
        return q
    for y0, top in ((t - b, True), (0, False)):
        rings = [(.06, 0), (0, .06), (0, b - .07), (.07, b)]; pts = [[(x, y0 + y, z) for x, z in outline(e)] for e, y in rings]
        for row in pts: row.append(row[0])
        g = patch(pts); v = g.v.mean(0); f = g.f
        if sum(np.cross(g.v[a[1]] - g.v[a[0]], g.v[a[2]] - g.v[a[0]]) @ (g.v[list(a)].mean(0) - v) for a in f) < 0: g = Geo(g.v, [a[::-1] for a in f])
        A(skin, fine(g, 6), cloth)
        cap = [(x, y0 + b, z) for x, z in outline(.07)][::-1]; n = np.cross(np.subtract(cap[1], cap[0]), np.subtract(cap[4], cap[0])); cap = cap if n[1] > 0 else cap[::-1]
        if top and cover: m, v0, v1 = cover; A(m, Geo(cap, [tuple(range(len(cap)))], np.array([(x / w + .5, v1 + (v0 - v1) * (z / d + .5)) for x, _, z in cap])), wear, 1.7)
        elif top: A(skin, fine(Geo(cap, [tuple(range(len(cap)))]), 6), cloth, 1.4)
        under = [(x, y0, z) for x, z in outline(.06)]
        if top: A('matte', Geo(under, [tuple(range(len(under)))[::-1] if np.cross(np.subtract(under[1], under[0]), np.subtract(under[4], under[0]))[1] > 0 else tuple(range(len(under)))]), '#e9dfc8', .3)
    # Joint groove and rounded spine, one piece of cloth from board to board
    bow = [(-w / 2 + .42 - .42 * math.sin(a) , t / 2 + (t / 2 - .02) * math.cos(a)) for a in np.linspace(0, PI, 9)]
    half = [(hx + .1, t - .03), (hx - .05, t - .15), (hx - .22, t - .19), (hx - .4, t - .13), (hx - .52, t - .03)]; case = half + bow + [(x, t - y) for x, y in half[::-1]]
    inn = [(x + (.16 if x < -w / 2 + .42 else .02), min(max(y, .2), t - .2) if x < -w / 2 + .6 else (y - .16 if y > t / 2 else y + .16)) for x, y in case]; zs = (-d / 2 + .02, d / 2 - .02)
    k0, k1 = len(half), len(half) + len(bow)
    for lo, hi in ((0, k0 + 1), (k1 - 1, len(case))): A(skin, fine(patch([[(x, y, z) for x, y in case[lo:hi]] for z in zs], out=(0, 1 if lo == 0 else -1, 0)), 6), cloth)
    A('art_paperbits', patch([[(x, y, z) for x, y in bow] for z in zs], [[spot(spine, s, 1 - k / (len(bow) - 1)) for k in range(len(bow))] for s in (0, 1)], (-1, 0, 0)))
    for z, s in zip(zs, (-1, 1)):
        A(skin, fine(patch([[(x, y, z) for x, y in case], [(x, y, z) for x, y in inn]], out=(0, 0, s)), 6), cloth, .7)
        A('satin', tube([(-w / 2 + .3, .34, z - s * .24), (-w / 2 + .22, t / 2, z - s * .24), (-w / 2 + .3, t - .34, z - s * .24)], .07, 4), wear if wear != '#ffffff' else '#a83a2c', .4)
    # Page block: slightly hollow fore-edge, cut edges at head and tail
    x0, x1, z1 = -w / 2 + .2, w / 2 - .36, d / 2 - .34; ys = np.linspace(b, t - b, 5); hollow = [.0, .10, .13, .10, .0]
    A('art_paperbits', patch([[(x1 - o, y, z) for z in (z1, 0, -z1)] for y, o in zip(ys, hollow)], [[spot('pages', s, j / 4) for s in (0, .5, 1)] for j in range(5)], (1, 0, 0)), '#ffffff')
    for s in (-1, 1): A('art_paperbits', patch([[(x0, y, s * z1), (x1 - o, y, s * z1)] for y, o in zip(ys, hollow)], [[spot('pages', c, j / 4) for c in (0, .97)] for j in range(5)], (0, 0, s)), '#ffffff')


def pencil(length, r, seg=6):
    """Hexagonal pencil along +x with its point at the far end: [(material, geometry, tint or None)]."""
    c = r * math.cos(PI / 6); tip = 1.9; x1 = length - tip; ring = [(r if j % 2 == 0 else c, PI / 6 * j) for j in range(13)]
    at = lambda x, q, a: (x, c + q * math.cos(a), q * math.sin(a)); slope = (r - .12) / tip
    a0 = [at(.95, q, a) for q, a in ring]; a1 = [at(x1 + (0 if j % 2 == 0 else (r - c) / slope), q, a) for j, (q, a) in enumerate(ring)]; a2 = [at(length - .42, .15, a) for _, a in ring]; a3 = [at(length, .03, a) for _, a in ring]
    tubeof = lambda p, q, uv=None: outwards(patch([p, q], uv), (0, c, 0), (1, 0, 0))
    fer = along(lathe([(r * .84, .5), (r * .99, .52), (r * .99, .74), (r * .9, .8), (r * 1.0, .88), (r * 1.0, 1.25), (r * .8, 1.27)], 10)); rub = along(lathe([(0, 0), (r * .66, 0), (r * .84, .12), (r * .85, .55)], 10))
    return [('art_paperbits', tubeof(a0, a1, [[spot('pencil', s, 1 - j / 12) for j in range(13)] for s in (0, 1)]), None), ('oak', fine(tubeof(a1, a2), 2), '#f7dcb4'), ('satin', tubeof(a2, a3), '#2e2d30'), ('metal', Geo(fer.v + (0, c, 0), fer.f, fer.uv), '#d9b56a'), ('satin', Geo(rub.v + (0, c, 0), rub.f, rub.uv), '#d9807c')]


def cookbooks(rd, i0, i1):
    top = rd.P[i0][1] - .035; t = 2.13; low = top - t; zs = [rd.P[i][2] + s * rd.R[i][2] * rd.hw for i in (i0, i1) for s in (-1, 1)]; z1, z0 = max(zs) + .12, min(zs) - .12; cx = float(np.mean([rd.P[i][0] for i in range(i0, i1 + 1)])); M, k = (z0 + z1) / 2, (z1 - z0) / 38.2
    at = lambda x, z, y, ry, turn=0: (lambda g: g.at(0, 0, 0, ry=turn).at(x, y, z, ry=ry))
    mid = M; g = .05
    hardback(at(cx + .1, (z1 + mid) / 2, low, .004), 19.7, z1 - mid - g, t, '#e2d6bd', 'spineA', ('art_cookbooks', .5, 1), skin='matte')
    hardback(at(cx - .12, (z0 + mid) / 2, low, -.005), 19.3, mid - z0 - g, t, '#27434a', 'spineB', ('art_cookbooks', 0, .5), '#ffffff')
    hardback(at(cx + .1, M + 5.2 * k, 0, -.012), 18.7, 27.6 * k, low, '#8e3b2b', 'spineC'); hardback(at(cx - .1, M - 14.2 * k, 0, .02), 19.4, 9.6 * k, low - .01, '#c39a3f', 'spineD')
    # Ribbon markers: out of the pages, over the edge and down to the table
    for x, z, s, c, L in ((cx - 7.9, z1 - .3, 1, '#a12a2a', 5.4), (cx + 8.6, z0 + .3, -1, '#c9a24a', 4.6)):
        path = [(0, low + 1.0, 0), (0, low + 1.03, .45), (.05, low + .7, .85), (.12, low - .4, 1.05), (.3, .7, 1.25), (.5, .12, 1.9), (.75, .06, 2.8), (.7, .22, 3.5), (.45, .05, L - 1)]
        rows = [[(x + a - .3, y, z + s * q), (x + a + .3, y + (.05 if y < .5 else 0), z + s * q)] for a, y, q in path]; P('satin', patch(rows, out=(0, 1, s)), c, .6); P('satin', patch([[(a, y - .015, b) for a, y, b in r] for r in rows], out=(0, -1, -s)), c, .3)
    for z, x, c in ((14.2, 0, '#e8c33a'), (12.6, .1, '#e0708a'), (9.3, -.05, '#58a7b8'), (-6.2, -.35, '#7fb35a'), (-9.9, -.3, '#e8c33a')):  # paper flags between the pages
        e = cx + 9.2 + x; z = M + z * k; P('matte', patch([[(e, low + 1.25, z - .5), (e, low + 1.25, z + .5)], [(e + .9, low + 1.2, z - .5), (e + .9, low + 1.2, z + .5)]]), c, .5); P('matte', patch([[(e, low + 1.24, z - .5), (e, low + 1.24, z + .5)], [(e + .9, low + 1.19, z - .5), (e + .9, low + 1.19, z + .5)]], out=(0, -1, 0)), c, .3)
    # Child's crash barrier: rulers on edge held by putty on the spine side, pencils and a rubber on the other
    side = 1 if rd.R[i0][0] < 0 else -1; m = (i0 + i1) // 2; h = 1.35
    for a, b, k in ((i0, m - 1, 0), (m + 1, i1, 1)):
        p, q, tt, o = rail(rd, a, b, side, rd.hw + .3); n = np.linalg.norm(q - p); c = (p + q) / 2; ln = n - .9 - k * .5; y0 = top; g = box(ln, h, .3, .05, 1)
        P('oak', turned(g, c[0] + o[0] * .16, y0, c[2] + o[2] * .16, tt), '#f3d9a4', 1.2)
        for s in (0, 1):
            f = [[c + tt * u * (ln / 2 - .06) + o * (-.002 if s == 0 else .322) + (0, y, 0) for u in (-1, 1)] for y in (y0 + .06, y0 + h - .06)]; uu = (0, 1) if (np.cross(tt, (0, 1, 0)) @ o) * (1 if s else -1) > 0 else (1, 0)
            P('art_paperbits', patch(f, [[spot('ruler', u, v) for u in uu] for v in (0, 1)], o * (1 if s else -1)), '#ffffff', 1.2)
        for u, col in ((-.36, '#3f8fb8'), (.34, '#d8653a')):
            w = ball(.62, 10, 6, .75); rng = np.random.default_rng(int(a + u * 50)); w.v *= 1 + .08 * np.sin(w.v[:, [1, 2, 0]] * 6 + rng.uniform(0, 6)); e = c + tt * u * ln + o * .66; P('matte', w.at(e[0], y0 - .1, e[2]), col, .6)
    s0 = i0
    for ln, col in ((15.2, '#d9a21f'), (13.4, '#3f7f52')):
        a = s0; b = min(i1, a + int(ln) + 1); p, q, tt, o = rail(rd, a, b, -side, rd.hw + .32); p = p + tt * .6; fwd = col == '#d9a21f'; e = p if fwd else p + tt * ln; e = e + o * .52
        for mt, g, c in pencil(ln, .52): P(mt, turned(g, e[0], top, e[2], tt if fwd else -tt), c or col, 1.0)
        s0 = b + 1
    if s0 > i1 - 2: return
    p, q, tt, o = rail(rd, s0, i1, -side, rd.hw + .36); n = np.linalg.norm(q - p); c = (p + q) / 2 + o * .55 - tt * .2; g = box(min(3.4, n - .9), 1.05, 1.1, .16, 1); P('satin', turned(g, c[0], top, c[2], tt), grad(g, lambda x, y, z: lin('#e9e4da') if x > -.3 else lin('#4d7fb0')))


def grad(g, fn): return np.array([fn(*p) for p in g.v])
def mix(a, b, t): t = min(1, max(0, t)); return lin(a) * (1 - t) + lin(b) * t


# ---------------------------------------------------------------- cereal box
def cereal(rd, i0, i1):
    top = rd.P[i0][1] - .035; hw = rd.hw; a = math.atan2(rd.P[i1][2] - rd.P[i0][2], rd.P[i0][0] - rd.P[i1][0]); F = np.array([-math.cos(a), 0, math.sin(a)]); S = np.array([math.sin(a), 0, math.cos(a)])  # forward, and to the side (+z)
    ends = [edge(rd, i, s * hw) @ F for i in (i0, i1) for s in (-1, 1)]; f0, f1 = min(ends) - .06, max(ends) + .06; L = f1 - f0
    sd = [edge(rd, i, s * hw) @ S for i in range(i0, i1 + 1) for s in (-1, 1)]; W = 17.3; mid = (min(sd) + max(sd)) / 2; O = F * f0 + S * mid
    W3 = lambda u, y, s: O + F * u + S * s + np.array([0, y, 0])
    def dent(u, y, s):
        """Handled board: knocked corners and softly bowed side panels, dead flat where the road runs."""
        for cu, cs, r, k in ((0, 1, 1.3, .5), (0, -1, 1.0, .3), (L, 1, 1.2, .35), (L, -1, 1.3, .5)):
            q = math.dist((u, y, s), (cu, top, cs * W / 2)); e = max(0, 1 - q / r) ** 1.3 * k; y -= e * .9; s -= cs * e * .8; u += (1 if cu == 0 else -1) * e * .5
        if abs(abs(s) - W / 2) < .02: s += math.copysign(.16 * math.sin(PI * y / top) * math.sin(PI * min(1, max(0, u / L))) * math.sin(u * .5 + (s > 0)), -s)
        return u, y, s
    e = .1; us = [0, .12, .6, 1.5, 8, 14.5, 21, L - 1.6, L - .6, L - .12, L]
    tops = [-W / 2 + e, -W / 2 + .5, -W / 2 + 1.3, -4, 0, 4, W / 2 - 1.3, W / 2 - .5, W / 2 - e]
    V = lambda u: 1 - (.0015 + .747 * (1 - u / L))
    P('art_cerealflat', patch([[W3(*dent(u, top, s)) for s in tops] for u in us], [[(.5 - .5 * s / (W / 2) if S @ rd.R[i0] < 0 else .5 + .5 * s / (W / 2), V(u)) for s in tops] for u in us]), '#ffffff', 1.7)
    ys = [top - e, top - .7, top * .66, top * .33, .08]
    for k in (-1, 1):
        row = lambda y, s: [W3(*dent(u, y, k * s)) for u in us]; v0 = .25 if k > 0 else .125
        P('art_cerealflat', patch([row(top, W / 2 - e), row(top - e * .3, W / 2 - e * .3), row(top - e, W / 2)] , [[(1 - u / L if k > 0 else u / L, v0 - .0015 - j * .0015) for u in us] for j in range(3)], S * k + (0, 1, 0)))
        P('art_cerealflat', patch([row(y, W / 2) for y in ys], [[(1 - u / L if k > 0 else u / L, v0 - .005 - .115 * (1 - y / top)) for u in us] for y in ys], S * k))
    # Glued end that faces the jump: two overlapping flaps with a raw board edge and a tuck slot
    cols = [-W / 2] + tops + [W / 2]; P('satin', patch([[W3(*dent(0, min(y, top - (e if abs(s) > W / 2 - .01 else 0)), s)) for s in cols] for y in [top] + ys], out=-F), '#e0a21a')
    sw = W / 2 - .3; P('art_paperbits', patch([[W3(-.06, y, s) for s in (sw, -sw)] for y in (.06, 3.5)], [[spot('end', a, b) for a in (0, 1)] for b in (0, 1)], -F), '#ffffff', 1.2)
    P('card', patch([[W3(q, 3.5, s) for s in (sw, -sw)] for q in (-.06, 0)]), '#fff2da', .5); P('card', patch([[W3(q, y, k * sw) for y in (.06, 3.5)] for q in (-.06, 0)], out=S * k) if (k := 1) else None, '#fff2da', .4)
    # Open end: the flaps are still folded out, the top one slides under the next piece of track
    P('card', patch([[W3(L - 1.4, y, s) for s in (-W / 2 + .1, W / 2 - .1)] for y in (.05, top - .1)], out=F), '#6e5b40', .4)
    def flap(rows, up, c='#e9ab1e'):
        rows = np.array(rows); n = np.array(up, float) / np.linalg.norm(up) * .035; P('satin', patch(rows + n, out=up), c); P('card', patch(rows - n, out=-n), '#f3e6cc', .5)
        rim = np.concatenate([rows[:, 0], rows[-1, 1:-1] if rows.shape[1] > 2 else rows[:0, 0], rows[::-1, -1]]); P('card', patch([rim + n, rim - n], out=rows[-1].mean(0) - rows[0].mean(0)), '#f7e8c8', .5)
    ss = (-W / 2 + .15, W / 2 - .15); flap([[W3(L - .02 + q, top - .05 - d, s * (1 - q * .012)) for s in ss] for q, d in ((0, 0), (.35, .22), (.9, .55), (2.2, 1.45), (3.9, 2.9))], F * .5 + (0, 1, 0))
    flap([[W3(L + q, y, s * (1 - q * .01)) for s in ss] for q, y in ((0, .08), (2, .07), (4.2, .16))], (0, 1, 0), '#d9cdb2')
    for k in (-1, 1): flap([[W3(L + q, y, k * (W / 2 - .06 + q * (.02 if k > 0 else .07))) for y in (.25 + q * .05, top - .3 - q * .1)] for q in (0, .5, 3.2)], S * k)
    # Rails: bread sticks on one side, striped paper straws on the other
    rng = np.random.default_rng(4)
    for a0, b0 in ((i0, (i0 + i1) // 2 - 1), ((i0 + i1) // 2, i1)):
        p, q, tt, o = rail(rd, a0, b0, 1, hw + .3); n = np.linalg.norm(q - p) - .7; k = 16; ts = np.linspace(0, 1, k); r = .53 + .03 * np.sin(ts * 17 + a0) + rng.normal(0, .045, k); r[[0, -1]] = .16; r[[1, -2]] = .36; r[[2, -3]] = .5; ts[1], ts[2], ts[-3], ts[-2] = .008, .03, .97, .992
        g = tube([p + tt * n * s + o * (.62 + .05 * math.sin(s * 9 + a0)) + (0, top + max(.5, rr) - .02, 0) for s, rr in zip(ts, r)], r, 10); g.v += rng.normal(0, .022, g.v.shape)
        P('peel', fine(g, 2), grad(g, lambda x, y, z: mix('#f0d3a0', '#b9763a', .12 + .5 * max(0, math.sin(x * 1.9 + z * 3 + 1.3 * math.sin(x * .8))) ** 2 + .5 * max(0, .35 - (y - top)))))
        for j in range(13): s, aa = rng.uniform(.05, .95), rng.uniform(-.9, .9); e = p + tt * n * s + o * (.62 + .05 * math.sin(s * 9 + a0)); w = float(np.interp(s, ts, r)) - .03; t = ball(.085, 5, 2, .6); t.v[:, 0] *= 1.5; P('matte', t.at(e[0] + o[0] * w * math.sin(aa), top + max(.5, w) - .02 + w * math.cos(aa) - .02, e[2] + o[2] * w * math.sin(aa), ry=rng.uniform(0, 3)), '#f6ead0', .3)
    for a0, b0, st in ((i0, i0 + 18, 0), (i0 + 19, i1, 1)):
        p, q, tt, o = rail(rd, a0, b0, -1, hw + .25); n = np.linalg.norm(q - p) - .1 - .5 * st; r = .4
        for j, (x, y) in enumerate(((r, r), (3 * r + .02, r), (2 * r + .01, r + r * 1.732))):
            s0, s1 = (0, .35, .12)[j], n - (.3, 0, .5)[j]; c = p + o * x + (0, top + y, 0); seg = 12; an = [2 * PI * k / seg for k in range(seg + 1)]; nm = 'straw2' if (j + st) % 3 == 1 else 'straw1'; tw = 1.2 / 20
            for rr, sg in ((r, 1), (r * .82, -1)):
                rows = [[c + tt * s + (o * math.cos(w) + np.array([0, math.sin(w), 0])) * rr for w in an] for s in ((s0, s1) if sg > 0 else (s0, s0 + 1.5))]
                g = outwards(patch(rows, [[spot(nm, (s / 20 + tw * k / seg) * .9, .5) for k in range(seg + 1)] for s in (s0, s1)]), c, tt)
                if sg < 0: g = Geo(g.v, [w[::-1] for w in g.f], np.concatenate([g.uv[i * 4:i * 4 + 4][::-1] for i in range(len(g.f))]))
                P('art_paperbits', g, '#ffffff' if sg > 0 else '#b8ae9c', .8 if sg > 0 else .2)
            for s in (s0, s1)[:1 + (st == 0 and j != 1)]: P('matte', patch([[c + tt * s + (o * math.cos(w) + np.array([0, math.sin(w), 0])) * rr for w in an] for rr in (r, r * .82)], out=tt * (1 if s == s1 else -1)), '#f7f1e4', .3)


# ---------------------------------------------------------------- picture book
def picturebook(rd, i0, i1):
    top = rd.P[i0][1] - .03; xs = [edge(rd, i, s * rd.hw)[0] for i in (i0, i1) for s in (-1, 1)]; x1, x0 = max(xs) + .05, min(xs) - .1; W = x1 - x0; cx = (x0 + x1) / 2; cz, D = float(np.mean([rd.P[i][2] for i in range(i0, i1 + 1)])), 17.7; b = .24
    def y(x, z):
        a = abs(x); q = top - .11 * math.exp(-(a / .42) ** 2) - .05 * max(0, (a - W / 2 + .5) / .5) ** 2
        for sx, sz, k, r in ((-1, 1, .4, 3.0), (1, -1, .25, 2.2)): q += k * max(0, 1 - ((W / 2 - sx * x) * .55 + (D / 2 - sz * z)) / r * 1.35) ** 1.8  # corners lifted by small hands
        return q
    half = [.0, .12, .3, .55, .9, 1.6, 5, 9.5, W / 2 - 2.6, W / 2 - 1.2, W / 2 - .5, W / 2 - .2, W / 2]; X = [-a for a in half[:0:-1]] + half; Z = [-D / 2, -D / 2 + .5, -D / 2 + 1.1, -D / 2 + 1.7, 0, D / 2 - 1.7, D / 2 - 1.1, D / 2 - .5, D / 2]
    P('art_storybook', patch([[(cx + x, y(x, z), cz + z) for x in X] for z in Z], [[(.5 + x / W, .5 - z / D) for x in X] for z in Z]), '#ffffff', 1.7)
    for s, zz in ((-1, -D / 2), (1, D / 2)):
        P('art_paperbits', patch([[(cx + x * (1 + .012 * (1 - k)), b + (y(x, zz) - b) * k if k < 1 else y(x, zz), cz + zz + s * .05 * (1 - k)) for x in X] for k in (0, .5, 1)], [[spot('pages', .5 + x / W * .98, k * .8) for x in X] for k in (0, .5, 1)], (0, 0, s)))
        P('art_paperbits', patch([[(cx + s * (W / 2 + o), b + (y(s * W / 2, z) - b) * k, cz + z) for z in Z] for k, o in ((0, .17), (.35, .13), (.7, .05), (1, 0))], [[spot('pages', .5 + z / D * .6, k * .8) for z in Z] for k in (0, .35, .7, 1)], (s, 0, 0)))
    for s in (-1, 1):  # boards, printed paper over card
        P('fabric', fine(box(W / 2 - .3, b, D + .7, .08, 2).at(cx + s * (W / 4 + .55), 0, cz), 3), '#b4412f'); P('matte', box(W / 2 - .7, .03, D + .35, 0).at(cx + s * (W / 4 + .5), b - .01, cz), '#e7c98a', .6)
    P('fabric', fine(box(1.5, .1, D + .66, .04, 1).at(cx, 0, cz), 3), '#9c3526', .6)


# ---------------------------------------------------------------- table stretches
def crayon(length, r, col, seg=10, worn=0.):
    """Wax crayon along +x with its paper sleeve."""
    body = along(lathe([(0, 0), (r * .94, 0), (r, .08), (r, length - 1.35), (r * .82, length - 1.2), (r * .28 + worn, length - .06), (0, length)], seg)); s0, s1 = .75, length - 1.75; an = [2 * PI * k / seg for k in range(seg + 1)]; q = r + .025
    g = outwards(patch([[(s, q * math.cos(a), q * math.sin(a)) for a in an] for s in (s0, s1)], [[spot('wrap', u, 1 - k / seg) for k in range(seg + 1)] for u in (0, 1)]), (0, 0, 0), (1, 0, 0))
    return [('satin', body, col), ('art_paperbits', g, col)]


def crayons(rd, i0, i1, y=0., free=lambda x, z: True):
    """Kerb of crayons on both sides, lying on something y high, left out where free(x, z) says so."""
    rng = np.random.default_rng(12); cols = ['#d23a2e', '#2f78b7', '#e9b42a', '#3f9a5f', '#7a5aa6', '#e07a2c', '#c93a6b', '#2b9aa0']; r = .5; n = 0
    for side in (-1, 1):
        a = i0 + (1 if side > 0 else 0)
        while a < i1 - 3:
            ln = 8.1 - rng.random() * 1.5; ratio = np.linalg.norm(edge(rd, a + 4, side * 7.3) - edge(rd, a, side * 7.3)) / 4; b = min(i1 + 1, a + max(3, int(ln / ratio))); p, q, tt, o = rail(rd, a, b, side, rd.hw + .42); room = np.linalg.norm(q - p); ln = min(ln, room - .15)
            if ln < 3: break
            c = cols[n % 8]; n += 1
            if not all(free(*(p + tt * ln * u)[[0, 2]]) for u in (0, .5, 1)): a = b; continue
            flip = rng.random() < .35; e = (p + tt * ln if flip else p) + o * (r + .02); roll = rng.uniform(0, 6)
            for m, g, t in crayon(ln, r, c, worn=.08 * (n % 3 == 0)):
                v = g.v.copy(); g.v[:, 1], g.v[:, 2] = v[:, 1] * math.cos(roll) - v[:, 2] * math.sin(roll), v[:, 1] * math.sin(roll) + v[:, 2] * math.cos(roll); P(m, turned(g, e[0], y + r + .025, e[2], -tt if flip else tt), t, .9)
            a = b


def crumbs(rd, i0, i1):
    rng = np.random.default_rng(31); ring = [(.70 + .30 * math.cos(a), .30 + .30 * math.sin(a)) for a in np.linspace(-.22, PI + .22, 5)]  # open underneath
    for side in (-1, 1):
        s, k, n = i0 + .2, 0, 0
        while s < i1 - 1:
            kind = 'lrlblrlbr'[(k + (side > 0) * 4) % 9]; d = side * (rd.hw + (1.0 if kind == 'l' else .82) + rng.uniform(-.06, .06)); size = {'l': 1.25, 'r': .95, 'b': 1.75}[kind]; p = rd.at((s + size / 2) * rd.ds, d, 0); x, z = p[0], p[2]; t = rng.uniform(0, 6)
            if kind == 'l':
                g = lathe(ring, 10); g.v += rng.normal(0, .018, g.v.shape); c = ['#d9982f', '#c9553a', '#dca64a', '#8a9a3e'][k % 4]; lean = rng.choice([-.62, .55]) if n % 3 == 1 else rng.uniform(-.05, .05); n += 1
                P('peel', fine(g, 2).at(x, abs(lean) * .5 - .1, z, ry=t, rx=lean, s=.58), grad(g, lambda a, b, e: lin(c) * (.75 + .4 * b)), .7)
            elif kind == 'r':
                g = ball(.5, 9, 6, .66); a = np.arctan2(g.v[:, 2], g.v[:, 0]); g.v *= (1 + .10 * np.sin(a * 4 + g.v[:, 1] * 11 + k) + .06 * np.sin(a * 2 + k))[:, None]; g.v[:, 0] *= 1.2; P('matte', g.at(x, 0, z, ry=t), '#3f1d20', .6)
            else:
                m = 7; w = [(.62 + .16 * rng.random()) * (1 if i < 4 else .8) for i in range(m)]; g = slab([(math.cos(i / m * 2 * PI) * w[i], math.sin(i / m * 2 * PI) * w[i]) for i in range(m)], .42, .09)
                P('peel', fine(g, 2).at(0, .21, 0, rx=-PI / 2).at(x, .01, z, ry=t), grad(g, lambda a, b, e: lin('#c58a45') * (.8 + .3 * (abs(e) > .15))), .7)
                for _ in range(3): a, q = rng.uniform(0, 6), rng.uniform(.1, .4); P('matte', ball(.1, 5, 3).at(x + math.cos(a) * q, .36, z + math.sin(a) * q), '#3a2015', .3)
            s += size + rng.uniform(.05, .4); k += 1
        for _ in range(12):  # dust and tiny bits beside the row
            p = rd.at(rng.uniform(i0, i1) * rd.ds, side * (rd.hw + rng.uniform(.45, 1.5)), 0); w = rng.uniform(.03, .08); g = Geo([(-w, 0, -w), (w, 0, -w * .6), (0, 0, w), (0, w * 1.2, 0)], [(0, 3, 1), (1, 3, 2), (2, 3, 0)]); P('peel', g.at(p[0], .002, p[2], ry=rng.uniform(0, 6)), '#c98f4e', .3)


def build(L, rd, rng):
    make = {f.__name__: f for f in (cookbooks, cereal, picturebook, crumbs)}
    for s in L['surfaces']:
        if s['id'] in make: make[s['id']](rd, s['i0'], s['i1'])
