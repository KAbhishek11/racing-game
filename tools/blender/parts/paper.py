"""What paper planes can wear, for public/custom/parts: four things clipped or stuck on top, three that trail behind.

Run:  OUT=<dir> tools/blend.sh "$PWD/tools/blender/parts/paper.py" peg,crane [--no-shot]      (glb and a picture of it in <dir>)
      TMPDIR=<dir> python3 tools/blender/parts/paper.py peg --look                            (only draws the textures, needs no Blender)

One unit is about 10 cm of the real thing. Blender axes: +y is the nose, +z away from the paper; the origin is where it touches the paper,
and for a tail where it is tied on. Tails run straight along -y with a row of points at least every .08, as the game bends them.
Ribbon and paper are single sheets, seen from both sides. The tools (charts, noise, tubes) are those of wheels.py.
"""
import math, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from wheels import *
import wheels as W


def cross(a, b): return np.cross(np.asarray(a, float), np.asarray(b, float))
def strip(mesh, rows, chart, x0, x1, ys):
    """A band of cloth or paper: rows of points across, one row for each place in ys along it."""
    n = len(rows[0]); V = [p for r in rows for p in r]; F, U = [], []
    for i in range(len(rows) - 1):
        for j in range(n - 1):
            F.append([i * n + j, i * n + j + 1, (i + 1) * n + j + 1, (i + 1) * n + j]); u = lambda k: x0 + (x1 - x0) * k / (n - 1); U.append([chart.uv(u(j), ys[i]), chart.uv(u(j + 1), ys[i]), chart.uv(u(j + 1), ys[i + 1]), chart.uv(u(j), ys[i + 1])])
    mesh.add(V, F, U)
def satin(c, light, mid, dark, seed, edge=None, across=None):
    """Woven ribbon running along y: fine ribs, a soft sheen in long streaks, and a corded edge."""
    x = (c.x - c.x0) / c.wide if across is None else across; e = np.minimum(x, 1 - x); weave = np.sin(c.y / .0062 * TAU) * .5 + .5; streak = noise(c.p, (60, 2.2, 1), 4, seed); wide = noise(c.p, (5, 3, 1), 3, seed + 3)
    col = ramp(np.clip(.5 + (wide - .5) * .7 + (streak - .5) * .55, 0, 1), (0, dark), (.5, mid), (1, light)); h = weave * .00035 + streak * .0012 + wide * .004; cord = 1 - sm(.045, .06, e); h = h + cord * .003 * np.sin(np.clip(e / .06, 0, 1) * math.pi)
    if edge: col = mix(col, rgb(edge) * (.8 + .35 * weave[..., None]), cord)
    return col * (.96 + .04 * weave[..., None]), h, .34 + (1 - streak) * .14, cord
def fibres(c, base, seed, spots=.5):
    """Sugar paper: soft colour, short fibres lying every way."""
    n = noise(c.p, 26, 5, seed, .65); f = scratches(c, np.random.default_rng(seed), int(c.wide * c.tall * 5200), .03, .0014); col = rgb(base) * (.78 + .32 * n[..., None]); col = mix(col, np.clip(rgb(base) * 1.3 + .08, 0, 1), f * spots); return col, n * .0014 + f * .0006


