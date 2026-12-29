"""The street screen: the three houses of houses.py on one road that runs from the Family Home to the Beach House, golden evening.
  tools/blend.sh tools/blender/street.py <wide|tall|wide,tall> [width] [samples] [lit|off|lit,off]   pictures and outlines to $TMPDIR/<view>_<lit|off>.png, <view>.npz
  python3 tools/blender/street.py pack [folder]                                                      those to public/map/street*.webp and src/ui/places/street.ts
  then cat_pictures.py                                                                               the sleeping cat goes in last, into the packed pictures
  and van_street.py                                                                                  the ice cream van from close by, shut and open, and the hoops in the sky
x runs to the right, y away from the viewer, z up, about a metre to the unit. The camera is held level and its picture shifted down, like a view camera, so walls stay upright."""
import math, os, sys
import numpy as np
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.join(HERE, '../..')

# Houses: where the plot's middle stands, how far it is turned, its scale. Road: points along its middle with a scale. Coast: land lies to the left of it as listed.
VIEWS = {
    'wide': dict(size=(2560, 1440), small=(1280, 720), focal=35, horizon=.125, cam=(-.9, -44, 12), focus=42, van=(11.3, -3.75, -9, .9), signs={0: (21, 76.1), 1: (45.5, 69), 2: (67.5, 67), 3: (82, 74.5), 4: (37, 25.5)},
        hoops=[(34.6, 16.4, 118), (41.3, 15.2, 100), (49.0, 14.6, 86), (54.4, 15.2, 75), (59.2, 16.6, 65), (63.3, 18.5, 57)],   # middle, in hundredths, and how many pixels across
        houses=[(-11.6, -4.2, 28, 1.0), (-1.2, 1.0, 23, 1.0), (10.6, 5.2, 14, 1.12)],
        road=[(-46, -36, 1), (-26, -21.6, 1), (-8.1, -10.7, 1), (1.7, -5.8, 1.02), (12.4, -2.7, 1.08), (19.6, -2.2, 1.1)],
        coast=[(7, -40), (8.5, -26), (11.6, -16.5), (17, -10.5), (22.6, -5.5), (25, 2), (23, 11), (15, 17), (4, 22), (-9, 33), (-26, 60), (-52, 110), (-120, 190), (-400, 420)]),
    'tall': dict(size=(1080, 1920), small=(540, 960), focal=46.8, horizon=.022, cam=(0, -40, 21.4), focus=52, van=(4.15, -6.75, 18, .9), signs={3: (85, 67.7), 4: (70, 27.5)},
        hoops=[(53, 18.6, 84), (62.5, 17.9, 72), (71, 17.2, 62), (78.5, 16.7, 54), (85, 16.3, 47), (90.5, 16, 41)],   # right of the Beach House, as an upright tablet shows nothing higher
        houses=[(-2.9, -1.5, 25, .93), (3.1, 13.6, -4, 1.07), (-9.0, 53, 22, 1.72)],
        road=[(-22, -24, 1), (-10, -15.5, 1), (-.2, -8.4, 1), (6.6, -4.0, 1.05), (7.7, 1.2, 1.1), (2.6, 4.7, 1.12), (-5.6, 7.4, 1.15), (-9.4, 14.5, 1.2), (-9.8, 24, 1.3), (-8.6, 33, 1.4), (-3.4, 40.4, 1.5), (7, 43.6, 1.55)],
        coast=[(40, -20), (24, 6), (16.5, 19), (13.2, 29), (14, 40), (14.5, 52), (10, 64), (0, 71), (-14, 75), (-40, 82), (-90, 100), (-300, 160)]),
}


# ================================================================ the second step, outside Blender
def grade(a, at=(0, 0, 1, 1)):  # one hand for both pictures: a little lens falloff, warm lights, cool shadows. `at`: which part of the picture this is
    hh, ww = a.shape[:2]; y, x = np.mgrid[0:hh, 0:ww]; r = np.hypot(x / ww * at[2] + at[0] - .5, y / hh * at[3] + at[1] - .5); a = a / 255 * (1 - .42 * np.clip(r - .34, 0, 1) ** 1.35 * 2.1)[..., None]; l = a.mean(-1, keepdims=True); a = a + (np.array([.018, .004, -.022]) * l + np.array([-.004, .0, .012]) * (1 - l)); l = a.mean(-1, keepdims=True); a = l + (a - l) * 1.12; a = np.clip(a, 0, 1); a = a * .72 + a * a * (3 - 2 * a) * .28; return np.clip(a, 0, 1) * 255
def crisp(lit, at=(0, 0, 1, 1), s=1.):
    import cv2
    lit = grade(lit, at); return lit + (lit - cv2.GaussianBlur(lit, (0, 0), s)) * .25
