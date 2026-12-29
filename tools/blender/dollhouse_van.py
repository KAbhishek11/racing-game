"""The ice cream van at the kerb with its roof and one side taken off: counter, freezer and cab lie open. Inside are the three finished game rooms, each showing its own part of the van; the outside is van_outside.py, cut along one slanting plane.
  python3 tools/blender/dollhouse.py art counter,freezer,cab      once, and again when a race has changed
  OUT=/tmp/claude-502/me/places/van tools/blend.sh tools/blender/dollhouse_van.py [wide,tall] [try width|final] [samples]
  ... dollhouse_van.py toy [width] [samples]      the whole van on a plot of its own, $OUT/van_toy.png, in the light and from the side of the three houses in houses.py: cropped and 400 wide it is public/map/toy_3.webp
Metres, as in van_outside.py: nose at +x, hatch side at -y, ground at 0. The rooms' own x, y, z are -y, z, -x here."""
import json, math, os, sys
import bpy, numpy as np
from mathutils import Vector
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import dollhouse as K
from van_outside import Outside
H = K.H; box, cyl, plate, beam, at = H.box, H.cyl, H.plate, H.beam, H.at
pi, cos, sin = math.pi, math.cos, math.sin
arg = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []; KINDS = (arg[0] if arg else 'wide').split(','); PX = arg[1] if len(arg) > 1 else '640'; SPP = int(arg[2]) if len(arg) > 2 else 24
UP = 1.45   # height of the worktops over the ground
out = lambda x, y, z: (-z / 100, -x / 100, y / 100 + UP)   # from the game's room to here
# The cut: what lies above this plane is taken away. Wide: low at the hatch side, up to the roof at the far one. Tall, seen from behind: low at the back doors, up to the windscreen.
CUT = {'wide': lambda x, y: 1.97 + .39 * y, 'tall': lambda x, y: 1.98 + .22 * x}
VIEW = {'wide': dict(aim=(.18, .0, 1.16), turn=-13, el=35, width=7.9, lens=50), 'tall': dict(aim=(.1, .1, 1.0), turn=-85, el=51, width=3.95, lens=50)}
# Outlines of the three places in the game's units, clockwise in the picture from top left, then where the name stands
AREAS = {'wide': [([(50, 20, 200), (50, 12, -118), (115, -4, -118), (115, -4, 200)], (118, -20, 40)), ([(-114, 70, 158), (-114, 70, -16), (-114, 34, -23), (-24, 2, -23), (-24, 2, 158)], (-24, -8, 70)), ([(-112, 72, -122), (-112, 72, -206), (-70, 34, -240), (100, 2, -240), (114, 6, -224), (114, 2, -122)], (112, -6, -176))],
         'tall': [([(50, 14, -118), (114, 14, -118), (114, 0, 200), (50, 0, 200)], (82, 0, 196)), ([(-114, 6, -22), (-24, 3, -22), (-24, 3, 158), (-114, 3, 158)], (-70, 3, 154)), ([(-96, 84, -222), (96, 84, -222), (112, 12, -128), (-112, 12, -128)], (0, 8, -134))]}


# ---------------------------------------------------------------- the inside
def seam(race, page, name, T):
    """The part of the van that this race shows. The van stands in all three, so every bit of it comes from exactly one."""
    if name == 'sky': return T[:0]
    b, root = K.islands(T[..., :3].reshape(-1, 3), np.arange(len(T) * 3).reshape(-1, 3)); m = (b[:, ::2] + b[:, 1::2]) / 2; size = (b[:, 1::2] - b[:, ::2]).max(1)
    ok = (np.abs(m[:, 0]) < 119) & (m[:, 2] < 206) & (m[:, 2] > -258) & (m[:, 1] > -93) & (m[:, 1] < 128) & (size < 480) & ~((page != 'track') & (m[:, 0] > 106) & (m[:, 1] > 26)) & ~((page != 'track') & (m[:, 1] > 96))
    small = size < 64; here = {'counter': (m[:, 0] > 8) & (m[:, 2] > -121), 'freezer': (m[:, 0] <= 8) & (m[:, 2] > -121), 'cab': m[:, 2] <= -121}[race]; S, B = T[ok & small & here], T[ok & ~small]
    for a, s, v in {'counter': ((0, -1, 8), (2, -1, -121)), 'freezer': ((0, 1, 8), (2, -1, -121)), 'cab': ((2, 1, -121),)}[race]:
        if len(B): B = K.clip(B, a, s, v)
    return np.concatenate([S, B]) if len(B) else S

