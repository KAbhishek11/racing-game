"""The clock tower of Grandma's house from inside, modelled around the tables in src/races/tower.ts: a round reading room with the stair and the books
winding up its wall, and the works of the clock above. Angles are atan2(z, x): the sun and the clock face are at 0."""
import bpy, math, os, sys, numpy as np
from geo import *
from room_living import put, grain, pillow, lap_views
import room_tower_props as T
from room_tower_props import inward, sweep, rr, shelfprof, block, ring, rod, shade, tone, WOOD, DARK, PALE, IVORY, BRASS, OLDBRASS, IRON, BRONZE, STEEL, TIMBER

PI, RAD = math.pi, math.pi / 180
R, FLOOR, UNDER, EAVES, APEX = 90, 134, 126, 196, 252
STAIR = dict(a0=257 * RAD, a1=100 * RAD, y1=134, r0=74, n=30); LAND = 58 * RAD
TRAP, WELL = dict(x0=-44, x1=46, z0=42), dict(x=-10, z=-20, r=36)
SHELVES = [(264, 322, 0, 120), (130, 176, 0, 40), (188, 250, 84, 122)]
FACE = dict(x=88, y=160, r=24.6)
# angle, width, sill, top; the first two are the big ones the sun comes through
WINDOWS = [(0, 22, 24, 68), (0, 22, 86, 122), (22, 14, 30, 66), (-24, 14, 30, 66), (45, 14, 80, 116), (-24, 14, 86, 120), (72, 13, 62, 96), (-62, 13, 146, 170), (-140, 13, 146, 170), (152, 13, 146, 170), (52, 13, 146, 170)]
DEEP = 11
PANO = (-4, 60, 10)
VIEWS = [
    ((-46, 24, -14), (60, 40, 4), 74),        # reading room to the big window
    ((58, 26, 14), (-40, 34, -50), 74),       # books and stair
    ((-14, 26, -50), (16, 24, 60), 70),       # armchair, stove
    ((44, 100, -40), (-60, 60, 30), 74),      # half way up, looking down over the stair
    ((-60, 160, 40), (80, 160, -4), 74),      # clock room towards the face
    ((70, 168, 36), (-60, 146, -40), 74),     # clock room back
    ((0, 20, 0), (-6, 130, -10), 80),         # straight up the pendulum
]
SUN = {'color': [1, .77, .48], 'strength': 25.0}
SKY = {'color': [1, .93, .84], 'radiance': 9.0}
AMBIENT = .1
MATS = {'stone': ('plaster', 30, .92, 0, .9), 'limewash': ('plaster', 56, .95, 0, .8), 'floor': ('floor', 58, .42, 0, .6), 'velvet': ('fabric', 14, .95, 0, .5), 'brass': ('tin', 34, .3, .92, .2), 'bronze': ('tin', 40, .4, .9, .25), 'iron': ('tin', 34, .6, .55, .3),
        'china': (None, 30, .16, 0, 0), 'hide': (None, 30, .55, 0, 0), 'art_towerrug': (None, 0, .95, 0, 0), 'art_towerspines': (None, 0, .6, 0, 0), 'art_neontowerface': (None, 0, .35, 0, 0), 'art_towerglobe': (None, 0, .3, 0, 0)}
PRINTED = {'art_neontowerface': '#f0c070', 'art_towerspines': '#6d5238', 'art_towerglobe': '#8fa7a0', 'art_towerrug': '#6b3a34'}      # vertex colours of these stay white
ART = {'art_towermoon': '#2f3a50', 'art_towerplan': '#c9b48a', 'art_towersea': '#7f8a80'}
CREAM, ROCK = '#ece4d3', ('#b9ab94', '#a99c88', '#c6b79c', '#9f937f', '#b3a183')


def lamps(L):
    """Daylight in the windows the sun misses, the lamp, the stove, the gold of the clock face, and faint fills for light the dusty air scatters."""
    o = []
    for a, w, y0, y1 in WINDOWS[2:]: a *= RAD; o.append(dict(type='area', pos=(math.cos(a) * (R + DEEP + 1), (y0 + y1) / 2, math.sin(a) * (R + DEEP + 1)), size=(w, y1 - y0), dir=(-math.cos(a), -.12, -math.sin(a)), color='#f4f1ec', radiance=11))
    o += [dict(type='area', pos=(FACE['x'] - 3, FACE['y'], 0), size=(38, 38), dir=(-1, -.1, 0), color='#ffc674', radiance=9), dict(type='point', pos=(27, 30, 30), size=1.8, dir=(0, -1, 0), color='#ffc27c', radiance=75), dict(type='point', pos=(24.8, 13.4, 67.4), size=1.6, dir=(0, 0, -1), color='#ff8a3a', radiance=40)]
    return o + [dict(type='point', pos=(x, y, z), size=11, dir=(0, -1, 0), color='#ffe6c0', radiance=r) for x, y, z, r in ((-30, 30, 0, 2.6), (30, 30, -30, 2.0), (-20, 78, 20, 2.8), (20, 100, -20, 2.0), (-40, 168, 10, 3.6), (20, 172, 40, 2.6))]


