"""Builds a room, lights it with Cycles, bakes the light and exports it for the game.

blender -b --factory-startup --python tools/blender/build_rooms.py -- <room> <preview|export|bake|finish> [size] [samples] [pages]
  preview  renders the module's VIEWS          export  geometry and material table only
  bake     export + reflection panorama + one lightmap per page
  finish   cleans and saves the last bake's light again, no baking
"""
import bpy, sys, os, json, math, importlib, time, numpy as np
from mathutils import Vector, Matrix
from mathutils.kdtree import KDTree
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(os.path.dirname(HERE)); sys.path.insert(0, HERE); sys.dont_write_bytecode = True
import geo
arg = sys.argv[sys.argv.index('--') + 1:]; ID, MODE = arg[0], arg[1]; SIZE = int(arg[2]) if len(arg) > 2 else 2048; SPP = int(arg[3]) if len(arg) > 3 else 512; ONLY = arg[4].split(',') if len(arg) > 4 else None
OUT = os.path.join(ROOT, 'public', 'rooms'); SURF = os.path.join(ROOT, 'public', 'surfaces'); TMP = os.path.join(os.environ.get('TMPDIR', '/tmp'), 'hr', 'room'); os.makedirs(OUT, exist_ok=True); os.makedirs(TMP, exist_ok=True)
L = json.load(open(os.path.join(ROOT, 'tools', '.cache', 'layout', ID + '.json')))
B = lambda p: Vector((p[0], -p[2], p[1]))

# name: texture, cm per repeat, roughness, metalness, normal strength
SHINE = {'lit': 1.6, 'bulb': 7}   # windows with a lamp on behind them, lamps in glass: out of doors, see town.py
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
            if MODE == 'preview' and nrm: k = t.nodes.new('ShaderNodeTexImage'); k.image = image(tex + '_n', 'Non-Color'); q = t.nodes.new('ShaderNodeNormalMap'); q.uv_map = 'UVMap'; q.inputs['Strength'].default_value = nrm; t.links.new(k.outputs['Color'], q.inputs['Color']); t.links.new(q.outputs['Normal'], b.inputs['Normal'])
        t.links.new(out, b.inputs['Base Color'])
        if n == 'linen':  # sheer cloth lets half of the light through
            tr = t.nodes.new('ShaderNodeBsdfTranslucent'); t.links.new(out, tr.inputs['Color']); mx = t.nodes.new('ShaderNodeMixShader'); mx.inputs[0].default_value = .5; o = t.nodes['Material Output']
            t.links.new(b.outputs[0], mx.inputs[1]); t.links.new(tr.outputs[0], mx.inputs[2]); t.links.new(mx.outputs[0], o.inputs['Surface'])
        if n in ('clear', 'beam'): tr = t.nodes.new('ShaderNodeBsdfTransparent'); mx = t.nodes.new('ShaderNodeMixShader'); mx.inputs[0].default_value = .15 if n == 'clear' else 0; t.links.new(tr.outputs[0], mx.inputs[1]); t.links.new(b.outputs[0], mx.inputs[2]); t.links.new(mx.outputs[0], t.nodes['Material Output'].inputs['Surface'])   # see-through glass; a ray of light in the air
        if n == 'bulb': lp, tr, mx = t.nodes.new('ShaderNodeLightPath'), t.nodes.new('ShaderNodeBsdfTransparent'), t.nodes.new('ShaderNodeMixShader'); t.links.new(lp.outputs['Is Shadow Ray'], mx.inputs[0]); t.links.new(b.outputs[0], mx.inputs[1]); t.links.new(tr.outputs[0], mx.inputs[2]); t.links.new(mx.outputs[0], t.nodes['Material Output'].inputs['Surface'])   # lets the lamp inside shine out
        if n in SHINE: t.links.new(out, b.inputs['Emission Color']); b.inputs['Emission Strength'].default_value = SHINE[n]
    for n, (c, s) in EMIT.items(): m, t, b = new(n); b.inputs['Base Color'].default_value = (0, 0, 0, 1); b.inputs['Emission Color'].default_value = (*c, 1); b.inputs['Emission Strength'].default_value = s
    for n, h in ART.items(): m, t, b = new(n); b.inputs['Base Color'].default_value = (*geo.lin(h), 1); b.inputs['Roughness'].default_value = .6


