"""The Beach House opened like a dollhouse, on its beach in the evening: pool and games under the blue gable, the big living room open to the sea, the sun deck on its roof.
  OUT=/tmp/claude-502/me/places/beach tools/blend.sh tools/blender/dollhouse_beach.py [wide|tall|both] [width=640] [samples=24] [final]
x runs along the front, y away from us, z up; the front plane of the house lies at y = 0."""
import math, os, sys
import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE); sys.dont_write_bytecode = True
import dollhouse as K
import bpy
H = K.H
pi, cos, sin = math.pi, math.cos, math.sin

# XL, XM, XR: left end, wall between the two halves, right end. F: height of the main floor, H1 and H2: clear height of the two floors, S: thickness between them, G: rise of the gable
WIDE = dict(id='wide', XL=-4.6, XM=.62, XR=4.42, F=.6, H1=2.42, S=.24, H2=2.34, G=1.16, D=4.4, cam=dict(cx=0, width=16.6, z=3.45, at=.5, blur=.12))
TALL = dict(id='tall', XL=-4.3, XM=.1, XR=4.3, F=.7, H1=2.58, S=.26, H2=2.56, G=1.45, D=5.0, cam=dict(cx=.04, width=9.95, z=3.7, at=.385, blur=.1),
            walk=((0, -3), (-.7, -5), (-1.9, -7.4), (-2.6, -10), (-2.8, -13)), palms=((-5.7, 7.5, 7.2, (-.6, .1), 1.1),), ball=(-1.9, -2.1), castle=(-3.3, -2.3), sail=(-6.0, 34), boards=())


def ground(L):
    """Height of the sand: flat round the house, dunes behind and to the right, down to the water on the left."""
    def h(x, y):
        x, y = np.asarray(x, float), np.asarray(y, float); s = lambda a, b, t: (lambda q: q * q * (3 - 2 * q))(np.clip((t - a) / (b - a), 0, 1))
        shore = -8.6 + .5 * np.sin(y * .33 + 1) + .22 * np.sin(y * .9) - .10 * np.clip(y, -20, 0) + .22 * np.clip(y - 3, 0, 30)
        z = -1.15 * s(1.6, -2.2, x - shore)                                                               # the beach runs down into the sea
        z = z + s(5.6, 10.5, x + .35 * np.sin(y * .5)) * (.75 + .3 * np.sin(y * .43 + .6) + .16 * np.sin(x * .9 + y * .35))     # dune on the right
        z = z + s(6.0, 11.5, y) * s(-6.5, -1.0, x - shore - 4) * (1.0 + .32 * np.sin(x * .5 + 2) + .14 * np.sin(x * 1.3 + y * .4))   # dunes behind
        z = z + .035 * np.sin(x * 1.7 + np.sin(y * 1.1)) * np.cos(y * 1.3 + x * .3) + .02 * np.sin(x * 3.1 + y * 2.3)
        house = s(-1.2, .0, np.minimum(np.minimum(x - L['XL'] + 1.6, L['XR'] + 1.2 - x), np.minimum(y + 1.6, 5.4 - y)))
        return z * (1 - house)
    return h


