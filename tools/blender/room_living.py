"""The living room: a lived-in family room, modelled around the colliders in src/races/living.ts.

Furniture is about half real size (1 unit is about 2 cm of furniture) so toy planes have room to fly.
"""
import math, numpy as np
from geo import *

PI = math.pi
X, Z, CEIL = 130, 96, 108
PANO = (-8, 42, 14)
VIEWS = [
    ((-34, 34, 58), (30, 27, 30), 66),       # start: across the room to the window
    ((92, 40, -30), (30, 34, -50), 66),      # through the shelf gap towards the sofa
    ((-108, 24, -34), (-97, 11, 20), 66),    # into the cardboard box
    ((-52, 12, 36), (8, 9, -4), 66),         # low, about to go under the coffee table
    ((56, 52, 38), (-40, 38, -50), 70),      # high, looking back at the sofa and lamp
    ((-20, 30, -58), (10, 26, 90), 66),      # extra: television wall
    ((20, 50, 30), (112, 14, -80), 60),      # extra: plant corner behind the shelf
]
WALL, ACCENT, WHITE = '#efe6d6', '#6d8f88', '#f4f1ea'
RUST = '#eda37a'
RAIL = (-58, 50, 15)                # wooden railway: x, z, radius; the train, wagons, balloon and fan are movers in living.ts
HOOK = (-86, 107, 12)
STARS = ((84, 66, 10, '#f0c04a'), (94, 62, -14, '#e88f8a'), (-60, 68, -34, '#8fc1cf'), (-40, 72, -44, '#f0c04a'), (30, 70, -40, '#e88f8a'), (-118, 74, 56, '#f3efe4'))


def lamps(L):
    return [dict(type='point', pos=(-97, 70, -62), size=3.0, dir=(0, -1, 0), color='#ffc98a', radiance=110),
            dict(type='point', pos=(-98, 23, 12), size=1.6, dir=(0, -1, 0), color='#ffd8ab', radiance=38),
            dict(type='area', pos=(0, 38, 85), size=(60, 33), dir=(0, 0, -1), color='#cfe0ff', radiance=.7)]


def put(page, parts, weight=1.0, **t):
    """parts: [(material, geo, tint)] share one placement."""
    for m, g, c in parts: add(page, m, g.at(**t), c, weight)


# ---------------------------------------------------------------- pieces
def uvcm(g, w, h): g.uv = g.uv * (w, h); return g


def art(name, w, h, frame='#2a2521', mount=2.2, wood=None):
    """Framed print facing +z, bottom centre at the origin."""
    t = 1.3; W, H = w + 2 * (mount + t), h + 2 * (mount + t); out = []
    m = wood or 'satin'
    for s in (-1, 1): out.append((m, box(t, H, 1.8, .2, 1).at(s * (W - t) / 2, 0, .9), frame))
    for y in (0, H - t): out.append((m, box(W - 2 * t, t, 1.8, .2, 1).at(0, y, .9), frame))
    out.append(('matte', uvcm(sheet(W - 2 * t, H - 2 * t), 10, 10).at(0, t, .7), '#fbf8f0'))
    out.append((name, sheet(w, h).at(0, mount + t, .8), '#ffffff')); return out


def book(t, h, d, c, label=None):
    """Hardback standing on y=0, thickness along z, spine towards -x."""
    b = .28; out = [('matte', box(d - .7, h - .7, t - 2 * b, 0).at(.15, .35, 0), '#efe4cc')]
    for s in (-1, 1): out.append(('satin', box(d, h, b, .08, 1).at(0, 0, s * (t - b) / 2), c))
    out.append(('satin', box(.5, h, t, .22, 1).at(-d / 2, 0, 0), c))
    if label:
        out.append(('satin', box(.1, h * .16, t * .72, 0).at(-d / 2 - .26, h * .68, 0), label))
        out.append(('satin', box(.1, .3, t * .8, 0).at(-d / 2 - .26, h * .14, 0), label))
    return out


COVERS = ['#a8372c', '#22506e', '#d8a43a', '#3f6b4f', '#e7ddc8', '#7a3d58', '#2f2e35', '#c96a35', '#5b87a0', '#8c9a5b', '#efe9dc', '#513a6b', '#b98f6a', '#1f6f73']
LABELS = ['#e9d59a', '#f4efe2', '#2a2622', None]


def leaf(l, w, fold=.25, bend=.5, tip=.8, ny=5):
    def fn(x, y, z):
        v = y / l; k = math.sin(PI * min(1, v ** tip)) ** .8 if 0 < v < 1 else .04
        X_ = x * k; a = bend * v; r = l / (bend or .05)
        return (X_, math.sin(a) * r, (1 - math.cos(a)) * r + abs(X_) * fold)
    g = sheet(w, l, 2, ny, fn); return g


def plant(rng, h, n, size, spread=1.0, trunks=2):
    out = []
    for t in range(trunks):
        a0 = rng.uniform(0, 6.28); lean = rng.uniform(1.5, 4) * spread; hh = h * (1 - .22 * t)
        pts = [(math.cos(a0) * lean * k ** 1.4 + math.sin(k * 5 + t) * .5, hh * k, math.sin(a0) * lean * k ** 1.4) for k in np.linspace(0, 1, 7)]
        out.append(('matte', tube(pts, np.linspace(.75, .3, 7), 6), '#6d573d')); m = n // trunks
        for i in range(m):
            k = .32 + .68 * (i + .5) / m; p = np.array([np.interp(k, np.linspace(0, 1, 7), [q[j] for q in pts]) for j in range(3)])
            az = i * 2.4 + a0; tilt = 1.35 - 1.05 * k + rng.uniform(-.2, .2); s = size * rng.uniform(.75, 1.15) * (1.1 - .35 * k)
            g = leaf(s, s * .6, .22, rng.uniform(.5, 1.0)); c = ['#4f7a3a', '#42702f', '#5f8a41', '#386330'][int(rng.integers(4))]
            stem = np.array([math.sin(az) * math.sin(tilt), math.cos(tilt), math.cos(az) * math.sin(tilt)]) * s * .25
            out.append(('matte', tube([p, p + stem], .16, 4), '#5c7a3c')); out.append(('leaf', g.at(*(p + stem), rx=tilt, ry=az), c))
    return out


def dino(faces=3600):
    """Vinyl toy dinosaur, 26 tall, facing +x. Returns parts."""
    P = [((-1, 11, 0), (5.6, 6.2, 4.6), -.35), ((1.4, 14.5, 0), (4.2, 5.2, 3.7), -.3), ((3, 18.6, 0), (2.9, 3.8, 2.6), -.4), ((4.8, 22.6, 0), (3.4, 2.9, 2.7), 0), ((8.2, 22.7, 0), (3.6, 1.8, 2.05), -.06), ((7.4, 20.4, 0), (3.2, .85, 1.75), .12),
         ((-5.4, 8.6, 0), (4.2, 3.6, 3.2), .45), ((-9, 6.2, 0), (4, 2.5, 2.2), .5), ((-12.6, 4.6, 0), (3.6, 1.7, 1.5), .3), ((-16, 4.1, 0), (3.2, 1.1, 1), -.05), ((-19, 4.8, 0), (2.4, .7, .65), -.4)]
    for s in (-1, 1):
        P += [((-1, 7.6, s * 3.7), (3.3, 4.4, 2.1), .15), ((-.6, 3.6, s * 4), (1.6, 3.4, 1.5), -.12), ((1.2, 1, s * 4), (3.3, 1.15, 1.9), 0),
              ((4.8, 15, s * 3.2), (1.9, .85, .85), -.5), ((6.6, 13.8, s * 3.3), (1.2, .6, .6), -.2), ((5.7, 24.7, s * 1.6), (1.2, .8, .8), 0)]
        P += [((4.2, .75, s * 4 + k), (.8, .6, .5), 0) for k in (-1.1, 0, 1.1)]
    body = blob(P, .42, 7, faces); v = body.v
    green, dark, cream = lin('#5fae52'), lin('#2e7347'), lin('#ecd996')
    belly = np.clip((v[:, 0] - np.interp(v[:, 1], [2, 8, 14, 19, 20.5, 21.5], [9, 1.6, 3.2, 4, 3.5, 30])) / 1.4, 0, 1) * (np.abs(v[:, 2]) < 2.9)
    stripe = np.clip(np.sin(v[:, 0] * 1.05 - v[:, 1] * .55) * 3 - 1.2, 0, 1) * np.clip((v[:, 1] - 5 + (v[:, 0] < -6) * 4) / 4, 0, 1)
    col = green * (1 - stripe[:, None] * .75) + dark * stripe[:, None] * .75; col = col * (1 - belly[:, None]) + cream * belly[:, None]
    out = [('satin', body, col)]
    for s in (-1, 1):
        out += [('gloss', ball(.78, 10, 8).at(6.35, 23.7, s * 2.05), '#f6f2e4'), ('gloss', ball(.44, 8, 6).at(6.8, 24.05, s * 2.5), '#15120f')]
        out += [('satin', cyl(.05, .32, .9, 5, 0).at(10.4 - i * 1.25, 20.75, s * (1.45 + i * .1)), '#f7f1de') for i in range(4)]
    for x, y, k, a in [(1, 22.6, .8, .5), (-.8, 19.6, 1.1, .8), (-3, 16.4, 1.4, .8), (-6, 12.8, 1.3, .75), (-9.2, 9.2, 1.05, .6), (-12.8, 6.7, .8, .3), (-16, 5.6, .6, 0)]:
        out.append(('satin', lathe([(1.25 * k, -.6 * k), (1.05 * k, .4 * k), (.55 * k, 1.7 * k), (.12 * k, 2.7 * k), (0, 2.8 * k)], 8).at(0, 0, 0, s=np.array([1, 1, .55])).at(x, y - .3, 0, rz=a), '#e08a3a'))
    return out


