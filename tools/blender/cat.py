"""The sleeping calico: builds public/cat/cat.glb, and puts the same cat with real hair into any Blender scene.

In another Blender script (agent 5):
    import sys; sys.path.insert(0, 'tools/blender'); import cat as calico
    e = calico.cat(pose='sleep', fur=True, hairs=60000, scale=42)      # an empty called 'cat', built in well under a second
    e.location = (x, y, z); e.rotation_euler.z = turn                   # Blender axes: z up; unturned her face looks to -y
  pose   'sleep', 'awake', or a dict: {'wake': 0..1, 'lids': 0..1 (.8 is drowsy awake, use that and not 1), 'look': (yaw, pitch) in degrees, 'tail': 0..1 of the swish, 'ear': 0..1 of the flick}
  hairs  how many; 25000 is plenty when she is under 150 px wide, 60000 for 400 px, 200000 for a close-up
  scale  her length in scene units (she is 1 long in the file). The origin is on the floor under the middle of her.
  thick  makes every hair wider (default follows the number of hairs)
Everything lives under the empty; hide or delete it with its children. Nothing else in the scene is touched.

From the shell (needs the command sandbox off):
    OUT=/tmp/claude-502/me/cat/model tools/blend.sh tools/blender/cat.py build                      writes the glb
    OUT=... tools/blend.sh tools/blender/cat.py preview <views> <size> <samples> [nofur] [hairs]    views: see VIEWS, joined by commas

She is modelled as a field of soft-joined blobs in game coordinates (x, y up, z to the viewer; 1 = her length), meshed with OpenVDB,
thinned, given real eyelids, and painted from 3D positions, so no patch or stripe ever shows a texture seam.
"""
import bpy, bmesh, math, os, sys
import numpy as np
from mathutils import Matrix, Vector, Euler, Quaternion
from mathutils.bvhtree import BVHTree

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..')); DIR = os.path.join(ROOT, 'public', 'cat'); GLB = os.path.join(DIR, 'cat.glb')
FUR = .05            # hair length where the fur map says 1
TEX, VOX = 1024, .0036


# ------------------------------------------------------------------ small maths
def V3(*p): return np.array(p, float)
def unit(v): return v / np.maximum(np.linalg.norm(v, axis=-1, keepdims=True), 1e-9)
def step(x, a, b): t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)
def mix(a, b, t): return a + (b - a) * t
def turn(yaw=0, pitch=0, roll=0): return np.array(Euler([math.radians(a) for a in (pitch, yaw, roll)], 'ZXY').to_matrix())   # +yaw to +x, +pitch looks down
def volume(v, f): a, b, c = (v[f[:, i]] for i in range(3)); return float((a * np.cross(b, c)).sum())     # above 0 if the faces look outwards
def smin(a, b, k): h = np.maximum(k - np.abs(a - b), 0) / k; return np.minimum(a, b) - h * h * k / 4
def smax(a, b, k): return -smin(-a, -b, k)
def srgb(h): return np.array([int(h[i:i + 2], 16) / 255 for i in (1, 3, 5)])


def noise(p, seed=0):
    """Smooth value noise, about -1..1."""
    p = np.asarray(p, np.float32); i = np.floor(p).astype(np.int64); f = p - i; f = f * f * (3 - 2 * f); out = 0
    for dx in (0, 1):
        for dy in (0, 1):
            for dz in (0, 1):
                n = (i[:, 0] + dx) * 73856093 ^ (i[:, 1] + dy) * 19349663 ^ (i[:, 2] + dz) * 83492791 ^ seed * 2654435; n = (n ^ (n >> 13)) * 1274126177 & 0x7fffffff; n = (n ^ (n >> 16)) & 0xffff
                out = out + (n / 32767.5 - 1) * np.where(dx, f[:, 0], 1 - f[:, 0]) * np.where(dy, f[:, 1], 1 - f[:, 1]) * np.where(dz, f[:, 2], 1 - f[:, 2])
    return out


def fbm(p, seed=0, n=3): return sum(noise(p * 2 ** i, seed + i) / 2 ** i for i in range(n)) / 1.75
def streak(p, comb, freq, length, seed=0, n=7): return sum(noise((p + comb * (s * length)) * freq, seed) for s in np.linspace(-.5, .5, n)) / n ** .5     # smeared along the hair


# ------------------------------------------------------------------ the blobs
BLOBS = []           # dicts: piece, bone, k (how softly it joins), d(points) -> distance, comb(points) -> direction hair grows, c and r of a ball round it
HEAD, HS = V3(.085, .156, .232), .121                       # middle of the skull and half its width
HR = turn(-14, 9, 11)                                       # asleep: turned a little to the paws, chin down, tipped over
def world(l): return HEAD + HS * (np.asarray(l, float) @ HR.T)
def local(p): return (p - HEAD) @ HR / HS


def add(piece, bone, k, d, comb, c, r, cut=False): BLOBS.append(dict(piece=piece, bone=bone, k=k, d=d, comb=comb, c=np.asarray(c, float), r=r, cut=cut))


def ell(piece, bone, k, c, r, comb, R=None, cut=False):
    c, r = np.asarray(c, float), np.asarray(r, float) * np.ones(3)
    def d(p):
        q = p - c; q = q if R is None else q @ R; a = np.linalg.norm(q / r, axis=1); b = np.linalg.norm(q / (r * r), axis=1); return np.where(a < 1e-4, -r.min(), a * (a - 1) / np.maximum(b, 1e-6))
    add(piece, bone, k, d, comb, c, r.max(), cut)


def cone(piece, bone, k, a, b, ra, rb, comb=None):
    a, b = np.asarray(a, float), np.asarray(b, float); ab = b - a; L = ab @ ab
    def d(p): t = np.clip((p - a) @ ab / L, 0, 1); return np.linalg.norm(p - a - t[:, None] * ab, axis=1) - mix(ra, rb, t)
    add(piece, bone, k, d, comb or (lambda p: np.tile(unit(ab), (len(p), 1))), (a + b) / 2, L ** .5 / 2 + max(ra, rb))


SPINE = [((.275, .125, .070), .118), ((.285, .150, -.030), .146), ((.170, .158, -.150), .156), ((-.010, .152, -.200), .148), ((-.180, .160, -.145), .162), ((-.285, .150, -.010), .160)]
def back(p):
    """Hair on the trunk runs from the shoulders to the tail, and down the sides."""
    c = np.array([s[0] for s in SPINE]); t = np.gradient(c, axis=0); w = np.exp(-np.sum((p[:, None] - c) ** 2, 2) / .012) + 1e-9; return unit((w / w.sum(1, keepdims=True)) @ unit(t) + V3(0, -.45, 0))


def face(p): l = local(p); return unit(l - V3(0, -.05, 1.35)) @ HR.T      # and on the face it fans out from the nose


def ear_frame(s):
    """Middle of the ear's foot and its axes across, up and forward, on the skull."""
    up = unit(V3(s * .46, 1, -.18)); f = V3(s * .46, .10, 1); f = unit(f - up * (f @ up)); return V3(s * .50, .62, -.20), np.stack([np.cross(up, f), up, f], 1)


EAR_H, EAR_W = .93, .45
def ear_uvw(p, s): c, R = ear_frame(s); q = (local(p) - c) @ R; return q[:, 0], q[:, 1], q[:, 2]
def ear_cup(u, v): return (.36 * np.clip(1 - v / EAR_H, 0, 1) + .08) * (u / EAR_W) ** 2 - .05 * np.clip(v / EAR_H, 0, 1) ** 2


def ear(s):
    def d(p):
        u, v, w = ear_uvw(p, s); h = np.clip(v / EAR_H, -.4, 1.2); half = EAR_W * (1 - np.maximum(h, 0) ** 1.35) * (1 - .55 * step(h, .22, -.25)); g = (.36 * np.clip(1 - h, 0, 1) + .08) * 2 * u / EAR_W ** 2
        plate = np.abs(w - ear_cup(u, v)) / np.sqrt(1 + g * g) - mix(.075, .036, np.clip(h, 0, 1)); return smax(smax(plate, (np.abs(u) - half) * .80, .07), -v - .16, .05) * HS
    c, R = ear_frame(s); add('body', 'ear_l' if s > 0 else 'ear_r', .16 * HS, d, lambda p: np.tile(HR @ R[:, 1], (len(p), 1)), world(c + R[:, 1] * .4), .85 * HS)


EYE_R, EYE_AT, BALL = .275, V3(.390, .115, .480), .230       # the shut lids' ball, its middle, and the smaller eyeball the open lids sink back onto
DROWSY = .8                                                  # `lids` when she is awake: the upper lid rests on the top quarter of the iris
def eye_frame(s): w = unit(V3(s * .36, .05, 1)); u = V3(1, s * .13, 0); u = unit(u - w * (u @ w)); return EYE_AT * (s, 1, 1), np.stack([u, np.cross(w, u), w], 1)


