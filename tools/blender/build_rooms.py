"""Builds a room, lights it with Cycles, bakes the light and exports it for the game.

blender -b --factory-startup --python tools/blender/build_rooms.py -- <room> <preview|export|bake|finish> [size] [samples] [pages]
  preview  renders the module's VIEWS          export  geometry and material table only
  bake     export + reflection panorama + one lightmap per page
  finish   cleans and saves the last bake's light again, no baking
"""
import bpy, sys, os, json, math, importlib, time, numpy as np
from mathutils import Vector, Matrix
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(os.path.dirname(HERE)); sys.path.insert(0, HERE); sys.dont_write_bytecode = True
import geo
arg = sys.argv[sys.argv.index('--') + 1:]; ID, MODE = arg[0], arg[1]; SIZE = int(arg[2]) if len(arg) > 2 else 2048; SPP = int(arg[3]) if len(arg) > 3 else 512; ONLY = arg[4].split(',') if len(arg) > 4 else None
OUT = os.path.join(ROOT, 'public', 'rooms'); SURF = os.path.join(ROOT, 'public', 'surfaces'); TMP = os.path.join(os.environ.get('TMPDIR', '/tmp'), 'hr', 'room'); os.makedirs(OUT, exist_ok=True); os.makedirs(TMP, exist_ok=True)
L = json.load(open(os.path.join(ROOT, 'tools', '.cache', 'layout', ID + '.json')))
B = lambda p: Vector((p[0], -p[2], p[1]))

# name: texture, cm per repeat, roughness, metalness, normal strength
MATS = {
    'oak': ('oak', 74, .42, 0, .5), 'walnut': ('walnut', 60, .4, 0, .4), 'floor': ('floor', 100, .38, 0, .5), 'fabric': ('fabric', 22, .95, 0, 1), 'linen': ('linen', 30, 1, 0, .6),
    'plaster': ('plaster', 70, .92, 0, .1), 'wool': ('wool', 34, 1, 0, 1), 'card': ('card', 40, .9, 0, .7), 'peel': ('peel', 9, .5, 0, .7),
    'gloss': (None, 30, .2, 0, 0), 'satin': (None, 40, .48, 0, 0), 'matte': (None, 40, .85, 0, 0), 'metal': (None, 30, .3, 1, 0), 'rubber': (None, 30, .75, 0, 0), 'leaf': (None, 0, .5, 0, 0),
    'endgrain': ('endgrain', 0, .5, 0, .6), 'tin': ('tin', 30, .33, .82, .22),  # endgrain comes with its own uvs, 24.6 cm per repeat
    'track': (None, 26, .3, 0, 0), 'dash': (None, 20, .5, 0, 0),
}
EMIT = {'glow': ((1, .78, .5), 14), 'pad': ((.15, .8, 1), 3), 'sky': ((.62, .8, .95), 5)}
ART = {'art_start': '#f2c21c', 'art_check': '#8a8a8a', 'art_chevL': '#e8b81a', 'art_chevR': '#e8b81a', 'art_poster1': '#c9443a', 'art_poster2': '#2f7fae', 'art_poster3': '#d9a02c', 'art_cereal': '#e0a51d', 'art_milk': '#dfe8ee',
       'art_drawing1': '#efe9dc', 'art_drawing2': '#efe9dc', 'art_block': '#e7cfa2', 'art_tv': '#3a5a80',
       'art_cookbooks': '#8f8a78', 'art_cerealflat': '#e0a51d', 'art_storybook': '#c9b983', 'art_paperbits': '#d9cbaf'}


def image(name, cs='sRGB'):
    im = bpy.data.images.load(os.path.join(SURF, name + '.jpg'), check_existing=True); im.colorspace_settings.name = cs; return im