def paperclip():
    """A big clip in a green plastic coat (silver is lost on newsprint), pushed on from the front: the small loop goes under the paper."""
    s, m, rnd = Sheet(256), Mesh(), np.random.default_rng(1); c = Chart((0, 0, 256, 256), 0, .16, 0, 2.6); y = c.y; n = noise(np.stack([c.x * 6, c.y, c.x * 0], -1), (6, 7, 1), 4, 2); draw = noise(np.stack([c.x, c.y, c.x * 0], -1), (420, 3, 1), 3, 5); old = sm(.62, .85, n)
    col = ramp(draw * .6 + n * .4, (0, "#a3a8ae"), (.5, "#cfd3d8"), (1, "#eef0f2")); col = mix(col, rgb("#6d6358"), old * .45)
    skin = ramp(noise(c.p, (5, 4, 1), 4, 8), (.2, "#0c6a1c"), (.55, "#168a2a"), (.9, "#2ba53c")); rub = sm(.70, .84, noise(c.p, (30, 5, 1), 4, 6)); skin = mix(skin, rgb("#7cc47c"), rub * .4); bare = np.maximum(1 - sm(.050, .056, y), sm(2.544, 2.550, y))      # the wire shows where it was cut
    s.put(c, draw * .0006 * bare - bare * .004 + n * .001, mix(skin, col, bare), mix(.30 + rub * .25, .2 + old * .22, bare), bare, .3)
    L, w, z = .74, .235, .022; pts = []; line = lambda x, a, b, k: [(x * w, q * L) for q in np.linspace(a, b, k)]; rr = w / L
    def arc(cx, cy, r, a0, a1, k): return [(cx * w + math.cos(math.radians(a)) * r * w, cy * L + math.sin(math.radians(a)) * r * w) for a in np.linspace(a0, a1, k)]
    pts = line(.5, .34, .365, 2)[:1] + line(.5, .365, .78, 3) + arc(0, .84, .5, 0, 180, 12) + line(-.5, .76, .24, 4) + arc(-.075, .16, .425, 180, 360, 12) + line(.35, .22, .62, 3) + arc(.03, .685, .32, 0, 180, 11) + line(-.29, .62, .325, 3) + [(-.29 * w, .30 * L)]      # a short step at each end, for the bare wire
    P = []; k = len(pts)
    for i, (x, q) in enumerate(pts): under = sm(.55, .8, i / k); P.append((x, q - L * .5, z + .020 * (1 - under) - .034 * under * sm(.1, .6, (q / L)) + (.5 - q / L) * .06 * (1 - under)))      # the wire springs a little open towards the back
    tube(m, P, .021, 7, c, 0, .16, 0, 2.6, up=(0, 0, 1))
    for q, p, d in ((0, P[0], -1), (k - 1, P[-1], -1)):
        b = len(m.v); ring = m.v[q * 7:q * 7 + 7]; mid = np.mean(ring, 0) + np.array([0, d * .008, 0]); order = range(7) if q == 0 else range(6, -1, -1); order = list(order); m.add([mid] + ring, [[0, 1 + order[(j + 1) % 7], 1 + order[j]] if q == 0 else [0, 1 + order[(j + 1) % 7], 1 + order[j]] for j in range(7)], [[c.uv(.05, .02), c.uv(.06, .03), c.uv(.07, .02)]] * 7)
    return m, s