def star(r=4.8):
    """Folded paper star with raised ridges."""
    v = [(0, 0, 1.3), (0, 0, -1.3)]
    for i in range(10): q = r if i % 2 == 0 else r * .42; a = i * PI / 5; v.append((math.sin(a) * q, math.cos(a) * q, 0))
    f = []
    for i in range(10): a, b = 2 + i, 2 + (i + 1) % 10; f += [(0, b, a), (1, a, b)]
    return Geo(v, f)


def ring(r0, r1, y, tint, seg=88): return ('wool', lathe([(r1, y), (r0, y)] if r0 else [(r1, y), (0, y)], seg), tint)


def alpha_block(s, c):
    out = [('satin', box(s, s, s, .7, 2), c)]; q = s * .8
    for k in range(4): out.append(('art_block', sheet(q, q).at(0, s * .1, s / 2 + .04).at(ry=k * PI / 2), '#ffffff'))
    out.append(('art_block', sheet(q, q).at(0, s + .04, q / 2, rx=-PI / 2), '#ffffff')); return out


# ---------------------------------------------------------------- shell
def mould(wall, a, b, poly, y, tint=WHITE):
    """Runs a profile (depth, height) along a wall between two positions."""
    g = slab(poly, b - a, 0); m = (a + b) / 2
    t = {'x-': dict(x=-X, z=m), 'x+': dict(x=X, z=m, ry=PI), 'z-': dict(x=m, z=-Z, ry=-PI / 2), 'z+': dict(x=m, z=Z, ry=PI / 2)}[wall]
    add('room', 'satin', g.at(y=y, **t), tint)


SKIRT = [(0, 0), (1.5, 0), (1.5, 6), (1.1, 6.6), (1.1, 7.3), (.5, 8.2), (0, 8.2)]
CROWN = [(0, 0), (.8, 0), (.9, 1), (2.2, 2.4), (3.6, 3.2), (4.8, 4.2), (4.8, 5), (0, 5)]


