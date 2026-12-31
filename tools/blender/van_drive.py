"""The ice cream van by itself, so that it can drive about in the street: cut out with its shadow, its wheels in the steps of a turn, and the corner of the street without it.
  OUT=<folder> tools/blend.sh tools/blender/van_drive.py <wide|tall> <bare,with,van,wheels> [scale] [samples]   the raw parts to <folder>
  python3 tools/blender/van_drive.py pack <folder> <old>    <old>: a folder with street*.webp as they were before. Puts the empty corner into them, and writes street_van_shut*.webp and street_van_wheels*.webp, all to public/map. Prints the numbers of VAN_DRIVE in src/ui/places/van_drive.ts"""
import json, math, os, sys, types
import numpy as np
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.join(HERE, '../..')
VAN_BOX = {'wide': (68.5, 44.5, 25, 23), 'tall': (46, 65, 54, 30)}; BASE = {'wide': (65, 40, 35, 32.5), 'tall': (40, 60, 60, 35)}   # as in van_street.py
FRONT = (76, 60, 20, 9)   # where the little tree stands before the van
LEFT = (2118, 912, 112, 29)   # and, in pixels, where the ground round it had a slice of the van
STEPS = 8   # a wheel has five spokes: after a fifth of a turn it looks the same again
smooth = lambda t: (lambda q: q * q * (3 - 2 * q))(np.clip(t, 0, 1))