def materials():
    def new(n): m = bpy.data.materials.new(n); m.use_nodes = True; t = m.node_tree; return m, t, t.nodes.get('Principled BSDF')
    for n, (tex, _, rough, metal, nrm) in MATS.items():
        m, t, b = new(n); b.inputs['Roughness'].default_value = rough; b.inputs['Metallic'].default_value = metal
        if n == 'wool' or n == 'fabric': b.inputs['Specular IOR Level'].default_value = .15
        c = t.nodes.new('ShaderNodeVertexColor'); c.layer_name = 'Col'; out = c.outputs['Color']
        if tex:
            i = t.nodes.new('ShaderNodeTexImage'); i.image = image(tex); mix = t.nodes.new('ShaderNodeMix'); mix.data_type = 'RGBA'; mix.blend_type = 'MULTIPLY'; mix.inputs[0].default_value = 1
            t.links.new(i.outputs['Color'], mix.inputs[6]); t.links.new(out, mix.inputs[7]); out = mix.outputs[2]
            k = t.nodes.new('ShaderNodeTexImage'); k.image = image(tex + '_n', 'Non-Color'); q = t.nodes.new('ShaderNodeNormalMap'); q.uv_map = 'UVMap'; q.inputs['Strength'].default_value = nrm
            if MODE == 'preview': t.links.new(k.outputs['Color'], q.inputs['Color']); t.links.new(q.outputs['Normal'], b.inputs['Normal'])
        t.links.new(out, b.inputs['Base Color'])
        if n == 'linen':  # sheer cloth lets half of the light through
            tr = t.nodes.new('ShaderNodeBsdfTranslucent'); t.links.new(out, tr.inputs['Color']); mx = t.nodes.new('ShaderNodeMixShader'); mx.inputs[0].default_value = .5; o = t.nodes['Material Output']
            t.links.new(b.outputs[0], mx.inputs[1]); t.links.new(tr.outputs[0], mx.inputs[2]); t.links.new(mx.outputs[0], o.inputs['Surface'])
    for n, (c, s) in EMIT.items(): m, t, b = new(n); b.inputs['Base Color'].default_value = (0, 0, 0, 1); b.inputs['Emission Color'].default_value = (*c, 1); b.inputs['Emission Strength'].default_value = s
    for n, h in ART.items(): m, t, b = new(n); b.inputs['Base Color'].default_value = (*geo.lin(h), 1); b.inputs['Roughness'].default_value = .6


SUN = {'color': [1, .80, .56], 'strength': 20.0}
SKY = {'color': [.80, .90, 1], 'radiance': 5.5}


def lighting(mod):
    sc = bpy.context.scene; w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True; w.node_tree.nodes['Background'].inputs[0].default_value = (.7, .82, 1, 1); w.node_tree.nodes['Background'].inputs[1].default_value = getattr(mod, 'AMBIENT', .03)  # raise it for an open-air place
    d = Vector(L['sun']).normalized(); s = bpy.data.lights.new('sun', 'SUN'); s.color = SUN['color']; s.energy = SUN['strength']; s.angle = math.radians(1.1); o = bpy.data.objects.new('sun', s); sc.collection.objects.link(o); o.rotation_euler = B(d).to_track_quat('Z', 'Y').to_euler()
    lamps = [{'type': 'area', 'pos': (w['wall'] + (1 if w['wall'] > 0 else -1), (w['y0'] + w['y1']) / 2, (w['z0'] + w['z1']) / 2), 'size': (w['z1'] - w['z0'], w['y1'] - w['y0']), 'dir': (-1 if w['wall'] > 0 else 1, -.12, 0), 'color': SKY['color'], 'radiance': SKY['radiance']} for w in L['windows']]
    for l in lamps + list(mod.lamps(L)):
        col = geo.lin(l['color']) if isinstance(l['color'], str) else l['color']
        if l['type'] == 'area':
            a = bpy.data.lights.new('area', 'AREA'); a.shape = 'RECTANGLE'; a.size, a.size_y = l['size']; a.energy = l['radiance'] * math.pi * l['size'][0] * l['size'][1]; q = B(l['dir']).to_track_quat('-Z', 'Y')
        else: r = l['size'] if np.isscalar(l['size']) else l['size'][0]; a = bpy.data.lights.new('point', 'POINT'); a.shadow_soft_size = r; a.energy = l['radiance'] * 4 * math.pi ** 2 * r * r; q = Vector((0, 0, 1)).to_track_quat('Z', 'Y')
        a.color = tuple(col); o = bpy.data.objects.new('lamp', a); sc.collection.objects.link(o); o.location = B(l['pos']); o.rotation_euler = q.to_euler(); o.visible_camera = False
        o.visible_glossy = False


def cycles(spp):
    sc = bpy.context.scene; sc.render.engine = 'CYCLES'; c = sc.cycles; p = bpy.context.preferences.addons['cycles'].preferences
    try: p.compute_device_type = 'METAL'; p.get_devices(); [setattr(d, 'use', d.type == 'METAL') for d in p.devices]; c.device = 'GPU'
    except Exception as e: print('cpu', e)
    c.samples = spp; c.use_adaptive_sampling = MODE == 'preview'; c.max_bounces = 7; c.diffuse_bounces = 6; c.glossy_bounces = 3; c.sample_clamp_indirect = 6; c.caustics_reflective = c.caustics_refractive = False; c.use_denoising = True


