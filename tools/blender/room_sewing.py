"""Grandma's sewing room, late afternoon: old oak table with a black sewing machine, a dresser across the gap, striped paper on the walls.
Colliders live in src/races/sewing.ts; keep positions in step."""
import math, numpy as np
import geo
from road import Road, basis, decal, track_props, spills, springs
from geo import Geo, box, cushion, lathe, cyl, ball, tube, slab, sheet, curtain, join, lin
from room_dining import quad, frame, run, flip, leaf, petal, grad, mix
from room_kitchen import strip, sweep, span, rows, soft, ring, rect, rod

PI = math.pi
FLOOR, CEIL, WX, EX, NZ, SZ, DY = -76, 158, -170, 236, -156, 196, 7.5
PANO = (0, 24, 12)
VIEWS = [((-40, 3.6, 62), (0, .8, 62), 64), ((44, 3.6, 62), (92, 1, 60), 64), ((82, 3.6, 32), (20, 2.4, 32.4), 64), ((34, 3.6, 32), (-6, 3, 32.4), 64), ((-34, 3.6, 33.6), (-74, 1, 22), 64), ((-34, 3.6, -4), (20, 4.4, -4), 64), ((56, 11.6, -4), (92, 8, -12), 64), ((98, 11.6, -20), (98, 7.6, -66), 64), ((84, 11, -91), (48, 7.6, -82), 64), ((48, 11.6, -76), (46, 7.6, -34), 64), ((44, 11.8, -30), (4, 7.8, -26), 64), ((-6, 11.8, -32), (-10, 7.8, -70), 64), ((-20, 11, -93), (-66, 8, -95), 64), ((-106, 11.6, -76), (-106, 6, -30), 64), ((-106, 3.6, 8), (-100, .4, 46), 64),
         ((-26, 92, 24), (-6, 0, -18), 96), ((112, 58, 112), (-20, -4, -30), 66), ((-146, 40, -20), (60, 0, 10), 70), ((40, 26, 64), (-10, 8, 24), 60), ((20, 30, 20), (150, 40, -156), 62), ((-40, 40, -60), (190, 0, 120), 66), ((4, 5, 62), (28, 0, 60), 60), ((19, 12.5, -90), (-6, 7.5, -91), 60)]
MATS = {'chrome': (None, 30, .12, 1, 0), 'enamel': (None, 30, .1, 0, 0), 'felt': ('wool', 6, 1, 0, .22), 'lace': ('linen', 15, 1, 0, .8), 'glaze': (None, 30, .14, 0, 0), 'rug': ('wool', 26, 1, 0, 1), 'fabric': ('fabric', 9, .95, 0, .6), 'yarn': ('wool', 13, 1, 0, .8), 'silk': (None, 30, .55, 0, 0), 'tissue': ('plaster', 34, .8, 0, .2)}
ART = {'art_tape': '#e6b93a', 'art_machine': '#191714', 'art_tin': '#6f8f86', 'art_sampler': '#efe5cf', 'art_fashion': '#e6d9bd', 'art_dial': '#e8c987', 'art_photo': '#8d7657', 'art_photo2': '#8d7657'}
SUN, SKY = {'color': [1, .77, .5], 'strength': 21.0}, {'radiance': 10.0}
CREAM, ROSE, STRIPE, GOLD, BLACK = '#f1e7d3', '#d4aea2', '#ead6c8', '#d2a24a', '#141315'
THREAD = ['#b23a34', '#2f6f86', '#d9a02f', '#5d7f4e', '#a4557a', '#e9dfc8', '#3c4672', '#cf7440']


def lamps(L): return [dict(type='point', pos=(112, 27, -30), size=3, dir=(0, -1, 0), color='#ffd09a', radiance=26)]


# ---------------------------------------------------------------- small makings
def loft(secs, seg=28, p=3.2):
    """Smooth body through rounded sections (centre, X axis, Y axis, half width, half height)."""
    v = []
    for c, X, Y, a, b in secs:
        for k in range(seg): t = k / seg * 2 * PI; q = (abs(math.cos(t)) ** p + abs(math.sin(t)) ** p) ** (-1 / p); v.append(np.array(c, float) + np.array(X, float) * math.cos(t) * q * a + np.array(Y, float) * math.sin(t) * q * b)
    m = len(secs); f = [(i * seg + k, i * seg + (k + 1) % seg, i * seg + seg + (k + 1) % seg, i * seg + seg + k) for i in range(m - 1) for k in range(seg)]; return Geo(v, f + [tuple(range(seg))[::-1], tuple((m - 1) * seg + k for k in range(seg))])
def disc(r, n=7, turn=0): return Geo([(math.cos(turn - k / n * 2 * PI) * r, 0, math.sin(turn - k / n * 2 * PI) * r) for k in range(n)], [tuple(range(n))])
def bloom(A, at, r, c, eye='#e8b93f', w=.15):
    """Five flat petals and an eye, facing up: sprigs on cloth, embroidery."""
    for k in range(5): A('fabric', at(disc(r * .52, 6).at(math.cos(k * 1.2566) * r * .62, .01 * (k % 2), math.sin(k * 1.2566) * r * .62)), c, w)
    A('fabric', at(disc(r * .36, 6).at(0, .03, 0)), eye, w)
def reel(A, at, r, h, col, wood='#e2c08c', w=.8):
    """Wooden cotton reel wound with thread."""
    e = h * .13; A('oak', at(lathe([(0, 0), (r - .12, 0), (r, .12), (r, e * .7), (r * .66, e * 1.3), (r * .66, h - e * 1.3), (r, h - e * .7), (r, h - .12), (r - .12, h), (r * .26, h), (0, h - .5)], 16)), wood, w)
    n = 6; y = np.linspace(e * 1.25, h - e * 1.25, n * 2 + 1); A('silk', at(lathe([(r * .66, y[0])] + [(r * (.9 if i % 2 else .855) - .03, y[i]) for i in range(1, n * 2)] + [(r * .66, y[-1])], 16)), col, w)
def button(A, at, r, col, n=4):
    """Shirt button lying on its back."""
    A('glaze', at(lathe([(r * .92, 0), (r, .09), (r * .9, .22), (0, .16)], 11)), col, .35)
    for k in range(n): a = k * 2 * PI / n + .6; A('matte', at(disc(r * .14, 4).at(math.cos(a) * r * .3, .175, math.sin(a) * r * .3)), '#2a211c', .05)
def pin(A, p, d, l, col, r=.34): p, d = np.array(p, float), np.array(d, float); d /= np.linalg.norm(d); A('chrome', tube([p, p + d * l], .08, 3), '#e8e8ea', .2); A('glaze', ball(r, 8, 6).at(*(p + d * l - (0, r, 0))), col, .25)
def picks(rd, a, b, step=3, far=9):
    """Samples a mesh needs between a and b: every few in bends and on ramps, far apart where the road is straight and level."""
    out = [a]
    while out[-1] < b:
        i = out[-1]; j = min(i + step, b)
        while j < min(i + far, b) and rd.T[i] @ rd.T[j + 1] > .9996 and rd.R[i] @ rd.R[j + 1] > .9996 and rd.fr[j + 1]['wall'] == rd.fr[i]['wall']: j += 1
        out.append(j)
    return out
def stitches(A, rd, s0, s1, d, h, col, one=1.25, gap=.95, w=.11, mat='fabric'):
    s = s0
    while s < s1 - one: A(mat, strip(rd, s, s + one, d - w, d + w, h + .02, one), col, .3); s += one + gap


# ---------------------------------------------------------------- table, dresser and the road over them
def furniture(rng):
    A = lambda m, g, t='#ffffff', w=1.5: geo.add('track', m, g, t, w); R = lambda m, g, t='#ffffff', w=.8: geo.add('room', m, g, t, w)
    def boards(x0, x1, z0, z1, y, n, tint, thick):
        """Top glued up from wide boards, with a moulded edge."""
        for i in range(n):
            a, b = z0 + (z1 - z0) * i / n, z0 + (z1 - z0) * (i + 1) / n; X = np.linspace(x0, x1, 9); v = [(x, y, z) for z in (b, a) for x in X]; g = Geo(v, [(k, k + 1, k + 10, k + 9) for k in range(8)]); g.mapped(0); g.uv = g.uv + rng.uniform(0, 60, 2); A('oak', g, lin(tint) * rng.uniform(.88, 1.06) * np.ones((18, 1)))
            if i: A('matte', rect(x0, x1, a - .05, a + .05, y + .004), '#3a2415', .3)
        o = [(x0, z0), (x0, z1), (x1, z1), (x1, z0)]; pr = [(0, 0), (.5, -.12), (.8, -.6), (.75, -1.3), (.3, -1.9), (0, -2.1), (0, -thick), (-3, -thick)]; v = [(x + (e if x == x1 else -e), y + h, z + (e if z == z1 else -e)) for e, h in pr for x, z in o]
        A('oak', Geo(v, [(i * 4 + k, i * 4 + 4 + k, i * 4 + 4 + (k + 1) % 4, i * 4 + (k + 1) % 4) for i in range(len(pr) - 1) for k in range(4)]), tint, .8)
    boards(-125, 125, -42, 78, 0, 5, '#c99b6c', 3.4); boards(-126, 114, -114, -72, DY, 2, '#a8714a', 3)
    # Table: apron with a drawer and turned legs
    for z, r in ((-36, PI), (72, 0)): R('oak', quad(226, 13).at(0, 0, 0, ry=r).at(0, -16.4, z), '#b5875a')
    for x, r in ((-119, -PI / 2), (119, PI / 2)): R('oak', quad(106, 13).at(0, 0, 0, ry=r).at(x, -16.4, 18), '#b5875a')
    R('oak', box(60, 9, 1.6, .4, 1).at(0, -14.6, 72), '#c4966a'); [R('metal', lathe([(0, 0), (.7, .1), (.6, 1), (1.5, 1.8), (1.3, 2.7), (0, 3)], 14).at(0, 0, 0, rx=PI / 2).at(x, -10, 72.8), GOLD, .4) for x in (-16, 16)]
    leg = lathe(soft([(0, 0), (2.4, .2), (3, 3), (2, 6), (2.6, 9), (3.6, 20), (4, 34), (2.6, 45), (3.8, 48), (2.4, 51), (4, 54), (4, 72.6)], 2), 11)
    for x in (-115, 115):
        for z in (-32, 68): R('oak', leg.at(x, FLOOR, z), '#b5875a', .7)
    # Dresser: two rows of drawers facing the gap
    R('walnut', quad(232, 80).at(-6, FLOOR, -75.4), '#b98a63'); [R('walnut', quad(38, 80).at(0, 0, 0, ry=r).at(x, FLOOR, -94), '#b98a63') for x, r in ((-122, -PI / 2), (110, PI / 2))]
    for j, (y, h) in enumerate(((-17, 18), (-43, 24), (-71, 26))):
        for i in range(3):
            x = -83 + i * 77; R('walnut', box(73, h, 2.2, .5, 1).at(x, y, -75), '#c99a70'); R('walnut', frame(69, h - 4, [(0, 0), (.2, .4), (1, .4), (1.4, 0)]).at(x, y + h / 2, -73.9), '#8a5a3a', .4)
            for s in (-20, 20): R('metal', lathe([(2.4, 0), (2.4, .3), (1, .7), (.9, 1.6), (1.8, 2.4), (1.5, 3.2), (0, 3.4)], 9).at(0, 0, 0, rx=PI / 2).at(x + s, y + h / 2, -73.8), GOLD, .4)


