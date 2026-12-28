"""What moves in the picture of the Family Home, public/map/family.webp: the sheet live_family.webp (where the wind bends it), the cut-out pieces live_family_bits.webp and the list src/ui/places/family_live.ts.
  OUT=<folder> tools/blend.sh tools/blender/live_family.py scene           builds the scene of dollhouse_family.py once and keeps it as <folder>/family.blend, with a list of its loose parts
  OUT=<folder> tools/blend.sh tools/blender/live_family.py cut [names]     every moving piece alone, and the picture behind it without any of them, into <folder>/cut
  OUT=<folder> tools/blend.sh tools/blender/live_family.py wind            how far every leaf goes in the wind, and how far away everything is
  python3 tools/blender/live_family.py pack <folder>                       makes the three files of them
It starts from the unfinished picture with the cat in it, left by cat_pictures.py in RAW (family_wide.png)."""
import json, math, os, sys
import numpy as np
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.join(HERE, '../..'); RAW = os.environ.get('RAW', '/tmp/claude-502/new/map-sound/cat/new')
W, H = 2560, 1440

# ================================================================ the second step, outside Blender
CAT = (36.0156, 72.8472, 9.1016, 7.8472)        # where she sleeps, in hundredths, as in naps.ts: nothing may move there
TOP = dict(biplane=370, balloon=370, star1=370, star2=370, star3=370, star4=370, star5=370, dining_lamp=719, kitchen_lamp1=719, kitchen_lamp2=719, garage_lamp1=830, garage_lamp2=830, cord=830)    # upper edge of what one sees of a room: a cord ends there, however far it goes on behind the wall