def peg():
    """A clothes peg of painted wood biting the fold in the middle of the plane, leaning back in the wind."""
    s, m, rnd = Sheet(), Mesh(), np.random.default_rng(5); side, edge, wire = Chart((2, 2, 150, 508), -.02, .24, -.03, .88), Chart((156, 2, 236, 508), 0, .38, -.03, .88), Chart((396, 2, 112, 508), 0, .1, 0, 1.6)
    for c, k in ((side, 3), (edge, 9)):
        class near: p, ring = c.p * [3.4, 1.7, 1], False                       # a small thing, so finer grain
        col, h = wood(near, k, "#ecd2a0", "#dcb87c", "#b98a50", along=1, rings=7, flecks=.12); col = mix(col, rgb("#7d5a34"), sm(.785, .80, c.y) * .55); gray = sm(.4, .8, noise(c.p, (4, 1.6, 1), 4, k + 2)); col = mix(col, rgb("#9a9182"), gray * .38); hair = scratches(c, rnd, 18, .1, .003); col = mix(col, rgb("#7a5a34"), hair * .4)
        wet = sm(.12, .0, c.y) * .35 + np.exp(-((c.y - .335) / .05) ** 2) * .30; col = mix(col, rgb("#4a3420"), wet * (.6 + .4 * noise(c.p, 12, 3, k))); 
        # turquoise paint, thin enough to show the grain, rubbed off at the finger ends, the jaw and in long streaks
        worn = noise(c.p, (34, 5, 1), 5, k + 6) + .30 * sm(.70, .80, c.y) + .22 * sm(.10, .0, c.y); off = sm(.73, .79, worn); coat = ramp(noise(c.p, (5, 3, 1), 4, k + 9), (.2, "#0b7f88"), (.55, "#129ca3"), (.9, "#27b5b8")); coat = coat * (1 + np.clip(h * 14, -.3, .2))[..., None]; coat = mix(coat, rgb("#0a4f57"), wet * .45); coat = mix(coat, rgb("#8fd6d3"), hair * .35 + sm(.66, .73, worn) * (1 - off) * .3)
        s.put(c, h * 1.0 - hair * .002 - off * .003, mix(coat, col, off), mix(.42 + gray * .1, .68 + gray * .12, off), 0, 0, ao=.7)
    n = noise(wire.p, (20, 9, 1), 4, 4); rust = sm(.70, .9, n); col = mix(ramp(n, (0, "#9ba0a6"), (1, "#dfe2e6")), rgb("#7c4526"), rust * .7); s.put(wire, n * .0006, col, .24 + rust * .4, 1 - rust * .8, 0, ao=1)
    # one half, seen from the side: (out from the middle, up), jaw at the bottom
    prof = [(.004, 0), (.004, .10), (.030, .135), (.030, .175), (.004, .21), (.004, .30), (.045, .325), (.045, .355), (.012, .39), (.066, .80), (.118, .80), (.118, .375), (.098, .355), (.098, .325), (.118, .305), (.116, .14), (.056, .0)]; D = .085; b = .010; n = len(prof); lean = math.radians(-34); base = -.045
    def turn(p): x, y, z = p; z += base; return (x, y * math.cos(lean) + z * math.sin(lean), -y * math.sin(lean) + z * math.cos(lean))
    P = np.array(prof); T = np.roll(P, -1, 0) - np.roll(P, 1, 0); inn = np.stack([-T[:, 1], T[:, 0]], -1); inn /= np.linalg.norm(inn, axis=1, keepdims=True); run_ = np.concatenate([[0], np.cumsum(np.linalg.norm(np.roll(P, -1, 0) - P, axis=1))])
    for sx in (1, -1):
        rings = [([(x + a * b * f, z + c * b * f) for (x, z), (a, c) in zip(prof, inn)], y) for f, y in ((1, -D), (0, -D + b), (0, D - b), (1, D))]; V = [turn((x * sx, y, z)) for ring, y in rings for x, z in ring]; F, U = [], []
        for r in range(3):
            for i in range(n):
                j = (i + 1) % n; q = [r * n + i, r * n + j, (r + 1) * n + j, (r + 1) * n + i]; hi = lambda i: prof[i][1]
                if r == 1: across = lambda y: .02 + y + D + (.19 if 9 <= i else 0); steep = abs(prof[j][1] - prof[i][1]) > .02; u = [edge.uv(across(rings[1][1]), hi(i)), edge.uv(across(rings[1][1]), hi(j) + (0 if steep else .03)), edge.uv(across(rings[2][1]), hi(j) + (0 if steep else .03)), edge.uv(across(rings[2][1]), hi(i))]
                else: u = [side.uv(V_x, V_z) for V_x, V_z in (rings[r][0][i], rings[r][0][j], rings[r + 1][0][j], rings[r + 1][0][i])]
                F.append(q if sx > 0 else q[::-1]); U.append(u if sx > 0 else u[::-1])
        m.add(V, F, U)
        # the flat sides, in strips between the inner and the outer line, as a hollow outline does not fan
        cut = [(0, 16), (1, 15), (2, 15), (3, 15), (4, 15), (5, 14), (6, 13), (7, 12), (8, 11), (9, 10)]
        for r in (0, 3):
            VV = V[r * n:r * n + n]; F, U = [], []
            for (a, b2), (c, d) in zip(cut, cut[1:]):
                q = [a, c, d, b2] if b2 != d else [a, c, d]
                if (r == 3) != (sx > 0): q = q[::-1]
                F.append(q); U.append([side.uv(*rings[r][0][i]) for i in q])
            m.add(VV, F, U)
    # the spring: a coil across the middle, its ends reaching round into the outer grooves
    coil = [(math.sin(a) * .040, y, .340 + math.cos(a) * .040) for a, y in zip(np.linspace(math.pi / 2, math.pi / 2 + TAU * 3.5, 29), np.linspace(-.062, .062, 29))]
    out = [(.128, .10, .30), (.130, .02, .342), (.130, -.09, .342), (.105, -.105, .342), (.06, -.10, .34)] ; back = [(-.06, .10, .34), (-.105, .105, .342), (-.130, .09, .342), (-.130, -.02, .342), (-.128, -.10, .30)]
    tube(m, [turn(p) for p in out[1:] + coil + back[:-1]], .0125, 5, wire, 0, .1, 0, 1.6, up=(.1, .2, 1))
    return m, s