def pack(src):
    import cv2
    from PIL import Image
    out = os.path.join(ROOT, 'public/map'); spots = {}
    def save(img, name, limit, start):
        im = Image.fromarray(np.clip(img, 0, 255).astype(np.uint8))
        for q in range(start, 20, -3):
            im.save(f'{out}/{name}.webp', quality=q, method=6)
            if os.path.getsize(f'{out}/{name}.webp') < limit * 1000: break
        print(name, im.size, 'quality', q, os.path.getsize(f'{out}/{name}.webp') // 1000, 'KB')
    for view, V in VIEWS.items():
        if not os.path.exists(f'{src}/{view}.npz'): continue
        drawn = os.path.exists(f'{src}/{view}_lit.png')   # without pictures only the outlines are worked out
        load = lambda p, s: cv2.resize(np.asarray(Image.open(p).convert('RGB')), s, interpolation=cv2.INTER_AREA if Image.open(p).width >= s[0] else cv2.INTER_CUBIC).astype(np.float32)
        W, H = V['size']; w, h = V['small']; lit = load(f'{src}/{view}_lit.png', (W, H)) if drawn else None; f = f'{src}/{view}_off.png'; dark = load(f if os.path.exists(f) else f'{src}/{view}_lit.png', (w, h)) if drawn else None; data = np.load(f'{src}/{view}.npz')
        # the outline of each house: every one of its faces seen through the camera, then room round it for a little garden
        S = 1280 / max(w, h); mw, mh = round(w * S), round(h * S); masks = []
        for i in 'h0', 'h1', 'h2', 'e0', 'e1', 'e2':
            m = np.zeros((mh, mw), np.uint8)
            for k in (3, 4):
                p = data[f'{i}_{k}']
                for q in np.round(p * (mw, mh) * 16).astype(np.int32): cv2.fillConvexPoly(m, q, 255, shift=4)
            masks.append(m)
        masks, rims = masks[:3], masks[3:]; van = np.zeros((mh, mw), np.uint8)   # the van stands before the houses: it keeps its light when theirs go out, and their outlines go round it
        for k in (3, 4): [cv2.fillConvexPoly(van, q, 255, shift=4) for q in np.round(data[f'van_{k}'] * (mw, mh) * 16).astype(np.int32)] if f'van_{k}' in data else 0
        clear = cv2.dilate(van, np.ones((5, 5), np.uint8)); masks, rims = [cv2.bitwise_and(m, 255 - clear) for m in masks], [cv2.bitwise_and(m, 255 - clear) for m in rims]
        near = [cv2.distanceTransform(255 - m, cv2.DIST_L2, 5) for m in masks]; R = .030 * mw if view == 'wide' else .048 * mw; soft = np.zeros((mh, mw), np.float32); mine = []
        for i, d in enumerate(near):
            rest = np.min([near[j] for j in range(3) if j != i], 0); zone = ((d < R) & (d < rest * .98 + (d < 1) * 9e3) & (clear == 0)).astype(np.uint8)
            zone = cv2.morphologyEx(cv2.morphologyEx(zone, cv2.MORPH_CLOSE, np.ones((9, 9), np.uint8)), cv2.MORPH_OPEN, np.ones((9, 9), np.uint8)); c = max(cv2.findContours(zone, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_NONE)[0], key=cv2.contourArea)
            def line(c, e): c = cv2.approxPolyDP(c, e * max(mw, mh), True)[:, 0].astype(float); area = np.sum(c[:, 0] * np.roll(c[:, 1], -1) - np.roll(c[:, 0], -1) * c[:, 1]); return c if area > 0 else c[::-1]  # clockwise on a screen
            c = line(c, .0028); disc = lambda k: cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (k, k)); body = cv2.morphologyEx(cv2.morphologyEx(np.pad(rims[i], 20), cv2.MORPH_CLOSE, disc(15)), cv2.MORPH_OPEN, disc(5))[20:-20, 20:-20]  # the silhouette itself, without rods and gaps
            edge = line(max(cv2.findContours(body, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_NONE)[0], key=cv2.contourArea), .0012)
            poly = np.zeros((mh, mw), np.uint8); cv2.fillPoly(poly, [np.round(c).astype(np.int32)], 1); inside = cv2.distanceTransform(np.pad(poly, 1), cv2.DIST_L2, 5)[1:-1, 1:-1]
            t = np.clip((inside - 2) / (R * .8), 0, 1); soft = np.maximum(soft, t * t * (3 - 2 * t)); ys, xs = np.nonzero(masks[i]); mid, foot = (xs.min() + xs.max()) / 2, np.percentile(ys, 99.7)
            spots.setdefault(view, []).append((c / (mw, mh) * 100, (mid / mw * 100, foot / mh * 100 + (8 if view == 'wide' else 4)), edge / (mw, mh) * 100)); print(view, i, len(c), 'corners; house', [round(float(v), 1) for v in (xs.min() / mw * 100, ys.min() / mh * 100, xs.max() / mw * 100, ys.max() / mh * 100)])
        flat = lambda m, e: line(max(cv2.findContours(m, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_NONE)[0], key=cv2.contourArea), e) / (mw, mh) * 100
        if van.any(): spots[view].append((flat(cv2.dilate(van, disc(25)), .004), V['signs'][3], flat(cv2.morphologyEx(np.pad(van, 20), cv2.MORPH_CLOSE, disc(9))[20:-20, 20:-20], .0012)))
        sky = np.zeros((mh, mw), np.uint8); [cv2.circle(sky, (round(x / 100 * mw), round((y / 100 - .25 * d / H) * mh)), round(d * .72 * mw / W), 255, -1) for x, y, d in V['hoops']]; sky = cv2.fillPoly(np.zeros_like(sky), [cv2.convexHull(cv2.findNonZero(sky))], 255); spots[view].append((flat(cv2.dilate(sky, disc(15)), .004), V['signs'][4], flat(sky, .0025)))
        for i, p in V['signs'].items(): spots[view][i] = (spots[view][i][0], p, spots[view][i][2])
        if not drawn: continue
        # The off picture is the lit one, except inside the outlines: there the lights are out, it is dusk, and it goes soft. It meets the lit one at the outline exactly.
        base = cv2.resize(lit, (w, h), interpolation=cv2.INTER_AREA); big = w / 1280 if view == 'wide' else w / 640; near = lambda q, k: cv2.GaussianBlur(q, (0, 0), k * big)
        body = (cv2.resize(np.max(masks, 0), (w, h), interpolation=cv2.INTER_AREA) / 255).astype(np.float32)[..., None]; body = cv2.morphologyEx(body, cv2.MORPH_CLOSE, np.ones((5, 5)))[..., None]; m = near(body, 4.6)[..., None]; d = near(dark * body, 4.6) / np.maximum(m, .02)   # only the house's own colours run together, not the sky behind it
        l = d @ np.array([.3, .59, .11], np.float32); d = (d * .7 + l[..., None] * .3) * np.array([.47, .52, .66], np.float32) + np.array([5, 7, 14], np.float32); a = np.clip(near(cv2.dilate(body, np.ones((3, 3))), 2.2) * 1.12, 0, 1)[..., None] * np.clip(cv2.resize(soft, (w, h), interpolation=cv2.INTER_AREA)[..., None] * 6, 0, 1)
        off = grade(base * (1 - a) + d * a); lit = crisp(lit)
        n = '' if view == 'wide' else '_tall'; save(lit, f'street{n}', 480 if view == 'wide' else 380, 88); save(cv2.GaussianBlur(off, (0, 0), .55), f'street{n}_off', 60 if view == 'wide' else 40, 82)
        look = np.clip(lit, 0, 255).astype(np.uint8).copy(); show = np.clip(cv2.resize(off, (W, H)), 0, 255).astype(np.uint8); poly = np.zeros((H, W), np.uint8); cv2.fillPoly(poly, [np.round(spots[view][0][0] / 100 * (W, H)).astype(np.int32)], 1); show[poly > 0] = look[poly > 0]; Image.fromarray(show).resize((W // 2, H // 2)).save(f'{src}/{view}_joined.jpg', quality=90)
        for c, p, e in spots[view]: cv2.polylines(look, [np.round(c / 100 * (W, H)).astype(np.int32)], True, (255, 240, 0), 3); cv2.polylines(look, [np.round(e / 100 * (W, H)).astype(np.int32)], True, (255, 255, 255), 4, cv2.LINE_AA); cv2.circle(look, tuple(int(v) for v in np.array(p) / 100 * (W, H)), 12, (255, 0, 0), -1)
        Image.fromarray(look).resize((W // 2, H // 2)).save(f'{src}/{view}_outlines.jpg', quality=88)
    if len(spots) == 2:
        num = lambda v: f'{v:.1f}'.rstrip('0').rstrip('.'); pts = lambda q: '[' + ', '.join(f'[{num(x)}, {num(y)}]' for x, y in q) + ']'; one = lambda s: f'    {{ area: {pts(s[0])}, label: [{num(s[1][0])}, {num(s[1][1])}],\n      edge: {pts(s[2])} }}'
        view = lambda n: f"{{ w: {VIEWS[n]['size'][0]}, h: {VIEWS[n]['size'][1]}, spots: [\n" + ',\n'.join(one(s) for s in spots[n]) + '] }'
        f = os.path.join(ROOT, 'src/ui/places/street.ts'); old = open(f).read(); rest = old[old.index('\ntype Box'):] if '\ntype Box' in old else ''   # what van_street.py wrote stays
        open(f, 'w').write("import type { Place, Pt } from './types';\n\n/** Worked out from the houses' 3D positions by tools/blender/street.py. */\nexport const street: Place = { id: 'street',\n  wide: " + view('wide') + ',\n  tall: ' + view('tall') + ' };\n' + rest); print('street.ts written')


if sys.argv[1:2] == ['pack']: pack(sys.argv[2] if len(sys.argv) > 2 else '/tmp/claude-502/me/places/street'); sys.exit()

# ================================================================ building, inside Blender
import bpy, types, time
from mathutils import Matrix, Vector
sys.path.insert(0, HERE); H = types.ModuleType('houses'); H.__file__ = os.path.join(HERE, 'houses.py'); code = open(H.__file__).read().rstrip(); assert code.endswith('\nmain()'); exec(compile(code[:-len('main()')], H.__file__, 'exec'), H.__dict__)  # its last line would draw the old pictures
pi, cos, sin = math.pi, math.cos, math.sin; box, cyl, ball, tube, beam, plate, lathe, put, at, G = H.box, H.cyl, H.ball, H.tube, H.beam, H.plate, H.lathe, H.put, H.at, H.G
LAWN = H.lawn; R = np.random.default_rng(11); OUT = os.environ.get('TMPDIR', '/tmp'); HAZE = (1., .62, .36)
CORE = [(-3.1, 5.95, -2.2, 4.8), (-3.6, 5.95, -2.6, 4.5), (-3.2, 4.15, -4.15, 4.4)]   # what counts as the house itself, in the plot's own measure
EDGE = [lambda m, p: (p[:, 0] > -2.97) & (p[:, 0] < 5.95) & (p[:, 1] > -2.0) & (p[:, 1] < 4.8) & (p[:, 2] > .07), lambda m, p: (p[:, 0] > -3.75) & (p[:, 0] < 5.95) & (p[:, 1] > np.where(p[:, 0] > 2.8, -.6, -2.65)) & (p[:, 1] < 4.5) & (p[:, 2] > .07), lambda m, p: (p[:, 0] > -3.15) & (p[:, 0] < 4.45) & (p[:, 1] > -4.1) & (p[:, 1] < 4.4) & (p[:, 2] > np.where(p[:, 1] < -2.6, .0, 1.2))]   # tighter still, for the selection line: no garden, no rods
smooth = lambda t: (lambda q: q * q * (3 - 2 * q))(np.clip(t, 0, 1))


def fbm(x, y, f=1., seed=0, n=4):
    """Soft hills: value noise."""
    r = np.random.default_rng(seed); T = r.random((64, 64)); s = 0.; a = .5
    for i in range(n):
        u, v = x * f + 17.3 * i, y * f + 9.1 * i; i0, j0 = np.floor(u).astype(int), np.floor(v).astype(int); p, q = u - i0, v - j0; p, q = p * p * (3 - 2 * p), q * q * (3 - 2 * q); g = lambda a_, b_: T[a_ % 64, b_ % 64]
        s = s + a * ((g(i0, j0) * (1 - p) + g(i0 + 1, j0) * p) * (1 - q) + (g(i0, j0 + 1) * (1 - p) + g(i0 + 1, j0 + 1) * p) * q); a /= 2; f *= 2.03
    return s
def curve(P, step=.3):
    """A smooth line through points (any number of columns), evenly sampled."""
    P = np.asarray(P, float); P = np.vstack([2 * P[0] - P[1], P, 2 * P[-1] - P[-2]]); o = []
    for a, b, c, d in zip(P, P[1:], P[2:], P[3:]):
        ta, tb, tc, td = np.cumsum([0] + [max(1e-3, np.linalg.norm((q - p)[:2])) ** .5 for p, q in ((a, b), (b, c), (c, d))])
        for t in np.linspace(tb, tc, max(2, int(np.linalg.norm((c - b)[:2]) / step)), endpoint=False):
            l = lambda p, q, u, v: p * (v - t) / (v - u) + q * (t - u) / (v - u); A1, A2, A3 = l(a, b, ta, tb), l(b, c, tb, tc), l(c, d, tc, td); o.append(l(l(A1, A2, ta, tc), l(A2, A3, tb, td), tb, tc))
    return np.array(o + [P[-2]])
class Line:
    def __init__(s, P, step=.3): c = curve(P, step); s.p = c[:, :2]; s.k = c[:, 2] if c.shape[1] > 2 else np.ones(len(c)); t = np.gradient(s.p, axis=0); s.t = t / np.linalg.norm(t, axis=1)[:, None]; s.n = np.stack([-s.t[:, 1], s.t[:, 0]], 1); s.s = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(s.p, axis=0), axis=1))])
    def off(s, x, y):
        """How far to the left of the line, how far along it, and the scale there."""
        q = np.stack([np.ravel(x), np.ravel(y)], 1).astype(float); o, a = np.empty(len(q)), np.empty(len(q)); k = np.empty(len(q))
        for i in range(0, len(q), 20000):
            d = q[i:i + 20000, None] - s.p[None]; j = np.argmin((d ** 2).sum(-1), 1); e = d[np.arange(len(j)), j]; o[i:i + 20000] = np.hypot(*e.T) * np.sign((e * s.n[j]).sum(-1) + 1e-9); a[i:i + 20000] = s.s[j]; k[i:i + 20000] = s.k[j]
        return o.reshape(np.shape(x)), a.reshape(np.shape(x)), k.reshape(np.shape(x))
    def __call__(s, d, o=0.): at_ = lambda q: np.array([np.interp(d, s.s, c) for c in q.T]); t = at_(s.t); t /= np.linalg.norm(t); return (*(at_(s.p) + np.array((-t[1], t[0])) * o), math.atan2(t[1], t[0]), float(np.interp(d, s.s, s.k)))


# ---------------------------------------------------------------- materials of the land
def nodes(name):
    m = bpy.data.materials.new(name); m.use_nodes = True; t = m.node_tree; N, L = t.nodes, t.links
    def n(kind, **k):
        o = N.new('ShaderNode' + kind)
        for a, b in k.items():
            if a.startswith('i_'): o.inputs[int(a[2:]) if a[2:].isdigit() else a[2:].replace('_', ' ')].default_value = b
            else: setattr(o, a, b)
        return o
    return m, N, L, n
def haze(m, near=52, deep=600.):
    """Evening air: things far off fade into the light at the horizon."""
    t = m.node_tree; N, L = t.nodes, t.links; out = next(q for q in N if q.type == 'OUTPUT_MATERIAL'); src = out.inputs[0].links[0].from_socket; cd, mr, mx, em = N.new('ShaderNodeCameraData'), N.new('ShaderNodeMath'), N.new('ShaderNodeMixShader'), N.new('ShaderNodeEmission'); em.inputs[0].default_value = (*HAZE, 1); em.inputs[1].default_value = 1.0
    sub = N.new('ShaderNodeMath'); sub.operation = 'SUBTRACT'; sub.inputs[1].default_value = near; L.new(cd.outputs['View Distance'], sub.inputs[0]); mr.operation = 'DIVIDE'; mr.inputs[1].default_value = -deep; L.new(sub.outputs[0], mr.inputs[0]); ex = N.new('ShaderNodeMath'); ex.operation = 'EXPONENT'; L.new(mr.outputs[0], ex.inputs[0]); inv = N.new('ShaderNodeMath'); inv.operation = 'SUBTRACT'; inv.use_clamp = True; inv.inputs[0].default_value = 1; L.new(ex.outputs[0], inv.inputs[1]); L.new(inv.outputs[0], mx.inputs[0]); L.new(src, mx.inputs[1]); L.new(em.outputs[0], mx.inputs[2]); L.new(mx.outputs[0], out.inputs[0]); return m
