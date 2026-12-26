"""The three houses of the street screen, built as detailed models on their own plots and rendered with a clear background.
  OUT=/tmp/claude-502/street tools/blend.sh tools/blender/houses.py <0,1,2> [width=300] [samples=24]   pictures to $TMPDIR/house<n>.png
  python3 tools/blender/houses.py pack [folder]                                                       those to public/map as webp, sharp and hidden
x runs along the street, y away from it, z up, about a metre to the unit. All three share one camera and one sun, so they can stand side by side."""
import math, os, sys
import numpy as np

W, D, FRONT = 12.4, 9.8, -4.9
FRAME, RATIO = 16.6, 1.0      # width of the picture in units, height to width
AZ, EL = math.radians(30), math.radians(26)


def pack(src):
    from PIL import Image, ImageFilter
    out = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../public/map'); os.makedirs(out, exist_ok=True)
    for i in range(3):
        f = f'{src}/house{i}.png'
        if not os.path.exists(f): continue
        im = Image.open(f).convert('RGBA'); a = np.asarray(im).astype(np.float32) / 255
        pre = lambda q: Image.fromarray((np.clip(q, 0, 1) * 255).astype(np.uint8))
        for q in (86, 82, 78, 74, 68):
            im.save(f'{out}/house{i}.webp', quality=q, method=6, alpha_quality=90)
            if os.path.getsize(f'{out}/house{i}.webp') < 120e3: break
        print(i, q, os.path.getsize(f'{out}/house{i}.webp'))
        if not i: continue
        # Hidden: light and dark survive, colour and detail do not.
        a[..., :3] *= a[..., 3:]; s = pre(a).resize((250, round(250 * im.height / im.width)), Image.LANCZOS).filter(ImageFilter.GaussianBlur(3.7)); b = np.asarray(s).astype(np.float32) / 255
        al = b[..., 3:]; c = b[..., :3] / np.maximum(al, 1e-3); y = np.clip((c @ np.array([.3, .59, .11], np.float32)) * 1.3 - .06, 0, 1)[..., None]
        ramp = np.array([[.10, .05, .20], [.27, .12, .54], [.56, .37, .86]], np.float32); t = y * 2; k = np.clip(t - 1, 0, 1); tone = (ramp[0] * (1 - np.clip(t, 0, 1)) + ramp[1] * np.clip(t, 0, 1)) * (1 - k) + ramp[2] * k
        al = np.clip((al - .12) * 1.35, 0, 1); pre(np.concatenate([tone * .85 + c * .15 * tone * 2, al], -1)).save(f'{out}/house{i}_shut.webp', quality=70, method=6); print(i, 'shut', os.path.getsize(f'{out}/house{i}_shut.webp'))


if sys.argv[1:2] == ['pack']: pack(sys.argv[2] if len(sys.argv) > 2 else '/tmp/claude-502/street'); sys.exit()

import bpy
from mathutils import Matrix, Vector
R = np.random.default_rng(4)
pi, cos, sin = math.pi, math.cos, math.sin


# ---------------------------------------------------------------- materials
def lin(h): return tuple((lambda x: x / 12.92 if x <= .04045 else ((x + .055) / 1.055) ** 2.4)(int(h[i:i + 2], 16) / 255) for i in (1, 3, 5)) + (1.,)
KINDS = {}
def mat(name, color, rough=.6, var=.14, hue=.0, dirt=.18, grain=0., scale=9, metal=0., coat=0., glow=0., leaf=0.): KINDS[name] = dict(color=color, rough=rough, var=var, hue=hue, dirt=dirt, grain=grain, scale=scale, metal=metal, coat=coat, glow=glow, leaf=leaf)


def material(name):
    k = KINDS[name]; m = bpy.data.materials.new(name); m.use_nodes = True; t = m.node_tree; N, L = t.nodes, t.links; p = N['Principled BSDF']; out = N['Material Output']
    p.inputs['Roughness'].default_value = k['rough']; p.inputs['Metallic'].default_value = k['metal']; p.inputs['Coat Weight'].default_value = k['coat']; p.inputs['Coat Roughness'].default_value = .08
    if name.startswith('glass'):   # a thin pane: see-through, with the sky in it
        tr, gl, mx, fr = N.new('ShaderNodeBsdfTransparent'), N.new('ShaderNodeBsdfGlossy'), N.new('ShaderNodeMixShader'), N.new('ShaderNodeFresnel'); fr.inputs[0].default_value = 1.7; gl.inputs['Roughness'].default_value = .03; tr.inputs[0].default_value = lin(k['color'])
        L.new(fr.outputs[0], mx.inputs[0]); L.new(tr.outputs[0], mx.inputs[1]); L.new(gl.outputs[0], mx.inputs[2]); L.new(mx.outputs[0], out.inputs[0]); return m
    geo, co, no = N.new('ShaderNodeNewGeometry'), N.new('ShaderNodeTexCoord'), N.new('ShaderNodeTexNoise'); no.inputs['Scale'].default_value = 1.3; no.inputs['Detail'].default_value = 6; L.new(co.outputs['Object'], no.inputs['Vector'])
    hs = N.new('ShaderNodeHueSaturation'); hs.inputs['Color'].default_value = lin(k['color'])
    def spread(src, lo, hi, a=0., b=1.): r = N.new('ShaderNodeMapRange'); r.inputs[1].default_value, r.inputs[2].default_value, r.inputs[3].default_value, r.inputs[4].default_value = a, b, lo, hi; L.new(src, r.inputs[0]); return r.outputs[0]
    mul = N.new('ShaderNodeMath'); mul.operation = 'MULTIPLY'; L.new(spread(geo.outputs['Random Per Island'], 1 - k['var'], 1 + k['var']), mul.inputs[0]); L.new(spread(no.outputs[0], 1 - k['dirt'], 1 + k['dirt'] * .5, .3, .65), mul.inputs[1]); L.new(mul.outputs[0], hs.inputs['Value'])
    if k['hue']: w = N.new('ShaderNodeTexWhiteNoise'); w.noise_dimensions = '1D'; L.new(geo.outputs['Random Per Island'], w.inputs['W']); L.new(spread(w.outputs['Value'], .5 - k['hue'], .5 + k['hue']), hs.inputs['Hue'])
    L.new(hs.outputs[0], p.inputs['Base Color'])
    if k['grain']: g, b = N.new('ShaderNodeTexNoise'), N.new('ShaderNodeBump'); g.inputs['Scale'].default_value = k['scale']; g.inputs['Detail'].default_value = 5; L.new(co.outputs['Object'], g.inputs['Vector']); b.inputs['Strength'].default_value = k['grain']; b.inputs['Distance'].default_value = .04; L.new(g.outputs[0], b.inputs['Height']); L.new(b.outputs[0], p.inputs['Normal'])
    if k['glow']: L.new(hs.outputs[0], p.inputs['Emission Color']); L.remove(p.inputs['Base Color'].links[0]); p.inputs['Base Color'].default_value = (0, 0, 0, 1); p.inputs['Emission Strength'].default_value = k['glow']
    if k['leaf']: tr, mx = N.new('ShaderNodeBsdfTranslucent'), N.new('ShaderNodeMixShader'); mx.inputs[0].default_value = k['leaf']; L.new(hs.outputs[0], tr.inputs[0]); L.new(p.outputs[0], mx.inputs[1]); L.new(tr.outputs[0], mx.inputs[2]); L.new(mx.outputs[0], out.inputs[0])
    return m


def palette():
    mat('white', '#f3f1ec', .45, .05); mat('cream', '#efe0c2', .5, .06); mat('stone', '#b9ae9c', .85, .22, .01, grain=.6); mat('paving', '#c9bfae', .85, .16, .01, grain=.4); mat('kerb', '#a9a4a0', .8, .1, grain=.4); mat('mortar', '#a79c8e', .95, 0)
    mat('brick', '#a85a42', .85, .3, .012, grain=.5); mat('soil', '#6b4128', .95, .1, dirt=.5, grain=1., scale=5); mat('soil2', '#8b5a36', .95, .1, dirt=.4, grain=1., scale=6); mat('pebble', '#b7a48d', .8, .4, .02)
    mat('lawn', '#4f8a2c', .9, 0, dirt=.35, grain=.6, scale=30); mat('grass', '#6fae37', .7, .32, .025, leaf=.35); mat('leaf', '#4d8f33', .55, .38, .03, leaf=.4); mat('leaf2', '#7fae35', .55, .35, .03, leaf=.4); mat('dark', '#1f3a1c', .9, 0); mat('bark', '#6d4a33', .9, .2, grain=.9, scale=14)
    mat('wood', '#a86f42', .6, .22, .01, grain=.35, scale=20); mat('deck', '#c79b6b', .65, .2, .01, grain=.35, scale=22); mat('dkwood', '#5c3823', .6, .2, grain=.3, scale=20); mat('iron', '#2a2830', .45, .1, metal=.4); mat('steel', '#c9ced6', .25, .05, metal=1.); mat('brass', '#e0a83a', .25, .05, metal=1.)
    mat('lit', '#ffa63c', .6, .0, dirt=.5, glow=1.25); mat('dim', '#37405a', .4, .3, dirt=.3); mat('bulb', '#ffd98a', .5, .05, glow=5.); mat('drape', '#fff3da', .8, .05, leaf=.55); mat('glass', '#e9f4f4'); mat('sand', '#e6c78c', .95, .05, dirt=.12, grain=.5, scale=26); mat('water', '#1fb3c9', .06, 0, dirt=.4, grain=.55, scale=5, coat=1.); mat('foam', '#f4fbff', .7, .05)
    for n, c in dict(red='#e0342f', yellow='#ffc21a', pink='#f0438d', cyan='#2cc4dc', blue='#2f62c9', orange='#ff7a1a', green='#38a24c', violet='#7a4fc0', rose='#ffa3c4', black='#1d1b22').items(): mat(n, c, .35, .06, coat=.35)
    for n, c in dict(f_red='#e8283a', f_pink='#ff4f9a', f_rose='#ffb0cc', f_yellow='#ffd21f', f_white='#fff6ea', f_violet='#9a62dd', f_orange='#ff8a2a', f_blue='#4d86ee').items(): mat(n, c, .5, .18, .012, leaf=.3)


# ---------------------------------------------------------------- shapes
G, M = {}, [np.eye(4)]
class at:
    """Moves everything built inside it."""
    def __init__(s, x=0, y=0, z=0, rz=0, rx=0, ry=0, k=1): s.m = np.array(Matrix.Translation((x, y, z)) @ Matrix.Rotation(rz, 4, 'Z') @ Matrix.Rotation(ry, 4, 'Y') @ Matrix.Rotation(rx, 4, 'X') @ Matrix.Scale(k, 4))
    def __enter__(s): M.append(M[-1] @ s.m)
    def __exit__(s, *_): M.pop()
def put(m, v, f, bev=0., smooth=False):
    v = np.asarray(v, float) @ M[-1][:3, :3].T + M[-1][:3, 3]; g = G.setdefault((m, bev, smooth), [[], [], 0]); n = g[2]; g[0].append(v); g[1].extend([tuple(i + n for i in q) for q in f]); g[2] += len(v)
CUBE = [(0, 3, 2, 1), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)]
def box(m, x, y, z, w, d, h, rz=0, rx=0, ry=0, bev=.014):
    """x and y are its middle, z its underside."""
    v = np.array([(a * w / 2, b * d / 2, c * h) for c in (0, 1) for a, b in ((-1, -1), (1, -1), (1, 1), (-1, 1))])
    if rz or rx or ry: v = v @ np.array(Matrix.Rotation(rz, 3, 'Z') @ Matrix.Rotation(ry, 3, 'Y') @ Matrix.Rotation(rx, 3, 'X')).T
    put(m, v + (x, y, z), CUBE, bev)
def unit(v): v = np.asarray(v, float); return v / np.linalg.norm(v)
def frame3(d): a = np.cross(d, (0, 0, 1) if abs(d[2]) < .95 else (1, 0, 0)); a = unit(a); return a, np.cross(a, d)
def beam(m, p, q, w=.1, h=None, bev=.01):
    p, q = np.asarray(p, float), np.asarray(q, float); a, b = frame3(unit(q - p)); h = h or w; put(m, [c + a * s * w / 2 + b * t * h / 2 for c in (p, q) for s, t in ((-1, -1), (1, -1), (1, 1), (-1, 1))], [(0, 1, 2, 3), (7, 6, 5, 4), (0, 4, 5, 1), (1, 5, 6, 2), (2, 6, 7, 3), (3, 7, 4, 0)], bev)
