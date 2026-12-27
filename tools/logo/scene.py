"""Blender: the logo as a real toy. Thick moulded letters on a dark plate in the shape of a house.
   args: <raw.png> <outline.json> <width px> <samples>"""
import bpy, json, math, sys
from mathutils import Matrix, Vector
OUT, SHAPES, W, N = sys.argv[sys.argv.index('--') + 1:][:4]
W, N = int(W), int(N)
D = json.load(open(SHAPES))
bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene
add = sc.collection.objects.link

lin = lambda h: [c / 12.92 if c <= .04045 else ((c + .055) / 1.055) ** 2.4 for c in (int(h[i:i + 2], 16) / 255 for i in (1, 3, 5))] + [1]

def mat(name, col, rough=.35, coat=.5, glow=0., low=None):
    """Glossy toy plastic. `low` shades the colour from col at the top to low at the foot."""
    m = bpy.data.materials.new(name); m.use_nodes = True
    t = m.node_tree; b = t.nodes['Principled BSDF']; I = b.inputs
    I['Base Color'].default_value = lin(col); I['Roughness'].default_value = rough
    I['Coat Weight'].default_value = coat; I['Coat Roughness'].default_value = .08
    I['Emission Color'].default_value = lin(col); I['Emission Strength'].default_value = glow
    if low:
        g = t.nodes.new('ShaderNodeNewGeometry'); s = t.nodes.new('ShaderNodeSeparateXYZ'); r = t.nodes.new('ShaderNodeMapRange'); c = t.nodes.new('ShaderNodeValToRGB')
        r.inputs['From Min'].default_value = low[1]; r.inputs['From Max'].default_value = low[2]
        c.color_ramp.elements[0].color = lin(low[0]); c.color_ramp.elements[1].color = lin(col)
        t.links.new(g.outputs['Position'], s.inputs[0]); t.links.new(s.outputs['Y'], r.inputs['Value']); t.links.new(r.outputs[0], c.inputs[0])
        for k in ('Base Color', 'Emission Color'): t.links.new(c.outputs[0], I[k])
    return m

WHITE = mat('white', '#fff6e6', .4, .5, .12)
YELLOW = mat('yellow', '#ffd91f', .36, .6, .3, ('#ffae00', -8.6, -4))
SIDE = mat('side', '#ff4d10', .4, .4, .16)
PLUM = mat('plum', '#2b1b31', .38, .7)

def slab(name, loops, z0, z1, bev, m, grow=0., res=5):
    c = bpy.data.curves.new(name, 'CURVE'); c.dimensions = '2D'; c.fill_mode = 'BOTH'
    for l in loops:
        s = c.splines.new('POLY'); s.points.add(len(l) - 1); s.use_cyclic_u = True
        for p, (x, y) in zip(s.points, l): p.co = (x, y, 0, 1)
    c.extrude = (z1 - z0) / 2 - bev; c.bevel_depth = bev; c.bevel_resolution = res; c.offset = grow - bev
    o = bpy.data.objects.new(name, c); o.location.z = (z0 + z1) / 2; c.materials.append(m); add(o)
    return o

slab('plate', D['plate'], -.75, 0, .07, PLUM)
for i, l in enumerate(D['house']): slab(f'h{i}', l, -.1, .62, .02, SIDE); slab(f'hf{i}', l, .55, .74, .05, WHITE)
for i, l in enumerate(D['rush']): slab(f'r{i}', l, -.1, .92, .02, SIDE); slab(f'rf{i}', l, .85, 1.06, .06, YELLOW)

def area(loc, size, power, col, at=(8.2, -3.6, 0), gloss=True):
    a = bpy.data.lights.new('a', 'AREA'); a.shape = 'RECTANGLE'; a.size, a.size_y = size; a.energy = power; a.color = col
    o = bpy.data.objects.new('a', a); add(o); o.location = loc; o.visible_glossy = gloss
    o.rotation_euler = (Vector(at) - Vector(loc)).to_track_quat('-Z', 'Y').to_euler()
area((1, 13, 15), (12, 6), 3300, (1, .95, .87))              # evening sun, high on the left
area((8, -5, 26), (16, 12), 1500, (1, .97, .94), gloss=False)  # front fill
area((26, 0, 9), (4, 12), 700, (.8, .88, 1))                 # cool edge on the right
area((8, -20, 8), (16, 4), 1100, (1, .62, .4))                # warm bounce from below
wd = bpy.data.worlds.new('w'); sc.world = wd; wd.use_nodes = True
wd.node_tree.nodes['Background'].inputs[0].default_value = (.9, .86, 1, 1); wd.node_tree.nodes['Background'].inputs[1].default_value = .22

cam = bpy.data.cameras.new('c'); cam.lens = 66; o = bpy.data.objects.new('c', cam); add(o); sc.camera = o
at = Vector((8.1, -4.2, .3)); o.location = at + Vector(D['eye']); b = (o.location - at).normalized(); rx = Vector((0, 1, 0)).cross(b).normalized()
o.matrix_world = Matrix.Translation(o.location) @ Matrix((rx, b.cross(rx), b)).transposed().to_4x4()
r = sc.render; r.engine = 'CYCLES'; r.film_transparent = True; r.resolution_x = W; r.resolution_y = int(W * .72); r.filepath = OUT
r.image_settings.file_format = 'PNG'; r.image_settings.color_mode = 'RGBA'; r.image_settings.color_depth = '16'
cy = sc.cycles; cy.samples = N; cy.use_denoising = True; cy.max_bounces = 6; cy.sample_clamp_indirect = 4; sc.view_settings.view_transform = 'Standard'
try:
    pr = bpy.context.preferences.addons['cycles'].preferences; pr.compute_device_type = 'METAL'; pr.get_devices(); [setattr(x, 'use', True) for x in pr.devices]; cy.device = 'GPU'
except Exception as e: print('cpu', e)
bpy.ops.render.render(write_still=True)
