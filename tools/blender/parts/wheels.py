"""Seven sets of wheels made of things from the house, for public/custom/parts.

Run:  OUT=<dir> tools/blend.sh "$PWD/tools/blender/parts/wheels.py" caps,reels [--no-shot]      (glb and a picture of it in <dir>)
      TMPDIR=<dir> python3 tools/blender/parts/wheels.py caps --look                             (only draws the textures, needs no Blender)

A wheel lies on the x axle, radius 1, x from -.5 to .5. Both faces show the same picture (turned, not mirrored, so
print can be read), as a bike is seen from both sides; the tread is one third of the way round, three times, one half mirrored.
Everything finer than the mesh is a height map here: from it come the normals, the dark in the hollows and the wear.
In the game the width is squeezed to about .4 (bike) to 1 (car) of the radius, so depths are drawn a little deep.
"""
import math, os, sys
import numpy as np
try: import bpy
except ImportError: bpy = None

HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.abspath(os.path.join(HERE, "..", "..", "..")); sys.path.insert(0, HERE)
OUT = os.path.join(ROOT, "public", "custom", "parts")
SIZE, OVER, TAU, TILES = 512, 2, 2 * math.pi, 3


# ---------------------------------------------------------------- numbers and noise
def rgb(h):
    c = np.array([int(h[i:i + 2], 16) / 255 for i in (1, 3, 5)]); return np.where(c <= .04045, c / 12.92, ((c + .055) / 1.055) ** 2.4)
def sm(a, b, x): t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)
def mix(a, b, f):
    """Between two numbers or two colours; f is a number or a picture."""
    a, b, f = np.asarray(a, float), np.asarray(b, float), np.asarray(f, float)
    if a.shape[-1:] == (3,) or b.shape[-1:] == (3,): f = f[..., None]
    return a + (b - a) * f
def ramp(x, *stops):
    """A colour for each number: (at, "#hex"), ..."""
    at = [s[0] for s in stops]; c = np.array([rgb(s[1]) for s in stops]); return np.stack([np.interp(x, at, c[:, i]) for i in range(3)], -1)


def value(p, seed):
    q = np.floor(p).astype(np.int64); f = p - q; f = f * f * f * (f * (f * 6 - 15) + 10); out = 0
    for i in range(8):
        d = np.array([i & 1, i >> 1 & 1, i >> 2]); c = q + d; h = (c[..., 0] * 374761393 + c[..., 1] * 668265263 + c[..., 2] * 1440662683 + seed * 1274126177) & 0xffffffff
        h = ((h ^ (h >> 13)) * 1274126177) & 0xffffffff; h = (h ^ (h >> 16)) & 0xffffff
        out = out + h / 0xffffff * np.prod(np.where(d, f, 1 - f), -1)
    return out
def noise(p, scale=1, octaves=4, seed=0, rough=.5):
    """0 to 1, mostly near .5. scale: how many lumps to a unit, one number or three."""
    p = p * np.asarray(scale, float); out, amp, all_ = 0, 1, 0
    for o in range(octaves): out = out + value(p * 2 ** o + 17.3 * o, seed + o) * amp; all_ += amp; amp *= rough
    return np.clip((out / all_ - .5) * 1.5 + .5, 0, 1)


def blur(a, r, wrap=(False, False)):
    """Three box blurs, near enough a round one."""
    r = max(1, int(r))
    for axis in (0, 1):
        for _ in range(3):
            pad = [(0, 0)] * a.ndim; pad[axis] = (r + 1, r); c = np.cumsum(np.pad(a, pad, mode="wrap" if wrap[axis] else "edge"), axis); n = a.shape[axis]
            hi = np.take(c, range(2 * r + 1, 2 * r + 1 + n), axis); lo = np.take(c, range(n), axis); a = (hi - lo) / (2 * r + 1)
    return a


# ---------------------------------------------------------------- the texture sheet
class Chart:
    """A rectangle of the sheet with its own measures. x, y: where each texel is, in units of the thing itself. wide, tall: size in units."""
    def __init__(s, rect, x0, wide, y0, tall, ring=False):
        s.rect, s.ring, s.x0, s.y0, s.wide, s.tall = rect, ring, x0, y0, wide, tall; s.w, s.h = rect[2] * OVER, rect[3] * OVER; s.dx, s.dy = wide / s.w, tall / s.h
        s.x, s.y = np.meshgrid(x0 + (np.arange(s.w) + .5) * s.dx, y0 + (np.arange(s.h) + .5) * s.dy); s.a = (s.x - x0) / wide * TAU
        r = wide / TAU; s.p = np.stack([np.cos(s.a) * r, np.sin(s.a) * r, s.y] if ring else [s.x, s.y, s.x * 0], -1)      # where to ask for noise; a ring closes on itself
        s.r, s.t = np.hypot(s.x, s.y), np.arctan2(s.x, s.y)                                                                  # for faces: from the middle, and round from the top
    def near(s, x, y, reach):
        """The texels round a point: an index for the pictures, and how far each is from the point."""
        i0, i1 = int((x - reach - s.x0) / s.dx), int((x + reach - s.x0) / s.dx) + 1; j0, j1 = max(0, int((y - reach - s.y0) / s.dy)), min(s.h, int((y + reach - s.y0) / s.dy) + 1)
        if not s.ring: i0, i1 = max(0, i0), min(s.w, i1)
        cols, rows = np.arange(i0, i1), np.arange(j0, max(j0, j1)); dx, dy = np.meshgrid(s.x0 + (cols + .5) * s.dx - x, s.y0 + (rows + .5) * s.dy - y); return np.ix_(rows, cols % s.w), dx, dy
    def uv(s, x, y): return ((s.rect[0] + (x - s.x0) / s.wide * s.rect[2]), (s.rect[1] + (y - s.y0) / s.tall * s.rect[3]))   # in texels of the finished sheet


