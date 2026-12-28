"""Things in Dad's garage, each built round its own origin, and the two surfaces only this room has: concrete floor and painted brick.

  python3 tools/blender/room_garage_props.py public/surfaces     writes concrete.jpg, blocks.jpg and their normals (surfaces.make calls the same function)
"""
import math, os, sys, numpy as np
PI = math.pi


# ---------------------------------------------------------------- surfaces
def concrete(seed=211):
    """Power-floated floor, 90 cm a repeat: cloudy cement, sweeps of the trowel, sand grains, pinholes and hairline crazing."""
    from surfaces import N, noise, fbm, smooth, hexc, marks, normal
    rng = np.random.default_rng(seed); cloud = fbm(seed, 420, 420, 5, .6); patch = fbm(seed + 1, 130, 130, 4, .6); fine = noise(seed + 2, 1.6, 1.6); grit = noise(seed + 3, 4, 4); yy, xx = np.indices((N, N))
    sweep = np.zeros((N, N))
    for _ in range(34):  # arcs left by the trowel
        x, y, r, w, a = *rng.uniform(0, N, 2), rng.uniform(120, 420), rng.uniform(5, 26), rng.uniform(0, 6.28); dx, dy = (xx - x + N / 2) % N - N / 2, (yy - y + N / 2) % N - N / 2
        q = np.hypot(dx, dy); sweep += np.exp(-((q - r) / w) ** 2) * smooth(.5, .95, np.cos(np.arctan2(dy, dx) - a)) * rng.uniform(-1, 1)
    pit = smooth(3.0, 3.7, noise(seed + 4, 3.2, 3.2)); hole = smooth(3.3, 3.9, noise(seed + 5, 6, 6)); pale = smooth(2.4, 3.4, noise(seed + 6, 3.4, 3.4))
    web = np.abs(fbm(seed + 7, 300, 300, 5, .62)); web2 = np.abs(fbm(seed + 8, 210, 210, 5, .62)); craze = np.maximum(np.exp(-(web / .012) ** 2) * smooth(.1, 1.1, noise(seed + 9, 200, 200)), np.exp(-(web2 / .010) ** 2) * smooth(.4, 1.3, noise(seed + 10, 170, 170)))
    scr = marks(rng, 90, (40, 340), (.6, 1.4), 1, .0008); t = .74 + cloud * .012 + patch * .020 + sweep * .022 + fine * .020 + grit * .014 + pale * .07 + scr * .05 - pit * .22 - hole * .30 - craze * .07
    col = np.clip(t, 0, 1)[..., None] * (hexc('#fffaf0') * (1 - .5 * smooth(-1, 1.6, patch)[..., None]) + hexc('#f4f4f2') * .5 * smooth(-1, 1.6, patch)[..., None])
    return col, normal(fine * .10 + grit * .14 + sweep * .25 - pit * .9 - hole * 1.6 - craze * .6 + cloud * .1, .8)


def blocks(seed=231):
    """Brick wall painted over many times, 90 cm a repeat: 4 bricks by 12 courses, joints softened by paint, runs and a few chips down to the red."""
    from surfaces import N, noise, fbm, smooth, hexc, normal
    rng = np.random.default_rng(seed); yy, xx = (np.indices((N, N)) + .5) / N; r = yy * 12; row = np.floor(r).astype(int); x = xx * 4 + (row % 2) * .5; cx = np.floor(x).astype(int) % 4; pid = row * 4 + cx; k = 48
    wob = noise(seed, 60, 60) * .05; u, v = np.minimum(x % 1, 1 - x % 1) * 22.5 + wob * 3, np.minimum(r % 1, 1 - r % 1) * 7.5 + wob * 2 + noise(seed + 1, 14, 14) * .06; e = np.minimum(u, v)
    face = smooth(.25, .95, e); rough = fbm(seed + 2, 40, 40, 4, .7); grit = noise(seed + 3, 3, 3); tilt = rng.normal(0, 1, k)[pid]; pits = smooth(1.7, 2.7, noise(seed + 4, 9, 9)) * face
    drip = noise(seed + 5, 3.5, 160) * .5; dirt = fbm(seed + 6, 240, 240, 4, .6); flake = noise(seed + 7, 13, 13) * .8 + noise(seed + 9, 5, 5) * .35 + noise(seed + 8, 34, 34) * .5 + (1 - smooth(.5, 1.8, e)) * .55; chip = smooth(2.62, 2.74, flake) * face
    t = .86 + tilt * .012 + rough * .012 + drip * .010 + dirt * .018 + grit * .006 - (1 - face) * .15 - pits * .10; col = np.clip(t, 0, 1)[..., None] * hexc('#fffdf6'); red = hexc('#a4705a') * (.85 + rough * .10)[..., None]
    rim = smooth(2.3, 2.6, flake) * (1 - chip) * face; col = col * (1 - .05 * rim[..., None]); col = col * (1 - chip[..., None]) + red * chip[..., None]
    return col, normal(face * 3.2 + rough * .35 + grit * .08 - pits * 1.0 - chip * .5 + drip * .1, .7)


def surfaces(out, only=None):
    """Writes this room's own surfaces, through Blender if there is one, else through pillow."""
    os.makedirs(out, exist_ok=True); done = {}
    for name, make in (('concrete', concrete), ('blocks', blocks)):
        if only and name not in only: continue
        for suffix, a in zip(('', '_n'), make()):
            path = os.path.join(out, name + suffix + '.jpg'); a = np.clip(a, 0, 1); done[name + suffix] = path
            try: import bpy
            except ImportError: from PIL import Image; Image.fromarray((a * 255 + .5).astype(np.uint8)).save(path, quality=86); continue
            n = len(a); im = bpy.data.images.new(name + suffix, n, n, alpha=False); im.colorspace_settings.name = 'Non-Color' if suffix else 'sRGB'; px = np.ones((n, n, 4), np.float32); px[..., :3] = a[::-1]
            im.pixels.foreach_set(px.ravel()); im.filepath_raw = path; im.file_format = 'JPEG'; im.save(quality=86); bpy.data.images.remove(im)
    return done


if __name__ == '__main__': sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); surfaces(sys.argv[1], sys.argv[2:]); sys.exit()


# ---------------------------------------------------------------- props. A(material, shape, tint, weight) puts a part in the room
import geo
from geo import Geo, box, cushion, lathe, cyl, ball, tube, slab, sheet, join, lin
from room_dining import quad, frame, flip, grad, mix
from room_kitchen import soft, rod, rect
_lathe, _tube = lathe, tube
def lathe(p, seg=28): return _lathe(p, seg if seg < 18 else round(seg * .78))   # the room holds a lot: round things get by with fewer sides
def tube(pts, r, seg=8, closed=False): return _tube(pts, r, seg if seg < 7 else seg - 2, closed)
CREAM, IRON, STEEL = '#efe6d2', '#2a2d31', '#d4d7da'


