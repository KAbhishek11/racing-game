"""Tiling surfaces for the places out of doors, near white so that the colour comes from the model: python3 tools/blender/town_surfaces.py [name ...] writes them to public/surfaces."""
import os, sys, numpy as np
from surfaces import N, noise, fbm, smooth, normal, ramp
yy, xx = (np.indices((N, N)) + .5) / N


def grey(t, warm=0.): return np.stack([t * (1 + warm), t, t * (1 - warm)], -1)
def siding(rows=8):
    """Painted weatherboards: a lap shadow under each, long brush marks, a little weather at the lower edge."""
    v = yy * rows % 1; row = np.floor(yy * rows).astype(int); r = np.random.default_rng(3); tone = r.normal(0, .012, rows)[row]; brush = noise(5, 500, 2.2) * .012 + fbm(6, 300, 60, 4) * .014
    lap = smooth(.0, .07, 1 - v); t = .95 + tone + brush - .05 * smooth(.6, 1, v) * (fbm(8, 90, 24, 3) * .5 + .5); t = t * (.42 + .58 * lap) * (1 - .10 * smooth(.10, 0, v))
    for k in range(rows): x = r.random(); d = np.abs((xx - x + .5) % 1 - .5); t = np.where((row == k) & (d < .0011), t * .6, t)
    return grey(t), normal(v * 5 * lap, .9)
def shingle(rows=8, cols=7, round_=False):
    """Slates or fish-scale tiles, each with its own tone, moss in the joints."""
    r = np.random.default_rng(17 + round_); tone = r.normal(0, .085, (rows, cols * 2)); h = np.zeros((N, N)) - 1; t = np.ones((N, N)) * .3
    for k in range(-1, rows + 1):   # yy grows downwards: a lower course lies over nothing, an upper one laps over it
        o = (k % 2) / 2; c = xx * cols + o; i = np.floor(c).astype(int) % cols; u = c % 1 - .5; low = (k + 1) / rows + r.normal(0, .0016, cols)[i]
        if round_: low = low - (1 - np.sqrt(np.clip(1 - (np.abs(u) * 2) ** 2.4, 0, 1))) * .055
        v = (low - yy) * rows; on = (v > 0) & (v < 1.35 + round_ * .35) & (np.abs(u) < .478); thick = 1.2 - np.clip(v, 0, 1.6) * .62
        better = on & (thick > h); h = np.where(better, thick, h); e = smooth(0, .035, v) * smooth(0, .03, .478 - np.abs(u)); t = np.where(better, (.78 + tone[k % rows, i]) * (.7 + .3 * e) * (1 - .16 * smooth(.75, 1.2, v)), t)
    t = t + noise(31, 90, 5) * .02 + fbm(32, 40, 40, 4) * .022 + noise(33, 2, 2) * .012; return grey(np.clip(t * 1.12, .12, 1)), normal(np.maximum(h, -.4) * 3 + noise(34, 12, 4) * .06, .9)
def brick(rows=16, cols=6):
    r = np.random.default_rng(7); row = np.floor(yy * rows).astype(int); c = xx * cols + (row % 2) / 2; i = np.floor(c).astype(int) % cols; u, v = np.abs(c % 1 - .5), np.abs(yy * rows % 1 - .5); wob = noise(9, 9, 9) * .008
    m = smooth(.0, .035, .5 - .045 * .42 - u + wob) * smooth(.0, .09, .5 - .09 + wob * 2 - v); tone = r.normal(0, .13, (rows, cols))[row, i]; pick = r.random((rows, cols))[row, i]; t = .72 + tone + fbm(12, 30, 30, 4) * .05 + noise(13, 2, 2) * .03
    b = np.stack([t * 1.0, t * (.60 + .10 * pick), t * (.47 + .12 * pick)], -1); mo = grey(.74 + fbm(14, 12, 12, 3) * .04, .05); return b * m[..., None] + mo * (1 - m[..., None]), normal(m * 2.2 + fbm(15, 14, 14, 3) * .14, .8)