FELT = [(117, '#6f9189'), (210, '#d3a144'), (288, '#b75f4c'), (364, '#7f9566'), (463, '#d3a144'), (481, '#b75f4c'), (508, '#6f9189'), (538, '#7f9566'), (623, '#7a6a94'), (726, '#b75f4c'), (770, '#6f9189'), (838, '#7f9566'), (909, '#d3a144'), (991, '#b75f4c'), (1103, '#6f9189')]


def course(L, rd, rng):
    A = lambda m, g, t='#ffffff', w=1.4: geo.add('track', m, g, t, w)
    # Felt: strips of thick coloured felt sewn end to end. Where the road is low the edge folds down to the wood, higher up it is a padded ribbon
    for a, b in rows(rd, lambda i: rd.fr[i]['surf'] == 'felt'):
        cuts = sorted({a, b} | {s for s, _ in FELT if a < s < b})
        for i0, i1 in zip(cuts, cuts[1:]):
            col = next(c for s, c in reversed(FELT) if s <= i0); low = lambda i: rd.P[i % rd.n][1] - rd.base[i % rd.n] < 2.5 and not rd.fr[i % rd.n]['wall']; e1 = min(i1 + 1, rd.n - 1) if i1 == b else i1; idx = picks(rd, max(0, i0 - (i0 == a)), e1); v, f, m = [], [], 9
            for i in idx:
                hw, P, R_, U = rd.W[i], rd.P[i], rd.R[i], rd.U[i]; q = [P + R_ * d + U * h for d, h in ((-hw - .55, -.22), (-hw - .4, -.05), (-hw - .1, .02), (-hw * .5, .012), (0, .012), (hw * .5, .012), (hw + .1, .02), (hw + .4, -.05), (hw + .55, -.22))]; dn = []
                for p in (q[-1], q[0]): dn.append(np.array([p[0], (rd.base[i] if low(i) else p[1] - .55), p[2]]))
                v += q + dn
            m = 11; f = [(k * m + j, k * m + (j + 1) % m, k * m + m + (j + 1) % m, k * m + m + j) for k in range(len(idx) - 1) for j in range(m)]; g = Geo(v, f); n = g.v[list(g.f[4])]
            if np.cross(n[1] - n[0], n[2] - n[0])[1] < 0: g = Geo(v, [x[::-1] for x in f])
            A('felt', g, col); s0, s1 = i0 * rd.ds, i1 * rd.ds; dark = '#f3ead6'
            for sd in (-1, 1): stitches(A, rd, s0 + .5, s1 - .3, sd * (rd.W[i0] - .42), .03, dark)
            for s in np.arange(s0 + 4, s1 - 5, 11): stitches(A, rd, s, s + 4.2, 0, .03, dark, 1.1, .4, .16)
            if i0 != a:  # zigzag seam where two colours meet
                z = [rd.at(s0 + (.9 if k % 2 else -.9), -rd.W[i0] + .3 + k * .62, .08) for k in range(int((rd.W[i0] * 2 - .6) / .62) + 1)]; A('fabric', tube(z, .09, 4), dark, .4)
    # Piping cord held by bead-headed pins wherever the felt is off the ground
    for a, b in rows(rd, lambda i: rd.fr[i]['surf'] == 'felt' and rd.fr[i]['wall']):
        for sd in (-1, 1):
            a_, b_ = max(0, a - 1), min(rd.n - 1, b + 1); idx = list(range(a_, b_, 3)) + [b_]; A('fabric', tube([rd.P[i] + rd.R[i] * sd * (rd.W[i] + .35) + rd.U[i] * .75 for i in idx], .42, 7), '#f1e7d3', .7)
            for k, i in enumerate(range(a_ + 1, b_, 6)): pin(A, rd.P[i] + rd.R[i] * sd * (rd.W[i] + .45) - rd.U[i] * .3, rd.U[i] + rd.R[i] * sd * .16, 2.3, THREAD[k % 5], .4)
    quilt(L, rd, A, rng); trays(L, rd, A, rng); boxes(L, rd, A, rng); bridges(L, rd, A, rng); lace(L, rd, A, rng); pattern(L, rd, A, rng)
    # Reels and boxes under the raised parts
    for x, z, h, c, r in ((98, -24, 7.5, 0, 2.9), (98, -38, 7.5, 1, 2.9), (92, -11, 7.4, 3, 2.9), (44, -30, 7.5, 5, 2.9), (-6, -30, 7.5, 7, 2.9), (26, -4, 2.9, 2, 2.3), (53, -4, 5.6, 1, 2.3)): reel(A, lambda g: g.at(x, 0, z), r, h, THREAD[c])
    [A('oak', box(9.6, 7.2, 4.6, .3, 2).at(x, 0, z), c) for x, z, c in ((-106, -38.6, '#c08a5c'), (48, -39.4, '#a8714a'), (-10, -39.4, '#c08a5c'))]; A('oak', box(8, 4.6, 5, .3, 2).at(-106, 0, -26, ry=.06), '#d9b07c'); A('art_tin', sheet(6.4, 3).at(0, 0, 0, ry=.06).at(-105.8, .8, -23.4), '#ffffff', .5)
    # Needle road on the machine's steel plate, with a slide plate line and the feed slot under the needle
    x0, x1 = -3.6, 21.4; A('chrome', box(x1 - x0, .5, 13.4, .1, 1).at((x0 + x1) / 2, .185, 32), '#d5d3cc'); A('matte', rect(8.94, 9.06, 25.6, 38.4, .69), '#2a2826', .2); A('matte', rect(7.6, 10.4, 35.5, 36.9, .691), '#1a1918', .3)
    for x in (7.9, 8.4, 9.6, 10.1): A('metal', box(.18, .1, 1.2, .03, 1).at(x, .69, 36.2), '#8d8d90', .1)
    for x in (-2.4, 20.2):
        for z in (26.6, 37.4): A('chrome', lathe([(.55, 0), (.5, .05), (0, .05)], 12).at(x, .685, z), '#bdbbb5', .1); A('matte', box(.8, .01, .12, 0).at(x, .737, z, ry=x), '#2a2826', .05)
    for sd in (-1, 1): A('gloss', strip(rd, 263 * rd.ds + .5, 287 * rd.ds, sd * 6.0 - .13, sd * 6.0 + .13, .03), GOLD, .4)