def bow():
    """A gift bow: three tiers of satin loops and two cut ends."""
    s, m, rnd = Sheet(), Mesh(), np.random.default_rng(7); c = Chart((2, 2, 300, 508), 0, .17, 0, 1); t = Chart((308, 2, 200, 508), 0, .15, 0, .5)
    for q, k in ((c, 3), (t, 13)):
        col, h, rough, cord = satin(q, "#ee3a44", "#c4101f", "#7c0512", k, "#e3b04c"); y = q.y / q.tall; dark = (np.exp(-y / .10) + (np.exp(-(1 - y) / .10) if q is c else 0)) * .8; pleat = np.sin((q.x / q.wide - .5) * 26) * np.clip(dark * 1.4, 0, 1); s.put(q, h + pleat * .004, col * (1 - np.clip(dark, 0, .82))[..., None], rough, cord * .75, 0, ao=.8)
    def loop(turn, el, L, H, wide, base, k=10, lean=0):
        ca, sa, ce, se = math.sin(turn), math.cos(turn), math.cos(el), math.sin(el); rows, ys = [], []
        for i in range(k + 1):
            v = i / k; r = L * (1 - math.cos(TAU * v)) / 2; w = -H * math.sin(TAU * v) * (r / L + .12) ** .55; out, up = r * ce - w * se, r * se + w * ce; half = wide / 2 * (.36 + .64 * math.sin(math.pi * v) ** .8); row = []
            for q, sag in ((-1, 0), (0, .010), (1, 0)): d = q * half; o = out + sag * ce * math.sin(math.pi * v) + d * lean * math.sin(math.pi * v); row.append((ca * o + sa * d, sa * o - ca * d, max(.004, base + up + sag * se)))
            rows.append(row); ys.append(.02 + v * .96)
        strip(m, rows, c, 0, .17, ys)
    for i in range(7): loop(TAU * i / 7 + .1, math.radians(13), .36, .066, .165, .058, lean=.12)
    for i in range(6): loop(TAU * (i + .5) / 6 + .1, math.radians(38), .31, .062, .155, .068, lean=-.12)
    for i in range(3): loop(TAU * i / 3 + .5, math.radians(66), .235, .062, .145, .085, 9)
    loop(1.2, math.radians(88), .20, .058, .12, .07, 8)
    for a, L in ((math.pi - .42, .50), (math.pi + .5, .46)):
        rows, ys = [], []; ca, sa = math.sin(a), math.cos(a)
        for i in range(7):
            v = i / 6; r = .04 + v * L; row = []
            for q in (-1, 0, 1): e = r - (.06 if q == 0 and i == 6 else 0); z = .030 + .035 * math.sin(v * 5.5 + q * .25) * (.25 + v) + .014 * v; row.append((ca * e + sa * q * .068, sa * e - ca * q * .068, max(z, .006)))
            rows.append(row); ys.append(.01 + v * .47)
        strip(m, rows, t, 0, .15, ys)
    return m, s


