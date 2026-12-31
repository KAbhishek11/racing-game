"""Staircase Swoop: Grandma's hall and stairs in late sun, modelled around the colliders in src/races/stairs.ts.

Walls are drawn in "along the wall" coordinates (l, y), see WALLS. The great window is one painted sheet that the sun shines through, so its colours fall on the floor.
"""
import bpy, math, numpy as np
from geo import *
from room_living import put, art, leaf, blob, pillow, grain, lap_views, SKIRT
from room_bedroom import drape, flip, both, floor_sheet, paperplane

PI = math.pi
X, Z, CEIL = 130, 100, 172
TREAD, RISE, FOOT, HALF, TOP = 14, 8, 84, 48, 96        # as in stairs.ts
low = lambda x: RISE + (x - 14) * RISE / TREAD          # line through the step edges, lower flight
high = lambda x: HALF + RISE + (FOOT - x) * RISE / TREAD    # and upper flight
PANO = (-20, 56, 24)
VIEWS = [
    ((-122, 60, 92), (60, 50, -50), 68),     # from the front door: stairs, great window
    ((112, 66, -60), (-90, 40, 40), 68),     # from the half-landing over the hall
    ((-60, 50, -40), (120, 100, -60), 66),   # the great window
    ((10, 24, 30), (-130, 46, 30), 62),      # clock and telephone table
    ((-60, 34, 20), (100, 40, 90), 62),      # coats, hall window, radiators
    ((-100, 124, -30), (90, 70, -60), 66),   # from the gallery down the stairs
    ((20, 30, 60), (-60, 40, -100), 62),     # under the gallery
]
RUG = [(x, y) for y, xs in ((2.95, (6.9, 13, 19.1)), (13, (9.95, 16.05)), (19.2, (6.9, 13, 19.1))) for x in xs]     # diamonds on the runner over one step: riser, tread, tread
WOOD, IVORY, BRASS, IRON = '#ffffff', '#efe6d2', '#c9a158', '#2b2928'
MATS = {'velvet': ('fabric', 14, .95, 0, .5), 'mirror': (None, 30, .05, 1, 0), 'china': (None, 30, .16, 0, 0), 'art_hallfloor': (None, 0, .3, 0, 0), 'art_neonglass': (None, 0, .3, 0, 0), 'art_wallpaper': (None, 0, .85, 0, 0), 'art_runner': (None, 0, .95, 0, 0), 'art_hallrug': (None, 0, .95, 0, 0)}
ART = {'art_portrait1': '#4d3d2a', 'art_portrait2': '#40352a', 'art_portrait3': '#5a3c26', 'art_harbour': '#8f8f7a', 'art_cottage': '#a3a274', 'art_clockface': '#d8c8a0'}
SUN = {'color': [1, .77, .5], 'strength': 24.0}
SKY = {'color': [1, .93, .82], 'radiance': 8.0}
AMBIENT = .1


def lamps(L):
    return [dict(type='point', pos=(0, 91, 34), size=2.6, dir=(0, -1, 0), color='#ffc27c', radiance=70), dict(type='point', pos=(-123, 54, -33), size=2.2, dir=(0, -1, 0), color='#ffc27c', radiance=46)] + [
            dict(type='point', pos=(x, 63, -94), size=1.7, dir=(0, -1, 0), color='#ffc27c', radiance=44) for x in (-84, -20)] + [dict(type='point', pos=(x, 142, -94), size=1.7, dir=(0, -1, 0), color='#ffc27c', radiance=44) for x in (-75, 2)]


# ---------------------------------------------------------------- pictures Blender needs for the light: the game draws its own
def painted(name, img, clear=False):
    h, w = img.shape[:2]; im = bpy.data.images.new(name, w, h); px = np.ones((h, w, 4), np.float32); px[..., :3] = img; im.pixels.foreach_set(px[::-1].ravel()); im.pack()
    t = bpy.data.materials[name].node_tree; b = t.nodes['Principled BSDF']; i = t.nodes.new('ShaderNodeTexImage'); i.image = im; i.name = 'art'
    u = t.nodes.new('ShaderNodeUVMap'); u.uv_map = 'UVMap'; t.links.new(u.outputs[0], i.inputs[0]); t.links.new(i.outputs[0], b.inputs['Base Color'])
    if clear: s = t.nodes.new('ShaderNodeBsdfTransparent'); t.links.new(i.outputs[0], s.inputs[0]); t.links.new(s.outputs[0], t.nodes['Material Output'].inputs['Surface'])


def srgb(h): return np.array([int(h[i:i + 2], 16) / 255 for i in (1, 3, 5)])
def raster(w, h, W, H, base):
    """Little painter: returns the picture, x and y (up) of every pixel in units, and a fill(mask, colour)."""
    y, x = np.mgrid[0:h, 0:w]; x = (x + .5) / w * W; y = H - (y + .5) / h * H; im = np.ones((h, w, 3)) * srgb(base)
    def f(m, c): im[m] = srgb(c)
    return im, x, y, f


def pictures():
    im, x, y, f = raster(256, 256, 2, 2, '#6f6555'); a, b = x % 1, y % 1; dx, dy = np.minimum(a, 1 - a), np.minimum(b, 1 - b); i = np.round(x) + np.round(y)
    f((dx > .015) & (dy > .015) & (dx + dy > .3), '#d6cab0'); f((dx + dy < .27) & (i % 2 == 0), '#2c2a2b'); f((dx + dy < .27) & (i % 2 == 1), '#8f4430'); painted('art_hallfloor', im)
    im, x, y, f = raster(256, 384, 56, 84, '#120e0a')
    for k, (p, q) in enumerate(((1, 18), (19.5, 36.5), (38, 55))):
        L_ = (x > p) & (x < q) & (y > 1) & (y < 52); c = (p + q) / 2; s = 33 if k == 1 else 28; d = (((x - p) / 4.25 + y / 6.4) % 1, ((x - p) / 4.25 - y / 6.4) % 1); f(L_ & (d[0] > .06) & (d[1] > .06), '#efe2b4')
        e = L_ & ((x < p + 2) | (x > q - 2)); n = np.floor((y - 1) / 4); f(e, '#120e0a')
        for j, cc in enumerate(('#a81f24', '#24489c', '#d99a26')): f(e & ((n + k) % 3 == j) & ((y - 1) % 4 > .4), cc)
        for yy, sd in ((8, 1), (12, -1), (16.5, 1), (21, -1)): f(((x - c - sd * 3.4) * .8 - sd * (y - yy - 4) * .55) ** 2 / 3 + ((y - yy - 4) * .8 + sd * (x - c - sd * 3.4) * .55) ** 2 / 14 < 1, '#38904a')
        f((abs(x - c) < .5) & (y > 4) & (y < s), '#3f8f3c'); r, t = np.hypot(x - c, y - s - 3), np.arctan2(y - s - 3, x - c); w = np.round(t / (PI / 4)) % 2
        for j, cc in enumerate(('#c3262c', '#e0603a') if k == 1 else ('#3a62c4', '#7a4bb0')): f((r < 5 + 1.5 * np.cos(t * 8)) & (w == j), cc)
        f(r < 2, '#f5bd35')
    r, t = np.hypot(x - 28, y - 56), np.arctan2(y - 56, x - 28) / PI * 14; u = y > 56; n = np.floor(t); g = (t % 1 > .05)
    for j, cc in enumerate(('#f0a92c', '#f6d272')): f(u & g & (r < 20) & (n % 2 == j), cc)
    for j, cc in enumerate(('#2f59b4', '#7fb2d8', '#c8383a')): f(u & g & (r > 20.4) & (r < 27.6) & (n % 3 == j), cc)
    f(u & (r < 9.8), '#120e0a'); f(u & (r < 9.4), '#e8592a'); painted('art_neonglass', im, True)
    im, x, y, f = raster(128, 160, 26, 32.5, '#cfbd93'); s = lambda o: abs((x - o - 1.6 * np.sin(y / 16.25 * 2 * PI) + 13) % 26 - 13)
    for o, v in ((6.5, 0), (19.5, 16.25)):
        f(s(o) < .3, '#8a9270'); f((s(o) < 3) & ((y * .9 + s(o) * .8) % 1.63 < .7), '#99a27e')
        for yy, q, cc in ((8, 2.3, '#c0937b'), (24, 2.3, '#c0937b')): f(np.hypot(x - o - 2.6 * (1 if yy < 16 else -1), (y - yy - v + 16.25) % 32.5 - 16.25) < q, cc)
    painted('art_wallpaper', im)
    im, x, y, f = raster(192, 174, 26, REPEAT, '#7d2a28'); e = np.minimum(x, 26 - x); f(e < 1, '#2b2a38'); f((e > 1) & (e < 1.45), '#d0ab62'); f((e > 1.7) & (e < 3.2), '#4d5a43'); f((e > 3.5) & (e < 3.8), '#d0ab62'); d = np.min([abs(x - a) / 2.05 + abs(y - b) / 2.3 for a, b in RUG], 0)
    for q, cc in ((1, '#2f3550'), (.72, '#d0ab62'), (.45, '#8f302b')): f((d < q) & (e > 4.4), cc)
    painted('art_runner', im)
    im, x, y, f = raster(256, 176, 100, 69, '#28304a'); e = np.minimum(np.minimum(x, 100 - x), np.minimum(y, 69 - y))
    for q, cc in ((2.4, '#c9a35c'), (3.4, '#7a2927'), (11, '#c9a35c'), (12, '#e2d2a6'), (14.7, '#28304a'), (15.6, '#8a322c')): f(e > q, cc)
    f((np.hypot((x + 3.5) % 7.8 - 3.9, e - 7.2) < 2.3), '#a08a5c'); r = np.hypot((x - 50) / 32, (y - 34.5) / 17)
    for q, cc in ((1, '#c9a35c'), (.95, '#28304a'), (.72, '#5d7a72'), (.44, '#e2d2a6'), (.4, '#7a2927'), (.16, '#e2d2a6')): f(r < q, cc)
    painted('art_hallrug', im)


