"""What moves in the picture of the opened Beach House: the sheet public/map/live_beach.webp, the pieces live_beach_bits.webp and the list src/ui/places/beach_live.ts, read by src/ui/places/live.ts.
  OUT=/tmp/claude-502/live/beach tools/blend.sh tools/blender/live_beach.py [mask] [ground] [pieces] [disco] [neon] [wash] [only=st0,final] [samples=96]   draws everything needed, from the very scene of dollhouse_beach.py
  python3 tools/blender/live_beach.py pack /tmp/claude-502/live/beach    puts it together
Nothing of the scene is changed: its things only get a name as they are built, so that each can be left out or drawn alone. The colours of a piece come from the picture itself, Blender only says where it covers how much; so at rest nothing differs."""
import json, math, os, sys
import numpy as np
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.join(HERE, '../..'); sys.dont_write_bytecode = True
W, H_ = 2560, 1440

# Boxes to draw, in pixels of the picture: left, top, width, height
GROUND = dict(sea=(480, 520, 700, 420), row=(0, 1090, 330, 200), games=(1390, 392, 550, 330), final=(690, 790, 680, 200), pool=(1385, 790, 500, 130), gull=(640, 590, 60, 50), spin=(990, 600, 50, 60))
PIECES = dict(sail=(490, 520, 190, 180), row=(0, 1090, 330, 200), gl0=(1560, 395, 150, 140), gl1=(1680, 395, 150, 140), gb=(1600, 420, 90, 120), disco=(1840, 415, 70, 85), ll0=(930, 795, 80, 100), ll1=(1035, 795, 80, 100), ll2=(1140, 795, 80, 100),
              st0=(1170, 795, 200, 50), st1=(850, 795, 270, 50), st2=(1170, 795, 200, 50), st3=(850, 795, 270, 50), balR=(890, 885, 60, 100), balY=(985, 815, 60, 90), balB=(1290, 885, 70, 100), bar=(1470, 795, 280, 125), gull=(640, 590, 60, 50), spin=(990, 600, 50, 60))
WASH, SAIL, FRONT = (0, 900, 640, 440), (440, 520, 300, 330), (540, 520, 190, 330)


# ================================================================ the second step, outside Blender
WIND, HORIZON = 1., 41.4    # as in beach_live.ts: how far full red goes, and where the sea ends, in hundredths of the height
RAW = os.environ.get('RAW', '/tmp/claude-502/me/cat/cat-pictures/f3/new/beach_wide.png')      # the picture as Blender drew it, cat and all, before its finish

# Soft lights: x, y, radius, colour, kind, seconds, seconds ahead
GLOWS = [(32.4, 65.6, .95, '#d98a3c', 'candle', 2.3, 0), (54.6, 59.6, 1., '#d9924a', 'candle', 3.1, 1), (21.3, 60.6, 1.2, '#d98f48', 'candle', 2.7, .6), (77.5, 60.6, 1.2, '#d98f48', 'candle', 3.3, 1.7),
         (60.1, 38.3, 1., '#4a56a8', 'bulb', 3.7, 0), (64.4, 38.4, 1.1, '#2f7fae', 'bulb', 4.6, 1.2), (68.5, 38.2, 1.1, '#a04a86', 'bulb', 3.2, 2.1)]

def sheet(src):
    """Red, green and blue of live_beach.webp, at half the size of the picture."""
    import cv2
    from PIL import Image
    m = cv2.imread(f'{src}/mask.png', -1).astype(np.float32) / 65535; cover = m[..., 3]; S, water, hard = (m[..., i] * cover for i in (2, 1, 0)); d = cv2.imread(f'{src}/depth.png', -1).astype(np.float32); far = np.where(d[..., 3] > 6e4, 10 + 80 * d[..., 0] / 65535, 999.); h, w = S.shape
    cross, square = np.uint8([[0, 1, 0], [1, 1, 1], [0, 1, 0]]), np.ones((3, 3), np.uint8); step = 1 / (WIND / 100 * h * 1.55); n = int(1 / step) + 2     # so much may the pull change from one pixel to the next: less than it moves them, or an edge would show twice
    def grow(a): 
        for i in range(n): a = np.maximum(a, cv2.dilate(a, square if i % 2 else cross) - step)
        return a
    def shrink(a):
        for i in range(n): a = np.minimum(a, cv2.erode(a, square if i % 2 else cross) + step)
        return a
    red = grow(np.where(hard > .35, 0, np.clip(S, 0, 1))); red = np.minimum(red, shrink(np.where(hard > .06, 0, 9.).astype(np.float32))); solid = (cover > .5) & (water < .5)
    for t in np.arange(14, 46, .5):      # nothing pulls at what stands nearer to us and moves less
        there = (far > t + .4) & (far <= t + .9)
        if there.any(): red = np.where(there, np.minimum(red, shrink(np.where(solid & (far < t), S, 9.).astype(np.float32))), red)
    deep = far > 45; red = np.where(deep, np.minimum(red, shrink(np.where(solid, np.maximum(S, 0), 9.).astype(np.float32))), red)
    y, x = np.mgrid[0:h, 0:w].astype(np.float32); away = np.clip(y / h - HORIZON / 100, 0, 1); size = (away * .012 + .0009) * h * 1.7
    sand = ((hard < .3) & (S < .02) & (water < .5) & (cover > .5)).astype(np.uint8); dist = lambda no: cv2.distanceTransform(255 * (1 - no.astype(np.uint8)), cv2.DIST_L2, 5)
    still = (hard > .1) | ((S > .02) & (cover > .3)); green = (water > .5) * np.clip(dist(still) / (size * 1.25 + 1), 0, 1) * (.3 + .7 * np.clip(dist(sand) / (size * 2.5 + 2), 0, 1)) * np.clip((y - HORIZON / 100 * h) / 7, 0, 1) * (.45 + .55 * np.clip((y / h - HORIZON / 100) / .16, 0, 1))
    red = np.minimum(red, step * np.minimum(x, w - 1 - x)).astype(np.float32)     # there is nothing beyond the border to blow in
    edge = np.zeros((h, w), bool); edge[:, [0, -1]] = True; other = (cover > .02) | (red > .01) | edge; blue = np.clip(dist(other) / (.025 * w * 1.15) - .06, 0, 1) * np.clip((.42 - y / h) / .13, 0, 1) * ~((x > .21 * w) & (x < .54 * w) & (y > .23 * h))
    out = np.dstack([cv2.GaussianBlur(np.clip(c, 0, 1).astype(np.float32), (0, 0), b) for c, b in ((red, .9), (green, 1.1), (blue, 3.))]); out[hard > .5] = 0
    np.save(f'{src}/sheet.npy', out); out = (out * 42 + .5).astype(np.uint8) * 6; out[..., 2] = out[..., 2] // 12 * 12; f = f'{ROOT}/public/map/live_beach.webp'; Image.fromarray(out).save(f, lossless=True, quality=100, method=6); print('live_beach.webp', out.shape, os.path.getsize(f) // 1000, 'KB'); Image.fromarray(out).save(f'{src}/sheet.png'); return out


