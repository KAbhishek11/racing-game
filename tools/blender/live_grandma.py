"""What moves in the picture of Grandma's House: the sheet of the wind and the clouds public/map/live_grandma.webp, and the cut-out pieces public/map/live_grandma_bits.webp for src/ui/places/grandma_live.ts.
  OUT=<folder> tools/blend.sh tools/blender/live_grandma.py <sheet|ground|alone|front> [samples=256] [piece,piece ...]    draws from the very scene of dollhouse_grandma.py, which is kept as <folder>/scene.blend: delete it when a room has changed
  python3 tools/blender/live_grandma.py pack <folder>       makes both files and prints the numbers grandma_live.ts needs
RAW is the folder with the unfinished picture (with the cat) and its grandma_wide.json."""
import json, math, os, sys
import numpy as np
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.join(HERE, '../..'); RAW = os.environ.get('RAW', '/tmp/claude-502/new/map-sound/cat/new'); W, H = 2560, 1440

# of: objects whose name starts so, and of them only the loose parts that lie wholly inside `inside` (pixels of the picture: left, top, right, bottom) and between the depths `deep` (metres behind the front)
# at: the point it hangs or turns by, in pixels; far: how far it goes, in degrees; front: something may stand before it
PIECES = {
    'gear_c': dict(of=('tower/gear_c/',), at=(464.4, 604), far=180, front=1),
    'gear_a': dict(of=('tower/gear_a/',), at=(532.8, 603.8), far=180, front=1),
    'pendulum': dict(of=('tower/pendulum/',), at=(530.4, 658), far=4, front=1),
    'hour': dict(of=('iron',), inside=(462, 420, 494, 450), at=(487.4, 443.6), far=180),
    'minute': dict(of=('iron',), inside=(478, 414, 524, 450), at=(487.4, 443.6), far=180),
    'cock': dict(of=('brass',), inside=(485, 112, 580, 172), at=(527.3, 146), far=0),
    'horse': dict(of=('attic/near/',), inside=(1254, 598, 1354, 698), deep=(1.55, 1.87), at=(1301, 612), far=4),
    'cage': dict(of=('attic/cage/',), at=(1133.7, 446), far=2),
    'bulb': dict(of=('attic/room/',), inside=(1220, 405, 1265, 585), deep=(1.55, 1.95), at=(1243, 413), far=2),
    'bulb_left': dict(of=('attic/room/',), inside=(890, 540, 936, 582), deep=(.9, 1.32), at=(913, 546), far=3, front=1),
    'shade': dict(of=('sewing/room/',), inside=(1432, 719, 1496, 816), deep=(1.5, 2.16), at=(1463.4, 722), far=1.5),
    'tick': dict(of=('sewing/pendulum/',), at=(1602.6, 842), far=8, front=1),
    'lantern': dict(of=('stairs/lantern/',), at=(1028, 736), far=2, front=1),
    'basket_a': dict(of=('garden/basketA/',), at=(1900.5, 841), far=3, front=1),
    'basket_b': dict(of=('garden/basketB/',), at=(1974.5, 838), far=3, front=1),
    'swing': dict(of=('garden/seat/',), at=(1923, 852), far=3, front=1),
    'water': dict(of=('garden/near/water',), inside=(1894, 976, 1952, 1030), at=(1923, 982), far=0, front=1),
    'moth_a': dict(of=('garden/butterflyA/',), at=(2127.5, 970.5), far=0),
    'moth_b': dict(of=('garden/butterflyB/',), at=(1899.5, 975), far=0, front=1),
    **{f'fan{i:02d}': dict(of=('garden/fan/',), at=(2047, 863), far=0, front=int(i == 0), turn=i * 6) for i in range(12)},
}
GROUNDS = {'tower': (424, 552, 602, 884), 'dial': (446, 402, 530, 486), 'cock': (478, 104, 588, 182), 'horse': (1236, 584, 1368, 712), 'cage': (1102, 432, 1166, 522), 'bulb': (1206, 400, 1280, 596), 'bulb_left': (878, 532, 948, 592), 'shade': (1418, 712, 1510, 828), 'tick': (1580, 832, 1626, 900), 'lantern': (996, 726, 1060, 922), 'garden': (1866, 824, 2154, 1048)}