def quilt(L, rd, A, rng):
    """Patchwork with a different print on every square, quilted down along the seams."""
    q, x0, z0, nx, nz = 7.7, -56.8, 50.6, 18, 3; prints = ['gingham', 'stripe', 'plain', 'dots', 'flower', 'check']; pal = [('#c9574b', '#f3e8d2'), ('#4f7f8f', '#efe6d4'), ('#d9a944', '#f6ecd2'), ('#7f9a6b', '#f1ead6'), ('#b57a8e', '#f3e6dc'), ('#5d6796', '#ece6da')]; last = None
    for i in range(nx):
        for j in range(nz + 0):
            pr = prints[(i * 2 + j * 3 + (i // 4)) % 6]; c0, c1 = (lin(c) for c in pal[(i + j * 2 + i // 5) % 6]); n = 8 if pr in ('gingham', 'check') else 7 if pr == 'stripe' else 5; v, f, col = [], [], []; w = 7.6 if nz == 3 else q; cz = z0 + j * w
            H = lambda u, t: .3 - .2 * (1 - min(1, 5.5 * min(u, 1 - u, t, 1 - t)) ** .6)
            for a in range(n):
                for b in range(n):
                    if pr == 'gingham': c = c1 * (1 - ((a % 2) + (b % 2)) / 2) + c0 * ((a % 2) + (b % 2)) / 2
                    elif pr == 'check': c = c0 if (a // 2 + b // 2) % 2 else c1
                    elif pr == 'stripe': c = c0 if a % 2 else c1
                    else: c = c0 if pr != 'flower' else c1
                    k = len(v); v += [(x0 + (i + (a + s) / n) * q, H((a + s) / n, (b + t) / n), cz + (b + t) / n * w) for s, t in ((0, 1), (1, 1), (1, 0), (0, 0))]; f.append((k, k + 1, k + 2, k + 3)); col += [c] * 4
            A('fabric', Geo(v, f), np.array(col), 1.5)
            top = lambda u, t: max(H(min(1, max(0, u + a)), min(1, max(0, t + b))) for a in (-.09, 0, .09) for b in (-.09, 0, .09)) + .05   # clear of the padding all round
            P = lambda m, g, u, t, c, r=0: A(m, g.at(x0 + (i + u) * q, top(u, t), cz + t * w, ry=r), c, .2)
            if pr == 'dots': [P('fabric', disc(.62, 9), (a + .55 + .3 * (b % 2)) / 3.4, (b + .5) / 3, pal[(i + j * 2 + i // 5) % 6][1]) for a in range(3) for b in range(3)]
            if pr == 'flower':
                for a, b, r in ((.27, .3, .1), (.72, .26, .9), (.5, .55, 0), (.25, .78, 1.3), (.76, .76, .4)):
                    bloom(A, lambda g: g.at(x0 + (i + a) * q, top(a, b), cz + b * w, ry=r * 9), 1, pal[(i + j * 2 + i // 5) % 6][0])
    x1, z1 = x0 + nx * q, z0 + nz * 7.6
    for z, e in ((z0, 62 - 6.5), (z1, 62 + 6.5)):   # piping round the edge, but not across the road: nobody drives over a cord thicker than the felt
        p = [(x0, e), (x0, z), (x1, z), (x1, e)]; A('fabric', tube([(x, .2, y) for (a, b), (c, d) in zip(p, p[1:]) for x, y in [(a + (c - a) * t, b + (d - b) * t) for t in np.linspace(.004, .996, 14)]], .34, 6), '#b5433b', .7)
    # Bias tape marks both sides of the road, chalk dashes the middle
    for s0, s1 in ((1128 * rd.ds, rd.n * rd.ds - .1), (0, 116 * rd.ds)):
        for sd in (-1, 1): A('fabric', strip(rd, s0, s1, sd * 5.75 - .42, sd * 5.75 + .42, .035, 4), '#fbf3df', .8); stitches(A, rd, s0, s1, sd * 5.75, .045, '#b5433b', 1.0, .7, .07)
        for s in np.arange(s0 + 4, s1 - 4, 11): A('matte', strip(rd, s, s + 3.6, -.2, .2, .04), '#fbf8ef', .4)


def boxes(L, rd, A, rng):
    """Three flat shirt boxes out of the wardrobe; the road runs along the lid of the top one, which lies upside down with its rim for kerbs."""
    a, b = span(L, 'boxes'); x0, x1, z, y = rd.P[b][0] - .6, rd.P[a][0] + .6, rd.P[a][2], rd.P[a][1]; w, hz, h = x1 - x0, rd.W[a] + 1.3, (y - .5) / 3; q = lambda g, k=0: g.at((x0 + x1) / 2, 0, z, ry=(.05, -.035, 0)[k])
    for k, (c, d) in enumerate((('#8fa7a0', '#7b938c'), ('#d9b9ae', '#c9a498'), ('#e6d6b0', '#d3bf92'))):
        A('card', q(box(w + (1.6, .8, -.6)[k], h - .04, hz * 2 - .5, .12, 1).at(0, k * h, 0), k), c)
        if k < 2: A('card', q(box(w + (2, 1.2, 0)[k], h * .5, hz * 2 - .1, .12, 1).at(0, k * h + h * .5 - .03, 0), k), d, .6)
    A('card', q(box(w, .5, hz * 2, .1, 1).at(0, y - .5)), '#5f7f8b')
    for sd in (-1, 1): A('card', q(box(w, 1.5, .36, .1, 1).at(0, y - .5, sd * (hz - .18))), '#5f7f8b'); A('satin', strip(rd, a * rd.ds, b * rd.ds, sd * 5.6 - .16, sd * 5.6 + .16, .015), '#efe2c4', .3)
    for s in np.arange(a * rd.ds + 3, b * rd.ds - 3, 8): A('matte', strip(rd, s, s + 3, -.18, .18, .02), '#f6ead0', .3)
    for sd in (-1, 1): A('satin', q(box(1.3, y - 1.2, .1, 0).at(0, .1, sd * (hz + .06))), '#b5433b', .4)


def trays(L, rd, A, rng):
    """Haberdashery drawers in three steps, one, two and three drawers high."""
    for n, id in ((1, 'tray1'), (2, 'tray2'), (3, 'tray3')):
        a, b = span(L, id); xa, xb = rd.P[a][0] - .6, rd.P[b][0] + .6; cx, w, hz = (xa + xb) / 2, xb - xa, rd.W[a] + 1.5; z = rd.P[a][2]; top = 2.7 * n; q = lambda g: g.at(cx, 0, z)
        A('oak', q(box(w, .5, hz * 2, .14, 1).at(0, top - .5)), '#d9a877'); A('oak', q(box(w - .4, top - .5, hz * 2 - .8, .1, 1)), '#b07a4c')
        for sd in (-1, 1):
            A('oak', q(box(w, 1.3, .8, .2, 2).at(0, top - .05, sd * (hz - .45))), '#d9a877'); A('oak', strip(rd, a * rd.ds, b * rd.ds, sd * (rd.W[a] - .5) - .12, sd * (rd.W[a] - .5) + .12, .02), '#f6ead0', .3)
            for i in range(n):
                k = 1 if w < 17 else 2
                for c in range(k): u = (c + .5) * w / k - w / 2; A('oak', q(box(w / k - .7, 2, .5, .12, 1).at(u, .15 + i * 2.7, sd * (hz - .45))), '#e2b98a', .7); A('metal', q(lathe([(.3, 0), (.25, .4), (.6, .8), (.45, 1.2), (0, 1.3)], 8).at(0, 0, 0, rx=PI / 2 * sd).at(u, 1.15 + i * 2.7, sd * (hz - .2))), GOLD, .3)
        for s in np.arange(a * rd.ds + 3, b * rd.ds - 3, 8): A('matte', strip(rd, s, s + 3, -.18, .18, .02), '#f6ead0', .3)


def bridges(L, rd, A, rng):
    # Tape measure pulled tight between two long knitting needles
    a, b = span(L, 'tape'); idx = list(range(a - 1, b + 2, 3)); v, uv, f = [], [], []
    for k, i in enumerate(idx): v += [rd.P[i] - rd.R[i] * (rd.W[i] + .1) + (0, .01, 0), rd.P[i] + rd.R[i] * (rd.W[i] + .1) + (0, .01, 0)]
    m = len(idx) - 1; f = [(2 * k, 2 * k + 1, 2 * k + 3, 2 * k + 2) for k in range(m)]; g = Geo(v, f, np.array([p for k in range(m) for p in ((0, k / m), (1, k / m), (1, (k + 1) / m), (0, (k + 1) / m))])); A('art_tape', g, '#ffffff', 1.8)
    A('card', Geo(np.array(v) - (0, .16, 0), [x[::-1] for x in f]), '#c79a2c', .5)
    def needles(a, b, idx, col, edge, knob):
        """A long knitting needle down each side of a bridge, its knob at the far end."""
        for sd in (-1, 1):
            A('satin', tube([rd.P[i] + rd.R[i] * sd * (rd.W[i] + .55) + (0, .28, 0) for i in idx], .62, 12), col, .8); A('fabric', sweep(rd, a, b, lambda hw: [(sd * hw - .1, -.18), (sd * hw - .1, .03), (sd * hw + .1, .03), (sd * hw + .1, -.18)][::1 if sd > 0 else -1]), edge, .2)
            e = rd.P[idx[-1]] + rd.R[idx[-1]] * sd * (rd.W[idx[-1]] + .55); A('glaze', lathe(soft([(0, 0), (1.1, .1), (1.3, .7), (1.1, 1.3), (0, 1.5)], 2), 16).at(0, 0, 0, rx=-PI / 2).at(e[0], e[1] + .28, e[2]), knob, .3)
    needles(a, b, idx, '#8fb7b0', '#8a6a1c', '#c9574b')
    for i in (a + 3, a + 27, b - 6): A('fabric', tube([rd.P[i] + rd.R[i] * d + (0, h, 0) for d, h in ((-rd.W[i] - 1.3, .3), (-rd.W[i] - .6, 1.02), (-rd.W[i] + .1, .1), (rd.W[i] - .1, .1), (rd.W[i] + .6, 1.02), (rd.W[i] + 1.3, .3))], .13, 5), '#b23a34', .3)
    zipper(L, rd, A, needles)
    for id, X, e in (('sticks', 48, ('#d9b27a', '#e9cd9c', '#8a5a3a')), ('rulers', -106, ('#e6c48e', '#dcb478', '#c98f55'))): sticks(L, rd, A, id, X, e)


def zipper(L, rd, A, needles):
    """An open-ended zip laid over the gap, its brass teeth down the middle and the slider run up to the far end."""
    a, b = span(L, 'zip'); idx = list(range(a - 1, b + 2, 3)); s0, s1 = idx[0] * rd.ds, idx[-1] * rd.ds; v = [rd.P[i] + rd.R[i] * sd * (rd.W[i] + .1) + (0, .01, 0) for i in idx for sd in (-1, 1)]; f = [(2 * k, 2 * k + 1, 2 * k + 3, 2 * k + 2) for k in range(len(idx) - 1)]
    A('fabric', Geo(v, f), '#2f6f86', 1.6); A('fabric', Geo(np.array(v) - (0, .16, 0), [x[::-1] for x in f]), '#24566a', .4); needles(a, b, idx, '#c98f55', '#24566a', '#d9a02f'); x = rd.P[a][0]
    for sd in (-1, 1): stitches(A, rd, s0 + .5, s1 - .5, sd * 1.7, .015, '#8fb7c4', 1.0, .7, .08); stitches(A, rd, s0 + .5, s1 - .5, sd * 4.3, .015, '#f3ead6', 1.25, .95, .1)
    for k, s in enumerate(np.arange(s0 + .6, s1 - 3, .9)): p = rd.at(s, 0, .0); A('metal', box(1.5, .14, .5, .05, 1).at(x + (.36 if k % 2 else -.36), p[1], p[2]), GOLD, .15)
    p = rd.at(s1 - 3, 0, 0); q = lambda g: g.at(x, p[1] + .02, p[2]); A('metal', q(slab([(-1.1, -1.5), (1.1, -1.5), (1.5, .4), (1.1, 1.5), (-1.1, 1.5), (-1.5, .4)], .34, .1).at(0, 0, 0, rx=-PI / 2).at(0, .17)), '#d9b45e', .4); A('metal', q(tube([(-.5, .42, .8), (-.7, .4, 3.2), (0, .38, 3.9), (.7, .4, 3.2), (.5, .42, .8)], .16, 5)), '#d9b45e', .3)


def sticks(L, rd, A, id, X, col):
    """Two wooden rulers side by side, two more on edge as walls."""
    a, b = span(L, id); z0, z1 = rd.P[a][2] - 1.4, rd.P[b][2] + 1.2; l, c = z1 - z0, (z0 + z1) / 2; hw = 4.8
    for sd, t in ((-1, col[0]), (1, col[1])):
        A('oak', box(hw + 1.3, .55, l, .08, 1).at(X + sd * (hw + 1.36) / 2, 8 - .56, c), t); A('oak', box(.5, 1.9, l - 3, .08, 1).at(X + sd * (hw + 1.1), 7.9, c), col[2])
        for k in range(int(l / 1.27) - 1): z = z0 + 1.2 + k * 1.27; e = 1.5 if k % 2 == 0 else .8; x = X + sd * .25; A('matte', rect(min(x, x + sd * e), max(x, x + sd * e), z - .05, z + .05, 8.003), '#33261b', .15)
        for k in range(int(l / 2.54) - 1): z = z0 + 1.2 + k * 2.54; x = X + sd * (hw + .84); A('matte', Geo([(x, 8.7 + (.5 if k % 2 else 0), z - .05), (x, 8.7 + (.5 if k % 2 else 0), z + .05), (x, 9.7, z + .05), (x, 9.7, z - .05)], [(0, 1, 2, 3) if sd < 0 else (3, 2, 1, 0)]), '#33261b', .1)
    A('matte', rect(X - .06, X + .06, z0, z1, 8.002), '#4a3423', .2)
    for z in (z0 + 4, z1 - 4): A('rubber', tube([(X + d, 7.9 + h, z) for d, h in ((-hw - 1.7, -.5), (-hw - 1.6, 1.9), (-hw - .6, 2.1), (-hw - .5, .3), (-hw - .1, .14), (hw + .1, .14), (hw + .5, .3), (hw + .6, 2.1), (hw + 1.6, 1.9), (hw + 1.7, -.5))], .16, 5), '#b5583f', .3)


def lace(L, rd, A, rng):
    """Cream runner with a scalloped crochet border and a ribbon threaded along each side."""
    a, b = span(L, 'lace'); s0, s1 = a * rd.ds - .8, b * rd.ds + .8; A('lace', strip(rd, s0, s1, -7.1, 7.1, -.02, 3), '#f3ead8')
    for sd in (-1, 1):
        A('satin', strip(rd, s0, s1, lambda s: sd * 5.75 - .38, lambda s: sd * 5.75 + .38, lambda s: .02 + .035 * max(0, math.sin(s * 1.9)), 1.1), '#6d93a8', .8)
        for k, s in enumerate(np.arange(s0 + 1.6, s1 - 1, 3.2)):
            n = 7; e = [rd.at(s + math.cos(t) * 1.62, sd * (7.05 + math.sin(t) * 1.7), -.03) for t in np.linspace(0, PI, n)]; A('lace', Geo([rd.at(s, sd * 7.05, -.02)] + e, [(0, i + 1, i + 2) if sd > 0 else (0, i + 2, i + 1) for i in range(n - 1)]), '#f3ead8', .5); A('fabric', tube([p + (0, .05, 0) for p in e], .14, 3), '#fbf5e6', .3)
            for t in (.55, 1.57, 2.6): c = rd.at(s + math.cos(t) * .95, sd * (7.05 + math.sin(t) * 1.0), -.012); A('matte', disc(.24, 5).at(*c), '#6b4429', .05)
            if k % 2 == 0: A('matte', disc(.3, 5).at(*rd.at(s, sd * 6.6, -.008)), '#6b4429', .05)
    for s in np.arange(s0 + 6, s1 - 5, 11): stitches(A, rd, s, s + 4.2, 0, .02, '#6d93a8', 1.1, .4, .16)


def pattern(L, rd, A, rng):
    """Tissue dress pattern under the window; its printed cutting lines are the road's edges."""
    v = [(-119, 10), (-119.4, 40), (-118, 66), (-96, 77), (-72, 77.2), (-72.6, 54), (-88, 49), (-93, 34), (-94, 10)]; A('tissue', Geo([(x, .06, z) for x, z in v], [tuple(range(len(v)))]), '#efdcb6'); a, b = span(L, 'pattern'); A('tissue', strip(rd, (a - 1.4) * rd.ds, (b + 1.4) * rd.ds, -6.7, 6.7, -.005), '#efdcb6'); ink = '#5b4a63'
    for sd in (-1, 1):
        A('matte', strip(rd, a * rd.ds, b * rd.ds, sd * 6.05 - .06, sd * 6.05 + .06, .012), ink, .3)
        for s in np.arange(a * rd.ds + .5, b * rd.ds - 2, 3): A('matte', strip(rd, s, s + 1.9, sd * 5.4 - .13, sd * 5.4 + .13, .012), ink, .3)
        for s in np.arange(a * rd.ds + 8, b * rd.ds - 6, 15): A('matte', Geo([rd.at(s + u, sd * w, .013) for u, w in ((-.8, 5.3), (0, 4.1), (.8, 5.3))], [(0, 1, 2) if sd > 0 else (2, 1, 0)]), ink, .3)
    for s in np.arange(a * rd.ds + 5, b * rd.ds - 4, 11): A('matte', strip(rd, s, s + 4, -.14, .14, .012), ink, .3); A('matte', Geo([rd.at(s + u, w, .012) for u, w in ((4, -.6), (5.3, 0), (4, .6))], [(0, 2, 1)]), ink, .2)
    for x, z in ((-117.4, 13), (-116.4, 63), (-95.4, 74.6), (-74, 74.6)): pin(A, (x, .2, z), (.8, .28, .4), 3, THREAD[int(x) % 5])


# ---------------------------------------------------------------- the machine
def machine(P):
    """Black cast body on a gilded bed: pillar behind the road, arm across it, head and needle on the far side."""
    X, Y, Z = (1, 0, 0), (0, 1, 0), (0, 0, 1); E = lambda g, w=1.6: P('enamel', g, BLACK, w); at = lambda g: g.at(9, 0, 0)
    for z0, z1 in ((6, 25.2), (38.8, 51.4)): E(box(27, .62, z1 - z0, .2, 2).at(8.9, 0, (z0 + z1) / 2)); P('gloss', frame(24.6, z1 - z0 - 2.4, [(0, 0), (.28, 0)]).at(0, 0, 0, rx=-PI / 2).at(8.9, .632, (z0 + z1) / 2), GOLD, .4)
    s = [((9, .5, 15), X, (0, 0, -1), 6.5, 6.3), ((9, 1.4, 15), X, (0, 0, -1), 6.1, 5.9), ((9, 3, 15), X, (0, 0, -1), 5, 5.2), ((9, 7, 15), X, (0, 0, -1), 4.3, 4.7), ((9, 13, 15), X, (0, 0, -1), 4.2, 4.9), ((9, 17, 15.2), X, (0, .22, -.97), 4.4, 5.8), ((9, 20.4, 16.6), X, (0, .62, -.78), 4.5, 6.1), ((9, 21.6, 19.4), X, (0, .92, -.38), 4.4, 5.2), ((9, 21.7, 23.6), X, Y, 4.0, 4.4), ((9, 21.7, 29), X, Y, 3.7, 4.0), ((9, 21.8, 34), X, Y, 3.7, 4.1), ((9, 21.6, 37), X, Y, 3.9, 4.8), ((9, 21.4, 40), X, Y, 3.9, 5.1), ((9, 21.4, 42.4), X, Y, 3.4, 4.6)]
    E(loft(s, 32), 2); E(loft([((9, 25.4, 38.6), X, Z, 3.4, 3.8), ((9, 22, 38.6), X, Z, 3.9, 4.0), ((9, 14, 38.6), X, Z, 3.6, 3.8), ((9, 12.4, 38.4), X, Z, 2.8, 3.1), ((9, 12, 38.4), X, Z, 2.2, 2.6)], 28), 1.4)
    # Gilding, face plate, tension dial, stitch lever, thread stand
    for sd in (-1, 1): P('art_machine', sheet(12.6, 3.9).at(0, 0, 0, ry=sd * PI / 2).at(9 + sd * 4.02, 19.8, 28.6), '#ffffff', 1.6); P('gloss', tube([(9 + sd * 4.36, 3.4, 12), (9 + sd * 4.36, 9, 11.6), (9 + sd * 4.5, 14, 12), (9 + sd * 4.6, 16.4, 14)], .1, 5), GOLD, .2); P('gloss', tube([(9 + sd * 4.36, 3.4, 18), (9 + sd * 4.36, 9, 18.4), (9 + sd * 4.5, 14, 18.6), (9 + sd * 4.6, 16.4, 17.4)], .1, 5), GOLD, .2)
    P('chrome', slab([(-2.6, 0), (2.6, 0), (3, 3), (3, 10), (2, 12.4), (0, 13), (-2, 12.4), (-3, 10), (-3, 3)], .4, .12).at(9, 12.6, 42.7), '#dcdad4', .7); [P('gloss', ring(r - .12, r, 24).at(0, 0, 0, rx=PI / 2).at(9, 19.6, 42.92), '#8f8a80', .1) for r in (1.1, 1.7, 2.3)]
    P('chrome', lathe([(1.9, 0), (1.9, .5), (1.3, .8), (1.3, 1.6), (.7, 1.9), (.7, 2.8), (0, 3)], 20).at(0, 0, 0, rz=-PI / 2).at(12.7, 16.2, 38.6), '#e2e0da', .4); P('chrome', tube([(11.6, 25.4, 39), (13.2, 27.6, 39), (12.6, 30, 39)], .22, 6), '#e2e0da', .2)
    P('chrome', cyl(.24, .24, 7, 8).at(9, 25.8, 25), '#e2e0da', .2); reel(P, lambda g: g.at(9, 26, 25), 1.9, 5, '#b23a34', w=.6); P('fabric', tube([(10.7, 29, 25), (11, 28.4, 32), (12.6, 30, 39), (12.9, 22, 40), (13.4, 17, 38.6), (10.6, 13, 37.4), (9.5, 11.6, 36.4)], .07, 4), '#b23a34', .2)
    P('chrome', cyl(.5, .5, 3.4, 12).at(9, 8.8, 38.4), '#d2d0ca', .3); P('chrome', box(1.3, .7, 1.3, .2, 1).at(9, 8.6, 38.4), '#d2d0ca', .2)
    # Handwheel
    w = lambda g: g.at(0, 0, 0, rx=PI / 2).at(9, 17.6, 5.4); P('chrome', w(lathe(soft([(5.7, -.8), (6.5, -.6), (6.8, 0), (6.5, .6), (5.7, .8)], 2) + [(5.4, .4), (5.4, -.4), (5.7, -.8)], 36)), '#dcdad4', .7); E(w(lathe([(0, -1.4), (2.4, -1.4), (2.6, 1.6), (2, 2.4), (0, 2.6)], 24)), .4); [E(w(box(.9, .7, 4, .2, 1).at(0, -.35, 3.6).at(0, 0, 0, ry=k * 2 * PI / 5)), .2) for k in range(5)]; E(w(cyl(2.6, 2.6, 5, 20).at(0, 1)), .2)


# ---------------------------------------------------------------- things on the table and the dresser
def on_table(L, rd, rng):
    P = lambda m, g, t='#ffffff', w=1.0: geo.add('props', m, g, t, w); at = lambda x, z, y=0, **k: (lambda g: g.at(0, 0, 0, **k).at(x, y, z)); machine(P)
    # Buttons across the road, spilled from the tin
    p = next(q for q in L['patches'] if q['kind'] == 'crumbs'); placed = []; cols = ['#f3ead6', '#b23a34', '#2f6f86', '#d9a02f', '#5d7f4e', '#3a2a22', '#c97f95', '#e8dcc0', '#7a4a2a', '#4a5488']
    for _ in range(1500):
        t, q, r = rng.uniform(0, 2 * PI), math.sqrt(rng.random()) * 1.02, rng.choice([.55, .7, .9, 1.15]); s, d = p['s'] + math.sin(t) * p['len'] / 2 * q, p['d'] + math.cos(t) * p['w'] * q
        if abs(d) > 5 or len(placed) > 66 or any((s - a) ** 2 + (d - b) ** 2 < (r + c + .12) ** 2 for a, b, c in placed): continue
        placed.append((s, d, r)); i = int(s) % rd.n; button(P, lambda g: basis(g.at(0, 0, 0, ry=t * 5), rd.at(s, d, .02), rd.R[i], rd.U[i], -rd.T[i]), r, cols[len(placed) % 10], 2 if len(placed) % 3 == 0 else 4)
    q = at(82, 47); P('tin', q(lathe([(0, 0), (6.2, 0), (6.4, .3), (6.4, 4.8), (6.5, 5), (6.2, 5), (6.1, 3.6), (0, 3.2)], 40)), '#c9b98f'); P('art_tin', q(sheet(6.45 * 2 * PI, 3.6, 40, 1, lambda x, y, z: (6.46 * math.sin(x / 6.45), y, 6.46 * math.cos(x / 6.45))).at(0, .7)), '#ffffff', 1.2)
    for i in range(18): t, r = i * 2.4, math.sqrt(i / 18) * 5.2; button(P, lambda g: q(g.at(0, 0, 0, rx=rng.uniform(-.35, .35), rz=rng.uniform(-.35, .35), ry=t).at(math.cos(t) * r, 3.5 + rng.uniform(0, .9), math.sin(t) * r)), rng.choice([.8, 1, 1.2]), cols[i % 10], 4)
    for x, z in ((73.6, 44.6), (71.8, 47.6), (74.6, 50.4), (62, 45.6), (62.4, 48.6)): button(P, at(x, z, ry=x), .9, cols[int(x) % 10])
    # Reels along the way
    for x, z, h, c, r in ((67, 47, 7, 0, 2.6), (57, 47, 7, 2, 2.6), (38, 47, 7, 1, 2.6), (-44, 48, 7, 4, 2.6), (-91, 31, 7, 6, 2.8), (-92, 3, 7, 3, 2.8)): reel(P, at(x, z), r, h, THREAD[c])
    # Pin cushion: red tomato with felt leaves and a crowd of pins
    q = at(-54, 14.4); b = lathe(soft([(0, .3), (4, .1), (8, 1.6), (9.4, 4.8), (8.4, 8), (5, 9.7), (1.6, 9.5), (0, 9)], 2), 48); a = np.arctan2(b.v[:, 2], b.v[:, 0]); r = np.hypot(b.v[:, 0], b.v[:, 2]); b.v[:, [0, 2]] *= (1 - .06 * np.abs(np.cos(a * 4)) ** 5)[:, None]; b.v[:, 1] -= .5 * np.abs(np.cos(a * 4)) ** 5 * np.clip(r / 5, 0, 1) * (b.v[:, 1] > 5); P('fabric', q(b), '#b8372d', 1.3)
    for k in range(8): t = k * PI / 4; P('fabric', q(tube([(math.cos(t) * r, y, math.sin(t) * r) for r, y in soft([(1, 9.3), (4.8, 9.3), (7.9, 7.6), (8.85, 4.8), (7.6, 1.7), (4, .2)], 2)], .13, 5)), '#8a2520', .3)
    for k in range(5): P('felt', q(leaf(5.2, 2.9, .6, .12).at(0, 0, 0, rx=1.3).at(0, 9.6, 0, ry=k * 1.2566)), '#5b7a45', .5)
    for k in range(15): t, e = k * 2.4, .35 + .05 * (k % 9); d = np.array([math.cos(t) * math.sin(e * 1.6), math.cos(e * 1.6), math.sin(t) * math.sin(e * 1.6)]); o = np.array([d[0] * 7.6, 4.6 + d[1] * 4.4, d[2] * 7.6]); w_ = [q(Geo([o, o + d], [])).v]; pin(P, w_[0][0], w_[0][1] - w_[0][0], 3.4 + (k % 3) * .7, THREAD[k % 8], .5)
    # Thimbles stacked, tailor's chalk, tape in its case, wool on a cone
    th = [(2.7, 0), (2.8, .3), (2.55, .55), (2.45, 2.6), (2.1, 4), (1.2, 4.7), (0, 4.8)]; q = at(-104, 72)
    for k, (y, c) in enumerate(((0, '#e0ded8'), (2.1, GOLD), (4.2, '#e0ded8'))): g = lathe(soft(th, 2), 22); P('metal', q(g.at(k * .12, y, 0, s=1.18 - k * .06)), c); [P('matte', q(lathe([(.13, 0), (0, .02)], 5).at(0, 0, 0, rz=-PI / 2 + .1).at(2.93 - k * .14, y + 1.6 + j * .55, 0).at(0, 0, 0, ry=i * .52 + j * .26)), '#77736a', .05) for i in range(12) for j in range(2)] if k == 2 else None
    P('matte', slab([(-2.3, 0), (2.3, 0), (1.5, 4.8), (-1.5, 4.8)], .9, .2).at(25.4, 0, 47.2, ry=.3), '#7fa9bd'); P('matte', slab([(-2, 0), (2, 0), (1.3, 4), (-1.3, 4)], .9, .2).at(0, 0, 0, rx=-PI / 2 + .12).at(28.4, .5, 49.4, ry=.9), '#e6a6a0')
    q = at(-30, 48, ry=.5); P('chrome', q(lathe([(0, 0), (3.3, 0), (3.5, .3), (3.5, 1.9), (3.3, 2.2), (0, 2.2)], 32).at(0, 0, 0, rx=PI / 2).at(0, 3.5, -1.1)), '#d8c9a0'); P('art_tin', q(slab([(math.cos(t) * 2.7, math.sin(t) * 2.7) for t in np.arange(0, 6.28, .35)], .06, 0).at(0, 3.5, 1.14)), '#ffffff', .4); P('card', q(tube([(3.2, 1, 0), (5, .3, .4), (7.6, .12, 1.4)], [.5, .5, .4], 4)), '#e6b93a', .4)
    q = at(-62, 47); P('card', q(lathe([(0, 0), (1.9, 0), (1, 9), (0, 9)], 20)), '#d9c9a6'); g = lathe([(1.8, .5), (3.2, .8)] + [(3.3 - .22 * k + (.12 if k % 2 else 0), 1 + k * .55) for k in range(12)] + [(1.1, 7.8)], 28); P('silk', q(g), '#7a6a94')
    # Mug of pencils, wool with needles, tea, rolled cloth, small wool
    q = at(119, 71); P('glaze', q(lathe([(0, 0), (4.2, 0), (4.7, .5), (4.8, 10.4), (4.6, 10.7), (4.4, 10.4), (4.2, 1), (0, .8)], 32)), '#e9e2d2'); P('glaze', q(lathe([(4.84, 8.6), (4.86, 9.4)], 32)), '#4f7f8f', .4); P('glaze', q(tube(soft([(4.6, 9, 0), (7, 8.6, 0), (7.6, 5.6, 0), (6.4, 2.8, 0), (4.6, 2.4, 0)], 2), .6, 8)), '#e9e2d2', .5)
    for k, c in enumerate(('#c9574b', '#d9a02f', '#4f7f8f', '#5d7f4e', '#3c4672')): t = k * 1.26; q2 = lambda g: q(g.at(0, 0, 0, rz=-.18).at(0, 1, 0, ry=t)); P('satin', q2(cyl(.42, .42, 14 + k % 3, 6, .02)), c, .4); P('oak', q2(lathe([(.42, 0), (.1, 1.3), (0, 1.4)], 6).at(0, 14 + k % 3)), '#e8cda0', .1)
    def wool(x, z, r, c, needles):
        q = at(x, z); P('yarn', q(ball(r * .97, 26, 16).at(0, .2)), c, .8)
        for k in range(18): u = rng.normal(0, 1, 3); u /= np.linalg.norm(u); w = np.cross(u, rng.normal(0, 1, 3)); w /= np.linalg.norm(w); n = np.cross(u, w); o = rng.uniform(-.55, .55); P('yarn', q(tube([(np.array([0, r, 0]) + (w * math.cos(t) + n * math.sin(t)) * r * math.sqrt(1 - o * o) * .985 + u * o * r * .985) for t in np.linspace(0, 2 * PI, 17)[:-1]], r * .05, 3, True)), lin(c) * rng.uniform(.8, 1.15) * np.ones((48, 1)), .25)
        for a, b in (((-6, r * 1.9, 4), (7, 2.4, -8)), ((5, r * 2, 5), (-8, 3, -6))) if needles else (): P('satin', q(tube([a, b], .32, 8)), '#c98f55', .3); P('glaze', q(ball(.75, 12, 8).at(a[0], a[1] - .7, a[2])), '#c9574b', .2)
    wool(116, 22, 6.6, '#96cdcf', True); wool(58, 15, 4.8, '#fff0d6', False); P('wool', tube([(54, .3, 17.6), (50, .3, 20.6), (46, .3, 19), (42.6, .3, 21.4), (40, .3, 18.4)], .3, 5), '#efe0c4', .3)
    q = at(114, 2); P('glaze', q(lathe([(0, .1), (3, .1), (6.2, 1), (6.3, 1.3), (3, .6), (0, .5)], 36)), '#f0e9da'); P('glaze', q(lathe(soft([(0, .7), (2, .7), (2.4, 1.4), (4, 3.4), (4.7, 6), (4.9, 8)], 2) + [(4.6, 8), (4.1, 5), (3.9, 4.6)], 36)), '#f0e9da'); P('glaze', q(lathe([(4.45, 6.8), (0, 6.85)], 28)), '#7a3d18', .5); P('glaze', q(lathe([(4.88, 7), (4.95, 7.5)], 36)), GOLD, .2); P('glaze', q(tube(soft([(4.6, 6.8, 0), (6.6, 7, 0), (7, 5, 0), (5.6, 3.4, 0), (4, 3.6, 0)], 2), .4, 8)), '#f0e9da', .4); [P('glaze', q(ring(0, .42, 7).at(0, 0, 0, rz=-PI / 2 + .34).at(4.62, 4.8 + b, a).at(0, 0, 0, ry=k * 1.05)), '#c0637a', .1) for k in range(6) for a, b in ((-.35, 0), (.35, 0), (0, .4), (0, -.4))]
    for k, (x, z, c) in enumerate(((30.2, 13, '#c97f95'), (34, 12.4, '#e2cf9e'), (32.4, 16, '#6f9189'))):
        sp = [(2.05 * (1 - .085 * t) * math.cos(t), 0, 2.05 * (1 - .085 * t) * math.sin(t)) for t in np.arange(0, 9, .45)]; P('fabric', lathe([(0, 0), (2, 0), (2.1, .2), (2.1, 7.8), (1.95, 8), (0, 7.8)], 24).at(x, 0, z), c); P('fabric', tube([(x + a, 7.95, z + b) for a, _, b in sp], .09, 4), '#f3ead6', .2); P('satin', lathe([(2.13, 3.4), (2.16, 3.6), (2.16, 4.4), (2.13, 4.6)], 24).at(x, 0, z), '#f3ead6', .3)
    # Oil can beside its drip, scissors, folded cloth, lamp
    q = at(-24, 15); P('tin', q(lathe([(0, 0), (3.2, 0), (3.4, .3), (3.4, 2.6), (3, 3.4), (1, 4.2), (.8, 4.8), (.5, 7), (.2, 11), (0, 11)], 28)), '#b9543f'); P('metal', q(lathe([(3.44, 1), (3.5, 1.2), (3.44, 1.4)], 28)), GOLD, .2)
    p = next(k for k in L['patches'] if k['kind'] == 'butter'); ph = rng.uniform(0, 6, 3); R_ = lambda k, h: [(math.cos(t) * p['w'] * k * (1 + .1 * math.sin(3 * t + ph[0]) + .07 * math.sin(5 * t + ph[1])), math.sin(t) * p['len'] / 2 * k * (1 + .1 * math.sin(2 * t + ph[2]) + .07 * math.sin(5 * t + ph[1])), h) for t in np.linspace(0, 2 * PI, 41)[:-1]]; P('glaze', decal(rd, p['s'], p['d'], [[(0, 0, .09)], R_(.5, .09), R_(.86, .08), R_(.96, .045), R_(1, 0)], .02), '#b06f12'); P('felt', decal(rd, p['s'], p['d'], [[(0, 0, 0)], R_(1.13, 0)], .016), '#7a4530', .4)
    sc = lambda g: g.at(-34, .5, -26, ry=.42)
    for sd in (-1, 1): h = .1 + (.35 if sd > 0 else -.25); P('chrome', sc(slab([(0, -.9), (6, -1), (15.4, -.1), (15.6, .15), (6, .8), (0, 1)], .32, .08).at(0, 0, 0, rx=-PI / 2).at(0, h, 0, ry=sd * .16)), '#dcdcd8', .7); lp = soft([(-1, 0, 0), (-5, 0, sd * .9), (-8.4, 0, sd * 3.6), (-12.6, 0, sd * 3.9), (-14, 0, sd * 1.7), (-11.4, 0, sd * .2), (-7.6, 0, sd * .9), (-5, 0, sd * .9)], 3); P('enamel', sc(tube(lp, .62, 8).at(0, h, 0, ry=sd * .16)), BLACK, .6)
    P('chrome', sc(lathe([(.9, 0), (.8, .3), (0, .4)], 14).at(0, .5, 0)), GOLD, .2)
    for x, z, cs, r in ((-88, -30, ['#6f9189', '#e2cf9e', '#c97f95', '#efe6d4'], .1), (-66, -26, ['#c9574b', '#efe6d4', '#5d6796', '#d9a944'], -.14)):
        y = 0
        for k, c in enumerate(cs):
            h = 2.7; q = at(x, z, y, ry=r + rng.uniform(-.08, .08)); P('fabric', q(box(11.6, h, 9.6, 1.2, 3)), c, .8); P('fabric', q(tube([(-5.5, h * .5, 4.86), (5.5, h * .5, 4.86)], .1, 4)), '#5a4438', .1)
            for i in range(9) if k % 2 == 0 else (): P('fabric', q(quad(.4, h - .8).at(-4.8 + i * 1.2, .4, 4.87)), '#f3ead6', .1)
            y += h - .03
    q = at(112, -30); P('glaze', q(lathe(soft([(0, 0), (5.4, 0), (5.6, .6), (3, 1.6), (2, 3), (3.6, 6), (4, 8.6), (2.4, 12), (1, 14), (.9, 17)], 2), 32)), '#5f8f92'); P('metal', q(cyl(.5, .5, 8, 10).at(0, 16)), GOLD, .3); sh = lathe([(11, 20), (6.4, 34)], 40); P('linen', q(sh), '#f3dcb0', .8); P('glow', q(ball(2, 14, 10).at(0, 23)), '#ffffff', .2)
    for r, y in ((11, 20), (6.4, 34)): P('fabric', q(tube([(math.cos(t) * r, y, math.sin(t) * r) for t in np.linspace(0, 2 * PI, 37)[:-1]], .3, 5, True)), '#c9574b', .3)


def on_dresser(L, rd, rng):
    P = lambda m, g, t='#ffffff', w=1.0: geo.add('props', m, g, t, w); at = lambda x, z, **k: (lambda g: g.at(0, 0, 0, **k).at(x, DY, z))
    # Old wireless
    q = at(15.5, -106.6); P('walnut', q(box(26.6, 17, 12.6, 2.2, 4).at(0, .8)), '#d09a68', 1.4); P('rubber', q(box(24, .9, 10.6, .2, 1)), '#241a14', .2); P('satin', q(frame(14.4, 12.4, [(0, 0), (0, .5), (.7, .6), (.9, 0)]).at(-4.8, 9.4, 6.3)), '#e9d9b4', .5); P('fabric', q(quad(12.8, 10.8).at(-4.8, 4, 6.42)), '#a8844f'); [P('walnut', q(box(.7, 10.8, .6, .2, 1).at(-9 + k * 2.8, 4, 6.5)), '#d09a68', .3) for k in range(4)]
    P('art_dial', q(sheet(7, 5.2).at(7.4, 9.6, 6.46)), '#ffffff', 1.5); P('satin', q(frame(7.8, 6, [(0, 0), (0, .35), (.4, .35)]).at(7.4, 12.2, 6.3)), '#e9d9b4', .3); [P('gloss', q(lathe([(1.6, 0), (1.5, 1.2), (1.2, 1.5), (0, 1.5)], 20).at(0, 0, 0, rx=PI / 2).at(x, 5.6, 6.3)), '#e9dcc0', .4) for x in (5.4, 9.6)]
    # Dried flowers, candlestick, clock, photographs, lavender in a pot, tea caddy
    q = at(62, -107); P('glaze', q(lathe(soft([(0, 0), (3, 0), (4.6, 2.6), (5, 5.4), (3.6, 8.6), (2.2, 10.4), (2.8, 11.6)], 3) + [(2.5, 11.4), (2, 10)], 34)), '#e8e0cf'); P('glaze', q(lathe([(4.9, 4), (5.07, 5), (4.95, 6)], 34)), '#5d7fa3', .3)
    for i in range(15):
        a, r = i * 2.4, 1.2 + (i % 5) * 1.3; h = 21 - (i % 5) * 1.3 + rng.uniform(-1, 1); e = (math.cos(a) * r, h, math.sin(a) * r * .8); P('matte', q(tube([(0, 10, 0), (e[0] * .4, 15, e[2] * .4), e], .11, 4)), '#8a7a4a', .15); c = ['#c97f6a', '#e6cf9c', '#a4557a'][i % 3]; [P('matte', q(petal(1.9, 1.3).at(0, 0, 0, rx=.9).at(e[0], h, e[2], ry=k * 1.05 + i)), c, .15) for k in range(6)]; P('matte', q(ball(.5, 7, 5).at(e[0], h - .2, e[2])), '#7a4a22', .1)
    P('metal', lathe(soft([(0, 0), (2.9, 0), (2.8, .7), (.9, 1.6), (.7, 3), (1.2, 4), (.6, 5.4), (1.1, 7)], 2) + [(1.6, 7.2), (1.6, 7.6), (0, 7.6)], 24).at(36, DY, -110), GOLD); P('satin', lathe([(.9, 7.6), (.88, 15), (.6, 15.6), (0, 15.3)], 16).at(36, DY, -110), '#f4ead0'); P('matte', rod((36, DY + 15.2, -110), (36.1, DY + 16.2, -110), .08, 4), '#22201d', .1)
    q = at(-72, -108, ry=.25); P('glaze', q(lathe([(0, 0), (4.1, 0), (4.4, .5), (4.4, 2.8), (4.1, 3.2), (3.7, 2.8)], 36).at(0, 0, 0, rx=PI / 2).at(0, 5, -1)), '#5f8f92'); P('satin', q(lathe([(3.8, 0), (0, 0)], 30).at(0, 0, 0, rx=PI / 2).at(0, 5, 1.85)), '#f6efdd', .5); [P('matte', q(quad(w, l).at(0, 0, 0, rz=r).at(0, 5, 1.95)), '#22201d', .1) for w, l, r in ((.4, 2, 1.0), (.3, 3.1, -1.2))]; [P('matte', q(quad(.2, .5).at(0, 3).at(0, 0, 0, rz=k * PI / 6).at(0, 5, 1.92)), '#22201d', .05) for k in range(12)]
    for s in (-1, 1): P('chrome', q(lathe([(1.7, 0), (1.5, .8), (.6, 1.3), (0, 1.4)], 16).at(0, 0, 0, rz=-s * .5).at(s * 2.2, 8.9, .4)), GOLD, .3); P('metal', q(rod((s * 2.2, 1.4, .4), (s * 3, 0, .8), .3, 6)), GOLD, .1)
    for x, z, w, h, r, c, art in ((-44, -109.4, 15, 20, .08, GOLD, 'art_photo'), (-14, -108, 11, 9, -.12, '#6b4429', 'art_photo2')): q = lambda g: g.at(0, 0, 0, rx=-.14).at(x, DY + .2, z, ry=0).at(); P('metal' if c == GOLD else 'walnut', q(frame(w, h, [(0, -.6), (0, .3), (.5, .8), (1.2, .7), (1.6, .2)]).at(0, h / 2)), c, .7); P('satin', q(quad(w - 2.4, h - 2.4).at(0, 1.2, .1)), '#f1e7d3', .3); P(art, q(sheet(w - 5, h - 5).at(0, 2.5, .16)), '#ffffff', 1.6); P('matte', q(slab([(-1.6, 0), (1.6, 0), (.8, h * .7), (-.8, h * .7)], .3, 0).at(0, 0, 0, rx=-.34).at(0, 0, -3.2)), '#4a3322', .2)
    q = at(-104, -106); P('peel', q(lathe([(0, 0), (4.4, 0), (5.4, 7), (6, 7), (6.1, 9), (5.5, 9), (5.2, 8), (0, 7.8)], 30)), '#b9653f')
    for i in range(30): a, r, h = i * 2.4, rng.uniform(.5, 6), rng.uniform(15, 25); e = (math.cos(a) * r, h, math.sin(a) * r); P('satin', q(tube([(e[0] * .4, 7.8, e[2] * .4), e], .1, 3)), '#6f8a5a', .1); g = lathe([(.2, 0), (.62, .8), (.55, 2.6), (0, 3.6)], 5); P('matte', q(g.at(*e)), ['#8d7bb5', '#7a68a8', '#a493c6'][i % 3], .15)
    q = at(106, -104, ry=-.2); P('tin', q(box(9, 9.6, 7, .7, 2)), '#a5453a'); P('art_tin', q(sheet(7.4, 6.6).at(0, 1.4, 3.56)), '#ffffff', 1); P('tin', q(lathe([(2.6, 9.6), (2.6, 11.2), (2.3, 11.6), (0, 11.7)], 24)), '#c9a05a', .4)
    # Front edge: honey pot with a dipper, cup of tea, a reel, scent bottle
    q = at(-61, -83.6); P('glaze', q(lathe(soft([(0, 0), (2.4, 0), (3.2, 1.4), (3.4, 3), (3, 5), (2.5, 5.8)], 2) + [(2.2, 5.7), (2.4, 4.6), (0, 4.4)], 30)), '#d9a02f'); [P('glaze', q(lathe([(3.25 + .12, y), (3.42 + .06, y + .15), (3.25 + .12, y + .3)], 30)), '#b07a1c', .1) for y in (1.8, 3.2)]; P('oak', q(tube([(0, 4.6, 0), (2.6, 9.4, -1.6)], .28, 7)), '#d9b07c', .2); P('oak', q(ball(.8, 12, 8).at(2.6, 8.8, -1.6)), '#d9b07c', .1); P('glaze', q(lathe([(2.3, 4.5), (0, 4.62)], 24)), '#b8690c', .2)
    q = at(-40, -78, ry=2.2); P('glaze', q(lathe([(0, .1), (2, .1), (3.6, .7), (3.6, .9), (2, .5), (0, .4)], 30)), '#cfdcd6'); P('glaze', q(lathe(soft([(0, .5), (1.4, .5), (2.4, 2.2), (3, 4.6), (3.1, 6.6)], 2) + [(2.85, 6.6), (2.6, 4.4)], 30)), '#cfdcd6'); P('glaze', q(lathe([(2.75, 5.6), (0, 5.62)], 24)), '#7a3d18', .3); P('glaze', q(tube(soft([(2.9, 5.6, 0), (4.4, 5.6, 0), (4.4, 3.6, 0), (2.7, 2.8, 0)], 2), .3, 7)), '#cfdcd6', .2)
    reel(P, at(28, -79), 2.8, 7, THREAD[0]); reel(P, at(-74, -78.6), 2.8, 7, THREAD[5])


# ---------------------------------------------------------------- the room
def shell(L, rng):
    R = lambda m, g, t='#ffffff', w=.8: geo.add('room', m, g, t, w); S = {'n': (0, 0, NZ, 0), 's': (0, 0, SZ, PI), 'w': (WX, 0, 0, PI / 2), 'e': (EX, 0, 0, -PI / 2)}; DADO = -2
    def on(sd, g, u=0, y=0, out=0, **k): x, _, z, r = S[sd]; return g.at(u, y, out, **k).at(x, 0, z, ry=r)
    fl = rect(WX, EX, NZ, SZ, FLOOR); fl.mapped(0); R('floor', fl, '#d9b48c', 1); R('plaster', quad(EX - WX, SZ - NZ).at(0, 0, 0, rx=PI / 2).at((EX + WX) / 2, CEIL, NZ), '#f7f0e4', .3)
    def paper(sd, u0, u1, y0, y1):
        """Regency stripe with a thin gold line at every change."""
        k = math.ceil(u0 / 9)
        u = u0
        while u < u1 - .01:
            n = min(u1, (math.floor(u / 9 + 1e-6) + 1) * 9); odd = int(math.floor(u / 9 + 1e-6)) % 2; R('plaster', on(sd, quad(n - u, y1 - y0), (u + n) / 2, y0), ROSE if odd else STRIPE, .5)
            if odd and n - u > 3: R('plaster', on(sd, quad(.5, y1 - y0), u + 1.2, y0, .05), '#f6ece0', .1); R('plaster', on(sd, quad(.5, y1 - y0), n - 1.2, y0, .05), '#f6ece0', .1)
            u = n
    span_ = {'n': (WX, EX), 's': (-EX, -WX), 'e': (NZ, SZ), 'w': (-SZ, -NZ)}; wins = sorted((-w['z1'], -w['z0'], w['y0'], w['y1']) for w in L['windows'])
    for sd in 'nse': paper(sd, *span_[sd], DADO, CEIL)
    ed = [-SZ] + [e for w in wins for e in w[:2]] + [-NZ]; [paper('w', a, b, DADO, CEIL) for a, b in zip(ed[::2], ed[1::2])]; [paper('w', a, b, y1, CEIL) for a, b, y0, y1 in wins]; [paper('w', a, b, DADO, y0) for a, b, y0, y1 in wins if y0 > DADO]
    for sd, (a, b) in span_.items():
        c, w = (a + b) / 2, b - a; R('satin', on(sd, quad(w, DADO - FLOOR), c, FLOOR), CREAM, .6); R('satin', on(sd, run(w, [(0, -3), (1, -2.6), (1.4, -1), (2.6, 0), (2.6, 1), (0, 1.4)]), c, DADO), CREAM, .5); R('satin', on(sd, run(w, [(1.8, 0), (1.8, 13), (1, 15), (0, 15.4)]), c, FLOOR), CREAM, .5); R('satin', on(sd, run(w, [(0, -9), (1.2, -8.6), (2, -6), (5, -2.4), (6.4, 0)]), c, CEIL), '#f7f0e4', .4)
        for i in range(n := round(w / 46)): R('satin', on(sd, frame(w / n - 9, 46, [(0, 0), (.3, .9), (1.4, 1.1), (2, .4), (2.8, 0)]), a + (i + .5) * w / n, -36), CREAM, .5)
    # Windows, lace half-curtains and heavy drapes tied back
    for a, b, y0, y1 in wins:
        u, w, h, m = (a + b) / 2, b - a, y1 - y0, (y0 + y1) / 2; W = lambda mt, g, t=CREAM, k=.8: R(mt, on('w', g, u), t, k)
        W('satin', frame(w, h, [(0, 0), (0, -13)]).at(0, m)); W('satin', frame(w + 14, h + 14, [(0, 0), (0, 1.8), (.7, 2.4), (5.6, 2.4), (7, 1.2), (7, 0)]).at(0, m)); W('satin', frame(w, h, [(0, 0), (0, 3), (4, 3), (4.6, 2.2), (4.6, 0)]).at(0, m, -10.4)); W('satin', box(w - 6, 4.6, 3.2, .4, 1).at(0, m - 2, -10)); W('satin', box(2.2, h - 8, 2.2, .3, 1).at(0, y0 + 4, -9.6)); [W('satin', box(w - 8, 2, 2, .3, 1).at(0, y0 + h * k - 1, -9.6)) for k in (.25, .75)]; W('satin', box(w + 16, 2.2, 10, .5, 1).at(0, y0 - 2.2, 3))
        for sd in (-1, 1):
            def drape(x, y, z, sd=sd): t = y / 180; tie = 1 - .5 * math.exp(-((t - .42) / .2) ** 2); f = x / 26; return (sd * (w / 2 + 12 - 13 + (f + .5) * 26 * tie - (1 - tie) * -2), y, 5 + 2.2 * math.sin(f * 26 + math.sin(t * 5) * .4) * tie)
            g = sheet(26, 180, 22, 9, drape); g.uv = g.uv * (40, 180); g = g if sd > 0 else flip(g); W('fabric', join(g, flip(g)).at(0, FLOOR + 6), '#7d9384', .7); W('satin', tube([(sd * (w / 2 + 12 - 12), 0, 2), (sd * (w / 2 - 2), 0, 9), (sd * (w / 2 + 13), 1, 8.6), (sd * (w / 2 + 14), 3, 1)], 1.1, 7).at(0, FLOOR + 81), GOLD, .3)
        W('linen', sheet(w, 13, 32, 2, lambda x, y, z: (x, y - (1.6 * abs(math.sin(x * .34)) if y < 1 else 0), math.sin(x * .7) * .9 * (1.2 - y / 13))).at(0, y1 - 12, -4), '#f7efde', .6); W('metal', rod((-w / 2 - 28, y1 + 9, 5), (w / 2 + 28, y1 + 9, 5), 1.1, 10), GOLD, .3); [W('metal', ball(2.2, 14, 10).at(s * (w / 2 + 29), y1 + 6.8, 5), GOLD, .2) for s in (-1, 1)]
    R('sky', on('w', sheet(760, 430), 0, -170, -60), '#ffffff', .1)
    # Geraniums on the sill between the windows' light
    for u, c in ((-64, '#c9402f'), (42, '#d0668a')):
        q = lambda g: on('w', g, u, 2, 2.4, s=.8); R('peel', q(lathe([(0, 0), (4, 0), (5.2, 7.4), (5.8, 7.4), (5.8, 9.4), (5.2, 9.4), (0, 8.4)], 24)), '#b9653f')
        for i in range(14): a = i * 2.4; r = 2 + (i % 5); R('satin', q(lathe([(2.4, .5), (1.4, .1), (0, 0)], 9).at(0, 0, 0, rx=.35).at(math.cos(a) * r, 10 + (i % 4) * 1.6, math.sin(a) * r, ry=a)), ['#55823f', '#6a9850', '#44702f'][i % 3], .2)
        for i in range(4): a = i * 1.7; [R('satin', q(ball(1.2, 5, 3).at(math.cos(a) * 3 + math.cos(k * 1.05) * 1.2, 18 + i % 2 * 2 + (k % 2) * .6, math.sin(a) * 3 + math.sin(k * 1.05) * 1.2)), c, .15) for k in range(6)]; R('matte', q(rod((math.cos(a) * 2, 9, math.sin(a) * 2), (math.cos(a) * 3, 18.6, math.sin(a) * 3), .2, 5)), '#5b7a45', .1)
    # Wall clock with an open pendulum case (the pendulum itself is a mover at 150, 62, -150)
    K = lambda m, g, t='#ffffff', w=.8: R(m, g.at(150, 0, NZ), t, w); K('walnut', quad(27, 54).at(0, 24, .6), '#7a5238'); [K('walnut', box(2.4, 56, 11, .5, 1).at(s * 14, 23, 5.6), '#b07a52') for s in (-1, 1)]; K('walnut', box(32, 4, 12, 1, 2).at(0, 20, 6), '#b07a52'); K('walnut', box(33, 31, 12, .8, 2).at(0, 76, 6), '#b07a52'); K('walnut', slab([(-19, 0), (19, 0), (18, 3), (9, 6), (4, 11), (0, 12.4), (-4, 11), (-9, 6), (-18, 3)], 12, .6).at(0, 107, 6.4), '#b07a52'); K('walnut', lathe([(0, 0), (9, 0), (6, -5), (2, -7), (0, -9)][::-1], 20).at(0, 20.4, 6), '#8a5a3a', .4)
    K('metal', lathe([(13, 0), (13.6, .8), (12.6, 1.4), (12.2, .4)], 44).at(0, 0, 0, rx=PI / 2).at(0, 91.6, 12), GOLD, .5); K('satin', lathe([(12.4, .5), (0, .5)], 40).at(0, 0, 0, rx=PI / 2).at(0, 91.6, 12), '#f6eedb', .8); [K('matte', quad(.7, 2.4).at(0, 8.6).at(0, 0, 0, rz=k * PI / 6).at(0, 91.6, 12.6), '#22201d', .1) for k in range(12)]; [K('matte', slab([(-.5, 0), (.5, 0), (.9, l * .6), (0, l), (-.9, l * .6)], .1, 0).at(0, 0, 0, rz=r).at(0, 91.6, 12.9), '#22201d', .1) for l, r in ((7, 1.9), (10, -.7))]
    # Embroidery hoops and a sampler over the dresser
    N = lambda m, g, u=0, y=0, out=0, t='#ffffff', w=.7, **k: R(m, on('n', g, u, y, out, **k), t, w); hx = [(-108, 74, 15, '#f3ead6', '#c9574b'), (-74, 96, 11, '#cfdcd6', '#d9a02f'), (-70, 60, 13, '#efdcd2', '#4f7f8f'), (62, 82, 14, '#f3ead6', '#a4557a'), (92, 58, 11, '#dfe3cf', '#c9574b')]
    for u, y, r, c, f in hx:
        N('lace', lathe([(r, 0), (0, 0)], 28), u, y, 1.4, c, 1, rx=PI / 2); N('oak', lathe([(r + .9, 0), (r + .9, 2), (r - .2, 2), (r - .2, 0)], 28), u, y, .4, '#e2c08c', .5, rx=PI / 2); N('metal', box(1.4, 2.6, 1.4, .3, 1), u, y + r + .6, 1, GOLD, .1)
        for k in range(5):
            a = k * 1.2566 + r; d = r * .48; e = (math.cos(a) * d, math.sin(a) * d); N('fabric', tube([(0, -r * .2, 0), (e[0] * .3, e[1] * .5, .1), (e[0], e[1], 0)], .22, 4), u, y, 1.6, '#5d7f4e', .2); bloom(lambda m, g, c, w: N(m, g, u, y, 1.7, c, w), lambda g: g.at(0, 0, 0, rx=PI / 2).at(e[0], e[1], 0), r * .24, f)
    N('art_sampler', sheet(38, 46), -6, 56, 1.4, '#ffffff', 1.2); N('walnut', frame(45, 53, [(0, 0), (0, 2), (1, 2.6), (3, 2.4), (3.7, 1.2)]), -6, 79, .1, '#b98a63')
    # Shelves of folded cloth, dress form, armchair, chair at the table, rug, door, ceiling lamp
    E = lambda m, g, u=0, y=0, out=0, t='#ffffff', w=.7, **k: R(m, on('e', g, u, y, out, **k), t, w); u0 = -66
    E('satin', box(128, 176, 1.4, 0), u0, FLOOR, .7, '#dfd3b8'); [E('satin', box(3, 178, 34, .4, 1), u0 + s, FLOOR, 17, '#e9dec6') for s in (-64, 0, 64)]; [E('satin', box(131, 3, 35, .4, 1), u0, FLOOR + y, 17.5, '#e9dec6') for y in (6, 46, 82, 114, 146, 177)]
    pal = ['#c9574b', '#e2cf9e', '#6f9189', '#c97f95', '#5d6796', '#efe6d4', '#d9a944', '#7f9a6b', '#a4557a']
    for j, y in enumerate((9, 49, 85, 117)):
        for i in range(4):
            u = u0 - 47 + i * 31.4 - (1.6 if i > 1 else 0); yy = 0
            if (i + j) % 4 == 3: E('oak', box(24, 19, 24, .6, 1), u, FLOOR + y, 17, '#d9b07c'); E('oak', frame(18, 11, [(0, 0), (0, .6), (1, .6)]), u, FLOOR + y + 9, 29.1, '#c08a5c', .2); continue
            for k in range(rng.integers(4, 7)): h = rng.uniform(3, 4.6); E('fabric', box(rng.uniform(22, 26), h, 24, 1.1, 1), u + rng.uniform(-.8, .8), FLOOR + y + yy, 17, pal[rng.integers(9)], .5); yy += h
    D = lambda m, g, t='#ffffff', w=.7: R(m, g.at(168, FLOOR, 92, ry=-.7), t, w); body = lathe(soft([(0, 88), (13, 88), (17.4, 94), (17, 103), (12.4, 115), (13.6, 124), (17, 134), (16, 142), (12, 148), (5.4, 151), (4.4, 157), (0, 158)], 2), 28); body.v[:, 2] *= .72; fr = (body.v[:, 1] > 120) & (body.v[:, 1] < 144) & (body.v[:, 2] > 0); body.v[fr, 2] += 3.2 * np.sin((body.v[fr, 1] - 120) / 24 * PI); D('fabric', body, '#e6d6b8', 1.2); D('walnut', lathe([(4.6, 157.4), (4.8, 158.4), (2, 159.6), (1.6, 162), (0, 163)], 20), '#b07a52', .3); D('walnut', lathe([(3.4, 20), (2, 24), (2.4, 60), (1.7, 88)], 16), '#b07a52', .5); [D('walnut', tube([(0, 22, 0), (math.cos(a) * 14, 14, math.sin(a) * 14), (math.cos(a) * 25, 1.4, math.sin(a) * 25)], [2, 1.8, 1.4], 8), '#b07a52', .3) for a in (.4, 2.5, 4.6)]
    for y, rx in ((104, 16.6), (117, 12.7)): D('satin', tube([(math.cos(t) * (rx + .3), y, math.sin(t) * (rx * .72 + .3) + (0)) for t in np.linspace(0, 2 * PI, 33)[:-1]], .35, 5, True), '#a5453a', .1)
    D('card', tube([(-9, 150, 5.4), (-11, 140, 13.6), (-10, 126, 13.4), (-9.6, 112, 10.8), (-10.4, 98, 12.8)], .8, 4), '#e6b93a', .3); D('card', tube([(9, 150, 5.4), (11, 142, 13), (10.4, 130, 13.8), (9.8, 119, 11.6)], .8, 4), '#e6b93a', .3)
    C = lambda m, g, t='#ffffff', w=.7: R(m, g.at(-104, FLOOR, 146, ry=2.5), t, w); c = '#a56a5c'
    C('fabric', cushion(70, 26, 66, 1, 4, 7).at(0, 10), c); C('fabric', cushion(48, 14, 54, 2.4, 5, 5).at(0, 32, 5), '#b57a6a'); C('fabric', cushion(66, 66, 20, 3, 5, 8).at(0, 0, 0, rx=-.16).at(0, 30, -27), c); [C('fabric', cushion(15, 34, 62, 1.6, 4, 6.4).at(s * 31, 22, 2), c) for s in (-1, 1)]; C('fabric', cushion(32, 30, 11, 4, 6, 4).at(0, 0, 0, rx=-.3, rz=.12).at(-3, 45, -11), '#e6cf9c'); [C('walnut', lathe([(1.6, 0), (3, 10)], 12).at(x, 0, z), '#b07a52', .2) for x in (-28, 28) for z in (-26, 26)]
    H = lambda m, g, t='#ffffff', w=.7: R(m, g.at(24, FLOOR, 104, ry=.22), t, w); H('oak', box(42, 3, 40, .9, 2).at(0, 43), '#c08a5c'); H('fabric', cushion(38, 5, 36, 1.2, 5, 2).at(0, 45.6), '#6f9189'); [H('oak', lathe(soft([(1.4, 0), (1.9, 14), (1.4, 18), (2.2, 30), (1.9, 43)], 2), 12).at(x, 0, z), '#c08a5c', .3) for x in (-17, 17) for z in (-16, 16)]; [H('oak', tube([(x, 45, 18), (x * 1.03, 72, 21), (x * 1.05, 92, 25)], [1.8, 1.6, 1.3], 10), '#c08a5c', .4) for x in (-18, 18)]; [H('oak', box(36, 6, 1.6, .5, 1).at(0, y, z), '#c08a5c', .4) for y, z in ((62, 19.6), (74, 21.6), (86, 23.8))]
    for i in range(9):  # oval braided rug
        a, b = 78 - i * 8, 50 - i * 5.2
        if b > 2: R('rug', tube([(6 + math.cos(t) * a, FLOOR + .9, 110 + math.sin(t) * b) for t in np.linspace(0, 2 * PI, 29)[:-1]], [3.0] * 28, 4, True), ['#a5453a', '#e2cf9e', '#5f7f86', '#d9a944', '#e9dfc8'][i % 5], .4)
    g = lathe([(70, 0), (0, 0)], 36); g.v[:, 2] *= .6; R('rug', g.at(6, FLOOR + .5, 110), '#7a5a48', .3)
    T = lambda m, g, u=0, y=0, out=0, t='#ffffff', w=.7, **k: R(m, on('s', g, u, y, out, **k), t, w); d = -150
    T('satin', box(88, 206, 3, .3, 1), d, FLOOR, 1, CREAM); T('satin', frame(106, 215, [(0, 0), (0, 2.4), (1, 3.4), (7, 3.4), (8.4, 2), (8.4, 0)]), d, FLOOR + 107, .8, CREAM); [T('satin', frame(32, h, [(0, 0), (.4, .7), (1.6, .8), (2.6, -.2), (4, .1)]), d + u, FLOOR + y, 2.6, CREAM) for u in (-20, 20) for y, h in ((52, 74), (145, 90))]; T('metal', ball(3, 18, 10), d + 37, FLOOR + 96, 5, GOLD, .3)
    T('art_fashion', sheet(40, 54), -46, 30, 1.4, '#ffffff', 1); T('walnut', frame(47, 61, [(0, 0), (0, 2), (1, 2.6), (3, 2.4), (3.7, 1.2)]), -46, 57, .1, '#b98a63'); T('art_drawing1', sheet(28, 21), 14, 44, .5, '#ffffff', 1, rz=.04)
    x, z = 20, 40; R('metal', rod((x, 118, z), (x, CEIL, z), .5, 7), GOLD, .2); R('metal', cyl(6, 5, 2.6, 20, .4).at(x, CEIL - 2.6, z), GOLD, .2); g = lathe([(24, 96), (15, 118)], 36); R('linen', g.at(x, 0, z), '#f0dcb8', .8); [R('fabric', rod((x + math.cos(t) * 24, 96, z + math.sin(t) * 24), (x + math.cos(t) * 24, 92.6, z + math.sin(t) * 24), .4, 3), '#c9574b', .05) for t in np.arange(0, 6.28, .26)]
    # Work basket on the floor in the gap, wool spilling out of it
    q = lambda g: g.at(-10, FLOOR, -54); R('rug', q(lathe([(0, 0), (13, 0), (16, 14), (16.6, 14), (15.4, 13), (13, 5), (0, 4)], 28)), '#b98a55', .5); [R('wool', q(ball(r, 16, 10).at(x, y, z)), c, .4) for x, y, z, r, c in ((-5, 6, 2, 6, '#c9574b'), (6, 7, -3, 5.6, '#5f8f92'), (2, 6, 7, 5, '#e6cf9c'), (30, 0, 8, 6, '#d9a944'))]


def movers():
    N = lambda m, g, t='#ffffff': geo.add('needle', m, g, t, 1)
    N('chrome', lathe([(0, 0), (.12, .5), (.2, 1.4), (.24, 4.2)], 10), '#eceae4'); N('chrome', lathe([(0, 3.9), (.7, 3.9), (.85, 4.2), (.85, 5.6), (.62, 5.9), (.62, 17), (0, 17)], 18), '#dcdad4'); N('chrome', lathe([(.5, 0), (.5, 1.2), (.3, 1.4), (0, 1.4)], 12).at(0, 0, 0, rz=-PI / 2).at(.7, 4.9, 0), '#dcdad4'); N('fabric', tube([(0, 1.2, .25), (.1, 2.6, .34), (0, 5, .9), (.2, 9, .75)], .06, 4), '#b23a34')
    P = lambda m, g, t='#ffffff': geo.add('pendulum', m, g, t, 1)
    P('metal', box(.9, 27, .4, .1, 1).at(0, -27, 0), GOLD); P('metal', lathe([(0, -.9), (4.4, -.5), (5, 0), (4.4, .6), (3.6, .5), (3, .9), (0, 1.3)], 32).at(0, 0, 0, rx=PI / 2).at(0, -29, 0), GOLD)


def build(L):
    rng = np.random.default_rng(17); rd = Road(L); sp = dict(L, patches=[p for p in L['patches'] if p['kind'] == 'honey'])
    furniture(rng); course(L, rd, rng); track_props(L, rd, rng); spills(sp, rd, rng); springs(L, rd); on_table(L, rd, rng); on_dresser(L, rd, rng); shell(L, rng); movers()
