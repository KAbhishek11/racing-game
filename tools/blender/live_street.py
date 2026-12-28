"""What moves on the street (src/ui/places/street_live.ts): the sheet that says where the picture bends, and the pieces cut out of it. All of it comes from the scene of street.py; the picture itself stays as it is.
  OUT=<folder> tools/blend.sh tools/blender/live_street.py [sheet,ground,boats,small,gulls]   the unfinished parts to <folder>/raw
  python3 tools/blender/live_street.py pack <folder>                                          those to public/map/live_street.webp and live_street_bits.webp; prints the places for street_live.ts"""
import json, math, os, sys
import numpy as np
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.join(HERE, '../..'); W, H = 2560, 1440
WIND = .6 * H / 100   # how far, in pixels of the picture, the wind moves what is wholly red: `wind` in street_live.ts

# Pieces of the picture that are drawn again, in pixels: left, top, right, bottom.
BOXES = {'sea': (1270, 190, 2560, 700), 'swings': (225, 835, 430, 1000), 'cock': (1130, 180, 1210, 262), 'flag': (2100, 430, 2190, 500)}
# The sailing boats of street.py: where, how far turned, scale, and the box one of them fits in whichever way it is turned.
BOATS = {'big': (52, 90, .2, 1.4, (2150, 215, 2400, 440)), 'far': (4, 118, 2.6, 1.5, (1250, 205, 1450, 385)), 'moored': (27, 48, .6, 1.2, (1920, 270, 2170, 540))}
TURNS = {'big': (.2, .7, 1.2, 1.7, 2.25, 2.94), 'far': (2.6, 2.06, 1.57, 1.08, .54), 'moored': (.6,)}   # a boat goes about: every heading it is seen in, the one in the picture first
GLASS = {'big': (0, 2, 5), 'far': (0, 2, 4)}   # and the ones of these whose reflection is kept


