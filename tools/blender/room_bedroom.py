"""Bedtime Glide: a child's bedroom at sunset, modelled around the colliders in src/races/bedroom.ts.

Everything soft (duvets, den, throw) is dropped into place by Blender's cloth solver, so folds fall the way folds do.
"""
import bpy, math, numpy as np
from geo import *
from room_living import put, uvcm, art, book, leaf, blob, pillow, piping, pencil, grain, alpha_block, lap_views, COVERS, LABELS, SKIRT

PI = math.pi
X, Z, CEIL = 140, 110, 116


def drape(g, solids, frames=50, pin=None, slack=.05, stiff=.5, gap=.5, mass=.3, soft=2):
    """Lets the sheet g fall on the solids and returns where it came to rest. pin: vertex numbers held in place. slack: extra cloth, which gathers into folds. soft: rounds of smoothing, for thick stuff that cannot crease sharply."""
    S = .02; sc = bpy.context.scene; B = lambda v: (np.asarray(v) * S)[:, [0, 2, 1]] * (1, -1, 1)
    def obj(name, q): me = bpy.data.meshes.new(name); me.from_pydata(B(q.v).tolist(), [], q.f); me.update(); o = bpy.data.objects.new(name, me); sc.collection.objects.link(o); return o
    hard = [obj('solid', q) for q in solids]
    for o in hard: m = o.modifiers.new('c', 'COLLISION'); o.collision.thickness_outer = gap * S; o.collision.cloth_friction = 18
    o = obj('cloth', g); m = o.modifiers.new('c', 'CLOTH'); s = m.settings; s.quality = 9; s.mass = mass; s.air_damping = 2; s.tension_stiffness = s.compression_stiffness = 18; s.shear_stiffness = 8; s.bending_stiffness = stiff; s.shrink_min = s.shrink_max = -slack
    if pin is not None: vg = o.vertex_groups.new(name='pin'); vg.add([int(i) for i in pin], 1, 'REPLACE'); s.vertex_group_mass = 'pin'
    c = m.collision_settings; c.collision_quality = 4; c.distance_min = gap * S; c.use_self_collision = True; c.self_distance_min = gap * S * .9; m.point_cache.frame_start = 1; m.point_cache.frame_end = frames
    for f in range(1, frames + 1): sc.frame_set(f)
    v = np.array([p.co[:] for p in o.evaluated_get(bpy.context.evaluated_depsgraph_get()).data.vertices]) / S; v = v[:, [0, 2, 1]] * (1, 1, -1); sc.frame_set(1)
    for q in hard + [o]: bpy.data.objects.remove(q)
    e = np.array([(a, b) for q in g.f for a, b in zip(q, q[1:] + q[:1])]); n = np.bincount(e.ravel(), minlength=len(v))[:, None]
    for _ in range(soft): m = np.zeros_like(v); np.add.at(m, e[:, 0], v[e[:, 1]]); np.add.at(m, e[:, 1], v[e[:, 0]]); v = v * .45 + m / n * .55
    print('cloth', len(v), 'at', v.min(0).round(1), v.max(0).round(1), 'sum', round(float(np.abs(v).sum()), 3)); return Geo(v, g.f, g.uv)
PANO = (-10, 46, 10)
VIEWS = [
    ((118, 74, 92), (-50, 28, -50), 66),     # from the door corner: bunks, den, window
    ((-120, 66, -84), (60, 30, 60), 66),     # from the chest of drawers: desk, mobile, den
    ((30, 60, -10), (4, 44, -90), 60),       # the bunks
    ((14, 20, 40), (-50, 14, 8), 60),        # low, into the den
    ((30, 66, 40), (80, 44, 100), 60),       # the desk
    ((10, 40, 0), (-140, 52, -5), 62),       # the window
    ((-128, 40, 40), (30, 30, -30), 62),
]
WHITE, WALL, PINE = '#f4f0e7', '#b9cad0', '#fbeedb'
DEN = (-30, 15, 44, 44); BX, BZ = 12, -82
MATS = {'cotton': ('linen', 11, .95, 0, .35), 'mural': ('plaster', 70, .85, 0, .1)}
ART = {'art_playmat': '#8aa06a', 'art_duvetnight': '#3c4d74', 'art_quilt': '#b98a6c', 'art_planetposter': '#39406a', 'art_rocketposter': '#e08a50', 'art_castle': '#a78a64', 'art_kidmap': '#cfc79c'}
SUN = {'color': [1, .73, .45], 'strength': 21.0}
SKY = {'color': [1, .88, .82], 'radiance': 8.5}
AMBIENT = .12


def lamps(L):
    return [dict(type='point', pos=(92, 65, 71), size=1.8, dir=(0, -1, 0), color='#ffc88c', radiance=34),
            dict(type='point', pos=(-34, 45, -99), size=1.4, dir=(0, -1, 0), color='#ffc890', radiance=52),
            dict(type='point', pos=(-124, 52, -98), size=3.0, dir=(0, -1, 0), color='#ffb98a', radiance=16),
            dict(type='point', pos=(-40, 34, 15), size=2.4, dir=(0, -1, 0), color='#ffbf7a', radiance=14), dict(type='point', pos=(-20, 34, 15), size=2.4, dir=(0, -1, 0), color='#ffbf7a', radiance=14)] + [dict(type='point', pos=(x, 92, -103), size=2.0, dir=(0, -1, 0), color='#ffc58a', radiance=17) for x in (-34, 6, 46)]


def flip(g): g.mapped(); n = [len(f) for f in g.f]; e = np.cumsum(n); idx = np.concatenate([np.arange(b - k, b)[::-1] for k, b in zip(n, e)]); return Geo(g.v, [f[::-1] for f in g.f], g.uv[idx], g.col)
def both(g): return join(g, flip(g))
def floor_sheet(w, d, nx, nz, y=0): return sheet(w, d, nx, nz).at(0, y, d / 2, rx=-PI / 2)      # lies flat, centred, facing up
def edge(g, nx, nz):
    """Vertex numbers round the rim of a sheet, in order."""
    m = nx + 1; return [i for i in range(nx)] + [j * m + nx for j in range(nz)] + [nz * m + i for i in range(nx, 0, -1)] + [j * m for j in range(nz, 0, -1)]


# ---------------------------------------------------------------- shell
def mould(wall, a, b, poly, y, tint=WHITE):
    g = slab(poly, b - a, 0); m = (a + b) / 2
    add('room', 'satin', g.at(y=y, **{'x-': dict(x=-X, z=m), 'x+': dict(x=X, z=m, ry=PI), 'z-': dict(x=m, z=-Z, ry=-PI / 2), 'z+': dict(x=m, z=Z, ry=PI / 2)}[wall]), tint)