def model():
    B = 'body'
    for (a, ra), (b, rb) in zip(SPINE, SPINE[1:]): cone(B, 'spine', .07, a, b, ra, rb, back)
    for (a, ra), (b, rb) in zip(SPINE[1:], SPINE[2:]): low = lambda q: (q[0], .085, q[2]); cone(B, 'spine', .06, low(a), low(b), ra * .95, rb * .95, back)      # she sags onto the floor
    ell(B, 'spine', .10, (0, .10, -.05), (.24, .10, .15), back)                                                        # belly, inside the curl
    down = lambda p: np.tile(unit(V3(.55, -.6, .35)), (len(p), 1))
    ell(B, 'spine', .05, (-.250, .135, .085), (.175, .135, .140), down, turn(20, 0, 0))                                # the thigh folded up, knee towards the elbow
    ell(B, 'spine', .06, (-.130, .085, .160), (.085, .078, .075), down)
    ell(B, 'spine', .06, (.310, .105, .085), (.100, .100, .110), lambda p: np.tile(unit(V3(-.1, -.8, .4)), (len(p), 1)))    # upper foreleg
    cone(B, 'neck', .075, (.265, .165, .020), world((.10, .02, -.55)), .112, .088, lambda p: np.tile(unit(V3(.6, -.2, -.6)), (len(p), 1)))
    h = lambda k, c, r, R=None, cut=False: ell(B, 'head', k * HS, world(c), np.asarray(r) * HS, face, HR if R is None else HR @ R, cut)
    h(.3, (0, .16, -.27), (.90, .80, .94)); h(.35, (0, .28, .15), (.66, .52, .56))                                      # skull and forehead
    for s in (-1, 1):
        h(.40, (s * .52, -.22, .00), (.42, .43, .50)); h(.30, (s * .36, .40, .42), (.27, .15, .25), turn(s * 20))       # cheek and brow
    h(.30, (0, .10, .60), (.21, .27, .36)); h(.26, (0, -.02, .90), (.150, .14, .20))                                    # bridge of the nose
    for s in (-1, 1): h(.12, (s * .165, -.235, .83), (.225, .195, .25))                                                 # whisker pads
    h(.16, (0, -.445, .74), (.215, .150, .26))                                                                            # chin
    h(.06, (0, -.055, 1.055), (.130, .080, .070))                                                                       # nose leather
    for s in (-1, 1): h(.03, (s * .075, -.085, 1.125), (.030, .024, .045), None, True)                                  # nostrils
    h(.05, (0, -.235, 1.10), (.018, .13, .09), None, True)                                                              # and the split under it
    for s in (-1, 1): c, R = eye_frame(s); h(.10, c, (EYE_R,) * 3)                                                      # the closed eye under its lids
    for s in (-1, 1): ear(s)

    ell('foot', 'spine', .03, (.030, .035, .135), (.170, .062, .110), lambda p: np.tile(unit(V3(-.3, -.3, .9)), (len(p), 1)))      # soft chest between the paws: a part of its own, so the chin lifts off it cleanly

    def leg(piece, bone, pts, paw, aim, r):
        for (a, ra), (b, rb) in zip(pts, pts[1:]): cone(piece, bone, .03, a, b, ra, rb)
        aim = unit(np.asarray(aim, float)); side = unit(np.cross(V3(0, 1, 0), aim)); R = np.stack([side, np.cross(aim, side), aim], 1); go = lambda p: np.tile(aim, (len(p), 1)); paw = np.asarray(paw, float)
        ell(piece, bone, .025, paw - aim * r * .35, (r * 1.02, r * .86, r * 1.3), go, R)
        for t, f in ((-.74, .74), (-.25, 1.04), (.25, 1.04), (.74, .72)): ell(piece, bone, .004, paw + side * r * t + aim * r * f - V3(0, r * .14, 0), (r * .29, r * .56, r * .60), go, R)
    leg('paw_l', 'paw_l', [((.330, .075, .110), .066), ((.265, .046, .235), .046), ((.150, .043, .315), .040)], (.085, .042, .335), (-1, 0, .22), .045)
    leg('paw_r', 'paw_r', [((.215, .075, .100), .055), ((.150, .040, .200), .044), ((.060, .040, .262), .040)], (-.020, .041, .290), (-1, 0, .28), .044)
    leg('foot', 'spine', [((-.300, .055, .150), .055), ((-.200, .040, .235), .042), ((-.130, .038, .262), .037)], (-.085, .038, .270), (1, 0, .10), .042)


TAIL = np.array([(-.330, .120, -.120, .046), (-.425, .092, -.050, .046), (-.462, .066, .060, .045), (-.432, .052, .175, .043), (-.350, .046, .275, .041), (-.235, .043, .345, .039), (-.105, .041, .385, .036), (.015, .038, .402, .031), (.085, .034, .400, .020)])
def tail(t):
    """Smooth curve through TAIL, t 0..1: middle and thickness."""
    x = np.clip(np.asarray(t, float), 0, 1) * (len(TAIL) - 1); i = np.minimum(x.astype(int), len(TAIL) - 2); f = (x - i)[:, None]; P = np.vstack([2 * TAIL[0] - TAIL[1], TAIL, 2 * TAIL[-1] - TAIL[-2]]); a, b, c, d = P[i], P[i + 1], P[i + 2], P[i + 3]
    return .5 * (2 * b + (c - a) * f + (2 * a - 5 * b + 4 * c - d) * f ** 2 + (3 * b - a - 3 * c + d) * f ** 3)


def field(p, piece, bone=None):
    """Signed distance to one piece (or to the blobs of one bone in it), flattened where she lies on the ground."""
    out = np.full(len(p), 9.)
    for b in BLOBS:
        if b['piece'] != piece or bone and (b['bone'] != bone or b['cut']): continue
        near = np.linalg.norm(p - b['c'], axis=1) < b['r'] + max(.12, b['k'] * 2)
        if near.any(): d = b['d'](p[near]); out[near] = smax(out[near], -d, b['k']) if b['cut'] else smin(out[near], d, b['k'])
    return out if bone else smax(out, .004 - p[:, 1], .03)


def normal(p, piece, e=.0015): return unit(np.stack([field(p + V3(*o), piece) - field(p - V3(*o), piece) for o in np.eye(3) * e], 1))