# ---------------------------------------------------------------- walls
WALLS = {'x-': (dict(x=-X, ry=PI / 2), -1), 'x+': (dict(x=X, ry=-PI / 2), 1), 'z-': (dict(z=-Z), 1), 'z+': (dict(z=Z, ry=PI), -1),
         'under': (dict(x=14, ry=-PI / 2), 1), 'land': (dict(z=-15), 1), 'spandrel': (dict(z=-57), 1)}     # placement of its local z 0 plane; sign from room axis to l
def on(wall, u, parts, w=.8, y=0, z=0, page='room', **t):
    """Hangs parts (facing +z, origin bottom centre) at u along a wall."""
    p, s = WALLS[wall]
    for m, g, c in parts: add(page, m, g.at(s * u, y, z, **t).at(**p), c, w)


def paper(wall, u0, u1, y0, y1, w=1.0):
    """Wallpaper: a joined sheet cut along the repeats, so every piece shows its own part of the pattern."""
    TW, TH = 26, 32.5; s = WALLS[wall][1]; a, b = sorted((s * u0, s * u1)); cut = lambda a, b, t: [a] + [k * t for k in range(math.ceil(a / t + .01), math.ceil(b / t - .01))] + [b]
    l, h = cut(a, b, TW), cut(y0, y1, TH); n = len(l); f, uv = [], []; v = [(p, q, 0) for q in h for p in l]
    for j in range(len(h) - 1):
        for i in range(n - 1):
            k = j * n + i; f.append((k, k + 1, k + n + 1, k + n)); U, V = math.floor((l[i] + l[i + 1]) / 2 / TW), math.floor((h[j] + h[j + 1]) / 2 / TH)
            uv += [(l[i + o] / TW - U, h[j + e] / TH - V) for o, e in ((0, 0), (1, 0), (1, 1), (0, 1))]
    add('room', 'art_wallpaper', Geo(v, f, np.array(uv)).at(**WALLS[wall][0]), '#ffffff', w)


def wainscot(wall, u0, u1, base=0, h=30, slope=0):
    """Fielded walnut panelling with a dado rail. slope: rise per unit of l, for the stair wall."""
    s = WALLS[wall][1]; a, b = sorted((s * u0, s * u1)); n = max(1, round((b - a) / 24)); d = (b - a) / n; Y = lambda l: base + slope * (l - a); W = lambda g, k=.9, c=WOOD: on(wall, 0, [('walnut', grain(g), c)], k)
    band = lambda l0, l1, y0, y1, t, r=.2, c=WOOD: W(slab([(l0, Y(l0) + y0), (l1, Y(l1) + y0), (l1, Y(l1) + y1), (l0, Y(l0) + y1)], t, r).at(0, 0, t / 2), .7, c)
    foot = -10 if slope else 0; band(a, b, foot, h, .5, 0, '#d8cfc8'); band(a, b, foot, 5.4, 1.5); band(a, b, h - 4, h - .6, 1.2); band(a, b, h - 1.1, h + .5, 2.4, .5)
    for i in range(n + 1): l = min(max(a + i * d, a + 1.7), b - 1.7); band(l - 1.7, l + 1.7, 5.2, h - 3.8, 1.15)
    for i in range(n): l = a + i * d; band(l + 3.4, l + d - 3.4, 7.2, h - 5.8, 1.1, .5, '#fff4ea')


def trim(wall, u0, u1, poly, y, c=IVORY, m='satin', w=.6): s = WALLS[wall][1]; on(wall, 0, [(m, slab([(d, q) for d, q in poly], abs(u1 - u0), 0).at(ry=-PI / 2).at(s * (u0 + u1) / 2, y, 0), c)], w)


def door(wall, u, y, w, h, c='#e9dfca', knob=-1, fan=False):
    """Six fielded panels, or two leaded lights over panels for the front door."""
    d = [('satin', box(w, h, 1.4, .2, 1).at(0, .3, .1), c)]
    rows = ((.05, .3), (.35, .3)) if fan else ((.05, .27), (.37, .36), (.78, .16))
    for a, b in rows:
        for s in (-1, 1): d += [('satin', box(w * .34, h * b, .5, .15, 1).at(s * w * .215, h * a, .85), c), ('satin', box(w * .27, h * b - w * .07, .8, .35, 1).at(s * w * .215, h * a + w * .035, 1), c)]
    for s in (-1, 1): d.append(('satin', box(4.2, h + 4.2, 2.8, .5, 2).at(s * (w / 2 + 2.1), 0, .6), IVORY))
    d += [('satin', box(w + 9.6, 4.6, 3, .5, 2).at(0, h + .4, .7), IVORY), ('satin', box(w + 11.6, 1.2, 4, .4, 2).at(0, h + 5, 1.2), IVORY), ('metal', ball(1.6, 18, 10).at(knob * w * .41, h * .43, 3.4), BRASS), ('metal', cyl(1.5, 1.5, .4, 18).at(knob * w * .41, h * .43 + 1.6, .8, rx=PI / 2), BRASS), ('metal', box(1, 2.6, .3, .1, 1).at(knob * w * .41, h * .43 - 4.4, .9), BRASS)]
    on(wall, u, d, .8, y)


def baluster(h, seg=12):
    """Turned between two square blocks: ring, vase with its belly low down, long neck, ring."""
    k = ((.72, .13), (.88, .15), (.88, .175), (.6, .2), (.5, .23), (.68, .28), (.88, .34), (.95, .4), (.88, .46), (.7, .54), (.54, .63), (.46, .73), (.5, .79), (.8, .815), (.8, .84), (.55, .86), (.62, .89))
    return join(box(1.7, h * .14, 1.7, .12, 1), lathe([(r, y * h) for r, y in k], seg), box(1.7, h * .13, 1.7, .12, 1).at(0, h * .87, 0))
RAIL = [(-1.4, 0), (1.4, 0), (1.75, .8), (1.4, 1.7), (.6, 2.2), (-.6, 2.2), (-1.4, 1.7), (-1.75, .8)]
def beam(poly, p, q, m, c, w=.8, page='stair'):
    """Runs a profile (across, up) from p to q, which share their z."""
    (x0, y0, z), (x1, y1, _) = p, q; add(page, m, grain(slab(poly, math.hypot(x1 - x0, y1 - y0), 0).at(ry=PI / 2)).at(rz=math.atan2(y1 - y0, x1 - x0)).at((x0 + x1) / 2, (y0 + y1) / 2, z), c, w, 60)


def shell(L):
    P = lambda *a, **k: paper(*a, **k); great, hall = L['windows']
    # Tiles in pieces of two by two, joined; none under the stairs
    for x0, x1, z0, z1 in ((-130, 14, -100, 100), (14, 130, -15, 100)):
        nx, nz = round((x1 - x0) / 26), round((z1 - z0) / 26); g = sheet(x1 - x0, z1 - z0, nx, nz); g.uv = np.array([(a, b) for _ in g.f for a, b in ((0, 0), (1, 0), (1, 1), (0, 1))], float)
        add('room', 'art_hallfloor', g.at((x0 + x1) / 2, 0, z1, rx=-PI / 2), '#ffffff', 1.7)
    add('room', 'plaster', sheet(2 * X, 2 * Z).at(0, CEIL, -Z, rx=PI / 2), '#f1eadb', .4)
    P('z-', -X, X, 0, CEIL); P('z+', -X, X, 0, CEIL); P('x-', -Z, Z, 0, CEIL); P('under', -Z, -57, 0, 88, w=.6)
    zs = [-Z, great['z0'], great['z1'], hall['z0'], hall['z1'], Z]
    P('x+', zs[0], zs[1], HALF, CEIL); P('x+', zs[1], zs[2], HALF, great['y0']); P('x+', zs[1], zs[2], great['y1'], CEIL); P('x+', zs[2], -15, HALF, CEIL); P('x+', -15, zs[3], 0, CEIL); P('x+', zs[3], zs[4], 0, hall['y0']); P('x+', zs[3], zs[4], hall['y1'], CEIL); P('x+', zs[4], Z, 0, CEIL)
    for a in (('x-', -Z, Z), ('z-', -X, 14), ('z+', -X, -106), ('z+', -58, X), ('x+', -15, Z)): wainscot(*a)
    wainscot('x+', -Z, -15, HALF, 21.6); wainscot('z-', FOOT, X, HALF, 25); wainscot('z-', 14, FOOT, TOP + 2, 25, -RISE / TREAD); wainscot('z-', -81.5, -48.5, TOP, 25); wainscot('z-', -11.5, 14, TOP, 25); wainscot('x-', -Z, -57, TOP, 25)
    CORN = [(0, 0), (.8, 0), (1.2, 1.4), (3, 2.6), (3.6, 4), (5.6, 5.4), (7.4, 6), (7.4, 7.4), (0, 7.4)]
    for a, b, c in (('x-', -Z, Z), ('x+', -Z, Z), ('z-', -X, X), ('z+', -X, X)): trim(a, b, c, CORN, CEIL - 7.4, w=2)  # seen from below, where charts get less room, so it asks for more
    for a, b, c in (('x-', -Z, Z), ('x+', -Z, Z), ('z-', -X, -119), ('z-', -81, -49), ('z-', -11, X), ('z+', -X, X)): trim(a, b, c, [(0, 0), (.9, .3), (1.3, 1), (.9, 1.7), (0, 2)], 148, WOOD, 'walnut', 2)
    # Ceiling rose
    add('room', 'plaster', lathe([(0, 1.4), (3, 1.4), (4, 2.6), (6, 2.2), (8, 3.4), (12, 3), (15, 4.2), (17, 4), (18, 5)], 48).at(0, CEIL - 5, 34), '#f1eadb', .6)
    for i in range(16): a = i * PI / 8; add('room', 'plaster', ball(1.9, 8, 4, .5).at(math.cos(a) * 11, CEIL - 3.4, 34 + math.sin(a) * 11), '#f1eadb', .2)
    add('room', 'metal', lathe([(0, 0), (1.4, .2), (2.2, 2), (2.2, 9), (1.2, 10), (1.2, 25)], 20).at(0, 146, 34), BRASS, .4)
    arch_window(great); sash_window(hall)
    door('z+', -82, 0, 36, 88, '#2f4a40', 1, True); door('z-', -100, TOP, 27, 58); door('z-', -30, TOP, 27, 58, knob=1); door('under', -79, 0, 24, 62, '#e9dfca')
    # Front door: leaded lights, letter plate, knocker; a coir mat inside
    for s in (-1, 1): on('z+', -82 + s * 7.6, [('glow', sheet(11.6, 24).at(0, 56, 1), '#f0dcae'), ('satin', box(13, 1.2, 1, .2, 1).at(0, 55, 1), '#2f4a40'), ('satin', box(13, 1.2, 1, .2, 1).at(0, 79.6, 1), '#2f4a40')] + [('satin', tube([(x0, 56, 1.2), (x1, 80, 1.2)], .2, 4), '#1c1a18') for x0, x1 in ((-5.8, 5.8), (5.8, -5.8), (0, 0))] + [('satin', box(.9, 24, 1, .2, 1).at(q * 6, 56, 1), '#2f4a40') for q in (-1, 1)], .3)
    on('z+', -82, [('metal', box(9, 2.8, .5, .2, 1).at(0, 32, 1.1), BRASS), ('metal', box(7, 1.6, .5, .2, 1).at(0, 32.6, 1.35), '#a8823f')], .3)
    add('room', 'wool', box(34, 1.3, 16, .4, 2).at(-82, 0, 88), '#a5824f', 1); add('room', 'wool', box(29, .3, 11, .1, 1).at(-82, 1.2, 88), '#4c3a28', .6)
    # Pictures: up the stairs, under the gallery, by the clock
    for n, u, y, w, h in (('art_portrait1', 68, 100, 17, 21.2), ('art_portrait2', 41, 116, 17, 21.2), ('art_portrait3', -59.6, 126, 14, 17.5)): on('z-', u, gilt(n, w, h), .8, y)
    for n, w_, u, y, w, h in (('art_harbour', 'z-', -52, 48, 30, 20), ('art_cottage', 'z+', 84, 56, 27, 18), ('art_harbour', 'x-', 6, 128, 24, 16), ('art_portrait2', 'x-', 76, 62, 13, 16.2), ('art_cottage', 'x-', -79, 128, 18, 12)): on(w_, u, gilt(n, w, h), .8, y)
    # High on the front wall: more family, and Grandma's willow plates in a ring
    for n, u, y, w, h in (('art_harbour', -8, 100, 36, 24), ('art_portrait3', 36, 98, 15, 18.7), ('art_portrait1', -52, 104, 14, 17.5), ('art_cottage', 74, 104, 27, 18)): on('z+', u, gilt(n, w, h), .8, y)
    for i, (u, y, q) in enumerate(((104, 112, 6), (115, 123, 4.6), (104, 132, 4.6), (93, 123, 4.6))): pl = lathe([(0, .5), (.6 * q, .5), (.72 * q, 1.1), (q, 1.7), (q, 1.4), (.6 * q, 0)][::-1], 24); d = np.hypot(pl.v[:, 0], pl.v[:, 2]) / q; on('z+', u, [('china', pl.at(rx=PI / 2), np.where(((d > .7) & (d < .8) | (d < .1))[:, None], lin('#3a5f9c'), lin('#ece9de')))], .4, y)
    for u, y in ((-84, 58), (-20, 58), (-75, 137), (2, 137)): sconce(u, y)