def crane():
    """A crane folded from printed paper, wings out."""
    s, m, rnd = Sheet(), Mesh(), np.random.default_rng(9); body, wing, white = Chart((4, 4, 504, 250), -.46, 1.0, -.02, .496), Chart((4, 262, 250, 246), -.01, .50, -.246, .492), Chart((258, 262, 250, 246), -.01, .50, -.246, .492)
    creases = {id(body): [((.13, .10), (.36, .44)), ((-.13, .10), (-.42, .44)), ((.30, .33), (.36, .44)), ((.36, .44), (.49, .36)), ((-.13, .16), (.13, .16)), ((-.13, .10), (0, .015)), ((0, .015), (.13, .10)), ((-.13, .16), (0, .25)), ((0, .25), (.13, .16)), ((.10, .16), (.34, .44)), ((-.10, .16), (-.40, .43))], id(wing): [((0, -.16), (0, .16)), ((.03, 0), (.46, 0)), ((0, .16), (.47, .02)), ((0, -.16), (.47, -.02)), ((.24, -.09), (.24, .09))]}; creases[id(white)] = creases[id(wing)]
    def waves(c, turn, size=.050):
        """Rows of round waves, one behind the other, each of three arcs."""
        x, y = c.x * math.cos(turn) + c.y * math.sin(turn) + 9 * size, -c.x * math.sin(turn) + c.y * math.cos(turn) + 9 * size; best = np.zeros_like(x) - 1
        for k in range(-1, 4):                                                 # the lower row lies in front
            row = np.floor(y / (size * .5)) - k; cx = (np.floor(x / (2 * size) - (row % 2) * .5 + .5) + (row % 2) * .5) * 2 * size; d = np.hypot(x - cx, y - row * size * .5) / size; hit = (d < 1) & (y >= row * size * .5 - 1e-9); best = np.where(hit, d, best)
        return best
    for c, turn in ((body, .0), (wing, math.pi / 2), (white, 0)):
        d = waves(c, turn); aa = c.dx / .05 * .8; line = lambda at, w: 1 - sm(w - aa, w + aa, np.abs(d - at)); ink = np.maximum.reduce([line(.97, .035), line(.68, .032), line(.42, .032), 1 - sm(.15 - aa, .15 + aa, d)]); col, h = fibres(c, "#b3161f", 4, .15); pale = noise(c.p, 30, 3, 8)
        col = mix(col, ramp(pale, (0, "#cf9c3c"), (1, "#f3d58a")), ink * (.86 + .14 * pale)); metal = ink * .8; rough = .55 - ink * .2
        if c is white: col, h = fibres(c, "#f0ebe0", 5, .2); metal, rough = 0, .75
        worn = np.zeros_like(c.x); fold = np.zeros_like(c.x)
        for (ax, ay), (bx, by) in creases[id(c)]:
            ux, uy = bx - ax, by - ay; f = np.clip(((c.x - ax) * ux + (c.y - ay) * uy) / (ux * ux + uy * uy), 0, 1); q = np.hypot(c.x - ax - ux * f, c.y - ay - uy * f); worn = np.maximum(worn, (1 - sm(.001, .0045, q)) * sm(.25, .6, noise(c.p, 40, 3, 31))); fold = np.maximum(fold, np.exp(-(q / .006) ** 2))
        col = mix(col, rgb("#f2e8dc"), worn * (.85 if c is not white else .2)); shade = 1 - .35 * np.exp(-np.maximum(c.x, 0) / .05) if c is not body else 1 - .40 * np.exp(-(((c.x) / .16) ** 2 + ((c.y - .13) / .05) ** 2)) - .25 * sm(.10, .0, c.y); s.put(c, h - fold * .0025, col * shade[..., None], rough, metal * (1 - worn), 0)
    def face(chart, pts, uv): m.add(pts, [list(range(len(pts)))], [[chart.uv(*q) for q in uv]])
    P = lambda pts, chart=body: face(chart, pts, [(p[1], p[2]) for p in pts])
    for x in (1, -1):
        A = lambda *q: [(p[0] * x, p[1], p[2]) for p in (q if x > 0 else q[::-1])]
        rf, rb, kf, kb, k0, top = (.045, .13, .16), (.045, -.13, .16), (.004, .145, .10), (.004, -.145, .10), (.004, 0, .0), (0, 0, .25)
        P(A(rf, rb, kb)); P(A(rf, kb, kf)); P(A(kf, kb, k0)); P(A(rb, rf, top)); P(A(rf, (0, .10, .165), top)); P(A((0, -.10, .165), rb, top))
        # neck, head and tail are folded in two, open towards the body
        for y, y1, z1, tip in ((1, .36, .44, .004), (-1, -.42, .44, .002)):
            q = [(.030, .085 * y, .17), (0, .155 * y, .09), (0, y1, z1), (tip * 2, y1 - .035 * y, z1 - .012)]; P(A(*(q if y > 0 else q[::-1]))); q = [(.018, .070 * y, .185), (.030, .085 * y, .17), (tip * 2, y1 - .035 * y, z1 - .012), (tip, y1 - .05 * y, z1 - .01)]; P(A(*(q if y > 0 else q[::-1])))
        P(A((.010, .318, .395), (.012, .335, .425), (0, .49, .362))); P(A((.012, .335, .425), (0, .362, .447), (0, .49, .362)))
        # the wing: printed above, white below, a crease down its middle and a soft bend
        cols = [(.045, .16, .13, .0), (.15, .262, .112, .010), (.27, .300, .078, .013), (.38, .292, .046, .010), (.47, .262, .010, .004)]
        for chart, lift in ((wing, .004), (white, -.004)):
            rows = [[(cx * x, -w, z + lift), (cx * x, 0, z + lift + r), (cx * x, w, z + lift)] for cx, z, w, r in cols]
            for a, b, ca, cb in zip(rows, rows[1:], cols, cols[1:]):
                for j in (0, 1):
                    q = [a[j], b[j], b[j + 1], a[j + 1]]; uv = [(ca[0], a[j][1] * 1.0), (cb[0], b[j][1]), (cb[0], b[j + 1][1]), (ca[0], a[j + 1][1])]
                    if (x < 0) != (lift < 0): q, uv = q[::-1], uv[::-1]
                    face(chart, q, uv)
        for sy in (1, -1):                                                     # the edge of the paper, thicker than life
            for a, b in zip(cols, cols[1:]): q = [(a[0] * x, a[2] * sy, a[1] - .004), (b[0] * x, b[2] * sy, b[1] - .004), (b[0] * x, b[2] * sy, b[1] + .004), (a[0] * x, a[2] * sy, a[1] + .004)]; face(white, q if (x * sy < 0) else q[::-1], [(.2, .2)] * 4)
    return m, s