def shell(H, L):
    """The house without its rooms: piles, floors, cut walls, gable and roof, in the parts and colours of the street model."""
    box, beam, plate, clap, cyl, rail, post, ball, tube, at = H.box, H.beam, H.plate, H.clap, H.cyl, H.rail, H.post, H.ball, H.tube, H.at
    XL, XM, XR, F, H1, S, H2, G, D = (L[k] for k in ('XL', 'XM', 'XR', 'F', 'H1', 'S', 'H2', 'G', 'D')); Z1 = F + H1; Z2 = Z1 + S; ZT = Z2 + H2; T = .13; DK = .62; R = H.R
    # piles, braces and joists; the floor with its veranda along the front and the seaward side
    x0, x1 = XL - .95, XR + .25; X = np.linspace(x0 + .18, x1 - .18, 8)
    for y in (-DK + .16, 1.6, 3.2, D - .1): [cyl('pile', (x, y, -.4), (x, y, F - .24), .12, .11, 14) for x in X]
    for a, b in zip(X, X[1:]): beam('pile', (a, 1.6, .02), (b, 1.6, F - .28), .04, .09)
    box('pile', (x0 + x1) / 2, -DK + .16, F - .32, x1 - x0 - .1, .14, .15); box('white', (x0 + x1) / 2, (D - DK) / 2, F - .18, x1 - x0, D + DK, .12)
    n = int((x1 - x0) / .135); w = (x1 - x0) / n
    for i in range(n): box('deck', x0 + (i + .5) * w, -DK / 2 - .02, F - .06, w - .012, DK + .08, .055 + R.uniform(-.004, .004), bev=.008)
    n = 26; [box('deck', (x0 + XL) / 2, (i + .5) * D / n, F - .06, XL - x0, D / n - .012, .055, bev=.006) for i in range(n)]
    # floors, cut walls; the back is closed so that no light leaks round the rooms
    box('siding', (XL + XR) / 2, D / 2 + .02, Z1, XR - XL, D - .04, S - .02, bev=0)
    for x, a, b in ((XL + T / 2, F, Z1), (XM, F, ZT), (XR - T / 2, F, ZT)): box('siding', x, D / 2, a, T, D, b - a, bev=.01) if x > XL + T else None
    box('siding', (XL + XR) / 2, D + .02, F, XR - XL, .06, H1 + S, bev=0); box('siding', (XM + XR) / 2, D + .02, Z2, XR - XM, .06, H2, bev=0)
    # what is left of the front: corner boards, a band of weatherboards between the floors, a line of blue
    for x, a, b, w in ((XL + .075, F, Z2, .19), (XR - .075, F, ZT, .19), (XM, F, ZT, .17)): box('white', x, -.045, a, w, .13, b - a, bev=.012)
    clap('siding', (XL, -.02, 0), (1, 0, 0), (0, -1, 0), lambda z: (0, XR - XL), Z1 - .05, Z2 - .03, .1, .03); box('shut', (XL + XR) / 2, -.085, Z2 - .045, XR - XL + .12, .17, .075); box('white', (XL + XR) / 2, -.06, Z1 - .075, XR - XL, .11, .05)
    # gable: weatherboards, round window, tie beam
    xm, hw = (XM + XR) / 2, (XR - XM) / 2 + .06; sl = G / hw; o, ov, sd = .42, .5, .02
    plate('siding', [(xm - hw, 0, ZT), (xm + hw, 0, ZT), (xm, 0, ZT + G)], (0, D, 0), 0); clap('siding', (xm - hw, -.02, 0), (1, 0, 0), (0, -1, 0), lambda z: ((z - ZT) / sl if z > ZT else 0, 2 * hw - (z - ZT) / sl if z > ZT else 2 * hw), ZT - .04, ZT + G, .12, .035)
    box('white', xm, -.07, ZT - .06, 2 * hw + .06, .15, .13); k = .30 * G / 1.16
    with at(xm, -.06, ZT + G * .42): H.lathe_front('white', k + .09, .3); H.lathe_front('lit', k, 0); [beam('white', (-k * a, -.09, -k * b), (k * a, -.09, k * b), .035) for a, b in ((1, 0), (0, 1))]
    # roof of folded blue metal
    for s in (-1, 1):
        e = np.array((xm + s * (hw + o), -ov, ZT - o * sl)); top = np.array((xm, -ov, ZT + G)); l = D + ov + .35; U = np.array((0, l, 0)); up = np.array((0, 0, 1.))
        plate('white', [e, e + U, top + U, top], (0, 0, .09)); plate('roof', [e + (s * .05, -.05, .09), e + (s * .05, l + .05, .09), top + (0, l + .05, .09), top + (0, -.05, .09)], (0, 0, .05), .008); [beam('roof', e + (s * .05, i * l / 13, .165), top + (0, i * l / 13, .175), .04, .13, .006) for i in range(14)]
        beam('white', e + (0, -.03, -.02), top + (0, -.03, -.02), .07, .22); beam('roof', e + (s * .05, -.06, .13), top + (0, -.06, .13), .05, .13, .008); beam('steel', e + (s * .07, 0, .03), e + U + (s * .07, 0, .03), .1, .08)
    beam('roof', (xm, -ov - .07, ZT + G + .16), (xm, D + .4, ZT + G + .16), .22, .09, .02)
    for s in (-1, 1): beam('white', (xm + s * (hw + .02), -.1, ZT - .5), (xm + s * (hw + .28), -ov + .06, ZT - .12), .07)
    # the sun deck on top: a white pergola with a blue beam keeps the shape of the house, a boarded step carries the upper terrace
    a, b, py = XL + .075, XM - .06, D - .2; [box('white', a, y, Z2, .13, .13, H2 - .02, bev=.012) for y in (-.03, py)]; [box('white', a, y, Z2, .2, .2, .14) for y in (-.03, py)]
    box('white', (a + b) / 2 - .06, -.03, ZT - .06, b - a + .26, .13, .17); box('shut', (a + b) / 2 - .06, -.03, ZT + .11, b - a + .32, .19, .045); box('white', (a + b) / 2, py, ZT - .06, b - a + .2, .12, .16)
    for x in np.linspace(a + .02, b - .25, 9): box('white', x, (py - .03) / 2, ZT + .155, .06, py + .62, .11, bev=.008)
    for s in (0, 1): beam('white', (a, -.03, ZT - .55), (a + .42, -.03, ZT - .05), .07) if not s else beam('white', (a, -.03, ZT - .55), (a, .4, ZT - .05), .07)
    lights(H, (a, -.1, ZT - .02), (b - .1, -.1, ZT - .02), 17, .2)
    # rail along the seaward veranda, steps down to the boardwalk, lamps
    p = x0 + .07; rail((p, -DK + .06, F), (p, D, F), .78); [box('white', p, y, F, .1, .1, .9) for y in (-DK + .06, 1.3, 2.8, D - .1)]; rail((p, -DK + .06, F), (XL - .02, -DK + .06, F), .78); box('white', XL - .02, -DK + .06, F, .1, .1, .9)
    sx = L.get('step', 2.52); n = max(2, round(F / .2)); [box('deck', sx, -DK - .16 - i * .27, F - F * (i + 1) / (n + 1) - .05, 1.5, .29, .06) for i in range(n)]; [beam('white', (sx + s * .78, -DK, F - .12), (sx + s * .78, -DK - .1 - n * .27, .0), .07, .22) for s in (-1, 1)]
    for x in (XL - .02 - .09, XR + .1): H.lantern(x, -.17, F + H1 * .74)
    return dict(Z1=Z1, Z2=Z2, ZT=ZT, xm=xm, hw=hw, sl=sl, x0=x0, x1=x1, T=T, DK=DK, sx=sx, steps=n)