def gilt(n, w, h):
    """Picture in a moulded gold frame."""
    o, t = [], 3.2; pr = [(0, 0), (t, 0), (t, .7), (t * .7, 1.2), (t * .45, 1.9), (t * .15, 2.4), (0, 2.2)]
    W, H = w + 2 * t - .6, h + 2 * t - .6; v, f = [], []; m = len(pr)
    for cx, cy in ((-1, -1), (1, -1), (1, 1), (-1, 1)): v += [(cx * (W / 2 - d), H / 2 + cy * (H / 2 - d), z) for d, z in pr]
    for i in range(4): f += [((i * m + j), ((i + 1) % 4) * m + j, ((i + 1) % 4) * m + j + 1, i * m + j + 1)[::-1] for j in range(1, m - 1)] + [(i * m, ((i + 1) % 4) * m, ((i + 1) % 4) * m + m - 1, i * m + m - 1)]
    return [('metal', Geo(v, f), '#b8924a'), (n, sheet(w, h).at(0, t - .3, .6), '#ffffff')]


def sconce(u, y):
    on('z-', u, [('metal', lathe([(0, 0), (1.8, 0), (2.2, .4), (1.4, .9), (0, 1.2)], 20).at(rx=PI / 2).at(0, 0, .2), BRASS), ('metal', tube([(0, 0, 1), (0, -2.2, 3), (0, -2, 5.2), (0, .6, 6)], .4, 8), BRASS), ('metal', lathe([(0, 0), (1.7, .5), (1.9, 1), (0, 1)], 16).at(0, .4, 6), BRASS),
                 ('glow', lathe([(1.5, 0), (2.4, 1), (2.7, 3), (2.1, 5), (2.5, 7.2)], 16).at(0, 1.4, 6), '#ffd9a0'), ('glow', lathe([(2.3, 7.2), (0, 5)], 16).at(0, 1.4, 6), '#ffe6bc')], .3, y)


def arch_window(w):
    """Round-headed window of coloured glass in an oak frame, on the half-landing."""
    y0, y1, z0, z1 = (w[k] for k in ('y0', 'y1', 'z0', 'z1')); c, R = (z0 + z1) / 2, (z1 - z0) / 2; ys = y1 - R; D = 8; O = lambda g, m='walnut', t=WOOD, k=.6: add('room', m, g.at(z=c, ry=-PI / 2, x=X), t, k)
    a = np.linspace(0, PI, 29); arc = [(math.cos(t) * R, ys - 0 + math.sin(t) * R) for t in a]
    for s, q in ((1, a[:15]), (-1, a[14:])):  # plaster corners beside the arch, at the face of the wall
        p = [(math.cos(t) * R, ys + math.sin(t) * R) for t in q]; k = (s * R, y1); v = [(*k, 0)] + [(u, y, 0) for u, y in p]; O(Geo(v, [(0, i + 1, i) if s < 0 else (0, i + 1, i) for i in range(1, len(p))]), 'plaster', '#d9c391')
        O(flip(Geo(v, [(0, i + 1, i) for i in range(1, len(p))])).at(0, 0, -.6), 'plaster', '#d9c391', .1)
    edge = [(-R, y0)] + arc[::-1] + [(R, y0)]; O(Geo([(u, y, z) for u, y in edge for z in (0, -D)], [(2 * i, 2 * i + 1, 2 * i + 3, 2 * i + 2) for i in range(len(edge) - 1)]), 'plaster', '#efe6d2', .8)
    add('room', 'art_neonglass', sheet(2 * R, y1 - y0).at(X + 7, y0, c, ry=-PI / 2), '#ffffff', .1)
    bar = lambda u, y, w_, h, d=2.6: O(box(w_, h, d, .35, 1).at(u, y, -6.4))
    for s in (-1, 1): bar(s * (R - .8), y0, 1.8, ys - y0 + 1); bar(s * 9.25, y0, 1.9, ys - y0)
    bar(0, y0, 2 * R, 2); bar(0, ys - 3.6, 2 * R, 3.6)
    ring = lambda r0, r1, d, z, k=.6: O(join(*[slab([(math.cos(t) * r0, ys + math.sin(t) * r0), (math.cos(t) * r1, ys + math.sin(t) * r1), (math.cos(u) * r1, ys + math.sin(u) * r1), (math.cos(u) * r0, ys + math.sin(u) * r0)], d, 0) for t, u in zip(a, a[1:])]).at(0, 0, z), k=k)
    ring(R - 1.7, R + .1, 2.6, -6.4); ring(R, R + 4.4, 1.6, .8); ring(R + 3, R + 4.8, 2.4, 1.2, .3)
    for s in (-1, 1): O(box(4.6, ys - y0, 1.8, .4, 1).at(s * (R + 2.3), y0, .8))
    O(box(5.4, 7, 3.4, .6, 2).at(0, y1 - .6, 1.4)); O(box(2 * R + 12, 1.8, 9.6, .5, 2).at(0, y0 - 1.8, -1.6))
    add('room', 'sky', sheet(320, 240).at(X + 70, -20, -10, ry=-PI / 2), '#ffffff', .02)