def pack(src, raw):
    import cv2
    from PIL import Image
    st = types.ModuleType('street'); st.__file__ = os.path.join(HERE, 'street.py'); argv, sys.argv = sys.argv, ['']; code = open(st.__file__).read(); exec(compile(code[:code.index('\nimport bpy')], st.__file__, 'exec'), st.__dict__); sys.argv = argv
    pic = lambda f: np.asarray(Image.open(f)).astype(np.float32); part = lambda b: tuple(q / 100 for q in b); out = os.path.join(ROOT, 'public/map'); info = json.load(open(f'{src}/info.json'))
    def save(a, name, limit, q0=88):
        im = Image.fromarray(np.clip(a, 0, 255).astype(np.uint8))
        for q in range(q0, 30, -4):
            im.save(f'{out}/{name}.webp', quality=q, alpha_quality=88, method=6)
            if os.path.getsize(f'{out}/{name}.webp') < limit * 1000: break
        print(name, im.size, 'quality', q, os.path.getsize(f'{out}/{name}.webp') // 1000, 'KB')
    for view, V in st.VIEWS.items():
        W, H = V['size']; n = '' if view == 'wide' else '_tall'; mine = info[view]
        # the big picture: only where the van and its shadow were, so that all the rest stays as it is
        big = pic(f'{raw}/street{n}.webp')[..., :3]; b = pic(f'{src}/{view}_bare.png')[..., :3]; x, y = int(BASE[view][0] / 100 * W + .01), H - int((1 - BASE[view][1] / 100) * H + .01); h, w = b.shape[:2]; b = st.crisp(b, (x / W, y / H, w / W, h / H)); was = big[y:y + h, x:x + w]
        d = cv2.GaussianBlur(np.abs(b - was).max(-1), (0, 0), 2.5) > 9; bx = np.array(part(VAN_BOX[view])) * (W, H, W, H); inside = np.zeros((h, w), bool); inside[max(0, int(bx[1] - y)):int(bx[1] + bx[3] - y), max(0, int(bx[0] - x)):int(bx[0] + bx[2] - x)] = True
        m = cv2.morphologyEx((d & inside).astype(np.uint8), cv2.MORPH_OPEN, np.ones((5, 5))); k, lab, stat, _ = cv2.connectedComponentsWithStats(m); m = np.isin(lab, [i for i in range(1, k) if stat[i, 4] > 400]).astype(np.uint8); m = cv2.dilate(m, np.ones((19, 19))); m = cv2.GaussianBlur(m.astype(np.float32), (0, 0), 4)[..., None]; print(view, 'changed', f'{m.mean() * 100:.1f}% of the corner')
        new = big.copy(); new[y:y + h, x:x + w] = was * (1 - m) + b * m; save(new, f'street{n}', 540 if view == 'wide' else 420, 92)
        off = pic(f'{raw}/street{n}_off.webp')[..., :3]; dark = pic(f'{raw}/before{n}_off.webp')[..., :3]; oh, ow = off.shape[:2]; mm = np.zeros((H, W), np.float32); mm[y:y + h, x:x + w] = m[..., 0]; mm = cv2.resize(mm, (ow, oh), interpolation=cv2.INTER_AREA)[..., None]
        if view == 'wide': c = int(.846 * ow); dark[:, c:] = cv2.resize(new, (ow, oh), interpolation=cv2.INTER_AREA)[:, c:]   # another van stood there before
        save(off * (1 - mm) + dark * mm, f'street{n}_off', 66 if view == 'wide' else 44, 86)
        # the van with its shadow under it. The shadow is how much darker the ground is with the van there.
        at = part(VAN_BOX[view]); shut, bare = (pic(f'{src}/{view}_{q}.png')[..., :3] for q in ('with', 'without')); v = pic(f'{src}/{view}_van.png'); h, w = shut.shape[:2]; s = w / (W * at[2]); a = v[..., 3] / 255
        car = cv2.dilate((a > .02).astype(np.uint8), np.ones((3, 3))); good = 1 - cv2.dilate(car, np.ones((5, 5))).astype(np.float32); soft = lambda q, k: cv2.GaussianBlur(q * good, (0, 0), k * s) / np.maximum(cv2.GaussianBlur(good, (0, 0), k * s), 1e-4)   # the van's own colours stay out of it
        there, gone = (st.crisp(q, at, s).mean(-1) for q in (shut, bare))   # as they look in the end
        dim = np.clip(1 - np.where(good > 0, soft(there, 1.2) / np.maximum(soft(gone, 1.2), 1), soft(there, 3) / np.maximum(soft(gone, 3), 1)), 0, .9); dim = dim * smooth((dim - .05) / .07)
        k, lab, stat, _ = cv2.connectedComponentsWithStats(((dim > .02) | (car > 0)).astype(np.uint8)); dim = dim * (lab == lab[car > 0][0])   # only what touches it
        yy, xx = np.mgrid[0:h, 0:w]; e = np.minimum(np.minimum(xx, w - 1 - xx) / w, np.minimum(yy, h - 1 - yy) / h); dim = dim * smooth(e / .03); low = np.where(car.any(0), car.shape[0] - car[::-1].argmax(0), h); top = np.nonzero(car.any(1))[0].min(); foot = np.nonzero(car.any(1))[0].max(); dim = dim * smooth((yy - (top + (foot - top) * (.42 if view == 'wide' else 0))) / (h * .05))   # it lies on the road, not in the sky
        def over(v, dim, at): a = v[..., 3] / 255; A = a + dim * (1 - a); c = st.crisp(v[..., :3], at, s); return np.dstack([(c * a[..., None] + np.array([26, 16, 20]) * (dim * (1 - a))[..., None]) / np.maximum(A, 1e-3)[..., None], A * 255])
        save(over(v, dim, at), f'street_van_shut{n}', 230)
        if view == 'wide':   # the crown of the little tree again, to lie before the van, from the leaves the street wears (street_leaves.webp)
            q = pic(f'{raw}/street_leaves.webp'); hh, ww = q.shape[:2]; leaf = smooth((1 - q[..., 2] / np.maximum(q[..., :3].max(-1), 1) - .43) / .1) * (q[..., 3] / 255); leaf = np.maximum(leaf, cv2.morphologyEx(leaf.astype(np.float32), cv2.MORPH_CLOSE, np.ones((3, 3))))
            x, y, w2, h2 = LEFT; leaf[y:y + h2 - 2, x + 4:x + w2] = 0   # no leaf reaches up there: what is dark is the van's shadow
            # The ground painted in round it still had a slice of the van: road and kerb from a little further on instead.
            x, y, w2, h2 = LEFT; far_ = new[y:y + h2, x + w2:x + w2 * 2]; m = (1 - leaf[y:y + h2, x:x + w2])[..., None]; q[y:y + h2, x:x + w2, :3] = q[y:y + h2, x:x + w2, :3] * (1 - m) + far_ * m; q[y + 8:y + h2, x:x + w2, 3] = np.maximum(q[y + 8:y + h2, x:x + w2, 3], 255 * smooth(np.minimum(np.arange(w2), np.arange(w2)[::-1]) / 8)); save(q, 'street_leaves', 260, 90)
            x, y, w2, h2 = (round(c / 100 * k) for c, k in zip(FRONT, (ww, hh, ww, hh))); c = q[y:y + h2, x:x + w2].copy(); c[..., 3] = leaf[y:y + h2, x:x + w2] * 255 * smooth((h2 - 1 - np.arange(h2)) / (h2 * .3))[:, None]; save(c, 'street_van_front', 60, 90)
        rows = []
        for b in mine['wheels']:
            q = [pic(f"{src}/{view}_wheel{mine['wheels'].index(b)}_{i}.png") for i in range(STEPS)]; rows.append((b, [np.dstack([st.crisp(f[..., :3], part(b), s), f[..., 3]]) for f in q]))
        for i, (b, q) in enumerate(rows): save(np.hstack(q), f'street_van_wheel{i}{n}', 70, 84)
        ys, xs = np.nonzero(a > .5); print(view, dict(body=[round((at[0] + q / w * at[2]) * 100, 2) for q in (xs.min(), xs.max())], wheels=mine['wheels'], road=mine['road']))


if sys.argv[1:2] == ['pack']: pack(sys.argv[2], sys.argv[3]); sys.exit()

# ================================================================ inside Blender
import bpy, time
street = types.ModuleType('street'); street.__file__ = os.path.join(HERE, 'street.py'); argv, sys.argv = sys.argv, ['']; exec(compile(open(street.__file__).read(), street.__file__, 'exec'), street.__dict__); sys.argv = argv
Vector = street.Vector


def main():
    a = sys.argv[sys.argv.index('--') + 1:]; view, what = a[0], a[1].split(','); s = float(a[2]) if len(a) > 2 else 1.; spp = int(a[3]) if len(a) > 3 else 32; V = street.VIEWS[view]; OUT = os.environ.get('TMPDIR', '/tmp'); W, Hh = V['size']; t0 = time.time()
    bpy.ops.wm.read_factory_settings(use_empty=True); street.VAN.clear(); street.build(V); street.light(V, spp); sc = bpy.context.scene; sc.cycles.use_auto_tile, sc.cycles.tile_size = True, 512; r = sc.render; dof = sc.camera.data.dof; f = f'{OUT}/info.json'; info = json.load(open(f)) if os.path.exists(f) else {}; mine = info.setdefault(view, {}); VO = street.VAN; street.van_show('shut')
    def size(k): r.resolution_x, r.resolution_y = round(W * k), round(Hh * k)
    def draw(name, box):
        x, y, w, h = (q / 100 for q in box); e = 1e-5; r.use_border = r.use_crop_to_border = True; r.border_min_x, r.border_max_x, r.border_min_y, r.border_max_y = x + e, min(1, x + w + e), 1 - y - h + e, min(1, 1 - y + e); r.filepath = f'{OUT}/{view}_{name}.png'; t = time.time(); bpy.ops.render.render(write_still=True); print(f'{view} {name}: {time.time() - t:.1f}s')
    eye = lambda p: street.seen(V, np.array([np.array(VO['T'] @ Vector(q)) for q in p])) * 100
    # Along its own nose the van goes where the road goes: where it is seen, and how big, every metre on.
    p = eye([(d, 0, .36) for d in range(9)]); u = eye([(d, 0, 2.36) for d in range(9)]); mine['road'] = [[round(float(q), 2) for q in (p[i, 0] - p[0, 0], p[i, 1] - p[0, 1], (p[i, 1] - u[i, 1]) / (p[0, 1] - u[0, 1]))] for i in range(9)]
    mine['wheels'] = []
    for x in (1.72, -1.42): q = eye([(x + .42 * math.cos(t), -1.24, .36 + .42 * math.sin(t)) for t in np.linspace(0, 6.3, 40)]); lo, hi = q.min(0), q.max(0); mine['wheels'].append([round(float(c), 2) for c in (*lo, *(hi - lo))])
    json.dump(info, open(f, 'w')); van = lambda: {q for k in ('body', 'cone', 'shut') for q in VO[k]}
    def only(on):  # just the van is seen, cut off at the road, but all the rest still gives light and shade
        r.film_transparent = on; mask = van(); floor.hide_render = not on
        for q in bpy.data.objects:
            if q.type == 'MESH' and q != floor: q.visible_camera = q in mask or not on
    # How high the road is under the van.
    for q in van(): q.hide_viewport = True
    bpy.context.view_layer.update(); deps = bpy.context.evaluated_depsgraph_get(); P = VO['T'] @ Vector((0, 0, 1)); hit, loc, *_ = sc.ray_cast(deps, P, Vector((0, 0, -1))); print('road at', loc.z, 'wheels at', (VO['T'] @ Vector((0, 0, -.005))).z)
    me = bpy.data.meshes.new('floor'); me.from_pydata([(P.x + x, P.y + y, loc.z) for x, y in ((-9, -9), (9, -9), (9, 9), (-9, 9))], [], [(0, 1, 2, 3)]); floor = bpy.data.objects.new('floor', me); sc.collection.objects.link(floor); floor.is_holdout = floor.hide_render = floor.hide_viewport = True
    for k in ('diffuse', 'glossy', 'transmission', 'volume_scatter', 'shadow'): setattr(floor, 'visible_' + k, False)
    for q in van(): q.hide_viewport = False
    if 'with' in what: dof.use_dof = False; size(s); draw('with', VAN_BOX[view])
    if 'van' in what: dof.use_dof = False; size(s); only(True); draw('van', VAN_BOX[view]); only(False)
    if 'wheels' in what:
        dof.use_dof = False; size(s)
        for i in range(STEPS):
            [bpy.data.objects.remove(q) for q in VO['body']]; VO['o'].turn = 2 * math.pi / 5 * i / STEPS; VO['part']('body', VO['o'].body); only(True); [draw(f'wheel{k}_{i}', b) for k, b in enumerate(mine['wheels'])]
        only(False)
    if 'bare' in what:
        for q in van(): q.hide_render = True
        dof.use_dof = False; size(s); draw('without', VAN_BOX[view]); dof.use_dof = True; size(1); draw('bare', BASE[view])
    print(f'all {time.time() - t0:.0f}s')
main()