MATS = {}
def green(name, a, b, leaf=.35, rough=.6):
    """Grass and leaves: every blade its own tint, and larger patches of drier growth."""
    m, N, L, n = nodes(name); p = N['Principled BSDF']; out = N['Material Output']; geo = n('NewGeometry'); no = n('TexNoise', i_Scale=.16, i_Detail=3.); L.new(geo.outputs['Position'], no.inputs['Vector']); mx = n('Mix', data_type='RGBA'); mr = n('MapRange', i_1=.36, i_2=.66); L.new(no.outputs[0], mr.inputs[0]); L.new(mr.outputs[0], mx.inputs[0]); mx.inputs[6].default_value = H.lin(a); mx.inputs[7].default_value = H.lin(b)
    hs = n('HueSaturation'); ad = n('Math', operation='ADD'); oi = n('ObjectInfo'); L.new(geo.outputs['Random Per Island'], ad.inputs[0]); L.new(oi.outputs['Random'], ad.inputs[1]); r1 = n('MapRange', i_1=0, i_2=2, i_3=.55, i_4=1.4); L.new(ad.outputs[0], r1.inputs[0]); L.new(r1.outputs[0], hs.inputs['Value']); r2 = n('MapRange', i_3=.484, i_4=.512); L.new(oi.outputs['Random'], r2.inputs[0]); L.new(r2.outputs[0], hs.inputs['Hue']); hs.inputs['Saturation'].default_value = .92; L.new(mx.outputs[2], hs.inputs['Color'])
    L.new(hs.outputs[0], p.inputs['Base Color']); p.inputs['Roughness'].default_value = rough; tr = n('BsdfTranslucent'); L.new(hs.outputs[0], tr.inputs[0]); ms = n('MixShader', i_0=leaf); L.new(p.outputs[0], ms.inputs[1]); L.new(tr.outputs[0], ms.inputs[2]); L.new(ms.outputs[0], out.inputs[0]); return haze(m)
def ground():
    """Lawn and sand in one skin, mixed by how sandy the place is."""
    m, N, L, n = nodes('ground'); p = N['Principled BSDF']; geo = n('NewGeometry'); at_ = n('Attribute', attribute_name='sand'); no = n('TexNoise', i_Scale=1.1, i_Detail=7.); L.new(geo.outputs['Position'], no.inputs['Vector']); fine = n('TexNoise', i_Scale=22., i_Detail=5.); L.new(geo.outputs['Position'], fine.inputs['Vector'])
    g = n('ValToRGB'); g.color_ramp.elements[0].position, g.color_ramp.elements[0].color = .32, H.lin('#3c5c22'); g.color_ramp.elements[1].position, g.color_ramp.elements[1].color = .7, H.lin('#6f8a35'); L.new(no.outputs[0], g.inputs[0]); s = n('ValToRGB'); s.color_ramp.elements[0].position, s.color_ramp.elements[0].color = .3, H.lin('#cfae78'); s.color_ramp.elements[1].position, s.color_ramp.elements[1].color = .72, H.lin('#ecd2a0'); L.new(no.outputs[0], s.inputs[0])
    wet = n('Attribute', attribute_name='wet'); w = n('Mix', data_type='RGBA'); L.new(wet.outputs['Fac'], w.inputs[0]); L.new(s.outputs[0], w.inputs[6]); w.inputs[7].default_value = H.lin('#9a7a52'); r = n('MapRange', i_3=.95, i_4=.35); L.new(wet.outputs['Fac'], r.inputs[0]); L.new(r.outputs[0], p.inputs['Roughness'])
    ad = n('Math', operation='ADD'); r3 = n('MapRange', i_1=.3, i_2=.7, i_3=-.3, i_4=.3); L.new(no.outputs[0], r3.inputs[0]); L.new(at_.outputs['Fac'], ad.inputs[0]); L.new(r3.outputs[0], ad.inputs[1]); st = n('MapRange', i_1=.38, i_2=.62); L.new(ad.outputs[0], st.inputs[0]); x = n('Mix', data_type='RGBA'); L.new(st.outputs[0], x.inputs[0]); L.new(g.outputs[0], x.inputs[6]); L.new(w.outputs[2], x.inputs[7]); L.new(x.outputs[2], p.inputs['Base Color'])
    lump = n('TexNoise', i_Scale=2.6, i_Detail=6.); L.new(geo.outputs['Position'], lump.inputs['Vector']); b = n('Bump', i_Strength=.5, i_Distance=.16); L.new(lump.outputs[0], b.inputs['Height']); b2 = n('Bump', i_Strength=.35, i_Distance=.03); L.new(fine.outputs[0], b2.inputs['Height']); L.new(b.outputs[0], b2.inputs['Normal']); L.new(b2.outputs[0], p.inputs['Normal']); return haze(m)
def meadows():
    """Hillsides far off: meadow, stubble and wood in patches."""
    m, N, L, n = nodes('fields'); p = N['Principled BSDF']; geo = n('NewGeometry'); v = n('TexVoronoi', feature='SMOOTH_F1', i_Scale=.03, i_Smoothness=.7); no = n('TexNoise', i_Scale=.05, i_Detail=4.); mp = n('Mapping'); mp.inputs['Scale'].default_value = (1, .45, .6); L.new(geo.outputs['Position'], mp.inputs[0]); wa = n('Mix', data_type='VECTOR', i_0=.96); L.new(no.outputs['Color'], wa.inputs[4]); L.new(mp.outputs[0], wa.inputs[5]); L.new(wa.outputs[1], v.inputs['Vector']); L.new(geo.outputs['Position'], no.inputs['Vector']); se = n('SeparateColor'); L.new(v.outputs['Color'], se.inputs[0]); r = n('ValToRGB'); L.new(se.outputs[0], r.inputs[0]); e = r.color_ramp.elements; e[0].color = H.lin('#5f7534'); e[1].position, e[1].color = .8, H.lin('#6e7c38')
    for x, c in ((.25, '#7c823c'), (.45, '#647a36'), (.65, '#8a8a46')): e.new(x).color = H.lin(c)
    L.new(r.outputs[0], p.inputs['Base Color']); p.inputs['Roughness'].default_value = 1; return haze(m, 60, 640.)
def asphalt():
    m, N, L, n = nodes('asphalt'); p = N['Principled BSDF']; geo = n('NewGeometry'); big, mid, fine = n('TexNoise', i_Scale=.35, i_Detail=5.), n('TexNoise', i_Scale=2.5, i_Detail=6.), n('TexNoise', i_Scale=55., i_Detail=3.); [L.new(geo.outputs['Position'], q.inputs['Vector']) for q in (big, mid, fine)]
    c = n('ValToRGB'); c.color_ramp.elements[0].position, c.color_ramp.elements[0].color = .3, H.lin('#57524f'); c.color_ramp.elements[1].position, c.color_ramp.elements[1].color = .72, H.lin('#857b72'); a = n('Mix', data_type='FLOAT', i_0=.45); L.new(big.outputs[0], a.inputs[2]); L.new(mid.outputs[0], a.inputs[3]); L.new(a.outputs[0], c.inputs[0])
    edge = n('Attribute', attribute_name='edge'); d = n('Mix', data_type='RGBA'); mu = n('Math', operation='MULTIPLY'); L.new(edge.outputs['Fac'], mu.inputs[0]); L.new(mid.outputs[0], mu.inputs[1]); L.new(mu.outputs[0], d.inputs[0]); L.new(c.outputs[0], d.inputs[6]); d.inputs[7].default_value = H.lin('#c7a87a'); sp = n('HueSaturation'); r = n('MapRange', i_1=.35, i_2=.65, i_3=.8, i_4=1.2); L.new(fine.outputs[0], r.inputs[0]); L.new(r.outputs[0], sp.inputs['Value']); L.new(d.outputs[2], sp.inputs['Color']); L.new(sp.outputs[0], p.inputs['Base Color']); p.inputs['Roughness'].default_value = .82
    # hairline cracks
    v = n('TexVoronoi', feature='DISTANCE_TO_EDGE', i_Scale=.42); wa = n('Mix', data_type='VECTOR', i_0=.12); L.new(geo.outputs['Position'], wa.inputs[4]); L.new(mid.outputs['Color'], wa.inputs[5]); L.new(wa.outputs[1], v.inputs['Vector']); cr = n('MapRange', i_1=0., i_2=.012, i_3=0., i_4=1.); L.new(v.outputs[0], cr.inputs[0]); b = n('Bump', i_Strength=.5, i_Distance=.02); L.new(fine.outputs[0], b.inputs['Height']); b2 = n('Bump', i_Strength=.4, i_Distance=.02); L.new(cr.outputs[0], b2.inputs['Height']); L.new(b.outputs[0], b2.inputs['Normal']); L.new(b2.outputs[0], p.inputs['Normal']); return m
def water():
    """`c` is how far the shore is: pale over the sand, deep further out, foam where it breaks."""
    m, N, L, n = nodes('sea'); p = N['Principled BSDF']; geo = n('NewGeometry'); c = n('Attribute', attribute_name='c'); r = n('ValToRGB'); mr = n('MapRange', i_1=0., i_2=26.); L.new(c.outputs['Fac'], mr.inputs[0]); L.new(mr.outputs[0], r.inputs[0]); e = r.color_ramp.elements; e[0].position, e[0].color = 0, H.lin('#8fb9a6'); e[1].position, e[1].color = 1, H.lin('#1d5566'); q = e.new(.22); q.color = H.lin('#4c9a9c')
    a, b = n('TexNoise', i_Scale=.55, i_Detail=5., i_Distortion=.6), n('TexNoise', i_Scale=2.3, i_Detail=4.); mp = n('Mapping'); mp.inputs['Scale'].default_value = (.45, 1.25, 1); L.new(geo.outputs['Position'], mp.inputs[0]); L.new(mp.outputs[0], a.inputs['Vector']); L.new(mp.outputs[0], b.inputs['Vector'])
    b1, b2 = n('Bump', i_Strength=.55, i_Distance=.42), n('Bump', i_Strength=.4, i_Distance=.10); L.new(a.outputs[0], b1.inputs['Height']); L.new(b.outputs[0], b2.inputs['Height']); L.new(b1.outputs[0], b2.inputs['Normal']); L.new(b2.outputs[0], p.inputs['Normal'])
    # three lines of foam, torn by noise
    no = n('TexNoise', i_Scale=.5, i_Detail=4.); L.new(geo.outputs['Position'], no.inputs['Vector']); w = n('Math', operation='MULTIPLY_ADD', i_1=5., i_2=-2.5); L.new(no.outputs[0], w.inputs[0]); s = n('Math', operation='ADD'); L.new(c.outputs['Fac'], s.inputs[0]); L.new(w.outputs[0], s.inputs[1]); f = n('ValToRGB'); g = n('MapRange', i_1=-1., i_2=9.); L.new(s.outputs[0], g.inputs[0]); L.new(g.outputs[0], f.inputs[0]); E = f.color_ramp.elements; E[0].position, E[0].color = 0, (1, 1, 1, 1); E[1].position, E[1].color = 1, (0, 0, 0, 1)
    for x, v in ((.10, 1.), (.15, .08), (.33, .0), (.36, .75), (.40, .02), (.63, 0.), (.65, .4), (.69, 0.)): k = E.new(x); k.color = (v, v, v, 1)
    lace = n('TexNoise', i_Scale=6., i_Detail=4.); L.new(geo.outputs['Position'], lace.inputs['Vector']); lr = n('MapRange', i_1=.36, i_2=.55); L.new(lace.outputs[0], lr.inputs[0]); mu = n('Math', operation='MULTIPLY'); L.new(f.outputs[0], mu.inputs[0]); L.new(lr.outputs[0], mu.inputs[1]); x = n('Mix', data_type='RGBA'); L.new(mu.outputs[0], x.inputs[0]); L.new(r.outputs[0], x.inputs[6]); x.inputs[7].default_value = (.93, .92, .88, 1); L.new(x.outputs[2], p.inputs['Base Color']); ro = n('MapRange', i_3=.1, i_4=.75); L.new(mu.outputs[0], ro.inputs[0]); L.new(ro.outputs[0], p.inputs['Roughness']); return haze(m, 70, 420.)