def dome(mod):
    """Out of doors the sky is a picture, public/surfaces/<SKYART>.jpg, on a dome that the light goes through."""
    if hasattr(mod, 'SKYART'): t = bpy.data.materials['sky'].node_tree; b = t.nodes['Principled BSDF']; i = t.nodes.new('ShaderNodeTexImage'); i.image = image(mod.SKYART); t.links.new(i.outputs['Color'], b.inputs['Emission Color']); b.inputs['Emission Strength'].default_value = mod.AMBIENT * 1.7


SUN = {'color': [1, .80, .56], 'strength': 20.0}
SKY = {'color': [.80, .90, 1], 'radiance': 5.5}


def lighting(mod):
    sc = bpy.context.scene; w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True; w.node_tree.nodes['Background'].inputs[0].default_value = (*getattr(mod, 'AIR', (.7, .82, 1)), 1); w.node_tree.nodes['Background'].inputs[1].default_value = getattr(mod, 'AMBIENT', .03)  # raise it for an open-air place
    d = Vector(L['sun']).normalized(); s = bpy.data.lights.new('sun', 'SUN'); s.color = SUN['color']; s.energy = SUN['strength']; s.angle = math.radians(1.1); o = bpy.data.objects.new('sun', s); sc.collection.objects.link(o); o.rotation_euler = B(d).to_track_quat('Z', 'Y').to_euler()
    lamps = [{'type': 'area', 'pos': (w['wall'] + (1 if w['wall'] > 0 else -1), (w['y0'] + w['y1']) / 2, (w['z0'] + w['z1']) / 2), 'size': (w['z1'] - w['z0'], w['y1'] - w['y0']), 'dir': (-1 if w['wall'] > 0 else 1, -.12, 0), 'color': SKY['color'], 'radiance': SKY['radiance']} for w in ([] if L.get('open') else L['windows'])]  # out of doors the light comes from the sky itself: AMBIENT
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
    sc = bpy.context.scene; c = bpy.data.cameras.new('c'); c.clip_start = .1; c.clip_end = 12000 if L.get('open') else 2000; o = bpy.data.objects.new('c', c); sc.collection.objects.link(o); o.location = B(pos); o.rotation_euler = (B(look) - B(pos)).to_track_quat('-Z', 'Y').to_euler(); c.sensor_fit = 'VERTICAL'; c.angle = math.radians(fov); sc.camera = o; return o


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


def islands(me, uv, tot):
    """For every face the first face of the chart it belongs to."""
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
    return np.array([find(i) for i in range(n)]), nxt


def island_weights(me, uv, w, tot, size):
    """One density per chart. Charts facing down are hardly ever seen, so they get much less room; the others always get enough to catch some light, however small they are."""
    n = len(tot); root, nxt = islands(me, uv, tot); nz = np.empty(n * 3, np.float32); me.polygons.foreach_get('normal', nz); nz = nz.reshape(-1, 3)[:, 2]; ar = np.empty(n, np.float32); me.polygons.foreach_get('area', ar); ar += 1e-6
    A = np.bincount(root, ar, n) + 1e-9; down = np.bincount(root, ar * nz, n) / A < -.75; ww = np.bincount(root, ar * w, n) / A; ww = ww * np.where(down, .3, 1)
    lr = np.repeat(root, tot); lo, hi = np.full((n, 2), 1e9, np.float32), np.full((n, 2), -1e9, np.float32); np.minimum.at(lo, lr, uv); np.maximum.at(hi, lr, uv); ids = np.unique(root); box = (hi - lo)[ids]
    x, y = uv[:, 0], uv[:, 1]; nx = nxt; flat = np.abs(np.bincount(np.repeat(np.arange(n), tot), x * y[nx] - x[nx] * y, n)) / 2; short = np.bincount(root, flat, n)[ids] / (np.hypot(box[:, 0], box[:, 1]) + 1e-12)  # how wide a chart is across its narrow side
    g = ww[ids]; need = np.where(down[ids], 0, np.where(short > 1e-9, 1.7 / np.maximum(short, 1e-9), 0)); a, b = 1e-3, 1e9
    for _ in range(80):  # texels per unit once everything is packed
        k = math.sqrt(a * b); s = np.maximum(g * k, np.minimum(need, 14 / (box.max(1) + 1e-12))); full = ((box[:, 0] * s + 3) * (box[:, 1] * s + 3)).sum() > .78 * size * size; a, b = (a, k) if full else (k, b)
    out = np.zeros(n); out[ids] = np.maximum(g, np.minimum(need, 14 / (box.max(1) + 1e-12)) / k); print(f'  {len(ids)} charts, {(out[ids] > g * 1.01).sum()} made bigger, {k * np.median(np.hypot(box[:, 0], box[:, 1]) * g):.1f} texels typical'); return out[root]