def shell(L):
    w = L['windows'][0]; wy0, wy1, wz0, wz1 = (w[k] for k in ('y0', 'y1', 'z0', 'z1')); P = lambda g, **t: add('room', 'plaster', g.at(**t), WALL)
    add('room', 'floor', uvcm(sheet(2 * X, 2 * Z), 3.6 * X, 3.6 * Z).at(0, 0, Z, rx=-PI / 2), '#ffffff', 1.5)
    add('room', 'plaster', uvcm(sheet(2 * X, 2 * Z), 2 * X, 2 * Z).at(0, CEIL, -Z, rx=PI / 2), '#f7f4ee', .4)
    wall = lambda w_, h: uvcm(sheet(w_, h), w_, h)
    add('room', 'plaster', wall(2 * X, CEIL).at(0, 0, -Z), ACCENT)
    P(wall(2 * X, CEIL), z=Z, ry=PI); P(wall(2 * Z, CEIL), x=-X, ry=PI / 2)
    side = lambda y0, y1, z0, z1: P(wall(z1 - z0, y1 - y0), x=X, y=y0, z=(z0 + z1) / 2, ry=-PI / 2)
    side(0, wy0, -Z, Z); side(wy1, CEIL, -Z, Z); side(wy0, wy1, -Z, wz0); side(wy0, wy1, wz1, Z)
    # Window reveal, casement and sill
    D, zc, W, H = 9, (wz0 + wz1) / 2, wz1 - wz0, wy1 - wy0; add_ = lambda g, **t: add('room', 'satin', g.at(**t), WHITE)
    add('room', 'plaster', wall(D, H).at(X + D / 2, wy0, wz0), WHITE); add('room', 'plaster', wall(D, H).at(X + D / 2, wy0, wz1, ry=PI), WHITE)
    add('room', 'plaster', wall(W, D).at(X, wy1, zc, rx=PI / 2, ry=-PI / 2).at(), WHITE)
    fx = X + 6
    for z in (wz0 + 1.6, zc - 1.7, zc + 1.7, wz1 - 1.6): add_(box(3.4, H, 3.2, .35), x=fx, y=wy0, z=z)
    add_(box(1, H - 1, 1.2, 0), x=fx + .6, y=wy0 + .5, z=zc)   # closes the seam between the two casements
    for y in (wy0, wy1 - 3.4): add_(box(3.4, 3.4, W, .35), x=fx, y=y, z=zc)
    add_(box(2, 1.6, W - 4, .3), x=fx, y=wy0 + H * .66, z=zc)
    for s in (-1, 1): add('room', 'satin', box(1.1, 4.6, 1, .3).at(fx - 2, wy0 + 26, zc + s * 1.6), '#cfcac0'); add('room', 'satin', box(1, 1, 5, .35).at(fx - 2.9, wy0 + 29, zc + s * 3), '#cfcac0')
    # Top lights tilted in: that is where the breeze comes from
    sw, sh, sy = W / 2 - 5.2, H * .34 - 5.6, wy0 + H * .66 + 1.7
    for s in (-1, 1):
        sash = [box(2, 2.2, sw, .3, 1), box(2, 2.2, sw, .3, 1).at(0, sh - 2.2, 0)] + [box(2, sh - 4.2, 2.2, .3, 1).at(0, 2.1, q * (sw / 2 - 1.1)) for q in (-1, 1)]
        for g in sash: add_(g.at(rz=.34), x=fx - .4, y=sy, z=zc + s * (W / 4 + .1))
        for q in (-1, 1): add('room', 'satin', tube([(fx, sy + sh * .62, zc + s * (W / 4 + .1) + q * (sw / 2 + .5)), (fx - .4 - sh * .5 * math.sin(.34), sy + sh * .5, zc + s * (W / 4 + .1) + q * (sw / 2 + .3))], .22, 5), '#cfcac0', .2)
        add('room', 'satin', box(1, 2.6, 1.2, .3, 1).at(-1.4, sh - 2.4, 0).at(fx - .4, sy, zc + s * (W / 4 + .1), rz=.34), '#cfcac0', .3)
    add_(box(13.5, 1.6, W + 8, .5), x=X + 2.2, y=wy0 - 1.6, z=zc); add_(box(1.2, 3, W + 4, .3), x=X - .6, y=wy0 - 4.6, z=zc)
    for s in (-1, 1): add_(box(1.3, H + 5.5, 5, .4), x=X - .5, y=wy0, z=zc + s * (W / 2 + 2.6))
    add_(box(1.6, 5.5, W + 12, .4), x=X - .6, y=wy1, z=zc)
    add('room', 'sky', sheet(560, 420).at(X + 95, -110, zc, ry=-PI / 2), '#ffffff', .02)
    # Curtains on a wooden rod
    rx, ry = X - 5.5, 99
    add('room', 'metal', tube([(rx, ry, wz0 - 19), (rx, ry, wz1 + 19)], .75, 10), '#4a4038')
    for z in (wz0 - 20, wz1 + 20): add('room', 'metal', ball(1.7, 14, 10).at(rx, ry - 1.7, z), '#4a4038')
    for z in (wz0 - 13, wz1 + 13): add('room', 'metal', box(5.5, 1, 1, .2, 1).at(X - 2.8, ry - .5, z), '#4a4038')
    for z, wd, sd in ((wz0 - 5, 24, 3), (wz1 + 5, 24, 4)):
        add('room', 'linen', curtain(wd, 95.5, 8, 1.7, sd).at(rx, 1.2, z, ry=-PI / 2), '#fffaf0', .8)
        for k in range(9): add('room', 'metal', tube([(rx, ry + math.sin(a) * 1.25 - .35, z + (k - 4) * wd / 8.6 + math.cos(a) * .12) for a in np.linspace(0, 2 * PI, 9)[:-1]], .13, 4, True), '#4a4038', .3)
    # Radiator under the sill
    for i in range(16): add('room', 'satin', box(3.2, 14, 2.4, .8, 2).at(X - 4, 3.2, zc - 22.5 + i * 3), WHITE)
    for y in (4, 15.2): add('room', 'satin', box(2.2, 1.1, 48, .4, 1).at(X - 4, y, zc), WHITE)
    add('room', 'metal', tube([(X - 4, 4.6, zc + 24), (X - 4, 4.6, zc + 27.5), (X - 4, 0, zc + 28)], .45, 8), '#d9d5cc'); add('room', 'satin', cyl(1.2, 1.4, 3, 14).at(X - 4, 5, zc + 27.4), WHITE)
    # Trim
    mould('x-', -Z, Z, SKIRT, 0); mould('z-', -X, X, SKIRT, 0); mould('x+', -Z, Z, SKIRT, 0); mould('z+', -78.5, X, SKIRT, 0); mould('z+', -X, -119.5, SKIRT, 0)
    for k in ('x-', 'x+'): mould(k, -Z, Z, CROWN, CEIL - 5)
    for k in ('z-', 'z+'): mould(k, -X, X, CROWN, CEIL - 5)
    # Door in the far wall
    dx, dw, dh = -99, 36, 84
    dr = [('satin', box(dw, dh, 1.6, .2, 1).at(0, .4, .2), '#eceae2')]
    for y, h in ((8, 30), (43, 35)):
        for s in (-1, 1):
            cx = s * 8.6; dr += [('satin', box(13.6, .9, .7, .25, 1).at(cx, yy, 1.2), '#eceae2') for yy in (y, y + h - .9)] + [('satin', box(.9, h, .7, .25, 1).at(cx + q * 6.35, y, 1.2), '#eceae2') for q in (-1, 1)]
            dr.append(('satin', box(9.4, h - 4.6, .8, .5, 1).at(cx, y + 2.3, .8), '#eceae2'))
    for s in (-1, 1): dr.append(('satin', box(4.4, dh + 4.4, 2.6, .5, 2).at(s * (dw / 2 + 2.4), 0, .6), WHITE))
    dr.append(('satin', box(dw + 9.2, 4.4, 2.8, .5, 2).at(0, dh + .6, .6), WHITE))
    dr += [('metal', cyl(1.5, 1.5, .5, 18).at(15.4, 39, 1, rx=PI / 2), '#b99a5b'), ('metal', cyl(.5, .5, 2.4, 10).at(15.4, 39, 1, rx=PI / 2), '#b99a5b'), ('metal', tube([(15.4, 39, 3.2), (13, 39.1, 3.3), (10, 38.8, 3.1)], .55, 8), '#b99a5b')]
    put('room', dr, x=dx, z=Z, ry=PI)
    # Switch, sockets
    plate = lambda n: [('gloss', box(4.4, 4.4, .5, .25), '#f7f5ef')] + ([('gloss', box(1.5, 2.2, .5, .2, 1).at(0, 1.1, .25), '#ffffff')] if n == 0 else [('matte', cyl(1.5, 1.5, .1, 18).at(0, 2.2, .24, rx=PI / 2), '#e9e6de')] + [('matte', cyl(.22, .22, .1, 8, 0).at(s * .7, 2.2, .33, rx=PI / 2), '#26231f') for s in (-1, 1)])
    put('room', plate(0), x=-73, y=44, z=Z, ry=PI); put('room', plate(1), x=-74, y=12, z=-Z); put('room', plate(1), x=-X, y=12, z=66, ry=PI / 2)
    add('room', 'rubber', box(1.7, 1.7, 1.6, .4).at(-74, 13.3, -Z + 1.1), '#1f1c1a')
    add('room', 'rubber', tube([(-74, 13.6, -Z + 1.8), (-75, 9, -Z + 3.4), (-78, 2, -Z + 3), (-83, .5, -Z + 8), (-88, .4, -Z + 16), (-93, .5, -Z + 25), (-96, .7, -Z + 28)], .3, 6), '#1f1c1a')
    # Pictures
    put('room', art('art_poster1', 28, 37, '#2a2521'), x=-3, y=49, z=-Z)
    put('room', art('art_drawing1', 17, 13, '#ffffff', 2, 'oak'), x=-33, y=70, z=-Z, rz=.012); put('room', art('art_poster2', 15, 19, '#ffffff', 1.6, 'walnut'), x=-31, y=43.5, z=-Z, rz=-.01)
    put('room', art('art_poster3', 19, 25, '#ffffff', 1.8, 'oak'), x=28, y=57, z=-Z, rz=.008)
    put('room', art('art_poster2', 24, 31, '#2a2521', 2), x=-X, y=52, z=-22, ry=PI / 2)
    put('room', art('art_poster3', 22, 28, '#2a2521', 2), x=80, y=48, z=Z, ry=PI)
    for name, z, y, r, a in (('art_drawing2', 7, 30.5, .05, 14), ('art_drawing1', 27, 35, -.07, 15), ('art_drawing2', 47, 29, .03, 13)):
        def curl(x, yy, zz, h=a * .74): return (x, yy, .12 + .7 * max(0, 1 - yy / (h * .45)) ** 2)
        g = sheet(a, a * .74, 1, 5, curl); add('room', name, g.at(-X, y, z, rz=r, ry=PI / 2))
        for s in (-1, 1): add('room', 'satin', box(2.6, 1, .08, 0).at(s * a * .42, a * .74 - .6, .2, rz=s * .6).at(-X, y, z, rz=r, ry=PI / 2), '#e4d58c', .3)
    # Paper kite pinned up behind the lamp, with a tail of bows
    K = [(0, 34), (11, 22), (0, 0), (-11, 22)]; kc = ('#f0c04a', '#d9674e', '#f3efe4', '#4f8a86')
    for i in range(4): a, b = K[i], K[(i + 1) % 4]; add('room', 'matte', Geo([(0, 22, 1.5), (*b, .5), (*a, .5)], [(0, 1, 2)]).at(-104, 52, -Z, rz=.35), kc[i], .6)
    put('room', [('oak', tube([(0, 0, .5), (0, 22, 1.2), (0, 34, .5)], .28, 6), '#f1dcb8'), ('oak', tube([(-11, 22, .5), (0, 22, 1.2), (11, 22, .5)], .28, 6), '#f1dcb8')], .3, x=-104, y=52, z=-Z, rz=.35)
    tail = [(-104 + 8 * math.sin(t * 5.2) * t ** .5 + 9 * t, 52 - 27 * t, .5) for t in np.linspace(0, 1, 17)]; add('room', 'matte', tube(tail, .14, 4).at(0, 0, -Z), '#e9e4d8', .2)
    for i in range(1, 6):
        x, y, z = tail[i * 3]
        for s in (-1, 1): add('room', 'matte', Geo([(0, 0, .3), (s * 2.9, 1.5, .5), (s * 2.9, -1.5, .5)], [(0, 2, 1) if s > 0 else (0, 1, 2)]).at(x, y, -Z + .4, rz=.5 * math.sin(i * 2)), kc[i % 4], .3)
    # Clock
    ck = [('satin', lathe([(0, 0), (8, 0), (8.4, .4), (8.4, 1.6), (7.7, 1.9), (7.5, 1.1), (0, 1.1)], 40), '#2d2a28'), ('matte', cyl(7.5, 7.5, .1, 40, 0).at(0, 1.08, 0), '#f8f5ec'), ('satin', box(.5, .15, 4.6, 0).at(0, 1.4, -1.8, ry=0), '#1e1b19'), ('satin', box(.4, .15, 6.2, 0).at(0, 1.55, -2.6).at(ry=-1.9), '#1e1b19'), ('metal', cyl(.6, .6, .7, 12).at(0, 1.2, 0), '#b99a5b')]
    ck += [('satin', box(.5 if i % 3 else .8, .1, 1.1 if i % 3 else 1.7, 0).at(0, 1.2, -6.2).at(ry=i * PI / 6), '#1e1b19') for i in range(12)]
    put('room', ck, x=-62, y=78, z=Z, rx=-PI / 2)
    # Round wool rug with woven borders
    rug = [ring(0, 34, .9, '#e6d9bf'), ring(34, 36.5, .9, '#c5704a'), ring(36.5, 44, .9, '#efe5d0'), ring(44, 45.5, .9, '#4f7772'), ring(45.5, 54, .9, '#e6d9bf'), ring(54, 57.2, .9, '#c5704a'), ('wool', lathe([(58, 0), (58, .55), (57.2, .9)], 88), '#a95c3b')]
    put('room', rug, 1.3, x=2, z=2)
    # Paper stars
    for i, (x, y, z, c) in enumerate(STARS):
        add('room', 'matte', star(4.6 + i % 2 * .6).at(x, y - 3, z, ry=i * 1.3 + .4, rz=.1 * (i % 3 - 1)), c, .7, 10); add('room', 'matte', tube([(x, y + 1, z), (x, CEIL, z)], .08, 3), '#e9e4d8', .1)
    # Paper bunting over the long bare stretches, flat to the wall
    for a, b, y, t in ((-91, -39, 91, dict(x=-X, ry=PI / 2)), (-52, 68, 92, dict(z=Z, ry=PI))):
        n = round((b - a) / 6.6); q = lambda k: (a + (b - a) * k / n, y - 7 * math.sin(k / n * PI * 2 if b - a > 80 else k / n * PI) ** 2, .35); S = -1
        add('room', 'matte', tube([(S * p[0], p[1], p[2]) for p in (q(k / 2) for k in range(2 * n + 1))], .16, 4).at(**t), '#e9e4d8', .2)
        for k in range(n):
            x0, y0, _ = q(k + .5); d = math.atan2(q(k + .9)[1] - q(k + .1)[1], q(k + .9)[0] - q(k + .1)[0]); fl = sheet(5.4, 7, 2, 4, lambda x, yy, z: (x * (1 - (7 - yy) / 7.2), yy - 7, .3 + .5 * ((7 - yy) / 7) ** 2 + .25 * math.sin(yy + k)))
            add('room', 'matte', fl.at(S * x0, y0, .1, rz=S * d).at(**t), ('#d9674e', '#f0c04a', '#4f8a86', '#f3efe4', '#8fc1cf')[k % 5], .4)
    # Ceiling hook of the hot-air balloon
    hx, hy, hz = HOOK; add('room', 'satin', lathe([(0, 0), (1.3, 0), (1.5, .5), (1.5, 1), (0, 1)], 16).at(hx, CEIL - 1, hz), WHITE); add('room', 'satin', tube([(hx + math.cos(a) * .6, hy - .2 + math.sin(a) * .6, hz) for a in np.linspace(0, 2 * PI, 9)[:-1]], .16, 5, True), '#cfcac0', .2)
    # Fan rod and rose
    add('room', 'satin', tube([(-4, 79, 26), (-4, CEIL - 2, 26)], 1.0, 12), WHITE); add('room', 'satin', lathe([(1.2, 0), (3, .6), (4.4, 2.4), (4.6, 4.2), (0, 4.2)], 28).at(-4, CEIL - 4.2, 26), WHITE)