def sash_window(w):
    y0, y1, z0, z1 = (w[k] for k in ('y0', 'y1', 'z0', 'z1')); c, W, H = (z0 + z1) / 2, z1 - z0, y1 - y0; D = 9; O = lambda g, m='satin', t=IVORY, k=.6: add('room', m, g.at(z=c, ry=-PI / 2, x=X), t, k)
    for s in (-1, 1): O(sheet(D, H).at(ry=-s * PI / 2).at(s * W / 2, y0, -D / 2), 'plaster'); O(box(4.8, H, 1.8, .4, 1).at(s * (W / 2 + 2.4), y0, .8))
    O(sheet(W, D).at(rx=PI / 2).at(0, y1, -D), 'plaster'); O(box(W + 11, 5, 2.4, .5, 2).at(0, y1, .9)); O(box(W + 12, 1.8, 13, .6, 2).at(0, y0 - 1.8, -2))
    for y, h, z in ((y0, H / 2 + 1, -5), (y0 + H / 2 - 1, H / 2 + 1, -7.2)):   # lower sash stands in front of the upper one
        for s in (-1, 1): O(box(2.6, h, 1.9, .3, 1).at(s * (W / 2 - 1.4), y, z))
        for q in (0, h - 2.4): O(box(W - 4, 2.4, 1.9, .3, 1).at(0, y + q, z))
        for s in (-1, 1): O(box(1, h, 1.1, .2, 1).at(s * W / 6, y, z))
    O(box(3.4, 1, 1.8, .3, 1).at(0, y0 + H / 2, -3.8), 'metal', BRASS, .2)
    for s in (-1, 1): O(tube([(s * 12 - 2, y0 + 2.4, -3.6), (s * 12 - 1.4, y0 + 2.4, -2.6), (s * 12 + 1.4, y0 + 2.4, -2.6), (s * 12 + 2, y0 + 2.4, -3.6)], .3, 6), 'metal', BRASS, .2)
    # Velvet to the floor on a brass pole, each held back by a cord
    x, y = X - 5.4, y1 + 12; add('room', 'metal', tube([(x, y, z0 - 17), (x, y, z1 + 17)], .8, 10), BRASS, .4)
    for z in (z0 - 17, z1 + 17): add('room', 'metal', ball(1.9, 16, 10).at(x, y - 1.9, z), BRASS, .2); add('room', 'metal', box(5, 1.1, 1.1, .3, 1).at(X - 2.6, y - .6, z - math.copysign(3, z - c)), BRASS, .2)
    for s in (-1, 1):
        h = y - 1.6; g = curtain(19, h, 7, 2.3, 8 + s); v = g.v; k = np.exp(-((v[:, 1] - 46) / 17) ** 2) * .5 + np.exp(-((v[:, 1] - 46) / 5) ** 2) * .1; v[:, 0] = v[:, 0] * (1 - k) + s * 6.4 * k * 1.5 * 1; v[:, 2] *= 1 - .3 * k
        add('room', 'velvet', g.at(x, .4, c + s * (W / 2 + 6), ry=-PI / 2), '#a84a3c', 1.2, 75)
        t = np.linspace(0, 2 * PI, 19)[:-1]; add('room', 'metal', tube([(x + math.sin(q) * 2.9, 46.6 + math.cos(q) * .8, c + s * (W / 2 + 6 + 4.8) + math.cos(q) * 5.4) for q in t], .45, 6, True), '#d0a75c', .2)
        for i in range(8): add('room', 'metal', tube([(x + math.cos(q) * 1.5, y + math.sin(q) * 1.5 - .4, c + s * (W / 2 + 6) + (i - 3.5) * 2.4) for q in np.linspace(0, 2 * PI, 11)[:-1]], .2, 4, True), BRASS, .1)


# ---------------------------------------------------------------- the staircase
NOSE = [(.35, -2), (1.2, -1.85), (1.75, -1.45), (1.95, -.8), (1.75, -.2), (1.2, .2), (.4, .35)]     # the runner round the edge of a tread: in front of the riser, over the tread
REPEAT = RISE - 2.35 + sum(math.dist(a, b) for a, b in zip(NOSE, NOSE[1:])) + TREAD + .05     # its length over one step, and so of its pattern: see 'runner' in stairs.ts
def carpet(pts, z, w=26, along='x'):
    """Runner over a line of points (along, height), one repeat of the pattern to every step, so that each looks the same."""
    p = np.array(pts, float); s = np.r_[0, np.cumsum(np.hypot(*np.diff(p, axis=0).T))]; q = sorted([float(k) for k in s] + [c for c in (k * REPEAT for k in range(1, int(s[-1] / REPEAT) + 1)) if min(abs(s - c)) > .05]); a, h = np.interp(q, s, p[:, 0]), np.interp(q, s, p[:, 1]); up = 1 if p[-1, 0] > p[0, 0] else -1
    if along == 'x': v = [(a[i], h[i], z + e * w / 2) for i in range(len(q)) for e in (-1, 1)]
    else: v = [(z + e * w / 2, h[i], a[i]) for i in range(len(q)) for e in (1, -1)]
    f, uv = [], []
    for i in range(len(q) - 1):
        k = math.floor((q[i] + q[i + 1]) / 2 / REPEAT); t = [q[i] / REPEAT - k, q[i + 1] / REPEAT - k]; f.append((2 * i, 2 * i + 1, 2 * i + 3, 2 * i + 2)[::up]); uv += [(0, t[0]), (1, t[0]), (1, t[1]), (0, t[1])][::up]
    add('stair', 'art_runner', Geo(v, f, np.array(uv)), '#ffffff', 1.4, 50)


def stairs():
    W = lambda g, c=WOOD, w=.8, **t: add('stair', 'walnut', grain(g).at(**t), c, w)
    # Each flight: face, tread with a rounded nose, runner tucked in under it, brass rod
    for d, base, z0, z1, foot, cz in ((1, 0, -57, -15.4, 14, -36), (-1, HALF, -Z, -57, FOOT, -78.5)):
        path = []; zm, zw = (z0 + z1) / 2, z1 - z0; n = 6
        for k in range(n):
            x, y0, y1 = foot + d * TREAD * k, base + RISE * k, base + RISE * (k + 1); W(box(1, RISE - 1.4, zw, 0), '#e6dcd4', .7, x=x + d * .5, y=y0, z=zm)
            path += [(x - d * .35, y0 + .35)] + [(x - d * a, y1 + b) for a, b in NOSE]
            if k < n - 1: W(box(TREAD + 1.4, 1.5, zw, .6, 2), x=x + d * (TREAD / 2 - .7), y=y1 - 1.5, z=zm)
            else: W(box(3, 1.5, zw, .6, 2), x=x + d * .1, y=y1 - 1.5, z=zm)
            r = (x - d * .75, y0 + .95); add('stair', 'metal', tube([(*r, cz - 14.4), (*r, cz + 14.4)], .36, 14), BRASS, .2)
            for s in (-1, 1): add('stair', 'metal', ball(.7, 18, 12).at(r[0], r[1] - .7, cz + s * 14.8), BRASS, .1)
        carpet(path + ([(x + d * 8, y1 + .35)] if d > 0 else [(-126, y1 + .35)]), cz)
    # Half-landing: boards, and the runner turning across them
    add('stair', 'floor', sheet(46, 85).at(107, HALF, -15, rx=-PI / 2), '#b9aa9c', 1); g = sheet(46, 85);
    carpet([(-22, HALF + .4), (-94, HALF + .4)], 103, along='z')
    # Gallery: boards, plaster below, moulded edge
    add('stair', 'floor', sheet(144, 43).at(-58, TOP, -57, rx=-PI / 2), '#b9aa9c', 1); add('stair', 'plaster', sheet(144, 43).at(-58, TOP - 8, -100, rx=PI / 2), '#f1eadb', .9)
    F = lambda poly, x0, x1, y, z, m='walnut', c=WOOD: beam(poly, (x0, y, z), (x1, y, z), m, c)
    F([(-1.4, 0), (.6, 0), (.9, 1.2), (.4, 2), (.4, 6), (1.4, 6.8), (1.8, 7.8), (1.6, 8.4), (-1.4, 8.4)], -X, 14, TOP - 8, -57); F([(-1.4, 0), (.6, 0), (1.4, .8), (1.2, 1.6), (-1.4, 1.6)], FOOT, X, HALF - 1.4, -15)
    for x in np.linspace(-118, 2, 9): add('stair', 'plaster', box(2.4, 2, 41, .4, 1).at(x, TOP - 10, -78.5), '#f1eadb', .3)
    # Closed strings, balusters and handrails. (from, to, height of the step line, balusters)
    def flight(x0, x1, line, z, n, foot=1.4, top=10.8):
        W(slab([(x0, line(x0) - 8), (x1, line(x1) - 8), (x1, line(x1) + foot), (x0, line(x0) + foot)], 1.6, .2), z=z); beam([(-1.3, 0), (1.3, 0), (1.3, .5), (.8, 1), (-.8, 1), (-1.3, .5)], (x0, line(x0) + foot - .1, z), (x1, line(x1) + foot - .1, z), 'walnut', WOOD, .5)
        for i in range(n): x = x0 + (x1 - x0) * (i + .5) / n; y = line(x) + foot + .4; add('stair', 'satin', baluster(line(x) + top - y + .5).at(x, y, z), IVORY, .35)
        beam(RAIL, (x0, line(x0) + top, z), (x1, line(x1) + top, z), 'walnut', '#fff2e6', 1)
    flight(16, 82, low, -15, 14); flight(82, 16, high, -57, 14); flight(86, 130, lambda x: HALF, -15, 9, .8, 12.8); flight(-130, 12, lambda x: TOP, -57, 28, .8, 12.8)
    for x, z, y0, y1 in ((84, -57, 48, 74), (84, -15, 48, 69), (14, -15, 0, 27), (14, -57, 88, 116)):
        W(box(4, y1 - y0 - 5.4, 4, .4, 2), x=x, y=y0, z=z); W(box(5, 1.2, 5, .4, 2), x=x, y=y1 - 5.6, z=z); W(lathe([(1.7, 0), (1.7, .3), (1.1, .55), (1.1, .8)] + [(2.1 * math.sin(t), 2.75 - 2.1 * math.cos(t)) for t in np.linspace(.6, PI, 14)[:-1]] + [(0, 4.85)], 32), '#fff2e6', x=x, y=y1 - 4.5, z=z)
        for q in range(4): W(box(2.2, max(3, y1 - y0 - 15), .5, .2, 1).at(0, 0, 2).at(ry=q * PI / 2), '#fff2e6', .3, x=x, y=y0 + 5, z=z)
    for x in (-104, -10):
        add('stair', 'satin', lathe([(3, 0), (3, 5), (2.5, 6), (2.9, 7), (2.3, 8.4), (2.5, 14), (2.35, 60), (2.1, 76), (2.7, 77), (2.1, 78), (2.3, 81), (3, 84), (3, 88)], 28).at(x, 0, -60), IVORY, 1)
    # Panelled side of the lower flight, cupboard beneath the landing, wall between the flights
    face = lambda wall, p, c='#d8cfc8': on(wall, 0, [('walnut', grain(slab(p, 1, 0).at(0, 0, -.5)), c)], 1, page='stair'); field = lambda wall, p: on(wall, 0, [('walnut', grain(slab(p, 1.0, .45)), '#fff4ea')], .7, page='stair')
    face('land', [(14, 0), (X, 0), (X, HALF), (FOOT, HALF), (14, 3)]); on('land', 72, [('walnut', grain(box(116, 5.4, 1.5, .3, 1)), WOOD)], .7, page='stair')
    for a, b in ((24, 41), (45, 62), (66, 83)): field('land', [(a, 7.6), (b, 7.6), (b, low(b) - 11), (a, max(8.4, low(a) - 11))])
    on('land', 107, [('walnut', grain(box(26, 36, 1.2, .25, 1)).at(0, 5.6, .5), '#fff4ea')] + [('walnut', grain(box(9, h, .9, .35, 1)).at(s * 5.8, y, 1), '#fff4ea') for s in (-1, 1) for y, h in ((8, 17), (28, 11))] + [('metal', ball(.9, 14, 8).at(-10.8, 22, 2), BRASS)] + [('metal', box(3, .8, .4, .1, 1).at(11, y, 1.2), BRASS) for y in (10, 35)], .7, page='stair')
    for s in (-1, 1): on('land', 107 + s * 18.4, [('walnut', grain(box(6, 34, .9, .35, 1)).at(0, 7.6, .4), '#fff4ea')], .5, page='stair')
    face('spandrel', [(14, 0), (FOOT, 0), (FOOT, high(FOOT)), (14, high(14))])     # down to the floor: cut along the steps it left a hole behind each
    # Skirting that climbs the wall with the steps
    W(slab([(14, 0), (FOOT, low(FOOT) - 8), (FOOT, low(FOOT) + 3), (14, low(14) + 3)], 1.4, .2), z=-56.3); beam([(-.8, 0), (.9, 0), (.9, .5), (.4, 1.1), (-.8, 1.1)], (14, low(14) + 2.9, -56.3), (FOOT, low(FOOT) + 2.9, -56.3), 'walnut', WOOD, .5)
    for a, b in ((18, 33), (37, 52), (56, 68)): field('spandrel', [(a, low(a) + 6), (b, low(b) + 6), (b, high(b) - 10), (a, high(a) - 10)])
    # Window seat with a buttoned cushion and two pillows; the cat who sleeps on it is not part of the room (src/cat)
    W(box(10, 7.6, 58, .3, 1), x=125, y=HALF, z=-58, w=.7); [W(box(.9, 5, 12, .35, 1), '#fff4ea', .4, x=119.8, y=HALF + 1.4, z=-58 + i * 14) for i in (-1.5, -.5, .5, 1.5)]; W(box(11, 1, 58.6, .3, 1), x=124.8, y=HALF + 7.2, z=-58)
    add('stair', 'velvet', cushion(9.8, 2.8, 57, .8, 8, .4).at(125, HALF + 8.1, -58), '#4f6f62', 1)
    for z, c, s, t in ((-81, '#b9674a', 12, (-.35, -PI / 2 + .3, .1)), (-73, '#d8b56c', 10.5, (-.45, -PI / 2 - .2, -.12))): add('stair', 'velvet', pillow(s, 4.6).at(124.6, HALF + 10.6 + s * .44, z, rx=t[0], ry=t[1], rz=t[2]), c, .7, 80)
    # Scarf dropped over the landing rail
    nx, nz = 12, 38; g = over(9, nx, nz, 112, [(-12.2, 45), (-12.7, 64.2), (-17.3, 64.2), (-17.8, 51)], .35)
    s = drape(g, [box(60, 2.4, 3.6, .9, 2).at(110, 60.8, -15), box(60, 12, 1.8, .3, 1).at(110, 48.6, -15)], frames=60, slack=.04, stiff=.4, gap=.3, mass=.5, pin=[i + (nx + 1) * 21 for i in (2, 6, 10)]); k = np.arange(len(s.v)) // (nx + 1); r = np.isin(k % 14, (1, 2, 5))[:, None]
    s.uv = s.uv * (9, 31) * 1.7; add('stair', 'wool', both(s), np.tile(np.where(r, lin('#e9d6a8'), lin('#3f6d78')), (2, 1)), .9, 80)
    for e in (0, nz):
        for i in range(nx + 1): p = s.v[e * (nx + 1) + i]; add('stair', 'wool', tube([p, p + (.1, -1, .1 * (-1) ** i), p + (.05, -2.1, 0)], .16, 3), '#e9d6a8', .1)
    # Rail the stairlift runs on
    y = lambda x: low(x) - 4 + 4.4; add('stair', 'metal', tube([(16, y(16) - .6, -18.1), (19, y(19), -18.1), (82, y(82), -18.1)], .8, 10), '#b9b4aa', .5)
    for x in (21, 35, 49, 63, 77): add('stair', 'metal', box(1.2, y(x) - (low(x) - 4), .8, .2, 1).at(x, low(x) - 4, -18.1), '#8d8a84', .2); add('stair', 'satin', box(3, .5, 2, .15, 1).at(x, low(x) - 4, -18.1), '#8d8a84', .2)