def lights(H, p, q, n, dip):
    p, q = np.array(p, float), np.array(q, float); P = [p + (q - p) * t - np.array((0, 0, dip * 4 * t * (1 - t))) for t in np.linspace(0, 1, n)]; H.tube('black', P, .008, 4)
    for c in P[1:-1]: H.cyl('black', c, c - (0, 0, .04), .012, n=6); H.ball('bulb', c[0], c[1], c[2] - .07, .034, 1.25, 8)


def boardwalk(H, L, B, g):
    """Weathered planks from the steps to the lower right."""
    R = H.R; P = [(B['sx'], -B['DK'] - .3 - .27 * B['steps']), *((B['sx'] + x, y) for x, y in L.get('walk', ((.05, -3.0), (.9, -4.6), (2.6, -6.2), (4.8, -7.6))))]; P = np.array(P); t = np.linspace(0, 1, len(P)); c = np.array([[np.interp(k, t, P[:, a]) for a in (0, 1)] for k in np.linspace(0, 1, 200)])
    for _ in range(40): c[1:-1] = (c[:-2] + c[1:-1] * 2 + c[2:]) / 4
    s = np.r_[0, np.cumsum(np.hypot(*np.diff(c, axis=0).T))]
    for q in np.arange(.05, s[-1], .185):
        x, y = np.interp(q, s, c[:, 0]), np.interp(q, s, c[:, 1]); u = np.interp(q + .05, s, c[:, 0]) - x, np.interp(q + .05, s, c[:, 1]) - y; a = math.atan2(u[1], u[0]) - pi / 2
        H.box('grey', x, y, float(g(x, y)) + .03 + R.uniform(-.004, .006), 1.45 + R.uniform(-.05, .05), .17, .045, rz=a + R.uniform(-.018, .018), bev=.01)
        if int(q / .185) % 14 == 6: [H.cyl('pile', (x + cos(a) * e * .8, y + sin(a) * e * .8, float(g(x, y)) - .2), (x + cos(a) * e * .8, y + sin(a) * e * .8, float(g(x, y)) + .42), .05, .045, 10) for e in (-1, 1)]