def land_palette():
    mat = H.mat; mat('trunk', '#6a4b35', .9, .2, grain=.9, scale=9); mat('shade', '#1c2b14', .95, 0); mat('render', '#e9dcc4', .8, .08, dirt=.25, grain=.3, scale=8); mat('render2', '#d9b592', .8, .08, dirt=.25, grain=.3, scale=8); mat('tile_a', '#a4553a', .8, .28, .012, grain=.3); mat('tile_b', '#6d5a55', .8, .28, .012, grain=.3); mat('slab', '#b9ad9d', .85, .2, .012, dirt=.3, grain=.4, scale=12); mat('paint', '#e7dfcf', .8, .1, dirt=.5); mat('lamp', '#23262b', .4, .05, metal=.5); mat('globe', '#ffd9a0', .5, 0, dirt=0, glow=9.)
    mat('window', '#ffb45c', .6, .3, dirt=.3, glow=2.2); mat('sail', '#f8ead4', .7, .05, leaf=.3); mat('rock', '#8b7d70', .9, .25, .01, dirt=.4, grain=.8, scale=4); mat('chalk', '#f3d6e0', .95, .1, dirt=.6)
def mat_of(house, name):
    key = (house if name in ('siding', 'roof', 'shut', 'scale', 'lit', 'bulb', 'dim', 'pile') else '', name)
    if key not in MATS:
        if name == 'grass': MATS[key] = green('grass', '#5f8430', '#98973f')
        elif name in ('leaf', 'leaf2', 'dark') and house is None and False: pass
        else:
            MATS[key] = H.material(name); MATS[key]['house'] = -1 if house is None else house
            if house is None: haze(MATS[key])
    return MATS[key]


# ---------------------------------------------------------------- turning what was built into objects
def make(name, v, f, mats, idx=None, smoothed=None, bev=0.):
    me = bpy.data.meshes.new(name); me.from_pydata(np.asarray(v).tolist(), [], f); [me.materials.append(m) for m in mats]
    if idx is not None: me.polygons.foreach_set('material_index', np.asarray(idx, np.int32))
    if smoothed is not None: me.polygons.foreach_set('use_smooth', np.array(np.broadcast_to(np.asarray(smoothed, bool), len(f))))
    o = bpy.data.objects.new(name, me); bpy.context.scene.collection.objects.link(o)
    if bev: b = o.modifiers.new('b', 'BEVEL'); b.width = bev; b.segments = 2; b.limit_method = 'ANGLE'; b.angle_limit = .6; b.use_clamp_overlap = True
    return o
def take(house=None, M=None, keep=None, core=None, edge=None):
    """Everything put down since the last call, placed in the street. `keep` says by the middle of each face what stays."""
    M = np.eye(4) if M is None else np.array(M); made, faces, rim = [], [], []
    for (m, bev, sm), (v, f, _) in list(G.items()):
        v = np.vstack(v); mid = np.array([v[list(q)].mean(0) for q in f])
        if keep is not None: ok = keep(m, mid); f = [q for q, k in zip(f, ok) if k]; mid = mid[ok]
        if not f: continue
        w = v @ M[:3, :3].T + M[:3, 3]; made.append(make(m, w, f, [mat_of(house, m)], smoothed=sm, bev=bev))
        if core and not m.startswith(('leaf', 'dark', 'f_', 'bark', 'water', 'grass')): a, b, c, d = core; faces += [w[list(q)] for q, p in zip(f, mid) if a < p[0] < b and c < p[1] < d and p[2] > .02]
        if edge and not m.startswith(('leaf', 'dark', 'f_', 'bark', 'water', 'grass', 'iron', 'steel', 'black', 'sand', 'stone', 'kerb' if house == 0 else 'brass')): rim += [w[list(q)] for q, k in zip(f, edge(m, mid)) if k]
    G.clear(); return (made, faces, rim) if core else made
def proto(name, mats={}):
    """The same as one hidden object, to be planted many times."""
    V, F, I, S, ms, n = [], [], [], [], [], 0
    for (m, bev, sm), (v, f, _) in G.items():
        v = np.vstack(v); q = mats.get(m) or mat_of(None, m)
        if q not in ms: ms.append(q)
        V.append(v); F += [tuple(i + n for i in p) for p in f]; I += [ms.index(q)] * len(f); S += [sm] * len(f); n += len(v)
    G.clear(); o = make(name, np.vstack(V), F, ms, I, S); bpy.context.scene.collection.objects.unlink(o); return o
def plant(o, x, y, z=0., k=1., rz=None, sz=1.): c = o.copy(); bpy.context.scene.collection.objects.link(c); c.location = (x, y, z); c.rotation_euler = (0, 0, R.uniform(0, 6.28) if rz is None else rz); c.scale = (k, k, k * sz); return c
def sow(o, p, k):
    """Many small copies, one on each of a cloud of little squares."""
    n = len(p); a = R.uniform(0, 2 * pi, n); c, s = np.cos(a) * k / 2, np.sin(a) * k / 2; v = np.stack([p + np.stack([q * c - r * s, q * s + r * c, 0 * c], 1) for q, r in ((-1, -1), (1, -1), (1, 1), (-1, 1))], 1).reshape(-1, 3); h = make(o.name + '_field', v, [(4 * i, 4 * i + 1, 4 * i + 2, 4 * i + 3) for i in range(n)], [])
    c = o.copy(); bpy.context.scene.collection.objects.link(c); c.parent = h; h.instance_type = 'FACES'; h.use_instance_faces_scale = True; h.instance_faces_scale = 1; h.show_instancer_for_render = False; h.show_instancer_for_viewport = False


# ---------------------------------------------------------------- things that grow, made once
def tuft(n, r, h, w=.012, lean=.05):
    p = R.normal(0, r * .55, (n, 2)); a = R.uniform(0, 2 * pi, n); s = R.uniform(.5, 1.35, n) * h; l = R.normal(0, lean, (n, 2)); z = np.zeros(n); dx, dy = np.cos(a) * w, np.sin(a) * w; m = p + l * .4
    v = np.stack([np.stack([p[:, 0] - dx, p[:, 1] - dy, z], 1), np.stack([p[:, 0] + dx, p[:, 1] + dy, z], 1), np.stack([m[:, 0] + dx * .7, m[:, 1] + dy * .7, s * .6], 1), np.stack([m[:, 0] - dx * .7, m[:, 1] - dy * .7, s * .6], 1), np.stack([p[:, 0] + l[:, 0] * 1.4, p[:, 1] + l[:, 1] * 1.4, s], 1)], 1).reshape(-1, 3); put('grass', v, [q for i in range(n) for q in ((5 * i, 5 * i + 1, 5 * i + 2, 5 * i + 3), (5 * i + 3, 5 * i + 2, 5 * i + 4))])
def spray(c, r, n, size):
    """Leaves through the depth of a bough, loose at its rim."""
    c, r = np.asarray(c, float), np.asarray(r, float); d = R.normal(0, 1, (n, 3)); d /= np.linalg.norm(d, axis=1)[:, None]; d[:, 2] = np.where(d[:, 2] < -.45, -d[:, 2], d[:, 2]); q = c + d * r * (R.uniform(.45, 1.0, (n, 1)) + R.exponential(.09, (n, 1))); a = np.cross(d + R.normal(0, .6, (n, 3)), R.normal(0, 1, (n, 3))); a /= np.linalg.norm(a, axis=1)[:, None]; b = np.cross(d + R.normal(0, .5, (n, 3)), a); b /= np.linalg.norm(b, axis=1)[:, None]; s = size * R.uniform(.6, 1.35, (n, 1)); u = np.cross(a, b) * .2
    put('leaf', np.stack([q - b * s, q + a * s * .55 + u * s, q + b * s, q - a * s * .55 + u * s], 1).reshape(-1, 3), [t for i in range(n) for t in ((4 * i, 4 * i + 1, 4 * i + 2), (4 * i, 4 * i + 2, 4 * i + 3))])
def crown(c, r, n_c, rc):
    """A crown of many overlapping boughs, open here and there."""
    c, r = np.array(c, float), np.array(r, float); pts = []
    for _ in range(n_c * 40):
        d = R.normal(0, 1, 3); d /= np.linalg.norm(d); d[2] = abs(d[2]) if d[2] < -.5 else d[2]; p = c + d * r * R.uniform(.5, .95)
        if all(np.linalg.norm((p - q) / r) > .24 for q in pts): pts.append(p)
        if len(pts) >= n_c: break
    ball('shade', *c, r[0] * .5, r[2] / r[0], 8)
    for p in pts: q = rc * R.uniform(.6, 1.35); spray(p, (q, q, q * .62), int(1500 * q * q) + 120, .085)
    return pts
def oak(h, r, n=34):
    c = (0, 0, h * .64); pts = crown(c, (r, r, h * .34), n, r * .34); tube('trunk', [(0, 0, -.1), (.08, .02, h * .2), (-.04, .06, h * .42)], .2, 10); lathe('trunk', [(.42, -.05), (.27, .14), (.2, .5)]); [tube('trunk', [(-.02, .04, h * R.uniform(.25, .4)), tuple((np.array(p) + c) / 2 - (0, 0, .3)), tuple(p)], .07, 6) for p in pts[:12]]
def poplar(h, r):
    for i in range(16): t = i / 15; q = r * (sin(pi * min(1, .16 + t * .84)) ** .7) + .15; H.leaves('leaf', (R.normal(0, .1), R.normal(0, .1), h * (.12 + .84 * t)), (q, q, h * .075), int(1000 * q * q) + 150, .12, -1.)
    cyl('shade', (0, 0, h * .1), (0, 0, h * .85), r * .5, r * .15, 8); cyl('trunk', (0, 0, -.1), (0, 0, h * .3), .16, .12)
