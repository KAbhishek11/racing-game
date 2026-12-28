"""Kit for the pictures of the opened houses ("dollhouses") behind src/ui/places/*.ts and public/map/<id>*.webp.

The sleeping cat goes in last, with cat_pictures.py: a picture packed again from here is without her.

HOW TO
  Once, outside Blender, with the game running at :5188, or at the address in BASE (posters, screens and moving toys of the rooms are drawn by the game itself; they go to tools/.cache/art):
    python3 tools/blender/dollhouse.py art [dining,living,...]
  Then a script of your own, run with  OUT=/tmp/claude-502/me/places/<id> tools/blend.sh tools/blender/dollhouse_<id>.py ... :
    import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); import dollhouse as K; H = K.H
    K.start()                                        empty scene; H = houses.py (box, tiles, clap, window, bricks, tree, picket ...), H.palette() already done. More colours: H.mat('siding', '#ffc936', .5, .05)
    K.sky(); K.sun()                                 evening sky, low warm sun from the left behind the viewer. K.sun leaves the rooms alone, so their lamps win.
    c = K.cell('dining', x0, x1, z0, z1)             an open room front, metres, in the plane y = 0 (y grows away from the viewer). Order of the calls = order of the spots.
    K.room(c, 'dining', look='+x')                   puts the finished game room in it. look: the direction we look along in the room's own axes ('+x' = the wall at the largest x is the back wall).
        drop=[[x0,x1,y0,y1,z0,z1]]  loose parts wholly inside these boxes (game units, y up) are left out     cut=80 real cm cut away in front (default 0; the wall itself always goes)
        clear=26  loose parts reaching this close (real cm) to the cut go too                                   wall=14 real cm of wall kept beside and behind the room (less if two rooms stand closer than that)
        pan=-1..1 which part shows if the room is wider than the cell
        bake=1  how strong the light of the game is      lamp=1. how strong its lamps (every lit bulb gets a real 2700 K light)      fill=1. soft warm light from the ceiling
    K.walls(x0, x1, z0, z1, m='white')               closes everything in that rectangle that is not a cell with a front edge, and puts light-tight boxes behind each cell
    H.box(...), H.tree(...), K.lawn(...), K.hedge()  the rest; then
    K.camera('wide', cx=0, width=16, z=3, at=.55)    width: metres across the picture at y = 0;  the height z of y = 0 stands at `at` of the picture's height (0 top); down=6.5 degrees (or eye= height of the camera in metres), lens=48, blur=.0 lens opening in metres (.12 = background softly blurred), focus=1.4 m behind the front
    K.shoot('family', 'wide', px=640, spp=24)        renders lit and off, writes $OUT/<id>_<kind>.jpg and <id>_<kind>_off.jpg to look at. final=True: full size, also public/map/*.webp and the outlines in src/ui/places/<id>.ts
  K.build() makes everything from H's shapes real; K.shoot calls it. Lights made through K.lamp() go out in the "off" picture; H's own 'lit' and 'bulb' stay on.
  K.shade(-12, -8)                                 a tree outside the picture for long dappled shade on lawn and road
  K.project((x, y, z)) gives a point's place in the picture in hundredths. K.label(c, dx, dz) moves a label.
  One house, two cameras: call K.camera + K.shoot twice in one run.
"""
import json, math, os, re, struct, subprocess, sys
import numpy as np
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(os.path.dirname(HERE)); CACHE = os.path.join(ROOT, 'tools/.cache/art'); OUT = os.environ.get('OUT') or os.environ.get('TMPDIR') or '/tmp'
SIZES = {'wide': (2560, 1440, 480, 60), 'tall': (1080, 1920, 380, 40)}  # and the limits in KB, lit and off

# Inner faces of walls, floor and ceiling in the room's own units; unit: real centimetres in one of them.
ROOMS = {
    'dining': (1, [-230, 230], [-92, 138], [-180, 180]), 'living': (2, [-130, 130], [0, 108], [-96, 96]), 'bedroom': (2, [-140, 140], [0, 117], [-110, 110]), 'kitchen': (1, [-262, 206], [-92, 152], [-160, 217]),
    'garage': (1.6, [-190, 190], [0, 150], [-150, 150]), 'tower': (1.6, [-90, 90], [0, 178], [-90, 90]),
    'sewing': (1, [-170, 236], [-76, 158], [-156, 196]), 'attic': (2, [-195, 195], [0, 130], [-90, 90]), 'stairs': (2, [-130, 130], [0, 172], [-100, 100]), 'garden': (2, [-138, 138], [0, 106], [-110, 110]),
    'pool': (1, [-245, 245], [-80, 160], [-190, 190]), 'balcony': (2, [-186, 190], [0, 148], [-133.5, 137]), 'games': (2, [-150, 150], [0, 104], [-95, 95]), 'final': (2, [-200, 200], [0, 140], [-135, 135]),
}