def beach(L, g):
    """Sand and sea as fine height fields."""
    def field(name, X, Y, Z, mat):
        n, m = len(Y), len(X); v = np.stack([np.tile(X, n), np.repeat(Y, m), Z.ravel()], 1); i = np.arange((n - 1) * (m - 1)).reshape(n - 1, m - 1); i = (i + np.arange(n - 1)[:, None]).ravel(); f = np.stack([i, i + 1, i + m + 1, i + m], 1)
        me = bpy.data.meshes.new(name); me.from_pydata(v.tolist(), [], f.tolist()); me.polygons.foreach_set('use_smooth', [True] * len(me.polygons)); o = bpy.data.objects.new(name, me); bpy.context.scene.collection.objects.link(o); me.materials.append(mat); return o
    X, Y = np.r_[np.linspace(-26, -11, 40), np.linspace(-10.9, 11, 330), np.linspace(11.2, 26, 40)], np.r_[np.linspace(-14, 9, 330), np.linspace(9.2, 22, 60)]; xx, yy = np.meshgrid(X, Y); rng = np.random.default_rng(2); Z = g(xx, yy)
    dents = np.zeros_like(Z)     # sand that has been walked on
    for x, y, r in zip(rng.uniform(-9, 10, 900), rng.uniform(-9, 2, 900), rng.uniform(.07, .17, 900)):
        a, b = np.searchsorted(X, (x - .5, x + .5)); c, d = np.searchsorted(Y, (y - .5, y + .5)); q = np.hypot(xx[c:d, a:b] - x, yy[c:d, a:b] - y) / r; dents[c:d, a:b] += r * (-.16 * np.exp(-q * q * 1.6) + .07 * np.exp(-(q - 1.5) ** 2 * 5))
    field('sand', X, Y, Z + dents, sand())
    X, Y = np.r_[np.linspace(-60, -14, 90), np.linspace(-13.9, 3, 240), np.linspace(3.2, 60, 60)], np.r_[np.linspace(-20, 14, 300), np.linspace(14.2, 60, 90)]; xx, yy = np.meshgrid(X, Y)
    w = .035 * np.sin(xx * 1.7 + yy * .55 + .8 * np.sin(yy * .6)) + .022 * np.sin(xx * 2.9 - yy * 1.2 + 1.3) + .014 * np.sin(xx * 5.2 + yy * 2.7); field('sea', X, Y, -.42 + w, water())


def nodes(name):
    m = bpy.data.materials.new(name); m.use_nodes = True; t = m.node_tree; return m, t.nodes, t.links, t.nodes['Principled BSDF']
def sand():
    m, N, K, p = nodes('beachsand'); geo, sep = N.new('ShaderNodeNewGeometry'), N.new('ShaderNodeSeparateXYZ'); K.new(geo.outputs['Position'], sep.inputs[0]); r = N.new('ShaderNodeValToRGB'); mr = N.new('ShaderNodeMapRange'); mr.inputs[1].default_value, mr.inputs[2].default_value = -.5, .1; K.new(sep.outputs[2], mr.inputs[0]); K.new(mr.outputs[0], r.inputs[0])
    e = r.color_ramp.elements; e[0].position, e[0].color = .22, (.23, .15, .085, 1); e[1].position, e[1].color = .7, (.80, .59, .37, 1)   # wet near the water
    n1, n2, n3 = (N.new('ShaderNodeTexNoise') for _ in range(3)); n1.inputs['Scale'].default_value, n2.inputs['Scale'].default_value, n3.inputs['Scale'].default_value = .7, 90, 9; [setattr(n.inputs['Detail'], 'default_value', 6) for n in (n1, n2, n3)]; [K.new(geo.outputs['Position'], n.inputs['Vector']) for n in (n1, n2, n3)]
    a = N.new('ShaderNodeMix'); a.data_type = 'RGBA'; a.blend_type = 'MULTIPLY'; a.inputs[0].default_value = .5; q = N.new('ShaderNodeValToRGB'); q.color_ramp.elements[0].position, q.color_ramp.elements[0].color = .3, (.55, .5, .45, 1); q.color_ramp.elements[1].position = .7; K.new(n1.outputs[0], q.inputs[0]); K.new(r.outputs[0], a.inputs[6]); K.new(q.outputs[0], a.inputs[7])
    c = N.new('ShaderNodeMix'); c.data_type = 'RGBA'; c.blend_type = 'MULTIPLY'; c.inputs[0].default_value = .55; q2 = N.new('ShaderNodeValToRGB'); q2.color_ramp.elements[0].position, q2.color_ramp.elements[0].color = .36, (.35, .3, .26, 1); q2.color_ramp.elements[1].position = .6; K.new(n2.outputs[0], q2.inputs[0]); K.new(a.outputs[2], c.inputs[6]); K.new(q2.outputs[0], c.inputs[7]); K.new(c.outputs[2], p.inputs['Base Color'])
    ro = N.new('ShaderNodeMapRange'); ro.inputs[1].default_value, ro.inputs[2].default_value, ro.inputs[3].default_value, ro.inputs[4].default_value = .25, .5, .22, .95; K.new(mr.outputs[0], ro.inputs[0]); K.new(ro.outputs[0], p.inputs['Roughness'])
    b1, b2 = N.new('ShaderNodeBump'), N.new('ShaderNodeBump'); b1.inputs['Strength'].default_value, b1.inputs['Distance'].default_value, b2.inputs['Strength'].default_value, b2.inputs['Distance'].default_value = .35, .03, .3, .006; K.new(n3.outputs[0], b1.inputs['Height']); K.new(n2.outputs[0], b2.inputs['Height']); K.new(b1.outputs[0], b2.inputs['Normal']); K.new(b2.outputs[0], p.inputs['Normal']); return m