def slice_(T, kind):
    """Shell of the room below the cut."""
    P = T[..., :3]; d = P[..., 1] / 100 + UP - CUT[kind](-P[..., 2] / 100, -P[..., 0] / 100); Q = np.concatenate([T, d[..., None]], -1); return K.clip(Q, Q.shape[-1] - 1, 1, 0.)[..., :-1]

def material(race, page, name, meta):
    if name == 'glass': H.KINDS['glass van'] = H.KINDS['glass']; return H.material('glass van')
    m = K._material(race, page, name, meta, 1., 0., (1, 1, 1)); p = m.node_tree.nodes['Principled BSDF']
    if name in ('globe', 'bulb', 'lit'): L = m.node_tree.links; c = next(n for n in m.node_tree.nodes if n.type == 'VERTEX_COLOR'); L.new(c.outputs[0], p.inputs['Emission Color']); p.inputs['Emission Strength'].default_value = 3.; K.ROOMMATS.append(dict(m=m, bake=None, own=3., off=.03, p=p))
    return m

def inside(kind):
    for race in ('counter', 'freezer', 'cab'):
        meta = {**json.load(open(f'{K.ROOT}/public/rooms/{race}.json')), 'pages': {}}; count = 0
        for (page, name), T in K._read(race).items():
            T = seam(race, page, name, T)
            if page == 'room' and len(T): T = slice_(T, kind)
            if not len(T): continue
            n = len(T); g = lambda a, o=0.: np.stack([-a[..., 2], -a[..., 0], a[..., 1] + o], -1).reshape(-1, 3); P = g(T[..., :3] / 100, UP); N = g(T[..., 3:6]); N /= np.maximum(np.linalg.norm(N, axis=1), 1e-9)[:, None]
            me = bpy.data.meshes.new(f'{race}/{page}/{name}'); me.vertices.add(n * 3); me.vertices.foreach_set('co', P.astype(np.float32).ravel()); me.loops.add(n * 3); me.loops.foreach_set('vertex_index', np.arange(n * 3, dtype=np.int32)); me.polygons.add(n); me.polygons.foreach_set('loop_start', np.arange(0, n * 3, 3, dtype=np.int32)); me.update()
            me.uv_layers.new(name='UVMap').data.foreach_set('uv', T[..., 6:8].astype(np.float32).ravel()); col = np.ones((n * 3, 4), np.float32); col[:, :3] = T[..., 10:13].reshape(-1, 3); me.color_attributes.new('Col', 'FLOAT_COLOR', 'CORNER').data.foreach_set('color', col.ravel()); me.polygons.foreach_set('use_smooth', np.ones(n, bool)); me.normals_split_custom_set(N.tolist())
            me.materials.append(material(race, page, name, meta)); K.STATE['rooms'].objects.link(bpy.data.objects.new(me.name, me)); count += n
        print(race, count, 'triangles')
    # warm panels over the counter and the bench, a bulb in the cab, the cold light down in the freezer
    K.lamp(-.45, -.62, 2.75, 62, down=(2.9, .5)); K.lamp(-.4, .35, 2.95, 30, down=(2.6, .7)); K.lamp(1.75, -.1, 2.7, 46, down=(.8, 1.4)); K.lamp(1.5, .1, 2.35, 16, .06)
    for z in (55, 88, 121): x, y, h = out(-70, -9, z); K.lamp(x, y, h, 26., .05, (.24, .60, 1.))


# ---------------------------------------------------------------- the outside
def trim(kind, had):
    """Cuts all that was put down since `had` along the plane."""
    for key, g in H.G.items():
        if key in had or key[0] in ('glass', 'v_steel'): continue
        V = np.vstack(g[0]); d = V[:, 2] - CUT[kind](V[:, 0], V[:, 1]); new = []; F = []; n = len(V)
        for f in g[1]:
            s = [d[i] <= 0 for i in f]
            if all(s): F.append(f); continue
            if not any(s): continue
            q = []
            for i, j in zip(f, (*f[1:], f[0])):
                if d[i] <= 0: q.append(i)
                if (d[i] <= 0) != (d[j] <= 0): new.append(V[i] + (V[j] - V[i]) * d[i] / (d[i] - d[j])); q.append(n + len(new) - 1)
            F.append(tuple(q))
        g[0] = [V, np.array(new).reshape(-1, 3)] ; g[1] = F; g[2] = n + len(new)