def over(w, nx, nz, x, prof, wave):
    """Cloth already folded over something: prof lists (z, height) from its front edge to its back edge, a little clear of the thing."""
    p = np.array(prof, float); L_ = np.r_[0, np.cumsum(np.hypot(*np.diff(p, axis=0).T))]
    def fn(u, v, _): q = v * L_[-1]; return (x + u, np.interp(q, L_, p[:, 1]) + .1 * math.sin(u * 1.1), np.interp(q, L_, p[:, 0]) + wave * math.sin(u * 1.3 + v * 2))
    return sheet(w, 1, nx, nz, fn)


# ---------------------------------------------------------------- the hall
def radiator(p, n, along):
    """Cast-iron column radiator, p: middle of its foot."""
    A = lambda g, w=.6: add('hall', 'satin', g.at(ry=0 if along == 'x' else PI / 2).at(*p), '#ded3bb', w); w = n * 3
    for i in range(n):
        u = -w / 2 + 1.5 + i * 3
        for q in (-1.9, 1.9): A(tube([(u, 5, q), (u, 26, q)], 1.2, 9), .5)
        for y in (3.4, 23.6): A(tube([(u, y + 2, -3.3), (u, y + 2, -2.5), (u, y + 2, 2.5), (u, y + 2, 3.3)], [.8, 1.55, 1.55, .8], 8), .5)
    for s in (-1, 1): A(box(2, 4.6, 5, .5, 1).at(s * (w / 2 - 1.5), 0, 0), .2)
    A(cyl(1.1, 1.4, 3, 12).at(w / 2 + 1.6, 5, 0), .2)


def coat(w, d, h, c, seed, lining='#3a2c26'):
    """Hanging coat: one closed cloth surface whose folds deepen towards the hem, two sleeves, a collar and buttons. Origin at the hem, front to +z."""
    r = np.random.default_rng(seed); ph = r.uniform(0, 6, 5); nu, nv = 40, 14; v, f, uv = [], [], []; S = np.array([(0, 1, 1), (.35, .9, .92), (.62, .82, .85), (.84, .84, .8), (.92, .72, .72), (.96, .42, .56), (1, .2, .42)])
    for j in range(nv + 1):
        t = j / nv; a, b = np.interp(t, S[:, 0], S[:, 1]) * w / 2, np.interp(t, S[:, 0], S[:, 2]) * d / 2; low_ = (1 - t) ** 1.3
        for i in range(nu):
            q = i / nu * 2 * PI; k = 1 + (.13 * low_ + .02) * math.sin(q * 7 + ph[0] + .6 * math.sin(q * 2 + ph[1]) + t * .7) + (.07 * low_ + .02) * math.sin(q * 13 + ph[2] - t); g = math.exp(-((q - PI / 2 + .12) / .07) ** 2) * .16 * (t < .9)
            v.append((math.cos(q) * a * k, h * t + low_ * .5 * math.sin(q * 3 + ph[3]), math.sin(q) * b * (k - g)))
    for j in range(nv):
        for i in range(nu): a, b = j * nu + i, j * nu + (i + 1) % nu; f.append((a, a + nu, b + nu, b)); uv += [(i * .8, j * h / nv), (i * .8, (j + 1) * h / nv), ((i + 1) * .8, (j + 1) * h / nv), ((i + 1) * .8, j * h / nv)]
    out = [('velvet', Geo(v, f, np.array(uv)), c), ('matte', Geo([v[i] for i in range(nu)], [tuple(range(nu))]).at(0, .4, 0), lining)]
    for s in (-1, 1):
        n = 13; p = [(s * (w * .37 + 1.5 * math.sin(k * 1.5)), h * (.88 - .5 * k), 1.0 + 1.2 * k + .25 * math.sin(k * 9 + ph[4])) for k in np.linspace(0, 1, n)]; rr = [1.9 - .45 * k + .16 * math.sin(k * 23 + ph[1]) for k in np.linspace(0, 1, n)]
        out.append(('velvet', tube(p, rr, 12), c)); out.append(('velvet', tube([(s * .4, h * .97, 1.6), (s * 1.8, h * .93, 2.3), (s * 1.6, h * .84, 2.6), (s * .5, h * .74, 2.9)], [.5, .95, .9, .3], 8), c))
    out += [('gloss', cyl(.42, .42, .3, 10).at(.9, h * y, d / 2 * .84 + .3, rx=PI / 2), '#2a1f18') for y in (.42, .54, .66)]; out.append(('metal', tube([(0, h * .99, 0), (0, h + 1.6, -.6), (0, h + 2.2, -1.6)], .2, 5), BRASS)); return out