def water():
    m, N, K, p = nodes('beachwater'); p.inputs['Base Color'].default_value = (.012, .085, .11, 1); p.inputs['Roughness'].default_value = .07; p.inputs['IOR'].default_value = 1.33
    geo, mp, n, b = N.new('ShaderNodeNewGeometry'), N.new('ShaderNodeMapping'), N.new('ShaderNodeTexNoise'), N.new('ShaderNodeBump'); mp.inputs['Scale'].default_value = (2.4, .9, 1); n.inputs['Scale'].default_value = 1.6; n.inputs['Detail'].default_value = 7; b.inputs['Strength'].default_value = .5; b.inputs['Distance'].default_value = .12
    K.new(geo.outputs['Position'], mp.inputs[0]); K.new(mp.outputs[0], n.inputs['Vector']); K.new(n.outputs[0], b.inputs['Height']); K.new(b.outputs[0], p.inputs['Normal'])
    cd, mr, em, mx = N.new('ShaderNodeCameraData'), N.new('ShaderNodeMapRange'), N.new('ShaderNodeEmission'), N.new('ShaderNodeMixShader'); em.inputs[0].default_value = H.lin('#d49a8c'); em.inputs[1].default_value = .55; mr.interpolation_type = 'SMOOTHSTEP'; mr.inputs[1].default_value, mr.inputs[2].default_value, mr.inputs[4].default_value = 36, 92, .55   # haze towards the horizon
    K.new(cd.outputs['View Distance'], mr.inputs[0]); K.new(mr.outputs[0], mx.inputs[0]); K.new(p.outputs[0], mx.inputs[1]); K.new(em.outputs[0], mx.inputs[2]); K.new(mx.outputs[0], N['Material Output'].inputs[0]); return m


def marram(H, x, y, z, r, n, h, m=('dune', 'dune2')):
    """A tuft of long dune grass, leaning with the wind from the sea."""
    R = H.R; a = R.uniform(0, 2 * pi, n); q = r * np.sqrt(R.uniform(0, 1, n)); b = np.stack([x + np.cos(a) * q, y + np.sin(a) * q, np.full(n, z - .03)], 1); L = h * R.uniform(.55, 1.15, n); lean = np.stack([np.cos(a) * q / r * .5 + .28 + R.normal(0, .14, n), np.sin(a) * q / r * .5 + R.normal(0, .14, n)], 1); w = .0095; s = np.stack([-np.sin(a * 3), np.cos(a * 3), np.zeros(n)], 1) * w
    k = [0, .4, .75, 1]; rows = [np.concatenate([b[:, :2] + lean * (L * t ** 1.8)[:, None], (b[:, 2] + L * (t - .22 * t ** 3))[:, None]], 1) for t in k]; v = np.stack([rows[0] - s, rows[0] + s, rows[1] - s * .9, rows[1] + s * .9, rows[2] - s * .6, rows[2] + s * .6, rows[3]], 1)
    for j, mm in enumerate(m): q = v[j::len(m)]; H.put(mm, q.reshape(-1, 3), [f for i in range(len(q)) for f in ((7 * i, 7 * i + 1, 7 * i + 3, 7 * i + 2), (7 * i + 2, 7 * i + 3, 7 * i + 5, 7 * i + 4), (7 * i + 4, 7 * i + 5, 7 * i + 6))])


def colours(H):
    H.mat('siding', '#dfeaf0', .5, .04); H.mat('roof', '#1272a3', .34, .05, metal=.2, dirt=.12); H.mat('shut', '#1fb0cc', .45, .05); H.mat('pile', '#8d6f55', .85, .2, grain=.8, scale=12)
    H.mat('grey', '#a8927a', .8, .22, .01, grain=.14, scale=22); H.mat('leaf', '#4a6f35', .6, .3, .03, leaf=.35); H.mat('leaf2', '#728f45', .6, .3, .03, leaf=.35); H.mat('bulb', '#ffc56a', .5, .05, glow=5.); H.mat('door', '#3f7f9b', .5, .06)
    H.mat('dune', '#8f9a55', .75, .3, .03, leaf=.4); H.mat('dune2', '#c2a968', .75, .3, .03, leaf=.4)