def grass():
    """Seen from well above: tufts, blades catching light, bits of clover and dry stalks."""
    r = np.random.default_rng(5); t = .60 + fbm(41, 90, 90, 5, .75) * .03; h = noise(42, 5, 5) * .3
    for w, k in ((1, 30000), (1, 26000)):
        x, y, a, l = r.random(k) * N, r.random(k) * N, r.normal(-1.5, .75, k), r.uniform(7, 24, k); s = r.uniform(-.24, .34, k)
        for q in np.linspace(0, 1, 18): px, py = (x + np.cos(a) * l * q).astype(int) % N, (y + np.sin(a) * l * q).astype(int) % N; t[py, px] = t[py, px] * .45 + .55 * (.60 + s * (.4 + q)); h[py, px] = q + s
    c = np.stack([t * (1 + .045 * np.clip(fbm(43, 60, 60, 3), -1, 1)), t * 1.04, t * .74], -1); return np.clip(c * 1.28, 0, 1), normal(h, .8)
def sand():
    g = fbm(51, 260, 190, 4, .5); rip = np.sin((yy * 26 + fbm(52, 260, 200, 3) * .55) * 2 * np.pi) * smooth(-.6, 1.2, noise(53, 260, 260)); t = .90 + g * .018 + rip * .018 + noise(54, 1.4, 1.4) * .035; dots = smooth(2.7, 3.5, noise(55, 3, 3)); return grey(t - dots * .22, .01), normal(rip * 1.0 + g * .8 + noise(56, 22, 22) * .8 + noise(54, 1.6, 1.6) * .12, .7)
def asphalt():
    g = noise(61, 1.8, 1.8); t = .74 + g * .05 + fbm(62, 220, 220, 5) * .035 + smooth(1.7, 2.6, g) * .14; crack = np.abs(fbm(63, 420, 420, 5, .6)); seam = smooth(.0, .012, crack + np.clip(noise(64, 260, 260), 0, 3) * .06); return grey(t * (.62 + .38 * seam), .012), normal(g * .28 + seam * .7, .8)
def flags(rows=4, cols=3):
    r = np.random.default_rng(71); row = np.floor(yy * rows).astype(int); c = xx * cols + (row % 2) / 2; i = np.floor(c).astype(int) % cols; u, v = .5 - np.abs(c % 1 - .5), .5 - np.abs(yy * rows % 1 - .5); m = smooth(.006, .03, u) * smooth(.008, .035, v); t = .84 + r.normal(0, .05, (rows, cols))[row, i] + fbm(72, 80, 80, 5) * .035 + noise(73, 2, 2) * .02; return grey(t * (.45 + .55 * m), .02), normal(m * 2 + fbm(74, 30, 30, 4) * .2, .8)
def leafage():
    """A wall of leaves: many small ones over each other, dark between them."""
    r = np.random.default_rng(81); t = np.full((N, N), .16); h = np.zeros((N, N)); hue = np.zeros((N, N)); R = 40; gy, gx = np.mgrid[-R:R + 1, -R:R + 1]
    for k in range(5200):
        d = k / 5200; a, l = r.uniform(0, 6.283), r.uniform(15, 27); w = l * r.uniform(.42, .56); p, q = (gx * np.cos(a) + gy * np.sin(a)) / l, (gy * np.cos(a) - gx * np.sin(a)) / w; e = 1 - np.abs(q) / np.maximum(1e-3, 1 - np.abs(p) ** 1.7); on = (e > 0) & (np.abs(p) < 1)
        iy, ix = (gy[on] + r.integers(N)) % N, (gx[on] + r.integers(N)) % N; tone = (.30 + .55 * d) * r.uniform(.8, 1.2); t[iy, ix] = tone * (.84 + .30 * (q[on] > 0) * .5 + .16 * p[on]) * (1 - .22 * (np.abs(q[on]) < .06)); h[iy, ix] = d * 3 + e[on] * .5 + q[on] * r.uniform(-1.2, 1.2); hue[iy, ix] = r.uniform(-1, 1)
    return np.clip(np.stack([t * (1 + .16 * hue), t, t * (.72 - .1 * hue)], -1), 0, 1), normal(h, .8)
