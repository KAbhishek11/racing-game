"""The calico asleep in the pictures of src/ui/places: on the street and before each opened house. Only a small piece of every picture is drawn again, from the very scene it came from.
  OUT=<folder> tools/blend.sh tools/blender/cat_pictures.py <street|family|grandma|beach> <wide|tall|wide,tall> [samples=64] [frames, like 0 or 0,1,15 or all]   pieces of the picture without her and with her in every pose
  python3 tools/blender/cat_pictures.py pack <folder> [family_wide ...] [try]    puts her into public/map/<id>*.webp and makes the sheet public/map/cat_<id>*.webp and src/ui/places/naps.ts; try: only looks, in <folder>
The unfinished pictures it starts from are those the other scripts left in RAW (dollhouse.py: <id>_<kind>_raw.png, street.py: <kind>_lit.png); packed again without her they give the same files to the byte."""
import json, math, os, sys
import numpy as np
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.join(HERE, '../..'); RAW = os.environ.get('RAW', '/tmp/claude-502/me/places')

# at: the ground under the middle of her, in metres of that scene; size: her length; turn: degrees about z, 0 = facing the viewer; off: boxes in hundredths to draw again without her, where something had to go
NAPS = {
    'street_wide': dict(at=(-1.9, -14.9, .07), size=.8, turn=15, off=[(51.5, 56, 54.2, 60)]),
    'street_tall': dict(at=(-1.33, -2.33, .335), size=.68, turn=20, off=[(65, 53, 69, 57)]),
    'family_wide': dict(at=(-.25, -.68, .06), size=.54, turn=12),
    'family_tall': dict(at=(-.24, -2.2, .06), size=.56, turn=12),
    'grandma_wide': dict(at=(1.6, -4.42, .52), size=.52, turn=6, off=[(84, 77, 89, 86)]),
    'grandma_tall': dict(at=(.34, -10.42, .52), size=.52, turn=8, off=[(55, 60.5, 67, 69)]),
    'beach_wide': dict(at=(2.4, -.82, .46), size=.52, turn=8),
    'beach_tall': dict(at=(2.4, -.82, .55), size=.56, turn=8),
}
# What the frames show. The first is the one in the picture itself. src/ui/places/cat.ts knows them by their numbers.
# The numbers are those of calico.cat(): moments of her clips and how far her head and eyelids are up.
POSES = [{}, {'breathe': 1}, *({'tail': t} for t in (.1, .2, .4, .3, .75)), *({'ear': t} for t in (.14, .31)), *({'wake': l, 'lids': o} for l, o in ((0, .25), (.3, .45), (.5, .6), (.68, .72), (.84, .8), (1, .8))), {'wake': 1, 'lids': .8, 'breathe': 1}, {'wake': 1, 'lids': .4}, {'wake': 1, 'lids': 0}]
PARTS = {'tail': range(2, 7), 'ear': range(7, 9), 'wake': range(9, 18), 'breath': (1,)}