def shell(L):
    w = L['windows'][0]; y0, y1, z0, z1 = (w[k] for k in ('y0', 'y1', 'z0', 'z1')); zc, W, H = (z0 + z1) / 2, z1 - z0, y1 - y0
    wall = lambda w_, h: uvcm(sheet(w_, h), w_, h)
    add('room', 'wool', uvcm(sheet(2 * X, 2 * Z), 2 * X, 2 * Z).at(0, 0, Z, rx=-PI / 2), '#d8c8ae', 1.6)
    add('room', 'plaster', wall(2 * X, 2 * Z).at(0, CEIL, -Z, rx=PI / 2), '#f3efe6', .35)
    for g, t in ((wall(2 * X, CEIL), dict(z=-Z)), (wall(2 * X, CEIL), dict(z=Z, ry=PI)), (wall(2 * Z, CEIL), dict(x=X, ry=-PI / 2))): add('room', 'plaster', g.at(**t), WALL)
    side = lambda a, b, c, d: add('room', 'plaster', wall(d - c, b - a).at(-X, a, (c + d) / 2, ry=PI / 2), WALL)
    side(0, y0, -Z, Z); side(y1, CEIL, -Z, Z); side(y0, y1, -Z, z0); side(y0, y1, z1, Z)
    # Painted hills and a moon round the bunk wall
    r = np.random.default_rng(4)
    def hills(base, amp, ph, c, k):
        def fn(x, y, z): return (x, y * (base + amp * math.sin(x / 47 + ph) + amp * .55 * math.sin(x / 21 + ph * 2.3)), 0)
        g = sheet(2 * X, 1, 56, 1, fn); g.uv = g.v[[i for f in g.f for i in f]][:, :2].copy(); add('room', 'mural', g.at(0, 0, -Z + .06 * k), c, .8)
    hills(82, 8, .4, '#a3bac4', 1); hills(62, 9, 2.2, '#8aa8b4', 2); hills(42, 8, 4.1, '#7295a2', 3); hills(24, 5, 5.6, '#5f8492', 4)
    disc = lambda q, n=40: Geo([(math.cos(a) * q, math.sin(a) * q, 0) for a in np.linspace(0, 2 * PI, n + 1)[:-1]], [tuple(range(n))])
    add('room', 'mural', disc(10.5).at(-98, 92, -Z + .1), '#f3e6c4', .6)
    for x, y, q in ((-101, 95, 2.4), (-94, 88, 1.7), (-97, 98, 1.2), (-103, 88, 1.4)): add('room', 'mural', disc(q, 18).at(x, y, -Z + .14), '#e2d2a8', .3)
    for i in range(26): x, y = r.uniform(-134, 134), r.uniform(94, 111); (abs(x + 98) > 14) and add('room', 'mural', disc(r.uniform(.4, .9), 4).at(x, y, -Z + .12, rz=.8), '#f3e6c4', .2)
    # Window: deep reveal, painted frame, both casements pushed open
    D = 9; fx = -X - 5; add_ = lambda g, **t: add('room', 'satin', g.at(**t), WHITE)
    add('room', 'plaster', wall(D, H).at(-X - D / 2, y0, z0), WHITE); add('room', 'plaster', wall(D, H).at(-X - D / 2, y0, z1, ry=PI), WHITE); add('room', 'plaster', wall(W, D).at(0, 0, 0, rx=PI / 2).at(-X, y1, zc, ry=PI / 2), WHITE)
    for z in (z0 + 1.3, zc, z1 - 1.3): add_(box(3.4, H, 2.6, .35), x=fx, y=y0, z=z)
    for y in (y0, y1 - 2.8): add_(box(3.4, 2.8, W, .35), x=fx, y=y, z=zc)
    sw = W / 2 - 3.2
    for s in (-1, 1):   # sash built with its hinge at z 0, reaching towards the middle
        fr = [box(1.8, 2.8, sw, .3, 1).at(0, y, -s * sw / 2) for y in (0, H - 9)] + [box(1.8, H - 6.4, 2.6, .3, 1).at(0, 0, -s * (sw - 1.3) if q else -s * 1.3) for q in (0, 1)] + [box(1.4, 1.5, sw - 4, .25, 1).at(0, H * .6, -s * sw / 2)]
        for g in fr: add_(g, x=fx - 1, y=y0 + 3, z=zc + s * (W / 2 - 2.6), ry=s * 1.15)
        hd = [box(1, 4, .9, .3, 1).at(1.2, H * .4, -s * (sw - 1.3)), box(.9, .9, 4.4, .3, 1).at(2.1, H * .4 + 2.6, -s * (sw - 3))]
        for g in hd: add('room', 'metal', g.at(fx - 1, y0 + 3, zc + s * (W / 2 - 2.6), ry=s * 1.15), '#c9a566', .4)
    add_(box(13, 2, 100, .6, 3), x=-X + .5, y=25, z=zc); add_(box(1.2, 2.6, 96, .3), x=-X + .6, y=22.6, z=zc)
    for s in (-1, 1): add_(box(1.3, H + 5, 5, .4), x=-X + .5, y=y0, z=zc + s * (W / 2 + 2.6))
    add_(box(1.6, 5.5, W + 12, .4), x=-X + .6, y=y1, z=zc)
    add('room', 'sky', sheet(440, 230).at(-X - 100, -50, zc, ry=PI / 2), '#ffffff', .02)
    # Things on the sill: a jam jar of feathers and grasses, a shell, a snail made of clay
    add('room', 'gloss', lathe([(0, 0), (2, 0), (2.2, .4), (2.2, 4.4), (1.8, 5), (1.8, 5.8), (1.6, 5.8), (1.6, 1), (0, .8)], 20).at(-135.5, 27, -36), '#cfe0dc', .4)
    for i in range(9): add('room', 'leaf', leaf(r.uniform(7, 11), 1.1, .2, r.uniform(.1, .5), 1.1, 6).at(-135.5, 28, -36, rx=r.uniform(.08, .4), ry=i * 2.4), ['#d8c49a', '#8c9f7c', '#c98a6a'][i % 3], .3)
    # Column radiator under the sill, with a sock left to dry on it
    for i in range(24): add('room', 'satin', box(4.4, 17.6, 2.1, .95, 2).at(-X + 4, 4, -5 - 35.6 + i * 3.1), WHITE, .7)
    for y in (4.6, 18.6): add('room', 'satin', tube([(-X + 4, y, -42), (-X + 4, y, 32)], 1.0, 10), WHITE, .6)
    for z in (-38, 28): add('room', 'satin', box(2.4, 4.6, 1.6, .4, 1).at(-X + 4, 0, z), WHITE, .4)
    add('room', 'metal', tube([(-X + 4, 4.6, 32), (-X + 4, 4.6, 35.5), (-X + 4, 0, 36)], .5, 8), '#cdb98f', .4); add('room', 'satin', cyl(1.2, 1.5, 3.4, 14).at(-X + 4, 5, 35.4), WHITE, .4)
    # Curtains the colour of marmalade, on a beech pole
    rx, ry = -X + 6.5, 97; add('room', 'oak', tube([(rx, ry, -76), (rx, ry, 66)], 1.0, 12), PINE)
    for z in (-77, 67): add('room', 'oak', ball(2.1, 16, 10).at(rx, ry - 2.1, z), PINE)
    for z in (-70, 60): add('room', 'oak', box(6.5, 1.4, 1.4, .3, 1).at(-X + 3.2, ry - .7, z), PINE)
    for z, sd in ((-60, 3), (50, 4)):
        g = curtain(21, 93, 6, 2.6, sd); g.uv = g.uv * 2.2; add('soft', 'linen', g.at(rx, 2, z, ry=PI / 2), '#e39a4c', 1)
        for k in range(8): add('room', 'oak', tube([(rx, ry + math.sin(a) * 1.7 - .5, z + (k - 3.5) * 2.7 + math.cos(a) * .15) for a in np.linspace(0, 2 * PI, 11)[:-1]], .2, 5, True), PINE, .2)
    # Trim
    for k, a, b in (('x-', -Z, Z), ('z-', -X, X), ('x+', -Z, 31.5), ('x+', 76.5, Z), ('z+', -X, X)): mould(k, a, b, SKIRT, 0)
    for k, a, b in (('x-', -Z, Z), ('z-', -X, X), ('x+', -Z, Z), ('z+', -X, X)): mould(k, a, b, [(0, 0), (4, 4.4), (4, 5), (0, 5)], CEIL - 5)
    # Ledged door, half open to a dark landing would need another room: it is shut, with a dressing gown on the back
    dw, dh = 36, 84; dr = [('satin', box(dw / 5 - .25, dh, 1.6, .25, 1).at((i - 2) * dw / 5, .4, .2), '#e6e0d2') for i in range(5)] + [('satin', box(dw, 5, 1, .3, 1).at(0, y, 1.4), '#e6e0d2') for y in (8, 40, 72)]
    for s in (-1, 1): dr.append(('satin', box(4.4, dh + 4.4, 2.6, .5, 2).at(s * (dw / 2 + 2.4), 0, .6), WHITE))
    dr += [('satin', box(dw + 9.2, 4.4, 2.8, .5, 2).at(0, dh + .6, .6), WHITE), ('metal', ball(1.7, 16, 10).at(-15, 36.5, 3.6), '#c9a566'), ('metal', cyl(1.6, 1.6, .4, 18).at(-15, 38.2, 1.9, rx=PI / 2), '#c9a566')]
    put('room', dr, x=X, z=54, ry=-PI / 2)
    # Growth chart, sockets, light switch
    ch = [('oak', grain(box(9, 74, 1, .2, 1)), PINE)] + [('matte', box(4.4 if i % 5 == 0 else 2.2, .35, .1, 0).at(-4.2 + (2.2 if i % 5 == 0 else 1.1), 3 + i * 3.4, .54), '#4a3a30') for i in range(21)] + [('matte', box(3, .3, .1, 0).at(2, y, .54, rz=.05), c) for y, c in ((21, '#c4392f'), (30.5, '#2e6fa5'), (41, '#c4392f'), (47, '#2e6fa5'))]
    put('room', ch, .5, x=-X, y=24, z=84, ry=PI / 2)
    pl = lambda sw_: [('gloss', box(4.4, 4.4, .5, .25), '#f7f5ef')] + ([('gloss', box(1.5, 2.2, .5, .2, 1).at(0, 1.1, .25), '#ffffff')] if sw_ else [('matte', cyl(.22, .22, .1, 8, 0).at(s * .8, 2.2, .3, rx=PI / 2), '#26231f') for s in (-1, 1)])
    put('room', pl(1), .5, x=X, y=42, z=28, ry=-PI / 2); put('room', pl(0), .5, x=18, y=12, z=Z, ry=PI); put('room', pl(0), .5, x=-86, y=12, z=-Z + .4)
    # Pictures
    put('room', art('art_planetposter', 24, 33, '#e9dfcb', .2, 'oak'), .8, x=74, y=66, z=Z, ry=PI, rz=-.008); put('room', art('art_rocketposter', 22, 30.2, '#2f2a28', .4), .8, x=X, y=60, z=-6, ry=-PI / 2, rz=.01)
    for x, y, q, n in ((38, 70, .05, 'art_drawing1'), (106, 72, -.04, 'art_drawing2'), (40, 86, -.03, 'art_kidmap')):
        add('room', n, sheet(14, 10.4, 1, 5, lambda x, yy, z: (x, yy, .12 + .8 * max(0, 1 - yy / 4.6) ** 2)).at(x, y, Z, ry=PI, rz=q), '#ffffff', .6)
        for s in (-1, 1): add('room', 'satin', box(2.8, 1.1, .08, 0).at(s * 6, 9.8, .2, rz=s * .6).at(x, y, Z, ry=PI, rz=q), '#7fa39b', .2)
    kite()
    # Peg rail with a satchel and a bobble hat
    pg = [('oak', grain(box(44, 4.4, 1.2, .3, 2)), PINE)] + [('oak', cyl(.75, 1.0, 4, 12, .3).at(x, 2.2, .8, rx=PI / 2 - .2), PINE) for x in (-17, -6, 6, 17)]
    pg += [('satin', box(14, 11, 4.4, 1, 3).at(-6, -17, 3), '#8a4f2f'), ('satin', box(14.4, 7.4, .6, .28, 2).at(-6, -13, 5.3), '#9c5c38'), ('satin', tube([(-12.6, -7, 3), (-9.6, -1, 3.4), (-6, 3.2, 3.6), (-2.4, -1, 3.4), (.6, -7, 3)], .45, 6), '#74401f')] + [('satin', box(1.3, 6.4, .3, .1, 1).at(-6 + q * 4, -16.4, 5.8), '#74401f') for q in (-1, 1)] + [('metal', box(1.9, 1.5, .3, .1, 1).at(-6 + q * 4, -13.6, 6), '#c9a566') for q in (-1, 1)]
    ht = lathe([(4.3, -8), (4.6, -7.6), (4.7, -5.6), (4.4, -5.4), (4.5, -3), (3.8, -.4), (2.2, 1.6), (0, 2.4)], 30); pg += [('wool', ht.at(s=np.array([1, 1, .6])).at(17, 1.4, 3), np.where((np.abs(ht.v[:, 1] + 6.6) < 1.2)[:, None], lin('#f3e6cc'), lin('#4b7f93'))), ('wool', ball(1.7, 14, 8).at(17, 3, 3), '#e0b05a')]
    put('room', pg, .7, x=-82, y=66, z=Z, ry=PI)
    # Glow stars stuck on the ceiling above the top bunk
    for i in range(34):
        q = r.uniform(.8, 1.7); st = [(math.sin(k * PI / 5) * q * (1 if k % 2 == 0 else .45), math.cos(k * PI / 5) * q * (1 if k % 2 == 0 else .45)) for k in range(10)]
        add('room', 'satin', slab(st, .3, 0).at(r.uniform(-60, 90), CEIL - .15, r.uniform(-105, -30), rx=PI / 2, ry=r.uniform(0, 6)), '#dfeab8', .2)