class Sheet:
    def __init__(s, size=SIZE):
        s.size = size; n = size * OVER; s.col, s.pack, s.nrm = np.zeros((n, n, 3)), np.zeros((n, n, 3)), np.zeros((n, n, 3)); s.nrm[..., 2] = 1
    def put(s, c, h, col, rough=.5, metal=0, coat=0, deep=0, ao=1, dent=1):
        """h: height in units. deep: height that the mesh already has, which only darkens. ao: how much the hollows darken."""
        g = [(np.roll(h, -1, k) - np.roll(h, 1, k)) / 2 if (k and c.ring) else np.gradient(h, axis=k) for k in (0, 1)]; n = np.stack([-g[1] / c.dx * dent, -g[0] / c.dy * dent, np.ones_like(h)], -1); n /= np.linalg.norm(n, axis=-1, keepdims=True)
        full, occ = h + deep, 0; unit = (c.dx + c.dy) / 2; wrap = (False, c.ring)
        for r in (2, 5, 12, 28): occ = occ + np.clip((blur(full, r, wrap) - full) / (r * unit), 0, 1.2) * .8
        shade = np.exp(-occ * 1.5 * ao); size = (c.h, c.w); full3 = lambda q: np.broadcast_to(np.asarray(q, float), size)
        x, y, w, hh = (q * OVER for q in c.rect); box = (slice(y, y + hh), slice(x, x + w))
        s.col[box] = np.broadcast_to(col, size + (3,)) * (.22 + .78 * shade[..., None]); s.nrm[box] = n
        s.pack[box] = np.stack([full3(coat) * np.clip(shade * 1.4 - .2, 0, 1), np.clip(full3(rough) + (1 - shade) * .15, .05, 1), full3(metal)], -1)
    def done(s):
        """Down to size. Bumps too fine to keep make the surface duller instead, as they do to the eye."""
        k = s.size; down = lambda a: a.reshape(k, OVER, k, OVER, 3).mean((1, 3)); col, pack, n = down(s.col), down(s.pack), down(s.nrm); L = np.linalg.norm(n, axis=-1); n /= L[..., None]
        pack[..., 1] = np.clip(np.sqrt(pack[..., 1] ** 2 + np.clip(1 - L, 0, .3) * .8), .05, 1); col = np.clip(col, 0, 1); col = np.where(col <= .0031308, col * 12.92, 1.055 * np.maximum(col, 1e-7) ** (1 / 2.4) - .055)
        pack = pack.reshape(k // 2, 2, k // 2, 2, 3).mean((1, 3)); return {"color": col, "pack": pack, "normal": n * .5 + .5}


# ---------------------------------------------------------------- drawing on a chart
def capsule(dx, dy, a, half):
    """How far each point is from a short line through the middle, lying at angle a."""
    u, v = dx * math.cos(a) + dy * math.sin(a), -dx * math.sin(a) + dy * math.cos(a); return np.hypot(np.maximum(np.abs(u) - half, 0), v), u, v
def pits(c, h, rnd, n, lo, hi, deep, where=lambda x, y: True):
    """Little round holes, as in anything baked."""
    for _ in range(n):
        x, y, r = rnd.uniform(c.x0, c.x0 + c.wide), rnd.uniform(c.y0, c.y0 + c.tall), lo + (hi - lo) * rnd.random() ** 3
        if where(x, y): i, dx, dy = c.near(x, y, r * 1.6); d = np.hypot(dx, dy * rnd.uniform(.7, 1.4)) / r; h[i] -= deep * r / hi * (1 - sm(.3, 1.25, d))
def scratches(c, rnd, n, long, width):
    """0 to 1: hairlines, slightly bent."""
    out = np.zeros((c.h, c.w))
    for _ in range(n):
        x, y, a, L = rnd.uniform(c.x0, c.x0 + c.wide), rnd.uniform(c.y0, c.y0 + c.tall), rnd.uniform(0, math.pi), long * rnd.uniform(.3, 1); i, dx, dy = c.near(x, y, L)
        if dx.size: u, v = dx * math.cos(a) + dy * math.sin(a), -dx * math.sin(a) + dy * math.cos(a); out[i] = np.maximum(out[i], (1 - sm(width * .3, width, np.abs(v + u * u * rnd.uniform(-.8, .8)))) * (1 - sm(L * .5, L, np.abs(u))) * rnd.uniform(.3, 1))
    return out
GLYPHS = {"4": [[(.62, -1), (.62, 1), (-.7, -.38), (.95, -.38)]], "0": [[(math.sin(i / 16 * TAU) * .68, math.cos(i / 16 * TAU)) for i in range(17)]], "5": [[(.6, 1), (-.45, 1), (-.55, .15)] + [(math.sin(a) * .62 - .03, math.cos(a) * .6 - .36) for a in np.linspace(-.7, 3.9, 12)]], "3": [[(math.sin(a) * .55, math.cos(a) * .5 + .5) for a in np.linspace(-1.1, 2.9, 9)] + [(math.sin(a) * .62, math.cos(a) * .55 - .45) for a in np.linspace(.2, 4.3, 11)]]}
def digits(x, y, text, size, fat):
    """1 inside the figures, 0 outside; they stand round (0, 0)."""
    d = np.full(x.shape, 9.)
    for k, ch in enumerate(text):
        ox = (k - (len(text) - 1) / 2) * size * 1.75
        for line in GLYPHS[ch]:
            for (ax, ay), (bx, by) in zip(line, line[1:]):
                ax, ay, bx, by = ax * size + ox, ay * size, bx * size + ox, by * size; ux, uy = bx - ax, by - ay; f = np.clip(((x - ax) * ux + (y - ay) * uy) / (ux * ux + uy * uy + 1e-9), 0, 1); d = np.minimum(d, np.hypot(x - ax - ux * f, y - ay - uy * f))
    return 1 - sm(fat - .006, fat + .006, d)


# ---------------------------------------------------------------- meshes
class Mesh:
    def __init__(s): s.v, s.f, s.uv, s.flat = [], [], [], []
    def add(s, verts, faces, uvs, flat=False):
        """uvs: for each face, a (u, v) in texels for each corner."""
        b = len(s.v); s.v += [tuple(p) for p in verts]; s.f += [[b + i for i in f] for f in faces]; s.uv += uvs; s.flat += [flat] * len(faces)
    def tris(s): return sum(len(f) - 2 for f in s.f)


FACE, BAND, SIDE = (2, 110, 400, 400), (0, 2, 512, 104), (406, 112, 104, 396)   # on the sheet: the face, the tread, and a column for small things
def face_chart(): return Chart(FACE, -1.02, 2.04, -1.02, 2.04)
def band_chart(wide): return Chart(BAND, 0, TAU / TILES, 0, wide, ring=True)   # y is the distance from the middle of the tread
def side_chart(wide, tall, rect=SIDE): return Chart(rect, 0, wide, 0, tall)


def lathe(mesh, rows, seg, face=None, band=None, wave=None, both=True, turn=0, shift=.5):
    """rows from the hub outwards and round to the middle of the tread: (radius, x, at) with `at` the radius on the picture of the face, or ("b",) for the tread, or a chart and a place on it.
    shift: how far, in thirds of the way round, the far half of the tread is turned, so that nobody sees a mirror picture.
    A row with two places ends one picture and starts the next. wave(row, angle) is added to the radius."""
    for side in (1, -1) if both else (1,):
        V, index = [], []
        for k, (r, x, *_) in enumerate(rows):
            n = 1 if r == 0 else seg; index.append([len(V) + (j % n) for j in range(seg)])
            for j in range(n): t = TAU * (j + turn) / seg; q = r + (wave(k, t) if wave else 0); V.append((x * side, math.sin(t) * q * side, math.cos(t) * q))    # the far face is the near one turned round the z axis
        F, U = [], []
        def place(k, j, first, j0):
            r, x, *at = rows[k]; q = at[-1] if first else at[0]; t = TAU * (j + turn) / seg
            if q == "b": return (lambda o: band.uv((side * j / seg * TILES + o - math.floor(side * (j0 + .5) / seg * TILES + o)) * band.wide, x))(0 if side > 0 else shift)
            if isinstance(q, tuple): return q[0].uv(*q[1](t, j / seg))
            return face.uv(math.sin(t) * q, math.cos(t) * q)
        for k in range(len(rows) - 1):
            for j in range(seg):
                a, b, c, d = (k, j), (k, j + 1), (k + 1, j + 1), (k + 1, j); quad = [a, b, c, d]
                if rows[k][0] == 0: quad = [a, c, d]
                if rows[k + 1][0] == 0: quad = [a, b, c]
                F.append([index[i][m % seg] for i, m in quad]); U.append([place(i, m, i == k, j) for i, m in quad])
        mesh.add(V, F, U)


def tube(mesh, pts, radius, sides, chart, x0, x1, y0, y1, up=(1, 0, 0), flat=1, close=False, open_=False, wrap=1):
    """A wire along points. Round it the picture runs from x0 to x1, along it from y0 to y1. flat: how thick it is across `up`, against its width."""
    P = [np.array(p, float) for p in pts]; V, F, U = [], [], []; n = len(P); up = np.array(up, float); rad = radius if callable(radius) else lambda q: radius
    for i, p in enumerate(P):
        t = P[(i + 1) % n if close else min(i + 1, n - 1)] - P[(i - 1) % n if close else max(i - 1, 0)]; t /= np.linalg.norm(t); a = np.cross(t, up); a /= np.linalg.norm(a) + 1e-9; b = np.cross(a, t)
        for j in range(sides): q = (j / sides if not open_ else j / (sides - 1) * wrap) * TAU; V.append(p + (a * math.cos(q) + b * math.sin(q) * flat) * rad(i / (n - 1)))
    m = sides if not open_ else sides - 1
    for i in range(n if close else n - 1):
        for j in range(m):
            k = (i + 1) % n; F.append([i * sides + j, k * sides + j, k * sides + (j + 1) % sides, i * sides + (j + 1) % sides])
            u = lambda jj: x0 + (x1 - x0) * jj / m; w = lambda ii: y0 + (y1 - y0) * ii / (n if close else n - 1); U.append([chart.uv(u(j), w(i)), chart.uv(u(j), w(i + 1)), chart.uv(u(j + 1), w(i + 1)), chart.uv(u(j + 1), w(i))])
    mesh.add(V, F, U)


# ---------------------------------------------------------------- the wheels
def thread_rows(c, across, along, pitch, twist):
    """Thread lying side by side: height 0 to 1, and 0 to 1 for the light on each twisted strand."""
    f = across / pitch; d = (f - np.floor(f) - .5) * 2; round_ = np.sqrt(np.clip(1 - d * d, 0, 1)); return round_ * (.82 + .18 * np.cos((along / pitch / twist + d * .35) * TAU)), np.floor(f)


def buttons():
    """Two big horn coat buttons back to back, sewn together through their four holes."""
    s, m, rnd = Sheet(), Mesh(), np.random.default_rng(3); f, b, t = face_chart(), band_chart(.34), side_chart(.26, .99)
    def horn(c, seed=5):
        w = np.stack([noise(c.p, 1.6, 3, seed + i) for i in range(3)], -1) - .5; q = c.p + w * .7; streak = noise(q, (2.2, 9, 2.2) if not c.ring else (6, 6, 5), 5, seed + 9, .55); fine = noise(q, (6, 40, 6) if not c.ring else (30, 30, 8), 3, seed + 3)
        x = np.clip(.47 + (streak - .5) * .5 + (fine - .5) * .16, 0, 1); return ramp(x, (.1, "#4a210c"), (.32, "#74380f"), (.48, "#9a5118"), (.62, "#bb6d24"), (.78, "#d69243"), (.95, "#ecc383")), x
    col, x = horn(f); hole = np.zeros_like(f.r) + 9; h = noise(f.p, 9, 3, 2) * .004
    for i in range(4): a = math.pi / 4 + i * math.pi / 2; hole = np.minimum(hole, np.hypot(f.x - math.sin(a) * .27, f.y - math.cos(a) * .27))
    h = h - .22 * (1 - sm(.085, .115, hole)) + .012 * np.exp(-((hole - .14) / .022) ** 2); ring = np.exp(-((f.r - .56) / .020) ** 2); h = h - ring * .022
    mill = .5 + .5 * np.cos(f.t * 54); edge = sm(.9, .95, f.r); h = h - edge * mill ** 3 * .035; hair = scratches(f, rnd, 60, .5, .005); h = h - hair * .003
    col = mix(col, rgb("#120803"), np.clip((1 - sm(.085, .115, hole)) + ring * .75 + edge * mill ** 3 * .55, 0, 1)); col = mix(col, rgb("#d9c3a0"), hair * .12); dust = sm(.5, .8, noise(f.p, 5, 4, 8)); s.put(f, h, col, .2 + dust * .13 + hair * .2, 0, 1 - (1 - sm(.09, .12, hole)), deep=mix(0, .2, sm(.42, .75, f.r)) * (1 - sm(.85, 1, f.r) * .5))
    # the edge: milled, with the sewing thread wound into the gap between the two
    col, x = horn(b, 25); gap = 1 - sm(.075, .09, b.y); mill = .5 + .5 * np.cos(b.a * 54 / TILES); cut = mill ** 3 * sm(.12, .17, b.y); h = -cut * .04 - gap * .06; th, k = thread_rows(b, b.y + .004 * np.sin(b.a * 5), b.x, .026, 1.3); h = h + th * gap * .02
    col = mix(col, rgb("#120803"), cut * .6); lint = noise(b.p, 40, 2, 4); yarn = ramp(th * .8 + lint * .3, (0, "#6b5c44"), (.6, "#d8c7a2"), (1, "#f4ead0")); col = mix(col, yarn, gap); s.put(b, h, col, mix(.24, .85, gap), 0, 1 - gap)
    th, k = thread_rows(t, t.x, t.y, .026, 1.4); lint = noise(t.p, 45, 3, 6); h = th * .012 + lint * .003; s.put(t, h, ramp(th * .75 + lint * .35, (0, "#7a6a4e"), (.6, "#dccba6"), (1, "#f7eed8")), .86)
    rows = [(0, .27, 0), (.47, .29, .47), (.62, .42, .62), (.79, .5, .78), (.93, .43, .93), (1, .30, 1.0, "b"), (.99, .09, "b"), (.93, .06, "b"), (.93, 0, "b")]; lathe(m, rows, 42, f, b)
    for side in (1, -1):
        for q in (0, 1):
            a = math.pi / 4 + q * math.pi / 2; pts = [(side * (.285 + z + q * .03 * (abs(d) < .3)), side * math.sin(a) * d, math.cos(a) * d) for d, z in ((-.275, -.10), (-.235, .05), (0, .085), (.235, .05), (.275, -.10))]
            tube(m, pts, .082, 6, t, 0, .26, 0 + .0, .5, up=(side, 0, 0), flat=.55)
    return m, s


def caps():
    """Two bottle caps edge to edge, printed with a slice of orange, held by a screw."""
    s, m, rnd = Sheet(), Mesh(), np.random.default_rng(8); f, b, t = face_chart(), band_chart(.37), side_chart(.26, .99); N = 21
    sea, dark, cream = rgb("#0d6f7a"), rgb("#0a4b57"), rgb("#f2e6c6")
    steel = lambda c, seed: ramp(noise(c.p, (30, 30, 30), 3, seed), (0, "#8e9196"), (1, "#d5d8dc"))
    def worn(c, col, where, seed, hair):
        """Enamel rubbed off to the tin, with a rusty line round the older spots."""
        n = noise(c.p, 16, 5, seed) + where; bare = sm(.90, .93, n); old = sm(.85, .90, n) * (1 - bare); bare = np.maximum(bare, sm(.6, .8, hair) * .8); col = mix(col, rgb("#5b4a3a"), old * .5); return mix(col, steel(c, seed + 1), bare), bare
    r = f.r; seg = np.abs(((f.t / TAU * 9) % 1) - .5) * 2; pulp = noise(np.stack([f.t * 9, f.r * 3.2, f.r * 0], -1), (1.6, 1.1, 1), 4, 5)                  # nine segments of juicy fibres, running outwards
    wedge = sm(.0, .1, (1 - seg) * r * .55 - .006 + .02) * sm(.1, .13, r) * (1 - sm(.50, .53, r)); wedge = np.clip(sm(.02, .035, (1 - seg) * r * .349) * sm(.13, .16, r) * (1 - sm(.475, .5, r + seg ** 4 * .035)), 0, 1)
    col = mix(sea, dark, noise(f.p, 3, 3, 1) * .5); col = mix(col, cream, (1 - sm(.605, .612, r))); col = mix(col, rgb("#e2700c"), (1 - sm(.575, .582, r))); col = mix(col, cream, 1 - sm(.525, .532, r)); col = mix(col, ramp(pulp, (.2, "#e8730a"), (.5, "#f6951c"), (.85, "#ffc24a")), wedge)
    dots = np.hypot(((f.t / TAU * 48) % 1 - .5) * TAU / 48 * .69, r - .69); col = mix(col, cream, 1 - sm(.012, .017, dots))
    hair = scratches(f, rnd, 60, .42, .006); fl = np.cos(f.t * N); skirt = sm(.80, .98, r); col, bare = worn(f, col, sm(.70, .8, r) * (1 - sm(.80, .87, r)) * .17 + skirt * np.clip(fl, 0, 1) * .10 - .03, 14, hair)
    grime = np.clip(-fl, 0, 1) * skirt * .28 + sm(.55, .8, noise(f.p, 4, 5, 3)) * .22; col = mix(col, rgb("#2b2118"), grime * .7)
    dents = noise(f.p, 3.2, 2, 9) * .05; h = dents - bare * .004 - hair * .004 + (np.exp(-((r - .735) / .02) ** 2) * -.012) + fl * skirt * .012
    s.put(f, h, col, mix(.28, .34, bare) + grime * .4, bare * .95, (1 - bare) * (1 - grime), deep=-sm(.78, 1, r) * .12 - (1 - fl) * skirt * .022)
    fl = np.cos(b.a * N / TILES); y = b.y; col = mix(sea, dark, noise(b.p, 3, 3, 2) * .5); hair = scratches(b, rnd, 14, .3, .006); lip = 1 - sm(.045, .06, y); col, bare = worn(b, col, .16 * np.clip(fl, 0, 1) * (1 - sm(.1, .32, y)) + (1 - sm(.05, .12, y)) * .25, 33, hair); bare = np.maximum(bare, lip)
    col = mix(col, steel(b, 40), lip); grime = np.clip(-fl, 0, 1) ** 1.5 * (1 - sm(.2, .36, y)) * .45 + sm(.55, .8, noise(b.p, 4, 5, 6)) * .2; col = mix(col, rgb("#231a12"), np.clip(grime * .8 + (1 - sm(.012, .022, y)), 0, 1))
    h = noise(b.p, 4, 2, 9) * .02 - bare * .004 + fl * .014 * (1 - sm(.15, .35, y)) - (1 - sm(.01, .024, y)) * .05; s.put(b, h, col, mix(.3, .32, bare) + grime * .4, bare * .95 * (1 - grime * .8), (1 - bare) * (1 - grime), deep=(1 - y) * .1 + fl * .025 * (1 - sm(.1, .35, y)))
    # the screw: a round brass head with a cross in it, brushed by its turning
    c = side_chart(.32, .32, (406, 112, 104, 104)); x, y = c.x - .16, c.y - .16; r = np.hypot(x, y); cross = np.minimum(np.maximum(np.abs(x) - .018, np.abs(y) - .085), np.maximum(np.abs(y) - .018, np.abs(x) - .085)); slot = 1 - sm(-.004, .008, cross)
    turned = noise(np.stack([r, r * 0, r * 0], -1), 90, 2, 5); s.put(c, turned * .003 - slot * .06 - sm(.128, .134, r) * .03, mix(ramp(turned, (0, "#a8792f"), (1, "#dcae5a")), rgb("#1a1108"), np.maximum(slot * .75, sm(.14, .16, r) * .5)), .26 + slot * .4, 1 - slot * .6)
    rows = [(0, .43, 0), (.72, .445, .70), (.80, .44, .78), (.875, .385, .88), (.925, .28, 1.0, "b"), (.962, .06, "b"), (.945, .02, "b"), (.93, 0, "b")]; amp = [0, 0, 0, .006, .026, .038, .03, .02]; lathe(m, rows, 42, f, b, wave=lambda k, a: amp[k] * math.cos(a * N))
    at = lambda q: (c, lambda a, u: (.16 + math.sin(a) * q, .16 + math.cos(a) * q)); lathe(m, [(0, .5, at(0)), (.09, .485, at(.085)), (.13, .425, at(.135))], 12)
    return m, s


def wood(c, seed, light="#e3c08a", mid="#c99a5c", dark="#8f5e2c", along=0, rings=16, flecks=.25):
    """Grain running along x (0) or y (1): warped year rings, pores and a soft shine. Colour and height."""
    p = c.p if not along else c.p[..., [1, 0, 2]]; w = noise(p, (1.1, 2.2, 1.1), 3, seed) - .5; g = p[..., 1] * rings + w * 7 + noise(p, (2.5, 9, 9), 3, seed + 1) * 1.3; k = g - np.floor(g); year = k ** 2.2 * (1 - sm(.92, 1, k)); fib = noise(p, (7, 110, 110), 3, seed + 2); big = noise(p, 2.4, 2, seed + 4)
    pore = sm(.70, .78, noise(p, (14, 120, 120), 2, seed + 5)); v = np.clip(.22 + year * .5 + (fib - .5) * .42 + (big - .5) * .3, 0, 1); return mix(ramp(v, (0, light), (.45, mid), (1, dark)), rgb(dark) * .6, pore * flecks), -year * .004 + fib * .004 - pore * .012 * flecks


def reels():
    """A wooden cotton reel with its paper label, wound full of red thread that rolls on the road."""
    s, m, rnd = Sheet(), Mesh(), np.random.default_rng(4); f, b, t = face_chart(), band_chart(.31), side_chart(.26, .99)
    col, h = wood(f, 7); r = f.r; turned = noise(np.stack([r, r * 0, r * 0], -1), 60, 3, 3); h = h + turned * .004 - np.exp(-((r - .86) / .012) ** 2) * .025 - np.exp(-((r - .80) / .006) ** 2) * .012; col = mix(col, rgb("#5e3a18"), np.clip(np.exp(-((r - .86) / .013) ** 2) * .7 + np.exp(-((r - .80) / .008) ** 2) * .4, 0, 1)); col = col * (.9 + turned[..., None] * .2)
    tear = noise(f.p, 14, 4, 6) * .03; label = sm(.225, .232, r - tear * .5) * (1 - sm(.63, .637, r + tear)); paper = ramp(noise(f.p, 5, 5, 11), (.2, "#cdb68a"), (.55, "#eadcb8"), (.9, "#f5ecd2")); ink = rgb("#a8201c"); line = lambda a, w: 1 - sm(w, w + .006, np.abs(r - a))
    print_ = np.maximum.reduce([line(.575, .038), line(.51, .005), line(.265, .014), digits(f.x, f.y - .392, "40", .082, .023), digits(-f.x, -f.y - .392, "40", .082, .023)])
    star = np.abs(((f.t / TAU * 5) % 1) - .5); side = np.abs(f.x); lines = (1 - sm(.007, .013, np.abs((f.y % .05) - .025))) * sm(.30, .31, side) * (1 - sm(.47, .48, r)) * (np.abs(f.y) < .15) * (noise(np.stack([f.x, np.floor(f.y / .05), f.x * 0], -1), (26, 3.7, 1), 1, 2) > .36)   # small print
    print_ = np.maximum(print_, lines * .8) * (.72 + .28 * noise(f.p, 60, 2, 9)); col = mix(col, mix(paper, ink, print_), label); h = mix(h, .008 + noise(f.p, 30, 3, 2) * .003, label)
    hole = 1 - sm(.165, .185, r); col = mix(col, rgb("#1d1108"), hole); hair = scratches(f, rnd, 50, .3, .006); col = mix(col, rgb("#6b4a28"), hair * .35 * (1 - label)); s.put(f, h - hair * .003 - hole * .1, col, mix(.42, .8, label) + (turned - .5) * .1, 0, .35 * (1 - label) * (1 - hole))
    # thread: one layer lies under the other, slanting both ways, so the middle makes a herringbone
    def layer(n, pitch, seed): return thread_rows(b, b.y * 1 + n * pitch * b.a / TAU, b.x, pitch, 1.1)
    low, kl = layer(9, .031, 1); top, kt = layer(-7, .031, 2); over = sm(.50, .56, noise(b.p, (4, 4, 5), 2, 21) * .75 + .25 * value(np.stack([kt % 7, kt * 0, kt * 0], -1) * 3.1, 4)); h = low * .014; h = np.where(over > .5, np.maximum(h, .012 + top * .014), h); th = np.where(over > .5, top, low); kk = np.where(over > .5, kt % 7, kl % 9 + 20)
    tone = value(np.stack([kk, kk * 0, kk * 0], -1) * 5.7, 3); fuzz = noise(b.p, 55, 2, 5); col = ramp(np.clip(th * .62 + tone * .2 + fuzz * .22, 0, 1), (0, "#4a0508"), (.45, "#a3131b"), (.8, "#d3262c"), (1, "#ee5a52")); hairs = scratches(b, rnd, 34, .1, .004); col = mix(col, rgb("#f07f74"), hairs * .3); s.put(b, h + hairs * .004, col, .72 - th * .1, 0, 0, deep=-(sm(.22, .31, b.y)) * .06)
    # the flange's edge and its back, plain wood
    col, h = wood(t, 12, along=0, rings=40); s.put(t, h, col * .92, .5, 0, .3)
    ring = lambda v: (t, lambda a, u: (v, (u * 3 % 1.0001) * .99 if u < 1 else .99))
    def edge(v): return (t, lambda a, u: (v, .02 + .95 * abs((u * 6) % 2 - 1)))
    rows = [(0, .30, 0), (.17, .30, .165), (.185, .49, .19), (.85, .5, .84), (.925, .455, 1.0, edge(.05)), (.935, .36, edge(.16)), (.90, .315, edge(.25), "b"), (.975, .27, "b"), (1, .16, "b"), (1, 0, "b")]; lathe(m, rows, 42, f, b, shift=0)
    return m, s


def biscuits():
    """Two round biscuits with cream between them and a hole that shows the jam."""
    s, m, rnd = Sheet(), Mesh(), np.random.default_rng(6); f, b = face_chart(), band_chart(.42)
    crumb = lambda c, k: noise(c.p, 26, 4, k, .65); r, t = f.r, f.t; rays = np.abs(((t / TAU * 16) % 1) - .5) * 2
    leaf = np.hypot(((t / TAU * 12) % 1 - .5) * TAU / 12 * r / (.062 + (r - .55) * .10), (r - .555) / .155); petal = np.sqrt(np.clip(1 - leaf ** 2, 0, 1)); vein = (1 - sm(.004, .012, np.abs(((t / TAU * 12) % 1 - .5) * TAU / 12 * r))) * sm(.0, .5, petal)
    h = crumb(f, 3) * .020 + noise(f.p, 6, 3, 1) * .02 + petal * .034 - vein * .014 - np.exp(-((r - .765) / .016) ** 2) * .030 - np.exp(-((r - .33) / .013) ** 2) * .018
    dock = np.hypot((((t / TAU * 12 + .5) % 1) - .5) * TAU / 12 * r, r - .64); h = h - (1 - sm(.016, .028, dock)) * .07; notch = (.5 + .5 * np.cos(t * 36)) ** 2 * sm(.84, .93, r); h = h - notch * .026
    pits(f, h, rnd, 620, .004, .017, .02, lambda x, y: .27 < math.hypot(x, y)); toast = noise(f.p, 3.2, 5, 8); bake = np.clip(.32 + (toast - .5) * .75 + sm(.70, 1, r) * .34 - petal * .10 + (crumb(f, 5) - .5) * .35 + (blur(h, 6) - h) * 9 + (1 - sm(.24, .33, r)) * .25, 0, 1)
    col = ramp(bake, (0, "#efc98a"), (.3, "#dda55c"), (.58, "#c07f38"), (.8, "#96571f"), (1, "#5e3110")); rough = .82 - crumb(f, 7) * .1; coat = np.zeros_like(r); jam = 1 - sm(.205, .225, r)
    sugar = np.zeros_like(r)
    for _ in range(170):
        a, q, z = rnd.uniform(0, TAU), rnd.uniform(.3, .95), rnd.uniform(.007, .013); i, dx, dy = f.near(math.sin(a) * q, math.cos(a) * q, .03); k = 1 - sm(z * .8, z, np.maximum(np.abs(dx + dy * .3), np.abs(dy - dx * .3))); sugar[i] = np.maximum(sugar[i], k)
    h = h + sugar * .010; col = mix(col, rgb("#fff4dc"), sugar * .75); rough = mix(rough, .22, sugar); wob = noise(f.p, 7, 3, 12); col = mix(col, ramp(wob, (.2, "#5d0410"), (.6, "#a30d1c"), (1, "#d42a2c")), jam); h = mix(h, wob * .035, jam); rough, coat = mix(rough, .12, jam), jam
    s.put(f, h, col, rough, 0, coat, deep=-jam * .06, ao=.85)
    y = b.y; cream = 1 - sm(.185, .195, y + (noise(b.p, 9, 3, 4) - .5) * .03); notch = (.5 + .5 * np.cos(b.a * 36 / TILES)) ** 2; h = crumb(b, 13) * .03 + noise(b.p, 7, 3, 1) * .02 - notch * .035 * sm(.2, .26, y); pits(b, h, rnd, 420, .004, .017, .022)
    bake = np.clip(.50 + (noise(b.p, 3.2, 5, 28) - .5) * .7 + (crumb(b, 15) - .5) * .4 + (blur(h, 6, (False, True)) - h) * 9, 0, 1); col = ramp(bake, (0, "#efc98a"), (.3, "#dda55c"), (.58, "#c07f38"), (.8, "#96571f"), (1, "#5e3110"))
    swirl = noise(b.p, (3, 3, 22), 3, 17); swirl = .5 + (swirl - .5) * sm(0, .05, y); hc = swirl * .02 + noise(b.p, 30, 2, 2) * .004; white = ramp(swirl, (.1, "#ecd29a"), (.5, "#fae9bd"), (.9, "#fff7de")); bits = np.zeros_like(y)
    for _ in range(70): q = rnd.uniform(.004, .011); i, dx, dy = b.near(rnd.uniform(0, b.wide), rnd.uniform(.02, .19), .03); bits[i] = np.maximum(bits[i], 1 - sm(q * .7, q, np.hypot(dx, dy * rnd.uniform(.7, 1.3))))
    white = mix(white, rgb("#b87a3a"), bits * .7); s.put(b, mix(h, hc + bits * .01, cream), mix(col, white, cream), mix(.85, .5, cream), 0, cream * .15, deep=-cream * .03, ao=.8)
    rows = [(0, .415, 0), (.215, .40, .21), (.25, .475, .255), (.86, .5, .84), (.96, .455, .94), (1, .36, 1.0, "b"), (.985, .22, "b"), (.925, .185, "b"), (.945, .07, "b"), (.945, 0, "b")]; lathe(m, rows[:-1] + [rows[-1]], 42, f, b)
    return m, s


def records():
    """A little vinyl record on each side of a rubber tyre."""
    s, m, rnd = Sheet(), Mesh(), np.random.default_rng(9); f, b = face_chart(), band_chart(.36); r, t = f.r, f.t
    gaps = sum(np.exp(-((r - q) / .008) ** 2) for q in (.475, .585, .705)); groove = np.sin(r / .0165 * TAU); plays = np.sin(r / .0165 * TAU / 5.3 + np.sin(t * 3) * .2); vinyl = sm(.43, .44, r) * (1 - sm(.80, .81, r)); live = vinyl * (1 - np.clip(gaps, 0, 1))
    hair = scratches(f, rnd, 70, .5, .005); dust = sm(.6, .85, noise(f.p, 5, 5, 3)); specks = sm(.90, .94, noise(f.p, 70, 2, 4)); h = live * (groove * .0011 + plays * .0011) - hair * .002; tone = noise(np.stack([r, r * 0, r * 0], -1), 42, 3, 8)
    col = ramp(tone * .8 + dust * .15, (0, "#070708"), (.6, "#111114"), (1, "#1f1f24")); col = mix(col, rgb("#8b857a"), np.clip(hair * .3 + specks * .35 + dust * .05, 0, 1)); rough = .2 + live * .12 + dust * .12 + hair * .2
    # the label: two colours, a big 45, a few lines of small print
    lab = 1 - sm(.375, .381, r); low = 1 - sm(-.045, -.039, f.y); fibre = noise(f.p, 40, 3, 6); c = mix(rgb("#f0a81c"), rgb("#c8321c"), low); c = mix(c, rgb("#f6ead0"), (1 - sm(.012, .017, np.abs(f.y + .042)))); c = mix(c, rgb("#f6ead0"), 1 - sm(.006, .011, np.abs(r - .345))); black = digits(f.x, f.y - .165, "45", .062, .016)
    line = np.floor((f.y + .30) / .062); words = (noise(np.stack([f.x + line * 3.7, line * 1.9, f.x * 0], -1), (20, 1, 1), 1, 5) > .36) * (1 - sm(.008, .012, np.abs((f.y + .30) % .062 - .031))) * (np.abs(f.x) < .21 - (1 - line) * .035) * (line >= 0) * (line < 3); c = mix(c, rgb("#1a120c"), black * .92); c = mix(c, rgb("#fbeed2"), words * .9); c = c * (.86 + fibre[..., None] * .2)
    col = mix(col, c, lab); rough = mix(rough, .6, lab); h = mix(h, .004 + fibre * .002, lab); rim = np.exp(-((r - .405) / .012) ** 2); h = h + rim * .006
    pin = 1 - sm(.058, .064, r); col = mix(col, ramp(noise(f.p, 60, 2, 2), (0, "#a9adb3"), (1, "#e6e9ed")), pin); rough = mix(rough, .2, pin)
    rubber = sm(.815, .822, r); worn = noise(f.p, 8, 5, 21); rc = mix(rgb("#17171a"), rgb("#55504a"), sm(.5, .85, worn) * .5); rib = .5 + .5 * np.cos(t * 60); hr = -np.exp(-((r - .87) / .008) ** 2) * .02 - rib ** 4 * sm(.90, .93, r) * .03; col = mix(col, rc * (1 - (rib ** 4 * sm(.90, .93, r) * .6)[..., None]), rubber); rough = mix(rough, .78, rubber); h = mix(h, hr + worn * .003, rubber)
    s.put(f, h, col, rough, pin, (1 - rubber) * (1 - lab) * (1 - pin) * (1 - dust * .4), deep=-(1 - sm(.80, .82, r)) * .05 + pin * .04)
    y = b.y; k = b.a * 20 / TILES / TAU * 1; k = b.a / TAU * 20 + 0 ; cut = np.abs(((b.a / TAU * 20 + y * 2.6) % 1) - .5) * 2; slot = (1 - sm(.18, .30, cut)) * sm(.045, .06, y); mid = 1 - sm(.012, .022, y); worn = noise(b.p, 8, 5, 22); h = -np.maximum(slot, mid) * .06 + worn * .006; dusty = sm(.45, .8, noise(b.p, 5, 5, 23)) * (1 - np.maximum(slot, mid))
    s.put(b, h, mix(mix(rgb("#1b1b1e"), rgb("#6a6259"), dusty * .42), rgb("#060606"), np.maximum(slot, mid) * .8), .84 - worn * .08)
    rows = [(0, .47, 0), (.055, .455, .06), (.06, .40, .068), (.375, .405, .378), (.80, .40, .80), (.845, .455, .845), (.92, .48, .915), (.985, .42, .97), (1, .33, 1.0, "b"), (1, 0, "b")]; lathe(m, rows, 42, f, b)
    return m, s


def doughnuts():
    """Ring doughnuts with pink icing and sprinkles; a turned wooden knob fills the hole."""
    s, m, rnd = Sheet(), Mesh(), np.random.default_rng(12); f, b = face_chart(), band_chart(.24); r, t = f.r, f.t
    crust = lambda c, k: noise(c.p, 20, 4, k, .6); lump = noise(f.p, 3.5, 3, 2); drip = (noise(np.stack([np.sin(t) * 1.6, np.cos(t) * 1.6, t * 0], -1), 1.7, 3, 5) - .5) * .15; drip2 = (noise(np.stack([np.sin(t), np.cos(t), t * 0], -1), 3, 2, 15) - .5) * .06; iced = (1 - sm(.875, .885, r + drip)) * sm(.285, .295, r + drip2); edge = np.minimum(.88 - r - drip, r + drip2 - .29)
    h = crust(f, 3) * .016 + lump * .02; tan = np.clip(.45 + (noise(f.p, 4, 5, 8) - .5) * .8 + (crust(f, 4) - .5) * .35 - sm(.93, 1, r) * .1, 0, 1); dough = lambda v: ramp(v, (0, "#eec98c"), (.35, "#d8a05a"), (.65, "#b9722f"), (1, "#7b4316")); col = dough(tan); rough = .62 + crust(f, 6) * .15; pits(f, h, rnd, 300, .004, .016, .02)
    swell = np.sqrt(np.clip(edge / .05, 0, 1) * (2 - np.clip(edge / .05, 0, 1))); hi = .045 * swell + lump * .028 + noise(f.p, 8, 2, 14) * .008; h = np.where(iced > .5, hi, h); sheen = noise(f.p, 5, 4, 24); pink = ramp(sheen * .6 + swell * .4, (.1, "#d4457c"), (.5, "#ee6f9f"), (.95, "#f79dbd")); col = mix(col, pink, iced); rough = mix(rough, .2 + sheen * .08, iced); coat = iced * .9
    colors = [rgb(q) for q in ("#fff6e2", "#f7c21d", "#2e9fd6", "#58b947", "#e23b2a", "#6a3fb0", "#f47b1c")]; put, tries = [], 0
    while len(put) < 92 and tries < 4000:                                       # sprinkles never lie inside one another
        tries += 1; a, q = rnd.uniform(0, TAU), rnd.uniform(.37, .80); x, y, turn = math.sin(a) * q, math.cos(a) * q, rnd.uniform(0, math.pi)
        if any(math.hypot(x - u, y - v) < .082 for u, v in put): continue
        put.append((x, y)); i, dx, dy = f.near(x, y, .09); w = rnd.uniform(.0165, .021); d, u, v = capsule(dx, dy, turn, rnd.uniform(.027, .042)); on = 1 - sm(w - .003, w + .002, d); dome = np.sqrt(np.clip(1 - (d / w) ** 2, 0, 1)); h[i] = np.where(on > .5, h[i] * .3 + .025 + dome * .022, h[i]); c = colors[rnd.integers(len(colors))]
        col[i] = mix(mix(col[i], rgb("#9c2a56"), np.clip(1 - sm(w, w + .014, d), 0, 1) * .22), c * (.8 + .2 * dome[..., None]), on); rough[i] = mix(rough[i], .34, on); coat[i] = mix(coat[i], .4, on)
    s.put(f, h, col, rough, 0, coat, deep=-sm(.85, 1, r) * .02 - (1 - sm(.2, .4, r)) * .16, ao=.55)
    y = b.y; tan = np.clip(.52 - (1 - sm(.045, .13, y + (noise(b.p, 5, 3, 3) - .5) * .07)) * .55 + ((noise(b.p, 4, 5, 28) - .5) * .7 + (crust(b, 34) - .5) * .4) * (.25 + .75 * sm(0, .06, y)), 0, 1); h = crust(b, 33) * .02 + noise(b.p, 5, 3, 2) * .025 - (1 - sm(.0, .05, y)) * .012; pits(b, h, rnd, 130, .004, .014, .014); wrinkle = sm(.6, .75, noise(b.p, (16, 16, 3), 3, 9)); s.put(b, h - wrinkle * .008, dough(np.clip(tan + wrinkle * .08, 0, 1)), .7, 0, 0, ao=.7)
    c = side_chart(.72, .72, (406, 112, 104, 104)); q = Chart(c.rect, -.36, .72, -.36, .72); col, h = wood(q, 17, "#f0d6a4", "#dcb576", "#a87840", rings=22); rr = q.r; ring = np.exp(-((rr - .2) / .012) ** 2); s.put(q, h - ring * .02, mix(col, rgb("#5e3a18"), ring * .6 + sm(.28, .35, rr) * .45), .4, 0, .6)
    rows = [(.31, .06, .16), (.325, .28, .27), (.44, .44, .42), (.64, .5, .61), (.83, .425, .80), (.95, .28, .94), (.985, .17, 1.0, "b"), (1, 0, "b")]; lathe(m, rows, 42, f, b)
    at = lambda v: (q, lambda a, u: (math.sin(a) * v, math.cos(a) * v)); lathe(m, [(0, .37, at(0)), (.13, .355, at(.13)), (.24, .28, at(.25)), (.315, .12, at(.35))], 18)
    return m, s


def goldspokes():
    """Golden wire wheels with a spinner, on black tyres with a cream wall."""
    s, m, rnd = Sheet(), Mesh(), np.random.default_rng(2); f, b, t = face_chart(), band_chart(.42), side_chart(.26, .99); r = f.r
    def gold(c, seed, lines=None):
        n = noise(c.p, 6, 5, seed); fine = noise(c.p, (45, 5, 45), 3, seed + 1) if lines is None else lines; old = sm(.6, .85, n); return mix(ramp(fine * .7 + n * .3, (0, "#c98a22"), (.5, "#e9b23c"), (1, "#f8d272")), rgb("#7a4c12"), old * .35), .2 + old * .2 + fine * .06, fine * .002
    turned = noise(np.stack([r, r * 0, r * 0], -1), 70, 2, 5); gc, gr, gh = gold(f, 4, turned); tyre = sm(.795, .80, r); wall = sm(.838, .843, r) * (1 - sm(.915, .92, r)); worn = noise(f.p, 8, 5, 21); hair = scratches(f, rnd, 60, .3, .006)
    black = mix(rgb("#161618"), rgb("#5b544b"), sm(.5, .85, worn) * .45); cream = mix(rgb("#efe5cd"), rgb("#9d8c6c"), sm(.5, .9, noise(f.p, 7, 5, 9)) * .5 + hair * .3); rib = (.5 + .5 * np.cos(f.t * 60)) ** 4 * sm(.95, .965, r); col = mix(gc, mix(black * (1 - rib[..., None] * .6), cream, wall), tyre)
    h = mix(gh, wall * .012 + worn * .003 - rib * .035 - np.exp(-((r - .82) / .006) ** 2) * .012, tyre); s.put(f, h, col, mix(gr, .8 - wall * .16, tyre), 1 - tyre, 0)
    y = b.y; zig = np.abs(((b.a / TAU * 10) % 1) - .5) * 2; line = lambda at, w: 1 - sm(w, w + .008, np.abs(y - at + (zig - .5) * .035)); side = (.5 + .5 * np.cos(b.a * 60 / TILES)) ** 4 * sm(.25, .27, y); cut = np.maximum.reduce([line(.03, .011) , line(.125, .011), line(.215, .011), side]); worn = noise(b.p, 8, 5, 22); dusty = sm(.42, .8, noise(b.p, 5, 5, 23)) * (1 - cut)
    s.put(b, -cut * .06 + worn * .005, mix(mix(rgb("#1a1a1c"), rgb("#6a6259"), dusty * .45), rgb("#050505"), cut * .8), .84 - worn * .08)
    c, q, h = gold(t, 14); s.put(t, h, c, q, 1)
    lathe(m, [(.765, 0, .60), (.745, .30, .72), (.775, .375, .765), (.80, .335, .80), (.875, .455, .87), (.965, .40, .955), (1, .22, 1.0, "b"), (1, 0, "b")], 42, f, b)
    n = 18
    for side in (1, -1):
        for i in range(n):
            a = TAU * i / n; lean = (.42 if i % 2 else -.42); p0 = (side * (.33 if i % 2 else .27), math.sin(a + lean) * .12 * 1, math.cos(a + lean) * .12); p1 = (side * .06, math.sin(a) * .765, math.cos(a) * .765); tube(m, [p0, p1], .0165, 3, t, .02, .24, .05, .7, up=(1, .01, .02))
    at = lambda v: (t, lambda a, u: (.02 + .2 * abs(2 * u - 1), v)); lathe(m, [(0, .5, at(.02)), (.055, .485, at(.1)), (.07, .40, at(.2)), (.15, .35, at(.3)), (.15, .25, at(.4)), (.08, .2, at(.5)), (.08, 0, at(.6))], 12)
    return m, s


WHEELS = [buttons, caps, reels, biscuits, records, doughnuts, goldspokes]


# ---------------------------------------------------------------- out
def write_png(path, a):
    """Without Blender or Pillow at hand this is quite enough. Rows from the bottom up, as Blender keeps them."""
    import struct, zlib
    d = np.round(np.clip(a[::-1], 0, 1) * 255).astype(np.uint8); raw = b"".join(b"\0" + row.tobytes() for row in d); part = lambda k, b: struct.pack(">I", len(b)) + k + b + struct.pack(">I", zlib.crc32(k + b))
    open(path, "wb").write(b"\x89PNG\r\n\x1a\n" + part(b"IHDR", struct.pack(">2I5B", d.shape[1], d.shape[0], 8, 2, 0, 0, 0)) + part(b"IDAT", zlib.compress(raw, 6)) + part(b"IEND", b""))


def build(name, m, s, angle=60, quality=66, thin=False):
    """The mesh and its pictures as a glb. thin: cloth or paper, seen from both sides."""
    import kit; bpy.ops.wm.read_factory_settings(use_empty=True); images = {}
    for k, a in s.done().items():
        n = len(a); img = bpy.data.images.new(f"{name}_{k}", n, n); img.colorspace_settings.name = "sRGB" if k == "color" else "Non-Color"; img.pixels.foreach_set(np.concatenate([a, np.ones((n, n, 1))], -1).astype(np.float32).ravel()); img.filepath_raw = os.path.join(kit.TMP, f"{name}_{k}.png"); img.file_format = "PNG"; img.save(); images[k] = img
    mat = kit.final_material(images); mat.use_backface_culling = not thin; V = np.array(m.v, float); ob = kit.make("body", V, m.f, mats=[mat], uv=np.array([c for f in m.uv for c in f], float) / s.size); ob.data.set_sharp_from_angle(angle=math.radians(angle)); ob.data.update()
    os.makedirs(OUT, exist_ok=True); path = os.path.join(OUT, name + ".glb"); kit.activate(ob)
    bpy.ops.export_scene.gltf(filepath=path, export_format="GLB", use_selection=True, export_yup=True, export_vertex_color="NONE", export_animations=False, export_skins=False, export_morph=False, export_image_format="WEBP", export_image_quality=quality); kit.squeeze(path); lo, hi = V.min(0), V.max(0)
    print(f"BUILT {name}: {m.tris()} triangles, {os.path.getsize(path) / 1024:.0f} KB, " + ", ".join(f"{a} {p:.2f} to {q:.2f}" for a, p, q in zip("xyz", lo, hi)), flush=True)


def stage(W, H, eye, aim, lens, samples=40):
    """Studio light to judge the finished files in."""
    import kit; from mathutils import Vector
    bpy.ops.wm.read_factory_settings(use_empty=True); sc = bpy.context.scene; kit.use_cycles(sc, samples); sc.cycles.use_denoising = True; kit.make("floor", np.array([(-40, -40, 0), (40, -40, 0), (40, 40, 0), (-40, 40, 0.)]), [[0, 1, 2, 3]], mats=[m := bpy.data.materials.new("floor")]); m.use_nodes = True; b = m.node_tree.nodes["Principled BSDF"]; b.inputs["Base Color"].default_value = kit.linear("#a9a59d"); b.inputs["Roughness"].default_value = .55
    w = bpy.data.worlds.new("w"); sc.world = w; w.use_nodes = True; bg = w.node_tree.nodes["Background"]; bg.inputs[0].default_value, bg.inputs[1].default_value = (.6, .64, .7, 1), .55; sc.view_settings.view_transform = "AgX"; sc.view_settings.look = "AgX - Medium High Contrast"
    for loc, size, power in (((-4, -5, 7), 3, 900), ((6, -4, 4), 1.5, 380), ((0, 5, 6), 5, 500)): d = bpy.data.lights.new("l", "AREA"); d.size, d.energy = size, power; o = bpy.data.objects.new("l", d); o.location = loc; o.rotation_euler = (-Vector(loc)).to_track_quat("-Z", "Y").to_euler(); sc.collection.objects.link(o)
    cam = bpy.data.objects.new("c", bpy.data.cameras.new("c")); cam.data.lens = lens; sc.collection.objects.link(cam); sc.camera = cam; cam.location = eye; cam.rotation_euler = (Vector(aim) - Vector(eye)).to_track_quat("-Z", "Y").to_euler(); r = sc.render; r.resolution_x, r.resolution_y = W, H; r.image_settings.file_format = "PNG"; return sc


def bring(name, matrices):
    """The finished file, once for each place."""
    old = set(bpy.data.objects); bpy.ops.import_scene.gltf(filepath=os.path.join(OUT, name + ".glb")); new = [o for o in bpy.data.objects if o not in old]; meshes = [o for o in new if o.type == "MESH"]; bpy.context.view_layer.update()
    for o in meshes:
        for sl in o.material_slots:
            t = sl.material.node_tree; b = t.nodes.get("Principled BSDF"); b.inputs["Coat Roughness"].default_value = .1
            if b.inputs["Roughness"].links: t.links.new(b.inputs["Roughness"].links[0].from_node.outputs[0], b.inputs["Coat Weight"])
        base = o.matrix_world.copy()
        for k, m in enumerate(matrices): c = bpy.data.objects.new(o.name, o.data); c.matrix_world = m @ base; bpy.context.scene.collection.objects.link(c)
    for o in new: bpy.data.objects.remove(o)


def shot(name, folder):
    """As a car wears it, from outside and from behind, and as a bike does."""
    from mathutils import Matrix
    sc = stage(1500, 430, (0, -11, 3.2), (0, 0, .95), 43); R = lambda d: Matrix.Rotation(math.radians(d), 4, "Z"); T = lambda x: Matrix.Translation((x, 0, 1)); S = lambda w: Matrix.Diagonal((w, 1, 1, 1))
    bring(name, [T(-3.55) @ R(-58) @ S(.9), T(-1.0) @ R(-12) @ S(.9), T(1.05) @ R(-52) @ S(.42), T(2.65) @ R(-8) @ S(.42), T(4.3) @ R(118) @ S(.42)]); sc.render.filepath = os.path.join(folder, name + ".png"); bpy.ops.render.render(write_still=True)


def args(): return sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else sys.argv[1:]
def main(all_, shot, **how):
    """names (comma apart), --look (textures only), --no-build, --no-shot"""
    a = args(); names = [n for q in a if not q.startswith("--") for n in q.split(",")]; folder = os.environ.get("TMPDIR", "/tmp")
    for fn in all_:
        if names and fn.__name__ not in names: continue
        try:
            if "--no-build" not in a:
                m, s = fn()
                if "--look" in a: t = s.done(); write_png(os.path.join(folder, fn.__name__ + "_tex.png"), np.concatenate([t["color"], t["normal"], np.repeat(np.repeat(t["pack"], 2, 0), 2, 1)], 1)); print(fn.__name__, m.tris(), "triangles", flush=True); continue
                build(fn.__name__, m, s, **{k: v[fn.__name__] for k, v in how.items() if fn.__name__ in v})
            if "--no-shot" not in a: shot(fn.__name__, folder)
        except Exception: import traceback; print(f"FAILED {fn.__name__}"); traceback.print_exc(file=sys.stdout)


if __name__ == "__main__": main(WHEELS, shot, quality={"reels": 48, "biscuits": 51, "buttons": 64})