# ---------------------------------------------------------------- outside Blender: art and webp
def art(ids):
    """Asks the running game to draw its own posters, and where its moving things stand."""
    import base64, shutil, tempfile, threading
    names = {}
    for i in ids:
        with open(f'{ROOT}/public/rooms/{i}.glb', 'rb') as f: f.seek(12); n = struct.unpack('<I4s', f.read(8))[0]; names[i] = sorted({re.sub(r'\.\d+$', '', m['name']) for m in json.loads(f.read(n))['materials']})
    work = tempfile.mkdtemp(); r3, w3 = os.pipe(); r4, w4 = os.pipe()
    def fds(): a, b = os.dup(r3), os.dup(w4); os.dup2(a, 3); os.dup2(b, 4); os.set_inheritable(3, True); os.set_inheritable(4, True)
    p = subprocess.Popen(['/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', '--headless=new', '--mute-audio', '--no-first-run', '--disable-extensions', '--disable-breakpad', '--disable-background-networking', '--remote-debugging-pipe', f'--user-data-dir={work}', 'about:blank'], preexec_fn=fds, close_fds=False, stderr=subprocess.DEVNULL, stdout=subprocess.DEVNULL)
    os.close(w4); rd = os.fdopen(r4, 'rb', 0); buf = b''; k = 0; timer = threading.Timer(150, p.kill); timer.start()
    def call(method, params=None, s=None):
        nonlocal buf, k; k += 1; os.write(w3, json.dumps({'id': k, 'method': method, 'params': params or {}, **({'sessionId': s} if s else {})}).encode() + b'\0')
        while True:
            while b'\0' not in buf:
                d = rd.read(1 << 20)
                if not d: raise SystemExit('the hidden browser stopped')
                buf += d
            m, buf = buf.split(b'\0', 1); m = json.loads(m)
            if m.get('id') == k:
                if 'error' in m: raise SystemExit(m['error'])
                return m['result']
    try:
        s = call('Target.attachToTarget', {'targetId': call('Target.createTarget', {'url': os.environ.get('BASE', 'http://localhost:5188/') + 'src/ui/places/types.ts'})['targetId'], 'flatten': True})['sessionId']; import time; time.sleep(1.5)
        for i in ids:
            js = """(async (id, names) => { const T = await import((await (await fetch('/src/racers.ts')).text()).match(/from "([^"]*three[^"]*)"/)[1]).catch(() => null), A = await import('/src/art.ts'), R = await import('/src/races.ts'), M = await import('/src/racers.ts');
              const L = await R.loadLayout(R.RACES.find(r => r.id === id), A.addArt), out = { art: {}, movers: {} };
              for (const n of names) if (n.startsWith('art_')) { const t = A.artwork(n); if (t) { const c = t.image, d = document.createElement('canvas'), k = Math.min(1, 1024 / Math.max(c.width, c.height)); d.width = Math.round(c.width * k); d.height = Math.round(c.height * k); const x = d.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(c, 0, 0, d.width, d.height); out.art[n] = d.toDataURL('image/png'); } }
              const V = A.artwork('sky').constructor, seen = new Set(); let P, Q; try { const m = [...L.world.movers, ...(L.next?.movers ?? [])]; for (const q of m) { if (seen.has(q)) continue; seen.add(q);
                const p = { set(x, y, z) { this.x = x; this.y = y; this.z = z; return this; }, copy(v) { return this.set(v.x, v.y, v.z); }, x: 0, y: 0, z: 0 }; const pos = T ? new T.Vector3() : p, rot = T ? new T.Quaternion() : null; M.moverPose(q, 0, pos, rot); (out.movers[q.id] ??= []).push([pos.x, pos.y, pos.z, rot.x, rot.y, rot.z, rot.w]); } } catch (e) { out.warn = String(e); }
              return JSON.stringify(out); })(%s, %s)""" % (json.dumps(i), json.dumps(names[i]))
            r = call('Runtime.evaluate', {'expression': js, 'awaitPromise': True, 'returnByValue': True}, s)
            if 'exceptionDetails' in r: raise SystemExit(r['exceptionDetails'].get('exception', {}).get('description', r))
            d = json.loads(r['result']['value']); os.makedirs(f'{CACHE}/{i}', exist_ok=True); json.dump(d['movers'], open(f'{CACHE}/{i}/movers.json', 'w'))
            for n, u in d['art'].items(): open(f'{CACHE}/{i}/{n}.png', 'wb').write(base64.b64decode(u.split(',')[1]))
            print(i, len(d['art']), 'pictures', {a: len(b) for a, b in d['movers'].items()}, d.get('warn', ''))
    finally: timer.cancel(); p.kill(); p.wait(); shutil.rmtree(work, ignore_errors=True)


def gauss(a, r):
    """Blur of a float picture, one axis after the other."""
    n = int(3 * r) + 1; k = np.exp(-.5 * (np.arange(-n, n + 1) / r) ** 2).astype(np.float32); k /= k.sum()
    for ax in (0, 1): p = np.pad(a, [(n, n) if i == ax else (0, 0) for i in range(a.ndim)], 'edge'); a = sum(w * np.take(p, range(i, i + a.shape[ax]), ax) for i, w in enumerate(k))
    return a

def finish(im, j):
    """Glow round the lights, darker corners. Takes a picture, gives floats."""
    from PIL import Image, ImageFilter
    a = np.asarray(im).astype(np.float32) / 255; s = im.width / 2560
    hot = Image.fromarray((np.clip((a - .72) / .28, 0, 1) ** 1.5 * 255).astype(np.uint8)); g = sum(np.asarray(hot.filter(ImageFilter.GaussianBlur(r * s * (1 if im.width > im.height else 1.6)))).astype(np.float32) / 255 * k for r, k in ((14, .10), (60, .10))); a = 1 - (1 - a) * (1 - np.clip(g * j['glow'], 0, 1) * np.array((1, .82, .6), np.float32))
    y, x = np.mgrid[0:im.height, 0:im.width].astype(np.float32); x = x / im.width * 2 - 1; y = y / im.height * 2 - 1; v = np.clip(1 - j['vignette'] * np.clip((np.abs(x) ** 2.6 + np.abs(y) ** 2.6 * .55) , 0, 1.4), 0, 1); return a * v[..., None]