def cyl(m, p, q, r, r1=None, n=14, caps=True):
    p, q = np.asarray(p, float), np.asarray(q, float); a, b = frame3(unit(q - p)); r1 = r if r1 is None else r1; A = np.linspace(0, 2 * pi, n + 1)[:-1]; c = [np.outer(np.cos(A), a) * k + np.outer(np.sin(A), b) * k + o for o, k in ((p, r), (q, r1))]
    put(m, np.vstack(c), [(i, i + n, (i + 1) % n + n, (i + 1) % n) for i in range(n)], 0, True)
    if caps: put(m, np.vstack(c), [tuple(range(n)), tuple(range(2 * n - 1, n - 1, -1))])
def tube(m, pts, r, n=8):
    for p, q in zip(pts, pts[1:]): cyl(m, p, q, r, n=n)
def ball(m, x, y, z, r, sz=1., n=12):
    v = [(0, 0, -1)] + [(sin(a) * cos(b), sin(a) * sin(b), -cos(a)) for a in np.linspace(0, pi, n // 2 + 1)[1:-1] for b in np.linspace(0, 2 * pi, n + 1)[:-1]] + [(0, 0, 1)]; k = n // 2 - 1; T = len(v) - 1
    f = [(0, 1 + (i + 1) % n, 1 + i) for i in range(n)] + [(1 + j * n + i, 1 + j * n + (i + 1) % n, 1 + (j + 1) * n + (i + 1) % n, 1 + (j + 1) * n + i) for j in range(k - 1) for i in range(n)] + [(T, 1 + (k - 1) * n + i, 1 + (k - 1) * n + (i + 1) % n) for i in range(n)]
    put(m, np.array(v) * (r, r, r * sz) + (x, y, z), f, 0, True)
def plate(m, pts, off, bev=.01):
    """A flat outline given thickness."""
    p = np.asarray(pts, float); n = len(p); o = np.asarray(off, float); nrm = sum(np.cross(p[i] - p[0], p[i + 1] - p[0]) for i in range(1, n - 1)); up = nrm @ o > 0
    f = [tuple(range(n))[::-1], tuple(range(n, 2 * n))] + [(i, (i + 1) % n, (i + 1) % n + n, i + n) for i in range(n)]; put(m, np.vstack([p, p + o]), f if up else [q[::-1] for q in f], bev)
def lathe(m, prof, x=0, y=0, z=0, n=18):
    A = np.linspace(0, 2 * pi, n + 1)[:-1]; v = np.array([(r * cos(a), r * sin(a), h) for r, h in prof for a in A]) + (x, y, z); put(m, v, [(j * n + i, j * n + (i + 1) % n, (j + 1) * n + (i + 1) % n, (j + 1) * n + i) for j in range(len(prof) - 1) for i in range(n)], 0, True)
def rrect(w, d, r, n=6): return [(sx * (w / 2 - r) + r * cos(a), sy * (d / 2 - r) + r * sin(a)) for sx, sy, a0 in ((1, 1, 0), (-1, 1, 90), (-1, -1, 180), (1, -1, 270)) for a in np.radians(np.linspace(a0, a0 + 90, n + 1))]
def lift(p, z): return [(x, y, z) for x, y in p]


# ---------------------------------------------------------------- building parts
def clap(m, o, u, n, span, z0, z1, pitch=.17, lap=.045):
    """Weatherboards. `span(z)` gives where the wall starts and ends along u at that height, so gables are cut to shape."""
    o, u, n = (np.asarray(q, float) for q in (o, u, n)); rows = round((z1 - z0) / pitch); pitch = (z1 - z0) / rows
    for i in range(rows):
        a, b = z0 + i * pitch, z0 + (i + 1) * pitch; (l0, r0), (l1, r1) = span(a), span(b)
        if r0 - l0 < .02: continue
        r1 = max(r1, l1 + .001); put(m, [o + u * s + n * k + (0, 0, z) for s, k, z in ((l0, 0, a), (r0, 0, a), (r0, lap, a), (l0, lap, a), (l1, 0, b), (r1, 0, b), (r1, .012, b), (l1, .012, b))], [(3, 2, 6, 7), (0, 1, 2, 3), (1, 5, 6, 2), (0, 3, 7, 4), (4, 7, 6, 5)])
def tiles(m, o, u, v, U, V, row=.25, wide=.3, trim=None, thick=.035, shape='flat'):
    """Overlapping roof tiles from the eave at o, along u, up the slope v."""
    o, u, v = np.asarray(o, float), unit(u), unit(v); n = unit(np.cross(u, v)); n = n if n[2] > 0 or abs(n[2]) < 1e-6 and n[1] < 0 else -n; rows = round(V / row); row = V / rows
    for j in range(rows):
        s0, s1 = j * row, min(V, (j + 1.3) * row); a0, b0 = trim(s0) if trim else (0, U); a1, b1 = trim(s1) if trim else (0, U); x = a0 - (wide / 2 if j % 2 else 0) + R.uniform(-.02, .02)
        while x < b0:
            w = wide * R.uniform(.9, 1.1); l, r = max(x + .006, a0), min(x + w - .006, b0); x += w
            if r - l < .04: continue
            l1, r1 = max(l, a1), min(r, b1); d = R.uniform(-.012, .012); up = thick * 1.7; P = lambda a, s, h: o + u * a + v * s + n * h
            if r1 - l1 < .01: q = min(max((l1 + r1) / 2, a1), b1); l1, r1 = q - .005, q + .005
            if shape == 'scale': c = (l + r) / 2; low = [(l, s0 + row * .32), (l + (r - l) * .2, s0 + row * .08), (c, s0 + d), (r - (r - l) * .2, s0 + row * .08), (r, s0 + row * .32)]
            else: low = [(l, s0 + d), (r, s0 + d)]
            k = len(low) + 2; ring = low + [(r1, s1), (l1, s1)]; h = [up] * len(low) + [thick * .5] * 2; put(m, [P(a, s, e) for (a, s), e in zip(ring, h)] + [P(a, s, e - thick) for (a, s), e in zip(ring, h)], [tuple(range(k)), tuple(range(2 * k - 1, k - 1, -1))] + [(i, i + k, (i + 1) % k + k, (i + 1) % k) for i in range(k)])
def bricks(m, x0, x1, y0, y1, z0, z1, h=.11, l=.27):
    """A solid block of brickwork, four faces."""
    box('mortar', (x0 + x1) / 2, (y0 + y1) / 2, z0, x1 - x0, y1 - y0, z1 - z0, bev=0); rows = max(1, round((z1 - z0) / h)); h = (z1 - z0) / rows
    for j in range(rows):
        for a, b, c, s, ax in ((x0, x1, y0, -1, 0), (x0, x1, y1, 1, 0), (y0, y1, x0, -1, 1), (y0, y1, x1, 1, 1)):
            n = max(1, round((b - a) / l)); w = (b - a) / n; e = [a] + [a + (i + (.5 if j % 2 else 1)) * w for i in range(n)] + [b]
            for p, q in zip(e, e[1:]):
                if q - p > .03: t = .022 + R.uniform(-.006, .006); (box(m, (p + q) / 2, c + s * t / 2, z0 + j * h + .007, q - p - .014, t, h - .014, bev=.004) if ax == 0 else box(m, c + s * t / 2, (p + q) / 2, z0 + j * h + .007, t, q - p - .014, h - .014, bev=.004))
def curtain(m, x0, x1, z0, z1, y, folds=5):
    n = folds * 6; v = [(x0 + (x1 - x0) * i / n, y + .022 * sin(i / n * folds * 2 * pi), z) for z in (z0, z1) for i in range(n + 1)]; put(m, v, [(i, i + 1, i + n + 2, i + n + 1) for i in range(n)], 0, True)
def window(x, z, w, h, lit=True, grid=(2, 2), trim='white', shutter=None, boxed=None, cloth='drape', head=True, sill=True, blind=False, on=0.):
    """In a wall whose outside looks along -y; x is its middle, z its underside. `on` is how far the wall face lies out."""
    with at(x, -on, z):
        t = .075; box('lit' if lit else 'dim', 0, -.03, 0, w, .02, h, bev=0)
        if cloth and not blind: c = w * R.uniform(.2, .3); curtain(cloth, -w / 2, -w / 2 + c, 0, h, -.065, 3); curtain(cloth, w / 2 - c, w / 2, 0, h, -.065, 3); curtain(cloth, -w / 2, w / 2, h * .86, h, -.075, 8)
        if lit and w > .7 and R.random() < .6: q = w * R.uniform(-.15, .15); lathe('bulb', [(.13, 0), (.07, .16)], q, -.05, h * .42, 8); box('dkwood', q, -.05, 0, .03, .02, h * .42, bev=0)
        if blind: [box(cloth, 0, -.065, h - .06 * (i + 1), w, .02, .045, rx=.5, bev=0) for i in range(int(h * .55 / .06))]
        put('glass', [(-w / 2, -.1, 0), (w / 2, -.1, 0), (w / 2, -.1, h), (-w / 2, -.1, h)], [(0, 1, 2, 3)])
        for s in (-1, 1): box(trim, s * (w / 2 + t / 2), -.08, -t, t, .16, h + 2 * t)
        for s in (-t, h): box(trim, 0, -.08, s, w, .16, t)
        for i in range(1, grid[0]): box(trim, -w / 2 + w * i / grid[0], -.1, 0, .035, .05, h, bev=.006)
        for i in range(1, grid[1]): box(trim, 0, -.1, h * i / grid[1] - .018, w, .055, .036, bev=.006)
        if sill: box(trim, 0, -.13, -t - .07, w + .34, .27, .07)
        if head: box(trim, 0, -.1, h + t, w + .3, .22, .1); box(trim, 0, -.12, h + t + .1, w + .42, .28, .045)
        if shutter:
            for s in (-1, 1):
                q = w * .46; sx = s * (w / 2 + t + q / 2 + .02); [box(shutter, sx + k * (q / 2 - .035), -.075, -.04, .07, .06, h + .08) for k in (-1, 1)]; [box(shutter, sx, -.075, e, q, .06, .08) for e in (-.04, h / 2 - .04, h - .04)]; [box(shutter, sx, -.065, .06 + i * .075, q - .12, .02, .07, rx=-.5, bev=0) for i in range(int((h - .1) / .075))]
        if boxed: box(shutter or 'wood', 0, -.27, -.36, w + .1, .26, .24); posy(0, -.27, -.12, w / 2, .13, boxed, 26)
def door(x, z, w, h, m, trim='white', lit=True, on=0., glazed=False, wreath=False):
    with at(x, -on, z):
        t = .1; [box(trim, s * (w / 2 + t / 2), -.08, 0, t, .18, h + .42) for s in (-1, 1)]; box(trim, 0, -.08, h, w, .18, .06); box(trim, 0, -.09, h + .42, w + .34, .24, .1); box('lit' if lit else 'dim', 0, -.03, h + .06, w, .02, .36, bev=0); [box(trim, w * k / 4, -.07, h + .06, .03, .05, .36, bev=0) for k in (-1, 0, 1)]
        box(m, 0, -.05, 0, w, .06, h, bev=.008)
        for a, b in ((.12, .36), (.46, .9)):
            for s in (-1, 1):
                if glazed and a > .4: box('lit', s * w * .22, -.085, h * a, w * .32, .02, h * (b - a), bev=0)
                box(m, s * w * .22, -.09, h * a, w * .34, .02, h * (b - a), bev=.02) if not (glazed and a > .4) else None
        ball('brass', w * .38, -.14, h * .45, .045); box('brass', 0, -.09, h * .41, .22, .02, .05, bev=.004)
        if wreath: ring(0, -.12, h * .72, .17, .06, ('leaf', 'f_pink'))
        box('dkwood', 0, -.42, -.005, w * .95, .42, .035)
def ring(x, y, z, r, t, ms):
    for i in range(46): a = R.uniform(0, 2 * pi); q = r + R.uniform(-t, t) * .7; ball(ms[1] if i % 5 == 0 else ms[0], x + cos(a) * q, y + R.uniform(-t, 0) * .6, z + sin(a) * q, R.uniform(.03, .05), n=6)
def picket(p, q, h=.85, m='white', gap=.17, wide=.1, posts=True):
    p, q = np.array(p, float), np.array(q, float); L = np.linalg.norm(q - p); a = math.atan2(q[1] - p[1], q[0] - p[0])
    with at(p[0], p[1], 0, rz=a):
        [box(m, L / 2, .03, z, L, .04, .07) for z in (h * .28, h * .68)]; n = int(L / gap); g = L / n
        for i in range(n): x = (i + .5) * g; w = wide / 2; e = R.uniform(-.012, .012); plate(m, [(x - w, -.01, .06), (x + w, -.01, .06), (x + w, -.01, h - .07 + e), (x, -.01, h + e), (x - w, -.01, h - .07 + e)], (0, .028, 0), .006)
        if posts:
            for x in (0, L): box(m, x, .02, 0, .13, .13, h + .12); box(m, x, .02, h + .12, .19, .19, .05); ball(m, x, .02, h + .23, .075, n=10)
def rail(p, q, h=.9, m='white', gap=.16, slats=False, z0=0.):
    """Turned or square balusters between two points at any slope."""
    p, q = np.array(p, float), np.array(q, float); up = np.array((0, 0, 1.)); beam(m, p + up * h, q + up * h, .1, .07); beam(m, p + up * .12, q + up * .12, .05, .05); L = np.linalg.norm((q - p)[:2]); n = max(2, int(L / gap))
    if slats: [beam(m, p + up * z, q + up * z, .03, .05) for z in (.32, .52, .72)]
    else: [beam(m, p + (q - p) * i / n + up * .12, p + (q - p) * i / n + up * h, .04, .04, 0) for i in range(1, n)]
def post(m, x, y, z0, z1, w=.13): box(m, x, y, z0, w, w, z1 - z0); box(m, x, y, z0, w + .08, w + .08, .16); box(m, x, y, z1 - .14, w + .09, w + .09, .1)
def lantern(x, y, z, m='iron'): box(m, x, y, z, .13, .13, .03); box('bulb', x, y, z + .03, .08, .08, .15, bev=0); [box(m, x + a * .055, y + b * .055, z + .03, .014, .014, .15, bev=0) for a in (-1, 1) for b in (-1, 1)]; lathe(m, [(.1, 0), (.02, .09), (0, .1)], x, y, z + .18, 4)


# ---------------------------------------------------------------- things that grow
def leaves(m, c, r, n, size, low=-1.):
    """Folded leaves over an egg shape."""
    d = R.normal(0, 1, (n, 3)); d /= np.linalg.norm(d, axis=1)[:, None]; d[:, 2] = np.where(d[:, 2] < low, -d[:, 2], d[:, 2]); p = np.asarray(c) + d * np.asarray(r) * R.uniform(.8, 1.06, (n, 1)); a = np.cross(d + R.normal(0, .5, (n, 3)), R.normal(0, 1, (n, 3))); a /= np.linalg.norm(a, axis=1)[:, None]; b = np.cross(d + R.normal(0, .45, (n, 3)), a); b /= np.linalg.norm(b, axis=1)[:, None]; s = size * R.uniform(.7, 1.3, (n, 1)); u = np.cross(a, b) * .18
    v = np.stack([p - b * s, p + a * s * .5 + u * s, p + b * s, p - a * s * .5 + u * s], 1).reshape(-1, 3); put(m, v, [q for i in range(n) for q in ((4 * i, 4 * i + 1, 4 * i + 2), (4 * i, 4 * i + 2, 4 * i + 3))])
def bush(x, y, r, h=None, z=0., m='leaf', flowers=(), n=None, size=.075, fr=.055, k=16):
    h = h or r; ball('dark', x, y, z + h * .8, r * .82, h / r, 10); leaves(m, (x, y, z + h * .8), (r, r, h), n or int(900 * r * (r + h)), size, -.6)
    for i in range(k if flowers else 0): a, e = R.uniform(0, 2 * pi), R.uniform(-.1, 1.4); flower(x + cos(a) * cos(e) * r * 1.03, y + sin(a) * cos(e) * r * 1.03, z + h * .8 + sin(e) * h * 1.03, fr * R.uniform(.8, 1.2), flowers[i % len(flowers)])
def flower(x, y, z, r, m):
    ball(m, x, y, z, r * .62, .8, 6); a = R.uniform(0, 6)
    for i in range(5): q = a + i * 2 * pi / 5; ball(m, x + cos(q) * r * .6, y + sin(q) * r * .6, z - r * .1, r * .5, .55, 6)
def posy(x, y, z, rx, ry, ms, n=30, h=.16):
    leaves('leaf', (x, y, z), (rx, ry, h * .7), n * 9, .055, -.1)
    for i in range(n): flower(x + R.uniform(-1, 1) * rx, y + R.uniform(-1, 1) * ry, z + h * R.uniform(.5, 1.1), R.uniform(.04, .06), ms[i % len(ms)])
def tree(x, y, h, r, m='leaf', fruit=None, n=5):
    tube('bark', [(x, y, 0), (x + .06, y, h * .25), (x - .03, y + .05, h * .5), (x, y, h * .7)], .15, 10); lathe('bark', [(.32, 0), (.2, .12), (.15, .4)], x, y, 0)
    for i in range(n): a = i * 2 * pi / n + .5; c = (x + cos(a) * r * .55, y + sin(a) * r * .55, h * R.uniform(.62, .8)); tube('bark', [(x, y, h * .4), c], .06, 6); clump(c, r * R.uniform(.55, .68), m, fruit)
    clump((x, y, h * .93), r * .7, m, fruit)
def clump(c, r, m, fruit=None):
    ball('dark', *c, r * .75, .85, 10); leaves(m, c, (r, r, r * .85), int(2100 * r * r) + 200, .105)
    if fruit: [ball(fruit, c[0] + d[0] * r, c[1] + d[1] * r, c[2] + d[2] * r * .85, .07, n=8) for d in (unit(R.normal(0, 1, 3) + (-.6, -.8, 0)) for _ in range(6))]
def palm(x, y, h, lean=(0, 0), k=1.):
    P = [np.array((x + lean[0] * t * t, y + lean[1] * t * t, h * t)) for t in np.linspace(0, 1, 13)]
    for i, (a, b) in enumerate(zip(P, P[1:])): cyl('bark', a, b, (.17 - .006 * i) * k, (.13 - .005 * i) * k, 12)
    c = P[-1]; [ball('dkwood', c[0] + cos(a) * .15, c[1] + sin(a) * .15, c[2] - .08, .11, n=8) for a in (0, 2, 4)]
    for i in range(13):
        a = i * 2.4; L = R.uniform(1.5, 1.95) * k; e = .95 - .1 * (i % 6); pts = [c + np.array((cos(a) * L * t, sin(a) * L * t, L * (e * t - 1.25 * t * t))) for t in np.linspace(0, 1, 11)]; tube('leaf2', pts, .018, 5); side = np.array((-sin(a), cos(a), 0))
        for t, (p, q) in enumerate(zip(pts, pts[1:])):
            for f in (.0, .33, .66):
                b = p + (q - p) * f; l = .62 * k * sin(pi * min(1, (t + f + 1.2) / 11.5)) ** .7
                for s in (-1, 1): w = unit(q - p) * .05; tip = b + side * s * l * .85 + unit(q - p) * l * .4 - np.array((0, 0, l * .4)); put('leaf2' if i % 3 else 'leaf', [b - w * .4, b + w, tip], [(0, 1, 2)])
def lawn(ok, n=52000, h=.1, m='grass', x=(-W / 2 + .06, W / 2 - .06), y=(FRONT + .8, D / 2 - .06)):
    p = np.stack([R.uniform(*x, n), R.uniform(*y, n)], 1); p = p[ok(p[:, 0], p[:, 1])]; n = len(p); a = R.uniform(0, 2 * pi, n); s = R.uniform(.55, 1.5, n) * h; w = .013; l = R.normal(0, .04, (n, 2)); z = np.zeros(n); dx, dy = np.cos(a) * w, np.sin(a) * w
    v = np.stack([np.stack([p[:, 0] - dx, p[:, 1] - dy, z], 1), np.stack([p[:, 0] + dx, p[:, 1] + dy, z], 1), np.stack([p[:, 0] + l[:, 0], p[:, 1] + l[:, 1], s], 1)], 1).reshape(-1, 3); put(m, v, [(3 * i, 3 * i + 1, 3 * i + 2) for i in range(n)])
def out_of(*rects): return lambda x, y: np.all([~((x > a) & (x < b) & (y > c) & (y < d)) for a, b, c, d in rects], 0)


def plot(top='lawn', cut=None, x0=-W / 2):
    """The slab of ground, with earth and stones showing at the cut, and the pavement that all three share."""
    base = rrect(W, D, .55) if not cut else cut; plate(top, lift(base, -.16), (0, 0, .16), .03); q = [(x * .996, y * .996) for x, y in base]; plate('soil2' if top == 'lawn' else top, lift(q, -.42), (0, 0, .26), .01); plate('soil', lift(q, -.95), (0, 0, .53), .05)
    for i in range(150):
        k = R.integers(len(q)); a, b = np.array(q[k]), np.array(q[(k + 1) % len(q)]); L = np.linalg.norm(b - a)
        if L > 1 or R.random() < .2: p = a + (b - a) * R.random(); ball('pebble', p[0], p[1], R.uniform(-.88, -.3), R.uniform(.03, .11), .7, 7)
    y0 = FRONT + .02; n = 14; K = W / 2 - x0
    for i in range(n):
        for j in range(2): w = (K - 1.0) / n; box('paving', x0 + .5 + (i + .5) * w, y0 + .4 + j * .34, -.02, w - .025, .32, .075 + R.uniform(-.006, .006), bev=.012)
    for i in range(12): w = (K - .9) / 12; box('kerb', x0 + .45 + (i + .5) * w, y0 + .11, -.1, w - .02, .2, .155, bev=.02)
def path(x0, x1, y0, y1, m='paving', size=.45):
    y = y0
    while y < y1 - .1: h = size * R.uniform(.8, 1.15); s = R.uniform(.35, .65); w = x1 - x0; [box(m, x0 + w * (a + b) / 2, y + h / 2, 0, w * (b - a) - .04, h - .04, .05 + R.uniform(0, .015), rz=R.uniform(-.02, .02), bev=.02) for a, b in ((0, s), (s, 1))]; y += h


# ---------------------------------------------------------------- things people leave about
def wheel(x, y, z, r, rz=0., tyre=.028, m='black'):
    with at(x, y, z, rz=rz): c = [(cos(a) * r, 0, sin(a) * r) for a in np.linspace(0, 2 * pi, 25)]; tube(m, c, tyre, 6); tube('steel', [(p[0] * .9, 0, p[2] * .9) for p in c], .012, 5); [cyl('steel', (0, 0, 0), (cos(a) * r, 0, sin(a) * r), .005, n=4) for a in np.linspace(0, 2 * pi, 13)]; cyl('steel', (0, -.05, 0), (0, .05, 0), .03)
def bicycle(x, y, rz=0., m='red', lean=.0):
    with at(x, y, .02, rz=rz, rx=lean):
        r = .33; wheel(-.52, 0, r, r); wheel(.52, 0, r, r); a, b, c, d = (-.52, 0, r), (-.08, 0, r - .04), (-.2, 0, .8), (.38, 0, .78); [cyl(m, p, q, .024, n=8) for p, q in ((a, b), (b, c), (c, d), (b, d), (a, c))]; cyl(m, (.52, 0, r), (.34, 0, .95), .024, n=8); tube('steel', [(.42, -.24, .98), (.34, -.1, .97), (.34, .1, .97), (.42, .24, .98)], .016); [cyl('black', (.42, s * .24, .98), (.46, s * .34, .98), .024) for s in (-1, 1)]; box('black', -.23, 0, .86, .28, .13, .06, bev=.03); wheel(-.08, 0, r - .04, .09, tyre=.012, m='steel'); [cyl('black', (-.08, s * .08, r - .04), (-.08 + s * .12, s * .12, r - .04 - s * .1), .015) for s in (-1, 1)]
        box('wood', .6, 0, .72, .22, .3, .18); posy(.6, 0, .9, .1, .12, ('f_yellow', 'f_white'), 8, .1)
def mailbox(x, y, m):
    post('white', x, y, 0, .85, .09); box(m, x, y, .85, .2, .42, .16); put(m, [(x + cos(a) * .1, y + s * .21, 1.01 + sin(a) * .1) for s in (-1, 1) for a in np.linspace(0, pi, 9)], [(i, i + 1, i + 10, i + 9) for i in range(8)] + [tuple(range(9))[::-1], tuple(range(9, 18))]); box('red', x - .115, y + .05, .95, .015, .04, .22); box('red', x - .115, y + .0, 1.12, .015, .13, .08)
def bird(x, y, z, m='foam', rz=0., k=1.):
    with at(x, y, z, rz=rz, k=k): ball(m, 0, 0, .13, .1, .8); ball(m, .1, 0, .24, .06); cyl('orange', (.14, 0, .24), (.24, 0, .22), .018, .004, 6); plate('kerb', [(-.02, -.1, .12), (-.26, -.06, .16), (-.05, -.08, .22)], (0, .02, 0), 0); plate('kerb', [(-.02, .1, .12), (-.26, .06, .16), (-.05, .08, .22)], (0, .02, 0), 0); [cyl('orange', (0, s * .03, .06), (0, s * .03, 0), .008, n=5) for s in (-1, 1)]


# ---------------------------------------------------------------- 0: the family's
def family():
    mat('siding', '#ffc936', .5, .05); mat('roof', '#4a6587', .7, .24, .01, grain=.3); mat('shut', '#2f7f8f', .45, .05)
    plot(); lawn(out_of((-2.8, 5.8, -1.5, 4.2), (.55, 1.65, -5, -1), (3.0, 5.6, -5, 0))); path(.6, 1.6, -4.1, -1.9); X0, X1, Y0, Y1, H, RZ = -2.6, 2.6, -.3, 4.2, 5.1, 2.1; ym = (Y0 + Y1) / 2; hy = (Y1 - Y0) / 2; e = .45; sl = RZ / hy
    # main block
    box('siding', 0, ym, .3, X1 - X0, Y1 - Y0, H - .3, bev=0); bricks('brick', X0 - .03, X1 + .03, Y0 - .03, Y1, 0, .34); clap('siding', (X0, Y0, 0), (1, 0, 0), (0, -1, 0), lambda z: (0, X1 - X0), .34, H)
    gab = lambda z: (0, 2 * hy) if z < H else ((z - H) / sl, 2 * hy - (z - H) / sl); plate('siding', [(X0, Y0, H), (X0, Y1, H), (X0, ym, H + RZ)], (X1 - X0, 0, 0), 0); clap('siding', (X0, Y1, 0), (0, -1, 0), (-1, 0, 0), gab, .34, H + RZ); [box('white', X0 - .03, y, .3, .1, .14, H - .3) for y in (Y0, Y1)]; box('white', X0, Y0 - .03, .3, .14, .1, H - .3)
    lip, V = .35, math.hypot(hy + .35, (hy + .35) * sl)
    for s in (-1, 1):
        o = np.array((X0 - e, ym + s * (hy + lip), H - lip * sl)); v = unit((0, -s, sl)); plate('white', [o, o + (X1 - X0 + 2 * e, 0, 0), (X1 + e, ym, H + RZ), (X0 - e, ym, H + RZ)], (0, 0, .09)); tiles('roof', o + (0, 0, .1), (1, 0, 0), v, X1 - X0 + 2 * e, V)
        beam('white', o + (-.03, 0, .02), (X0 - e - .03, ym, H + RZ + .02), .07, .24)
    for i in range(20): x = X0 - e + (i + .5) * (X1 - X0 + 2 * e) / 20; cyl('roof', (x - .15, ym, H + RZ + .13), (x + .15, ym, H + RZ + .13), .085, .1, 10)
    cyl('white', (X0 - e, Y0 - lip - .07, H - lip * sl + .04), (X1 + e, Y0 - lip - .07, H - lip * sl + .04), .07, n=10); tube('white', [(X0 + .1, Y0 - lip - .05, H - .3), (X0 + .1, Y0 - .1, H - .6), (X0 + .1, Y0 - .1, .3)], .045)
    # gable that steps forward, with a bay below it
    gx0, gx1, gy = -2.35, -.05, -.95; gm = (gx0 + gx1) / 2; gw = (gx1 - gx0) / 2; gh = 1.75; gs = gh / gw
    box('siding', gm, (gy + Y0) / 2, .3, gx1 - gx0, Y0 - gy, H - .3, bev=0); bricks('brick', gx0 - .02, gx1 + .02, gy - .02, Y0, 0, .34); plate('siding', [(gx0, gy, H), (gx1, gy, H), (gm, gy, H + gh)], (0, 2.6, 0), 0); sp = lambda z: (0, 2 * gw) if z < H else ((z - H) / gs, 2 * gw - (z - H) / gs)
    clap('siding', (gx0, gy, 0), (1, 0, 0), (0, -1, 0), lambda z: (0, 2 * gw), .34, H); tiles('white', (gx0, gy - .02, H), (1, 0, 0), (0, 0, 1), 2 * gw, gh, .16, .17, lambda s: (s / gs, 2 * gw - s / gs), .02, 'scale'); clap('siding', (gx0, Y0, 0), (0, -1, 0), (-1, 0, 0), lambda z: (0, Y0 - gy), .34, H); box('white', gm, gy - .05, H - .06, 2 * gw + .1, .12, .16); [box('white', x, gy - .02, .3, .14, .12, H - .3) for x in (gx0, gx1)]
    for s in (-1, 1):
        o = np.array((gm + s * (gw + .3), gy - .32, H - .3 * gs)); v = unit((-s, 0, gs)); plate('white', [o, (o[0], 1.6, o[2]), (gm, 1.6, H + gh), (gm, gy - .32, H + gh)], (0, 0, .08)); V2 = math.hypot(gw + .3, (gw + .3) * gs); tiles('roof', o + (0, 0, .1), (0, 1, 0), v, 1.9, V2, trim=lambda q: (0, min(1.95 + q * .55, 3.2)) if q else (0, 1.95)); beam('white', o + (0, -.03, .02), (gm, gy - .35, H + gh + .02), .07, .24)
    [cyl('roof', (gm, gy - .3 + i * .28, H + gh + .12), (gm, gy + i * .28, H + gh + .12), .08, .095, 10) for i in range(8)]
    window(gm, H + .32, .5, .62, True, (2, 2), on=-gy + .03, sill=True); window(gm, 3.15, 1.25, 1.3, True, (3, 2), shutter='shut', boxed=('f_red', 'f_white', 'f_pink'), on=-gy + .03)
    # bay
    by = gy - .55; P = [(gm - .95, gy), (gm - .6, by), (gm + .6, by), (gm + .95, gy)]; plate('brick', lift(P, 0), (0, 0, .75), 0); plate('white', lift([(x + (x - gm) * .08, y - .05) for x, y in P], .75), (0, 0, .1)); plate('lit', lift([(gm + (x - gm) * .93, y + .05) for x, y in P], .85), (0, 0, 1.35), 0); plate('white', lift([(x + (x - gm) * .1, y - .08) for x, y in P], 2.2), (0, 0, .14))
    for (a, b) in zip(P, P[1:]):
        for t in np.linspace(0, 1, 4 if a[1] == b[1] else 2): box('white', a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, .85, .08, .08, 1.35)
        beam('white', (*a, 1.75), (*b, 1.75), .04, .04); put('glass', [(*a, .85), (*b, .85), (*b, 2.2), (*a, 2.2)], [(0, 1, 2, 3)])
    curtain('drape', gm - .58, gm - .2, .85, 2.2, by + .035, 4); curtain('drape', gm + .25, gm + .58, .85, 2.2, by + .035, 4); T = [(gm + (x - gm) * 1.18, y - .12) for x, y in P]
    for a, b in zip(T, T[1:]): u = np.array((*b, 0)) - (*a, 0); L = np.linalg.norm(u); mid = np.array(((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, 2.34)); top = np.array((gm + (mid[0] - gm) * .55, gy, 2.95)); tiles('roof', (*a, 2.34), u, top - mid, L, np.linalg.norm(top - mid), .2, .24, lambda q, L=L: (q * .28, L - q * .28))
    put('roof', [(*T[0], 2.33), (*T[1], 2.33), (*T[2], 2.33), (*T[3], 2.33), (gm - .5, gy, 2.93), (gm + .5, gy, 2.93)], [(0, 1, 4), (1, 2, 5, 4), (2, 3, 5)])
    # front wall windows, porch and door
    window(1.35, 3.2, 1.35, 1.25, True, (3, 2), shutter='shut', on=-Y0 + .04, boxed=('f_yellow', 'f_orange', 'f_white')); door(1.1, .4, .85, 1.85, 'red', on=-Y0 + .04, wreath=True); window(2.1, 1.05, .5, 1.1, True, (1, 2), on=-Y0 + .04)
    box('deck', 1.32, -.95, 0, 2.75, 1.3, .3); [box('deck', 1.32, -1.55 + i * .15, .3, 2.8, .14, .05, bev=.008) for i in range(9)]; [box('deck', 1.1, -1.72 - i * .24, 0, 1.3, .27, .24 - i * .11) for i in range(2)]
    for x in (.12, .5, 1.72, 2.6): post('white', x, -1.5, .35, 2.45)
    rail((1.72, -1.5, .3), (2.6, -1.5, .3), .75); rail((2.62, -1.5, .3), (2.62, -.3, .3), .75); box('white', 1.35, -1.5, 2.42, 2.8, .16, .2); plate('white', [(-.05, -1.75, 2.6), (2.85, -1.75, 2.6), (2.85, Y0, 3.0), (-.05, Y0, 3.0)], (0, 0, .05)); tiles('roof', (-.05, -1.75, 2.67), (1, 0, 0), (0, 1.45, .4), 2.9, 1.5); lantern(1.75, -.5, 1.7); lantern(1.1, -1.2, 2.12)
    with at(2.2, -.95, .35, rz=-.5): [box('white', 0, .2, .3 + i * .1, .5, .03, .08, rx=-.15) for i in range(6)]; box('white', 0, 0, .28, .5, .48, .05); [box('white', a * .22, b * .2, .06, .05, .05, .5 if b < 0 else .24) for a in (-1, 1) for b in (-1, 1)]; [beam('white', (a * .22, -.35, .03), (a * .22, .4, .06), .05) for a in (-1, 1)]; box('yellow', 0, -.02, .33, .42, .42, .07, bev=.03)
    # left side
    with at(X0, 0, 0, rz=-pi / 2): window(-1.0, 1.05, .95, 1.25, True, (2, 2), shutter='shut', on=.04); window(-3.0, 1.05, .95, 1.25, False, (2, 2), shutter='shut', on=.04); window(-1.0, 3.2, .95, 1.25, False, (2, 2), shutter='shut', on=.04); window(-3.0, 3.2, .95, 1.25, True, (2, 2), shutter='shut', on=.04, cloth='rose'); window(-1.95, H + .55, .55, .7, True, (2, 2), on=.04)
    # chimney, aerial
    bricks('brick', 1.3, 1.95, 2.35, 2.95, H + 1.0, H + 3.05); box('kerb', 1.625, 2.65, H + 3.05, .85, .8, .1); [cyl('brick', (1.47 + i * .3, 2.65, H + 3.12), (1.47 + i * .3, 2.65, H + 3.45), .1, .085) for i in (0, 1)]
    cyl('steel', (-1.9, 2.0, H + RZ), (-1.9, 2.0, H + RZ + 1.15), .02); cyl('steel', (-2.4, 2.0, H + RZ + 1.0), (-1.4, 2.0, H + RZ + 1.0), .015); [cyl('steel', (-2.35 + i * .18, 1.7, H + RZ + 1.0), (-2.35 + i * .18, 2.3, H + RZ + 1.0), .01, n=5) for i in range(6)]; bird(-1.5, 2.0, H + RZ + 1.02, 'black', 2.6, .8)
    # garage
    a0, a1, b0, b1, gh2 = 2.65, 5.55, .1, 3.7, 2.45; am = (a0 + a1) / 2; hw = (a1 - a0) / 2; rs = 1.25 / hw; box('siding', am, (b0 + b1) / 2, 0, a1 - a0, b1 - b0, gh2, bev=0); bricks('brick', a0, a1 + .02, b0 - .03, b1, 0, .34); clap('siding', (a0, b0, 0), (1, 0, 0), (0, -1, 0), lambda z: (0, 2 * hw), .34, gh2); plate('white', [(a0, b0, gh2), (a1, b0, gh2), (am, b0, gh2 + 1.25)], (0, b1 - b0, 0), 0); tiles('white', (a0, b0 - .02, gh2), (1, 0, 0), (0, 0, 1), 2 * hw, 1.25, .16, .17, lambda s: (s / rs, 2 * hw - s / rs), .02, 'scale'); box('white', am, b0 - .05, gh2 - .07, 2 * hw + .1, .12, .15)
    for s in (-1, 1): o = np.array((am + s * (hw + .28), b0 - .3, gh2 - .28 * rs)); plate('white', [o, (o[0], b1 + .2, o[2]), (am, b1 + .2, gh2 + 1.25), (am, b0 - .3, gh2 + 1.25)], (0, 0, .08)); tiles('roof', o + (0, 0, .1), (0, 1, 0), (-s, 0, rs), b1 - b0 + .5, math.hypot(hw + .28, (hw + .28) * rs)); beam('white', o + (0, -.03, .02), (am, b0 - .33, gh2 + 1.27), .07, .22)
    with at(am, b0 - .03, 0):
        box('white', 0, -.02, .05, 2.15, .08, 2.05); [box('cream', -.8 + i * .533, -.08, .12 + j * .5, .48, .05, .44, bev=.03) for i in range(4) for j in range(3)]; [box('lit', -.8 + i * .533, -.08, 1.65, .44, .03, .32, bev=0) for i in range(4)]; [box('white', -.8 + i * .533, -.1, 1.65, .03, .03, .32, bev=0) for i in range(4)]; box('steel', 0, -.12, .55, .25, .03, .04)
        box('white', 0, -.2, 2.62, .8, .05, .55); box('red', 0, -.23, 2.72, .36, .02, .28); box('white', 0, -.235, 2.75, .28, .02, .2); tube('orange', [(cos(a) * .17, -.42 + sin(a) * .17, 2.68) for a in np.linspace(0, 2 * pi, 17)], .017, 6); [cyl('foam', (cos(a) * .17, -.42 + sin(a) * .17, 2.68), (cos(a + .5) * .1, -.42 + sin(a + .5) * .1, 2.36), .007, n=4) for a in np.linspace(0, 2 * pi, 11)]
    lantern(2.85, -.05, 1.75); lantern(5.35, -.05, 1.75); [box('paving', 3.35 + i * .75, -.35 - j * .72, 0, .72, .69, .05, bev=.02) for i in range(3) for j in range(6)]
    ball('orange', 5.0, -3.0, .2, .15, n=16); mailbox(2.3, -4.08, 'yellow')
    # fence and garden
    y = -3.85; picket((-6.0, y), (.45, y)); picket((-6.0, y), (-6.0, 4.6)); picket((1.75, y), (2.8, y)); picket((5.85, -3.85), (5.85, 4.6))
    for i in range(7): bush(-5.45 + i * .42, -3.35, .27, .24, m='leaf', flowers=('f_red', 'f_yellow', 'f_pink', 'f_white'), k=9)
    for x, f in ((-2.35, 'f_white'), (-.05, 'f_pink')): bush(x, -1.75, .34, .32, flowers=(f, 'f_rose'))
    bush(-2.95, .3, .32, .5); bush(-3.0, 3.7, .35, .55); [bush(.38, -3.4 + i * .42, .17, .17, m='leaf2', flowers=('f_violet', 'f_blue'), k=7) for i in range(4)]; [bush(1.85, -3.4 + i * .42, .17, .17, m='leaf2', flowers=('f_yellow', 'f_orange'), k=7) for i in range(4)]
    tree(-4.75, 3.45, 4.3, 1.25, 'leaf2', 'f_red')
    # swings
    with at(-4.4, -.55, 0, rz=.12):
        for s in (-1, 1): beam('red', (s * 1.15, 0, 2.05), (s * 1.3, -.7, 0), .09); beam('red', (s * 1.15, 0, 2.05), (s * 1.3, .7, 0), .09); beam('red', (s * 1.24, -.4, .85), (s * 1.24, .4, .85), .06)
        cyl('yellow', (-1.3, 0, 2.07), (1.3, 0, 2.07), .06)
        for x, k, c in ((-.5, .38, 'yellow'), (.5, -.12, 'cyan')): [cyl('iron', (x + s * .2, 0, 2.05), (x + s * .2, sin(k) * 1.5, 2.05 - cos(k) * 1.5), .014, n=5) for s in (-1, 1)]; box(c, x, sin(k) * 1.5, 2.02 - cos(k) * 1.5, .48, .22, .045, rx=k)
    bicycle(3.75, -2.7, -.25, 'red', .12); lathe('cyan', [(0, .02), (.62, .02), (.66, .1), (.66, .24), (.58, .26), (.56, .1), (0, .08)], -2.55, -2.65, .02, 28); lathe('yellow', [(.665, .1), (.69, .13), (.665, .17)], -2.55, -2.65, .02, 28); lathe('water', [(0, .2), (.57, .2)], -2.55, -2.65, .02, 28); ball('yellow', -2.4, -2.6, .3, .1); ball('yellow', -2.47, -2.62, .42, .065); cyl('orange', (-2.52, -2.63, .42), (-2.6, -2.65, .41), .02, .01, 6); ball('red', -3.6, -2.4, .16, .14, n=16)
    # kite caught in the tree
    with at(-5.35, 2.35, 3.9, rz=-.5, rx=.35): plate('red', [(0, 0, -.55), (.36, 0, .1), (0, 0, .5)], (0, .02, 0), 0); plate('yellow', [(0, 0, -.55), (0, 0, .5), (-.36, 0, .1)], (0, .02, 0), 0); tube('foam', [(0, 0, -.55), (.1, -.05, -.8), (-.05, -.02, -1.05), (.08, 0, -1.3)], .012, 5); [box(c, x, -.03, z, .16, .02, .08, ry=.6) for c, x, z in (('cyan', .1, -.82), ('orange', -.04, -1.08), ('cyan', .07, -1.32))]


# ---------------------------------------------------------------- 1: grandma's
def grandma():
    mat('siding', '#e88fae', .55, .06); mat('roof', '#5b4a72', .7, .26, .012, grain=.3); mat('shut', '#f7ead2', .45, .05); mat('scale', '#d9789c', .6, .12, .006)
    plot(); lawn(out_of((-2.4, 5.9, -1.9, 4), (.65, 1.6, -5, -1))); path(.7, 1.55, -4.1, -2.3, size=.4); X0, X1, Y0, Y1, H, RZ = -2.0, 2.3, -.5, 3.9, 5.7, 3.7; xm = (X0 + X1) / 2; hw = (X1 - X0) / 2; sl = RZ / hw
    box('siding', xm, (Y0 + Y1) / 2, .4, X1 - X0, Y1 - Y0, H - .4, bev=0); bricks('brick', X0 - .03, X1 + .03, Y0 - .03, Y1, 0, .5); clap('siding', (X0, Y0, 0), (1, 0, 0), (0, -1, 0), lambda z: (0, 2 * hw), .5, H, .15); clap('siding', (X0, Y1, 0), (0, -1, 0), (-1, 0, 0), lambda z: (0, Y1 - Y0), .5, H, .15); plate('siding', [(X0, Y0, H), (X1, Y0, H), (xm, Y0, H + RZ)], (0, Y1 - Y0, 0), 0)
    tiles('scale', (X0, Y0 - .02, H), (1, 0, 0), (0, 0, 1), 2 * hw, RZ, .2, .21, lambda s: (s / sl, 2 * hw - s / sl), .022, 'scale')
    for z in (3.05, H - .1): box('cream', xm, Y0 - .06, z, 2 * hw + .1, .14, .2); box('cream', X0 - .06, (Y0 + Y1) / 2, z, .14, Y1 - Y0, .2)
    [box('cream', x, Y0 - .03, .5, .16, .12, H - .5) for x in (X1,)]; box('cream', X0 - .03, Y1, .5, .12, .16, H - .5)
    ov = .42; V = math.hypot(hw + .35, (hw + .35) * sl)
    for s in (-1, 1):
        o = np.array((xm + s * (hw + .35), Y0 - ov, H - .35 * sl)); plate('cream', [o, (o[0], Y1 + .3, o[2]), (xm, Y1 + .3, H + RZ), (xm, Y0 - ov, H + RZ)], (0, 0, .1)); tiles('roof', o + (0, 0, .12), (0, 1, 0), (-s, 0, sl), Y1 - Y0 + ov + .3, V, .24, .26, shape='scale'); beam('cream', o + (0, -.04, 0), (xm, Y0 - ov - .04, H + RZ + .02), .08, .3)
        # carved boards on the gable
        for i in range(13): t = (i + .7) / 14; p = o + (np.array((xm, Y0 - ov, H + RZ)) - o) * t; ball('cream', p[0] - s * .02, p[1] - .02, p[2] - .27, .085, 1, 8); 
    n = 17
    for i in range(n): y = Y0 - ov + (i + .5) * (Y1 - Y0 + ov + .3) / n; cyl('iron', (xm, y, H + RZ + .1), (xm, y, H + RZ + .42), .016, n=6); ball('iron', xm, y, H + RZ + .45, .04, n=6); (tube('iron', [(xm, y + .02, H + RZ + .15), (xm, y + .14, H + RZ + .32), (xm, y + .27, H + RZ + .15)], .012, 5) if i < n - 1 else None)
    beam('iron', (xm, Y0 - ov, H + RZ + .14), (xm, Y1 + .3, H + RZ + .14), .05); lathe('cream', [(.09, -.5), (.05, -.2), (.1, 0), (.04, .1), (.07, .22), (0, .6)], xm, Y0 - ov - .05, H + RZ + .15)
    beam('cream', (xm - .72, Y0 - ov - .02, H + 2.35), (xm + .72, Y0 - ov - .02, H + 2.35), .07, .12); beam('cream', (xm, Y0 - ov - .02, H + 2.3), (xm, Y0 - ov - .02, H + RZ - .1), .08); [tube('cream', [(xm + s * .62, Y0 - ov - .02, H + 2.42), (xm + s * .3, Y0 - ov - .02, H + 2.62), (xm, Y0 - ov - .02, H + 3.0)], .035, 6) for s in (-1, 1)]
    # attic window with an arch, and the round one above
    with at(xm + .15, Y0 - .04, H + .55):
        w, h = 1.05, 1.15; box('lit', 0, -.02, 0, w, .02, h, bev=0); A = np.linspace(0, pi, 13); plate('lit', [(cos(a) * w / 2, -.01, h + sin(a) * w / 2) for a in A], (0, -.02, 0), 0); tube('cream', [(-w / 2, -.08, 0)] + [(cos(a) * w / 2, -.08, h + sin(a) * w / 2) for a in A[::-1]] + [(w / 2, -.08, 0)], .065, 8); [box('cream', x, -.07, 0, .045, .05, h) for x in (-w / 6, w / 6)]; [box('cream', 0, -.07, z, w, .05, .045) for z in (h * .5, h)]; [beam('cream', (0, -.07, h), (cos(a) * w / 2, -.07, h + sin(a) * w / 2), .035) for a in (pi / 3, 2 * pi / 3)]; box('cream', 0, -.13, -.14, w + .4, .3, .1); curtain('rose', -w / 2, -w * .24, 0, h, -.045, 3); curtain('rose', w * .24, w / 2, 0, h, -.045, 3); posy(0, -.2, -.02, .5, .08, ('f_pink', 'f_white'), 18, .13)
    # front windows
    for x in (.35, 1.55): window(x, 3.6, .8, 1.5, x < 1, (2, 2), 'cream', on=-Y0 + .04, boxed=('f_pink', 'f_rose', 'f_red'), shutter=None, cloth='drape')
    with at(X0, 0, 0, rz=-pi / 2):
        for y, z, l in ((-1.7, .95, 1), (-3.0, .95, 0), (-1.7, 3.6, 0), (-3.0, 3.6, 1)): window(y, z, .75, 1.55, bool(l), (2, 2), 'cream', shutter='violet', on=.04, cloth='drape' if l else 'rose')
    # dormer on the left slope
    dy = 2.3; dz = H + .75; dx = X0 + .75 / sl; box('siding', dx + .55, dy, dz - .4, 1.4, 1.05, 1.35, bev=0); plate('siding', [(dx - .14, dy - .52, dz + .95), (dx - .14, dy + .52, dz + .95), (dx - .14, dy, dz + 1.6)], (1.5, 0, 0), 0)
    with at(dx - .15, dy, dz, rz=-pi / 2): window(0, .05, .55, .75, True, (2, 2), 'cream')
    for s in (-1, 1): o = np.array((dx - .4, dy + s * .75, dz + .72)); plate('cream', [o, o + (1.75, 0, 0), (dx + 1.35, dy, dz + 1.66), (dx - .4, dy, dz + 1.66)], (0, 0, .06)); tiles('roof', o + (0, 0, .07), (1, 0, 0), (0, -s * .75, .94), 1.75, 1.2, .2, .22, shape='scale')
    # turret
    tx, ty, tr, th = X0 - .05, Y0 - .1, 1.2, 7.0; K = 12; ang = [i * 2 * pi / K + pi / K for i in range(K)]; Q = [(tx + cos(a) * tr, ty + sin(a) * tr) for a in ang]; plate('siding', lift(Q, .45), (0, 0, th - .45), 0); lathe('brick', [(tr + .06, 0), (tr + .06, .5), (tr, .5)], tx, ty, 0, K * 3)
    for a, b in zip(Q, Q[1:] + Q[:1]):
        u = np.array((b[0] - a[0], b[1] - a[1], 0)); L = np.linalg.norm(u); u /= L; nr = np.array((u[1], -u[0], 0)); clap('siding', (*a, 0), u, nr, lambda z: (0, L), .5, th, .15); m = ((a[0] + b[0]) / 2, (a[1] + b[1]) / 2); front = nr[1] < .45 and nr[0] < .75
        cyl('cream', (*a, .5), (*a, th), .05, n=8)
        with at(m[0], m[1], 0, rz=math.atan2(u[1], u[0])):
            if front: [window(0, z, .42, h, l, (1, 2), 'cream', on=.03, head=False, cloth=None if h < 1 else 'drape') for z, h, l in ((1.0, 1.45, True), (3.75, 1.35, nr[0] < -.2), (5.95, .7, True))]
    for z, h, k in ((3.05, .2, .1), (5.55, .16, .08), (th - .1, .2, .22)): lathe('cream', [(tr - .1, 0), (tr + k, 0), (tr + k, h), (tr - .1, h)], tx, ty, z, K * 3)
    for i in range(24): a = i * 2 * pi / 24; box('cream', tx + cos(a) * (tr + .08), ty + sin(a) * (tr + .08), th - .32, .18, .06, .22, rz=a)
    CH, cr = 3.3, tr + .38; rows = 16
    lathe('roof', [(cr - .03, 0), (0, CH - .03)], tx, ty, th + .1, 32); lathe('cream', [(tr, .0), (cr, 0), (cr, .1)], tx, ty, th + .04, 32)
    for j in range(rows):
        s0, s1 = j / rows, min(.995, (j + 1.35) / rows); r0, r1 = cr * (1 - s0) + .035, cr * (1 - s1) + .008; n = max(6, round(2 * pi * r0 / .24)); da = 2 * pi / n; z0, z1 = th + .12 + CH * s0, th + .12 + CH * s1
        for i in range(n): a = (i + (j % 2) / 2) * da; g = da * .47; C = lambda b, r, z: (tx + cos(b) * r, ty + sin(b) * r, z); zz = (z1 - z0); put('roof', [C(a - g, r0 - (r0 - r1) * .25, z0 + zz * .25), C(a - g * .6, r0 - (r0 - r1) * .06, z0 + zz * .06), C(a, r0, z0), C(a + g * .6, r0 - (r0 - r1) * .06, z0 + zz * .06), C(a + g, r0 - (r0 - r1) * .25, z0 + zz * .25), C(a + g, r1, z1), C(a - g, r1, z1), C(a, r0 - .04, z0)], [(0, 1, 2, 3, 4, 5, 6), (2, 1, 7), (3, 2, 7)])
    lathe('brass', [(.09, 0), (.05, .12), (.1, .22), (.03, .32)], tx, ty, th + CH, 12); cyl('iron', (tx, ty, th + CH + .2), (tx, ty, th + CH + 1.15), .018); [cyl('iron', (tx - .28 * a, ty - .28 * b, th + CH + .55), (tx + .28 * a, ty + .28 * b, th + CH + .55), .012, n=5) for a, b in ((1, 0), (0, 1))]
    with at(tx, ty, th + CH + 1.05, rz=.2): cyl('brass', (-.45, 0, 0), (.4, 0, 0), .014); plate('brass', [(.4, -.01, -.08), (.58, -.01, 0), (.4, -.01, .08)], (0, .02, 0), 0); plate('brass', [(-.22, -.01, .02), (.12, -.01, .02), (.2, -.01, .22), (.1, -.01, .34), (.03, -.01, .2), (-.12, -.01, .16), (-.32, -.01, .36), (-.34, -.01, .14)], (0, .02, 0), 0)
    # chimneys
    bricks('brick', 1.15, 1.75, 2.6, 3.4, H + .6, H + 4.3); box('kerb', 1.45, 3.0, H + 4.3, .8, 1.0, .1); [lathe('scale' if 0 else 'brick', [(.13, 0), (.1, .1), (.1, .4), (.13, .45), (.09, .47)], 1.45, 2.78 + i * .45, H + 4.4, 12) for i in (0, 1)]
    # porch and door
    box('deck', 1.15, -1.25, 0, 2.7, 1.5, .45); [box('deck', 1.15, -1.93 + i * .16, .45, 2.8, .15, .05, bev=.008) for i in range(9)]; [box('stone', 1.12, -2.18 - i * .26, 0, 1.25, .3, .36 - i * .13, bev=.02) for i in range(3)]; door(1.12, .5, .9, 1.9, 'pink', 'cream', on=-Y0 + .04, glazed=True, wreath=True)
    for x in (.05, .5, 1.74, 2.42): lathe('cream', [(.09, 0), (.09, .2), (.055, .3), (.075, .7), (.05, 1.2), (.07, 1.5), (.1, 1.62), (.1, 1.95)], x, -1.9, .5, 12)
    box('cream', 1.2, -1.9, 2.42, 2.6, .14, .18); [tube('cream', [(x + s * .06, -1.9, 2.0), (x + s * .12, -1.9, 2.25), (x + s * .34, -1.9, 2.42)], .025, 6) for x, s in ((.05, 1), (.5, -1), (.5, 1), (1.74, -1), (1.74, 1), (2.42, -1))]; rail((1.74, -1.9, .45), (2.42, -1.9, .45), .75, 'cream', .11); rail((2.45, -1.9, .45), (2.45, -.6, .45), .75, 'cream', .11)
    plate('cream', [(-.15, -2.15, 2.6), (2.65, -2.15, 2.6), (2.65, Y0, 3.0), (-.15, Y0, 3.0)], (0, 0, .05)); tiles('roof', (-.15, -2.15, 2.67), (1, 0, 0), (0, 1.65, .4), 2.8, 1.7, shape='scale'); lantern(.6, -.7, 1.8); lantern(1.66, -.7, 1.8)
    with at(2.05, -1.15, .5, rz=-.6): box('dkwood', 0, 0, .3, .48, .46, .05); [box('dkwood', -.2 + i * .1, .22, .35, .05, .03, .62, rx=-.18) for i in range(5)]; box('dkwood', 0, .33, .93, .5, .05, .09); [tube('dkwood', [(s * .23, -.42 + t * .17, .05 + .025 * (t - 2.5) ** 2 * .5) for t in range(6)], .022, 6) for s in (-1, 1)]; [box('dkwood', a * .2, b * .19, .06, .045, .045, .26) for a in (-1, 1) for b in (-1, 1)]; box('violet', 0, -.02, .35, .42, .4, .07, bev=.03); ball('pink', .1, -.08, .5, .09)
    # cat on the step
    with at(.72, -2.2, .37, rz=-2.2): ball('orange', 0, 0, .14, .12, 1.25); ball('orange', .08, 0, .34, .085); [cyl('orange', (.08, s * .05, .39), (.08, s * .06, .47), .03, .004, 6) for s in (-1, 1)]; tube('orange', [(-.1, 0, .04), (-.2, .1, .04), (-.16, .22, .05)], .028, 6); [cyl('foam', (.1, s * .05, .12), (.12, s * .05, 0), .025) for s in (-1, 1)]
    # conservatory
    a0, a1, b0, b1, h = 2.75, 5.75, -.3, 3.0, 2.2; rh = 1.25; mx, my = (a0 + a1) / 2, (b0 + b1) / 2; bricks('brick', a0, a1, b0, b1, 0, .5); box('cream', mx, my, .5, a1 - a0 + .16, b1 - b0 + .16, .08); box('paving', mx, my, .56, a1 - a0 - .1, b1 - b0 - .1, .04)
    C = [(a0, b0), (a1, b0), (a1, b1), (a0, b1)]; r0, r1 = (mx - .5, my), (mx + .5, my); Z = h + .1
    for a, b in zip(C, C[1:] + C[:1]):
        L = math.dist(a, b); n = round(L / .5)
        for i in range(n + 1): p = (a[0] + (b[0] - a[0]) * i / n, a[1] + (b[1] - a[1]) * i / n); box('white', *p, .56, .05 if 0 < i < n else .1, .05 if 0 < i < n else .1, h - .5, bev=.006); 
        for z in (h, 1.75): beam('white', (*a, z), (*b, z), .1 if z == h else .045, .12 if z == h else .045)
        put('glass', [(*a, .56), (*b, .56), (*b, h), (*a, h)], [(0, 1, 2, 3)])
        for i in range(n): c = [a[k] + (b[k] - a[k]) * (i + .5) / n for k in (0, 1)]; q = [((b[k] - a[k]) / L) * .24 for k in (0, 1)]; tube('white', [(c[0] + q[0] * cos(t), c[1] + q[1] * cos(t), 1.77 + .22 * sin(t)) for t in np.linspace(0, pi, 7)], .014, 5)
    zt = Z + rh; F = [(C[0], C[1], r1, r0), (C[2], C[3], r0, r1), (C[1], C[2], r1, r1), (C[3], C[0], r0, r0)]
    for a, b, c, d in F:
        put('glass', [(*a, Z), (*b, Z), (*c, zt), (*d, zt)] if c != d else [(*a, Z), (*b, Z), (*c, zt)], [(0, 1, 2, 3) if c != d else (0, 1, 2)]); n = round(math.dist(a, b) / .5)
        for i in range(n + 1): t = i / n; p = np.array((*a, Z)) * (1 - t) + np.array((*b, Z)) * t; q = np.array((*d, zt)) * (1 - t) + np.array((*c, zt)) * t; beam('white', p, q, .035 if 0 < i < n else .07, .05, .004)
        beam('white', (np.array((*a, Z)) + (*d, zt)) / 2, (np.array((*b, Z)) + (*c, zt)) / 2, .035, .04, .004)
    [cyl('white', (mx - .5 + i * .2, my, zt + .03), (mx - .5 + i * .2, my, zt + .28), .014, n=5) for i in range(6)]; beam('white', (mx - .55, my, zt + .04), (mx + .55, my, zt + .04), .07); [lathe('white', [(.05, 0), (.03, .1), (.06, .2), (0, .5)], x, my, zt + .05, 10) for x in (mx - .55, mx + .55)]
    for x, y, r, k in ((3.3, .3, .3, .6), (4.0, .15, .22, .4), (5.2, .35, .32, .75), (4.6, .2, .2, .3), (3.4, 2.3, .4, .9), (5.1, 2.3, .4, 1.0)): lathe('scale', [(0, 0), (r * .5, 0), (r * .65, .3), (r * .7, .32)], x, y, .6, 14); bush(x, y, r, k * .55, .85, 'leaf2' if x > 4 else 'leaf', ('f_orange', 'f_yellow') if r < .3 else (), k=8)
    with at(4.2, 1.5, .55, k=.62): palm(0, 0, 2.4)
    [ball('bulb', x, y, 2.0, .07) for x, y in ((3.5, .9), (4.3, .7), (5.1, .9), (4.3, 2.2))]
    # rose garden
    y = -3.85; picket((-6.0, y), (.4, y), .8, 'white'); picket((1.85, y), (5.95, y), .8, 'white'); picket((-6.0, y), (-6.0, 4.6), .8, 'white'); picket((5.95, y), (5.95, 4.6), .8, 'white')
    with at(1.12, y, 0):
        A = [(cos(a) * .72, 0, 1.75 + sin(a) * .72) for a in np.linspace(0, pi, 13)]
        for d in (-.2, .2): tube('white', [(.72, d, 0)] + [(p[0], d, p[2]) for p in A] + [(-.72, d, 0)], .032, 8)
        [beam('white', (p[0], -.2, p[2]), (p[0], .2, p[2]), .03, .03, 0) for p in A]; [beam('white', (s * .72, -.2, z), (s * .72, .2, z), .03, .03, 0) for s in (-1, 1) for z in (.35, .7, 1.05, 1.4)]
        for p in A[1:-1] + [(s * .74, 0, z) for s in (-1, 1) for z in (.2, .5, .8, 1.1, 1.4)]:
            leaves('leaf', p, (.17, .3, .15), 90, .06)
            for _ in range(5): flower(p[0] * 1.05 + R.normal(0, .1), R.uniform(-.3, .28), p[2] + R.normal(.06, .09), .062, ('f_pink', 'f_rose', 'f_red')[R.integers(3)])
    for i in range(3):
        for j in range(5): bush(-5.4 + j * .82, -3.2 + i * .82, .3, .3, flowers=(('f_pink', 'f_rose'), ('f_red', 'f_pink'), ('f_white', 'f_rose'))[(i + j) % 3], fr=.085, k=16) if not (i == 1 and j == 2) else None
    lathe('stone', [(.26, 0), (.26, .08), (.12, .14), (.09, .6), (.16, .68), (.42, .78), (.44, .86), (.36, .84), (0, .8)], -3.76, -2.38, 0, 20); lathe('water', [(0, .845), (.36, .845)], -3.76, -2.38, 0, 20); bird(-3.55, -2.4, .86, 'blue', 2.4, .75); bird(-4.0, -2.3, .86, 'red', -.6, .7)
    # washing line with a patchwork quilt
    for q in ((-5.3, -.4), (-5.3, 3.6)): cyl('white', (*q, 0), (*q, 2.1), .045); beam('white', (q[0] - .3, q[1], 2.05), (q[0] + .3, q[1], 2.05), .06)
    cyl('foam', (-5.3, -.4, 2.06), (-5.3, 3.6, 2.06), .01, n=5); cols = ('pink', 'yellow', 'cyan', 'foam', 'violet', 'rose', 'green', 'orange')
    for i in range(7):
        for j in range(6): yy = lambda k: .1 + k * .24; zz = lambda k: 2.05 - k * .22; wv = lambda k: .05 * sin(k * 1.7); put(cols[(i * 3 + j * 5 + i * j) % 8], [(-5.32 + wv(i), yy(i), zz(j)), (-5.32 + wv(i + 1), yy(i + 1), zz(j)), (-5.32 + wv(i + 1) * 1.3, yy(i + 1), zz(j + 1)), (-5.32 + wv(i) * 1.3, yy(i), zz(j + 1))], [(3, 2, 1, 0)], 0, True)
    curtain_side('foam', 2.1, 2.7, 1.15, 2.05, -5.3); curtain_side('rose', 2.85, 3.4, 1.3, 2.05, -5.3)
    for s in range(3): bush(-2.6, 1.6 + s * .75, .3, .4, flowers=('f_violet', 'f_blue', 'f_white'), k=12, fr=.075)
    tree(-4.3, 4.0, 3.6, .95, 'leaf', 'f_red'); [bush(x, -2.6, .28, .28, flowers=('f_rose', 'f_pink'), fr=.08) for x in (2.6, 3.3, 4.0, 4.7, 5.4)]; [bush(x, -1.0 - (x - 3) * .0, .24, .26, m='leaf2', flowers=('f_violet', 'f_white')) for x in (3.1, 3.7, 4.3, 4.9, 5.5)]
    with at(4.4, -1.75, 0, rz=-.5): lathe('blue', [(.13, 0), (.15, .2), (.08, .32)], 0, 0, 0, 12); ball('cream', 0, 0, .38, .08); lathe('foam', [(.09, .3), (.05, .22), (0, .16)], .0, -.05, .02, 8); lathe('red', [(.1, .42), (0, .72)], 0, 0, 0, 12)
    mailbox(2.3, -4.05, 'pink')
def curtain_side(m, y0, y1, z0, z1, x):
    with at(x, 0, 0, rz=pi / 2): curtain(m, y0, y1, z0, z1, 0, 3)


# ---------------------------------------------------------------- 2: the one by the sea
def beach():
    mat('siding', '#fbfaf5', .5, .04); mat('roof', '#16708f', .34, .05, metal=.2, dirt=.12); mat('shut', '#1fb0cc', .45, .05); mat('pile', '#8d6f55', .85, .2, grain=.8, scale=12)
    SX = -3.9; land = [p for p in rrect(W, D, .55)]; land = [(max(x, SX), y) for x, y in land]; seen = []; [seen.append(p) for p in land if p not in seen]; plot('sand', seen, SX - .25)
    # sea, in a block of its own
    sea = [(min(x, SX - .02), y) for x, y in rrect(W, D, .55)]; s2 = []; [s2.append(p) for p in sea if p not in s2]; plate('water', lift(s2, -.95), (0, 0, .42), .03)
    n = 34; g = [(SX - .45 - 1.9 * i / 9, -4.7 + 9.4 * j / n) for i in range(10) for j in range(n + 1)]; wave = lambda x, y: -.5 + .05 * sin(y * 2.1 + x * 3) + .03 * sin(y * 4.3 - x * 2)
    put('water', [(x, y, wave(x, y)) for x, y in g], [(i * (n + 1) + j, i * (n + 1) + j + 1, (i + 1) * (n + 1) + j + 1, (i + 1) * (n + 1) + j) for i in range(9) for j in range(n)], 0, True)
    for k, x in enumerate((-4.42, -4.85, -5.55)): [ball('foam', x + .1 * sin(j * .7 + k) + R.normal(0, .022), -4.6 + j * 9.2 / 150, -.46 + R.normal(0, .015), R.uniform(.03, .085) * (1 - k * .22), .22, 7) for j in range(150) if k == 0 or sin(j * .23 + k * 2) > .1]
    # sea wall
    for j in range(5):
        y = -4.6 - R.uniform(0, .3)
        while y < 4.65: l = R.uniform(.4, .8); a, b = max(y, -4.6), min(y + l, 4.65); y += l; (box('stone', SX - .12 - .05 * (4 - j) * .6, (a + b) / 2, -.85 + j * .2, .42, b - a - .025, .185, bev=.035) if b - a > .1 else None)
    [box('kerb', SX - .1, -4.6 + (i + .5) * 9.25 / 12, .15, .55, 9.25 / 12 - .02, .13, bev=.03) for i in range(12)]
    lawn(out_of((-9, -3.6, -9, 9), (-2.3, 4.6, -2.4, 3.6)), 2600, .2, 'leaf2'); [box('deck', 1.6, -4.05 + i * .2, .0, 1.2, .18, .06, rz=R.uniform(-.02, .02)) for i in range(5)]
    X0, X1, Y0, Y1, F, H1, H2, RZ = -1.7, 3.9, -.6, 3.7, 1.55, 2.5, 2.4, 1.55; Z2 = F + H1; ZT = Z2 + H2; xm = (X0 + X1) / 2; hw = (X1 - X0) / 2; sl = RZ / hw; DX0, DY0 = -3.0, -2.5
    for x in np.linspace(DX0 + .15, X1 - .1, 6): [cyl('pile', (x, y, -.1), (x, y, F - .15), .13, .12, 12) for y in (DY0 + .15, .3, 3.5)]
    for a, b in zip(np.linspace(DX0 + .15, X1 - .1, 6), np.linspace(DX0 + .15, X1 - .1, 6)[1:]): beam('pile', (a, 3.5, .1), (b, 3.5, F - .2), .05, .1); 
    for x in np.linspace(DX0 + .15, X1 - .1, 6)[:-3]: beam('pile', (x, DY0 + .15, .2), (x + .0, .3, F - .25), .05, .09)
    box('white', (DX0 + X1) / 2, (DY0 + Y1) / 2, F - .2, X1 - DX0, Y1 - DY0, .16); n = 44; [box('deck', (DX0 + X1) / 2, DY0 + (i + .5) * (Y1 - DY0) / n, F - .05, X1 - DX0 + .1, (Y1 - DY0) / n - .014, .06, bev=.006) for i in range(n)]
    # walls
    box('siding', xm, (Y0 + Y1) / 2, F, X1 - X0, Y1 - Y0, ZT - F, bev=0); plate('siding', [(X0, Y0, ZT), (X1, Y0, ZT), (xm, Y0, ZT + RZ)], (0, Y1 - Y0, 0), 0); clap('siding', (X0, Y0, 0), (1, 0, 0), (0, -1, 0), lambda z: (0, 2 * hw) if z < ZT else ((z - ZT) / sl, 2 * hw - (z - ZT) / sl), F, ZT + RZ, .19); clap('siding', (X0, Y1, 0), (0, -1, 0), (-1, 0, 0), lambda z: (0, Y1 - Y0), F, ZT, .19)
    [box('white', x, Y0 - .03, F, .16, .12, ZT - F) for x in (X0, X1)]; box('white', X0 - .03, Y1, F, .12, .16, ZT - F); box('shut', X0 - .05, (Y0 + Y1) / 2, Z2 - .1, .1, Y1 - Y0 + .1, .16)
    # roof of folded metal
    ov = .75
    for s in (-1, 1):
        o = np.array((xm + s * (hw + .45), Y0 - ov, ZT - .45 * sl)); top = np.array((xm, Y0 - ov, ZT + RZ)); L = Y1 - Y0 + ov + .3; plate('white', [o, o + (0, L, 0), top + (0, L, 0), top], (0, 0, .1)); plate('roof', [o + (s * .04, -.04, .1), o + (s * .04, L + .04, .1), top + (0, L + .04, .1), top + (0, -.04, .1)], (0, 0, .035), .004); [beam('roof', o + (s * .04, i * L / 14, .16), top + (0, i * L / 14, .17), .035, .12, .004) for i in range(15)]; beam('white', o + (0, -.05, .0), top + (0, -.05, .0), .08, .24)
    beam('roof', (xm, Y0 - ov - .05, ZT + RZ + .17), (xm, Y1 + .35, ZT + RZ + .17), .22, .08); [beam('white', (xm + s * (hw - .6), Y0 - ov + .02, ZT + .28), (xm, Y0 - ov + .02, ZT + .28), .09, .12) for s in (-1, 1)]; beam('white', (xm, Y0 - ov + .02, ZT + .28), (xm, Y0 - ov + .02, ZT + RZ - .05), .09)
    # glass doors and windows
    def slider(x, z, w, h, n, on=-Y0 + .04):
        with at(x, -on, z): box('lit', 0, -.02, 0, w, .02, h, bev=0); curtain('drape', -w / 2, -w / 2 + w * .14, 0, h, -.055, 4); curtain('drape', w / 2 - w * .14, w / 2, 0, h, -.055, 4); put('glass', [(-w / 2, -.09, 0), (w / 2, -.09, 0), (w / 2, -.09, h), (-w / 2, -.09, h)], [(0, 1, 2, 3)]); [box('white', -w / 2 + w * i / n, -.08, 0, .07, .1, h) for i in range(n + 1)]; [box('white', 0, -.08, q, w + .16, .14, .09) for q in (-.06, h)]
    slider(-.15, F + .08, 2.3, 2.0, 3); door(1.75, F + .02, .85, 1.8, 'shut', on=-Y0 + .04, glazed=True); window(3.05, F + .7, .8, 1.15, True, (2, 2), shutter='shut', on=-Y0 + .04); slider(.75, Z2 + .12, 2.9, 1.95, 4); window(3.1, Z2 + .75, .75, 1.1, False, (2, 2), shutter='shut', on=-Y0 + .04)
    with at(xm, Y0 - .05, ZT + .72): lathe_front('white', .42, .3); lathe_front('lit', .31, 0); [beam('white', (-.31 * a, -.09, -.31 * b), (.31 * a, -.09, .31 * b), .04) for a, b in ((1, 0), (0, 1))]
    with at(X0, 0, 0, rz=-pi / 2): window(-.6, F + .75, .85, 1.15, True, (2, 2), shutter='shut', on=.04); window(-2.5, F + .75, .85, 1.15, False, (2, 2), shutter='shut', on=.04); window(-.6, Z2 + .7, .85, 1.15, False, (2, 2), shutter='shut', on=.04); window(-2.5, Z2 + .7, .85, 1.15, True, (2, 2), shutter='shut', on=.04)
    # balcony and rails
    by = Y0 - 1.35; box('white', xm, (Y0 + by) / 2, Z2 - .12, X1 - X0 + .1, Y0 - by, .16); [box('deck', xm, by + (i + .5) * (Y0 - by) / 9, Z2 + .04, X1 - X0 + .2, .14, .05, bev=.006) for i in range(9)]
    for x in np.linspace(X0 + .1, X1 - .1, 4): post('white', x, by + .1, F, Z2 - .1, .12); post('white', x, by + .1, Z2 + .05, ZT - .1 + .0, .1) if x in (X0 + .1, X1 - .1) else box('white', x, by + .1, Z2, .1, .1, 1.05)
    rail((X0 + .1, by + .08, Z2 + .05), (X1 - .1, by + .08, Z2 + .05), .9, slats=True); [rail((x, by + .1, Z2 + .05), (x, Y0, Z2 + .05), .9, slats=True) for x in (X0 + .06, X1 - .06)]
    for x in np.linspace(DX0 + .06, .85, 4): box('white', x, DY0 + .06, F, .11, .11, 1.05)
    rail((DX0 + .06, DY0 + .06, F), (.85, DY0 + .06, F), .9); rail((DX0 + .06, DY0 + .06, F), (DX0 + .06, Y1, F), .9); [box('white', DX0 + .06, y, F, .11, .11, 1.05) for y in (-.5, 1.5, 3.6)]; box('white', 2.4, DY0 + .06, F, .11, .11, 1.05); rail((2.4, DY0 + .06, F), (X1, DY0 + .06, F), .9); rail((X1, DY0 + .06, F), (X1, Y0, F), .9); box('white', X1, DY0 + .06, F, .11, .11, 1.05)
    # stairs
    for i in range(7): box('deck', 1.62, DY0 - .12 - i * .2, F - .2 * (i + 1) + .12, 1.35, .24, .06)
    for s in (.92, 2.32): beam('white', (s, DY0, F - .1), (s, DY0 - 1.5, .02), .07, .26); rail((s, DY0, F - .02), (s, DY0 - 1.42, .12), .85); box('white', s, DY0 - 1.45, 0, .11, .11, 1.02)
    # surfboards against the deck
    for x, c, d, l in ((-2.35, 'cyan', 'yellow', 2.3), (-1.72, 'orange', 'foam', 2.5), (-1.1, 'pink', 'cyan', 2.15)):
        with at(x, DY0 - .62, .02, rx=-.24):
            S = [(cos(a) * .26 * (1 - .25 * max(0, sin(a))), 0, l / 2 + sin(a) * l / 2) for a in np.linspace(0, 2 * pi, 29)[:-1]]; plate(c, S, (0, .055, 0), .02); I = [(p[0] * .28, -.012, l * .12 + p[2] * .8) for p in S]; plate(d, I, (0, .02, 0), 0); plate(d, [(-.22, -.01, l * .66), (.22, -.01, l * .66), (.2, -.01, l * .73), (-.2, -.01, l * .73)], (0, .01, 0), 0)
    # strings of lights
    def lights(p, q, n, dip): p, q = np.array(p, float), np.array(q, float); P = [p + (q - p) * t - np.array((0, 0, dip * 4 * t * (1 - t))) for t in np.linspace(0, 1, n)]; tube('black', P, .009, 4); [ball('bulb', c[0], c[1], c[2] - .06, .05, 1.2, 8) for c in P[1:-1]]
    for a, b in zip(np.linspace(X0 + .1, X1 - .1, 4), np.linspace(X0 + .1, X1 - .1, 4)[1:]): lights((a, by + .02, Z2 - .15), (b, by + .02, Z2 - .15), 8, .18)
    lights((X0 + .1, by, ZT - .2), (X1 - .1, by, ZT - .2), 16, .28); cyl('white', (DX0 + .06, DY0 + .06, F + 1), (DX0 + .06, DY0 + .06, F + 2.5), .04); lights((DX0 + .06, DY0 + .06, F + 2.45), (X0 + .1, by, Z2 - .15), 9, .25)
    # on deck and balcony
    with at(-2.25, -.2, F): lathe('wood', [(0, .68), (.42, .68), (.42, .73), (0, .73)], n=20); cyl('white', (0, 0, 0), (0, 0, 2.2), .03); P = 10; pts = [(cos(i * 2 * pi / P) * 1.0, sin(i * 2 * pi / P) * 1.0, 1.8) for i in range(P)]; [put('cyan' if i % 2 else 'foam', [(0, 0, 2.25), pts[i], pts[(i + 1) % P], (pts[i][0], pts[i][1], 1.68), (pts[(i + 1) % P][0], pts[(i + 1) % P][1], 1.68)], [(0, 1, 2), (1, 3, 4, 2)]) for i in range(P)]; ball('yellow', 0, 0, 2.28, .05); ball('orange', .15, -.1, .8, .07); cyl('cyan', (-.15, -.1, .73), (-.15, -.1, .9), .04, .05); [box('shut', cos(a) * .75, sin(a) * .75, .38, .4, .4, .05, rz=a) for a in (.5, 2.4, 4.4)]; [cyl('white', (cos(a) * .75 + .15 * u, sin(a) * .75 + .15 * v, 0), (cos(a) * .75 + .15 * u, sin(a) * .75 + .15 * v, .4), .018) for a in (.5, 2.4, 4.4) for u in (-1, 1) for v in (-1, 1)]
    for x, c, w in ((-.9, 'yellow', .55), (2.9, 'pink', .6)): plate(c, [(x, by - .02, Z2 + .98), (x + w, by - .02, Z2 + .98), (x + w, by - .02, Z2 + .3), (x, by - .02, Z2 + .3)], (0, -.02, 0), 0); box(c, x + w / 2, by + .08, Z2 + .97, w, .2, .025); [box('foam', x + w / 2, by - .05, Z2 + z, w, .01, .06, bev=0) for z in (.42, .56)]
    with at(-2.0, DY0 - .02, F + .5): c = [(cos(a) * .3, 0, sin(a) * .3) for a in np.linspace(0, 2 * pi, 25)]; [tube('red' if i // 3 % 2 else 'foam', c[i:i + 2], .075, 10) for i in range(24)]
    with at(3.2, -1.5, Z2 + .08, rz=-.35): box('foam', 0, 0, .25, .5, .9, .1, bev=.03); box('foam', 0, .55, .3, .5, .55, .09, rx=.8, bev=.03); [box('wood', a * .2, b * .35, 0, .05, .05, .26) for a in (-1, 1) for b in (-1, 1)]
    for x, y, z in ((-1.3, by + .35, Z2 + .08), (3.55, -2.2, F)): lathe('shut', [(0, 0), (.15, 0), (.2, .32), (.17, .32)], x, y, z, 14); bush(x, y, .26, .3, z + .25, 'leaf2', ('f_pink', 'f_yellow'), k=10)
    # below the deck
    tube('dkwood', [(-.2 + 1.9 * t, -.9, 1.15 - 2.2 * t * (1 - t)) for t in np.linspace(0, 1, 11)], .012, 4); v = [(-.0 + 1.5 * i / 14, -.9 + s * .32, 1.02 - 2.0 * (i / 14 * .8 + .1) * (1 - i / 14 * .8 - .1) + .28 + (.1 if s else 0)) for i in range(15) for s in (-1, 0, 1)]; [put(('yellow', 'orange', 'foam')[i % 3], [v[i * 3], v[i * 3 + 1], v[i * 3 + 2], v[i * 3 + 5], v[i * 3 + 4], v[i * 3 + 3]], [(0, 1, 4, 5), (1, 2, 3, 4)]) for i in range(14)]
    # beach
    with at(-2.9, -3.75, .02, rz=.35): box('cyan', 0, 0, 0, .75, 1.5 * .7, .03, bev=0); [box('foam', 0, -.4 + i * .27, .02, .75, .08, .02, bev=0) for i in range(4)]
    ball('foam', -1.35, -3.85, .2, .19, n=18); [ball(c, -1.35 + .012 * cos(a), -3.85 + .012 * sin(a), .2 + .012 * e, .19, n=18) for c, a, e in (('red', 3.6, .5), ('blue', 5.2, -.3), ('yellow', 2.2, 1))]
    with at(3.4, -3.5, 0):
        box('sand', 0, 0, 0, .8, .7, .16, bev=.05); [(cyl('sand', (a * .28, b * .22, .1), (a * .28, b * .22, .42), .13, .1), [box('sand', a * .28 + cos(t) * .08, b * .22 + sin(t) * .08, .42, .05, .05, .06) for t in np.linspace(0, 5, 5)]) for a in (-1, 1) for b in (-1, 1)]; cyl('sand', (0, 0, .1), (0, 0, .58), .17, .13); cyl('wood', (0, 0, .55), (0, 0, .95), .01); plate('red', [(0, 0, .95), (.2, 0, .88), (0, 0, .8)], (0, .01, 0), 0)
        cyl('cyan', (.7, -.1, 0), (.7, -.1, .24), .1, .14); cyl('yellow', (-.65, .1, .05), (-.45, -.25, .12), .02); box('yellow', -.7, .16, .02, .14, .2, .03, rz=.5)
    palm(5.15, -2.6, 4.6, (.45, -.25), 1.0); palm(-3.2, 4.2, 4.2, (-.5, .1), .95); palm(5.4, 3.8, 5.6, (.3, .2), 1.0); [ball('stone', x, y, .06, r, .6, 8) for x, y, r in ((4.6, -2.3, .22), (5.5, -2.9, .28), (4.9, -3.1, .15), (-3.3, -2.7, .2), (-3.35, .8, .24), (-3.4, 2.4, .17))]
    # rowing boat on the water
    with at(-5.2, 1.2, -.52, rz=1.45, k=1.1):
        hull = [[(x, s * w * k, h) for s, k, h in ((-1, 1, .34), (-1, .8, .1), (0, 0, .0), (1, .8, .1), (1, 1, .34))] for x, w in ((-.95, .28), (-.5, .4), (0, .44), (.5, .36), (.85, .18), (1.05, .02))]; v = [p for r in hull for p in r]; f = [(i * 5 + j, i * 5 + j + 1, i * 5 + j + 6, i * 5 + j + 5) for i in range(5) for j in range(4)] + [(0, 1, 2, 3, 4)]; put('red', v, f, 0, True); put('cream', [(p[0] * .95, p[1] * .9, p[2] + .02) for p in v], [q[::-1] for q in f], 0, True); [tube('cream', [(r[j][0], r[j][1], .35) for r in hull], .03, 6) for j in (0, 4)]; [box('wood', x, 0, .22, .18, .7, .035) for x in (-.5, .15)]; [cyl('wood', (-.3, s * .15, .32), (.75, s * .75, .2), .02) for s in (-1, 1)]
    bird(-4.0, -3.3, .28, 'foam', -2.4, 1.3); bird(-4.0, 3.6, .28, 'foam', 2.5, 1.2); bird(xm, Y0 - .5, ZT + RZ + .2, 'foam', -2.2, 1.2); [cyl('pile', (-4.75, y, -.8), (-4.75, y, .35), .1) for y in (2.7, 3.3)]
    cyl('white', (4.6, -.6, 0), (4.6, -.6, 6.0), .04, .03); [plate(c, [(4.62, -.6, 5.9 - i * .16), (5.5 - .1 * (i == 1), -.7, 5.86 - i * .16), (5.5 - .1 * (i == 1), -.7, 5.7 - i * .16), (4.62, -.6, 5.74 - i * .16)], (0, .015, 0), 0) for i, c in enumerate(('cyan', 'foam', 'cyan'))]; mailbox(4.55, -4.0, 'cyan')
def lathe_front(m, r, t): A = np.linspace(0, 2 * pi, 25)[:-1]; plate(m, [(cos(a) * r, -.0 if t else -.07, sin(a) * r) for a in A], (0, -.07 if t else -.02, 0), .01 if t else 0)


# ---------------------------------------------------------------- picture
def finish():
    made = {}
    for (m, bev, smooth), (v, f, _) in G.items():
        me = bpy.data.meshes.new(m); me.from_pydata(np.vstack(v).tolist(), [], f); o = bpy.data.objects.new(m, me); bpy.context.scene.collection.objects.link(o); made.setdefault(m, None)
        if made[m] is None: made[m] = material(m)
        me.materials.append(made[m])
        if smooth: me.polygons.foreach_set('use_smooth', [True] * len(me.polygons))
        if bev: b = o.modifiers.new('b', 'BEVEL'); b.width = bev; b.segments = 2; b.limit_method = 'ANGLE'; b.angle_limit = .6; b.use_clamp_overlap = True
def shoot(path, width, spp):
    sc = bpy.context.scene; sc.render.engine = 'CYCLES'; c = sc.cycles
    try: p = bpy.context.preferences.addons['cycles'].preferences; p.compute_device_type = 'METAL'; p.get_devices(); [setattr(d, 'use', d.type == 'METAL') for d in p.devices]; c.device = 'GPU'
    except Exception as e: print('cpu', e)
    c.samples = spp; c.use_adaptive_sampling = True; c.adaptive_threshold = .02; c.max_bounces = 8; c.transparent_max_bounces = 16; c.sample_clamp_indirect = 5; c.use_denoising = True; c.caustics_reflective = c.caustics_refractive = False
    w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True; T = w.node_tree; bg = T.nodes['Background']; g, r, tc = T.nodes.new('ShaderNodeSeparateXYZ'), T.nodes.new('ShaderNodeValToRGB'), T.nodes.new('ShaderNodeTexCoord'); T.links.new(tc.outputs['Generated'], g.inputs[0]); mr = T.nodes.new('ShaderNodeMapRange'); mr.inputs[1].default_value = -1; T.links.new(g.outputs[2], mr.inputs[0]); T.links.new(mr.outputs[0], r.inputs[0]); e = r.color_ramp.elements
    e[0].position, e[0].color = .45, (.42, .36, .40, 1); e[1].position, e[1].color = 1, (.22, .42, .95, 1); m = e.new(.53); m.color = (.95, .78, .72, 1); T.links.new(r.outputs[0], bg.inputs[0]); bg.inputs[1].default_value = .62
    s = bpy.data.lights.new('sun', 'SUN'); s.energy = 5.6; s.color = (1, .84, .64); s.angle = math.radians(1.6); o = bpy.data.objects.new('sun', s); sc.collection.objects.link(o); o.rotation_euler = Vector((-.86, -.42, .52)).to_track_quat('Z', 'Y').to_euler()
    cam = bpy.data.cameras.new('c'); o = bpy.data.objects.new('c', cam); sc.collection.objects.link(o); d = Vector((-sin(AZ) * cos(EL), -cos(AZ) * cos(EL), sin(EL))); far = 62; look = Vector((0, 0, 0)) + Vector((0, 0, 3.92)); o.location = look + d * far; o.rotation_euler = d.to_track_quat('Z', 'Y').to_euler(); cam.sensor_width = 36; cam.lens = 36 * far / FRAME; cam.clip_end = 300; sc.camera = o
    sc.render.resolution_x, sc.render.resolution_y = width, round(width * RATIO); sc.render.film_transparent = True; sc.view_settings.view_transform = 'Khronos PBR Neutral'; sc.view_settings.exposure = 0; sc.render.image_settings.file_format = 'PNG'; sc.render.image_settings.color_mode = 'RGBA'; sc.render.filepath = path; bpy.ops.render.render(write_still=True)


def main():
    import time
    a = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []; which = [int(q) for q in (a[0] if a else '0').split(',')]; width = int(a[1]) if len(a) > 1 else 300; spp = int(a[2]) if len(a) > 2 else 24
    for i in which: t = time.time(); bpy.ops.wm.read_factory_settings(use_empty=True); G.clear(); KINDS.clear(); global R; R = np.random.default_rng(4); palette(); (family, grandma, beach)[i](); t1 = time.time(); finish(); t2 = time.time(); shoot(os.path.join(os.environ.get('TMPDIR', '/tmp'), f'house{i}.png'), width, spp); print(f'house {i}: built {t1 - t:.1f}s, meshes {t2 - t1:.1f}s, rendered {time.time() - t2:.1f}s')
main()