def pack(me, uv, w, tot, size, dot=3):
    """Charts for a place out of doors, tens of thousands of them, most a leaf or a flower. Rows of boxes on whole texels, so that each catches light whatever the size of the page. Neighbours too small for `dot` texels, of one material and facing alike, share a box and so their light."""
    n = len(tot); root, nx = islands(me, uv, tot); ids, r = np.unique(root, return_inverse=True); m = len(ids); lr = np.repeat(r, tot); ar, nor, mid, mat = np.empty(n, np.float32), np.empty(n * 3, np.float32), np.empty(n * 3, np.float32), np.empty(n, np.int32)
    for k, a in (('area', ar), ('normal', nor), ('center', mid), ('material_index', mat)): me.polygons.foreach_get(k, a)
    ar = ar + 1e-6; A = np.bincount(r, ar, m); mean = lambda q: np.stack([np.bincount(r, ar * q[:, i], m) / A for i in range(3)], 1); nor, mid = mean(nor.reshape(-1, 3)), mean(mid.reshape(-1, 3)); down = nor[:, 2] < -.75; g = np.bincount(r, ar * w, m) / A * np.where(down, .3, 1)
    lo, hi = np.full((m, 2), np.inf), np.full((m, 2), -np.inf); np.minimum.at(lo, lr, uv); np.maximum.at(hi, lr, uv); box = np.maximum(hi - lo, 1e-9); x, y = uv[:, 0].astype(float), uv[:, 1].astype(float); flat = np.abs(np.bincount(np.repeat(np.arange(n), tot), x * y[nx] - x[nx] * y, n)) / 2; short = np.bincount(r, flat, m) / np.hypot(*box.T) + 1e-12
    need = np.where(down, 0, np.minimum(1.7 / short, 14 / box.max(1))); key = np.c_[mat[ids], np.floor(mid / 24), nor > 0].astype(np.int64); _, same = np.unique(key, axis=0, return_inverse=True); same = same.ravel()
    def rows(k, gap):
        tiny = box.max(1) * g * k < dot; first = np.full(same.max() + 1, m); np.minimum.at(first, same[tiny], np.flatnonzero(tiny)); head = np.where(tiny, first[same], np.arange(m))
        q = np.where(tiny[:, None], dot, np.maximum(np.ceil(box * np.maximum(g * k, need)[:, None]), 2)).astype(int); turn = q[:, 1] > q[:, 0]; q[turn] = q[turn][:, ::-1]; at = np.zeros((m, 2), int); X, Y, tall = 0, 0, 0; own = np.flatnonzero(head == np.arange(m)); W, T = (q[:, 0] + gap).tolist(), (q[:, 1] + gap).tolist()
        for i in own[np.lexsort((-q[own, 0], -q[own, 1]))].tolist():
            if X + W[i] > size: X, Y, tall = 0, Y + tall, 0
            if X + W[i] > size or Y + T[i] > size: return None
            at[i] = X, Y; X += W[i]; tall = max(tall, T[i])
        return at[head], q, turn, own
    got = None
    for gap in (3, 2, 1):   # less room between them only when nothing else helps
        a, b = 1., 1e6
        for _ in range(40): k = math.sqrt(a * b); a, b = (k, b) if rows(k, gap) else (a, k)
        got = rows(a, gap)
        if got: break
    if not got: raise SystemExit(f'ERROR: page {me.name} of {ID} has {m} charts, too many for {size} x {size} even as dots. Use a bigger page, or fewer small loose parts on it')
    at, q, turn, own = got; f = (uv - lo[lr]) / box[lr]; f = np.where(turn[lr][:, None], f[:, ::-1], f); print(f'  {m} charts in {len(own)} boxes, {gap} apart, {a * math.sqrt(flat.sum() / ar.sum()):.2f} texels per unit at weight 1, boxes fill {(q[own, 0] * q[own, 1]).sum() / size ** 2:.2f}'); return ((at[lr] + gap / 2 + f * q[lr]) / size).astype(np.float32)


