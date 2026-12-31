"""The ice cream van from outside, for the street (street.py) and whoever else needs it. Its measurements are those of src/races/_van.ts, in metres: x along the van with the nose at +x, the serving hatch on the side of -y, z up from the ground. Seen from the hatch side the nose points to the right.
Built with the shapes of houses.py: van = Outside(H), then van.palette(), and inside `with H.at(...)` one or more of body(), lid(open, awning), cone(turn), wares(), board(), string(). Materials whose names begin with v_lamp shine only when the van is open."""
import math, os
import numpy as np
pi, cos, sin = math.pi, math.cos, math.sin
HERE = os.path.dirname(os.path.abspath(__file__))
HATCH = (-1.40, .75, 1.50, 2.50); WHEELS = (1.72, -1.42); W, BACK, ROOF = 1.2, -2.1, 2.50   # hatch: x0, x1, z0, z1
CONE = (-.45, 0, 2.84)
smooth = lambda t: (lambda q: q * q * (3 - 2 * q))(np.clip(t, 0, 1))


class Outside:
    turn = 0.   # how far the wheels have rolled forwards, in radians
    def __init__(s, H): s.H = H; s.R = np.random.default_rng(3); s._shape()
    def palette(s):
        m = s.H.mat; paint = dict(rough=.3, var=.0, dirt=.10, coat=.7)
        m('v_pink', '#e8839c', **paint); m('v_cream', '#f6ead2', **paint); m('v_awn', '#d95f7e', .8, 0, dirt=.12); m('v_mint', '#86c9b2', **paint); m('v_chrome', '#d9dce0', .14, .03, dirt=.12, metal=1.); m('v_rubber', '#191a1d', .7, .05, dirt=.3); m('v_dark', '#15161a', .9, 0); m('v_steel', '#c4c9cf', .32, .06, metal=1.)
        m('v_sauce', '#4a2415', .22, .04, dirt=.08, coat=.9); m('v_blue', '#5f8fd0', .35, 0); m('v_yellow', '#f0c04a', .35, 0); m('v_seat', '#b5475c', .6, .05); m('v_tile', '#f3ead8', .35, .04, coat=.3); m('v_lens', '#fbf6e4', .12, 0, coat=1.); m('v_amber', '#f08a24', .2, 0, coat=1.); m('v_tail', '#c02a2a', .2, 0, coat=1.)
        m('v_waffle', '#c98a45', .7, .1, dirt=.25, grain=.3, scale=26); m('v_waffle2', '#a9692e', .75, .1, dirt=.3); m('v_ice', '#fbf3e2', .42, .0, dirt=.06, coat=.25); m('v_berry', '#d9506f', .3, .05, coat=.6); m('v_cherry', '#b3152c', .15, 0, coat=1.); m('v_choc', '#5b3420', .5, .1, dirt=.3, grain=.4, scale=30); m('v_mintice', '#a9dcc0', .45, .03)
        m('v_wood', '#9a6a40', .6, .15, grain=.35, scale=20); m('v_chalk', '#2b332f', .9, .02, dirt=.35); m('v_white', '#f2efe6', .85, .05, dirt=.3); m('v_paper', '#f4e6c8', .8, .1); m('v_lampB', '#ffd38a', .4, .06, dirt=0, glow=9.); m('v_lampS', '#ffe2b0', .5, 0, dirt=0, glow=4.); m('v_cable', '#2c2c2c', .7, 0)

    # ---------------------------------------------------------------- the shell: plans at different heights, one above the other
    def nose(s, z): return float(np.interp(z, [.45, .7, .95, 1.15, 1.30, 1.40, 1.47, 2.30, 2.50], [2.60, 2.70, 2.73, 2.71, 2.64, 2.56, 2.47, 2.07, 1.98]))
    def _shape(s):
        s.fix = [-1.85, -1.62, HATCH[0], -1.0, -.6, -.2, .3, HATCH[1], 1.05, 1.36]; s.zs = [.45, .55, .7, .85, 1.0, 1.15, 1.25, 1.33, 1.44, 1.50, 1.66, 1.82, 1.98, 2.14, 2.30, 2.40, 2.50]
        half = lambda z: W - .035 * ((z - 1.2) / 1.3) ** 2; rows = [(z, 0., half(z)) for z in s.zs]; a = np.linspace(0, pi / 2, 8)[1:]; rows += [(ROOF + .24 * sin(t), .24 * (1 - cos(t)), half(ROOF)) for t in a]; s.rows = rows; s.ring = [s._plan(z, inn, w) for z, inn, w in rows]
        n = len(s.ring[0]); r = s.ring[-1]; mid = np.array([0., 0.])
        for k in (.8, .55, .3, .02): s.rows.append((ROOF + .24 + .05 * (1 - k * k), 0, 0)); s.ring.append(np.array([(x * k - .05 * (1 - k), y * k) for x, y in r]))
        s.n = n
    def _plan(s, z, inn, w):
        """The outline at one height, anticlockwise seen from above, beginning at the middle of the rear and running along the hatch side first."""
        X, r = s.nose(min(z, ROOF)), .42 if z < 1.44 else .34; c0 = X - r; q = 9; P = [(BACK, -y) for y in (0, .3, .62, .9)]
        P += [(BACK + .22 * (1 - cos(t)), -w + .22 * (1 - sin(t))) for t in np.linspace(0, pi / 2, 6)[1:-1]]; P += [(x, -w) for x in s.fix]; P += [(1.36 + (c0 - 1.36) * k / 5, -w) for k in range(1, 6)]
        # the front corner, and the front itself, which bows a little
        P += [(c0 + r * sin(t), -w + r * (1 - cos(t))) for t in np.linspace(0, pi / 2, q)[1:]]; f = w - r; P += [(X + .05 * (1 - (y / f) ** 2), -y) for y in (f * .66, f * .33)]; P.append((X + .05, 0))
        P = [(x, y) for x, y in P]; P += [(x, -y) for x, y in P[-2:0:-1]]; P = np.array(P); m = P.mean(0)
        if inn: d = np.array([(np.clip(x, BACK + .5, 1.5), 0.) for x, _ in P]); v = d - P; L = np.linalg.norm(v, axis=1)[:, None]; P = P + v / L * inn * np.minimum(1.35, L / np.maximum(np.abs(v[:, 1:2]), np.abs(v[:, :1])))
        return P
    def at_(s, u, z, off=0.):
        """A point of the skin: u counts along the outline (whole numbers are its corners)."""
        i = int(np.clip(np.searchsorted(s.zs, z) - 1, 0, len(s.zs) - 2)); k = (z - s.zs[i]) / (s.zs[i + 1] - s.zs[i]); a, b = (np.array([np.interp(u, range(s.n), r[:, j]) for j in (0, 1)]) for r in (s.ring[i], s.ring[i + 1])); p = a * (1 - k) + b * k; e = np.array([np.interp(u + .3, range(s.n), s.ring[i][:, j]) - np.interp(u - .3, range(s.n), s.ring[i][:, j]) for j in (0, 1)]); e /= np.linalg.norm(e); return np.array((p[0] + e[1] * off, p[1] - e[0] * off, z))
    def u_of(s, x):
        """Where on the outline the hatch side has this x."""
        r = s.ring[8]; k = 8 + 0; return float(np.interp(x, r[8:8 + len(s.fix) + 5, 0], np.arange(8, 8 + len(s.fix) + 5)))

    def body(s):
        H = s.H; n = s.n; zs = [r[0] for r in s.rows]; V = np.vstack([np.column_stack([r, np.full(n, z)]) for r, z in zip(s.ring, zs)]); F = {}
        x_ = s.ring[8]; col = lambda j: x_[[j, (j + 1) % n]].mean(0); first = 8; door = first + s.fix.index(1.36); corner = door + 5
        for i in range(len(s.rows) - 1):
            z = (zs[i] + zs[i + 1]) / 2
            for j in range(n):
                (x, y) = col(j); side = j if j < n // 2 else n - 1 - j   # the same number on both sides
                pane = 1.5 < z < 2.3 and (door <= side < corner - 1 or side >= corner + 2) or 1.66 < z < 2.3 and side in (0, 1)
                if y < 0 and first + 2 <= j < first + s.fix.index(HATCH[1]) and HATCH[2] < z < HATCH[3]: continue
                m = 'glass' if pane else 'v_pink' if z < 1.33 else 'v_cream'; F.setdefault(m, []).append((i * n + j, i * n + (j + 1) % n, (i + 1) * n + (j + 1) % n, (i + 1) * n + j))
        for m, f in F.items(): H.put(m, V, f, 0, True)
        H.put('v_cream', V[-n:], [tuple(range(n))])
        ringat = lambda z, off=0., a=0, b=None: [s.at_(u, z, off) for u in np.linspace(a, b if b is not None else n - 1, 120)] + ([s.at_(0, z, off)] if b is None else [])
        for z, r in ((1.33, .013), (1.44, .013)): H.tube('v_chrome', ringat(z, .004), r, 6)
        H.tube('v_chrome', [(*p, ROOF) for p in s.ring[s.zs.index(ROOF)]] + [(*s.ring[s.zs.index(ROOF)][0], ROOF)], .014, 6)   # the rain gutter
        s._drips(); s._windows(door, corner); s._face(); s._below(); s._inside(); s._roof(); s._letters()
    def _drips(s):
        """The cream of the waist runs down over the pink, as if it had begun to melt."""
        H = s.H; n = s.n; U = np.linspace(0, n - 1, 900); P = np.array([s.at_(u, 1.2, 0)[:2] for u in U]); d = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=1))]); r = np.random.default_rng(12); low = np.full(len(U), 1.30); x = .1
        while x < d[-1] - .1: w, l = r.uniform(.055, .095), r.choice([.05, .09, .14, .2], p=[.3, .3, .25, .15]); t = np.abs(d - x) / w; k = t < 1; low[k] = np.minimum(low[k], 1.31 - l * np.sqrt(np.clip(1 - t[k] ** 2.4, 0, 1))); x += w * 2 + r.uniform(.03, .16)
        v = []; f = []
        for i, u in enumerate(U): z = low[i]; v += [s.at_(u, 1.33, .008), s.at_(u, max(z + .012, (1.33 + z) / 2), .010), s.at_(u, z + .008, .008), s.at_(u, z, .0)]
        for i in range(len(U) - 1): f += [(4 * i + j + 1, 4 * i + j + 5, 4 * i + j + 4, 4 * i + j) for j in range(3)]
        H.put('v_cream', v, f, 0, True)
    def _windows(s, door, corner):
        H = s.H; n = s.n; T = lambda pts, m='v_rubber', r=.017: H.tube(m, pts + [pts[0]], r, 6); L = lambda a, b, z: [s.at_(u, z, .004) for u in np.linspace(a, b, 14)]
        for m in (lambda u: u, lambda u: n - u):
            a, b = m(door), m(corner - 1); T(L(a, b, 1.5) + L(b, a, 2.3))
            # the cab door: its gaps, handle and mirror
            H.tube('v_dark', [s.at_(m(door - .25), z, .001) for z in np.linspace(.62, 2.42, 12)], .006, 4); H.tube('v_dark', [s.at_(m(corner - .5), z, .001) for z in np.linspace(.95, 2.42, 12)], .006, 4); p, q = s.at_(m(door + .15), 1.24, .03), s.at_(m(door + .95), 1.24, .03); H.tube('v_chrome', [p, q], .016, 8)
            p = s.at_(m(corner - .6), 1.58, 0.); o = s.at_(m(corner - .6), 1.72, .24); H.tube('v_chrome', [p, o], .010, 6); H.ball('v_chrome', *o, .085, 1.25, 14)
        a, b = corner + 2, n - corner - 2; T(L(a, b, 1.5) + L(b, a, 2.3), r=.02); H.tube('v_chrome', [s.at_(n / 2, z, .012) for z in np.linspace(1.5, 2.3, 8)], .016, 6)
        for k in (-1, 1): p = s.at_(n / 2 + k * .4, 1.49, .03); q = s.at_(n / 2 + k * 3.0, 1.78, .02); H.tube('v_dark', [p, q], .008, 5)
        # a peak over the windscreen
        v = []; U = np.linspace(corner + .5, n - corner - .5, 24); [v.extend([s.at_(u, 2.36, .0), s.at_(u, 2.30, .20), s.at_(u, 2.28, .20), s.at_(u, 2.34, .0)]) for u in U]; H.put('v_mint', v, [(4 * i + j, 4 * i + 4 + j, 4 * i + 4 + (j + 1) % 4, 4 * i + (j + 1) % 4) for i in range(len(U) - 1) for j in range(4)], 0, True)
        # hatch: a chrome frame and the shelf below it
        x0, x1, z0, z1 = HATCH; y = -W - .002; [H.box('v_chrome', (x0 + x1) / 2, y, z - .02, x1 - x0 + .06, .05, .04, bev=.008) for z in (z0, z1)]; [H.box('v_chrome', x, y, z0, .04, .05, z1 - z0, bev=.008) for x in (x0, x1)]
        H.box('v_steel', (x0 + x1) / 2, y - .13, z0 - .055, x1 - x0 + .1, .30, .035, bev=.012); [H.beam('v_chrome', (x, y - .24, z0 - .05), (x, y - .0, z0 - .24), .025) for x in (x0 + .12, (x0 + x1) / 2, x1 - .12)]
        for z in (1.66, 2.3): H.tube('v_rubber', [s.at_(u, z, .004) for u in np.linspace(-0, 2, 6)], .014, 6)
    def _face(s):
        H = s.H; n = s.n; mid = n / 2
        for k in (-1, 1):   # lamps sit in rings of chrome, looking straight ahead
            p = s.at_(mid + k * 4.6, .98, 0.); x, y = p[0] - .03, k * .74
            for m, prof in (('v_chrome', [(.0, .0), (.165, .0), (.178, .10), (.165, .145), (.140, .15), (.135, .12)]), ('v_lens', [(.137, .125), (.12, .15), (.07, .17), (0, .178)])):
                with H.at(x - .02, y, .98, ry=pi / 2): H.lathe(m, prof, n=28)
            with H.at(x - .02, y * 1.02, .70, ry=pi / 2): H.lathe('v_chrome', [(0, .05), (.062, .05), (.066, .1), (.05, .12)], n=18); H.lathe('v_amber', [(.05, .11), (.035, .14), (0, .15)], n=18)
        # a smiling grille, and the badge over it: a little cone
        for i, z in enumerate((.74, .80, .86, .92)):
            e = 1.5 + .5 * i; H.tube('v_chrome', [s.at_(mid + u, z + .018 * (u / e) ** 2 * 3, .022) for u in np.linspace(-e, e, 11)], .015, 6)
        p = s.at_(mid, 1.13, .02)
        with H.at(*p, ry=.0): H.plate('v_chrome', [(0, -.035, .02), (0, .035, .02), (0, 0, -.09)], (.02, 0, 0), .003); H.ball('v_berry', .012, 0, .045, .042, 1, 12)
        for x, w in ((s.nose(.55) + .10, 1.0), (BACK - .08, 1.02)):   # bumpers
            f = 1 if x > 0 else -1; pts = [(x - f * .30, -w * W - .02, .52), (x - f * .07, -w * W + .10, .52), (x, -w * W + .34, .52), (x + f * .03, 0, .52), (x, w * W - .34, .52), (x - f * .07, w * W - .10, .52), (x - f * .30, w * W + .02, .52)]; H.tube('v_chrome', pts, .062, 14); [H.ball('v_chrome', *q, .062, 1, 14) for q in pts]; [H.cyl('v_chrome', (x + f * .02, y, .44), (x + f * .02, y, .66), .035, n=12) for y in (-.45, .45)]
            H.box('v_cream', x + f * .075, 0, .46, .015, .46, .12, bev=.01)
        for y in (-.93, .93): [H.ball(m, BACK - .01, y, z, .06, 1, 14) for m, z in (('v_tail', .95), ('v_amber', 1.1))]
        H.tube('v_dark', [(BACK - .004, 0, .6), (BACK - .004, 0, 2.4)], .006, 4); H.tube('v_chrome', [(BACK - .03, .08, 1.18), (BACK - .03, .08, 1.36)], .013, 8)
    def _below(s):
        H = s.H; H.box('v_dark', .25, 0, .30, 4.5, 2.0, .2, bev=.02)
        for x in WHEELS:
            for k in (-1, 1):
                y = k * W; o = lambda d: y + k * d
                H.cyl('v_dark', (x, o(-.2), .43), (x, o(.006), .43), .47, n=40)   # the dark of the arch
                H.box('v_dark', x, o(-.06), .1, .9, .13, .34, bev=0)
                with H.at(x, o(-.19), .36, rx=k * -pi / 2):
                    H.lathe('v_rubber', [(.20, 0), (.33, .0), (.36, .03), (.365, .10), (.36, .19), (.33, .225), (.235, .232)], n=44); H.lathe('v_pink', [(.245, .222), (.235, .240), (.215, .238), (.200, .19)], n=40); H.lathe('v_dark', [(.205, .17), (0, .17)], n=30); [H.beam('v_pink', (cos(a) * .06, sin(a) * .06, .212), (cos(a) * .215, sin(a) * .215, .215), .058) for a in np.linspace(0, 2 * pi, 6)[:-1] - k * s.turn]; H.lathe('v_chrome', [(.135, .205), (.125, .235), (.06, .262), (0, .27)], n=28)
                # mint wings, rounded over the wheel
                A = np.linspace(-.22, pi + .22, 30); pr = [(.0, .475), (.085, .475), (.105, .49), (.105, .515), (.08, .545), (.0, .575)]; v = [(x + cos(a) * r, o(d), .43 + sin(a) * r) for a in A for d, r in pr]; f = [(i * 6 + j, i * 6 + j + 1, i * 6 + j + 7, i * 6 + j + 6) for i in range(len(A) - 1) for j in range(5)]; f += [tuple(range(6)), tuple(range((len(A) - 1) * 6, len(A) * 6))[::-1]]; H.put('v_mint', v, f if k > 0 else [q[::-1] for q in f], 0, True)
        for k in (-1, 1): H.box('v_steel', .15, k * (W + .03), .40, 1.9, .12, .05, bev=.015)   # the step between them
    def _inside(s):
        """What the open hatch shows: tiled wall, shelves, the soft-serve machine, tubs under glass."""
        H = s.H; r = s.R; H.box('v_tile', -.4, 0, .52, 3.2, 2.2, .04, bev=0); H.box('v_tile', -.4, 1.10, .55, 3.2, .04, 1.95, bev=0); H.box('v_tile', 1.2, .55, .55, .04, 1.05, 1.95, bev=0); H.box('v_tile', -2.02, 0, .55, .04, 2.2, 1.1, bev=0)
        H.box('v_mint', -.35, 1.075, 1.44, 2.9, .02, .06, bev=0); H.box('v_steel', -.33, -.92, 1.40, 3.1, .5, .05, bev=.01); H.box('v_pink', -.33, -.70, .55, 3.1, .04, .86, bev=0)
        for z in (1.86, 2.2): H.box('v_wood', -.35, .98, z, 2.7, .2, .03, bev=.006)
        for i in range(9): x = -1.5 + i * .13; c = ('v_berry', 'v_choc', 'v_mint', 'v_amber')[i % 4]; H.lathe(c, [(0, 0), (.036, 0), (.038, .13), (.012, .17), (.012, .2), (0, .2)], x, .97, 1.89, 14)
        for i in range(5): x = -.2 + i * .15; [H.lathe('v_waffle', [(.0, 0), (.028, .02), (.05, .14)], x, .97, 1.89 + j * .035, 12) for j in range(3)]
        for i in range(12): H.lathe(('v_paper', 'v_pink', 'v_mint')[i % 3], [(.0, 0), (.045, 0), (.06, .10)], -1.5 + i * .17, .97 + r.uniform(-.02, .02), 2.23, 14)
        # soft-serve machine at the back, by the cab
        H.box('v_steel', .72, .78, 1.42, .52, .5, .62, bev=.03); H.box('v_pink', .72, .78, 2.04, .54, .52, .12, bev=.03); H.box('v_dark', .72, .525, 1.80, .4, .02, .16, bev=.01); [(H.cyl('v_chrome', (.72 + a, .50, 1.80), (.72 + a, .50, 1.68), .028, .018, 12), H.beam('v_dark', (.72 + a, .49, 1.84), (.72 + a, .42, 1.90), .02)) for a in (-.13, 0, .13)]; H.box('v_wood', -.6, .8, 1.40, 2.0, .5, .05, bev=.01)
        # tubs in the counter, scooped
        for i, c in enumerate(('v_berry', 'v_ice', 'v_choc', 'v_mintice', 'v_ice', 'v_berry')): x = -1.16 + i * .22; H.box('v_steel', x, -.78, 1.44, .20, .26, .03, bev=.008); H.ball(c, x - .03, -.77, 1.47, .085, .5, 12); H.ball(c, x + .04, -.81, 1.47, .065, .6, 12)
        # the cab: seats, wheel, dashboard
        for y in (-.5, .5): H.box('v_seat', 1.42, y, .55 + .35, .5, .52, .16, bev=.05); H.box('v_seat', 1.24, y, 1.02, .14, .52, .66, ry=-.12, bev=.05)
        H.box('v_mint', 2.22, 0, 1.18, .5, 2.05, .22, bev=.05); c = np.array((1.92, -.5, 1.48)); a, b = np.array((0, 1., 0)), np.array((-.45, 0, .89)); H.tube('v_cream', [c + (a * cos(t) + b * sin(t)) * .19 for t in np.linspace(0, 2 * pi, 25)], .014, 6); H.tube('v_chrome', [c, c + (.28, 0, -.24)], .02, 6); [H.tube('v_chrome', [c, c + (a * cos(t) + b * sin(t)) * .19], .009, 5) for t in (pi / 2 + 2.1, pi / 2, pi / 2 - 2.1)]
        for i in range(3): H.box('v_lampS', -1.1 + i * .75, -.35, 2.60, .46, .10, .025, bev=.0)
    def wares(s):
        """What is put out once the hatch is open."""
        H = s.H; r = s.R
        # on the sill: cones in their holder, a jar of sprinkles, napkins
        H.box('v_wood', .38, -1.24, 1.66, .46, .13, .02, bev=.006); [H.box('v_wood', .38 + a * .21, -1.24, 1.48, .02, .12, .18, bev=.004) for a in (-1, 1)]
        for i, c in enumerate(('v_ice', 'v_berry', 'v_choc')): x = .25 + i * .13; H.lathe('v_waffle', [(0, 1.53), (.042, 1.70)], x, -1.24, 0, 14); H.ball(c, x, -1.24, 1.735, .052, .95, 14)
        H.lathe('v_lens', [(0, 0), (.05, 0), (.055, .12), (.04, .14)], -.02, -1.22, 1.48, 16); H.lathe('v_chrome', [(.042, .14), (.042, .165), (0, .17)], -.02, -1.22, 1.48, 16); [H.ball(('v_berry', 'v_amber', 'v_mint', 'v_cream')[i % 4], -.02 + r.uniform(-.035, .035), -1.22 + r.uniform(-.035, .035), 1.49 + r.uniform(0, .09), .009, 1, 5) for i in range(60)]
        H.box('v_chrome', -1.1, -1.22, 1.48, .14, .1, .11, bev=.012); H.box('v_white', -1.1, -1.225, 1.52, .10, .08, .10, bev=.003)
    def _roof(s):
        H = s.H; z = ROOF + .27
        for y in (-.72, .72): H.tube('v_chrome', [(-1.75, y, z + .09), (1.2, y, z + .09)], .016, 8); [H.tube('v_chrome', [(x, y, z - .02), (x, y, z + .09)], .012, 6) for x in np.linspace(-1.7, 1.15, 5)]
        r = np.random.default_rng(21)   # hundreds and thousands, baked into the paint of the roof
        for _ in range(150):
            x, y, a = r.uniform(-1.85, 1.5), r.uniform(-.98, .98), r.uniform(0, pi); e = max(abs(y) / 1.2, abs(x + .1) / 2.0); zz = ROOF + .24 + .05 * (1 - e * e)
            if math.hypot(x - CONE[0], y) > .36: H.beam(('v_pink', 'v_mint', 'v_yellow', 'v_cherry', 'v_blue')[_ % 5], (x - cos(a) * .045, y - sin(a) * .045, zz), (x + cos(a) * .045, y + sin(a) * .045, zz), .022)
        H.box('v_cream', -1.45, .1, z, .42, .42, .10, bev=.03); H.box('v_mint', -1.45, .1, z + .1, .5, .5, .035, bev=.015)
        for y in (-.17, .17):   # the horns the chime comes from
            with H.at(1.28, y, z + .13, ry=pi / 2 - .06, rz=y * .7): H.lathe('v_cream', [(.0, -.12), (.03, -.12), (.035, .0), (.06, .10), (.125, .20), (.135, .205), (.12, .195), (.03, .05)], n=20); H.lathe('v_chrome', [(.127, .197), (.14, .205), (.127, .213)], n=20)
            H.box('v_chrome', 1.26, y, z - .03, .05, .04, .12, bev=.005)
        x, y, zc = CONE; H.lathe('v_chrome', [(.30, 0), (.30, .03), (.22, .05), (.10, .07), (.09, .10)], x, y, z - .02, 28)
        for a in np.linspace(0, 2 * pi, 5)[:-1]: H.tube('v_chrome', [(x + cos(a + .4) * .25, y + sin(a + .4) * .25, z), (x + cos(a + .4) * .235, y + sin(a + .4) * .235, z + .44)], .014, 8)
        H.tube('v_chrome', [(x + cos(a) * .235, y + sin(a) * .235, z + .44) for a in np.linspace(0, 2 * pi, 33)], .018, 8)
    def _letters(s):
        """Painted on the side below the hatch, in the game's own hand."""
        import bpy
        H = s.H; f = os.path.join(HERE, '../../src/fonts'); fonts = [q for q in os.listdir(f) if q.startswith('house-rush')]; c = bpy.data.curves.new('t', 'FONT'); c.body = 'Ice Cream'; c.size = .40; c.extrude = .004; c.align_x = 'CENTER'; c.resolution_u = 6
        if fonts: c.font = bpy.data.fonts.load(os.path.join(f, fonts[0]))
        o = bpy.data.objects.new('t', c); bpy.context.scene.collection.objects.link(o); m = bpy.data.meshes.new_from_object(o.evaluated_get(bpy.context.evaluated_depsgraph_get())); v = np.array([q.co for q in m.vertices]); f = [tuple(p.vertices) for p in m.polygons]; bpy.data.objects.remove(o); v = v - [(v[:, 0].min() + v[:, 0].max()) / 2, v[:, 1].min(), 0]; k = min(1., 1.62 / np.ptp(v[:, 0])); v *= k
        if getattr(s, 'flip', False): v[:, 0] *= -1; f = [q[::-1] for q in f]
        out = np.array([s.at_(s.u_of(.15 + x), .72 + y, .010 + z) for x, y, z in v]); H.put('v_cream', out, f); shade = np.array([s.at_(s.u_of(.15 + x + .014), .72 + y - .014, .004 + z * .2) for x, y, z in v]); H.put('v_berry', shade, f)

    # ---------------------------------------------------------------- what moves or comes and goes
    def lid(s, up=0., out=0.):
        """The flap over the hatch: `up` 0 shut to 1 raised. `out`: how far the striped awning has been wound out of its case."""
        H = s.H; x0, x1, z0, z1 = HATCH; w, h, y = x1 - x0 - .05, z1 - z0 - .05, -W - .03; a = -up * math.radians(77); xm = (x0 + x1) / 2
        with H.at(xm, y, z1 - .02, rx=a):
            H.box('v_cream', 0, 0, -h, w, .035, h, bev=.012); H.box('v_pink', 0, -.022, -h + .1, w - .22, .012, h - .22, bev=.008); H.box('v_cream', 0, -.03, -h + .16, w - .34, .010, h - .34, bev=.008); [H.box('v_chrome', k * w * .36, -.035, -h + .02, .10, .03, .05, bev=.008) for k in (-1, 1)]; H.tube('v_chrome', [(-w / 2, -.01, 0), (w / 2, -.01, 0)], .016, 8)
            foot = [np.array((k * (w / 2 - .03), .02, -h * .52)) for k in (-1, 1)]; feet = [(H.M[-1][:3, :3] @ p + H.M[-1][:3, 3]) for p in foot]
        inv = np.linalg.inv(H.M[-1])
        if up > .15: [H.tube('v_chrome', [(xm + k * (w / 2 - .03), y + .05, z0 + .42), tuple((inv @ np.r_[p, 1])[:3])], .011, 6) for k, p in zip((-1, 1), feet)]
        # case and awning, over the flap
        zc, yc = z1 + .075, -W - .055; H.box('v_mint', xm, yc + .02, zc + .02, w + .16, .13, .05, bev=.02); [H.box('v_mint', xm + k * (w / 2 + .06), yc, zc - .06, .03, .14, .12, bev=.01) for k in (-1, 1)]; H.cyl('v_cream', (xm - w / 2 - .04, yc, zc - .012), (xm + w / 2 + .04, yc, zc - .012), .048 - .02 * out, n=16)
        L = 1.05 * out; n = 14; W2 = w + .06; tip = np.array((0, yc - .01 - L, zc - .01 - .20 * out)); q = 5
        for i in range(n):
            m = 'v_awn' if i % 2 else 'v_cream'; a0, a1 = xm - W2 / 2 + W2 * i / n, xm - W2 / 2 + W2 * (i + 1) / n
            if out > .02: v = [(x, yc - .01 - L * t, zc - .01 - .20 * out * t - .035 * out * 4 * t * (1 - t) + e) for t in np.linspace(0, 1, q) for x in (a0, a1) for e in (0,)]; H.put(m, v, [(2 * j, 2 * j + 1, 2 * j + 3, 2 * j + 2) for j in range(q - 1)], 0, True)
            c = (a0 + a1) / 2; r = (a1 - a0) / 2; t = np.linspace(0, pi, 9); drop = .085; pts = [(a0, 0), (a0, -drop)] + [(c - r * cos(b), -drop - r * .8 * sin(b)) for b in t[1:-1]] + [(a1, -drop), (a1, 0)]; H.plate(m, [(x, tip[1] - .012 * sin(i * 1.7), tip[2] + z) for x, z in pts], (0, .008, 0), 0)
        H.cyl('v_chrome', (xm - W2 / 2, tip[1] + .01, tip[2]), (xm + W2 / 2, tip[1] + .01, tip[2]), .015, n=8)
        if out > .1: [H.tube('v_chrome', [(xm + k * W2 * .47, yc, zc - .06), (xm + k * W2 * .47, tip[1] + .01, tip[2] - .01)], .010, 6) for k in (-1, 1)]
    def cone(s, turn=0.):
        """The big cone on the roof. It turns about its own axis."""
        H = s.H; r0 = np.random.default_rng(8); x, y, z = CONE
        with H.at(x, y, z, rz=turn, k=.82):
            top, R0 = .80, .285; at_ = lambda a, t: (cos(a) * (.03 + (R0 - .03) * t), sin(a) * (.03 + (R0 - .03) * t), top * t); H.lathe('v_waffle', [(0, .0), (.03, .0), (R0, top), (R0 + .02, top + .03), (R0 - .04, top + .04)], n=40)
            for k in range(9):
                for d in (-1, 1): H.tube('v_waffle2', [np.array(at_(2 * pi * k / 9 + d * 1.9 * t, t)) * (1.012, 1.012, 1) for t in np.linspace(.02, .99, 14)], .012, 5)
            H.lathe('v_waffle', [(R0 + .01, top - .10), (R0 + .035, top - .09), (R0 + .045, top + .02), (R0 + .02, top + .035)], n=40)
            # soft ice: one thick rope wound to a point
            N, turns = 150, 3.6; pts = []; rad = []
            for i in range(N): t = i / (N - 1); a = 2 * pi * turns * t; R1 = .205 * (1 - t) ** .85 + .004; pts.append((cos(a) * R1 + .02 * t ** 6, sin(a) * R1, top + .07 + .60 * t ** .92)); rad.append((.128 * (1 - t) ** .72 + .012) * min(1, .02 + (t / .07) ** .6))
            P = np.array(pts); T = np.gradient(P, axis=0); T /= np.linalg.norm(T, axis=1)[:, None]; v = []; n = 16
            for p, d, q in zip(P, T, rad): e = np.cross(d, (0, 0, 1)); e /= np.linalg.norm(e); u = np.cross(e, d); v += [p + (e * cos(b) + u * sin(b)) * q * (1 + .05 * cos(5 * b)) for b in np.linspace(0, 2 * pi, n + 1)[:-1]]
            H.put('v_ice', v, [(i * n + j, i * n + (j + 1) % n, (i + 1) * n + (j + 1) % n, (i + 1) * n + j) for i in range(N - 1) for j in range(n)], 0, True); H.lathe('v_ice', [(R0 - .02, top + .02), (.2, top + .1), (.1, top + .45), (0, top + .55)], n=24)
            A = np.linspace(0, 2 * pi, 73); low = [.30 + .10 * sin(3 * a + .6) + .08 * sin(5 * a) for a in A]; v = []
            for a, l in zip(A, low):
                for t in np.linspace(0, 1, 9): h = .60 - (.60 - l) * t; R1 = np.interp(h, [.05, .2, .32, .45, .55, .6], [.33, .29, .235, .16, .09, .05]); v.append((cos(a) * R1, sin(a) * R1, top + .07 + h))
            H.put('v_sauce', v, [(i * 9 + j, i * 9 + j + 1, i * 9 + j + 10, i * 9 + j + 9) for i in range(72) for j in range(8)], 0, True); [H.ball('v_sauce', *v[i * 9 + 8], .030, 1.5, 10) for i in range(0, 72, 3)]
            with H.at(.13, -.06, top + .28, ry=.42, rx=.15): H.cyl('v_choc', (0, 0, -.05), (0, 0, .46), .040, n=10); [H.cyl('v_choc', (cos(a) * .03, sin(a) * .03, -.05), (cos(a) * .03, sin(a) * .03, .45 + .02 * sin(a * 3)), .017, n=6) for a in np.linspace(0, 6.28, 8)[:-1]]
            H.ball('v_cherry', -.06, .05, top + .665, .072, .95, 20); H.tube('v_choc', [(-.06, .05, top + .72), (-.075, .06, top + .80), (-.045, .075, top + .86)], .007, 5)
            for _ in range(70):   # sprinkles
                i = r0.integers(4, 110); b = r0.uniform(-.3, 1.5); d = T[i]; e = np.cross(d, (0, 0, 1)); e /= np.linalg.norm(e); u = np.cross(e, d); p = P[i] + (e * cos(b) + u * sin(b)) * rad[i] * 1.03; g = r0.normal(0, 1, 3); g -= g @ (e * cos(b) + u * sin(b)) * (e * cos(b) + u * sin(b)); g /= np.linalg.norm(g); H.cyl(('v_berry', 'v_mint', 'v_amber', 'v_pink')[r0.integers(4)], p - g * .02, p + g * .02, .0085, n=6)
    BULBS = None
    def string(s):
        """Small lamps on a cable under the edge of the roof, dipping from hook to hook. Returns where they hang, in the van's own measure."""
        H = s.H; hooks = [(x, -W - .13, ROOF + .20) for x in (-2.0, -1.52, .87, 1.40, 1.95)]; got = []; hooks = [(-2.02, -W - .02, 2.62), (-1.52, -W - .10, 2.68), (-.33, -W - .16, 2.72), (.87, -W - .10, 2.68), (1.45, -W - .02, 2.62), (1.95, -W + .12, 2.56)]
        for p, q, n, dip in zip(hooks, hooks[1:], (3, 6, 6, 3, 3), (.07, .05, .05, .07, .07)):
            p, q = np.array(p), np.array(q); c = [p + (q - p) * t - np.array((0, 0, dip * 4 * t * (1 - t))) for t in np.linspace(0, 1, 13)]; H.tube('v_cable', c, .007, 5)
            for i in range(n): t = (i + .5) / n; o = p + (q - p) * t - np.array((0, 0, dip * 4 * t * (1 - t))); H.cyl('v_dark', o, o - (0, 0, .045), .014, n=8); H.ball('v_lampB', o[0], o[1], o[2] - .075, .034, 1.15, 12); got.append(tuple(o - (0, 0, .075)))
        return got
    def board(s, x=-2.75, y=-3.3, z=.10, rz=-.2):
        """The menu: a chalk board on two legs with what there is painted on it."""
        H = s.H; w, h = .62, .95
        def face():
            H.box('v_chalk', 0, 0, .06, w - .08, .02, h - .12, bev=0); [H.box('v_wood', k * (w / 2 - .02), 0, 0, .05, .035, h, bev=.006) for k in (-1, 1)]; [H.box('v_wood', 0, 0, z, w, .035, .05, bev=.006) for z in (.05, h - .05)]
            for i, (cx, cz, ms) in enumerate(((-.15, .66, ('v_berry',)), (.13, .66, ('v_ice', 'v_choc')), (-.15, .30, ('v_mintice', 'v_berry')), (.13, .30, ('v_ice',)))):
                H.plate('v_waffle', [(cx - .05, -.014, cz), (cx + .05, -.014, cz), (cx, -.014, cz - .15)], (0, -.004, 0), 0); [H.cyl(m, (cx + (.0 if len(ms) == 1 else (-.026, .026)[j]), -.012, cz + .035), (cx + (.0 if len(ms) == 1 else (-.026, .026)[j]), -.020 - j * .002, cz + .035), .052, n=20) for j, m in enumerate(ms)]; [H.box('v_white', cx + .02 * j, -.014, cz - .2, .012, .004, .035, bev=0) for j in (-1, 0, 1)]
            H.tube('v_white', [(-.2 + .4 * t, -.014, .80 + .012 * sin(t * 19)) for t in np.linspace(0, 1, 24)], .006, 4)
        with H.at(x, y, z, rz=rz):
            with H.at(0, -.17, 0.02, rx=-.17): face()
            with H.at(0, .17, 0.02, rx=.17): H.box('v_wood', 0, 0, .05, w, .03, .05); [H.box('v_wood', k * (w / 2 - .02), 0, 0, .05, .035, h, bev=.006) for k in (-1, 1)]
