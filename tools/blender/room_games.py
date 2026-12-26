"""The games room of the beach house, in the evening: arcade cabinets, table football, pinball, jukebox and a hoop, modelled around the colliders in src/races/games.ts."""
import math, os, sys, numpy as np
import bpy
from geo import *
from room_living import book, leaf, pillow, COVERS, LABELS
from room_dining import quad, frame, run, flip

PI = math.pi
X, Z, CEIL, WAIN = 150, 95, 104, 30
PANO = (10, 46, 14)
VIEWS = [((128, 62, 72), (-60, 28, -30), 72), ((-128, 58, -30), (60, 28, 30), 72), ((70, 34, -40), (-60, 34, -46), 60), ((70, 30, 62), (-30, 34, 36), 60), ((-60, 50, 60), (90, 46, -60), 66), ((40, 60, -30), (130, 36, 60), 62), ((-60, 44, 66), (-150, 36, 40), 62)]
SUN = {'color': [1, .60, .32], 'strength': 15.0}
SKY = {'color': [.86, .72, .86], 'radiance': 4.2}
AMBIENT = .06
WALL, WARM, WHITE, DARK, GOLD = '#5b7282', '#cfa06c', '#efe8da', '#1b1b21', '#c79c52'
CABS = [(-70, -76, 1, '#ffd23a'), (-28, -76, 1, '#ff9a3a'), (14, -76, 1, '#ffd36a'), (-46, -16, -1, '#e2472f'), (-8, -16, -1, '#4fd0c0')]
RIM = (75.5, 56, -77, 13.2)
TITLES = [f'art_neon_title{i}' for i in range(1, 6)]
ART = {'art_carpet': '#46526a', 'art_cabsides': '#7a4a6a', 'art_neon_tubes': '#ff8a5a', 'art_gamebox': '#6a5a50', 'art_dart': '#6a5a48', 'art_pitch': '#338448', 'art_pinfield': '#a0405a', 'art_tv_pinback': '#8a3a68', 'art_tv_juke': '#f0d9a8', 'art_popsign': '#b8392c',
       'art_tv_score': '#2a2020', 'art_backboard': '#e8e2d8', 'art_print1': '#b0505a', 'art_print2': '#e0c0a0', **dict(zip(TITLES, ['#3040a0', '#20a0b8', '#e06030', '#eab030', '#7048c0'])), **{f'art_tv_game{i}': c for i, c in enumerate(['#101638', '#1878a0', '#a05060', '#80c0f0', '#201c40'], 1)}}
PINK, AMBER, TEAL, BLUE, ORANGE, VIOLET, GREEN, MILK = range(8)   # order of NEON in games.ts
GLOW = ['#ff3d7f', '#ffb02e', '#35e0d0', '#5a8dff', '#ff6a2a', '#9b6bff', '#6cf07a', '#fff0d8']


def lamps(L):
    out = [dict(type='point', pos=(x, 68, 40), size=3.2, dir=(0, -1, 0), color='#ffc27c', radiance=62) for x in (-46, -2)]
    out += [dict(type='area', pos=(x, 46, z + f * 9), size=(21, 16), dir=(0, .1, f), color=c, radiance=1.5) for (x, z, f, _), c in zip(CABS, ('#7a90ff', '#6fd8f0', '#ff9a70', '#a8dcff', '#9a8cff'))]
    out += [dict(type='area', pos=(x, 65, z + f * 17), size=(26, 8), dir=(0, -.3, f), color=c, radiance=2.6) for (x, z, f, _), c in zip(CABS, ('#5a78ff', '#4fe0f0', '#ff7a40', '#ffc850', '#a070ff'))]
    out += [dict(type='area', pos=(-45, 84, -91), size=(62, 15), dir=(0, -.15, 1), color='#ff5a8a', radiance=1.5), dict(type='area', pos=(22, 84, -91), size=(16, 15), dir=(0, -.15, 1), color='#46e0d4', radiance=1.7), dict(type='area', pos=(-146, 84, 28), size=(24, 16), dir=(1, -.1, 0), color='#8f7aff', radiance=1.9)]
    out += [dict(type='area', pos=(-121, 36, 60), size=(38, 50), dir=(1, 0, 0), color='#ff9a4a', radiance=1.7), dict(type='area', pos=(118, 58, 80), size=(30, 30), dir=(0, -.35, -1), color='#ff7a90', radiance=1.8), dict(type='point', pos=(26, 49, 84), size=1.6, dir=(0, -1, 0), color='#ffd08a', radiance=70)]
    return out + [dict(type='area', pos=(10, 95.5, 0), size=(250, 150), dir=(0, -1, 0), color='#ffe2c2', radiance=1.5)]   # string lights and the hall lamp, taken together


# ---------------------------------------------------------------- helpers
def adder(page, wt=1.0, **t): return lambda m, g, c='#ffffff', w=1.0: add(page, m, g.at(**t) if t else g, c, w * wt)
def neon(page, pts, colour, r=.55, closed=False, **t):
    """Bent glass tube that glows in one of the palette's colours."""
    g = tube(pts, r, 6, closed).at(**t); g.uv = np.tile([(colour + .5) / 8, .5], (len(g.uv), 1)); add(page, 'art_neon_tubes', g, '#ffffff', .15)
def lit(g, colour): g.mapped(); g.uv = np.tile([(colour + .5) / 8, .5], (len(g.uv), 1)); return g
def side_face(poly, x, s, fn):
    """Flat polygon in (z, y) at x, seen from the side s. fn maps (z, y) to uv."""
    p = poly; ar = sum(p[i][0] * p[(i + 1) % len(p)][1] - p[(i + 1) % len(p)][0] * p[i][1] for i in range(len(p))); p = p if (ar < 0) == (s > 0) else p[::-1]
    return Geo([(x, y, z) for z, y in p], [tuple(range(len(p)))], np.array([fn(z, y) for z, y in p], float))
def arc(r, a0, a1, n, cx=0, cy=0): return [(cx + math.cos(a) * r, cy + math.sin(a) * r, 0) for a in np.linspace(a0, a1, n)]
def ring3(r, y, n=24): return [(math.cos(a) * r, y, math.sin(a) * r) for a in np.linspace(0, 2 * PI, n + 1)[:-1]]
def basketball(page, x, y, z, r=6.2, a=0.):
    P = adder(page, .5, x=x, y=y + r, z=z, ry=a, rz=.5, rx=a); P('peel', ball(r, 22, 14).at(0, -r, 0), '#c8622c')
    for g in (ring3(r, 0), arc(r, 0, 2 * PI, 25)[:-1]): P('rubber', tube(g, .13, 4, True), '#241a16')
    for s in (-1, 1): P('rubber', tube([(q[0], q[1], s * r * .573) for q in arc(r * .82, 0, 2 * PI, 21)[:-1]], .13, 4, True), '#241a16')


def screens(ART=ART, sky='sky_games'):
    """Lets screens and neon shine in the renders as they do in the game. Previews also borrow the printed art when ART_PNG names a folder of pictures of it."""
    folder = os.environ.get('ART_PNG', '') if 'preview' in sys.argv else ''; pic = lambda n: os.path.join(folder, n + '.png') if folder and os.path.exists(os.path.join(folder, n + '.png')) else None
    def image(t, f): i = t.nodes.new('ShaderNodeTexImage'); i.image = bpy.data.images.load(f); return i.outputs['Color']
    for n in ART:
        m = bpy.data.materials[n]; t = m.node_tree; b = t.nodes.get('Principled BSDF'); k = 4 if n.startswith('art_neon') else 2.2 if n.startswith('art_tv') else 0; f = pic(n[4:]); src = image(t, f) if f else None
        if src: t.links.new(src, b.inputs['Base Color'])
        if k:
            b.inputs['Emission Strength'].default_value = k; m.cycles.emission_sampling = 'NONE'
            if src: t.links.new(src, b.inputs['Emission Color'])
            else: b.inputs['Emission Color'].default_value = (*lin(ART[n]), 1)
    if pic(sky): t = bpy.data.materials['sky'].node_tree; t.links.new(image(t, pic(sky)), t.nodes['Principled BSDF'].inputs['Emission Color'])