def camera(pos, look, fov):
    sc = bpy.context.scene; c = bpy.data.cameras.new('c'); c.clip_start = .1; c.clip_end = 2000; o = bpy.data.objects.new('c', c); sc.collection.objects.link(o); o.location = B(pos); o.rotation_euler = (B(look) - B(pos)).to_track_quat('-Z', 'Y').to_euler(); c.sensor_fit = 'VERTICAL'; c.angle = math.radians(fov); sc.camera = o; return o


def save_jpg(arr, path, q=90):
    h, w = arr.shape[:2]; im = bpy.data.images.new('o', w, h, alpha=False); px = np.ones((h, w, 4), np.float32); px[..., :3] = arr; im.pixels.foreach_set(px.ravel()); im.filepath_raw = path; im.file_format = 'JPEG'; im.save(quality=q); bpy.data.images.remove(im)


def denoise(a, mask):
    """Edge-aware clean-up of sampling noise. Pixels are compared through a smoothed copy of the light, so
    noise in dark corners is not mistaken for detail; widening steps then flatten the coarse blotches."""
    def shift(x, dy, dx): return np.roll(x, (dy, dx), (0, 1))
    def smooth(x, m):
        s, t = np.zeros_like(x), np.full(m.shape, 1e-6, np.float32)
        for dy in range(-2, 3):
            for dx in range(-2, 3): w = shift(m, dy, dx) * np.float32(np.exp(-(dx * dx + dy * dy) / 3)); s += shift(x, dy, dx) * w; t += w
        return s / t
    a = a.astype(np.float32); m = mask.astype(np.float32); keep = a
    for step, sig in ((1, .16), (2, .12), (4, .08)):
        g = np.log(smooth(a.mean(-1), m) + .01); out, tot = a * m[..., None], m.copy()
        for dy in range(-2, 3):
            for dx in range(-2, 3):
                if not (dy or dx): continue
                y, x = dy * step, dx * step; w = np.exp(-(dx * dx + dy * dy) / 4 - ((shift(g, y, x) - g) / sig) ** 2) * shift(m, y, x); out += shift(a, y, x) * w[..., None]; tot += w
        a = out / np.maximum(tot, 1e-6)[..., None]
    return np.where(mask[..., None], a, keep)


def island_weights(me, uv, w, tot, size):
    """One density per chart. Charts facing down are hardly ever seen, so they get much less room; the others always get enough to catch some light, however small they are."""
    n = len(tot); parent = list(range(n))
    def find(a):
        while parent[a] != a: parent[a] = parent[parent[a]]; a = parent[a]
        return a
    face = np.repeat(np.arange(n), tot); edge = np.empty(len(uv), np.int32); vert = np.empty(len(uv), np.int32); me.loops.foreach_get('edge_index', edge); me.loops.foreach_get('vertex_index', vert)
    start = np.cumsum(tot) - tot; nxt = np.arange(len(uv)) + 1; nxt[start + tot - 1] = start; seen = {}
    for l in range(len(uv)):
        e = int(edge[l]); a, b = (l, nxt[l]) if vert[l] < vert[nxt[l]] else (nxt[l], l); q = seen.get(e)
        if q is None: seen[e] = (a, b, l)
        elif abs(uv[a] - uv[q[0]]).sum() < 1e-5 and abs(uv[b] - uv[q[1]]).sum() < 1e-5: parent[find(int(face[l]))] = find(int(face[q[2]]))
    root = np.array([find(i) for i in range(n)]); nz = np.empty(n * 3, np.float32); me.polygons.foreach_get('normal', nz); nz = nz.reshape(-1, 3)[:, 2]; ar = np.empty(n, np.float32); me.polygons.foreach_get('area', ar); ar += 1e-6
    A = np.bincount(root, ar, n) + 1e-9; down = np.bincount(root, ar * nz, n) / A < -.75; ww = np.bincount(root, ar * w, n) / A; ww = ww * np.where(down, .3, 1)
    lr = np.repeat(root, tot); lo, hi = np.full((n, 2), 1e9, np.float32), np.full((n, 2), -1e9, np.float32); np.minimum.at(lo, lr, uv); np.maximum.at(hi, lr, uv); ids = np.unique(root); box = (hi - lo)[ids]
    x, y = uv[:, 0], uv[:, 1]; nx = nxt; flat = np.abs(np.bincount(np.repeat(np.arange(n), tot), x * y[nx] - x[nx] * y, n)) / 2; short = np.bincount(root, flat, n)[ids] / (np.hypot(box[:, 0], box[:, 1]) + 1e-12)  # how wide a chart is across its narrow side
    g = ww[ids]; need = np.where(down[ids], 0, np.where(short > 1e-9, 1.7 / np.maximum(short, 1e-9), 0)); a, b = 1e-3, 1e9
    for _ in range(80):  # texels per unit once everything is packed
        k = math.sqrt(a * b); s = np.maximum(g * k, np.minimum(need, 14 / (box.max(1) + 1e-12))); full = ((box[:, 0] * s + 3) * (box[:, 1] * s + 3)).sum() > .78 * size * size; a, b = (a, k) if full else (k, b)
    out = np.zeros(n); out[ids] = np.maximum(g, np.minimum(need, 14 / (box.max(1) + 1e-12)) / k); print(f'  {len(ids)} charts, {(out[ids] > g * 1.01).sum()} made bigger, {k * np.median(np.hypot(box[:, 0], box[:, 1]) * g):.1f} texels typical'); return out[root]