def ribbon():
    """Two ends of satin ribbon tied in a knot."""
    s, m = Sheet(), Mesh(); a, b = Chart((2, 2, 150, 508), 0, .15, 0, 1.7), Chart((158, 2, 150, 508), 0, .15, 0, 1.7); k = Chart((314, 2, 196, 196), 0, .2, 0, .2)
    for c, q in ((a, 3), (b, 8)):
        x = c.x / c.wide; col, h, rough, cord = satin(c, "#7fd0f5", "#2c8fd0", "#12507f", q, "#f4f1e6"); pinch = np.exp(-c.y / .09); wear = sm(1.5, 1.7, c.y) * noise(c.p, (120, 3, 1), 2, 6); s.put(c, h + np.sin(x * 40) * pinch * .004, col * (1 - pinch * .6)[..., None] + wear[..., None] * .08, rough, 0, 0, ao=.8)
    col, h, rough, cord = satin(k, "#7fd0f5", "#2c8fd0", "#12507f", 21); fold = np.sin(k.x / .2 * TAU * 3 + noise(k.p, 12, 2, 3) * 3); s.put(k, h + fold * .006, col, rough, 0, 0)
    for c, L, off, tw, z0 in ((a, 1.70, .055, .16, .0), (b, 1.42, -.055, -.22, .012)):
        n = 25; rows, ys = [], []
        for i in range(n + 1):
            v = i / n; y = v * L; w = .062 * (.30 + .70 * sm(0, .11, v)); cx = off * sm(0, .5, v) * 1.3 + .012 * math.sin(v * 9 + off * 40); roll = tw * math.sin(v * 7 + (1 if off > 0 else 3)); z = z0 + .020 * math.sin(v * 11 + off * 30) * sm(0, .2, v); row = []
            for q in (-1, 0, 1): d = q * w; row.append((cx + d * math.cos(roll), -y + (.075 if q == 0 and i == n else 0), z + d * math.sin(roll) + (.008 if q == 0 else 0) * (1 - v)))
            rows.append(row); ys.append(.01 + v * 1.67)
        strip(m, [r[::-1] for r in rows], c, .15, 0, ys)
    ring = lambda q: (k, lambda ang, u: (.01 + .18 * abs(2 * u - 1), .02 + q * .16))
    prof = [(0, .055), (.034, .046), (.050, .014), (.046, -.022), (.026, -.045), (0, -.05)]; V, F, U = [], [], []; seg = 10
    for i, (r, y) in enumerate(prof):
        for j in range(seg): t = TAU * j / seg; f = 1 + .13 * math.cos(3 * t + i); V.append((math.sin(t) * r * f * 1.15, y + .01, math.cos(t) * r * f * .85))
    for i in range(len(prof) - 1):
        for j in range(seg):
            jj = (j + 1) % seg; q = [i * seg + j, i * seg + jj, (i + 1) * seg + jj, (i + 1) * seg + j]; u = lambda jx: .01 + .18 * jx / seg; uv = [(u(j), .02 + i * .032), (u(j + 1), .02 + i * .032), (u(j + 1), .052 + i * .032), (u(j), .052 + i * .032)]
            if prof[i][0] == 0: q, uv = q[1:], uv[1:]
            if prof[i + 1][0] == 0: q, uv = q[:3], uv[:3]
            F.append(q); U.append([k.uv(*p) for p in uv])
    m.add(V, F, U); return m, s


