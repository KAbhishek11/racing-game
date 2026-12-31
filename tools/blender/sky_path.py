"""The way in to the sky races in the street: hoops on balloons that curve over the roofs and away, and the tin seaplane of the game (public/models/puddle.glb) that tows the sign. In the camera and the light of street.py.
  OUT=<folder> tools/blend.sh tools/blender/sky_path.py <wide|tall|wide,tall> <hoops,plane,prop> [scale] [samples]   the raw parts to <folder>
  python3 tools/blender/sky_path.py pack <folder> [out]    those to public/map/street_sky*.webp, street_plane*.webp and street_plane_prop*.webp, and the numbers to src/ui/places/street.ts: HOOPS, PLANE and the spot of the sky. With `out` everything goes there and the game stays as it is
  python3 tools/blender/sky_path.py look <folder> <picture>    lays the packed parts over the street, with a grey board where the sign goes
Only this script makes these files. Running the packing of van_street.py again would put its old row of hoops back: run `pack` of this one after it."""
import json, math, os, re, sys, types
import numpy as np
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.join(HERE, '../..')
FRAMES = 6   # the propeller has three blades: after a third of a turn it looks the same again
# hoops: middle, in hundredths, and how many pixels across. plane: its middle, how many pixels long, the way its nose points (0 right, 180 left, less than 0 to us), nose up, leaning over. sign: its middle, and how big it is about
PATHS = {
    'wide': dict(hoops=[(35.4, 29.6, 176), (39.6, 19.2, 134), (47.6, 15.8, 98), (55.6, 27.2, 86), (61.2, 31.4, 68)], plane=(74.4, 14.7, 178, -28, 9, -8), sign=(59.4, 14.7, 16, 8.6)),
    'tall': dict(hoops=[(86.6, 37.8, 132), (91.2, 29.8, 98), (70.6, 16.4, 66), (60.6, 15.9, 55), (52.2, 16.6, 46)], plane=(92.2, 21.8, 122, -28, 9, -8), sign=(68, 22.4, 33, 7.6)),
}


def frame():  # the first half of street.py: sizes, camera and the colours of the picture
    st = types.ModuleType('street'); st.__file__ = os.path.join(HERE, 'street.py'); argv, sys.argv = sys.argv, ['']; code = open(st.__file__).read(); exec(compile(code[:code.index('\nimport bpy')], st.__file__, 'exec'), st.__dict__); sys.argv = argv; return st
nums = lambda b: '[' + ', '.join(f'{round(float(q), 2):g}' for q in b) + ']'


