"""The air over the street, for the map: the neighbourhood of town.py from high up. Also the three toys that fly over it there, each out of a hoop, and the one on the title screen.
  tools/blend.sh tools/blender/dollhouse_sky.py <wide|tall|craft|toy> [px] [samples] [final]
A try lands in $OUT; `final` writes public/map/sky*.webp (or sky_plane, sky_paper and sky_copter.webp, or toy_4.webp). Where the toys fly is in src/ui/places/sky.ts."""
import sys, os, json, subprocess, time, math
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(os.path.dirname(HERE)); sys.path.insert(0, HERE); sys.dont_write_bytecode = True
a = sys.argv[sys.argv.index('--') + 1:]; KIND = a[0]; PX = int(a[1]) if len(a) > 1 else 960; SPP = int(a[2]) if len(a) > 2 else 32; FINAL = 'final' in a; OUT = os.path.join(os.environ.get('TMPDIR', '/tmp'), 'sky'); os.makedirs(OUT, exist_ok=True)
sys.argv = ['x', '--', 'rooftops', 'preview', '512', str(SPP)]   # build_rooms reads a room's layout when it loads: only for its materials
import bpy, numpy as np
from mathutils import Matrix, Vector
from bpy_extras.object_utils import world_to_camera_view
import build_rooms as R, geo, town, town_houses as H
from town_houses import K, PI, at, lathe, put, rope, spot
SIZES = {'wide': (2560, 1440, 480, 60), 'tall': (1080, 1920, 380, 40), 'toy': (800, 1000, 0, 0)}
SUN = dict(dir=(-.84, .37, .40), color=(1, .72, .42), strength=14); AIR = (.60, .76, 1); GLOW = 4.0; AMBIENT = .42; EXPOSURE = .46; SKY = (.93, 2.4, 8.)   # late sun, blue shade; the sky's light; which part of its picture is seen, stretched so much
# from, to; the part of the picture, in %, that the three spots fill (phones cut off the rest): the lens is set and shifted to fit; where the sun's path on the sea is, in degrees right of the middle
CAMERA = {'wide': ((-2150, 690, 2150), (150, 200, -60), (13, 87, 51), 10), 'tall': ((-2950, 1230, 1330), (150, 160, -40), (9, 91, 57), 5)}
# place, middle x z, half width and depth, height in front and behind, colour, the toy, its length, where on the ring it is, turns of the ring (0 = right, going round to the front), hoops
RINGS = [('rooftops', -785, 0, 205, 185, 370, 560, '#d8101f', 'puddle', 240, .875, 8), ('airmail', 10, -20, 190, 180, 470, 650, '#1a5fd6', 'dart', 250, .25, 7), ('lighthouse', 1060, -120, 320, 185, 370, 550, '#f59a00', 'bumble', 240, .778, 9)]
FEET = [[(-930, -110), (-930, 60), (-590, 60)], [(-110, -110), (-110, 130), (190, 130)], [(690, -80), (690, 150), (900, 150), (1330, -210)]]   # what else belongs to a spot: the foot of the houses
HOOP = 52
PATH = [(-2700, 760), (-1900, 560), (-1350, 500), (-820, 560), (-480, 735), (-200, 660), (60, 500), (180, 346)]; POND = (-470, 580); STAND = (-60, 560); BENCH = [(-215, 610, 2.4)]; YACHTS = [(1700, -900, 90, 190, .4, '#2f62c9', '#fff3df'), (2500, -1500, 96, 200, -.6, '#ffffff', '#ffffff'), (900, -1700, 90, 190, 2.4, '#d8362e', '#fff3df')]
GREEN = [(250, 640, 190, 66, '#7ea045'), (420, 520, 170, 58, '#6b9440')]; BUSHES = [(-190, 480), (60, 640), (-760, 440), (330, 600), (-250, 440), (-690, 650)]


def leaves(c, r, n, size, t, w=.25, up=-.5):
    """The kit's leaves, many more and smaller: here nothing has to run in a game."""
    n = int(n * 14); size *= .46; g = H.R; c, r = np.asarray(c, float), np.asarray(r, float); unit = lambda q: q / np.linalg.norm(q, axis=1, keepdims=True); d = unit(g.normal(0, 1, (n, 3))); d[:, 2] = np.where(d[:, 2] < up, np.abs(d[:, 2]), d[:, 2])
    p = c + d * r * g.uniform(.90, 1.10, (n, 1)); a = unit(np.cross(d + g.normal(0, .6, (n, 3)), g.normal(0, 1, (n, 3)))); b = unit(np.cross(d + g.normal(0, .5, (n, 3)), a)); s = size * g.uniform(.7, 1.3, (n, 1)); v = np.stack([p - b * s, p + a * s * .5, p + b * s, p - a * s * .5], 1).reshape(-1, 3)
    put('leaf', v, [(4 * i, 4 * i + 1, 4 * i + 2, 4 * i + 3) for i in range(n)], np.repeat(H.lin(t)[None] * g.uniform(.5, 1.0, (n, 1)) * (.68 + .32 * d[:, 2:]), 4, 0), np.zeros((4 * n, 2)), w=w, solid=False)