def van(kind):
    v = Outside(H); v.palette(); H.mat('v_steel', '#d9dcdf', .6, .04, metal=.4); had = set(H.G); v._inside = v._roof = lambda: None; v.body(); [H.G.pop(k) for k in [k for k in H.G if k[0] == 'glass' and k not in had]]; trim(kind, had)
    # the cut edge: white all round, as wide as the wall is thick
    a, b = [], []
    for u in np.linspace(0, v.n, 260)[:-1]:
        u = u if u <= v.n - 1 else v.n - 1; z = 2.
        for _ in range(12): p = v.at_(u, min(z, 2.49)); z = CUT[kind](p[0], p[1])
        i = v.at_(u, min(z, 2.49), -.062); i[2] = min(CUT[kind](i[0], i[1]), 2.49); a.append(p + (0, 0, .004)); b.append(i + (0, 0, .004))
    n = len(a); H.put('v_edge', a + b, [(i, (i + 1) % n, n + (i + 1) % n, n + i) for i in range(n)], 0); H.put('v_edge', b + [p - (0, 0, .05) for p in b], [(i, (i + 1) % n, n + (i + 1) % n, n + i) for i in range(n)], 0)


def street(kind):
    """An evening street: the van on the tarmac, the pavement with its board before the hatch, gardens on the other side."""
    R = H.R; K.ground('lawn', y=(-60, 90), z=-.02); near, far = -1.62, 3.5
    H.put('road', [(-60, near, -.012), (60, near, -.012), (60, far, -.012), (-60, far, -.012)], [(0, 1, 2, 3)]); [box('line', -15 + i * 2.4, 1.9, -.011, 1.2, .1, .004, bev=0) for i in range(14)]
    for y, s in ((near, -1), (far, 1)):
        [box('kerb', -16 + i * .92, y + s * .08, -.1, .905, .17, .2, bev=.02) for i in range(36)]; [box('paving', -16 + i * .62 + (j % 2) * .31, y + s * (.47 + j * .605), -.05, .605, .59, .145, bev=.012) for i in range(54) for j in range(3)]
    K.lawn((-9, 9), (-9.5, near - 1.98), n=60000, h=.09); K.lawn((-14, 14), (far + 1.98, 13), n=110000, h=.09)
    # beyond the road: a fence with its gate, bushes, trees
    y = far + 2.2; [H.picket((a, y), (b, y), .72) for a, b in ((-11, -3.4), (-2.3, 11))]; H.path(-3.35, -2.35, y, 13, size=.5)
    pair = (('f_red', 'f_white'), ('f_yellow', 'f_orange'), ('f_pink', 'f_rose')); [H.bush(x, y + .5 + .2 * (i % 2), .34, .32, m='leaf' if i % 2 else 'leaf2', flowers=pair[i % 3], k=10) for i, x in enumerate((-9, -7.4, -5.6, -4.1, -1.5, .3, 2.1, 3.6, 5.2, 7.1, 8.8))]
    K.hedge(-14, -3.6, 12.6, 1.5, .8); K.hedge(-2.1, 14, 12.6, 1.5, .8); H.tree(-6.4, 10.2, 3.6, 1.15, 'leaf2'); H.tree(5.8, 10.4, 3.9, 1.25, 'leaf2'); K.woods(-22, 24, 19, 5.6, 16)


def before(kind, v):
    """What stands on the pavement."""
    if kind == 'wide':
        v.board(.35, -2.12, .095, .12); H.ball('red', 1.35, -2.0, .22, .13, n=18)
        with at(2.95, -2.35, .095, rz=.12): H.bicycle(0, 0, 0, 'cyan', .1)
    R = np.random.default_rng(9); near, far = -1.62, 3.5
    for _ in range(70):   # leaves the wind has left along the kerbs
        x, y = R.uniform(-6, 7), near + abs(R.normal(0, .22)) + .03 if R.random() < .45 else far - abs(R.normal(0, .3)) - .03 if R.random() < .7 else R.uniform(near, far); a, k = R.uniform(0, 6.3), R.uniform(.035, .06); c, s = cos(a) * k, sin(a) * k; H.put(('f_orange', 'leaf2', 'f_yellow', 'wood')[R.integers(4)], [(x + c, y + s, .002), (x - s * .6, y + c * .6, .012), (x - c, y - s, .004), (x + s * .6, y - c * .6, .012)], [(0, 1, 2, 3)])
    for x, y in ((-3.6, 2.4), (3.75, .7)): cyl('iron', (x, y, -.012), (x, y, -.004), .30, n=36); [box('steel', x + i * .09, y, -.004, .035, .40 - abs(i) * .07, .004, bev=0) for i in range(-2, 3)]
    for x, y in ((-3.1, near + .13), (3.4, far - .13)): box('iron', x, y, -.012, .5, .22, .006, bev=0); [box('steel', x - .2 + i * .08, y, -.006, .03, .2, .006, bev=0) for i in range(6)]
    K.shade(-13, -9.5, 7.5, 2.2) if kind == 'wide' else K.shade(-13.5, 6.5, 6.5, 1.8)