def torus(R, r, seg=48, n=8, ry=1.): return lathe([(R - math.cos(a) * r * -1, math.sin(a) * r * ry) for a in np.linspace(-PI, PI, n + 1)], seg)
def wheelwise(g): return g.at(0, 0, 0, rx=PI / 2)  # from standing about y to turning about z
def pick(rng, seq): return seq[int(rng.integers(len(seq)))]


def bicycle(A, q, green='#2f5d4a'):
    """The family bicycle on its saddle and grips, front wheel towards +x, rear axle at x -52. Built the right way up, then turned over."""
    H = 106; T = lambda m, g, t='#ffffff', w=1.0: A(m, q(g.at(-52, 0, 0).at(0, 0, 0, rx=PI).at(0, H, 0)), t, w); at = lambda x, y, z=0.: (x, y, z)
    BB, S, HT, HB, F = at(44, 29), at(29.4, 78), at(87, 82), at(91.6, 66), at(106, 34)
    for a, b, r in ((BB, at(27.6, 84), 1.5), (at(30.4, 75), at(88.4, 77.4), 1.45), (BB, at(90.6, 69), 1.7), (HT, HB, 1.9)): T('gloss', rod(a, b, r, 12), green)
    for p in (HT, HB): T('chrome', cyl(2.3, 2.3, 1.2, 16, .2).at(p[0], p[1] - .6, 0), STEEL, .4)
    T('gloss', lathe([(0, -4), (2.2, -4), (2.2, 4), (0, 4)], 16).at(0, 0, 0, rx=PI / 2).at(*BB), green)
    for z in (-1, 1):
        T('gloss', tube([at(44, 29, z * 2.4), at(30, 30.6, z * 4.6), at(0, 34, z * 5.6)], .95, 8), green); T('gloss', tube([at(29, 77, z * 1.6), at(20, 65, z * 3.6), at(0, 34, z * 5.6)], .75, 8), green)
        T('gloss', tube(soft([at(92, 65, z * 3.6), at(97, 50, z * 5), at(100.6, 41, z * 5.2), at(106, 34, z * 5.2)], 3), [1.25] * 6 + [1.1, .95, .8, .75], 9), green)
        T('chrome', cyl(1, 1, 1.6, 10, .2).at(0, 0, 0, rx=z * PI / 2).at(0, 34, z * 5.8), STEEL, .4); T('chrome', cyl(1, 1, 1.6, 10, .2).at(0, 0, 0, rx=z * PI / 2).at(106, 34, z * 5.4), STEEL, .4)
        T('rubber', rod(at(82.6, 104.7, z * 23), at(73.6, 104.7, z * 28.6), 1.5, 12), '#5b3a26')  # grips, on the floor now
        T('chrome', tube([at(84, 103, z * 17), at(88, 100, z * 22), at(84.6, 99.4, z * 28)], .4, 6), STEEL, .4)
    T('gloss', box(4, 2.6, 8.4, .8, 2).at(92, 64, 0), green)
    # Handlebar, stem, saddle on its post
    T('chrome', tube(soft([at(73.6, 104.7, -28.6), at(83, 104.7, -22.6), at(90, 102, -12), at(91, 100, 0), at(90, 102, 12), at(83, 104.7, 22.6), at(73.6, 104.7, 28.6)], 3), 1.15, 9), STEEL); T('chrome', tube([at(86.6, 83), at(83.4, 95), at(86, 98.6), at(91, 100)], [1.3, 1.3, 1.4, 1.7], 10), STEEL)
    T('gloss', lathe([(0, 0), (2.7, 0), (2.7, .8), (1.9, 2.2), (0, 2.6)], 18).at(84, 104.2 - 4, 13), STEEL, .5)
    T('chrome', rod(at(28, 82), at(23.6, 98.4), 1.3, 12), STEEL)
    v, f = [], []; X = (1 - np.cos(np.linspace(0, PI, 17))) / 2; m = 18   # saddle: broad at the back, long nose, skirts drawn in below
    for t in X:
        e = max(.05, 1 - abs(2 * t - 1) ** 7) ** .5; w = (8.4 * (1 - 1 / (1 + math.exp(-(t - .42) * 11))) + 2.1) * e; top = 106 - .8 * math.sin(t * PI)
        for k in range(m): a = k / m * 2 * PI; c, s_ = math.cos(a), math.sin(a); v.append((9 + 27 * t, top - 2.4 * e + (2.4 if s_ > 0 else 3.4) * e * np.sign(s_) * abs(s_) ** .8, w * np.sign(c) * abs(c) ** .75))
    for i in range(len(X) - 1): f += [(i * m + k, i * m + (k + 1) % m, i * m + m + (k + 1) % m, i * m + m + k) for k in range(m)]
    T('satin', flip(Geo(v, f + [tuple(range(m))[::-1], tuple((len(X) - 1) * m + k for k in range(m))])), '#6b4630', 1.3); T('chrome', rod(at(17, 101.4, -3), at(17, 101.4, 3), 1.1, 8), STEEL, .2)
    # Wheels: tyre, rim, hub, thirty-two spokes each, mudguards
    for ax, spin in ((0, .1), (106, .32)):
        W = lambda m, g, t='#ffffff', w=.8: T(m, wheelwise(g).at(ax, 34, 0), t, w)
        W('rubber', torus(32, 2.05, 48, 9), '#26272a', 1.2); W('matte', torus(30.6, 1.75, 48, 7, .92), '#b89468', .6); W('chrome', lathe([(29.4, -1.2), (30.4, -1.45), (30.4, 1.45), (29.4, 1.2), (28.7, 0), (29.4, -1.2)], 48), STEEL); W('chrome', lathe([(0, -4), (.8, -4), (.8, -3.2), (2.1, -3.1), (2.1, -2.7), (1.1, -2.4), (1.1, 2.4), (2.1, 2.7), (2.1, 3.1), (.8, 3.2), (.8, 4), (0, 4)], 16), STEEL)
        for k in range(32):
            z = 2.9 if k % 2 else -2.9; a = k / 32 * 2 * PI + spin; b = a + (.42 if k % 4 < 2 else -.42); T('metal', rod(at(ax + math.cos(b) * 2, 34 + math.sin(b) * 2, z), at(ax + math.cos(a) * 29, 34 + math.sin(a) * 29, z * .16), .13, 4), '#dfe2e5', .25)
        T('rubber', rod(at(ax + 28.6 * math.cos(spin + .1), 34 + 28.6 * math.sin(spin + .1), .1), at(ax + 24.4 * math.cos(spin + .1), 34 + 24.4 * math.sin(spin + .1), .3), .3, 6), '#1c1d1f', .3)
        a0, a1 = ((.12, 2.75) if ax == 0 else (.55, 2.9)); arc = np.linspace(a0, a1, 17); v = [(ax + math.cos(a) * r, 34 + math.sin(a) * r, z) for a in arc for z, r in ((-3.1, 35.2), (-2, 36.4), (0, 36.9), (2, 36.4), (3.1, 35.2))]
        g = Geo(v, [(i * 5 + k, i * 5 + k + 1, i * 5 + 6 + k, i * 5 + 5 + k) for i in range(16) for k in range(4)]); T('gloss', g, green); T('gloss', flip(Geo(np.array(v), g.f)), '#1f3d31', .4)
        for z in (-1, 1): e = a1 - .25; T('metal', rod(at(ax, 34, z * 5.8), at(ax + math.cos(e) * 36, 34 + math.sin(e) * 36, z * 2.9), .22, 5), STEEL, .3)
    # Chain, chainring, sprocket, cranks and pedals on the right-hand side
    z = 4.6; ring = lathe([(8.2, -.18), (9.3, -.18), (9.3, .18), (8.2, .18), (8.2, -.18)], 40); C = lambda m, g, t=STEEL, w=.5: T(m, g, t, w); C('chrome', wheelwise(ring).at(44, 29, z)); C('chrome', wheelwise(cyl(3.9, 3.9, .5, 20, .1)).at(0, 34, z + .2)); C('chrome', wheelwise(cyl(2.4, 2.4, .6, 14, .1)).at(44, 29, z + .4))
    for k in range(5): a = k * 2 * PI / 5 + .3; C('chrome', rod(at(44, 29, z), at(44 + math.cos(a) * 8.6, 29 + math.sin(a) * 8.6, z), .5, 6))
    for k in range(44): a = k / 44 * 2 * PI; C('chrome', box(.55, .8, .3, 0).at(0, 9.1, 0).at(0, 0, 0, rz=a).at(44, 29, z), STEEL, .1)
    link = [at(44 + math.cos(a) * 9.7, 29 + math.sin(a) * 9.7, z) for a in np.linspace(PI / 2 + .1, -PI / 2 + .02, 26)[1:-1]]; low = [at(44 - 44 * t, 19.4 + 10.4 * t - 3.4 * math.sin(t * PI), z) for t in np.linspace(0, 1, 36)]; back = [at(math.cos(a) * 4.2, 34 + math.sin(a) * 4.2, z) for a in np.linspace(-PI / 2, -3 * PI / 2, 12)[1:-1]]; hi = [at(44 * t, 38.3 + .4 * t, z) for t in np.linspace(0, 1, 36)]
    p = link + low + back + hi; T('metal', tube(p, [.52 if i % 2 else .3 for i in range(len(p))], 4, True), '#8d8a84', .3)
    for s_, zz in ((1, z + 2.2), (-1, -z - 2.2)):
        e = at(44 + s_ * 14.6, 29 - s_ * 8.6, zz); T('chrome', tube([at(44, 29, zz * .8), at(44, 29, zz), e], [1.1, 1.2, .8], 8), STEEL, .6); T('rubber', box(8.6, 2, 7.4, .5, 1).at(e[0], e[1] - 1, zz + np.sign(zz) * 5), '#1e2023'); T('metal', rod(e, (e[0], e[1], zz + np.sign(zz) * 9), .5, 6), STEEL, .3)
    # Carrier and lamp
    for zz in (-5.4, 5.4): T('metal', tube([at(16, 73, zz), at(-26, 73, zz), at(-28.6, 73, zz * .8)], .55, 6), '#3a3d41', .5); T('metal', rod(at(-12, 72.6, zz), at(0, 35, zz + np.sign(zz) * .9), .45, 6), '#3a3d41', .3)
    for x in (-22, -10, 2, 13): T('metal', rod(at(x, 73, -5.4), at(x, 73, 5.4), .45, 6), '#3a3d41', .3)
    T('gloss', wheelwise(lathe([(0, -2), (2, -1.6), (2.6, 0), (2.6, .6), (0, .9)], 18)).at(0, 0, 0, ry=-PI / 2).at(-31, 66, 0), '#b3271e', .4)
    T('chrome', lathe([(0, -4), (1.4, -3.6), (3, -1.4), (3.6, 1.2), (3.4, 1.6), (0, 1.7)], 20).at(0, 0, 0, rz=-PI / 2).at(98, 78, 0), STEEL, .5)