def kite():
    """Home-made kite pinned to the wall, its tail hanging in a loop."""
    P = [(0, 17), (12.5, 5), (0, -21), (-12.5, 5)]; c = ('#d9574a', '#f0c25a', '#d9574a', '#f0c25a'); t = dict(x=-22, y=78, z=Z - .4, ry=PI, rz=.32)
    for i in range(4):
        a, b = np.array(P[i]), np.array(P[(i + 1) % 4])
        def fn(u, v, z): q = (a * (1 - (u + .5)) + b * (u + .5)) * v; m = 1 - 2 * abs(u); return (q[0], q[1], .9 + 1.6 * (1 - v) + 1.5 * v * (1 - v) * m)
        g = sheet(1, 1, 5, 5, fn); f = flip(g); add('room', 'cotton', Geo(f.v, f.f, None).at(**t), c[i], .8, 50)
    add('room', 'oak', tube([(0, 17.6, .8), (0, -21.6, .8)], .35, 6).at(**t), PINE, .3); add('room', 'oak', tube([(-13, 5, .8), (13, 5, .8)], .35, 6).at(**t), PINE, .3)
    p = [(-22 + 7.2 + 9 * math.sin(k * .8) * k / 9, 58.5 - k * 3.6, Z - 1.1) for k in range(10)]; add('room', 'matte', tube(p, .16, 4), '#efe6d2', .2)
    for k in range(1, 10):
        for s in (-1, 1): g = sheet(1, 3.2, 2, 2, lambda x, y, z: (x * (1 + y * .9), y, .25 * math.sin(y * 2))); add('room', 'cotton', flip(both(g)).at(*p[k], rz=s * 1.45 + .3 * math.sin(k * 2)), ('#4b93ad', '#f0c25a', '#d9574a')[k % 3], .2)


# ---------------------------------------------------------------- bunk beds
def quilted(art_, back, cx, cz, w, d, y, nx, nz, solids, lumps, **k):
    """A duvet dropped over the mattress: printed on top, with a stuffed rolled edge."""
    r = np.random.default_rng(int(w)); g = floor_sheet(w, d, nx, nz).at(cx, y, cz); g.v[:, 1] += sum(.12 * np.sin(g.v @ (r.uniform(-.35, .35, 3) * (1, 0, 1)) + r.uniform(0, 6)) for _ in range(5))
    over = np.maximum(0, g.v[:, 2] - BZ - 23.8); g.v[:, 2] -= over; g.v[:, 1] -= over; g.v[-nx - 1:, 1] = y - 3; c = drape(g, solids + lumps, pin=range(nz * (nx + 1), (nz + 1) * (nx + 1)), **k)   # tucked in along the wall, already folded over the open side
    add('soft', art_, c, '#ffffff', 1.7, 70); e = edge(c, nx, nz)[::2]
    add('soft', 'cotton', tube(c.v[e] - (0, .3, 0), .6, 6, True), back, .4, 80); return c