def swell():
    """Water: short crossing waves. Only its bumps matter."""
    h = np.zeros((N, N)); r = np.random.default_rng(91)
    for _ in range(90): f = r.choice([3, 4, 5, 6, 7, 9, 11, 13, 17, 21, 27]); a = r.normal(.5, .75); kx, ky = round(f * np.cos(a)), round(f * np.sin(a)); s = np.sin((xx * kx + yy * ky) * 2 * np.pi + r.uniform(0, 6.3)); h += (1 - np.abs(s)) ** 1.6 * 7 / (3 + np.hypot(kx, ky))
    h = (h - h.mean()) / h.std() + noise(92, 9, 9) * .10; return grey(np.clip(.93 + h * .022, 0, 1)), normal(h * 6, .55)
def rock():
    h = fbm(95, 200, 120, 6, .62); s = np.abs(fbm(96, 260, 180, 5, .6)); cr = smooth(0, .10, s); return grey(np.clip((.72 + h * .10 + noise(97, 3, 3) * .03) * (.6 + .4 * cr), 0, 1), .03), normal(h * 3 + cr * 2, .8)


# ---------------------------------------------------------------- painted once, not tiling: the rooms behind the windows, and the skies
def windows(lit):
    """Eight rooms seen through a window, four across and two down, by day and with the lamps on."""
    from PIL import Image, ImageDraw, ImageFilter
    S, W, H_ = 2, 256, 512; im = Image.new('RGB', (4 * W * S, 2 * H_ * S)); r = np.random.default_rng(8)
    for k in range(8):
        c = Image.new('RGB', (W * S, H_ * S)); d = ImageDraw.Draw(c); w, h = W * S, H_ * S; wall = ('#d99a52', '#e0a35c', '#d08d4c', '#e3ae6c')[k % 4] if lit else ('#39434f', '#414a52', '#333f4d', '#3d4650')[k % 4]; dark = '#8a5226' if lit else '#222b36'; pale = '#ffdc9c' if lit else '#a9b2b6'; d.rectangle((0, 0, w, h), wall); d.rectangle((0, h * .8, w, h), dark)
        for i in range(3 if k % 3 else 0): x = w * (.2 + .22 * i); d.rectangle((x, h * .30, x + w * .16, h * .44), dark); d.rectangle((x + 8, h * .30 + 8, x + w * .16 - 8, h * .44 - 8), pale)
        if k % 2: d.rectangle((w * .3, h * .62, w * .8, h * .82), dark); d.rounded_rectangle((w * .26, h * .54, w * .84, h * .70), 24, '#b5533a' if lit else '#4a4a55')
        if k % 4 != 3: x = w * (.36 + .3 * r.random()); d.rectangle((x - 5, h * .44, x + 5, h * .82), dark); d.polygon([(x - w * .10, h * .46), (x + w * .10, h * .46), (x + w * .055, h * .36), (x - w * .055, h * .36)], '#fff3cf' if lit else '#8d9599')
        else: [d.ellipse((w * .5 + a - 34, h * .66 + b - 50, w * .5 + a + 34, h * .66 + b + 50), '#6b7a35' if lit else '#2f4a3c') for a, b in ((-50, 0), (40, -20), (0, -70), (70, 30), (-20, 40))]; d.rectangle((w * .4, h * .74, w * .6, h * .86), '#c2683c' if lit else '#6b4a42')
        c = c.filter(ImageFilter.GaussianBlur(7)); a = np.asarray(c, np.float32) / 255; yy_, xx_ = np.indices(a.shape[:2]) / np.array([h, w])[:, None, None]
        if lit: a *= (.62 + .75 * np.exp(-((xx_ - .5) ** 2 * 5 + (yy_ - .42) ** 2 * 4)))[..., None]
        col = np.array(((1, .86, .62), (1, .80, .60), (1, .90, .72), (.98, .82, .56))[k % 4] if lit else ((.78, .79, .78), (.72, .66, .68), (.80, .80, .76), (.66, .72, .76))[k % 4]); u = np.minimum(xx_, 1 - xx_); wide = .17 + .05 * (k % 3) + .03 * np.sin(yy_ * 3 + k); fold = .80 + .20 * np.sin(u * 150 + np.sin(yy_ * 5) * .8); m = smooth(.006, -.006, u - wide)[..., None]; a = a * (1 - m) + col * fold[..., None] * (.92 if lit else .78) * m; top = smooth(.10, .095, yy_)[..., None]; a = a * (1 - top) + col * (.72 + .2 * np.sin(xx_ * 60))[..., None] * top
        if not lit: g = np.clip(1.15 - yy_ * 1.1 + (xx_ - .5) * .35, 0, 1) ** 1.6; a = a * .72 + g[..., None] * np.array((.30, .40, .50)) * .85
        im.paste(Image.fromarray((np.clip(a, 0, 1) * 255).astype(np.uint8)), ((k % 4) * w, (k // 4) * h))
    return np.asarray(im.resize((1024, 1024), Image.LANCZOS), np.float32) / 255, None
SKIES = {  # sun as in src/races/_town.ts; colours by height in degrees; haze: what far things fade into, the same as `open.haze`; clouds: lit side, shaded side, how much of the sky
    'afternoon': dict(sun=(.8, .46, .5), haze='#f2cda6', bands=((0, '#f2cda6'), (4, '#f8cf9b'), (11, '#f0cda8'), (24, '#b3c4cf'), (48, '#6fa3cf'), (90, '#4f86bd')), clouds=('#fff1d2', '#d3a08c', .62), glow=('#ffd884', .9), seed=1),
    'morning': dict(sun=(-.6, .55, .55), haze='#cfe2ec', bands=((0, '#cfe2ec'), (4, '#c6dff0'), (12, '#a3cdeb'), (28, '#74b1e2'), (60, '#4a90d2'), (90, '#3a7dc4')), clouds=('#ffffff', '#a3b8cc', .64), glow=('#fffbe8', .5), seed=4),
    'dusk': dict(sun=(1, .19, .42), haze='#a58aa6', bands=((0, '#a58aa6'), (3, '#c793a0'), (8, '#d99a93'), (17, '#a583a8'), (34, '#5f619c'), (60, '#373f7c'), (90, '#262c5e')), clouds=('#ff9e7c', '#5d4b7a', .57), glow=('#ff9a55', 1.0), seed=7)}
def sky(time, W=4096, H_=1024):
    """The whole dome: u goes round from +x by way of +z, v = sqrt((height in degrees + 8) / 98)."""
    import cv2
    q = SKIES[time]; hexa = lambda h: np.array([int(h[i:i + 2], 16) / 255 for i in (1, 3, 5)]); v = 1 - (np.arange(H_) + .5) / H_; el = v * v * 98 - 8; az = (np.arange(W) + .5) / W * 2 * np.pi; E, A = np.meshgrid(np.radians(el), az, indexing='ij'); D = np.stack([np.cos(E) * np.cos(A), np.sin(E), np.cos(E) * np.sin(A)], -1); s = np.array(q['sun']); s = s / np.linalg.norm(s); c = D @ s
    base = np.stack([np.interp(el, [b[0] for b in q['bands']], [hexa(b[1])[i] for b in q['bands']]) for i in range(3)], -1)[:, None] * np.ones((1, W, 1)); up = smooth(.5, 7, np.degrees(E)); g = hexa(q['glow'][0]); k = q['glow'][1]; flat = np.cos(np.arctan2(D[..., 2], D[..., 0]) - np.arctan2(s[2], s[0]))
    for p, a in ((3, .30), (14, .35), (90, .45), (900, .7)): m = np.clip(c, 0, 1) ** p * a * k * up; base = base + (g - base) * np.clip(m, 0, 1)[..., None]
    if time == 'dusk': m = np.exp(-(np.degrees(E) - 5) ** 2 / 60) * np.clip(flat * .5 + .5, 0, 1) ** 3 * .75 * up; base = base + (hexa('#ff9c62') - base) * m[..., None]
    n = fbm(3, 620, 380, 8, .53); n2 = fbm(4, 150, 90, 6, .55)
    def layer(high, size, seed):   # a level sheet of cloud `high` over the eye, so it gathers towards the horizon
        t = high / np.maximum(np.sin(E) + .035, .035); x = (D[..., 0] * t * size + seed * .37) % 1 * N; y = (D[..., 2] * t * size + seed * .61) % 1 * N; f = lambda a, dx=0, dy=0: cv2.remap(a.astype(np.float32), ((x + dx) % N).astype(np.float32), ((y + dy) % N).astype(np.float32), cv2.INTER_LINEAR, borderMode=cv2.BORDER_WRAP); return f
    a, b = hexa(q['clouds'][0]), hexa(q['clouds'][1]); f = layer(.30, .52, q['seed']); d = f(n) + .35 * f(n2); toward = f(n, s[0] * 34, s[2] * 34) + .35 * f(n2, s[0] * 20, s[2] * 20); lo = (.62 - q['clouds'][2]) * 6; dens = smooth(lo, lo + 1.15, d); light = np.clip(.62 + (d - toward) * .55 - dens * .22, 0, 1); fade = smooth(1.2, 9, np.degrees(E)); col = b + (a - b) * light[..., None]; col = col + (base - col) * (1 - smooth(1, 16, np.degrees(E)))[..., None] * .55; base = base + (col - base) * (dens * fade * .92)[..., None]
    f = layer(1.0, .22, q['seed'] + 4); e = np.clip(f(np.roll(n, 300, 0)) * .5 + .1, 0, 1) * smooth(4, 22, np.degrees(E)) * .34; base = base + (a - base) * e[..., None]   # thin high cloud
    x = az / (2 * np.pi); land = np.clip(np.minimum(smooth(.36, .46, x) + smooth(.70, .60, x) - 1, 1), 0, 1); r1 = land * (1.7 + .5 * np.sin(x * 61) + .35 * np.sin(x * 147 + 1) + .12 * np.sin(x * 391)); r2 = np.clip(smooth(.33, .5, x) + smooth(.80, .62, x) - 1, 0, 1) * (2.6 + .7 * np.sin(x * 37 + 2) + .3 * np.sin(x * 101)); hz = hexa(q['haze'])
    for r, tone, mix in ((r2, .93, .70), (r1, .84, .55)): m = smooth(.06, -.06, np.degrees(E) - r[None]); col = hz * mix + (1 - mix) * hz * np.array((.66, .74, .80)) * tone; base = base + (col - base) * m[..., None]
    if time == 'dusk':
        rng = np.random.default_rng(2)
        for _ in range(420): i, j = int(rng.uniform(0, .52) * H_), rng.integers(W); base[i, j] += rng.uniform(.15, .7) * (1 - dens[i, j]) * smooth(12, 40, el[i])
    base = np.where((np.degrees(E) < 0)[..., None], hz, base); return np.clip(base + np.random.default_rng(1).normal(0, .004, base.shape), 0, 1), None


if __name__ == '__main__':
    from PIL import Image
    out = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../public/surfaces')
    ALL = dict(siding=siding, shingle=shingle, scales=lambda: shingle(8, 8, True), brick=brick, grass=grass, sand=sand, asphalt=asphalt, flags=flags, leafage=leafage, swell=swell, rock=rock, windows=lambda: windows(False), windows_lit=lambda: windows(True), **{'sky_' + t: lambda t=t: sky(t) for t in SKIES})
    for n in sys.argv[1:] or ALL:
        c, m = ALL[n]()
        for suf, a in ((('', c), ('_n', m)) if m is not None else (('', c),)): f = f'{out}/{n}{suf}.jpg'; Image.fromarray((np.clip(a, 0, 1) * 255 + .5).astype(np.uint8)).save(f, quality=88 if m is None else 84); print(n + suf, os.path.getsize(f) // 1024, 'KB')