def tyre(A, q, r=31, w=19, hole=19, chalk=False):
    """Worn car tyre lying flat: round shoulders, four grooves round it and notches across."""
    n = 45; w2 = w / 2; prof = [(r - 4, 0), (r - .4, 3.6), (r, 5), (r, w2 - .8), (r - .9, w2 - .5), (r - .9, w2 + .5), (r, w2 + .8), (r, w - 5), (r - .4, w - 3.6), (r - 3, w - .6), (hole + 5, w), (hole + 1.4, w - .7), (hole, w - 2.6), (hole + .4, w - 4), (r - 3, w - 7)]
    m = _lathe(prof, n); R = np.hypot(m.v[:, 0], m.v[:, 2]); seg = np.arange(len(m.v)) % n; cut = (seg % 3 == 0) & (R > r - .5) & ((m.v[:, 1] < 5.2) | (m.v[:, 1] > w - 5.2)); k = np.where(cut, (r - 1.2) / np.maximum(R, 1), 1); m.v[:, 0] *= k; m.v[:, 2] *= k
    A('rubber', q(m), grad(m, lambda x, y, z: lin('#3a3b3d') * (1.3 if math.hypot(x, z) > r - .2 else 1)), 1.2)
    if chalk: A('matte', q(lathe([(hole + 7.6, w - .1), (hole + 7.2, w - .1)][::1], 60)), '#cfcabc', .4)