# ================================================================ the second step, outside Blender
def pack(src):
    import cv2, re, types
    from PIL import Image
    road = types.ModuleType('street'); road.__file__ = os.path.join(HERE, 'street.py'); argv, sys.argv = sys.argv, ['']; code = open(road.__file__).read(); exec(compile(code[:code.index('\nimport bpy')], road.__file__, 'exec'), road.__dict__); sys.argv = argv
    out = os.path.join(ROOT, 'public/map'); pic = lambda n: np.asarray(Image.open(f'{src}/raw/{n}.png')).astype(np.float32); disc = lambda k: cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (2 * k + 1,) * 2); blur = lambda a, s: cv2.GaussianBlur(a, (0, 0), s); smooth = lambda t: (lambda q: q * q * (3 - 2 * q))(np.clip(t, 0, 1))
    raw = np.asarray(Image.open(os.environ.get('RAW', '/tmp/claude-502/me/cat/cat-pictures/f3/new/street/wide_lit.png')).convert('RGB')).astype(np.float32); was = np.clip(road.crisp(raw), 0, 255)

    # ---- the sheet
    s = cv2.imread(f'{src}/raw/sheet.png', -1).astype(np.float32) / 65535; d = cv2.imread(f'{src}/raw/depth.png', -1)[::2, ::2].astype(np.float32) / 65535; h, w = d.shape[:2]; red, sea = np.minimum(s[..., 2], .95), s[..., 1]; still, far = d[..., 1] > .5, d[..., 2] * 300; sky = d.max(-1) == 0; far[sky] = 1e4
    ring = lambda R: [(x, y, math.hypot(x, y)) for y in range(-R, R + 1) for x in range(-R, R + 1) if math.hypot(x, y) <= R]
    def near(a, x, y, v): o = np.full_like(a, v); o[max(0, y):h + min(0, y), max(0, x):w + min(0, x)] = a[max(0, -y):h + min(0, -y), max(0, -x):w + min(0, -x)]; return o
    # What sways takes along a rim of whatever lies behind it, but never of what stands in front; and close to that it comes to rest.
    reach = 2 + 10 * red; wide, deep = red.copy(), far.copy()
    for x, y, l in ring(12): a = near(red, x, y, 0) * (1 - smooth(l / near(reach, x, y, 1))); z = near(far, x, y, 1e4); ok = (z < far + .3) & (a > wide); wide[ok] = a[ok]; deep[ok] = z[ok]
    wide = blur(wide, 1.2); hold = np.ones_like(wide)
    for x, y, l in ring(12): ok = near(still.astype(np.float32), x, y, 0) * (near(far, x, y, 1e4) < deep + .3); hold = np.minimum(hold, np.where(ok > 0, smooth((l - 1) / (2 + 9 * wide)), 1))
    wide *= hold
    # Water: calmer near us than the engine would have it, and at rest where it meets anything that is not water.
    v = np.mgrid[0:h, 0:w][0] / h; size = (np.maximum(v - .135, .004) * .012 + .0009) * h * 1.6; land = (~((sea > .01) | (sky & (v < .137)))).astype(np.uint8); green = sea * smooth((cv2.distanceTransform(1 - land, cv2.DIST_L2, 5) - 1.5) / (1.5 + 1.5 * size)) * np.interp(v, [.135, .16, .5, .7, 1], [.7, 1, .9, .45, .4]); green[land > 0] = 0
    # Sky: it is drawn from as far as 2.5 % of the width to either side, and no hill may lie there.
    solid = ~sky; solid[:, [0, -1]] = False; X = np.arange(w)[None]; left = np.maximum.accumulate(np.where(solid, X, -999), 1); right = np.minimum.accumulate(np.where(solid, X, 9999)[:, ::-1], 1)[:, ::-1]; blue = np.clip(np.minimum(X - left, right - X) / (.027 * w), 0, 1); blue *= smooth(cv2.distanceTransform(sky.astype(np.uint8), cv2.DIST_L2, 5) / 9); blue = blur(blue.astype(np.float32), 2.) * sky
    # Nothing under the cat.
    nap = json.loads(re.search(r'= (\{.*\});', open(f'{ROOT}/src/ui/places/naps.ts').read(), re.S)[1])['street_wide']; yy, xx = np.mgrid[0:h, 0:w]; gap = np.hypot(np.maximum(np.maximum(nap[0] / 100 * w - xx, xx - (nap[0] + nap[2]) / 100 * w), 0), np.maximum(np.maximum(nap[1] / 100 * h - yy, yy - (nap[1] + nap[3]) / 100 * h), 0)); wide *= smooth((gap - 3) / 12)
    sheet = np.dstack([wide, green, blue]); sheet[sheet < .012] = 0; q = np.round(np.clip(sheet, 0, 1) * 255 / 6) * 6; Image.fromarray(q.astype(np.uint8)).save(f'{out}/live_street.webp', lossless=True, quality=100, method=6); print('sheet', os.path.getsize(f'{out}/live_street.webp') // 1000, 'KB')

    # ---- the pieces
    parts, at = [], {}
    def add(name, rgb, a, x, y):
        """rgb and a as big as each other, their corner at x, y of the picture. Only what can be seen is kept."""
        ys, xs = np.nonzero(a > .012); x0, x1, y0, y1 = xs.min(), xs.max() + 1, ys.min(), ys.max() + 1; col = rgb.copy(); hole = (a < .012).astype(np.uint8)
        col = np.where(hole[..., None] > 0, cv2.inpaint(np.clip(rgb, 0, 255).astype(np.uint8), hole, 3, cv2.INPAINT_TELEA).astype(np.float32), rgb) if hole.any() and min(hole.shape) < 260 else col   # no dark rim when the browser scales it
        parts.append((name, np.dstack([np.clip(col, 0, 255), np.clip(a, 0, 1) * 255])[y0:y1, x0:x1])); at[name] = [int(x + x0), int(y + y0), int(x1 - x0), int(y1 - y0)]
    # The ground behind them, wherever a piece has been taken away.
    clean = raw.copy(); touched = np.zeros((H, W), np.float32)
    def ground(box, mask):
        x, y, x1, y1 = BOXES[box]; m = np.zeros((H, W), np.float32); m[y:y1, x:x1] = mask; g = np.zeros_like(raw); g[y:y1, x:x1] = pic(f'ground_{box}')[..., :3]; clean[:] = clean * (1 - m[..., None]) + g * m[..., None]; return m
    def seen(name, box, grow):  # where a piece was, softly edged
        x, y, x1, y1 = box; m = np.zeros((H, W), np.float32); m[y:y1, x:x1] = (pic(name)[..., 3] > 3); return blur(cv2.dilate(m, disc(grow)), grow * .4)
    spots = {}
    for n in BOATS:
        m = seen(f'{n}_0', BOATS[n][4], 6); x, y, x1, y1 = BOXES['sea']
        if n == 'big': c = np.zeros((H, W), np.float32); c[395:672, 2192:2346] = 1; m = np.maximum(m, blur(c, 4))   # its reflection
        if n == 'moored': m[440:] = 0; m[:, :1960] = 0   # below that the house stands before it
        spots[n] = ground('sea', m[y:y1, x:x1])
    for b, ns in (('swings', ('swing0', 'swing1')), ('cock', ('cock',)), ('flag', ('flag',))): x, y, x1, y1 = BOXES[b]; spots[b] = ground(b, np.max([seen(n, BOXES[b], 4) for n in ns], 0)[y:y1, x:x1])
    empty = np.clip(road.crisp(clean), 0, 255); Image.fromarray(empty.astype(np.uint8)).save(f'{src}/empty.png')
    for n, m in spots.items(): a = np.clip(blur(cv2.dilate((m > .004).astype(np.float32), disc(3)), 1.5) * 1.02, 0, 1); a[m > .004] = np.maximum(a[m > .004], .999 * (m[m > .004] > .02)); add('g_' + n, empty, a, 0, 0)
    def stand(n, box):
        """A piece in the finish of the picture: what has to lie over the finished ground so that the finished whole comes out."""
        x, y, x1, y1 = box; p = pic(n); a = p[..., 3:] / 255; full = clean.copy(); full[y:y1, x:x1] = full[y:y1, x:x1] * (1 - a) + p[..., :3] * a; flat = np.zeros_like(raw); flat[y:y1, x:x1] = p[..., :3]; F = np.clip(road.crisp(full), 0, 255)[y:y1, x:x1]; G = empty[y:y1, x:x1]; own = np.clip(road.grade(flat)[y:y1, x:x1], 0, 255); c = np.where(a > .25, (F - (1 - a) * G) / np.maximum(a, .25), own); return np.clip(c, 0, 255), a[..., 0]
    for n in BOATS:
        for i in range(len(TURNS[n])):
            c, a = stand(f'{n}_{i}', BOATS[n][4]); p = pic(f'{n}_{i}'); low = np.nonzero(a.max(1) > .05)[0].max(); keel = (p[..., 0] > 1.45 * p[..., 2]) & (p[..., 3] > 3); keel[:low - 16] = False   # the brown foot of the hull is under water
            for q in range(a.shape[1]):
                k = np.nonzero(keel[:, q])[0]
                if len(k): a[k.min() - 2:, q] = 0; a[k.min() - 3, q] *= .6
            add(f'{n}{i}', c, a, *BOATS[n][4][:2])
            if n == 'moored': continue
            # the reflection: only what it changes in the water
            x, y, x1, y1 = BOATS[n][4]; y, y1 = y + 130, y1 + 130; flat = np.zeros_like(raw); flat[y:y1, x:x1] = pic(f'{n}_glass')[..., :3]; G = np.clip(road.grade(flat)[y:y1, x:x1], 0, 255); flat[y:y1, x:x1] = pic(f'{n}_glass_{i}')[..., :3]; F = np.clip(road.grade(flat)[y:y1, x:x1], 0, 255)
            keel = (F[..., 0] - F[..., 2]) - (G[..., 0] - G[..., 2]) > 14; keel[70:] = False
            for q in range(F.shape[1]):   # the same brown foot shows here: the water below it instead
                k = np.nonzero(keel[:, q])[0]
                if len(k): F[max(0, k.min() - 8):k.max() + 4, q] = F[k.max() + 4, q]
            e = blur(F, 1.) - blur(G, 1.); a = np.clip((np.abs(e).max(-1) - 1.5) / 34, 0, 1); a = blur(a, 1.2); foot = next(at[k] for k in at if k == f'{n}{i}'); foot = foot[1] + foot[3] - y; rows = np.arange(len(a)); a *= (smooth((rows - foot + 14) / 4) * (1 - smooth((rows - foot - (62 if n == 'big' else 40)) / (45 if n == 'big' else 30))))[:, None]; hull = pic(f'{n}_{i}')[..., 3]; low = np.nonzero(hull.max(1) > 12)[0].max(); a *= blur(cv2.dilate((hull[low - 18:low].max(0) > 12).astype(np.float32)[None], np.ones((1, 7), np.uint8)), 1.5); c = G + e / np.maximum(a, .12)[..., None]
            if i in GLASS[n]: add(f'{n}_glass{i}', c, a, x, y)
    for n, b in (('swing0', 'swings'), ('swing1', 'swings'), ('cock', 'cock'), ('flag', 'flag')): c, a = stand(n, BOXES[b]); add(n, c, a, *BOXES[b][:2])
    for i in (0, 1): c, a = stand(f'gull_{i}', (1960, 1, 2160, 120)); add(f'gull{i}', c, a, 1960, 1)
    # Which way round they fit on one sheet: tall ones first, in rows.
    order = sorted(parts, key=lambda p: -p[1].shape[0]); wide_ = 1100; x = y = row = 0; place = {}
    for n, p in order:
        ph, pw = p.shape[:2]
        if x + pw > wide_: x, y, row = 0, y + row + 6, 0
        place[n] = (x, y); x += pw + 6; row = max(row, ph)
    A = np.zeros((y + row, wide_, 4), np.float32)
    for n, p in parts: x, y = place[n]; A[y:y + p.shape[0], x:x + p.shape[1]] = p
    im = Image.fromarray((A + .5).clip(0, 255).astype(np.uint8))
    for q in (92, 88, 84, 80, 75):
        im.save(f'{out}/live_street_bits.webp', quality=q, alpha_quality=90, method=6)
        if os.path.getsize(f'{out}/live_street_bits.webp') < 190000: break
    print('pieces', im.size, 'quality', q, os.path.getsize(f'{out}/live_street_bits.webp') // 1000, 'KB')
    # What the far boats go behind: the outline of the open water and sky round them.
    D = cv2.imread(f'{src}/raw/depth.png', -1)[..., 2].astype(np.float32) / 65535 * 300; D[cv2.imread(f'{src}/raw/depth.png', -1).max(-1) == 0] = 1e4; holes = {}
    for n, (x, y, x1, y1), deep, seed in (('far', (1240, 190, 1780, 500), 100, (1500, 300)), ('moored', (1960, 250, 2160, 440), 80, (2080, 300))):
        o = (D[y:y1, x:x1] > deep).astype(np.uint8); o = cv2.morphologyEx(cv2.morphologyEx(o, cv2.MORPH_CLOSE, disc(2)), cv2.MORPH_OPEN, disc(2)); l = cv2.connectedComponents(o)[1]; o = (l == l[seed[1] - y, seed[0] - x]).astype(np.uint8); c = max(cv2.findContours(o, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_NONE)[0], key=cv2.contourArea); c = cv2.approxPolyDP(c, 1.1, True)[:, 0]; holes[n] = [[round((px + x + .5) / W * 100, 2), round((py + y + .5) / H * 100, 2)] for px, py in c.tolist()]; print(n, len(c), 'corners')
    r = lambda v: f'{v:.3f}'.rstrip('0').rstrip('.'); cut = ', '.join(f"{n}: [[{', '.join(str(v) for v in (*place[n], *at[n][2:]))}], [{r(at[n][0] / W * 100)}, {r(at[n][1] / H * 100)}, {r(at[n][2] / W * 100)}, {r(at[n][3] / H * 100)}]]" for n, _ in parts)
    mast = {n: [round((BOATS[n][4][0] + float(np.nonzero(p[np.nonzero(p.max(1) > 90)[0].min() + 4] > 90)[0].mean()) + .5) / W * 100, 3) for p in (pic(f'{n}_{i}')[..., 3] for i in range(len(TURNS[n])))] for n in ('big', 'far')}; print(mast)
    f = f'{ROOT}/src/ui/places/street_live.ts'; t = open(f).read(); t = re.sub(r'const MAST = \{.*?\};', lambda _: 'const MAST = { ' + ', '.join(f'{n}: {json.dumps(p)}' for n, p in mast.items()) + ' };', t, flags=re.S); t = re.sub(r'const CUT = \{.*?\} satisfies', lambda _: f'const CUT = {{ {cut} }} satisfies', t, flags=re.S); t = re.sub(r'const OPEN = \{.*?\} satisfies', lambda _: 'const OPEN = { ' + ', '.join(f'{n}: {json.dumps(p)}' for n, p in holes.items()) + ' } satisfies', t, flags=re.S); open(f, 'w').write(t)
    # At rest nobody may see that anything was cut out.
    now = was.copy()
    for n in ['g_' + k for k in spots] + ['big_glass0', 'far_glass0', 'big0', 'far0', 'moored0', 'swing0', 'swing1', 'cock', 'flag']:
        x, y = place[n]; px, py, pw, ph = at[n]; p = A[y:y + ph, x:x + pw]; a = p[..., 3:] / 255; k = n.rstrip('0').replace('_glass', '') if not n.startswith('g_') else ''
        if k in holes: m = np.zeros((H, W), np.float32); cv2.fillPoly(m, [np.round(np.array(holes[k]) / 100 * (W, H) - .5).astype(np.int32)], 1); a = a * m[py:py + ph, px:px + pw, None]
        now[py:py + ph, px:px + pw] = now[py:py + ph, px:px + pw] * (1 - a) + p[..., :3] * a
    e = np.abs(now - was).max(-1); Image.fromarray(now.clip(0, 255).astype(np.uint8)).save(f'{src}/rest.png'); Image.fromarray(np.clip(e * 6, 0, 255).astype(np.uint8)).save(f'{src}/rest_off.png')
    for n in spots: x, y, pw, ph = at['g_' + n]; q = e[y:y + ph, x:x + pw]; print(f'{n}: off by {q.mean():.2f} on average, {np.percentile(q, 99):.0f} at the worst hundredth, of 255')


if sys.argv[1:2] == ['pack']: pack(sys.argv[2]); sys.exit()

# ================================================================ in Blender
import bpy, time
from mathutils import Matrix, Vector
sys.path.insert(0, HERE); sys.dont_write_bytecode = True; arg = sys.argv[sys.argv.index('--') + 1:]; WHAT = (arg[0] if arg else 'sheet,ground,boats,small,gulls').split(','); OUT = os.environ.get('TMPDIR', '/tmp') + '/raw'; os.makedirs(OUT, exist_ok=True)
argv, sys.argv = sys.argv, ['']; import street as ST; sys.argv = argv
V = ST.VIEWS['wide']; bpy.ops.wm.read_factory_settings(use_empty=True); ST.build(V); ST.light(V, 128); sc = bpy.context.scene; r = sc.render; r.resolution_x, r.resolution_y = W, H; sc.cycles.adaptive_threshold = .008; r.use_border = r.use_crop_to_border = True
SITES = [Matrix.Translation((x, y, 0)) @ Matrix.Rotation(math.radians(a), 4, 'Z') @ Matrix.Scale(k, 4) for x, y, a, k in V['houses']]; base = lambda o: o.name.split('.')[0]; verts = lambda o: np.array([v.co for v in o.data.vertices]).reshape(-1, 3)

def draw(name, box, spp=128):
    x, y, x1, y1 = box; w, h = x1 - x, y1 - y; e = .01; r.border_min_x, r.border_max_x, r.border_min_y, r.border_max_y = (x + e) / W, (x + w + e) / W, (H - y - h + e) / H, (H - y + e) / H; sc.cycles.samples = spp; r.filepath = f'{OUT}/{name}.png'; r.image_settings.color_mode = 'RGBA' if r.film_transparent else 'RGB'; t = time.time(); bpy.ops.render.render(write_still=True); print(f'{name}: {time.time() - t:.1f} s', flush=True)
def lift(name, test):
    """Takes a thing out of the scene and gives it back as objects of its own. What is left behind keeps its shape and its order, only far below the ground: so no colour that goes by the order of the parts changes."""
    got = []
    for o in [o for o in bpy.data.objects if o.type == 'MESH' and not o.parent and not o.get('piece') and o.name in sc.collection.objects]:
        v = verts(o); ok = test(base(o), v)
        if ok is None or not ok.any(): continue
        c = o.copy(); c.data = o.data.copy(); sc.collection.objects.link(c); c['piece'] = name; got.append(c)
        for q, m in ((o, ok), (c, ~ok)): a = v.copy(); a[m, 2] -= 400; q.data.vertices.foreach_set('co', a.ravel()); q.data.update()
    print(name, [(base(o), int((verts(o)[:, 2] > -100).sum())) for o in got], flush=True); return got
at_site = lambda i, v: (np.c_[v, np.ones(len(v))] @ np.array(SITES[i].inverted()).T)[:, :3]
P = {n: lift(n, lambda b, v, q=(x, y, k): (np.hypot(v[:, 0] - q[0], v[:, 1] - q[1]) < 4.5 * q[2]) & (v[:, 2] > -2) if b in ('white', 'deck', 'wood', 'sail') else None) for n, (x, y, _, k, _) in BOATS.items()}
def swing(x0, x1):
    M = np.array((SITES[0] @ Matrix.Translation((-4.4, -.55, 0)) @ Matrix.Rotation(.12, 4, 'Z')).inverted())
    def f(b, v): q = (np.c_[v, np.ones(len(v))] @ M.T)[:, :3]; return (q[:, 0] > x0) & (q[:, 0] < x1) & (np.abs(q[:, 1]) < .9) & (q[:, 2] > .2) & (q[:, 2] < (2.1 if b == 'iron' else 1.6)) if b in ('iron', 'yellow', 'cyan') else None
    return f
P['swing0'], P['swing1'] = lift('swing0', swing(-.95, 0)), lift('swing1', swing(0, .95))
top = max(verts(o)[:, 2].max() for o in bpy.data.objects if o.type == 'MESH' and base(o) == 'brass'); P['cock'] = lift('cock', lambda b, v: v[:, 2] > top - .6 if b == 'brass' else None)
P['flag'] = lift('flag', lambda b, v: (lambda q: (q[:, 0] > 4.61) & (q[:, 0] < 5.6) & (np.abs(q[:, 1] + .65) < .12) & (q[:, 2] > 5.3) & (q[:, 2] < 6))(at_site(2, v)) if b in ('cyan', 'foam') else None)
def show(names, camera=True, holdout=False):
    """Only these pieces are there. camera=False: they are seen in the water alone; holdout: everything else hides them as it does in the picture, but is not drawn itself."""
    for n, os_ in P.items():
        for o in os_: o.hide_render = n not in names; o.visible_camera = camera
    for o in bpy.data.objects:
        if o.type in ('MESH',) and not o.get('piece'): o.is_holdout = holdout
def alone(on, sea=False):
    """Only the pieces are seen, on nothing; with `sea` on open water, as if no house or tree stood in front of it. The light stays as it is."""
    r.film_transparent = on and not sea
    for o in bpy.data.objects:
        if o.type == 'MESH' and not o.get('piece'): o.visible_camera = not on or (sea and base(o) == 'sea')

if 'ground' in WHAT: show([]); [draw(f'ground_{n}', b, 160) for n, b in BOXES.items()]
if 'boats' in WHAT:
    for n, (x, y, a, k, box) in BOATS.items():
        glass = (box[0], box[1] + 130, box[2], box[3] + 130)
        if n != 'moored': show([]); alone(True, True); draw(f'{n}_glass', glass, 192); alone(False)
        for i, t in enumerate(TURNS[n]):
            for o in P[n]: o.matrix_world = Matrix.Translation((x, y, 0)) @ Matrix.Rotation(t - a, 4, 'Z') @ Matrix.Translation((-x, -y, 0))
            show([n]); alone(True); draw(f'{n}_{i}', box, 192); alone(False)
            if n != 'moored': show([n], camera=False); alone(True, True); draw(f'{n}_glass_{i}', glass, 192); alone(False)
        for o in P[n]: o.matrix_world = Matrix.Identity(4)
if 'small' in WHAT:
    for n, b in (('swing0', 'swings'), ('swing1', 'swings'), ('cock', 'cock'), ('flag', 'flag')): show([n], holdout=True); r.film_transparent = True; draw(n, BOXES[b], 256); r.film_transparent = False
    show(list(P))
if 'gulls' in WHAT:
    def gull(x, y, z, turn, up=.0, k=1.):
        G = ST.G; G.clear()
        with ST.at(x, y, z, rz=turn, k=k, rx=up):
            ST.ball('foam', 0, 0, 0, .13, .8, 12); ST.lathe; ST.put('foam', [(.1, -.09, 0), (.1, .09, 0), (.36, 0, .02), (.1, 0, .1), (.1, 0, -.09)], [(0, 2, 3), (3, 2, 1), (1, 2, 4), (4, 2, 0)], 0, True); ST.cyl('orange', (.34, 0, .02), (.42, 0, 0), .02, .006, 6); ST.put('foam', [(-.05, -.09, 0), (-.05, .09, 0), (-.42, .12, .01), (-.42, -.12, .01), (-.05, 0, .09)], [(0, 4, 3), (4, 1, 2), (4, 2, 3), (0, 3, 2, 1)])
            for s in (-1, 1):
                A = [(.1, s * .05, .04), (-.1, s * .05, .04), (-.06, s * .5, .2), (.14, s * .48, .2), (-.12, s * .95, .16), (.02, s * .92, .17), (-.24, s * 1.22, .08)]; f = [(0, 1, 2, 3), (3, 2, 4, 5)]; put = ST.put; put('kerb', A, f if s > 0 else [q[::-1] for q in f]); put('iron', A, [(5, 4, 6)] if s > 0 else [(6, 4, 5)])
        before = set(bpy.data.objects); ST.take(None); new = [o for o in bpy.data.objects if o not in before]
        for o in new: o['piece'] = 'gull'
        return new
    show([])
    for i, (turn, up) in enumerate(((.35, -.12), (math.pi - .3, .12))): new = gull(25.4, 40, 16.05, turn, up, 1.5); P['gull'] = new; show(['gull']); alone(True); draw(f'gull_{i}', (1960, 1, 2160, 120), 256); alone(False); [bpy.data.objects.remove(o) for o in new]; P['gull'] = []


# ---------------------------------------------------------------- the sheet: every plant shines as strongly as it moves
if 'sheet' in WHAT:
    show([]); K = V['focal'] / 36 * W / WIND; made = {}
    for w in ('swing0', 'swing1', 'cock', 'flag'): P[w] = []
    def flat(name, build):
        if name in made: return made[name]
        m, N, L, n = ST.nodes('live_' + name); e = n('Emission'); L.new(e.outputs[0], N['Material Output'].inputs[0]); build(N, L, n, e); made[name] = m; return m
    def math_(n, L, op, a, b=None, c=None):
        q = n('Math', operation=op)
        for i, v in enumerate((a, b, c)):
            if v is None: continue
            if isinstance(v, (int, float)): q.inputs[i].default_value = v
            else: L.new(v, q.inputs[i])
        return q.outputs[0]
    def shine(n, L, e, red=0., green=0., still=0.):
        """First picture: red wind, green water. Second: how far off, still or not, plant or not."""
        c = n('CombineColor'); mode = n('Value'); mode.name = 'mode'; d = n('CameraData').outputs['View Z Depth']; x = n('Mix', data_type='RGBA'); L.new(mode.outputs[0], x.inputs[0]); c2 = n('CombineColor'); L.new(math_(n, L, 'DIVIDE', d, 300.), c2.inputs[0]); c2.inputs[1].default_value = still; c2.inputs[2].default_value = 0 if isinstance(red, float) else 1
        if not isinstance(red, float): L.new(math_(n, L, 'MULTIPLY', math_(n, L, 'DIVIDE', red, d), K), c.inputs[0])
        if not isinstance(green, float): L.new(green, c.inputs[1])
        L.new(c.outputs[0], x.inputs[6]); L.new(c2.outputs[0], x.inputs[7]); L.new(x.outputs[2], e.inputs[0])
    def plant(name, tall, far, ease, k=1.):
        """Sways `far` metres at its top, `tall` metres above its foot."""
        def b(N, L, n, e): z = n('SeparateXYZ'); L.new(n('TexCoord').outputs['Object'], z.inputs[0]); t = math_(n, L, 'DIVIDE', z.outputs[2], tall); q = n('Clamp'); L.new(t, q.inputs[0]); q.inputs[2].default_value = 1.15; shine(n, L, e, math_(n, L, 'MULTIPLY', math_(n, L, 'POWER', q.outputs[0], ease), far * k))
        return flat(name, b)
    black = lambda: flat('black', lambda N, L, n, e: shine(n, L, e, still=1.)); land = lambda: flat('land', lambda N, L, n, e: shine(n, L, e))
    def sea(N, L, n, e): a = n('Attribute', attribute_name='c'); q = n('MapRange', interpolation_type='SMOOTHSTEP', i_1=.2, i_2=5.); L.new(a.outputs['Fac'], q.inputs[0]); shine(n, L, e, green=q.outputs[0])
    def byhand(N, L, n, e): shine(n, L, e, n('Attribute', attribute_name='sway').outputs['Fac'])
    KIND = {'oak1': (7.2, .15, 1.5), 'oak2': (6., .14, 1.5), 'oak3': (8.4, .17, 1.5), 'pop': (9.5, .2, 1.5), 'sh1': (1., .04, 1.2), 'sh2': (.8, .035, 1.2), 'sh3': (.9, .035, 1.2), 'hedge': (1.1, .022, 1.5), 'hedge2': (1.1, .022, 1.5)}
    # the plants in the gardens are one skin with everything of their material: they go by where they stand. Trees: site, u, v, height, reach, sway; what is not near one of them and not on the ground stands in a pot or a window box and stays still.
    TREES = [(0, -4.75, 3.45, 4.3, 1.9, .10, 0), (1, -4.3, 4.0, 3.6, 1.6, .08, 0), (2, 5.15, -2.6, 4.6, 2.6, .10, 1), (2, -3.2, 4.2, 4.2, 2.6, .10, 1), (2, 5.4, 3.8, 5.6, 2.6, .12, 1)]
    def sway(b, v):
        """Metres for every corner; None: nothing here grows."""
        i = int(np.argmin([np.hypot(v[:, 0].mean() - q[0], v[:, 1].mean() - q[1]) for q in V['houses']])); s = np.zeros(len(v)); green_ = b.startswith(('leaf', 'dark', 'f_', 'grass')); any_ = False
        for j, u0, v0, h, reach, far, palm in TREES:
            q = at_site(j, v); d = np.hypot(q[:, 0] - u0, q[:, 1] - v0); near = (d < reach) & (q[:, 2] > -.1) & (q[:, 2] < h + 1.6)
            if b in ('bark', 'dkwood'): near &= (d < 1.2) & ((q[:, 2] < h + .2) if palm else True); near &= q[:, 0] > -4.6 if j == 2 and u0 < 0 else True
            elif b in ('red', 'yellow', 'foam', 'cyan', 'orange') and j == 0: near = (np.hypot(q[:, 0] + 5.35, q[:, 1] - 2.35) < .75) & (q[:, 2] > 2.3) & (q[:, 2] < 4.7)   # the kite is caught in it
            elif not green_ or (palm and not b.startswith('leaf')): continue
            if not palm: near &= (q[:, 2] > 1.5) | (b == 'bark')
            else: near &= (q[:, 2] > h - 1.7) | (b == 'bark')
            if near.any(): any_ = True; t = np.clip(q[near, 2] / h, 0, 1.2); s[near] = far * t ** 1.6 + (.07 * np.clip(d[near] - .3, 0, 2) if palm and b.startswith('leaf') else 0)
        if green_:
            any_ = True
            for j in range(3): q = at_site(j, v); low = (np.abs(q[:, 0]) < 6.6) & (np.abs(q[:, 1]) < 5.4) & (q[:, 2] < 1.45) & (s == 0); s[low] = .035 * np.clip(q[low, 2], 0, 1.2) ** 1.1 + (.010 if b == 'grass' else 0)
        return s if any_ else None
    for o in list(bpy.data.objects):
        if o.type != 'MESH': continue
        b = base(o); b = b.replace('_field', ''); field = bool(o.parent and o.parent.type == 'MESH')
        if o.name not in sc.collection.objects: continue
        if b in KIND: h, far, e = KIND[b]; m = plant(b + ('_far' if field else ''), h, far, e, 3.6 if field else 1.)
        elif b.startswith('tuft'): m = plant('tuft', .1, .013, .15)
        elif b.startswith('dune'): m = plant('dune', .5, .07, .8)
        elif b.startswith('daisy'): m = plant('daisy', .13, .016, .3)
        elif b == 'sea': m = flat('sea', sea)
        elif b in ('ground', 'hills', 'islet'): m = land()
        else:
            s = None if o.parent or o.get('piece') or len(o.data.vertices) == 0 else sway(b, verts(o))
            if s is not None and s.any(): a = o.data.attributes.new('sway', 'FLOAT', 'POINT'); a.data.foreach_set('value', s.astype(np.float32)); m = flat('byhand', byhand)
            else: m = black()
        for slot in o.material_slots: slot.link = 'OBJECT'; slot.material = m
    sc.view_settings.view_transform = 'Raw'; sc.view_settings.look = 'None'; sc.view_settings.exposure = 0; sc.camera.data.dof.use_dof = False; sc.world.node_tree.nodes['Background'].inputs[1].default_value = 0; c = sc.cycles; c.use_denoising = False; c.use_adaptive_sampling = False; c.max_bounces = 0; c.sample_clamp_direct = 0; r.image_settings.color_depth = '16'; r.use_border = False; r.resolution_x, r.resolution_y = 1280, 720
    for o in bpy.data.objects:
        if o.type == 'LIGHT': o.hide_render = True
    def shot(name, spp): c.samples = spp; r.filepath = f'{OUT}/{name}.png'; t = time.time(); bpy.ops.render.render(write_still=True); print(f'{name}: {time.time() - t:.1f} s', flush=True)
    r.image_settings.color_mode = 'RGB'; shot('sheet', 48); [setattr(m.node_tree.nodes['mode'].outputs[0], 'default_value', 1.) for m in made.values()]; c.pixel_filter_type = 'BOX'; c.filter_width = .01; r.resolution_x, r.resolution_y = W, H; shot('depth', 1)