def paperchain():
    """Rings of sugar paper, each glued through the last."""
    s, m, rnd = Sheet(), Mesh(), np.random.default_rng(11); colors = ["#d2232a", "#f2b21b", "#2f9e4f", "#2273c4", "#ee7420", "#d64c93"]; T = 84; charts = [Chart((2, 2 + i * 85, 508, 83), 0, .80, -.045, .09) for i in range(6)]
    for i, c in enumerate(charts):
        col, h = fibres(c, colors[i], 20 + i * 5, .35); lap = sm(.655, .660, c.x + (noise(c.p, 30, 2, i) - .5) * .004); h = h + lap * .006; edge = 1 - sm(.0010, .0035, .045 - np.abs(c.y)); near = np.exp(-(np.minimum(np.abs(c.x - .195), np.abs(c.x - .60)) / .055) ** 2); soft = noise(c.p, (9, 3, 1), 3, 40 + i)
        glue = sm(.6, .75, noise(c.p, 22, 3, 60 + i)) * lap * sm(.8, .7, c.x) * .3; col = mix(col, np.clip(rgb(colors[i]) * 1.5 + .12, 0, 1), edge * .7); s.put(c, h + soft * .006, col * (1 - .35 * near)[..., None] * (1 - .5 * glue)[..., None], .82 - glue, 0, 0, ao=1.2)
    R, seg, n, pitch = .118, 16, 9, .178
    for i in range(n):
        c = charts[i % 6]; tip = math.radians(45 if i % 2 else -45) + rnd.uniform(-.12, .12); rx, ry = R * rnd.uniform(.86, .94), R * 1.02; y0 = -(.095 + i * pitch); half = .042; rows, ys = [], []
        for j in range(seg + 1):
            a = TAU * j / seg; r = 1 + (.045 if j in (0,) else 0) - (.02 if j == seg else 0) + .02 * math.sin(3 * a + i); X, Y = math.sin(a) * rx * r, math.cos(a) * ry * r
            rows.append([(X * math.cos(tip) - q * half * math.sin(tip), y0 + Y, X * math.sin(tip) + q * half * math.cos(tip)) for q in (-1, 1)]); ys.append(j / seg * .79)
        V = [p for r in rows for p in r]; m.add(V, [[j * 2, j * 2 + 1, j * 2 + 3, j * 2 + 2] for j in range(seg)], [[c.uv(ys[j] + .005, -.044), c.uv(ys[j] + .005, .044), c.uv(ys[j + 1] + .005, .044), c.uv(ys[j + 1] + .005, -.044)] for j in range(seg)])
    return m, s