def hoop(r, c, seed=0, balloon=True):
    """A plastic hoop in two colours with ribbons, hung from a balloon. In metres, upright, looking along x, middle at the origin."""
    n, m = 96, 14; rad = .095 * r; v = [(math.cos(q) * rad, math.cos(u) * (r + math.sin(q) * rad), math.sin(u) * (r + math.sin(q) * rad)) for j in range(n) for k in range(m) for q in (2 * PI * k / m,) for u in (2 * PI * (j / n - k / m / 12),)]; F = [], []
    for j in range(n):
        for k in range(m): w = n // 12 if k == m - 1 else 0; F[j % 8 > 4].append((j * m + k, (j + 1) % n * m + k, (j + 1 - w) % n * m + (k + 1) % m, (j - w) % n * m + (k + 1) % m))   # wound along with the stripes, so they have clean edges
    for f, t in zip(F, (c, '#fff6ea')): put('gloss', v, f, t, solid=False)
    if balloon: z, k = r * 1.72, r * .36; rope('satin', [(0, 0, r + rad * .8), (.03 * r, .02 * r, r * 1.2), (0, 0, z - k * 1.1)], .012 * r, '#fff6ea', 6); lathe('gloss', [(0, -1.1 * k), (.09 * k, -1.12 * k), (.05 * k, -1.0 * k), (.3 * k, -.86 * k), (.66 * k, -.52 * k), (.90 * k, -.1 * k), (.94 * k, .25 * k), (.80 * k, .66 * k), (.5 * k, .92 * k), (.2 * k, 1.01 * k), (0, 1.03 * k)], 0, 0, z, c, 28)
    for q, t in ((-1, c), (1, '#fff6ea')):   # ribbons from the clip at the top, blown a little to one side
        s = np.linspace(0, 1, 14); y = q * r * .10 + q * .16 * r * s + .05 * r * np.sin(s * 7 + seed + q); zz = r - rad - .6 * r * s; x = rad * .9 + .09 * r * np.sin(s * 6 + q); put('gloss', [(x[j], y[j] + e * r * .035, zz[j]) for j in range(14) for e in (-1, 1)], [(2 * j, 2 * j + 1, 2 * j + 3, 2 * j + 2) for j in range(13)], t, solid=False)


def grove(i):
    """One round crown for the trees on the far hills, on a page of its own."""
    with spot(0, 0, f'grove{i}'): t = ('#6b9440', '#5f8f3a', '#7ea045', '#547f35')[i]; H.ball('leafage', 0, 0, 1, 1.5, t, .85, 14, 9, .16, .4); H.leaves((0, 0, 1), (1.55, 1.55, 1.3), 34, .34, t)
def ramp(a, b, x): x = np.clip((np.asarray(x, float) - a) / (b - a), 0, 1); return x * x * (3 - 2 * x)
class Say:
    """Stands in for the dice where the kit asks for a height."""
    def __init__(s, y, g): s.y, s.g = [y - 26], g
    def uniform(s, *q): return s.y.pop() if s.y else s.g.uniform(*q)
    def integers(s, n): return s.g.integers(n)