def hall_things():
    F = lambda g, c=WOOD, m='walnut', w=.8, **t: add('hall', m, (grain(g) if m in ('walnut', 'oak') else g).at(**t), c, w); r = np.random.default_rng(8)
    # Grandfather clock. The case is hollow behind its long window: the pendulum in there is a mover.
    C = lambda g, c=WOOD, m='walnut', w=.8: F(g.at(ry=PI / 2), c, m, w, x=-122, z=38)
    C(box(25, 14, 16, .5, 2)); C(box(25.4, 2, 16.6, .7, 2).at(0, 13.4, 0)); C(box(16, 8, 1, .4, 1).at(0, 3.4, 8), '#fff2e6')
    for s in (-1, 1): C(box(3.6, 46, 15.6, .4, 2).at(s * 10.7, 15, 0)); C(lathe([(1.1, 0), (1.1, 2), (.8, 2.6), (.8, 42), (1.1, 42.6), (1.1, 45)], 14).at(s * 10.7, 15.4, 7.4), '#fff2e6', w=.4)
    C(box(18, 46, 1, 0).at(0, 15, -7), '#a5968a'); C(box(18.2, 3.4, 1.4, .4, 1).at(0, 15.2, 7)); C(box(18.2, 3.4, 1.4, .4, 1).at(0, 57.4, 7))
    for s in (-1, 1): C(box(2, 40, 1.2, .3, 1).at(s * 8, 18, 7.2))
    for s, h in ((-3.6, 14), (3.6, 21)): C(cyl(1.6, 1.6, 10, 18).at(s, 16 + h, -3.4), BRASS, 'metal', .3); C(tube([(s, 26 + h, -3.4), (s, 61, -3.4)], .14, 4), '#8a7a50', 'metal', .1)
    C(box(25, 2.4, 16, .7, 2).at(0, 60, 0)); C(box(24, 21, 14.6, .5, 2).at(0, 62, 0)); C(box(25.6, 1.8, 16, .6, 2).at(0, 82, 0))
    n = [(-11.6, 0), (11.6, 0), (11.6, 4), (9.8, 7.4), (6.6, 8.6), (4, 7.8), (2.6, 5), (-2.6, 5), (-4, 7.8), (-6.6, 8.6), (-9.8, 7.4), (-11.6, 4)]; C(slab(n, 12, .4).at(0, 83.6, 0)); C(ball(1.6, 16, 10).at(0, 88.4, 5), BRASS, 'metal', .2); [C(ball(1.1, 14, 8).at(s * 10.4, 91.4, 4), BRASS, 'metal', .2) for s in (-1, 1)]
    C(sheet(15.4, 19.2).at(0, 62.7, 7.5), '#ffffff', 'art_clockface', .7)
    for s in (-1, 1): C(box(2, 19.6, 1.4, .4, 1).at(s * 8.7, 62.4, 7.8)); C(lathe([(.9, 0), (.9, 1), (.6, 1.6), (.6, 17), (.9, 17.6), (.9, 19)], 12).at(s * 11.2, 62.6, 7.4), BRASS, 'metal', .2)
    hy = 62.7 + 19.2 * 250 / 640
    for a, l, w_ in ((-.95, 4, .55), (.72, 6, .4)): C(slab([(-w_ / 2, -1), (w_ / 2, -1), (w_ * .8, l * .6), (0, l), (-w_ * .8, l * .6)], .14, 0).at(0, hy, 7.8, rz=-a), '#1d1713', 'satin', .1)
    C(ball(.5, 10, 6).at(0, hy - .5, 7.8), BRASS, 'metal', .1)
    # Telephone table with a drawer, lamp, telephone and address book; a round mirror above
    F(box(14, 2.2, 44, .6, 3), w=1.2, x=-123, y=34.8, z=-20); F(box(11, 5, 39, .3, 1), x=-123, y=30, z=-20); F(box(.8, 3.6, 16, .3, 1), '#fff2e6', x=-117.3, y=30.7, z=-20); F(ball(.8, 12, 8), BRASS, 'metal', .2, x=-116.6, y=31.8, z=-20)
    for a in (-1, 1):
        for b in (-1, 1): F(lathe([(.6, 0), (1.1, .6), (.7, 1.6), (.8, 8), (1.4, 20), (.9, 22), (1.5, 24), (1.5, 31)], 14), w=.4, x=-123 + a * 4.8, z=-20 + b * 19.2)
        F(box(11, 2.6, 1.2, .3, 1), w=.3, x=-123, y=10, z=-20 + a * 19.2)
    F(box(1.2, 1.4, 38, .3, 1), w=.4, x=-123, y=10.6, z=-20)
    F(lathe([(0, 0), (3, 0), (3.2, .5), (1.6, 1.4), (2.6, 4), (3.1, 6.4), (2.2, 9), (1, 10.4), (.8, 13)], 32), '#3f6d78', 'china', x=-123, y=37, z=-33); F(lathe([(2.7, .9), (3.3, .5), (3.4, 0)], 32), BRASS, 'metal', .2, x=-123, y=37, z=-33)
    s = lathe([(6.3, 0), (6.5, .3), (5.9, 4), (4.6, 8.4), (3.6, 10.6), (3.4, 10.7)], 40); k = np.arctan2(s.v[:, 2], s.v[:, 0]); s.v[:, [0, 2]] *= (1 + .012 * np.cos(k * 20))[:, None]; F(s, '#ffd9a0', 'glow', .2, x=-123, y=49, z=-33); F(lathe([(0, 6), (5.7, .6)], 28), '#ffe6bc', 'glow', .1, x=-123, y=49, z=-33)
    for i in range(20): a = i * PI / 10; F(tube([(-123 + math.cos(a) * 6.4, 49.1, -33 + math.sin(a) * 6.4), (-123 + math.cos(a) * 6.3, 47.7, -33 + math.sin(a) * 6.3)], .18, 4), '#b9674a', 'wool', .05)
    tel = [('gloss', slab([(-4, 0), (4, 0), (4, 1.4), (1.6, 5), (-2, 5.4), (-4, 4)], 9, .5), '#1d1b1b'), ('metal', cyl(2.6, 2.6, .4, 26).at(1.6, 3.4, 0, rz=-.98), '#d8d2c2'), ('gloss', cyl(1.2, 1.2, .6, 18).at(1.7, 3.5, 0, rz=-.98), '#f2ead8')]
    tel += [('matte', cyl(.42, .42, .1, 10, 0).at(math.cos(a) * 1.9, .42, math.sin(a) * 1.9).at(1.6, 3.4, 0, rz=-.98), '#26231f') for a in np.linspace(.4, 5.4, 10)] + [('gloss', box(1.2, 1.6, 1, .3, 1).at(-1.6, 5, q * 2.6), '#1d1b1b') for q in (-1, 1)]
    tel += [('gloss', tube([(-1.6, 6.4, -4.2), (-1.6, 7.3, -2.6), (-1.6, 7.5, 0), (-1.6, 7.3, 2.6), (-1.6, 6.4, 4.2)], [.9, .75, .7, .75, .9], 12), '#1d1b1b')] + [('gloss', cyl(1.5, 1.2, 1.3, 18).at(-1.6, 5.4, q * 4.3), '#1d1b1b') for q in (-1, 1)] + [('rubber', tube([(-4 - .8 * math.sin(i * .2) + .35 * math.cos(i * 1.4), .5 + .35 * math.sin(i * 1.4), 3 - i * .1) for i in range(60)], .14, 4), '#1d1b1b')]
    put('hall', tel, .7, x=-122.6, y=37, z=-15, ry=.12); F(box(6, 1, 8, .2, 1), '#8a2f2a', 'satin', x=-121, y=37, z=-3); F(box(5.6, .7, 7.8, 0), '#efe4cc', 'matte', .2, x=-120.7, y=37.15, z=-3)
    on('x-', -20, [('mirror', lathe([(11.6, .3), (11.4, .5), (0, .5)], 48).at(rx=PI / 2).at(0, 68, 0), '#dfe2e0'), ('metal', lathe([(11.2, .4), (11.6, 1.2), (12.6, 1.6), (13.6, 2.4), (14.6, 1.8), (15, .4), (15, 0)][::-1], 48).at(rx=PI / 2).at(0, 68, 0), '#b8924a')] + [('metal', ball(.9, 6, 4).at(math.cos(a) * 13.7, 67.1 + math.sin(a) * 13.7, 1.9), '#b8924a') for a in np.linspace(0, 2 * PI, 25)[:-1]], .5, page='hall')
    # Radiators; the front one has a shelf with dried honesty, letters and a dish of keys
    radiator((0, 0, 95), 20, 'x'); radiator((125.5, 0, 40), 16, 'z'); F(box(68, 2, 11, .6, 3), w=1.2, x=0, y=30, z=94); [F(slab([(0, 0), (0, -6), (1.4, -6), (7, -1.4), (7, 0)], 1.4, .2).at(ry=PI / 2), w=.2, x=s * 27, y=30, z=99.6) for s in (-1, 1)]
    F(lathe([(0, 0), (2, 0), (2.2, .4), (3.6, 4), (3.7, 6.6), (2.6, 9.4), (1.7, 11), (1.9, 12.4), (2.3, 13), (1.9, 12.8), (1.4, 11), (0, 9)], 34), '#d9cfb6', 'china', x=-20, y=32, z=94)
    for i in range(12):
        a, t = i * 2.4, .1 + .3 * r.random(); h = r.uniform(9, 16); p = np.array((-20, 43, 94.)); q = p + np.array((math.sin(a) * math.sin(t), math.cos(t), math.cos(a) * math.sin(t) * .5)) * h; F(tube([p, (p + q) / 2 + (0, .5, 0), q], .12, 4), '#8a7448', 'matte', .1)
        for j in range(5): b = q - (q - p) * (j * .11) + r.uniform(-1.1, 1.1, 3); g = Geo([(math.cos(e) * 1.05, math.sin(e) * .85, 0) for e in np.linspace(0, 2 * PI, 11)[:-1]], [tuple(range(10))]); F(g, ('#efe3c4', '#e6d2a4', '#d9a86c')[j % 3], 'leaf', .1, x=b[0], y=b[1], z=min(b[2], 97), rx=r.uniform(-.6, .6), ry=r.uniform(0, 6))
    for i, (x, a) in enumerate(((6, .2), (7, -.12), (5, .4))): F(box(8.6, .14, 5.4, 0), ('#f6efdd', '#dfe3e0', '#efe0c0')[i], 'matte', .3, x=x, y=32 + i * .14, z=93.4, ry=a)
    F(lathe([(0, 0), (1.6, 0), (3, 1.2), (3.4, 1.9), (3.2, 1.9), (2.6, 1.2), (0, .5)], 26), '#7fa0a0', 'china', .4, x=20, y=32, z=93.4)
    for i in range(3): F(tube([(math.cos(t) * .55, 0, math.sin(t) * .55) for t in np.linspace(0, 2 * PI, 9)[:-1]], .14, 4, True), BRASS, 'metal', .1, x=20 + i * .5, y=33 + i * .1, z=93.4 + i * .3, rx=.3 * i); F(box(.4, .16, 2, 0), BRASS, 'metal', .1, x=20.6 + i * .3, y=33 + i * .12, z=94.8, ry=i * .6)
    # Coat stand: bentwood, three coats and two hats
    sx, sz = 108, 82
    F(lathe([(1.4, 2), (1.5, 4), (1.1, 6), (1.15, 40), (.95, 80), (1.3, 82), (.9, 84), (1.4, 86.4), (.8, 87.6), (0, 88)], 18), w=.8, x=sx, z=sz)
    for i in range(4): a = i * PI / 2 + .5; ca, sa = math.cos(a), math.sin(a); F(tube([(sx + ca * q, y, sz + sa * q) for q, y in ((1, 9), (2.6, 5), (5, 2.6), (7.4, 1), (7.8, .6))], .75, 8), w=.3); F(tube([(sx + ca * q, y, sz + sa * q) for q, y in ((.8, 78), (3, 77), (5, 79.6), (5.4, 82), (4.6, 83.4))], .5, 8), w=.3)
    for i, (a, c, w_, h) in enumerate(((2.9, '#642c28', 14, 40), (4.5, '#5a6b57', 13, 34), (.75, '#c39a55', 12.5, 31))): put('hall', coat(w_, 7, h, c, 3 + i), .9, x=sx + math.sin(a) * 4.4, y=81 - h, z=sz + math.cos(a) * 4.4, ry=a)
    F(lathe([(0, 3.4), (2.2, 3.3), (2.9, 2.6), (3.1, .4), (4.2, .1), (6.2, .5), (6.3, .3), (4.2, -.2), (3, 0)][::-1], 36), '#e0c48a', 'linen', .5, x=sx + 3.6, y=82.6, z=sz - 3.8, rx=.35, rz=-.4); F(lathe([(3, .1), (3.16, .3), (3.1, 1.3), (2.98, 1.3)], 36), '#8a2f2a', 'satin', .1, x=sx + 3.6, y=82.6, z=sz - 3.8, rx=.35, rz=-.4)
    # Umbrella stand
    F(lathe([(0, 0), (4.6, 0), (4.9, .6), (4.5, 1.4), (4.9, 9), (5.1, 17), (5.4, 18), (5.2, 18.4), (4.6, 17.6), (4.4, 2), (0, 1.6)], 36), '#e6e2d4', 'china', x=-54, z=91); F(lathe([(4.97, 8.5), (5.02, 9), (5.03, 12), (4.99, 12.4)], 36), '#35558c', 'china', .3, x=-54, z=91)
    for i, (c, a) in enumerate((('#2c2f3a', .4), ('#8a2f2a', 2.6), ('#4d6a50', 4.6))):
        g = lathe([(.2, 0), (.5, 1), (1.7, 13), (1.2, 17), (.4, 19)], 24); k = np.arctan2(g.v[:, 2], g.v[:, 0]); g.v[:, [0, 2]] *= (1 + .16 * np.sin(k * 8 + g.v[:, 1] * .25))[:, None]; t = dict(x=-54 + math.cos(a) * 1.1, y=1.8, z=91 + math.sin(a) * 1.1, rx=.06 * math.sin(a), rz=-.06 * math.cos(a)); F(g, c, 'velvet', .5, **t); F(tube([(0, 18.6, 0), (0, 22.4, 0), (.5, 23.9, 0), (1.5, 24.3, 0), (2.4, 23.5, 0), (2.5, 22.4, 0)], .42, 8), '#d9b98a', 'oak', .2, **t)
    settle(); plant(r); grate(); rug()
    # Boots by the settle, a dog lead, post on the mat, darts that did not make it
    for x, z, a in ((-20, -90, .1), (-14.6, -91, -.2)):
        b = blob([((0, 1.7, 2.2), (1.9, 1.7, 3.6), 0), ((0, 1.6, -1.4), (1.8, 1.7, 1.9), 0)] + [((0, 3 + i * 1.7, -1.2 + .05 * i), (1.75 + .05 * i, 1.5, 1.95), 0) for i in range(6)], .33, 5, 650); put('hall', [('gloss', b, np.where((b.v[:, 1] > 11.6)[:, None], lin('#d9cfb6'), lin('#2f5a44'))), ('matte', cyl(1.7, 1.7, .1, 18, 0).at(0, 12.95, -.95), '#171412'), ('rubber', box(3.4, .7, 8.6, .3, 1).at(0, 0, .8), '#c9a566')], .8, x=x, z=z, ry=a)
    F(ball(2.6, 20, 12), '#c8d24a', 'wool', .4, x=-34, z=78); F(ball(2.9, 20, 12), '#a8372c', 'rubber', .4, x=52, z=22)
    for x, z, a, c in ((-88, 80, .3, '#f6efdd'), (-80, 78, -.5, '#efe0c0'), (-74, 84, 1.1, '#dfe3e0')): F(box(9, .14, 5.6, 0), c, 'matte', .3, x=x, y=1.36 if z > 80 else .05, z=z, ry=a)
    for x, y, z, a, c in ((44, .9, 62, 2.4, '#fdf8ec'), (-30, .9, -34, .7, '#e9b64f'), (-116, .9, -60, 1.4, '#7fb0bd'), (100, 48.9, -30, -.7, '#fdf8ec'), (-40, 97.2, -92, 1.9, '#fdf8ec')): paperplane('hall', c, x=x, y=y, z=z, ry=a)