def pack(job):
    """Gives both renders the finish of a photograph, puts the dark rooms into the lit picture along the outlines and saves within the size limits."""
    from PIL import Image, ImageDraw
    j = json.load(open(job)); lit = Image.open(j['lit']).convert('RGB'); W, Ht = lit.size; rng = np.random.default_rng(1)
    a = finish(lit, j); grain = rng.normal(0, .006, a.shape[:2])[..., None].astype(np.float32); full = Image.fromarray((np.clip(a + grain, 0, 1) * 255 + .5).astype(np.uint8))
    off = Image.open(j['off']).convert('RGB'); w, h = off.size; small = full.resize((w, h), Image.LANCZOS); mask = Image.new('L', (w * 4, h * 4), 0); d = ImageDraw.Draw(mask)
    for q in j['areas']: d.polygon([(x * w / 25, y * h / 25) for x, y in q], fill=255)
    mask = mask.resize((w, h), Image.LANCZOS); m = np.asarray(mask).astype(np.float32)[..., None] / 255; r = j['blur'] * w / 100 * (1 if w > h else 1.7); o = finish(off, j); soft = lambda q: gauss(q, r)
    dark = soft(o * m) / np.maximum(soft(m), .02); both = np.asarray(small).astype(np.float32) / 255 * (1 - m) + dark * m; small = Image.fromarray((np.clip(both, 0, 1) * 255 + .5).astype(np.uint8))
    full.save(j['look'] + '.jpg', quality=90); small.save(j['look'] + '_off.jpg', quality=90)
    for im, f, kb in ((full, j['web'], j['kb'][0]), (small, j['web_off'], j['kb'][1])):
        if not f: continue
        for q in (88, 85, 82, 79, 76, 72, 68, 64, 60, 55, 50, 44, 38):
            im.save(f, quality=q, method=6)
            if os.path.getsize(f) < kb * 1000: break
        print(os.path.basename(f), im.size, 'quality', q, os.path.getsize(f) // 1000, 'KB')


if __name__ == '__main__' and 'bpy' not in sys.modules:
    if sys.argv[1:2] == ['art']: art(sys.argv[2].split(',') if len(sys.argv) > 2 else list(ROOMS))
    elif sys.argv[1:2] == ['pack']: pack(sys.argv[2])
    else: print(__doc__)
    sys.exit()

import bpy
from mathutils import Matrix, Vector
from bpy_extras.object_utils import world_to_camera_view


def _houses():
    """houses.py renders as soon as it is run, so it is read here without its last line."""
    import types
    f = os.path.join(HERE, 'houses.py'); m = types.ModuleType('houses'); m.__file__ = f; src = open(f).read().rstrip(); assert src.endswith('\nmain()'); exec(compile(src[:-len('main()')], f, 'exec'), m.__dict__); return m
_argv = sys.argv; sys.argv = sys.argv[:1]; H = _houses(); sys.argv = _argv
CELLS, LAMPS, ROOMMATS, STATE = [], [], [], {}
WARM = (1., .56, .24)      # about 2700 K beside the evening sky
lin = H.lin


def start(seed=4):
    bpy.ops.wm.read_factory_settings(use_empty=True); H.G.clear(); H.KINDS.clear(); H.R = np.random.default_rng(seed); H.palette(); CELLS.clear(); LAMPS.clear(); ROOMMATS.clear(); STATE.clear(); STATE['made'] = {}
    H.mat('grass', '#86a049', .75, .34, .03, leaf=.35); H.mat('lawn', '#56682f', .95, 0, dirt=.35, grain=.6, scale=30); H.mat('leaf3', '#6d8a3e', .6, .35, .03, leaf=.4)  # evening greens, less loud than on the old street models
    H.mat('cut', '#efe6d6', .7, .03, dirt=.08); H.mat('board', '#b98a5a', .55, .12, .01, grain=.25, scale=18); H.mat('shade', '#3a332e', .9, .05); H.mat('hill', '#55694a', 1., .1, dirt=.3); H.mat('far', '#7b8a86', 1., .05); H.mat('road', '#66636a', .9, .03, dirt=.1, grain=.9, scale=70); H.mat('line', '#e9dfc8', .8, .05)
    c = bpy.data.collections.new('rooms'); bpy.context.scene.collection.children.link(c); STATE['rooms'] = c


# ---------------------------------------------------------------- light
def sky(low='#ff9a50', mid='#f0a583', high='#6f93c4', strength=1.2, glow=1.3):
    """Peach at the horizon to dusty blue above, a little brighter where the sun goes down."""
    w = bpy.data.worlds.new('w'); bpy.context.scene.world = w; w.use_nodes = True; T = w.node_tree; N, L = T.nodes, T.links; tc, sp, mr, ramp = N.new('ShaderNodeTexCoord'), N.new('ShaderNodeSeparateXYZ'), N.new('ShaderNodeMapRange'), N.new('ShaderNodeValToRGB'); L.new(tc.outputs['Generated'], sp.inputs[0]); L.new(sp.outputs[2], mr.inputs[0]); mr.inputs[1].default_value, mr.inputs[2].default_value = -.1, .5
    L.new(mr.outputs[0], ramp.inputs[0]); e = ramp.color_ramp.elements; e[0].position, e[0].color = .0, tuple(np.array(lin(low)) * .5); e[1].position, e[1].color = 1, lin(high)
    for p, c in ((.165, low), (.27, mid), (.55, high)): q = e.new(p); q.color = lin(c)
    # thin streaks of evening cloud
    mp, no, cr, mx = N.new('ShaderNodeMapping'), N.new('ShaderNodeTexNoise'), N.new('ShaderNodeMapRange'), N.new('ShaderNodeMix'); mp.inputs['Scale'].default_value = (2.2, 2.2, 13); no.inputs['Detail'].default_value = 7; no.inputs['Roughness'].default_value = .58; L.new(tc.outputs['Generated'], mp.inputs[0]); L.new(mp.outputs[0], no.inputs['Vector']); L.new(no.outputs[0], cr.inputs[0]); cr.inputs[1].default_value, cr.inputs[2].default_value, cr.inputs[4].default_value = .48, .8, .6
    mx.data_type = 'RGBA'; L.new(cr.outputs[0], mx.inputs[0]); L.new(ramp.outputs[0], mx.inputs[6]); mx.inputs[7].default_value = tuple(np.array(lin('#ffc9a0')) * glow); L.new(mx.outputs[2], N['Background'].inputs[0]); N['Background'].inputs[1].default_value = strength

def sun(strength=8.5, color=(1, .58, .27), towards=(-.80, -.56, .38), soft=2.2):
    """towards: the direction to the sun. It leaves everything K.room() makes alone."""
    s = bpy.data.lights.new('sun', 'SUN'); s.energy = strength; s.color = color; s.angle = math.radians(soft); o = bpy.data.objects.new('sun', s); bpy.context.scene.collection.objects.link(o); o.rotation_euler = Vector(towards).to_track_quat('Z', 'Y').to_euler(); STATE['sun'] = o; return o

def lamp(x, y, z, watts=20, size=.08, color=WARM, down=None):
    """A warm lamp that goes out in the off picture. down: (w, d) makes it a soft panel shining down instead of a bulb."""
    l = bpy.data.lights.new('lamp', 'AREA' if down else 'POINT'); l.energy = watts; l.color = color
    if down: l.shape = 'RECTANGLE'; l.size, l.size_y = down
    else: l.shadow_soft_size = size
    o = bpy.data.objects.new('lamp', l); o.location = (x, y, z); o.visible_camera = o.visible_glossy = False; bpy.context.scene.collection.objects.link(o); LAMPS.append(o); return o


# ---------------------------------------------------------------- game rooms
def cell(name, x0, x1, z0, z1, y=0., outline=None):
    """outline: other corners than those of the rectangle, [(x, z), ...] clockwise from top left (an attic under its roof)."""
    c = dict(name=name, x0=x0, x1=x1, z0=z0, z1=z1, y=y, outline=outline or [(x0, z1), (x1, z1), (x1, z0), (x0, z0)], label=((x0 + x1) / 2, z0 + .1 * (z1 - z0)), depth=2.5); CELLS.append(c); return c
def label(c, dx=0., dz=0.): c['label'] = (c['label'][0] + dx, c['label'][1] + dz)

def islands(p, tri):
    """For every triangle the box of the loose part it belongs to."""
    _, k = np.unique(np.round(p * 50).astype(np.int64), axis=0, return_inverse=True); t = k.reshape(-1)[tri]; lab = np.arange(t.max() + 1)
    while True:
        lo = lab[t].min(1); new = lab.copy(); [np.minimum.at(new, t[:, i], lo) for i in range(3)]; new = np.minimum(new, new[new]); new = new[new]
        if (new == lab).all(): break
        lab = new
    root = lab[t[:, 0]]; box = np.empty((len(lab), 6)); box[:, ::2] = 1e9; box[:, 1::2] = -1e9
    for a in range(3): v = p[:, a][tri]; np.minimum.at(box[:, a * 2], root, v.min(1)); np.maximum.at(box[:, a * 2 + 1], root, v.max(1))
    return box[root], root

def clip(T, axis, sign, at):
    """Keeps what has sign * coordinate <= sign * at. T: triangles, 3 corners, position and everything else."""
    d = sign * (T[:, :, axis] - at); inn = d <= 0; n = inn.sum(1); out = [T[n == 3]]
    for k in (1, 2):
        q = T[n == k]; dd = d[n == k]; i = inn[n == k]
        if not len(q): continue
        s = np.argmax(i if k == 1 else ~i, 1); r = np.arange(len(q)); a, b, c = (q[r, (s + j) % 3] for j in range(3)); da, db, dc = (dd[r, (s + j) % 3][:, None] for j in range(3)); ab = a + (b - a) * (da / (da - db)); ac = a + (c - a) * (da / (da - dc))
        out += [np.stack([a, ab, ac], 1)] if k == 1 else [np.stack([ab, b, c], 1), np.stack([ab, c, ac], 1)]
    return np.concatenate(out)

_img = {}
def image(path, data=False):
    if not os.path.exists(path): return None
    im = bpy.data.images.load(path, check_existing=True); im.colorspace_settings.name = 'Non-Color' if data else 'sRGB'; return im

def _level(race):
    im = bpy.data.images.load(f'{ROOT}/public/rooms/{race}.hdr'); im.colorspace_settings.name = 'Non-Color'; a = np.empty(im.size[0] * im.size[1] * 4, np.float32); im.pixels.foreach_get(a); a = np.minimum(20, a.reshape(im.size[1], im.size[0], 4) @ np.array((.3, .5, .2, 0), np.float32)); w = np.sin((np.arange(len(a)) + .5) / len(a) * math.pi); bpy.data.images.remove(im); return max(1e-3, float((a.mean(1) * w).sum() / w.sum()))

def _material(race, page, name, meta, level, bake, tint, shade_=0.):
    """As the game does it: colour of the corner x surface picture x baked light. On top of that it takes light from the lamps of this scene."""
    f = meta['materials'].get(name, {}); m = bpy.data.materials.new(f'{race}/{page}/{name}'); m.use_nodes = True; T = m.node_tree; N, L = T.nodes, T.links; p = N['Principled BSDF']; m.cycles.emission_sampling = 'NONE'; info = dict(m=m, bake=None, own=0.)
    p.inputs['Roughness'].default_value = max(.12, f.get('rough', .6)); p.inputs['Metallic'].default_value = f.get('metal', 0)
    if name == 'sky':
        g, r = N.new('ShaderNodeNewGeometry'), N.new('ShaderNodeRGB'); r.outputs[0].default_value = lin('#e9a981'); L.new(r.outputs[0], p.inputs['Emission Color']); p.inputs['Base Color'].default_value = (0, 0, 0, 1); p.inputs['Emission Strength'].default_value = .75; ROOMMATS.append(dict(m=m, bake=None, own=.75, off=.3, p=p)); return m
    if name == 'pad': p.inputs['Base Color'].default_value = p.inputs['Emission Color'].default_value = (.04, .5, .9, 1); p.inputs['Emission Strength'].default_value = 1.; ROOMMATS.append(dict(m=m, bake=None, own=1., off=.05, p=p)); return m
    c = N.new('ShaderNodeVertexColor'); c.layer_name = 'Col'; out = c.outputs[0]; pic = image(f'{CACHE}/{race}/{name}.png') if name.startswith('art_') else image(f'{ROOT}/public/surfaces/{f["surf"]}.jpg') if f.get('surf') else None
    def mul(a, b): x = N.new('ShaderNodeMix'); x.data_type = 'RGBA'; x.blend_type = 'MULTIPLY'; x.inputs[0].default_value = 1; L.new(a, x.inputs[6]); L.new(b, x.inputs[7]) if hasattr(b, 'links') else setattr(x.inputs[7], 'default_value', b); return x.outputs[2]
    if name.startswith('art_') and not pic: print('no picture for', race, name)
    if pic: i = N.new('ShaderNodeTexImage'); i.image = pic; u = N.new('ShaderNodeUVMap'); u.uv_map = 'UVMap'; L.new(u.outputs[0], i.inputs[0]); tex = i.outputs[0]; out = mul(out, tex)
    if f.get('normal') and f.get('surf'):
        nm = image(f'{ROOT}/public/surfaces/{f["surf"]}_n.jpg', True)
        if nm: i = N.new('ShaderNodeTexImage'); i.image = nm; u = N.new('ShaderNodeUVMap'); u.uv_map = 'UVMap'; L.new(u.outputs[0], i.inputs[0]); q = N.new('ShaderNodeNormalMap'); q.uv_map = 'UVMap'; q.inputs['Strength'].default_value = f['normal']; L.new(i.outputs[0], q.inputs['Color']); L.new(q.outputs[0], p.inputs['Normal'])
    L.new(out, p.inputs['Base Color'])
    if name in ('wool', 'fabric'): p.inputs['Specular IOR Level'].default_value = .15
    glow = 7. if name == 'glow' else 2.2 if name.startswith('art_neon') else .9 if name.startswith('art_tv') else 0
    if glow:
        if pic: L.new(tex, p.inputs['Emission Color'])
        else: p.inputs['Emission Color'].default_value = (*WARM, 1) if name == 'glow' else (1, 1, 1, 1)
        p.inputs['Base Color'].links and L.remove(p.inputs['Base Color'].links[0]); p.inputs['Base Color'].default_value = (.05, .04, .03, 1); p.inputs['Emission Strength'].default_value = glow; ROOMMATS.append(dict(m=m, bake=None, own=glow, off=.02, p=p)); return m
    lm = image(f'{ROOT}/public/rooms/{race}_{page}.jpg') if page in meta['pages'] else None
    if lm and not f.get('metal'):
        i = N.new('ShaderNodeTexImage'); i.image = lm; u = N.new('ShaderNodeUVMap'); u.uv_map = 'Light'; L.new(u.outputs[0], i.inputs[0]); k = meta['pages'][page]['scale'] / level
        bw = N.new('ShaderNodeRGBToBW'); L.new(i.outputs[0], bw.inputs[0]); x = bw.outputs[0]  # e / (1 + max(0, e - 1.4) * .34), the game's own way of holding sun patches back
        for op, v in (('MULTIPLY', k), ('SUBTRACT', 1.1), ('MAXIMUM', 0), ('MULTIPLY', .8), ('ADD', 1)): q = N.new('ShaderNodeMath'); q.operation = op; L.new(x, q.inputs[0]); q.inputs[1].default_value = v; x = q.outputs[0]
        q = N.new('ShaderNodeMath'); q.operation = 'DIVIDE'; q.inputs[0].default_value = k; L.new(x, q.inputs[1]); held = N.new('ShaderNodeVectorMath'); held.operation = 'SCALE'; L.new(i.outputs[0], held.inputs[0]); L.new(q.outputs[0], held.inputs['Scale'])
        dim = N.new('ShaderNodeMapRange'); L.new(bw.outputs[0], dim.inputs[0]); dim.inputs[1].default_value, dim.inputs[2].default_value, dim.inputs[3].default_value, dim.inputs[4].default_value = 0, .5 / k, .3, 0; up = N.new('ShaderNodeVectorMath'); up.operation = 'ADD'; L.new(held.outputs[0], up.inputs[0]); L.new(dim.outputs[0], up.inputs[1])  # floor baked black under things that are gone
        lp = N.new('ShaderNodeLightPath'); cam = N.new('ShaderNodeMapRange'); L.new(lp.outputs['Is Diffuse Ray'], cam.inputs[0]); cam.inputs[3].default_value, cam.inputs[4].default_value = 1, .25; em = mul(mul(out, up.outputs[0]), (*tint, 1)); g = N.new('ShaderNodeMath'); g.operation = 'MULTIPLY'; L.new(cam.outputs[0], g.inputs[0]); g.inputs[1].default_value = bake; L.new(em, p.inputs['Emission Color']); L.new(g.outputs[0], p.inputs['Emission Strength']); ROOMMATS.append(dict(m=m, bake=g.inputs[1], own=bake, tint=em.node.inputs[7], warm=(*tint, 1)))
        if shade_: e2 = mul(out, (1., .62, .3, 1)); ad = N.new('ShaderNodeVectorMath'); ad.operation = 'MULTIPLY_ADD'; L.new(e2, ad.inputs[0]); v = N.new('ShaderNodeValue'); v.outputs[0].default_value = shade_; L.new(v.outputs[0], ad.inputs[1]); L.new(em, ad.inputs[2]); L.new(ad.outputs[0], p.inputs['Emission Color']); ROOMMATS.append(dict(m=m, bake=None, own=shade_, off=0., value=v.outputs[0]))
    if name in ('linen', 'leaf'): tr, mx = N.new('ShaderNodeBsdfTranslucent'), N.new('ShaderNodeMixShader'); mx.inputs[0].default_value = .4; L.new(out, tr.inputs[0]); o = N['Material Output']; L.new(p.outputs[0], mx.inputs[1]); L.new(tr.outputs[0], mx.inputs[2]); L.new(mx.outputs[0], o.inputs[0])
    return m

def _read(race):
    """All triangles of a room in the game's own axes (y up): {(page, material): (n, 3, 14)} with position, normal, two uvs and colour."""
    old = set(bpy.data.objects); bpy.ops.import_scene.gltf(filepath=f'{ROOT}/public/rooms/{race}.glb'); new = [o for o in bpy.data.objects if o not in old]; bpy.context.view_layer.update(); f = f'{CACHE}/{race}/movers.json'
    if not os.path.exists(f): print('!! no pictures and movers for', race, '- run: python3 tools/blender/dollhouse.py art', race)
    move = json.load(open(f)) if os.path.exists(f) else {}; got = {}
    for o in new:
        if o.type != 'MESH': continue
        top = o
        while top.parent: top = top.parent
        page = re.sub(r'[._]\d+$', '', top.name); me = o.data; me.calc_loop_triangles(); n = len(me.loop_triangles); li = np.empty(n * 3, np.int32); me.loop_triangles.foreach_get('loops', li); nl = len(me.loops)
        get = lambda c, k, a, q: (lambda b: (c.foreach_get(a, b), b.reshape(-1, q))[1])(np.empty(k * q, np.float32)); vi = np.empty(nl, np.int32); me.loops.foreach_get('vertex_index', vi); M = np.array(o.matrix_world); P = get(me.vertices, len(me.vertices), 'co', 3) @ M[:3, :3].T + M[:3, 3]; Nn = get(me.corner_normals, nl, 'vector', 3) @ M[:3, :3].T; uv = [get(l.data, nl, 'uv', 2) for l in me.uv_layers][:2]
        while len(uv) < 2: uv.append(np.zeros((nl, 2), np.float32))
        ca = me.color_attributes[0] if me.color_attributes else None; C = np.ones((nl, 3), np.float32) if ca is None else get(ca.data, len(ca.data), 'color', 4)[:, :3]; C = C[vi] if ca is not None and ca.domain == 'POINT' else C
        g = lambda a: np.stack([a[:, 0], a[:, 2], -a[:, 1]], 1); T = np.concatenate([g(P)[vi], g(Nn), *uv, C], 1)[li].reshape(n, 3, 13).astype(np.float64); mt = re.sub(r'\.\d+$', '', me.materials[0].name if me.materials else 'matte')
        if page in move:
            for x, y, z, a, b, c, w in move[page]: from_q = np.array(Matrix.Rotation(0, 3, 'X')) if not w and not a and not b and not c else np.array(__import__('mathutils').Quaternion((w, a, b, c)).to_matrix()); Q = T.copy(); Q[..., :3] = Q[..., :3] @ from_q.T + (x, y, z); Q[..., 3:6] = Q[..., 3:6] @ from_q.T; got.setdefault((page, mt), []).append(Q)
        else: got.setdefault((page, mt), []).append(T)
    mats = {m for o in new if o.type == 'MESH' for m in o.data.materials if m}; [bpy.data.objects.remove(o) for o in new]; [bpy.data.materials.remove(m) for m in mats]; bpy.ops.outliner.orphans_purge(do_recursive=True); return {k: np.concatenate(v) for k, v in got.items()}

def _sheets(race, name, quads, color=None):
    me = bpy.data.meshes.new(f'{race}/{name}'); me.from_pydata([p for q in quads for p in q], [], [tuple(range(4 * i, 4 * i + 4)) for i in range(len(quads))]); m = bpy.data.materials.new(me.name); m.use_nodes = True; T = m.node_tree; N, L = T.nodes, T.links; p = N['Principled BSDF']; m.cycles.emission_sampling = 'NONE'; p.inputs['Roughness'].default_value = .9
    if name == 'sky':  # the evening outside, behind the panes
        z0, z1 = min(p[2] for q in quads for p in q), max(p[2] for q in quads for p in q); g, x, r, c = N.new('ShaderNodeNewGeometry'), N.new('ShaderNodeSeparateXYZ'), N.new('ShaderNodeMapRange'), N.new('ShaderNodeValToRGB'); L.new(g.outputs['Position'], x.inputs[0]); L.new(x.outputs[2], r.inputs[0]); r.inputs[1].default_value, r.inputs[2].default_value = z0, z1; L.new(r.outputs[0], c.inputs[0]); e = c.color_ramp.elements; e[0].position, e[0].color = .3, lin('#e8a06c'); e[1].position, e[1].color = 1, lin('#6f86a8'); q = e.new(.62); q.color = lin('#e2b59c'); L.new(c.outputs[0], p.inputs['Emission Color']); p.inputs['Base Color'].default_value = (0, 0, 0, 1); p.inputs['Emission Strength'].default_value = .8; ROOMMATS.append(dict(m=m, bake=None, own=.8, off=.45, p=p))
    else: p.inputs['Base Color'].default_value = (*(color * .92), 1); p.inputs['Emission Color'].default_value = (*(color * (1, .82, .6)), 1); p.inputs['Emission Strength'].default_value = .3; ROOMMATS.append(dict(m=m, bake=None, own=.3, off=.05, p=p))
    me.materials.append(m); o = bpy.data.objects.new(me.name, me); o.visible_shadow = name != 'sky'; STATE['rooms'].objects.link(o)

def room(c, race, look='-z', drop=(), keep=(), cut=0., clear=26., lid=.5, pan=0., bake=1., tint=(1., .84, .64), lamp_=1., fill=1., wall=14., stretch=.12, bulbs=10, **more):
    """Fits a finished game room into a cell. See the head of this file."""
    lamp_ = more.get('lamp', lamp_); unit_, X, Y, Z = ROOMS[race]; meta = json.load(open(f'{ROOT}/public/rooms/{race}.json')); level = _level(race); u = 1 / unit_; box = np.array([X, Y, Z], float)
    d = {'+x': (1, 0, 0), '-x': (-1, 0, 0), '+z': (0, 0, 1), '-z': (0, 0, -1)}[look]; r = np.cross(d, (0, 1, 0)).astype(float); d = np.array(d, float); ax, ay = int(np.argmax(np.abs(r))), int(np.argmax(np.abs(d))); sr, sd = r[ax], d[ay]
    left, right = sorted(box[ax] * sr); front, back = sorted(box[ay] * sd); front += (cut + 2.5) * u; cw, ch = c['x1'] - c['x0'], c['z1'] - c['z0']; k = ch / (Y[1] - Y[0]); kx = float(np.clip(cw / (right - left), k * (1 - stretch), k * (1 + stretch))); shown = cw / kx; spare = (right - left) - shown
    if spare < -.5: print(f'!! {race} is {-spare * kx:.2f} m too narrow for its cell')
    mid = (left + right) / 2 + pan * max(0, spare) / 2; l0, r0 = mid - shown / 2, mid + shown / 2; ky = k; th = wall * u; c['depth'] = (back - front) * ky; c['wall'] = th * k; bulb = []; count = 0; windows = False; paint = [[], []]
    parts = _read(race); glow = []
    for (page, name), T in parts.items():
        if name == 'glow': b, root = islands(T[..., :3].reshape(-1, 3), np.arange(len(T) * 3).reshape(-1, 3)); glow += [b[root == i][0] for i in np.unique(root)]
    if len(glow) <= bulbs * 2:
        for (page, name), T in list(parts.items()):
            if name in ('glow', 'sky', 'pad', 'metal') or name.startswith('art_'): continue
            b, root = islands(T[..., :3].reshape(-1, 3), np.arange(len(T) * 3).reshape(-1, 3)); hood = np.zeros(len(T), bool)
            for e in glow: m = [(e[0] + e[1]) / 2, (e[2] + e[3]) / 2, (e[4] + e[5]) / 2]; hood |= np.all([(b[:, 2 * i] < m[i]) & (b[:, 2 * i + 1] > m[i]) for i in (0, 2)], 0) & (b[:, 2] < m[1] + 12 * u) & (b[:, 3] > m[1] - 4 * u) & np.all([b[:, 2 * i + 1] - b[:, 2 * i] < 75 * u for i in range(3)], 0) & np.all([b[:, 2 * i + 1] - b[:, 2 * i] > 9 * u for i in range(3)], 0)
            if hood.any(): parts[page, name] = T[~hood]; parts[page, name + '|shade'] = T[hood]
    for (page, name), T in parts.items():
        if not len(T): continue
        name, _, hooded = name.partition('|')
        b, root = islands(T[..., :3].reshape(-1, 3), np.arange(len(T) * 3).reshape(-1, 3)); gone = np.zeros(len(T), bool); lo, hi = (b[:, ay * 2] * sd, b[:, ay * 2 + 1] * sd) if sd > 0 else (b[:, ay * 2 + 1] * sd, b[:, ay * 2] * sd); gone |= (lo < front + clear * u) & (hi - lo < .8 * (back - front)) & (b[:, 3] > Y[0] + .6 * u)
        inside = lambda q: np.all([b[:, i] >= q[i] if i % 2 == 0 else b[:, i] <= q[i] for i in range(6)], 0)
        for q in drop: gone |= inside(q)
        for q in keep: gone &= ~inside(q)
        if name == 'glow':
            for i in np.unique(root[~gone]): e = b[root == i][0]; bulb.append(((e[0] + e[1]) / 2, (e[2] + e[3]) / 2, (e[4] + e[5]) / 2, max(e[1] - e[0], e[3] - e[2], e[5] - e[4])))
        dep = T[..., ay] * sd; hi3 = T[..., 1].max(1); gone |= (dep.max(1) < front + 9 * u) & (hi3 > Y[0] + .6 * u) & (dep.max(1) - dep.min(1) < 9 * u) & (hi - lo > .8 * (back - front)); T = T[~gone]
        if name == 'sky': windows = True; continue
        if name == 'plaster':
            for e, side in ((left, 0), (right, 1)): q = T[(np.abs(T[..., ax] * sr - e).max(1) < 2 * u) & (T[..., 1].mean(1) > (Y[0] + Y[1]) / 2)]; paint[side] += [(np.linalg.norm(np.cross(t[1, :3] - t[0, :3], t[2, :3] - t[0, :3])), *t[:, 10:13].mean(0)) for t in q[:400]]
        for a, s, v in ((ay, sd, None), (1, 1, Y[1] - lid * u), (1, -1, Y[0] - 1 * u)): T = clip(T, a, -s, front * s) if v is None else clip(T, a, s, v)
        for e, side in ((l0 - (th if spare < 1 or l0 <= left + .5 else 0), -1), (r0 + (th if spare < 1 or r0 >= right - .5 else 0), 1)): T = clip(T, ax, side * sr, e * sr)
        T = clip(T, ay, sd, (back + th) * sd)
        if not len(T): continue
        P = np.stack([(T[..., ax] * sr - mid) * kx + (c['x0'] + c['x1']) / 2, (T[..., ay] * sd - front) * ky + c['y'], (T[..., 1] - Y[0]) * k + c['z0']], -1).reshape(-1, 3); Nn = np.stack([T[..., 3 + ax] * sr / kx, T[..., 3 + ay] * sd / ky, T[..., 4] / k], -1).reshape(-1, 3); Nn /= np.maximum(np.linalg.norm(Nn, axis=1), 1e-9)[:, None]
        n = len(T); me = bpy.data.meshes.new(f'{race}/{page}/{name}'); me.vertices.add(n * 3); me.vertices.foreach_set('co', P.astype(np.float32).ravel()); me.loops.add(n * 3); me.loops.foreach_set('vertex_index', np.arange(n * 3, dtype=np.int32)); me.polygons.add(n); me.polygons.foreach_set('loop_start', np.arange(0, n * 3, 3, dtype=np.int32)); me.update()
        for i, w in enumerate(('UVMap', 'Light')): me.uv_layers.new(name=w).data.foreach_set('uv', T[..., 6 + i * 2:8 + i * 2].astype(np.float32).ravel())
        col = np.ones((n * 3, 4), np.float32); col[:, :3] = T[..., 10:13].reshape(-1, 3); me.color_attributes.new('Col', 'FLOAT_COLOR', 'CORNER').data.foreach_set('color', col.ravel()); me.polygons.foreach_set('use_smooth', np.ones(n, bool)); me.normals_split_custom_set(Nn.tolist()); me.materials.append(_material(race, page, name, meta, level, bake, tint, 1.7 * lamp_ if hooded else 0.)); o = bpy.data.objects.new(me.name, me); STATE['rooms'].objects.link(o); count += n
    D = c['depth'] + th * k; w = th * k; a0, a1, y0, y1, h0, h1 = c['x0'] - w - .005, c['x1'] + w + .005, c['y'] + .03, c['y'] + D + .005, c['z0'], c['z1']
    if windows: _sheets(race, 'sky', [[(a0, y1, h0), (a1, y1, h0), (a1, y1, h1), (a0, y1, h1)], [(a0, y0, h0), (a0, y1, h0), (a0, y1, h1), (a0, y0, h1)], [(a1, y0, h0), (a1, y1, h0), (a1, y1, h1), (a1, y0, h1)]])
    for side, x, off in ((0, c['x0'], l0 - left), (1, c['x1'], right - r0)):  # where the room goes on beyond the cell, a plain wall in its own colour
        if off > 1 * u: q = np.array(paint[side] or paint[1 - side] or [(1, .7, .66, .6)]); _sheets(race, 'side', [[(x, y0, h0), (x, y1, h0), (x, y1, h1), (x, y0, h1)]], (q[:, 1:] * q[:, :1]).sum(0) / q[:, 0].sum())
    to = lambda p: ((p[ax] * sr - mid) * kx + (c['x0'] + c['x1']) / 2, (p[ay] * sd - front) * ky + c['y'], (p[1] - Y[0]) * k + c['z0']); bulb = [b for b in bulb if l0 < b[ax] * sr < r0]; many = len(bulb) > bulbs
    for b in sorted(bulb, key=lambda b: -b[3])[:bulbs]: x, y, z = to(b); lamp(x, y, z - b[3] * k * .4, lamp_ * (34 if not many else 6) , max(.03, b[3] * k * .55))
    if fill: q = lamp((c['x0'] + c['x1']) / 2, c['y'] + c['depth'] * .42, c['z1'] - .06, fill * 38, down=(cw * .75, c['depth'] * .6), color=(1., .66, .36)); q.data.spread = math.radians(150)
    print(f"{race}: {count} triangles, {len(bulb)} bulbs, scale {k * 100 * u:.2f}, wide {kx / k:.2f}, spare {spare * unit_:.0f} cm, depth {c['depth']:.2f} m, level {level:.2f}"); c['race'] = race


# ---------------------------------------------------------------- house round the cells
def walls(x0, x1, z0, z1, m='cut', y=0., thick=.1, back='shade'):
    """Front edge of everything between the cells, and a light-tight box behind every cell."""
    xs = sorted({x0, x1, *(np.clip(v, x0, x1) for c in CELLS for v in (c['x0'], c['x1']))}); zs = sorted({z0, z1, *(np.clip(v, z0, z1) for c in CELLS for v in (c['z0'], c['z1']))})
    for a, b in zip(zs, zs[1:]):
        run = None
        for l, r in [*zip(xs, xs[1:]), (None, None)]:
            solid = l is not None and not any(c['x0'] < (l + r) / 2 < c['x1'] and c['z0'] < (a + b) / 2 < c['z1'] for c in CELLS)
            if solid: run = [run[0], r] if run else [l, r]
            elif run: H.box(m, (run[0] + run[1]) / 2, y + thick / 2, a, run[1] - run[0], thick, b - a, bev=0); run = None
    for c in CELLS:
        w = c.get('wall', .1) + .02; D = c['depth'] + .5; xm = (c['x0'] + c['x1']) / 2; ym = y + .05 + D / 2; cw = c['x1'] - c['x0']; h = c['z1'] - c['z0']
        for s in (-1, 1):  # never into the next room
            near = [abs((n['x0'] if s > 0 else n['x1']) - (c['x1'] if s > 0 else c['x0'])) for n in CELLS if n is not c and n['z0'] < c['z1'] and n['z1'] > c['z0'] and ((n['x0'] + n['x1']) / 2 - xm) * s > 0]; q = min([w + .02, *(g / 2 for g in near)])
            H.box(back, xm + s * (cw / 2 + q), ym, c['z0'] - .1, .04, D, h + .2, bev=0)
        H.box(back, xm, ym, c['z0'] - .06, cw + 2 * w, D, .03, bev=0); H.box('cut', xm, ym, c['z1'] + .005, cw + 2 * w, D, .04, bev=0); H.box(back, xm, y + D + .05, c['z0'] - .1, cw + 2 * w, .04, h + .2, bev=0)

def ground(m='lawn', x=(-60, 60), y=(-40, 90), z=-.03): H.put(m, [(x[0], y[0], z), (x[1], y[0], z), (x[1], y[1], z), (x[0], y[1], z)], [(0, 1, 2, 3)])
def lawn(x, y, not_in=(), n=60000, h=.09, near=None):
    """Blades of grass in a rectangle, none in the rectangles (x0, x1, y0, y1) of not_in."""
    ok = H.out_of(*not_in) if not_in else (lambda a, b: np.ones(len(a), bool)); H.lawn(ok, n, h, x=x, y=y)
def hedge(x0, x1, y, h=1.2, d=.6, m='leaf', n=None):
    """A clipped hedge along the street or behind the garden."""
    H.box('dark', (x0 + x1) / 2, y, 0, x1 - x0 - .1, d - .12, h - .08, bev=.08); k = n or int((x1 - x0) * (h * 2 + d) * 420); q = H.R; p = np.stack([q.uniform(x0, x1, k), y - d / 2 + q.normal(0, .025, k), q.uniform(0, h, k)], 1); up = q.random(k) < d / (h + d); p[up, 1] = q.uniform(y - d / 2, y + d / 2, up.sum()); p[up, 2] = h + q.normal(0, .025, up.sum()); a = q.normal(0, 1, (k, 3)); a /= np.linalg.norm(a, axis=1)[:, None]; b = np.cross(a, q.normal(0, 1, (k, 3))); b /= np.linalg.norm(b, axis=1)[:, None]; s = .06; v = np.stack([p - b * s, p + a * s * .5, p + b * s, p - a * s * .5], 1).reshape(-1, 3); H.put(m, v, [(4 * i, 4 * i + 1, 4 * i + 2, 4 * i + 3) for i in range(k)])
def woods(x0, x1, y, h=5., n=14, m='leaf', seed=2):
    """A row of soft round trees behind everything; out of focus they close the horizon."""
    q = np.random.default_rng(seed)
    for i in range(n):
        x = x0 + (x1 - x0) * (i + q.uniform(.2, .8)) / n; k = h * q.uniform(.65, 1.15); yy = y + q.uniform(-2, 2); H.cyl('bark', (x, yy, 0), (x, yy, k * .5), .16, .1, 8)
        for j in range(12): t = j / 11; r = k * q.uniform(.16, .24) * (1.15 - .55 * t); a = q.uniform(0, 6.3); w = k * .19 * math.sin(math.pi * (.25 + .7 * t)); c = (x + math.cos(a) * w, yy + math.sin(a) * w, k * (.36 + .5 * t)); H.ball('dark', *c, r * .8, .9, 8); H.leaves(m if (i + j) % 3 else 'leaf3', c, (r, r, r * .85), int(900 * r * r) + 90, .13)


# ---------------------------------------------------------------- camera and picture
def build():
    """Turns everything put down with H into objects."""
    G = H.G; made = STATE['made']
    for (m, bev, smooth), (v, f, _) in G.items():
        me = bpy.data.meshes.new(m); me.from_pydata(np.vstack(v).tolist(), [], f); o = bpy.data.objects.new(m, me); bpy.context.scene.collection.objects.link(o); made[m] = made.get(m) or H.material(m); me.materials.append(made[m])
        if smooth: me.polygons.foreach_set('use_smooth', [True] * len(me.polygons))
        if bev: b = o.modifiers.new('b', 'BEVEL'); b.width = bev; b.segments = 2; b.limit_method = 'ANGLE'; b.angle_limit = .6; b.use_clamp_overlap = True
    G.clear(); s = STATE.get('sun')
    if s and not s.light_linking.receiver_collection:
        c = bpy.data.collections.new('no sun'); s.light_linking.receiver_collection = c
        c.children.link(STATE['rooms']); c.collection_children[0].light_linking.link_state = 'EXCLUDE'

def camera(kind="wide", cx=0., width=16., z=3., at=.5, y=0., down=6.5, lens=48., blur=0., upright=True, side=0., eye=None, focus=1.4):
    """Upright walls: the lens is shifted, not tilted. `side` moves the camera sideways in metres without turning it. upright=False tilts it instead (street view from above)."""
    W, Ht = SIZES[kind][:2]; sc = bpy.context.scene; old = sc.camera; S = 36.; sw = S * W / max(W, Ht); sh = S * Ht / max(W, Ht); far = width * lens / sw; c = bpy.data.cameras.new(kind); o = bpy.data.objects.new(kind, c); sc.collection.objects.link(o); c.sensor_width = S; c.sensor_fit = 'AUTO'; c.lens = lens; c.clip_end = 600; t = math.tan(math.radians(down)) if eye is None else (eye - z) / far
    if upright: o.location = (cx + side, y - far, z + far * t); o.rotation_euler = (math.pi / 2, 0, 0); c.shift_y = (-t * lens - (.5 - at) * sh) / S; c.shift_x = -side / far * lens / S
    else: e = math.radians(down); o.location = (cx, y - far * math.cos(e), z + far * math.sin(e)); o.rotation_euler = (math.pi / 2 - e, 0, 0); c.shift_y = -(.5 - at) * sh / S
    if blur: c.dof.use_dof = True; c.dof.focus_distance = far + focus; c.dof.aperture_fstop = lens / 1000 / blur
    sc.camera = o; sc.render.resolution_x, sc.render.resolution_y = W, Ht; STATE['kind'] = kind; bpy.context.view_layer.update(); return o

def project(p):
    sc = bpy.context.scene; v = world_to_camera_view(sc, sc.camera, Vector(p)); return (round(v.x * 100, 2), round((1 - v.y) * 100, 2))
def spots(): return [([project((x, c['y'], z)) for x, z in c['outline']], project((c['label'][0], c['y'], c['label'][1]))) for c in CELLS]

def write(id, kind, sp):
    """Puts the outlines of this picture into src/ui/places/<id>.ts and leaves those of the other one."""
    f = f'{ROOT}/src/ui/places/{id}.ts'; src = open(f).read(); n = lambda p: f'[{p[0]:g}, {p[1]:g}]'; W, Ht = SIZES[kind][:2]; new = f'  {kind}: {{ w: {W}, h: {Ht}, spots: [\n' + ',\n'.join(f"    {{ area: [{', '.join(n(p) for p in a)}], label: {n(l)} }}" for a, l in sp) + '] }'
    out, k = re.subn(r'  %s: \{ w: .*?\}\] \}' % kind, lambda _: new, src, flags=re.S); assert k == 1, 'places file has another form'; out = re.sub(r'/\*\* Placeholder.*?\*/', f'/** Written by tools/blender/dollhouse.py from the 3D positions, together with public/map/{id}*.webp. */', out); open(f, 'w').write(out)

def shade(x, y, h=7., r=2.4, seed=5):
    """A tree outside the picture (to the left, towards the viewer) that throws dappled evening shade over what lies to its right."""
    q = np.random.default_rng(seed); H.cyl('bark', (x, y, 0), (x, y, h * .7), .2, .12, 8)
    for _ in range(7): c = (x + q.uniform(-1, 1) * r * .7, y + q.uniform(-1, 1) * r * .7, h * q.uniform(.55, 1)); H.leaves('leaf', c, (r * .5, r * .5, r * .42), int(130 * r * r), .16)

def lights(on):
    for o in LAMPS: o.hide_render = not on
    for r in ROOMMATS:
        if r['bake']: r['bake'].default_value = r['own'] * (1 if on else .16); r['tint'].default_value = r['warm'] if on else (.62, .8, 1.15, 1)
        elif 'value' in r: r['value'].default_value = r['own'] if on else r['off']
        else: r['p'].inputs['Emission Strength'].default_value = r['own'] if on else r['off']

def cycles(spp, look='AgX - Medium High Contrast', exposure=0.):
    sc = bpy.context.scene; sc.render.engine = 'CYCLES'; c = sc.cycles
    try: p = bpy.context.preferences.addons['cycles'].preferences; p.compute_device_type = 'METAL'; p.get_devices(); [setattr(d, 'use', d.type == 'METAL') for d in p.devices]; c.device = 'GPU'
    except Exception as e: print('cpu', e)
    c.samples = spp; c.use_adaptive_sampling = True; c.adaptive_threshold = .03; c.max_bounces = 6; c.diffuse_bounces = 4; c.glossy_bounces = 3; c.transparent_max_bounces = 12; c.sample_clamp_indirect = 4; c.sample_clamp_direct = 20; c.use_denoising = True; c.caustics_reflective = c.caustics_refractive = False; c.use_light_tree = True
    sc.render.use_persistent_data = True; sc.view_settings.view_transform = 'AgX'; sc.view_settings.look = look; sc.view_settings.exposure = exposure; sc.render.image_settings.file_format = 'PNG'; sc.render.image_settings.color_mode = 'RGB'; sc.render.dither_intensity = 1

def shoot(id, kind='wide', px=640, spp=24, final=False, off=True, exposure=.42, look='AgX - Punchy', blur=.8, vignette=.27, glow=1., spp_off=None, web=None):
    """px: width of a try. final: full size and into the project. web=True puts even a try into the project."""
    import time
    build(); cycles(spp, look, exposure); sc = bpy.context.scene; W, Ht, big, small = SIZES[kind]; web = final if web is None else web; k = 1 if final else px / W; tmp = f'{OUT}/{id}_{kind}'; os.makedirs(OUT, exist_ok=True); sp = spots(); t = time.time()
    for on in (True, False) if off else (True,):
        lights(on); sc.render.resolution_percentage = 100; q = k if on else min(k, .5); sc.render.resolution_x, sc.render.resolution_y = round(W * q), round(Ht * q); sc.cycles.samples = spp if on else (spp_off or max(16, spp // 3)); sc.render.filepath = f'{tmp}{"" if on else "_off"}_raw.png'; bpy.ops.render.render(write_still=True); print(f'{id} {kind} {"lit" if on else "off"}: {time.time() - t:.0f} s'); t = time.time()
    lights(True); sc.render.resolution_x, sc.render.resolution_y = W, Ht; name = id + ('_tall' if kind == 'tall' else ''); m = f'{ROOT}/public/map/{name}'
    json.dump(dict(lit=f'{tmp}_raw.png', off=f'{tmp}_off_raw.png' if off else f'{tmp}_raw.png', areas=[a for a, _ in sp], look=tmp, web=f'{m}.webp' if web else '', web_off=f'{m}_off.webp' if web and off else '', kb=[big, small], blur=blur, vignette=vignette, glow=glow), open(tmp + '.json', 'w'))
    subprocess.run(['python3', os.path.abspath(__file__), 'pack', tmp + '.json'], check=True, env={k: v for k, v in os.environ.items() if not k.startswith('PYTHON')})
    for a, l in sp: xs, ys = [p[0] for p in a], [p[1] for p in a]; print(f'  spot x {min(xs):.1f}-{max(xs):.1f} y {min(ys):.1f}-{max(ys):.1f} = {max(xs) - min(xs):.1f} x {max(ys) - min(ys):.1f} %, label {l}')
    if web: write(id, kind, sp)