def shrub(r, h, fl=()):
    ball('shade', 0, 0, h * .4, r * .7, h / r * .7, 8)
    for i in range(6): a = R.uniform(0, 6.3); H.leaves('leaf', (cos(a) * r * .4, sin(a) * r * .4, h * R.uniform(.35, .6)), (r * .62, r * .62, h * .42), int(900 * r * r) + 120, .075, -.7)
    for i in range(26 if fl else 0): a, e = R.uniform(0, 6.3), R.uniform(.1, 1.4); H.flower(cos(a) * cos(e) * r * .98, sin(a) * cos(e) * r * .98, h * .42 + sin(e) * h * .6, .075, fl[i % len(fl)])
def hedge(l=1., w=.62, h=1.1):
    box('shade', 0, 0, 0, l, w * .72, h * .88, bev=0); n = 1500; u = R.uniform(-1, 1, (n, 3)); s = np.where(R.random(n) < .38, 2, 1); s = np.where(R.random(n) < .03, 0, s); u[np.arange(n), s] = np.where(R.random(n) < .5, 1, -1); u[s == 2, 2] = 1; c = u * (l / 2, w / 2, h / 2) * R.uniform(.92, 1.07, (n, 1)) + (0, 0, h / 2); a = R.normal(0, 1, (n, 3)); a /= np.linalg.norm(a, axis=1)[:, None]; b = np.cross(a, R.normal(0, 1, (n, 3))); b /= np.linalg.norm(b, axis=1)[:, None]; k = R.uniform(.04, .075, (n, 1)); put('leaf', np.stack([c - b * k, c + a * k * .5, c + b * k, c - a * k * .5], 1).reshape(-1, 3), [(4 * i, 4 * i + 1, 4 * i + 2, 4 * i + 3) for i in range(n)])