def dressing(H, L, B, g):
    """Dune grass, palms and the things of a beach day, all kept out of the way of the rooms."""
    R = H.R; hz = lambda x, y: float(g(x, y)); at = H.at
    for _ in range(L.get('tufts', 260)):
        x, y = R.uniform(-9, 11), R.uniform(-7.5, 13); z = hz(x, y)
        if z < .28 or R.random() > .25 + z: continue
        marram(H, x, y, z, R.uniform(.12, .26), int(R.uniform(50, 110)), R.uniform(.45, .8))
    for x, y in ((-6.6, -.2), (-6.1, 1.0), (5.3, -.5), (5.0, .5), (5.7, .6), (-6.9, 2.2), (4.95, -1.2), (6.3, -1.4)): marram(H, x, y, hz(x, y), .24, 110, .62)
    # surfboards standing in the sand at the seaward end
    for x, y, c, d, l, a, k in L.get('boards', ((-6.35, -1.0, 'orange', 'foam', 2.15, -.12, .12), (-6.85, -.85, 'cyan', 'yellow', 1.95, .1, -.1))):
        with at(x, y, hz(x, y) - .18, rx=-.12, ry=a, rz=k):
            S = [(cos(q) * .25 * (1 - .28 * max(0, sin(q))), 0, l / 2 + sin(q) * l / 2) for q in np.linspace(0, 2 * pi, 41)[:-1]]; H.plate(c, S, (0, .055, 0), .02); I = [(p[0] * .2, -.012, l * .06 + p[2] * .88) for p in S]; H.plate(d, I, (0, .02, 0), 0)
            for f, h in ((.62, .1), (.76, .04)): wd = .25 * .95; H.plate(d, [(-wd, -.01, l * f), (wd, -.01, l * f), (wd * .96, -.01, l * f + h), (-wd * .96, -.01, l * f + h)], (0, .01, 0), 0)

    for x, y, h, lean, k in L.get('palms', ((-7.6, 4.6, 5.3, (-.9, .1), 1.05), (6.7, 3.4, 5.9, (.8, .2), 1.15), (7.9, 5.2, 4.7, (.9, 0), 1.))):
        with at(0, 0, hz(x, y) - .1): H.palm(x, y, h, lean, k)
    # a day at the beach: ball, castle, bucket, towel, a rowing boat drawn up on the sand
    x, y = L.get('ball', (-3.1, -2.3)); z = hz(x, y) + .17; H.ball('foam', x, y, z, .19, n=20); [H.ball(c, x + .012 * cos(q), y + .012 * sin(q), z + .012 * e, .19, n=20) for c, q, e in (('red', 3.6, .5), ('blue', 5.2, -.3), ('yellow', 2.2, 1))]
    x, y = L.get('castle', (-4.5, -2.5))
    with at(x, y, hz(x, y), k=.9):
        H.box('sand', 0, 0, -.05, .8, .7, .2, bev=.05); [(H.cyl('sand', (u * .28, w * .22, .1), (u * .28, w * .22, .42), .13, .1), [H.box('sand', u * .28 + cos(t) * .08, w * .22 + sin(t) * .08, .42, .05, .05, .06) for t in np.linspace(0, 5, 5)]) for u in (-1, 1) for w in (-1, 1)]; H.cyl('sand', (0, 0, .1), (0, 0, .58), .17, .13); H.cyl('wood', (0, 0, .55), (0, 0, .95), .01); H.plate('red', [(0, 0, .95), (.2, 0, .88), (0, 0, .8)], (0, .01, 0), 0); H.cyl('cyan', (.72, -.1, 0), (.72, -.1, .24), .1, .14)
    x, y = L.get('boat', (-7.75, 2.2))
    with at(x, y, hz(x, y) + .02, rz=1.15, ry=.05, rx=.12, k=1.35):
        hull = [[(u, s * w * k, h) for s, k, h in ((-1, 1, .34), (-1, .8, .1), (0, 0, .0), (1, .8, .1), (1, 1, .34))] for u, w in zip(np.linspace(-.95, 1.05, 15), np.interp(np.linspace(-.95, 1.05, 15), (-.95, -.5, 0, .5, .85, 1.05), (.28, .4, .44, .36, .18, .02)))]; v = [p for q in hull for p in q]; f = [(i * 5 + j, i * 5 + j + 1, i * 5 + j + 6, i * 5 + j + 5) for i in range(14) for j in range(4)] + [(0, 1, 2, 3, 4)]
        H.put('shut', v, f, 0, True); H.put('cream', [(p[0] * .95, p[1] * .9, p[2] + .02) for p in v], [q[::-1] for q in f], 0, True); [H.tube('cream', [(q[j][0], q[j][1], .35) for q in hull], .03, 6) for j in (0, 4)]; [H.box('wood', u, 0, .22, .18, .7, .035) for u in (-.5, .15)]
    # a fence of split wood holds the dune; a sail far out
    P = [(5.9, -1.9), (6.6, -1.2), (7.4, -.9), (8.3, -1.1), (9.3, -1.0), (10.4, -.6)] if L['id'] == 'wide' else []
    for (xa, ya), (xb, yb) in zip(P, P[1:]):
        n = int(math.hypot(xb - xa, yb - ya) / .11)
        for i in range(n): t = i / n; x, y = xa + (xb - xa) * t, ya + (yb - ya) * t; H.box('grey', x, y, hz(x, y) - .1, .055, .016, .72 + R.uniform(-.05, .05), rz=math.atan2(yb - ya, xb - xa), ry=R.normal(0, .05), bev=0)
        for h in (.16, .46): H.beam('iron', (xa, ya, hz(xa, ya) + h), (xb, yb, hz(xb, yb) + h), .012, .012, 0)
        H.cyl('pile', (xa, ya, hz(xa, ya) - .2), (xa, ya, hz(xa, ya) + .78), .04, .035, 9)
    for _ in range(46): x, y = R.uniform(-8, 8), R.uniform(-12, -1.4); H.ball(('foam', 'stone', 'cream')[int(R.integers(3))], x, y, hz(x, y) + .01, R.uniform(.012, .032), .5, 7)
    x, y = L.get('sail', (-12.8, 38)); M = at(x, y, 0, k=.62); M.__enter__(); x = y = 0; H.plate('foam', [(x, y, .5), (x + 1.5, y, .55), (x + .05, y, 3.6)], (0, .03, 0), 0); H.plate('foam', [(x - .12, y, .55), (x - .9, y, .5), (x - .05, y, 3.0)], (0, .03, 0), 0); H.box('white', x + .2, y, -.4, 2.6, .7, .7, bev=.15); H.cyl('wood', (x, y, 0), (x, y, 3.8), .04, .03); M.__exit__()