# ---------------------------------------------------------------- furniture
def sofa():
    F = lambda g, w=1.0, c=RUST: add('furn', 'fabric', g, c, w)
    F(box(104, 10.5, 36, 1.2, 3).at(0, 3, -76)); F(box(104, 24, 12, 3.2, 4).at(0, 15.5, -88))
    for s in (-1, 1):
        F(box(9, 21, 40, 2.6, 4).at(s * 55, 3, -75)); g = cushion(48, 8, 30, 1.0, 12, 2.2).at(s * 24.8, 12.7, -72.2, rx=.01 * s); F(g)
        for y, z0, z1 in ((14.4, 14.9, -14.9), (19.6, 14.9, -14.9)): F(piping(47.6, 29.6, 2.2, .28).at(s * 24.8, y, -72.2), .3, '#c98055')
        F(cushion(46.6, 20, 9, 2.4, 12, 3.4).at(s * 25, 20.2, -80.6, rx=-.13, rz=.014 * s)); F(piping(46, 7.4, 2.2, .26).at(s * 25, 40.0, -83.4, rx=-.13), .3, '#c98055')
        for z in (-60, -91): add('furn', 'oak', cyl(.9, 1.5, 3.2, 14).at(s * 47, 0, z), '#caa27a')
    # Throw pillows, teddy and a folded blanket over the arm
    P = lambda mat, c, x, y, z, **t: add('furn', mat, pillow(17, 7.5).at(x, y, z, **t), c, .8)
    P('fabric', '#4f8a86', -41, 28.4, -74.6, rx=-.32, ry=.22, rz=.10); P('linen', '#f1e4c8', -32, 27, -71.4, rx=-.42, ry=-.12, rz=-.16); P('fabric', '#ecc25e', 41, 28.4, -74.4, rx=-.32, ry=-.28, rz=-.12)
    prof = [(48.6, 20.6), (49.2, 23), (50.2, 24.6), (52, 25.2), (55, 25.4), (58, 25.2), (59.8, 24.6), (60.6, 22.6), (60.9, 18), (61.2, 13), (61.4, 9.6)]
    for k, off in enumerate((0, .7)):
        q = [np.array(p) for p in prof[:len(prof) - k]]
        def drape(x, y, z, q=q, off=off, k=k):
            t = y * (len(q) - 1); i = min(int(t), len(q) - 2); p = q[i] + (q[i + 1] - q[i]) * (t - i); c = np.array([55, 14]); d = (p - c) / np.linalg.norm(p - c); p = p + d * (off + .25 * math.sin(x * 1.1 + y * 4))
            return (p[0], p[1], -66 + x * (1 - .06 * k) + math.sin(y * 7) * .3)
        g = sheet(17, 1, 16, 20, drape); g.uv = g.uv * (17, 32); g.f = [f[::-1] for f in g.f]; g.uv = g.uv.reshape(-1, 4, 2)[:, ::-1].reshape(-1, 2); add('furn', 'wool', g, '#fff8ea' if k else '#f4ead6')
    for i in range(24): z = -74.2 + i * .72; add('furn', 'wool', tube([(61.7, 9.8, z), (61.9 + .15 * (i % 3), 8, z + .1), (61.7, 6.6 + .3 * (i % 2), z - .1)], .16, 3), '#efe7d6', .2)
    teddy = blob([((0, 4.4, 0), (3.9, 4.4, 3.3), 0), ((0, 10.6, .3), (3.4, 3.1, 3), 0), ((0, 9.9, 2.8), (1.5, 1.2, 1.1), 0)] + [p for s in (-1, 1) for p in (((s * 2.7, 13.2, 0), (1.25, 1.25, .7), 0), ((s * 4, 6.6, 1.2), (1.35, 2.9, 1.3), s * .75), ((s * 2.7, 1.5, 4), (1.6, 1.5, 3.4), 0), ((s * 2.8, 2.2, 6.8), (1.55, 1.9, .9), 0))], .4, 6, 2200)
    v = teddy.v; pale = (((v[:, 2] > 3) & (np.hypot(v[:, 0], v[:, 1] - 9.9) < 1.5)) | (v[:, 2] > 7.1) | ((v[:, 2] > 2.2) & (np.hypot(v[:, 0], (v[:, 1] - 4.6) * .9) < 2.1)))[:, None]
    t = dict(x=9, y=19.9, z=-75.5, rx=-.12, ry=-.35)
    put('furn', [('wool', teddy, np.where(pale, lin('#ecd3a6'), lin('#a8733f')))] + [('gloss', ball(.42, 8, 6).at(s * 1.25, 11, 2.75), '#14100d') for s in (-1, 1)] + [('gloss', ball(.5, 8, 6, .8).at(0, 10.1, 3.7), '#14100d')], .8, **t)


def pillow(w, t, n=10):
    """Stuffed square with pinched corners, centred on the origin, facing +z."""
    a = np.sin(np.linspace(-1, 1, n + 1) * PI / 2); v, f = [], []; m = n + 1
    for s in (1, -1):
        for y in a:
            for x in a:
                e = max(0, (1 - x ** 4) * (1 - y ** 4)); k = .5 * w * (1 + .0 * x); dent = 1 - .07 * (1 - x * x) * (abs(y) ** 3); dent2 = 1 - .07 * (1 - y * y) * (abs(x) ** 3)
                v.append((x * k * dent2, y * k * dent, s * (t / 2 * e ** .55 + .12) + .18 * math.sin(x * 7 + y * 4) * e * (1 - e) * 3))
    for q in (0, 1):
        for j in range(n):
            for i in range(n): b = q * m * m + j * m + i; k = (b, b + 1, b + m + 1, b + m); f.append(k if q == 0 else k[::-1])
    rim = [i for i in range(m)] + [j * m + n for j in range(1, m)] + [n * m + i for i in range(n - 1, -1, -1)] + [j * m for j in range(n - 1, 0, -1)]
    for k in range(len(rim)): c, d = rim[k], rim[(k + 1) % len(rim)]; f.append((d, c, c + m * m, d + m * m))
    return Geo(v, f)


def piping(w, d, r, t):
    p = []
    for cx, cz, a0 in ((w / 2 - r, d / 2 - r, 0), (-w / 2 + r, d / 2 - r, 1), (-w / 2 + r, -d / 2 + r, 2), (w / 2 - r, -d / 2 + r, 3)):
        p += [(cx + math.cos(a) * r, 0, cz + math.sin(a) * r) for a in np.linspace(a0, a0 + 1, 4) * PI / 2]
    return tube(p, t, 5, True)