# ---------------------------------------------------------------- the place
def build(V):
    t0 = time.time(); MATS.clear(); G.clear(); H.KINDS.clear(); H.R = np.random.default_rng(4); H.palette(); H.KINDS['lit'].update(color=H.lin('#ff9226') and '#ff9226', glow=2.1, dirt=.35); land_palette(); H.mat('sand', '#e2c591', .95, .05, dirt=.12, grain=.5, scale=26)
    cx, cy, cz = V['cam']; road, coast = Line(V['road']), Line(V['coast'], .8); sites = [Matrix.Translation((x, y, 0)) @ Matrix.Rotation(math.radians(a), 4, 'Z') @ Matrix.Scale(k, 4) for x, y, a, k in V['houses']]; back = [np.array(m.inverted()) for m in sites]; local = lambda i, x, y: (back[i][0, 0] * x + back[i][0, 1] * y + back[i][0, 3], back[i][1, 0] * x + back[i][1, 1] * y + back[i][1, 3]); tall = V['size'][1] > V['size'][0]
    H.plot = lambda *a, **k: None; bare = []; H.lawn = lambda ok, *a, **k: bare.append(ok) if not a else LAWN(ok, *a, **k)
    # The houses with their gardens. Fences between neighbours go, hedges take their place; the last one leaves its own bit of sea for the real one.
    keeps = [lambda m, p: ~((p[:, 0] > 5.75) & (p[:, 1] > -3.7)), lambda m, p: ~((np.abs(p[:, 0]) > 5.84) & (p[:, 1] > -3.7)), lambda m, p: ~((p[:, 0] < -3.55) & (p[:, 2] < 1.6) & (m not in ('bark',))) & (m != 'water')]; faces, rims = [], []
    for i, f in enumerate((H.family, H.grandma, H.beach)): H.R = np.random.default_rng(4); f(); _, a, b = take(i, sites[i], keeps[i], CORE[i], EDGE[i]); faces.append(a); rims.append(b)
    rims[2] += [np.array([sites[2] @ Vector(q) for q in ((a, b, 0), (c, d, 0), (c, d, 1.6), (a, b, 1.6))]) for a, b, c, d in ((-3, -2.5, 3.9, -2.5), (-3, 3.7, -3, -2.5), (3.9, -2.5, 3.9, 3.7))]   # the open space below the deck counts as house
    print(f'houses {time.time() - t0:.0f}s')

    # ground: level along the street, hills inland, sand down to the water
    def sandy(x, y): u, v = local(2, x, y); c = coast.off(x, y)[0]; k = V['houses'][2][3]; d = np.maximum(np.abs(u - .4) - 5.6, np.abs(v + .2) - 5.4) * k; return np.maximum(smooth((6.5 * k + 5 * (fbm(x, y, .12, 5) - .5) - c) / 2.6), smooth((1.4 + 3 * (fbm(x, y, .3, 6) - .5) - d) / 2.2))
    def height(x, y):
        o, a, k = road.off(x, y); c = coast.off(x, y)[0]; far = np.min([np.hypot(x - q[0], y - q[1]) / q[3] for q in V['houses']], 0); d = np.minimum(np.abs(o), far); rise = smooth((d - 15) / 70) * (4 + 15 * fbm(x, y, .013, 3)) * smooth((c - 12) / 50) * (y > cy + 20) + smooth((d - 9) / 14) * .9 * (fbm(x, y, .06, 4) - .35) * (np.abs(o) > 5); return np.where(c < 9, np.interp(c, [-14, 0, 2.5, 9], [-2.4, -.52, -.22, 0]) + rise * 0, rise) - .02

    for x0, x1, y0, y1, st in ((-46, 46, cy + 8, cy + 98, .55), (-420, 200, cy + 90, cy + 520, 4.)):
        X, Y = np.meshgrid(np.arange(x0, x1, st), np.arange(y0, y1, st)); Z = height(X, Y) - (.35 if st > 1 else 0); nx, ny = X.shape[1], X.shape[0]; q = np.arange(nx * ny).reshape(ny, nx); f = np.stack([q[:-1, :-1], q[:-1, 1:], q[1:, 1:], q[1:, :-1]], -1).reshape(-1, 4); o = make('ground', np.stack([X, Y, Z], -1).reshape(-1, 3), f.tolist(), [MATS.setdefault(('', 'ground'), None) or ground()], smoothed=True); MATS[('', 'ground')] = o.data.materials[0]
        c = coast.off(X, Y)[0]; [(o.data.attributes.new(n, 'FLOAT', 'POINT'), o.data.attributes[n].data.foreach_set('value', np.ravel(v).astype(np.float32))) for n, v in (('sand', sandy(X, Y) if st < 1 else smooth((8 - c) / 3)), ('wet', smooth((2.6 - c) / 1.6)))]
    # sea
    sea = water()
    for x0, x1, y0, y1, st, z in ((-60, 80, cy + 8, cy + 150, 1.0, -.5), (-900, 1500, cy + 140, cy + 2200, 40., -.52), (79, 700, cy + 8, cy + 142, 20., -.51)):
        X, Y = np.meshgrid(np.arange(x0, x1 + st, st), np.arange(y0, y1 + st, st)); ny, nx = X.shape; q = np.arange(nx * ny).reshape(ny, nx); f = np.stack([q[:-1, :-1], q[:-1, 1:], q[1:, 1:], q[1:, :-1]], -1).reshape(-1, 4); o = make('sea', np.stack([X, Y, 0 * X + z], -1).reshape(-1, 3), f.tolist(), [sea], smoothed=True); o.data.attributes.new('c', 'FLOAT', 'POINT'); o.data.attributes['c'].data.foreach_set('value', np.ravel(-coast.off(X, Y)[0]).astype(np.float32))
    HILLS = []
    # far hills, one behind the other, running out into the sea as a headland
    hill = meadows()
    for d, h0, h1, x1, seed in ((150, 9, 15, 20, 1), (240, 13, 22, 70, 2), (380, 16, 32, 120, 3), (620, 18, 44, 40, 7)):
        d = d * (1.5 if tall else 1); u = np.linspace(-420, x1, 260); z = (h0 + (h1 - h0) * 1.7 * (fbm(u, u * 0, .013, seed) - .1)) * smooth((x1 - u) / 90) * (cz / 12) ** .7; v = np.concatenate([np.stack([u, 0 * u + cy + d + 40 * r * r, np.maximum(-3, z * (1 - (1 - r) ** 2) - 1.6)], 1) for r in np.linspace(0, 1, 9)]); m = len(u); HILLS.append(v[(np.arange(len(v)) >= m * 1)]); make('hills', v, [(j * m + i, j * m + i + 1, (j + 1) * m + i + 1, (j + 1) * m + i) for j in range(8) for i in range(m - 1)], [hill], smoothed=True)
    print(f'land {time.time() - t0:.0f}s')

    # road: worn asphalt, kerbs, flagged pavements
    n = len(road.s); E = np.array([-2.15, -1.9, -1.2, 0, 1.2, 1.9, 2.15]); zz = np.array([.0, .012, .035, .05, .035, .012, .0]); v = np.stack([np.column_stack([road.p + road.n * (e * road.k)[:, None], np.full(n, z)]) for e, z in zip(E, zz)], 1).reshape(-1, 3); o = make('road', v, [(i * 7 + j, i * 7 + j + 1, i * 7 + j + 8, i * 7 + j + 7)[::-1] for i in range(n - 1) for j in range(6)], [asphalt()], smoothed=True)
    end = smooth((road.s - road.s[-1] + 13) / 11); o.data.attributes.new('edge', 'FLOAT', 'POINT'); o.data.attributes['edge'].data.foreach_set('value', np.ravel(np.array([.75, .3, .05, .0, .05, .3, .75])[None] * .8 + end[:, None] * 1.7).astype(np.float32)); L = road.s[-1]
    x, y, a, k = road(L); [box('kerb', x + cos(q + a) * 2.25 * k, y + sin(q + a) * 2.25 * k, -.04, .16, .5 * k, .15, rz=q + a, bev=.03) for q in np.linspace(-pi / 2, pi / 2, 14)]; plate('slab', [(x + cos(q + a) * 2.2 * k, y + sin(q + a) * 2.2 * k, -.05) for q in np.linspace(-pi / 2, pi / 2, 20)], (0, 0, .06), 0)
    drive = lambda x, y: ((lambda u, v: (2.95 < u < 5.7) and v < -3)(*local(0, x, y)))
    s = 0.
    while s < L - .1:
        x, y, a, k = road(s + .45); l = .9 * k
        for sd in (-1, 1): X, Y = road(s + .45, sd * 2.24 * k)[:2]; l1 = math.dist(road(s, sd * 2.24 * k)[:2], road(s + l, sd * 2.24 * k)[:2]); low = drive(X, Y) and sd > 0; box('kerb', X, Y, -.1, max(.1, l1 - .025), .17, .15 if low else .235, rz=a, bev=.03)
        s += l
    for sd in (1, -1):
        s = 0.
        while s < L - .4:
            l = .78 * road(s)[3] * R.uniform(.97, 1.03)
            for j in range(2): k = road(s)[3]; e = sd * (2.64 + .56 * j) * k; X, Y, a, _ = road(s + l / 2, e); box('slab', X, Y, -.05, max(.1, math.dist(road(s, e)[:2], road(s + l, e)[:2]) - .03), .54 * k, .155 + R.uniform(-.006, .006), rz=a + R.normal(0, .004), bev=.014)
            s += l
    s = 1.
    while s < L - 9: x, y, a, k = road(s); box('paint', x, y, .044, 1.5, .1, .008, rz=a, bev=0); s += 4.2
    x, y, a, k = road(L * .47, -.9); lathe('lamp', [(0, .055), (.34, .055), (.36, .05)], x, y, 0, 28)
    take(None)

    # lawn, dune grass
    ts = []; [(tuft(60, .2, .1), ts.append(proto(f'tuft{i}'))) for i in range(6)]; dune = []; [(tuft(38, .22, .42, .012, .16), dune.append(proto(f'dune{i}', {'grass': MATS.setdefault(('', 'dune'), None) or green('dune', '#8f9450', '#bfae68')}))) for i in range(4)]
    N = 330000; dep = (cy + 9) + (np.sqrt(R.random(N)) * 62 if not tall else R.random(N) ** .8 * 80); half = (dep - cy) * (V['size'][0] / max(V['size']) * 18 / V['focal'] + .08); x = R.uniform(-1, 1, N) * half; y = dep; o, _, k = road.off(x, y); c = coast.off(x, y)[0]; sd = sandy(x, y) + (fbm(x, y, .9, 8) - .5) * .5; ok = (np.abs(o) > 3.62 * k) & (sd < .42)
    for i in range(2): u, v = local(i, x, y); ins = (np.abs(u) < 6.4) & (v > -5.2) & (v < 5); ok &= ~ins | bare[i](u, v)
    p = np.stack([x, y, height(x, y)], 1)[ok]; dk = (dep[ok] - cy); size = np.clip(dk / 42, .8, 1.8) * R.uniform(.8, 1.25, len(p)); keep = R.random(len(p)) < np.clip(1.5 - dk / 95, .25, 1); p, size = p[keep], size[keep]; w = R.integers(0, 6, len(p)); [sow(q, p[w == i], size[w == i]) for i, q in enumerate(ts)]; print('tufts', len(p))
    N = 26000; x = R.uniform(-32, 34, N); y = R.uniform(cy + 14, cy + (75 if not tall else 118), N); u, v = local(2, x, y); o, _, k = road.off(x, y); c = coast.off(x, y)[0]; sd = sandy(x, y); clump = fbm(x, y, .45, 9); ok = (np.abs(o) > 3.7 * k) & (sd > .3) & (c > 3) & (clump > .5 + .16 * (sd > .85)) & ~((np.abs(u - .8) < 4.6) & (v > -4.6) & (v < 4.5)); p = np.stack([x, y, height(x, y)], 1)[ok]; w = R.integers(0, 4, len(p)); [sow(q, p[w == i], R.uniform(.7, 1.3, (w == i).sum()) * (1 if not tall else 1.4)) for i, q in enumerate(dune)]

    N = 9000; x = R.uniform(-26, 30, N); y = R.uniform(cy + 16, cy + 60, N); o, _, k = road.off(x, y); ok = (o < -4 * k) & (sandy(x, y) < .3) & (fbm(x, y, .28, 31) > .57); p = np.stack([x, y, height(x, y)], 1)[ok]
    for m in ('f_white', 'f_yellow'): H.flower(0, 0, .13, .055, m); cyl('leaf', (0, 0, 0), (0, 0, .12), .008, n=4); q = proto('daisy' + m); w = R.random(len(p)) < (.75 if m == 'f_white' else .2); sow(q, p[w], R.uniform(.7, 1.2, w.sum()))
    # trees and hedges
    g1, g2, g3, g4 = green('crown', '#4c7a2e', '#7f9238'), green('crown2', '#5f8233', '#a39a3e'), green('crown3', '#3f6a35', '#5d7f3a'), green('hedge', '#3f6d2b', '#5c7f31'); P = {}
    for n, f, m in (('oak1', lambda: oak(7.2, 2.7), g1), ('oak2', lambda: oak(6.0, 2.3, 28), g2), ('oak3', lambda: oak(8.4, 3.0, 40), g3), ('pop', lambda: poplar(9.5, 1.05), g3), ('sh1', lambda: shrub(.8, 1.0), g1), ('sh2', lambda: shrub(.7, .8, ('f_rose', 'f_white')), g4), ('sh3', lambda: shrub(.75, .9, ('f_violet', 'f_blue')), g1), ('hedge', hedge, g4), ('hedge2', hedge, g4)): f(); P[n] = proto(n, {'leaf': m})
    def row(a, b, k=1., h=1.): a, b = np.array(a, float), np.array(b, float); L = np.linalg.norm(b - a); n = max(1, round(L / k)); [plant(P['hedge' if i % 2 else 'hedge2'], *(a + (b - a) * (i + .5) / n), 0, k, math.atan2(*(b - a)[::-1]) + pi * R.integers(2), h) for i in range(n)]
    W = lambda i, u, v: tuple((sites[i] @ Vector((u, v, 0)))[:2])
    row(W(0, 6.15, -3.6), W(0, 6.15, 4.6)); row(W(0, -6.1, 4.9), W(0, 6.2, 4.9), 1.05); row(W(1, -5.6, 4.9), W(1, 6.2, 4.9), 1.05)
    if tall: row(W(1, -6.2, -3.4), W(1, -6.2, 4.8), 1.1); row(W(1, 6.2, -3.4), W(1, 6.2, 4.8), 1.1)
    else: row(W(1, 6.3, -3.4), W(1, 6.3, 4.8))
    PLANTS = {'wide': [('oak1', -21.5, 1.5, 1.1), ('oak3', -18.5, 7, 1.05), ('oak2', -24, -5.5, 1.1), ('pop', -7.2, 6.4, .95), ('pop', -5.7, 8.2, 1.05), ('oak2', -11.5, 9.5, 1.1), ('oak3', 1.5, 13.5, 1.0), ('oak1', -4.5, 14, 1.1), ('oak2', 7.3, 11.6, .72), ('oak1', -20.5, -21.5, .95), ('sh2', -4.6, -3.2, .8), ('sh1', 5.6, .8, .9), ('sh3', 5.2, -1.4, .7), ('sh1', -17.8, -2.2, 1.), ('sh3', -18.4, -4.6, .9),
                       ('sh1', 7.9, -13.2, 1.1), ('sh3', 8.9, -12.2, .8), ('sh2', 7.0, -14.3, .8), ('oak2', 9.4, -14.2, .5), ('oak3', -17.5, -27.5, 1.15), ('oak2', -23, -14.5, 1.1)],
              'tall': [('oak1', -11.5, 5.4, .85), ('oak2', 13.8, 3.2, 1.05), ('oak3', 15.5, 15, 1.2), ('oak1', 13.2, 22, 1.2), ('oak2', 6.5, 25, 1.0), ('oak3', -16.5, 20, 1.25), ('oak1', -17, 30, 1.4), ('oak2', -20, 41, 1.6), ('oak3', -24, 52, 1.7), ('sh3', -2.0, 27.5, 1.3), ('sh1', -.6, 29, 1.4), ('sh2', 10.6, -2.4, 1.), ('sh1', 10.8, .4, 1.2), ('sh3', 11, 6.8, 1.1), ('sh1', -13.4, 10, 1.3), ('sh2', -12.6, 17, 1.2), ('sh3', -13.4, 25, 1.5), ('sh1', -5.4, 24, 1.4), ('sh2', -5.6, 17.6, 1.1), ('sh1', 8, -9.5, 1.1), ('sh2', 7.2, -10.8, .9), ('sh3', -11.6, -8.5, 1.), ('sh1', 2.5, 36.5, 1.5)]}['tall' if tall else 'wide']
    for n, x, y, k in PLANTS: plant(P[n], x, y, float(height(np.array([x]), np.array([y]))[0]) - .02, k)
    # woods on the slopes
    xs = R.uniform(-150, 60, 2600); ys = R.uniform(cy + 62, cy + 260, 2600); o = np.abs(road.off(xs, ys)[0]); c = coast.off(xs, ys)[0]; ok = (c > 16) & (o > 14) & (np.min([np.hypot(xs - q[0], ys - q[1]) / q[3] for q in V['houses']], 0) > 13) & (np.abs(xs) < (ys - cy) * .66 + 12); wood = fbm(xs, ys, .035, 12) + .1 * R.random(2600); xs, ys, wood = xs[ok], ys[ok], wood[ok]; hs = height(xs, ys); got = []
    for x, y, z, w in zip(xs, ys, hs, wood):
        if w > .56 or R.random() < .06: plant(P[('oak1', 'oak2', 'oak3', 'oak1', 'oak3', 'pop')[R.integers(6)]], x, y, z - .1, R.uniform(.8, 1.35) * (1.25 if tall else 1.)); got.append((x, y))
    v = np.concatenate(HILLS); v = v[(v[:, 2] > 2) & (np.abs(v[:, 0] - cx) < (v[:, 1] - cy) * .62)]; q = v[R.integers(0, len(v), 26000)] + np.column_stack([R.uniform(-3, 3, 26000), R.uniform(-3, 3, 26000), np.full(26000, -.8)]); w = fbm(q[:, 0], q[:, 1], .022, 21) + .12 * fbm(q[:, 0], q[:, 1], .2, 22); q = q[(w > .60) | (R.random(26000) < .02)][:9000]; sow(P['sh1'], q, R.uniform(3.2, 6.5, len(q)))
    # a village on the far side of the fields
    for i, (wall, roof, w, d, h) in enumerate((('render', 'tile_a', 8, 6.5, 4.6), ('render2', 'tile_b', 9.5, 6.5, 5.0), ('render', 'tile_b', 6.5, 6.5, 5.4))):
        rh = d * .42; box(wall, 0, 0, -1, w, d, h + 1, bev=0); plate(wall, [(-w / 2, -d / 2, h), (-w / 2, d / 2, h), (-w / 2, 0, h + rh)], (w, 0, 0), 0)
        for s in (-1, 1): o = np.array((-w / 2 - .4, s * (d / 2 + .45), h - .45 * rh / (d / 2))); V2 = math.hypot(d / 2 + .45, rh + .45 * rh / (d / 2)); H.tiles(roof, o, (1, 0, 0), (0, -s * d / 2, rh), w + .8, V2, .42, .5)
        for x in np.linspace(-w / 2 + 1.4, w / 2 - 1.4, 3 if w < 9 else 4):
            for z in (.9, h - 1.9): box('render' if wall != 'render' else 'slab', x, -d / 2 - .02, z - .12, 1.3, .1, 1.6, bev=0); box('window' if R.random() < .6 else 'dim', x, -d / 2 - .05, z, 1.0, .08, 1.35, bev=0); box('white', x, -d / 2 - .1, z, .07, .05, 1.35, bev=0); box('white', x, -d / 2 - .1, z + .65, 1.0, .05, .07, bev=0)
        for s in (-1, 1): box('window' if s < 0 else 'dim', s * (w / 2 + .03), 0, h - 1.4, .08, 1.0, 1.3, bev=0)
        box('brick', w * .28, d * .1, h + rh * .4, .8, .7, rh * .6 + 1.3); P[f'cot{i}'] = proto(f'cot{i}')
    COTS = {'wide': [(-35, 40, 14), (-44, 50, 30), (-37, 62, 6), (-55, 64, 40), (-50, 78, 18), (-64, 86, 25), (-72, 104, 5), (-58, 98, 12), (-86, 118, 30), (-34, 54, -10)], 'tall': [(-38, 62, 25), (-42, 60, 35)]}['tall' if tall else 'wide']
    for i, (x, y, a) in enumerate(COTS): plant(P[f'cot{i % 3}'], x, y, float(height(np.array([x]), np.array([y]))[0]), 1.0 if not tall else 1.2, math.radians(a)) if coast.off(np.array([x]), np.array([y]))[0][0] > 6 else print('cottage in the sea', x, y)

    # street lamps, each with its own pool of light
    LAMPS = {'wide': (21.8, 38.0, 57.2, 74.0), 'tall': (24, 39, 52, 65, 80, 95)}['tall' if tall else 'wide']
    for i, s in enumerate(LAMPS):
        x, y, a, k = road(s, (-1 if not tall else (1 if i in (1, 4) else -1)) * 3.36 * road(s)[3])
        with at(x, y, 0, rz=a, k=k * .95):
            lathe('lamp', [(.2, 0), (.2, .12), (.12, .2), (.1, .9), (.13, .95), (.065, 1.05), (.05, 3.5), (.1, 3.55), (.05, 3.62)], n=14); lathe('globe', [(.0, 3.66), (.13, 3.66), (.19, 4.05), (.0, 4.05)], n=8); [beam('lamp', (cos(q) * .135, sin(q) * .135, 3.64), (cos(q) * .2, sin(q) * .2, 4.07), .022, bev=0) for q in np.linspace(0, 2 * pi, 7)[:-1]]; lathe('lamp', [(.25, 4.06), (.22, 4.12), (.07, 4.32), (.03, 4.36), (.045, 4.42), (0, 4.5)], n=14); beam('lamp', (-.3, 0, 3.3), (.3, 0, 3.3), .03)
        l = bpy.data.lights.new('lamp', 'POINT'); l.energy = 95 * k * k; l.color = (1, .62, .3); l.shadow_soft_size = .16; q = bpy.data.objects.new('lamp', l); bpy.context.scene.collection.objects.link(q); q.location = (x, y, 3.45 * k * .95)
    # bits of family life
    S = {'wide': dict(bench=(36.6, -4.6), hop=(33.0, 2.9), bike=(47.5, 3.95), board=(58.5, 3.6)), 'tall': dict(bench=(28, -4.8), hop=(18.5, 2.9), bike=(53, 4.6), board=(57, 3.4))}['tall' if tall else 'wide']
    x, y, a = (6.4, -15.2, math.radians(38)) if not tall else (*road(28, -4.8)[:2], road(28)[2] + pi)
    with at(x, y, .02, rz=a, k=1.05): [box('wood', 0, -.22 + i * .13, .44, 1.7, .11, .045, bev=.01) for i in range(4)]; [box('wood', 0, .27 + i * .03, .6 + i * .15, 1.7, .04, .12, rx=-.2, bev=.01) for i in range(3)]; [(box('iron', s * .72, 0, 0, .06, .5, .44), beam('iron', (s * .72, .24, .4), (s * .72, .36, 1.02), .05)) for s in (-1, 1)]
    for i, j in enumerate((0, 0, (-1, 1), 0, (-1, 1), 0)):
        for q in (j if j else (0,)): x, y, a, k = road(S['hop'][0] + i * .46, S['hop'][1] + q * .23); [box('chalk', x + cos(a) * e * .2 - sin(a) * f * .2, y + sin(a) * e * .2 + cos(a) * f * .2, .098, *((.03, .42) if e else (.42, .03)), .012, rz=a, bev=0) for e, f in ((-1, 0), (1, 0), (0, -1), (0, 1))]
    if not tall:
        with at(-6.6, -17.2, .03, rz=.35):   # a picnic on the green
            for i in range(8):
                for j in range(6): box(('red', 'foam', 'foam', 'rose')[(i % 2) + 2 * (j % 2)], -.98 + i * .28, -.7 + j * .28, .05 + R.uniform(0, .008), .285, .285, .012, bev=0)
            lathe('wood', [(0, 0), (.24, 0), (.3, .26), (.27, .26), (.22, .04)], .55, .3, .06, 18); tube('wood', [(.55 + cos(q) * .27, .3, .3 + sin(q) * .26) for q in np.linspace(0, pi, 9)], .018, 6); [ball(c, .55 + u, .3 + v, .32, .085, n=10) for c, u, v in (('red', -.08, .05), ('f_yellow', .09, -.04), ('red', .02, -.1))]; [lathe('foam', [(0, 0), (.13, .0), (.17, .03)], u, v, .066, 16) for u, v in ((-.4, .2), (-.1, -.35))]; lathe('cyan', [(0, 0), (.05, 0), (.06, .13)], -.65, -.1, .066, 12); ball('red', -1.75, .5, .2, .2, n=16)
        for i in range(17): t = i / 16; x, y = 8.6 + 5.6 * t, -7.4 - 2.6 * t - .9 * sin(t * 3); box('deck', x, y, float(height(np.array([x]), np.array([y]))[0]) + .03, .3, 1.35, .05, rz=-.42 - .35 * cos(t * 3) + R.normal(0, .03), bev=.01)   # boards over the sand
    x, y, a, k = road(*S['bike']); H.bicycle(x, y, a + .15, 'cyan', .1)
    with at(*road(*S['board'])[:3], 0): pass
    take(None)
    for i, (n, w) in enumerate({'wide': [('mudpup', (0, 0, 1, 2.9))], 'tall': [('mudpup', (0, 0, 1, 2.9))]}['tall' if tall else 'wide']):
        before = set(bpy.data.objects); bpy.ops.import_scene.gltf(filepath=os.path.join(ROOT, f'public/models/{n}.glb')); new = [o for o in bpy.data.objects if o not in before]; bpy.context.view_layer.update(); pts = np.array([o.matrix_world @ Vector(c) for o in new if o.type == 'MESH' for c in o.bound_box]); lo, hi = pts.min(0), pts.max(0); ext = hi - lo; k = w[3] / ext[:2].max(); long = 0 if ext[0] > ext[1] else 1
        if w[2]: x, y = W(0, 4.35, -1.15); a = math.radians(V['houses'][0][2]) - pi / 2
        else: x, y, a, _ = road(w[0], w[1] * road(w[0])[3])
        e = bpy.data.objects.new(n, None); bpy.context.scene.collection.objects.link(e); [setattr(o, 'parent', e) for o in new if o.parent is None]; m = (lo + hi) / 2; T = Matrix.Translation((x, y, .06)) @ Matrix.Rotation(a + (pi / 2 if long else 0), 4, 'Z') @ Matrix.Scale(k, 4) @ Matrix.Translation((-m[0], -m[1], -lo[2])); e.matrix_world = T; print(n, 'size', ext.round(2), [o.type for o in new][:6])
    van(V)
    # at the water: a jetty, boats, a lighthouse on the headland
    jx, jy, ja, jl, jk = {'wide': (15.4, -9.6, -52, 9, 1.0), 'tall': (12, 30, -18, 10, 1.5)}['tall' if tall else 'wide']
    with at(jx, jy, 0, rz=math.radians(ja), k=jk): [box('deck', i * .24, R.uniform(-.02, .02), .1 + R.uniform(-.006, .006), .21, 1.5, .055, rz=R.uniform(-.015, .015), bev=.01) for i in range(int(jl / .24))]; [box('dkwood', jl / 2 - .1, s * .55, .0, jl, .12, .12) for s in (-1, 1)]; [cyl('bark', (q, s * .74, -1.6), (q, s * .74, .62 if j % 2 else .3), .085, .08, 10) for j, q in enumerate(np.linspace(1.2, jl - .3, 6)) for s in (-1, 1)]
    def rowing(x, y, a, c, k=1.15, z=-.6):
        with at(x, y, z, rz=a, k=k, rx=.12 if z > -.5 else 0):
            hull = [[(x, s * w * q, h) for s, q, h in ((-1, 1, .42), (-1, .82, .12), (0, 0, .0), (1, .82, .12), (1, 1, .42))] for x, w in ((-1.2, .34), (-.8, .47), (-.1, .54), (.5, .47), (.95, .3), (1.35, .03))]; v = [p for r in hull for p in r]; f = [(i * 5 + j, i * 5 + j + 1, i * 5 + j + 6, i * 5 + j + 5) for i in range(5) for j in range(4)] + [(0, 1, 2, 3, 4)]; put(c, v, f, 0, True); put('cream', [(p[0] * .95, p[1] * .9, p[2] + .03) for p in v], [q[::-1] for q in f], 0, True); [tube('cream', [(r[j][0], r[j][1], .43) for r in hull], .035, 6) for j in (0, 4)]; [box('wood', q, 0, .27, .2, .86, .04) for q in (-.6, .2)]; [cyl('wood', (-.4, s * .16, .4), (.9, s * .4, .34), .022) for s in (-1, 1)]
    def sail(x, y, a, k):
        with at(x, y, -.6, rz=a, k=k): hull = [[(q, s * w * e, h) for s, e, h in ((-1, 1, .7), (-1, .7, .1), (0, 0, -.1), (1, .7, .1), (1, 1, .7))] for q, w in ((-2.2, .5), (-1, .85), (.4, .85), (1.7, .5), (2.8, .04))]; v = [p for r in hull for p in r]; put('white', v, [(i * 5 + j, i * 5 + j + 1, i * 5 + j + 6, i * 5 + j + 5) for i in range(4) for j in range(4)] + [(0, 1, 2, 3, 4)], 0, True); plate('deck', [(p[0], p[1], .62) for r in hull for p in (r[0],)] + [(p[0], p[1], .62) for r in hull[::-1] for p in (r[4],)], (0, 0, .03), 0); cyl('wood', (.4, 0, .6), (.4, 0, 6.6), .06, .04); put('sail', [(.3, 0, 1.2), (-2.0, .25, 1.2), (-.9, .3, 3.6), (.3, 0, 6.3)], [(0, 1, 2, 3)]); put('sail', [(.55, 0, 5.6), (2.7, 0, .9), (.8, -.3, 1.2)], [(0, 1, 2)])
    for q in {'wide': [(10.4, -16.4, .95, 'red', 1.15, -.24), (19.4, -8.6, 2.1, 'blue')], 'tall': [(19, 27.5, .4, 'red', 1.8), (17.5, 36, 2.0, 'blue', 1.7)]}['tall' if tall else 'wide']: rowing(*q)
    for q in {'wide': [(27, 48, .6, 1.2), (4, 118, 2.6, 1.5), (52, 90, .2, 1.4)], 'tall': [(16, 92, .5, 1.5), (4.5, 122, 2.5, 1.5)]}['tall' if tall else 'wide']: sail(*q)
    lx, ly, lk = {'wide': (41, 178, 1.3), 'tall': (31, 172, 1.35)}['tall' if tall else 'wide']
    with at(lx, ly, 5, k=lk):
        [lathe('white' if i % 2 == 0 else 'red', [(1.9 - .16 * i, i * 1.7), (1.9 - .16 * (i + 1), (i + 1) * 1.7)], n=20) for i in range(5)]; lathe('lamp', [(1.5, 8.5), (1.5, 8.7), (1.0, 8.7)], n=20); lathe('globe', [(.65, 8.7), (.65, 10)], n=12); lathe('red', [(.95, 10), (0, 11)], n=20)
    make('islet', *(lambda A, Rr: ([(lx + cos(a) * r * 16 * lk, ly + sin(a) * r * 9 * lk, -1 + 6.3 * (1 - r ** 3) + .6 * sin(a * 5 + r * 9) * (r > .2)) for r in Rr for a in A], [(j * 40 + i, (j + 1) * 40 + i, (j + 1) * 40 + (i + 1) % 40, j * 40 + (i + 1) % 40) for j in range(len(Rr) - 1) for i in range(40)]))(np.linspace(0, 2 * pi, 41)[:-1], np.linspace(.01, 1.05, 9)), [green('islet', '#5f7a35', '#8a8a45', 0., .9)], smoothed=True)
    for i in range(16): q, e = R.uniform(0, 6.28), R.uniform(.3, .85); plant(P['sh1'], lx + cos(q) * e * 16 * lk, ly + sin(q) * e * 9 * lk, -1.2 + 6.3 * (1 - e ** 3), R.uniform(1.6, 3.4))
    for x, y, r in {'wide': [(12.5, -13.6, .5), (13.4, -14.2, .32), (22.4, 5.5, .7), (21.6, 6.6, .45), (20.8, -7.6, .4)], 'tall': [(14, 22, .9), (15, 23.2, .6), (13.4, 44, .9), (12.8, 47, .6)]}['tall' if tall else 'wide']: ball('rock', x, y, -.1, r, .7, 10)
    take(None)
    print(f'all built {time.time() - t0:.0f}s, objects {len(bpy.data.objects)}'); return faces, rims