def mesh(piece):
    """The zero surface as quads. Coarse first, then finely only near it."""
    import openvdb
    b = [x for x in BLOBS if x['piece'] == piece and not x['cut']]; lo = np.min([x['c'] - x['r'] for x in b], 0) - .03; hi = np.max([x['c'] + x['r'] for x in b], 0) + .03; lo[1] = max(lo[1], -.02); q = 4; n = np.ceil((hi - lo) / VOX / q).astype(int) + 1
    ax = [lo[i] + (np.arange(n[i]) * q + q / 2 - .5) * VOX for i in range(3)]; g = np.stack(np.meshgrid(*ax, indexing='ij'), -1).reshape(-1, 3); d = field(g, piece).astype(np.float32).reshape(n)
    big = d.repeat(q, 0).repeat(q, 1).repeat(q, 2); near = np.argwhere(np.abs(big) < q * VOX * 1.6); vals = np.concatenate([field(lo + c * VOX, piece) for c in np.array_split(near, max(1, len(near) // 400000))]); big[tuple(near.T)] = vals
    grid = openvdb.FloatGrid(9.); grid.copyFromArray(np.clip(big, -.03, .03).astype(np.float32)); v, f = grid.convertToQuads(0.); v = lo + np.asarray(v, float) * VOX; f = np.asarray(f).astype(int); return v, f if volume(v, f) > 0 else f[:, ::-1]


# ------------------------------------------------------------------ Blender meshes. Game (x, y, z) is Blender (x, -z, y)
def bl(p): p = np.asarray(p, float); return np.stack([p[..., 0], -p[..., 2], p[..., 1]], -1)
def game(p): p = np.asarray(p, float); return np.stack([p[..., 0], p[..., 2], -p[..., 1]], -1)


def obj(name, v, f, parent=None):
    me = bpy.data.meshes.new(name); me.from_pydata(bl(v).tolist(), [], [tuple(int(i) for i in x) for x in f]); me.polygons.foreach_set('use_smooth', np.ones(len(me.polygons), bool)); me.update(); o = bpy.data.objects.new(name, me); bpy.context.scene.collection.objects.link(o); o.parent = parent; return o


def thin(v, f, faces, keep=None):
    """Fewer triangles, more of them where keep is high, then back onto the surface."""
    o = obj('thin', v, f); m = o.modifiers.new('d', 'DECIMATE'); m.ratio = faces / (2 * len(f)); m.use_collapse_triangulate = True
    if keep is not None:
        g = o.vertex_groups.new(name='keep')
        for lv in range(11):
            i = np.nonzero(np.round(keep * 10) == lv)[0].tolist()
            if i: g.add(i, 1 - lv / 10, 'REPLACE')
        m.vertex_group = 'keep'; m.vertex_group_factor = 3
    d = o.evaluated_get(bpy.context.evaluated_depsgraph_get()).data; v = game([x.co[:] for x in d.vertices]); f = np.array([p.vertices[:] for p in d.polygons]); bpy.data.objects.remove(o); return v, f


def snap(v, piece, n=3):
    for _ in range(n): v = v - normal(v, piece) * np.clip(field(v, piece), -.004, .004)[:, None]
    return v


# ------------------------------------------------------------------ eyelids
SEG, RINGS = 28, 6
def lids(v, f, s):
    """Cuts the closed eye out of the face and puts in two real lids that meet in a line. Returns the mesh, where each new point goes when the eye is open, and how far from the edge it is."""
    c, R = eye_frame(s); th = np.arange(SEG) / SEG * 2 * np.pi + np.pi / SEG; cu, su = np.cos(th), np.sin(th); a = .245; up = su > 0
    sag = lambda x: -.075 * (1 - x * x) - .012 * s * x                                       # asleep: a soft line that hangs down in the middle
    shut = np.stack([a * cu, sag(cu)], 1); wide = np.stack([.222 * cu, np.where(up, .132 * np.abs(su) ** .85, -.163 * np.abs(su) ** .85) - .095 * cu * cu - s * .020 * cu * (1 + .8 * up * np.abs(su))], 1); wide *= np.minimum(1, .208 / np.hypot(*wide.T))[:, None]      # open: a calm arch, hardly slanted, never past the edge of the ball
    rim = np.stack([.375 * cu, .02 + .335 * su], 1)
    def down(uv):
        """From a point in front of the eye straight back onto the face."""
        o = c + uv @ R[:, :2].T + .55 * R[:, 2]; p = world(o); go = -(HR @ R[:, 2])
        for _ in range(40): p = p + go * np.clip(field(p, 'body'), -.01, .02)[:, None] * .8
        return p
    r = np.linspace(0, 1, RINGS) ** 1.15; P0 = [down(mix(shut, rim, t)) for t in r]; P1 = [down(mix(wide, rim, t ** 1.5)) - (HR @ R[:, 2]) * HS * (EYE_R - BALL - .008) * (1 - t ** 1.5) ** 2 for t in r]
    ball = lambda uv, q: world(c + np.concatenate([uv, np.sqrt(np.maximum(q * q - (uv ** 2).sum(1), 0))[:, None]], 1) @ R.T)
    P0[0], P1[0] = ball(shut, EYE_R + .004), ball(wide, BALL + .010)
    P0 = [ball(shut * (.99, 1), EYE_R - .055)] + P0; P1 = [ball(wide, BALL - .035)] + P1; ring_t = np.r_[-.1, r]   # the edge turns in towards the eyeball
    # cut
    l = (local(v) - c) @ R; inside = (np.hypot(l[:, 0] / .385, (l[:, 1] - .02) / .345) < 1) & (l[:, 2] > -.1); gone = inside[f].any(1); f2 = f[~gone]
    e = {}
    for t in f2:
        for i in range(3): e[(t[i], t[(i + 1) % 3])] = 1
    near = set(np.unique(f[gone]).tolist()); nxt = {b: a for a, b in e if (b, a) not in e and a in near and b in near}; st = next(iter(nxt)); loop = [st]
    while nxt[loop[-1]] != st and len(loop) < 500: loop.append(nxt[loop[-1]])
    n0 = len(v); new = np.concatenate(P0); v2 = np.concatenate([v, new]); open_ = np.concatenate([v, np.concatenate(P1)]); T = np.concatenate([np.ones(len(v)) * 2, np.repeat(ring_t, SEG)]); F = [tuple(x) for x in f2]
    for j in range(RINGS):
        for i in range(SEG): k = (i + 1) % SEG; A, B, C, D = n0 + j * SEG + i, n0 + j * SEG + k, n0 + (j + 1) * SEG + k, n0 + (j + 1) * SEG + i; F += [(A, D, C), (A, C, B)]
    # sew the outer ring to the hole, walking both by angle
    ang = lambda q: np.unwrap(np.arctan2(*((q - (0, .02)) @ np.diag([1 / .375, 1 / .335])).T[::-1]))
    la = ang(l[loop][:, :2])
    if la[-1] < la[0]: loop = loop[::-1]; la = ang(l[loop][:, :2])
    ring = [n0 + RINGS * SEG + i for i in range(SEG)]; ra = th.copy(); i0 = int(np.argmin(np.abs((la - ra[0] + np.pi) % (2 * np.pi) - np.pi))); loop = loop[i0:] + loop[:i0]; la = ang(l[loop][:, :2]); la += np.round((ra[0] - la[0]) / 2 / np.pi) * 2 * np.pi
    i = j = 0; NL, NR = len(loop), SEG; LA = np.r_[la, la[0] + 2 * np.pi]; RA = np.r_[ra, ra[0] + 2 * np.pi]
    while i < NL or j < NR:
        n1 = len(F)
        if j == NR or i < NL and LA[i + 1] < RA[j + 1]: F.append((ring[j % NR], loop[i], loop[(i + 1) % NL])); i += 1
        else: F.append((ring[j], loop[i % NL], ring[(j + 1) % NR])); j += 1
        t = F[n1]; q = v2[list(t)]
        if np.cross(q[1] - q[0], q[2] - q[0]) @ (HR @ R[:, 2]) < 0: F[n1] = t[::-1]
    used = np.unique(np.array(F)); m = -np.ones(len(v2), int); m[used] = np.arange(len(used)); return v2[used], m[np.array(F)], open_[used], T[used], used


def eyeball(s):
    """Front of one eye, looking straight ahead, and its flat map."""
    c, _ = eye_frame(s); v, uv, f = [], [], []; R0 = BALL; n, m = 20, 8
    for j in range(m + 1):
        a = j / m * 1.45
        for i in range(n): b = i / n * 2 * math.pi; q = V3(math.sin(a) * math.cos(b), math.sin(a) * math.sin(b), math.cos(a)); v.append(world(c + turn(5 * s) @ q * R0)); uv.append((.5 + q[0] * .5, .5 + q[1] * .5))
    for j in range(m):
        for i in range(n): k = (i + 1) % n; A, B, C, D = j * n + i, j * n + k, (j + 1) * n + k, (j + 1) * n + i; f += [(A, D, C)] + ([(A, C, B)] if j else [])
    return np.array(v), np.array(f), np.array(uv)


def iris(n=256):
    x, y = np.meshgrid(np.linspace(-1, 1, n), np.linspace(-1, 1, n)); r = np.hypot(x, y); a = np.arctan2(y, x); q = np.stack([np.cos(a) * 9, np.sin(a) * 9, r * 2.5], -1).reshape(-1, 3); g = noise(q, 5).reshape(n, n); g2 = noise(q * (3, 3, .6), 6).reshape(n, n)
    c = mix(srgb('#9a7c36'), srgb('#75703a'), step(r, .38, .74)[..., None]) * (1 + .12 * g + .10 * g2)[..., None]; c = mix(c, srgb('#1c170d'), step(r, .76, .92)[..., None])      # amber into green, a deep ring outside
    c = mix(srgb('#0a0808'), c, step(np.hypot(x / .385, y / .68), .90, 1.09)[..., None])                         # the wide soft pupil of a dim room
    c = c * (1 - .55 * step(y, -.05, .55))[..., None]; return np.clip(mix(c, srgb('#f3efe6'), (.85 * step(np.hypot(x + .27, y - .20), .115, .02))[..., None]), 0, 1)      # shade of the upper lid, one small light


# ------------------------------------------------------------------ the coat
WHITE, ORANGE, RUST, BLACK = '#ece5da', '#c67a35', '#9c5420', '#231d1b'
PATCH = [('o', (-.120, .275, .060), (.085, .075, .075)), ('b', (.075, .330, -.090), (.080, .070, .065)), ('b', (-.300, .270, -.010), (.190, .170, .170)), ('o', (-.030, .310, -.215), (.175, .170, .150)), ('b', (.200, .285, -.215), (.105, .130, .120)), ('o', (.390, .190, .020), (.110, .120, .115)), ('o', (-.415, .110, -.150), (.090, .110, .100))]


def coat(p, piece, comb, lid, tt):
    """Colour (sRGB) and fur length 0..1 at points on the surface. tt is how far along the tail."""
    n = len(p); l = local(p); head = (np.linalg.norm(l * (1, 1, .9), axis=1) < 1.75) & (piece == 0) & (field(p, 'body', 'head') < .012); ears = np.zeros(n); inner = np.zeros(n); tuft = np.zeros(n)
    fine = streak(p, comb, 420, .020, 1); mid = streak(p, comb, 170, .040, 2); soft = fbm(p * 22, 3); ragged = .10 * fbm(p * 13, 9) + .050 * mid + .05 * fine; wild = .55 * fbm(p * 5.5 + 3, 14, 2)
    orange, black = np.zeros(n), np.zeros(n)
    for col, c, r in PATCH:
        w = step(1 - np.linalg.norm((p - c) / r, axis=1) + wild + ragged * 1.5, -.05, .05) * (piece == 0) * ~head; black, orange = (np.maximum(black, w), orange * (1 - w)) if col == 'b' else (black * (1 - w), np.maximum(orange, w))
    x, y, z = l.T; blaze = .10 + .42 * step(y, .30, -.30) * step(z, -.1, .5) + .9 * step(y, -.12, -.52); sway = .20 * fbm(l * 1.9 + 7, 17, 2); side = np.abs(x + .03 + sway) - blaze + ragged * .9; w = step(side, -.045, .045) * step(np.linalg.norm((l - V3(0, .25, -.1)) / (1.25, 1.2, 1.25), axis=1) - ragged, 1.05, .95) * (piece == 0); w = np.where(head, w, 0)
    earw = np.zeros(n)
    for s in (-1, 1):
        u, v, q = ear_uvw(p, s); on = (np.abs(u) < EAR_W * 1.3) & (v > -.2) & (np.abs(q - ear_cup(u, v)) < .16) & (piece == 0) & (y > .2); e = on * step(v, .02, .18); earw = np.maximum(earw, e)
        front = step(q - ear_cup(u, v), -.005, .015) * on * step(np.abs(u) / (EAR_W * np.clip(1 - np.clip(v / EAR_H, 0, 1) ** 1.35, .05, 1)), .88, .62); inner = np.maximum(inner, front * step(v, .0, .12)); tuft = np.maximum(tuft, front * step(-s * u / EAR_W, -.15, .35) * step(v, .60, .30))
        w = np.where(on, np.maximum(w, step(v, -.1, .1)), w)
    left = np.where(np.abs(x) > .45, x > 0, x + .03 + sway > 0); black = np.where(left, np.maximum(black, w), black * (1 - w)); orange = np.where(left, orange * (1 - w), np.maximum(orange, w))
    # tail: dark, one orange ring, a little orange at the root
    t = piece == 4; ring = step(np.abs(tt - .56 + .3 * ragged) - .085, .02, -.02) + step(tt + .3 * ragged, .10, .06); ring = np.clip(ring, 0, 1); orange = np.where(t, ring, orange); black = np.where(t, 1 - ring, black)
    white = srgb(WHITE) * (1 + .030 * fine + .035 * mid + .02 * soft)[:, None]
    # faint tabby bars on the orange
    bars = np.sin(np.where(head, np.where(y > .25, x * 21, y * 15 + x * 5 + z * 7), (p[:, 0] * 1.0 + p[:, 2] * .5) * 62) + 2.2 * fbm(p * 11, 21)); o = mix(srgb(ORANGE), srgb(RUST), np.clip(.26 + np.where(head, .44, .42) * bars + .18 * mid + .16 * fine, 0, 1)[:, None]) * (1 + .05 * fine)[:, None]; o = mix(o, srgb('#e0a566'), np.clip(.16 + .3 * fine, 0, .5)[:, None])
    b = srgb(BLACK) * (1 + .22 * fine + .20 * mid)[:, None]; b = mix(b, srgb('#5a4030'), np.clip(.05 + .12 * fine, 0, .3)[:, None])
    c = mix(mix(white, o, orange[:, None]), b, black[:, None])
    # skin that shows
    pink = srgb('#d99a90'); c = mix(c, mix(pink, srgb('#c98478'), np.clip(.4 + .5 * soft, 0, 1)[:, None]), (inner * .86)[:, None]); c = mix(c, srgb('#e6d6c8') * (1 + .08 * fine)[:, None], (tuft * .75)[:, None])
    thinfur = head * step(z, .72, .95) * step(y, .25, -.05); c = mix(c, srgb('#e6cdbf'), (thinfur * .28)[:, None])
    nose = head * step(np.abs(x) - (.150 - .55 * np.clip(-.045 - y, 0, 1)), .018, -.012) * step(y, -.185, -.160) * step(y, .035, .005) * step(z, .95, 1.0); c = mix(c, srgb('#c27d74') * (1 + .05 * soft)[:, None], nose[:, None])
    nost = head * step(np.hypot((np.abs(x) - .085) / .036, (y + .088) / .024), 1.25, .6) * (z > 1.0); c = mix(c, srgb('#4a2523'), (nost * .9)[:, None])
    my = -.325 - .085 * step(np.abs(x), .0, .20); mouth = head * np.maximum(step(np.abs(x), .020, .006) * step(y, -.335, -.32) * step(y, -.155, -.175), step(np.abs(y - my), .024, .006) * step(np.abs(x), .30, .10)) * (z > .55); c = mix(c, srgb('#6d4640'), (mouth * .50)[:, None])
    dots = head * (z > .6) * step(np.abs(np.abs(x) - .23), .16, .12) * step(np.abs(y + .22), .13, .10) * step(noise(l * 23, 31), .62, .80); c = mix(c, srgb('#8a7468'), (dots * .35)[:, None])
    lidline = step(lid, .13, .02); c = mix(c, srgb('#2a1a17'), (lidline * .93)[:, None]); c = mix(c, srgb('#6b5046'), (step(lid, .34, .10) * (1 - lidline) * .35)[:, None])
    # length
    f = np.where(head, .30 + .30 * step(z, .5, -.6) + .22 * step(np.abs(x), .55, .95) * step(z, .5, .0), .80 + .12 * soft); f = np.where(head, f * (1 - .55 * step(z, .62, 1.0)), f); f = mix(f, .20, earw); f = mix(f, .0, inner); f = mix(f, .62, tuft); f = np.where(piece == 4, .95, f); f = np.where((piece >= 1) & (piece <= 3), .30, f); f = np.where((piece == 3) & (p[:, 0] > -.10) & (p[:, 2] < .235), .75, f)
    f = f * mix(.55, 1, step(lid, .3, 1.2)) * step(lid, .05, .22) * (1 - nose) * (1 - .8 * mouth); return np.clip(c, 0, 1), np.clip(f, 0, 1)


def shade(v, f, n):
    """Soft daylight reaching each point, 0..1, with half of what the ground hides."""
    t = BVHTree.FromPolygons(v.tolist(), f.tolist()); rng = np.random.default_rng(2); d = unit(rng.normal(size=(72, 3))); out = np.zeros(len(v))
    for i in range(len(v)):
        w = d @ n[i]; o = Vector(v[i] + n[i] * .006); a = b = 0.
        for k in np.nonzero(w > .05)[0]:
            b += w[k]; g = d[k]
            hit = t.ray_cast(o, Vector(g), .30)[3]; a += w[k] * (min(1, hit / .30) ** .7 if hit is not None else .55 if g[1] < -.1 else 1)
        out[i] = a / max(b, 1e-6)
    return out


def unwrap(o, v, f, piece, fn):
    """Blender's own flat charts, the crumbs joined to their neighbours, then laid out with more room for the head and little for what she lies on."""
    me = o.data; bpy.context.view_layer.objects.active = o; o.select_set(True); edit = lambda *ops: (bpy.ops.object.mode_set(mode='EDIT'), bpy.ops.mesh.select_all(action='SELECT'), [q() for q in ops], bpy.ops.object.mode_set(mode='OBJECT'))
    def read(): uv = np.zeros(len(f) * 6, np.float32); me.uv_layers[0].data.foreach_get('uv', uv); return uv.reshape(-1, 3, 2)
    def charts(uv):
        key, par = {}, list(range(len(f)))
        def root(i):
            while par[i] != i: par[i] = par[par[i]]; i = par[i]
            return i
        for i in range(len(f)):
            e = [(int(f[i, j]), *np.round(uv[i, j], 5)) for j in range(3)]
            for j in range(3): k = tuple(sorted((e[j], e[(j + 1) % 3]))); q = key.setdefault(k, i); par[root(i)] = root(q)
        return np.array([root(i) for i in range(len(f))])
    edit(lambda: bpy.ops.uv.smart_project(angle_limit=math.radians(66), area_weight=.2)); ch = charts(read()); edge = {}
    for i, t in enumerate(f):
        for j in range(3): edge.setdefault(tuple(sorted((int(t[j]), int(t[(j + 1) % 3])))), []).append(i)
    nb = [x for x in edge.values() if len(x) == 2]; a, b = np.array(nb).T; ln = np.array([np.linalg.norm(v[k[0]] - v[k[1]]) for k, x in edge.items() if len(x) == 2]); area = np.linalg.norm(fn, axis=1)
    while True:
        ids, inv = np.unique(ch, return_inverse=True); size = np.bincount(inv); ar = np.bincount(inv, area); small = [i for i in np.argsort(ar) if size[i] < 70 or ar[i] < .012]; done = False
        for i in small:
            q = (inv[a] == i) != (inv[b] == i); 
            if not q.any(): continue
            to = np.where(inv[a[q]] == i, inv[b[q]], inv[a[q]]); w = np.bincount(to, ln[q]); ch[inv == i] = ids[int(np.argmax(w))]; done = True; break
        if not done: break
    cut = {tuple(sorted(k)) for k, x in edge.items() if len(x) == 2 and ch[x[0]] != ch[x[1]]}
    for e in me.edges: e.use_seam = tuple(sorted(e.vertices)) in cut
    edit(lambda: bpy.ops.uv.unwrap(method='ANGLE_BASED', margin=.004), lambda: bpy.ops.uv.select_all(action='SELECT'), lambda: bpy.ops.uv.average_islands_scale())
    uv = read().copy(); ch = charts(uv); mid = v[f].mean(1); big = (np.linalg.norm(local(mid), axis=1) < 1.6) & (piece[f[:, 0]] == 0); under = (unit(fn)[:, 1] < -.6) & (mid[:, 1] < .05); print('uv islands', len(np.unique(ch)))
    for r in np.unique(ch): q = ch == r; c = uv[q].mean((0, 1)); uv[q] = c + (uv[q] - c) * (1.7 if big[q].mean() > .5 else .4 if under[q].mean() > .6 else 1.)
    me.uv_layers[0].data.foreach_set('uv', uv.ravel()); edit(lambda: bpy.ops.uv.select_all(action='SELECT'), lambda: bpy.ops.uv.pack_islands(margin=.006, rotate=True))


# ------------------------------------------------------------------ building the file
BONES = {'spine': (None, (-.1, .10, -.15), (.24, .16, -.06)), 'neck': ('spine', (.262, .160, .000), None), 'head': ('neck', None, None), 'paw_l': ('spine', (.300, .070, .150), (.085, .042, .335)), 'paw_r': ('spine', (.190, .070, .130), (-.020, .041, .290))}


def arrays():
    model(); vs, fs, piece, opn, lid = [], [], [], [], []; n = 0
    for k, (name, faces) in enumerate((('body', 8300), ('paw_l', 620), ('paw_r', 520), ('foot', 620))):
        v, f = mesh(name)
        if k: v, f = thin(v, f, faces); v = snap(v, name); o = v.copy(); T = np.ones(len(v)) * 2
        else:
            l = local(v); front = step(l[:, 2], -.3, .55) * step(np.linalg.norm(l, axis=1), 1.7, 1.3); earz = np.maximum(*[step(np.abs(ear_uvw(v, s)[2]), .7, .3) * step(ear_uvw(v, s)[1], -.1, .1) * (np.abs(ear_uvw(v, s)[0]) < .6) for s in (-1, 1)])
            v, f = thin(v, f, faces, np.clip(.12 + .75 * front + .5 * earz, 0, 1)); v = snap(v, name); o = v.copy(); T = np.ones(len(v)) * 2
            for s in (-1, 1):
                k0 = len(v); v2, f, o2, T2, used = lids(v, f, s); old = used < k0; o2[old], T2[old] = o[used[old]], T[used[old]]; v, o, T = v2, o2, T2       # what the first eye did is carried over
        vs.append(v); opn.append(o); lid.append(T); fs.append(f + n); n += len(v); piece.append(np.full(len(v), k))
    # tail: a tube with a round tip
    nr, ns = 42, 12; t = np.linspace(0, 1, nr); q = tail(t); g = unit(np.gradient(q[:, :3], axis=0)); up = unit(np.cross(np.cross(g, V3(0, 1, 0)), g)); sd = np.cross(g, up); r = q[:, 3] * np.sqrt(np.clip((1 - t) / .045, 0, 1)); a = np.arange(ns) / ns * 2 * np.pi
    v = (q[:, None, :3] + (sd[:, None] * np.cos(a)[None, :, None] + up[:, None] * np.sin(a)[None, :, None]) * r[:, None, None]).reshape(-1, 3); v[:, 1] = np.maximum(v[:, 1], .004); f = []
    for j in range(nr - 1):
        for i in range(ns): k = (i + 1) % ns; A, B, C, D = j * ns + i, j * ns + k, (j + 1) * ns + k, (j + 1) * ns + i; f += [(A, B, C), (A, C, D)]
    f = np.array(f); f = f if volume(v, f) > 0 else f[:, ::-1]; vs.append(v); opn.append(v.copy()); lid.append(np.ones(len(v)) * 2); fs.append(f + n); piece.append(np.full(len(v), 4)); tt = np.concatenate([np.zeros(n), np.repeat(t, ns)])
    return np.concatenate(vs), np.concatenate(fs), np.concatenate(piece), np.concatenate(opn), np.concatenate(lid), tt


NAMES = ['body', 'paw_l', 'paw_r', 'foot']
def combs(p, piece, tt):
    """Which way the hair lies at points on the surface."""
    out = np.zeros((len(p), 3))
    for k, name in enumerate(NAMES):
        m = piece == k; q = p[m]; w = np.full(len(q), 1e-9); a = np.zeros((len(q), 3))
        for b in BLOBS:
            if b['piece'] == name and not b['cut']: e = np.exp(-np.maximum(b['d'](q), 0) / .012); a += b['comb'](q) * e[:, None]; w += e
        out[m] = a / w[:, None]
    m = piece == 4; out[m] = unit(tail(tt[m] + .02)[:, :3] - tail(tt[m] - .02)[:, :3]); return unit(out)


def weights(v, f, piece, tt):
    """Which bone moves each point."""
    names = ['spine', 'neck', 'head', 'ear_l', 'ear_r', 'paw_l', 'paw_r'] + [f'tail_{i}' for i in range(1, 8)]; W = np.zeros((len(v), len(names))); b = piece == 0
    d = np.stack([field(v[b], 'body', x) for x in ('spine', 'neck', 'head')], 1); w = np.exp(-(d - d.min(1, keepdims=True)) / .010); W[b, :3] = w / w.sum(1, keepdims=True)
    for s, k in ((1, 3), (-1, 4)): u, h, q = ear_uvw(v, s); e = b * step(h, .02, .42) * (np.abs(u) < EAR_W * 1.3) * (np.abs(q - ear_cup(u, h)) < .22); W[:, :3] *= (1 - e)[:, None]; W[:, k] = e
    # let neighbours share, so the neck bends as one
    nb = np.concatenate([f[:, [0, 1]], f[:, [1, 2]], f[:, [2, 0]]]); deg = np.bincount(nb.ravel(), minlength=len(v))[:, None]
    for _ in range(14):
        S = np.zeros_like(W); np.add.at(S, nb[:, 0], W[nb[:, 1]]); np.add.at(S, nb[:, 1], W[nb[:, 0]]); keep = (local(v)[:, 2] > .1) & b; N = .5 * W + .5 * S / np.maximum(deg, 1); W = np.where(keep[:, None], W, N)
    W[(piece == 1) | (piece == 2) | (piece == 3)] = 0; W[piece == 3, 0] = 1
    for k, c in ((1, 5), (2, 6)): m = piece == k; e = step(v[m, 0], *((.30, .20) if k == 1 else (.18, .09))); W[m, c] = e; W[m, 0] = 1 - e
    m = piece == 4; W[m] = 0; x = np.clip((tt[m] - .06) / .94 * 7 - .5, -1, 6); i = np.floor(x).astype(int); fr = x - i; r = np.nonzero(m)[0]; W[r, np.where(i < 0, 0, 7 + i)] += 1 - fr; W[r, 7 + np.minimum(i + 1, 6)] += fr
    top = np.argsort(-W, 1)[:, :4]; K = np.zeros_like(W); np.put_along_axis(K, top, np.take_along_axis(W, top, 1), 1); K[K < .004] = 0; return names, K / K.sum(1, keepdims=True)


def raster(uv, tri_uv, n):
    """Which triangle covers each texel, and where in it. uv: (faces, 3, 2)."""
    ids = -np.ones((n, n), int); bc = np.zeros((n, n, 3)); T = uv * n - .5
    for i, t in enumerate(T):
        lo = np.maximum(np.floor(t.min(0) - .5).astype(int), 0); hi = np.minimum(np.ceil(t.max(0) + .5).astype(int), n - 1); e1, e2 = t[1] - t[0], t[2] - t[0]; D = e1[0] * e2[1] - e1[1] * e2[0]
        if abs(D) < 1e-9 or (hi < lo).any(): continue
        X, Y = np.meshgrid(np.arange(lo[0], hi[0] + 1), np.arange(lo[1], hi[1] + 1)); dx, dy = X - t[0, 0], Y - t[0, 1]; b = (dx * e2[1] - dy * e2[0]) / D; c = (e1[0] * dy - e1[1] * dx) / D; a = 1 - b - c; ta, tb, tc = (-.7 * np.linalg.norm(q) / abs(D) for q in (e2 - e1, e2, e1)); m = (a >= ta) & (b >= tb) & (c >= tc)
        cur = ids[Y[m], X[m]]; solid = (a[m] >= 0) & (b[m] >= 0) & (c[m] >= 0); ok = (cur < 0) | solid; yy, xx = Y[m][ok], X[m][ok]; ids[yy, xx] = i; q = np.clip(np.stack([a[m][ok], b[m][ok], c[m][ok]], 1), 0, 1); bc[yy, xx] = q / q.sum(1, keepdims=True)
    return ids, bc


def spread(im, ok, n=12):
    """Grows colours past the island edges so mipmaps do not bleed."""
    im = im * ok[..., None]; ok = ok.astype(float)
    for _ in range(n):
        a, w = 0, 0
        for d in ((0, 1), (0, -1), (1, 0), (-1, 0)): a = a + np.roll(im * ok[..., None], d, (0, 1)); w = w + np.roll(ok, d, (0, 1))
        g = (ok == 0) & (w > 0); im[g] = a[g] / w[g][:, None]; ok[g] = 1
    im[ok == 0] = im[ok > 0].mean(0); return im


def image(name, a):
    h, w = a.shape[:2]; im = bpy.data.images.new(name, w, h); im.pixels.foreach_set(np.dstack([a, np.ones((h, w))]).astype(np.float32).ravel()); im.pack(); return im


def material(name, img=None, rough=1., color=None):
    m = bpy.data.materials.new(name); m.use_nodes = True; b = m.node_tree.nodes['Principled BSDF']; b.inputs['Roughness'].default_value = rough; b.inputs['Metallic'].default_value = 0
    if img: t = m.node_tree.nodes.new('ShaderNodeTexImage'); t.image = img; m.node_tree.links.new(t.outputs[0], b.inputs['Base Color'])
    if color is not None: b.inputs['Base Color'].default_value = (*[c / 12.92 if c <= .04045 else ((c + .055) / 1.055) ** 2.4 for c in color], 1)
    return m


def whiskers():
    """Fine curved hairs from the pads and the brows, each two crossed strips."""
    rng = np.random.default_rng(8); v, f = [], []
    for s in (-1, 1):
        roots = [(V3(s * (.30 + .05 * j), -.17 - .070 * i, .93 - .10 * j), V3(s * 1, .20 - .19 * i + .10 * rng.normal(), -.05 - .25 * j + .1 * rng.normal()), .55 + .75 * rng.random()) for i in range(4) for j in range(3 if i < 3 else 1)] + [(V3(s * (.34 + .07 * j), .50, .58), V3(s * .5, 1, .10 + .1 * j), .42 + .1 * j) for j in range(2)]
        for o, d, L in roots:
            d = unit(d); bend = V3(0, -.24, -.10) * L; q = [world(o + d * L * t + bend * t * t) for t in np.linspace(0, 1, 5)]; ax = unit(q[-1] - q[0]); n1 = unit(np.cross(ax, V3(0, 1, 0))); 
            for w in (n1, np.cross(ax, n1)):
                k = len(v)
                for i, x in enumerate(q): r = .00078 * (1 - .85 * i / 4); v += [x + w * r, x - w * r]
                for i in range(4): f += [(k + 2 * i, k + 2 * i + 1, k + 2 * i + 3), (k + 2 * i, k + 2 * i + 3, k + 2 * i + 2)]
    return np.array(v), np.array(f)


def group(o, W, names):
    for k, n in enumerate(names):
        g = o.vertex_groups.new(name=n)
        for i in np.nonzero(W[:, k])[0]: g.add([int(i)], float(W[i, k]), 'REPLACE')


def rig(scale, shift):
    """Bones at rest = asleep. Returns the armature."""
    at = lambda p: Vector(bl((np.asarray(p, float) + shift) * scale)); a = bpy.data.armatures.new('rig'); o = bpy.data.objects.new('cat_rig', a); bpy.context.scene.collection.objects.link(o); bpy.context.view_layer.objects.active = o; bpy.ops.object.mode_set(mode='EDIT'); E = a.edit_bones
    skull, crown = world((0, -.10, -.62)), world((0, -.10, .60)); defs = [(n, p, h if h else skull, t if t else (skull if n == 'neck' else crown)) for n, (p, h, t) in ((n, (x[0], x[1], x[2])) for n, x in BONES.items())]
    for s, n in ((1, 'ear_l'), (-1, 'ear_r')): c, R = ear_frame(s); defs.append((n, 'head', world(c), world(c + R[:, 1] * EAR_H)))
    for s, n in ((1, 'eye_l'), (-1, 'eye_r')): c, _ = eye_frame(s); defs.append((n, 'head', world(c), world(c + V3(0, 0, .4))))
    q = tail(np.r_[.06 + .94 * np.arange(8) / 7])[:, :3]; defs += [(f'tail_{i + 1}', f'tail_{i}' if i else 'spine', q[i], q[i + 1]) for i in range(7)]
    for n, p, h, t in defs: b = E.new(n); b.head, b.tail = at(h), at(t); b.parent = E[p] if p else None; b.align_roll(Vector((0, 0, 1)))
    bpy.ops.object.mode_set(mode='OBJECT'); return o


def up_pose(o, k, turn_=1.):
    """Lifts the head by k (0 asleep, 1 awake) and faces it to the front. Works in game axes on the armature."""
    P = o.pose.bones; head, neck = P['head'], P['neck']; rest = head.bone.matrix_local; C = Matrix(((1, 0, 0), (0, 0, -1), (0, 1, 0))); R0 = C @ Matrix(HR.tolist()) @ C.transposed(); R1 = C @ Matrix(turn(0, 0, 0).tolist()) @ C.transposed(); s = o.get('unit', 1.)
    q = Quaternion().slerp((R1 @ R0.transposed()).to_quaternion(), k * turn_); lift = Vector((.012, -.030, .112)) * s * k; pivot = Vector(rest.translation)
    nr = neck.bone.matrix_local; nq = Quaternion().slerp(q, .35); neck.matrix = Matrix.Translation(nr.translation + lift * .18) @ nq.to_matrix().to_4x4() @ nr.to_quaternion().to_matrix().to_4x4(); bpy.context.view_layer.update()
    head.matrix = Matrix.Translation(pivot + lift) @ q.to_matrix().to_4x4() @ rest.to_quaternion().to_matrix().to_4x4(); bpy.context.view_layer.update()


def clips(o):
    """Three clips at 30 frames a second, each its own NLA track."""
    sc = bpy.context.scene; sc.render.fps = 30; o.animation_data_create(); P = o.pose.bones
    for b in P: b.rotation_mode = 'QUATERNION'
    rest = lambda: [setattr(b, 'matrix_basis', Matrix()) for b in P]
    def clip(name, end, bones, pose):
        act = bpy.data.actions.new(name); o.animation_data.action = act
        for f in range(end + 1):
            rest(); pose(f / end)
            for n in bones: P[n].keyframe_insert('rotation_quaternion', frame=f); P[n].keyframe_insert('location', frame=f)
        slot = o.animation_data.action_slot; o.animation_data.action = None; rest(); t = o.animation_data.nla_tracks.new(); t.name = name; s = t.strips.new(name, 0, act); s.action_slot = slot; s.name = name; t.mute = True
    def about(n, axis, deg):
        """Turns a bone about an axis given in game space."""
        b = P[n]; q = b.bone.matrix_local.to_quaternion(); ax = q.inverted() @ Vector(bl(axis)); b.rotation_quaternion = Quaternion(ax, math.radians(deg)) @ b.rotation_quaternion
    def swish(t):
        e = float(step(t, 0, .22) * step(t, 1, .72))
        for i, k in zip(range(4, 8), (.35, .7, 1, 1.1)): about(f'tail_{i}', (-.25, 0, 1), 12 * k * e); about(f'tail_{i}', (0, 1, 0), 13 * k * e * math.sin(t * 5 * math.pi - i * .55))
    def flick(t):
        e = math.sin(math.pi * min(1, t * 1.6)) ** 2 if t < .625 else 0; e2 = math.sin(math.pi * (t - .45) / .55) ** 2 * .45 if t > .45 else 0; about('ear_l', (0, 1, 0), 34 * (e + e2)); about('ear_l', (0, 0, 1), -13 * (e + e2)); about('ear_r', (0, 1, 0), -5 * e)
    def rise(t):
        k = float(step(t, .06, 1)); up_pose(o, k + .035 * math.sin(k * math.pi)); about('ear_l', (0, 0, 1), 6 * k); about('ear_r', (0, 0, 1), -6 * k); about('ear_l', (0, 1, 0), 8 * k)
    clip('tail', 54, [f'tail_{i}' for i in range(4, 8)], swish); clip('ear', 15, ['ear_l', 'ear_r'], flick); clip('wake', 48, ['neck', 'head', 'ear_l', 'ear_r'], rise); rest()


def build():
    for x in list(bpy.data.objects): bpy.data.objects.remove(x)
    v, f, piece, opened, lid, tt = arrays(); print('mesh', len(v), 'points', len(f), 'triangles'); names, W = weights(v, f, piece, tt); comb = combs(v, piece, tt); n = np.zeros_like(v); m = piece < 4
    fn = np.cross(v[f[:, 1]] - v[f[:, 0]], v[f[:, 2]] - v[f[:, 0]]); [np.add.at(n, f[:, i], fn) for i in range(3)]; n = unit(n); ao = shade(v, f, n)
    q = v[f].mean(1); inward = [int((((unit(fn) * normal(q, x)).sum(1) < -.2) & (piece[f[:, 0]] == k)).sum()) for k, x in enumerate(NAMES)]; print('faces that look inwards', inward, 'volumes', [round(volume(v, f[piece[f[:, 0]] == k]), 4) for k in range(5)])
    # 1 long and centred, not counting the tail tip
    body = v[(piece < 4) | (tt < .6)]; lo, hi = body.min(0), body.max(0); scale = 1 / (hi[0] - lo[0]); shift = V3(-(lo[0] + hi[0]) / 2, 0, -(lo[2] + hi[2]) / 2); fit = lambda p: (p + shift) * scale; print('raw size', (hi - lo).round(3), 'scale', round(scale, 3))
    arm = rig(scale, shift); arm['unit'] = scale; o = obj('cat', fit(v), f, arm); me = o.data
    unwrap(o, v, f, piece, fn)
    uv = np.zeros(len(f) * 6, np.float32); me.uv_layers[0].data.foreach_get('uv', uv); uv = uv.reshape(-1, 3, 2).astype(float); ids, bc = raster(uv, f, TEX); on = ids >= 0; print('map used', round(on.mean(), 2))
    tri = f[ids[on]]; b = bc[on][:, :, None]; at = lambda x: (x[tri] * (b if x.ndim > 1 else b[..., 0])).sum(1); c, _ = coat(at(v), piece[tri[:, 0]], unit(at(comb)), at(lid), at(tt)); s = at(ao); s = mix(1, np.clip(.30 + .85 * s, 0, 1.03), .72); warm = np.stack([s ** .80, s ** 1.0, s ** 1.12], 1)
    im = np.zeros((TEX, TEX, 3)); im[on] = np.clip(c * warm, 0, 1); im = spread(im, on)
    me.materials.append(material('coat', image('coat', im), .92)); _, fur = coat(v, piece, comb, lid, tt)
    a = me.color_attributes.new('Fur', 'FLOAT_COLOR', 'POINT'); a.data.foreach_set('color', np.c_[np.round(fur * 63) / 63, np.zeros((len(v), 2)), np.ones(len(v))].astype(np.float32).ravel()); me.color_attributes.active_color_index = 0; me.color_attributes.render_color_index = 0
    a = me.attributes.new('_COMB', 'FLOAT_VECTOR', 'POINT'); a.data.foreach_set('vector', (np.round(comb * 32) / 32).astype(np.float32).ravel())      # game axes, asleep; three.js gets it as `_comb`
    # breathing: the ribs and flank swell, most at the top
    d = v - V3(.04, .15, -.13); g = np.exp(-(d ** 2 / V3(.21, .16, .15) ** 2).sum(1)) * (piece == 0); g = np.maximum(g * (1 - W[:, 2] - W[:, 3] - W[:, 4]) - .03, 0); swell = v + (n * .014 + V3(0, .007, 0)) * g[:, None]
    o.shape_key_add(name='Basis'); 
    for name, p in (('breathe', swell), ('lids', opened)): k = o.shape_key_add(name=name, from_mix=False); k.data.foreach_set('co', bl(fit(p)).astype(np.float32).ravel()); k.value = 0
    group(o, W, names); o.modifiers.new('rig', 'ARMATURE').object = arm
    L, R = eyeball(1), eyeball(-1); k = len(L[0]); e = obj('eyes', fit(np.concatenate([L[0], R[0]])), np.concatenate([L[1], R[1] + k]), arm); u = np.concatenate([L[2], R[2]]); ly = e.data.uv_layers.new(name='UVMap'); ly.data.foreach_set('uv', u[[l.vertex_index for l in e.data.loops]].astype(np.float32).ravel()); e.data.materials.append(material('eyes', image('iris', iris()), .38))
    w = np.zeros((2 * k, 2)); w[:k, 0] = 1; w[k:, 1] = 1; group(e, w, ['eye_l', 'eye_r']); e.modifiers.new('rig', 'ARMATURE').object = arm
    wv, wf = whiskers(); w = obj('whiskers', fit(wv), wf, arm); m = material('whiskers', None, .45, srgb('#f4f0ea')); m.use_backface_culling = False; w.data.materials.append(m); group(w, np.ones((len(wv), 1)), ['head']); w.modifiers.new('rig', 'ARMATURE').object = arm
    print('triangles', {x.name: len(x.data.polygons) for x in (o, e, w)}); clips(arm)
    os.makedirs(DIR, exist_ok=True); bpy.ops.object.select_all(action='DESELECT'); [x.select_set(True) for x in (arm, o, e, w)]
    from io_scene_gltf2.io.exp import meshopt; plain = meshopt.MeshoptEncoder.encode_attribute
    meshopt.QUAT_FILTER_BITS = 14
    def bits(name, *rest): meshopt.EXP_FILTER_BITS = {'POSITION': 14, 'TEXCOORD_0': 12, '_COMB': 6}.get(name, 8); return plain(name, *rest)
    meshopt.MeshoptEncoder.encode_attribute = staticmethod(bits); bpy.ops.export_scene.gltf(filepath=GLB, export_format='GLB', use_selection=True, export_yup=True, export_vertex_color='ACTIVE', export_attributes=True, export_animations=True, export_animation_mode='NLA_TRACKS', export_skins=True, export_morph=True, export_morph_normal=False, export_optimize_animation_keep_anim_armature=False, export_morph_animation=False, export_image_format='WEBP', export_image_quality=82, export_optimize_animation_size=True, export_meshopt_compression_enable=True)
    print('wrote', GLB, os.path.getsize(GLB) // 1024, 'KB')


# ------------------------------------------------------------------ the cat with hair, for Cycles
def look(name, img, hair=False):
    """Fur lit through and along the hair, coloured by the coat at its root."""
    m = bpy.data.materials.new(name); m.use_nodes = True; t = m.node_tree; N, K = t.nodes, t.links; N.clear(); out = N.new('ShaderNodeOutputMaterial'); im = N.new('ShaderNodeTexImage'); im.image = img; b = N.new('ShaderNodeBsdfPrincipled'); K.new(im.outputs[0], b.inputs['Base Color']); b.inputs['Roughness'].default_value = .85
    if not hair:                                              # like the game, nothing is drawn from behind
        g, x, y = N.new('ShaderNodeNewGeometry'), N.new('ShaderNodeBsdfTransparent'), N.new('ShaderNodeMixShader'); K.new(g.outputs['Backfacing'], y.inputs[0]); K.new(b.outputs[0], y.inputs[1]); K.new(x.outputs[0], y.inputs[2]); K.new(y.outputs[0], out.inputs[0]); return m
    a = N.new('ShaderNodeAttribute'); a.attribute_name = 'root_uv'; K.new(a.outputs['Vector'], im.inputs['Vector']); r = N.new('ShaderNodeAttribute'); r.attribute_name = 'tone'; mul = N.new('ShaderNodeVectorMath'); mul.operation = 'SCALE'; gm = N.new('ShaderNodeGamma'); gm.inputs[1].default_value = .80; K.new(im.outputs[0], gm.inputs[0]); K.new(gm.outputs[0], mul.inputs[0]); K.new(r.outputs['Fac'], mul.inputs['Scale'])
    d = N.new('ShaderNodeBsdfDiffuse'); g = N.new('ShaderNodeBsdfHair'); g.component = 'Reflection'; g.inputs['RoughnessU'].default_value = .35; g.inputs['RoughnessV'].default_value = .6; tr = N.new('ShaderNodeBsdfTranslucent'); x1, x2 = N.new('ShaderNodeMixShader'), N.new('ShaderNodeMixShader'); x1.inputs[0].default_value = .45; x2.inputs[0].default_value = .10
    for s in (d, tr): K.new(mul.outputs[0], s.inputs['Color'])
    K.new(mul.outputs[0], g.inputs['Color']); K.new(d.outputs[0], x1.inputs[1]); K.new(tr.outputs[0], x1.inputs[2]); K.new(x1.outputs[0], x2.inputs[1]); K.new(g.outputs[0], x2.inputs[2]); K.new(x2.outputs[0], out.inputs[0]); return m


def hair(o, count, thick, seed=4):
    """Real strands on the posed mesh: short, lying along the comb, a little clumped and untidy."""
    dg = bpy.context.evaluated_depsgraph_get(); ev = o.evaluated_get(dg); me = ev.data; me.calc_loop_triangles(); nt = len(me.loop_triangles); tv = np.zeros(nt * 3, np.int32); me.loop_triangles.foreach_get('vertices', tv); tl = np.zeros(nt * 3, np.int32); me.loop_triangles.foreach_get('loops', tl); tv, tl = tv.reshape(-1, 3), tl.reshape(-1, 3)
    nv = len(me.vertices); co = np.zeros(nv * 3, np.float32); me.vertices.foreach_get('co', co); co = co.reshape(-1, 3).astype(float); no = np.zeros(nv * 3, np.float32); me.vertices.foreach_get('normal', no); no = no.reshape(-1, 3).astype(float); rc = np.zeros(nv * 3, np.float32); o.data.vertices.foreach_get('co', rc); rc = rc.reshape(-1, 3).astype(float)
    uv = np.zeros(len(me.loops) * 2, np.float32); me.uv_layers[0].data.foreach_get('uv', uv); uv = uv.reshape(-1, 2); fur = np.zeros(nv * 4, np.float32); ca = o.data.color_attributes[0]; n = len(ca.data); fur = np.zeros(n * 4, np.float32); ca.data.foreach_get('color', fur); fur = fur.reshape(-1, 4)[:, 0]
    if ca.domain == 'CORNER': q = np.zeros(nv); q[tv.ravel()] = fur[tl.ravel()]; fur = q
    cb = np.zeros(nv * 3, np.float32); o.data.attributes['_COMB'].data.foreach_get('vector', cb); cb = bl(cb.reshape(-1, 3))
    # the comb is stored asleep: carry it along with the pose by moving the tip of a short step on the triangle
    a, b, c = (co[tv[:, i]] for i in range(3)); ra, rb, rcx = (rc[tv[:, i]] for i in range(3)); E0 = np.stack([rb - ra, rcx - ra, np.cross(rb - ra, rcx - ra)], 2); E1 = np.stack([b - a, c - a, np.cross(b - a, c - a)], 2); J = np.zeros((nt, 3, 3)); ok = np.abs(np.linalg.det(E0)) > 1e-16; J[:] = np.eye(3); J[ok] = E1[ok] @ np.linalg.inv(E0[ok])
    rng = np.random.default_rng(seed); area = np.linalg.norm(np.cross(b - a, c - a), axis=1) / 2; ft = fur[tv].mean(1); dens = area * np.where(ft > .02, 1 / (.16 + ft), 0); ti = rng.choice(nt, count, p=dens / dens.sum()); r = rng.random((count, 2)); fl = r.sum(1) > 1; r[fl] = 1 - r[fl]; w = np.stack([1 - r.sum(1), r[:, 0], r[:, 1]], 1)
    at = lambda x: (x[tv[ti]] * (w if x.ndim == 1 else w[..., None])).sum(1); p, nn, L = at(co), unit(at(no)), at(fur); d = np.einsum('nij,nj->ni', J[ti], at(cb)); d = unit(d - nn * (d * nn).sum(1, keepdims=True) * .9); u = (uv[tl[ti]] * w[..., None]).sum(1)
    q = at(rc); j1 = np.stack([noise(q * 38, k) for k in (1, 2, 3)], 1) * .30 + np.stack([noise(q * 120, k) for k in (4, 5, 6)], 1) * .28 + rng.normal(size=(count, 3)) * .15; d = d + j1; d = unit(d - nn * (d * nn).sum(1, keepdims=True)); L = FUR * L * (.62 + .5 * rng.random(count)) * (1 + .18 * noise(q * 30, 9)); lift = (.50 + .28 * rng.random(count))[:, None]
    M = 6; s = np.linspace(0, 1, M)[None, :, None]; P = p[:, None] - nn[:, None] * .0012 + L[:, None, None] * (nn[:, None] * lift[:, None] * (s - .52 * s * s) + d[:, None] * (.30 * s + .58 * s * s)) + V3(0, 0, -.10)[None, None] * (L[:, None, None] * s * s); P[..., 2] = np.maximum(P[..., 2], .0015)
    cu = bpy.data.hair_curves.new('fur'); cu.add_curves([M] * count); cu.attributes['position'].data.foreach_set('vector', P.astype(np.float32).ravel()); rad = (thick * (.50 + .55 * L / FUR))[:, None] * (1 - .85 * s[..., 0] ** 1.6) * (.8 + .4 * rng.random((count, 1))); A = cu.attributes.get('radius') or cu.attributes.new('radius', 'FLOAT', 'POINT'); A.data.foreach_set('value', np.broadcast_to(rad, (count, M)).astype(np.float32).ravel())
    A = cu.attributes.new('root_uv', 'FLOAT_VECTOR', 'CURVE'); A.data.foreach_set('vector', np.c_[u, np.zeros(count)].astype(np.float32).ravel()); A = cu.attributes.new('tone', 'FLOAT', 'CURVE'); A.data.foreach_set('value', (1.10 + .12 * rng.normal(size=count)).clip(.7, 1.4).astype(np.float32)); return cu


def cat(pose='sleep', fur=True, hairs=60000, scale=1., thick=None):
    """See the top of this file."""
    had = set(bpy.data.objects); sel = list(bpy.context.selected_objects); act = bpy.context.view_layer.objects.active; bpy.ops.import_scene.gltf(filepath=GLB); new = [x for x in bpy.data.objects if x not in had]
    pose = {'sleep': {}, 'awake': {'wake': 1, 'lids': DROWSY}}[pose] if isinstance(pose, str) else pose; arm = next(x for x in new if x.type == 'ARMATURE'); by = lambda n: next(x for x in new if x.type == 'MESH' and x.name.split('.')[0] == n); body = by('cat'); body.name = 'cat_body'
    for x in new:
        if x.type == 'MESH' and x.name.startswith('Icosphere'): bpy.data.objects.remove(x)      # the importer's bone shape
    new = [x for x in bpy.data.objects if x not in had]; ad = arm.animation_data
    if ad: ad.action = None; [ad.nla_tracks.remove(t) for t in list(ad.nla_tracks)]
    for b in arm.pose.bones: b.matrix_basis = Matrix(); b.rotation_mode = 'QUATERNION'
    k = body.data.shape_keys.key_blocks; k['lids'].value = pose.get('lids', 0); k['breathe'].value = pose.get('breathe', 0)
    play = lambda n, t: frame(arm, next(a for a in bpy.data.actions if a.name.split('.')[0].split('_cat')[0] == n), t)
    if pose.get('tail'): play('tail', pose['tail'])
    if pose.get('ear'): play('ear', pose['ear'])
    if pose.get('wake'): play('wake', pose['wake'])
    if pose.get('look'):
        h = arm.pose.bones['head']; y, x = pose['look']; bpy.context.view_layer.update(); m = h.matrix.copy(); q = Matrix.Rotation(math.radians(y), 3, 'Z') @ Matrix.Rotation(math.radians(x), 3, 'X'); h.matrix = Matrix.Translation(m.translation) @ (q @ m.to_3x3()).to_4x4()
    by('eyes').data.materials[0].node_tree.nodes['Principled BSDF'].inputs['Specular IOR Level'].default_value = .22      # the light in them is painted; big lamps would turn them milky
    bpy.context.view_layer.update(); root = bpy.data.objects.new('cat', None); bpy.context.scene.collection.objects.link(root); arm.parent = root; arm.hide_render = False; img = next(n.image for n in body.data.materials[0].node_tree.nodes if n.type == 'TEX_IMAGE'); body.data.materials[0] = look('cat_skin', img)
    if fur: cu = hair(body, hairs, thick or .00135 * (60000 / hairs) ** .42); c = bpy.data.objects.new('cat_fur', cu); bpy.context.scene.collection.objects.link(c); c.parent = body.parent; c.matrix_parent_inverse = Matrix(); c.matrix_local = body.matrix_local.copy(); cu.materials.append(look('cat_hair', img, True))
    bpy.ops.object.select_all(action='DESELECT'); [x.select_set(True) for x in sel]; bpy.context.view_layer.objects.active = act; root.scale = (scale,) * 3; return root


def frame(arm, act, t):
    """Sets the bones to moment t (0..1) of a clip."""
    lo, hi = act.frame_range; f = mix(lo, hi, t)
    for c in act.layers[0].strips[0].channelbags[0].fcurves:
        n = c.data_path.split('"')[1]; b = arm.pose.bones.get(n)
        if b: getattr(b, c.data_path.rsplit('.', 1)[1])[c.array_index] = c.evaluate(f)


# ------------------------------------------------------------------ pictures to judge her by
VIEWS = {'front': ('sleep', (-.25, 1.0, 1.75), (0, .12, .02), 50), 'above': ('sleep', (0, 2.2, .35), (0, .1, 0), 50), 'side': ('sleep', (-1.9, .55, .5), (0, .12, 0), 50), 'back': ('sleep', (.5, .8, -1.8), (0, .12, 0), 50), 'face': ('sleep', (-.05, .42, 1.15), (.10, .14, .20), 75), 'low': ('sleep', (.35, .28, 1.9), (0, .13, 0), 50),
         'awake': ('awake', (-.25, 1.0, 1.75), (0, .14, .02), 50), 'eyes': ('awake', (.0, .42, 1.2), (.10, .22, .20), 75), 'level': ('awake', (.15, .30, 1.35), (.145, .235, .25), 95), 'level_half': ({'wake': .8, 'lids': .4}, (.15, .30, 1.35), (.145, .22, .25), 95), 'aside': ('awake', (1.6, .5, .9), (0, .15, 0), 50), 'half': ({'wake': .5, 'lids': .4}, (.0, .42, 1.2), (.10, .20, .20), 75), 'swish': ({'tail': .5}, (-.25, 1.0, 1.75), (0, .12, .02), 50), 'flick': ({'ear': .3}, (-.05, .42, 1.15), (.10, .14, .20), 75), 'paws': ('sleep', (-.35, .5, 1.3), (-.03, .06, .32), 95)}


def preview(views, size, samples, fur=True, hairs=60000):
    sc = bpy.context.scene; out = os.environ['TMPDIR']; shots = []
    for name in views:
        for x in list(bpy.data.objects): bpy.data.objects.remove(x)
        pose, eye, to, lens = VIEWS[name]; e = cat(pose, fur, hairs)
        g = obj('floor', [(-9, 0, -9), (9, 0, -9), (9, 0, 9), (-9, 0, 9)], [(0, 3, 2, 1)]); g.data.materials.append(material('floor', None, .8, srgb('#8d6f55')))
        w = sc.world or bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True; w.node_tree.nodes['Background'].inputs[0].default_value = (.75, .82, 1, 1); w.node_tree.nodes['Background'].inputs[1].default_value = .55
        l = bpy.data.lights.new('key', 'AREA'); l.energy = 55; l.size = 1.2; l.color = (1, .90, .78); lo = bpy.data.objects.new('key', l); sc.collection.objects.link(lo); lo.location = bl((-1.6, 2.0, 1.3)); lo.rotation_euler = (Vector((0, 0, 0)) - lo.location).to_track_quat('-Z', 'Y').to_euler()
        cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam')); sc.collection.objects.link(cam); cam.data.lens = lens; cam.data.clip_start = .01; cam.location = bl(eye); cam.rotation_euler = (Vector(bl(to)) - cam.location).to_track_quat('-Z', 'Y').to_euler(); sc.camera = cam
        sc.render.engine = 'CYCLES'; sc.cycles.samples = samples; sc.cycles.use_denoising = True; sc.render.resolution_x = sc.render.resolution_y = size; sc.view_settings.view_transform = 'AgX'; sc.view_settings.exposure = .55
        try: pr = bpy.context.preferences.addons['cycles'].preferences; pr.compute_device_type = 'METAL'; pr.get_devices(); [setattr(d, 'use', True) for d in pr.devices]; sc.cycles.device = 'GPU'
        except Exception as x: print('cpu', x)
        sc.render.filepath = os.path.join(out, f'{name}.png'); bpy.ops.render.render(write_still=True); im = bpy.data.images.load(sc.render.filepath); a = np.zeros(size * size * 4, np.float32); im.pixels.foreach_get(a); shots.append(a.reshape(size, size, 4)); bpy.data.images.remove(im)
    if len(shots) > 1:
        cols = 2 if len(shots) < 5 else 3
        while len(shots) % cols: shots.append(np.zeros_like(shots[0]))
        s = np.concatenate([np.concatenate(shots[i:i + cols], 1) for i in range(0, len(shots), cols)][::-1], 0); im = bpy.data.images.new('sheet', s.shape[1], s.shape[0]); im.pixels.foreach_set(s.ravel()); im.filepath_raw, im.file_format = os.path.join(out, 'sheet.png'), 'PNG'; im.save()


if __name__ == '__main__':
    A = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else ['build']
    if A[0] == 'build': build()
    else: preview(A[1].split(','), int(A[2]), int(A[3]), 'nofur' not in A, next((int(x) for x in A[4:] if x.isdigit()), 60000))