# ---------------------------------------------------------------- pictures for the light; the game draws its own (src/races/tower_art.ts)
def pictures():
    folder = os.environ.get('ART_PNG', '')
    for n, h in {**ART, **PRINTED}.items():
        f = os.path.join(folder, n[4:] + '.png'); t = bpy.data.materials[n].node_tree; b = t.nodes['Principled BSDF']; [t.links.remove(l) for l in list(b.inputs['Base Color'].links)]; b.inputs['Base Color'].default_value = (*lin(h), 1)
        if folder and os.path.exists(f): i = t.nodes.new('ShaderNodeTexImage'); i.image = bpy.data.images.load(f); u = t.nodes.new('ShaderNodeUVMap'); u.uv_map = 'UVMap'; t.links.new(u.outputs[0], i.inputs[0]); t.links.new(i.outputs[0], b.inputs['Base Color'])
    f = os.path.join(folder, 'sky_tower.png')
    if folder and os.path.exists(f): t = bpy.data.materials['sky'].node_tree; i = t.nodes.new('ShaderNodeTexImage'); i.image = bpy.data.images.load(f); t.links.new(i.outputs[0], t.nodes['Principled BSDF'].inputs['Emission Color'])
    # Opal glass: the sun shines through it, its numerals and hands fall as shadows on the works
    n = 768; y, x = np.mgrid[0:n, 0:n]; x = (x + .5) / n * 2 - 1; y = 1 - (y + .5) / n * 2; r = np.hypot(x, y); im = np.ones((n, n, 3)) * lin('#f3c884'); D = lambda m, c='#1c120a': im.__setitem__(m, lin(c))
    D((r > .955) | (abs(r - .895) < .006) | (abs(r - .665) < .006) | (abs(r - .3) < .006) | (r < .07)); t = np.arctan2(x, y); q = (t / (PI / 30)) % 1; D((r > .9) & (r < .955) & (np.minimum(q, 1 - q) < .16)); q = (t / (PI / 6) + .5) % 1 - .5; D((abs(q) * PI / 6 * r < .004) & (r > .3) & (r < .665))
    for h, s in enumerate(('XII', 'I', 'II', 'III', 'IIII', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI')):
        a = -h * PI / 6; u = x * math.cos(a) - y * math.sin(a); v = x * math.sin(a) + y * math.cos(a) - .78; u = -u; w = {'I': .036, 'V': .075, 'X': .08}; k = -sum(w[c] for c in s) / 2; ok = abs(v) < .085     # seen from behind
        for c in s:
            m = k + w[c] / 2; k += w[c]; e = (u - m) / 1.0
            D(ok & ((abs(e) < .0125) if c == 'I' else (abs(e - (v + .085) * .17 + .0) < .009) | (abs(e + (v + .085) * .17) < .015) if c == 'V' else (abs(e - v * .34) < .009) | (abs(e + v * .34) < .015)))
    for a, l, w in ((-50 * RAD, .5, .035), (60 * RAD, .84, .024)): u, v = -x * math.cos(a) - y * math.sin(a), -x * math.sin(a) + y * math.cos(a); D((abs(u) < w * (1.15 - .8 * v / l)) & (v > -.16) & (v < l))
    pic = bpy.data.images.new('face', n, n); px = np.ones((n, n, 4), np.float32); px[..., :3] = im; pic.colorspace_settings.name = 'Non-Color'; pic.pixels.foreach_set(px[::-1].ravel()); pic.pack()
    t = bpy.data.materials['art_neontowerface'].node_tree; i = t.nodes.new('ShaderNodeTexImage'); i.image = pic; u = t.nodes.new('ShaderNodeUVMap'); u.uv_map = 'UVMap'; t.links.new(u.outputs[0], i.inputs[0]); s = t.nodes.new('ShaderNodeBsdfTransparent'); t.links.new(i.outputs[0], s.inputs[0]); e = t.nodes.new('ShaderNodeEmission'); t.links.new(i.outputs[0], e.inputs[0]); e.inputs[1].default_value = 4
    p = t.nodes.new('ShaderNodeLightPath'); m = t.nodes.new('ShaderNodeMixShader'); t.links.new(p.outputs['Is Camera Ray'], m.inputs[0]); t.links.new(s.outputs[0], m.inputs[1]); t.links.new(e.outputs[0], m.inputs[2]); t.links.new(m.outputs[0], t.nodes['Material Output'].inputs['Surface']); bpy.data.materials['art_neontowerface'].cycles.emission_sampling = 'NONE'


# ---------------------------------------------------------------- the round wall
def S(m, g, c=WOOD, w=.8, ang=38): add('room', m, grain(g, 1.4) if m in ('oak', 'walnut') else g, c, w, ang)
def wrap(g, a, y=0):
    """Bends a piece modelled flat (x along the wall, z into the room) on to the wall."""
    g.mapped(); q = a + g.v[:, 0] / R; r = R - g.v[:, 2]; return Geo(np.c_[np.cos(q) * r, g.v[:, 1] + y, np.sin(q) * r], g.f, g.uv, g.col)


def noise(a, y, k=1.): return .5 * math.sin(a * 5 * k + y * .07 + 1) + .3 * math.sin(a * 13 * k - y * .11 + 2.6) + .2 * math.sin(a * 23 * k + y * .19)


def holes():
    """(middle, half width, lower and upper edge at a distance l from the middle)."""
    o = []
    for a, w, y0, y1 in WINDOWS: h = w / 2; o.append((a * RAD, h, lambda l, y0=y0: y0, lambda l, h=h, y1=y1: y1 - h + math.sqrt(max(0, h * h - l * l))))
    f = FACE; o.append((0, f['r'], lambda l: f['y'] - math.sqrt(max(0, f['r'] ** 2 - l * l)), lambda l: f['y'] + math.sqrt(max(0, f['r'] ** 2 - l * l)))); return o


def wall(rng):
    H = holes(); A = {round(k * 5 * RAD, 5) for k in range(72)}
    for a, h, _, _ in H:
        for l in np.cos(np.linspace(0, PI, 15)) * h: A.add(round((a + l / R) % (2 * PI), 5))
    A = sorted(A); A = [q for i, q in enumerate(A) if i == 0 or q - A[i - 1] > 1e-4]; levels = [0, 9, 18] + [26, 40, 54, 66, 78, 90, 102, 114, 126, 134, 144, 156, 170, 184, 198]; idx, v, col, f = {}, [], [], []
    def P(a, y):
        k = (round(a % (2 * PI), 4), round(y, 2))
        if k not in idx:
            idx[k] = len(v); v.append((math.cos(a) * R, y, math.sin(a) * R)); n = noise(a, y); d = max(0, 1 - y / 40) * .13 + .11 * max(0, n) + (.05 if FLOOR < y < FLOOR + 10 else 0) + .10 * math.exp(-((a - 45 * RAD) / .09) ** 2) * max(0, 1 - abs(y - 76) / 26); col.append(lin(CREAM) * (1 - d) * (1, 1 - .25 * d, 1 - .8 * d))
        return idx[k]
    for i, a in enumerate(A):
        b = A[(i + 1) % len(A)] + (2 * PI if i == len(A) - 1 else 0); m = (a + b) / 2; cut = []
        for c, h, lo, hi in H:
            d = (m - c + PI) % (2 * PI) - PI
            if abs(d) * R < h: l0, l1 = d * R - (b - a) * R / 2, d * R + (b - a) * R / 2; cut.append(((lo(l0), lo(l1)), (hi(l0), hi(l1))))
        cut.sort(); at = (levels[0], levels[0])
        for lo, hi in cut + [((198, 198), None)]:
            ys = [at] + [(q, q) for q in levels if q > max(at) + .4 and q < min(lo) - .4] + [lo]
            for (p0, p1), (q0, q1) in zip(ys, ys[1:]):
                q = [P(a, p0), P(a, q0), P(b, q1), P(b, p1)]; q = [k for j, k in enumerate(q) if k != q[j - 1]]
                if len(q) > 2: f.append(q[::-1])
            at = hi
    g = Geo(v, f); g.uv = np.array([(math.atan2(v[j][2], v[j][0]) % (2 * PI) * R, v[j][1]) for q in f for j in q])
    s = 0
    for q in f:  # the seam at angle 0
        u = g.uv[s:s + len(q)]
        if np.ptp(u[:, 0]) > PI * R: u[u[:, 0] < PI * R, 0] += 2 * PI * R
        s += len(q)
    S('limewash', g, np.array(col), 1.0, 60)


def stones(rng):
    """Dressed stone at the foot, and where the plaster has come off."""
    def put_(a, y, w, h, d=1.1): S('stone', wrap(block(w - .35, h - .35, d * rng.uniform(.75, 1.2), .55, rng), a, y), tone_(rng), .7)
    def tone_(r): return shade(ROCK[int(r.integers(5))], r.uniform(.86, 1.12))[None].repeat(8, 0)
    for a0, a1, top in ((176, 262, 26), (111, 130, 26), (57, 84, 39)):
        y = 0
        while y < top - 1:
            h = min(6.5, top - y); a = a0 * RAD + rng.uniform(-.04, .0)
            while a < a1 * RAD - .02:
                w = rng.uniform(8, 15); w = min(w, (a1 * RAD - a) * R); put_(a + w / 2 / R, y, w, h); a += w / R
            y += h
    for a0, y0, wa, ha in ((112, 62, 13, 9), (200, 52, 16, 9), (-14, 76, 8, 6), (60, 128, 14, 7), (131, 153, 15, 9), (175, 160, 12, 8), (-88, 128, 13, 5), (12, 134, 9, 8), (86, 104, 12, 9)):
        k = int(ha * 2 // 5) + 1
        for j in range(k):
            y = y0 - ha + j * 5; half = wa * math.sqrt(max(0, 1 - ((y + 2.5 - y0) / ha) ** 2)); x = -half + rng.uniform(-1, 1)
            while x < half - 2: w = rng.uniform(5, 10); put_(a0 * RAD + (x + w / 2) / R, y, w, 5, .5); x += w


def window(i, a, w, y0, y1, rng):
    """Deep splayed opening with stone round it and leaded iron casements."""
    a *= RAD; h = w / 2; ys = y1 - h; t = np.linspace(0, PI, 15); e = [(-h, y0)] + [(-math.cos(q) * h, ys + math.sin(q) * h) for q in t] + [(h, y0)]; big = w > 20; k = .88
    v = [p for x, y in e for p in ((x, y, 0), (x * k, y0 + 1.5 + (y - y0 - 1.5) * .97 if y > y0 else y0 + 1.5, -DEEP))]; O = lambda m, g, c=WOOD, q=.6, y=0: S(m, wrap(g, a, y), c, q)
    O('limewash', Geo(v, [(2 * j, 2 * j + 2, 2 * j + 3, 2 * j + 1)[::-1] for j in range(len(e) - 1)]), '#f4ead4', .9)
    sill = 'oak' if big else 'stone'; O(sill, box(w + (9 if big else 5), 1.7, 5, .45, 2).at(0, y0 - 1.7, .9), '#d9b78c' if big else ROCK[2], 1)
    s = sheet(w, DEEP + 1, 4, 2).at(0, 0, 0, rx=-PI / 2).at(0, y0 + .02, .6); s.v[:, 1] += np.clip(-s.v[:, 2] / DEEP, 0, 1) * 1.5; s.v[:, 0] *= 1 - .12 * np.clip(-s.v[:, 2] / DEEP, 0, 1); O(sill, s, '#d9b78c' if big else ROCK[2], 1)
    y, j = y0, 0
    while y < ys - 1:  # quoins, long and short
        q = min(5.2, ys - y); l = (5.4, 3.4)[j % 2]
        for x in (-1, 1): O('stone', block(l - .2, q - .25, .9, .4, rng).at(x * (h + l / 2 + .05), y, 0), tone(Geo(np.zeros((8, 3)), []), ROCK[(j * 3 + x + i) % 5], rng), .5)
        y += q; j += 1
    n = 9 if big else 7
    for j in range(n): q = PI * (j + .5) / n - PI / 2; b = (h + 2.6) * PI / n; O('stone', block(b - .2, 5.4 if j == n // 2 else 4.6, 1.3 if j == n // 2 else .9, .4, rng).at(0, h + .05, 0).at(rz=-q).at(0, ys, 0), tone(Geo(np.zeros((8, 3)), []), ROCK[(j + i) % 5], rng), .5)
    z = -DEEP + .5; H = h * k; Y0 = y0 + 1.5; Ys = y0 + 1.5 + (ys - y0 - 1.5) * .97; bar = lambda p, q, r=.42: O('iron', rod((*p, z), (*q, z), r, 6), IRON, .25)
    fr = [(-H, Y0)] + [(-math.cos(q) * H, Ys + math.sin(q) * h * .97) for q in t] + [(H, Y0)]; O('iron', tube([(x, y, z) for x, y in fr], .75, 6), IRON, .3); bar((-H, Y0), (H, Y0), .75); bar((0, Y0), (0, Ys + h * .97), .7 if big else .4); bar((-H, Ys), (H, Ys), .6)
    cols = 4 if big else 2; rows = max(2, round((Ys - Y0) / 7))
    for c in range(1, cols):
        if c * 2 != cols: x = -H + 2 * H * c / cols; bar((x, Y0), (x, Ys + math.sqrt(H * H - x * x) * h * .97 / H), .26)
    for r in range(1, rows): y = Y0 + (Ys - Y0) * r / rows; bar((-H, y), (H, y), .26)
    for q in (PI / 4, 3 * PI / 4) if big else (): bar((0, Ys), (math.cos(q) * H, Ys + math.sin(q) * H), .26)
    if big: O('brass', tube([(1, Y0 + 14, z + 1), (1.2, Y0 + 14, z + 1.9), (1.2, Y0 + 10.6, z + 2.2)], .32, 6), BRASS, .1)


def panelling(a0, a1, h=22):
    """Fielded oak panels with a rail, at the foot of the wall."""
    a0, a1 = a0 * RAD, a1 * RAD; D = lambda r0, y0, y1, e=.3, c=TIMBER, w=.6, b0=a0, b1=a1: S('walnut', sweep(shelfprof(r0, y0, y1, e), b0, b1), c, w)
    D(R - .7, 0, h, 0, '#c9b4a2', .8); D(R - 2.2, 0, 4.4, .4); D(R - 1.7, 4.4, 6.6, .2); D(R - 1.7, h - 3.6, h - .8, .2); D(R - 3.2, h - 1.2, h + .4, .5, PALE); n = max(1, round((a1 - a0) * R / 13)); d = (a1 - a0) / n
    for i in range(n + 1): q = a0 + d * i; S('walnut', inward(box(2.6, h - 9.6, 1.7, .25, 1), min(max(q, a0 + 1.4 / R), a1 - 1.4 / R), 6.4, R - .9), TIMBER, .4)
    for i in range(n): S('walnut', inward(box(d * R - 5, h - 12.6, 1.2, .5, 1), a0 + d * (i + .5), 7.9, R - .9), '#fff4ea', .5)


def door(a):
    """Boarded oak door in a stone arch."""
    a *= RAD; w, h = 25, 50; O = lambda m, g, c=WOOD, q=.6: S(m, wrap(g, a), c, q); r = w / 2; ys = h - r; rng = np.random.default_rng(4)
    for i in range(5):
        x0, x1 = -r + i * 5, -r + i * 5 + 5; top = [(x, ys + math.sqrt(max(0, r * r - x * x))) for x in np.linspace(x1, x0, 4)]; O('walnut', slab([(x0 + .12, .4), (x1 - .12, .4)] + [(min(max(x, x0 + .12), x1 - .12), y) for x, y in top], 1.4, .25).at(0, 0, .5), '#cfa27a', .8)
    n = 9
    for j in range(n): q = PI * (j + .5) / n - PI / 2; O('stone', block((r + 3) * PI / n - .2, 5.6, 1.9, .5, rng).at(0, r + .1, 0).at(rz=-q).at(0, ys, 0), ROCK[j % 5], .4)
    y, j = 0, 0
    while y < ys - 1:
        q = min(6.2, ys - y); l = (6.4, 4.4)[j % 2]; [O('stone', block(l, q - .25, 1.9, .5, rng).at(s * (r + l / 2 + .1), y, 0), ROCK[(j + s) % 5], .4) for s in (-1, 1)]; y += q; j += 1
    for y in (9, 33): O('iron', slab([(-r + .6, y), (r - 5, y + .7), (r - 3, y + 1.4), (r - 5, y + 2.1), (-r + .6, y + 2.8)], .5, .12).at(0, 0, 1.4), IRON, .3); [O('iron', ball(.5, 8, 5).at(-r + 3 + i * 4.4, y + .9, 1.7), IRON, .1) for i in range(4)]
    O('iron', ring(1.8, 0, .32, 18, 6).at(rx=PI / 2).at(r - 4, 21, 1.8), IRON, .2); O('iron', cyl(1, 1, .5, 14).at(rx=PI / 2).at(r - 4, 23, 1.3), IRON, .1)


def shell(rng):
    wall(rng); stones(rng); [window(i, *w, rng) for i, w in enumerate(WINDOWS)]
    for a in ((-38, 57),): panelling(*a)
    door(98)
    # Boards of the reading room, dusty towards the wall
    n = 60; rs = (0, 20, 45, 66, 80, 90); v = [(math.cos(i / n * 2 * PI) * r, 0, math.sin(i / n * 2 * PI) * r) for r in rs for i in range(n)]; f = []
    for j in range(len(rs) - 1): f += [(j * n + i, j * n + (i + 1) % n, (j + 1) * n + (i + 1) % n, (j + 1) * n + i) for i in range(n)]
    k = np.repeat([.95, .95, 1, .97, .88, .7], n)[:, None]; g = Geo(v, f); g.uv = np.array([(v[j][0], v[j][2]) for q in f for j in q]); S('floor', g, lin('#c4b3a2') * k, 1.7)
    # Timber rings under the shelves and under the eaves
    for a0, a1 in ((-128, -31.5), (-16.5, 66), (124, 232)): S('oak', sweep(shelfprof(86.4, 120, 126, .5), a0 * RAD, a1 * RAD), TIMBER, .6)
    S('oak', sweep(shelfprof(86, EAVES - 6.4, EAVES, .6), 0, 2 * PI, step=.1, caps=False), TIMBER, .6)
    clockfloor(); roof(rng); face()
    v = []; m, q = 48, 170; g = lathe([(q, 260), (q, -60)], m); g.uv = np.array([(((i % m) + o) / 16 % 1.0001 if o == 0 else ((i % m) % 16 + 1) / 16, 1 - y) for i in range(m) for o, y in ((0, 0), (0, 1), (1, 1), (1, 0))]); add('sky', 'sky', g, '#ffffff', .02)


def openings(z):
    """Solid stretches of the clock-room floor along x at this z."""
    e = math.sqrt(max(0, R * R - z * z)); cuts = []
    if abs(z - WELL['z']) < WELL['r']: c = math.sqrt(WELL['r'] ** 2 - (z - WELL['z']) ** 2); cuts.append((WELL['x'] - c, WELL['x'] + c))
    if z > TRAP['z0']: cuts.append((TRAP['x0'], TRAP['x1']))
    o, x = [], -e
    for a, b in cuts: o.append((x, max(x, min(a, e)))); x = max(x, min(b, e))
    return o + [(x, e)]


def clockfloor():
    zs = sorted(set(np.round(np.linspace(-R, R, 121), 3)) | {-56., 16., 42.}); top, low = [], []; ft, fl = [], []
    for z0, z1 in zip(zs, zs[1:]):
        for (a, b), (c, d) in zip(openings(z0 + 1e-3), openings(z1 - 1e-3)):
            if b - a < .01 and d - c < .01: continue
            i = len(top); top += [(a, FLOOR, z0), (b, FLOOR, z0), (d, FLOOR, z1), (c, FLOOR, z1)]; ft.append((i, i + 3, i + 2, i + 1)); low += [(x, FLOOR - 3, z) for x, _, z in top[-4:]]; fl.append((i, i + 1, i + 2, i + 3))
    for v, f, c, w in ((top, ft, '#b0a89c', 1.3), (low, fl, '#c8b29c', 1.0)): g = Geo(v, f); g.uv = np.array([(v[j][0], v[j][2]) for q in f for j in q]); S('floor', g, c, w)
    for x in np.arange(-84, 86, 14):  # joists, trimmed round the openings
        e = math.sqrt(R * R - x * x); stops = [(-e, e)]; d = abs(x - WELL['x'])
        if d < WELL['r'] + 3: c = math.sqrt((WELL['r'] + 3) ** 2 - d * d); stops = [(-e, WELL['z'] - c), (WELL['z'] + c, e)]
        if TRAP['x0'] - 3 < x < TRAP['x1'] + 3: stops[-1] = (stops[-1][0], TRAP['z0'] - 3)
        for a, b in stops:
            if b - a > 3: S('oak', box(3.6, 5, b - a, .4, 1).at(x, UNDER, (a + b) / 2), TIMBER, .5)
    q = WELL['r']; S('oak', lathe([(q + 3.2, FLOOR), (q + 3.2, FLOOR + .8), (q + 2.8, FLOOR + 1.2), (q + .4, FLOOR + 1.2), (q, FLOOR + .8), (q, UNDER), (q + 2.6, UNDER), (q + 2.6, UNDER + 5)], 72).at(WELL['x'], 0, WELL['z']), '#d9bd9c', 1); S('brass', ring(q + .1, FLOOR + 1.1, .4, 72, 6).at(WELL['x'], 0, WELL['z']), BRASS, .3)
    t = TRAP; S('oak', box(t['x1'] - t['x0'] + 6, FLOOR + 1 - UNDER, 3, .4, 1).at((t['x0'] + t['x1']) / 2, UNDER, t['z0'] - 1.5), '#d9bd9c', .8)
    for x, s in ((t['x0'], -1), (t['x1'], 1)): e = math.sqrt(R * R - x * x) - 1; S('oak', box(3, FLOOR + 1 - UNDER, e - t['z0'], .4, 1).at(x + s * 1.5, UNDER, (t['z0'] + e) / 2), '#d9bd9c', .8)


def roof(rng):
    n = 72; r1 = R + 3; y0 = EAVES - 2
    for i in range(n):
        a, b = i / n * 2 * PI, (i + 1) / n * 2 * PI; p = [(math.cos(q) * r, y, math.sin(q) * r) for q, r, y in ((a, r1, y0), (b, r1, y0), (b, 5, APEX), (a, 5, APEX))]; l = math.hypot(r1, APEX - y0)
        S('oak', Geo([p[0], p[1], p[2], p[3]], [(0, 1, 2, 3)], np.array([(0, i * 8), (0, i * 8 + 8), (l, i * 8 + 4.4), (l, i * 8 + 3.6)], float)), shade('#c4a88c', rng.uniform(.78, 1.05))[None].repeat(4, 0), .7, 5)
    sl = math.atan2(APEX - y0, r1 - 5); L_ = math.hypot(r1 - 5, APEX - y0)
    for i in range(18): S('walnut', rafter(L_, sl, r1, y0).at(ry=i * PI / 9 + .05), TIMBER, .6)
    S('walnut', lathe([(0, APEX - 14), (3, APEX - 13), (6, APEX - 8), (6, APEX), (0, APEX)], 18), TIMBER, .3); S('walnut', sweep(rr(43, 46.4, 218, 222, 0), 0, 2 * PI, step=PI / 24, caps=False), TIMBER, .5)


def rafter(l, sl, r1, y0):
    g = box(l - 3, 5, 3.6, .4, 1).at(l / 2, -5.6, 0); g = g.at(rz=sl); g.v = g.v * (-1, 1, 1); g.f = [q[::-1] for q in g.f]; n = [len(q) for q in g.f]; e = np.cumsum(n); g.uv = g.uv[np.concatenate([np.arange(b - k, b)[::-1] for k, b in zip(n, e)])]; return g.at(r1, y0, 0)


def face():
    x, y, r = FACE['x'], FACE['y'], FACE['r']; F = lambda m, g, c=IRON, w=.5: S(m, g.at(rz=PI / 2).at(x, y, 0), c, w)      # local y runs away from the wall
    n = 72; v = [(x, y, 0)] + [(x, y + math.cos(i / n * 2 * PI) * r, math.sin(i / n * 2 * PI) * r) for i in range(n)]; f = [(0, 1 + (i + 1) % n, 1 + i) for i in range(n)]
    S('art_neontowerface', Geo(v, f, np.array([(.5 + .5 * v[j][2] / r, .5 + .5 * (v[j][1] - y) / r) for q in f for j in q])), '#ffffff', .1)
    F('iron', lathe([(r + 3.2, -1.5), (r + 3.2, 5), (r + 2.6, 6), (r + 1, 6), (r - .4, 4.6), (r - .8, .3)], 72)); F('brass', ring(r + .4, 5.4, .55, 72, 6), BRASS, .2)
    S('iron', box(7.6, 2.4, 22, .5, 1).at(86, FLOOR - .4, 0), IRON, .4); S('oak', box(8, 1.2, 30, .4, 1).at(86, FLOOR, 0), '#d9bd9c', .4)
    for i in range(24): a = i / 24 * 2 * PI; F('iron', ball(.75, 8, 5, .8).at(math.cos(a) * (r + 1.8), 5.7, math.sin(a) * (r + 1.8)), '#55504c', .05)
    F('brass', lathe([(3.6, .2), (3.6, 1), (2.6, 1.6), (1.3, 2), (1.3, 3.6), (0, 3.6)], 24), BRASS, .2)


# ---------------------------------------------------------------- stair
def stair(rng):
    s = STAIR; n = s['n']; da = (s['a1'] - s['a0']) / n; h = s['y1'] / n; r0 = s['r0']; line = lambda a: (s['a0'] - a) / (s['a0'] - s['a1']) * s['y1'] if a > s['a1'] else s['y1']; P = lambda m, g, c=WOOD, w=.6, ang=38: S(m, g, c, w, ang); red, edge = '#8c332b', '#d9b06a'
    for i in range(n):
        a, b = s['a0'] + da * i, s['a0'] + da * (i + 1); y = h * (i + 1); lo, hi = min(a, b), max(a, b) + 1.1 / R; c = shade('#e2c2a0', rng.uniform(.9, 1.06))
        g = sweep(rr(r0 - .6, R, y - 1.3, y, .35), lo, hi, step=.05); P('oak', g, np.tile(c, (len(g.v), 1)), .9)
        k = sheet(R - r0, h - 1, 1, 1).at((r0 + R) / 2, y - h - .1, 0); k.v[:, 2] = 0; P('oak', Geo(np.c_[k.v[:, 0] * math.cos(a), k.v[:, 1], k.v[:, 0] * math.sin(a)], [(0, 1, 2, 3)], k.uv * (R - r0, h)), '#d8c0a8', .5)      # riser, seen from below
        if i:  # carpet over tread and riser, with its brass rod
            for q0, q1, cc in ((77.6, 78.6, edge), (78.6, 85.4, red), (85.4, 86.4, edge)):
                P('wool', Geo([(math.cos(t) * q, yy, math.sin(t) * q) for t, yy in ((lo, y + .16), (hi + .003, y + .16), (hi + .004, y - .5), (hi - .8 / R, y - 1.1), (hi - .9 / R, y - h + .1)) for q in (q0, q1)], [(2 * j, 2 * j + 2, 2 * j + 3, 2 * j + 1) for j in range(4)]), cc, .8 if cc == red else .5)
            t = hi - .7 / R; P('brass', rod((math.cos(t) * 77, y - h + .7, math.sin(t) * 77), (math.cos(t) * 87, y - h + .7, math.sin(t) * 87), .28, 4), BRASS, .1)
        for q in (.25, .75): t = a + da * q; yy = y; P('satin', baluster(line(t) + 12.6 - yy + h * .5).at(math.cos(t) * (r0 + .7), yy, math.sin(t) * (r0 + .7)), IVORY, .25)
    a0, a1 = s['a1'], s['a0']; up = lambda a: line(a) + h * .5
    P('walnut', sweep(rr(r0 - 1.1, r0 + .4, -6.4, 1.6, .3), a0, a1, line), WOOD, .9); P('oak', sweep([(R, -5.6), (r0 + .3, -5.6)][::-1], a0, a1, line, closed=False, caps=False), '#d2b79c', .8)      # string and boards below
    RAIL = [(r0 - .9, 0), (r0 + 2.1, 0), (r0 + 2.4, .9), (r0 + 2, 1.9), (r0 + 1.1, 2.4), (r0 + .1, 2.4), (r0 - .8, 1.9), (r0 - 1.2, .9)]; P('walnut', sweep(RAIL, a0, a1, lambda a: up(a) + 12.4), '#fff2e6', .8, 60)
    P('oak', sweep(rr(R - 1.3, R, 0, 4.6, .3), a0, a1, line), TIMBER, .4)      # skirting on the wall side
    for t in np.arange(116, 250, 15) * RAD:  # brackets out of the wall
        y = line(t) - 6.4
        if y > 14: P('walnut', slab([(0, 0), (0, -13), (1.6, -12.6), (3.6, -7), (8, -3), (14.6, -2), (15, 0)], 2.6, .3).at(ry=-PI / 2).at(0, 0, 0).at(math.cos(t) * R, y, math.sin(t) * R, ry=math.atan2(-math.cos(t), -math.sin(t))), TIMBER, .5)
    # Landing at the top, with the same rail
    b0, b1 = LAND, s['a1']; P('oak', sweep(rr(r0 - .6, R, FLOOR - 3.6, FLOOR, .35), b0, b1), '#d9bd9c', 1); P('walnut', sweep(RAIL, b0, b1, FLOOR + h * .5 + 12.4), '#fff2e6', .6, 60)
    for t in np.linspace(b0 + .03, b1 - .03, 10): P('satin', baluster(12.8 + h * .5).at(math.cos(t) * (r0 + .7), FLOOR, math.sin(t) * (r0 + .7)), IVORY, .25)
    for t, y, q in ((s['a0'] + .012, 0, 20.4), (s['a1'], FLOOR - 6, 28.4), (b0 + .015, FLOOR - 3, 25.4)):
        x, z = math.cos(t) * (r0 + .6), math.sin(t) * (r0 + .6); P('walnut', box(4.2, q - 3, 4.2, .5, 2).at(x, y, z, ry=-t), WOOD, .5); P('walnut', lathe([(2.9, 0), (3.7, .5), (3.7, 1.2), (3.3, 1.5), (0, 1.5)], 4).at(x, y + q - 3.3, z, ry=PI / 4 - t), WOOD, .6); P('walnut', ball(2.3, 18, 12).at(x, y + q - 2.4, z), '#fff2e6', .3)


def baluster(h, seg=6): return lathe([(r, y * h) for r, y in ((.85, 0), (.85, .14), (.42, .2), (.95, .4), (.45, .72), (.8, .8), (.8, 1))], seg)


# ---------------------------------------------------------------- books and the reading corner
def N(m, g, c=WOOD, w=.8, ang=38): add('nook', m, grain(g, 1.4) if m in ('oak', 'walnut') else g, c, w, ang)
def F(parts, w=.7, **t): put('nook', parts, w, **t)


def shelf(a0, a1, y0, y1, rng):
    a0, a1 = a0 * RAD, a1 * RAD; r = 79.6; n = max(2, round((y1 - y0 - 4) / 13.6)); d = (y1 - y0 - 6) / n; bays = max(1, round((a1 - a0) * R / 32)); C = '#cdb6a2'; base = y0 + 3
    N('walnut', sweep([(R - .4, y1), (R - .4, y0)], a0, a1, closed=False, caps=False), '#a08c7e', .35)
    for j in range(n + 1): N('walnut', sweep(shelfprof(r + .3, base + j * d - 1.2, base + j * d, .2, R - .4), a0, a1), C, .7)
    N('walnut', sweep(shelfprof(r - .4, y0, base - 1, .3), a0, a1), C, .5); N('walnut', sweep([(R, y1), (r - 2, y1), (r - 2, y1 - .9), (r - .4, y1 - 2.4), (r - .4, y1 - 4), (R, y1 - 4)], a0, a1), PALE, .7)
    for i in range(bays + 1): q = a0 + (a1 - a0) * i / bays; N('walnut', inward(box(1.7, y1 - y0 - 3, R - r + .3, .25, 1).at(0, 0, (R - r) / 2), min(max(q, a0 + .9 / R), a1 - .9 / R), y0, R), C, .6)
    for i in range(bays):
        for j in range(n): q0, q1 = a0 + (a1 - a0) * i / bays, a0 + (a1 - a0) * (i + 1) / bays; T.fill(lambda m, g, c, w: N(m, g, c, w), q0 + 1.3 / r, q1 - 1.3 / r, base + j * d, d - 1.2, rng, R - 1)
    if y0 > 10:
        for i in range(bays + 1): q = min(max(a0 + (a1 - a0) * i / bays, a0 + .02), a1 - .02); N('walnut', slab([(0, 0), (0, -9), (1.6, -8.6), (3, -4.6), (6.4, -2), (9.4, -1.4), (9.6, 0)], 2.4, .3).at(ry=-PI / 2).at(math.cos(q) * R, y0, math.sin(q) * R, ry=math.atan2(-math.cos(q), -math.sin(q))), C, .3)


def nook(rng):
    for s in SHELVES: shelf(*s, rng)
    # Round rug, its fringe, and dust in between
    x0, z0, r = -4, -4, 43; n = 80; rs = (0, 14, 29, r); v = [(math.cos(i / n * 2 * PI) * q, .5 + .12 * math.sin(i * .7 + q), math.sin(i / n * 2 * PI) * q) for q in rs for i in range(n)]; f = [(j * n + i, j * n + (i + 1) % n, (j + 1) * n + (i + 1) % n, (j + 1) * n + i) for j in range(3) for i in range(n)]
    f = [x if x[0] >= n else (x[0], x[2], x[3]) for x in f]; N('art_towerrug', Geo(v, f, np.array([(.5 + v[j][0] / r / 2, .5 - v[j][2] / r / 2) for x in f for j in x])).at(x0, 0, z0), '#ffffff', 2, 80); N('wool', lathe([(r + .2, 0), (r + .2, .45), (r - .6, .62)], n).at(x0, 0, z0), '#3a2420', .3)
    m = 240; fr = [(math.cos((i + d) / m * 2 * PI) * q, y, math.sin((i + d) / m * 2 * PI) * q) for q, y, w in ((r - .5, .6, 0), (r + .5, .42, 0), (r + 2.7, .26, .5)) for i in range(m) for d in (w * math.sin(i // 2 * 7.) + (.2 if i % 2 == 0 else -.2) * w,)]
    N('matte', Geo(fr, [q for i in range(m) for q in [(i, m + i, m + (i + 1) % m, (i + 1) % m)[::-1]] + ([(m + i, 2 * m + i, 2 * m + i + 1, m + i + 1)[::-1]] if i % 2 == 0 else [])]).at(x0, 0, z0), '#cdb88c', .6, 80)
    chair = T.armchair(); F([(m, g.at(s=np.array([1.26, 1.08, 1.12])), c) for m, g, c in chair], 1, x=0, y=.4, z=35.5, ry=PI)
    # A knitted throw over the chair's back
    th = sheet(16, 1, 10, 26, lambda u, q, _: (u, 0, 0)); u, q = th.v[:, 0].copy() * 0, None; nx, ny = 10, 26; pts = np.array([(-6, 21.4), (-5.6, 30), (-7.4, 41.4), (-12, 42.6), (-18.6, 41), (-20, 27), (-20.4, 20)]); L_ = np.r_[0, np.cumsum(np.hypot(*np.diff(pts, axis=0).T))]
    v = np.array([((i / nx - .5) * 17, np.interp(j / ny * L_[-1], L_, pts[:, 1]), np.interp(j / ny * L_[-1], L_, pts[:, 0]) + .45 * math.sin(i * 1.5 + j * .2)) for j in range(ny + 1) for i in range(nx + 1)]); th.v = v; th.uv = th.uv * (17, 50) * 3.5; j = np.arange(len(v)) // (nx + 1); c = np.where(np.isin(j % 9, (0, 1, 5))[:, None], lin('#e6d5ae'), lin('#4f6f62'))
    N('wool', th.at(-7, .4, 35.5, ry=PI, s=np.array([1, 1, .9])), c, .8, 80)
    # Table with lamp, tea and the book of the evening
    F(T.side_table(20, 6.5), x=27, z=30); F(T.reading_lamp(22), .4, x=28.4, y=20, z=32, s=.72); F(T.teacup(), .3, x=22.6, y=20, z=29.6, ry=.6); [F([(m, g.at(rz=PI / 2), c) for m, g, c in T.tome(1.8, 7.4, 5.4, i, rng)], .4, x=29, y=20.9 + k * 1.85, z=26, ry=1.9 + k * .3) for k, i in enumerate((4, 1))]
    F([(m, q.at(s=np.array([1, 1.18, 1])) if m == 'walnut' else q, c) for m, q, c in T.globe(6.7)], .8, x=5, y=4.6, z=-22, ry=.5); N('walnut', lathe([(0, 0), (7.6, 0), (8, .5), (8, 2), (7.2, 2.8), (6.8, 4), (7.2, 4.7), (0, 4.7)], 32).at(5, .4, -22), WOOD, .5); archway()
    # Stove on its hearth
    q = math.hypot(28, 76); N('stone', sweep(rr(67, R, 0, .9, .3), 57 * RAD, 84 * RAD), '#8f8678', .8); F(T.stove((58 - .8) / .8, (R - q) / .8 + .2), .8, x=28, y=.8, z=76, ry=math.atan2(-28, -76), s=.8)
    F(T.basket(5, 7.4), .6, x=46, y=.1, z=70); [F(T.log(9 + i % 3, 1.5 + .2 * (i % 2), rng), .3, x=46 + dx, y=y, z=70 + dz, rx=-1.3 + .1 * i, ry=i * 1.3) for i, (dx, y, dz) in enumerate(((1, 5.4, 0), (-1.4, 5.8, 1), (0, 5.2, -1.6), (1.6, 6.4, 1.8)))]
    seat(); a = -27 * RAD; F(T.telescope(31, 29, .62), .6, x=math.cos(a) * 75, z=math.sin(a) * 75, ry=PI / 2 - a + .12)
    # On the wall
    hang('art_towermoon', 99, 60, 17, 25.5); hang('art_towersea', 148, 47, 24, 16); hang('art_towerplan', 166, 46, 20, 15); hang('art_towersea', 60, 42, 15, 10)
    a = -13.6 * RAD; [N(m, inward(g, a, 74), c, .3) for m, g, c in barometer()]
    pile = [(-23.4, .2, 47, 3), (63, .2, -48, 3)]
    for x, y, z, k in pile:
        t = y
        for i in range(k): w = rng.uniform(1.6, 2.4); F([(m, g.at(rz=PI / 2), c) for m, g, c in T.tome(w, 9 - i * .6, 7 - i * .4, int(rng.integers(32)), rng)], .5, x=x, y=t + w / 2, z=z, ry=rng.uniform(0, 6)); t += w


def barometer(): return [('walnut', slab([(-2, -7), (2, -7), (3.4, -2), (3.6, 1), (2.4, 4), (1.3, 7), (1.6, 11), (0, 13), (-1.6, 11), (-1.3, 7), (-2.4, 4), (-3.6, 1), (-3.4, -2)], 1.2, .3).at(0, 0, .6), WOOD), ('china', lathe([(2.6, .2), (0, .2)], 26).at(rx=PI / 2).at(0, 0, 1.2), '#efe6cf'), ('brass', ring(2.7, 0, .3, 26, 6).at(rx=PI / 2).at(0, 0, 1.4), BRASS), ('matte', box(.2, 2.2, .1, 0).at(rz=.7).at(0, 0, 1.55), '#1d1713')]


def hang(n, a, y, w, h):
    t = 1.5; a *= RAD; W, H = w + 2 * t, h + 2 * t; pr = [(0, 0), (t, .2), (t * .8, .9), (t * .4, 1.5), (0, 1.3)]; v = []; m = len(pr)
    for cx, cy in ((-1, -1), (1, -1), (1, 1), (-1, 1)): v += [(cx * (W / 2 - d), H / 2 + cy * (H / 2 - d), z + w * w / 8 / R) for d, z in pr]
    f = [((i * m + j), ((i + 1) % 4) * m + j, ((i + 1) % 4) * m + j + 1, i * m + j + 1)[::-1] for i in range(4) for j in range(1, m - 1)] + [(i * m, ((i + 1) % 4) * m, ((i + 1) % 4) * m + m - 1, i * m + m - 1) for i in range(4)]
    N('walnut', inward(Geo(v, f), a, y), PALE, .4); N(n, inward(sheet(w, h).at(0, t, w * w / 8 / R + .3), a, y), '#ffffff', .6)


def archway():
    """Two posts and a beam that carry the stair over the way."""
    a = 125 * RAD; ca, sa = math.cos(a), math.sin(a); C = '#d3b190'; B = lambda g, r, y, c=C, w=.7: N('oak', g.at(ca * r, y, sa * r, ry=-a), c, w)
    for r, h in ((50, 63), (73, 108)):
        B(box(5.4, 2.2, 5.4, .4, 1), r, 0); B(box(4.2, h - 2, 4.2, .6, 1), r, 2); B(box(5.2, 1, 5.2, .35, 1), r, 53)
    B(box(41.6, 5, 4.6, .5, 1), 68.6, 58.2, PALE, 1); B(box(6, 1.2, 5.6, .4, 1), 50, 63)
    for r, s in ((52, 1), (71, -1)): B(slab([(0, 0), (0, -7), (s * 1.2, -6.4), (s * 2.6, -3.2), (s * 6, -1.4), (s * 6.6, 0)][::s], 2.2, .3), r, 58.4, C, .3)
    for r in (50, 73): [B(cyl(.5, .5, .5, 8, .1).at(rx=PI / 2).at(0, y, 2.2), r, 58, '#8a6a4a', .05) for y in (1.4, 3.6)]


def seat():
    """Cushioned seat in the big window."""
    N('oak', sweep(shelfprof(79.6, 0, 13, .4), -12 * RAD, 12 * RAD), '#d9b78c', .8); N('oak', sweep(shelfprof(78.8, 12.6, 14.2, .5), -12.3 * RAD, 12.3 * RAD), '#e6c69c', .7)
    for i in range(4): N('oak', inward(box(7.4, 7.6, .8, .35, 1), (i - 1.5) * 5.9 * RAD, 2.6, 79.6), PALE, .4)
    g = cushion(36.4, 3.6, 10.6, .8, 8, 1).at(0, 14, 5.6); g.v[:, 2] += (g.v[:, 0] ** 2) / 2 / R; N('velvet', inward(g, 0), '#a8553a', 1.2); N('velvet', inward(T.tube([(x, 15.8, 10.9 + x * x / 2 / R) for x in np.linspace(-17.6, 17.6, 15)], .28, 6), 0), '#d9a860', .2)
    for x, c, r, m in ((14.8, '#4f7f72', -.2, 'velvet'), (6.4, '#d8b56c', .12, 'fabric')): N(m, inward(pillow(9.6, 4, 7), 0, 21.6, R - 3.6 - abs(x) * .06, x=x, rx=-.36, rz=r, ry=-x * .012), c, .6, 80)


# ---------------------------------------------------------------- the works
def K(m, g, c=WOOD, w=.7, ang=38): add('works', m, grain(g, 1.4) if m in ('oak', 'walnut') else g, c, w, ang)
def bar(p, q, w=2, c=IRON, m='iron'): K(m, tube([p, q], w * .62, 6), c, .4)


def works(rng):
    B = lambda m, x, y, z, w, h, d, c=IRON, e=.3, k=.6: K(m, box(w, h, d, e, 1).at(x, y, z), c, k); W_ = lambda parts, w=.6, **t: put('works', parts, w, **t)
    # Oak beam that carries the pendulum, on two blocks
    B('oak', -8, FLOOR + .4, 0, 96, 5.6, 5.4, '#d9bd9c', .5, 1); [B('iron', x, FLOOR + .2, 0, 3, 6.2, 5.9) for x in (-50, -24, 8, 34)]
    # Cast-iron frames behind the great wheels
    def bearing(x, z, s): K('iron', cyl(3.4, 3.4, 2.8, 20, .3).at(0, -1.4, 0).at(rx=PI / 2).at(x, 160, z), IRON, .3); K('brass', cyl(2.2, 2.2, .9, 18).at(0, -.45, 0).at(rx=PI / 2).at(x, 160, z + s * 1.6), BRASS, .2)
    B('iron', -10, FLOOR, -20.6, 80, 3.6, 2.6)
    for z, s, ps, x0, x1, hubs in ((-20.6, 1, (-28, 8), -39.4, 12, (-36, 0)), (24.6, -1, (-8, 24), -12, 26, (0,))):
        for x in ps:
            B('iron', x, FLOOR + .2, z, 3.4, 28, 2.2); B('iron', x, FLOOR, z, 7, 1.8, 4.6)
            for q in (-1, 1): bar((x + q * 6, FLOOR + (3.2 if s > 0 else 1.4), z), (x + q * .8, FLOOR + 12, z), 1.3)
            q = 1 if x == ps[0] else -1; bar((x + q * 6, 160, z), (x + q * .8, 151, z), 1.2)
        B('iron', (x0 + x1) / 2, 158, z, x1 - x0, 4, 1.9); [bearing(x, z, s) for x in hubs]; [K('iron', ball(.55, 7, 4).at(rx=s * PI / 2).at(x, 160, z + s * .9), '#55504c', .05) for x in ps]
    # Rope drum on the beam, and the weights that drive the clock
    for x in (-13.4, 13.4): B('iron', x, 139.6, -6, 1.6, 6.4, 9)
    K('walnut', cyl(3, 3, 24, 24, .2).at(0, -12, 0).at(rz=PI / 2).at(0, 143, -9), '#d9b89c', .5); W_(T.gear(24, .42, 1.2, 5, small=True), .3, x=-11.2, y=143, z=-9, ry=PI / 2)
    for s in (-1, 1): K('wool', tube([(s * (3 + k * .175) + .0, 143 + math.sin(k * .7) * 3.5, -9 + math.cos(k * .7) * 3.5) for k in range(40)], .42, 4), '#c9ab78', .2)
    for x, y in ((-6, 76), (6, 98)):
        K('wool', tube([(x, 143, -12.3), (x, y + 16, -12.3)], .5, 7), '#c9ab78', .3); K('iron', lathe([(0, 0), (3, 0), (3.4, .5), (3.4, 12.6), (3, 13.2), (1, 13.6), (.7, 14.6), (0, 14.6)], 28).at(x, y, -12.3), '#5b5552', .7); K('iron', ring(1.2, 0, .3, 16, 6).at(rx=PI / 2).at(x, y + 15.4, -12.3), IRON, .1)
        for q in (2, 11): K('brass', ring(3.45, y + q, .22, 28, 5).at(x, 0, -12.3), OLDBRASS, .1)
    # Bell and its beam
    W_(T.bell(9.5), 1, x=38, y=151, z=-9); K('oak', box(6, 7, 163, .6, 1).at(38, 179.4, 0), TIMBER, .7); B('iron', 38, 166.8, -9, 3.2, 3.6, 5); [B('iron', 38, 168.6, -9 + s * 3, 4.4, 13, 1.2) for s in (-1, 1)]; [B('iron', 38 + s * 3.2, 178.6, -9, .5, 8.6, 9) for s in (-1, 1)]
    # Bench with tools, plan on the wall, a spare wheel, crates, coil of rope
    a = -110 * RAD; U = lambda parts, w=.5, x=0, z=0, y=0, **t: [K(m, inward(g.at(**t), a, FLOOR + y, R - 8 - z, x=x), c, w) for m, g, c in parts]
    U([('oak', box(34, 1.8, 12, .4, 2), '#d2ab80')], .9, y=12.4); [U([('oak', box(2.4, 12.6, 2.4, .3, 1), '#c39a70')], .3, x=x, z=z) for x in (-15, 15) for z in (-4, 4)]; U([('oak', box(30, 1.2, 9, .2, 1), '#c39a70')], .4, y=3)
    U(T.gear(20, .6, 1.2, 5, small=True), .3, x=-9, z=1, y=14.8, rx=-PI / 2); U(T.gear(14, .5, 1, 4, small=True), .3, x=-1, z=2.4, y=14.7, rx=-PI / 2); U([('tin', lathe([(0, 0), (2, 0), (2.1, 3), (.6, 4.4), (.4, 5), (0, 5)], 18), '#7d8f6a'), ('metal', tube([(0, 4.6, 0), (2.4, 6, 0), (4.6, 7.4, 0)], [.4, .26, .14], 8), STEEL)], .3, x=11, y=14.2); U([('metal', rod((-3, .4, 0), (3, .4, 1), .35, 6), STEEL), ('oak', rod((3, .5, 1), (6, .5, 1.5), .7, 8), '#b5483a')], .2, x=4, z=3, y=14.2)
    U([('iron', box(9, 5, 4.4, .4, 1), '#8f3a30'), ('metal', tube([(-2.6, 5, 0), (-2.2, 6.8, 0), (2.2, 6.8, 0), (2.6, 5, 0)], .25, 6), STEEL)], .3, x=9, y=4.2); K('art_towerplan', inward(sheet(26, 19).at(0, 0, 1.3), a, FLOOR + 21), '#ffffff', .6); [K('brass', inward(ball(.5, 8, 5), a, FLOOR + 38.6, R - 1.4, x=x), BRASS, .05) for x in (-12, 12)]
    a = 205 * RAD; W_(T.gear(24, .875, 2.2, 6, c='#c08a4c', small=True), .7, x=math.cos(a) * 87, y=FLOOR + 17, z=math.sin(a) * 87, ry=math.atan2(-math.cos(a), -math.sin(a)))
    for t, w, h, y, r_ in ((189.5, 14, 11, 0, .2), (188.5, 9.4, 6.6, 11, -.3)): crate(t * RAD, w, h, y, r_)
    for i in range(4): K('wool', ring(5 - .2 * (i % 2), FLOOR + .6 + i * .95, .6, 18, 4).at(-62, 0, -44), '#c9ab78', .3)


def crate(a, w, h, y, turn):
    for i in range(3):
        for s in (-1, 1): K('oak', inward(box(w, h / 3 - .3, .7, .12, 1), a, FLOOR + y + i * h / 3, 80, z=s * w * .4), '#d9b88c', .4); K('oak', inward(box(.7, h / 3 - .3, w * .8, .12, 1), a, FLOOR + y + i * h / 3, 80, x=s * (w / 2 - .35)), '#cfae82', .4)
    K('oak', inward(box(w + .6, .8, w * .86, .15, 1), a, FLOOR + y + h - .5, 80), '#d9b88c', .5); [K('oak', inward(box(1.3, h, 1, .15, 1), a, FLOOR + y, 80, x=q * (w / 2 - .5), z=w * .4 + .5), '#c9a676', .2) for q in (-1, 1)]


def movers(L):
    for id_, r, n, ph in (('gear_a', 24, 32, 0), ('gear_b', 24, 32, .05), ('gear_c', 12, 16, PI / 16)): put(id_, T.gear(n, 1.5, 4, 6 if r > 20 else 5, rim=3 if r > 20 else 1.8, arbor=9), 1, rz=ph)
    P = lambda m, g, c=BRASS: add('pendulum', m, g, c); P('oak', grain(box(1.9, 74, .9, .2, 1).at(0, -76, 0)), '#d2a478'); P('brass', box(2.6, 5, 1.6, .3, 1).at(0, -5, 0)); P('brass', lathe([(0, -2), (3.4, -1.8), (5.6, -1.1), (6.8, -.3), (7, 0), (6.8, .3), (5.6, 1.1), (3.4, 1.8), (0, 2)], 48).at(rx=PI / 2).at(0, -81, 0))
    for q, z in ((5.2, 1.25), (2.2, 1.9)): [P('brass', ring(q, 0, .2, 40, 5).at(rx=PI / 2).at(0, -81, s * z), OLDBRASS) for s in (-1, 1)]
    P('metal', rod((0, -87, 0), (0, -92, 0), .5, 8), STEEL); P('brass', cyl(1.5, 1.5, 1.2, 16).at(0, -90.4, 0))


def build(L):
    VIEWS[7:] = lap_views(L, 16); pictures(); r = np.random.default_rng(12)
    shell(r); stair(r); nook(r); works(r); movers(L)