def shape(me):
    """What tells one face from another whatever its number: its middle, the way it faces, and the corners it has, in order."""
    n = len(me.polygons); mid, nor, tot = np.empty(n * 3, np.float32), np.empty(n * 3, np.float32), np.empty(n, np.int32); me.polygons.foreach_get('center', mid); me.polygons.foreach_get('normal', nor); me.polygons.foreach_get('loop_total', tot)
    v, k = np.empty(len(me.vertices) * 3, np.float32), np.empty(len(me.loops), np.int32); me.vertices.foreach_get('co', v); me.loops.foreach_get('vertex_index', k); return mid.reshape(-1, 3), nor.reshape(-1, 3), tot, v.reshape(-1, 3)[k]


def replace(me, old, was):
    """Puts a saved layout back on the faces it was made for. Blender numbers the faces of bevelled and extruded parts differently on every run, so going by number would light a face with its neighbour's patch. Gives None if the mesh is no longer the same."""
    (m0, n0, t0, c0), (m1, n1, t1, c1) = was, shape(me); old = old.reshape(-1, 2)
    if len(t0) != len(t1) or len(c0) != len(c1): return None
    s0, s1 = np.cumsum(t0) - t0, np.cumsum(t1) - t1; tree = KDTree(len(m0)); [tree.insert(p, i) for i, p in enumerate(m0)]; tree.balance(); used, out = np.zeros(len(m0), bool), np.empty_like(old)
    for i in range(len(m1)):
        c, best = c1[s1[i]:s1[i] + t1[i]], None
        for _, j, _ in tree.find_range(m1[i], .002):
            if used[j] or t0[j] != t1[i] or n0[j] @ n1[i] < .9 and max(np.ptp(c, 0)) > .05: continue
            q = c0[s0[j]:s0[j] + t0[j]]; r = min(range(len(c)), key=lambda r: abs(np.roll(q, r, 0) - c).max()); far = abs(np.roll(q, r, 0) - c).max()
            if far < .005 and (best is None or (far, j != i) < best[0]): best = (far, j != i), j, r
        if best is None: return None
        _, j, r = best; used[j] = True; out[s1[i]:s1[i] + t1[i]] = np.roll(old[s0[j]:s0[j] + t0[j]], r, 0)
    print(f'  {(abs(out - old).max(1) > 1e-6).sum()} of {len(out)} corners had changed number'); return out.ravel()


def keep(f, uv, me):
    """Saves a layout along with the faces it belongs to."""
    np.save(f, uv); np.savez(f[:-4] + '_at.npz', *shape(me))


def unwrap(o, size):
    """Packing differs a little on every run, so a page that is not baked now must reuse the layout of its last bake."""
    f = os.path.join(ROOT, 'tools', '.cache', 'layout', f'{ID}_{o.name}_uv.npy'); lay = o.data.uv_layers['Light'].data
    if (MODE == 'export' or (ONLY and o.name not in ONLY)) and os.path.exists(f):
        old, at = np.load(f), f[:-4] + '_at.npz'
        if os.path.exists(at):
            with np.load(at) as z: old = replace(o.data, old, [z[k] for k in z.files])
        else: print(f'WARNING: the layout of {o.name} was saved without its faces, so some may get the wrong patch of light; bake it again')
        if old is not None and len(old) == len(lay) * 2: lay.foreach_set('uv', old); print('kept layout of', o.name); return
        print(f'WARNING: {o.name} changed shape since its last bake; bake it again')
    elif MODE == 'export' or ONLY and o.name not in ONLY: print(f'WARNING: no saved layout for {o.name}; its baked light will not line up until it is baked again')
    bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.context.view_layer.objects.active = o; o.data.uv_layers.active_index = 1; o.data.uv_layers['Light'].active = True; t = time.time()
    bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.uv.select_all(action='SELECT')
    bpy.ops.uv.smart_project(angle_limit=math.radians(66), island_margin=0, area_weight=.2, scale_to_bounds=False); bpy.ops.uv.select_all(action='SELECT'); bpy.ops.uv.average_islands_scale(); bpy.ops.object.mode_set(mode='OBJECT')
    me = o.data; n = len(me.loops); uv = np.empty(n * 2, np.float32); lay = me.uv_layers['Light'].data; lay.foreach_get('uv', uv); w = np.empty(len(me.polygons), np.float32); me.attributes['weight'].data.foreach_get('value', w); tot = np.empty(len(w), np.int32); me.polygons.foreach_get('loop_total', tot)
    if L.get('open'):
        uv = pack(me, uv.reshape(-1, 2), w, tot, size).ravel(); lay.foreach_set('uv', uv); print(f'unwrap {o.name} {time.time() - t:.1f}s', flush=True)
        if MODE == 'bake': keep(f, uv, me)
        return
    uv = uv.reshape(-1, 2) * np.repeat(island_weights(me, uv.reshape(-1, 2), w, tot, size), tot)[:, None]; lay.foreach_set('uv', uv.ravel())
    bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.uv.select_all(action='SELECT'); bpy.ops.uv.pack_islands(rotate=True, scale=True, margin_method='FRACTION', margin=3.0 / size, shape_method='AABB'); bpy.ops.object.mode_set(mode='OBJECT'); print(f'unwrap {o.name} {time.time() - t:.1f}s', flush=True)
    if MODE == 'bake': uv = np.empty(n * 2, np.float32); o.data.uv_layers['Light'].data.foreach_get('uv', uv); keep(f, uv, me)