def bunks():
    O = lambda g, c=PINE, w=.8, **t: add('soft', 'oak', grain(g).at(**t), c, w)
    for s in (-1, 1):
        x = BX + s * 53
        for q in (-1, 1): O(box(4, 80, 4, .7, 3), x=x, z=BZ + q * 23); O(ball(1.5, 14, 8, .6), x=x, y=79.6, z=BZ + q * 23, w=.3)
        for y in (6, 54):
            for i in range(3): O(box(2.2, 7.1, 42.4, .5, 2), ('#fbeedb', '#f3e2c8', '#fff4e4')[i], x=x, y=y + i * 7.8, z=BZ)
    for y in (8, 53):
        for q in (-1, 1): O(box(102, 6.5, 2.2, .4, 2), x=BX, y=y, z=BZ + q * 23)
        for i in range(13): O(box(4.4, .9, 44, .1, 1), '#efdcc0', .35, x=BX - 48 + i * 8, y=y + 2.6, z=BZ)
        add('soft', 'cotton', cushion(103, 9, 43.6, .5, 14, 3).at(BX, y + 4, BZ), '#ffffff', .8, 70)
    for q, x0, w in ((1, BX - 8, 88), (-1, BX, 104)):
        for i in range(2): O(box(w, 3.1, 1.8, .45, 2), x=x0, y=69 + i * 3.8, z=BZ + q * 23)
    for x in (-18, 26, 46): O(box(3.2, 10, 1.6, .4, 2), x=x, y=66, z=BZ + 22)
    # Ladder
    for s in (-1, 1): O(box(2.4, 78, 3.2, .7, 3), x=50 + s * 5.8, z=-56)
    for i in range(7): add('soft', 'oak', tube([(44.6, 8 + i * 9.6, -56), (55.4, 8 + i * 9.6, -56)], 1.1, 14), PINE, .6)
    # Fairy lights in swags along the wall above the top bunk
    p = [(-46 + i * 2.9, 96 - 5 * abs(math.sin(i / 8 * PI)), -Z + 1.2) for i in range(41)]; add('soft', 'rubber', tube(p, .15, 4), '#4d5a44', .2)
    for i in range(1, 41, 2): add('soft', 'glow', ball(.75, 8, 6, 1.3).at(p[i][0], p[i][1] - 1.9, p[i][2] + .3), '#ffc27a', .1)
    # Pillows and duvets. The lower one has been kicked back and slides over the side of the bed.
    end = [box(3, 34, 46, .4, 1).at(BX + s * 53, 0, BZ) for s in (-1, 1)]; bed = lambda y: box(104, 14, 44.4, 1.6, 2).at(BX, y - 14, BZ)
    for y, c, z, t in ((24.6, '#fff8ea', BZ, .1), (69.6, '#dbe6ee', BZ - 1, -.06)): q = pillow(1, 1, 12); q = Geo(q.v * (27, 15.5, 6.5), q.f); add('soft', 'cotton', q.at(-29.5, y, z, rx=-PI / 2 + .02, ry=PI / 2 + t, rz=0), c, 1, 80)
    lump = lambda x, z, a, b, h, y: ball(1, 16, 10).at(0, -1, 0).at(s=np.array([a, h, b])).at(x, y, z)
    rail = [box(88, 9, 2, .4, 1).at(BX - 8, 68, BZ + 23), box(104, 9, 2, .4, 1).at(BX, 68, BZ - 23)]
    quilted('art_duvetnight', '#dfe4ea', 20, BZ, 80, 41, 70.6, 54, 30, [bed(66.5)] + [g.at(0, 47.5, 0) for g in end] + rail, [lump(30, -88, 18, 6, 2.2, 66), lump(4, -76, 9, 12, 1.6, 66)], slack=.05, stiff=.6, gap=.8, mass=.5, frames=70, soft=4)
    quilted('art_quilt', '#efe0c6', 13, -71, 54, 64, 25, 40, 48, [bed(21), box(300, 4, 300, 0).at(0, -4, 0)] + end, [lump(20, -90, 20, 6, 2.4, 21), lump(30, -76, 7, 10, 2, 21)], slack=.05, stiff=.4, gap=.8, frames=60, soft=3)
    # Rabbit in the corner of the lower bunk
    P = [((0, 4, 0), (3.4, 4, 3), 0), ((0, 9.2, .4), (2.8, 2.6, 2.6), 0), ((0, 8.6, 2.6), (1.4, 1.1, 1), 0)] + [p for s in (-1, 1) for p in (((s * 1.5, 12.4, -.8), (.75, 2.2, .45), -s * .15), ((s * 3, 13.4, -.6), (.9, 1.6, .5), -s * 1.1), ((s * 3.3, 6, 1.2), (1, 2.5, 1), s * .6), ((s * 2.2, 1.3, 3.8), (1.4, 1.3, 3), 0))]
    b = blob(P, .4, 6, 2000); v = b.v; pale = (((v[:, 2] > 2.9) & (np.hypot(v[:, 0], v[:, 1] - 8.6) < 1.4)) | ((v[:, 2] > 2) & (np.hypot(v[:, 0], v[:, 1] - 4.2) < 1.9)) | (v[:, 2] > 6))[:, None]
    put('soft', [('wool', b, np.where(pale, lin('#f3e6d2'), lin('#b79f8d')))] + [('gloss', ball(.42, 8, 6).at(s * 1.1, 9.4, 2.7), '#14100d') for s in (-1, 1)] + [('gloss', ball(.42, 8, 6, .8).at(0, 8.8, 3.5), '#8a4b4b')], .8, x=-14, y=24, z=-94, ry=.5, rx=-.1)
    # Reading lamp clipped to the back post, and what is pinned up beside it
    put('soft', [('satin', box(3, 3, 3.4, .5).at(0, -1.5, 0), '#3f7f86'), ('satin', tube([(0, 0, 1), (1, 2.6, 3), (3, 3.4, 4.6)], .35, 7), '#3f7f86'), ('satin', lathe([(.9, 0), (1.5, -.6), (2.5, -3.6), (2.3, -3.6), (1.3, -.7), (0, -.4)], 22).at(3.4, 3.6, 5, rz=.6, rx=-.2), '#3f7f86'), ('glow', ball(1.1, 12, 8).at(4.4, .7, 5.4), '#ffd9a0')], .5, x=-38, y=45, z=-104)
    for n, x, y, w, h, q in (('art_kidmap', 6, 31, 19, 13.7, .03), ('art_drawing2', 30, 34, 13, 9.7, -.05), ('art_drawing1', 46, 32, 12, 9, .04)): add('soft', n, sheet(w, h).at(x, y, -Z + .6, rz=q), '#ffffff', .6); add('soft', 'satin', ball(.5, 8, 6).at(x, y + h - 1, -Z + .5), '#c4392f', .1)
    for x, z, q in ((-22, -62, 0), (20, -62, 0)): put('soft', [('card', box(30, 6.4, 34, .6), '#d9b98a'), ('cotton', box(6, 1.2, .5, .2, 1).at(0, 3, 17), '#8b7358')], .4, x=x, z=z - 15)


# ---------------------------------------------------------------- den
def den():
    """A clothes-horse house with a bed sheet thrown over it, lit from inside."""
    x0, z0, w, d = DEN; A = lambda g, c=PINE, k=.6: add('soft', 'oak', grain(g), c, k); ry, ey = 44.6, 26; hw, hd = w / 2 - 1, d / 2 - 1.6
    P = lambda x, y, z: (x0 + x, y, z0 + z)
    for s in (-1, 1):
        for q in (-1, 1): A(tube([P(s * hw, 0, q * hd), P(s * hw, ey, q * hd), ], .95, 16)); A(tube([P(s * hw, ey - .6, q * (hd + .8)), P(s * hw, ry + .4, -q * .7)], .95, 16))
        A(tube([P(-hw - 1.5, ey, s * hd), P(hw + 1.5, ey, s * hd)], .95, 16))
    A(tube([P(-hw - 3, ry, 0), P(hw + 3, ry, 0)], .95, 16))
    poles = [tube([P(-hw - 6, ry, 0), P(hw + 6, ry, 0)], 1, 10)] + [tube([P(-hw - 6, ey, s * hd), P(hw + 6, ey, s * hd)], 1, 10) for s in (-1, 1)] + [tube([P(s * hw, ey, q * hd), P(s * hw, ry, 0)], 1, 8) for s in (-1, 1) for q in (-1, 1)] + [tube([P(s * hw, 0, q * hd), P(s * hw, ey, q * hd)], 1, 8) for s in (-1, 1) for q in (-1, 1)] + [box(120, 4, 120, 0).at(x0, -4, z0)]
    # The sheet starts as a neat tent just outside the poles; gravity and extra cloth do the rest
    nx, ny = 34, 80; prof = np.array([(-hd - 3.4, .8), (-hd - 1.8, ey + .6), (-.9, ry + 1.7), (.9, ry + 1.7), (hd + 1.8, ey + .6), (hd + 3.4, .8)]); L_ = np.r_[0, np.cumsum(np.hypot(*np.diff(prof, axis=0).T))]
    def fn(x, y, z): q = y * L_[-1]; return P(x, np.interp(q, L_, prof[:, 1]) + .15 * math.sin(x * .9), np.interp(q, L_, prof[:, 0]) + .35 * math.sin(x * .55 + y * 3))
    g = sheet(w + 3, 1, nx, ny, fn); g.uv = g.uv * (w + 3, L_[-1]) * 2.6; mid = ny // 2 * (nx + 1); row = [int(np.argmin(abs(np.arange(ny + 1) / ny * L_[-1] - L_[k]))) * (nx + 1) for k in (1, 4)]
    c = drape(g, poles, frames=46, pin=[mid + i for i in range(nx + 1)] + [q + i for q in row for i in (2, 11, 23, 32)], slack=.05, stiff=.25, gap=.45, mass=.25)
    k = np.arange(len(c.v)) % (nx + 1); band = np.isin(k % 6, (0,))[:, None]; add('soft', 'linen', c, np.where(band, lin('#d98f7a'), lin('#fdf3df')), 1.7, 75)
    for q in row:   # wooden pegs where the sheet is clipped to the rail
        for i in (2, 11, 23, 32): p = c.v[q + i]; s = 1 if p[2] > z0 else -1; [A(box(.8, 3.4, .5, .12, 1).at(p[0], p[1] - 2.2, p[2] + s * o_, rx=s * .08 * n), '#e2bd84', .2) for n, o_ in ((1, .2), (-1, .8))]
    # Fairy lights looped under the ridge and along the eaves
    for z, y, n in ((0, ry - 1.4, 4), (hd - 1.6, ey - .8, 4), (-hd + 1.6, ey - .8, 4)):
        p = [P(-hw + 2 * hw * i / (n * 6), y - 2.4 * abs(math.sin(i / 6 * PI)), z) for i in range(n * 6 + 1)]; add('soft', 'rubber', tube(p, .13, 4), '#4d5a44', .2)
        for i in range(1, n * 6, 2): add('soft', 'glow', ball(.62, 8, 6, 1.3).at(*(np.array(p[i]) - (0, 1.5, 0))), '#ffc27a', .1)
    # Nest: a folded quilt on the floor, cushions along both sides, an open book and a torch
    add('soft', 'cotton', cushion(40, 2.6, 38, .4, 12, 1.2).at(x0, .1, z0), '#cfd8d0', 1, 70)
    for x, z, w_, c_, m, t in ((-42, 32, 17, '#e0a43c', 'fabric', (-.35, PI + .2, .06)), (-24, 32.4, 15, '#bf5a45', 'cotton', (-.32, PI - .25, -.1)), (-15, 31, 13, '#6f93a0', 'fabric', (-.5, PI - .1, .1)), (-20, -3, 16, '#7d9a78', 'cotton', (-.35, .12, .05)), (-38, -2.4, 14, '#e8d9bb', 'wool', (-.4, -.2, -.08))): add('soft', m, pillow(w_, 6).at(x, w_ * .46 + 1.6, z, rx=t[0], ry=t[1], rz=t[2]), c_, .8, 80)
    openbook(-33, 2.9, 7, .5)
    put('soft', [('satin', lathe([(0, 0), (1, 0), (1, 6), (1.7, 7.4), (1.7, 9), (1.4, 9), (1.2, 8.4), (0, 8.4)], 18).at(0, 1.7, 0, rx=PI / 2), '#c4392f')], .5, x=-20, y=2.8, z=6, ry=-.9)


