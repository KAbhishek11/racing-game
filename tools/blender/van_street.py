"""The ice cream van in its place in the street, from close by, in the camera of street.py: shut, open, the hatch on its way up, the cone on its roof through one turn; and the hoops in the sky. The same picture, only with more pixels.
  OUT=<folder> tools/blend.sh tools/blender/van_street.py <wide|tall> <base,shut,open,hatch,cone,hoops> [scale] [samples]   the raw parts to <folder>
  python3 tools/blender/van_street.py pack <folder> <old>    <old>: a folder with street*.webp and live_street.webp as they were before. Puts the corner with the van into them and packs everything: public/map/street*.webp, the numbers in src/ui/places/street.ts, and stills live_street.webp where the van stands
  python3 tools/blender/van_street.py look <folder> <old>    the same, but to <folder>/look and without touching the game
After `pack` run van_drive.py: in the game the van is a picture of its own, and the street is empty without it."""
import json, math, os, re, sys, types
import numpy as np
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.join(HERE, '../..')
VAN_BOX = {'wide': (68.5, 44.5, 25, 23), 'tall': (46, 65, 54, 30)}   # hundredths of the picture: what the close pictures show
BASE = {'wide': (65, 40, 35, 32.5), 'tall': (40, 60, 60, 35)}          # and what is drawn again in the big one
HATCH_BOX, HATCH, TURN, SECONDS = (74.8, 52.6, 7.6, 8.8), 12, 60, 6    # the hatch: frames; the cone: frames, and seconds for one turn
smooth = lambda t: (lambda q: q * q * (3 - 2 * q))(np.clip(t, 0, 1))