def camera(kind, aim, turn, el, width, lens):
    """Looks down on the van. turn: degrees to the left round it from straight before the hatch."""
    K.camera(kind, width=width, lens=lens, upright=False); o = bpy.context.scene.camera; W, Ht = K.SIZES[kind][:2]; far = width * lens / (36. * W / max(W, Ht)); a, e = math.radians(turn), math.radians(el)
    d = Vector((sin(a) * cos(e), -cos(a) * cos(e), sin(e))); o.location = Vector(aim) + d * far; o.rotation_euler = d.to_track_quat('Z', 'Y').to_euler(); o.data.shift_y = 0; o.data.dof.use_dof = True; o.data.dof.focus_distance = far - .3; o.data.dof.aperture_fstop = lens / 1000 / .045; bpy.context.view_layer.update()


def toy(px, spp):
    """The van open for business on a piece of street, for the button on the title page. Twice as large as beside the houses."""
    bpy.ops.wm.read_factory_settings(use_empty=True); H.G.clear(); H.KINDS.clear(); H.R = np.random.default_rng(4); H.palette(); H.mat('road', '#6d6a72', .9, .03, dirt=.12, grain=.4, scale=60); H.mat('line', '#f3ead4', .8, .05); H.plot(); v = Outside(H); v.palette()
    y0, y1 = -3.98, 1.75; box('road', 0, (y0 + y1) / 2, -.30, 12.34, y1 - y0, .33, bev=.02); [box('line', -4.9 + i * 2.45, 1.35, .031, 1.3, .13, .006, bev=0) for i in range(5)]; [box('kerb', -5.62 + i * 1.022, y1 + .1, -.1, 1.0, .2, .27, bev=.02) for i in range(12)]; [box('paving', -5.6 + i * .7467, y1 + .56, -.05, .72, .66, .18, bev=.012) for i in range(16)]
    H.lawn(lambda x, y: y > y1 + .95, 30000, .11); H.picket((-6., 4.72), (6., 4.72), .95); H.picket((6.02, 2.9), (6.02, 4.6), .95); H.tree(-4.7, 3.7, 4.7, 1.45, 'leaf2'); H.tree(4.6, 3.75, 3.6, 1.15, 'leaf2'); pair = (('f_red', 'f_white'), ('f_yellow', 'f_orange'), ('f_pink', 'f_rose')); [H.bush(-2.9 + i * 1.15, 4.0 + .15 * (i % 2), .42, .42, m='leaf' if i % 2 else 'leaf2', flowers=pair[i % 3], k=12) for i in range(6)]
    with at(.1, -1.22, .035, k=2.05): v.body(); v.lid(1, 1); v.cone(.4); v.wares(); v.string()
    with at(-4.3, -4.42, .06, rz=.22, k=1.65): v.board(0, 0, 0, 0)
    H.ball('red', 4.35, -4.4, .36, .28, n=20); [K.lamp(x, -1.6, 4.5, 170, .25) for x in (-1.6, .3)]; K.lamp(-.6, -4.3, 4.3, 60, .3); H.finish(); H.shoot(f'{K.OUT}/van_toy.png', px, spp)


def main():
    if KINDS == ['toy']: return toy(int(PX), SPP)
    final = PX == 'final'
    for k in KINDS:
        K.start(); H.mat('road', '#69666b', .9, .03, dirt=.14, grain=.45, scale=190); H.mat('v_edge', '#fbf6ea', .5, .0, dirt=.04); K.sky(strength=1.3); K.sun(towards=(-.80, -.56, .42) if k == 'wide' else (-.62, .70, .42), strength=11.); inside(k); van(k); street(k); before(k, Outside(H)); camera(k, **VIEW[k])
        K.spots = lambda k=k: [([K.project(out(*p)) for p in a], K.project(out(*l))) for a, l in AREAS[k]]
        K.shoot('van', k, look='AgX - Medium High Contrast', exposure=.45, px=0 if final else int(PX) if k == 'wide' else int(PX) // 2, spp=SPP, final=final, web=final)
main()