def openbook(x, y, z, ry, s=1):
    for q in (-1, 1):
        def pg(u, v, w): k = u + .5; return (q * k * 8.4, .35 + 1.3 * math.sin(k * PI) ** .8 * (1 - .4 * k), -v)
        g = sheet(1, 11.5, 7, 1, pg); g = g if q > 0 else flip(g); add('soft', 'art_drawing1' if q > 0 else 'art_kidmap', g.at(0, 0, 5.75, s=s).at(x, y, z, ry=ry), '#fffaf0', .8)
    add('soft', 'satin', box(17.4 * s, .3, 12 * s, .1, 1).at(x, y, z, ry=ry), '#a8372c', .4)


# ---------------------------------------------------------------- desk
def paperplane(page, c, **t):
    """Folded dart of thin card, nose towards -z."""
    a, b = (3.4, 1.5, 4.6), (.35, 1.1, 4.4); v = [(0, .9, -5.2), (0, -.7, 4.2), a, b, (-a[0], a[1], a[2]), (-b[0], b[1], b[2]), (0, -.7, -3.6)]
    add(page, 'matte', both(Geo(v, [(0, 3, 2), (0, 4, 5), (0, 6, 1, 3), (0, 5, 1, 6)])).at(**t), c, .5, 10)


def castle(x, z, w, h, d):
    """Cardboard tower: four walls cut into battlements, open at the top."""
    out = []
    for s, W_, D_ in ((0, w, d), (PI, w, d), (PI / 2, d, w), (-PI / 2, d, w)):
        m = W_ / 5; p = [(-W_ / 2, 0), (W_ / 2, 0)]
        for i in range(5, 0, -1): q = h if i % 2 else h - 3; p += [(-W_ / 2 + i * m, q), (-W_ / 2 + (i - 1) * m, q)]
        out.append(('card', slab(p, .5, 0).at(0, 0, D_ / 2 - .25).at(ry=s), '#e2c499'))
        n = 14; g = sheet(W_, h - 3, 1, 1); g.uv = np.array([(a / 20 + .5, b / 20) for a, b in ((-W_ / 2, 0), (W_ / 2, 0), (W_ / 2, h - 3), (-W_ / 2, h - 3))]); out.append(('art_castle', g.at(0, 0, D_ / 2 + .03).at(ry=s), '#ffffff'))
    put('furn', out, .9, x=x, y=37, z=z)


def desk():
    O = lambda g, c='#f3e6d0', w=.9, **t: add('furn', 'oak', grain(g, 1.4).at(**t), c, w)
    O(box(82, 3, 32, .8, 3), PINE, 1.8, x=75, y=34, z=93); O(box(4, 34, 30, .5, 2), x=36, z=93); O(box(62, 8, 1.6, .3, 1), x=66, y=26, z=106)
    F = lambda g, c='#f2ede0', m='satin', w=.8, **t: add('furn', m, g.at(**t), c, w)
    F(box(20, 30, 27, .5, 2), x=103, y=4, z=94); F(box(18, 4, 24, .2, 1), '#4a4038', 'matte', .3, x=103, z=95)
    for i, c in enumerate(('#7fa39b', '#e0b05a', '#d07f64')): F(box(18.4, 8.8, 1, .35, 2), c, x=103, y=5.2 + i * 9.6, z=80.3); F(ball(1.1, 14, 8), PINE, 'oak', .3, x=103, y=8.6 + i * 9.6, z=78.6)
    # Anglepoise reaching over the course
    M = lambda g, c='#2f6f7a', m='satin', w=.7, **t: add('furn', m, g.at(**t), c, w)
    M(lathe([(0, 0), (5, 0), (5, 1), (4.4, 1.8), (1.2, 2), (1.2, 3), (0, 3)], 34), x=92, y=37, z=103); M(tube([(92, 39, 103), (92, 75.6, 103)], .75, 10)); M(tube([(92, 75.5, 104.5), (92, 75.5, 72)], .75, 10))
    for q in (-1, 1): M(tube([(92 + q * 1.3, 68, 103), (92 + q * 1.3, 75.2, 94)], .16, 5), '#c9c4b8', 'metal', .2)
    for z in (72, 103): M(cyl(1.3, 1.3, 3.4, 14, .2).at(0, -1.7, 0).at(rz=PI / 2), '#c9a566', 'metal', .4, x=92, y=75.5, z=z)
    M(lathe([(5.8, 62), (5.95, 62.3)] + [(2.5 + 3.3 * math.cos(a), 62.8 + 7 * math.sin(a)) for a in np.linspace(.1, 1.5, 9)] + [(2.4, 70.4), (2.3, 73), (1.7, 73.8), (0, 74)], 40), x=92, z=71); M(lathe([(0, 71.5), (2.3, 69.8), (4.6, 66.8), (5.6, 62)], 40), '#b9ab92', x=92, z=71); add('furn', 'glow', ball(2, 16, 10).at(92, 63.6, 71), '#ffd9a0', .1)
    # Cardboard castle, a wall between its towers
    castle(45, 104.5, 10, 31, 9); castle(45, 81, 10, 27, 8); castle(45, 92.5, 6, 9, 15.4)
    for z, h, c in ((104.5, 31, '#d9574a'), (81, 27, '#e0b05a')):
        F(tube([(45, 37, z), (45, 37 + h + 3.6, z)], .28, 6), '#f4efe2', w=.2); F(both(sheet(4.6, 2.8, 5, 1, lambda x, y, q: (x + 2.4, y, .35 * math.sin(x * 1.6)))), c, 'matte', .2, x=45, y=37 + h + .8, z=z, ry=PI / 2)
    # Globe
    gb = ball(6.1, 32, 20); n = gb.v / 6.1 - (0, 1, 0); q = sum(np.sin(n @ np.array(k) + p) * a for k, p, a in (((2.3, 1.1, .6), 1.3, 1), ((-1.6, 2.4, 2.1), 2.7, .8), ((3.1, -1.4, 2.5), 5, .6), ((-4.2, 2.6, 3.8), 1, .35)))
    col = np.where((q > .15)[:, None], np.where((np.abs(n[:, 1]) > .5)[:, None], lin('#d8c79a'), lin('#c9a860')), lin('#5d8f98')); col = np.where((np.abs(n[:, 1]) > .9)[:, None], lin('#f2efe6'), col)
    put('furn', [('gloss', gb.at(0, -6.1, 0), col), ('metal', tube([(math.cos(t) * 6.9, math.sin(t) * 6.9, 0) for t in np.linspace(-1.5, 1.5, 17)], .32, 6), '#b99a5b')], .8, x=108, y=47.6, z=101, rz=.41, ry=2.4)
    F(lathe([(0, 0), (4.6, 0), (4.6, .7), (2.8, 1.4), (.8, 2), (.7, 4), (0, 4)], 26), '#ffffff', 'walnut', x=108, y=37, z=101)
    # Ring fan: air comes from the hoop, so there is nothing to spin
    F(lathe([(0, 0), (3.6, 0), (3.8, .5), (3, 4), (2.6, 4.6), (0, 4.6)], 28), '#e8e8e6', x=57, y=37, z=103); F(lathe([(3.05, 3.6), (3.12, 4), (2.75, 4.4)], 28), '#5b87a0', w=.2, x=57, y=37, z=103)
    pf, a = [(-1.7, 0), (-1.4, .5), (1.3, .75), (1.8, .4), (1.7, 0), (.4, -.3)], np.linspace(0, 2 * PI, 37)[:-1]; v = [(d, 9.6 + math.sin(t) * (5 + e), math.cos(t) * (4.6 + e)) for t in a for d, e in pf]; m = len(pf)
    F(Geo(v, [(i * m + j, i * m + (j + 1) % m, ((i + 1) % 36) * m + (j + 1) % m, ((i + 1) % 36) * m + j) for i in range(36) for j in range(m)]), '#e8e8e6', x=57, y=37, z=103)
    # Homework: paper, darts waiting their turn, scissors, pencils
    for i, (x, z, a, c) in enumerate(((66, 88, .2, '#fbf6ea'), (68, 90, -.15, '#f7f1e2'), (64, 90, .5, '#fdfaf2'))): F(box(11, .1, 15, 0), c, 'matte', .8, x=x, y=37 + i * .1, z=z, ry=a)
    F(sheet(9.4, 7).at(0, 0, 3.5, rx=-PI / 2), '#ffffff', 'art_drawing1', .6, x=64, y=37.34, z=90, ry=.5)
    paperplane('furn', '#fdf8ec', x=78, y=37.8, z=88, ry=-.7); paperplane('furn', '#e9b64f', x=72, y=37.8, z=99, ry=.5); paperplane('furn', '#7fb0bd', x=83, y=37.8, z=96, ry=2.2)
    for x, z, a, c in ((57, 86, .4, '#c4392f'), (70, 82, 2, '#2e6fa5'), (84, 84, 1.2, '#e0a92f')): pencil('furn', x, 37, z, a, c)
    F(lathe([(0, 0), (2.5, 0), (2.6, .3), (2.6, 6), (2.3, 6), (2.3, 1), (0, .9)], 26), '#d07f64', 'gloss', x=78, y=37, z=105)
    for i, c in enumerate(('#c4392f', '#2e6fa5', '#e0a92f', '#6aa45c', '#2f2a28', '#d98a5a')):
        a = i * 1.05; t = dict(x=78 + math.cos(a) * 1.2, y=38, z=105 + math.sin(a) * 1.2, rx=.16 * math.sin(a), rz=-.16 * math.cos(a)); F(cyl(.36, .36, 9.5, 6, .05), c, w=.2, **t); F(lathe([(.36, 9.5), (0, 10.8)], 6), '#f3d9ae', w=.1, **t)
    for s in (-1, 1): F(tube([(math.cos(t) * 1.1 + s * 1.2, 0, math.sin(t) * 1.4) for t in np.linspace(0, 2 * PI, 15)[:-1]], .32, 6, True), '#d9574a', w=.3, x=88, y=37.4, z=86, ry=.6); F(slab([(-.5, 0), (.5, 0), (.05, 6.6)], .16, 0).at(rx=-PI / 2).at(0, 0, -1.2, ry=s * .12), '#c9c9c4', 'metal', .3, x=88, y=37.4, z=86, ry=.6)
    pile(99, 37, 86, ((2.2, 10, 14, '#22506e'), (1.7, 9.4, 13, '#c96a35')), .2)
    # Chair with a knitted throw over its back
    cz = 66; C = lambda g, c='#f3e6d0', **t: add('furn', 'oak', grain(g).at(**t), c, .9)
    C(box(18, 3, 17, 1.1, 3), x=74, y=19, z=cz)
    for a in (-1, 1):
        for b in (-1, 1): C(box(1.8, 19.4, 1.8, .5, 2), x=74 + a * 8, z=cz + b * 7.4)
        C(box(1.8, 21, 2.2, .6, 2), x=74 + a * 8, y=21, z=58); C(box(1.2, 1.6, 13, .3, 1), x=74 + a * 8, y=8, z=cz)
    for i in range(3): C(box(15, 5, 1.4, .5, 2), x=74, y=24.4 + i * 6, z=58)
    nx, nz = 26, 44; g = floor_sheet(14.5, 34, nx, nz).at(75.5, 44, 58.4); g.v[:, 1] += .3 * np.sin(g.v[:, 0] * .9) + .2 * np.sin(g.v[:, 2] * .7)
    t = drape(g, [box(18, 21.6, 2.4, .7, 3).at(74, 20.8, 58), box(18, 3, 17, 1, 2).at(74, 19, cz)], frames=60, slack=.03, stiff=2.0, gap=.35, mass=.5); k = np.arange(len(t.v)) // (nx + 1); r = np.isin(k, (5, 6, 9, 35, 38, 39))[:, None]
    t.uv = t.uv * (14.5, 34) * 1.6; add('furn', 'wool', both(t), np.tile(np.where(r, lin('#f3e6cc'), lin('#c8604a')), (2, 1)), 1.1, 80)
    for e in (0, nz):
        for i in range(nx + 1): p = t.v[e * (nx + 1) + i]; add('furn', 'wool', tube([p, p + (.1, -.9, .1 * (-1) ** i), p + (.05, -1.9, 0)], .15, 3), '#f3e6cc', .15)