def paint(A, q, r=8.5, h=19, col='#3f6f8a', runs=3, lid=True, seed=0, handle=None, label=None, seg=0):
    """Paint tin with a pressed lid, wire handle, paper label and runs of paint down its side."""
    rng = np.random.default_rng(seed); s = seg or max(18, int(r * 3.4)); A('zinc', q(lathe([(0, 0), (r - .25, 0), (r, .25), (r, .7), (r - .15, .9), (r - .15, h - .9), (r, h - .7), (r, h), (r - .5, h + .05), (r - .7, h - .35)], s)), '#e6e6e2')
    A('satin', q(lathe([(r - .1, h * .12), (r - .08, h * .12), (r - .08, h * .86), (r - .1, h * .86)][1:3], s)), label or CREAM, .9); A('satin', q(lathe([(r - .04, h * .52), (r - .04, h * .8)], s)), col, .7)
    if lid: A('zinc', q(lathe([(r - .7, h - .3), (r - .9, h - .55), (r - 1.5, h - .55), (r - 1.7, h - .2), (0, h - .15)], s)), '#dcdcd6', .7)
    else: A('gloss', q(lathe([(r - .7, h - .4), (r - .75, h - 2.4), (0, h - 2.3)], s)), col, .8)
    for i in range(runs):  # paint has run over the rim and dried on the way down
        a, l, w = rng.uniform(0, 6.28), h * rng.uniform(.25, .85), r * rng.uniform(.045, .085); y = [h + .06, h - .1 * r, h - l * .3, h - l * .7, h - l + w * 1.6, h - l + w * .4, h - l - w * .4]; W = [w * 1.9, w * 1.7, w, w * .8, w * 1.05, w * .85, w * .1]; v = [(math.cos(a + e * b / r) * (r + c), t, math.sin(a + e * b / r) * (r + c)) for t, b in zip(y, W) for e, c in ((1, .02), (.55, b * .45), (0, b * .62), (-.55, b * .45), (-1, .02))]
        A('gloss', q(Geo(v, [(k * 5 + e, k * 5 + 1 + e, k * 5 + 6 + e, k * 5 + 5 + e) for k in range(6) for e in range(4)])), col, .5)
    if handle is not None:
        a = handle; p = [(math.cos(t) * (r + .5), h * .72 - 0 - math.sin(t) * (r * .9) * 1, math.sin(t) * 0 + (r * .12 + math.sin(t) * 1.6) + (r if False else 0)) for t in np.linspace(0, PI, 13)]
        A('metal', q(tube([(x, y, z + math.sqrt(max(0, (r + .3) ** 2 - x * x))) for x, y, z in p], .16, 4).at(0, 0, 0, ry=a)), '#c9ccd0', .2)
    if lid is False: A('gloss', q(tube([(-r * .2, h - 1, 0), (r * .7, h + .3, .2), (r * 1.9, h + 4.4, .5), (r * 2.4, h + 6, .6)], [.4, .5, .55, .8], 8)), '#b5502f', .4)


def tin(A, q, r, h, col, label=None, seg=14, run=None):
    """The same tin seen from far away."""
    A('zinc', q(lathe([(r, 0), (r, h), (r - .7, h), (r - 1, h - .4), (0, h - .4)], seg)), '#e6e6e2', .8); A('satin', q(lathe([(r + .04, h * .13), (r + .04, h * .52)], seg)), label or CREAM, .6); A('satin', q(lathe([(r + .04, h * .52), (r + .04, h * .84)], seg)), col, .6)
    if run is not None: c, d = math.cos(run), math.sin(run); A('gloss', q(tube([(c * r, h + .05, d * r), (c * (r + .1), h * .6, d * (r + .1)), (c * (r + .1), h * .3, d * (r + .1))], [r * .1, r * .07, r * .1], 4)), col, .2)


def chest(A, q, w=66, d=46, h=78, red='#b3231c', plan=(8, 8, 11, 11, 15, 18), pull=(1, 7)):
    """Rolling tool chest facing +z: folded steel, drawers with a rolled lip, black mat on top, four castors. pull: (drawer, how far it stands open)."""
    foot = 7; A('satin', q(box(w, h - foot, d - 2.4, .9, 2).at(0, foot, -1.2)), red, 1.3); y = h - 3.4; free = h - foot - 5.4; k = free / sum(plan)
    A('rubber', q(box(w - 3, .3, d - 5, .1, 1).at(0, h - .24, -1)), '#5d646a', 1.4); [A('rubber', q(rect(x - .22, x + .22, -d / 2 + 2, d / 2 - 4, h + .075)), '#454b51', .3) for x in np.arange(-w / 2 + 3, w / 2 - 2, 1.9)]
    for i, p in enumerate(plan):
        t = p * k; y -= t; o = pull[1] if pull and pull[0] == i else 0; z = d / 2 - 2.4 + o; A('satin', q(box(w - 4, t - .7, 2.2, .35, 2).at(0, y + .35, z + 1.1)), red, 1.2)
        A('chrome', q(tube([(-(w - 7) / 2, y + t - 1.6, z + 2.4), ((w - 7) / 2, y + t - 1.6, z + 2.4)], .85, 8)), '#c9cccf', .7)
        if o: A('satin', q(box(w - 7, .4, o, 0).at(0, y + 1, z - o / 2 + .1)), '#7c1914', .4); [A('satin', q(box(.6, t - 2, o, 0).at(s * (w / 2 - 3.8), y + .8, z - o / 2)), '#8f1d17', .4) for s in (-1, 1)]; [A('chrome', q(rod((-w / 2 + 8 + j * 5.4, y + t - 2.2, z - o + 1), (-w / 2 + 8 + j * 5.4, y + t - 2.2, z - 1), .55, 6)), STEEL, .3) for j in range(10)]
        A('chrome', q(cyl(.8, .8, .3, 10, .05).at(0, 0, 0, rx=PI / 2).at(w / 2 - 6, y + t / 2 - .6, z + 2.2)), '#c9cccf', .2)
    for sx in (-1, 1):
        for sz in (-1, 1): x, z = sx * (w / 2 - 6), sz * (d / 2 - 7) - 1; A('rubber', q(cyl(3, 3, 2.4, 18, .4).at(0, 0, 0, rz=PI / 2).at(x + 1.2, 3, z)), '#1b1c1e', .6); A('metal', q(box(3.6, 2.4, 4.4, .3, 1).at(x, 4.8, z)), '#8e9196', .4)
    [A('satin', q(box(.35, .5, 13, .1, 1).at(-w / 2 - .1, 9.4 + k * 1.5, -9)), '#6f150f', .3) for k in range(4)]; [A('metal', q(cyl(.4, .3, .2, 8, .05).at(0, 0, 0, rz=PI / 2).at(-w / 2, y, z)), '#b9bcc0', .1) for y in (9, 16.4) for z in (-d / 2 + 2, d / 2 - 5)]
    A('chrome', q(tube([(w / 2, h - 12, -d / 2 + 5), (w / 2 + 5, h - 12, -d / 2 + 5), (w / 2 + 5, h - 12, d / 2 - 9), (w / 2, h - 12, d / 2 - 9)], 1, 9)), '#c9cccf', .6)