# ================================================================ the second step, outside Blender
def pack(src, names, trial):
    import cv2, re, shutil, subprocess, types
    from PIL import Image
    def half(name):  # the part of a script that needs no Blender
        m = types.ModuleType(name); m.__file__ = os.path.join(HERE, name + '.py'); argv, sys.argv = sys.argv, ['']; code = open(m.__file__).read(); exec(compile(code[:code.index('\nimport bpy')].replace("if __name__ == '__main__'", 'if 0'), m.__file__, 'exec'), m.__dict__); sys.argv = argv; return m
    doll, road = half('dollhouse'), half('street'); out = src if trial else os.path.join(ROOT, 'public/map'); os.makedirs(f'{src}/new', exist_ok=True); done = {}
    pic = lambda f: np.asarray(Image.open(f).convert('RGB')).astype(np.float32)
    def soft(a, b, lo=2.2, hi=6., grow=5):
        """1 where two pictures differ, running out softly."""
        d = cv2.GaussianBlur(np.abs(a - b).max(-1), (0, 0), 1.6); m = (d > lo).astype(np.uint8); m = cv2.morphologyEx(m, cv2.MORPH_OPEN, np.ones((3, 3), np.uint8)); m = cv2.dilate(m, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (2 * grow + 1,) * 2)).astype(np.float32); m = cv2.GaussianBlur(m, (0, 0), grow * .45); m[[0, -1]] = m[:, [0, -1]] = 0; return np.clip(m, 0, 1)
    for name in names:
        id, kind = name.split('_'); info = json.load(open(f'{src}/{name}/info.json')); street = id == 'street'; raw = pic(f'{RAW}/street/{kind}_lit.png' if street else f'{RAW}/{id}/{name}_raw.png'); H, W = raw.shape[:2]
        j = None if street else json.load(open(f'{RAW}/{id}/{name}.json')); size = road.VIEWS[kind]['size'] if street else (W, H)
        for i, (x, y, w, h) in enumerate(info['off']):  # something had to go
            now = pic(f'{src}/{name}/off{i}.png'); old = raw[y:y + h, x:x + w].copy(); m = soft(now, old, 9)[..., None]; raw[y:y + h, x:x + w] = old * (1 - m) + now * m
        x, y, w, h = info['box']; bare = pic(f'{src}/{name}/none.png'); old = raw[y:y + h, x:x + w].copy(); F = {i: pic(f'{src}/{name}/{i:02d}.png') for i in range(len(POSES)) if os.path.exists(f'{src}/{name}/{i:02d}.png')}
        def whole(i):  # the finished picture with her in one pose, as floats 0..255 without grain
            m = soft(F[i], bare)[..., None]; a = raw.copy(); a[y:y + h, x:x + w] = old * (1 - m) + F[i] * m
            if i == 0: Image.fromarray(a.astype(np.uint8)).save(f'{src}/new/{name}.png')
            return road.crisp(cv2.resize(a, size, interpolation=cv2.INTER_AREA)) if street else doll.finish(Image.fromarray((a + .5).astype(np.uint8)), j) * 255
        k = size[0] / W; bx, by, bw, bh = int(x * k) - 1, int(y * k) - 1, math.ceil(w * k) + 2, math.ceil(h * k) + 2; cut = lambda a: a[by:by + bh, bx:bx + bw]; L = {i: np.clip(cut(whole(i)), 0, 255) for i in F}
        # each kind of movement changes only its own spot; there every one of its frames is complete, everywhere else the picture itself shows
        A = {}
        for part in PARTS.values():
            got = [i for i in part if i in L]
            if got: m = np.max([soft(L[i], L[0], 1.6 if i == 1 else 3., grow=max(3, round(4 * size[0] / 2560))) for i in got], 0); A.update({i: m for i in got})
        if A:
            m = np.max(list(A.values()), 0); ys, xs = np.nonzero(m > .004); x0, x1, y0, y1 = max(0, xs.min() - 2), min(bw, xs.max() + 3), max(0, ys.min() - 2), min(bh, ys.max() + 3); cw, ch = x1 - x0, y1 - y0; n = len(POSES) - 1; cols = 6; sheet = np.zeros((ch * math.ceil(n / cols), cw * cols, 4), np.float32)
            for i, m in A.items(): r, c = divmod(i - 1, cols); sheet[r * ch:(r + 1) * ch, c * cw:(c + 1) * cw] = np.dstack([L[i], m * 255])[y0:y1, x0:x1]
            f = f'{out}/cat_{id}{"_tall" if kind == "tall" else ""}.webp'; im = Image.fromarray((sheet + .5).clip(0, 255).astype(np.uint8), 'RGBA')
            for q in (90, 86, 82, 78, 74, 70, 65, 60, 50):
                im.save(f, quality=q, alpha_quality=80, method=6)
                if os.path.getsize(f) < 58000: break
            done[name] = [round(v, 4) for v in ((bx + x0) / size[0] * 100, (by + y0) / size[1] * 100, cw / size[0] * 100, ch / size[1] * 100)]; print(os.path.basename(f), im.size, 'cell', cw, ch, 'quality', q, os.path.getsize(f) // 1000, 'KB', done[name])
        # the picture itself
        if street: continue
        n = id + ('_tall' if kind == 'tall' else ''); j.update(lit=f'{src}/new/{name}.png', look=f'{src}/new/{name}', web=f'{out}/{n}.webp', web_off=f'{out}/{n}_off.webp'); json.dump(j, open(f'{src}/new/{name}.json', 'w')); doll.pack(f'{src}/new/{name}.json')
    if any(n.startswith('street') for n in names):
        T = f'{src}/new/street'; shutil.rmtree(T, ignore_errors=True); os.makedirs(f'{T}/public/map'); os.makedirs(f'{T}/src/ui/places')
        for v in ('wide', 'tall'): new = f'{src}/new/street_{v}.png'; [shutil.copy(a, f'{T}/{b}') for a, b in ((new if f'street_{v}' in names else f'{RAW}/street/{v}_lit.png', f'{v}_lit.png'), (f'{RAW}/street/{v}_off.png', f'{v}_off.png'), (f'{RAW}/street/{v}.npz', f'{v}.npz'))]
        road.ROOT = T; road.pack(T); [shutil.copy(f'{T}/public/map/{f}', out) for v in ('wide', 'tall') if f'street_{v}' in names for f in (f'street{"_tall" if v == "tall" else ""}.webp', f'street{"_tall" if v == "tall" else ""}_off.webp')]
        if open(f'{T}/src/ui/places/street.ts').read() != open(f'{ROOT}/src/ui/places/street.ts').read(): print('!! the outlines of the street have changed')
    f = f'{ROOT}/src/ui/places/naps.ts'; old = json.loads(re.search(r'= (\{.*\});', open(f).read(), re.S)[1].replace("'", '"')) if os.path.exists(f) else {}; old.update(done)
    if done and not trial: open(f, 'w').write("/** Where the moving pieces of the sleeping cat lie, in hundredths of each picture: left, top, width, height. Written by tools/blender/cat_pictures.py together with public/map/cat_*.webp. */\nexport const NAPS: Record<string, number[]> = {" + ', '.join(f"'{k}': {json.dumps(old[k])}".replace("'", '"') for k in NAPS if k in old) + '};\n')


if sys.argv[1:2] == ['pack']: a = [q for q in sys.argv[3:] if q != 'try']; pack(sys.argv[2], a or [n for n in NAPS if os.path.exists(f'{sys.argv[2]}/{n}/info.json')], 'try' in sys.argv); sys.exit()

# ================================================================ in Blender
import bpy, runpy, time
from mathutils import Matrix, Vector
from bpy_extras.object_utils import world_to_camera_view
sys.path.insert(0, HERE); sys.dont_write_bytecode = True; arg = sys.argv[sys.argv.index('--') + 1:]; OUT = os.environ.get('TMPDIR', '/tmp'); SPP = int(arg[2]) if len(arg) > 2 else 64; WHICH = arg[3] if len(arg) > 3 else 'all'; HAIRS = 60000; DEEP = float(os.environ.get('DEEP', 4))

import cat as calico

real = calico.hair
def deeper(o, *a, **k):
    """So small, a true breath would not show: here it goes further than the model's own."""
    b = o.data.shape_keys.key_blocks['breathe']; b.slider_max = 4; b.value *= DEEP; return real(o, *a, **k)
calico.hair = deeper

def put(nap, pose):
    """Her, in one pose; the one before goes. Awake she turns to the camera."""
    for o in [o for o in bpy.data.objects if o.get('nap')]: bpy.data.objects.remove(o)
    had = set(bpy.data.objects); c = Matrix.Rotation(-math.radians(nap['turn']), 3, 'Z') @ (bpy.context.scene.camera.matrix_world.translation - Vector(nap['at'])); up = math.degrees(math.atan2(c.z, math.hypot(c.x, c.y)))
    if pose.get('wake'): pose = {**pose, 'look': (pose['wake'] * max(-28, min(28, math.degrees(math.atan2(c.x, -c.y)))), -pose['wake'] * max(0, min(32, up * .9 - 4)))}
    e = calico.cat(pose=pose, hairs=HAIRS, scale=nap['size']); e.location = nap['at']; e.rotation_euler = (0, 0, math.radians(nap['turn']))
    for o in set(bpy.data.objects) - had: o['nap'] = 1

def shoot(name):
    """Draws her place without her, then with her in every pose."""
    sc = bpy.context.scene; nap = NAPS[name]; W, H = sc.render.resolution_x, sc.render.resolution_y; F = f'{OUT}/{name}'; os.makedirs(F, exist_ok=True); at = Vector(nap['at']); s = nap['size']; bpy.context.view_layer.update(); sc.cycles.samples = SPP; sc.cycles.adaptive_threshold = .01; sc.render.use_persistent_data = True
    def see(p): v = world_to_camera_view(sc, sc.camera, Vector(p)); return v.x * W, (1 - v.y) * H
    def draw(box, f): x, y, w, h = box; r = sc.render; r.use_border = r.use_crop_to_border = True; e = .01; r.border_min_x, r.border_max_x, r.border_min_y, r.border_max_y = (x + e) / W, (x + w + e) / W, (H - y - h + e) / H, (H - y + e) / H; r.filepath = f'{F}/{f}.png'; t = time.time(); bpy.ops.render.render(write_still=True); print(f'{name} {f}: {time.time() - t:.1f} s')
    # room for tail, raised head and the long evening shadow, which falls to the right and away from us
    P = [see(at + Vector((x * s, y * s, z * s))) for x in (-.85, 1.75) for y in (-.7, .8) for z in (-.12, .85)]; x0, x1, y0, y1 = (int(q) for q in (min(p[0] for p in P), max(p[0] for p in P), min(p[1] for p in P), max(p[1] for p in P))); box = (x0, y0, x1 - x0, y1 - y0); off = [[round(a * W / 100), round(b * H / 100), round((c - a) * W / 100), round((d - b) * H / 100)] for a, b, c, d in nap.get('off', ())]
    print(name, 'box', box, 'middle', [round(v * 100 / q, 1) for v, q in zip(see(at), (W, H))], 'her length', round(math.dist(see(at - Vector((s / 2, 0, 0))), see(at + Vector((s / 2, 0, 0))))), 'px of', W); json.dump(dict(box=box, off=off), open(f'{F}/info.json', 'w')); draw(box, 'none'); [draw(b, f'off{i}') for i, b in enumerate(off)]
    for i in range(len(POSES)) if WHICH == 'all' else [int(q) for q in WHICH.split(',')]: put(nap, POSES[i]); draw(box, f'{i:02d}')


if arg[0] == 'street':
    argv, sys.argv = sys.argv, ['']; import street as ST; sys.argv = argv
    for kind in arg[1].split(','):
        V = ST.VIEWS[kind]; bpy.ops.wm.read_factory_settings(use_empty=True); ST.build(V); ST.light(V, SPP); r = bpy.context.scene.render; r.resolution_x, r.resolution_y = {'wide': (2560, 1440), 'tall': (1440, 2560)}[kind]; shoot(f'street_{kind}')
else:
    import dollhouse as K
    def instead(id, kind='wide', px=0, spp=0, final=False, off=True, exposure=.42, look='AgX - Punchy', **_): K.build(); K.cycles(SPP, look, exposure); K.lights(True); shoot(f'{id}_{kind}')
    K.shoot = instead
    for kind in arg[1].split(','): sys.argv = ['', '--', kind, '640', '24']; runpy.run_path(f'{HERE}/dollhouse_{arg[0]}.py', run_name='__main__')