def bake(o, size, scale_info):
    im = bpy.data.images.new('L' + o.name, size, size, alpha=True, float_buffer=True); im.generated_color = (0, 0, 0, 0); im.colorspace_settings.name = 'Non-Color'
    for m in o.data.materials:
        t = m.node_tree; k = t.nodes.get('BAKE') or t.nodes.new('ShaderNodeTexImage'); k.name = 'BAKE'; k.image = im; k.select = True; t.nodes.active = k
    bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.context.view_layer.objects.active = o; o.data.uv_layers['Light'].active = True; t = time.time()
    bpy.ops.object.bake(type='DIFFUSE', pass_filter={'DIRECT', 'INDIRECT'}, margin=0, use_clear=True, uv_layer='Light')
    a = np.empty(size * size * 4, np.float32); im.pixels.foreach_get(a); a = a.reshape(size, size, 4); mask = a[..., 3] > .5; a = np.nan_to_num(a[..., :3]); np.save(os.path.join(TMP, f'{ID}_{o.name}.npy'), np.dstack([a, mask]).astype(np.float16))
    if not mask.any(): u = np.empty(len(o.data.loops) * 2, np.float32); o.data.uv_layers['Light'].data.foreach_get('uv', u); raise SystemExit(f'ERROR: page {o.name} of {ID} caught no light at all: {len(o.data.polygons)} faces, their places on the page run from {u.min():.3g} to {u.max():.3g} (must be 0 to 1), size {size}')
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
    bpy.ops.wm.read_factory_settings(use_empty=True); mod = importlib.import_module('room_' + ID); MATS.update(getattr(mod, 'MATS', {})); ART.update(getattr(mod, 'ART', {})); SUN.update(getattr(mod, 'SUN', {})); SKY.update(getattr(mod, 'SKY', {})); materials(); dome(mod); mod.build(L); geo.COLLECT[:] = [('sky', *c[1:]) if c[1] == 'sky' else c for c in geo.COLLECT]
    for i, c in enumerate([c for c in geo.COLLECT if c[1] == 'art_block']): c[2].uv = (np.asarray(c[2].uv) + ((i * 7 // 5) % 2, (i * 3 // 2) % 2)) / 2  # one quarter of the letter sheet
    for k, n in geo.INSIDE.items(): print('INSIDE OUT?', n, k)
    if MODE == 'check': return
    objs = geo.to_objects({n: v[1] for n, v in MATS.items()}); nodes = {m['id']: home(m) for w in (L, L.get('next') or {}) for m in w.get('movers', [])}; lighting(mod); cycles(SPP)
    for n, o in objs.items():
        if n in nodes: o.location = B(nodes[n])
        o.data.calc_loop_triangles(); print(f'{n}: {len(o.data.loop_triangles)} triangles, {len(o.data.materials)} materials')
    for n in ('sky', 'pad', 'glow', *SHINE):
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
        away = [objs[m['id']] for w in (L, L.get('next') or {}) for m in w.get('movers', []) if (m['move']['k'] in ('slide', 'circle') or m['move']['k'] == 'spin' and m.get('tip')) and m['id'] in objs]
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
    json.dump({'pages': info, 'sun': {'dir': [round(x, 5) for x in Vector(L['sun']).normalized()], **SUN}, 'windows': L['windows'], **({'sky': mod.SKYART} if hasattr(mod, 'SKYART') else {}),
               'materials': {n: {'surf': v[0], 'rough': v[2], 'metal': v[3], 'normal': v[4]} for n, v in MATS.items()}}, open(path, 'w'))
    print('done', {f: os.path.getsize(os.path.join(OUT, f)) // 1024 for f in sorted(os.listdir(OUT)) if f.startswith(ID)})


if __name__ == '__main__': main()