def carton(A, q, w, h, d, rng, open_=False, tint='#e9d9c0', tape=True, flap=(.9, .5, 1.3, .7)):
    """Corrugated box with real flaps, or taped shut."""
    if not open_:
        A('card', q(box(w, h, d, .35, 1)), tint, 1.1); A('matte', q(rect(-w / 2 + .3, w / 2 - .3, -.14, .14, h + .015)), '#7d6447', .3)
        if tape: A('satin', q(rect(-w / 2, w / 2, -2.4, 2.4, h + .03)), '#c79a5a', .7); [A('satin', q(quad(4.8, 7).at(0, h - 7, 0).at(0, 0, 0, ry=s * PI / 2).at(s * (w / 2 + .03), 0, 0)), '#c79a5a', .4) for s in (-1, 1)]
        return
    t = .45
    for s in (-1, 1): A('card', q(box(w, h, t, 0).at(0, 0, s * (d - t) / 2)), tint, 1.1); A('card', q(box(t, h, d - 2 * t, 0).at(s * (w - t) / 2, 0, 0)), tint, 1.1)
    A('card', q(rect(-w / 2 + t, w / 2 - t, -d / 2 + t, d / 2 - t, .4)), '#a78f6d', .4)
    for i, (sx, sz) in enumerate(((0, 1), (0, -1), (1, 0), (-1, 0))):  # flaps, each bent its own way
        a = flap[i]; l, wd = min(w, d) * .48, (w if sz else d) - .8; g = box(wd, l, t, 0).at(0, 0, -t / 2).at(0, 0, 0, rx=a).at(0, h - .1, (d if sz else w) / 2); A('card', q(g.at(0, 0, 0, ry=0 if sz > 0 else PI if sz else sx * PI / 2)), tint, .8)


def drape(A, q, w, h, d, seed=3, col='#d9d3c4', lump=None):
    """Dust sheet over something square: flat on top, folds that deepen on the way down and lie out over the floor."""
    rng = np.random.default_rng(seed); n = 84; ph = rng.uniform(0, 6.3, 6); lv = [(0, 1.0), (.35, 1.0), (.7, 1.0), (.92, .995), (1, .965), (1.02, .9), (1.03, .72), (1.05, .48), (1.075, .24), (1.10, .075), (1.15, .012), (1.21, 0)]; v = [(0, h + (lump(0, 0) if lump else 0), 0)]; f = []
    for i, (k, y) in enumerate(lv[1:]):
        for j in range(n):
            a = j / n * 2 * PI; c, s = math.cos(a), math.sin(a); e = (abs(c) ** 5 + abs(s) ** 5) ** (-1 / 5); fold = (math.sin(a * 9 + ph[0] + math.sin(a * 2 + ph[1])) * .6 + math.sin(a * 17 + ph[2]) * .4 + math.sin(a * 5 + ph[3]) * .5) * max(0, 1 - y) ** .7 * min(w, d) * .05
            x, z = c * e * (w / 2 * k) + c * fold, s * e * (d / 2 * k) + s * fold; hh = h * y + (max(0, math.sin(a * 11 + ph[4])) * .3 if y < .03 else 0) + (math.sin(x * .21 + ph[5]) * math.sin(z * .17) * .5 if y > .95 else 0) + (lump(x, z) if lump and y > .9 else 0); v.append((x, max(.05, hh), z))
    f = [(0, 1 + (j + 1) % n, 1 + j) for j in range(n)] + [(1 + i * n + j, 1 + i * n + (j + 1) % n, 1 + i * n + n + (j + 1) % n, 1 + i * n + n + j) for i in range(len(lv) - 2) for j in range(n)]; g = Geo(v, f); A('cotton', q(g), col, 1.2)


def vice(A, q, col='#3f5f78', open_=5.0):
    """Engineer's vice, jaws towards +z, its foot bolted down. Cast body in worn hammer paint, bare steel jaws."""
    G = lambda g, w=1.0: A('gloss', q(g), col, w); S = lambda g, w=.6: A('metal', q(g), '#b9bdc2', w)
    G(cyl(8.4, 8, 2, 30, .5)); [S(cyl(1.4, 1.4, 1.2, 6, .1).at(math.cos(a) * 6.6, 2, math.sin(a) * 6.6), .3) for a in (.6, 2.55, 3.75, 5.7)]; G(cyl(6, 5.2, 3, 28, .4).at(0, 1.8)); G(box(8.4, 7.4, 13, 1.4, 3).at(0, 4.4, -2)); G(box(14, 6.6, 5, 1, 2).at(0, 10.4, 2))
    G(box(9.6, 3, 7, 1, 2).at(0, 11.6, -4.4)); S(box(8, .8, 6, .2, 1).at(0, 14.5, -4.6)); G(box(6.4, 5, 16 + open_, .8, 2).at(0, 4.9, 6 + open_ / 2)); z = 4.7 + open_
    G(box(14, 6.6, 5, 1, 2).at(0, 10.4, z + 2.5)); G(box(8.4, 8, 5, 1.2, 2).at(0, 4, z + 2.5)); S(box(14.2, 2.2, .8, .1, 1).at(0, 14.9, 4.2)); S(box(14.2, 2.2, .8, .1, 1).at(0, 14.9, z + .3))
    S(rod((0, 7.4, z + 4), (0, 7.4, z + 11), 1.5, 14)); G(ball(2.2, 16, 10).at(0, 5.2, z + 10)); a = .5; d = np.array([math.cos(a), math.sin(a), 0]); c = np.array([0, 7.4, z + 10]); S(rod(c - d * 7, c + d * 12, .6, 10)); [S(ball(1.05, 12, 8).at(*(c + d * k - (0, 1.05, 0))), .3) for k in (-7, 12)]


def hammer(A, q, l=30, col='#b98248', head='#8f9398'):
    """Lying along +y from the handle's end, in the x, y plane."""
    A('oak', q(tube([(0, 0, 0), (0, l * .15, 0), (0, l * .4, 0), (0, l * .8, 0), (0, l, 0)], [1.3, 1.5, 1.05, .95, 1.1], 10)), col, .6); A('metal', q(tube([(-5.6, l, 0), (-5, l, 0), (-3, l, 0), (0, l, 0), (2, l, 0), (3.4, l, 0)], [1.5, 1.7, 1.2, 1.5, 1.2, 1.1], 12)), head, .5); A('metal', q(slab([(3, -1), (5, -1.2), (8, -3.2), (7.6, -1.2), (5.4, .9), (3, 1.1)], 1.7, .15).at(0, l, 0)), head, .4)
def spanner(A, q, l=20, w=2.0):
    p = []; h = lambda s, a0, a1, r: [(math.cos(a) * r, s * (l / 2 - r) + math.sin(a) * r) for a in np.linspace(a0, a1, 9)]
    r = w; jaw = [(r * .5, l / 2 + r * .35), (r * .42, l / 2 - r * .8), (-r * .42, l / 2 - r * .8), (-r * .5, l / 2 + r * .35)]; top = [(w * .42, -l / 2 + w * 2)] + [(w * .42, l / 2 - r * 2)] + [(r * .98, l / 2 - r * 1.2), (r, l / 2 - r * .4)] + jaw + [(-r, l / 2 - r * .4), (-r * .98, l / 2 - r * 1.2), (-w * .42, l / 2 - r * 2), (-w * .42, -l / 2 + w * 2)]
    A('metal', q(slab(top, .6, 0).at(0, l / 2, 0)), '#c3c6ca', .4); A('metal', q(lathe([(w * .55, -.35), (w * 1.05, -.35), (w * 1.05, .35), (w * .55, .35), (w * .55, -.35)], 18).at(0, 0, 0, rx=PI / 2).at(0, w * .95, 0)), '#c3c6ca', .4)