def spot(V, P, plane, roofs):
    """What one presses: the way through the hoops, the sign and the plane, but none of the houses. And the line along the hoops. In hundredths."""
    import cv2
    W, H = V['size']; S = 1600 / max(W, H); w, h = round(W * S), round(H * S); disc = lambda k: cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (k, k)); rings = []; none = lambda: np.zeros((h, w), np.uint8)
    for x, y, d in P['hoops']: q = none(); cv2.ellipse(q, (round(x / 100 * w), round((y / 100 - .13 * d / H) * h)), (round(d * .60 * S), round(d * .80 * S)), 0, 0, 360, 255, -1); rings.append(q)
    hull = lambda q: cv2.fillPoly(none(), [cv2.convexHull(cv2.findNonZero(q))], 255); way = none(); tow = none(); house = none(); sx, sy, sw, sh = P['sign']
    for a, b in zip(rings, rings[1:]): way |= hull(a | b)
    for x, y, a, b in (plane, (sx - sw / 2, sy - sh / 2, sw, sh)): cv2.rectangle(tow, *[tuple(round(float(q)) for q in p) for p in ((x / 100 * w, y / 100 * h), ((x + a) / 100 * w, (y + b) / 100 * h))], 255, -1)
    for q in roofs: cv2.fillPoly(house, [np.round(np.array(q) / 100 * (w, h)).astype(np.int32)], 255)
    free = 255 - cv2.dilate(house, disc(5))
    def line(m, e): m = cv2.morphologyEx(m, cv2.MORPH_OPEN, disc(9)); c = cv2.approxPolyDP(max(cv2.findContours(m, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_NONE)[0], key=cv2.contourArea), e, True)[:, 0].astype(float); s = np.sum(c[:, 0] * np.roll(c[:, 1], -1) - np.roll(c[:, 0], -1) * c[:, 1]); return np.round((c if s > 0 else c[::-1]) / (w, h) * 100, 1)
    return line(cv2.dilate(way | hull(tow) | hull(tow | rings[2]), disc(19)) & free, 3), line((cv2.GaussianBlur(way, (0, 0), 6) // 128 * 255) & free, 1.2)


def pack(src, out):
    import cv2
    from PIL import Image
    st = frame(); info = json.load(open(f'{src}/info.json')); game = out is None; out = out or os.path.join(ROOT, 'public/map'); os.makedirs(out, exist_ok=True); made = {}; pic = lambda f: np.asarray(Image.open(f)).astype(np.float32)
    def save(a, name, limit, q0=92):
        im = Image.fromarray(np.clip(a, 0, 255).astype(np.uint8))
        for q in range(q0, 30, -3):
            im.save(f'{out}/{name}.webp', quality=q, alpha_quality=92, method=6)
            if os.path.getsize(f'{out}/{name}.webp') < limit * 1000: break
        print(name, im.size, 'quality', q, os.path.getsize(f'{out}/{name}.webp') // 1000, 'KB')
    def colour(q, far=0.):   # clear and full, not greyed by the evening as the hills are; far: how much air lies before it
        c = q[..., :3] / 255; l = c.mean(-1, keepdims=True); c = np.clip(l + (c - l) * 1.06, 0, 1); c = c * .8 + c * c * (3 - 2 * c) * .2; c = c + (c - cv2.GaussianBlur(c, (0, 0), 1.2)) * .3; return np.dstack([(c * (1 - far) + np.array([.90, .77, .65]) * far) * 255, q[..., 3]])
    def cut(q, b, k=2):   # without the empty rim: the picture and its place
        ys, xs = np.nonzero(q[..., 3] > 3); h, w = q.shape[:2]; x0, x1, y0, y1 = max(0, xs.min() - k), min(w, xs.max() + k + 1), max(0, ys.min() - k), min(h, ys.max() + k + 1); return q[y0:y1, x0:x1], [b[0] + x0 / w * b[2], b[1] + y0 / h * b[3], (x1 - x0) / w * b[2], (y1 - y0) / h * b[3]]
    s = open(os.path.join(ROOT, 'src/ui/places/street.ts')).read(); s = s[:s.index('type Box')]; e = [json.loads(q) for q in re.findall(r'edge: (\[\[.*?\]\])', s)]; roofs = {'wide': e[:3], 'tall': e[5:8]}   # the houses themselves
    for view, P in PATHS.items():
        mine, V, n = info[view], st.VIEWS[view], '' if view == 'wide' else '_tall'; row, X = [], 2
        for i, b in enumerate(mine['hoops']): c, at = cut(colour(pic(f'{src}/{view}_hoop{i}.png'), (0, 0, .02, .04, .08)[i]), b); row.append((X, c, at)); X += c.shape[1] + 4
        sheet = np.zeros((max(c.shape[0] for _, c, _ in row) + 4, X, 4), np.float32)
        for x, c, _ in row: sheet[2:2 + c.shape[0], x:x + c.shape[1]] = c
        save(sheet, f'street_sky{n}', 118); c, at = cut(colour(pic(f'{src}/{view}_plane.png')), mine['plane']); save(c, f'street_plane{n}', 38)
        save(np.hstack([colour(pic(f'{src}/{view}_prop{i}.png')) for i in range(FRAMES)]), f'street_plane_prop{n}', 38)
        area, edge = spot(V, P, at, roofs[view]); made[view] = dict(hoops=',\n    '.join(f"{{ src: [{x}, 2, {c.shape[1]}, {c.shape[0]}], at: {nums(b)}, pivot: [50, 10] }}" for x, c, b in row), plane=f"{{ at: {nums(at)}, tail: {nums(mine['tail'])}, prop: {{ at: {nums(mine['prop'])}, frames: {FRAMES}, cols: {FRAMES}, s: .16 }} }}", lines=[area.tolist(), edge.tolist()], spot=f"{{ area: [{', '.join(nums(p) for p in area)}], label: {nums(P['sign'][:2])},\n      edge: [{', '.join(nums(p) for p in edge)}] }}", at=at, prop=mine['prop'], tail=mine['tail'], rings=[(x, c.shape[1], c.shape[0], b) for x, c, b in row])
    json.dump(made, open(f'{src}/made.json', 'w'), default=float)
    if game: write(made)


def write(made):
    f = os.path.join(ROOT, 'src/ui/places/street.ts'); t = open(f).read(); a = t.index('export const HOOPS'); a = t.index(' = {', a); b = t.index('] };', a) + 4; t = t[:a] + f" = {{\n  wide: [\n    {made['wide']['hoops']}],\n  tall: [\n    {made['tall']['hoops']}] }};" + t[b:]
    a = t.find('/** The seaplane'); t = (t if a < 0 else t[:a]).rstrip() + f"""
/** The seaplane that tows the sign of the sky: public/map/street_plane.webp and street_plane_tall.webp, without its propeller. `at`: where it flies; `tail`: where the line to the sign starts; `prop`: the propeller, street_plane_prop.webp and street_plane_prop_tall.webp, frames side by side, a third of a turn in all, in `s` seconds. In hundredths of the picture. By tools/blender/sky_path.py, as are the hoops. */
export const PLANE: Record<'wide' | 'tall', {{ at: Box; tail: Pt; prop: {{ at: Box; frames: number; cols: number; s: number }} }}> = {{
  wide: {made['wide']['plane']},
  tall: {made['tall']['plane']} }};
"""
    for view, end in (('wide', '] },\n  tall: { w:'), ('tall', '] } };')):   # the last spot of each view
        e = t.index(end); s = t.rindex('{ area:', 0, e); t = t[:s] + made[view]['spot'] + t[e:]
    open(f, 'w').write(t); print('street.ts written')


def look(src, to, maps=None):
    from PIL import Image, ImageDraw
    st = frame(); made = json.load(open(f'{src}/made.json')); maps = maps or os.path.join(ROOT, 'public/map')
    for view, P in PATHS.items():
        n = '' if view == 'wide' else '_tall'; W, H = st.VIEWS[view]['size']; im = Image.open(f'{ROOT}/public/map/street{n}.webp').convert('RGBA'); m = made[view]; d = ImageDraw.Draw(im); px = lambda b: [round(q / 100 * k) for q, k in zip(b, (W, H, W, H))]
        def lay(q, b): x, y, w, h = px(b); q = q.resize((max(1, w), max(1, h)), Image.LANCZOS); im.alpha_composite(q, (max(0, x), max(0, y)))
        s = Image.open(f'{maps}/street_sky{n}.webp').convert('RGBA'); [lay(s.crop((x, 2, x + w, 2 + h)), b) for x, w, h, b in m['rings'][::-1]]; x, y, w, h = P['sign']; right = m['at'][0] > x; d.line([*px(m['tail']), *px((x + (w / 2 if right else -w / 2), y))], fill=(70, 50, 50), width=3); d.rectangle([*px((x - w / 2, y - h / 2)), *px((x + w / 2, y + h / 2))], fill=(66, 50, 84))
        lay(Image.open(f'{maps}/street_plane{n}.webp').convert('RGBA'), m['at']); q = Image.open(f'{maps}/street_plane_prop{n}.webp').convert('RGBA'); lay(q.crop((0, 0, q.width // FRAMES, q.height)), m['prop']); im.convert('RGB').save(to.replace('.jpg', f'_{view}.jpg'), quality=92)


if sys.argv[1:2] == ['pack']: pack(sys.argv[2], sys.argv[3] if len(sys.argv) > 3 else None); sys.exit()
if sys.argv[1:2] == ['look']: look(*sys.argv[2:]); sys.exit()

if __name__ == '__main__' and '--' in sys.argv:
    # ================================================================ inside Blender
    import bpy, time
    street = types.ModuleType('street'); street.__file__ = os.path.join(HERE, 'street.py'); argv, sys.argv = sys.argv, ['']; exec(compile(open(street.__file__).read(), street.__file__, 'exec'), street.__dict__); sys.argv = argv
    Vector, Matrix, HS, pi, cos, sin = street.Vector, street.Matrix, street.H, math.pi, math.cos, math.sin

    def hoop(i, r):
        """A fat plastic hoop in two colours, ribbons on it, held up by a balloon. Upright, looking along x."""
        a, b = 'sk_' + ('red', 'yellow', 'teal', 'pink', 'blue')[i], 'sk_white'; n, m = 96, 16; rad = .115 * r; at = lambda u, v: (cos(v) * rad, cos(u) * (r + sin(v) * rad), sin(u) * (r + sin(v) * rad)); v = [at(2 * pi * (j / n - k / m / 12), 2 * pi * k / m) for j in range(n) for k in range(m)]; F = {a: [], b: []}   # the net is wound along with the stripes, so they have clean edges
        for j in range(n):
            for k in range(m): w = n // 12 if k == m - 1 else 0; F[b if j % 8 > 4 else a].append((j * m + k, (j - w) % n * m + (k + 1) % m, (j + 1 - w) % n * m + (k + 1) % m, (j + 1) % n * m + k))
        for c, f in F.items(): HS.put(c, v, f, 0, True)
        z = r * 1.50; k = r * .27; HS.tube('sk_white', [(0, 0, r + rad), (.02 * r, .01 * r, r * 1.16), (0, 0, z - k * 1.12)], .018 * r, 6)
        HS.lathe(a, [(0, -1.1 * k), (.12 * k, -1.14 * k), (.06 * k, -1.0 * k), (.3 * k, -.86 * k), (.66 * k, -.52 * k), (.90 * k, -.1 * k), (.94 * k, .25 * k), (.80 * k, .66 * k), (.5 * k, .92 * k), (.2 * k, 1.01 * k), (0, 1.03 * k)], 0, 0, z, 28)

    def plane():
        """The game's own seaplane, nose along x, one long, its middle at nought. The propeller by itself."""
        bpy.ops.import_scene.gltf(filepath=f'{ROOT}/public/models/puddle.glb'); new = list(bpy.context.selected_objects); bpy.context.view_layer.update(); mesh = [o for o in new if o.type == 'MESH']; pts = np.array([o.matrix_world @ v.co for o in mesh for v in o.data.vertices]); lo, hi = pts.min(0), pts.max(0); prop = [o for o in mesh if 'prop' in o.name or (o.parent and 'prop' in o.parent.name)]; hub = np.array([o.matrix_world.translation for o in prop]).mean(0); body = [o for o in mesh if o not in prop]
        print('plane', lo.round(2), hi.round(2), 'hub', hub.round(2), [o.name for o in mesh]); return body, prop, lo, hi, hub

    def main():
        a = sys.argv[sys.argv.index('--') + 1:]; views, what = a[0].split(','), a[1].split(','); s = float(a[2]) if len(a) > 2 else 2.; spp = int(a[3]) if len(a) > 3 else 64; OUT = os.environ.get('TMPDIR', '/tmp'); f = f'{OUT}/info.json'; info = json.load(open(f)) if os.path.exists(f) else {}
        for view in views:
            V, P = street.VIEWS[view], PATHS[view]; W, H = V['size']; mine = info.setdefault(view, {}); bpy.ops.wm.read_factory_settings(use_empty=True); HS.KINDS.clear(); street.MATS.clear(); HS.palette(); street.land_palette(); street.light(V, spp); sc = bpy.context.scene; r = sc.render; r.film_transparent = True; sc.camera.data.dof.use_dof = False; r.resolution_x, r.resolution_y = round(W * s), round(H * s); K = V['focal'] / 36 * max(W, H); cam = np.array(V['cam'])
            sc.view_settings.view_transform = 'Standard'; sc.view_settings.look = 'None'; sc.view_settings.exposure = -.9   # the street's own way with bright light would turn these to pastel
            place = lambda x, y, D: Vector((cam[0] + (x / 100 - .5) * W * D / K, cam[1] + D, cam[2] - (y / 100 - V['horizon']) * H * D / K))
            def draw(name, box):
                x, y, w, h = (q / 100 for q in box); e = 1e-5; r.use_border = r.use_crop_to_border = True; r.border_min_x, r.border_max_x, r.border_min_y, r.border_max_y = x + e, min(1, x + w + e), 1 - y - h + e, min(1, 1 - y + e); r.filepath = f'{OUT}/{view}_{name}.png'; t = time.time(); bpy.ops.render.render(write_still=True); print(f'{view} {name}: {time.time() - t:.1f}s')
            if 'hoops' in what:
                for k, c in dict(red='#e01f1a', yellow='#ffa800', teal='#00a398', pink='#ee2f7d', blue='#0a5cff', white='#fff6e6').items(): HS.mat('sk_' + k, c, .25, 0, dirt=0, coat=.7)
                R, mine['hoops'] = 1.4, []; at = [place(x, y, 2 * R * K / d) for x, y, d in P['hoops']]
                for i, (x, y, d) in enumerate(P['hoops']):
                    # Each looks along the way to the next. The way into the distance counts for less than it is, or all would be seen from straight behind.
                    t = at[min(i + 1, 4)] - at[max(i - 1, 0)]; t = Vector((t.x, t.y * .42, 0)); turn = math.atan2(t.y, t.x); hoop(i, R); o = street.take(None, Matrix.Translation(at[i]) @ Matrix.Rotation(turn, 4, 'Z') @ Matrix.Rotation(.06 * (-1) ** i, 4, 'X')); b = [x - d * .7 / W * 100, y - d * 1.05 / H * 100, d * 1.4 / W * 100, d * 1.75 / H * 100]; mine['hoops'].append([round(q, 3) for q in b]); draw(f'hoop{i}', b); [bpy.data.objects.remove(q) for q in o]
            if 'plane' in what or 'prop' in what:
                x, y, d, yaw, up, lean = P['plane']; body, prop, lo, hi, hub = plane(); L = hi[1] - lo[1]; mid = (lo + hi) / 2; D = 40.; k = d * D / K / L
                T = Matrix.Translation(place(x, y, D)) @ Matrix.Rotation(math.radians(yaw), 4, 'Z') @ Matrix.Rotation(math.radians(-up), 4, 'Y') @ Matrix.Rotation(math.radians(lean), 4, 'X') @ Matrix.Rotation(-pi / 2, 4, 'Z') @ Matrix.Scale(k, 4) @ Matrix.Translation(Vector(-mid)); was = {o: o.matrix_world.copy() for o in body + prop}
                for o in body + prop: o.parent = None; o.matrix_world = T @ was[o]
                eye = lambda p: street.seen(V, np.array([np.array(T @ Vector(q)) for q in p])) * 100
                box = lambda os, m: (lambda q: [round(float(c), 3) for c in (*(q.min(0) - m), *(q.max(0) - q.min(0) + 2 * np.array(m)))])(street.seen(V, np.array([np.array(o.matrix_world @ v.co) for o in os for v in o.data.vertices])) * 100); m = np.array([5 / W, 5 / H]) * 100
                mine['plane'] = box(body, m); mine['tail'] = [round(float(q), 2) for q in eye([(mid[0], lo[1] + .02 * L, mid[2])])[0]]
                axis = Vector((0, 1, 0)); spin = lambda t: Matrix.Translation(Vector(hub)) @ Matrix.Rotation(t, 4, axis) @ Matrix.Translation(-Vector(hub)); discs = []
                for t in np.linspace(0, 2 * pi, 24, False):
                    for o in prop: o.matrix_world = T @ spin(t) @ was[o]
                    discs.append(box(prop, m))
                q = np.array(discs); a, b = q[:, :2].min(0), (q[:, :2] + q[:, 2:]).max(0); mine['prop'] = [round(float(c), 3) for c in (*a, *(b - a))]
                for o in prop: o.hide_render = True
                sc.view_settings.exposure = -.5   # it flies in the dark upper edge of the screen
                if 'plane' in what: draw('plane', mine['plane'])
                for o in prop: o.hide_render = False
                for o in body: o.visible_camera = False
                r.use_motion_blur = False
                for i in range(FRAMES if 'prop' in what else 0):
                    for o in prop: o.matrix_world = T @ spin(2 * pi / 3 * i / FRAMES) @ was[o]
                    draw(f'prop{i}', mine['prop'])
        json.dump(info, open(f, 'w'))
    main()