def buttonstring():
    """Odd buttons from the button tin, threaded on a string."""
    s, m, rnd = Sheet(), Mesh(), np.random.default_rng(13); cell = [Chart((2 + (i % 3) * 170, 172 + (i // 3) * 170, 166, 166), -1.04, 2.08, -1.04, 2.08) for i in range(6)]; yarn = Chart((2, 2, 508, 80), 0, 1.8, 0, .1)
    kinds = [("red", 4), ("pearl", 4), ("wood", 2), ("blue", 4), ("yellow", 2), ("green", 4)]; plain = {"red": "#c3161f", "blue": "#1f56b5", "yellow": "#f0ad12", "green": "#2f8a55"}
    for c, (kind, holes) in zip(cell, kinds):
        r = c.r; at = [(.0, .24), (.0, -.24)] if holes == 2 else [(.2, .2), (-.2, .2), (.2, -.2), (-.2, -.2)]; hole = np.minimum.reduce([np.hypot(c.x - a, c.y - b) for a, b in at]); n = noise(c.p, 3, 5, holes + len(kind)); hair = scratches(c, rnd, 26, .7, .014); metal, coat, rough = 0, 1, .22; h = n * .006
        rim = sm(.62, .74, r) * (1 - sm(.90, 1.02, r)); groove = np.exp(-((r - .62) / .025) ** 2)
        if kind == "pearl": w = noise(c.p + noise(c.p, 1.6, 3, 5)[..., None] * .9, (2, 7, 2), 4, 6); col = ramp(w, (.1, "#a9b6b8"), (.35, "#e9e3df"), (.55, "#f1d9dc"), (.75, "#d5e6de"), (1, "#fbf8f0")); rough = .16
        elif kind == "wood": col, hh = wood(c, 14, "#c9975a", "#9c6733", "#5c3517", rings=7); h = h + hh * 2; coat, rough = .3, .42
        else: col = rgb(plain[kind]) * (.82 + .3 * n[..., None])
        if kind == "blue": col = mix(col, rgb("#f3efe2"), (1 - sm(.03, .05, np.abs(r - .8))))
        if kind == "green": groove = np.maximum(groove, sm(.7, .78, r) * (.5 + .5 * np.cos(c.t * 24)) ** 2 * .7)
        inside = 1 - sm(.085, .115, hole); col = mix(col, rgb("#120c08"), np.maximum(inside, groove * .4)); col = mix(col, rgb("#e9dcc4"), hair * .2); s.put(c, h - inside * .12 - groove * .05 + rim * .02, col, rough + hair * .2, metal, coat * (1 - inside), deep=rim * .08)
    th, k = thread_rows(yarn, yarn.y + .0, yarn.x, .1 / 3, 1.5); lint = noise(yarn.p, (60, 200, 1), 3, 6); s.put(yarn, th * .008 + lint * .002, ramp(th * .7 + lint * .4, (0, "#8f7d5c"), (.6, "#e2d3b0"), (1, "#f8f0dc")), .86)
    L, n = 1.62, 22; sizes = [.098, .118, .088, .124, .096, .112, .086]; ys = np.linspace(.17, L - .10, 7); order = [0, 1, 3, 4, 5, 2, 0]
    line = [(.004 * math.sin(i * 1.9), -i / n * L, .018) for i in range(n + 1)]; tube(m, line, .0125, 4, yarn, 0 + .0, .0, 0, 0, up=(0, 0, 1)); keep = len(m.uv) - n * 4
    for i in range(n):
        for j in range(4): m.uv[keep + i * 4 + j] = [yarn.uv(x * 1.8, y * .1) for x, y in ((i / n, j / 4), ((i + 1) / n, j / 4), ((i + 1) / n, (j + 1) / 4), (i / n, (j + 1) / 4))]
    for i, (y, R) in enumerate(zip(ys, sizes)):
        c = cell[order[i]]; seg = 16; tilt = math.radians([18, -24, 14, -16, 26, -20, 12][i]); nod = math.radians([6, -7, 5, -5, 8, -6, 4][i]); spin = [0, math.pi / 4, .0, 0, math.pi / 4, 0, 0][i]; prof = [(0, .012, 0), (.60, .012, .60), (.80, .026, .80), (1, .006, 1.0), (.94, -.018, .93), (0, -.018, 0)]; V, F, U = [], [], []
        for r, z, at in prof:
            for j in range(seg):
                a = TAU * j / seg; X, Y, Z = math.sin(a) * r * R, math.cos(a) * r * R, z + .001; Y, Z = Y * math.cos(nod) - Z * math.sin(nod), Y * math.sin(nod) + Z * math.cos(nod); X, Z = X * math.cos(tilt) - Z * math.sin(tilt), X * math.sin(tilt) + Z * math.cos(tilt); V.append((X, Y - y, Z + .008))
        for k2 in range(len(prof) - 1):
            for j in range(seg):
                jj = (j + 1) % seg; q = [(k2, j), (k2 + 1, j), (k2 + 1, j + 1), (k2, j + 1)]
                if k2 == 0: q = q[:3]
                if k2 == len(prof) - 2: q = [q[0], q[1], q[3]]
                F.append([a * seg + b % seg for a, b in q][::-1]); U.append([c.uv(math.sin(TAU * b / seg + spin) * prof[a][2], math.cos(TAU * b / seg + spin) * prof[a][2]) for a, b in q][::-1])
        m.add(V, F, U)
    return m, s


PAPER = [paperclip, peg, bow, crane, ribbon, paperchain, buttonstring]
TAILS = {"ribbon", "paperchain", "buttonstring"}


def shot(name, folder):
    """From the seat behind, from the side and from the front."""
    from mathutils import Matrix
    tail = name in TAILS; sc = W.stage(1500, 430, (0, -11, 6.2) if tail else (0, -11, 4.6), (0, 0, .25 if tail else .95), 47); R = lambda d: Matrix.Rotation(math.radians(d), 4, "Z"); T = lambda x, y=0, z=0: Matrix.Translation((x, y, z)); S = Matrix.Scale(1.75 if tail else 2.9, 4)
    W.bring(name, [T(-3.0, 1.2, .5) @ R(12) @ S, T(-1.9, -.4, .5) @ R(75) @ S, T(3.6, .6, .5) @ R(-40) @ S] if tail else [T(-2.9) @ R(8) @ S, T(0) @ R(-80) @ S, T(2.9) @ R(148) @ S]); sc.render.filepath = os.path.join(folder, name + ".png"); bpy.ops.render.render(write_still=True)


if __name__ == "__main__": main(PAPER, shot, thin={"bow": True, "crane": True, "ribbon": True, "paperchain": True}, angle={"bow": 85, "ribbon": 85, "paperchain": 85, "buttonstring": 80, "crane": 24, "peg": 40, "paperclip": 80})