def driver(A, q, l=22, col='#d9571f'): A('gloss', q(tube([(0, 0, 0), (0, .5, 0), (0, 3, 0), (0, 7.6, 0), (0, 8.6, 0), (0, 9.6, 0)], [.8, 1.4, 1.55, 1.3, .9, .8], 8)), col, .5); A('metal', q(rod((0, 9.4, 0), (0, l, 0), .33, 7)), '#c9ccd0', .3)
def saw(A, q):
    A('metal', q(slab([(0, 0), (52, 6.4), (52, 7), (51, 12), (0, 15)], .16, 0)), '#c5c8cb', .7); A('oak', q(slab([(-11.5, -1), (-8, -3), (-1, -1.4), (2.6, 1), (3, 13), (-1.6, 16), (-5.6, 15), (-5.4, 12), (-3.4, 11), (-3.6, 4), (-7.4, 3), (-9.4, 8), (-9, 13), (-12, 14.4), (-13.4, 7)], 2.2, .5)), '#a8683a', .6); [A('metal', q(cyl(.7, .7, .4, 10, .05).at(0, 0, 0, rx=PI / 2).at(x, y, 1.1)), '#c9a765', .2) for x, y in ((0, 3), (.6, 8), (-.6, 13))]
def pliers(A, q, col='#b3231c'):
    for s in (-1, 1): A('metal', q(slab([(0, -1.4), (1.5 * s, 0), (1.7 * s, 2.4), (.5 * s, 7), (.12 * s, 7), (.12 * s, 1)], .9, .1)), '#8e9297', .3); A('gloss', q(tube([(-.8 * s, -.4, 0), (-1.9 * s, -3, 0), (-2.5 * s, -7, 0), (-1.8 * s, -12, 0)], [.5, .75, .8, .6], 8)), col, .4)
    A('metal', q(cyl(.9, .9, 1.2, 12, .1).at(0, 0, 0, rx=PI / 2).at(0, 0, -.6)), '#8e9297', .2)


def jar(A, q, r=3.6, h=9, fill='#9a9da1', lid='#c8a24a', rng=None, bits=True):
    """Jam jar with a screw lid, two thirds full of screws, nails or washers."""
    lev = h * .6; g_ = lathe([(0, 0), (r - .4, 0), (r, .5), (r, lev)], 22); A('jar', q(lathe([(r, lev), (r, h * .72), (r * .84, h * .82), (r * .84, h * .86)], 22)), '#b9c4bd', .6); A('gloss', q(cyl(r * .92, r * .92, h * .15, 22, .15).at(0, h * .85, 0)), lid, .5); A('jar', q(g_), np.tile(mix(fill, '#14120f', .55), (len(g_.v), 1)), .8)
    if bits and rng is not None:
        v, f, col = [], [], []
        for i in range(75):
            a, y, t, l = rng.uniform(0, 6.28), rng.uniform(.5, lev), rng.uniform(-1.4, 1.4), rng.uniform(.5, .95); C = lin(pick(rng, [fill, fill, '#dcdedf', '#a3a6aa'])) * rng.uniform(.7, 1.1)
            for x, z in ((-l, -.13), (l, -.13), (l, .13), (-l, .13)): u = x * math.cos(t) - z * math.sin(t); w = np.clip(y + x * math.sin(t) + z * math.cos(t), .4, lev + .2); b = a - u / r; v.append((math.cos(b) * (r + .03), w, math.sin(b) * (r + .03))); col.append(np.minimum(C, 1))
            f.append((i * 4, i * 4 + 1, i * 4 + 2, i * 4 + 3))
        g = Geo(v, f); n = np.cross(g.v[1] - g.v[0], g.v[2] - g.v[0]); g = g if n @ (g.v[0] * (1, 0, 1)) > 0 else Geo(v, [x[::-1] for x in f]); A('metal', q(g), np.array(col), .4)


def radio(A, q):
    """Old portable radio, facing +z: wood sides, cloth over the speaker, dial, two knobs, handle and aerial."""
    A('walnut', q(box(30, 19, 9, 1, 3)), '#c68d62', 1.0); A('satin', q(box(27.6, 16.4, .8, .3, 1).at(0, 1.3, 4.3)), '#e6d9bd', .8); A('fabric', q(quad(15, 13.4).at(-5.4, 2.8, 5.13)), '#6f5a43', .8); [A('chrome', q(rod((-12.9, y, 5.16), (2.1, y, 5.16), .13, 5)), '#c9a765', .2) for y in np.arange(4.2, 16, 1.9)]
    A('art_gardial', q(sheet(8.6, 6.6).at(8, 9.4, 5.15)), '#ffffff', 1.4); [A('satin', q(lathe([(1.7, 0), (1.6, 1.2), (1.2, 1.5), (0, 1.55)], 18).at(0, 0, 0, rx=PI / 2).at(x, 5.4, 5.1)), '#3a2a20', .4) for x in (5.6, 10.4)]
    A('chrome', q(tube(soft([(-12, 18.8, 0), (-12, 23, 0), (-9, 24.6, 0), (9, 24.6, 0), (12, 23, 0), (12, 18.8, 0)], 2), .7, 8)), '#c9a765', .4); A('chrome', q(rod((13, 18.6, -3), (20, 45, -5), .22, 6)), STEEL, .2); A('chrome', q(ball(.5, 8, 6).at(20, 44.8, -5)), STEEL, .1)


def lamp(A, q, col='#2f6f62'):
    """Jointed desk lamp on a heavy foot; the shade hangs about 24 out along +x and looks down. The light itself is added in lamps()."""
    A('gloss', q(lathe([(0, 0), (9, 0), (9.2, .5), (9, 1.8), (2.4, 2.4), (1.6, 3.6), (0, 3.7)], 32)), col, .9); a, b, c = (0, 3, 0), (-13, 32, 0), (18, 50, 0)
    for z in (-1, 1): A('gloss', q(rod((a[0], a[1], z), (b[0], b[1], z), .55, 8)), col, .5); A('gloss', q(rod((b[0], b[1], z), (c[0], c[1], z), .55, 8)), col, .5); A('chrome', q(rod((-4, 9, z * 1.7), (-11, 25, z * 1.7), .5, 6)), STEEL, .3)
    for p in (a, b, c): A('chrome', q(cyl(1.4, 1.4, 4, 14, .3).at(0, 0, 0, rx=PI / 2).at(p[0], p[1], -2)), STEEL, .3)
    sh = lathe([(9.4, 0), (9.7, .3), (8.4, 6), (5, 10), (3, 11), (2.8, 15), (2.2, 16), (0, 16.2)], 32); tilt = dict(rz=.35); A('gloss', q(sh.at(0, -14, 0).at(0, 0, 0, **tilt).at(20, 50, 0)), col, .9); A('gloss', q(flip(lathe([(9.3, .1), (8.1, 5.8), (4.8, 9.6), (0, 10.6)], 28)).at(0, -14, 0).at(0, 0, 0, **tilt).at(20, 50, 0)), '#fbf3df', .7); A('glow', q(ball(2.9, 16, 10).at(0, -12.4, 0).at(0, 0, 0, **tilt).at(20, 50, 0)), '#ffffff', .2)