def coffee_table(rng):
    add('furn', 'walnut', grain(box(66, 3, 42, .9, 3), 1.4).at(2, 17.5, 0), '#ffffff', 1.4)
    for a in (-1, 1):
        for b in (-1, 1): add('furn', 'walnut', lathe([(0, 0), (1.15, 0), (1.3, .3), (1.8, 16.8), (0, 17.5)], 18).at(2 + a * 29, 0, b * 17.5), '#ffffff')
        add('furn', 'walnut', box(1.4, 2.4, 32, .2, 1).at(2 + a * 29, 15.3, 0), '#e6d6c8'); add('furn', 'walnut', box(55, 2.4, 1.4, .2, 1).at(2, 15.3, a * 17.5), '#e6d6c8')
    y = 20.5
    for t, w, d, c, l, r in ((2.4, 11, 16, '#22506e', '#f4efe2', .06), (2.0, 10, 14.4, '#d8a43a', '#2a2622', -.09), (2.2, 9, 13, '#c4553d', '#f4efe2', .2)):
        # laid flat: thickness becomes height, spine towards the camera side
        for m, g, q in book(t, d, w, c, l): add('furn', m, g.at(0, -d / 2, 0).at(0, t / 2, 0, rx=PI / 2).at(-12, y, 5, ry=PI / 2 + r), q)
        y += t
    glasses = [('gloss', tube([(math.cos(a) * 1.5 + s * 1.9, 0, math.sin(a) * 1.2) for a in np.linspace(0, 2 * PI, 13)[:-1]], .16, 5, True), '#2b1d14') for s in (-1, 1)] + [('gloss', tube([(s * 3.4, 0, 0), (s * 3.3, .1, 4.4), (s * 3, -.2, 5.6)], .14, 5), '#2b1d14') for s in (-1, 1)]
    put('furn', glasses, .4, x=-12, y=y + .3, z=3.5, ry=.5)
    # Ceramic vase with stems
    vs = lathe([(0, 0), (3.6, 0), (4, .4), (4.9, 2.6), (5.35, 4.1), (5.4, 4.4), (5.5, 6), (4.6, 9), (2.8, 11.2), (2.6, 12), (3.2, 13), (2.8, 13), (2.2, 12), (2.3, 11), (0, 10.5)], 36)
    add('furn', 'gloss', vs.at(18, 20.5, -4), np.where((vs.v[:, 1] < 4.2)[:, None], lin('#c98f6a'), lin('#4f8791')))
    for i in range(9):
        a, k = i * 2.4, rng.uniform(1.5, 6.5); h = rng.uniform(8, 15); top = np.array([18 + math.cos(a) * k, 33 + h, -4 + math.sin(a) * k])
        add('furn', 'leaf', tube([(18, 31.5, -4), (18 + math.cos(a) * k * .35, 33 + h * .5, -4 + math.sin(a) * k * .35), tuple(top)], .22, 5), '#5d8242', .3)
        c = ['#f3d9d2', '#e88a72', '#f6efe0', '#e7b04a'][i % 4]; n = 9
        for ring_, rad, tl in ((0, 2.7, 1.2), (1, 2.0, .7)):
            for p in range(n): add('furn', 'leaf', leaf(rad, rad * .62, .15, -.7, .8, 3).at(rx=tl, ry=p * 2 * PI / n + ring_ * .35).at(*top, rx=.35 * math.sin(a), rz=-.35 * math.cos(a)), c, .3)
        add('furn', 'matte', ball(.75, 9, 6, .7).at(*top), '#c99a35' if i % 4 else '#5a3a22', .3)
        if i % 2 == 0: add('furn', 'leaf', leaf(5, 2, .2, .8).at(18 + math.cos(a) * k * .4, 33 + h * .42, -4 + math.sin(a) * k * .4, rx=1, ry=PI / 2 - a), '#4c7838', .4)
    # Mug on a coaster, remote, open sketch pad and pencils
    add('furn', 'card', cyl(3.2, 3.2, .3, 28).at(-20, 20.5, -11), '#caa06c'); add('furn', 'gloss', lathe([(0, 0), (2.1, 0), (2.3, .3), (2.35, 5), (2.1, 5), (2, .8), (0, .7)], 28).at(-20, 20.8, -11), '#4f7f8c')
    add('furn', 'gloss', tube([(-17.9, 24.6, -11), (-16.4, 24.4, -11), (-15.9, 23, -11), (-16.6, 21.9, -11), (-17.9, 21.9, -11)], .32, 7), '#4f7f8c'); add('furn', 'gloss', cyl(2, 2, .1, 24, 0).at(-20, 25, -11), '#3a2013')
    rm = [('rubber', box(2.6, 1, 9.4, .4), '#232327')] + [('rubber', cyl(.32, .32, .25, 8).at((i % 3 - 1) * .75, .95, (i // 3) * 1.1 - 3.4), '#6d6d75' if i else '#c23b2e') for i in range(18)]; put('furn', rm, .5, x=27, y=20.5, z=11, ry=.5)
    add('furn', 'art_drawing2', sheet(12, 9).at(0, .1, 4.5, rx=-PI / 2).at(6, 20.5, 11, ry=-.25)); add('furn', 'matte', box(12.2, .08, 9.2, 0).at(6, 20.5, 11, ry=-.25), '#fbf8f0')
    for x, z, r, c in ((13.4, 13, .9, '#c4392f'), (12.6, 7, 2.2, '#2e6fa5'), (-2, 14.5, .2, '#e0a92f')): pencil('furn', x, 20.5, z, r, c)


def pencil(page, x, y, z, r, c):
    put(page, [('satin', lathe([(0, 0), (.38, 0), (.38, 6.4)], 6).at(0, .38, 0, rz=PI / 2), c), ('oak', lathe([(.38, 6.4), (.12, 7.5)], 6).at(0, .38, 0, rz=PI / 2), '#f3d9ae'), ('matte', lathe([(.12, 7.5), (0, 7.9)], 6).at(0, .38, 0, rz=PI / 2), c)], .3, x=x, y=y, z=z, ry=r)


def shelf(rng):
    sx, z0, cw, ch = 67, -72, 25, 24; O = lambda g: add('furn', 'satin', g, '#f3efe6')
    for i in range(4): O(box(13, 74, 2, .25, 2).at(sx, 0, z0 + i * cw))
    for j in range(4): O(box(12.8, 2, 77, .25, 2).at(sx, j * ch, z0 + cw * 1.5))
    def row(iz, jy, seed, fill=1.0, flip=False, hmin=12.5):
        r = np.random.default_rng(seed); z, end, y = z0 + iz * cw + 1.2, z0 + (iz + 1) * cw - 1.2, jy * ch + 2; stop = z + (end - z) * fill; last = None
        while True:
            t = r.uniform(1.4, 3.6); h = min(20.5, r.uniform(hmin, 20)); d = r.uniform(7.6, 9.6); lean = 0
            if z + t > stop: break
            for m, g, c in book(t - .1, h, d, COVERS[int(r.integers(len(COVERS)))], LABELS[int(r.integers(4))]): add('furn', m, g.at(sx + (-.6 if not flip else .6) + r.uniform(-.5, .5), y, z + t / 2, ry=PI if flip else 0, rx=lean), c, .55)
            z += t
        if fill < 1 and end - z > 6:   # one book slumped against the rest
            h = 15; a = -.24
            for m, g, c in book(2.2, h, 8.6, COVERS[(seed * 5) % len(COVERS)], '#f4efe2'): add('furn', m, g.at(sx, y + .25, z + 1.2 + h * .235, rx=a, ry=PI if flip else 0), c, .55)
        return z
    def pile(x, y, z, items, r0=0):
        for k, (t, w, d, c) in enumerate(items):
            for m, g, q in book(t, d, w, c, '#efe4cc'): add('furn', m, g.at(0, -d / 2, 0).at(0, t / 2, 0, rx=PI / 2).at(x, y, z, ry=r0 + .12 * math.sin(k * 2.1 + z)), q, .55)
            y += t
        return y
    row(0, 0, 11, .97); row(2, 0, 7, .62, True); row(2, 1, 21, .66); row(0, 2, 4, .72, True)
    # Fabric storage box, bottom middle
    add('furn', 'fabric', box(12, 17, 21, 1, 2).at(sx, 2, -34.5), '#d9cdb6'); 
    for s in (-1, 1): add('furn', 'fabric', tube([(sx + s * 6, 13.5, -37), (sx + s * 7.1, 11.5, -36), (sx + s * 7.1, 11.5, -33), (sx + s * 6, 13.5, -32)], .45, 6), '#8b7358')
    # Ends: a small robot and a jar next to the half-filled rows
    rb = [('satin', box(4.6, 5, 3.6, .5).at(0, 3, 0), '#5f97a8'), ('satin', box(3.6, 3, 3.2, .5).at(0, 8.4, 0), '#e9b94c'), ('metal', cyl(.6, .6, .8, 8).at(0, 7.8, 0), '#aaa49a'), ('metal', cyl(.15, .15, 2, 6, 0).at(0, 11.2, 0), '#aaa49a'), ('gloss', ball(.45, 8, 6).at(0, 13, 0), '#c9402f')]
    for s in (-1, 1): rb += [('metal', box(1.4, 3, 2, .3, 1).at(s * 1.2, 0, 0), '#8f8a82'), ('metal', box(1, 4, 1.4, .3, 1).at(s * 2.9, 3.6, 0), '#8f8a82'), ('gloss', cyl(.6, .6, .4, 10).at(s * .85, 10, 1.5, rx=PI / 2), '#f8f4e6')]
    put('furn', rb, .7, x=sx - 1, y=2, z=-2.6, ry=-1.2)
    add('furn', 'gloss', lathe([(0, 0), (2.6, 0), (3, .5), (3.2, 5), (2.5, 7), (2.5, 8), (2.8, 8.2), (2.8, 9.2), (.8, 9.8), (.9, 10.8), (0, 11.2)], 26).at(sx, 50, -51.5), '#7fa39b')
    # Globe on its stand (top middle)
    gb = ball(7.4, 30, 20); n = gb.v / 7.4 - (0, 1, 0); q = sum(np.sin(n @ np.array(k) + p) * a for k, p, a in (((2.1, 1.2, .4), .3, 1), ((-1.4, 2.6, 1.9), 1.7, .8), ((3.3, -1.1, 2.7), 4, .6), ((-4.5, 2.2, 4.1), 2, .35)))
    col = np.where((q > .15)[:, None], np.where((np.abs(n[:, 1]) > .55)[:, None], lin('#d9cfa4'), lin('#8fae62')), lin('#3f7fa6')); col = np.where((np.abs(n[:, 1]) > .9)[:, None], lin('#f2efe6'), col)
    a = np.linspace(-1.45, 1.45, 15); gl = [('gloss', gb.at(0, -7.4, 0), col), ('metal', tube([(math.cos(t) * 8.2, math.sin(t) * 8.2, 0) for t in a], .35, 6), '#b99a5b')]
    put('furn', gl, x=sx, y=60.4, z=-34.5, rz=.41, ry=.7); put('furn', [('walnut', lathe([(0, 0), (4.6, 0), (4.6, .6), (3, 1.3), (.8, 1.9), (.7, 2.6), (0, 2.6)], 26), '#ffffff')], x=sx, y=50, z=-34.5)
    # Low things in the open cells
    y = pile(sx, 26, -60, [(2.2, 9, 14, '#7a3d58'), (1.8, 8.4, 13, '#e7ddc8'), (2.4, 8, 12, '#3f6b4f')]); add('furn', 'gloss', lathe([(0, 0), (1.8, 0), (2.4, 2), (2.6, 4), (2.2, 4), (0, 3.4)], 20).at(sx, y, -60), '#e6e1d6')
    r = np.random.default_rng(3)
    for i in range(14): add('furn', 'leaf', leaf(r.uniform(2.4, 4), 1.1, .3, .7).at(sx, y + 3.2, -60, rx=r.uniform(.2, 1.1), ry=i * 2.4), '#6f9c63', .4)
    y = pile(sx, 50, -10, [(2, 9, 15, '#22506e'), (2.4, 8.6, 14, '#c96a35')]); put('furn', dinolet(), .7, x=sx, y=y, z=-10, ry=2.6, s=.36)
    # On top: trailing plant, woven box, framed photo
    add('furn', 'gloss', lathe([(0, 0), (3.6, 0), (4, .4), (5, 7), (5.2, 7.6), (4.6, 7.6), (4.2, 6.6), (0, 6.4)], 30).at(sx, 74, -61), '#f0ebe0'); add('furn', 'matte', cyl(4.3, 4.3, .4, 20, 0).at(sx, 80.2, -61), '#4a3526')
    for i in range(11):
        az = i * 2 * PI / 11 + .2; out, fall = r.uniform(5.5, 8), r.uniform(4, 20) * (1 if abs(math.cos(az)) > .45 else .25); base = np.array([sx, 80.6, -61.]); d = np.array([math.cos(az), 0, math.sin(az)])
        pts = [base + d * out * min(1, k * 1.9) + np.array([0, 1.8 * math.sin(min(1, k * 1.9) * PI) - fall * max(0, k - .42) / .58, 0]) for k in np.linspace(0, 1, 9)]
        add('furn', 'leaf', tube(pts, .14, 4), '#6a8c45', .2)
        for k in range(1, 9): add('furn', 'leaf', leaf(r.uniform(2, 3), 1.9, .25, .5, .8, 3).at(*pts[k], rx=r.uniform(1.3, 2.3), ry=PI / 2 - az + (1 if k % 2 else -1) * .8), ['#5f8f3f', '#79a552', '#4d7d36'][k % 3], .3)
    add('furn', 'card', box(11, 9, 17, .8).at(sx, 74, -14, ry=.04), '#e3c9a2'); add('furn', 'card', box(11.6, 2.4, 17.6, .6).at(sx, 82.4, -14, ry=.04), '#d6b98e')
    ph = art('art_drawing2', 8, 6, '#ffffff', .8, 'walnut'); put('furn', ph, .7, x=sx - 1, y=74, z=-37, rx=-.16, ry=-PI / 2 + .3); put('furn', [('walnut', box(1.4, 7, .4, .1, 1).at(0, 0, 0, rx=.25), '#ffffff')], .5, x=sx + 1.6, y=74, z=-36.6, ry=-PI / 2 + .3)


_DINO = []
def dinolet():
    if not _DINO: _DINO.extend(dino(1100))
    return _DINO


def lamp():
    M = lambda g, c='#3a3532': add('furn', 'metal', g.at(-97, 0, -62), c)
    M(lathe([(0, 0), (8.8, 0), (9, .3), (9, 1), (8.2, 1.6), (2, 2), (1.4, 3), (1.1, 4)], 40)); M(lathe([(1.0, 3), (1.0, 64)], 14)); M(lathe([(1.4, 40), (1.4, 42)], 14), '#b99a5b'); M(cyl(1.5, 1.5, 4, 14).at(0, 62, 0), '#b99a5b')
    for k in range(3): a = k * 2 * PI / 3; M(tube([(math.cos(a) * .8, 77, math.sin(a) * .8), (math.cos(a) * 9.6, 77, math.sin(a) * 9.6)], .18, 4), '#b99a5b')
    M(tube([(0, 64, 0), (0, 77.5, 0)], .3, 6), '#b99a5b')
    add('furn', 'linen', lathe([(13, 62), (9.8, 78)], 44).at(-97, 0, -62), '#ffe6bd'); add('furn', 'linen', lathe([(9.6, 78), (12.8, 62)], 44).at(-97, 0, -62), '#fff0d0')
    for r, y in ((12.95, 62.1), (9.75, 77.9)): add('furn', 'fabric', tube([(math.cos(a) * r - 97, y, math.sin(a) * r - 62) for a in np.linspace(0, 2 * PI, 41)[:-1]], .3, 5, True), '#e6cfa3', .4)
    add('furn', 'glow', ball(2.6, 16, 12).at(-97, 66.6, -62), '#ffd9a0', .1)


def carton():
    bx, bz, bw, bd, bh = -98, 12, 32, 36, 27; C = lambda g, c='#ffffff', w=1.1: add('furn', 'card', g, c, w); E_ = '#caa57a'
    for s in (-1, 1): C(box(1.0, bh, bd, .12, 1).at(bx + s * bw / 2, 0, bz))
    C(box(bw + 1, 1, bd, .12, 1).at(bx, bh, bz)); C(box(bw - 1, .35, bd, 0).at(bx, .02, bz), '#e8d6bd')
    def bent(w, l, sag):   # a flap that bows a little
        def fn(x, y, z): return (x, y, sag * math.sin(y / l * PI) + .15 * math.sin(x * .5))
        a = sheet(w, l, 4, 5, fn); b = Geo(a.v - (0, 0, .55), [f[::-1] for f in a.f], a.uv.reshape(-1, 4, 2)[:, ::-1].reshape(-1, 2)); a.uv = a.uv * (w, l); b.uv = b.uv * (w, l)
        rim = box(w, .3, .6, 0).at(0, l - .15, -.28); return join(a, b, rim, *[box(.3, l, .6, 0).at(s * (w / 2 - .1), 0, -.28) for s in (-1, 1)])
    for s in (-1, 1):
        e = bz + s * bd / 2
        C(bent(bw, 11.5, .5).at(0, 0, 0, rx=-1.36 if s > 0 else .5).at(bx, bh + 1.0, e, ry=0 if s > 0 else PI), '#f6ead9')                       # top flap: one folded back over the box, one up
        C(bent(bw - 1, 11, .3).at(rx=PI / 2 - .03).at(bx, .5, e, ry=0 if s > 0 else PI), '#eedcc4')          # bottom flap on the floor
        for q in (-1, 1): C(flap(bent, bh, q, s, bx, bw, e), '#f0dfc7')
    add('furn', 'gloss', box(5, .06, bd + .4, 0).at(bx, bh + 1.0, bz), '#cda468', .6)
    ink = '#4b3626'; side = dict(x=bx + bw / 2 + .52, ry=PI / 2)
    for z in (4, 9): add('furn', 'matte', slab([(-.7, 0), (.7, 0), (.7, 4.6), (2, 4.6), (0, 7.4), (-2, 4.6), (-.7, 4.6)], .06, 0).at(y=13, z=bz + z, **side), ink, .4)
    add('furn', 'matte', box(8, .7, .06, 0).at(y=11, z=bz + 6.5, **side), ink, .3)
    for i, w_ in enumerate((9, 11, 7)): add('furn', 'matte', box(w_, .8, .06, 0).at(y=19 - i * 1.8, z=bz - 9 + (11 - w_) / 2, **side), ink, .3)
    # Fairy lights strung inside, so the tunnel glows
    p = [(bx + 14.6 * q, 24.6 - 1.5 * abs(math.sin(k * PI / 3)), bz - 16.5 + 33 * k / 12) for q in (-1, 1) for k in range(13)]
    for q in (0, 1):
        add('furn', 'rubber', tube(p[q * 13:q * 13 + 13], .13, 4), '#3f5a3c', .2)
        for k in range(0, 13, 2): add('furn', 'glow', ball(.5, 8, 6, 1.3).at(*(np.array(p[q * 13 + k]) - (0, 1.2, 0))), '#ffc27a', .1)
    # Crayoned porthole by the child: a rocket window
    add('furn', 'satin', tube([(bx + bw / 2 + .6, 9 + math.sin(a) * 4 + .2 * math.sin(a * 5), bz - 9 + math.cos(a) * 4) for a in np.linspace(0, 2 * PI, 25)[:-1]], .22, 4, True), '#c4392f', .3)


def flap(bent, bh, q, s, bx, bw, e):
    """Side flap hinged on the box's vertical edge, swung outwards. q: left/right side, s: which end."""
    a = .85; g = bent(bh - 2, 11, .4)                       # flap grows along +y from its hinge
    d = np.array([q * math.sin(a), 0, s * math.cos(a)]); h = np.array([0, 1, 0.]); n = np.cross(h, d); R = np.stack([h, d, n], 1)
    if np.linalg.det(R) < 0: n = -n; R = np.stack([h, d, n], 1)
    return Geo(g.v @ R.T + (bx + q * bw / 2, bh / 2, e), g.f, g.uv)


def grain(g, k=1.7):
    g.mapped(); g.uv = g.uv * k; return g


def media():
    # Low oak unit on short legs, white fronts
    U = lambda m, g, c='#ffffff', w=1.0: add('furn', m, (grain(g, 1.5) if m in ('oak', 'walnut') else g).at(0, 0, 84), c, w)
    U('oak', box(96, 1.6, 20, .3).at(0, 15.4, 0)); U('oak', box(95.4, 1.4, 19.4, .2, 1).at(0, 3, .2)); 
    for x in (-47.2, -16, 16, 47.2): U('oak', box(1.6, 12.6, 19.4, .15, 1).at(x, 3.6, .2))
    U('oak', box(94, 12, .6, 0).at(0, 4, 9.4))
    for x in (-44, 44):
        for z in (-7, 7): U('walnut', cyl(.8, 1.4, 3.1, 12).at(x, 0, z))
    for x in (-31.6, 31.6):
        for i in (0, 1): U('satin', box(29.6, 5.5, 1, .25).at(x, 4.4 + i * 5.7, -9.6), '#f1eee6'); U('metal', box(6, .5, .5, .2, 1).at(x, 7.2 + i * 5.7, -10.7), '#b99a5b', .4)
    # Open bay: console, controller lead and board games
    U('satin', box(17, 2.6, 12, .5).at(-3, 4.4, 1), '#232326'); U('glow', box(.5, .3, .1, 0).at(3.6, 5.6, -5.05), '#8fd0ff', .1)
    for i, (w_, h, c) in enumerate(((20, 2.4, '#b9412f'), (18.6, 2, '#2d6b8c'))): U('satin', box(w_, h, 13, .25, 1).at(1.5, 7 + i * 2.4, 1, ry=.03 * (1 - 2 * i)), c, .6)
    # Television
    U('metal', box(20, .7, 9, .3).at(0, 17, 2), '#26262a'); U('metal', box(5, 5, 1.4, .3).at(0, 17.5, 5), '#26262a'); U('satin', box(66, 38, 1.5, .5, 2).at(0, 19, 3.2), '#141417'); U('satin', box(44, 22, 2.4, 1).at(0, 24, 4.6), '#17171a')
    add('furn', 'art_tv', sheet(64.2, 36.2).at(0, 19.9, 84 + 2.42, ry=PI), '#ffffff', .6)
    for s in (-1, 1):
        sp = [('walnut', box(7, 14, 8, .4), '#e8d7c8'), ('matte', box(6.2, 13.2, .3, .1, 1).at(0, .4, -4), '#1d1c1c')]
        for y, r in ((5, 2.5), (10.4, 1.3)): sp += [('rubber', lathe([(r, 0), (r, .35), (r * .86, .5), (r * .78, .2), (r * .3, -.6), (0, -.6)], 22).at(0, y, -4.1, rx=-PI / 2), '#2a2a2c'), ('metal', ball(r * .3, 10, 6, .6).at(0, y, -3.6, rx=-PI / 2), '#8d8a86')]
        put('furn', sp, .8, x=s * 42, y=17, z=82, ry=-s * .12)
    pad = blob([((0, 1.2, 0), (2.4, .8, 1.5), 0)] + [((s * 2.4, 1.1, .7), (1.25, .85, 2.1), 0) for s in (-1, 1)], .22, 5, 700); pd = [('satin', pad, '#ece9e2')] + [('rubber', cyl(.45, .55, .5, 10).at(s * 1.1, 1.8, .7), '#2a2a2e') for s in (-1, 1)] + [('gloss', ball(.22, 6, 5).at(2.4 + math.cos(a) * .6, 1.85, -.4 + math.sin(a) * .6), c) for a, c in ((0, '#c4392f'), (1.57, '#4f8f4b'), (3.14, '#2e6fa5'), (4.71, '#e0a92f'))]
    put('furn', pd, .6, x=-29, y=17, z=78, ry=2.7)
    add('furn', 'gloss', lathe([(0, 0), (2.4, 0), (3.1, 5), (2.7, 5), (0, 4.4)], 22).at(29.5, 17, 85), '#c96a4a')
    r = np.random.default_rng(9)
    for i in range(18): add('furn', 'leaf', leaf(r.uniform(6, 11), 1.3, .3, r.uniform(.2, .8)).at(29.5, 21.2, 85, rx=r.uniform(.08, .5), ry=i * 2.4), ['#5b8550', '#79a066'][i % 2], .4)


def toys(rng):
    for x, y, z, c, r in ((96, 0, 70, '#d9564a', .2), (107, 0, 73, '#4b93ad', -.1), (101, 11.05, 71, '#e6b445', .4), (-60, 0, 81, '#6aa45c', .3)): put('furn', alpha_block(11, c), x=x, y=y, z=z, ry=r)
    put('furn', dino(), 1.3, x=24, y=.85, z=38, ry=2.2, s=.62)
    # Wooden railway: eight curved pieces with two grooves; the train itself moves
    rx, rz, rr = RAIL
    for k in range(8):
        a0, a1 = k * PI / 4 + .008, (k + 1) * PI / 4 - .008; pf = [(-2.6, 0), (-2.6, .75), (-2.45, .9), (-2.2, .9), (-2.15, .62), (-1.45, .62), (-1.4, .9), (1.4, .9), (1.45, .62), (2.15, .62), (2.2, .9), (2.45, .9), (2.6, .75), (2.6, 0)]
        v = [((rr + d) * math.cos(a), y, (rr + d) * math.sin(a)) for a in np.linspace(a0, a1, 9) for d, y in pf]; m = len(pf)
        f = [(i * m + j, i * m + j + 1, (i + 1) * m + j + 1, (i + 1) * m + j) for i in range(8) for j in range(m - 1)]; f = [x[::-1] for x in f + [tuple(range(m))[::-1], tuple(8 * m + j for j in range(m))]]
        add('furn', 'oak', grain(Geo(v, f), 1.6).at(rx, 0, rz), ('#f3dfbb', '#ecd3a8')[k % 2], .8, 30)
    # Castle of building blocks by the TV wall
    for g, x, y, c in ((box(5, 9, 5, .35), -9, 0, '#d9564a'), (box(5, 9, 5, .35), 9, 0, '#4b93ad'), (box(5, 5, 5, .35), 0, 0, '#e6b445'), (box(24, 3, 5, .3), 0, 9, '#f1dcb8'), (cyl(2.3, 2.3, 5, 20), -8, 12, '#6aa45c'), (cyl(2.3, 2.3, 5, 20), 8, 12, '#e6b445'),
                       (lathe([(2.7, 0), (2.6, .3), (0, 5)], 20), -8, 17, '#d9564a'), (lathe([(2.7, 0), (2.6, .3), (0, 5)], 20), 8, 17, '#4b93ad'), (slab([(-5, 0), (5, 0), (0, 5)], 4.8, .25), 0, 12, '#d9564a')): add('furn', 'satin', g.at(x, y, 0, ry=.0 if y == 9 else .05 * math.sin(x)).at(72, 0, 86, ry=.06), c, .8)
    # Ring stacker under the window side
    st = [('oak', cyl(5, 5, 1.2, 30), '#f1dcb8'), ('oak', cyl(.8, .8, 12, 12).at(0, 1, 0), '#f1dcb8'), ('gloss', ball(1.6, 14, 10).at(0, 12, 0), '#c4392f')]; y = 1.2
    for r, c in ((4.8, '#3f7fa6'), (4.2, '#6aa45c'), (3.6, '#e6b445'), (3.0, '#e08a3a'), (2.4, '#d9564a')): st.append(('gloss', lathe([(1, .3), (r - .9, .02), (r, 1), (r - .9, 1.98), (1, 1.7)], 26).at(0, y, 0), c)); y += 2.02
    put('furn', st, .8, x=117, z=-34)
    # Striped ball
    b = ball(7, 36, 18); a = np.arctan2(b.v[:, 2], b.v[:, 0]); s = np.floor((a + PI) / (2 * PI) * 6 + 1e-4).astype(int) % 6
    pal = np.array([lin(c) for c in ('#d9564a', '#f4efe2', '#3f7fa6', '#f4efe2', '#e6b445', '#f4efe2')]); add('furn', 'gloss', b.at(0, -7, 0).at(116, 7, 82, rx=.7, rz=.5), pal[s])
    # Basket of toys and floor plant beside the shelf
    prof = [(0, 0), (7.4, 0)] + [(8 + 1.5 * (i / 14) + .28 * (i % 2), .3 + i * .85) for i in range(15)] + [(9.6, 12.8), (9, 12.9), (8.7, 12), (7.6, 1), (0, .8)]
    add('furn', 'card', lathe(prof, 40).at(93, 0, -83), '#e8cda4', 1, 80)
    for s in (-1, 1): add('furn', 'card', tube([(93 + math.cos(t) * 3.4, 12.2 + math.sin(t) * 4, -83 + s * 9.4) for t in np.linspace(0, PI, 9)], .55, 7), '#cfa876')
    add('furn', 'gloss', ball(4.4, 20, 14).at(90, 8, -81), '#d9564a'); add('furn', 'satin', ball(3.6, 18, 12).at(97, 8.4, -86), '#4b93ad'); put('furn', alpha_block(5.4, '#e6b445'), .6, x=95.6, y=10.4, z=-79, rx=.5, ry=.4, rz=.3); put('furn', dinolet(), .6, x=90, y=9, z=-87, rx=-.3, ry=.8, rz=.4, s=.34)
    pot = [('gloss', lathe([(0, 0), (7, 0), (7.6, .6), (9, 14), (9.2, 15), (8.4, 15), (8, 13.4), (0, 13)], 40), '#e9e3d6'), ('matte', cyl(8, 8, .6, 26, 0).at(0, 13, 0), '#46322a')]
    put('furn', pot, x=115, z=-80); put('furn', plant(np.random.default_rng(12), 58, 44, 15, 1.6, 3), .7, x=115, y=13, z=-80)
    # Knitted pouf by the sofa
    pr = [(0, 0), (8, 0)] + [(11.5 * math.sin(.55 + 2.05 * i / 10) ** .6 + .3 * (i % 2), .4 + 9.6 * i / 10) for i in range(11)] + [(5, 11), (1, 10.6), (0, 10.5)]
    add('furn', 'wool', lathe(pr, 44).at(-73, 0, -48), '#7fa39b', 1, 80)
    # Child's sneakers kicked off by the wall
    for x, z, r, m in ((-119, 58, 1.9, 1), (-114, 66, 1.35, -1)): put('furn', sneaker(m), .9, x=x, z=z, ry=r)
    # Crayons and a sheet on the floor, stray bricks
    add('furn', 'art_drawing1', sheet(14, 10.4).at(0, 0, 5.2, rx=-PI / 2).at(-112, .12, 80, ry=.5)); 
    for i, (x, z, r, c) in enumerate(((-104, 86, .4, '#2e6fa5'), (-121, 74, 1.4, '#c4392f'), (-102, 76, 2.6, '#6aa45c'))): pencil('furn', x, .05, z, r, c)
    for i, (x, z, c) in enumerate(((82, 60, '#c4392f'), (87, 78, '#2e6fa5'), (118, 58, '#e0a92f'), (-46, 72.5, '#e0a92f'), (-40, 70, '#c4392f'), (112, 48, '#3f8a6a'))):
        bk = [('gloss', box(3.2, 1.9, 1.6, .1, 1), c)] + [('gloss', cyl(.48, .48, .4, 10, .06).at(a * .8 + b_, 1.9, 0), c) for a in (-1, 1) for b_ in (-.4, .4) if b_ > 0 or a] ; put('furn', bk, .5, x=x, y=.02, z=z, ry=i * 1.7)


def sneaker(m):
    """Left/right canvas shoe about 13 long, toe towards +x."""
    up = blob([((3.4, 1.9, m * .15), (3.4, 1.7, 2.1), 0), ((.2, 2.7, 0), (3, 2.3, 1.95), -.25), ((-3, 3.2, 0), (2.5, 3, 1.85), 0), ((-3.2, 5.2, 0), (2.1, 1.8, 1.65), 0)], .28, 5, 1700); v = up.v
    c = np.where((v[:, 0] > 4.1)[:, None], lin('#f2eee3'), lin('#c4452f')); c = np.where(((v[:, 0] < -4.9) & (v[:, 1] < 6))[:, None], lin('#f2eee3'), c)
    sole = [(math.cos(a) * 6.1 + .3, math.sin(a) * (2.15 + .35 * math.cos(a)) + m * .2 * math.cos(a)) for a in np.linspace(0, 2 * PI, 25)[:-1]]
    out = [('fabric', up, c), ('rubber', slab(sole, 1.3, .2).at(0, .65, 0, rx=-PI / 2), '#f2eee3'), ('matte', cyl(1.55, 1.5, .2, 18, 0).at(-3.1, 6.75, 0, s=1), '#2c2624')]
    for i in range(4): x = 2.1 - i * 1.1; y = 3.7 + i * .72; out.append(('fabric', tube([(x, y - .5, -1.3), (x - .1, y + .15, -.5), (x - .1, y + .15, .5), (x, y - .5, 1.3)], .2, 5), '#ffffff'))
    return out


def fan():
    for i in range(4):
        a = i * PI / 2; g = [('walnut', slab([(-9.5, -2.3), (-8, -2.9), (9.5, -3.1), (10.6, -2), (10.6, 2), (9.5, 3.1), (-8, 2.9), (-9.5, 2.3)], .55, .12).at(0, 0, 0, rx=-PI / 2).at(16.4, .1, 0, rx=.2), '#ffffff'), ('metal', box(6.6, .4, 2.6, .15, 1).at(6.2, -.1, 0, rx=.1), '#b99a5b')]
        for s in (-1, 1): g.append(('metal', cyl(.35, .35, .3, 8).at(8.4, .45, s * .7), '#d8c08a'))
        put('fan', g, ry=a)
    add('fan', 'satin', lathe([(0, -5), (2.4, -5), (3.8, -4.2), (4.9, -2.4), (5, -.6), (4.4, .6), (2.4, 1.6), (1.2, 2.2), (0, 2.2)], 32), WHITE); add('fan', 'metal', lathe([(5.02, -1.6), (5.12, -1.2), (5.02, -.8)], 32), '#b99a5b')


def wall_shelf(w, books, seed, extra=(), **t):
    """Oak board on two brackets with books and a few things on it, back to the wall, facing +z."""
    r = np.random.default_rng(seed); out = [('oak', grain(box(w, 1.6, 8, .25, 2).at(0, 0, 4.1)), '#f1dcb8')]
    for s in (-1, 1): out.append(('satin', slab([(0, 0), (0, -5), (.8, -5), (6.4, -.8), (6.4, 0)], .8, .15).at(ry=-PI / 2).at(s * (w / 2 - 4), 0, 0), '#3a3532'))
    x = -w / 2 + 1.5
    for i in range(books):
        th = r.uniform(1.6, 3); h = r.uniform(9, 13)
        for m, g, c in book(th - .1, h, 6.6, COVERS[int(r.integers(len(COVERS)))], LABELS[int(r.integers(4))]): out.append((m, g.at(ry=PI / 2).at(x + th / 2, 1.6, 4), c))
        x += th
    put('furn', out + [(m, g.at(0, 1.6, 4), c) for m, g, c in extra], .5, **t)


def shelves():
    pot = lambda x, c: [('gloss', lathe([(0, 0), (2.2, 0), (2.9, 4.6), (2.5, 4.6), (0, 4)], 20).at(x, 0, 0), c)] + [('leaf', leaf(6 + i % 3, 1.5, .3, .5).at(x, 3.8, 0, rx=.15 + .1 * (i % 4), ry=i * 2.4), ['#5b8550', '#79a066'][i % 2]) for i in range(12)]
    wall_shelf(28, 5, 31, pot(9, '#e9b94c') + [(m, g.at(2.2, 0, .4), c) for m, g, c in alpha_block(4.6, '#d9564a')], x=-X, y=60, z=-56, ry=PI / 2)
    boat = [('walnut', slab([(-6, 2.6), (-4.6, 0), (4.4, 0), (6.4, 2.8)], 3.2, .3), '#ffffff'), ('oak', cyl(.25, .2, 11, 8).at(.6, 2.4, 0), '#f1dcb8'), ('matte', sheet(1, 1, 5, 5, lambda x, y, z: (.9 + (x + .5) * 4.8 * (1 - y) + .01, 3.4 + y * 9, .8 * math.sin((x + .5) * PI) * (1 - y))), '#f6efe0'), ('matte', sheet(1, 1, 5, 5, lambda x, y, z: (.9 - (.5 - x) * 0 - (.5 - x) * 5.4 * (1 - y), 3.4 + y * 8, .7 * math.sin((x + .5) * PI) * (1 - y))), '#d9674e')]
    wall_shelf(48, 8, 32, pot(20, '#7fa39b') + [(m, g.at(7, 0, 0), c) for m, g, c in boat], x=8, y=68, z=Z, ry=PI)


def train():
    """The toy train: engine and wagon are pages of their own, nose towards -z, wheels on y 0."""
    wheels = lambda pg, zs, r=1.15: [add(pg, 'satin', cyl(r, r, .7, 18).at(s * 2.15 - .35, r - .28, z, rz=-PI / 2), '#3a3532') for s in (-1, 1) for z in zs] + [add(pg, 'metal', ball(.3, 8, 6).at(s * 2.55, r - .55, z), '#d8b45e') for s in (-1, 1) for z in zs]
    A = lambda m, g, c: add('train', m, g, c); red, blue, black = '#c4392f', '#2e6fa5', '#2f2c2a'
    A('oak', grain(box(4, 1.1, 8.8, .3)).at(0, 1.1, 0), '#f1dcb8'); wheels('train', (-2.7, 0, 2.7))
    A('satin', cyl(1.75, 1.75, 5.4, 26, .3).at(0, 4, .9, rx=-PI / 2), red); A('satin', cyl(1.8, 1.8, .5, 26, .1).at(0, 4, -4.0, rx=-PI / 2), '#e0a92f'); A('satin', lathe([(0, 0), (1.45, 0), (1.2, .25), (0, .35)], 22).at(0, 4, -4.5, rx=-PI / 2), black)
    A('satin', box(4.2, 4.4, 2.9, .3).at(0, 2.2, 2.6), red); A('satin', box(4.9, .7, 3.7, .3).at(0, 6.6, 2.6), blue)
    for s in (-1, 1): A('matte', box(.1, 1.7, 1.6, .03, 1).at(s * 2.1, 4.3, 2.6), '#f6e9c8')
    for z in (4.05, 1.15): A('matte', box(2.4, 1.3, .1, .03, 1).at(0, 5.1, z), '#f6e9c8')
    A('satin', lathe([(0, 0), (.7, 0), (.7, 1.3), (1.15, 2.4), (.8, 2.4), (.5, 1.6), (0, 1.5)], 18).at(0, 5.5, -2.7), black); A('metal', ball(.65, 14, 9).at(0, 5.45, -.4), '#d8b45e'); A('gloss', ball(.42, 10, 7).at(0, 5.9, -3.7), '#fff1c4')
    W = lambda m, g, c: add('wagon', m, g, c)
    W('oak', grain(box(4, 1.1, 7.8, .3)).at(0, 1.1, 0), '#f1dcb8'); wheels('wagon', (-2.3, 2.3))
    for s in (-1, 1): W('satin', box(.5, 1.9, 7.4, .15, 1).at(s * 1.8, 2.2, 0), '#3f8a6a'); W('satin', box(3.2, 1.9, .5, .15, 1).at(0, 2.2, s * 3.45), '#3f8a6a')
    for x, y, z, c, a in ((-.75, 2.25, -1.8, '#4b93ad', .1), (.6, 2.25, .3, '#d9564a', -.2), (-.5, 2.25, 2.1, '#e6b445', .3), (0, 4.1, -.9, '#6aa45c', .5)): W('satin', box(1.8, 1.8, 1.8, .22, 1).at(x, y, z, ry=a), c)
    for pg, z in (('train', 4.4), ('wagon', -3.9), ('wagon', 3.9)): add(pg, 'metal', cyl(.42, .42, .5, 10).at(0, 1.65, z, rx=PI / 2 if z > 0 else -PI / 2), '#8d8a86')


def balloon():
    """Hot-air balloon of tissue paper on a string, hung by its origin."""
    n = 10; cols = ('#d9574a', '#f7efdd'); add('balloon', 'matte', tube([(0, 0, 0), (0, -34.2, 0)], .1, 4), '#e9e4d8')
    prof = [(.3, -34.2), (2.2, -34.5), (4.2, -35.6), (5.6, -37.4), (6.25, -39.8), (6.2, -42), (5.4, -44.8), (4.1, -47.4), (3, -49.4), (2.5, -50.6)][::-1]; t = np.linspace(0, 1, len(prof)); pr, py = np.array(prof).T
    for k in range(n):   # each strip of paper puffs out between its seams
        def fn(x, y, z, k=k):
            a = (k + .5 + x) * 2 * PI / n; q = float(np.interp(y, t, pr)); q *= 1 + .05 * (1 - (2 * x) ** 2); return (math.sin(a) * q, float(np.interp(y, t, py)), math.cos(a) * q)
        add('balloon', 'matte', sheet(1, 1, 4, 18, fn), cols[k % 2], 1, 60)
    band = lambda y0, y1, c: add('balloon', 'satin', lathe([(np.interp(y, py, pr) * 1.055, y) for y in np.linspace(y0, y1, 4)], 40), c)
    band(-42.6, -41, '#2f6f86'); add('balloon', 'satin', tube([(math.sin(a) * 2.6, -50.6, math.cos(a) * 2.6) for a in np.linspace(0, 2 * PI, 25)[:-1]], .18, 6, True), '#2f6f86')
    add('balloon', 'matte', lathe([(2.45, -50.5), (2.9, -49.4), (3.9, -47.4)], 30), '#8a5a45')
    for k in range(4): a = (k + .5) * PI / 2; add('balloon', 'matte', tube([(math.sin(a) * 2.5, -50.6, math.cos(a) * 2.5), (math.sin(a) * 1.6, -53.4, math.cos(a) * 1.6)], .08, 4), '#6d573d')
    add('balloon', 'card', lathe([(0, -56), (1.6, -56), (1.8, -55.6), (2, -53.5), (2.15, -53.2), (1.75, -53.2), (1.6, -55.4), (0, -55.4)], 22), '#d9b27c'); add('balloon', 'satin', tube([(math.sin(a) * 2, -53.25, math.cos(a) * 2) for a in np.linspace(0, 2 * PI, 19)[:-1]], .24, 6, True), '#8b5a34')


def lap_views(L, n=24):
    """What the player sees, every 1/n of the lap: preview views 7, 8, 9..."""
    fr = L['frames']; out = []
    for i in range(n):
        f = fr[i * len(fr) // n]; p, t = np.array(f['p']), np.array(f['t']); out.append((tuple(p - t * 8 + (0, 2.1, 0)), tuple(p + t * 9 + (0, .95, 0)), 66))
    return out


def build(L):
    VIEWS[7:] = lap_views(L)
    rng = np.random.default_rng(2); _DINO.clear()
    shell(L); sofa(); coffee_table(rng); shelf(rng); lamp(); carton(); media(); toys(rng); shelves(); fan(); train(); balloon()