def settle():
    """Oak settle under the harbour picture, with a cushion, a knitted throw and a hat box beside it."""
    F = lambda g, c='#e2c39a', m='oak', w=.8, **t: add('hall', m, (grain(g) if m == 'oak' else g).at(**t), c, w); x0, z0 = -52, -93
    F(box(40, 1.8, 13, .5, 3), w=1.2, x=x0, y=13.2, z=z0); F(box(36, 10, 10, .3, 1), w=.7, x=x0, y=3, z=z0)
    for s in (-1, 1): F(box(2.4, 26, 2.4, .4, 2), x=x0 + s * 18.6, z=z0 + 5); F(box(2.4, 39, 2.4, .4, 2), x=x0 + s * 18.6, z=z0 - 5); F(box(2.6, 1.8, 13, .7, 3), x=x0 + s * 18.6, y=24.6, z=z0)
    for i in range(3): F(box(10.4, 16, 1, .4, 1), '#efd3ac', x=x0 + (i - 1) * 11.8, y=18.4, z=z0 - 4.8); F(box(9, 6, .8, .3, 1), '#efd3ac', w=.4, x=x0 + (i - 1) * 11.8, y=5, z=z0 + 5)
    for y, h in ((15, 2.8), (35.2, 3.4)): F(box(35, h, 2, .4, 2), x=x0, y=y, z=z0 - 5)
    F(cushion(33, 2.4, 11, .7, 8, .5), '#8a3a34', 'velvet', 1, x=x0, y=14.9, z=z0 + .2); F(pillow(11, 4.4), '#4f6f62', 'velvet', .7, x=x0 - 12.6, y=22, z=z0 - 1.6, rx=-.35, ry=.35, rz=.08)
    nx, nz = 20, 48; g = over(15, nx, nz, x0 + 9.4, [(-84.6, 7), (-85.4, 18.6), (-95.2, 19.2), (-96, 40.4), (-99.2, 40.4)], .3)   # thrown over the back, down across the seat
    t = drape(g, [box(36, 21, 2.6, .8, 3).at(x0, 18, z0 - 5), box(36, 17.4, 13, .8, 3).at(x0, 0, z0), box(36, 2.4, 11, .7, 2).at(x0, 15.4, z0 + .2)], frames=60, slack=.04, stiff=.9, gap=.3, mass=.5, pin=[i + (nx + 1) * nz for i in range(0, nx + 1, 4)]); i, j = np.arange(len(t.v)) % (nx + 1), np.arange(len(t.v)) // (nx + 1); c = np.array([lin(q) for q in ('#e9d9b4', '#c1663f', '#7f8f5c', '#d8a94c')])[(i // 5 + j // 5 * 2) % 4]
    t.uv = t.uv * (15, 40) * 1.5; add('hall', 'wool', both(t), np.tile(c, (2, 1)), 1.2, 80)


def plant(r):
    """Boston fern on a turned stand: every frond has its own leaflets."""
    x0, z0 = -118, 82; F = lambda g, c=WOOD, m='walnut', w=.7, **t: add('hall', m, g.at(**t), c, w)
    F(lathe([(0, 17), (1.2, 17), (1.6, 14), (1, 11), (1.4, 5), (2, 3)][::-1], 18), x=x0, z=z0); F(lathe([(0, 17), (5.6, 17), (6, 17.5), (6, 18.4), (5.6, 19), (0, 19)], 32), x=x0, z=z0)
    for k in range(3): a = k * 2.09; F(tube([(x0 + math.cos(a) * q, y, z0 + math.sin(a) * q) for q, y in ((.8, 6), (2.6, 4.4), (4.4, 1.6), (5.8, .7))], .8, 8), w=.2)
    F(lathe([(0, 0), (4, 0), (4.3, .5), (5.4, 6.6), (5.7, 7), (5.7, 8.2), (5.1, 8.2), (5, 7), (0, 6.8)], 32), '#3f6d78', 'china', x=x0, y=19, z=z0)
    for i in range(34):
        a = i * 2.4 + r.uniform(-.2, .2); up = 1 - i / 34; L_ = r.uniform(9, 13) * (.75 + .25 * (1 - up)); t0 = .15 + 1.0 * (1 - up); n = 13; p = [np.array((0, 0, 0.))]; e = t0
        for k in range(n): e += (.16 - .05 * up) * (.5 + k / n); p.append(p[-1] + np.array((math.sin(e), math.cos(e), 0)) * L_ / n)
        p = np.array(p); v, f = [], []
        for k in range(1, n + 1):
            d = p[k] - p[k - 1]; w = 2.1 * math.sin(PI * min(1, (k / n) ** .7 * .93 + .07)) + .15
            for s in (-1, 1): q = len(v); b = p[k - 1]; v += [b, b + d * .55 + (0, .15, s * w * .5), b + d * .9 + (0, -.12 * w, s * w), b + d * .95 + (0, .02, s * w * .35)]; f.append((q, q + 1, q + 2, q + 3)[::s])
        F(Geo(np.array(v), f, np.zeros((len(f) * 4, 2))), ('#5f8a45', '#4d7a3c', '#7a9c50', '#6b8f48')[i % 4], 'leaf', .35, x=x0, y=26.6, z=z0, ry=a)