def unwrap(o, size):
    """Packing differs a little on every run, so a page that is not baked now must reuse the layout of its last bake."""
    f = os.path.join(ROOT, 'tools', '.cache', 'layout', f'{ID}_{o.name}_uv.npy'); lay = o.data.uv_layers['Light'].data
    if (MODE == 'export' or (ONLY and o.name not in ONLY)) and os.path.exists(f):
        old = np.load(f)
        if len(old) == len(lay) * 2: lay.foreach_set('uv', old); print('kept layout of', o.name); return
        print(f'WARNING: {o.name} changed shape since its last bake; bake it again')
    elif MODE == 'export' or ONLY and o.name not in ONLY: print(f'WARNING: no saved layout for {o.name}; its baked light will not line up until it is baked again')
    bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.context.view_layer.objects.active = o; o.data.uv_layers.active_index = 1; o.data.uv_layers['Light'].active = True; t = time.time()
    bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.uv.select_all(action='SELECT')
    bpy.ops.uv.smart_project(angle_limit=math.radians(66), island_margin=0, area_weight=.2, scale_to_bounds=False); bpy.ops.uv.select_all(action='SELECT'); bpy.ops.uv.average_islands_scale(); bpy.ops.object.mode_set(mode='OBJECT')
    me = o.data; n = len(me.loops); uv = np.empty(n * 2, np.float32); lay = me.uv_layers['Light'].data; lay.foreach_get('uv', uv); w = np.empty(len(me.polygons), np.float32); me.attributes['weight'].data.foreach_get('value', w); tot = np.empty(len(w), np.int32); me.polygons.foreach_get('loop_total', tot)
    uv = uv.reshape(-1, 2) * np.repeat(island_weights(me, uv.reshape(-1, 2), w, tot, size), tot)[:, None]; lay.foreach_set('uv', uv.ravel())
    bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.uv.select_all(action='SELECT'); bpy.ops.uv.pack_islands(rotate=True, scale=True, margin_method='FRACTION', margin=3.0 / size, shape_method='AABB'); bpy.ops.object.mode_set(mode='OBJECT'); print(f'unwrap {o.name} {time.time() - t:.1f}s', flush=True)
    if MODE == 'bake': uv = np.empty(n * 2, np.float32); o.data.uv_layers['Light'].data.foreach_get('uv', uv); np.save(f, uv)


def bake(o, size, scale_info):
    im = bpy.data.images.new('L' + o.name, size, size, alpha=True, float_buffer=True); im.generated_color = (0, 0, 0, 0); im.colorspace_settings.name = 'Non-Color'
    for m in o.data.materials:
        t = m.node_tree; k = t.nodes.get('BAKE') or t.nodes.new('ShaderNodeTexImage'); k.name = 'BAKE'; k.image = im; k.select = True; t.nodes.active = k
    bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.context.view_layer.objects.active = o; o.data.uv_layers['Light'].active = True; t = time.time()
    bpy.ops.object.bake(type='DIFFUSE', pass_filter={'DIRECT', 'INDIRECT'}, margin=0, use_clear=True, uv_layer='Light')
    a = np.empty(size * size * 4, np.float32); im.pixels.foreach_get(a); a = a.reshape(size, size, 4); mask = a[..., 3] > .5; a = np.nan_to_num(a[..., :3]); np.save(os.path.join(TMP, f'{ID}_{o.name}.npy'), np.dstack([a, mask]).astype(np.float16))
    print(f'bake {o.name} {time.time() - t:.0f}s, cover {mask.mean():.2f}, p50 {np.percentile(a[mask].mean(-1), 50):.3f} p99 {np.percentile(a[mask].mean(-1), 99):.3f}'); finish(o.name, a, mask, scale_info)