def football(A, q, r=11, seed=2):
    """Leather ball: twelve five-sided and twenty six-sided panels, each a little swollen between its seams, scuffed."""
    g = (1 + 5 ** .5) / 2; I = np.array([(0, s, t * g) for s in (-1, 1) for t in (-1, 1)] + [(s, t * g, 0) for s in (-1, 1) for t in (-1, 1)] + [(t * g, 0, s) for s in (-1, 1) for t in (-1, 1)]) / math.hypot(1, g); near = I @ I.T; rng = np.random.default_rng(seed); unit = lambda p: p / np.linalg.norm(p); third = lambda a, b: unit(2 * I[a] + I[b]); v, f, col = [], [], []
    panels = [(I[i], [third(i, j) for j in range(12) if .4 < near[i, j] < .5]) for i in range(12)] + [(unit(I[i] + I[j] + I[k]), [third(a, b) for a in (i, j, k) for b in (i, j, k) if a != b]) for i in range(12) for j in range(i + 1, 12) for k in range(j + 1, 12) if min(near[i, j], near[j, k], near[i, k]) > .4]
    for c, P in panels:
        x = unit(P[0] - c * (P[0] @ c)); y = np.cross(c, x); P.sort(key=lambda p: math.atan2(p @ y, p @ x)); k = len(P); ring = [w for a in range(k) for w in (P[a], unit(P[a] + P[(a + 1) % k]))]; n, m = len(v), 2 * k; tone = lin('#26292e') if k == 5 else lin('#e9e4d6') * rng.uniform(.93, 1.03)
        for q_, h, t in ((1, .982, .62), (.9, 1.0, 1), (.5, 1.004, 1)): v += [unit(c + (w - c) * q_) * h for w in ring]; col += [tone * t] * m
        v.append(c * 1.004); col.append(tone); f += [(n + b * m + a, n + b * m + (a + 1) % m, n + b * m + m + (a + 1) % m, n + b * m + m + a) for b in range(2) for a in range(m)] + [(n + 2 * m + a, n + 2 * m + (a + 1) % m, n + 3 * m) for a in range(m)]
    A('satin', q(Geo(np.array(v) * r, f).at(0, r, 0)), np.array(col), 1.3)


def garden(A, q, kind, l=108):
    """Long-handled tools standing upright, handle end up, blade on the floor at the origin."""
    wood, iron = '#c99a62', '#7d8288'
    if kind == 'broom':
        A('oak', q(rod((0, 10, 0), (0, l + 24, 0), 1.25, 10)), wood, .5); A('oak', q(box(30, 3.4, 5, .6, 1).at(0, 7.4, 0)), '#a8683a', .5); rng = np.random.default_rng(4)
        for i in range(64): x, z = rng.uniform(-14.4, 14.4), rng.uniform(-2, 2); A('matte', q(tube([(x, 7.6, z), (x * 1.05 + rng.uniform(-.6, .6), .1, z * 1.8 + 1.4)], [.5, .34], 3)), pick(rng, ['#8a5a36', '#a06a40', '#6f4629']), .1)
        return
    if kind == 'rake':
        A('oak', q(rod((0, 6, 0), (0, l + 30, 0), 1.3, 10)), wood, .5); A('metal', q(box(38, 1.4, 1, .2, 1).at(0, 6, 0)), iron, .4); [A('metal', q(tube([(x, 6.6, 0), (x, 5, 2.4), (x, 0, 3.2)], [.4, .4, .2], 5)), iron, .2) for x in np.linspace(-18, 18, 14)]; return
    A('oak', q(rod((0, 32, 0), (0, l - 8, 0), 1.6, 10)), wood, .5); A('oak', q(rod((-6, l, 0), (6, l, 0), 1.5, 10)), wood, .4); [A('oak', q(rod((s * 1, l - 12, 0), (s * 5.6, l - .4, 0), 1, 8)), wood, .3) for s in (-1, 1)]; A('metal', q(tube([(0, 44, 0), (0, 30, 0), (0, 26, 0)], [1.8, 2.1, 1.7], 10)), iron, .5)
    if kind == 'spade': A('metal', q(slab([(-9, 27), (9, 27), (9, 5), (6.4, 1.2), (0, 0), (-6.4, 1.2), (-9, 5)], .7, .15)), '#9aa0a5', .8); A('metal', q(rod((-9, 27, 0), (9, 27, 0), .7, 7)), iron, .3)
    else: A('metal', q(rod((-8.4, 26, 0), (8.4, 26, 0), .9, 8)), iron, .3); [A('metal', q(tube([(x, 26, 0), (x, 12, .8), (x, 0, 0)], [.7, .6, .15], 6)), iron, .3) for x in (-8, -2.7, 2.7, 8)]


def pump(A, q):
    """Track pump, standing."""
    A('metal', q(box(20, 1.2, 5, .4, 1)), '#5b5f64', .4); A('gloss', q(cyl(2.4, 2.4, 44, 18, .2).at(0, 1.2)), '#d9a02c', .7); A('chrome', q(cyl(2.8, 2.8, 2.6, 18, .3).at(0, 44.6)), STEEL, .4); A('chrome', q(rod((0, 46, 0), (0, 58, 0), .75, 8)), STEEL, .3); A('oak', q(tube([(-11, 58, 0), (-8, 58.4, 0), (0, 58, 0), (8, 58.4, 0), (11, 58, 0)], [1.3, 1.6, 1.2, 1.6, 1.3], 10)), '#a8683a', .5)
    A('gloss', q(cyl(3.6, 3.6, 2.4, 20, .3).at(0, 0, 0, rx=PI / 2).at(0, 8, 2)), '#23262b', .4); A('matte', q(cyl(3.1, 3.1, .1, 20, 0).at(0, 0, 0, rx=PI / 2).at(0, 8, 4.42)), '#f1ead8', .3); A('rubber', q(tube(soft([(2, 4, 1), (9, 3, 6), (15, 10, 8), (12, 28, 5), (4, 36, 3), (2.4, 30, 3)], 4), .55, 7)), '#1b1c1f', .4)