def van(V):
    """The ice cream van of van_outside.py by the kerb, shut and plain. Each part is its own objects: van_show() changes its state, van_street.py takes its close pictures."""
    from van_outside import Outside
    x, y, a, k = V['van']; o = Outside(H); o.palette(); T = Matrix.Translation((x, y, .05)) @ Matrix.Rotation(math.radians(a), 4, 'Z') @ Matrix.Scale(k, 4); VAN.clear(); VAN.update(o=o, T=T, k=k, lights=[])
    def part(name, *fs): [f() for f in fs]; VAN[name] = take(None, T)
    VAN['part'] = part; part('body', o.body); part('cone', o.cone); part('shut', o.lid); part('open', lambda: o.lid(1, 1), o.wares, lambda: VAN.update(bulbs=o.string()), lambda: o.board())
    for n, p, e, size, tilt in (('SPOT', (-.35, -.1, 2.42), 520, .5, 0), ('AREA', (-.35, -1.75, 2.36), 90, 1.3, 0), ('POINT', (1.5, 0, 2.1), 14, .2, 0)):
        l = bpy.data.lights.new('van', n); l.energy = e * k * k; l.color = (1, .68, .36); q = bpy.data.objects.new('van', l); bpy.context.scene.collection.objects.link(q); q.matrix_world = T @ Matrix.Translation(p); VAN['lights'].append((l, l.energy)); setattr(l, 'size' if n == 'AREA' else 'shadow_soft_size', size)
        if n == 'SPOT': l.spot_size = 2.9
    van_show('shut')