def finish(name, a, mask, info):
    a = denoise(a, mask); m = mask.copy()
    for _ in range(12):  # grow every chart outwards so filtering never picks up empty texels
        acc = np.zeros_like(a); cnt = np.zeros(m.shape, np.float32)
        for d in ((1, 0), (-1, 0), (0, 1), (0, -1), (1, 1), (-1, -1), (1, -1), (-1, 1)): q = np.roll(m, d, (0, 1)); acc += np.roll(a, d, (0, 1)) * q[..., None]; cnt += q
        new = ~m & (cnt > 0); a[new] = acc[new] / cnt[new][:, None]; m |= new
    a[~m] = np.median(a[mask], axis=0); scale = float(np.clip(np.percentile(a[mask].max(-1), 99.8), 1, 8)); x = np.clip(a / scale, 0, 1); x = np.where(x <= .0031308, x * 12.92, 1.055 * x ** (1 / 2.4) - .055)
    save_jpg(x, os.path.join(OUT, f'{ID}_{name}.jpg')); info[name] = {'scale': round(scale, 4)}


def panorama(pos):
    sc = bpy.context.scene; c = camera(pos, (pos[0] + 1, pos[1], pos[2]), 60); c.data.type = 'PANO'
    c.data.panorama_type = 'EQUIRECTANGULAR'
    sc.render.resolution_x, sc.render.resolution_y = 1024, 512; sc.cycles.samples = 256; sc.render.image_settings.file_format = 'HDR'; sc.render.filepath = os.path.join(TMP, ID + '_big.hdr'); sc.view_settings.view_transform = 'Raw'; bpy.ops.render.render(write_still=True)
    im = bpy.data.images.load(sc.render.filepath); im.scale(512, 256); im.filepath_raw = os.path.join(OUT, ID + '.hdr'); im.file_format = 'HDR'; im.save()


def refinish():
    """Cleans and re-saves the light maps of the last bake without baking again."""
    p = os.path.join(OUT, ID + '.json'); meta = json.load(open(p))
    for n in meta['pages']: d = np.load(os.path.join(TMP, f'{ID}_{n}.npy')).astype(np.float32); finish(n, d[..., :3].copy(), d[..., 3] > .5, meta['pages'])
    json.dump(meta, open(p, 'w'), separators=(',', ':'))


def home(m):
    """Where a moving thing rests while the room's light is baked. In the file it stays at its own origin."""
    v = m['move']; return v['a'] if v['k'] == 'slide' else [v['at'][0] + v['r'], v['at'][1], v['at'][2]] if v['k'] == 'circle' else v['at']