# ================================================================ the second step, outside Blender
def pack(src, raw, look):
    import cv2
    from PIL import Image
    st = types.ModuleType('street'); st.__file__ = os.path.join(HERE, 'street.py'); argv, sys.argv = sys.argv, ['']; code = open(st.__file__).read(); exec(compile(code[:code.index('\nimport bpy')], st.__file__, 'exec'), st.__dict__); sys.argv = argv
    out = f'{src}/look' if look else os.path.join(ROOT, 'public/map'); new = f'{src}/new'; os.makedirs(out, exist_ok=True); os.makedirs(new, exist_ok=True); pic = lambda f: np.asarray(Image.open(f)).astype(np.float32); info = json.load(open(f'{src}/info.json')); num = lambda v: f'{v:.2f}'.rstrip('0').rstrip('.'); nums = lambda v: '[' + ', '.join(num(q) for q in v) + ']'
    def save(a, name, limit, q0=88):
        im = Image.fromarray(np.clip(a, 0, 255).astype(np.uint8))
        for q in range(q0, 30, -4):
            im.save(f'{out}/{name}.webp', quality=q, alpha_quality=88, method=6)
            if os.path.getsize(f'{out}/{name}.webp') < limit * 1000: break
        print(name, im.size, 'quality', q, os.path.getsize(f'{out}/{name}.webp') // 1000, 'KB')
    def rim(h, w, part):  # 1 inside, running out softly towards the edge
        y, x = np.mgrid[0:h, 0:w]; d = np.minimum(np.minimum(x, w - 1 - x) / w, np.minimum(y, h - 1 - y) / h); return smooth(d / part).astype(np.float32)
    made = {}
    for view, V in st.VIEWS.items():
        W, H = V['size']; n = '' if view == 'wide' else '_tall'; part = lambda b: tuple(q / 100 for q in b)
        # The big picture: the corner with the van goes into the finished one, both graded by the same hand.
        big = pic(f'{raw}/street{n}.webp')[..., :3]; was = big.copy(); b = pic(f'{src}/{view}_base.png')[..., :3]; x, y = int(BASE[view][0] / 100 * W + .01), H - int((1 - BASE[view][1] / 100) * H + .01); h, w = b.shape[:2]; b = st.crisp(b, (x / W, y / H, w / W, h / H)); yy, xx = np.mgrid[0:h, 0:w]; d = np.minimum(xx, np.minimum(yy, h - 1 - yy)).astype(np.float32); d = np.minimum(d, w - 1 - xx) if x + w < W - 1 else d; m = smooth(d / 24)[..., None]; big[y:y + h, x:x + w] = big[y:y + h, x:x + w] * (1 - m) + b * m
        off = pic(f'{raw}/street{n}_off.webp')[..., :3]; oh, ow = off.shape[:2]; small = lambda q: cv2.resize(q, (ow, oh), interpolation=cv2.INTER_AREA); data = np.load(f'{src}/{view}_van.npz'); van = np.zeros((oh, ow), np.uint8)
        for k in (3, 4): [cv2.fillConvexPoly(van, p, 255, shift=4) for p in np.round(data[f'van_{k}'] * (ow, oh) * 16).astype(np.int32)]
        if view == 'wide': van[int(.53 * oh):int(.6 * oh), int(.845 * ow):int(.89 * ow)] = 255   # the nose of the old van stuck out here
        one = lambda q: cv2.GaussianBlur(np.abs(q).max(-1), (0, 0), 2); new_ = cv2.dilate((one(small(big) - small(was)) > 7).astype(np.uint8), np.ones((5, 5), np.uint8)); dusk = np.abs(cv2.GaussianBlur(small(was) - off, (0, 0), 5)).max(-1) > 10; m = cv2.GaussianBlur(np.maximum(new_ * ~dusk, van > 0).astype(np.float32), (0, 0), 1.1)[..., None]; off = off * (1 - m) + cv2.GaussianBlur(small(big), (0, 0), .55) * m
        save(big, f'street{n}', 540 if view == 'wide' else 420, 92); save(off, f'street{n}_off', 66 if view == 'wide' else 44, 86); np.savez(f'{new}/{view}.npz', **dict(np.load(f'{src}/{view}.npz')), **dict(data))
        shut, lit = (pic(f'{src}/{view}_{k}.png')[..., :3] for k in ('shut', 'open')); h, w = shut.shape[:2]; at = part(VAN_BOX[view]); s = w / (W * at[2]); a = rim(h, w, .02) * 255
        # Light spills: round the lamps, over the counter, on the flags before the van.
        more = np.clip(lit - shut, 0, None); lamps = np.zeros((h, w), np.float32); [cv2.circle(lamps, (round((u / 100 - at[0]) / at[2] * w), round((v / 100 - at[1]) / at[3] * h)), round(2.2 * s), 1, -1) for u, v in info[view]['bulbs']]
        lit = lit + (cv2.GaussianBlur(lamps, (0, 0), 3 * s) * 330 + cv2.GaussianBlur(lamps, (0, 0), 11 * s) * 420)[..., None] * np.array([1, .66, .3]) + cv2.GaussianBlur(more, (0, 0), 14 * s) * .5
        vx, vy, va, vk = V['van']; g = np.array([[vx + (px * math.cos(math.radians(va)) - py * math.sin(math.radians(va))) * vk, vy + (px * math.sin(math.radians(va)) + py * math.cos(math.radians(va))) * vk] for px, py in ((-1.9, -1.5), (1.2, -1.5), (1.5, -3.4), (-2.2, -3.4))]); dd = g[:, 1] - V['cam'][1]; f = V['focal'] / 36 * max(W, H); u = np.stack([(.5 + (g[:, 0] - V['cam'][0]) / dd * f / W - at[0]) / at[2] * w, (V['horizon'] + V['cam'][2] / dd * f / H - at[1]) / at[3] * h], 1)
        pool = cv2.GaussianBlur(cv2.fillConvexPoly(np.zeros((h, w), np.float32), np.round(u).astype(np.int32), 1), (0, 0), 9 * s)[..., None] * (1 if view == 'wide' else .55); lit = lit * (1 + pool * np.array([.42, .24, .02])) + pool * np.array([34, 17, 0])
        save(np.dstack([st.crisp(shut, at, s), a]), f'street_van_shut{n}', 330 if view == 'wide' else 290); save(np.dstack([st.crisp(lit, at, s), a]), f'street_van{n}', 360 if view == 'wide' else 290)
        if view == 'wide':
            at = part(HATCH_BOX); fs = [np.dstack([st.crisp(q, at, s), rim(*q.shape[:2], .05) * 255]) for q in (pic(f'{src}/{view}_hatch{i:02}.png')[..., :3] for i in range(HATCH))]; save(np.vstack([np.hstack(fs[i:i + 3]) for i in range(0, HATCH, 3)]), 'street_van_hatch', 260, 84)
            cb = info['wide']['cone']; at = part(cb); fs = [np.dstack([st.crisp(q[..., :3], at, s), q[..., 3]]) for q in (cv2.resize(pic(f'{src}/{view}_cone{i:02}.png'), None, fx=.8, fy=.8, interpolation=cv2.INTER_AREA) for i in range(TURN))]; save(np.vstack([np.hstack(fs[i:i + 10]) for i in range(0, TURN, 10)]), 'street_van_cone', 300, 84)
            made['wide'] = f"{{ at: {nums(VAN_BOX[view])}, hatch: {{ at: {nums(HATCH_BOX)}, frames: {HATCH}, cols: 3 }}, topper: {{ at: {nums(cb)}, frames: {TURN}, cols: 10, s: {SECONDS} }},\n    bulbs: [{', '.join(nums(p) for p in info[view]['bulbs'])}] }}"
        else: made['tall'] = f"{{ at: {nums(VAN_BOX[view])}, bulbs: [{', '.join(nums(p) for p in info[view]['bulbs'])}] }}"
        # The hoops: each cut out, side by side on one sheet; the further off, the more evening air before them.
        P, row, X = [], [], 2
        for i, (hb, (hx, hy, dia)) in enumerate(zip(info[view]['hoops'], V['hoops'])):
            q = pic(f'{src}/{view}_hoop{i}.png'); f = .045 * i; rgb = st.grade(q[..., :3], part(hb)); rgb = rgb * (1 - f) + np.array([244, 214, 186]) * f; ys, xs = np.nonzero(q[..., 3] > 2); x0, x1, y0, y1 = max(0, xs.min() - 2), xs.max() + 3, max(0, ys.min() - 2), ys.max() + 3; c = np.dstack([rgb, q[..., 3]])[y0:y1, x0:x1]; hh, ww = q.shape[:2]; hh1, ww1 = c.shape[:2]
            P.append((X, c, [hb[0] + x0 / ww * hb[2], hb[1] + y0 / hh * hb[3], ww1 / ww * hb[2], hh1 / hh * hb[3]])); X += ww1 + 4
        sheet = np.zeros((max(c.shape[0] for _, c, _ in P) + 4, X, 4), np.float32); [sheet.__setitem__((slice(2, 2 + c.shape[0]), slice(x, x + c.shape[1])), c) for x, c, _ in P]; save(sheet, f'street_sky{n}', 90, 90)
        made['sky' + n] = ',\n    '.join(f"{{ src: [{x}, 2, {c.shape[1]}, {c.shape[0]}], at: {nums(b)}, pivot: [50, 10] }}" for x, c, b in P)
        # nothing bends where the van stands now, or stood
        if view == 'wide' and not look:
            q = np.asarray(Image.open(f'{raw}/live_street.webp')).astype(np.float32); hh, ww = q.shape[:2]; m = np.zeros((hh, ww), np.uint8)
            for k in (3, 4): [cv2.fillConvexPoly(m, p, 255) for p in np.round(data[f'van_{k}'] * (ww, hh)).astype(np.int32)]
            q[..., :3] *= smooth((cv2.distanceTransform(255 - m, cv2.DIST_L2, 5) - 3) / 12)[..., None]; Image.fromarray((np.round(q / 6) * 6).clip(0, 255).astype(np.uint8)).save(f'{out}/live_street.webp', lossless=True, quality=100, method=6); print('live_street', os.path.getsize(f'{out}/live_street.webp') // 1000, 'KB')
    if look: return
    f = os.path.join(ROOT, 'src/ui/places/street.ts'); old = open(f).read(); i = old.index(' = {\n  wide: { at', old.index('VAN_OPEN')); t = old[:i] + f" = {{\n  wide: {made['wide']},\n  tall: {made['tall']} }};\n"; j = old.index('/** The hoops in the sky'); k = old.index(' = {', j); t += old[j:k] + f" = {{\n  wide: [\n    {made['sky']}],\n  tall: [\n    {made['sky_tall']}] }};\n"; open(f, 'w').write(t)
    st.pack(new)


if sys.argv[1:2] in (['pack'], ['look']): pack(sys.argv[2], sys.argv[3], sys.argv[1] == 'look'); sys.exit()

# ================================================================ inside Blender
import bpy, time
street = types.ModuleType('street'); street.__file__ = os.path.join(HERE, 'street.py'); argv, sys.argv = sys.argv, ['']; exec(compile(open(street.__file__).read(), street.__file__, 'exec'), street.__dict__); sys.argv = argv
Vector, Matrix, HS, pi, cos, sin = street.Vector, street.Matrix, street.H, math.pi, math.cos, math.sin


def hoop(i, r):
    """A plastic hoop in two colours with ribbons on it, held up by a balloon. Upright, looking along x."""
    a, b = (('sk_red', 'sk_white'), ('sk_yellow', 'sk_white'), ('sk_teal', 'sk_white'), ('sk_pink', 'sk_white'), ('sk_blue', 'sk_white'), ('sk_orange', 'sk_white'))[i]; n, m = 96, 14; rad = .085 * r; P = lambda u, v: ((cos(v) * rad), cos(u) * (r + sin(v) * rad), sin(u) * (r + sin(v) * rad)); v = [P(2 * pi * (j / n - k / m / 12), 2 * pi * k / m) for j in range(n) for k in range(m)]; F = {a: [], b: []}   # the net is wound along with the stripes, so they have clean edges
    for j in range(n):
        for k in range(m): w = n // 12 if k == m - 1 else 0; F[b if j % 8 > 4 else a].append((j * m + k, (j - w) % n * m + (k + 1) % m, (j + 1 - w) % n * m + (k + 1) % m, (j + 1) % n * m + k))
    for c, f in F.items(): HS.put(c, v, f, 0, True)
    HS.box('steel', 0, 0, r - rad * 1.25, rad * 2.6, rad * 1.1, rad * 2.5, bev=.02); z = r * 1.62; k = r * .30; HS.tube('sk_white', [(0, 0, r + rad), (.03 * r, .02 * r, r * 1.2), (0, 0, z - k * 1.12)], .012 * r, 6)
    HS.lathe(a, [(0, -1.1 * k), (.09 * k, -1.12 * k), (.05 * k, -1.0 * k), (.3 * k, -.86 * k), (.66 * k, -.52 * k), (.90 * k, -.1 * k), (.94 * k, .25 * k), (.80 * k, .66 * k), (.5 * k, .92 * k), (.2 * k, 1.01 * k), (0, 1.03 * k)], 0, 0, z, 28)
    for q, c in ((-1, a), (1, 'sk_white')):   # ribbons from the clip at the top, blown a little to one side
        t = np.linspace(0, 1, 12); y = q * r * .10 + q * .16 * r * t + .05 * r * np.sin(t * 7 + i + q); zz = r - rad - .62 * r * t; x = rad * .9 + .09 * r * np.sin(t * 6 + q); v = [(x[j], y[j] + e * r * .035, zz[j]) for j in range(12) for e in (-1, 1)]; HS.put(c, v, [(2 * j, 2 * j + 1, 2 * j + 3, 2 * j + 2) for j in range(11)], 0, True)


def main():
    a = sys.argv[sys.argv.index('--') + 1:]; view, what = a[0], a[1].split(','); s = float(a[2]) if len(a) > 2 else 1.; spp = int(a[3]) if len(a) > 3 else 32; V = street.VIEWS[view]; OUT = os.environ.get('TMPDIR', '/tmp'); t0 = time.time(); W, Hh = V['size']; made = [0.]
    bpy.ops.wm.read_factory_settings(use_empty=True); only = what == ['hoops']; street.VAN.clear()
    if only: HS.KINDS.clear(); street.MATS.clear(); HS.palette(); street.land_palette()
    else: np.savez(f'{OUT}/{view}.npz', **street.outlines(V, sum(street.build(V), [])))
    street.light(V, spp); sc = bpy.context.scene; sc.cycles.use_auto_tile, sc.cycles.tile_size = True, 512; sc.render.use_persistent_data = 'cone' in what or 'hoops' in what   # sparing with memory: others work on this machine too
    r = sc.render; dof = sc.camera.data.dof; f = f'{OUT}/info.json'; info = json.load(open(f)) if os.path.exists(f) else {}; mine = info.setdefault(view, {}); keep = lambda: json.dump(info, open(f, 'w'))
    def size(k): r.resolution_x, r.resolution_y = round(W * k), round(Hh * k)
    def draw(name, box):
        x, y, w, h = (q / 100 for q in box); e = 1e-5; r.use_border = r.use_crop_to_border = True; r.border_min_x, r.border_max_x, r.border_min_y, r.border_max_y = x + e, min(1, x + w + e), 1 - y - h + e, min(1, 1 - y + e); r.filepath = f'{OUT}/{view}_{name}.png'; t = time.time(); bpy.ops.render.render(write_still=True); made[0] += time.time() - t; print(f'{view} {name}: {time.time() - t:.1f}s')
    VO = street.VAN
    def clear(n): [bpy.data.objects.remove(q) for q in VO.get(n, ())]; VO[n] = []
    if VO:
        w = np.array([np.array(VO['T'] @ Vector(b)) for b in VO['bulbs']]); mine['bulbs'] = (street.seen(V, w).astype(float) * 100).round(2).tolist(); tri, quad = [], []
        for q in VO['body'] + VO['cone'] + VO['shut']:
            v = street.seen(V, np.array([np.array(q.matrix_world @ c.co) for c in q.data.vertices]))
            for p in q.data.polygons: p = list(p.vertices); quad.append(v[p]) if len(p) == 4 else tri.extend(v[[p[0], p[j], p[j + 1]]] for j in range(1, len(p) - 1))
        np.savez(f'{OUT}/{view}_van.npz', van_3=np.array(tri, np.float32), van_4=np.array(quad, np.float32)); p = np.concatenate([np.reshape(quad, (-1, 2)), np.reshape(tri, (-1, 2))]) * 100; print('van seen at', p.min(0).round(2), p.max(0).round(2), f'{time.time() - t0:.0f}s')
        c = np.concatenate([street.seen(V, np.array([np.array(q.matrix_world @ u.co) for u in q.data.vertices])) for q in VO['cone']]) * 100; lo, hi = c.min(0), c.max(0); mid, half = (lo[0] + hi[0]) / 2, (hi[0] - lo[0]) / 2 + .35; mine['cone'] = [round(float(q), 2) for q in (mid - half, lo[1] - .5, half * 2, hi[1] - lo[1] + .9)]
    for n in what:
        if n == 'base': size(1); dof.use_dof = True; street.van_show('shut'); draw(n, BASE[view])
        dof.use_dof = False; size(s)
        if n in ('shut', 'open'): street.van_show(n, cone=n == 'shut' or view == 'tall'); draw(n, VAN_BOX[view])
        if n == 'hatch':
            for i in range(HATCH):
                t = i / (HATCH - 1); clear('hatch'); VO['part']('hatch', lambda: VO['o'].lid(float(smooth(t / .72)), float(smooth((t - .45) / .55)))); street.van_show('hatch'); draw(f'hatch{i:02}', HATCH_BOX)
        if n == 'cone':
            street.van_show('open'); r.film_transparent = True; mask = set(VO['body'] + VO['open'])
            for q in bpy.data.objects: q.is_holdout = q in mask; q.visible_camera = q in mask
            for i in range(TURN): clear('cone'); VO['part']('cone', lambda: VO['o'].cone(-2 * pi * i / TURN)); draw(f'cone{i:02}', mine['cone'])
            r.film_transparent = False
        if n == 'hoops':
            m = HS.mat; [m('sk_' + k, c, .28, 0, dirt=.05, coat=.6) for k, c in dict(red='#cf2a24', yellow='#eb9d10', teal='#128f88', pink='#dd3f7c', blue='#1f5fc0', orange='#e2620f', white='#f7efe0').items()]; r.film_transparent = True; dof.use_dof = False; k = V['focal'] / 36 * max(W, Hh); D = 60; mine['hoops'] = []
            for q in bpy.data.objects: q.hide_render = q.type == 'MESH'
            size(2)
            for i, (x, y, d) in enumerate(V['hoops']):
                X, Z = V['cam'][0] + (x / 100 - .5) * W * D / k, V['cam'][2] - (y / 100 - V['horizon']) * Hh * D / k; hoop(i, d / 2 * D / k); o = street.take(None, Matrix.Translation((X, V['cam'][1] + D, Z)) @ Matrix.Rotation(math.radians(-52 + 5 * i), 4, 'Z') @ Matrix.Rotation(.05 * (-1) ** i, 4, 'X')); b = (x - d * .75 / W * 100, y - d * 1.25 / Hh * 100, d * 1.5 / W * 100, d * 2 / Hh * 100); b = (max(0, b[0]), max(0, b[1]), b[2], b[3]); mine['hoops'].append([round(q, 3) for q in b]); draw(f'hoop{i}', b); [bpy.data.objects.remove(q) for q in o]
            r.film_transparent = False
        keep()
    print(f'pictures {made[0]:.0f}s, all {time.time() - t0:.0f}s')
main()