def grate():
    """Cast-iron floor register over the warm-air duct."""
    x0, z0, w, d = -87, 25, 46, 58; F = lambda g, c=IRON, m='satin', k=.4, **t: add('hall', m, g.at(**t), c, k); F(box(w, .3, d, 0), '#0d0b0a', 'matte', .1, x=x0, y=-.1, z=z0)
    for s in (-1, 1): F(box(w + 6, .9, 3.2, .35, 1), x=x0, z=z0 + s * (d / 2 + 1.4)); F(box(3.2, .9, d, .35, 1), x=x0 + s * (w / 2 + 1.4), z=z0)
    for i in range(1, 4): F(box(1.6, .8, d, .25, 1), x=x0 - w / 2 + i * w / 4, z=z0)
    for j in range(1, 5): F(box(w, .8, 1.6, .25, 1), x=x0, z=z0 - d / 2 + j * d / 5)
    for i in range(4):
        for j in range(5):
            c = (x0 - w / 2 + (i + .5) * w / 4, z0 - d / 2 + (j + .5) * d / 5); ring = lambda q, n: tube([(math.cos(t) * q, 0, math.sin(t) * q) for t in np.linspace(0, 2 * PI, n + 1)[:-1]], .42, 4, True); F(ring(4.6, 14), k=.2, x=c[0], y=.5, z=c[1]); F(ring(1.7, 8), k=.1, x=c[0], y=.5, z=c[1])
            for k in range(8): a = k * PI / 4; F(box(3.2 if k % 2 else 3.0, .6, .7, 0).at(3.2 if k % 2 == 0 else 6.2, .2, 0).at(ry=a), k=.05, x=c[0], z=c[1]) if k % 2 == 0 else F(box(2.6, .6, .7, 0).at(5.8, .2, 0).at(ry=a), k=.05, x=c[0], z=c[1])
    for a in (-1, 1):
        for b in (-1, 1): F(ball(.7, 10, 6, .5), BRASS, 'metal', .05, x=x0 + a * (w / 2 + 1.4), y=.8, z=z0 + b * (d / 2 + 1.4))


def rug():
    x0, z0, w, d = 2, 30, 100, 69; nx, nz = 18, 12; g = sheet(w, d, nx, nz).at(0, 0, d / 2, rx=-PI / 2); v = g.v; v[:, 1] = .55 + .16 * np.sin(v[:, 0] * .11 + 1) * np.sin(v[:, 2] * .13) + .9 * np.exp(-((v[:, 0] + v[:, 2] * .3 - 34) / 2.4) ** 2) * np.exp(-((v[:, 2] - 30) / 12) ** 2)
    add('hall', 'art_hallrug', g.at(x0, 0, z0, ry=.03), '#ffffff', 2.2, 80); add('hall', 'wool', box(w + .5, .3, d + .5, .1, 1).at(x0, 0, z0, ry=.03), '#3a3040', .3)
    for s in (-1, 1):
        for i, z in enumerate(np.linspace(-d / 2 + .5, d / 2 - .5, 46)): add('hall', 'wool', tube([(s * w / 2, .4, z), (s * (w / 2 + 1.4), .3, z + .2), (s * (w / 2 + 2.8), .15, z + .15 * (i % 3 - 1))], .24, 3).at(x0, 0, z0, ry=.03), '#e6d8b4', .1)


# ---------------------------------------------------------------- what moves, each round its own pivot
def movers(L):
    T = {m['id']: m for m in L['movers']}; y0, h = T['lantern']['tip'][1], T['lantern']['h']
    # Six-sided brass hall lantern on a long chain
    A = lambda m, g, c=BRASS, **t: add('lantern', m, g.at(0, y0, 0).at(**t), c); hexa = lambda r, y: [(math.cos(k * PI / 3) * r, y, math.sin(k * PI / 3) * r) for k in range(6)]; ring = lambda r, y, q=.5: tube([(r * math.cos(t), y, r * math.sin(t)) for t in np.linspace(0, 2 * PI, 37)[:-1]], q, 7, True)
    A('metal', lathe([(0, 0), (.7, .3), (1.1, 1.2), (.5, 2.2), (2.6, 3), (7.2, 3.6), (7.4, 4.4), (0, 4.8)], 6)); A('metal', lathe([(7.4, 18.6), (7.8, 19.4), (5.4, 20.8), (3.2, 22.6), (2.4, 24.4), (0, 24.8)], 6)); A('metal', ball(1.1, 14, 8).at(0, 24.4, 0))
    for (x, y, z), (a, _, b) in zip(hexa(7, 4), hexa(8.4, 18.8)): A('metal', tube([(x, 4, z), (a * .84, 19, b * .84)], .42, 8)); A('metal', tube([(a * .86, 19.4, b * .86), (a * .98, 20.4, b * .98), (a * .94, 21.6, b * .94)], .3, 6))
    A('metal', ring(7.0, 11.6, .2)); A('satin', cyl(.7, .7, 1, 10).at(0, 4.6, 0), '#efe6d2')
    for k in range(3): a = k * 2.09; p = (math.cos(a) * 2.6, 6.2, math.sin(a) * 2.6); A('metal', tube([(0, 5, 0), (p[0] * .6, 5, p[2] * .6), p], .28, 6)); A('metal', lathe([(0, 0), (1.3, .5), (1.4, .9), (0, .9)], 14).at(*p)); A('satin', cyl(.62, .62, 4, 10).at(p[0], 7, p[2]), '#f3ead2'); A('glow', lathe([(0, 0), (.55, .6), (.68, 1.4), (.35, 2.6), (0, 3.4)], 10).at(p[0], 11, p[2]), '#ffd9a0')
    top = -y0 - 24.8; n = int((top - 7) / 2.9)
    for i in range(n): g = tube([(math.cos(t) * .85, math.sin(t) * 1.75, 0) for t in np.linspace(0, 2 * PI, 11)[:-1]], .24, 5, True); A('metal', g.at(0, 24.8 + 1.7 + i * 2.9, 0, ry=i * PI / 2))
    # Stairlift, going up and down with an old bear in the seat. It rides the rail beside the banister.
    S = lambda m, g, c, **t: add('stairlift', m, g.at(**t), c)
    S('satin', box(7, 3.4, 2.2, .7, 2), '#d9cfb8', y=2.8, z=3); S('satin', box(3.4, 3.2, 3, .6, 2), '#d9cfb8', y=5, z=1.4); S('satin', box(8, .7, 4.4, .25, 2), '#4a4541', y=4.3, z=-2.8); S('satin', box(1.6, 3.6, 1, .3, 1), '#4a4541', y=4.6, z=-.6)
    S('velvet', cushion(8.4, 2, 6.8, .8, 6, .4), '#8a3a34', y=7.9, z=-.6); S('velvet', cushion(8.4, 1.8, 8, .8, 6, .5).at(0, -.9, 0).at(rx=PI / 2 - .12), '#8a3a34', y=13, z=3.2); S('satin', box(9, 9, .8, .35, 2), '#d9cfb8', y=8, z=4.4)
    for s in (-1, 1): S('satin', box(1.1, .9, 6, .4, 2), '#4a4541', x=s * 4.4, y=11.6, z=.4); S('satin', box(.9, 3.4, 1, .3, 1), '#d9cfb8', x=s * 4.4, y=8.4, z=2.6)
    S('gloss', ball(.45, 10, 6), '#c4392f', x=-4.4, y=12.3, z=-2)
    P = [((0, 2.2, 0), (1.9, 2.3, 1.7), 0), ((0, 5.5, -.2), (1.7, 1.55, 1.5), 0), ((0, 5.1, -1.6), (.8, .65, .6), 0)] + [p for s in (-1, 1) for p in (((s * 1.35, 6.9, 0), (.65, .65, .4), 0), ((s * 1.9, 3, -.8), (.65, 1.5, .7), s * .5), ((s * 1.2, .8, -2.2), (.8, .8, 1.8), 0))]
    b = blob(P, .28, 5, 1700); put('stairlift', [('velvet', b, np.where(((b.v[:, 2] < -1.75) & (b.v[:, 1] > 4.2) | (b.v[:, 2] < -3.4))[:, None], lin('#e9cfa0'), lin('#b98a4e')))] + [('gloss', ball(.2, 8, 6).at(s * .65, 5.7, -1.6), '#14100d') for s in (-1, 1)] + [('gloss', ball(.24, 8, 6).at(0, 5.2, -2.2), '#2a1a12'), ('satin', tube([(1.5 * math.cos(t), 4.15, -.1 + 1.45 * math.sin(t)) for t in np.linspace(0, 2 * PI, 17)[:-1]], .32, 6, True), '#3f6d78')], y=9.6, z=.6)
    # Pendulum
    D = lambda m, g, c=BRASS: add('pendulum', m, g, c); D('metal', tube([(0, 0, 0), (0, -37, 0)], .3, 6)); D('metal', lathe([(0, -.5), (3, -.4), (3.7, 0), (3, .4), (0, .6)], 34).at(rz=-PI / 2).at(0, -39, 0)); D('metal', cyl(.5, .5, 2.4, 10).at(0, -45, 0))


def build(L):
    VIEWS[7:] = lap_views(L); pictures()
    shell(L); stairs(); hall_things(); movers(L)