def pieces(src, red):
    """Cuts the pieces out of the finished picture, lays them on one sheet and writes the list of what they do."""
    import cv2, types
    from PIL import Image
    doll = types.ModuleType('dollhouse'); doll.__file__ = f'{HERE}/dollhouse.py'; code = open(doll.__file__).read(); exec(compile(code[:code.index('\nimport bpy')].replace("if __name__ == '__main__'", 'if 0'), doll.__file__, 'exec'), doll.__dict__)
    pic = lambda f: np.asarray(Image.open(f).convert('RGB')); O = pic(f'{ROOT}/public/map/beach.webp').astype(np.float32) / 255; raw = pic(RAW); job = dict(glow=1., vignette=.32); base = doll.finish(Image.fromarray(raw), job); off = O - base    # what grain and packing did to it
    def put(*on):
        """The whole picture with other drawings laid into it, finished like the real one."""
        a = raw.copy()
        for f, (x, y, w, h) in on: a[y:y + h, x:x + w] = pic(f'{src}/{f}.png')
        return np.clip(doll.finish(Image.fromarray(a), job), 0, 1).astype(np.float32)
    grey = lambda a, s: cv2.GaussianBlur(a.astype(np.float32), (0, 0), s); fat = lambda a, r: cv2.dilate(a.astype(np.float32), cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (2 * r + 1,) * 2)); smooth = lambda a, lo, hi: (lambda t: t * t * (3 - 2 * t))(np.clip((a - lo) / (hi - lo), 0, 1))
    def drawn(f, box):
        """Cover and colour of a piece Blender drew alone, on the whole picture."""
        x, y, w, h = box; p = np.asarray(Image.open(f'{src}/{f}.png')).astype(np.float32) / 255; a = np.zeros((H_, W), np.float32); a[y:y + h, x:x + w] = p[..., 3]; c = raw.copy(); m = p[..., 3:] ; c[y:y + h, x:x + w] = np.where(m > .02, p[..., :3] * 255, c[y:y + h, x:x + w]); return a, np.clip(doll.finish(Image.fromarray(c), job), 0, 1).astype(np.float32)
    yy, xx = np.mgrid[0:H_, 0:W].astype(np.float32)
    ground = put(*((f'ground_{n}', b) for n, b in GROUND.items() if n != 'sea'), ('ground_sea', GROUND['sea']), *((f'ground_{n}', GROUND[n]) for n in ('gull', 'spin')), )
    G = ground.copy(); bits, cuts = [], []
    def lift(c, a, r=5):
        """Colours run on past the edge of a piece, so that no other colour ever shines in."""
        for _ in range(3): k = grey(a, r)[..., None]; c = np.where(a[..., None] > .02, c, np.dstack([grey(c[..., i] * a, r) for i in range(3)]) / np.maximum(k, 1e-4))
        return c
    def add(a, c, moves=None, pivot=None, note='', under=False, keep=None):
        """One piece: cover a and colour c of the whole picture. pivot in pixels of the picture."""
        a = np.where(a < .012, 0, np.clip(a, 0, 1)); ys, xs = np.where(a > 0); x0, x1, y0, y1 = max(xs.min() - 2, 0), min(xs.max() + 3, W), max(ys.min() - 2, 0), min(ys.max() + 3, H_)
        q = np.dstack([np.clip(lift(c[y0:y1, x0:x1], a[y0:y1, x0:x1]), 0, 1), a[y0:y1, x0:x1]]); cuts.append(q); bits.append(dict(at=(x0, y0, x1 - x0, y1 - y0), moves=moves, pivot=pivot and ((pivot[0] - x0) / (x1 - x0) * 100, (pivot[1] - y0) / (y1 - y0) * 100), note=note, under=under))
    now = [None]
    def over(a, own, later=None):
        """Colour a piece must have so that, laid over what is there already, it gives back the finished picture; where something later hides it, its own colour."""
        U = now[0]; k = a[..., None]; c = np.clip((O - U * (1 - k)) / np.maximum(k, .05), 0, 1); seen = 1 if later is None else 1 - smooth(fat(later, 1), .01, .06); m = smooth(a, .85, .97) * seen; k9 = grey(m, 5)[..., None]; shift = np.dstack([grey((c - own)[..., i] * m, 5) for i in range(3)]) / np.maximum(k9, .004) * smooth(k9, .001, .01); own = np.clip(own + shift, 0, 1); w = smooth(a, .25, .6) * seen; c = own * (1 - w[..., None]) + c * w[..., None]; now[0] = U * (1 - k) + c * k; return c
    P = {t: drawn(f'piece_{t}', b) for t, b in PIECES.items() if t not in ('sail', 'disco')}; board = drawn('board', PIECES['row'])[0]; front = drawn('front', FRONT)[0]

    # ---- the ground behind everything that has been taken out
    x, y, w, h = SAIL; A, B = put(('sail_on', SAIL)), put(('sail_off', SAIL)); D = A - B; near_ = (xx - 558) ** 2 / 78 ** 2; need = np.where(D > 0, D / np.maximum(1 - B, .05), -D / np.maximum(B, .05)).max(-1); low = smooth(yy, 688, 700)
    inside = (1 - smooth(near_, .8, 1.)) * smooth(yy, 520, 534) * (1 - smooth(yy, 770, 822)); a = np.clip(smooth(need, .015, .05) * need * (3.4 * (1 - low) + 1.25 * low), 0, 1) * inside; a = np.where(low < .5, np.maximum(a, 0), a); Cs = np.clip((A - B * (1 - a[..., None])) / np.maximum(a[..., None], .02), 0, 1); sail = a
    gap = [('Behind the sailing boat', fat(sail * (1 - front) > .02, 6)), ('Behind the rowing boat', fat(P['row'][0] * (1 - board) > .02, 4)), ('Behind the lamps and balloons', None)]
    here = np.zeros((H_, W), np.float32)
    for t in P:
        if t != 'row': here = np.maximum(here, fat(P[t][0] > .02, 4))
    free = 1 - np.maximum(here, np.maximum(fat(sail * (1 - front) > .02, 3), fat(P['row'][0] > .02, 3))); k = grey(free, 9)[..., None]; G = np.clip(G + np.dstack([grey((O - G)[..., i] * free, 9) for i in range(3)]) / np.maximum(k, .02), 0, 1).astype(np.float32); ground = G     # its tone follows the picture round about
    first = O.copy()
    def soil(m, note):
        m = grey(m, 1.6); m = np.where(m > .995, 1, m); add(m, G, note=note, under=True); k = m[..., None]; first[:] = first * (1 - k) + G * k
    soil(gap[0][1] * (1 - grey(front > .5, .8)), gap[0][0]); soil(gap[1][1] * (1 - grey(board > .5, .8)), gap[1][0])
    for note, (l, t, r, b) in (('Games room', (1540, 385, 1840, 560)), ('Party room, left', (830, 780, 1110, 1000)), ('Party room, right', (1110, 780, 1385, 1000)), ('Pool room', (1440, 780, 1770, 930)), ('Gull', (630, 580, 710, 650)), ('Whirligig', (985, 590, 1045, 665))):
        m = here.copy(); m[:t] = 0; m[b:] = 0; m[:, :l] = 0; m[:, r:] = 0; soil(m, f'Behind: {note.lower()}')
    now[0] = first

    # ---- out at sea: the boat sails to and fro, always bow first; its reflection goes with it, the deck stays in front
    # Turning, it grows narrow, and one that looks the other way takes its place: seen from the bow a boat is narrow, but never gone
    thin = .4; mid = (558, 684)
    home = dict(s=228, late=66, steps=[dict(at=0, x=4, sx=thin), dict(at=.013, x=3.95), dict(at=.47, x=-2.3), dict(at=.483, x=-2.35, sx=thin), dict(at=.49, x=-2.35, sx=thin, op=0, ease='steps(1)'), dict(at=.99, x=4, sx=thin, op=0), dict(at=.9965, x=4, sx=thin), dict(at=1, x=4, sx=thin)])
    out = dict(s=228, late=66, steps=[dict(at=0, x=4, sx=-thin), dict(at=.0035, x=4, sx=-thin, op=0, ease='steps(1)'), dict(at=.4765, x=-2.35, sx=-thin, op=0), dict(at=.483, x=-2.35, sx=-thin), dict(at=.496, x=-2.3, sx=-1), dict(at=.985, x=3.95, sx=-1), dict(at=1, x=4, sx=-thin)])
    for way, name in ((home, ''), (out, ', the other way')):
        add(sail * low, Cs, [way, dict(s=5.3, back=True, steps=[dict(at=0, sx=.97, skew=-1.5), dict(at=1, sx=1.03, skew=1.5)])], mid, f'Reflection of the sailing boat{name}')
        add(sail * (1 - low), Cs, [way, dict(s=4.7, back=True, late=1, steps=[dict(at=0, turn=-1, y=-.03), dict(at=1, turn=1.1, y=.05)])], mid, f'The sailing boat{name}')
    k = sail[..., None]; now[0] = now[0] * (1 - k) + Cs * k
    r2 = cv2.resize(red[..., 0].astype(np.float32), (W, H_)); f = front * (r2 < 1) * (1 - fat(P['gull'][0] > .3, 2) * (P['gull'][0] > .02)); f[:, 722:] = 0; f = np.where(f > .985, 1, f); own = np.clip((G - B * (1 - f[..., None])) / np.maximum(f[..., None], .2), 0, 1); U = now[0]; k = np.maximum(f, .05)[..., None]; e = (smooth(f, .3, .6) * (P['gull'][0] < .01))[..., None]; C = np.clip((O - U * (1 - k)) / k, 0, 1) * e + own * (1 - e); add(f, C, note='Post, railing and grill in front of it'); k = f[..., None]; now[0] = U * (1 - k) + C * k

    # ---- the shore: three times the sea a little higher, faded in and out one after the other
    wet = [put((f'wash_{i}', WASH)) for i in range(4)]; m = cv2.resize(cv2.imread(f'{src}/mask.png', -1).astype(np.float32) / 65535, (W, H_)); sea = m[..., 1] * m[..., 3] > .5; sand = (m[..., :3].max(-1) < .05) & (m[..., 3] > .95); near = fat(sand, 5) * fat(sea, 26); box = np.zeros((H_, W), np.float32); box[985:1340, 0:480] = 1; near *= box * (1 - fat(np.maximum(P['row'][0] * 0, board) > .02, 1)); near = grey(near, 2.2) * (near > 0); near[:, 0] = near[:, 1]
    steps = ((.10, .30, .74, .96), (.18, .38, .60, .84), (.28, .46, .52, .70))
    for i in (1, 2, 3):
        d = np.abs(wet[i] - wet[0]).max(-1); s = smooth(grey(d, 1.2), .012, .05) * near; t = steps[i - 1]
        for n, (l, r) in enumerate(((0, 166), (334, 480))):
            q = s.copy(); q[:, :l] = 0; q[:, r:] = 0
            if (q > .05).sum() > 60: add(q, np.clip(O + wet[i] - wet[0], 0, 1), [dict(s=7.4 + n * 1.3, late=n * 3.1, steps=[dict(at=0, op=0), dict(at=t[0], op=0, ease='ease-out'), dict(at=t[1], op=1), dict(at=t[2], op=1), dict(at=t[3], op=0), dict(at=1, op=0)])], note=f'A small wave runs up the sand, {i}')

    # ---- the rowing boat rocks, its bow on the sand
    a, own = P['row']; c = over(a, own, board); add(a, c, [dict(s=3.7, back=True, steps=[dict(at=0, turn=-.55, y=-.05), dict(at=1, turn=.75, y=.07)]), dict(s=5.9, back=True, late=2, steps=[dict(at=0, turn=-.3), dict(at=1, turn=.3)])], (300, 1150), 'The rowing boat')
    f = board * (r2 < 1); f = np.where(f > .985, 1, f); c = over(f, O); add(f, c, note='Surfboards in front of it')

    # ---- the games room. The dark letters lie under the bright ones, so nothing goes dark where nothing is allowed to move
    dark = put(('neon_off', GROUND['games'])); lit = grey(np.abs(G - dark).max(-1), 1.5)
    for t, (l, u, r, d), mv in (('PLAY', (1490, 402, 1700, 472), [dict(s=17.3, late=9, steps=[dict(at=0), dict(at=.62, ease='steps(1)'), dict(at=.624, op=.45, ease='steps(1)'), dict(at=.628, ease='steps(1)'), dict(at=.634, op=.3, ease='steps(1)'), dict(at=.641, op=.8), dict(at=.665), dict(at=1)])]), ('star', (1728, 408, 1795, 472), [dict(s=4.4, back=True, steps=[dict(at=0), dict(at=.3), dict(at=1, op=.72)])])):
        m = smooth(np.minimum(xx - l + 60, r + (60 if t == 'PLAY' else 28) - xx), 0, 60 if t == 'PLAY' else 28) * smooth(yy, 394, 420) * smooth(d + 14 - yy, 0, 22) * smooth(lit, .004, .08); g = np.where((now[0] == O).all(-1)[..., None], O, now[0]); add(m, dark, note=f'{t}, out'); full = np.clip(m * 1.0, 0, 1); full = np.where(m > 0, 1, 0).astype(np.float32); add(full, g, mv, note=f'{t}, shining')
    for i, (cx, cy, rx, ry, t, mv) in enumerate(((1537, 569, 6, 7, 'Star Hop: the ship', [dict(s=5.2, back=True, steps=[dict(at=0, x=-.42), dict(at=.35, x=.1), dict(at=.55, x=-.1), dict(at=1, x=.5)])]), (1639, 556, 15, 10, 'Bubble Sub: the submarine', [dict(s=7.6, back=True, steps=[dict(at=0, x=-.18, y=.14), dict(at=.5, x=.05, y=-.16), dict(at=1, x=.22, y=.1)])]), (1751, 569, 9, 7, 'Dust Road: the car', [dict(s=3.9, back=True, steps=[dict(at=0, x=-.22), dict(at=.4, x=.12), dict(at=.6, x=.02), dict(at=1, x=.24)])]))):
        e = ((xx - cx) / rx) ** 2 + ((yy - cy) / ry) ** 2; m = 1 - smooth(e, .55, 1.15); l, u = cx - 40, cy - 40; part = (now[0][u:u + 80, l:l + 80] * 255).astype(np.uint8); fill = O.copy(); fill[u:u + 80, l:l + 80] = cv2.inpaint(part, (e[u:u + 80, l:l + 80] < 1.3).astype(np.uint8), 4, cv2.INPAINT_TELEA) / 255.; q = grey(e < 1.3, .8); q[q < .02] = 0; add(q, fill, note=f'{t}: what is behind'); add(m, O, mv, note=t); k = q[..., None]; now[0] = now[0] * (1 - k) + fill * k; k = m[..., None]; now[0] = now[0] * (1 - k) + O * k
    swing = lambda s, d, late=0.: [dict(s=s, back=True, late=late, steps=[dict(at=0, turn=-d), dict(at=1, turn=d)])]; top = lambda t: (float(np.average(np.where(P[t][0] > .3)[1][np.where(P[t][0] > .3)[0] < np.where(P[t][0] > .3)[0].min() + 20])), float(np.where(P[t][0] > .3)[0].min() - 8))
    for t, mv in (('gl0', swing(3.9, .9)), ('gl1', swing(4.3, 1., 2.2))): add(P[t][0], over(*P[t], P['gb'][0]), mv, top(t), 'Lamp over the arcade')
    foot = lambda t: (float(np.where(P[t][0] > .2)[1][np.argmax(np.where(P[t][0] > .2)[0])]), float(np.where(P[t][0] > .2)[0].max()))
    float_ = lambda s, d, late=0.: [dict(s=s, back=True, late=late, steps=[dict(at=0, turn=-d, y=.05), dict(at=1, turn=d * 1.2, y=-.1)]), dict(s=s * 1.63, back=True, late=late * 2, steps=[dict(at=0, turn=-d * .5), dict(at=1, turn=d * .5)])]
    add(P['gb'][0], over(*P['gb']), float_(5.1, 1.9), foot('gb'), 'Balloon in the arcade')
    n = 8; x, y, w, h = PIECES['disco']; ball = drawn('piece_disco', PIECES['disco'])[0]; ball = smooth(cv2.erode(ball, np.ones((3, 3))), .1, .9); zero = put(('disco_0', PIECES['disco']))
    for i in range(1, n): add(ball, np.clip(O + put((f'disco_{i}', PIECES['disco'])) - zero, 0, 1), [dict(s=5.6, steps=[*([dict(at=0, op=0)]), *([dict(at=(i - 1) / n, op=0, ease='linear')] if i > 1 else []), dict(at=i / n), dict(at=min((i + 1) / n, .999), ease='steps(1)' if i < n - 1 else 'linear'), *([dict(at=(i + 1) / n + .001, op=0)] if i < n - 1 else []), dict(at=1, op=0)])], note=f'The disco ball turns, {i}')

    # ---- the party
    hung = np.maximum.reduce([P[t][0] for t in ('st0', 'st1', 'st2', 'st3')])
    for t, mv in (('ll0', swing(4.1, 1.)), ('ll1', swing(4.6, .9, 1.9)), ('ll2', swing(4.3, 1.1, 3.4))): add(P[t][0], over(*P[t], hung), mv, top(t), 'Lamp over the table')
    for t, s, late in (('st2', 5.9, 1.), ('st3', 6.7, 3.), ('st0', 5.2, 0.), ('st1', 6.1, 2.2)): b = PIECES[t]; add(P[t][0], over(*P[t], np.maximum.reduce([P['st0'][0], P['st1'][0]]) if t in ('st2', 'st3') else None), [dict(s=s, back=True, late=late, steps=[dict(at=0, sy=.97, skew=-2.), dict(at=.55, sy=1.05, skew=1.), dict(at=1, sy=1., skew=2.6)])], (b[0] + b[2] / 2, 800), 'Paper streamer')
    for t, s, d, late in (('balY', 5.7, 2., 0.), ('balR', 4.9, 2.2, 2.), ('balB', 5.4, 2., 4.)): add(P[t][0], over(*P[t]), float_(s, d, late), foot(t), 'Balloon')

    # ---- over the pool table, on the railing, on the deck
    add(P['bar'][0], over(*P['bar']), [dict(s=4.9, back=True, steps=[dict(at=0, skew=-.75), dict(at=1, skew=.75)])], (1610, 796), 'Lamps over the pool table')
    add(P['gull'][0], over(*P['gull']), [dict(s=13.7, late=4, steps=[dict(at=0), dict(at=.2), dict(at=.23, turn=-7, sx=.94), dict(at=.41, turn=-7, sx=.94), dict(at=.435, turn=3, sx=1.03), dict(at=.55, turn=3, sx=1.03), dict(at=.58), dict(at=.8), dict(at=.812, sy=.93, sx=1.04), dict(at=.83), dict(at=1)])], (foot('gull')[0], foot('gull')[1]), 'The gull looks round and shifts its feet')
    ys, xs = np.where(P['spin'][0] > .4); pole = float(xs[ys > ys.max() - 12].mean()); add(P['spin'][0], over(*P['spin']), [dict(s=2.9, steps=[dict(at=0), dict(at=.5, sx=-1), dict(at=1)])], (pole, 625), 'The whirligig in the lavender')

    # ---- one sheet
    twin = {i: next(k for k in range(i + 1) if cuts[k].shape == cuts[i].shape and np.array_equal(cuts[k], cuts[i])) for i in range(len(cuts))}; order = sorted((i for i in twin if twin[i] == i), key=lambda i: -cuts[i].shape[0]); gap_, wide = 4, 1024; shelf = []; places = {}
    for i in order:
        h, w = cuts[i].shape[:2]; s = next((s for s in shelf if s[2] + w <= wide and s[1] >= h), None)
        if not s: s = [shelf[-1][0] + shelf[-1][1] + gap_ if shelf else 0, h, 0]; shelf.append(s)
        places[i] = (s[2], s[0], w, h); s[2] += w + gap_
    [places.setdefault(i, places[k]) for i, k in twin.items()]; tall = shelf[-1][0] + shelf[-1][1]; at = np.zeros((tall, wide, 4), np.float32)
    for i, (x, y, w, h) in places.items(): at[y:y + h, x:x + w] = cuts[i]
    none = at[..., 3] == 0; soft = np.dstack([grey(at[..., i] * (at[..., 3] > 0), 6) for i in range(3)]) / np.maximum(grey(at[..., 3] > 0, 6), 1e-3)[..., None]; at[..., :3] = np.where(none[..., None], np.where(grey(~none, 6)[..., None] > .01, soft, 0), at[..., :3]); f = f'{ROOT}/public/map/live_beach_bits.webp'; im = Image.fromarray((np.clip(at, 0, 1) * 255 + .5).astype(np.uint8))
    for q in (92, 90, 88, 85, 82, 78, 74, 70):
        im.save(f, quality=q, method=6, exact=True, alpha_quality=100)
        if os.path.getsize(f) < 195000: break
    print('live_beach_bits.webp', im.size, 'quality', q, os.path.getsize(f) // 1000, 'KB', len(bits), 'pieces'); im.save(f'{src}/bits.png')

    # ---- the list
    num = lambda v: ('%.3f' % v).rstrip('0').rstrip('.').replace('-0.', '-.').lstrip('0') or '0'; num = (lambda g: lambda v: v if isinstance(v, str) else 'true' if v is True else (lambda t: '0' if t in ('', '-', '-0') else t)(g(float(v))))(num); obj = lambda d: '{ ' + ', '.join(f"{k}: " + (f"'{v}'" if k == 'ease' else num(v)) for k, v in d.items()) + ' }'
    move = lambda m: '{ ' + f"s: {num(m['s'])}" + (', back: true' if m.get('back') else '') + (f", late: {num(m['late'])}" if m.get('late') else '') + ', steps: [' + ', '.join(obj(s) for s in m['steps']) + '] }'; arr = lambda v: '[' + ', '.join(num(q) for q in v) + ']'; rows = []; last = ''
    for i, b in enumerate(bits):
        x, y, w, h = b['at']; t = f"{{ src: {arr(places[i])}, at: {arr((x / W * 100, y / H_ * 100, w / W * 100, h / H_ * 100))}" + (f", pivot: {arr(b['pivot'])}" if b['pivot'] else '') + (', moves: [' + ', '.join(move(m) for m in b['moves']) + ']' if b['moves'] else '') + (', under: true' if b['under'] else '') + ' },'; t = t.replace(move(home), 'home').replace(move(out), 'out')
        rows.append((f"    // {b['note']}\n" if b['note'] != last else '') + '    ' + t); last = b['note']
    lights = ',\n    '.join('{ ' + f"x: {num(x)}, y: {num(y)}, r: {num(r)}, color: '{c}', kind: '{k}'" + (f', s: {num(s)}' if s else '') + (f', late: {num(l)}' if l else '') + ' }' for x, y, r, c, k, s, l in GLOWS)
    open(f'{ROOT}/src/ui/places/beach_live.ts', 'w').write(f"""import type {{ Live, Move }} from './live';

// Written by tools/blender/live_beach.py, which also cuts the pieces: change it there.

/** The sailing boat out at sea goes slowly to and fro, bow first: there are two of it, one for each way, and only while it turns are both seen. Its reflection goes the same way. */
const home: Move = {move(home)};
const out: Move = {move(out)};

/** What moves in the picture of public/map/beach.webp. */
export const beachLive: Live = {{
  wind: {num(WIND)}, horizon: {num(HORIZON)}, ripple: 1, sheet: true,
  bits: [
""" + '\n'.join(rows) + f"""
  ],
  glows: [
    {lights},
  ],
}};
""")
    for n, a in (('rest', now[0]),): d = np.abs(a - O).max(-1); print('at rest: middle', round(float(d.mean()) * 255, 3), 'most', round(float(d.max()) * 255, 1), 'at', np.unravel_index(d.argmax(), d.shape)[::-1], 'over 10:', int((d > 10 / 255).sum())); Image.fromarray((np.clip(d * 12, 0, 1) * 255).astype(np.uint8)).save(f'{src}/rest.png')


if sys.argv[1:2] == ['pack']:
    red = sheet(sys.argv[2]); pieces(sys.argv[2], red); sys.exit()

# ================================================================ in Blender
import time
import bpy
sys.path.insert(0, HERE)
import dollhouse as K, dollhouse_beach as D
H = K.H; arg = sys.argv[sys.argv.index('--') + 1:]; SPP = next((int(a) for a in arg if a.isdigit()), 96); OUT = os.environ.get('TMPDIR', '/tmp'); want = lambda n: n in arg; only = next((a[5:].split(",") for a in arg if a.startswith("only=")), None)

# ---------------------------------------------------------------- names for the things of the beach, and how far each corner goes with the wind (0..1)
TAG, FN, SWAY = [None], [None], {}
real_put, Real, ramp = H.put, H.at, lambda x, a=0., b=1.: np.clip((np.asarray(x, float) - a) / (b - a), 0, 1)
def put(m, v, f, bev=0., smooth=False):
    t, fn = TAG[-1], FN[-1]
    if t == 'castle': t = 'flag' if m == 'red' else None; fn = (lambda p: .3 * ramp(p[:, 0], .01, .2)) if t else None
    if t: H.KINDS.setdefault(f'{m}@{t}', H.KINDS[m]); m = f'{m}@{t}'
    if fn: SWAY.setdefault((m, bev, smooth), []).append(fn(np.asarray(v, float)))
    real_put(m, v, f, bev, smooth)
class At(Real):
    NAMES = {(-7.75, 2.2): 'row', (-12.8, 38): 'sail', (-6.35, -1.): 'board', (-6.85, -.85): 'board', (-4.5, -2.5): 'castle'}
    def __init__(s, x=0, y=0, z=0, **k): super().__init__(x, y, z, **k); s.name = s.NAMES.get((x, y))
    def __enter__(s): super().__enter__(); TAG.append(s.name or TAG[-1])
    def __exit__(s, *a): super().__exit__(*a); TAG.pop()
def named(tag, fn, f, *a, **k):
    TAG.append(tag); FN.append(fn)
    try: return f(*a, **k)
    finally: TAG.pop(); FN.pop()
H.put, H.at = put, At
palms, palm = [0], H.palm
def tree(x, y, h, lean=(0, 0), k=1.):
    n = palms[0]; palms[0] += 1; c = np.array((x + lean[0], y + lean[1], h)); far = (1., .92, .8)[n % 3]
    def fn(p):   # the trunk bends from its foot, the fronds swing from its top, each a little differently
        d = p - c; r = np.linalg.norm(d, axis=1) / (1.9 * k); trunk = .30 * ramp(p[:, 2] / h) ** 2.4; own = 1 + .2 * np.sin(np.arctan2(d[:, 1], d[:, 0]) * 3 + n * 2.1)
        return far * np.where((p[:, 2] < h - .25) & (np.hypot(p[:, 0] - x - lean[0] * (p[:, 2] / h) ** 2, p[:, 1] - y - lean[1] * (p[:, 2] / h) ** 2) < .2 * k), trunk, .30 + .70 * np.clip(r, 0, 1.15) ** 1.2 * own)
    named(f'palm{n}', fn, palm, x, y, h, lean, k)
H.palm = tree
tuft, cord = D.marram, D.lights
D.marram = lambda h_, x, y, z, r, n, h, *a, **k: named('grass', lambda p: .62 * ramp((p[:, 2] - z) / h) ** 1.5, tuft, h_, x, y, z, r, n, h, *a, **k)
def string(h_, p, q, n, dip):
    def fn(v): t = ramp(v[:, 0], p[0], q[0]); return .30 * (4 * t * (1 - t)) ** .8 + .14 * ramp(p[2] - dip * 4 * t * (1 - t) - v[:, 2], .0, .11) * ramp(4 * t * (1 - t), 0, .3)
    named('string', fn, cord, h_, p, q, n, dip)
D.lights = string

# ---------------------------------------------------------------- names for the loose parts in the rooms, by boxes in the axes of each room: x0, x1, y0, y1, z0, z1
LOOSE = {
    'games': [('gl0', None, (-56, -36, 63, 106, 30, 50)), ('gl1', None, (-12, 8, 63, 106, 30, 50)), ('play', 'art_neon_tubes', (-80, -8, 70, 97, -96, -90)), ('star', 'art_neon_tubes', (10, 34, 70, 97, -96, -90))],
    'final': [*((f'll{i}', None, (x - 11, x + 11, 90.5, 141, -11, 11)) for i, x in enumerate((48, 0, -48))), *((f'st{i}', 'matte', (-155, 95, 108, 134, -65, 65)) for i in range(4))],
    'pool': [('bar', None, (-98, 98, 57.5, 162, -23, 23))], 'balcony': [('gull', 'satin', (170, 200, 29, 48, 58, 86))]}
read = K._read
def split(race):
    q = {}
    for (page, name), T in read(race).items():
        rules = [r for r in LOOSE.get(race, ()) if r[1] in (None, name)] if page in ('room', 'props', 'furn') else []
        if rules:
            b, _ = K.islands(T[..., :3].reshape(-1, 3), np.arange(len(T) * 3).reshape(-1, 3)); left = np.ones(len(T), bool)
            for tag, _, x in rules:
                c = T[..., :3].mean(1); m = left & np.all([b[:, i] >= x[i] if i % 2 == 0 else b[:, i] <= x[i] for i in range(6)], 0)
                if tag[:2] == 'st' and race == 'final': m &= ((c[:, 0] > -30) == (tag[2] in '13')) & ((c[:, 2] > 0) == (tag[2] in '23'))     # two and two meet in one point: told apart by where they hang
                if m.any(): q[f'{page}@{tag}', name] = T[m]; left &= ~m; print('  ', race, tag, page, name, int(m.sum()))
            T = T[left]
        if len(T): q[page, name] = T
    return q
K._read = split; mk = K._material; K._material = lambda race, page, *a, **k: mk(race, page.split('@')[0], *a, **k)

# ---------------------------------------------------------------- the pictures
OBJ = lambda *w: [o for o in bpy.data.objects if o.type == 'MESH' and any(q in o.name for q in w)]
WHAT = dict(gb=('games/balloon/',), disco=('games/disco/',), balR=('final/balloonR/',), balY=('final/balloonY/',), balB=('final/balloonB/',), spin=('balcony/spinner/',))
of = lambda t: OBJ(*WHAT.get(t, (f'@{t}',)))

def picture_place(P):
    """Where points of the scene lie in the picture, in hundredths."""
    sc = bpy.context.scene; c = sc.camera; M = np.array(c.matrix_world.inverted()); q = P @ M[:3, :3].T + M[:3, 3]; f = c.data.lens / c.data.sensor_width; d = -q[:, 2]; return (q[:, 0] / d * f - c.data.shift_x + .5) * 100, (.5 - (q[:, 1] / d * f - c.data.shift_y) * W / H_) * 100

def in_rooms(name, P):
    """Plants, cloth and lanterns of the deck and the living room: (how far, does it belong to something soft)."""
    race, page, mat = (name.split('/') + ['', ''])[:3]; mat = mat.split('.')[0].split('|')[0]; s = np.zeros(len(P)); on = np.zeros(len(P), bool)
    if race not in ('balcony', 'final'): return s, on
    u, v = picture_place(P); k = .01547; ry, rz = (P[:, 2] - 3.29) / k, P[:, 1] / k - 132.25
    def rule(m, f): m = m & ~on; s[m] = np.broadcast_to(f, s.shape)[m]; on[m] = True
    if race == 'final':
        if mat == 'leaf': rule(u < 30.8, .17 * ramp(v, 69, 59.5))
        return s, on
    hump = lambda t: 4 * t * (1 - t)
    if page.startswith('chime'): rule(ry < 200, .42 * ramp(ry, 110, 88) ** 1.1)
    if page.startswith('towel'): rule(ry < 200, .46 * ramp(ry, 82, 52) ** 1.25)
    if not page.startswith('props') and not page.startswith('room'): return s, on
    if mat in ('leaf', 'matte'): rule((np.abs(rz - 6) < 44) & (u > 32.5) & (u < 39) & (ry > 58), .10 + .42 * ramp(np.hypot((u - 35.75) * 25.6, (v - 36.2) * 14.4), 0, 62))
    if mat == 'teak': rule((np.abs(rz - 6) < 7) & (u > 34.8) & (u < 37) & (ry > 16), .10 * ramp(ry, 16, 82) ** 2)
    if mat in ('linen', 'rubber', 'teak') and mat != 'teak' or mat == 'teak':   # lanterns and their cord
        t = ramp(u, 27.15, 42.5); rule((rz > 126) & (u > 27.15) & (u < 42.45) & (ry > 82) & (ry < 118.5), .30 * hump(t) ** .8 + .12 * hump(t) * ramp(117 - .07 * 219 * hump(t) - ry, 0, 11))
        t = ramp(rz, -132, 132); rule((u < 27) & (ry > 80) & (ry < 118.5), .24 * hump(t) ** .8 + .1 * hump(t) * ramp(117 - .07 * 264 * hump(t) - ry, 0, 11))
        if mat != 'teak': t = ramp(u, 42.6, 53); rule((rz > 126) & (u > 42.5) & (ry > 100) & (mat == 'rubber') | (rz > 126) & (u > 48.9), .22 * hump(t) ** .8)
    if mat == 'linen': rule((rz > 50) & (u > 42) & (u < 49), .02 + .20 * ramp(ry, 131, 110) ** 2)
    if mat in ('linen', 'satin', 'metal'): rule((rz > -83) & (rz < 55) & (u > 47) & (ry > 103), .22 * ramp(ry, 129, 106) ** 1.6)
    if mat in ('leaf', 'peel', 'teak'): rule((rz > 52) & (rz < 98) & (u > 50) & (u < 53.4) & (ry > 52), .30 * ramp(ry, 54, 94))
    if mat == 'leaf': rule((rz > -62) & (rz < -30) & (u > 41) & (u < 45), .24 * ramp(ry, 48, 68))
    if mat in ('leaf', 'matte'): rule((rz > 118) & (u < 42.5) & (ry > 13.4), .26 * ramp(ry, 13.4, 28))
    return s, on

def masks():
    """Red: how far the wind moves it. Green: water. Blue: stands still and has an edge. Without cover: sky. Then how far away everything is."""
    sc = bpy.context.scene; r = sc.render; old = {}; m = bpy.data.materials.new('mask'); m.use_nodes = True; N, L = m.node_tree.nodes, m.node_tree.links; N.clear(); a, e, o, cd, mr = (N.new(f'ShaderNode{n}') for n in ('Attribute', 'Emission', 'OutputMaterial', 'CameraData', 'MapRange')); a.attribute_name = 'live'; L.new(a.outputs['Color'], e.inputs[0]); L.new(e.outputs[0], o.inputs[0]); mr.inputs[1].default_value, mr.inputs[2].default_value = 10, 90; L.new(cd.outputs['View Distance'], mr.inputs[0])
    order = {}
    for key, s in SWAY.items(): order.setdefault(key[0], []).append(key)
    for ob in [o for o in bpy.data.objects if o.type == 'MESH']:
        me = ob.data; n = len(me.vertices); P = np.empty(n * 3, np.float32); me.vertices.foreach_get('co', P); P = P.reshape(-1, 3).astype(float); c = np.zeros((n, 4), np.float32); c[:, 3] = 1; base, _, k = ob.name.partition('.')
        if ob.name.startswith('sea'): c[:, 1] = 1
        elif not ob.name.startswith('sand') or '@' in ob.name: c[:, 2] = 1
        if ob.name.startswith('sand') and n < 9000: c[:, 2] = 1   # the castle is of sand, too
        if base in order:
            keys = [q for q in KEYS if q[0] == base]; s = np.concatenate(SWAY[keys[int(k or 0)]]); assert len(s) == n, (ob.name, len(s), n); c[:, 0] = s; c[:, 2] = 0
        elif '/' in ob.name: s, on = in_rooms(ob.name, P); c[on, 0] = s[on]; c[on, 2] = 0
        me.color_attributes.new('live', 'FLOAT_COLOR', 'POINT').data.foreach_set('color', c.ravel()); old[me] = list(me.materials); [me.materials.__setitem__(i, m) for i in range(len(me.materials))]
    vs = sc.view_settings; keep = vs.view_transform, vs.look, vs.exposure; vs.view_transform, vs.look, vs.exposure = 'Raw', 'None', 0; r.film_transparent = True; r.resolution_x, r.resolution_y = 1280, 720; r.use_border = False; r.image_settings.color_mode = 'RGBA'; r.image_settings.color_depth = '16'; r.dither_intensity = 0; c = sc.cycles; c.use_denoising = False; c.use_adaptive_sampling = False
    c.samples = 48; r.filepath = f'{OUT}/mask.png'; bpy.ops.render.render(write_still=True); L.new(mr.outputs[0], e.inputs[0]); sc.camera.data.dof.use_dof = False; c.samples = 8; r.filepath = f'{OUT}/depth.png'; bpy.ops.render.render(write_still=True); sc.camera.data.dof.use_dof = True
    vs.view_transform, vs.look, vs.exposure = keep; c.use_denoising = c.use_adaptive_sampling = True; r.film_transparent = False; r.image_settings.color_mode = 'RGB'; r.image_settings.color_depth = '8'; r.dither_intensity = 1; r.resolution_x, r.resolution_y = W, H_
    for me, l in old.items(): [me.materials.__setitem__(i, q) for i, q in enumerate(l)]

def draw(box, f, spp=None):
    x, y, w, h = box; sc = bpy.context.scene; r = sc.render; r.use_border = r.use_crop_to_border = True; e = .01; r.border_min_x, r.border_max_x, r.border_min_y, r.border_max_y = (x + e) / W, (x + w + e) / W, (H_ - y - h + e) / H_, (H_ - y + e) / H_
    sc.cycles.samples = spp or SPP; r.filepath = f'{OUT}/{f}.png'; t = time.time(); bpy.ops.render.render(write_still=True); print(f'{f}: {time.time() - t:.1f} s', flush=True)

def shoot(id, kind='wide', px=0, spp=0, final=False, off=True, exposure=.42, look='AgX - Punchy', **_):
    global KEYS
    KEYS = list(H.G); K.build(); K.cycles(SPP, look, exposure); K.lights(True); sc = bpy.context.scene; sc.cycles.adaptive_threshold = .01; r = sc.render; r.resolution_x, r.resolution_y = W, H_; bpy.context.view_layer.update()
    for t in PIECES: print(t, len(of(t)), 'parts', flush=True)
    if want('mask'):   # the boats have moved away: only water where they were
        for t in ('sail', 'row'): [setattr(o, 'hide_render', True) for o in of(t)]
        masks()
        for t in ('sail', 'row'): [setattr(o, 'hide_render', False) for o in of(t)]
    alone = [*PIECES]; hidden = [o for t in alone if t != 'sail' for o in of(t)]
    unseen = lambda l, no: [setattr(o, 'visible_camera', not no) for o in l]
    if want('neon'):
        unseen(hidden, True)
        for t in ('play', 'star'):
            for o in of(t): o.data.materials[0].node_tree.nodes['Principled BSDF'].inputs['Emission Strength'].default_value = .16
        draw(GROUND['games'], 'neon_off')
        for t in ('play', 'star'):
            for o in of(t): o.data.materials[0].node_tree.nodes['Principled BSDF'].inputs['Emission Strength'].default_value = 2.2
        unseen(hidden, False)
    if want('disco'):
        from mathutils import Matrix, Vector
        P = [o.matrix_world @ Vector(c) for o in of('disco') for c in o.bound_box]; m = sum(P, Vector()) / len(P)
        for i in range(8):
            for o in of('disco'): o.matrix_world = Matrix.Translation(m) @ Matrix.Rotation(math.radians(5.3 * i), 4, 'Z') @ Matrix.Translation(-m)
            draw(PIECES['disco'], f'disco_{i}')
        for o in of('disco'): o.matrix_world = Matrix.Identity(4)
    if want('wash'):   # the sea a little higher: how a small wave runs up the sand
        s = bpy.data.objects['sea']
        for i, z in enumerate((0, .03, .06, .09)): s.location.z = z; draw(WASH, f'wash_{i}')
        s.location.z = 0
    if want('ground'):   # shadows and light stay as they are, only the camera does not see the pieces; the sail goes with its reflection
        for o in hidden: o.visible_camera = False
        for o in of('sail'): o.hide_render = True
        for n, b in GROUND.items():
            if not only or n in only: draw(b, f'ground_{n}')
        for o in hidden: o.visible_camera = True
        for o in of('sail'): o.hide_render = False
    if want('pieces'):
        r.film_transparent = True; r.image_settings.color_mode = 'RGBA'; every = [o for o in bpy.data.objects if o.type == 'MESH']
        for t in alone:
            if only and t not in only: continue
            mine = set(of(t))
            for o in every: o.is_holdout = o not in mine
            front = of('board') if t == 'row' else [o for o in hidden if o not in mine]     # what moves by itself does not cut holes into its neighbours
            unseen(front, True); draw(PIECES[t], f'piece_{t}', 64); unseen(front, False)
        for o in every: o.is_holdout = False
        if only and 'front' not in only: return
        sea = [o for o in every if o.name.startswith('sea')]; sail = of('sail')     # the deck in front of the sea, then the sea with the whole boat and without it
        unseen([o for o in every if o not in of('board')], True); draw(PIECES['row'], 'board', 64); unseen(every, False)
        unseen([*sea, *sail, *of('gull')], True); draw(FRONT, 'front', 64); unseen(every, True); unseen([*sea, *sail], False); r.film_transparent = False; r.image_settings.color_mode = 'RGB'
        draw(SAIL, 'sail_on'); unseen(sail, True); [setattr(o, 'hide_render', True) for o in sail]; draw(SAIL, 'sail_off'); [setattr(o, 'hide_render', False) for o in sail]; unseen(every, False)

K.shoot = shoot; sys.argv = ['', '--', 'wide', '640', '24']; D.place(D.WIDE, 640, 24, False)