def evening():
    """The kit's sky, with its whole range from peach to blue in the strip that the long lens shows above the sea."""
    K.sky(low='#ffa365', mid='#eeb094', high='#6886ad'); K.sun(3.5, color=(1, .64, .35)); T = bpy.context.scene.world.node_tree; N, Q = T.nodes, T.links; ramp = next(n for n in N if n.type == 'VALTORGB'); old = ramp.inputs[0].links[0].from_node; low, mix, lp = N.new('ShaderNodeMapRange'), N.new('ShaderNodeMix'), N.new('ShaderNodeLightPath')
    low.inputs[1].default_value, low.inputs[2].default_value = -.135, .10; Q.new(old.inputs[0].links[0].from_socket, low.inputs[0]); Q.new(lp.outputs['Is Camera Ray'], mix.inputs[0]); Q.new(old.outputs[0], mix.inputs[2]); Q.new(low.outputs[0], mix.inputs[3]); Q.new(mix.outputs[0], ramp.inputs[0])
    e = ramp.color_ramp.elements; e[0].color = H.lin('#f7b98a'); st = N.new('ShaderNodeMix'); st.inputs[2].default_value, st.inputs[3].default_value = .40, .72; Q.new(lp.outputs['Is Camera Ray'], st.inputs[0]); Q.new(st.outputs[0], N['Background'].inputs[1])
    next(n for n in N if n.type == 'MAP_RANGE' and abs(n.inputs[1].default_value - .48) < .01).inputs[4].default_value = .38