def pile(x, y, z, items, r0):
    """Books lying flat on one another: (thickness, width, length, colour)."""
    for k, (t, w, d, c) in enumerate(items):
        for m, g, q in book(t, d, w, c, '#efe4cc'): add('furn', m, g.at(0, -d / 2, 0).at(0, t / 2, 0, rx=PI / 2).at(x, y, z, ry=r0 + .17 * math.sin(k * 2.1)), q, .55)
        y += t


# ---------------------------------------------------------------- the rest of the furniture
def furniture():
    F = lambda g, c=WHITE, m='satin', w=.8, **t: add('furn', m, g.at(**t), c, w)
    # Humidifier on a turned stool, breathing under the course
    for k in range(3): a = k * 2.09 + .5; F(tube([(-72 + math.cos(a) * 6, 0, 44 + math.sin(a) * 6), (-72 + math.cos(a) * 4, 16.5, 44 + math.sin(a) * 4)], .8, 10), PINE, 'oak')
    F(lathe([(0, 16), (6.6, 16), (7, 16.5), (7, 17.5), (6.6, 18), (0, 18)], 34), PINE, 'oak', x=-72, z=44)
    F(lathe([(0, 0), (4.2, 0), (4.5, .5), (4.6, 3), (4.5, 3.3), (4.5, 5), (3.9, 8.4), (2.4, 11.2), (1.2, 12.6), (.8, 13), (.7, 12.4), (0, 12.2)], 40), '#f4f1ea', x=-72, y=18, z=44); F(lathe([(4.62, 3), (4.7, 3.2), (4.58, 3.4)], 40), '#8fc1cf', 'glow', .1, x=-72, y=18, z=44)
    # Chest of drawers: night light and music box on top
    dx, dz = -115, -97; F(box(44, 36, 21, .6, 2), '#dfa28a', x=dx, y=3, z=dz - .3); F(box(44, 1.8, 22, .5, 3), PINE, 'oak', 1.2, x=dx, y=38.2, z=dz)
    for a in (-1, 1):
        for b in (-1, 1): F(cyl(.9, 1.3, 3.2, 12), PINE, 'oak', .3, x=dx + a * 19, z=dz + b * 8)
    for i, s, k in ((0, 0, -11), (0, 0, 11), (1, 0, -11), (1, 0, 11), (2, -1, 0), (2, 1, 0)):
        if k <= 0: F(box(20 if s else 41, 10.2, 1, .4, 2), '#e6ae97', x=dx + s * 10.5, y=4.6 + i * 11.2, z=dz + 10.4)
        F(ball(1.1, 14, 8), PINE, 'oak', .3, x=dx + s * 10.5 + k, y=8.8 + i * 11.2, z=dz + 12)
    F(lathe([(0, 0), (3, 0), (3.2, .4), (1.9, 2), (1.6, 7), (1.8, 10)], 26), '#f3eada', x=-124, y=40, z=-98); F(lathe([(1.6, 8.8), (3.6, 8), (4.7, 8.2)] + [(5 * math.cos(a), 9 + 8.8 * math.sin(a)) for a in np.linspace(0, PI / 2, 11)[:-1]] + [(0, 17.8)], 36), '#ffb98a', 'glow', .1, x=-124, y=40, z=-98)
    mb = [('walnut', box(14, 6.6, 8, .5, 2), '#ffffff'), ('fabric', box(12.6, .5, 6.6, 0).at(0, 6.4, 0), '#8a3f4c'), ('walnut', box(14, 7, 1, .3, 1).at(0, 6.4, -4, rx=-.22), '#ffffff'), ('gloss', box(12, 5, .1, 0).at(0, 7.2, -3.6, rx=-.22), '#b9c6cc'), ('metal', cyl(1.1, 1.1, .4, 14).at(0, 6.8, 0), '#d8b45e'), ('satin', lathe([(0, 0), (1.6, 0), (.6, 1.4), (.4, 2.4), (0, 2.6)], 14).at(0, 7.2, 0), '#f3d9d2'), ('satin', ball(.55, 10, 8).at(0, 9.6, 0), '#f0cfae'), ('metal', tube([(7, 3.4, 0), (8.4, 3.4, 0), (8.4, 1.6, 0), (9.6, 1.6, 0)], .22, 6), '#d8b45e')]
    put('furn', mb, .6, x=-105, y=40, z=-99, ry=-.1)
    # Bookcase: storybooks, blocks and a cloth basket; what lies on top stays low, a gold hoop hangs just above
    bx, bz = 130, -6; O = lambda g, **t: add('furn', 'satin', g.at(**t), '#f2ede0', .9); r = np.random.default_rng(14)
    for i in range(3): O(box(18, 46, 1.8, .3, 1), x=bx, z=bz + (i - 1) * 27.1)
    for y in (2, 23, 44): O(box(18, 2, 56, .4, 2), x=bx, y=y, z=bz)
    O(box(.8, 44, 55, 0), x=138.6, y=1, z=bz)
    for y, z, end in ((4, bz - 26, bz - 1.4), (25, bz + 1.4, bz + 26)):
        while True:
            t = r.uniform(1.2, 3.2); h = r.uniform(12, 17.6)
            if z + t > end: break
            for m, g, c in book(t - .1, h, r.uniform(8, 11), COVERS[int(r.integers(len(COVERS)))], LABELS[int(r.integers(4))]): add('furn', m, g.at(bx - 1.6 + r.uniform(-.6, .4), y, z + t / 2), c, .5)
            z += t
    F(box(14, 13, 21, 1.4, 2), '#d9c7a2', 'fabric', x=bx - .6, y=4, z=bz + 13.6); F(tube([(122.6, 13, bz + 10), (121.8, 11, bz + 11), (121.8, 11, bz + 16), (122.6, 13, bz + 17)], .4, 6), '#8b7358', w=.2)
    for i, (z, s, c) in enumerate(((-29, 5.2, '#d9574a'), (-23, 4.6, '#4b93ad'), (-16, 5.4, '#e6b445'))): put('furn', alpha_block(s, c), .5, x=126, y=25, z=z, ry=.3 * (i - 1))
    pile(129, 46, -24, ((1.3, 12, 15, '#5b87a0'), (1.0, 11, 14, '#d8a43a')), .3); paperplane('furn', '#fdf8ec', x=130, y=46.8, z=8, ry=.9); paperplane('furn', '#d98a6a', x=127, y=46.8, z=15, ry=-.4)
    # Toy box
    tx, tz = -118, 97; F(box(35, 15.6, 19, .6, 2), '#6f9a94', x=tx, y=1, z=tz); F(box(36, 2.4, 20, .8, 3), '#7fa9a2', x=tx, y=16.6, z=tz); F(box(34, 1.2, 18, 0), '#4a5a58', w=.2, x=tx, z=tz)
    for s in (-1, 1): F(tube([(tx + s * 17.4, 11, tz - 3.4), (tx + s * 19, 9.6, tz - 2.6), (tx + s * 19, 9.6, tz + 2.6), (tx + s * 17.4, 11, tz + 3.4)], .5, 7), '#c9a566', 'metal', .3)
    F(slab([(math.sin(k * PI / 5) * (1.5 if k % 2 else 3.4), math.cos(k * PI / 5) * (1.5 if k % 2 else 3.4)) for k in range(10)], .3, 0), '#f0c25a', w=.4, x=tx, y=9, z=tz - 9.6)
    # Beanbag in six panels, with somebody's dent in it
    g = lathe([(0, 0), (8.6, 0), (11.6, 1.2), (12.7, 3.4), (12.6, 5.6), (11.3, 8.2), (9, 10.6), (6.2, 12.4), (3.4, 13.4), (1.7, 13.7), (1.5, 14), (0, 14.1)], 60); v = g.v; a = np.arctan2(v[:, 2], v[:, 0]); h = v[:, 1].copy()
    v[:, [0, 2]] *= (1 - .06 * np.exp(-(np.sin(a * 3) / .16) ** 2) + .02 * np.sin(a * 13 + h * .7) + .025 * np.sin(a * 5 - h * .5))[:, None]; v[:, 1] -= 5.2 * np.exp(-((v[:, 0] / 7) ** 2 + ((v[:, 2] - 4) / 6.4) ** 2)) * (h > 5); v[:, 2] -= h * .16
    F(g, '#b9654c', 'fabric', 1.2, x=-60, z=92, ry=2.6); F(tube([(-60 + q * 2, 11.6 + 1.2 * math.cos(q * 1.5), 94.6) for q in np.linspace(-1, 1, 7)], .35, 6), '#8f4936', 'fabric', .2)