def van_show(state, cone=True, lit=None):
    lit = state == 'open' if lit is None else lit
    for n in ('shut', 'open', 'hatch'): [setattr(q, 'hide_render', n != state) for q in VAN.get(n, ())]
    for q in VAN['cone']: q.visible_camera = cone
    for l, e in VAN['lights']: l.energy = e if lit else 0
    for (_, n), m in MATS.items():
        if n.startswith('v_lamp') and m: p = m.node_tree.nodes['Principled BSDF']; p.inputs['Emission Strength'].default_value = H.KINDS[n]['glow'] if lit else 0; p.inputs['Base Color'].default_value = (0, 0, 0, 1) if lit else (.62, .56, .45, 1)
VAN = {}


def light(V, spp):
    sc = bpy.context.scene; sc.render.engine = 'CYCLES'; c = sc.cycles
    try: p = bpy.context.preferences.addons['cycles'].preferences; p.compute_device_type = 'METAL'; p.get_devices(); [setattr(d, 'use', d.type == 'METAL') for d in p.devices]; c.device = 'GPU'
    except Exception as e: print('cpu', e)
    c.samples = spp; c.use_adaptive_sampling = True; c.adaptive_threshold = .02; c.max_bounces = 6; c.transparent_max_bounces = 12; c.transmission_bounces = 4; c.sample_clamp_indirect = 4; c.sample_clamp_direct = 30; c.use_denoising = True; c.caustics_reflective = c.caustics_refractive = False; sc.render.use_persistent_data = True
    w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True; T = w.node_tree; N, L = T.nodes, T.links; bg = N['Background']; tc, se = N.new('ShaderNodeTexCoord'), N.new('ShaderNodeSeparateXYZ'); L.new(tc.outputs['Generated'], se.inputs[0]); r = N.new('ShaderNodeValToRGB'); L.new(se.outputs[2], r.inputs[0]); e = r.color_ramp.elements
    e[0].position, e[0].color = 0, (2.5, 1.3, .55, 1); e[1].position, e[1].color = 1, (.17, .28, .52, 1)
    for x, col in ((.03, (2.2, 1.2, .66)), (.075, (1.35, 1.0, .86)), (.15, (.5, .6, .8)), (.5, (.25, .38, .64))): e.new(x).color = (*col, 1)
    # thin evening cloud
    mp, no, mr, mx = N.new('ShaderNodeMapping'), N.new('ShaderNodeTexNoise'), N.new('ShaderNodeMapRange'), N.new('ShaderNodeMix'); mp.inputs['Scale'].default_value = (2.2, 2.2, 26); L.new(tc.outputs['Generated'], mp.inputs[0]); L.new(mp.outputs[0], no.inputs['Vector']); no.inputs['Detail'].default_value = 6; mr.inputs[1].default_value, mr.inputs[2].default_value, mr.inputs[4].default_value = .5, .75, .55; L.new(no.outputs[0], mr.inputs[0]); mx.data_type = 'RGBA'; L.new(mr.outputs[0], mx.inputs[0]); L.new(r.outputs[0], mx.inputs[6]); mx.inputs[7].default_value = (2.6, 1.5, .85, 1); L.new(mx.outputs[2], bg.inputs[0]); bg.inputs[1].default_value = .62
    s = bpy.data.lights.new('sun', 'SUN'); s.energy = 7.0; s.color = (1, .70, .40); s.angle = math.radians(1.4); o = bpy.data.objects.new('sun', s); sc.collection.objects.link(o); o.rotation_euler = Vector((-.55, -.76, .38)).to_track_quat('Z', 'Y').to_euler()
    W, Hh = V['size']; tall = Hh > W; cam = bpy.data.cameras.new('c'); o = bpy.data.objects.new('c', cam); sc.collection.objects.link(o); o.location = V['cam']; o.rotation_euler = (pi / 2, 0, 0); cam.sensor_fit = 'AUTO'; cam.sensor_width = 36; cam.lens = V['focal']; cam.shift_y = -(.5 - V['horizon']) * (Hh / max(W, Hh)); cam.clip_end = 4000; cam.dof.use_dof = True; cam.dof.focus_distance = V['focus']; cam.dof.aperture_fstop = .34; sc.camera = o
    sc.view_settings.view_transform = 'AgX'; sc.view_settings.look = 'AgX - Medium High Contrast'; sc.view_settings.exposure = .35; sc.render.image_settings.file_format = 'PNG'


def seen(V, p):
    """World points to fractions of the picture: the same sum as the camera's, for a level camera looking along y."""
    W, Hh = V['size']; k = V['focal'] / 36 * max(W, Hh); x, y, z = V['cam']; d = p[..., 1] - y; return np.stack([.5 + (p[..., 0] - x) / d * k / W, V['horizon'] - (p[..., 2] - z) / d * k / Hh], -1)


def outlines(V, groups):
    """The faces of each house as the camera sees them, for the outlines pack() draws."""
    data = {}
    for i, f in enumerate(groups):
        for k in (3, 4): q = [p[[0, 1, 2]] if k == 3 and len(p) == 3 else p for p in f if len(p) == k]; big = [np.array([p[0], p[j], p[j + 1]]) for p in f if len(p) > 4 for j in range(1, len(p) - 1)] if k == 3 else []; q = q + big; data[f"{'he'[i // 3]}{i % 3}_{k}"] = seen(V, np.array(q)).astype(np.float32) if q else np.zeros((0, k, 2), np.float32)
    return data


def main():
    a = sys.argv[sys.argv.index('--') + 1:]; width = int(a[1]) if len(a) > 1 else 640; spp = int(a[2]) if len(a) > 2 else 24; which = (a[3] if len(a) > 3 else 'lit').split(',')
    for view in a[0].split(','):
        V = VIEWS[view]; bpy.ops.wm.read_factory_settings(use_empty=True); faces, rims = build(V); light(V, spp); sc = bpy.context.scene; W, Hh = V['size']; sc.render.resolution_x, sc.render.resolution_y = width, round(width * Hh / W)
        data = outlines(V, faces + rims)
        np.savez(f'{OUT}/{view}.npz', **data); b = np.concatenate([data['h1_4'].reshape(-1, 2), data['h1_3'].reshape(-1, 2)]); print('grandma seen at', b.min(0).round(3), b.max(0).round(3))
        for mode in which:
            t = time.time()
            if mode == 'off':
                for m in bpy.data.materials:
                    if m.get('house', -1) >= 0 and m.name.split('.')[0] in ('lit', 'bulb'): p = m.node_tree.nodes['Principled BSDF']; p.inputs['Emission Strength'].default_value = 0; p.inputs['Base Color'].default_value = (.03, .04, .06, 1)
                sun = bpy.data.lights['sun']; sun.energy = .35; bpy.context.scene.world.node_tree.nodes['Background'].inputs[1].default_value = .9
                sc.render.resolution_x, sc.render.resolution_y = min(width, V['small'][0]), round(min(width, V['small'][0]) * Hh / W)
            sc.render.filepath = f'{OUT}/{view}_{mode}.png'; bpy.ops.render.render(write_still=True); print(f'{view} {mode}: {time.time() - t:.0f}s')
if '--' in sys.argv: main()