def main():
    if MODE == 'finish': return refinish()
    bpy.ops.wm.read_factory_settings(use_empty=True); mod = importlib.import_module('room_' + ID); MATS.update(getattr(mod, 'MATS', {})); ART.update(getattr(mod, 'ART', {})); SUN.update(getattr(mod, 'SUN', {})); SKY.update(getattr(mod, 'SKY', {})); materials(); mod.build(L); geo.COLLECT[:] = [('sky', *c[1:]) if c[1] == 'sky' else c for c in geo.COLLECT]
    for i, c in enumerate([c for c in geo.COLLECT if c[1] == 'art_block']): c[2].uv = (np.asarray(c[2].uv) + ((i * 7 // 5) % 2, (i * 3 // 2) % 2)) / 2  # one quarter of the letter sheet
    for k, n in geo.INSIDE.items(): print('INSIDE OUT?', n, k)
    if MODE == 'check': return
    objs = geo.to_objects({n: v[1] for n, v in MATS.items()}); nodes = {m['id']: home(m) for w in (L, L.get('next') or {}) for m in w.get('movers', [])}; lighting(mod); cycles(SPP)
    for n, o in objs.items():
        if n in nodes: o.location = B(nodes[n])
        o.data.calc_loop_triangles(); print(f'{n}: {len(o.data.loop_triangles)} triangles, {len(o.data.materials)} materials')
    for n in ('sky', 'pad', 'glow'):
        if n in bpy.data.materials: bpy.data.materials[n].cycles.emission_sampling = 'NONE'
    if 'sky' in objs:  # the outdoor card is only a picture: it neither blocks the sun nor lights the room
        k = objs['sky']; k.visible_shadow = k.visible_diffuse = False
    sc = bpy.context.scene
    if MODE == 'preview':
        sc.cycles.samples = 48; sc.render.resolution_x, sc.render.resolution_y = 1120, 630; sc.view_settings.view_transform = 'AgX'; sc.view_settings.look = 'AgX - Medium High Contrast'; sc.view_settings.exposure = .1; sc.render.image_settings.file_format = 'PNG'
        for i, (p, l, f) in enumerate(mod.VIEWS):
            if ONLY and str(i) not in ONLY: continue
            camera(p, l, f); sc.render.filepath = os.path.join(TMP, f'{ID}_view{i}.png'); bpy.ops.render.render(write_still=True)
        return
    path = os.path.join(OUT, ID + '.json'); old = json.load(open(path)) if os.path.exists(path) else {}; info = old.get('pages', {})
    for n, o in objs.items():
        if n not in nodes and n != 'sky': unwrap(o, SIZE)
    if MODE == 'bake':
        # What drives or rolls away must not leave its shadow behind in the floor's light.
        away = [objs[m['id']] for w in (L, L.get('next') or {}) for m in w.get('movers', []) if m['move']['k'] in ('slide', 'circle') and m['id'] in objs]
        for o in away: o.hide_render = True
        for n, o in objs.items():
            if n in nodes or n == 'sky' or (ONLY and n not in ONLY): continue
            sc.cycles.samples = SPP; bake(o, SIZE, info)
        for o in away: o.hide_render = False
        if not ONLY or 'pano' in ONLY: panorama(mod.PANO)
    info = {k: v for k, v in info.items() if k in objs and k not in nodes}
    for o in objs.values(): o.data.attributes.remove(o.data.attributes['weight'])
    bpy.ops.object.select_all(action='DESELECT')
    for n, o in objs.items():
        # The exporter keeps vertex colours only for a mesh's first material, so every material gets its own mesh under a node named after the page.
        o.location = (0, 0, 0); o.data.uv_layers['UVMap'].active = True; bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.context.view_layer.objects.active = o
        if len(o.data.materials) > 1: bpy.ops.mesh.separate(type='MATERIAL')
        parts = list(bpy.context.selected_objects); o.name = n + '_part'; e = bpy.data.objects.new(n, None); bpy.context.scene.collection.objects.link(e)
        for q in parts: q.parent = e
    bpy.ops.object.select_all(action='DESELECT')
    for q in bpy.context.scene.collection.objects:
        if q.type in ('MESH', 'EMPTY'): q.select_set(True)
    # The exporter rounds positions to 12 bits, a millimetre or two across a room, which presses thin sheets (posters, prints) into what they lie on. Positions get 17.
    from io_scene_gltf2.io.exp import meshopt
    plain = meshopt.MeshoptEncoder.encode_attribute
    def finer(name, *rest):
        meshopt.EXP_FILTER_BITS = 17 if name == 'POSITION' else 12
        return plain(name, *rest)
    meshopt.MeshoptEncoder.encode_attribute = staticmethod(finer)
    bpy.ops.export_scene.gltf(filepath=os.path.join(OUT, ID + '.glb'), use_selection=True, export_apply=True, export_texcoords=True, export_normals=True, export_tangents=False, export_materials='EXPORT', export_vertex_color='ACTIVE', export_image_format='NONE', export_animations=False, export_meshopt_compression_enable=True)
    json.dump({'pages': info, 'sun': {'dir': [round(x, 5) for x in Vector(L['sun']).normalized()], **SUN}, 'windows': L['windows'],
               'materials': {n: {'surf': v[0], 'rough': v[2], 'metal': v[3], 'normal': v[4]} for n, v in MATS.items()}}, open(path, 'w'))
    print('done', {f: os.path.getsize(os.path.join(OUT, f)) // 1024 for f in sorted(os.listdir(OUT)) if f.startswith(ID)})


main()