def rooms(L, B):
    """The four finished rooms, in the order of the races."""
    def parts(race, read=K._read):
        q = {k: v for k, v in read(race).items() if k[0] != 'far' and k[1] != 'sky'}   # the neighbours and painted skies of the game stay out; there is a real sea here
        if race == 'games':   # the football table moves aside, so that the machines can be seen
            for k, T in q.items():
                b, _ = K.islands(T[..., :3].reshape(-1, 3), np.arange(len(T) * 3).reshape(-1, 3)); m = (k[0] == 'arcade') & (b[:, 0] > -72) & (b[:, 1] < 24) & (b[:, 4] > 8) & (b[:, 5] < 72) & (b[:, 3] < 60); T[m, :, 0] -= 66
        if race == 'final': q[('track', 'track')][..., 10:13] *= (.68, .45, .07)   # keeps the orange of the road under the lamps
        return q
    keep, K._read = K._read, parts
    XL, XM, XR, F = (L[k] for k in ('XL', 'XM', 'XR', 'F')); t = B['T']; W = t / 2 + .012
    K.room(K.cell('pool', XM + W, XR - t - .012, F, B['Z1']), 'pool', look='+z', pan=.55, cut=12, clear=14, fill=.45, lamp=.8, bake=.42, drop=[[-130, 130, -81, -20, -190, -95]])
    c = K.cell('balcony', XL + .15, XM - .09, B['Z2'] + .03, B['ZT'] - .06); w = c['x0'], c['x1'], c['z1']; c['x0'], c['x1'], c['z1'] = XL - .02, XM - .03, B['ZT'] - .02; K.room(c, 'balcony', look='+z', clear=0, fill=0); k = (c['x1'] - c['x0']) / 376; c['x0'], c['x1'], c['z1'] = w
    x = XM - .03 - 151 * k; up = 36 * (B['ZT'] - .05 - B['Z2']) / 148; H.clap('siding', (x, -.0, 0), (1, 0, 0), (0, -1, 0), lambda z: (0, XM - x), B['Z2'] + .03, B['Z2'] + up, .11, .03); H.box('white', (x + XM) / 2, -.03, B['Z2'] + up, XM - x, .12, .05)
    n = 3; q = (XM - .12 - x) / n     # cupboard doors of upright boards
    for i in range(n):
        u = x + .03 + (i + .5) * q; w = q - .16; H.box('white', u, -.035, B['Z2'] + .04, w + .09, .04, up - .07, bev=.006)
        for j in range(6): H.box('door', u - w / 2 + (j + .5) * w / 6, -.06, B['Z2'] + .07, w / 6 - .008, .03, up - .13, bev=.005)
        for e in (-1, 1): H.ball('brass', u + e * .035, -.09, B['Z2'] + up * .55, .016, n=8)
    dusk(c)
    K.room(K.cell('games', XM + W, XR - t - .012, B['Z2'] + .03, B['ZT'] - .07), 'games', look='-z', pan=-.72, cut=20, clear=10, fill=.8, drop=[[-72, 20, -1, 75, -45, 16], [-151, -98, -1, 100, 30, 96], [8, 46, -1, 80, 68, 100], [9, 64, -1, 46, -30, 62]])
    K.room(K.cell('final', XL + t + .012, XM - W, F, B['Z1']), 'final', look='+z', pan=-1, cut=90, fill=.34, lamp=.6, bake=.38, drop=[[-200, 200, -1, 60, -135, -72]])
    K._read = keep


def dusk(c):
    """The open deck has no lamps to put out, so in the dark picture a pane of evening shade stands in front of it."""
    m = bpy.data.materials.new('dusk'); m.use_nodes = True; N, Q = m.node_tree.nodes, m.node_tree.links; t = N.new('ShaderNodeBsdfTransparent'); t.inputs[0].default_value = (.16, .19, .27, 1); Q.new(t.outputs[0], N['Material Output'].inputs[0])
    me = bpy.data.meshes.new('dusk'); me.from_pydata([(c['x0'], .04, c['z0']), (c['x1'], .04, c['z0']), (c['x1'], .04, c['z1']), (c['x0'], .04, c['z1'])], [], [(0, 1, 2, 3)]); me.materials.append(m); o = bpy.data.objects.new('dusk', me); bpy.context.scene.collection.objects.link(o); o.visible_shadow = o.visible_diffuse = o.visible_glossy = False
    class Shade: hide_render = property(lambda s: not o.hide_render, lambda s, v: setattr(o, 'hide_render', not v))
    K.LAMPS.append(Shade())


def place(L, px, spp, final):
    K.start(); colours(H); evening(); g = ground(L); B = shell(H, L); boardwalk(H, L, B, g); dressing(H, L, B, g); rooms(L, B); beach(L, g)
    K.camera(L['id'], **L['cam']); K.shoot('beach', L['id'], px=px, spp=spp, exposure=.42, look='AgX - Medium High Contrast', final=final, off='nooff' not in sys.argv, web=final or 'web' in sys.argv)


if __name__ == '__main__':
    a = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []; n = [int(q) for q in a if q.isdigit()]
    for L in (WIDE, TALL):
        if a[:1] in ([], ['both'], [L['id']]): place(L, n[0] if n else 640, n[1] if n[1:] else 24, 'final' in a)