# ---------------------------------------------------------------- shell
SIDES = {'n': (0, -Z, 0), 's': (0, Z, PI), 'w': (-X, 0, PI / 2), 'e': (X, 0, -PI / 2)}   # along the wall u runs: n +x, s -x, w -z, e +z
def on(side, g, u=0, y=0, out=0, **k): x, z, r = SIDES[side]; return g.at(u, y, out, **k).at(x, 0, z, ry=r)
def R(m, g, t='#ffffff', w=1.0): add('room', m, g, t, w)


def shell(L):
    w = L['windows'][0]; y0, y1, z0, z1 = (w[k] for k in ('y0', 'y1', 'z0', 'z1')); W, H, D = z1 - z0, y1 - y0, 9
    for i in range(6):
        for j in range(4): R('art_carpet', sheet(50, 47.5).at(-X + 50 * i + 25, 0, -Z + 47.5 * (j + 1), rx=-PI / 2), '#ffffff', 1.3)
    R('plaster', quad(2 * X, 2 * Z).at(0, CEIL, -Z, rx=PI / 2), '#efe6d8', .5)
    for x in (-125, -75, -25, 25, 75, 125): R('walnut', box(8, 8, 2 * Z, .5, 1).at(x, CEIL - 7.6, 0), '#ffffff', .6)
    def boards(w_, h): g = quad(w_, h); g.uv = g.uv[:, ::-1]; return g
    for sd, ln, c in (('n', 2 * X, WALL), ('s', 2 * X, WARM), ('w', 2 * Z, WALL)):
        R('plaster', on(sd, quad(ln, CEIL - WAIN), 0, WAIN), c); R('oak', on(sd, boards(ln, WAIN)), '#d9b996')
    def e(a, b, c, d, wood=False): R('oak' if wood else 'plaster', on('e', (boards if wood else quad)(d - c, b - a), (c + d) / 2, a), '#d9b996' if wood else WALL)
    e(0, y0, -Z, Z, True); e(y0, WAIN, -Z, z0, True); e(y0, WAIN, z1, Z, True); e(WAIN, y1, -Z, z0); e(WAIN, y1, z1, Z); e(y1, CEIL, -Z, Z)
    rail, skirt = [(0, -2.6), (.8, -2.4), (1, -.6), (2.2, -.2), (2.2, .8), (0, 1)], [(1.4, 0), (1.4, 5.4), (.9, 6.4), (0, 6.6)]
    for sd, ln in (('n', 2 * X), ('s', 2 * X), ('w', 2 * Z), ('e', 2 * Z)):   # panelling, broken by the door and the window
        whole = [(-ln / 2, ln / 2)]; door = [(-Z, 7), (49, Z)]; n = int(ln // 14)
        for a, b in door if sd == 'w' else [(-Z, z0 - 6), (z1 + 6, Z)] if sd == 'e' else whole: R('oak', on(sd, run(b - a, rail), (a + b) / 2, WAIN), '#c9a37c')
        for a, b in door if sd == 'w' else whole: R('oak', on(sd, run(b - a, skirt), (a + b) / 2), '#c9a37c')
        for i in range(1, n):
            u = (i / n - .5) * ln
            if not (sd == 'e' and z0 - 6 < u < z1 + 6 or sd == 'w' and 7 < u < 49): R('oak', on(sd, box(.7, WAIN - 9, .5, 0).at(0, 6.6, .1), u), '#a98560', .3)
    # Window: deep reveal, frame, glazing bars, blind pulled up a little unevenly
    zc = (z0 + z1) / 2; E = lambda m, g, t=WHITE, k=1.0: R(m, on('e', g, zc), t, k)
    E('satin', frame(W, H, [(0, 0), (0, -D)]).at(0, (y0 + y1) / 2)); E('satin', frame(W + 12, H + 12, [(0, 0), (0, 1.2), (.6, 1.8), (4.6, 1.8), (5.2, 1), (6, .8), (6, 0)]).at(0, (y0 + y1) / 2)); E('satin', frame(W, H, [(0, 0), (0, 2.6), (3, 2.6), (3.6, 1.8), (3.6, 0)]).at(0, (y0 + y1) / 2, -D + 1))
    for u in (-W / 6, W / 6): E('satin', box(2.6, H - 6, 2.4, .4, 1).at(u, y0 + 3, -D + 2))
    E('satin', box(W - 6, 1.5, 1.8, .3, 1).at(0, y0 + H * .62, -D + 2)); E('satin', box(W + 16, 2, 13, .6, 1).at(0, y0 - 2, -1))
    E('linen', sheet(W - 3, 13, 1, 3, lambda x, y, z: (x, y, .5 * math.sin(y))).at(0, y1 - 13, -D + 5.4, rz=.006), '#f2dfba', .5); E('oak', cyl(.6, .6, W - 3, 8).at(-(W - 3) / 2, y1 - 13, -D + 5.6, rz=-PI / 2), '#d9b98c', .4)
    R('sky', on('e', sheet(640, 400), 20, -181, -120), '#ffffff', .02)
    # Door in the west wall, light switch, sockets
    d = lambda m, g, t=WHITE, k=1.0: R(m, on('w', g, 28), t, k); d('satin', box(33, 78, 1.6, .2, 1).at(0, 0, .3), '#e8dfcd'); d('satin', frame(42, 84, [(0, 0), (0, 1.8), (.6, 2.4), (3.8, 2.4), (4.5, 1.6), (4.5, 0)]).at(0, 41, 0))
    for y, h in ((22, 30), (57, 28)): d('satin', frame(25, h, [(0, 0), (.3, .7), (1.2, .8), (2, .1)]).at(0, y, 1.15), '#ddd3c0')
    d('metal', ball(1.7, 12, 8).at(-13, 36, 3), GOLD, .4); d('metal', cyl(1.5, 1.5, .5, 14).at(-13, 37.7, 1, rx=PI / 2), GOLD, .4)
    for sd, u, y in (('w', 4, 42), ('n', 33, 12), ('s', -96, 12)): R('gloss', on(sd, box(4.2, 4.2, .5, .2, 1), u, y), '#f4efe4', .4); R('gloss', on(sd, box(1.4, 2, .4, .15, 1), u, y + 1.1, .4), '#ffffff', .3)
    # String of bulbs looped between the beams
    p = [(-125 + 250 * k / 60, 95.2 - 2.4 * abs(math.sin(k * PI / 12)), -4 + 14 * math.sin(k * .2)) for k in range(61)]; R('rubber', tube(p, .16, 4), '#22201e', .2)
    for k in range(3, 60, 6): R('rubber', cyl(.42, .42, .8, 8).at(p[k][0], p[k][1] - .9, p[k][2]), '#22201e', .2); R('glow', ball(.95, 10, 7, 1.15).at(p[k][0], p[k][1] - 2.9, p[k][2]), '#ffffff', .1)
    for x in (-46, -2):   # pendants over the table football
        R('rubber', tube([(x, 75, 40), (x, CEIL, 40)], .22, 5), '#201f1f', .2); R('gloss', lathe([(8.5, 66), (8.5, 66.5), (7.7, 69), (6, 71.4), (3.4, 73), (1.6, 73.6), (1.5, 75.4), (0, 75.6)], 32).at(x, 0, 40), '#c14a2e'); R('gloss', flip(lathe([(8.5, 66), (7.5, 69), (5.8, 71.1), (3, 72.6), (0, 73)], 32)).at(x, 0, 40), '#fff2da', .6); R('glow', ball(2.1, 14, 10).at(x, 67, 40), '#ffffff', .1)
    R('rubber', tube([(44, 92, 24), (44, CEIL, 24)], .3, 5), '#c9c9cf', .2); R('metal', cyl(1.4, 1.2, 3, 12).at(44, 91.6, 24), '#c9c9cf', .3)


def walls():
    def pic(sd, name, u, y, w, h, c, tilt=0.):
        P = lambda m, g, t='#ffffff': R(m, on(sd, g, u, y, 0, rz=tilt), t); P('satin' if c else 'walnut', frame(w + 5, h + 5, [(0, 0), (0, 1.6), (.3, 1.9), (1.4, 1.9), (1.7, 1.2), (1.7, .5)]), c or '#ffffff')
        P('matte', quad(w + 2.6, h + 2.6).at(0, -(h + 2.6) / 2, .45), '#f5efe2'); P(name, sheet(w, h).at(0, -h / 2, .6))
    pic('s', 'art_print1', -78, 63, 27, 37, None, .006); pic('s', 'art_print2', 100, 62, 24, 33, '#26262b', -.01); pic('s', 'art_poster1', 124, 58, 18, 27, '#d9b98c', .008); pic('w', 'art_poster3', -6, 60, 22, 33, '#26262b', .006); pic('n', 'art_poster2', 128, 72, 21, 31, '#26262b', -.006)
    # Dartboard in an open cupboard, with its darts
    S = lambda m, g, t='#ffffff', w=.9: R(m, on('s', g, 36, 58), t, w); S('walnut', box(25, 27, 1.2, .3, 1).at(0, -13.5, .6)); S('matte', cyl(12.4, 12.4, .5, 44).at(0, 0, 1.2, rx=PI / 2), '#20201f'); S('rubber', lathe([(10.6, 0), (10.6, 1.5), (9.9, 1.8)], 44).at(0, 0, 1.4, rx=PI / 2), '#17151a')
    g = lathe([(10.4, 1.4), (0, 1.4)], 44).at(0, 0, 1.4, rx=PI / 2); g.uv = np.array([(g.v[i][0] / 20.8 + .5, g.v[i][1] / 20.8 + .5) for f in g.f for i in f]); S('art_dart', g, '#ffffff', 1.3)
    for s in (-1, 1): S('walnut', box(12.4, 27, 1.1, .3, 1).at(s * 18.4, -13.5, 1.2, ry=-s * .28)); S('matte', box(10.4, 24, .2, 0).at(s * 18.4, -12, 1.9, ry=-s * .28), '#23282a')
    for a, b, c in ((1.2, 2.1, '#d23a2c'), (-2.4, 4.6, '#2e6fa5'), (3.8, -5.6, '#d23a2c')):
        S('metal', cyl(.14, .24, 3.4, 6, 0).at(a, b, 2.7, rx=PI / 2), '#c9c9cf', .2)
        for k in (0, 1): S('satin', box(1.5, .06, 1.8, 0).at(0, 0, .9, rz=k * PI / 2 + .4).at(a, b, 5.6), c, .2)
    for k in range(9): S('matte', box(.35, 2.4, .05, 0).at(-21.5 + k * 1.1 + (k // 5) * .8, 6, 3.0, ry=.28, rz=-.9 if k % 5 == 4 else .04), '#e8e4d6', .2)
    # Neon: PLAY with a star, and a ringed planet over the jukebox corner
    N = lambda pts, c, r=.6, cl=False: neon('room', [(p[0], p[1], 2.6) for p in pts], c, r, cl, z=-Z)
    q = lambda x, *p: [(x + a, 77 + b) for a, b in p]
    N(q(-76, (0, 0), (0, 15), (7, 15), (9.6, 13.4), (10.2, 11), (9.6, 8.6), (7, 7), (0, 7)), PINK); N(q(-59, (0, 15), (0, 0), (9.6, 0)), PINK); N(q(-43, (0, 0), (5.6, 15), (11.2, 0)), PINK); N(q(-40.6, (0, 5), (6.4, 5)), PINK); N(q(-27, (0, 15), (5.6, 7.4), (11.2, 15)), PINK); N(q(-21.4, (0, 7), (0, 0)), PINK); N([(-77, 73.6), (-14, 73.6)], AMBER, .45)
    st = lambda r0, r1, c, r: N([(22 + math.sin(i * PI / 5) * (r1 if i % 2 else r0), 84 + math.cos(i * PI / 5) * (r1 if i % 2 else r0)) for i in range(10)], c, r, True); st(9, 4, TEAL, .6); st(5.6, 2.5, MILK, .4)
    for a, y in ((-72, 84), (-35, 84), (-14, 73.6), (22, 90)): R('satin', on('n', box(.8, .8, 2.6, .1, 1), a, y), '#30333a', .2)
    neon('room', [(a, b, 2.6) for a, b, _ in arc(6.4, 0, 2 * PI, 25, 0, 84)[:-1]], ORANGE, .6, True, x=-X, z=28, ry=PI / 2)
    neon('room', [(math.cos(a) * 11.6 * math.cos(.35) - math.sin(a) * 3 * math.sin(.35), math.cos(a) * 11.6 * math.sin(.35) + math.sin(a) * 3 * math.cos(.35) + 84, 2.9 - math.sin(a) * .6) for a in np.linspace(PI * .78, PI * 2.22, 24)], VIOLET, .55, x=-X, z=28, ry=PI / 2)
    # Backboard, bracket, ring and what is left of the net
    x, y, z, r = RIM; P = adder('arcade'); P('satin', box(46, 34, 2.4, .6).at(x, 50, -92.7), '#d8d2c6'); P('art_backboard', sheet(45, 33).at(x, 50.5, -91.4), '#ffffff', 1.2); P('satin', box(8, 5, 5, .5).at(x, 53, -91), '#b9402c')
    P('satin', tube([(x + a, y, z + b) for a, _, b in ring3(r, 0, 40)], .75, 8, True), '#d2541f')
    for k in range(12):
        a = k * PI / 6; P('metal', cyl(.3, .3, .7, 6, 0).at(x + math.cos(a) * (r - .1), y - 1.1, z + math.sin(a) * (r - .1)), '#c9c9cf', .1)
        for s in (-1, 1): P('matte', tube([(x + math.cos(a + s * j * .14) * (r - .3 - j * .75), y - .6 - j * 2.1, z + math.sin(a + s * j * .14) * (r - .3 - j * .75)) for j in range(4 if (k * s) % 5 else 2)], .17, 4), '#e9e2d0', .3)
    P('satin', box(24, 12, 1.6, .4, 1).at(124, 40, -94), DARK); P('art_tv_score', sheet(22.4, 10.8).at(124, 40.6, -93.1))


# ---------------------------------------------------------------- arcade
CAB = [(-16.3, 0), (13, 0), (13, 4), (14.6, 6), (14.6, 25), (16.3, 28), (16.3, 31.4), (9.6, 35.2), (6.6, 37), (2.6, 56), (8, 59), (13.6, 61), (14.6, 69.8), (-16.3, 69.8)]
def cabinet(i, x, z, f, trim):
    A = adder('arcade', x=x, z=z, ry=0 if f > 0 else PI); own = ['#22307f', '#0f7f94', '#b8362a', '#d98f18', '#4a2c90'][i]
    for s in (-1, 1):
        A('satin', slab([(-a, b) for a, b in CAB], 1.4, .2).at(s * 14.25, 0, 0, ry=PI / 2), DARK); A('art_cabsides', side_face(CAB, s * 15.0, s, lambda a, b: ((i + .02 + .96 * (.5 - s * a / 33)) / 5, b / 70)), '#ffffff', 1.4)
        A('gloss', tube([(s * 14.4, b, a + .1) for a, b in CAB[1:13]], .5, 6), trim, .5)
    A('satin', box(27.2, 21, 1, .1, 1).at(0, 3.4, 13.6), '#24242b'); A('satin', box(27.2, 5.6, 2.4, .5, 1).at(0, 25.4, 15), own); A('satin', box(27.2, 3, 12, .1, 1).at(0, .2, 6), '#101013', .3)
    A('metal', box(12, 11, .8, .3, 1).at(0, 8, 14.1), '#8d8f96', .6)
    for s in (-1, 1): A('satin', box(3.4, 4.4, .6, .3, 1).at(s * 2.8, 12.6, 14.5), '#17171b', .4); A('art_neon_tubes', lit(box(1.6, 1.6, .3, 0).at(s * 2.8, 14.4, 14.8), ORANGE), '#ffffff', .2); A('metal', box(.4, 1.6, .2, 0).at(s * 2.8, 12.9, 14.9), '#d8d8dc', .1)
    c = lambda m, g, t='#ffffff', w=.7: A(m, g.at(0, 30.7, 11.6, rx=.42), t, w); c('satin', box(27.2, 1.6, 9.6, .2, 1).at(0, -.8, 0), own); c('gloss', box(25.4, .16, 8.2, 0).at(0, .8, .1), '#1a1a20')
    for s, k in ((-1, '#e2372f'), (1, '#2f7fd0')):
        c('rubber', cyl(1.5, 1.2, .5, 16).at(s * 9.6, .9, .6), '#111114', .3); c('metal', cyl(.36, .36, 3.4, 8, 0).at(s * 9.6, 1.3, .6, rz=-s * .1), '#c9c9cf', .3); c('gloss', ball(1.15, 14, 10).at(s * 9.6 + s * .35, 4.1, .6), k, .4)
        for n in range(3): c('gloss', lathe([(.95, 0), (.95, .35), (.7, .5), (.68, .8), (0, .9)], 14).at(s * (5.8 - n * 2.1), .9, .8 - n * .5), ['#ffd23a', '#e2372f', '#f4efe4'][n], .3)
        c('gloss', lathe([(.6, 0), (.6, .4), (0, .5)], 10).at(s * 1.6, .9, -2.8), '#f4efe4', .2)
    v = lambda m, g, t='#ffffff', w=1.0: A(m, g.at(0, 37, 6.6, rx=-.2075), t, w); v('satin', quad(27.2, 19.4), '#0c0c0f', .5); v('satin', frame(27.2, 19.4, [(0, .2), (0, 1.1), (1.4, 1.1), (3, .25)]).at(0, 9.7, 0), '#17171c'); v(f'art_tv_game{i + 1}', sheet(21.4, 13.6).at(0, 2.9, .3))
    A('satin', quad(27.2, 12.1).at(0, 56, 2.6, rx=PI / 2 - .46), '#141418', .4); A(TITLES[i], sheet(27, 8.4).at(0, 61.1, 13.75, rx=.113))
    for y, zz in ((60.6, 13.7), (69.3, 14.7)): A('metal', box(27.6, .7, .7, .15, 1).at(0, y, zz), '#c9c9cf', .3)
    A('satin', box(27.2, .8, 30.6, .1, 1).at(0, 69, -.9), '#1e1e24')
    for k in range(5): A('rubber', box(14, .1, .7, 0).at(0, 69.82, -11 + k * 1.6), '#08080a', .2)


def football():
    """Table football. The planes pass right underneath, so the underside is made with care too."""
    A = adder('arcade', x=-24, z=40)
    for s in (-1, 1):
        A('walnut', box(74, 19, 2.4, .5, 2).at(0, 27, s * 18.8)); A('walnut', box(2.4, 19, 35.4, .5, 2).at(s * 35.8, 27, 0)); A('satin', box(70, 1.2, .3, 0).at(0, 43.4, s * 20.02), '#e9dcc0', .5); A('satin', box(70, 1.2, .3, 0).at(0, 38.6, s * 20.02), '#c14a2e', .5)
        A('satin', quad(69, 9).at(0, 36.4, s * 17.55, ry=0 if s < 0 else PI), '#235c3a', .8); A('satin', quad(35, 9).at(s * 34.55, 36.4, 0, ry=-s * PI / 2), '#235c3a', .8); A('matte', box(.4, 6, 11, .1, 1).at(s * 34.4, 36.5, 0), '#0f1110', .5); A('satin', tube([(s * 34.2, 36.5, -5.7), (s * 34.2, 42.7, -5.7), (s * 34.2, 42.7, 5.7), (s * 34.2, 36.5, 5.7)], .3, 5), '#f0ebdc', .3)
        for t in (-1, 1): A('walnut', box(5, 27, 5, .6, 2).at(s * 33, 0, t * 16.5)); A('metal', box(5.4, 2, 5.4, .3, 1).at(s * 33, 0, t * 16.5), '#a9a9ae', .4); A('metal', box(4.4, 3.2, 4.4, .6, 1).at(s * 35.2, 43.2, t * 18.2), '#b9b9be', .4)
        A('metal', tube([(s * 33, 8, -15), (s * 33, 8, 15)], .6, 8), '#a9a9ae', .5); A('oak', box(3, 2, 34, .2, 1).at(s * 18, 28, 0), '#d9b98c', .6); A('metal', tube([(s * 36.6, 46.8, -9), (s * 36.6, 46.8, 9)], .2, 5), '#c9c9cf', .2)
        for k in range(8): A('gloss', ball(.8, 8, 6).at(s * 36.6, 46, -8 + k * 1.7 + (k > 3) * 2.4), '#e2372f' if s > 0 else '#2f7fd0', .2)
    A('oak', box(69.4, 1.4, 35.4, 0).at(0, 30, 0), '#dcbb90', 1.2); A('oak', box(69, 2, 3, .2, 1).at(0, 28, 0), '#d9b98c', .6); A('art_pitch', sheet(69, 35).at(0, 36.3, 17.5, rx=-PI / 2), '#ffffff', 1.5)
    A('gloss', ball(1.05, 12, 8).at(6.5, 36.35, 4.4), '#f7f3e8', .4)
    for i, (n, c) in enumerate(((1, 0), (2, 0), (3, 1), (4, 0), (4, 1), (3, 0), (2, 1), (1, 1))):
        x = -27.3 + i * 7.8; s = 1 if i % 2 else -1; tilt = [.1, -.3, .5, 0, -.15, .8, .2, -.1][i]; slide = [.6, -1.2, 1.4, -.5, .9, -1.6, .4, 0][i]; shirt = ['#c8322a', '#2a5fb0'][c]
        A('metal', tube([(x, 42.2, -s * 22.5), (x, 42.2, s * 27)], .38, 7), '#d6d6da', .4); A('rubber', lathe([(0, 0), (1.0, 0), (1.2, .5), (1.05, 2), (1.2, 4.6), (1.05, 7.4), (1.2, 8.6), (.9, 9.2), (0, 9.2)], 14).at(x, 42.2, s * 21.2, rx=s * PI / 2), '#17171a', .5); A('rubber', cyl(.7, .7, 1.2, 10).at(x, 42.2, -s * 21.6, rx=-s * PI / 2), '#17171a', .2)
        for k in range(n):
            q = lambda m, g, t, w=.4: A(m, g.at(0, 0, (k - (n - 1) / 2) * (30 / n) + slide).at(x, 42.2, 0, rz=tilt), t, w)
            q('gloss', box(1.3, 3, 2, .35, 1).at(0, -1.6, 0), shirt); q('gloss', box(1.1, 2.6, 1.6, .25, 1).at(0, -4, 0), '#f1ece0'); q('gloss', box(1.9, 1.2, 1.7, .25, 1).at(.1, -5.1, 0), '#1c1c1f'); q('gloss', ball(.78, 9, 7).at(0, 1.3, 0), ['#d9a27a', '#8a5a3c', '#c98a62'][(i + k) % 3]); q('gloss', ball(.82, 8, 4, .55).at(-.05, 2.1, 0), ['#2a1c14', '#6a4326'][k % 2])


def pinball():
    A = adder('arcade', x=118, z=63); sl = .055
    A('satin', slab([(28, 23), (-28, 25), (-28, 38.8), (28, 35.6)], 31.6, .5).at(0, 0, 0, ry=PI / 2), '#6a2f86')     # local x runs to -z
    for s in (-1, 1):
        for k, c in enumerate(('#f6a53a', '#ffe08a', '#e2472f')): A('satin', side_face([(-22 + k * 8, 24.8), (-16 + k * 8, 25), (4 + k * 8, 36), (-2 + k * 8, 35.8)], s * 15.86, s, lambda a, b: (a, b)), c, .8)
        A('metal', box(1.5, 1.4, 56, .4, 1).at(s * 15.2, 36.7, 0, rx=-sl), '#cfcfd4', .6); A('gloss', cyl(1, 1, .8, 12).at(s * 15.7, 31.5, -22.5, rz=-s * PI / 2), '#e2372f', .3)
        for z, h in ((-25, 23.5), (25.5, 25.5)): A('metal', slab([(-1.5, h), (1.5, h), (.8, 1), (-.8, 1)], 1.6, .2).at(s * 14.2, 0, z), '#b9b9be', .5); A('rubber', cyl(1.3, 1.3, 1, 12).at(s * 14.2, 0, z), '#1a1a1c', .2)
        A('gloss', ball(1.3, 12, 8).at(s * 14, 75, 24), '#e2372f', .3)
    A('metal', box(32, 2, 2.6, .7, 2).at(0, 34.6, -27.4), '#d8d8dc', .6); A('satin', box(8, 8, .8, .3, 1).at(6, 25.4, -28.2), '#1c1c22', .5); A('metal', cyl(.6, .6, 2.6, 10).at(-11.6, 31, -28, rx=-PI / 2), '#d8d8dc', .2); A('gloss', ball(1.1, 12, 8).at(-11.6, 29.9, -31), '#17171a', .2)
    f = lambda m, g, t='#ffffff', w=.6: A(m, g.at(0, 37.4, 0, rx=-sl), t, w)      # on the sloping playfield
    f('art_pinfield', sheet(28.8, 51).at(0, 0, 25.5, rx=-PI / 2).at(0, .05, -1.5, ry=PI), '#ffffff', 1.6)
    for x, z, n in ((-5.4, 12, ORANGE), (5.6, 13, TEAL), (.4, 4.4, AMBER)): f('gloss', cyl(2, 2, 1.6, 20).at(x, .05, z), '#f4efe4'); f('art_neon_tubes', lit(lathe([(2.3, 1.7), (2.5, 2.1), (2.3, 2.5)], 20).at(x, 0, z), n), '#ffffff', .2); f('gloss', lathe([(3, 2.5), (3.1, 2.9), (0, 3.5)], 22).at(x, 0, z), GLOW[n])
    for s in (-1, 1): f('gloss', slab([(-.9, -.5), (4.8, -.35), (5.2, 0), (4.8, .35), (-.9, .9)], .9, .15).at(rx=-PI / 2).at(s * 6.4, .8, -17.4, ry=PI - .42 if s > 0 else .42), '#ffd23a'); f('rubber', tube([(s * 11.6, .7, -4), (s * 11.6, .7, -11.5), (s * 7.8, .7, -15.4)], .45, 6), '#f4efe4')
    for a in np.linspace(.2, PI - .2, 8): f('gloss', cyl(.45, .45, 1.6, 8).at(math.cos(a) * 11.6, .05, 12 + math.sin(a) * 8.6), '#ff6a9a', .2)
    for o in (-.9, .9): f('metal', tube([(-11.6 + o, 1.6, -2), (-11.4 + o, 2.6, 6), (-9.6 + o * .9, 3.2, 14), (-3, 3.2, 16.4 + o), (5, 3, 16 + o), (10.6 + o * .8, 2.6, 11), (11.4 + o, 1.4, 3)], .2, 5), '#dcdce0', .4)
    f('metal', ball(1.0, 12, 8).at(2.4, .1, -8), '#f2f2f4', .3)
    A('satin', box(34, 36.6, 12.6, .7).at(0, 39, 24.7), '#241a3c'); A('art_tv_pinback', sheet(29.6, 30).at(0, 42.4, 18.1, ry=PI)); A('satin', frame(33.4, 34, [(0, 0), (0, .7), (1.2, .7), (1.8, 0)]).at(0, 57.4, 18.3, ry=PI), GOLD, .5)


def jukebox():
    T = dict(x=-136, z=60, ry=PI / 2); A = adder('arcade', **T); dome = lambda w, h, n=15: [(-w, 0), (w, 0)] + [(a, b) for a, b, _ in arc(w, 0, PI, n, 0, h - w)]
    A('walnut', slab(dome(22, 66, 19), 24, .6).at(0, 0, -1.4), '#ffffff', 1.2); A('satin', slab(dome(17.4, 60), 1.4, .3).at(0, 2, 11), '#2a1712')
    for w, h, r, c in ((19.8, 63.6, 1.25, ORANGE), (16.9, 60.6, .8, TEAL), (14.9, 58.4, .55, PINK)): neon('arcade', [(a, b, 12.4) for a, b in [(w, 5), (w, 14), (w, 26), (w, h - w - 4)] + [q[:2] for q in arc(w, 0, PI, 13, 0, h - w)] + [(-w, h - w - 4), (-w, 26), (-w, 14), (-w, 5)]], c, r, **T)
    A('metal', box(44, 4.6, 26.6, .8), '#c9c9cf', .7)
    # Speaker cloth behind a fan of brass bars, title cards, buttons, and the record behind them
    A('fabric', quad(26, 20).at(0, 6.4, 11.9), '#8a2a22'); A('metal', tube([(a, b, 12.7) for a, b in ((-13.4, 6), (13.4, 6), (13.4, 27.6), (-13.4, 27.6))], .5, 6, True), '#d8d8dc', .4); A('art_tv_juke', sheet(25, 9.6).at(0, 32.6, 13.1, rx=-.32))
    for k in range(-6, 7): A('metal', box(.9, 20.6, .9, .25, 1).at(0, 0, 0, rz=-k * .05).at(k * .95, 6.4, 12.4), GOLD, .4)
    for k in range(12): A('gloss', box(1.5, .8, 1, .2, 1).at(-10.8 + k * 1.96, 30.2, 13), '#f4ead2' if k % 4 else '#e2372f', .2)
    A('matte', slab([q[:2] for q in arc(12.6, 0, PI, 15)], .3, 0).at(0, 43.6, 11.8), '#f0c98a', .6); A('gloss', cyl(6.4, 6.4, .4, 36).at(0, 48.6, 12.3, rx=PI / 2), '#121214', .6); A('satin', cyl(2.2, 2.2, .3, 20).at(0, 48.6, 12.55, rx=PI / 2), '#e2572f', .3); A('metal', tube([(9, 45, 12.6), (8, 50.4, 13), (4, 49.6, 13)], .35, 6), '#d8d8dc', .3)


def popcorn(rng):
    A = adder('arcade', x=26, z=85, ry=PI); red = '#b52a22'
    A('satin', box(20, 19, 17, .5).at(0, 9, 0), red); A('satin', box(24, 1.6, 19, .5).at(0, 28.4, 0), '#efe2c4'); A('satin', frame(16, 12, [(0, 0), (.2, .5), (.9, .5), (1.1, 0)]).at(0, 18.6, 8.5), GOLD, .5)
    for s in (-1, 1):
        w = lambda m, g, t, k=.4: A(m, g.at(s * 11.2, 8.2, -1, ry=PI / 2), t, k); w('metal', tube(arc(7.4, 0, 2 * PI, 25)[:-1], .5, 6, True), GOLD); w('rubber', tube(arc(7.9, 0, 2 * PI, 25)[:-1], .28, 5, True), '#1c1a19'); w('metal', cyl(1, 1, 1.4, 10).at(0, 0, -.7, rx=PI / 2), GOLD)
        for k in range(5): a = k * PI / 5; w('metal', tube([(math.cos(a) * 7.2, math.sin(a) * 7.2, 0), (-math.cos(a) * 7.2, -math.sin(a) * 7.2, 0)], .2, 4), GOLD, .2)
        A('satin', cyl(.8, .7, 9.4, 10).at(s * 8.6, 0, 6.6), red, .3); A('art_popsign', sheet(22, 5.4).at(0, 53.4, s * 8.8, ry=0 if s > 0 else PI))
        for z in (-8, 8): A('metal', cyl(.6, .6, 22.4, 10).at(s * 10.8, 30, z), GOLD, .4)
    A('satin', box(21, 21.6, .5, 0).at(0, 30, -8.2), '#f3e3bd', .7); A('satin', box(24, 1.4, 19, .4).at(0, 52, 0), '#efe2c4', .7); A('satin', box(23, 5.6, 17.4, .3).at(0, 53.3, 0), red, .5)
    for sd in range(4):       # striped canopy
        w2, d2 = (12, 9.4) if sd % 2 == 0 else (9.4, 12)
        for k in range(8): a, b = -w2 + k * w2 / 4, -w2 + (k + 1) * w2 / 4; A('satin', Geo([(a, 58.8, d2), (b, 58.8, d2), (b * .2, 63.6, d2 * .2), (a * .2, 63.6, d2 * .2)], [(0, 1, 2, 3)]).at(ry=sd * PI / 2), '#f3ead6' if k % 2 else red, .3)
    A('gloss', ball(1.6, 10, 7, .5).at(0, 62.9, 0), GOLD, .2); A('metal', lathe([(0, 40), (4.6, 40), (5, 41), (5, 44.6), (4.4, 45), (0, 45.6)], 20).at(-3.4, 0, -2), '#c98f5a', .5); A('metal', tube([(-3.4, 45, -2), (-3.4, 52, -2)], .4, 6), '#b9b9be', .2); A('glow', ball(1.4, 12, 8).at(5.6, 49, 0), '#ffffff', .1)
    heap = lathe([(10, 30), (9.4, 32), (6.6, 35), (3, 36.6), (0, 37)], 18); heap.v[:, 2] *= .74; A('peel', heap, '#f5dfa4', .6)
    for _ in range(95): a, q = rng.uniform(0, 6.28), math.sqrt(rng.random()); A('peel', ball(rng.uniform(.62, 1.05), 5, 4, .8).at(math.cos(a) * q * 9.4, 30.2 + 6.4 * (1 - q ** 1.7), math.sin(a) * q * 7, rx=a, rz=q), ['#fff3cf', '#fbe3a6', '#fff8e4'][int(rng.integers(3))], .15)


def fan():
    A = adder('arcade', x=-121, z=-14); m = '#3b4046'
    A('metal', lathe([(12.6, 0), (14.4, 0), (15, .8), (15, 8), (14.4, 8.8), (13.6, 8.8), (13.2, 8), (13.2, 1), (12.6, 0)], 44), '#d9a326')
    for r in (3.4, 5.4, 7.4, 9.4, 11.4, 13.2): A('metal', tube(ring3(r, 8.7, 28), .16, 4, True), m, .2)
    for k in range(12): a = k * PI / 6; A('metal', tube([(math.cos(a) * 2, 8.9, math.sin(a) * 2), (math.cos(a) * 13.6, 8.6, math.sin(a) * 13.6)], .16, 4), m, .2)
    A('satin', cyl(2.6, 2.4, .9, 20).at(0, 8.4, 0), '#1c1c20', .3); A('metal', cyl(3, 3, 3.6, 18).at(0, .6, 0), m, .4); A('metal', box(26, .8, 2, .2, 1).at(0, .6, 0), m, .3); add('arcade', 'rubber', tube([(-134, 1, -10), (-138, .4, -8), (-143, .4, -11), (-148, .5, -13)], .3, 5), '#17171a', .2)
    for k in range(5): add('blades', 'satin', slab([(1.6, -1.2), (6, -2.6), (11.6, -2.9), (12.4, 0), (11.4, 2.3), (5, 1.7), (1.6, 1)], .3, .06).at(rx=-PI / 2).at(rx=.42).at(0, .6, 0, ry=k * 2 * PI / 5), '#23272c')
    add('blades', 'satin', cyl(2.2, 1.8, 2, 18).at(0, -.4, 0), '#1c1c20')


# ---------------------------------------------------------------- furniture and toys
def games_shelf():
    rng = np.random.default_rng(6); A = adder('furn', x=-27, z=7.5); W, H, D, n = 84, 60, 13, 4; cw = (W - 1.8) / n; rows = (0, 19.6, 39.2)
    for i in range(n + 1): A('oak', box(1.8, H, D, .25, 1).at(-W / 2 + .9 + i * cw, 0, 0), '#e2c096')
    for y in (*rows, H - 1.8): A('oak', box(W - .4, 1.8, D - .3, .2, 1).at(0, y, 0), '#e2c096')
    A('oak', quad(W, H).at(0, 0, -D / 2 + .3), '#b9946a', .4)
    tone = ['#1f4f6b', '#7a4a2a', '#2b2a38', '#c8452f', '#4d7a43', '#e08a22', '#6d8fa6', '#54407a']
    def crate(x, y, z, w, h, d, k, r=0, a=A): a('satin', box(w, h - .08, d, .15, 1).at(x, y, z, ry=r), tone[k], .5); g = sheet(w - .3, h - .3); g.uv = (g.uv * (1, .94) + (0, 7 - k + .03)) / (1, 8); a('art_gamebox', g.at(0, .12, d / 2 + .03).at(x, y, z, ry=r), '#ffffff', 1.2)
    k = 0
    for j, y0 in enumerate(rows):
        for i in range(n):
            x = -W / 2 + .9 + (i + .5) * cw; y = y0 + 1.8; xx = x - 8.6
            if (i, j) == (1, 1):   # a chess set waiting for its next move
                A('walnut', box(15, 1, 10.5, .2, 1).at(x, y, .6), '#ffffff', .5)
                for q in range(32): u, v = q % 8, q // 8; A('matte', quad(1.5, 1.1).at(rx=-PI / 2).at(x - 5.25 + u * 1.5, y + 1.03, -2 + v * 2.2 + (u % 2) * 1.1), '#efe0bd', .2)
                for q in range(12): h = 1.7 + (q * 7 % 3) * .7; A('gloss', lathe([(.55, 0), (.55, .3), (.25, .6), (.22, h - .6), (.4, h - .4), (.3, h), (0, h + .15)], 8).at(x - 5.2 + (q % 6) * 2.1, y + 1, -2.6 + (q // 6) * 5 + (q % 3) * .7), '#f1e6cc' if q < 6 else '#2a1c16', .3)
            elif (i, j) == (2, 0):   # basket of odd dice
                A('card', box(17, 9, 10.5, 1.2, 2).at(x, y, 0), '#d9b98c', .7)
                for q in range(6): A('gloss', box(2.4, 2.4, 2.4, .4, 1).at(x - 6 + q * 2.6, y + 8.4 + (q % 2) * .6, -1.6 + (q * 5 % 4), rx=q, rz=q * .7), ['#e2372f', '#f4efe4', '#2f7fd0', '#ffd23a', '#4fae58'][q % 5], .3)
            elif (i, j) == (3, 2):
                while xx < x + 7:
                    t = rng.uniform(1.5, 2.8)
                    for m, g, c in book(t - .1, rng.uniform(11.5, 15.4), 8.6, COVERS[int(rng.integers(14))], LABELS[int(rng.integers(4))]): A(m, g.at(ry=PI / 2).at(xx + t / 2, y, .8), c, .5)
                    xx += t
            else:
                while True:
                    h = rng.uniform(2.7, 4.4)
                    if y + h > y0 + 17.6 or (y > y0 + 11 and rng.random() < .3): break
                    crate(x + rng.uniform(-.6, .6), y, .5 + rng.uniform(-.4, .4), rng.uniform(15.4, 18.4), h, rng.uniform(9.6, 11.4), k % 8, rng.uniform(-.03, .03)); y += h; k += 3
    T = adder('furn', x=-56, y=60, z=7.5); crate(0, 0, 0, 17.4, 3.2, 10.6, 5, 0, T); crate(.3, 3.2, 0, 15.6, 2.8, 9.8, 1, .09, T)


def block_arch(rng):
    """Gateway of giant stacking blocks: some have been nudged out, as in the middle of a game."""
    x0, z0 = 35, -20; tone = lambda: ['#ffffff', '#f3dfc2', '#e9cfa8', '#ffffff', '#f7e8cf'][int(rng.integers(5))]
    for s in (-1, 1):
        for j in range(10):
            for k in (-1, 0, 1):
                o = rng.uniform(-.25, .25) + (rng.random() < .12) * 1.4 * rng.choice([-1, 1]); g = box(2.96, 3.24, 10, .22, 1).at(k * 3.02, 0, o) if j % 2 else box(9, 3.24, 3.3, .22, 1).at(o * .4, 0, k * 3.35); add('furn', 'oak', g.at(x0 + s * 16, j * 3.3, z0, ry=rng.uniform(-.012, .012)), tone(), .7)
    for k in (-1, 0, 1):
        for j in (0, 2): add('furn', 'oak', box(44 + rng.uniform(-.5, .4), 2.96, 3.3, .22, 1).at(x0, 33 + j * 3, z0 + k * 3.35), ['#e9cfa8', '#ffffff', '#d9b98c'][k + 1], .8)
    for q in range(-7, 8): add('furn', 'oak', box(2.86, 2.96, 10, .22, 1).at(x0 + q * 2.93, 36, z0 + rng.uniform(-.2, .2)), tone(), .4)
    for x, z, a, c in ((14, -38, .5, '#ffffff'), (52, -32, 1.2, '#f3dfc2'), (56, -30.4, .9, '#e9cfa8')): add('furn', 'oak', box(9, 3.2, 3, .22, 1).at(x, 0, z, ry=a), c, .5)


def beanbag(x, z, r, h, c, seed):
    pr = np.array([(0, 0), (r * .8, 0), (r * .97, h * .16), (r, h * .3), (r * .9, h * .55), (r * .66, h * .78), (r * .34, h * .95), (r * .12, h), (0, h * .97)]); t = np.linspace(0, 1, len(pr)); g = lathe([(np.interp(q, t, pr[:, 0]), np.interp(q, t, pr[:, 1])) for q in np.linspace(0, 1, 17)], 36); ph = np.random.default_rng(seed).uniform(0, 6, 5)
    a = np.arctan2(g.v[:, 2], g.v[:, 0]); y = g.v[:, 1] / h; k = 1 - .05 * np.abs(np.sin(a * 3 + ph[0])) ** .5 * (y > .05) + .035 * np.sin(a * 2 + ph[1] + y * 3) + .02 * np.sin(a * 11 + ph[2] + y * 9) * (y > .1); g.v[:, 0] *= k; g.v[:, 2] *= k; g.v[:, 1] *= 1 - .16 * np.clip(np.cos(a - ph[3]), 0, 1) * y
    add('furn', 'fabric', g.at(x, 0, z), c, 1.1, 60); add('furn', 'fabric', box(3.4, .4, 1, .15, 1).at(x, h * .97, z, ry=ph[4]), c, .2)


def rest():
    # Window seat with cushions, a folded blanket and somebody's open book
    A = adder('furn', x=139, z=0); A('oak', box(22, 13, 106, .5, 1), '#d9b996'); A('oak', box(22.6, 1.4, 106.6, .4, 1).at(0, 12.6, 0), '#c9a37c')
    for i in range(4): A('oak', frame(23, 9.4, [(0, 0), (.2, .6), (1.3, .7), (1.7, 0)]).at(-11.05, 6.8, -39 + i * 26, ry=-PI / 2), '#c9a37c', .6)
    for i in range(3): A('fabric', cushion(21, 5, 34.4, .5, 9, 1.6).at(0, 13.8, -35 + i * 35), '#c9694a')
    for z, c, m, r in ((-44, '#e0b24a', 'fabric', .2), (-30, '#5f9a96', 'fabric', -.25), (40, '#efe4cc', 'linen', .15), (27, '#e0b24a', 'fabric', -.1)): A(m, pillow(13, 5.6, 8).at(6.4, 25, z, ry=-PI / 2 + r, rz=r * .5), c, .7)
    A('wool', cushion(14, 3, 17, .5, 6, 1).at(-1, 18.6, 8, ry=.2), '#8aa6ac', .7)
    for s in (-1, 1): A('matte', sheet(6, 8.6, 5, 1, lambda x, y, z, s=s: (x + s * 3, y - 4.3, .5 + .55 * math.sin((x * s + 3) / 6 * PI))).at(-3, 19.4, -14, rx=-PI / 2, ry=.6), '#f6efe0', .4)
    beanbag(-124, 24, 14, 13, '#3f8f8a', 1); beanbag(-133, -62, 13, 12, '#d69a35', 2); beanbag(68, -42, 14, 13, '#c5533a', 3)
    # Ball basket under the hoop; one ball got away
    B = adder('furn', x=52, z=-84)
    for y, r in ((.4, 7.4), (5, 8), (9.6, 8.6), (13.4, 9)): B('metal', tube(ring3(r, y), .28, 5, True), '#3a3d42', .3)
    for k in range(14): a = k * PI / 7; B('metal', tube([(math.cos(a) * 7.4, .4, math.sin(a) * 7.4), (math.cos(a) * 9, 13.4, math.sin(a) * 9)], .16, 4), '#3a3d42', .2)
    basketball('furn', 50, .6, -86, 5.6, .4); basketball('furn', 54.6, 6.4, -81.6, 5.2, 1.3); basketball('furn', 101, 0, -87, 5.6, 2.2)
    # Palm in a big pot
    P = adder('furn', x=134, z=-80); P('gloss', lathe([(0, 0), (6.4, 0), (7, .6), (8.4, 14.6), (8.6, 16.4), (7.8, 16.4), (7.4, 14.6), (0, 14.2)], 36), '#d8cdb8'); P('matte', cyl(7.4, 7.4, .4, 24, 0).at(0, 14, 0), '#43302a')
    for k in range(9):
        a = k * 2.4 + .3; hh = 34 + (k * 7 % 5) * 5; lean = 3 + (k % 3) * 2; q = np.array([math.cos(a), 0, math.sin(a)]); top = q * lean + (0, hh, 0); P('leaf', tube([(0, 14, 0), tuple(q * lean * .3 + (0, hh * .6, 0)), tuple(top)], [.42, .34, .24], 5), '#6d8a45', .3)
        for j in range(9): u = (j - 4) * .36; P('leaf', leaf(13 - abs(j - 4) * 1.5, 2.1, .2, .9, .8, 4).at(*top, rx=1.05 + abs(u) * .15, ry=PI / 2 - a + u), ['#4f7f3c', '#3f6e35', '#5f9145'][(j + k) % 3], .3)
    # Bar stool
    S = adder('furn', x=66, z=84); S('metal', lathe([(0, 0), (6.2, 0), (6.3, .4), (5, 1.1), (1.4, 1.8), (.9, 3), (.9, 21), (0, 21)], 32), '#cfcfd4'); S('metal', tube(ring3(4.4, 9), .35, 6, True), '#cfcfd4', .4); S('gloss', lathe([(0, 20.6), (6, 20.6), (6.5, 21.4), (6.5, 23.4), (5.8, 24.6), (0, 25)], 32), '#b8302a'); S('metal', lathe([(6.55, 21.6), (6.7, 22.2), (6.55, 22.8)], 32), '#d8d8dc', .3)
    for a in (0, 2.1, 4.2): S('metal', tube([(0, 9, 0), (math.cos(a) * 4.4, 9, math.sin(a) * 4.4)], .28, 5), '#cfcfd4', .2)
    # Round rug where the planes swing past the pinball table, with a game left lying about
    C = adder('furn', x=60, z=32); C('wool', lathe([(28.4, 0), (28, .5)], 56), '#23585a', .4)
    for r0, r1, c in ((0, 9, '#d9a441'), (9, 13, '#efe2c4'), (13, 20, '#b9502f'), (20, 23, '#efe2c4'), (23, 28, '#2f6f70')): C('wool', lathe([(r1, .5), (r0, .5)], 56), c, 1.2)
    C('satin', box(17, .5, 17, .15, 1).at(-4, .5, -5, ry=.3), '#2b2a38')
    for q in range(28): u = q % 7; p = [(-7 + u * 2, -7), (7, -7 + u * 2), (7 - u * 2, 7), (-7, 7 - u * 2)][q // 7]; C('matte', quad(1.8, 1.8).at(p[0], 0, p[1] + .9, rx=-PI / 2).at(-4, 1.04, -5, ry=.3), ['#e2574a', '#f2c14e', '#4d9a8a', '#efe2c4'][q % 4], .3)
    for x, z, c in ((-9, 7, '#f4efe4'), (-5.5, 9, '#e2372f')): C('gloss', box(2, 2, 2, .35, 2).at(x, .5, z, ry=x), c, .3); C('gloss', cyl(.28, .28, .06, 8, 0).at(x, 2.5, z), '#17151a', .1)
    for q in range(7): x, z = 11 + math.sin(q * 2.1) * 4, -8 + math.cos(q * 1.7) * 6; C('matte', box(3.4, .06, 5, 0).at(x, .52 + q * .09, z, ry=q * 1.3), '#f6f0e2', .3); C('satin', box(2.6, .02, 4.2, 0).at(x, .585 + q * .09, z, ry=q * 1.3), ['#c8452f', '#2f5f9a'][q % 2], .2)
    for x, z, a, c in ((8, 12, .7, '#2a2a30'), (18, 6, 2.2, '#efe6d6')):
        C('satin', blob([((0, 1.2, 0), (2.8, .9, 1.6), 0)] + [((s * 2.8, 1.1, .9), (1.3, .9, 2.4), 0) for s in (-1, 1)], .26, 5, 500).at(x, .5, z, ry=a), c, .5)
        for s in (-1, 1): C('rubber', cyl(.5, .6, .6, 8).at(s * 1.2, 1.9, .8).at(x, .5, z, ry=a), '#55555c', .1)
    # Trainers left by the door
    for x, z, a in ((-138, -36, 1.2), (-132, -37, 1.6)): F = adder('furn', .5, x=x, z=z, ry=a); F('rubber', box(11, 1.2, 4.2, .5, 2), '#f2ece0'); F('fabric', cushion(10.4, 3.6, 3.8, .2, 6, 1.5).at(0, 1, 0), '#3a6ea5'); F('fabric', cushion(5, 3.4, 3.6, .1, 5, 1.2).at(-2.6, 3.2, 0), '#3a6ea5')


def movers():
    # Mirror ball: every tile is its own little flat mirror
    add('disco', 'satin', ball(8.7, 24, 14).at(0, .3, 0), '#3a3c44'); rng = np.random.default_rng(8); v, f, cols = [], [], []
    for j in range(1, 17):
        t0, t1 = j / 18 * PI + .012, (j + 1) / 18 * PI - .012; n = max(8, round(34 * math.sin((t0 + t1) / 2)))
        for i in range(n):
            a0, a1 = (i + .06) / n * 2 * PI, (i + .94) / n * 2 * PI; k = len(v); tilt = rng.normal(0, .06, 4)
            v += [np.array([math.sin(t) * math.cos(a), -math.cos(t), math.sin(t) * math.sin(a)]) * (8.95 + e) + (0, 9, 0) for (t, a), e in zip(((t0, a0), (t0, a1), (t1, a1), (t1, a0)), tilt)]
            f.append((k + 3, k + 2, k + 1, k)); cols += [lin(['#f4f4f8', '#dfe4ee', '#fff3df', '#cfd6e4'][int(rng.integers(4))])] * 4
    add('disco', 'metal', Geo(v, f), np.array(cols))
    # Toy helicopter, nose towards -z
    H = lambda m, g, c, w=1.0: add('chopper', m, g, c, w); body = blob([((0, 2.7, -1), (1.9, 1.9, 2.7), 0), ((0, 3.2, .9), (1.4, 1.5, 2), 0), ((0, 3.6, 2.8), (.7, .75, 1.6), 0)], .26, 5, 1300); v = body.v
    H('gloss', body, np.where(((v[:, 1] > 2.7) & (v[:, 2] < -1.2))[:, None], lin('#1d2b38'), np.where((np.abs(v[:, 1] - 2) < .35)[:, None], lin('#f4efe4'), lin('#e2572f'))))
    H('gloss', tube([(0, 3.7, 3.4), (0, 4, 6), (0, 4.3, 8.4)], [.5, .34, .22], 8), '#e2572f'); H('gloss', slab([(-7.4, 3.8), (-8.6, 3.8), (-9.4, 6.4), (-8.4, 6.4)], .24, .05).at(ry=PI / 2), '#f4efe4'); H('satin', box(.12, 2.6, .4, 0).at(.36, 3, 8.6), '#1c1c20')
    H('metal', cyl(.22, .22, 1.3, 8).at(0, 4.6, -.2), '#c9c9cf'); H('satin', cyl(.6, .5, .4, 12).at(0, 5.6, -.2), '#1c1c20')
    for k in range(4): H('satin', box(6.2, .1, .8, .04, 1).at(3.2, 0, 0, rx=.12).at(0, 5.8, -.2, ry=.5 + k * PI / 2), '#26262b')
    for s in (-1, 1):
        H('metal', tube([(s * 1.5, .5, -3.6), (s * 1.5, .15, -2.8), (s * 1.5, .15, 2), (s * 1.5, .5, 2.6)], .17, 6), '#c9c9cf')
        for z in (-1.8, 1): H('metal', tube([(s * 1.5, .15, z), (s * .9, 1.5, z)], .13, 5), '#c9c9cf')
    H('art_neon_tubes', lit(ball(.28, 8, 6).at(0, .5, -2.6), GREEN), '#ffffff')
    # Party balloon that has slipped its string
    B = lambda m, g, c: add('balloon', m, g.at(0, -1, 0), c); B('gloss', lathe([(0, .2), (.5, .4), (1.2, 1.4), (3, 4), (4.7, 6.6), (5.4, 9), (5, 11.4), (3.4, 13), (1.6, 13.8), (0, 14)], 30), '#e8b02e'); B('gloss', lathe([(.9, -.2), (.35, .5), (.4, .9)], 10), '#d29a1e'); B('matte', tube([(math.sin(k * .9) * .7, -k * 1.5, math.cos(k * 1.1) * .5) for k in range(10)], .09, 4), '#f0eadc')


def lap_views(L, n=16):
    """What the player sees, every 1/n of the lap: preview views 7, 8, 9..."""
    fr = L['frames']; out = []
    for i in range(n): f = fr[i * len(fr) // n]; p, t = np.array(f['p']), np.array(f['t']); out.append((tuple(p - t * 8 + (0, 2.1, 0)), tuple(p + t * 9 + (0, .95, 0)), 66))
    return out


def build(L):
    VIEWS[7:] = lap_views(L); rng = np.random.default_rng(3); screens(); shell(L); walls()
    for i, c in enumerate(CABS): cabinet(i, *c)
    football(); pinball(); jukebox(); popcorn(rng); fan(); games_shelf(); block_arch(rng); rest(); movers()