# still strips of the picture that lie over a piece and were not found by drawing what stands before it: the post of the weathercock, two beams of the attic, the holder of the hall lantern, the hub of the fan, the ceiling over the lamp of the sewing room
STRIPS = {'cock': (525, 136, 529, 150), 'cage': (1104, 505, 1164, 519), 'bulb': (1228, 505, 1264, 513), 'lantern': (1024, 728, 1033, 773), 'fan00': (2038, 857, 2054, 871), 'shade': (1448, 712, 1479, 726)}
SLANT = .855  # the wheels of the tower stand at a slant to us: as wide as this for a height of 1
CAT = (1640, 1040, 1870, 1132)  # her ground stays still
ORDER = ['gear_c', 'gear_a', 'pendulum', 'hour', 'minute', 'cock', 'horse', 'cage', 'bulb', 'bulb_left', 'shade', 'tick', 'lantern', 'water', 'basket_a', 'basket_b', *[f'fan{i:02d}' for i in range(12)], 'swing', 'moth_a', 'moth_b']


# ================================================================ without Blender
def pack(src):
    import cv2, types
    from PIL import Image
    doll = types.ModuleType('dollhouse'); doll.__file__ = f'{HERE}/dollhouse.py'; argv, sys.argv = sys.argv, ['']; code = open(doll.__file__).read(); exec(compile(code[:code.index('\nimport bpy')].replace("if __name__ == '__main__'", 'if 0'), doll.__file__, 'exec'), doll.__dict__); sys.argv = argv
    j = json.load(open(f'{RAW}/grandma_wide.json')); raw = Image.open(f'{RAW}/grandma_wide.png').convert('RGB'); web = np.asarray(Image.open(f'{ROOT}/public/map/grandma.webp').convert('RGB')).astype(np.float32)
    box = json.load(open(f'{src}/boxes.json')); near = lambda n, a, b: [int(box[n][0]) - a, int(box[n][1]) - a, int(box[n][2]) + b, int(box[n][3]) + b]
    pic = lambda f: np.asarray(Image.open(f'{src}/{f}.png')).astype(np.float32); cut = lambda a, b: a[b[1]:b[3], b[0]:b[2]]
    print('the picture made again: mean difference', np.abs(doll.finish(raw, j) * 255 - web).mean().round(2))
    raw = np.asarray(raw).astype(np.float32)
    def onto(shots):  # these drawings in the place where they belong, with the finish of the picture
        a = raw.copy()
        for n, b in shots:
            p = pic(n); q = cut(a, b)
            if p.shape[2] == 4: m = p[..., 3] > 4; q[m] = p[m][:, :3]
            else: q[:] = p[..., :3]
        return np.clip(doll.finish(Image.fromarray((a + .5).astype(np.uint8)), j) * 255, 0, 255)
    def mask(n, b): m = np.zeros((H, W), np.float32); cut(m, b)[:] = pic(n)[..., 3] / 255; return m
    ell = lambda r: cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (2 * r + 1,) * 2)
    ground = onto([(f'ground_{n}', b) for n, b in GROUNDS.items()]); A = {n: mask(f'alone_{n}', near(n, 6, 7)) for n in PIECES}; now = lambda n: n == 'fan00' or not n.startswith('fan')
    def spin(im, at, d, k=1.):  # turned by d degrees in its own plane
        up = np.array([[k, 0, at[0]], [0, 1, at[1]], [0, 0, 1]], np.float64); c, q = math.cos(math.radians(d)), math.sin(math.radians(d)); return cv2.warpAffine(im, (up @ np.array([[c, q, 0], [-q, c, 0], [0, 0, 1]]) @ np.linalg.inv(up))[:2], (W, H), flags=cv2.INTER_CUBIC)
    # the big wheel is cut off flat under the ceiling, and dark where the winding drum shades it, which must not go round with it: its top and bottom are made from its right side, which has the same teeth a quarter turn on, and the upright spokes from their neighbours. The ceiling is laid over it
    top = int(box['gear_a'][1]) + 1; hub = PIECES['gear_a']['at']; Y, X = np.mgrid[0:H, 0:W].astype(np.float32); X = (X - hub[0]) / SLANT; Y -= hub[1]; turned = lambda im, d: spin(im, hub, d, SLANT); tall_ = np.clip((np.abs(Y) - np.abs(X)) / 4 + .5, 0, 1); ring = np.clip(np.hypot(X, Y) - 43.5, 0, 1)
    def wheel(im):
        up, low, one, two = (np.atleast_3d(turned(im, d)) for d in (90, -90, 60, -60)); im = np.atleast_3d(im); t, r = tall_[..., None], ring[..., None]; low_ = np.clip((np.abs(Y) - 20) / 6, 0, 1)[..., None] * np.clip((14 - np.abs(X)) / 3, 0, 1)[..., None]; spoke = np.where(Y[..., None] < 0, one, two); im = im * (1 - low_ * (1 - r)) + spoke * low_ * (1 - r); return np.squeeze(im * (1 - t * r) + np.where(Y[..., None] < 0, up, low) * t * r)
    def small(im):  # the teeth on the right of the small wheel lie in the shade of the big one: made from those on the left
        at = PIECES['gear_c']['at']; Y, X = np.mgrid[0:H, 0:W].astype(np.float32); X = (X - at[0]) / SLANT; m = (np.clip(np.hypot(X, Y - at[1]) - 20.5, 0, 1) * np.clip((X - 4) / 3, 0, 1))[..., None]; return np.squeeze(np.atleast_3d(im) * (1 - m) + np.atleast_3d(spin(im, at, 180, SLANT)) * m)
    whole_a = np.clip(wheel(A['gear_a']), 0, 1); crown = whole_a.copy(); crown[top + 1:] = 0
    rest = np.max([A[n] for n in PIECES if now(n)], 0); wide = cv2.dilate((rest > .02).astype(np.float32), ell(3))
    # the ground: the picture itself wherever nothing was taken out, else what was drawn behind it
    clean = cv2.GaussianBlur(cv2.dilate((rest > .02).astype(np.float32), ell(1)), (0, 0), .7)[..., None]; back = web * (1 - clean) + ground * clean
    bits = []  # name, box, colour, how solid, point it hangs by
    lay = web.copy()
    def add(name, col, a, at=None, only=None):
        ys, xs = np.nonzero(a > .012)
        if not len(ys): return
        b = [int(xs.min()) - 1, int(ys.min()) - 1, int(xs.max()) + 2, int(ys.max()) + 2]; bits.append((name, b, cut(col, b).copy(), cut(a, b).copy(), at)); m = a[..., None]
        if only is not False: lay[:] = lay * (1 - m) + col * m
    for n, b in GROUNDS.items():
        m = np.zeros((H, W), np.float32); cut(m, b)[:] = cut(wide, b); m = cv2.GaussianBlur(m, (0, 0), 1.); m = np.clip(m * 1.15, 0, 1); e = np.zeros_like(m); cut(e, [b[0] + 1, b[1] + 1, b[2] - 1, b[3] - 1])[:] = 1; add('ground_' + n, back, m * e)
    stood = np.zeros((H, W), np.float32); hides, whole = {}, {}
    for n in PIECES:  # what lies over the piece anywhere on its way
        p = PIECES[n]; k = 'fan00' if n.startswith('fan') else n
        if n != k: continue
        way = np.max([A[f'fan{i:02d}'] for i in range(12)], 0) if n == 'fan00' else A[n].copy(); way = cv2.dilate(way, ell(2))
        if p['far']:
            steps = np.arange(0, 360, 2.8) if p['far'] == 180 else np.linspace(-p['far'], p['far'], 9); way = np.max([spin(way, p['at'], float(-d), SLANT if n.startswith('gear') else 1.) for d in steps], 0)
        if n == 'gear_a': way = np.maximum(way, cv2.dilate(crown, ell(3)))
        way = np.clip(cv2.GaussianBlur(cv2.dilate(way, ell(2)), (0, 0), 1) * 1.5, 0, 1); f = mask(f'front_{n}', near(n, 24, 25)) if p.get('front') else np.zeros((H, W), np.float32)
        if n in STRIPS: b = STRIPS[n]; cut(f, b)[:] = 1 if n != 'fan00' else np.maximum(cut(f, b), cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (b[2] - b[0], b[3] - b[1])))
        
        if n == 'gear_a': cut(f, (470, 540, 596, top + 1))[:] = 1
        hides[n] = f * way; whole[n] = f
    fronts = onto([(f'front_{n}', near(n, 24, 25)) for n in PIECES if PIECES[n].get('front')])
    for n in ORDER:
        a = A[n]; alone = onto([(f'alone_{n}', near(n, 6, 7))]); hid = hides['fan00' if n.startswith('fan') else n]; col = alone.copy()
        if now(n):  # solved for the picture itself, so that at rest it is the picture
            others = np.max([A[o] for o in ORDER[ORDER.index(n) + 1:] if now(o)] + [np.zeros((H, W), np.float32)], 0); free = (hid < .02) & (others < .02); open_ = ((a > .3) & free)[..., None]; way = alone - lay; long = (way ** 2).sum(-1); b = np.clip(((web - lay) * way).sum(-1) / np.maximum(long, 1), a - .45, a + .45); a = np.where(free & (a > .03) & (a < .985) & (long > 40 ** 2), np.clip(b, .0, 1), a); want = (web - lay * (1 - a[..., None])) / np.maximum(a[..., None], .3); room = np.where(a > .9, 60, 34)[..., None]; col = np.where(open_, np.clip(want, alone - room, alone + room), alone)
        if n in ('gear_a', 'gear_c'):
            make = wheel if n == 'gear_a' else small; fill = cv2.dilate(alone * (a > .5)[..., None], ell(2)); base = np.where((a > .5)[..., None], np.where((a > .9)[..., None], col, alone), fill); col = make(base); a = np.clip(make(a), 0, 1) if n == 'gear_c' else whole_a
        add(n, np.clip(col, 0, 255), a, PIECES[n]['at'], None if now(n) else False)
        last = n if not n.startswith('fan') else 'fan00' if n == 'fan11' else None
        if last and hides[last].max() > .02:
            f = hides[last]; busy = np.max([A[o] for o in PIECES if now(o)], 0) * (1 if last not in STRIPS or last == 'fan00' else 0); after = np.max([A[o] for o in ORDER[ORDER.index(n) + 1:] if now(o)] + [np.zeros((H, W), np.float32)], 0); seen = ((busy < .02) | (whole[last] > .97) & (after < .02))[..., None]; c = np.where(seen, web, back if last == 'fan00' else fronts if PIECES[last].get('front') else web)
            if last in STRIPS and last != 'fan00': s = np.zeros((H, W, 1), bool); cut(s, STRIPS[last])[:] = True; c = np.where(s, web, c)
            add('front_' + last, c, f); stood = np.maximum(stood, f)
    d = np.abs(np.round(lay) - web).max(-1); Image.fromarray(np.clip(lay + .5, 0, 255).astype(np.uint8)).save(f'{src}/rest.png'); Image.fromarray(np.clip(d * 6, 0, 255).astype(np.uint8)).save(f'{src}/rest_off.png'); print('at rest: mean difference over the pieces', d[wide > 0].mean().round(2), 'highest', d.max())
    for name, b, *_ in bits:
        q = cut(d, b)
        if q.max() > 24: y, x = np.unravel_index(q.argmax(), q.shape); print('   off by', q.max(), 'at', (x + b[0], y + b[1]), name)

    # the pieces side by side
    wide_ = 720; x = y = row = 2; tall = 0; spots = {}
    for name, b, *_ in sorted(bits, key=lambda t: t[1][1] - t[1][3]):
        w, h = b[2] - b[0], b[3] - b[1]
        if x + w + 2 > wide_: x = 2; y = row + 5
        spots[name] = (x, y); x += w + 5; row = max(row, y + h)
    sheet = np.zeros((row + 2, wide_, 4), np.float32)
    for name, b, col, a, at in bits:
        x, y = spots[name]; w, h = b[2] - b[0], b[3] - b[1]; m = (a > .012).astype(np.float32); c = col * m[..., None]; r = m.copy(); fill = c.copy()
        for _ in range(4): fill2, r2 = cv2.blur(fill, (5, 5)), cv2.blur(r, (5, 5)); new = (r <= 0) & (r2 > 0); fill[new] = (fill2 / np.maximum(r2, 1e-6)[..., None])[new]; r[new] = 1
        sheet[y:y + h, x:x + w] = np.concatenate([fill, a[..., None] * 255], 2)
    out = f'{ROOT}/public/map/live_grandma_bits.webp'; Image.fromarray(np.clip(sheet + .5, 0, 255).astype(np.uint8)).save(out, quality=90, method=6, alpha_quality=100, exact=True); print('live_grandma_bits.webp', sheet.shape[1::-1], os.path.getsize(out) // 1000, 'KB')
    lines = []
    for name, b, col, a, at in bits:
        x, y = spots[name]; w, h = b[2] - b[0], b[3] - b[1]; n4 = lambda v: f'{v:.3f}'.rstrip('0').rstrip('.'); lines.append(f"  {name}: {{ src: [{x}, {y}, {w}, {h}], at: [{n4(b[0] / W * 100)}, {n4(b[1] / H * 100)}, {n4(w / W * 100)}, {n4(h / H * 100)}]" + (f", pivot: [{n4((at[0] - b[0]) / w * 100)}, {n4((at[1] - b[1]) / h * 100)}]" if at else '') + ' },')
    open(f'{src}/numbers.txt', 'w').write('\n'.join(lines))

    # the sheet of the wind and the clouds
    al, pl = (cv2.imread(f'{src}/sheet_{n}.png', -1).astype(np.float32) / 65535 for n in ('all', 'plants')); bend, leaf, far, solid = al[..., 2], al[..., 1], al[..., 0], al[..., 3]
    still = (solid - leaf > .3) & (leaf < .5); hidden = pl[..., 1] - leaf > .25; cat = np.zeros((H, W), bool); cut(cat, CAT)[:] = True; block = hidden | cat | (stood > .02); away = lambda m: cv2.distanceTransform((~m).astype(np.uint8), cv2.DIST_L2, 5); ease = lambda v: np.clip(v, 0, 1) ** 2 * (3 - 2 * np.clip(v, 0, 1))
    def spread(m, flat, end, s, hold, slow):  # how far the leaves `m` go, carried on past their edge so far that the edge never tears, and held by what must stay still
        m = m.astype(np.float32); own = cv2.GaussianBlur(bend * m, (0, 0), 5) / np.maximum(cv2.GaussianBlur(leaf * m, (0, 0), 5), .02); far_on = cv2.GaussianBlur(bend * m, (0, 0), s) / np.maximum(cv2.GaussianBlur(leaf * m, (0, 0), s), 1e-3); d = away(m > 0); k = np.clip(d / 6, 0, 1); v = (own * (1 - k) + far_on * k) * (1 - ease((d - flat) / (end - flat)))
        return np.minimum(cv2.GaussianBlur(np.clip(v, 0, 1), (0, 0), 2), np.maximum(away(hold) - 2.5, 0) / slow)
    tree = (leaf > .3) & (far > .3 * leaf); red = np.maximum(spread(tree, 14, 58, 16, block | still, 24), spread((leaf > .3) & ~tree, 1.5, 6, 3, block, 13) * 2.1); red = np.where(red < .012, 0, red); behind = block | still & (away((leaf > .3) & ~tree) > 6)
    edge = np.zeros((H, W), bool); edge[:, :2] = edge[:, -2:] = True; blue = np.clip((away((solid > .004) | (cv2.dilate(red, ell(3)) > 0) | edge) - 5) / 72, 0, .9); blue = np.minimum(cv2.GaussianBlur(blue, (0, 0), 3), blue * 1.5)
    small = [cv2.resize(c, (960, 540), interpolation=cv2.INTER_AREA) for c in (red, np.zeros_like(red), blue)]; small[2][cv2.dilate(small[0], np.ones((3, 3))) > .004] = 0; small[0][cv2.resize(behind.astype(np.float32), (960, 540), interpolation=cv2.INTER_AREA) > .3] = 0
    a = np.round(np.stack(small, 2) * np.array((85, 1, 42))) * np.array((3, 1, 6)); im = Image.fromarray(np.clip(a, 0, 255).astype(np.uint8)); out = f'{ROOT}/public/map/live_grandma.webp'; im.save(out, lossless=True, quality=100, method=6); im.save(f'{src}/sheet.png'); print('live_grandma.webp', im.size, os.path.getsize(out) // 1000, 'KB')


# ================================================================ in Blender
def draw(what, spp, names):
    sys.path.insert(0, HERE); sys.dont_write_bytecode = True; import bpy, runpy, dollhouse as K
    OUT = os.environ.get('TMPDIR', '/tmp'); keep = f'{OUT}/scene.blend'
    if os.path.exists(keep): bpy.ops.wm.open_mainfile(filepath=keep)
    else:
        def instead(id, kind='wide', px=0, n=0, final=False, off=True, exposure=.42, look='', **_): K.build(); K.cycles(256, look, exposure); K.lights(True); bpy.ops.wm.save_as_mainfile(filepath=keep)
        K.shoot = instead; argv, sys.argv = sys.argv, ['', '--', 'wide', '640', '24']; runpy.run_path(f'{HERE}/dollhouse_grandma.py', run_name='__main__'); sys.argv = argv
    sc = bpy.context.scene; r = sc.render; cam = sc.camera; at = np.array(cam.location); k = cam.data.lens / 36 * W; K.cycles(spp, 'AgX - Medium High Contrast', .42); sc.cycles.adaptive_threshold = .01; r.resolution_x, r.resolution_y, r.resolution_percentage = W, H, 100
    see = lambda P: np.stack([W / 2 + (P[:, 0] - at[0]) / (P[:, 1] - at[1]) * k - cam.data.shift_x * W, H / 2 - (P[:, 2] - at[2]) / (P[:, 1] - at[1]) * k + cam.data.shift_y * W], 1)
    meshes = [o for o in bpy.data.objects if o.type == 'MESH']
    def points(o): P = np.empty(len(o.data.vertices) * 3, np.float32); o.data.vertices.foreach_get('co', P); return P.reshape(-1, 3)
    def shot(f, box=None):
        r.use_border = r.use_crop_to_border = bool(box)
        if box: e = .01; r.border_min_x, r.border_max_x, r.border_min_y, r.border_max_y = (box[0] + e) / W, (box[2] + e) / W, (H - box[3] + e) / H, (H - box[1] + e) / H
        r.filepath = f'{OUT}/{f}.png'; bpy.ops.render.render(write_still=True); print('drawn', f, box)

    if what == 'sheet':
        # red: how far the wind moves it. green: it is a plant. blue: it stands behind the house.
        def bend(n, P):
            x, y, z = P.T; far = 34.7 / (34.7 + np.maximum(y, 0)); own = .88 + .12 * np.sin(x * 1.7 + y * .9)
            if n.startswith('garden/near'): return .05 + .2 * np.clip((z - 1.1) / 1., 0, 1)
            if n.startswith('garden/room/linen'): return np.full(len(P), .15)
            if n.startswith('garden/'): return np.full(len(P), .09)
            back = np.clip(z / 6.4, 0, 1) ** 1.25 * far * own * .95; low = np.where(z < .75, .04 + .13 * np.clip(z / .3, 0, 1), .13); inside = .03 + .12 * np.clip((z - .45) / .4, 0, 1)
            if n.startswith('grass'): return .1 * far * own
            return np.where(y > 5, back, np.where((x > 2.3) & (x < 6) & (y > 2), inside, low))
        leafy = lambda n: n.split('.')[0] in ('leafd', 'leaf', 'leaf2', 'grass', 'dark', 'bark') or n.startswith(('f_', 'garden/near/leaf', 'garden/plants/leaf', 'garden/room/leaf', 'garden/room/linen'))
        m = {}
        for name in ('plant', 'black'):
            q = m[name] = bpy.data.materials.new(name); q.use_nodes = True; T = q.node_tree; e = T.nodes.new('ShaderNodeEmission'); e.inputs[0].default_value = (0, 0, 0, 1); T.links.new(e.outputs[0], T.nodes['Material Output'].inputs[0])
            if name == 'plant': a = T.nodes.new('ShaderNodeAttribute'); a.attribute_name = 'bend'; T.links.new(a.outputs['Color'], e.inputs[0])
        plants = []
        for o in meshes:
            if o.name.startswith('glass') or '/sky' in o.name: o.visible_camera = o.name.startswith(('attic', 'tower')); 
            if leafy(o.name):
                P = points(o); c = np.ones((len(P), 4), np.float32); c[:, 0] = bend(o.name, P); c[:, 2] = P[:, 1] > 5; o.data.color_attributes.new('bend', 'FLOAT_COLOR', 'POINT').data.foreach_set('color', c.ravel()); plants.append(o)
            o.data.materials.clear(); o.data.materials.append(m['plant' if o in plants else 'black'])
        sc.view_settings.view_transform = 'Raw'; sc.view_settings.look = 'None'; sc.view_settings.exposure = 0; sc.cycles.use_denoising = False; sc.cycles.max_bounces = 0; sc.cycles.samples = 48; r.film_transparent = True; r.image_settings.color_mode = 'RGBA'; r.image_settings.color_depth = '16'; r.dither_intensity = 0; shot('sheet_all')
        for o in meshes: o.visible_camera = o in plants
        shot('sheet_plants'); return

    # every piece becomes objects of its own
    own = {}
    for name, p in PIECES.items():
        if name.startswith('fan') and name != 'fan00': own[name] = own['fan00']; continue
        got = own[name] = []
        for o in list(meshes):
            if not o.name.startswith(p['of']) or o.get('piece'): continue
            me = o.data; me.calc_loop_triangles(); n = len(me.loop_triangles); t = np.empty(n * 3, np.int32); me.loop_triangles.foreach_get('vertices', t); t = t.reshape(-1, 3); face = np.empty(n, np.int32); me.loop_triangles.foreach_get('polygon_index', face); P = points(o)
            if 'inside' not in p: o['piece'] = name; got.append(o); continue
            _, root = K.islands(P * 100, t); a = p['inside']; d = p.get('deep', (-99, 99)); u = see(P)[t]; y = P[:, 1][t]; pick = np.zeros(len(me.polygons), bool); order = np.argsort(root, kind='stable'); cut = np.flatnonzero(np.diff(root[order])) + 1
            for g in np.split(order, cut):
                q = u[g].reshape(-1, 2)
                if q[:, 0].min() >= a[0] and q[:, 1].min() >= a[1] and q[:, 0].max() <= a[2] and q[:, 1].max() <= a[3] and y[g].min() >= d[0] and y[g].max() <= d[1]: pick[face[g]] = True
            if not pick.any(): continue
            new = o.copy(); new.data = me.copy(); new.name = f'{o.name}/{name}'; [c.objects.link(new) for c in o.users_collection]; import bmesh
            for w, gone in ((o, pick), (new, ~pick)): b = bmesh.new(); b.from_mesh(w.data); b.faces.ensure_lookup_table(); bmesh.ops.delete(b, geom=[b.faces[i] for i in np.flatnonzero(gone)], context='FACES'); b.to_mesh(w.data); b.free()
            new['piece'] = name; got.append(new); meshes.append(new)
        Q = np.concatenate([see(points(o)) for o in got]); y = np.concatenate([points(o)[:, 1] for o in got]); p['box'] = [float(v) for v in (*Q.min(0), *Q.max(0))]; p['near'] = float(y.min()); print(name, [o.name for o in got], [round(v, 1) for v in p['box']], round(p['near'], 2))
    for i in range(1, 12): PIECES[f'fan{i:02d}'].update(box=[1984, 850, 2110, 874], near=PIECES['fan00']['near'])
    PIECES['fan00']['box'] = [1984, 850, 2110, 874]; json.dump({n: p['box'] for n, p in PIECES.items()}, open(f'{OUT}/boxes.json', 'w'))
    def only(f):
        for o in meshes: o.visible_camera = f(o)
    fan = own['fan00']; F = np.concatenate([points(o) for o in fan]); mid = [float((F[:, i].min() + F[:, i].max()) / 2) for i in (0, 1)]
    if what == 'ground':
        only(lambda o: not o.get('piece')); [shot(f'ground_{n}', b) for n, b in GROUNDS.items() if not names or n in names]; return
    r.film_transparent = True; r.image_settings.color_mode = 'RGBA'; from mathutils import Matrix
    for name, p in PIECES.items():
        if names and name not in names: continue
        x0, y0, x1, y1 = p['box']
        if what == 'alone':
            only(lambda o: o in own[name])
            for o in fan: o.matrix_world = Matrix.Translation((*mid, 0)) @ Matrix.Rotation(math.radians(p.get('turn', 0)), 4, 'Z') @ Matrix.Translation((-mid[0], -mid[1], 0))
            shot(f'alone_{name}', [int(x0) - 6, int(y0) - 6, int(x1) + 7, int(y1) + 7])
        elif p.get('front'): only(lambda o: not o.get('piece')); cam.data.clip_end = p['near'] - at[1] - .004; shot(f'front_{name}', [int(x0) - 24, int(y0) - 24, int(x1) + 25, int(y1) + 25])


if __name__ == '__main__':
    if sys.argv[1:2] == ['pack']: pack(sys.argv[2])
    else: a = sys.argv[sys.argv.index('--') + 1:]; draw(a[0], int(a[1]) if len(a) > 1 else 256, a[2].split(',') if len(a) > 2 else [])