def country(eye, to):
    """Farmland across the bay, laid out as the camera sees it: fields and hedges, little woods, a few roofs, blue hills behind. Gives the places of its trees."""
    g = np.random.default_rng(11); mid = math.atan2(to[0] - eye[0], eye[2] - to[2]); n, m = 420, 170; A = np.radians(np.linspace(-34, 7, n)); D = 5600 * (15000 / 5600) ** np.linspace(0, 1, m); seeds = np.stack([g.uniform(-9000, 12000, 2600), g.uniform(-13000, 3000, 2600)], 1); hue = g.integers(0, 6, len(seeds)); FIELD = np.array([H.lin(c) for c in ('#8fae55', '#a9bb62', '#d9c77c', '#7c9f4c', '#c3c46c', '#98b45c')])
    def two(p):   # the two nearest seeds and how far they are
        out = [np.linalg.norm(c[:, None] - seeds[None], axis=2) for c in np.array_split(p, len(p) // 4000 + 1)]; i = np.concatenate([np.argpartition(q, 1, axis=1)[:, :2] for q in out]); return np.concatenate([np.sort(np.partition(q, 1, axis=1)[:, :2], axis=1) for q in out]), i
    def at_(a, d):
        """Ground point, its height, how wooded it is, the field and the way to its hedge."""
        x, z = eye[0] + np.sin(mid + a) * d, eye[2] - np.cos(mid + a) * d; deg = np.degrees(a); q = town.rough(x, z, 900); near = 6300 + 420 * town.rough(x, z, 700) + 1500 * ramp(-10, 4, deg) + 14000 * ramp(-5, 7, deg) ** 2; r, i = two(np.stack([x.ravel(), z.ravel()], -1)); r, i = r.reshape(*x.shape, 2), i[:, 0].reshape(x.shape); in_ = ramp(0, 260, d - near)
        y = -60 + in_ * (40 + (110 + 70 * q) * ramp(0, 1500, d - near) + (560 if KIND == 'wide' else 760) * (.86 + .24 * np.sin(deg * .42 + 2.2) + .12 * np.sin(deg * 1.1)) * ramp(1400, 6200, d - near) * ramp(6, -15, deg)); return x, y, z, ramp(.18, .42, town.rough(x, z, 520) + .35 * ramp(2500, 5500, d - near)), hue[i], r[..., 1] - r[..., 0], d - near
    X, Y, Z, wood, k, e, d = at_(*np.meshgrid(A, D, indexing='ij')); t = FIELD[k] * (1 - .35 * (e < 26))[..., None]; t = t + (H.lin('#557a44') - t) * (wood * .9)[..., None]; sand = ramp(230, 90, d)[..., None]; t = t * (1 - sand) + H.lin('#e6cf9f') * sand; q = lambda i, j: i * m + j
    I, J = [w.ravel() for w in np.meshgrid(np.arange(n - 1), np.arange(m - 1), indexing='ij')]; geo.add('far', 'matte', geo.Geo(np.stack([X, Y, Z], -1).reshape(-1, 3), [tuple(w) for w in np.stack([q(I, J), q(I + 1, J), q(I + 1, J + 1), q(I, J + 1)], 1).tolist()]), t.reshape(-1, 3), .05)
    a, d_ = np.radians(g.uniform(-33, 7, 60000)), 5600 * 2.6 ** g.random(60000); x, y, z, wood, _, e, d = at_(a, d_); keep = (d > 240) & (g.random(len(a)) < np.where(wood > .5, .42, np.where(e < 26, .50, .008))); keep[-600:] = False
    n, old = 0, town.height
    for i in np.flatnonzero((d > 330) & (d < 1900) & (wood < .2) & (e > 60)):
        if n < 9 and g.random() < .02: town.height = lambda *q, y=y[i]: y + 6; town.farhouse_(x[i], z[i], g.uniform(.55, .8), Say(y[i] + 6, g)); n += 1; keep &= np.hypot(x - x[i], z - z[i]) > 170
    town.height = old; return [(x[i], y[i], z[i]) for i in np.flatnonzero(keep)]
def plant(kinds, places):
    g = np.random.default_rng(7)
    for p in places:
        o = bpy.data.objects.new('tree', kinds[g.integers(4)].data); k = g.uniform(.45, 1.0); slim = g.random() < .12; o.location = R.B(p); o.rotation_euler = (0, 0, g.uniform(0, 6)); o.scale = (k * .5, k * .5, k * 1.7) if slim else (k, k, k * g.uniform(.75, 1.15)); bpy.context.scene.collection.objects.link(o)
    for o in kinds: o.hide_render = True


def park():
    """The green across the road: a winding path, a duck pond, a bandstand, trees."""
    g = np.random.default_rng(3); W = '#fff6ea'
    def way(p, w):   # a sandy path along points
        c = town.curve(np.array(p, float), 14); d = np.gradient(c, axis=0); d = np.stack([d[:, 1], -d[:, 0]], 1) / np.linalg.norm(d, axis=1)[:, None]; w = w * (1 + .10 * np.sin(np.arange(len(c)) * .9))[:, None]; v = np.concatenate([np.stack([q[:, 0], np.full(len(q), .7), q[:, 1]], 1) for q in (c - d * w / 2, c + d * w / 2)]); n = len(c); f = [(i, i + n, i + n + 1, i + 1) for i in range(n - 1)]; geo.add('garden', 'sand', geo.Geo(v, f, np.array([(v[i, 0], -v[i, 2]) for q in f for i in q])), '#e9d3a6'); geo.add('garden', 'sand', geo.Geo(v, [q[::-1] for q in f], np.array([(v[i, 0], -v[i, 2]) for q in f for i in q[::-1]])), '#e9d3a6')
    way(PATH, 44)
    x0, z0 = POND; u = np.linspace(0, 2 * PI, 49)[:-1]; rim = lambda k: [(math.cos(a) * 4.9 * k * (1 + .10 * math.sin(2 * a + 1) + .06 * math.sin(3 * a)), math.sin(a) * 3.3 * k * (1 + .10 * math.sin(2 * a + 1) + .06 * math.sin(3 * a))) for a in u]
    with spot(x0, z0, 'pond'): put('sea', [(x, y, .05) for x, y in rim(1)], [tuple(range(48))], '#4fb3b8', solid=False)
    with spot(x0, z0):
        for x, y in rim(1.02): H.ball('rock', x, y, .06, g.uniform(.22, .36), ('#cfc4b4', '#b9b0a6', '#ddd3c2')[g.integers(3)], .6, 8, 5, .12)
        for a in (.4, .6, .85, 2.7, 2.95):   # reeds
            for _ in range(16): x, y = math.cos(a) * 4.5 + g.normal(0, .25), math.sin(a) * 3.0 + g.normal(0, .2); h = g.uniform(.7, 1.5); H.rod('leafage', (x, y, 0), (x + g.normal(0, .15), y + g.normal(0, .15), h), .035, .012, '#7f9a48', 4)
        for x, y, r, t in ((-1.6, .4, .3, W), (-.6, -.5, 2.6, W), (.5, .5, .1, W), (1.0, .15, .0, '#f6cf4a'), (1.35, .5, .3, '#f6cf4a')):   # ducks
            k = 1 if t == W else .6
            with at(x, y, .1, rz=r, k=k * 1.25): H.ball('satin', 0, 0, .16, .34, t, .62, 12, 8); H.ball('satin', .30, 0, .50, .17, t, 1, 10, 7); H.rod('satin', (.22, 0, .2), (.29, 0, .48), .12, .10, t, 8); H.rod('satin', (.42, 0, .48), (.62, 0, .45), .06, .03, '#f08a24', 6); H.rod('satin', (-.25, 0, .2), (-.46, 0, .34), .14, .03, t, 7)
    with spot(*STAND):   # eight posts, a striped roof like a tent
        r = 2.9; P = [(math.cos(q) * r, math.sin(q) * r) for q in np.arange(8) * PI / 4 + PI / 8]; lathe('boards', [(r + .35, 0), (r + .35, .55), (r + .2, .62), (0, .62)], 0, 0, 0, W, 8); C = '#2ba7a0'
        for i, ((x, y), (a, b)) in enumerate(zip(P, P[1:] + P[:1])):
            H.rod('satin', (x, y, .6), (x, y, 3.5), .09, .09, W, 10); H.rod('satin', (x, y, 3.45), (a, b, 3.45), .11, .11, W, 6)
            if i != 4: H.rod('satin', (x, y, 1.45), (a, b, 1.45), .06, .06, W, 6); [H.rod('satin', (x + (a - x) * q, y + (b - y) * q, .6), (x + (a - x) * q, y + (b - y) * q, 1.45), .03, .03, W, 5) for q in (.17, .33, .5, .67, .83)]
            for q0, q1, t in ((0, .5, C), (.5, 1, W)):
                e = [(x + (a - x) * q, y + (b - y) * q) for q in (q0, q1)]; v = [(e[0][0] * k, e[0][1] * k, z) for k, z in ((1.16, 3.45), (.55, 4.5), (.10, 5.3))] + [(e[1][0] * k, e[1][1] * k, z) for k, z in ((1.16, 3.45), (.55, 4.5), (.10, 5.3))]; put('canvas', v, [(0, 3, 4, 1), (1, 4, 5, 2)], t, solid=False)
        lathe('gloss', [(0, 0), (.16, .02), (.10, .2), (.2, .42), (0, .62)], 0, 0, 5.25, '#f2b632', 14)
    for x, z, h, r, t in GREEN: town.oak(x, z, h, r, t)
    for x, z in BUSHES: town.bush_at(x, z, g.uniform(.6, .95), g.uniform(.5, .8), ('#7ea045', '#6b9440')[g.integers(2)], (('blue', 'violet'), ('red', 'rose'), ('yellow',))[g.integers(3)])


def on(ring, t):
    _, x, z, rx, rz, lo, hi = ring[:7]; u = 2 * PI * t; return Vector((x + math.cos(u) * rx, lo + (hi - lo) * (.5 - .5 * math.sin(u)), z + math.sin(u) * rz))
def toy(name, long, pos, heading, bank=0.):
    """One of the garage's models, nose along `heading` (game axes)."""
    old = set(bpy.data.objects); bpy.ops.import_scene.gltf(filepath=f'{ROOT}/public/models/{name}.glb'); new = [o for o in bpy.data.objects if o not in old]; bpy.context.view_layer.update()
    c = np.array([o.matrix_world @ Vector(q) for o in new if o.type == 'MESH' for q in o.bound_box]); lo, hi = c.min(0), c.max(0); k = long / (hi[1] - lo[1]); e = bpy.data.objects.new(name, None); bpy.context.scene.collection.objects.link(e)
    e.matrix_world = Matrix.Translation(R.B(pos)) @ R.B(heading).to_track_quat('Y', 'Z').to_matrix().to_4x4() @ Matrix.Rotation(bank, 4, 'Y') @ Matrix.Scale(k, 4) @ Matrix.Translation(-Vector((lo + hi) / 2))
    for o in new:
        if o.parent is None: o.parent = e
    return [o for o in new if o.type == 'MESH']


def nodes(t):
    """Makes and joins nodes: n(kind, inputs by number or name, settings) gives the first output."""
    def n(kind, i={}, out=0, **k):
        q = t.nodes.new('ShaderNode' + kind); [setattr(q, a, b) for a, b in k.items()]
        for a, b in i.items(): t.links.new(b, q.inputs[a]) if hasattr(b, 'is_linked') else setattr(q.inputs[a], 'default_value', b)
        return q.outputs[out]
    return n, lambda op, *q: n('Math', dict(enumerate(q)), operation=op)
HORIZON = '#ffdcb8'
def heaven(eye, to):
    """The race's own sky behind the picture: only its lowest degrees are seen here, so it is stretched to bring the clouds down to the horizon."""
    w = bpy.context.scene.world; t = w.node_tree; bg = t.nodes['Background']; n, m = nodes(t); az = math.atan2(-(to[2] - eye[2]), to[0] - eye[0]); lp = t.nodes.new('ShaderNodeLightPath'); cam = lp.outputs['Is Camera Ray']; dif = lp.outputs['Is Diffuse Ray']
    v = n('VectorRotate', {0: n('TexCoord'), 'Angle': -az}, rotation_type='Z_AXIS'); sp = t.nodes.new('ShaderNodeSeparateXYZ'); t.links.new(v, sp.inputs[0]); x, y, z = sp.outputs; side = m('ARCTAN2', m('MULTIPLY', y, -1.), x); up = m('MULTIPLY', m('ARCSINE', z), 180 / PI)
    u = m('MULTIPLY_ADD', side, SKY[1] / 2 / PI, SKY[0]); h = m('MAXIMUM', m('MULTIPLY', up, SKY[2]), 0.); q = m('SQRT', m('DIVIDE', m('ADD', h, 8.), 98.)); im = n('TexImage', {0: n('CombineXYZ', {0: u, 1: q})}); t.nodes[-1].image = R.image('sky_afternoon')
    low = n('Mix', {0: n('MapRange', {0: h, 1: 0., 2: 12.}), 6: (*geo.lin(HORIZON), 1), 7: n('HueSaturation', {'Saturation': 1.25, 'Value': 1.05, 'Color': im})}, 2, data_type='RGBA'); blue = n('Mix', {0: n('MapRange', {0: up, 1: 0., 2: 30.}), 6: (.62, .74, .80, 1), 7: (.20, .44, .80, 1)}, 2, data_type='RGBA'); see = n('Mix', {0: cam, 6: blue, 7: low}, 2, data_type='RGBA')   # water and windows mirror a plain blue sky
    t.links.new(n('Mix', {0: dif, 6: see, 7: (*AIR, 1)}, 2, data_type='RGBA'), bg.inputs[0]); t.links.new(n('Mix', {0: dif, 2: n('Mix', {0: cam, 2: 1.1, 3: GLOW}), 3: AMBIENT}), bg.inputs[1])
def haze(near=4600, deep=10500):
    """Evening air: things far off turn blue, then fade into the light at the horizon."""
    for mat in bpy.data.materials:
        if mat.name == 'sky' or not mat.node_tree: continue
        t = mat.node_tree; o = next((q for q in t.nodes if q.type == 'OUTPUT_MATERIAL'), None)
        if not o or not o.inputs[0].links: continue
        n, m = nodes(t); src = o.inputs[0].links[0].from_socket; f = m('SUBTRACT', 1., m('EXPONENT', m('DIVIDE', m('MAXIMUM', m('SUBTRACT', n('CameraData', out=2), near), 0.), -deep))); c = n('Mix', {0: n('MapRange', {0: f, 1: .35, 2: .97}), 6: (*geo.lin('#86b6d6'), 1), 7: (*geo.lin(HORIZON), 1)}, 2, data_type='RGBA')
        em = t.nodes.new('ShaderNodeEmission'); em.name = 'Air'; t.links.new(c, em.inputs[0]); em.inputs[1].default_value = GLOW; t.links.new(n('MixShader', {0: f, 1: src, 2: em.outputs[0]}), o.inputs[0])
def rich(name, value, sat):
    t = bpy.data.materials[name].node_tree; i = t.nodes['Principled BSDF'].inputs['Base Color']; n, _ = nodes(t); t.links.new(n('HueSaturation', {'Saturation': sat, 'Value': value, 'Color': i.links[0].from_socket}), i)
def water(ob, eye, to, path):
    """Turquoise by the shore, small waves, and the low sun's path, from a light of its own that shines on nothing else."""
    mat = bpy.data.materials['sea'].copy(); mat.name = 'water'; t = mat.node_tree; b = t.nodes['Principled BSDF']; n, m = nodes(t); far = n('MapRange', {0: n('CameraData', out=2), 1: 2500., 2: 14000.}); pos = n('NewGeometry')
    t.links.new(n('HueSaturation', {'Saturation': 1.3, 'Value': 1.6, 'Color': n('VertexColor', layer_name='Col')}), b.inputs['Base Color']); t.links.new(n('MapRange', {0: far, 3: .09, 4: .17}), b.inputs['Roughness']);  o = t.nodes['Material Output']; t.links.new(n('MixShader', {0: n('MapRange', {0: n('CameraData', out=2), 1: 6000., 2: 30000.}, interpolation_type='SMOOTHSTEP'), 1: b.outputs[0], 2: n('BsdfDiffuse', {0: (.10, .26, .34, 1)})}), o.inputs[0])
    a, c = (n('TexNoise', {'Vector': n('Mapping', {0: pos, 2: (0, 0, r), 3: k}), 'Scale': s, 'Detail': 4.}) for r, k, s in ((.5, (1, 2.6, 1), .010), (.2, (1, 2.2, 1), .034))); t.links.new(n('Bump', {'Height': c, 'Strength': .5, 'Distance': 9., 'Normal': n('Bump', {'Height': a, 'Strength': .55, 'Distance': 26.})}), b.inputs['Normal'])
    for i in range(len(ob.data.materials)): ob.data.materials[i] = mat
    az = math.atan2(to[0] - eye[0], eye[2] - to[2]) + math.radians(path); e = math.radians(5); l = bpy.data.lights.new('path', 'SUN'); l.color = (1, .66, .34); l.energy = 4; l.angle = math.radians(2); o = bpy.data.objects.new('path', l); bpy.context.scene.collection.objects.link(o); o.rotation_euler = R.B((math.sin(az) * math.cos(e), math.sin(e), -math.cos(az) * math.cos(e))).to_track_quat('Z', 'Y').to_euler(); q = bpy.data.collections.new('water'); q.objects.link(ob); o.light_linking.receiver_collection = q; o.data.use_shadow = False


def hull(p):
    """Outline round points, clockwise on the page."""
    p = sorted(set(p)); out = []
    for q in (p, p[::-1]):
        s = []
        for c in q:
            while len(s) > 1 and (s[-1][0] - s[-2][0]) * (c[1] - s[-2][1]) - (s[-1][1] - s[-2][1]) * (c[0] - s[-2][0]) <= 0: s.pop()
            s.append(c)
        out += s[:-1]
    return out


def light(time_, exposure):
    mod = type(sys)('sky_mod'); mod.MATS, mod.AMBIENT, mod.AIR, mod.SUN, mod.SKYART = town.look(time_); R.MATS.update(mod.MATS); R.SUN.update(color=SUN['color'], strength=SUN['strength']); R.L.update(sun=SUN['dir'], windows=[], open=True); R.materials(); R.dome(mod); return mod
def cycles(exposure):
    R.cycles(SPP); sc = bpy.context.scene; c = sc.cycles; c.adaptive_threshold = .03; c.transparent_max_bounces = 12; c.sample_clamp_direct = 20; c.use_light_tree = True; sc.view_settings.view_transform = 'AgX'; sc.view_settings.look = 'AgX - Punchy'; sc.view_settings.exposure = exposure; sc.render.image_settings.file_format = 'PNG'; sc.render.use_persistent_data = True


def picture():
    t0 = time.time(); bpy.ops.wm.read_factory_settings(use_empty=True); mod = light('afternoon', .42); town.TIMES['afternoon']['lit'] = .9; H.leaves = town.leaves = leaves; ball = H.ball
    H.ball = town.ball = lambda m, x, y, z, r, t, sz=1., n=8, rings=5, bump=0., lo=.62, **k: ball(m, x, y, z, r * (.97 if m == 'leafage' else 1), t, sz, n * 2, rings * 2, bump, lo, **k)
    town.COTTAGES = town.COTTAGES[:3]; town.farhouse_ = town.farhouse; town.farhouse = lambda x, z, *q: None if z > 400 else town.farhouse_(x, z, *q); town.TREES = [t for t in town.TREES if t[1] < 480]; oak = town.oak; town.oak = lambda x, z, *q: None if q[-1] == 0 and z > 420 else oak(x, z, *q); town.downs = lambda rng: None; eye, to, (left, right, mid), path = CAMERA[KIND]; town.town(R.L); [grove(i) for i in range(4)]; trees = country(eye, to); park(); [town.bench(*q) for q in BENCH]; [town.yacht(*q) for q in YACHTS]; big_ = 90000; geo.add('water', 'sea', geo.Geo([(-big_, town.SEA - 4, big_), (big_, town.SEA - 4, big_), (big_, town.SEA - 4, -big_), (-big_, town.SEA - 4, -big_)], [(0, 1, 2, 3)]), '#17566e', .01); geo.COLLECT[:] = [('water', *c[1:]) if c[:2] == ('land', 'sea') else c for c in geo.COLLECT]; town.lamps_ = town.lamps(R.L, 'dusk'); mod.lamps = lambda L: [{**l, 'radiance': l['radiance'] * .5} for l in town.lamps_]; W, Ht, big, small = SIZES[KIND];
    objs = geo.to_objects({n: v[1] for n, v in R.MATS.items()}); objs['sky'].hide_render = True
    plant([objs.pop(f'grove{i}') for i in range(4)], trees); print(len(trees), 'trees far off'); R.lighting(mod); heaven(eye, to); water(objs['water'], eye, to, path); rich('grass', .72, 1.12); rich('leafage', .85, 1.12); haze(); cycles(EXPOSURE); sc = bpy.context.scene; o = R.camera(eye, to, 30); o.data.clip_end = 200000; o.data.clip_start = 20; sc.render.resolution_x, sc.render.resolution_y = W, Ht; bpy.context.view_layer.update(); at_ = lambda p: (lambda v: (v.x * 100, (1 - v.y) * 100))(world_to_camera_view(sc, o, R.B(p))); spots = []
    def edge(ring):   # round every hoop and over its balloon, drawn on the page
        out = [at_(Vector((x, 0, z))) for x, z in FEET[RINGS.index(ring)]]
        for i in range(ring[-1]):
            p = on(ring, (i + .5) / ring[-1]); x, y = at_(p); r = (y - at_(p + Vector((0, HOOP, 0)))[1]) * 1.22; top = at_(p + Vector((0, HOOP * 2.12, 0)))[1]; out += [(x + math.cos(q) * r * Ht / W, y - math.sin(q) * r) for q in np.arange(12) * PI / 6] + [(x + q * r * .35 * Ht / W, top) for q in (-1, 1)]
        return out
    for _ in range(4):
        x, y = zip(*[q for ring in RINGS for q in edge(ring)]); c = o.data; f = (max(x) - min(x)) / (right - left); c.angle = 2 * math.atan(math.tan(c.angle / 2) * f); bpy.context.view_layer.update(); x, y = zip(*[q for ring in RINGS for q in edge(ring)]); u = max(W, Ht) if c.sensor_fit == 'AUTO' else Ht
        c.shift_x += ((min(x) + max(x)) / 2 - (left + right) / 2) / 100 * W / u; c.shift_y -= ((min(y) + max(y)) / 2 - mid) / 100 * Ht / u; bpy.context.view_layer.update()
    print(f'lens {math.degrees(o.data.angle):.1f} degrees, shift {o.data.shift_x:.3f} {o.data.shift_y:.3f}')
    for ring in RINGS:
        h = hull(edge(ring)); keep = [h[0]]
        for c in h[1:]:
            if math.dist(c, keep[-1]) > 2.4 and math.dist(c, keep[0]) > 1.6: keep.append(c)
        xs, ys = zip(*keep); spots.append(([[round(x, 1), round(y, 1)] for x, y in keep], [round(float(np.mean([x for x, y in keep if y > max(ys) - 6])), 1), round(max(ys) + .6, 1)])); print(f'  {ring[0]}: x {min(xs):.1f}-{max(xs):.1f} y {min(ys):.1f}-{max(ys):.1f}')
    print(f'  {KIND}: {{ w: {W}, h: {Ht}, spots: [\n' + ',\n'.join(f'    {{ area: {json.dumps(q)}, label: {json.dumps(l)} }}' for q, l in spots) + '] },'); print(f'built in {time.time() - t0:.0f} s')
    tmp = f'{OUT}/sky_{KIND}'; k = 1 if FINAL else PX / W; name = f'{ROOT}/public/map/sky' + ('_tall' if KIND == 'tall' else '')
    for lit in (True, False):
        t = time.time(); q = k if lit else min(k, .5)
        if not lit:   # the lamps out, cool light
            for l in bpy.data.objects:
                if l.type == 'LIGHT': l.hide_render = l.name != 'sun'
            bpy.data.lights['sun'].energy *= .10; bpy.data.lights['sun'].color = (.7, .8, 1); w = bpy.context.scene.world.node_tree.nodes['Background'].inputs; [bpy.context.scene.world.node_tree.links.remove(q.links[0]) for q in w[:2] if q.links]; w[0].default_value = (.42, .56, 1, 1); w[1].default_value = .30
            for m in bpy.data.materials:
                if m.node_tree and 'Air' in m.node_tree.nodes: q_ = m.node_tree.nodes['Air'].inputs; m.node_tree.links.remove(q_[0].links[0]); q_[0].default_value = (.30, .42, .8, 1); q_[1].default_value = .10
            for n in ('lit', 'bulb'): bpy.data.materials[n].node_tree.nodes['Principled BSDF'].inputs['Emission Strength'].default_value = .05
        sc.render.resolution_x, sc.render.resolution_y = round(W * q), round(Ht * q); sc.cycles.samples = SPP if lit else max(16, SPP // 3); sc.render.filepath = f'{tmp}{"" if lit else "_off"}_raw.png'; bpy.ops.render.render(write_still=True); print(f'{"lit" if lit else "off"}: {time.time() - t:.0f} s')
    json.dump(dict(lit=tmp + '_raw.png', off=tmp + '_off_raw.png', areas=[q for q, _ in spots], look=tmp, web=name + '.webp' if FINAL else '', web_off=name + '_off.webp' if FINAL else '', kb=[big, small], blur=.8, vignette=.12, glow=.5), open(tmp + '.json', 'w'))
    subprocess.run(['python3', f'{HERE}/dollhouse.py', 'pack', tmp + '.json'], check=True, env={k: v for k, v in os.environ.items() if not k.startswith('PYTHON')})


def cutout(made):
    """Hoops with an aircraft flying out of each, cut out. `made`: the picture it becomes, colour of the hoop, the aircraft, its length, where it is, where its nose points, how far it leans, how wide the picture gets, the hoop's turn."""
    for web, colour, name, long, pos, way, lean, wide, turn in made:
        bpy.ops.wm.read_factory_settings(use_empty=True); geo.COLLECT.clear(); mod = light('afternoon', .42); mod.lamps = lambda L: []; W, Ht = SIZES['toy'][:2]; sc = bpy.context.scene
        with spot(0, 0, 'hoops'), at(0, 0, 0, rz=turn): hoop(100 / K, colour, 1, False)
        geo.to_objects({n: v[1] for n, v in R.MATS.items()}); toy(name, long, pos, way, lean); R.lighting(mod); cycles(.42); sc.render.film_transparent = True; sc.render.image_settings.color_mode = 'RGBA'; R.camera((-40, 210, 900), (6, 44, 0), 34); k = PX / W
        sc.render.resolution_x, sc.render.resolution_y = round(W * k), round(Ht * k); sc.render.filepath = f'{OUT}/{web}_raw.png'; bpy.ops.render.render(write_still=True); f = f'{ROOT}/public/map/{web}.webp' if FINAL else f'{OUT}/{web}.webp'
        subprocess.run(['python3', '-c', 'import sys; from PIL import Image, ImageEnhance as E; i = Image.open(sys.argv[1]); b = i.getchannel("A").point(lambda v: 255 if v > 6 else 0).getbbox(); i = i.crop(b); w = int(sys.argv[3]); i = i.resize((w, round(w * i.height / i.width)), Image.LANCZOS); i = E.Contrast(E.Color(i).enhance(1.35)).enhance(1.08); i.save(sys.argv[2], quality=88, method=6); print(sys.argv[2], i.size)', f'{OUT}/{web}_raw.png', f, str(wide)], check=True, env={k: v for k, v in os.environ.items() if not k.startswith('PYTHON')})
TITLE = [('toy_4', '#d8101f', 'puddle', 175, (26, -6, 30), (.80, .16, .62), .3, 400, -.95)]
# the three races, all seen as on the title but heading to the left, the way the late sun comes from. The hoops have the colours of the signs, --kind in the styles
CRAFT = [('sky_plane', '#0a5fe0', 'puddle', 215, (-26, 2, 46), (-.80, .12, .62), -.28, 760, .95), ('sky_paper', '#ffae00', 'dart', 215, (-24, 4, 46), (-.82, .16, .58), -.45, 760, .95), ('sky_copter', '#e8206f', 'bumble', 205, (-22, 2, 46), (-.80, -.06, .62), -.16, 760, .95)]


cutout(TITLE) if KIND == 'toy' else cutout(CRAFT) if KIND == 'craft' else picture()