def sheet(src):
    """The wind and the clouds, 1280 x 720."""
    import cv2
    from PIL import Image
    red = np.asarray(Image.open(f'{src}/cut/sway.png')).astype(np.float32) / 65535; far = np.asarray(Image.open(f'{src}/cut/far.png')).astype(np.float32) / 65535 * 120; h, w = red.shape; far[far < .01] = 999; red[red < .006] = 0
    roll = lambda a, dx, dy, fill: cv2.warpAffine(a, np.float32([[1, 0, dx], [0, 1, dy]]), (w, h), borderMode=cv2.BORDER_CONSTANT, borderValue=fill)
    # a little past the leaves, but only over what lies behind them; and near something still in front never further than there is room
    R = 8; wide = red.copy(); room = np.full((h, w), 99., np.float32); ring = sorted((math.hypot(x, y), x, y) for x in range(-13, 14) for y in range(-13, 14) if 0 < math.hypot(x, y) <= 13)
    outside = np.ones((h, w), bool); outside[180:500, 236:804] = False; red[~outside] *= .7      # in a room there is always something close behind that would bend along
    out = np.zeros_like(red); depth = far.copy()
    for d, x, y in ring:
        if d > R: break
        r, f = roll(red, x, y, 0), roll(far, x, y, 999); k = r * min(1, 1.25 - d / R); yes = (f < far - .5) & (k > out) & (k > red) & (outside | (d < 2.3)); out[yes] = k[yes]; depth[yes] = np.minimum(depth, f)[yes]
    wide = np.maximum(red, out)
    for d, x, y in ring:
        r, f = roll(red, x, y, 0), roll(far, x, y, 999); hit = (r < .004) & (f < depth - .25) & (f < 900); room[hit] = np.minimum(room[hit], d)
    most = np.clip((room - 4.5) / 8, 0, 1); red = np.minimum(wide, most); red = np.minimum(cv2.GaussianBlur(red, (0, 0), 1.3), np.clip((room - 4) / 8, 0, 1)); red[(wide <= 0) & (red < .02)] = 0
    y, x = np.mgrid[0:h, 0:w]; x, y = x / w * 100, y / h * 100; l, t, bw, bh = CAT; gap = np.hypot(np.maximum(np.maximum(l - x, x - l - bw), 0) * 16, np.maximum(np.maximum(t - y, y - t - bh), 0) * 9) / 16; red *= np.clip((gap - .3) / 1.2, 0, 1)
    sky = ((far > 900) & (red < .012)).astype(np.uint8); sky[:, [0, -1]] = 0; blue = np.clip((cv2.distanceTransform(sky, cv2.DIST_L2, 5) - 4) / 44, 0, 1); blue = cv2.GaussianBlur(blue, (0, 0), 2) * (red < .012)
    a = np.dstack([red, red * 0, blue]); f = f'{ROOT}/public/map/live_family.webp'; Image.fromarray((a * 255 + .5).astype(np.uint8)).save(f, lossless=True, quality=100, method=6); print('sheet', os.path.getsize(f) // 1000, 'KB'); return a

def pack(src):
    import cv2
    from PIL import Image, ImageFilter
    info = json.load(open(f'{src}/cut/info.json')); P = info['at']; pic = lambda f: np.asarray(Image.open(f)).astype(np.float32); sheet(src)
    # the finish of dollhouse.py, with the glow and the dark corners of the whole picture, so that a small piece fits to the grain
    raw = pic(f'{RAW}/family_wide.png')[..., :3]; j = json.load(open(f'{RAW}/family_wide.json')); hot = Image.fromarray((np.clip((raw / 255 - .72) / .28, 0, 1) ** 1.5 * 255).astype(np.uint8)); g = sum(np.asarray(hot.filter(ImageFilter.GaussianBlur(r))).astype(np.float32) / 255 * .10 for r in (14, 60)); g = np.clip(g * j['glow'], 0, 1) * np.array((1, .82, .6), np.float32)
    y, x = np.mgrid[0:H, 0:W].astype(np.float32); x, y = x / W * 2 - 1, y / H * 2 - 1; v = np.clip(1 - j['vignette'] * np.clip(np.abs(x) ** 2.6 + np.abs(y) ** 2.6 * .55, 0, 1.4), 0, 1)[..., None]; fine = lambda a, b=(slice(None), slice(None)): (1 - (1 - a / 255) * (1 - g[b])) * v[b] * 255
    bare = raw.copy()
    for n in info:
        f = f'{src}/cut/{n}_ground.png'
        if os.path.exists(f): x, y, w, h = info[n]['box']; bare[y:y + h, x:x + w] = pic(f)[..., :3]
    A, B = fine(raw), fine(bare)                       # the picture, and the picture without anything that moves
    part = lambda n: (slice(info[n]['box'][1], info[n]['box'][1] + info[n]['box'][3]), slice(info[n]['box'][0], info[n]['box'][0] + info[n]['box'][2]))
    S = {}                                             # name: x, y, colours 0..255, alpha 0..1
    def cut(n, top=0):
        q = pic(f'{src}/cut/{n}.png'); b = part(n); c, a = fine(q[..., :3], b), q[..., 3] / 255; x, y = info[n]['box'][:2]; a[a < .012] = 0
        if top > y: a[:top - y] = 0; a[top - y] *= .5
        S[n] = [x, y, c, a]
    front = ['blade_f', 'blade_b', 'jupiter_arm', 'jupiter', 'saturn_arm', 'saturn', 'mars_arm', 'mars', 'blade_r', 'blade_l', 'ladle', 'chick', 'swing', 'vacuum']
    for n in [*TOP, *front, 'sun', 'hub']: cut(n, TOP.get(n, 0))
    # the blades end inside the middle of the fan, where it is dark
    for n, k in (('blade_r', 1), ('blade_l', -1)): x, y, c, a = S[n]; a[:, (np.arange(a.shape[1]) + x - P['fan'][0]) * k < 11] = 0
    # the swing goes up behind the beam, which leans a little: only what the picture shows of it
    x, y, c, a = S['swing']; b = part('swing'); d = a[..., None] * (c - B[b]); see = cv2.blur((d * (A[b] - B[b])).sum(-1), (7, 3)) / np.maximum(cv2.blur((d * d).sum(-1), (7, 3)), 1); see = np.clip(see, 0, 1); see[34:] = 1; a *= see
    # the colours of the picture itself where a piece is the only one there
    cover = np.zeros((H, W), np.float32)
    for n in S: cover[part(n)] += S[n][3] > .02
    for n in S:
        if n in ('hub', 'vacuum'): continue
        x, y, c, a = S[n]; b = part(n); k = (np.clip((a - .15) / .25, 0, 1) * (cover[b] == 1))[..., None]; k[:, (np.arange(k.shape[1]) + x > 1024) & n.startswith('saturn')] = 0   # Saturn: not the wall before it
        want = (A[b] - (1 - a[..., None]) * B[b]) / np.maximum(a, .05)[..., None]; S[n][2] = c + np.clip(want - c, -110, 110) * k
    # the middle of the fan has a dark spot, hidden by the blade that points at us: painted over from the left and the right
    x, y, c, a = S['hub']; l, r, t = 1358 - x, 1371 - x, 452 - y; f = np.linspace(0, 1, r - l + 1)[None, :, None]; c[t:t + 10, l:r + 1] = c[t:t + 10, l][:, None] * (1 - f) + c[t:t + 10, r][:, None] * f
    def shade(a, all, none):
        """The piece with what it does to the floor: its shadow, and its mirror image in the polish."""
        d = cv2.GaussianBlur(np.abs(all - none).max(-1), (0, 0), .6); t = np.maximum(a, np.clip((d - 5) / 70, 0, 1) * (cv2.dilate((a > .5).astype(np.uint8), np.ones((9, 13), np.uint8)) > 0)); return np.clip((all - (1 - t[..., None]) * none) / np.maximum(t, .05)[..., None], 0, 255), t
    x, y, c, a = S['vacuum']; b = part('vacuum'); S['vacuum'][2:] = shade(a, fine(pic(f'{src}/cut/vacuum_all.png')[..., :3], b), B[b])
    # Saturn hangs half behind the wall between the rooms: a strip of that wall, to lie over it
    x, y, w, h = info['saturn']['box']; e = 1020; col = np.zeros(60, np.float32); bb = (slice(y, y + h), slice(e, e + 37)); q = S['saturn']; sat = q[3][:, e - x:e - x + 37]
    d = sat[..., None] * (fine(pic(f'{src}/cut/saturn.png')[..., :3], part('saturn'))[:, e - x:e - x + 37] - B[bb]); seen = (d * (A[bb] - B[bb])).sum((0, 2)) / np.maximum((d * d).sum((0, 2)), 1); hide = np.clip((.75 - seen) / .6, 0, 1); hide[:6] = 0; first = int(np.argmax(hide > .9)); hide[first:] = 1; hide = np.maximum.accumulate(hide); left = B[bb][:, max(0, first - 6)][:, None]; f = hide[None, :, None]; S['wall'] = [e, y, np.clip((B[bb] - (1 - f) * left) / np.maximum(f, .15), 0, 255), np.repeat(f[..., 0], h, 0)]
    # the ground: what is behind each of them, a little wider than they are and running out softly
    m = np.zeros((H, W), np.uint8)
    for n in S:
        if n in ('hub', 'sun', 'wall'): continue
        x, y, c, a = S[n]; h, w = a.shape; m[y:y + h, x:x + w] |= (a > .012).astype(np.uint8)
    m = cv2.dilate(m, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (9, 9))); soft = np.clip(cv2.GaussianBlur(cv2.dilate(m, np.ones((5, 5), np.uint8)).astype(np.float32), (0, 0), 1.6), 0, 1); soft[m > 0] = np.maximum(soft[m > 0], .995); join = cv2.dilate((soft > .004).astype(np.uint8), np.ones((3, 3), np.uint8)); k, _, st, _ = cv2.connectedComponentsWithStats(join)
    grounds = []
    for i in range(1, k): x, y, w, h = st[i][:4]; n = f'ground{i}'; S[n] = [int(x), int(y), B[y:y + h, x:x + w], soft[y:y + h, x:x + w]]; grounds.append(n)
    # every piece as small as can be, and all of them side by side
    for n, (x, y, c, a) in S.items(): ys, xs = np.nonzero(a > .008); x0, x1, y0, y1 = xs.min(), xs.max() + 1, ys.min(), ys.max() + 1; S[n] = [x + int(x0), y + int(y0), c[y0:y1, x0:x1], a[y0:y1, x0:x1]]
    wide = 700; at = {}; cx = cy = row = 2
    for n in sorted(S, key=lambda n: -S[n][3].shape[0]):
        h, w = S[n][3].shape
        if cx + w + 2 > wide: cx, cy, row = 2, cy + row + 4, 0
        at[n] = (cx, cy, w, h); cx += w + 4; row = max(row, h)
    atlas = np.zeros((cy + row + 2, wide, 4), np.float32)
    for n, (x, y, w, h) in at.items(): c, a = S[n][2:]; atlas[y:y + h, x:x + w] = np.dstack([c, a * 255])
    # the colour goes on past the edge of each piece, or its rim would turn dark
    a = atlas[..., 3:] / 255; k = (a > .25).astype(np.float32); num = cv2.GaussianBlur(atlas[..., :3] * k, (0, 0), 2.5); den = cv2.GaussianBlur(k[..., 0], (0, 0), 2.5)[..., None]; atlas[..., :3] = np.where((a < .02) & (den > .001), num / np.maximum(den, .001), atlas[..., :3])
    f = f'{ROOT}/public/map/live_family_bits.webp'; im = Image.fromarray(np.clip(atlas + .5, 0, 255).astype(np.uint8)); im.save(f'{src}/bits.png'); q = 90; im.save(f, quality=q, alpha_quality=95, method=6, exact=False, use_sharp_yuv=True); print('bits', im.size, len(S), 'pieces', os.path.getsize(f) // 1000, 'KB')
    write(S, at, grounds, P)
    # at rest it has to be the picture again
    Z = pic(f'{ROOT}/public/map/family.webp')[..., :3]; got = Z.copy(); bits = pic(f)
    for n in [*grounds, *REST]: x, y = S[n][:2]; u, t, w, h = at[n]; q = bits[t:t + h, u:u + w]; a = q[..., 3:] / 255; got[y:y + h, x:x + w] = got[y:y + h, x:x + w] * (1 - a) + q[..., :3] * a
    d = np.abs(got - Z).max(-1); s = m > 0; print('at rest: mean difference %.2f, 99 of 100 below %.0f' % (d[s].mean(), np.percentile(d[s], 99))); Image.fromarray(got.astype(np.uint8)).save(f'{src}/rest.png'); Image.fromarray(np.clip(d * 6, 0, 255).astype(np.uint8)).save(f'{src}/rest_diff.png')

# what lies over what, from the back to the front, when nothing moves
REST = ['swing', 'biplane', 'jupiter_arm', 'jupiter', 'saturn_arm', 'saturn', 'wall', 'sun', 'mars_arm', 'mars', 'star3', 'star2', 'star4', 'star5', 'blade_b', 'hub', 'blade_r', 'blade_l', 'blade_f', 'balloon', 'star1', 'dining_lamp', 'chick', 'ladle', 'kitchen_lamp1', 'kitchen_lamp2', 'vacuum', 'garage_lamp1', 'garage_lamp2', 'cord']

def write(S, at, grounds, P):
    """The table of the pieces at the head of src/ui/places/family_live.ts; how they move is written there by hand."""
    import re
    top = lambda n: (S[n][0] + S[n][3].shape[1] / 2, S[n][1])
    hang = dict(swing=P['swing'], jupiter=P['jupiter'], mars=P['mars'], saturn=P['saturn'], jupiter_arm=P['pole'], mars_arm=P['pole'], saturn_arm=P['pole'], chick=(S['chick'][0] + S['chick'][3].shape[1] * .4, S['chick'][1] + S['chick'][3].shape[0] - 1))
    def cord(n):
        """The middle of the highest rows of a piece: where its cord comes from."""
        x, y, c, a = S[n]; q = a[2:12].sum(0); return x + float((q * (np.arange(len(q)) + .5)).sum() / q.sum()), y
    rows = []
    for n in [*grounds, *[n for n in S if n not in grounds]]:
        x, y, c, a = S[n]; h, w = a.shape; l = f"  {n}: {{ src: {list(at[n])}, at: [{', '.join(f'{round(v, 3):g}' for v in (x / 25.6, y / 14.4, w / 25.6, h / 14.4))}]"; p = hang.get(n) or (cord(n) if n in ('biplane', 'balloon', 'ladle', 'cord', 'dining_lamp') or n.startswith(('star', 'kitchen', 'garage')) else None)
        rows.append(l + (f", pivot: [{round((p[0] - x) / w * 100, 2):g}, {round((p[1] - y) / h * 100, 2):g}]" if p else '') + ' },')
    f = f'{ROOT}/src/ui/places/family_live.ts'; s = open(f).read(); s = re.sub(r'(const P = \{\n).*?(\} satisfies)', lambda m: m[1] + '\n'.join(rows) + '\n' + m[2], s, count=1, flags=re.S); open(f, 'w').write(s)

if __name__ == '__main__' and sys.argv[1:2] == ['pack']: pack(sys.argv[2]); sys.exit()

# ================================================================ in Blender
import bpy, runpy, time
from mathutils import Matrix, Vector
from bpy_extras.object_utils import world_to_camera_view
sys.path.insert(0, HERE); sys.dont_write_bytecode = True; arg = sys.argv[sys.argv.index('--') + 1:]; OUT = os.environ.get('TMPDIR', '/tmp')
import dollhouse as K

def parts(o):
    """The loose parts of a room mesh: for every triangle which one it belongs to, and the corners of each."""
    me = o.data; n = len(me.vertices); p = np.empty(n * 3, np.float32); me.vertices.foreach_get('co', p); p = p.reshape(-1, 3).astype(float); tri = np.arange(n).reshape(-1, 3); b, root = K.islands(p * 100, tri); return p, root, b / 100

def scene():
    def instead(id, kind='wide', px=0, spp=0, final=False, off=True, exposure=.42, look='AgX - Punchy', **_):
        K.build(); K.cycles(256, look, exposure); K.lights(True); sc = bpy.context.scene; r = sc.render; r.resolution_x, r.resolution_y = K.SIZES['wide'][:2]; bpy.context.view_layer.update(); cam = sc.camera; rows = []
        for o in K.STATE['rooms'].objects:
            if len(o.data.polygons) == 0 or any(len(q.vertices) != 3 for q in o.data.polygons[:1]): continue
            p, root, b = parts(o)
            for i in np.unique(root):
                k = np.argmax(root == i); q = b[k]; v = [world_to_camera_view(sc, cam, Vector((x, y, z))) for x in q[:2] for y in q[2:4] for z in q[4:]]; X, Y = [a.x * 2560 for a in v], [(1 - a.y) * 1440 for a in v]; rows.append([o.name, int(i), int((root == i).sum()), [round(float(a), 4) for a in q], [round(min(X)), round(min(Y)), round(max(X)), round(max(Y))]])
        json.dump(rows, open(f'{OUT}/parts.json', 'w')); print(len(rows), 'parts'); [print(o.name, len(o.data.polygons)) for o in bpy.context.scene.collection.objects if o.type == 'MESH']; bpy.ops.wm.save_as_mainfile(filepath=f'{OUT}/family.blend')
    K.shoot = instead; sys.argv = ['', '--', 'wide', '640', '24']; runpy.run_path(f'{HERE}/dollhouse_family.py', run_name='__main__')

# ---------------------------------------------------------------- the pieces
E = .003
ALL = (-99, 99, -99, 99, -99, 99)
# Every piece: the objects it is in (start of their names) and the boxes, in metres, its loose parts lie in. Two of one group never lie over each other in the picture, so one group is drawn at a time.
PIECES = {
    'biplane': ('a', [('bedroom/biplane', ALL)]),
    'jupiter': ('a', [('bedroom/jupiter/satin', ALL), ('bedroom/jupiter/matte', ALL), ('bedroom/jupiter/metal', (-.80, -.75, 2.3, 2.36, 4.5, 4.7))]), 'jupiter_arm': ('b', [('bedroom/jupiter/metal', (-.7798, -.5839, 1.9946, 2.3358, 4.6607, 4.6865))]),
    'mars': ('f', [('bedroom/mars/satin', ALL), ('bedroom/mars/matte', ALL), ('bedroom/mars/metal', (-.75, -.715, 1.68, 1.72, 4.2, 4.7))]), 'mars_arm': ('c', [('bedroom/mars/metal', (-.7358, -.5838, 1.6995, 2.0006, 4.6607, 4.6865))]),
    'saturn': ('a', [('bedroom/saturn/satin', ALL), ('bedroom/saturn/matte', ALL), ('bedroom/saturn/metal', (-.24, -.2, 1.97, 2.02, 4.2, 4.7))]), 'saturn_arm': ('b', [('bedroom/saturn/metal', (-.5887, -.2216, 1.9918, 2.0037, 4.6607, 4.6865))]),
    'star1': ('a', [('living/room/matte', (.1104, .2621, .7693, .8916, 4.5487, 5.44))]), 'star2': ('a', [('living/room/matte', (1.2063, 1.3692, 2.7381, 2.7934, 4.431, 5.44))]), 'star3': ('a', [('living/room/matte', (1.6247, 1.6993, 2.8806, 3.0742, 4.5058, 5.44))]), 'star4': ('a', [('living/room/matte', (2.9223, 3.0506, 2.8353, 2.954, 4.4793, 5.44))]), 'star5': ('a', [('living/room/matte', (3.9339, 4.05, 1.7853, 1.8533, 4.388, 5.44))]),
    'balloon': ('a', [('living/balloon', ALL)]),
    'blade_r': ('b', [('living/fan/walnut', (2.43, 2.86, 1.37, 1.6, 4, 5)), ('living/fan/metal', (2.39, 2.86, 1.37, 1.6, 4.785, 5))]), 'blade_l': ('b', [('living/fan/walnut', (1.83, 2.26, 1.35, 1.6, 4, 5)), ('living/fan/metal', (1.83, 2.29, 1.35, 1.6, 4.785, 5))]),
    'blade_f': ('c', [('living/fan/walnut', (2.2, 2.5, .89, 1.42, 4, 5)), ('living/fan/metal', (2.2, 2.5, .89, 1.42, 4.785, 5))]), 'blade_b': ('d', [('living/fan/walnut', (2.2, 2.5, 1.53, 2.07, 4, 5)), ('living/fan/metal', (2.2, 2.5, 1.53, 2.07, 4.785, 5))]),
    'dining_lamp': ('a', [('dining/room/rubber', (-2.069, -2.06, 2.46, 2.48, 2.2, 2.92)), ('dining/room/glow', (-2.1157, -2.0143, 2.4228, 2.5228, 2.0439, 2.1439)), ('dining/room/gloss.001', (-2.319, -1.811, 2.2206, 2.725, 2.0504, 2.283)), ('dining/room/metal', (-2.16, -1.98, 2.39, 2.56, 2.0, 2.85))]),
    'kitchen_lamp1': ('a', [(f'kitchen/room/{m}', (1.48, 1.80, 1.03, 1.375, 1.81, 2.85 if m == 'metal' else 2.92)) for m in ('rubber', 'glow', 'gloss.001', 'metal')]), 'kitchen_lamp2': ('a', [(f'kitchen/room/{m}', (2.35, 2.667, 1.03, 1.375, 1.81, 2.85 if m == 'metal' else 2.92)) for m in ('rubber', 'glow', 'gloss.001', 'metal')]),
    'ladle': ('b', [('kitchen/ladle', ALL)]),
    'garage_lamp1': ('a', [(f'garage/room/{m}', (5.56, 5.822, 1.69, 1.995, 1.6, 2.10 if m == 'metal' else 2.12)) for m in ('rubber', 'glow', 'gloss.001', 'metal')]), 'garage_lamp2': ('a', [(f'garage/room/{m}', (7.077, 7.338, 1.69, 1.995, 1.6, 2.10 if m == 'metal' else 2.12)) for m in ('rubber', 'glow', 'gloss.001', 'metal')]),
    'cord': ('b', [('garage/room/gloss', (7.3882, 7.4225, 1.9006, 1.939, 1.5897, 1.6311)), ('garage/room/rubber', (7.4, 7.41, 1.91, 1.93, 1.62, 2.07))]),
    'swing': ('a', [('iron', (-6.95, -6.2, -1.4, -.2, .3, 1.8)), ('cyan', ALL)]),
    'chick': ('a', [('dining/chick', ALL)]), 'vacuum': ('a', [('kitchen/vacuum', ALL)]),
    # these stand still in front of something that moves
    'sun': ('e', [('bedroom/furn/satin', (-.7, -.4767, 1.8709, 2.1247, 4.3137, 4.5675)), ('bedroom/furn/satin', (-.5177, -.3, .63, .8665, 4.3494, 4.5874)), ('bedroom/furn/metal', (-.6477, -.529, 1.9309, 2.0647, 4.5, 5.4202)), ('bedroom/furn/metal', (-.4435, -.3842, .7036, .7539, 4.5913, 4.6429)), ('bedroom/furn/glow', (-.4487, -.3789, .7089, .7882, 4.3811, 4.4604))]),
    'hub': ('e', [('living/fan/satin', ALL), ('living/fan/metal', (2.247, 2.4405, 1.3669, 1.5868, 4.7612, 4.7784)), ('living/room/satin', (2.2573, 2.4302, 1.3786, 1.5751, 4.817, 5.4346))]),
}
GONE = ('chick', 'vacuum')   # these take their shadow along
STILL = ('sun', 'hub')

def apart(o, boxes, name):
    """Takes the triangles that lie wholly in one of the boxes out of an object, into one of their own."""
    import bmesh
    me = o.data; n = len(me.vertices); p = np.empty(n * 3, np.float32); me.vertices.foreach_get('co', p); p = p.reshape(-1, 3); inn = np.zeros(n, int)
    for i, q in enumerate(boxes): inn |= (1 << i) * np.all([(p[:, a] >= q[2 * a] - E) & (p[:, a] <= q[2 * a + 1] + E) for a in range(3)], 0)
    hit = np.array([bool(np.bitwise_and.reduce(inn[list(f.vertices)])) for f in me.polygons])
    if not hit.any(): return None
    if hit.all(): o['bit'] = name; return o
    new = o.copy(); new.data = me.copy(); new.name = f'{name}/{o.name}'; [c.objects.link(new) for c in o.users_collection]
    for q, keep in ((new, hit), (o, ~hit)):
        b = bmesh.new(); b.from_mesh(q.data); b.faces.ensure_lookup_table(); bmesh.ops.delete(b, geom=[b.faces[i] for i in np.flatnonzero(~keep)], context='FACES'); b.to_mesh(q.data); b.free()
    new['bit'] = name; return new

def take():
    """Every piece an object, or some, of its own; the box each of them has in the picture."""
    bits = {}
    for name, (group, where) in PIECES.items():
        for start in dict.fromkeys(w for w, _ in where):
            for o in [o for o in bpy.data.objects if o.type == 'MESH' and not o.get('bit') and o.name.startswith(start) and (start.count('/') < 2 or o.name in (start,) or not o.name.startswith(start + '.'))]:
                q = apart(o, [b for w, b in where if w == start], name)
                if q: bits.setdefault(name, []).append(q)
        if name not in bits: print('!! nothing found for', name)
    return bits

def see(p, sc=None): sc = bpy.context.scene; v = world_to_camera_view(sc, sc.camera, Vector(p)); return v.x * 2560, (1 - v.y) * 1440
def bounds(obs):
    P = []
    for o in obs: n = len(o.data.vertices); p = np.empty(n * 3, np.float32); o.data.vertices.foreach_get('co', p); p = p.reshape(-1, 3) @ np.array(o.matrix_world)[:3, :3].T + np.array(o.matrix_world)[:3, 3]; P.append(p)
    P = np.concatenate(P); lo, hi = P.min(0), P.max(0); s = np.array([see(p) for p in (P if len(P) < 4000 else P[::len(P) // 3000])]); return [float(v) for v in (*s.min(0), *s.max(0))], [float(v) for v in (*lo, *hi)]
def draw(box, f, clear=False):
    sc = bpy.context.scene; r = sc.render; x, y, w, h = box; W, H = 2560, 1440; r.use_border = r.use_crop_to_border = True; e = .01; r.border_min_x, r.border_max_x, r.border_min_y, r.border_max_y = (x + e) / W, (x + w + e) / W, (H - y - h + e) / H, (H - y + e) / H; r.film_transparent = clear; r.image_settings.color_mode = 'RGBA' if clear else 'RGB'; r.filepath = f'{OUT}/cut/{f}.png'; bpy.ops.render.render(write_still=True)

def cut(only=()):
    want = lambda n: not only or n in only
    os.makedirs(f'{OUT}/cut', exist_ok=True); bpy.ops.wm.open_mainfile(filepath=f'{OUT}/family.blend'); sc = bpy.context.scene; sc.cycles.adaptive_threshold = .01; bits = take(); info = {}; t = time.time(); world = [o for o in bpy.data.objects if o.type == 'MESH']
    for name, obs in bits.items(): b, m = bounds(obs); x0, y0, x1, y1 = b; a = 10; box = [math.floor(x0) - a, math.floor(y0) - a, math.ceil(x1) - math.floor(x0) + 2 * a, math.ceil(y1) - math.floor(y0) + 2 * a]; dx = max(0, -box[0]); box[0] += dx; box[2] -= dx; info[name] = dict(box=box, metres=m, group=PIECES[name][0])
    # where they hang or turn, in the picture
    info['at'] = {k: see(v) for k, v in dict(pole=(-.58835, 1.9978, 4.673), jupiter=(-.7753, 2.3326, 4.67), mars=(-.7313, 1.7024, 4.67), saturn=(-.2219, 1.9978, 4.67), fan=(2.3437, 1.4769, 4.797), fan_near=(2.3437, .8969, 4.797), fan_far=(2.3437, 2.0569, 4.797), pot=(2.19, 2.75, 1.56), chimney=(2.35, 1.8, 8.01), swing=(-6.59, -.77, 1.763), porch=(-5.335, 1.45, 2.3), lantern=(8.18, -.16, 1.85), shade=(.586, 3.36, 4.63)).items()}
    json.dump(info, open(f'{OUT}/cut/info.json', 'w'), indent=1); print({k: v.get('box') for k, v in info.items()}, info['at'])
    def show(names, solo):
        """solo: only these are seen by the camera, though everything goes on giving light and shadow."""
        for o in world:
            if o.name not in bpy.data.objects: continue
            b = o.get('bit'); o.visible_camera = (b in names) if solo else (b not in bits or b in names); o.hide_render = b in GONE and b not in names
    world = [o for o in bpy.data.objects if o.type == 'MESH']; moving = [n for n in bits if n not in STILL]
    show(STILL, False); [draw(info[n]['box'], f'{n}_ground') for n in moving if want(n)]
    show(list(bits), False); [draw(info[n]['box'], f'{n}_all') for n in GONE if want(n)]; print('ground', round(time.time() - t), 's')
    for g in 'abcdef': names = [n for n in bits if PIECES[n][0] == g]; show(names, True); [draw(info[n]['box'], n, True) for n in names if want(n)]
    print('bits', round(time.time() - t), 's')

# ---------------------------------------------------------------- the wind
GREEN = ('leaf', 'grass', 'dark', 'bark', 'f_', 'posy')
TREES = [(-8., 3.2, 2.4, 4.9, 1.), (10.6, 3.4, 2.3, 4.3, .9)]    # x, y, how far it reaches, how high, how bendy
def sway(name, p):
    """How far every point of a thing goes in the wind, 0..1."""
    x, y, z = p.T; v = np.zeros(len(p)); up = np.clip(z, 0, None); mat = name.split('.')[0]
    if name.startswith('living/furn/') and mat.split('/')[-1] in ('matte', 'leaf'): q = (x > 2.60) & (x < 2.95) & (y > 1.95) & (y < 2.30) & (z > 3.78) & (z < 4.18); v[q] = .42 * np.clip((z[q] - 3.8) / .33, 0, 1) ** 1.2       # flowers on the living room table
    if name.startswith('living/room/matte'): q = (x > .40) & (x < .68) & (y > 4.07) & (y < 4.09) & (z < 4.19) & (z > 3.6); v[q] = .5 * np.clip((4.15 - z[q]) / .4, 0, 1)                                                    # the kite's tail
    if name.startswith('dining/room/satin') or name.startswith('dining/room/matte'): q = (x > -.44) & (x < -.20) & (y > .99) & (y < 1.25) & (z > 1.55) & (z < 1.81); v[q] = .42 * np.clip((z[q] - 1.57) / .2, 0, 1)     # flowers on the sideboard
    if '/' in name or not mat.startswith(GREEN): return v
    for cx, cy, r, h, k in TREES: q = (np.hypot(x - cx, y - cy) < r); v[q] = k * np.clip(up[q] / h, 0, 1) ** 1.7
    q = y > 12; k = .85 + .3 * np.sin(x * .55 + 1); v[q] = (.42 * k * np.clip(up / 6.2, 0, 1) ** 1.5)[q]                               # the woods
    q = (y > 5.5) & (y < 7); v[q] = .12 * np.clip(up[q] / 1.7, 0, 1)                                                                       # the hedge
    if mat == 'grass': v = .13 * np.clip(up / .1, 0, 1) * (1 + .25 * np.sin(x * 1.3 + y))
    elif mat != 'bark': q = (z < 1.4) & (y < 3) & (v == 0); v[q] = .30 * np.clip(up[q] / .55, .15, 1.1)                                          # bushes and flower beds
    return np.clip(v, 0, 1)

def wind():
    """Two pictures of 1280 x 720 without any lens blur: how far everything goes, and how far away it is."""
    os.makedirs(f'{OUT}/cut', exist_ok=True); bpy.ops.wm.open_mainfile(filepath=f'{OUT}/family.blend'); sc = bpy.context.scene; r = sc.render; r.use_border = False; r.resolution_x, r.resolution_y = 1280, 720; sc.camera.data.dof.use_dof = False; sc.cycles.use_denoising = False; sc.cycles.use_adaptive_sampling = False; sc.cycles.max_bounces = 0; sc.cycles.transparent_max_bounces = 32; sc.view_settings.view_transform = 'Raw'; sc.view_settings.look = 'None'; sc.view_settings.exposure = 0; sc.render.dither_intensity = 0; sc.world.node_tree.nodes['Background'].inputs[1].default_value = 0; eye = np.array(sc.camera.matrix_world.translation)
    for o in bpy.data.objects:
        if o.type != 'MESH': continue
        n = len(o.data.vertices); p = np.empty(n * 3, np.float32); o.data.vertices.foreach_get('co', p); p = p.reshape(-1, 3); a = o.data.attributes.new('sway', 'FLOAT', 'POINT'); a.data.foreach_set('value', sway(o.name, p).astype(np.float32)); a = o.data.attributes.new('far', 'FLOAT', 'POINT'); a.data.foreach_set('value', ((p[:, 1] - eye[1]) / 120).astype(np.float32))
    r.image_settings.color_depth = '16'; r.image_settings.color_mode = 'BW'
    for what, spp in (('sway', 64), ('far', 1)):
        m = bpy.data.materials.new(what); m.use_nodes = True; T = m.node_tree; N, L = T.nodes, T.links; e, q = N.new('ShaderNodeEmission'), N.new('ShaderNodeAttribute'); q.attribute_name = what; L.new(q.outputs['Fac'], e.inputs[0]); L.new(e.outputs[0], N['Material Output'].inputs[0]); bpy.context.view_layer.material_override = m; sc.cycles.samples = spp; r.filter_size = 1.2 if spp > 1 else .01; r.filepath = f'{OUT}/cut/{what}.png'; bpy.ops.render.render(write_still=True)

if arg[0] == 'scene': scene()
if arg[0] == 'wind': wind()
if arg[0] == 'cut': cut(arg[1].split(',') if len(arg) > 1 else ())
