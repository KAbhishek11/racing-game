"""The cup of the results screen, in gold, silver and bronze: tools/blend.sh tools/blender/trophy.py [size] [samples] [folder]
A turned cup with a fluted bowl, cast handles and a star on a medallion, on a walnut plinth, in a small photo studio. Only the pictures go into the game (public/trophy)."""
import bpy, math, sys, os
from mathutils import Vector
a = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
SIZE, SAMPLES = int(a[0]) if a else 640, int(a[1]) if len(a) > 1 else 256
OUT = os.path.abspath(a[2] if len(a) > 2 else 'public/trophy'); os.makedirs(OUT, exist_ok=True)
METALS = {'gold': ((1.0, .61, .13), .13), 'silver': ((.90, .93, .98), .13), 'bronze': ((.84, .40, .19), .19)}
bpy.ops.wm.read_factory_settings(use_empty=True); S = bpy.context.scene

def material(name, color, metal, rough, coat=0):
    m = bpy.data.materials.new(name); m.use_nodes = True; b = m.node_tree.nodes['Principled BSDF']
    for k, v in {'Base Color': (*color, 1), 'Metallic': metal, 'Roughness': rough, 'Coat Weight': coat, 'Coat Roughness': .08}.items(): b.inputs[k].default_value = v
    return m, b
metal, metal_b = material('metal', (1, 1, 1), 1, .13)
satin, satin_b = material('satin', (1, 1, 1), 1, .34)
wood, wood_b = material('walnut', (.09, .03, .014), 0, .4, .7)
n, l = wood.node_tree.nodes, wood.node_tree.links
co, mp, tex, ramp = n.new('ShaderNodeTexCoord'), n.new('ShaderNodeMapping'), n.new('ShaderNodeTexNoise'), n.new('ShaderNodeValToRGB')
mp.inputs['Scale'].default_value = (1.2, 1.2, 14); tex.inputs['Scale'].default_value = 2.4; tex.inputs['Detail'].default_value = 7
ramp.color_ramp.elements[0].position, ramp.color_ramp.elements[1].position = .35, .68
ramp.color_ramp.elements[0].color, ramp.color_ramp.elements[1].color = (.035, .011, .006, 1), (.21, .075, .03, 1)
l.new(co.outputs['Object'], mp.inputs[0]); l.new(mp.outputs[0], tex.inputs[0]); l.new(tex.outputs[0], ramp.inputs[0]); l.new(ramp.outputs[0], wood_b.inputs['Base Color'])

def smooth(pts, steps=10):
    """A soft line through the points; a point given twice stays a corner."""
    out = []
    for i in range(len(pts) - 1):
        p = [Vector(pts[max(0, min(len(pts) - 1, i + k))]) for k in (-1, 0, 1, 2)]
        if (p[2] - p[1]).length < 1e-6: continue
        for s in range(steps):
            t = s / steps; out.append(.5 * (2 * p[1] + (p[2] - p[0]) * t + (2 * p[0] - 5 * p[1] + 4 * p[2] - p[3]) * t * t + (3 * p[1] - p[0] - 3 * p[2] + p[3]) * t ** 3))
    return out + [Vector(pts[-1])]
def mesh(name, v, f, mat, flat=False):
    d = bpy.data.meshes.new(name); d.from_pydata(v, [], f); d.materials.append(mat); o = bpy.data.objects.new(name, d); S.collection.objects.link(o)
    for p in d.polygons: p.use_smooth = not flat
    return o
def lathe(name, line, mat, flutes=None, seg=288):
    v, f = [], []
    for r, z in line:
        for k in range(seg):
            t = 2 * math.pi * k / seg; q = r * (1 + flutes(t, z)) if flutes else r; v.append((q * math.sin(t), -q * math.cos(t), z))
    for i in range(len(line) - 1):
        for k in range(seg): j = (k + 1) % seg; f.append((i * seg + k, i * seg + j, (i + 1) * seg + j, (i + 1) * seg + k))
    return mesh(name, v, f, mat)
def tube(name, pts, radius, mat, closed=False):
    c = bpy.data.curves.new(name, 'CURVE'); c.dimensions = '3D'; c.bevel_depth = 1; c.bevel_resolution = 10; s = c.splines.new('POLY'); s.points.add(len(pts) - 1); s.use_cyclic_u = closed; s.use_smooth = True
    for i, p in enumerate(pts): s.points[i].co = (*p, 1); s.points[i].radius = radius(i / (len(pts) - 1))
    c.use_fill_caps = True; c.materials.append(mat); o = bpy.data.objects.new(name, c); S.collection.objects.link(o)