def floor_things():
    F = lambda g, c=WHITE, m='satin', w=.8, **t: add('furn', m, g.at(**t), c, w)
    # Woven play rug with a stitched border and fringe
    F(floor_sheet(86, 60, 1, 1), '#ffffff', 'art_playmat', 1.8, x=58, y=.62, z=12); F(box(86.6, .6, 60.6, .25, 1), '#c96a4a', 'wool', .3, x=58, z=12)
    for s in (-1, 1):
        for i, z in enumerate(np.linspace(-17, 41, 50)): F(tube([(58 + s * 43.2, .4, z), (58 + s * 44.4, .3, z + .2), (58 + s * 45.6, .15, z + .1 * (i % 3 - 1))], .22, 3), '#efe2c6', 'wool', .1)
    for x, y, z, s, c, a in ((30, 0, 52, 8.8, '#d9574a', .2), (40, 0, 57, 8.8, '#4b93ad', -.35), (35, 9.4, 54.5, 8.4, '#e6b445', .5), (56, 0, 47, 5, '#6aa45c', .7), (17, 0, 60, 5, '#e6b445', .2)): put('furn', alpha_block(s, c), .8, x=x, y=y, z=z, ry=a)
    # Tin digger, half way through moving some marbles
    Y, K = '#e8ab2e', '#33302e'; dg = []
    for s in (-1, 1):
        dg += [('rubber', slab([(-4.6, .9), (-3.7, 0), (3.7, 0), (4.6, .9), (4.6, 1.9), (3.7, 2.8), (-3.7, 2.8), (-4.6, 1.9)], 1.9, .2).at(0, 0, s * 3.2), K)] + [('satin', cyl(.8, .8, .3, 12).at(x, 1.4, s * 4.1, rx=s * PI / 2), Y) for x in (-3.2, 0, 3.2)] + [('rubber', box(.5, .3, 2, 0).at(-3.6 + i * .9, 2.75, s * 3.2), K) for i in range(9)]
    dg += [('satin', box(6, 1, 4.6, .2, 1).at(0, 2, 0), K), ('satin', box(8, 3.2, 6.4, .7, 2).at(-1, 3, 0), Y), ('satin', box(3.6, 4.2, 3.2, .4, 2).at(.6, 5.6, -1.4), Y), ('gloss', box(3.7, 2.6, 2.6, .2, 1).at(.62, 6.6, -1.4), '#35474f'), ('satin', box(4, .4, 3.6, .15, 1).at(.6, 9.6, -1.4), Y), ('metal', cyl(.35, .35, 2, 10).at(-3.6, 6, 1.6), '#8d8a86')]
    dg += [('satin', slab([(2, 5), (3, 4.2), (6.6, 8.2), (6.2, 9.6), (5.4, 9.6)], 1.3, .15).at(0, 0, 1.4), Y), ('satin', slab([(5.4, 9.4), (6.4, 9.6), (9.4, 3.8), (8.6, 3.2)], 1.0, .12).at(0, 0, 1.4), Y), ('metal', tube([(3.4, 6.4, 2.2), (6, 9, 2.2)], .25, 7), '#c9c4b8'), ('satin', slab([(9.6, 4), (8.4, 3.6), (6.6, .4), (8.6, .2), (9, .7), (7.6, .9), (8.9, 3), (9.8, 3.2)], 3.4, .1).at(0, 0, 1.4), K)]
    put('furn', dg, .9, x=19, z=-26); r = np.random.default_rng(5)
    for i in range(9): F(ball(.75, 14, 8), ['#4b93ad', '#d9574a', '#6aa45c', '#e6b445'][i % 4], 'gloss', .2, x=33 + r.uniform(-3, 5), z=-27 + r.uniform(-5, 5), y=.05)
    # Leather ball in panels
    b = ball(7, 40, 22); n = np.abs(b.v / 7 - (0, 1, 0)); o = np.sort(n, 1); F(b.at(0, -7, 0), np.where((o[:, 2] - o[:, 1] < .05)[:, None], lin('#3b3028'), np.array([lin('#d9574a'), lin('#f3ead6'), lin('#3f7f86')])[np.argmax(n, 1)]), x=118, y=7, z=62, rx=.5, rz=.4)
    # Socks, slippers and darts that did not make it
    def sock(c, c2):
        g = blob([((0, 1.1, 0), (3.6, .95, 1.6), 0), ((3, 1.1, .3), (2.2, 1, 1.7), 0), ((-3.4, 1.2, -1), (1.9, 1, 1.8), 0), ((-4.6, 1.2, -3.8), (1.7, .95, 2.6), 0), ((-5, 1.25, -7), (1.9, 1, 2.6), 0)], .3, 6, 900); v = g.v
        s = (np.sin(v[:, 2] * 3.2) > .1) & (v[:, 2] < -2.4) | (v[:, 0] > 3.4); return [('fabric', g, np.where(s[:, None], lin(c2), lin(c)))]
    for x, z, a, c, c2 in ((-4, -44, .5, '#e8e2d2', '#c8574a'), (8, -40, 2.6, '#e8e2d2', '#c8574a'), (-88, -58, 1.2, '#4d6b94', '#e7c069')): put('furn', sock(c, c2), .7, x=x, z=z, ry=a)
    for x, z, a in ((66, -50, .15), (72, -47, -.25)):
        up = blob([((0, 1.9, 2.4), (2.5, 1.9, 3.4), 0), ((0, 1.4, 4.4), (2.3, 1.5, 2), 0), ((0, 1.2, -1.5), (2.4, 1.1, 3.4), 0)], .32, 5, 1100)
        put('furn', [('wool', up, np.where((up.v[:, 2] > 5)[:, None], lin('#f3e6d2'), lin('#5f8f8c'))), ('rubber', slab([(math.cos(t) * 2.6, math.sin(t) * 6) for t in np.linspace(0, 2 * PI, 25)[:-1]], .7, .15).at(0, .35, .6, rx=PI / 2), '#8b7358'), ('matte', cyl(1.6, 1.6, .1, 18, 0).at(s=np.array([1, 1, 1.5])).at(0, 2.45, -1.6), '#3d4a48')], .7, x=x, z=z, ry=a)
    for x, z, a, c, q in ((-2, 68, 2.2, '#fdf8ec', 0), (98, -44, -.8, '#7fb0bd', .1), (-100, 60, .9, '#e9b64f', 0), (-62, -22, 2.8, '#fdf8ec', .08)): paperplane('furn', c, x=x, y=.9, z=z, ry=a, rz=q)
    openbook(-2, .1, -8, -.5, 1.15)
    for x, z, a, c in ((104, 40, .4, '#2e6fa5'), (110, 46, 1.6, '#c4392f'), (-6, 6, 2.6, '#6aa45c')): pencil('furn', x, .1, z, a, c)