def reel(A, q, col='#d9571f'):
    """Extension lead on its drum, standing on a wire frame."""
    D = lambda m, g, t, w=.6: A(m, q(g.at(0, 0, 0, rx=PI / 2).at(0, 16, 0)), t, w); prof = [(0, -6.4), (13, -6.4), (13.4, -6), (13, -5.6), (5, -5.4), (5, 5.4), (13, 5.6), (13.4, 6), (13, 6.4), (0, 6.4)]; D('gloss', lathe(prof, 36), '#1e2024', .8)
    for i in range(6): D('rubber', torus(9.1, .95, 26, 5).at(0, -4.6 + i * 1.84, 0), col, .3)
    D('satin', cyl(4.4, 4.4, .5, 20, .1).at(0, 6.4, 0), '#b3231c', .3)
    for s in (-1, 1): A('metal', q(tube(soft([(-12, .7, s * 9), (12, .7, s * 9), (7, 12, s * 8.4), (0, 16, s * 8), (-7, 12, s * 8.4), (-12, .7, s * 9)], 2), .6, 6)), '#8e9196', .3)
    A('metal', q(tube([(0, 16, -8), (0, 30, -8), (0, 32, 0), (0, 30, 8), (0, 16, 8)], .7, 7)), '#8e9196', .3)


def canoe(A, q, l=430, w=82, d=36):
    """Cedar strip canoe along x, right way up, keel at y 0."""
    n, m = 22, 10; T = np.linspace(-1, 1, n + 1); v = []
    hw = lambda t: w / 2 * (1 - abs(t) ** 2.6) ** .9 + .5; sheer = lambda t: d + 16 * abs(t) ** 3.4; rocker = lambda t: 5 * abs(t) ** 4
    for t in T:
        for k in range(m + 1): a = (k / m - .5) * PI; s = math.sin(a); c = math.cos(a); v.append((t * l / 2 + (0 if abs(t) < .9 else 0), rocker(t) + (sheer(t) - rocker(t)) * (1 - c ** .8 if c > 0 else 1), hw(t) * np.sign(s) * abs(s) ** .72))
    g = Geo(v, [(i * (m + 1) + k, i * (m + 1) + k + 1, i * (m + 1) + m + 2 + k, i * (m + 1) + m + 1 + k) for i in range(n) for k in range(m)]); c = g.v.mean(0); p = g.v[list(g.f[len(g.f) // 2])]; down = np.cross(p[1] - p[0], p[2] - p[0])[1] < 0; g = g if down else Geo(g.v, [f[::-1] for f in g.f]); A('strip', q(g), '#c9773a', .7); A('strip', q(flip(g).at(0, .5, 0, s=(1))), '#d99a5e', .3)
    for s in (0, m): A('oak', q(tube([g.v[i * (m + 1) + s] for i in range(n + 1)], 1.3, 6)), '#8a5530', .4)


def ladder(A, q, l=280, w=38, n=9, m='oak', col='#c9a06a'):
    """Along x, lying flat."""
    for s in (-1, 1): A(m, q(box(l, 6, 2.6, .4, 1).at(0, 0, s * w / 2)), col, .5)
    for i in range(n): x = -l / 2 + l * (i + .5) / n; A(m, q(rod((x, 3, -w / 2), (x, 3, w / 2), 1.5, 8)), col, .3)


def wateringcan(A, q, col='#8fa09a'):
    A('zinc', q(lathe([(0, 0), (9.4, 0), (9.8, .6), (9.4, 1.2), (8.8, 20), (9.1, 20.4), (8.6, 20.6), (8.2, 19), (8, 6), (0, 5)], 30)), col, .9); A('zinc', q(tube([(8.6, 5, 0), (17, 12, 0), (26, 25, 0)], [2.4, 1.6, 1.3], 10)), col, .5); A('zinc', q(lathe([(1.3, 0), (4.2, 5), (4.4, 5.6), (0, 6.4)], 20).at(0, 0, 0, rz=-.75).at(25, 23.8, 0)), col, .4); A('zinc', q(tube(soft([(-8.6, 6, 0), (-17, 13, 0), (-15, 24, 0), (-4, 29, 0), (6, 25, 0), (8, 20, 0)], 2), .9, 7)), col, .4)


def flask(A, q, col='#c23a2a'): A('gloss', q(lathe([(0, 0), (4.4, 0), (4.8, .5), (4.8, 20), (3.8, 22.4), (3.8, 23), (4.2, 23.2), (4.2, 28), (3.8, 28.4), (0, 28.5)], 24)), col, .7); A('chrome', q(lathe([(4.85, 19), (4.95, 19.4), (4.85, 19.8)], 24)), STEEL, .2)
def mug(A, q, col='#e9e2d2', tea='#5a3420'): A('gloss', q(lathe([(0, 0), (3.6, 0), (4.1, .5), (4.3, 9), (4.1, 9.3), (3.9, 9), (3.8, 7.4)], 28)), col, .7); A('gloss', q(lathe([(3.8, 7.2), (0, 7.25)], 24)), tea, .3); A('gloss', q(tube([(4.1, 7.8, 0), (6.4, 7.6, 0), (7, 5, 0), (6, 2.4, 0), (4.1, 2, 0)], .6, 7)), col, .4)
def tapemeasure(A, q): A('gloss', q(box(6.4, 6, 3, .9, 2)), '#e0a51d', .5); A('rubber', q(box(6.8, 2, 3.3, .5, 1).at(0, 0, 0)), '#23262b', .3); A('metal', q(box(6, .12, 1.9, 0).at(6, .3, 0)), '#e8d84a', .2)
def boots(A, q, col='#3f5a3a'):
    for s, r in ((-1, .12), (1, -.2)): k = lambda g: q(g.at(s * 6.4, 0, 0, ry=r)); A('gloss', k(lathe([(0, 1.2), (4.9, 1.2), (5.1, 6), (4.6, 12), (5.4, 26), (5.8, 32), (5.5, 32.4), (5, 31.6), (4.6, 20), (0, 18)], 20).at(0, 0, -4)), col, .6); f = ball(5, 18, 10, .9); f.v[:, 2] *= 2; f.v[:, 1] = np.maximum(f.v[:, 1], 1); A('gloss', k(f.at(0, .4, 3.4)), col, .5); A('rubber', k(box(10, 1.8, 22, .8, 2).at(0, 0, 1.6)), '#2b2622', .3)
def helmet(A, q, col='#d8b02c'):
    g = ball(12, 26, 16, .95); g = Geo(g.v, [f for f in g.f if g.v[list(f), 1].mean() > 9]); g.v[:, 1] -= 8.6; g.v[:, 2] *= 1.25; A('gloss', q(g), col, .8); g2 = flip(Geo(g.v * .95, g.f)); A('matte', q(g2), '#23262b', .3)