# the plinth, a metal band round it, and the cup
lathe('plinth', smooth([(0, 0), (.93, 0), (.93, 0), (.96, .03), (.96, .12), (.93, .16), (.86, .18), (.86, .18), (.82, .55), (.82, .55), (.79, .6), (.74, .61), (0, .61)], 6), wood)
OUTER = [(.0, .61), (.66, .61), (.66, .61), (.69, .64), (.68, .69), (.62, .72), (.62, .72), (.44, .79), (.25, .9), (.155, 1.05), (.15, 1.1), (.15, 1.1), (.25, 1.13), (.275, 1.18), (.25, 1.23), (.15, 1.26), (.15, 1.26), (.15, 1.31), (.24, 1.37), (.24, 1.37),
         (.5, 1.5), (.7, 1.72), (.81, 2.0), (.855, 2.3), (.875, 2.6), (.90, 2.85), (.96, 3.03), (1.03, 3.12)]
def bowl(z):
    line = smooth(OUTER); return next(p.x + (q.x - p.x) * (z - p.y) / (q.y - p.y) for p, q in zip(line, line[1:]) if p.y >= 1.4 and p.y <= z <= q.y)
def flutes(t, z):
    w = max(0, min(1, (z - 1.38) / .12)) * max(0, min(1, (2.02 - z) / .2)); return .055 * (abs(math.sin(t * 11)) ** .8 - .6) * w * w * (3 - 2 * w)
lathe('cup', smooth(OUTER + [(1.06, 3.15), (1.05, 3.185), (1.01, 3.18), (.95, 3.08), (.87, 2.9), (.84, 2.6), (.8, 2.2), (.6, 1.8), (.3, 1.6), (0, 1.55)]), metal, flutes)
for z, w in ((2.06, .022), (2.86, .02)): tube('ring', [((bowl(z) + .004) * math.sin(t), -(bowl(z) + .004) * math.cos(t), z) for t in (2 * math.pi * k / 160 for k in range(160))], lambda _, w=w: w, metal, True)
for side in (-1, 1):
    path = smooth([(.88, 2.74), (1.08, 2.88), (1.33, 2.93), (1.53, 2.78), (1.56, 2.5), (1.42, 2.2), (1.16, 1.98), (.93, 1.9), (.8, 1.96)], 14)
    tube('handle', [(side * p.x, 0, p.y) for p in path], lambda t: .07 + .035 * math.sin(math.pi * t), metal)

# the medallion: a satin ground, a bright ring, and a cut star, all following the bowl
MID, R = 2.46, .315
def on(x, z, up=0): r = bowl(z) + up; return (x, -math.sqrt(r * r - x * x), z)
v, f = [on(0, MID, .012)], []
for i in range(1, 9):
    for k in range(72): t = 2 * math.pi * k / 72; v.append(on(R * i / 8 * math.sin(t), MID + R * i / 8 * math.cos(t), .012))
for k in range(72): f.append((0, 1 + (k + 1) % 72, 1 + k))
for i in range(7):
    for k in range(72): j = (k + 1) % 72; f.append((1 + i * 72 + k, 1 + i * 72 + j, 1 + (i + 1) * 72 + j, 1 + (i + 1) * 72 + k))
mesh('ground', v, f, satin)
tube('edge', [on(R * math.sin(t), MID + R * math.cos(t), .015) for t in (2 * math.pi * k / 96 for k in range(96))], lambda _: .026, metal, True)
v = [on(0, MID, .1)] + [on((.255 if k % 2 == 0 else .115) * math.sin(k * math.pi / 5), MID + (.255 if k % 2 == 0 else .115) * math.cos(k * math.pi / 5), .02) for k in range(10)]
mesh('star', v, [(0, 1 + (k + 1) % 10, 1 + k) for k in range(10)], metal, True)

# the name plate, bent round the plinth
def plate(x, z, up): r = .86 - .04 * (z - .18) / .37 + up; return (r * math.sin(x / r), -r * math.cos(x / r), z)
W, N = .4, 24; v, f = [], []
for z in (.25, .485):
    for up in (0, .022):
        for k in range(N + 1): v.append(plate(-W + 2 * W * k / N, z, up))