# ---------------------------------------------------------------- what moves, each round its own pivot
def movers(L):
    T = {m['id']: m['tip'] for m in L['movers'] if 'tip' in m}; H = lambda g, m='metal', c='#c9a566', **t: add('furn', m, g.at(**t), c, .6)
    H(tube([(82, 73, 8), (82, CEIL - 1, 8)], .5, 10)); H(lathe([(0, 0), (3.4, 0), (3.2, 1.2), (.8, 1.8), (0, 1.8)], 26).at(rx=PI), x=82, y=CEIL, z=8)
    sun = ball(6.4, 36, 22); n = sun.v / 6.4 - (0, 1, 0); q = np.sin(n @ np.array((4, 3, -5)) + 2 * np.sin(n @ np.array((-3, 5, 4)))); H(sun, 'satin', np.where((q > .3)[:, None], lin('#f6cf6a'), lin('#eeab35')), x=82, y=60.2, z=8)
    def planet(id_, r, col, ring=None):
        x, y, _ = T[id_]; P = lambda mat, g, c: add(id_, mat, g, c); b = ball(r, 34, 20)
        P('satin', b.at(x, y, 0), col(b.v / r - (0, 1, 0))); P('metal', tube([(0, -4, 0), (x * .5, -3.3, 0), (x, -4, 0)], .3, 8), '#c9a566'); P('metal', ball(.7, 12, 8).at(x, -4.7, 0), '#c9a566'); P('matte', tube([(x, -4, 0), (x, y + r * 2, 0)], .09, 4), '#efe9da'); P('metal', cyl(.45, .45, .5, 10).at(x, y + r * 2 - .15, 0), '#c9a566')
        if ring: P('satin', both(lathe([(r * 1.25, 0), (r * 1.6, .02)], 44)).at(x, y + r, 0, rz=.36, rx=.2), ring)
    band = lambda *cs: lambda n: np.array([lin(c) for c in cs])[np.clip(((n[:, 1] + 1 + .05 * np.sin(np.arctan2(n[:, 2], n[:, 0]) * 3)) / 2 * len(cs)).astype(int), 0, len(cs) - 1)]
    planet('saturn', 3.8, band('#d9b878', '#e8cf98', '#c99f60', '#ecd9a8', '#d2ac6c', '#e4c890'), '#c9a878')
    def jup(n): return np.where((np.hypot(n[:, 1] + .3, np.arctan2(n[:, 2], n[:, 0]) * .6 - .4) < .2)[:, None], lin('#b4452f'), band('#c98a5c', '#ecd2ac', '#b8704a', '#f1dfc0', '#c98a5c', '#ecd2ac', '#a9663f', '#e6c49a')(n))
    planet('jupiter', 5, jup)
    planet('mars', 3.4, lambda n: np.where((np.abs(n[:, 1]) > .9)[:, None], lin('#f4ece0'), np.where((np.sin(n @ np.array((5, 2, 4)) + 2 * np.sin(n @ np.array((2, -6, 3)))) > .35)[:, None], lin('#96412a'), lin('#c8633f'))))
    # Balsa and tissue biplane on two threads
    y = T['biplane'][1] + 1; B_ = lambda m, g, c, **t: add('biplane', m, g.at(**t).at(0, y, 0), c); red, cream = '#c8463a', '#f3e6c8'
    B_('satin', lathe([(0, 0), (.95, .1), (1.15, 1), (1.2, 4), (.8, 8.6), (.3, 11), (0, 11)], 20).at(rx=PI / 2), red, y=2.2, z=-5.2); B_('metal', lathe([(0, 0), (.8, 0), (1.25, .5), (1.25, 1.6), (0, 1.8)], 20).at(rx=PI / 2), '#c9a566', y=2.2, z=-5.7)
    for yy, w_ in ((1.1, 12.4), (4.6, 13)):
        B_('matte', box(w_, .34, 3.2, .16, 1), cream if yy > 2 else red, y=yy, z=-2.2)
        for i in range(9): B_('oak', box(.14, .1, 3.0, 0), '#d9b27c', x=(i - 4) * w_ / 9.4, y=yy + .32, z=-2.2)
    for s in (-1, 1):
        for q in (-3.2, -1.2): B_('oak', tube([(s * 4.6, 1.3, q), (s * 4.8, 4.7, q)], .14, 6), PINE); B_('oak', tube([(s * .8, 2.8, q), (s * 1.2, 4.7, q)], .12, 6), PINE)
        B_('rubber', cyl(.95, .95, .45, 18).at(rz=PI / 2), '#3a3430', x=s * 1.7 + .2, y=-.1, z=-3); B_('oak', tube([(s * .5, 1.4, -2.8), (s * 1.7, -.1, -3)], .14, 6), PINE); B_('matte', tube([(s * 3, 4.9, -2.2), (0, -y, 0)], .06, 3), '#efe9da')
    B_('matte', box(4.8, .24, 1.9, .1, 1), cream, y=2.4, z=4.9); B_('matte', slab([(0, 0), (2, 0), (2.2, 2.2), (1.2, 2.6)], .24, .05).at(ry=-PI / 2), red, y=2.4, z=3.8); B_('oak', box(9, .8, .18, .08, 1).at(0, -.4, 0).at(rz=.6), '#e2bd84', y=2.2, z=-6.1); B_('satin', ball(.42, 12, 8), '#c9a566', y=1.8, z=-6.3); B_('satin', cyl(.62, .7, .2, 16), '#3a2a20', y=3.2, z=-.1)
    H(lathe([(0, 0), (1.6, 0), (1.6, .8), (0, .8)], 16), 'satin', WHITE, x=-36, y=CEIL - .8, z=76)
    # Sheer curtain filling with the evening breeze
    def fn(x, y, z): low = 1 - y / 71; u = x / 26; return (x * (1 - .12 * low), y - 71, math.sin(low * 2.4) * 6 * (1 - 1.1 * u * u) + (.55 + .8 * low) * math.sin(u * 14 * PI + low * 1.2) + low * low * 1.8)
    s = sheet(26, 71, 56, 16, fn); s.uv = s.uv * (90, 160); add('sheer', 'linen', s.at(ry=PI / 2), '#fffaf0')


def build(L):
    VIEWS[7:] = lap_views(L)
    shell(L); bunks(); den(); desk(); furniture(); floor_things(); movers(L)