M = N + 1
for k in range(N): f += [(M + k, M + k + 1, 3 * M + k + 1, 3 * M + k), (2 * M + k, 3 * M + k, 3 * M + k + 1, 2 * M + k + 1), (k, k + 1, M + k + 1, M + k)]
f += [(0, M, 3 * M, 2 * M), (N, 2 * M + N, 3 * M + N, M + N)]; mesh('plate', v, f, satin, True)
c = bpy.data.curves.new('name', 'FONT'); c.body = 'HOUSE RUSH'; c.size = .098; c.align_x = 'CENTER'; c.align_y = 'CENTER'; c.offset = .004; c.space_character = 1.08; o = bpy.data.objects.new('name', c); S.collection.objects.link(o)
d = bpy.data.meshes.new_from_object(o.evaluated_get(bpy.context.evaluated_depsgraph_get())); bpy.data.objects.remove(o)
for q in d.vertices: q.co = plate(q.co.x, .3675 + q.co.y, .0245)
ink, _ = material('ink', (.03, .015, .01), 0, .6); d.materials.clear(); d.materials.append(ink); S.collection.objects.link(bpy.data.objects.new('name', d))

# the studio: a large soft light on the left, a narrow one on the right, one above, and a warm room for the metal to mirror
def light(at, size, power, color, to=(0, 0, 1.9)):
    d = bpy.data.lights.new('l', 'AREA'); d.shape = 'RECTANGLE'; d.size, d.size_y = size; d.energy = power; d.color = color; o = bpy.data.objects.new('l', d); S.collection.objects.link(o)
    o.location = at; o.rotation_euler = (Vector(to) - Vector(at)).to_track_quat('-Z', 'Y').to_euler(); o.visible_camera = False
light((-4.2, -3.6, 4.2), (1.9, 4.2), 430, (1, .95, .87)); light((4.6, -1.2, 2.6), (.7, 4.6), 260, (1, .86, .72)); light((0, .6, 7), (3.4, 2.2), 260, (1, .97, .93)); light((-3.6, 3.6, 2.6), (.8, 4), 220, (.8, .88, 1)); light((-4.4, -6, .6), (1.3, 6), 330, (1, .97, .93))
w = bpy.data.worlds.new('w'); S.world = w; w.use_nodes = True; n, l = w.node_tree.nodes, w.node_tree.links
co, sep, ramp = n.new('ShaderNodeTexCoord'), n.new('ShaderNodeSeparateXYZ'), n.new('ShaderNodeValToRGB'); mr = n.new('ShaderNodeMapRange'); mr.inputs['From Min'].default_value = -1
e = ramp.color_ramp.elements; e[0].color = (.16, .12, .10, 1); e[1].color = (.95, .93, .92, 1); m = e.new(.47); m.color = (.30, .24, .21, 1); m = e.new(.53); m.color = (.50, .46, .44, 1)
l.new(co.outputs['Generated'], sep.inputs[0]); l.new(sep.outputs['Z'], mr.inputs[0]); l.new(mr.outputs[0], ramp.inputs[0]); l.new(ramp.outputs[0], n['Background'].inputs[0]); n['Background'].inputs[1].default_value = .9

cam = bpy.data.cameras.new('c'); cam.lens = 85; co = bpy.data.objects.new('c', cam); S.collection.objects.link(co); S.camera = co
co.location = (0, -9.0, 3.75); co.rotation_euler = (Vector((0, 0, 1.6)) - co.location).to_track_quat('-Z', 'Y').to_euler()
S.render.engine = 'CYCLES'; S.cycles.samples = SAMPLES; S.cycles.use_denoising = True; S.cycles.max_bounces = 10; S.render.film_transparent = True
try:
    p = bpy.context.preferences.addons['cycles'].preferences; p.compute_device_type = 'METAL'; p.get_devices()
    for d in p.devices: d.use = True
    S.cycles.device = 'GPU'
except Exception as x: print('no gpu', x)
S.view_settings.view_transform = 'Khronos PBR Neutral'; S.render.resolution_x = S.render.resolution_y = SIZE
S.render.image_settings.file_format = 'WEBP'; S.render.image_settings.color_mode = 'RGBA'; S.render.image_settings.quality = 90
for name, (color, rough) in METALS.items():
    for b, r in ((metal_b, rough), (satin_b, rough + .2)): b.inputs['Base Color'].default_value = (*color, 1); b.inputs['Roughness'].default_value = r
    S.render.filepath = f'{OUT}/{name}.webp'; bpy.ops.render.render(write_still=True)
